import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createPhysicalMotion,physicalTrainKey,physicalStopSignature} from '../rail-3d/physical/motion.js';
import {createTrackClearance,commonRuns} from '../rail-3d/physical/track-clearance.js';
const read=file=>readFileSync(new URL('../'+file,import.meta.url),'utf8');
const html=read('index.html'), pack=JSON.parse(read('rail-3d/physical/network.json'));
const code=html.slice(html.indexOf('function profTimeToProg('),html.indexOf('function segProg('))+
  html.slice(html.indexOf('const firstMeets = new Map();'),html.indexOf('function trainSeg('))+
  '\n({applyFirstMeet,reviewFirstMeets,retireFirstMeet,firstMeets})';
const now=66900,day='2026-12-15';
const stops=rows=>rows.map(([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:arrSec!==depSec}));
function run(tr,i,dep,xs,ys,m){
  const rp={obs:true,T:xs.at(-1),L:ys.at(-1),xs,ys,m,h:xs.slice(1).map((x,j)=>x-xs[j])};
  for(let j=0;j<xs.length-1;j++)Object.assign(tr.stops[i+j],{rp,rpDep:dep,rpOff:ys[j],rpSegKm:(ys[j+1]-ys[j])/1000});
}
function scene(mode='正常'){
  const a={sys:'tra_sched',train:'179',_rday:day,delay:5,
    stops:stops([['後龍',66000,66060],['龍港',66247],['白沙屯',66579],['新埔',66712],['通霄',66900,66960]])};
  const b={sys:'tra_sched',train:'554',_rday:day,delay:mode==='前日'?2:1,
    stops:stops([['通霄',66120,66240],['新埔',66647,66742],['白沙屯',66880],['龍港',67263],['後龍',67470,67560]])};
  b.stops[1].stop=false;
  run(a,0,66060,[0,187,519,652,840],[0,3668.275,11809.984,14854.219,20639.991],[0,21.5737585,23.5620819,27.7311106,11.0148221]);
  run(b,1,66742,[0,138,521,728],[0,3044.235,11185.944,14854.219],[0,21.7142905,19.1561675,0]);
  const trains=mode==='反序'?[b,a]:[a,b];
  const obs=new Map([
    ['179',{day,sta:'2130',status:2,delay:5,stopIndex:0,eventSec:66060,elapsedSec:490}],
    ['554',{day,sta:'2160',status:2,delay:b.delay,stopIndex:1,eventSec:66742,elapsedSec:108-b.delay*60}]
  ]);
  const plans={};
  for(const tr of trains)plans[physicalTrainKey(tr)]={pathIds:tr===a?[53,58,66,69]:[1089,1091,1100,1102],
    departureHolds:tr.stops.map(()=>0),officialDelaySec:0,stopSignature:physicalStopSignature(tr)};
  const m=createPhysicalMotion(pack,{entries:{}},{plans}),r=m.record(a);
  m.record(b);
  Object.assign(b.stops[1],{_plannedDwell:true,_meetStop:'179',_overtakeBy:'179'});
  const base=r.schedule,state={mode:'sched',clockAtNow:true,simSec:now,trains,live:{obs}};
  const api=runInNewContext(code,{state,window:{railIslandPhysical:m},_blockSim:now,BLOCK_SNAP_SEC:4,_traPrime:null,
    liveActive:()=>true,photoRide:false,resolvePerf:()=>({v:mode==='超速'?120:135,a:2.52,b:3.6}),
    speedZoneClassOf:()=>null,runSpeedZones:()=>mode==='區間限速'?[{}]:null});
  if(mode==='不同會車')b.stops[1]._meetStop='別車';
  if(mode==='既有實報')obs.get('179').stopIndex=2;
  if(mode==='料不符')r.schedule[3].arrSec++;
  if(mode==='在站')obs.get('554').status=1;
  if(mode==='跨日')b._rday='2026-12-14';
  if(mode==='辦客')a.stops[3].stop=true;
  if(mode==='重報')obs.get('179').repeated=true;
  if(mode==='定位')b._crowdV=0;
  const guard=createTrackClearance(),holds=new Map(),prev=new Map(),cap=new Set();
  const groups=new Map([[0,trains.map(tr=>({tr,key:tr.train,h:0}))]]);
  const shift=tr=>tr.delay*60,current=(tr,t)=>m.sample(tr,t-shift(tr)),length=tr=>tr===a?245.7:177;
  const hit=s=>{
    const p=current(a,s),q=current(b,s);
    return commonRuns(p.route,q.route).some(o=>{
      const x=p.chainageM-o.a,y=o.same?q.chainageM-o.b:o.endB-q.chainageM;
      return Math.max(0,x-length(a)/2,y-length(b)/2)<Math.min(o.endA-o.a,x+length(a)/2,y+length(b)/2);
    });
  };
  const step=(s,dt)=>guard(groups,s,dt,shift,m.sample,length,holds,prev,cap,120,true);
  if(mode==='連續')step(now-1,0);
  step(now,Number(mode==='連續'));
  const old=JSON.stringify([a,b,[...obs]]);
  guard.resolveFirstReport(trains,now,shift,m.sample,current,length,obs,holds,prev,tr=>tr.train,
    {late:mode==='補報',meet:api.applyFirstMeet,pass:()=>false,missing:()=>false});
  assert.equal(JSON.stringify([a,b,[...obs]]),old);
  return {a,b,r,api,base,current,hit,holds,obs};
}

test('新埔已有對向站況時，依白沙屯站端淨空及真實性能重估兩個密化點',()=>{
  for(const mode of ['正常','反序']){
    const {a,r,base,current,hit,holds,api}=scene(mode);
    assert.ok(r.meet);
    assert.equal(r.schedule[2].depSec,66634);
    assert.ok(Math.abs(r.schedule[3].depSec-66721.5174)<.01);
    assert.equal(r.schedule[4],base[4]);
    assert.equal(holds.size,0);
    for(let t=now;t<67200;t+=.25) {
      assert.equal(hit(t),false,t);
      const p=current(a,t),q=current(a,t+.25);
      const metres=Math.hypot((q.lat-p.lat)*111200,(q.lon-p.lon)*101100);
      assert.ok(metres<.25*135/3.6+.01,t);
      assert.ok(r.meet.time(t+.25-300)>r.meet.time(t-300));
    }
    assert.equal(current(a,67200).stopIndex,4);
    api.retireFirstMeet(a,66900);
    assert.equal(r.schedule,base);
  }
});
test('同車對不一定可行，另一日延誤、配對不符、後站報到或超速時不得移動',()=>{
  for(const mode of ['前日','不同會車','既有實報','料不符','在站','跨日','辦客','重報','定位','連續','補報','超速','區間限速']){
    const {r,base}=scene(mode);
    assert.equal(r.schedule,base,mode);
    assert.equal(r.meet,undefined,mode);
  }
});
