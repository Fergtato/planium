"""Things many models share: legs, cabinets that open, handles, taps, screens, castors, leaves."""
import random
from kit import *


def spar(a, b, da, db=None, seg=12):
    """A straight leg or rod from a to b, tapering from da to db across."""
    a, b = np.array(a, float), np.array(b, float); db = db or da; t = (b - a) / np.linalg.norm(b - a); up = np.array([0, 0, 1.]) if abs(t[2]) < .9 else np.array([0, 1., 0]); n = np.cross(t, up); n /= np.linalg.norm(n); c = np.cross(n, t); off = math.pi / 4 if seg == 4 else 0; k = math.sqrt(2) if seg == 4 else 1
    return loft([[p + (n * math.cos(q + off) + c * math.sin(q + off)) * d / 2 * k for q in np.linspace(0, 2 * math.pi, seg, endpoint=False)] for p, d in ((a, da), (b, db))], smooth=50)


def legs(w, d, h, t=45, inset=0, r=3, x=0, y=0):
    return [box(x + i, y + j, 0, t, t, h, r) for i, j in corners(w, d, inset + t / 2)]


def shell(x, y, z, w, d, h, t=18, shelves=0, top=True, back=True, bottom=True):
    """The inside of a cupboard: panels, open at the front."""
    o = [box(x - w / 2 + t / 2, y, z, t, d, h, 1), box(x + w / 2 - t / 2, y, z, t, d, h, 1)]
    if bottom: o.append(box(x, y, z, w - 2 * t, d - 2, t, 0))
    if top: o.append(box(x, y, z + h - t, w - 2 * t, d - 2, t, 0))
    if back: o.append(box(x, y - d / 2 + 5, z + 2, w - 2 * t, 8, h - 4, 0))
    return o + [box(x, y + 8, z + h * (i + 1) / (shelves + 1), w - 2 * t, d - 30, t, 1) for i in range(shelves)]


def handle(x, y, z, l, kind="bar", mat_out=28, up=False):
    """On a front facing +y whose face is at y."""
    if kind == "knob": return lathe(0, 0, 0, [(0, 0), (6, 0), (5, 14), (15, 20), (15, 26), (11, 30), (0, 31)], 20).turn("x", -90).move(x, y, z)
    if kind == "cup": return box(x, y + 10, z, 90, 20, 32, 9, 3)
    e = [(x, z - l / 2), (x, z + l / 2)] if up else [(x - l / 2, z), (x + l / 2, z)]
    (a, b), (c, d) = e
    return tube([(a, y, b), (a, y + mat_out, b), (c, y + mat_out, d), (c, y, d)], 11, 10)


def leaf(m, x, z, w, h, front, side="l", mat="white", t=18, grip="bar", gripmat="steel", deg=105, name="door", y_grip=None, r=1.5, extra=None):
    """A door. side says where the hinges are."""
    i = -1 if side == "l" else 1
    with m.hinge(name, (x + i * w / 2, front - t, 0), (0, 0, 1), -i * deg):
        m.add(mat, box(x, front - t / 2, z, w, t, h, r))
        if grip: m.add(gripmat, handle(x - i * (w / 2 - 38), front, y_grip or z + h / 2, min(190, h * .4), grip, up=True))
        if extra: extra()


def drawer(m, x, z, w, h, front, depth, mat="white", t=18, grip="bar", gripmat="steel", name="drawer", inner="ply", gap=14, r=1.5, by=.72):
    with m.slide(name, (0, 1, 0), depth * by):
        m.add(mat, box(x, front - t / 2, z, w, t, h, r)); k = h * .62; y0, d = front - t, depth - t - 10
        m.add(inner, box(x, y0 - d / 2, z + 10, w - 2 * gap, d, 8, 0), *[box(x + i * (w / 2 - gap - 6), y0 - d / 2, z + 10, 12, d, k, 1) for i in (-1, 1)], box(x, y0 - d + 6, z + 10, w - 2 * gap - 12, 12, k, 1))
        if grip: m.add(gripmat, handle(x, front, z + h * (.5 if h < 220 else .72), min(200, w * .4), grip))


def cupboard(m, w, d, h, z0, cols, mat="white", inner="ply", shelves=1, t=18, grip="bar", gripmat="steel", x=0, y=0, rowsh=None, high=False, body=None, gap=3):
    """A cabinet whose doors swing and drawers slide. cols: a list with "l", "r" (doors) or a number of drawers; each as wide as the next."""
    m.add(body or mat, *shell(x, y - t / 2, z0, w, d - t, h, t, 0)); m.add(inner, *[s for s in shell(x, y - t / 2, z0, w - 2, d - t, h, t, shelves, False, False, False)[2:]] if not any(isinstance(c, int) for c in cols) else [])
    n = len(cols); cw = w / n; front = y + d / 2
    for k, c in enumerate(cols):
        cx = x - w / 2 + cw * (k + .5)
        if isinstance(c, int):
            hs = rowsh or [1 / c] * c; z = z0
            for j, s in enumerate(hs): drawer(m, cx, z + gap / 2, cw - gap, h * s - gap, front, d, mat, t, grip, gripmat, inner=inner); z += h * s
        else: leaf(m, cx, z0 + gap / 2, cw - gap, h - gap, front, c, mat, t, grip, gripmat, y_grip=(z0 + 160 if high else z0 + h - 160) if h < 1200 else z0 + h * .48)
    if n > 1 and any(isinstance(c, int) for c in cols): m.add(inner, *[box(x - w / 2 + cw * k, y - t / 2, z0 + t, t, d - t - 4, h - 2 * t, 0) for k in range(1, n)])


def tap(x, y, z, h=220, reach=180, mat="chrome", lever=True):
    """Swan neck, reaching towards +y."""
    pts = [(x, y, z), (x, y, z + h - reach / 2)] + [(x, y + reach / 2 - math.cos(a) * reach / 2, z + h - reach / 2 + math.sin(a) * reach / 2) for a in np.linspace(0, math.pi, 12)[1:]] + [(x, y + reach, z + h - reach / 2 - 40)]
    o = [tube(pts, 22), cyl(x, y, z, 48, 14, r=3)]
    if lever: o += [cyl(x + 22, y, z + 34, 26, 40, "x"), spar((x + 50, y, z + 50), (x + 62, y + 6, z + 120), 9, 7)]
    return [(mat, s) for s in o]


def put(m, pairs):
    for mat, s in pairs: m.add(mat, s)


def castor(x, y, dia=60):
    return [("rubber", cyl(x, y, 0, dia, dia * .45, "x", 4)), ("steel", box(x, y, dia * .5, dia * .6, dia * .7, dia * .62, 3)), ]


def screen(m, x, y, z, w, h, t=28, bezel=8, mat="black", picture="screen", curve=0, tilt=0):
    """A flat display facing +y with its back panel."""
    a = box(x, y, z, w, t, h, 4, 2); b = box(x, y + t / 2 + .5, z + bezel, w - 2 * bezel, 3, h - 2 * bezel, 0); c = box(x, y - t / 2 - 10, z + h * .18, w * .55, 26, h * .55, 10, 2)
    if curve:
        def bend(v): v = v.copy(); v[:, 1] += (v[:, 0] - x) ** 2 / (2 * curve); return v
        def fine(s, n=24):
            bm = to_bm(s); lo, hi = s.lo()[0], s.hi()[0]
            for k in np.linspace(lo, hi, n + 1)[1:-1]: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(k, 0, 0), plane_no=(1, 0, 0))
            return from_bm(bm)
        a, b, c = [fine(s).each(bend) for s in (a, b, c)]
    for s in (a, b, c):
        if tilt: s.turn("x", tilt, (x, y, z))
    m.add(mat, a, c); m.add(picture, b)


# ------------------------------------------------------------------ green things

def frond(at, yaw, length, width, rise, droop, n=5, fold=.12):
    """One leaf blade, folded along its middle, curving over."""
    c, s = math.cos(yaw), math.sin(yaw); v, f = [], []
    for i in range(n + 1):
        t = i / n; r = length * t * math.cos(rise * (1 - t)); z = length * (t * math.sin(rise) - droop * t * t); k = width / 2 * math.sin(math.pi * min(1, (t * .92 + .05)) ** .75)
        for j in (-1, 0, 1): v.append((at[0] + r * c - j * k * s, at[1] + r * s + j * k * c, at[2] + z + abs(j) * k * fold * 2))
    for i in range(n):
        for j in (0, 1): a = i * 3 + j; f += [[a, a + 3, a + 4, a + 1], [a + 1, a + 4, a + 3, a]]
    o = Solid(v, f); o.smooth = 80; e = [3 * i for i in range(n + 1)] + [3 * i + 2 for i in range(n, -1, -1)]; o.ink = Lines([[v[k] for k in e]])
    return o


def clump(rng, c, size, rough=.16, seg=14):
    """A lump of foliage."""
    s = ball(0, 0, -.5, 1, seg=seg); p = rng.uniform(0, 6, 3); q = s.v * 2
    k = 1 + rough * (np.sin(q[:, 0] * 3.1 + p[0]) * np.cos(q[:, 1] * 3.7 + p[1]) + .6 * np.sin(q[:, 2] * 5 + p[2] + q[:, 0] * 2)); s.v = s.v * k[:, None] * np.array(size) + np.array(c); s.smooth = 80
    return s


def scatter(rng, lumps, n, leaf, rim=1.0, aspect=.5):
    """Little leaves all over some lumps: [(centre, size)]."""
    vol = np.array([a[0] * a[1] + a[1] * a[2] + a[0] * a[2] for _, a in lumps], float); pick = rng.choice(len(lumps), n, p=vol / vol.sum()); C = np.array([c for c, _ in lumps], float)[pick]; S = np.array([a for _, a in lumps], float)[pick] / 2
    d = rng.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True); p = C + d * S * rng.uniform(.9, 1.0, (n, 1)) * rim
    a = rng.normal(size=(n, 3)) + d * .2; a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(a, d + rng.normal(size=(n, 3)) * .5); b /= np.linalg.norm(b, axis=1, keepdims=True); l = leaf * rng.uniform(.7, 1.3, (n, 1)); a, b = a * l / 2, b * l / 2 * aspect
    v = np.stack([p - a, p + b, p + a, p - b], 1).reshape(-1, 3); f = [[4 * i, 4 * i + 1, 4 * i + 2, 4 * i + 3] for i in range(n)]
    s = Solid(np.r_[v, v], f + [[k + 4 * n for k in q[::-1]] for q in f]); s.ink = False
    return s
