"""Replace each hero's `grab` frame with a clinch: arms out, fists closed on the foe's collar.

raw/<hero>_grab.png is one row of two figures facing right: a neutral stance that sets the scale
and the hold. The hold is matched to the sheet's palette and packed below the existing frames, so
no other frame moves. Running it again replaces it.
"""
import json
import re

from PIL import Image

from generate_reactions import GAP, reduce
from prepare_sprites import HEROES, ROOT, figures, key_background, palette, quantize


def feet(art):
    left, _, right, _ = art.crop((0, art.height - 4, art.width, art.height)).getbbox()
    return (left + right) // 2


def build(name, manifest):
    frames = manifest[name]
    path = ROOT / "sprites" / f"{name}.png"
    with Image.open(path) as source:
        sheet = source.convert("RGBA")
    base = [rect for anim, rects in frames.items() if anim != "grab" for rect in rects]
    bottom = max(y + h for _, y, _, h, _ in base) + 1

    with Image.open(ROOT / "raw" / f"{name}_grab.png") as source:
        (stance, _), (hold, _) = figures(key_background(source, name), 2)
    colors = palette([sheet.crop((x, y, x + w, y + h)) for x, y, w, h, _ in base])
    art = quantize(reduce(hold, frames["idle"][0][3] / stance.height), colors)

    packed = Image.new("RGBA", (max(sheet.width, art.width + GAP * 2), bottom + art.height + GAP))
    packed.paste(sheet.crop((0, 0, sheet.width, bottom)), (0, 0))
    packed.paste(art, (GAP, bottom))
    frames["grab"] = [[GAP, bottom, art.width, art.height, feet(art)]]
    packed.save(path, optimize=True)


def main():
    path = ROOT / "sprites" / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8"))
    for name in HEROES:
        if (ROOT / "raw" / f"{name}_grab.png").exists():
            build(name, manifest)
        else:
            print(f"Keeping existing {name}: no raw art")
    path.write_text(
        re.sub(r"\[[\d\s,]+\]", lambda m: "[" + ", ".join(re.findall(r"\d+", m[0])) + "]",
               json.dumps(manifest, indent=2)) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
