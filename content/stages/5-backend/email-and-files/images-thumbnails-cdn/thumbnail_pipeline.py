"""A bounded, local thumbnail job. Requires Pillow 13.0.0 and Python 3.13.

Run with: python3 thumbnail_pipeline.py
The dictionary in main() models object storage; no network requests are made.
"""

from hashlib import sha256
from io import BytesIO
import warnings

from PIL import Image, ImageOps

MAX_BYTES = 8_000_000
MAX_PIXELS = 8_000_000
VARIANTS = {"card": (320, 320), "detail": (960, 960)}
PUBLIC_HEADERS = {
    "Content-Type": "image/jpeg",
    "Cache-Control": "public, max-age=31536000, immutable",
}


def make_thumbnail(raw: bytes, variant: str) -> tuple[str, bytes]:
    """Return a content-addressed key and JPEG bytes, or reject the input.

    Policy: static JPEG/PNG; unprofiled L/LA/P/RGB/RGBA treated as sRGB;
    contain without enlargement; white background; no source metadata.
    Caller must bound the upload before building raw and authorize publication.
    """
    if variant not in VARIANTS:
        raise ValueError("unknown variant")
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("encoded byte limit")

    with warnings.catch_warnings():
        warnings.simplefilter("error", Image.DecompressionBombWarning)
        with Image.open(BytesIO(raw), formats=("JPEG", "PNG")) as source:
            if source.width * source.height > MAX_PIXELS:
                raise ValueError("pixel limit")
            if getattr(source, "n_frames", 1) != 1:
                raise ValueError("animation is not supported")
            if source.mode not in {"L", "LA", "P", "RGB", "RGBA"}:
                raise ValueError("unsupported color mode")
            if source.info.get("icc_profile"):
                raise ValueError("color profile conversion is required")
            source.load()  # Force decoding while errors can still reject the job.
            upright = ImageOps.exif_transpose(source)
            rgba = upright.convert("RGBA")
            rgba.thumbnail(VARIANTS[variant], Image.Resampling.LANCZOS)

            # A new canvas receives pixels, not the source's metadata.
            clean = Image.new("RGB", rgba.size, "white")
            clean.paste(rgba, (0, 0), rgba.getchannel("A"))
            output = BytesIO()
            clean.save(output, format="JPEG", quality=85, optimize=True)

    body = output.getvalue()
    digest = sha256(body).hexdigest()
    return f"thumbs/v1/{digest}/{variant}.jpg", body


def main() -> None:
    # Construct a repeatable fixture instead of requiring a downloaded photo.
    uploaded = BytesIO()
    Image.new("RGBA", (1200, 800), (30, 90, 150, 128)).save(
        uploaded, format="PNG"
    )
    raw = uploaded.getvalue()
    objects: dict[str, bytes] = {}
    manifest: dict[str, str] = {}
    for variant in VARIANTS:
        key, body = make_thumbnail(raw, variant)
        objects[key] = body
        manifest[variant] = key  # Publish the reference after storing the bytes.
        with Image.open(BytesIO(objects[key])) as check:
            print(variant, check.size, check.mode, check.format)
    key, body = make_thumbnail(raw, "card")
    objects[key] = body
    print("objects after retry:", len(objects))
    print("card URL unchanged:", manifest["card"] == key)
    print("Content-Type:", PUBLIC_HEADERS["Content-Type"])
    print("Cache-Control:", PUBLIC_HEADERS["Cache-Control"])


if __name__ == "__main__":
    main()
