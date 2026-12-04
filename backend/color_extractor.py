"""Image color palette extraction and normalization module."""

from __future__ import annotations

import io
from PIL import Image, ImageOps, UnidentifiedImageError
import numpy as np
from sklearn.cluster import KMeans

try:
    from .schemas import ColorSwatch
except ImportError:  # pragma: no cover
    from schemas import ColorSwatch


class InvalidImageError(ValueError):
    """Raised when uploaded bytes cannot be decoded as a valid image."""


def _open_oriented_image(image_bytes: bytes) -> Image.Image:
    if not image_bytes:
        raise InvalidImageError("上传的图片文件为空。")
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            img.load()
            oriented = ImageOps.exif_transpose(img)
            return oriented.copy()
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise InvalidImageError("无法识别图片格式，请上传有效的 JPG、PNG 或 WebP 图片。") from exc


def extract_palette(image_bytes: bytes, n_colors: int = 5) -> list[ColorSwatch]:
    """Extract top dominant colors using K-Means clustering on RGB pixels."""
    img = _open_oriented_image(image_bytes)
    work_img = img.copy()
    work_img.thumbnail((200, 200), Image.Resampling.LANCZOS)

    has_alpha = work_img.mode in ("RGBA", "LA") or (
        work_img.mode == "P" and "transparency" in work_img.info
    )
    if has_alpha:
        rgba_img = work_img.convert("RGBA")
        arr = np.asarray(rgba_img, dtype=np.uint8)
        alpha_mask = arr[:, :, 3] > 32
        if np.any(alpha_mask):
            pixels = arr[alpha_mask][:, :3].astype(np.float32)
        else:
            rgb_img = work_img.convert("RGB")
            pixels = np.asarray(rgb_img, dtype=np.float32).reshape(-1, 3)
    else:
        rgb_img = work_img.convert("RGB")
        pixels = np.asarray(rgb_img, dtype=np.float32).reshape(-1, 3)

    if len(pixels) == 0:
        raise InvalidImageError("图片中未包含有效像素数据。")

    unique_pixels = np.unique(pixels.astype(np.uint8), axis=0)
    k = max(1, min(int(n_colors), len(unique_pixels)))

    if k == 1:
        r, g, b = [int(v) for v in np.clip(np.round(unique_pixels[0]), 0, 255)]
        is_light = (0.299 * r + 0.587 * g + 0.114 * b) > 165
        return [
            ColorSwatch(
                hex=f"#{r:02X}{g:02X}{b:02X}",
                rgb=[r, g, b],
                ratio=1.0,
                percentage=100.0,
                is_light=bool(is_light),
            )
        ]

    kmeans = KMeans(n_clusters=k, n_init=10, random_state=42)
    labels = kmeans.fit_predict(pixels)
    counts = np.bincount(labels, minlength=k)
    order = np.argsort(-counts)

    total_pixels = float(counts.sum())
    raw_ratios = [float(counts[idx]) / total_pixels for idx in order]

    rounded_ratios = [round(r, 4) for r in raw_ratios]
    ratio_drift = round(1.0 - sum(rounded_ratios), 4)
    rounded_ratios[0] = round(max(0.0, min(1.0, rounded_ratios[0] + ratio_drift)), 4)

    rounded_percentages = [round(r * 100.0, 1) for r in raw_ratios]
    pct_drift = round(100.0 - sum(rounded_percentages), 1)
    rounded_percentages[0] = round(max(0.0, min(100.0, rounded_percentages[0] + pct_drift)), 1)

    swatches: list[ColorSwatch] = []
    for pos, cluster_idx in enumerate(order):
        center = np.clip(np.round(kmeans.cluster_centers_[cluster_idx]), 0, 255).astype(int)
        r, g, b = int(center[0]), int(center[1]), int(center[2])
        is_light = (0.299 * r + 0.587 * g + 0.114 * b) > 165
        swatches.append(
            ColorSwatch(
                hex=f"#{r:02X}{g:02X}{b:02X}",
                rgb=[r, g, b],
                ratio=rounded_ratios[pos],
                percentage=rounded_percentages[pos],
                is_light=bool(is_light),
            )
        )

    return swatches


def prepare_image_for_gemini(image_bytes: bytes, max_edge: int = 1280) -> tuple[bytes, str]:
    """Normalize uploaded image orientation, size, and encoding to JPEG for Gemini multimodal input."""
    img = _open_oriented_image(image_bytes)
    if img.mode in ("RGBA", "LA") or (img.mode == "P" and "transparency" in img.info):
        rgba = img.convert("RGBA")
        background = Image.new("RGB", rgba.size, (246, 244, 239))
        background.paste(rgba, mask=rgba.split()[3])
        rgb_img = background
    else:
        rgb_img = img.convert("RGB")

    if max(rgb_img.size) > max_edge:
        rgb_img.thumbnail((max_edge, max_edge), Image.Resampling.LANCZOS)

    out_buf = io.BytesIO()
    rgb_img.save(out_buf, format="JPEG", quality=88, optimize=True)
    return out_buf.getvalue(), "image/jpeg"
