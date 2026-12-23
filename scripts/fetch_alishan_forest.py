#!/usr/bin/env python3
"""阿里山林鐵祝山、沼平、神木線與二萬平以上本線的官方林相網格。

來源：內政部國土測繪中心「國土利用現況調查」逐點查詢（TWD97 二度分帶座標）。
先查 120 公尺格，只在相鄰兩格類別不同的地方補到 60 公尺，查過的點存快取，中斷可接續。
用法：python3 scripts/fetch_alishan_forest.py <快取.json> [輸出.js]
"""
import concurrent.futures as cf, json, os, re, sys, threading, time, urllib.request

X0, Y0, CELL, NX, NY = 228060, 2599860, 60, 81, 61  # 左下角格心、格距、欄、列（東 4.8 km × 北 3.6 km）
CLASS = {'0201': 1, '0202': 2, '0203': 2, '0204': 3}  # 針葉林、闊葉林（竹林併入）、混淆林；其餘 0
cache_path = sys.argv[1]
cache = json.load(open(cache_path)) if os.path.exists(cache_path) else {}
lock = threading.Lock()


def query(i, j):
    key = f'{i},{j}'
    if key in cache:
        return
    url = f'https://api.nlsc.gov.tw/other/LandUsePointQuery/{X0 + i * CELL}/{Y0 + j * CELL}/3826'
    for wait in (1, 3, 8):
        try:
            body = urllib.request.urlopen(url, timeout=20).read().decode()
            code = re.search(r'<LCODE>(\d+)</LCODE>', body)
            with lock:
                cache[key] = code.group(1) if code else ''
            return
        except Exception:
            time.sleep(wait)


def run(points):
    todo = [p for p in points if f'{p[0]},{p[1]}' not in cache]
    for k in range(0, len(todo), 200):
        with cf.ThreadPoolExecutor(6) as pool:
            list(pool.map(lambda p: query(*p), todo[k:k + 200]))
        json.dump(cache, open(cache_path, 'w'))
        print(len(cache), '點', flush=True)


cls = lambda i, j: CLASS.get(cache.get(f'{i},{j}', '')[:4], 0)
run([(i, j) for j in range(0, NY, 2) for i in range(0, NX, 2)])
fine = set()
for j in range(0, NY - 2, 2):
    for i in range(0, NX - 2, 2):
        if len({cls(i + a, j + b) for a in (0, 2) for b in (0, 2)}) > 1:
            fine |= {(i + a, j + b) for a in range(3) for b in range(3)}
run(sorted(fine))
missing = [(i, j) for j in range(0, NY, 2) for i in range(0, NX, 2) if f'{i},{j}' not in cache]
missing += [p for p in fine if f'{p[0]},{p[1]}' not in cache]
if missing:
    sys.exit(f'還有 {len(missing)} 點沒查到，重跑一次接續')

# 沒補查的格四周類別相同，直接沿用；道路、建築、水體等非林地取最近的林地類別。
grid = [[0] * NX for _ in range(NY)]
for j in range(NY):
    for i in range(NX):
        grid[j][i] = cls(i, j) if f'{i},{j}' in cache else cls(i - i % 2, j - j % 2)
forest = [(i, j, grid[j][i]) for j in range(NY) for i in range(NX) if grid[j][i]]
rows = []
for j in range(NY):
    rows.append(''.join(str(grid[j][i] or min(forest, key=lambda f: (f[0] - i) ** 2 + (f[1] - j) ** 2)[2]) for i in range(NX)))
count = {k: sum(r.count(k) for r in rows) for k in '123'}
print('針葉、闊葉、混淆格數', count, '查詢點', len(cache))
if len(sys.argv) > 2:
    head = open(sys.argv[2], encoding='utf8').read()
    new = re.sub(r'const ROWS = `[^`]*`', lambda _: 'const ROWS = `\n' + '\n'.join(rows) + '\n`', head)
    if new == head and rows[0] not in head:
        sys.exit('輸出檔找不到 ROWS')
    open(sys.argv[2], 'w', encoding='utf8').write(new)
