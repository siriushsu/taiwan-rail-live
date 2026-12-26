// 整日匯出（scripts/dump_tra_day_positions.mjs）的讀法，以及把它重組成地圖送給車窗的行車資料。
// 離線驗收用：同一份資料、同一套車窗模組，不開瀏覽器就能重演整天每一班車看到什麼。
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {tm2} from '../../ride/tra/runtime/trip/track.mjs';

// day.trains[]：{no 車次, from, count, stops, len 編組長}；at(t, k) 第 k 筆、sec(t, 秒) 那一秒的位置，沒有回 null。
// clock(t, p) 是送給車窗的班表秒：始發前匯出檔停在發車秒，實際送的是照樣倒數（ride/feed.js 的 clock）。
// 每筆 {sec 地圖時刻, raw 班表秒（已扣誤點）, chain 整列車中心在路線上的里程, route 路線編號, stop 第幾站, dwell 停站中}
export function readDay(dir, date) {
  const J = JSON.parse(fs.readFileSync(path.join(dir, date + '.json'))), b = fs.readFileSync(path.join(dir, date + '.bin')), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  J.at = (t, k) => { const o = (t.from + k) * 16, f = v.getUint16(o + 14, true); return {sec: v.getUint32(o, true), chain: v.getFloat32(o + 4, true), raw: v.getFloat32(o + 8, true), route: v.getUint16(o + 12, true), stop: f >> 2, dwell: !!(f & 1)}; };
  J.sec = (t, sec) => {
    if (!t.count) return null; const k = sec - J.at(t, 0).sec; if (k >= 0 && k < t.count) { const p = J.at(t, k); if (p.sec === sec) return p; }
    let a = 0, b = t.count - 1; while (a <= b) { const m = a + b >> 1, p = J.at(t, m); if (p.sec === sec) return p; if (p.sec < sec) a = m + 1; else b = m - 1; } return null;
  };
  J.clock = (t, p) => {
    if (p.stop || !p.dwell) return p.raw;
    if (!t.waits) { t.waits = []; for (let k = 0, from = null; k < t.count; k++) { const q = J.at(t, k); if (!q.stop && q.dwell) { from ??= q.sec; continue; } if (from != null) t.waits.push([from, q.sec, q.sec - q.raw]); from = null; } }
    const w = t.waits.find(([a, b]) => p.sec >= a && p.sec < b); return w ? Math.min(p.raw, Math.max(t.stops[0][1] - 180, p.sec - w[2])) : p.raw;
  };
  return J;
}
// 班次在車窗走哪些站間，規則直接執行 ride/entry.js 的 S21Trips.make
export function tripMaker(root) {
  const src = fs.readFileSync(root + '/ride/entry.js', 'utf8'), end = src.indexOf('window.S21Trips=Object.freeze'), win = {URLSearchParams, location: {search: ''}, state: {}, console};
  win.window = win; vm.createContext(win); vm.runInContext(src.slice(0, src.indexOf('})();', end) + 5), win);
  return t => { const plan = win.S21Trips.make({sys: 'tra_sched', train: t.no, stops: t.stops.map(([name, arrSec, depSec, stop, planned]) => ({name, arrSec, depSec, stop: !!stop, ...(planned ? {_plannedDwell: true} : {})}))}), legs = []; if (plan) for (const p of plan.parts) for (let leg = p.first; leg <= p.last; leg++) legs.push({line: p.line, leg}); return {plan, legs}; };
}
// 地圖路網，與畫面同一套 route-runtime
export async function loadMap(root) {
  const load = f => import(root + '/rail-3d/physical/' + f), {createRouteRuntime} = await load('route-runtime.js'), {withDirectionalTracks} = await load('directional-tracks.js'), {withVerifiedSidings} = await load('verified-sidings.js');
  const geometry = createRouteRuntime(withVerifiedSidings(withDirectionalTracks(JSON.parse(fs.readFileSync(root + '/rail-3d/physical/network.json', 'utf8')))), null), cache = new Map();
  return {geometry, route(id) {
    let r = cache.get(id); if (r) return r; const [kind, ids, before, after] = id.split(':'); if (kind !== 'physical') throw Error('不明路線 ' + id);
    cache.set(id, r = geometry.route(ids.split(',').map(Number), 'tra_sched', null, {prefixM: +before, suffixM: +after})); return r;
  }};
}

// 每班車每次改派股道是一份行車資料 {no, len, track:{xy, m}, t, c}，格式同 ride/tra/runtime/trip/feed.mjs 檔首。at(t, 秒) 回傳那一刻有效的那份。
const BEFORE = 420, FORE = 1080;
export function dayRuns(J, M) {
  const info = new Map(), of = id => { let v = info.get(id); if (!v) { const r = M.route(J.routes[id]); info.set(id, v = {ids: J.routes[id].split(':')[1].split(',').map(Number), off: Array.from(r.offsets)}); } return v; };
  const cell = (id, c) => { const {ids, off} = of(id); let j = 0; while (j + 1 < ids.length && off[j + 1] <= c) j++; return j; };
  // 這一筆是從第幾站出發的那一格，減掉站序；同一班車每條路線都一樣。停站時車子正好在兩格交界
  const base = p => { const {ids, off} = of(p.route); if (!p.dwell) return cell(p.route, p.chain) - p.stop; let j = 0; for (let i = 1; i <= ids.length; i++) if (Math.abs(off[i] - p.chain) < Math.abs(off[j] - p.chain)) j = i; return j - p.stop; };
  // 同一車次一天裡可能有兩趟（前一晚的尾巴＋當天）：兩筆相差超過 20 分鐘就分開
  const build = t => { const cut = [0]; for (let k = 1; k < t.count; k++) if (J.at(t, k).sec - J.at(t, k - 1).sec > 1200) cut.push(k); return cut.flatMap((a, i) => part(t, a, cut[i + 1] ?? t.count)); };
  function part(t, k0, n) {
    // 路線一段一段往前接；同一格換了路徑＝改派，開新的一份
    const seq = [], slots = [], vers = []; let last = -1;
    for (let k = k0; k < n; k++) { const p = J.at(t, k); if (p.route !== last) { seq.push({k, sec: p.sec, id: p.route}); last = p.route; } }
    seq.forEach((e, i) => {
      // 跟前一段有相同路徑就照它對齊；整段都換掉時照站序對齊（誤點同時改變的話，車子可能已經跳到下一站）
      const {ids} = of(e.id), prev = seq[i - 1]; e.i0 = 0;
      if (prev) {
        const old = of(prev.id).ids; let hit = null; for (let j = 0; j < ids.length && hit == null; j++) { const d = old.indexOf(ids[j]); if (d >= 0) hit = d - j; }
        // 誤點一次跳很多分鐘，會退回更早走過的路徑
        for (let j = 0; j < ids.length && hit == null; j++) { const d = slots.lastIndexOf(ids[j]); if (d >= 0) hit = d - j - prev.i0; }
        e.i0 = prev.i0 + (hit ?? base(J.at(t, e.k - 1)) - base(J.at(t, e.k)));
        if (e.i0 < 0) { const m = -e.i0; for (const x of seq.slice(0, i + 1)) x.i0 += m; slots.unshift(...Array(m)); for (const v of vers) v.slots.unshift(...Array(m)); }
      }
      if (!prev || ids.some((v, j) => slots[e.i0 + j] !== undefined && slots[e.i0 + j] !== v)) vers.push({e: i, sec: e.sec, slots: null});
      ids.forEach((v, j) => { slots[e.i0 + j] = v; }); vers.at(-1).slots = slots.slice();
    });
    // 每一筆：班表秒 → 第幾格、格內多遠
    const rec = [], place = (p, s) => { const r = of(p.route), i0 = (seq[s].id === p.route ? seq[s] : seq[s - 1]).i0, j = cell(p.route, p.chain); return {slot: i0 + j, d: p.chain - r.off[j]}; };
    // 誤點值突然改變時，跳過的那段班表秒沒有取樣；到離站時刻照同一站停車的位置補上（網頁與 App 送的資料本來就有這些點）
    let rest = null; const stays = () => { if (rest) return rest; rest = new Map(); for (let k = k0, s = 0; k < n; k++) { while (s + 1 < seq.length && seq[s + 1].k <= k) s++; const p = J.at(t, k); if (p.dwell && !rest.has(p.stop)) rest.set(p.stop, place(p, s)); } return rest; };
    // 整站都沒取到樣：照前後兩站推算那一站是第幾格，站點就是那一格的起點
    const stay = i => { const m = stays(); if (m.has(i)) return m.get(i); const near = d => { for (let j = i + d; j >= 0 && j < t.stops.length; j += d) if (m.has(j)) return m.get(j).slot + (m.get(j).d > 50 ? 1 : 0) - j; }, a = near(-1), b = near(1); return a != null && (b == null || a === b) ? {slot: i + a, d: 0} : null; };
    let s = 0, top = -Infinity, mark = -Infinity, was = null; const again = [];
    for (let k = k0; k < n; k++) {
      while (s + 1 < seq.length && seq[s + 1].k <= k) s++;
      const p = J.at(t, k); if (p.raw <= top) { if (!p.dwell || p.raw < rec[0]?.raw - 1) again.push([p, s]); continue; } top = p.raw;
      const edge = was != null && was.dwell !== p.dwell; if (!edge && p.raw - mark < 5 && k < n - 1) { was = p; continue; }
      const push = p => {
        if (rec.length && p.raw <= rec.at(-1).raw) return;
        if (rec.length && p.raw - rec.at(-1).raw > 8) t.stops.forEach(([, arr, dep], i) => { if (arr === dep && i && i < t.stops.length - 1 || dep <= rec.at(-1).raw || arr >= p.raw) return; const x = stay(i); if (x) for (const raw of [arr, dep]) if (raw > rec.at(-1).raw && raw < p.raw) rec.push({raw, ...x}); });
        rec.push({raw: p.raw, ...place(p, s)});
      };
      if (edge && was.raw > mark) push(was); push(p); mark = p.raw; was = p;
    }
    // 車子進終點站就從地圖上收掉，最後一筆常停在到站前幾秒；到站那一刻照最後的位置補上（ride/feed.js 一定會送這一點）
    { const arr = t.stops.at(-1)[1], z = rec.at(-1); if (z && arr > z.raw && arr - z.raw < 8) { let p = J.at(t, k0); for (let k = k0; k < n; k++) { const q = J.at(t, k); if (q.raw > p.raw && q.raw <= arr) p = q; } rec.push({raw: arr, ...place(p, seq.findLastIndex(e => e.sec <= p.sec))}); } }
    // 誤點變大時會倒回去重走一段，先前跳過沒取到的班表秒從這裡補；零點就停在半路的車，還會退到第一筆以前
    for (const [p, s] of again) { if (p.raw < rec[0].raw - 1) { rec.unshift({raw: p.raw, ...place(p, s)}); continue; } let a = 0, b = rec.length; while (a < b) { const m = a + b >> 1; if (rec[m].raw <= p.raw) a = m + 1; else b = m; } if (a && a < rec.length && rec[a].raw - rec[a - 1].raw > 8 && p.raw - rec[a - 1].raw >= 4.9) rec.splice(a, 0, {raw: p.raw, ...place(p, s)}); }
    return vers.map((v, i) => { const end = vers[i + 1]?.sec ?? Infinity; let run = null; return {sec: v.sec, get run() { return run === null ? run = make(v, i, end) : run; }}; });
    function make(v, i, end) {
      // on：這段期間車頭實際壓到最後面的那一格。停站時車子跨在兩格上，只看車身中央會少算一格
      let lo = Infinity, hi = -Infinity, on = -Infinity; for (let k = seq[v.e].k, s = v.e; k < n; k++) { while (s + 1 < seq.length && seq[s + 1].k <= k) s++; const p = J.at(t, k); if (p.sec >= end) break; if (p.raw < lo) lo = p.raw; if (p.raw > hi) hi = p.raw; on = Math.max(on, seq[s].i0 + cell(p.route, p.chain + t.len / 2)); }
      // 至少取到這一段站間的離站時刻，與 ride/feed.js 相同
      const back = Math.max(-Infinity, ...t.stops.filter(s => s[1] <= lo - BEFORE).map(s => s[1])), use = rec.filter(r => r.raw >= back && r.raw <= hi + FORE); if (use.length < 2) return;
      // 這一份有效期間真的走到的格照這一份；之後的格照後來實際的派車，接不上就到此為止
      const a = Math.min(...use.map(r => r.slot)), b = Math.max(...use.map(r => r.slot)), here = Math.min(b, Math.max(a, on));
      const later = k => { for (let w = i + 1; w < vers.length; w++) if (vers[w].slots[k] !== undefined) { let z = w; while (z + 1 < vers.length && vers[z + 1].slots[k] !== undefined && vers[z + 1].slots[k] !== vers[z].slots[k]) z++; return vers[z].slots[k]; } return v.slots[k]; };
      let route = null, ids;
      // 這段期間真的走過的格絕不換掉：後面接不上就先試全照這一份、再縮短，最後才動車頭壓著的那一格
      const cuts = Array.from({length: b - here + 1}, (_, i) => b - i), tries = [...cuts.flatMap(c => [[c, here, true], [c, b, false]]), ...cuts.map(c => [c, here - 1, true])];
      for (const [cut, keep, mix] of tries) {
        ids = []; for (let k = a; k <= cut; k++) ids.push(k <= keep || !mix ? v.slots[k] ?? later(k) : later(k)); if (ids.includes(undefined)) continue;
        try { route = M.geometry.route(ids, 'tra_sched', null, {prefixM: 250, suffixM: 250}); break; } catch { route = null; }
      }
      if (!route) return;
      const T = [], C = []; let c = -Infinity; for (const r of use) { if (r.slot - a >= ids.length) break; T.push(r.raw); C.push(c = Math.max(c, route.offsets[r.slot - a] + r.d)); }
      return T.length < 2 ? undefined : {no: t.no, len: t.len, track: {xy: route.coordinates.flat(), m: Array.from(route.path.d)}, t: T, c: C};
    }
  }
  const at = (t, sec) => { const v = t.vers ||= build(t); let i = v.length - 1; while (i > 0 && v[i].sec > sec) i--; return v[i]?.run; };
  return {at, build};
}
// 路線上每 10 m 一點的平面座標，先用直線距離篩掉遠的車
export function spots(J, M) {
  const cache = new Map(); return (route, chain) => { let a = cache.get(route); if (!a) { const {path} = M.route(J.routes[route]), n = Math.ceil(path.length / 10); a = Array.from({length: n + 1}, (_, i) => tm2(...path.at(Math.min(path.length, i * 10)).coordinate)); cache.set(route, a); } return a[Math.max(0, Math.min(a.length - 1, Math.round(chain / 10)))]; };
}
