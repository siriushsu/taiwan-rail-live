import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';


// 只取換包校正入口。車身投影與共線換序另由 track-clearance.test.mjs 驗證。
const html=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const start=html.indexOf('  if (newTraFeed && live && !snap && liveFresh()');
const end=html.indexOf('  physical?.protectTracks?.(groups',start);
assert.ok(start>0 && end>start);
const step=Function('deps','const {openingBlocked, newTraFeed, live, snap, _traPrime, liveFresh, state, traObservationNow, liveDataAgeMs, physical, _blockRun, _blockHold, _blockGap, _blockPrevD, _blockCapped, blockKeyOf, blockRunDelay, trainPosAt, trainPos, _easedShift, _traGateEp}=deps;'+html.slice(start,end));

// 兩包都為已出站狀態。第一包有明確向前換站，但當時前車所在進路尚未清空。
function advance(sign,flag='') {
  const tr={train:'前往乙',sys:'tra_sched',_rday:'D',stops:[
    {name:'甲',arrSec:60,depSec:95},{name:'乙',arrSec:545,depSec:560},{name:'丙',arrSec:970,depSec:990}]};
  const hold=new Map([[tr.train,265]]), attempts=[];
  const guard={deferredAnchors:new WeakMap(),active:new Map([[tr.train,'原前車']]),refreshPairs(){},
    canReanchor(t,p,now,roster,lookup,length,reports,current,blocked,follow,retry){
      attempts.push([p.at,retry]);
      return flag!=='仍有占用' && attempts.length>1;
    }};
  const physical={protectTracks:guard};
  function feed(k) {
    const later=k!==0;
    const row={day:'D',sta:'乙',status:2,stopIndex:1,delay:5,advance:!later,repeated:later,
      priorSameMs:later ? 600000 : null,elapsedSec:10+60*k};
    if (later) {
      if (flag==='換誤點') {row.delay=6;row.priorSameMs=null;}
      if (flag==='換站'||flag==='缺報後回來') row.priorSameMs=null;
      if (flag==='舊站重送') row.priorSameMs=540000;
      if (flag==='非續報') row.repeated=false;
      if (flag==='仍在站內') row.status=1;
      if (flag==='跨日') row.day='Y';
      if (flag==='前車已換') guard.active.set(tr.train,'別車');
      if (flag==='乘客定位') tr._crowdV=1;
      if (flag==='尚未離站') row.elapsedSec=-1;
      if (flag==='無離站時鐘') row.elapsedSec=null;
      if (flag==='超出離站時限') row.elapsedSec=1801;
      if (flag==='原錨點恰滿150秒') row.elapsedSec=1800;
    } else if (flag==='前包沒換站') row.advance=false;
    const src=flag==='整包重送'?600000:600000+60000*k;
    const state={simSec:900+60*k,trains:[tr],live:{obs:new Map([[tr.train,row]]),srcMs:src,
      map:new Map([[tr.train,later&&flag==='與原始值不符'?6:row.delay]])}};
    step({live:true,newTraFeed:true,snap:false,_traPrime:flag==='局部重播',liveFresh:()=>true,
      liveDataAgeMs:()=>30000,traObservationNow:()=>later&&flag==='過期'?750001:later&&flag==='原錨點恰滿150秒'?750000:src+30000,
      state,physical,_blockRun:new Map(),_blockHold:hold,_blockGap:new Map(),_blockPrevD:new Map(),
      _blockCapped:new Set(),blockKeyOf:t=>t.train,blockRunDelay:()=>later&&flag==='平滑仍未追上'?299:row.delay*60,
      trainPosAt:(t,time)=>({at:sign*time}),trainPos(){},_traGateEp:{ep:later&&flag==='切換模式'?3:2}});
  }
  feed(0);
  assert.equal(hold.get(tr.train),265);
  feed(1);
  // 就算第三包仍然可見，先前那次失敗也不能被無限重試。
  feed(2);
  return {attempts,held:hold.has(tr.train)};
}
for(const sign of [-1,1]){
  test('換站受擋後，下一個同站同誤點包只重查一次 '+sign,()=>{
    assert.deepEqual(advance(sign),{attempts:[[600*sign,false],[660*sign,true]],held:false});
    assert.deepEqual(advance(sign,'原錨點恰滿150秒'),{attempts:[[600*sign,false],[660*sign,true]],held:false});
    assert.deepEqual(advance(sign,'仍有占用'),{attempts:[[600*sign,false],[660*sign,true]],held:true});
  });
  for (const flag of ['過期','換誤點','換站','缺報後回來','舊站重送','整包重送','非續報','仍在站內','跨日',
      '前車已換','乘客定位','尚未離站','無離站時鐘','超出離站時限','前包沒換站','與原始值不符','平滑仍未追上','切換模式','局部重播']) {
    test('換站未落位不再使用舊證據 '+flag+' '+sign,()=>{
      const result=advance(sign,flag);
      assert.equal(result.held,true);
      assert.ok(result.attempts.length<=1);
    });
  }
}
