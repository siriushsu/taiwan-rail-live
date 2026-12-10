// 舊地景（station-layer：Blender 站房＋OpenFreeMap 3D 建物）聖誕廣場大樹 × 3D 建物 相交量測（無視窗 Chrome，一次一支）。
// 用法：TREE=before|after [BASE=<sha>] [SHOT=1] node prototypes/xmas-outfit/tree-scan-old.mjs [站房 id …]（不給＝MAP_STATIONS 裡舊地景有模型的 12 座）
//   before：/rail-3d/xmas-stations.js、/rail-3d/station-layer.js 換成 git BASE（預設 f9fb3ea57）那一版；after：工作樹
// 每座：跳到站區鏡頭（夜 19:30）、等 3D 與建物圖磚、等樹掛上，量：
//   樹：站房 scene 裡 xmas-station 網格貼地（z＜0.05）的頂點＝花台，中心＝樹心，15 公尺內最遠一點＝樹冠半徑（公尺，+x 東 +y 北，原點＝站房錨點）。
//   建物：畫得出來的 3D 建物＝openmaptiles building 分件（去掉被站房遮罩藏起來的 feature id）＋ station-building-remainders（重畫回去的分件），
//         經緯度換成同一個公尺座標；樹冠圓碰到外框（自己寫的點到線段距離＋繞數法，不用產品的函式）＝相交。
//   鐵軌（openmaptiles rail／transit，不是隧道）：樹冠伸到離中心線 1 公尺內；車道（不是高架、隧道）：樹心落在依等級估的路面半寬內。
// 輸出 tmp/xmas-web-1209/tree/scan-old-<TREE>.json；SHOT=1 另存 old-<id>-<TREE>.png；LOOK=1 另存對準樹的近照 old-look-<id>-<TREE>.png。離開碼：建物、鐵軌、車道任一有＝1。
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {stationCatalog} from '../../rail-3d/station-catalog.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)),ROOT = path.resolve(HERE,'../..'),OUT = path.join(ROOT,'tmp/xmas-web-1209/tree'),MODE = process.env.TREE || 'after';
const BASE_SHA = process.env.BASE || 'f9fb3ea57';mkdirSync(OUT,{recursive:true});
const OVERLAY = MODE === 'before' ? Object.fromEntries(['rail-3d/xmas-stations.js','rail-3d/station-layer.js'].map(p => ['/' + p,execFileSync('git',['-C',ROOT,'show',`${BASE_SHA}:${p}`])])) : {};
const src = readFileSync(path.join(ROOT,'rail-3d/xmas-stations.js'),'utf8'),MAP = Object.keys(Function(`return ${/export const MAP_STATIONS = (\{[\s\S]*?\n\});/.exec(src)[1]}`)());
const ids = process.argv.slice(2).length ? process.argv.slice(2) : MAP.filter(id => stationCatalog.some(c => c.id === id));   // 舊地景只有站區鏡頭（有 Blender 模型）的那幾座
const ITEMS = ['tra','metro','thsr','forest'].flatMap(s => [`xmas-train-${s}`,`xmas-station-${s}`]);
const MIME = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.wasm':'application/wasm','.glb':'model/gltf-binary','.bin':'application/octet-stream','.pbf':'application/x-protobuf','.woff2':'font/woff2','.geojson':'application/json'};
const server = createServer(async (req,res) => {
 const u = new URL(req.url,'http://x'),pn = decodeURIComponent(u.pathname);
 if (pn.startsWith('/__landscape_tiles/')) {
  try {const r = await fetch('https://tiles.railisland.tw/' + u.pathname.slice('/__landscape_tiles/'.length) + u.search);res.statusCode = r.status;res.setHeader('content-type',r.headers.get('content-type') || 'application/octet-stream');return res.end(Buffer.from(await r.arrayBuffer()));}
  catch {res.statusCode = 502;return res.end('bad gateway');}
 }
 if (pn.startsWith('/api/')) {res.statusCode = 503;res.setHeader('content-type','application/json');return res.end('{}');}
 if (OVERLAY[pn]) {res.setHeader('content-type','text/javascript');res.setHeader('cache-control','no-store');return res.end(OVERLAY[pn]);}
 let fp = path.join(ROOT,pn);if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp,'index.html');
 if (!path.resolve(fp).startsWith(ROOT) || !existsSync(fp)) {res.statusCode = 404;return res.end('nf');}
 res.setHeader('content-type',MIME[path.extname(fp)] || 'application/octet-stream');res.setHeader('cache-control','no-store');res.end(readFileSync(fp));
});
await new Promise((ok,no) => {server.once('error',no);server.listen(0,'127.0.0.1',ok);});
const BASE = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({channel:'chrome',headless:true});
const rows = [],errors = [];let rc = 0;
// 頁面裡跑：這座站房的樹與畫得出來的 3D 建物
async function measure(id) {
 const L = window.railIslandIntegration?.renderer?.getStations?.(),model = L?.getModel(id);if (!model) return {id,error:'沒有站房模型'};
 const mesh = model.parent?.children.find(o => o.name === 'xmas-station');if (!mesh) return {id,error:'沒有聖誕裝飾'};
 const {buildingCatalog} = await import('/rail-3d/blender-buildings.js'),meta = (await buildingCatalog()).find(x => x.meta.id === id)?.meta;
 const ML = globalThis.maplibregl,A = ML.MercatorCoordinate.fromLngLat(meta.anchor,0),s = A.meterInMercatorCoordinateUnits();
 const toM = ([lng,lat]) => {const m = ML.MercatorCoordinate.fromLngLat([lng,lat],0);return [(m.x - A.x) / s,-(m.y - A.y) / s];};
 const pos = mesh.geometry.getAttribute('position');let x0 = Infinity,y0 = Infinity,x1 = -Infinity,y1 = -Infinity;
 for (let i = 0;i < pos.count;i++) if (pos.getZ(i) < .05) {const x = pos.getX(i),y = pos.getY(i);x0 = Math.min(x0,x);x1 = Math.max(x1,x);y0 = Math.min(y0,y);y1 = Math.max(y1,y);}
 if (!(x1 >= x0)) return {id,tree:false};
 const px = (x0 + x1) / 2 + mesh.position.x,py = (y0 + y1) / 2 + mesh.position.y;let r = 0,h = 0;
 for (let i = 0;i < pos.count;i++) {const d = Math.hypot(pos.getX(i) + mesh.position.x - px,pos.getY(i) + mesh.position.y - py);if (d < 15) {r = Math.max(r,d);h = Math.max(h,pos.getZ(i));}}
 const hidden = new Set(L.entries.flatMap(e => e.excludedFeatureIds || [])),polys = [];
 const take = (f,tag) => {const g = f.geometry,list = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];for (const p of list) polys.push({tag,id:f.id ?? f.properties?.station_original_id,h:f.properties?.render_height,rings:p.map(ring => ring.map(toM))});};
 for (const f of M.raw.querySourceFeatures('openmaptiles',{sourceLayer:'building'})) if (!hidden.has(f.id)) take(f,'building');
 if (M.raw.getSource('station-building-remainders')) for (const f of M.raw.querySourceFeatures('station-building-remainders')) take(f,'remainder');
 const segD = (x,y,a,b) => {const dx = b[0] - a[0],dy = b[1] - a[1],L2 = dx * dx + dy * dy,t = L2 > 0 ? Math.min(1,Math.max(0,((x - a[0]) * dx + (y - a[1]) * dy) / L2)) : 0;return Math.hypot(a[0] + t * dx - x,a[1] + t * dy - y);};
 const wind = (ring,x,y) => {let w = 0;for (let i = 0;i < ring.length;i++) {const a = ring[i],b = ring[(i + 1) % ring.length],c = (b[0] - a[0]) * (y - a[1]) - (x - a[0]) * (b[1] - a[1]);if (a[1] <= y) {if (b[1] > y && c > 0) w++;} else if (b[1] <= y && c < 0) w--;}return w !== 0;};
 const hits = [],seen = new Set();
 for (const p of polys) {
  let d = Infinity;for (const ring of p.rings) for (let i = 0;i < ring.length;i++) d = Math.min(d,segD(px,py,ring[i],ring[(i + 1) % ring.length]));
  if (wind(p.rings[0],px,py) && !p.rings.slice(1).some(ring => wind(ring,px,py))) d = -d;
  const key = p.tag + p.id + JSON.stringify(p.rings[0][0]);if (d < r && !seen.has(key)) {seen.add(key);hits.push({tag:p.tag,id:p.id,h:p.h,gap:+(d - r).toFixed(2)});}
 }
 // 鐵軌（openmaptiles rail／transit，不是隧道）：樹冠伸到離中心線 1 公尺內；車道（不是高架、隧道）：樹心落在估計路面半寬內（主幹 8、次要 7、三級 6、巷道 4、服務 3…）
 const HALF = {motorway:12,trunk:10,primary:8,secondary:7,tertiary:6,minor:4,service:3},onRail = [],onRoad = [];
 for (const f of M.raw.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'})) {
  const q = f.properties || {},rail = q.class === 'rail' || q.class === 'transit';if (q.brunnel === 'tunnel' || (!rail && (HALF[q.class] == null || q.brunnel === 'bridge'))) continue;
  const g = f.geometry,parts = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];let d = Infinity;
  for (const c of parts) for (let i = 1;i < c.length;i++) d = Math.min(d,segD(px,py,toM(c[i - 1]),toM(c[i])));
  if (rail ? d < r + 1 : d < HALF[q.class]) (rail ? onRail : onRoad).push({cls:q.class,d:+d.toFixed(2)});
 }
 return {id,tree:true,px:+px.toFixed(2),py:+py.toFixed(2),r:+r.toFixed(2),h:+h.toFixed(2),buildings:polys.length,hidden:hidden.size,hits,onRail,onRoad};
}
try {
 const page = await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1,locale:'zh-TW',timezoneId:'Asia/Taipei'});
 page.on('pageerror',e => errors.push(e.message));
 await page.addInitScript(() => {localStorage.setItem('trainmap-howto-seen','1');});
 const c0 = stationCatalog.find(c => c.id === ids[0]);
 await page.goto(`${BASE}?map=landscape&landscape=old&g=all&scene=3d&lang=zh-TW&ls.auto=0&sun=on&t=19:30&at=${c0.center[1]},${c0.center[0]}&z=${c0.zoom}`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && typeof M !== 'undefined' && !!M?.raw,null,{timeout:90000});
 await page.evaluate(items => {state.playing = false;try {clearFollow();} catch {}globalThis.railIslandOutfitItems = () => items.map(item => ({item}));},ITEMS);
 for (const id of ids) {
  const c = stationCatalog.find(c => c.id === id);if (!c) {errors.push('沒有鏡頭：' + id);continue;}
  await page.evaluate(c => M.raw.jumpTo({center:c.center,zoom:c.zoom,pitch:c.pitch,bearing:c.bearing}),c);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.railIslandIntegration?.renderer && !window.railIslandIntegration.loading,null,{timeout:120000}).catch(() => errors.push(id + ': 3D 等不完'));
  // 等站房模型、建物圖磚、樹都到：最多 30 秒，每 .5 秒看一次
  let got = null;
  for (let i = 0;i < 60;i++) {
   await page.evaluate(() => {window.railIslandIntegration?.renderer?.getStations?.()?.refresh?.();M.raw.triggerRepaint();});
   const ok = await page.evaluate(id => !!window.railIslandIntegration?.renderer?.getStations?.()?.getModel(id)?.parent?.children.some(o => o.name === 'xmas-station') && M.raw.isSourceLoaded('openmaptiles'),id).catch(() => false);
   if (ok && i >= 6) break;await page.waitForTimeout(500);
  }
  await page.waitForTimeout(2000);
  got = await page.evaluate(measure,id).catch(e => ({id,error:e.message}));rows.push(got);
  console.log(id,got.error || (got.tree ? `樹 ${got.h}m r ${got.r}，建物 ${got.buildings}（藏 ${got.hidden}），相交 ${got.hits.length}，鐵軌 ${got.onRail.length}，車道 ${got.onRoad.length}` : '沒有樹'));
  for (const hh of got.hits || []) console.log('   ',hh.tag,hh.id,'高',hh.h,'gap',hh.gap);
  if (process.env.SHOT) {await page.evaluate(() => M.raw.triggerRepaint());await page.waitForTimeout(600);await page.locator('#map').screenshot({path:path.join(OUT,`old-${id}-${MODE}.png`)});}
  // LOOK=1：再把鏡頭對準樹（zoom 18.6、俯角 50、方位照站區鏡頭）拍一張近照 old-look-<id>-<TREE>.png
  if (process.env.LOOK && got.tree) {
   await page.evaluate(async ([id,px,py,b]) => {const {buildingCatalog} = await import('/rail-3d/blender-buildings.js'),meta = (await buildingCatalog()).find(x => x.meta.id === id).meta,ML = globalThis.maplibregl;
    const A = ML.MercatorCoordinate.fromLngLat(meta.anchor,0),s = A.meterInMercatorCoordinateUnits(),ll = new ML.MercatorCoordinate(A.x + px * s,A.y - py * s,0).toLngLat();
    M.raw.jumpTo({center:[ll.lng,ll.lat],zoom:18.6,pitch:50,bearing:b});},[id,got.px,got.py,c.bearing || 0]);
   await page.waitForTimeout(2500);for (let i = 0;i < 6;i++) {await page.evaluate(() => {window.railIslandIntegration?.renderer?.getStations?.()?.refresh?.();M.raw.triggerRepaint();});await page.waitForTimeout(500);}
   await page.locator('#map').screenshot({path:path.join(OUT,`old-look-${id}-${MODE}.png`)});
  }
 }
} catch (e) {console.error('FAIL',e.message);rc = 1;} finally {await browser.close();server.close();}
const hits = rows.reduce((n,r) => n + (r.hits?.length || 0),0),rail = rows.filter(r => r.onRail?.length).length,road = rows.filter(r => r.onRoad?.length).length;
writeFileSync(path.join(OUT,`scan-old-${MODE}.json`),JSON.stringify({mode:MODE,base:MODE === 'before' ? BASE_SHA : 'worktree',at:new Date().toISOString(),errors:errors.slice(0,20),rows},null,1));
console.log(`old ${MODE}：站房 ${rows.length}、有樹 ${rows.filter(r => r.tree).length}、樹冠×3D 建物相交 ${hits}、樹冠壓到鐵軌 ${rail} 棵、樹心在車道上 ${road} 棵、錯誤 ${errors.length}`);if (errors.length) console.log(JSON.stringify(errors.slice(0,6)));
process.exit(rc || (hits + rail + road ? 1 : 0));
