"""CNC machines, lasers and lathes."""
from parts import *
from printers import benchy


def gantry(m, w, d, h, bed, z0, mat="powder", acc="red", legs_=False, spin=90, rail=70):
    """A router: bed, two side rails, a moving bridge with a spindle."""
    m.add("alu", *[box(i * (w / 2 - rail / 2 - 20), 0, z0, rail, d - 20, rail, 3) for i in (-1, 1)], *[box(0, j * (d / 2 - 40), z0 - 10, w - 60, 70, rail, 3) for j in (-1, 1)]); m.add("ply", box(0, 0, z0 + rail - 26, w - 2 * rail - 60, d - 90, 24, 1)); m.add("dark", *[box(x, 0, z0 + rail - 1.4, 14, d - 100, 1, 0).no_ink() for x in rows(max(4, int(w / 170)), w - 2 * rail - 80)]); m.add("steel", *[box(i * (w / 2 - rail / 2 - 20), 0, z0 + rail, 20, d - 60, 14, 1) for i in (-1, 1)])
    gy = -d * .1; t = h - z0 - rail; side = [(-70, 14), (90, 14), (60, t * .5), (60, t * .86), (-60, t * .86), (-60, t * .4)]; m.add(mat, *[bevel(prism("x", fillet([(gy + y, z0 + rail + z) for y, z in side], 14), i * (w / 2 - 38), i * (w / 2 - 18)), 2, 1) for i in (-1, 1)]); bz = z0 + rail + t * .5; m.add("alu", box(0, gy, bz, w - 76, 80, t * .33, 4)); m.add("steel", *[box(0, gy + 43, bz + t * .33 * q, w - 90, 10, 16, 1) for q in (.12, .7)]); sx = w * .12; m.add(mat, box(sx, gy + 66, bz - t * .1, spin * 1.6, 30, t * .58, 5)); m.add("steel", cyl(sx, gy + 84 + spin / 2, bz - t * .14, spin, t * .56, r=5), cyl(sx, gy + 84 + spin / 2, bz - t * .14 - 30, spin * .42, 32), cyl(sx, gy + 84 + spin / 2, bz - t * .14 - 74, 8, 50)); m.add(acc, box(sx, gy + 64, bz + t * .48, spin * 1.2, 50, 24, 5)); m.add("black", tube(smooth_path([(sx - 20, gy, bz + t * .33), (sx - 20, gy - 30, h - 20), (-w * .2, gy - 30, h - 20), (-w * .3, gy - 30, bz + t * .33)], 60), 30, flat=18))


@model("cnc-desktop", "cnc-600", "shapeoko-5-pro")
def router(m):
    s = m.id == "shapeoko-5-pro"; gantry(m, m.w, m.d, m.h, 0, 30, "powder" if s else "alu", "red" if not s else "teal", spin=52 if m.w < 600 else 80, rail=40 if m.w < 600 else 70); m.add("rubber", *[cyl(i, j, 0, 46, 32) for i, j in corners(m.w - 120, m.d - 80)]); m.add("oak", box(-m.w * .15, m.d * .12, 30 + (40 if m.w < 600 else 70) - 2, m.w * .3, m.d * .25, 20, 2)); m.keep = [150, 120, 60]


@model("cnc-1212", "cnc-2412")
def bigrouter(m):
    w, d, h = m.w, m.d, m.h; z = 620; m.add("grey", *[box(i * (w / 2 - 90), j * (d / 2 - 120), 0, 110, 110, z - 20, 4) for i, j in corners(2, 2)], *[box(i * (w / 2 - 90), 0, z - 140, 100, d - 340, 120, 4) for i in (-1, 1)], *[box(0, j * (d / 2 - 120), z - 140, w - 290, 100, 120, 4) for j in (-1, 1)], *[box(i * (w / 2 - 90), 0, 140, 60, d - 340, 60, 3) for i in (-1, 1)]); gantry(m, w, d, h, 0, z, "blue", "yellow", spin=120, rail=100); m.add("grey", box(w / 2 - 260, d / 2 - 300, 0, 320, 240, 470, 6)) if 0 else m.add("light", box(0, -d / 2 + 260, 30, 620, 300, 440, 8)); m.add("red", cyl(w / 2 - 90, d / 2 - 4, 500, 60, 24, "y")) ; m.keep = [300, 300, 200]


def machine_vice(m, x, y, z, s=1): m.add("iron", *[q.scale(s, s, s, (x, y, z)) for q in (box(x, y, z, 150, 260, 34, 3), box(x, y - 60, z + 34, 150, 50, 44, 3), box(x, y + 30, z + 34, 150, 50, 44, 3))]); m.add("alu", box(x, y - 15 * s, z + 50 * s, 120 * s, 38 * s, 50 * s, 1))


@model("cnc-mill-desktop")
def dmill(m):
    m.add("powder", box(0, 0, 0, 700, 620, 110, 14, 3), box(0, -295, 110, 680, 20, 580, 4), *[box(i * 335, 0, 110, 20, 600, 560, 4) for i in (-1, 1)], box(0, -40, 670, 700, 540, 30, 8, 2)); m.add("iron", box(0, -200, 110, 150, 150, 540, 8), box(0, 50, 140, 400, 200, 36, 3)); m.add("steel", box(0, -110, 340, 110, 90, 190, 6), cyl(0, -40, 250, 70, 240), cyl(0, -40, 200, 14, 60)); machine_vice(m, 0, 60, 176, .6); m.add("lamp", box(0, 180, 660, 500, 12, 8, 0).no_ink()); m.add("picture", box(220, 311, 30, 130, 2, 60, 1))
    with m.hinge("door", (0, -60, 690), (1, 0, 0), 62): m.add("tint", box(0, 302, 116, 690, 6, 570, 3)); m.add("powder", box(0, 308, 130, 300, 16, 20, 5))


@model("mill-bench")
def bmill(m):
    m.colours = {"paint": 0x49705f}; m.add("paint", box(0, -50, 0, 520, 720, 110, 12, 3), box(0, -80, 110, 440, 560, 620, 10, 3), box(0, -320, 700, 280, 240, 980, 30, 4), box(0, 30, 740, 260, 360, 230, 10, 2)); m.add("iron", box(0, 60, 970, 300, 320, 50, 4), box(0, 60, 1020, 1080, 250, 62, 4, 2)); m.add("dark", *[box(0, 60 + y, 1081.5, 1080, 16, 1, 0).no_ink() for y in (-76, 0, 76)]); m.add("paint", box(0, -60, 1420, 230, 560, 320, 30, 4), cyl(0, 110, 1270, 130, 180, r=8)); m.add("dark", box(0, 90, 1740, 240, 300, 130, 30, 4), cyl(0, 130, 1860, 110, 40)); m.add("steel", cyl(0, 110, 1200, 60, 80), cyl(0, 110, 1120 + 20, 20, 64), *[cyl(i * 556, 60, 1000, 130, 16, "x", 5) for i in (-1, 1)], cyl(0, 270, 870, 150, 18, "y", 5), *[spar((i * 566, 100, 1066), (i * 590, 100, 1066), 20) for i in (-1, 1)], *[spar((118, 110, 1560), (200, 110 + math.cos(a) * 130, 1560 + math.sin(a) * 130), 14) for a in (.6, 2.7, 4.8)]); machine_vice(m, -60, 60, 1082); m.add("black", box(-330, -250, 1500, 200, 60, 150, 8)); m.add("picture", box(-330, -219, 1530, 160, 2, 90, 1)); m.add("powder", tube([(-120, -300, 1600), (-330, -260, 1600)], 30)); m.add("red", cyl(-280, 232 - 40, 600, 50, 20, "y"))


@model("vmc")
def vmc(m):
    b = cut(box(0, -100, 60, 2180, 1880, 2050, 20, 3), box(-250, 200, 720, 1500, 1500, 1130, 20)); m.add("light", b); m.add("dark", box(0, -100, 0, 2100, 1800, 60, 0), box(0, -600, 2110, 800, 700, 390, 12, 2)); m.add("iron", box(-250, 60, 800, 900, 420, 80, 4), box(-250, -380, 1100, 400, 300, 740, 10)); m.add("steel", cyl(-250, -40 - 120, 1200, 160, 300), cyl(-250, -160, 1080, 50, 120)); machine_vice(m, -250, 80, 880, 1.3); m.add("lamp", box(-250, 700, 1830, 1000, 30, 14, 0).no_ink())
    for i in (-1, 1):
        with m.slide("left door" if i < 0 else "right door", (i, 0, 0), 620): m.add("charcoal", cut(box(-250 + i * 372, 850, 700, 744, 30, 1170, 6), box(-250 + i * 372, 850, 860, 520, 90, 820, 20))); m.add("tint", box(-250 + i * 372, 850, 850, 540, 8, 840, 0)); m.add("steel", handle(-250 + i * 60, 866, 1250, 420, mat_out=36, up=True))
    m.add("charcoal", box(820, 870, 900, 380, 120, 900, 20, 3)); m.add("picture", box(820, 931, 1450, 290, 3, 220, 2)); m.add("dark", *[box(820 + x, 931, 1180 + z, 24, 4, 20, 3) for x in rows(9, 290) for z in rows(7, 190, 95)]); m.add("red", cyl(930, 940, 980, 70, 34, "y", 6)); m.add("green", cyl(720, 936, 990, 50, 14, "y")); m.add("steel", cyl(820, 950, 1010, 110, 30, "y", 6)); m.add("charcoal", box(-250, 940, 120, 1500, 220, 400, 10)); m.add("green", cyl(900, 200, 2110, 70, 60)); m.add("amber", cyl(900, 200, 2170, 70, 60)); m.add("red", cyl(900, 200, 2230, 70, 60)); m.add("red", box(0, 842.5, 2000, 400, 2, 50, 0).no_ink())


def lathe_(m, w, d, z0, h, col):
    """Metal lathe: headstock on the left."""
    m.colours = {"paint": col}; k = h / 420; m.add("paint", box(-w * .36, -10 * k, z0 + 70 * k, w * .24, 250 * k, 270 * k, 14 * k, 3), box(0, 0, z0, w * .96, d * .5, 70 * k, 8)); m.add("iron", *[bevel(prism("x", [(y * k - 22 * k, z0 + 70 * k), (y * k + 22 * k, z0 + 70 * k), (y * k + 18 * k, z0 + 130 * k), (y * k, z0 + 142 * k), (y * k - 18 * k, z0 + 130 * k)], -w * .24, w * .47), 1, 1) for y in (-50, 50)], box(w * .1, 0, z0 + 72 * k, w * .7, 70 * k, 40 * k, 2)); ax = z0 + 240 * k; x0 = -w * .24
    m.add("steel", cyl(x0 + 22 * k, 0, ax - 75 * k, 150 * k, 44 * k, "x", 5), *[box(x0 + 52 * k, math.cos(a) * 44 * k, ax - 14 * k + math.sin(a) * 44 * k, 22 * k, 34 * k, 28 * k, 3).turn("x", 0) for a in (1.57, 3.66, 5.76)], cyl(x0 + w * .17, 0, ax - 16 * k, 32 * k, w * .22, "x")); cx = 0.02 * w; m.add("iron", box(cx, 10, z0 + 140 * k, 130 * k, 220 * k, 34 * k, 4), box(cx, 30 * k, z0 + 174 * k, 76 * k, 130 * k, 30 * k, 3), box(cx, 60 * k, z0 + 204 * k, 60 * k, 60 * k, 40 * k, 3)); m.add("paint", box(cx, 126 * k, z0 + 50 * k, 130 * k, 30 * k, 110 * k, 6)); m.add("steel", cyl(cx - 30 * k, 150 * k, z0 + 70 * k, 84 * k, 12, "y", 4), cyl(cx, 128 * k, z0 + 158 * k, 40 * k, 20, "y")); m.add("paint", box(w * .36, 0, z0 + 140 * k, 120 * k, 110 * k, 60 * k, 8), cyl(w * .36, 0, ax - 42 * k, 84 * k, 170 * k, "x", 6)); m.add("steel", spar((w * .36 - 84 * k, 0, ax), (w * .36 - 130 * k, 0, ax), 30 * k, 3), cyl(w * .36 + 96 * k, 0, ax - 50 * k, 100 * k, 12, "x", 4), *[tube([(x0, y * k, z0 + 50 * k), (w * .46, y * k, z0 + 50 * k)], 16 * k) for y in (112,)]); m.add("black", *[cyl(-w * .36 + q, 118 * k, z0 + 220 * k, 44 * k, 18, "y", 4) for q in (-60 * k, 0, 60 * k)]); m.add("red", cyl(-w * .36, 118 * k, z0 + 110 * k, 40 * k, 20, "y")); m.add("light", box(0, -d / 2 + 4, z0 + 60 * k, w * .9, 6, 250 * k, 2)); m.add("dark", box(w * .1, 0, z0 - 4 if z0 else 0, w * .7, d * .9, 14, 4))


@model("lathe-bench")
def blathe(m): lathe_(m, 900, 420, 14, 390, 0x7c8b8f); m.add("rubber", *[cyl(i, j, 0, 40, 14) for i, j in corners(760, 180)])


@model("lathe-floor")
def flathe(m):
    lathe_(m, 1700, 750, 700, 560, 0x49705f); m.add("paint", box(-560, -20, 0, 460, 480, 690, 10, 3), box(560, -20, 0, 400, 480, 690, 10, 3)); m.add("dark", *[box(x, 221, 120, w, 4, 460, 6) for x, w in ((-560, 360), (560, 300))], tray(60, 20, 620, 1500, 740, 70, 10, 30, 8, 10, n=3)); m.add("steel", box(0, 250, 90, 1300, 60, 20, 4))


@model("lathe-wood")
def wlathe(m):
    m.colours = {"paint": 0x3c4247}; m.add("paint", *[box(x, 0, 0, 110, 480, 50, 6) for x in (-560, 560)], *[bevel(prism("x", fillet([(-190, 50), (190, 50), (90, 850), (-90, 850)], 20), x - 40, x + 40), 4, 1) for x in (-560, 560)], box(-610, 0, 926, 270, 260, 274, 30, 4)); m.add("iron", *[box(0, j * 60, 846, 1480, 54, 80, 4) for j in (-1, 1)], box(0, 0, 846, 1480, 80, 20, 0)); ax = 1090; m.add("steel", cyl(-450, 0, ax - 20, 40, 60, "x"), cyl(-410, 0, ax - 50, 100, 20, "x")); prof = [(0, -380), (34, -380), (34, -330), (46, -300), (24, -270), (40, -200), (50, -120), (36, -40), (22, 0), (42, 40), (52, 130), (40, 230), (26, 300), (44, 340), (30, 380), (0, 380)]; m.add("oak", lathe(0, 0, 0, prof, 32, 50).turn("y", 90).move(-20, 0, ax)); m.add("paint", box(480, 0, 926, 160, 120, 100, 10), cyl(480, 0, ax - 52, 104, 230, "x", 8)); m.add("steel", spar((365, 0, ax), (350, 0, ax), 20, 6), cyl(610, 0, ax - 60, 120, 14, "x", 4), box(0, 90, 926, 60, 160, 40, 6), cyl(0, 130, 960, 30, 90), box(0, 120, 1046, 300, 16, 40, 5).turn("x", 20, (0, 120, 1046))); m.add("black", box(-610, 133, 1040, 180, 6, 100, 4)); m.add("red", cyl(-560, 142, 1070, 40, 16, "y")); m.add("picture", box(-650, 137, 1085, 70, 2, 34, 0))


def honeycomb(m, x, y, z, w, d, mat="iron"):
    m.add("dark", box(x, y, z, w, d, 4, 0)); m.add(mat, *[box(x + q, y, z + 4, 3, d, 10, 0).no_ink() for q in rows(int(w / 24), w)], *[box(x, y + q, z + 4, w, 3, 9, 0).no_ink() for q in rows(int(d / 24), d)], *[box(x, y + j * d / 2, z, w, 8, 16, 1) for j in (-1, 1)], *[box(x + i * w / 2, y, z, 8, d, 16, 1) for i in (-1, 1)])


def laser_box(m, w, d, h, body="light", lid="amberglass", lift=70, head=True, z=0, bw=None, bd=None, legs_=0, panel=True):
    """A cabinet laser: hollow body, bed, gantry, hinged window."""
    bw, bd = bw or w * .68, bd or d * .6; bx = -w / 2 + 40 + bw / 2 if w > 900 else 0; by = d * .06; m.add(body, cut(box(0, 0, z + legs_, w, d, h - legs_ - 8, 22, 4), box(bx, by, z + h - min(190, h * .7), bw + 40, bd + 40, 400, 14, 2))); fl = z + h - min(190, h * .7); honeycomb(m, bx, by, fl + 2, bw, bd); gy = by - bd * .12; m.add("steel", *[box(bx + i * (bw / 2 + 8), by, z + h - 62, 14, bd + 20, 16, 2) for i in (-1, 1)], box(bx, gy, z + h - 58, bw + 20, 34, 22, 3)); hx = bx + bw * .15
    m.add("black", box(hx, gy + 34, z + h - 78, 56, 50, 62, 6)); m.add("red", box(hx, gy + 60, z + h - 56, 24, 2, 20, 0)); m.add("brass", spar((hx, gy + 34, z + h - 78), (hx, gy + 34, z + h - 100), 14, 4)); m.add("ply", box(bx - bw * .1, by + bd * .1, fl + 17, bw * .5, bd * .5, 4, 0)); m.add("dark", hoop(bx - bw * .1, by + bd * .1, fl + 21.6, min(bw, bd) * .3, 2, tall=1))
    with m.hinge("lid", (0, by - bd / 2 - 30, z + h - 8), (1, 0, 0), lift): m.add(body if lid != "amberglass" else "dark", cut(box(bx, by, z + h - 10, bw + 70, bd + 70, 14, 5), box(bx, by, z + h - 40, bw - 10, bd - 10, 90, 6))); m.add(lid, box(bx, by, z + h - 6, bw, bd, 6, 0)); m.add("steel", box(bx, by + bd / 2 + 32, z + h - 9, 200, 14, 10, 3))
    if panel and w > 900: px = (bx + bw / 2 + 50 + w / 2) / 2; m.add("dark", box(px, d * .25, z + h - 10, w / 2 - bx - bw / 2 - 70, d * .34, 8, 4)); m.add("picture", box(px, d * .3, z + h - 2.6, (w / 2 - bx - bw / 2) * .46, d * .14, 1.4, 1)); m.add("red", cyl(px, d * .14, z + h - 4, 42, 22 if 0 else 4, r=1))


@model("xtool-p2s", "laser-glow")
def p2s(m): laser_box(m, m.w, m.d, m.h, "light" if m.id != "xtool-p2s" else "charcoal", "amberglass" if m.id == "xtool-p2s" else "tint", bw=m.w * .66, bd=m.d * .58); m.add("rubber", *[cyl(i, j, 0, 50, 4, r=0) for i, j in corners(m.w - 120, m.d - 120)]); m.add("led", box(0, m.d / 2 + .3, m.h * .3, m.w * .3, 1.4, 5, 0).no_ink())


@model("laser-s1")
def s1(m): laser_box(m, m.w, m.d, m.h, "powder", "amberglass", bw=m.w * .82, bd=m.d * .7); m.add("red", cyl(m.w / 2 - 60, m.d / 2 - 14 + 14, 60, 36, 6, "y")); m.add("steel", cyl(m.w / 2 - 110, m.d / 2, 68, 22, 5, "y"))


@model("laser-diode")
def diode(m):
    m.add("alu", *[box(i * 340, 0, 40, 40, 710, 44, 3) for i in (-1, 1)], *[box(0, j * 340, 40, 640, 40, 44, 3) for j in (-1, 1)], box(0, 40, 96, 640, 40, 44, 3)); honeycomb(m, 0, 0, 4, 560, 560); m.add("black", *[box(i * 340, 40, 84, 56, 90, 66, 6) for i in (-1, 1)], *[box(i * 340, j * 345, 0, 50, 50, 42, 5) for i, j in corners(2, 2)]); m.add("dark", box(90, 86, 70, 64, 56, 126, 6)); m.add("amberglass", box(90, 86, 46, 70, 62, 24, 3)); m.add("red", box(90, 114.6, 140, 30, 1.6, 30, 0), cyl(-340, 355, 46, 30, 8, "y")); m.add("ply", box(-40, 30, 21, 300, 260, 4, 0)); m.add("dark", hoop(-40, 30, 25.6, 150, 2, tall=1)); m.add("black", tube(smooth_path([(90, 60, 180), (90, 20, 200), (-100, 10, 190), (-330, 30, 150)], 50), 16))


@model("laser-co2", "laser-co2-large")
def co2(m):
    w, d, h = m.w, m.d, m.h; m.colours = {"paint": 0xa6261f if m.id == "laser-co2" else 0x22577e}; laser_box(m, w, d, h, "light", "amberglass", 62, bw=w * .64, bd=d * .58, legs_=90); m.add("paint", box(0, d / 2 + 1, 130, w * .9, 6, h * .42, 4)); m.add("dark", *[box(x, d / 2 + 4.6, 180 + 26 * k, 150, 1.5, 10, 0).no_ink() for x in (-w * .25, w * .25) for k in range(6)], cyl(0, -d / 2 - 1, h * .4, 150, 8, "y")); [put(m, castor(i, j, 100)) for i, j in corners(w - 200, d - 180)]; m.keep = [300, 250, 250]


@model("laser-fibre")
def fibre(m): m.add("powder", box(0, 0, 0, 460, 700, 90, 10, 3), box(0, -240, 90, 90, 90, 660, 4)); m.add("steel", cyl(0, -240, 740, 60, 10), cyl(76, -240, 540, 70, 30, "x", 5)); m.add("light", box(0, -20, 560, 120, 480, 110, 10, 2)); m.add("black", box(0, 240, 530, 130, 130, 150, 10, 2), cyl(0, 250, 480, 100, 54, r=5)); m.add("tint", cyl(0, 250, 477, 80, 5, r=0)); m.add("iron", box(0, 210, 90, 220, 220, 16, 2)); m.add("dark", *[cyl(x, 210 + y, 105.4, 8, 1, r=0).no_ink() for x in rows(6, 200) for y in rows(6, 200)]); m.add("steel", slab(0, 220, 106, 90, 54, 2, 6, 0)); m.add("red", cyl(-170, 351, 30, 40, 14, "y") if 0 else cyl(-170, 280, 90, 44, 20)); m.add("picture", box(150, 290, 89.6, 90, 50, 2, 1))


@model("laser-galvo")
def galvo(m): m.add("charcoal", box(0, 0, 0, m.w, m.d, 40, 16, 3), box(0, -m.d * .28, 40, m.w * .8, m.d * .36, m.h - 40, 20, 4), box(0, m.d * .1, m.h - 110, m.w * .8, m.d * .6, 110, 24, 4)); m.add("black", cyl(0, m.d * .2, m.h - 130, 64, 24)); m.add("steel", box(0, m.d * .2, 40, m.w * .66, m.w * .6, 5, 2)); m.add("amberglass", box(0, m.d * .2, 44, m.w * .86, m.d * .48, m.h - 160, 12, 2)); m.add("picture", cyl(0, m.d * .38, m.h - 1.4, 44, 1.6, r=0))


@model("laser-sheet")
def sheetlaser(m):
    """A 3 by 1.5 metre fibre laser for sheet metal."""
    w, d, h = m.w, m.d, m.h; m.colours = {"paint": 0x22577e}; m.add("grey", box(-300, 0, 120, w - 700, d - 160, 520, 10, 2), *[box(-300 + x, j * (d / 2 - 220), 0, 160, 200, 130, 4) for x in rows(4, w - 900) for j in (-1, 1)]); m.add("iron", *[box(-300 + x, 0, 640, 5, d - 560, 90, 0) for x in rows(34, w - 1100)]); m.add("light", *[box(-300, j * (d / 2 - 180), 640, w - 720, 180, 160, 6) for j in (-1, 1)]); m.add("steel", box(-300, 0, 730, 1900, d - 700, 3, 0)); gx = -100; m.add("paint", box(gx, 0, 860, 360, d - 120, 300, 20, 3), *[box(gx, j * (d / 2 - 180), 790, 420, 200, 80, 6) for j in (-1, 1)]); m.add("light", box(gx + 200, 160, 800, 90, 260, 560, 14, 3)); m.add("brass", spar((gx + 210, 160, 800), (gx + 210, 160, 744), 50, 10)); m.add("light", box(w / 2 - 300, -d / 2 + 380, 60, 560, 640, h - 80, 10, 2), box(w / 2 - 260, d / 2 - 400, 0, 420, 400, 900, 10, 2)); m.add("charcoal", box(w / 2 - 260, d / 2 - 380, 1000, 420, 60, 320, 10).turn("x", -12, (0, d / 2 - 380, 1000)), spar((w / 2 - 260, d / 2 - 400, 900), (w / 2 - 260, d / 2 - 400, 1040), 60)); m.add("picture", box(w / 2 - 260, d / 2 - 348, 1030, 370, 3, 260, 1).turn("x", -12, (0, d / 2 - 380, 1000))); m.add("red", cyl(w / 2 - 120, d / 2 - 260, 900, 70, 30)); m.add("dark", *[box(w / 2 - 300, -d / 2 + 701, 200 + 60 * k, 400, 2, 24, 0).no_ink() for k in range(8)]); m.add("rubber", box(0, 0, h - 1, 1, 1, 1, 0).no_ink())


@model("vinyl-cutter")
def vinyl(m): m.add("powder", *[box(i * 390, 0, 20, 80, 280, 220, 20, 3) for i in (-1, 1)], box(0, -50, 130, 720, 110, 100, 10, 2), box(0, 50, 60, 720, 180, 40, 8)); m.add("rubber", *[box(i * 380, 0, 0, 70, 260, 22, 4) for i in (-1, 1)]); m.add("steel", cyl(0, 20, 92, 26, 700, "x"), box(0, 12, 190, 700, 20, 16, 2)); m.add("white", thicken(grid(4, 10, lambda u, v: ((u - .5) * 560, -140 + 280 * v, 120 - 90 * abs(v - .55) ** 1.6 * 2), 60), 2)); m.add("black", box(120, 30, 120, 70, 60, 110, 8)); m.add("red", box(120, 61, 160, 30, 2, 30, 0)); m.add("picture", box(390, 90, 239, 50, 60, 2, 1)); m.add("teal", cyl(0, -110, 20, 90, 600, "x", 2))


@model("plasma-table")
def plasma(m):
    m.add("powder", *legs(1700, 1700, 700, 80, 0), *[box(0, j * 810, 560, 1540, 60, 120, 3) for j in (-1, 1)], *[box(i * 810, 0, 560, 60, 1540, 120, 3) for i in (-1, 1)], *[box(i * 810, 0, 200, 50, 1540, 50, 2) for i in (-1, 1)]); m.add("iron", tray(0, 0, 500, 1560, 1560, 170, 10, 20, 8, 0, n=3), *[box(x, 0, 620, 5, 1530, 80, 0) for x in rows(18, 1520)]); m.add("water", box(0, 0, 510, 1536, 1536, 70, 0).no_ink()); m.add("steel", box(-180, 120, 701, 800, 700, 4, 0)); m.add("alu", *[box(i * 825, 0, 700, 50, 1700, 60, 3) for i in (-1, 1)], box(0, 0, 880, 1640, 80, 120, 4)); m.add("powder", *[box(i * 815, 0, 760, 70, 220, 260, 8) for i in (-1, 1)]); m.add("dark", box(200, 62, 800, 100, 50, 400, 6)); m.add("orange", cyl(200, 120, 780, 50, 220)); m.add("copper", spar((200, 120, 782), (200, 120, 726), 30, 12)); m.add("black", tube(smooth_path([(200, 120, 1000), (200, 100, 1150), (0, 20, 1170), (-500, 0, 1040)], 120), 34))
