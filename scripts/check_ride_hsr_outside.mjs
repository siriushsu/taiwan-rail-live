// 本機靜態網站啟動後，BASE=http://127.0.0.1:5179 THSR_MAIN=... node scripts/check_ride_hsr_outside.mjs
// 高鐵新竹站 0613 待避 0207。共用車外乘客模型的台鐵、林鐵與捷運也要能看見乘客且不退回車頭。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, webkit } from 'playwright';

const base = process.env.BASE || 'http://127.0.0.1:5179', shots = process.env.SHOTS;
if (shots) fs.mkdirSync(shots, { recursive:true });
const cases = [
  ['thsr-main-a', 3, 1180, '0613', '0207', 32050],
  ['thsr-main-b', 5, 375, '0810', '0112', 35722],
  ['afr-zhushan-b', 0, 414],
  ['mrt-Y-b', 4, 360],
  ['tra-yilan-a', 11, 768]
];

async function check(browser, engine, [line,stop,width,train,other,q]) {
  const mobile = width <= 768, area = line.startsWith('mrt-') ? '' : line.startsWith('tra-') ? 'tra/' : 'all/';
  const page = await browser.newPage({viewport:{width,height:mobile ? Math.max(844, Math.round(width*1.34)) : 730},
    isMobile:mobile, hasTouch:mobile, locale:'zh-TW', timezoneId:'Asia/Taipei', colorScheme:mobile?'dark':'light'});
  const bootErrors = [], errors = [];
  let tapped = false;
  page.on('pageerror', e => (tapped ? errors : bootErrors).push(String(e)));
  await page.route(/^(https:\/\/tiles\.railisland\.tw\/|http:\/\/(127\.0\.0\.1|localhost):\d+\/__landscape_tiles\/)/, async route => {
    try {
      const url = route.request().url().replace(base+'/__landscape_tiles/', 'https://tiles.railisland.tw/');
      if (process.env.THSR_MAIN && url.includes('/meet/thsr-main.json')) {
        await route.fulfill({path:process.env.THSR_MAIN, headers:{'access-control-allow-origin':'*'}});
        return;
      }
      const response = await route.fetch({url,timeout:25000});
      await route.fulfill({response, headers:{...response.headers(),'access-control-allow-origin':'*'}});
    } catch { await route.abort().catch(()=>{}); }
  });
  try {
    const params = new URLSearchParams({line,stop,run:'0',tw1at:'2026-12-30T08:00:00'});
    if (train) {
      params.set('date90','2026-12-30');
      params.set('train90',train);
      // 與離線逐班檢查相同，使用版控內的這天班表。
      await page.route('**/api/thsr-schedule?*',r=>r.fulfill({status:404}));
    }
    await page.goto(base+'/ride/'+area+'view/?'+params, {waitUntil:'domcontentloaded'});
    await page.waitForFunction(thsr=>window.ride?.cam90 && ride.state && window.lean90?.renderer &&
      !document.documentElement.classList.contains('s23loading') && (!thsr || window.meet90?.pick),!!train,{timeout:60000});
    const pick = await page.evaluate(async()=>{
      await window.trip23?.ready;
      core90.play(false);
      const m = window.meet90?.pick;
      return m && [m.t.n,m.dep,m.run];
    });
    const hold = async (time,frames) => page.evaluate(async ([time,frames,pick])=>{
      for(let i=0;i<frames;i++){
        core90.t=time?core90.trip.duration*(time-pick[1])/pick[2]:core90.t;
        window.ride.paint23?.();
        await new Promise(requestAnimationFrame);
      }
    },[time,frames,pick]);
    if(train) {assert.equal(pick[0],train);await hold(q-2,14);}
    const button = page.locator('#views19 button').filter({hasText:'車外'}).first();
    tapped = true;
    if (mobile) await button.tap(); else await button.click();
    await page.waitForFunction(()=>window.RideOutside?.on || window.RideOutside?.error);
    // 客室分批建立，剛按下時尚未進入以前溢位的那一列。
    for(let n=0; n<10; n++){
      await hold(q ? q-2 : null, 15);
      if(await page.evaluate(()=>RideOutside.error ||
        [...(RideOutside.own?.cabin?.rooms?.values() || [])].some(r=>r.ready && r.visible && r.count>0))) break;
    }
    let maxPeople=0;
    for (const sec of train?[q-2,q,q+1,q+2,q+4]:[null]) {
      await hold(sec,sec===q-2||!train?35:9);
      const a=await page.evaluate(other=>{
        const {on,ready,own,error}=RideOutside, textures=[];
        own?.root.traverseVisible(g=>{
          const image=g.material?.uniforms?.who9?.value?.image;
          if(image) {
            const a=g.geometry.getAttribute('aux');
            textures.push([image.height,g.parent.count,a.count ? a.getY(a.count-1) : -1]);
          }
        });
        const neighbor=lean90.scene.children.find(g=>g.name==='A9 班表會車')?.children.find(g=>g.name==='A9 '+other);
        return {on,ready,error,model:own?.key,textures,
          cars:neighbor?.visible && neighbor.children.filter(c=>c.visible && c.userData?.rail).length,
          overflow:document.documentElement.scrollWidth-innerWidth};
      },other);
      console.log(engine,line,stop,sec,JSON.stringify(a));
      assert(!a.error && a.on && a.ready, a.error || '車外視角退出');
      assert(a.textures.length && a.textures.every(([h,n,k])=>h===Math.max(1,n) && k===n-1), '車窗可見乘客與貼圖不符');
      maxPeople=Math.max(maxPeople,...a.textures.map(([,n])=>n));
      assert.equal(a.overflow,0);
      if(other) assert.equal(a.cars,12);
      if(shots && (!train || sec===q+1)) await page.screenshot({path:path.join(shots,engine+'-'+line+'.jpg'),quality:86});
    }
    if(train==='0613') assert(maxPeople>64, '車外至少需實際繪出一節超過 64 人的客室');
    assert.deepEqual(errors,[]);
    // 56559bebd 同一個 WebKit 視窗在啟動時，views22.js 的 footer 可能送出一次通知。
    // 獨立回報啟動結果，點車外之後的錯誤已全數列入上方斷言。
    if (bootErrors.length) {
      console.warn(engine,line,'點車外前的啟動訊息',bootErrors);
      const baseline = engine==='webkit' && line==='tra-yilan-a' ?
        ['ResizeObserver loop completed with undelivered notifications.'] : [];
      assert.deepEqual(bootErrors,baseline);
    }
  } finally { await page.close(); }
}

for(const [name,engine] of [['chrome',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true,...name==='chrome'?{channel:'chrome',args:['--mute-audio']}:{}});
  try {
    for(const c of cases) try { await check(browser,name,c); }
    catch(e) { console.error(name,c[0],e);process.exitCode=1; }
  } finally {await browser.close();}
}
