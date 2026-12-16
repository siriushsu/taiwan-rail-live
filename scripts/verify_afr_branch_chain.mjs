// issue #138：自製林鐵從嘉義開到沼平線、祝山線（阿里山以外的站），或反過來開回嘉義，要整趟貼實體股道。
// 官方沒有一班跑完「本線＋支線」，只能接力借股道；阿里山的接縫是同股折返，普通接力（canJoin）接不上，
// 以前整班退回示意線形——立體地圖上車從嘉義就站錯股道、一路偏離軌道。開到阿里山的有整條官方路線可借，是控制組。
import fs from 'node:fs';import assert from 'node:assert/strict';
import {createPlanBinding} from '../rail-3d/physical/plan-binding.js';
import {createPhysicalMotion} from '../rail-3d/physical/motion.js';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
const dispatch=JSON.parse(fs.readFileSync('rail-3d/physical/dispatch.json')),network=JSON.parse(fs.readFileSync('rail-3d/physical/network.json'));
const MAIN=['嘉義','北門','鹿麻產','竹崎','樟腦寮','獨立山','梨園寮','交力坪','水社寮','奮起湖','多林','十字路','屏遮那','第一分道','第二分道','二萬平','神木','阿里山'];
// 自製車的站序與每站停靠（my-train-plan.js 排出的形狀）；時刻只要遞增，實際跑段由林鐵計時重算。
const make=names=>({sys:'afr_sched',train:'my:issue138',stops:names.map((name,i)=>({name,arrSec:32400+i*900,depSec:32400+i*900+(i&&i<names.length-1?60:0),stop:true}))});
const hav=(a,b)=>{const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 2*6371000*Math.asin(Math.sqrt(x));};
const runtime=createRouteRuntime(network,null);
// 整趟每 30 秒取一次：都要在實體股道上；林鐵限速 45 km/h，30 秒最多 375 m，超過就是在接縫瞬移。
function ride(tr){
 const m=createPhysicalMotion(network,null,dispatch),r=m.record(tr);assert(r,`${tr.stops[0].name}→${tr.stops.at(-1).name}：要綁上實體股道`);
 const t0=tr.stops[0].depSec,t1=tr.stops.at(-1).arrSec;let prev=null,worst=0,first=null,last=null;
 for(let t=t0;t<t1;t+=30){const p=m.sample(tr,t);assert(p?.physical,`${tr.stops[0].name}→${tr.stops.at(-1).name} ${t}：要在實體股道上`);if(prev)worst=Math.max(worst,hav(prev,p));prev=p;first??=p;last=p;}
 return {basis:r.bindingBasis,reversals:r.reversals,worst,first,last};
}
const up=ride(make(MAIN)),down=ride(make(MAIN.toReversed()));
assert.equal(up.basis,'route-template');assert.equal(down.basis,'route-template');
const rows=[['嘉義→阿里山（控制組）',up],['阿里山→嘉義（控制組）',down]];
for(const branch of [['沼平'],['對高岳'],['對高岳','祝山']])for(const back of [false,true]){
 const names=back?[...branch.toReversed(),...MAIN.toReversed()]:[...MAIN,...branch],tr=make(names),tag=`${names[0]}→${names.at(-1)}`;
 // 對照組：只給普通接力（修正前的呼叫法）綁不上，否則這組檢查沒有牙。
 assert.equal(createPlanBinding(dispatch,{canJoin:runtime.joinable})(tr),null,`${tag}：普通接力本來就接不上`);
 const r=ride(tr),turn=names.indexOf('阿里山');
 assert.equal(r.basis,'route-template-chain',`${tag}：要接力借到股道`);
 assert(r.reversals.includes(turn),`${tag}：阿里山（第 ${turn} 站）要整列換向，實際 ${r.reversals}`);
 assert(r.worst<375,`${tag}：途中瞬移 ${r.worst.toFixed(1)} m`);
 const end=back?hav(r.last,down.last):hav(r.first,up.first);
 assert(end<10,`${tag}：${back?'終點':'起點'}要在嘉義林鐵月台那一股，離控制組 ${end.toFixed(1)} m`);
 rows.push([tag,r]);
}
for(const [tag,r] of rows)console.log(`${tag}：${r.basis}，換向站序 [${r.reversals}]，30 秒最大位移 ${r.worst.toFixed(1)} m`);
console.log('verify_afr_branch_chain：全部通過');
