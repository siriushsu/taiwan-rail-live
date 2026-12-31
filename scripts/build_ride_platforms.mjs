#!/usr/bin/env node
// 台鐵每站的月台範圍：列車視角畫的月台與停車點（stop90）讀同一份，寫進 stops90-data.js 的台鐵部分。
//
//   node scripts/build_ride_platforms.mjs            照 ride_platforms.json 重算、寫回停點表
//   node scripts/build_ride_map_yards.mjs …          補畫的股道讓開新的月台範圍（用法見該檔）
//   node scripts/build_ride_platforms.mjs --trim     收掉股道讓不開、實際畫不出來的那一截
//   node scripts/build_ride_platforms.mjs --check    只檢查：停點表的每一座月台都畫得出來。加 --list 印出放不下最長列車的站，不寫檔
//   PYTHONPATH=<有 osmium 的資料夾> node scripts/build_ride_platforms.mjs --pbf <taiwan-latest.osm.pbf> --days <匯出夾>
//                                                    換新的 OpenStreetMap 月台與地圖停車點（dump_tra_day_positions.mjs 匯出整週）
//
// 站點就是地圖上整列車中心停的位置，三邊（地圖、列車視角、遊戲）都把整列置中停在這裡，所以：
//   月台＝真的月台範圍 ∪ 地圖上經過這一站的最長列車（前後各留 SPARE；通過不停的也算，所以小站畫得比真的長，遊戲裡換長車才停得進去），
//   退到平交道外面，再用兩旁的股道夾出畫得出來的範圍。
// 線形、站模、補畫股道（yards-map.js）或換線路徑（joints.js）有變就重跑。
import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {joined} from '../ride/tra/runtime/trip/station-tracks.mjs';
import {loadCab, loadPlatforms, neighbors, project, readJoints, readMapYards, readYards, tm2, variants} from './lib/ride-map-yards.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), SRC = path.join(ROOT, 'scripts/ride_platforms.json'), OUT = path.join(ROOT, 'ride/tra/runtime/modules/stopping/stops90-data.js');
const SPARE = 5, FAR = 60, REACH = 330;          // FAR 同 feed.mjs：停車點離站點更遠時，月台整座跟著搬
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
const cab = loadCab(ROOT), joints = readJoints(ROOT);

// ── 換新來源 ────────────────────────────────────────────
const PY = `
import sys, json, osmium as o
out = {}; need = set()
def put(w): out[w.id] = [[n.location.lon, n.location.lat] for n in w.nodes]
for r in o.FileProcessor(sys.argv[1], o.osm.RELATION).with_filter(o.filter.TagFilter(('railway', 'platform'), ('public_transport', 'platform'))): need |= {m.ref for m in r.members if m.type == 'w'}
for w in o.FileProcessor(sys.argv[1]).with_locations().with_filter(o.filter.EntityFilter(o.osm.WAY)):
    t = w.tags
    if w.id in need or t.get('railway') in ('platform', 'platform_edge') or t.get('public_transport') == 'platform' and t.get('highway') != 'bus_stop' and t.get('bus') != 'yes': put(w)
print(json.dumps({'date': o.io.Reader(sys.argv[1]).header().get('timestamp')[:10], 'ways': out}))
`;
async function survey(pbf, dir) {
  const osm = JSON.parse(execFileSync('python3', ['-c', PY, pbf], {maxBuffer: 1 << 28, encoding: 'utf8'}));
  const ways = Object.entries(osm.ways).filter(([, p]) => p.length > 1).map(([id, p]) => { const P = p.map(q => tm2(...q)), x = P.map(v => v[0]), y = P.map(v => v[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y); return {id: +id, P, c: [(a + b) / 2, (c + d) / 2], r: Math.hypot(b - a, d - c) / 2}; });
  // 貼著本股的月台邊：離股道 8 公尺內，中間沒有別的股道
  const edges = (L, s) => {
    const c = L.at(s), out = [], cuts = new Map(), cut = m => { const q = Math.round(m / 5) * 5; if (!cuts.has(q)) { const h = L.at(s + q)[2]; cuts.set(q, neighbors(L, s + q).filter(v => Math.abs(v.h - h) < 3).map(v => v.delta)); } return cuts.get(q); };
    for (const w of ways) {
      if (Math.hypot(w.c[0] - c[0], w.c[1] - c[1]) > w.r + 520) continue;
      const near = {1: new Map(), '-1': new Map()};
      for (let i = 1; i < w.P.length; i++) {
        const a = w.P[i - 1], b = w.P[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])));
        for (let k = 0; k <= n; k++) { const q = project(L, a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, s, 700), m = Math.round(q.s - s), d = Math.abs(q.x), M = near[Math.sign(q.x) || 1]; if (d <= 8 && !(M.get(m) <= d)) M.set(m, d); }
      }
      for (const side of [1, -1]) {
        const g = [...near[side]].filter(([m, d]) => !cut(m).some(t => t * side > 1 && t * side < d)).sort((a, b) => a[0] - b[0]); if (g.length < 30) continue;
        const a = g[0][0], b = g.at(-1)[0], d = g.map(v => v[1]).sort((x, y) => x - y)[g.length >> 1]; if (b - a >= 40 && g.length >= (b - a) / 2) out.push([side, a, b, +d.toFixed(1), w.id]);
      }
    }
    return out.sort((a, b) => a[3] - b[3]);
  };
  const {readDay, tripMaker, loadMap} = await import('./lib/ride-map-day.mjs'), M = await loadMap(ROOT), make = tripMaker(ROOT), dates = fs.readdirSync(dir).filter(f => /^[\d-]{10}\.json$/.test(f)).map(f => f.slice(0, 10)).sort(), stops = new Map(), n = s => s.replace(/臺/g, '台');
  for (const date of dates) {
    const J = readDay(dir, date);
    for (const O of J.trains) {
      const {legs} = make(O), seen = new Map(); if (!O.count || !legs.length) continue;
      for (let k = 0; k < O.count; k++) { const p = J.at(O, k); if (p.dwell && !seen.has(p.stop)) seen.set(p.stop, p); }
      for (const [i, p] of seen) {
        const name = O.stops[i]?.[0]; if (!name) continue; const r = M.route(J.routes[p.route]), at = tm2(...r.path.at(Math.max(0, Math.min(r.path.length - .01, p.chain))).coordinate);
        for (const {line, leg} of legs) for (const k of [leg, leg + 1]) { const L = cab.line(line), st = L.stations[k]; if (n(st.name) !== n(name)) continue; const q = project(L, at[0], at[1], st.s, 900); if (q.d > 60) continue; const key = line + '/' + k, d = Math.abs(q.s - st.s) > FAR ? 0 : q.s - st.s, v = stops.get(key) || [0, 0, 0]; stops.set(key, [Math.min(v[0], d - O.len / 2), Math.max(v[1], d + O.len / 2), Math.max(v[2], O.len)]); }
      }
    }
  }
  const rows = {}; for (const id of cab.ids) { const L = cab.line(id); rows[id] = L.stations.map((st, k) => ({name: st.name, train: (stops.get(id + '/' + k) || [0, 0, 0]).map(Math.round), osm: edges(L, st.s)})); }
  fs.writeFileSync(SRC, `{"osm":"${osm.date}","days":${JSON.stringify([dates[0], dates.at(-1)])},"lines":{\n${Object.entries(rows).map(([id, v]) => `"${id}":[\n${v.map(r => JSON.stringify(r)).join(',\n')}]`).join(',\n')}\n}}\n`);
}
if (opt('--pbf')) await survey(opt('--pbf'), opt('--days'));

// ── 算範圍 ──────────────────────────────────────────────
// 側線重產時會照這裡的範圍讓開月台，所以先不算它們，重產完再用 --trim 收掉真的讓不開的地方。
const trim = ['--trim', '--check', '--list'].some(k => args.includes(k)), old = fs.readFileSync(OUT, 'utf8'), data = JSON.parse(old.slice(old.indexOf('{')).replace(/;\s*$/, ''));
const src = JSON.parse(fs.readFileSync(SRC, 'utf8')), plan = loadPlatforms(ROOT, {bare: true}), yards = {yards1221: readYards(ROOT), yardsMap: readMapYards(ROOT + '/ride/tra/yards-map.js')}, routes = trim ? yards : {yards1221: {}, yardsMap: {}};
const legs = []; for (const id of cab.ids) { const last = cab.lines.get(id).stations.length - 2; for (let i = 0; i <= last; i++) legs.push({line: id, i, ends: {}}); } legs.push(...variants(cab, joints));
// 要換過去的那一側，隔壁股道貼得太近（車停的是那一股，不是車窗畫的本線）就不換
const beside = new Map(); if (!trim) for (const {line, i, ends} of legs) if (!ends.head && !ends.tail) plan(line, i, yards, ends).forEach((p, k) => beside.set(line + '/' + (i + k), p));
// 換線車站前後兩個場景是同一座月台，一律記在來的那條線上（joint.mjs 的 dress() 也這樣查）
const after = name => name.replace(/\d+$/, n => +n + 1), spots = new Map();
for (const {line, i, ends} of legs) plan(line, i, routes, ends).forEach((p, k) => {
  const J = k ? ends.tail : ends.head; if (!J && joints[k ? `${line}/${i}>` : `>${line}/${i}`]) return;   // 起訖站一定走共用路徑
  if (joined[J?.key]) return;   // 停別座月台的直通車，長度寫在 station-tracks.mjs
  const from = J?.key.split('>')[0], key = !k && from ? after(from) : line + '/' + (i + k); (spots.get(key) ?? spots.set(key, []).get(key)).push({p, J});
});
const cover = (a, b) => a && b ? Math.max(0, Math.min(a[1], b[1]) - Math.max(a[0], b[0])) : 0;
// 這一側最長能畫到哪裡。站中心旁邊馬上被股道擠掉的那一頭，照站模原本的長度
const span = (p, side, need) => { let best = null; for (const front of [REACH, p.front]) for (const back of [REACH, p.back]) { const w = p.widths({side, front, back}); if (w.center < 1 || w.count < 6) continue; const r = [w.from - p.s, w.to - p.s, w.center]; if (!best || cover(r, need) > cover(best, need) + 1) best = r; } return best; };
// 停車的地方離站點超過 FAR 時月台會跟著搬（feed.mjs）。沿線最多搬到哪裡還放得下，超過的主程式會報錯、整頁打不開
// 先用站心前後各 20 m 搜尋，再以整座月台覆核兩個邊界。林內南下的站前岔區
// 距中心超過 20 m，緩收月台邊時仍會影響中心淨寬，不能只量中間這一小段。
const room = (list, side, [back, front]) => [-1, 1].map(way => {
  const fits = (d, b, f) => list.every(({p, J}) => {
    const w = p.widths({side: J ? p.side : side, s: p.s + way * d, back: b, front: f});
    return w.center >= 1.2 && w.count >= 6;
  });
  let d = 0;
  while (d < 500 && fits(d + 2, 20, 20)) d += 2;
  while (d && !fits(d, back, front)) d -= 2;
  return way * d;
});
// 平交道不能被月台壓住：退到離路中心 ROAD 公尺（路面寬 6，再留遮斷機）。位置用遊戲線路資料裡整理過的那一份
const ROAD = 8, roads = (id, k) => { const {stations, crossings} = track(id); return crossings.map(c => c.m - stations[k].m); }, tracks = new Map(), track = id => tracks.get(id) ?? tracks.set(id, JSON.parse(fs.readFileSync(`${ROOT}/drive/data/track/${id}.json`, 'utf8'))).get(id);
// 兩方向的基隆月台曾分別是 308、218 m。交通部 105 年交通年鑑第三篇
// 基隆車站都市更新計畫列 250 m。沿用原南下模型的中心，北上反向投影。端點為模擬值。
// 北新竹內灣線、林邊按現有圖徵 229997898、530977656 的同側範圍
// 恢復前次建模被截去的一端。仍須逐一通過岔區與平交道淨空檢查。
const observed = new Map([
  ['tra-west-north-a/0', [-203, 47]],
  ['tra-west-north-b/36', [-47, 203]],
  ['tra-neiwan-b/11', [-73, 92]],
  ['tra-pingtung-b/3', [-152, 105]],
]);
const done = new Map(), notes = [];
for (const [key, list] of spots) {
  const [id, k] = key.split('/'), row = src.lines[id][k], own = list[0].p, need = [row.train[0] - SPARE, row.train[1] + SPARE];
  // 站模那一側沒有月台、另一側有，而且另一側真的畫得下，才換側。換線車站的側別由 joints.js 決定
  const best = s => row.osm.find(v => v[0] === s), here = best(own.side), there = best(-own.side), a = span(own, own.side, need), b = span(own, -own.side, need), moved = data[id].side?.[k];
  const flip = trim ? !!moved : list.every(v => !v.J) && there && (!here || here[3] > there[3] + 2) && b && b[2] >= 2.5 && cover(b, need) >= cover(a, need) && beside.get(key)?.widths({side: -own.side, front: 30, back: 30}).center >= 1.8, side = flip ? -own.side : own.side, real = flip ? there : here;
  if (flip) notes.push(`換側 ${key} ${row.name} ${own.side > 0 ? '右→左' : '左→右'}（way ${there[4]}）`);
  const base = real ? [real[1], real[2]] : own.fill ? [0, 0] : [-own.back, own.front]; let lo = Math.max(-REACH, Math.min(base[0], need[0])), hi = Math.min(REACH, Math.max(base[1], need[1]));
  if (trim) [lo, hi] = [-data[id].pf[k][0], data[id].pf[k][1]];
  if (observed.has(key)) [lo, hi] = observed.get(key);
  for (const {p, J} of list) { const want = {side: J ? p.side : side, back: -lo, front: hi}, w = trim && p.widths(want), r = trim ? w.center >= 1 && w.count >= 6 ? [w.from - p.s, w.to - p.s] : null : span(p, want.side, need); if (!r) { notes.push(`畫不下 ${key} ${row.name}${J ? ' ' + J.key : ''}`); continue; } lo = Math.max(lo, r[0]); hi = Math.min(hi, r[1]); }
  for (const m of roads(id, k)) if (m < 0) lo = Math.max(lo, m + ROAD); else hi = Math.min(hi, m - ROAD);
  const pf = [Math.floor(-lo + .01), Math.floor(hi + .01)], short = [Math.round(-need[0] - pf[0]), Math.round(need[1] - pf[1])].map(x => Math.max(0, x)); done.set(key, {pf, side: flip ? side : 0, real: !!real, room: trim && room(list, side, pf)});
  if (short[0] + short[1]) notes.push(`${key} ${row.name} 月台 −${pf[0]}～${pf[1]}，最長 ${row.train[2]} m 的車：後面少 ${short[0]}、前面少 ${short[1]}`);
}
for (const [key, {as}] of Object.entries(joints)) if (as && key[0] === '>') done.set(key.slice(1), done.get(after(as.split('>')[0])));

// ── 寫回停點表（只換台鐵的部分）──────────────────────────
const head = old.indexOf('{');
for (const id of cab.ids) {
  const v = src.lines[id].map((_, k) => done.get(id + '/' + k)), side = Object.fromEntries(v.flatMap((x, k) => x.side ? [[k, x.side]] : []));
  data[id] = {len: data[id].len, m: SPARE, centre: 1, pf: v.map(x => x.pf), ...(Object.keys(side).length && {side}), ...(trim && {room: v.map(x => x.room)})};
}
const text = old.slice(0, head) + JSON.stringify(data) + (/;\s*$/.exec(old)?.[0] ?? '');
if (args.includes('--list')) console.log(notes.join('\n'));
const real = [...done.values()].filter(v => v.real).length; console.log(`${done.size} 站次，OpenStreetMap 有真月台 ${real}，換側 ${[...done.values()].filter(v => v.side).length}，站心置中加雙端預留的不足站次 ${notes.filter(n => n.includes('後面少')).length}`);
if (args.includes('--check')) { const same = text === old; console.log(same ? '每一座都畫得出來' : '有月台畫不出來，請照檔首三步重跑'); process.exitCode = same ? 0 : 1; } else if (!args.includes('--list')) fs.writeFileSync(OUT, text);
