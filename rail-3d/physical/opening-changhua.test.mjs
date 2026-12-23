import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPhysicalMotion} from './motion.js';

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack = read('network.json'), dispatch = read('dispatch.json');
const day='2026-12-14';
const at = tr => tr.stops.findIndex(s=>s.name==='彰化');
// 12/14 的彰化出站曲線。固定首個 6.604 公里站間的速度和通過時刻，避免日更改掉重現條件。
const runs={
  2223:{"T":480,"L":6603.819,"a":0.6944444444444444,"b":0.4722222222222222,"c":0.1388888888888889,"vc":15.02477824458325,"vb":6.0099112978333,"tAcc":21.63568067219988,"tCru":380.7304063275535,"tCoast":64.90704201659963,"tDec":12.726870983646988,"dAcc":162.53565213520952,"dCru":5720.3899260415665,"dCoast":682.6497389678799,"dDec":38.243682855343415},
  139:{"T":780,"L":14764.842796608973,"xs":[0,534,662,780],"ys":[0,6603.819,11196.862652021864,14764.842796608973],"m":[0,31.737340855368476,33.78595365025553,9.171577507841132],"h":[534,128,118],"obs":true},
  179:{"T":780,"L":14764.842796608973,"xs":[0,514,653,780],"ys":[0,6603.819,11196.862652021864,14764.842796608973],"m":[0,20.203909055485774,30.32565593075232,0.07544864509730677],"h":[514,139,127],"obs":true},
};
function train(no) {
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+no+':'))[1];
  const stops=JSON.parse(plan.stopSignature).map(([name,arrSec,depSec])=>({
    name:name.slice('tra_sched:'.length),arrSec,depSec,stop:arrSec!==depSec
  }));
  if (runs[no]) {
    const s=stops.find(s=>s.name==='彰化');
    Object.assign(s,{rp:runs[no],rpDep:s.depSec,rpOff:0,rpSegKm:6.603819});
  }
  return {train:no,stops,sys:'tra_sched',_rday:day};
}

// 12/14 19:26。山線 2223 剛抵彰化，前車 139 已通報彰化，車尾仍占原股。
// 另一班 179 從追分進站，須核對 2223 離站後在南咽喉與花壇都可先清尾。
for (const [now,label,change] of [
  [69960,'第三車仍占用',true],[70020,'海線到站',true],[70080,'山線發車',true],
  ...['有歷史','無前車實報','前車短編組','前車跨日','前車站號不符','前車尚在站內',
    '前車有乘客定位','缺海線實報','海線提早一分鐘','山線缺前站實報'].map(x=>[69960,x,false])
]) test('彰化無歷史首開 '+label,()=>{
  const m=createPhysicalMotion(pack,{entries:{}},dispatch);
  const rows=[['2223',19,160,'成功','3350'],['179',2,245.7,...(now>=70080?['彰化','3360']:['追分','2260'])],
    ['139',3,245.7,'彰化','3360'],['2543',0,160,'追分','2260'],
    now>=70080?['144',1,245.7,'彰化','3360']:['144',0,245.7,'花壇','3370']];
  const trains=rows.map(([no])=>train(no));
  const [a,b,c]=trains, obs=new Map(), lengths=new Map();
  for (const [i,tr] of trains.entries()) {
    const [,delay,len,name,sta]=rows[i], stopIndex=tr.stops.findIndex(s=>s.name===name);
    assert.ok(stopIndex>=0);
    obs.set(tr.train,{day,status:2,delay,stopIndex,sta});
    lengths.set(tr,len);
  }
  if (label==='無前車實報') obs.delete(c.train);
  if (label==='前車短編組') lengths.set(c,160);
  if (label==='前車跨日') obs.get(c.train).day='2026-12-13';
  if (label==='前車站號不符') obs.get(c.train).sta='3350';
  if (label==='前車尚在站內') obs.get(c.train).status=1;
  if (label==='前車有乘客定位') c._crowdV=1;
  if (label==='缺海線實報') obs.delete(b.train);
  if (label==='海線提早一分鐘') {rows[1][1]--;obs.get(b.train).delay--;}
  if (label==='山線缺前站實報') obs.delete(a.train);
  const pair=tr=>m.record(tr).plan.pathIds.slice(at(tr)-1,at(tr)+1);
  const before=trains.map(pair), times=()=>JSON.stringify(trains.map(tr=>m.record(tr).schedule)), reports=JSON.stringify([...obs]);
  const schedule=times();
  assert.deepEqual(before.slice(0,3),[[4611,4618],[20783,4618],[4611,4618]]);
  m.planStationTracks([],now-1,()=>0,true);
  const shift=tr=>rows[trains.indexOf(tr)][1]*60;
  m.planStationTracks(trains,now,shift,true,undefined,tr=>lengths.get(tr),obs,()=>false,
    undefined,undefined,undefined,label!=='有歷史');
  // 進路聯鎖：19:26 這一刻 2223 已進到彰化月台，不能再換股；要避開時改由還在進站途中的 179 換到另一股
  //（20784→4614，與 2223 的出站段不同）。之後兩個時點 2223 仍在分歧點前，照舊由 2223 改走 4610→4614。
  const after=trains.map(pair);
  assert.deepEqual(after[2],before[2]);
  // 2223 在花壇可停正線或第二月台待避股（22014／22056），彰化這一站的判斷不受影響。
  if (now>69960) {
    assert.equal(after[0][0],4610);
    assert.ok([4614,22056].includes(after[0][1]));
    assert.deepEqual(after[1],before[1]);
  } else {
    assert.equal(after[0][0],before[0][0]);
    assert.ok([before[0][1],22014].includes(after[0][1]));
    assert.ok([JSON.stringify(before[1]),'[20784,4614]','[20783,22014]'].includes(JSON.stringify(after[1])));
  }
  assert.equal(times(),schedule);
  assert.equal(JSON.stringify([...obs]),reports);
});
