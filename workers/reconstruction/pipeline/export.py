import math
import os
import zipfile
import trimesh
from PIL import Image, ImageEnhance, ImageFilter

# TripoSR outputs meshes with the vertical axis along +X; rotate +90 deg around Z so +X becomes +Y (glTF/Three.js up)
_UPRIGHT_TRANSFORM = trimesh.transformations.rotation_matrix(math.pi / 2.0, [0.0, 0.0, 1.0])


def _repair_mesh_copy(obj_path: str) -> tuple[trimesh.Trimesh, dict[str, bool | int]]:
    """Run non-destructive mesh repair on a separate copy for 3D printing STL export."""
    repaired = trimesh.load(obj_path, force="mesh")
    before_watertight = bool(repaired.is_watertight)
    before_components = int(repaired.body_count)

    # Keep only the largest connected component
    components = repaired.split(only_watertight=False)
    if len(components) > 1:
        repaired = max(components, key=lambda part: len(part.faces))

    trimesh.repair.fix_winding(repaired)
    trimesh.repair.fix_normals(repaired)
    trimesh.repair.fill_holes(repaired)
    trimesh.repair.fix_normals(repaired)

    after_watertight = bool(repaired.is_watertight)
    after_components = int(repaired.body_count)
    print(
        f"Mesh repair: watertight {before_watertight} -> {after_watertight}, "
        f"components {before_components} -> {after_components}"
    )

    return repaired, {
        "beforeWatertight": before_watertight,
        "afterWatertight": after_watertight,
        "beforeComponents": before_components,
        "afterComponents": after_components,
    }


def export_assets(
    obj_path: str,
    texture_path: str | None,
    export_dir: str,
) -> dict[str, str]:
    """Export binary GLB, OBJ+MTL+texture ZIP, raw STL, and repaired STL."""
    os.makedirs(export_dir, exist_ok=True)
    obj_dir = os.path.dirname(obj_path)

    glb_path = os.path.join(export_dir, "mesh.glb")
    obj_zip_path = os.path.join(export_dir, "mesh_obj.zip")
    stl_path = os.path.join(export_dir, "mesh.stl")
    repaired_stl_path = os.path.join(export_dir, "repaired.stl")

    # 1. Export real binary GLB with aligned UV texture + subtle color/contrast enhancement
    mesh = trimesh.load(obj_path, force="mesh")
    mesh.apply_transform(_UPRIGHT_TRANSFORM)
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

    # 3. Export raw geometry-only STL from a separate copy
    stl_mesh = trimesh.load(obj_path, force="mesh")
    stl_mesh.apply_transform(_UPRIGHT_TRANSFORM)
    stl_mesh.export(stl_path)

    # 4. Export automatically repaired STL from a separate copy (leaving GLB untouched)
    repaired_mesh, _ = _repair_mesh_copy(obj_path)
    repaired_mesh.apply_transform(_UPRIGHT_TRANSFORM)
    repaired_mesh.export(repaired_stl_path)

    return {
        "glb_path": glb_path,
        "obj_zip_path": obj_zip_path,
        "stl_path": stl_path,
        "repaired_stl_path": repaired_stl_path,
    }
