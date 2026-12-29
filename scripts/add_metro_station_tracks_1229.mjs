// 捷運車站補上同方向的第二股：原本每條線每個方向只有一條固定股道，兩台車同時在站就疊在一起。
//  一、桃園機場捷運：普通車停外側、直達車走內側（長庚醫院站是全線唯一的追越站；新北產業園區同樣配置，
//      林口的月台在兩側到發線、中間是通過線）。兩種車各自的替代段記在 services。
//  二、起點站：南勢角、蘆洲、南港展覽館、十四張兩股都能到發；雙城第二股只能到站，等前一班開走再換到發車那一股；
//      北投往大安的區間車從第三月台發車，直通車停第二月台，新北投支線用第四月台。替代段記在 berths，排前面的優先。
// 路線原本的 pathIds 一條都不改：列車視角、停車點工具與舊版 App 讀的還是同一組股道。
// 圖資是 2026-12-29 的 OpenStreetMap，接頭必須同 node ID，不補直線、不位移原軌道；停車點取同站另一股的正對面。
// 唯一的例外是南勢角站前的渡線：圖資沒畫，但兩股都在月台後方到底（buffer_stop），每一班都得在站前換股才開得出去，
// 所以渡線一定存在，只是確切位置不明；這裡放在兩股並行、離月台最近的一段，標成推估。
// 重跑不會再改。跑完要接著重產 metro-display-profiles 與 level-profiles（splice_metro_station_tracks_levels_1229.mjs）。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
const file = 'rail-3d/physical/metro-network.json', pack = JSON.parse(fs.readFileSync(file));
const NAME = '捷運車站同方向第二股';
if (pack.extensions?.some(e => e.name === NAME)) { console.log(NAME + '已納入'); process.exit(0); }
const source = JSON.parse(fs.readFileSync('scripts/fixtures/metro-station-tracks-osm-1229.json'));
const wayAt = id => { const i = pack.ways.findIndex(w => w.id === id); assert(i >= 0, id); return i; }, wayOf = id => pack.ways[wayAt(id)];
const mean = Math.cos(25 * Math.PI / 180), metres = (a, b) => Math.hypot((a[0] - b[0]) * mean, a[1] - b[1]) * 111320;
// walk 存的是節點序號，插節點之前先全部記成節點編號，最後再換回來。
const steps = pack.paths.map(p => p.walk.map(([wi, ix, n]) => { const w = pack.ways[wi], a = n > 0 ? ix : ix + 1; return [w.id, w.nodes[a], w.nodes[a + n]]; }));
const systems = {1222998492: 'mrt', 194608284: 'mrt', 1137756552: 'ntalrt'};
for (const e of source.elements) pack.ways.push({id: String(e.id), system: systems[e.id] || 'tymc', tags: e.tags, nodes: e.nodes.map(String), coordinates: e.geometry.map(p => [p.lon, p.lat])});
const changed = new Set(source.elements.map(e => String(e.id)));
function insertAt(wayId, p, id, tags, maxM = 25) { // p 投影到這一股，插成節點
  const w = wayOf(wayId); let best = null;
  for (let i = 1; i < w.coordinates.length; i++) {
    const a = w.coordinates[i - 1], b = w.coordinates[i], dx = (b[0] - a[0]) * mean, dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * mean * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))), c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], m = metres(c, p);
    if (!best || m < best.m) best = {m, i, t, c};
  }
  assert(best.m < maxM && best.t > 0 && best.t < 1, `${wayId} ${id} ${best.m}`);
  id ||= `metro-stop:${wayId}:${best.i - 1}:${Math.round(best.t * 1e8)}`;
  w.nodes.splice(best.i, 0, id); w.coordinates.splice(best.i, 0, best.c); pack.nodeTags[id] = tags; changed.add(wayId); return id;
}
const pointOf = (wayId, node) => { const w = wayOf(wayId); return w.coordinates[w.nodes.indexOf(node)]; };
const stopOpposite = (wayId, fromWay, node) => insertAt(wayId, pointOf(fromWay, node), null, {railway: 'stop', name: pack.nodeTags[node].name, _source: 'opposite:' + node});
const route = key => pack.routes[key], pathId = (key, i) => route(key).pathIds.at(i), first = id => pack.paths[id].from, last = id => pack.paths[id].to;
const plan = new Map();
const keep = id => steps[id].map(s => [...s]);
const add = (key, walk) => { const id = pack.paths.length; pack.paths.push({...pack.paths[pathId(key, 0)], walk: []}); steps.push(walk); plan.set(id, walk); return id; };
// ── 南勢角站前渡線（位置推估）
const nsjOut = '24836707', nsjIn = '197881974', nsjNear = '1274021886', nsjIn1 = '5295383270', nsjIn2 = '2080775777';
{ const far = pointOf(nsjIn, nsjIn1), near = pointOf(nsjIn, nsjIn2), t = 3 / metres(far, near); // 離機廠道岔 3 公尺
  const node = insertAt(nsjOut, far.map((v, i) => v + (near[i] - v) * t), 'nanshijiao-crossover-out', {railway: 'switch', _source: 'estimated'}, 5), tags = {...wayOf(nsjOut).tags, service: 'crossover', _source: 'estimated-crossover'};
  for (const n of [nsjNear, nsjIn1, nsjIn2]) pack.nodeTags[n] = {...pack.nodeTags[n], railway: 'switch', _source: 'estimated'};
  for (const [id, a, b] of [['nanshijiao-crossover-a', [nsjIn, nsjIn1], [nsjOut, nsjNear]], ['nanshijiao-crossover-b', [nsjIn, nsjIn2], [nsjOut, node]]]) {
    pack.ways.push({id, system: 'mrt', tags, nodes: [a[1], b[1]], coordinates: [pointOf(...a), pointOf(...b)]}); changed.add(id); } }
// ── 桃園機場捷運
const A1 = 'tymc:A:1', A2 = 'tymc:A:-1', at = (key, name) => route(key).stationNames.indexOf(name);
function segment(key, i, local, express) { // 跟原本那一段相同的就不用替代
  for (const [kind, walk] of Object.entries({local, express})) if (JSON.stringify(walk) !== JSON.stringify(steps[pathId(key, i)])) ((route(key).services ||= {})[kind] ||= {})[i] = add(key, walk);
}
{ // 往機場：A3 外側 225078892、A8 外側 447951019（本來就是）、A9 側線 447950990
  const a3 = at(A1, '新北產業園區站'), a8 = at(A1, '長庚醫院站'), before = keep(pathId(A1, a3 - 1)), after = keep(pathId(A1, a3)), old = before.at(-1)[2];
  const side = stopOpposite('225078892', '482263710', old), into = before.at(-1);
  segment(A1, a3 - 1, [...before.slice(0, -1), ['482263710', into[1], '1815749578'], ['225078892', '1815749578', side]], before);
  segment(A1, a3, [['225078892', side, '1815749585'], ['482263710', '1815749585', after[0][2]], ...after.slice(1)], after);
  const i8 = keep(pathId(A1, a8 - 1)), o8 = keep(pathId(A1, a8)), o9 = keep(pathId(A1, a8 + 1)), outer = i8.at(-1)[2], pass9 = o8.at(-1)[2];
  const inner = stopOpposite('111203717', '447951019', outer), side9 = stopOpposite('447950990', '111203717', pass9);
  segment(A1, a8 - 1, i8, [...i8.slice(0, -2), ['111203717', i8.at(-2)[1], inner]]);
  segment(A1, a8, [o8[0], ['111203717', o8[1][1], '4450092228'], ['447950990', '4450092228', side9]], [['111203717', inner, pass9]]);
  segment(A1, a8 + 1, [['447950990', side9, '4450092227'], ['111203717', '4450092227', o9[0][2]]], o9); }
{ // 往台北：A9 側線 447950991（本來就是）、A8 外側 447950992、A3 外側 225078890
  const a9 = at(A2, '林口站'), a8 = at(A2, '長庚醫院站'), a3 = at(A2, '新北產業園區站');
  const i9 = keep(pathId(A2, a9 - 1)), o9 = keep(pathId(A2, a9)), o8 = keep(pathId(A2, a8)), side9 = i9.at(-1)[2], inner = o9.at(-1)[2];
  const pass9 = stopOpposite('447950984', '447950991', side9), outer = stopOpposite('447950992', '447950984', inner);
  segment(A2, a9 - 1, i9, [['447950984', i9[0][1], pass9]]);
  segment(A2, a9, [...o9.slice(0, -1), ['447950984', o9.at(-1)[1], '4450092244'], ['447950992', '4450092244', outer]], [['447950984', pass9, inner]]);
  segment(A2, a8, [['447950992', outer, '4450092246'], ['447950984', '4450092246', o8[0][2]], ...o8.slice(1)], o8);
  const i3 = keep(pathId(A2, a3 - 1)), o3 = keep(pathId(A2, a3)), old = i3.at(-1)[2], side3 = stopOpposite('225078890', '482263709', old);
  segment(A2, a3 - 1, [...i3.slice(0, -1), ['482263709', i3.at(-1)[1], '2083369625'], ['225078890', '2083369625', side3]], i3);
  segment(A2, a3, [['225078890', side3, '2083369626'], ['482263709', '2083369626', o3[0][2]], ...o3.slice(1)], o3); }
// ── 起點站
const berths = [];
const berth = (key, place, index, tracks, extra) => berths.push({key, place, at: (index + route(key).pathIds.length + 1) % (route(key).pathIds.length + 1), tracks, extra});
for (const key of ['mrt:O_XINZHUANG', 'mrt:O_LUZHOU']) {
  const out = pathId(key + ':1', 0), back = pathId(key + ':-1', -1), o = keep(out), b = keep(back);
  berth(key + ':1', 'mrt:南勢角', 0, [{id: nsjOut, out}, {id: nsjIn, out: add(key + ':1', [[nsjIn, b[0][2], nsjIn2], ['nanshijiao-crossover-b', nsjIn2, 'nanshijiao-crossover-out'], [nsjOut, 'nanshijiao-crossover-out', o[0][2]]])}]);
  berth(key + ':-1', 'mrt:南勢角', -1, [{id: nsjIn, in: back}, {id: nsjOut, in: add(key + ':-1', [[nsjIn, b[0][1], nsjIn1], ['nanshijiao-crossover-a', nsjIn1, nsjNear], [nsjOut, nsjNear, o[0][1]]])}]);
}
{ const key = 'mrt:O_LUZHOU', back = pathId(key + ':1', -1), out = pathId(key + ':-1', 0), b = keep(back), o = keep(out), other = stopOpposite('315886314', '198281411', last(back));
  berth(key + ':1', 'mrt:蘆洲', -1, [{id: '198281411', in: back}, {id: '315886314', in: add(key + ':1', [['315886314', b[0][1], other]])}]);
  berth(key + ':-1', 'mrt:蘆洲', 0, [{id: '198281411', out}, {id: '315886314', out: add(key + ':-1', [['315886314', other, '11343889045'], ['1222998492', '11343889045', '11343889046'], ['198281411', '11343889046', o[0][2]]])}]); }
// 排前面的優先：南港展覽館先用不必過渡線的那一股，進出站的車比較不會在剪式渡線上交錯
{ const back = pathId('mrt:BL:1', -1), out = pathId('mrt:BL:-1', 0), b = keep(back), o = keep(out);
  berth('mrt:BL:1', 'mrt:南港展覽館', -1, [{id: '198199167', in: add('mrt:BL:1', [b[0], ['198199167', b[1][1], first(out)]])}, {id: '198199162', in: back}]);
  berth('mrt:BL:-1', 'mrt:南港展覽館', 0, [{id: '198199162', out: add('mrt:BL:-1', [['198199162', last(back), o.at(-2)[2]], o.at(-1)])}, {id: '198199167', out}]); }
{ const back = pathId('ntalrt:K:1', -1), out = pathId('ntalrt:K:-1', 0), b = keep(back), o = keep(out), other = stopOpposite('525679919', '525679922', first(out));
  berth('ntalrt:K:1', 'ntalrt:十四張', -1, [{id: '525679922', in: back}, {id: '525679919', in: add('ntalrt:K:1', [...b.slice(0, -1), ['525679922', b.at(-1)[1], '10605446222'], ['1137756552', '10605446222', '10605446225'], ['525679919', '10605446225', other]])}]);
  berth('ntalrt:K:-1', 'ntalrt:十四張', 0, [{id: '525679922', out}, {id: '525679919', out: add('ntalrt:K:-1', [['525679919', other, o[2][2]], ...o.slice(3)])}]);
  // 雙城的渡線在站後，到站那一股開不出去
  berth('ntalrt:K:1', 'ntalrt:雙城', 0, [{id: '1137757768', out: pathId('ntalrt:K:1', 0)}, {id: '1137757767'}]);
  berth('ntalrt:K:-1', 'ntalrt:雙城', -1, [{id: '1137757767', in: pathId('ntalrt:K:-1', -1)}]); }
{ const key = 'mrt:R:-1', k = at(key, '北投'), into = pathId(key, k - 1), out = pathId(key, k), i = keep(into), o = keep(out), stop2 = stopOpposite('131588139', '265150566', i.at(-1)[2]);
  const in2 = add(key, [i[0], ['131588139', i[1][1], stop2]]), out2 = add(key, [['131588139', stop2, '1447961844'], ...o.slice(2)]);
  berth(key, 'mrt:北投', k, [{id: '131588139', in: in2, out: out2}, {id: '265150566', in: into, out}], {short: '265150566'});
  // 新北投支線：出新北投站就換到第四月台那一股；第四月台有車時照原本的股道進第三月台
  const x = 'mrt:R_XBT:-1', back = pathId(x, 0), away = pathId('mrt:R_XBT:1', 0), b = keep(back), a = keep(away), cross = wayOf('194608284').nodes;
  berth(x, 'mrt:北投', 1, [{id: '50893522', in: add(x, [b[0], ['194608284', cross.at(-1), cross[0]], ['24836068', cross[0], a[1][1]], ['50893522', a[1][1], a[0][1]]])}, {id: '265150566', in: back}]);
  berth('mrt:R_XBT:1', 'mrt:北投', 0, [{id: '50893522', out: away}]); }
pack.paths.forEach((p, id) => {
  const walk = steps[id];
  p.walk = walk.map(([wayId, from, to]) => { const wi = wayAt(wayId), a = pack.ways[wi].nodes.indexOf(from), b = pack.ways[wi].nodes.indexOf(to); assert(a >= 0 && b >= 0 && a !== b, `${wayId} ${from} ${to}`); return [wi, a < b ? a : a - 1, b - a]; });
  if (plan.has(id)) { p.from = walk[0][1]; p.to = walk.at(-1)[2]; }
});
const runtime = createRouteRuntime({...pack, ways: pack.ways.map(w => ({...w}))});
for (const id of plan.keys()) { const u = runtime.unfold(id), p = pack.paths[id]; assert.equal(u.nodeIds[0], p.from); assert.equal(u.nodeIds.at(-1), p.to); p.lengthM = u.path.length;
  for (let i = 1; i < u.coordinates.length - 1; i++) { // 接頭同一點還不夠，列車不能在接頭折回
    const [a, b, c] = u.coordinates.slice(i - 1, i + 2), x1 = (b[0] - a[0]) * mean, y1 = b[1] - a[1], x2 = (c[0] - b[0]) * mean, y2 = c[1] - b[1];
    if (metres(a, b) > .5 && metres(b, c) > .5) assert((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2)) > .9, `路徑 ${id} 在 ${u.nodeIds[i]} 轉不過去`);
  } }
// 分岔點：到站車過了這裡就不能再換股；發車車的車尾過了這裡，那一股才算空出來。
const shared = (lists, end) => { let n = 0; while (lists.every(l => l.at(end ? -1 - n : n) === lists[0].at(end ? -1 - n : n))) n++; return n - 1; };
for (const {key, place, at: index, tracks, extra} of berths) {
  const inn = tracks.filter(t => t.in !== undefined).map(t => runtime.unfold(t.in)), out = tracks.filter(t => t.out !== undefined).map(t => runtime.unfold(t.out));
  if (inn.length > 1) { const n = shared(inn.map(u => u.nodeIds), false), m = inn[0].path.d[n]; for (const t of tracks) t.forkM = +m.toFixed(1); }
  if (out.length > 1) { const n = shared(out.map(u => u.nodeIds), true); for (const t of tracks) { const u = runtime.unfold(t.out); t.mergeM = +u.path.d.at(-1 - n).toFixed(1); } }
  (route(key).berths ||= []).push({place, at: index, ...extra, tracks});
}
for (const [key, r] of Object.entries(pack.routes)) {
  const variants = [...Object.values(r.services || {}).map(s => r.pathIds.map((id, i) => s[i] ?? id)), ...(r.berths || []).flatMap(b => b.tracks.map(t => r.pathIds.map((id, i) => (i === b.at - 1 ? t.in : i === b.at ? t.out : null) ?? id)))];
  for (const ids of variants) for (let i = 1; i < ids.length; i++) assert(runtime.joinable(ids[i - 1], ids[i]) || !(plan.has(ids[i - 1]) || plan.has(ids[i])), `${key} ${r.stationNames[i]} 接不起來`);
}
pack.extensions = [...(pack.extensions || []), {name: NAME, source: 'OpenStreetMap / Overpass', snapshot: 'scripts/fixtures/metro-station-tracks-osm-1229.json', date: '2026-12-29', ways: [...changed], note: '停車點取同站另一股的正對面；南勢角站前渡線圖資沒有，位置為推估。'}];
fs.writeFileSync(file, JSON.stringify(pack));
console.log({ways: [...changed], paths: plan.size});
