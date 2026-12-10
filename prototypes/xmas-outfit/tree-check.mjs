// 聖誕廣場大樹 × 地景建物 相交檢查（不用產品的 circleHitsRing／blocked，自己抓 buildings.json、自己算距離）。
// 用法：node prototypes/xmas-outfit/tree-check.mjs [before|after]   （讀 tmp/xmas-web-1209/tree/scan-<模式>.json，tree-scan.mjs 產的）
// 判準：樹冠圓（網格量出來的樹心與最遠一點，不含餘裕）跟建物外框（buildings.json 每棟的外環，扣掉內環）有重疊＝相交；
//       站房、地標網格的相交由 tree-scan.mjs 在頁面裡量，這裡照抄進來分開數。另外列出「離建物不到 2 公尺」（貼太近）。
// 建物外框：https://tiles.railisland.tw/<圖磚>/buildings.json?v=<頁面當時那一格的版本>，存在 tmp/xmas-web-1209/tree/bcache/；
//           座標是圖磚內公尺，加上 圖磚號×1280 換成 TWD97。樹所在那一格與周圍八格都比。
// 另外量：樹心（花台中心）落在車道（roads.json 車走的路、不是高架）路面半寬內、樹冠伸到離鐵軌（rails.json，不是隧道）中心線 1 公尺內。
// 離開碼：建物、站房、車道、鐵軌任一有＝1，都沒有＝0。
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),DIR = path.join(ROOT,'tmp/xmas-web-1209/tree'),CACHE = path.join(DIR,'bcache');
const MODE = process.argv[2] || 'after',scan = JSON.parse(readFileSync(path.join(DIR,`scan-${MODE}.json`),'utf8')),T = scan.tiles.T || 1280;
mkdirSync(CACHE,{recursive:true});
async function buildingsOf(id) {
 const v = scan.tiles[id],f = path.join(CACHE,`${id}-${v ?? 'nov'}.json`);
 if (existsSync(f)) return JSON.parse(readFileSync(f,'utf8'));
 const r = await fetch(`https://tiles.railisland.tw/${id}/buildings.json${v != null ? '?v=' + v : ''}`);
 const list = r.ok ? await r.json() : [];writeFileSync(f,JSON.stringify(list));return list;
}
// 點到多邊形邊的最短距離；點在外環裡（繞數法）且不在任何內環裡＝在建物裡（距離記負）
function dist(rings,x,y) {
 let d = Infinity;const wind = ring => {let w = 0;for (let i = 0;i < ring.length;i++) {const [ax,ay] = ring[i],[bx,by] = ring[(i + 1) % ring.length];const c = (bx - ax) * (y - ay) - (x - ax) * (by - ay);if (ay <= y) {if (by > y && c > 0) w++;} else if (by <= y && c < 0) w--;}return w !== 0;};
 for (const ring of rings) for (let i = 0;i < ring.length;i++) {
  const [ax,ay] = ring[i],[bx,by] = ring[(i + 1) % ring.length],dx = bx - ax,dy = by - ay,L = dx * dx + dy * dy;
  const t = L > 0 ? Math.min(1,Math.max(0,((x - ax) * dx + (y - ay) * dy) / L)) : 0;d = Math.min(d,Math.hypot(ax + t * dx - x,ay + t * dy - y));
 }
 return wind(rings[0]) && !rings.slice(1).some(wind) ? -d : d;
}
async function tileJson(id,name) {
 const v = scan.tiles[id],f = path.join(CACHE,`${id}-${name}-${v ?? 'nov'}.json`);
 if (existsSync(f)) return JSON.parse(readFileSync(f,'utf8'));
 const r = await fetch(`https://tiles.railisland.tw/${id}/${name}.json${v != null ? '?v=' + v : ''}`);
 const j = r.ok ? await r.json() : null;writeFileSync(f,JSON.stringify(j));return j;
}
const segDist = (x,y,[ax,ay],[bx,by]) => {const dx = bx - ax,dy = by - ay,L = dx * dx + dy * dy,t = L > 0 ? Math.min(1,Math.max(0,((x - ax) * dx + (y - ay) * dy) / L)) : 0;return Math.hypot(ax + t * dx - x,ay + t * dy - y);};
// 車道（roads.json，cls 是車走的路、不是高架）：樹心（花台）落在路面半寬內＝種在馬路上；鐵軌（rails.json tracks，kind 2＝隧道不算）：樹冠伸到離軌道中心線 1 公尺內（車身半寬約 1.7）
const CAR = new Set(['motorway','trunk','primary','secondary','tertiary','residential','unclassified','service','living_street','unknown']);
const onRoad = [],onRail = [];
const hits = [],near = [],station = [],own = [],trees = scan.trees.filter(t => t.tree);
for (const t of trees) {
 for (let i = t.ti - 1;i <= t.ti + 1;i++) for (let j = t.tj - 1;j <= t.tj + 1;j++) {
  const id = `E${i}_N${j}`;if (!(id in scan.tiles)) continue;
  const ox = i * T,oy = j * T,x = t.E - ox,y = t.N - oy;if (x < -50 || y < -50 || x > T + 50 || y > T + 50) continue;
  for (const r of (await tileJson(id,'roads'))?.roads || []) {
   if (!CAR.has(r.cls) || r.bridge || !r.pts || r.pts.length < 2) continue;
   let d = Infinity;for (let k = 1;k < r.pts.length;k++) d = Math.min(d,segDist(x,y,r.pts[k - 1],r.pts[k]));
   if (d < r.w / 2) onRoad.push({station:t.id,seenAt:t.seenAt,treeH:+t.h.toFixed(1),cls:r.cls,w:r.w,d:+d.toFixed(2)});
  }
  for (const tr of (await tileJson(id,'rails'))?.tracks || []) {
   const p = tr.p || [];let d = Infinity;
   if (tr.kind !== 2) for (let k = 4;k + 1 < p.length;k += 4) d = Math.min(d,segDist(x,y,[p[k - 4],p[k - 3]],[p[k],p[k + 1]]));
   if (d < t.r + 1) onRail.push({station:t.id,seenAt:t.seenAt,treeH:+t.h.toFixed(1),track:tr.name || tr.way,elevated:!!tr.elevated,d:+d.toFixed(2)});
  }
 }
 for (let i = t.ti - 1;i <= t.ti + 1;i++) for (let j = t.tj - 1;j <= t.tj + 1;j++) {
  const id = `E${i}_N${j}`;if (!(id in scan.tiles)) continue;   // 頁面沒載的格子（不在索引或沒進畫面）不比
  for (const b of await buildingsOf(id)) {
   const rings = (b.rings || []).filter(r => r.length >= 3).map(r => r.map(p => [p[0] + i * T,p[1] + j * T]));if (!rings.length) continue;
   const d = dist(rings,t.E,t.N),row = {station:t.id,seenAt:t.seenAt,tile:t.tile,treeH:+t.h.toFixed(1),r:t.r,E:t.E,N:t.N,building:b.id,btile:id,type:b.type,floors:b.floors,h:b.h,style:b.style,floorsFrom:b.floorsFrom,gap:+(d - t.r).toFixed(2)};
   if (d < t.r) hits.push(row);else if (d < t.r + 2) near.push(row);
  }
 }
 for (const s of t.stationHits || []) (s.own ? own : station).push({station:t.id,seenAt:t.seenAt,treeH:+t.h.toFixed(1),r:t.r,other:s.id,lm:s.lm,tris:s.tris,minD:s.minD});
}
// 產品自己回報的樹位（report.treeAt，修後版才有）跟網格量出來的差多少：座標換算一致性的旁證
const off = trees.filter(t => t.repAt).map(t => Math.hypot(t.repAt[0] - t.E,t.repAt[1] - t.N));
const res = {mode:MODE,scannedAt:scan.at,decorations:scan.trees.length,trees:trees.length,buildingHits:hits.length,stationHits:station.length,ownStationHits:own.length,within2m:near.length,onRoad:onRoad.length,onRail:onRail.length,
 reportVsMesh:off.length ? {n:off.length,max:+Math.max(...off).toFixed(2)} : null,hits,station,own,near,onRoad,onRail};
writeFileSync(path.join(DIR,`check-${MODE}.json`),JSON.stringify(res,null,1));
console.log(`${MODE}：裝飾 ${res.decorations}、有樹 ${res.trees}；樹冠×建物外框相交 ${hits.length}、×別座站房／地標 ${station.length}、×自己的站房 ${own.length}；離建物不到 2 公尺 ${near.length}`);
if (res.reportVsMesh) console.log('產品回報樹位 vs 網格量測 最大差',res.reportVsMesh.max,'公尺（',res.reportVsMesh.n,'棵）');
for (const h of hits) console.log('  建物',h.station,'@',h.seenAt,'樹',h.treeH,'m r',h.r,'→',h.building,h.type,h.floors + 'F',h.h + 'm','gap',h.gap);
for (const h of station) console.log('  站房',h.station,'@',h.seenAt,'樹',h.treeH,'m →',h.other,h.lm ? '(地標)' : '','三角形',h.tris,'最近',h.minD);
console.log(`樹心在車道上 ${onRoad.length}、樹冠壓到鐵軌 ${onRail.length}`);
for (const h of onRoad) console.log('  車道',h.station,'@',h.seenAt,'樹',h.treeH,'m',h.cls,'寬',h.w,'離中心線',h.d);
for (const h of onRail) console.log('  軌道',h.station,'@',h.seenAt,'樹',h.treeH,'m',h.track,h.elevated ? '高架' : '','離中心線',h.d);
for (const h of own) console.log('  自己',h.station,'@',h.seenAt,'樹',h.treeH,'m 三角形',h.tris,'最近',h.minD);
process.exit(hits.length + station.length + onRoad.length + onRail.length ? 1 : 0);
