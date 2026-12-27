// BASE=http://127.0.0.1:5179 node scripts/verify_ride_tra_cab.mjs
// 用車包畫出的世界相機量姿態。外澳站兩端各走一次，停在月台不動就切回車頭，
// 不能等開出去才量（接段修正走 32 m 就會歸零）。
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = process.env.BASE || 'http://127.0.0.1:5179';
async function check(browser, width, dir, side, colorScheme) {
  const mobile = width <= 768, stop = dir === 'a' ? 11 : 13;
  const page = await browser.newPage({
    viewport: {width, height: mobile ? 844 : 720}, hasTouch: mobile, isMobile: mobile,
    locale: 'zh-TW', timezoneId: 'Asia/Taipei', colorScheme, reducedMotion:'no-preference'
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.route(/^(?:https:\/\/tiles\.railisland\.tw\/|http:\/\/(?:127\.0\.0\.1|localhost):\d+\/__landscape_tiles\/)/, async route => {
    try {
      const url = route.request().url().replace(base+'/__landscape_tiles/', 'https://tiles.railisland.tw/');
      const response = await route.fetch({url,timeout:20000});
      await route.fulfill({response, headers:{...response.headers(),'access-control-allow-origin':'*'}});
    } catch { await route.abort().catch(()=>{}); }
  });
  const select = async view => {
    const selector = '#views19 [data-v="' + view + '"]';
    if (mobile) await page.tap(selector);
    else await page.click(selector);
    await page.waitForFunction(k => views19.choice === k, view);
  };
  const pose = () => page.evaluate(() => {
    ride.paint23();
    const n = ride.trip, {s} = ride.state, cam = mm2gl.world.cam;
    const r = cam.rotation.clone().setFromQuaternion(cam.quaternion,'YXZ'), a = r.y - n.angle(s);
    const p = n.at(s);
    return {yaw:Math.atan2(Math.sin(a),Math.cos(a))*180/Math.PI, roll:r.z*180/Math.PI,
      offset:Math.hypot(p.x-cam.position.x,p.z-cam.position.z)};
  });
  try {
    await page.goto(base + '/ride/tra/view/?line=tra-yilan-' + dir + '&stop=' + stop + '&run=0&tw1at=2026-12-26T12:00:00');
    await page.waitForFunction(()=>window.ride?.cam90 && !document.documentElement.classList.contains('s23loading'), null, {timeout:60000});
    await page.evaluate(async()=>{await trip23.ready; core90.play(false);});
    await select('front');
    const rolls = [];
    if (dir === 'b') {
      // 龜山往外澳先左後右。直接跳秒及重畫同一格不應受前一個鏡頭影響。
      for (const target of [690,1900,690]) {
        await page.evaluate(async m=>{
          const l = trip23.step;
          let a=0, b=l.run;
          for(let i=0;i<24;i++){const t=(a+b)/2; if(l.clock(t).s<m)a=t;else b=t;}
          await trip23.seek(l.a.depSec+(a+b)/2);
        }, target);
        const p = await pose();
        assert(p.offset < .001 && Math.abs(p.yaw)<1, JSON.stringify(p));
        rolls.push(p.roll);
      }
      assert(rolls[0]>1 && rolls[1]<-1 && Math.abs(rolls[0]-rolls[2])<.001, JSON.stringify(rolls));
      await page.emulateMedia({reducedMotion:'reduce'});
      await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
      assert(Math.abs((await pose()).roll)<.1, '減少動態效果仍有過彎傾角');
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
    await select(side);
    await page.evaluate(()=>{core90.t=trip23.step.run+trip23.step.hold-.1; ride.paint23();});
    await page.waitForFunction(()=>ride.state.byWindow);
    const before = await pose();
    await page.evaluate(async()=>{await prep90();});
    await page.waitForFunction(()=>window.N90?.ready);
    await page.evaluate(()=>{ride.swap23();});
    await page.waitForFunction(()=>trip23.step.a.name==='外澳' && ride.state.byWindow);
    const after = await pose();
    await select('front');
    const front = await pose();
    console.log({width,dir,side,rolls,windowYaw:[before.yaw,after.yaw],front});
    assert(before.yaw*(side==='left'?1:-1)>55 && Math.abs(after.yaw-before.yaw)<3, '靠窗過站重複旋轉');
    assert(Math.abs(front.yaw)<2 && front.offset<.001, '切回車頭方向不正或離開鋼軌');
    assert.deepEqual(errors,[]);
  } finally { await page.close(); }
}
for (const engine of [chromium,webkit]) {
  const browser = await engine.launch({headless:true, ...(engine===chromium?{channel:'chromium'}:{})});
  try {
    console.log(engine.name());
    await check(browser,1280,'b','right','light');
    await check(browser,engine===webkit?375:360,'a','left','dark');
    await check(browser,engine===webkit?768:414,'b','right','dark');
  } finally { await browser.close(); }
}
