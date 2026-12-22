import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {createStationTrackPlanner} from './station-tracks.js';

// 只取換包校正入口。車身投影與共線換序另由 track-clearance.test.mjs 驗證。
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const start=html.indexOf('  if (newTraFeed && live && !snap && liveFresh()');
const end=html.indexOf('  physical?.protectTracks?.(groups',start);
assert.ok(start>0 && end>start);
const step=Function('deps','const {openingBlocked, newTraFeed, live, snap, _traPrime, liveFresh, state, traObservationNow, liveDataAgeMs, physical, _blockRun, _blockHold, _blockGap, _blockPrevD, _blockCapped, blockKeyOf, blockRunDelay, trainPosAt, trainPos, _easedShift, _traGateEp}=deps;'+html.slice(start,end));

for (const sign of [-1,1]) test('新報通過站的平滑與實報時鐘皆淨空，誤點與車身一起校正 '+sign,()=>{
  function run(change={}) {
    const now=59820,shift=change.shift??240.75,e={cur:shift,sim:now},m={e,v:shift,on:true,sim:now,ep:2,key:'k',target:271};
    const st={stop:false,arrSec:59517,depSec:59517,...change.stop},tr={sys:'tra_sched',train:'X',_rday:'D',_ldKey:'k',_ldMemo:m,stops:[{},st,{arrSec:62000}]};
    const obs={day:'D',advance:true,status:2,delay:5,stopIndex:1,elapsedSec:-38,...change.obs};
    const holds=new Map([['X',change.hold??194.49]]),checked=[];
    const guard={active:new Set(['X']),refreshPairs(){},canReanchor(_,p){checked.push(p.at);return p.at!==change.busy;}};
    const state={simSec:now,trains:[tr],live:{obs:new Map([['X',obs]]),map:new Map([['X',change.actual??5]]),srcMs:100}};
    if (change.peer) {
      tr.stops[1].name='甲';
      tr.stops[2]={name:'乙',arrSec:59600,depSec:59600,stop:false};
      tr.stops.push({name:'丙',arrSec:59720,depSec:59720,stop:false},{name:'丁',arrSec:59960,depSec:59960,stop:false},{name:'戊',arrSec:62000});
      obs.sta='A'; obs.elapsedSec=19;
      const {k=3,delta=56,stop=true,split=false,other={}}=change.peer;
      const stops=tr.stops.slice(1).map((s,j)=>({name:split && j===1?'分歧':s.name,stop:j===0?!change.peer.through:j===k && stop,
        arrSec:s.arrSec+180,depSec:s.arrSec+300-(j===k?delta:120)}));
      state.trains.push({train:'Y',_rday:'D',sys:'tra_sched',stops});
      state.live.obs.set('Y',{sta:'A',status:2,stopIndex:0,delay:0,day:'D',elapsedSec:310,repeated:true,...other});
    }
    step({newTraFeed:true,live:true,snap:false,_traPrime:false,liveFresh:()=>true,state,traObservationNow:()=>change.future?99:130,
      liveDataAgeMs:()=>change.age??30000,physical:{protectTracks:guard},_blockRun:new Map(),_blockHold:holds,
      _blockGap:new Map(),_blockPrevD:new Map(),_blockCapped:new Set(),blockKeyOf:()=>tr.train,blockRunDelay:()=>shift,
      trainPosAt:(_,t)=>({at:sign*t}),trainPos(){},_easedShift:new Map([['k',e]]),_traGateEp:{ep:change.ep??2}});
    assert.equal(obs.delay,5);
    assert.equal(m.target,271);
    assert.equal(m.v,e.cur);
    return [holds.has('X'),m.v,checked];
  }
  assert.deepEqual(run(),[false,300,[sign*59579.25,sign*59520]]);
  assert.deepEqual(run({shift:270}),[false,270,[sign*59550]]);
  // 第三車同站先報，接下來三站按實報將同到或相距一分鐘內。只取消新增大差校正。
  for (const peer of [{k:1,delta:-330},{k:3,delta:56},{k:2,delta:60}])
    assert.deepEqual(run({peer}),[true,240.75,[]]);
  assert.deepEqual(run({shift:270,peer:{}}),[false,270,[sign*59550]]);
  for (const peer of [{delta:61},{split:true},{stop:false},{other:{elapsedSec:18}},{through:true},
    {other:{status:1}},{other:{sta:'B'}},{other:{day:'Y'}},{other:{repeated:false}}])
    assert.deepEqual(run({peer}),[false,300,[sign*59579.25,sign*59520]]);
  for(const change of [{obs:{advance:false}},{obs:{day:'Y'}},{obs:{status:1}},{obs:{elapsedSec:-91}},{obs:{elapsedSec:1801}},
    {ep:1},{actual:4},{age:150001},{future:true},{busy:sign*59579.25},{busy:sign*59520},{shift:239},{shift:350},
    {stop:{stop:true}},{stop:{_plannedDwell:true}},{stop:{arrSec:59522}}]) {
    assert.deepEqual(run(change).slice(0,2),[true,change.shift??240.75],JSON.stringify(change));
  }
});

function order(sign,scenario,x={}) {
  const lines={},isTie=scenario==='tie';
  const stop=(name,arrSec,depSec,stop)=>({name,arrSec,depSec,stop});
  const row=(train,base,arrival,departure,finish,local)=>{
    const stops=[stop('甲',100,120,true),stop('乙',local?base-300:base,base,local),
      stop('丙',arrival,departure,isTie||!!x.localStop),stop('丁',arrival+110,arrival+110,false),stop('戊',finish,finish+60,true)];
    const ids=[0,1,2,3].map(k=>train*10+k);
    for(const id of ids) lines[id]={nodeIds:[id*sign,20*sign,21*sign],edges:[{resource:id},{resource:999}]};
    const rec={stops,schedule:stops,plan:{pathIds:ids},reversals:[],maxHold:0};
    return {train,sys:'tra_sched',_rday:'D',stops,rec};
  };
  const a=row(1,1000,isTie?1240:1105,isTie?1300:1105,isTie?1870:1600,true);
  const b=isTie?row(2,1062,1240+(x.arr??0),1300+(x.dep??0),1840,false):row(2,944,999,999,1361+(x.finish??0),false);
  const geometry={unfold:id=>lines[id]};
  const sidings={body:(_,id)=>id?[lines[id].edges[0].resource]:[],reroute:()=>null};
  const plan=createStationTrackPlanner({record:t=>t.rec,geometry,sidings,lengthOf:()=>160});
  const obs=new Map([['1',{status:2,day:'D',stopIndex:1,sta:'乙'}],
    ['2',{status:2,day:'D',stopIndex:0,sta:'甲',...x.obs}]]);
  plan([a,b],1000,t=>t===a||isTie?0:270,true,undefined,undefined,obs);
  return plan.waiting.get(a);
}

for (const sign of [-1,1]) {
  test('下一辦客站同時到發，不能為第三站的預估順序多等 '+sign,()=>{
    assert.equal(order(sign,'tie'),undefined);
    for(const x of [{arr:-1},{dep:-1},{obs:{day:'Y'}},{obs:{status:1}},{obs:{stopIndex:1}}])
      assert.equal(order(sign,'tie',x),1000,JSON.stringify(x));
  });
  test('兩站都通過且第三站才共同辦客，後車預估仍在後方時不增加預排 '+sign,()=>{
    assert.equal(order(sign,'pass'),undefined);
    for(const x of [{finish:-32},{localStop:true},{obs:{day:'Y'}},{obs:{status:1}},{obs:{stopIndex:1}}])
      assert.equal(order(sign,'pass',x),1000,JSON.stringify(x));
  });
}
