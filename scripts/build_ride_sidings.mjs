#!/usr/bin/env node
// 開列車：同方向的快車在一站超過慢車時，兩班車各走哪一股。寫成 ride/tra/runtime/trip/passing-tracks.mjs。
//
//   node scripts/build_ride_sidings.mjs            重產
//   node scripts/build_ride_sidings.mjs --list     只列出每站怎麼判，不寫檔
//
// 判法：把場景裡真的畫出來的股道、月台平面、對向那條線自己的股道，投到同一個橫斷面，分出慢車等的那一股（wait）與快車過的正線（main）。
//   一、線路檔那一股標成側線：它就是 wait，往對向數過去第一條正線是 main。
//   二、隔著一座月台，再過去是兩條靠在一起的正線（兩座島式月台四股）：線路檔那一股其實在外側，是 wait，近的那條正線是 main。
//   三、線路檔那一股是正線：外側有月台的側線是 wait；外側沒有，用兩條正線中間、有月台的那一股。
//   四、有月台的只有線路檔那一股：它是 wait，快車走自己這一側沒有月台的那一股。
//   五、對面那一股：單線的站，或對向正線外面還有一股的站，慢車停過去。
//   都不是：這一站讓不了車，不寫。
// 橫距一律相對本車平常走的那一股（station-tracks.mjs 換過股的站，就是換過之後的）。
// 走法沿實際接得上的股道找，中間要跳過去的不收。隧道裡的站照原本的，旁邊那股在另一個洞裡，本來就看不到。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STEP } from '../ride/tra/runtime/fleet/lanes.mjs';
import { around } from '../ride/tra/runtime/trip/joint.mjs';
import { always } from '../ride/tra/runtime/trip/station-tracks.mjs';
import { loadCab, loadNetwork, loadPlatforms, project, readJoints, readMapYards, readYards, section } from './lib/ride-map-yards.mjs';
import { rails } from './lib/ride-cab-day.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = ROOT + '/ride/tra/runtime/trip/passing-tracks.mjs', list = process.argv.includes('--list');
globalThis.fetch = async (url) => { const f = fileURLToPath(url); return fs.existsSync(f) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(f, 'utf8')) } : { ok: false }; };
const { planFor, turned } = await import(ROOT + '/ride/runtime/modules/seat/plans.mjs');
const REAR = 170, FRONT = 15;      // 一定要停在那一股上的一段：車頭停的地方往後、往前幾公尺
const CLEAR = (halt) => Math.min(150, halt + 70);   // 車頭往後這麼長要跟隔壁股分開；停車點離站心近的是短編組
const FAR = 900;                   // 前後各找多遠
const GAP = 3.1;                   // 兩股至少隔多遠，兩列車才過得去
const PAIR = 6.2, ISLAND = 6.5;    // 兩條正線靠在一起，最多隔多遠；隔著島式月台，至少隔多遠
const STEEP = .11;                 // 進出側線最多一公尺橫移多少（八號道岔約 0.125）
const SKIP = {
  'tra-yilan-a/13': '龜山北上：待避車停月台那一股，通過車走中間 2A（station-tracks.mjs）',
};

const cab = loadCab(ROOT), yards = { yards1221: readYards(ROOT), yardsMap: readMapYards(ROOT + '/ride/tra/yards-map.js') }, joints = readJoints(ROOT);
const scene = loadPlatforms(ROOT, { scene: true }), plats = loadPlatforms(ROOT), net = await loadNetwork(ROOT);
const boxes = [...net.ways.values()].map((w) => { const x = w.xy.map((p) => p[0]), y = w.xy.map((p) => p[1]); return { w, x0: Math.min(...x) - 5, x1: Math.max(...x) + 5, y0: Math.min(...y) - 5, y1: Math.max(...y) + 5 }; });
function wayAt(E, N) {
  let best = null;
  for (const { w, x0, x1, y0, y1 } of boxes) {
    if (E < x0 || E > x1 || N < y0 || N > y1) continue;
    for (let i = 1; i < w.xy.length; i++) { const p = w.xy[i - 1], q = w.xy[i], x = q[0] - p[0], y = q[1] - p[1], t = Math.max(0, Math.min(1, ((E - p[0]) * x + (N - p[1]) * y) / (x * x + y * y || 1))), d = Math.hypot(p[0] + x * t - E, p[1] + y * t - N); if (d < 1.6 && (!best || d < best.d)) best = { d, w }; }
  }
  return best?.w;
}
// 沿畫出來的股道走：站裡走 target 那一股，其餘盡量走本線。同一條折線彎得再急都接得上；換到另一條，一格（STEP 公尺）最多橫移 1.6 公尺，岔尖放寬到 2.4
function follow(near, target, halt) {
  const ka = -FAR / STEP, kb = FAR / STEP, at = []; for (let k = ka - 1; k <= kb + 1; k++) at.push(near(k * STEP).filter((q) => Math.abs(q.lat) < 40));
  const has = (n, id) => at[n]?.some((q) => q.id === id), layers = []; let cost = null;
  for (let k = ka; k <= kb; k++) {
    const s = k * STEP, n = k - ka + 1, stand = s > halt - REAR && s < halt + FRONT, want = stand ? target : 0;
    const nodes = [{ lat: 0, id: 0 }, ...at[n].map((q) => ({ lat: q.lat, id: q.id, born: !has(n - 1, q.id), ends: !has(n + 1, q.id) }))], own = nodes.map((q) => Math.min(8, Math.abs(q.lat - want)) * (stand ? 5 : .02)), before = layers.at(-1)?.nodes, from = nodes.map(() => 0);
    if (cost) cost = nodes.map((q, i) => { let best = Infinity; before.forEach((p, j) => { const d = Math.abs(p.lat - q.lat), c = cost[j] + (p.id === q.id && d < 5 ? .02 * d * d : d <= (p.ends || q.born ? 2.4 : 1.6) ? .1 * d * d : 1e4 + d * 100); if (c < best) { best = c; from[i] = j; } }); return best + own[i]; }); else cost = own;
    layers.push({ nodes, from });
  }
  let j = cost.indexOf(Math.min(...cost)); const out = Array(layers.length); let broken = cost[j] >= 1e4;
  for (let n = layers.length - 1; n >= 0; n--) { out[n] = layers[n].nodes[j].lat; j = layers[n].from[j]; }
  if (Math.abs(out[-ka] - target) > 1.6) broken = true;
  return { lat: out, broken };
}
// 岔道轉折處的座標很粗，磨到橫移不超過 STEEP；停車的那一段不動
function gentle(lat, halt) {
  const v = lat.slice(), ka = -FAR / STEP, fixed = (i) => (i + ka) * STEP >= halt - REAR + 40 && (i + ka) * STEP <= halt;
  for (let n = 0; n < 400; n++) {
    let worst = 0; for (let i = 1; i < v.length; i++) worst = Math.max(worst, Math.abs(v[i] - v[i - 1]) / STEP);
    if (n > 1 && worst <= STEEP) break;
    const u = v.slice(); for (let i = 1; i < v.length - 1; i++) if (!fixed(i) && (n < 2 || Math.max(Math.abs(u[i] - u[i - 1]), Math.abs(u[i + 1] - u[i])) / STEP > STEEP * .6)) v[i] = (u[i - 1] + 2 * u[i] + u[i + 1]) / 4;
  }
  return v;
}
const corners = (pts) => {         // 只留轉折點：直線上差不到 8 公分的拿掉
  const keep = [0, pts.length - 1], cut = (a, b) => { let far = 0, at = -1; for (let i = a + 1; i < b; i++) { const [x, y] = pts[i], [p, q] = pts[a], [r, s] = pts[b], d = Math.abs(y - q - (s - q) * (x - p) / (r - p)); if (d > far) { far = d; at = i; } } if (far > .08) { keep.push(at); cut(a, at); cut(at, b); } };
  cut(0, pts.length - 1);
  return keep.sort((a, b) => a - b).map((i) => pts[i]);
};

const out = {}, notes = [];
for (const id of cab.ids) {
  const L = cab.line(id), S = L.stations, back = id.slice(0, -1) + (id.endsWith('-a') ? 'b' : 'a'), R = cab.ids.includes(back) ? cab.line(back) : null, legs = S.slice(1).map((_, leg) => ({ line: id, leg }));
  const book = JSON.parse(fs.readFileSync(`${ROOT}/drive/data/track/${id}.json`, 'utf8')).legs, lone = (j) => [j - 1, j].some((i) => book[i]?.tracks === 1);
  for (let j = 1; j < S.length - 1; j++) {
    const spot = `${id}/${j}`, st = S[j], sides = [[j - 1, 1], [j, 0]].map(([i, k]) => { const t = scene(id, i, yards, around(joints, legs, i)).trip, at = k ? t.length : 0; return { t, at, off: t.stationOffset }; });
    if (SKIP[spot]) { notes.push(`－ ${spot} ${SKIP[spot]}`); continue; }
    if (sides[0].t.kind(sides[0].at) === 2) { notes.push(`－ ${spot} ${st.name} 在隧道裡`); continue; }
    const near = sides.map(({ t, at }) => (s) => rails(t, at + s).filter((q) => Math.abs(q.lat) > .3)), moved = sides[0].off?.(sides[0].at) ?? 0;
    const halt = scene(id, j - 1, yards, around(joints, legs, j - 1)).stops.leg(id, j - 1).b;
    const c = section(L, st.s), facing = R?.stations.find((x) => x.name === st.name), other = facing && project(L, ...R.at(facing.s).slice(0, 2), st.s, 600).x - moved;
    if (!(Math.abs(other) > 1.5)) { notes.push(`？ ${spot} ${st.name} 單股，或沒有對向線可比`); continue; }
    const up = (s) => project(L, ...R.at(facing.s - s).slice(0, 2), st.s + s, 600).x - (sides[s > 0 ? 1 : 0].off?.(sides[s > 0 ? 1 : 0].at + s) ?? 0);
    const mid = [{ lat: 0 }]; for (const f of near) for (const q of f(0)) if (Math.abs(q.lat) < 40 && !mid.some((x) => Math.abs(x.lat - q.lat) < 1.2)) mid.push({ lat: q.lat });
    for (const q of mid) { const w = wayAt(c.E + c.cs * (q.lat + moved), c.N + c.sn * (q.lat + moved)); q.way = w ? +w.id || null : null; q.kind = !w ? 'x' : w.tags.service ? w.tags.service[0] : 'M'; }
    mid.sort((a, b) => a.lat - b.lat);
    let edges = null;
    try { const tr = { id, i: j - 1, a: S[j - 1], b: st, stationOffset: sides[0].off }, end = { ...plats(id, j - 1, yards, around(joints, legs, j - 1))[1] }; end.cap ||= Math.max(end.front, end.back); if (turned(tr, end.side)) end.side = -end.side; const p = await planFor(tr, end, 0, () => 0); edges = p?.docks?.flatMap((d) => d.track.map((t) => ({ lat: (t.j - t.g * 1.8 + 1.8) * end.side, side: Math.sign(t.g) * end.side }))); } catch { /* 沒有平面的站 */ }
    const dock = (q) => edges?.filter((e) => Math.abs(e.lat - q.lat) < 1.7).sort((a, b) => Math.abs(a.lat - q.lat) - Math.abs(b.lat - q.lat))[0] ?? null;
    const say = mid.map((q) => `${Math.abs(q.lat) < .01 ? '0' : q.lat.toFixed(1)}${q.kind}${dock(q) ? '月' : ''}`).join(' ') + ` 對向 ${other.toFixed(1)}`;
    const own = mid.find((q) => !q.lat), dir = Math.sign(other), dist = (a, b) => Math.abs(a.lat - b.lat), byNear = (a, b) => Math.abs(a.lat) - Math.abs(b.lat);
    const inner = mid.filter((q) => q.lat * dir > GAP && Math.abs(q.lat) < Math.abs(other) - GAP).sort(byNear), outer = mid.filter((q) => q.lat * dir < -GAP).sort(byNear), next = mid.filter((q) => q.lat * dir > GAP).sort(byNear);
    let wait = null, main = null, how = '';
    // 從本車平常那一股開到 q 再開回來。前半看進站的場景、後半看出站的場景，接不上就換另一個試
    const runs = new Map(), run = (q) => {
      if (runs.has(q)) return runs.get(q); runs.set(q, null); if (q === own) return null;
      const ways = near.map((f) => follow(f, q.lat, halt)), zero = FAR / STEP, A = ways[0].broken ? ways[1] : ways[0], B = ways[1].broken ? ways[0] : ways[1];
      if (A.broken || B.broken) return null;
      const lat = gentle(A.lat.map((x, i) => (i <= zero ? x : B.lat[i])), halt), far = [0, lat.length - 1], open = far.map((i) => Math.abs(lat[i]) > .5);
      if (far.some((i, n) => open[n] && !(Math.abs(lat[i] - up(i * STEP - FAR)) > 1.8))) return null;   // 接到對向線去了
      const a = open[0] ? 0 : lat.findIndex((x) => Math.abs(x) > .05) - 1, b = open[1] ? lat.length - 1 : lat.findLastIndex((x) => Math.abs(x) > .05) + 1;
      if (a < 0 || b >= lat.length) return null;
      const pts = lat.slice(a, b + 1).map((x, i) => [(a + i) * STEP - FAR, +x.toFixed(2)]); if (!open[0]) pts[0][1] = 0; if (!open[1]) pts.at(-1)[1] = 0;
      if (pts.some(([s, x]) => s >= halt - CLEAR(halt) && s <= halt && Math.abs(x) < GAP - .3) || pts[0][0] > halt - CLEAR(halt) || pts.at(-1)[0] < halt) return null;   // 停車的地方還沒跟正線分開
      const path = corners(pts); path.open = open.some(Boolean); runs.set(q, path); return path;
    }, park = (q) => run(q) && !run(q).open;                 // 本車開得進去、也開得回來
    if (always[spot]) { main = own; how = '平常讓開待避股'; }
    else if (own.kind !== 'M' && (main = [...inner, ...outer].find((q) => q.kind === 'M' && run(q)))) { wait = own; how = '本股是側線'; }
    else if (inner[0] && next[1] && Math.abs(inner[0].lat) > ISLAND && dist(inner[0], next[1]) < PAIR && run(inner[0])) { wait = own; main = inner[0]; how = '兩島四股的外側'; }
    else { main = own; how = '開進側線'; }
    if (!main) { notes.push(`✗ ${spot} ${st.name} 分不出正線 ${say}`); continue; }
    if (!wait) {
      for (const q of [...outer, ...inner].filter(dock)) if (park(q)) { wait = q; break; }
      if (!wait && dock(own)) for (const q of [...inner, ...outer]) if (!dock(q) && q.kind !== 'y' && run(q)) { wait = own; main = q; how = '快車走沒有月台的那一股'; break; }
      // 單線的站兩股都是雙向用的；雙線的，對向正線外面還要有一股給對向車走
      const beyond = next.slice(inner.length); if (!wait && (lone(j) || beyond.slice(1).some(dock))) for (const q of beyond.slice(0, 1).filter(dock)) if (park(q)) { wait = q; how = '停到對面那一股'; }
      if (!wait) { notes.push(`✗ ${spot} ${st.name} 讓不了 ${say}`); continue; }
    }
    const make = (q) => { const p = q === own ? null : run(q), d = q === own && always[spot] ? { side: always[spot] } : dock(q); if (always[spot] && Math.abs(q.lat + moved) < .6) return { lat: +q.lat.toFixed(2), side: d.side, base: 1 }; return { lat: +q.lat.toFixed(2), ...(p && { ...(d && { side: d.side }), way: q.way, path: p, ...(p.open && { open: 1 }) }) }; };
    if (wait === own && !dock(own)) { notes.push(`✗ ${spot} ${st.name} 側線旁邊沒有月台 ${say}`); continue; }
    out[spot] = { wait: make(wait), main: make(main), ...(how === '停到對面那一股' && { shared: 1 }) };
    const gate = (x) => (x.path ? (x.side ? '，門' + (x.side > 0 ? '右' : '左') : '，沒有月台') : ''), span = (x) => (x.base ? '線路檔那一股' : x.path ? `${x.path[0][0]}～${x.path.at(-1)[0]}${x.open ? ' 一路並行' : ''}` : '原股'), e = out[spot];
    notes.push(`○ ${spot} ${st.name} ${how}：等 ${e.wait.lat}（${span(e.wait)}${gate(e.wait)}） 過 ${e.main.lat}（${span(e.main)}${gate(e.main)}） 停 ${Math.round(halt)} ${say}`);
  }
}
console.log(notes.join('\n'));
const tally = {}; for (const n of notes) tally[n[0]] = (tally[n[0]] ?? 0) + 1; console.log(JSON.stringify(tally));
if (!list) fs.writeFileSync(OUT, `// 開列車：同方向的快車在這一站超過慢車時，兩班車各走哪一股。scripts/build_ride_sidings.mjs 產生，不要手改。
// wait 慢車停下來等的那一股，main 快車過的正線。lat 站點那裡相對本車平常那一股的橫距（行進方向右側為正）；side 換過去之後的開門側，沒有就是旁邊沒有月台；
// path 開進去的走法 [沿行進方向的公尺（站點為零）, 橫距]，沒有就是平常那一股；open 是一路並行、不回到平常那一股的，本車不走；shared 是這一股對向車也在用；base 是線路檔那一股（平常換到別股的站，待避時不換）。股道資料 © OpenStreetMap contributors（ODbL）。
export const passing = {\n${Object.entries(out).map(([k, v]) => `  '${k}': ${JSON.stringify(v)},`).join('\n')}\n};\n`);
