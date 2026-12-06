import glob
import os
import shutil
import subprocess


def reconstruct_obj(
    prepped_image_path: str,
    out_dir: str,
    triposr_dir: str = "/content/TripoSR",
    chunk_size: int = 4096,
    mc_resolution: int = 256,
    texture_resolution: int = 1024,
) -> tuple[str, str | None]:
    """Run patched TripoSR on a preprocessed image and return (obj_path, texture_path)."""
    if os.path.exists(out_dir):
        shutil.rmtree(out_dir)
    os.makedirs(os.path.join(out_dir, "0"), exist_ok=True)

    cmd = [
        "xvfb-run",
        "-a",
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
        "--bake-texture",
        "--texture-resolution",
        str(texture_resolution),
        "--chunk-size",
        str(chunk_size),
    ]

    proc = subprocess.run(cmd, cwd=triposr_dir, capture_output=True, text=True, check=False)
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
