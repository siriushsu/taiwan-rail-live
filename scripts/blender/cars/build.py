"""用法：Blender -b --factory-startup --python build.py -- <車款,…> [--render 夾] [--blend 夾] [--out 夾]
每一款輸出一個 .bin（車身網格＋門窗位置），.blend 與預覽圖只給人看，不進出貨檔案。"""
import sys, os, json, gzip, struct, time, importlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
import kit
MODS = ['trtc', 'metro', 'metro2', 'tram', 'express', 'commuter', 'diesel', 'loco', 'city', 'hsr']
MODELS, SIGNS, TRAINS = {}, {}, {}  # TRAINS：編組裡每一節用哪一種車廂； SIGNS：會變的字，四列看板各自的樣式
for m in MODS:
    q = importlib.import_module(m); MODELS.update(q.MODELS); SIGNS.update(getattr(q, 'SIGNS', {})); TRAINS.update(getattr(q, 'TRAINS', {}))
STEP = .0005


def shade(car, rays=20, far=.55):
    """零件的明暗：每個頂點往外打光線，被擋住的比例越高越暗。大片車殼不算，只算小零件。"""
    P, N, C, K, F = car.arrays(); tree = BVHTree.FromPolygons([tuple(p) for p in P], [tuple(map(int, f)) for f in F]); rng = np.random.default_rng(7); d = rng.normal(size=(rays, 3)); d /= np.linalg.norm(d, axis=1, keepdims=True)
    i = 0; out = np.ones(len(P)); memo = {}
    for j, (g, _, n) in enumerate(car.G):
        if j not in car.flat:
            for v in range(i, i + n):
                key = tuple(np.round(P[v] * 200).astype(int)) + tuple(np.round(N[v] * 3).astype(int))
                if key not in memo:
                    o = P[v] + N[v] * .004; hit = 0
                    for r in d:
                        r = r if np.dot(r, N[v]) > 0 else -r; h = tree.ray_cast(Vector(o), Vector(r), far); hit += (1 - h[3] / far) if h[0] is not None else 0
                    memo[key] = 1 - .75 * min(1, hit / rays * 1.5)
                out[v] = memo[key]
        i += n
    car.shade = out


def pack(car):
    P, N, C, K, F = car.arrays(); k = getattr(car, 'shade', np.ones(len(P))); C = C.copy(); C[:, 3] *= k
    p = np.round(P / STEP).astype(np.int16); n = np.round(N * 127).astype(np.int8); c = np.clip(np.round(C), 0, 255).astype(np.uint8); m = K.astype(np.uint8)
    key = np.concatenate([p.view(np.uint8).reshape(len(p), -1), n.view(np.uint8), c, m[:, None]], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    order = np.argsort(first); rank = np.empty_like(order); rank[order] = np.arange(len(order)); keep = first[order]; F = rank[inv.reshape(-1)][F]
    a = P[F]; ok = np.linalg.norm(np.cross(a[:, 0] * 0 + p[keep][F[:, 1]].astype(float) - p[keep][F[:, 0]], p[keep][F[:, 2]].astype(float) - p[keep][F[:, 0]]) if False else np.ones((len(F), 3)), axis=1) > 0
    F = F[ok]
    # 照三角形順序重排頂點，索引的差才小
    seen, new = {}, []
    G = np.empty_like(F)
    for i, t in enumerate(F.tolist()):
        for j, v in enumerate(t):
            if v not in seen:
                seen[v] = len(new); new.append(v)
            G[i, j] = seen[v]
    q = keep[np.array(new)]; return p[q], n[q], c[q], m[q], G


def delta16(a):
    a = a.astype(np.int64); d = np.diff(a, prepend=0); d = ((d + 32768) % 65536) - 32768; z = ((d << 1) ^ (d >> 63)).astype(np.uint16); b = z.view(np.uint8).reshape(-1, 2); return b[:, 0].tobytes() + b[:, 1].tobytes()


def delta32(a):
    a = a.astype(np.int64); d = np.diff(a, prepend=0); z = ((d << 1) ^ (d >> 63)).astype(np.uint32); b = z.view(np.uint8).reshape(-1, 4); return b''.join(b[:, i].tobytes() for i in range(3))


def slim(a):
    return np.diff(a.astype(np.int16), prepend=0).astype(np.uint8).tobytes()


def export(name, cars, out):
    head, body = {'v': 1, 'step': STEP, **({'signs': SIGNS[name]} if name in SIGNS else {}), **({'train': TRAINS[name]} if name in TRAINS else {}), 'kinds': {}}, b''
    for kind, lods in cars.items():
        info = lods[0].info; e = head['kinds'][kind] = {**info, 'lods': []}
        for car in lods:
            p, n, c, m, F = pack(car); part = b''.join(delta16(p[:, i]) for i in range(3)) + b''.join(slim(n[:, i]) for i in range(3)) + b''.join(slim(c[:, i]) for i in range(4)) + slim(m) + delta32(F.reshape(-1))
            e['lods'].append({'n': len(p), 'm': int(F.size), 'at': len(body)}); body += part
    h = json.dumps(head, ensure_ascii=False, separators=(',', ':'), default=lambda v: round(float(v), 4)).encode(); raw = struct.pack('<I', len(h)) + h + body; z = gzip.compress(raw, 9, mtime=0)
    open(f'{out}/{name}.bin', 'wb').write(z); print(f'輸出 {name} 原始 {len(raw) // 1024} KB 壓縮 {len(z) // 1024} KB', {k: [(l["n"], l["m"] // 3) for l in v['lods']] for k, v in head['kinds'].items()})


# ════════ 給人看的場景 ════════
ROUGH = {kit.PAINT: (.28, 0), kit.STEEL: (.38, .55), kit.MATTE: (.8, 0), kit.METAL: (.35, .7), kit.GLASS: (.05, 0), kit.DGLASS: (.05, 0), kit.CGLASS: (.05, 0), kit.GLOSS: (.12, 0), kit.ROOF: (.7, 0), kit.RIB: (.4, .5), kit.RIBTOP: (.5, .3), kit.CLOTH: (.9, 0)}


def material(m):
    base = m & 63; name = f'材質{base}'; q = bpy.data.materials.get(name)
    if q:
        return q
    q = bpy.data.materials.new(name); q.use_nodes = True; t = q.node_tree; b = t.nodes['Principled BSDF']; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; t.links.new(a.outputs[0], b.inputs['Base Color']); r = ROUGH.get(base, (.4, 0)); b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = r
    if base in (kit.HEAD, kit.TAIL, kit.GLOW, kit.SIGN, kit.BAR):
        c = {kit.HEAD: (1, .93, .75, 1), kit.TAIL: (1, .03, .02, 1), kit.SIGN: (.9, .25, .05, 1)}.get(base)
        if c:
            b.inputs['Base Color'].default_value = c; [t.links.remove(l) for l in list(t.links) if l.to_socket == b.inputs['Base Color']]; b.inputs['Emission Color'].default_value = c
        else:
            t.links.new(a.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = {kit.HEAD: 2.5, kit.TAIL: 1.2, kit.SIGN: .25}.get(base, 1.2)
    return q


def scene_car(car, name, z=0, flip=False):
    P, N, C, K, F = car.arrays(); Q = np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1); R = np.stack([N[:, 0], -N[:, 2], N[:, 1]], 1); root = bpy.data.objects.new(name, None); bpy.context.scene.collection.objects.link(root); i = f = 0; groups = {}
    for g, nf, nv in car.G:
        groups.setdefault(g, []).append((i, nv, f, nf)); i += nv; f += nf
    k = getattr(car, 'shade', np.ones(len(P)))
    for g, L in groups.items():
        vi = np.concatenate([np.arange(a, a + n) for a, n, _, _ in L]); at = np.full(len(P), -1); at[vi] = np.arange(len(vi)); T = at[np.vstack([F[a:a + n] for _, _, a, n in L])]
        me = bpy.data.meshes.new(f'{name} {g}'); me.from_pydata(Q[vi].tolist(), [], T.tolist()); lin = (C[vi, :3] / 255) ** 2.2 * (C[vi, 3:4] / 255 * k[vi, None]); col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); col.data.foreach_set('color', np.hstack([lin, np.ones((len(vi), 1))]).astype(np.float32).ravel())
        ms = K[vi][T[:, 0]]; u = sorted({int(x) & 63 for x in ms}); [me.materials.append(material(x)) for x in u]; me.polygons.foreach_set('material_index', [u.index(int(x) & 63) for x in ms]); me.polygons.foreach_set('use_smooth', [True] * len(T)); me.update(); me.normals_split_custom_set_from_vertices(R[vi].tolist())
        o = bpy.data.objects.new(f'{name} {g}', me); o.parent = root; bpy.context.scene.collection.objects.link(o)
    root.location = (0, -z, 0); root.rotation_euler = (0, 0, np.pi if flip else 0); return root


def stage():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; w = bpy.data.worlds.new('天'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.62, .74, .9, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    s = bpy.data.lights.new('日', 'SUN'); s.energy = 3.2; s.angle = .03; o = bpy.data.objects.new('日', s); o.rotation_euler = (np.radians(48), 0, np.radians(38)); sc.collection.objects.link(o)
    me = bpy.data.meshes.new('地'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); m = bpy.data.materials.new('地'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.23, .22, .2, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .95; me.materials.append(m); g = bpy.data.objects.new('地', me); sc.collection.objects.link(g)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception as e:
        print('改用處理器算圖', e)
    return sc


def bogie(z, g):
    """預覽用的簡單轉向架，正式畫面用 bogie.mjs。"""
    c = kit.Car(1); dk, st = kit.M('#33383b', kit.MATTE), kit.M('#6b7073', kit.METAL); R, ax, w = g.get('R', .42), g.get('axle', 2.2) / 2, g.get('rail', 1.067) / 2
    for a in (-ax, 0, ax) if g.get('three') else (-ax, ax):
        for e in (-1, 1):
            c.lathe((e * w, R, z + a), (e, 0, 0), [(0, 0), (R, 0), (R, .12), (0, .12)], st, 32)
    for e in (-1, 1):
        c.box(e * (w + .28), R + .16, z, .14, .2, 2 * ax + .8, dk)
    c.box(0, R + .1, z, 2 * w, .2, .5, dk); return c


VIEW = {'正': ((3.2, 13.5, 2.5), 62), '斜': ((7.2, 9.5, 2.9), 40), '側': ((21, -9.5, 2.1), 34), '近': ((5.2, 1.2, 2.2), 26), '頂': ((7.5, 6, 8.5), 32), '尾': ((6.5, -28.5, 2.6), 38), '底': ((8.5, -8, .9), 34), '前': ((0, 22, 2.1), 110)}


def shots(name, cars, folder, views, size=(1200, 760)):
    sc = stage(); kinds = list(cars); head = cars[kinds[0]][0]; L = head.info['L']; mid = cars.get('mid', [None])[0]; scene_car(head, name + ' 頭車', 0)
    gap = head.info.get('len', 2 * L + .42) - 2 * L; off = {id(head): 0}
    if mid:
        off[id(mid)] = -(L + mid.info['L'] + gap); scene_car(mid, name + ' 中間車', off[id(mid)])
    for c in filter(None, (head, mid)):
        g = c.info.get('gear') or {'z': []}
        for z in g['z']:
            scene_car(bogie(z + off[id(c)], g), '轉向架')
    cam = bpy.data.cameras.new('鏡'); co = bpy.data.objects.new('鏡', cam); sc.collection.objects.link(co); sc.camera = co; sc.render.resolution_x, sc.render.resolution_y = size; sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 90
    for v in views:
        (x, z, y), f = VIEW[v]; z += L; t = {'正': (0, L - .5, 1.95), '斜': (0, L - 2.6, 1.9), '側': (0, 0, 1.9), '近': (1.5, L - 3.4, 2.1), '頂': (0, L - 4.5, 2.6), '尾': (0, -L - .5, 1.9), '底': (0, 0, 1.0), '前': (0, L, 2.05)}[v]
        if v == '側':
            z = 0
        if v == '尾':
            z = -L + 7
        if v == '底':
            z = 1.5
        co.location = (x, -z, y); d = Vector((t[0] - x, -(t[1] - z), t[2] - y)); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); cam.lens = f; sc.render.filepath = f'{folder}/{name}-{v}.jpg'; bpy.ops.render.render(write_still=True)


def main():
    a = sys.argv[sys.argv.index('--') + 1:]; opt = dict(zip(a[1::2], a[2::2])); names = list(MODELS) if a[0] == 'all' else a[0].split(',')
    for name in names:
        t = time.time(); cars = {k: [f(0), f(1)] for k, f in MODELS[name].items()}
        for L in cars.values():
            for c in L:
                shade(c, 20 if c.lod == 0 else 8)
        print(name, '建模', round(time.time() - t, 1), '秒', {k: [int(sum(len(f) for f in c.F)) for c in L] for k, L in cars.items()})
        if '--out' in opt:
            os.makedirs(opt['--out'], exist_ok=True); export(name, cars, opt['--out'])
        if '--render' in opt:
            os.makedirs(opt['--render'], exist_ok=True); shots(name, cars, opt['--render'], opt.get('--views', '正,斜,側,近').split(','))
        if '--blend' in opt:
            os.makedirs(opt['--blend'], exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=f"{opt['--blend']}/{name}.blend", compress=True)
        print(name, '共', round(time.time() - t, 1), '秒')


main()
