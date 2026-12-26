"""Car Smash and Turbo Tunnel art: debris, props and backdrops."""
import numpy as np
from PIL import Image, ImageDraw

from px import Mat, box, cyl, noise, prism, render, rgb, tube

def debris(kind):
    paint, chrome = Mat('#8e1420', 'paint'), Mat('#b8c4d4', 'metal')
    parts = [
        [(lambda p: prism(p, [(-12, -6), (-6, 8), (12, 6), (9, -8)], 3) + np.sin(p[..., 0] * .5) * 1.5, paint)],
        [(lambda p: prism(p, [(-13, -3), (13, 1), (8, 7), (-9, 5)], 4) + np.sin(p[..., 1] * .6), paint)],
        [(lambda p: tube(p, (-12, -3, 0), (2, 2, 0), 3), chrome), (lambda p: tube(p, (2, 2, 0), (12, -2, 0), 3), chrome)],
        [(lambda p: np.maximum(cyl(p, (0, 0, 0), 12, 5, r=3), -cyl(p, (0, 0, 6), 7, 4)), Mat('#24222c')),
         (lambda p: cyl(p, (0, 0, 0), 7, 3), chrome)],
        [(lambda p: prism(p, [(-8, -9), (9, -2), (-3, 10)], 2), Mat('#5fb4d8', 'glass'))],
    ]
    return render(parts[kind], 28, 28, (14, 14), yaw=-.4, pitch=.35, colors=16)


def boost_ring():
    torus = lambda p, r, t: np.hypot(np.hypot(p[..., 0], p[..., 1] - 22) - r, p[..., 2]) - t
    parts = [(lambda p: torus(p, 17, 3.6), Mat('#f0a928', 'metal')), (lambda p: torus(p, 12.5, 1.1), Mat('#fff6c0', 'emit'))]
    return render(parts, 44, 46, (22, 44), yaw=-.7)


def shade(w, h, color):
    return np.broadcast_to(rgb(color), (h, w, 3)).copy()


def dithered(canvas, colors=48):
    from px import finish
    return finish(canvas, np.ones(canvas.shape[:2], bool), colors, 9)


def garage():
    w, h = 320, 224
    c = shade(w, h, '#221a2c')
    yy, xx = np.mgrid[0:h, 0:w]
    # brick wall with mortar, grime and pools of lamp light
    row = yy // 7
    mortar = (yy % 7 == 0) | ((xx + (row % 2) * 9) % 18 == 0)
    tone = noise(w, h, 4, 1) * .25 + ((row * 7 + (xx + (row % 2) * 9) // 18 * 13) % 5) * .05
    c[:] = rgb('#5a2f35') * (.55 + tone)[..., None]
    c[mortar] = rgb('#21161f')
    for lx in (36, 160, 284):
        glow = np.clip(1 - np.hypot((xx - lx) / 58, (yy - 52) / 62), 0, 1)
        c += glow[..., None] ** 1.6 * np.array([150, 108, 60])
    c[yy < 40] = rgb('#141020')
    c[34:40] = rgb('#3a3448')
    c[39] = rgb('#736a86')
    # roll-up shutters
    for x0, x1 in ((6, 70), (250, 314)):
        slat = (yy - 48) % 6
        door = (xx >= x0) & (xx < x1) & (yy >= 48) & (yy < 100)
        c[door] = (rgb('#566178') * (.45 + .1 * slat + noise(w, h, 8, 2) * .25)[..., None])[door]
        c[46:49, x0 - 3:x1 + 3] = rgb('#a7a0b8')
        c[48:101, x0 - 3:x0] = c[48:101, x1:x1 + 3] = rgb('#2b2636')
        for k in range(x0, x1, 8):
            c[95:101, k:k + 4] = rgb('#e0a52c')
    # tool wall
    c[50:88, 80:104] = rgb('#3c2b26')
    for k, x in enumerate(range(83, 102, 5)):
        c[54:76 - k * 3 % 9, x:x + 2] = rgb('#aab4c6')
        c[53:57, x - 1:x + 3] = rgb('#d8dfec')
    im = Image.fromarray(np.clip(c, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    d.rectangle((110, 46, 210, 84), fill='#140c1c', outline='#8b7f9e', width=2)
    # concrete floor in perspective
    c = np.array(im, float)
    floor = yy >= 100
    depth = np.clip((yy - 100) / 124, 0, 1)
    base = rgb('#3a3544') + (rgb('#6a6070') - rgb('#3a3544')) * depth[..., None]
    grain = noise(w, h, 2, 3) * .2 + noise(w, h, 16, 4) * .3 + .75
    c[floor] = (base * grain[..., None])[floor]
    u = (xx - 160) / (.55 + depth * .75)
    seams = floor & (((np.abs((u + 800) % 74 - 37) < .9)) | np.isin(yy, (103, 118, 141, 176)))
    c[seams] *= .62
    paint = floor & (yy > 126) & (yy < 170) & (np.abs(np.abs(u) - 122) < 4 + depth * 3)
    paint |= floor & ((np.abs(yy - 127) < 2) | (np.abs(yy - 170) < 2)) & (np.abs(u) < 126)
    paint &= noise(w, h, 2, 5) > .28
    c[paint] = c[paint] * .35 + rgb('#d9a12c') * .65
    for sx, sy, rx in ((70, 188, 28), (226, 160, 40), (150, 150, 52), (270, 205, 18)):
        oil = (((xx - sx) / rx) ** 2 + ((yy - sy) / (rx * .22)) ** 2 + noise(w, h, 4, sx) * .7) < 1
        c[oil & floor] = c[oil & floor] * .45 + np.array([10, 16, 36])
    c[99:104] = rgb('#17121f')
    c[99] = rgb('#a57f72')
    im = dithered(c, 64).convert('RGBA')
    # rendered props along the wall
    tire = Mat('#2a2833')
    stack = [(lambda p, y=y: np.maximum(cyl(p, (0, y, 0), 13, 4, axis=1, r=3), -cyl(p, (0, y + 6, 0), 6, 4, axis=1)), tire) for y in (4, 12, 20, 28)]
    drum = lambda color: [(lambda p: cyl(p, (0, 16, 0), 11, 16, axis=1, r=2) - (np.abs((p[..., 1] % 11) - 5) < 1) * .8, Mat(color, 'paint'))]
    chest = [(lambda p: box(p, (0, 17, 0), (17, 17, 9), 2), Mat('#a3202a', 'paint', lambda p, b: np.where((np.abs(p[:, 1] % 8 - 4) < .7)[:, None], b * .3, b))),
             (lambda p: box(p, (0, 34, 0), (19, 2, 10), 1), Mat('#c4ccda', 'metal'))]
    for art, x in ((render(stack, 34, 40, pitch=.3), 0), (render(drum('#2e6f62'), 28, 40, pitch=.3), 30),
                   (render(chest, 44, 44, yaw=.3, pitch=.25), 214), (render(drum('#b0761e'), 28, 40, pitch=.3), 292)):
        im.alpha_composite(art, (x, 112 - art.height))
    return im


def highway_layers():
    back = Image.new('RGBA', (320, 100), '#19152d')
    draw = ImageDraw.Draw(back)
    for y, color in ((40, '#211a35'), (49, '#292040'), (61, '#382b4b'), (78, '#2b223f')):
        draw.rectangle((0, y, 319, 99), fill=color)

    rock = Image.new('RGBA', (256, 64))
    draw = ImageDraw.Draw(rock)
    outline = [(0, 20), (25, 20), (34, 24), (68, 24), (82, 14), (111, 14),
               (129, 7), (150, 7), (172, 17), (195, 17), (213, 12), (236, 12), (250, 20), (255, 20)]
    draw.polygon(outline + [(255, 63), (0, 63)], fill='#493055')
    draw.line(outline, fill='#65476d', width=2)
    for x in range(8, 240, 32):
        y = 28 + x % 7
        draw.polygon([(x, y), (x + 5, y - 5), (x + 14, y - 5), (x + 22, y + 2),
                      (x + 17, y + 2), (x + 12, y + 9), (x + 14, 63), (x + 3, 63)], fill='#392744')
        draw.line([(x, y), (x + 5, y - 5), (x + 14, y - 5)], fill='#583d63', width=2)

    rail = Image.new('RGBA', (256, 32))
    draw = ImageDraw.Draw(rail)
    draw.rectangle((0, 10, 255, 31), fill='#252537')
    for y, color in ((10, '#80778a'), (12, '#46445c'), (20, '#302d44'), (27, '#161622')):
        draw.line((0, y, 255, y), fill=color, width=2)
    for x in range(0, 256, 64):
        draw.rectangle((x + 8, 5, x + 14, 30), fill='#59516a')
        draw.rectangle((x + 8, 5, x + 9, 29), fill='#8c7994')
        draw.rectangle((x + 27, 14, x + 50, 20), fill='#141525')
        draw.line((x + 29, 16, x + 48, 16), fill='#c18c50')
        draw.line((x + 29, 17, x + 48, 17), fill='#ffcf77')

    road = Image.new('RGBA', (256, 112), '#1d192e')
    draw = ImageDraw.Draw(road)
    for y, color in ((0, '#343047'), (34, '#302c43'), (68, '#29263d')):
        draw.rectangle((0, y + 2, 255, y + 33), fill=color)
        draw.line((0, y + 3, 255, y + 3), fill='#27243a')
        for x in range(0, 256, 32):
            px = x + (y * 7 + x // 4) % 24
            draw.line((px, y + 17, min(px + 6, 255), y + 17), fill='#3b354d')
    for y in (0, 102):
        draw.line((0, y, 255, y), fill='#ce8c50', width=2)
    for y in (34, 68):
        for x in range(0, 256, 32):
            draw.line((x, y, x + 17, y), fill='#928397', width=2)

    near = Image.new('RGBA', (128, 14), '#1d192d')
    draw = ImageDraw.Draw(near)
    draw.line((0, 0, 127, 0), fill='#564055', width=2)
    for x in range(0, 128, 16):
        draw.polygon([(x, 2), (x + 7, 2), (x + 13, 8), (x + 6, 8)], fill='#6e4d43')
    return back, rock, rail, road, near
