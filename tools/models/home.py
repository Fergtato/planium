"""Kitchen, bathroom, bedroom, living room."""
from parts import *

ACC = "steel"


# ---- kitchen
def worktop(m, w, d=620, mat="stone", holes=()):
    t = box(0, 0, 860, w, d, 40, 3, 2); m.add(mat, cut(t, *holes) if holes else t)


def plinth(m, w): m.add("charcoal" if 0 else "dark", box(0, -40, 0, w - 2, 520, 102, 0))


@model("kitchen-600", "kitchen-800", "kitchen-drawers")
def base(m):
    plinth(m, m.w); worktop(m, m.w); cupboard(m, m.w, 590, 758, 102, {"kitchen-600": ["l"], "kitchen-800": ["l", "r"], "kitchen-drawers": [3]}[m.id], "paint2", rowsh=[.38, .38, .24], y=-5); m.colours = {"paint2": 0x4d5a5a}; m.keep = [60, 60, 120]


@model("kitchen-sink")
def ksink(m):
    hole = prism("z", rounded(560, 410, 45, 6, -150, 20), 800, 950); plinth(m, m.w); worktop(m, m.w, holes=[hole]); cupboard(m, m.w, 590, 758, 102, ["l", "r"], "paint2", shelves=0, y=-5); m.colours = {"paint2": 0x4d5a5a}
    m.add("steel", tray(-150, 20, 690, 580, 430, 211, 12, 55, 8, 6)); m.add("chrome", cyl(-150, 20, 700, 90, 4), hoop(-150, 20, 699, 92, 8)); m.add("steel", *[box(x, 20, 900, 9, 380, 3, 1) for x in rows(7, 260, 320)])
    put(m, tap(-150, -240, 900, 225, 200)); m.keep = [60, 60, 120]


@model("hob-oven")
def hob(m):
    plinth(m, m.w); worktop(m, m.w); m.add("steel", *shell(0, -20, 102, 598, 560, 758, 20, 0)); m.add("black", box(0, 0, 900, 570, 510, 5, 2)); m.add("charcoal", *shell(0, -20, 180, 500, 500, 440, 12))
    for x, y, r in ((-135, -110, 190), (135, -110, 150), (-135, 110, 150), (135, 110, 210)): m.add("grey", hoop(x, y, 904.4, r, 5, tall=3), hoop(x, y, 904.4, r * .55, 3, tall=3))
    m.add("red", *[cyl(x, 222, 904.6, 12, 1.6).no_ink() for x in rows(4, 180)])
    m.add("steel", box(0, 285, 730, 596, 20, 128, 2)); m.add("black", box(0, 296, 765, 170, 4, 58, 2)); m.add("led", *[box(x, 298.6, 782, 14, 1, 24, 0).no_ink() for x in (-36, -14, 14, 36)]); m.add("chrome", *[cyl(x, 306, 772, 44, 26, "y", 5) for x in (-230, -160, 160, 230)])
    with m.hinge("oven door", (0, 285, 190), (1, 0, 0), -88): m.add("steel", cut(box(0, 285, 190, 596, 24, 530, 3), box(0, 285, 290, 440, 80, 300, 0))); m.add("tint", box(0, 285, 288, 446, 8, 304, 0)); m.add("steel", handle(0, 297, 670, 480, mat_out=34))
    m.add("steel", *[tube([(x, -200, 400), (x, 180, 400)], 5) for x in rows(11, 440)], box(0, 285, 106, 596, 20, 80, 2)); m.keep = [80, 80, 200]


@model("kitchen-corner")
def kcorner(m):
    L = lambda a, b: [(-450, -450), (a, -450), (a, b), (b, b), (b, a), (-450, a)]
    m.add("dark", prism("z", L(448, 90), 0, 102)); m.add("stone", prism("z", L(450, 170), 860, 900, 3, 2)); body = cut(prism("z", L(448, 126), 102, 860), prism("z", [(-430, -430), (430, -430), (430, 160), (160, 160), (160, 430), (-430, 430)], 120, 842)); m.add("paint2", body); m.colours = {"paint2": 0x4d5a5a}
    with m.hinge("door", (450, 145, 0), (0, 0, 1), -95): m.add("paint2", box(299, 136, 104, 298, 18, 754, 1.5)); m.add("steel", handle(190, 145, 690, 190, up=True))
    m.add("paint2", box(136, 299, 104, 18, 298, 754, 1.5)); m.add("ply", prism("z", [(-430, -430), (430, -430), (430, 110), (110, 110), (110, 430), (-430, 430)], 470, 488))


@model("kitchen-island")
def island(m):
    m.add("dark", box(0, 20, 0, 1800, 640, 100, 0)); m.add("marble", slab(0, 0, 880, 2000, 1000, 40, 8, 4)); m.keep = [150, 200, 120]; m.colours = {"paint2": 0x4d5a5a}
    m.add("paint2", *[box(i * 930, -60, 100, 20, 800, 780, 1) for i in (-1, 1)], box(0, 330, 100, 1840, 20, 780, 1)); s = [x for x in rows(3, 1840)]
    # The drawers are on the back, where the cook stands.
    for k, x in enumerate(s):
        m.add("ply", box(x + 306, -60, 120, 18, 760, 740, 0)) if k < 2 else None
        for j, (z, h) in enumerate(((102, 290), (394, 290), (686, 190))):
            with m.slide("drawer", (0, -1, 0), 430): m.add("paint2", box(x, -451, z, 608, 18, h - 4, 1.5)); m.add("ply", box(x, -190, z + 12, 580, 500, 8, 0), *[box(x + i * 284, -190, z + 12, 12, 500, h * .6, 0) for i in (-1, 1)], box(x, 54, z + 12, 560, 12, h * .6, 0)); m.add("steel", handle(x, -460, z + h * .72, 220).mirror("y").move(0, -920 + 0, 0) if 0 else tube([(x - 110, -460, z + h * .72), (x - 110, -488, z + h * .72), (x + 110, -488, z + h * .72), (x + 110, -460, z + h * .72)], 11, 10))


@model("kitchen-wall")
def kwall(m): cupboard(m, m.w, m.d, m.h, 0, ["l", "r"], "paint2", high=True, shelves=2); m.colours = {"paint2": 0x4d5a5a}; m.keep = [60, 60, 100]


@model("fridge", "fridge-american")
def fridge(m):
    w, d, h = m.w, m.d, m.h; two = m.id != "fridge"; mat = "steel"; f = d / 2; t = 62
    m.add("dark", box(0, -20, 0, w - 20, d - 60, 50, 0)); m.add(mat, *[box(i * (w / 2 - 22), -t / 2 - 8, 40, 44, d - t - 16, h - 40, 3) for i in (-1, 1)], box(0, -t / 2 - 8, h - 50, w, d - t - 16, 50, 3)); m.add("white", box(0, -f + 20, 60, w - 80, 24, h - 110, 0), box(0, -t / 2 - 8, 42, w - 80, d - t - 30, 40, 0))
    split = [] if two else [700]; m.add("white", *([box(0, -t / 2, 60, 50, d - t - 40, h - 110, 0)] if two else [box(0, -t / 2, 680, w - 80, d - t - 30, 50, 0)]))
    def inside(x0, x1, z0, z1, n, glass=True):
        for z in np.linspace(z0, z1, n + 2)[1:-1]: m.add("frosted" if glass else "white", box((x0 + x1) / 2, -t / 2 - 10, z, x1 - x0, d - t - 70, 8 if glass else 14, 1))
    k = w / 2 - 44
    def shelf(x, ww, zs): return lambda: m.add("frosted", *[tray(x, f - t - 34, z, ww - 90, 78, 80, 5, 8, n=2) for z in zs])
    if two:
        inside(-k, -26, 80, h - 60, 5, False); inside(26, k, 80, h - 60, 5)
        for i, side in ((-1, "l"), (1, "r")):
            leaf(m, i * w / 4, 50, w / 2 - 6, h - 54, f - 34, side, mat, t, None, name="left door" if i < 0 else "right door", r=6, extra=(lambda i=i: (m.add("steel", box(i * 32, f - 10, h * .32, 22, 20, h * .42, 5, 2), box(i * 32, f - 27, h * .33, 16, 16, 30, 1), box(i * 32, f - 27, h * .71, 16, 16, 30, 1)), shelf(i * w / 4, w / 2, (320, 720, 1120, 1450))())))
        with m.hinge("left door", (-w / 2, f - 34 - t, 0), (0, 0, 1), 105): m.add("black", box(-w / 4, f - 33, 900, 210, 6, 330, 8, 2)); m.add("dark", box(-w / 4, f - 31, 920, 160, 4, 170, 4)); m.add("led", box(-w / 4, f - 29.5, 1170, 90, 1.5, 20, 0).no_ink())
    else:
        inside(-k, k, 90, 680, 2, False); inside(-k, k, 740, h - 60, 4)
        for z, hh, zs, gz in ((50, 640, (150, 420), 560), (696, h - 700, (820, 1180, 1560), 860)): leaf(m, 0, z, w - 2, hh, f - 30, "r", mat, t, None, name="freezer door" if z < 90 else "fridge door", r=6, extra=(lambda z=z, hh=hh, zs=zs, gz=gz: (m.add("steel", handle(-w / 2 + 50, f - 30, gz if z < 90 else gz + 60, 300 if z < 90 else 420, mat_out=24, up=True)), shelf(0, w, zs)())))
    m.add("lamp", box(0, -40, h - 62, w * .3, 60, 8, 1).no_ink()); m.keep = [100, 100, 100]


@model("dishwasher")
def dishwasher(m):
    f = 300; m.add("dark", box(0, -30, 0, 580, 500, 90, 0)); m.add("white", *shell(0, -12, 90, 598, 560, 735, 20), box(0, 0, 825, 600, 600, 25, 3)); m.add("steel", *shell(0, -20, 112, 556, 520, 690, 4)[0:5])
    with m.hinge("door", (0, f - 22, 110), (1, 0, 0), -88): m.add("steel", box(0, f - 14, 100, 596, 28, 720, 3)); m.add("black", box(0, f - 1, 740, 560, 4, 60, 2)); m.add("led", *[box(x, f + 1.2, 764, 8, 1, 8, 0).no_ink() for x in rows(5, 120, 160)]); m.add("steel", box(0, f + 8, 700, 420, 16, 22, 6, 2))
    for z in (200, 480):
        with m.slide("rack", (0, 1, 0), 400): m.add("light", *[tube([(x, -230, z), (x, 230, z)], 5, seg=6) for x in rows(9, 500)], *[tube([(-250, y, z), (250, y, z)], 5, seg=6) for y in rows(5, 460)], *[tube(fillet([(-250, -230, q), (250, -230, q), (250, 230, q), (-250, 230, q), (-250, -230, q)], 0), 6, seg=6) for q in (z, z + 110)])


@model("washer", "dryer")
def washer(m):
    f = 290; c = 400; dark = "tint"; b = box(0, -5, 0, 598, 590, 850, 8, 2); b = cut(b, cyl(0, 200, c - 190, 380, 400, "y", 0)); m.add("white", b); m.add("steel", lathe(0, 0, 0, [(188, 0), (188, 380), (0, 380)], 40).turn("x", 90).move(0, f - 4, c)); m.add("dark", *[tube([(math.cos(a) * 180, f - 30, c + math.sin(a) * 180), (math.cos(a) * 180, f - 370, c + math.sin(a) * 180)], 22) for a in (.6, 2.7, 4.8)])
    with m.hinge("door", (-225, f, 0), (0, 0, 1), 120): m.add("chrome", hoop(0, f + 8, c, 430, 62, "y", tall=26)); m.add(dark, lathe(0, 0, 0, [(0, -60 if m.id == "washer" else 0), (110, -50 if m.id == "washer" else 0), (156, 0), (156, 10), (0, 16)], 40).turn("x", -90).move(0, f + 2, c)); m.add("steel", box(212, f + 16, c - 45, 30, 12, 90, 5, 2))
    m.add("light", box(0, f - 2, 720, 590, 10, 112, 4)); m.add("black", box(150, f + 4, 745, 190, 4, 62, 3)); m.add("led", *[box(x, f + 6.5, 765, 12, 1, 22, 0).no_ink() for x in (110, 130, 155, 175)]); m.add("steel", cyl(-10, f + 12, 744, 64, 26, "y", 5)); m.add("dark", box(210, f - 1, 40, 110, 6, 90, 3))
    with m.slide("soap drawer", (0, 1, 0), 130):
        if m.id == "washer": m.add("light", box(-190, f + 1, 732, 180, 16, 86, 5)); m.add("white", tray(-190, f - 80, 738, 160, 150, 60, 4, 6, n=2))
        else: m.add("light", box(-190, f + 1, 732, 180, 16, 86, 5))


@model("utility-sink")
def usink(m):
    m.add("white", tray(0, 0, 600, 600, 500, 300, 22, 40, 24, 30)); m.add("steel", *legs(600, 500, 606, 36, 25), *[tube([(-250, j * 205, 180), (250, j * 205, 180)], 18) for j in (-1, 1)]); m.add("chrome", cyl(0, 0, 624, 70, 3)); put(m, tap(0, -228, 900, 250, 190)); m.add("grey", tube([(0, 0, 602), (0, 0, 480), (0, -60, 420), (0, -120, 480), (0, -240, 480)], 44, 40))


@model("microwave")
def microwave(m):
    b = cut(box(0, -12, 10, 500, 350, 280, 6, 2), box(-60, 60, 45, 330, 330, 210, 3)); m.add("steel", b); m.add("white", cyl(-60, -10, 46, 270, 8)); m.add("black", box(176, 170, 14, 136, 16, 270, 3)); m.add("led", box(176, 178.6, 220, 80, 1, 24, 0).no_ink()); m.add("grey", *[box(x, 179, z, 24, 2, 16, 2) for x in rows(3, 96, 176) for z in (80, 108, 136, 164)]); m.add("rubber", *[cyl(i, j, 0, 30, 12) for i, j in corners(440, 300)])
    with m.hinge("door", (-248, 162, 0), (0, 0, 1), 100): m.add("black", cut(box(-72, 172, 14, 352, 20, 270, 3), box(-72, 172, 60, 250, 60, 180, 0))); m.add("tint", box(-72, 174, 58, 254, 6, 184, 0)); m.add("steel", handle(84, 182, 150, 200, mat_out=8, up=True))


@model("coffee-machine")
def coffee(m):
    m.add("steel", box(0, 0, 0, 300, 400, 62, 10, 3), box(0, -85, 60, 292, 228, 320, 12, 3), box(0, 40, 268, 284, 260, 112, 12, 3)); m.add("dark", *[box(0, y, 62, 230, 10, 4, 1) for y in rows(8, 170, 100)], cyl(0, 90, 214, 76, 56)); m.add("black", spar((0, 120, 236), (0, 195, 226), 24, 30)); m.add("steel", *[tube([(-142, y, 384), (-142, y, 402), (142, y, 402), (142, y, 384)], 8, 8) for y in (-180, 150)], tube([(112, 90, 290), (118, 130, 250), (122, 150, 120)], 10, 20)); m.add("chrome", cyl(-85, 168, 296, 46, 14, "y"), cyl(85, 168, 296, 46, 14, "y")); m.add("white", lathe(0, 92, 66, [(20, 0), (34, 30), (36, 62), (33, 62), (30, 30), (0, 8)], 24)); m.add("walnut", ball(0, 200, 210, 30))


# ---- tables and chairs
def chair(x=0, y=0, turn=0, wood="oak", pad="charcoal"):
    """Faces +y. About 450 by 520 by 820."""
    o = [(wood, spar((i * 195, 205, 0), (i * 172, 175, 440), 24, 36)) for i in (-1, 1)] + [(wood, tube(smooth_path([(i * 195, -235, 0), (i * 180, -200, 430), (i * 176, -215, 560), (i * 168, -250, 812)], 220, 5), 32)) for i in (-1, 1)]
    o += [(wood, box(0, 185, 385, 340, 22, 50, 4)), (wood, box(0, -195, 385, 340, 22, 50, 4))] + [(wood, box(i * 176, 0, 385, 22, 370, 50, 4)) for i in (-1, 1)]
    def back(z, h, y0): return thicken(grid(14, 3, lambda u, v: ((u - .5) * 372, y0 - 34 * (1 - (2 * u - 1) ** 2) - 14 * v, z + h * v)), 16)
    o += [(wood, back(700, 105, -224)), (wood, back(590, 52, -214)), (pad, cushion(0, 5, 432, 440, 430, 52, 24, .1, 9))]
    for _, s in o: s.turn("z", turn).move(x, y)
    return o


@model("dining-chair")
def dchair(m): put(m, chair())


@model("dining-4", "dining-6", "dining-8")
def dining(m):
    w, d, seats = {"dining-4": (1200, 800, 4), "dining-6": (1800, 900, 6), "dining-8": (2200, 1000, 8)}[m.id]; side = seats // 2 - (1 if seats > 4 else 0); ends = seats - 2 * side
    top = slab(0, 0, 718, w, d, 32, 26, 6); m.add("oak", top, *[box(0, j * (d / 2 - 90), 640, w - 260, 22, 80, 2) for j in (-1, 1)], *[box(i * (w / 2 - 110), 0, 640, 22, d - 200, 80, 2) for i in (-1, 1)])
    m.add("oak", *[spar((i * (w / 2 - 70), j * (d / 2 - 60), 0), (i * (w / 2 - 100), j * (d / 2 - 85), 720), 42, 74) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    for x in rows(side, w * .86):
        for j in (-1, 1): put(m, chair(x, j * (d / 2 + 62), 180 if j > 0 else 0, pad="linen"))
    if ends:
        for i in (-1, 1): put(m, chair(i * (w / 2 + 62), 0, 90 if i > 0 else -90, pad="linen"))


# ---- bedroom
def drape(x0, x1, y0, y1, top, drop, t=34, seed=1, hang=(1, 1, 0, 1)):
    """A duvet: lies on top, falls over the edges, a little rumpled. hang: left, right, head, foot."""
    rng = np.random.default_rng(seed); ph = rng.uniform(0, 6, 8); r = 45
    def at(u, v):
        L, R, H, F = hang; wx, wy = x1 - x0, y1 - y0; sx = u * (wx + drop * (L + R)) - drop * L; sy = v * (wy + drop * (H + F)) - drop * H; z = 0; x, y = sx, sy
        for over, sign, axis in ((-sx, -1, "x"), (sx - wx, 1, "x"), (-sy, -1, "y"), (sy - wy, 1, "y")):
            k = over + r
            if k > 0:
                a = min(k / r, math.pi / 2); dx = r * math.sin(a) ; dz = r * (1 - math.cos(a)) + max(0, k - r * math.pi / 2); z = -max(-z, dz)
                if axis == "x": x = (wx - r + dx) if sign > 0 else r - dx
                else: y = (wy - r + dx) if sign > 0 else r - dx
        n = 7 * math.sin(sx / 170 + ph[0] + math.sin(sy / 240 + ph[1])) + 5 * math.sin(sy / 130 + ph[2] + sx / 400) + 4 * math.sin((sx + sy) / 95 + ph[3]); low = max(0, min(1, -z / max(drop, 1)))
        out = 9 * math.sin((sx if y in (r,) or low and (sy > wy or sy < 0) else sy) / 60 + ph[4]) * low
        return (x0 + x + (out if sx > wx else -out if sx < 0 else 0), y0 + y + (out if sy > wy else 0), top + z + n * (1 - low))
    s = thicken(grid(34, 34, at, 80), t); s.smooth = 80
    return s


@model("bed-single", "bed-double", "bed-king", "bed-super")
def bed(m):
    w, l = m.w - 60, m.d - 100; h0 = -m.d / 2; two = m.id != "bed-single"; n = 5 if two else 3
    m.add("linen", box(0, h0 + 22, 30, m.w, 36, 1010, 12, 3)); step = (m.w - 20) / n; m.add("linen", *[cushion(-m.w / 2 + 10 + step * (k + .5), h0 + 62, 330, step - 3, 56, 715, 26, .14, 8) for k in range(n)])
    m.add("linen", box(0, h0 + 60 + (l + 30) / 2, 110, m.w - 6, l + 34, 210, 14, 3)); m.add("walnut", *[spar((i * (w / 2 - 60), y, 0), (i * (w / 2 - 60), y, 115), 34, 46) for i in (-1, 1) for y in (h0 + 200, m.d / 2 - 90)])
    y0 = h0 + 82; m.add("bedding", cushion(0, y0 + l / 2 - 4, 312, w, l - 10, 235, 50, .03, 11)); lift = 535
    m.add("bedding", drape(-w / 2 - 6, w / 2 + 6, y0 + l * .36, y0 + l - 2, lift + 34, 190, 30, 3, (1, 1, 0, 1)) if 1 else None); m.add("charcoal", drape(-w / 2 - 30, w / 2 + 30, y0 + l * .74, y0 + l * .97, lift + 62, 196, 14, 3, (1, 1, 0, 0)))
    pw = w * .44 if two else w * .74
    for x in ([-w * .245, w * .245] if two else [0]): m.add("bedding", cushion(x, y0 + 190, lift + 6, pw, 400, 150, 70, .5, 11).turn("x", 24, (x, y0 + 200, lift + 70))); m.add("linen", cushion(x, y0 + 330, lift + 20, pw * .86, 330, 120, 56, .5, 9).turn("x", 32, (x, y0 + 330, lift + 70)))
    m.keep = [200, 500, 300]


@model("bedside")
def bedside(m):
    m.add("oak", *[spar((i * 185, j * 160, 0), (i * 170, j * 145, 130), 24, 34) for i, j in corners(2, 2)]); m.add("oak", box(0, 0, 528, 450, 400, 22, 3)); cupboard(m, 440, 390, 400, 128, [2], "oak", "ply", grip="knob", gripmat="brass"); m.keep = [60, 60, 100]


@model("chest-drawers")
def chest(m):
    m.add("oak", *[spar((i * 450, j * 190, 0), (i * 430, j * 175, 130), 28, 42) for i, j in corners(2, 2)], box(0, 0, 876, 1000, 480, 24, 3)); cupboard(m, 984, 466, 748, 128, [3, 3], "oak", "ply", grip="knob", gripmat="brass"); m.keep = [60, 60, 120]


@model("wardrobe-1000", "wardrobe-1500", "wardrobe-2000")
def wardrobe(m):
    n = {1000: 2, 1500: 3, 2000: 4}[m.w]; m.add("dark", box(0, -20, 0, m.w - 10, m.d - 60, 62, 0)); cupboard(m, m.w, m.d, m.h - 60, 60, (["l", "r"] * 2)[:n] if n != 3 else ["l", "r", "r"], "white", "ply", 0, grip="bar"); m.add("ply", box(0, -12, m.h - 380, m.w - 40, m.d - 60, 18, 0)); m.add("steel", tube([(-m.w / 2 + 20, -20, m.h - 440), (m.w / 2 - 20, -20, m.h - 440)], 26))
    rng = np.random.default_rng(4); cols = ["charcoal", "linen", "fabric", "blue", "green", "bedding"]
    for k, x in enumerate(rows(int(m.w / 75), m.w - 200)):
        if k % 5 == 4: continue
        hh = rng.uniform(700, 1150); m.add(cols[rng.integers(len(cols))], box(x, -20, m.h - 490 - hh, 34, 420, hh, 14, 2)); m.add("steel", tube([(x, -20, m.h - 490), (x, -20, m.h - 425)], 5).no_ink())
    m.keep = [60, 60, 400]


# ---- bathroom
@model("toilet")
def toilet(m):
    def o(w, d, z, y=0): return [(math.cos(a) * w / 2, y + math.sin(a) * d / 2 * (1 if math.sin(a) > 0 else .82), z) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)]
    m.add("enamel", loft([o(230, 480, 0, 40), o(236, 486, 12, 40), o(200, 440, 130, 40), o(250, 470, 250, 60), o(350, 500, 360, 76), o(366, 510, 392, 78), o(356, 500, 402, 78), o(290, 400, 402, 90), o(270, 380, 380, 90), o(210, 280, 280, 80), o(90, 110, 215, 50)], smooth=60)); m.add("water", cyl(0, 62, 250, 180, 4).no_ink()); m.add("enamel", box(0, -215, 20, 220, 230, 380, 20, 3), box(0, -242, 400, 372, 168, 370, 18, 3), box(0, -240, 768, 384, 178, 32, 10, 3)); m.add("chrome", cyl(0, -240, 798, 60, 6))
    ring = loft([o(372, 516, 404, 78), o(374, 518, 412, 78), o(366, 510, 420, 78), o(240, 350, 420, 92), o(232, 342, 412, 92), o(240, 350, 404, 92), o(372, 516, 404, 78)], caps=False, smooth=60)
    with m.hinge("lid", (0, -140, 424), (1, 0, 0), 96): m.add("white", loft([o(370, 514, 424, 78), o(376, 520, 428, 78), o(376, 520, 438, 78), o(360, 500, 446, 78), o(200, 300, 449, 78)], smooth=60))
    m.add("white", weld(ring)); m.add("chrome", *[cyl(i * 75, -142, 402, 26, 34) for i in (-1, 1)])


@model("basin")
def basin(m):
    m.add("dark", box(0, -20, 0, 540, 380, 60, 0)); cupboard(m, 580, 440, 640, 60, [2], "oak", "ply", y=-8, grip=None); m.add("black", *[box(0, 214, z, 560, 6, 14, 0) for z in (368, 688)]); m.add("enamel", tray(0, 0, 700, 600, 460, 150, 26, 40, 22, 46, 0, 8)); m.add("chrome", cyl(0, 15, 726, 62, 4)); m.add("chrome", *[s for _, s in tap(0, -196, 842, 150, 130)]); m.keep = [60, 60, 200]


@model("bath")
def bath(m):
    w, d, h = 1700, 750, 560; wall = 62; n = 9
    def ring(k, z, r, head=0, kd=None): return [(x + (head * (1 - (x + w / 2) / w) if head else 0), y, z) for x, y in rounded(w - 2 * k, d - 2 * (kd if kd is not None else k), r, n)]
    R = [ring(3, 0, 18), ring(0, 6, 22), ring(0, h - 8, 22), ring(3, h, 20), ring(wall - 10, h, 130), ring(wall, h - 6, 130), ring(wall + 6, h - 30, 135)]
    for t in np.linspace(.08, 1, 9): a = t * math.pi / 2; R.append(ring(wall + 10 + 90 * (1 - math.cos(a)) + 18 * t, 130 + (h - 165) * (1 - math.sin(a)) , 150, 190 * t ** 1.4, wall + 10 + 70 * (1 - math.cos(a))))
    m.add("enamel", loft(R, smooth=50)); m.add("chrome", cyl(520, 0, 130, 74, 5), cyl(-780, 0, h - 210, 74, 16, "x", 3) if 0 else cyl(0, -338, h - 150, 70, 14, "y", 4), *[cyl(x, -338, h, 44, 50, r=4) for x in (460, 640)], cyl(550, -338, h, 40, 90), tube([(550, -338, h + 80), (550, -190, h + 84), (550, -178, h + 62)], 28, 14));     m.keep = [260, 220, 200]


@model("shower", "shower-walkin")
def shower(m):
    w, d, h = m.w, m.d, m.h; walk = m.id != "shower"; m.add("enamel", tray(0, 0, 0, w, d, 46, 40, 24, 26)); m.add("chrome", cyl(0, 0, 27, 110, 4)); x = -w / 2 + 250 if walk else 0; y = -d / 2
    m.add("chrome", box(x, y + 20, 1050, 300, 40, 46, 12, 3), tube([(x, y + 36, 1090), (x, y + 36, 1990), (x, y + 60, 2015), (x, y + 330, 2015), (x, y + 340, 2000)], 22, 40), lathe(x, y + 340, 1975, [(0, 0), (120, 0), (122, 6), (60, 14), (14, 26), (0, 28)], 40), box(x + 90, y + 50, 1500, 26, 26, 200, 9, 3), tube([(x + 90, y + 50, 1500), (x + 130, y + 70, 1250), (x + 100, y + 60, 900), (x + 20, y + 40, 1050)], 12, 120)); m.add("dark", *[cyl(x + math.cos(a) * q, y + 340 + math.sin(a) * q, 1973, 6, 3).no_ink() for q in (40, 80) for a in np.linspace(0, 6.28, 9)[:-1]])
    if walk: m.add("glass", box(-180, d / 2 - 12, 46, w - 380, 10, 1950, 1)); m.add("chrome", box(-180, d / 2 - 12, 40, w - 380, 22, 20, 2), box(-w / 2 + 12, d / 2 - 12, 46, 20, 24, 1950, 2), box(w / 2 - 380, 0, 1985, 18, d, 18, 2))
    else:
        t = h - 46; m.add("glass", box(w / 2 - 12, 0, 46, 8, d - 60, t - 20, 1), box(-w / 4 - 8, d / 2 - 12, 46, w / 2 - 30, 8, t - 20, 1)); m.add("chrome", *[box(i, j, 40, 26, 26, t, 3) for i, j in ((w / 2 - 13, d / 2 - 13), (-w / 2 + 13, d / 2 - 13), (w / 2 - 13, -d / 2 + 13))], box(0, d / 2 - 13, h - 26, w - 30, 26, 26, 2), box(w / 2 - 13, 0, h - 26, 26, d - 30, 26, 2), box(0, d / 2 - 13, 40, w - 30, 22, 16, 2), box(w / 2 - 13, 0, 40, 22, d - 30, 16, 2))
        with m.slide("door", (-1, 0, 0), w / 2 - 50): m.add("glass", box(w / 4 - 8, d / 2 - 24, 56, w / 2 - 24, 8, t - 46, 1)); m.add("chrome", handle(20, d / 2 - 20, 1000, 260, mat_out=18, up=True))
    m.keep = [200, 200, 600]


@model("towel-rail")
def rail(m):
    m.add("chrome", *[tube([(i * 235, 15, 0), (i * 235, 15, m.h)], 32) for i in (-1, 1)], *[tube([(-235, 24, z), (0, 46, z), (235, 24, z)], 20, 400) for g in (70, 330, 590, 850) for z in [g + 45 * k for k in range(5)] if z < m.h - 30], *[tube([(i * 235, 15, z), (i * 235, -50, z)], 22) for i in (-1, 1) for z in (120, m.h - 120)]); m.add("linen", box(0, 30, 560, 330, 56, 400, 20, 3))
    m.keep = [60, 20, 100]


# ---- lights and small things
@model("lamp-floor")
def flamp(m): m.add("black", lathe(0, 0, 0, [(0, 0), (140, 0), (140, 10), (132, 18), (20, 24), (0, 24)], 48), cyl(0, 0, 20, 22, 1290)); sh = lathe(0, 0, 0, [(200, 1300), (140, 1600), (137, 1600), (197, 1300), (200, 1300)], 48, 20); m.add("linen", weld(sh)); m.add("lamp", ball(0, 0, 1380, 90)); m.add("brass", cyl(0, 0, 1310, 40, 70), *[tube([(0, 0, 1560), (math.cos(a) * 146, math.sin(a) * 146, 1560)], 5) for a in (0, 2.1, 4.2)])


@model("lamp-desk")
def dlamp(m):
    m.add("black", cyl(0, -160, 0, 200, 24, r=6), spar((0, -160, 20), (0, -230, 250), 14), spar((0, -230, 250), (0, 70, 440), 14), cyl(0, -230, 236, 36, 30, "x"), cyl(0, 70, 424, 34, 30, "x")); m.add("steel", *[spar((i * 12, -158, 34), (i * 12, -226, 232), 4) for i in (-1, 1)])
    s = weld(lathe(0, 0, 0, [(92, -150), (86, -100), (40, -20), (24, 0), (0, 0), (0, -6), (22, -8), (36, -26), (82, -104), (89, -150), (92, -150)], 36, 30)); m.add("black", s.turn("x", 28).move(0, 92, 445)); m.add("lamp", ball(0, 0, -110, 62).turn("x", 28).move(0, 92, 445))


@model("pendant")
def pendant(m): s = lathe(0, 0, 0, [(200, 0), (192, 70), (130, 170), (44, 220), (30, 250), (0, 250), (0, 244), (26, 240), (38, 214), (124, 164), (186, 68), (194, 0), (200, 0)], 56, 30); m.add("powder", weld(s)); m.add("brass", cyl(0, 0, 250, 46, 50, r=4)); m.add("black", cyl(0, 0, 290, 7, 385, r=0), cyl(0, 0, 675, 110, 25, r=5)); m.add("lamp", ball(0, 0, 40, 110))


@model("strip-light")
def strip(m): m.add("white", box(0, 0, 25, 1500, 70, 40, 5), *[box(i * 742, 0, 0, 16, 66, 60, 5, 2) for i in (-1, 1)]); m.add("lamp", cushion(0, 0, 2, 1466, 54, 40, 18, 0, 7)); m.keep = [60, 20, 20]


@model("rug")
def rug(m): m.add("rug", slab(0, 0, 0, m.w - 60, m.d, 10, 4, 3)); m.add("charcoal", *[box(0, j * (m.d / 2 - 130), 9.5, m.w - 260, 26, 2, 0) for j in (-1, 1)], *[box(i * (m.w / 2 - 130), 0, 9.5, 26, m.d - 260, 2, 0) for i in (-1, 1)]); m.add("linen", *[box(i * (m.w / 2 - 14), y, 0, 30, 8, 4, 0).no_ink() for i in (-1, 1) for y in rows(70, m.d - 30)]); m.keep = [160, 160, 3]


@model("mirror")
def mirror(m): f = cut(box(0, -2, 0, 600, 36, 1700, 4, 2), box(0, 20, 24, 552, 30, 1652, 0)); m.add("black", f); m.add("chrome", box(0, 8, 22, 556, 4, 1656, 0)); m.keep = [60, 10, 60]


@model("skylight")
def sky(m):
    f = cut(box(0, 0, 0, 780, 1180, 60, 4), box(0, 0, -20, 620, 1020, 120, 0)); m.add("grey", f)
    with m.hinge("window", (0, -590, 70), (1, 0, 0), 32): m.add("white", cut(box(0, 0, 60, 760, 1160, 30, 4), box(0, 0, 40, 630, 1030, 120, 0))); m.add("glass", box(0, 0, 70, 634, 1034, 10, 0))
    m.keep = [100, 100, 30]


@model("plant-large", "plant-small")
def plant(m):
    rng = np.random.default_rng(7); D, H = m.w, m.h; big = m.id == "plant-large"; pr = 190 if big else 88; ph = 400 if big else 150; m.add("white" if big else "clay", lathe(0, 0, 0, [(0, 0), (pr * .78, 0), (pr, ph - 20), (pr, ph), (pr - 12, ph), (pr - 14, ph - 40), (0, ph - 44)], 48)); m.add("soil", cyl(0, 0, ph - 50, 2 * pr - 30, 12).no_ink()); L = D * .42
    if big:
        for k in range(3):
            a = k * 2.1; top = (math.cos(a) * 90, math.sin(a) * 90, H * (.62 + .1 * k)); m.add("bark", tube(smooth_path([(math.cos(a) * 30, math.sin(a) * 30, ph - 50), (math.cos(a) * 60, math.sin(a) * 60, H * .4), top], 300), 24))
            for j in range(10): t = .35 + .65 * j / 9; z = ph + (top[2] - ph) * t; w = a + j * 2.4; c = (top[0] * t, top[1] * t, z); m.add("leaf", frond(c, w, L * rng.uniform(.8, 1.1), 170, rng.uniform(.5, .95), .35, 6))
    else:
        for j in range(26): m.add("leaf", frond((rng.uniform(-20, 20), rng.uniform(-20, 20), ph - 40), j * 2.4, rng.uniform(170, 330), 30, rng.uniform(.75, 1.45), rng.uniform(.1, .6), 6))


@model("coat-rack")
def coats(m):
    m.add("powder", *[box(i * 480, j * 180, 0, 30, 30, 1900 if j < 0 else 440, 2) for i in (-1, 1) for j in (-1, 1)], *[box(0, j * 180, z, 940, 24, 24, 1) for j in (-1, 1) for z in (130, 410)], box(0, -180, 1700, 940, 24, 60, 2), box(0, -180, 1876, 940, 24, 24, 2)); m.add("oak", *[box(0, y, 434, 990, 88, 26, 4, 2) for y in rows(4, 384)], *[box(0, y, 154, 940, 88, 18, 3) for y in rows(4, 360)]); m.add("brass", *[tube([(x, -170, 1735), (x, -110, 1725), (x, -90, 1770)], 12, 14) for x in rows(6, 860)])
    m.add("charcoal", cushion(-290, -100, 820, 400, 130, 900, 60, .3, 9)); m.add("green", cushion(150, -110, 900, 360, 110, 820, 50, .3, 9))
    for i, c in ((-300, "leather"), (-60, "white"), (190, "black")):
        for k in (-1, 1): m.add(c, loft([[(i + k * 55 + x, y, 172 + z) for x, y in rounded(w, l, w * .45, 4, 0, o)] for w, l, o, z in ((92, 280, 10, 0), (96, 286, 10, 30), (86, 270, 4, 60), (70, 130, -60, 95), (64, 100, -72, 118))], smooth=60))
    m.keep = [60, 60, 200]


@model("treadmill")
def tread(m):
    m.add("dark", box(0, 0, 40, 620, 1860, 110, 14, 3), box(0, 800, 40, 800, 300, 190, 40, 4)); m.add("rubber", box(0, -60, 148, 500, 1560, 8, 1)); m.add("grey", *[box(i * 285, -60, 148, 60, 1640, 22, 5) for i in (-1, 1)]); m.add("steel", *[tube([(i * 380, 800, 150), (i * 390, 720, 1100), (i * 385, 640, 1200), (i * 330, 560, 1210)], 56, 120) for i in (-1, 1)]); m.add("black", *[tube([(i * 390, 650, 1000), (i * 390, 200, 960)], 44) for i in (-1, 1)], box(0, 690, 1130, 820, 70, 270, 20, 3).turn("x", -24, (0, 690, 1130))); m.add("picture", box(0, 651, 1190, 420, 4, 170, 2).turn("x", -24, (0, 690, 1130))); m.add("rubber", *[cyl(i * 250, y, 0, 60, 60, "x") for i in (-1, 1) for y in (-850, 850)]); m.add("red", box(0, 640, 1085, 40, 30, 26, 6))


def plate(x, y, z, d, t, mat="rubber"):
    return [(mat, lathe(0, 0, 0, [(28, -t / 2), (d / 2 - 4, -t / 2), (d / 2, -t / 2 + 4), (d / 2, t / 2 - 4), (d / 2 - 4, t / 2), (d * .4, t / 2), (d * .38, t * .25), (d * .16, t * .25), (d * .14, t / 2), (28, t / 2), (28, -t / 2)], 44).turn("y", 90).move(x, y, z))]


@model("weight-bench")
def weights(m):
    m.add("powder", *[box(i * 550, -450, 0, 70, 600, 60, 4) for i in (-1, 1)], *[box(i * 550, -550, 60, 70, 70, 1240, 4) for i in (-1, 1)], box(0, -690, 200, 1040, 60, 60, 4), box(0, -550, 1240, 1030, 60, 60, 4), box(0, 120, 60, 70, 900, 60, 4), *[box(0, y, 0, w, 70, 60, 4) for y, w in ((-320, 300), (600, 420))], *[box(0, y, 60, 60, 60, 330, 4) for y in (-250, 480)]); m.add("steel", tube([(-650, -490, 1066), (650, -490, 1066)], 30), *[box(i * 550, -495, 1000, 60, 60, 50, 6) for i in (-1, 1)]); m.add("black_leather", cushion(0, -80, 385, 290, 760, 75, 25, .05), cushion(0, 480, 385, 290, 330, 75, 25, .05)); m.add("dark", *[cyl(x, y, 20, 6, 4).no_ink() for x in () for y in ()])
    for i in (-1, 1): put(m, plate(i * 590, -490, 1081, 430, 44)); put(m, plate(i * 632, -490, 1081, 300, 30))
    m.add("dark", box(0, 745, 0, 60, 10, 30, 1))


@model("fireplace")
def fire(m):
    b = cut(box(0, -25, 0, 1300, 300, 1130, 4), box(0, 120, 90, 760, 440, 700, 0)); m.add("stone", b, box(0, 0, 0, 1400, 350, 90, 6, 2), box(0, 0, 1130, 1400, 350, 70, 8, 3), *[box(i * 520, 130, 90, 180, 40, 950, 6, 2) for i in (-1, 1)], box(0, 128, 830, 860, 34, 200, 6, 2)); m.add("brick", box(0, -24, 90, 758, 10, 738, 0)); m.add("iron", *[tube([(x, -60, 130), (x, 90, 130)], 16) for x in rows(8, 460)], *[tube([(i * 240, 90, 90), (i * 240, 90, 300)], 20) for i in (-1, 1)], tube([(-240, 90, 210), (240, 90, 210)], 14))
    for x, y, z, r, a in ((-90, -20, 140, 100, 8), (100, 10, 140, 90, -12), (0, 0, 225, 84, 20)): m.add("bark", cyl(0, 0, -r / 2, r, 400, "x", 3).turn("z", a).move(x, y, z + r / 2))
    m.add("fire", *[loft([[(x + math.cos(a) * r * k, 10 + math.sin(a) * r * k * .6, 250 + h * t) for a in np.linspace(0, 6.283, 8, endpoint=False)] for t, k in ((0, .7), (.25, 1), (.6, .6), (1, .04))], smooth=80) for x, r, h in ((-120, 40, 190), (-30, 55, 280), (70, 46, 230), (150, 34, 150))]); m.keep = [300, 80, 150]
