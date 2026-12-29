"""The one central render style of the 3D library: materials, camera, light, resolution, export.

Generic code (no personal data): meant to move to shared/blender/ unchanged.
Builders draw with a Kit in millimetres: x 0..W (left to right), y 0..D (0 = FRONT, D = back), z 0..H up.
Same frame as shared/js/furniture-kit.mjs, so a builder may start from the page's blocks and add detail.
Blender objects are in metres, centred on x and y, underside at z = 0.
"""
import json
import math
import os

import bmesh
import bpy
from mathutils import Matrix, Vector

S = 0.001  # mm -> m
RES = (1600, 1200)
SAMPLES = 128
AZIMUTH, ELEVATION, LENS = -32.0, 22.0, 70.0  # the camera of every item render
MAX_TRIANGLES, MAX_PARTS = 60000, 400

# name: (hex colour, roughness, metallic, transmission, emission). The first block matches the plan's MATERIALS.
PALETTE = {
    'white': (0xecebe7, 0.32), 'cream': (0xe4ddcc, 0.4), 'light-wood': (0xd8c8b4, 0.45), 'oak': (0xb98d5b, 0.45),
    'walnut': (0x6e4b32, 0.42), 'black': (0x232323, 0.4), 'grey': (0x8d9093, 0.5), 'steel': (0xb9bec2, 0.3, 1.0),
    'chrome': (0xd3d8dc, 0.08, 1.0), 'copper': (0xb06f47, 0.35, 1.0), 'granite': (0x8f8781, 0.22),
    'glass': (0xdfeaee, 0.02, 0.0, 1.0), 'mirror': (0xe8eef0, 0.02, 1.0), 'screen': (0x10182a, 0.08),
    'red': (0xb5262b, 0.3), 'blue': (0x2f6fae, 0.35), 'green': (0x4f7a52, 0.45), 'sage': (0x8f9d7e, 0.5),
    'brown': (0x8a5a36, 0.6), 'fabric-grey': (0x9b9a98, 0.95), 'fabric-dark': (0x3b3d45, 0.95),
    'ceramic': (0xf4f4f1, 0.08), 'tile': (0xe6e2d8, 0.18), 'grout': (0xa9a59b, 0.9),
    # extras
    'black-gloss': (0x0b0b0d, 0.07), 'black-matt': (0x1b1b1c, 0.75), 'white-matt': (0xe8e7e2, 0.75),
    'steel-dark': (0x808285, 0.38, 1.0), 'leather-brown': (0x6b4127, 0.45), 'fabric-light': (0xd8d4ca, 0.95),
    'linen': (0xeae6dc, 0.9), 'rubber': (0x55585c, 0.6), 'paper': (0xf1efe8, 0.9), 'leaf': (0x2f6a3a, 0.5),
    'terracotta': (0xa35a3a, 0.7), 'plaster': (0xeeeae3, 0.85), 'floor': (0xb08d68, 0.55),
    'lamp': (0xfff3df, 0.4, 0.0, 0.0, 2.0), 'brass': (0xb49a5a, 0.25, 1.0), 'plastic-red': (0xc4262b, 0.3),
}
WOODS = {'light-wood', 'oak', 'walnut', 'floor'}
SPECKLED = {'granite'}


def library_dir():
    """The library folder in the user data (env LIBRARY_3D); never inside a repository."""
    path = os.environ.get('LIBRARY_3D')
    if not path:
        raise SystemExit('Set LIBRARY_3D to the 3d-library folder in your user data')
    return os.path.abspath(path)


def _lin(h):
    def f(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return (f(h >> 16 & 255), f(h >> 8 & 255), f(h & 255), 1.0)


def mat(name):
    """The shared material for a palette name, or for '#rrggbb' (matt paint / printed plastic)."""
    key = 'lib ' + name
    m = bpy.data.materials.get(key)
    if m:
        return m
    if name.startswith('#'):
        spec = (int(name[1:7], 16), 0.45)
    else:
        spec = PALETTE.get(name, PALETTE['grey'])
    colour, rough, metal, trans, emit = (tuple(spec) + (0.0,) * 5)[:5]
    m = bpy.data.materials.new(key)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = _lin(colour)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    b.inputs['Transmission Weight'].default_value = trans
    if emit:
        b.inputs['Emission Color'].default_value = _lin(colour)
        b.inputs['Emission Strength'].default_value = emit
    if name in WOODS or name in SPECKLED:
        geo, mapping, noise, ramp = (nt.nodes.new(t) for t in
                                     ('ShaderNodeNewGeometry', 'ShaderNodeMapping', 'ShaderNodeTexNoise', 'ShaderNodeValToRGB'))
        wood = name in WOODS
        mapping.inputs['Scale'].default_value = (1.5, 22, 22) if wood else (1, 1, 1)
        noise.inputs['Scale'].default_value = 2.0 if wood else 220.0
        noise.inputs['Detail'].default_value = 6.0
        r = ramp.color_ramp.elements
        dark, light = (0.82, 1.1) if wood else (0.45, 1.6)
        r[0].position, r[0].color = 0.38, tuple(c * dark for c in _lin(colour)[:3]) + (1,)
        r[1].position, r[1].color = 0.66, tuple(min(1, c * light) for c in _lin(colour)[:3]) + (1,)
        nt.links.new(geo.outputs['Position'], mapping.inputs['Vector'])
        nt.links.new(mapping.outputs['Vector'], noise.inputs['Vector'])
        nt.links.new(noise.outputs['Fac'], ramp.inputs['Fac'])
        nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    m.diffuse_color = _lin(colour)
    m['hex'] = '#%06x' % colour
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


class Kit:
    """Drawing surface for one item. `main` is the piece's own material id."""

    def __init__(self, width, depth, height, main='white', name='item'):
        self.W, self.D, self.H, self.main, self.name = width, depth, height, main, name
        self.col = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(self.col)
        self.objects = []

    def _p(self, x, y, z):
        return Vector(((x - self.W / 2) * S, (y - self.D / 2) * S, z * S))

    def mesh(self, material, verts, faces, bevel=0.0, smooth=False, name=None):
        """verts in kit millimetres, faces as index lists (outward)."""
        me = bpy.data.meshes.new(name or self.name)
        me.from_pydata([self._p(*v) for v in verts], [], faces)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat(material))
        if smooth:
            me.shade_smooth()
            me.set_sharp_from_angle(angle=math.radians(35))
        ob = bpy.data.objects.new(me.name, me)
        self.col.objects.link(ob)
        if bevel:
            md = ob.modifiers.new('bevel', 'BEVEL')
            md.width, md.segments, md.limit_method = bevel * S, 3, 'ANGLE'
            md.show_viewport = False  # render only: the light export keeps sharp edges
            md.harden_normals = False
        self.objects.append(ob)
        return ob

    def box(self, material, x0, x1, y0, y1, z0, z1, bevel=2.0):
        v = [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
        smallest = min(x1 - x0, y1 - y0, z1 - z0)
        return self.mesh(material, v, f, bevel=min(bevel, smallest * 0.35))

    def prism(self, material, points, z0, z1, bevel=1.0):
        """An upright extrusion of a polygon [(x, y), ...]."""
        n = len(points)
        v = [(x, y, z) for z in (z0, z1) for x, y in points]
        f = [list(range(n))[::-1], [n + i for i in range(n)]]
        f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return self.mesh(material, v, f, bevel=bevel)

    def rounded(self, material, x0, x1, y0, y1, z0, z1, radius, bevel=2.0, steps=6):
        """A box with rounded vertical edges (soft furniture, appliances, basins)."""
        r = max(0.5, min(radius, (x1 - x0) / 2 - 0.1, (y1 - y0) / 2 - 0.1))
        pts = []
        for cx, cy, a0 in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
            pts += [(cx + r * math.cos(math.radians(a0 + 90 * i / steps)), cy + r * math.sin(math.radians(a0 + 90 * i / steps))) for i in range(steps + 1)]
        return self.prism(material, pts, z0, z1, bevel=min(bevel, (z1 - z0) * 0.35))

    def cyl(self, material, x0, x1, y0, y1, z0, z1, axis='z', segments=32, bevel=1.0):
        """A cylinder filling the bounding box, along `axis` (elliptic when the other sides differ)."""
        lo, hi = (x0, y0, z0), (x1, y1, z1)
        a = 'xyz'.index(axis)
        u, w = [i for i in range(3) if i != a]
        verts = []
        for end in (lo[a], hi[a]):
            for i in range(segments):
                t = 2 * math.pi * i / segments
                p = [0, 0, 0]
                p[a] = end
                p[u] = (lo[u] + hi[u]) / 2 + (hi[u] - lo[u]) / 2 * math.cos(t)
                p[w] = (lo[w] + hi[w]) / 2 + (hi[w] - lo[w]) / 2 * math.sin(t)
                verts.append(tuple(p))
        n = segments
        faces = [list(range(n))[::-1], [n + i for i in range(n)]]
        faces += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
        return self.mesh(material, verts, faces, bevel=min(bevel, (hi[a] - lo[a]) * 0.3), smooth=True)

    def tube(self, material, points, radius, sides=12):
        """A bent round bar through [(x, y, z), ...] (rails, taps, pipes, chair frames, cables)."""
        pts = [Vector(p) for p in points]
        verts, faces = [], []
        up = Vector((0, 0, 1))
        normal = None
        for i, p in enumerate(pts):
            d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
            if normal is None:
                normal = d.orthogonal().normalized() if abs(d.dot(up)) > 0.99 else d.cross(up).normalized()
            normal = (normal - d * normal.dot(d)).normalized()
            other = d.cross(normal)
            for s in range(sides):
                t = 2 * math.pi * s / sides
                verts.append(tuple(p + (normal * math.cos(t) + other * math.sin(t)) * radius))
        for i in range(len(pts) - 1):
            for s in range(sides):
                a, b = i * sides + s, i * sides + (s + 1) % sides
                faces.append((a, b, b + sides, a + sides))
        faces.append(list(range(sides))[::-1])
        faces.append([(len(pts) - 1) * sides + s for s in range(sides)])
        return self.mesh(material, verts, faces, smooth=True)


def bounds(objects):
    pts = [o.matrix_world @ Vector(c) for o in objects for c in o.bound_box]
    lo = Vector(tuple(min(p[i] for p in pts) for i in range(3)))
    hi = Vector(tuple(max(p[i] for p in pts) for i in range(3)))
    return lo, hi


def _sun(name, elevation, azimuth, strength, angle, color=(1, 1, 1)):
    light = bpy.data.lights.new(name, 'SUN')
    light.energy, light.angle, light.color = strength, math.radians(angle), color
    ob = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = (math.radians(90 - elevation), 0, math.radians(azimuth))
    return ob


def studio(samples=SAMPLES, res=RES):
    """Light, world, engine and colour management: identical for every render."""
    scene = bpy.context.scene
    _sun('key', 48, -55, 2.6, 25, (1.0, 0.95, 0.88))
    _sun('fill', 25, 50, 0.7, 60, (0.9, 0.94, 1.0))
    _sun('rim', 40, 160, 1.0, 20)
    world = bpy.data.worlds.new('studio')
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value = (0.8, 0.82, 0.85, 1)
    bg.inputs['Strength'].default_value = 0.55
    scene.world = world
    r = scene.render
    r.engine = 'CYCLES'
    r.film_transparent = True
    r.resolution_x, r.resolution_y = res
    r.image_settings.file_format = 'PNG'
    r.image_settings.color_mode = 'RGBA'
    c = scene.cycles
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold, c.use_denoising = samples, True, 0.012, True
    c.denoiser = 'OPENIMAGEDENOISE'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            if any(d.type == kind for d in prefs.devices):
                for d in prefs.devices:
                    d.use = d.type == kind
                c.device = 'GPU'
                break
        except TypeError:
            pass
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = 0.15


def camera(objects, azimuth=AZIMUTH, elevation=ELEVATION, lens=LENS, margin=1.08):
    """Frames the objects from the library's standard direction."""
    scene = bpy.context.scene
    bpy.context.view_layer.update()
    lo, hi = bounds(objects)
    centre = (lo + hi) / 2
    corners = [Vector((x, y, z)) for x in (lo.x, hi.x) for y in (lo.y, hi.y) for z in (lo.z, hi.z)]
    a, e = math.radians(azimuth), math.radians(elevation)
    back = Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))  # towards the camera
    cam = bpy.data.cameras.new('cam')
    cam.lens, cam.sensor_width, cam.sensor_fit = lens, 36, 'HORIZONTAL'
    ob = bpy.data.objects.new('cam', cam)
    scene.collection.objects.link(ob)
    q = back.to_track_quat('Z', 'Y')
    ob.rotation_euler = q.to_euler()
    right, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    tx = 18 / lens
    ty = tx * scene.render.resolution_y / scene.render.resolution_x
    # distance at which every corner fits, then centre the picture
    pts = [(c - centre) for c in corners]
    dist = max(max(p.dot(back) + abs(p.dot(right)) * margin / tx, p.dot(back) + abs(p.dot(up)) * margin / ty) for p in pts)
    ob.location = centre + back * dist
    cam.clip_start, cam.clip_end = dist / 100, dist * 20
    scene.camera = ob
    return ob


def catcher(objects):
    """An invisible floor under the item that only keeps the soft shadow."""
    lo, hi = bounds(objects)
    size = max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) * 4
    me = bpy.data.meshes.new('catcher')
    z = lo.z - 0.0005
    me.from_pydata([(-size, -size, z), (size, -size, z), (size, size, z), (-size, size, z)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new('catcher', me)
    bpy.context.scene.collection.objects.link(ob)
    ob.is_shadow_catcher = True
    return ob


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


def export_model(objects, path, meta=None, offset=(0, 0, 0)):
    """The light web model in the format of shared/js/model-3d.mjs: one triangle mesh per material, in mm, z up."""
    deps = bpy.context.evaluated_depsgraph_get()
    groups = {}
    for ob in objects:
        ev = ob.evaluated_get(deps)
        me = ev.to_mesh()
        me.calc_loop_triangles()
        world = ob.matrix_world
        for tri in me.loop_triangles:
            m = me.materials[tri.material_index] if me.materials else None
            key = (m.name[4:] if m and m.name.startswith('lib ') else (m.name if m else 'grey'))
            g = groups.setdefault(key, {'v': [], 't': [], 'index': {}, 'color': (m.get('hex') if m else None) or '#8d9093'})
            for vi in tri.vertices:
                p = world @ me.vertices[vi].co
                xyz = tuple(round(p[i] / S - offset[i], 1) for i in range(3))
                n = g['index'].get(xyz)
                if n is None:
                    n = g['index'][xyz] = len(g['v']) // 3
                    g['v'].extend(xyz)
                g['t'].append(n)
        ev.to_mesh_clear()
    parts = [{'id': 'm%d' % i, 'name': k, 'color': g['color'], 'mesh': {'v': g['v'], 't': g['t']}}
             for i, (k, g) in enumerate(sorted(groups.items()))][:MAX_PARTS]
    triangles = sum(len(p['mesh']['t']) // 3 for p in parts)
    model = {'parts': parts, 'view': {'yaw': -35, 'pitch': 62, 'zoom': 1}}
    model.update(meta or {})
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as f:
        json.dump(model, f, separators=(',', ':'))
    return triangles
