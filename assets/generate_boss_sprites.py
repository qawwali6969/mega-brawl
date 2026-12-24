import json
from pathlib import Path

from PIL import Image, ImageColor, ImageDraw


ROOT = Path(__file__).resolve().parent / "sprites"
INK = "#100e26"
FRAMES = ("walk1", "walk2", "walk3", "walk4", "windup", "attack", "follow", "hurt", "down")
BOSSES = {
    "slag_titan": (16, ("#452533", "#8d403b", "#c56b48", "#f6a875"), ("#b93336", "#ff691f", "#ffef83")),
    "kage_viper": (9, ("#292040", "#49356c", "#8060ad", "#b79bd9"), ("#702292", "#ce5af3", "#edffd6")),
    "rail_crusher": (15, ("#233247", "#3b6279", "#6797a4", "#a7c7bf"), ("#884137", "#e48948", "#ffe5a3")),
    "dr_volt": (11, ("#183e40", "#47736c", "#87ada1", "#d6e7ba"), ("#33665a", "#6ed576", "#e5ff9a")),
    "lord_kronos": (13, ("#4f1a39", "#952c4b", "#d25360", "#fe9480"), ("#93602c", "#f6bf5b", "#fff5b0")),
}
LEGACY = {
    "boss_dock_king": ("charge", "slam"),
    "boss_iron_warden": ("charge", "slam"),
    "boss_queen_vex": ("dash", "dive"),
}
MOTION = (
    (-5, 5, 0, 0, 1, 10, 48), (-2, 2, 0, 5, -1, 9, 45),
    (5, -5, 0, 0, 1, 15, 48), (2, -2, 5, 0, -1, 17, 45),
    (-5, 6, 0, 0, 2, -13, 23), (-6, 9, 0, 0, 0, 34, 30),
    (-4, 9, 0, 0, 3, 24, 51), (-4, 4, 0, 0, 6, 9, 48),
)


def sprite(name, frame):
    width, (shade, base, light, rim), (dim, glow, hot) = BOSSES[name]
    phase = min(frame, 7)
    back, front, back_lift, front_lift, bob, reach, fist_y = MOTION[phase]
    lean = (0, 0, 0, 0, -5, 7, 4, -6)[phase]
    im = Image.new("RGBA", (112, 88))
    d = ImageDraw.Draw(im)

    def poly(points, fill, outline=None):
        d.polygon([(x + 45, y) for x, y in points], fill, outline=outline)

    def line(points, fill, size=1):
        d.line([(x + 45, y) for x, y in points], fill, width=size)

    def box(x, y, w, h, fill, outline=None):
        d.rectangle((x + 45, y, x + 44 + w, y + h - 1), fill, outline=outline)

    def torso(points, fill, outline=None):
        poly([(x + lean, y + bob) for x, y in points], fill, outline)

    def glow_cell(x, y):
        box(x - 4, y - 4, 9, 9, dim, INK)
        box(x - 2, y - 3, 5, 7, glow)
        box(x, y - 2, 2, 4, hot)

    if name == "lord_kronos":
        tail = -26 - (8 if phase in (4, 5, 6) else phase % 3)
        poly([(lean - 7, 22 + bob), (lean - 14, 41), (tail - 4, 76),
              (tail + 4, 73), (tail + 10, 81), (-5, 76), (3, 43)], dim, INK)
        poly([(lean - 8, 28), (tail + 4, 70), (tail + 10, 75), (-7, 62)], shade)
        line([(tail - 2, 74), (tail + 4, 72), (tail + 10, 80), (-5, 76)], glow)
    if name == "kage_viper":
        y = 24 + bob
        poly([(lean + 4, y), (-10, y - 2), (-23, 14 + phase % 4), (-38, 17 + phase % 4),
              (-29, 22 + phase % 4), (-19, 24), (-7, y + 5)], dim, INK)
        line([(-35, 18 + phase % 4), (-24, 17 + phase % 4), (-12, y + 2)], glow)
    if name == "dr_volt":
        box(-22 + lean, 15 + bob, 13, 34, shade, INK)
        box(-19 + lean, 7 + bob, 4, 26, light, INK)
        for y in range(7, 23, 4):
            box(-23 + lean, y + bob, 12, 3, glow if y % 3 else hot, INK)
        line([(-15 + lean, 21 + bob), (-10 + lean, 34), (-4 + lean, 41)], glow, 2)

    for side, stride, lift, color in ((-1, back, back_lift, shade), (1, front, front_lift, base)):
        hip = side * (width // 2) + lean
        foot = side * 7 + stride
        knee = (hip + foot) // 2 + (3 if side > 0 else -2)
        y = 84 - lift
        poly([(hip - 6, 50 + bob), (hip + 6, 49 + bob), (knee + 6, 66),
              (foot + 5, y - 9), (foot + 10, y - 4), (foot + 10, y),
              (foot - 8, y), (foot - 9, y - 4), (knee - 6, 67)], color, INK)
        poly([(knee - 4, 66), (knee + 5, 65), (foot + 4, y - 9), (foot - 5, y - 6)], base if side < 0 else light, INK)
        line([(knee + 3, 67), (foot + 3, y - 10)], light if side < 0 else rim)
        box(foot + 1, y - 4, 8, 2, dim if side < 0 else glow)

    torso([(-width, 25), (-width - 3, 35), (-width + 3, 48), (-8, 57),
           (10, 57), (width + 4, 39), (width, 26), (8, 20), (-9, 21)], base, INK)
    torso([(-width + 1, 28), (-9, 24), (7, 23), (width, 28), (width - 5, 34),
           (4, 38), (-6, 38), (-width + 2, 34)], light, INK)
    torso([(-width + 3, 34), (-7, 40), (-4, 53), (-10, 51)], shade)
    torso([(-9, 50), (12, 48), (10, 54), (-9, 55)], shade, INK)
    torso([(-2, 51), (4, 50), (5, 54), (-2, 55)], glow, INK)
    if name == "slag_titan":
        glow_cell(lean + 2, 36 + bob)
        for x in (-9, 10):
            line([(x+lean, 28+bob), (x+3+lean, 33+bob), (x+lean, 38+bob)], glow)
    elif name == "rail_crusher":
        for y in range(35, 47, 4):
            box(lean - 8, y + bob, 18, 3, shade, INK)
            box(lean - 5, y + bob + 1, 11, 1, base)
    elif name == "dr_volt":
        torso([(-11, 26), (-2, 38), (3, 47), (9, 27), (14, 52),
               (16, 64), (3, 60), (1, 52), (-8, 65), (-15, 62)], light, INK)
        torso([(-9, 48), (-4, 49), (-3, 53), (-10, 52)], base, INK)
        box(lean + 6, 39 + bob, 5, 4, glow, INK)
    else:
        torso([(-9, 28), (-4, 34), (2, 36), (9, 30), (5, 39), (0, 43), (-7, 37)], glow, INK)

    head = 9 if name in ("kage_viper", "dr_volt") else 6
    torso([(-8, head+4), (-5, head), (5, head), (11, head+5), (13, head+12),
           (9, head+18), (1, head+20), (-7, head+16)], base, INK)
    torso([(-7, head+5), (-4, head+1), (5, head+1), (11, head+6), (4, head+4)], rim)
    torso([(-3, head+7), (10, head+6), (13, head+10), (7, head+13), (-3, head+12)], INK)
    box(lean + 3, head + 8 + bob, 8, 2, glow)
    box(lean + 8, head + 8 + bob, 3, 1, hot)
    torso([(-5, head+13), (0, head+15), (8, head+14), (7, head+17), (2, head+19), (-3, head+17)], shade)
    if name == "lord_kronos":
        torso([(-9, 13), (-11, 3), (-5, 6), (0, 2), (5, 7), (11, 3),
               (12, 10), (7, 13), (1, 10)], glow, INK)
        box(lean, 6 + bob, 2, 3, hot)
    if name == "kage_viper":
        torso([(-7, head+15), (8, head+15), (10, head+19), (-5, head+21)], dim, INK)

    for side, x, y in ((-1, -width - 6 - (phase == 5) * 5, 46 - (phase % 3)),
                       (1, reach, fist_y + bob)):
        sx, sy = lean + side * width, 28 + bob
        ex, ey = (sx + x) // 2, (sy + y) // 2 + 4
        heft = 8 if name in ("slag_titan", "rail_crusher") else 5
        poly([(sx-5, sy-3), (sx+5, sy-2), (ex+5, ey-4), (x+heft, y-5),
              (x+heft, y+5), (x-heft+2, y+8), (ex-4, ey+4), (sx-6, sy+5)], shade if side < 0 else base, INK)
        poly([(sx-heft, sy-4), (sx-3, sy-9), (sx+heft, sy-6), (sx+heft+2, sy+1),
              (sx+3, sy+7), (sx-heft, sy+3)], light if side > 0 else base, INK)
        line([(sx-heft+2, sy-4), (sx-3, sy-7), (sx+heft-1, sy-5)], rim)
        if name == "rail_crusher":
            box(sx-heft-1, sy-10, heft*2+5, 9, shade, INK)
            line([(sx-heft, sy-8), (sx+heft+1, sy-8)], rim)
            for a in range(-heft+2, heft+1, 4):
                box(sx+a, sy-6, 2, 4, glow if side > 0 else dim)
        elif name == "lord_kronos":
            poly([(sx-8, sy-2), (sx-6, sy-9), (sx, sy-14), (sx+1, sy-9),
                  (sx+8, sy-5), (sx+4, sy+1)], dim, INK)
            line([(sx-5, sy-8), (sx, sy-12), (sx+1, sy-8), (sx+5, sy-5)], glow)
        elif name == "slag_titan":
            line([(sx-6, sy), (sx-2, sy-3), (sx+1, sy), (sx+3, sy-4), (sx+7, sy-3)], dim)
        poly([(x-heft, y-3), (x-2, y-7), (x+heft, y-5), (x+heft+1, y+3),
              (x+3, y+7), (x-heft, y+4)], base if side < 0 else light, INK)
        for a in range(-heft+3, heft, 3):
            box(x+a, y-4, 1, 4, glow if side > 0 else dim)
        if name in ("slag_titan", "dr_volt") and side > 0:
            glow_cell(x, y+1)
            if phase in (4, 5, 6):
                line([(x+4, y-4), (x+10, y-12), (x+11, y-7), (x+17, y-11)], glow, 2)
                line([(x+7, y+4), (x+14, y+5), (x+11, y+8), (x+18, y+12)], hot)
        if name == "kage_viper" or (name == "lord_kronos" and side > 0):
            length = 29 if name == "lord_kronos" else 18
            dx, dy = ((length, -10) if phase == 5 and side > 0 else
                      (length // 2, 14) if phase == 6 and side > 0 else (side * 9, -length))
            poly([(x-3, y+1), (x+dx-3, y+dy+5), (x+dx, y+dy), (x+5, y-3)], glow, INK)
            line([(x+1, y-1), (x+dx, y+dy+2)], hot)
    pixels = im.load()
    step = {base: light, light: rim, shade: base}
    step = {ImageColor.getrgb(c): ImageColor.getrgb(v) for c, v in step.items()}
    for y in range(8, 84):
        for x in range(10, 101):
            rgb = pixels[x, y][:3]
            if rgb not in step:
                continue
            if x % 2 == y % 2 and (x * 7 + y * 11) % 23 < 5 and pixels[x-1, y][:3] == rgb:
                pixels[x, y] = (*step[rgb], 255)
            elif (x + 2 * y) % 17 < 3 and pixels[x, y-1][:3] != rgb and pixels[x+1, y][:3] == rgb:
                pixels[x, y] = (*step[rgb], 255)
    if frame == 8:
        resting = im.crop(im.getbbox()).transpose(Image.Transpose.ROTATE_270)
        im = Image.new("RGBA", im.size)
        im.paste(resting, (45 - resting.width // 2, 85 - resting.height))
    return im


def animate_legacy(file, frames, motion, impact):
    png = ROOT / (file + ".png")
    source = Image.open(png).convert("RGBA")
    frames = {name: rect for name, rect in frames.items() if name not in FRAMES[:-2]}
    width = max(x + w for x, _, w, _, _ in frames.values()) + 4
    sheet = Image.new("RGBA", (width + 88 * 7, 88))
    sheet.paste(source.crop((0, 0, width, source.height)), (0, 0))

    def read(name):
        x, y, w, h, anchor = frames[name]
        return source.crop((x, y, x + w, y + h)), anchor

    def shift(name, stride, lift, lean=0):
        part, anchor = read(name)
        frame = Image.new("RGBA", (88, 88))
        for y in range(part.height):
            pose = part.crop((0, y, part.width, y + 1))
            waist = part.height * .58
            if y <= waist:
                offset = round(lean * (1 - y / waist))
                height = round(lift * (1 - y / waist))
                frame.paste(pose, (43 - anchor + offset, 85 - part.height + y + height))
            else:
                span = round(stride * (y - waist) / (part.height - waist))
                for left, right, dx in ((0, anchor, -span), (anchor, part.width, span)):
                    limb = pose.crop((left, 0, right, 1))
                    frame.paste(limb, (43 - anchor + left + dx, 85 - part.height + y), limb)
        return frame

    poses = (
        shift("idle", 3, 0), shift("idle", -1, -3, 1),
        shift("idle", -3, 0, 2), shift("idle", 1, 2, 1),
        shift("idle", 4, 5, -5), shift(impact, 0, 0),
        shift(motion, 2, 3, 4),
    )
    for i, (name, art) in enumerate(zip(FRAMES, poses)):
        left, top, right, bottom = art.getbbox()
        x = width + i * 88
        sheet.paste(art, (x, 0))
        frames[name] = [x + left, top, right - left, bottom - top, 43 - left]
    sheet.save(png)
    return frames


def main():
    manifest = ROOT / "manifest.json"
    sheets = json.loads(manifest.read_text())
    for file, (motion, impact) in LEGACY.items():
        sheets[file] = animate_legacy(file, sheets[file], motion, impact)
    for name in BOSSES:
        sheet = Image.new("RGBA", (112 * len(FRAMES), 88))
        frames = {}
        for i, frame in enumerate(FRAMES):
            im = sprite(name, i)
            left, top, right, bottom = im.getbbox()
            sheet.paste(im, (112 * i, 0))
            frames[frame] = [112 * i + left, top, right - left, bottom - top, 45 - left]
        file = "boss_" + name
        sheet.save(ROOT / (file + ".png"))
        sheets[file] = frames
    manifest.write_text(json.dumps(sheets, indent=2) + "\n")


if __name__ == "__main__":
    main()
