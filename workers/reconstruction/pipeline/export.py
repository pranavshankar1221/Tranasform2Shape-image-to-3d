import os
import zipfile
import trimesh
from PIL import Image, ImageEnhance, ImageFilter


def export_assets(
    obj_path: str,
    texture_path: str | None,
    export_dir: str,
) -> dict[str, str]:
    """Export binary GLB, OBJ+MTL+texture ZIP, and geometry-only STL."""
    os.makedirs(export_dir, exist_ok=True)
    obj_dir = os.path.dirname(obj_path)

    glb_path = os.path.join(export_dir, "mesh.glb")
    obj_zip_path = os.path.join(export_dir, "mesh_obj.zip")
    stl_path = os.path.join(export_dir, "mesh.stl")

    # 1. Export real binary GLB with aligned UV texture + subtle color/contrast enhancement
    mesh = trimesh.load(obj_path, force="mesh")
    if texture_path and os.path.isfile(texture_path):
        tex_img = Image.open(texture_path).convert("RGBA")
        tex_img = tex_img.filter(ImageFilter.UnsharpMask(radius=1.2, percent=110, threshold=2))
        tex_img = ImageEnhance.Color(tex_img).enhance(1.20)
        tex_img = ImageEnhance.Contrast(tex_img).enhance(1.10)
        mesh.visual = trimesh.visual.TextureVisuals(
            uv=mesh.visual.uv,
            material=trimesh.visual.material.PBRMaterial(
                baseColorTexture=tex_img,
                roughnessFactor=0.70,
                metallicFactor=0.0,
                doubleSided=True,
            ),
        )

    mesh.export(glb_path)
    with open(glb_path, "rb") as f:
        magic = f.read(4)
    if magic != b"glTF":
        raise RuntimeError(f"Exported GLB missing binary glTF header (got {magic!r})")

    # 2. Export OBJ + MTL + texture.png ZIP
    with zipfile.ZipFile(obj_zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.write(obj_path, arcname="mesh.obj")
        mtl_path = os.path.join(obj_dir, "mesh.mtl")
        if os.path.isfile(mtl_path):
            zf.write(mtl_path, arcname="mesh.mtl")
        if texture_path and os.path.isfile(texture_path):
            zf.write(texture_path, arcname="texture.png")

    # 3. Export geometry-only STL from a separate copy
    stl_mesh = trimesh.load(obj_path, force="mesh")
    stl_mesh.export(stl_path)

    return {
        "glb_path": glb_path,
        "obj_zip_path": obj_zip_path,
        "stl_path": stl_path,
    }
