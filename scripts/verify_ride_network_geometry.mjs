#!/usr/bin/env node
// node scripts/verify_ride_network_geometry.mjs
// 非台鐵系統逐站、雙向，每公尺檢查一次車包讀到的本線座標。環線還要查車頭、車尾看出站外的鋼軌。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = name => fs.readFileSync(new URL('../ride/' + name + '.js', import.meta.url), 'utf8');
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function other(physical, s) {
  const row = physical.parallel.find(p => p.length > 1 && p[0][3] <= s && p.at(-1)[3] >= s);
  assert(row, `${physical.id} ${s} m 對向軌中斷`);
  const j = Math.min(row.length - 2, row.findLastIndex(p => p[3] <= s)), a = row[j], b = row[j + 1];
  return a.map((v, i) => v + (b[i] - v) * (s - a[3]) / (b[3] - a[3]));
}
function checkLoop({id, stations}, at, points, physical) {
  const a = stations[0].s, b = stations.at(-1).s;
  let main = 0, adjacent = 0;
  // 車包的後方地形取到站前 140 + 1500 m，鋼軌向前多畫至多 1024 m。
  assert(points[0][3] <= a - 1640 && points.at(-1)[3] >= b + 1024, id + ' 地形取樣不足一圈');
  for (let m = -1640; m <= 1024; m++) {
    const p = at(a + m), q = at(b + m), r = other(physical, a + m), t = other(physical, b + m);
    main = Math.max(main, distance(p, q));
    adjacent = Math.max(adjacent, distance(r, t));
    assert(distance(p, r) > 2.6 && distance(q, t) > 2.6, `${id} ${m} m 兩股重疊`);
  }
  assert(main < .001 && adjacent < .01, `${id} 首尾偏差 ${main}、${adjacent} m`);
  console.log(`${id} 籬仔內跨圈最大差距，本線 ${(main * 1000).toFixed(2)} mm，對向軌 ${(adjacent * 1000).toFixed(2)} mm`);
}
// 林鐵兩方向沒有共軌的區間，車包每 2 m 要找到一條同時覆蓋前後斷面的鄰股。
// 前後兩段各抽一次也會通過的細縫，連續查到整格都有軌道才放行。
function checkForest({id, runs, parallel}, at) {
  for (const [a, b, , same] of runs) {
    if (same) continue;
    for (let m = a; m < b; m++) {
      const end = Math.min(b, m + 2);
      assert(parallel.some(p => p.length > 1 && p[0][3] <= m && p.at(-1)[3] >= end),
        `${id} ${m}–${end} m 站內鄰股中斷`);
    }
    for (const m of [a, b]) {
      if (!runs.some(r => r[3] && (r[0] === m || r[1] === m))) continue;
      const edges = parallel.flatMap(p => [p[0], p.at(-1)]).filter(v => Math.abs(v[3] - m) < .01);
      const p = at(m);
      assert(edges.some(v => Math.hypot(v[0] - p[0], v[1] - p[1]) <= .8),
        `${id} ${m} m 岔道端點沒有接到本線`);
    }
  }
}
// 車包在 neighbors 之後另畫站場側線。第一點吸到指定股道，下一點直接用車包橫距，
// 只檢查平行股道的里程是否連續，會漏掉這兩點之間突然橫移的情況。
function checkSpurs({id, stations}, physical, at, pack) {
  const source = pack.match(/const spurs1221=(\{[^\n]+?\})\[/);
  assert(source, id + ' 缺站場側線');
  let n = 0, worst = 0;
  for (const [leg, rows] of Object.entries(JSON.parse(source[1]))) {
    const [line, i] = leg.split('/');
    if (line !== id) continue;
    for (const [, , ends, points] of rows) for (const j of [0, 1]) {
      const way = ends[j];
      if (way === 'main' || way === 'edge') continue;
      const [m, expected] = j ? points.at(-1) : points[0], s = stations[i].s + m;
      const candidates = physical.parallel.filter(row => {
        if (row.length < 2 || row[0][3] > s || row.at(-1)[3] < s) return false;
        const k = Math.min(row.length - 2, row.findLastIndex(v => v[3] <= s));
        return String(physical.types[row[k][4]].way) === way;
      });
      const q = other({id, parallel:candidates}, s), p = at(s), a = at(s - 1), b = at(s + 1);
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const delta = ((q[0] - p[0]) * dy - (q[1] - p[1]) * dx) / Math.hypot(dx, dy);
      const error = Math.abs(delta - expected);
      if (id.startsWith('thsr-')) {
        // 車包只將端點吸到鄰軌，距端點 2 m 起用表內橫距。逐格檢查，以免把急折推到下一格。
        assert(error < .03, `${leg} ${m} m 側線接頭橫距差 ${error.toFixed(3)} m`);
        let last = delta, slope;
        for (let d = 2; d <= 44; d += 2) {
          const x = j ? m - d : m + d, k = points.findIndex(v => v[0] >= x);
          assert(k > 0);
          const [lo, y] = points[k - 1], [hi, z] = points[k];
          const lateral = y + (z - y) * (x - lo) / (hi - lo), step = lateral - last;
          assert(Math.abs(step) < .2 && (slope == null || Math.abs(step - slope) < .05),
            `${leg} ${x} m 側線急折，前後兩格橫移 ${slope}、${step} m`);
          last = lateral;
          slope = step;
        }
      }
      assert(error < .25, `${leg} ${m} m 側線接頭橫移 ${error.toFixed(3)} m`);
      worst = Math.max(worst, error);
      n++;
    }
  }
  if (id.startsWith('thsr-')) assert.equal(n, 3, id + ' 台中站側線接頭數量');
  assert(n, id + ' 未驗到站場接頭');
  console.log(`${id} ${n} 個站場接頭，與車包橫距最大差 ${worst.toFixed(3)} m`);
}
let n = 0, legs = 0, samples = 0, meters = 0;
for (const folder of ['', 'all/']) {
  const win = {location:{search:folder ? '?line=krtc-C-a' : '?line=mrt-BR-a'}, document:{baseURI:'http://localhost/'}, console, URL, URLSearchParams};
  win.window = win;
  vm.createContext(win);
  const load = name => vm.runInContext(read(folder + name), win);
  load('routes');
  load('runtime/catalog');
  load('runtime/modules/curves/curve90');
  // 林鐵的車包先按里程剖面覆寫原始高程，再交給 curve90 驗證來源。
  const routes = win.rideRoutes.routes, curve = win.curve90;
  const pack = folder && read(folder + 'packs/' + routes['afr-main-1-a'].pack);
  const height = pack && JSON.parse(pack.match(/\{"afr-main-1-a":\[[^}]+\}/)[0]);
  assert(win.catalog.length);
  for (const line of win.catalog) {
    const {id, stations} = line;
    assert(routes[folder ? id : id.slice(0, -2)], id + ' 缺車包');
    const reverse = id.slice(0, -1) + (id.endsWith('a') ? 'b' : 'a');
    assert(win.catalog.some(l => l.id === reverse), id + ' 缺方向');
    load('runtime/lines/' + id);
    load('runtime/physical/' + id);
    load('runtime/modules/curves/data/js/' + id);
    const path = id.startsWith('afr-') ? win.railPath.map((p, i) => p.with(2, height[id][i] * .01)) : win.railPath;
    const points = curve.path(path, line), physical = curve.physical(win.railPhysical);
    assert.notEqual(points, path, id + ' 曲線資料未套用');
    assert(points.every((p, i) => !i || p[3] > points[i - 1][3]), id + ' 里程非遞增');
    const at = curve.position(points, line, {s:0});
    if (id.startsWith('afr-')) checkForest(physical, at);
    if (/^(afr-main-1|thsr-main)-/.test(id)) checkSpurs(line, physical, at, read(folder + 'packs/' + routes[id].pack));
    if (stations[0].name === stations.at(-1).name) checkLoop(line, at, points, physical);
    n++;
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1].s, b = stations[i].s, length = b - a;
      assert(length > 0, id + ' 站序錯誤');
      meters += length;
      legs++;
      let p = at(a), q = at(a - 1);
      for (let j = 1; j <= Math.ceil(length); j++) {
        const s = Math.min(b, a + j), r = at(s), d = distance(p, r) / (s - p[3]);
        const u = p[0] - q[0], v = p[1] - q[1], x = r[0] - p[0], y = r[1] - p[1];
        // 換算為每公尺實際位移，排除跳點、停住和向後折返。保留林鐵急彎與分道的獨立路徑。
        if (!(d > .6 && d < 1.2 && Math.abs(r[2] - p[2]) < .1 && u * x + v * y > 0))
          throw Error(`${id} ${stations[i - 1].name}→${stations[i].name} ${s} m 異常 ${JSON.stringify({q,p,r})}`);
        samples++;
        q = p; p = r;
      }
    }
  }
}
console.log(`通過 ${n} 個行車方向，${legs} 個站間，${(meters / 1000).toFixed(2)} 公里，${samples} 個取樣區間`);
