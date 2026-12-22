import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrackClearance} from './track-clearance.js';

// 12/14 08:49 開頁只有 08:37:10 的同一包。時刻與車長取重播，區間用可手算的線性片段。
// 禁用下一輪或同日後續實報，測試只提供兩車當輪的鶯歌、桃園回報。
const day='2026-12-14', source=31030, start=31740;
const station=(name,arrSec,depSec=arrSec,stop=true)=>({name,arrSec,depSec,stop});
function attempt(reverse,mode='',dt=0){
  const now=start+dt;
  const a={sys:'tra_sched',_rday:day,train:'1136',stops:[
    station('鶯歌',30360,30420),station('山佳',30660,30720),station('南樹林',30870,30930),
    station('樹林',31080,31140),station('浮洲',31320,31380),station('板橋',31560,31620)]};
  const b={sys:'tra_sched',_rday:day,train:'2008',stops:[
    station('桃園',30240,30360),station('鳳鳴',30533,30533,false),station('鶯歌',30810,30900),
    station('山佳',31143,31143,false),station('南樹林',31222,31222,false),station('樹林',31350,31440),
    station('浮洲',31620.19785463707,31620.19785463707,false),station('板橋',31800,31920)]};
  const c={sys:'tra_sched',_rday:day,train:'第三車',stops:[]};
  const qa={day,sta:'1070',status:2,delay:7,stopIndex:0,eventSec:30420,elapsedSec:190};
  const qb={day,sta:'1080',status:2,delay:2,stopIndex:0,eventSec:30360,elapsedSec:550};
  const obs=new Map([[a.train,qa],[b.train,qb]]), previous=new Map(), holds=new Map(), writes=[];
  if(mode==='下游發車先後改變') b.stops.at(-1).depSec++;
  if(mode==='前站發車先後改變') a.stops[3].depSec++;
  if(mode==='有中途待避') b.stops[3]._plannedDwell=true;
  if(mode==='不同路線') b.stops[4].name='他站';
  if(mode==='同站') qb.sta=qa.sta;
  if(mode==='跨日') qb.day='2026-12-13';
  if(mode==='過夜車') a.stops._prevNight=true;
  if(mode==='已在站內') qb.status=1;
  if(mode==='缺報') obs.delete(b.train);
  if(mode==='乘客回報') b._crowdV=1;
  if(mode==='非同一包') qb.elapsedSec--;
  if(mode==='已錨定') qa.anchored=true;
  if(mode==='未到實報時間') qa.elapsedSec=-1;
  if(mode==='改辦客') b.stops[6].stop=true;
  const route=rev=>({path:{d:[0,6000]},edges:[{edgeId:'main',a:rev?1:0,b:rev?0:1}]});
  const path=route(reverse), other=route(!reverse);
  const pastRoute=route(reverse);
  if (mode==='無共線') pastRoute.edges[0].edgeId='other';
  const key=t=>t.train, length=()=>160, delay=t=>t===a?420:t===b?120:0;
  const pass=b.stops[6].arrSec, posAt=(t,time)=>{
    if (t===a && time>31380 && mode==='清尾未知') return null;
    if (t===a && time>31380 && mode==='未清尾') time=31381;
    const chainageM=t===a ? 2400+Math.max(0,time-31380)*8.3 :
      t===b ? 2400+(time-pass)*17.27 : ['第三車被跨越','回推跨過後車'].includes(mode)?1500:960;
    return {physical:true,lat:25,lon:121,route:t===b&&mode==='對向'?other:
        t===b && ['不同視窗','無共線','回推跨過後車','落點有後車'].includes(mode) && time<31590?pastRoute:path,chainageM,
      dwell:t===a && time>=31320 && time<=31380,stopIndex:t===a?4:time>=pass?6:5};
  };
  const trains=['第三車被跨越','第三車占用','回推跨過後車','落點有後車'].includes(mode)?[a,b,c]:[a,b];
  const groups=new Map([['x',trains.map(tr=>({tr,key:key(tr),h:0,pinned:false}))]]);
  const guard=createTrackClearance();
  const tick=(s,d)=>guard(groups,s,d,delay,posAt,length,holds,previous,new Set(),120,true,null,null);
  if(mode==='有連續畫面')tick(now-1,0);
  tick(now,mode==='有連續畫面'?1:0);
  const snapshot=JSON.stringify([[...obs],a.stops,b.stops,[...holds]]);
  guard.resolveFirstReport(trains,now,delay,posAt,(t,time)=>posAt(t,time-delay(t)),length,obs,holds,previous,key,
    {outage:source,infer(t,row,shift){assert.equal(t,b);assert.equal(row,qb);if(mode==='時鐘拒絕')return false;writes.push(shift);return true;}});
  assert.equal(JSON.stringify([[...obs],a.stops,b.stops,[...holds]]),snapshot);
  return {writes,expected:31380+195/8.3+420-pass};
}
for(const reverse of [false,true]) {
  test('停更中以既有兩端辦客先後、全車長和道岔淨距反推通過秒數 '+reverse,()=>{
    const {writes,expected}=attempt(reverse);
    assert.equal(writes.length,1);
    assert.ok(writes[0]>=expected && writes[0]-expected<.001);
  });
  for(const mode of ['下游發車先後改變','前站發車先後改變','有中途待避','不同路線','同站','跨日','過夜車','已在站內',
    '缺報','乘客回報','非同一包','已錨定','未到實報時間','改辦客','清尾未知','未清尾','第三車被跨越','第三車占用','對向','有連續畫面','時鐘拒絕'])
    test('看板停更不套用 '+mode+' '+reverse,()=>assert.deepEqual(attempt(reverse,mode).writes,[]));
}
for (const dt of [0.05,0.8,1.5,8.95]) for (const reverse of [false,true]) {
  test('首幀在浮洲通過點前後仍用同一清尾時刻 '+dt+' '+reverse,()=>{
    const {writes,expected}=attempt(reverse,'不同視窗',dt);
    assert.equal(writes.length,1);
    assert.ok(writes[0]>=expected && writes[0]-expected<.001);
  });
  for (const reason of ['無共線','回推跨過後車','落點有後車']) {
    test('禁止跨視窗回推 '+reason+' '+dt+' '+reverse,()=>{
      assert.deepEqual(attempt(reverse,reason,dt).writes,[]);
    });
  }
}
