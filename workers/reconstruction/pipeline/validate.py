import trimesh


def validate_mesh(obj_path: str) -> dict[str, int | bool]:
    """Inspect geometry metrics on a separate mesh copy for job.meshReport."""
    mesh = trimesh.load(obj_path, force="mesh")
    return {
        "triangles": int(len(mesh.faces)),
        "components": int(mesh.body_count),
        "isWatertight": bool(mesh.is_watertight),
    }
