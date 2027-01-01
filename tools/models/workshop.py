"""Benches, storage, woodwork and garage things."""
from parts import *
from home import tap
from printers import FIL
from cars import wheel

RED = {"paint": 0xa82019}


def timber_bench(m, w, d, h, shelf=True, vice=True):
    m.add("oak", *[box(0, -d / 2 + d / 4 * (k + .5), h - 60, w, d / 4 - 1, 60, 3) for k in range(4)]); m.add("pine", *legs(w, d, h - 60, 95, 40, 4), *[box(0, j * (d / 2 - 62), h - 180, w - 270, 42, 120, 3) for j in (-1, 1)], *[box(i * (w / 2 - 62), 0, h - 180, 42, d - 270, 120, 3) for i in (-1, 1)])
    if shelf: m.add("pine", *[box(0, j * (d / 2 - 62), 170, w - 270, 42, 90, 3) for j in (-1, 1)]); m.add("ply", box(0, 0, 260, w - 90, d - 130, 18, 1))


def vice_(m, x, y, z, s=1, turn=0, mat="blue"):
    o = [(mat, cyl(0, -60, 0, 170, 22, r=4)), (mat, cyl(0, -60, 20, 130, 40, top=100)), (mat, bevel(prism("x", fillet([(-210, 60), (-10, 60), (-10, 196), (-40, 196), (-70, 130), (-210, 120)], 14), -50, 50), 6, 2)), (mat, box(0, -25, 120, 156, 34, 76, 5, 2)), (mat, box(0, 40, 70, 76, 210, 56, 6, 2)), (mat, box(0, 66, 120, 156, 34, 76, 5, 2)), ("steel", box(0, -6, 150, 150, 7, 44, 1)), ("steel", box(0, 46, 150, 150, 7, 44, 1)), ("steel", cyl(0, 150, 84, 28, 70, "y", 3)), ("steel", tube([(-95, 180, 98), (95, 180, 98)], 13)), ("steel", ball(-95, 180, 88, 22)), ("steel", ball(95, 180, 88, 22)), ("steel", box(0, -150, 120, 70, 80, 14, 3))]
    for a, q in o: m.add(a, q.scale(s, s, s).turn("z", turn).move(x, y, z))


@model("vice")
def vice(m): vice_(m, 0, 0, 0)


@model("bench-1500", "bench-2000", "bench-2400")
def bench(m): timber_bench(m, m.w, m.d, m.h); m.keep = [200, 180, 300]


def tool_drawers(m, x, w, z0, h, d, front, n, mat="paint", cols=1, sizes=None, grip=True):
    """Steel drawers with a full-width lip to pull."""
    sizes = sizes or [1 / n] * n; cw = w / cols
    for c in range(cols):
        cx = x - w / 2 + cw * (c + .5); z = z0
        for s in sizes:
            hh = h * s
            with m.slide("drawer", (0, 1, 0), d * .7): m.add(mat, box(cx, front - 10, z + 2, cw - 6, 20, hh - 4, 3, 2)); m.add("alu", box(cx, front + 1, z + hh - 20, cw - 24, 12, 13, 3, 2)); m.add("dark", box(cx, front - 20 - d * .45, z + 6, cw - 30, d * .88, 4, 0), *[box(cx + i * (cw / 2 - 18), front - 20 - d * .45, z + 6, 4, d * .88, hh * .6, 0) for i in (-1, 1)], box(cx, front - 20 - d * .88, z + 6, cw - 36, 4, hh * .6, 0))
            z += hh


@model("bench-drawers")
def dbench(m):
    m.add("oak", box(0, 0, 860, 1800, 700, 40, 4, 2)); m.colours = {"paint": 0x2f3a42}; m.keep = [620, 200, 200]
    for i in (-1, 1): m.add("paint", *shell(i * 620, -14, 50, 540, 620, 810, 16)); tool_drawers(m, i * 620, 508, 66, 780, 600, 322, 5, sizes=[.3, .22, .18, .15, .15]); m.add("dark", box(i * 620, -20, 0, 520, 560, 50, 0))
    m.add("ply", box(0, -10, 200, 700, 600, 20, 1)); m.add("paint", box(0, -310, 220, 700, 16, 640, 1))


@model("bench-island")
def island(m):
    m.add("ply", slab(0, 0, 800, 2400, 1200, 24, 20, 2), box(0, 0, 824, 2396, 1196, 34, 2)); m.add("pine", *[box(i, j, 100, 95, 95, 700, 4) for i, j in corners(2130, 930)], *[box(0, j * 465, z, 2040, 42, 110, 3) for j in (-1, 1) for z in (690, 130)], *[box(x, 0, z, 42, 850, 110, 3) for x in (-1065, 0, 1065) for z in (690, 130)]); m.add("ply", box(0, 0, 240, 2150, 950, 18, 1)); [put(m, castor(i, j, 100)) for i, j in corners(2130, 930)]; m.add("dark", *[cyl(x, y, 857.6, 20, 1, r=0).no_ink() for x in rows(20, 2280) for y in rows(10, 1080)]); m.keep = [250, 250, 250]


@model("electronics-bench")
def ebench(m):
    w, d = 1500, 750; m.add("white", box(0, 0, 720, w, d, 30, 4, 2)); m.add("powder", *legs(w, d, 720, 45, 15), *[box(i * 735, -350, 750, 30, 45, 750, 2) for i in (-1, 1)], *[box(0, -225 + j * 145, z, 1440, 10, 30, 1) for z in (1080, 1420) for j in (-1, 1)], box(0, -350, 160, 1400, 30, 50, 2)); m.add("oak", *[box(0, -225, z, 1440, 285, 20, 2) for z in (1080, 1420)]); m.add("light", box(0, -366, 780, 1440, 10, 280, 0)); m.add("teal", box(-60, 110, 750, 900, 480, 3, 0)); m.add("lamp", box(0, -140, 1408, 1200, 24, 12, 2)); m.add("alu", box(0, -340, 780, 1400, 24, 40, 2)); m.add("dark", *[box(x, -327, 786, 34, 3, 28, 1) for x in rows(12, 1300)])
    def unit(x, z, ww, hh, scr): m.add("dark", box(x, -220, z, ww, 210, hh, 6, 2)); m.add("picture", box(x - ww * .18, -114, z + hh * .25, ww * .5, 2, hh * .6, 1)); m.add("light", *[cyl(x + ww * .2 + 22 * k, -110, z + hh * (.3 + .3 * q), 12, 8, "y", 2) for k in range(2) for q in (0, 1)])
    unit(-430, 1100, 340, 160, 1); unit(-60, 1100, 220, 130, 1); unit(220, 1100, 220, 130, 1)
    for k in range(6): m.add(FIL[k], box(-580 + 130 * k, -230, 1440, 110, 180, 58, 4))
    m.add("dark", box(460, -40, 753, 110, 130, 90, 6, 2)); m.add("picture", box(460, 26, 790, 60, 1.6, 30, 0)); m.add("steel", tube([(560, 30, 753), (560, 60, 840)], 22)); m.add("blue", spar((560, 40, 800), (556, 110, 880), 16, 10)); m.add("black", spar((-650, -300, 750), (-650, -300, 1000), 16), spar((-650, -300, 1000), (-520, 60, 1030), 14), lathe(0, 0, 0, [(0, 0), (70, 0), (74, 14), (70, 26), (0, 26)], 32).move(-500, 110, 1010)); m.add("glass", cyl(-500, 110, 1008, 110, 4, r=0)); m.add("pcb", box(-80, 120, 754, 160, 110, 4, 0)); m.add("black", *[box(-120 + 40 * k, 130, 758, 20, 26, 5, 1) for k in range(3)]); m.keep = [200, 150, 100]


@model("tool-chest", "tool-chest-wide", "tool-tower")
def chest(m):
    w, d = m.w, m.d; H = 1000 if m.w > 1000 else 960 if m.id == "tool-tower" else 980; base = 130; two = m.w > 1000; m.colours = {"paint": 0xa82019 if m.id != "tool-chest-wide" else 0x23272b}; [put(m, castor(i, j, 110)) for i, j in corners(w - 130, d - 130)]
    m.add("paint", *shell(0, -14, base - 8, w, d - 30, H - base - 24, 20)); tool_drawers(m, 0, w - 36, base + 12, H - base - 64, d - 70, d / 2 - 8, 6, cols=2 if two else 1, sizes=[.28, .2, .16, .12, .12, .12]); m.add("rubber" if not two else "oak", box(0, 0, H - 34, w, d, 34, 6, 2)); m.add("steel", tube([(w / 2 - 6, -130, H - 110), (w / 2 + 34, -130, H - 100), (w / 2 + 34, 130, H - 100), (w / 2 - 6, 130, H - 110)], 24, 24))
    if m.id == "tool-tower":
        m.add("paint", *shell(0, -30, H, w - 30, 390, 420, 18, top=False)); tool_drawers(m, 0, w - 62, H + 16, 310, 330, 168, 4)
        with m.hinge("lid", (0, -220, H + 420), (1, 0, 0), 68): m.add("paint", box(0, -28, H + 420, w - 26, 396, 62, 10, 3)); m.add("alu", box(0, 170, H + 426, 300, 10, 22, 3))
    m.keep = [100, 100, 200]


@model("toolbox")
def toolbox(m):
    m.colours = {"paint": 0xa82019}; m.add("paint", *shell(0, 0, 0, 480, 236, 180, 4, top=False), box(0, 118, 0, 480, 4, 178, 1)); m.add("dark", box(0, 0, 100, 460, 210, 4, 0))
    with m.hinge("lid", (0, -118, 180), (1, 0, 0), 95): m.add("paint", bevel(prism("x", [(-120, 180), (120, 180), (120, 196), (60, 222), (-60, 222), (-120, 196)], -241, 241), 4, 2)); m.add("steel", tube([(-110, 0, 218), (-105, 0, 244), (105, 0, 244), (110, 0, 218)], 14, 14)); m.add("steel", *[box(i * 160, 122, 160, 40, 6, 44, 2) for i in (-1, 1)])


@model("tool-stack")
def stack(m):
    m.add("dark", box(0, -222, 90, 400, 22, 30, 3)); m.add("alu", *[box(i * 190, -224, 90, 22, 22, 960, 4) for i in (-1, 1)]); m.add("black", tube([(-190, -224, 1040), (-190, -218, 1066), (190, -218, 1066), (190, -224, 1040)], 28, 20)); [m.add("rubber", cyl(i * 250, -150, 0, 200, 50, "x", 10)) for i in (-1, 1)]; m.add("yellow", *[cyl(i * 250, -150, 50, 100, 54, "x", 4) for i in (-1, 1)])
    for z, h, w, d in ((60, 395, 540, 440), (462, 296, 540, 380), (766, 200, 540, 380)):
        y = -2 if d > 400 else -20; m.add("black", box(0, y, z, w, d, h - 50, 24, 3), box(0, y, z + h - 56, w + 14, d + 14, 54, 18, 3)); m.add("yellow", *[box(i * 150, y + d / 2 + 5, z + h - 96, 64, 16, 76, 6, 2) for i in (-1, 1)], box(0, y + d / 2 + 2, z + h * .3, 150, 4, 30, 2)); m.add("dark", *[box(x, y + d / 2, z + 20, 14, 6, h - 110, 2) for x in (-240, 240)])


def hand_tool(m, kind, x, z, y=-18):
    """Hanging tools, flat against a board."""
    h = lambda *a: [s.move(x, y, z) for s in a]
    if kind == "hammer": m.add("oak", *h(spar((0, 0, 0), (0, 0, 240), 30, 24))); m.add("iron", *h(box(0, 0, 235, 110, 26, 30, 6, 2)))
    if kind == "spanner": m.add("chrome", *h(slab(0, 0, 0, 1, 1, 1, .1, 0).no_ink(), box(0, 0, 20, 16, 7, 170, 2), hoop(0, 0, 14, 38, 11, "y", tall=8), cut(cyl(0, 0, 180, 46, 8, "y", 1), box(0, 0, 206, 18, 30, 40, 0))))
    if kind == "driver": m.add("red", *h(cyl(0, 0, 120, 32, 100, r=8))); m.add("steel", *h(cyl(0, 0, 0, 8, 125)))
    if kind == "pliers": m.add("blue", *h(tube([(-10, 0, 130), (-30, 0, 90), (-22, 0, 0)], 16, 40), tube([(10, 0, 130), (30, 0, 90), (22, 0, 0)], 16, 40))); m.add("iron", *h(spar((0, 0, 120), (0, 0, 195), 40, 14)))
    if kind == "saw": m.add("steel", *h(prism("y", [(-190, 60), (190, 100), (190, 190), (-190, 130)], -1, 1))); m.add("oak", *h(cut(box(245, 0, 70, 120, 22, 140, 12, 2), box(250, 0, 105, 56, 60, 70, 12, 2))))
    if kind == "square": m.add("steel", *h(box(0, 0, 0, 30, 2, 280, 0))); m.add("walnut", *h(box(-60, 0, 0, 150, 18, 44, 2)))


@model("pegboard")
def peg(m):
    m.add("ply", box(0, -25, 0, 1200, 9, 800, 1)); m.add("dark", *[box(x, -20, z, 7, .8, 7, 0).no_ink() for x in rows(30, 1180) for z in rows(20, 780, 390)])
    for k, x, z in (("hammer", -520, 420), ("hammer", -400, 440), ("spanner", -290, 480), ("spanner", -230, 470), ("spanner", -170, 490), ("spanner", -110, 480), ("driver", -20, 500), ("driver", 40, 500), ("driver", 100, 500), ("driver", 160, 500), ("pliers", 260, 500), ("pliers", 360, 500), ("pliers", 460, 500), ("saw", -360, 130), ("square", 130, 90)): hand_tool(m, k, x, z)
    m.add("yellow", lathe(0, 0, 0, [(36, -12), (52, -12), (52, 12), (36, 12), (36, -12)], 32).turn("x", 90).move(320, -4, 320)); m.add("charcoal", hoop(320, 0, 180, 130, 26, "y"), hoop(480, 0, 180, 130, 26, "y")); m.add("steel", *[cyl(x, 5, z, 8, 50, "y") for x, z in ((320, 370), (480, 240), (320, 240))]); m.keep = [60, 20, 60]


def steel_cupboard(m, w, d, h, shelves, mat="paint", col=0x59636a, high=False):
    m.colours = {"paint": col}; cupboard(m, w, d, h, 0, ["l", "r"], mat, "alu", shelves, 14, high=high); m.add("dark", *[box(i * w / 4 + q, d / 2 + .2, h - 90 - k * 14, 2 + 40, 1.4, 3, 0).no_ink() for i in (-1, 1) for q in (0,) for k in range(5)])


@model("wall-cabinet-ws")
def wcab(m): steel_cupboard(m, m.w, m.d, m.h, 1, high=True); m.keep = [80, 60, 120]


@model("tall-cabinet-ws")
def tcab(m): steel_cupboard(m, m.w, m.d, m.h, 4); m.keep = [80, 60, 120]


@model("shelving-heavy")
def shelving(m):
    w, d, h = m.w, m.d, m.h; rng = np.random.default_rng(8); m.add("blue", *[prism("z", [(i * w / 2, j * d / 2), (i * (w / 2 - 50), j * d / 2), (i * (w / 2 - 50), j * (d / 2 - 4)), (i * (w / 2 - 4), j * (d / 2 - 4)), (i * (w / 2 - 4), j * (d / 2 - 50)), (i * w / 2, j * (d / 2 - 50))], 0, h) for i in (-1, 1) for j in (-1, 1)]); m.keep = [80, 80, 150]
    for z in (100, 700, 1300, 1950): m.add("orange", *[box(0, j * (d / 2 - 8), z - 50, w - 12, 12, 70, 1) for j in (-1, 1)], *[box(i * (w / 2 - 8), 0, z - 50, 12, d - 24, 50, 1) for i in (-1, 1)]); m.add("ply", box(0, 0, z, w - 12, d - 28, 16, 1))
    for z in (116, 716, 1316):
        x = -w / 2 + 60
        while x < w / 2 - 260:
            bw, bh, k = rng.uniform(220, 400), rng.uniform(190, 400), int(rng.integers(4)); c = x + bw / 2; x += bw + 24
            if x > w / 2 - 40: break
            if k < 2: m.add("linen", box(c, 0, z, bw, 400, bh, 2)); m.add("light", box(c, 0, z + bh, 50, 400, .8, 0).no_ink())
            elif k == 2: m.add("frosted", box(c, 0, z, bw - 20, 380, bh * .8, 14, 2)); m.add("blue", box(c, 0, z + bh * .8, bw, 400, 24, 8, 2))
            else: m.add("charcoal", box(c, 0, z, bw, 380, bh * .7, 12, 2)); m.add("yellow", box(c, 0, z + bh * .7, bw + 4, 390, 30, 8, 2))


@model("parts-drawers")
def pdraw(m):
    m.add("charcoal", *shell(0, -6, 0, 380, 148, 560, 8)); rng = np.random.default_rng(1)
    for i, x in enumerate(rows(5, 364)):
        for j in range(10):
            z = 8 + 54.4 * j; m.add("frosted", box(x, 74, z + 2, 69, 4, 49, 1)); m.add("white", box(x, 77, z + 16, 30, 6, 6, 1).no_ink()); m.add(FIL[int(rng.integers(10))], box(x, 50, z + 4, 60, 36, 16 + rng.uniform(0, 20), 3).no_ink())


@model("bins-wall")
def bins(m):
    m.add("powder", box(0, -106, 0, 900, 8, 900, 1), *[box(0, -98, z, 890, 8, 14, 0) for z in (190, 405, 620, 835)])
    for r in range(4):
        n = (4, 5, 6, 6)[r]; z = 20 + 215 * r; col = ("blue", "red", "yellow", "green")[r]
        for x in rows(n, 890):
            w = 890 / n - 12; d = 185 - r * 12; h = 150 - 12 * r; y0 = -98; pr = lambda a, b: prism("x", [(y0, z), (y0 + d, z), (y0 + d + 18, z + h * .45), (y0 + d * .62, z + h), (y0, z + h)], a, b, 1)
            m.add(col, pr(x - w / 2, x - w / 2 + 4), pr(x + w / 2 - 4, x + w / 2), box(x, y0 + d / 2, z, w - 6, d, 4, 0), box(x, y0 + 3, z, w - 6, 4, h, 0), prism("x", [(y0 + d, z), (y0 + d + 4, z), (y0 + d + 22, z + h * .45), (y0 + d + 18, z + h * .45)], x - w / 2 + 3, x + w / 2 - 3)); m.add("white", box(x, y0 + d + 15, z + 20, w * .4, 2, 24, 0).turn("x", -14, (x, y0 + d + 15, z + 20)).no_ink()); m.add("steel", box(x, y0 + d / 2, z + 5, w - 14, d - 14, h * .3, 4).no_ink())


@model("timber-rack")
def track(m):
    rng = np.random.default_rng(4); m.add("powder", *[box(x, -220, 0, 60, 60, 1800, 3) for x in (-1000, 0, 1000)], *[box(x, 0, 0, 60, 480, 40, 3) for x in (-1000, 0, 1000)], *[bevel(prism("x", [(-190, z), (250, z + 20), (250, z + 40), (-190, z + 50)], x - 20, x + 20), 2, 1) for x in (-1000, 0, 1000) for z in (380, 880, 1380)], *[box(0, -220, z, 1940, 40, 40, 2) for z in (200, 1740)])
    for z, n in ((432, 3), (932, 4), (1432, 3)):
        for q in range(n):
            y = -165
            while y < 190: bw, l = rng.choice([45, 70, 95, 140]), rng.uniform(1700, 2390); m.add(("pine", "oak", "wood", "ply")[int(rng.integers(4))], box(rng.uniform(-1, 1) * (2400 - l) / 2, y + bw / 2, z + 44 * q, l, bw - 3, 42, 2)); y += bw
    m.keep = [200, 100, 200]


@model("sheet-rack")
def sheets(m):
    m.add("powder", box(0, 0, 130, 1500, 60, 40, 3), *[box(x, 0, 130, 60, 700, 40, 3) for x in (-650, 0, 650)], *[spar((x, -270, 170), (x, 0, 1380), 40, 40, 4) for x in (-650, 650)], box(0, 0, 1350, 1360, 40, 40, 2)); [put(m, castor(i, j, 125)) for i, j in corners(1300, 620)]
    for k, (mat, w, h, t) in enumerate((("ply", 1400, 1100, 18), ("ply", 1400, 1000, 18), ("walnut", 1200, 1180, 12), ("linen", 1300, 900, 25), ("oak", 1100, 1000, 18))): m.add(mat, box(0, 60 + k * 44, 172, w, t, h, 1).turn("x", 11, (0, 60 + 44 * k, 172)))


@model("drill-press", "bench-drill")
def drill(m):
    b = m.id != "drill-press"; k = .72 if b else 1; H = m.h; m.colours = {"paint": 0x2d5a46}; w, d = m.w, m.d; cy = -d * .27; cd = 80 * (.7 if b else 1); tz = 220 if b else 850; hz = H - 350 * k
    m.add("iron", box(0, 0, 0, w, d, 42 * k, 10, 3)); m.add("dark", *[box(i * w * .22, d * .12, 42 * k - .6, 14, d * .4, 1.4, 0).no_ink() for i in (-1, 1)]); m.add("steel", cyl(0, cy, 40 * k, cd, H - 120 * k)); m.add("paint", cyl(0, cy, 40 * k, cd * 1.7, 90 * k, r=8), cyl(0, cy, tz - 60 * k, cd * 1.6, 90 * k, r=8), box(0, cy + 70 * k, tz - 36 * k, 60 * k, 130 * k, 40 * k, 6)); m.add("iron", slab(0, d * .09, tz, w * .9, w * .9, 30 * k, 22, 3)); m.add("dark", cyl(0, d * .12, tz + 30 * k - .5, 30 * k, 1, r=0))
    m.add("paint", box(0, d * .04, hz, 210 * k, d * .78, 210 * k, 26 * k, 4)); m.add("dark", box(0, -10 * k, hz + 205 * k, 220 * k, d * .88, 105 * k, 34 * k, 4), cyl(0, -d * .36, hz - 30 * k, 150 * k, 220 * k, r=10)); py = d * .24; m.add("steel", cyl(0, py, hz - 90 * k, 60 * k, 100 * k), cyl(0, py, hz - 150 * k, 46 * k, 64 * k, top=34 * k, r=3) if 0 else spar((0, py, hz - 84 * k), (0, py, hz - 150 * k), 50 * k, 32 * k), cyl(0, py, hz - 250 * k, 10 * k, 110 * k)); hx = 108 * k; m.add("steel", cyl(hx + 8, py - 20, hz + 40 * k, 50 * k, 30, "x"), *[spar((hx + 18, py - 20, hz + 65 * k), (hx + 26, py - 20 + math.cos(a) * 130 * k, hz + 65 * k + math.sin(a) * 130 * k), 11 * k) for a in (1.2, 3.3, 5.4)]); m.add("red", *[ball(hx + 26, py - 20 + math.cos(a) * 135 * k, hz + 65 * k + math.sin(a) * 135 * k - 15 * k, 30 * k) for a in (1.2, 3.3, 5.4)], cyl(-40 * k, d * .43, hz + 120 * k, 26 * k, 8, "y")); m.add("green", cyl(-40 * k, d * .43, hz + 80 * k, 26 * k, 8, "y")); m.add("light", box(30 * k, d * .432, hz + 60 * k, 70 * k, 3, 110 * k, 2))


@model("table-saw")
def tsaw(m):
    m.add("grey", box(-250, 0, 60, 560, 620, 740, 8, 2), box(-250, 0, 0, 600, 660, 60, 4)); m.add("iron", box(-250, -60, 804, 700, 690, 46, 4, 2), box(-700, -60, 806, 196, 690, 42, 3)); m.add("ply", box(450, -60, 806, 690, 690, 42, 2)); m.add("dark", *[box(x, -60, 849.4, 19, 690, 1.2, 0).no_ink() for x in (-430, -80)], box(-250, -60, 849.6, 90, 380, 1, 0)); m.add("powder", *[box(i, j, 0, 44, 44, 806, 2) for i, j in ((760, 250), (760, -360))], box(0, 465, 770, 1600, 70, 46, 4)); m.add("alu", box(0, 470, 816, 1590, 46, 4, 0))
    blade = cut(cyl(-250, -60, 700, 250, 3, "x", 0, 60), box(-250, -60, 600, 60, 400, 249, 0)); m.add("steel", blade); m.add("tint", box(-250, -90, 872, 60, 280, 60, 10, 2)); m.add("steel", box(-250, -230, 850, 4, 50, 130, 2)); m.add("alu", box(110, -10, 852, 50, 900, 62, 3)); m.add("dark", box(110, 480, 800, 90, 70, 90, 6)); m.add("yellow", spar((110, 500, 890), (110, 520, 960), 18)) if 0 else None
    m.add("steel", cyl(-250, 322, 480, 190, 16, "y", 6), cyl(-200, 340, 530, 24, 50, "y")); m.add("black", box(-470, 318, 600, 90, 24, 130, 6)); m.add("green", cyl(-470, 334, 675, 34, 10, "y")); m.add("red", cyl(-470, 334, 615, 50, 16, "y")); m.add("dark", cyl(-250, -380, 200, 150, 160, "y")); m.add("iron", box(-80, 120, 851, 150, 60, 22, 4), spar((-80, 120, 870), (-80, 160, 940), 20)) if 0 else None


@model("band-saw")
def bsaw(m):
    m.colours = {"paint": 0xb9bcb8}; m.add("paint", box(-20, 0, 60, 560, 400, 560, 14, 3), box(-20, 0, 1260, 600, 300, 590, 50, 4), box(-255, -20, 560, 130, 220, 760, 8, 2), box(-20, 0, 0, 500, 360, 62, 4)); m.add("dark", *[hoop(-10, 151, 1555, 380, 6, "y", tall=3), box(-20, 201, 120, 420, 3, 420, 6)]); m.add("iron", box(110, 20, 930, 500, 440, 40, 4, 2), box(60, 0, 850, 200, 200, 80, 10)); m.add("steel", box(116, 0, 620, 1.2, 16, 650, 0), box(116, -30, 1060, 30, 40, 210, 3)); m.add("alu", box(20, 0, 970, 20, 480, 90, 2)); m.add("black", box(116, 30, 1090, 60, 30, 60, 4), cyl(-290, 150, 1400, 130, 20, "y", 5) if 0 else box(-255, 92, 900, 70, 20, 120, 5)); m.add("red", cyl(-255, 104, 920, 36, 12, "y")); m.add("green", cyl(-255, 104, 975, 26, 8, "y")); m.add("steel", cyl(300, 0, 1500, 22, 50, "x"), *[box(i * 250 - 20, j * 150, 0, 60, 60, 20, 4) for i, j in corners(2, 2)])


def mitre(m, x=0, y=0, z=0):
    g = []; a = lambda mat, *s: g.extend((mat, q) for q in s)
    a("alu", box(0, 90, 0, 520, 330, 70, 20, 3), box(0, -50, 70, 590, 30, 76, 4)); a("iron", cyl(0, 90, 70, 330, 18, r=3)); a("dark", box(0, 190, 74, 16, 280, 15, 1), box(0, 300, 40, 70, 90, 40, 12, 3)); a("yellow", box(0, -60, 300, 170, 150, 90, 20, 3))
    a("steel", *[tube([(i * 50, -340, 190), (i * 50, -60, 190)], 28) for i in (-1, 1)]); a("alu", box(0, -60, 90, 150, 80, 150, 14, 3)); blade = cyl(0, 30, 200, 300, 3, "x", 0, 60); guard = cut(cyl(0, 30, 190, 330, 46, "x", 6, 48), box(0, 30, 150, 100, 400, 200, 0)); a("steel", blade); a("yellow", guard); a("black", box(100, 10, 330, 150, 130, 130, 26, 4), tube([(0, 60, 510), (0, 160, 540), (0, 220, 500), (0, 190, 440)], 34, 40)); a("dark", tube([(0, -100, 430), (0, -180, 460), (0, -300, 380)], 50, 60)) ; a("charcoal", ball(0, -330, 250, 130, 120, 220)); a("rubber", *[cyl(i, j + 90, 0, 40, 10) for i, j in corners(460, 260)])
    for mat, s in g: m.add(mat, s.move(x, y, z))


@model("mitre-saw")
def msaw(m): mitre(m)


@model("mitre-station")
def mstat(m):
    m.add("dark", *[box(i * 1000, -20, 0, 980, 600, 60, 0) for i in (-1, 1)]); m.add("oak", *[box(i * 1000, 0, 884, 1000, 700, 36, 3, 2) for i in (-1, 1)], box(0, 0, 756, 1000, 700, 30, 2)); m.add("pine", box(0, 300, 690, 1000, 40, 66, 2)); m.keep = [1050, 150, 200]
    for i in (-1, 1): cupboard(m, 1000, 680, 824, 60, [3, "r"] if i < 0 else ["l", 3], "ply", "ply", 1, grip="cup", gripmat="black", x=i * 1000)
    m.add("alu", *[box(i * 1000, -290, 920, 980, 30, 2 if 0 else 1, 0).no_ink() for i in (-1, 1)]); mitre_lite = mitre


@model("planer")
def planer(m):
    m.colours = {"paint": 0xb9bcb8}; m.add("paint", box(0, 0, 40, 600, 520, 680, 12, 3), box(0, 0, 0, 560, 480, 40, 2)); m.add("iron", box(-290, 20, 790, 510, 330, 44, 4, 2), box(290, 20, 786, 510, 330, 44, 4, 2), box(0, 0, 720, 560, 420, 70, 6)); m.add("steel", cyl(0, 20, 746, 80, 320, "y")); m.add("alu", box(0, -170, 836, 1000, 24, 64, 3)); m.add("dark", box(0, 262, 420, 420, 6, 110, 4), cyl(-310, 60, 470, 160, 20, "x", 5)); m.add("red", box(0, 60, 836, 110, 300, 18, 8, 2), cyl(200, 264, 620, 50, 16, "y")); m.add("green", cyl(140, 264, 630, 34, 10, "y")); m.add("steel", cyl(-330, 100, 540, 18, 50, "x"))


@model("router-table")
def rtab(m):
    m.add("powder", *[spar((i * 340, j * 240, 0), (i * 290, j * 200, 866), 46, 46, 4) for i, j in corners(2, 2)], *[box(0, j * 226, 260, 600, 30, 40, 2) for j in (-1, 1)]); m.add("ply", cut(box(0, 0, 866, 800, 600, 24, 3), cyl(0, 20, 800, 100, 200, r=0))); m.add("blue", box(0, 20, 884, 240, 300, 6.6, 3) if 0 else cut(box(0, 20, 882, 230, 300, 9, 3), cyl(0, 20, 800, 54, 200, r=0))); m.add("steel", cyl(0, 20, 850, 12, 50), cyl(0, 20, 885, 30, 15, r=2)); m.add("dark", cyl(0, 20, 660, 100, 200, r=10)); m.add("alu", cut(box(0, -80, 890, 790, 40, 10 if 0 else 10, 2), box(0, -80, 880, 1, 1, 1, 0)))


@model("belt-sander")
def sander(m):
    m.add("grey", box(0, 0, 10, 470, 360, 120, 14, 3), box(150, -100, 120, 190, 240, 300, 20, 3)); m.add("rubber", *[cyl(i, j, 0, 40, 14) for i, j in corners(400, 300)]); belt = prism("x", [(y * 1.0, z) for y, z in [(-230 + 55 - 55 * math.sin(a), 185 - 55 * math.cos(a)) for a in np.linspace(0, math.pi, 10)] + [(230 - 55 + 55 * math.sin(a), 185 + 55 * math.cos(a)) for a in np.linspace(0, math.pi, 10)]], -205, -35); m.add("clay", belt); m.add("iron", box(-15, 0, 140, 26, 420, 90, 4)); m.add("clay", cyl(150, 30, 130, 260, 6, "y")); m.add("iron", cyl(150, 20, 124, 274, 16, "y", 3), box(150, 130, 230, 290, 170, 16, 3)); m.add("red", cyl(-120, 184, 40, 44, 14, "y")); m.add("steel", cyl(-190, 0, 246, 14, 60)); m.add("dark", *[box(i * 265, 0, 0, 70, 50, 36, 4) for i in (-1, 1)])


@model("bench-grinder")
def grinder(m):
    m.colours = {"paint": 0x2d5a46}; m.add("iron", box(0, 0, 0, 200, 190, 24, 6, 2), box(0, 0, 20, 110, 130, 70, 12, 2)); m.add("paint", cyl(0, 0, 70, 150, 220, "x", 14), box(0, 0, 212, 50, 60, 30, 6)); m.add("stone", *[cyl(i * 160, 0, 46, 190, 26, "x", 2, 48) for i in (-1, 1)]); m.add("paint", *[cut(cyl(i * 160, 0, 34, 214, 46, "x", 3, 48), box(i * 160, 70, 60, 80, 120, 130, 0), cyl(i * 160, 0, 44, 194, 34, "x", 0, 48)) for i in (-1, 1)]); m.add("steel", *[cyl(i * 190, 0, 131, 20, 30, "x") for i in (-1, 1)], *[box(i * 160, 104, 120, 60, 40, 6, 1) for i in (-1, 1)], *[tube([(i * 120, 10, 250), (i * 140, 70, 285), (i * 160, 90, 270)], 7, 20) for i in (-1, 1)]); m.add("glass", *[box(i * 160, 84, 236, 90, 4, 44, 1).turn("x", 30, (0, 84, 236)) for i in (-1, 1)]); m.add("red", box(0, 97, 30, 40, 8, 24, 2))


@model("compressor")
def compressor(m):
    m.colours = {"paint": 0x23588c}; t = lathe(0, 0, 0, [(0, -480), (90, -470), (150, -440), (185, -390), (185, 390), (150, 440), (90, 470), (0, 480)], 40, 50).turn("y", 90).move(0, 0, 320); m.add("paint", t); m.add("rubber", *[cyl(-340, j * 165, 0, 180, 46, "x" if 0 else "y", 8) for j in (-1, 1)], cyl(360, 0, 0, 70, 90)); m.add("steel", box(0, 0, 500, 720, 300, 12, 3), tube([(430, -110, 420), (540, -110, 470), (540, 110, 470), (430, 110, 420)], 26, 30)); m.add("black", lathe(0, 0, 0, [(0, -130), (90, -130), (105, -110), (105, 110), (90, 130), (0, 130)], 32).turn("y", 90).move(-200, 0, 625)); m.add("iron", box(160, 0, 512, 190, 200, 130, 12), *[box(160 + k, 0, 640 + 15 * q, 170, 170, 7, 3) for k in (0,) for q in range(8)], box(160, 0, 752, 190, 190, 40, 8)); m.add("paint", cyl(0, 130, 520, 260, 50, "y", 6) if 0 else box(-20, 150, 512, 560, 44, 280, 40, 3)); m.add("dark", box(-20, 173, 560, 460, 2, 190, 10)); m.add("copper", tube([(230, 0, 740), (300, 0, 740), (320, 0, 520), (280, 0, 500)], 14, 30)); m.add("steel", *[cyl(x, 110, 480, 50, 26, "y") for x in ()], *[lathe(0, 0, 0, [(0, 0), (26, 0), (26, 14), (0, 14)], 24).turn("x", -90).move(x, 180, 440) for x in (330, 400)]); m.add("red", box(360, 60, 500, 70, 60, 90, 8))


@model("dust-extractor")
def dustx(m):
    m.add("powder", box(0, 0, 70, 900, 550, 40, 4)); [put(m, castor(i, j, 70)) for i, j in corners(760, 430)]; x = -180; m.add("frosted", cyl(x, 0, 120, 480, 660, r=30)); m.add("straw", lathe(x, 0, 126, [(0, 0), (225, 0), (230, 190), (150, 240), (0, 290)], 32, 60).no_ink()); m.add("iron", cyl(x, 0, 770, 520, 90, r=4)); m.add("linen", lathe(x, 0, 860, [(0, 0), (240, 0), (252, 60), (256, 400), (250, 900), (225, 1070), (120, 1135), (0, 1140)], 40, 50), hoop(x, 0, 900, 516, 12)); m.add("green", cyl(250, 0, 110 + 90, 400, 180, "y", 12)); m.add("dark", cyl(250, 130, 290, 220, 120, "y", 10), cyl(250, -200, 320, 160, 130, "y", 4)); m.add("iron", tube([(250, 0, 590), (250, 0, 800), (100, 0, 815), (40, 0, 815)], 140, 120)); m.add("black", box(390, 190, 450, 70, 40, 110, 6)); m.add("red", cyl(390, 212, 470, 32, 8, "y"))


@model("shop-vac")
def vac(m): [put(m, castor(i, j, 60)) for i, j in corners(260, 260)]; m.add("steel", cyl(0, 0, 60, 380, 330, r=14)); m.add("black", lathe(0, 0, 380, [(190, 0), (200, 10), (200, 30), (180, 60), (170, 150), (130, 180), (0, 185)], 40, 50)); m.add("yellow", hoop(0, 0, 396, 408, 18)); m.add("black", tube([(-90, 0, 550), (-84, 0, 606), (84, 0, 606), (90, 0, 550)], 26, 24), tube([(0, 190, 300), (0, 250 - 50, 280), (120, 200, 120), (190, 60, 90), (190, -80, 200)], 44, 60)); m.add("steel", *[box(i * 196, 0, 340, 14, 40, 70, 3) for i in (-1, 1)]); m.add("red", box(0, 168, 470, 40, 8, 26, 3))


@model("welder")
def welder(m):
    m.colours = {"paint": 0xa82019}; m.add("powder", box(0, 20, 120, 400, 820, 20, 4), *[box(i * 170, -330, 130, 30, 30, 760, 3) for i in (-1, 1)], box(0, -330, 700, 340, 30, 30, 2)); m.add("paint", box(0, 110, 150, 270, 580, 400, 14, 3)); m.add("black", box(0, 398, 160, 250, 10, 370, 6)); m.add("picture", box(0, 404, 430, 120, 2, 60, 1)); m.add("steel", *[cyl(x, 410, 370, 40, 16, "y", 4) for x in (-60, 60)], *[cyl(x, 412, 190, 50, 22, "y") for x in (-70, 70)]); m.add("dark", *[box(i * 136, 110, 200 + 20 * k, 1.5, 300, 7, 0).no_ink() for i in (-1, 1) for k in range(9)], tube([(-110, 0, 550), (-110, 0, 600), (110, 0, 600), (110, 0, 550)], 24, 20)); m.add("green" if 0 else "iron", lathe(0, -330, 145, [(0, 0), (100, 0), (105, 20), (105, 740), (70, 820), (40, 840), (40, 860), (0, 860)], 36, 50)); m.add("brass", cyl(0, -330, 1000, 40, 60), cyl(0, -290, 1020, 30, 60, "y"), *[lathe(0, 0, 0, [(0, 0), (30, 0), (30, 16), (0, 16)], 24).move(i * 46, -290, 1040) for i in (-1, 1)]); m.add("rubber", *[cyl(i * 215, -330, 0, 250, 44, "x", 8) for i in (-1, 1)], *[s for a, s in castor(-150, 380, 100) + castor(150, 380, 100) if a == "rubber"]); m.add("steel", *[cyl(i * 215, -330, 70, 110, 48, "x") for i in (-1, 1)], *[s for a, s in castor(-150, 380, 100) + castor(150, 380, 100) if a != "rubber"]); m.add("black", tube(smooth_path([(-70, 420, 212), (-70, 470, 190), (-190, 440, 140), (-215, 200, 300), (-180, 60, 560), (-150, 30, 480), (-190, 120, 330)], 80), 22))


@model("welding-table")
def wtable(m):
    top = cut(box(0, 0, 820, 1200, 800, 30, 4, 2), *[cyl(x, y, 800, 16, 90, r=0, seg=10) for x in rows(12, 1200) for y in rows(8, 800)]); m.add("steel", top); m.add("powder", *[box(0, j * 385, 740, 1180, 14, 80, 1) for j in (-1, 1)], *[box(i * 585, 0, 740, 14, 756, 80, 1) for i in (-1, 1)], *[box(i, j, 20, 70, 70, 740, 4) for i, j in corners(1060, 660)], *[box(0, j * 330, 180, 990, 40, 40, 2) for j in (-1, 1)]); m.add("rubber", *[cyl(i, j, 0, 80, 22) for i, j in corners(1060, 660)]); m.add("dark", box(0, 0, 800, 1160, 750, 16, 0).no_ink()); m.keep = [150, 150, 200]


@model("engine-hoist")
def hoist(m):
    m.colours = {"paint": 0xa82019}; m.add("paint", *[spar((i * 250, -560, 110), (i * 440, 700, 110), 74, 64, 4) for i in (-1, 1)], box(0, -560, 74, 760, 90, 76, 5), box(0, -560, 140, 90, 90, 1260, 5), spar((0, -600, 1380), (0, 640, 1500), 92, 84, 4), *[spar((i * 340, -540, 130), (i * 40, -560, 900), 30) for i in (-1, 1)]); m.add("black", spar((0, -500, 620), (0, -260, 1080), 74, 74)); m.add("chrome", spar((0, -260, 1080), (0, -140, 1400), 36)); m.add("steel", tube([(0, 620, 1470), (0, 620, 1300)], 12), hoop(0, 620, 1180, 70, 16, "x"), spar((90, -500, 640), (180, -420, 760), 20)); [put(m, castor(x, y, 100)) for x, y in ((-340, -600), (340, -600), (-440, 690), (440, 690))]


@model("car-lift")
def lift(m):
    m.colours = {"paint": 0x1f4f86}
    for i in (-1, 1): m.add("paint", box(i * 1560, 0, 20, 280, 340, 2880, 6, 2), box(i * 1520, 0, 0, 360, 1100, 20, 3)); m.add("dark", box(i * 1418, 0, 100, 6, 190, 2700, 0)); m.add("iron", *[box(i * 1690, y, 20, 20, 20, 30, 3) for y in (-400, 400)])
    m.add("iron", slab(0, 0, 0, 2700, 220, 22, 6, 6))
    with m.slide("arms", (0, 0, 1), 1750):
        for i in (-1, 1):
            m.add("yellow", box(i * 1440, 0, 200, 130, 400, 560, 8, 2))
            for j in (-1, 1): a, b = (i * 1400, j * 150, 290), (i * 860, j * 480, 290); m.add("yellow", spar(a, b, 110, 90, 4), spar((i * 1000, j * 394, 290), (i * 760, j * 541, 290), 70, 70, 4)); m.add("rubber", cyl(i * 770, j * 535, 325, 130, 50, r=5))
    m.add("black", box(1560, 182, 1300, 180, 30, 260, 6)); m.add("green", cyl(1530, 200, 1440, 40, 14, "y")); m.add("red", cyl(1590, 200, 1440, 50, 20, "y")); m.add("steel", cyl(1750 - 60, 0, 1100, 150, 300) if 0 else box(1560, 190, 1000, 140, 50, 180, 20, 3))


@model("tyre-stack")
def tyres(m):
    for k in range(4):
        for mat, s in wheel(680, 430, 222, "five", "alu"):
            if mat == "rubber" or k == 3: m.add(mat, s.turn("y", -90).move(4 * math.sin(k * 2), 4 * math.cos(k * 3), 112 + 224 * k))


@model("jack-stand")
def jack(m):
    m.colours = {"paint": 0xa82019}; m.add("paint", *[bevel(prism("x", fillet([(-310, 30), (290, 30), (290, 80), (40, 130), (-240, 150), (-310, 110)], 16), i * 110, i * 90), 3, 1) for i in (-1, 1)], box(0, -200, 50, 190, 160, 70, 10), spar((0, -120, 90), (0, 180, 126), 70, 60, 4)); m.add("steel", cyl(0, 200, 110, 100, 30, r=5), cyl(0, 200, 138, 70, 14), *[box(math.cos(a) * 42, 200 + math.sin(a) * 42, 138, 20, 20, 22, 3) for a in (.8, 2.4, 3.9, 5.5)], spar((0, -250, 120), (0, -330, 175), 34)); m.add("iron", *[cyl(i * 140, 250, 0, 90, 44, "x", 6) for i in (-1, 1)], *[cyl(i * 130, -250, 0, 80, 34, "x", 5) for i in (-1, 1)], cyl(0, 250, 30, 24, 260, "x"))


@model("step-ladder")
def ladder(m):
    m.add("alu", *[spar((i * 245, 420, 0), (i * 190, 30, 1370), 52, 46, 4) for i in (-1, 1)], *[spar((i * 245, -430, 0), (i * 190, -60, 1340), 36, 32, 4) for i in (-1, 1)], *[box(0, 420 - 390 * t + 0, 1370 * t, 450 - 90 * t, 90, 26, 3) for t in (.2, .4, .6, .8)], *[box(0, -430 + 370 * t, 1340 * t, 450 - 90 * t, 20, 30, 2) for t in (.25, .7)]); m.add("black", box(0, -10, 1350, 420, 260, 50, 14, 3)); m.add("rubber", *[box(i * 245, y, 0, 56, 60, 34, 5) for i in (-1, 1) for y in (422, -422)]); m.add("dark", *[tube([(i * 222, 250, 600), (i * 222, -260, 620)], 10) for i in (-1, 1)])


@model("fire-extinguisher")
def extinguisher(m): m.add("red", lathe(0, 0, 0, [(0, 0), (72, 0), (78, 8), (78, 330), (66, 385), (34, 410), (20, 420), (0, 420)], 36, 50)); m.add("light", lathe(0, 0, 0, [(78.6, 150), (78.6, 290)], 36).no_ink() if 0 else weld(lathe(0, 0, 0, [(78.5, 150), (79, 150), (79, 290), (78.5, 290)], 36)).no_ink()); m.add("black", box(0, 20, 440, 26, 120, 16, 4).turn("x", 8, (0, 0, 440)), box(0, 20, 470, 28, 130, 14, 4).turn("x", 16, (0, -30, 470)), tube([(0, -30, 440), (50, -70, 420), (84, -40, 300), (80, -10, 120)], 20, 40), lathe(0, 0, 0, [(0, 0), (22, 0), (12, 70), (0, 70)], 20).move(80, -10, 70)); m.add("steel", cyl(0, 0, 415, 40, 36), cyl(22, 0, 428, 26, 10, "x")); m.add("yellow", cyl(0, 42, 452, 16, 8, "x"))


@model("work-light")
def wlight(m):
    for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6): c, s = math.cos(a), math.sin(a); m.add("yellow", spar((c * 345, s * 345, 14), (c * 25, s * 25, 620), 26)); m.add("steel", spar((c * 190, s * 190, 310), (0, 0, 240), 12)); m.add("rubber", ball(c * 345, s * 345, 0, 40, 40, 30))
    m.add("steel", cyl(0, 0, 200, 34, 900), cyl(0, 0, 1050, 26, 560)); m.add("yellow", cyl(0, 0, 600, 52, 60), cyl(0, 0, 1060, 46, 50), box(0, 0, 1590, 640, 30, 30, 4))
    for i in (-1, 1): m.add("yellow", box(i * 175, 10, 1560, 290, 50, 230, 14, 3)); m.add("black", *[box(i * 175 + k, -26, 1580, 8, 30, 190, 1) for k in rows(12, 250)]); m.add("lamp", box(i * 175, 36, 1578, 256, 3, 194, 4)); m.add("steel", tube([(i * 175 - 155, 10, 1680), (i * 175 - 155, 10, 1600)], 10))


@model("fume-extractor")
def fume(m): m.add("light", box(0, -20, 10, 260, 250, 240, 16, 3)); m.add("dark", *[box(0, 105, 40 + 14 * k, 170, 3, 6, 1) for k in range(9)], cyl(60, -60, 245, 90, 20), box(0, 130, 10, 60, 1, 1, 0).no_ink()); m.add("led", box(90, 106, 200, 16, 2, 16, 0).no_ink()); m.add("black", tube(smooth_path([(-40, -60, 250), (-40, -60, 330), (-40, 20, 380), (-30, 90, 340)], 60), 50)); m.add("frosted", lathe(0, 0, 0, [(26, 0), (80, -60), (84, -60), (30, 4), (26, 0)], 32).turn("x", 30).move(-30, 96, 346))


# ---- Euro containers
def euro(x, y, z, h, mat="grey", w=600, d=400, lid=False):
    """A 600 x 400 stacking box, long side across unless w and d say otherwise."""
    o = [(mat, tray(x, y, z, w - 8, d - 8, h, 12, 22, 8, 8, 0, 3)), (mat, hoop_rect(x, y, z + h - 26, w, d, 24)), (mat, *[box(x + i * (w / 2 - 4), y, z + 20, 8, 30, h - 46, 2) for i in (-1, 1)]), (mat, *[box(x + k, y + j * (d / 2 - 4), z + 14, 10, 8, h - 40, 2) for j in (-1, 1) for k in (-w * .3, -w * .1, w * .1, w * .3)])]
    if lid: o.append((mat, box(x, y, z + h - 4, w, d, 14, 6, 2)))
    return [(a, s) for a, *ss in o for s in ss]


def hoop_rect(x, y, z, w, d, h, t=10):
    o, i = rounded(w, d, 24, 4, x, y), rounded(w - 2 * t, d - 2 * t, 16, 4, x, y); return cut(prism("z", o, z, z + h), prism("z", i, z - 5, z + h + 5))


ECOL = ["grey", "blue", "red", "charcoal", "grey", "green", "blue", "yellow"]


@model("euro-rack-8", "euro-rack-12", "euro-rack-wide", "euro-rack-mobile")
def eurorack(m):
    """Every container slides out like a drawer."""
    cols, rows_, h = {"euro-rack-8": (2, 4, 320), "euro-rack-12": (2, 6, 220), "euro-rack-wide": (4, 5, 270), "euro-rack-mobile": (1, 5, 170)}[m.id]; mob = m.id.endswith("mobile"); z0 = 130 if mob else 60; step = (m.h - z0 - 40) / rows_; cw = (m.w - 30) / cols; rng = np.random.default_rng(3); xs = [-m.w / 2 + 15 + cw * k for k in range(cols + 1)]
    m.add("alu", *[box(x, j * (m.d / 2 - 15), z0 - 40, 30, 30, m.h - z0 + 34, 2) for x in xs for j in (-1, 1)], *[box(0, j * (m.d / 2 - 15), z, m.w - 30, 28, 30, 1) for j in (-1, 1) for z in (z0 - 40, m.h - 36)], *[box(x, 0, z, 28, m.d - 60, 30, 1) for x in xs for z in (z0 - 40, m.h - 36)])
    if mob: [put(m, castor(i, j, 90)) for i, j in corners(m.w - 30, m.d - 30)]; m.add("oak", box(0, 0, m.h - 8, m.w, m.d, 8, 1))
    else: m.add("rubber", *[cyl(x, j * (m.d / 2 - 15), 0, 40, 22) for x in xs for j in (-1, 1)])
    for c in range(cols):
        x = (xs[c] + xs[c + 1]) / 2
        for r in range(rows_):
            z = z0 + step * r; m.add("steel", *[prism("y", [(x + i * (cw / 2 - 15), z), (x + i * (cw / 2 - 36), z), (x + i * (cw / 2 - 36), z - 3), (x + i * (cw / 2 - 18), z - 3), (x + i * (cw / 2 - 18), z + 26), (x + i * (cw / 2 - 15), z + 26)], -m.d / 2 + 20, m.d / 2 - 20) for i in (-1, 1)]); k = ECOL[int(rng.integers(8))]
            with m.slide("container", (0, 1, 0), 300): put(m, euro(x, 0, z + 1, min(h, step - 22), k)); m.add("white", box(x, 201.5, z + 50, 130, 1.5, 60, 1)); m.add(FIL[int(rng.integers(10))], box(x, 0, z + 10, 540, 340, min(h, step - 22) * rng.uniform(.3, .75), 20, 2).no_ink())


@model("euro-box-120", "euro-box-220", "euro-box-320")
def eurobox(m): put(m, euro(0, 0, 0, m.h, "grey"))


@model("euro-stack")
def eurostack(m):
    m.add("dark", hoop_rect(0, 0, 90, 620, 420, 50, 40)); [put(m, castor(i, j, 92)) for i, j in corners(500, 300)]; z = 142
    for h, k in ((320, "grey"), (220, "blue"), (220, "grey"), (120, "red")): put(m, euro(0, 0, z, h, k)); z += h - 6
    m.add("dark", box(0, 0, z + 1, 600, 400, 16, 6, 2))
