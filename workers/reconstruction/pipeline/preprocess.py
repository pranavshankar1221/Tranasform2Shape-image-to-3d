import io
import os
from dataclasses import dataclass

import cv2
import numpy as np
import rembg
from PIL import Image, ImageOps

_REMBG_SESSION = None


def _get_rembg_session():
    global _REMBG_SESSION
    if _REMBG_SESSION is None:
        _REMBG_SESSION = rembg.new_session("u2net")
    return _REMBG_SESSION


@dataclass
class PreprocessResult:
    cutout_path: str
    prepped_path: str
    warnings: list[str]


def _compute_warnings(rgb_np: np.ndarray, alpha_np: np.ndarray) -> list[str]:
    warnings: list[str] = []
    h, w = alpha_np.shape
    mask = alpha_np > 20
    mask_ratio = float(np.count_nonzero(mask)) / float(max(h * w, 1))

    if mask_ratio < 0.05:
        warnings.append("Detected object is very small in the frame; try moving closer for better detail.")

    if (
        np.any(mask[0, :])
        or np.any(mask[-1, :])
        or np.any(mask[:, 0])
        or np.any(mask[:, -1])
    ):
        warnings.append("Object touches the image border and may be cropped; leave some margin around the subject.")

    ys, xs = np.where(mask)
    if len(xs) > 0 and len(ys) > 0:
        crop_rgb = rgb_np[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]
        gray = cv2.cvtColor(crop_rgb, cv2.COLOR_RGB2GRAY)
        blur_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        if blur_var < 60.0:
            warnings.append("Photo appears slightly blurry; a sharper image will produce cleaner 3D edges.")

    return warnings


def preprocess_image(source_bytes: bytes, work_dir: str) -> PreprocessResult:
    """Validate image bytes, fix EXIF orientation, remove background, and prep 50%-gray input."""
    os.makedirs(work_dir, exist_ok=True)

    # Verify image integrity before decoding
    with Image.open(io.BytesIO(source_bytes)) as probe:
        probe.verify()

    with Image.open(io.BytesIO(source_bytes)) as raw:
        oriented = ImageOps.exif_transpose(raw).convert("RGBA")

    session = _get_rembg_session()
    cutout = rembg.remove(oriented, session=session).convert("RGBA")

    rgba_np = np.array(cutout)
    warnings = _compute_warnings(rgba_np[:, :, :3], rgba_np[:, :, 3])

    # Crop to object bounds and pad onto a square transparent canvas with ~15% margin
    bbox = cutout.getbbox()
    if bbox:
        cropped = cutout.crop(bbox)
        cw, ch = cropped.size
        side = max(int(max(cw, ch) / 0.85), 1)
        padded_cutout = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        offset = ((side - cw) // 2, (side - ch) // 2)
        padded_cutout.paste(cropped, offset, cropped)
    else:
        padded_cutout = cutout

    cutout_path = os.path.join(work_dir, "cutout.png")
    padded_cutout.save(cutout_path, format="PNG")

    # Composite onto 50% gray (127, 127, 127) for TripoSR --no-remove-bg
    gray_bg = Image.new("RGBA", padded_cutout.size, (127, 127, 127, 255))
    gray_bg.paste(padded_cutout, (0, 0), padded_cutout)
    prepped_rgb = gray_bg.convert("RGB")

    prepped_path = os.path.join(work_dir, "prepped_input.png")
    prepped_rgb.save(prepped_path, format="PNG")

    return PreprocessResult(
        cutout_path=cutout_path,
        prepped_path=prepped_path,
        warnings=warnings,
    )
