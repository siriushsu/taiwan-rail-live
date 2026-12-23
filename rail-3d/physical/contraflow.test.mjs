import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPhysicalMotion} from './motion.js';
import {createOvertakeSidings} from './overtake-sidings.js';
import {withDirectionalTracks} from './directional-tracks.js';
import {withVerifiedSidings} from './verified-sidings.js';

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack = read('network.json'), dispatch = read('dispatch.json');
const load = train => {
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+train+':'))[1];
  const stops=JSON.parse(plan.stopSignature).map(([name,arrSec,depSec])=>({
    name:name.slice('tra_sched:'.length),arrSec,depSec,stop:arrSec!==depSec
  }));
  return {train,stops,sys:'tra_sched',carName:'區間車',_rday:'today'};
};
const clock = s => { const [h,m,x=0]=s.split(':').map(Number); return h*3600+m*60+x; };

// 南下車待避完要借對向正線一段才接得回自己的正線：那一段同時有北上車要進來時，不得選這條進路。
test('汐科 1B 往南港：北上車正往這裡來時，南下車不借對向正線',()=>{
  const motion=createPhysicalMotion(pack,{entries:{}},dispatch), south=load('111'), north=load('272'), local=load('4003');
  for (const [name,t] of [['五堵','07:30:02'],['汐止','07:31:34'],['汐科','07:33:19']]) Object.assign(south.stops.find(x=>x.name===name),{arrSec:clock(t),depSec:clock(t)});
  const late=[['07:14',15],['07:15',45],['07:16',60],['07:26',50],['07:27',40],['07:28',30],['07:29',20],['07:30',10],['07:31',0],['07:32',40],
    ['07:33',80],['07:34',120],['07:35',123.7],['07:36',127.4],['07:37',131.2],['07:38',116.4],['07:39',83.1]].map(([t,v])=>[clock(t),v]);
  const shift=sec=>tr=>tr===north ? late.findLast(([t])=>t<=sec)?.[1] ?? 0 : 0;
  const lengths=new Map([[south,245.7],[north,274.8],[local,160]]), half=tr=>lengths.get(tr)/2;
  const body=(p,h)=>p.route.edges.filter((e,k)=>p.route.path.d[k]<p.chainageM+h && p.route.path.d[k+1]>p.chainageM-h).map(e=>e.resource);
  let closest=Infinity;
  for (let sec=clock('07:20');sec<=clock('07:41');sec++) {
    motion.planStationTracks([south,north,local],sec,shift(sec),true,undefined,tr=>lengths.get(tr),null);
    const [a,b]=[south,north].map(tr=>motion.sample(tr,sec-shift(sec)(tr)));
    if (!a || !b) continue;
    const busy=new Set(body(a,half(south)));
    assert.deepEqual(body(b,half(north)).filter(e=>busy.has(e)),[],`${sec}`);
    closest=Math.min(closest,Math.hypot((a.lat-b.lat)*111320,(a.lon-b.lon)*100900));
  }
  assert.ok(closest<60,'兩班車要真的在這一段錯身');
});

// 同一條 way 只有岔區那一小段是雙向時，不能讓整條都算雙向：站外整段逆行要認得出來，岔區借道的照舊放行。
test('新竹往北新竹：沿南下正線整段逆行的路徑認得出來，岔區借道的不算',()=>{
  const {geometry}=createPhysicalMotion(pack,{entries:{}},dispatch);
  const sidings=createOvertakeSidings(withVerifiedSidings(withDirectionalTracks(pack)),dispatch,geometry);
  const metres=id=>sidings.contraflow(id).reduce((m,e)=>m+Math.abs(e.b-e.a),0);
  assert.ok(metres(20179)>500,'20179 出站後全程走南下正線');
  assert.ok(metres(22087)>200 && metres(22088)>200,'汐科 1B 出來要借北上正線');
  for (const id of [21170,21236]) assert.equal(metres(id),0,`${id} 走自己方向的正線`);
});
