import json
import re
from pathlib import Path
from statistics import median

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageOps


ROOT = Path(__file__).resolve().parent
HEROES = {"rivet": 58, "nika": 56, "goran": 66}
ENEMIES = {
    "brawler": 56, "dasher": 56, "blocker": 56, "jumper": 56, "heavy": 64,
    "thrower": 56, "grappler": 60, "spinner": 56,
    "lasher": 57, "bomber": 58, "skater": 57, "ronin": 60,
    "boss_dock_king": 72, "boss_iron_warden": 72, "boss_queen_vex": 72,
    "boss_slag_titan": 72, "boss_kage_viper": 72, "boss_rail_crusher": 72,
    "boss_dr_volt": 72, "boss_lord_kronos": 72,
}

BOSSES = [name for name in ENEMIES if name.startswith("boss_")]

# Raw files are raw/<name>_<sheet>.png, one row of figures each. Except for `misc`,
# the first figure is a neutral stance that sets the sheet's scale and is not packed.
MOVE = ("jab", "cross", "finish", "special")
HERO_MISC = (("idle", 2), ("dive", 1), ("grab", 1), ("throw", 2), ("hurt", 1))
ENEMY_MISC = (("idle", 2), ("hurt", 1))
ENEMY_SHEETS = {
    "brawler": {"walk": 6, "attack": 4},
    "dasher": {"walk": 6, "attack": 4},
    "blocker": {"walk": 6, "attack": 4},
    "heavy": {"walk": 6, "attack": 4},
    "jumper": {"walk": 4, "air": 3},
    "thrower": {"walk": 6, "attack": 4},
    "grappler": {"walk": 6, "attack": 4},
    "spinner": {"walk": 6, "attack": 4},
    "boss_dock_king": {"walk": 6, "attack": 4, "air": 3},
    "boss_iron_warden": {"walk": 6, "attack": 4, "air": 3},
    "boss_queen_vex": {"walk": 6, "attack": 4, "air": 3},
    "boss_slag_titan": {"walk": 6, "attack": 4, "air": 3},
    "boss_kage_viper": {"walk": 6, "attack": 4, "air": 3},
    "boss_rail_crusher": {"walk": 6, "attack": 4, "air": 3},
    "boss_dr_volt": {"walk": 6, "attack": 4, "air": 3},
    "boss_lord_kronos": {"walk": 6, "attack": 4, "air": 3},
}
AIRBORNE = ("dive", "air")
# Characters whose two raw idle poses are different stances: keep one and breathe from it.
STANCE = {"goran": 0, "boss_dock_king": 1, "boss_iron_warden": 1, "boss_queen_vex": 1}
COLORS = 64

# Bosses drawn as raw/<name>_sheet.png: a 4x6 grid, addressed here as (row, column).
# Animations named after an enemy mode replace the shared attack frames for that move.
GRID = (4, 6)
WALK = [(1, column) for column in range(6)]
GRID_SHEETS = {
    "boss_dr_volt": {
        "attack": [(2, 0), (2, 1), (2, 3), (2, 2)], "air": [(3, 0), (3, 1), (3, 4)],
        "throw": [(2, 4), (2, 5)], "blink": [(0, 4), (3, 5)],
    },
    "boss_kage_viper": {
        "attack": [(2, 0), (2, 1), (2, 2), (2, 3)], "air": [(3, 0), (3, 1), (3, 4)],
        "dash": [(2, 4), (2, 5)],
    },
    "boss_lord_kronos": {
        "attack": [(2, 0), (2, 1), (2, 2), (2, 3)], "air": [(3, 0), (3, 1), (3, 4)],
        "throw": [(2, 4), (2, 5)], "roar": [(0, 4), (0, 5)],
    },
    "boss_slag_titan": {
        "attack": [(2, 0), (2, 2), (2, 3), (2, 1)], "air": [(3, 0), (3, 1), (2, 5)],
        "throw": [(0, 4), (0, 5)],
    },
}
# Enemies drawn as a 3x4 raw/<name>_move.png and a 2x4 raw/<name>_fight.png grid.
# The first figure of each is the neutral stance that sets that sheet's scale.
MOVE_GRID, FIGHT_GRID = (3, 4), (2, 4)
PAIRED = ("lasher", "bomber", "skater", "ronin")
# Rows of raw/chain_sheet.png as (top, bottom, x spans to keep): the grip and spare links are cut away.
CHAIN = ((30, 146, ((190, 482),)), (600, 720, ((204, 516), (1291, 1506))), (435, 521, ((204, 516), (1291, 1492))))
CHAIN_SCALE, FIRE_WIDTH = .135, 46
PORTRAIT = 168
CAR_WIDTH, BIKE_SCALE = 216, .11
# Seated heights: a little shorter than each hero stands.
RIDERS = {"rivet": 44, "nika": 43, "goran": 49}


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


def figures(image, count, axis=0):
    """Split a sheet into its `count` largest figures, ordered along `axis`.

    Loose details (hair tips, shields, flames) join the nearest figure.
    """
    found = sorted(blobs(image), key=lambda blob: len(blob[0]), reverse=True)
    if len(found) < count:
        raise ValueError(f"Expected {count} figures, found {len(found)}")

    def center(blob):
        left, top, right, bottom = blob[1]
        return (left+right) / 2, (top+bottom) / 2

    main = sorted(found[:count], key=lambda blob: center(blob)[axis])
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


def center_y(art):
    rows = [i // art.width for i, a in enumerate(art.getchannel("A").tobytes()) if a]
    return sum(rows) / len(rows)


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
    if anim in ("hurt", "dash"):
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


def grid_cells(image, rows, columns, loose=True):
    """Every figure of a grid sheet, with the loose effects that fall in its cell unless `loose` is off."""
    masks, largest = {}, {}
    for pixels, (left, top, right, bottom) in blobs(image):
        if len(pixels) <= 12:
            continue
        cell = ((top+bottom) * rows // (2*image.height), (left+right) * columns // (2*image.width))
        if not loose:
            if len(pixels) < largest.get(cell, 0):
                continue
            largest[cell] = len(pixels)
            masks.pop(cell, None)
        mask = masks.setdefault(cell, bytearray(image.width * image.height))
        for i in pixels:
            mask[i] = 255
    cells = {}
    for cell, mask in masks.items():
        part = Image.composite(image, Image.new("RGBA", image.size), Image.frombytes("L", image.size, bytes(mask)))
        cells[cell] = part.crop(part.getbbox())
    return cells


def outline(art):
    """Darken the silhouette's rim, leaving bright effects glowing."""
    alpha = art.getchannel("A")
    inner = ImageOps.expand(alpha, border=1).filter(ImageFilter.MinFilter(3)).crop((1, 1, art.width+1, art.height+1))
    out = art.copy()
    pixels = out.load()
    for y in range(art.height):
        for x in range(art.width):
            r, g, b, a = pixels[x, y]
            if a and not inner.getpixel((x, y)) and r*.3 + g*.59 + b*.11 < 150:
                pixels[x, y] = (r*2//5, g*2//5, b*2//5, a)
    return out


def cut(art, scale, cutoff=160):
    """Nearest-neighbor reduction to the game's pixel grid."""
    size = (max(1, round(art.width*scale)), max(1, round(art.height*scale)))
    part = alpha_frame(art.resize(size, Image.Resampling.NEAREST), cutoff)
    return part.crop(part.getbbox())


def open_raw(filename):
    with Image.open(ROOT / "raw" / filename) as source:
        return alpha_frame(source.convert("RGBA"), 160)


def grid_animations(name, height):
    cells = grid_cells(open_raw(f"{name}_sheet.png"), *GRID)
    layout = {"walk": WALK, "idle": [(0, 0), (0, 1)], "hurt": [(3, 2)], "down": [(3, 3)], **GRID_SHEETS[name]}
    scale = height / cells[0, 0].height
    return {anim: [(outline(cut(cells[cell], scale)), 0) for cell in picks] for anim, picks in layout.items()}


def paired_animations(name, height):
    def cells(sheet, grid):
        found = grid_cells(open_raw(f"{name}_{sheet}.png"), *grid, loose=False)
        scale = height / found[0, 0].height
        return [(outline(cut(found[row, column], scale)), 0) for row in range(grid[0]) for column in range(grid[1])]

    idle, breath, hurt, down, *walk = cells("move", MOVE_GRID)
    return {"walk": walk, "attack": cells("fight", FIGHT_GRID)[1:], "idle": [idle, breath], "hurt": [hurt], "down": [down]}


def build_enemy_fx():
    """The lasher's chain at three lengths and the bomber's ground fire, as [x, y, w, h, anchor x, anchor y]."""
    raw = open_raw("chain_sheet.png")
    chain = []
    for top, bottom, spans in CHAIN:
        art = Image.new("RGBA", (sum(right - left for left, right in spans), bottom - top))
        x = 0
        for left, right in spans:
            art.paste(raw.crop((left, top, right, bottom)), (x, 0))
            x += right - left
        # Lift the steel so the links read against the night streets.
        art = Image.merge("RGBA", [band.point(lambda v: min(255, round(v*1.7))) for band in art.split()])
        art = shrink(art, CHAIN_SCALE)
        chain.append((art, 0, round(center_y(art.crop((0, 0, 4, art.height))))))
    cells = grid_cells(open_raw("fire_sheet.png"), 2, 4)
    scale = FIRE_WIDTH / cells[0, 1].width
    fire = [cut(cells[row, column], scale) for row in range(2) for column in range(4)]
    fire = [(art, art.width // 2, art.height - 4) for art in fire]

    rows, metadata, y = {"chain": chain, "fire": fire}, {}, 0
    sheet = Image.new("RGBA", (max(sum(art.width + 2 for art, *_ in row) for row in rows.values()),
                               sum(max(art.height for art, *_ in row) + 2 for row in rows.values())))
    for name, row in rows.items():
        colors, x = palette([art for art, *_ in row]), 0
        for art, ax, ay in row:
            sheet.paste(quantize(art, colors), (x, y))
            metadata.setdefault(name, []).append([x, y, art.width, art.height, ax, ay])
            x += art.width + 2
        y += max(art.height for art, *_ in row) + 2
    sheet.save(ROOT / "sprites" / "enemy_fx.png", optimize=True)
    return metadata


def key_black(art):
    """Clear the flat black backdrop connected to the border of an opaque portrait."""
    if art.getchannel("A").getextrema()[0] < 255:
        return art
    dark = art.convert("RGB").point(lambda v: 0 if v <= 12 else 255).convert("L").point(lambda v: 0 if v else 255)
    flood = ImageOps.expand(dark, border=1, fill=255)
    ImageDraw.floodfill(flood, (0, 0), 128)
    out = art.copy()
    out.putalpha(flood.crop((1, 1, art.width+1, art.height+1)).point(lambda v: 0 if v == 128 else 255))
    return Image.composite(out, Image.new("RGBA", out.size), out.getchannel("A"))


def build_boss_portraits():
    strip = Image.new("RGBA", (PORTRAIT * len(BOSSES), PORTRAIT))
    for i, name in enumerate(BOSSES):
        art = key_black(open_raw(f"{name}_portrait.png"))
        art = alpha_frame(art.resize((PORTRAIT, PORTRAIT), Image.Resampling.NEAREST), 160)
        strip.paste(quantize(art, palette([art])), (i*PORTRAIT, 0))
    strip.save(ROOT / "sprites" / "boss_portraits.png", optimize=True)
    return [[i*PORTRAIT, 0, PORTRAIT, PORTRAIT] for i in range(len(BOSSES))]


def save_strip(frames, path, anchor):
    """Equal cells, each frame resting on the floor with `anchor(art, cell width)` as its left edge."""
    width = max(art.width for art in frames) + 4
    height = max(art.height for art in frames) + 1
    strip = Image.new("RGBA", (width * len(frames), height))
    colors = palette(frames)
    for i, art in enumerate(frames):
        strip.paste(quantize(art, colors), (i*width + anchor(art, width), height - art.height))
    strip.save(path, optimize=True)


def rock(art, lift):
    """Sink (positive) or raise the car body on its suspension while the wheels stay put."""
    split = art.height // 2
    out = art.copy()
    if lift > 0:
        out.paste((0, 0, 0, 0), (0, 0, art.width, split))
        out.paste(art.crop((0, 0, art.width, split)), (0, lift))
    elif lift < 0:
        out = Image.new("RGBA", (art.width, art.height - lift))
        out.paste(art.crop((0, 0, art.width, split)), (0, 0))
        out.paste(art.crop((0, split - 1, art.width, split)).resize((art.width, -lift)), (0, split))
        out.paste(art.crop((0, split, art.width, art.height)), (0, split - lift))
    return out


def build_car():
    """Five damage states, each with four suspension frames; the raw art faces left."""
    parts = [art for art, _ in figures(open_raw("bonus_car_sheet.png"), 5, axis=1)]
    scale = CAR_WIDTH / parts[0].width
    states = [outline(cut(art, scale).transpose(Image.Transpose.FLIP_LEFT_RIGHT)) for art in parts]
    save_strip([rock(art, lift) for art in states for lift in (0, 1, -1, 2)],
               ROOT / "sprites" / "bonus_car.png", lambda art, width: (width - art.width) // 2)


def key_screen(path):
    """Cut art off a flat chroma screen, shaving the blended rim so no screen color survives."""
    with Image.open(path) as source:
        image = source.convert("RGB")
    screen = image.getpixel((0, 0))
    difference = ImageChops.difference(image, Image.new("RGB", image.size, screen)).split()
    far = ImageChops.lighter(ImageChops.lighter(*difference[:2]), difference[2])
    out = image.convert("RGBA")
    out.putalpha(far.point(lambda v: 255 if v > 90 else 0).filter(ImageFilter.MinFilter(5)))
    return Image.composite(out, Image.new("RGBA", out.size), out.getchannel("A"))


def build_bike():
    """Riderless frames: 4 cruise, 4 boost, 4 rival cruise (kept from the packed strip), 1 lane change."""
    art = key_screen(ROOT / "raw" / "bonus_hoverbike.png")
    art = art.crop(art.getbbox())
    # The exhaust is the only blue-white paint behind the nozzles.
    nozzle = round(art.width * .225)
    flame = Image.new("L", art.size)
    flame.putdata([255 if i % art.width < nozzle and a and b > 170 and (b - r > 60 or min(g, b) > 235) else 0
                   for i, (r, g, b, a) in enumerate(zip(*[iter(art.tobytes())] * 4))])
    fire = Image.composite(art, Image.new("RGBA", art.size), flame)
    body = Image.composite(Image.new("RGBA", art.size), art, flame)
    left = fire.getbbox()[0]
    fire = fire.crop((left, 0, nozzle, art.height))

    def bike(stretch):
        length = round(fire.width * stretch)
        start = min(0, nozzle - length)
        frame = Image.new("RGBA", (art.width - start, art.height))
        frame.alpha_composite(fire.resize((length, art.height), Image.Resampling.NEAREST), (nozzle - length - start, 0))
        frame.alpha_composite(body, (-start, 0))
        return outline(shrink(frame, BIKE_SCALE))

    cruise = [bike(stretch) for stretch in (1, .7, .85, 1.15)]
    boost = [bike(stretch) for stretch in (1.7, 1.45, 1.85, 1.55)]
    path = ROOT / "sprites" / "bonus_hoverbike.png"
    with Image.open(path) as source:
        strip = source.convert("RGBA")
    width, height = strip.width // 13, strip.height
    colors = palette(cruise + boost)
    frames = [quantize(frame, colors) for frame in cruise + boost]
    # The lane change lifts the nose, pivoting on the saddle so the rider stays seated.
    level = frames[0]
    saddle = level.width - round(body.width * .75 * BIKE_SCALE)
    tilted = level.transform((level.width, level.height + 4), Image.Transform.AFFINE,
                             (1, 0, 0, .08, 1, -.08 * saddle - 4), Image.Resampling.NEAREST)
    for i, frame in zip((*range(8), 12), frames + [tilted.crop(tilted.getbbox())]):
        cell = Image.new("RGBA", (width, height))
        cell.paste(frame, (width - 2 - frame.width, height - frame.height))
        strip.paste(cell, (i * width, 0))
    strip.save(path, optimize=True)


def build_riders():
    for name, height in RIDERS.items():
        art = key_screen(ROOT / "raw" / f"bonus_rider_{name}.png")
        art = art.crop(art.getbbox())
        art = outline(shrink(art, height / art.height))
        quantize(art, palette([art])).save(ROOT / "sprites" / f"bonus_rider_{name}.png", optimize=True)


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
    build = paired_animations if name in PAIRED else grid_animations if name in GRID_SHEETS else animations
    anims = build(name, height)
    colors = palette([art for frames in anims.values() for art, _ in frames])
    anims = {anim: [(quantize(art, colors), lift) for art, lift in frames] for anim, frames in anims.items()}
    # The supplied sheets have hit reactions but no lying frames. Bake that pose from the reaction.
    anims.setdefault("down", [(anims["hurt"][0][0].transpose(Image.Transpose.ROTATE_90), 0)])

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
    for name, height in (HEROES | ENEMIES).items():
        if any((ROOT / "raw" / f"{name}_{sheet}.png").exists() for sheet in ("walk", "sheet", "move")):
            manifest[name] = build_sheet(name, height)
        elif name in manifest:
            print(f"Keeping existing {name}: no raw art")
        else:
            raise FileNotFoundError(f"No raw art for {name}")
    if (ROOT / "raw" / "portraits.png").exists():
        manifest["portraits"] = build_portraits()
    if all((ROOT / "raw" / f"{name}_portrait.png").exists() for name in BOSSES):
        manifest["boss_portraits"] = build_boss_portraits()
    if all((ROOT / "raw" / f"{name}_sheet.png").exists() for name in ("chain", "fire")):
        manifest["enemy_fx"] = build_enemy_fx()
    if (ROOT / "raw" / "bonus_car_sheet.png").exists():
        build_car()
    if (ROOT / "raw" / "bonus_hoverbike.png").exists():
        build_bike()
    if all((ROOT / "raw" / f"bonus_rider_{name}.png").exists() for name in RIDERS):
        build_riders()
    (ROOT / "sprites" / "manifest.json").write_text(
        re.sub(r"\[[\d\s,]+\]", lambda m: "[" + ", ".join(re.findall(r"\d+", m[0])) + "]",
               json.dumps(manifest, indent=2)) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
