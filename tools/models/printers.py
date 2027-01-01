"""3D printers and what goes with them."""
from parts import *


def spool_(x, y, z, axis="x", t=66, mat="red", dia=200):
    """Centre at (x, y, z)."""
    R = dia / 2; sh = [("dark", lathe(0, 0, 0, [(27, -t / 2), (R, -t / 2), (R, -t / 2 + 4), (R * .5, -t / 2 + 4), (27, -t / 2 + 4)], 32).no_ink() if 0 else lathe(0, 0, 0, [(27, -t / 2), (R, -t / 2), (R, -t / 2 + 4), (27, -t / 2 + 4)], 32)), ("dark", lathe(0, 0, 0, [(27, t / 2 - 4), (R, t / 2 - 4), (R, t / 2), (27, t / 2)], 32)), (mat, lathe(0, 0, 0, [(28, -t / 2 + 3.9), (R * .9, -t / 2 + 3.9), (R * .9, t / 2 - 3.9), (28, t / 2 - 3.9)], 32)), ("dark", lathe(0, 0, 0, [(27, t / 2), (26, t / 2), (26, -t / 2), (27, -t / 2)], 20).no_ink())]
    for _, s in sh:
        if axis == "x": s.turn("y", 90)
        if axis == "y": s.turn("x", 90)
        s.move(x, y, z)
    return sh


FIL = ["red", "orange", "yellow", "green", "blue", "teal", "white", "charcoal", "light", "walnut"]


def benchy(m, x, y, z, s=1, mat="orange"):
    """Something on the bed."""
    hull = loft([[(x + px * s * k, y + py * s, z + h * s) for px, py in ((-15, -30), (15, -30), (16, 5), (8, 28), (0, 38), (-8, 28), (-16, 5))] for h, k in ((0, .7), (10, .95), (20, 1.05))]); m.add(mat, hull, box(x, y - 8 * s, z + 20 * s, 22 * s, 24 * s, 18 * s, 1), box(x, y - 8 * s, z + 38 * s, 27 * s, 30 * s, 3 * s, 0), cyl(x, y + 8 * s, z + 20 * s, 7 * s, 26 * s, r=0))


@model("bambu-p1s", "bambu-p2s", "bambu-x1c", "bambu-h2d", "prusa-core-one", "prusa-core-one-l", "corexy-350")
def box_printer(m):
    w, d, h = m.w, m.d, m.h; bed = {"bambu-h2d": 340, "prusa-core-one": 250, "prusa-core-one-l": 300, "corexy-350": 350}.get(m.id, 256); pr = "prusa" in m.id; diy = m.id == "corexy-350"; mat = "alu" if m.id == "bambu-x1c" else "black" if diy or pr else "dark"; acc = "orange" if pr else "red" if diy else "steel"
    t = 22 if not diy else 30; zt = h - 26; m.add("rubber", *[cyl(i, j, 0, 34, 12) for i, j in corners(w - 70, d - 70)]); m.add(mat, box(0, 0, 10, w, d - 10, 62, 6, 2), *[box(i * (w / 2 - t / 2), j * ((d - 10) / 2 - t / 2), 10, t, t, h - 36, 4, 2) for i, j in corners(2, 2)], box(0, -d / 2 + 11, 70, w - 30, 8, h - 100, 0), *[box(0, j * ((d - 10) / 2 - t / 2), h - 60, w - 20, t, 36, 2) for j in (-1, 1)], *[box(i * (w / 2 - t / 2), 0, h - 60, t, d - 50, 36, 2) for i in (-1, 1)])
    m.add("tint" if not pr else "dark", *[box(i * (w / 2 - 5), 0, 72, 4, d - 62, h - 132, 0) for i in (-1, 1)])
    with m.hinge("lid", (0, -d / 2 + 14, zt), (1, 0, 0), 70): m.add(mat, cut(box(0, 0, zt, w, d - 10, 26, 6, 2), box(0, 6, zt - 10, w - 70, d - 90, 60, 0))); m.add("tint", box(0, 6, zt + 14, w - 66, d - 86, 4, 0))
    with m.hinge("door", (-w / 2 + 6, d / 2 - 8, 0), (0, 0, 1), 110): m.add("tint", box(0, d / 2 - 4, 76, w - 16, 5, h - 140, 1)); m.add(acc, box(w / 2 - 30, d / 2 - 1, h / 2 - 40, 10, 2, 90, 0) if 0 else handle(w / 2 - 34, d / 2 - 3, h / 2, 80, mat_out=3, up=True) if 0 else box(w / 2 - 30, d / 2 - 2.6, h / 2 - 40, 14, 5, 90, 2))
    bz = h * .46; m.add("dark", slab(0, 8, bz - 16, bed + 14, bed + 14, 10, 8, 1)); m.add("iron", slab(0, 8, bz - 6, bed, bed, 5, 8, 1)); m.add("steel", *[cyl(x, y, 72, 10, h - 140, r=0) for x, y in ((-w / 2 + 50, 0), (w / 2 - 50, -60), (w / 2 - 50, 70))]); benchy(m, -20, 10, bz - 1, 1.5, FIL[hash_(m.id)])
    gy = -30; gz = h - 96; m.add("steel", tube([(-w / 2 + 26, gy, gz), (w / 2 - 26, gy, gz)], 11), tube([(-w / 2 + 26, gy, gz + 26), (w / 2 - 26, gy, gz + 26)], 11), *[tube([(i * (w / 2 - 30), -d / 2 + 30, gz + 13), (i * (w / 2 - 30), d / 2 - 30, gz + 13)], 9) for i in (-1, 1)]); n = 2 if "h2d" in m.id else 1; m.add("black" if not pr else "dark", box(-20, gy + 26, gz - 34, 60 * n, 58, 84, 8, 3)); m.add("brass", *[spar((-20 + 30 * (k - (n - 1) / 2), gy + 26, gz - 34), (-20 + 30 * (k - (n - 1) / 2), gy + 26, gz - 46), 9, 2) for k in range(n)]); m.add(acc, box(-20, gy + 55.6, gz - 10, 34, 2, 34, 1))
    m.add("black", box(w * .24 if not pr else w * .3, d / 2 - 5, h - 56, 110 if not pr else 90, 10, 30, 2)); m.add("picture", box(w * .24 if not pr else w * .3, d / 2 - .6 - 0, h - 52, 76, 1.2, 22, 0)); m.add("lamp", box(0, -d / 2 + 24, h - 76, w * .6, 6, 6, 0).no_ink())


def hash_(s): return sum(map(ord, s)) % 6


@model("bambu-a1", "bambu-a1-mini", "prusa-mk4s", "printer-ender")
def slinger(m):
    w, d, h = m.w, m.d, m.h; bed = {"bambu-a1": 256, "bambu-a1-mini": 184, "prusa-mk4s": 250, "printer-ender": 235}[m.id]; one = m.id == "bambu-a1-mini"; pr = "prusa" in m.id; end = "ender" in m.id; body = "light" if "bambu" in m.id else "black"; acc = "orange" if pr else "steel"; gy = -d * .12; spoolh = 0 if not pr else 0
    m.add(body, box(0, 0, 8, w * (.9 if one else .78 if not end else .9), d * .36, 52, 14, 3)); m.add("rubber", *[cyl(i, j, 0, 30, 10) for i, j in corners(w * .66, d * .28)]); m.add("steel", *[tube([(i * bed * .22, -d / 2 + 14, 62), (i * bed * .22, d / 2 - 14, 62)], 10) for i in (-1, 1)]); m.add("black", *[box(0, j * (d / 2 - 12), 24, bed * .6, 20, 50, 5) for j in (-1, 1)])
    m.add("dark", slab(0, 10, 72, bed + 8, bed + 8, 8, 10, 1)); m.add("iron", slab(0, 10, 80, bed, bed, 4, 8, 1)); benchy(m, 20, 20, 84, 1.3, FIL[hash_(m.id)])
    if one: m.add(body, box(-w / 2 + 40, gy, 8, 78, 84, h - 8, 14, 3)); m.add("steel", box(-w / 2 + 40, gy + 42, 80, 30, 3, h - 110, 1)); x0, x1 = -w / 2 + 20, w / 2
    else: m.add(body if not end else "powder", *[box(i * (w / 2 - 24), gy, 8, 44, 46, h - 8, 5, 2) for i in (-1, 1)], box(0, gy, h - 40, w - 60, 40, 38, 5, 2), box(0, gy, 8, w - 40, 60, 40, 8)); m.add("steel", *[cyl(i * (w / 2 - 62), gy, 48, 9, h - 90, r=0) for i in (-1, 1)]); x0, x1 = -w / 2 + 30, w / 2 - 30
    gz = h * .5; m.add(body if not pr else "dark", box((x0 + x1) / 2, gy + 36, gz, x1 - x0, 24, 34, 4, 2)); hx = -w * .1; m.add("dark" if not pr else "black", box(hx, gy + 62, gz - 26, 62, 52, 96, 9, 3)); m.add(acc, box(hx, gy + 88.6, gz + 6, 36, 2, 36, 1)); m.add("brass", spar((hx, gy + 66, gz - 26), (hx, gy + 66, gz - 38), 9, 2)); m.add("white", tube(smooth_path([(hx, gy + 60, gz + 68), (hx, gy + 40, h * .92), (hx + 80, gy - 20, h * .97), (hx + 110, gy - 40, h * .7)], 60), 5))
    m.add("black", box(w * .26, d * .19 if not pr else d * .19, 18, 100, 30, 60, 6, 2).turn("x", -25, (0, d * .19, 18))); m.add("picture", box(w * .26, d * .19 + 15, 28, 78, 1.6, 42, 0).turn("x", -25, (0, d * .19, 18)))


@model("prusa-xl")
def xl(m):
    w, d, h = 700, 720, 900; m.add("black", box(0, 0, 10, 700, 720, 80, 8, 2), *[box(i * 330, j * 340, 90, 40, 40, 790, 3) for i, j in corners(2, 2)], *[box(0, j * 340, 850, 620, 40, 50, 3) for j in (-1, 1)], *[box(i * 330, 0, 850, 40, 640, 50, 3) for i in (-1, 1)], box(0, -352, 90, 620, 8, 760, 0)); m.add("rubber", *[cyl(i, j, 0, 50, 12) for i, j in corners(560, 580)]); m.add("dark", box(0, 0, 260, 380, 380, 14, 3)); m.add("iron", *[box(x, y, 274, 88, 88, 5, 1) for x in rows(4, 360) for y in rows(4, 360)]); m.add("steel", *[cyl(i * 290, 0, 90, 16, 760) for i in (-1, 1)], *[tube([(-310, y, 800), (310, y, 800)], 12) for y in (30, 60)]); benchy(m, 0, 20, 279, 2.6, "orange")
    for k, x in enumerate(rows(5, 520)): m.add("dark", box(x, -270, 640, 66, 70, 140, 8, 3)); m.add("orange", box(x, -234, 700, 36, 2, 40, 1)); m.add("white", tube(smooth_path([(x, -270, 780), (x, -280, 860), (x * 1.15, -330, 890), (x * 1.2, -350, 700)], 60), 5))
    m.add("black", box(230, 352, 20, 170, 16, 64, 4)); m.add("picture", box(230, 360.6, 30, 120, 1, 46, 0)); m.add("orange", box(-200, 360.5, 40, 130, 1, 22, 0).no_ink())


@model("resin-printer", "resin-printer-small")
def resin(m):
    w, d, h = m.w, m.d, m.h; b = h * .37; m.add("black", box(0, 0, 0, w, d, b, 12, 3)); m.add("picture", box(0, d / 2 + .4, b * .35, w * .36, 1.4, b * .34, 1)); m.add("iron", tray(0, 10, b - 2, w * .74, d * .5, 36, 10, 16, 6, 6, n=3)); m.add("teal", box(0, 10, b + 10, w * .68, d * .42, 4, 0)); m.add("steel", box(0, -d * .33, b, 70, 40, h - b - 30, 3), cyl(0, -d * .26, b, 14, h - b - 50)); m.add("iron", box(0, 6, b + (h - b) * .42, w * .66, d * .36, 24, 3), box(0, -d * .1, b + (h - b) * .42 + 24, 60, d * .46, 34, 4)); m.add("steel", cyl(0, 6, b + (h - b) * .42 + 58, 36, 24)); m.add("teal", *[box(x, 6, b + (h - b) * .42 - 40, 26, 26, 40, 2) for x in rows(4, w * .5)])
    with m.slide("cover", (0, 0, 1), h * .55): s = tray(0, 0, -h, w - 4, d - 4, h - b, 5, 26, 5, 0, 0, 3).scale(1, 1, -1).move(0, 0, 0); m.add("amberglass", s)


@model("wash-cure")
def wash(m): m.add("black", box(0, 0, 0, 300, 300, 92, 20, 3)); m.add("picture", cyl(0, 149, 30, 40, 2, "y", 0)); m.add("steel", cyl(0, 0, 92, 200, 12), cyl(0, 0, 400, 50, 20)); m.add("amberglass", cyl(0, 0, 92, 270, 312, r=6)); m.add("teal", *[box(x, y, 104, 30, 30, 70 + 20 * (x > 0), 3) for x, y in ((-40, 0), (40, 20), (0, -50))])


@model("filament-dryer")
def dryer(m): m.add("black", box(0, 0, 0, 390, 170, 70, 14, 3)); m.add("picture", box(0, 85, 24, 80, 1.6, 30, 0)); [put(m, spool_(x, 0, 152, "y", 66, c, 176)) for x, c in ((-95, "orange"), (95, "blue"))]; m.add("glass", box(0, 0, 70, 388, 168, 184, 24, 3)); m.add("black", box(0, 0, 250, 120, 30, 10, 3))


@model("ams")
def ams(m):
    m.add("dark", box(0, 0, 0, 368, 283, 92, 20, 3)); [put(m, spool_(x, 0, 112, "x", 62, c, 186)) for x, c in zip(rows(4, 312), ("red", "white", "teal", "yellow"))]; m.add("steel", *[box(x, 141, 30, 40, 2, 12, 2) for x in rows(4, 312)]); m.add("led", *[box(x, 142, 50, 6, 1, 6, 0).no_ink() for x in rows(4, 312)])
    dome = [(-141, 92), (141, 92), (141, 130), (112, 190), (50, 222), (-50, 222), (-112, 190), (-141, 130)]
    with m.hinge("lid", (0, -138, 96), (1, 0, 0), 70): m.add("tint", prism("x", fillet(dome, 40), -182, 182)); m.add("dark", box(0, 138, 92, 120, 8, 12, 3))


@model("filament-rack")
def frack(m):
    rng = np.random.default_rng(6); m.add("powder", *[box(i * 485, j * 125, 0, 30, 30, 1800, 2) for i in (-1, 1) for j in (-1, 1)], *[box(i * 485, 0, z, 26, 220, 26, 1) for i in (-1, 1) for z in (40, 900, 1770)], box(0, -125, 1766, 940, 26, 30, 1)); 
    for z in (100, 460, 820, 1180, 1540):
        m.add("steel", *[tube([(-475, y, z), (475, y, z)], 20) for y in (-62, 62)])
        for x in rows(8, 920):
            if rng.uniform() > .07: put(m, spool_(x, 0, z + 88, "x", 66, FIL[int(rng.integers(10))]))


@model("spool")
def spool(m): put(m, [(a, s.move(0, 0, 33)) for a, s in spool_(0, 0, 0, "z")]) 


@model("printer-enclosure")
def encl(m):
    w, h = 700, 900; m.add("alu", *[box(i, j, 0, 30, 30, h, 2) for i, j in corners(670, 670)], *[box(0, j * 335, z, 640, 30, 30, 1) for j in (-1, 1) for z in (0, 870)], *[box(i * 335, 0, z, 30, 640, 30, 1) for i in (-1, 1) for z in (0, 870)]); m.add("ply", box(0, 0, 8, 650, 650, 14, 0)); m.add("glass", box(0, 0, 884, 644, 644, 5, 0), *[box(i * 335, 0, 30, 4, 640, 840, 0) for i in (-1, 1)], box(0, -335, 30, 640, 4, 840, 0))
    for i, s, n in ((-1, "l", "left door"), (1, "r", "right door")): 
        with m.hinge(n, (i * 322, 340, 0), (0, 0, 1), -i * 110): m.add("glass", box(i * 161, 340, 34, 316, 5, 832, 0)); m.add("steel", handle(i * 24, 342, 450, 110, mat_out=8, up=True))
    m.add("lamp", box(0, 300, 864, 400, 14, 6, 0).no_ink())
