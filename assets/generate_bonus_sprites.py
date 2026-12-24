from pathlib import Path

from PIL import Image, ImageDraw


ROOT = Path(__file__).resolve().parent / "sprites"
INK = "#141226"
STEEL = "#535d80"
CHROME = "#b5c5d1"
GLINT = "#f5f5db"
RED = "#d43b52"
LIP = "#ff7760"
MAROON = "#722b46"
GLASS = "#427c9b"
ICE = "#9ef4ee"


def tile(w, h, paint):
    img = Image.new("RGBA", (w, h))
    paint(ImageDraw.Draw(img))
    return img


def coupe(d, damage):
    p, r, l = d.polygon, d.rectangle, d.line
    if damage == 4:
        p([(3, 35), (14, 30), (32, 33), (46, 28), (60, 33), (74, 31),
           (89, 36), (91, 42), (7, 43)], fill=INK)
        p([(9, 35), (23, 33), (35, 37), (48, 31), (61, 37), (75, 33),
           (86, 37), (77, 40), (15, 40)], fill=MAROON)
        l([(14, 36), (34, 39), (49, 34), (71, 39), (80, 37)], fill=LIP)
        r((27, 40, 60, 41), STEEL)
        r((77, 40, 86, 41), CHROME)
        return

    for x in (20, 73):
        d.ellipse((x - 9, 27, x + 9, 45), INK)
        d.ellipse((x - 5, 31, x + 5, 41), STEEL)
        r((x - 2, 34, x + 2, 38), CHROME)
        d.point((x, 35), GLINT)

    roof = 8 if damage < 3 else 17
    p([(4, 23), (19, 20), (28, roof + 5), (37, roof), (59, roof), (68, roof + 4),
       (77, 20), (88, 23), (93, 29), (91, 37), (83, 40), (81, 32),
       (77, 28), (69, 28), (64, 33), (64, 39), (29, 39), (29, 32),
       (24, 28), (16, 28), (11, 33), (11, 38), (3, 36), (2, 29)], fill=INK)
    p([(4, 26), (22, 22), (29, roof + 6), (38, roof + 2), (58, roof + 2),
       (67, roof + 6), (75, 22), (87, 25), (90, 30), (88, 35), (84, 36),
       (81, 29), (76, 26), (69, 26), (64, 29), (62, 36), (31, 36),
       (29, 30), (24, 26), (16, 26), (10, 30), (8, 35), (4, 34)], fill=RED if damage < 3 else MAROON)
    p([(25, 22), (33, roof + 6), (40, roof + 4), (47, roof + 4), (46, 22)], fill=GLASS if damage < 3 else INK)
    p([(49, roof + 4), (59, roof + 4), (65, roof + 8), (71, 22), (48, 22)], fill=GLASS if damage < 2 else INK)
    if damage < 3:
        l([(27, 20), (34, roof + 6), (43, roof + 4)], fill=ICE)
        l([(49, roof + 5), (58, roof + 5), (64, roof + 9)], fill=ICE if damage < 2 else CHROME)
    l([(6, 26), (24, 23), (62, 23), (73, 24), (86, 26)], fill=LIP)
    l([(31, 35), (58, 35), (62, 27)], fill=MAROON)
    l([(32, 26), (31, 32), (35, 36)], fill=MAROON)
    r((33, 26, 39, 27), CHROME)
    r((31, 37, 62, 38), STEEL)
    r((84, 33, 90, 35), CHROME)
    r((85, 27, 89, 29), GLINT)
    r((4, 28, 9, 30), "#ffa15a")

    if damage >= 1:
        l([(55, roof + 5), (57, roof + 8), (54, roof + 10), (58, 22)], fill=GLINT)
        l([(57, roof + 8), (63, roof + 8), (64, 20)], fill=ICE)
        p([(37, 28), (43, 25), (52, 28), (48, 34), (42, 32)], fill=MAROON)
        l([(41, 31), (46, 34), (50, 31)], fill=LIP)
    if damage >= 2:
        p([(64, 24), (70, 16), (83, 19), (88, 24), (75, 22)], fill=INK)
        l([(69, 18), (81, 19), (86, 22)], fill=LIP)
        p([(34, 28), (53, 28), (58, 38), (39, 41), (34, 37)], fill=INK)
        p([(35, 29), (52, 29), (56, 37), (39, 39)], fill=MAROON)
        l([(38, 29), (51, 30), (53, 32)], fill=LIP)
    if damage == 3:
        p([(5, 27), (13, 22), (19, 24), (27, 23), (24, 28),
           (13, 30), (8, 36), (3, 35)], fill=STEEL)
        l([(7, 28), (13, 25), (21, 26)], fill=CHROME)
        r((43, 24, 56, 27), INK)
        r((65, 25, 78, 27), INK)
        l([(67, 25), (73, 25), (77, 27)], fill=CHROME)


def debris(d, part):
    p, r = d.polygon, d.rectangle
    if part < 2:
        p([(1, 4), (12, 2), (15, 6), (12, 11), (2, 12), (0, 8)], fill=INK)
        p([(2, 5), (12, 3), (13, 6), (11, 10), (3, 11)], fill=RED)
        d.line([(3, 5), (11, 4), (12, 6)], fill=LIP)
        if not part:
            r((3, 6, 6, 7), CHROME)
    elif part == 2:
        p([(1, 4), (9, 6), (14, 3), (15, 6), (10, 10), (2, 8)], fill=INK)
        d.line([(2, 6), (9, 8), (14, 5)], fill=CHROME, width=2)
    elif part == 3:
        d.ellipse((2, 1, 13, 12), fill=INK)
        d.ellipse((5, 4, 10, 9), fill=STEEL)
        r((7, 6, 8, 7), CHROME)
    else:
        p([(4, 10), (8, 1), (13, 7)], fill=GLASS)
        d.line([(4, 10), (8, 1), (10, 4)], fill=ICE)


def bike(d, frame):
    p, r, l = d.polygon, d.rectangle, d.line
    rival = frame == 3
    dark, mid, light = ("#832057", "#f84c87", "#ffb059") if rival else ("#275782", "#28bdbe", "#a0ffe2")
    jet = 1 + frame * 4 if not rival else 6
    p([(19, 19), (19 - jet, 22), (14, 23), (11, 25), (20, 24)], fill=mid)
    l([(18 - jet, 22), (19, 22)], fill=light)
    p([(13, 18), (20, 15), (33, 15), (39, 11), (49, 12), (55, 16),
       (53, 22), (43, 25), (20, 25), (14, 23)], fill=INK)
    p([(15, 19), (22, 16), (34, 17), (40, 13), (48, 13), (53, 16),
       (51, 20), (41, 22), (18, 23)], fill=dark)
    p([(24, 17), (34, 18), (42, 14), (48, 14), (52, 17),
       (48, 19), (37, 20), (23, 20)], fill=mid)
    r((46, 16, 51, 17), light)
    r((27, 22, 43, 23), mid)
    r((30, 23, 39, 23), light)
    p([(24, 14), (27, 9), (33, 4), (37, 3), (42, 6), (42, 10), (38, 12),
       (44, 13), (43, 16), (36, 15), (31, 13), (34, 18), (33, 20),
       (28, 19), (25, 16)], fill=INK)
    p([(26, 13), (29, 9), (33, 8), (37, 12), (42, 14), (38, 14),
       (33, 11), (30, 13), (31, 17), (28, 17)], fill=mid)
    p([(33, 6), (36, 4), (39, 5), (41, 7), (40, 10), (36, 10)], fill=light)
    l([(37, 8), (41, 8)], fill=dark, width=2)


def obstacle(d, kind):
    p, r = d.polygon, d.rectangle
    if kind < 2:
        y = 13 if kind == 0 else 2
        p([(4, y + 3), (8, y), (28, y), (34, y + 4), (34, 24),
           (30, 28), (5, 28), (3, 25)], fill=INK)
        p([(5, y + 4), (9, y + 2), (27, y + 2), (31, y + 5),
           (31, 24), (5, 25)], fill="#283354")
        r((8, y + 5, 27, y + 7), "#e167fa" if kind == 0 else "#ffaa46")
        r((9, y + 6, 26, y + 6), GLINT)
        r((7, 23, 28, 24), STEEL)
        for x in (9, 15, 21):
            d.line([(x, y + 10), (x + 3, y + 13)], fill="#b6496e" if kind == 0 else "#f37a50", width=2)
    elif kind == 2:
        p([(11, 6), (20, 6), (13, 14), (20, 22), (11, 22), (3, 14)], fill="#a83e57")
        p([(11, 7), (16, 7), (9, 14), (16, 21), (11, 21), (4, 14)], fill="#ffca54")
        d.line([(12, 8), (6, 14), (12, 20)], fill=GLINT)
    else:
        d.ellipse((9, 4, 24, 23), outline=INK, width=4)
        d.ellipse((10, 5, 23, 22), outline="#f19548", width=3)
        d.arc((10, 5, 23, 22), 125, 290, fill=GLINT, width=2)
        d.point((25, 11), GLINT)


def main():
    car = Image.new("RGBA", (96 * 5, 48 + 16))
    bikes = Image.new("RGBA", (56 * 4, 28 * 2))
    for i in range(5):
        car.paste(tile(96, 48, lambda d: coupe(d, i)), (96 * i, 0))
        car.paste(tile(16, 16, lambda d: debris(d, i)), (16 * i, 48))
    for i in range(4):
        bikes.paste(tile(56, 28, lambda d: bike(d, i)), (56 * i, 0))
        bikes.paste(tile(36, 28, lambda d: obstacle(d, i)), (36 * i, 28))
    car.save(ROOT / "bonus_car.png")
    bikes.save(ROOT / "bonus_hoverbike.png")


if __name__ == "__main__":
    main()
