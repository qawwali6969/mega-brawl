"""Pack the transparent QAWWALI boxer, impact and type artwork at game resolution."""

from pathlib import Path

from PIL import Image

ASSETS = Path(__file__).parent
RAW = ASSETS / "raw"


def cut(image, box, size):
    sprite = image.crop(box).resize(size, Image.Resampling.BOX)
    sprite.putalpha(sprite.getchannel("A").point(lambda a: 255 if a >= 128 else 0))
    return sprite


def make_sheet():
    sheet = Image.new("RGBA", (960, 264))
    boxer = Image.open(RAW / "qawwali_boxer.png")
    # Guard, windup, jab, impact, recoil, wink. The punch extends past its cell.
    boxes = [
        (42, 85, 484, 393), (535, 92, 1009, 404), (1065, 78, 1517, 389),
        (19, 532, 526, 928), (562, 567, 983, 904), (1054, 578, 1489, 899),
    ]
    for i, box in enumerate(boxes):
        w, h = (round((box[j + 2] - box[j]) * .3) for j in (0, 1))
        pose = cut(boxer, box, (w, h))
        sheet.paste(pose, (160 * i + (160 - w) // 2, (120 - h) // 2))

    impact = Image.open(RAW / "qawwali_impact.png")
    bursts = [(23, 297, 455, 709), (498, 289, 1042, 719), (1079, 302, 1512, 715)]
    for i, box in enumerate(bursts):
        sheet.paste(cut(impact, box, (240, 144)), (240 * i, 120))

    word = cut(Image.open(RAW / "qawwali_type.png"), (33, 276, 1504, 719), (240, 72))
    sheet.paste(word, (720, 120))
    shine = word.point([min(255, v * 2) for v in range(256)] * 4)
    sheet.paste(shine, (720, 192))

    # One shared palette, reserving index 63 for the transparent background.
    rgb = sheet.convert("RGB")
    poses = rgb.crop((0, 0, 960, 120)).quantize(colors=30)
    effects = rgb.crop((0, 120, 960, 264)).quantize(colors=33)
    palette = Image.new("P", (1, 1))
    palette.putpalette(poses.getpalette()[:90] + effects.getpalette()[:99] + [0, 255, 0])
    indexed = rgb.quantize(palette=palette, dither=Image.Dither.NONE)
    indexed.paste(63, mask=sheet.getchannel("A").point(lambda a: 255 - a))
    return indexed


if __name__ == "__main__":
    make_sheet().save(ASSETS / "sprites" / "qawwali_logo.png", transparency=63)
