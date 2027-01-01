"""Racks filled with servers, and the small homelab boxes."""
from parts import *
U = 44.45


def lights(m, x, y, z, n, step=9, mats=("led", "led", "amber")):
    for k in range(n): m.add(mats[k % len(mats)], box(x + k * step, y, z, 4, 2, 4, 0).no_ink())


def chassis(m, z, u, f, d, mat="powder", face="iron", ears=True):
    """One box in a rack; its face is at y = f. Returns its height."""
    h = u * U - 1.5; m.add(mat, box(0, f - d / 2 - 3, z, 438, d - 6, h, 1)); m.add(face, box(0, f - 3, z, 482 if ears else 440, 6, h, 1))
    m.add("steel", *[cyl(i * 232, f + 1, z + q, 7, 3, "y", 0).no_ink() for i in (-1, 1) for q in (6, h - 13)])
    return h


def bay(m, x, z, w, h, f, tall=False, mat="dark"):
    m.add(mat, box(x, f + 4, z, w - 3, 10, h - 3, 1.5)); m.add("steel", box(x - w * .05, f + 10, z + h * .3, w * .62, 4, h * .22, 1) if not tall else box(x, f + 10, z + h * .18, w * .3, 4, h * .6, 1)); m.add("led", box(x + w * .4, f + 9.5, z + h * .65, 4, 1, 4, 0).no_ink() if not tall else box(x, f + 9.5, z + h * .86, 4, 1, 4, 0).no_ink())


def cables(m, z0, z1, f, rng, n=14, xs=None):
    cols = ["blue", "teal", "yellow", "dark", "light"]
    for x in (xs or rows(n, 380)):
        x2 = x + rng.uniform(-16, 16); k = rng.uniform(30, 46); s = tube(smooth_path([(x, f, z0), (x, f + k, z0), (x2, f + k, z1), (x2, f, z1)], 22, 3), 5.5, seg=6); m.add(cols[int(rng.integers(5))], s)


def kit_(m, z, kind, f, deep, rng, state):
    u = {"ups": 3, "ups2": 2, "disks": 4, "gpu": 4, "s2": 2, "s1": 1, "blank": 1, "shelf": 2, "patch": 1, "switch": 1, "router": 1, "brush": 1, "pdu": 1, "kvm": 1}[kind]; h = u * U - 1.5; d = min(deep, {"switch": 300, "patch": 90, "router": 260, "brush": 60, "blank": 12, "pdu": 120, "shelf": 380, "kvm": 400}.get(kind, 700))
    if kind == "blank": m.add("powder", box(0, f - 2, z, 482, 4, h, 1)); return u
    if kind == "brush": m.add("powder", cut(box(0, f - 2, z, 482, 6, h, 1), box(0, f, z + 14, 400, 30, 14, 0))); m.add("rubber", box(0, f - 6, z + 13, 402, 8, 16, 0)); return u
    if kind == "shelf":
        m.add("powder", box(0, f - d / 2, z, 440, d, 4, 1), box(0, f - 2, z, 482, 4, 30, 1), *[box(i * 219, f - d / 2, z, 2, d, 60, 0) for i in (-1, 1)])
        for k, x in enumerate((-140, 0, 140)): m.add("dark" if k != 1 else "steel", box(x, f - 90, z + 5, 117, 112, 38, 10, 3)); lights(m, x + 34, f - 33.5, z + 20, 1)
        return u
    chassis(m, z, u, f, d)
    if kind in ("ups", "ups2"):
        m.add("dark", *[box(-110, f + 1, z + q, 220, 4, 4, 0) for q in np.linspace(14, h - 18, 4 if u == 2 else 7)]); m.add("black", box(120, f + 2, z + h / 2 - 28, 150, 6, 56, 3)); m.add("picture", box(96, f + 5.5, z + h / 2 - 20, 78, 1, 40, 0)); m.add("steel", cyl(174, f + 5, z + h / 2 - 10, 20, 5, "y"))
    elif kind == "disks":
        for i in range(6):
            for j in range(4): bay(m, -215 + 71.5 * (i + .5), z + 3 + 43 * j, 71, 43, f)
    elif kind == "gpu":
        m.add("dark", box(-70, f + 1, z + 12, 260, 4, h - 24, 2)); m.add("steel", *[box(-70, f + 4, z + q, 250, 2, 5, 0) for q in np.linspace(20, h - 30, 12)]); [bay(m, 150, z + 12 + 38 * j, 130, 38, f) for j in range(4)]; m.add("steel", handle(-218, f, z + h / 2, 120, up=True), handle(218, f, z + h / 2, 120, up=True))
    elif kind == "s2":
        for i in range(4):
            for j in range(3): bay(m, -205 + 103 * (i + .5), z + 3 + 27.6 * j, 102, 27.6, f)
        m.add("steel", cyl(219, f + 3, z + h / 2, 12, 5, "y")); lights(m, 212, f + 1, z + 14, 1)
    elif kind == "s1":
        [bay(m, -205 + 78 * (i + .5), z + 6, 77, 30, f) for i in range(4)]; m.add("dark", *[box(145 + q, f + 1, z + 8, 6, 3, 28, 0).no_ink() for q in rows(9, 110)]); m.add("steel", cyl(219, f + 3, z + 15, 12, 5, "y"))
    elif kind in ("switch", "patch"):
        m.add("steel" if kind == "switch" else "powder", box(0, f - 1, z, 482, 6, h, 1)); two = kind == "switch"; zs = (z + 7, z + 23) if two else (z + 14,); m.add("black", *[box(x, f + 2.2, q, 12, 2, 11, 0).no_ink() for x in rows(24, 372, -14) for q in zs])
        if two: m.add("black", *[box(200, f + 2.2, q, 16, 2, 11, 0) for q in zs]); m.add("led", *[box(x + 5, f + 3, z + 20, 3, 1, 1.6, 0).no_ink() for x in rows(24, 372, -14)])
        else: m.add("light", *[box(x, f + 2.3, z + 31, 60, 1, 5, 0).no_ink() for x in rows(6, 372, -14)])
        if state.get("patch") and kind != state["patch"][1]: cables(m, state["patch"][0], z + 20, f + 2, rng)
        state["patch"] = (z + 20, kind) if kind != (state.get("patch") or (0, 0))[1] or 1 else None
        if state.get("pair"): state["patch"] = None; state["pair"] = False
        else: state["pair"] = True
    elif kind == "router": m.add("black", *[box(x, f + 1, z + 15, 14, 3, 13, 0).no_ink() for x in rows(8, 180, -80)]); m.add("picture", box(120, f + 1, z + 10, 46, 2, 24, 0)); lights(m, 170, f + 1, z + 20, 3)
    elif kind == "pdu": m.add("light", *[box(x, f + 1, z + 10, 30, 4, 24, 2) for x in rows(8, 360)]); m.add("red", box(205, f + 2, z + 14, 14, 5, 18, 1))
    elif kind == "kvm": m.add("steel", handle(0, f, z + 20, 220)); lights(m, 190, f + 1, z + 20, 2)
    return u


FILL = {
    "full-rack-42u": ["ups", "ups", "disks", "disks", "gpu", "s2", "s2", "s2", "s2", "s1", "s1", "s1", "kvm", "shelf", "gpu", "brush", "patch", "switch", "brush", "router", "pdu"],
    "full-rack-24u": ["ups", "disks", "gpu", "s2", "s2", "s1", "s1", "brush", "shelf", "patch", "switch", "router", "pdu"],
    "full-rack-18u": ["ups2", "disks", "s2", "s2", "s1", "s1", "shelf", "patch", "switch", "router", "pdu"],
    "full-rack-12u": ["ups2", "disks", "s2", "s1", "patch", "switch", "router"],
    "full-rack-open-25u": ["ups", "disks", "gpu", "s2", "s2", "s1", "s1", "shelf", "brush", "patch", "switch", "router", "pdu"],
    "full-rack-open-12u": ["ups2", "disks", "s2", "s1", "patch", "switch", "router"],
    "full-rack-wall-9u": ["ups2", "brush", "shelf", "patch", "switch", "router", "pdu"],
}


@model("full-rack-42u", "full-rack-24u", "full-rack-18u", "full-rack-12u")
def rack(m):
    w, d, h = m.w, m.d, m.h; rng = np.random.default_rng(1); f = d / 2 - 70; z0 = 100
    m.add("powder", box(0, 0, 24, w, d - 6, 66, 3), box(0, 0, h - 50, w, d - 6, 50, 3), *[box(i * (w / 2 - 20), j * (d / 2 - 26), 88, 38, 40, h - 136, 2) for i, j in corners(2, 2)], *[box(i * (w / 2 - 5), -4, 92, 7, d - 100, h - 146, 1) for i in (-1, 1)], *[box(i * 246, j, 90, 28, 20, h - 140, 1) for i in (-1, 1) for j in (f - 12, -d / 2 + 110)]); m.add("dark", *[box(i * 241, f - 1.5, 90 + k, 7, 2, 7, 0).no_ink() for i in (-1, 1) for k in np.arange(16, h - 150, U / 1.5)])
    m.add("rubber", *[cyl(i, j, 0, 50, 26) for i, j in corners(w - 90, d - 90)])
    m.add("dark", *[cyl(x, 0, h - 3, 124, 3, r=0) for x in rows(3, w * .78)]); m.add("steel", *[hoop(x, 0, h - 1.5, q, 3) for x in rows(3, w * .78) for q in (120, 84, 46)])
    z = z0; st = {}
    for k in FILL[m.id]: z += kit_(m, z, k, f, d - 190, rng, st) * U
    with m.hinge("front door", (-w / 2 + 4, d / 2 - 16, 0), (0, 0, 1), 115): m.add("powder", cut(box(0, d / 2 - 12, 92, w - 6, 20, h - 146, 2), box(0, d / 2 - 12, 140, w - 90, 60, h - 242, 0))); m.add("tint", box(0, d / 2 - 12, 136, w - 84, 5, h - 234, 0)); m.add("steel", box(w / 2 - 26, d / 2 + 1, h / 2 - 60, 20, 8, 130, 3))
    with m.hinge("back door", (w / 2 - 4, -d / 2 + 12, 0), (0, 0, 1), 115): m.add("powder", box(0, -d / 2 + 11, 92, w - 6, 16, h - 146, 2)); m.add("dark", *[box(x, -d / 2 + 2.4, 150, 3, 1, h - 270, 0).no_ink() for x in rows(36, w - 110)])
    with m.hinge("side panel", (w / 2 - 2, 0, 92), (0, 1, 0), 0.01) if 0 else m.slide("side panel", (1, 0, 0), 0.01) if 0 else _still(): pass


from contextlib import contextmanager as _cm
@_cm
def _still(): yield


@model("full-rack-open-25u", "full-rack-open-12u")
def orack(m):
    w, d, h = m.w, m.d, m.h; rng = np.random.default_rng(2); big = h > 900; z0 = 62 if big else 42; f = d / 2 - 2; m.add("powder", *[box(i * 250, j * (d / 2 - 26), 20, 32, 46, h - 20, 2) for i, j in corners(2, 2)], *[box(i * (w / 2 - 20), 0, 20, 38, d, 30, 2) for i in (-1, 1)], *[box(i * 250, 0, h - 30, 32, d - 90, 28, 2) for i in (-1, 1)], *[box(0, j * (d / 2 - 26), q, 470, 40, 26, 2) for j in (-1, 1) for q in (22, h - 28)]); m.add("dark", *[box(i * 241, d / 2 - 2.6, k, 7, 1.4, 7, 0).no_ink() for i in (-1, 1) for k in np.arange(z0 + 16, h - 50, U / 1.5)])
    [put(m, [("rubber", cyl(i, j, 0, 40, 20, r=5))]) for i, j in corners(w - 60, d - 40)]; z = z0; st = {}
    for k in FILL[m.id]: z += kit_(m, z, k, f - 12, d - 60, rng, st) * U


@model("full-rack-wall-9u")
def wrack(m):
    w, d, h = m.w, m.d, m.h; rng = np.random.default_rng(3); m.add("powder", *shell(0, -8, 0, w, d - 16, h, 14), *[box(i * 250, d / 2 - 70, 14, 24, 20, h - 28, 1) for i in (-1, 1)]); m.add("dark", cyl(0, 0, h - 1, 130, 2, r=0)); z = 45; st = {}
    for k in FILL[m.id]: z += kit_(m, z, k, d / 2 - 62, 330, rng, st) * U
    with m.hinge("door", (-w / 2 + 3, d / 2 - 14, 0), (0, 0, 1), 110): m.add("powder", cut(box(0, d / 2 - 8, 2, w - 4, 14, h - 4, 2), box(0, d / 2 - 8, 40, w - 80, 60, h - 80, 0))); m.add("tint", box(0, d / 2 - 8, 36, w - 74, 4, h - 72, 0)); m.add("steel", cyl(w / 2 - 20, d / 2 - 2, h / 2, 16, 5, "y"))


@model("rack-10in")
def mini(m):
    rng = np.random.default_rng(3); m.add("alu", *[box(i, j, 0, 18, 18, 400, 2) for i, j in corners(262, 242)], *[box(0, j * 121, z, 244, 16, 14, 1) for j in (-1, 1) for z in (0, 386)]); m.add("powder", box(0, 0, 386, 250, 230, 5), box(0, 0, 8, 250, 230, 5)); f = 126
    for z, h, k in ((24, 42, "sw"), (68, 42, "patch"), (116, 84, "pis"), (206, 42, "mini"), (252, 42, "mini"), (300, 80, "nas")):
        m.add("powder", box(0, f - 2, z, 254, 4, h, 1))
        if k == "sw" or k == "patch": m.add("steel" if k == "sw" else "powder", box(0, f - 60, z + 4, 220, 110, h - 8, 2)); m.add("black", *[box(x, f + .6, z + 14, 13, 2, 12, 0).no_ink() for x in rows(8, 190)])
        if k == "patch": cables(m, 24 + 20, z + 20, f + 1, rng, xs=rows(8, 190))
        if k == "pis": m.add("steel", *[box(x, f + 2, z + 10, 34, 4, 62, 2) for x in rows(5, 220)]); m.add("black", *[box(x + 6, f + 4.4, z + 20, 14, 1, 14, 0).no_ink() for x in rows(5, 220)]); m.add("led", *[box(x - 8, f + 4.4, z + 60, 3, 1, 3, 0).no_ink() for x in rows(5, 220)])
        if k == "mini": m.add("black", box(0, f - 86, z + 3, 180, 170, 35, 4)); m.add("dark", box(0, f + 1, z + 6, 176, 4, 30, 2)); lights(m, 60, f + 3, z + 20, 2)
        if k == "nas": [bay(m, x, z + 6, 48, 68, f, True) for x in rows(4, 200)]; m.add("powder", box(0, f - 90, z, 210, 170, 76, 2))


@model("ups-tower")
def ups(m): m.add("black", box(0, -4, 0, 170, 432, 226, 14, 3)); m.add("dark", box(0, 210, 8, 156, 14, 208, 10, 3)); m.add("picture", box(0, 217.5, 140, 84, 1.6, 48, 1)); m.add("steel", *[cyl(x, 219, 96, 20, 4, "y") for x in (-32, 0, 32)]); m.add("dark", *[box(i * 85, y, 40, 1.6, 5, 90, 0).no_ink() for i in (-1, 1) for y in rows(12, 180, -80)]); m.add("rubber", *[cyl(i, j, 0, 20, 4, r=0) for i, j in corners(130, 380)])


@model("synology-4bay", "nas-8bay")
def nas(m):
    n = 4 if m.id[0] == "s" else 8; w, d, h = m.w, m.d, m.h; m.add("black", box(0, -6, 0, w, d - 14, h, 5, 2)); f = d / 2 - 12; pw = (w - 42) / n
    for k in range(n):
        x = -w / 2 + 8 + pw * (k + .5)
        with m.slide("drive", (0, 1, 0), 120): m.add("dark", box(x, f + 5, 14, pw - 3, 10, h - 32, 2)); m.add("iron", box(x, f + 10.6, 24, pw - 16, 2, h - 58, 1)); m.add("steel", box(x, f - 62, 20, pw - 12, 124, h - 44, 1))
    lights(m, w / 2 - 20, f + 1, 40, 1); m.add("led", *[box(w / 2 - 18, f + 1, 60 + 12 * k, 5, 1.5, 4, 0).no_ink() for k in range(4)]); m.add("steel", cyl(w / 2 - 17, f + 2, h - 36, 14, 4, "y")); m.add("dark", *[cyl(x, -d / 2 + 1, h / 2 - 42, 84, 2, "y", 0) for x in rows(2, w * .9)])


@model("mini-pc")
def minipc(m): m.add("steel", slab(0, 0, 2, 117, 112, 30, 14, 3)); m.add("black", slab(0, 0, 32, 117, 112, 8, 14, 3)); m.add("black", *[box(x, 56, 12, 13, 1.6, 6, 1) for x in (-34, -14)], cyl(8, 56, 12, 6, 1.5, "y", 0)); m.add("led", cyl(36, 56, 10, 9, 1.5, "y", 0)); m.add("rubber", slab(0, 0, 0, 90, 86, 3, 10, 0))


@model("tiny-pc")
def tiny(m): m.add("black", box(0, 0, 0, 179, 180, 35, 3, 2)); m.add("dark", box(0, 90, 3, 172, 3, 29, 1), *[box(x, 91.5, 6, 2, 1, 23, 0).no_ink() for x in rows(16, 90, 30)]); m.add("steel", *[box(x, 91.6, 12, 14, 1, 7, 0) for x in (-70, -50)]); m.add("led", cyl(-30, 91.5, 12, 9, 1, "y", 0)); m.add("red", box(-76, 91.6, 24, 14, .8, 4, 0).no_ink())


@model("pi")
def pi(m): m.add("red", slab(0, 0, 0, 95, 70, 18, 8, 2)); m.add("white", slab(0, 0, 18, 95, 70, 12, 8, 3)); m.add("steel", *[box(x, 34, 6, 15, 3, 14, 0) for x in (-28, -8, 14)]); m.add("dark", *[box(-47, y, 8, 2, 9, 5, 1) for y in (-18, 0, 14)]); m.add("red", cyl(0, 0, 29.4, 18, .8, r=0))


@model("router")
def router(m):
    m.add("black", slab(0, 0, 6, 240, 150, 34, 24, 8)); m.add("dark", *[box(x, 0, 39, 3, 90, 2, 0).no_ink() for x in rows(14, 180)]); m.add("rubber", *[cyl(i, j, 0, 16, 7, r=0) for i, j in corners(190, 100)]); lights(m, -40, 74.5, 20, 6, 16, ("led",))
    for x, a in ((-95, -10), (-32, -3), (32, 3), (95, 10)): m.add("black", box(x, -62, 30, 16, 9, 150, 4, 2).turn("y", a, (x, -62, 30)))


@model("access-point")
def ap(m): m.add("white", lathe(0, 0, 0, [(0, 0), (60, 0), (98, 6), (110, 20), (108, 30), (70, 43), (0, 48)], 56, 60)); m.add("led", hoop(0, 0, 43.5, 66, 3, tall=3)) if 0 else m.add("blue", hoop(0, 0, 44, 70, 3, tall=4).no_ink())
