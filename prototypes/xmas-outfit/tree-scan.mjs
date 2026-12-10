// 新地景聖誕廣場大樹的位置掃描（無視窗 Chrome，一次一支）。相交判斷在 tree-check.mjs。
// 用法：TREE=before|after [BASE=<sha>] [SHOT=id,id] [LOOK=id,id] [T=19:30] node prototypes/xmas-outfit/tree-scan.mjs <站房 id> …
//   before：/rail-3d/xmas-stations.js、/landscape-web/xmas-stations.mjs 換成 git BASE（預設 f9fb3ea57，避讓之前）那一版
//   after：工作樹現在的版本
// 每個站房：鏡頭跳過去、等圖磚與裝飾蓋完，收「所有已載入圖磚」裡每一座聖誕裝飾網格。
// 樹的位置與大小不讀產品的 report，從畫出來的網格本身量：貼地（z＜0.05；花圈下緣的鈴鐺會低到 0.3）的頂點＝花台底，花台外框中心＝樹心，
// 樹心 15 公尺內的頂點＝這棵樹（花圈掛在正面牆上，離樹至少 24 公尺），最遠那一點＝樹冠半徑；再經網格的 matrixWorld 換成 TWD97。
// 同一頁另外量樹跟站房、地標網格（engine 圖磚 stations：別座站房、地標、自己）有沒有疊到：三角形投影到地面、高度跨過樹的高度範圍。
// 輸出 tmp/xmas-web-1209/tree/scan-<TREE>.json；SHOT 列到的站房另存 tree-<id>-<TREE>.png。
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {execFileSync} from 'node:child_process';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {stationCatalog} from '../../rail-3d/station-catalog.js';
import {fromTM2} from '../../landscape-web/engine/proj/tm2.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)),ROOT = path.resolve(HERE,'../..'),OUT = path.join(ROOT,'tmp/xmas-web-1209/tree'),MODE = process.env.TREE || 'after';
const BASE_SHA = process.env.BASE || 'f9fb3ea57',SHOT = new Set((process.env.SHOT || '').split(',').filter(Boolean)),HOUR = process.env.T || '19:30';
mkdirSync(OUT,{recursive:true});
const gitShow = p => execFileSync('git',['-C',ROOT,'show',`${BASE_SHA}:${p}`]);
const OVERLAY = MODE === 'before' ? Object.fromEntries(['rail-3d/xmas-stations.js','landscape-web/xmas-stations.mjs'].map(p => ['/' + p,gitShow(p)])) : {};
const ALL = JSON.parse(readFileSync(path.join(ROOT,'tmp/xmas-outfit/stations-all.json'),'utf8'));
const CAM = id => stationCatalog.find(c => c.id === id) || (s => s?.anchor && {center:s.anchor,zoom:18.3,pitch:55,bearing:0})(ALL.find(s => s.id === id));
const ids = process.argv.slice(2);if (!ids.length) throw Error('要給站房 id');
const ITEMS = ['tra','metro','thsr','forest'].flatMap(s => [`xmas-train-${s}`,`xmas-station-${s}`]);
const MIME = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.wasm':'application/wasm','.glb':'model/gltf-binary','.bin':'application/octet-stream','.pbf':'application/x-protobuf','.woff2':'font/woff2','.geojson':'application/json'};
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
const trees = new Map(),tiles = {},visits = [],errors = [];let rc = 0;
// 頁面裡跑：每座聖誕裝飾網格量出樹心、樹冠半徑、高，再量它跟站房／地標網格疊不疊。
function measure() {
 const api = window.railIslandLandscapeWeb.api(),T = api.TILE_M,O = api.origin,out = [];
 const v = {x:0,y:0,z:0},apply = (e,x,y,z) => {const w = e[3] * x + e[7] * y + e[11] * z + e[15];v.x = (e[0] * x + e[4] * y + e[8] * z + e[12]) / w;v.y = (e[1] * x + e[5] * y + e[9] * z + e[13]) / w;v.z = (e[2] * x + e[6] * y + e[10] * z + e[14]) / w;return v;};
 // 點到線段的距離、點在不在三角形裡（同號法），跟產品的 circleHitsRing／covered 分開寫
 const segD = (px,py,ax,ay,bx,by) => {const dx = bx - ax,dy = by - ay,L = dx * dx + dy * dy;let t = L > 0 ? ((px - ax) * dx + (py - ay) * dy) / L : 0;t = t < 0 ? 0 : t > 1 ? 1 : t;return Math.hypot(ax + t * dx - px,ay + t * dy - py);};
 const inTri = (px,py,a,b,c) => {const s1 = (b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0]),s2 = (c[0] - b[0]) * (py - b[1]) - (c[1] - b[1]) * (px - b[0]),s3 = (a[0] - c[0]) * (py - c[1]) - (a[1] - c[1]) * (px - c[0]);return (s1 >= 0 && s2 >= 0 && s3 >= 0) || (s1 <= 0 && s2 <= 0 && s3 <= 0);};
 for (const t of api.tiles.values()) for (const m of t.group?.children || []) if (m.name === 'xmas-station') {
  const rep = m.userData.report || {},pos = m.geometry.getAttribute('position');m.updateMatrixWorld(true);
  let x0 = Infinity,y0 = Infinity,x1 = -Infinity,y1 = -Infinity;
  for (let i = 0;i < pos.count;i++) if (pos.getZ(i) < .05) {const x = pos.getX(i),y = pos.getY(i);x0 = Math.min(x0,x);x1 = Math.max(x1,x);y0 = Math.min(y0,y);y1 = Math.max(y1,y);}
  if (!(x1 >= x0)) {out.push({id:rep.id,tile:t.id,tree:false,visible:m.visible});continue;}
  const px = (x0 + x1) / 2,py = (y0 + y1) / 2;let r = 0,h = 0;
  for (let i = 0;i < pos.count;i++) {const d = Math.hypot(pos.getX(i) - px,pos.getY(i) - py);if (d < 15) {r = Math.max(r,d);h = Math.max(h,pos.getZ(i));}}
  const W = apply(m.matrixWorld.elements,px,py,0),E = W.x + O.e,N = -W.z + O.n,gy = W.y;
  // 站房、地標網格：錨點 450 公尺內的，三角形頂點換到 TWD97，地面投影碰到樹冠圓、高度範圍跨過離地 1 公尺～樹高的算疊到
  const hits = [];
  for (const t2 of api.tiles.values()) for (const o of t2.stations || []) {
   if (!o.far || Math.hypot(o.at[0] - E,o.at[1] - N) > 450) continue;
   let n = 0,best = Infinity;o.far.updateMatrixWorld(true);
   o.far.traverse(c => {
    if (!c.isMesh || !c.geometry) return;
    let vis = true;for (let p = c;p;p = p.parent) if (p.visible === false) {vis = false;break;}if (!vis) return;
    const P = c.geometry.getAttribute('position'),I = c.geometry.index,cnt = I ? I.count : P.count,s = Math.max(0,c.geometry.drawRange.start),e2 = Math.min(cnt,s + c.geometry.drawRange.count),el = c.matrixWorld.elements,at = k => I ? I.getX(k) : k;
    for (let k = s;k + 2 < e2;k += 3) {
     const tri = [0,1,2].map(j => {const q = apply(el,P.getX(at(k + j)),P.getY(at(k + j)),P.getZ(at(k + j)));return [q.x + O.e,-q.z + O.n,q.y - gy];});
     const zl = Math.min(tri[0][2],tri[1][2],tri[2][2]),zh = Math.max(tri[0][2],tri[1][2],tri[2][2]);if (zh < 1 || zl > h) continue;
     if (Math.max(tri[0][0],tri[1][0],tri[2][0]) < E - r || Math.min(tri[0][0],tri[1][0],tri[2][0]) > E + r || Math.max(tri[0][1],tri[1][1],tri[2][1]) < N - r || Math.min(tri[0][1],tri[1][1],tri[2][1]) > N + r) continue;
     const d = inTri(E,N,tri[0],tri[1],tri[2]) ? 0 : Math.min(segD(E,N,tri[0][0],tri[0][1],tri[1][0],tri[1][1]),segD(E,N,tri[1][0],tri[1][1],tri[2][0],tri[2][1]),segD(E,N,tri[2][0],tri[2][1],tri[0][0],tri[0][1]));
     if (d < r) {n++;best = Math.min(best,d);}
    }
   });
   if (n) hits.push({id:o.id,lm:!!o.lm,own:o.id === rep.id,tris:n,minD:+best.toFixed(2)});
  }
  out.push({id:rep.id,tile:t.id,ti:t.ti,tj:t.tj,tree:true,visible:m.visible,E:+E.toFixed(2),N:+N.toFixed(2),r:+r.toFixed(2),h:+h.toFixed(2),
   repAt:rep.treeAt ? [+(t.ti * T + rep.treeAt[0]).toFixed(2),+(t.tj * T + rep.treeAt[1]).toFixed(2)] : null,treeH:rep.treeH ?? null,stationHits:hits});
 }
 const vj = {};for (const t of api.tiles.values()) if (t.vf?.j != null) vj[t.id] = t.vf.j;
 return {out,vj,T};
}
try {
 const page = await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1,locale:'zh-TW',timezoneId:'Asia/Taipei'});
 page.on('pageerror',e => errors.push(e.message));
 await page.addInitScript(() => {localStorage.setItem('trainmap-howto-seen','1');});
 const c0 = CAM(ids[0]);
 await page.goto(`${BASE}?map=landscape&landscape=new&g=all&scene=3d&lang=zh-TW&ls.auto=0&sun=on&t=${HOUR}&at=${c0.center[1]},${c0.center[0]}&z=${c0.zoom}`,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && typeof M !== 'undefined' && !!M?.raw,null,{timeout:90000});
 await page.waitForFunction(() => window.railIslandLandscapeWeb?.revealed,null,{timeout:120000});
 await page.evaluate(items => {state.playing = false;try {clearFollow();} catch {}globalThis.railIslandOutfitItems = () => items.map(item => ({item}));},ITEMS);
 for (const id of ids) {
  const c = CAM(id);if (!c) {errors.push('沒有鏡頭：' + id);continue;}
  const t0 = Date.now();
  await page.evaluate(c => M.raw.jumpTo({center:c.center,zoom:c.zoom,pitch:c.pitch,bearing:c.bearing}),c);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.railIslandLandscapeWeb?.state?.pending === 0,null,{timeout:120000}).catch(() => errors.push(id + ': 圖磚等不完'));
  // 裝飾一格最多算 6 毫秒、建物外框要另外抓：每 .5 秒請地圖重畫，數到連續 4 秒沒有變多才算蓋完（最多 60 秒）
  let last = -1,stable = 0;
  for (let i = 0;i < 120 && stable < 8;i++) {
   const n = await page.evaluate(() => {M.raw.triggerRepaint();let n = 0;for (const t of window.railIslandLandscapeWeb.api().tiles.values()) for (const m of t.group?.children || []) if (m.name === 'xmas-station') n++;return n;});
   stable = n === last ? stable + 1 : 0;last = n;await page.waitForTimeout(500);
  }
  const {out:got,vj,T} = await page.evaluate(measure);Object.assign(tiles,vj);tiles.T = T;
  if (process.env.DEBUG) console.log(JSON.stringify(await page.evaluate(want => {const out = [];   // DEBUG=<站房 id>：印那座裝飾網格的 report 與貼地頂點
   for (const t of window.railIslandLandscapeWeb.api().tiles.values()) for (const m of t.group?.children || []) if (m.name === 'xmas-station' && m.userData.report?.id === want) {
    const p = m.geometry.getAttribute('position'),low = [];for (let i = 0;i < p.count;i++) if (p.getZ(i) < .3) low.push([+p.getX(i).toFixed(1),+p.getY(i).toFixed(1),+p.getZ(i).toFixed(2)]);
    const xs = low.map(q => q[0]),ys = low.map(q => q[1]);const st = (t.stations || []).find(o => o.id === want);out.push({at:st?.at,ti:t.ti,tj:t.tj,T:window.railIslandLandscapeWeb.api().TILE_M,report:m.userData.report,count:p.count,low:low.length,bbox:[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],sample:low.filter((_,i) => i % Math.ceil(low.length / 12) === 0)});}
   return out;},process.env.DEBUG)));
  for (const g of got) if (!trees.has(g.id + '@' + g.tile)) trees.set(g.id + '@' + g.tile,{...g,seenAt:id});
  visits.push({id,meshes:got.length,withTree:got.filter(g => g.tree).length,ms:Date.now() - t0});
  console.log(id,'裝飾',got.length,'有樹',got.filter(g => g.tree).length,`${Math.round((Date.now() - t0) / 1000)}s`);
  if (SHOT.has(id)) {await page.waitForTimeout(1500);await page.evaluate(() => M.raw.triggerRepaint());await page.waitForTimeout(600);const out = path.join(OUT,`tree-${id}-${MODE}${HOUR === '19:30' ? '' : '-' + HOUR.replace(':','')}.png`);await page.locator('#map').screenshot({path:out});console.log(out);}
 }
 // LOOK=<站房 id>,…：掃完之後鏡頭對準那座的樹（zoom 19.3、俯角 50、方位照它被掃到的那個鏡頭）拍近照 look-<id>-<TREE>.png，看樹是不是在路上、月台上
 for (const id of (process.env.LOOK || '').split(',').filter(Boolean)) {
  const t = [...trees.values()].find(t => t.id === id && t.tree);if (!t) {console.log('LOOK 找不到樹',id);continue;}
  const [lng,lat] = fromTM2(t.E,t.N),c = CAM(t.seenAt) || {bearing:0};
  await page.evaluate(([lng,lat,b]) => M.raw.jumpTo({center:[lng,lat],zoom:19.3,pitch:50,bearing:b}),[lng,lat,c.bearing || 0]);
  await page.waitForTimeout(1500);
  await page.waitForFunction(() => window.railIslandLandscapeWeb?.state?.pending === 0,null,{timeout:120000}).catch(() => errors.push(id + ': 近照圖磚等不完'));
  for (let i = 0;i < 8;i++) {await page.evaluate(() => M.raw.triggerRepaint());await page.waitForTimeout(500);}
  const out = path.join(OUT,`look-${id}-${MODE}.png`);await page.locator('#map').screenshot({path:out});console.log(out);
 }
} catch (e) {console.error('FAIL',e.message);rc = 1;} finally {await browser.close();server.close();}
writeFileSync(path.join(OUT,`scan-${MODE}.json`),JSON.stringify({mode:MODE,base:MODE === 'before' ? BASE_SHA : 'worktree',at:new Date().toISOString(),visits,errors:errors.slice(0,20),tiles,trees:[...trees.values()]},null,1));
console.log('trees',trees.size,'errors',errors.length);if (errors.length) console.log(JSON.stringify(errors.slice(0,6)));
process.exit(rc);
