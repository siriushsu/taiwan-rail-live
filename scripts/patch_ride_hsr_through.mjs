#!/usr/bin/env node
// 高鐵列車視角：不停的站走中間那股。車包只有一處擺鏡頭，改成先問會車模組（meet90.js 的 trip.through1227）現在該在哪一股；
// 沒有掛（要停的站、其他系統）就照舊走本線。
//   node scripts/patch_ride_hsr_through.mjs [--write]
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';

// [原本的, 改成的]；有些只在其中一個方向的車包
const EDITS = [
  ['l=e.at(i),u=e.at(i+10).sub(e.at(i-10)).normalize()', 'road1227=e.through1227??e,l=road1227.at(i),u=road1227.at(i+10).sub(road1227.at(i-10)).normalize()'],
  ['e.angle(i)+(a.rear90?Math.PI:0)', 'road1227.angle(i)+(a.rear90?Math.PI:0)'],
  // 桃園在地下，站前後的隧道已經加寬到對向通過線：站的另一側也加寬，中間股的鋼軌照畫，端牆洞口不再接黑色的假隧道
  ['key==="thsr-main-a/2"&&q.s>=28780&&q.s<=29020)||(key==="thsr-main-a/3"&&q.s>=140&&', 'key==="thsr-main-a/2"&&q.s>=28780&&q.s<=29420)||(key==="thsr-main-a/3"&&q.s>=-260&&', 'a'],
  ['key==="thsr-main-b/7"&&q.s>=29520&&q.s<=29760)||(key==="thsr-main-b/8"&&q.s>=140&&', 'key==="thsr-main-b/7"&&q.s>=29520&&q.s<=30300)||(key==="thsr-main-b/8"&&q.s>=-260&&', 'b'],
  ['"thsr-main-a/2":[[208,1644],[28790,28992]]', '"thsr-main-a/2":[[208,1644],[28790,28992],[29296,29400]]'],
  ['"thsr-main-b/8":[[27502,28932],[150,356]]', '"thsr-main-b/8":[[27502,28932],[150,356],[-240,-152]]'],
  ['"thsr-main-a/3":[[150,360],[1640,2048]]', '"thsr-main-a/3":[[150,360],[1640,2048],[-240,-152]]'],
  ['"thsr-main-b/7":[[27834,28230],[29530,29732]]', '"thsr-main-b/7":[[27834,28230],[29530,29732],[30036,30280]]'],
  ['return q?[q,...list.filter(o=>!score(o,h))]:list', 'return q?[q,...list.filter(o=>!score(o,h)||mid1227(key,o))]:list'],
  ['&&!(!a1&&A1===2&&!h1&&A&&more7(R,l1,i1))', '&&!(!a1&&A1===2&&!h1&&A&&more7(R,l1,i1))&&!(A1===2&&!h1&&mid1227(t.id+"/"+t.i,i1))'],
  ['for(let[n1,c1,l1]of[[F,.75,4409674],[.75,4.8,2699058],[4.8,14,1382942]])', 'for(let[n1,c1,l1]of open1227?[[F,.75,4409674]]:[[F,.75,4409674],[.75,4.8,2699058],[4.8,14,1382942]])'],
  ['A(...$.map(d1=>E(...d1,14)),988442)', 'open1227||A(...$.map(d1=>E(...d1,14)),988442)'],
  ['for(let{offset:W,y:V}of w){let X=W-2.17,', 'for(let{offset:W,y:V}of w){let open1227=hall1227[t.id+"/"+t.i]&&e===(t.i===2||t.i===7?t.style.to:t.style.from)&&Math.abs(W)<16.6,X=W-2.17,'],
  ['function bindOpening134(trip,original){', 'const hall1227={"thsr-main-a/2":"706622447","thsr-main-a/3":"706622447","thsr-main-b/7":"706622448","thsr-main-b/8":"706622448"},mid1227=(key,q)=>hall1227[key]===String(q.type.way)&&q.delta>1.45;\nfunction bindOpening134(trip,original){'],
];
function fix(src) {
  const way = src.includes('key==="thsr-main-a/2"&&q.s>=28780') ? 'a' : 'b';
  for (const [from, to, only] of EDITS) {
    if (only && only !== way || src.includes(to)) continue;
    assert.equal(src.split(from).length, 2, '找不到唯一的 ' + from); src = src.replace(from, () => to);
  }
  return src;
}
const write = process.argv.includes('--write'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const {changed} = repack(root, [['ride/all/packs', /^thsr-/]], fix, write);
console.log(changed ? `${write ? '已改' : '還沒改'} ${changed} 包` : '高鐵兩包都改過了');
if (changed && !write) process.exitCode = 1;
