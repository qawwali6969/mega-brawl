"""Animated combat effects, explosions, shockwaves and callout bursts."""
import re
from pathlib import Path

import numpy as np

from px import image, ink, noise, ramp, rgb

SRC = Path(__file__).resolve().parents[1] / 'src'
SIZES = {'cyclone': (76, 46, 6), 'gale': (72, 52, 6), 'sweep': (66, 54, 4), 'flame': (40, 32, 6), 'bolt': (46, 36, 4),
         'eruption': (44, 40, 4), 'barrier': (22, 54, 3), 'portal': (42, 62, 6), 'aura': (50, 70, 6),
         'claws': (40, 38, 4), 'flash': (30, 30, 4)}


def palettes():
    text = (SRC / 'vfx.js').read_text(encoding='utf-8')
    found = re.findall(r"(\w+): \['(#\w{6})', '(#\w{6})', '(#\w{6})'\]", text)
    return {name: colors for name, *colors in found}


def grid(w, h):
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = (xx + .5 - w / 2) / (w / 2), (yy + .5 - h / 2) / (h / 2)
    return u, v, np.hypot(u, v), np.arctan2(v, u)


def band(x, width):
    return np.clip(1 - np.abs(x) / width, 0, 1)


def field(name, w, h, t):
    """Intensity 0..1 of one animation frame; t runs over 0..1."""
    u, v, r, a = grid(w, h)
    turb = noise(w, h, 4, 31) - .5
    tau = 2 * np.pi
    if name == 'cyclone':
        f = 0
        for i, (cy, rx) in enumerate(((-.5, .95), (0, .75), (.5, .5))):
            d = np.hypot(u / rx, (v - cy) / .36)
            f = np.maximum(f, band(d - .82 + turb * .3, .34) * (.45 + .55 * np.sin(np.arctan2(v - cy, u) - t * tau + i * 2) ** 2))
        return f * 1.25
    if name in ('gale', 'sweep'):
        turn = a + t * tau * (.5 if name == 'gale' else .8) - .6
        sweep = (turn % (tau / 2 if name == 'gale' else tau)) / (tau / 2 if name == 'gale' else tau)
        return band(r - .7 + turb * .25, .3 * (sweep + .15)) * (.2 + sweep) * 1.2
    if name == 'flame':
        flick = noise(w, h, 4, 32)
        tail = (u + 1) / 2
        flick = np.roll(flick, -int(t * w), 1) - .5
        return np.clip(1.25 * tail - np.abs(v + flick * .7) * 1.5 / (.25 + tail) + flick * .6, 0, 1) * (u < .92)
    if name == 'bolt':
        rng = np.random.default_rng(int(t * 8) + 3)
        f = np.zeros((h, w))
        for _ in range(3):
            path = np.cumsum(rng.uniform(-.32, .32, w))
            path = (path - path.mean()) * .8 + rng.uniform(-.35, .35)
            f = np.maximum(f, band(v - path[None, :], .2) * np.clip((u + 1.1), 0, 1))
        return f * 1.3
    if name == 'eruption':
        rise = .35 + t * .65
        column = np.abs(u + turb * .5) / (.25 + .65 * np.clip(v + .2, 0, 1) + t * .2)
        top = (1 - v) / 2
        shards = np.roll(noise(w, h, 4, 33), -int(t * h), 0)
        return np.clip(1.4 - column - np.clip(top - rise, 0, 1) * 4 + (shards - .55) * 1.6 - t * .35, 0, 1)
    if name == 'barrier':
        d = np.hypot(u - (-.5), v / .98)
        return band(d - 1.15 + turb * .12, .45) * (.55 + .45 * np.sin(v * 9 - t * tau) ** 2) * (u > -.6) * 1.3
    if name == 'portal':
        rr = np.hypot(u, v * .92)
        swirl = .5 + .5 * np.sin(a * 3 + rr * 9 - t * tau)
        return np.maximum(band(rr - .8 + turb * .15, .22) * 1.3, swirl * np.clip(.85 - rr, 0, 1) * .75)
    if name == 'aura':
        lick = np.roll(noise(w, h, 4, 34), -int(t * h), 0)
        shell = band(np.hypot(u * 1.15, (v - .15) * 1.05) - .72 + (lick - .5) * .55, .22)
        return shell * np.clip(.65 + v * .2 + lick * .7, 0, 1) * 1.15
    if name == 'claws':
        f = 0
        for off in (-.5, 0, .5):
            d = (v - off) - u * .55 + u * u * .3
            f = np.maximum(f, band(d, .16 * np.clip(1 - u * u, 0, 1) + .02) * (u < -.4 + t * 2))
        return f * (1.35 - t * .5)
    star = r * (1 + .9 * np.abs(np.sin(a * 4 + t * 2)))
    return np.clip(1.3 - star / (.45 + t * .8) - t * .5 + turb * .3, 0, 1) * 1.3


def effect(name, colors, i):
    w, h, count = SIZES[name]
    dark, mid, light = (rgb(c) for c in colors)
    stops = ['#%02x%02x%02x' % tuple(int(v) for v in c) for c in (dark, (dark + mid) / 2, mid, (mid + light) / 2, light)]
    return image(ramp(field(name, w, h, i / count), stops, alpha_below=.2))


def explosion(i, count=10):
    w, h = 112, 96
    u, v, _r, _a = grid(w, h)
    t = i / (count - 1)
    turb = noise(w, h, 8, 40 + i // 3) - .5 + (noise(w, h, 4, 44) - .5) * .6
    heat = np.zeros((h, w))
    smoke = np.zeros((h, w))
    size = .28 + .62 * np.sin(min(1, t * 1.5) * np.pi / 2)
    for k, (dx, dy, s) in enumerate(((0, .2, 1), (-.45, .35, .65), (.45, .3, .7), (-.2, -.25, .7), (.25, -.15, .6), (0, .55, .75))):
        d = np.hypot(u - dx * size * 1.1, v - .2 - (dy - .2) * size + t * .45) / (s * size * .72)
        d = d + turb * .9
        heat = np.maximum(heat, np.clip(1 - d, 0, 1) * (1.75 - t * 1.9) + (d < 1) * (1 - t) * .3)
        smoke = np.maximum(smoke, (d < 1.12) * np.clip(1 - (t - .45) * 1.5 - d * .2 * (t > .7), 0, 1))
    out = ramp(smoke * (.5 + turb * .6 - v * .2), ['#1e1626', '#33253a', '#4c3648', '#6c4c58', '#8a6660'])
    out[smoke <= 0] = 0
    fire = ramp(heat, ['#8a2028', '#c83c24', '#f26c20', '#ffa624', '#ffd848', '#fff6b0', '#ffffff'])
    hot = heat > .16
    out[hot] = fire[hot]
    if t > .55:
        out[noise(w, h, 4, 45) < (t - .55) * 1.6] = 0
    return image(out)


def ring(radius, color_in, color_out):
    ry = max(3, round(radius * .38))
    w, h = radius * 2 + 4, ry * 2 + 4
    yy, xx = np.mgrid[0:h, 0:w]
    d = np.hypot((xx + .5 - w / 2) / radius, (yy + .5 - h / 2) / ry)
    d = d + (noise(w, h, 4, radius) - .5) * .09
    thick = min(.28, max(.1, 6 / radius))
    f = np.clip(1 - np.abs(d - 1 + thick / 2) / thick, 0, 1)
    return image(ramp(f, [color_out, color_out, color_in, color_in, '#ffffff'], alpha_below=.22))


def starburst(w, h, points, stops, seed, inner=.62):
    u, v, r, a = grid(w, h)
    rng = np.random.default_rng(seed)
    lengths = rng.uniform(.82, 1., points)
    pos = (a + np.pi) / (2 * np.pi) * points
    tooth = 1 - np.abs((pos % 1) - .5) * 2
    reach = inner + (lengths[pos.astype(int) % points] - inner) * tooth
    f = 1 - r / reach
    out = ramp(np.clip(f * 1.9 + .02, 0, 1), stops)
    out[f <= 0] = 0
    return ink(image(out))


def build():
    out = {}
    for pal, colors in palettes().items():
        for name, (w, h, count) in SIZES.items():
            out[f'fx_{name}_{pal}'] = [(effect(name, colors, i), w // 2, h // 2) for i in range(count)]
    out['explosion'] = [(explosion(i), 56, 74) for i in range(10)]
    for name, inner, outer in (('gold', '#ffe27a', '#c4581c'), ('cyan', '#9ff9ff', '#4a52c8'), ('pink', '#fffbbf', '#d0458c'), ('red', '#ffd08a', '#c02c34')):
        out['ring_' + name] = [(ring(radius, inner, outer), radius + 2, max(3, round(radius * .38)) + 2) for radius in range(8, 161, 8)]
    bursts = {'hot': ['#b02030', '#e8462c', '#ff9424', '#ffd840', '#fff8c0'], 'cool': ['#3b2b8c', '#3c6ad0', '#38c0e8', '#a0f4ff', '#ffffff'],
              'royal': ['#5c1870', '#a82c98', '#f05aa8', '#ffc078', '#fff6c0']}
    for name, stops in bursts.items():
        out['burst_' + name] = [(starburst(w, h, 13, stops, i), w // 2, h // 2) for i, (w, h) in enumerate(((56, 40), (76, 44), (100, 48), (148, 54), (208, 64)))]
    out['rays'] = []
    for i in range(4):
        u, v, r, a = grid(320, 224)
        f = (np.sin(a * 14 + i * 1.6) ** 2 > .86) & (r > .42)
        layer = ramp(np.clip((r - .42) * 1.4, 0, 1), ['#ffffff', '#fffbbf', '#9ff9ff', '#6e76e9'])
        layer[~f] = 0
        out['rays'].append((image(layer), 160, 112))
    out['twinkle'] = [(starburst(s, s, 4, ['#f067b1', '#ffd272', '#fffbbf', '#ffffff'], 1, .18), s // 2, s // 2) for s in (7, 11, 15, 11)]
    puff = []
    for i in range(4):
        s = 8 + i * 3
        u, v, r, a = grid(s, s)
        f = 1 - r + (noise(s, s, 3, i) - .5) * .7 - (u + v) * .18
        layer = ramp(np.clip(f + .25, 0, 1), ['#3c3048', '#5e506c', '#8b6880', '#ae90a0'])
        layer[f <= 0] = 0
        puff.append((image(layer), s // 2, s // 2))
    out['smoke'] = puff
    return out
