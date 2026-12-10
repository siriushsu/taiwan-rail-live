// 聖誕換裝在地景地圖上的截圖：無視窗 Chrome 開真的網頁地圖（新地景 landscape-web／舊地景 station-layer），
// 把錢包兌換品清單（railIslandOutfitItems）換成「八樣都買了」再拍站房與列車；:bare 拍沒買的同一個鏡頭對照。
// 自己起靜態伺服器：/__landscape_tiles/ 同源轉手到圖磚倉（跟 scripts/dev_server.mjs 一樣），/api/* 一律 503。
// 用法：node prototypes/xmas-outfit/shot-map.mjs <new|old>:<站房 id>:<day|night>[:bare] … <new|old>:train:<day|night>
//   例：node prototypes/xmas-outfit/shot-map.mjs new:taipei-main-v1:day new:taipei-main-v1:day:bare old:banqiao-v1:night
// 輸出 tmp/xmas-outfit/map-<版本>-<站房>-<時段>[-bare].png。
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {existsSync,mkdirSync,readFileSync,statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {stationCatalog} from '../../rail-3d/station-catalog.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)),ROOT = path.resolve(HERE,'../..'),OUT = path.join(ROOT,'tmp/xmas-outfit');
mkdirSync(OUT,{recursive:true});
// 站區沒有預設鏡頭的站房：從新地景圖磚的站房清單（tmp/xmas-outfit/stations-all.json，自己抓的；沒有就只能拍有鏡頭的）拿位置，鏡頭朝北斜看。
const ALL = existsSync(path.join(OUT,'stations-all.json')) ? JSON.parse(readFileSync(path.join(OUT,'stations-all.json'),'utf8')) : [];
const EXTRA = Object.fromEntries(ALL.filter(s => s.anchor).map(s => [s.id,{center:s.anchor,zoom:18.3,pitch:55,bearing:0}]));
const ITEMS = ['tra','metro','thsr','forest'].flatMap(s => [`xmas-train-${s}`,`xmas-station-${s}`]);
const shots = process.argv.slice(2).map(s => {const [ver,id,period = 'day',bare] = s.split(':');return {ver,id,period,bare:bare === 'bare'};});
if (!shots.length) throw Error('要給至少一個 <new|old>:<站房 id>:<day|night>');
const MIME = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.wasm':'application/wasm','.glb':'model/gltf-binary','.bin':'application/octet-stream','.gz':'application/gzip','.pbf':'application/x-protobuf','.woff2':'font/woff2','.geojson':'application/json'};
const server = createServer(async (req,res) => {
 const u = new URL(req.url,'http://x'),pn = decodeURIComponent(u.pathname);
 if (pn.startsWith('/__landscape_tiles/')) {
  try {const r = await fetch('https://tiles.railisland.tw/' + u.pathname.slice('/__landscape_tiles/'.length) + u.search);res.statusCode = r.status;res.setHeader('content-type',r.headers.get('content-type') || 'application/octet-stream');return res.end(Buffer.from(await r.arrayBuffer()));}
  catch {res.statusCode = 502;return res.end('bad gateway');}
 }
 if (pn.startsWith('/api/')) {res.statusCode = 503;res.setHeader('content-type','application/json');return res.end('{}');}
 let fp = path.join(ROOT,pn);if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp,'index.html');
 if (!path.resolve(fp).startsWith(ROOT) || !existsSync(fp)) {res.statusCode = 404;return res.end('nf');}
 res.setHeader('content-type',MIME[path.extname(fp)] || 'application/octet-stream');res.setHeader('cache-control','no-store');res.end(readFileSync(fp));
});
await new Promise((ok,no) => {server.once('error',no);server.listen(0,'127.0.0.1',ok);});
const BASE = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({channel:'chrome',headless:true});
let rc = 0;const errors = [];
try {
 const groups = [];for (const sh of shots) {const g = groups.find(g => g.ver === sh.ver && g.period === sh.period);if (g) g.list.push(sh);else groups.push({ver:sh.ver,period:sh.period,list:[sh]});}
 for (const g of groups) {
  const page = await browser.newPage({viewport:{width:1100,height:760},deviceScaleFactor:1,locale:'zh-TW',timezoneId:'Asia/Taipei'});
  page.on('pageerror',e => errors.push(e.message));page.on('console',m => {if (m.type() === 'error' && !/404|503|ERR_FAILED|AJAXError|Failed to load/.test(m.text())) errors.push('console: ' + m.text().slice(0,200));});
  await page.addInitScript(() => {localStorage.setItem('trainmap-howto-seen','1');});
  const first = g.list[0],c0 = stationCatalog.find(c => c.id === first.id) || EXTRA[first.id] || stationCatalog[0];
  const t = g.period === 'night' ? '19:30' : '13:30';
  await page.goto(`${BASE}?map=landscape&landscape=${g.ver}&g=all&scene=3d&lang=zh-TW&ls.auto=0&sun=on&t=${t}&at=${c0.center[1]},${c0.center[0]}&z=${c0.zoom}`,{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && typeof M !== 'undefined' && !!M?.raw,null,{timeout:90000});
  if (g.ver === 'new') await page.waitForFunction(() => window.railIslandLandscapeWeb?.revealed,null,{timeout:120000});
  await page.evaluate(() => {state.playing = false;try {clearFollow();} catch {}try {clearFreqFollow();} catch {}});
  for (const sh of g.list) {
   const sys = (s => s && s + '_sched')(/^train-(\w+)$/.exec(sh.id)?.[1]),c = sys ? null : stationCatalog.find(c => c.id === sh.id) || EXTRA[sh.id];if (!sys && !c) {errors.push('沒有這座站房：' + sh.id);continue;}
   await page.evaluate(items => {globalThis.railIslandOutfitItems = items ? () => items.map(item => ({item})) : () => null;},sh.bare ? null : ITEMS);
   if (c) await page.evaluate(c => {try {clearFollow();} catch {}M.raw.jumpTo({center:c.center,zoom:c.zoom,pitch:c.pitch,bearing:c.bearing});},c);
   else {   // train-<系統>：跟一列正在跑的車（照同一個亂數種子挑，有換裝、沒換裝拍同一列），跟上之後拉近到 18.6
    const no = await page.evaluate(sys => {const run = state.trains.filter(t => t.sys === sys && trainPos(t,state.simSec));const tr = run[Math.floor(run.length * (sys === 'thsr_sched' ? .6 : .37))];if (!tr) return null;setFollow(tr,false);return tr.train;},sys);
    if (!no) {errors.push('沒有正在跑的車：' + sys);continue;}
    console.log('跟車',sys,no);await page.waitForTimeout(4000);await page.evaluate(() => {M.raw.jumpTo({zoom:19.3,pitch:72,bearing:M.raw.getBearing() + 70});});
   }
   await page.waitForTimeout(1500);
   if (g.ver === 'new') await page.waitForFunction(() => window.railIslandLandscapeWeb?.state?.pending === 0,null,{timeout:120000}).catch(() => errors.push(sh.id + ': 圖磚等不完'));
   else await page.waitForFunction(() => window.railIslandIntegration?.renderer && !window.railIslandIntegration.loading,null,{timeout:120000}).catch(() => errors.push(sh.id + ': 3D 等不完'));
   await page.waitForTimeout(3500);
   await page.evaluate(() => M.raw.triggerRepaint());await page.waitForTimeout(600);
   const out = path.join(OUT,`map-${sh.ver}-${sh.id}-${sh.period}${sh.bare ? '-bare' : ''}.png`);
   await page.locator('#map').screenshot({path:out});console.log(out);
  }
  await page.close();
 }
 if (errors.length) {console.log('errors',JSON.stringify(errors.slice(0,8)));rc = 2;}
} catch (e) {console.error('FAIL',e.message);rc = 1;} finally {await browser.close();server.close();}
process.exit(rc);
