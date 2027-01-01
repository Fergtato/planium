"""Desks, chairs, sofas and shelves."""
from parts import *


def feet(m, xs, d, h, mat="powder"):
    """A sit-stand frame's T legs, with telescoping columns."""
    for x in xs: m.add(mat, box(x, 0, 12, 78, d - 90, 32, 8, 3), box(x, 0, 42, 88, 60, 250, 3), box(x, 0, 60, 74, 48, 440, 3), box(x, 0, 80, 60, 38, h - 110, 2), box(x, 0, h - 30, 66, d - 200, 28, 3)); m.add("rubber", *[cyl(x, j * (d / 2 - 90), 0, 44, 14) for j in (-1, 1)])


@model("desk-stand-1200", "desk-stand-1400", "desk-stand-1600", "desk-stand-1800")
def stand(m):
    m.add("oak", slab(0, 0, 715, m.w, m.d, 25, 14, 4)); x = m.w / 2 - 230; feet(m, (-x, x), m.d, 715); m.add("powder", *[box(0, j * 32, 688, 2 * x, 22, 26, 2) for j in (-1, 1)], box(0, -70, 655, 2 * x - 120, 70, 40, 4)); m.add("black", box(m.w / 2 - 140, m.d / 2 - 38, 697, 130, 60, 18, 5)); m.add("led", box(m.w / 2 - 158, m.d / 2 - 7.4, 702, 30, 1, 8, 0).no_ink()); m.keep = [280, 120, 60]


@model("desk-1200")
def desk(m): m.add("oak", slab(0, 0, 705, m.w, m.d, 25, 6, 3)); m.add("powder", *legs(m.w, m.d, 706, 42, 12), *[box(0, j * (m.d / 2 - 33), 655, m.w - 110, 20, 50, 2) for j in (-1, 1)], *[box(i * (m.w / 2 - 33), 0, 655, 20, m.d - 110, 50, 2) for i in (-1, 1)]); m.keep = [80, 80, 60]


@model("desk-drawers")
def ddesk(m):
    m.add("oak", box(0, 0, 710, 1500, 700, 30, 4, 2), box(0, -300, 480, 660, 18, 230, 1)); m.keep = [440, 100, 100]
    for x, c in ((-530, [3]), (530, [3])): cupboard(m, 400, 650, 660, 50, c, "white", "ply", x=x, grip="bar"); m.add("dark", box(x, -10, 0, 380, 580, 52, 0))


@model("desk-corner")
def cdesk(m):
    p = [(-800, -800), (800, -800), (800, -100), (140, -100), (-100, 140), (-100, 800), (-800, 800)]; m.add("oak", prism("z", fillet(p, [20, 20, 20, 120, 120, 20, 20], 6), 715, 740, 4, 2))
    m.add("powder", *[box(x, y, 0, 46, 46, 716, 3) for x, y in ((-750, -750), (750, -750), (750, -150), (-750, 750), (-150, 750), (-190, -190))], *[box(x, y, 665, w, d, 50, 2) for x, y, w, d in ((0, -750, 1454, 20), (-750, 0, 20, 1454), (750, -450, 20, 554), (-450, 750, 554, 20))])


@model("desk-gaming")
def gdesk(m):
    p = [(-1000, -400), (1000, -400), (1000, 400), (620, 400), (440, 330), (-440, 330), (-620, 400), (-1000, 400)]; m.add("dark", prism("z", fillet(p, [40, 40, 50, 120, 120, 120, 120, 50], 6), 710, 740, 5, 2)); m.add("powder", *[prism("x", [(-330, 0), (330, 0), (330, 50), (60, 90), (90, 712), (-90, 712), (-60, 90), (-330, 50)], i * 800 - 45, i * 800 + 45, 5, 2) for i in (-1, 1)], box(0, -150, 560, 1520, 30, 100, 3)); m.add("teal", *[box(i * 846, 0, 200, 3, 22, 360, 0) for i in (-1, 1)]); m.add("fabric", box(0, 60, 739.6, 900, 400, 3.4, 0)); m.add("black", *[hoop(x, -330, 738, 70, 8) for x in (-500, 500)]); m.add("led", box(0, -401, 712, 1700, 3, 8, 0).no_ink()); m.keep = [500, 200, 60]


def star(m, y, dia, h, mat="black"):
    for k in range(5):
        a = math.radians(90 + 72 * k); c, s = math.cos(a), math.sin(a); R = dia / 2 - 28; m.add(mat, spar((c * 30, y + s * 30, 92), (c * R, y + s * R, 66), 52, 30, 8)); m.add("rubber", *[cyl(j * 13, 0, 0, 52, 18, "x", 4).turn("z", 72 * k + 30).move(c * R, y + s * R) for j in (-1, 1)])
    m.add(mat, cyl(0, y, 60, 74, 50, r=6), cyl(0, y, 100, 52, 150)); m.add("chrome", cyl(0, y, 240, 28, h - 250))


@model("office-chair")
def ochair(m):
    star(m, -25, 660, 430); m.add("black", box(0, -10, 392, 300, 320, 34, 10, 3)); m.add("charcoal", cushion(0, 30, 424, 500, 490, 90, 40, .06, 11))
    def curve(u, v): x = (u - .5) * 460 * (1 - .18 * v ** 3); return (x, -262 + 60 * (2 * u - 1) ** 2 + 34 * math.sin(v * math.pi) - 30 * v, 540 + v * 590)
    back = thicken(grid(12, 16, curve, 80), 10); m.add("mesh", back); edge = [curve(0, v) for v in np.linspace(0, 1, 10)] + [curve(u, 1) for u in np.linspace(0, 1, 8)][1:] + [curve(1, v) for v in np.linspace(1, 0, 10)][1:] + [curve(u, 0) for u in np.linspace(1, 0, 8)][1:-1]; m.add("black", tube(edge + edge[:1], 26)); m.add("black", tube([(0, -120, 400), (0, -270, 420), (0, -284, 620), (0, -262, 800)], 50, 80, flat=28), box(0, -255, 700, 380, 30, 50, 12, 3))
    for i in (-1, 1): m.add("black", tube([(i * 150, 0, 405), (i * 285, 0, 420), (i * 290, 0, 640)], 36, 50, flat=24), box(i * 288, 10, 638, 76, 260, 28, 12, 3))


@model("gaming-chair")
def gchair(m):
    star(m, -27, 690, 430); m.add("black", box(0, 0, 395, 320, 320, 34, 10, 3)); m.add("black_leather", cushion(0, 30, 425, 420, 520, 110, 40, .06, 11)); m.add("red", *[cushion(i * 235, 30, 440, 90, 510, 125, 40, .05, 7) for i in (-1, 1)])
    t = lambda s: s.turn("x", 8, (0, -200, 500))
    sh = [(-200, 0), (-262, 120), (-225, 330), (-262, 520), (-190, 640), (-150, 820), (150, 820), (190, 640), (262, 520), (225, 330), (262, 120), (200, 0)]; m.add("red", t(bevel(prism("y", fillet(sh, 60, 6), -250, -160), 30, 4, 50).move(0, 0, 480))); m.add("black_leather", t(cushion(0, -165, 500, 300, 90, 640, 36, .1, 11)), t(cushion(0, -140, 1120, 260, 90, 150, 36, .2, 8)), t(cushion(0, -125, 560, 300, 80, 190, 36, .2, 8)))
    for i in (-1, 1): m.add("black", box(i * 290, 20, 420, 40, 60, 230, 6), box(i * 308, 20, 645, 84, 280, 32, 14, 3)); m.add("dark", t(slab_hole(i)))


def slab_hole(i): return box(i * 82, -166, 1165 - 480 + 480, 1, 1, 1, 0).no_ink()


@model("stool")
def stool(m): m.add("steel", *[tube([(math.cos(a) * 205, math.sin(a) * 205, 6), (math.cos(a) * 105, math.sin(a) * 105, 606)], 22) for a in [math.pi / 4 + k * math.pi / 2 for k in range(4)]], hoop(0, 0, 200, 360, 18), hoop(0, 0, 590, 230, 18)); m.add("black_leather", lathe(0, 0, 0, [(0, 604), (160, 604), (170, 615), (170, 638), (155, 648), (90, 650), (0, 646)], 48, 60))


def couch(m, w, d, seats, x0=0, arm=190, h=820, fab="fabric", y=0):
    """A sofa facing +y."""
    f = d / 2; m.add("walnut", *[spar((x0 + i * (w / 2 - 90), y + j * (d / 2 - 90), 0), (x0 + i * (w / 2 - 80), y + j * (d / 2 - 80), 92), 30, 44) for i, j in corners(2, 2)])
    m.add(fab, box(x0, y, 88, w - 2 * arm + 40, d - 40, 190, 20, 3), cushion(x0, y - f + 105, 90, w - 40, 210, h - 130, 70, .05, 11)); inner = w - 2 * arm
    for i in (-1, 1): m.add(fab, cushion(x0 + i * (w / 2 - arm / 2), y + 5, 88, arm, d - 10, 500, 62, .07, 11))
    for k in range(seats):
        s = inner / seats; x = x0 - inner / 2 + s * (k + .5); m.add(fab, cushion(x, y + 105, 272, s - 4, d - 215, 180, 52, .08, 11)); m.add(fab, cushion(x, y - f + 255, 440, s - 8, 190, 400, 72, .2, 11).turn("x", 11, (x, y - f + 255, 440)))


@model("sofa-2", "sofa-3")
def sofa(m): couch(m, m.w, m.d, 2 if m.id == "sofa-2" else 3); m.add("linen", cushion(-m.w / 2 + 330, 20, 500, 420, 130, 400, 62, .5, 11).turn("x", 20, (0, 20, 500)).turn("z", -14, (-m.w / 2 + 330, 20, 0))); m.add("teal", cushion(m.w / 2 - 330, 10, 490, 380, 120, 370, 58, .5, 11).turn("x", 20, (0, 10, 490)).turn("z", 12, (m.w / 2 - 330, 10, 0))); m.keep = [480, 400, 300]


@model("sofa-corner")
def csofa(m):
    fab = "fabric"; W, D = 2700, 1700; yb = -D / 2; m.add("walnut", *[spar((x, y, 0), (x, y, 92), 34, 44) for x, y in ((-1260, -760), (1260, -760), (1260, -40), (-1260, 760), (-420, 760), (-420, -60))]); m.add(fab, box(0, yb + 470, 88, W - 300, 880, 190, 20, 3), box(-830, 100, 88, 880, 1440, 190, 20, 3))
    m.add(fab, cushion(0, yb + 105, 90, W - 40, 210, 690, 70, .05, 11), cushion(W / 2 - 95, yb + 465, 88, 190, 910, 500, 62, .07, 11), cushion(-W / 2 + 95, 0, 88, 190, D - 10, 500, 62, .07, 11)); m.add(fab, cushion(-735, 150, 272, 840, 1400, 185, 55, .06, 13))
    for k in (0, 1): x = -315 + 737 * (k + .5); m.add(fab, cushion(x, yb + 565, 272, 732, 700, 180, 52, .08, 11))
    for k in range(3): x = -735 + 742 * k + (k > 0) * 30; m.add(fab, cushion(x, yb + 255, 440, 716, 190, 400, 72, .2, 11).turn("x", 11, (x, yb + 255, 440)))
    m.add("linen", cushion(-950, -420, 500, 430, 130, 400, 62, .5, 11).turn("x", 20, (0, -420, 500)).turn("z", -20, (-950, -420, 0))); m.add("teal", cushion(950, -380, 490, 400, 120, 380, 58, .5, 11).turn("x", 20, (0, -380, 490)).turn("z", 14, (950, -380, 0))); m.keep = [600, 500, 300]


@model("armchair")
def arm(m): couch(m, 850, 850, 1, arm=150, h=800, fab="leather"); m.keep = [200, 250, 300]


@model("bean-bag")
def bean(m):
    rng = np.random.default_rng(2); prof = [(0, 0), (330, 0), (430, 60), (450, 170), (420, 300), (340, 440), (230, 560), (120, 660), (50, 730), (26, 750), (0, 752)]; P = even(smooth_path(prof, 120, 5), 26); s = lathe(0, 0, 0, [tuple(p) for p in P], 48, 80); a = np.arctan2(s.v[:, 1], s.v[:, 0]); k = 1 + .025 * np.sin(a * 6) + .012 * np.sin(a * 13 + s.v[:, 2] / 60); s.v[:, 0] *= k; s.v[:, 1] *= k; s.v[:, 1] += np.clip(s.v[:, 2] - 300, 0, 999) * -.25; m.add("charcoal", s)


@model("coffee-table")
def ctable(m): m.add("walnut", slab(0, 0, 388, 1100, 600, 32, 60, 8), slab(0, 0, 140, 960, 460, 20, 30, 4)); m.add("powder", *[spar((i * 490, j * 240, 0), (i * 450, j * 210, 390), 22, 30) for i, j in corners(2, 2)]); m.add("linen", box(-250, 30, 420 - .1 - 0, 1, 1, .1, 0).no_ink()); m.keep = [150, 150, 60]


@model("coffee-round")
def rtable(m): m.add("marble", lathe(0, 0, 0, [(0, 370), (385, 370), (400, 380), (400, 394), (394, 400), (0, 400)], 72)); m.add("brass", lathe(0, 0, 0, [(0, 0), (235, 0), (238, 8), (120, 22), (46, 60), (34, 180), (60, 330), (150, 368), (0, 370)], 56, 50))


@model("drawer-unit")
def ped(m): [put(m, castor(i, j, 38)) for i, j in corners(330, 480)]; cupboard(m, 400, 540, 556, 44, [3], "white", "steel", grip="cup", rowsh=[.5, .25, .25]); m.keep = [50, 50, 100]


BOOKS = ["red", "blue", "green", "linen", "charcoal", "leather", "orange", "teal", "light", "walnut"]


def books(m, rng, x0, x1, y, z, h, full=.85):
    x = x0
    while x < x0 + (x1 - x0) * full:
        t, hh, dd = rng.uniform(16, 42), h * rng.uniform(.66, .9), rng.uniform(150, 205); m.add(BOOKS[rng.integers(len(BOOKS))], box(x + t / 2, y - 10, z, t - 1.5, dd, hh, 2)); x += t


@model("bookcase")
def bookcase(m):
    rng = np.random.default_rng(3); m.add("oak", *shell(0, 0, 0, 800, 300, 2000, 22)); zs = [22 + 326 * k for k in range(7)]; m.add("oak", *[box(0, 4, z, 756, 280, 22, 1) for z in zs[1:6]])
    for k in range(6): books(m, rng, -374, 374, 0, zs[k] + (22 if k else 0), 290, [.95, .7, .9, .5, .88, .4][k])
    m.add("clay", lathe(250, 0, zs[3] + 22, [(0, 0), (50, 0), (72, 70), (50, 150), (26, 190), (34, 210), (0, 204)], 32, 60)); m.add("white", lathe(200, 0, zs[5] + 22, [(0, 0), (70, 0), (80, 90), (70, 92), (0, 80)], 32)); m.add("leaf", *[frond((200, 0, zs[5] + 100), a * 2.4, 130, 26, 1.1, .4) for a in range(12)]); m.keep = [60, 60, 60]


@model("cube-shelf")
def cubes(m):
    rng = np.random.default_rng(5); n = 4; t = 38; s = (1470 - t) / n; at = [-735 + t / 2 + s * k for k in range(n + 1)]; m.add("white", *[box(x, 0, 0, t, 390, 1470, 2) for x in at[:: n]], *[box(0, 0, 735 + z - t / 2, 1470 - 2 * t, 388, t, 1) for z in at], *[box(x, -2, t, 16, 384, 1470 - 2 * t, 0) for x in at[1:-1]], box(0, -192, 10, 1440, 4, 1450, 0))
    for i in range(n):
        for j in range(n):
            x, z = at[i] + s / 2, 735 + at[j] + t / 2; k = (i * 3 + j * 5) % 4
            if k == 0: m.add("linen", box(x, 20, z + 2, s - 44, 340, s - 60, 12, 3)); m.add("leather", tube([(x - 40, 192, z + 230), (x - 30, 200, z + 212), (x + 30, 200, z + 212), (x + 40, 192, z + 230)], 9, 10))
            elif k == 1: books(m, rng, x - s / 2 + 22, x + s / 2 - 22, 50, z, 300, .95)
            elif k == 2: [m.add(BOOKS[rng.integers(10)], box(x - s / 2 + 26 + q * 5.2, 20, z, 4.4, 312, 312, 0).no_ink()) for q in range(50)]
    m.keep = [60, 60, 60]


@model("whiteboard")
def board(m): m.add("alu", cut(box(0, -5, 0, 1800, 24, 1200, 3), box(0, 10, 18, 1764, 20, 1164, 0))); m.add("enamel", box(0, -2, 16, 1768, 6, 1168, 0)); m.add("alu", box(0, 12, 2, 900, 36, 14, 3)); m.add("red", cyl(-60, 16, 15, 14, 110, "x")); m.add("blue", cyl(90, 16, 15, 14, 110, "x")); m.add("dark", box(260, 14, 15, 110, 30, 26, 5)); m.keep = [60, 10, 60]
