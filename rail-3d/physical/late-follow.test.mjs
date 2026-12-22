import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createTrackClearance} from './track-clearance.js';

function sample(flag='',unreported=false) {
  const now=36000, day='2026-12-19';
  const route={id:'local',edges:[{edgeId:'edge',a:flag==='reverse'?2:1,b:flag==='reverse'?1:2}], path:{d:[0,1000]}};
  const stop=(name,t,pass=false)=>({name,stop:!pass,arrSec:t,depSec:t});
  const train=(train,t)=>({train,_rday:day,sys:'tra_sched',stops:[stop('離站',t-300),stop('通過',t-20,true),stop('次站',t+60,true),stop('到站',t+180)]});
  const tail=train('後車',35400),lead=train('前車',unreported?36000:35760),third=train('丙',36000);
  const delay=t=>t===tail?600:t===lead&&!unreported?240.75:0;
  const line=t=>t===tail?500:t===lead?555:325;
  const length=t=>t===tail?160:t===lead?250:20;
  const f={day,sta:'common',status:2,delay:10,eventSec:35100,elapsedSec:270,stopIndex:0,lateEntry:true};
  const l={day,sta:'common',status:2,delay:7,eventSec:35460,elapsedSec:90,stopIndex:0,repeated:true};
  if(flag==='noLate')delete f.lateEntry;
  if(flag==='noRepeated')delete l.repeated;
  if(flag==='crossDay')l.day='2026-12-18';
  if(flag==='crowd')tail._crowdV=1;
  if(flag==='oldNight')lead.stops._prevNight=true;
  if(flag==='platform')f.status=1;
  if(flag==='planned')tail.stops[1]._plannedDwell=true;
  if(flag==='split')lead.stops[2].name='異線';
  if(flag==='stopped')tail.stops[1].stop=true;
  if(flag==='beyond')tail.stops[1].depSec=35390;
  if(flag==='wrongStation')l.sta='other';
  const obs=new Map([[tail.train,f],[lead.train,l]]);
  if (unreported) {
    obs.delete(lead.train);
    for (const t of [lead,tail]) t.stops[1].stop=t.stops[2].stop=true;
    if (flag==='pass') lead.stops[2].stop=false;
    if (flag==='lateStop') f.eventSec--;
    if (flag==='repeated') f.repeated=true;
    if (flag==='notOver') tail.stops.at(-1).arrSec=now+1;
  }
  const at=(t,s)=>({physical:true,lat:23,lon:121,route,chainageM:line(t)+(s-now+delay(t))*10,stopIndex:1,dwell:false});
  const guard=createTrackClearance(), key=t=>t.train,holds=new Map(),prior=new Map();
  const list=flag==='third'?[lead,tail,third]:flag==='swapped'?[tail,lead]:[lead,tail];
  function tick(rows,s,dt){
    const groups=new Map([['x',rows.map(tr=>({tr,key:key(tr),h:0,pinned:false}))]]);
    guard(groups,s,dt,delay,at,length,holds,prior,new Set(),120,true,null,obs);
  }
  tick(flag==='bothNew'?[]:flag==='continuing'?[lead,tail]:[lead],now-1,0);
  tick(list,now,1);
  const cur=(t,s)=>at(t,s-delay(t)-(holds.get(key(t))||0));
  const before=new Map(holds),payload=JSON.stringify([...obs]);
  guard.resolveFirstReport(list,now,delay,at,cur,length,obs,holds,prior,key,{late:true,missing:()=>flag!=='carry'});
  assert.equal(JSON.stringify([...obs]),payload);
  assert.equal(holds.get(key(lead)),before.get(key(lead)));
  return {prior,holds,before,tail,lead,cur,key,now,guard};
}
for (const flag of ['','reverse','swapped']) test('逾表定終到後首次同向跟車，依既有前車車尾回算保護 '+flag,()=>{
  const {holds,prior,tail,lead,cur,key,now,guard}=sample(flag);
  assert.ok(Math.abs(holds.get(key(tail))-15.8)<0.001);
  const gap=cur(lead,now).chainageM-cur(tail,now).chainageM-205;
  assert.ok(gap>=8 && gap<8.001);
  assert.equal(guard.active.get(key(tail)),key(lead));
  assert.ok(Math.abs(prior.get(key(tail)).chainageM-cur(tail,now).chainageM)<1e-6);
});
for (const flag of ['noLate','noRepeated','crossDay','crowd','oldNight','platform','planned','split','stopped','beyond','wrongStation','third','bothNew','continuing'])
  test('晚報核對不改既有等待 '+flag,()=>{const {holds,before}=sample(flag);assert.deepEqual(holds,before);});

test('晚報車首次進入同向辦客站間，僅依連續可見的前車車尾保護',()=>{
  for (const flag of ['','reverse','swapped']) {
    const {holds,tail,lead,cur,key,now,guard}=sample(flag,true);
    const gap=cur(lead,now).chainageM-cur(tail,now).chainageM-205;
    assert.ok(gap>=8 && gap<8.001);
    assert.equal(guard.active.get(key(tail)),key(lead));
  }
  for (const flag of ['noLate','carry','crowd','oldNight','platform','planned','split','beyond','third','bothNew','continuing','pass','lateStop','repeated','notOver']) {
    const {holds,before}=sample(flag,true);
    assert.deepEqual(holds,before,flag);
  }
});
