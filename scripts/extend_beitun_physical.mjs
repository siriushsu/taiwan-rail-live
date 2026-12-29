// 台中捷運北屯總站—四維國小補回第二股。9 月那份圖資在松竹東邊把往北屯的股道畫到節點 2347034455 就斷了，
// 只好繞渡線走到對向股，3.5 公里兩個方向疊在同一條軌上。OSM 現在兩股都接到北屯總站，這裡把北屯總站—松竹
// 兩股一起換成 2026-12-29 的快照（舊的單股落在兩股之間），松竹、四維國小往北屯改停自己那一股。
// 接頭必須同 node ID，不補直線、不位移原軌道；松竹、四維國小的停車點取對向停車點的正對面。重跑不會再改。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
const file = 'rail-3d/physical/metro-network.json', pack = JSON.parse(fs.readFileSync(file));
if (pack.ways.some(w => w.id === '506832156')) { console.log('北屯雙軌已納入'); process.exit(0); }
const source = JSON.parse(fs.readFileSync('scripts/fixtures/beitun-osm-1229.json'));
const out = pack.routes['tmrt:TG:1'], back = pack.routes['tmrt:TG:-1'];
const idOf = (route, a, b) => route.pathIds[route.stationNames.findIndex((n, i) => n === a && route.stationNames[i + 1] === b)];
// walk 存的是節點序號，換股道、插節點前先記成節點編號，最後再換回來。
const steps = new Map([...out.pathIds, ...back.pathIds].map(id => [id, pack.paths[id].walk.map(([wi, ix, n]) => {
  const w = pack.ways[wi], a = n > 0 ? ix : ix + 1; return [w.id, w.nodes[a], w.nodes[a + n]]; })]));
// 三條不再使用的 way 讓出位置（索引不位移），其餘接在後面。
const retired = ['605073218', '603778073', '1222147728'].map(id => pack.ways.findIndex(w => w.id === id));
for (const e of source.elements) {
  const id = String(e.id), way = {id, system: 'tmrt', tags: e.tags, nodes: e.nodes.map(String), coordinates: e.geometry.map(p => [p.lon, p.lat])};
  const at = pack.ways.findIndex(w => w.id === id), slot = at >= 0 ? at : retired.length ? retired.shift() : pack.ways.length;
  pack.ways[slot] = way;
}
assert.equal(retired.length, 0);
const wayOf = id => pack.ways.find(w => w.id === id);
// 停車點就在正線末端，車身有半列在後面：兩股沿著接進機廠的股道各延長 40 公尺，端點不是站也不接別的股道。
for (const {main, way, geometry: [a, b]} of source.tails) {
  const w = wayOf(String(main)), mx = Math.cos(a.lat * Math.PI / 180), t = 40 / (Math.hypot((b.lon - a.lon) * mx, b.lat - a.lat) * 111320);
  const at = w.coordinates[0][0] === a.lon ? 'unshift' : 'push'; assert(t < 1 && w.coordinates.at(at === 'push' ? -1 : 0)[1] === a.lat);
  w.nodes[at](`beitun-tail:${way}`); w.coordinates[at]([a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t]);
}
function stopOpposite(name, wayId) { // 對向停車點投影到這一股，插成停車節點
  const other = pack.paths[idOf(out, name, out.stationNames[out.stationNames.indexOf(name) + 1])].from;
  const p = pack.ways.find(w => w.nodes.includes(other)).coordinates[pack.ways.find(w => w.nodes.includes(other)).nodes.indexOf(other)];
  const w = wayOf(wayId), mx = Math.cos(p[1] * Math.PI / 180); let best = null;
  for (let i = 1; i < w.coordinates.length; i++) {
    const a = w.coordinates[i - 1], b = w.coordinates[i], dx = (b[0] - a[0]) * mx, dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * mx * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy))), c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const m = Math.hypot((c[0] - p[0]) * mx, c[1] - p[1]) * 111320; if (!best || m < best.m) best = {m, i, t, c};
  }
  assert(best.m > 3 && best.m < 15, `${name} 兩股相距 ${best.m} m`);
  const id = `metro-stop:${wayId}:${best.i - 1}:${Math.round(best.t * 1e8)}`;
  w.nodes.splice(best.i, 0, id); w.coordinates.splice(best.i, 0, best.c); pack.nodeTags[id] = {...pack.nodeTags[other]};
  return id;
}
const north = '647135863', siwei = stopOpposite('四維國小', north), songzhu = stopOpposite('松竹', north);
const A = '4963787352', B = '14493983310', jiusheOut = '5731645673', jiusheBack = '5730724648'; // OSM stop_position：北屯總站兩股、舊社兩股
for (const [id, name] of [[A, '北屯總站'], [B, '北屯總站'], [jiusheOut, '舊社'], [jiusheBack, '舊社']]) pack.nodeTags[id] = {railway: 'stop', public_transport: 'stop_position', name};
const songzhuOut = pack.paths[idOf(out, '松竹', '四維國小')].from, wenxin = pack.paths[idOf(back, '文心崇德', '四維國小')].from;
const plan = new Map([
  [idOf(out, '北屯總站', '舊社'), [['506697304', A, '4963787360'], ['1594772893', '4963787360', '4963787353'], ['1221899431', '4963787353', '4963787379'], ['1594772898', '4963787379', '4963787380'], ['110666051', '4963787380', jiusheOut]]],
  [idOf(out, '舊社', '松竹'), [['110666051', jiusheOut, '5730724645'], ['647135864', '5730724645', songzhuOut]]],
  [idOf(back, '文心崇德', '四維國小'), [[north, wenxin, siwei]]],
  [idOf(back, '四維國小', '松竹'), [[north, siwei, songzhu]]],
  [idOf(back, '松竹', '舊社'), [[north, songzhu, '2347034455'], ['506314055', '2347034455', jiusheBack]]],
  [idOf(back, '舊社', '北屯總站'), [['506314055', jiusheBack, '4960885999'], ['1594772897', '4960885999', '4428739716'], ['1594772899', '4428739716', '4960886006'], ['1594772900', '4960886006', '14493983324'], ['506832156', '14493983324', B]]],
]);
for (const [id, old] of steps) {
  const walk = plan.get(id) || old, p = pack.paths[id];
  p.walk = walk.map(([wayId, from, to]) => { const wi = pack.ways.findIndex(w => w.id === wayId), a = pack.ways[wi].nodes.indexOf(from), b = pack.ways[wi].nodes.indexOf(to); assert(a >= 0 && b >= 0 && a !== b, `${wayId} ${from} ${to}`); return [wi, a < b ? a : a - 1, b - a]; });
  if (plan.has(id)) { p.from = walk[0][1]; p.to = walk.at(-1)[2]; }
}
const runtime = createRouteRuntime({...pack, ways: pack.ways.map(w => ({...w}))});
for (const route of [out, back]) route.pathIds.forEach((id, i) => {
  const u = runtime.unfold(id), p = pack.paths[id]; assert.equal(u.nodeIds[0], p.from); assert.equal(u.nodeIds.at(-1), p.to);
  if (i) assert.equal(pack.paths[route.pathIds[i - 1]].to, p.from, route.stationNames[i]);
  if (plan.has(id)) { console.log(route.direction, route.stationNames[i], '→', route.stationNames[i + 1], Math.round(p.lengthM), '→', Math.round(u.path.length), 'm'); p.lengthM = u.path.length; }
});
pack.extensions = [...(pack.extensions || []), {name: '台中捷運北屯總站—四維國小第二股', source: 'OpenStreetMap / Overpass', snapshot: 'scripts/fixtures/beitun-osm-1229.json', date: '2026-12-29', ways: source.elements.map(w => String(w.id)), note: '依共用來源節點接續；松竹、四維國小往北屯的停車點取對向的正對面。'}];
fs.writeFileSync(file, JSON.stringify(pack));
