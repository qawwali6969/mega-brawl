import json
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter


ROOT = Path(__file__).resolve().parent / "sprites"
INK = "#170e25"
SHADOW = "#090716"
RANKS = {
    "D": ("#344457", "#8298ae", "#ccd9df", "#e5f2f2", "#a4c1d4", "#586b85"),
    "C": ("#57342e", "#cb7b4c", "#ffd48e", "#effff0", "#70ddd6", "#317a9a"),
    "B": ("#154635", "#45ae76", "#b2f383", "#f6ffc1", "#6ee26d", "#248056"),
    "A": ("#253b88", "#557fec", "#f7c858", "#fffbd2", "#8de9ff", "#407de7"),
    "S": ("#7c3029", "#e87832", "#ffdd66", "#fffbd0", "#ffc449", "#d35b24"),
    "SS": ("#851d44", "#f24c50", "#ffc75c", "#fffbe3", "#ff9d35", "#ec3847"),
    "SSS": ("#612785", "#c747b6", "#ffe57d", "#fffbdc", "#ffbe5e", "#dc4eda"),
}
LETTERS = {
    "D": ("####.", "##.##", "##.##", "##.##", "##.##", "##.##", "##.##", "####."),
    "C": (".####", "##.##", "##...", "##...", "##...", "##...", "##.##", ".####"),
    "B": ("####.", "##.##", "##.##", "####.", "##.##", "##.##", "##.##", "####."),
    "A": (".###.", "##.##", "##.##", "##.##", "#####", "##.##", "##.##", "##.##"),
    "S": (".####", "##...", "##...", ".###.", "...##", "...##", "...##", "####."),
}
DIGITS = (
    (".####.", "######", "##..##", "##..##", "##..##", "##..##", "##..##", "##..##", "######", ".####."),
    ("..##..", ".###..", "####..", "..##..", "..##..", "..##..", "..##..", "..##..", ".####.", ".####."),
    (".####.", "######", "##..##", "....##", "...##.", "..##..", ".##...", "##....", "######", "######"),
    ("#####.", "######", "....##", "...##.", "..###.", "...###", "....##", "....##", "######", "#####."),
    ("...##.", "..###.", ".####.", "##.##.", "##.##.", "######", "######", "...##.", "...##.", "...##."),
    ("######", "######", "##....", "##....", "#####.", "....##", "....##", "##..##", "######", ".####."),
    (".####.", "######", "##....", "##....", "#####.", "######", "##..##", "##..##", "######", ".####."),
    ("######", "######", "....##", "...##.", "...##.", "..##..", "..##..", ".##...", ".##...", ".##..."),
    (".####.", "######", "##..##", "##..##", ".####.", "######", "##..##", "##..##", "######", ".####."),
    (".####.", "######", "##..##", "##..##", "######", ".#####", "....##", "....##", "######", ".####."),
)
HITS = (
    "#.#.###.###..##",
    "#.#..#...#..#..",
    "###..#...#...#.",
    "#.#..#...#....#",
    "#.#.###..#..##.",
)


def beveled(image, glyphs, x, y, palette, pitch=0, italic=False):
    mask = Image.new("L", image.size)
    for i, rows in enumerate(glyphs):
        for dy, row in enumerate(rows):
            for dx, pixel in enumerate(row):
                if pixel == "#":
                    mask.putpixel((x + i * pitch + dx + (italic and dy < 4), y + dy), 255)
    edge = mask.filter(ImageFilter.MaxFilter(3))
    image.paste(SHADOW, (1, 1, image.width + 1, image.height + 1), edge)
    image.paste(INK, (0, 0, *image.size), edge)
    draw = ImageDraw.Draw(image)
    for dy in range(y, y + len(glyphs[0])):
        for dx in range(image.width):
            if mask.getpixel((dx, dy)):
                if not mask.getpixel((dx, dy - 1)):
                    color = palette[0]
                elif not mask.getpixel((dx, dy + 1)):
                    color = palette[-1]
                else:
                    color = palette[1 + (dy - y - 1) * (len(palette) - 2) // len(glyphs[0])]
                draw.point((dx, dy), fill=color)


def badge(rank, palette):
    dark, edge, trim, shine, light, low = palette
    art = Image.new("RGBA", (31, 16))
    draw = ImageDraw.Draw(art)
    draw.polygon([(5, 1), (26, 1), (30, 5), (30, 11), (26, 15), (5, 15), (1, 11), (1, 5)], fill=SHADOW)
    draw.polygon([(4, 0), (25, 0), (29, 4), (29, 10), (25, 14), (4, 14), (0, 10), (0, 4)], fill=INK)
    draw.polygon([(5, 1), (24, 1), (28, 5), (28, 9), (24, 13), (5, 13), (1, 9), (1, 5)], fill=dark)
    draw.line([(2, 5), (6, 1), (23, 1), (27, 5)], fill=trim)
    draw.line([(2, 9), (6, 13), (23, 13), (27, 9)], fill=edge)
    draw.line([(2, 7), (7, 2), (22, 2), (27, 7)], fill=edge)
    beveled(art, [LETTERS[letter] for letter in rank], (31 - (7 * len(rank) - 2)) // 2, 3,
            (shine, light, trim, low), pitch=7)
    for x in (3, 27) if rank == "SSS" else (4, 25):
        draw.polygon([(x, 5), (x + 2, 7), (x, 9), (x - 2, 7)], fill=edge)
        draw.point((x, 6), fill=trim)
        draw.point((x, 7), fill=shine)
    if rank.startswith("S"):
        draw.line([(6, 11), (4, 11), (2, 9)], fill=low)
        draw.line([(23, 3), (25, 3), (27, 5)], fill=shine)
    if len(rank) > 1:
        draw.line([(5, 12), (8, 12)], fill=trim)
        draw.line([(21, 12), (24, 12)], fill=trim)
    if rank == "SSS":
        for x, y in ((1, 3), (28, 11)):
            draw.line([(x - 1, y), (x + 1, y)], fill="#ff9bf0")
            draw.line([(x, y - 1), (x, y + 1)], fill="#dcbaff")
            draw.point((x, y), fill=shine)
    return art


def digit(rows):
    art = Image.new("RGBA", (10, 14))
    beveled(art, [rows], 1, 1, ("#fffada", "#ffd675", "#f6a447", "#d66b31", "#943b33"), italic=True)
    return art


def label():
    art = Image.new("RGBA", (21, 12))
    draw = ImageDraw.Draw(art)
    draw.polygon([(4, 0), (20, 0), (20, 7), (16, 11), (0, 11), (0, 4)], fill=INK)
    draw.polygon([(4, 1), (19, 1), (19, 7), (16, 10), (1, 10), (1, 4)], fill="#43324e")
    beveled(art, [HITS], 2, 2, ("#fff8db", "#fbcc86", "#df9658", "#b36053"), italic=True)
    draw.line([(2, 10), (15, 10)], fill="#b97557")
    draw.line([(4, 9), (13, 9)], fill="#eab66c")
    return art


def main():
    badges = [(f"rank_{rank}", badge(rank, palette)) for rank, palette in RANKS.items()]
    labels = [(f"digit_{i}", digit(rows)) for i, rows in enumerate(DIGITS)] + [("label_HITS", label())]
    sheet = Image.new("RGBA", (32 * len(badges), 32))
    frames = {}
    for y, sprites in ((0, badges), (17, labels)):
        x = 0
        for name, art in sprites:
            sheet.paste(art, (x, y))
            frames[name] = [x, y, *art.size]
            x += art.width + 1
    sheet.save(ROOT / "combo.png", optimize=True)

    manifest = ROOT / "manifest.json"
    sheets = json.loads(manifest.read_text())
    sheets["combo"] = frames
    manifest.write_text(re.sub(r"\[[\d\s,]+\]", lambda m: "[" + ", ".join(re.findall(r"\d+", m[0])) + "]",
                               json.dumps(sheets, indent=2)) + "\n")


if __name__ == "__main__":
    main()
