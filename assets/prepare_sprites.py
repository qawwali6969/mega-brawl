import json
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parent
HEROES = {"rivet": 58, "nika": 56, "goran": 66}
HERO_POSES = ("idle", "walk", "jab", "cross", "finish", "dive", "grab", "throw", "special", "hurt")
ANIMATED_ENEMIES = {"thrower": 56, "grappler": 60, "spinner": 56}
ENEMY_FRAMES = ("walk1", "walk2", "walk3", "walk4", "windup", "attack", "follow", "hurt")

SHEETS = {
    "brawler": (56, (("idle walk attack hurt", (0, 360, 710, 1190, 1536)),)),
    "dasher": (56, (("idle windup dash hurt", (0, 315, 735, 1235, 1536)),)),
    "blocker": (56, (("guard walk bash hurt", (0, 360, 720, 1170, 1536)),)),
    "jumper": (56, (("idle leap dive hurt", (0, 385, 695, 1170, 1536)),)),
    "heavy": (64, (("idle walk slam hurt", (0, 385, 765, 1170, 1536)),)),
    "boss_dock_king": (72, (("idle charge slam hurt", (0, 315, 790, (
        (1210, 0), (1210, 530), (1110, 660), (1110, 1024)
    ), 1536)),)),
    "boss_iron_warden": (72, (("idle charge slam hurt", (0, 333, (
        (787, 0), (787, 490), (772, 600), (762, 1024)
    ), 1185, 1536)),)),
    "boss_queen_vex": (72, (("idle dash dive hurt", (0, 335, (
        (775, 0), (775, 418), (830, 460), (830, 1024)
    ), (
        (1236, 0), (1236, 424), (1165, 530), (1165, 1024)
    ), 1536)),)),
}

AIR_ANCHORS = {
    ("rivet", "dive"): .5,
    ("nika", "dive"): .45,
    ("nika", "special"): .36,
    ("goran", "dive"): .5,
    ("dasher", "dash"): .48,
    ("jumper", "leap"): .53,
    ("jumper", "dive"): .43,
    ("spinner", "attack"): .45,
    ("boss_dock_king", "slam"): .51,
    ("boss_iron_warden", "charge"): .55,
    ("boss_queen_vex", "dash"): .46,
    ("boss_queen_vex", "dive"): .51,
}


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


def slanted_crop(image, left, right):
    def points(edge):
        return ((edge, 0), (edge, image.height)) if isinstance(edge, int) else edge

    polygon = (*points(left), *reversed(points(right)))
    mask = Image.new("1", image.size)
    ImageDraw.Draw(mask).polygon(polygon, fill=1)
    return Image.composite(image, Image.new("RGBA", image.size), mask)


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


def figures(image, count):
    """Split a sheet into its `count` largest figures, in reading order.

    Loose details (hair tips, motion lines) join the nearest figure.
    """
    found = sorted(blobs(image), key=lambda blob: len(blob[0]), reverse=True)
    if len(found) < count:
        raise ValueError(f"Expected {count} figures, found {len(found)}")

    def center(blob):
        left, top, right, bottom = blob[1]
        return (left+right) / 2, (top+bottom) / 2

    main = sorted(found[:count], key=lambda blob: (center(blob)[1] > image.height/2 and count > 3, center(blob)[0]))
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
        yield part.crop(part.getbbox())


def slices(name, image, layout):
    if name in HEROES:
        yield from zip(HERO_POSES, figures(image, len(HERO_POSES)))
    elif name in ANIMATED_ENEMIES:
        yield from zip(ENEMY_FRAMES, figures(image, len(ENEMY_FRAMES)))
    else:
        (labels, edges), = layout
        for pose, left, right in zip(labels.split(), edges, edges[1:]):
            yield pose, slanted_crop(image, left, right)


def alpha_frame(image):
    alpha = image.getchannel("A").point(lambda a: 255 if a >= 200 else 0)
    crisp = image.copy()
    crisp.putalpha(alpha)
    return Image.composite(crisp, Image.new("RGBA", image.size), alpha)


def foot_anchor(name, pose, image):
    air = AIR_ANCHORS.get((name, pose))
    if air is not None:
        anchor = round(image.width * air)
    elif pose == "hurt":
        anchor = image.width // 2
    else:
        sole = image.getchannel("A").crop((0, image.height - max(3, image.height // 9), image.width, image.height))
        left, _, right, _ = sole.getbbox()
        anchor = (left + right) // 2
    return min(38, max(image.width-38, anchor)) if name.startswith("boss_") else anchor


def build_sheet(name, height, layout):
    with Image.open(ROOT / "raw" / f"{name}.png") as source:
        image = key_background(source, name)
    poses = {}
    for pose, part in slices(name, image, layout):
        bounds = part.getbbox()
        if not bounds:
            raise ValueError(f"No foreground in {name}/{pose}")
        poses[pose] = part.crop(bounds)

    scale = height / next(iter(poses.values())).height
    frames = {}
    for pose, part in poses.items():
        part = part.resize((round(part.width*scale), round(part.height*scale)), Image.Resampling.NEAREST)
        part = alpha_frame(part)
        part = part.crop(part.getbbox())
        frames[pose] = (part, foot_anchor(name, pose, part))
    # The supplied sheets have hit reactions but no lying frames. Bake that pose from the reaction.
    down = frames["hurt"][0].transpose(Image.Transpose.ROTATE_90)
    frames["down"] = (down, down.width // 2)

    left = max(anchor for art, anchor in frames.values())
    right = max(art.width-anchor for art, anchor in frames.values())
    cell_h = max(art.height for art, _ in frames.values()) + 2
    cell_w = left + right + 4
    strip = Image.new("RGBA", (cell_w * len(frames), cell_h))
    metadata = {}
    for i, (pose, (art, anchor)) in enumerate(frames.items()):
        x = i * cell_w + left + 2 - anchor
        y = cell_h - 1 - art.height
        strip.paste(art, (x, y))
        metadata[pose] = [x, y, art.width, art.height, anchor]
    strip.save(ROOT / "sprites" / f"{name}.png", optimize=True)
    return metadata


def build_portraits(size=64, hud=20):
    """One row of select-screen busts over one row of HUD face crops."""
    with Image.open(ROOT / "raw" / "portraits.png") as source:
        image = key_background(source, "portraits")
    strip = Image.new("RGBA", (size * len(HEROES), size + hud))
    metadata = {}
    for i, (name, bust) in enumerate(zip(HEROES, figures(image, len(HEROES)))):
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
    builds = {name: (height, None) for name, height in (HEROES | ANIMATED_ENEMIES).items()} | SHEETS
    for name, (height, layout) in builds.items():
        if (ROOT / "raw" / f"{name}.png").exists():
            manifest[name] = build_sheet(name, height, layout)
        elif name in manifest:
            print(f"Keeping existing {name}: no raw art")
        else:
            raise FileNotFoundError(f"No raw art for {name}")
    if (ROOT / "raw" / "portraits.png").exists():
        manifest["portraits"] = build_portraits()
    (ROOT / "sprites" / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
