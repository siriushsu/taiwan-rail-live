"""選車卡上的小圖（車庫還沒有車模的車）：把車身檔的頭車縮短成玩具比例，拍一張側前方，透明底。
用法：Blender -b --factory-startup --python thumb.py -- <車款> <輸出.png>"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, build
from mathutils import Vector

name, out = sys.argv[sys.argv.index('--') + 1:]
sc = build.stage(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.type == 'MESH']
car = build.MODELS[name]['cab'](0); root = build.scene_car(car, name, 0); squash = .40; ks = [root]
for z in (car.info.get('gear') or {'z': []})['z']:
    ks.append(build.scene_car(build.bogie(z, car.info['gear']), '轉向架'))
base = bpy.data.objects.new('比例', None); sc.collection.objects.link(base); [setattr(k, 'parent', base) for k in ks]; base.scale = (1, squash, 1)
for m in bpy.data.materials:  # 預覽用的假色玻璃改成深色
    n = m.node_tree and m.node_tree.nodes.get('Principled BSDF')
    if n and m.name in ('材質4', '材質5', '材質6'):
        s = n.inputs['Base Color']; [m.node_tree.links.remove(k) for k in list(m.node_tree.links) if k.to_socket == s]; s.default_value = (.03, .045, .06, 1)
cam = bpy.data.cameras.new('鏡'); co = bpy.data.objects.new('鏡', cam); sc.collection.objects.link(co); sc.camera = co
L = car.info['L'] * squash; t = Vector((0, 0, 1.55)); at = Vector((-11.5, -(L + 9.5), 6.4)); co.location = at; co.rotation_euler = (t - at).to_track_quat('-Z', 'Y').to_euler(); cam.lens = 47
sc.render.resolution_x, sc.render.resolution_y = 1040, 440; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.cycles.samples = 64; [setattr(o.data, 'energy', 2.2) for o in sc.objects if o.type == 'LIGHT']
sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('材質', [m.name for m in bpy.data.materials])
