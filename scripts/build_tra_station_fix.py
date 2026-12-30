"""從站場查核表及 TWD97 線形重建列車模式的副月台和渡線參照。"""
import argparse
import csv
import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIXTURE = ROOT / 'scripts/fixtures/tra_station_fix.json'
TRIP = ROOT / 'ride/tra/runtime/trip'
CODES = '''0920 0930 0960 0980 1040 1080 1100 1210 1250 2210 3300 3340 3360 3420 3430 3436
3470 3480 4080 4120 4150 4170 4200 4270 4330 4340 5000 5050 6000 6050 6110 6120 6140
7000 7030 7100 7120 7130 7150 7160 7190 7310 7330 7332 7360 7362 1190 7380 3230 4310 6010 7110'''.split()


def read(path):
    with path.open(encoding='utf-8-sig') as source:
        yield from csv.reader(source)


def write(name, comment, data):
    with (TRIP / (name + '.mjs')).open('w') as f:
        print(comment, file=f)
        print('export const ' + name + ' = {', file=f)
        for key, rows in sorted(data.items()):
            print(f"  '{key}': " + json.dumps(rows) + ',', file=f)
        print('};', file=f)


def extract(report, ref):
    """可選的原始資料更新。日常重建只讀版控內的擷取快照。"""
    keys = {(r[2], r[5]) for r in read(report / 'mesh-priority.csv') if r[0] == '台鐵'}
    cuts = [r[2:13] for r in read(report / 'tra/mesh.csv') if (r[2], r[7]) in keys]
    assert len(keys) == len(cuts) == 111
    polygons = []
    ways = {q['id']: q for q in json.loads(ref.read_text()) if q.get('kind') == 'platform'}
    for sys, code, name, wid, *rest in read(report / 'platforms.csv'):
        if sys == '台鐵' and code in CODES:
            polygons.append([code,name,wid,rest[4],ways[wid]['xy']])
    with FIXTURE.open('w') as f:
        print('{"來源":"© OpenStreetMap contributors（ODbL），2026-12-29。https://www.openstreetmap.org/copyright",',file=f)
        for key, rows, fields in [
            ('platforms',polygons,'站碼、站名、圖徵、業者、輪廓或中心線TWD97公尺'),
            ('cuts',cuts,'圖徵、起點、終點、圖長、原圖、方向、站間、起里程、迄里程、起橫距、迄橫距（公尺）'),
        ]:
            print(f'"{key}欄位":"{fields}","{key}":[',file=f)
            print(',\n'.join(json.dumps(r,ensure_ascii=False,separators=(',',':')) for r in rows),file=f)
            print('],' if key == 'platforms' else ']}',file=f)


def platforms(fixture):
    result = defaultdict(list)
    for code, _, wid, operator, p in fixture['platforms']:
        # 南港、新左營有另一套軌距及樓層，按營運者、編號排除共構的高鐵月台。
        if '高速' in operator or wid in ('501199067', '501199070'):
            continue
        area = p[0] == p[-1]
        result[code].append([int(wid), int(area), *[round(x*100) for point in (p[:-1] if area else p) for x in point]])
    assert len(result) == len(CODES), set(CODES) - result.keys()
    write('decks', '// 台鐵旅客月台。每列為圖徵 ID、是否封閉、TWD97 東北坐標（公分）。\n'
          '// © OpenStreetMap contributors（ODbL），2026-12-29。由 scripts/build_tra_station_fix.py 產生。', result)


def crossovers(fixture):
    result = defaultdict(list)
    routes = {}
    seen = set()

    def add(wid, line, leg, m0, m1, d0, d1):
        assert (wid, line) not in seen and float(m0) < float(m1), (wid, line, leg)
        seen.add((wid, line))
        if line not in routes:
            path = ROOT / 'drive/data/track' / (line + '.json')
            routes[line] = [q['name'] for q in json.loads(path.read_text())['stations']]
        names = routes[line]
        a, b = leg.split('→')
        k = names.index(a)
        assert names[k + 1] == b, (line, leg)
        result[f'{line}/{k}'].append([wid, float(m0), float(m1), d0, d1])

    review = json.loads(FIXTURE.with_name('tra_crossing_review.json').read_text())
    adjusted = {tuple(pair) for pair in review['既有端點校正']}
    assert len(fixture['cuts']) == 111
    for wid, _, _, _, _, line, leg, m0, m1, d0, d1 in fixture['cuts']:
        if (wid, line) in adjusted:
            continue
        # 容許轉折修順後軌心偏差一公尺，落在原股附近的岔尖接回原股。
        near = lambda n: round(float(n), 2) if abs(float(n)) > 1 else 0
        add(wid, line, leg, m0, m1, near(d0), near(d1))
    # 複查補線採用車包實測股心，交叉渡線的兩半先按共節點合併，避免把交點當成另一股。
    assert adjusted <= {(r[0], r[3]) for r in review['cuts']}
    for wid, start, end, line, leg, m0, m1, d0, d1, rail0, rail1 in review['cuts']:
        assert start != end and rail0 != rail1 and abs(d0-d1) > 3, (wid, line, leg)
        add(wid, line, leg, m0, m1, d0, d1)
    assert len(result) == 129 and len(seen) == 195
    write('crossings', '// 同一組渡線兩端投影到本方向的站間里程和橫距（公尺，右為正）。\n'
          '// © OpenStreetMap contributors（ODbL），2026-12-29。每筆依序為圖徵、起訖里程、兩端橫距。', result)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--extract', nargs=2, type=Path, metavar=('REPORT', 'REF'),
                        help='更新原始快照。輸入全台站場查核目錄（含 previous）及 TWD97 圖徵 JSON')
    args = parser.parse_args()
    if args.extract:
        report, ref = args.extract
        extract(report / 'previous', ref)
    data = json.loads(FIXTURE.read_text())
    platforms(data)
    crossovers(data)
