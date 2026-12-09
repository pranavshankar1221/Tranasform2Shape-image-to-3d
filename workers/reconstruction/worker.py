import gc
import os
import shutil
import tempfile
import threading
import time
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument
from supabase import create_client

from pipeline.export import export_assets, export_assets_from_glb
from pipeline.preprocess import preprocess_image
from pipeline.reconstruct import (
    reconstruct_nvidia_text,
    reconstruct_obj,
    reconstruct_text_via_flux,
    reconstruct_trellis_multi,
    reconstruct_trellis_single,
)
from pipeline.validate import validate_mesh

load_dotenv()


def _now_utc() -> datetime:
    return datetime.now(timezone.utc)


def _require_env(name: str) -> str:
    value = (os.getenv(name) or "").strip()
    if not value:
        raise RuntimeError(f"Missing required environment variable: {name}")
    return value


def _free_memory() -> None:
    gc.collect()
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.empty_cache()
    except ImportError:
        pass


def _upload_file(supabase_client, bucket: str, key: str, local_path: str, content_type: str) -> None:
    with open(local_path, "rb") as f:
        data = f.read()
    supabase_client.storage.from_(bucket).upload(
        path=key,
        file=data,
        file_options={"content-type": content_type, "upsert": "true"},
    )


def _claim_next_job(jobs_col, worker_id: str, lease_seconds: int):
    now = _now_utc()
    expires_at = now + timedelta(seconds=lease_seconds)
    return jobs_col.find_one_and_update(
        {
            "status": "QUEUED",
            "mode": {"$in": ["single_image", "multi_image", "text_to_3d"]},
            "engine": {"$ne": "tripo_api_v3"},
        },
        {
            "$set": {
                "status": "PREPROCESSING",
                "workerLease.workerId": worker_id,
                "workerLease.expiresAt": expires_at,
                "updatedAt": now,
            },
            "$inc": {"workerLease.attempt": 1},
        },
        sort=[("createdAt", 1)],
        return_document=ReturnDocument.AFTER,
    )


def _start_lease_heartbeat(
    jobs_col,
    job_oid,
    worker_id: str,
    lease_seconds: int,
    interval_seconds: int = 30,
) -> tuple[threading.Event, threading.Thread]:
    """Periodically renew workerLease.expiresAt while a long job is running."""
    stop_event = threading.Event()

    def _beat() -> None:
        while not stop_event.wait(interval_seconds):
            try:
                now = _now_utc()
                jobs_col.update_one(
                    {"_id": job_oid, "workerLease.workerId": worker_id},
                    {
                        "$set": {
                            "workerLease.expiresAt": now + timedelta(seconds=lease_seconds),
                            "updatedAt": now,
                        }
                    },
                )
            except Exception as err:
                print(f"[{job_oid}] Lease heartbeat warning: {err}")

    thread = threading.Thread(target=_beat, daemon=True)
    thread.start()
    return stop_event, thread


def _process_single_image(
    job: dict,
    job_id: str,
    work_dir: str,
    jobs_col,
    supabase_client,
    bucket: str,
    triposr_dir: str,
    chunk_size: int,
    lease_seconds: int,
    hf_token: str,
) -> tuple[dict, dict[str, str]]:
    job_oid = job["_id"]
    source_key = (job.get("assets") or {}).get("sourceKey")
    if not source_key:
        raise ValueError(f"Job {job_id} is missing assets.sourceKey")

    print(f"[{job_id}] Downloading source image: {source_key}")
    source_bytes = supabase_client.storage.from_(bucket).download(source_key)

    print(f"[{job_id}] Preprocessing...")
    prep_dir = os.path.join(work_dir, "prep")
    prep = preprocess_image(source_bytes, prep_dir)

    cutout_key = f"jobs/{job_id}/cutout/cutout.png"
    _upload_file(supabase_client, bucket, cutout_key, prep.cutout_path, "image/png")

    now = _now_utc()
    jobs_col.update_one(
        {"_id": job_oid},
        {
            "$set": {
                "status": "RECONSTRUCTING",
                "assets.cutoutKey": cutout_key,
                "warnings": prep.warnings,
                "workerLease.expiresAt": now + timedelta(seconds=lease_seconds),
                "updatedAt": now,
            }
        },
    )

    raw_glb_path = os.path.join(work_dir, "trellis_single.glb")
    used_trellis = False
    if hf_token:
        try:
            print(f"[{job_id}] Running trellis-community/TRELLIS (single image)...")
            reconstruct_trellis_single(prep.cutout_path, raw_glb_path, hf_token)
            used_trellis = True
        except Exception as trellis_err:
            print(f"[{job_id}] TRELLIS failed ({trellis_err}); falling back to local TripoSR...")

    if used_trellis:
        now = _now_utc()
        jobs_col.update_one(
            {"_id": job_oid},
            {"$set": {"status": "EXPORTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
        )
        mesh_report = validate_mesh(raw_glb_path)
        exported = export_assets_from_glb(raw_glb_path, os.path.join(work_dir, "exports"))
        return mesh_report, exported

    print(f"[{job_id}] Running local TripoSR fallback...")
    recon_dir = os.path.join(work_dir, "recon")
    obj_path, texture_path = reconstruct_obj(
        prep.prepped_path,
        recon_dir,
        triposr_dir=triposr_dir,
        chunk_size=chunk_size,
    )

    now = _now_utc()
    jobs_col.update_one(
        {"_id": job_oid},
        {"$set": {"status": "EXPORTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
    )
    mesh_report = validate_mesh(obj_path)
    exported = export_assets(obj_path, texture_path, os.path.join(work_dir, "exports"))
    return mesh_report, exported


def _process_multi_image(
    job: dict,
    job_id: str,
    work_dir: str,
    jobs_col,
    supabase_client,
    bucket: str,
    lease_seconds: int,
    hf_token: str,
) -> tuple[dict, dict[str, str]]:
    if not hf_token:
        raise RuntimeError("HF_TOKEN is required for multi_image TRELLIS generation.")

    job_oid = job["_id"]
    source_keys = (job.get("assets") or {}).get("sourceKeys") or []
    if len(source_keys) < 2:
        raise ValueError(f"Job {job_id} requires at least 2 sourceKeys for multi_image")

    local_images: list[str] = []
    img_dir = os.path.join(work_dir, "multi_inputs")
    os.makedirs(img_dir, exist_ok=True)
    for idx, key in enumerate(source_keys):
        print(f"[{job_id}] Downloading view {idx + 1}: {key}")
        raw_bytes = supabase_client.storage.from_(bucket).download(key)
        ext = ".png" if key.lower().endswith(".png") else ".jpg"
        local_path = os.path.join(img_dir, f"view_{idx}{ext}")
        with open(local_path, "wb") as f:
            f.write(raw_bytes)
        local_images.append(local_path)

    now = _now_utc()
    jobs_col.update_one(
        {"_id": job_oid},
        {"$set": {"status": "RECONSTRUCTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
    )

    print(f"[{job_id}] Running trellis-community/TRELLIS (multi-image: {len(local_images)} views)...")
    raw_glb_path = os.path.join(work_dir, "trellis_multi.glb")
    reconstruct_trellis_multi(local_images, raw_glb_path, hf_token)

    now = _now_utc()
    jobs_col.update_one(
        {"_id": job_oid},
        {"$set": {"status": "EXPORTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
    )
    mesh_report = validate_mesh(raw_glb_path)
    exported = export_assets_from_glb(raw_glb_path, os.path.join(work_dir, "exports"))
    return mesh_report, exported


def _process_text_to_3d(
    job: dict,
    job_id: str,
    work_dir: str,
    jobs_col,
    lease_seconds: int,
    nvidia_api_key: str,
    hf_token: str,
    triposr_dir: str,
    chunk_size: int,
) -> tuple[dict, dict[str, str]]:
    job_oid = job["_id"]
    prompt = (job.get("prompt") or "").strip()
    if not prompt:
        raise ValueError(f"Job {job_id} is missing prompt for text_to_3d")

    now = _now_utc()
    jobs_col.update_one(
        {"_id": job_oid},
        {"$set": {"status": "RECONSTRUCTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
    )

    raw_glb_path = os.path.join(work_dir, "nvidia_text3d.glb")
    if nvidia_api_key:
        try:
            print(f"[{job_id}] Running NVIDIA NIM microsoft/trellis for prompt: '{prompt[:77]}'")
            reconstruct_nvidia_text(prompt, raw_glb_path, nvidia_api_key)
            now = _now_utc()
            jobs_col.update_one(
                {"_id": job_oid},
                {"$set": {"status": "EXPORTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
            )
            mesh_report = validate_mesh(raw_glb_path)
            exported = export_assets_from_glb(raw_glb_path, os.path.join(work_dir, "exports"))
            return mesh_report, exported
        except Exception as nv_err:
            print(f"[{job_id}] NVIDIA NIM failed ({nv_err}); falling back to FLUX -> 3D...")

    if not hf_token:
        raise RuntimeError("Text-to-3D requires either a working NVIDIA_API_KEY or HF_TOKEN fallback.")

    flux_img_path = os.path.join(work_dir, "flux_prompt.png")
    reconstruct_text_via_flux(prompt, flux_img_path, hf_token)
    with open(flux_img_path, "rb") as f:
        prep = preprocess_image(f.read(), os.path.join(work_dir, "prep"))

    try:
        reconstruct_trellis_single(prep.cutout_path, raw_glb_path, hf_token)
        now = _now_utc()
        jobs_col.update_one(
            {"_id": job_oid},
            {"$set": {"status": "EXPORTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
        )
        mesh_report = validate_mesh(raw_glb_path)
        exported = export_assets_from_glb(raw_glb_path, os.path.join(work_dir, "exports"))
        return mesh_report, exported
    except Exception:
        obj_path, texture_path = reconstruct_obj(
            prep.prepped_path,
            os.path.join(work_dir, "recon"),
            triposr_dir=triposr_dir,
            chunk_size=chunk_size,
        )
        now = _now_utc()
        jobs_col.update_one(
            {"_id": job_oid},
            {"$set": {"status": "EXPORTING", "workerLease.expiresAt": now + timedelta(seconds=lease_seconds), "updatedAt": now}},
        )
        mesh_report = validate_mesh(obj_path)
        exported = export_assets(obj_path, texture_path, os.path.join(work_dir, "exports"))
        return mesh_report, exported


def _process_job(
    job: dict,
    jobs_col,
    supabase_client,
    bucket: str,
    triposr_dir: str,
    chunk_size: int,
    lease_seconds: int,
    hf_token: str,
    nvidia_api_key: str,
) -> None:
    job_oid = job["_id"]
    job_id = str(job_oid)
    mode = job.get("mode", "single_image")

    work_dir = tempfile.mkdtemp(prefix=f"t2s_{job_id}_")
    heartbeat_stop, heartbeat_thread = _start_lease_heartbeat(
        jobs_col,
        job_oid,
        (job.get("workerLease") or {}).get("workerId", ""),
        lease_seconds,
    )
    try:
        if mode == "single_image":
            mesh_report, exported = _process_single_image(
                job, job_id, work_dir, jobs_col, supabase_client, bucket, triposr_dir, chunk_size, lease_seconds, hf_token
            )
        elif mode == "multi_image":
            mesh_report, exported = _process_multi_image(
                job, job_id, work_dir, jobs_col, supabase_client, bucket, lease_seconds, hf_token
            )
        elif mode == "text_to_3d":
            mesh_report, exported = _process_text_to_3d(
                job, job_id, work_dir, jobs_col, lease_seconds, nvidia_api_key, hf_token, triposr_dir, chunk_size
            )
        else:
            raise ValueError(f"Unsupported job mode: {mode}")

        glb_key = f"jobs/{job_id}/exports/mesh.glb"
        obj_zip_key = f"jobs/{job_id}/exports/mesh_obj.zip"
        stl_key = f"jobs/{job_id}/exports/mesh.stl"
        repaired_stl_key = f"jobs/{job_id}/exports/repaired.stl"

        _upload_file(supabase_client, bucket, glb_key, exported["glb_path"], "model/gltf-binary")
        _upload_file(supabase_client, bucket, obj_zip_key, exported["obj_zip_path"], "application/zip")
        _upload_file(supabase_client, bucket, stl_key, exported["stl_path"], "model/stl")
        _upload_file(supabase_client, bucket, repaired_stl_key, exported["repaired_stl_path"], "model/stl")

        jobs_col.update_one(
            {"_id": job_oid},
            {
                "$set": {
                    "status": "READY",
                    "assets.glbKey": glb_key,
                    "assets.objZipKey": obj_zip_key,
                    "assets.stlKey": stl_key,
                    "assets.repairedStlKey": repaired_stl_key,
                    "meshReport": mesh_report,
                    "updatedAt": _now_utc(),
                }
            },
        )
        print(f"[{job_id}] READY ({mode})! Report: {mesh_report}")

    except Exception as exc:
        print(f"[{job_id}] FAILED: {exc}")
        jobs_col.update_one(
            {"_id": job_oid},
            {
                "$set": {
                    "status": "FAILED",
                    "error": str(exc)[:1000],
                    "updatedAt": _now_utc(),
                }
            },
        )
    finally:
        heartbeat_stop.set()
        heartbeat_thread.join(timeout=2)
        shutil.rmtree(work_dir, ignore_errors=True)
        _free_memory()


def main() -> None:
    mongodb_uri = _require_env("MONGODB_URI")
    supabase_url = _require_env("SUPABASE_URL")
    supabase_key = _require_env("SUPABASE_SERVICE_ROLE_KEY")
    bucket = os.getenv("SUPABASE_BUCKET", "transform2shape-assets").strip()
    worker_id = os.getenv("WORKER_ID", "colab-t4-01").strip()
    poll_seconds = float(os.getenv("POLL_INTERVAL_SECONDS", "2"))
    triposr_dir = os.getenv("TRIPOSR_DIR", "/content/TripoSR").strip()
    chunk_size = int(os.getenv("TRIPOSR_CHUNK_SIZE", "4096"))
    lease_seconds = int(os.getenv("WORKER_LEASE_SECONDS", "300"))
    hf_token = (os.getenv("HF_TOKEN") or "").strip()
    nvidia_api_key = (os.getenv("NVIDIA_API_KEY") or "").strip()

    mongo = MongoClient(mongodb_uri)
    db = mongo.get_default_database(default="transform2shape")
    jobs_col = db["jobs"]

    supabase_client = create_client(supabase_url, supabase_key)

    print(
        f"Worker {worker_id} started. Polling '{db.name}.jobs' every {poll_seconds}s "
        f"(TRELLIS={'ON' if hf_token else 'OFF'}, NVIDIA={'ON' if nvidia_api_key else 'OFF'})..."
    )
    while True:
        try:
            job = _claim_next_job(jobs_col, worker_id, lease_seconds)
            if job:
                _process_job(
                    job,
                    jobs_col,
                    supabase_client,
                    bucket,
                    triposr_dir,
                    chunk_size,
                    lease_seconds,
                    hf_token,
                    nvidia_api_key,
                )
            else:
                time.sleep(poll_seconds)
        except KeyboardInterrupt:
            print("Worker stopped by user.")
            break
        except Exception as loop_err:
            print(f"Polling loop error: {loop_err}")
            time.sleep(poll_seconds)


if __name__ == "__main__":
    main()
