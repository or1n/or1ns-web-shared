"""Living, office, hall and bedroom furniture: BUILDERS for the 3D library (see build.py).

Generic shapes in the Kit frame (mm, x 0..W, y 0 = front .. D = back, z 0..H). Variants are chosen from
the piece's material and generic words in its name.
"""
import math
import re

import bpy

import style


# ---------------------------------------------------------------- helpers

def profile(k, material, x0, x1, pts, bevel=6.0):
    """A side profile [(y, z), ...] extruded along x (tilted backs, curved arms)."""
    n = len(pts)
    v = [(x, y, z) for x in (x0, x1) for y, z in pts]
    f = [list(range(n)), [n + i for i in range(n)][::-1]]
    f += [(i, n + i, n + (i + 1) % n, (i + 1) % n) for i in range(n)]
    return k.mesh(material, v, f, bevel=bevel)


def ngon(cx, cy, r, n=48, ripple=0.0):
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n
        rr = r - (ripple if i % 2 else 0)
        out.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    return out


def soft(k, material, x0, x1, y0, y1, z0, z1, radius=60, edge=40):
    """A cushion: rounded in plan and along its top and bottom edges."""
    return k.rounded(material, x0, x1, y0, y1, z0, z1, radius, bevel=edge, steps=5)


def pillow(k, material, cx, cy, z0, w, d, h, n=12):
    """A squashed cushion lying flat."""
    verts, faces = [], []
    for side in (1, -1):
        base = len(verts)
        for j in range(n + 1):
            for i in range(n + 1):
                u, v = i / n * 2 - 1, j / n * 2 - 1
                t = max(0.0, (1 - abs(u) ** 2.6) * (1 - abs(v) ** 2.6)) ** 0.42
                pinch = 1 - 0.07 * (1 - t) * abs(u * v)
                verts.append((cx + u * w / 2 * pinch, cy + v * d / 2 * pinch, z0 + h / 2 + side * h / 2 * t))
        for j in range(n):
            for i in range(n):
                a = base + j * (n + 1) + i
                q = (a, a + 1, a + n + 2, a + n + 1)
                faces.append(q if side > 0 else q[::-1])
    return k.mesh(material, verts, faces, smooth=True)


def glassy(name, colour, transmission, rough=0.05):
    """A tinted see-through material of our own, in the library's naming so the export keeps its colour."""
    m = bpy.data.materials.get('lib ' + name)
    if not m:
        m = style.mat(colour).copy()
        m.name = 'lib ' + name
        b = m.node_tree.nodes['Principled BSDF']
        b.inputs['Transmission Weight'].default_value = transmission
        b.inputs['Roughness'].default_value = rough
        m['hex'] = colour
    return m


def cloth(name, colour, rough=0.92):
    """A matt woven material of our own."""
    glassy(name, colour, 0.0, rough)
    return name


def rod(k, material, a, b, r, sides=8):
    return k.tube(material, [a, b], r, sides=sides)


# ---------------------------------------------------------------- office

def desk(k, piece):
    W, D, H = k.W, k.D, k.H
    k.box(k.main, 0, W, 0, D, H - 32, H, bevel=4)
    for x in (W * 0.16, W * 0.84):
        k.rounded('black', x - 40, x + 40, D * 0.12, D * 0.92, 0, 28, 20, bevel=8)
        k.box('black', x - 40, x + 40, D * 0.5, D * 0.5 + 62, 28, H * 0.55, bevel=3)
        k.box('black', x - 34, x + 34, D * 0.5 + 6, D * 0.5 + 56, H * 0.55, H - 62, bevel=3)
        k.box('black', x - 30, x + 30, D * 0.14, D * 0.9, H - 62, H - 32)
    k.box('black', W * 0.16, W * 0.84, D * 0.5 + 8, D * 0.5 + 50, H - 82, H - 40)
    k.box('black', W * 0.64, W * 0.78, 30, 80, H - 58, H - 32)
    k.box('screen', W * 0.665, W * 0.70, 27, 30, H - 52, H - 40, bevel=0)
    for i in range(4):
        k.box('grey', W * 0.71 + i * 22, W * 0.71 + i * 22 + 12, 27, 30, H - 50, H - 42, bevel=0)
    k.tube('black', [(W * 0.45, D * 0.8, H - 35), (W * 0.47, D * 0.85, H - 190), (W * 0.55, D * 0.85, H - 210), (W * 0.62, D * 0.8, H - 35)], 4, sides=6)


def monitor(k, piece):
    W, D, H = k.W, k.D, k.H
    low, y = H - 365, D * 0.28
    k.box('black', 0, W, y, y + 14, low, H, bevel=3)
    k.box('#17386a', 7, W - 7, y - 1.5, y, low + 20, H - 7, bevel=0)
    k.box('black', W * 0.14, W * 0.86, y + 14, y + 46, low + 40, H - 80, bevel=14)
    k.box('grey', W / 2 - 18, W / 2 + 18, y - 1.5, y, low + 7, low + 13, bevel=0)
    profile(k, 'black', W / 2 - 34, W / 2 + 34, [(y + 46, low + 150), (y + 74, low + 150), (y + 90, 10), (y + 62, 10)])
    k.rounded('black', W / 2 - 130, W / 2 + 130, D * 0.12, D, 0, 12, 40, bevel=4)
    if 'cent' in piece.get('name', '').lower():
        k.rounded('black', W * 0.14, W * 0.86, y - 22, y + 6, H - 3, H + 18, 10, bevel=8)


def pc_tower(k, piece):
    W, D, H = k.W, k.D, k.H
    case = k.main
    k.box(case, 8, W - 8, 14, D, 12, H - 6, bevel=10)
    k.rounded(case, 8, W - 8, 0, 20, 12, H - 6, 6, bevel=3)
    cols, rows = 9, 30
    dx, dz = (W - 60) / cols, (H - 90) / rows
    verts, faces = [], []
    for j in range(rows):
        for i in range(cols if j % 2 == 0 else cols - 1):
            cx, cz = 30 + dx * (i + 0.5 + (0.5 if j % 2 else 0)), 34 + dz * (j + 0.5)
            n = len(verts)
            verts += [(cx + 6.5 * math.cos(math.radians(a)), -0.8, cz + 6.5 * math.sin(math.radians(a))) for a in range(30, 390, 60)]
            faces.append([n + s for s in range(6)])
    k.mesh('black-matt', verts, faces)
    for i in range(5):
        k.box('steel-dark', W * 0.25 + i * 24, W * 0.25 + i * 24 + 12, 40, 52, H - 6, H - 4, bevel=0)
    for x in (30, W - 60):
        for y in (40, D - 90):
            k.box('grey', x, x + 30, y, y + 40, 0, 12)
    # hanging cradle
    for y in (D * 0.3, D * 0.7):
        k.box('steel-dark', 0, W, y, y + 40, 0, 4, bevel=1)
        for x in (0, W - 5):
            k.box('steel-dark', x, x + 5, y, y + 40, 0, H, bevel=1)


def office_chair(k, piece):
    W, D, H = k.W, k.D, k.H
    cx, cy = W / 2, D / 2
    leather = '#a8682f'
    seat = H * 0.51
    for i in range(5):
        a = math.radians(-90 + i * 72)
        ex, ey = cx + 290 * math.cos(a), cy + 290 * math.sin(a)
        k.tube('black', [(cx, cy, 125), (cx + (ex - cx) * 0.5, cy + (ey - cy) * 0.5, 100), (ex, ey, 72)], 19, sides=8)
        rod(k, 'black', (ex, ey, 72), (ex, ey, 45), 11)
        for off in (-17, 6):
            k.cyl('black-matt', ex + off, ex + off + 11, ey - 27, ey + 27, 0, 54, axis='x', segments=20)
        k.box('black', ex - 7, ex + 7, ey - 18, ey + 18, 30, 55)
    k.cyl('black', cx - 42, cx + 42, cy - 42, cy + 42, 90, 145)
    k.cyl('black', cx - 30, cx + 30, cy - 30, cy + 30, 140, 300)
    k.cyl('chrome', cx - 18, cx + 18, cy - 18, cy + 18, 300, seat - 100)
    k.box('black', cx - 110, cx + 110, cy - 100, cy + 110, seat - 105, seat - 75, bevel=8)
    k.tube('black', [(cx + 100, cy, seat - 90), (cx + 200, cy - 20, seat - 105), (cx + 215, cy - 30, seat - 135)], 8)
    soft(k, leather, W * 0.1, W * 0.9, 45, D - 90, seat - 78, seat, radius=90, edge=30)
    back = [(D - 150, seat - 20), (D - 118, seat + 100), (D - 88, seat + 190), (D - 52, H - 40), (D - 38, H),
            (D, H - 12), (D - 22, seat + 190), (D - 55, seat + 90), (D - 85, seat - 40)]
    profile(k, leather, W * 0.14, W * 0.86, back, bevel=28)
    profile(k, '#b37238', W * 0.24, W * 0.76, [(D - 122, seat + 105), (D - 92, seat + 195), (D - 60, H - 80), (D - 40, H - 80), (D - 85, seat + 105)], bevel=8)
    for x, s in ((W * 0.055, 1), (W * 0.945, -1)):
        k.tube('black', [(x + s * 70, cy + 20, seat - 90), (x, cy + 20, seat - 80), (x, cy + 10, seat + 20),
                         (x, cy - 10, seat + 160), (x, cy - 40, seat + 190), (x, D - 190, seat + 195), (x, D - 90, seat + 190)], 11)
        k.rounded(leather, x - 24, x + 24, cy - 140, cy + 110, seat + 196, seat + 222, 20, bevel=9)


def chair(k, piece):
    """A lounge chair: ribbed upholstered seat and back in a chrome tube frame."""
    W, D, H = k.W, k.D, k.H
    fabric, rib = cloth('corduroy', '#3f4046'), cloth('corduroy rib', '#4b4c52')
    seat = 420
    soft(k, fabric, 45, W - 45, 20, D - 130, seat - 135, seat, radius=50, edge=45)
    back = [(D - 215, seat - 30), (D - 145, seat - 30), (D - 5, H - 30), (D - 25, H), (D - 80, H), (D - 110, H - 25)]
    profile(k, fabric, 45, W - 45, back, bevel=32)
    n = 17
    step = (W - 150) / n
    for i in range(n):
        x = 75 + i * step
        k.box(rib, x, x + step * 0.55, 60, D - 185, seat - 2, seat + 4, bevel=3)
        profile(k, rib, x, x + step * 0.55, [(D - 205, seat + 30), (D - 191, seat + 26), (D - 96, H - 62), (D - 110, H - 58)], bevel=3)
    for x in (22, W - 22):
        k.tube('chrome', [(x, D - 120, seat - 70), (x, 70, seat - 70), (x, 35, seat - 85), (x, 25, seat - 130),
                          (x, 25, 60), (x, 35, 25), (x, 70, 14), (x, D - 60, 14), (x, D - 30, 26),
                          (x, D - 35, 60), (x, D - 190, seat - 60), (x, D - 140, seat + 60), (x, D - 55, H - 140)], 14)
    for y, z in ((70, seat - 140), (D - 190, seat - 80)):
        rod(k, 'chrome', (22, y, z), (W - 22, y, z), 11)


# ---------------------------------------------------------------- media

def red_cabinet(k):
    """A steel cabinet with two louvred doors on short legs."""
    W, D, H = k.W, k.D, k.H
    paint = glassy('red-gloss', '#c01f1c', 0.0, 0.18)
    foot = 110
    for x in (25, W - 65):
        for y in (25, D - 65):
            k.box('red', x, x + 40, y, y + 40, 0, foot, bevel=4)
    k.box('red', 0, W, 14, D, foot, H - 16, bevel=4)
    k.box('red', 0, W, 0, D, H - 16, H, bevel=4)
    for a, b in ((14, W / 2 - 2), (W / 2 + 2, W - 14)):
        k.box('red', a, b, 2, 14, foot + 14, H - 26, bevel=3)
        outer = a + 60 if a < W / 2 else b - 250
        for group in (foot + 90, H - 210):
            for i in range(4):
                z = group + i * 30
                k.box('#6d0f10', outer, outer + 190, 0.8, 2, z, z + 9, bevel=0)
                profile(k, 'red', outer, outer + 190, [(2, z + 9), (-3, z + 9), (2, z + 18)], bevel=1)
    for x in (W / 2 - 40, W / 2 + 40):
        k.cyl('chrome', x - 11, x + 11, -8, 2, foot + 250, foot + 272, axis='y')
        k.box('black', x - 2, x + 2, -9, -8, foot + 255, foot + 267, bevel=0)
    for ob in k.objects:
        if ob.data.materials[0].name == 'lib red':
            ob.data.materials[0] = paint


def record_cabinet(k):
    """A low open wooden stand with a shelf for records."""
    W, D, H = k.W, k.D, k.H
    wood = k.main
    k.box(wood, 0, W, 0, D, H - 30, H, bevel=6)
    for x in (18, W - 58):
        for y in (20, D - 60):
            k.box(wood, x, x + 40, y, y + 40, 0, H - 30, bevel=6)
    k.box(wood, 30, W - 30, 20, D - 20, 90, 115, bevel=4)
    for x in (28, W - 48):
        k.box(wood, x, x + 20, 58, D - 58, H - 90, H - 30)
        k.box(wood, x, x + 20, 58, D - 58, 115, 240)
    k.box(wood, 58, W - 58, D - 40, D - 20, 115, 240)
    k.box(wood, 58, W - 58, D - 40, D - 20, H - 90, H - 30)


def low_cabinet(k, piece):
    if k.main == 'red':
        red_cabinet(k)
    else:
        record_cabinet(k)


def turntable(k, piece):
    W, D, H = k.W, k.D, k.H
    for x in (20, W - 70):
        for y in (20, D - 70):
            k.cyl('black', x, x + 50, y, y + 50, 0, 16)
    k.box('steel', 0, W, 0, D, 16, 72, bevel=6)
    k.box('black', 0, W, -1, 0, 18, 30, bevel=0)
    cx, cy, r = W * 0.42, D * 0.5, min(W * 0.34, D * 0.43)
    k.cyl('steel-dark', cx - r, cx + r, cy - r, cy + r, 72, 84, segments=48)
    k.cyl('black-gloss', cx - r + 6, cx + r - 6, cy - r + 6, cy + r - 6, 84, 88, segments=48)
    k.cyl('red', cx - 45, cx + 45, cy - 45, cy + 45, 88, 89, segments=32)
    k.cyl('chrome', cx - 4, cx + 4, cy - 4, cy + 4, 89, 101, segments=12)
    k.cyl('black', W - 85, W - 35, D - 105, D - 55, 72, 92)
    k.tube('chrome', [(W - 60, D - 80, 102), (W - 55, D * 0.42, 104), (W * 0.66, D * 0.22, 98)], 5)
    k.box('black', W * 0.64, W * 0.69, D * 0.18, D * 0.26, 88, 102)
    for i in range(3):
        k.cyl('chrome', W - 70, W - 46, 30 + i * 34, 54 + i * 34, 72, 80)
    cover = glassy('smoked acrylic', '#8a8580', 0.95, 0.03)
    for part in ((6, W - 6, 6, D - 6, H - 4, H), (6, W - 6, 6, 10, 74, H - 4), (6, W - 6, D - 10, D - 6, 74, H - 4),
                 (6, 10, 10, D - 10, 74, H - 4), (W - 10, W - 6, 10, D - 10, 74, H - 4)):
        ob = k.box('glass', *part, bevel=1)
        ob.data.materials[0] = cover
    for x in (W * 0.2, W * 0.76):
        k.box('steel-dark', x, x + 30, D - 8, D, 56, 90)


def speaker(k, piece):
    W, D, H = k.W, k.D, k.H
    k.box('black', 8, W - 8, 8, D - 8, 0, 25, bevel=2)
    k.box('#1d1c1b', 0, W, 22, D, 25, H, bevel=5)
    k.rounded('#101011', 4, W - 4, 0, 22, 30, H - 5, 8, bevel=5)
    k.box('steel-dark', W / 2 - 22, W / 2 + 22, -1.2, 0, 60, 70, bevel=0)
    k.cyl('black-matt', W / 2 - 35, W / 2 + 35, D - 2, D + 1, 140, 210, axis='y')
    for x in (W / 2 - 40, W / 2 + 20):
        k.cyl('brass', x, x + 20, D - 2, D + 6, 240, 260, axis='y')


def tv(k, piece):
    W, D, H = k.W, k.D, k.H
    k.box('black', 0, W, 0, 14, 0, H, bevel=3)
    k.box('black-gloss', 8, W - 8, -1.2, 0, 14, H - 8, bevel=0)
    k.box('black-matt', W * 0.1, W * 0.9, 14, 48, 40, H * 0.62, bevel=14)
    k.box('steel-dark', W / 2 - 20, W / 2 + 20, -2, -1.2, 5, 9, bevel=0)
    for x in (W * 0.33, W * 0.67 - 30):
        k.box('black', x, x + 30, 48, D - 8, H * 0.2, H * 0.55)
    k.box('black', W * 0.3, W * 0.7, D - 8, D, H * 0.25, H * 0.5)


# ---------------------------------------------------------------- living

def wire_rack(k):
    """Wall racks of chrome wire: tiers with a front rail."""
    W, D, H = k.W, k.D, k.H
    wire = k.main
    for x in (12, W - 12):
        k.tube(wire, [(x, D - 5, 4), (x, D - 5, H - 20), (x, D - 14, H - 5), (x, D - 30, H - 5)], 4.5)
    tiers = 4
    for t in range(tiers):
        z = 8 + t * (H - 90) / (tiers - 1)
        for y, zz in ((5, z), (D - 8, z), (5, z + 55)):
            rod(k, wire, (4, y, zz), (W - 4, y, zz), 3.5)
        for x in (5, W - 5):
            k.tube(wire, [(x, D - 8, z), (x, 5, z), (x, 5, z + 55), (x, D - 8, z + 55)], 3.5, sides=6)
        for i in range(1, 9):
            rod(k, wire, (i * W / 9, 5, z), (i * W / 9, D - 8, z), 2, sides=6)


def wall_shelf(k, piece):
    W, D, H = k.W, k.D, k.H
    if k.main in ('chrome', 'steel'):
        wire_rack(k)
        return
    k.box(k.main, 0, W, 0, D, 6, H, bevel=3)
    for x in (W * 0.14, W * 0.86 - 22):
        k.box('black', x, x + 22, 30, D, 0, 6, bevel=1)
        k.box('black', x, x + 22, D - 6, D + 1, 0, H, bevel=1)
        k.box('black', x, x + 22, 28, 36, 0, 16, bevel=1)


def sofa(k, piece):
    W, D, H = k.W, k.D, k.H
    body, seatc = cloth('velvet brown', '#74431f'), cloth('velvet brown light', '#7f4a23')
    foot, arm = 140, 190
    for x in (60, W / 2 - 18, W - 95):
        for y in (50, D - 90):
            k.cyl('black', x, x + 36, y, y + 36, 0, foot + 5)
    k.rounded(body, 10, W - 10, 25, D - 10, foot, 280, 30, bevel=14)
    for x in (0, W - arm):
        soft(k, body, x, x + arm, 0, D, foot + 10, 610, radius=55, edge=50)
    k.rounded(body, arm - 10, W - arm + 10, D - 150, D, 280, 700, 40, bevel=30)
    each = (W - 2 * arm) / 3
    for i in range(3):
        a, b = arm + i * each + 3, arm + (i + 1) * each - 3
        soft(k, seatc, a, b, 5, D - 270, 278, 445, radius=45, edge=50)
        back = [(D - 340, 430), (D - 215, 430), (D - 90, H - 10), (D - 120, H), (D - 200, H), (D - 250, H - 40)]
        profile(k, seatc, a + 12, b - 12, back, bevel=50)


def trolley(k):
    """A black three tier side trolley with raised shelf edges."""
    W, D, H = k.W, k.D, k.H
    for x in (8, W - 26):
        for y in (8, D - 26):
            k.box('black', x, x + 18, y, y + 18, 50, H, bevel=4)
            k.cyl('black-matt', x - 1, x + 19, y - 8, y + 26, 0, 34, axis='x', segments=18)
            k.box('black', x + 2, x + 16, y + 3, y + 15, 24, 52)
    for z in (110, (110 + H - 55) / 2, H - 55):
        verts_y = D - 36
        for i in range(17):
            y = 18 + i * verts_y / 17
            k.box('black-matt', 26, W - 26, y, y + 8, z, z + 4, bevel=0)
        for i in range(1, 6):
            x = i * W / 6
            k.box('black-matt', x - 4, x + 4, 18, D - 18, z - 1, z + 1, bevel=0)
        for y in (8, D - 18):
            k.box('black', 26, W - 26, y, y + 10, z - 6, z + 38, bevel=3)
        for x in (8, W - 18):
            k.box('black', x, x + 10, 26, D - 26, z - 6, z + 38, bevel=3)


def c_table(k):
    """A wooden top on a C shaped black steel frame with castors."""
    W, D, H = k.W, k.D, k.H
    k.box(k.main, 0, W, 0, D, H - 28, H, bevel=5)
    for x in (30, W - 60):
        k.box('black', x, x + 30, D - 70, D - 40, 55, H - 28, bevel=4)
        k.box('black', x, x + 30, 40, D - 40, 55, 80, bevel=4)
        k.box('black', x, x + 30, 60, D - 40, H - 52, H - 28, bevel=4)
        for y in (60, D - 75):
            k.cyl('black-matt', x + 5, x + 25, y - 24, y + 24, 0, 48, axis='x', segments=18)
            k.box('black', x + 8, x + 22, y - 9, y + 9, 36, 58)
    for y in (55, D - 70):
        k.box('black', 60, W - 60, y, y + 25, 56, 78)


def side_table(k, piece):
    if k.main == 'black':
        trolley(k)
    else:
        c_table(k)


def round_table(k, piece):
    W, D, H = k.W, k.D, k.H
    cx, cy, r = W / 2, D / 2, min(W, D) / 2
    k.prism('black', ngon(cx, cy, r, 64), H - 55, H - 8, bevel=4)
    k.prism(k.main, ngon(cx, cy, r - 14, 64), H - 14, H, bevel=3)
    span = r - 14
    for i in range(-3, 4):
        x = i * span / 3.6
        h = math.sqrt(max(0.0, span * span - x * x)) - 6
        k.box('#3f2b1c', cx + x - 1.2, cx + x + 1.2, cy - h, cy + h, H - 0.3, H + 0.3, bevel=0)
    for a in (45, 135, 225, 315):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))

        def at(rad, side, z):
            return (cx + c * rad - s * side, cy + s * rad + c * side, z)
        verts = [at(r * 0.82, -18, 0), at(r * 0.90, -18, 0), at(r * 0.90, 18, 0), at(r * 0.82, 18, 0),
                 at(r * 0.50, -35, H - 55), at(r * 0.72, -35, H - 55), at(r * 0.72, 35, H - 55), at(r * 0.50, 35, H - 55)]
        k.mesh('black', verts, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], bevel=5)


def bookcase(k, piece):
    """A steel framed open shelf unit: wooden shelves, a wire mesh bottom shelf, a middle upright."""
    W, D, H = k.W, k.D, k.H
    p = 26
    for x in (0, W / 2 - p / 2, W - p):
        for y in (0, D - p):
            k.box('black', x, x + p, y, y + p, 0, H - 24, bevel=4)
    levels = (H - 24, H * 0.68, H * 0.39)
    for z in levels:
        k.box('#7a5236', 4, W - 4, 3, D - 3, z, z + 22, bevel=3)
    for z in levels + (110,):
        for y in (2, D - p + 2):
            k.box('black', p, W - p, y, y + p - 4, z - 14, z, bevel=2)
        for x in (2, W - p + 2):
            k.box('black', x, x + p - 4, p, D - p, z - 14, z, bevel=2)
    for i in range(1, 33):
        x = i * W / 33
        k.box('black-matt', x - 2, x + 2, p, D - p, 110, 113, bevel=0)
    for i in range(1, 11):
        y = i * D / 11
        k.box('black-matt', p, W - p, y - 2, y + 2, 108, 111, bevel=0)
    for z in levels + (110,):
        for x, s in ((p, 1), (W / 2 - p / 2, -1), (W / 2 + p / 2, 1), (W - p, -1)):
            profile(k, 'black', x - 1.5, x + 1.5, [(2, z - 14), (8, z - 14), (8, z - 60)], bevel=0)
            k.mesh('black', [(x, 4, z - 14), (x + s * 48, 4, z - 14), (x, 4, z - 62)], [(0, 1, 2)])


# ---------------------------------------------------------------- hall

def shoe_rack(k, piece):
    W, D, H = k.W, k.D, k.H
    wire = 'chrome'
    units = max(1, round(W / 600))
    uw = W / units
    for u in range(units):
        x0, x1 = u * uw + 4, (u + 1) * uw - 4
        for x in (x0 + 13, x1 - 13):
            for y in (13, D - 13):
                k.cyl(wire, x - 12.5, x + 12.5, y - 12.5, y + 12.5, 20, H - 8, segments=16)
                k.cyl('black', x - 16, x + 16, y - 16, y + 16, 0, 20, segments=12)
                k.cyl('black', x - 14, x + 14, y - 14, y + 14, H - 8, H, segments=12)
        for i in range(4):
            z = 90 + i * (H - 150) / 3
            for x in (x0 + 13, x1 - 13):
                for y in (13, D - 13):
                    k.cyl(wire, x - 19, x + 19, y - 19, y + 19, z - 16, z + 18, segments=16)
            for y in (13, D - 13):
                for zz in (z - 14, z + 12):
                    rod(k, wire, (x0 + 13, y, zz), (x1 - 13, y, zz), 4, sides=6)
                for n in range(1, 14):
                    xx = x0 + 13 + n * (uw - 34) / 14
                    rod(k, wire, (xx, y, z - 14 + (26 if n % 2 else 0)), (xx + (uw - 34) / 14, y, z - 14 + (0 if n % 2 else 26)), 2, sides=4)
            for x in (x0 + 13, x1 - 13):
                rod(k, wire, (x, 13, z + 12), (x, D - 13, z + 12), 4, sides=6)
            count = int((uw - 40) / 24)
            for n in range(1, count):
                xx = x0 + 13 + n * (uw - 34) / count
                rod(k, wire, (xx, 8, z + 13), (xx, D - 8, z + 13), 2.6, sides=6)


def coat_rack(k, piece):
    W, D, H = k.W, k.D, k.H
    k.box(k.main, 0, W, 0, D, H - 38, H, bevel=5)
    rail_y, rail_z = D * 0.4, 75
    for x in (45, W / 2, W - 45):
        k.box('black', x - 17, x + 17, D - 8, D, 0, H - 38, bevel=2)
        k.box('black', x - 17, x + 17, 40, D - 8, H - 46, H - 38, bevel=2)
        rod(k, 'black', (x, D - 8, 18), (x, rail_y, rail_z), 10)
        rod(k, 'black', (x, rail_y, rail_z), (x, rail_y, H - 44), 12)
        k.cyl('black', x - 20, x + 20, rail_y - 20, rail_y + 20, rail_z - 20, rail_z + 20, segments=16)
    rod(k, 'black', (10, rail_y, rail_z), (W - 10, rail_y, rail_z), 14, sides=16)
    for x in (10, W - 10):
        k.cyl('black', x - 10, x + 10, rail_y - 20, rail_y + 20, rail_z - 20, rail_z + 20, axis='x')


# ---------------------------------------------------------------- cupboards

def knob(k, x, z, material='white'):
    k.cyl(material, x - 9, x + 9, 0, 7, z - 9, z + 9, axis='y', segments=20)
    k.cyl('steel', x - 4, x + 4, -1, 0, z - 4, z + 4, axis='y', segments=12)


def grid_cabinet(k, cols, rows):
    """A cabinet built from stacked frames with push doors, two open niches and square legs."""
    W, D, H = k.W, k.D, k.H
    main = k.main
    foot = 100
    cw, ch = W / cols, (H - foot) / rows
    for i in range(cols + 1):
        x = min(max(i * cw - 25, 25), W - 75)
        for y in (30, D - 80):
            k.box('black', x, x + 50, y, y + 50, 0, foot, bevel=3)

    def frame(x0, x1, z0, z1):
        k.box(main, x0, x0 + 18, 22, D, z0, z1, bevel=1)
        k.box(main, x1 - 18, x1, 22, D, z0, z1, bevel=1)
        k.box(main, x0 + 18, x1 - 18, 22, D, z0, z0 + 18, bevel=1)
        k.box(main, x0 + 18, x1 - 18, 22, D, z1 - 18, z1, bevel=1)
        k.box(main, x0 + 18, x1 - 18, D - 8, D, z0 + 18, z1 - 18, bevel=0)

    def door(x0, x1, z0, z1):
        k.box(main, x0 + 3, x1 - 3, 0, 20, z0 + 3, z1 - 3, bevel=1.5)

    for c in range(cols):
        for r in range(rows):
            x0, x1, z0, z1 = c * cw, (c + 1) * cw, foot + r * ch, foot + (r + 1) * ch
            frame(x0, x1, z0, z1)
            top = r == rows - 1
            if c or top:
                door(x0, x1, z0, z1)
                continue
            if r == 0:
                split = z0 + ch * 0.45
                door(x0, x1, z0, split)
                shelf = [split + 2, split + (z1 - split) * 0.55]
            else:
                split = z0 + ch * 0.6
                door(x0, x1, split, z1)
                shelf = [z0 + ch * 0.3]
                k.box(main, x0 + 18, x1 - 18, 22, D - 8, split - 8, split + 10, bevel=1)
            for z in shelf:
                k.box(main, x0 + 18, x1 - 18, 24, D - 8, z, z + 18, bevel=1)


def panel_wardrobe(k, doors, mirror_at=-1):
    W, D, H = k.W, k.D, k.H
    main = k.main
    k.box(main, 0, W, 60, D, 0, 45, bevel=1)
    k.box(main, 0, W, 26, D, 45, H, bevel=2)
    dw = W / doors
    for i in range(doors):
        a, b = i * dw + 3.5, (i + 1) * dw - 3.5
        if i == mirror_at:
            k.box('steel', a, b, 8, 24, 50, H - 4, bevel=2)
            k.box('mirror', a + 14, b - 14, 6.5, 8, 64, H - 18, bevel=0)
        else:
            k.box(main, a, b, 6, 24, 50, H - 4, bevel=2)
        knob(k, b - 28 if i % 2 == 0 else a + 28, 1080, 'steel' if i == mirror_at else main)


def wardrobe(k, piece):
    found = re.search(r'(\d)x(\d)', piece.get('name', ''))
    if found:
        grid_cabinet(k, int(found.group(1)), int(found.group(2)))
    else:
        panel_wardrobe(k, max(1, round(k.W / 500)))


def mirror_wardrobe(k, piece):
    panel_wardrobe(k, max(1, round(k.W / 490)), mirror_at=0)


# ---------------------------------------------------------------- bedroom

def bed(k, piece):
    W, D, H = k.W, k.D, k.H
    weave, trim = cloth('weave grey', '#8f9197'), cloth('weave seam', '#74767c')
    head = 100
    for x in (60, W - 110):
        for y in (60, D - head - 60):
            k.cyl('chrome', x, x + 50, y, y + 50, 0, 160)
            k.cyl('black', x - 1, x + 51, y - 1, y + 51, 0, 8)
    k.rounded(weave, 0, W, 0, D - head, 160, 385, 45, bevel=18)
    k.rounded(trim, -1.5, W + 1.5, -1.5, D - head, 268, 273, 46, bevel=1)
    k.rounded(weave, 0, W, D - head, D, 160, H, 30, bevel=35)
    soft(k, 'linen', 8, W - 8, 8, D - head - 4, 385, 605, radius=70, edge=55)
    sage = cloth('sage cotton', '#87966f')
    pillow(k, sage, W * 0.27, D - head - 250, 595, 650, 420, 160)
    pillow(k, sage, W * 0.73, D - head - 250, 595, 650, 420, 160)
    # duvet folded over the foot end
    soft(k, sage, 30, W - 30, 90, 640, 600, 655, radius=110, edge=28)
    soft(k, cloth('sage cotton light', '#93a27b'), 50, W - 45, 150, 560, 650, 705, radius=130, edge=30)
    for i, y in enumerate((230, 330, 430)):
        k.tube('#87956f', [(70, y, 702), (W * 0.3, y + 25 - i * 20, 708), (W * 0.62, y - 30 + i * 12, 706), (W - 70, y + 10, 701)], 9, sides=6)


def nightstand(k, piece):
    W, D, H = k.W, k.D, k.H
    wood = '#d2b48c'
    cx, cy, r = W / 2, D / 2, min(W, D) / 2
    for a in (-90, 30, 150):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        k.tube(wood, [(cx + c * (r - 30), cy + s * (r - 30), 0), (cx + c * (r - 75), cy + s * (r - 75), H * 0.55)], 17)
    k.prism(wood, ngon(cx, cy, r - 8), H * 0.55, H * 0.6, bevel=5)
    k.prism(wood, ngon(cx, cy, r - 18, 112, ripple=7), H * 0.6, H - 45, bevel=0)
    k.prism(wood, ngon(cx, cy, r - 8), H - 45, H - 22, bevel=4)
    k.prism(wood, ngon(cx, cy, r), H - 22, H, bevel=7)
    k.box('#7d6344', cx + 30, cx + 40, cy - r + 8, cy - r + 16, H * 0.66, H * 0.82, bevel=2)


# ---------------------------------------------------------------- small things

def crate(k, piece):
    W, D, H = k.W, k.D, k.H
    m = k.main
    t = 14
    k.box(m, t, W - t, t, D - t, 0, 10)
    for x in (0, W - 30):
        for y in (0, D - 30):
            k.box(m, x, x + 30, y, y + 30, 0, H, bevel=6)
    for z0, z1 in ((0, 40), (H * 0.45, H * 0.58), (H - 48, H)):
        for y in (0, D - t):
            k.box(m, 30, W - 30, y, y + t, z0, z1, bevel=3)
        for x in (0, W - t):
            k.box(m, x, x + t, 30, D - 30, z0, z1, bevel=3)
    for z0, z1 in ((40, H * 0.45), (H * 0.58, H - 48)):
        nx, ny = int((W - 60) / 30), int((D - 60) / 30)
        for i in range(1, nx):
            x = 30 + i * (W - 60) / nx
            for y in (3, D - 11):
                k.box(m, x - (30 if i % 5 == 0 else 8), x + (30 if i % 5 == 0 else 8), y, y + 8, z0, z1, bevel=1)
        for i in range(1, ny):
            y = 30 + i * (D - 60) / ny
            for x in (3, W - 11):
                k.box(m, x, x + 8, y - 8, y + 8, z0, z1, bevel=1)


def door_stop(k, piece):
    W, D, H = k.W, k.D, k.H
    k.cyl('steel', 0, W, 0, D, 0, H * 0.3, segments=40, bevel=3)
    k.cyl('black-matt', 2, W - 2, 2, D - 2, H * 0.3, H * 0.62, segments=40, bevel=6)
    k.cyl('steel', 0, W, 0, D, H * 0.62, H, segments=40, bevel=8)


BUILDERS = {
    'desk': desk, 'monitor': monitor, 'pc-tower': pc_tower, 'chair': chair, 'office-chair': office_chair,
    'low-cabinet': low_cabinet, 'turntable': turntable, 'speaker': speaker, 'tv': tv, 'wall-shelf': wall_shelf,
    'sofa': sofa, 'side-table': side_table, 'round-table': round_table, 'bookcase': bookcase, 'shoe-rack': shoe_rack,
    'coat-rack': coat_rack, 'wardrobe': wardrobe, 'mirror-wardrobe': mirror_wardrobe, 'bed': bed,
    'nightstand': nightstand, 'crate': crate, 'door-stop': door_stop,
}
