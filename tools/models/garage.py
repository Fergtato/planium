"""The rest of the vehicles. Most are drawn by `auto`, which works the doors and windows out from a few lines."""
from cars import *
from parts import *
from home import tap


def auto(m, belt, hood, nosez, tailz, f0, f1, r1, r0, b, boot=None, c=None, c2=None, clear=170, w0=.93, w1=.74, d0=None, quarter=None, qend=None, ta=75, col=None, deck=None, more=(), bw=None, doors=None, windows=None, **k):
    k = {**dict(L=m.d - 8, W=m.w - 130, H=m.h, trim="paint", drive=1, rimmat="alu", sill=clear + 20, ghr=60, rc=130, lip=8, tum=34, topin=44, shoulder=60, rsh=45, crown=24, nose=150, tail=110), **k}
    L, W, H, fo, wb, ty = k["L"], k["W"], k["H"], k["fo"], k["wb"], k["tyre"]; X = W / 2; arch = ty * .56
    d0 = d0 or max(f0 + 230, fo + arch + 120); ds = clear + 120; zb, zw, t1, t2 = belt + 10, belt + 24, H - 54, H - 72; Ad, Aw = min(max(f0 + 330, d0 + 50), f1 + ta), min(max(f0 + 420, d0 + 130), f1 + ta + 60)
    if deck is None:
        deck = [(0, nosez), (70, nosez + 45), (f0 * .5, (nosez + 45 + hood) / 2 + 22), (f0 + 40, hood), (f0 + 230, belt + 10)]
        deck += [(L - 110, belt + 10), (L, tailz)] if boot is None else [(r0 - 420, belt + 10), (r0, max(belt - 14, boot)), (L - 130, boot), (L, tailz)]
    doors_ = [dict(pts=[(d0, ds), (d0, zb), (Ad, zb), (f1 + ta, t1), (b, t1 + 3), (b + 10, zb), (b + 20, ds)], handle=(b - 110, belt - 90), r=30)]; wins = [dict(door=0, pts=[(Aw, zw), (f1 + ta + 60, t2), (b - 42, t2 + 4), (b - 24, zw)])]; qs = b + 75
    if c:
        c2 = c2 or min(c - 60, r1 - 130); ar = fo + wb - arch - 30
        doors_.append(dict(pts=[(b + 33, ds), (b + 23, zb), (b + 13, t1 + 3), (c2, t1), (c, zb), (min(c, ar + 90), belt - 230), (min(c - 60, ar - 30), ds)], handle=(c - 130, belt - 90), r=30)); wins.append(dict(door=1, pts=[(b + 78, zw), (b + 68, t2 + 4), (c2 - 66, t2), (c - 84, zw)])); qs = c + 50
    if quarter: q0, q1 = quarter if isinstance(quarter, tuple) else (qs, qs - (60 if c else 15)); e0, e1 = qend or (r0 - 270, r1 - 90); wins.append(dict(pts=[(q0, zw), (q1, t2), (e1, t2), (e0, zw)], r=40))
    su = b - 320; u0 = max(f0 + 150, fo + arch + 60)
    p = dict(deck=deck, under=[(0, clear + 120), (380, clear + 24), (700, clear), (L - 600, clear + 8), (L, clear + 150)], plan=[(0, .90), (350, .96), (900, .99), (L * .5, 1), (L * .84, .985), (L, .92)], gh=dict(z=belt, f0=f0, f1=f1, r0=r0, r1=r1, w0=w0, w1=w1),
        inside=(u0, r0 - 240), screen=[(X * (w0 - .17), belt + 50), (X * (w1 - .09), H - 76)], back=[(X * (w0 - .2), belt + 46), (X * (w1 - .12), H - 84)], doors=doors if doors is not None else doors_, windows=windows if windows is not None else wins, mirrors=(Ad + 90, belt + 20), seat_u=su, bench=su + 1230 < r0 - 60)
    p.update(k); p["more"] = [q for q in more]; car = Car(m, **p); car.build(); car.big = {}; car.lampdeep = 420; car.f0, car.r0, car.belt = f0, r0, belt
    if col is not None: m.colours = {"paint": col}
    return car


def patch(c, mat, pts, end="front", r=16, p=6, deep=420, both=None):
    """A lamp, grille or vent that follows the shape of the body. Mirrored unless it crosses the middle."""
    if p not in c.big: c.big[p] = bare(c.skin()).scale(1 + 2 * p / c.W, 1 + 2 * p / c.L, 1)
    s = 1 if end == "front" else -1; q = fillet(pts, r) if r else pts; e = cut(c.big[p].copy(), prism("y", q, s * (c.L / 2 - deep), s * (c.L / 2 + 200)), op="INTERSECT"); e.mats = None
    if not len(e.v): return
    (c.m.both if (both if both is not None else min(x for x, _ in pts) > 0) else c.m.add)(mat, e)


def quad_(x0, x1, z0, z1, rise=0, lean=0): return [(x0, z0), (x1, z0 + rise), (x1 + lean, z1 + rise), (x0, z1)]
def mid(w, z0, z1, top=None): t = top or w; return [(-w / 2, z0), (w / 2, z0), (t / 2, z1), (-t / 2, z1)]
def disc(x, z, dia, n=24): return [(x + math.cos(a) * dia / 2, z + math.sin(a) * dia / 2) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]


def round_lamp(c, x, z, dia, ring="chrome", end="front", mat="headlight"):
    patch(c, ring, disc(x, z, dia + 26), end, 0, 5, c.lampdeep); patch(c, mat, disc(x, z, dia), end, 0, 11, c.lampdeep)


def shut(c, x0=.74, x1=.8, boot=True, hatch=False):
    """Bonnet and boot lines."""
    X, y = c.X, c.y; c.lines([(X * x0, y(110), 0), (X * x1, y(c.f0 + 20), 0)])
    if boot and not hatch: c.lines([(X * .76, y(c.r0 + 30), 0), (X * .72, y(c.L - 40), 0)])
    c.m.add("black", *[box(x, y(c.f0 + 110), c.belt + 4, c.X * .66, 14, 12, 3).turn("z", -6, (x, y(c.f0 + 110), 0)) for x in (-X * .3, X * .4)])


def plates(c, zf, zr, w=520): c.plate("front", zf, w, off=8); c.plate("rear", zr, w, off=8)


def modern(c, lamp, tail, grille, low=None, diff=True, lampmat="headlight", bar=False):
    """Faces for cars of now: swept lamps, a lower intake and a dark diffuser."""
    patch(c, "black", [(x + (8 if x > lamp[0][0] else -8), z + (8 if z > min(q[1] for q in lamp) + 20 else -8)) for x, z in lamp], r=14, p=4); patch(c, lampmat, lamp, r=12, p=7)
    if grille: patch(c, "black", grille, r=26, p=5)
    if low: patch(c, "black", low, r=24, p=5)
    patch(c, "tail", tail, "rear", 14, 7)
    if bar: z = [q[1] for q in tail]; patch(c, "tail", mid(c.W * .6, (min(z) + max(z)) / 2 - 10, (min(z) + max(z)) / 2 + 12), "rear", 3, 6)
    if diff: z = c.at(c.under, c.L); patch(c, "black", mid(c.W * .72, z - 30, z + 120, c.W * .62), "rear", 20, 5)


# ---- everyday cars
@model("car-city")
def city(m):
    c = auto(m, 930, 900, 660, 760, 760, 1330, 3060, 3500, 2020, wb=2340, fo=740, tyre=570, tw=175, rim=390, style="8", w1=.76, quarter=True, col=0x8fc1c4, nose=230, tail=170, trim="chrome", plan=[(0, .84), (350, .95), (800, 1), (2900, 1), (3592, .88)]); shut(c, .6, .78, False)
    round_lamp(c, 560, 640, 170); round_lamp(c, 520, 440, 90); patch(c, "chrome", mid(620, 548, 562), r=3); patch(c, "black", mid(760, 300, 390), r=30, p=5); patch(c, "chrome", quad_(600, 690, 640, 800), "rear", 24, 5); patch(c, "tail", quad_(608, 682, 648, 792), "rear", 20, 9); c.bar("front", 430, 24, 14, 300, "chrome", 30, bevelled=6); c.bar("rear", 450, 24, 14, 300, "chrome", 30, bevelled=6); plates(c, 310, 480)


@model("car-hatch")
def hatch(m): c = auto(m, 940, 900, 660, 830, 1010, 1720, 3600, 4180, 2400, c=3320, c2=3130, wb=2630, fo=850, tyre=640, tw=215, rim=445, style="five", col=0x3a5f8a, quarter=(3385, 3230)); modern(c, quad_(470, 800, 610, 700, 26, 10), quad_(500, 810, 760, 890, 10), mid(900, 625, 680), mid(1100, 290, 440, 1200)); patch(c, "chrome", mid(1000, 690, 698), r=2); shut(c, hatch=True); plates(c, 470, 560); m.add("paint", prism("x", fillet([(c.y(3560), 1448), (c.y(3800), 1420), (c.y(3800), 1400), (c.y(3560), 1420)], 6), -560, 560))


@model("car-saloon")
def saloon(m): c = auto(m, 920, 880, 670, 820, 1180, 1960, 3180, 4130, 2450, boot=950, c=3330, c2=3060, wb=2860, fo=820, tyre=670, tw=225, rim=470, style="10", col=0x2b2f35, quarter=(3400, 3160), qend=(3800, 3250), w1=.72, spoiler=1); modern(c, quad_(440, 790, 610, 690, 20, 6), quad_(420, 800, 740, 840, 10), None, mid(1200, 270, 400, 1260)); [patch(c, "chrome", quad_(20, 260, 480, 700), r=40, p=5), patch(c, "black", quad_(32, 248, 492, 688), r=34, p=8)]; shut(c); plates(c, 400, 560)


@model("car-estate")
def estate(m): c = auto(m, 930, 890, 670, 850, 1180, 1950, 4250, 4660, 2440, c=3330, c2=3220, wb=2860, fo=830, tyre=670, tw=225, rim=445, style="five", col=0x59636a, quarter=(3410, 3330), w1=.76); modern(c, quad_(450, 790, 610, 695, 22, 8), quad_(560, 800, 740, 900, 8), mid(820, 560, 690), mid(1160, 280, 400, 1230)); m.add("steel", *[tube([(i * 560, c.y(u), 1438 + (40 if k else 0)) for u, k in ((1980, 0), (2100, 1), (4050, 1), (4200, 0))], 26, 60) for i in (-1, 1)]); shut(c, hatch=True); plates(c, 440, 580)


@model("car-ev")
def ev(m): c = auto(m, 890, 840, 640, 800, 950, 1930, 2950, 4380, 2420, boot=960, c=3330, c2=3080, wb=2875, fo=841, tyre=670, tw=235, rim=480, style="five", rimmat="grey", col=0xe4e4e2, quarter=None, w1=.70, crown=40, nose=240); modern(c, [(470, 600), (760, 640), (800, 700), (700, 690), (480, 640)], [(430, 740), (790, 770), (790, 850), (620, 850), (430, 790)], None, mid(1180, 240, 330, 1240)); m.add("tint", thicken(grid(8, 10, lambda u, v: ((u - .5) * 2 * (470 - 60 * (2 * v - 1) ** 2), c.y(1990 + 950 * v), m.h + .5 - 26 * (2 * u - 1) ** 2 - 10 * (2 * v - 1) ** 2), 60), 3)) ; shut(c); plates(c, 380, 560)


@model("car-suv")
def suv(m): c = auto(m, 1080, 1030, 800, 960, 1020, 1660, 4050, 4560, 2400, c=3330, c2=3180, wb=2680, fo=900, tyre=720, tw=235, rim=480, style="five", col=0x6d2d2a, clear=215, quarter=(3410, 3270), w1=.78, lip=6); modern(c, quad_(480, 830, 750, 830, 26, 8), quad_(500, 840, 880, 990, 12), mid(980, 640, 820), mid(1100, 330, 430, 1200)); c.lips("black", 60, 16); m.add("steel", *[tube([(i * 590, c.y(u), 1630 + (44 if k else 0)) for u, k in ((1760, 0), (1880, 1), (3850, 1), (4000, 0))], 28, 60) for i in (-1, 1)]); shut(c, hatch=True); plates(c, 500, 620)


@model("car-suv-large")
def suvl(m): c = auto(m, 1180, 1130, 940, 1080, 1180, 1750, 4640, 4920, 2540, c=3540, c2=3460, wb=2960, fo=870, tyre=800, tw=275, rim=540, style="10", col=0x26352f, clear=240, quarter=(3620, 3560), w1=.84, nose=120, tum=24, topin=60); modern(c, quad_(560, 890, 850, 950, 6, 4), quad_(740, 880, 780, 1090), mid(980, 830, 950), mid(1260, 400, 560, 1340)); patch(c, "steel", mid(1000, 885, 893), r=2, p=8); c.lips("paint", 30, 10); shut(c, hatch=True); plates(c, 620, 700); m.add("black", box(0, -c.L / 2 - 2, 905, 1180, 10, 60, 4))


# ---- 4x4s and pickups
def bed(m, c, u0, u1, z, W, top):
    m.add("black", *[box(i * (W / 2 - 50), c.y((u0 + u1) / 2), top, 90, u1 - u0, 18, 5) for i in (-1, 1)]); m.add("dark", *[box(x, c.y((u0 + u1) / 2), z, 40, u1 - u0 - 60, 8, 2) for x in rows(9, W - 240)])


def pickup(m, hilux):
    L, W = m.d - 60, m.w - (195 if hilux else 110); u0, u1 = 3650, L - 90
    c = auto(m, 1150, 1090, 900, 1060, 1190, 1830, 3330, 3530, 2540, c=3440, c2=3360, L=L, W=W, wb=3085 if hilux else 3230, fo=960 if hilux else 900, tyre=780, tw=265, rim=440 if hilux else 470, style="six", col=0xd9d8d2 if hilux else 0x3d4c5c, clear=300, w1=.79, rc=100, bowr=10, more=[box(0, m.d / 2 - 30 - (u0 + u1) / 2, 700, W - 190, u1 - u0, 900, 40)], deck=[(0, 900), (70, 975), (600, 1075), (1230, 1100), (1420, 1160), (3520, 1160), (3600, 1170), (L - 40, 1170), (L, 1130)])
    modern(c, quad_(470, 850, 830, 930, 20, 8) if not hilux else [(520, 840), (860, 870), (870, 960), (700, 950), (520, 890)], quad_(W / 2 - 150, W / 2 - 20, 800, 1100), mid(980, 600, 900, 1040), mid(900, 400, 540), False); [patch(c, "steel", mid(1000, z, z + 16), r=3, p=9) for z in ((720, 820) if hilux else (690, 760, 830))]
    bed(m, c, u0, u1, 700, W, 1168); c.bar("rear", 480, 130, 46, 260, "steel", bevelled=16); c.lips("black" if hilux else "paint", 64, 26); shut(c, boot=False); plates(c, 560, 640); m.add("black", *[box(i * (W / 2 - 60), c.y(2500), 440, 190, 1900, 44, 14, 2) for i in (-1, 1)], box(0, -c.L / 2 - 4, 1010, 300, 14, 60, 8))
    if hilux: m.add("black", *[tube([(i * (W / 2 - 80), c.y(3690), 1170), (i * 640, c.y(3760), 1700), (i * 200, c.y(3760), 1740)], 60, 120) for i in (-1, 1)], tube([(-210, c.y(3760), 1740), (210, c.y(3760), 1740)], 60))


@model("car-pickup")
def pu(m): pickup(m, False)


@model("car-hilux")
def hx(m): pickup(m, True)


def landy(m, c_, z=0, four=False, W=1740):
    """Square 4x4 with flat sides and a spare wheel on the back."""
    L = c_["L"]; k = dict(c_); belt = k.pop("belt") + z
    c = auto(m, belt, belt - 50, belt - 190, belt - 20, k.pop("f0"), k.pop("f1"), L - 60, L - 20, k.pop("b"), W=W, clear=k.pop("clear") + z, w0=.95, w1=.89, tum=8, topin=10, shoulder=20, rsh=14, crown=8, nose=46, tail=30, rc=60, ghr=46, bow=14, bowr=8, ta=90, deck=[(0, belt - 170), (40, belt - 130), (k["fo"] + 380, belt - 60), (k.pop("cowl"), belt - 46), (k.pop("cowl2"), belt + 10), (L - 30, belt + 10), (L, belt - 20)], plan=[(0, .97), (200, 1), (L, .99)], **k); c.lampdeep = 70; return c


def spare(m, c, x, z, dia, tw, rim, style, mat): [m.add(a, s.turn("z", -90).move(x, -c.L / 2 - tw / 2 - 6, z)) for a, s in wheel(dia, rim, tw, style, mat)]


def slam(m, c, W, z, col, mat="paint"):
    """Defender nose: lamps in flat panels each side of a set-back mesh grille."""
    F = c.L / 2; patch(c, "black", mid(700, z - 250, z + 20), r=12, p=6, deep=70); [patch(c, "dark", mid(660, z - 236 + 36 * k, z - 222 + 36 * k), r=0, p=10, deep=70) for k in range(7)]; round_lamp(c, W * .385, z - 90, 190, "black"); round_lamp(c, W * .455, z + 10 - 190, 60, "black", mat="amber")
    for x, zz, mt in ((W * .44, z - 120, "tail"), (W * .44, z - 30, "amber")): m.both(mt, cyl(x, -F - 8, zz, 74, 20, "y", 4))


@model("car-defender")
def defender(m):
    c = landy(m, dict(L=4380, belt=1260, f0=1330, f1=1470, b=2420, c=3290, c2=3290, clear=430, cowl=1380, cowl2=1480, wb=2794, fo=640, tyre=800, tw=235, rim=420, style="steel", rimmat="light", trim="black", d0=1400, quarter=(3420, 3420), qend=(4200, 4200), col=0x5b6b52, H=2010), W=1790); z = 1130; slam(m, c, 1790, z, 0); F = c.L / 2
    m.add("black", box(0, F + 40, 500, 1740, 90, 150, 8, 2), *[box(i * 880, c.y(1900 + 480), 430, 110, 1750, 40, 6) for i in (-1, 1)]); c.lips("black", 70, 46); m.add("light", slab(0, c.y(3000), 2004, 1480, 2700, 14, 120, 4)); spare(m, c, 180, 860, 760, 200, 420, "steel", "light"); m.add("dark", *[box(i * 500, -F - 30, 480, 300, 90, 130, 8) for i in (-1, 1)]); m.add("black", *[box(i * 560, c.y(660), z - 36 + 2, 300, 560, 5, 4) for i in (-1, 1)], *[box(x, c.y(1350), 1290, 480, 12, 12, 3).turn("z", -4, (x, c.y(1350), 0)) for x in (-360, 300)]); c.plate("front", 530, off=92); m.add("yellow", box(-560, -F - 12, 700, 440, 12, 110, 3)); m.add("glass", *[box(i * 560, c.y(u), 1905, 6, 500, 60, 2).turn("y", i * 38, (i * 560, 0, 1930)) for i in (-1, 1) for u in (2600, 3500)]); c.lines([(620, c.y(60), 0), (640, c.y(1330), 0)])


@model("car-offroad", "car-offroad-lifted")
def offroad(m):
    up = m.id.endswith("lifted"); dz = 170 if up else 0; T = 940 if up else 790; W = 1780 if not up else 1760
    c = landy(m, dict(L=4040 if not up else 4200, belt=1180, f0=1330, f1=1500, b=2480, clear=400, cowl=1380, cowl2=1500, wb=2590, fo=700, tyre=T, tw=250 if not up else 320, rim=430, style="six" if not up else "holes", rimmat="alu" if not up else "iron", trim="black", d0=1400, quarter=(2600, 2600), qend=(3830, 3830), col=0x8a7a55 if not up else 0x4a5a3c, H=1870 if not up else 2130), dz, W=W); z = 1060 + dz; F = c.L / 2; slam(m, c, W, z, 0); c.lips("black", 70, 60 if not up else 130); c.lines([(620, c.y(60), 0), (640, c.y(1330), 0)]); m.add("dark", *[box(i * 500, -F - 30, 460 + dz, 300, 80, 120, 8) for i in (-1, 1)]); spare(m, c, 120, 800 + dz, T * .96, 220, 430, "six" if not up else "holes", "alu" if not up else "iron"); m.add("black", *[tube([(i * (W / 2 + 10), c.y(1180), 430 + dz), (i * (W / 2 + 60), c.y(1260), 420 + dz), (i * (W / 2 + 60), c.y(2750), 420 + dz), (i * (W / 2 + 10), c.y(2850), 430 + dz)], 70, 80) for i in (-1, 1)])
    if not up: m.add("black", box(0, F + 40, 480, 1740, 110, 170, 14, 3)); c.plate("front", 510, off=100); return
    m.add("iron", box(0, F + 70, 620, 1560, 180, 190, 14, 3), *[tube([(i * 560, F + 90, 700), (i * 560, F + 110, 1060), (0, F + 110, 1060)], 60, 120) for i in (-1, 1)], box(0, F + 150, 680, 620, 110, 130, 12)); m.add("steel", cyl(0, F + 190, 720, 90, 360, "x"), hoop(0, F + 230, 660, 90, 20, "y")); m.add("yellow", *[cyl(i * 330, F + 130, 1080, 190, 90, "y", 14) for i in (-1, 1)]); m.add("headlight", *[cyl(i * 330, F + 178, 1090, 170, 8, "y", 3) for i in (-1, 1)])
    top = 2150; m.add("black", *[box(i * 660, c.y(2750), top, 40, 2500, 40, 6) for i in (-1, 1)], *[box(0, c.y(u), top + 20, 1360, 70, 26, 4) for u in np.linspace(1540, 3960, 10)], *[box(i * 660, c.y(u), top - 60, 40, 60, 70, 4) for i in (-1, 1) for u in (1800, 2700, 3700)], box(0, c.y(1480), top + 40, 1180, 70, 90, 10)); m.add("headlight", box(0, c.y(1480) + 37, top + 52, 1120, 4, 66, 4)); m.add("charcoal", box(0, c.y(3260), top + 48, 1240, 1300, 200, 30, 4)); m.add("green", *[box(i * 300, c.y(2160), top + 48, 260, 480, 200, 24, 3) for i in (-1, 1)])
    m.add("black", tube([(-W / 2 - 20, c.y(1150), 1200), (-W / 2 - 20, c.y(1300), 1380), (-W / 2 + 20, c.y(1440), 1500), (-W / 2 + 80, c.y(1540), 2120)], 66, 70), cyl(-W / 2 + 80, c.y(1540), 2100, 120, 80, r=14))


@model("car-jimny")
def jimny(m):
    c = landy(m, dict(L=3260, belt=1060, f0=1010, f1=1180, b=2010, clear=270, cowl=1060, cowl2=1200, wb=2250, fo=610, tyre=690, tw=195, rim=400, style="five", rimmat="iron", trim="black", d0=1130, quarter=(2110, 2100), qend=(3060, 3050), col=0xc6d23a, H=1716), W=1530); F = c.L / 2; z = 920; patch(c, "black", mid(1400, 690, 900), r=30, p=5); round_lamp(c, 560, 796, 180, "chrome"); patch(c, "amber", disc(395, 850, 60), r=0, p=11); [patch(c, "grey", quad_(x - 16, x + 16, 712, 880), r=6, p=10, both=False) for x in rows(5, 620)]; c.lips("black", 80, 50); c.bar("front", 380, 190, 44, 260, "black", bevelled=30); c.bar("rear", 380, 170, 44, 260, "black", bevelled=30); m.both("tail", box(560, -F - 46, 440, 220, 16, 70, 8)); spare(m, c, 0, 620, 680, 190, 400, "five", "iron"); c.lines([(540, c.y(60), 0), (560, c.y(1010), 0)]); m.add("black", slab(0, c.y(2150), 1708, 1260, 1900, 10, 80, 3)); c.plate("front", 430, off=50); m.add("yellow", box(-480, -F - 50, 540, 420, 10, 100, 3))


# ---- sports cars and classics
@model("car-sports")
def p911(m):
    c = auto(m, 850, 760, 600, 640, 1080, 1820, 2560, 4130, 2580, W=1852, L=4480, boot=None, wb=2450, fo=1000, tyre=690, tw=(255, 305), rim=510, style="five", rimmat="iron", col=0xd9b21f, clear=130, w0=.86, w1=.60, rc=160, ghr=64, nose=330, tail=300, crown=46, tum=70, topin=70, shoulder=90, quarter=(2660, 2640), qend=(3330, 2780), mirrors=(1620, 880), d0=1500, rsh=70, seat=300, seat_u=2080, seat_h=520,
        deck=[(0, 540), (120, 660), (600, 770), (1100, 800), (1350, 860), (3300, 880), (3900, 860), (4350, 770), (4480, 640)], plan=[(0, .80), (500, .93), (1000, .95), (2200, .94), (3450, 1), (4000, .97), (4480, .82)], back=[(520, 960), (420, 1180)])
    c.gh["rc"] = 1; round_lamp(c, 660, 620, 210, "paint"); [patch(c, "led", disc(660 + x, 620 + z, 34), r=0, p=14) for x, z in ((-40, -40), (40, -40), (40, 40), (-40, 40))]; patch(c, "black", mid(900, 190, 300, 980), r=30, p=5); patch(c, "black", quad_(560, 800, 210, 330), r=26, p=5); patch(c, "tail", mid(1560, 690, 712), "rear", 4, 9); patch(c, "tail", quad_(560, 780, 680, 730), "rear", 10, 8); patch(c, "black", mid(1300, 240, 400, 1200), "rear", 30, 5); m.add("steel", *[cyl(i * 330, -c.L / 2 + 20, 300, 110, 90, "y", 8) for i in (-1, 1)]); m.add("black", *[box(0, c.y(3560 + 50 * k), 912 - 12 * k, 760, 22, 10, 3) for k in range(7)]); c.lines([(430, c.y(160), 0), (620, c.y(1080), 0)]); plates(c, 380, 480)


@model("car-roadster")
def mx5(m):
    c = auto(m, 830, 800, 560, 720, 1230, 1600, 2600, 2900, 2470, boot=850, W=1660, L=3890, wb=2310, fo=770, tyre=615, tw=205, rim=430, style="10", rimmat="iron", col=0x8c1a20, clear=145, w0=.93, w1=.7, nose=260, tail=240, d0=1520, tum=50, mirrors=(1720, 850), crown=34, inside=(1420, 2720), bench=False,
        doors=[dict(pts=[(1520, 265), (1520, 900), (2480, 900), (2500, 265)], handle=(2360, 740), r=30, frame=False)], windows=[], gh=dict(z=830, f0=1230, f1=1600, r0=2900, r1=2600, w0=.93, w1=.7, roof=False), plan=[(0, .82), (400, .94), (1000, 1), (3100, 1), (3890, .84)]); c.belt = 830; X = 830
    f = [(-X * .84, c.y(1390), 830), (-X * .68, c.y(1800), 1196), (0, c.y(1745), 1214), (X * .68, c.y(1800), 1196), (X * .84, c.y(1390), 830)]; m.add("black", tube(f, 34, 90)); m.add("glass", thicken(grid(8, 6, lambda u, v: ((u - .5) * 2 * X * (.82 - .15 * v), c.y(1310 + 410 * v + (70 - 10 * v) * (2 * u - 1) ** 2), 842 + 358 * v), 60), 4)); m.add("charcoal", cushion(0, c.y(2800), 830, 1240, 330, 130, 60, .1, 9)); m.add("black", *[tube([(x - 130, c.y(2660), 800), (x - 130, c.y(2670), 1120), (x + 130, c.y(2670), 1120), (x + 130, c.y(2660), 800)], 44, 90) for x in (-370, 370)])
    patch(c, "black", quad_(500, 760, 560, 640, 26, 6), r=18, p=4); patch(c, "headlight", quad_(510, 752, 572, 632, 26, 6), r=14, p=7); patch(c, "black", mid(820, 260, 420, 700), r=40, p=5); round_lamp(c, 560, 640, 130, "black", "rear", "tail"); c.lines([(560, c.y(150), 0), (690, c.y(1230), 0)]); c.lines([(-600, c.y(3060), 0), (600, c.y(3060), 0)], mirror=False); plates(c, 330, 480); m.add("steel", *[cyl(x, -c.L / 2 + 30, 250, 80, 90, "y", 6) for x in (430, 530)])


@model("car-coupe-low", "car-skyline-r34")
def coupe(m):
    low = m.id == "car-coupe-low"; dz = -45 if low else 0; H = m.h
    c = auto(m, 890 + dz, 850 + dz, 660 + dz, 800 + dz, 1230, 1900, 2900, 3820, 2640, boot=930 + dz, W=1785, L=4520 if not low else 4430, H=H, wb=2665, fo=920, tyre=660, tw=(255, 265) if not low else (265, 295), rim=460 if not low else 480, style="six" if not low else "five", rimmat="iron" if not low else "brass", col=0x2b56a8 if not low else 0x5a2d78, clear=150 if not low else 85, w1=.70, quarter=(2730, 2710), nose=90, tail=80, tum=30, topin=40, d0=1500, lip=0 if low else 6, plan=[(0, .93), (400, .98), (900, 1), (3700, 1), (4520, .95)]); z = dz
    patch(c, "black", quad_(470, 820, 590 + z, 700 + z, 20, 6), r=12, p=4); patch(c, "headlight", quad_(480, 812, 600 + z, 692 + z, 20, 6), r=10, p=7); patch(c, "black", mid(820, 610 + z, 680 + z), r=14, p=5); patch(c, "black", mid(1180, 260 + z * .6, 460 + z, 1260), r=24, p=5); patch(c, "steel", mid(900, 290 + z * .6, 440 + z), r=10, p=7)
    for x, d in ((690, 150), (500, 130)): round_lamp(c, x, 730 + z, d, "black", "rear", "tail")
    patch(c, "black", mid(1240, 250 + z * .7, 360 + z, 1140), "rear", 20, 5); m.add("steel", lathe(0, 0, 0, [(0, -60), (60, -60), (60, 60), (52, 60), (50, -40), (0, -40)], 28).turn("x", 90).move(-520, -c.L / 2 + 10, 290 + z * .6)); yb = -c.L / 2 + 150; zt = 940 + dz; m.add("paint", prism("x", fillet([(yb - 130, zt + 262), (yb + 130, zt + 240), (yb + 130, zt + 252), (yb - 130, zt + 292)], 6), -800, 800), *[bevel(prism("x", fillet([(yb - 70, zt - 20), (yb + 110, zt - 20), (yb + 70, zt + 250), (yb - 90, zt + 260)], 12), i * 560 - 12, i * 560 + 12), 3, 1) for i in (-1, 1)], *[bevel(prism("x", fillet([(yb - 140, zt + 220), (yb + 140, zt + 220), (yb + 130, zt + 290), (yb - 140, zt + 310)], 12), i * 805 - 10, i * 805 + 10), 2, 1) for i in (-1, 1)]); shut(c); plates(c, 400 + z, 480 + z)
    c.lips("paint", 40, 14 if not low else 44)
    if low: m.add("dark", prism("z", [(-850, c.L / 2 - 330), (850, c.L / 2 - 330), (850, c.L / 2 - 120), (640, c.L / 2 + 20), (-640, c.L / 2 + 20), (-850, c.L / 2 - 120)], 80, 98, 30), *[box(i * 880, c.y(2300), 88, 60, 1500, 90, 16, 3) for i in (-1, 1)], *[box(x, c.y(780), 838, 200, 260, 12, 10) for x in (-260, 260)])
    else: m.add("dark", prism("z", [(-820, c.L / 2 - 330), (820, c.L / 2 - 330), (820, c.L / 2 - 110), (640, c.L / 2 + 14), (-640, c.L / 2 + 14), (-820, c.L / 2 - 110)], 196, 216, 30))


@model("car-classic")
def classic(m):
    c = auto(m, 900, 880, 700, 760, 1180, 1620, 2850, 3330, 2260, boot=880, W=1500, L=4000, wb=2400, fo=800, tyre=620, tw=165, rim=390, style="steel", rimmat="light", trim="chrome", col=0x6f9a8d, clear=180, w1=.74, quarter=True, nose=190, tail=190, crown=60, tum=60, topin=60, shoulder=80, rsh=70, plan=[(0, .84), (500, .95), (1200, 1), (2800, 1), (4000, .82)]); round_lamp(c, 530, 640, 190); patch(c, "chrome", mid(620, 430, 640, 520), r=50, p=5); patch(c, "black", mid(580, 446, 624, 484), r=44, p=8); [patch(c, "chrome", mid(560 - 9 * k, 470 + 28 * k, 478 + 28 * k), r=0, p=12) for k in range(6)]; patch(c, "chrome", disc(540, 640, 130), "rear", 0, 5); patch(c, "tail", disc(540, 640, 104), "rear", 0, 11); [c.bar(e, 380, 90, 62, 200, "chrome", 20, bevelled=30) for e in ("front", "rear")]; c.strip(640, 14, 1000, 3000, "chrome", 8); shut(c, .6, .74); plates(c, 400, 480); m.add("chrome", *[cyl(i * (c.X - 82), c.y(u), 200, 200, 4, "x", 1) for i in () for u in c.ax])


@model("car-190e")
def merc(m):
    c = auto(m, 920, 890, 740, 830, 1230, 1830, 3080, 3680, 2370, boot=950, c=3190, c2=2960, W=1690, L=4350, wb=2665, fo=780, tyre=620, tw=205, rim=400, style="8", rimmat="alu", trim="black", col=0x2a2f38, clear=185, w1=.72, nose=70, tail=70, tum=30, topin=40, rsh=28, quarter=(3250, 3020), qend=(3480, 3060), plan=[(0, .94), (400, .98), (900, 1), (3500, 1), (4350, .94)]); F = c.L / 2
    m.add("chrome", bevel(prism("y", fillet([(-270, 540), (270, 540), (290, 770), (-290, 770)], 20), F - 30, F + 26), 8, 2)); m.add("black", prism("y", [(-238, 562), (238, 562), (256, 740), (-256, 740)], F + 20, F + 30)); m.add("chrome", *[box(0, F + 32, 588 + 32 * k, 490, 6, 7, 1) for k in range(5)], box(0, F + 34, 562, 10, 6, 180, 1), hoop(0, F - 20, 815, 70, 7, "y", 24, 6), *[spar((0, F - 20, 815), (math.cos(a) * 32, F - 20, 815 + math.sin(a) * 32), 5) for a in (1.57, 3.67, 5.76)], cyl(0, F - 20, 766, 12, 16))
    patch(c, "headlight", quad_(315, 660, 560, 740), r=14, p=8); patch(c, "amber", quad_(672, 800, 560, 740), r=14, p=8); patch(c, "tail", quad_(440, 800, 640, 800), "rear", 14, 8); [patch(c, "black", quad_(446, 796, z, z + 7), "rear", 0, 11) for z in (680, 720, 760)]
    for e in ("front", "rear"): c.bar(e, 330, 190, 36, 330, "paint", bevelled=24); c.bar(e, 420, 36, 44, 335, "black", 20, bevelled=8)
    c.strip(440, 46, 1180, 2980, "black", 10); c.lips("paint", 34, 20); yb = -F + 130; m.add("paint", prism("x", fillet([(yb - 110, 1040), (yb + 90, 1016), (yb + 90, 1030), (yb - 110, 1066)], 5), -740, 740), *[box(i * 730, yb - 10, 930, 40, 160, 112, 10, 2) for i in (-1, 1)]); shut(c); plates(c, 360, 540); [m.add("steel", cyl(x, -F - 20, 260, 60, 120, "y")) for x in (430, 510)]


@model("car-golf-gti")
def golf(m):
    c = auto(m, 920, 890, 720, 850, 1030, 1610, 3450, 3900, 2260, W=1680, L=3920, wb=2475, fo=760, tyre=585, tw=185, rim=380, style="holes", rimmat="alu", trim="black", col=0xa01c1e, clear=180, w1=.76, nose=70, tail=60, tum=30, topin=34, rsh=28, quarter=(2340, 2320), qend=(3260, 3150), plan=[(0, .94), (350, .98), (800, 1), (3300, 1), (3920, .95)]); F = c.L / 2
    patch(c, "red", mid(1500, 556, 742), r=12, p=4); patch(c, "black", mid(1480, 566, 732), r=10, p=7); round_lamp(c, 610, 650, 156); round_lamp(c, 430, 650, 120); [patch(c, "dark", mid(640, 590 + 24 * k, 597 + 24 * k), r=0, p=11) for k in range(6)]; patch(c, "chrome", disc(0, 650, 110), r=0, p=12, both=False); patch(c, "black", disc(0, 650, 92), r=0, p=14, both=False); patch(c, "tail", quad_(540, 790, 640, 800), "rear", 12, 8); patch(c, "amber", quad_(700, 785, 720, 794), "rear", 8, 11)
    for e in ("front", "rear"): c.bar(e, 340, 180, 44, 330, "black", bevelled=22); c.bar(e, 440, 10, 48, 332, "red", 8, bevelled=3)
    c.strip(450, 60, 1060, 2960, "black", 14); c.strip(482, 7, 1070, 2950, "red", 17); c.lips("black", 40, 20); shut(c, hatch=True); plates(c, 370, 560); m.add("black", prism("x", fillet([(c.y(3430), 1392), (c.y(3620), 1350), (c.y(3620), 1326), (c.y(3430), 1366)], 6), -560, 560))


@model("car-f40")
def f40(m):
    c = auto(m, 760, 700, 500, 800, 1080, 1880, 2380, 3900, 2400, W=1970, L=4340, H=1124, wb=2450, fo=1000, tyre=650, tw=(245, 300), rim=430, style="five", rimmat="alu", trim="black", col=0xb3161b, clear=125, w0=.84, w1=.57, rc=150, ghr=50, nose=170, tail=60, crown=20, tum=60, topin=60, shoulder=60, d0=1480, seat=270, seat_h=500, inside=(1480, 2560), bench=False, seat_u=1980, mirrors=(1680, 800), quarter=None, back=None,
        deck=[(0, 420), (90, 520), (600, 660), (1100, 720), (1400, 770), (2300, 800), (2700, 880), (3500, 900), (4250, 870), (4340, 800)], plan=[(0, .86), (500, .95), (1000, .97), (1900, .93), (2700, 1), (4340, .97)]); F = c.L / 2; c.belt = 760
    yb = -F + 190; m.add("paint", prism("x", fillet([(yb - 190, 1096), (yb + 230, 1060), (yb + 230, 1078), (yb - 190, 1120)], 6), -930, 930), *[bevel(prism("x", fillet([(yb - 190, 800), (yb + 420, 800), (yb + 230, 1078), (yb - 190, 1116)], 16), i * 945 - 14, i * 945 + 14), 4, 1) for i in (-1, 1)])
    m.add("black", *[box(0, c.y(2760 + 110 * k), 1058 - 27 * k, 800 - 6 * k, 90, 9, 2).turn("x", 13, (0, c.y(2760 + 110 * k), 1058 - 27 * k)) for k in range(9)])
    patch(c, "headlight", quad_(600, 860, 400, 470, 30), r=12, p=8); patch(c, "black", mid(700, 190, 300, 760), r=20, p=6); patch(c, "black", quad_(480, 760, 200, 300), r=20, p=6); patch(c, "black", mid(1740, 560, 760), "rear", 24, 5)
    for x in (560, 740): round_lamp(c, x, 660, 130, "black", "rear", "tail")
    patch(c, "black", mid(1500, 200, 400, 1600), "rear", 24, 5); m.add("steel", *[cyl(x, -F - 6, 290, 84, 120, "y", 4) for x in (-110, 0, 110)]); [m.both("black", bevel(prism("x", fillet(p, 12), c.X * .955 - 20 + o, c.X * .955 + 14 + o), 3, 1)) for p, o in (([(c.y(2700), 470), (c.y(2540), 470), (c.y(2620), 700), (c.y(2760), 700)], 20),)]; m.both("black", *[box(560, c.y(740 + 44 * k), 682 + 4 * k, 260, 14, 9, 2) for k in range(5)]); c.lines([(-640, c.y(1110), 0), (640, c.y(1110), 0)], mirror=False); c.plate("rear", 430, off=10)


# ---- vans
def van_(m, H, W, L, col, wb, fo, tyre=690, belt=1130, hi=False, slide=True, side_glass=False, **k):
    f0, f1 = (230, 1250) if hi else (260, 1120); b = 1980 if hi else 1900; ds = 380; t = 1960 if hi else H - 120; d0 = 1130 if fo > 800 else 1000
    doors = [dict(pts=[(d0, ds), (d0, belt + 10), (d0 + 30, belt + 60), (1380, t), (b, t), (b + 10, ds)], handle=(b - 120, belt - 70), r=40)]; wins = [dict(door=0, pts=[(d0 + 90, belt + 40), (1400, t - 60), (b - 70, t - 60), (b - 60, belt + 20)])]
    if slide: doors.append(dict(pts=[(b + 40, ds), (b + 40, min(H - 150, 2150)), (b + 1290, min(H - 150, 2150)), (b + 1290, ds)], handle=(b + 170, belt - 70), r=50, sides=(-1,), slide=1230))
    if side_glass: wins += [dict(door=1, pts=[(b + 140, belt + 60), (b + 140, t - 70), (b + 1190, t - 70), (b + 1190, belt + 60)], r=60), dict(pts=[(b + 1420, belt + 60), (b + 1420, t - 70), (L - 300, t - 70), (L - 300, belt + 60)], r=60)]
    c = auto(m, belt, belt - 60, 760, belt - 20, f0, f1, L - 50, L - 14, b, doors=doors, windows=wins, W=W, L=L, H=H, wb=wb, fo=fo, tyre=tyre, tw=215, rim=420, style="steel", rimmat="grey", trim="black", col=col, clear=230, w0=.985, w1=.86 if not hi else .84, tum=10, topin=12, shoulder=30, rsh=20, rc=120, ghr=110, bow=150, bowr=10, nose=260, tail=40, d0=d0, screen=[(W * .41, belt + 70), (W * .34, (t if hi else H) - 130)], back=[(W * .36, belt + 110), (W * .33, min(H - 330, 1850))] if side_glass or not hi else None, mirrors=(d0 + 60, belt + 90), mirror_size=(170, 280), seat=830, seat_u=b - 330, bench=False, deck=[(0, 720), (120, 860), (f0 + 60, belt - 70), (f0 + 420, belt + 10), (L - 20, belt + 10), (L, belt - 20)], plan=[(0, .86), (400, .96), (900, 1), (L, .99)], inside=(900, L - 160), lip=14, pillar=60, **k)
    patch(c, "black", quad_(W * .28, W * .43, 800, 960, 30, 6), r=22, p=4); patch(c, "headlight", quad_(W * .285, W * .425, 808, 952, 30, 6), r=18, p=8); patch(c, "black", mid(W * .5, 640, 800), r=24, p=5); [patch(c, "steel", mid(W * .48, z, z + 12), r=2, p=9) for z in (690, 740)]; c.bar("front", 370, 230, 20, 500, "black", 120, bevelled=40); c.bar("rear", 330, 140, 50, 140, "black", bevelled=24); F = L / 2
    m.both("tail", box(W / 2 - 70, -F - 4, 900, 100, 24, 420, 14, 2)); m.add("black", box(0, -F - 1, 480, 7, 8, min(H - 560, 1750), 0)); m.add("black", box(90, -F - 10, 1000, 40, 24, 170, 8)); c.plate("front", 440, off=30); m.add("yellow", box(-420, -F - 8, 620, 520, 10, 110, 3)); m.add("black", *[box(i * (W / 2 - 1), c.y(L * .55), 520, 16, L * .36, 70, 6) for i in (-1, 1)]) if not side_glass else None; return c


@model("van-panel")
def vp(m): van_(m, m.h, 1860, 5230, 0xdcdcd8, 3300, 930)


@model("van-large", "campervan")
def vl(m):
    camp = m.id == "campervan"; c = van_(m, 2700, 1930, 5900, 0xdcdcd8 if not camp else 0x6f8277, 3660, 1000, 720, 1180, True)
    if not camp: return
    for i, u, w in ((1, 2700, 900), (1, 4300, 800), (-1, 4300, 800)): m.add("black", box(i * 938, c.y(u), 1420, 24, w, 500, 20).turn("y", 0)); m.add("tint", box(i * 942, c.y(u), 1445, 24, w - 50, 450, 16))
    m.add("solar", *[box(i * 370, c.y(3950), 2716, 690, 1500, 30, 3) for i in (-1, 1)]); m.add("alu", *[box(i * 370, c.y(3950), 2702, 700, 1510, 20, 2) for i in (-1, 1)], *[box(x, c.y(3950), 2746, 2, 1490, 1, 0).no_ink() for x in (-600, -480, -360, -240, -120, 120, 240, 360, 480, 600)]); m.add("light", box(0, c.y(2700), 2690, 520, 520, 100, 40, 4)); m.add("black", cyl(0, c.y(2700), 2700, 380, 91)); m.add("alu", tube([(-900, c.y(2100), 2560), (-900, c.y(4900), 2560)], 110))


@model("campervan-pop")
def vpop(m):
    c = van_(m, 1960, 1810, 4830, 0x3d6e7a, 3000, 880, 680, 1110, side_glass=True); y = c.y(2750); m.add("light", slab(0, y, 1955, 1360, 2780, 40, 160, 10)); z0, z1 = 1990, 2830
    def ring(w, d, z, puff=0): return [(x, q, z) for x, q in rounded(w, d, 90, 5, 0, y)]
    m.add("linen", loft([ring(1250, 2650, z0), ring(1200, 2600, z0 + 210), ring(1240, 2650, z0 + 420), ring(1200, 2600, z0 + 630), ring(1250, 2650, z1)], smooth=70)); m.add("netting", *[box(i * 628, y, 2250, 4, 800, 380, 60) for i in (-1, 1)]); m.add("light", slab(0, y, 2830, 1380, 2800, 70, 180, 24))


@model("motorhome")
def mhome(m):
    L = 6900; W = 2050; c = auto(m, 1130, 1070, 760, 600, 240, 1100, 2150, 2250, 1900, W=W, L=L, H=2150, wb=4000, fo=950, tyre=700, tw=215, rim=420, style="steel", rimmat="grey", trim="black", col=0xe4e3dd, clear=260, w0=.985, w1=.86, tum=10, topin=12, shoulder=30, rsh=20, ghr=90, bow=150, bowr=10, nose=260, tail=40, d0=1060, screen=[(840, 1200), (700, 1990)], back=None, mirrors=(1120, 1220), mirror_size=(170, 280), seat=830, bench=False, inside=(900, 2080), deck=[(0, 720), (120, 860), (300, 1060), (660, 1140), (2240, 1140), (2330, 620), (L, 620)], plan=[(0, .86), (400, .96), (900, 1), (L, 1)], doors=[dict(pts=[(1060, 380), (1060, 1140), (1090, 1190), (1380, 1990), (1900, 1990), (1910, 380)], handle=(1780, 1060), r=40)], windows=[dict(door=0, pts=[(1150, 1170), (1400, 1930), (1830, 1930), (1840, 1150)])])
    y = c.y; side = fillet([(y(640), 2240), (y(700), 2640), (y(1100), 2880), (y(L - 60), 2880), (y(L), 2780), (y(L), 480), (y(2060), 480), (y(2060), 2050), (y(1200), 2050)], 90); body = bevel(prism("x", side, -1145, 1145), 26, 3, 50); m.add("light", cut(body, box(0, y(4480), 560, 2100, 4500, 2100, 0), box(1150, y(3050), 620, 400, 640, 1900, 40)))
    with m.hinge("habitation door", (1140, y(2735), 0), (0, 0, 1), -110): m.add("light", box(1122, y(3050), 622, 44, 632, 1896, 30, 3)); m.add("tint", box(1146, y(3050), 1700, 8, 380, 560, 20)); m.add("black", box(1148, y(3300), 1450, 14, 70, 140, 8))
    for i, u, w, z in ((1, 4300, 1000, 1500), (1, 5900, 800, 1500), (-1, 2900, 900, 1500), (-1, 4300, 700, 1600), (-1, 5900, 900, 1500)): m.add("black", box(i * 1144, y(u), z, 14, w, 560, 30)); m.add("tint", box(i * 1149, y(u), z + 25, 14, w - 50, 510, 24))
    m.add("teal", *[box(i * 1146, y(4700), 1180 + 90 * k, 5, 4100, 40 - 12 * k, 0).no_ink() for i in (-1, 1) for k in range(2)]); m.add("tint", box(0, y(655), 2330, 1400, 30, 300, 60).turn("x", -8, (0, y(655), 2330))); m.add("light", *[slab(0, y(u), 2870, 600, 600, 80, 60, 12) for u in (3400, 5600)]); m.add("solar", box(0, y(4500), 2890, 1700, 1000, 30, 3)); m.add("alu", tube([(1160, y(2500), 2760), (1160, y(6300), 2760)], 120))
    patch(c, "headlight", quad_(560, 880, 808, 952, 30, 6), r=18, p=8); patch(c, "black", mid(1020, 640, 800), r=24, p=5); c.bar("front", 370, 230, 20, 500, "black", 120, bevelled=40); m.both("tail", box(1040, -L / 2 - 4, 800, 110, 20, 420, 14, 2)); m.add("black", box(0, -L / 2 - 10, 400, 2200, 90, 160, 20, 3)); m.add("yellow", box(0, -L / 2 - 8, 640, 520, 10, 110, 3)); m.add("tint", box(0, -L / 2 - 4, 1500, 1300, 12, 600, 40))


# ---- two wheels, and garden machines
def tyre_(m, x, y, dia, w, rim, mat="alu", spokes=0, hub=70, disc_=0):
    R = dia / 2; m.add("rubber", lathe(0, 0, 0, [(rim / 2, -w * .3), (R - w * .35, -w / 2), (R - w * .06, -w * .25), (R, 0), (R - w * .06, w * .25), (R - w * .35, w / 2), (rim / 2, w * .3)], 48, 50).turn("y", 90).move(x, y, R)); m.add(mat, lathe(0, 0, 0, [(rim / 2 + 4, -w * .3), (rim / 2 + 4, w * .3), (rim / 2 - 14, w * .2), (rim / 2 - 14, -w * .2), (rim / 2 + 4, -w * .3)], 48).turn("y", 90).move(x, y, R), cyl(x, y, R - hub / 2, hub, w * .9, "x", 3))
    for k in range(abs(spokes)):
        a = 2 * math.pi * k / abs(spokes)
        if spokes > 0: m.add("steel", spar((x + (k % 2 * 2 - 1) * w * .3, y + math.cos(a + .25) * hub * .45, R + math.sin(a + .25) * hub * .45), (x, y + math.cos(a) * rim * .49, R + math.sin(a) * rim * .49), 2.6, seg=4).no_ink())
        else: m.add(mat, spar((x, y + math.cos(a) * hub * .3, R + math.sin(a) * hub * .3), (x, y + math.cos(a + .12) * rim * .48, R + math.sin(a + .12) * rim * .48), w * .32, w * .2, 6))
    if disc_: m.add("steel", cut(cyl(x + w * .5 + 12, y, R - disc_ / 2, disc_, 5, "x", 0, 40), cyl(x + w * .5 + 12, y, R - disc_ * .32, disc_ * .64, 20, "x", 0, 32)))


@model("bicycle")
def bike(m):
    fy, ry, R = 540, -540, 335; tyre_(m, 0, fy, 670, 40, 590, "black", 28, 40, 160); tyre_(m, 0, ry, 670, 40, 590, "black", 28, 56, 160); bb, st, ht, hb = (0, -110, 275), (0, -270, 800), (0, 345, 850), (0, 385, 720); m.add("blue", spar(bb, st, 34, 32), spar(bb, hb, 46, 44), spar((0, -255, 760), ht, 38, 36), spar(hb, ht, 48), *[spar((i * 22, -140, 280), (i * 62, ry, R), 20, 16) for i in (-1, 1)], *[spar((i * 16, -258, 740), (i * 62, ry, R), 18, 14) for i in (-1, 1)])
    m.add("black", *[tube([(i * 50, 395, 690), (i * 50, 430, 600), (i * 50, fy, R)], 30, 60) for i in (-1, 1)], box(0, 400, 680, 130, 50, 40, 12, 3), tube([(-310, 300, 1050), (-180, 310, 1040), (-60, 370, 990), (60, 370, 990), (180, 310, 1040), (310, 300, 1050)], 26, 40), spar(ht, (0, 365, 990), 30), spar(st, (0, -290, 950), 28), *[cyl(i * 255, 301, 1030, 36, 110, "x", 6) for i in (-1, 1)]); m.add("black", loft([[(math.cos(a) * w, -290 + y + math.sin(a) * 12, 985 + math.sin(a) * 18) for a in np.linspace(0, 6.283, 12, endpoint=False)] for y, w in ((-130, 50), (-100, 76), (-40, 62), (40, 24), (130, 16), (150, 8))], smooth=70))
    m.add("steel", hoop(52, bb[1], bb[2], 170, 8, "x", 36, 6, 6), hoop(52, ry, R, 110, 8, "x", 28, 6, 20), cyl(0, bb[1], bb[2] - 22, 44, 130, "x")); m.add("black", *[spar((52, bb[1] + 6, bb[2] + s * 84), (52, ry, R + s * 54), 8, seg=6) for s in (-1, 1)], spar((62, bb[1], bb[2]), (76, bb[1] + 150, bb[2] - 70), 24, 18), spar((-62, bb[1], bb[2]), (-76, bb[1] - 150, bb[2] + 70), 24, 18), box(120, bb[1] + 150, bb[2] - 82, 90, 90, 20, 4), box(-120, bb[1] - 150, bb[2] + 58, 90, 90, 20, 4))


@model("motorbike")
def moto(m):
    fy, ry, R = 730, -730, 320; tyre_(m, 0, fy, 640, 120, 440, "black", -5, 90, 300); tyre_(m, 0, ry, 640, 180, 440, "black", -5, 110, 240); m.colours = {"paint": 0xa82019}
    m.add("brass", *[spar((i * 105, fy, R), (i * 105, 520, 900), 52, 50) for i in (-1, 1)]); m.add("black", *[box(0, y, z, 270, 70, 34, 8, 2).turn("x", 18, (0, y, z)) for y, z in ((590, 700), (528, 900))], box(0, fy, 655, 130, 420, 14, 7).turn("x", 0)); m.add("black", tube([(-380, 330, 1010), (-200, 440, 1020), (-110, 500, 960), (110, 500, 960), (200, 440, 1020), (380, 330, 1010)], 28, 40), *[cyl(i * 320, 360, 995, 40, 130, "x", 6) for i in (-1, 1)], *[cushion(i * 360, 440, 1060, 130, 24, 80, 20, .05, 5) for i in (-1, 1)], *[spar((i * 300, 385, 1010), (i * 350, 440, 1090), 12) for i in (-1, 1)])
    m.add("black", cyl(0, 600, 800, 200, 120, "y", 20)); m.add("headlight", cyl(0, 664, 812, 176, 12, "y", 5)); m.add("paint", loft([[(math.cos(a) * w, y + 0, z + math.sin(a) * h) for a in np.linspace(0, 6.283, 16, endpoint=False)] for y, w, z, h in ((-90, 90, 800, 60), (0, 130, 830, 100), (180, 160, 850, 120), (330, 140, 850, 100), (440, 80, 840, 60))], smooth=70), loft([[(math.cos(a) * w, y, z + math.sin(a) * h) for a in np.linspace(0, 6.283, 12, endpoint=False)] for y, w, z, h in ((-1000, 30, 900, 20), (-880, 80, 860, 44), (-600, 110, 810, 50))], smooth=70)); m.add("black_leather", cushion(0, -290, 800, 260, 640, 90, 40, .1, 9)); m.add("tail", box(0, -1008, 878, 110, 24, 50, 10, 2)); m.add("steel", cyl(0, 130, 965, 70, 10, r=3))
    m.add("iron", box(0, 20, 270, 300, 420, 230, 40, 4), cyl(0, 0, 320, 210, 380, "x", 20), *[box(0, 150 + k * 4, 480 + 20 * k, 330, 210, 9, 4).turn("x", -14, (0, 150, 480)) for k in range(10)], box(0, 190, 660, 340, 200, 70, 16, 3)); m.add("powder", *[tube([(i * 150, 480, 850), (i * 160, 300, 640), (i * 160, -260, 560), (i * 150, -330, 400)], 44, 90) for i in (-1, 1)], *[spar((i * 125, -300, 400), (i * 125, ry, R), 60, 46) for i in (-1, 1)], spar((0, 470, 880), (0, 500, 800), 80)); m.add("red", tube([(0, -330, 440), (0, -400, 720)], 70)); m.add("steel", *[tube([(x, 260, 600), (x, 350, 520), (x, 320, 330), (x * .5 + 40, 100, 240), (110, -200, 260)], 40, 60) for x in (-100, -34, 34, 100)], spar((170, -200, 280), (205, -780, 420), 90, 120)); m.add("dark", spar((-170, -330, 360), (-170, ry, R), 14, 14), box(-130, -60, 130, 24, 24, 200, 4).turn("y", 24, (-130, -60, 330)))


def knobbly(m, x, y, dia, w, rim, i, mat="steel"):
    for a, s in wheel(dia, rim, w, "holes", mat): m.add(a, (s if i > 0 else s.mirror("x")).move(x, y, dia / 2))
    m.add("rubber", *[box(x + q * w * .28, y, dia / 2, w * .34, 46, 24, 4).move(0, 0, dia / 2 - 14).turn("x", a, (x, y, dia / 2)).no_ink() for a in np.arange(0, 360, 24) for q in (-1, 1)])


@model("quad")
def quad(m):
    m.colours = {"paint": 0xa82019}
    for y in (620, -620): [knobbly(m, i * 440, y, 580, 240, 280, i, "iron") for i in (-1, 1)]; m.add("powder", *[spar((i * 120, y + s * 120, 330), (i * 340, y, 290), 34) for i in (-1, 1) for s in (-1, 1)])
    m.add("iron", box(0, 0, 250, 360, 760, 330, 40, 3)); m.add("powder", *[tube([(i * 180, 800, 420), (i * 190, 300, 300), (i * 190, -300, 300), (i * 180, -800, 520)], 44, 90) for i in (-1, 1)])
    def fender(y, s): return thicken(grid(10, 8, lambda u, v: ((u - .5) * 1120, y + s * (-330 + 680 * v), 690 + 60 * math.sin(v * 3.1) - 190 * abs(2 * u - 1) ** 5 - (90 * v ** 3)), 60), 16)
    m.add("paint", fender(620, 1), fender(-620, -1), cushion(0, 330, 690, 330, 460, 190, 80, .1, 9)); m.add("black_leather", cushion(0, -230, 760, 330, 800, 130, 60, .1, 9)); m.add("black", tube([(-400, 260, 1070), (-180, 330, 1060), (-90, 380, 990), (90, 380, 990), (180, 330, 1060), (400, 260, 1070)], 28, 50), spar((0, 470, 640), (0, 375, 1000), 50), *[cyl(i * 340, 290, 1052, 42, 130, "x", 6) for i in (-1, 1)], box(0, 400, 1030, 160, 110, 120, 30, 3), *[box(i * 300, 0, 300, 230, 620, 30, 10) for i in (-1, 1)])
    for y0, y1 in ((560, 960), (-960, -560)): m.add("black", *[tube([(-330, y, 800), (330, y, 800)], 24) for y in np.linspace(y0, y1, 4)], *[tube([(i * 330, y0, 800), (i * 330, y1, 800)], 24) for i in (-1, 1)], *[spar((i * 260, (y0 + y1) / 2, 720), (i * 300, (y0 + y1) / 2, 800), 20) for i in (-1, 1)])
    m.add("headlight", *[cyl(i * 220, 870, 600, 120, 40, "y", 10) for i in (-1, 1)]); m.add("tail", box(0, -960, 660, 120, 30, 50, 8)); m.add("black", tube([(-380, 940, 480), (-380, 985, 620), (380, 985, 620), (380, 940, 480)], 36, 60), box(0, -970, 500, 120, 50, 60, 8))


@model("trailer")
def trail(m):
    m.add("steel", box(0, -300, 470, 1260, 2400, 24, 2), *[box(i * 622, -300, 490, 16, 2400, 390, 2) for i in (-1, 1)], *[box(i * 634, y, 490, 20, 44, 390, 2) for i in (-1, 1) for y in rows(6, 2380, -300)], *[tube([(i * 622, -1490, 886), (i * 622, 890, 886)], 28) for i in (-1, 1)], box(0, 892, 490, 1230, 16, 390, 2), tube([(-622, 892, 886), (622, 892, 886)], 28)); m.add("ply", box(0, -300, 494, 1226, 2380, 14, 0))
    with m.hinge("tailgate", (0, -1492, 492), (1, 0, 0), 88): m.add("steel", box(0, -1492, 494, 1226, 16, 380, 2), *[box(x, -1502, 494, 44, 14, 380, 2) for x in (-400, 0, 400)])
    m.add("iron", *[spar((i * 440, 900, 440), (0, 1360, 440), 70, 60, 4) for i in (-1, 1)], spar((0, 1000, 440), (0, 1420, 440), 70, 70, 4), *[box(i * 440, -300, 420, 60, 2380, 52, 3) for i in (-1, 1)], cyl(0, -400, 250, 60, 1260, "x")); m.add("steel", box(0, 1430, 430, 90, 140, 90, 20, 3), cyl(110, 1180, 200, 50, 480), cyl(110, 1180, 660, 24, 110)); m.add("black", tube([(0, 1380, 520), (0, 1470, 560)], 30)); m.add("rubber", cyl(110, 1180, 0, 200, 60, "x", 10))
    for i in (-1, 1): [m.add(a, (s if i > 0 else s.mirror("x")).move(i * 690, -400, 280)) for a, s in wheel(560, 330, 130, "steel", "light")]; m.add("black", thicken(grid(14, 1, lambda u, v: (i * (630 + 120 * v), -400 + math.cos(u * math.pi) * 330, 290 + math.sin(u * math.pi) * 320), 50), 8))
    m.both("tail", box(560, -1495, 420, 200, 30, 60, 8)); m.add("yellow", box(0, -1490, 350, 520, 10, 110, 3))


@model("ride-mower")
def mower(m):
    m.colours = {"paint": 0x2f6b34}; [knobbly(m, i * 400, -560, 520, 220, 230, i, "yellow") for i in (-1, 1)]; [[m.add(a, (s if i > 0 else s.mirror("x")).move(i * 360, 600, 190)) for a, s in wheel(380, 180, 150, "holes", "yellow")] for i in (-1, 1)]
    m.add("paint", bevel(prism("x", fillet([(150, 380), (880, 380), (880, 600), (800, 720), (150, 790)], 50), -250, 250), 50, 4, 50), loft([[(x, y, z) for x, y in rounded(w, d, 90, 5, 0, -560)] for w, d, z in ((1000, 680, 540), (1000, 680, 600), (860, 600, 660), (800, 560, 670))], smooth=50)); m.add("dark", box(0, -100, 330, 700, 760, 60, 20), *[box(0, 884, 430 + 30 * k, 340, 8, 12, 2) for k in range(5)], box(0, 190, 720, 420, 130, 110, 30, 3)); m.add("headlight", *[box(i * 160, 850, 620, 110, 30, 50, 10) for i in (-1, 1)]); m.add("black", hoop(0, 0, 0, 360, 28, seg=32, n=8).turn("x", 24).move(0, 60, 985), spar((0, 160, 800), (0, 64, 980), 50), cyl(0, 64, 960, 90, 40)); m.add("yellow", cushion(0, -480, 690, 460, 440, 120, 50, .1, 7), cushion(0, -700, 760, 450, 110, 340, 50, .1, 7).turn("x", 10, (0, -700, 760))); m.add("paint", slab(0, 20, 110, 1040, 720, 150, 240, 24)); m.add("black", *[cyl(i * 300, 20, 250, 180, 30, r=6) for i in (-1, 1)], box(480, 0, 110, 150, 420, 110, 20), *[cyl(i * 450, 390, 60, 110, 50, "x", 6) for i in (-1, 1)])


@model("wheelbarrow")
def barrow(m):
    a, b = rounded(360, 480, 70, 5, 0, 120), rounded(660, 850, 110, 5, 0, 50); mid_ = [((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) for p, q in zip(a, b)]; ins = lambda P, k, cy: [(x * k, cy + (y - cy) * k) for x, y in P]; m.add("green", loft([[(x, y, 310) for x, y in a], [(x, y, 595) for x, y in b], [(x, y, 595) for x, y in ins(b, .975, 50)], [(x, y, 318) for x, y in ins(a, .97, 120)]], smooth=50), tube([(x, y, 592) for x, y in b + b[:1]], 16)); tyre_(m, 0, 535, 370, 90, 190, "yellow", -6, 50)
    m.add("steel", *[tube([(i * 60, 720, 210), (i * 70, 470, 200), (i * 170, 200, 290), (i * 250, -250, 300), (i * 270, -560, 380), (i * 270, -720, 385)], 34, 80) for i in (-1, 1)], tube([(-60, 720, 210), (60, 720, 210)], 34), *[tube([(i * 235, -60, 300), (i * 240, -140, 14), (i * 240, -300, 14), (i * 250, -330, 320)], 30, 50) for i in (-1, 1)], tube([(-240, -220, 120), (240, -220, 120)], 22), cyl(0, 535, 176, 18, 160, "x")); m.add("black", *[tube([(i * 270, -600, 382), (i * 270, -725, 385)], 44) for i in (-1, 1)])
