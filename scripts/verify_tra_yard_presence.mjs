// node --no-warnings scripts/verify_tra_yard_presence.mjs [站碼…]
// 圖資上的每一股，場景裡都要有軌。
// verify_tra_east4～6 只追「已經畫的線有沒有斷」，整條沒畫的股、或站心 100 m 以外才缺的，那幾支看不到。
// 參照是 OpenStreetMap 的線形，跟場景用的車包不同源。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {open, journey, trio, data, slice, REACH} from './check_drive_platforms.mjs';

const {stations} = JSON.parse(fs.readFileSync(new URL('fixtures/tra-yard-osm-1231.json', import.meta.url), 'utf8'));
const LINES = {5070: ['tra-pingtung'], 7000: ['tra-north-link', 'tra-taitung'], '0950': ['tra-west-north'], 2240: ['tra-coast'], 2250: ['tra-coast'], 4340: ['tra-west-south'], 5050: ['tra-pingtung'], 5060: ['tra-pingtung'], 6000: ['tra-taitung'], 7060: ['tra-north-link']};
const WIDE = 124;   // 離本線更遠的場線沒有補，站外補到 1 公里
const HAND = new Set(['7000', '5070']);   // 逐股手工對過的兩站。其餘照當地鋼軌平移過，跟圖資最多差兩公尺多
const wanted = process.argv.slice(2), FAR = 1100;
const NEAR = 2, GAP = 20;   // 鋼軌離圖資 2 m 以上算沒有，連續 20 m 才算缺（岔尖位置差幾公尺不算）
// 前者：車包把岔尖平滑到約 20 m 外，股道有接上。後者：臺東西側場線手工畫過，位置差四公尺多
const SMOOTHED = new Set(['tra-north-link-b/371904218', 'tra-taitung-a/598401988']);

// TWD97 二度分帶（中央經線 121）
function plane([lon, lat]) {
  const a = 6378137, f = 1 / 298.257222101, k = .9999, e = f * (2 - f), r = Math.PI / 180, p = lat * r, sin = Math.sin(p), cos = Math.cos(p), tan = Math.tan(p);
  const q = e / (1 - e), n = a / Math.sqrt(1 - e * sin ** 2), T = tan ** 2, C = q * cos ** 2, A = (lon - 121) * r * cos;
  const m = a * ((1 - e / 4 - 3 * e ** 2 / 64 - 5 * e ** 3 / 256) * p - (3 * e / 8 + 3 * e ** 2 / 32 + 45 * e ** 3 / 1024) * Math.sin(2 * p) + (15 * e ** 2 / 256 + 45 * e ** 3 / 1024) * Math.sin(4 * p) - 35 * e ** 3 / 3072 * Math.sin(6 * p));
  return [250000 + k * n * (A + (1 - T + C) * A ** 3 / 6), k * (m + n * tan * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24))];
}
function every2m(path) {
  const out = [];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]);
  }
  return out;
}

const failures = [];
let scenes = 0, points = 0;
for (const [code, ways] of Object.entries(stations)) {
  if (wanted.length && !wanted.includes(code)) continue;
  const tracks = Object.entries(ways).map(([id, path]) => [id, every2m(path.map(plane))]);
  for (const id of LINES[code].flatMap(l => [l + '-a', l + '-b'])) {
    const last = data(id).legs.length - 1, {url, plan} = await journey([{dirId: id, first: 0, last}], trio(id)[0].v);
    for (const game of [true, false]) {
      const page = open(game ? url : url.replace('&drive=1', ''), game ? plan : {...plan, train: 'all-stations'}, {lineEnds: true});
      for (let i = 0; i <= last; i++) {
        const t = page.trip(i);
        for (const end of [0, 1]) {
          if ((end ? t.b : t.a).code !== code) continue;
          const at = end * t.length, {list, draw} = await page.build(t, {rails: true});
          // 線路端點外約 1 公里就沒有本線，站場只查得到那裡
          const line = [], cuts = new Map();
          for (let s = -FAR; s <= FAR; s += 2) { let p; try { p = t.position(at + s); } catch { continue; } if (p && Number.isFinite(p[0])) line.push([s, p[0], p[1]]); }
          for (let c = -800; c <= 800; c += 400) {
            draw(at + c);
            const rails = [];
            for (const o of list) if (o.name === 'section') o.traverseVisible(m => { if (m.isMesh && m.name === 'rail') rails.push(m); });
            const got = slice(rails, t, at + c, 420, 2, -6, 6).cuts;
            for (let x = -200; x <= 200; x += 2) { const b = got[(REACH + x) / 2]; if (b.length > (cuts.get(c + x)?.length || 0)) cuts.set(c + x, b); }
          }
          scenes++;
          for (const [way, path] of tracks) {
            let run = null, seen = 0;
            const close = () => { if (run && Math.abs(run[1] - run[0]) >= GAP && !SMOOTHED.has(id + '/' + way)) failures.push([id, game ? '開車' : '列車', way, `${Math.round(run[0])}～${Math.round(run[1])} m 沒有軌，橫距 ${run[2].toFixed(1)}`]); run = null; };
            for (const [E, N] of path) {
              let k = 0, best = Infinity;
              for (let j = 0; j < line.length; j++) { const d = (line[j][1] - E) ** 2 + (line[j][2] - N) ** 2; if (d < best) { best = d; k = j; } }
              if (!k || k === line.length - 1) { close(); continue; }
              const a = line[k - 1], b = line[k + 1], L = Math.hypot(b[1] - a[1], b[2] - a[2]), ux = (b[1] - a[1]) / L, uy = (b[2] - a[2]) / L;
              const x = line[k][0] + (E - line[k][1]) * ux + (N - line[k][2]) * uy, d = (E - line[k][1]) * uy - (N - line[k][2]) * ux;
              const bands = Math.abs(x) <= 999 && cuts.get(2 * Math.round(x / 2));
              if (!bands || !HAND.has(code) && (Math.abs(d) > WIDE || Math.abs(x) > 950)) { close(); continue; }
              const off = Math.max(...[-.57, .57].map(r => Math.min(99, ...bands.map(([l, h]) => Math.max(0, l - d - r, d + r - h)))));
              seen++; points++;
              if (off < (HAND.has(code) ? NEAR : 3)) close(); else if (run) run[1] = x; else run = [x, x, d];
            }
            close();
          }
        }
      }
    }
  }
}
// 東澳水泥支線急彎，同一斷面會切到兩次，不能用上面的橫距比對。沒接上時整組 12 段都不畫，只查有沒有。
if (!wanted.length || wanted.includes('7100')) for (const id of ['tra-north-link-a', 'tra-north-link-b']) {
  const last = data(id).legs.length - 1, {url, plan} = await journey([{dirId: id, first: 0, last}], trio(id)[0].v), page = open(url, plan);
  let found = 0;
  for (let i = 0; i <= last; i++) {
    const t = page.trip(i);
    if (t.a.code !== '7100' && t.b.code !== '7100') continue;
    await page.build(t, {rails: true});
    found++;
    if (t.dongaoLines?.length !== 12) failures.push([id, i, '東澳', '沒有水泥支線']);
  }
  assert.equal(found, 2);
}
if (!wanted.length) assert(scenes >= 16 && points > 100000, `量到的太少：${scenes} 個場景、${points} 點`);
console.log(`${scenes} 個進出站場景，沿圖資逐股量 ${points} 點，缺 ${failures.length} 段`);
for (const f of failures) console.error(...f);
if (failures.length) process.exitCode = 1;
