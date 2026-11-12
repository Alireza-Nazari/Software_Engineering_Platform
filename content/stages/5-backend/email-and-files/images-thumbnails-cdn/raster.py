from io import BytesIO

from PIL import Image

# A 2 x 2 raster: red, green / blue, white.
grid = Image.new("RGB", (2, 2))
for position, color in {
    (0, 0): (255, 0, 0), (1, 0): (0, 255, 0),
    (0, 1): (0, 0, 255), (1, 1): (255, 255, 255),
}.items():
    grid.putpixel(position, color)

for file_format in ("PNG", "JPEG"):
    encoded = BytesIO()
    grid.save(encoded, format=file_format)
    with Image.open(BytesIO(encoded.getvalue())) as decoded:
        print(file_format, len(encoded.getvalue()), "bytes", decoded.mode,
              decoded.getpixel((0, 0)))
print("RGBA:", grid.convert("RGBA").getpixel((0, 0)))
