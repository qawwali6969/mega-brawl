"""Pickups, weapons, hazards and HUD pieces."""
import numpy as np
from PIL import Image

from px import Mat, ball, box, cyl, finish, image, ink, noise, poly2, prism, ramp, render, rgb, tube

steel = Mat('#98a4ba', 'metal')
gold = Mat('#f0aa28', 'metal')


def grain(scale, amount):
    return lambda p, b: b * (1 + amount * np.sin(p[:, 0] * scale + 2.5 * np.sin(p[:, 1] * .7) + p[:, 2]))[:, None]


def top_left(im):
    return [(im, 0, 0)]


def items():
    wood = Mat('#a5602c', tex=grain(1.9, .16))
    plank = Mat('#d08a44', tex=grain(2.3, .12))
    crate = [(lambda p: box(p, (0, 10, 0), (9.5, 9.5, 8), 1), wood)]
    for c, half in (((0, 18, 8), (10, 2, 1.5)), ((0, 2, 8), (10, 2, 1.5)), ((-8, 10, 8), (2, 9, 1.5)), ((8, 10, 8), (2, 9, 1.5))):
        crate.append((lambda p, c=c, half=half: box(p, c, half, .5), plank))
    crate.append((lambda p: tube(p, (-7, 4, 8.5), (7, 16, 8.5), 2), plank))
    crate += [(lambda p, x=x, y=y: ball(p, (x, y, 10), 1.1), steel) for x in (-8, 8) for y in (2, 18)]
    barrel = [(lambda p: cyl(p, (0, 11, 0), 9, 10, axis=1, r=2) - 1.6 * np.clip(1 - ((p[..., 1] - 11) / 11) ** 2, 0, 1),
               Mat('#8c4a26', tex=lambda p, b: b * (1 - .4 * (np.abs(np.sin(np.arctan2(p[:, 2], p[:, 0]) * 7)) < .14))[:, None]))]
    barrel += [(lambda p, y=y: cyl(p, (0, y, 0), 10.6, 1.1, axis=1, r=.5), Mat('#687088', 'metal')) for y in (4, 18)]
    pizza = [(lambda p: prism(p, [(-10, 3), (10, 9), (10, 1)], 7, 1), Mat('#ffc23c', tex=lambda p, b: np.where(
        ((np.hypot(p[:, 0] - 3, p[:, 2] - 1) < 2.6) | (np.hypot(p[:, 0] + 3, p[:, 2] + 2) < 2) | (np.hypot(p[:, 0] - 6, p[:, 2] + 4) < 2))[:, None], rgb('#c42a24'), b))),
        (lambda p: tube(p, (10.5, 1.5, 0), (10.5, 9, 0), 2.4), Mat('#c4772e', tex=grain(3, .2)))]
    meat = Mat('#b85a1c', 'paint', grain(1.7, .14))
    chicken = [(lambda p: tube(p, (-4, 7, 0), (4, 8, 0), 5.5, 4), meat), (lambda p: tube(p, (4, 8, 0), (10, 12, 0), 1.7), Mat('#f4ead2')),
               (lambda p: np.minimum(ball(p, (11, 13, 0), 2.4), ball(p, (12, 10.5, 0), 1.8)), Mat('#f4ead2'))]
    out = {
        'item_crate': top_left(render(crate, 24, 24, (12, 22), yaw=.28, pitch=.3)),
        'item_barrel': top_left(render(barrel, 24, 24, (12, 22), pitch=.3)),
        'item_pizza': top_left(render(pizza, 24, 16, (11, 13), yaw=-.25, pitch=.75)),
        'item_chicken': top_left(render(chicken, 24, 18, (10, 16), pitch=.25)),
    }
    knife = [(lambda p: prism(p, [(-2, 1.5), (10, 1.5), (13, 3), (8, 4.6), (-2, 4.6)], 1.2, .4), Mat('#dce8f4', 'metal')),
             (lambda p: box(p, (-6, 3, 0), (4, 1.8, 1.8), 1), Mat('#43242c')), (lambda p: box(p, (-2, 3, 0), (.9, 3.2, 2), .4), gold)]
    pipe = [(lambda p: tube(p, (-15, 4, 0), (12, 4, 0), 2.6), Mat('#8c98ac', 'metal', grain(.9, .08))),
            (lambda p: cyl(p, (13, 4, 0), 3.8, 2.6, axis=0), Mat('#5a6076', 'metal')),
            (lambda p: cyl(p, (-9, 4, 0), 3.1, 4, axis=0), Mat('#2c2430'))]
    bat = [(lambda p: tube(p, (-13, 3, 0), (13, 6, 0), 1.6, 4), Mat('#d29550', 'paint', grain(.8, .13))),
           (lambda p: ball(p, (-14.5, 3, 0), 2.4), Mat('#8c5a30')), (lambda p: tube(p, (-12, 3.1, 0), (-5, 3.9, 0), 2.1), Mat('#33222a'))]
    out['item_knife'] = top_left(render(knife, 24, 10, (10, 8), colors=12))
    out['item_pipe'] = top_left(render(pipe, 34, 12, (17, 10), colors=14))
    out['item_bat'] = top_left(render(bat, 36, 14, (18, 12), colors=14))
    coin = [(lambda p: cyl(p, (0, 6, 0), 6, 1.6, r=.8), gold), (lambda p: box(p, (0, 6, 1.8), (1.1, 3.4, .8), .5), Mat('#ffe070', 'metal'))]
    bar = lambda x, y: (lambda p: prism(p, [(x - 6, y), (x + 6, y), (x + 4, y + 5), (x - 4, y + 5)], 4, .8), gold)
    out['item_coin'] = top_left(render(coin, 14, 14, (7, 13), yaw=.5, colors=10))
    out['item_gold'] = top_left(render([bar(-6, 0), bar(7, 0), bar(0, 5.5)], 30, 18, (15, 16), yaw=.3, pitch=.35, colors=14))
    blade = [(-2, 2), (0, 9), (2, 2), (9, 0), (2, -2), (0, -9), (-2, -2), (-9, 0)]
    out['item_shuriken'] = top_left(render([(lambda p: np.maximum(prism(p, blade, 1.4, .3), -cyl(p, (0, 0, 0), 2, 5)), Mat('#c8b8ec', 'metal'))], 20, 20, (10, 10), colors=10))
    return out


def orb(w, h, stops, seed, stretch=1., spikes=0.):
    yy, xx = np.mgrid[0:h, 0:w]
    u, v = (xx + .5 - w / 2) / (w / 2), (yy + .5 - h / 2) / (h / 2)
    angle = np.arctan2(v, u)
    reach = 1 - spikes * (.5 + .5 * np.sin(angle * 8 + seed))
    heat = 1.15 - np.hypot(u / stretch, v) / reach + (noise(w, h, 3, seed) - .5) * .5
    return ink(image(ramp(heat, stops, alpha_below=.2)), (30, 16, 36))


def glows():
    return {
        'item_molten': top_left(orb(16, 14, ['#4a1c20', '#a82c24', '#f26a24', '#ffb32c', '#ffee90'], 1)),
        'item_energy': top_left(orb(22, 12, ['#5a2a08', '#c06a10', '#ffb624', '#ffe36a', '#ffffe8'], 2, spikes=.18)),
        'item_volt': top_left(orb(18, 14, ['#0c3c3a', '#14866a', '#3fe0a0', '#b6ff90', '#f8fff0'], 3, spikes=.55)),
        'item_spark': top_left(orb(22, 22, ['#8a3014', '#f07820', '#ffc83c', '#fff0a0', '#ffffff'], 4, spikes=.7)),
        'item_block': top_left(orb(22, 22, ['#143a68', '#2c80b8', '#5cd8f0', '#b8f4ff', '#ffffff'], 5, spikes=.6)),
        'item_dust': top_left(orb(22, 10, ['#4c3c48', '#7a6470', '#a8908c', '#d4c0ac', '#efe2c8'], 6, spikes=.3)),
    }


def hazards():
    out = {}
    body = lambda color: Mat(color, 'paint', lambda p, b: np.where(((np.abs((p[:, 0] % 14) - 7) < .5) & (p[:, 1] < 20))[:, None], b * .4, b))
    wheel = lambda x: [(lambda p: cyl(p, (x, 5, 10), 5, 3, r=1), Mat('#2a2632', 'metal')), (lambda p: cyl(p, (x, 5, 13), 2, 1.5), steel)]
    window = Mat('#ffd878', 'emit', lambda p, b: np.where((p[:, 1] > 24)[:, None], rgb('#fff6c8'), b))
    loco = [(lambda p: prism(p, [(1, 7), (1, 27), (26, 27), (44, 24), (52, 12), (52, 7)], 12, 2.5), body('#b32a34')),
            (lambda p: box(p, (26, 9, 0), (26, 2.5, 12.6), 1), Mat('#eab02c', 'metal')),
            (lambda p: prism(p, [(29, 16), (29, 24), (40, 22), (44, 16)], 1.5, .5, z=12), Mat('#62c4e0', 'glass')),
            (lambda p: box(p, (12, 19, 12), (8, 4.5, 1.2), 1), window), (lambda p: box(p, (13, 29, 0), (8, 2, 7), 1), steel),
            (lambda p: ball(p, (50, 14, 9), 2.6), Mat('#fff8c8', 'emit')),
            (lambda p: prism(p, [(46, 7), (55, 2), (44, 2)], 12, .5), steel)]
    for x in (9, 20, 38):
        loco += wheel(x)
    wagon = lambda color, tail: [(lambda p: box(p, (25, 17, 0), (24, 10.5, 12), 3), body(color)),
                                 (lambda p: box(p, (25, 9, 0), (24.5, 1.5, 12.6), .5), Mat('#eab02c', 'metal')),
                                 (lambda p: box(p, (25, 28, 0), (20, 1.5, 9), 1), steel),
                                 (lambda p: box(p, (50, 9, 0), (3, 1.5, 3), .5), Mat('#3a3848', 'metal'))] + [
        (lambda p, x=x: box(p, (x, 20, 12), (5, 4, 1), 1), window) for x in (10, 25, 40)] + [
        part for x in (9, 41) for part in wheel(x)] + ([(lambda p: ball(p, (3, 12, 12), 2), Mat('#ff4030', 'emit'))] if tail else [])
    def enlarge(parts, k=1.56):
        def scaled(shape, mat):
            tex = mat.tex and (lambda p, b: mat.tex(p / k, b))
            big = Mat('#000000', mat.kind, tex)
            big.color = mat.color
            return (lambda p: shape(p / k) * k), big
        return [scaled(*part) for part in parts]
    train = lambda parts: render(enlarge(parts), 105, 74, (3, 68), yaw=-.12, pitch=.14, colors=40)
    out['train_loco'] = [(train(loco), 3, 68)]
    out['train_car'] = [(train(wagon('#4c5a80', False)), 3, 68), (train(wagon('#4c5a80', True)), 3, 68)]

    # A 24px length of track, seamless across its width: ballast, sleepers, two steel rails.
    gravel = noise(24, 27, 2, 11)
    track = np.zeros((27, 24, 4))
    track[..., :3] = rgb('#3a3240') * (.55 + gravel * .9)[..., None]
    track[..., 3] = 255
    for x in (2, 14):
        track[1:26, x:x + 7, :3] = rgb('#5c3a30') * (.8 + noise(7, 25, 2, x) * .45)[..., None]
        track[1:26, x, :3] = rgb('#96664a')
        track[1:26, x + 6, :3] = rgb('#291a22')
    for y in (3, 19):
        track[y:y + 5, :, :3] = np.array([rgb(c) for c in ('#f4f2ea', '#b4b6c8', '#7d7b92', '#56506a', '#1c1626')])[:, None]
        track[y:y + 4, (5, 17), :3] *= .65
    out['rail'] = top_left(finish(track[..., :3], track[..., 3] > 0, 20, 8))
    for name, lamp in (('rail_lamp', ('#ff563f', '#ffd0a0')), ('rail_lamp2', ('#8a2430', '#ff9a50'))):
        out[name] = top_left(render([(lambda p: ball(p, (0, 3, 0), 3), Mat(lamp[0], 'emit', lambda p, b: np.where((p[:, 1] > 4)[:, None], rgb(lamp[1]), b))),
                                     (lambda p: box(p, (0, 0, 0), (4, 1.5, 4), .5), steel)], 8, 8, (4, 6), colors=8))

    def plate(state, lit):
        a = np.zeros((24, 24, 3))
        a[:] = rgb('#4a5268') * (.85 + noise(24, 24, 2, 12) * .3)[..., None]
        yy, xx = np.mgrid[0:24, 0:24]
        # Raised diamond tread, lit from the upper left.
        u, v = (xx + yy) % 8, (xx - yy) % 8
        tread = ((u < 2) & (v < 5)) | ((v < 2) & (u > 4))
        a[tread] = rgb('#828ca6')
        a[np.roll(tread, 1, 0) & ~tread] = rgb('#2a2e40')
        a[0] = a[:, 0] = rgb('#aeb8d0')
        a[-1] = a[:, -1] = rgb('#232234')
        if state != 'off':
            strip = {'warn': ('#f5c160', '#a8603c')[lit % 2], 'on': ('#8ffcff', '#3fc8f0')[lit % 2]}[state]
            for y in (5, 17):
                a[y - 1:y + 3, 1:23] = rgb('#1c1a2a')
                a[y:y + 2, 1:23] = rgb(strip)
        else:
            for y in (5, 17):
                a[y:y + 2, 1:23] = rgb('#8c5a3c')
                a[y + 1, 1:23] = rgb('#4a2c28')
        for y in (1, 21):
            for x in (1, 21):
                a[y:y + 2, x:x + 2] = rgb('#d8d4c8')
        return finish(a, np.ones((24, 24), bool), 16, 6)
    out['tile_off'] = top_left(plate('off', 0))
    out['tile_warn'] = [(plate('warn', i), 0, 0) for i in range(2)]
    out['tile_on'] = [(plate('on', i), 0, 0) for i in range(2)]

    def arc(seed):
        rng = np.random.default_rng(seed)
        a = np.zeros((14, 40, 4))
        knots = [7, *rng.integers(2, 12, 4), 7]
        ys = np.rint(np.interp(np.arange(40), np.linspace(0, 39, 6), knots)).astype(int)
        for x, y in enumerate(ys):
            previous = ys[max(0, x - 1)]
            a[min(previous, y):max(previous, y) + 2, x] = (*rgb('#3fc8f0'), 255)
            a[y, x] = (*rgb('#f4ffff'), 255)
        return image(a)
    out['arc'] = [(arc(i), 0, 7) for i in range(4)]

    for style, stops in (('water', ['#0c1c3c', '#142d52', '#1c4470', '#225482', '#3f91ae', '#94ddd6']),
                         ('lava', ['#3a1028', '#561e36', '#8a2a34', '#c04430', '#f07834', '#ffc55d']),
                         ('void', ['#06050f', '#0b0919', '#100d25', '#1a1636', '#2e2554', '#6a5a98'])):
        frames = []
        for i in range(4):
            field = np.roll(noise(32, 24, 4, 20), i * 8, 1) * .55 + np.roll(noise(32, 24, 8, 21), -i * 8, 1) * .45
            field = (field - .5) * 1.5 + .42 + np.linspace(-.3, .22, 24)[:, None]
            frames.append((image(ramp(field, stops)), 0, 0))
        out['pit_' + style] = frames
    rim = np.zeros((24, 24, 4))
    yy, xx = np.mgrid[0:24, 0:24]
    edge = np.minimum(np.minimum(xx, 23 - xx), np.minimum(yy * 1.0, 23 - yy))
    stone = rgb('#6a5a6e') * (.7 + noise(24, 24, 3, 22) * .6)[..., None]
    rim[edge < 5, :3] = stone[edge < 5]
    rim[edge < 5, 3] = 255
    rim[(edge == 4) & (yy < 12), :3] = rgb('#140d1e')
    rim[0, :, :3] = rgb('#cbb4ae')
    hazard_stripe = (yy >= 1) & (yy < 4)
    rim[hazard_stripe & (((xx + yy) % 6) < 3), :3] = rgb('#f2b93c')
    rim[hazard_stripe & (((xx + yy) % 6) >= 3), :3] = rgb('#231824')
    out['pit_rim'] = top_left(image(rim))

    drum = lambda color: Mat(color, 'paint', lambda p, b: np.where((np.abs(p[:, 1] - 12) < 4)[:, None], np.where(
        (((p[:, 0] + p[:, 1]) % 7) < 3.5)[:, None], rgb('#ffc62c'), rgb('#22161c')), b))
    frames = []
    for i, color in enumerate(('#b02434', '#b02434', '#ffc060')):
        parts = [(lambda p: cyl(p, (0, 12, 0), 10, 11, axis=1, r=2), drum(color)),
                 (lambda p, : cyl(p, (0, 3, 0), 10.8, 1, axis=1), steel), (lambda p: cyl(p, (0, 21, 0), 10.8, 1, axis=1), steel),
                 (lambda p: tube(p, (-3, 23, 0), (1, 28, 2), .9), Mat('#d8c8a0'))]
        if i:
            parts.append((lambda p: ball(p, (1.5, 29, 2), 2.4), Mat('#fff0a0', 'emit')))
        frames.append((render(parts, 26, 34, (13, 31), pitch=.25), 13, 31))
    out['tnt'] = frames
    return out


def bevel(size, face, light, dark, cut=2, rivets=False, alpha=255):
    a = np.zeros((size, size, 4))
    yy, xx = np.mgrid[0:size, 0:size]
    inside = (np.minimum(xx, size - 1 - xx) + np.minimum(yy, size - 1 - yy)) >= cut
    a[inside] = (*rgb(face), alpha)
    a[inside, :3] *= (.93 + noise(size, size, 2, size) * .14)[inside][:, None]
    for i, (tl, br) in enumerate(((light, dark), (dark, light))):
        o = i * 3 + 1
        a[o, o:size - o, :3], a[o:size - o, o, :3] = rgb(tl), rgb(tl)
        a[size - 1 - o, o:size - o, :3], a[o:size - o, size - 1 - o, :3] = rgb(br), rgb(br)
    if rivets:
        for y in (2, size - 4):
            for x in (2, size - 4):
                a[y:y + 2, x:x + 2, :3] = rgb(dark)
                a[y, x, :3] = rgb('#f4f0e0')
    return ink(image(a))


def hud():
    out = {
        'panel': top_left(bevel(24, '#221a3a', '#8d86b4', '#0c0818', rivets=True)),
        'panel_dim': top_left(bevel(24, '#120e22', '#4a446c', '#07050e', alpha=232)),
        'panel_trim': top_left(Image.fromarray(np.pad(np.full((2, 20, 4), 255, np.uint8), ((0, 0), (0, 0), (0, 0))))),
        'gauge': top_left(bevel(12, '#1a1030', '#6c6690', '#cfc8e8', cut=1)),
    }
    gradient = np.array([255, 255, 236, 214, 214, 190, 168, 140])
    strip = np.zeros((8, 320, 4), np.uint8)
    strip[..., :3] = gradient[:, None, None]
    strip[..., 3] = 255
    strip[:, 7::8, :3] = (strip[:, 7::8, :3] * .62).astype(np.uint8)
    out['meter'] = [(Image.fromarray(strip).resize((320, h), Image.Resampling.NEAREST), 0, 0) for h in range(1, 9)]
    black = np.zeros((8, 8, 4), np.uint8)
    black[..., 3] = 255
    out['black'] = top_left(Image.fromarray(black))
    white = np.full((8, 8, 4), 255, np.uint8)
    out['white'] = top_left(Image.fromarray(white))
    shadow = np.zeros((10, 64, 4), np.uint8)
    yy, xx = np.mgrid[0:10, 0:64]
    d = np.hypot((xx - 31.5) / 32, (yy - 4.5) / 5)
    shadow[(d < 1) & ((d < .72) | ((xx + yy) % 2 == 0))] = (14, 8, 24, 190)
    out['shadow'] = [(Image.fromarray(shadow), 32, 5)]
    for name, colors in (('pip_on', ('#ffffff', '#d8d8d8', '#909090')), ('pip_off', ('#4c4660', '#342e48', '#201a30'))):
        a = np.zeros((7, 5, 4))
        a[:2], a[2:5], a[5:] = (*rgb(colors[0]), 255), (*rgb(colors[1]), 255), (*rgb(colors[2]), 255)
        a[0, (0, 4), 3] = a[6, (0, 4), 3] = 0
        out[name] = top_left(image(a))
    yy, xx = np.mgrid[0:13, 0:18]
    chevron = poly2(xx + .5, yy + .5, [(1, 4), (9, 4), (9, 0), (18, 6.5), (9, 13), (9, 9), (1, 9)])
    a = ramp(1 - yy / 13, ['#b86a18', '#f0a428', '#ffd052', '#fff2a8'])
    a[chevron > -.5] = 0
    arrow = ink(image(np.pad(a, ((1, 1), (1, 1), (0, 0)))))
    # Right, up and down.
    out['arrow'] = [(arrow, 10, 7), (arrow.transpose(Image.Transpose.ROTATE_90), 7, 10), (arrow.transpose(Image.Transpose.ROTATE_270), 8, 10)]
    return out


def build():
    out = {}
    for part in (items, glows, hazards, hud):
        out.update(part())
    return out
