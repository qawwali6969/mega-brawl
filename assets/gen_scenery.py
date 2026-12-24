"""Packs the landmark strips, paints the ending layers into PNG frames and sweeps the boot logo and ambience sprites."""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

from gen_props import prop
from px import image, ink, ramp, rgb

ROOT = Path(__file__).resolve().parent


def paint(rects, w, h):
    base = Image.new('RGBA', (w, h))
    for x, y, rw, rh, color in rects:
        x0, y0 = int(round(x)), int(round(y))
        x1, y1 = x0 + int(round(rw)), y0 + int(round(rh))
        x0, y0, x1, y1 = max(0, x0), max(0, y0), min(w, x1), min(h, y1)
        if x1 <= x0 or y1 <= y0:
            continue
        value = color.lstrip('#')
        rgba = tuple(int(value[i:i + 2], 16) for i in range(0, len(value), 2))
        if len(rgba) == 3:
            base.paste((*rgba, 255), (x0, y0, x1, y1))
        else:
            base.alpha_composite(Image.new('RGBA', (x1 - x0, y1 - y0), rgba), (x0, y0))
    return base


def landmarks():
    """The strips cut by generate_landmarks.py, anchored at their top-left corner."""
    folder = ROOT / 'sprites' / 'landmarks'
    out = {}
    for name, count in json.loads((folder / 'manifest.json').read_text()).items():
        strip = Image.open(folder / (name + '.png')).convert('RGBA')
        width = strip.width // count
        out[name] = [(strip.crop((i * width, 0, (i + 1) * width, strip.height)), 0, 0) for i in range(count)]
    return out


def dawn():
    bake = subprocess.run(['node', str(ROOT / 'scenery_src' / 'bake.mjs')], check=True, capture_output=True)
    out = {}
    for name, layer in json.loads(bake.stdout).items():
        out[name] = [(paint(layer['rects'], layer['w'], layer['h']), 0, 0)]
    return out


def sega():
    """The boot wordmark with its highlight sweeping across, one frame every four ticks."""
    letters = [
        [[(30, 0), (5, 0), (0, 5), (0, 12), (5, 17), (25, 17), (30, 22), (30, 29), (25, 34), (0, 34)]],
        [[(30, 0), (5, 0), (0, 5), (0, 29), (5, 34), (30, 34)], [(0, 17), (26, 17)]],
        [[(30, 0), (6, 0), (0, 6), (0, 28), (6, 34), (25, 34), (30, 29), (30, 17), (16, 17)]],
        [[(0, 34), (0, 7), (7, 0), (23, 0), (30, 7), (30, 34)], [(0, 22), (30, 22)]],
    ]
    size = (172, 52)

    def mask(width, dy=0):
        m = Image.new('L', size)
        d = ImageDraw.Draw(m)
        for i, letter in enumerate(letters):
            for path in letter:
                points = [(8 + i * 42 + x, 8 + y + dy) for x, y in path]
                d.line(points, 255, width, 'curve')
                for x, y in (points[0], points[-1]):
                    d.rectangle((x - width // 2, y - width // 2, x + width // 2, y + width // 2), 255)
        return np.array(m) > 0
    shadow, rim, body, line = mask(11, 2), mask(11), mask(8), mask(2)
    xx = np.arange(size[0])[None, :] + np.arange(size[1])[:, None] * .5
    frames = []
    for i in range(27):
        sweep = -24 + i * 4 * 3.4
        a = np.zeros((size[1], size[0], 4))
        a[shadow] = (154, 175, 207, 255)
        a[rim] = (22, 55, 113, 255)
        glow = np.clip(1 - np.abs(xx - sweep) / 22, 0, 1)
        blue = ramp(np.clip(glow, 0, 1), ['#1c60b9', '#246ac4', '#3081db', '#55a8ec', '#8fe3ff'])
        a[body] = blue[body]
        a[line] = (241, 248, 255, 255)
        frames.append((image(a), 8, 8))
    return {'sega': frames}


def ambience():
    def art(rows, colors):
        a = np.zeros((len(rows), len(rows[0]), 4))
        for y, row in enumerate(rows):
            for x, char in enumerate(row):
                if char != '.':
                    a[y, x] = (*rgb(colors[char]), 255)
        return image(a)
    centre = lambda im: (im, im.width // 2, im.height // 2)
    bird = {'w': '#f4f8ff', 'g': '#9ab4d0', 'b': '#fff4cf', 'o': '#e8943c', 'k': '#20283e'}
    out = {
        'gull': [centre(art(['ww.......ww', '.gww...wwg.', '..ggwbwgg..', '....bbko...', '.....g.....'], bird)),
                 centre(art(['...........', '....bbko...', '.wwwwbwwww.', 'wgg..g..ggw', 'g.........g'], bird))],
        'tube_lamp': [centre(art(['kkkkkkkkkkkkkkkk', '.wwwwwwwwwwwwww.', '.gggggggggggggg.'], {'k': '#1a2430', 'w': c, 'g': d}))
                      for c, d in (('#f0ffd0', '#a8c880'), ('#4c6c5c', '#2c4438'))],
    }
    out['blimp'] = prop('blimp', 1, 1, 2)
    lantern = []
    for glow in ('#fff6b4', '#ffb0d8'):
        rows = ['...k...', '...k...', '.ggggg.', 'rrpppr.', 'rpwwpr.', 'rpwwpr.', 'rrppprr', '.rrrrr.', '.ggggg.', '...y...', '..y.y..']
        lantern.append((ink(art([r[:7] for r in rows], {'k': '#2d174a', 'g': '#ffd272', 'r': '#c22a80', 'p': '#ff56b6', 'w': glow, 'y': '#ffd272'})), 4, 1))
    out['lantern'] = lantern
    a = np.zeros((120, 24, 4))
    a[:, 10:14] = (*rgb('#1d374c'), 255)
    a[:, 10] = (*rgb('#3c6480'), 255)
    a[4:6, 1:23] = a[12:14, 3:21] = (*rgb('#1d374c'), 255)
    a[3, 1:23] = (*rgb('#3c6480'), 255)
    for x in (2, 20):
        a[6:10, x:x + 2] = (*rgb('#92a6a4'), 255)
    a[24:36, 6:18] = (*rgb('#141027'), 255)
    a[26:29, 10:14] = (*rgb('#ff5a5a'), 255)
    a[31:34, 10:14] = (*rgb('#6a2438'), 255)
    out['signal_pole'] = [(image(a), 12, 0)]
    out['siren'] = [centre(ink(art(['..ggggg..', '.gcccccg.', 'gcrrrrrcg', 'gcrwwrrcg', 'gcrrrrrcg', '.ggggggg.'],
                                   {'g': '#1c3438', 'c': '#426c6c', 'r': r, 'w': w}))) for r, w in (('#ff5a5a', '#ffd0c0'), ('#6a2438', '#8a4450'))]
    bolts = []
    for seed in range(3):
        rng = np.random.default_rng(seed)
        a = np.zeros((78, 40, 4))
        x = 20
        for y in range(0, 76, 4):
            step = int(rng.integers(-3, 4))
            for i in range(4):
                xi = int(np.clip(x + step * i // 3, 2, 36))
                a[y + i, xi - 1:xi + 3] = (150, 130, 220, 170)
                a[y + i, xi:xi + 2] = (*rgb('#fff0bc'), 255)
            x = int(np.clip(x + step, 3, 35))
        bolts.append((image(a), 20, 0))
    out['sky_bolt'] = bolts
    drop = lambda rows, c='#ffffff', d='#b0b0b0': centre(art(rows, {'w': c, 'g': d}))
    out['rain'] = [drop(['.w', '.w', 'g.', 'g.'])]
    out['drip'] = [drop(['g', 'w', 'w'])]
    out['fleck'] = [drop(['w'])]
    out['streak'] = [drop(['ggwwwww'])]
    for name, color in (('wash_red', '#ff5a5a'), ('wash_orange', '#ff7036'), ('wash_bolt', '#fff0bc')):
        a = np.zeros((8, 8, 4))
        a[...] = (*rgb(color), 255)
        out[name] = [(image(a), 0, 0)]
    a = np.zeros((8, 8, 4))
    a[...] = (*rgb('#473555'), 255)
    out['dawn_ground'] = [(image(a), 0, 0)]
    a = np.zeros((2, 128, 4))
    a[0], a[1, 12:116] = (35, 22, 42, 255), (67, 48, 68, 255)
    out['boot_floor'] = [(image(a), 64, 0)]
    return out


def build():
    out = {}
    for part in (landmarks, dawn, sega, ambience):
        out.update(part())
    return out
