// 先開本機 scripts/dev_server.mjs。BASE=http://127.0.0.1:5179 node scripts/verify_landscape_scenery.mjs [before|after|both|compare]
// SHOTS 指定截圖目錄，預設在系統的暫存目錄下。compare 只讀現有圖檔，不需開伺服器。
// CHROME_CHANNEL=chromium 可改用 Playwright 隨附的完整瀏覽器。
// 原版從 git 物件讀靜態檔，工作版從 BASE 讀。兩版共用同一座圖磚站，不碰真實營運資料。
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {createServer,get} from 'node:http';
import {tmpdir} from 'node:os';
import {join,extname} from 'node:path';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {chromium,webkit} from 'playwright';
import sharp from 'sharp';

const BASE=new URL(process.env.BASE||'http://127.0.0.1:5179');
const ROOT=fileURLToPath(new URL('../',import.meta.url));
const OUT=process.env.SHOTS||join(tmpdir(),'railscenery-check');
const version=process.env.SCENERY_REF||'fda4955606113956a3754cfb6a83de64adc4e330';
const mode=process.argv[2]||'both';
const only=process.env.SCENERY_ONLY?.split(','); // 例：luye,lanyang 或 webkit-lanyang
assert(['both','before','after','compare'].includes(mode));
const poses=[
  {id:'duoliang',center:[120.9586,22.5068],zoom:17.9,bearing:-166,pitch:64,elevation:28,tile:'E191_N1945'},
  {id:'mudan',center:[121.85316,25.05790],zoom:18.1,bearing:132,pitch:60,elevation:97,tile:'E262_N2165'},
  {id:'luye',center:[121.14193,22.88895],zoom:15.5,bearing:-49,pitch:75,elevation:132,tile:'E206_N1978'},
  {id:'lanyang',center:[121.80913,24.84391],zoom:15.25,bearing:77,pitch:75,elevation:12,tile:'E259_N2147'}
];
const hours={day:10*3600+48*60+55,dusk:16*3600+58*60,night:20*3600+25*60};
const date='2026-12-12';
const selected=(engine,p)=>!only||only.includes(p.id)||only.includes(engine+'-'+p.id);
for(const id of only||[])assert(poses.some(p=>[p.id,'chrome-'+p.id,'webkit-'+p.id].includes(id)),id);
const git=async(...args)=>(await promisify(execFile)('git',args,{cwd:ROOT,encoding:'buffer',maxBuffer:128<<20})).stdout;

// Worker 內的模組也走指定快照，無需切分支或改動工作樹。
async function snapshot(){
  const sha=(await git('rev-parse','--verify','--end-of-options',version+'^{commit}')).toString().trim();
  const files=new Map();
  for(const item of (await git('ls-tree','-r','-z',sha)).toString().split('\0')){
    const match=item.match(/^100\d+ blob (\w+)\t(.+)$/);
    if(match)files.set(match[2],match[1]);
  }
  const types={html:'text/html',js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',
    geojson:'application/json',svg:'image/svg+xml',png:'image/png',jpg:'image/jpeg',webp:'image/webp',woff2:'font/woff2'};
  const server=createServer(async(req,res)=>{
    try{
      const {pathname,search}=new URL(req.url,BASE);
      if(pathname.startsWith('/__landscape_tiles/')){
        get(new URL(pathname+search,BASE),up=>{res.writeHead(up.statusCode,up.headers);up.pipe(res)})
          .on('error',()=>res.writeHead(502).end());
        return;
      }
      const name=pathname==='/'?'index.html':decodeURIComponent(pathname.slice(1));
      const hash=files.get(name),ext=extname(name).slice(1);
      if(!hash||!(types[ext]||/^(pbf|bin|gz|mp3|mp4|ico|webmanifest|ttf|tsv)$/.test(ext)))return res.writeHead(404).end();
      const body=await git('cat-file','blob',hash);
      res.writeHead(200,{'Content-Type':types[ext]||'application/octet-stream','Content-Length':body.length});
      res.end(body);
    }catch(err){console.error(err.message);res.writeHead(500).end()}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  return {sha,url:new URL('http://127.0.0.1:'+server.address().port),close(){server.close();server.closeAllConnections()}};
}

async function run(browser,source,variant){
  const mobile=browser.browserType()===webkit, engine=mobile?'webkit':'chrome';
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:900},locale:'zh-TW',
    isMobile:mobile,hasTouch:mobile,timezoneId:'Asia/Taipei'});
  const errors=[],folder=join(OUT,'scenery-'+variant);
  await mkdir(folder,{recursive:true});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|VALIDATE_STATUS/i.test(m.text()))errors.push(m.text().slice(0,320))});
  await page.addInitScript(date=>{localStorage.setItem('trainmap-howto-seen','1');window.__sunTestCtx={date}},date);
  await page.route('**/api/**',r=>r.fulfill({status:503,body:'{}',contentType:'application/json'}));
  const url=new URL('/?map=landscape&landscape=new&opening=0&ls.auto=0&g=all&photo=duoliang&sun=on',source.url);
  await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.railIslandLandscapeWeb?.revealed&&state.ready,null,{timeout:90000});
  await page.evaluate(()=>{
    cancelPhotoAlignment?.();setSimSec(38935);setPlaying(false);
    M.raw.stop();M.raw.setCenterClampedToGround(false);
    document.body.style.visibility='hidden';
    railIslandLandscapeWeb.canvas.style.visibility='visible';
  });
  for(const pose of poses){
    if(!selected(engine,pose))continue;
    const camera={...pose,zoom:pose.zoom+(mobile ? .25 : 0)};
    if(mobile&&pose.id==='lanyang')camera.bearing=89.5; // 直幅把龜山島移入螢幕內
    for(const [light,sec] of Object.entries(hours)){
      const id=engine+'-'+pose.id+'-'+light;
      await page.evaluate(({camera,sec,move})=>{
        seekSimClock(sec);railIslandSunlight.update(true);
        if(move)M.raw.jumpTo(camera);
        window.__sceneryStable=null;
        M.raw.triggerRepaint();
      },{camera,sec,move:light==='day'});
      // 跨日夜後，首個「0 筆載入」可能早於夜燈工作排入佇列。等連續穩定的畫面。
      await page.waitForFunction(({tile})=>{
        const s=railIslandLandscapeWeb;
        if(!s.revealed||s.state.pending||M.raw.isMoving()||s.api().tiles.get(tile)?.state!=='ready'){
          window.__sceneryStable=null;
          return false;
        }
        const run=window.__sceneryStable??={since:performance.now(),frames:0};
        return ++run.frames>=12&&performance.now()-run.since>=650;
      },camera,{timeout:90000});
      const view=await page.evaluate(async()=>{
        const m=M.raw,s=railIslandLandscapeWeb,a=s.api(),box=s.canvas.getBoundingClientRect();
        const c=a.camera,w=c.matrixWorld.elements;
        const ray=y=>c.position.clone().set(0,y,0).applyMatrix4(c.projectionMatrixInverse).normalize();
        const level=c.position.clone().set(-w[8],0,-w[10]).normalize().multiplyScalar(1e5).add(c.position).project(c);
        return {build:BUILD,center:m.getCenter().toArray(),zoom:m.getZoom(),bearing:m.getBearing(),pitch:m.getPitch(),
          maxPitch:m.getMaxPitch(),vfov:ray(1).angleTo(ray(-1))*180/Math.PI,horizonY:(1-level.y)*box.height/2,
          elevation:m.getCenterElevation(),clip:{x:box.x,y:box.y,width:box.width,height:box.height},date:s.engineDate,sec:state.simSec,
          sun:m.railIslandGround?.sun,tiles:a.tiles.size,far:a.fars.size,pending:s.state.pending};
      });
      console.log(variant,id,view.zoom,view.pitch,view.elevation,view.tiles,view.far,view.pending);
      assert.equal(view.pending,0,id+' 尚有圖磚載入');
      const png=await page.screenshot({clip:view.clip,scale:'css',path:join(folder,id+'.png')});
      const report={id,revision:source.sha,camera,light,date,sec,view,regions:await measure(png)};
      if(variant==='after')await compare(report,png);
      await writeFile(join(folder,id+'.json'),JSON.stringify(report,null,2)+'\n');
    }
  }
  await page.close();
  assert.deepEqual(errors,[]);
}

async function compare(report,png){
  const {id,view,camera}=report;
  const ref=join(OUT,'scenery-before',id);
  const old=JSON.parse(await readFile(ref+'.json','utf8'));
  for(const key of ['center','zoom','bearing','pitch','elevation','clip','sec','date'])
    assert.deepEqual(view[key],old.view[key],id+' 比對機位不同 '+key);
  const before=await readFile(ref+'.png');
  report.delta=await measure(png,before);
  console.log(id,report.delta);
  if(camera.id==='lanyang'){
    const mobile=id.startsWith('webkit-');
    report.horizon={before:await horizon(before,old.view,mobile),after:await horizon(png,view,mobile)};
    console.log(id,report.horizon);
    // 海天交界不能有突兀亮帶。白天、黃昏同時檢查島影，避免用不透明的霧蓋住整片遠景。
    const {edgeDiff,maxStep,islandDiff}=report.horizon.after;
    assert.ok(edgeDiff<10 && maxStep<12,id+' 海面與天空出現色帶');
    if(report.light!=='night')assert.ok(islandDiff>12,id+' 霧中看不到島嶼');
  }
}

// 蘭陽固定鏡位。地平線下約 0.85% 畫高為遠海邊界，左右避開島嶼與陸地。
// 同時量原接縫上下色差、整條遠海帶的最強相鄰行色差、龜山島相對同高度海面的對比。
async function horizon(png,view,mobile){
  const {data,info:{width:w,height:h}}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const x=Math.round(w*(mobile ? .192 : .546)),y=Math.round(view.horizonY+.0085*h);
  assert.ok(view.horizonY>7 && y+.05*h<h,view.build+' 取景未涵蓋海平線');
  const ix=Math.round(w*(mobile ? .551 : .668)),iy=Math.round(h*(mobile ? .13 : .126));
  const mean=(cx,cy,dx,dy)=>{
    const rgb=[0,0,0];
    for(let row=cy-dy;row<=cy+dy;row++)for(let col=cx-dx;col<=cx+dx;col++)
      for(let i=0;i<3;i++)rgb[i]+=data[(row*w+col)*3+i];
    return rgb.map(v=>Math.round(v/((2*dx+1)*(2*dy+1))));
  };
  const diff=(a,b)=>Math.round(a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/3);
  const sky=mean(x,y-4,22,2),sea=mean(x,y+4,22,2);
  let maxStep=0;
  for(let row=Math.round(view.horizonY);row<view.horizonY+.05*h;row++)
    maxStep=Math.max(maxStep,diff(mean(x,row,22,0),mean(x,row+1,22,0)));
  return {x,y,sky,sea,edgeDiff:diff(sky,sea),maxStep,islandDiff:diff(mean(ix,iy,15,4),mean(x,iy,12,4))};
}

// 圖片頂部四分之一含天空與遠山，中段至 60%，下段為近景。以相同畫素比較 RGB 差異。
async function measure(png,ref){
  const {data,info:{width:w,height:h}}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const before=ref?await sharp(ref).removeAlpha().raw().toBuffer():null;
  const result={};
  for(const [label,start,end] of [['upper',0,.25],['middle',.25,.60],['lower',.60,1]]){
    let n=0,sum=0,sum2=0,changed=0;
    for(let i=Math.floor(start*h)*w*3;i<Math.floor(end*h)*w*3;i+=3){
      let d=0;
      for(let c=i;c<i+3;c++)d+=before?Math.abs(data[c]-before[c]):data[c];
      d/=3;n++;sum+=d;sum2+=d*d;if(d>=6)changed++;
    }
    const avg=sum/n;
    result[label]=before?{mae:+avg.toFixed(2),pct:+(100*changed/n).toFixed(2)}:
      {mean:+avg.toFixed(2),sd:+Math.sqrt(Math.max(0,sum2/n-avg*avg)).toFixed(2)};
  }
  return result;
}

if(mode==='compare'){
  for(const engine of ['chrome','webkit'])for(const pose of poses){
    if(!selected(engine,pose))continue;
    for(const light of Object.keys(hours)){
      const file=join(OUT,'scenery-after',engine+'-'+pose.id+'-'+light);
      await compare(JSON.parse(await readFile(file+'.json','utf8')),await readFile(file+'.png'));
    }
  }
}else for(const variant of mode==='both'?['before','after']:[mode]){
  const source=variant==='before'?await snapshot():{url:BASE,sha:'worktree'};
  try{
    for(const engine of [chromium,webkit]){
      if(!poses.some(p=>selected(engine===chromium?'chrome':'webkit',p)))continue;
      const browser=await engine.launch(engine===chromium?{channel:process.env.CHROME_CHANNEL||'chrome',headless:true}:{headless:true});
      try{await run(browser,source,variant)}finally{await browser.close()}
    }
  }finally{source.close?.()}
}
console.log('PASS 地景固定機位 '+mode);
