// 從 Web index.html 直接取出負 passSec 的速度鉗制，兩個方向與高幀率均要滿足相同位移上限。
// 本檔可放在 rail-3d/physical/ 後用 node --test 執行，也可在暫存以 INDEX_HTML 指定受測檔。
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
const html=readFileSync(process.env.INDEX_HTML||new URL('../../index.html',import.meta.url),'utf8');
const start=html.indexOf('  let profile=TRA_MOTION_PROFILE;');
const end=html.indexOf('  const v = easedShift(tr._ldKey, target,',start);
assert.ok(start>=0 && end>start);
const atRate=new Function('obs','me','target','state','trainPosAt','held','run','fallFree',`
  const runKey={}, tr={_rday:'d',stops:[{rp:runKey},{rp:{}}]}, TRA_MOTION_PROFILE={maxRate:2}, _traGateEp={ep:1};
  const snapToken=0, bigRise=()=>false, blockHoldSec=()=>held,_blockRun={has:()=>run};
  const _arrivalLeads=new WeakMap();
  if (!obs.unrelated) _arrivalLeads.set(tr,{run:runKey,ep:obs.priorEp?0:1,day:obs.priorDay?'c':'d'});
  const speedCapOf=()=>135,haversineKm=(a,b)=>Math.abs(a.lon-b.lon)/1000;
  ${html.slice(start,end)}
  return profile.maxRate;
`);
test('竹南準點通過站的負秒差只用車速餘裕追趕',()=>{
  const obs={day:'d',stopIndex:0,status:2,delay:0,passSec:-21}, me={ep:1,sim:0,cur:0};
  for (const dt of [1,1/30,1/60]) for(const sign of [-1,1]) {
    const speed=129.7, path={};
    const pos=(_,t)=>({physical:true,dwell:false,route:{path},chainageM:t*speed/3.6,lon:sign*t*speed/3.6});
    const run=(o=obs,e=me,x=-21,h=0,r=false,free=0,f=pos)=>atRate(o,e,x,{simSec:dt},f,h,r,free);
    const rate=run();
    assert.ok(rate>1 && rate*speed<=135 && rate*speed>134.7);
    assert.equal(run({...obs,unrelated:true}),2);
    assert.equal(run({...obs,stopIndex:1}),2);
    assert.equal(run({...obs,priorDay:true}),2);
    assert.equal(run({...obs,priorEp:true}),2);
    assert.equal(run({...obs,passSec:null}),2);
    assert.equal(run({...obs,day:'old'}),2);
    assert.equal(run({...obs,status:1}),2);
    assert.equal(run(obs,me,0),2);
    assert.equal(run(obs,me,-21,1),2);
    assert.equal(run(obs,me,-21,0,true),2);
    assert.equal(run(obs,me,-21,0,false,1),2);
    assert.equal(run(obs,{...me,cur:2}),2);
    assert.equal(run(obs,me,-21,0,false,0,(_,t)=>({...pos(_,t),chainageM:t*10,lon:sign*t*10})),2);
  }
});
