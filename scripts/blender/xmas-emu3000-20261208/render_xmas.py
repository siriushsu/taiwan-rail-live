"""聖誕燈光列車的車庫縮圖與離線預覽：直接讀車庫資產（.json＋.bin.gz）算繪，不需要 .blend。

攝影棚、三盞柔光燈與 hero 鏡頭照 scripts/blender/emu3000-doors-20260924/render_thumbnail.py（其他車款縮圖的同一套），
材質用資產 drawGroups 的顏色／金屬／粗糙／清漆；燈串（festoon*）加自發光。

  Blender -b --factory-startup -t 4 --python scripts/blender/xmas-emu3000-20261208/render_xmas.py -- --thumb
      → rail-3d/assets/garage-blender-v1/xmas-emu3000.webp（360×240，會進 repo）
  … -- --asset xmas-emu3000-tail --cam side --out tmp/x.png      單節預覽
  … -- --train --cam hero --out tmp/train.png                    三節編組預覽（頭、中、尾掉頭）
  鏡頭：hero｜side｜top｜front｜rear｜low；--samples 預設 24；--res 寬x高。
"""
import sys, json, gzip, math, argparse, subprocess
from pathlib import Path
import numpy as np
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[3]
ASSETS = ROOT / 'rail-3d/assets/garage-blender-v1'
ap = argparse.ArgumentParser()
ap.add_argument('--asset', default='xmas-emu3000')
ap.add_argument('--train', action='store_true')
ap.add_argument('--thumb', action='store_true')
ap.add_argument('--cam', default='hero')
ap.add_argument('--out', type=Path)
ap.add_argument('--res', default='1200x800')
ap.add_argument('--samples', type=int, default=24)
ap.add_argument('--zoom', type=float, default=1.)
ap.add_argument('--glow', type=float, default=2.2)
args = ap.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

scene = bpy.context.scene
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
MATS = {}


def material(g):
    key = json.dumps([g['name'], g['color'], g['metalness'], g['roughness'], g.get('clearcoat', 0)])
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(g['name'])
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*g['color'], 1)
    b.inputs['Metallic'].default_value = g['metalness']
    b.inputs['Roughness'].default_value = g['roughness']
    b.inputs['Coat Weight'].default_value = g.get('clearcoat', 0)
    if g['name'].startswith('festoon'):
        b.inputs['Emission Color'].default_value = (*g['color'], 1)
        b.inputs['Emission Strength'].default_value = args.glow
    MATS[key] = m
    return m


def load(asset, x=0., flip=False):
    meta = json.loads((ASSETS / f'{asset}.json').read_text())
    a = np.frombuffer(gzip.decompress((ASSETS / f'{asset}.bin.gz').read_bytes()), dtype='<f4').reshape(-1, 6)
    n = len(a)
    mesh = bpy.data.meshes.new(asset)
    mesh.vertices.add(n)
    mesh.vertices.foreach_set('co', a[:, :3].ravel())
    mesh.loops.add(n)
    mesh.loops.foreach_set('vertex_index', np.arange(n, dtype=np.int32))
    mesh.polygons.add(n // 3)
    mesh.polygons.foreach_set('loop_start', np.arange(0, n, 3, dtype=np.int32))
    mesh.polygons.foreach_set('loop_total', np.full(n // 3, 3, dtype=np.int32))
    index = np.zeros(n // 3, dtype=np.int32)
    for i, g in enumerate(meta['mesh']['drawGroups']):
        mesh.materials.append(material(g))
        index[g['start'] // 3:(g['start'] + g['count']) // 3] = i
    mesh.polygons.foreach_set('material_index', index)
    mesh.polygons.foreach_set('use_smooth', np.ones(n // 3, dtype=bool))
    mesh.update(calc_edges=True)
    mesh.normals_split_custom_set_from_vertices(a[:, 3:].tolist())
    o = bpy.data.objects.new(asset, mesh)
    scene.collection.objects.link(o)
    lo, hi = a[:, :3].min(0), a[:, :3].max(0)
    o.rotation_euler = (0, 0, math.pi if flip else 0)
    # 同車庫編組：每節以自己的包圍盒中心排位（garage-model.js createConsist）
    cx = (lo[0] + hi[0]) / 2
    o.location = (x - (-cx if flip else cx), 0, 0)
    return o, lo, hi


objs = []
if args.train:
    parts = [('xmas-emu3000', False), ('xmas-emu3000-mid', False), ('xmas-emu3000-tail', True)] if args.asset.startswith('xmas') else [('emu3000', False), ('emu3000-mid', False), ('emu3000', True)]
    sizes = []
    for asset, flip in parts:
        meta = json.loads((ASSETS / f'{asset}.json').read_text())
        sizes.append(meta['bounds']['max'][0] - meta['bounds']['min'][0])
    gap = .14 / (1.25 / 3.031)
    total = sum(sizes) + gap * 2
    front = total / 2
    for (asset, flip), L in zip(parts, sizes):
        objs.append(load(asset, front - L / 2, flip))
        front -= L + gap
else:
    objs.append(load(args.asset))
bpy.context.view_layer.update()
lo, hi = Vector((math.inf,) * 3), Vector((-math.inf,) * 3)
for o, l, h in objs:
    for x in (l[0], h[0]):
        for y in (l[1], h[1]):
            for z in (l[2], h[2]):
                p = o.matrix_world @ Vector((x, y, z))
                for j in range(3):
                    lo[j], hi[j] = min(lo[j], p[j]), max(hi[j], p[j])

scene.render.engine = 'CYCLES'
scene.cycles.samples = args.samples
scene.cycles.use_denoising = True
scene.view_settings.view_transform = 'AgX'
scene.render.image_settings.file_format = 'PNG'
scene.render.film_transparent = False
world = bpy.data.worlds.new('w')
scene.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs['Color'].default_value = (.05, .05, .05, 1)   # 同 fleet-v1 工坊的預設世界（暗灰）

floor = bpy.data.meshes.new('展示台')
s = 100
floor.from_pydata([(-s, -s, -.01), (s, -s, -.01), (s, s, -.01), (-s, s, -.01)], [], [(0, 1, 2, 3)])
fo = bpy.data.objects.new('展示台', floor)
scene.collection.objects.link(fo)
floor.materials.append(material({'name': '攝影棚紙白', 'color': [0.871, 0.831, 0.738], 'metalness': 0, 'roughness': .8}))
for name, loc, energy, size in [('主柔光', (4, -6, 10), 1600, 7), ('車頭補光', (8, 4, 6), 1000, 5), ('頂部輪廓光', (-5, 2, 8), 1800, 6)]:
    data = bpy.data.lights.new(name, 'AREA')
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.location = loc
    data.energy = energy * (3 if args.train else 1)
    data.shape = 'DISK'
    data.size = size * (3 if args.train else 1)
    if args.train:
        o.location = Vector(loc) * 2.2
    o.rotation_euler = (Vector((0, 0, 1.4)) - o.location).to_track_quat('-Z', 'Y').to_euler()

camdata = bpy.data.cameras.new('工坊正交相機')
camera = bpy.data.objects.new('工坊相機', camdata)
scene.collection.objects.link(camera)
scene.camera = camera
camdata.type = 'ORTHO'
camdata.clip_end = 500
mid, size = (lo + hi) / 2, hi - lo
CAMS = {'hero': (11, -16, 10), 'side': (0, -24, 3.5), 'top': (2, -6, 24), 'front': (22, -7, 5), 'rear': (-14, -15, 9), 'low': (14, -14, 2.5), 'heroR': (11, 16, 10), 'tail': (-11, -16, 10)}
camera.location = Vector(CAMS[args.cam]) * (2.5 if args.train else 1) + mid
camera.rotation_euler = (mid - camera.location).to_track_quat('-Z', 'Y').to_euler()
camdata.ortho_scale = max(size.x * .96, size.z * 2.4, 8.5) / args.zoom
w, h = (int(v) for v in args.res.split('x'))
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w, h, 100
out = args.out or ROOT / 'output/xmas-emu3000/thumb-hero.png'
out = out if out.is_absolute() else ROOT / out
out.parent.mkdir(parents=True, exist_ok=True)
scene.render.filepath = str(out)
bpy.ops.render.render(write_still=True)
if args.thumb:
    thumb = ASSETS / 'xmas-emu3000.webp'
    subprocess.run(['cwebp', '-quiet', '-q', '85', '-m', '6', '-resize', '360', '240', str(out), '-o', str(thumb)], check=True)
    print('XMAS_THUMB_OK', thumb, flush=True)
print('XMAS_RENDER_OK', out, {'size': [round(v, 3) for v in size], 'orthoScale': round(camdata.ortho_scale, 3)}, flush=True)
