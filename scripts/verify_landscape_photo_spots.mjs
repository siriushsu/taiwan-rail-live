// 執行：BASE=http://127.0.0.1:5188 node scripts/verify_landscape_photo_spots.mjs
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {chromium,webkit} from 'playwright';
import sharp from 'sharp';

// 在兩方向的表定車最接近站房時，直接量月台中段還看得到多少車頂。
// 單驗投影座標抓不到站房在深度緩衝區把車蓋住的問題。
async function checkPlatforms(page) {
  const passes=await page.evaluate(()=>{
    const section=RAIL_PHOTO_SPOTS.find(s=>s.id==='duoliang').section;
    const anchor=[120.9588954,22.5074983];
    cancelPhotoAlignment?.();
    M.raw.jumpTo({center:anchor,zoom:18.82,pitch:12,bearing:-25});
    return [section,[...section].reverse()].map(([a,b])=>{
      let best=null;
      for(const tr of state.trains) for(let i=1;i<tr.stops.length;i++) {
        const u=tr.stops[i-1],v=tr.stops[i],rank=Math.abs(u.depSec-39600);
        if(u.name!==a || v.name!==b || v.arrSec<=u.depSec || rank>=(best?.rank??Infinity)) continue;
        let nearest=Infinity;
        for(let sec=u.depSec;sec<=v.arrSec;sec++) {
          const p=trainPosAt(tr,sec); if(!p) continue;
          const d=Math.hypot((p.lon-anchor[0])*102820,(p.lat-anchor[1])*111000);
          if(d<nearest) {nearest=d;best={a,b,no:tr.train,sec,rank,d};}
        }
      }
      return best;
    });
  });
  await page.waitForFunction(()=>Number.isFinite(M.raw.railIslandGround?.railTop('146741887',120.959016,22.507448)) &&
    M.raw.railIslandGround?.sun?.strength>0 && !railIslandLandscapeWeb.state.pending,null,{timeout:60000});
  for(const pass of passes) {
    assert.ok(pass?.d<25,JSON.stringify(pass));
    await page.evaluate(sec=>{setSimSec(sec);M.raw.triggerRepaint();},pass.sec);
    await page.waitForFunction(no=>railIslandIntegration.renderer?.projectedCars().some(c=>c.id.split(':')[2]===no &&
      c.center.x>80 && c.center.x<310 && c.center.y>345 && c.center.y<575),pass.no);
    await page.waitForTimeout(650);
    const png=await page.screenshot({scale:'css',...(process.env.SHOTS?{path:process.env.SHOTS+'/pass-'+pass.no+'.png'}:{})});
    const {data,info}=await sharp(png).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let roof=0;
    for(let x=95;x<265;x++) for(let y=375;y<565;y++) {
      if(Math.abs(x*.9+y-642)>30)continue;
      const i=(y*info.width+x)*3;
      if(Math.min(data[i],data[i+1],data[i+2])>175) roof++;
    }
    console.log(pass.a,pass.b,pass.no,pass.sec,'月台中段車頂像素',roof);
    assert.ok(roof>900,'車頂在月台中段被遮住');
  }
}

const assets=new URL('../landscape-web/models/duoliang/',import.meta.url);
const meta=JSON.parse(await readFile(new URL('model.json',assets),'utf8'));
const {file,sha256,vertexCount,drawGroups}=meta.lods.near;
const mesh=await readFile(new URL(file,assets));
assert.equal(createHash('sha256').update(mesh).digest('hex'),sha256);
assert.equal(mesh.length,vertexCount*24);
assert.equal(drawGroups.reduce((n,g)=>n+g.count,0),vertexCount);

for(const mobile of [false,true]){
  const browser=mobile?await webkit.launch({headless:true}):await chromium.launch({headless:true,channel:'chrome'});
  try{
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1240,height:820},isMobile:mobile,hasTouch:mobile,locale:'zh-TW',timezoneId:'Asia/Taipei'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('trainmap-howto-seen','1'));
    const url=new URL(process.env.BASE||'http://127.0.0.1:5179');
    await page.route('**/api/**',r=>r.fulfill({status:503,contentType:'application/json',body:'{}'}));
    url.search=new URLSearchParams({map:'landscape',landscape:'new',opening:'0',g:'all','ls.auto':'0',photo:'duoliang-station',sun:'on'});
    await page.goto(url.href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.railIslandLandscapeWeb?.revealed &&
      M.raw.getLayer('landscape-duoliang-station')?.implementation.ready && !state.playing,null,{timeout:60000});
    assert.ok(await page.evaluate(()=>Math.abs(M.raw.getCenter().lng-120.95890)<.00002));
    if(mobile) await checkPlatforms(page);
    await page.evaluate(()=>railViewControls.open('angle'));
    const spot=page.locator('#viewScenes [data-scene="mudan"]');
    await spot.scrollIntoViewIfNeeded();
    assert.ok(await spot.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));}));
    if(mobile) await spot.tap(); else await spot.click();
    const framed=portrait=>Math.abs(M.raw.getCenter().lng-121.85256)<.00002 &&
      Math.abs(M.raw.getBearing()-(portrait?132:128.208))<.1 && Math.abs(M.raw.getPitch()-(portrait?70:74))<.5 &&
      !M.raw.getLayer('landscape-duoliang-station') && !state.playing;
    await page.waitForFunction(framed,mobile,{timeout:15000});
    await page.waitForTimeout(1100);
    assert.ok(await page.evaluate(framed,mobile));
    const saved=await page.evaluate(()=>({url:buildShareUrl(),sec:state.simSec,zoom:M.raw.getZoom(),camera:framedPhoto.camera}));
    console.log('牡丹分享',saved);
    const share=new URL(saved.url);
    assert.equal(share.searchParams.get('photo'),'mudan');
    assert.equal(share.searchParams.get('paused'),'1');
    share.searchParams.set('landscape','new');
    share.searchParams.set('ls.auto','0');
    share.searchParams.set('opening','0');
    await page.goto(url.origin+'/'+share.search,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.railIslandLandscapeWeb?.revealed && state.ready,null,{timeout:60000});
    await page.waitForFunction(framed,mobile,{timeout:15000});
    assert.equal(await page.evaluate(()=>state.simSec),saved.sec);
    assert.ok(Math.abs(await page.evaluate(()=>M.raw.getZoom())-saved.zoom)<.08);
    if(mobile){
      for(const [width,height] of [[844,390],[360,760],[375,820],[390,844],[414,896],[768,1024]]) {
        await page.setViewportSize({width,height});
        await page.waitForFunction(w=>M.raw.getContainer().clientWidth===w,width);
        await page.waitForFunction(framed,width<height,{timeout:10000});
        await page.waitForFunction(()=>Math.abs(M.raw.getZoom()-photoCamera(framedPhoto.spot).zoom)<.06);
        assert.equal(await page.evaluate(()=>state.simSec),saved.sec);
        assert.equal(new URL(await page.evaluate(()=>buildShareUrl())).searchParams.get('photo'),'mudan');
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        console.log('旋轉、調整寬度後保留牡丹原時刻',width,height);
      }
    }else{
      const canvas=await page.locator('.maplibregl-canvas').boundingBox();
      const x=canvas.x+canvas.width*.48,y=canvas.y+canvas.height*.48;
      await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+100,y+35,{steps:12});await page.mouse.up();
      await page.waitForFunction(()=>Math.abs(M.raw.getCenter().lng-121.85256)>.00003);
      assert.ok(!new URL(await page.evaluate(()=>buildShareUrl())).searchParams.has('photo'));
      await page.setViewportSize({width:720,height:900});
      await page.waitForFunction(()=>innerWidth===720 && M.raw.transform.width===M.raw.getContainer().clientWidth &&
        M.raw.transform.width<=innerWidth && !M.raw.isMoving());
      assert.ok(await page.evaluate(()=>Math.abs(M.raw.getCenter().lng-121.85256)>.00003));
      assert.ok(!new URL(await page.evaluate(()=>buildShareUrl())).searchParams.has('photo'));
    }
    assert.deepEqual(errors,[]);
    console.log(mobile?'WebKit 觸控':'Chromium 拖曳','多良模型、取景方位與班表回放通過');
    await page.close();
  }finally{await browser.close();}
}
