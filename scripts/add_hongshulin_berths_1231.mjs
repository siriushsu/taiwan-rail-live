// 淡海輕軌紅樹林站：官方時刻表寫明 1 月台往崁頂、2 月台往淡水漁人碼頭，原本兩線都從 1 月台那一股發車。
// 時刻表　https://www.ntmetro.com.tw/archive/file/V01.pdf
// 發車依時刻表分股，藍海線出站後過剪式渡線接回往外的正線。官方沒寫到站停哪一面：先停自己發車的那一面，被佔著才停另一面，停哪一股就從哪一股開走，折返時車不會橫跳到對面。
// 月台兩股的末端都是止衝擋（OSM buffer_stop），出站前的剪式渡線是唯一能換股的地方。
// 渡線圖徵 658152869、658152870 © OpenStreetMap contributors（ODbL），端點與既有股道同 node ID。
// 作法同 add_metro_station_tracks_1229.mjs，pathIds 不改。重跑不會再改，跑完接著重產 metro-display-profiles 與 level-profiles。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
const file = 'rail-3d/physical/metro-network.json', pack = JSON.parse(fs.readFileSync(file)), NAME = '紅樹林站依路線分月台';
if (pack.extensions.some(e => e.name === NAME)) { console.log(NAME + '已納入'); process.exit(0); }
const wayAt = id => { const i = pack.ways.findIndex(w => w.id === id); assert(i >= 0, id); return i; };
const system = pack.ways[wayAt('658152871')].system;
const tags = {bridge: 'viaduct', electrified: 'contact_line', frequency: '0', gauge: '1435', layer: '2', railway: 'light_rail', service: 'crossover', voltage: '750'};
const middle = [121.4588884, 25.1559776];
const cross = {
  658152869: [['5742592969', '6163606369', '6163606368'], [[121.4588473, 25.1558129], middle, [121.4589294, 25.1561315]]],
  658152870: [['3743802014', '6163606369', '6163606370'], [[121.4589445, 25.1558246], middle, [121.4588346, 25.1561271]]],
};
for (const [id, [nodes, coordinates]] of Object.entries(cross)) {
  for (const i of [0, 2]) {
    const w = pack.ways.find(w => w.nodes.includes(nodes[i])), c = w.coordinates[w.nodes.indexOf(nodes[i])];
    assert(Math.hypot(c[0] - coordinates[i][0], c[1] - coordinates[i][1]) < 1e-6, id);
    coordinates[i] = c;
  }
  pack.ways.push({id, system, tags, nodes, coordinates});
}
const step = (id, from, to) => {
  const wi = wayAt(id), n = pack.ways[wi].nodes, a = n.indexOf(from), b = n.indexOf(to);
  assert(a >= 0 && b >= 0 && a !== b, `${id} ${from} ${to}`);
  return [wi, a < b ? a : a - 1, b - a];
};
const route = key => pack.routes['ntdlrt:' + key], place = 'ntdlrt:紅樹林';
const stop1 = pack.paths[route('V:1').pathIds[0]].from, stop2 = pack.paths[route('V:-1').pathIds.at(-1)].to;
const add = (base, walk) => pack.paths.push({...pack.paths[base], walk}) - 1;
// 藍海線：2 月台 → 658152869 → 往外的正線。到站停 1 月台：往內的正線 → 658152870 → 1 月台。
const out = route('VB:1').pathIds[0], outWalk = pack.paths[out].walk;
assert.equal(pack.ways[outWalk[1][0]].id, '658152871');
const fromTwo = add(out, [step('605457779', stop2, '5742592969'), step('658152869', '5742592969', '6163606368'), ...outWalk.slice(2)]);
const inn = route('V:-1').pathIds.at(-1), innWalk = pack.paths[inn].walk;
assert.equal(pack.ways[innWalk.at(-2)[0]].id, '658195689');
const innBlue = route('VB:-1').pathIds.at(-1);
assert.deepEqual(pack.paths[innBlue].walk, innWalk);
const toOne = add(inn, [...innWalk.slice(0, -2), step('658152870', '6163606370', '3743802014'), step('370685167', '3743802014', stop1)]);
pack.paths[fromTwo].from = stop2;
pack.paths[toOne].to = stop1;
const r = createRouteRuntime({...pack, ways: pack.ways.map(w => ({...w}))}), mean = Math.cos(25 * Math.PI / 180);
for (const id of [fromTwo, toOne]) {
  const u = r.unfold(id), p = pack.paths[id];
  assert.equal(u.nodeIds[0], p.from); assert.equal(u.nodeIds.at(-1), p.to);
  p.lengthM = u.path.length;
  for (let i = 1; i < u.coordinates.length - 1; i++) {
    const [a, b, c] = u.coordinates.slice(i - 1, i + 2), x1 = (b[0] - a[0]) * mean, y1 = b[1] - a[1], x2 = (c[0] - b[0]) * mean, y2 = c[1] - b[1];
    if (Math.hypot(x1, y1) > 5e-6 && Math.hypot(x2, y2) > 5e-6) assert((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2)) > .9, `路徑 ${id} 在 ${u.nodeIds[i]} 轉不過去`);
  }
}
// 到站車過了 658195689 的北端就不能再換股；發車車的車尾過了往外正線的岔尖，那一股才算空出來。
const at = (id, node) => { const u = r.unfold(id), i = u.nodeIds.indexOf(node); assert(i > 0); return +u.path.d[i].toFixed(1); };
const forkM = at(inn, '6163606370');
const track = (id, path) => ({id, out: path, mergeM: at(path, '6163606368')});
const leave = [track('370685167', route('V:1').pathIds[0]), track('605457779', fromTwo)];
for (const [line, own] of [['V', 0], ['VB', 1]]) {
  (route(line + ':1').berths ||= []).push({place, at: 0, tracks: [{...leave[own]}, {...leave[1 - own]}]});
  const back = route(line + ':-1'), stop = [{id: '370685167', in: toOne, forkM}, {id: '605457779', in: back.pathIds.at(-1), forkM}];
  (back.berths ||= []).push({place, at: back.pathIds.length, tracks: [stop[own], stop[1 - own]]});
}
for (const line of ['V', 'VB']) for (const {out} of leave) assert(r.joinable(out, route(line + ':1').pathIds[1]));
for (const line of ['V', 'VB']) assert(r.joinable(route(line + ':-1').pathIds.at(-2), toOne));
pack.extensions.push({name: NAME, source: 'OpenStreetMap / 新北捷運 V01 時刻表', date: '2026-12-31', ways: Object.keys(cross), note: '發車月台依官方時刻表。到站停哪一股為推估。'});
fs.writeFileSync(file, JSON.stringify(pack));
console.log({fromTwo, toOne, forkM});
