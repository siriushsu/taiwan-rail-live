// 聖誕換裝的截圖：無視窗 Chrome 開真的網頁車庫，走正式碼（rail-3d/xmas-outfit.js、xmas-stations.js）把列車與車站換裝再拍。
// 只改「送給瀏覽器的回應」（train-garage.js 放行要拍的場景與車款、換裝判斷當作全都買了；garage-diorama.js 留下找位置的 report），不改任何檔案。
// 用法：node prototypes/xmas-outfit/shot-station.mjs <場景>:<時段>:<視角 0全景/1跟車/st車站特寫>[:bare] … model:<車款>（展示台近看）
//   例：node prototypes/xmas-outfit/shot-station.mjs hsinchu:day:0 hsinchu:night:0 taipei-metro:day:0:bare model:e200
// 輸出 tmp/xmas-outfit/st-<場景>-<時段>-<視角>[-bare].png、model-<車款>.png，與每景的 report（找到的位置、花了幾毫秒）。
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)),ROOT = path.resolve(HERE,'../..'),MAIN = path.resolve(ROOT,'../../..'),OUT = path.join(ROOT,'tmp/xmas-outfit');
mkdirSync(OUT,{recursive:true});
// 每個系統拍哪一款車（場景只跑自己系統的車）。
const CAR = {'台鐵':'emu3000','台北捷運':'c381','桃園捷運':'airportexpress','新北捷運':'y100','台中捷運':'taichung','高雄捷運':'kaohsiung','高雄輕軌':'citadis','台灣高鐵':'700t','阿里山林鐵':'dl39'};
const SPECIAL = {wenhu:'wenhu','ntpc-lrt':'danhai'};
const rules = readFileSync(path.join(ROOT,'train-garage-scenes.js'),'utf8'),systemOf = id => (rules.match(new RegExp(`['"]?${id}['"]?:\\s*\\{system:'([^']+)'`)) || [])[1];
const shots = process.argv.slice(2).map(s => {const [scene,period = 'day',view = '0',bare] = s.split(':');return scene === 'model' ? {scene,model:true,car:period,bare:view === 'bare'} : {scene,period,view,bare:bare === 'bare',car:SPECIAL[scene] || CAR[systemOf(scene)] || 'emu3000'};});
if (!shots.length) throw Error('要給至少一個 <場景>:<時段>:<視角>');
const scenes = [...new Set(shots.map(s => s.scene))],cars = [...new Set(shots.map(s => s.car))];void scenes;
const MIME = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.wasm':'application/wasm','.glb':'model/gltf-binary','.bin':'application/octet-stream'};
const server = createServer((req,res) => {
 const pn = decodeURIComponent(new URL(req.url,'http://x').pathname);let fp = path.join(ROOT,pn);
 if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp,'index.html');
 if (!existsSync(fp) && pn.startsWith('/data/tdx/')) fp = path.join(MAIN,pn);
 if (!(path.resolve(fp).startsWith(ROOT) || path.resolve(fp).startsWith(path.join(MAIN,'data/tdx'))) || !existsSync(fp)) {res.statusCode = 404;return res.end('nf');}
 res.setHeader('content-type',MIME[path.extname(fp)] || 'application/octet-stream');res.setHeader('cache-control','no-store');res.end(readFileSync(fp));
});
await new Promise((ok,no) => {server.once('error',no);server.listen(0,'127.0.0.1',ok);});
const BASE = `http://127.0.0.1:${server.address().port}/`;
const STYLE = {version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#e9ede5'}}]};
const swap = (s,a,b) => {if (s.split(a).length !== 2) throw Error('字串沒對上（檔案改過了）：' + a.slice(0,60));return s.replace(a,b);};
const browser = await chromium.launch({channel:'chrome',headless:true});
let rc = 0;const reports = {};
try {
 const ctx = await browser.newContext({viewport:{width:430,height:880},deviceScaleFactor:2,locale:'zh-TW'});
 await ctx.addInitScript(() => {localStorage.setItem('trainmap-howto-seen','1');localStorage.setItem('trainmap-appearance','light');});
 await ctx.route('**/*',async r => {
  const u = new URL(r.request().url());
  if (u.origin !== new URL(BASE).origin) {if (u.pathname.includes('style') || u.pathname.endsWith('/liberty') || u.pathname.endsWith('/dark')) return r.fulfill({contentType:'application/json',body:JSON.stringify(STYLE)});return r.abort();}
  const js = body => r.fulfill({contentType:'text/javascript',body});
  if (u.pathname === '/rail-3d/garage-diorama.js') {
   let s = readFileSync(path.join(ROOT,'rail-3d/garage-diorama.js'),'utf8');
   s = swap(s,'try{world=mod.createScene(','try{world=globalThis.__world=mod.createScene(');
   s = swap(s,'dressedStation=decorateScene(world,sceneId);','globalThis.__xd=dressedStation=decorateScene(world,sceneId);');
   s = swap(s,'const p=themeOf(want);','const p=themeOf(want);if(globalThis.__cam){const F=m.focus||world.focus,a=globalThis.__cam.at(world);zoom=globalThis.__cam.zoom;pan=[a[0]-F[0],a[1]-F[1]];}');
   return js(s);
  }
  if (u.pathname === '/train-garage.js') {
   let s = readFileSync(path.join(ROOT,'train-garage.js'),'utf8');
   s = swap(s,"['emu3000','e200','e1000','700t','blue','temu2000'].includes(row.id)",`${JSON.stringify(['e200',...cars])}.includes(row.id)`);
   s = swap(s,'const sceneList=ctx=>ctx?[DEFAULT_SCENE,...ctx.scenes]:[DEFAULT_SCENE];',`const sceneList=ctx=>[DEFAULT_SCENE,globalThis.__scene];`);
   s = swap(s,'const sceneOpen=(ctx,scene)=>scene===DEFAULT_SCENE||','const sceneOpen=(ctx,scene)=>true||');
   s = swap(s,'function outfitFor(row,scene){','function outfitFor(row,scene){if(globalThis.__outfit)return globalThis.__outfit;');
   return js(s);
  }
  return r.continue();
 });
 const errors = [],groups = [];for (const sh of shots) {const g = groups.at(-1);if (!sh.model && g && g.scene === sh.scene && g.bare === sh.bare) g.list.push(sh);else groups.push({scene:sh.scene,model:sh.model,bare:sh.bare,car:sh.car,list:[sh]});}
 for (const g of groups) {   // 網頁車庫的 demo 沒有錢包，場景選單不出現：每景重開一次頁面，按「場景」直接開這一景
  const page = await ctx.newPage();page.on('pageerror',e => errors.push(e.message));page.on('console',m => {if (m.type() === 'error' && !/404|ERR_FAILED|AJAXError/.test(m.text())) errors.push('console: ' + m.text().slice(0,200));});
  await page.addInitScript(([sc,b]) => {globalThis.__scene = sc;globalThis.__outfit = b ? null : {train:true,station:true};},[g.scene,g.bare]);
  await page.goto(BASE + '?lang=zh-TW&garage=demo',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(() => document.querySelector('.g-view')?.dataset.rendered,{},{timeout:90000});
  await page.selectOption('.g-model-select',g.car);await page.waitForFunction(id => document.querySelector('.g-view')?.dataset.rendered === id,g.car,{timeout:90000});
  if (g.model) {await page.waitForTimeout(1200);const out = path.join(OUT,`model-${g.car}${g.bare ? '-bare' : ''}.png`);await page.locator('.g-view').screenshot({path:out});console.log(out);await page.close();continue;}
  await page.click('[data-view="scene"]');
  await page.waitForFunction(() => globalThis.__world && !document.querySelector('.g-sf-loading')?.offsetHeight,{},{timeout:90000});
  if (!g.bare) {await page.waitForFunction(() => globalThis.__xd,{},{timeout:30000}).catch(() => errors.push(g.scene + ': 車站沒有換裝'));reports[g.scene] = await page.evaluate(() => globalThis.__xd?.report);}
  for (const sh of g.list) {
   await page.locator(`.g-sf [data-sf-period="${sh.period}"]`).first().click();
   await page.locator('.g-sf-views button').nth(sh.view === '1' ? 1 : 0).click();
   await page.evaluate(v => {globalThis.__cam = v === 'st' ? {zoom:2.6,at:w => {const a = globalThis.__xd?.report?.station || w.anchors?.station || w.focus,t = globalThis.__xd?.report?.tree;return t ? [(a[0] + t[0]) / 2,(a[1] + t[1]) / 2 - 1] : [a[0],a[1] - 2];}} : v === 'pf' ? {zoom:2.2,at:w => [w.anchors.platform[0] + 8,w.anchors.platform[1]]} : null;},sh.view);
   await page.waitForTimeout(2200);
   const out = path.join(OUT,`st-${sh.scene}-${sh.period}-${sh.view}${sh.bare ? '-bare' : ''}.png`);
   await page.locator('.g-sf-stage').screenshot({path:out});console.log(out);
  }
  await page.close();
 }
 writeFileSync(path.join(OUT,'st-report.json'),JSON.stringify(reports,null,1));
 for (const [k,v] of Object.entries(reports)) console.log(k,JSON.stringify(v));
 if (errors.length) {console.log('errors',JSON.stringify(errors.slice(0,6)));rc = 2;}
} catch (e) {console.error('FAIL',e.message);rc = 1;} finally {await browser.close();server.close();}
process.exit(rc);
