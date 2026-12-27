"""Pack the later areas of each stage from paintings into native near layers.

Save each painting as assets/raw/area_<stage>_<1|2>.png (3:1, transparent sky, not committed), then run this script.
"""

from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
WIDTH, HEIGHT, BASE = 512, 152, 148
# The strip keeps clear of the sky the first area leaves open, so the far layer still shows.
TALLEST = 118


def pack(path):
    art = Image.open(path).convert("RGBA")
    # Lamp glows fade into the sky; the game's layers have hard edges.
    mask = art.getchannel("A").point(lambda a: 255 if a > 200 else 0)
    art = art.convert("RGB")
    _, top, _, bottom = mask.getbbox()
    size = (WIDTH, min(TALLEST, round((bottom - top) * WIDTH / art.width)))
    box = (0, top, art.width, bottom)
    # Premultiplied, so no hidden colour bleeds into the outline.
    black = Image.composite(art, Image.new("RGB", art.size), mask).crop(box).resize(size, Image.Resampling.BOX)
    coverage = mask.crop(box).resize(size, Image.Resampling.BOX)
    alpha = coverage.point(lambda a: 255 if a > 150 else 0)
    cover = coverage.load()
    pixels = black.load()
    for y in range(size[1]):
        for x in range(WIDTH):
            if 0 < cover[x, y] < 255:
                pixels[x, y] = tuple(min(255, c * 255 // cover[x, y]) for c in pixels[x, y])
    body = black.quantize(56, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    layer = Image.new("RGBA", (WIDTH, HEIGHT))
    layer.paste(body, (0, BASE - size[1]), alpha)
    # A dark sill carries the wall down behind the kerb.
    sill = body.crop((0, size[1] - 1, WIDTH, size[1])).resize((WIDTH, HEIGHT - BASE), Image.Resampling.NEAREST)
    layer.paste(sill.point(lambda c: c // 3), (0, BASE))
    return layer


def main():
    for path in sorted((HERE / "raw").glob("area_*.png")):
        _, stage, area = path.stem.split("_")
        pack(path).save(HERE / "stages" / f"stage{stage}" / f"near{area}.png", optimize=True)


if __name__ == "__main__":
    main()
