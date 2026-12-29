"""Writes the library's render and light model of any .blend file, with the central style.

blender --background --factory-startup --python export_blend.py -- FILE.blend ID [--preview] [--name TEXT] [--app APP] [--ref REF]

The file's own lights and cameras are removed; its meshes keep their own materials. Units: Blender metres.
Scripts inside the file are not run.
"""
import argparse, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import bpy  # noqa: E402
import style  # noqa: E402

LIB = style.library_dir()

ap = argparse.ArgumentParser()
ap.add_argument('file')
ap.add_argument('ident')
ap.add_argument('--preview', action='store_true')
ap.add_argument('--name')
ap.add_argument('--app', default='workshop')
ap.add_argument('--ref')
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


def hex_of(material):
    colour = material.diffuse_color
    if material.use_nodes:
        shader = next((n for n in material.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        if shader and not shader.inputs['Base Color'].is_linked:
            colour = shader.inputs['Base Color'].default_value

    def srgb(v):
        v = min(1.0, max(0.0, v))
        return round(255 * (v * 12.92 if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055))
    return '#%02x%02x%02x' % tuple(srgb(colour[i]) for i in range(3))


def main():
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]{0,80}', A.ident):
        sys.exit('The id may hold only a-z, 0-9 and -')
    if not os.path.isfile(A.file) or not A.file.lower().endswith('.blend'):
        sys.exit('Not a .blend file: ' + A.file)
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(A.file), use_scripts=False, load_ui=False)
    scene = bpy.context.scene
    for o in list(scene.objects):
        if o.type in ('LIGHT', 'CAMERA'):
            bpy.data.objects.remove(o)
    bpy.context.view_layer.update()
    objects = [o for o in scene.objects if o.type in ('MESH', 'CURVE', 'FONT', 'SURFACE', 'META') and not o.hide_render and o.visible_get()]
    if not objects:
        sys.exit('Nothing to render in ' + A.file)
    for m in bpy.data.materials:
        m['hex'] = hex_of(m)
    out = os.path.join(LIB, 'preview' if A.preview else 'items')
    os.makedirs(out, exist_ok=True)
    tris = style.export_model(objects, os.path.join(out, A.ident + '.model.json'))
    if tris > style.MAX_TRIANGLES:
        for o in objects:
            if o.type == 'MESH':
                md = o.modifiers.new('thin', 'DECIMATE')
                md.ratio, md.show_render = style.MAX_TRIANGLES / tris * 0.9, False
        tris = style.export_model(objects, os.path.join(out, A.ident + '.model.json'))
    lo, hi = style.bounds(objects)
    style.studio(samples=24 if A.preview else style.SAMPLES, res=(640, 480) if A.preview else style.RES)
    style.camera(objects)
    style.catcher(objects)
    style.render(os.path.join(out, A.ident + '.png'))
    if not A.preview:
        os.makedirs(os.path.join(LIB, 'status'), exist_ok=True)
        with open(os.path.join(LIB, 'status', A.ident + '.json'), 'w', encoding='utf-8') as f:
            json.dump({'id': A.ident, 'app': A.app, 'ref': A.ref or A.ident, 'name': A.name or A.ident, 'kind': 'blend',
                       'model': True, 'render': True, 'triangles': tris,
                       'builtSize': [round((hi[i] - lo[i]) / style.S) for i in range(3)]}, f)
    print('OK', A.ident, tris, 'triangles', flush=True)


main()
