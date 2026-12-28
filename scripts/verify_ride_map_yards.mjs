#!/usr/bin/env node
// 列車視角補畫股道（ride/tra/yards-map.js）的離線驗收。直接執行 ride/tra/view.js 的合併與繪製範圍，
// 逐場景、每 2 m 比對，不開瀏覽器：
//   1. 走過的股道，附近 0.5 m 內有已畫股道的比例（補前／補後），里程 -450 到站間長 +240
//   2. 每條補畫折線的兩端：接上股道（差 0.1 m 內）、軌道盡頭、或場景邊界
//   3. 不在道岔附近、中心距卻小於 2.9 m 的兩股（兩股都是原有畫面的不算）
//   4. 補畫折線突然折一下的地方（前後 10 m 的橫移坡度差超過 0.12，而地圖那一股在那裡沒有這樣折）
//   5. 起訖站月台被股道擠到多窄（中心不足 1 m 時主程式會中止整個場景）
//   6. 真正執行繪製函式，逐格看有沒有路基、橋面或別股的道床蓋住鋼軌；接點兩邊的高度差要在 0.1 m 內
//   7. 給了 --ground <車窗地形磚資料夾> 時，補畫股道有多長被地面蓋住（埋在地下的鄰股，接點不比高度）
//   8. 只跑一條線的車（起訖站都在這條線上），車窗每一段要找的那一份資料都在
//
//   node scripts/verify_ride_map_yards.mjs [--jobs 1] [--lines tra-west-north-b] [--file 資料檔] [--json 明細.json]
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {STEP, BACK, ahead, valueAt, loadCab, readYards, readMapYards, readJoints, variants, sceneFactory, loadNetwork, usedSet, projectWays, buildChains, wayTable, sceneTracks, drawnRows, loadPlatforms, overrun, loadGround, groundBeside} from './lib/ride-map-yards.mjs';
import {connected, packYards} from './build_ride_map_yards.mjs';
import {around} from '../ride/tra/runtime/trip/joint.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), args = process.argv.slice(2), option = name => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const GROUND = loadGround(option('--ground')), FILE = option('--file') || ROOT + '/ride/tra/yards-map.js', USED = ROOT + '/scripts/fixtures/ride-map-used-tracks-1214-1220.json', PARKED = ROOT + '/scripts/fixtures/ride-parked-ways.json';
const TOL = .5, JOIN = .1, GAP = 2.9, MERGE = .6, TURNOUT = 72, PARALLEL = 10, KINK = .12, FROM = -450, TO = 240;
const round = (v, k = 100) => Math.round(v * k) / k;

// 執行 view.js 畫 r 到 r+2 這一格，回傳蓋住鋼軌的面。tracks＝[{id, at(r)→[橫距, 與本線的高度差], added}]。
// 主程式替本線與鄰股鋪的道床（寬 ±2.05、兩側斜到 ±3.19）不經過 view.js，另外算給補畫的股道比對。
function covered(t, a, b, tracks) {
  const quads = [], mix = (u, v, k) => u + (v - u) * k, pen = {span(o, u, v, color, w = [u[0], v[0]]) {
    const s = (o[0].s + o[1].s) / 2, own = mix(a.y, b.y, (s - a.s) / (b.s - a.s)), y = (o[0].s === o[1].s ? Math.max(o[0].y, o[1].y) : (o[0].y + o[1].y) / 2) - own;
    quads.push({s, x: [(u[0] + w[0]) / 2, (v[0] + w[1]) / 2], y: [y + u[1], y + v[1]], color});
  }}, none = {span() {}};
  t.turn1221(a, b, none, pen, pen, pen); const s = a.s + 1, kind = t.kind(s), out = [];
  const bed = tracks.filter(q => !q.added).map(q => [q, q.at(s)]).filter(q => q[1]).flatMap(([q, [x, y]]) => kind === 1 ? [{q, s, x: [x - 2.28, x + 2.28], y: [y - .38, y - .38]}] : [{q, s, x: [x - 2.05, x + 2.05], y: [y - .25, y - .25]}, ...[-1, 1].map(w => ({q, s, x: [x + 2.05 * w, x + 3.19 * w], y: [y - .25, y - .85]}))]);
  for (const q of tracks) for (const f of q.added ? [...quads, ...bed] : quads) {
    const p = q.at(f.s); if (!p) continue; const [x, y] = p, l = Math.max(Math.min(...f.x), x - .62), r = Math.min(Math.max(...f.x), x + .62), w = f.x[1] - f.x[0]; if (r < l || Math.abs(w) > .02 && r - l < .02) continue;
    const at = v => Math.abs(w) < 1e-6 ? Math.max(...f.y) : f.y[0] + (f.y[1] - f.y[0]) * (v - f.x[0]) / w, top = Math.max(at(l), at(r)) - y; if (top > (Math.abs(w) > .4 ? -.1 : .1) && top < 4.2) out.push({id: q.id, x, top, by: f.q?.id || f.color});
  }
  return out;
}

// 不在道岔附近、中心距小於 GAP 的兩股。bodies＝[{id, x: 每列橫距, own: 既有的畫面}]。
// 道岔：同一對股道往前或往後追 72 m 內會合（或其中一股的端點就在另一股旁）；股道換了編號或中間缺幾公尺時，由位置最近的接著追。
// 追到的那一對若是原有畫面而且本來就不到 2.9 m，屬於原有的窄處，不算補畫造成。
function tightPairs(rows, bodies, lo, hi) {
  const n = rows.length, out = [], live = i => bodies.filter(b => !Number.isNaN(b.x[i]));
  const follow = (b, x, j) => { if (!Number.isNaN(b.x[j])) return b; let best = null, d = .6; for (const o of bodies) if (Math.abs(o.x[j] - x) < d) { d = Math.abs(o.x[j] - x); best = o; } return best; };
  const meets = (p, q, i) => [-1, 1].some(dir => {
    let a = p, b = q, u = p.x[i], v = q.x[i], miss = 0;
    for (let k = 0; k < TURNOUT / STEP; k++) {
      const j = i + k * dir; if (j < 0 || j >= n) return true; const c = follow(a, u, j), e = follow(b, v, j);
      if (!c || !e) { if (++miss > 3) return Math.abs(u - v) < 1.2; continue; }
      miss = 0; a = c; b = e; u = a.x[j]; v = b.x[j]; if (a === b || Math.abs(u - v) < MERGE || a.old(j) && b.old(j) && Math.abs(u - v) < GAP) return true;
    }
    return false;
  });
  for (let i = 0; i < n; i++) {
    if (rows[i].kind === 2 || rows[i].r < lo || rows[i].r > hi) continue; const list = live(i).sort((p, q) => p.x[i] - q.x[i]);
    for (let k = 1; k < list.length; k++) {
      const p = list[k - 1], q = list[k], d = q.x[i] - p.x[i]; if (d >= GAP || d < MERGE || p.old(i) && q.old(i) || meets(p, q, i)) continue;
      const last = out.find(v => v.p === p.id && v.q === q.id && rows[i].r - v.r[1] <= 6); if (last) { last.r[1] = rows[i].r; if (d < last.d) { last.d = round(d); last.x = [round(p.x[i], 10), round(q.x[i], 10)]; } } else out.push({p: p.id, q: q.id, r: [rows[i].r, rows[i].r], d: round(d), x: [round(p.x[i], 10), round(q.x[i], 10)]});
    }
  }
  return out;
}
async function work(ids, out) {
  const cab = loadCab(ROOT), net = await loadNetwork(ROOT), used = usedSet(USED, PARKED), {edges} = connected(net, used), yards = readYards(ROOT), map = readMapYards(FILE), plan = loadPlatforms(ROOT);
  const make = (yards, extra) => sceneFactory(ROOT, cab, {yards, extra}), before = make(yards, {}), after = make(yards, map), bare = make({}, {}), report = {cover: {}, left: [], ends: {}, open: [], tight: [], tightOld: 0, short: 0, kinks: [], stations: [], hidden: [], steps: [], steep: 0, buried: [], onGround: 0, soaked: 0, lines: 0, km: 0, length: 0};
  const add = (k, v) => { const c = report.cover[k] ??= [0, 0, 0, 0]; v.forEach((n, i) => c[i] += n); };
  for (const id of ids) {
    const L = cab.line(id), rail = L => { const P = projectWays(L, net); return {table: wayTable(P), chains: buildChains(net, P, used), linked: buildChains(net, P, edges), idle: buildChains(net, P, new Map([...P].map(([k, e]) => [k, new Set([...e.keys()].filter(i => !edges.get(k)?.has(i)))])))}; }, own = rail(L);
    // 換線車站與線路端點的場景另外算一輪：中心線不同，既有側線換過座標再當作「原有」
    for (const {i, ends} of [...L.stations.slice(1).map((_, i) => ({i})), ...variants(cab, readJoints(ROOT)).filter(v => v.line === id)]) {
      const A = before(id, i, ends), B = after(id, i, ends), key = A.key, {table, chains, linked, idle} = ends ? rail(A.L) : own, {base, fresh} = packYards(L, A.L, i, yards[id + '/' + i] || [], ends), plain = fresh ? {yardsMap: {[key]: [base]}} : {yards1221: yards}, [lines = [], cut = []] = map[key] || [], dropped = fresh ? [...base.keys()] : cut, name = key + ' ' + A.a.name + '→' + A.b.name;
      const pf = plan(id, i, plain, ends), reach = overrun(A, pf), range = {from: FROM, to: A.length + TO, reach}, one = sceneTracks(A, net, chains, table, range), two = sceneTracks(B, net, chains, table, range);
      // 1. 覆蓋率
      two.tracks.forEach((T, k) => {
        const O = one.tracks[k]; let run = null;
        const flush = () => { if (run) { report.left.push({key, name, r: [two.rows[T.a + run.a].r, two.rows[T.a + run.b].r], x: round(T.x[run.at], 10), gap: round(Math.min(run.gap, 99)), way: T.way[run.at], raw: run.raw}); run = null; } };
        for (let j = 0; j < T.x.length; j++) {
          if (!T.ok[j]) { add(T.why[j] || 'other', [1, 0, 0, 0]); flush(); continue; }
          add('all', [1, +(O.gapRaw[j] <= TOL), +(T.gapRaw[j] <= TOL), 0]); add('fit', [1, +(O.gap[j] <= TOL), +(T.gap[j] <= TOL), 0]); add('wide', [1, +(O.gapRaw[j] <= 1), +(T.gapRaw[j] <= 1), 0]);
          if (T.gap[j] > TOL) { if (!run) run = {a: j, b: j, at: j, gap: 0, raw: false}; run.b = j; if (T.gap[j] > run.gap) { run.gap = T.gap[j]; run.at = j; } } else flush();
        }
        flush();
      });
      if (!lines.length && !dropped.length) { report.length += A.length; }
      report.lines += lines.length; report.dropped = (report.dropped || 0) + dropped.length; for (const p of lines) report.km += (p.at(-1)[0] - p[0][0]) / 1000;
      // 2. 端點：其他股道在同一里程的橫距。端點落在兩格之間時內插。
      const full = sceneTracks(B, net, linked, table, {from: -BACK, to: B.length + ahead(B), reach}), rows = full.rows, first = rows[0].r, hard = lines.length ? drawnRows(bare(id, i, ends), -BACK, B.length + ahead(B)) : [], keep = base.filter((_, n) => !dropped.includes(n));
      const soil = groundBeside(GROUND, B, rows), others = (r, x, skip) => {
        const f = Math.max(0, Math.min(rows.length - 1, (r - first) / STEP)), a = Math.floor(f + 1e-6), b = Math.min(rows.length - 1, a + 1), u = Math.max(0, f - a); let best = Infinity, high = 0; const see = (q, y = 0) => { if (q != null && Math.abs(q - x) < best) { best = Math.abs(q - x); high = y < soil(a, q) ? null : y; } };
        for (const v of rows[a].list) if (v.id !== 'yard') { const w = rows[b].list.find(q => q.id === v.id), y = v.y ?? 0; w ? see(v.x + (w.x - v.x) * u, y + ((w.y ?? 0) - y) * u) : see(v.x, y); }
        for (const v of [...rows[b].list.filter(v => v.id !== 'yard' && u > .5), ...hard[a].list.filter(v => v.id === 'yard'), ...hard[b].list.filter(v => v.id === 'yard')]) see(v.x, v.y);
        for (const o of [...keep, ...lines]) if (o !== skip && r > o[0][0] - 1.1 && r < o.at(-1)[0] + 1.1) { const q = Math.max(o[0][0], Math.min(o.at(-1)[0], r)); see(valueAt(o, q), valueAt(o, q, 2)); }
        return [best, high];
      };
      lines.forEach((p, k) => {
        for (const side of [0, 1]) {
          const [r, x, y = 0] = side ? p.at(-1) : p[0], [gap, high] = others(r, x, p); if (gap <= JOIN && high != null && Math.abs(y - high) > JOIN) report.steps.push({key, name, line: k, r, x, y, other: round(high)}); let kind = gap <= JOIN ? '接上' : r <= -BACK + 3 || r >= B.length + ahead(B) - 3 ? '場景邊界' : null;
          // 換掉的原有側線若本來就停在這裡（調車場外緣、車擋），沿用它的端點
          if (!kind && dropped.some(n => [base[n][0], base[n].at(-1)].some(q => Math.abs(q[0] - r) < 3 && Math.abs(q[1] - x) < 3))) kind = '沿用原有側線端點';
          const hit = kind ? null : full.tracks.map(T => { const j = Math.round((r - first) / STEP) - T.a, m = T.x.length - 1; return j >= -1 && j <= m + 1 ? {T, j: Math.max(0, Math.min(m, j)), m} : null; }).filter(Boolean).map(h => ({...h, d: Math.abs(h.T.x[h.j] - x)})).sort((m, n) => m.d - n.d)[0];
          if (hit && hit.d < 2.5) {
            const {T, j, m} = hit, next = Math.max(0, Math.min(m, j + (side ? 1 : -1))); kind = {tunnel: '該股進隧道', 'own-tunnel': '本線進隧道', level: '高度不同', far: '超出 60 m'}[T.why[next] || T.why[j]];
            if (!kind && (side ? m - j : j) <= 2) { const at = side ? T.chain.pts.at(-1) : T.chain.pts[0], w = at.node && net.nodes.get(at.node); if (w?.length === 1 && [0, net.ways.get(w[0][0]).nodes.length - 1].includes(w[0][1])) kind = '軌道盡頭'; }
          }
          kind ||= '懸空'; report.ends[kind] = (report.ends[kind] || 0) + 1; if (kind === '懸空') report.open.push({key, name, line: k, r, x, near: round(gap)});
        }
      });
      // 3. 股距
      const body = (id, at, old) => { const x = new Float64Array(rows.length).fill(NaN); rows.forEach((q, i) => { const v = at(i, q); if (v != null) x[i] = v; }); return {id, x, old: typeof old === 'function' ? old : () => old}; }, line = p => (i, q) => valueAt(p, q.r);
      const fixed = [...new Set(rows.flatMap(q => q.list.filter(v => v.id !== 'yard').map(v => v.id)))].map(k => body(k, (i, q) => q.list.find(v => v.id === k)?.x, true)), written = Array.from({length: Math.max(0, ...hard.map(q => q.list.filter(v => v.id === 'yard').length))}, (_, k) => body('h' + k, i => hard[i]?.list.filter(v => v.id === 'yard').sort((a, b) => a.x - b.x)[k]?.x, true));
      // 重出的原有側線若和換掉的那條幾乎重合，那一格就算原有的畫面
      const same = p => i => { const r = rows[i].r, x = valueAt(p, r); return dropped.some(n => { const v = valueAt(base[n], r); return v != null && Math.abs(v - x) < .35; }); };
      if (lines.length) for (const v of tightPairs(rows, [...fixed, ...written, ...keep.map((p, k) => body('o' + k, line(p), true)), ...lines.map((p, k) => body('n' + k, line(p), same(p)))], -BACK + 2, B.length + ahead(B) - 2)) if (v.r[1] - v.r[0] + STEP < PARALLEL) report.short++; else report.tight.push({key, name, ...v});
      report.tightOld += tightPairs(rows, [...fixed, ...written, ...base.map((p, k) => body('o' + k, line(p), false))].map(b => ({...b, old: () => false})), -BACK + 2, B.length + ahead(B) - 2).length;
      // 4. 急折
      const bend = (at, r) => { const a = at(r - 10), b = at(r), c = at(r + 10); return a == null || b == null || c == null || Number.isNaN(a + b + c) ? 0 : (c - 2 * b + a) / 10; };
      const all = lines.length ? [...full.tracks, ...sceneTracks(B, net, idle, table, {from: -BACK, to: B.length + ahead(B), reach}).tracks] : [];
      lines.forEach((p, k) => {
        let run = null; const own = r => valueAt(p, r); for (let r = Math.ceil((p[0][0] + 10) / STEP) * STEP; r <= p.at(-1)[0] - 10; r += STEP) {
          const v = bend(own, r); if (Math.abs(v) < KINK) { run = null; continue; } const i = Math.round((r - first) / STEP), x = own(r);
          if (all.some(T => { const at = q => T.x[Math.round((q - first) / STEP) - T.a]; return i - T.a >= 5 && T.a + T.x.length - 1 - i >= 5 && Math.abs(at(r) - x) < 3.5 && bend(at, r) * Math.sign(v) > Math.abs(v) - KINK * .75; })) continue;
          if (dropped.some(n => { const q = valueAt(base[n], r); return q != null && Math.abs(q - x) < 1.5 && bend(s => valueAt(base[n], s), r) * Math.sign(v) > Math.abs(v) - KINK * .75; })) continue;
          if (run) { run.r[1] = r; if (Math.abs(v) > Math.abs(run.v)) { run.v = round(v); run.x = round(x, 10); } } else report.kinks.push(run = {key, name, line: k, r: [r, r], x: round(x, 10), v: round(v)});
        }
      });
      // 6. 被蓋住的鋼軌
      if (lines.length) {
        const list = [...new Set(rows.flatMap(q => q.list.filter(v => v.id[0] === 'p').map(v => v.id)))].map(id => { const m = rows.map(q => q.list.find(v => v.id === id)); return {id, at: r => { const f = Math.max(0, (r - first) / STEP), i = Math.floor(f + 1e-9), u = m[i], v = m[i + 1]; return !u || !v ? null : [u.x + (v.x - u.x) * (f - i), u.y + (v.y - u.y) * (f - i)]; }}; });
        const line = (p, id, added) => ({id, added, at: r => { const x = valueAt(p, r); return x == null ? null : [x, valueAt(p, r, 2)]; }}), all = [{id: 'own', at: () => [0, 0]}, ...list, ...keep.map((p, k) => line(p, 'o' + k)), ...lines.map((p, k) => line(p, 'n' + k, true))];
        const cut = r => { const h = B.style.crossSection(r); return {...h, s: r, next: B.style.neighbors(r, h)}; }, open = new Map(); let a = null;
        for (let j = 0; j + 1 < rows.length; j++) {
          const r = rows[j].r; if (B.kind(r + 1) === 2 || !lines.some(p => p[0][0] < r + STEP && p.at(-1)[0] > r)) { a = null; continue; }
          a = a?.s === r ? a : cut(r); const b = cut(r + STEP); for (const v of covered(B, a, b, all)) { let run = open.get(v.id); if (!run || r - run.r[1] > 4) { run = {key, name, id: v.id, r: [r, r], x: round(v.x, 10), top: -9, by: v.by}; open.set(v.id, run); report.hidden.push(run); } run.r[1] = r; if (v.top > run.top) { run.top = round(v.top); run.x = round(v.x, 10); run.by = v.by; } } a = b;
        }
        // 7. 被地面蓋住
        lines.forEach((p, k) => { let run = null; for (let j = Math.max(0, Math.ceil((Math.max(-140, p[0][0]) - first) / STEP)); j < rows.length && rows[j].r <= Math.min(p.at(-1)[0], B.length + 230); j++) { const r = rows[j].r, x = valueAt(p, r), y = valueAt(p, r, 2), g = rows[j].kind ? null : soil(j, x); if (g == null) { run = null; continue; } report.onGround++; if (g > y - .18) report.soaked++; if (g <= y) { run = null; continue; } if (run) run.r[1] = r; else report.buried.push(run = {key, name, line: k, r: [r, r], x: round(x, 10), deep: 0}); if (g - y > run.deep) { run.deep = round(g - y); run.x = round(x, 10); } } });
        for (const p of lines) for (let k = 1; k < p.length; k++) if (Math.abs((p[k][2] ?? 0) - (p[k - 1][2] ?? 0)) > .04 * (p[k][0] - p[k - 1][0]) + .02) report.steep += p[k][0] - p[k - 1][0];
      }
      // 5. 月台
      const w0 = pf.map(p => p.widths()), w1 = plan(id, i, {yards1221: yards, yardsMap: map}, ends).map(p => ({p, w: p.widths()}));
      w1.forEach(({p, w}, k) => { if (w.center < 1 || w.count < 6 || w0[k].center - w.center > .25) report.stations.push({key, station: p.name, end: k ? '迄' : '起', before: round(w0[k].center), after: round(w.center), cells: w.count, bad: w.center < 1 || w.count < 6}); });
    }
  }
  fs.writeFileSync(out, JSON.stringify(report));
}

if (option('--worker')) await work(option('--worker').split(','), option('--out'));
else {
  const ids = option('--lines')?.split(',') || loadCab(ROOT).ids, tmp = fs.mkdtempSync(os.tmpdir() + '/ride-yards-check-'), n = Math.min(+option('--jobs') || 7, ids.length), groups = Array.from({length: n}, () => []); ids.forEach((id, i) => groups[i % n].push(id));
  await Promise.all(groups.map((g, i) => new Promise((ok, no) => spawn(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--worker', g.join(','), '--out', `${tmp}/${i}.json`, '--file', path.resolve(FILE), ...(option('--ground') ? ['--ground', option('--ground')] : [])], {stdio: 'inherit'}).on('exit', c => c ? no(Error('子程序失敗')) : ok()))));
  const parts = groups.map((_, i) => JSON.parse(fs.readFileSync(`${tmp}/${i}.json`, 'utf8'))); fs.rmSync(tmp, {recursive: true});
  const cover = {}, ends = {}; for (const p of parts) { for (const [k, v] of Object.entries(p.cover)) v.forEach((n, i) => (cover[k] ??= [0, 0, 0, 0])[i] += n); for (const [k, v] of Object.entries(p.ends)) ends[k] = (ends[k] || 0) + v; }
  const all = k => parts.flatMap(p => p[k]), sum = k => parts.reduce((s, p) => s + (p[k] || 0), 0), pct = (k, i) => (cover[k][i] / cover[k][0] * 100).toFixed(2) + '%', left = all('left').sort((a, b) => (b.r[1] - b.r[0]) - (a.r[1] - a.r[0])), tight = all('tight'), open = all('open'), kinks = all('kinks'), stations = all('stations'), hidden = all('hidden').sort((a, b) => (b.r[1] - b.r[0]) - (a.r[1] - a.r[0])), steps = all('steps');
  console.log(`補畫折線 ${sum('lines')} 條，${sum('km').toFixed(1)} 公里，換掉原有側線 ${sum('dropped')} 條，資料檔 ${(fs.statSync(FILE).size / 1024).toFixed(0)} KB`);
  console.log(`走過的股道 0.5 m 內有軌道（地圖原始位置）：補前 ${pct('all', 1)}，補後 ${pct('all', 2)}；換算到車窗畫面位置：補前 ${pct('fit', 1)}，補後 ${pct('fit', 2)}；放寬到 1 m：補前 ${pct('wide', 1)}，補後 ${pct('wide', 2)}（${cover.all[0]} 個取樣點）`);
  console.log('不列入：' + Object.entries(cover).filter(([k]) => !['all', 'fit', 'wide'].includes(k)).map(([k, v]) => ({'own-tunnel': '本線在隧道', tunnel: '該股在隧道', far: '超出 60 m', level: '高度不同'}[k] || k) + ' ' + v[0]).join('，'));
  console.log(`補後仍沒有的 ${left.length} 段，${(left.reduce((s, v) => s + v.r[1] - v.r[0] + STEP, 0) / 1000).toFixed(2)} 公里`);
  console.log('折線端點：' + Object.entries(ends).map(v => v.join(' ')).join('，')); console.log(`股距不足 ${GAP} m 且不在道岔附近：補畫股道 ${tight.length} 處（另有不到 ${PARALLEL} m 的 ${sum('short')} 處），原有 ${sum('tightOld')} 處`); console.log(`補畫股道急折 ${kinks.length} 處`);
  console.log(`月台被擠窄 0.25 m 以上 ${stations.length} 處，窄到無法建立場景 ${stations.filter(v => v.bad).length} 處`);
  console.log(`鋼軌被蓋住 ${hidden.length} 段 ${(hidden.reduce((s, v) => s + v.r[1] - v.r[0] + STEP, 0) / 1000).toFixed(2)} 公里（本線與既有股道 ${hidden.filter(v => v.id[0] !== 'n').length} 段），接點高度差超過 ${JOIN} m ${steps.length} 處，坡度超過 4% ${(sum('steep') / 1000).toFixed(2)} 公里`);
  const buried = all('buried').sort((a, b) => (b.r[1] - b.r[0]) - (a.r[1] - a.r[0])); if (GROUND) console.log(`看得到的範圍內，補畫股道在地面 ${(sum('onGround') * STEP / 1000).toFixed(1)} 公里，鋼軌被地面蓋住 ${buried.length} 段 ${(buried.reduce((s, v) => s + v.r[1] - v.r[0] + STEP, 0) / 1000).toFixed(2)} 公里，枕木被蓋住 ${(sum('soaked') * STEP / 1000).toFixed(1)} 公里`);
  const cab = loadCab(ROOT), table = readJoints(ROOT), map = readMapYards(FILE), lost = ids.flatMap(id => { const legs = cab.lines.get(id).stations.slice(1).map((_, leg) => ({line: id, leg})); return legs.map((_, i) => around(table, legs, i).id).filter(k => k.includes('>') && !map[k]); });
  console.log(`只跑一條線時找不到資料的站間 ${lost.length} 處` + (lost.length ? '：' + lost.join('、') : ''));
  if (option('--json')) fs.writeFileSync(option('--json'), JSON.stringify({cover, ends, left, tight, open, kinks, stations, hidden, steps, buried, lost}, null, 1));
  const bad = open.length || lost.length || stations.some(v => v.bad) || cover.fit[2] / cover.fit[0] < .99; process.exitCode = bad ? 1 : 0; console.log(bad ? '未通過' : '通過');
}
