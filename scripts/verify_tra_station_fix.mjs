// 台鐵分股後的進出站連續性、遊戲側別與實際月台面；另從兩個方向量雙線分離。
// node --no-warnings scripts/verify_tra_station_fix.mjs [--signal | --mesh | --longquan | --crossings | --decks [路線方向] [--list]]
// 以共用的無視窗檢查器執行車包，不另複製 Three.js 及月台切面邏輯。
// --decks 逐站逐方向實建一個站間，含車站細節。統計鋪面數，無法據此認定列車的當日調度。
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const src = new URL('./check_drive_platforms.mjs', import.meta.url);
const code = readFileSync(src, 'utf8').split('const began = Date.now()')[0].replaceAll('import.meta.url', JSON.stringify(src.href))
  .replace('return { page: open(url,', 'return { run, lines, page: open(url,')
  .replace('K.site(scene, t);', 'w.draw = K.site(scene, t); w.list = list;')
  .replace('WIDE = 6', 'WIDE = 65')
  .replace('const halves = [[], []]', `if (has('--decks')) {
    if (!w.RideStation) {
      run(read('ride/runtime/modules/station/branch.js'),'branch');
      run(read('ride/runtime/modules/station/ride-st6.js').replaceAll('import(', 'import90(').replace('window.RideStation = {','window.RideStation = { build,'),'st6');
      await w.RideStation.ready;
    }
    w.RideStation.build(scene,t,false);
  }
  const halves = [[], []]`)
  .replace('p[2] < low || p[2] > high', 'p[2] < (railsOnly ? -.18 : .1) || p[2] > (railsOnly ? .18 : 1.7)')
  .replace("const run = { date: '2026-12-24', dep: 36000, legs }", `if (specific) {
    for (const [k, l] of legs.entries()) {
      l.dep = k || specific.origin ? specific.dep * 60 : specific.arr * 60 - 300;
      l.arr = k || specific.origin ? l.dep + 300 : specific.arr * 60;
    }
  }
  const run = {date: '2026-12-30', no: specific?.no, dep: legs[0].dep, legs}`);
async function go() {
  const { default: assert } = await import('node:assert/strict');
  if (has('--decks')) {
    const {decks} = await load('ride/tra/runtime/trip/decks.mjs');
    const totals={};
    for (const id of dirIds.filter(v=>v.startsWith('tra-'))) {
      const {stations} = data(id);
      if (!stations.some(q=>decks[q.code])) continue;
      const {page:p} = await journey([{dirId:id,first:0,last:stations.length-2}],trio(id)[0].v);
      for(const [i,st] of stations.entries()) {
        if(!decks[st.code]) continue;
        const end = i ? 1 : 0, t=p.trip(i-end), objects=(await p.build(t))[end], at = end*t.length;
        // 只取承載旅客的鋪面，長椅的靠背和售票機頂不算月台。
        const paving = [];
        for (const o of objects) meshes(o, m => { if (/rail-paving|st6-.*floor/.test(m.name)) paving.push(m); });
        const {cuts} = slice(paving,t,at);
        const extra = [];
        for (const o of objects) meshes(o,m=>{if(m.name.startsWith('platform-st6-yard-floor'))extra.push(m.geometry.attributes.position.count);});
        let best=0, mid, hit=0, example=[], extraAt=0;
        for(let off=-160;off<=160;off+=4) {
          const cut=cuts[(REACH+off)/CUT],runs=[];
          for (const [l,r] of cut.filter(([l,r,h])=>Math.abs(h-1.05)<.136&&r-l>.01).sort((a,b)=>a[0]-b[0])) {
            if (runs.length&&l<=runs.at(-1)[1]+.16) runs.at(-1)[1]=Math.max(runs.at(-1)[1],r);
            else runs.push([l,r]);
          }
          const wide = runs.filter(([l,r])=>r-l>1.05);
          if(wide.length>best){best=wide.length;example=wide;extraAt=off;}
          if(!off)mid=wide;
          if(wide.length===decks[st.code].length) hit++;
        }
        const r=totals[st.code]??={code:st.code,name:st.name,n:decks[st.code].length,best:0,count:0,added:0,hit:0,all:0};
        r.count++;r.best=Math.max(best,r.best);if(extra.length)r.added++;
        if(hit){r.hit++;if(hit>=8)r.all++;}
        if (best > r.n) console.log('多出',id,st.name,'偏移',extraAt,best,'vs',r.n,example.map(a=>a.map(v=>v.toFixed(1)).join('~')).join(' '));
        if(has('--list')||best<r.n)console.log(id,i,st.code,st.name,'原圖',r.n,'峰值',best,'完整切面',hit,'新網格',extra.join(','),'中心',mid?.map(a=>a.map(v=>v.toFixed(1)).join('~')).join(' '),p.w.RideStation.state.error??'');
      }
    }
    const rows = Object.values(totals);
    const base = rows.filter(r=> !['1190','3230','4310','7380','6010','7110'].includes(r.code));
    console.log('站點方向組合', rows.reduce((n,r)=>n+r.count,0),'原查核',base.length,'有補畫',base.filter(r=>r.added).length,'各向齊',base.filter(r=>r.hit===r.count).length);
    if (!rows.length || rows.some(r=>r.hit!==r.count)) process.exitCode=1;
    console.log('台鐵站點',rows.length,'有補畫',rows.filter(r=>r.added).length,'至少一向齊',rows.filter(r=>r.hit).length,'兩向齊',rows.filter(r=>r.hit===r.count).length,'不齊', rows.filter(r=>r.hit!==r.count).map(r=>r.name).join(' '));
    return;
  }
  if (has('--longquan')) {
    // 正反向都要在進站和離站場景裡接通，避免切換站間後側線突然消失。
    railsOnly = true;
    const roads=JSON.parse(read('data/crossings.json')).crossings;
    const road=roads.filter(c=>c.lnId==='JIJI'&&c.name==='大石巷');
    assert.equal(road.length,1);
    assert.equal(road[0].tracks,2);
    assert.equal(road[0].elec,false);
    let count=0, peak=0;
    for (const id of ['tra-jiji-a','tra-jiji-b']) {
      const {page:p} = await journey([{dirId:id,first:0,last:data(id).legs.length-1}], trio(id)[0].v);
      const sign=id.endsWith('-a')?1:-1;
      for (const k of [2,3]) {
        const t=p.trip(k), home=k===2?t.length:0, at=x=>home+sign*x, z=at(-105);
        assert.equal((k===2?t.b:t.a).code,'3433');
        const {draw,list}=await p.build(t,{rails:true});
        draw(z);
        const {cuts}=slice(list.filter(o=>o.visible!==false),t,z,65);
        const side=x=>(t.yardRails1221?.(at(x))??[]).map(q=>sign*q.delta).sort((a,b)=>a-b);
        const where=id+'/'+k;
        assert.equal(t.style.at(at(-182.9)).way,'778853782',where);
        assert.equal(side(-160).length,2,where);
        assert.deepEqual([...side(-151.78)],[-4.313,-4.313],where);
        // 同一股依序從平交道、橋面轉出。檢查幾個獨立的 OSM 投影點，避免反向又偏回旅客線。
        for (const [x,d] of [[-164,-4.508],[-115.49,-4.333],[-78.89,-10.48],[-41.97,-25.86],[-3.99,-56.151]]) {
          assert.ok(Math.abs(side(x)[0]-d)<.02,where+' 側股位置 '+x);
        }
        function check(x,d) {
          const rail=cuts[Math.round((REACH+at(x)-z)/CUT)].filter(([l,r,h])=>Math.abs(h)<.035&&r-l<.14);
          const gap=Math.max(...[-.5675,.5675].map(off=>Math.min(...rail.map(([l,r])=>Math.abs((l+r)/2-sign*d-off)))));
          assert.ok(gap<.12,where+' 在 '+x+' m 軌頭差 '+gap+' m');
          peak=Math.max(peak,gap);
          count++;
        }
        for (let x=-182.5; x<=-152; x+=.5) {
          check(x,0);
          check(x,-4.313*(x+182.90)/31.12);
        }
        for(let x=-164;x<=-99;x+=.5) check(x,side(x)[0]);
      }
    }
    console.log('龍泉站西側兩向四場景，軌頭斷面',count,'最大差',peak.toFixed(3),'公尺');
    assert.equal(count,1020);
    return;
  }
  if (has('--crossings')) {
    // 以車包實際鋼軌驗證兩端股道和整條斜軌。把這批斜軌先拿掉重建同一站間，
    // 可以辨認既有站場線，也防止只量到 X 的另一撇就通過。
    railsOnly = true;
    const { crossings } = await load('ride/tra/runtime/trip/crossings.mjs');
    const { cuts } = JSON.parse(read('scripts/fixtures/tra_crossing_review.json'));
    const rows = new Map(cuts.map(c => [c[3]+'/'+c[0], c]));
    assert.equal(rows.size, cuts.length);
    let active, p, count = 0, failures = 0, points = 0, maxGap = 0;
    for (const [key, all] of Object.entries(crossings)) {
      const [id, index] = key.split('/');
      const paths = all.filter(([wid]) => rows.has(id+'/'+wid));
      if (!paths.length) continue;
      if (active !== id) {
        active = id;
        p = (await journey([{ dirId:id, first:0, last:data(id).legs.length-1 }], trio(id)[0].v)).page;
      }
      const control = p.trip(+index);
      control.crossings = all.filter(path => !paths.includes(path));
      const before = await p.build(control, {rails:true});
      const t = p.trip(+index), after = await p.build(t, {rails:true});
      for (const [wid,a,b,d,e] of paths) {
        const row = rows.get(id+'/'+wid);
        assert.equal(row[4], t.a.name+'→'+t.b.name);
        assert.deepEqual([a,b,d,e],row.slice(5,9));
        const z = (a+b)/2;
        function measureMesh({draw,list},trip) {
          draw(z);
          const {cuts} = slice(list.filter(o => o.visible!==false), trip, z, 25);
          return s => {
            const goal = d+(e-d)*(s-a)/(b-a)-(trip.stationOffset?.(s)??0);
            const rail = cuts[Math.round((REACH+s-z)/CUT)].filter(([l,r,h]) => Math.abs(h)<.035 && r-l<.14);
            return Math.max(...[-.5675,.5675].map(off => Math.min(...rail.map(([l,r]) => Math.abs((l+r)/2-goal-off)))));
          };
        }
        const old = measureMesh(before,control), now = measureMesh(after,t);
        for (const [s,q,rail] of [[a,d,row[9]],[b,e,row[10]]]) {
          const h = control.style.crossSection(s), own = control.stationOffset?.(s)??0;
          const tracks = [[0,control.style.at(s).way],
            ...control.style.neighbors(s,h).filter(v => Math.abs(v.y-h.y)<.3 && (v.type?.gauge??1067)===1067).map(v => [v.delta,v.type.way]),
            ...(control.yardRails1221?.(s,h)??[]).filter(v => Math.abs(v.rise)<.3).map(v => [v.delta,'y'])];
          // 渡線端點有時也正好是本線圖徵換號的節點，里程只存到公分。
          const endpoint = tracks.some(([delta,w]) => w===rail && Math.abs(delta+own-q)<.035)
            || (Math.abs(own-q)<.035 && [-.01,.01].some(dx => control.style.at(s+dx).way===rail));
          if (!endpoint) { console.log(key,wid,s,q,rail,'軌號不符',tracks); failures++; }
          assert.ok(old(s)<.12,[key,wid,s,'既有軌頭未接到端點',old(s)]);
        }
        let base = 0, n = 0, peak = 0;
        for (let j=-Math.floor((b-a)/(2*CUT)); j<=Math.floor((b-a)/(2*CUT)); j++) {
          const s=z+j*CUT;
          peak=Math.max(peak,now(s));
          points++;
          if (Math.abs(s-z)<(b-a)*.3) {n++; if (old(s)<.2) base++;}
        }
        maxGap=Math.max(maxGap,peak);
        count++;
        if (peak>.12 || base>n*.25) {
          console.log(key,wid,'既有斜軌符合',base,'/',n,'新軌頭最大差',peak);
          failures++;
        }
      }
    }
    assert.equal(count,rows.size);
    console.log('渡線',count,'兩端',2*count,'全程半公尺斷面',points,'軌頭最大差',maxGap.toFixed(3),'公尺，異常',failures);
    if (failures) process.exitCode=1;
    return;
  }
  if (has('--mesh')) {
    // 實切軌頭。檢查兩股中心間的斜軌，在中央 ±5 m 窗口每半公尺取樣。
    const {crossings} = await load('ride/tra/runtime/trip/crossings.mjs');
    railsOnly = true;
    let active, p, count = 0, bad = 0;
    for (const [key, paths] of Object.entries(crossings)) {
      const [id, i] = key.split('/');
      if (active !== id) {
        active = id;
        p = (await journey([{dirId:id, first:0, last:data(id).legs.length-1}], trio(id)[0].v)).page;
      }
      const t = p.trip(+i);
      await p.build(t);
      for (const [way, a, b, d, e] of paths) {
        const z = (a+b)/2;
        p.w.draw(z);
        const {cuts} = slice(p.w.list.filter(o => o.visible!==false), t, z);
        let found = 0;
        for(let j=-10; j<=10; j++){
          const at = z + j * CUT, goal = d + (e-d)*(at-a)/(b-a) - (t.stationOffset?.(at)??0);
          const rail = cuts[REACH/CUT+j].filter(([l,r,h])=>Math.abs(h)<.035 && r-l<.14);
          // 看兩邊的鋼軌都有軌頭，容許圖資跟車包軌心修順相差幾十公分。
          if ([-.5675,.5675].every(offset=>rail.some(([l,r])=>Math.abs((l+r)*.5-goal-offset)<.5))) found++;
        }
        count++;
        if (found<13) {console.log(key, way, '軌頂符合',found,'/21');bad++;}
      }
    }
    console.log('實切渡線',count,'不足 13 刀',bad);
    if (bad) process.exitCode=1;
    return;
  }
  // 枋野只停車不開門。重播在停車點剛停妥的一刻，分別驗終點、中途、起點。
  const { createTrip } = await load('drive/core/trip.js');
  for (const dirId of ['tra-south-link-a', 'tra-south-link-b']) {
    const k = data(dirId).stations.findIndex(s=>s.code==='5170');
    for (const [before, after] of [[1,0],[1,1],[0,1]]) {
      const vehicle = {...trio(dirId)[0].v, free:true, roam:true};
      const {run, lines, page:p, game} = await journey([{dirId, first:k-before, last:k+after-1}], vehicle);
      // 自由行駛的等速秒數與 drive/core/roam.js 一致。
      for (const leg of run.legs) Object.assign(leg, {fast:[0,leg.arr-leg.dep],plan:[0,1]});
      const end=game[0].stations[before];
      assert.equal(end.name,'枋野');
      assert.equal(end.side,undefined);
      assert.equal(end.platform,undefined);
      if (before) assert.equal(p.legs[0].clock(p.legs[0].run+3).door,0);
      if (after) assert.equal(p.legs[before].clock(-3).door,0);
      const config={mode:'free',free:'roam',assist:'easy'};
      if (before) config.resume={trip:{k:0, others:[], t:run.legs[0].arr, excused:0, owed:0, s:game[0].stopB, halted:true, late:0, v:0}};
      const controls={input:{power:0,brake:0,reverser:1,emergency:false,holdKmh:null},notch:{}};
      const trip=createTrip({vehicle,run,lines,config,controls});
      trip.paged(game[0]);
      for (let i=0;i<130;i++) {
        const f=trip.frame(.05);
        if(f.go) trip.paged(game[1]);
        assert.equal(f.doors,'closed');
      }
      assert.equal(trip.snap.phase,after?'running':'finished');
      if (after) assert.equal(trip.snap.leg.from,'枋野');
      console.log(dirId,'枋野', !before?'起點':after?'中途':'終點',trip.snap.phase,'門關閉');
    }
  }
  if (has('--signal')) return;
  const { assignedSide } = await load('ride/tra/runtime/trip/station-tracks.mjs');
  assert.equal(assignedSide('tra-west-south-a', 30, '3717', 566*60, 567*60), undefined);
  assert.equal(assignedSide('tra-west-south-b', 15, '3158', 591*60, 599*60, true), undefined);
  assert.equal(assignedSide('tra-west-south-b', 15, '3158', 591*60, 600*60), undefined);
  const check = async (id, i, no, arr, dep, side, way) => {
    specific = {no: String(no), arr, dep};
    const dirId = 'tra-' + id, pieces = [{dirId, first:i-1, last:i}], v = trio(dirId)[0].v;
    const {page:p} = await journey(pieces,v), a = p.trip(0), b = p.trip(1);
    for (let d = -110; d<=110; d+=10) {
      const l = a.position(a.length+d), r = b.position(d);
      assert.ok(Math.hypot(l[0]-r[0],l[1]-r[1]) < .05, id + '/' + i + ' 前後景錯位 ' + d);
    }
    assert.equal(a.style.to.side, side); assert.equal(b.style.from.side, side);
    if (way) assert.equal(b.style.at(0).way, String(way));
    console.log(dirId, b.a.name, no, b.style.at(0).way, side===1?'右':'左');
    await survey(dirId, pieces, [[0,1],[1,0]]);
  };
  for (const row of [
    ['south-link-a',2,3001,406,407,1], ['south-link-b',9,3006,464.5,465,-1],
    ['yilan-a',24,1211,921,921.5,1,194098376], ['yilan-a',24,4137,654,661,-1,806156104], ['yilan-b',2,4198,916,917,1,194098372],
    ['mountain-a',6,2005,444,444.5,-1,618741851], ['mountain-a',6,2223,1080,1086,1,522890640],
    ['west-north-a',31,1187,896,896.5,1,368596572], ['west-north-a',32,1187,899,902,-1,368596572],
    ['west-south-b',15,3158,591,599,1,1102288953], ['west-south-b',15,116,595,597,-1],
    ['mountain-b',13,2244,1138,1147,1,442202092], ['mountain-b',13,142,1143,1144,-1],
    ['west-south-a',36,3137,480,488,1,517641987], ['west-south-a',36,101,484,485,-1]
  ]) if (!has('--starts')) await check(...row);
  for (const [id,i,no,dep,side,way] of [
    ['tra-west-north-a',0,117,567,-1,525611061],['tra-west-north-a',0,1157,577,1,525611070],
    ['tra-west-north-a',0,1163,598,1,533464243],['tra-west-north-a',0,1161,618,-1,533464245],
    ['tra-west-south-a',30,3717,567,1,1102288952]
  ]) {
    specific = {no: String(no), dep, origin:true};
    const pieces = [{dirId:id,first:i,last:i}], {page:p}=await journey(pieces,trio(id)[0].v), t=p.trip(0);
    assert.equal(t.style.from.side,side);
    assert.equal(t.style.at(0).way,String(way));
    console.log(id,t.a.name,no,t.style.at(0).way,side===1?'右':'左');
    await survey(id,pieces,[[0,0]]);
    if (has('--list')) console.log(rows.slice(-3).map(r=>[r.name,r.car,faults(r),r.from,r.to]),
      [-170,-90,0,40,56,60,76].map(s=>[s,...t.style.neighbors(s,t.style.crossSection(s)).map(q=>+q.delta.toFixed(1))]));
  }
  specific = null;
  const failures = rows.filter(r => faults(r).length);
  for (const r of failures) console.log(r.name, r.car, r.half, faults(r), r.from, r.to, r.gapHi);
  console.log('停靠檢查', rows.length, '異常', failures.length);
  for(const [id,i,j,from,to] of [['coast',8,8,400,7020],['coast',16,0,4030,6750],['chengzhui',0,0,370,1900],['taitung',0,25,640,7640],['taitung',12,13,460,8960],['south-link',4,6,3120,19450]]){
    const one = async(dirId,k) => (await journey([{dirId, first:k,last:k}],trio(dirId)[0].v)).page.trip(0);
    const a = await one('tra-'+id+'-a', i), b = await one('tra-'+id+'-b', j);
    let min=Infinity,max=0, fail=0;
    for(let s=from;s<=to;s+=10) {
      const p=a.position(s), start=b.length*(1-s/a.length); let best=Infinity;
      for(let x=start-28;x<=start+28;x+=.5){const q=b.position(x);best=Math.min(best,Math.hypot(q[0]-p[0],q[1]-p[1]));}
      min=Math.min(min,best);max=Math.max(max,best);if(best<2.8)fail++;
    }
    console.log(id,i,'不同向股心間距', min.toFixed(2), max.toFixed(2),'低於 2.8 m 的斷面',fail);
    if (fail) process.exitCode=1;
  }
  if (failures.length) process.exitCode=1;
}
const output = spawnSync(process.execPath, ['--no-warnings','--input-type=module','-', ...process.argv.slice(2)], {
  input: 'let specific = null, railsOnly = false;\n' + code + '\nawait (' + go.toString() + ')();', stdio:['pipe','inherit','inherit']
});
process.exitCode = output.status ?? 1;
