import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createPhysicalMotion} from './motion.js';

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack = read('network.json'), dispatch = read('dispatch.json');
const load = (train,pingzhen=false) => {
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+train+':'))[1];
  const stops=JSON.parse(plan.stopSignature).map(([name,arrSec,depSec])=>({
    name:name.slice('tra_sched:'.length),arrSec,depSec,stop:arrSec!==depSec
  }));
  if (pingzhen) {
    // 派車表沒有平鎮臨時站：官方班表多這一站，站序從這裡起差一號。
    const i=stops.findIndex((s,k)=>k && [stops[k-1].name,s.name].sort().join()==='中壢,埔心');
    const at=Math.round(stops[i-1].depSec+(stops[i].arrSec-stops[i-1].depSec)*(stops[i].name==='中壢' ? .72 : .28));
    stops.splice(i,0,{name:'平鎮',arrSec:at-15,depSec:at+15,stop:true,lat:24.9440379,lon:121.2154434});
  }
  return {train,stops,sys:'tra_sched',carName:'區間車',_rday:'today'};
};
const body = p => p.route.edges.filter((e,k)=>p.route.path.d[k]<p.chainageM+100 && p.route.path.d[k+1]>p.chainageM-100).map(e=>e.resource);

// 前車被扣在站內：時刻表位置每一刻都預估馬上就走，站區衝突一直算不出來，只有尾巴占用看得出後車會追上。
// 後車照時刻進站，走到分歧點前要改到另一股；兩班的時刻都不變。
// 拖回來＝先準點走過一遍（這一站較晚的時刻重看過）再把時間拖回去，結果要一樣。
for (const [lead,follow,st,back] of [['3157','2113','斗南'],['401','5249','池上'],['2502','2504','白沙屯'],['4516','22','鹿野'],['4103','4107','龜山'],
  ['3157','2113','斗南',true],['4103','4107','龜山',true]]) {
  test(`${st}：前車 ${lead} 被扣在站內，後車 ${follow} 不進同一股${back ? '（時間拖回來）' : ''}`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), a=load(lead), b=load(follow);
    const i=a.stops.findIndex(s=>s.name===st), w=b.stops.findIndex(s=>s.name===st);
    const leave=a.stops[i].depSec, when=b.stops[w].arrSec;
    const schedules=()=>JSON.stringify([a,b].map(tr=>motion.record(tr).schedule)), before=schedules();
    const obs=new Map([[lead,{day:'today',status:2,stopIndex:i}],[follow,{day:'today',status:2,stopIndex:w-1}]]);
    if (back) for (let sec=b.stops[w-1].depSec-90;sec<=when;sec+=10) motion.planStationTracks([a,b],sec,()=>0,true,undefined,()=>200,obs);
    for (let sec=b.stops[w-1].depSec-90;sec<=when;sec+=10)
      motion.planStationTracks([a,b],sec,tr=>tr===a ? Math.max(0,sec-leave) : 0,true,undefined,()=>200,obs);
    const pa=motion.sample(a,leave), pb=motion.sample(b,when), busy=new Set(body(pa));
    assert.ok(pa.dwell && pb.dwell);
    assert.deepEqual(body(pb).filter(e=>busy.has(e)),[]);
    assert.equal(schedules(),before);
  });
}

// 時鐘已把前車帶離車站，官方卻仍報在站、誤點逐次上調：後車過了道岔，前車才被拉回站內。
// back＝官方誤點追上來以前，時鐘已開走的秒數；gap＝後車比前車離站晚到的秒數。
function heldBack(a,b,st,gap,back) {
  const motion=createPhysicalMotion(pack,{entries:{}},dispatch);
  const i=a.stops.findIndex(s=>s.name===st), w=b.stops.findIndex(s=>s.name===st);
  const leave=a.stops[i].depSec, move=leave+gap-b.stops[w].arrSec;
  for (const s of b.stops) { s.arrSec+=move; s.depSec+=move; }
  const when=b.stops[w].arrSec, cut=b.stops.find(s=>s.name==='平鎮'), schedules=()=>JSON.stringify([a,b].map(tr=>motion.record(tr).schedule));
  const before=schedules(), parked=cut && motion.sample(b,cut.arrSec+5);
  const obs=new Map([[a.train,{day:'today',status:2,stopIndex:i,increments:3}],[b.train,{day:'today',status:2,stopIndex:w-1}]]);
  let jump=0;
  for (let sec=b.stops[w-1].depSec-300;sec<=when;sec+=10) {
    const old=motion.sample(b,sec);
    motion.planStationTracks([a,b],sec,tr=>tr===a && sec>=leave+back ? sec-leave : 0,true,undefined,()=>200,obs);
    const now=motion.sample(b,sec);
    // 第一輪是開頁選股，畫面上還沒有車；從第二輪起，畫面上的車換股不得瞬間移動。
    if (old && now && sec>b.stops[w-1].depSec-300) jump=Math.max(jump,Math.hypot((now.lat-old.lat)*110574,(now.lon-old.lon)*100900));
  }
  const busy=new Set(body(motion.sample(a,leave))), arrived=motion.sample(b,when);
  assert.ok(arrived.dwell);
  assert.deepEqual(body(arrived).filter(e=>busy.has(e)),[]);
  assert.equal(schedules(),before);
  assert.ok(jump<1,`換股瞬間移動 ${jump} m`);
  if (cut) {
    const now=motion.sample(b,cut.arrSec+5);
    assert.ok(parked.dwell && now.dwell);
    assert.ok(Math.hypot((now.lat-parked.lat)*110574,(now.lon-parked.lon)*100900)<.01,'停平鎮的位置不得移動');
  }
}
for (const [lead,follow,st] of [['3157','2113','斗南'],['401','5249','池上'],['1124','1128','桃園'],['1121','105','七堵']])
  test(`${st}：官方仍報 ${lead} 在站、時鐘已開走，${follow} 不進同一股`,()=>heldBack(load(lead),load(follow),st,200,170));

// 後車誤點突然下修，時鐘從前一站開出之前直接跳到這一站的停站時間（或已過道岔的進站段），進站前的決定時刻整段被跳過：
// 前車還停在同一股時，跳到的那一輪就要補選，時刻不變。
for (const [where,land] of [['站內',10],['已過道岔的進站段',-15]])
for (const [lead,follow,st] of [['3157','2113','斗南'],['401','5249','池上'],['2502','2504','白沙屯'],['4103','4107','龜山']])
  test(`${st}：${follow} 被實報直接拉進${where}時，不停在 ${lead} 占著的那一股`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), a=load(lead), b=load(follow);
    const i=a.stops.findIndex(s=>s.name===st), w=b.stops.findIndex(s=>s.name===st), leave=a.stops[i].depSec;
    const move=leave+100-b.stops[w].arrSec;
    for (const s of b.stops) { s.arrSec+=move; s.depSec+=move; }
    const when=b.stops[w].arrSec, late=when-b.stops[w-1].depSec+400, schedules=()=>JSON.stringify([a,b].map(tr=>motion.record(tr).schedule));
    assert.ok(b.stops[w].depSec>=when+10);
    const before=schedules(), obs=new Map([[lead,{day:'today',status:2,stopIndex:i,increments:3}],[follow,{day:'today',status:2,stopIndex:w-1}]]);
    const plan=(sec,delay)=>motion.planStationTracks([a,b],sec,tr=>tr===a ? Math.max(0,sec-leave) : delay,true,undefined,()=>200,obs);
    for (let sec=when-300;sec<when+land;sec+=10) plan(sec,late);
    plan(when+land,0);
    const pa=motion.sample(a,leave), pb=motion.sample(b,when+10), busy=new Set(body(pa));
    assert.ok(pa.dwell && pb.dwell);
    assert.deepEqual(body(pb).filter(e=>busy.has(e)),[]);
    assert.equal(schedules(),before);
  });

// 兩班都停平鎮：進中壢的路段中途有停車點，換股時要一起換算；官方站序比派車表多一站，也要先換算才比得到同一站。
for (const [a,b] of [[false,true],[true,true]])
  test(`中壢：${a ? '兩班都停平鎮' : '後車停平鎮'}時，1128 照樣避開還在站內的 1124`,()=>heldBack(load('1124',a),load('1128',b),'中壢',200,170));

// 行進中改過一次股之後，情況又變：原本要進站的那班沒來，新選的那一股上卻有車被扣住。還沒到分歧點就要能再改回來。
for (const [first,follow,held,st] of [['2233','2163','2005','三義'],['2113','3157','2133','斗六'],['411','401','1','花蓮']])
  test(`${st}：${follow} 行進中改股後，新的那一股被 ${held} 占住，還能再改`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), a=load(first), b=load(follow), c=load(held);
    const at=tr=>tr.stops.findIndex(s=>s.name===st), i=at(a), w=at(b), j=at(c);
    const shift=(tr,d)=>{ for (const s of tr.stops) { s.arrSec+=d; s.depSec+=d; } };
    const leave=b.stops[w-1].depSec, when=b.stops[w].arrSec, hold=leave-60, turn=leave+Math.max(20,(when-leave)*.25);
    shift(a,when+30-a.stops[i].depSec);
    shift(c,hold-c.stops[j].depSec);
    const obs=new Map([[first,{day:'today',status:2,stopIndex:i-1}],[follow,{day:'today',status:2,stopIndex:w-1}],[held,{day:'today',status:2,stopIndex:j,increments:3}]]);
    const picks=[], none=1e5;
    for (let sec=leave-70;sec<=when;sec+=5) {
      motion.planStationTracks([a,b,c],sec,tr=>tr===a ? (sec>leave+12 && sec<turn ? 0 : -none) : tr===c ? Math.max(0,sec-hold) : 0,true,undefined,()=>200,obs);
      const id=motion.record(b).plan.pathIds[w-1];
      if (picks.at(-1)!==id) picks.push(id);
    }
    assert.equal(picks.length,3,picks.join('>'));
    assert.equal(picks[0],picks[2]);
    const busy=new Set(body(motion.sample(c,hold)));
    assert.deepEqual(body(motion.sample(b,when)).filter(e=>busy.has(e)),[]);
  });

// 單線會車：停站車到點還要等對向車進站才開得出去。對向晚五分鐘到，早就超過一般預留的兩分鐘，選股要把多停的時間算進占用。
for (const [stay,come,st] of [['411','5898','金崙'],['162','411','太麻里']])
  test(`${st}：${stay} 要等對向的 ${come} 進站才能開，兩班不排在同一股`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), a=load(stay), b=load(come);
    const i=a.stops.findIndex(s=>s.name===st), w=b.stops.findIndex(s=>s.name===st), leave=a.stops[i].depSec, when=leave+300;
    assert.equal(b.stops[w-1].name,a.stops[i+1].name);
    const move=when-b.stops[w].arrSec; for (const s of b.stops) { s.arrSec+=move; s.depSec+=move; }
    const to=(tr,k)=>motion.geometry.unfold(motion.record(tr).plan.pathIds[k-1]).to, before=JSON.stringify([a,b].map(tr=>motion.record(tr).schedule));
    assert.equal(to(a,i),to(b,w),'派車表上兩班同一股');
    const obs=new Map([[stay,{day:'today',status:2,stopIndex:i-1}],[come,{day:'today',status:2,stopIndex:w-1}]]);
    for (let sec=Math.min(a.stops[i-1].depSec,b.stops[w-1].depSec)-90;sec<=when;sec+=10) motion.planStationTracks([a,b],sec,()=>0,true,undefined,()=>200,obs);
    assert.notEqual(to(a,i),to(b,w));
    assert.equal(JSON.stringify([a,b].map(tr=>motion.record(tr).schedule)),before);
  });

// 始發車發車前三分鐘才出現在月台上。先到站、停到那之後才走的車，選股時就要知道自己那一股等一下有車要登場。
for (const [stay,origin,st,after] of [['3137','6659','岡山',260],['4128','4106','頭城',260]])
  test(`${st}：${origin} 還沒登場，先到站的 ${stay} 就不停進它要發車的那一股`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), a=load(stay), b=load(origin), i=a.stops.findIndex(s=>s.name===st);
    const leave=a.stops[i].arrSec+after, move=leave-b.stops[0].depSec;
    for (const s of b.stops) { s.arrSec+=move; s.depSec+=move; }
    assert.ok(b.stops[0].name===st && a.stops[i].arrSec<leave-180 && a.stops[i].depSec>leave);
    const own=new Set(body(motion.sample(b,leave)));
    assert.ok(body(motion.sample(a,leave)).some(e=>own.has(e)),'派車表上兩班同一股');
    const obs=new Map([[stay,{day:'today',status:2,stopIndex:i-1}]]);
    for (let sec=a.stops[i-1].depSec-90;sec<=leave;sec+=10) motion.planStationTracks([a,b],sec,()=>0,true,undefined,()=>200,obs);
    const busy=new Set(body(motion.sample(b,leave)));
    assert.deepEqual(body(motion.sample(a,leave)).filter(e=>busy.has(e)),[]);
  });

// 官方實報把通過車一下子帶過某一站：進站前該選股的時刻被跳過了，停在那裡的車還佔著同一股。
// 同一輪就要補選，不然畫面排位只能把停著的車往回推一整段。
for (const [stay,pass,st] of [['411','422','太麻里'],['4513','472','三民'],['4513','5268','富源']])
  test(`${st}：${pass} 被實報一下子帶過站，同一輪就改走別股，不跟停著的 ${stay} 同股`,()=>{
    const motion=createPhysicalMotion(pack,{entries:{}},dispatch), a=load(stay), b=load(pass);
    const i=a.stops.findIndex(s=>s.name===st), w=b.stops.findIndex(s=>s.name===st), now=Math.round((a.stops[i].arrSec+a.stops[i].depSec)/2);
    const move=now+60-b.stops[w].arrSec; for (const s of b.stops) { s.arrSec+=move; s.depSec+=move; }
    const plan=(sec,shift,at)=>motion.planStationTracks([a,b],sec,tr=>tr===b ? shift : 0,true,undefined,()=>200,
      new Map([[stay,{day:'today',status:2,stopIndex:i}],[pass,{day:'today',status:2,stopIndex:at}]]));
    const shared=()=>{ const p=motion.sample(a,now), d=p.route.path.d, on=new Set(p.route.edges.filter((e,q)=>d[q]<p.chainageM+100 && d[q+1]>p.chainageM-100).map(e=>e.edgeId));
      return [w-1,w].some(k=>motion.geometry.unfold(motion.record(b).plan.pathIds[k]).edges.some(e=>on.has(e.edgeId))); };
    const late=b.stops[w].arrSec-b.stops[w-1].depSec+300;
    for (let sec=now-20;sec<=now;sec+=10) plan(sec,late,w-1);
    assert.ok(shared(),'還在前一站時是預設的同一股');
    plan(now+10,-90,w);
    assert.ok(!shared());
  });

// 還沒輪到選股的車，進路只是預設的。畫面排位拿別班的進路擋車以前先問一句：它還避得開這些軌道嗎。
test('還沒選股、有別股可走的車不算會來佔；選定了、或那一站只有一股可走才算',()=>{
  const motion=createPhysicalMotion(pack,{entries:{}},dispatch), plan=motion.planStationTracks, len=()=>200;
  const a=load('2535'), b=load('129'), k=b.stops.findIndex(s=>s.name==='北湖'), go=sec=>plan([a,b],sec,()=>0,true,undefined,len,new Map());
  // 2535 從北湖始發、停著的那一股；129 十分鐘裡會通過北湖
  const spot=()=>{ const p=motion.sample(a,a.stops[0].depSec-1), d=p.route.path.d; return new Set(p.route.edges.filter((e,q)=>d[q]<p.chainageM+100 && d[q+1]>p.chainageM-100).map(e=>e.edgeId)); };
  const hits=()=>{ const on=spot(); return [k-1,k].some(q=>motion.geometry.unfold(motion.record(b).plan.pathIds[q]).edges.some(e=>on.has(e.edgeId))); };
  const open=sec=>plan.open(b,sec,k,k-1,k,spot(),len);
  const from=a.stops[0].arrSec-240;
  go(from); assert.ok(hits(),'預設進路壓過始發股'); assert.ok(open(from),'還沒選股，避得開');
  for (let sec=from+10;sec<b.stops[k].arrSec;sec+=10) go(sec);
  assert.ok(!hits(),'選好之後走別股'); assert.ok(!open(b.stops[k].arrSec-10),'已經選定，不再當成避得開');
  // 崁頂只有一股
  const c=load('3301'), j=c.stops.findIndex(s=>s.name==='崁頂'), p=motion.sample(c,c.stops[j].arrSec), d=p.route.path.d;
  const only=new Set(p.route.edges.filter((e,q)=>d[q]<p.chainageM+10 && d[q+1]>p.chainageM-10).map(e=>e.edgeId));
  assert.ok(only.size && !plan.open(c,c.stops[j-1].arrSec,j,j-1,j,only,len),'只有一股可走');
});
