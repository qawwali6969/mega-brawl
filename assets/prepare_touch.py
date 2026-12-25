"""Cuts the drawn touch controls in assets/raw into sprites. Run: python3 assets/prepare_touch.py"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

from px import INK, rgb

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'sprites' / 'touch'
FONT = json.loads((ROOT / 'font.json').read_text(encoding='utf-8'))
CELL = 64
# Sheet columns, in the order style.css reads them; the rows are released and pressed.
LABELS = ('HIT', 'JUMP', 'SPEC', 'DODGE')


def raw(name):
    return Image.open(ROOT / 'raw' / f'touch_{name}.png').convert('RGBA')


def sprite(art, size, colors=48):
    """Crops to the drawing, shrinks it to a square, and hardens its edge and palette."""
    solid = np.array(art)[..., 3] > 128
    ys, xs = np.where(solid.any(1))[0], np.where(solid.any(0))[0]
    art = art.crop((xs[0], ys[0], xs[-1] + 1, ys[-1] + 1))
    small = art.convert('RGBa').resize((size, size), Image.Resampling.BOX).convert('RGBA')
    mask = small.getchannel('A').point(lambda a: 255 if a > 115 else 0)
    out = small.convert('RGB').quantize(colors, dither=Image.Dither.NONE).convert('RGBA')
    out.putalpha(mask)
    clear = Image.new('RGBA', out.size)
    clear.paste(out, mask=mask)
    return clear


def label(word, pressed):
    """Pixel-font word with an ink outline."""
    bits = np.zeros((9, len(word) * 6 + 1), bool)
    for i, char in enumerate(word):
        for y, row in enumerate(FONT[char]):
            for n in range(5):
                bits[y + 1, i * 6 + n + 1] = bool(row & (16 >> n))
    edge = np.zeros_like(bits)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            edge |= np.roll(bits, (dy, dx), (0, 1))
    out = np.zeros((*bits.shape, 4), np.uint8)
    out[edge] = (*INK, 255)
    out[bits] = (*rgb('#ffca62' if pressed else '#fff6d6').astype(int), 255)
    return Image.fromarray(out)


def build():
    OUT.mkdir(parents=True, exist_ok=True)
    sheet = raw('buttons')
    w, h = sheet.width // len(LABELS), sheet.height // 2
    buttons = Image.new('RGBA', (CELL * len(LABELS), CELL * 2))
    for row in range(2):
        for i, word in enumerate(LABELS):
            art = sprite(sheet.crop((i * w, row * h, (i + 1) * w, (row + 1) * h)), CELL)
            text = label(word, row)
            art.alpha_composite(text, ((CELL - text.width) // 2, CELL - text.height - 4))
            buttons.paste(art, (i * CELL, row * CELL))
    buttons.save(OUT / 'buttons.png', optimize=True)

    stick = raw('stick')
    half = int(stick.width * .57)
    sprite(stick.crop((0, 0, half, stick.height)), 72, 24).save(OUT / 'base.png', optimize=True)
    sprite(stick.crop((half, 0, stick.width, stick.height)), 34, 16).save(OUT / 'ball.png', optimize=True)


build()
