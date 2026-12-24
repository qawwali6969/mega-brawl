"""Build nine entrance cels from each regular enemy's original pixel art."""

import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parent / "sprites"
ANIMATIONS = ("spawn_manhole", "spawn_window", "spawn_door")
NEAREST = Image.Resampling.NEAREST
BASELINE = (54, 91)
PAD = 2
# Rise, vault, tuck, leap, land, door step, hand midtone, and grip spread.
POSES = {
    "brawler": ("walk2", "walk2", "walk1", "attack2", "idle1", "walk0", (155, 78, 41), 11),
    "dasher": ("walk2", "walk4", "walk5", "attack1", "attack0", "walk3", (160, 72, 40), 13),
    "blocker": ("walk2", "attack3", "walk4", "attack2", "attack3", "walk0", (37, 89, 183), 13),
    "jumper": ("idle1", "walk2", "walk2", "air1", "walk0", "walk0", (126, 63, 90), 13),
    "heavy": ("walk2", "attack2", "walk2", "attack3", "attack2", "walk0", (164, 88, 47), 16),
    "thrower": ("walk2", "walk3", "walk4", "attack3", "idle1", "walk0", (145, 111, 43), 11),
    "grappler": ("walk2", "attack3", "walk2", "attack2", "attack0", "walk0", (178, 81, 46), 14),
    "spinner": ("walk4", "attack0", "walk3", "attack3", "idle1", "walk5", (150, 100, 66), 12),
    "lasher": ("walk2", "attack6", "walk1", "attack2", "attack6", "walk0", (190, 110, 66), 12),
    "bomber": ("walk3", "attack0", "walk3", "attack4", "attack4", "walk0", (70, 68, 78), 14),
    "skater": ("walk3", "attack0", "walk3", "attack1", "attack0", "walk4", (120, 68, 40), 12),
    "ronin": ("walk3", "attack0", "walk3", "attack5", "attack5", "walk0", (190, 120, 70), 13),
}


def source(sheet, frames, pose):
    x, y, w, h, anchor = frames[pose[:-1]][int(pose[-1])]
    return sheet.crop((x, y, x + w, y + h)), anchor


def lean(body, amount):
    out = Image.new("RGBA", (body.width + abs(amount), body.height))
    for y in range(body.height):
        dx = round(amount * (body.height - 1 - y) / max(1, body.height - 1))
        out.paste(body.crop((0, y, body.width, y + 1)), (max(0, -amount) + dx, y))
    return out


def crouch(body, depth):
    split = round(body.height * .38)
    head = body.crop((0, 0, body.width, split))
    legs = body.crop((0, split, body.width, body.height))
    legs = legs.resize((body.width, round(legs.height * depth)), NEAREST)
    pressed = Image.new("RGBA", (body.width, head.height + legs.height))
    pressed.paste(head, (0, 0))
    pressed.paste(legs, (0, head.height))
    return pressed


def shaded(body, strength, emergence=False):
    out = body.copy()
    px = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = px[x, y]
            if not a:
                continue
            if emergence:
                ramp = x / max(1, out.width - 1)
                rim = x == out.width - 1 or px[x + 1, y][3] == 0
                amount = strength * (1 - ramp * .82) * (.36 if rim else 1)
            else:
                amount = strength * max(0, (y - out.height + 6) / 6)
            px[x, y] = (round(r * (1 - amount)), round(g * (1 - amount)),
                        round(b * (1 - amount * .83)), a)
    return out


def center(body, canvas, anchor, dx=0, gap=0):
    x, y = BASELINE
    canvas.alpha_composite(body, (x - anchor + dx, y + 1 - body.height - gap))


def grip_colors(sheet, tone):
    palette = {rgba[:3] for _, rgba in sheet.getcolors(sheet.width * sheet.height) if rgba[3] == 255}

    def closest(target):
        return min(palette, key=lambda c: (sum((a - b) ** 2 for a, b in zip(c, target)), c))

    return tuple(closest(tuple(min(255, round(v * k)) for v in tone)) for k in (.23, .60, 1, 1.48))


def grip(canvas, side, spread, palette, braced):
    x, y = BASELINE
    x += side * spread
    ink, dark, base, light = palette
    d = ImageDraw.Draw(canvas)

    def points(offsets):
        return [(x + side * dx, y + dy) for dx, dy in offsets]

    wrist = -10 if braced else -6
    d.polygon(points([(-9, wrist - 1), (-5, wrist - 2), (-3, -5), (0, -4), (3, -3),
                      (3, 0), (-4, 0), (-4, -2), (-7, -3)]), fill=dark, outline=ink)
    d.line(points([(-7, wrist), (-4, -5), (-2, -4)]), fill=base, width=2)
    d.line(points([(-2, -2), (2, -2)]), fill=base, width=2)
    d.point(points([(-2, -3), (0, -3), (2, -3)]), fill=light)
    d.point(points([(0, -1), (2, -1)]), fill=light)


def manhole_peek(sheet, frames, rise, palette, spread, phase, canvas):
    body, _ = source(sheet, frames, "idle0" if phase == 0 else rise)
    cut = round(body.height * (.36 if phase == 0 else .77))
    body = body.crop((0, 0, body.width, cut))
    if phase:
        body = lean(body, 5)
    body = shaded(body, .74)
    cropped = body.crop(body.getbbox())
    center(cropped, canvas, cropped.width // 2, dx=phase * 2)
    for side in (-1, 1):
        grip(canvas, side, spread, palette, phase == 1)


def sparks(canvas, body):
    x, floor = BASELINE
    y = floor - body.height * 2 // 3
    d = ImageDraw.Draw(canvas)
    for u, v, tint in ((-17, -6, "#67bec9"), (-14, -9, "#d0efed"), (-13, -8, "#84d3d6"),
                       (15, 1, "#92d1da"), (16, 0, "#d5f6ec"), (19, 5, "#508993"),
                       (-19, 6, "#8ecccc"), (-12, 9, "#65aebf")):
        d.point((x + u, y + v), tint)


def generate_poses(name, sheet, frames):
    rise, vault, tuck, leap, land, step, grip_tone, spread = POSES[name]
    palette = grip_colors(sheet, grip_tone)
    for anim in ANIMATIONS:
        for phase in range(3):
            canvas = Image.new("RGBA", (114, 94))
            if anim == "spawn_manhole":
                if phase < 2:
                    manhole_peek(sheet, frames, rise, palette, spread, phase, canvas)
                else:
                    body, anchor = source(sheet, frames, vault)
                    center(lean(crouch(body, .68), 4), canvas, anchor, dx=3)
            elif anim == "spawn_window":
                body, anchor = source(sheet, frames, (tuck, leap, land)[phase])
                if phase == 0:
                    body = crouch(body, .72).rotate(-30 if name != "dasher" else -18, NEAREST, expand=True)
                    body = body.crop(body.getbbox())
                    sparks(canvas, body)
                    anchor = body.width // 2
                elif phase == 1:
                    angle = -12 if name not in ("dasher", "jumper") else -3
                    body = body.rotate(angle, NEAREST, expand=True)
                    body = body.crop(body.getbbox())
                    anchor = body.width * 3 // 7
                else:
                    body = lean(crouch(body, .62), 3)
                center(body, canvas, anchor)
            else:
                body, anchor = source(sheet, frames, (step, "walk3" if step == "walk0" else "walk0", "idle0")[phase])
                if phase < 2:
                    body = shaded(body, (.83, .35)[phase], emergence=True)
                center(body, canvas, anchor)
            left, top, right, bottom = canvas.getbbox()
            assert top > 0 and left > 0 and right < canvas.width and bottom <= BASELINE[1] + 1
            cel = canvas.crop((left, top, right, BASELINE[1] + 1))
            yield anim, cel, BASELINE[0] - left


def append_spawns(name, sheet, frames):
    previous = [frame[1] for anim in ANIMATIONS for frame in frames.get(anim, ())]
    base_height = min(previous) - PAD if previous else sheet.height
    base = sheet.crop((0, 0, sheet.width, base_height))
    poses = list(generate_poses(name, base, frames))
    width = max(base.width, PAD + sum(cel.width + PAD for _, cel, _ in poses))
    height = base_height + max(cel.height for _, cel, _ in poses) + PAD * 2
    atlas = Image.new("RGBA", (width, height))
    atlas.paste(base, (0, 0))
    entries = {anim: [] for anim in ANIMATIONS}
    x = PAD
    for anim, cel, anchor in poses:
        y = base_height + PAD
        atlas.paste(cel, (x, y))
        entries[anim].append([x, y, cel.width, cel.height, anchor])
        x += cel.width + PAD
    return atlas, entries


def main():
    path = ROOT / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    built = {}
    # Name enemies on the command line to leave the other sheets untouched.
    for name in sys.argv[1:] or POSES:
        with Image.open(ROOT / f"{name}.png") as sheet:
            atlas, entries = append_spawns(name, sheet.convert("RGBA"), manifest[name])
        manifest[name].update(entries)
        built[name] = atlas
    for name, atlas in built.items():
        atlas.save(ROOT / f"{name}.png", optimize=True)
        print(f"{name}: 9 entrance frames ({atlas.width}x{atlas.height} sheet)")
    formatted = re.sub(r"\[[\d\s,]+\]", lambda m: "[" + ", ".join(re.findall(r"\d+", m[0])) + "]",
                       json.dumps(manifest, indent=2))
    path.write_text(formatted + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
