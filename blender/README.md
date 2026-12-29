# Blender 3D library

One render style for every model: `style.py` (materials, camera, light, resolution, export). Each build gives a picture (PNG) and a light
model (`.model.json`, the format `js/model-3d.mjs` draws). The output goes to a `3d-library` folder in the user data, never into a repository.

| Script | What it builds |
| --- | --- |
| `build.py` | Furniture and appliances of the Home Inventory floor plan (`kinds_wet.py`, `kinds_living.py`). |
| `rooms.py` | Rooms and the whole home, with walls, doors, windows and furniture, each with a top, front and side view besides the main picture. |
| `export_blend.py` | Any `.blend` file of your own: `-- FILE.blend ID`. |
| `index.mjs` | `index.json`, which the apps read, and `TABLE.md`. |

Needs Blender 5.3 or newer. In PowerShell:

```powershell
$env:LIBRARY_3D = "<your user data>/PersonalSuite/3d-library"; blender --background --factory-startup --python build.py -- --profile main
```
