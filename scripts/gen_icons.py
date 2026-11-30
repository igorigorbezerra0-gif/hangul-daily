from PIL import Image, ImageDraw, ImageFont
import pathlib
out = pathlib.Path(__file__).resolve().parent.parent / "public"
for size in (192, 512):
    img = Image.new("RGB", (size, size), "#090e17")
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype("C:/Windows/Fonts/malgunbd.ttf", int(size * 0.55))
    d.text((size / 2, size / 2), "한", fill="#82c1ff", font=font, anchor="mm")
    img.save(out / f"icon-{size}.png")
print("icons ok")
