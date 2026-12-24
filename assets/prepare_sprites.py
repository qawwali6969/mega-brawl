import json
import re
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parent
HEROES = {"rivet": 58, "nika": 56, "goran": 66}
ENEMIES = {
    "brawler": 56, "dasher": 56, "blocker": 56, "jumper": 56, "heavy": 64,
    "boss_dock_king": 72, "boss_iron_warden": 72, "boss_queen_vex": 72,
}

# Raw files are raw/<name>_<sheet>.png, one row of figures each. Except for `misc`,
# the first figure is a neutral stance that sets the sheet's scale and is not packed.
MOVE = ("jab", "cross", "finish", "special")
HERO_MISC = (("idle", 2), ("dive", 1), ("grab", 1), ("throw", 2), ("hurt", 1))
ENEMY_MISC = (("idle", 2), ("hurt", 1))
# These have a single raw/<name>.png holding two rows of figures.
ANIMATED_ENEMIES = {"thrower": 56, "grappler": 60, "spinner": 56}
ENEMY_FRAMES = (("walk", 4), ("attack", 3), ("hurt", 1))
ENEMY_SHEETS = {
    "brawler": {"walk": 6, "attack": 4},
    "dasher": {"walk": 6, "attack": 4},
    "blocker": {"walk": 6, "attack": 4},
    "heavy": {"walk": 6, "attack": 4},
    "jumper": {"walk": 4, "air": 3},
    "boss_dock_king": {"walk": 6, "attack": 4, "air": 3},
    "boss_iron_warden": {"walk": 6, "attack": 4, "air": 3},
    "boss_queen_vex": {"walk": 6, "attack": 4, "air": 3},
}
AIRBORNE = ("dive", "air")
# Characters whose two raw idle poses are different stances: keep one and breathe from it.
STANCE = {"goran": 0, "boss_dock_king": 1, "boss_iron_warden": 1, "boss_queen_vex": 1}
COLORS = 64


# Left, top and width of each HUD face crop, as fractions of the bust.
FACES = {"rivet": (.27, 0, .66), "nika": (.33, .08, .6), "goran": (.3, 0, .6)}


def key_background(source, name):
    image = source.convert("RGBA")
    alpha = image.getchannel("A")
    if alpha.getextrema()[0] < 255:
        return Image.composite(image, Image.new("RGBA", image.size), alpha.point(lambda a: 255 if a >= 200 else 0))

    corners = [image.getpixel((x, y)) for x in (0, image.width-1) for y in (0, image.height-1)]
    red, green, blue = (median(c[i] for c in corners) for i in range(3))
    if red < 180 or blue < 180 or green > 65:
        raise ValueError(f"Unexpected opaque backdrop: {corners}")

    pixels = image.tobytes()
    key = Image.frombytes("L", image.size, bytes(
        255 if r >= red-52 and b >= blue-52 and g <= green+68 and abs(r-b) <= 40 else 0
        for r, g, b in zip(pixels[::4], pixels[1::4], pixels[2::4])
    ))
    flood = ImageOps.expand(key, border=1, fill=255)
    ImageDraw.floodfill(flood, (0, 0), 128)
    connected = flood.crop((1, 1, image.width+1, image.height+1)).tobytes()
    # The same unmistakable key color also occurs in enclosed gaps between limbs.
    keep = Image.frombytes("L", image.size, bytes(
        0 if edge == 128 or pocket else 255 for edge, pocket in zip(connected, key.tobytes())
    ))
    interior = keep.filter(ImageFilter.MinFilter(7)).tobytes()
    rgba = bytearray(pixels)
    for i, (solid, inner) in enumerate(zip(keep.tobytes(), interior)):
        p = i * 4
        if not solid:
            rgba[p:p+4] = bytes(4)
        elif not inner or name == "boss_iron_warden":
            r, g, b = rgba[p:p+3]
            if not inner and r > 145 and b > r*.64 and b < r*1.4 and g < min(r,b)*.58:
                rgba[p:p+4] = bytes(4)
            elif r > 90 and g < r*.67 and r*.45 < b < r*1.4:
                # Remove blue spill from warm pixels, including the Warden's golden sparks.
                rgba[p+2] = min(b, max(38, round(g*.85)+8))
    return Image.frombytes("RGBA", image.size, bytes(rgba))


def blobs(image):
    """Connected opaque regions as (pixel indexes, bbox)."""
    width, height = image.size
    solid = bytearray(image.getchannel("A").point(lambda a: 255 if a >= 200 else 0).tobytes())
    for start in range(len(solid)):
        if not solid[start]:
            continue
        solid[start] = 0
        pixels = [start]
        for i in pixels:
            x, y = i % width, i // width
            for nx in range(max(0, x-1), min(width, x+2)):
                for ny in range(max(0, y-1), min(height, y+2)):
                    j = ny*width + nx
                    if solid[j]:
                        solid[j] = 0
                        pixels.append(j)
        xs = [i % width for i in pixels]
        yield pixels, (min(xs), pixels[0] // width, max(xs)+1, max(pixels) // width + 1)


def figures(image, count, rows=1):
    """Split a sheet into its `count` largest figures, in reading order.

    Loose details (hair tips, shields, flames) join the nearest figure.
    """
    found = sorted(blobs(image), key=lambda blob: len(blob[0]), reverse=True)
    if len(found) < count:
        raise ValueError(f"Expected {count} figures, found {len(found)}")

    def center(blob):
        left, top, right, bottom = blob[1]
        return (left+right) / 2, (top+bottom) / 2

    main = sorted(found[:count], key=lambda blob: (rows > 1 and center(blob)[1] > image.height/2, center(blob)[0]))
    masks = [bytearray(image.width * image.height) for _ in main]
    for mask, (pixels, _) in zip(masks, main):
        for i in pixels:
            mask[i] = 255

    def gap(blob, other):
        x, y = center(blob)
        left, top, right, bottom = other[1]
        return max(left-x, 0, x-right) ** 2 + max(top-y, 0, y-bottom) ** 2

    for blob in found[count:]:
        nearest = min(range(count), key=lambda n: gap(blob, main[n]))
        if len(blob[0]) > 12 and gap(blob, main[nearest]) < 60 ** 2:
            for i in blob[0]:
                masks[nearest][i] = 255

    for mask in masks:
        part = Image.composite(image, Image.new("RGBA", image.size), Image.frombytes("L", image.size, bytes(mask)))
        yield part.crop(part.getbbox()), part.getbbox()[3]


def alpha_frame(image, cutoff=200):
    alpha = image.getchannel("A").point(lambda a: 255 if a >= cutoff else 0)
    crisp = image.copy()
    crisp.putalpha(alpha)
    return Image.composite(crisp, Image.new("RGBA", image.size), alpha)


def load_sheet(name, sheet, count):
    with Image.open(ROOT / "raw" / f"{name}_{sheet}.png") as source:
        image = key_background(source, name)
    return list(figures(image, count))


def area(art):
    return sum(art.getchannel("A").histogram()[200:])


def shrink(art, scale):
    size = (max(1, round(art.width*scale)), max(1, round(art.height*scale)))
    part = alpha_frame(art.resize(size, Image.Resampling.BOX), 128)
    return part.crop(part.getbbox())


def center_x(art, top, bottom):
    """Mean column of the opaque pixels between two fractions of the height."""
    band = art.getchannel("A").crop((0, round(art.height*top), art.width, round(art.height*bottom)))
    columns = [i % art.width for i, a in enumerate(band.tobytes()) if a]
    return sum(columns) / len(columns)


def sole_x(art):
    sole = art.getchannel("A").crop((0, art.height - max(3, art.height // 9), art.width, art.height))
    left, _, right, _ = sole.getbbox()
    return (left + right) // 2


def anchors(anim, parts):
    if anim == "walk":
        # Hold the head still; the feet change too much from step to step to anchor on.
        heads = [center_x(art, 0, .22) for art in parts]
        offset = median(head - sole_x(art) for head, art in zip(heads, parts))
        return [round(head - offset) for head in heads]
    if anim in AIRBORNE:
        return [round(center_x(art, 0, 1)) for art in parts]
    if anim == "hurt":
        return [art.width // 2 for art in parts]
    return [sole_x(art) for art in parts]


def settle(art):
    """A breathing frame: the upper body sinks one pixel while the feet stay planted."""
    sunk = art.copy()
    sunk.paste(art.crop((0, 0, art.width, round(art.height * .55))), (0, 1))
    sunk.paste((0, 0, 0, 0), (0, 0, art.width, 1))
    return sunk


def animations(name, height):
    """Scaled art for every animation, as {name: [(art, lift), ...]}."""
    hero = name in HEROES
    counts = {"walk": 6, **dict.fromkeys(MOVE, 4)} if hero else ENEMY_SHEETS[name]
    sheets = {sheet: load_sheet(name, sheet, count+1) for sheet, count in counts.items()}
    anims = {}
    for sheet, ((ref, floor), *parts) in sheets.items():
        scale = height / ref.height
        frames = []
        for art, bottom in parts:
            lift = (floor - bottom) / ref.height
            # Ignore the generator's baseline jitter; keep real hops and rising moves.
            lift = round(lift * height) if lift > .06 and sheet not in AIRBORNE else 0
            frames.append((shrink(art, scale), lift))
        anims[sheet] = frames

    # `misc` has no reference stance, so match the opaque area of the walk sheet's.
    ref = sheets["walk"][0][0]
    layout = HERO_MISC if hero else ENEMY_MISC
    misc = load_sheet(name, "misc", sum(count for _, count in layout))
    scale = height / ref.height * (area(ref) / area(misc[0][0])) ** .5
    parts = iter(misc)
    for anim, count in layout:
        anims[anim] = [(shrink(next(parts)[0], scale), 0) for _ in range(count)]
    if name in STANCE:
        stance = anims["idle"][STANCE[name]][0]
        anims["idle"] = [(stance, 0), (settle(stance), 0)]
    return anims


def single_sheet(name, height):
    with Image.open(ROOT / "raw" / f"{name}.png") as source:
        image = key_background(source, name)
    parts = [art for art, _ in figures(image, sum(count for _, count in ENEMY_FRAMES), rows=2)]
    scale = height / parts[0].height
    parts = iter(parts)
    anims = {anim: [(shrink(next(parts), scale), 0) for _ in range(count)] for anim, count in ENEMY_FRAMES}
    anims["idle"] = [anims["walk"][0]] * 2
    return anims


def palette(arts):
    """One shared palette per character, so colors do not shimmer between frames."""
    raw = b"".join(art.tobytes() for art in arts)
    pixels = b"".join(raw[i:i+3] for i in range(0, len(raw), 4) if raw[i+3])
    swatch = Image.frombytes("RGB", (len(pixels) // 3, 1), pixels)
    return swatch.quantize(COLORS, method=Image.Quantize.MEDIANCUT, kmeans=4)


def quantize(art, colors):
    flat = art.convert("RGB").quantize(palette=colors, dither=Image.Dither.NONE).convert("RGBA")
    flat.putalpha(art.getchannel("A"))
    return alpha_frame(flat)


def build_sheet(name, height):
    anims = (single_sheet if name in ANIMATED_ENEMIES else animations)(name, height)
    colors = palette([art for frames in anims.values() for art, _ in frames])
    anims = {anim: [(quantize(art, colors), lift) for art, lift in frames] for anim, frames in anims.items()}
    # The supplied sheets have hit reactions but no lying frames. Bake that pose from the reaction.
    anims["down"] = [(anims["hurt"][0][0].transpose(Image.Transpose.ROTATE_90), 0)]

    packed = []
    for anim, frames in anims.items():
        arts = [art for art, _ in frames]
        xs = [art.width // 2 for art in arts] if anim == "down" else anchors(anim, arts)
        for (art, lift), anchor in zip(frames, xs):
            if lift:
                raised = Image.new("RGBA", (art.width, art.height + lift))
                raised.paste(art)
                art = raised
            packed.append((anim, art, anchor))

    left = max(anchor for _, _, anchor in packed)
    right = max(art.width-anchor for _, art, anchor in packed)
    cell_h = max(art.height for _, art, _ in packed) + 2
    cell_w = left + right + 4
    columns = 8
    strip = Image.new("RGBA", (cell_w * columns, cell_h * -(-len(packed) // columns)))
    metadata = {}
    for i, (anim, art, anchor) in enumerate(packed):
        x = i % columns * cell_w + left + 2 - anchor
        y = i // columns * cell_h + cell_h - 1 - art.height
        strip.paste(art, (x, y))
        metadata.setdefault(anim, []).append([x, y, art.width, art.height, anchor])
    strip.save(ROOT / "sprites" / f"{name}.png", optimize=True)
    return metadata


def build_portraits(size=64, hud=20):
    """One row of select-screen busts over one row of HUD face crops."""
    with Image.open(ROOT / "raw" / "portraits.png") as source:
        image = key_background(source, "portraits")
    strip = Image.new("RGBA", (size * len(HEROES), size + hud))
    metadata = {}
    for i, (name, bust) in enumerate(zip(HEROES, figures(image, len(HEROES)))):
        bust = bust[0]
        side = max(bust.size)
        card = Image.new("RGBA", (side, side))
        card.paste(bust, ((side-bust.width) // 2, side-bust.height))
        strip.paste(alpha_frame(card.resize((size, size), Image.Resampling.NEAREST)), (i*size, 0))
        metadata[name] = [i*size, 0, size, size]

        left, top, width = FACES[name]
        face = bust.crop((round(left*bust.width), round(top*bust.height),
                          round((left+width)*bust.width), round(top*bust.height + width*bust.width)))
        strip.paste(alpha_frame(face.resize((hud, hud), Image.Resampling.BOX)), (i*hud, size))
        metadata[name + "_hud"] = [i*hud, size, hud, hud]
    strip.save(ROOT / "sprites" / "portraits.png", optimize=True)
    return metadata


def main():
    (ROOT / "sprites").mkdir(parents=True, exist_ok=True)
    path = ROOT / "sprites" / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    for name, height in (HEROES | ENEMIES | ANIMATED_ENEMIES).items():
        pattern = f"{name}.png" if name in ANIMATED_ENEMIES else f"{name}_*.png"
        if any((ROOT / "raw").glob(pattern)):
            manifest[name] = build_sheet(name, height)
        elif name in manifest:
            print(f"Keeping existing {name}: no raw art")
        else:
            raise FileNotFoundError(f"No raw art for {name}")
    if (ROOT / "raw" / "portraits.png").exists():
        manifest["portraits"] = build_portraits()
    (ROOT / "sprites" / "manifest.json").write_text(
        re.sub(r"\[[\d\s,]+\]", lambda m: "[" + ", ".join(re.findall(r"\d+", m[0])) + "]",
               json.dumps(manifest, indent=2)) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
