"""Build the QAWWALI boot sprite strip from the original artwork."""

import argparse
from collections import deque
from pathlib import Path

from PIL import Image, ImageDraw, ImageOps


FRAME = (64, 88)
BOB = (0, -1, -2, -2, -1, 0, 1, 1)


def cup_sprite(path):
    source = Image.open(path).convert("RGB")
    bounds = source.convert("L").point(lambda value: 255 if value > 16 else 0).getbbox()
    if bounds is None:
        raise ValueError("No logo found on the black background")
    cup = ImageOps.expand(source.crop(bounds), border=20)
    cup.thumbnail((48, 66), Image.Resampling.NEAREST)
    cup = cup.quantize(colors=32, dither=Image.Dither.NONE).convert("RGBA")
    width, height = cup.size
    pixels = cup.load()
    edge = deque([(0, 0)])
    while edge:
        x, y = edge.popleft()
        r, g, b, a = pixels[x, y]
        if not a or max(r, g, b) > 8:
            continue
        pixels[x, y] = (0, 0, 0, 0)
        edge.extend((i, j) for i, j in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1))
                    if 0 <= i < width and 0 <= j < height)
    return cup


def make_sheet(cup):
    width, height = FRAME
    strip = Image.new("RGBA", (width * len(BOB), height))
    left = (width - cup.width) // 2
    for index, bob in enumerate(BOB):
        frame = Image.new("RGBA", FRAME)
        draw = ImageDraw.Draw(frame)
        for plume, offset in enumerate((-9, 0, 9)):
            age = (index + 3 * plume) % len(BOB)
            x = width // 2 + offset + (age % 4 - 2) * (1 if plume % 2 else -1)
            y = 21 + bob - age * 2
            color = (255, 216, 161, 195 - age * 22)
            draw.line([(x - 1, y - 3), (x - 1, y - 1), (x + 1, y - 1), (x + 1, y + 2)], fill=color)
        shine = cup.copy()
        pixels = shine.load()
        lead = index * 8 - 7
        for y in range(shine.height):
            for x in range(shine.width):
                r, g, b, a = pixels[x, y]
                distance = abs(x + (y - 32) // 3 - lead)
                if a and r > 120 and r - g > 20 and g > b * 1.45 and distance < 3:
                    pixels[x, y] = (min(255, r + 18), min(255, g + 44 - distance * 9),
                                    min(255, b + 68 - distance * 14), a)
        frame.alpha_composite(shine, (left, height - cup.height - 1 + bob))
        strip.paste(frame, (index * width, 0))
    return strip


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Original QAWWALI image")
    args = parser.parse_args()
    make_sheet(cup_sprite(args.source)).save(Path(__file__).parent / "sprites" / "qawwali_logo.png")
