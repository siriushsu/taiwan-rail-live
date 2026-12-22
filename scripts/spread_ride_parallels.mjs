#!/usr/bin/env node
// 列車視角（車窗 3D）的鄰股推開：車窗線形來自 OSM，雙線有些地方兩股中心只相隔一兩公尺，兩列車會疊在一起。
// 不在道岔附近的兩股推開到 GAP，離本線遠的那一股往外移，前後慢慢收回原位；本線與每一點的里程、高度都不動。
// 直接改寫 ride/tra/runtime/modules/curves/data/js/<線路>.js 的 parallel（點數可以變多，主程式只核對來源點數）。
// 已經夠開的不會再動，重跑不會越推越遠。改完要重跑 build_ride_map_yards.mjs（補畫側線會跟著讓開）。
//
//   node scripts/spread_ride_parallels.mjs                    推開全部
//   node scripts/spread_ride_parallels.mjs --list             只列出太近的地方，不寫檔（有的話離開碼 1）
//   node scripts/spread_ride_parallels.mjs --lines tra-west-south-a,…  只處理部分線路
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCab, section, find, smooth} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const GAP = 3.4;      // 兩股中心至少相隔這麼遠
const FORK = 70;      // 道岔：離分岔點這麼遠才要到 GAP
const NEAR = 3;       // 小於這個距離、連續 30 m 以上才列為太近
const SLOPE = .02;    // 位移每公尺最多變這麼多
// 差 TOUCH 以內就是接在一起，折線端點放寬到 LOOSE。兩股都一路通過、只在中途擠到半公尺的不算道岔：
// 臺北站西側東正線的缺口當初用一小段線補接，接點落在西正線上，真實的兩條正線並不相碰。
// 這種地方只推開會留下一個折角，前後 BRIDGE 公尺改用平順的曲線帶過去。
const TOUCH = .6, LOOSE = 1.5, BRIDGE = 100;
const LEVEL = 4.5;    // 高度差在這以內的鄰股，主程式畫成跟本線一樣高
const STEP = 2;
const at = (u, s) => { const a = Math.min(u.length - 2, find(u, s, 3)), p = u[a], q = u[a + 1], f = q[3] > p[3] ? Math.max(0, Math.min(1, (s - p[3]) / (q[3] - p[3]))) : 0; return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f, s, p[4]]; };

const along = far => { for (let c = 1; c < far.length; c++) far[c] = Math.min(far[c], far[c - 1] + STEP); for (let c = far.length - 2; c >= 0; c--) far[c] = Math.min(far[c], far[c + 1] + STEP); return far; };

// 中途擠到本線上、前後都離本線 4 m 以上的地方改成平順的曲線；直接改 x，回傳每一格改了多少
function bridge(x) {
  const w = BRIDGE / STEP, base = new Float64Array(x.length); let c = -1;
  for (let i = w + 10; i < x.length - w - 10; i++) if (Math.abs(x[i]) < 1 && (c < 0 || Math.abs(x[i]) < Math.abs(x[c]))) c = i;
  if (c < 0 || Math.abs(x[c]) < .4 || Math.min(x[c - w] * Math.sign(x[c]), x[c + w] * Math.sign(x[c])) < 4) return base;
  const p = x[c - w], q = x[c + w], u = (x[c - w] - x[c - w - 10]) / 10 * 2 * w, v = (x[c + w + 10] - x[c + w]) / 10 * 2 * w;
  for (let i = c - w; i <= c + w; i++) { const t = (i - c + w) / (2 * w), y = p + (q - p) * t * t * (3 - 2 * t) + u * t * (1 - t) ** 2 - v * t * t * (1 - t); base[i] = y - x[i]; x[i] = y; }
  return base;
}
// 一條線路所有鄰股在各格的橫距 x、需要的位移 d，與每一對靠近的股道
export function solve(L) {
  const n = Math.floor(L.length / STEP) + 1, axis = Array.from({length: n}, (_, i) => section(L, i * STEP));
  const rows = L.parallel.map((u, k) => {
    const type = L.types[u[0][4]]; if (u.length < 2 || type.gauge != null && type.gauge !== 1067) return null;
    const a = Math.max(0, Math.round(u[0][3] / STEP)), b = Math.min(n - 1, Math.round(u.at(-1)[3] / STEP)); if (b < a) return null;
    const m = b - a + 1, x = new Float64Array(m), h = new Float64Array(m); for (let i = a; i <= b; i++) { const c = axis[i], p = at(u, i * STEP); x[i - a] = (p[0] - c.E) * c.cs + (p[1] - c.N) * c.sn; h[i - a] = p[2] - c.h; }
    return {k, u, a, b, x, h, d: new Float64Array(m), cap: new Float64Array(m).fill(Infinity), base: bridge(x)};
  }).filter(Boolean);
  const own = {k: -1, a: 0, b: n - 1, x: new Float64Array(n), h: new Float64Array(n), d: new Float64Array(n)}, all = [own, ...rows], pairs = [], links = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const p = all[i], q = all[j], a = Math.max(p.a, q.a), b = Math.min(p.b, q.b); if (b < a) continue; const gap = c => q.x[c - q.a] - p.x[c - p.a]; let close = false;
    for (let c = a; c <= b && !close; c++) close = Math.abs(gap(c)) < 2 * GAP && Math.abs(p.h[c - p.a] - q.h[c - q.a]) < LEVEL; if (!close) continue;
    const far = new Float64Array(b - a + 1).fill(Infinity); for (let c = a; c <= b; c++) if (Math.abs(gap(c)) < (Math.min(c - a, b - c) * STEP < 40 ? TOUCH : .4) || c > a && gap(c) * gap(c - 1) < 0) far[c - a] = 0;
    pairs.push({p, q, a, b, far: along(far)});
  }
  // 離分岔、匯合的地方越近，間距可以越小。同一條股道常拆成好幾段折線，離岔口多遠要接著算過去
  const of = new Map(); for (const v of pairs) for (const [r, o] of [[v.p, v.q], [v.q, v.p]]) { if (!of.has(r)) of.set(r, new Map()); of.get(r).set(o, v); }
  // 折線的端點接著誰：首尾相接或岔出去的兩股，接點要一起移動。曲線平滑會讓接點錯開一點，都不夠近時取最近的那一股
  for (const v of rows) for (const c of new Set([v.a, v.b])) {
    const near = [...of.get(v) || []].filter(([w]) => c >= w.a && c <= w.b).map(([w, V]) => ({w, V, e: Math.abs(v.x[c - v.a] - w.x[c - w.a])})).filter(o => o.e < LOOSE).sort((p, q) => p.e - q.e);
    for (const {w, V, e} of near) if (e < TOUCH || e === near[0].e) { V.far[c - V.a] = 0; along(V.far); if (w !== own) links.push([v, w, c]); }
  }
  for (let round = 0, more = true; more && round < 12; round++) { more = false; for (const [v, w, c] of links) for (const [o, V] of of.get(v)) { const W = of.get(w).get(o); if (!W || c < V.a || c > V.b || c < W.a || c > W.b) continue; const m = Math.min(V.far[c - V.a], W.far[c - W.a]); for (const Q of [V, W]) if (Q.far[c - Q.a] > m) { Q.far[c - Q.a] = m; along(Q.far); more = true; } } }
  for (const v of pairs) { v.need = v.far.map(d => GAP * smooth(d / FORK)); if (v.p === own) for (let c = v.a; c <= v.b; c++) v.q.cap[c - v.q.a] = Math.min(v.q.cap[c - v.q.a], 1.2 * GAP * smooth(v.far[c - v.a] / FORK)); }
  return {rows, own, pairs, links, axis, n};
}
// 太近的路段：兩股、起訖里程、最近多少
export function close({pairs}, now = r => r.x) {
  const out = [];
  for (const {p, q, a, b, need} of pairs) { const u = now(p), v = now(q); let run = null; for (let c = a; c <= b + 1; c++) { const g = c <= b ? Math.abs(v[c - q.a] - u[c - p.a]) : 99; if (c <= b && g < Math.min(NEAR, need[c - a] - .05) && Math.abs(p.h[c - p.a] - q.h[c - q.a]) < LEVEL) { run ??= {p: p.k, q: q.k, from: c * STEP, gap: 99}; run.to = c * STEP; run.gap = Math.min(run.gap, g); } else { if (run && run.to - run.from >= 30) out.push(run); run = null; } } }
  return out;
}
export function relax({rows, own, pairs, links}) {
  for (let round = 0; round < 40; round++) {
    let worst = 0; const push = (r, i, e) => { r.d[i] += e; worst = Math.max(worst, Math.abs(e)); };
    for (const {p, q, a, b, need} of pairs) for (let c = a; c <= b; c++) {
      const i = c - p.a, j = c - q.a; if (Math.abs(p.h[i] - q.h[j]) >= LEVEL) continue; const side = Math.sign(q.x[j] - p.x[i]) || 1, e = need[c - a] - (q.x[j] + q.d[j] - p.x[i] - p.d[i]) * side; if (e <= (p.d[i] || q.d[j] ? .001 : .1)) continue;
      if (p === own || Math.abs(q.x[j]) >= Math.abs(p.x[i])) push(q, j, e * side); else push(p, i, -e * side);
    }
    for (const [v, w, c] of links) { const i = c - v.a, j = c - w.a, m = Math.abs(v.d[i]) > Math.abs(w.d[j]) ? v.d[i] : w.d[j]; if (Math.abs(v.d[i] - m) > .001) push(v, i, m - v.d[i]); if (Math.abs(w.d[j] - m) > .001) push(w, j, m - w.d[j]); }
    for (const {d, cap} of rows) for (const sign of [1, -1]) {
      let v = 0; for (let i = 0; i < d.length; i++) { v = Math.max(v - SLOPE * STEP, d[i] * sign, 0); if (v > 0 && v > d[i] * sign) d[i] = v * sign; } v = 0; for (let i = d.length - 1; i >= 0; i--) { v = Math.max(v - SLOPE * STEP, d[i] * sign, 0); if (v > 0 && v > d[i] * sign) d[i] = v * sign; }
      for (let i = 0; i < d.length; i++) if (d[i] * sign > cap[i]) d[i] = cap[i] * sign;
    }
    if (worst < .005) return round;
  }
  return 40;
}
const round = (v, k) => Math.round(v * k) / k;
// 位移套回折線：原有的點都留著，有位移的地方每 10 m 補一點
export function rewrite(r, axis) {
  const {u, a, b} = r, d = r.d.map((v, i) => v + r.base[i]); if (d.every(v => Math.abs(v) < .02)) return u; const shift = s => { const f = Math.max(0, Math.min(d.length - 1, s / STEP - a)), i = Math.min(d.length - 2, Math.floor(f)); return d.length < 2 ? d[0] : d[i] + (d[i + 1] - d[i]) * (f - i); };
  const S = new Set(u.map(p => p[3])); for (let c = a; c <= b; c++) if (c % 5 === 0 && Math.abs(d[c - a]) > .005 && c * STEP > u[0][3] + 1 && c * STEP < u.at(-1)[3] - 1) S.add(c * STEP);
  return [...S].sort((p, q) => p - q).map(s => { const o = u.find(p => p[3] === s) || at(u, s), c = axis[Math.max(0, Math.min(axis.length - 1, Math.round(s / STEP)))], m = shift(s); return Math.abs(m) < .005 ? o : [round(o[0] + c.cs * m, 1000), round(o[1] + c.sn * m, 1000), round(o[2], 1000), s, o[4]]; });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), i = args.indexOf('--lines'), list = args.includes('--list'), cab = loadCab(ROOT); let left = 0;
  for (const id of i < 0 ? cab.ids : args[i + 1].split(',')) {
    const L = cab.line(id), M = solve(L), before = close(M), where = v => `${L.stations.findLast(q => q.s <= v.from)?.name} ${v.from}~${v.to} 最近 ${v.gap.toFixed(2)}`;
    if (list) { for (const v of before) console.log(id, v.p < 0 ? '本線' : '股' + v.p, '股' + v.q, where(v)); left += before.length; continue; }
    const rounds = relax(M), after = close(M, r => r.x.map((x, i) => x + r.d[i])), moved = M.rows.filter(r => r.d.some((v, i) => Math.abs(v + r.base[i]) >= .02)); left += after.length;
    if (moved.length) {
      const file = `${ROOT}/ride/tra/runtime/modules/curves/data/js/${id}.js`, text = fs.readFileSync(file, 'utf8'), from = text.indexOf(']={') + 2, to = text.lastIndexOf('}') + 1, data = JSON.parse(text.slice(from, to));
      for (const r of moved) data.parallel[r.k] = rewrite(r, M.axis); fs.writeFileSync(file, text.slice(0, from) + JSON.stringify(data) + text.slice(to));
    }
    console.log(id, `太近 ${before.length} 段 → ${after.length}；移動 ${moved.length} 股、最多 ${Math.max(0, ...moved.map(r => Math.max(...r.d.map((v, i) => Math.abs(v + r.base[i]))))).toFixed(2)} m（${rounds} 輪）${M.rows.some(r => r.base.some(Boolean)) ? `；中途貼到本線改成平順曲線 ${M.rows.filter(r => r.base.some(Boolean)).map(r => '股' + r.k).join('、')}` : ''}`); for (const v of after) console.log('   還是太近', v.p, v.q, where(v));
  }
  if (left) process.exitCode = 1;
}
