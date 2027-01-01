// 糖鐵站場的側線，以及兩端站外繼續往前的那一小段軌道。用法：node scripts/ride-sugar/yards.mjs <工作夾> [--check]
// 線形、曲線算好以後跑。側線寫成 ride/runtime/modules/yards/data/<方向>.js（格式同 scripts/build_ride_yards.mjs），
// 站外那一段印在畫面上，貼進 ride/runtime/modules/ground/line-ends.js 的 END。
// 股道位置照開放街圖；靠近本線的地方跟著車窗畫的本線移，軌面高在本線旁邊跟本線一樣，走遠了照地景圖磚，為推估。
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { LINES, tm2, heights } from './line.mjs';
import { sample } from '../lib/ride_yards.mjs';

const root = process.argv[2], CHECK = process.argv.includes('--check'), OUT = path.join(import.meta.dirname, '../../ride/runtime/modules/yards');
// 有站場的路線，兩端站外各畫多長（公尺）。旁邊還有台鐵繼續走的那端，line-ends.js 要另外填第四格
const YARDS = { 'tsc-wushulin':[80, 60], 'tsc-xinying':[70, 30], 'tsc-suantou':[260, 40], 'tsc-huwei':[245, 190] };
const SIDE = 260;
// 圖資沒畫、國土測繪中心正射影像看得到的側線：中興站北側停蔗車的那一股。[本線里程, 往右公尺]
const EXTRA = { 'tsc-xinying':[[[790, 0], [806, .5], [822, 1.6], [845, 3.4], [873, 6], [902, 8.1], [930, 9.1]]] };
const gap = (p, q) => Math.hypot(q[0]-p[0], q[1]-p[1]), smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x-a)/(b-a))); return t*t*(3-2*t); };
const load = f => { const t = fs.readFileSync(f, 'utf8'), i = t.search(/=\s*[[{]/)+1; return JSON.parse(t.slice(i).trim().replace(/;$/, '')); };
const { ways, stops } = JSON.parse(fs.readFileSync(path.join(root, 'tsc-ways.json'), 'utf8')), height = heights(path.join(root, 'tiles')), catalog = load(path.join(root, 'catalog.js'));

const memo = new Map();
function ground(x, y) {
  const i = Math.floor(x/1280), j = Math.floor(y/1280), id = `E${i}_N${j}`;
  if (!memo.has(id)) { const f = path.join(root, 'tb', id+'.bin'); memo.set(id, fs.existsSync(f) ? JSON.parse(gunzipSync(fs.readFileSync(f)))[0] : null); }
  const H = memo.get(id); if (!H) return null;
  const u = (x-i*1280)/20, v = (y-j*1280)/20, a = Math.floor(u), b = Math.floor(v), p = u-a, q = v-b, h = (m, n) => H[m+65*n]/10;
  return h(a, b)*(1-p)*(1-q)+h(a+1, b)*p*(1-q)+h(a, b+1)*(1-p)*q+h(a+1, b+1)*p*q;
}
function project(path, x, y) {
  let best = { d:Infinity };
  for (let i = 1; i < path.length; i++) {
    const a = path[i-1], b = path[i], L = gap(a, b) || 1, t = Math.min(1, Math.max(0, ((x-a[0])*(b[0]-a[0])+(y-a[1])*(b[1]-a[1]))/L**2));
    const p = [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])], d = gap(p, [x, y]);
    if (d < best.d) best = { d, xy:p, y:a[2]+t*(b[2]-a[2]), s:a[3]+t*(b[3]-a[3]) };
  }
  return best;
}
const files = new Map();
for (const [id, beyond] of Object.entries(YARDS)) {
  const raw = load(path.join(root, 'lines', id+'-a.js')), curve = JSON.parse(fs.readFileSync(path.join(root, 'curve/data/js', id+'-a.js'), 'utf8').replace(/^.*?\]=/, '').trim().replace(/;$/, '')).p;
  const own = new Set(LINES[id].ways.map(w => [w].flat()[0])), total = raw.at(-1)[3];
  // 站點落在股道中段，先在那裡補一個節點
  const list = ways.filter(w => w.system === 'tsc_sched').map(w => ({ id:w.id, tags:w.tags, nodes:[...w.nodes], xy:w.coordinates.map(tm2) }));
  for (const [k, line] of (EXTRA[id] ?? []).entries()) list.push({ id:'extra'+k, tags:{}, nodes:line.map((_, i) => `extra${k}-${i}`), xy:line.map(([s, v]) => { const i = Math.max(1, raw.findIndex(p => p[3] >= s)), a = raw[i-1], b = raw[i], L = gap(a, b), t = (s-a[3])/(b[3]-a[3]); return [a[0]+t*(b[0]-a[0])+v*(b[1]-a[1])/L, a[1]+t*(b[1]-a[1])-v*(b[0]-a[0])/L]; }) });
  const cut = (w, at, name) => {
    let best = { d:Infinity };
    for (let i = 1; i < w.xy.length; i++) { const q = project([[...w.xy[i-1], 0, 0], [...w.xy[i], 0, 1]], ...at); if (q.d < best.d) best = { ...q, i }; }
    const same = [best.i-1, best.i].find(i => gap(w.xy[i], best.xy) < .05);
    if (same !== undefined) return w.nodes[same];
    w.nodes.splice(best.i, 0, name); w.xy.splice(best.i, 0, best.xy);
    return name;
  };
  const ends = [LINES[id].stations[0][0], LINES[id].stations.at(-1)[0]].map((n, i) => { const { way, lonLat } = stops.find(o => o.station === n).inserts[0]; return { name:n, node:cut(list.find(w => w.id === way), tm2(lonLat), 'end'+i) }; });
  // 一段一段拆開：本線的拿掉，其餘連成股道
  const at = new Map(), edges = new Map();
  for (const w of list) w.nodes.forEach((n, i) => {
    at.set(n, w.xy[i]);
    if (!i) return;
    const a = w.nodes[i-1], p = w.xy[i-1], q = w.xy[i], m = [(p[0]+q[0])/2, (p[1]+q[1])/2];
    if (a === n || Math.min(project(raw, ...p).d, project(raw, ...q).d) > SIDE) return;
    if (own.has(w.id) && [p, m, q].every(v => project(raw, ...v).d < .05)) return;
    edges.set(a < n ? a+'|'+n : n+'|'+a, { a, b:n, way:w.id, long:gap(p, q) });
  });
  const links = () => { const g = new Map(); for (const e of edges.values()) for (const n of [e.a, e.b]) (g.get(n) ?? g.set(n, []).get(n)).push(e); return g; };
  // 站外：從端點沿同一條股道一直走，走到長度為止
  const axis = [raw.map(p => [p[0], p[1], p[2], p[3]])], end = [];
  ends.forEach(({ name, node }, i) => {
    let n = node, left = beyond[i], pts = [at.get(n)], g = links(), y = raw.at(i ? -1 : 0)[2], from = i ? raw.at(-3) : raw[2], dir = Math.atan2(pts[0][1]-from[1], pts[0][0]-from[0]);
    for (;;) {
      const next = (g.get(n) ?? []).filter(e => edges.has(e.a < e.b ? e.a+'|'+e.b : e.b+'|'+e.a)).map(e => { const m = e.a === n ? e.b : e.a, a = Math.atan2(at.get(m)[1]-at.get(n)[1], at.get(m)[0]-at.get(n)[0]); return { e, m, a, turn:Math.abs(Math.atan2(Math.sin(a-dir), Math.cos(a-dir))) }; }).sort((p, q) => p.turn-q.turn)[0];
      if (!next || next.turn > .6 || left < .5) break;
      const { e, m, a } = next, key = e.a < e.b ? e.a+'|'+e.b : e.b+'|'+e.a, long = gap(at.get(n), at.get(m));
      edges.delete(key);
      if (long > left) { const k = left/long, p = at.get(n), q = at.get(m), mid = [p[0]+k*(q[0]-p[0]), p[1]+k*(q[1]-p[1])]; at.set('cut'+i, mid); edges.set('cut'+i+'|'+m, { a:'cut'+i, b:m, way:e.way, long:long-left }); pts.push(mid); left = 0; break; }
      pts.push(at.get(m)); left -= long; n = m; dir = a;
    }
    const run = beyond[i]-left;
    axis.push(pts.map(p => [...p, y, i ? total : 0]));
    // 每 14 公尺取一點，最後往外多給一點定方向（line-ends.js 用平滑曲線通過）
    const parts = Math.max(1, Math.round(run/14)), row = [], walk = s => { let i = 1, d = 0; while (i < pts.length-1 && d+gap(pts[i-1], pts[i]) < s) d += gap(pts[i-1], pts[i++]); const a = pts[i-1], b = pts[i], t = (s-d)/gap(a, b); return [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])]; };
    for (let k = 1; k <= parts+1; k++) row.push([...walk(k*run/parts).map(v => +v.toFixed(1)), +y.toFixed(1)]);
    end.push({ name, run, pts:row });
  });
  for (const e of end) console.log(`${e.name}: [${Math.round(e.run)}, ${JSON.stringify(e.pts)}],`);
  // 沒有分岔的地方接成一條，彎度才順；兩端是盡頭的記下來
  const g = links(), used = new Set(), runs = [], main = n => /^cut/.test(n) || project(raw, ...at.get(n)).d < .05;
  const key = e => e.a < e.b ? e.a+'|'+e.b : e.b+'|'+e.a, joint = n => g.get(n).length !== 2 || main(n);
  const walk = (e, n) => { const way = [n], ids = []; for (;;) { used.add(key(e)); ids.push(e.way); n = e.a === n ? e.b : e.a; way.push(n); if (joint(n)) return { way, ids }; const next = g.get(n).find(v => !used.has(key(v))); if (!next) return { way, ids }; e = next; } };
  for (const [n, es] of g) if (joint(n)) for (const e of es) if (!used.has(key(e))) runs.push(walk(e, n));
  for (const e of edges.values()) if (!used.has(key(e))) runs.push(walk(e, e.a));
  // 偏移：車窗畫的本線把圖資折線磨順過，貼著本線的側線跟著移
  const shift = (x, y) => {
    const q = project(raw, x, y), best = axis.map(a => project(a, x, y)).sort((a, b) => a.d-b.d)[0], c = curveAt(q.s), r = rawAt(q.s), k = 1-smooth(5, 55, q.d);
    return { x:x+(c[0]-r[0])*k, y:y+(c[1]-r[1])*k, best };
  };
  const lerp = path => s => { let i = 1; while (i < path.length-1 && path[i][3] < s) i++; const a = path[i-1], b = path[i], t = Math.min(1, Math.max(0, (s-a[3])/((b[3]-a[3]) || 1))); return a.map((v, k) => v+t*(b[k]-v)); };
  const curveAt = lerp(curve), rawAt = lerp(raw), degree = n => (g.get(n)?.length ?? 0)+(main(n) ? 2 : 0), rows = [];
  for (const { way, ids } of runs) {
    // 圖資節點很密，取樣程式吃經緯度；這裡已經是平面座標，直接給它（換算函式傳回原值）
    const pts = resample(way.map(n => at.get(n)));
    if (pts.length < 4) continue;
    const list = pts.map(([x, y]) => {
      const q = shift(x, y), h = /^extra/.test(ids[0]) ? q.best.y : height(ids, x, y), floor = ground(x, y);
      return [q.x, q.y, Math.max(q.best.y+(h-q.best.y)*smooth(12, 70, q.best.d), (floor ?? -99)+.25), 0, null, floor];
    });
    for (let r = 0; r < 12; r++) { const y = list.map(p => p[2]); for (let i = 1; i+1 < list.length; i++) list[i][2] = .5*y[i]+.25*(y[i-1]+y[i+1]); }
    list.forEach((p, i) => {
      let m = 0; for (let k = -9; k <= 9; k++) { const q = list[Math.max(0, Math.min(list.length-1, i+k))]; if (q[5] != null) m = Math.max(m, q[2]-q[5]); }
      p[3] = Math.max(0, Math.min(9, Math.ceil((m-.9)*2)));
      const a = list[Math.max(0, i-1)], b = list[Math.min(list.length-1, i+1)], l = gap(a, b) || 1, q = project(curve, p[0], p[1]), la = ((q.xy[0]-p[0])*(b[1]-a[1])-(q.xy[1]-p[1])*(b[0]-a[0]))/l;
      if (q.d < 3.6) p[4] = la;
    });
    const flag = 8|(degree(way[0]) === 1 ? 2 : 0)|(degree(way.at(-1)) === 1 ? 4 : 0);
    rows.push([flag, simplify(list), ids]);
  }
  for (const d of ['a', 'b']) {
    const route = catalog.find(r => r.id === `${id}-${d}`), S = route.stations.map(v => v.s), O = rows[0][1][0].slice(0, 2).map(Math.round), legs = {};
    for (let i = 1; i < S.length; i++) {
      const seen = rows.flatMap(([, p], k) => p.some(q => { const v = project(raw, q[0], q[1]), s = d === 'a' ? v.s : total-v.s; return s > S[i-1]-300 && s < S[i]+300 && v.d < SIDE; }) ? [k] : []);
      legs[`${+S[i-1].toFixed(1)},${+S[i].toFixed(1)}`] = seen;
    }
    const pack = p => { const last = [0, 0, 0], out = []; for (const q of p) [q[0]-O[0], q[1]-O[1], q[2]].map(v => Math.round(v*100)).forEach((v, i) => { out.push(v-last[i]); last[i] = v; }); return out; };
    const enc = rows.map(([flag, p]) => p.some(q => q[4] != null) ? [flag, pack(p), p.map(q => q[3]).join(''), 0, p.map(q => q[4] == null ? 0 : (1+Math.round((q[4]+3.6)/.225)).toString(36)).join('')] : p.some(q => q[3]) ? [flag, pack(p), p.map(q => q[3]).join('')] : [flag, pack(p)]);
    files.set(`${id}-${d}`, `// 由 scripts/ride-sugar/yards.mjs 產生，請勿手改。股道位置：© OpenStreetMap contributors（ODbL）\nwindow.rideYardData=${JSON.stringify({ id:`${id}-${d}`, o:O, legs, p:enc })};\n`);
  }
  console.log(id, rows.length, '股', Math.round(rows.reduce((s, [, p]) => s+p.slice(1).reduce((m, q, i) => m+gap(p[i], q), 0), 0)), 'm');
}
// 每 2 公尺一點；圓滑的做法跟其他路線的場線共用，再多磨十輪，岔道後面的彎才不會一折一折
function resample(nodes) {
  const pts = sample([{ id:0, tags:{ railway:'narrow_gauge' }, geometry:invert(nodes) }])[0]?.pts ?? [];
  for (let r = 0; r < 10; r++) { const q = pts.map(p => [...p]); for (let i = 1; i+1 < pts.length; i++) for (const k of [0, 1]) pts[i][k] = .5*q[i][k]+.25*(q[i-1][k]+q[i+1][k]); }
  return pts;
}
function invert(nodes) {
  // 平面座標換回經緯度：先用比例估，再對著正算修三次
  return nodes.map(([x, y]) => {
    let lon = 121+(x-250000)/102000, lat = y/110600;
    for (let i = 0; i < 6; i++) { const [a, b] = tm2([lon, lat]); lon += (x-a)/(111320*Math.cos(lat*Math.PI/180)); lat += (y-b)/110740; }
    return [lon, lat];
  });
}
function simplify(pts) {
  const keep = new Uint8Array(pts.length), far = p => Math.abs(p[4] ?? 3.6), todo = [[0, pts.length-1]];
  keep[0] = keep[pts.length-1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(); if (b-a < 2) continue;
    const A = pts[a], B = pts[b], L = gap(A, B) || 1; let m = 0, at = (a+b)>>1;
    for (let i = a+1; i < b; i++) { const q = pts[i], u = ((q[0]-A[0])*(B[0]-A[0])+(q[1]-A[1])*(B[1]-A[1]))/L**2, e = Math.max(Math.abs((q[0]-A[0])*(B[1]-A[1])-(q[1]-A[1])*(B[0]-A[0]))/L/.025, Math.abs(q[2]-A[2]-(B[2]-A[2])*u)/.035, Math.abs(far(q)-far(A)-(far(B)-far(A))*u)/.25); if (e > m) { m = e; at = i; } }
    if (m > 1 || L > 60) { if (m <= 1) at = (a+b)>>1; keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}
let changed = 0;
const write = (f, text) => { if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text) return; changed++; console.log(CHECK ? '不同' : '寫入', path.basename(f)); if (!CHECK) fs.writeFileSync(f, text); };
for (const [id, text] of files) write(path.join(OUT, 'data', id+'.js'), text);
const main = fs.readFileSync(path.join(OUT, 'yards.js'), 'utf8');
write(path.join(OUT, 'yards.js'), main.replace(/new Set\('([^']*)'\.split\(' '\)\)/, (_, v) => `new Set('${[...new Set([...v.split(' '), ...files.keys()])].sort().join(' ')}'.split(' '))`));
if (CHECK && changed) process.exitCode = 1;
