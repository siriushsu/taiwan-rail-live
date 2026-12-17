// 臺南地下化南端兩條推估銜接段的對向分離（增量版，直接改出貨的 network.json）。
// 原因與做法見 scripts/lib/tainan_south_separation.mjs；extend_tainan_underground_1017.mjs 也補了同一步。
// 這裡只改 tainan-ug-link-w 的內部節點座標、經過它的路徑長度與 extension 的紀錄，
// 其餘 ways／paths／nodeTags 逐 byte 不變。已經分離過的網路再跑一次不會改任何東西。
// 跑法：node scripts/separate_tainan_south_links_1217.mjs
// 之後重產：build_physical_display_profiles、build_rail_levels（只換進有變的 way，見 splice 那支）、
//   build_tra_track_sections、build_tra_overtake_tracks、build_data_manifest、build_data_provenance。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {makePath} from '../rail-3d/integration/train-path.js';
import {separateFromOpposing, SEP_M, TAPER_M} from './lib/tainan_south_separation.mjs';

const FILE = 'rail-3d/physical/network.json';
const raw = fs.readFileSync(FILE, 'utf8'), net = JSON.parse(raw);
assert.equal(JSON.stringify(net), raw, 'network.json 序列化方式跟 JSON.stringify 不同');
const ext = net.extensions.find(e => e.name === '臺南鐵路地下化第一階段（2026-10-17 通車）'); assert(ext, '找不到臺南地下化的 extension');
const LINK_W = 'tainan-ug-link-w', OPPOSING = ['tainan-ug-link-e', '1413211243', '161325956']; // 東側：銜接段、地下線南端、接回的地面線
const idx = new Map(net.ways.map((w, i) => [String(w.id), i]));
for (const id of [LINK_W, ...OPPOSING]) assert(idx.has(id), `網路裡沒有 ${id}`);
const LAT0 = 23, MX = 111320 * Math.cos(LAT0 * Math.PI / 180), MY = 111320; // 與 extend_tainan_underground_1017.mjs 同一個平面
const toXY = ([lon, lat]) => [(lon - 120.2) * MX, (lat - LAT0) * MY];
const toLL = ([x, y]) => [+(x / MX + 120.2).toFixed(7), +(y / MY + LAT0).toFixed(7)];
const wi = idx.get(LINK_W), link = net.ways[wi];
const r = separateFromOpposing(link.coordinates, OPPOSING.map(id => net.ways[idx.get(id)].coordinates), {toXY, toLL});
const moved = r.coordinates.filter((c, i) => c[0] !== link.coordinates[i][0] || c[1] !== link.coordinates[i][1]).length;
if (!moved) { console.log(JSON.stringify({already: true, offsetsM: r.offsetsM})); process.exit(0); }
assert.deepEqual([r.coordinates[0], r.coordinates.at(-1)], [link.coordinates[0], link.coordinates.at(-1)], '端點動了');
link.coordinates = r.coordinates;

const coordsOf = walk => walk.flatMap(([w, start, count], k) => { const way = net.ways[w], sign = Math.sign(count), out = [];
  for (let j = 0; j < Math.abs(count); j++) { const i = start + j * sign; if (!k && !j) out.push(way.coordinates[i + (sign < 0 ? 1 : 0)]); out.push(way.coordinates[i + (sign > 0 ? 1 : 0)]); } return out; });
const paths = {};
for (const [pid, p] of Object.entries(net.paths)) {
  if (!p.walk.some(([w]) => w === wi)) continue;
  const len = makePath(coordsOf(p.walk)).length; paths[pid] = [+p.lengthM.toFixed(3), +len.toFixed(3)]; p.lengthM = len;
}
const info = ext.inferredLinks[LINK_W], lengthM = makePath(link.coordinates).length;
info.lengthM = +lengthM.toFixed(1);
info.opposingSeparation = {date: '2026-12-17', minCentreM: SEP_M, taperM: TAPER_M, opposing: OPPOSING, maxShiftM: Math.max(...r.offsetsM), movedNodes: moved,
  note: '原推估線最近離東側 2.64 m（車寬 2.9 m），會車時 3D 車身互穿；不到 4 m 的地方沿法線往西推，前後 60 m 餘弦漸變，端點不動'};
fs.writeFileSync(FILE, JSON.stringify(net));
console.log(JSON.stringify({way: LINK_W, movedNodes: moved, offsetsM: r.offsetsM, iterations: r.iterations, lengthM: info.lengthM, paths}, null, 1));
