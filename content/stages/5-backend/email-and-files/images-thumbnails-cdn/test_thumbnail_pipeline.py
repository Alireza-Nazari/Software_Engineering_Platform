"""Run with: python3 -m unittest -v test_thumbnail_pipeline.py"""

from hashlib import sha256
from io import BytesIO
import unittest
from unittest.mock import patch

from PIL import Image, UnidentifiedImageError

import thumbnail_pipeline as pipeline


def encoded(image: Image.Image) -> bytes:
    buffer = BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


class ThumbnailTests(unittest.TestCase):
    def test_variants_start_from_original(self) -> None:
        raw = encoded(Image.new("RGB", (1200, 800), "navy"))
        for variant, expected in [("card", (320, 213)), ("detail", (960, 640))]:
            _, body = pipeline.make_thumbnail(raw, variant)
            with Image.open(BytesIO(body)) as result:
                self.assertEqual(result.size, expected)
                self.assertEqual(result.format, "JPEG")
                self.assertEqual(result.mode, "RGB")

    def test_small_image_is_not_enlarged(self) -> None:
        raw = encoded(Image.new("RGB", (8, 4), "navy"))
        _, body = pipeline.make_thumbnail(raw, "detail")
        with Image.open(BytesIO(body)) as result:
            self.assertEqual(result.size, (8, 4))

    def test_transparency_becomes_white(self) -> None:
        raw = encoded(Image.new("RGBA", (8, 8), (255, 0, 0, 0)))
        _, body = pipeline.make_thumbnail(raw, "card")
        with Image.open(BytesIO(body)) as result:
            # Allow lossy encoder rounding while requiring a white background.
            pixel = result.getpixel((0, 0))
            assert isinstance(pixel, tuple)
            self.assertTrue(all(value >= 250 for value in pixel))

    def test_orientation_applied_and_metadata_removed(self) -> None:
        source = Image.new("RGB", (8, 4), "navy")
        metadata = Image.Exif()
        metadata[274] = 6
        metadata[315] = "Private author"
        buffer = BytesIO()
        source.save(buffer, format="PNG", exif=metadata)
        _, body = pipeline.make_thumbnail(buffer.getvalue(), "card")
        with Image.open(BytesIO(body)) as result:
            self.assertEqual(result.size, (4, 8))
            self.assertEqual(len(result.getexif()), 0)
            self.assertNotIn("icc_profile", result.info)

    def test_identity_tracks_bytes_and_retry(self) -> None:
        first = encoded(Image.new("RGB", (20, 10), "navy"))
        second = encoded(Image.new("RGB", (20, 10), "red"))
        key, body = pipeline.make_thumbnail(first, "card")
        self.assertEqual(key, f"thumbs/v1/{sha256(body).hexdigest()}/card.jpg")
        self.assertEqual((key, body), pipeline.make_thumbnail(first, "card"))
        self.assertNotEqual(key, pipeline.make_thumbnail(second, "card")[0])

    def test_invalid_variant_and_encoded_size(self) -> None:
        raw = encoded(Image.new("RGB", (3, 2), "navy"))
        with self.assertRaisesRegex(ValueError, "unknown variant"):
            pipeline.make_thumbnail(raw, "arbitrary-size")
        with self.assertRaisesRegex(ValueError, "encoded byte limit"):
            pipeline.make_thumbnail(b"", "card")
        with patch.object(pipeline, "MAX_BYTES", len(raw) - 1):
            with self.assertRaisesRegex(ValueError, "encoded byte limit"):
                pipeline.make_thumbnail(raw, "card")

    def test_pixel_limit_and_pillow_warning(self) -> None:
        raw = encoded(Image.new("RGB", (3, 2), "navy"))
        with patch.object(pipeline, "MAX_PIXELS", 5):
            with self.assertRaisesRegex(ValueError, "pixel limit"):
                pipeline.make_thumbnail(raw, "card")
        with patch.object(Image, "MAX_IMAGE_PIXELS", 5):
            with self.assertRaises(Image.DecompressionBombWarning):
                pipeline.make_thumbnail(raw, "card")

    def test_malformed_and_truncated_inputs(self) -> None:
        raw = encoded(Image.new("RGB", (3, 2), "navy"))
        for invalid in (b"not an image", raw[:24]):
            with self.assertRaises((UnidentifiedImageError, OSError)):
                pipeline.make_thumbnail(invalid, "card")

    def test_profile_requires_explicit_conversion(self) -> None:
        buffer = BytesIO()
        Image.new("RGB", (3, 2), "navy").save(
            buffer, format="PNG", icc_profile=b"profile requiring conversion"
        )
        with self.assertRaisesRegex(ValueError, "color profile"):
            pipeline.make_thumbnail(buffer.getvalue(), "card")

    def test_animation_is_rejected(self) -> None:
        buffer = BytesIO()
        Image.new("RGB", (3, 2), "navy").save(
            buffer,
            format="PNG",
            save_all=True,
            append_images=[Image.new("RGB", (3, 2), "red")],
            duration=100,
            loop=0,
        )
        with self.assertRaisesRegex(ValueError, "animation"):
            pipeline.make_thumbnail(buffer.getvalue(), "card")


if __name__ == "__main__":
    unittest.main()
