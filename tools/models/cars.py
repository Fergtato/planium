"""
Cars, drawn from the real ones' sizes and side views. `u` runs back from the front
bumper, z is height. A body is a skin over cross-sections, hollowed for the cabin; the
doors are cut out of it, so they open.
"""
from kit import *


def coat(s, mat):
    s.mats = [mat] * len(s.f); return s


def bare(s):
    s.mats = None; return s


class Car:
    def __init__(self, m, **k):
        self.m = m; self.__dict__.update(dict(sill=230, low=90, tum=18, shoulder=70, topin=60, crown=22, rsh=45, rlow=60, nose=90, tail=80, thick=70, arch=1.12, side_r=0, lip=10, seats=2, bench=True, rc=150, ghr=70, bow=60, bowr=40, archw=250, front_in=0), **k)
        self.X = self.W / 2; self.ax = [self.fo, self.fo + self.wb]; self.groups_ = {}

    def y(self, u): return self.L / 2 - u
    def at(self, pts, u): return float(np.interp(u, [p[0] for p in pts], [p[1] for p in pts]))
    def half(self, u):
        """Half the width here, with the corners of the nose and tail rounded."""
        w = self.X * self.at(self.plan, u)
        for end, r in ((u, self.nose), (self.L - u, self.tail)):
            if end < r: w -= r * .8 * (1 - math.sqrt(max(0, 1 - (1 - end / r) ** 2)))
        return w

    def skin(self, grow=0):
        deck, under = smooth_path(self.deck, 160, 6), smooth_path(self.under, 90, 4); us = np.unique(np.r_[np.linspace(0, self.L, 40), self.nose * (1 - np.cos(np.linspace(0, math.pi / 2, 7))), self.L - self.tail * (1 - np.cos(np.linspace(0, math.pi / 2, 6)))]); rings = []
        for u in us:
            w, t, b = self.half(u), self.at(deck, u), self.at(under, u); h = t - b; c = min(self.crown, h * .1)
            for end, r in ((u, min(self.nose, 120)), (self.L - u, min(self.tail, 100))):
                if end < r: q = 1 - math.sqrt(max(0, 1 - (1 - end / r) ** 2)); t -= q * r * .35; b += q * r * .3
            h = t - b; zc = b + h * .55
            half = smooth_path([(0, b), (w - self.low * .6, b), (w - 4, b + min(self.low, h * .3)), (w, zc), (w - self.tum, t - min(self.shoulder, h * .3)), (w - self.tum - self.topin, t), (0, t + c)], [0, self.rlow, 60, 120, self.rsh, self.rsh * 1.6, 0], 4)
            r_ = [(x, self.y(u), z) for x, z in half]; rings.append(r_ + [(-x, y, z) for x, y, z in r_[-2:0:-1]])
        s = loft(rings, smooth=40); return coat(s, "paint")

    def cabin(self, inset=0):
        g = self.gh; n = 7; rings = []; z0, H = g["z"], self.H - inset
        def ring(k, drop=0, out=0):
            # From the base of the windows (k = 0) to the top of them (k = 1), curving a little.
            b = math.sin(k * math.pi / 2) * .25 + k * .75; f, r = g["f0"] + (g["f1"] - g["f0"]) * k, g["r0"] + (g["r1"] - g["r0"]) * (k ** g.get("rc", 1)); w = self.X * (g["w0"] + (g["w1"] - g["w0"]) * b) - inset - out; f += inset * 1.3 + out; r -= inset * 1.3 + out
            pts = rounded(2 * w, r - f, min(self.rc - min(inset, self.rc * .5), (r - f) * .44), n, 0, self.y((f + r) / 2)); L = []
            for x, y in pts:
                q = (x / w) ** 2; L.append((x, y - (self.bow * q if y > self.y((f + r) / 2) else -self.bowr * q), 0))
            return L
        zt = H - self.ghr; in_ = min(330, max(40, (g["r1"] - g["f1"]) * .5 - self.ghr * 1.3 - 60)); first = min(130, in_ * .45)
        for k in np.linspace(0, 1, 7): rings.append([(x, y, z0 - 30 + (zt - z0 + 30) * k) for x, y, _ in ring(k)])
        for k in np.linspace(0, math.pi / 2, 6)[1:]: rings.append([(x, y, zt + self.ghr * .8 * math.sin(k)) for x, y, _ in ring(1, 0, self.ghr * 1.3 * (1 - math.cos(k)))])
        rings.append([(x, y, H - self.ghr * .08) for x, y, _ in ring(1, 0, self.ghr * 1.3 + first)]); rings.append([(x * 1, y, H) for x, y, _ in ring(1, 0, self.ghr * 1.3 + in_)])
        return coat(loft(rings, smooth=45), "paint")

    def build(self):
        m, X = self.m, self.X
        body = self.skin(); g = self.gh; r = self.tyre / 2 * self.arch; cuts = []
        for u in self.ax:
            for i in (-1, 1):
                c = cyl(0, 0, 0, 2 * r, self.archw + 60, "x", 0, 48); c.move(i * (X - self.archw / 2 + 30), self.y(u), self.tyre / 2 - r + 12); cuts.append(coat(c, "black"))
        cuts += [coat(q, "dark") for q in getattr(self, "more", [])]; u0, u1 = self.inside; hw = X * g["w0"] - 62
        cuts.append(coat(prism("z", rounded(2 * hw, u1 - u0, 90, 4, 0, self.y((u0 + u1) / 2)), self.sill + 70, 3000), "dark"))
        body = cut(body, *cuts)
        shell, panes, glass = None, [], None
        if g.get("roof", True):
            outer, inner = self.cabin(), coat(self.cabin(self.pillar if hasattr(self, "pillar") else 34), "dark"); inner.move(0, 0, -1); holes, mid = [], self.y((g["f1"] + g["r1"]) / 2)
            skin_ = cut(coat(self.cabin(9), None), coat(self.cabin(14).move(0, 0, -1), None)); skin_.mats = None
            for w in self.windows:
                for i in (-1, 1): panes.append((w, i, prism("x", fillet([(self.y(u), z) for u, z in w["pts"]], w.get("r", 35)), i * X * .42, i * (X + 60))))
            ends = [("front", self.screen), ("rear", self.back)]
            for name, pts in ends:
                if pts: f = [(x * i, z) for i in (1, -1) for x, z in (pts if i > 0 else pts[::-1])]; panes.append(({"end": name}, 0, prism("y", fillet(f, 50), mid, mid + (1 if name == "front" else -1) * 4000)))
            shell = cut(outer, inner, *[coat(p.copy(), "black") for _, _, p in panes])
            glass = [(w, i, bare(cut(skin_, p, op="INTERSECT"))) for w, i, p in panes]
        self.body, self.shell = body, shell; self.whole = body
        for n, door in enumerate(self.doors):
            pts = [(self.y(u), z) for u, z in door["pts"]]
            for i in door.get("sides", (-1, 1)):
                mk = lambda by: prism("x", fillet(shrink(pts, by), door.get("r", 40)), i * (X - 175), i * (X + 90)); mk2 = lambda by: prism("x", fillet(shrink(pts, by), door.get("r", 40)), i * X * .42, i * (X + 90))
                side = []; part = cut(self.body, coat(mk(3.5), "dark"), op="INTERSECT"); side.append(part); self.body = cut(self.body, coat(mk(0), "black"))
                if self.shell is not None and door.get("frame", True): side.append(cut(self.shell, coat(mk2(3.5), "dark"), op="INTERSECT")); self.shell = cut(self.shell, coat(mk2(0), "black"))
                front = max(p[0] for p in pts); hx = i * (self.half(self.L / 2 - front) - 25)
                name = f"{'right' if i > 0 else 'left'} {'front' if n == 0 and len(self.doors) > 1 else 'rear' if n else ''} door".replace("  ", " ")
                with (m.slide("sliding door", (i * .09, -1, 0), door["slide"]) if "slide" in door else m.hinge(name, (hx, front - 6, 0), (0, 0, 1), i * 62)):
                    self.groups_[(n, i)] = m.now
                    m.add("paint", *side); m.add("tint", *[s for w, j, s in glass or [] if j == i and w.get("door") == n])
                    hu, hz = door["handle"]; x = self.touch(part, hu, hz, i); m.add(self.trim, box(x + i * 8, self.y(hu), hz - 14, 20, 150, 28, 6, 2)); m.add("black", box(x - i * 60, self.y(hu) + 300, hz - 120, 60, 500, 60, 15, 2))
                    if n == 0: self.mirror(i)
        m.add("paint", self.body)
        if self.shell is not None: m.add("paint", self.shell); m.add("tint", *[s for w, j, s in glass if "door" not in w])
        for u, side in zip(self.ax, ("f", "r")):
            tw = self.tw if not isinstance(self.tw, tuple) else self.tw["fr".index(side)]; td = self.tyre if side == "f" or not hasattr(self, "tyre_r") else self.tyre_r
            w = wheel(td, self.rim, tw, self.style, self.rimmat)
            for mat, s in w:
                s.move(X - tw / 2 - self.lip, self.y(u), td / 2); m.both(mat, s)
        self.fit_out()
        return self

    def touch(self, s, u, z, i):
        """How far out the surface is at this spot on the side."""
        q = s.v[(np.abs(s.v[:, 1] - self.y(u)) < 260) & (np.abs(s.v[:, 2] - z) < 130)]
        return float(i * np.abs(q[:, 0]).max()) if len(q) else i * self.half(u)

    def mirror(self, i):
        m = self.m; u, z = self.mirrors; x = self.X * self.gh["w0"]; y = self.y(u); w, h = getattr(self, "mirror_size", (150, 105)); out = self.m.w / 2
        m.add(self.mirror_mat if hasattr(self, "mirror_mat") else "black", tube([(i * (x - 20), y, z + 10), (i * (out - w * .6), y + 5, z + h * .4)], 34), cushion(i * (out - w / 2), y + 8, z, w, 85, h, 30, .05, 5)); m.add("chrome", box(i * (out - w / 2), y - 34, z + 12, w - 26, 6, h - 24, 2))

    def fit_out(self):
        """Seats, dash and wheel, as simple shapes: they're seen through glass or an open door."""
        m, (u0, u1), floor = self.m, self.inside, self.sill + 74; z = getattr(self, "seat", floor + 200); sw = min(500, self.X * .62)
        for i in (-1, 1): m.add(self.trimseat if hasattr(self, "trimseat") else "charcoal", *seat(i * self.X * .44, self.y(self.seat_u), z, sw, back=getattr(self, "seat_h", 620)))
        if self.bench: m.add(self.trimseat if hasattr(self, "trimseat") else "charcoal", cushion(0, self.y(self.seat_u + 900), z - 30, self.X * 1.56, 460, 150, 50, .1, 7), cushion(0, self.y(self.seat_u + 1130), z + 50, self.X * 1.5, 150, 480, 55, .1, 7).turn("x", 12, (0, self.y(self.seat_u + 1130), z)))
        dz = self.gh["z"] - 60; m.add("black", prism("x", fillet([(self.y(u0 + 20), dz - 260), (self.y(u0 + 20), dz + 10), (self.y(u0 + 240), dz + 20), (self.y(u0 + 360), dz - 40), (self.y(u0 + 340), dz - 260)], 30), -self.X * .84, self.X * .84), box(0, self.y(u0 + 800), floor, 200, 900, 190, 20, 2))
        m.add("black", hoop(0, 0, 0, 370, 28, "y", 28, 6).turn("x", -22).move(self.drive * self.X * .44, self.y(u0 + 480), dz + 10), cyl(self.drive * self.X * .44, self.y(u0 + 400), dz - 30, 60, 200, "y"))

    def bar(self, end, z, h, proud, wrap, mat, deep=60, drop=None, r=None, bevelled=12):
        """A bumper or trim that wraps round the front or back."""
        sgn = 1 if end == "front" else -1; us = np.r_[np.linspace(wrap, self.nose if end == "front" else self.tail, 4)[:-1], (self.nose if end == "front" else self.tail) * (1 - np.sin(np.linspace(0, math.pi / 2, 7)))]
        side = [(self.half(u if end == "front" else self.L - u), sgn * (self.L / 2 - u)) for u in us]; path = side + [(-x, y) for x, y in side[::-1]]
        b = bevelled; sec = [(-deep, z), (proud - b, z), (proud, z + b), (proud, z + h - b), (proud - b, z + h), (-deep, z + h)]
        if end == "front": sec = [(o, q) for o, q in sec]
        s = sweep(path, sec if end != "front" else sec, smooth=35)
        # Outward is to the right when going round the back.
        if end == "rear": s = sweep(path, [(-o, q) for o, q in sec], smooth=35)
        self.m.add(mat, s); return s

    def lines(self, pts, along=(0, 0, -1), mirror=True, on=None):
        s = seam(on or self.body, pts, along)
        if s is not None: (self.m.both if mirror else self.m.add)("black", s)

    def side(self):
        """Finds how far out the body is, from the side, at any (y, z)."""
        if not hasattr(self, "tree"):
            bm = to_bm(self.whole); bmesh.ops.triangulate(bm, faces=bm.faces); self.tree = BVHTree.FromBMesh(bm); bm.free()
        def at(y, z):
            h = self.tree.ray_cast(Vector((3000, y, z)), Vector((-1, 0, 0))); return h[0][0] if h[0] is not None else None
        return at

    def lips(self, mat="paint", wide=26, out=14):
        """Arch edges, standing a little proud of the body."""
        at = self.side()
        for u in self.ax:
            r = self.tyre / 2 * self.arch; c = (self.y(u), self.tyre / 2 + 12); rings = []
            for t in np.linspace(math.radians(-14), math.radians(194), 28):
                e = (math.cos(t), math.sin(t)); y, z = c[0] + e[0] * (r + wide), c[1] + e[1] * (r + wide); x = at(y, z)
                if x is None or z < self.at(self.under, self.L / 2 - y) + 20: continue
                rings.append([(x - 30, c[0] + e[0] * (r - 2), c[1] + e[1] * (r - 2)), (x + out, c[0] + e[0] * (r - 2), c[1] + e[1] * (r - 2)), (x + out, c[0] + e[0] * (r + wide * .45), c[1] + e[1] * (r + wide * .45)), (x - 3, y, z), (x - 30, y, z)])
            if len(rings) > 2: self.m.both(mat, loft(rings, smooth=45))

    def strip(self, z, h, u0, u1, mat, proud=10):
        """A trim strip along the side. Where it crosses a door it belongs to the door."""
        at = self.side(); spans = []; stops = [u0]
        for n, d in enumerate(self.doors):
            us = [p[0] for p in d["pts"] if p[1] < 1000]; lo, hi = min(us), max(us); spans.append((lo, hi, n))
        def piece(a, b):
            n = max(2, int((b - a) / 160) + 1); rings = []
            for u in np.linspace(a, b, n):
                lo, hi = at(self.y(u), z + 2), at(self.y(u), z + h - 2)
                if lo is None or hi is None: continue
                y = self.y(u); rings.append([(lo - 12, y, z), (lo + proud - 3, y, z), (lo + proud, y, z + 4), (hi + proud, y, z + h - 4), (hi + proud - 3, y, z + h), (hi - 12, y, z + h)])
            return loft(rings, smooth=30) if len(rings) > 1 else None
        at_ = u0
        for lo, hi, n in sorted(spans):
            if lo > at_ and lo < u1: self.m.both(mat, piece(at_, lo - 3))
            a, b = max(lo + 3, u0), min(hi - 3, u1)
            if b > a:
                p = piece(a, b); was = self.m.now
                for i, q in ((1, p), (-1, p.mirror("x"))): self.m.now = self.groups_[(n, i)]; self.m.add(mat, q)
                self.m.now = was
            at_ = max(at_, hi + 3)
        if at_ < u1: self.m.both(mat, piece(at_, u1))

    def plate(self, end, z, w=520, h=110, off=4):
        s = 1 if end == "front" else -1; self.m.add("light" if end == "front" else "yellow", box(0, s * (self.L / 2 + off), z, w, 10, h, 3)); self.m.add("black", box(0, s * (self.L / 2 + off + 5.5), z + h * .25, w * .8, 2, h * .5, 0).no_ink())


def shrink(pts, by):
    """An outline drawn in by so much on every side."""
    if not by: return pts
    P = np.array(pts, float); n = len(P); area = sum(P[i][0] * P[(i + 1) % n][1] - P[(i + 1) % n][0] * P[i][1] for i in range(n)); s = 1 if area > 0 else -1; out = []
    for i in range(n):
        a, b = P[i] - P[i - 1], P[(i + 1) % n] - P[i]; a /= np.linalg.norm(a); b /= np.linalg.norm(b); na, nb = np.array([-a[1], a[0]]) * s, np.array([-b[1], b[0]]) * s; k = na + nb; out.append(tuple(P[i] + k / (1 + na @ nb) * by))
    return out


def seat(x, y, z, w, back=620, d=520):
    return [cushion(x, y, z - 20, w, d, 170, 55, .1, 7), cushion(x, y - d * .48, z + 60, w, 150, back, 60, .08, 7).turn("x", 14, (x, y - d * .48, z + 60)), cushion(x, y - d * .48 - back * .24 - 12, z + 60 + back * .97, w * .55, 90, 170, 40, .1, 5)]


def wheel(dia, rim, tw, style, mat="alu"):
    """Lying on its side at the origin, outer face towards +x. Returns (material, shape) pairs."""
    R, r, h = dia / 2, rim / 2, tw / 2; out = []
    t = lathe(0, 0, 0, [(r - 4, -h + 8), (r + 8, -h + 2), (R - 34, -h), (R - 10, -h + 14), (R, -h + 34), (R, h - 34), (R - 10, h - 14), (R - 34, h), (r + 8, h - 2), (r - 4, h - 8), (r - 10, h - 30), (r - 10, -h + 30), (r - 4, -h + 8)], 40, 40)
    
    out.append(("rubber", t))
    out.append((mat, lathe(0, 0, 0, [(r - 2, h - 10), (r - 2, h - 3), (r - 12, h - 2), (r - 20, h - 12), (r - 24, h - 60), (r - 24, -h + 12), (r - 12, -h + 12), (r - 12, h - 30), (r - 2, h - 10)], 40, 40)))
    face = h - 20; hub = []
    out.append(("iron", lathe(0, 0, 0, [(0, h - 110), (r * .68, h - 110), (r * .68, h - 98), (r * .3, h - 96), (0, h - 96)], 32))); out.append(("black", lathe(0, 0, 0, [(r - 26, -h + 20), (r - 26, -h + 26), (0, -h + 26), (0, -h + 20)], 32).no_ink()))
    def spoke(a, w0, w1, z0=face - 6, z1=face - 4, deep=22, skew=0, r0=.16, r1=.93):
        p = [(-w0 / 2, r * r0), (w0 / 2, r * r0), (w1 / 2 + skew, r * r1), (-w1 / 2 + skew, r * r1)]; s = prism("z", p, 0, deep, 3, 1); s.each(lambda v: np.c_[v[:, 0], v[:, 1], v[:, 2] - deep + z0 + (z1 - z0) * (v[:, 1] - r * r0) / (r * (r1 - r0))]); return s.turn("z", a)
    def ring(r0, r1, z, t): return lathe(0, 0, 0, [(r1 * r, z - t), (r1 * r, z - 2), (r1 * r - 4, z), (r0 * r + 4, z), (r0 * r, z - 2), (r0 * r, z - t), (r1 * r, z - t)], 40)
    if style == "basket":
        for k in range(15): out += [(mat, spoke(k * 24, 13, 13, face - 2, face - 10, 16, 42)), (mat, spoke(k * 24, 13, 13, face - 2, face - 10, 16, -42))]
        hub = [(mat, cyl(0, 0, face - 26, r * .46, 28, r=5))]
    elif style == "five":
        out += [(mat, spoke(k * 72, r * .3, r * .5, face, face - 14, 34)) for k in range(5)]; hub = [(mat, cyl(0, 0, face - 30, r * .5, 32, r=6))]
    elif style == "star":
        out += [(mat, spoke(k * 72, r * .24, r * .34, face - 22, face - 6, 34, r0=.1)) for k in range(5)]; hub = [(mat, cyl(0, 0, face - 50, r * .42, 30, r=6))]
    elif style == "fuchs":
        out += [(mat, spoke(k * 72, r * .2, r * .62, face - 4, face - 16, 20, r1=.9)) for k in range(5)]; hub = [(mat, cyl(0, 0, face - 30, r * .42, 30, r=8))]
    elif style == "holes":
        d = lathe(0, 0, 0, [(0, face - 24), (r * .96, face - 30), (r * .96, face - 14), (r * .9, face - 6), (r * .6, face - 2), (0, face)], 48); hs = [cyl(r * .76 * math.cos(a), r * .76 * math.sin(a), face - 60, r * .17, 90, r=0, seg=10) for a in np.linspace(0, 2 * math.pi, 15, endpoint=False)]
        out.append((mat, cut(d, *hs))); hub = []
    elif style == "steel":
        d = lathe(0, 0, 0, [(0, face - 60), (r * .96, face - 30), (r * .96, face - 14), (r * .82, face - 20), (r * .62, face - 44), (r * .42, face - 30), (r * .3, face - 16), (0, face - 16)], 48); hs = [cyl(r * .72 * math.cos(a), r * .72 * math.sin(a), face - 90, r * .19, 120, r=0, seg=12) for a in np.linspace(0, 2 * math.pi, 8, endpoint=False)]
        out.append((mat, cut(d, *hs))); hub = []
    elif style == "six":
        out += [(mat, spoke(k * 60, r * .3, r * .38, face - 10, face - 8, 34)) for k in range(6)]; hub = [(mat, cyl(0, 0, face - 40, r * .55, 32, r=6))]
    else:
        n = int(style); out += [(mat, spoke(k * 360 / n, 26, 20, face - 6, face - 12, 24)) for k in range(n)]; hub = [(mat, cyl(0, 0, face - 30, r * .4, 28, r=6))]
    out += hub; out.append(("dark", cyl(0, 0, face - 4, r * .28, 10, r=3)))
    return [(a, s.turn("y", 90)) for a, s in out]


# ------------------------------------------------------------------ the real ones

@model("car-e30")
def e30(m):
    c = Car(m, L=4325, W=1645, H=1380, wb=2570, fo=745, tyre=610, tw=195, rim=366, style="basket", rimmat="alu", trim="black", sill=215, drive=1,
        deck=[(0, 700), (60, 742), (700, 838), (1330, 905), (1500, 925), (3150, 925), (3560, 905), (4200, 880), (4325, 850)], under=[(0, 330), (420, 235), (700, 225), (3800, 235), (4325, 360)],
        plan=[(0, .93), (350, .97), (900, .995), (2000, 1), (3500, .99), (4000, .97), (4325, .94)], low=100, tum=34, topin=34, shoulder=46, rsh=26, crown=26, nose=70, tail=70,
        gh=dict(z=915, f0=1290, f1=1870, r0=3560, r1=3040, w0=.93, w1=.70), inside=(1440, 3330), screen=[(600, 965), (510, 1306)], back=[(570, 955), (480, 1290)], ghr=52, rc=130, bow=70, bowr=70,
        windows=[dict(door=0, pts=[(1700, 938), (2000, 1302), (2490, 1312), (2510, 938)]), dict(pts=[(2585, 938), (2570, 1312), (2960, 1300), (3290, 938)], r=45)],
        doors=[dict(pts=[(1520, 330), (1520, 925), (1620, 925), (1945, 1322), (2540, 1330), (2555, 925), (2590, 330)], handle=(2440, 820), r=30)], mirrors=(1760, 925), seat_u=2250)
    c.build(); y = c.y; F = y(0); m.colours = {"paint": 0x9b1c1f}
    # Front: four round lamps in a dark panel, either side of two upright grilles.
    m.add("black", box(0, F - 8, 560, 1480, 40, 170, 8, 2)); m.add("paint", box(0, F - 10, 722, 1500, 50, 26, 8, 2))
    for i in (-1, 1):
        for x in (380, 590):
            m.add("chrome", cyl(i * x, F + 6, 570, 148, 30, "y", 4)); m.add("headlight", lathe(0, 0, 0, [(0, 0), (66, 0), (64, 8), (40, 18), (0, 22)], 28).turn("x", -90).move(i * x, F + 20, 644))
        m.add("chrome", slab_y(i * 62, F + 14, 560, 106, 30, 172, 22)); m.add("black", slab_y(i * 62, F + 22, 568, 88, 30, 156, 18)); m.add("dark", *[box(i * 62 + x, F + 36, 574, 5, 8, 144, 1).no_ink() for x in rows(8, 84)])
        m.add("amber", box(i * 600, F + 34, 436, 200, 12, 46, 6, 2)); m.add("black", *[box(i * 250 + x, F + 12, 570, 6, 10, 150, 0).no_ink() for x in rows(9, 170)])
        m.add("tail", box(i * 590, -F - 2, 640, 290, 26, 130, 10, 2)); m.add("amber", box(i * 690, -F - 6, 706, 84, 24, 58, 6, 2)); m.add("light", box(i * 480, -F - 8, 648, 66, 22, 54, 4, 2).no_ink())
    c.bar("front", 395, 130, 30, 370, "paint"); c.bar("front", 470, 44, 40, 375, "black", 20, bevelled=6); c.bar("rear", 400, 140, 30, 600, "paint"); c.bar("rear", 482, 44, 40, 605, "black", 20, bevelled=6); m.add("dark", box(0, F - 6, 330, 1240, 60, 74, 10, 2))
    c.plate("front", 400, off=46); c.plate("rear", 640, off=4); c.lips(out=8, wide=20)
    c.strip(505, 34, 1110, 2950, "black"); m.add("steel", *[cyl(x, -F - 6, 338, 48, 190, "y") for x in (-500, -430)])
    c.lines([(640, y(60), 0), (700, y(1290), 0)]); c.lines([(-700, y(1300), 0), (0, y(1240), 0), (700, y(1300), 0)], mirror=False); c.lines([(700, y(3600), 0), (690, y(4250), 0)]); c.lines([(-690, y(3640), 0), (690, y(3640), 0)], mirror=False)
    m.add("black", *[box(x, y(1400), 926, 560, 14, 12, 3).turn("z", -6, (x, y(1400), 0)) for x in (-250, 330)])


def slab_y(x, y, z, w, d, h, r):
    """An upright plate facing the front, its corners rounded."""
    return bevel(prism("y", rounded(w, h, r, 5, x, z + h / 2), y - d / 2, y + d / 2), 3, 1, 60)


@model("car-land-cruiser")
def lc80(m):
    c = Car(m, L=4820, W=1930, H=1830, wb=2850, fo=880, tyre=790, tw=265, rim=412, style="six", rimmat="alu", trim="black", sill=430, drive=1, arch=1.16, archw=300,
        deck=[(0, 985), (90, 1055), (700, 1128), (1330, 1165), (1500, 1180), (4700, 1180), (4820, 1150)], under=[(0, 560), (500, 480), (4200, 470), (4820, 560)],
        plan=[(0, .93), (400, .97), (1000, 1), (4300, 1), (4820, .965)], low=110, tum=40, topin=44, shoulder=60, rsh=34, crown=30, nose=110, tail=60, lip=22,
        gh=dict(z=1170, f0=1400, f1=1830, r0=4800, r1=4640, w0=.945, w1=.80), inside=(1560, 4640), screen=[(740, 1222), (655, 1716)], back=[(700, 1235), (630, 1690)], ghr=58, rc=110, bow=70, bowr=25,
        windows=[dict(door=0, pts=[(1830, 1205), (2070, 1715), (2530, 1720), (2540, 1205)]), dict(door=1, pts=[(2690, 1205), (2680, 1720), (3340, 1718), (3420, 1205)]), dict(pts=[(3560, 1210), (3500, 1715), (4480, 1705), (4540, 1210)], r=50)],
        doors=[dict(pts=[(1610, 560), (1610, 1180), (1730, 1180), (1985, 1738), (2600, 1745), (2612, 560)], handle=(2490, 1060), r=34), dict(pts=[(2625, 560), (2613, 1745), (3400, 1742), (3470, 1180), (3400, 900), (3250, 560)], handle=(3340, 1060), r=34)], mirrors=(1900, 1190), mirror_size=(180, 200), seat_u=2450, seat=800, seat_h=640)
    c.build(); y = c.y; F = y(0); m.colours = {"paint": 0xdedbd2, "paint2": 0x8b8d8c}
    m.add("dark", box(0, F - 10, 800, 1720, 50, 190, 14, 2)); m.add("chrome", box(0, F + 16, 812, 900, 16, 168, 12, 2)); m.add("black", box(0, F + 22, 824, 872, 12, 144, 8, 2)); m.add("steel", *[box(0, F + 28, z, 866, 10, 12, 2) for z in (848, 884, 920)])
    for i in (-1, 1):
        m.add("chrome", box(i * 615, F + 10, 812, 290, 24, 168, 10, 2)); m.add("headlight", box(i * 615, F + 20, 822, 268, 18, 148, 12, 3)); m.add("amber", box(i * 838, F - 30, 812, 130, 90, 168, 14, 3))
        m.add("tail", box(i * 840, -F + 4, 860, 170, 40, 300, 12, 2)); m.add("amber", box(i * 840, -F - 8, 1060, 150, 24, 84, 6, 2).no_ink()); m.add("light", box(i * 840, -F - 8, 880, 150, 24, 60, 6, 2).no_ink())
        m.add("steel", tube([(i * 690, y(2000), 1838), (i * 690, y(4500), 1838)], 34)); m.add("black", *[box(i * 690, y(u), 1795, 50, 90, 46, 8) for u in (2050, 2850, 3650, 4450)])
        m.add("black", box(i * 890, y(2460), 470, 200, 1750, 50, 14, 2)); m.add("steel", box(i * 905, y(2460), 520, 130, 1700, 8, 2))
    c.bar("front", 560, 190, 50, 380, "paint2", bevelled=26); c.bar("front", 640, 50, 60, 385, "black", 20, bevelled=10); c.bar("rear", 560, 180, 50, 480, "paint2", bevelled=26); c.lips("paint2", 74, 30)
    m.add("amber", *[box(i * 640, F + 58, 690, 190, 14, 50, 6) for i in (-1, 1)]); c.plate("front", 600, off=70); c.plate("rear", 870, 520, 110, 14)
    c.strip(770, 90, 1380, 3220, "black", 16); c.strip(580, 186, 1420, 3190, "paint2", 8)
    m.add("black", tube([(-930, y(1240), 1180), (-935, y(1260), 1300), (-905, y(1640), 1420), (-838, y(1835), 1790)], 60, 80), cyl(-838, y(1835), 1770, 110, 60, r=12), box(-838, y(1780), 1772, 90, 90, 58, 14, 2))
    c.lines([(770, y(100), 0), (800, y(1400), 0)]); c.lines([(-800, y(1400), 0), (800, y(1400), 0)], mirror=False); c.lines([(-800, 0, 1205), (800, 0, 1205)], (0, 1, 0), False)
    m.add("black", *[box(x, y(1500), 1184, 620, 14, 12, 3).turn("z", -5, (x, y(1500), 0)) for x in (-300, 380)], box(0, -F - 10, 1120, 360, 20, 36, 8))
