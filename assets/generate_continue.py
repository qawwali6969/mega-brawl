"""Packs the CONTINUE? screen art from assets/raw into assets/sprites/continue.png. See SPRITES.md."""
import json
import re
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
RAW = ROOT / 'raw'
SPRITES = ROOT / 'sprites'
WIDTH = 320


def keyed(name):
    """Load a raw sheet with its flat magenta (or already transparent) background cleared."""
    art = np.array(Image.open(RAW / f'continue_{name}.png').convert('RGBA')).astype(int)
    r, g, b, a = np.moveaxis(art, -1, 0)
    art[(a < 128) | ((np.minimum(r, b) - g > 110) & (abs(r - b) < 70))] = 0
    art[..., 3] = np.where(art[..., 3] > 0, 255, 0)
    return Image.fromarray(art.astype(np.uint8))


def shrink(art, box, size, colors=32):
    """Area-average a crop, then snap it back to hard edges and a small palette."""
    crop = np.array(art.crop(box)).astype(float)
    crop[..., :3] *= crop[..., 3:] / 255
    small = np.stack([np.array(Image.fromarray(crop[..., i].astype(np.float32)).resize(size, Image.Resampling.BOX))
                      for i in range(4)], -1)
    solid = small[..., 3] >= 128
    small[..., :3] /= np.maximum(small[..., 3:], 1) / 255
    flat = Image.fromarray(small[..., :3].clip(0, 255).astype(np.uint8)).quantize(colors, dither=Image.Dither.NONE)
    out = np.dstack([np.array(flat.convert('RGB')), solid * 255]).astype(np.uint8)
    out[~solid] = 0
    return Image.fromarray(out)


def tight(art, box):
    x, y = box[:2]
    left, top, right, bottom = art.crop(box).getbbox()
    return x + left, y + top, x + right, y + bottom


def scaled(art, box, scale, **options):
    left, top, right, bottom = box
    return shrink(art, box, (max(1, round((right - left) * scale)), max(1, round((bottom - top) * scale))), **options)


def build():
    out = {}
    logo = keyed('logo')
    box = tight(logo, (0, 0, *logo.size))
    out['title'] = scaled(logo, box, 216 / (box[2] - box[0]))
    digits = keyed('digits')
    edges, h = (0, 335, 630, 925, 1230, digits.width), digits.height // 2
    for n in range(10):
        cell = (edges[n % 5], n // 5 * h, edges[n % 5 + 1], (n // 5 + 1) * h)
        # One scale for all ten keeps the stroke weight steady through the countdown.
        out[f'digit_{n}'] = scaled(digits, tight(digits, cell), 82 / 372)
    portraits = keyed('portraits')
    for n, name in enumerate(('rivet', 'nika', 'goran')):
        w = portraits.width / 3
        box = tight(portraits, (int(n * w), 0, int((n + 1) * w), portraits.height))
        # The widest bust sets the scale, so all three share one pixel size.
        out['beaten_' + name] = scaled(portraits, box, 76 / 490, colors=64)
    coin = keyed('coin')
    for n, (left, right) in enumerate(((40, 285), (315, 520), (580, 735), (845, 935), (1060, 1200), (1275, 1490))):
        out[f'coin_{n}'] = scaled(coin, tight(coin, (left, 60, right, 360)), 20 / 230, colors=12)
    out['door'] = scaled(coin, tight(coin, (340, 430, 1200, 950)), 96 / 810)
    return out


def main():
    frames, places = {}, []
    x = y = row = 0
    for name, art in build().items():
        if x + art.width > WIDTH:
            x, y, row = 0, y + row + 1, 0
        frames[name] = [x, y, *art.size]
        places.append((art, (x, y)))
        x += art.width + 1
        row = max(row, art.height)
    sheet = Image.new('RGBA', (WIDTH, y + row))
    for art, spot in places:
        sheet.paste(art, spot)
    sheet.save(SPRITES / 'continue.png', optimize=True)

    manifest = SPRITES / 'manifest.json'
    sheets = json.loads(manifest.read_text())
    sheets['continue'] = frames
    manifest.write_text(re.sub(r'\[[\d\s,]+\]', lambda m: '[' + ', '.join(re.findall(r'\d+', m[0])) + ']',
                               json.dumps(sheets, indent=2)) + '\n')


if __name__ == '__main__':
    main()
