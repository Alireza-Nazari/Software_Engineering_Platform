from io import BytesIO

from PIL import Image

from thumbnail_pipeline import make_thumbnail

# A seller's phone photo: stored sideways, with a GPS block in its EXIF.
exif = Image.Exif()
exif[274] = 6  # Orientation: display rotated a quarter turn
gps = exif.get_ifd(0x8825)  # GPS block
gps[1] = "N"
gps[2] = (52.0, 31.0, 12.0)
phone = BytesIO()
Image.new("RGB", (600, 400), "teal").save(phone, format="JPEG", exif=exif)
raw = phone.getvalue()


def describe(label: str, jpeg: bytes) -> None:
    with Image.open(BytesIO(jpeg)) as image:
        found = image.getexif()
        print(label, image.size, "orientation:", found.get(274),
              "GPS:", bool(found.get_ifd(0x8825)))


# Buggy worker 1: shrink the pixels, drop all metadata, never transpose.
with Image.open(BytesIO(raw)) as source:
    naive = source.copy()
    naive.thumbnail((320, 320))
    out = BytesIO()
    naive.save(out, format="JPEG")
describe("drop EXIF:   ", out.getvalue())

# Buggy worker 2: shrink the pixels but carry the original EXIF along.
with Image.open(BytesIO(raw)) as source:
    naive = source.copy()
    naive.thumbnail((320, 320))
    out = BytesIO()
    naive.save(out, format="JPEG", exif=source.getexif())
describe("copy EXIF:   ", out.getvalue())

# Fixed worker: the bounded pipeline from the previous section.
_, body = make_thumbnail(raw, "card")
describe("fixed:       ", body)
