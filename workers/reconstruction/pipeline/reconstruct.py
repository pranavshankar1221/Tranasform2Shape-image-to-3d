import base64
import glob
import inspect
import os
import shutil
import subprocess
import requests

TRELLIS_SPACE_ID = "trellis-community/TRELLIS"
NVIDIA_TRELLIS_URL = "https://ai.api.nvidia.com/v1/genai/microsoft/trellis"


def _find_files_by_ext(obj, exts: tuple[str, ...]) -> list[str]:
    found: list[str] = []
    if isinstance(obj, str) and os.path.exists(obj) and any(obj.lower().endswith(e) for e in exts):
        found.append(obj)
    elif isinstance(obj, dict):
        for v in obj.values():
            found.extend(_find_files_by_ext(v, exts))
    elif isinstance(obj, (list, tuple)):
        for item in obj:
            found.extend(_find_files_by_ext(item, exts))
    return found


def _connect_trellis(hf_token: str):
    from gradio_client import Client

    sig = inspect.signature(Client.__init__).parameters
    auth_kwarg = {"token": hf_token} if "token" in sig else {"hf_token": hf_token}
    return Client(TRELLIS_SPACE_ID, **auth_kwarg)


def reconstruct_trellis_single(
    image_path: str,
    out_glb_path: str,
    hf_token: str,
    seed: int = 42,
    texture_size: int = 1024,
) -> str:
    """Generate a textured .glb from a single image via trellis-community/TRELLIS."""
    from gradio_client import handle_file

    client = _connect_trellis(hf_token)
    client.predict(api_name="/start_session")
    client.predict(api_name="/lambda")

    prep = client.predict(image=handle_file(image_path), api_name="/preprocess_image")
    prep_imgs = _find_files_by_ext(prep, (".png", ".jpg", ".jpeg", ".webp"))
    img_in = prep_imgs[0] if prep_imgs else image_path

    res = client.predict(
        image=handle_file(img_in),
        multiimages=[],
        seed=seed,
        ss_guidance_strength=7.5,
        ss_sampling_steps=12,
        slat_guidance_strength=3.0,
        slat_sampling_steps=12,
        multiimage_algo="stochastic",
        mesh_simplify=0.95,
        texture_size=texture_size,
        api_name="/generate_and_extract_glb",
    )

    glb_files = _find_files_by_ext(res, (".glb",))
    if not glb_files:
        raise RuntimeError(f"No .glb returned from {TRELLIS_SPACE_ID}: {res}")

    os.makedirs(os.path.dirname(os.path.abspath(out_glb_path)), exist_ok=True)
    shutil.copy(glb_files[-1], out_glb_path)
    with open(out_glb_path, "rb") as f:
        if f.read(4) != b"glTF":
            raise RuntimeError("TRELLIS output is not a valid binary GLB")
    return out_glb_path


def reconstruct_trellis_multi(
    image_paths: list[str],
    out_glb_path: str,
    hf_token: str,
    algo: str = "stochastic",
    seed: int = 42,
    texture_size: int = 1024,
) -> str:
    """Generate a textured .glb from 2-4 multi-view images via trellis-community/TRELLIS."""
    from gradio_client import handle_file

    valid_paths = [p for p in image_paths if p and os.path.exists(p)]
    if len(valid_paths) < 2:
        raise ValueError("Multi-image generation requires at least 2 images.")

    client = _connect_trellis(hf_token)
    client.predict(api_name="/start_session")
    client.predict(api_name="/lambda_1")

    gallery_input = [{"image": handle_file(p), "caption": None} for p in valid_paths]
    prep_gallery = client.predict(images=gallery_input, api_name="/preprocess_images")
    prep_paths = _find_files_by_ext(prep_gallery, (".png", ".jpg", ".jpeg", ".webp")) or valid_paths
    processed_gallery = [{"image": handle_file(p), "caption": None} for p in prep_paths]

    res = client.predict(
        image=handle_file(prep_paths[0]),
        multiimages=processed_gallery,
        seed=seed,
        ss_guidance_strength=7.5,
        ss_sampling_steps=12,
        slat_guidance_strength=3.0,
        slat_sampling_steps=12,
        multiimage_algo=algo,
        mesh_simplify=0.95,
        texture_size=texture_size,
        api_name="/generate_and_extract_glb",
    )

    glb_files = _find_files_by_ext(res, (".glb",))
    if not glb_files:
        raise RuntimeError(f"No .glb returned from {TRELLIS_SPACE_ID}: {res}")

    os.makedirs(os.path.dirname(os.path.abspath(out_glb_path)), exist_ok=True)
    shutil.copy(glb_files[-1], out_glb_path)
    with open(out_glb_path, "rb") as f:
        if f.read(4) != b"glTF":
            raise RuntimeError("TRELLIS multi-view output is not a valid binary GLB")
    return out_glb_path


def reconstruct_nvidia_text(
    prompt: str,
    out_glb_path: str,
    nvidia_api_key: str,
    seed: int = 0,
) -> str:
    """Generate a textured .glb from a text prompt via NVIDIA NIM microsoft/trellis."""
    clean_prompt = (prompt or "").strip()[:77]
    if not clean_prompt:
        raise ValueError("Text prompt cannot be empty.")

    res = requests.post(
        NVIDIA_TRELLIS_URL,
        headers={
            "Authorization": f"Bearer {nvidia_api_key}",
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
        json={
            "mode": "text",
            "prompt": clean_prompt,
            "no_texture": False,
            "output_format": "glb",
            "samples": 1,
            "seed": seed,
            "slat_cfg_scale": 3.0,
            "ss_cfg_scale": 7.5,
            "slat_sampling_steps": 25,
            "ss_sampling_steps": 25,
        },
        timeout=180,
    )
    if not res.ok:
        raise RuntimeError(f"NVIDIA NIM failed ({res.status_code}): {res.text}")

    artifacts = res.json().get("artifacts") or []
    if not artifacts or "base64" not in artifacts[0]:
        raise RuntimeError("NVIDIA NIM response missing artifacts[0].base64")

    model_bytes = base64.b64decode(artifacts[0]["base64"])
    if model_bytes[:4] != b"glTF":
        raise RuntimeError(f"NVIDIA NIM did not return a valid binary GLB (header={model_bytes[:4]!r})")

    os.makedirs(os.path.dirname(os.path.abspath(out_glb_path)), exist_ok=True)
    with open(out_glb_path, "wb") as f:
        f.write(model_bytes)
    return out_glb_path


def _run_triposr(
    prepped_image_path: str,
    out_dir: str,
    triposr_dir: str,
    chunk_size: int,
    mc_resolution: int,
    bake_texture: bool,
    texture_resolution: int,
) -> subprocess.CompletedProcess[str]:
    if os.path.exists(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(os.path.join(out_dir, "0"), exist_ok=True)

    cmd = [
        "xvfb-run",
        "-a",
        "-s",
        "-screen 0 1024x768x24",
        "python",
        "run.py",
        prepped_image_path,
        "--output-dir",
        out_dir,
        "--no-remove-bg",
        "--mc-resolution",
        str(mc_resolution),
        "--model-save-format",
        "obj",
        "--chunk-size",
        str(chunk_size),
    ]
    if bake_texture:
        cmd.extend(["--bake-texture", "--texture-resolution", str(texture_resolution)])

    env = os.environ.copy()
    env.setdefault("LIBGL_ALWAYS_SOFTWARE", "1")
    env.setdefault("MESA_GL_VERSION_OVERRIDE", "3.3")

    return subprocess.run(cmd, cwd=triposr_dir, env=env, capture_output=True, text=True, check=False)


def reconstruct_obj(
    prepped_image_path: str,
    out_dir: str,
    triposr_dir: str = "/content/TripoSR",
    chunk_size: int = 4096,
    mc_resolution: int = 256,
    texture_resolution: int = 1024,
) -> tuple[str, str | None]:
    """Run patched local TripoSR on a preprocessed image and return (obj_path, texture_path)."""
    proc = _run_triposr(
        prepped_image_path,
        out_dir,
        triposr_dir,
        chunk_size,
        mc_resolution,
        bake_texture=True,
        texture_resolution=texture_resolution,
    )

    if proc.returncode != 0:
        print(f"Texture baking failed (exit {proc.returncode}); retrying without --bake-texture...")
        proc = _run_triposr(
            prepped_image_path,
            out_dir,
            triposr_dir,
            chunk_size,
            mc_resolution,
            bake_texture=False,
            texture_resolution=texture_resolution,
        )

    if proc.returncode != 0:
        stderr_tail = (proc.stderr or proc.stdout or "").strip()[-1200:]
        raise RuntimeError(f"TripoSR failed (exit {proc.returncode}): {stderr_tail}")

    obj_files = glob.glob(os.path.join(out_dir, "**", "mesh.obj"), recursive=True)
    if not obj_files:
        raise FileNotFoundError("TripoSR finished without producing mesh.obj")

    obj_path = obj_files[0]
    tex_candidate = os.path.join(os.path.dirname(obj_path), "texture.png")
    texture_path = tex_candidate if os.path.isfile(tex_candidate) else None
    return obj_path, texture_path
