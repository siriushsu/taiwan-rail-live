// 聖誕換裝車站（兌換品）在新地景：站房是地景圖磚自己的模型（engine 的 stationGroup：頂點 z 朝上、rotation.x −90° 掛在圖磚群組）。
// 樹與花圈照舊地景同一套找位置（rail-3d/xmas-stations.js decorateMapStation），用 engine 自己那份 three.js 包成網格，
// 掛在同一個圖磚群組裡：跟著圖磚載入、卸載（engine 卸圖磚時會釋放幾何），吃 engine 的光與霧。
// 有沒有買：index.html 的 railIslandOutfitItems（錢包的兌換品清單），一秒讀一次。哪座站房算哪個系統：stationSystems（地標只佈置本身是車站的）。
// 正面朝哪：站區有預設鏡頭的照鏡頭（stationCatalog 的 bearing），其餘從圖磚給的部件位置推——站房本體背對月台；
// 只有月台的小站（輕軌、高架）放在兩座月台外側（只有一座月台的不佈置）；附近沒有月台的（地下站出入口）四個方向輪流試，在旁邊種一棵小樹。
// 樹不能跟地景的建物疊在一起、不能種在馬路上或鐵軌旁：站房網格外框 160 公尺內（同一格與隔壁圖磚）的建物外框、車道、地面與高架鐵軌
// （buildings.json、roads.json、rails.json，跟 engine 同一個網址與版本）、列車的實體股道（跟圖磚的鐵軌是兩份線形）與別座站房都要避開；那幾格還沒抓到就下一格再算（抓不到的檔當成沒有東西）。
import * as THREE from './engine/vendor/three.module.js';
import * as RT from '../rail-3d/vendor/three.module.js';
import {decorateMapStation,stationSystems,circleHitsRing,modelFootprint,MAP_PLACE} from '../rail-3d/xmas-stations.js';
import {wornOutfits,createGlowMaterial} from '../rail-3d/xmas-outfit.js';
import {stationCatalog} from '../rail-3d/station-catalog.js';
import {toTM2,fromTM2} from './engine/proj/tm2.mjs';

const mean = list => [list.reduce((s,c) => s + c.center[0],0) / list.length,list.reduce((s,c) => s + c.center[1],0) / list.length];
const compass = (a,b) => (Math.atan2(a[0] - b[0],a[1] - b[1]) * 180 / Math.PI + 360) % 360;   // 從 b 看 a 的方位角（度，北 0、東 90）
// 部件的 center 是圖磚內的公尺（東、北，原點在圖磚西南角）＝圖磚群組轉成 z 朝上之後的座標。
function orient(tile,st) {
 const bearing = stationCatalog.find(c => c.id === st.id)?.bearing,parts = Object.entries(st.comp || {}).filter(([,c]) => c.center);
 const rail = parts.filter(([,c]) => c.rail).map(([,c]) => c),own = parts.filter(([,c]) => !c.rail);
 // 站房本體：main／station 那一塊；地下站的出入口散在好幾條街上，平均會落在馬路中間，取第一個出口
 const body = own.find(([n]) => n === 'main' || n === 'station') || own[0],center = body ? body[1].center : null;
 if (Number.isFinite(bearing)) return {bearing,center};
 // 站房本體沒有自己的月台（地標組的站房）：借同一格圖磚 80 公尺內別座的月台
 const near = rail.length || !center ? rail : [...tile.stations].flatMap(o => Object.values(o.comp || {})).filter(c => c.rail && c.center && Math.hypot(c.center[0] - center[0],c.center[1] - center[1]) < 80);
 if (center && near.length) return {front:compass(center,mean(near)),center,wreath:true};
 if (!center && rail.length >= 2) {const [a,b] = rail;return {front:compass(a.center,b.center),center:a.center,wreath:false};}
 return center ? {front:null,center,wreath:false,small:true} : null;   // 附近沒有月台＝地下站的出入口：小樹；只有一座月台：看不出軌道在哪一側，不佈置
}
// 樹圍（已多留 2 公尺）離軌道中心線至少再留多少：合計 3.5 公尺，遠一點看時車身最多加寬兩倍（readability.js），半寬約 3.4 公尺也碰不到樹。
const RAIL_GAP = 1.5;
// 列車實際會走的地面股道（台鐵、高鐵、林鐵的實體股道，rail-3d/physical）：離 [經度,緯度] radius 公尺內的線段 [[經度,緯度],[經度,緯度]]，隧道不算。
// 資料還沒載到回 null。
const trackBoxes = new WeakMap();
function tracksNear([lng,lat],radius) {
 const g = globalThis.railIslandPhysical?.geometry;if (!g?.wayById) return null;
 const dx = radius / (111320 * Math.cos(lat * Math.PI / 180)),dy = radius / 110540,out = [];
 const far = (x0,y0,x1,y1) => x0 > lng + dx || x1 < lng - dx || y0 > lat + dy || y1 < lat - dy;
 for (const w of g.wayById.values()) {
  const c = w.coordinates;let b = trackBoxes.get(c);
  if (!b) {b = [Infinity,Infinity,-Infinity,-Infinity];for (const [x,y] of c) {b[0] = Math.min(b[0],x);b[1] = Math.min(b[1],y);b[2] = Math.max(b[2],x);b[3] = Math.max(b[3],y);}trackBoxes.set(c,b);}
  if (far(...b) || g.levelAt(w.id,0).kind === 'tunnel') continue;
  for (let i = 1;i < c.length;i++) {const p = c[i - 1],q = c[i];if (!far(Math.min(p[0],q[0]),Math.min(p[1],q[1]),Math.max(p[0],q[0]),Math.max(p[1],q[1]))) out.push([p,q]);}
 }
 return out;
}
// 花圈盤面離軌道中心線至少留這麼多（同上：放大兩倍的車身半寬 3.4 公尺）；高度只看軌面下 1 公尺（道床、橋面）到上 5.5 公尺（車身與電車線），掛在高架橋下或跨站天橋上的不算卡到。
const WREATH_GAP = 3.5,TRACK_LOW = 1,TRACK_HIGH = 5.5;
const REACH = 160;   // 樹最遠種在站房網格外框外約 130 公尺（30 公尺的樹往外 2 倍）＋樹圍
export function createLandscapeXmas(api,{data = null} = {}) {
 const material = createGlowMaterial(THREE),built = new WeakMap(),toZup = new RT.Matrix4().makeRotationX(Math.PI / 2);
 let wornAt = -Infinity,owned = null,trackWait = null;
 // 每格圖磚要避開的東西（圖磚內公尺，跟 frame 同一個座標）：建物外框 [{ring,x0,y0,x1,y1}]，車道與鐵軌的線段 [{a,b,hw,rail,z,x0,y0,x1,y1}]（z＝圖磚鐵軌兩端的軌面高）。
 // 跟 engine 同網址與版本抓 buildings.json、roads.json、rails.json；抓的時候是 Promise，抓完換成 {b,s}；抓不到的檔當成沒有東西。
 const footprints = new Map(),T = api.TILE_M;
 const CAR = new Set(['motorway','trunk','primary','secondary','tertiary','residential','unclassified','service','living_street','unknown']);   // 車走的路（人行道、步道、階梯、自行車道不算）
 const seg = (a,b,hw,rail,z = null) => ({a,b,hw,rail,z,x0:Math.min(a[0],b[0]),y0:Math.min(a[1],b[1]),x1:Math.max(a[0],b[0]),y1:Math.max(a[1],b[1])});
 function footprintsOf(id) {
  let f = footprints.get(id);if (f) return f.then ? null : f;
  const v = api.tiles.get(id)?.vf?.j,get = name => !data ? Promise.resolve(null) : fetch(data + id + '/' + name + '.json' + (v ? '?v=' + v : '')).then(r => r.ok ? r.json() : null).catch(() => null);
  f = Promise.all([get('buildings'),get('roads'),get('rails')]).then(([bj,rd,rl]) => {
   const b = (Array.isArray(bj) ? bj : []).flatMap(x => {const ring = x?.rings?.[0];if (!ring || ring.length < 3) return [];
    const xs = ring.map(p => p[0]),ys = ring.map(p => p[1]);return [{ring,x0:Math.min(...xs),y0:Math.min(...ys),x1:Math.max(...xs),y1:Math.max(...ys)}];});
   const s = [];
   for (const r of rd?.roads || []) if (CAR.has(r.cls) && !r.bridge && r.pts?.length > 1) for (let k = 1;k < r.pts.length;k++) s.push(seg(r.pts[k - 1],r.pts[k],(r.w || 6) / 2,false));   // 高架道路底下不擋
   for (const tk of rl?.tracks || []) if (tk.kind !== 2) {const p = tk.p || [];for (let k = 4;k + 1 < p.length;k += 4) s.push(seg([p[k - 4],p[k - 3]],[p[k],p[k + 1]],0,true,[p[k - 2],p[k + 2]]));}   // kind 2＝隧道（engine 也不畫）
   footprints.set(id,{b,s});
  }).catch(() => footprints.set(id,{b:[],s:[]}));
  footprints.set(id,f);
  return null;
 }
 // 站房網格在 frame 座標裡的外框（各網格 boundingBox 的八個角）。站房的 at（地圖錨點）不一定在站房上：捷運大安站（高架）的 at 離站體約 130 公尺。
 function frameBox(model,frame) {
  const m = new RT.Matrix4(),v = new RT.Vector3(),box = {x0:Infinity,y0:Infinity,x1:-Infinity,y1:-Infinity};model.updateMatrixWorld(true);
  model.traverse(o => {
   if (!o.isMesh || !o.geometry) return;if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();const {min,max} = o.geometry.boundingBox;
   m.multiplyMatrices(frame,new RT.Matrix4().fromArray(o.matrixWorld.elements));
   for (let k = 0;k < 8;k++) {v.set(k & 1 ? max.x : min.x,k & 2 ? max.y : min.y,k & 4 ? max.z : min.z).applyMatrix4(m);box.x0 = Math.min(box.x0,v.x);box.y0 = Math.min(box.y0,v.y);box.x1 = Math.max(box.x1,v.x);box.y1 = Math.max(box.y1,v.y);}
  });
  return box;
 }
 // 這座站房周圍要避開的東西：{b:外框（建物、別座站房的三角形）,s:線段}；範圍＝站房網格外框往外 REACH 公尺。還有格子沒抓完回 null（這格先不佈置）。
 function obstacles(tile,st,frame,ground) {
  const box = frameBox(st.far,frame),W = {x0:box.x0 - REACH,y0:box.y0 - REACH,x1:box.x1 + REACH,y1:box.y1 + REACH},b = [],s = [];let wait = false;
  if (!(W.x1 > W.x0)) return {b,s};
  const E0 = tile.ti * T,N0 = tile.tj * T;
  for (let i = Math.floor((E0 + W.x0) / T);i <= Math.floor((E0 + W.x1) / T);i++) for (let j = Math.floor((N0 + W.y0) / T);j <= Math.floor((N0 + W.y1) / T);j++) {
   const id = `E${i}_N${j}`;if (!api.index?.tiles?.[id]) continue;
   const fp = footprintsOf(id);if (!fp) {wait = true;continue;}
   const ox = (i - tile.ti) * T,oy = (j - tile.tj) * T,near = o => o.x1 + ox > W.x0 && o.x0 + ox < W.x1 && o.y1 + oy > W.y0 && o.y0 + oy < W.y1;
   for (const o of fp.b) if (near(o)) b.push(ox || oy ? {ring:o.ring.map(p => [p[0] + ox,p[1] + oy]),x0:o.x0 + ox,y0:o.y0 + oy,x1:o.x1 + ox,y1:o.y1 + oy} : o);
   for (const o of fp.s) if (near(o)) s.push(ox || oy ? seg([o.a[0] + ox,o.a[1] + oy],[o.b[0] + ox,o.b[1] + oy],o.hw,o.rail,o.z) : o);
  }
  if (wait) return null;
  // 列車的實體股道；開頁時可能比圖磚晚到，最多等 8 秒（載不到就只照圖磚的鐵軌）
  const tracks = tracksNear(fromTM2(E0 + (W.x0 + W.x1) / 2,N0 + (W.y0 + W.y1) / 2),Math.hypot(W.x1 - W.x0,W.y1 - W.y0) / 2);
  if (!tracks && performance.now() - (trackWait ??= performance.now()) < 8000) return null;
  for (const [p,q] of tracks || []) {const a = toTM2(...p),c = toTM2(...q);s.push(seg([a[0] - E0,a[1] - N0],[c[0] - E0,c[1] - N0],0,true));}
  // 別座站房（已經載好的圖磚裡、錨點在範圍外擴 200 公尺內）：網格投影到地面的三角形
  for (const t of api.tiles.values()) if (t.state === 'ready' && t.stations) for (const o of t.stations) {
   if (o === st || !o.far) continue;const x = o.at[0] - E0,y = o.at[1] - N0;
   if (x > W.x0 - 200 && x < W.x1 + 200 && y > W.y0 - 200 && y < W.y1 + 200) b.push(...modelFootprint(o.far,frame,ground));
  }
  return {b,s};
 }
 // 點到線段的距離
 const segDist = (x,y,{a,b}) => {const dx = b[0] - a[0],dy = b[1] - a[1],L = dx * dx + dy * dy,t = L ? Math.max(0,Math.min(1,((x - a[0]) * dx + (y - a[1]) * dy) / L)) : 0;return Math.hypot(a[0] + dx * t - x,a[1] + dy * t - y);};
 // 花圈（圓心 x,y,z、外圈半徑 R、盤面沿 theta 轉正後的 x 方向）卡到的那段軌道的方位角；沒卡到回 null。實體股道沒有高度，只比圖磚的鐵軌。
 function wreathTrack(rails,x,y,z,R,theta) {
  const c = Math.cos(theta),s = -Math.sin(theta),near = R + WREATH_GAP;
  for (const o of rails) {
   if (o.x1 < x - near || o.x0 > x + near || o.y1 < y - near || o.y0 > y + near) continue;
   const dx = o.b[0] - o.a[0],dy = o.b[1] - o.a[1],L = dx * dx + dy * dy;if (!L) continue;
   for (let k = -8;k <= 8;k++) {
    const u = k / 8 * R,h = Math.sqrt(R * R - u * u),px = x + c * u,py = y + s * u;
    const t = Math.max(0,Math.min(1,((px - o.a[0]) * dx + (py - o.a[1]) * dy) / L)),top = o.z[0] + (o.z[1] - o.z[0]) * t;
    if (z + h > top - TRACK_LOW && z - h < top + TRACK_HIGH && Math.hypot(o.a[0] + dx * t - px,o.a[1] + dy * t - py) < WREATH_GAP) return (Math.atan2(dx,dy) * 180 / Math.PI + 360) % 360;
   }
  }
  return null;
 }
 // 圖磚群組的座標（y 朝上、−z 朝北）→ 公尺、z 朝上；地面高照 engine 的 groundAt 換到同一個座標。
 function build(tile,st) {
  tile.group.updateMatrixWorld(true);
  const inv = new RT.Matrix4().fromArray(tile.group.matrixWorld.elements).invert(),frame = toZup.clone().multiply(inv);
  const [e,n] = st.at,g = new RT.Vector3(e - api.origin.e,api.groundAt(e,n),-(n - api.origin.n)).applyMatrix4(inv);
  if (!Number.isFinite(g.y)) return null;
  const o = orient(tile,st);if (!o) return false;
  const ob = obstacles(tile,st,frame,g.y);if (!ob) return null;
  // 樹圍（r）碰到建物外框；花台（樹心 th×2.2/10.9 公尺內）壓到車道；樹圍離鐵軌中心線不到 RAIL_GAP 公尺
  const blocked = (x,y,r,th) => {const pot = th * 2.2 / 10.9;
   return ob.b.some(b => b.x1 > x - r && b.x0 < x + r && b.y1 > y - r && b.y0 < y + r && circleHitsRing(b.ring,x,y,r))
    || ob.s.some(o => {const w = o.rail ? r + RAIL_GAP : o.hw + pot;return o.x1 > x - w && o.x0 < x + w && o.y1 > y - w && o.y0 < y + w && segDist(x,y,o) < w;});};
  // 個別站房的覆寫（MAP_PLACE，例：新竹的正面朝向）優先於從月台推的朝向；web 裡那幾項只給新地景，蓋過外層同名的。
  const fix = MAP_PLACE[st.id],web = fix?.web,want = web?.front ?? fix?.front,fronts = o.bearing != null ? [null] : want != null ? [want] : o.front != null ? [o.front] : [180,0,90,270];
  const rails = ob.s.filter(o => o.z),onTrack = (...a) => wreathTrack(rails,...a);
  const dress = (front,more,center = o.center) => decorateMapStation(st.far,{id:st.id,bearing:o.bearing,place:front == null ? web && {...fix,...web} : {wreath:o.wreath,small:o.small,...fix,...web,front,...more},frame,ground:g.y,center,blocked,onTrack});
  let geometry = null,report = null,hung = null;
  for (const front of fronts) {
   const r = dress(front);
   geometry?.dispose();geometry = r.geometry;report = r.report;if (report.tree) break;
  }
  // 推出來的正面是順著軌道的（高架站的站房偏在月台一端），花圈會卡在軌道上：樹留在原地，花圈改掛垂直軌道的兩側，先試靠近原本正面的那側；
  // 每側先對站房本體的中線、那裡沒有牆再對整座站的中線；都掛不了就不掛。
  if (report.wreathTrack != null) {
   const was = fronts[0] ?? web?.front ?? o.bearing + 180,turn = a => Math.abs(((a - was) % 360 + 540) % 360 - 180);
   const sides = [report.wreathTrack + 90,report.wreathTrack + 270].sort((a,b) => turn(a) - turn(b));
   for (const [front,center] of sides.flatMap(f => [[f,o.center],[f,null]])) {
    const r = dress(front,{tree:false,wall:true},center);
    if (r.report.wreath) {hung = r.geometry;report = {...r.report,...report};break;}
    r.geometry.dispose();
   }
  }
  const geo = new THREE.BufferGeometry();
  for (const name of ['position','normal','color','glow']) {
   const a = geometry.getAttribute(name),w = hung?.getAttribute(name);let array = a.array;
   if (w) {array = new Float32Array(w.array.length + a.array.length);array.set(w.array);array.set(a.array,w.array.length);}   // 改掛的花圈在前、樹在後（同 decorateMapStation 的順序）
   geo.setAttribute(name,new THREE.BufferAttribute(array,a.itemSize));
  }
  geo.computeBoundingSphere();geometry.dispose();hung?.dispose();
  const mesh = new THREE.Mesh(geo,material);mesh.name = 'xmas-station';mesh.userData.report = report;mesh.visible = false;mesh.rotation.x = -Math.PI / 2;mesh.position.y = g.y;tile.group.add(mesh);
  return mesh;
 }
 const shown = [];
 return {
  shown,   // 這一格看得到的裝飾網格（site.js 的列車遮擋要用）
  // 每格畫之前：有買的站房補上裝飾（每座只算一次），沒買或新地景沒在用就藏起來；燈泡照 engine 的夜色亮。
  // 回傳這一格有沒有變（新掛上或開關）：鏡頭沒動時 engine 不重畫，呼叫端要請它重畫一格。
  frame(active) {
   let changed = false;const t0 = performance.now();shown.length = 0;
   const t = performance.now();if (t - wornAt > 1000) {wornAt = t;owned = wornOutfits(globalThis.railIslandOutfitItems?.())?.station || null;}
   material.userData.glow.value = .25 + (api.night || 0) * 1.6;material.userData.time.value = t / 1000;
   for (const tile of api.tiles.values()) {
    if (tile.state !== 'ready' || !tile.stations) continue;
    for (const st of tile.stations) {
     const sys = stationSystems(st.id);if (!sys) continue;
     const want = !!active && !!owned && sys.some(s => owned.has(s));
     // 一格最多花約 6 毫秒找位置，其餘下一格再做（一次進來十幾座站房不會卡一下）；地面還沒到（groundAt 不是數字）也是下一格再試
     if (want && !built.has(st) && (!changed || performance.now() - t0 < 6)) {const m = build(tile,st);if (m !== null) built.set(st,m);if (m) changed = true;}   // false＝這座不佈置
     const mesh = built.get(st);if (mesh && mesh.visible !== want) {mesh.visible = want;changed = true;}
     if (mesh?.visible) shown.push(mesh);
    }
   }
   return changed;
  },
 };
}
