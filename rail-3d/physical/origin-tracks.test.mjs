import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {withDirectionalTracks} from './directional-tracks.js';
import {withVerifiedSidings} from './verified-sidings.js';
import {createRouteRuntime} from './route-runtime.js';
import {createOvertakeSidings} from './overtake-sidings.js';
import {createStationTrackPlanner} from './station-tracks.js';

const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack=withVerifiedSidings(withDirectionalTracks(read('network.json')));
const dispatch=read('dispatch.json'), geometry=createRouteRuntime(pack,null);
const sidings=createOvertakeSidings(pack,dispatch,geometry);
function occupied(ids,stations,other) {
  const avoidNodes=new Set(), avoidRes=new Set();
  for (const id of other) {
    const p=geometry.unfold(id);
    for (const n of p.nodeIds) avoidNodes.add(n);
    for (const e of p.edges) avoidRes.add(e.resource);
  }
  return {ids,names:stations.map(s=>'tra_sched:'+s),arr:40,half:80,avoidNodes,avoidRes};
}

for (const [names,ids,other,alternate] of [
  [['二水','田中'],[3075,5275],[3050,3076],3085],
  [['潮州','竹田'],[5360,5364],[5360],5358],
  [['北湖','湖口'],[724,739],[720,724],730],
  [['枋寮','東海'],[11169,11172],[8913,20611],11168],
]) test(names.join('往')+'始發車沿原方向換月台，次站及後續路徑不動',()=>{
  const request=occupied(ids,names,other), initial=ids.slice();
  const move=sidings.origin(request);
  assert.deepEqual(move.ids,[alternate,ids[1]]);
  assert.deepEqual(ids,initial);
  assert.equal(pack.paths[alternate].to,pack.paths[ids[0]].to);
  assert.ok(geometry.joinable(...move.ids));
  assert.equal(sidings.origin({...request,arr:0}),null);
  assert.equal(sidings.origin({...request,arr:-10}),null);
  assert.equal(sidings.origin(occupied(ids,names,[])),null);
});

test('車尾占用或接不上後續路徑就不能選該股',()=>{
  const request=occupied([724,739],['北湖','湖口'],[724]);
  const r=geometry.route([730],'tra_sched',null,{prefixM:250});
  const rear=r.edges[r.nodeIds.indexOf(pack.paths[730].from)-1].resource;
  assert.ok(!geometry.unfold(730).edges.some(e=>e.resource===rear));
  assert.equal(sidings.origin({...request,avoidRes:new Set([...request.avoidRes,rear])}),null);
  assert.equal(sidings.origin({...request,ids:[724,5364]}),null);
});

const chaozhou=(id,arrSec,depSec)=>{
  const stops=[{name:'潮州',stop:true,arrSec,depSec},{name:'竹田',stop:true,arrSec:depSec+240,depSec:depSec+270}];
  const rec={stops,schedule:stops,plan:{pathIds:[5360]},maxHold:0,reversals:[]};
  return {train:id,sys:'tra_sched',stops,rec};
};
test('潮州兩班發車前同時停站，只能為尚未顯示的車另選始發股',()=>{
  function run(now,live=true,delay=0,crowd=false) {
    const a=chaozhou('3242',58260,58800), b=chaozhou('5182',57600,58320);
    if (crowd) a._crowdV=1;
    const plan=createStationTrackPlanner({record:t=>t.rec,geometry,sidings,lengthOf:()=>160});
    plan([a,b],now,t=>t===a?delay:0,live,undefined,undefined,new Map());
    assert.equal(b.rec.plan.pathIds[0],5360);
    return a.rec.plan.pathIds[0];
  }
  assert.equal(run(58210),5358);
  assert.equal(run(58210,false),5360);
  assert.equal(run(58210,true,0,true),5360);
  assert.equal(run(58260),5360);
  // 誤點 30 秒、牆上 58270：仍在始發預覽窗內（表定前 180 秒起），連續觀看早在預覽登場前就選了 5358，開頁第一輪補選同一個答案。
  assert.equal(run(58270,true,30),5358);
});

// 實報參數是 null＝沒有即時資料（照班表走、把時間拖到別處）。
test('沒有即時資料時跳到別的時刻，已停在同一股的兩班重新分股；有即時資料時不動畫面上的車',()=>{
  const at=obs=>{
    const a=chaozhou('3242',58260,58800), b=chaozhou('5182',57600,58320);
    createStationTrackPlanner({record:t=>t.rec,geometry,sidings,lengthOf:()=>160})([a,b],58290,()=>0,true,undefined,undefined,obs);
    return [a,b].map(t=>t.rec.plan.pathIds[0]);
  };
  assert.deepEqual(at(new Map()),[5360,5360]);
  assert.deepEqual(at(null).sort(),[5358,5360]);
});

// 剛開頁還沒收到 5182 的資料，先當準點、照班表開走了；3242 接著停上同一股。下一包說 5182 晚 15 分、還沒發車。
test('先照班表開走、實報才說還沒發車的始發車，另選一股，停在月台的那班不動',()=>{
  const a=chaozhou('3242',58260,58800), b=chaozhou('5182',57600,58320), first=()=>[a,b].map(t=>t.rec.plan.pathIds[0]);
  const plan=createStationTrackPlanner({record:t=>t.rec,geometry,sidings,lengthOf:()=>160});
  const go=(sec,late)=>plan([a,b],sec,t=>t===b?late:0,true,undefined,undefined,new Map());
  go(58400,0);
  assert.deepEqual(first(),[5360,5360]);
  go(58401,900);
  assert.equal(first()[0],5360);
  assert.notEqual(first()[1],5360);
});

test('始發股不得借用逆向正線、待避進出例外或非電化股道',()=>{
  const request=occupied([724,739],['北湖','湖口'],[724]);
  const plan=(id,names)=>({pathIds:[id],stopSignature:JSON.stringify(names.map((n,i)=>[n,i*180,i*180]))});
  const plans={'tra_sched:out':plan(730,request.names)};
  const choose=net=>createOvertakeSidings(net,{plans},geometry).origin(request);
  assert.equal(choose(pack).ids[0],730);
  const extensions=[...pack.extensions,{yieldWrongWay:{730:{leg:'out'}}}];
  assert.equal(choose({...pack,extensions}),null);
  const branch=pack.paths[730].walk[0][0], ways=pack.ways.slice();
  ways[branch]={...ways[branch],tags:{...ways[branch].tags,electrified:'no'}};
  assert.equal(choose({...pack,ways}),null);

  // 反向派了 50 班的主線不得拿來當作換月台的捷徑。
  const p=pack.paths[730], walk=p.walk.slice().reverse().map(([wi,s,n])=>[wi,s+n-Math.sign(n),-n]);
  const paths={...pack.paths,back:{...p,from:p.to,to:p.from,walk}};
  for (let k=0;k<50;k++) plans['tra_sched:back'+k]=plan('back',request.names.slice().reverse());
  assert.equal(choose({...pack,paths}),null);
});

test('二水北上只准已用過的出站方向，另一股有衝突就保留原路',()=>{
  const q=occupied([3075,5275],['二水','田中'],[3050,3076]);
  assert.equal(sidings.origin({...q,names:['tra_sched:二水','tra_sched:林內']}),null);
  const tail=geometry.route([3085],'tra_sched',null,{prefixM:250});
  q.avoidRes.add(tail.edges[tail.nodeIds.indexOf('9168777182')-1].resource);
  assert.equal(sidings.origin(q),null);
});

test('二水北上與對向只在渡線交會，須有入口保護才能改股',()=>{
  const q=occupied([3075,5275],['二水','田中'],[3050,3076,20395,20397]);
  assert.equal(sidings.origin(q),null);
  assert.equal(sidings.origin({...q,guarded:true})?.ids[0],3085);
  q.avoidRes.add(geometry.unfold(3085).edges[0].resource);
  assert.equal(sidings.origin({...q,guarded:true}),null);
});

for (const [names,id,next] of [
  [['新富','北湖'],721,720],
  [['豐原','后里'],4922,4923]
]) test(names.join('往')+'終到車可於前站發車前預選空股，終點車頭也要有空間',()=>{
  const q=occupied([id],names,[id]);
  const move=sidings.terminal(q);
  assert.deepEqual(move.ids,[next]);
  assert.equal(pack.paths[next].from,pack.paths[id].from);
  const path=geometry.route([next],'tra_sched',null,{suffixM:250});
  const front=path.edges[path.nodeIds.indexOf(pack.paths[next].to)].resource;
  const avoidRes=new Set(q.avoidRes);
  avoidRes.add(front);
  assert.notEqual(sidings.terminal({...q,avoidRes})?.ids[0],next);
  assert.equal(sidings.terminal({...q,arr:0}),null);
  assert.equal(sidings.terminal(occupied([id],names,[])),null);
});

for (const [stop,next,old,alternate] of [
  ['彰化','追分',838,20710],['彰化','成功',4826,20184]
]) test(stop+'北端或支線始發保留原站間方向及電化條件 '+next,()=>{
  const request=occupied([old],[stop,next],[old]);
  const move=sidings.origin(request);
  assert.deepEqual(move?.ids,[alternate]);
  assert.equal(pack.paths[alternate].to,pack.paths[old].to);
  assert.equal(sidings.origin({...request,arr:0}),null);
  assert.equal(sidings.origin(occupied([old],[stop,next],[old,alternate])),null);
});

test('二水往源泉始發：16361 那一股接得到、但沒有月台，不拿來當始發候選',()=>{
  const request=occupied([16360],['二水','源泉'],[16360]);
  assert.ok(sidings.bareStop(pack.paths[16361].from));
  assert.equal(pack.paths[16361].to,pack.paths[16360].to);
  assert.notEqual(sidings.origin(request)?.ids[0],16361);
});

for (const [names,ids,other,alternate] of [
  [['通霄','苑裡'],[71,79],[69,72],21952],
  [['通霄','苑裡'],[72,84],[69,72],21951],
  [['嘉義','水上'],[4939,4952],[4813,4939],21954],
  [['玉里','東里'],[1955,1981],[1955],21953],
  [['新竹','北新竹','千甲'],[1562,14211],[1562],20428],
  [['桃園','鳳鳴'],[1289,1296],[20463,1289],21962],
]) test(names.join('往')+'始發前可改用已核對的月台，原車進站側仍受保護 '+alternate,()=>{
  const q={...occupied(ids,names,other),guarded:true};
  const move=sidings.origin(q);
  assert.deepEqual(move?.ids,[alternate,ids[1]]);
  assert.ok(geometry.joinable(...move.ids));
  assert.equal(pack.paths[alternate].to,pack.paths[ids[0]].to);
  assert.equal(sidings.origin({...q,arr:0}),null);
  assert.equal(sidings.origin({...q,names:q.names.slice().reverse()}),null);
  if (![21953,20428].includes(alternate)) assert.equal(sidings.origin({...q,guarded:false}),null);
});

// 成組選股給始發、終到車的候選：要逆著平常方向出站的專用登記只給真的在本站始發／終到的車；途中車登記的進出段，始發、終到車也能用自己走的那一頭。
const stationInfo=read('../../data/tra_station_info.json');
const at=name=>{const k=name.slice('tra_sched:'.length), v=stationInfo[k]??stationInfo[k.replaceAll('台','臺')]; return v&&[v.lon,v.lat];};
const plans=Object.entries(dispatch.plans).filter(([k])=>k.startsWith('tra_sched:')).map(([,p])=>({ids:p.pathIds,names:JSON.parse(p.stopSignature).map(x=>x[0])}));
const offers=(p,w)=>sidings.stationRoutes({ids:p.ids,names:p.names,coords:p.names.map(at),w}).map(c=>c.ids[w ? w-1 : 0]);
for (const [from,to,id,only] of [
  ['嘉義','水上',21954,true],['通霄','苑裡',21951,true],['桃園','鳳鳴',21962,true],['玉里','東里',21953],['七堵','百福',380],
  ['知本','康樂',22096],['頭城','頂埔',21936],['羅東','中里',21934],['岡山','橋頭',21923]
]) test(`${from}往${to}：始發車可以從登記的 ${id} 出發${only ? '，途中車不行' : ''}`,()=>{
  const a='tra_sched:'+from, b='tra_sched:'+to, start=plans.filter(p=>p.names[0]===a && p.names[1]===b);
  assert.ok(start.some(p=>offers(p,0).includes(id)));
  const through=plans.filter(p=>p.names.indexOf(a)>0 && p.names[p.names.indexOf(a)+1]===b);
  assert.ok(through.length);
  if (only) for (const p of through) { const w=p.names.indexOf(a); assert.ok(!sidings.stationRoutes({ids:p.ids,names:p.names,coords:p.names.map(at),w}).some(c=>c.ids[w]===id)); }
});
for (const [from,to,id,only] of [['浮洲','樹林',21971,true],['嘉北','嘉義',22020],['頂埔','頭城',21990],['四腳亭','瑞芳',21931],['貢寮','福隆',22218]])
  test(`${from}到${to}：終到車可以停進登記的 ${id}${only ? '，途中車不行' : ''}`,()=>{
    const a='tra_sched:'+from, b='tra_sched:'+to, end=plans.filter(p=>p.names.at(-1)===b && p.names.at(-2)===a);
    assert.ok(end.some(p=>offers(p,p.ids.length).includes(id)));
    const through=plans.filter(p=>p.names.indexOf(b)>0 && p.names.indexOf(b)<p.ids.length && p.names[p.names.indexOf(b)-1]===a);
    assert.ok(through.length);
    if (only) for (const p of through) assert.ok(!offers(p,p.names.indexOf(b)).includes(id));
  });

// 441 剛從海端開出，實報說它還在海端，被拉回站上等池上開來的 428；前面的 4547 已經開到池上停好了。
// 不能再算 4547 會在海端等 428（那是它開走之前的事），否則 441 會為了讓開一班不在那裡的車，換到 428 正要通過的那一股。
test('已經開到下一站的車，不再算它停在前一站等對向車',()=>{
  const train=(id,pathIds,list)=>{ const stops=list.map(([name,arrSec,depSec])=>({name,stop:arrSec!==depSec,arrSec,depSec})); return {train:id,sys:'tra_sched',stops,rec:{stops,schedule:stops,plan:{pathIds},maxHold:0,reversals:[]}}; };
  const a=train('441',[1857,20815,1880],[['關山',65082,65082],['海端',65367,65367],['池上',65593,65593],['富里',65790,65790]]);
  const b=train('428',[21205,21206,20547],[['富里',63870,63960],['池上',64320,64380],['海端',64680,64680],['關山',64980,65160]]);
  const c=train('4547',[1859,1870,20819],[['關山',63840,64140],['海端',64560,64710],['池上',65040,65100],['富里',65520,65820]]);
  const now=65541, late={441:[21,174],428:[1060,1060],4547:[490,490]}; let k=0;
  const plan=createStationTrackPlanner({record:t=>t.rec,geometry,sidings,lengthOf:()=>160});
  const go=sec=>plan([a,b,c],sec,t=>late[t.train][k],true,undefined,undefined,new Map());
  go(now-10); k=1; go(now);
  const mine=new Set(geometry.unfold(a.rec.plan.pathIds[0]).edges.slice(-3).map(e=>e.edgeId));
  for (const id of b.rec.plan.pathIds.slice(1)) assert.ok(!geometry.unfold(id).edges.some(e=>mine.has(e.edgeId)));
});
