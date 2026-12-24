"""Cut the generated landmark art into game-size sprite strips.

raw/landmark_<stage>_<index>.png is one set piece on a black or transparent backdrop. It is keyed,
reduced to the game's pixel grid and, where the piece moves or blinks, turned into a strip of equal
frames in sprites/landmarks/. Run gen_art.py afterwards to pack them.
"""
import json

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from prepare_sprites import ROOT
from px import ink

RAW = ROOT / "raw"
OUT = ROOT / "sprites" / "landmarks"
# Largest width and height of each piece in game pixels; 120 rows stay clear of the HUD.
SIZES = {
    "0_0": (140, 120), "0_1": (80, 120), "1_0": (96, 126), "1_1": (96, 40),
    "2_0": (50, 120), "2_1": (148, 60), "3_0": (116, 112), "3_1": (101, 120),
    "4_0": (60, 120), "4_1": (141, 120), "5_0": (80, 120), "5_1": (136, 112),
    "6_0": (112, 100), "6_1": (80, 118), "7_0": (72, 120), "7_1": (80, 120),
}


def key(name):
    """The raw art with its backdrop and glow halo removed."""
    art = np.array(Image.open(RAW / f"landmark_{name}.png").convert("RGBA"))
    if art[..., 3].min() < 255:
        art[..., 3] = np.where(art[..., 3] >= 200, 255, 0)
    else:
        # Flood the black backdrop from the border, then clear large pockets enclosed by trusses.
        dark = Image.fromarray(np.where(art[..., :3].max(-1) <= 8, 255, 0).astype(np.uint8))
        flood = Image.new("L", (dark.width + 2, dark.height + 2), 255)
        flood.paste(dark, (1, 1))
        ImageDraw.floodfill(flood, (0, 0), 128)
        # Only pockets wide enough to survive erosion are gaps; smaller ones are shading.
        while True:
            seeds = np.argwhere(np.array(flood.filter(ImageFilter.MinFilter(5))) == 255)
            if not len(seeds):
                break
            y, x = seeds[0]
            ImageDraw.floodfill(flood, (int(x), int(y)), 128)
        art[..., 3] = np.where(np.array(flood)[1:-1, 1:-1] == 128, 0, 255)
    art[art[..., 3] == 0] = 0
    return Image.fromarray(art)


def reduce(art, size, coverage=110):
    """Box-filter the colour of the covered pixels only, so the backdrop never bleeds into edges."""
    a = np.array(art).astype(float)
    a[..., :3] *= a[..., 3:] / 255
    bands = [np.array(Image.fromarray(a[..., i].astype(np.float32), "F").resize(size, Image.Resampling.BOX))
             for i in range(4)]
    alpha = bands[3]
    out = np.zeros((size[1], size[0], 4), np.uint8)
    for i in range(3):
        out[..., i] = np.clip(bands[i] * 255 / np.maximum(alpha, 1), 0, 255)
    out[..., 3] = np.where(alpha >= coverage, 255, 0)
    out[out[..., 3] == 0] = 0
    return Image.fromarray(out)


def finish(frames, colors=56):
    """One shared palette per piece, so colours don't shimmer between frames; then a dark rim."""
    strip = Image.new("RGBA", (sum(f.width for f in frames), frames[0].height))
    for i, frame in enumerate(frames):
        strip.paste(frame, (i * frame.width, 0))
    rgb = strip.convert("RGB").filter(ImageFilter.UnsharpMask(1, 60, 2))
    rgb = rgb.quantize(colors, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    out = rgb.convert("RGBA")
    out.putalpha(strip.getchannel("A"))
    out = np.array(out)
    out[out[..., 3] == 0] = 0
    width = frames[0].width
    return [ink(Image.fromarray(out[:, i * width:(i + 1) * width])) for i in range(len(frames))]


def shrink(name, arts):
    """Game-size copies of same-canvas raw frames, cropped to the first one's bounds."""
    box = arts[0].getbbox()
    width, height = SIZES[name]
    scale = min(width / (box[2] - box[0]), height / (box[3] - box[1]))
    size = (round((box[2] - box[0]) * scale), round((box[3] - box[1]) * scale))
    out = []
    for art in arts:
        # A one-pixel margin leaves room for the rim.
        frame = Image.new("RGBA", (size[0] + 2, size[1] + 2))
        frame.paste(reduce(art.crop(box), size), (1, 1))
        out.append(frame)
    return out


def widen(art, box, extra):
    """Stretch a blank sign or screen around its middle column so that a label fits."""
    x0, y0, x1, y1 = box
    middle = (x1 - x0) // 2
    plate = art.crop(box)
    out = art.copy()
    left = x0 - extra // 2
    out.paste(plate.crop((0, 0, middle, y1 - y0)), (left, y0))
    out.paste(plate.crop((middle, 0, middle + 1, y1 - y0)).resize((extra + 1, y1 - y0)), (left + middle, y0))
    out.paste(plate.crop((middle, 0, x1 - x0, y1 - y0)), (left + middle + extra, y0))
    return out


def relight(art, box, gain, lit=lambda r, g, b: r > 110):
    """Scale the brightness of the glowing pixels inside `box`."""
    a = np.array(art)
    x0, y0, x1, y1 = box
    part = a[y0:y1, x0:x1]
    r, g, b = (part[..., i].astype(int) for i in range(3))
    mask = lit(r, g, b) & (part[..., 3] > 0)
    part[..., :3][mask] = np.clip(part[..., :3][mask] * np.array(gain), 0, 255)
    return Image.fromarray(a)


def lamp(art, box, color, core=None):
    out = art.copy()
    paint = ImageDraw.Draw(out)
    paint.ellipse(box, fill=color)
    if core:
        x, y = (box[0] + box[2]) // 2, (box[1] + box[3]) // 2
        paint.rectangle((x - 1, y - 1, x, y), fill=core)
    return out


def gears(art):
    """Six steps of a sixth of a turn, which brings the spokes back onto themselves."""
    wheels = ((371, 325, 205, -1), (716, 370, 172, 1))
    a = np.array(art)
    y, x = np.mgrid[:art.height, :art.width]
    reach = [np.hypot(x - cx, y - cy) / r for cx, cy, r, _ in wheels]
    # Pipes and braces stand in front of the wheels.
    front = (y >= 540) | (x < 178) | (x > 858)
    front |= (x >= 278) & (x < 380) & (y >= 330)
    front |= (x >= 688) & (x < 776) & (y >= 408)
    frames = [art]
    for step in range(1, 6):
        out = a.copy()
        for i, (cx, cy, _, way) in enumerate(wheels):
            turned = np.array(art.rotate(way * step * 10, Image.Resampling.NEAREST, center=(cx, cy)))
            mask = (reach[i] <= 1) & (reach[i] <= reach[1 - i]) & ~front
            out[mask] = turned[mask]
        frames.append(Image.fromarray(out))
    return frames


def pieces():
    """Every strip as name -> frames of one size."""
    raw = {name: key(name) for name in SIZES}
    art = {name: shrink(name, [raw[name]])[0] for name in SIZES}
    out = {}

    crane = finish([art["0_0"]])[0]
    hanging = (73, 37, crane.width, 70)
    out["0_0_load"] = [crane.crop(hanging)]
    crane.paste((0, 0, 0, 0), hanging)
    out["0_0"] = [lamp(crane, (93, 1, 98, 6), c) for c in ("#ff5a5a", "#7a2c3c")]

    tower = widen(art["0_1"], (16, 93, 39, 105), 18)
    room = (15, 15, 40, 25)
    out["0_1"] = finish([relight(tower, room, (1.5, 1.7, 1.1), lambda r, g, b: r > 80), relight(tower, room, (.55, .55, .7), lambda r, g, b: r > 80)])
    beams = []
    for length in (18, 34, 50, 66):
        beam = Image.new("RGBA", (66, 17))
        paint = ImageDraw.Draw(beam)
        paint.polygon([(0, 7), (length - 1, 8 - length // 9), (length - 1, 8 + length // 9), (0, 9)], fill=(255, 242, 180, 56))
        paint.line((0, 8, length // 2, 8), fill=(255, 250, 220, 96))
        beams.append(beam)
    out["0_1_beam"] = beams

    board = art["1_0"]
    wide = Image.new("RGBA", (board.width + 18, board.height + 7))
    head = Image.new("RGBA", (board.width, 62))
    head.paste(board.crop((0, 0, board.width, 34)), (0, 0))
    head.paste(board.crop((0, 33, board.width, 34)).resize((board.width, 7)), (0, 34))
    head.paste(board.crop((0, 34, board.width, 55)), (0, 41))
    head = widen(Image.fromarray(np.pad(np.array(head), ((0, 0), (9, 9), (0, 0)))), (9, 0, 9 + board.width, 62), 18)
    wide.paste(head, (0, 0))
    wide.paste(board.crop((0, 55, board.width, board.height)), (9, 62))
    # Shorten the post so the header clears the HUD.
    wide = Image.fromarray(np.delete(np.array(wide), slice(76, 90), axis=0))
    out["1_0"] = finish([wide])

    # The train runs behind a bay built from the departure board's own riveted post.
    post = board.crop((36, 62, 52, 118))
    bay = Image.new("RGBA", (190, 46))
    rail = post.transpose(Image.Transpose.ROTATE_90)
    for x in range(0, 190, rail.width):
        bay.paste(rail.crop((0, 2, rail.width, 8)), (x, 0))
        bay.paste(rail.crop((0, 2, rail.width, 8)), (x, 40))
    for x in (0, 58, 116, 174):
        bay.alpha_composite(post.crop((0, 0, 16, 46)), (x, 0))
    out["1_1"] = finish([bay])
    out["1_1_car"] = finish([art["1_1"]])

    mast = finish([art["2_0"]])[0]
    out["2_0"] = [lamp(mast, (13, 1, 18, 6), "#ff5a5a", "#fff0d0"), lamp(mast, (14, 2, 17, 5), "#7a2c3c")]

    chopper = finish([art["2_1"]])[0]
    blades = []
    for reach in (1, .66, .3):
        frame = chopper.copy()
        for x0, x1 in ((0, 53), (64, 125)):
            edge = x0 if x0 == 0 else x1
            cut = round((x1 - x0) * (1 - reach))
            if cut:
                frame.paste((0, 0, 0, 0), (edge if x0 == 0 else edge - cut, 0, edge + cut if x0 == 0 else edge, 10))
        blades.append(frame)
    out["2_1"] = blades

    out["3_0"] = finish(shrink("3_0", gears(raw["3_0"])))

    pour = art["3_1"]
    y, x = np.mgrid[:pour.height, :pour.width]
    flow = []
    for step in range(4):
        a = np.array(pour).astype(float)
        hot = (a[..., 0] > 200) & (a[..., 1] > 90) & (a[..., 3] > 0)
        gain = np.where((y - step * 2 + x // 3) % 8 < 3, 1.22, .9)
        a[..., :3][hot] *= gain[hot][:, None]
        flow.append(Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)))
    out["3_1"] = finish(flow)

    pole = art["4_0"]
    warm = lambda r, g, b: (r > 180) & (b < 140)
    glow = []
    for step in range(4):
        frame = pole
        for i, top in enumerate((13, 37, 62)):
            frame = relight(frame, (0, top, 13, top + 25), (1.15, 1.25, 1) if (step + i) % 4 < 2 else (.82, .72, .8), warm)
        for i, sign in enumerate(((21, 11, 43, 25), (21, 26, 38, 51), (21, 52, 39, 66), (21, 67, 31, 94))):
            if (step + i) % 4 == 0:
                frame = relight(frame, sign, (.55, .55, .6), lambda r, g, b: (r > 60) | (b > 90))
        glow.append(frame)
    out["4_0"] = finish(glow)

    arch = art["4_1"]
    face = (44, 3, 90, 38)
    out["4_1"] = finish([arch, relight(arch, face, (1.25, 1.35, 1.2), lambda r, g, b: (r > 200) & (g > 120))])
    out["5_0"] = finish([art["5_0"]])

    gantry = finish([widen(art["5_1"], (46, 4, 93, 19), 4)])[0]
    signals = []
    for colors in (("#ff5a5a", "#1f4a3c"), ("#4a1c2c", "#76f3aa")):
        frame = gantry
        for x, color in zip((31, 103), colors):
            frame = lamp(frame, (x, 8, x + 4, 12), color)
        signals.append(frame)
    out["5_1"] = signals

    out["6_0"] = finish([widen(art["6_0"], (40, 29, 75, 50), 8)])
    rng = np.random.default_rng(6)
    arcs = []
    for _ in range(3):
        frame = Image.new("RGBA", (38, 22))
        paint = ImageDraw.Draw(frame)
        path = [(0, 11)] + [(x, int(rng.integers(3, 19))) for x in range(6, 34, 6)] + [(37, 11)]
        paint.line(path, fill=(98, 238, 176, 150), width=3)
        paint.line(path, fill=(241, 255, 210, 255), width=1)
        arcs.append(frame)
    out["6_0_arc"] = arcs

    tank = finish([widen(art["6_1"], (23, 96, 48, 108), 14)])[0]
    bubbles = []
    for step in range(8):
        frame = tank.copy()
        paint = ImageDraw.Draw(frame)
        for i in range(9):
            x, y = 19 + i * 17 % 30, 73 - (step * 7 + i * 23) % 54
            paint.rectangle((x, y, x + (i % 3 == 0), y + (i % 3 == 0)), fill="#d8ffe8")
        bubbles.append(frame)
    out["6_1"] = bubbles

    glass = finish([art["7_0"]])[0]
    sand = []
    for step in range(4):
        frame = glass.copy()
        paint = ImageDraw.Draw(frame)
        for y in range(40 + step, 66, 4):
            paint.point((37, y), fill="#fffbe0")
        x, y = ((14, 20), (56, 34), (16, 72), (54, 88))[step]
        paint.line((x - 2, y, x + 2, y), fill="#fff0bc")
        paint.line((x, y - 2, x, y + 2), fill="#fff0bc")
        sand.append(frame)
    out["7_0"] = sand

    king = finish([art["7_1"]])[0]
    stare = []
    for eyes, glint in (("#ff5a5a", False), ("#ff5a5a", True), ("#a02c3c", False)):
        frame = king.copy()
        paint = ImageDraw.Draw(frame)
        for x in (29, 33):
            paint.line((x, 20, x + 1, 20), fill=eyes)
        if glint:
            paint.line((11, 8, 21, 8), fill="#fff8e0")
            paint.line((16, 3, 16, 13), fill="#fff8e0")
        stare.append(frame)
    out["7_1"] = stare
    return out


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    counts = {}
    for name, frames in pieces().items():
        strip = Image.new("RGBA", (sum(f.width for f in frames), frames[0].height))
        for i, frame in enumerate(frames):
            strip.paste(frame, (i * frame.width, 0))
        strip.save(OUT / f"landmark_{name}.png", optimize=True)
        counts[f"landmark_{name}"] = len(frames)
    (OUT / "manifest.json").write_text(json.dumps(counts, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
