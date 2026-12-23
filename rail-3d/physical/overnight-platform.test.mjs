import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
const read=name=>{const m=source.match(new RegExp(`\\nfunction ${name}\\([^]+?\\n\\}`)); assert.ok(m,name); return m[0]};
const code=[read('schedWrapT'),read('reportedPlatform'),'reportedPlatform(train)'].join('\n');
const day='2026-12-17', at=(clock)=>Date.parse(`${day}T${clock}+08:00`);
// 23:50 開、24:10 到、24:11 離、24:30 到終點；TDX 在 clock 報仍在中間站、誤點 delay 分。
function shift(clock,delay,{borrowed=false,base=86400}={}) {
  const stop=(name,arrSec,depSec)=>({name,arrSec,depSec});
  const stops=[stop('甲',base-600,base-600),stop('乙',base+600,base+660),stop('丙',base+1800,base+1800)];
  if (borrowed) stops._prevNight=true;
  const srcMs=at(clock), [h,m,s]=clock.split(':').map(Number);
  return runInNewContext(code,{train:{sys:'tra_sched',train:'281',_rday:day,stops},liveFresh:()=>true,traObservationNow:()=>srcMs+5000,
    state:{simSec:h*3600+m*60+s,clockAtNow:true,wallDay:day,live:{platforms:new Map([['281',{day,srcMs,stopIndex:1,delay}]])}}});
}
test('跨夜班過了零點，官方仍報在站就停在離站那一秒',()=>{
  // 00:15、誤點 3 分：表定 24:11 離站，時鐘已走到 24:12，要多扣 60 秒停在站上。
  assert.equal(shift('00:15:00',3),240);
  assert.equal(shift('00:15:00',3,{borrowed:true}),240);
});
test('不跨夜的班照原樣計算',()=>{
  assert.equal(shift('12:15:00',3,{base:43200}),240);
  // 回報與站表差半天以上（例如別的營運日）不採用。
  assert.equal(shift('00:15:00',3,{base:50000}),null);
});
