"""Car Smash and Hoverbike Run art: debris, obstacles and backdrops."""
import numpy as np
from PIL import Image, ImageDraw

from px import Mat, ball, box, cyl, image, ink, noise, prism, render, rgb, tube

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


def obstacle(kind):
    stripes = lambda p, b: np.where((((p[:, 0] * .8 + p[:, 1]) % 14) < 7)[:, None], b, np.array([28, 24, 34]))
    concrete = lambda p, b: b * (.82 + .3 * ((np.sin(p[:, 0] * 2.1) * np.sin(p[:, 1] * 1.7 + p[:, 2])) > .3))[:, None]
    steel = Mat('#8d98ac', 'metal')
    if kind == 'low':
        parts = [(lambda p: prism(p, [(-20, 0), (-20, 5), (-10, 9), (-8, 18), (8, 18), (10, 9), (20, 5), (20, 0)], 12, 1.5), Mat('#8c8894', tex=concrete)),
                 (lambda p: box(p, (0, 14, 12.4), (9, 3, 1), .3), Mat('#ffc12e', 'paint', stripes)),
                 (lambda p: ball(p, (0, 21, 6), 3), Mat('#ff5a3c', 'emit'))]
        return render(parts, 48, 30, (24, 27), yaw=-.5, pitch=.22)
    if kind == 'tall':
        parts = [(lambda p: tube(p, (-15, 0, 0), (-15, 48, 0), 3), steel), (lambda p: tube(p, (15, 0, 0), (15, 48, 0), 3), steel),
                 (lambda p: box(p, (0, 36, 0), (20, 9, 5), 1.5), Mat('#e8392c', 'paint', stripes)),
                 (lambda p: box(p, (0, 18, 0), (19, 6, 4), 1.5), Mat('#ffc12e', 'paint', stripes)),
                 (lambda p: ball(p, (-15, 50, 0), 4), Mat('#ff5a3c', 'emit')), (lambda p: ball(p, (15, 50, 0), 4), Mat('#ff5a3c', 'emit')),
                 (lambda p: box(p, (0, 2, 0), (21, 2, 9), 1), Mat('#3a3f52', 'metal'))]
        return render(parts, 52, 60, (26, 56), yaw=-.45, pitch=.18)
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
    """Sky, tileable far skyline, tileable barrier and tileable road."""
    rng = np.random.default_rng(7)
    w, h = 320, 90
    yy, xx = np.mgrid[0:h, 0:w]
    stops = [rgb(x) for x in ('#0b0a24', '#161243', '#32175c', '#5e1e66', '#9c2f68')]
    t = np.clip(yy / 82, 0, .999) * 4
    sky = np.array(stops)[t.astype(int)] + (np.array(stops)[t.astype(int) + 1] - np.array(stops)[t.astype(int)]) * (t % 1)[..., None]
    sky += np.clip(noise(w, h, 16, 8) * noise(w, h, 64, 9) * 2.4 - .7, 0, 1)[..., None] * np.array([70, 20, 80])
    for _ in range(70):
        sky[rng.integers(0, 40), rng.integers(0, w)] = (210, 220, 255)
    moon = np.hypot(xx - 258, yy - 46) < 13
    sky[moon] = rgb('#f3d7c4') * (.75 + noise(w, h, 4, 10)[moon][:, None] * .3)
    sky = dithered(sky, 40).convert('RGBA')

    def skyline(width, height, seed, body, lit, tall, step):
        r = np.random.default_rng(seed)
        a = np.zeros((height, width, 4))
        x = 0
        while x < width:
            bw = int(min(r.integers(*step), width - x))
            bh = int(r.integers(*tall))
            top = height - bh
            a[top:, x:x + bw] = (*rgb(body), 255)
            a[top:, x:x + 2] = (*(rgb(body) * 1.6), 255)
            a[top, x:x + bw] = (*(rgb(body) * 2.1), 255)
            if r.random() < .4:
                a[top - 9:top, x + bw // 2] = (*(rgb(body) * 1.8), 255)
                a[top - 9, x + bw // 2] = (255, 70, 90, 255)
            for wy in range(top + 4, height - 3, 5):
                for wx in range(x + 4, x + bw - 3, 4):
                    if r.random() < .34:
                        a[wy:wy + 2, wx:wx + 2] = (*rgb(lit[r.integers(len(lit))]), 255)
            if bw > 24 and bh > 30 and r.random() < .55:
                neon = rgb(('#ff3fa4', '#2ff3ff', '#ffb12e')[r.integers(3)])
                a[top + 7:top + 22, x + 6:x + bw - 6] = (*(neon * .25), 255)
                a[top + 9:top + 20:4, x + 8:x + bw - 8] = (*neon, 255)
            x += bw
        return image(a)

    far = skyline(512, 78, 21, '#1a1440', ('#7fd8ff', '#ff7bc8', '#ffd98a'), (22, 66), (18, 46))
    rail = np.zeros((34, 512, 4))
    rail[14:34] = (*rgb('#2a2a46'), 255)
    rail[14:34, :, :3] *= (.7 + noise(512, 20, 4, 3) * .5)[..., None]
    rail[12:15] = (*rgb('#aeb6d6'), 255)
    rail[15:17] = (*rgb('#4d567c'), 255)
    for x in range(0, 512, 64):
        rail[2:34, x:x + 6] = (*rgb('#4a5074'), 255)
        rail[2:34, x:x + 2] = (*rgb('#9aa4c8'), 255)
        rail[0:5, x - 0:x + 6] = (*rgb('#ff4fb4'), 255)
        rail[21:27, x + 14:x + 46] = (*rgb('#0f3b52'), 255)
        for k in range(3):
            for j in range(6):
                rail[21 + j, x + 18 + k * 10 + 3 - abs(j - 3): x + 22 + k * 10 + 3 - abs(j - 3)] = (*rgb('#3ef2ff'), 255)
    rail[31:34] = (*rgb('#0c0b18'), 255)
    road = np.zeros((124, 512, 3))
    yy, xx = np.mgrid[0:124, 0:512]
    road[:] = rgb('#211d33')
    road *= (.72 + noise(512, 124, 2, 4) * .34 + noise(512, 124, 16, 5) * .26)[..., None]
    # streaks of reflected neon on wet asphalt
    for _ in range(150):
        x, y, n = rng.integers(0, 512), rng.integers(4, 118), rng.integers(8, 56)
        tint = rgb(('#ff3fa4', '#2ff3ff', '#8b7cff', '#ffb12e')[rng.integers(4)])
        cols = (np.arange(n) + x) % 512
        road[y, cols] += (tint - road[y, cols]) * (np.sin(np.linspace(0, np.pi, n)) * .42)[:, None]
    for y in (2, 40, 76, 116):
        solid = y in (2, 116)
        dash = np.ones(512, bool) if solid else (np.arange(512) % 64) < 36
        glow = rgb('#2ff3ff') if solid else rgb('#e8e2d0')
        road[y - 2:y + 4, dash] = road[y - 2:y + 4, dash] * .6 + glow * (.32 if solid else .1)
        road[y:y + 2, dash] = glow
    near = np.zeros((24, 512, 4))
    near[10:24] = (*rgb('#16132a'), 255)
    near[8:11] = (*rgb('#ff4fb4'), 255)
    near[11:13] = (*rgb('#7a2166'), 255)
    for x in range(0, 512, 32):
        near[2:24, x:x + 5] = (*rgb('#3b3a58'), 255)
        near[2:24, x] = (*rgb('#8a8fb8'), 255)
        near[2:5, x:x + 5] = (*rgb('#ffe27a'), 255)
    return sky, far, image(rail), dithered(road, 40).convert('RGBA'), image(near)
