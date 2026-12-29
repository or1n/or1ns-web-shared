"""Kitchen, bathroom, laundry, radiator and rack builders for the 3D library (Kit millimetres, front at y = 0).

Generic: everything comes from the piece record (size, material, z, generic name words).
"""
import math

# ---------------------------------------------------------------- shared helpers


def rr(x0, x1, y0, y1, r, z, steps=5):
    """One horizontal rounded rectangle ring (counter-clockwise), always 4 * (steps + 1) points."""
    r = max(0.1, min(r, (x1 - x0) / 2 - 0.05, (y1 - y0) / 2 - 0.05))
    pts = []
    for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        for i in range(steps + 1):
            a = math.radians(a0 + 90 * i / steps)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a), z))
    return pts


def loft(k, material, rings, caps=True, closed=False, bevel=0.0, smooth=True):
    """Skin over rings of equal point count. `closed` joins the last ring back to the first."""
    n = len(rings[0])
    verts = [p for ring in rings for p in ring]
    faces = []
    count = len(rings) if closed else len(rings) - 1
    for i in range(count):
        j = (i + 1) % len(rings)
        for s in range(n):
            t = (s + 1) % n
            faces.append((i * n + s, i * n + t, j * n + t, j * n + s))
    if caps and not closed:
        faces.append(tuple(range(n))[::-1])
        faces.append(tuple((len(rings) - 1) * n + s for s in range(n)))
    return k.mesh(material, verts, faces, bevel=bevel, smooth=smooth)


def revolve_y(k, material, cx, cz, profile, segments=48, sx=1.0, sz=1.0):
    """Solid of revolution around a front-to-back axis: profile [(radius, y), ...]."""
    rings = []
    for r, y in profile:
        rings.append([(cx + r * sx * math.cos(2 * math.pi * i / segments), y, cz + r * sz * math.sin(2 * math.pi * i / segments))
                      for i in range(segments)])
    return loft(k, material, rings, caps=True)


def revolve_z(k, material, cx, cy, profile, segments=32):
    rings = []
    for r, z in profile:
        rings.append([(cx + r * math.cos(2 * math.pi * i / segments), cy + r * math.sin(2 * math.pi * i / segments), z)
                      for i in range(segments)])
    return loft(k, material, rings, caps=True)


def extrude_x(k, material, x0, x1, profile, bevel=1.0):
    """A side profile [(y, z), ...] extruded from x0 to x1."""
    n = len(profile)
    verts = [(x, y, z) for x in (x0, x1) for y, z in profile]
    faces = [tuple(range(n)), tuple(n + i for i in range(n))[::-1]]
    faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    return k.mesh(material, verts, faces, bevel=bevel)


def bend(points, radius, steps=8):
    """Rounds the corners of a polyline."""
    out = [points[0]]
    for i in range(1, len(points) - 1):
        a, b, c = points[i - 1], points[i], points[i + 1]
        la = math.dist(a, b)
        lc = math.dist(b, c)
        r = min(radius, la * 0.45, lc * 0.45)
        p = tuple(b[j] + (a[j] - b[j]) * r / la for j in range(3))
        q = tuple(b[j] + (c[j] - b[j]) * r / lc for j in range(3))
        for s in range(steps + 1):
            t = s / steps
            out.append(tuple((1 - t) ** 2 * p[j] + 2 * (1 - t) * t * b[j] + t * t * q[j] for j in range(3)))
    out.append(points[-1])
    return out


def bar_handle(k, cx, z, y, length=135, material='black-matt'):
    """A flat black bar handle on two posts, standing proud of a front at depth y."""
    k.box(material, cx - length / 2, cx + length / 2, y - 26, y - 14, z - 7, z + 7, bevel=3)
    for x in (cx - length / 2 + 6, cx + length / 2 - 18):
        k.box(material, x, x + 12, y - 16, y, z - 6, z + 6, bevel=1)


def words(piece):
    return (piece.get('name') or '').lower()


# ---------------------------------------------------------------- kitchen cabinets


def build_base_cabinet(k, piece):
    W, D, H, name = k.W, k.D, k.H, words(piece)
    t = 19
    k.box(k.main, 0, W, t + 1, D, 0, H, bevel=1)
    drawer = 148
    k.box(k.main, 1.5, W - 1.5, 0, t, H - drawer, H - 3, bevel=1.5)
    k.box(k.main, 1.5, W - 1.5, 0, t, 2, H - drawer - 4, bevel=1.5)
    if 'sink' not in name:
        bar_handle(k, W / 2, H - drawer / 2, 0)
    right_hinge = 'left' not in name  # a door named "left" has its handle on the right
    cx = 135 if right_hinge else W - 135
    bar_handle(k, cx, H - drawer - 72, 0)


def build_wall_cabinet(k, piece):
    W, D, H, name = k.W, k.D, k.H, words(piece)
    t = 18
    wood = k.main not in ('white', 'grey', 'black')
    low = 14 if wood else 0
    k.box(k.main, 0, W, t + 1, D, low, H, bevel=1)
    n = max(1, round(W / 600))
    for i in range(n):
        x0, x1 = i * W / n, (i + 1) * W / n
        k.box(k.main, x0 + 1.5, x1 - 1.5, 0, t, low + 1.5, H - 1.5, bevel=1.5)
        if wood:
            cx = W - 115 if 'left' in name else 115
            bar_handle(k, cx, low + 45, 0)
    if wood:  # under-cabinet light bar
        k.box('white', 30, W - 30, 40, 85, 0, low, bevel=3)
        k.box('lamp', 45, W - 45, 46, 79, -1, 1, bevel=0)


def build_box(k, piece):
    k.box(k.main if k.main != 'black' else 'black-matt', 0, k.W, 0, k.D, 0, k.H, bevel=2)


def build_counter(k, piece):
    W, D, H = k.W, k.D, k.H
    if W < 1200:
        k.box(k.main, 0, W, 0, D, 0, H, bevel=4)
        return
    hx, hy, cy = 192, 172, D / 2 - 42  # sink cut-out, a little smaller than a 400 x 380 flange
    outer = lambda z, i=0: rr(i, W - i, i, D - i, 6, z)
    inner = lambda z: rr(W / 2 - hx, W / 2 + hx, cy - hy, cy + hy, 55, z)
    loft(k, k.main, [outer(0, 3), outer(3), outer(H - 3), outer(H, 3), inner(H), inner(0)], closed=True, smooth=False)


def build_sink(k, piece):
    W, D, H = k.W, k.D, k.H
    ring = lambda i, z, r: rr(i, W - i, i, D - i, r, z, steps=8)
    bowl = lambda i, j, z, r: rr(i, W - i, i, D - j, r, z, steps=8)
    loft(k, 'steel', [
        ring(0, H - 1, 62), ring(2, H + 1.5, 60), ring(8, H + 1.5, 57), ring(11, H - 1, 55),
        bowl(24, 34, H - 6, 55), bowl(30, 40, H - 40, 52), bowl(36, 46, 22, 48), bowl(58, 68, 6, 60),
        bowl(62, 72, 4, 60), bowl(58, 68, 2, 60), bowl(30, 40, 16, 52), bowl(24, 34, H - 40, 55), ring(4, H - 4, 60),
    ], closed=True)
    loft(k, 'steel', [bowl(58, 68, 3, 60), bowl(58, 68, 6, 60)], smooth=False)
    cx, cy = W / 2, D / 2 - 5
    revolve_z(k, 'chrome', cx, cy, [(34, 6), (36, 8.5), (28, 9), (26, 7)])
    revolve_z(k, 'black-matt', cx, cy, [(24, 7), (24, 9)])
    for dx in (-14, 0, 14):
        k.box('black-matt', cx + dx - 2.5, cx + dx + 2.5, D - 41, D - 37, H - 48, H - 24, bevel=0)


def build_tap(k, piece):
    W, D, H = k.W, k.D, k.H
    cx = W / 2
    if W >= 150:  # wall mixer with two cross-shaped knobs and a swivel spout
        zb = H - 62
        revolve_y(k, 'chrome', cx - 45, zb, [(26, D - 10), (30, D - 5), (30, D)])
        revolve_y(k, 'chrome', cx + 45, zb, [(26, D - 10), (30, D - 5), (30, D)])
        for x in (cx - 45, cx + 45):
            k.cyl('chrome', x - 17, x + 17, D - 48, D - 8, zb - 17, zb + 17, axis='y')
            k.cyl('chrome', x - 13, x + 13, D - 48, D - 22, zb, H, axis='z')
        k.cyl('chrome', cx - 72, cx + 72, D - 62, D - 30, zb - 24, zb + 24, axis='x', bevel=6)
        revolve_z(k, 'chrome', cx, D - 46, [(27, zb + 10), (27, zb + 34), (20, zb + 58), (12, zb + 62)])
        for sign in (-1, 1):
            x0 = cx + sign * 68
            x1 = cx + sign * W / 2
            lo, hi = min(x0, x1), max(x0, x1)
            k.cyl('chrome', lo, hi, D - 68, D - 24, zb - 22, zb + 22, axis='x', bevel=8)
            k.cyl('steel', x1 - 3 if sign > 0 else x1, x1 if sign > 0 else x1 + 3, D - 60, D - 32, zb - 14, zb + 14, axis='x')
        path = bend([(cx, D - 46, zb - 18), (cx, D - 50, zb - 55), (cx, D - 115, 55), (cx, 28, 48), (cx, 24, 30)], 34)
        k.tube('chrome', path, 11.5, sides=16)
        revolve_z(k, 'chrome', cx, 24, [(15, 2), (17, 5), (17, 38), (14, 42)])
        k.cyl('chrome', cx - 34, cx + 34, 16, 40, 30, 52, axis='x', bevel=4)
    else:  # single-lever basin mixer with a jointed swivel spout
        by = D - 28
        revolve_z(k, 'chrome', cx, by, [(27, 0), (28, 6), (23, 10), (23, 92), (25, 96), (25, 118), (16, 128), (4, 130)])
        k.tube('chrome', [(cx, by, 118), (cx, by - 40, 140), (cx, by - 75, 148)], 7.5)
        k.box('chrome', cx - 14, cx + 14, by - 92, by - 62, 143, 156, bevel=6)
        k.tube('chrome', bend([(cx, by - 14, 58), (cx, by - 80, 70), (cx, by - 88, 70)], 6), 11)
        revolve_z(k, 'chrome', cx, by - 90, [(12, 54), (13, 58), (13, 90), (11, 93)])
        k.tube('chrome', [(cx, by - 90, 85), (cx, 14, H - 14)], 9)
        revolve_z(k, 'chrome', cx, 14, [(12, H - 40), (13, H - 36), (13, H - 4), (10, H)])


def build_pipes(k, piece):
    W, D, H = k.W, k.D, k.H
    cx, cy, r = W / 2, D / 2, min(W, D) / 2
    jog = -15 if 'left' in words(piece) else 15
    k.tube('copper', bend([(cx, cy, 0), (cx, cy, H * 0.55), (cx + jog, cy, H * 0.68), (cx + jog, cy, H)], 45), r * 0.82, sides=16)
    for z, x in ((0, cx), (H - 24, cx + jog)):
        k.cyl('brass', x - r, x + r, cy - r, cy + r, z, z + 24, segments=8)
    if 'left' in words(piece):  # stop valve near the top
        x = cx + jog
        k.cyl('brass', x - r * 1.35, x + r * 1.35, cy - r * 1.35, cy + r * 1.35, H - 100, H - 62, segments=10)
        k.cyl('brass', x - r * 1.1, x + r * 1.1, cy - r * 1.1, cy + r * 1.1, H - 62, H - 40)
        k.cyl('brass', x - 6, x + 6, cy - 17, cy, H - 89, H - 73, axis='y')
    else:
        k.cyl('brass', cx + jog - r, cx + jog + r, cy - r, cy + r, H - 60, H - 40, segments=8)


def build_boiler(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#eeede8'
    zb = 150  # bottom of the tank jacket; below it the funnel cap and the control box
    tank = lambda i, z, r=120: rr(i, W - i, i, D - i, r - i, z, steps=10)
    loft(k, white, [tank(10, zb + 16), tank(0, zb + 24), tank(0, H - 24), tank(3, H - 10), tank(10, H - 2), tank(24, H)])
    loft(k, '#d8d8d4', [tank(6, zb), tank(2, zb + 6), tank(2, zb + 20), tank(10, zb + 24)])
    loft(k, '#dcdcd7', [rr(70, W - 70, 55, D - 40, 90, 62, 10), rr(46, W - 46, 30, D - 30, 105, 96, 10),
                        rr(14, W - 14, 10, D - 10, 112, zb + 2, 10)])
    loft(k, '#d4d4cf', [rr(76, W - 76, 48, D - 50, 80, 8, 10), rr(70, W - 70, 42, D - 46, 85, 16, 10),
                        rr(70, W - 70, 42, D - 46, 85, 70, 10)])
    cx = W / 2
    k.box('#e2e2dd', cx - 82, cx + 82, 26, 60, 4, 92, bevel=4)
    for x in (cx - 42, cx + 42):
        revolve_y(k, '#c9c9c4', x, 48, [(31, 26), (31, 23)])
        revolve_y(k, '#e6e6e1', x, 48, [(27, 25), (26, 12), (22, 10)])
        k.box('#d2d2cc', x - 6, x + 6, 4, 13, 24, 72, bevel=3)
        for a in (90, 18, -54, -126, 162):
            px, pz = x + 37 * math.cos(math.radians(a)), 48 + 37 * math.sin(math.radians(a))
            k.box('#56585c', px - 3, px + 3, 25, 27, pz - 2, pz + 2, bevel=0)
    revolve_y(k, 'plastic-red', cx, 24, [(7, 26), (7, 22), (4, 19)], segments=20)
    # rating plate (plain) and small service sticker
    k.box('#c4c3bd', cx - 72, cx + 72, -3, 2, 205, 278, bevel=2)
    k.box('blue', cx - 62, cx + 50, -4, -2, 252, 270, bevel=0)
    k.box('steel', cx - 62, cx + 62, -4, -2, 212, 246, bevel=0)
    for z in (236, 226, 217):
        k.box('#4a4c50', cx - 54, cx + 6, -4.6, -3.8, z, z + 3, bevel=0)
    k.box('paper', cx - 33, cx + 33, 9, 14, 108, 142, bevel=0)
    k.box('#c4262b', cx - 22, cx + 22, 8, 10, 117, 122, bevel=0)
    for x in (cx - 55, cx + 25):
        k.cyl('brass', x - 16, x + 16, D / 2 + 40, D / 2 + 72, 0, 66, segments=10)


def build_wall_tiles(k, piece):
    W, D, H = k.W, k.D, k.H
    k.box('#bab4a6', 0, W, 3, D, 0, H, bevel=0)
    size, gap = 150, 2.5
    z = 0
    while z < H - 20:
        x = 0
        while x < W - 20:
            k.box('#ece7da', x + gap / 2, min(x + size, W) - gap / 2, 0, 4, z + gap / 2, min(z + size, H) - gap / 2, bevel=1.2)
            x += size
        z += size
    k.box('white', 0, W, 0, D, H - 12, H, bevel=2)


def build_rail(k, piece):
    W, D, H = k.W, k.D, k.H
    if 'knife' in words(piece):
        k.box('steel', 0, W, D - 16, D, 0, H, bevel=2)
        k.box('steel-dark', 12, W - 12, D - 18, D - 15, 8, H - 8, bevel=0.5)
        for x in (26, W - 26):
            revolve_y(k, 'chrome', x, H / 2, [(6, D - 18), (5, D - 21), (2, D - 22)], segments=16)
        return
    y, z = D * 0.35, H - 9
    k.cyl('steel', 0, W, y - 8, y + 8, z - 8, z + 8, axis='x')
    for x in (14, W - 14):
        k.cyl('steel', x - 6, x + 6, y, D - 4, z - 6, z + 6, axis='y')
        k.box('steel', x - 12, x + 12, D - 5, D, 0, H, bevel=2)
        for sz in (7, H - 7):
            revolve_y(k, 'chrome', x, sz, [(4, D - 5), (3.5, D - 7)], segments=12)
    n = max(4, int(W / 100))
    for i in range(n):
        x = 45 + i * (W - 90) / (n - 1)
        hook = [(x, y + 10, z - 4), (x, y + 10, z + 6), (x, y, z + 10), (x, y - 10, z + 4), (x, y - 11, z - 16),
                (x, y - 12, 4), (x, y - 20, 1), (x, y - 28, 5), (x, y - 29, 13)]
        k.tube('steel-dark', hook, 2.4, sides=8)


def build_wall_bin(k, piece):
    W, D, H = k.W, k.D, k.H
    ring = lambda i, f, z, r=45: rr(i, W - i, f, D - 6, r, z, steps=8)
    lid = H - 62
    loft(k, '#f0efea', [ring(20, 34, 0, 30), ring(10, 18, 8), ring(7, 12, 40), ring(1, 3, lid - 4)])
    loft(k, '#56585c', [ring(4, 7, lid - 4), ring(4, 7, lid + 1)], smooth=False)
    loft(k, '#f4f3ee', [ring(0, 0, lid + 1), ring(0, 0, H - 14), ring(4, 5, H - 4), ring(14, 18, H)])
    k.box('#e4e3de', 20, W - 20, D - 8, D, 30, H - 30, bevel=2)
    revolve_y(k, 'black-matt', W * 0.32, H * 0.58, [(9, 10), (9, 6), (6, 4)], segments=20)


def build_shelf_board(k, piece):
    W, D, H = k.W, k.D, k.H
    k.box(k.main, 0, W, 0, D, 0, H, bevel=2.5)


def build_hob(k, piece):
    W, D, H = k.W, k.D, k.H
    loft(k, 'black-gloss', [rr(3, W - 3, 3, D - 3, 10, 0), rr(0, W, 0, D, 12, 2), rr(0, W, 0, D, 12, H - 2),
                            rr(3, W - 3, 3, D - 3, 10, H - 0.6)], smooth=False)
    top = H - 0.6

    def ring(cx, cy, r, w=2.2):
        n = 56
        circ = lambda rad, z: [(cx + rad * math.cos(2 * math.pi * i / n), cy + rad * math.sin(2 * math.pi * i / n), z) for i in range(n)]
        loft(k, '#6d7075', [circ(r, top), circ(r, top + 0.5), circ(r - w, top + 0.5), circ(r - w, top)], closed=True, smooth=False)

    ring(W * 0.29, D * 0.37, 90)
    ring(W * 0.73, D * 0.36, 72)
    ring(W * 0.28, D * 0.77, 72)
    ring(W * 0.71, D * 0.75, 90)
    for i in range(7):
        x = W / 2 - 90 + i * 30
        k.box('#8b8e93', x - 5, x + 5, 32, 36, top - 0.2, top + 0.4, bevel=0)
    k.box('#8b8e93', W / 2 - 32, W / 2 + 32, 12, 18, top - 0.2, top + 0.4, bevel=0)


def build_dishwasher(k, piece):
    W, D, H = k.W, k.D, k.H
    white, panel = '#e9e8e3', '#e4e3de'
    kick, top = 75, 38
    ph = 150  # control panel height
    zp = H - top - 16 - ph
    k.box(white, 2, W - 2, 30, D - 8, kick - 40, H - top, bevel=4)
    k.box('#dedbd0', 0, W, 0, D, H - top, H, bevel=7)
    k.box('#56585c', 30, W - 30, 55, D - 40, 0, kick, bevel=1)
    for x in (45, W - 75):
        k.cyl('black-matt', x, x + 30, 40, 70, 0, 40)
    k.box(white, 2, W - 2, 6, 34, kick, zp - 3, bevel=5)
    a, b = W * 0.47, W * 0.66
    k.box(panel, 2, a - 1, 2, 34, zp, zp + ph, bevel=3)
    k.box(panel, b + 1, W - 2, 2, 34, zp, zp + ph, bevel=3)
    # handle recess
    k.box(panel, a, b, 2, 34, zp + 92, zp + ph, bevel=2)
    k.box(panel, a, b, 2, 34, zp, zp + 30, bevel=2)
    k.box('#a9a8a2', a, b, 24, 34, zp + 30, zp + 92, bevel=1)
    k.box(white, a + 8, b - 8, 1, 10, zp + 76, zp + 90, bevel=2)
    k.box('#55585d', 30, a - 12, 1, 3, zp + ph - 40, zp + ph - 37, bevel=0)
    k.box('#303a4a', 30, 112, 1, 3, zp + ph - 30, zp + ph - 17, bevel=0)
    revolve_y(k, '#6d7075', 92, zp + 82, [(8, 3), (8, 0.5)], segments=20)
    k.box(white, 80, 108, -3, 4, zp + 18, zp + 68, bevel=3)
    k.box('#6d7075', 83, 105, -4, -2, zp + 42, zp + 44, bevel=0)
    k.box('screen', b + 55, b + 78, 0, 3, zp + 86, zp + 116, bevel=1)
    k.box('plastic-red', b + 63, b + 70, -1, 1, zp + 93, zp + 108, bevel=0)
    for i in range(5):
        x = b + 55 + i * 21
        k.box(white, x, x + 19, -2, 4, zp + 26, zp + 68, bevel=2)
        k.box('#6d7075', x + 3, x + 16, -3, -1, zp + 46, zp + 48, bevel=0)
    for i in range(4):
        x = b + 90 + i * 22
        revolve_y(k, 'plastic-red' if i == 0 else '#55585d', x, zp + 92, [(4, 3), (4, 0.5)], segments=12)


def build_hood(k, piece):
    W, D, H = k.W, k.D, k.H
    zb = 30  # underside of the steel shell; the pull-out visor sits below it
    front = zb + 34
    extrude_x(k, 'steel', 0, W, [(4, zb), (D, zb), (D, H), (D - 130, H), (0, front), (0, zb + 8)], bevel=6)
    # perforated air outlet on the sloping face
    run, rise = D - 130, H - front
    for row in range(3):
        t = 0.48 + row * 0.09
        y, z = t * run, front + t * rise
        for i in range(17 - (row % 2)):
            x = W * 0.5 - 104 + i * 13 + (row % 2) * 6.5
            a = math.atan2(rise, run)
            ny, nz = -math.sin(a), math.cos(a)
            circ = lambda off: [(x + 4.5 * math.cos(2 * math.pi * s / 8), y + ny * off + 4.5 * math.sin(2 * math.pi * s / 8) * math.cos(a),
                                 z + nz * off + 4.5 * math.sin(2 * math.pi * s / 8) * math.sin(a)) for s in range(8)]
            loft(k, 'black-matt', [circ(-1), circ(0.8)], smooth=False)
    k.box('steel-dark', 20, W - 20, 30, D - 20, zb - 6, zb, bevel=1)
    k.box('steel', 48, W - 48, 18, 60, 2, zb - 4, bevel=2)
    k.box('glass', 48, W - 48, 30, D - 60, 8, 12, bevel=0)
    for x in (30, W - 48):
        k.box('black-matt', x, x + 18, 12, 52, 0, zb - 2, bevel=3)
    for i in range(3):
        k.box('black', W - 150 + i * 32, W - 128 + i * 32, 14, 19, 8, 20, bevel=2)


def build_duct(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#e4e3dc'
    r = min(W, D) * 0.40
    cx, cy = W / 2, D * 0.46
    zt = H - r - 8
    br = D - cy - 14  # bend towards the wall at the back
    path = [(cx, cy, z) for z in (22.0, zt - br)]
    for i in range(1, 9):
        a = math.radians(90 * i / 8)
        path.append((cx, cy + br * (1 - math.cos(a)), zt - br + br * math.sin(a)))
    path.append((cx, D - 6, zt))
    # resample and ripple the radius
    pts, lengths = [path[0]], []
    for a, b in zip(path, path[1:]):
        n = max(1, int(math.dist(a, b) / 6))
        pts += [tuple(a[j] + (b[j] - a[j]) * i / n for j in range(3)) for i in range(1, n + 1)]
    rings, s = [], 0.0
    for i, p in enumerate(pts):
        if i:
            s += math.dist(pts[i - 1], p)
        a, b = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        dy, dz = b[1] - a[1], b[2] - a[2]
        ln = math.hypot(dy, dz)
        dy, dz = dy / ln, dz / ln
        rad = r - 4 + 4 * math.cos(2 * math.pi * s / 24)
        rings.append([(p[0] + rad * math.cos(2 * math.pi * q / 24), p[1] - rad * math.sin(2 * math.pi * q / 24) * dz,
                       p[2] + rad * math.sin(2 * math.pi * q / 24) * dy) for q in range(24)])
    loft(k, white, rings)
    revolve_y(k, 'grey', cx, zt, [(r + 3, D - 14), (r + 3, D - 6)])
    revolve_y(k, 'white', cx, zt, [(r + 8, D - 6), (r + 7, D)])
    revolve_z(k, 'steel', cx, cy, [(r + 3, 0), (r + 3, 34), (r, 38)])


def build_fridge(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#eef0f0'
    door = 62
    split = H * 0.385
    k.box(white, 0, W, door + 5, D, 18, H - 6, bevel=6)
    k.box('grey', 3, W - 3, door - 2, door + 6, 22, H - 10, bevel=0)
    loft(k, white, [rr(0, W, 0, door, 12, 24), rr(0, W, 0, door, 12, split - 30)], bevel=4, smooth=False)
    loft(k, white, [rr(0, W, 0, door, 12, split + 5), rr(0, W, 0, door, 12, H)], bevel=4, smooth=False)
    # recessed grip between the doors
    k.box('#cfd2d4', 8, W - 8, 26, door, split - 30, split + 5, bevel=2)
    k.box(white, 0, W, 2, 24, split - 30, split - 8, bevel=5)
    # display on the upper door
    dx, dz = W * 0.40, H * 0.745
    k.box('black-gloss', dx - 38, dx + 38, -2, 3, dz - 100, dz + 100, bevel=6)
    for z in (dz + 58, dz + 4):
        for i in range(3):
            k.box('#8fa6b8', dx - 16 + i * 12, dx - 8 + i * 12, -2.6, -1.8, z, z + 16, bevel=0)
    k.box('#8b8e93', dx - 26, dx + 26, -2.6, -1.8, dz - 36, dz - 34, bevel=0)
    for x in (dx - 20, dx, dx + 20):
        revolve_y(k, '#8b8e93', x, dz - 66, [(4, -1.8), (4, -2.6)], segments=10)
    k.box(white, W - 80, W - 10, 10, door + 40, H - 8, H, bevel=3)
    k.box('grey', 20, W - 20, 30, D - 30, 0, 18, bevel=1)
    for x in (20, W - 60):
        k.cyl('black-matt', x, x + 40, 12, 52, 0, 22)


def build_open_rack(k, piece):
    W, D, H = k.W, k.D, k.H
    dark = k.main in ('black', 'walnut', 'grey')
    frame = 'black-matt' if dark else '#eeede9'
    p = 22
    for x in (0, W - p):
        for y in (0, D - p):
            k.box(frame, x, x + p, y, y + p, 0, H, bevel=2)
    levels = [90, 505, 920, 1335, H - 8] if dark else [H * f for f in (0.075, 0.265, 0.46, 0.715)] + [H - 45]
    for z in levels:
        for y in (0, D - p):
            k.box(frame, p, W - p, y + 3, y + p - 3, z - 22, z, bevel=1)
        for x in (0, W - p):
            k.box(frame, x + 3, x + p - 3, p, D - p, z - 22, z, bevel=1)
        if dark:
            k.box('#1d2224', p - 4, W - p + 4, p - 4, D - p + 4, z - 6, z, bevel=1)
        else:
            k.box(frame, p - 2, W - p + 2, 6, D - 6, z - 4, z + 8, bevel=2)
    if dark:  # crossed braces at the back
        for a, b in (((p, levels[1]), (W - p, levels[2])), ((W - p, levels[1]), (p, levels[2]))):
            k.tube(frame, [(a[0], D - 8, a[1]), (b[0], D - 8, b[1] - 22)], 3.5, sides=8)


# ---------------------------------------------------------------- laundry and bathroom


def appliance_body(k, white, front=18):
    W, D, H = k.W, k.D, k.H
    k.box(white, 0, W, front, D, 18, H - 24, bevel=8)
    k.box(white, 0, W, 2, D, H - 24, H, bevel=7)
    for x in (30, W - 75):
        for y in (50, D - 90):
            k.cyl('black-matt', x, x + 45, y, y + 45, 0, 20)


def dial(k, cx, cz, r):
    revolve_y(k, 'chrome', cx, cz, [(r + 6, 4), (r + 6, -1), (r + 2, -3)])
    revolve_y(k, 'white', cx, cz, [(r, 0), (r - 2, -22), (r - 8, -27)])
    k.box('#56585c', cx - 1.5, cx + 1.5, -28, -26, cz + r * 0.3, cz + r - 8, bevel=0)


def text_lines(k, x0, x1, z0, rows, step=13):
    for i in range(rows):
        z = z0 - i * step
        k.box('#7c7f84', x0 + (i % 3) * 5, x1, 1.2, 2.5, z, z + 3.5, bevel=0)


def build_washer(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#ecedec'
    appliance_body(k, white)
    k.box(white, 0, W, 4, 24, 20, H - 160, bevel=6)
    k.box('#e6e7e6', 2, W - 2, 2, 24, H - 158, H - 26, bevel=4)
    # detergent drawer with a grip
    k.box(white, 14, W * 0.29, -4, 4, H - 142, H - 42, bevel=4)
    k.box('#b9bcbe', 40, W * 0.25, -6, -2, H - 140, H - 118, bevel=3)
    dial(k, W * 0.47, H - 92, 38)
    text_lines(k, W * 0.31, W * 0.40, H - 52, 7)
    k.box('#c8cacb', W * 0.57, W * 0.86, 0, 3, H - 130, H - 52, bevel=1)
    k.box('screen', W * 0.64, W * 0.80, -1, 2, H - 82, H - 60, bevel=1)
    for i in range(5):
        x = W * 0.59 + i * W * 0.052
        k.box(white, x, x + 22, -3, 2, H - 120, H - 102, bevel=3)
    for z in (H - 70, H - 108):
        revolve_y(k, '#d6d8da', W * 0.93, z, [(15, 3), (14, -2), (11, -4)], segments=24)
    cx, cz = W / 2, H * 0.43
    revolve_y(k, white, cx, cz, [(222, 6), (220, -14), (207, -26), (188, -28)], segments=64)
    revolve_y(k, 'chrome', cx, cz, [(177, -20), (176, -31), (162, -33), (158, -27)], segments=64)
    revolve_y(k, 'steel-dark', cx, cz, [(160, -22), (157, -31), (146, -32)], segments=64)
    revolve_y(k, 'black-gloss', cx, cz, [(146, -28), (138, -38), (110, -50), (60, -58), (8, -61)], segments=64)
    k.box('#c7cacc', cx + 190, cx + 214, -34, -20, cz - 55, cz + 55, bevel=6)
    # filter hatch
    k.box('#e2e3e2', W - 150, W - 30, 2, 6, 40, 110, bevel=2)


def build_dryer(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#ebebe7'
    appliance_body(k, white)
    k.box(white, 0, W, 6, 24, 20, H - 178, bevel=5)
    k.box('#e8e8e4', 2, W - 2, 2, 24, H - 176, H - 26, bevel=3)
    k.box(white, 16, W * 0.40, -3, 4, H - 150, H - 50, bevel=3)
    k.box('#c2c4c4', 36, W * 0.34, -5, -1, H - 128, H - 102, bevel=4)
    k.box('plastic-red', 30, 82, 0, 2.5, H - 48, H - 36, bevel=0)
    k.box('#3a3d44', 90, 160, 0, 2.5, H - 46, H - 40, bevel=0)
    text_lines(k, W * 0.52, W * 0.66, H - 60, 6, 17)
    dial(k, W * 0.80, H - 100, 35)
    text_lines(k, W * 0.68, W * 0.73, H - 62, 5, 19)
    text_lines(k, W * 0.87, W * 0.93, H - 62, 5, 19)
    revolve_y(k, '#8b8e93', W * 0.455, H - 100, [(11, 3), (11, -3), (8, -5)], segments=20)
    revolve_y(k, '#8b8e93', W * 0.95, H - 112, [(12, 3), (12, -3), (9, -5)], segments=20)
    cx, cz = W * 0.49, H * 0.47
    revolve_y(k, '#d9d9d4', cx, cz, [(245, 8), (243, -4), (236, -7)], segments=72)
    revolve_y(k, white, cx, cz, [(232, -2), (230, -18), (218, -30), (190, -35), (8, -36)], segments=72)
    k.tube('#cfcfc9', [(cx + 214 * math.cos(math.radians(a)), -33, cz + 214 * math.sin(math.radians(a))) for a in range(130, 236, 7)], 5, sides=8)
    k.box('#b9bbb8', cx - 250, cx - 228, -10, 4, cz - 16, cz + 16, bevel=3)
    # energy sticker (plain colour bars)
    k.box('#dfe5ea', cx - 20, cx + 80, -38, -35, cz - 55, cz + 40, bevel=0)
    for i, c in enumerate(('#2f7d3c', '#77a83a', '#d9d23a', '#e0a32e', '#d2622a')):
        k.box(c, cx - 14, cx + 6 + i * 4, -39, -37, cz + 18 - i * 14, cz + 29 - i * 14, bevel=0)
    k.box('#2a2c30', cx + 45, cx + 58, -39, -37, cz - 30, cz + 24, bevel=0)
    # lower service flap and vent grille
    k.box('#e2e2dd', 28, W * 0.52, 2, 8, 42, 135, bevel=2)
    for i in range(9):
        k.box('#9a9c99', W * 0.63, W * 0.93, 3, 7, 38 + i * 13, 43 + i * 13, bevel=0)


def build_basin(k, piece):
    W, D, H = k.W, k.D, k.H
    ring = lambda x, f, b, r, z: rr(x, W - x, f, D - b, r, z, steps=10)
    loft(k, 'ceramic', [
        ring(150, 130, 40, 60, 0), ring(70, 55, 8, 90, 35), ring(12, 14, 0, 85, H - 75), ring(0, 0, 0, 80, H - 55),
        ring(0, 0, 0, 80, H - 8), ring(5, 5, 3, 78, H - 1), ring(14, 14, 8, 72, H),
        ring(44, 34, 110, 95, H - 3), ring(56, 46, 122, 90, H - 20), ring(82, 70, 140, 85, H - 80),
        ring(150, 120, 170, 70, H - 108), ring(245, 180, 180, 28, H - 115),
    ])
    k.box('ceramic', 6, W - 6, D - 75, D, H - 40, H - 1, bevel=10)
    cy = (180 + D - 180) / 2
    revolve_z(k, 'chrome', W / 2, cy, [(31, H - 116), (30, H - 111), (20, H - 110)])
    revolve_y(k, 'chrome', W / 2, H - 45, [(13, D - 132), (13, D - 137), (9, D - 138)], segments=20)
    revolve_y(k, 'black-matt', W / 2, H - 45, [(7, D - 137), (7, D - 139)], segments=16)


def build_vanity(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#efefec'
    t = 18
    k.box(white, 0, W, t + 1, D, 0, H - 20, bevel=1)
    # top board with an opening at the back for the drain
    cut = lambda z: rr(W / 2 - 90, W / 2 + 90, D - 150, D - 35, 55, z)
    outer = lambda z: rr(0, W, 0, D, 3, z)
    loft(k, white, [outer(H - 20), outer(H), cut(H), cut(H - 20)], closed=True, smooth=False)
    k.box('steel-dark', W / 2 - 92, W / 2 + 92, D - 152, D - 33, H - 22, H - 19, bevel=0)
    for x0, x1, hx in ((1.5, W / 2 - 1.5, W / 2 - 40), (W / 2 + 1.5, W - 1.5, W / 2 + 40)):
        k.box(white, x0, x1, 0, t, 2, H - 24, bevel=1.5)
        sign = -1 if hx < W / 2 else 1
        k.box('black-matt', hx - 9, hx + 9, -22, 0, H - 120, H - 64, bevel=3)
        k.box('black-matt', min(hx, hx + sign * 26), max(hx, hx + sign * 26), -22, -8, H - 84, H - 64, bevel=3)
    z = piece.get('z') or 0
    if 0 < z <= 150:  # short legs down to the floor
        for x in (35, W - 75):
            for y in (45, D - 75):
                k.cyl('black-matt', x, x + 40, y, y + 40, -z, 0)


def build_toilet(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#e9e8e4'
    cx = W / 2
    bowl_d = D - 90  # the bowl; the back holds the outlet and flush pipe
    ring = lambda hw, y0, y1, r, z: rr(cx - hw, cx + hw, y0, y1, r, z, steps=10)
    loft(k, white, [
        ring(130, 105, D - 150, 90, 0), ring(132, 103, D - 148, 92, 18), ring(108, 135, D - 170, 85, 60),
        ring(105, 140, D - 185, 85, 190), ring(155, 60, bowl_d - 10, 145, 290), ring(184, 8, bowl_d, 178, 372),
        ring(186, 5, bowl_d, 180, 400), ring(178, 14, bowl_d - 8, 172, 406),
    ])
    loft(k, white, [ring(178, 14, bowl_d - 20, 172, 406), ring(186, 4, bowl_d - 15, 180, 414), ring(184, 6, bowl_d - 15, 178, 432),
                    ring(166, 24, bowl_d - 30, 162, 445), ring(90, 110, bowl_d - 130, 88, 450)])
    for x in (cx - 80, cx + 40):
        k.box(white, x, x + 40, bowl_d - 30, bowl_d + 5, 410, 440, bevel=6)
    k.box(white, cx - 110, cx + 110, bowl_d - 80, D - 130, 300, 400, bevel=30)
    k.tube(white, bend([(cx, D - 180, 180), (cx, D - 40, 180), (cx, D, 180)], 20), 55, sides=20)
    # wall-hung cistern with flush pipe
    k.box(white, 0, W, D - 150, D, H - 270, H - 40, bevel=28)
    k.box(white, 0, W, D - 158, D, H - 44, H, bevel=14)
    k.box('#d4d3ce', cx - 45, cx + 45, D - 130, D - 60, H - 4, H + 3, bevel=8)
    k.tube(white, bend([(cx, D - 70, H - 265), (cx, D - 70, 385), (cx, D - 150, 370)], 50), 24, sides=16)
    for x in (cx - 118, cx + 118):
        revolve_z(k, 'chrome', x, 190, [(9, 0), (9, 22), (6, 26)], segments=16)


def build_radiator(k, piece):
    W, D, H = k.W, k.D, k.H
    white = '#eae8e1'
    panels = 4 if D >= 180 else 2
    end = 75  # room for the valve at the right end
    pw = W - end
    t = 22
    for i in range(panels):
        y0 = i * (D - t) / (panels - 1) if i else 6
        y1 = y0 + t - (6 if i == 0 else 0)
        k.box(white, 0, pw, y0, y1, 0, H - 14, bevel=6)
        k.cyl(white, 0, pw, y0, y1, H - 26, H - 2, axis='x', bevel=3)
    n = int((pw - 40) / 42)
    step = (pw - 40) / n
    for i in range(n):
        x = 20 + i * step + step * 0.18
        loft(k, white, [rr(x, x + step * 0.64, 0, 10, 4, 36, steps=3), rr(x, x + step * 0.64, 0, 10, 4, H - 52, steps=3)],
             bevel=4, smooth=False)
    # top cross ties and side frames
    for x in (pw * 0.12, pw * 0.38, pw * 0.62, pw * 0.88):
        k.box(white, x - 9, x + 9, 12, D - 8, H - 10, H, bevel=2)
    if panels > 2:
        for x in (-6, pw - 8):
            for z in (H * 0.14, H * 0.82):
                k.box(white, x, x + 14, 4, D - 4, z, z + 22, bevel=3)
    for z in (30, H - 45):
        k.cyl(white, 0, pw + 22, D - t - 2, D - t + 22, z - 12, z + 12, axis='x')
    # heat cost meter on the front
    k.box('#d9d7cf', pw * 0.44, pw * 0.44 + 42, -14, 0, H * 0.62, H * 0.62 + 105, bevel=8)
    k.box('#8b8e93', pw * 0.44 + 8, pw * 0.44 + 34, -15, -13, H * 0.62 + 62, H * 0.62 + 78, bevel=0)
    # thermostat valve and supply pipe
    vy, vz = D - t + 10, H - 45
    k.cyl('chrome', pw + 8, pw + 36, vy - 16, vy + 16, vz - 16, vz + 16, axis='x')
    revolve_y(k, white, pw + 24, vz, [(20, vy - 70), (24, vy - 62), (24, vy - 22), (15, vy - 14)], segments=24)
    for i in range(10):
        a = 2 * math.pi * i / 10
        x, z = pw + 24 + 24 * math.cos(a), vz + 24 * math.sin(a)
        k.box('#c8c6be', x - 2.5, x + 2.5, vy - 58, vy - 26, z - 2.5, z + 2.5, bevel=1)
    k.tube('chrome', bend([(pw + 28, vy, vz), (pw + 52, vy, vz - 10), (pw + 52, vy, 0)], 16), 9)
    k.tube('chrome', bend([(pw, vy, 30), (pw + 24, vy, 30), (pw + 24, vy, 0)], 14), 9)


def build_shower(k, piece):
    W, D, H = k.W, k.D, k.H
    mz = 330  # thermostatic mixer; the hose loop hangs below it
    back = D
    cx = W * 0.52
    hose_x = cx - 30
    k.cyl('chrome', cx - 145, cx + 145, back - 85, back - 35, mz - 24, mz + 24, axis='x', bevel=6)
    for x in (cx - 145, cx + 105):
        k.cyl('steel-dark', x, x + 40, back - 89, back - 31, mz - 29, mz + 29, axis='x', bevel=4)
    for x in (cx - 75, cx + 75):
        k.cyl('chrome', x - 17, x + 17, back - 40, back, mz - 17, mz + 17, axis='y')
        revolve_y(k, 'chrome', x, mz, [(32, back - 10), (30, back)], segments=28)
    # riser pipe with rain head
    k.tube('chrome', [(hose_x, back - 60, mz), (hose_x, back - 60, H - 215)], 11)
    k.tube('chrome', bend([(hose_x, back - 60, H - 225), (hose_x, back - 60, H - 90), (cx + 55, back - 80, H - 90),
                           (cx + 55, back - 80, H - 330)], 40), 11)
    revolve_y(k, 'chrome', hose_x, H - 90, [(30, back - 45), (30, back - 38)], segments=24)
    k.tube('chrome', [(hose_x, back - 60, H - 90), (hose_x, back, H - 90)], 10)
    k.box('chrome', 20, W - 20, 0, back - 30, H - 355, H - 325, bevel=8)
    k.box('steel-dark', 32, W - 32, 12, back - 42, H - 361, H - 354, bevel=2)
    # hand shower rail with slider
    rx = W * 0.73
    k.tube('chrome', [(rx, back - 45, mz + 250), (rx, back - 45, H - 12)], 10)
    for z in (mz + 260, H - 20):
        k.cyl('chrome', rx - 13, rx + 13, back - 45, back, z - 13, z + 13, axis='y')
    zs = H - 480
    k.cyl('chrome', rx - 20, rx + 20, back - 70, back - 25, zs - 22, zs + 22, axis='z', bevel=5)
    k.tube('chrome', [(rx + 18, back - 75, zs - 15), (rx + 40, back - 90, zs + 165)], 13)
    revolve_y(k, 'chrome', rx + 46, zs + 215, [(20, back - 70), (60, back - 92), (62, back - 104), (55, back - 108)], segments=36)
    revolve_y(k, 'steel-dark', rx + 46, zs + 215, [(48, back - 108), (48, back - 110)], segments=36)
    hose = bend([(cx + 20, back - 62, mz - 24), (cx + 20, back - 62, 150), (cx - 15, back - 62, 6), (cx - 65, back - 62, 30),
                 (cx - 60, back - 66, 200), (cx + 20, back - 75, mz + 120), (rx + 16, back - 75, zs - 20)], 80, steps=10)
    k.tube('steel', hose, 8, sides=10)


BUILDERS = {
    'base-cabinet': build_base_cabinet, 'wall-cabinet': build_wall_cabinet, 'box': build_box, 'counter': build_counter,
    'sink': build_sink, 'tap': build_tap, 'pipes': build_pipes, 'boiler': build_boiler, 'wall-tiles': build_wall_tiles,
    'rail': build_rail, 'wall-bin': build_wall_bin, 'hob': build_hob, 'shelf-board': build_shelf_board,
    'dishwasher': build_dishwasher, 'hood': build_hood, 'duct': build_duct, 'fridge': build_fridge,
    'open-rack': build_open_rack, 'washer': build_washer, 'dryer': build_dryer, 'basin': build_basin,
    'vanity': build_vanity, 'toilet': build_toilet, 'radiator': build_radiator, 'shower': build_shower,
}
