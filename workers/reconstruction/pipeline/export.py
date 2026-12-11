import math
import os
import shutil
import zipfile
import trimesh
from PIL import Image, ImageEnhance, ImageFilter

# TripoSR outputs meshes with the vertical axis along +X; rotate +90 deg around Z so +X becomes +Y (glTF/Three.js up)
_UPRIGHT_TRANSFORM = trimesh.transformations.rotation_matrix(math.pi / 2.0, [0.0, 0.0, 1.0])


def _repair_mesh_copy(mesh_path: str, apply_upright: bool = False) -> tuple[trimesh.Trimesh, dict[str, bool | int]]:
    """Run non-destructive mesh repair on a separate copy for 3D printing STL export."""
    repaired = _load_glb_as_mesh(mesh_path) if mesh_path.lower().endswith(".glb") else trimesh.load(mesh_path, force="mesh")
    if apply_upright:
        repaired.apply_transform(_UPRIGHT_TRANSFORM)

    repaired.merge_vertices()
    repaired.remove_unreferenced_vertices()

    before_watertight = bool(repaired.is_watertight)
    before_components = int(repaired.body_count)

    # Remove only tiny floating noise (<2% of faces), keeping all real body/part components
    components = repaired.split(only_watertight=False)
    if len(components) > 1:
        total_faces = sum(len(part.faces) for part in components)
        min_faces = max(50, int(total_faces * 0.02))
        kept = [part for part in components if len(part.faces) >= min_faces]
        if kept and len(kept) < len(components):
            repaired = trimesh.util.concatenate(kept)

    # Only fix winding when watertight; on open meshes fix_winding can flip faces inside-out
    if repaired.is_watertight:
        trimesh.repair.fix_winding(repaired)
    trimesh.repair.fix_normals(repaired)

    # Only attempt hole filling if still non-watertight, and guard against spiky fan artifacts
    if not repaired.is_watertight:
        pre_fill = repaired.copy()
        pre_max_extent = float(pre_fill.extents.max()) if len(pre_fill.vertices) else 0.0
        trimesh.repair.fill_holes(repaired)
        post_max_extent = float(repaired.extents.max()) if len(repaired.vertices) else 0.0
        if (
            len(repaired.faces) == 0
            or (pre_max_extent > 0 and post_max_extent > pre_max_extent * 1.15)
            or len(repaired.faces) > len(pre_fill.faces) * 1.5
        ):
            print("Mesh repair: fill_holes produced abnormal geometry; keeping pre-fill repaired mesh.")
            repaired = pre_fill
        else:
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
    """Export binary GLB, OBJ+MTL+texture ZIP, raw STL, and repaired STL from TripoSR OBJ."""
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
    repaired_mesh, _ = _repair_mesh_copy(obj_path, apply_upright=True)
    repaired_mesh.export(repaired_stl_path)

    return {
        "glb_path": glb_path,
        "obj_zip_path": obj_zip_path,
        "stl_path": stl_path,
        "repaired_stl_path": repaired_stl_path,
    }


def _load_glb_as_mesh(source_glb_path: str) -> trimesh.Trimesh:
    """Load a glTF/GLB while properly baking scene node transforms into a single mesh."""
    loaded = trimesh.load(source_glb_path, process=False)
    if isinstance(loaded, trimesh.Scene):
        mesh = loaded.dump(concatenate=True)
    else:
        mesh = loaded
    return mesh


def export_assets_from_glb(source_glb_path: str, export_dir: str) -> dict[str, str]:
    """Keep TRELLIS / NVIDIA textured GLB intact and generate OBJ ZIP, STL, and repaired STL."""
    os.makedirs(export_dir, exist_ok=True)

    glb_path = os.path.join(export_dir, "mesh.glb")
    obj_zip_path = os.path.join(export_dir, "mesh_obj.zip")
    stl_path = os.path.join(export_dir, "mesh.stl")
    repaired_stl_path = os.path.join(export_dir, "repaired.stl")

    shutil.copyfile(source_glb_path, glb_path)
    with open(glb_path, "rb") as f:
        if f.read(4) != b"glTF":
            raise RuntimeError("Source GLB missing binary glTF header")

    mesh = _load_glb_as_mesh(source_glb_path)
    obj_temp_dir = os.path.join(export_dir, "_obj_tmp")
    os.makedirs(obj_temp_dir, exist_ok=True)
    obj_temp_path = os.path.join(obj_temp_dir, "mesh.obj")
    mesh.export(obj_temp_path, include_texture=True)

    with zipfile.ZipFile(obj_zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for fname in os.listdir(obj_temp_dir):
            zf.write(os.path.join(obj_temp_dir, fname), arcname=fname)

    mesh.export(stl_path)

    repaired_mesh, _ = _repair_mesh_copy(source_glb_path, apply_upright=False)
    repaired_mesh.export(repaired_stl_path)

    return {
        "glb_path": glb_path,
        "obj_zip_path": obj_zip_path,
        "stl_path": stl_path,
        "repaired_stl_path": repaired_stl_path,
    }
