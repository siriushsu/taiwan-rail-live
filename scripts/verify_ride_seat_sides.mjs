#!/usr/bin/env node
// 到月台坐坐（台鐵）：車門開的那一側要有月台，而且是對的那一座。每個進站方向查一次。
//
//   node scripts/verify_ride_seat_sides.mjs            全部，約 10 秒
//   node scripts/verify_ride_seat_sides.mjs --list     每個方向印一行
//
// 查四件事：
//   一、車門開的那一側，平面上有月台。
//   二、同一站兩個方向的車，在平面上隔幾公尺，跟列車視角的兩股差不多。島式月台兩面都有邊，換側換反了第一項看不出來，
//       但兩股會離得太近或太遠；車配到別座月台也是。
//   三、開頁坐下的地方，離車停的地方不遠，車來了眼前看得到。
//   四、捷運車廂顯示器要的站名與「現在第幾站」對得上，包括停在起點站等發車、前面沒有站的車。這裡出錯，月台上就上不了車。
// 車門側由列車視角決定（車包的站模、joint.mjs、停點表 stops90-data.js、joints.js），月台由 seat/plans/ 決定，兩邊分開改，
// 各自的檢查都會過，合在一起才會開錯側，而且不會有錯誤訊息。
// 兩邊都直接執行產品自己的程式：側別走 loadPlatforms()，月台走 plans.mjs 的 turned() 與 planFor()。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {around} from '../ride/tra/runtime/trip/joint.mjs';
import {selectTracks} from '../ride/tra/runtime/trip/station-tracks.mjs';
import {loadCab, loadPlatforms, project, readJoints, readMapYards, readYards, seats, section, tm2} from './lib/ride-map-yards.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), list = process.argv.includes('--list');
globalThis.fetch = async url => { const f = fileURLToPath(url); return fs.existsSync(f) ? {ok: true, json: async () => { const p = JSON.parse(fs.readFileSync(f, 'utf8')); p.docks?.forEach(q => { q.raw = q.edges; }); return p; }} : {ok: false}; };   // planFor() 用 fetch 讀同一個資料夾的平面；raw 留著圖上的月台邊
const {PARK, parked, planFor, turned} = await import(pathToFileURL(path.join(ROOT, 'ride/runtime/modules/seat/plans.mjs')).href);

const cab = loadCab(ROOT), joints = readJoints(ROOT), plan = loadPlatforms(ROOT), yards = {yards1221: readYards(ROOT), yardsMap: readMapYards(path.join(ROOT, 'ride/tra/yards-map.js'))};
// 月台頁的網址只有 line 與 stop，不帶直通行程：整條線從頭開到尾，兩端走共用路徑。同 c15m-ride.mjs 的 bind()
const legs = cab.ids.flatMap(line => { const all = cab.line(line).stations.slice(1).map((_, leg) => ({line, leg})); return all.map((_, i) => ({line, i, ends: around(joints, all, i)})); });

const LANE = 6;   // 兩股的間距最多差這麼多。換側的站，車窗把車畫在隔壁那一股，本來就差四公尺上下；島式月台換反至少差 7 公尺
// 查過、差得比較多但沒有問題的站：[最多差多少, 原因]
const KNOWN = {};

const REACH = 45;  // 人離車的中心最多幾公尺：四節車的一半是四十公尺上下
const stops = JSON.parse(fs.readFileSync(path.join(ROOT, 'scripts/fixtures/ride-map-used-tracks-1214-1220.json'), 'utf8')).stops.map(p => tm2(...p)), keys = new Set(Object.keys(PARK));

// 列車視角有些站停的不是線路檔那一股（station-tracks.mjs）：停車點往右挪了幾公尺
const moved = (line, i, a, b, ends) => { const n = {id: line, i, a, b, length: b.s - a.s, position: s => [s, 0, 0, s], points: () => []}; selectTracks(n, ends); return n.stationOffset; };
const rows = new Map(), bad = []; let good = 0, none = 0, other = 0;
for (const {line, i, ends} of legs) {
  const S = cab.line(line).stations, [a, b] = [S[i], S[i + 1]], to = plan(line, i, yards, ends)[1], off = moved(line, i, a, b, ends), trip = {id: line, i, a, b, stationOffset: off}, end = {...to, cap: to.cap || Math.max(to.front, to.back)}, was = end.side;
  if (turned(trip, end.side)) end.side = -end.side;   // 同 seat.js 開頁時的換側
  const at = parked(trip), far = seats(cab.line(line), i + 1, stops, 0).filter(d => Math.abs(d - at) > REACH); keys.delete(`${b.code}<${a.code}`);
  if (far.length) bad.push(`${b.name}（${b.code}）從${a.name}（${a.code}）來 ${line}/${i + 1}：車停在 ${[...new Set(far.map(Math.round))].join('、')} 公尺，人坐在 ${at} 公尺，眼前看不到車。改 plans.mjs 的 PARK`);
  const p = await planFor(trip, end, 0, () => 0), tag = `${b.name}（${b.code}）從${a.name}（${a.code}）來 ${line}/${i + 1}`;
  if (!p) { none++; continue; }                        // 沒有自己平面的站：月台照車門那一側畫
  if (!p.docks) { other++; continue; }                 // 地下站、只有一座月台的站：平面照車門側擺
  // 換成本站座標後，本股貼著的月台邊在 0，月台在正的那一面
  const own = p.docks[0].track.some(t => Math.abs(t.j) < .01 && t.g > 0), say = `${tag}：車門開${end.side > 0 ? '右' : '左'}側${end.side === was ? '' : '（月台頁換過側）'}`;
  const k = p.docks[0].track.findIndex(t => Math.abs(t.j) < .01), [edge, face] = p.docks[0].raw[k];
  (rows.get(b.code) ?? rows.set(b.code, []).get(b.code)).push({tag, line, s: b.s, x: off?.(b.s - a.s) ?? 0, from: a.code, way: p.d, y: edge - face * 1.8});   // y＝本股中心在圖上的位置
  if (own) { good++; if (list) console.log('  ', say); } else bad.push(`${say}，那一側沒有月台`);
}
for (const k of keys) bad.push(`plans.mjs 的 PARK 有 ${k}，沒有這個進站方向`);
let pairs = 0;
for (const [code, L] of rows) L.forEach((A, n) => { for (const B of L.slice(n + 1)) {
  if (A.from === B.from) continue; pairs++;
  const own = cab.line(A.line), there = section(cab.line(B.line), B.s), q = project(own, there.E + B.x * there.cs, there.N + B.x * there.sn, A.s, 400).x - A.x, drawn = A.way * (B.y - A.y), off = Math.abs(drawn - q);
  if (off > (KNOWN[code]?.[0] ?? LANE)) bad.push(`${A.tag}：跟從${B.from}來的那一股，平面上隔 ${drawn.toFixed(1)} 公尺，列車視角隔 ${q.toFixed(1)} 公尺（正的在右邊）`);
} });
// 四、直接執行 ride/seat.js 的 course() 與 ticket()
{
  const src = fs.readFileSync(path.join(ROOT, 'ride/seat.js'), 'utf8'), cut = (head, tail) => { const a = src.indexOf(head), b = src.indexOf(tail, a); if (a < 0 || b < 0) throw Error('ride/seat.js 找不到 ' + head); return src.slice(a, b + tail.length); };
  const run = new Function('ln', 'train', 'at', `const wrap = (ln, i) => ln.loop ? (i % ln.stations.length + ln.stations.length) % ln.stations.length : i, runOf = () => 90, dwellOf = () => 25, p = {name: ln.stations[at].name};
    ${cut('function course(ln, train) {', '\n  }\n')}
    const c = course(ln, train), h = c.calls.find(x => wrap(ln, x.i) === at), rec = {key: 'k', next: [{key: 'k', in: 0, dep: 9}], hits: new Map(), calls: new Map([['k', {ln, c, h, term: ''}]])}, seat = () => null;
    ${cut('function ticket(base, rate) {', '\n    }\n')}
    return ticket(0, 1);`);
  const N = 5, line = loop => ({loop, stations: [...'甲乙丙丁戊'].map(name => ({name}))});
  for (const [loop, way, at] of [[0, 2, 0], [0, 2, 2], [0, 1, N - 1], [0, 1, 2], [1, 2, 0], [1, 1, N - 1]]) {
    const step = way === 2 ? 1 : -1, tag = `捷運車廂顯示器（${loop ? '環狀' : '直線'}、${step > 0 ? '往後' : '往前'}、停在第 ${at + 1} 站）`;
    let t = null, why = ''; try { t = run(line(!!loop), {direction: way, destinationStationIndex: loop ? at + step * 3 : step > 0 ? N - 1 : 0, trajectory: [{progress: at, epoch: 0, stateAfter: 'dwell'}, {progress: at, epoch: 9, stateAfter: 'running'}]}, at); } catch (e) { why = '：' + e.message; }
    if (t?.stops[t.here]?.name !== line().stations[at].name || t.stops.some(s => !s.name)) bad.push(`${tag}寫不出這一站${why}，月台上會上不了車（改 ride/seat.js 的 ticket()）`);
  }
}
for (const m of bad) console.error('✗ ' + m);
console.log(`到月台坐坐（台鐵）車門側與座位：查了 ${legs.length} 個方向、${pairs} 對股道，不合 ${bad.length}；沒有自己平面 ${none}、平面照車門側擺 ${other}`);
if (good < 300) { console.error('✗ 查到的方向太少，讀資料的地方可能變了'); process.exitCode = 1; }
if (bad.length) { console.error('修法：場景的側別對，就改站檔重產 seat/plans/；平面對、車窗那邊放不下月台，才加進 plans.mjs 的 RIGHT。座位離車太遠，改 PARK'); process.exitCode = 1; }
