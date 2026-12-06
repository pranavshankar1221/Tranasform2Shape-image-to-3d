import glob
import os
import shutil
import subprocess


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
    """Run patched TripoSR on a preprocessed image and return (obj_path, texture_path)."""
    proc = _run_triposr(
        prepped_image_path,
        out_dir,
        triposr_dir,
        chunk_size,
        mc_resolution,
        bake_texture=True,
        texture_resolution=texture_resolution,
    )

    # If headless OpenGL texture baking segfaults on a container (e.g., exit 139), fallback to vertex-color OBJ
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
