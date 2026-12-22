import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createPhysicalMotion,physicalTrainKey,physicalStopSignature} from '../rail-3d/physical/motion.js';
import {createTrackClearance,commonRuns} from '../rail-3d/physical/track-clearance.js';

const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const pack=JSON.parse(read('rail-3d/physical/network.json'));
const html=read('index.html');
const begin=html.indexOf('const firstMeets = new Map();'),end=html.indexOf('function trainSeg(',begin);
assert.ok(begin>0 && end>begin);
const code=html.slice(begin,end)+'\n({applyFirstMeet,reviewFirstMeets,retireFirstMeet,firstMeets})';
const now=49800,day='2026-12-14';
const stops=rows=>rows.map(([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:arrSec!==depSec}));
function profile(tr,i,dep,xs,ys,m) {
  const rp={obs:true,T:xs.at(-1),L:ys.at(-1),xs,ys,m,h:xs.slice(1).map((x,j)=>x-xs[j])};
  Object.assign(tr.stops[i],{rp,rpDep:dep,rpOff:0,rpSegKm:rp.L/1000});
}

// 保留加祿兩側真實進路及班表。410 使用當日局部 Hermite 曲線，431 使用距離終點
// 54 秒到站的等減速段，量測的清尾時刻須由反算取得，不能套固定的扣車秒數。
function scenario(mode='一般') {
  const a={sys:'tra_sched',train:'410',_rday:day,delay:0,
    stops:stops([['枋山',49422],['內獅',49625],['加祿',49772],['枋寮',50040,50100],['東海',50316]])};
  const b={sys:'tra_sched',train:'431',_rday:day,delay:3,
    stops:stops([['東海',49108],['枋寮',49260,49320],['加祿',49674,49802],['內獅',50003]])};
  b.stops[2].stop=false;
  profile(a,1,49625,[0,147,415],[0,3351.630,8715.618],[23.46762643,21.45257892,0]);
  a.stops[1].rpSegKm=3.351630;
  Object.assign(a.stops[2],{rp:a.stops[1].rp,rpOff:3351.630,rpDep:49625,rpSegKm:5.363988});
  profile(b,1,49320,[0,300,354],[0,4958.988,5363.988],[0,15,0]);
  const c={...a,train:'占用',delay:1,_crowdV:1};
  const trains=mode==='第三車'?[a,b,c]:mode==='反序'?[b,a]:[a,b];
  const obs=new Map([
    ['410',{day,sta:'5160',status:2,delay:0,stopIndex:0,eventSec:49422,elapsedSec:328}],
    ['431',{day,sta:'5120',status:2,delay:3,stopIndex:1,eventSec:49320,elapsedSec:250}]
  ]);
  const plans={};
  for(const tr of trains) plans[physicalTrainKey(tr)]={
    pathIds:tr===b?[8913,20613,20616]:[6602,6604,6610,11168],departureHolds:tr.stops.map(()=>0),
    officialDelaySec:0,stopSignature:physicalStopSignature(tr)};
  const m=createPhysicalMotion(pack,{entries:{}},{plans}),r=m.record(a);
  m.record(b);
  b.stops[2]._plannedDwell=mode!=='無待避';
  const base=r.schedule;
  const state={mode:'sched',clockAtNow:true,simSec:now,trains,live:{obs}};
  const env={state,window:{railIslandPhysical:m},_blockSim:now,BLOCK_SNAP_SEC:4,_traPrime:null,photoRide:false,
    liveActive:()=>true,speedCapOf:()=>mode==='超速'?100:135,speedZoneClassOf:()=>null,
    runSpeedZones:()=>mode==='限速區'?[{}]:null};
  const api=runInNewContext(code,env);
  if(mode==='在站')obs.get('410').status=1;
  if(mode==='重報')obs.get('410').repeated=true;
  if(mode==='已報該站')obs.get('410').stopIndex=2;
  if(mode==='已前進')obs.get('410').advance=true;
  if(mode==='異包')obs.get('410').elapsedSec--;
  if(mode==='過期')for(const x of obs.values())x.elapsedSec-=120;
  if(mode==='辦客')a.stops[2].stop=true;
  if(mode==='定位')a._crowdV=1;
  if(mode==='無曲線')a.stops[2].rp=null;
  const guard=createTrackClearance(),holds=new Map(),prev=new Map(),cap=new Set();
  const groups=new Map([[0,trains.map(tr=>({tr,key:tr.train,h:0}))]]);
  const shift=tr=>tr.delay*60,current=(tr,t)=>m.sample(tr,t-shift(tr));
  const step=(s,dt)=>guard(groups,s,dt,shift,m.sample,()=>245.7,holds,prev,cap,120,true);
  const check=()=>guard.resolveFirstReport(trains,now,shift,m.sample,current,()=>245.7,obs,holds,prev,tr=>tr.train,
    {late:mode==='補報',meet:api.applyFirstMeet,pass:()=>false,missing:()=>false});
  const hit=s=>{
    const p=current(a,s),q=current(b,s);
    return commonRuns(p.route,q.route).some(o=>{
      const x=p.chainageM-o.a,y=o.same?q.chainageM-o.b:o.endB-q.chainageM;
      return Math.max(0,x-122.85,y-122.85)<Math.min(o.endA-o.a,x+122.85,y+122.85);
    });
  };
  if(mode==='連續')step(now-1,0);
  step(now,Number(mode==='連續'));
  return {a,b,r,state,base,obs,api,env,current,hit,holds,check};
}

test('加祿 410／431 僅重估通過站，兩邊的真停與站況不變',()=>{
  for(const mode of ['一般','反序']){
    const {a,b,r,base,obs,current,hit,holds,check}=scenario(mode);
    const old=JSON.stringify([a,b,[...obs]]);
    assert.equal(hit(now),true);
    check();
    assert.ok(r.meet);
    assert.equal(r.schedule[2].depSec,49815);
    assert.equal(r.schedule[2].arrSec,49815);
    assert.equal(r.meet.time(49815),49772);
    assert.equal(r.meet.time(49625),49625);
    assert.equal(r.meet.time(50040),50040);
    assert.equal(r.schedule[3],base[3]);
    assert.equal(current(a,49815).stopIndex,2);
    assert.equal(current(a,50040).stopIndex,3);
    for(let s=now;s<50040;s+=.25){
      assert.equal(hit(s),false,s);
      const p=current(a,s),q=current(a,s+.25);
      const distance=Math.hypot((q.lat-p.lat)*111320,(q.lon-p.lon)*103000);
      assert.ok(r.meet.time(s+.25)>r.meet.time(s));
      assert.ok(distance<.25*135/3.6+.01);
    }
    assert.equal(holds.size,0);
    assert.equal(JSON.stringify([a,b,[...obs]]),old);
  }
});
test('首開重報、過期、第三車、超速、補報及有連續位置不得套用',()=>{
  for(const mode of ['重報','過期','異包','連續','在站','已前進','已報該站','第三車','無待避','辦客','定位','超速','限速區','補報','無曲線']) {
    const {r,base,check}=scenario(mode);
    check();
    assert.equal(r.schedule,base,mode);
    assert.equal(r.meet,undefined,mode);
  }
});
test('已結束的交會曲線不隨舊站回報復活，切模式、重綁和跨日同樣清空',()=>{
  for(const reason of ['後站','在站','換日','關閉即時','模擬','重綁','跳秒','定位','抵達']){
    const {a,r,base,state,env,obs,api,check}=scenario();
    check();
    const active=r.meet;
    obs.get('410').repeated=true;
    api.reviewFirstMeets();
    assert.equal(r.meet,active,'同站續報仍在途中不應突切');
    if(reason==='後站')obs.get('410').stopIndex=3;
    if(reason==='在站')Object.assign(obs.get('410'),{stopIndex:2,status:1});
    if(reason==='換日')a._rday='2026-12-15';
    if(reason==='關閉即時')state.mode='freq';
    if(reason==='模擬')state.clockAtNow=false;
    if(reason==='重綁')state.trains=state.trains.slice();
    if(reason==='跳秒')state.simSec-=1;
    if(reason==='定位')a._crowdV=1;
    if(reason==='抵達')api.retireFirstMeet(a,50040);
    api.reviewFirstMeets();
    Object.assign(obs.get('410'),{stopIndex:0,status:2,repeated:true});
    state.mode='sched';state.clockAtNow=true;state.simSec=now;a._rday=day;
    api.reviewFirstMeets();
    assert.equal(api.firstMeets.size,0,reason);
    assert.equal(r.schedule,base,reason);
    assert.equal(r.meet,undefined,reason);
  }
});
