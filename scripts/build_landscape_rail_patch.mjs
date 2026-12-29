// 地景圖磚的鐵軌（<格>/rails.json）是用較早的路網烘的。之後補畫、改線的軌道圖磚裡沒有，列車會開在鐵軌旁邊。
// 這支把網站列車現在走的台鐵路網跟每一格圖磚的鐵軌逐條比對，位置差超過 TOL 公尺、圖磚沒有、圖磚多畫的寫進 landscape-web/rail-patch.json，
// landscape-web/rail-patch.mjs 載入那一格時換上。路網的台鐵軌道有改、或圖磚的鐵軌重烘過，就要重跑這支；沒有差異的格不會寫。
// 高度不重算：改線的股道取自己舊線最近處的軌頂，新股道取兩端與旁邊股道的軌頂。圖磚的地面是照舊線整的，新位置的地面蓋過道碴時把那一段平順抬高。
// 用法：node scripts/build_landscape_rail_patch.mjs <圖磚快取資料夾> [輸出檔]     環境變數 LANDSCAPE_TILES＝圖磚網址
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toTM2 } from '../landscape-web/engine/proj/tm2.mjs';
import { decodeTerrain, buildGrid, gridAt } from '../landscape-web/engine/shared/terrain.mjs';
import { applyRailPatch, railsKey } from '../landscape-web/rail-patch.mjs';
import { networkDigest, traWays } from './landscape_rail_network.mjs';
import { addMetroTracks, metroDigest } from './landscape_metro_rail_patch.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [CACHE, OUT = path.join(ROOT, 'landscape-web', 'rail-patch.json')] = process.argv.slice(2);
if (!CACHE) { console.error('用法：node scripts/build_landscape_rail_patch.mjs <圖磚快取資料夾> [輸出檔]'); process.exit(2); }
const BASE = process.env.LANDSCAPE_TILES || 'https://tiles.railisland.tw/';
const T = 1280;      // 一格的邊長
const TOL = 1.5;     // 差這麼多才看得出列車不在鐵軌上；圖磚用的是拉開並排股道的那份路網，本來就有一公尺上下的差
const STEP = 10;     // 點距，跟圖磚一樣
const JOIN = 80;     // 換過的股道接到沒換的，用這麼長漸漸靠過去
const THIN = .02;    // 直線上的點拿掉也差不到這麼多（公尺）就不寫，檔案小一半以上；網頁載入時照 STEP 補回來
const SNAP = 8;      // 隧道裡的股道不畫，只提供列車高度；site.js 在這個距離內就對得到
const RISE = .015;   // 抬高時的坡度上限
const COVER = .25;   // 地面至少要比軌頂低這麼多，道碴與鋼軌才露得出來
const r2 = v => +v.toFixed(2);

mkdirSync(CACHE, { recursive: true });
async function get(name, v) {
  const file = path.join(CACHE, name.replaceAll('/', '_') + (v ? '@' + v : ''));
  if (!v || !existsSync(file)) {
    const r = await fetch(BASE + name + (v ? '?v=' + v : ''), { headers: { Origin: 'https://railisland.tw', Referer: 'https://railisland.tw/' } });
    if (!r.ok) throw Error(`${name} ${r.status}`);
    writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  return readFileSync(file);
}

// ---- 路網：每條股道換成全台公尺座標，每 STEP 公尺一點，第三個數是里程
const ways = new Map(), joints = new Map(), cells = new Map(), cellOf = (x, y) => `E${Math.floor(x / T)}_N${Math.floor(y / T)}`;
for (const w of traWays()) {
  const src = w.coordinates.map(([x, y]) => toTM2(x, y)), q = [[...src[0], 0]];
  for (let i = 1; i < src.length; i++) {
    const [ax, ay] = src[i - 1], dx = src[i][0] - ax, dy = src[i][1] - ay, L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L / STEP)), s = q.at(-1)[2];
    for (let k = 1; k <= n; k++) q.push([ax + dx * k / n, ay + dy * k / n, s + L * k / n]);
  }
  const way = { id: String(w.id), tags: w.tags || {}, q, ends: [w.nodes[0], w.nodes.at(-1)] };
  ways.set(way.id, way);
  for (const n of new Set(w.nodes)) { if (!joints.has(n)) joints.set(n, new Set()); joints.get(n).add(way.id); }
  for (const [i, p] of q.entries()) for (let k = i ? 0 : STEP; k <= STEP; k++) { // 每一公尺看一次在哪一格：只切過格子一角的也要算
    const a = q[i - 1] || p, f = k / STEP, id = cellOf(a[0] + (p[0] - a[0]) * f, a[1] + (p[1] - a[1]) * f); if (!cells.has(id)) cells.set(id, new Set()); cells.get(id).add(String(w.id));
  }
}

// ---- 圖磚裡的台鐵股道，換回全台座標
const store = JSON.parse(await get('store.json')), tiles = new Map(), oldOf = new Map(), ids = [...cells.keys()].filter(id => store.tiles[id]).sort();
for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(async id => {
  const v = store.tiles[id][0], [ti, tj] = id.slice(1).split('_N').map(Number), rails = JSON.parse(await get(id + '/rails.json', v)), old = new Map();
  for (const t of rails.tracks) {
    if (t.system !== 'tra_sched') continue;
    const p = []; for (let k = 0; k + 3 < t.p.length; k += 4) p.push([t.p[k] + ti * T, t.p[k + 1] + tj * T, t.p[k + 2]]);
    const way = String(t.way), one = { way, t, p };
    for (const m of [old, oldOf]) { if (!m.has(way)) m.set(way, []); m.get(way).push(one); }
  }
  tiles.set(id, { id, v, e0: ti * T, n0: tj * T, rails, old, drop: [], put: [] });
}));

function hit([x, y], p) { // 點到折線：最近距離、那裡的高度與位置
  let d = Infinity, z = NaN, at = null;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay, az] = p[i - 1], dx = p[i][0] - ax, dy = p[i][1] - ay, L = dx * dx + dy * dy, f = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, e = Math.hypot(ax + f * dx - x, ay + f * dy - y);
    if (e < d) { d = e; z = az + f * (p[i][2] - az); at = [ax + f * dx, ay + f * dy]; }
  }
  return { d, z, at };
}
function farthest(a, lists) { // a 每 5 公尺取一點，到另一批折線最遠差多少
  let m = 0;
  for (let i = 1; i < a.length; i++) {
    const dx = a[i][0] - a[i - 1][0], dy = a[i][1] - a[i - 1][1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 5));
    for (let k = i > 1 ? 1 : 0; k <= n; k++) { const q = [a[i - 1][0] + dx * k / n, a[i - 1][1] + dy * k / n]; m = Math.max(m, Math.min(...lists.map(p => hit(q, p).d))); }
  }
  return m;
}
function clip(q, x0, y0) { // 裁進一格；端點落在格邊，另記前後一點給接頭的方向用
  const out = []; let cur = null;
  for (let i = 1; i < q.length; i++) {
    const a = q[i - 1], b = q[i], d = b.map((v, k) => v - a[k]); let t0 = 0, t1 = 1, ok = true;
    for (const [g, room] of [[-d[0], a[0] - x0], [d[0], x0 + T - a[0]], [-d[1], a[1] - y0], [d[1], y0 + T - a[1]]]) {
      if (!g) { if (room < 0) ok = false; } else if (g < 0) t0 = Math.max(t0, room / g); else t1 = Math.min(t1, room / g);
    }
    if (!ok || t0 >= t1) { cur = null; continue; }
    const at = t => a.map((v, k) => v + d[k] * t);
    if (!cur || t0 > 0) out.push(cur = { pre: t0 > 0 ? a : q[i - 2] || null, pts: [at(t0)], post: null });
    cur.pts.push(at(t1)); cur.post = t1 < 1 ? b : q[i + 1] || null;
    if (t1 < 1) cur = null;
  }
  return out.filter(c => c.pts.at(-1)[2] - c.pts[0][2] > .05);
}

// ---- 逐格比對；一條股道只要有一格差太多就整條換
const redraw = new Set();
for (const t of tiles.values()) for (const w of cells.get(t.id)) {
  const a = t.old.get(w), b = clip(ways.get(w).q, t.e0, t.n0); if (!b.length) continue;
  const far = a ? Math.max(...a.map(o => farthest(o.p, b.map(c => c.pts))), ...b.map(c => farthest(c.pts, a.map(o => o.p)))) : Infinity;
  if (far > (a?.[0].t.kind === 2 ? SNAP : TOL)) redraw.add(w);
}
for (const t of tiles.values()) {
  for (const w of t.old.keys()) if (redraw.has(w) || !ways.has(w)) t.drop.push(w);
  for (const w of cells.get(t.id)) if (redraw.has(w)) t.put.push(w);
}

// ---- 高度與結構（0 地面、1 橋、2 隧道）
const grids = new Map(), done = new Map();
async function groundAt(x, y) {
  const t = tiles.get(cellOf(x, y)); if (!t) return -Infinity;
  if (!grids.has(t.id)) grids.set(t.id, buildGrid(decodeTerrain(await get(t.id + '/terrain.bin', t.v))));
  return gridAt(grids.get(t.id), x - t.e0, y - t.n0);
}
function beside(p, skip) { // 旁邊的股道，近的在前：換過的用新線，其餘用圖磚的
  const best = new Map(), see = (way, line, kind) => { const h = hit(p, line); if (h.d < 45 && !(best.get(way)?.d <= h.d)) best.set(way, { ...h, kind }); };
  for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) for (const [way, list] of tiles.get(cellOf(p[0] + a, p[1] + b))?.old || []) if (way !== skip && ways.has(way) && !done.has(way)) for (const o of list) see(way, o.p, o.t.kind);
  for (const w of done.values()) if (w.id !== skip && p[0] > w.box[0] && p[1] > w.box[1] && p[0] < w.box[2] && p[1] < w.box[3]) for (const r of w.runs) see(w.id, r.p, r.kind);
  return [...best.values()].sort((a, b) => a.d - b.d);
}
function meetEnd(w, node) { // 端點要移多少，才接得上旁邊畫出來的那一條；旁邊那條也換了就不用移
  const p = node ? w.q.at(-1) : w.q[0], near = [];
  for (const id of joints.get(w.ends[node])) {
    if (id === w.id || redraw.has(id) && !done.has(id)) continue;
    for (const line of done.get(id)?.runs.map(r => r.p) || oldOf.get(id)?.map(o => o.p) || []) { const h = hit(p, line); if (h.d < 5) near.push({ ...h, kept: !done.has(id) }); }
  }
  const h = near.sort((a, b) => b.kept - a.kept || a.d - b.d)[0];
  return h ? [h.at[0] - p[0], h.at[1] - p[1]] : [0, 0];
}
async function settle(w) {
  const total = w.q.at(-1)[2], reach = Math.min(JOIN, total), [d0, d1] = [meetEnd(w, 0), meetEnd(w, 1)];
  w.q = w.q.map(([x, y, s]) => { const a = Math.max(0, 1 - s / reach), b = Math.max(0, 1 - (total - s) / reach); return [x + d0[0] * a + d1[0] * b, y + d0[1] * a + d1[1] * b, s]; });
  const own = oldOf.get(w.id), near = p => own.map(o => ({ ...hit(p, o.p), kind: o.t.kind })).sort((a, b) => a.d - b.d)[0], len = w.q.at(-1)[2], end = own ? null : [w.q[0], w.q.at(-1)].map(p => beside(p, w.id)[0].z);
  const at = w.q.map(p => {
    if (own) return near(p);
    const line = end[0] + (end[1] - end[0]) * p[2] / len, two = beside(p, w.id).filter(h => Math.abs(h.z - line) < 2).slice(0, 2); // 立體交叉的另一層不算
    if (!two.length) return { z: line, kind: 0, d: Infinity };
    const k = two.map(h => 1 / (h.d + .2) ** 2), sum = k.reduce((a, b) => a + b);
    return { z: two.reduce((a, h, i) => a + h.z * k[i] / sum, 0), kind: two[0].kind, d: Infinity };
  });
  const kind = at.map(a => w.tags.tunnel ? 2 : a.kind === 2 ? 0 : a.kind), need = [];
  for (const [i, p] of w.q.entries()) { // 沒有移動的地方照圖磚
    if (kind[i] || at[i].d < .3) { need.push(0); continue; }
    const a = w.q[Math.max(0, i - 1)], b = w.q[Math.min(w.q.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = [];
    for (const u of [-1.7, 0, 1.7]) g.push(await groundAt(p[0] - (b[1] - a[1]) / L * u, p[1] + (b[0] - a[0]) / L * u));
    need.push(Math.max(0, Math.max(...g) + COVER - at[i].z));
  }
  w.up = Math.max(...need);
  w.z = at.map((a, i) => a.z + Math.max(0, ...need.map((n, j) => n - RISE * Math.abs(w.q[i][2] - w.q[j][2]))));
  w.runs = []; // 結構相同的連成一段；換結構的那一小段算橋
  for (let i = 1; i < w.q.length; i++) {
    const k = Math.max(kind[i - 1], kind[i]), P = j => [w.q[j][0], w.q[j][1], w.z[j], w.q[j][2]];
    if (w.runs.at(-1)?.kind !== k) w.runs.push({ kind: k, p: [P(i - 1)] });
    w.runs.at(-1).p.push(P(i));
  }
  const xs = w.q.map(p => p[0]), ys = w.q.map(p => p[1]);
  w.box = [Math.min(...xs) - 45, Math.min(...ys) - 45, Math.max(...xs) + 45, Math.max(...ys) + 45];
  done.set(w.id, w);
}
const order = w => oldOf.has(w) ? 0 : ways.get(w).tags.service === 'crossover' ? 2 : 1; // 先改線的、再整股新的、最後渡線
for (const w of [...redraw].sort((a, b) => order(a) - order(b) || (a < b ? -1 : 1))) await settle(ways.get(w));

// ---- 平交道：遮斷機照新股道重排（一列＝[中心 x, y, 路的方向 x, y, 路寬, 中心到遮斷機, 種類, 每一股離中心多遠…]）
const meet = (x, y, ux, uy, p) => { // 路的直線跟股道交在離中心多遠
  const out = [];
  for (let i = 1; i < p.length; i++) {
    const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], den = ux * dy - uy * dx; if (Math.abs(den) < 1e-9) continue;
    const ex = p[i - 1][0] - x, ey = p[i - 1][1] - y, t = (ex * dy - ey * dx) / den, f = (ex * uy - ey * ux) / den;
    if (f >= 0 && f <= 1) out.push(t);
  }
  return out;
};
function crossings(t) {
  const out = [];
  for (const c of t.rails.levelCrossings || []) {
    const [cx, cy, ux, uy, wide, half, type, ...at] = c, x = cx + t.e0, y = cy + t.n0, over = new Set();
    for (const [way, list] of t.old) for (const o of list) if (meet(x, y, ux, uy, o.p).some(d => at.some(v => Math.abs(v - d) < .8))) over.add(way);
    if (![...over].some(w => t.drop.includes(w))) continue;
    const now = [];
    for (const w of new Set([...over, ...t.put])) {
      const lines = t.put.includes(w) ? ways.get(w).runs.filter(r => !r.kind).map(r => r.p) : t.drop.includes(w) ? [] : t.old.get(w).map(o => o.p);
      for (const p of lines) for (const d of meet(x, y, ux, uy, p)) if (Math.abs(d) < half + (over.has(w) ? 22 : 3)) now.push(d);
    }
    now.sort((a, b) => a - b);
    if (!now.length || now.length === at.length && now.every((d, k) => Math.abs(d - at.toSorted((a, b) => a - b)[k]) < .3)) continue;
    const mid = (now[0] + now.at(-1)) / 2;
    out.push([cx, cy, [r2(cx + ux * mid), r2(cy + uy * mid), ux, uy, wide, r2(now.at(-1) - mid + 3.5), type, ...now.map(d => r2(d - mid))]]);
  }
  return out;
}

// ---- 寫出
function thin(q) { // q＝[x, y, 里程, 高]
  if (!THIN || q.length < 3) return q;
  const keep = new Set([0, q.length - 1]), todo = [[0, q.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, ay, , az] = q[a], dx = q[b][0] - ax, dy = q[b][1] - ay, L = dx * dx + dy * dy || 1; let far = THIN, at = -1;
    for (let i = a + 1; i < b; i++) { const f = ((q[i][0] - ax) * dx + (q[i][1] - ay) * dy) / L, d = Math.max(Math.hypot(ax + f * dx - q[i][0], ay + f * dy - q[i][1]), Math.abs(az + f * (q[b][3] - az) - q[i][3])); if (d > far) { far = d; at = i; } }
    if (at > 0) { keep.add(at); todo.push([a, at], [at, b]); }
  }
  return q.filter((_, i) => keep.has(i));
}
const patch = {}, rows = [];
let count = 0, metres = 0;
for (const t of tiles.values()) {
  if (!t.drop.length && !t.put.length) continue;
  const xy = p => p && [r2(p[0] - t.e0), r2(p[1] - t.n0)], add = [], piers = [];
  for (const w of t.put) {
    const way = ways.get(w), was = (t.old.get(w) || oldOf.get(w))?.[0].t, tag = way.tags;
    for (const run of way.runs) for (const c of clip(run.p.map(p => [p[0], p[1], p[3], p[2]]), t.e0, t.n0)) {
      const first = c.pts[0][2], last = c.pts.at(-1)[2], outside = (s, side) => { // 段落端點外面那一點，畫接頭的方向用：同一條的下一點，到底了就取唯一相接的那一條
        const p = side ? way.q.find(p => p[2] > s + .01) : way.q.findLast(p => p[2] < s - .01); if (p) return p;
        const next = [...joints.get(way.ends[side])].filter(id => id !== w); if (next.length !== 1) return null;
        const o = done.get(next[0])?.q || oldOf.get(next[0])?.map(o => o.p).sort((a, b) => hit(way.q.at(-side), a).d - hit(way.q.at(-side), b).d)[0]; if (!o) return null;
        const e = way.q.at(-side), far = q => Math.hypot(q[0] - e[0], q[1] - e[1]); return far(o[0]) < 2 ? o[1] : far(o.at(-1)) < 2 ? o.at(-2) : null;
      };
      add.push({ way: w, name: was?.name ?? tag.name ?? '', kind: run.kind, electrified: was ? was.electrified : !!tag.electrified && tag.electrified !== 'no', service: was ? was.service : tag.service || '',
        pre: xy(c.pre || outside(first, 0)), post: xy(c.post || outside(last, 1)), s: r2(first), p: thin(c.pts).flatMap(p => [...xy(p), r2(p[3])]) });
      count++; metres += last - first;
      if (!run.kind) for (const p of c.pts) rows.push([p[0], p[1], p[3], w]);
    }
    if (was?.kind === 1) for (const q of t.rails.piers || []) { // 橋墩跟著改線的橋走
      if (String(q.way) !== w) continue;
      const x = q.p[0] + t.e0, y = q.p[1] + t.n0; let best = { d: Infinity };
      for (let i = 1; i < way.q.length; i++) { const [ax, ay] = way.q[i - 1], dx = way.q[i][0] - ax, dy = way.q[i][1] - ay, f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + f * dx - x, ay + f * dy - y); if (d < best.d) best = { d, p: [ax + f * dx, ay + f * dy], a: Math.atan2(dy, dx) }; }
      piers.push({ ...q, p: [...xy(best.p), q.p[2]], angle: +best.a.toFixed(4) });
    }
  }
  const lx = crossings(t);
  patch[t.id] = { key: railsKey(t.rails), drop: t.drop, add, ...(piers.length ? { piers } : {}), ...(lx.length ? { lx } : {}) };
}

// ---- 月台伸到隔壁格的車站：附上隔壁格的股道（near：old＝圖磚原本的、now＝換上的，一條＝[股道, x, y, x, y…]），月台那一段才知道要跟誰走
const AROUND = 60; // 月台外面多少公尺內的股道要看，跟 rail-patch.mjs 的範圍一樣
let reaching = 0;
await Promise.all([...tiles.values()].map(async t => { t.stations = JSON.parse(await get(t.id + '/stations.json', t.v)); }));
for (const t of tiles.values()) {
  const boxes = t.stations.filter(s => s.id.startsWith('tra-')).map(s => s.footprint.filter(f => /^(platform|bridge)/.test(f.component)).flatMap(f => f.ring)).filter(r => r.length)
    .map(r => [Math.min(...r.map(p => p[0])), Math.min(...r.map(p => p[1])), Math.max(...r.map(p => p[0])), Math.max(...r.map(p => p[1]))]).filter(b => b[0] < 0 || b[1] < 0 || b[2] > T || b[3] > T);
  if (!boxes.length) continue;
  const near = { old: [], now: [] }, put = (list, dx, dy, to) => {
    for (const { kind, system, way, p } of list) for (let i = 4, run = null; kind !== 2 && i < p.length; i += 4) {
      const [ax, ay, bx, by] = [p[i - 4] + dx, p[i - 3] + dy, p[i] + dx, p[i + 1] + dy];
      if (!boxes.some(b => Math.max(ax, bx) > b[0] - AROUND && Math.min(ax, bx) < b[2] + AROUND && Math.max(ay, by) > b[1] - AROUND && Math.min(ay, by) < b[3] + AROUND)) { run = null; continue; }
      if (!run) to.push(run = [system === 'tra_sched' ? String(way) : '', r2(ax), r2(ay)]);
      run.push(r2(bx), r2(by));
    }
  };
  for (const a of [-T, 0, T]) for (const b of [-T, 0, T]) {
    const o = (a || b) && tiles.get(cellOf(t.e0 + a + 1, t.n0 + b + 1)); if (!o) continue;
    const { tracks } = o.rails; put(tracks, a, b, near.old);
    put(applyRailPatch(patch[o.id], { ...o.rails }).tracks.filter(k => !tracks.includes(k)), a, b, near.now);
  }
  if (!near.now.length && !patch[t.id]) continue;
  (patch[t.id] ??= { key: railsKey(t.rails), drop: [], add: [] }).near = near; reaching++;
}
for (const line of await addMetroTracks(patch, get)) console.log('捷運 ' + line);
writeFileSync(OUT, JSON.stringify({ network: networkDigest(), metro: metroDigest(), tiles: patch }) + '\n');

// ---- 檢查：格邊接不接得起來、還有沒有被土蓋住的、壓到的房子有沒有都寫進 landmark-fix.mjs 的 ON_TRACK
let step = 0, buried = 0; const hits = [], hidden = readFileSync(path.join(ROOT, 'landscape-web', 'landmark-fix.mjs'), 'utf8');
for (const [id, p] of Object.entries(patch)) for (const k of p.add) for (const e of k.system ? [] : [0, k.p.length - 3]) {
  const t = tiles.get(id), x = k.p[e], y = k.p[e + 1], di = x < .02 ? -1 : x > T - .02 ? 1 : 0, dj = y < .02 ? -1 : y > T - .02 ? 1 : 0; if (!di && !dj) continue;
  const o = tiles.get(cellOf(x + t.e0 + di, y + t.n0 + dj)); if (!o || o.put.includes(k.way)) continue;
  const h = (o.old.get(k.way) || []).map(q => hit([x + t.e0, y + t.n0], q.p)).sort((a, b) => a.d - b.d)[0]; if (h) step = Math.max(step, h.d, Math.abs(h.z - k.p[e + 2]));
}
for (const [x, y, z] of rows) if (await groundAt(x, y) > z - .17) buried++;
for (const [id, p] of Object.entries(patch)) {
  const lines = p.add.filter(k => !k.kind).map(k => { const q = []; for (let i = 0; i < k.p.length; i += 3) q.push([k.p[i], k.p[i + 1], 0]); return q; }); if (!lines.length) continue;
  for (const b of JSON.parse(await get(id + '/buildings.json', store.tiles[id][0]))) {
    const ring = b.rings?.[0]; if (!ring) continue;
    const inside = ([x, y]) => ring.reduce((c, [xa, ya], i) => { const [xb, yb] = ring.at(i - 1); return (ya > y) !== (yb > y) && x < (xb - xa) * (y - ya) / (yb - ya) + xa ? !c : c; }, false);
    if (lines.some(q => q.some(inside) || ring.some(c => hit(c, q).d < 1.8))) hits.push([b.id, `${id} ${b.type}`]);
  }
}
console.log(`比了 ${tiles.size} 格，${Object.keys(patch).length} 格要換：換上 ${count} 段共 ${(metres / 1000).toFixed(1)} 公里，拿掉 ${Object.values(patch).reduce((n, p) => n + p.drop.filter(w => !p.add.some(k => k.way === w)).length, 0)} 段，平交道 ${Object.values(patch).reduce((n, p) => n + (p.lx?.length || 0), 0)} 處`);
console.log(`月台伸到隔壁格、附上隔壁股道的 ${reaching} 格`);
console.log(`被地面蓋到而抬高的：${[...redraw].map(w => ways.get(w)).filter(w => w.up > .05).map(w => `${w.id}(${r2(w.up)})`).join('、') || '無'}；仍被蓋住 ${buried} 點；格邊最大落差 ${r2(step)} 公尺`);
const missing = hits.filter(([id]) => !hidden.includes(id));
console.log(`壓到的房子 ${hits.length} 棟${missing.length ? '，還沒寫進 landmark-fix.mjs 的：' + missing.map(h => h.join(' ')).join('；') : '，都已經不畫'}`);
if (step > .1 || buried || missing.length) process.exitCode = 1;
