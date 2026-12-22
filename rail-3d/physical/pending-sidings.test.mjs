import {readFileSync} from 'node:fs';
import {formationFor} from "../integration/formations.js";
import assert from 'node:assert/strict';
import test from 'node:test';
import {createPhysicalMotion,physicalTrainKey,physicalStopSignature} from './motion.js';
const pack=JSON.parse(readFileSync(new URL('./network.json',import.meta.url),'utf8'));

function fixture(earlyRead=false){
 const plans={};
 function train(train,rows,pathIds){
  const tr={sys:'tra_sched',train,carName:'區間車',stops:rows.map(([name,arrSec,depSec=arrSec],i)=>({
   name,arrSec,depSec,stop:!i||i===rows.length-1||arrSec<depSec
  }))};
  plans[physicalTrainKey(tr)]={pathIds,stopSignature:physicalStopSignature(tr),departureHolds:rows.map(()=>0),officialDelaySec:0};
  return tr;
 }
 // 固定三段班表，保留 6629 在苑裡查 2606、2606 在龍井查 2007 的跨站相依。
 const a=[
  ['竹北',30000],['北新竹',30416],['新竹',30540,32460],['三姓橋',32784],
  ['香山',32957],['崎頂',33286],['竹南',33527],['談文',33856],
  ['大山',34134],['後龍',34288],['龍港',34480],['白沙屯',34912],
  ['新埔',35160,36540],['通霄',36831],['苑裡',37200,40320],['日南',40702]
 ], b=[
  ['竹北',31140,31230],['北新竹',31505],['新竹',31560,31860],['三姓橋',32118],
  ['香山',32278],['崎頂',32533],['竹南',32730,32820],['談文',33099],
  ['大山',33352],['後龍',33540,33660],['龍港',33825],['白沙屯',34200,34320],
  ['新埔',34500],['通霄',34740,34860],['苑裡',35220,35340],['日南',35709],
  ['大甲',35910,36000],['臺中港',36246],['清水',36540,36600],['沙鹿',36810,36960],
  ['龍井',37195],['大肚',37440,37620]
 ], c=[
  ['大肚',36600,36750],['龍井',37050,37200],['沙鹿',37500,37560],['清水',37740,37800],
  ['臺中港',38100,38130],['大甲',38400,38670],['日南',38940,38970],['苑裡',39330,39360],
  ['通霄',39780]
 ];
 const slow=train('6629',a,[774, 812, 7, 15, 19, 31, 36, 40, 46, 53, 58, 67, 70, 72, 84]);
 const fast=train('2007',b,[773, 808, 1, 15, 19, 31, 36, 40, 46, 53, 58, 66, 69, 72, 85, 117, 170, 199, 237, 257, 20763]);
 const north=train('2606',c,[871, 894, 909, 942, 983, 1021, 1058, 1080]);
 const peers=[train('1716',[['新竹',31680],['北新竹',31860]],[1562]),
  train('1121',[['北新竹',31860],['新竹',31980]],[808]),
  train('1158',[['三姓橋',31470],['新竹',31740,31920],['北新竹',32040]],[1148,1560])];
 // 補齊在新竹有停靠紀錄的兩條合法進路，無須載入會隨日期更動的派車表。
 train('ref1',a.slice(0,4),[774,811,20606]);
 train('ref2',b.slice(0,4),[775,815,3]);
 const station=(tr,name)=>tr.stops.find(s=>s.name===name);
 station(slow,'新竹')._ttYield={peers:[...peers,fast]};
 station(fast,'新竹')._ttYield={peers:[peers[0],peers[2],slow],peersWide:[peers[0],peers[2],slow,peers[1]]};
 station(slow,'苑裡')._ttYield={peers:[north]};
 station(north,'龍井')._ttYield={peers:[fast]};
 if(earlyRead){
  // 把另一段很長的互查鏈縮成一班北上測試車。它在北新竹等 2007，
  // 使 2007 讀回 6629 時，後者還沒選好新竹的月台。
  const other=train('ref3',[['三姓橋',31068],['新竹',31260,31380],
   ['北新竹',31445,31625],['竹北',31840]],[1148,1560,20441]);
  station(other,'北新竹')._ttYield={peers:[fast]};
  station(slow,'新竹')._ttYield.peers.push(other);
 }
 const motion=createPhysicalMotion(pack,{entries:{}},{plans});
 return {slow,fast,motion,plans};
}

// 選股應與外部先查哪一班無關。先查 6629 時，2007 透過 2606 回讀仍在規劃中的 6629。
// 若只讀原派車表，兩車會同選節點 3306984108，並沿 20606 出站。
for(const [first,early] of [['6629',false],['2007',false],['6629',true]])
 test('新竹互查待避，'+(early?'選股完成前就被查詢':'先查 '+first)+' 仍能分股並保持時刻',()=>{
 const {slow,fast,motion,plans}=fixture(early);
 const times=[slow,fast].map(tr=>tr.stops.map(({arrSec,depSec})=>({arrSec,depSec})));
 const orig=[slow,fast].map(tr=>plans[physicalTrainKey(tr)].pathIds.slice());
 motion.record(first==='6629'?slow:fast);
 const a=motion.record(slow),b=motion.record(fast);
 assert.notEqual(a.sidings.find(x=>x.stopIndex===2).node,b.sidings.find(x=>x.stopIndex===2).node);
 assert.deepEqual(a.plan.pathIds.slice(0,3),[774,811,20606]);
 assert.deepEqual(b.plan.pathIds.slice(0,3),[775,815,3]);
 const occupied=[slow,fast].map((tr,i)=>{
  const r=motion.record(tr),ids=r.plan.pathIds;
  assert.deepEqual(plans[physicalTrainKey(tr)].pathIds,orig[i]);
  assert.deepEqual(r.schedule,times[i]);
  assert.equal(r.maxHold,0);
  for(let j=1;j<ids.length;j++)assert.ok(motion.geometry.joinable(ids[j-1],ids[j]));
  const p=motion.sample(tr,31680);
  assert.ok(p.dwell);
  assert.equal(r.stops[p.stopIndex].name,'新竹');
  const f=formationFor({systemId:tr.sys,trainNo:tr.train,carName:tr.carName},'actual');
  const half=f.lengths.reduce((a,b)=>a+b,0)/2;
  const {d}=p.route.path;
  const res=p.route.edges.filter((_,j)=>d[j]<p.chainageM+half&&d[j+1]>p.chainageM-half).map(e=>e.resource);
  assert.ok(res.length);
  return new Set(res);
 });
 for(const x of occupied[0])assert.ok(!occupied[1].has(x),'兩車車身共用 '+x);
});
