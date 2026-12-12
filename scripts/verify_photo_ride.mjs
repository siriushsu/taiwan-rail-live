// BASE=http://127.0.0.1:5179 node scripts/verify_photo_ride.mjs
import assert from 'node:assert/strict';
import {chromium,webkit} from 'playwright';

const base=new URL(process.env.BASE||'http://127.0.0.1:5179');
const cases=['duoliang-station','mudan','luye','duoliang'];
async function run(browser,mobile) {
  const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1280,height:900},
    isMobile:mobile,hasTouch:mobile,locale:'zh-TW',timezoneId:'Asia/Taipei'});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(()=>localStorage.setItem('trainmap-howto-seen','1'));
  await page.route('**/api/**',r=>r.fulfill({status:503,body:'{}',contentType:'application/json'}));
  const press=async selector=>mobile?page.tap(selector):page.click(selector);
  const action=async a=>press('#photoRide [data-pr='+a+']');
  const phase=async p=>page.waitForFunction(p=>photoRide?.phase===p,p,{timeout:20000});
  const shot=async id=>{
    if(process.env.SHOTS) await page.screenshot({scale:'css',path:process.env.SHOTS+'/'+(mobile?'mobile-':'desktop-')+id+'.png'});
  };
  const open=async id=>{
    await page.evaluate(()=>railViewControls.open('angle'));
    await press('#viewScenes [data-scene="'+id+'"]');
  };
  const status=()=>page.evaluate(()=>({
    phase:photoRide?.phase,t:state.simSec,no:photoRide?.pass.tr.train,from:photoRide?.pass.u.name,to:photoRide?.pass.v.name,
    start:photoRide?.start,mid:photoRide?.pass.sec,end:photoRide?.end,speed:state.speedMult,playing:state.playing,
    spot:currentPhotoSpot()?.id,quiet:!!landscapeLabelPaint,live:state.clockAtNow,following:state.followTrain?.train
  }));
  const boot=async url=>{
    url.searchParams.set('opening','0');
    url.searchParams.set('ls.auto','0');
    url.searchParams.set('landscape','new');
    await page.goto(base.origin+'/'+url.search,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>state.ready && state.trains.length && window.railIslandLandscapeWeb?.revealed,null,{timeout:90000});
  };
  await boot(new URL('/?g=all&map=landscape&photo=changhua&sun=on',base));
  assert.equal(await page.locator('#photoRide').isVisible(),false);
  await page.evaluate(()=>{ if(state.playing)togglePlay();setSimSec(33021);setSpeed(5); });
  let shared,sharedInfo;
  for(const id of cases) {
    await open(id);
    await phase('still');
    const still=await status();
    console.log(id,still.no,still.t);
    assert.equal(still.playing,false);
    for(const reverse of [false,true]) {
      await action(reverse?'reverse':'play');
      await phase('playing');
      const pass=await status();
      assert.equal(pass.spot,id);
      assert.equal(pass.speed,1);
      assert.ok(pass.quiet && !pass.live && pass.t>=pass.start && pass.t<pass.mid);
      assert.equal(pass.from,reverse?still.to:still.from);
      assert.equal(pass.to,reverse?still.from:still.to);
      if(!reverse) {
        await action('play');
        await phase('paused');
        const held=await status();
        await page.waitForTimeout(180);
        assert.equal((await status()).t,held.t);
        await action('play');
        await phase('playing');
      }
      // 讓第一趟以原速通過，其餘用產品的倍速控制加速接近機位，入鏡後回到原速。
      if(reverse || id!==cases[0]) await page.evaluate(()=>setSpeed(5));
      await page.waitForFunction(()=>state.simSec>=photoRide.pass.sec-1.5);
      await page.evaluate(()=>setSpeed(1));
      await page.waitForFunction(()=>railIslandIntegration.renderer?.projectedCars().some(c=>
        c.id.split(':')[2]===String(photoRide.pass.tr.train) && c.center.x>0 && c.center.x<M.raw.getContainer().clientWidth &&
        c.center.y>0 && c.center.y<M.raw.getContainer().clientHeight),null,{timeout:5000});
      await shot(id+(reverse?'-reverse':''));
      if(id==='mudan' && reverse) {
        await action('play');
        shared=new URL(await page.evaluate(()=>buildShareUrl()));
        sharedInfo=await status();
        assert.equal(shared.searchParams.get('ride'),String(pass.no));
        await action('play');
      }
      if(id==='duoliang' && reverse) {
        await page.evaluate(()=>setSpeed(5));
        await page.waitForFunction(()=>state.simSec>=photoRide.pass.sec+28);
        await action('play');
        await phase('paused');
        assert.ok(await page.evaluate(()=>M.raw.railIslandPhotoWatching && !state.playing));
        await shot('tunnel');
        await action('play');
      }
      if(reverse || id!==cases[0]) await page.evaluate(()=>setSpeed(15));
      await phase('ended');
      const end=await status();
      assert.equal(end.t,pass.end);assert.equal(end.playing,false);assert.equal(end.spot,id);
      await action('play');
      await phase('playing');
      const replay=await status();
      assert.equal(replay.no,pass.no);assert.equal(replay.start,pass.start);assert.ok(replay.t<pass.mid);
      console.log('重播',pass.no,pass.from,pass.to,pass.start,pass.mid,pass.end);
    }
    await action('close');
    const restored=await status();
    assert.ok(!restored.phase && !restored.quiet && !restored.playing);
    assert.equal(await page.evaluate(()=>M.raw.railIslandPhotoWatching),undefined);
    assert.equal(restored.t,33021);assert.equal(restored.speed,5);
    assert.ok(await page.evaluate(()=>Math.abs(M.raw.getCenter().lng-120.5401)<.00005));
  }
  await boot(shared);
  await phase('paused');
  const reopened=await status();
  assert.equal(reopened.t,Math.floor(sharedInfo.t));
  assert.equal(reopened.no,sharedInfo.no);
  await action('follow');
  await page.waitForFunction(()=>state.followTrain && !photoRide && state.playing);
  assert.equal((await status()).following,sharedInfo.no);
  await page.evaluate(()=>setSimSec(state.simSec+1));
  await open('duoliang');
  await action('play');
  await action('close');
  assert.equal((await status()).following,sharedInfo.no);
  assert.equal(await page.evaluate(()=>state.followTimeJumped),true);
  await open('luye');
  await action('play');
  await page.evaluate(()=>setSimSec(42000));
  assert.equal((await status()).phase,undefined);
  await page.evaluate(()=>jumpToNow());
  await open('mudan');
  await action('close');
  assert.equal((await status()).live,true);
  // 既有群組可能仍留有台鐵陣列。由街圖的捷運分頁進入仍須真的切換到表定模式。
  await page.evaluate(()=>{
    chooseBasemap('light');
    selectGroup(GROUPS.find(g=>g.id==='metro'),true);
    if(state.playing) togglePlay();
    setSimSec(32891);
    setSpeed(3);
  });
  await open('mudan');
  await action('play');
  await phase('playing');
  assert.equal(await page.evaluate(()=>state.mode),'sched');
  await action('close');
  assert.deepEqual(await page.evaluate(()=>[state.group,state.mode,state.basemap,state.simSec,state.speedMult,state.playing]),
    ['metro','freq','map',32891,3,false]);
  await open('mudan');
  await action('reverse');
  await page.evaluate(()=>setAmbient(true));
  assert.equal(await page.evaluate(()=>!photoRide && state.ambient && state.playing),true);
  await page.evaluate(()=>setAmbient(false));
  assert.deepEqual(await page.evaluate(()=>state._tickErrs||[]),[]);
  assert.deepEqual(errors,[]);
  await page.close();
}
for(const engine of [chromium,webkit]) {
  const browser=await engine.launch({headless:true,...(engine===chromium?{channel:'chrome'}:{})});
  try { await run(browser,engine===webkit); console.log(engine.name(),'通過'); }
  finally { await browser.close(); }
}
