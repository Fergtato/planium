"""Computers, screens, sound and games."""
from parts import *


def fan(m, x, y, z, dia, axis="y", lit="teal"):
    """Faces +y, or -x for axis x."""
    s = [(lit, hoop(0, 0, 0, dia, 7, "y", 32, 8, 10)), ("black", cyl(0, 0, -dia * .15, dia * .3, 8, "y", 2))] + [("dark", thicken(grid(3, 1, lambda u, v: (math.cos(a + v * .35) * dia * (.14 + .33 * u), -3 + 6 * v, math.sin(a + v * .35) * dia * (.14 + .33 * u))), 1.4).no_ink()) for a in np.linspace(0, 6.283, 8)[:-1]]
    for mat, q in s: m.add(mat, (q.turn("z", 90) if axis == "x" else q).move(x, y, z))


@model("gaming-pc", "gaming-pc-full", "pc-itx")
def pc(m):
    """Glass on the left side (-x)."""
    w, d, h = m.w, m.d, m.h; itx = m.id == "pc-itx"; fd = 92 if itx else 130 if h < 550 else 150; t = 6; m.add("rubber", *[box(i, j, 0, 26, 40, 14, 3) for i, j in corners(w - 50, d - 110)])
    m.add("powder", box(0, 0, 12, w, d - 24, 12, 2), box(0, 0, h - 12, w, d - 24, 12, 2), box(w / 2 - 3, 0, 12, 6, d - 24, h - 14, 1), box(0, -d / 2 + 14, 12, w, 6, h - 14, 1), *[box(-w / 2 + 6, j * (d / 2 - 18), 12, 12, 12, h - 14, 1) for j in (-1, 1)], box(0, 0, 24, w - 14, d - 40, h * .17, 2))
    m.add("dark", cut(box(0, d / 2 - 8, 14, w - 2, 16, h - 18, 4, 2), *[cyl(0, d / 2 - 8, 24 + h * .17 * (0 if itx else 0) + (h - 40) / (2 if itx else 3) * (k + .5) - fd / 2, fd, 40, "y", 0) for k in range(2 if itx else 3)]))
    for k in range(2 if itx else 3): fan(m, 0, d / 2 - 14, 24 + (h - 40) / (2 if itx else 3) * (k + .5), fd - 4)
    with m.hinge("glass side", (-w / 2, -d / 2 + 12, 0), (0, 0, 1), 95): m.add("tint", box(-w / 2 + 2, 0, 26, 4, d - 30, h - 40, 0))
    z = 24 + h * .17; m.add("pcb", box(w / 2 - 16, -d * .1, z + 10, 4, d * .6, h - z - 34, 0)); cx = w / 2 - 20; m.add("steel", box(cx - 30, -d * .14, h * .66, 60, 90, 90, 3)); fan(m, cx - 66, -d * .14, h * .66 + 45, 86, "x"); m.add("black", *[box(cx - 20, -d * .14 + 64 + 11 * k, h * .64, 36, 5, 110, 1) for k in range(4)]); m.add("teal", *[box(cx - 39, -d * .14 + 64 + 11 * k, h * .64, 3, 5, 110, 0).no_ink() for k in range(4)])
    g = d * .58; m.add("dark", box(cx - 56, -d / 2 + 22 + g / 2, h * .42, 110, g, 46, 6, 2)); m.add("led", box(cx - 112, -d / 2 + 22 + g / 2, h * .42 + 20, 1.4, g * .5, 5, 0).no_ink())
    if not itx: m.add("black", tube(smooth_path([(cx - 50, -d * .14 - 20, h * .66 + 60), (cx - 70, 40, h * .7 + 60), (cx - 70, 60, h - 50), (cx - 60, 110, h - 40)], 60), 14), tube(smooth_path([(cx - 50, -d * .14 + 20, h * .66 + 60), (cx - 90, 60, h * .74 + 40), (cx - 90, 80, h - 50), (cx - 80, 140, h - 40)], 60), 14)); m.add("black", box(-4, 10, h - 46, 130, d * .68, 30, 2))
    m.add("steel", *[box(x, d / 2 - 40, h - 1, 14, 8, 2, 1) for x in (20, 44)], cyl(-20, d / 2 - 40, h - 1.5, 16, 3))


@model("laptop")
def laptop(m):
    m.add("steel", slab(0, 10, 0, 355, 230, 15, 12, 4)); m.add("black", *[box(x, 40 - 18 * r, 14.6, 19, 15, 2, 1) for r in range(5) for x in rows(14, 300)]); m.add("grey", box(0, 84, 15, 120, 72, .8, 0))
    s = [("steel", slab(0, 0, 0, 355, 226, 7, 12, 3)), ("black", box(0, 2, 6.6, 345, 214, 1, 0)), ("picture", box(0, 3, 7.4, 334, 200, .8, 0))]; [m.add(a, q.move(0, 113, 0).turn("x", 104).move(0, -106, 15)) for a, q in s]


@model("monitor-24", "monitor-27", "monitor-32", "monitor-34", "monitor-49")
def monitor(m):
    w, h = m.w, m.h; sh = {"monitor-24": 320, "monitor-27": 360, "monitor-32": 422, "monitor-34": 364, "monitor-49": 360}[m.id]; c = {"monitor-34": 1500, "monitor-49": 1000}.get(m.id, 0); z = h - sh
    sag = (w / 2) ** 2 / (2 * c) if c else 0; screen(m, 0, 10 if not c else -40, z, w, sh, 20, 7, picture="picture", curve=c); y = -30 if not c else -70; m.add("steel", box(0, y - 20, 12, 56, 26, h - sh / 2, 8, 2), slab(0, -4, 0, min(w * .5, 320), 226, 12, 16, 4), box(0, y, z + sh / 2 - 50, 100, 30, 100, 6, 2))


@model("keyboard-mouse")
def kb(m):
    m.add("black", box(-90, 0, 2, 440, 140, 18, 6, 2)); m.add("dark", *[box(-90 + x, -48 + 21 * r, 18, 17.6, 17.6, 9, 3) for r in range(5) for x in rows(20, 418) if not (r == 4 and -130 < x < 20)], box(-145, 36, 18, 130, 17.6, 9, 3)); m.add("teal", box(-90, 0, 18, 424, 116, 1.5, 0).no_ink())
    s = ball(240, 10, -18, 66, 115, 58); s.v[:, 2] = np.maximum(s.v[:, 2], 1); m.add("black", s, cyl(240, -22, 26, 14, 7, "x", 2)); m.add("fabric", box(0, 0, 0, 620, 160, 2, 0))


@model("tv-43", "tv-55", "tv-65", "tv-77", "tv-85", "tv-98")
def tv(m): h = m.h; m.add("black", box(0, 4, 0, m.w, 16, h, 3)); m.add("picture", box(0, 12.6, 9, m.w - 16, 1.4, h - 20, 0)); m.add("dark", box(0, -16, h * .08, m.w * .7, 30, h * .5, 8, 2)); m.add("led", box(0, 12.6, 3, 12, 1, 3, 0).no_ink()); m.keep = [30, 20, 30]


@model("tv-unit")
def tvu(m):
    m.add("walnut", box(0, 0, 420, 1800, 400, 30, 3)); m.add("powder", *[box(i * 780, 0, 0, 30, 320, 60, 2) for i in (-1, 1)]); cupboard(m, 1790, 384, 360, 60, ["l", 2, "r"], "walnut", "ply", 1, grip=None); m.keep = [100, 80, 100]


@model("projector")
def proj(m):
    """Hangs from the ceiling, so its mount is on top."""
    m.add("white", box(0, -6, 10, 400, 310, 100, 24, 4)); m.add("black", lathe(0, 0, 0, [(0, 0), (34, 0), (34, 4), (44, 22), (48, 22), (48, 0), (0, 0)], 36).turn("x", -90).move(90, 146, 58)); m.add("tint", ball(90, 150, 30, 58, 16, 58)); m.add("dark", *[box(-110 + x, 149, 30, 5, 2, 60, 0).no_ink() for x in rows(14, 130)]); m.add("steel", cyl(0, 0, 108, 50, 22), box(0, 0, 104, 180, 180, 6, 2)); m.add("rubber", *[cyl(i, j, 0, 24, 12) for i, j in corners(320, 230)])


@model("projector-screen")
def pscr(m): m.add("white", box(0, 0, 1600, 2760, 90, 100, 14, 3), box(0, 4, 0, 2680, 20, 26, 6, 2)); m.add("dark", box(0, 4, 20, 2680, 3, 1590, 0)); m.add("bedding", box(0, 6, 60, 2600, 2, 1470, 0)); m.keep = [80, 45, 120]


@model("ps5-slim")
def ps5(m):
    body = prism("x", fillet([(-104, 6), (102, 6), (104, 352), (-98, 352)], 20), -24, 24, 4, 2); m.add("black", body, box(0, 0, 0, 80, 130, 8, 3))
    for i in (-1, 1): m.add("white", thicken(grid(10, 14, lambda u, v: (i * (30 + 17 * math.sin(v * 3.14) ** .5 * (1 - .5 * (2 * u - 1) ** 2)), (u - .5) * (i * -216), 4 + v * 354)), 4))
    m.add("led", *[box(i * 25.5, 104, 130, 1.5, 3, 190, 0).no_ink() for i in (-1, 1)])


@model("xbox-x")
def xbox(m): m.add("black", box(0, 0, 4, 151, 151, 297, 4, 2), cyl(0, 0, 0, 130, 5)); m.add("green", box(0, 0, 300.2, 128, 128, .6, 0).no_ink()); m.add("dark", *[cyl(x, y, 300, 9, 1.2, r=0).no_ink() for x in rows(9, 134) for y in rows(9, 134)]); m.add("white", cyl(-52, 76, 262, 20, 1.5, "y", 0)); m.add("dark", box(-54, 76, 60, 5, 1, 120, 0))


def wheel_(m, x, y, z, dia=290, tilt=-20):
    s = [("black_leather", hoop(0, 0, 0, dia, 28, "y", 40, 10)), ("steel", box(0, 0, -45, dia - 30, 8, 60, 3)), ("dark", cyl(0, 10, -40, 90, 24, "y", 4)), ("red", box(0, 0, dia / 2 - 22, 16, 30, 26, 2))]
    for a, q in s: m.add(a, q.turn("x", tilt).move(x, y, z))


@model("sim-rig")
def rig(m):
    al = "alu"; m.add(al, *[box(i * 240, 0, 40, 40, 1500, 80, 3) for i in (-1, 1)], *[box(0, y, 50, 440, 40, 40, 2) for y in (-700, -250, 380, 700)], *[box(i * 270, 300, 60, 40, 80, 640, 3) for i in (-1, 1)], box(0, 300, 660, 580, 60, 40, 3), box(320, 60, 380, 40, 300, 40, 2), box(300, 180, 120, 40, 40, 280, 2)); m.add("rubber", *[cyl(i, j, 0, 50, 42) for i, j in corners(480, 1420)])
    m.add("black", cushion(0, -330, 160, 480, 520, 150, 60, .05)); m.add("red", *[cushion(i * 220, -330, 190, 80, 520, 160, 38, .05, 7) for i in (-1, 1)]); t = lambda s: s.turn("x", 16, (0, -560, 260)); m.add("black", t(bevel(prism("y", fillet([(-190, 0), (-270, 420), (-280, 560), (-170, 620), (-130, 860), (130, 860), (170, 620), (280, 560), (270, 420), (190, 0)], 50), -640, -560), 24, 3, 50).move(0, 0, 240))); m.add("black_leather", t(cushion(0, -560, 280, 300, 90, 520, 36, .1)), t(cushion(0, -550, 860, 220, 80, 160, 34, .1)))
    m.add("black", box(0, 330, 690, 190, 240, 170, 16, 3)); m.add("steel", cyl(0, 190, 745, 40, 120, "y")); wheel_(m, 0, 130, 765); m.add("dark", box(0, 620, 110, 380, 200, 20, 3)); m.add("steel", *[box(x, 650, 130, 70, 14, 180, 4).turn("x", 20, (x, 650, 130)) for x in (-110, 10, 120)]); m.add("black", box(320, 40, 420, 60, 120, 60, 8)); m.add("steel", cyl(320, 40, 480, 14, 130)); m.add("black_leather", ball(320, 40, 600, 46)); screen(m, 0, 430, 820, 614, 360, 20, 6, picture="picture") if 0 else m.add("picture", box(0, 306, 880 - 20, 120, 4, 60, 2)); m.add("black", box(-320, 60, 380, 20, 40, 20, 2), box(0, 320, 850, 130, 20, 80, 4))
    m.add("dark", box(0, 0, 1195, 1, 1, 5, 0).no_ink())


@model("sim-triples")
def triples(m):
    """Curves round whoever sits in front."""
    def one(x, y, a):
        t = Model(1, 1, 1); screen(t, 0, 0, 700, 720, 420, 22, 8, picture="picture")
        for mat, s in t.groups[0]["parts"]: m.add(mat, s.turn("z", a).move(x, y))
    one(0, -110, 0); one(-610, 130, -45 + 90 - 0 if 0 else -45 * -1 * -1 if 0 else 45 * -1); one(610, 130, 45)
    m.add("alu", box(0, -190, 850, 1250, 40, 80, 3), *[box(i * 400, -190, 30, 40, 80, 1270, 3) for i in (-1, 1)], *[box(i * 400, 0, 0, 40, 750, 40, 3) for i in (-1, 1)], box(0, -190, 200, 760, 40, 40, 3), *[box(i * 625, 35, 850, 40, 420, 60, 3).turn("z", i * 30, (i * 625, 35, 0)) for i in (-1, 1)])


@model("arcade")
def arcade(m):
    side = [(-400, 0), (280, 0), (280, 870), (400, 930), (400, 1000), (110, 1130), (20, 1430), (240, 1540), (240, 1750), (-400, 1750)]
    m.add("black", *[prism("x", fillet(side, 30), i * 325, i * 305, 3, 2) for i in (-1, 1)], box(0, -380, 0, 610, 20, 1740, 0), box(0, -60, 0, 610, 620, 20, 0), box(0, 250, 20, 610, 20, 850, 1), box(0, -80, 1730, 610, 640, 18, 1), prism("x", [(260, 870), (390, 932), (390, 980), (100, 1100), (-200, 1100), (-200, 870)], -305, 305))
    for i in (-1, 1): m.add("red", prism("x", [(-360, 1000), (-60, 1000), (60, 200), (-360, 60)], i * 325, i * 326.4).no_ink()); m.add("yellow", prism("x", [(-360, 1260), (-10, 1260), (-40, 1060), (-360, 1060)], i * 325, i * 326.4).no_ink())
    m.add("picture", prism("x", [(96, 1120), (4, 1424), (-10, 1420), (82, 1116)], -260, 260)); m.add("dark", prism("x", [(106, 1106), (10, 1434), (-20, 1430), (70, 1100)], -305, 305)); m.add("lamp", prism("x", [(232, 1556), (232, 1734), (222, 1734), (222, 1556)], -300, 300)); m.add("red", box(0, 234, 1600, 420, 4, 90, 2)); m.add("dark", prism("x", [(232, 1546), (22, 1440), (0, 1450), (0, 1550)], -305, 305))
    for px in (-170, 90): m.add("steel", spar((px, 268, 1018), (px, 276, 1076), 12)); m.add("red" if px < 0 else "blue", ball(px, 278, 1070, 34)); m.add("yellow" if px < 0 else "green", *[cyl(px + 62 + 34 * (k % 3), 290 - 36 * (k // 3), 1010 + 15 * (k // 3) - 4, 26, 12, r=3) for k in range(6)])
    m.add("steel", box(0, 262, 420, 240, 6, 300, 3)); m.add("red", *[box(x, 267, 600, 30, 6, 44, 3) for x in (-50, 50)])


@model("vr-headset")
def vr(m): m.add("white", cushion(0, 80, 4, 186, 108, 104, 42, .03, 11)); m.add("black", box(0, 132, 24, 168, 12, 62, 26, 4)); m.add("dark", cushion(0, 20, 14, 170, 50, 84, 24, .0)); m.add("grey", *[tube(smooth_path([(i * 88, 50, 56), (i * 92, -50, 64), (i * 60, -130, 70), (0, -136, 72)], 60), 22, flat=6) for i in (-1, 1)], tube(smooth_path([(0, 60, 104), (0, -30, 128 - 20), (0, -136, 76)], 60), 24, flat=5)); m.add("black", box(0, 0, 0, 2, 2, 2, 0).no_ink())


def driver(m, x, y, z, d, mat="dark"):
    m.add("black", hoop(x, y, z, d, d * .1, "y", 36, 8, 8)); m.add(mat, lathe(0, 0, 0, [(d * .42, 0), (d * .36, -2), (d * .14, -d * .14), (0, -d * .1)], 36, 60).turn("x", -90).move(x, y + 2, z))


@model("speaker-floor")
def sfloor(m):
    m.add("walnut", box(0, -5, 30, 200, 310, 1020, 10, 3)); m.add("black", box(0, 0, 0, 220, 330, 30, 4)); f = 150; m.add("black", box(0, f, 50, 188, 4, 980, 4)); [driver(m, 0, f + 4, z, d) for z, d in ((330, 166), (520, 166), (710, 166))]; driver(m, 0, f + 4, 900, 60, "steel"); m.add("steel", box(0, f + 3, 70, 50, 2, 10, 0))


@model("speaker-shelf")
def sshelf(m): m.add("walnut", box(0, -5, 0, 180, 245, 320, 8, 3)); m.add("black", box(0, 117, 8, 168, 6, 304, 4)); driver(m, 0, 122, 110, 134); driver(m, 0, 122, 238, 54, "steel")


@model("subwoofer")
def sub(m): m.add("black", box(0, -8, 16, 380, 376, 384, 14, 3)); driver(m, 0, 184, 208, 310); m.add("rubber", *[cyl(i, j, 0, 40, 18) for i, j in corners(300, 300)])


@model("soundbar")
def sbar(m): m.add("charcoal", box(0, 0, 3, 1100, 110, 60, 18, 4)); m.add("black", box(0, -6, 62, 1040, 80, 3, 1), *[box(i * 440, 0, 0, 60, 90, 4, 0) for i in (-1, 1)]); m.add("led", *[box(x, 54.4, 30, 6, 1, 6, 0).no_ink() for x in rows(4, 48)]); m.keep = [60, 50, 30]


@model("av-receiver")
def avr(m): m.add("black", box(0, -14, 14, 435, 342, 150, 3)); m.add("dark", box(0, 160, 14, 435, 12, 150, 2), *[box(x, -40, 163.6, 4, 220, 1.4, 0).no_ink() for x in rows(32, 380)]); m.add("steel", cyl(-165, 174, 60, 62, 22, "y", 3), cyl(165, 174, 60, 62, 22, "y", 3), *[cyl(x, 168, 40, 10, 6, "y", 0) for x in rows(7, 190)]); m.add("picture", box(0, 167, 92, 200, 2, 36, 0)); m.add("rubber", *[cyl(i, j, 0, 46, 14) for i, j in corners(350, 250)])


@model("turntable")
def tt(m):
    m.add("walnut", box(0, 0, 16, 450, 350, 66, 5, 2)); m.add("rubber", *[cyl(i, j, 0, 50, 18, r=4) for i, j in corners(360, 260)]); m.add("steel", cyl(-50, 0, 82, 306, 16, r=3)); m.add("black", cyl(-50, 0, 98, 302, 3, r=0), *[hoop(-50, 0, 101.2, d, 1, tall=.8).no_ink() for d in range(130, 300, 16)]); m.add("red", cyl(-50, 0, 101, 100, .8, r=0)); m.add("steel", cyl(-50, 0, 101, 7, 12), cyl(175, -110, 82, 56, 34, r=4), tube([(175, -150, 126), (175, -110, 126), (172, 30, 122), (120, 104, 116)], 9, 60), cyl(175, -152, 110, 32, 30, "y", 3)); m.add("black", box(114, 112, 104, 18, 36, 12, 2).turn("z", 32, (114, 112, 0))); m.add("dark", box(190, 120, 82, 20, 80, 3, 1))
    with m.hinge("lid", (0, -172, 90), (1, 0, 0), 62): m.add("glass", *[box(i * 223, 0, 88, 3, 346, 51, 0) for i in (-1, 1)], box(0, 0, 137, 448, 348, 3, 0), box(0, 173, 88, 444, 3, 50, 0))


@model("office-printer")
def oprint(m): m.add("light", box(0, 0, 0, 420, 400, 190, 16, 3), box(0, -30, 190, 410, 320, 80, 14, 3)); m.add("dark", cut(box(0, 20, 180, 404, 340, 40, 4), box(0, 120, 186, 330, 240, 60, 0)), box(0, -20, 270, 380, 290, 20, 6, 2), box(0, 199, 40, 330, 4, 60, 3)); m.add("white", box(0, 110, 192, 210, 150, 5, 0)); m.add("light", box(0, -60, 288, 360, 200, 52, 12, 3)); m.add("picture", box(120, 130, 262, 90, 50, 4, 2).turn("x", -30, (120, 130, 262)))


@model("camera-tripod")
def cam(m):
    for a in (math.pi / 2, math.pi * 7 / 6, math.pi * 11 / 6): p = lambda t: (math.cos(a) * (50 + 350 * t), math.sin(a) * (50 + 350 * t), 1150 * (1 - t) + 12 * t); m.add("black", spar(p(0), p(.42), 34, 32), spar(p(.4), p(.74), 27, 26)); m.add("steel", spar(p(.72), p(1), 21, 20)); m.add("rubber", ball(*p(1)[:2], 0, 28))
    m.add("black", cyl(0, 0, 1110, 110, 60, r=8), cyl(0, 0, 1000, 32, 400), cyl(0, 0, 1400, 60, 50, r=8), box(0, 0, 1446, 70, 90, 16, 3), spar((0, -30, 1420), (60, -230, 1360), 14, 20)); m.add("dark", box(0, 0, 1462, 138, 72, 98, 12, 3), box(0, -2, 1556, 56, 60, 32, 10, 3), cyl(0, 86, 1472, 80, 100, "y", 4), box(-52, 24, 1470, 32, 50, 86, 12, 3)); m.add("tint", ball(0, 134, 1482, 60, 10, 60)); m.add("red", cyl(-50, 22, 1560, 12, 8))


@model("e-scooter")
def escoot(m):
    m.add("powder", box(0, -40, 110, 170, 700, 46, 14, 3), spar((0, 300, 130), (0, 440, 260), 60, 46, 4)); m.add("rubber", box(0, -40, 155, 140, 600, 4, 1)); 
    for y in (455, -460): m.add("rubber", hoop(0, y, 115, 230, 50, "x", 40, 12)); m.add("iron", cyl(0, y, 45, 142, 40, "x")); m.add("powder", tube([(0, y + math.cos(a) * 128, 115 + math.sin(a) * 128) for a in np.linspace(.5, 2.6, 9)], 62, flat=5))
    m.add("powder", spar((0, 456, 200), (0, 395, 1120), 46, 40), *[spar((i * 34, 455, 115), (i * 30, 452, 250), 18) for i in (-1, 1)], tube([(-170, 385, 1130), (170, 385, 1130)], 30), box(0, 372, 1130, 70, 60, 36, 8, 2)); m.add("rubber", *[tube([(i * 125, 385, 1130), (i * 240, 380, 1130)], 36) for i in (-1, 1)]); m.add("picture", box(0, 366, 1165.6, 46, 36, 1, 0)); m.add("headlight", cyl(0, 428, 1030, 44, 26, "y", 4)); m.add("tail", box(0, -395, 130, 60, 6, 16, 2)); m.add("steel", spar((-60, -60, 110), (-120, -80, 2), 12))
