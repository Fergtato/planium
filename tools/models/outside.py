"""Garden, fences, sheds and trees; railings and saunas."""
from parts import *
from energy import cable_loop


def tree(m, seed, trunk, crown, lumps, leaf, n, mat="leaves", solid="leaf", spread=.3):
    """trunk: (width, height of the first branches). crown: the height it starts."""
    rng = np.random.default_rng(seed); W, H = m.w, m.h; tw, th = trunk; L = []
    for k in range(lumps):
        t = (k + .5) / lumps; z = crown + (H - crown) * (.16 + .7 * t); r = W / 2 * math.sin(math.pi * (.22 + .68 * t)) * .62; a = k * 2.4 + rng.uniform(-.3, .3); s = W * rng.uniform(.4, .5) * (1.05 - .3 * t); L.append(((math.cos(a) * r, math.sin(a) * r, z), (s, s, s * .82)))
    L.append(((0, 0, H - W * .2), (W * .44, W * .44, W * .38))); L.append(((0, 0, crown + (H - crown) * .45), (W * .62, W * .62, (H - crown) * .6)))
    path = smooth_path([(0, 0, 0), (tw * .3, tw * .1, th * .6), (0, 0, th), (-tw * .2, 0, H * .7)], 400, 4); m.add("bark", loft([[(p[0] + math.cos(a) * r * (1 + .08 * math.sin(a * 5)), p[1] + math.sin(a) * r, p[2]) for a in np.linspace(0, 6.283, 10, endpoint=False)] for p, r in zip(path, np.linspace(tw / 2, tw * .2, len(path)))], smooth=70), *[spar((0, 0, th * rng.uniform(.75, 1.15)), c, tw * .45, tw * .12, 7) for c, _ in L[:lumps]])
    m.add(solid, *[clump(rng, c, tuple(q * .9 for q in s), seg=12) for c, s in L]); m.add(mat, scatter(rng, L, n, leaf))


@model("tree-small")
def ts(m): tree(m, 3, (110, 1100), 1000, 6, 110, 3400, "leaves")


@model("tree-medium")
def tm(m): tree(m, 5, (220, 2000), 1700, 8, 170, 4400)


@model("tree-large")
def tl(m): tree(m, 8, (420, 3000), 2500, 11, 260, 6000)


@model("tree-conifer")
def conifer(m):
    rng = np.random.default_rng(4); m.add("bark", spar((0, 0, 0), (0, 0, 4700), 170, 20, 10)); n = 13; v, f = [], []
    for k in range(n):
        t = k / (n - 1); z0 = 380 + 4050 * t; R = 1080 * (1 - t) ** .9 + 90; h = 760 * (1 - .45 * t); seg = 22; a = np.linspace(0, 2 * math.pi, seg, endpoint=False) + k; r = R * (1 + .14 * np.cos(a * 9 + k) + rng.uniform(-.07, .07, seg)); m.add("pine_leaf", loft([[(math.cos(q) * x, math.sin(q) * x, z0 + rng.uniform(-30, 30)) for q, x in zip(a, r)], [(math.cos(q) * x * .5, math.sin(q) * x * .5, z0 + h * .55) for q, x in zip(a, r)], [(math.cos(q) * 12, math.sin(q) * 12, z0 + h) for q in a]], smooth=80))
        c = max(40, int(330 * (1 - t) + 50)); q = rng.uniform(0, 6.283, c); u = rng.uniform(.35, 1.04, c); px = np.c_[np.cos(q) * R * u, np.sin(q) * R * u, z0 + h * (1 - u) * .95 + 10]; out = np.c_[np.cos(q), np.sin(q), np.full(c, -.45)] * rng.uniform(90, 190, (c, 1)); sd = np.c_[-np.sin(q), np.cos(q), np.zeros(c)] * 36; i = len(v) * 4; v.append(np.stack([px - out * .3, px + sd + out * .3, px + out, px - sd + out * .3], 1)); 
    V = np.concatenate([x.reshape(-1, 3) for x in v]); N = len(V) // 4; f = [[4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3] for i in range(N)]; m.add("needles", Solid(np.r_[V, V], f + [[k + 4 * N for k in q[::-1]] for q in f], ink=False))


@model("bush")
def bush(m): rng = np.random.default_rng(3); L = [((0, 0, 400), (880, 880, 740)), ((-210, 130, 560), (520, 520, 560)), ((230, -120, 540), (500, 520, 560)), ((60, 260, 420), (460, 420, 480))]; m.add("leaf", *[clump(rng, c, s, .1) for c, s in L]); m.add("leaves", scatter(rng, L, 4200, 74)); m.add("bark", spar((0, 0, 0), (0, 0, 200), 50))


@model("hedge")
def hedge(m):
    rng = np.random.default_rng(3); s = cushion(0, 0, 0, 1960, 560, 1470, 110, .02, 16); s.v += np.random.default_rng(1).normal(0, 7, s.v.shape); s.v[:, 2] = np.maximum(s.v[:, 2], 0); m.add("leaf", s); n = 5200; face = rng.choice(5, n, p=[.38, .38, .1, .07, .07]); u, v = rng.uniform(-1, 1, n), rng.uniform(0, 1, n); P = np.where(face[:, None] == 0, np.c_[u * 975, np.full(n, 285), 20 + v * 1450], np.where(face[:, None] == 1, np.c_[u * 975, np.full(n, -285), 20 + v * 1450], np.where(face[:, None] == 2, np.c_[u * 975, (v * 2 - 1) * 280, np.full(n, 1475)], np.where(face[:, None] == 3, np.c_[np.full(n, 978), u * 280, 20 + v * 1450], np.c_[np.full(n, -978), u * 280, 20 + v * 1450]))))
    a = rng.normal(size=(n, 3)); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(a, rng.normal(size=(n, 3))); b /= np.linalg.norm(b, axis=1, keepdims=True); a, b = a * 30, b * 17; V = np.stack([P - a, P + b, P + a, P - b], 1).reshape(-1, 3); V[:, 2] = np.maximum(V[:, 2], 0); f = [[4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3] for i in range(n)]; m.add("leaves", Solid(np.r_[V, V], f + [[k + 4 * n for k in q[::-1]] for q in f], ink=False)); m.keep = [150, 100, 150]


@model("planter")
def planter(m):
    w, d = 1800, 800; m.add("cedar", *[box(0, j * (d / 2 - 14), z, w, 28, 108, 3) for j in (-1, 1) for z in (0, 110, 220, 330)], *[box(i * (w / 2 - 14), 0, z, 28, d - 56, 108, 3) for i in (-1, 1) for z in (0, 110, 220, 330)], *[box(0, j * (d / 2 - 35), 438, w, 70, 22, 4) for j in (-1, 1)], *[box(i * (w / 2 - 35), 0, 438, 70, d - 140, 22, 4) for i in (-1, 1)]); m.add("soil", box(0, 0, 200, w - 60, d - 60, 190, 0)); rng = np.random.default_rng(2)
    for x in rows(7, 1560):
        for y in (-170, 170):
            k = int(rng.integers(3))
            if k == 0: m.add("leaf", *[frond((x, y, 385), a * 2.4 + x, rng.uniform(120, 190), 70, rng.uniform(.5, 1.2), .5, 4) for a in range(9)])
            elif k == 1: L = [((x, y, 480), (230, 230, 200))]; m.add("leaf", clump(rng, L[0][0], (200, 200, 180), .1, 10)); m.add("leaves", scatter(rng, L, 130, 44)); m.add("petal", *[ball(x + rng.uniform(-80, 80), y + rng.uniform(-80, 80), 540, 34) for _ in range(5)])
            else: m.add("leaf", *[frond((x, y, 385), a * 2.4, rng.uniform(200, 310), 20, rng.uniform(1, 1.5), .15, 4) for a in range(12)])


# ---- fences and gates
def post(x, h, mat="grey_wood", s=100): return [(mat, box(x, 0, 0, s, s, h - 20, 3)), (mat, loft([[(x + i * k, j * k, z) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k, z in ((s / 2, h - 20), (s / 2 + 0, h - 18), (s * .1, h))]))]


@model("fence-panel", "fence-low")
def fence(m):
    h = m.h; [put(m, post(i * 900, h)) for i in (-1, 1)]; n = 13
    m.add("cedar", *[box(x, (k % 2 * 2 - 1) * 8, 50, 1700 / n + 14, 12, h - 110, 1) for k, x in enumerate(rows(n, 1700))], *[box(0, -24, z, 1700, 22, 50, 2) for z in ((200, h / 2, h - 260) if h > 1200 else (200, h - 260))], box(0, 0, h - 62, 1700, 50, 22, 3)); m.add("concrete", box(0, 0, 0, 1700, 40, 52, 2)); m.keep = [60, 50, 250]


@model("fence-picket", "gate-picket")
def picket(m):
    w, h = m.w, m.h; gate = m.id[0] == "g"; [put(m, post(i * (w / 2 - 50), h, "white")) for i in (-1, 1)]; W = w - 200 if not gate else w - 220; n = int(W / 105); top = h - 80
    parts = [prism("y", [(x - 35, 60), (x + 35, 60), (x + 35, top - 45), (x, top), (x - 35, top - 45)], 4, 24, 2) for x in rows(n, W)] + [box(0, -10, z, W + (100 if not gate else 0), 28, 70, 2) for z in (200, top - 260)]
    if not gate: m.add("white", *parts); m.keep = [110, 50, 250]
    else:
        parts.append(spar((-W / 2 + 40, -10, 250), (W / 2 - 40, -10, top - 240), 60, 60, 4).scale(1, .45, 1, (0, -10, 0)))
        with m.hinge("gate", (-W / 2 - 4, 0, 0), (0, 0, 1), 95): m.add("white", *parts); m.add("iron", box(W / 2 - 50, 28, top - 220, 90, 10, 22, 3))


@model("fence-slat")
def slat(m): [m.add("powder", box(i * 875, 0, 0, 50, 60, m.h, 3)) for i in (-1, 1)]; n = 17; m.add("cedar", *[box(0, 10, 50 + k * 102.5, 1700, 22, 84, 3) for k in range(n)]); m.add("powder", *[box(x, -12, 40, 30, 20, m.h - 60, 1) for x in (-560, 0, 560)], box(0, 48, 0, 1, 4, 1, 0).no_ink()); m.keep = [60, 50, 120]


@model("fence-chain")
def chain(m):
    w, h = m.w, m.h; m.add("green", *[cyl(i * (w / 2 - 30), 0, 0, 60, h) for i in (-1, 1)], *[tube([(-w / 2 + 30, 0, z), (w / 2 - 30, 0, z)], 8) for z in (80, h / 2, h - 60)]); W, H = w - 90, h - 150; v, f = [], []
    for sgn in (-1, 1):
        for c in np.arange(-H, W, 75):
            a, b = max(0, c), min(W, c + H)
            if b - a < 10: continue
            p, q = (a, a - c), (b, b - c); pts = [(-W / 2 + (x if sgn > 0 else W - x), sgn * 2, 85 + z) for x, z in (p, q)]; i = len(v); nz = 3.2; v += [(pts[0][0], pts[0][1], pts[0][2] - nz), (pts[1][0], pts[1][1], pts[1][2] - nz), (pts[1][0], pts[1][1], pts[1][2] + nz), (pts[0][0], pts[0][1], pts[0][2] + nz)]; f += [[i, i + 1, i + 2, i + 3], [i + 3, i + 2, i + 1, i]]
    s = Solid(v, f); s.ink = Lines([[v[k], v[k + 1]] for k in range(0, len(v), 8)]); m.add("steel", s); m.add("concrete", *[box(i * (w / 2 - 50), 0, 0, 100, 100, 6, 0) for i in (-1, 1)]); m.keep = [60, 50, 100]


@model("fence-rail")
def rail(m): [put(m, post(i * 840, m.h, "pine", 100)) for i in (-1, 1)]; m.add("pine", *[box(0, 0, z, 1700, 40, 110, 6, 2) for z in (260, 600, 940)], box(0, 0, 0, 90, 60, m.h - 120, 3)); m.keep = [130, 50, 150]


@model("fence-metal")
def estate(m): h = m.h; m.add("powder", *[box(i * 975, 0, 0, 50, 60, h - 30, 3) for i in (-1, 1)], *[ball(i * 975, 0, h - 36, 62, 62, 36) for i in (-1, 1)], *[box(0, 0, z, 1900, 30, 40, 2) for z in (110, h - 180)], *[cyl(x, 0, 110, 16, h - 200, r=0) for x in rows(17, 1900)], *[loft([[(x + math.cos(a) * r, math.sin(a) * r, z) for a in np.linspace(0, 6.283, 8, endpoint=False)] for r, z in ((8, h - 92), (18, h - 70), (2, h - 10))]) for x in rows(17, 1900)]); m.add("concrete", *[box(i * 975, 0, 0, 50, 100, 6, 0) for i in (-1, 1)]); m.keep = [60, 50, 200]


@model("gate-single")
def gate1(m):
    [put(m, post(i * 510, 1800, s=80)) for i in (-1, 1)]; n = 8
    with m.hinge("gate", (-462, 0, 0), (0, 0, 1), 95): m.add("cedar", *[box(x, 8, 50, 912 / n - 3, 20, 1680, 2) for x in rows(n, 916)], *[box(0, -14, z, 900, 24, 90, 3) for z in (220, 860, 1450)], *[spar((-400, -14, a), (400, -14, b), 80, 80, 4).scale(1, .3, 1, (0, -14, 0)) for a, b in ((320, 860), (960, 1450))]); m.add("iron", *[box(-330, 20, z, 240, 6, 34, 1) for z in (250, 1480)], box(410, 24, 950, 30, 12, 130, 3), hoop(410, 34, 960, 70, 10, "y"))


@model("gate-drive")
def gate2(m):
    for i in (-1, 1):
        m.add("brick", box(i * 1710, 0, 0, 180, 150, 1620, 0)); m.add("stone", box(i * 1710, 0, 1620, 180, 150, 60, 5, 2), loft([[(i * 1710 + a * k, b * k * .83, z) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k, z in ((88, 1680), (10, 1700))]))
        with m.hinge("left gate" if i < 0 else "right gate", (i * 1615, 0, 0), (0, 0, 1), -i * -88): m.add("powder", *[box(i * (1615 - 800), 0, z, 1590, 44, 60, 2) for z in (80, 420, 1400)], *[box(i * x, 0, 80, 50, 44, 1420, 2) for x in (1590, 28)], *[cyl(i * (28 + x), 0, 130, 18, 1290, r=0) for x in np.linspace(110, 1470, 13)], *[loft([[(i * (28 + x) + math.cos(a) * r, math.sin(a) * r, z) for a in np.linspace(0, 6.283, 8, endpoint=False)] for r, z in ((9, 1460), (20, 1485), (2, 1560))]) for x in np.linspace(110, 1470, 13)])


# ---- buildings
def boards(m, mat, x, y, z, w, h, axis="x", n=None, t=20, out=1, top=None):
    """Shiplap: level boards on a wall facing out along y (axis x) or x (axis y)."""
    n = n or int(h / 125); s = h / n
    for k in range(n):
        pr = [(0, z + s * k), (out * t, z + s * k), (out * t * .5, z + s * (k + 1)), (0, z + s * (k + 1))]
        if axis == "x": m.add(mat, prism("x", [(y + a, b) for a, b in pr], x - w / 2, x + w / 2))
        else: m.add(mat, prism("y", [(x + a, b) for a, b in pr], y - w / 2, y + w / 2))


def gable(m, mat, y, w, z, h, t=24): m.add(mat, prism("y", [(-w / 2, z), (w / 2, z), (0, z + h)], y - t / 2, y + t / 2, 1))


def pitched(m, mat, w, d, z, h, t=26, over=0):
    """Two slopes meeting along y."""
    for i in (-1, 1): m.add(mat, prism("y", [(0, z + h), (0, z + h - t * 1.1), (i * w / 2, z - t * .1), (i * w / 2, z + t)], -d / 2, d / 2))
    m.add(mat, box(0, 0, z + h - 12, 120, d + 2, 14, 3))


@model("shed-small", "shed-large")
def shed(m):
    w, d, h = m.w, m.d, m.h; W, D = w - 90, d - 130; e = h - w * .24 - 60; big = m.id == "shed-large"; m.add("pine", box(0, 0, 0, W, D, 70, 2)); m.add("cedar", box(0, 0, 70, W - 44, D - 44, 20, 0)); [boards(m, "cedar", i * (W / 2 - 20), 0, 70, D - 40, e - 70, "y", out=i) for i in (-1, 1)]; boards(m, "cedar", 0, -D / 2 + 20, 70, W - 40, e - 70, out=-1); dw = 1500 if big else 800
    for i in (-1, 1): boards(m, "cedar", i * (W / 2 + dw / 2) / 2, D / 2 - 20, 70, W / 2 - dw / 2 - 30, e - 70, out=1)
    [gable(m, "cedar", j * (D / 2 - 14), W, e, h - e - 50) for j in (-1, 1)]; m.add("cedar", box(0, D / 2 - 10, e - 90, dw + 20, 24, 90, 1)); m.add("pine", *[box(i * (W / 2 - 12), j * (D / 2 - 12), 70, 60, 60, e - 70, 3) for i, j in corners(2, 2)]); pitched(m, "roof", w, d, e - 20, h - e + 20 - 2)
    for i, n in ((-1, "left door"), (1, "right door")) if big else ((-1, "door"),):
        lw = dw / 2 if big else dw; cx = i * dw / 4 if big else 0
        with m.hinge(n, (i * dw / 2, D / 2 - 4, 0), (0, 0, 1), -i * 105): m.add("cedar", *[box(cx + x, D / 2 - 4, 84, lw / 6 - 3, 22, e - 180, 2) for x in rows(6, lw - 8)], *[box(cx, D / 2 + 14, z, lw - 30, 18, 90, 2) for z in (190, e - 260)]); m.add("iron", *[box(cx + i * lw * .2, D / 2 + 26, z + 28, lw * .5, 5, 34, 1) for z in (190, e - 260)], box(cx - i * (lw / 2 - 50), D / 2 + 20, e * .5, 24, 20, 120, 4))
    for y in ((-D * .18, D * .2) if big else (0,)): m.add("white", *[cut(box(i * (W / 2 + 4), y, e - 720, 40, 640, 520, 3), box(i * (W / 2 + 4), y, e - 670, 90, 540, 420, 0)) for i in ((1,) if not big else (1,))]); m.add("glass", box(W / 2 + 2, y, e - 674, 6, 548, 428, 0))


@model("greenhouse")
def green(m):
    w, d, h = m.w, m.d, m.h; e = 1420; F = []; t = 34; m.add("brick", *[box(0, j * (d / 2 - 50), 0, w, 100, 120, 1) for j in (-1, 1)], *[box(i * (w / 2 - 50), 0, 0, 100, d - 200, 120, 1) for i in (-1, 1)]); W, D = w - 60, d - 60; al = "powder"
    for y in np.linspace(-D / 2, D / 2, 5): m.add(al, *[box(i * W / 2, y, 120, t, t, e - 120, 2) for i in (-1, 1)], *[spar((i * W / 2, y, e), (0, y, h - 30), t, t, 4) for i in (-1, 1)])
    m.add(al, *[box(i * W / 2, 0, z, t, D, t, 2) for i in (-1, 1) for z in (120, e - t)], box(0, 0, h - 50, t, D, 44, 3), box(0, -D / 2, 120, W, t, t, 2), *[box(x, j * D / 2, 120, t, t, e - 120 + (h - e) * (1 - abs(x) / (W / 2)) - 30, 2) for x in (-360, 360) for j in (-1, 1)], *[box(i * (W / 4 + 180), D / 2, e - t, W / 2 - 360, t, t, 2) for i in (-1, 1)], box(0, D / 2, 1900, 720, t, t, 2), *[box(i * 660, 0, 760, 460, D - 200, 24, 3) for i in (-1, 1)], *[box(i * 860, y, 120, 30, 30, 640, 2) for i in (-1, 1) for y in (-700, 0, 700)])
    m.add("glass", *[box(i * W / 2, 0, 130, 4, D, e - 140, 0) for i in (-1, 1)], *[prism("y", [(0, h - 30), (0, h - 34), (i * W / 2, e - 4), (i * W / 2, e)], -D / 2, D / 2) for i in (-1, 1)], prism("y", [(-W / 2, 130), (W / 2, 130), (W / 2, e), (0, h - 36), (-W / 2, e)], -D / 2 - 2, -D / 2 + 2), *[prism("y", [(i * 360, 130), (i * W / 2, 130), (i * W / 2, e), (i * 360, e + (h - e) * .6)], D / 2 - 2, D / 2 + 2) for i in (-1, 1)])
    with m.slide("door", (1, 0, 0), 690): m.add(al, cut(box(0, D / 2 + 26, 130, 720, 26, 1760, 2), *[box(0, D / 2 + 26, z, 650, 60, hh, 0) for z, hh in ((170, 780), (990, 860))])); m.add("glass", box(0, D / 2 + 26, 160, 660, 4, 1700, 0))
    rng = np.random.default_rng(2)
    for i in (-1, 1):
        for y in rows(6, D - 420): m.add("clay", lathe(i * 660, y, 784, [(0, 0), (50, 0), (74, 130), (64, 130), (60, 110), (0, 108)], 20)); m.add("leaf", *[frond((i * 660, y, 890), a * 2.4 + y, rng.uniform(140, 260), 54, rng.uniform(.7, 1.3), .4, 4) for a in range(8)])


@model("container")
def container(m):
    """Corrugated steel, doors at the front."""
    w, d, h = m.w, m.d, m.h; m.colours = {"paint": 0x7e3526}
    def wave(a, b, n, dep):
        o = []; s = (b - a) / n
        for k in range(n): x = a + s * k; o += [(x, 0), (x + s * .3, 0), (x + s * .45, dep), (x + s * .8, dep), (x + s * .95, 0)]
        return o + [(b, 0)]
    for i in (-1, 1): p = wave(-d / 2 + 120, d / 2 - 120, 20, -36); m.add("paint", prism("z", [(i * (w / 2 - 10 + y), x) for x, y in p] + [(i * (w / 2 - 52), x) for x, y in p[::-1]], 150, h - 110))
    p = wave(-w / 2 + 120, w / 2 - 120, 8, -36); m.add("paint", prism("z", [(x, -(d / 2 - 10 + y)) for x, y in p] + [(x, -(d / 2 - 52)) for x, y in p[::-1]], 150, h - 110)); m.add("paint", *[box(i * (w / 2 - 65), j * (d / 2 - 65), 100, 130, 130, h - 200, 5) for i, j in corners(2, 2)], *[box(i * (w / 2 - 40), 0, z, 80, d - 240, t, 4) for i in (-1, 1) for z, t in ((20, 140), (h - 130, 110))], *[box(0, j * (d / 2 - 40), z, w - 240, 80, t, 4) for j in (-1, 1) for z, t in ((20, 140), (h - 130, 110))], box(0, 0, h - 50, w - 130, d - 130, 30, 0), *[box(0, y, h - 24, w - 300, 70, 8, 2) for y in rows(20, d - 400)]); m.add("iron", *[box(i * (w / 2 - 82), j * (d / 2 - 90), z, 164, 180, 118, 6) for i, j in corners(2, 2) for z in (0, h - 118)]); m.add("ply", box(0, 0, 150, w - 160, d - 160, 24, 0))
    for i, n in ((-1, "left door"), (1, "right door")):
        with m.hinge(n, (i * (w / 2 - 130), d / 2 - 20, 0), (0, 0, 1), -i * 120): cx = i * (w / 4 - 66); m.add("paint", box(cx, d / 2 - 40, 165, w / 2 - 136, 40, h - 300, 4), *[box(cx, d / 2 - 18, z, w / 2 - 260, 14, 230, 6) for z in np.linspace(300, h - 620, 5)]); m.add("steel", *[cyl(cx + q, d / 2 - 2 - 12, 140, 34, h - 260, r=2) for q in (-200, 200)], *[box(cx + q + 70, d / 2 - 8, 1050, 190, 14, 34, 3) for q in (-200, 200)])


@model("carport")
def carport(m):
    w, d, h = m.w, m.d, m.h; m.add("pine", *[box(i * 1450, y, 0, 120, 120, h - 260, 5) for i in (-1, 1) for y in (-2400, 0, 2400)], *[box(i * 1450, 0, h - 260, 90, d - 120, 160, 4) for i in (-1, 1)], *[box(0, y, h - 130, w - 60, 60, 110, 3) for y in rows(8, d - 100)], *[spar((i * 1450, y + s * 480, h - 250), (i * 1450, y, h - 760), 80, 80, 4) for i in (-1, 1) for y, ss in ((-2400, (1,)), (0, (-1, 1)), (2400, (-1,))) for s in ss]); m.add("frosted", box(0, 0, h - 16, w, d, 16, 0)); m.add("alu", *[box(x, 0, h - 4, 40, d, 4, 0) for x in rows(4, w)], *[box(i * (w / 2 - 20), 0, h - 60, 40, d, 54, 3) for i in (-1, 1)]); m.add("iron", *[box(i * 1450, y, 0, 150, 150, 14, 1) for i in (-1, 1) for y in (-2400, 0, 2400)]); m.keep = [300, 500, 500]


@model("log-store")
def logs(m):
    rng = np.random.default_rng(6); m.add("pine", *[box(i, j, 0, 70, 70, 1560 if j > 0 else 1400, 3) for i, j in corners(1700, 600)], box(0, 0, 90, 1700, 600, 30, 2), *[box(i * 850, 0, z, 20, 600, 90, 2) for i in (-1, 1) for z in range(200, 1400, 140)], *[box(0, -310, z, 1700, 18, 90, 2) for z in range(200, 1400, 140)]); m.add("roof", prism("x", [(-350, 1420), (350, 1560), (350, 1600), (-350, 1460)], -900, 900, 3)); z = 120
    for r in range(8):
        x = -800
        while x < 720 and z < 1290: q = rng.uniform(120, 190); m.add("bark", cyl(x + q / 2, rng.uniform(-15, 15), z, q, 480, "y", 3, 10)); m.add("pine", *[cyl(x + q / 2, j * 256 + 0, z + q * .05, q * .9, 2, "y", 0, 10).no_ink() for j in (1,)]); x += q
        z += 152


@model("garden-table")
def gtable(m):
    m.add("grey_wood", *[intersect_round(y, 1100, 700) for y in rows(9, 1080)], *[spar((math.cos(a) * 380, math.sin(a) * 380, 0), (math.cos(a) * 120, math.sin(a) * 120, 690), 60, 70, 4) for a in (.785, 2.356, 3.927, 5.498)], box(0, 0, 660, 900, 70, 40, 3), box(0, 0, 660, 70, 900, 40, 3))
    for t in (0, 90, 180, 270):
        g = [*[box(0, y, 420, 470, 82, 22, 4) for y in rows(5, 440)], *[box(x, 232, 470, 62, 20, 360, 4).turn("x", -8, (0, 232, 470)) for x in rows(6, 440)], box(0, 285, 800, 480, 26, 50, 6), *[box(i * 210, j * 190, 0, 46, 46, 420, 4) for i, j in corners(2, 2)], *[box(i * 228, 30, 620, 50, 440, 24, 5) for i in (-1, 1)], *[box(i * 228, -170, 420, 40, 40, 200, 3) for i in (-1, 1)]]; m.add("grey_wood", *[s.move(0, 640, 0).turn("z", t) for s in g])


def intersect_round(y, dia, z):
    k = math.sqrt(max(0, (dia / 2) ** 2 - (abs(y) + 30) ** 2)); return box(0, y, z, 2 * max(k, 200), 112, 36, 4)


@model("picnic-bench")
def picnic(m): m.add("pine", *[box(0, y, 712, 1800, 136, 38, 4) for y in rows(5, 715)], *[box(0, i * (620 + q), 432, 1800, 125, 38, 4) for i in (-1, 1) for q in (-65, 65)], *[box(x, 0, 392, 45, 1420, 95, 3) for x in (-620, 620)], *[spar((x + 40, i * 560, 0), (x + 40, i * 210, 712), 95, 95, 4).scale(.48, 1, 1, (x + 40, 0, 0)) for x in (-620, 620) for i in (-1, 1)], *[box(x, 0, 640, 45, 700, 72, 3) for x in (-620, 620)], *[spar((x * .9, 0, 420), (x * .3, 0, 690), 60, 60, 4) for x in (-620, 620)]); m.keep = [300, 300, 200]


@model("lounger")
def lounger(m): m.add("grey_wood", *[box(i * 325, 130, 240, 46, 1740, 70, 4) for i in (-1, 1)], *[box(i * 325, y, 0, 46, 60, 250, 4) for i in (-1, 1) for y in (-500, 860)], *[box(0, y, 300, 610, 62, 18, 3) for y in rows(16, 1290, 350)]); t = lambda s: s.turn("x", -38, (0, -290, 310)); m.add("grey_wood", *[t(box(0, -290 - y, 300, 610, 62, 18, 3)) for y in np.arange(40, 800, 82)], *[t(box(i * 290, -290 - 400, 282, 34, 800, 24, 2)) for i in (-1, 1)], *[spar((i * 290, -700, 250), (i * 290, -640, 560), 26) for i in (-1, 1)]); m.add("linen", cushion(0, 350, 318, 620, 1270, 75, 30, .05, 11), t(cushion(0, -290 - 400, 318, 620, 790, 75, 30, .05, 11)))


@model("bbq")
def bbq(m):
    m.add("powder", box(0, 0, 100, 700, 520, 660, 6)); m.add("steel", *[box(x, 262, 130, 330, 16, 600, 4) for x in (-170, 170)], *[box(i * 500, 0, 820, 300, 480, 30, 5) for i in (-1, 1)], box(0, 262, 780, 690, 40, 100, 6)); m.add("dark", tray(0, 0, 760, 700, 540, 110, 14, 16, 30, 4, n=3)); m.add("iron", *[tube([(x, -240, 862), (x, 240, 862)], 9) for x in rows(24, 640)]); m.add("steel", *[cyl(x, 290, 800, 54, 30, "y", 5) for x in rows(4, 560)], *[handle(x, 268, 620, 200, mat_out=24) for x in (-170, 170)]); m.add("rubber", *[cyl(i * 300, j * 200, 0, 100, 40, "x", 5) for i, j in corners(2, 2)])
    with m.hinge("lid", (0, -250, 872), (1, 0, 0), 80): m.add("powder", cut(cyl(0, 0, 600, 540, 700, "x", 8), box(0, 0, 400, 900, 800, 472, 0), cyl(0, 0, 616, 508, 660, "x", 0))); m.add("steel", tube([(-240, 250, 940), (-240, 300, 952), (240, 300, 952), (240, 250, 940)], 22, 16), cyl(0, 196, 1060, 70, 8, "y", 2).turn("x", 40, (0, 196, 1095)))


def flames(m, z, spots): m.add("fire", *[loft([[(x + math.cos(a) * r * k, y + math.sin(a) * r * k, z + h * t) for a in np.linspace(0, 6.283, 8, endpoint=False)] for t, k in ((0, .7), (.25, 1), (.6, .6), (1, .04))], smooth=80) for x, y, r, h in spots])


@model("fire-pit")
def firepit(m):
    m.add("iron", lathe(0, 0, 0, [(0, 110), (200, 120), (380, 220), (440, 330), (450, 338), (440, 344), (430, 334), (365, 232), (190, 134), (0, 126)], 56, 40), *[spar((math.cos(a) * 340, math.sin(a) * 340, 0), (math.cos(a) * 300, math.sin(a) * 300, 180), 36, 36, 4) for a in (.8, 2.9, 5)]); m.add("ash", cyl(0, 0, 130, 500, 50).no_ink())
    for a in (.2, 1.3, 2.3): m.add("bark", cyl(0, 0, 0, 80, 520, "x", 3).turn("z", math.degrees(a)).move(0, 0, 190 + 24 * a))
    flames(m, 260, [(0, 0, 60, 140), (-90, 40, 44, 100), (70, -60, 46, 110), (60, 80, 36, 90)])


@model("hot-tub")
def tub(m):
    w = 2100; m.add("cedar", *[box(x, j * (w / 2 - 20), 40, w / 18 - 4, 24, 780, 2) for x in rows(18, w - 60) for j in (-1, 1)], *[box(i * (w / 2 - 20), y, 40, 24, w / 18 - 4, 780, 2) for y in rows(18, w - 60) for i in (-1, 1)]); m.add("dark", box(0, 0, 0, w - 80, w - 80, 60, 0)); m.add("marble", tray(0, 0, 100, w - 90, w - 90, 720, 150, 240, 160, 110, 0, 10), cut(slab(0, 0, 800, w, w, 100, 260, 40, 10), slab(0, 0, 700, w - 380, w - 380, 300, 190, 0, 10))); m.add("water", slab(0, 0, 700, 1560, 1560, 20, 180, 0, 10)); m.add("marble", *[slab(x, y, 300, a, b, 250, 90, 20) for x, y, a, b in ((-560, 0, 380, 1000), (560, 0, 380, 1000), (0, -560, 1000, 380))]); m.add("chrome", *[cyl(math.cos(a) * 770, math.sin(a) * 770, 560, 50, 12).no_ink() for a in np.linspace(0, 6.283, 13)[:-1]], *[lathe(i * 700, j * 700, 898, [(0, 0), (60, 0), (64, 12), (0, 16)], 28) for i, j in corners(2, 2)][:2]); m.add("charcoal", *[cushion(x, -900, 890, 260, 130, 60, 26, .1) for x in (-420, 420)] if False else []); m.add("picture", box(0, 960, 899, 170, 90, 4, 2)); m.keep = [500, 500, 300]


@model("bin")
def bin_(m):
    m.add("green", loft([[(x * k, y * k + o, z) for x, y in rounded(520, 600, 50, 5)] for k, z, o in ((.82, 70, 20), (.84, 90, 20), (1.0, 960, 20))] + [[(x * .97, y * .97 + 20, 960) for x, y in rounded(520, 600, 40, 5)], [(x * .82, y * .82 + 20, 110) for x, y in rounded(520, 600, 40, 5)]], smooth=40), box(0, 20, 930, 570, 660, 40, 14, 3) if False else cut(box(0, 20, 930, 570, 650, 36, 12, 3), box(0, 20, 900, 500, 580, 100, 20)), tube([(-230, -290, 960), (-230, -345, 990), (230, -345, 990), (230, -290, 960)], 34, 20)); m.add("rubber", *[cyl(i * 245, -250, 0, 200, 50, "x", 8) for i in (-1, 1)]); m.add("dark", cyl(0, -250, 90, 22, 470, "x"), *[cyl(i * 246, -250, 50, 100, 54, "x", 4) for i in (-1, 1)])
    with m.hinge("lid", (0, -300, 980), (1, 0, 0), 110): m.add("green", bevel(prism("x", [(-310, 968), (370, 968), (370, 990), (200, 1040), (-180, 1068), (-310, 1020)], -290, 290), 14, 3, 50))


@model("bin-store")
def bstore(m):
    w, d, h = m.w, m.d, m.h; m.add("cedar", *[box(i * (w / 2 - 20), 0, z, 22, d - 40, 88, 2) for i in (-1, 1) for z in range(40, h - 180, 98)], *[box(0, -d / 2 + 30, z, w - 60, 20, 88, 2) for z in range(40, h - 180, 98)]); m.add("pine", *[box(i * (w / 2 - 50), j * (d / 2 - 50), 0, 60, 60, h - 110, 3) for i, j in corners(2, 2)], box(0, d / 2 - 50, 0, 50, 50, h - 110, 2))
    with m.hinge("lid", (0, -d / 2 + 20, h - 90), (1, 0, 0), 60): m.add("cedar", prism("x", [(-d / 2, h - 60), (d / 2, h - 110), (d / 2, h - 80), (-d / 2, h - 20)], -w / 2, w / 2, 3)); m.add("roof", prism("x", [(-d / 2, h - 20), (d / 2, h - 80), (d / 2, h - 66), (-d / 2, h)], -w / 2, w / 2))
    for i, n in ((-1, "left door"), (1, "right door")):
        with m.hinge(n, (i * (w / 2 - 24), d / 2 - 10, 0), (0, 0, 1), -i * 105): m.add("cedar", *[box(i * (w / 4 - 12), d / 2 - 10, z, w / 2 - 34, 20, 88, 2) for z in range(40, h - 210, 98)], *[box(i * (w / 4 - 12) + q, d / 2 - 28, 40, 60, 16, h - 200, 1) for q in (-260, 260)]); m.add("iron", box(i * 50, d / 2 + 2, h * .5, 16, 12, 120, 3))


@model("water-butt")
def butt(m): m.add("green", lathe(0, 0, 0, [(0, 0), (230, 0), (245, 20), (285, 440), (262, 880), (270, 900), (250, 905), (0, 905)], 48, 40), *[hoop(0, 0, z, 2 * r + 14, 16) for z, r in ((120, 250), (300, 272), (580, 276), (760, 266))], lathe(0, 0, 900, [(0, 0), (292, 0), (300, 8), (296, 26), (200, 44), (0, 50)], 48, 40)); m.add("brass", cyl(0, 270, 90, 34, 60, "y", 3), box(0, 300, 120, 12, 12, 40, 3))


@model("oil-tank")
def ibc(m):
    m.add("pine", *[box(x, 0, 110, 120, 1200, 24, 2) for x in rows(7, 1000)], *[box(0, y, 20, 1000, 120, 90, 2) for y in (-530, 0, 530)], *[box(x, 0, 0, 120, 1200, 20, 1) for x in (-430, 0, 430)]); m.add("frosted", box(0, 0, 136, 950, 1150, 980, 70, 4)); m.add("water", box(0, 0, 150, 920, 1120, 640, 50, 3).no_ink()); m.add("steel", *[tube([(x, j * 595, 140), (x, j * 595, 1130)], 18) for x in rows(7, 980) for j in (-1, 1)], *[tube([(i * 495, y, 140), (i * 495, y, 1130)], 18) for y in rows(8, 1180) for i in (-1, 1)], *[tube([(-495, -595, z), (495, -595, z), (495, 595, z), (-495, 595, z), (-495, -595, z)], 18) for z in (150, 400, 640, 880, 1130)], *[tube([(x, -590, 1135), (x, 590, 1135)], 18) for x in (-200, 200)]); m.add("black", cyl(0, 0, 1110, 230, 40, r=8)); m.add("blue", cyl(0, 560, 170, 90, 40, "y", 6)); m.add("light", box(0, 606 - 8, 700, 360, 4, 260, 1))


@model("washing-line")
def line(m):
    m.add("steel", cyl(0, 0, 0, 50, 1700), cyl(0, 0, 1660, 76, 60, r=8)); R = 2090
    for a in (45, 135, 225, 315): c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); m.add("alu", spar((0, 0, 1560), (c * R, s * R, 1880), 30), spar((0, 0, 1250), (c * 900, s * 900, 1690), 18))
    for k in np.linspace(.3, .98, 7): z = 1560 + 320 * k; p = [(math.cos(math.radians(a)) * R * k, math.sin(math.radians(a)) * R * k, z) for a in (45, 135, 225, 315, 45)]; m.add("green", tube(p, 7, seg=6))
    rng = np.random.default_rng(3)
    for k, (x, w, h, c) in enumerate(((-900, 700, 900, "bedding"), (-60, 420, 620, "blue"), (440, 420, 620, "red"), (900, 360, 560, "linen"))): m.add(c, thicken(grid(12, 6, lambda u, v: (x + (u - .5) * w, 1448 - 34 * math.sin(u * 9 + k) * v, 1868 - h * v - 26 * (1 - (2 * u - 1) ** 2)), 80), 5))


@model("trampoline")
def tramp(m):
    R = 1525; m.add("steel", tube([(math.cos(a) * (R - 25), math.sin(a) * (R - 25), 760) for a in np.linspace(0, 2 * math.pi, 49)], 48), *[tube([(math.cos(a - .28) * (R - 30), math.sin(a - .28) * (R - 30), 750), (math.cos(a - .28) * (R - 90), math.sin(a - .28) * (R - 90), 24), (math.cos(a + .28) * (R - 90), math.sin(a + .28) * (R - 90), 24), (math.cos(a + .28) * (R - 30), math.sin(a + .28) * (R - 30), 750)], 42, 90) for a in (0, 1.571, 3.142, 4.712)]); m.add("black", lathe(0, 0, 0, [(0, 756), (1230, 762), (1230, 768), (0, 762)], 64, 50)); m.add("blue", lathe(0, 0, 0, [(1210, 772), (1525, 778), (1525, 796), (1210, 800), (1210, 772)], 64, 50))


# ---- railings
@model("railing-glass", "railing-steel", "railing-cable", "banister")
def railing(m):
    k = m.id; w = 2000; h = 1100
    if k == "banister":
        m.add("oak", *[box(i * 955, 0, 0, 90, 80, 1030, 5) for i in (-1, 1)], bevel(prism("x", fillet([(-34, 1040), (34, 1040), (38, 1070), (24, 1098), (-24, 1098), (-38, 1070)], 10), -1000, 1000), 2, 1), box(0, 0, 90, 1820, 60, 40, 4)); prof = [(0, 0), (16, 0), (16, 150), (24, 165), (14, 185), (20, 330), (24, 420), (14, 560), (12, 660), (24, 680), (16, 700), (16, 920), (0, 920)]; m.add("white", *[lathe(x, 0, 126, prof, 12, 50) for x in rows(16, 1820)], *[box(x, 0, z, 34, 34, 130, 2) for x in rows(16, 1820) for z in (126, 916)]); m.keep = [60, 40, 200]; return
    m.add("steel" if k != "railing-steel" else "powder", *[box(x, 0, 8, 50, 50, 1040, 3) for x in (-960, 0, 960)], *[box(x, 0, 0, 120, 80, 10, 1) for x in (-940, 0, 940)]); m.keep = [60, 40, 200]
    if k == "railing-steel": m.add("powder", box(0, 0, 1050, w, 60, 50, 4, 2), box(0, 0, 100, 1900, 30, 40, 2), *[box(x, 0, 130, 14, 14, 930, 0) for x in rows(18, 1900)])
    else:
        m.add("oak" if k == "railing-cable" else "steel", box(0, 0, 1050, w, 70, 50, 8, 3))
        if k == "railing-glass": m.add("glass", *[box(x, 0, 90, 850, 12, 920, 1) for x in (-480, 480)]); m.add("steel", *[box(x + i * 420 if 0 else x + i * 428, 0, z, 46, 34, 50, 3) for x in (-480, 480) for i in (-1, 1) for z in (180, 860)])
        else: m.add("steel", *[tube([(-960, 0, z), (960, 0, z)], 7) for z in np.linspace(130, 960, 10)])


@model("handrail-wall")
def hrail(m): m.add("oak", tube([(-995, 20, 55), (995, 20, 55)], 50)); m.add("steel", *[tube([(x, -44, 20), (x, 20, 14), (x, 20, 34)], 12, 14) for x in (-800, 0, 800)], *[cyl(x, -42, 0, 50, 6, "y") for x in (-800, 0, 800)]); m.keep = [100, 40, 40]


# ---- saunas
def stove(m, x, y, z, s=1, flue=None):
    m.add("iron", *[q for q in (box(x, y, z + 60, 380 * s, 380 * s, 480 * s, 10, 2), *[box(x + i, y + j, z, 30, 30, 62, 3) for i, j in corners(320 * s, 320 * s)], cut(box(x, y, z + 60 + 480 * s, 420 * s, 420 * s, 170 * s, 4), box(x, y, z + 80 + 480 * s, 390 * s, 390 * s, 300, 0)))]); rng = np.random.default_rng(3); m.add("slate", *[clump(rng, (x + rng.uniform(-130, 130) * s, y + rng.uniform(-130, 130) * s, z + 60 + 640 * s + rng.uniform(-30, 30)), (110 * s, 90 * s, 80 * s), .12, 8) for _ in range(16)]); m.add("fire", box(x, y + 190 * s + 1, z + 180, 200 * s, 2, 150 * s, 4).no_ink()); m.add("iron", hoop(x, y + 190 * s + 4, z + 180 + 75 * s, 230 * s, 14, "y")) if 0 else None
    if flue: m.add("iron", cyl(x, y - 90 * s, z + 60 + 480 * s, 110, flue - z - 60 - 480 * s))


@model("sauna-barrel")
def barrel(m):
    """Staves round a barrel, a glass and wood end, benches along both sides."""
    R = 1000; d = 2400; zc = R + 110; n = 44; a = np.linspace(0, 2 * math.pi, n, endpoint=False); wd = 2 * math.pi * R / n
    m.add("cedar", *[box(0, 0, R - 42, wd - 5, d - 100, 42, 5).turn("y", math.degrees(t)).move(0, 0, zc) for t in a]); m.add("steel", *[hoop(0, y, zc, 2 * R + 14, 12, "y", 64, 6, 60) for y in (-900, 0, 900)]); m.add("pine", *[cut(box(0, y, 0, 1500, 130, 420, 4), cyl(0, y, 110, 2 * R, 200, "y", 0, 64)) for y in (-760, 760)])
    disc = lambda y, t: cyl(0, y, zc - R + 44, 2 * R - 88, t, "y", 0, 64); m.add("cedar", disc(-d / 2 + 190, 40)); fy = d / 2 - 330; m.add("cedar", cut(disc(fy, 40), box(0, fy, 230, 680, 200, 1690, 0), box(-640, fy, 1000, 300, 200, 620, 0), box(640, fy, 1000, 300, 200, 620, 0))); m.add("tint", *[box(i * 640, fy, 990, 310, 6, 640, 0) for i in (-1, 1)]); m.add("pine", box(0, 0, 250, 1340, d - 120, 30, 2))
    with m.hinge("door", (-335, fy + 20, 0), (0, 0, 1), 105): m.add("tint", box(0, fy + 10, 240, 660, 10, 1670, 1)); m.add("oak", handle(270, fy + 14, 1050, 420, mat_out=44, up=True)); m.add("steel", *[box(-310, fy + 12, z, 60, 20, 70, 2) for z in (420, 1700)])
    for i in (-1, 1): m.add("pine", *[box(i * (560 + q), -160, 720, 92, 1500, 28, 4) for q in (-150, -50, 50, 150)], *[box(i * 640, y, 300, 60, 40, 420, 2) for y in (-760, 440)], *[box(i * 760, d / 2 - 160, 640, 300, 300, 30, 4)])
    stove(m, 0, -720, 280, .8, zc + R + 80); m.add("lamp", box(0, -960, 1750, 300, 20, 60, 6)); m.h_ = 0


@model("sauna-cabin")
def cabin(m):
    """Square logs with crossed corners, a pitched roof and a glazed front."""
    W, D, H, e = 2200, 2000, m.h, 2080; n = 15; s = (e - 90) / n; m.add("pine", box(0, 0, 0, W - 20, D - 20, 90, 3)); fy = D / 2 - 45
    for k in range(n):
        z = 90 + s * k; m.add("pine", *[box(i * (W / 2 - 45), 0, z, 70, D + 60, s - 3, 8, 2) for i in (-1, 1)], box(0, -D / 2 + 45, z, W + 60 if k % 1 == 0 else W, 70, s - 3, 8, 2))
        if z > 1960: m.add("pine", box(0, fy, z, W + 60, 70, s - 3, 8, 2))
        else: m.add("pine", *[box(i * (W / 2 - 60), fy, z, 240, 70, s - 3, 8, 2) for i in (-1, 1)], box(-210, fy, z, 120, 70, s - 3, 6))
    m.add("tint", box(-560, fy, 90, 590, 12, 1880, 0), box(430, fy, 90, 1, 12, 1, 0)); m.add("charcoal", *[box(x, fy, 90, 46, 50, 1880, 3) for x in (-870, -290, -130, 640)], box(790, fy, 90, 260, 30, 1880, 3))
    with m.hinge("door", (610, fy + 20, 0), (0, 0, 1), -105): m.add("tint", box(250, fy + 10, 100, 710, 10, 1860, 1)); m.add("oak", handle(-60, fy + 14, 950, 460, mat_out=44, up=True)); m.add("steel", *[box(585, fy + 12, z, 60, 20, 70, 2) for z in (320, 1640)])
    gable(m, "pine", fy, W + 20, e, H - e - 60, 50); gable(m, "pine", -fy, W + 20, e, H - e - 60, 50); pitched(m, "roof", 2400, 2200, e - 40, H - e + 38, 46); m.add("pine", *[box(0, -640 + q, 980, W - 180, 110, 30, 4) for q in (-180, -60, 60, 180)], *[box(0, -250 + q, 540, W - 180, 110, 30, 4) for q in (-60, 60)], *[box(x, -460, 90, 60, 500, 440, 3) for x in (-900, 0, 900)], *[box(0, -820, z, W - 200, 24, 100, 4) for z in (1180, 1330)]); stove(m, -740, 560, 90, .9)


@model("sauna-indoor")
def indoor(m):
    W, D, H = 1500, 1200, 1950; n = 16; m.add("cedar", box(0, 0, 0, W, D, 80, 4), box(0, 0, H - 80, W, D, 80, 5, 2), *[box(i * (W / 2 - 20), 0, 80 + (H - 160) / n * k, 36, D - 60, (H - 160) / n - 2, 3) for i in (-1, 1) for k in range(n)], *[box(0, -D / 2 + 20, 80 + (H - 160) / n * k, W - 80, 36, (H - 160) / n - 2, 3) for k in range(n)], *[box(i * (W / 2 - 24), D / 2 - 24, 80, 48, 48, H - 160, 3) for i in (-1, 1)]); f = D / 2 - 20
    m.add("tint", *[box(i * 520, f, 84, 360, 8, H - 168, 0) for i in (-1, 1)])
    with m.hinge("door", (-335, f + 4, 0), (0, 0, 1), 105): m.add("tint", box(0, f + 2, 90, 660, 8, H - 180, 1)); m.add("oak", handle(270, f + 6, 860, 300, mat_out=14, up=True))
    m.add("pine", *[box(0, -460 + 92 * k, 470, W - 90, 84, 26, 4) for k in range(6)], box(0, 40, 90, W - 90, 26, 370, 3), *[box(0, -D / 2 + 60, z, W - 300, 22, 60, 5) for z in (800, 900, 1000, 1100)]); m.add("iron", *[box(i * 480, -D / 2 + 46, 1150, 300, 12, 500, 4) for i in (-1, 1)]); m.add("fire", *[box(i * 480 + q, -D / 2 + 53, 1170, 16, 2, 460, 0).no_ink() for i in (-1, 1) for q in (-90, 0, 90)]); m.add("lamp", box(0, -100, H - 92, 300, 200, 10, 3)); m.add("picture", box(0, D / 2 - .5, H - 62, 160, 1, 40, 0))
