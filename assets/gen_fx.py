"""Combat effects, explosions, shockwaves and callout words, from the strips cut by prepare_effects.py."""
import re
from pathlib import Path

import numpy as np
from PIL import Image

from px import image, rgb

ROOT = Path(__file__).resolve().parents[1]
STRIPS = ROOT / 'assets' / 'sprites' / 'fx'
TONES = [rgb(c) for c in ('#8a3014', '#f07820', '#ffc83c', '#fff0a0', '#ffffff')]
BOSS = ('dust', 'cyan', 'violet', 'piston', 'gold', 'toxic')
# Every strip and palette the game draws.
USES = {
    'sweep': ('piston', 'gold'), 'sweep_large': ('gold',), 'sweep_small': ('steel',),
    'cyclone': ('lariat', *BOSS), 'cyclone_small': ('lariat', 'cyan', *BOSS), 'cyclone_large': ('gold', *BOSS),
    'flame': (*BOSS, 'toxic'), 'flame_small': ('violet', 'piston'), 'flame_large': BOSS,
    'bolt': ('cyan',), 'bolt_large': BOSS, 'bolt_tiny': ('gold',),
    'eruption': (*BOSS, 'steel'), 'eruption_large': BOSS,
    'claws': ('toxic',), 'claws_small': ('dust',),
    'flash': (*BOSS, 'steel', 'gale'), 'flash_large': BOSS, 'flash_small': ('piston', 'steel'),
    'aura': ('gold',), 'aura_large': ('gold', *BOSS),
    'portal_large': BOSS,
    'barrier': ('steel',), 'barrier_large': BOSS, 'barrier_small': ('gold',),
}
HITS = {'hit_light': None, 'hit_heavy': None,
        'hit_block': ['#143a68', '#2c80b8', '#5cd8f0', '#b8f4ff', '#ffffff'],
        'hit_dust': ['#4c3c48', '#7a6470', '#a8908c', '#d4c0ac', '#efe2c8']}
EMBERS = (('.oo.', 'o##o', 'o##o', '.oo.'), ('.o.', 'o#o', '.o.'), ('#o', 'oo'))
TWINKLES = (
    ('...o...', '...+...', '..+#+..', 'o+###+o', '..+#+..', '...+...', '...o...'),
    ('.....o.....', '.....+.....', '.....+.....', '....+#+....', '...+###+...', 'o+++###+++o'),
    ('.......o.......', '.......o.......', '.......+.......', '.......+.......', '......+#+......', '......+#+......',
     '....++###++....', 'oo++#######++oo'),
)


def palettes():
    text = (ROOT / 'src' / 'vfx.js').read_text(encoding='utf-8')
    found = re.findall(r"(\w+): \['(#\w{6})', '(#\w{6})', '(#\w{6})'\]", text)
    return {name: colors for name, *colors in found}


def tones(colors):
    dark, mid, light = (rgb(c) for c in colors)
    return [dark, dark * .25 + mid * .75, mid * .7 + light * .3, light, rgb('#ffffff')]


def strip(name, count, colors=None):
    """Equal frames of one strip, with its five tones swapped for `colors`."""
    art = np.array(Image.open(STRIPS / (name + '.png')).convert('RGBA'))
    if colors is not None:
        source = art[..., :3].copy()
        for old, new in zip(TONES, colors):
            art[(source == old).all(-1), :3] = new
    width = art.shape[1] // count
    return [Image.fromarray(art[:, i * width:(i + 1) * width]) for i in range(count)]


def centred(frames):
    return [(im, im.width // 2, im.height // 2) for im in frames]


def windmill(name, colors):
    """Turn the same painted slash as Rivet in eight steps. The broadest cel lands on the kick."""
    slashes = strip(name, 4, tones(colors))
    return centred([slashes[cel].rotate(135 - i * 45, expand=True)
                    for i, cel in enumerate((2, 0, 2, 3, 0, 3, 1, 3))])


def ring(radius, colors):
    """A floor shockwave: hard bands, a white leading edge and torn teeth on the outside."""
    ry = max(3, round(radius * .38))
    w, h = radius * 2 + 4, ry * 2 + 4
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = (xx + .5 - w / 2) / radius, (yy + .5 - h / 2) / ry
    d = np.hypot(u, v)
    points = max(10, radius // 2)
    turn = (np.arctan2(v, u) / (2 * np.pi) + .5) * points
    lengths = np.random.default_rng(radius).uniform(.2, 1, points)
    tooth = (1 - np.abs(turn % 1 * 2 - 1)) * lengths[turn.astype(int) % points]
    step = min(.16, 2.4 / radius)
    body = 1 - step * 2.2
    out = np.zeros((h, w, 4), np.uint8)
    for low, high, color in ((body - step * 1.6, body - step * .7, colors[0]), (body - step * .7, body + step * .4, colors[1]),
                             (body + step * .4, body + step, '#ffffff')):
        out[(d >= low) & (d < high)] = [*rgb(color), 255]
    out[(d >= body + step) & (d < body + step + tooth * step * 1.8)] = [*rgb(colors[1]), 255]
    out[(d >= body + step) & (d < body + step + (tooth - .45) * step * 1.8)] = [*rgb(colors[2]), 255]
    return image(out)


def mirrored(rows, colors):
    """Pixel rows for the top half and centre line of a symmetric shape."""
    size = len(rows[0])
    rows = [*rows, *rows[:size - len(rows)][::-1]] if len(rows) < size else rows
    out = np.zeros((size, size, 4), np.uint8)
    for y, row in enumerate(rows):
        for x, key in enumerate(row):
            if key in colors:
                out[y, x] = [*rgb(colors[key]), 255]
    return image(out)


def rays(i):
    """Speed lines closing in from the screen edges, in flat tones that brighten outward."""
    yy, xx = np.mgrid[0:224, 0:320]
    u, v = (xx + .5 - 160) / 160, (yy + .5 - 112) / 112
    r = np.hypot(u, v)
    count = 44
    turn = (np.arctan2(v, u) / (2 * np.pi) + .5) * count
    rng = np.random.default_rng(i + 9)
    start, width = rng.uniform(.6, 1.05, count), rng.uniform(.15, .5, count)
    line = turn.astype(int) % count
    reach = r - start[line]
    solid = (reach > 0) & (np.abs(turn % 1 - .5) * 2 < np.minimum(1, reach * 1.6) * width[line])
    out = np.zeros((224, 320, 4), np.uint8)
    for low, color in ((0, '#6e76e9'), (.12, '#9ff9ff'), (.3, '#ffffff')):
        out[solid & (reach > low)] = [*rgb(color), 255]
    return image(out)


def puffs():
    """Loose smoke puffs, smallest first."""
    return [Image.open(STRIPS / f'puff_{i}.png').convert('RGBA') for i in range(4)]


def build():
    out = {}
    known = palettes()
    out['fx_windmill_gale'] = windmill('sweep', known['gale'])
    out['fx_windmill_large_gold'] = windmill('sweep_large', known['gold'])
    for name, wanted in USES.items():
        for pal in dict.fromkeys(wanted):
            out[f'fx_{name}_{pal}'] = centred(strip(name, 4, tones(known[pal])))
    for name, colors in HITS.items():
        out[name] = centred(strip(name, 5, colors and [rgb(c) for c in colors]))
    blast = strip('explosion', 8)
    out['explosion'] = [(im, im.width // 2, im.height - 12) for im in blast]
    for path in sorted((*STRIPS.glob('call_*.png'), *STRIPS.glob('label_*.png'))):
        out[path.stem] = centred([Image.open(path).convert('RGBA')])
    for name, *colors in (('gold', '#c4581c', '#ff9c30', '#ffe27a'), ('cyan', '#3a44b0', '#4cc0f0', '#b8fbff'),
                          ('pink', '#8c2c80', '#f067b1', '#ffd0e0'), ('red', '#7a1c2c', '#e03c34', '#ffa060')):
        out['ring_' + name] = [(ring(radius, colors), radius + 2, max(3, round(radius * .38)) + 2) for radius in range(8, 161, 8)]
    out['rays'] = [(rays(i), 160, 112) for i in range(4)]
    small, mid, big = (mirrored(rows, {'o': '#ff9c50', '+': '#ffe08a', '#': '#ffffff'}) for rows in TWINKLES)
    out['twinkle'] = centred([small, mid, big, mid])
    out['ember'] = centred([mirrored(rows, {'o': '#c8c8c8', '#': '#ffffff'}) for rows in EMBERS])
    out['smoke'] = centred(puffs())
    return out
