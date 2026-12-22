import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createTrackClearance} from './track-clearance.js';

// 比照竹南北端。首開重建兩車，後車平滑值超前本輪離站實報，
// 追上最初沒有列入重建的前車。對向共線在本車里程 100 至 300m。
function sample(sign=1) {
  const day='D';
  const train=train=>({train,sys:'tra_sched',stops:[{name:'甲'}],_rday:day});
  const rear=train('後'), lead=train('前'), opp=train('對'), extra=train('另');
  const route=(...ids)=>({edges:ids.map(i=>({edgeId:Math.abs(i),a:i*sign>0?0:100,b:i*sign>0?100:0})),
    path:{d:ids.map((_,i)=>i*100).concat(ids.length*100)}});
  const path=route(1,2,3,4,5,6,7,8,9);
  const pos=(route,chainageM)=>({route,chainageM,physical:true,dwell:false,stopIndex:0});
  const positions=new Map([[lead,pos(path,620)],[opp,pos(route(-3,-2),10)]]);
  const contacts=new Set([rear,opp]), roster=[rear,opp,lead,extra];
  const obs={day,sta:'甲',status:2,stopIndex:0,eventSec:110,delay:6};
  const before={...obs,eventSec:-60,delay:8}, reports=new Map([[lead.train,before]]);
  const guard=createTrackClearance();
  const at=(_,t)=>pos(path,t);
  const run=(sample=at)=>guard.openingCorrection(rear,600,200,obs,contacts,roster,sample,b=>positions.get(b),()=>80,reports);
  return {guard,path,route,pos,positions,rear,lead,opp,extra,contacts,roster,obs,before,reports,at,run};
}

for (const sign of [1,-1]) {
  test('首幀同站先行實報，保留已清尾對向共線的 35m 淨距，方向 '+sign,()=>{
    const x=sample(sign), snapshot=structuredClone([...x.positions]);
    const t=x.run();
    assert.ok(t>=375 && t<375.001);
    assert.deepEqual([...x.positions],snapshot);
    assert.equal(x.obs.delay,6);
    assert.equal(x.before.delay,8);
    assert.equal(x.guard.active.size,0);
    x.positions.delete(x.opp);
    assert.equal(x.run(),200);
  });
  test('同段後方另有車輛時不跨越，空間不足或另有對向車時不改，方向 '+sign,()=>{
    const x=sample(sign);
    x.positions.set(x.extra,x.pos(x.path,350));
    const t=x.run();
    assert.ok(t>=465 && t<465.001);
    x.positions.get(x.extra).chainageM=420;
    assert.equal(x.run(),undefined);
    x.positions.delete(x.extra);
    x.contacts.delete(x.opp);
    assert.equal(x.run(),undefined);
    x.contacts.add(x.opp);
    x.positions.set(x.opp,x.pos(x.route(-6,-5),50));
    assert.equal(x.run(),undefined);
  });
}

test('兩車須實際同股同站，先行車有明確離站順序且未在重建名單中',()=>{
  for (const change of [
    x=>x.contacts.add(x.lead),x=>x.reports.clear(),x=>x.before.status=1,x=>x.before.sta='乙',
    x=>x.before.eventSec=x.obs.eventSec-120,x=>x.before.day='Y',x=>x.lead._rday='Y',
    x=>x.lead._crowdV=0,x=>x.lead.stops._prevNight=true,x=>x.lead.stops[0].name='乙',
    x=>x.positions.get(x.lead).dwell=true,x=>x.positions.get(x.lead).chainageM=681,
    x=>x.positions.get(x.lead).chainageM=599,x=>x.positions.get(x.lead).route=x.route(11,12,13,14,15,16,17)
  ]) {
    const x=sample(); change(x);
    assert.equal(x.run(),undefined,String(change));
  }
});

test('不跨站、不換進路、不回到停站或沒有實體軌道的位置，途中失去該段資料也不改',()=>{
  const x=sample();
  for (const patch of [{route:x.route(2,3)},{dwell:true},{physical:false},{stopIndex:1},{chainageM:601}])
    assert.equal(x.run((a,t)=>({...x.at(a,t),...t===200?patch:{}})),undefined);
  assert.equal(x.run((a,t)=>t===400?null:x.at(a,t)),undefined);
});
