"""Dollhouse renders and light models of every room and of the whole home, from a floor plan, in the central style.

blender --background --factory-startup --python rooms.py -- [--only TEXT] [--preview] [--no-render] [--profile NAME] [--data DIR]

Walls, openings, rooms and annexes come from the plan; furniture shapes from BUILDERS in kinds_*.py (a plain box when
a kind has none). Walls near the camera are cut low. A room whose window is on its near side is turned half round, so
the camera and light of the library stay the same for every picture.
"""
import argparse, glob, importlib, json, math, os, sys, time, traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
import style  # noqa: E402

LIB = style.library_dir()
S = style.S

ap = argparse.ArgumentParser()
ap.add_argument('--only', help='comma list of room ids, or home')
ap.add_argument('--preview', action='store_true')
ap.add_argument('--no-render', action='store_true')
ap.add_argument('--profile', default='main')
ap.add_argument('--data', default=os.path.dirname(LIB))
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
OUT = os.path.join(LIB, 'preview' if A.preview else 'items')
TILED = ('bath', 'toilet')
OUTSIDE = ('balcon', 'terrace')
ELEVATION = 48.0
# extra pictures of every room and the home, shown as thumbnails under the main one: (name, azimuth, elevation)
VIEWS = (('1-top', 0.0, 89.9), ('2-front', -6.0, 30.0), ('3-side', -66.0, 32.0))


def builders():
    found = {}
    for path in sorted(glob.glob(os.path.join(HERE, 'kinds_*.py'))):
        found.update(importlib.import_module(os.path.basename(path)[:-3]).BUILDERS)
    return found


def box_of(poly):
    xs, ys = [p[0] for p in poly], [p[1] for p in poly]
    return (min(xs), min(ys), max(xs), max(ys))


def clip(rect, area):
    x0, y0, x1, y1 = max(rect[0], area[0]), max(rect[1], area[1]), min(rect[2], area[2]), min(rect[3], area[3])
    return (x0, y0, x1, y1) if x1 - x0 > 15 and y1 - y0 > 15 else None


class Scene:
    """One picture: a Kit in plan millimetres (Kit(0,0,0) maps them straight to Blender) plus the placed furniture."""

    def __init__(self, plan, kinds, area, low, outer):
        style.reset()
        self.plan, self.kinds, self.area, self.low, self.outer = plan, kinds, area, low, outer
        self.k = style.Kit(0, 0, 0, 'plaster', 'shell')
        self.objects = []
        self.heights = plan['settings']

    def box(self, material, rect, z0, z1, bevel=1.5):
        if rect and z1 - z0 > 1:
            self.objects.append(self.k.box(material, rect[0], rect[2], rect[1], rect[3], z0, z1, bevel=bevel))

    def limit(self, rect):
        """How high a wall piece may stand: low when it is between the camera and what it looks at."""
        return self.low(rect) if self.low else self.heights['wall']

    def wall(self, rect, z0=0, z1=None):
        rect = clip(rect, self.area)
        if not rect:
            return
        top = min(z1 or self.heights['wall'], self.limit(rect))
        self.box('plaster', rect, z0, top)
        if top < (z1 or self.heights['wall']):
            self.box('steel-dark' if False else '#55585e', rect, top, top + 12, 0.5)

    def floor(self, rect, name):
        rect = clip(rect, self.area)
        if not rect:
            return
        low = name.lower()
        if any(w in low for w in TILED):
            self.box('grout', rect, -40, -4, 0)
            step = 300
            x = rect[0]
            while x < rect[2]:
                y = rect[1]
                while y < rect[3]:
                    self.box('tile', (x + 2, y + 2, min(x + step - 2, rect[2]), min(y + step - 2, rect[3])), -10, 0, 1)
                    y += step
                x += step
        elif any(w in low for w in OUTSIDE):
            self.box('grey', rect, -40, 0)
        else:
            self.box('grout', rect, -40, -3, 0)
            row, y = 0, rect[1]
            while y < rect[3]:
                x = rect[0] - (row * 437) % 1200
                while x < rect[2]:
                    plank = clip((x + 0.6, y + 0.6, x + 1199.4, y + 189.4), rect)
                    self.box('floor', plank, -12, 0, 0.6)
                    x += 1200
                y += 190
                row += 1

    def opening_frame(self, rect, z0, z1, material, width=45):
        """Jambs, head and sill of an opening; rect is the hole through the wall."""
        x0, y0, x1, y1 = rect
        along_x = x1 - x0 >= y1 - y0
        if along_x:
            for a, b in ((x0, x0 + width), (x1 - width, x1)):
                self.box(material, (a, y0, b, y1), z0, z1)
            bar = (x0, y0, x1, y1)
        else:
            for a, b in ((y0, y0 + width), (y1 - width, y1)):
                self.box(material, (x0, a, x1, b), z0, z1)
            bar = (x0, y0, x1, y1)
        self.box(material, bar, z1 - width, z1)
        if z0 > 0:
            self.box(material, bar, z0, z0 + width)

    def door(self, d):
        rect = d.get('rect')
        h = self.heights
        if rect and clip(rect, self.area):
            seen = clip(rect, self.area)
            top = self.limit(seen)
            self.floor(rect, 'sill')
            self.wall(rect, h['door'], h['wall']) if top >= h['wall'] else None
            if d.get('state') != 'removed':
                self.opening_frame(rect, 0, min(h['door'], top), 'white', 40)
        if d.get('state') == 'removed':
            return
        hinge, end = Vector(d['hinge']), Vector(d['open'] if d.get('state') == 'open' else d['closed'])
        if not (self.area[0] - 1 <= hinge.x <= self.area[2] + 1 and self.area[1] - 1 <= hinge.y <= self.area[3] + 1):
            return
        along = (end - hinge).normalized()
        side = Vector((-along.y, along.x)) * 20
        a, b = hinge + along * 40, end - along * 40
        top = min(h['door'] - 45, self.limit((min(a.x, b.x) - 20, min(a.y, b.y) - 20, max(a.x, b.x) + 20, max(a.y, b.y) + 20)))
        self.objects.append(self.k.prism('cream', [tuple(p) for p in (a - side, b - side, b + side, a + side)], 8, top, bevel=2))
        if top > 1100:
            at = b - along * 70
            for sign in (-1, 1):
                out = side * sign * 3
                self.objects.append(self.k.tube('chrome', [(at.x + out.x / 3, at.y + out.y / 3, 1040), (at.x + out.x, at.y + out.y, 1040),
                                                           (at.x + out.x - along.x * 110, at.y + out.y - along.y * 110, 1040)], 10))

    def window(self, w):
        rect = w['rect']
        if not clip(rect, self.area):
            return
        h = self.heights
        x0, y0, x1, y1 = rect
        balcony_door = w.get('kind') == 'door'
        z0, z1 = (0, h['head']) if balcony_door else (h['sill'], h['head'])
        top = self.limit(clip(rect, self.area))
        if z0:
            self.wall(rect, 0, z0)
        if top >= h['wall']:
            self.wall(rect, z1, h['wall'])
        mid = (y0 + y1) / 2
        frame = (x0, mid - 40, x1, mid + 40)
        cut = top < z1  # a near wall: keep the outline of the opening, without the glass that would hide the room
        self.opening_frame(frame, z0, z1, 'steel' if balcony_door else 'white', 65 if balcony_door else 55)
        if cut:
            return
        centre = (x0 + x1) / 2
        self.box('steel' if balcony_door else 'white', (centre - 30, mid - 35, centre + 30, mid + 35), z0, z1)
        self.box('glass', (x0 + 55, mid - 4, x1 - 55, mid + 4), z0 + 55, z1 - 55, 0)
        if not balcony_door:
            self.box('white', (x0 - 30, y1 - 20, x1 + 30, y1 + 60), z0 - 30, z0)

    def railing(self, poly, open_side):
        x0, y0, x1, y1 = box_of(poly)
        runs = [((x0 + 30, open_side), (x0 + 30, y0 + 30)), ((x0 + 30, y0 + 30), (x1 - 30, y0 + 30)), ((x1 - 30, y0 + 30), (x1 - 30, open_side))]
        for a, b in runs:
            self.objects.append(self.k.tube('steel', [(a[0], a[1], 1000), (b[0], b[1], 1000)], 25))
            a, b = Vector(a), Vector(b)
            n = max(1, round((b - a).length / 900))
            for i in range(n + 1):
                p = a.lerp(b, i / n)
                self.objects.append(self.k.tube('steel', [(p.x, p.y, 0), (p.x, p.y, 1000)], 18))
            self.box('glass', (min(a.x, b.x) - 4, min(a.y, b.y) - 4, max(a.x, b.x) + 4, max(a.y, b.y) + 4), 120, 900, 0)

    def piece(self, p):
        ident = 'piece-' + p['id']
        k = style.Kit(p['width'], p['depth'], p['height'], p.get('material') or 'white', ident)
        build = self.kinds.get(p.get('kind', 'box'))
        try:
            if build:
                build(k, p)
        except Exception:
            print('FAIL piece', p['id'], p.get('kind'), flush=True)
            traceback.print_exc()
        if not k.objects:
            k.box(k.main, 0, k.W, 0, k.D, 0, k.H)
        bpy.context.view_layer.update()
        place = Matrix.Translation(Vector((p['x'], p['y'], p.get('z') or 0)) * S) @ Matrix.Rotation(math.radians(p.get('rotation') or 0), 4, 'Z')
        moved = [(o, place @ o.matrix_world) for o in k.objects]
        for o, m in moved:
            o.matrix_world = m
        self.objects.extend(k.objects)


def slim(objects, path, meta):
    """Exports the light model, thinning the most detailed meshes until it fits the triangle budget (after rendering)."""
    ratio, keep = 1.0, list(objects)
    for _ in range(8):
        tris = style.export_model(keep, path, meta)
        if tris <= style.MAX_TRIANGLES:
            return tris
        ratio *= max(0.35, style.MAX_TRIANGLES / tris * 0.9)
        deps = bpy.context.evaluated_depsgraph_get()
        for o in keep:
            if o.type != 'MESH' or len(o.data.polygons) <= 60:
                continue
            md = o.modifiers.get('thin') or o.modifiers.new('thin', 'DECIMATE')
            md.ratio, md.show_render = ratio, False
        deps.update()
        if ratio < 0.2:  # still too big: drop the smallest details
            keep.sort(key=lambda o: -max(o.dimensions))
            keep = keep[:int(len(keep) * 0.85)]
    return tris


def shoot(ident, name, scene, turn, ref, elevation=ELEVATION):
    start = time.time()
    bpy.context.view_layer.update()
    tris = slim(scene.objects, os.path.join(OUT, ident + '.model.json'), None)
    lo, hi = style.bounds(scene.objects)
    size = [round((hi[i] - lo[i]) / S) for i in range(3)]
    if not A.no_render:
        if turn:
            centre = (lo + hi) / 2
            r = Matrix.Translation(centre) @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Translation(-centre)
            moved = [(o, r @ o.matrix_world) for o in scene.objects]
            for o, m in moved:
                o.matrix_world = m
        bpy.context.view_layer.update()
        style.studio(samples=24 if A.preview else style.SAMPLES, res=(800, 600) if A.preview else style.RES)
        style.camera(scene.objects, elevation=elevation, margin=1.04)
        style.catcher(scene.objects)
        style.render(os.path.join(OUT, ident + '.png'))
        if not A.preview:
            for view, azimuth, elev in VIEWS:
                style.camera(scene.objects, azimuth=azimuth, elevation=elev, margin=1.04)
                style.render(os.path.join(OUT, f'{ident}-{view}.png'))
    if not A.preview:
        os.makedirs(os.path.join(LIB, 'status'), exist_ok=True)
        with open(os.path.join(LIB, 'status', ident + '.json'), 'w', encoding='utf-8') as f:
            json.dump({'id': ident, 'app': 'home-inventory', 'profile': A.profile, 'ref': ref, 'name': name,
                       'kind': 'home' if ident == 'home' else 'room', 'model': True, 'render': not A.no_render,
                       'triangles': tris, 'builtSize': size}, f)
    print('OK', ident, tris, 'triangles', size, '%.0fs' % (time.time() - start), flush=True)


# the plan sides between the camera and the room, for each quarter turn of the picture
NEAR = {0: 'WS', 90: 'WN', 180: 'EN', -90: 'ES'}


def best_turn(room, pieces, windows):
    """The turn that hides the least: tall wide things against a near wall (seen from behind) cost most, a window a little."""
    x0, y0, x1, y1 = room
    cost = {}
    for turn, sides in NEAR.items():
        total = 0.0
        for p in pieces:
            quarter = round((p.get('rotation') or 0) / 90) % 2
            w, d = (p['depth'], p['width']) if quarter else (p['width'], p['depth'])
            gaps = {'W': p['x'] - w / 2 - x0, 'E': x1 - p['x'] - w / 2, 'S': p['y'] - d / 2 - y0, 'N': y1 - p['y'] - d / 2}
            touching = [s for s in sides if gaps[s] < 150]
            if touching:
                total += (d if touching[0] in 'WE' else w) * p['height']
        for win in windows:
            a, b, c, d = win['rect']
            side = 'S' if (b + d) / 2 < y0 else 'N' if (b + d) / 2 > y1 else 'W' if (a + c) / 2 < x0 else 'E'
            if side in sides:
                total += max(c - a, d - b) * 2000 * 0.15
        cost[turn] = total if turn == 0 else total * 1.1 + 100000  # the usual view wins a near tie
    return min(cost, key=cost.get)


def build_room(plan, kinds, room):
    g, h = plan['geometry'], plan['settings']
    x0, y0, x1, y1 = box_of(room['poly'])
    outside = any(w in (room.get('nameEn') or room['name']).lower() for w in OUTSIDE)
    reach = 200 if outside else 105
    area = (x0 - reach, y0 - reach, x1 + reach, y1 + reach)
    windows = [w for w in g['windows'] if clip(w['rect'], area)]
    mine = [p for p in plan['furniture'] if p.get('room') == room['id']]
    turn = 0 if outside else best_turn((x0, y0, x1, y1), mine, windows)
    if outside:
        area = (x0, y0, x1, y1 + 200)

    def low(rect):
        cx, cy = (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2
        wide = rect[2] - rect[0] >= rect[3] - rect[1]
        sides = NEAR[turn]
        near = (wide and (('S' in sides and cy < y0) or ('N' in sides and cy > y1))) or (
            not wide and (('W' in sides and cx < x0) or ('E' in sides and cx > x1)))
        return 250 if near else h['wall']

    scene = Scene(plan, kinds, area, low, True)
    scene.floor((x0, y0, x1, y1), room.get('nameEn') or room['name'])
    for w in g['walls']:
        xs, ys = [p[0] for p in w], [p[1] for p in w]
        scene.wall((min(xs), min(ys), max(xs), max(ys)))
    for d in g['doors']:
        if room['id'] in d.get('between', []):
            scene.door(d)
    if outside:
        scene.railing(room['poly'], y1)
    for w in windows:
        scene.window(w)
    for p in plan['furniture']:
        if p.get('room') == room['id']:
            scene.piece(p)
    return scene, turn


def annex(scene, a):
    """A separate storage room beside the home: thin walls around it, its door gap on the named side."""
    x0, y0, x1, y1 = a['x'], a['y'], a['x'] + a['width'], a['y'] + a['depth']
    t, gap, cut = 80, a.get('doorWidth', 800), scene.heights['wall']
    mid = (x0 + x1) / 2
    scene.area = (x0 - t, y0 - t, x1 + t, y1 + t)
    scene.floor((x0, y0, x1, y1), 'sill')
    full = scene.low
    scene.low = lambda rect: full(rect) if full else cut
    for rect in ((x0 - t, y0 - t, mid - gap / 2, y0), (mid + gap / 2, y0 - t, x1 + t, y0),
                 (x0 - t, y1, x1 + t, y1 + t), (x0 - t, y0, x0, y1), (x1, y0, x1 + t, y1)):
        scene.wall(rect)


def build_annex(plan, kinds, a):
    h = plan['settings']

    def low(rect):
        wide = rect[2] - rect[0] >= rect[3] - rect[1]
        near = (wide and (rect[1] + rect[3]) / 2 < a['y']) or (not wide and (rect[0] + rect[2]) / 2 < a['x'])
        return 250 if near else h['wall']

    scene = Scene(plan, kinds, (0, 0, 0, 0), low, False)
    annex(scene, a)
    for p in plan['furniture']:
        if p.get('room') == a['id']:
            scene.piece(p)
    return scene


def build_home(plan, kinds):
    g = plan['geometry']
    everything = (-100000, -100000, 100000, 100000)
    scene = Scene(plan, kinds, everything, lambda rect: 1300, False)
    for room in g['rooms']:
        name = room.get('nameEn') or room['name']
        scene.floor(box_of(room['poly']), name)
        if any(w in name.lower() for w in OUTSIDE):
            scene.railing(room['poly'], box_of(room['poly'])[3])
    for w in g['walls']:
        xs, ys = [p[0] for p in w], [p[1] for p in w]
        scene.wall((min(xs), min(ys), max(xs), max(ys)))
    for d in g['doors']:
        scene.door(d)
    for w in g['windows']:
        scene.window(w)
    for p in plan['furniture']:
        scene.piece(p)
    for a in plan.get('annexes', []):
        annex(scene, a)
        scene.area = everything
    return scene


def main():
    with open(os.path.join(A.data, 'home-inventory', 'profiles', A.profile, 'home-inventory.json'), encoding='utf-8') as f:
        plan = json.load(f)['data']['plan']
    kinds = builders()
    os.makedirs(OUT, exist_ok=True)
    wanted = [w.strip() for w in (A.only or '').split(',') if w.strip()]
    jobs = [('room-' + r['id'], r.get('nameEn') or r['name'], r['id'], r) for r in plan['geometry']['rooms']]
    jobs += [('room-' + a['id'], a.get('nameEn') or a['name'], a['id'], a) for a in plan.get('annexes', [])]
    jobs.append(('home', 'Whole home', 'home', None))
    done = []
    for ident, name, ref, item in jobs:
        if wanted and ref not in wanted:
            continue
        try:
            if item is None:
                # turned a quarter so the long side lies across the picture and the window wall is at the back
                # the home without the added rooms (storage): those are a space of their own
                added = {a['id'] for a in plan.get('annexes', [])}
                home = {**plan, 'annexes': [], 'furniture': [p for p in plan['furniture'] if p.get('room') not in added]}
                shoot(ident, name, build_home(home, kinds), 90, ref, elevation=55.0)
            elif 'poly' in item:
                scene, turn = build_room(plan, kinds, item)
                shoot(ident, name, scene, turn, ref)
            else:
                shoot(ident, name, build_annex(plan, kinds, item), 0, ref)
            done.append(ident)
        except Exception:
            print('FAIL', ident, flush=True)
            traceback.print_exc()
    if not A.preview:
        path = os.path.join(LIB, 'sizes', 'rooms.json')
        sizes = {}
        if os.path.exists(path):
            with open(path, encoding='utf-8') as f:
                sizes = json.load(f)
        for ident, name, ref, item in jobs:
            if ident not in done:
                continue
            sure = bool(item and item.get('confirmed'))
            sizes[ident] = {'source': 'estimated', 'note': 'from the floor plan' + ('' if sure or item is None else ' (room not yet confirmed)')}
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(sizes, f, indent=1)


main()
