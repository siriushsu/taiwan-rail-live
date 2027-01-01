// 淡水信義線開到北投為止的區間車停第 3 月台，原本跟全程車一樣畫在第 1 月台，折返時才橫跳到第 3 月台那一股。
// 出奇岩站後從右側的 131588134 分出，進站前經 131588126 接第 3 月台那一股；月台別見北投站圖
// https://web.metro.taipei/img/ALL/INFOPDF/064.pdf ，折返後從同一股開走（berths 的 short）。
// 兩條圖徵取自 2026-12-31 的圖資 © OpenStreetMap contributors（ODbL），端點與既有股道同 node ID。
// 作法同 add_metro_station_tracks_1229.mjs，pathIds 不改。重跑不會再改，跑完接著重產 metro-display-profiles 與 level-profiles。
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
const file = 'rail-3d/physical/metro-network.json', pack = JSON.parse(fs.readFileSync(file)), NAME = '北投區間車到站進第三月台';
if (pack.extensions.some(e => e.name === NAME)) { console.log(NAME + '已納入'); process.exit(0); }
const osm = JSON.parse(zlib.gunzipSync(fs.readFileSync('scripts/fixtures/ride-yards-osm-1231.json.gz'))).ways;
const wayAt = id => { const i = pack.ways.findIndex(w => w.id === id); assert(i >= 0, id); return i; };
const known = c => { for (const id of ['50893525', '318835845', '50893522']) { const w = pack.ways[wayAt(id)], i = w.coordinates.findIndex(q => Math.hypot(q[0] - c[0], q[1] - c[1]) < 1.5e-7); if (i >= 0) return [w.nodes[i], w.coordinates[i]]; } };
const system = pack.ways[wayAt('50893525')].system, mid = 'beitou-arrival:switch';
for (const id of [131588134, 131588126]) {
  const [, tags, xy] = osm.find(w => w[0] === id), nodes = [], coordinates = [];
  for (let i = 0; i < xy.length; i += 2) {
    const c = [xy[i] / 1e7, xy[i + 1] / 1e7], [node, at] = known(c) ?? [c[0] === 121.4997036 ? mid : `beitou-arrival:${id}:${i / 2}`, c];
    nodes.push(node); coordinates.push(at);
  }
  pack.ways.push({id: String(id), system, tags, nodes, coordinates});
}
pack.nodeTags[mid] = {railway: 'switch'};
const step = (id, from, to) => {
  const wi = wayAt(id), n = pack.ways[wi].nodes, a = n.indexOf(from), b = n.indexOf(to);
  assert(a >= 0 && b >= 0 && a !== b, `${id} ${from} ${to}`);
  return [wi, a < b ? a : a - 1, b - a];
};
const north = pack.routes['mrt:R:1'], south = pack.routes['mrt:R:-1'], k = north.stationNames.indexOf('北投'), plain = north.pathIds[k - 1], base = pack.paths[plain];
const leave = south.berths.find(b => b.place === 'mrt:北投').tracks.find(t => t.id === '265150566').out, stop = pack.paths[leave].from, fork = '662279444';
const walk = [step('50893525', base.from, fork), step('131588134', fork, mid), step('131588126', mid, '1447961803'), step('318835845', '1447961803', '3252157977'), step('265150566', '3252157977', stop)];
const id = pack.paths.push({...base, to: stop, walk}) - 1;
const r = createRouteRuntime({...pack, ways: pack.ways.map(w => ({...w}))}), u = r.unfold(id), mean = Math.cos(25 * Math.PI / 180);
assert.equal(u.nodeIds[0], base.from); assert.equal(u.nodeIds.at(-1), stop);
for (let i = 1; i < u.coordinates.length - 1; i++) {
  const [a, b, c] = u.coordinates.slice(i - 1, i + 2), x1 = (b[0] - a[0]) * mean, y1 = b[1] - a[1], x2 = (c[0] - b[0]) * mean, y2 = c[1] - b[1];
  if (Math.hypot(x1, y1) > 5e-6 && Math.hypot(x2, y2) > 5e-6) assert((x1 * x2 + y1 * y2) / (Math.hypot(x1, y1) * Math.hypot(x2, y2)) > .9, `在 ${u.nodeIds[i]} 轉不過去`);
}
pack.paths[id].lengthM = u.path.length;
assert(r.joinable(north.pathIds[k - 2], id));
// ending：只有開到這一站為止的車走這一股
(north.berths ||= []).push({place: 'mrt:北投', at: k, ending: true, tracks: [{id: '265150566', in: id, forkM: +u.path.d[u.nodeIds.indexOf(fork)].toFixed(1)}]});
pack.extensions.push({name: NAME, source: 'OpenStreetMap / Overpass', snapshot: 'scripts/fixtures/ride-yards-osm-1231.json.gz', date: '2026-12-31', ways: ['131588134', '131588126'], note: '北投區間車到站與發車同一股。停車點取第 3 月台那一股既有的停點。'});
fs.writeFileSync(file, JSON.stringify(pack));
console.log({path: id, lengthM: u.path.length, was: base.lengthM});
