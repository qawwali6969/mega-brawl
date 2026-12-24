"""Draw the stage layers and entrance atlas with Pillow at their native resolution."""

import json
import math
import random
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw, ImageFont


OUT = Path(__file__).resolve().parent / "stages"
INK = "#100e26"
BAYER = ((0, 8, 2, 10), (12, 4, 14, 6), (3, 11, 1, 9), (15, 7, 13, 5))
FONT = ImageFont.load_default(size=9)
# Sky ramp, architecture hue, paving hue, secondary light, primary light.
THEMES = (
    (("#100b2e", "#231951", "#4e2b72", "#a25a92"), "#5e6191", "#555e81", "#ff71b0", "#62f4ed"),
    (("#091721", "#12303c", "#215052", "#4d7467"), "#547c74", "#577c78", "#efd471", "#9df2c9"),
    (("#241039", "#6e285c", "#d45760", "#ffb375"), "#91738e", "#84738d", "#ff946b", "#ffdb81"),
    (("#1c101f", "#4b212d", "#8f3637", "#e97648"), "#78515a", "#665567", "#ffa33c", "#ffdf82"),
    (("#160924", "#381758", "#662671", "#ac4f96"), "#755582", "#685478", "#ff6cbd", "#67f4eb"),
    (("#101d38", "#25476c", "#527993", "#9aaca7"), "#657d95", "#53697c", "#fda678", "#b9ebe1"),
    (("#081621", "#10343d", "#1b5d5b", "#367d71"), "#729c9d", "#699295", "#92ee78", "#75f7e7"),
    (("#0e0a24", "#2d1c43", "#5c355f", "#916082"), "#8b727f", "#816b88", "#df6685", "#f7d48c"),
)


def rgb(c):
    return ImageColor.getrgb(c) if isinstance(c, str) else c


def mix(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(rgb(a), rgb(b)))


def shade(c, t):
    return mix(c, "#fff2db" if t > 0 else INK, abs(t))


def box(d, x, y, w, h, color, outline=None):
    if w > 0 and h > 0:
        d.rectangle((x, y, x + w - 1, y + h - 1), color, outline)


def line(d, points, color, width=1):
    d.line(points, fill=color, width=width)


def chips(d, r, x, y, w, h, c, rate=15):
    if w < 4 or h < 2:
        return
    tones = [shade(c, t) for t in (-.26, -.12, .13, .23)]
    for _ in range(w * h // rate):
        u, v = r.randrange(w - 2), r.randrange(h)
        box(d, x + u, y + v, r.randint(1, 3), 1, r.choice(tones))


def panel(d, r, x, y, w, h, c, rivets=True):
    box(d, x, y, w, h, INK)
    box(d, x + 1, y + 1, w - 2, h - 2, shade(c, -.32))
    box(d, x + 2, y + 2, w - 4, h - 4, c)
    box(d, x + 2, y + 2, w - 4, max(1, h // 5), shade(c, .12))
    chips(d, r, x + 2, y + 2, w - 4, h - 4, c, 22)
    box(d, x + 1, y + 1, w - 2, 1, shade(c, .42))
    box(d, x + 1, y + 2, 1, h - 3, shade(c, .18))
    box(d, x + 2, y + h - 3, w - 4, 1, shade(c, -.27))
    if rivets and min(w, h) >= 9:
        for a in (x + 3, x + w - 4):
            for b in (y + 3, y + h - 4):
                box(d, a, b, 2, 2, shade(c, -.6))
                d.point((a, b), shade(c, .65))


def masonry(d, r, x, y, w, h, c, tw=16, th=7):
    box(d, x, y, w, h, shade(c, -.55))
    for row, v in enumerate(range(0, h, th)):
        for u in range(-tw // 2 if row % 2 else 0, w, tw):
            left, right = max(0, u), min(w, u + tw - 1)
            height = min(th - 1, h - v)
            tile = shade(c, r.uniform(-.23, .14))
            box(d, x + left, y + v, right - left, height, tile)
            box(d, x + left, y + v, right - left, 1, shade(tile, .25))
            chips(d, r, x + left, y + v + 1, right - left, height - 1, tile, 19)


def corrugated(d, r, x, y, w, h, c):
    panel(d, r, x, y, w, h, c, False)
    for u in range(x + 4, x + w - 4, 5):
        box(d, u, y + 3, 2, h - 6, shade(c, -.42))
        box(d, u + 2, y + 3, 1, h - 6, shade(c, .34))
        box(d, u + 2, y + 9, 1, h // 4, shade(c, .48))


def glass(d, x, y, w, h, c, gleam):
    box(d, x, y, w, h, INK)
    box(d, x + 1, y + 1, w - 2, h - 2, shade(c, .24))
    for v in range(2, h - 1):
        tint = mix(shade(c, -.28), shade(c, .27), v / h)
        box(d, x + 2, y + v, w - 4, 1, tint)
        for u in range(2, w - 2):
            if (u + 2 * v // 3) % (w + 9) in (5, 6, 7, 11):
                d.point((x + u, y + v), mix(tint, gleam, .24))
    box(d, x + 3, y + 3, w - 7, 1, mix(c, gleam, .64))
    box(d, x + 3, y + h - 3, w - 6, 1, mix(c, gleam, .45))


def neon(d, r, x, y, w, label, c):
    panel(d, r, x, y, w, 15, shade(c, -.64), False)
    box(d, x + 3, y + 3, w - 6, 9, shade(c, -.82))
    box(d, x + 3, y + 1, w - 6, 1, c)
    box(d, x + 4, y + 13, w - 8, 1, shade(c, .25))
    text_x = x + (w - round(FONT.getlength(label))) // 2
    d.fontmode = "1"
    d.text((text_x + 1, y + 2), label, font=FONT, fill=shade(c, -.38))
    d.text((text_x, y + 1), label, font=FONT, fill=mix(c, "#fff7dd", .58))


def stripe(d, x, y, w, h, c):
    for v in range(h):
        for u in range(w):
            value = c if (u + v * 2) % 16 < 8 else shade(c, -.79)
            d.point((x + u, y + v), shade(value, .18 if v == 0 else -.24 if v == h - 1 else 0))


def sky(stage, theme, r):
    colors, _, _, accent, light = theme
    art = Image.new("RGBA", (320, 152))
    p = art.load()
    for y in range(152):
        step = (y / 152) ** 1.35 * 3
        i = int(step)
        for x in range(320):
            n = int((step - i) * 12 + BAYER[y % 4][x % 4] / 16) / 12
            p[x, y] = (*mix(colors[i], colors[i + 1], n), 255)
    d = ImageDraw.Draw(art)
    if stage in (1, 6):
        for y, spacing in ((4, 28), (19, 36), (39, 46)):
            box(d, 0, y, 320, 4, shade(colors[1], -.35))
            box(d, 0, y + 1, 320, 1, shade(colors[2], .15))
            for x in range(-spacing, 320, spacing):
                line(d, [(x, y + 4), (x + 6, y + 19)], shade(colors[1], -.3))
                if (x // spacing) % 2 == 0:
                    box(d, x + 12, y + 3, spacing // 2, 3, shade(light, -.4))
                    box(d, x + 13, y + 3, spacing // 2 - 2, 1, light)
    else:
        body = {0: (247, 39, 21), 2: (227, 76, 31), 4: (63, 41, 12), 5: (238, 57, 19)}
        if stage in body:
            cx, cy, radius = body[stage]
            for y in range(-radius, radius + 1):
                span = int(math.sqrt(radius * radius - y * y))
                c = mix("#fff1ce", accent, (y + radius) / (radius * 2))
                if y < 4 or y % (4 if stage == 2 else 8):
                    box(d, cx - span, cy + y, 2 * span + 1, 1, c)
            if stage == 0:
                for x, y, w in ((239, 31, 9), (252, 44, 7), (242, 52, 5)):
                    box(d, x, y, w, 2, "#e7b7be")
        for _ in range(78):
            x, y = r.randrange(320), r.randrange(8, 112)
            if stage in (0, 4, 7) and y < 59 and r.randrange(3):
                c = mix(p[x, y][:3], light, r.choice((.24, .36, .58)))
                d.point((x, y), c)
            else:
                w = r.randint(4, 43)
                c = shade(p[x, y][:3], r.choice((.05, -.12, -.21)))
                box(d, x, y, w, r.choice((1, 1, 2)), c)
        if stage == 7:
            line(d, [(269, 15), (255, 36), (261, 36), (245, 57), (248, 45), (242, 45), (253, 26)],
                 "#9d82bb")
    return art


def skyline(d, r, y_bottom, base, light, low, high, min_w, max_w):
    x = 6
    while x < 503:
        w = min(r.randint(min_w, max_w), 506 - x)
        h = r.randint(low, high)
        y = y_bottom - h
        c = shade(base, r.uniform(-.19, .17))
        box(d, x - 1, y, w + 2, h, shade(base, -.27))
        box(d, x, y + 2, w, h - 2, c)
        box(d, x + 1, y + 1, w - 1, 1, shade(c, .24))
        box(d, x + w - 4, y + 2, 4, h - 2, shade(c, -.24))
        if w > 14 and r.randrange(3):
            box(d, x + 4, y - 4, w // 2, 4, shade(c, -.08))
            box(d, x + 6, y - 10, 1, 6, shade(c, .15))
            d.point((x + 6, y - 11), mix(c, light, .5))
        for u in range(x + 3, x + w - 4, 5):
            for v in range(y + 6, y_bottom - 4, 6):
                if r.randrange(5):
                    tone = mix(c, light, r.choice((.14, .19, .27, .43, .63)))
                    box(d, u, v, 2, r.choice((1, 2, 3)), tone)
                    d.point((u, v), shade(tone, .13))
        x += w + r.randint(4, 10)


def truss(d, x, y, w, drop, c):
    line(d, [(x, y - 1), (x + w - 1, y - 1)], shade(c, -.28), 5)
    line(d, [(x, y), (x + w - 1, y)], shade(c, .24))
    line(d, [(x, y + drop), (x + w - 1, y + drop)], shade(c, -.15), 3)
    for u in range(x, x + w - 1, 16):
        end = min(u + 16, x + w - 1)
        line(d, [(u, y + drop), ((u + end) // 2, y), (end, y + drop)], c, 2)


def far(stage, theme, r):
    _, wall, _, _, light = theme
    art = Image.new("RGBA", (512, 152))
    d = ImageDraw.Draw(art)
    c = shade(wall, -.51)
    if stage in (1, 6):
        for x in range(8, 496, 64):
            d.rounded_rectangle((x, 32, x + 57, 148), radius=21, fill=shade(c, -.43),
                                outline=shade(c, .3), width=3)
            if stage == 1:
                box(d, x + 14, 64, 29, 74, shade(c, -.65))
                box(d, x + 11, 58, 36, 3, shade(light, -.61))
                for v in (83, 92, 105, 117):
                    line(d, [(x + 10, v), (x + 47, v)], shade(c, .11))
                for _ in range(49):
                    u, v = r.randrange(9, 49), r.randrange(43, 121)
                    if v > 64 or 16 < u < 42:
                        box(d, x + u, v, r.choice((1, 1, 2)), 1, shade(c, r.uniform(-.54, -.24)))
                for n in (0, 1):
                    rail = [(x + 26 + n * 6, 86), (x + 18 + n * 22, 129)]
                    line(d, rail, shade(c, -.64), 2)
                    line(d, rail, shade(c, .14))
            else:
                glass(d, x + 8, 52, 42, 48, shade(c, .12), shade(light, -.32))
                for v in range(57, 95, 8):
                    box(d, x + 14, v, 11, 3, shade(c, -.48))
                    d.point((x + 16, v + 1), shade(light, -.39))
                    box(d, x + 33, v, 10, 4, shade(c, -.38))
                box(d, x + 26, 52, 2, 46, shade(c, .26))
        truss(d, 0, 26, 512, 8, c)
        for y in (118, 127, 134):
            line(d, [(0, y), (511, y)], shade(c, .12), 2)
    elif stage == 5:
        for n, y in enumerate((64, 77, 90)):
            pts = [(0, y)] + [(x, y - r.randint(2, 22)) for x in range(16, 512, 16)] + [(511, y)]
            d.polygon(pts + [(511, 152), (0, 152)], fill=shade(c, .3 - n * .22))
        skyline(d, r, 132, c, light, 15, 50, 9, 25)
        truss(d, 0, 93, 512, 13, shade(c, .21))
        for x in (52, 174, 310, 461):
            panel(d, r, x, 88, 9, 64, shade(c, -.07))
    else:
        skyline(d, r, 120, shade(c, .24), light, 20, 62 if stage < 4 else 69, 9, 22)
        skyline(d, r, 145, shade(c, -.23), light, 27, 78 if stage in (2, 4, 7) else 56, 14, 35)
        if stage == 0:
            for x, y, direction in ((27, 64, 1), (157, 50, 1), (363, 58, -1), (422, 77, 1)):
                end = x + 61 * direction
                beam = shade(c, -.18)
                truss(d, min(x, end), y, 62, 7, beam)
                line(d, [(x, 131), (x, y - 9), (end, y)], beam, 3)
                line(d, [(end, y + 7), (end, y + 23)], shade(c, .37))
                box(d, end - 2, y + 23, 4, 2, shade(light, -.33))
            for y in range(125, 152, 4):
                box(d, 0, y, 512, 4, shade(c, -.19))
                for _ in range(29):
                    box(d, r.randrange(495), y + r.randrange(4), r.randint(1, 15), 1, shade(c, .19))
        if stage == 3:
            for x, y in ((24, 74), (136, 52), (258, 68), (401, 49)):
                base = shade(c, -.24)
                d.polygon([(x, 144), (x + 6, y + 24), (x + 32, y + 24), (x + 38, 144)], fill=base)
                panel(d, r, x + 13, y, 9, 37, base, False)
                for v in (y + 29, y + 36, y + 43):
                    box(d, x + 6, v, 26, 2, shade(base, .22))
                for u in range(9):
                    box(d, x - u * 2, y - u * 2 - 4, 18 - u, 1, shade(c, .15 - u * .035))
                box(d, x + 15, y + 48, 6, 11, shade(light, -.46))
    box(d, 0, 145, 512, 7, shade(c, -.46))
    return art


def pipe(d, points, c, width=6):
    line(d, points, INK, width + 3)
    line(d, points, shade(c, -.18), width)
    line(d, [(x - 1, y - 1) for x, y in points], shade(c, .35), max(1, width // 3))


def vent(d, r, x, y, w, h, c):
    panel(d, r, x, y, w, h, c)
    for v in range(y + 5, y + h - 4, 3):
        box(d, x + 4, v, w - 8, 2, shade(c, -.75))
        box(d, x + 5, v + 2, w - 10, 1, shade(c, .32))


def lamp(d, x, y, w, c):
    for v in range(1, 7):
        for u in range(-v, w + v):
            if BAYER[v % 4][u % 4] >= v * 2:
                d.point((x + u, y + v + 1), (*shade(c, .12), 75))
    box(d, x - 2, y - 2, w + 4, 4, shade(c, -.61))
    box(d, x, y, w, 2, c)
    box(d, x + 2, y + 1, w - 4, 1, shade(c, .66))


def awning(d, x, y, w, c):
    for v in range(9):
        for u in range(w):
            a = c if (u + v // 3) % 15 < 8 else shade(c, .39)
            d.point((x + u, y + v), shade(a, .23 - v * .049))
    box(d, x, y + 9, w, 2, shade(c, -.75))
    for u in range(x + 2, x + w - 3, 7):
        box(d, u, y + 9, 3, 1, shade(c, .53))


def decks(d, r, wall, accent, light):
    for x, y, w, sign, paint in ((8, 91, 120, "DOCK", "#464475"), (164, 74, 117, "BAR", "#625174"),
                                 (339, 85, 161, "CARGO", "#43586d")):
        d.polygon([(x, y), (x + 19, y - 13), (x + w - 19, y - 13), (x + w - 1, y)],
                  fill=shade(paint, -.45), outline=INK)
        line(d, [(x + 3, y), (x + 20, y - 12), (x + w - 20, y - 12)], shade(paint, .42))
        corrugated(d, r, x, y, w, 139 - y, paint)
        masonry(d, r, x, 129, w, 19, shade(paint, -.1))
        panel(d, r, x + 7, y + 8, 38, 30, shade(paint, -.22))
        glass(d, x + 11, y + 12, 29, 21, shade(paint, -.28), light)
        box(d, x + 22, y + 13, 2, 19, shade(paint, .29))
        neon(d, r, x + w - 57, y + 8, 48, sign, accent if sign == "BAR" else light)
        lamp(d, x + 13, y + 3, 15, light)
    for x, y, w, c in ((109, 121, 48, "#465966"), (245, 118, 65, "#75425e"), (302, 128, 51, "#3c6975")):
        corrugated(d, r, x, y, w, 148 - y, c)
    for x in (151, 322, 493):
        pipe(d, [(x, 145), (x, 96), (x + 3, 91), (x + 15, 91)], wall, 3)
        lamp(d, x + 9, 92, 10, light)


def metro(d, r, wall, accent, light):
    for x in (5, 136, 265, 389):
        d.rounded_rectangle((x, 67, x + 116, 151), 16, shade(wall, -.69), outline=INK, width=3)
        d.arc((x + 1, 69, x + 115, 150), 180, 358, shade(wall, .22), 2)
        masonry(d, r, x + 6, 85, 103, 62, shade(wall, -.17), 13, 8)
        glass(d, x + 62, 101, 38, 41, shade(wall, -.52), light)
        vent(d, r, x + 68, 108, 25, 26, shade(wall, -.55))
        neon(d, r, x + 10, 89, 48, "LINE 02", accent)
        for n in range(5):
            u = x + 16 + n * 5
            line(d, [(u, 127), (u + 4, 116), (u + 8, 125)], ("#59958e", "#b28378", "#7d8a5f")[n % 3], 2)
        for u, h in ((x + 109, 62), (x + 112, 65)):
            box(d, u, 82, 2, h, shade(wall, -.55))
    pipe(d, [(0, 65), (511, 65)], shade(wall, -.16), 7)
    pipe(d, [(0, 74), (511, 74)], shade(wall, -.24), 3)
    for x in range(19, 512, 43):
        panel(d, r, x, 59, 5, 22, shade(wall, -.1))
        if x % 2:
            lamp(d, x + 10, 78, 24, light)
    for x in (125, 255, 380, 507):
        pipe(d, [(x - 8, 65), (x, 75), (x, 121), (x - 4, 126)], wall, 4)
        for y in (132, 136, 143):
            box(d, x - 4, y, 1, 2, shade(light, -.18))


def rooftop(d, r, wall, accent, light):
    masonry(d, r, 0, 129, 512, 19, shade(wall, -.12), 32, 10)
    for y, c in ((126, INK), (127, shade(wall, .45)), (128, shade(wall, -.34))):
        box(d, 0, y, 512, 1, c)
    for x, y, w in ((28, 99, 59), (163, 91, 49), (327, 103, 85), (466, 110, 36)):
        vent(d, r, x, y, w, 133 - y, shade(wall, -.11))
        panel(d, r, x + 4, y - 4, w - 9, 6, shade(wall, .11))
        for u in range(x + 14, x + w - 7, 16):
            d.ellipse((u - 5, y + 7, u + 6, y + 18), shade(wall, -.57), shade(wall, .24))
            line(d, [(u - 3, y + 10), (u + 4, y + 15)], shade(wall, .41))
            d.point((u, y + 12), accent)
    for x, y in ((127, 55), (281, 72), (438, 43)):
        line(d, [(x - 12, 127), (x, y + 4), (x + 12, 127)], shade(wall, -.39), 2)
        line(d, [(x, y), (x, 128)], shade(wall, .18), 2)
        for v in range(y + 12, 118, 10):
            line(d, [(x - 5, v + 3), (x + 5, v)], shade(wall, -.19))
        line(d, [(x - 12, y + 9), (x + 12, y + 9)], shade(wall, .24))
        box(d, x - 1, y - 2, 3, 2, accent)
    for x in (220, 248, 276):
        d.polygon([(x, 130), (x + 11, 115), (x + 29, 115), (x + 29, 130)], shade(wall, -.54), INK)
        line(d, [(x + 2, 129), (x + 12, 116), (x + 27, 116)], shade(light, -.33))
    neon(d, r, 344, 132, 56, "APRON 03", light)


def foundry(d, r, wall, accent, light):
    for x in (0, 128, 256, 384):
        truss(d, x, 70, 128, 17, shade(wall, -.1))
    for x in (12, 142, 272, 405, 501):
        panel(d, r, x, 67, 10, 81, shade(wall, -.14))
    for x, y in ((32, 101), (169, 110), (297, 95), (428, 106)):
        for u in (x + 5, x + 61):
            for v in range(y - 23, y + 4, 4):
                d.ellipse((u, v, u + 4, v + 5), shade(wall, .33), INK)
                d.point((u + 1, v + 1), shade(wall, .57))
        d.polygon([(x, y + 3), (x + 70, y + 3), (x + 62, y + 31), (x + 8, y + 31)],
                  shade(wall, -.33), INK)
        d.ellipse((x, y - 1, x + 70, y + 12), shade(accent, -.45), INK)
        d.ellipse((x + 3, y + 1, x + 67, y + 8), accent, shade(light, .28))
        for _ in range(19):
            u, v = x + r.randrange(9, 60), y + r.randrange(-10, 7)
            box(d, u, v, r.choice((1, 1, 2)), 1, r.choice((accent, light, shade(accent, -.3))))
        for u in range(x + 11, x + 66, 10):
            line(d, [(u, y + 11), (u - (u - x - 32) // 7, y + 29)], shade(wall, .34), 2)
        stripe(d, x + 10, y + 18, 51, 4, shade(accent, -.4))
    for y in (135, 144):
        box(d, 0, y, 512, 3, shade(wall, -.47))
        box(d, 0, y, 512, 1, shade(accent, -.4))
    neon(d, r, 190, 86, 47, "HOT", accent)


def bazaar(d, r, wall, accent, light):
    shops = ((3, 67, 112, "RAMEN", "#674264", accent), (124, 57, 123, "ARCADE", "#404479", light),
             (254, 64, 120, "CYBER MED", "#495b71", light), (383, 59, 125, "MARKET", "#6e426b", accent))
    for x, y, w, name, paint, glow in shops:
        masonry(d, r, x, y, w, 147 - y, paint, 18, 7)
        panel(d, r, x - 1, y - 3, w + 2, 6, shade(paint, .03))
        for u in range(x + 9, x + w - 11, 23):
            glass(d, u, y + 9, 17, 19, shade(paint, -.49), glow)
            box(d, u + 8, y + 10, 1, 16, shade(paint, .27))
        vent(d, r, x + w - 28, y + 25, 22, 12, shade(paint, -.1))
        neon(d, r, x + 12, y + 31, w - 46, name, glow)
        awning(d, x + 1, y + 49, w - 2, shade(glow, -.43))
        for u in range(x + 8, x + w - 38, 31):
            glass(d, u, y + 61, 29, 146 - y - 61, shade(paint, -.34), glow)
            line(d, [(u + 3, 140), (u + 24, 140)], shade(glow, -.23))
            for a in range(u + 5, u + 25, 5):
                box(d, a, 136 - r.randrange(4), 3, 4, shade(glow, -.37))
        for u in (x + 12, x + w - 16):
            line(d, [(u, y + 58), (u, y + 65)], INK)
            d.ellipse((u - 5, y + 63, u + 5, y + 74), shade(accent, -.3), INK)
            d.ellipse((u - 3, y + 64, u + 2, y + 72), shade(accent, .25))
            box(d, u - 2, y + 74, 4, 1, shade("#ffc574", -.24))


def freight(d, r, wall, accent, light):
    for x, y, w, paint, tag in ((7, 91, 104, "#5a617c", "R-06"), (129, 104, 104, "#775451", "KESTREL"),
                                 (250, 92, 126, "#416472", "HIGHLINE"), (403, 101, 102, "#636778", "BX-9")):
        corrugated(d, r, x, y, w, 139 - y, paint)
        panel(d, r, x - 1, y - 3, w + 2, 7, shade(paint, -.1))
        panel(d, r, x, 131, w, 10, shade(paint, -.19))
        for u in (x + 3, x + w - 8):
            panel(d, r, u, y + 2, 5, 42 + 91 - y, shade(paint, .04))
            for v in range(y + 7, 130, 8):
                d.point((u + 2, v), shade(paint, .53))
        neon(d, r, x + 12, y + 8, 56, tag, shade(light, -.18))
        stripe(d, x + w - 29, 125, 22, 4, shade(accent, -.25))
    for y in (128, 140):
        box(d, 0, y, 512, 3, shade(wall, -.49))
        box(d, 0, y, 512, 1, shade(wall, .34))
    for x in range(3, 512, 20):
        panel(d, r, x, 125, 3, 23, shade(wall, -.3))


def laboratory(d, r, wall, accent, light):
    for x in (1, 128, 257, 386):
        for u in (x, x + 91):
            panel(d, r, u, 75, 30, 72, shade(wall, -.02))
            for v in range(84, 133, 9):
                box(d, u + 4, v, 20, 2, shade(wall, -.56))
                box(d, u + 6, v + 1, 7, 1, shade(light, -.27))
            stripe(d, u + 3, 136, 24, 5, shade(accent, -.28))
        for u in (x + 35, x + 63):
            d.rounded_rectangle((u, 83, u + 23, 142), radius=9, fill=shade(wall, -.23), outline=INK, width=2)
            d.rounded_rectangle((u + 2, 90, u + 21, 134), radius=5, fill=shade("#4ca776", -.48),
                                outline=shade(accent, -.24), width=2)
            d.ellipse((u + 7, 100, u + 16, 111), "#649e70", "#264a49")
            d.polygon([(u + 8, 109), (u + 15, 110), (u + 17, 117), (u + 14, 129), (u + 9, 125),
                       (u + 6, 115)], "#54876c", "#244e47")
            line(d, [(u + 5, 97), (u + 5, 126)], shade(accent, .35))
            for _ in range(11):
                d.point((u + r.randrange(6, 19), r.randrange(95, 130)), shade(accent, r.uniform(-.4, .22)))
            box(d, u + 6, 136, 12, 3, shade(wall, .27))
        glass(d, x + 104, 111, 14, 17, shade(light, -.65), light)
        for v in range(115, 124, 3):
            box(d, x + 108, v, r.randrange(3, 8), 1, light)
    for y in (61, 72):
        pipe(d, [(0, y), (511, y)], shade(wall, -.22), 5)
        for x in range(8, 512, 32):
            panel(d, r, x, y - 4, 6, 9, shade(wall, .13))


def penthouse(d, r, wall, accent, light):
    for x in range(3, 512, 64):
        for y in (27, 38, 112, 142):
            box(d, x, y, 58, 2, shade(wall, -.45))
            box(d, x, y, 58, 1, shade(wall, .15))
        for _ in range(39):
            u, v = x + r.randrange(3, 52), r.randrange(39, 140)
            color = (*shade(wall, r.uniform(.1, .45)), r.randrange(42, 97))
            line(d, [(u, v), (u + 3, v - 7)], color)
        for u in (x + 2, x + 13, x + 52):
            box(d, u, 42, 1, 67, (*shade(wall, .35), 65))
        panel(d, r, x + 56, 24, 7, 124, shade(wall, -.21))
        box(d, x + 57, 28, 1, 118, shade(light, -.29))
        if x % 128 == 3:
            for u in range(x, x + 16):
                edge = 76 + (u - x) ** 2 // 8
                box(d, u, 31, 1, edge, shade("#80425f", .12 - (u - x) % 4 * .13))
                if u % 3 == 0:
                    box(d, u, 100, 1, 2, light)
        else:
            panel(d, r, x + 17, 106, 27, 28, shade(light, -.42))
            glass(d, x + 21, 110, 19, 20, shade(accent, -.56), accent)
            d.polygon([(x + 24, 126), (x + 28, 119), (x + 32, 122), (x + 37, 116), (x + 37, 126)],
                      shade(light, -.27))
    masonry(d, r, 0, 139, 512, 9, shade(wall, -.43), 25, 6)
    box(d, 0, 138, 512, 1, shade(light, -.18))


def near(stage, theme, r):
    _, wall, _, accent, light = theme
    art = Image.new("RGBA", (512, 152))
    d = ImageDraw.Draw(art)
    (decks, metro, rooftop, foundry, bazaar, freight, laboratory, penthouse)[stage](d, r, wall, accent, light)
    box(d, 0, 148, 512, 4, shade(wall, -.58))
    box(d, 0, 148, 512, 1, shade(wall, .27))
    return art


def puddle(d, r, x, y, w, h, pavement, glow):
    d.polygon([(x, y + h // 2), (x + w // 7, y + 1), (x + w // 2, y),
               (x + w - 1, y + h // 3), (x + w * 4 // 5, y + h - 1),
               (x + w // 3, y + h - 2)], shade(pavement, -.41))
    for v in range(2, h - 1):
        u = x + r.randrange(w // 6, w // 3)
        for a in range(u, x + w * 3 // 4):
            if BAYER[v % 4][a % 4] > r.choice((4, 7, 14)):
                d.point((a, y + v), mix(pavement, glow, (h - v) / h * .48))
        if v % 2 == 0:
            box(d, u + r.randrange(4), y + v, r.randrange(3, w // 5), 1, mix(pavement, glow, .58))


def street(stage, theme, r):
    _, wall, base, accent, light = theme
    art = Image.new("RGBA", (512, 76))
    d = ImageDraw.Draw(art)
    for y in range(76):
        position = (y - 41) / 170
        c = shade(base, position - (.09 if stage in (0, 3, 4) else 0))
        box(d, 0, y, 512, 1, c)
        speck = shade(c, .09)
        for x in range(y % 4, 512, 4):
            d.point((x, y), speck)
        for _ in range(49):
            x = r.randrange(510)
            box(d, x, y, r.choice((1, 1, 2, 3)), 1, shade(c, r.choice((-.19, -.1, -.06, .05, .09))))
    box(d, 0, 0, 512, 4, shade(wall, -.57))
    box(d, 0, 0, 512, 1, shade(wall, .13))
    box(d, 0, 2, 512, 1, shade(wall, -.03))
    for x in range(0, 512, 16):
        box(d, x, 1, 1, 3, shade(wall, -.43))
    if stage == 0:
        masonry(d, r, 0, 54, 512, 22, "#615266", 44, 7)
        box(d, 0, 53, 512, 1, shade(base, .18))
        for x in range(9, 512, 18):
            d.point((x, 54), shade(wall, -.45))
        for y in (56, 63, 70):
            for x in range(6, 495, 11):
                start = x + r.randrange(6)
                box(d, start, y + r.randrange(3), r.randrange(3, 13), 1, shade("#615266", r.uniform(-.32, .14)))
        for x, y, w, h, c in ((16, 8, 67, 8, light), (183, 17, 78, 10, accent),
                              (277, 42, 62, 9, accent), (379, 9, 118, 15, light)):
            puddle(d, r, x, y, w, h, base, c)
    elif stage == 1:
        stripe(d, 0, 4, 512, 4, shade(accent, -.31))
        for y in (8, 27, 52, 70):
            box(d, 0, y, 512, 1, shade(base, -.38))
            box(d, 0, y + 1, 512, 1, shade(base, .16))
        for x in range(0, 512, 64):
            line(d, [(x, 10), (x + 12, 75)], shade(base, -.37))
            panel(d, r, x + 14, 63, 28, 8, shade(base, -.29), False)
            for u in range(x + 17, x + 38, 3):
                box(d, u, 65, 1, 4, shade(base, -.75))
        for x, y, w in ((12, 11, 73), (121, 39, 88), (285, 12, 102), (385, 31, 109)):
            puddle(d, r, x, y, w, 10, base, light)
    elif stage == 2:
        for y in (13, 46, 69):
            box(d, 0, y, 512, 1, shade(base, -.42))
            for x in range(0, 512, 64):
                line(d, [(x + 10, y), (x, min(y + 23, 75))], shade(base, -.28))
        for x in (112, 370):
            tone = shade(light, -.12)
            d.ellipse((x - 51, 16, x + 51, 62), outline=shade(tone, -.5), width=3)
            d.ellipse((x - 51, 15, x + 51, 60), outline=tone, width=2)
            for u in (x - 15, x + 10):
                box(d, u, 25, 5, 25, tone)
            box(d, x - 15, 35, 30, 4, tone)
            chips(d, r, x - 13, 35, 26, 4, tone, 10)
        for x in (9, 194, 265, 458):
            stripe(d, x, 63, 44, 5, shade(accent, -.35))
    elif stage in (3, 5):
        for x in range(0, 512, 64):
            box(d, x, 6, 1, 68, shade(base, -.56))
            for y in (10, 39, 61):
                for u in (x + 3, x + 60):
                    box(d, u, y, 2, 2, shade(base, -.53))
                    d.point((u, y), shade(base, .53))
            if stage == 3:
                for y in range(14, 59, 8):
                    for u in range(x + 5, x + 60, 8):
                        offset = 2 if (u // 8) % 2 else 0
                        line(d, [(u, y + offset), (u + 2, y + offset - 1)], shade(base, .21))
                        d.point((u + 1, y + offset + 1), shade(base, -.4))
            else:
                for u in (x + 9, x + 51):
                    for y in (17, 48):
                        d.ellipse((u - 3, y, u + 3, y + 4), shade(base, -.38), shade(base, .42))
        if stage == 3:
            stripe(d, 0, 4, 512, 5, shade(accent, -.29))
            box(d, 0, 61, 512, 15, shade(accent, -.59))
            for x in range(0, 512, 4):
                box(d, x, 61, 2, 15, shade(base, -.71))
            for y in (61, 68, 74):
                box(d, 0, y, 512, 2, shade(base, .07))
        else:
            for y in (48, 65, 72):
                box(d, 0, y, 512, 1, shade(base, -.52))
                box(d, 0, y + 1, 512, 1, shade(base, .25))
            for x in range(11, 512, 53):
                stripe(d, x, 68, 24, 4, shade(accent, -.35))
    elif stage == 4:
        for y, h in ((5, 5), (10, 6), (16, 7), (23, 8), (31, 10), (41, 12), (53, 13), (66, 10)):
            tw = 16 if y < 31 else 32
            masonry(d, r, 0, y, 512, h, shade(base, (y - 45) / 170 - .08), tw, h)
        for x, y, w, h, c in ((18, 18, 99, 11, accent), (144, 37, 86, 11, light), (269, 12, 115, 16, light),
                              (308, 53, 67, 11, accent), (393, 28, 116, 17, accent)):
            puddle(d, r, x, y, w, h, base, c)
    else:
        for band, y in enumerate((5, 20, 40, 61)):
            x_offset = band % 2 * 32
            for x in range(-x_offset, 512, 64):
                xx, ww = max(0, x), min(512, x + 64) - max(0, x)
                tile = shade(base, r.uniform(-.16, .08) * (1.2 if stage == 6 else 1))
                panel(d, r, xx, y, ww, (20, 40, 61, 76)[band] - y, tile, stage == 6)
                if stage == 7:
                    for _ in range(3):
                        u, v = xx + r.randrange(2, ww - 10), y + r.randrange(3, 10)
                        line(d, [(u, v), (u + 3, v + 2), (u + 9, v + 2)], shade(tile, .24))
        if stage == 6:
            for y in (19, 55):
                box(d, 0, y, 512, 3, shade(base, -.64))
                for x in range(4, 512, 16):
                    box(d, x, y + 1, 10, 1, shade(light, -.29))
            for x in (105, 367):
                stripe(d, x, 5, 44, 5, shade(accent, -.29))
        else:
            runner = "#74304d"
            box(d, 0, 30, 512, 29, shade(runner, -.45))
            box(d, 0, 32, 512, 25, runner)
            chips(d, r, 0, 33, 512, 23, runner, 10)
            for y in (32, 35, 54, 56):
                box(d, 0, y, 512, 1, shade(light, -.29 if y % 2 else -.44))
            for x in range(16, 512, 24):
                d.polygon([(x - 6, 45), (x, 39), (x + 6, 45), (x, 51)], outline=shade(accent, -.18))
                d.point((x, 45), shade(light, -.28))
            for x in range(5, 512, 64):
                for y in (10, 64):
                    line(d, [(x, y + 5), (x + 17, y + 2), (x + 22, y + 2)], shade(light, -.38))
    return art


def generate_layers():
    for stage, theme in enumerate(THEMES):
        directory = OUT / f"stage{stage}"
        directory.mkdir(parents=True, exist_ok=True)
        for i, layer in enumerate((sky, far, near, street)):
            layer(stage, theme, random.Random(8264 + stage * 43 + i)).save(directory / f"{layer.__name__}.png")


DOORS = {
    "door_industrial": (36, 48, "#596b80", "#ffb86d"),
    "door_shop": (36, 48, "#614776", "#62f6e2"),
    "door_train": (42, 48, "#667785", "#ffc680"),
    "door_lab": (40, 48, "#819e9d", "#82ff9e"),
    "door_elevator": (40, 50, "#937059", "#ffe2a3"),
}


def hatch(d, r, phase, grate):
    c = "#766d76" if grate else "#626c85"
    if grate:
        d.polygon([(3, 9), (32, 9), (35, 19), (31, 21), (3, 21), (0, 18)], fill=INK)
        d.polygon([(5, 10), (30, 10), (33, 19), (2, 19)], fill=shade(c, -.22))
        line(d, [(3, 18), (5, 10), (30, 10), (32, 17)], shade(c, .58))
        d.polygon([(7, 11), (28, 11), (30, 17), (5, 17)], fill="#110f21")
    else:
        d.ellipse((0, 9, 35, 21), fill=INK)
        d.ellipse((1, 9, 34, 19), fill=shade(c, -.13), outline=shade(c, .42))
        d.ellipse((4, 11, 31, 18), fill="#110f21", outline=shade(c, -.55))
    line(d, [(7, 17), (27, 17)], shade(c, -.54))
    lift = (0, 8, 11, 4)[phase]
    left = (4, 3, 17, 5)[phase]
    right = (31, 29, 35, 31)[phase]
    top, bottom = 10 - lift + (3 if phase == 2 else 0), 17 - lift + (3 if phase == 2 else 0)
    if phase:
        for n in range(13):
            x, y = r.randrange(5, 31), r.randrange(12)
            if (x + y) % 3 == 0 or phase == 1:
                a = 70 + y * 9
                box(d, x, y, r.choice((1, 1, 2)), 1, (235, 173, 122, a) if grate else (170, 216, 231, a))
    if phase == 2 and not grate:
        d.ellipse((21, 1, 34, 15), fill=shade(c, -.45), outline=INK)
        d.polygon([(22, 4), (26, 1), (31, 3), (33, 10), (30, 13), (25, 11)], fill=c)
        line(d, [(22, 4), (26, 1), (31, 3), (33, 10)], shade(c, .53))
        for y in range(5, 11, 2):
            line(d, [(25, y), (30, y + 2)], shade(c, -.31))
    elif grate:
        panel(d, r, left, top, right - left + 1, bottom - top + 1, c, False)
        for x in range(left + 3, right - 1, 3):
            box(d, x, top + 2, 2, bottom - top - 3, shade(c, -.78))
            d.point((x + 1, top + 2), shade(c, .43))
    else:
        d.ellipse((left, top, right, bottom + 2), fill=shade(c, -.6), outline=INK)
        d.ellipse((left, top, right, bottom), fill=c, outline=shade(c, .4))
        for y in range(top + 2, bottom - 1):
            for x in range(left + 3, right - 2):
                if (x + y * 2) % 4 == 0:
                    d.point((x, y), shade(c, -.36))
        box(d, (left + right) // 2 - 2, top + 3, 5, 2, shade(c, -.65))


def spawn_window(d, r, phase):
    c, light = "#776b8a", "#a4f5f3"
    panel(d, r, 2, 1, 30, 37, shade(c, -.1))
    if phase < 2:
        glass(d, 5, 5, 24, 28, "#4d6d88", light)
        box(d, 16, 6, 2, 26, shade(c, -.17))
        box(d, 6, 19, 22, 2, shade(c, -.19))
        if phase:
            for pts in ([(26, 7), (16, 17), (10, 15), (5, 9)], [(9, 32), (16, 17), (24, 21), (28, 31)],
                        [(16, 17), (18, 12), (15, 6)], [(16, 17), (19, 27), (16, 32)]):
                line(d, pts, light)
            line(d, [(13, 17), (19, 17)], "#fff9db")
            line(d, [(16, 14), (16, 20)], "#fff9db")
    else:
        box(d, 5, 5, 24, 28, "#150f24")
        box(d, 7, 17, 20, 12, "#221830")
        for pts in ([(6, 6), (18, 6), (11, 12), (11, 9), (6, 12)],
                    [(28, 5), (28, 18), (24, 12), (23, 14), (21, 6)],
                    [(6, 22), (9, 26), (13, 25), (16, 32), (6, 32)],
                    [(21, 32), (25, 27), (28, 24), (28, 32)]):
            d.polygon(pts, shade("#5593a6", -.24))
            line(d, pts[1:-1], shade(light, .3))
        if phase == 2:
            for x, y, s in ((2, 14, 2), (14, 17, 3), (21, 20, 2), (30, 14, 2), (4, 26, 2), (29, 31, 3),
                            (12, 23, 2), (8, 37, 2), (26, 37, 2), (21, 13, 2), (19, 24, 3)):
                d.polygon([(x, y + s), (x + s, y), (min(33, x + s + 1), y + 2)], light)
    panel(d, r, 0, 34, 34, 5, shade(c, .21), False)


def door(d, r, variant, phase):
    w, h, c, light = DOORS[variant]
    panel(d, r, 0, 0, w, h, shade(c, -.29), False)
    box(d, 2, 5, w - 4, h - 8, shade(c, -.55))
    for y in range(8, h - 3):
        box(d, 5, y, w - 10, 1, mix(INK, c, ((y - 8) / (h - 10)) ** 3 * .43))
    for x in range(6, w - 6, 4):
        line(d, [(w // 2 + (x - w // 2) // 3, h - 15), (x, h - 4)], shade(c, -.42))
    box(d, 6, h - 15, w - 12, 1, shade(c, -.43))
    box(d, 5, h - 4, w - 10, 1, shade(light, -.48))
    opening = (0, 5, 12, 3)[phase]
    if variant == "door_train":
        opening = (0, 10, 29, 6)[phase]
        corrugated(d, r, 4 + opening, 7, w - 8 - opening, h - 12, c)
        if opening < 22:
            box(d, 9 + opening, h - 17, 6, 2, shade(light, -.29))
    else:
        half = (w - 8) // 2 - opening
        paint = {
            "door_industrial": ("#65798b", "#46566b"),
            "door_shop": ("#5d4b75", "#352c54"),
            "door_lab": ("#9bb9b8", "#567783"),
            "door_elevator": ("#af8970", "#72534e"),
        }[variant]
        for side in (0, 1):
            x = 4 if side == 0 else w - half - 4
            panel(d, r, x, 7, half, h - 12, paint[side], False)
            if half > 7:
                edge_light = shade(light, -.37)
                if variant == "door_shop":
                    glass(d, x + 2, 10, half - 4, h - 29, shade(light, -.66), light)
                    line(d, [(x + 2, h - 12), (x + half - 3, h - 12)], edge_light)
                elif variant == "door_lab":
                    stripe(d, x + 2, h - 14, half - 4, 4, shade(light, -.32))
                    line(d, [(x + 2, 13), (x + half - 3, 13)], edge_light)
                    box(d, x + half // 2 - 1, 17, 2, 10, shade(c, -.44))
                elif variant == "door_elevator":
                    for u in range(x + 2, x + half - 2, 3):
                        box(d, u, 9, 1, h - 17, shade(c, .24 if u % 2 else .43))
                    line(d, [(x + 2, h - 13), (x + half - 3, h - 13)], edge_light)
                else:
                    vent(d, r, x + 2, h - 19, half - 4, 10, shade(c, -.36))
                    box(d, x + half // 2, 15, 2, 7, edge_light)
    for x in (1, w - 3):
        box(d, x, 3, 2, h - 6, shade(c, -.11))
        box(d, x, 5, 1, h - 9, shade(c, .34))
        for y in (8, 20, h - 12):
            d.point((x, y), shade(light, -.27))
    panel(d, r, 2, h - 4, w - 4, 4, shade(c, -.12), False)
    if variant == "door_elevator":
        box(d, w // 2 - 5, 1, 10, 6, "#46283d")
        line(d, [(w // 2 - 2, 4), (w // 2, 2), (w // 2 + 2, 4)], light)
    else:
        status = "#ff6f73" if variant == "door_lab" and phase in (0, 3) else light
        box(d, w // 2 - 6, 2, 12, 4, shade(status, -.71))
        box(d, w // 2 - 4, 3, 8, 2, status)
        box(d, w // 2 - 2, 3, 4, 1, shade(status, .51))


def generate_spawns():
    sizes = {"manhole": (36, 22), "grate": (36, 22), "window": (34, 40)}
    sizes.update({name: values[:2] for name, values in DOORS.items()})
    atlas = Image.new("RGBA", (4 * max(w for w, _ in sizes.values()), sum(h for _, h in sizes.values())))
    manifest = {}
    y = 0
    for i, (name, (w, h)) in enumerate(sizes.items()):
        manifest[name] = []
        for phase in range(4):
            frame = Image.new("RGBA", (w, h))
            d, r = ImageDraw.Draw(frame), random.Random(4913 + i)
            if name in ("manhole", "grate"):
                hatch(d, r, phase, name == "grate")
            elif name == "window":
                spawn_window(d, r, phase)
            else:
                door(d, r, name, phase)
            x = phase * w
            atlas.paste(frame, (x, y))
            manifest[name].append([x, y, w, h, w // 2, 15 if h == 22 else h - 1])
        y += h
    atlas.save(OUT / "spawns.png")
    (OUT / "spawns.json").write_text(json.dumps(manifest, separators=(",", ": ")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    generate_layers()
    generate_spawns()
