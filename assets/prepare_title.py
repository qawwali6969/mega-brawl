"""Cuts the boot and title sheets from their large source paintings.

Run: python3 assets/prepare_title.py <folder with sega.png, logo.png and keyart.png>
Writes assets/sprites/title/{sega,logo,keyart}.png.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parent / 'sprites' / 'title'
VIEW = (320, 224)
SEGA_SIZE, SEGA_FRAMES = (184, 48), 24
LOGO_SIZE, LOGO_FRAMES = (166, 103), 12
SKY_SHIFT = 46
# Mega Drive colours carry three bits per channel.
SWEEP = [(0, 36, 146), (0, 73, 182), (0, 109, 219), (36, 146, 255), (109, 182, 255), (182, 219, 255), (219, 255, 255)]


def crop(im, solid):
    ys, xs = np.nonzero(solid)
    return im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))


def reduce(im, colors):
    return im.convert('RGB').quantize(colors, Image.Quantize.MAXCOVERAGE, kmeans=4, dither=Image.Dither.NONE)


def sega(source):
    """The wordmark in Mega Drive blues, with the palette cycling through it from left to right."""
    blue = np.array(source.convert('RGB')).astype(int)
    solid = blue[..., 0] < 128
    w, h = SEGA_SIZE
    cover = np.array(crop(Image.fromarray(solid.astype(np.uint8) * 255), solid).resize(SEGA_SIZE, Image.Resampling.BOX))
    sheet = np.zeros((h, w * SEGA_FRAMES, 4), np.uint8)
    xx = np.arange(w)[None, :] + np.arange(h)[:, None] * .4
    for i in range(SEGA_FRAMES):
        centre = -40 + i * (w + 100) / (SEGA_FRAMES - 1)
        glow = np.clip(1 - np.abs(xx - centre) / 40, 0, 1)
        cell = np.zeros((h, w, 4), np.uint8)
        cell[..., :3] = np.array(SWEEP)[1 + np.round(glow * (len(SWEEP) - 2)).astype(int)]
        # One lighter step on the curves, as the console's own logo tiles did.
        cell[..., 3] = np.select([cover > 170, cover > 85], [255, 128], 0)
        sheet[:, i * w:(i + 1) * w] = cell
    return Image.fromarray(sheet)


def logo(source):
    a = np.array(source.convert('RGB')).astype(int)
    solid = ~((a[..., 0] > 150) & (a[..., 2] > 150) & (a[..., 1] < 110))
    w, h = LOGO_SIZE
    # Weighted so the magenta key never bleeds into the outline.
    rgba = np.dstack([a * solid[..., None], solid * 255]).astype(np.uint8)
    small = np.array(crop(Image.fromarray(rgba), solid).resize(LOGO_SIZE, Image.Resampling.BOX)).astype(float)
    alpha = small[..., 3]
    face = np.array(reduce(Image.fromarray(np.uint8(np.clip(small[..., :3], 0, 255))), 40).convert('RGB')).astype(float)
    sheet = np.zeros((h, w * LOGO_FRAMES, 4), np.uint8)
    xx = np.arange(w)[None, :] + np.arange(h)[:, None] * .6
    lit = face.max(-1) > 170
    for i in range(LOGO_FRAMES):
        centre = -20 + i * (w + h * .6 + 40) / (LOGO_FRAMES - 1)
        band = np.abs(xx - centre)
        shine = np.where(band < 5, .8, np.where(band < 9, .4, 0)) * lit * (i > 0)
        cell = face + (255 - face) * shine[..., None]
        sheet[:, i * w:(i + 1) * w] = np.dstack([cell, (alpha > 127) * 255]).astype(np.uint8)
    return Image.fromarray(sheet)


def keyart(source):
    """The heroes low in the frame, with the top of the sky continued upwards behind the logo."""
    small = source.convert('RGB').resize(VIEW, Image.Resampling.BOX)
    canvas = Image.new('RGB', VIEW)
    top = np.array(small)[:4].reshape(-1, 3)
    canvas.paste(tuple(int(v) for v in np.median(top, axis=0)), (0, 0, *VIEW))
    canvas.paste(small, (0, SKY_SHIFT))
    a = np.array(canvas).astype(float)
    a[-34:] *= np.linspace(1, .22, 34)[:, None, None]
    return reduce(Image.fromarray(a.astype(np.uint8)), 128)


def main(folder):
    OUT.mkdir(exist_ok=True)
    for name, make in (('sega', sega), ('logo', logo), ('keyart', keyart)):
        make(Image.open(Path(folder) / (name + '.png'))).save(OUT / (name + '.png'), optimize=True)


if __name__ == '__main__':
    main(sys.argv[1])
