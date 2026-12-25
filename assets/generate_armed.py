"""Pack every hero's weapon poses into sprites/<hero>_armed.png.

Three raw sheets per hero and weapon, each a 3x2 grid of figures facing right:
  raw/<hero>_<weapon>_swing.png  a ready stance that sets the scale, then the five attack poses
  raw/<hero>_<weapon>_walk.png   the six walk frames, redrawn holding the weapon
  raw/<hero>_<weapon>_move.png   jump, jump, land, dive, dodge, dodge, redrawn the same way
The last two are edits of the unarmed frames enlarged CARRY_SCALE times, so they are lined up
with those frames and keep their anchors.
"""
import json
import re

from PIL import Image, ImageChops

from prepare_sprites import HEROES, ROOT, grid_cells, key_background, outline, palette, quantize, settle, shrink

WEAPONS = {
    "pipe": (("pipe", 3), ("pipe_smash", 2)),
    "bat": (("bat", 5),),
    "knife": (("knife", 3), ("knife_stab", 2)),
}
CARRIED = {
    "walk": [("walk", i) for i in range(6)],
    "move": [("jump", 0), ("jump", 1), ("land", 0), ("dive", 0), ("dodge", 0), ("dodge", 1)],
}
CARRY_SCALE = 5
GAP = 2
WIDTH = 640


def cells(name):
    with Image.open(ROOT / "raw" / f"{name}.png") as source:
        found = grid_cells(key_background(source, name), 2, 3, loose=False)
    return [found[row, column] for row in range(2) for column in range(3)]


def planted(art):
    """Cut anything hanging below the shoes and return the art with the middle of the stance."""
    # The weapon only ever reaches the front of the figure, so the shoes are found behind it.
    body = art.crop((0, 0, round(art.width * .72), art.height))
    floor = body.getbbox()[3]
    left, _, right, _ = body.crop((0, floor - max(3, floor // 9), body.width, floor)).getbbox()
    return art.crop((0, 0, art.width, floor)), (left + right) // 2


def aligned(art, original, anchor):
    """The anchor that puts `art` over the unarmed frame it was redrawn from."""
    shape = original.getchannel("A")

    def overlap(dx):
        moved = Image.new("L", original.size)
        moved.paste(art.getchannel("A"), (dx, original.height - art.height))
        return sum(ImageChops.multiply(moved, shape).histogram()[128:])
    return anchor - max(range(-6, 7), key=lambda dx: (overlap(dx), -abs(dx)))


def build(name, manifest):
    with Image.open(ROOT / "sprites" / f"{name}.png") as source:
        sheet = source.convert("RGBA")
    crop = lambda rect: sheet.crop((rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]))
    base = manifest[name]
    arts = [crop(rect) for rects in base.values() for rect in rects]
    frames = []
    for weapon, attacks in WEAPONS.items():
        with Image.open(ROOT / "sprites" / "props" / f"item_{weapon}.png") as source:
            colors = palette(arts + [source.convert("RGBA")] * 40)
        finish = lambda art: quantize(outline(art), colors)
        ready, *swings = cells(f"{name}_{weapon}_swing")
        body = ready.crop((0, 0, round(ready.width * .6), ready.height)).getbbox()
        scale = base["idle"][0][3] / (body[3] - body[1])
        stance, anchor = planted(finish(shrink(ready, scale)))
        frames += [(f"{weapon}_idle", stance, anchor), (f"{weapon}_idle", settle(stance), anchor)]
        order = [anim for anim, count in attacks for _ in range(count)]
        frames += [(anim, *planted(finish(shrink(art, scale)))) for anim, art in zip(order, swings)]
        for sheet_name, poses in CARRIED.items():
            for (pose, index), art in zip(poses, cells(f"{name}_{weapon}_{sheet_name}")):
                art = finish(shrink(art, 1 / CARRY_SCALE))
                rect = base[pose][index]
                frames.append((f"{weapon}_{pose}", art, aligned(art, crop(rect), rect[4])))

    packed, rects, x, y, row = Image.new("RGBA", (WIDTH, 2048)), {}, GAP, GAP, 0
    for anim, art, anchor in frames:
        if x + art.width + GAP > WIDTH:
            x, y, row = GAP, y + row + GAP, 0
        packed.paste(art, (x, y))
        rects.setdefault(anim, []).append([x, y, art.width, art.height, anchor])
        x, row = x + art.width + GAP, max(row, art.height)
    packed.crop((0, 0, WIDTH, y + row + GAP)).save(ROOT / "sprites" / f"{name}_armed.png", optimize=True)
    manifest[f"{name}_armed"] = rects


def main():
    path = ROOT / "sprites" / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    for name in HEROES:
        build(name, manifest)
    path.write_text(
        re.sub(r"\[[\d\s,-]+\]", lambda m: "[" + ", ".join(re.findall(r"-?\d+", m[0])) + "]",
               json.dumps(manifest, indent=2)) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
