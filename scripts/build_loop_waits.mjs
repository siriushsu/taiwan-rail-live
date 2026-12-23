#!/usr/bin/env node
// 替山海號 8888、平原號 8889 排沿途在哪裡停車讓真車，寫進 ride/entry.js 的 WAITS。真車的時刻與股道只讀不改。
// 大站的到開時刻固定（看板、完乘照舊），只在兩個大站之間挑停車的站、停多久，其餘時間照行駛曲線走。
// 評分用真車在地圖上實際的到開時刻（含誤點），取好幾天一起算：同向太近或在站間超過、單線對開、停車時沒有空股，各算一次衝突。
//
//   node scripts/dump_tra_day_positions.mjs …                                先匯出幾天的地圖位置
//   BASE=http://127.0.0.1:5179 node scripts/build_loop_waits.mjs <匯出夾> <日期…> [--write] [--jobs 4]
// 班表大改後重跑一次；沒重跑也能照常行駛，只是讓車的時機會比較不準。
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {Worker, isMainThread, parentPort, workerData} from 'node:worker_threads';
import {readDay} from './lib/ride-map-day.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const key = n => String(n).replace(/臺/g, '台').replace(/\s*[（(].*?[）)]/g, '').replace(/-環島$/, '').trim();
const CELL = 15, NEAR = 45, WIDE = 90, MEET = 15, SIDE = 30;            // 秒：取樣格、同向最少間隔、寬鬆間隔、單線對開、停車前後的淨空
const MAXWAIT = 1500, TOP = 105, WAIT = .15, MINUTE = .008;             // 最多停多久、排點用的最高時速、每停一次與每多停一分鐘的代價（一天一次衝突＝1）

if (isMainThread) {
  const args = process.argv.slice(2), at = args.indexOf('--jobs'), jobs = at < 0 ? 4 : +args.splice(at, 2)[1], write = args.includes('--write'), [dir, ...dates] = args.filter(a => a !== '--write');
  if (!dir || !dates.length) { console.error('用法見檔首'); process.exit(2); }
  const {chromium} = await import('playwright'), browser = await chromium.launch({channel: 'chrome', headless: true}), page = await browser.newPage({locale: 'zh-TW', timezoneId: 'Asia/Taipei'});
  await page.goto((process.env.BASE || 'http://127.0.0.1:5179') + '/?g=all&opening=0&lang=zh-TW&t=10:00', {waitUntil: 'domcontentloaded'});
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.S21Loop && state.trains?.some(t => t.loop), null, {timeout: 60000});
  const trips = await page.evaluate(() => state.trains.filter(t => t.loop).flatMap(tr => S21Loop.trips(tr, true).map((v, i) => ({no: String(tr.train), i, perf: resolvePerf(tr), stops: v.stops.map(s => [s.name, s.arrSec, s.depSec, s.stop, s.rpSegKm])}))));
  await browser.close();
  const queue = trips.map((trip, i) => ({trip, i})), done = [];
  await Promise.all(Array.from({length: Math.min(jobs, queue.length)}, async () => { for (let q; q = queue.shift();) await new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), {workerData: {dir, dates, trip: q.trip}}).on('message', r => { done[q.i] = r; }).on('error', no).on('exit', ok)); }));
  const table = {}; let a = 0, b = 0;
  trips.forEach((t, i) => { const r = done[i]; (table[t.no] ||= [])[t.i] = r.waits; a += r.before; b += r.after; console.log(`${t.no} ${t.stops[0][0]}→${t.stops.at(-1)[0]} ${clock(t.stops[0][1])}　每天衝突 ${r.before.toFixed(1)} → ${r.after.toFixed(1)}　停 ${r.waits.length} 次：${r.waits.map(w => `${w[0]} ${clock(w[1])} 停 ${Math.round((w[2] - w[1]) / 60)} 分`).join('、')}`); });
  console.log(`合計每天衝突 ${a.toFixed(1)} → ${b.toFixed(1)}`);
  if (write) {
    const file = ROOT + '/ride/entry.js', src = fs.readFileSync(file, 'utf8'), rows = Object.entries(table).map(([no, list]) => `    ${no}: [\n${list.map(w => '      ' + JSON.stringify(w)).join(',\n')}\n    ]`).join(',\n');
    const next = src.replace(/const WAITS = \{[\s\S]*?\n  \};/, () => `const WAITS = {\n${rows}\n  };`); if (next === src && !src.includes(rows)) throw Error('找不到 WAITS'); fs.writeFileSync(file, next); console.log('已寫入 ride/entry.js');
  }
} else parentPort.postMessage(solve(workerData));

function clock(s) { s = (s + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0'); }

function solve({dir, dates, trip}) {
  const html = fs.readFileSync(ROOT + '/index.html', 'utf8'), pick = name => { const a = html.indexOf(`\nfunction ${name}(`) + 1, b = html.indexOf('\n}', a); return html.slice(a, b + 2); }, F = vm.createContext({});
  vm.runInContext(['buildProfile', 'profTimeToProg', 'profProgToTime'].map(pick).join('\n'), F);
  const load = f => JSON.parse(fs.readFileSync(ROOT + '/data/' + f)), pairs = new Map(Object.entries(load('tra_track_sections.json').pairs).map(([k, v]) => [k.split('|').map(key).sort().join('|'), v.tracks])), yards = load('tra_overtake_tracks.json').stations;
  const S = trip.stops, names = S.map(s => key(s[0])), at = new Map(names.map((n, i) => [n, i])), n = names.length, km = S.map(s => s[4]), day = 1 / dates.length;
  const near = (list, i, d) => { for (let j = i + d; j >= 0 && j < list.length; j += d) if (yards[list[j]]) return list[j]; return ''; };
  const same = names.map(() => []), against = names.map(() => []), here = names.map(() => dates.map(() => [])), perf = {...trip.perf, v: Math.min(trip.perf.v, TOP)};
  dates.forEach((date, g) => {
    const J = readDay(dir, date), from = S[0][1] - 3600, to = S.at(-1)[1] + 3600;
    for (const t of J.trains) {
      // 這班車實際的到開時刻
      const list = t.stops.map(s => key(s[0])); if (!list.some(x => at.has(x))) continue; const A = [], D = []; let i = 0, j = 0;
      for (let k = 0; k < t.count; k++) { const p = J.at(t, k); while (i < t.stops.length && p.raw >= t.stops[i][1] - .5) A[i++] = p.sec; while (j < t.stops.length && p.raw > t.stops[j][2]) D[j++] = p.sec; }
      for (const shift of [-86400, 0, 86400]) list.forEach((x, k) => {
        const m = at.get(x); if (m == null || A[k] == null) return; const a = A[k] + shift, b = (D[k] ?? A[k]) + shift; if (b < from || a > to) return;
        const move = near(list, k, -1) + '>' + near(list, k, 1) + '|' + (!k || k === list.length - 1 || t.stops[k][3] ? 's' : 'p');
        here[m][g].push({a, b, wait: !!t.stops[k][4], routes: yards[x]?.moves[move]});
        const q = at.get(list[k + 1]); if (q == null || Math.abs(q - m) !== 1 || A[k + 1] == null) return;
        (q > m ? same[m] : against[q]).push([b, A[k + 1] + shift]);
      });
    }
  });
  for (const x of [same, against]) for (const v of x) v.sort((p, q) => p[0] - q[0]);
  const span = (v, d) => { let a = 0, b = v.length; while (a < b) { const m = a + b >> 1; if (v[m][0] < d) a = m + 1; else b = m; } return a; };
  const own = names.map((x, k) => { const Y = yards[x], id = near(names, k, -1) + '>' + near(names, k, 1), tracks = Y?.dirs[id]; return tracks && {tracks, pass: Y.moves[id + '|p'] || [], mask: r => tracks.reduce((m, t, i) => t.includes(r) ? m | 1 << i : m, 0)}; });
  // 一個站間的衝突：同向太近或互相超過，單線遇到對開
  function section(k, d, a) {
    let c = 0; const v = same[k], w = against[k];
    for (let i = span(v, d - 2400); i < v.length && v[i][0] < a + WIDE; i++) { const p = d - v[i][0], q = a - v[i][1]; if (!(p >= NEAR && q >= NEAR || p <= -NEAR && q <= -NEAR)) c += day; else if (Math.min(Math.abs(p), Math.abs(q)) < WIDE) c += day * .1; }
    if (pairs.get([names[k], names[k + 1]].sort().join('|')) === 1) for (let i = span(w, d - 2400); i < w.length && w[i][0] < a + MEET; i++) if (w[i][1] > d - MEET) c += day;
    return c;
  }
  // 不停車通過一站時，月台上停著的車有沒有擋住每一條通過的路
  function passing(k, t) {
    const o = own[k]; if (!o?.pass.length) return 0; let c = 0;
    for (const list of here[k]) for (const x of list) if (x.b - x.a > 20 && t > x.a - 10 && t < x.b + 10 && x.routes && o.pass.every(p => x.routes.every(s => o.mask(p) & o.mask(s)))) c += day;
    return c;
  }
  // 從 u 起最多能在這一站停多久還有空股（index.html overtakeTrackFree 的同一套算法）
  function room(k, g, u) {
    const o = own[k]; if (!o) return -1;
    const free = v => { let reach = [0], later = 0; for (const x of here[k][g]) { if (x.b < u - SIDE || x.a > v + SIDE) continue; if (x.wait) { later++; continue; } if (!x.routes) return false; const next = new Set(); for (const r of x.routes) for (const m of reach) next.add(m | o.mask(r)); reach = [...next]; } return reach.every(m => { let c = 0; for (; m; m &= m - 1) c++; return o.tracks.length - c > later; }); };
    if (!free(u + 60)) return -1; let lo = 60, hi = MAXWAIT; if (free(u + hi)) return hi; while (hi - lo > CELL) { const m = (lo + hi) / 2; if (free(u + m)) lo = m; else hi = m; } return lo;
  }
  function run(a, b, T) { let L = 0; const cum = []; for (let i = a; i < b; i++) cum.push(L += km[i]); const p = F.buildProfile(L, T, perf.a, perf.b, perf.v, perf.coast); return p && cum.map((x, i) => i === cum.length - 1 ? T : F.profProgToTime(p, x / L)); }
  const cost = (a, pass, t, most = Infinity) => { let c = 0, d = 0; for (let i = 0; i < pass.length && c < most; i++) { c += section(a + i, t + d, t + pass[i]); d = pass[i]; if (i < pass.length - 1) c += passing(a + i + 1, t + d); } return c; };
  let before = 0, after = 0; const waits = [], big = S.flatMap((s, i) => s[3] ? [i] : []);
  for (let z = 0; z + 1 < big.length; z++) {
    const A = big[z], B = big[z + 1], t0 = S[A][2], total = S[B][1] - t0, N = Math.floor(total / CELL), base = cost(A, run(A, B, total), t0); before += base;
    const arr = [], dep = [], back = [], held = []; for (let i = A; i <= B; i++) { arr[i] = new Float64Array(N + 1).fill(Infinity); dep[i] = new Float64Array(N + 1).fill(Infinity); back[i] = []; held[i] = []; }
    dep[A][0] = 0; let best = {c: base, from: null};
    for (let j = A; j < B; j++) {
      if (j > A) for (let g = 0; g <= N; g++) {
        const c = arr[j][g]; if (c >= best.c) continue; const most = dates.map((_, d) => room(j, d, t0 + g * CELL));
        for (let w = 60 / CELL; w <= MAXWAIT / CELL && g + w <= N; w++) { const x = c + WAIT + MINUTE * w * CELL / 60 + most.filter(m => m < w * CELL).length * day; if (x < dep[j][g + w]) { dep[j][g + w] = x; held[j][g + w] = g; } }
      }
      for (let m = j + 1; m <= B; m++) {
        let L = 0; for (let i = j; i < m; i++) L += km[i]; let lo = L * 3600 / perf.v, hi = lo + 400; while (hi - lo > 1) { const T = (lo + hi) / 2; if (run(j, m, T)) hi = T; else lo = T; }
        if (m === B) { for (let g = 0; g <= N; g++) { const T = total - g * CELL; if (dep[j][g] >= best.c || T < hi || T > hi * 2.4) continue; const x = dep[j][g] + cost(j, run(j, m, T), t0 + g * CELL, best.c - dep[j][g]); if (x < best.c - 1e-9) best = {c: x, from: [j, g]}; } continue; }
        for (const cells of new Set([1.02, 1.07, 1.14, 1.23, 1.35, 1.5, 1.7, 2].map(f => Math.ceil(hi * f / CELL)))) { const pass = run(j, m, cells * CELL); if (pass) for (let g = 0; g + cells <= N; g++) { const c = dep[j][g], most = Math.min(best.c, arr[m][g + cells]); if (c >= most) continue; const x = c + cost(j, pass, t0 + g * CELL, most - c); if (x < most) { arr[m][g + cells] = x; back[m][g + cells] = [j, g]; } } }
      }
    }
    after += best.c; const list = []; for (let f = best.from; f && f[0] > A; f = back[f[0]][held[f[0]][f[1]]]) list.unshift([S[f[0]][0], t0 + held[f[0]][f[1]] * CELL, t0 + f[1] * CELL]); waits.push(...list);
  }
  return {waits, before, after};
}
