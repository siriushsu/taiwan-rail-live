// BASE=http://127.0.0.1:5179 node scripts/verify_landscape_coast.mjs
// 同一個多良機位看列車與海岸，再用兩台俯視相機分辨接縫和浪線鋸齒。每次只開一個瀏覽器。
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium,webkit} from 'playwright';
import sharp from 'sharp';
import {fromTM2} from '../landscape-web/engine/proj/tm2.mjs';

const base=process.env.BASE||'http://127.0.0.1:5179';
const folder=process.env.SHOTS;
const tag=process.env.COAST_TAG||'check';
const origin=[192*1280,1945*1280]; // 近景三格與 F48_486 相接的轉角
const failures=[];
const range=(a,b)=>Array.from({length:b-a+1},(_,i)=>a+i);

// 從實際地景鏡頭的投影抓海岸區域，避開路面與 UI。俯視時海在右，攝影點海在左。
// 讀最後一個暖色岸邊像素，允許白沫亮度和位置隨動畫改變。
async function measure(image,{anchor:[cx,cy],water},name,crests=new Set()) {
  const {data,info:{width,height}}=await sharp(image).removeAlpha().raw().toBuffer({resolveWithObject:true});
  const px=(x,y,c=0)=>data[(y*width+x)*3+c];
  const brightness=(x,y)=>(px(x,y)+px(x,y,1)+px(x,y,2))/3;
  const photo=name==='train'||name==='sea',north=name==='north';
  const rows=photo?range(cy-22,cy+36):north?range(cy-270,cy-30):range(cy-165,cy+177);
  const left=Math.max(0,cx-(photo?68:128)),right=Math.min(width-22,cx+(photo?46:192));
  assert(rows[0]>=0&&rows.at(-1)<height&&left<right,'量測區超出畫面');
  const xs=[];
  let gap=0,maxGap=0;
  for(const y of rows){
    const sand=x=>px(x,y)>px(x,y,2)+3&&px(x,y)>95;
    let edge;
    for(let x=left;x<=right;x++){
      if(!sand(x))continue;
      if(!photo)edge=x;
      else if(sand(x+1)&&sand(x+2)){edge=x;break}
    }
    assert(edge!==undefined,'未找到海岸 y='+y);
    xs.push(edge);
    if(!photo){
      if(range(edge+1,edge+20).some(x=>px(x,y)>175&&px(x,y,2)>175))crests.add(y);
      if(crests.has(y))gap=0;
      else maxGap=Math.max(maxGap,++gap);
    }
  }
  // 比較相距四列的跳寬、近乎垂直的連續長度。用 24 列弦中點偏差量鋸齒。
  const jump=Math.max(...xs.slice(4).map((x,i)=>Math.abs(x-xs[i])));
  if(photo){
    // 黑裂縫是一列比上下海面都暗的像素，沿北側圖磚邊分布。避開陸地和白浪。
    const [[ax,ay],[bx,by]]=water;
    let dark=0,count=0;
    for(let x=Math.max(5,bx);x<Math.min(width,ax-8);x++){
      const y=Math.round(ay+(x-ax)*(by-ay)/(bx-ax));
      if(y<5||y>=height-5)continue;
      if(range(y-3,y+3).some(t=>Math.min(brightness(x,t-1),brightness(x,t+1))-brightness(x,t)>13))dark++;
      count++;
    }
    // 直式的原機位看不到東邊海面，另以同一俯角向海側移動後補測。
    if(name==='sea'||width>height)assert(count>=24,'海面斷面太短');
    return {jump,dark,count};
  }
  const flat=Math.max(...xs.map((x,i)=>{
    let j=i;
    while(j<xs.length&&Math.abs(xs[j]-x)<2)j++;
    return j-i;
  }));
  const err=range(12,xs.length-13).map(i=>Math.abs((xs[i+12]+xs[i-12])/2-xs[i]));
  const rough=+(err.reduce((s,v)=>s+v,0)/err.length).toFixed(2);
  return {jump,flat,rough,maxGap,foam:crests.size};
}

async function run(browser,mobile) {
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:900},
    locale:'zh-TW',timezoneId:'Asia/Taipei',isMobile:mobile,hasTouch:mobile});
  const engine=mobile?'webkit':'chrome';
  page.on('pageerror',e=>failures.push([engine,e.message]));
  page.on('console',m=>{if(m.type()==='error'&&/shader|VALIDATE_STATUS/i.test(m.text()))failures.push([engine,m.text().slice(0,400)])});
  await page.addInitScript(()=>localStorage.setItem('trainmap-howto-seen','1'));
  await page.route('**/api/**',r=>r.fulfill({status:503,body:'{}',contentType:'application/json'}));
  await page.goto(base+'/?map=landscape&landscape=new&opening=0&ls.auto=0&g=all&photo=duoliang&sun=on',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.railIslandLandscapeWeb?.revealed&&state.ready&&photoRide?.pass&&!state.playing,
    null,{timeout:90000});
  const train=await page.evaluate(()=>{
    // 304 為基線班次。換表後仍用今天同一路向（金崙往瀧溪）通過機位的班次。
    const pass=photoRide.passes.find(p=>String(p.tr.train)==='304')||photoRide.passes.find(p=>p.dir===0);
    if(!pass)throw Error('今日多良攝影點沒有金崙往瀧溪的班次');
    photoRide.pass=pass;seekSimClock(pass.still);showPhotoPass();
    return String(pass.tr.train);
  });
  await page.waitForFunction(no=>{
    const box=M.raw.getContainer();
    return railIslandIntegration.renderer?.projectedCars().some(c=>c.id.split(':')[2]===no&&
      c.center.x>0&&c.center.x<box.clientWidth&&c.center.y>0&&c.center.y<box.clientHeight);
  },train,{timeout:30000});
  async function shoot(name,x,y,zoom){
    if(zoom){
      await page.evaluate(({center,zoom,sea})=>{
        cancelPhotoAlignment?.();M.raw.stop();M.raw.jumpTo({center,zoom,pitch:sea?70:0,bearing:sea?-174:0});
        document.body.style.visibility='hidden';railIslandLandscapeWeb.canvas.style.visibility='visible';
      },{center:fromTM2(origin[0]+x,origin[1]+y),zoom,sea:name==='sea'});
    }
    await page.waitForFunction(zoom=>{
      const s=railIslandLandscapeWeb,a=s.api();
      return !M.raw.isMoving()&&!s.state.pending&&s.revealed&&
        ['E191_N1944','E192_N1945'].every(id=>a.tiles.get(id)?.state==='ready')&&
        a.fars.get('F48_486')?.state==='ready'&&
        (zoom?Math.abs(M.raw.getZoom()-zoom)<.01:currentPhotoSpot()?.id==='duoliang');
    },zoom||0,{timeout:60000});
    const area=await page.evaluate(async({origin:[e,n],x,y,name})=>{
      const s=railIslandLandscapeWeb,{camera,origin}=s.api();
      for(let k=0;k<6;k++)await new Promise(r=>requestAnimationFrame(r));
      const box=s.canvas.getBoundingClientRect();
      const at=(dx,dy)=>{
        const p=camera.position.clone().set(e+dx-origin.e,0,origin.n-n-dy).project(camera);
        return [Math.round(box.left+(1+p.x)*box.width/2),Math.round(box.top+(1-p.y)*box.height/2)];
      };
      return {anchor:name==='top'?at(0,y):name==='sea'?at(0,-125):at(x,y),water:[at(45,0),at(155,0)]};
    },{origin,x,y,name});
    const file=folder?join(folder,'coast-'+tag+'-'+engine+'-'+(name==='train'?train:name)+'.png'):undefined;
    // 白沫會隨海浪消長，跨三個時刻累計出現過的列。每一幀仍要通過岸線跳寬檢查。
    const crests=new Set();
    let stats;
    for(let i=0;i<(name==='top'?3:1);i++){
      if(i)await page.waitForTimeout(420);
      const png=await page.screenshot({path:i?undefined:file,scale:'css'});
      const m=await measure(png,area,name,crests);
      if(stats){m.jump=Math.max(m.jump,stats.jump);m.flat=Math.max(m.flat,stats.flat)}
      stats=m;
    }
    console.log(engine,name==='train'?train:name,area,stats);
    if((name==='train'||name==='sea')&&(stats.jump>12||stats.dark>stats.count*.07))failures.push([engine,'攝影點海岸直角或暗線',stats]);
    if(name==='top'&&(stats.jump>16||stats.flat>75||stats.foam<25||stats.maxGap>105))
      failures.push([engine,'西側岸線接縫或浪花缺口',stats]);
    if(name==='north'&&stats.rough>2.5)failures.push([engine,'北側岸線鋸齒',stats]);
  }
  await shoot('train',0,-125);
  if(mobile)await shoot('sea',46,3,17.6);
  await shoot('top',12,-120,18.4);
  await shoot('north',45,0,18.7);
  await page.close();
}

if(folder)await mkdir(folder,{recursive:true});
for(const mobile of [false,true]){
  const browser=await (mobile?webkit:chromium).launch(mobile?{headless:true}:{headless:true,channel:'chrome'});
  try{await run(browser,mobile)}
  finally{await browser.close()}
}
assert.deepEqual(failures,[]);
console.log('PASS 多良海岸接縫、浪線與海面');
