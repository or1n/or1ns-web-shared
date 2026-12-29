"""Builds library items: a render (items/<id>.png) and a light web model (items/<id>.model.json) each.

blender --background --factory-startup --python build.py -- [--only TEXT,TEXT] [--preview] [--no-render] [--profile NAME]

Furniture comes from the Home Inventory plan; its shape from BUILDERS in kinds_*.py, by kind:
    def build_sofa(k, piece): k.rounded(k.main, 0, k.W, 0, k.D, 0, 420, 60) ...      BUILDERS = {'sofa': build_sofa}
An unknown kind is a plain box and is marked "model": false in its status file.
--preview renders small and fast into preview/ instead of items/ (for checking work).
"""
import argparse, glob, importlib, json, os, sys, time, traceback

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
import style  # noqa: E402

LIB = style.library_dir()
DATA = os.path.dirname(LIB)

ap = argparse.ArgumentParser()
ap.add_argument('--only', help='comma list: item ids, kinds or parts of names')
ap.add_argument('--preview', action='store_true')
ap.add_argument('--no-render', action='store_true')
ap.add_argument('--profile', default='main')
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


def builders():
    found = {}
    for path in sorted(glob.glob(os.path.join(HERE, 'kinds_*.py'))):
        found.update(importlib.import_module(os.path.basename(path)[:-3]).BUILDERS)
    return found


def main():
    with open(os.path.join(DATA, 'home-inventory', 'profiles', A.profile, 'home-inventory.json'), encoding='utf-8') as f:
        plan = json.load(f)['data']['plan']
    kinds = builders()
    wanted = [w.strip().lower() for w in (A.only or '').split(',') if w.strip()]
    out = os.path.join(LIB, 'preview' if A.preview else 'items')
    os.makedirs(out, exist_ok=True)
    status = os.path.join(LIB, 'status')
    os.makedirs(status, exist_ok=True)
    for piece in plan['furniture']:
        kind, name = piece.get('kind', 'box'), piece['name']
        if wanted and not any(w == kind or w == piece['id'] or w in name.lower() for w in wanted):
            continue
        ident = 'furniture-' + piece['id']
        start = time.time()
        try:
            style.reset()
            k = style.Kit(piece['width'], piece['depth'], piece['height'], piece.get('material') or 'white', ident)
            if kind in kinds:
                kinds[kind](k, piece)
            if not k.objects:
                k.box(k.main, 0, k.W, 0, k.D, 0, k.H)
            tris = style.export_model(k.objects, os.path.join(out, ident + '.model.json'))
            lo, hi = style.bounds(k.objects)
            size = [round((hi[i] - lo[i]) / style.S) for i in range(3)]
            if not A.no_render:
                style.studio(samples=24 if A.preview else style.SAMPLES, res=(640, 480) if A.preview else style.RES)
                style.camera(k.objects)
                style.catcher(k.objects)
                style.render(os.path.join(out, ident + '.png'))
            if not A.preview:
                with open(os.path.join(status, ident + '.json'), 'w', encoding='utf-8') as f:
                    json.dump({'id': ident, 'app': 'home-inventory', 'ref': piece['id'], 'name': name, 'kind': kind,
                               'model': kind in kinds or kind == 'box', 'render': not A.no_render, 'triangles': tris,
                               'planSize': [piece['width'], piece['depth'], piece['height']], 'builtSize': size}, f)
            print('OK', ident, kind, tris, 'triangles', 'size', size, '%.0fs' % (time.time() - start), flush=True)
        except Exception:
            print('FAIL', ident, kind, flush=True)
            traceback.print_exc()


main()
