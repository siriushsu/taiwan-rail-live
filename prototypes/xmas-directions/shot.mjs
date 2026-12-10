// （版控裡的副本；原檔在 tmp/xmas-island-1208/shot_proto.mjs）聖誕島三個參考方向的小樣截圖：無視窗 Chrome 開真的網頁車庫，把 prototypes/xmas-directions/dir-<方向>.js 當成 xmas-2026 的場景模組送進去。
// 只改「送給瀏覽器的回應」，不改任何檔案：場景模組換成小樣、SCENES 的 xmas-2026 那列換成小樣的鏡頭、畫面上的場景名換成方向名，
// 另外讓 draw() 的時間可以從外面釘住（globalThis.__T），好把列車停在想拍的位置。
// 用法：node prototypes/xmas-directions/shot.mjs <a|b|c> <輸出名:時段:視角(0全景/1跟車):位置名> …
//   例：node prototypes/xmas-directions/shot.mjs a A-overview-night:night:0:overview A-follow-night:night:1:follow
import {chromium} from 'playwright';
import {createServer} from 'node:http';
import {existsSync,mkdirSync,readFileSync,statSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.resolve(HERE,'../..'),MAIN=path.resolve(ROOT,'../../..'),OUT_DIR=path.join(ROOT,'tmp/xmas-island-1208/directions');
const [dir,...shots]=process.argv.slice(2),car='emu3000',scene='xmas-2026';
const PROTO={
 a:{name:'參考方向 A・海上小島',line:"{speed:2.6,yaw:-1.5708,world:.8,train:.5,focus:[0,-1,1.5],span:[30,34.5],ground:-2.5,shadow:[-56,56,56,-56,1,260],focusZ:1,drive:1}"},
 b:{name:'參考方向 B・站前廣場的聖誕島',line:"{speed:2.6,yaw:-1.12,world:.62,train:.5,focus:[0,2,1.5],span:[30,40],ground:-2.5,shadow:[-62,62,62,-62,1,260],focusZ:1,drive:1}"},
 c:{name:'參考方向 C・分層木雕島',line:"{speed:2.6,yaw:-1.5708,world:.8,train:.5,focus:[0,-1,1.5],span:[30,34.5],ground:-2.5,shadow:[-56,56,56,-56,1,260],focusZ:1,drive:1}"}
}[dir];
if(!PROTO)throw Error('方向只有 a b c');
const OUT=OUT_DIR;mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.wasm':'application/wasm'};
const server=createServer((req,res)=>{
 let fp=path.join(ROOT,decodeURIComponent(new URL(req.url,'http://x').pathname));
 if(existsSync(fp)&&statSync(fp).isDirectory())fp=path.join(fp,'index.html');
 if(!existsSync(fp)&&req.url.startsWith('/data/tdx/'))fp=path.join(MAIN,decodeURIComponent(new URL(req.url,'http://x').pathname));
 if(!(path.resolve(fp).startsWith(ROOT)||path.resolve(fp).startsWith(path.join(MAIN,'data/tdx')))||!existsSync(fp)){res.statusCode=404;return res.end('nf');}
 res.setHeader('content-type',MIME[path.extname(fp)]||'application/octet-stream');res.setHeader('cache-control','no-store');res.end(readFileSync(fp));
});
await new Promise((ok,no)=>{server.once('error',no);server.listen(0,'127.0.0.1',ok);});
const BASE=`http://127.0.0.1:${server.address().port}/`;
const STYLE={version:8,sources:{},layers:[{id:'background',type:'background',paint:{'background-color':'#e9ede5'}}]};
const swap=(s,a,b)=>{if(s.split(a).length!==2)throw Error('字串沒對上（檔案改過了）：'+a.slice(0,60));return s.replace(a,b);};
const browser=await chromium.launch({channel:'chrome',headless:true});
let rc=0;
try{
 const ctx=await browser.newContext({viewport:{width:430,height:880},deviceScaleFactor:2,locale:'zh-TW'});
 await ctx.addInitScript(()=>{localStorage.setItem('trainmap-howto-seen','1');localStorage.setItem('trainmap-appearance','light');});
 await ctx.route('**/*',async r=>{
  const u=new URL(r.request().url());
  if(u.origin!==new URL(BASE).origin){if(u.pathname.includes('style')||u.pathname.endsWith('/liberty')||u.pathname.endsWith('/dark'))return r.fulfill({contentType:'application/json',body:JSON.stringify(STYLE)});return r.abort();}
  const js=body=>r.fulfill({contentType:'text/javascript',body});
  if(u.pathname==='/rail-3d/garage-scenes/xmas-2026.js')return js(readFileSync(path.join(ROOT,`prototypes/xmas-directions/dir-${dir}.js`),'utf8'));
  if(u.pathname==='/rail-3d/garage-scenes/xmas-proto-kit.js')return js(readFileSync(path.join(ROOT,'prototypes/xmas-directions/kit.js'),'utf8'));
  if(u.pathname==='/rail-3d/garage-diorama.js'){
   let s=readFileSync(path.join(ROOT,'rail-3d/garage-diorama.js'),'utf8');
   s=swap(s,"'xmas-2026':{speed:3.2,yaw:-1.309,world:.85,train:.5,focus:[0,0,1.5],span:[52,43.5],reach:[24,56],ground:-2.5,shadow:[-74,74,74,-74,1,320],focusZ:1,drive:1,tour:true}",`'xmas-2026':${PROTO.line}`);
   s=swap(s,'try{world=mod.createScene(','try{world=globalThis.__world=mod.createScene(');
   s=swap(s,'const now=time+(m.start||0);','const now=(globalThis.__T??time)+(m.start||0);');
   s=swap(s,'const [consist,opposing]=consists,','const [consist,opposing]=consists;globalThis.__consist=consist;const ');
   return js(s);
  }
  if(u.pathname==='/train-garage-scenes.js'){let s=readFileSync(path.join(ROOT,'train-garage-scenes.js'),'utf8');s=swap(s,"'xmas-2026':   {system:'台鐵',place:'環島鐵路・聖誕點燈'}",`'xmas-2026':   {system:'台鐵',place:'${PROTO.name}'}`);return js(s);}
  if(u.pathname==='/train-garage.js'){
   let s=readFileSync(path.join(ROOT,'train-garage.js'),'utf8');
   s=swap(s,"['emu3000','e200','e1000','700t','blue','temu2000'].includes(row.id)",`['emu3000','e200','e1000','700t','blue','temu2000','ck124','${car}'].includes(row.id)`);
   s=swap(s,"selected=demo?'e200':",`selected=demo?'${car}':`);
   s=swap(s,"owned = items.includes(goal.item);",`owned = items.includes(goal.item) || goal.item==='train:${car}';`);
   s=swap(s,"const sceneList=ctx=>ctx?[DEFAULT_SCENE,...ctx.scenes]:[DEFAULT_SCENE];",`const sceneList=ctx=>[DEFAULT_SCENE,'${scene}'];`);
   s=swap(s,"const sceneOpen=(ctx,scene)=>scene===DEFAULT_SCENE||","const sceneOpen=(ctx,scene)=>scene==='"+scene+"'||scene===DEFAULT_SCENE||");
   s=swap(s,"'聖誕環島・全島點燈 · 微縮台灣'",`'${PROTO.name}'`);
   s=swap(s,"'xmas-2026':['全島全景',","'xmas-2026':['全景',");
   return js(s);
  }
  return r.continue();
 });
 const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/404|ERR_FAILED|AJAXError/.test(m.text()))errors.push('console: '+m.text().slice(0,200));});
 await page.goto(BASE+'?lang=zh-TW&garage=demo',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>document.querySelector('.g-view')?.dataset.rendered,{}, {timeout:90000});
 await page.selectOption('.g-model-select',car);
 await page.waitForFunction(id=>document.querySelector('.g-view')?.dataset.rendered===id,car,{timeout:90000});
 await page.click('[data-view="scene"]');await page.waitForTimeout(1500);
 const b=page.locator(`.g-sf-scenes [data-scene="${scene}"]`);if(await b.first().isVisible().catch(()=>false))await b.first().click();
 await page.waitForFunction(()=>globalThis.__world&&!document.querySelector('.g-sf-loading')?.offsetHeight,{},{timeout:90000});
 const speed=+PROTO.line.match(/speed:([\d.]+)/)[1];
 for(const spec of shots){
  const [name,period,view,mark]=spec.split(':');
  await page.locator(`.g-sf [data-sf-period="${period}"]`).first().click();
  await page.locator('.g-sf-views button').nth(+view).click();
  const T=await page.evaluate(([mark,speed])=>globalThis.__T=__world.marks[mark]/speed,[mark,speed]);
  await page.waitForTimeout(2500);
  await page.screenshot({path:path.join(OUT,name+'.png')});
  console.log(name,'T',T.toFixed(2));
 }
 console.log('列車長',(await page.evaluate(()=>__consist.length)).toFixed(2),'world',JSON.stringify(await page.evaluate(()=>({size:__world.size,focus:__world.focus,layers:__world.layers}))),(await page.evaluate(()=>__consist.length)).toFixed(2),'路徑長',(await page.evaluate(()=>__world.path.length)).toFixed(1));console.log('title',await page.evaluate(()=>document.querySelector('#gSfTitle')?.textContent),'errors',JSON.stringify(errors.slice(0,6)));
 if(errors.length)rc=2;
}catch(e){console.error('FAIL',e.message);rc=1;}
finally{await browser.close();server.close();}
process.exit(rc);
