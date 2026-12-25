"""Build the boot strip from the original black-and-gold QAWWALI cup."""

import argparse
from pathlib import Path

from PIL import Image


def make_sheet(source):
    # Keep the sleeve lettering on the same pixel grid as the rest of the cup.
    cup = source.convert("RGB").crop((500, 420, 1100, 1250))
    cup = cup.resize((120, 166), Image.Resampling.NEAREST)
    width, height = cup.size
    frames = 40
    sheet = Image.new("RGB", (width * (frames + 1), height))
    sheet.paste(cup)

    # A diagonal light pass over the original pixels. Leave black ink untouched.
    lit = cup.point(lambda v: min(255, max(v, 2 * v - 24)))
    soft = Image.blend(cup, lit, .45)
    for i in range(frames):
        frame = cup.copy()
        for y in range(height):
            x = 4 * i - y // 5
            for start, end, light in [(-11, -8, soft), (-5, 0, soft), (0, 6, lit), (6, 9, soft)]:
                box = (x + start, y, x + end, y + 1)
                frame.paste(light.crop(box), box)
        sheet.paste(frame, ((i + 1) * width, 0))
    # Reserve half the palette for the unlit artwork.
    palette = Image.new("P", (1, 1))
    palette.putpalette(cup.quantize(32).getpalette()[:96]
                       + soft.quantize(16).getpalette()[:48]
                       + lit.quantize(12).getpalette()[:36]
                       + [160, 150, 148, 186, 177, 175, 216, 210, 208, 255, 255, 255])
    return sheet.quantize(palette=palette, dither=Image.Dither.NONE)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Original 1600x1600 QAWWALI artwork")
    args = parser.parse_args()
    make_sheet(Image.open(args.source)).save(Path(__file__).parent / "sprites" / "qawwali_logo.png")
