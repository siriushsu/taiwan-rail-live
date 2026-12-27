// 全台站間車頭、各站停車點車頭與兩側窗。另啟本機網站，BASE=http://127.0.0.1:5179 node scripts/verify_ride_scenery.mjs
// 預設跑三套車包的雙向目錄，會下載沿線素材。可指定一或多個站間，例如 tra-west-north-b/1 krtc-C-a/37
// SHOTS=/tmp/ride 儲存畫面與清單。JOBS 控制同時開幾個分頁。ENGINE=webkit 換引擎。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {chromium, webkit} from 'playwright';

const {BASE = 'http://127.0.0.1:5179', SHOTS, JOBS = '2', ENGINE = 'chromium'} = process.env;
const base = new URL(BASE).origin, engine = {chromium, webkit}[ENGINE];
assert(engine && Number.isInteger(+JOBS) && +JOBS > 0);
const legs = new Map();
for (const set of ['', 'all/', 'tra/']) {
  const window = {};
  vm.runInNewContext(fs.readFileSync(new URL('../ride/' + set + 'runtime/catalog.js', import.meta.url), 'utf8'), {window});
  for (const {id, stations} of window.catalog) {
    for (let k = 0; k + 1 < stations.length; k++) {
      legs.set(id + '/' + k, {id, k, set, last:k===stations.length-2, from:stations[k].name, to:stations[k+1].name});
    }
  }
}
const keys = process.argv.length > 2 ? process.argv.slice(2) : [...legs.keys()];
for (const key of keys) assert(legs.has(key), '查無站間 ' + key);
if (SHOTS) fs.mkdirSync(SHOTS, {recursive:true});
const browser = await engine.launch({headless:true, ...(engine === chromium ? {channel:'chromium'} : {})});
// 路口與平交道曾蓋過軌頂。保留重現里程，檢查鋼軌應穿過的畫面下半部。
const crossings = new Map([['ntdlrt-V-b/2',294.67],['ntdlrt-VB-b/3',294.67],
  ['ntdlrt-V-a/9',313.705],['afr-main-1-b/11',8612.015]]);
const results = [];
try {
  const context = await browser.newContext({viewport:{width:640,height:360}, locale:'zh-TW', timezoneId:'Asia/Taipei'});
  // 素材站只開放正式網域跨來源讀取。本機由測試端轉交，維持原始回應狀態。
  await context.route(/^(?:https:\/\/tiles\.railisland\.tw\/|http:\/\/(?:127\.0\.0\.1|localhost):\d+\/__landscape_tiles\/)/, async r => {
    try {
      const url = r.request().url().replace(base+'/__landscape_tiles/', 'https://tiles.railisland.tw/');
      const response = await r.fetch({url,timeout:20000});
      try { await r.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':'*'}}); }
      finally { await response.dispose(); }
    } catch { await r.abort().catch(()=>{}); }
  });

  async function check(key) {
    const {id,k,set,from,to,last} = legs.get(key), page = await context.newPage();
    const errors = [], samples = [], result = {key,from,to,samples,errors};
    results.push(result);
    page.on('pageerror', e => errors.push(e.message));
    // 站間載入失敗時車包會自己接住例外，不能只看 pageerror。
    const timer = setTimeout(()=>page.close().catch(()=>{}), 120000);
    try {
      await page.goto(base+'/ride/'+set+'view/?line='+id+'&stop='+k+'&run=0&tw1at=2026-12-26T12:00:00', {waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.rideFailed || (window.ride?.cam90 && window.core90?.trip &&
        window.views19 && !document.documentElement.classList.contains('s23loading')), null, {timeout:60000});
      const span = await page.evaluate(async () => {
        if (window.rideFailed) throw Error('車包載入失敗');
        await window.trip23?.ready;
        core90.play(false);
        views19.select('front');
        const n = ride.trip, run = window.trip23?.step.run ?? line90.where().c.r;
        return {id:core90.line.id,k:core90.leg,start:n.clock(0).s,end:n.clock(run).s,run};
      });
      assert(span.id===id && span.k===k && span.end>span.start, JSON.stringify(span));
      // 地景每 2 km 換一塊。涵蓋可行駛範圍內的每一塊，包括站心以外的實際停車點。
      const points = [];
      for (let x=Math.floor(span.start/2000)*2000; x<span.end; x+=2000)
        points.push((Math.max(x,span.start) + Math.min(x+2000,span.end))/2);
      points.push(Math.max(span.start, span.end-64));
      const plan = [];
      function stop(fraction,station) {
        for (const cam of ['front','left','right']) plan.push({cam,fraction,station});
      }
      stop(0,from);
      if (crossings.has(key)) points.push(crossings.get(key));
      for (const target of points.sort((a,b)=>a-b)) plan.push({cam:'front',target});
      if (last) stop(1,to);
      for (const {cam,station,target,fraction} of plan) {
        const pose = await page.evaluate(async ({cam,station,target,fraction,run}) => {
          const n=ride.trip;
          views19.select(cam);
          if (target!=null) {
            let a=0, b=run;
            for (let i=0; i<28; i++) {
              const t=(a+b)/2;
              if (n.clock(t).s<target) a=t; else b=t;
            }
            fraction=(a+b)/2/run;
          }
          // sample 會等遠山與這一塊的地景載入，缺檔時連同站間報出。
          await ride.sample(fraction,cam==='front'?'front':'salon');
          await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
          document.body.classList.add('clear');
          const eye=mm2gl.world.cam, {s,block,view,byWindow}=ride.state, p=n.at(s);
          // 林鐵第一分道與第二分道之間倒推，車身方向與里程方向相反。
          const d=eye.rotation.clone().setFromQuaternion(eye.quaternion,'YXZ').y - n.angle(s) - (n.reverse23 ? Math.PI : 0);
          return {s,block,view,cam:views19.choice,window:!!byWindow,station:station && (fraction?n.b:n.a).name,
            yaw:Math.atan2(Math.sin(d),Math.cos(d))*180/Math.PI,
            offset:Math.hypot(eye.position.x-p.x,eye.position.z-p.z),height:eye.position.y-p.y};
        }, {cam,station,target,fraction,run:span.run});
        samples.push(pose);
        const crossing = target!=null && target===crossings.get(key);
        if (SHOTS || crossing) {
          if (SHOTS) pose.file = id+'_'+k+'_'+samples.length+'.jpg';
          const jpg = await page.screenshot({type:'jpeg',path:SHOTS ? path.join(SHOTS,pose.file) : undefined,quality:88});
          if (crossing) {
            // 若整列幾乎同色，路面可能掩蓋了兩條鋼軌。只套用在這四處已核對的日景。
            pose.flatRows = await page.evaluate(async src=>{
              const img = new Image();
              img.src = 'data:image/jpeg;base64,'+src;
              await img.decode();
              const c=document.createElement('canvas'); c.width=640; c.height=360;
              const ctx=c.getContext('2d'); ctx.drawImage(img,0,0);
              const {data}=ctx.getImageData(244,216,153,140);
              let rows=0;
              for (let y=0;y<140;y++) {
                let lo=255,hi=0;
                for(let x=0;x<153;x++) {
                  const i=(153*y+x)*4,v=(data[i]+2*data[i+1]+data[i+2])/4;
                  lo=Math.min(lo,v); hi=Math.max(hi,v);
                }
                if(hi-lo<6) rows++;
              }
              return rows;
            },jpg.toString('base64'));
            assert(pose.flatRows<8,'鋼軌可能被遮住 '+JSON.stringify(pose));
          }
        }
        const want = target ?? (fraction?span.end:span.start);
        assert(pose.cam===cam && pose.station===station && Math.abs(pose.s-want)<.05 &&
          pose.block===Math.floor(pose.s/2000),JSON.stringify(pose));
        if(cam==='front') assert(pose.view==='front' && pose.offset<.01 && pose.height>1 &&
          pose.height<4 && Math.abs(pose.yaw)<3,JSON.stringify(pose));
        else assert(pose.view==='salon' && pose.window && Math.sign(pose.yaw)===(cam==='left'?1:-1),JSON.stringify(pose));
      }
    } catch (e) { errors.push(e.message); }
    finally {
      clearTimeout(timer);
      await page.close().catch(()=>{});
      console.log(key,from+'→'+to,samples.length,errors.length ? errors : '通過');
    }
  }
  const queue = keys.slice();
  await Promise.all(Array.from({length:+JOBS}, async()=>{while (queue.length) await check(queue.shift());}));
} finally { await browser.close(); }
if (SHOTS) fs.writeFileSync(path.join(SHOTS,'results.json'),JSON.stringify(results,null,2));
console.log(results.length+' 個方向別站間，'+results.reduce((n,r)=>n+r.samples.length,0)+' 格');
assert.deepEqual(results.filter(r=>r.errors.length).map(r=>r.key), []);
