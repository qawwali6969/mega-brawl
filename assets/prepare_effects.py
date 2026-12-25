"""Cuts the drawn effect sheets in assets/raw into game-size strips. Run: python3 assets/prepare_effects.py

Move and hit effects are stored in five flat tones, which gen_fx.py swaps for each palette.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from px import INK, rgb

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'sprites' / 'fx'
TONES = np.array([rgb(c) for c in ('#8a3014', '#f07820', '#ffc83c', '#fff0a0', '#ffffff')])
LARGE, SMALL, TINY = 1.4, .75, .45

# sheet, top and bottom of the row, columns, width in the game, extra sizes
STRIPS = {
    'hit_light': ('hits', 0, 265, 5, 32, ()),
    'hit_heavy': ('hits', 265, 520, 5, 52, ()),
    'hit_block': ('hits', 520, 760, 5, 34, ()),
    'hit_dust': ('hits', 760, 1024, 5, 42, ()),
    'sweep': ('moves', 0, 285, 4, 60, (LARGE, SMALL)),
    'gale': ('moves', 285, 500, 4, 78, (LARGE,)),
    'cyclone': ('moves', 500, 770, 4, 72, (LARGE, SMALL)),
    'flame': ('moves', 770, 1024, 4, 52, (LARGE, SMALL)),
    'bolt': ('boss', 0, 222, 4, 56, (LARGE, TINY)),
    'eruption': ('boss', 222, 490, 4, 52, (LARGE,)),
    'claws': ('boss', 490, 735, 4, 46, (SMALL,)),
    'flash': ('boss', 735, 1024, 4, 34, (LARGE, SMALL)),
    'aura': ('tall', 0, 343, 4, 62, (LARGE,)),
    'portal': ('tall', 343, 677, 4, 50, (LARGE,)),
    'barrier': ('tall', 677, 1024, 4, 32, (LARGE, SMALL)),
}
# left, top, right, bottom, height in the game
WORDS = {
    'pow': (0, 0, 800, 245, 24), 'bam': (800, 0, 1536, 245, 24), 'boom': (0, 245, 880, 475, 28),
    'ko': (880, 245, 1536, 490, 30), 'k_o': (0, 480, 750, 760, 40), 'revived': (750, 505, 1536, 740, 25),
    'team_super': (0, 760, 1536, 1024, 34),
}
LABEL_ROWS = (0, 137, 268, 400, 530, 662, 784, 900, 1024)
LABELS = (('strike', 'juggle', 'perfect', 'dodge', 'guard', 'armor', 'super', 'phase_2'),
          ('guard_break', 'wall_bounce', 'broke', 'low_hp', 'final_phase', 'splash', 'sizzle', 'whoosh'))


def sheet(name):
    return np.array(Image.open(ROOT / 'raw' / f'fx_{name}.png').convert('RGBA'), float)


def bounds(solid):
    ys, xs = np.where(solid.any(1))[0], np.where(solid.any(0))[0]
    return xs[0], ys[0], xs[-1] + 1, ys[-1] + 1


def shrink(art, w, h):
    """Box average with premultiplied alpha; returns colour and a hard mask."""
    alpha = np.where(art[..., 3:] > 110, 1., 0.)
    layers = np.concatenate([art[..., :3] * alpha, alpha], -1)
    small = np.stack([np.array(Image.fromarray(layers[..., i].astype(np.float32)).resize((w, h), Image.Resampling.BOX))
                      for i in range(4)], -1)
    return small[..., :3] / np.maximum(small[..., 3:], 1e-6), small[..., 3] > .45


def nearest(color, palette):
    return palette[((color[..., None, :] - palette) ** 2).sum(-1).argmin(-1)]


def rgba(color, solid):
    out = np.zeros((*solid.shape, 4), np.uint8)
    out[..., :3], out[..., 3] = color, 255
    out[~solid] = 0
    return out


def rim(solid):
    pad = np.pad(solid, 1)
    return solid & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])


def cells(name, top, bottom, columns):
    """Equal cells cropped to the box shared by every frame, so frames stay registered."""
    art = sheet(name)[top:bottom]
    step = art.shape[1] / columns
    parts = [art[:, round(i * step):round(i * step) + int(step)] for i in range(columns)]
    x0, y0, x1, y1 = bounds(np.any([part[..., 3] > 110 for part in parts], 0))
    return [part[y0:y1, x0:x1] for part in parts]


def fill(color, solid):
    """Closes holes in the silhouette with the white core."""
    h, w = solid.shape
    canvas = Image.new('L', (w + 2, h + 2))
    canvas.paste(Image.fromarray(solid.astype(np.uint8) * 255), (1, 1))
    ImageDraw.floodfill(canvas, (0, 0), 128)
    hole = np.array(canvas)[1:-1, 1:-1] == 0
    color[hole] = TONES[-1]
    return color, solid | hole


def strip(frames):
    return Image.fromarray(np.concatenate(frames, 1))


def word(art, height, colors):
    x0, y0, x1, y1 = bounds(art[..., 3] > 110)
    art = art[y0:y1, x0:x1]
    color, solid = shrink(art, round(art.shape[1] * height / art.shape[0]), height)
    flat = Image.fromarray(color.clip(0, 255).astype(np.uint8)).quantize(colors, dither=Image.Dither.NONE)
    out = rgba(np.array(flat.convert('RGB')), solid)
    out[rim(solid), :3] = INK
    return Image.fromarray(out)


def main():
    OUT.mkdir(exist_ok=True)
    for name, (source, top, bottom, columns, width, extra) in STRIPS.items():
        frames = cells(source, top, bottom, columns)
        for scale in (1, *extra):
            w = round(width * scale)
            h = round(w * frames[0].shape[0] / frames[0].shape[1])
            small = [shrink(frame, w, h) for frame in frames]
            if name in ('hit_light', 'hit_heavy'):
                small[1] = fill(*small[1])
            suffix = {1: '', LARGE: '_large', SMALL: '_small', TINY: '_tiny'}[scale]
            strip([rgba(nearest(color, TONES), solid) for color, solid in small]).save(OUT / f'{name}{suffix}.png', optimize=True)

    blast = sheet('explosion')
    frames = blast_cells(blast)
    w, h = 104, round(104 * frames[0].shape[0] / frames[0].shape[1])
    small = [shrink(frame, w, h) for frame in frames]
    color = np.concatenate([c for c, _ in small], 1).clip(0, 255).astype(np.uint8)
    flat = np.array(Image.fromarray(color).quantize(15, dither=Image.Dither.NONE).convert('RGB'))
    Image.fromarray(rgba(flat, np.concatenate([s for _, s in small], 1))).save(OUT / 'explosion.png', optimize=True)

    # The round puff at the left of the last frame, as loose smoke.
    puff = blast[720:816, 1195:1310]
    x0, y0, x1, y1 = bounds(puff[..., 3] > 110)
    for i, w in enumerate((8, 11, 14, 17)):
        color, solid = shrink(puff[y0:y1, x0:x1], w, round(w * .85))
        shades = np.unique(flat.reshape(-1, 3), axis=0).astype(float)
        Image.fromarray(rgba(nearest(color, shades), solid)).save(OUT / f'puff_{i}.png', optimize=True)

    art = sheet('words')
    for name, (x0, y0, x1, y1, height) in WORDS.items():
        word(art[y0:y1, x0:x1], height, 14).save(OUT / f'call_{name}.png', optimize=True)
    art = sheet('labels')
    for column, names in enumerate(LABELS):
        for row, name in enumerate(names):
            part = art[LABEL_ROWS[row]:LABEL_ROWS[row + 1], column * 760:760 + column * 776]
            word(part, 12, 6).save(OUT / f'label_{name}.png', optimize=True)
    word(sheet('counter'), 12, 6).save(OUT / 'label_counter.png', optimize=True)
    word(sheet('home_run'), 22, 14).save(OUT / 'call_home_run.png', optimize=True)


def blast_cells(art):
    parts = [art[row * 512:row * 512 + 512, i * 384:i * 384 + 384] for row in range(2) for i in range(4)]
    parts = [np.roll(part, 0 if i < 4 else 20, 0) for i, part in enumerate(parts)]
    x0, y0, x1, y1 = bounds(np.any([part[..., 3] > 110 for part in parts], 0))
    return [part[y0:y1, x0:x1] for part in parts]


if __name__ == '__main__':
    main()
