"""Solar, batteries, heating and cooling."""
from parts import *


def panel(w, d):
    """A solar panel lying flat at the origin, as (material, shape) pairs."""
    o = [("black", cut(box(0, 0, 0, w, d, 35, 2), box(0, 0, 28, w - 22, d - 22, 20, 0), box(0, 0, -5, w - 60, d - 60, 30, 0))), ("solar", box(0, 0, 26, w - 20, d - 20, 5, 0))]; nx, ny = 6, max(6, int(d / 95)); nx, ny = (nx, ny) if d >= w else (max(6, int(w / 95)), 6)
    o += [("alu", box(x, 0, 31, 2, d - 26, .8, 0).no_ink()) for x in np.linspace(-w / 2 + 12, w / 2 - 12, nx + 1)[1:-1]] + [("alu", box(0, y, 31, w - 26, 2, .8, 0).no_ink()) for y in np.linspace(-d / 2 + 12, d / 2 - 12, ny + 1)[1:-1]]
    return o


@model("solar-440", "solar-600", "solar-land")
def solar(m): put(m, panel(m.w, m.d))


@model("solar-ground-3", "solar-ground-6")
def ground(m):
    n = 3 if m.id[-1] == "3" else 6; a = 42; L = 1762; c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); W = 1134 + 20
    for k in range(n): x = (k - (n - 1) / 2) * W; put(m, [(q, t.turn("x", -a).move(x, 0, 90 + L / 2 * s)) for q, t in panel(1134, L)])
    half = n * W / 2; m.add("steel", *[spar((-half + 30, y * c, 70 + L / 2 * s - y * s), (half - 30, y * c, 70 + L / 2 * s - y * s), 44, 44, 4) for y in (-450, 450)])
    for x in rows(n + 1 if n < 4 else 5, n * W - 300): m.add("steel", spar((x, -L / 2 * c + 100, 20), (x, -L / 2 * c + 120, 60 + L * s - 120), 54, 54, 4), spar((x, L / 2 * c - 160, 20), (x, L / 2 * c - 160, 160), 54, 54, 4), box(x, 0, 30, 50, L * c - 180, 50, 2)); m.add("concrete", *[box(x, y, 0, 260, 260, 60, 8) for y in (-L / 2 * c + 130, L / 2 * c - 130)])


@model("solar-folding")
def folding(m):
    for k in range(3): put(m, [(q if q != "black" else "charcoal", t.scale(1, 1, .5).turn("x", -36).move((k - 1) * 500, 20, 226)) for q, t in panel(492, 720)])
    m.add("charcoal", *[spar((x, -180, 380), (x, -270, 0), 30, 24, 4) for x in (-600, 0, 600)]); m.add("black", tube([(-60, 318, 20), (-50, 340, 8), (50, 340, 8), (60, 318, 20)], 16, 12))


@model("inverter")
def inverter(m): m.add("white", box(0, 10, 0, 450, 170, 550, 20, 4)); m.add("dark", *[box(x, -84, 20, 5, 30, 510, 0) for x in rows(22, 410)], box(0, 96, 330, 180, 3, 90, 5)); m.add("picture", box(0, 98, 342, 120, 1.6, 64, 1)); m.add("led", *[box(x, 98, 300, 10, 1.6, 10, 0).no_ink() for x in rows(3, 90)]); m.add("black", *[cyl(x, 10, -14 + 14, 24, 1, r=0) for x in rows(6, 320)], cyl(150, 96, 60, 50, 8, "y")); m.add("teal", box(-120, 95.6, 470, 110, 1.6, 20, 0).no_ink())


@model("charge-controller")
def mppt(m): m.add("blue", box(0, 0, 30, 250, 96, 160, 8, 3)); m.add("dark", box(0, 0, 0, 240, 90, 34, 4)); m.add("light", *[cyl(x, 46, 10, 12, 3, "y", 0) for x in rows(6, 200)]); m.add("led", *[box(-80 + 20 * k, 48.6, 120, 7, 1.4, 7, 0).no_ink() for k in range(3)]); m.add("white", box(40, 48.4, 90, 110, 1.2, 50, 1).no_ink())


@model("consumer-unit")
def cu(m):
    m.add("white", box(0, -14, 0, 420, 80, 250, 8, 2)); m.add("light", box(0, 26, 60, 380, 6, 110, 2)); m.add("black", *[box(-170 + 18.4 * k, 32, 85, 16, 14, 60, 1) for k in range(18)]); m.add("red", box(-178 + 19 * 18.2, 34, 82, 30, 18, 66, 2)); m.add("blue", *[box(-170 + 18.4 * k, 40, 112, 8, 10, 16, 1) for k in range(18)])
    with m.hinge("cover", (0, 28, 246), (1, 0, 0), 100): m.add("frosted", box(0, 50, 20, 412, 6, 220, 4)); m.add("frosted", box(0, 40, 236, 412, 24, 6, 2))


@model("powerwall-3")
def pw(m): m.add("white", box(0, 6, 0, 609, 180, 1105, 24, 5)); m.add("dark", box(0, -85, 20, 560, 24, 1060, 2)); m.add("led", box(-290, 97, 300, 5, 1.6, 500, 0).no_ink()); m.add("light", box(0, 96.6, 960, 130, 1.2, 16, 0).no_ink())


@model("battery-rack")
def brack(m):
    m.add("powder", *shell(0, -10, 0, 600, 580, 1400, 20)); m.add("led", box(0, 280, 1340, 120, 3, 8, 0).no_ink())
    for k in range(6): z = 90 + 196 * k; m.add("iron", box(0, 0, z, 500, 480, 176, 4)); m.add("black", box(0, 243, z + 4, 540, 10, 168, 3)); m.add("led", *[box(-200 + 14 * q, 249, z + 130, 8, 2, 8, 0).no_ink() for q in range(5)]); m.add("picture", box(0, 249, z + 60, 80, 2, 46, 0)); m.add("steel", *[handle(i * 246, 248, z + 88, 90, mat_out=20, up=True) for i in (-1, 1)]); m.add("orange", tube(smooth_path([(170, 250, z + 40), (170, 276, z + 40), (170, 276, z + 236), (170, 250, z + 236)], 30), 14)) if k < 5 else None
    with m.hinge("door", (-298, 286, 0), (0, 0, 1), 110): m.add("powder", cut(box(0, 292, 2, 596, 14, 1396, 2), box(0, 292, 60, 500, 60, 1280, 10))); m.add("tint", box(0, 292, 56, 506, 4, 1288, 0)); m.add("steel", box(270, 300, 640, 18, 8, 120, 3))


def cable_loop(m, x, y, z, w=180, n=4):
    for k in range(n): m.add("black", hoop(x, y + 16 * k, z, w + 50 - 8 * k, 18, "y", 40, 8).scale(1, 1, 1.5, (x, y, z)))


@model("ev-charger")
def evc(m): m.add("black", box(0, -20, 120, 200, 90, 240, 24, 4)); m.add("led", hoop(0, 26, 260, 70, 5, "y", tall=3)); m.add("rubber", *[tube([(math.sin(a) * 60, 20 + 10 * k, 90 + math.cos(a) * 82) for a in np.linspace(0, 6.283, 25)], 18) for k in range(3)]); m.add("dark", spar((0, 30, 170), (0, 62, 120), 44, 36))


@model("ev-post")
def evp(m): m.add("steel", box(0, 0, 0, 260, 220, 14, 2)); m.add("powder", box(0, -20, 12, 160, 100, 1388, 8, 2)); m.add("black", box(0, 50, 950, 200, 90, 330, 24, 4)); m.add("led", hoop(0, 96, 1180, 70, 5, "y", tall=3)); m.add("rubber", *[tube([(math.sin(a) * 74, 62 + 11 * k, 800 + math.cos(a) * 150) for a in np.linspace(0, 6.283, 29)], 18) for k in range(3)])


def outdoor(m, w, d, h, fx, fd, mat="light"):
    """A heat pump or condenser: cabinet, fan behind a guard."""
    f = d / 2 - 14; z0 = 60; zc = z0 + (h - z0) / 2; m.add(mat, cut(box(0, -6, z0, w, d - 16, h - z0, 14, 3), cyl(fx, f - 60, zc - fd / 2, fd, 200, "y", 0, 48))); m.add("dark", cyl(fx, f - 150, zc - fd / 2, fd, 8, "y", 0, 48), *[thicken(grid(5, 2, lambda u, v: (fx + math.cos(a + .5 * v) * fd * (.1 + .36 * u), f - 90 + 50 * v, zc + math.sin(a + .5 * v) * fd * (.1 + .36 * u))), 4) for a in (0, 2.09, 4.19)], cyl(fx, f - 80, zc - fd * .09, fd * .18, 50, "y", 6)); m.add("black", *[hoop(fx, f + 2, zc, q, 5, "y", 40, 6) for q in np.linspace(fd * .2, fd + 8, 9)], *[spar((fx, f + 2, zc), (fx + math.cos(a) * fd / 2, f + 2, zc + math.sin(a) * fd / 2), 5, seg=6) for a in np.linspace(0, 6.283, 13)[:-1]]); m.add("powder", *[box(i * w * .36, 0, 0, 70, d - 30, 60, 3) for i in (-1, 1)]); m.add("dark", *[box(w / 2 - 80, f + 1.6, zc - 120 + 30 * k, 90, 1.5, 8, 0).no_ink() for k in range(8)], *[box(x, -d / 2 + 3, z0 + 40, 4, 6, h - z0 - 90, 0) for x in rows(40, w - 90)])


@model("heat-pump")
def hp(m): outdoor(m, 1100, 420, 850, -170, 620); m.add("copper", *[cyl(430 + 40 * k, -195, 130, 26, 30, "y") for k in range(2)])


@model("aircon-out")
def aco(m): outdoor(m, 800, 300, 550, -110, 420); m.add("copper", *[tube([(400 - 2, -60 + 50 * k, 120), (410 - 10, -60 + 50 * k, 120)], 20) for k in range(2)])


@model("aircon")
def ac(m):
    m.add("white", bevel(prism("x", smooth_path([(-110, 0), (40, 0), (110, 70), (110, 270), (80, 300), (-110, 300)], [0, 60, 70, 40, 30, 0], 6).tolist(), -450, 450), 5, 2, 50)); m.add("dark", box(0, 50, 4, 780, 70, 12, 2).turn("x", 32, (0, 50, 4)), box(0, -10, 299.4, 780, 120, 1.4, 0)); m.add("led", box(330, 110.4, 150, 40, 1, 14, 0).no_ink())
    with m.hinge("flap", (0, 34, 6), (1, 0, 0), -40): m.add("white", box(0, 70, 22, 790, 78, 6, 2).turn("x", 34, (0, 70, 22)))


@model("generator")
def gen(m):
    f = lambda y: tube([(-330, y, 75), (330, y, 75), (330, y, 585), (-330, y, 585), (-330, y, 75)], 30, 60); m.add("powder", f(-245), f(245), *[tube([(i * 330, -245, z), (i * 330, 245, z)], 26) for i in (-1, 1) for z in (110, 540)], box(0, 0, 90, 620, 420, 14, 2)); m.add("rubber", *[cyl(i, j, 0, 60, 62) for i, j in corners(500, 460)]); m.add("red", box(20, 0, 410, 500, 400, 140, 40, 4), cyl(-190, 0, 130, 260, 90, "x", 14)); m.add("black", cyl(-190, 0, 540, 70, 24), box(20, 205, 130, 420, 30, 200, 8), cyl(-240, 0, 210, 100, 30, "x")); m.add("iron", box(-40, -30, 104, 190, 280, 290, 14), *[box(-40, -30, 250 + 18 * k, 230, 300, 7, 3) for k in range(8)], cyl(180, 0, 130, 240, 220, "x", 10)); m.add("blue", *[cyl(-60 + 90 * k, 222, 190, 64, 14, "y", 3) for k in range(3)]); m.add("picture", box(170, 221, 210, 60, 3, 40, 1)); m.add("steel", cyl(200, -180, 300, 130, 180, "x", 10))


@model("power-station")
def ps(m): m.add("charcoal", box(0, 0, 0, 400, 240, 220, 24, 4)); m.add("black", box(0, 118, 20, 350, 6, 180, 12), tube([(-170, 0, 200), (-170, 0, 274), (170, 0, 274), (170, 0, 200)], 32, 26)); m.add("picture", box(0, 122, 110, 130, 2, 70, 3)); m.add("light", *[box(-140 + 46 * k, 122, 40, 36, 3, 40, 6) for k in range(3)]); m.add("orange", *[cyl(40 + 36 * k, 122, 48, 24, 4, "y", 1) for k in range(4)])


@model("water-heater")
def tank(m): m.add("white", lathe(0, 0, 0, [(0, 60), (230, 60), (262, 80), (268, 110), (268, 1400), (240, 1450), (120, 1486), (0, 1490)], 48, 50)); m.add("dark", cyl(0, 0, 0, 440, 62, r=3), *[box(0, 262, z, 130, 20, 90, 8) for z in (330, 1050)]); m.add("copper", cyl(0, 0, 1480, 30, 20), *[tube([(-200, y, 200 + z), (-274, y, 200 + z)], 28) for y, z in ((-60, 0), (60, 300), (-60, 700))]); m.add("light", hoop(0, 0, 120, 538, 6), hoop(0, 0, 1380, 538, 6)); m.add("picture", cyl(0, 268, 820, 70, 6, "y", 1)); m.add("dark", box(0, 274, 0, 1, 1, 1, 0).no_ink())


@model("boiler")
def boiler(m): m.add("white", box(0, 0, 40, 440, 340, 680, 14, 4)); m.add("dark", box(0, 171, 70, 400, 4, 90, 4)); m.add("picture", box(0, 173.6, 90, 90, 1.6, 50, 1)); m.add("light", *[cyl(i * 110, 176, 94, 44, 14, "y", 3) for i in (-1, 1)], box(0, 170.8, 620, 90, 1.4, 16, 0).no_ink()); m.add("copper", *[cyl(x, -40, 0, 22, 50) for x in rows(5, 300)])


@model("radiator")
def radiator(m):
    def sheet(y, s): return thicken(grid(160, 1, lambda u, v: ((u - .5) * 980, y + s * 7 * max(-1, min(1, 1.8 * math.sin(u * math.pi * 2 * 30))), 14 + 572 * v), 70), 2)
    m.add("white", sheet(34, 1), sheet(-34, -1), box(0, 0, 590, 1000, 90, 10, 3), *[box(i * 497, 0, 8, 6, 86, 584, 2) for i in (-1, 1)], *[box(0, j * 34, z, 984, 22, 40, 8) for j in (-1, 1) for z in (10, 546)]); m.add("dark", *[box(x, 0, 594.5, 12, 70, 6, 0).no_ink() for x in rows(40, 960)]); m.add("chrome", cyl(-480, 0, 0, 16, 20)); m.keep = [60, 50, 60]


@model("wood-stove")
def stove(m):
    m.add("iron", *[spar((i * 220, j * 150, 0), (i * 200, j * 140, 140), 34, 48) for i, j in corners(2, 2)], cut(box(0, -6, 130, 540, 400, 590, 10, 3), box(0, 80, 200, 420, 340, 420, 4)), box(0, 0, 712, 550, 420, 22, 6, 2), cyl(0, -90, 730, 150, 20)); m.add("brick", box(0, -80, 200, 416, 12, 416, 0)); m.add("ash", box(0, 30, 200, 410, 210, 22, 0))
    for x, a in ((-60, 12), (70, -10)): m.add("bark", cyl(0, 0, -45, 90, 300, "x", 3).turn("z", a).move(0, 30 + x * .5, 265))
    m.add("fire", *[loft([[(x + math.cos(a) * r * k, 30 + math.sin(a) * r * k * .6, 290 + h * t) for a in np.linspace(0, 6.283, 8, endpoint=False)] for t, k in ((0, .7), (.25, 1), (.6, .6), (1, .04))], smooth=80) for x, r, h in ((-90, 40, 160), (0, 50, 250), (90, 40, 190))])
    with m.hinge("door", (-228, 196, 0), (0, 0, 1), 105): m.add("iron", cut(box(0, 200, 180, 460, 20, 460, 8, 2), box(0, 200, 230, 350, 80, 360, 14))); m.add("glass", box(0, 200, 226, 356, 5, 368, 0)); m.add("steel", handle(206, 210, 410, 110, mat_out=26, up=True))
