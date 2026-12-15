"""誤點救援章的限定塗裝「EMU900 救援綠」（emu900-rescue）：EMU900 車庫資產換四個材質的顏色，另存成新車款。

使用者 12-10 21:39 在三個候選裡選 A：米白車身、深綠腰帶、金色門框、深藍車頭（候選預覽 native/build/乘客回報誤點車位置_1210/塗裝候選/）。
只改 drawGroups 的 color（金屬、粗糙、清漆照原車，跟候選預覽同一組參數）；頂點一個位元組都不動，
所以車門、車燈、車窗、集電弓、車庫比例都跟 EMU900 相同。中間車照 EMU900 的做法由頭車鏡射（地圖 LOD 由 import_blender_map.py 產）。

用法（任何有 numpy 的 Python；不需要開 Blender）：
  ~/Applications/Blender-5.2.1.app/Contents/Resources/5.2/python/bin/python3.13 scripts/blender/emu900-rescue-20261210/build_rescue.py
寫進 rail-3d/assets/garage-blender-v1/emu900-rescue.{bin.gz,json}，並登記 train-garage-catalog.js 與 blender-map-v1/manifest.json 的 models。
同一份輸入每次產出同一份位元組。之後的縮圖、地圖 LOD 與閘門（B＝~/Applications/Blender-5.2.1.app/Contents/MacOS/Blender）：
  $B -b --factory-startup -t 6 --python scripts/blender/xmas-emu3000-20261208/render_xmas.py -- --asset emu900-rescue --out tmp/rescue/thumb-hero.png
  cwebp -q 85 -m 6 -resize 360 240 tmp/rescue/thumb-hero.png -o rail-3d/assets/garage-blender-v1/emu900-rescue.webp
  $B -b -t 1 --factory-startup --python scripts/import_blender_map.py -- --models emu900-rescue    （預算 scripts/map_lod_budget.json 照 EMU900）
  node scripts/verify_garage_assets.mjs && node scripts/verify_garage_facing.mjs
"""
import sys, json, gzip, hashlib
from pathlib import Path

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[3]
ASSETS = ROOT / 'rail-3d/assets/garage-blender-v1'
BASE, NEW = 'emu900', 'emu900-rescue'
NAME = 'EMU900 救援綠'
# 材質名 -> sRGB 十六進位（寫檔時轉線性，同候選預覽 render_livery.py）
LIVERY = {
    'e9silver': 'F4EFE4',   # 車身：米白
    'e9green': '1B8F4D',    # 腰帶：深綠
    'frame': 'C9A227',      # 車窗與門框細線、車頭下緣：金
    'e9black': '1F2A44',    # 車頭面板：深藍
}


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def build():
    meta = json.loads((ASSETS / f'{BASE}.json').read_text())
    raw = gzip.decompress((ASSETS / f'{BASE}.bin.gz').read_bytes())
    assert hashlib.sha256(raw).hexdigest() == meta['mesh']['sha256'], BASE
    groups = []
    for g in meta['mesh']['drawGroups']:
        g = dict(g)
        if g['name'] in LIVERY:
            g['color'] = lin(LIVERY[g['name']])
        groups.append(g)
    missing = set(LIVERY) - {g['name'] for g in groups}
    assert not missing, missing
    out = dict(meta)
    out.update({'modelId': NEW, 'name': NAME, 'version': 1})
    out['mesh'] = {**meta['mesh'], 'file': f'{NEW}.bin.gz', 'drawGroups': groups}
    out['specification'] = {**meta['specification'], 'id': NEW, 'revision': '2026-12-10-rescue-r1', 'base': BASE}
    out['baseAsset'] = {'id': BASE, 'sha256': meta['mesh']['sha256'], 'vertexCount': meta['mesh']['vertexCount']}
    out['livery'] = {'note': '誤點救援章限定塗裝：只換顏色，頂點與 ' + BASE + ' 逐位元組相同', 'colors': LIVERY}
    (ASSETS / out['mesh']['file']).write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
    (ASSETS / f'{NEW}.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
    return out


def register():
    """車庫清單（系統、出處照底車 EMU900）與地圖 manifest 的編組（頭、中、尾掉頭；同 EMU900）。"""
    p = ROOT / 'train-garage-catalog.js'
    head, body = p.read_text(encoding='utf8').split('window.RailGarageCatalog = ', 1)
    catalog = json.loads(body.strip().removesuffix(';'))
    base = catalog[BASE]
    catalog[NEW] = {'name': NAME, 'system': base['system'], 'family': base['family'], 'sources': base['sources'],
                    'thumbnail': f'./rail-3d/assets/garage-blender-v1/{NEW}.webp'}
    p.write_text(head + 'window.RailGarageCatalog = ' + json.dumps(catalog, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf8')
    p = ROOT / 'rail-3d/assets/blender-map-v1/manifest.json'
    man = json.loads(p.read_text(encoding='utf8'))
    b = man['models'][BASE]
    old = man['models'].get(NEW, {})
    man['models'][NEW] = {
        'id': NEW, 'name': NAME, 'family': b['family'], 'articulated': b['articulated'],
        'parts': [{'mesh': NEW, 'flip': False}, {'mesh': NEW + '-mid', 'flip': False}, {'mesh': NEW, 'flip': True}],
        'illustrative': True, 'appearance': 'blender-map-lod',
        'source': old.get('source') or {'metadata': f'rail-3d/assets/garage-blender-v1/{NEW}.json', 'rawSha256': '', 'engineeringDimensionsM': None},
        'sources': b['sources']}
    p.write_text(json.dumps(man, ensure_ascii=False, indent=2) + '\n', encoding='utf8')


if __name__ == '__main__':
    m = build()
    register()
    print('RESCUE_BUILD_OK', NEW, 'tris', m['mesh']['triangleCount'], 'sha', m['mesh']['sha256'][:12],
          ' '.join(f"{g['name']}={[round(v, 4) for v in g['color']]}" for g in m['mesh']['drawGroups'] if g['name'] in LIVERY))
