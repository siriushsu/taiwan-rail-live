// 本機網站啟動後執行 BASE=http://127.0.0.1:5179 node scripts/verify_ride_windows.mjs
// 加 --all 比對其他路線的兩側車窗。設 SHOTS 會留下測試截圖。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { SEATS } from '../ride/tra/runtime/modules/outside/seats.mjs';

const base = process.env.BASE || 'http://127.0.0.1:5179', shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive:true });
const stops = [
  ['krtc-C-b', 15, 1280, 'klrt-citadis'], // 龍華國小 → 聯合醫院，下一段只有 377.56 公尺
  ['krtc-C-a', 21, 375, 'klrt-citadis'],  // 美術館 → 聯合醫院
  ['krtc-C-a', 2, 360, 'klrt-urbos3'],
  ['krtc-C-b', 34, 768, 'klrt-urbos3'],
  ['krtc-C-b', 7, 414, 'klrt-citadis'],
  // 哈瑪星是兩種代表車的交界。實際上車後兩向都應維持同一款，自己開則優先保留指定的車款。
  ['krtc-C-a', 12, 1024, 'klrt-urbos3'],
  ['krtc-C-b', 24, 375, 'klrt-citadis'],
  ['krtc-C-a', 12, 414, 'klrt-citadis', 'klrt-citadis'],
  ['krtc-C-b', 24, 1024, 'klrt-urbos3', 'klrt-urbos3'],
  ['krtc-C-b', 24, 768, 'klrt-citadis', 'danhai-lrt'] // 跨線試開時，車包沿用本線客室
];
const extra = [
  ['mrt-BR-a',1], ['mrt-BL-b',2], ['mrt-R-a',15], ['mrt-Y-b',4], ['mrt-G-a',2],
  ['mrt-O_LUZHOU-a',3], ['mrt-O_XINZHUANG-b',2], ['mrt-G_XBT-b',0], ['mrt-R_XBT-a',0],
  ['ntdlrt-V-a',4], ['ntdlrt-VB-b',5], ['ntalrt-K-a',2], ['sanying-LB-b',2], ['tmrt-TG-a',3],
  ['tymc-A-a',3], ['tymc-A-b',6,414,null,'tymc-express'], ['krtc-KR-b',3], ['krtc-KO-a',2],
  ['thsr-main-a',3], ['afr-zhushan-b',0], ['tra-yilan-a',11],
  ['mrt-G_XBT-a',0], ['mrt-BR-b',20,375,null,'bt370'], ['tmrt-TG-b',9,1024,null,'tmrt-green']
];
async function tiles(page) {
  await page.route(/^(https:\/\/tiles\.railisland\.tw\/|http:\/\/(127\.0\.0\.1|localhost):\d+\/__landscape_tiles\/)/, async route => {
    try {
      const url = route.request().url().replace(base+'/__landscape_tiles/', 'https://tiles.railisland.tw/');
      const response = await route.fetch({url,timeout:25000});
      await route.fulfill({response, headers:{...response.headers(),'access-control-allow-origin':'*'}});
    } catch { await route.abort().catch(()=>{}); }
  });
}
async function check(browser, line, stop, width=1024, tram, unit) {
  const mobile = width <= 768, area = line.startsWith('mrt-') ? '' : line.startsWith('tra-') ? 'tra/' : 'all/';
  const page = await browser.newPage({ viewport:{width,height:mobile?844:720}, hasTouch:mobile, isMobile:mobile,
    locale:'zh-TW', timezoneId:'Asia/Taipei', colorScheme:mobile?'dark':'light' });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await tiles(page);
  const button = view => '#views19 [data-v="'+view+'"]';
  const pose = () => page.evaluate(() => {
    const n = ride.trip, {s,byWindow} = ride.state, cam = mm2gl.world.cam, {x,z} = ride.cam90;
    const a = cam.rotation.clone().setFromQuaternion(cam.quaternion,'YXZ').y - n.angle(s);
    const yaw = Math.atan2(Math.sin(a),Math.cos(a))*180/Math.PI;
    const p = n.at(s), longitudinal = (cam.position.x-p.x)*Math.sin(n.angle(s)) + (cam.position.z-p.z)*Math.cos(n.angle(s));
    return {x,z,yaw,longitudinal,byWindow,view:views19.choice,unit:n.fleet39?.id,
      glass:RideWindow.state.seat?.w, side:RideWindow.side, error:RideWindow.error, offset:window.rideDoors?.offset};
  });
  const select = async view => {
    if (mobile) await page.tap(button(view)); else await page.click(button(view));
    await page.waitForFunction(v => views19.choice===v && (v==='front'? ride.state.view==='front' :
      ride.state.view==='salon' && (v==='salon' ? !ride.state.byWindow :
        ride.state.byWindow && RideWindow.state.seat?.s===(v==='left'?-1:1))), view, { timeout:7500 });
    const p = await pose();
    assert(!p.error, String(p.error));
    if (view==='left'||view==='right') {
      const sign = view==='left' ? -1 : 1;
      assert(p.side===sign && p.glass?.x*sign>.6 && p.glass.w>.6 && p.glass.h>.4 && -sign*p.yaw>50 && -sign*p.yaw<120, JSON.stringify(p));
    }
    if (tram) {
      assert.equal(p.unit,tram);
      // 兩款高雄輕軌都是車包模型長度 34 m。四組門中心要在車頭和車尾之間。
      const {doors,gap} = SEATS[tram], origin = tram==='klrt-citadis' ? 0 : 13.585;
      assert(doors.every(z => p.offset-origin-z>gap/2 && p.offset-origin-z<34-gap/2),JSON.stringify(p));
      if (view==='front') assert(Math.abs(p.yaw)<1 && Math.abs(p.longitudinal)<.01,JSON.stringify(p));
      else assert(p.longitudinal>0 && p.longitudinal<34,JSON.stringify(p));
    }
    if (shots) await page.screenshot({path:path.join(shots,[browser.browserType().name(),line,stop,width,view].join('-')+'.jpg'),quality:87});
    return p;
  };
  try {
    const params = new URLSearchParams({line,stop,run:'0',tw1at:'2026-12-26T12:00:00'});
    if (unit) params.set('unit',unit);
    if (unit && unit!=='tymc-express') {
      params.set('drive','1');
      params.set('body',({'klrt-urbos3':'caf','klrt-citadis':'citadis','danhai-lrt':'danhai'})[unit] || unit);
    }
    await page.goto(base+'/ride/'+area+'view/?'+params);
    await page.waitForFunction(()=>window.ride?.cam90 && !document.documentElement.classList.contains('s23loading'),null,{timeout:60000});
    await page.evaluate(async()=>{await window.trip23?.ready; core90.play(false);});
    if (tram) {
      await page.waitForFunction(()=>window.line90?.where);
      await page.evaluate(()=>{core90.t=line90.where().c.r;});
      await page.waitForFunction(()=>window.N90?.ready && ride.state.v<.01,null,{timeout:40000});
    }
    const views=['salon','left','right'], before=[];
    for (const view of views) before.push(await select(view));
    const movement = [];
    if (tram) {
      assert(await page.evaluate(()=>ride.swap21(-4)));
      await page.waitForFunction(k=>ride.cam90.leg===k && ride.state.byWindow,stop+1);
      for(const i of [2,0,1]){
        const a=before[i], b=await select(views[i]), d=Math.hypot(b.x-a.x,b.z-a.z);
        movement.push(+d.toFixed(3));
        assert(d<.03 && Math.abs(a.yaw-b.yaw)<.2, JSON.stringify({a,b,d}));
      }
    }
    await select('front');
    if (tram) {
      const car = await page.evaluate(async () => {
        await RideOutside.load();
        return [tail90.model,tail90.trainLen,RideOutside.own?.key,RideOutside.error];
      });
      assert.deepEqual(car,[tram,34,tram,null]);
    }
    assert.deepEqual(errors,[]);
    console.log(browser.browserType().name(),line,stop,width,before[1].unit,'兩側角度',before.slice(1).map(p=>+p.yaw.toFixed(2)), '過站位移 m',movement);
  } finally { await page.close(); }
}
// 七張往小碧潭。動捕載入前，簡易人物合成一批。和暫時不畫旅客的控制組比像素，
// 左窗不應有遮擋，右窗仍能看見月台旅客，回車內也仍能看見乘客。
async function checkCrowd(browser) {
  const {default:sharp} = await import('sharp');
  const page = await browser.newPage({ viewport:{width:640,height:360},locale:'zh-TW',timezoneId:'Asia/Taipei' });
  try {
    await tiles(page);
    await page.route('**/modules/people/real/riders.mjs*', r=>r.abort());
    await page.goto(base+'/ride/view/?line=mrt-G_XBT-a&stop=0&run=0&tw1at=2026-12-26T12:00:00');
    await page.waitForFunction(()=>window.ride?.cam90 && window.lean90?.renderer && window.views19);
    await page.evaluate(()=>{
      core90.play(false);
      const r = lean90.renderer, draw = r.render;
      r.render = Object.assign(function(sc) {
        const hidden = [];
        if (window.omit) sc.traverseVisible(o=>{if (o.name.includes(window.omit)) hidden.push(o);});
        for (const o of hidden) o.visible=false;
        try { return draw.apply(this,arguments); } finally { for (const o of hidden) o.visible=true; }
      },draw);
    });
    const percent = [];
    for (const view of ['left','right','salon']) {
      const frame = async omit => {
        await page.evaluate(async ({view,omit})=>{
          window.omit=omit;
          views19.select(view);
          await ride.sample(0,'salon');
          await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
          document.body.classList.add('clear');
        },{view,omit});
        const png = await page.screenshot();
        if (shots && !omit) fs.writeFileSync(path.join(shots,browser.browserType().name()+'-qizhang-'+view+'.png'),png);
        return sharp(png).removeAlpha().extract({left:50,top:100,width:530,height:190}).raw().toBuffer();
      };
      const a = await frame(null), b = await frame(view==='right'?'月台旅客':'車內旅客');
      let count=0;
      for (let i=0;i<a.length;i+=3) {
        if (Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>100) count++;
      }
      percent.push(+(count*300/a.length).toFixed(2));
    }
    console.log(browser.browserType().name(),'七張左窗、右窗、車內旅客面積 %',percent);
    assert(percent[0]<5 && percent[1]>.3 && percent[2]>.3,JSON.stringify(percent));
  } finally { await page.close(); }
}
for(const engine of [chromium,webkit]){
  if(process.env.ENGINE && process.env.ENGINE!==engine.name())continue;
  const browser=await engine.launch({headless:true,...(engine===chromium?{channel:'chromium'}:{})});
  try {
    const filter = process.argv.slice(2);
    const cases = filter.length ? [...stops,...extra].filter(([line])=>filter.includes('--all') || filter.includes(line)) : stops;
    assert(cases.length,'找不到指定的測試路線');
    if (!filter.length || cases.some(([line])=>line==='mrt-G_XBT-a')) await checkCrowd(browser);
    for (const args of cases) {
      try {await check(browser,...args);} catch(error){console.error(engine.name(),args,error);process.exitCode=1;}
    }
  } finally {await browser.close();}
}
