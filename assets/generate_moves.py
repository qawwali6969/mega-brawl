"""Pack each hero's extra moves into sprites/<hero>.png.

raw/<hero>_<sheet>.png is a 4x2 grid of figures facing right on a clear or flat magenta background.
The first figure repeats the neutral stance and sets the sheet's scale. Poses listed in SHEETS replace
the frames of the same name; every other frame is kept. The sheet is packed again from scratch, so
running this twice gives the same result.
"""
import json
import re

from PIL import Image

from prepare_sprites import (
    HEROES, ROOT, center_x, center_y, grid_cells, key_background, outline, palette, quantize, settle, shrink, sole_x,
)

SHEETS = {
    "strikes": {"hook": (1, 2, 3, 4), "knee": (5, 6, 7)},
    "charge": {"blitz": (1, 2, 3, 4), "dive": (5, 6, 7)},
    "throws": {"throw": (1, 2, 3, 4), "dodge": (5, 6, 7)},
    "moves": {"jump": (2, 3, 4), "land": (5,)},
}
AIRBORNE = {"jump": 1, "dive": .5}
GAP = 2
WIDTH = 640


def lifted(arts, amount):
    """Raise tucked poses so the body's middle, not its lowest foot, follows the jump."""
    middle = lambda art: art.height - center_y(art)
    top = middle(arts[0])
    out = []
    for art in arts:
        lift = max(0, round((top - middle(art)) * amount))
        frame = Image.new("RGBA", (art.width, art.height + lift))
        frame.paste(art)
        out.append(frame)
    return out


def build(name, manifest):
    path = ROOT / "sprites" / f"{name}.png"
    with Image.open(path) as source:
        sheet = source.convert("RGBA")
    crop = lambda rect: sheet.crop((rect[0], rect[1], rect[0] + rect[2], rect[1] + rect[3]))
    frames = {anim: [(crop(rect), rect[4]) for rect in rects] for anim, rects in manifest[name].items()}
    replaced = {pose for poses in SHEETS.values() for pose in poses}
    colors = palette([art for anim, arts in frames.items() if anim not in replaced for art, _ in arts])

    stance, anchor = frames["idle"][0]
    low = settle(stance)
    frames["idle"] = [(stance, anchor), (low, anchor)]
    for sheet_name, poses in SHEETS.items():
        with Image.open(ROOT / "raw" / f"{name}_{sheet_name}.png") as source:
            found = grid_cells(key_background(source, name), 2, 4, loose=False)
        cells = [found[row, column] for row in range(2) for column in range(4)]
        scale = stance.height / cells[0].height
        for pose, picks in poses.items():
            arts = [quantize(outline(shrink(cells[i], scale)), colors) for i in picks]
            if pose in AIRBORNE:
                centers = [round(center_x(art, 0, 1)) for art in arts]
                frames[pose] = list(zip(lifted(arts, AIRBORNE[pose]), centers))
            else:
                frames[pose] = [(art, sole_x(art)) for art in arts]

    packed, rects, x, y, row = Image.new("RGBA", (WIDTH, 2048)), {}, GAP, GAP, 0
    for anim, arts in frames.items():
        for art, anchor in arts:
            if x + art.width + GAP > WIDTH:
                x, y, row = GAP, y + row + GAP, 0
            packed.paste(art, (x, y))
            rects.setdefault(anim, []).append([x, y, art.width, art.height, anchor])
            x, row = x + art.width + GAP, max(row, art.height)
    packed.crop((0, 0, WIDTH, y + row + GAP)).save(path, optimize=True)
    manifest[name] = rects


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
