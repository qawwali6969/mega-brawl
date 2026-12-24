"""Title lettering, menu furniture, combat tells and the boss intro portraits."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

from px import BAYER, image, ink, noise, ramp, rgb

ROOT = Path(__file__).resolve().parent
FONT = json.loads((ROOT / 'font.json').read_text(encoding='utf-8'))
WARM = ['#ffffcf', '#ffee99', '#ffca62', '#db764c', '#fff2a0', '#ffa759', '#ec5c53']
COOL = ['#fff6d6', '#aaddfb', '#7fb4f0', '#3b59af', '#eefbff', '#a0d4fa', '#5386d4']
BOSSES = ['DOCK KING', 'IRON WARDEN', 'QUEEN VEX', 'SLAG TITAN', 'KAGE VIPER', 'RAIL CRUSHER', 'DR. VOLT', 'LORD KRONOS']
# The most dramatic frame of each boss sheet, how many rows of it make a waist-up crop, and its rim light.
POSES = [('attack', 0, 50, '#ffb45c'), ('attack', 2, 52, '#7fe8ff'), ('attack', 2, 48, '#ff6f9c'), ('attack', 2, 52, '#ffd060'),
         ('attack', 0, 52, '#e8a0ff'), ('attack', 2, 52, '#ffc23c'), ('attack', 0, 52, '#8cff6a'), ('attack', 0, 52, '#ffe08a')]


def chrome(word, scale, colors, gap=2):
    """Slanted arcade lettering with an extruded side and a heavy outline."""
    w = len(word) * (5 * scale + gap) - gap
    h = 7 * scale
    rows = [[] for _ in range(h)]
    for i, char in enumerate(word):
        for y, bits in enumerate(FONT.get(char, [])):
            for n in range(5):
                if bits & (16 >> n):
                    for dy in range(scale):
                        line = y * scale + dy
                        rows[line] += [i * (5 * scale + gap) + n * scale + dx + (h - line) // 4 for dx in range(scale)]
    a = np.zeros((h + 11, w + (h + 3) // 4 + 11, 4), np.uint8)

    def paint(dx, dy, color):
        for y, xs in enumerate(rows):
            value = (*rgb(color(y) if callable(color) else color).astype(int), 255)
            for x in xs:
                a[y + dy + 3, x + dx + 3] = value
    for i in range(5, -1, -1):
        for dx, dy in ((-2, 0), (2, 0), (0, -2), (0, 2), (-1, -1), (1, 1), (-1, 1), (1, -1)):
            paint(dx + i, dy + i, '#120a27')
    for i in range(4, 0, -1):
        paint(i, i, '#f05a5a' if i == 1 else '#77324f')
    paint(0, 0, lambda y: colors[min(len(colors) - 1, y * len(colors) // h)])
    return Image.fromarray(a)


def portrait(stage):
    manifest = json.loads((ROOT / 'sprites' / 'manifest.json').read_text())
    name = 'boss_' + BOSSES[stage].lower().replace('.', '').replace(' ', '_')
    anim, index, rows, light = POSES[stage]
    x, y, w, h = manifest[name][anim][index][:4]
    cut = Image.open(ROOT / 'sprites' / (name + '.png')).convert('RGBA').crop((x, y, x + w, y + min(h, rows)))
    cut = cut.crop(cut.getbbox())
    a = scale3x(np.array(cut))
    solid = a[..., 3] > 128
    a[~solid] = 0
    hh, ww = solid.shape
    yy, xx = np.mgrid[0:hh, 0:ww]
    color = a[..., :3].astype(float)
    pad = np.pad(solid, 2)
    # A thin coloured rim from behind, upper right.
    rim = solid & (~pad[2:-2, 4:] | ~pad[:-4, 2:-2])
    color[rim] = color[rim] * .35 + rgb(light) * .65
    out = np.dstack([np.clip(color, 0, 255).astype(np.uint8), np.where(solid, 255, 0).astype(np.uint8)])
    # The torso dissolves into the black backdrop instead of ending on a hard crop.
    fade = np.clip((yy - hh * .88) / (hh * .12), 0, 1)
    out[fade > (BAYER[yy % 4, xx % 4] - BAYER.min()) / (np.ptp(BAYER) or 1) * .98 + .01, 3] = 0
    return Image.fromarray(out)


def scale3x(a):
    """AdvMAME3x: triples a sprite while keeping its outlines and diagonals crisp."""
    p = np.pad(a, ((1, 1), (1, 1), (0, 0)), 'edge')
    h, w = a.shape[:2]
    at = lambda dy, dx: p[1 + dy:1 + dy + h, 1 + dx:1 + dx + w]
    A, B, C, D, E, F, G, H, I = [at(dy, dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]
    eq = lambda x, y: (x == y).all(-1)
    live = ~eq(B, H) & ~eq(D, F)
    db, bf, dh, hf = eq(D, B) & live, eq(B, F) & live, eq(D, H) & live, eq(H, F) & live
    cells = [(db, D), ((db & ~eq(E, C)) | (bf & ~eq(E, A)), B), (bf, F),
             ((db & ~eq(E, G)) | (dh & ~eq(E, A)), D), (None, E), ((bf & ~eq(E, I)) | (hf & ~eq(E, C)), F),
             (dh, D), ((dh & ~eq(E, I)) | (hf & ~eq(E, G)), H), (hf, F)]
    out = np.zeros((h * 3, w * 3, a.shape[2]), a.dtype)
    for n, (mask, source) in enumerate(cells):
        out[n // 3::3, n % 3::3] = E if mask is None else np.where(mask[..., None], source, E)
    return out


def build():
    out = {}
    centre = lambda im: (im, im.width // 2, im.height // 2)
    out['word_mega'] = [(chrome('MEGA', 5, COOL), 0, 0)]
    out['word_brawl'] = [(chrome('BRAWL', 7, WARM), 0, 0)]
    for word in ('GAME SETUP', 'STAGE SELECT', 'NEW HIGH SCORE', 'PAUSED', 'STAGE CLEAR', 'VICTORY', 'GAME OVER', 'HIGH SCORE'):
        out['word_' + word] = [(chrome(word, 3, WARM), 0, 0)]
    out['boss_name'] = []
    for name in BOSSES:
        art = chrome(name, 3, WARM, gap=2)
        out['boss_name'].append(centre(art))
    out['boss_portrait'] = []
    for i in range(8):
        art = portrait(i)
        out['boss_portrait'].append((art, art.width // 2, art.height))

    def two(w, h, top, mid, low, rim='#141027'):
        a = np.zeros((h, w, 4))
        a[:] = (*rgb(mid), 255)
        a[:max(1, h // 3)] = (*rgb(top), 255)
        a[-max(1, h // 3):] = (*rgb(low), 255)
        a[[0, -1], :2, 3] = 0
        a[[0, -1], -2:, 3] = 0
        return ink(image(a), tuple(int(v) for v in rgb(rim)))
    bulb = []
    for colors in (('#fffbe0', '#ffd272', '#b8702c'), ('#c87a90', '#8c4a68', '#4c2440')):
        bulb.append(centre(two(4, 4, *colors)))
    out['bulb'] = bulb

    yy, xx = np.mgrid[0:14, 0:64]
    d = np.hypot((xx - 31.5) / 32, (yy - 6.5) / 7)
    platform = []
    for top, side in (('#d0709a', '#7a3a68'), ('#5a5278', '#302a4a')):
        a = ramp(np.clip(1.1 - d * .5 - yy / 30, 0, 1), [side, side, top, '#ffffff'])
        a[d > 1] = 0
        platform.append(centre(ink(image(a))))
    out['platform'] = platform

    yy, xx = np.mgrid[0:74, 0:64]
    half = 11 + yy * .27
    cone = np.abs(xx - 31.5) < half
    lit = cone & ((BAYER[yy % 4, xx % 4] - BAYER.min()) / (np.ptp(BAYER) or 1) < .34 - np.abs(xx - 31.5) / half * .2)
    a = np.zeros((74, 64, 4))
    a[lit] = (255, 242, 180, 90)
    out['spotlight'] = [(image(a), 32, 0)]

    stripes = np.zeros((32, 32, 4))
    yy, xx = np.mgrid[0:32, 0:32]
    stripes[((xx - yy) % 32) < 12] = (106, 74, 154, 34)
    out['stripes'] = [(image(stripes), 0, 0)]

    yy, xx = np.mgrid[0:11, 0:10]
    reach = xx - (5 - np.abs(yy - 5))
    a = np.zeros((11, 10, 4))
    a[(reach >= 0) & (reach < 4)] = 255
    a[(reach >= 0) & (reach < 4) & (yy > 5), :3] = 190
    out['chevron'] = [(ink(image(a)), 5, 5)]

    speed = np.zeros((3, 20, 4))
    x = np.arange(20)
    speed[1] = 255
    speed[1, :, 3] = np.where((x > 8) | (x % 2 == 0), 255, 0)
    speed[0, 12:] = speed[2, 6:14] = (255, 255, 255, 190)
    out['speed'] = [(image(speed), 10, 1)]

    yy, xx = np.mgrid[0:11, 0:15]
    a = np.zeros((11, 15, 4))
    a[np.abs(xx - 7) <= yy] = (140, 241, 187, 255)
    a[(np.abs(xx - 7) <= yy) & (yy > 6)] = (60, 170, 130, 255)
    a[11 - 4:, 4:11] = 0
    out['pointer'] = [centre(ink(image(a[:8])))]

    mark = np.zeros((17, 33, 4))
    yy, xx = np.mgrid[0:17, 0:33]
    d = np.hypot((xx - 16) / 16, (yy - 8) / 8)
    mark[(np.abs(d - .84) < .13)] = 255
    mark[(np.abs(xx - 16) < 2) & (np.abs(yy - 8) > 2)] = 255
    mark[(np.abs(yy - 8) < 1) & (np.abs(xx - 16) > 4)] = 255
    out['target'] = [(ink(image(mark)), 17, 9)]

    cursor = np.zeros((9, 9, 4))
    cursor[:3] = cursor[:, :3] = (140, 241, 187, 255)
    cursor[3:, 3:] = 0
    cursor[0, :] *= 1
    out['corner'] = [(ink(image(cursor)), 1, 1)]

    post = np.zeros((11, 7, 4))
    post[4:7, 1:6] = (255, 211, 134, 190)
    post[:, 3] = (255, 211, 134, 110)
    post[5, 3] = (255, 250, 220, 255)
    out['barrier_post'] = [(image(post), 3, 0)]

    badge = []
    for trim, deep in (('#c9915a', '#24466f'), ('#8cf1bb', '#24466f')):
        a = np.zeros((25, 24, 4))
        a[:] = (*rgb('#141027'), 255)
        a[1:24, 1:23, :3] = rgb(trim)
        a[2:23, 2:22, :3] = rgb(deep) * np.linspace(1.3, .7, 21)[:, None, None]
        a[1, 1:23, :3] = rgb('#fff3ce')
        a[[0, 0, -1, -1], [0, -1, 0, -1], 3] = 0
        badge.append((image(a), 0, 0))
    out['badge'] = badge
    out['fade'] = []
    for level in (.25, .5, .75):
        yy, xx = np.mgrid[0:8, 0:8]
        a = np.zeros((8, 8, 4))
        a[..., 3] = 255 * level
        out['fade'].append((image(a), 0, 0))
    return out
