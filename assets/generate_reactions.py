"""Append hand-posed hit reactions to the packed character sheets.

raw/<name>_react.png is one row of five figures facing right: a neutral stance that sets the
scale, a gut hit, an airborne knockback, a body lying flat and a get-up. They are reduced to the
game's pixel grid, matched to the sheet's own palette and packed below its existing frames, so
no original frame moves. Running it again replaces the row.
"""
import json
import re

from PIL import Image

from prepare_sprites import ENEMIES, HEROES, ROOT, alpha_frame, figures, key_background, outline, palette, quantize

POSES = ("gut", "fly", "down", "rise")
GAP = 2


def reduce(art, scale):
    size = (max(1, round(art.width * scale)), max(1, round(art.height * scale)))
    part = alpha_frame(art.resize(size, Image.Resampling.BOX), 128)
    return outline(part.crop(part.getbbox()))


def build(name, manifest):
    frames = manifest[name]
    path = ROOT / "sprites" / f"{name}.png"
    with Image.open(path) as source:
        sheet = source.convert("RGBA")
    base = [rect for anim, rects in frames.items() if anim not in POSES for rect in rects]
    bottom = max(y + h for _, y, _, h, _ in base) + 1
    sheet = sheet.crop((0, 0, sheet.width, bottom))

    with Image.open(ROOT / "raw" / f"{name}_react.png") as source:
        image = key_background(source, name)
    (stance, _), *parts = figures(image, len(POSES) + 1)
    # Match the height of the frame the generator was shown.
    scale = frames["idle"][0][3] / stance.height
    colors = palette([sheet.crop((x, y, x + w, y + h)) for x, y, w, h, _ in base])
    arts = [quantize(reduce(art, scale), colors) for art, _ in parts]

    width = sum(art.width + GAP for art in arts) + GAP
    height = max(art.height for art in arts)
    packed = Image.new("RGBA", (max(sheet.width, width), bottom + height + GAP))
    packed.paste(sheet, (0, 0))
    x = GAP
    for pose, art in zip(POSES, arts):
        y = bottom + height - art.height
        packed.paste(art, (x, y))
        frames[pose] = [[x, y, art.width, art.height, art.width // 2]]
        x += art.width + GAP
    packed.save(path, optimize=True)


def main():
    path = ROOT / "sprites" / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    for name in HEROES | ENEMIES:
        if (ROOT / "raw" / f"{name}_react.png").exists():
            build(name, manifest)
        else:
            print(f"Keeping existing {name}: no raw art")
    path.write_text(
        re.sub(r"\[[\d\s,]+\]", lambda m: "[" + ", ".join(re.findall(r"\d+", m[0])) + "]",
               json.dumps(manifest, indent=2)) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
