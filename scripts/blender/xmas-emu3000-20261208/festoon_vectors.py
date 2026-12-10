"""燈串亮度的對照值：照規格另外寫一遍（不讀 rail-3d/garage-festoon.js），產出 rail-3d/garage-festoon-vectors.json。

網頁的閘門（scripts/verify_garage_festoon.mjs）拿它對 garage-festoon.js；App 兩個平台移植公式時也拿同一份對。
規格：
  一輪 20 秒。u = t mod 20。
    u < 10      跑馬燈：d = ((u / 0.72 × 4 − 路) mod 4)，k = max(0, 1 − d / 2.2)，形狀 = k²
    10 ≤ u < 14 兩兩交替：(floor((u − 10) / 0.45) + 路) 是偶數 → 1，否則 0
    u ≥ 14      四色流水：0.5 − 0.5 × cos(2π × ((u − 14) / 2.4 − 路 / 4))
  亮度 = 時段倍率[0] × (0.10 + 0.90 × 形狀)；恆亮 = 時段倍率[1]。減少動態效果時四路都是 時段倍率[0] × 0.8。
  時段倍率 [跑馬燈, 恆亮]：night 3.2／2.4、sunset 2.6／2.0、sunrise 2.0／1.6、day 1.15／1.0、studio（近看、環形）1.5／1.2。

用法：python3 scripts/blender/xmas-emu3000-20261208/festoon_vectors.py
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
POWER = {'night': (3.2, 2.4), 'sunset': (2.6, 2.0), 'sunrise': (2.0, 1.6), 'day': (1.15, 1.0), 'studio': (1.5, 1.2)}


def shape(t, c):
    u = math.fmod(t, 20.)
    if u < 10:
        d = math.fmod(u / .72 * 4 - c, 4.)
        if d < 0:
            d += 4
        k = max(0., 1 - d / 2.2)
        return k * k
    if u < 14:
        return 1. if (math.floor((u - 10) / .45) + c) % 2 == 0 else 0.
    return .5 - .5 * math.cos(2 * math.pi * ((u - 14) / 2.4 - c / 4))


def levels(t, period, still=False):
    run, steady = POWER[period]
    return [run * (.8 if still else .10 + .90 * shape(t, c)) for c in range(4)] + [steady]


# 取樣避開節目切換與交替翻面的那一瞬間（浮點誤差會讓兩邊落在不同側）。
TIMES = [0.05, 0.33, 1.0, 2.5, 7.77, 9.9, 10.1, 10.6, 11.3, 13.7, 14.2, 15.0, 17.3, 19.8, 20.05, 31.0, 55.5, 3600.4]
out = {'schema': 1, 'note': '燈串亮度對照值，由 scripts/blender/xmas-emu3000-20261208/festoon_vectors.py 產生；[第0路,第1路,第2路,第3路,恆亮]',
       'loopSeconds': 20, 'power': {k: list(v) for k, v in POWER.items()},
       'vectors': [{'t': t, 'period': p, 'levels': [round(v, 9) for v in levels(t, p)]} for p in ('night', 'day') for t in TIMES]
       + [{'t': t, 'period': p, 'levels': [round(v, 9) for v in levels(t, p)]} for p in ('sunset', 'sunrise', 'studio') for t in (1.0, 11.3, 15.0)],
       'still': [{'t': 1.0, 'period': p, 'levels': [round(v, 9) for v in levels(1.0, p, True)]} for p in POWER]}
(ROOT / 'rail-3d/garage-festoon-vectors.json').write_text(json.dumps(out, ensure_ascii=False, indent=1) + '\n', encoding='utf8')
print('FESTOON_VECTORS_OK', len(out['vectors']), len(out['still']))
