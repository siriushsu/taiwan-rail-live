import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createTrackClearance} from './track-clearance.js';

function run(sign,night,reverse,change=()=>{}) {
  const guard=createTrackClearance(),holds=new Map(),previous=new Map(),now=1000,day='D';
  const route=ids=>({edges:ids.map(i=>({edgeId:Math.abs(i),a:i*sign<0?500:0,b:i*sign<0?0:500})),path:{d:[0,500,1000,1500,2000]}});
  const path=route([1,2,3,4]), opposite=route([-4,-3,-2,-1]);
  const train=(train,names,yesterday)=>({train,sys:'tra_sched',_rday:day,stops:Object.assign(
    names.map(name=>({name,stop:false})),{_prevNight:yesterday})});
  const a=train('通過',['甲','乙','丙'],night),b=train('對向',['戊','丁','丙','乙'],!night);
  const off=night?86400:0,other=86400-off,time=night?1013:976;
  const r={sta:'C',day,status:2,delay:night?0:1,stopIndex:2,eventSec:time+off,elapsedSec:night?-43:-66};
  const q={sta:night?'E':'C',day,status:2,delay:0,stopIndex:night?0:2,eventSec:(night?685:940)+other,elapsedSec:night?285:30};
  a.stops[2].depSec=r.eventSec;
  b.stops[q.stopIndex].depSec=q.eventSec;
  b.stops[q.stopIndex].stop=!night;
  const obs=new Map([[a.train,r],[b.train,q]]), actors=[a,b],calls=[];
  const opts={overnight:night?new Set(actors):null,pass(t,shift){calls.push([t.train,shift]);return true;}};
  const config={target:1200,now,held:0};
  change({a,b,r,q,obs,actors,opts,config,extra:()=>actors.push(train('第三車',['甲','乙','丙'],false))});
  if(reverse)actors.reverse();
  const delay=t=>t===a?(night?0:60):0;
  const sample=(t,x)=>({physical:true,route:t===b?opposite:path,lat:22.91,lon:121.13,
    stopIndex:t===a&&x<time?1:2,dwell:false,chainageM:t===b?1070:t===a?(x<time?800:config.target):1000});
  const length=()=>160;
  const groups=new Map([['線',actors.map(tr=>({tr,key:tr.train}))]]);
  if(config.held)holds.set(a.train,config.held);
  guard(groups,now,0,delay,sample,length,holds,previous,new Set(),120,true);
  const initial=structuredClone([...obs]);
  guard.resolveFirstReport(actors,now,delay,sample,(t,x)=>sample(t,x-delay(t)),length,obs,holds,previous,t=>t.train,opts);
  assert.deepEqual([...obs],initial);
  assert.equal(holds.get(a.train)||0,config.held);
  assert.equal(holds.size,config.held?1:0);
  return calls;
}

for(const sign of [1,-1])for(const night of [true,false]) {
  test((night?'枋山跨夜通過':'鹿野跨夜對向')+' 只校正當輪已報的通過點，不改班表或增等 '+sign,()=>{
    for(const reverse of [false,true]) {
      assert.deepEqual(run(sign,night,reverse),[['通過',night?-13:24]]);
      for(const change of [
        x=>x.q.day='Y',x=>x.q.status=1,x=>x.r.status=1,x=>x.q.elapsedSec++,x=>x.r.repeated=true,
        x=>x.r.anchored=true,x=>x.opts.late=true,x=>x.a._crowdV=1,x=>x.b._crowdV=1,x=>x.obs.delete('通過'),
        x=>x.a.stops[2].stop=true,x=>x.a.stops[1]._plannedDwell=true,x=>x.b.stops[3].name='己',
        x=>x.extra(),x=>x.config.held=1,x=>x.config.target=1100,x=>x.opts.overnight=new Set([x.a]),
        x=>{x.r.eventSec+=86400;x.a.stops[2].depSec=x.r.eventSec;}
      ]) assert.deepEqual(run(sign,night,reverse,change),[],String(change));
      if(night)assert.deepEqual(run(sign,night,reverse,x=>x.b.stops[1].stop=true),[]);
    }
  });
}
