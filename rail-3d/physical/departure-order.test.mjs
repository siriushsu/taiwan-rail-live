import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createTrackClearance} from './track-clearance.js';
import {createStationTrackPlanner} from './station-tracks.js';

// waiting 只在呼叫端提供扣車視圖（blocked）時產生；傳 null 是只選股、不產生等待（station-tracks.js planStationTracks）。
const HELD_VIEW=()=>false;

// 同站兩個月台各自出發，車站外才合流；反方向使用反過來的節點順序。
function junction(sign) {
  const lines={};
  function train(id,first,dep,travel,stop,shared=true) {
    const stops=[{name:'甲',arrSec:stop ? dep-300 : dep,depSec:dep,stop},
      {name:'乙',arrSec:dep+travel,depSec:dep+travel+30,stop:true}];
    const nodes=[first,shared?3:6,shared?4:7].map(n=>n*sign);
    lines[id]={nodeIds:nodes,edges:[{resource:first},{resource:shared?100:101}]};
    const rec={stops,schedule:stops,plan:{pathIds:[id]},reversals:[],maxHold:0};
    return {train:id,stops,rec,sys:'tra_sched'};
  }
  const local=train(1,1,1000,280,true);
  const fast=train(2,2,1080,115,false);
  const geometry={unfold:id=>lines[id]};
  const sidings={body:(_,id)=>id?[lines[id].edges[0].resource]:[]};
  const plan=createStationTrackPlanner({record:t=>t.rec,geometry,sidings,lengthOf:()=>160});
  function wait(trains,live=true,now=999) {
    plan(trains,now,()=>0,live,undefined,undefined,undefined,HELD_VIEW);
    return plan.waiting.get(local);
  }
  return {local,fast,train,wait,plan};
}

for (const sign of [-1,1]) test('月台先後依合流與下站順序判斷 '+sign,()=>{
  const {local,fast,train,wait}=junction(sign);
  assert.equal(wait([fast,local]),1000);
  assert.equal(wait([local,fast]),1000);
  assert.equal(wait([local,fast],false),undefined);
  assert.equal(wait([local,train(3,1,1080,115,false)]),undefined);
  assert.equal(wait([local,train(4,2,1080,115,false,false)]),undefined);
  assert.equal(wait([local,train(5,2,1080,380,false)]),undefined);
  const origin=train(6,1,1400,300,true);
  assert.equal(wait([local,fast,origin]),undefined);
  local._crowdV=50;
  assert.equal(wait([local,fast]),undefined);
});

test('原訂待避可預留通報時間，限當日有回報且另一班通過',()=>{
  const {local,train,plan}=junction(1);
  local._rday='today';
  const passing=train(2,2,950,115,false);
  function check(day) {
    const obs=new Map([['1',{day,status:2,stopIndex:0}]]);
    plan([local,passing],999,t=>t===passing?215:0,true,undefined,undefined,obs,HELD_VIEW);
    return plan.waiting.get(local);
  }
  assert.equal(check('yesterday'),undefined);
  assert.equal(check('today'),1000);
});

test('兩班都停靠且誤點後順序反轉時，只讓預計晚到下站的車等',()=>{
  const {local,train,plan}=junction(1);
  local._rday='today';
  const peer=train(2,2,900,330,true);
  const obs=new Map([['1',{day:'today',status:2,stopIndex:0}]]);
  for (const trains of [[local,peer],[peer,local]]) {
    plan(trains,999,t=>t===peer?100:0,true,undefined,undefined,obs,HELD_VIEW);
    assert.equal(plan.waiting.get(peer),900);
    assert.equal(plan.waiting.has(local),false);
  }
});

test('收到合流待避指示超過兩分鐘也要等，指示解除才發車',()=>{
  const tr={stops:[{depSec:1000}]}, holds=new Map(), prev=new Map(), capped=new Set();
  const groups=new Map([[1,[{tr,key:1}]]]), guard=createTrackClearance();
  const wait=new WeakMap([[tr,1000]]);
  const locate=(_,t)=>({physical:true,lat:23,lon:120,chainageM:Math.max(t-1000,0),dwell:t<=1000});
  function frame(t,waiting=wait) {
    guard(groups,t,1,()=>0,locate,()=>160,holds,prev,capped,120,true,waiting);
    return t-(holds.get(1)||0);
  }
  frame(999);
  for (let t=1000;t<=1120;t++) assert.equal(frame(t),1000);
  for (let t=1121;t<=1190;t++) assert.equal(frame(t),1000);
  assert.ok(capped.has(1));
  wait.delete(tr);
  assert.equal(frame(1191),1001);
  wait.set(tr,1000);
  assert.equal(frame(1192),1002);
});

test('同站新增官方秒差在已等秒數內轉移，不改變顯示時間',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const state={simSec:36000,live:{obs:new Map()}};
  const prev=new Map([[1,{dwell:true,stopIndex:2}]]);
  const f=new Function('state','_blockPrevD','_blockRun','liveDelaySec',
    src.slice(src.indexOf('function reconcileDwell('),src.indexOf('function updateBlockHolds('))+';return reconcileDwell;')(
    state,prev,new WeakMap(),tr=>tr._ldMemo.v);
  const obs={day:'today',stopIndex:2,status:2};
  state.live.obs.set('A',obs);
  for (const target of [80,100,160,300]) {
    const memo={e:{cur:100},sim:36000,v:100,target};
    const tr={train:'A',_rday:'today',_ldMemo:memo};
    assert.equal(f({...tr,_crowdV:0},1,90),90);
    assert.equal(f({...tr,_rday:'other'},1,90),90);
    assert.equal(memo.v,100);
    const residual=f(tr,1,90);
    assert.equal(memo.v+residual,190);
    assert.equal(memo.e.cur,memo.v);
    assert.equal(residual,Math.max(0,90-Math.max(target-100,0)));
  }
});

for (const sign of [-1,1]) test('只預測共同方向的後續站，長停或分岔便重新判斷 '+sign,()=>{
  for (const mode of ['same','fork','dwell']) {
    const {local,train,wait}=junction(sign);
    const fast=train(2,2,1050,260,false);
    local.stops.push({name:'丙',arrSec:1580,depSec:1580,stop:false});
    fast.stops.push({name:mode==='fork'?'丁':'丙',arrSec:1440,depSec:1440,stop:false});
    if (mode==='dwell') local.stops[1].depSec=local.stops[1].arrSec+120;
    assert.equal(wait([local,fast]),mode==='same'?1000:undefined);
  }
});

test('始發前明確改報準點即生效，跨日、乘客定位及已出現的列車不重設',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const sync=new Function(src.slice(src.indexOf('function syncPendingDeparture('),src.indexOf('function liveDelaySec('))+';return syncPendingDeparture;')();
  const start=9*3600+32*60, now=8*3600+4*60, old=390*60;
  const tr={stops:[{arrSec:start}],_rday:'today'}, obs={day:'today',stopIndex:0,delay:0};
  function run(train=tr,report=obs,sec=now,sim=now-1) {
    const e={cur:old,sim};
    sync(train,report,e,0,sec);
    return e.cur;
  }
  assert.equal(run(),0);
  assert.equal(run(tr,obs,start),old);
  assert.equal(run(tr,obs,now,now+1),old);
  assert.equal(run({...tr,_crowdV:0}),old);
  assert.equal(run({...tr,stops:Object.assign([...tr.stops],{_prevNight:true})}),old);
  for (const bad of [null,{...obs,day:'previous'},{...obs,stopIndex:1},{...obs,delay:null}])
    assert.equal(run(tr,bad),old);
});

test('已由換站回報直接校正的時間，不再重複算成額外等待',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const state={simSec:36000,live:{obs:new Map([['A',{day:'today',stopIndex:2,status:2,anchored:true}]])}};
  const prev=new Map([[1,{dwell:false,stopIndex:2}]]);
  const reconcile=new Function('state','_blockPrevD','_blockRun','liveDelaySec',
    src.slice(src.indexOf('function reconcileDwell('),src.indexOf('function updateBlockHolds('))+';return reconcileDwell;')(
    state,prev,new WeakMap(),tr=>{
      const memo=tr._ldMemo;
      memo.sim=state.simSec;
      return memo.v=memo.target;
    });
  for (const target of [90,150,240]) {
    const memo={v:100,sim:35999,target};
    const residual=reconcile({train:'A',_rday:'today',_ldMemo:memo},1,90);
    assert.equal(residual,Math.max(0,90-Math.max(0,target-100)));
    assert.equal(memo.v,target);
  }
});

test('中間站只有一股，延長上一站已排的交會停車，下一個正式停靠不改時',()=>{
  const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const logic=html.slice(html.indexOf('function planPassStationMeets('),html.indexOf('function resolveTraTraffic('));
  function run({reverse=false,free=true,buildable=true,parallel=false,official=false,clash=true}={}) {
    const point=(name,arrSec,stop=false)=>({name,arrSec,depSec:arrSec,stop});
    const names=['甲','乙','丙','丁','戊'];
    if(reverse) names.reverse();
    const [a,b,c,d,e]=names;
    const st={...point(b,67005,official),depSec:67634,_plannedDwell:true,_meetStop:'L'};
    const local={train:'W',stops:[point(a,66600,true),st,point(c,68111),point(d,68768),point(e,70080,true)]};
    const other={train:'R',stops:[point(e,66721,true),point(d,67933),point(c,68124),point(b,68259),point(a,68475,true)]};
    const tracks={[c]:{dirs:{[b+'>'+d]:parallel?[[],[]]:[[]]}}};
    const plan=new Function('overtakeTrackFree','overtakeRunBuildable','reassignTrainProfile',
      'const OVERTAKE_CLEAR_SEC=30,OVERTAKE_MAX_WAIT_SEC=600,OVERTAKE_LOOKAHEAD_KM=25,MEET_STOP_MIN_SEC=60;'+
      'const traSectionKey=()=>1,overtakeStationKey=n=>n,inferMeetPassTimes=()=>{},schedSegKmOf=()=>3;'+
      logic+';return planPassStationMeets;')(
        (_,at,t,i)=>free && t===local && i===1,()=>buildable,
        t=>{if (clash) t.stops[2].arrSec=t.stops[2].depSec=68430;});
    plan(reverse?[other,local]:[local,other],null,{1:{tracks:1}},tracks);
    assert.equal(local.stops[4].arrSec,70080);
    assert.equal(local.stops[0].depSec,66600);
    return [st.depSec,st._meetStop];
  }
  for (const reverse of [false,true]) {
    assert.deepEqual(run({reverse}),[68289,'R']);
    for (const option of [{free:false},{buildable:false},{parallel:true},{official:true},{clash:false}])
      assert.deepEqual(run({reverse,...option}),[67634,'L']);
  }
});
