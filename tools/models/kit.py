"""
Shapes for building the library's 3D models in Blender, and the file they're saved in.

Same axes as the library: millimetres, x across, y towards the front, z up, with the
item's centre at x = y = 0 and its underside at z = 0. Most shapes take the centre of
their footprint and their underside, like the library's simple parts do.
"""
import json, math, struct
from contextlib import contextmanager
import bmesh, bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import tessellate_polygon

HARD = math.radians(28)   # a sharper fold than this is always drawn as a line
ITEMS = {}


def model(*ids, **opts):
    """Marks a function as the maker of these library items. It gets a Model with w, d and h set."""
    def keep(f):
        for i in ids:
            ITEMS[i] = (f, opts)
        return f
    return keep


class Solid:
    """Points and faces, and optionally a plainer copy (`ink`) that the line drawing is taken from."""

    def __init__(self, v, f, ink=None, mats=None):
        self.v = np.asarray(v, float).reshape(-1, 3)
        self.f = [list(map(int, q)) for q in f]
        self.ink = ink
        self.mats = mats          # a material name per face, when they differ
        self.smooth = 35

    def each(self, fn):
        self.v = fn(self.v)
        if isinstance(self.ink, Solid):
            self.ink.v = fn(self.ink.v)
        return self

    def copy(self):
        s = Solid(self.v.copy(), self.f, self.ink.copy() if isinstance(self.ink, Solid) else self.ink, list(self.mats) if self.mats else None)
        s.smooth = self.smooth
        return s

    def move(self, x=0, y=0, z=0):
        return self.each(lambda v: v + np.array([x, y, z], float))

    def turn(self, axis, deg, at=(0, 0, 0)):
        m, c = np.array(Matrix.Rotation(math.radians(deg), 3, axis.upper())), np.array(at, float)
        return self.each(lambda v: (v - c) @ m.T + c)

    def scale(self, x=1, y=1, z=1, at=(0, 0, 0)):
        c, k = np.array(at, float), np.array([x, y, z], float)
        self.each(lambda v: (v - c) * k + c)
        if x * y * z < 0:
            self.f = [q[::-1] for q in self.f]
            if isinstance(self.ink, Solid):
                self.ink.f = [q[::-1] for q in self.ink.f]
        return self

    def mirror(self, axis="x"):
        return self.copy().scale(**{axis: -1})

    def lo(self): return self.v.min(0)
    def hi(self): return self.v.max(0)

    def no_ink(self):
        self.ink = False
        return self


# ---------------------------------------------------------------- Blender and back

def to_bm(s):
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in s.v]
    bm.verts.index_update()
    for i, q in enumerate(s.f):
        try:
            face = bm.faces.new([vs[k] for k in q])
            face.material_index = i if s.mats else 0
        except ValueError:
            pass
    return bm


def from_bm(bm, mats=None, free=True):
    bm.verts.index_update()
    s = Solid([tuple(v.co) for v in bm.verts] or np.zeros((0, 3)), [[v.index for v in f.verts] for f in bm.faces], mats=[mats[f.material_index] for f in bm.faces] if mats else None)
    if free:
        bm.free()
    return s


def merge(*parts):
    parts = [p for p in parts if p is not None]
    v, f, mats, n = [], [], [], 0
    for p in parts:
        v.append(p.v); f += [[k + n for k in q] for q in p.f]; mats += p.mats or [None] * len(p.f); n += len(p.v)
    s = Solid(np.concatenate(v), f, mats=mats if any(mats) else None)
    if any(p.ink is not None for p in parts):
        inks = [(p if p.ink is None else p.ink) for p in parts if p.ink is not False]
        s.ink = merge(*inks) if inks else False
    return s


def bevel(s, r, seg=2, angle=20):
    """Rounds the sharp edges. The line drawing keeps the sharp ones when the rounding is small."""
    plain = Solid(s.v.copy(), s.f)
    bm = to_bm(s)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    es = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(angle)]
    bmesh.ops.bevel(bm, geom=es, offset=r, segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    out = from_bm(bm)
    out.smooth = 50
    size = (s.v.max(0) - s.v.min(0))
    if s.ink is not None:
        out.ink = s.ink
    elif r <= 14 or r < size.min() * 0.12:
        out.ink = plain
    return out


def cut(a, *bs, op="DIFFERENCE"):
    """Takes solids out of another (or keeps what they share)."""
    made = []
    def obj(s, name):
        me = bpy.data.meshes.new(name); bm = to_bm(s); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); made.append(o)
        return o
    names = []
    def coded(s, tag):
        names.extend((s.mats or [tag] * len(s.f)))
        return s
    o = obj(a, "a")
    # Which faces came from where survives as a material number.
    table = sorted({*(a.mats or ["?"]), *(m for b in bs for m in (b.mats or ["?cut"]))}, key=str)
    for m in table:
        bpy.data.materials.get(str(m)) or bpy.data.materials.new(str(m))
    def mark(ob, s, tag):
        for m in table: ob.data.materials.append(bpy.data.materials[str(m)])
        ms = s.mats or [tag] * len(s.f)
        for p, m in zip(ob.data.polygons, ms): p.material_index = table.index(m)
    mark(o, a, "?")
    for i, b in enumerate(bs):
        t = obj(b, f"b{i}"); mark(t, b, "?cut")
        mod = o.modifiers.new("cut", "BOOLEAN"); mod.operation = op; mod.object = t; mod.solver = "EXACT"; mod.use_self = False
    deps = bpy.context.evaluated_depsgraph_get()
    ev = o.evaluated_get(deps); me = ev.to_mesh()
    v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v)
    slot = [m.name if m else "?" for m in me.materials] or ["?"]
    s = Solid(v.reshape(-1, 3), [list(p.vertices) for p in me.polygons], mats=[slot[min(p.material_index, len(slot) - 1)] for p in me.polygons])
    ev.to_mesh_clear()
    for q in made:
        d = q.data; bpy.data.objects.remove(q); bpy.data.meshes.remove(d)
    s.smooth = a.smooth
    return s


# ------------------------------------------------------------------------- shapes

def box(x, y, z, w, d, h, r=2, seg=1):
    a, b, c = w / 2, d / 2, h
    v = [(x + i * a, y + j * b, z + k * c) for k in (0, 1) for j in (-1, 1) for i in (-1, 1)]
    s = Solid(v, [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]])
    r = min(r, w * .3, d * .3, h * .3)
    return bevel(s, r, seg) if r > 0.4 else s


def prism(plane, pts, a, b, r=0, seg=1):
    """An outline pushed from a to b. plane 'z': points are (x, y); 'x': (y, z); 'y': (x, z)."""
    n = len(pts)
    put = {"z": lambda p, k: (p[0], p[1], k), "x": lambda p, k: (k, p[0], p[1]), "y": lambda p, k: (p[0], k, p[1])}[plane]
    s = Solid([put(p, a) for p in pts] + [put(p, b) for p in pts], [list(range(n))[::-1], list(range(n, 2 * n))] + [[i, (i + 1) % n, n + (i + 1) % n, n + i] for i in range(n)])
    area = sum(pts[i][0] * pts[(i + 1) % n][1] - pts[i][1] * pts[(i + 1) % n][0] for i in range(n))
    if (area < 0) != ((b < a) != (plane == "y")):
        s.f = [q[::-1] for q in s.f]
    return bevel(s, r, seg) if r else s


def rounded(w, d, r, n=6, x=0, y=0):
    """Points round a rectangle with rounded corners."""
    r = min(r, w / 2 - .01, d / 2 - .01)
    out = []
    for cx, cy, a in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n); out.append((x + cx + r * math.cos(t), y + cy + r * math.sin(t)))
    return out


def fillet(pts, r, n=5, closed=True):
    """Rounds the corners of an outline (2D or 3D points). `r` is one radius or one for each point."""
    P = [np.array(p, float) for p in pts]; out = []; m = len(P)
    for i, p in enumerate(P):
        ri = r[i] if isinstance(r, (list, tuple)) else r
        if ri <= 0 or (not closed and i in (0, m - 1)):
            out.append(tuple(p)); continue
        a, b = P[i - 1] - p, P[(i + 1) % m] - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); a, b = a / la, b / lb
        half = math.acos(max(-1, min(1, float(a @ b)))) / 2
        if half > 1.55: out.append(tuple(p)); continue
        t = min(ri / math.tan(half), la * .49, lb * .49); rr = t * math.tan(half); mid = a + b; c = p + mid / np.linalg.norm(mid) * (rr / math.sin(half)); s, e = p + a * t - c, p + b * t - c; ang = math.pi - 2 * half
        for k in range(n + 1):
            q = k / n; out.append(tuple(c + (s * math.sin((1 - q) * ang) + e * math.sin(q * ang)) / math.sin(ang)))
    return out


def slab(x, y, z, w, d, h, r, e=2, n=6):
    """A plate with rounded corners seen from above, and edges eased by e."""
    s = prism("z", rounded(w, d, r, n, x, y), z, z + h)
    return bevel(s, min(e, h * .45), 2, 60) if e else s


def cyl(x, y, z, dia, h, axis="z", r=1.5, seg=None, top=None):
    """Upright unless told otherwise; for axis x or y, (x, y, z) is still the middle and the underside. `top` is another diameter."""
    seg = seg or (16 if dia < 40 else 24 if dia < 160 else 40 if dia < 700 else 56)
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False); k = (top if top is not None else dia) / 2
    lo, hi = np.c_[np.cos(a) * dia / 2, np.sin(a) * dia / 2, np.zeros(seg)], np.c_[np.cos(a) * k, np.sin(a) * k, np.full(seg, h)]
    s = Solid(np.r_[lo, hi], [list(range(seg))[::-1], list(range(seg, 2 * seg))] + [[i, (i + 1) % seg, seg + (i + 1) % seg, seg + i] for i in range(seg)])
    r = min(r, h * .4, dia * .2)
    if r > .4 and min(dia, k * 2) > 1: s = bevel(s, r, 1 if r < 4 else 3, 50)
    if axis == "z": return s.move(x, y, z)
    m = max(dia, k * 2) / 2
    return (s.move(0, 0, -h / 2).turn("y", 90) if axis == "x" else s.move(0, 0, -h / 2).turn("x", -90)).move(x, y, z + m)


def lathe(x, y, z, pts, seg=40, smooth=35):
    """Turned on a lathe: pts are (radius, height) from the bottom up, outside then inside for something hollow."""
    a = np.linspace(0, 2 * math.pi, seg, endpoint=False); v, f, rings = [], [], []
    for r, h in pts:
        if r < .01: rings.append([len(v)]); v.append((0, 0, h))
        else: rings.append(list(range(len(v), len(v) + seg))); v += [(math.cos(t) * r, math.sin(t) * r, h) for t in a]
    for A, B in zip(rings, rings[1:]):
        if len(A) == 1 and len(B) == 1: continue
        for i in range(seg):
            j = (i + 1) % seg
            f.append([A[0], B[j], B[i]] if len(A) == 1 else [A[i], A[j], B[0]] if len(B) == 1 else [A[i], A[j], B[j], B[i]])
    s = Solid(v, f); s.smooth = smooth
    return s.move(x, y, z)


def ball(x, y, z, w, d=None, h=None, seg=28):
    d, h = d or w, h or w; n = seg // 2
    return lathe(0, 0, 0, [(math.sin(math.pi * i / n) / 2, .5 - math.cos(math.pi * i / n) / 2) for i in range(n + 1)], seg, 80).scale(w, d, h).move(x, y, z)


def loft(rings, caps=True, closed=True, smooth=35):
    """A skin over loops of points, each loop the same length."""
    n = len(rings[0]); v = np.concatenate([np.asarray(r, float) for r in rings]); f = []
    for k in range(len(rings) - 1):
        for i in range(n if closed else n - 1):
            j = (i + 1) % n; f.append([k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i])
    if caps: f += [list(range(n))[::-1], list(range((len(rings) - 1) * n, len(rings) * n))]
    s = Solid(v, f); s.smooth = smooth
    if caps:
        bm = to_bm(s); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); s2 = from_bm(bm); s2.smooth = smooth; return s2
    return s


def tube(pts, dia, bend=0, seg=None, ends=True, flat=None):
    """A bar or pipe along a path, with its corners bent to a radius. `flat` makes it a strip that many thick."""
    P = [np.array(p, float) for p in (fillet(pts, bend, 6, False) if bend else pts)]; seg = seg or (8 if dia < 14 else 12 if dia < 60 else 20)
    T = [(P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]) for i in range(len(P))]; T = [t / np.linalg.norm(t) for t in T]
    up = np.array([0, 0, 1.]) if abs(T[0][2]) < .9 else np.array([0, 1., 0]); rings = []
    N = np.cross(T[0], up); N /= np.linalg.norm(N)
    for i, (p, t) in enumerate(zip(P, T)):
        # Turned in two halves, so a square corner can't leave it pointing nowhere.
        for h in ((T[i - 1] + t) if i else t, t):
            if np.linalg.norm(h) > 1e-6: h = h / np.linalg.norm(h); N = N - h * (N @ h); N /= np.linalg.norm(N)
        B = np.cross(t, N); k = 1.0
        if 0 < i < len(P) - 1:
            a, b = P[i] - P[i - 1], P[i + 1] - P[i]; c = float(a @ b) / (np.linalg.norm(a) * np.linalg.norm(b)); k = 1 / max(.5, math.sqrt((1 + c) / 2))
        rings.append([p + (N * math.cos(q) * dia / 2 * k + B * math.sin(q) * (flat or dia) / 2) for q in np.linspace(0, 2 * math.pi, seg, endpoint=False)])
    return loft(rings, caps=ends, smooth=50)


def hoop(x, y, z, dia, thick, axis="z", seg=40, n=10, tall=None):
    """A ring lying flat (axis z) or standing."""
    R, r, h = dia / 2 - thick / 2, thick / 2, (tall or thick) / 2
    pts = [(R + r * math.cos(t), h * math.sin(t)) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]
    s = lathe(0, 0, 0, pts + pts[:1], seg, 60); s = weld(s)
    if axis == "x": s.turn("y", 90)
    if axis == "y": s.turn("x", 90)
    return s.move(x, y, z)


def weld(s, d=.01):
    bm = to_bm(s); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=d); k = s.smooth; o = from_bm(bm); o.smooth = k
    return o


def cushion(x, y, z, w, d, h, r=60, puff=.16, n=9):
    """Soft: a rounded box whose faces swell a little in the middle."""
    r = min(r, w * .45, d * .45, h * .48); g = np.linspace(-1, 1, n); v, idx, f = [], {}, []
    def at(p):
        k = tuple(np.round(p, 6))
        if k not in idx: idx[k] = len(v); v.append(p)
        return idx[k]
    for ax in range(3):
        for s in (-1, 1):
            o = [i for i in range(3) if i != ax]
            def P(i, j): q = [0, 0, 0]; q[ax] = s; q[o[0]] = g[i]; q[o[1]] = g[j]; return q
            for i in range(n - 1):
                for j in range(n - 1):
                    q = [at(P(i, j)), at(P(i + 1, j)), at(P(i + 1, j + 1)), at(P(i, j + 1))]
                    f.append(q if (s > 0) == (ax != 1) else q[::-1])
    half = np.array([w, d, h]) / 2; u = np.array(v, float)
    # More points near the edges, where it curves.
    u = np.sign(u) * (1 - (1 - np.abs(u)) ** 1.6); p = u * half; core = half - r; c = np.clip(p, -core, core); dv = p - c; l = np.linalg.norm(dv, axis=1, keepdims=True); l[l == 0] = 1
    p = c + dv / l * r
    for ax in range(3):
        o = [i for i in range(3) if i != ax]; swell = np.cos(u[:, o[0]] * math.pi / 2) * np.cos(u[:, o[1]] * math.pi / 2); on = np.abs(u[:, ax]) > .999
        p[on, ax] *= 1 + puff * swell[on] * min(1, r / half[ax])
    # Swelling must not make it any bigger than asked.
    p *= half / np.abs(p).max(0)
    s = Solid(p + np.array([x, y, z + h / 2]), f); s.smooth = 80
    return s


def grid(nx, ny, fn, smooth=60):
    """A sheet of points: fn(u, v) with u and v from 0 to 1."""
    v = [fn(i / nx, j / ny) for j in range(ny + 1) for i in range(nx + 1)]; w = nx + 1
    s = Solid(v, [[j * w + i, j * w + i + 1, (j + 1) * w + i + 1, (j + 1) * w + i] for j in range(ny) for i in range(nx)]); s.smooth = smooth
    return s


def thicken(s, t):
    """Gives a sheet a thickness, behind it."""
    bm = to_bm(s); bm.normal_update(); n = np.array([tuple(v.normal) for v in bm.verts]); bm.free(); m = len(s.v); count = {}
    for q in s.f:
        for a, b in zip(q, q[1:] + q[:1]): count[(a, b)] = 1
    rim = [(a, b) for a, b in count if (b, a) not in count]
    o = Solid(np.r_[s.v, s.v - n * t], s.f + [[k + m for k in q[::-1]] for q in s.f] + [[b, a, a + m, b + m] for a, b in rim]); o.smooth = s.smooth
    return o


def tray(x, y, z, w, d, h, wall, r, floor=None, slope=0, lip=0, n=8):
    """A hollow with rounded corners: a sink, a bath, a bin. Open at the top; `slope` draws the inside in towards the bottom."""
    floor = floor or wall; rings = []
    def ring(k, zz, rr): return [(px, py, zz) for px, py in rounded(w - 2 * k, d - 2 * k, max(rr, 2), n, x, y)]
    rings += [ring(6, z, r - 6), ring(0, z + 6, r), ring(0, z + h - 4, r), ring(3, z + h, r - 3), ring(wall + lip - 4, z + h, r - wall - lip + 4), ring(wall + lip, z + h - 5, r - wall - lip)]
    deep = h - floor; soft = min(60, deep * .35)
    for i in range(1, 7):
        t = i / 6 * math.pi / 2; rings.append(ring(wall + lip + slope * (1 - soft / deep) + soft * (1 - math.cos(t)), z + floor + soft * (1 - math.sin(t)), r - wall))
    s = loft(rings, smooth=45); return s


def rows(n, length, at=0):
    return [at - length / 2 + length / n * (i + .5) for i in range(n)]


def corners(w, d, inset=0):
    return [(i * (w / 2 - inset), j * (d / 2 - inset)) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]


# ------------------------------------------------------------------------- a model

class Model:
    def __init__(self, w, d, h):
        self.w, self.d, self.h = w, d, h
        self.groups = [{"parts": [], "move": None}]
        self.now = 0
        self.keep = None      # how much at each side stays its size when the item is stretched
        self.colours = {}
        self.tint = None

    def add(self, mat, *solids):
        for s in solids:
            if s is None: continue
            if isinstance(s, (list, tuple)): self.add(mat, *s); continue
            self.groups[self.now]["parts"].append((mat, s))
        return self

    def both(self, mat, *solids):
        """A shape and its mirror on the other side."""
        for s in solids: self.add(mat, s, s.mirror("x"))

    @contextmanager
    def moving(self, name, kind, axis, by, at=(0, 0, 0)):
        """What's added inside opens: turns `by` degrees about a line through `at`, or slides `by` along the axis."""
        was = self.now; self.groups.append({"parts": [], "move": {"name": name, "kind": kind, "axis": list(axis), "by": by, "at": list(map(float, at))}}); self.now = len(self.groups) - 1
        yield
        self.now = was

    def hinge(self, name, at, axis, by): return self.moving(name, "hinge", axis, by, at)
    def slide(self, name, axis, by): return self.moving(name, "slide", axis, by)

    def bounds(self):
        p = [s.v for g in self.groups for _, s in g["parts"] if len(s.v)]; p = np.concatenate(p); return p.min(0), p.max(0)

    def fit(self):
        """Makes it exactly the size it says, centred. Says how far off it was."""
        lo, hi = self.bounds(); want = np.array([self.w, self.d, self.h], float); size = hi - lo; k = want / size; c = (lo + hi) / 2; c[2] = lo[2]
        for g in self.groups:
            for _, s in g["parts"]: s.each(lambda v: (v - c) * k)
            if g["move"]: g["move"]["at"] = [float(a) for a in (np.array(g["move"]["at"]) - c) * k]
        return float(np.abs(k - 1).max())


def triangles(s):
    """Corner normals and triangles, by way of a Blender mesh."""
    me = bpy.data.meshes.new("t"); me.from_pydata([tuple(p) for p in s.v], [], s.f); me.validate(verbose=False, clean_customdata=False); me.update()
    if len(me.polygons) == 0: bpy.data.meshes.remove(me); return None
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(s.smooth))
    n = np.empty(len(me.loops) * 3); me.corner_normals.foreach_get("vector", n); me.calc_loop_triangles()
    lv = np.empty(len(me.loops), int); me.loops.foreach_get("vertex_index", lv); t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("loops", t)
    poly = np.empty(len(me.loop_triangles), int); me.loop_triangles.foreach_get("polygon_index", poly); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v)
    bpy.data.meshes.remove(me)
    return v.reshape(-1, 3)[lv], n.reshape(-1, 3), t.reshape(-1, 3), poly


def outlines(s):
    """Lines always drawn, and lines drawn only where the surface turns away."""
    if s.ink is False: return np.zeros((0, 2, 3)), np.zeros((0, 4, 3))
    k = s if s.ink is None else s.ink
    if k.f and len(k.f[0]) == 2: return k.v[np.array(k.f, int)], np.zeros((0, 4, 3))
    bm = to_bm(k); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.02); bm.normal_update(); hard, soft = [], []
    limit = HARD if k.smooth < 60 else math.radians(50)
    for e in bm.edges:
        a, b = tuple(e.verts[0].co), tuple(e.verts[1].co)
        if e.calc_length() < .05: continue
        if len(e.link_faces) != 2: hard.append((a, b)); continue
        g = e.calc_face_angle(0)
        if g > limit: hard.append((a, b))
        elif g > .004: soft.append((a, b, *[tuple(f.calc_center_median()) for f in e.link_faces]))
    bm.free()
    return np.array(hard, float).reshape(-1, 2, 3), np.array(soft, float).reshape(-1, 4, 3)


def save(m, path):
    """
    One file: a length, a description in JSON, then the numbers. Points are whole steps of `q`
    millimetres, already turned to the 3D view's axes (x, up, front), so triangles go the other way round.
    """
    lo, hi = m.bounds(); reach = max(np.abs(lo).max(), np.abs(hi).max()); reach = max(reach, 1); q = reach / 32000
    swap = lambda p: np.round(np.asarray(p)[..., [0, 2, 1]] / q).astype(np.int16)
    pos, nor, idx, hard_, soft_, groups, n = [], [], [], [], [], [], 0
    ni = nh = ns = 0
    for g in m.groups:
        by = {}
        for mat, s in g["parts"]:
            if s.mats:
                for name in sorted(set(s.mats)):
                    use = name if name and not str(name).startswith("?") and name != "None" else mat
                    keep = [i for i, x in enumerate(s.mats) if x == name]; by.setdefault(use, []).append((s, set(keep)))
            else: by.setdefault(mat, []).append((s, None))
        cache = {}; out = {"fill": [], "hard": [], "soft": []}; inked = set()
        for mat, list_ in by.items():
            i0, h0, s0 = ni, nh, ns
            for s, keep in list_:
                if id(s) not in cache: cache[id(s)] = triangles(s)
                t = cache[id(s)]
                if t is not None:
                    v, nn, tri, poly = t
                    if keep is not None: tri = tri[np.isin(poly, list(keep))]
                    used, inv = np.unique(tri, return_inverse=True); row = np.c_[swap(v[used]), np.round(nn[used][:, [0, 2, 1]] * 127)].astype(np.int32)
                    uniq, back = np.unique(row, axis=0, return_inverse=True); tri = back.reshape(-1)[inv.reshape(-1)].reshape(-1, 3)
                    tri = tri[(tri[:, 0] != tri[:, 1]) & (tri[:, 1] != tri[:, 2]) & (tri[:, 0] != tri[:, 2])]
                    pos.append(uniq[:, :3].astype(np.int16)); nor.append(uniq[:, 3:].astype(np.int8)); idx.append((tri[:, [0, 2, 1]] + n).astype(np.uint32)); n += len(uniq); ni += len(tri) * 3
                if id(s) not in inked:
                    inked.add(id(s)); a, b = outlines(s); hard_.append(swap(a)); soft_.append(swap(b)); nh += len(a); ns += len(b)
            out["fill"].append([mat, i0, ni - i0]); out["hard"].append([mat, h0, nh - h0]); out["soft"].append([mat, s0, ns - s0])
        out["hard"] = [x for x in out["hard"] if x[2]]; out["soft"] = [x for x in out["soft"] if x[2]]
        if g["move"]:
            mv = dict(g["move"]); mv["at"] = [round(mv["at"][0], 1), round(mv["at"][2], 1), round(mv["at"][1], 1)]; ax = mv["axis"]; mv["axis"] = [ax[0], ax[2], ax[1]]
            if mv["kind"] == "hinge": mv["by"] = -mv["by"]     # swapping two axes turns things the other way
            out["move"] = mv
        groups.append(out)
    head = {"v": 1, "q": q, "size": [m.w, m.d, m.h], "n": n, "i": ni, "hard": nh, "soft": ns, "groups": groups}
    if m.keep: head["keep"] = m.keep
    if m.colours: head["colours"] = m.colours
    js = json.dumps(head, separators=(",", ":")).encode(); js += b" " * (-(len(js) + 4) % 4)
    cat = lambda l, t, c: np.concatenate([x.reshape(-1, c) for x in l]).astype(t).tobytes() if l else b""
    parts = [cat(idx, np.uint32 if n > 65535 else np.uint16, 3), cat(pos, np.int16, 3), cat(hard_, np.int16, 6), cat(soft_, np.int16, 12), cat(nor, np.int8, 3)]
    with open(path, "wb") as f: f.write(struct.pack("<I", len(js)) + js + b"".join(parts))
    return {"points": n, "triangles": ni // 3, "lines": nh, "soft": ns}


class Lines(Solid):
    """Only ink: joined points, for a seam or a line on a surface."""
    def __init__(self, paths):
        v, f = [], []
        for p in paths:
            f += [[len(v) + i, len(v) + i + 1] for i in range(len(p) - 1)]; v += [tuple(q) for q in p]
        super().__init__(v, f)


def even(pts, n, at=None):
    """Spreads n points along a path, or finds the places `at` (0 to 1)."""
    P = np.array(pts, float); l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, l[-1], n) if at is None else np.array(at) * l[-1]
    return np.c_[tuple(np.interp(t, l, P[:, k]) for k in range(P.shape[1]))]


def smooth_path(pts, r, n=5):
    """An open path with its corners rounded, always the same number of points for the same corners."""
    P = [np.array(p, float) for p in pts]; out = [P[0]]
    for i in range(1, len(P) - 1):
        ri = r[i] if isinstance(r, (list, tuple)) else r
        a, b = P[i - 1] - P[i], P[i + 1] - P[i]; la, lb = np.linalg.norm(a) or 1, np.linalg.norm(b) or 1; t = min(ri, la * .49, lb * .49); A, B = P[i] + a / la * t, P[i] + b / lb * t
        for k in range(n + 1): q = k / n; out.append((1 - q) ** 2 * A + 2 * q * (1 - q) * P[i] + q * q * B)
    out.append(P[-1])
    return np.array(out)


def sweep(path, section, closed=False, smooth=40):
    """Runs an outline of (outward, z) points along a level path of (x, y) points. Outward is to the left of travel."""
    P = np.array(path, float)[:, :2]; n = len(P); rings = []
    for i in range(n):
        a = P[i] - P[i - 1] if i or closed else P[1] - P[0]; b = P[(i + 1) % n] - P[i] if i < n - 1 or closed else P[-1] - P[-2]
        a = a / (np.linalg.norm(a) or 1); b = b / (np.linalg.norm(b) or 1); t = a + b; t /= np.linalg.norm(t); k = 1 / max(.4, float(t @ b)); nrm = np.array([-t[1], t[0]]) * k
        rings.append([(P[i][0] + nrm[0] * o, P[i][1] + nrm[1] * o, z) for o, z in section])
    return loft(rings, caps=True, smooth=smooth) if not closed else loft(rings + rings[:1], caps=False, smooth=smooth)


def seam(body, pts, along, width=5):
    """A shut line: a thin dark strip laid on a surface where the points land on it, looking along a direction."""
    bm = to_bm(body); bmesh.ops.triangulate(bm, faces=bm.faces); tree = BVHTree.FromBMesh(bm); bm.free(); d = Vector(along).normalized(); got = []
    for p in even(pts, max(len(pts), int(sum(np.linalg.norm(np.diff(np.array(pts, float), axis=0), axis=1)) / 45) + 2)):
        h = tree.ray_cast(Vector(p) - d * 4000, d)
        if h[0] is not None: got.append(np.array(h[0]) + np.array(h[1]) * .6 * (1 if h[1].dot(d) < 0 else -1))
    if len(got) < 2: return None
    s = tube(got, width, seg=6, flat=2); s.ink = Lines([got])
    return s
