import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const read=(pattern)=>{const m=source.match(pattern);assert.ok(m,pattern.source);return m[0]};
const infer=[
  read(/function traLiveSourceSec\([^]+?\n\}/),
  read(/const outage=live [^;]+;/),
  'outage'
].join('\n');
const srcMs=Date.parse('2026-12-14T08:37:10+08:00');
function outcome(age,simSec,options={}) {
  return runInNewContext(infer,{
    state:{live:{srcMs},simSec},live:true,late:false,overnight:false,
    liveDataAgeMs:()=>age,clockSkewBad:()=>false,...options
  });
}
for(const m of [0,499,500,800,999]){
  test('08:37:10 的回報不因開頁毫秒改變 '+m,()=>{
    assert.equal(outcome(710000+m,31740),31030);
    assert.equal(outcome(710000+m,31740+m/1000),31030);
    assert.equal(outcome(530000+m,31560),31030);
  });
}
test('無效舊包、過夜、晚報或偏時時鐘都不套用',()=>{
  for(const opts of [{live:false},{late:true},{overnight:true},{clockSkewBad:()=>true}]){
    assert.equal(outcome(710000,31740,opts),null);
  }
  assert.equal(outcome(299999,31740),null);
  assert.equal(outcome(710000,31740,{state:{live:{srcMs:NaN},simSec:31740}}),null);
});
