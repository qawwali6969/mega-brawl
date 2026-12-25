"""Cuts the browser and home-screen icons from their large source paintings.

Run: python3 assets/prepare_icons.py <folder with icon.png and maskable.png>
Writes favicon.ico and assets/icons/*.png.
"""
import sys
from pathlib import Path

from PIL import Image, ImageEnhance

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'icons'
FACE = (200, 20, 770, 590)  # the head alone, on the 1024px painting: the fist is lost below 64px


def pixels(source, grid, scale=1, colors=48):
    """Redraws the painting on a `grid`-pixel canvas and enlarges it by whole pixels."""
    small = source.resize((grid, grid), Image.Resampling.BOX)
    if grid < 128:
        small = ImageEnhance.Contrast(small).enhance(1.15)
    small = small.quantize(colors, Image.Quantize.MAXCOVERAGE, kmeans=4, dither=Image.Dither.NONE)
    return small.resize((grid * scale, grid * scale), Image.Resampling.NEAREST)


def main(folder):
    OUT.mkdir(exist_ok=True)
    icon, maskable = (Image.open(Path(folder) / name).convert('RGB') for name in ('icon.png', 'maskable.png'))
    face = icon.crop(FACE)
    for name, im in {
        'icon-512': pixels(icon, 128, 4),
        'icon-192': pixels(icon, 96, 2),
        'apple-touch-icon': pixels(icon, 90, 2),
        'maskable-512': pixels(maskable, 128, 4),
        'maskable-192': pixels(maskable, 96, 2),
        'favicon-32': pixels(face, 32),
        'favicon-16': pixels(face, 16),
    }.items():
        im.save(OUT / (name + '.png'), optimize=True)
    sizes = [pixels(face, n).convert('RGBA') for n in (48, 32, 16)]
    sizes[0].save(ROOT.parent / 'favicon.ico', sizes=[im.size for im in sizes], append_images=sizes[1:])


if __name__ == '__main__':
    main(sys.argv[1])
