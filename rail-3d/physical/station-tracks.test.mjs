import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPhysicalMotion} from './motion.js';
import {createStationTrackPlanner} from './station-tracks.js';
import {commonRuns} from './track-clearance.js';

const read = file => JSON.parse(readFileSync(new URL(file,import.meta.url)));
const pack = read('network.json'), dispatch = read('dispatch.json');
const motion = createPhysicalMotion(pack,{entries:{}},dispatch);
const load = train => {
  const plan=Object.entries(dispatch.plans).find(([key])=>key.startsWith('tra_sched:'+train+':'))[1];
  const stops=JSON.parse(plan.stopSignature).map(([name,arrSec,depSec])=>({
    name:name.slice('tra_sched:'.length),arrSec,depSec,stop:arrSec!==depSec
  }));
  return {train,stops,sys:'tra_sched',carName:'區間車'};
};

// 佳冬的下一站是東海，但對向共用的區段一路延伸到枋寮。
// 比較通過佳冬前後兩秒。兩邊看到的共用區間端點不能隨載入的段數改變。
{
  const a=load('165'), b=load('386');
  const dt=a.stops.find(s=>s.name==='佳冬').arrSec;
  const q=motion.sample(b,b.stops.find(s=>s.name==='枋寮').arrSec+1);
  for (const sec of [dt-1,dt+1]) {
    const p=motion.sample(a,sec);
    for (const [x,y] of [[p,q],[q,p]]) {
      // 兩班也共用枋寮南側路線。指定北側的佳冬至枋寮段。
      const run=commonRuns(x.route,y.route).find(r=>!r.same && r.endA-r.a>6700);
      assert.ok(run,'枋寮到佳冬的對向車須在進入前看見完整單線');
      assert.ok(Math.abs((run.endA-run.a)-(run.endB-run.b))<.01);
    }
  }
  for (const stop of [{stop:true},{_plannedDwell:true}]) {
    const local=load('165');
    Object.assign(local.stops.find(s=>s.name==='佳冬'),stop);
    const p=motion.sample(local,dt-1);
    assert.equal(p.route.offsets.length,4,'停站或待避前只用原有三段進路');
  }
}

// 台北兩個方向，真實進出股道與班表，分別令前車晚 12 與 3 分鐘，使兩班同時在站。
for (const [lead,follow,delay] of [['1120','1122',720],['1131','4111',180]]) {
  const a=load(lead), b=load(follow), trains=[a,b];
  const r=motion.record(b), w=b.stops.findIndex(s=>s.name==='台北'), t=b.stops[w-1].arrSec-60;
  const shift=tr=>tr===a?delay:0;
  const before=r.plan, schedule=JSON.stringify(r.schedule);
  const initial=motion.sample(b,t);
  assert.equal(motion.planStationTracks(trains,t,()=>0,false),0);
  // 進路聯鎖：兩班到同站時，誰換股取決於誰先到分歧點，在車頭到分歧點前才決定。
  // 只要求逐幀推進到到站時，兩車不壓同一段軌道，時刻與車下位置不變。
  assert.ok(motion.planStationTracks(trains,t,shift,true)>=1);
  assert.equal(JSON.stringify(r.schedule),schedule);
  const updated=motion.sample(b,t);
  assert.deepEqual([updated.lat,updated.lon],[initial.lat,initial.lon]);
  const when=b.stops[w].arrSec;
  for (let sec=t+10;sec<=when;sec+=10) motion.planStationTracks(trains,sec,shift,true);
  assert.equal(JSON.stringify(r.schedule),schedule);
  const planned=r.plan;
  assert.notEqual(planned,before);
  for (const x of [motion.record(a),r]) x.plan.pathIds.forEach((id,j,ids)=>j && assert.ok(motion.geometry.joinable(ids[j-1],id)));
  const pa=motion.sample(a,when,{officialDelaySec:delay}), pb=motion.sample(b,when);
  assert.ok(pa.dwell && pb.dwell);
  const body=p=>p.route.edges.filter((e,i)=>p.route.path.d[i]<p.chainageM+100 &&
    p.route.path.d[i+1]>p.chainageM-100).map(e=>e.resource);
  const occupied=new Set(body(pa));
  assert.ok(body(pb).every(e=>!occupied.has(e)));
  // syncFictionalTrains 切換虛構車可見性時會重建陣列。停在台北的實車不得因此跳回原股。
  const show=trains.concat({sys:'tra_sched',train:'8888',loop:true});
  motion.planStationTracks(show,when+1,shift,true);
  const first=motion.sample(b,when+1);
  assert.ok(first.dwell);
  assert.deepEqual([first.lat,first.lon],[pb.lat,pb.lon]);
  motion.planStationTracks(show.filter(tr=>!tr.loop),when+2,shift,true);
  assert.equal(r.plan,planned);
  // 回拉重播時重算。進站段已跑起來才收到誤點時，不得改變車下的路徑。
  motion.planStationTracks(trains,t-1,()=>0,false);
  assert.equal(r.plan,before);
  motion.planStationTracks(trains,t+80,shift,true);
  assert.equal(r.plan,before);
  // 真正移除班車要復原，重新加入同物件後仍能依新名冊規劃。
  assert.ok(motion.planStationTracks(trains,t,shift,true)>=1);
  motion.planStationTracks([a],t+1,shift,true);
  assert.equal(r.plan,before);
  // 重新加入後依新名冊重選：另一班已在別站換股時，原進路可能已不衝突，不要求一定換；只要求推進到到站時兩車不壓同一段。
  for (let sec=t+2;sec<=when;sec+=10) motion.planStationTracks(trains,sec,shift,true);
  const qa=motion.sample(a,when,{officialDelaySec:delay}), qb=motion.sample(b,when), busy=new Set(body(qa));
  assert.ok(body(qb).every(e=>!busy.has(e)));
}

// 已駛離前站才收到消息。道岔還在車頭前方時可調整後面的路徑，不能改變當下位置或到站時間。
for (const [lead,follow,delay] of [['1120','1122',720],['1131','4111',180]]) {
  for (const late of [false,true]) {
    const a=load(lead), b=load(follow), trains=[a,b], day=b._rday='today';
    const r=motion.record(b), w=b.stops.findIndex(s=>s.name==='台北'), initial=r.plan;
    const obs=new Map([[follow,{day,status:2,stopIndex:w-1}]]);
    const when=b.stops[w].arrSec, now=late?when-5:b.stops[w-1].depSec+15;
    assert.ok(motion.sample(b,now).f>0);
    // 第一次呼叫是帶實報的開頁重建，可依實報重新擺位；之後逐幀推進到到站前一秒，
    // 每次改路徑的當下位置都不能動。車頭已到台北時，進台北的路徑不准再動；
    // 道岔還在前方時，換到的路徑在車頭位置之前必須與原路逐邊相同。
    const shift=tr=>tr===a?delay:0;
    motion.planStationTracks(trains,now,shift,true,undefined,undefined,obs);
    const opened=r.plan;
    for (let sec=now+10;sec<when;sec+=10) {
      const prior=r.plan, p=motion.sample(b,sec);
      motion.planStationTracks(trains,sec,shift,true,undefined,undefined,obs);
      const q=motion.sample(b,sec);
      assert.ok(Math.hypot(p.lat-q.lat,p.lon-q.lon)<1e-6);
      if (r.plan!==prior && r.plan.pathIds[w-1]!==prior.pathIds[w-1]) {
        const [u,v]=[prior,r.plan].map(x=>motion.geometry.unfold(x.pathIds[w-1]));
        const split=u.edges.findIndex((e,j)=>e.edgeId!==v.edges[j]?.edgeId);
        assert.ok(p.segmentIndex<w-1 || u.path.d[split]>p.chainageM-p.route.offsets[w-1-r.routeFrom]);
      }
    }
    if (late) assert.equal(r.plan.pathIds[w-1],opened.pathIds[w-1]);
    else {
      const pa=motion.sample(a,when,{officialDelaySec:delay}), pb=motion.sample(b,when);
      const body=p=>p.route.edges.filter((e,i)=>p.route.path.d[i]<p.chainageM+100 &&
        p.route.path.d[i+1]>p.chainageM-100).map(e=>e.resource);
      if (pa.dwell) { const occupied=new Set(body(pa)); assert.ok(body(pb).every(e=>!occupied.has(e))); }
    }
    assert.equal(motion.sample(b,when-1).dwell,false);
    assert.equal(motion.sample(b,when).dwell,true);
    motion.planStationTracks(trains,now-1,()=>0,false);
    assert.equal(r.plan,initial);
    assert.ok(!r.approach);
  }
}

// 長停車占用超過一般預測範圍。後車尚未出現也得算，第三車使用的道岔須驗證清尾。
// 甲站的進路已經鎖定，改乙站時不能動到甲站車身所在的第一條邊。
function longDwell({third,locked=true,later=2600,live=true}={}) {
  const route=(x,y,z)=>({
    nodeIds:[0,1,2,3],edges:[x,y,z].map(edgeId=>({edgeId,resource:edgeId})),
    path:{length:1000,d:[0,400,600,1000]}
  });
  const geometry={unfold:id=>[
    route(1,2,3),route(4,5,6),route(locked?1:10,7,8),route(9,5,6),
    route(11,7,12),route(13,14,15)
  ][id]};
  const sidings={
    body:(inId,outId)=>[inId===4?12:3],
    reroute:({allowPath,ids})=>ids[0]===0 && allowPath(0,2) && allowPath(1,3)?{ids:[2,3]}:null
  };
  const train=(train,t,dep,ids)=>{
    const stops=['甲','乙','丙'].map((name,i)=>({name,arrSec:[t,t+200,dep+200][i],depSec:[t,dep,dep+200][i]}));
    return {sys:'tra_sched',train,stops,r:{schedule:stops,stops,reversals:[],maxHold:0,plan:{pathIds:ids},sidings:[{stopIndex:0}]}};
  };
  const main=train('1',1000,4500,[0,1]), trains=[main,train('2',later,later+400,[0,1])];
  if (third) trains.push(train('3',third,third+300,[4,5]));
  const schedule=JSON.stringify(main.stops);
  const plan=createStationTrackPlanner({record:t=>t.r,geometry,sidings,lengthOf:()=>100,
    sample:(tr,t)=>({segmentIndex:0,f:(t-tr.stops[0].depSec)/200})});
  plan(trains,970,()=>0,live);
  assert.equal(JSON.stringify(main.stops),schedule);
  return main.r.plan.pathIds;
}
assert.deepEqual(longDwell(),[2,3]);
assert.deepEqual(longDwell({third:1100}),[2,3]);
assert.deepEqual(longDwell({third:1000}),[0,1]);
assert.deepEqual(longDwell({later:4800}),[0,1]);
assert.deepEqual(longDwell({locked:false}),[0,1]);
assert.deepEqual(longDwell({live:false}),[0,1]);

// 12/18 枋山。6672 為了後方 422 選側線，50 秒後對向 441 也要避開 422。
// 441 與 6672 的到站預估相隔 216 秒，兩車卻正要使用同一段單線。
{
  const {createOvertakeSidings}=await import('./overtake-sidings.js');
  const geometry=motion.geometry, sidings=createOvertakeSidings(pack,dispatch,geometry);
  const make=(train,pathIds,prev,arr,dep,next)=>{
    const names=train==='441'?['內獅','枋山','枋野']:['枋野','枋山','內獅'];
    const stops=names.map((name,i)=>({name,arrSec:[prev,arr,next][i],depSec:[prev,dep,next][i],stop:i===1&&dep>arr}));
    return {train,sys:'tra_sched',stops,r:{schedule:stops,stops,reversals:[],maxHold:0,plan:{pathIds}}};
  };
  for (const occupied of [true,false]) {
    const local=make('6672',[19471,6602],57643,58200,60000,60244);
    const express=make('422',[19471,6602],57701,58021,58021,58194);
    const opposite=make('441',[6161,19459],57581,57875,57875,58408);
    const trains=occupied?[local,express,opposite]:[express,opposite];
    const before=JSON.stringify(trains.map(t=>t.r.schedule));
    const plan=createStationTrackPlanner({record:t=>t.r,geometry,sidings,
      lengthOf:t=>t===local?160:245.7,sample:()=>null});
    const shift=(tr,d)=>tr===local?60:tr===express?300:d;
    plan(trains,57620,t=>shift(t,180),true);
    if (occupied) assert.deepEqual(local.r.plan.pathIds,[19472,6603]);
    plan(trains,57670,t=>shift(t,169),true);
    assert.deepEqual(opposite.r.plan.pathIds,occupied?[6161,19459]:[20618,20619]);
    assert.deepEqual(express.r.plan.pathIds,[19471,6602]);
    assert.equal(JSON.stringify(trains.map(t=>t.r.schedule)),before);
    assert.ok(trains.every(t=>!plan.waiting.has(t)));
  }
}

// 八堵始發的柴油車在暖暖、四腳亭沿另一正線通過，瑞芳前回到原線。
// 借用路段內有反向車或無法確認車型時，應維持原路。
for (const [diesel,against] of [[true,false],[false,false],[true,true]]) {
  const a=load('4744'),b=load('554'),trains=[a,b];
  const t=a.stops[0].arrSec-60, r=motion.record(a);
  const shift=new Map([[b,a.stops[0].arrSec-b.stops.find(s=>s.name==='八堵').arrSec]]);
  if (against) {
    const c=load('281');
    trains.push(c);
    shift.set(c,t-c.stops.find(s=>s.name==='八堵').arrSec);
  }
  const s=JSON.stringify(r.schedule);
  motion.planStationTracks(trains,t,tr=>shift.get(tr)||0,true,undefined,tr=>tr===a?60:274.8,
    undefined,()=>false,tr=>tr===a&&diesel);
  assert.deepEqual(r.plan.pathIds.slice(0,4),diesel&&!against?[1668,1674,1678,1693]:[1669,1670,1677,1693]);
  assert.equal(JSON.stringify(r.schedule),s);
}

// 瑞芳已有待避股的實際狀態。回程車從瑞芳出發時，支線車已清空四腳亭東端，
// 不必因為支線車要在瑞芳停到更晚而拒絕整條進路。
{
  const a=load('4744'),b=load('554'),c=load('4037'),trains=[a,b,c];
  const r=motion.record(a);
  r.plan={...r.plan,pathIds:[1669,1670,21931,21932,...r.plan.pathIds.slice(4)]};
  r.sidings=[{stopIndex:3}];
  const t=a.stops[0].arrSec-90, base=JSON.stringify(r.schedule);
  motion.planStationTracks(trains,t,tr=>tr===b?480:0,true,undefined,tr=>tr===a?60:274.8,
    undefined,()=>false,tr=>tr===a);
  assert.deepEqual(r.plan.pathIds.slice(0,4),[1668,1674,21963,21932]);
  assert.equal(JSON.stringify(r.schedule),base);
  assert.ok(motion.geometry.joinable(1674,21963) && motion.geometry.joinable(21963,21932));
  assert.deepEqual(motion.geometry.unfold(21963).nodeIds.slice(-9),motion.geometry.unfold(21931).nodeIds.slice(-9));
}

// 同日已回報下游站時，前站不再預測待避。含兩方向及臨時加站。
for(const names of [['東里','東竹','富里','池上'],['池上','富里','東竹','東里']]){
 const day='2026-12-15';
 const a={train:'A',sys:'tra_sched',_rday:day},b={train:'B',sys:'tra_sched',_rday:day};
 const roster=[a,b];
 for(const tr of roster){
  const steps=tr===a?[[300,301],[910,1000],[1390,1450],[1660,1700]]:[[600,601],[1030,1030],[1210,1210],[1400,1400]];
  const schedule=steps.map(([arrSec,depSec],i)=>({name:names[i],arrSec,depSec,stop:tr===a}));
  tr.stops=[schedule[0],{name:'額外停點',arrSec:620,depSec:621},...schedule.slice(1)];
  tr.r={stops:schedule,schedule,stopIndexes:[0,2,3,4],plan:{pathIds:tr===a?[1,2,3]:[4,5,6]},reversals:[],sidings:steps.map((_,stopIndex)=>({stopIndex}))};
 }
 const planner=createStationTrackPlanner({
  record:tr=>tr.r,lengthOf:()=>160,
  geometry:{unfold:id=>({edges:[{resource:'R'+id}],nodeIds:['p','q']})},
  sidings:{body:()=>['A']}
 });
 const report=(stopIndex,status=2,dayOf=day)=>({day:dayOf,stopIndex,status,delay:0});
 const check=(t,row,expect,title,live=true)=>{
  // 固定在待避決策點，只替換觀測與來源時間，避免先行駛離造成假通過。
  planner(roster,t,()=>t-1000,live,undefined,undefined,new Map(row?[['A',row]]:[]),()=>false);
  const actual=planner.waiting.has(a);
  assert.equal(actual,expect,title);
 };
 check(1000,report(2),true,'同站對照，實體站序誤用會使本例失敗');
 check(1001,report(3,1),false,'後站在站狀態應立即解除');
 check(1002,report(2),false,'逆序重送不得重新等待');
 check(1040,null,false,'缺列暫留');
 check(1190,report(0),false,'逆序較前站');
 check(1300,report(1),false,'逆序不更新時限');
 check(1301,report(1),true,'超過五分鐘可回復推估');
 check(1310,report(3,2,'2026-12-14'),true,'跨營運日排除');
 check(1320,report(3,0),true,'進站中的狀態不算已到');
 check(1330,report(99,2),true,'越界索引排除');
 check(1340,report(3,2),false,'後站已離站');
 check(1341,report(2,2),false,'較前站離站重送');
 check(1700,report(1),true,'跳時重算');
 check(1710,report(4,1),false,'更後站明確在站');
 check(1720,null,false,'停用即時',false);
 check(1730,null,true,'重新啟用不沿用上次狀態');
 check(1740,report(4,2),false,'同日後站離站');
 a._rday='2026-12-16';
 check(1750,report(1,2,'2026-12-16'),true,'跨班表日不沿用');
 a._rday=day;
}

// 永康兩端渡線可在其他列車清尾後使用。北上車同時占用或無法反算清尾時刻時，保留原進路。
function yongkangWindow(offset,known=true,live=true) {
  const route=(x,y,z)=>({nodeIds:[0,1,2,3],edges:[x,y,z].map(edgeId=>({edgeId,resource:edgeId})),
    path:{length:1000,d:[0,400,600,1000]}});
  const paths={5033:route(1,2,3),5058:route(4,5,6),21926:route(1,7,8),21927:route(9,5,6),
    100:route(11,7,12),101:route(13,14,15)};
  const geometry={unfold:id=>paths[id]};
  const sidings={
    body:id=>id===100?[12]:[3],
    reroute:({ids,allowPath})=>ids[0]===5033 && allowPath(0,21926) && allowPath(1,21927)?{ids:[21926,21927]}:null
  };
  function train(no,start,stop,opposite=false) {
    const names=['新市','永康','大橋'];
    if (opposite) names.reverse();
    const stops=names.map((name,i)=>({name,stop,arrSec:start+i*200,depSec:start+i*200+(i===1 && stop?60:0)}));
    return {sys:'tra_sched',train:no,stops,r:{schedule:stops,stops,reversals:[],maxHold:0,
      plan:{pathIds:opposite?[100,101]:[5033,5058]}}};
  }
  const local=train('3181',1000,true), fast=train('6005',1020,false), north=train('122',1000+offset,false,true);
  const planner=createStationTrackPlanner({record:t=>t.r,geometry,sidings,lengthOf:()=>100,
    sample:(tr,t)=>tr===north && !known?null:{segmentIndex:0,f:(t-tr.stops[0].depSec)/200}});
  planner([local,fast,north],970,()=>0,live);
  return local.r.plan.pathIds;
}
assert.deepEqual(yongkangWindow(85),[21926,21927]);
assert.deepEqual(yongkangWindow(65),[5033,5058]);
assert.deepEqual(yongkangWindow(85,false),[5033,5058]);
assert.deepEqual(yongkangWindow(85,true,false),[5033,5058]);

// 金崙四班同時使用站場，長停車須在前站發車前選股。初次開頁直接
// 跳在停站期間，應與連續行駛相同。少一班、未同時占用或太長都不借用。
{
  const {createOvertakeSidings}=await import('./overtake-sidings.js');
  const {withVerifiedSidings}=await import('./verified-sidings.js');
  const {withDirectionalTracks}=await import('./directional-tracks.js');
  const geometry=motion.geometry, sidings=createOvertakeSidings(withVerifiedSidings(withDirectionalTracks(pack)),dispatch,geometry);
  function route({times,missing=false,late=0,length=177}){
    function make(train,pathIds,start,arr,dep,end,reverse=false){
      const names=['太麻里','金崙','瀧溪'];
      if (reverse) names.reverse();
      const stops=names.map((name,i)=>({name,stop:i!==1||dep>arr,
        arrSec:[train==='長停'?30060:start,arr,end][i],depSec:[start,dep,end][i]}));
      return {sys:'tra_sched',train,stops,r:{schedule:stops,stops,reversals:[],maxHold:0,routeFrom:0,plan:{pathIds}}};
    }
    const tr=make('長停',[6296,6587],32070,32760,36300,36880);
    const trains=[tr,make('短停',[6296,6587],32280,32820,33000,33500),
      make('通過',[6184,6190],32670,32998+late,32998+late,33400,true)];
    if (!missing) trains.push(make('對向',[21032,21033],32300,32760,33120,33660,true));
    const before=JSON.stringify(trains.map(t=>t.stops));
    const planner=createStationTrackPlanner({record:t=>t.r,geometry,sidings,
      lengthOf:t=>t===tr?length:160,sample:(t,sec)=>{
        const k=sec<t.stops[1].depSec?0:1;
        const start=t.stops[k].depSec, end=t.stops[k+1].arrSec;
        return {segmentIndex:k,chainageM:0,f:Math.min(1,Math.max(0,(sec-start)/(end-start))),route:{offsets:[0,0]}};
      }});
    for (const sec of times) planner(trains,sec,()=>0,false);
    assert.equal(JSON.stringify(trains.map(t=>t.stops)),before);
    return tr.r.plan.pathIds;
  }
  assert.deepEqual(route({times:[31980]}),[21981,21982]);
  assert.deepEqual(route({times:[31980,32070,32998]}),[21981,21982]);
  assert.deepEqual(route({times:[32998]}),[21981,21982]);
  assert.deepEqual(route({times:[31980],missing:true}),[6296,6587]);
  assert.deepEqual(route({times:[32998],late:20}),[6296,6587]);
  assert.deepEqual(route({times:[31980],length:200}),[6296,6587]);
}

// 新豐始發遇到仍在通過月台的同向車。始發前才可借側線，途中車與班表保持原狀。
for (const [delay,lead,live,id] of [[450,10,false,1615],[476,0,false,1615],[476,10,true,1621],[476,10,false,1621]]) {
  const first=load('4046'), through=load('132');
  // 使用重算後的北湖通過時間，讓始發車沿用原派軌，保留所有停靠時刻。
  first.stops[2].arrSec=first.stops[2].depSec=63612;
  const r=motion.record(first), other=motion.record(through).plan, schedule=JSON.stringify(r.schedule);
  const start=r.schedule[0].arrSec;
  assert.equal(r.bindingBasis,'derived-pass-times');
  motion.planStationTracks([first,through],start-lead,tr=>tr===through?delay:0,live,undefined,
    tr=>tr===through?245.7:160,null,()=>false);
  assert.equal(r.plan.pathIds[0],id);
  assert.equal(motion.record(through).plan,other);
  assert.equal(JSON.stringify(r.schedule),schedule);
}
// 12/20 21:43:40，3277 已離新市 40 秒，143 同股追上。3272 由大橋北上，
// 已選另一月台，但與南下待避進路共用兩端道岔。保留實報，另測北上車尚有待回收的秒差。
function yongkangAfterDeparture(northHold,elapsed,expected) {
  const local=load('3277'), fast=load('143'), north=load('3272');
  const trains=[local,fast,north], now=78220+elapsed;
  const k=tr=>motion.record(tr).stops.findIndex(s=>s.name==='永康');
  const pair=tr=>motion.record(tr).plan.pathIds.slice(k(tr)-1,k(tr)+1);
  const nr=motion.record(north), ids=nr.plan.pathIds.slice();
  ids.splice(k(north)-1,2,20985,20986);
  nr.plan={...nr.plan,pathIds:ids};
  // 固定 143 當天的南科至大橋通過時刻，避免測試依賴每週更新的插值。
  [77065.633,77194.391,77346.624,77486.596].forEach((t,j)=>{
    Object.assign(motion.record(fast).schedule[k(fast)-2+j],{arrSec:t,depSec:t});
  });
  const reports=new Map(trains.map((tr,i)=>[tr.train,{
    status:2,sta:['4190','4200','4220'][i],delay:[9,7,0][i],
    stopIndex:tr.stops.findIndex(s=>s.name===['新市','永康','台南'][i])
  }]));
  const schedule=JSON.stringify(trains.map(tr=>motion.record(tr).schedule));
  const t=now-540, before=motion.sample(local,t);
  if (elapsed) {
    const original=motion.geometry.unfold(5033), alternate=motion.geometry.unfold(21926);
    const branch=original.edges.findIndex((e,i)=>e.edgeId!==alternate.edges[i].edgeId);
    const nose=before.chainageM-before.route.offsets[1]+80;
    const remaining=original.path.d[branch]-nose;
    assert.ok(elapsed===190.6 ? remaining>35 && remaining<36 : remaining>33 && remaining<35);
  }
  motion.planStationTracks(trains,now,tr=>[540,1017.36,northHold][trains.indexOf(tr)],true,undefined,
    tr=>tr===fast?245.7:160,reports);
  assert.deepEqual(pair(local),expected);
  assert.deepEqual(pair(fast),[5033,5058]);
  assert.deepEqual(pair(north),[20985,20986]);
  const after=motion.sample(local,t);
  assert.deepEqual([after.lat,after.lon],[before.lat,before.lon]);
  assert.equal(JSON.stringify(trains.map(tr=>motion.record(tr).schedule)),schedule);
}
yongkangAfterDeparture(0,0,[21926,21927]);
yongkangAfterDeparture(120,0,[5033,5058]);
yongkangAfterDeparture(0,190.6,[21926,21927]);
yongkangAfterDeparture(0,190.7,[5033,5058]);

// 12/19 路竹南下，115 車頭伸入 3187 候選股的出口。若等到岡山再讓，還要檢查北上 128 清尾。
for (const [length115,northShift] of [[274.8,0],[274.8,90],[160,0]]) {
  const local=load('3187'), fast=load('115'), next=load('131'), north=load('128');
  const trains=[local,fast,next,north];
  const index=(tr,name)=>tr.stops.findIndex(s=>s.name===name);
  const pair=(tr,name)=>{
    const w=index(tr,name);
    return motion.record(tr).plan.pathIds.slice(w-1,w+1);
  };
  // 固定當日大湖、路竹、岡山、橋頭的通過秒數，避免滾動班表的通過插值改變衝突時窗。
  for (const [tr,seconds] of [[fast,[49056,49181,49417,49539]],[next,[49399,49518,49748,49871]]]) {
    const r=motion.record(tr), start=index(tr,'大湖');
    seconds.forEach((sec,j)=>Object.assign(r.schedule[start+j],{arrSec:sec,depSec:sec}));
  }
  const schedule=JSON.stringify(trains.map(tr=>motion.record(tr).schedule));
  function step(now,shifts,names,stations,delays) {
    const reports=new Map(trains.map((tr,i)=>[tr.train,{
      status:2,stopIndex:index(tr,names[i]),sta:stations[i],delay:delays[i]
    }]));
    motion.planStationTracks(trains,now,tr=>shifts[trains.indexOf(tr)],true,undefined,
      tr=>[160,length115,245.7,245.7][trains.indexOf(tr)],reports);
  }
  step(48720,[1020,695,308,northShift],['中洲','台南','永康','美術館'],
    ['4270','4220','4200','4370'],[17,0,0,Math.round(northShift/60)]);
  assert.deepEqual(pair(local,'路竹'),length115===160?[20417,20419]:[5102,5116]);
  if (length115===160) continue;
  const pos=motion.sample(local,48990-1020);
  step(48990,[1020,325,60,northShift],['大湖','保安','台南','新左營'],
    ['4290','4250','4220','4340'],[17,0,1,Math.round(northShift/60)]);
  assert.deepEqual(pair(local,'岡山'),northShift?[5116,5129]:[21922,21923]);
  for (const tr of [fast,next]) assert.deepEqual(pair(tr,'岡山'),[5116,5129]);
  assert.deepEqual(pair(north,'岡山'),[5475,5492]);
  const moved=motion.sample(local,48990-1020);
  assert.deepEqual([moved.lat,moved.lon],[pos.lat,pos.lon]);
  assert.equal(JSON.stringify(trains.map(tr=>motion.record(tr).schedule)),schedule);
}

// 九曲堂原股有 3335 長停，通過車 129 已在後庄前排在 323 與 3029 之間。
// 只設定已選的實際進路與畫面秒差，四班到離時刻均沿用派車表。
for (const omit of ['','323','3029','3335','無車距防護','乘客定位','未匯入','車身相交','車頭已過前站']) {
  const lead=load('323'), middle=load('129'), trail=load('3029'), parked=load('3335');
  const rows=[lead,middle,trail,parked].filter(tr=>tr.train!==omit);
  const w=tr=>tr.stops.findIndex(st=>st.name==='九曲堂');
  const pair=tr=>motion.record(tr).plan.pathIds.slice(w(tr)-1,w(tr)+1);
  const prepare=(tr,ids)=>{
    const i=w(tr),r=motion.record(tr),pathIds=r.plan.pathIds.slice();
    pathIds.splice(i+1-ids.length,ids.length,...ids);
    for (let k=i+1-ids.length;k<=i+1;k++) assert.ok(motion.geometry.joinable(pathIds[k-1],pathIds[k]));
    r.plan={...r.plan,pathIds};
    r.sidings=[{stopIndex:i}];
  };
  prepare(lead,[5204,5209,5214,5222]);
  prepare(parked,[5213,5221]);
  const lengths=new Map([[lead,245.7],[middle,274.8],[trail,200],[parked,160]]);
  if (omit==='乘客定位') trail._crowdV=1;
  const frontDelay=omit==='車身相交'?597:omit==='車頭已過前站'?567:574;
  const offsets=new Map([[lead,frontDelay],[middle,301],[trail,omit==='未匯入'?82:0],[parked,900]]);
  const snapshot=()=>JSON.stringify(rows.map(t=>motion.record(t).schedule));
  const pos=tr=>motion.sample(tr,69570-offsets.get(tr));
  const coords=()=>rows.map(t=>{const p=pos(t);return [p.lat,p.lon]});
  const old=coords(),times=snapshot();
  assert.deepEqual(pair(middle),[5213,5221]);
  const reports=new Map([[parked.train,{status:2,stopIndex:w(parked)-2,sta:'4440',delay:15}]]);
  motion.planStationTracks(rows,69570,tr=>offsets.get(tr),true,undefined,tr=>lengths.get(tr),reports,
    omit==='無車距防護'?undefined:()=>false);
  assert.deepEqual(pair(middle),omit?[5213,5221]:[5214,5222],omit||'同向跟行');
  for (const other of [lead,trail]) assert.deepEqual(pair(other),[5214,5222]);
  assert.deepEqual(pair(parked),[5213,5221]);
  assert.equal(snapshot(),times);
  assert.deepEqual(coords(),old);
}

// 12/14 17:00 直接開頁，二水有始發 2042 和晚四分鐘剛停妥的 3208。
// 需要重建進站時可走的路徑，不能重算列車時間或假造過去的到離站回報。
{
  const origin=load('2042'), local=load('3208'), trains=[origin,local];
  const idx=local.stops.findIndex(s=>s.name==='二水');
  const physical=createPhysicalMotion(pack,{entries:{}},dispatch);
  const rec=tr=>physical.record(tr);
  const ids=()=>[rec(origin).plan.pathIds.slice(0,2),rec(local).plan.pathIds.slice(idx-1,idx+1)];
  const shifts=new Map([[origin,0],[local,240]]);
  const before=JSON.stringify(trains.map(tr=>rec(tr).schedule));
  const obs=new Map(trains.map(tr=>[tr.train,{day:tr._rday='today',status:2,stopIndex:tr===local?idx:0,delay:shifts.get(tr)/60}]));
  const plan=t=>physical.planStationTracks(trains,t,tr=>shifts.get(tr),true,undefined,()=>160,obs,()=>false);
  assert.deepEqual(ids(),[[3075,5275],[3050,3075]]);
  plan(61200);
  assert.deepEqual(ids(),[[3085,5275],[3050,3076]]);
  assert.ok(trains.every(tr=>physical.sample(tr,61200-shifts.get(tr)).dwell));
  const start=physical.sample(origin,61200), passing=physical.sample(local,60960);
  assert.notDeepEqual([start.lat,start.lon],[passing.lat,passing.lon]);
  plan(61201);
  assert.deepEqual(ids(),[[3085,5275],[3050,3076]]);
  assert.equal(JSON.stringify(trains.map(tr=>rec(tr).schedule)),before);
}

// 岡山預排的待避股遇上已在同一月台的列車，僅開頁時可撤回預選。
// 拖曳至兩班未同時到達的時間時，應恢復最初的派車。
{
  const a=load('105'), b=load('3010'), rows=[a,b];
  const core=createPhysicalMotion(pack,{entries:{}},dispatch);
  const r=core.record(a), w=r.stops.findIndex(s=>s.name==='岡山');
  const pathIds=r.plan.pathIds.slice();
  pathIds.splice(w-1,2,21922,21923);
  r.plan={...r.plan,pathIds};
  r.sidings=[{stopIndex:w,changed:[w]}];
  const ids=()=>r.plan.pathIds.slice(w-1,w+1);
  const schedule=JSON.stringify(rows.map(t=>core.record(t).schedule));
  const reports=new Map(rows.map(t=>[t.train,{status:2,day:t._rday='today',delay:t===a?12:0}]));
  const plan=sec=>core.planStationTracks(rows,sec,t=>t===a?720:0,true,undefined,()=>160,reports,()=>false);
  plan(43200);
  assert.deepEqual(ids(),[5116,5129]);
  const one=core.sample(a,42480), two=core.sample(b,43200);
  assert.ok(one.dwell && two.dwell);
  assert.notDeepEqual([one.lat,one.lon],[two.lat,two.lon]);
  plan(43510);
  assert.deepEqual(ids(),[21922,21923]);
  // 第三班的定位剛好在原股 5116/5129，不能把衝突轉嫁給第三班。
  const third=load('111');
  const middle=core.record(third).schedule[third.stops.findIndex(s=>s.name==='岡山')].arrSec;
  const delay=43200-middle;
  third._crowdV=delay;
  core.planStationTracks([...rows,third],43200,t=>t===a?720:t===third?delay:0,
    true,undefined,()=>160,reports,()=>false);
  assert.deepEqual(ids(),[21922,21923]);
  assert.equal(JSON.stringify(rows.map(t=>core.record(t).schedule)),schedule);
}

// 12/18 17:05 首開。2033 與 1231 的當筆 TDX 都報汐止，預估同月台停靠。
// 223 已走出汐科，141 尚未到五堵。前後兩車在原本中股，不可一併換線。
for (const variant of ['首開','缺站況','有前史','已起步','汐科先後互換','道岔來不及清尾']) {
  const {record,planStationTracks}=createPhysicalMotion(pack,{entries:{}},dispatch);
  const day='2026-12-18', trains=['2033','1231','141','223','1218','1227'].map(load);
  const [a,b,fast]=trains;
  const delay=[8,1,1,6,1,7], len=[160,160,274.8,245.7,160,160];
  const obs=new Map();
  for (const [i,tr] of trains.entries()) {
    tr._rday=day;
    obs.set(tr.train,{day,delay:delay[i],sta:['0960','0960','0930','0960','0960','0980'][i],
      status:2,stopIndex:[3,6,0,41,33,8][i]});
  }
  if (variant==='缺站況') obs.delete(b.train);
  // 以當日兩段曲線重現全車清尾時刻。改為等速時，兩端渡線淨空不足。
  const profile=(stop,xs,ys,m)=>{
    const L=ys.at(-1), h=xs.slice(1).map((x,i)=>x-xs[i]);
    Object.assign(stop,{rp:{obs:true,T:xs.at(-1),L,xs,ys,h,m},rpOff:0,rpDep:stop.depSec,rpSegKm:L/1000});
  };
  if (variant!=='道岔來不及清尾') {
    profile(a.stops[3],[0,18,54,90,126,162,180],
      [0,41.386,364.953,737.430,1059.742,1234.067,1254.133],[0,3.436,9.620,9.600,6.285,1.695,0]);
    profile(fast.stops[2],[0,151],[0,1448.280],[11.700,12.132]);
  }
  const r=record(fast);
  // 當日汐科通過時間比打包版本晚 13 秒。
  r.schedule[4].arrSec=r.schedule[4].depSec=variant==='汐科先後互換'?61680:61687;

  const before=trains.map(tr=>record(tr).plan.pathIds.slice());
  const clocks=JSON.stringify(trains.map(tr=>record(tr).schedule));
  const t=variant==='已起步'?61501:61500;
  const history=variant==='有前史'?()=>new Map():undefined;
  planStationTracks(trains,t,tr=>delay[trains.indexOf(tr)]*60,true,undefined,
    tr=>len[trains.indexOf(tr)],obs,()=>false,undefined,undefined,history);
  const pair=tr=>{const w=tr.stops.findIndex(s=>s.name==='汐止');return record(tr).plan.pathIds.slice(w-1,w+1);};
  const wanted=variant==='首開'?[427,21219]:[426,21169];
  assert.deepEqual(pair(a),wanted,variant);
  assert.deepEqual(pair(b),[426,21169],variant);
  assert.deepEqual(pair(fast),[427,21219],variant);
  assert.deepEqual(pair(trains[3]),[20206,21219],variant);
  assert.equal(JSON.stringify(trains.map(tr=>record(tr).schedule)),clocks);
  assert.deepEqual(record(a).plan.pathIds,before[0].map((id,i)=>i===2?wanted[0]:i===3?wanted[1]:id));
  planStationTracks(trains,t+1,tr=>delay[trains.indexOf(tr)]*60,true,undefined,
    tr=>len[trains.indexOf(tr)],obs,()=>false);
  assert.deepEqual(pair(a),wanted,'第二幀不得切換已通過的道岔');
}

// 宜蘭、瑞芳首開同站三車。先把另一方向的停車點移到相鄰可達的月台，
// 同向才有地方分流。兩個改動要同時成立，保留前後站接點與所有時刻。
for (const [name,t,nos,moves] of [
  ['宜蘭',59700,[['423',2],['4027',1],['4032',0],['432',2]],[[21937,21938],null,[8717,4044],null]],
  ['瑞芳',63600,[['4218',0],['442',0],['4027',0]],[[21931,21932],null,[20699,20706]]]
]) {
  for (const pin of [false,true]) {
    const m=createPhysicalMotion(pack,{entries:{}},dispatch);
    const trains=nos.map(([n])=>load(n));
    if (pin) trains[2]._crowdV=1;
    const obs=new Map(nos.map(([n,delay])=>[n,{delay}]));
    const records=trains.map(tr=>m.record(tr));
    const before=records.map(r=>r.plan.pathIds.slice()), times=JSON.stringify(records.map(r=>r.schedule));
    m.planStationTracks(trains,t,tr=>obs.get(tr.train).delay*60,true,undefined,()=>160,obs,()=>false);
    assert.equal(JSON.stringify(records.map(r=>r.schedule)),times);
    records.forEach((r,i)=>{
      const ids=r.plan.pathIds, orig=before[i], w=r.stops.findIndex(s=>s.name===name);
      if (pin || !moves[i]) return assert.deepEqual(ids,orig,name+' '+trains[i].train);
      const expected=orig.slice();
      expected.splice(w-1,2,...moves[i]);
      assert.deepEqual(ids,expected);
      assert.equal(m.geometry.unfold(ids[w-1]).from,m.geometry.unfold(orig[w-1]).from);
      assert.equal(m.geometry.unfold(ids[w]).to,m.geometry.unfold(orig[w]).to);
      for (let j=w-1;j<=w+1;j++) assert.ok(m.geometry.joinable(ids[j-1],ids[j]));
    });
  }
}

// 12/19 21:05 瑞芳。七堵不是 4742 這班八堵始發車的班表站，不能在首包
// 用它猜測尚未回報的 +8。當下與 4048 同秒離站，441 同時從猴硐方向進站。
for (const kind of ['首開','電車','有歷史','早一秒開啟','更早進站','西端未清','西端已清','頭尾不足','頭尾足夠','未更新誤點','東端未清','有效站序','表外其他站']) {
  const {record,planStationTracks}=createPhysicalMotion(pack,{entries:{}},dispatch);
  const trains=['4742','4048','441'].map(load), [a,b,c]=trains, day='2026-12-19';
  const obs=new Map(), delay=[0,7,1];
  for (const [i,tr] of trains.entries()) {
    tr._rday=day;
    obs.set(tr.train,{day,status:2,delay:delay[i],stopIndex:[null,14,95][i],sta:['0930','7380','7330'][i]});
  }
  const curve=(stop,T,L,m,mid=[])=>{
    const xs=[0,...mid.map(x=>x[0]),T],ys=[0,...mid.map(x=>x[1]),L];
    Object.assign(stop,{rp:{obs:true,T,L,xs,ys,m,h:xs.slice(1).map((x,i)=>x-xs[i])},
      rpDep:stop.depSec,rpOff:0,rpSegKm:L/1000});
  };
  curve(a.stops[3],360,4587.446,[0,13.76088,13.76088,0],[[33.02611,227.23],[339.76341,4448.21]]);
  curve(b.stops[15],291,4587.446,[0,15.11192]);
  const A=record(a),B=record(b),C=record(c);
  for (const [i,t] of [[96,75749],[97,75969],[98,76260]]) C.schedule[i].arrSec=C.schedule[i].depSec=t;
  curve(c.stops[96],220,4587.446,[19.61042,19.16692]);
  if (kind==='更早進站') A.schedule[3].arrSec=75839;
  if (kind==='西端未清'||kind==='西端已清') B.schedule[15].arrSec=b.stops[15].arrSec=kind==='西端未清'?75461:75459;
  // 四腳亭端前車清尾後餘 9.45s 或 11.37s。月台西端至渡線內緣 203.524m，
  // 用兩個測試車長驗證車頭距道岔保留 35m 的兩側，不代表當日實際編組。
  const history=kind==='有歷史'?()=>new Map():undefined;
  const plan=(t,prior)=>planStationTracks(trains,t,tr=>delay[trains.indexOf(tr)]*60,true,undefined,
    tr=>tr===a?kind==='頭尾不足'?337.2:kind==='頭尾足夠'?336.8:60:tr===b?160:245.7,new Map(obs),()=>false,
    tr=>tr===a && kind!=='電車',undefined,prior);
  const clocks=JSON.stringify(trains.map(t=>record(t).schedule));
  plan(kind==='早一秒開啟'?75899:75900,history);
  const admitted=['首開','西端已清','頭尾足夠','未更新誤點','東端未清','有效站序','表外其他站'].includes(kind);
  assert.equal(A.plan.pathIds[2]===21976,admitted,kind);
  assert.equal(JSON.stringify(trains.map(t=>record(t).schedule)),clocks,kind);
  if (!admitted) continue;
  assert.deepEqual(A.plan.pathIds.slice(2,4),[21976,1698],kind);
  assert.deepEqual(B.plan.pathIds.slice(14,16),[1677,21736],kind);
  assert.deepEqual(C.plan.pathIds.slice(96,98),[20699,20706],kind);
  if (kind==='頭尾足夠'||kind==='西端已清') continue;
  delay[1]=kind==='未更新誤點'?7:8;
  obs.set(b.train,{day,status:2,delay:delay[1],sta:'7360',stopIndex:15});
  if (kind==='有效站序') obs.set(a.train,{day,status:2,delay:0,sta:'7380',stopIndex:2});
  if (kind==='表外其他站') obs.get(a.train).sta='0940';
  if (kind==='東端未清') curve(a.stops[3],360,4587.446,[0,6,0],[[100,300]]);
  plan(75960);
  assert.equal(planStationTracks.waiting.has(a),kind!=='首開',kind);
  assert.equal(JSON.stringify(trains.map(t=>record(t).schedule)),clocks,kind);
}

// 12/16 08:05 無歷史開頁。樹林北上始發車尚未發車，實報到山佳的 102 通過樹林還沒清尾。
for (const variant of ['首開','缺前車','有前史','乘客','缺側線車','已離開','到站前','合流未淨空','車身太長','他股已占用']) {
  const {record,planStationTracks}=createPhysicalMotion(pack,{entries:{}},dispatch);
  const day='2026-12-16', trains=['1140','102','1008'].map(load);
  const [a,b,c]=trains, delay=[0,6,variant==='合流未淨空'?4:8];
  const obs=new Map();
  for (const [i,tr] of trains.entries()) {
    tr._rday=day;
    obs.set(tr.train,{day,delay:delay[i],sta:['1040','1060','1040'][i],status:2,stopIndex:[0,51,8][i]});
  }
  if (variant==='缺前車') obs.delete(b.train);
  if (variant==='缺側線車') obs.delete(c.train);
  if (variant==='乘客') a._crowdV=1;
  if (variant==='他股已占用') {
    const extra=load('1170');
    trains.push(extra);
    delay.push(0);
    const extraStop=record(extra).schedule;
    extraStop[0].arrSec=29070;
    extraStop[0].depSec=29200;
    extraStop[1].arrSec=29470;
    extraStop[1].depSec=29530;
    extra._rday=day;
  }
  // 當日樹林通過秒及 1008 待避股。後者的出站股與始發候選途中合流。
  const r=record(b), s=record(c);
  r.schedule[53].arrSec=r.schedule[53].depSec=variant==='到站前'?28743:28732;
  r.schedule[54].arrSec=r.schedule[54].depSec=28919;
  s.plan={...s.plan,pathIds:s.plan.pathIds.map((id,i)=>i===7?1338:i===8?1350:id)};
  if (variant==='合流未淨空') s.schedule[8].depSec+=12;
  const before=trains.map(t=>record(t).plan.pathIds.slice());
  const clocks=JSON.stringify(trains.map(t=>record(t).schedule));
  const t=variant==='已離開'?29161:29100;
  const history=variant==='有前史'?()=>new Map():undefined;
  planStationTracks(trains,t,tr=>delay[trains.indexOf(tr)]*60,true,undefined,
    tr=>tr===a&&variant==='車身太長'?480:tr===b?274.8:160,obs,()=>false,undefined,undefined,history);
  if (variant==='首開') before[0][0]=1344;
  assert.deepEqual(trains.map(t=>record(t).plan.pathIds.slice(0,10)),before.map(x=>x.slice(0,10)),variant);
  assert.equal(JSON.stringify(trains.map(t=>record(t).schedule)),clocks);
}

// 北新竹末段。用當地四班進路，調整 273 的時差，使 1211 預排時選用 20604。
// 首次知道 1211 尚未終到，才可在顯示之前重新檢查整條進站路徑。
for (const mode of ['首見','缺報','同日已報','跨日','前站','在站','有乘客','到站不同秒','第三車占用','一般更新']) {
  const a=load('1211'), b=load('1755'), c=load('273'), d=load('179');
  const trains=[a,b,c,d], m=createPhysicalMotion(pack,{entries:{}},dispatch);
  for (const tr of trains) tr._rday='2026-12-19';
  for (const tr of [a,b]) tr.stops.at(-1).stop=true;
  const delays=new Map([[c,840],[d,360]]);
  const clock=t=>delays.get(t)||0;
  const obs=new Map([['273',{delay:14}]]);
  const ids=()=>m.record(a).plan.pathIds.slice(-2);
  const plan=t=>m.planStationTracks(trains,t,clock,true,undefined,tr=>tr===c?168.39:tr===d?245.7:160,new Map(obs),()=>false);
  assert.deepEqual(ids(),[773,808]);
  plan(64200); plan(64260);
  assert.deepEqual(ids(),[773,20604]);
  delays.set(a,360);
  if (mode==='有乘客') a._crowdV=360;
  if (mode==='到站不同秒') delays.set(b,1);
  if (mode==='第三車占用') delays.set(d,180);
  const row={day:a._rday,status:2,delay:6,lateApproach:true,stopIndex:a.stops.length-3};
  if (mode==='同日已報') row.lateApproach=false;
  if (mode==='跨日') row.day='2026-12-18';
  if (mode==='前站') row.stopIndex++;
  if (mode==='在站') row.status=1;
  if (mode!=='缺報') obs.set('1211',row);
  if (mode==='一般更新') {
    delays.set(b,1);
    plan(64320);
    assert.deepEqual(ids(),[773,20604]);
    delays.delete(b);
  }
  const times=JSON.stringify(trains.map(t=>m.record(t).schedule)), unchanged=m.record(b).plan.pathIds.slice();
  plan(mode==='一般更新'?64330:64320);
  assert.deepEqual(ids(),mode==='首見'?[774,812]:[773,20604],mode);
  assert.deepEqual(m.record(b).plan.pathIds,unchanged);
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),times);
}

// 新竹首報缺列。始發前一秒兩車都尚未顯示，當秒才收到已過表定終到的對向車。
// 用原有 775→816 進站股，合成末段減速，車頭在始發時碰到原始發車的車身。
for (const reverse of [false,true]) for (const mode of [
  '首次','晚一秒','一般更新','無回報','不同日','已報始發','乘客','第三車','不同股','車身未近','無閉塞'
]) {
  const a=load('1776'),b=load('1241'),now=a.stops[0].arrSec;
  const trains=[a,b],m=createPhysicalMotion(pack,{entries:{}},dispatch);
  const c=mode==='第三車'?load('1774'):null;
  if (c) trains.push(c);
  if (reverse) trains.reverse();
  for (const t of trains) { t._rday='2026-12-20'; t.stops[0].stop=true; t.stops.at(-1).stop=true; }
  const r=m.record(b), ids=r.plan.pathIds.slice();
  if (mode!=='不同股') ids[ids.length-1]=816;
  assert.ok(m.geometry.joinable(...ids.slice(-2)));
  r.plan={...r.plan,pathIds:ids};
  const from=b.stops.at(-2),L=m.geometry.unfold(ids.at(-1)).path.length;
  if (mode!=='車身未近') Object.assign(from,{rpDep:from.depSec,rpOff:0,rpSegKm:L/1000,
    rp:{obs:true,L,T:240,xs:[0,180,240],ys:[0,L-151,L],h:[180,60],m:[0,4.8,0]}});
  const obs=new Map(),offset=new Map(),shift=t=>offset.get(t)||0;
  const plan=s=>m.planStationTracks(trains,s,shift,true,undefined,()=>160,new Map(obs),mode==='無閉塞'?null:()=>false);
  if (c) {
    const rc=m.record(c);
    rc.plan={...rc.plan,pathIds:[20428,...rc.plan.pathIds.slice(1)]};
  }
  const initial=m.record(a).plan.pathIds.slice(), times=JSON.stringify(trains.map(t=>m.record(t).schedule));
  plan(now-1);
  assert.equal(m.sample(a,now-1),null);
  assert.equal(m.sample(b,now-1),null);
  assert.deepEqual(m.record(a).plan.pathIds,initial);
  assert.equal(initial[0],1562);
  if (c) {
    // 另一車也到這一秒才有位置，車身正占用可接回原北新竹進路的替代股。
    offset.set(c,now-c.stops[0].arrSec);
    const p=m.sample(c,now-shift(c));
    assert.ok(p.dwell && p.chainageM===p.route.offsets[0]);
    assert.equal(m.record(c).plan.pathIds[0],20428);
    assert.ok(m.geometry.joinable(20428,initial[1]));
  }
  if (mode==='晚一秒') {
    plan(now);
    assert.ok(m.sample(a,now));
    assert.equal(m.record(a).plan.pathIds[0],1562);
  }
  offset.set(b,360);
  if (mode==='乘客') a._crowdV=0;
  if (mode==='已報始發') obs.set(a.train,{day:a._rday,status:2,delay:0,stopIndex:0});
  if (mode!=='無回報') obs.set(b.train,{day:mode==='不同日'?'2026-12-19':b._rday,status:2,
    delay:6,stopIndex:b.stops.length-2,lateTerminal:mode!=='一般更新'});
  const sec=mode==='晚一秒'?now+1:now;
  const touch=s=>{
    const x=m.sample(a,s),y=m.sample(b,s-360);
    return commonRuns(x.route,y.route).some(k=>{
      const u=x.chainageM-k.a,v=k.same?y.chainageM-k.b:k.endB-y.chainageM;
      return Math.max(0,u-80,v-80)<Math.min(k.endA-k.a,u+80,v+80);
    });
  };
  assert.equal(touch(sec),mode!=='不同股' && mode!=='車身未近',mode);
  plan(sec);
  assert.deepEqual(m.record(a).plan.pathIds,mode==='首次'?[20428,...initial.slice(1)]:initial,mode);
  assert.deepEqual(r.plan.pathIds,ids);
  if (c) assert.equal(m.record(c).plan.pathIds[0],20428);
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),times);
  if (mode==='首次') for (let t=now;t<now+60;t++) assert.equal(touch(t),false);
}

// 12/15 20:55 大林。2223 停在大林、143 從石龜通過，兩車同一包各晚 17 與 5 分。
// 所有首開預排都用原始交會時刻，不因改月台增加停站或改發車順序。
for (const mode of ['首開','有歷史','超長','短編組','側線已用','石龜不停','大林不停','通過車改停','未及清尾','已過石龜','有錄程']) {
  const m=createPhysicalMotion(pack,{entries:{}},dispatch), day='2026-12-15';
  const trains=['2223','143'].map(load),[a,b]=trains;
  const shift=new Map([[a,1020],[b,mode==='未及清尾'?480:300]]);
  if (mode==='側線已用') {
    const c=load('2027');
    trains.push(c);
    shift.set(c,1080);
  }
  const obs=new Map(trains.map((tr,i)=>{
    tr._rday=day;
    return [tr.train,{day,status:2,delay:shift.get(tr)/60,stopIndex:[44,67,19][i],sta:'4050'}];
  }));
  if (mode==='有錄程') a._crowdV=1;
  const A=m.record(a), B=m.record(b);
  for (const [i,t] of [[66,74845],[67,75004],[68,75170]]) B.schedule[i].arrSec=B.schedule[i].depSec=t;
  if (mode==='通過車改停') B.stops[67].stop=true;
  if (mode==='石龜不停') A.stops[43].stop=false;
  if (mode==='大林不停') A.stops[44].stop=false;
  const clocks=JSON.stringify(trains.map(t=>m.record(t).schedule));
  const history=mode==='有歷史'?()=>new Map():undefined;
  const length=tr=>tr===b?245.7:mode==='超長'?245.7:mode==='短編組'?80:160;
  m.planStationTracks(trains,mode==='已過石龜'?75660:75300,t=>shift.get(t),true,undefined,
    length,obs,()=>false,undefined,undefined,history);
  assert.equal(A.plan.pathIds[43]===21977,mode==='首開',mode);
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),clocks);
  if (mode!=='首開') continue;
  assert.deepEqual(A.plan.pathIds.slice(43,45),[21977,21978]);
  assert.deepEqual(B.plan.pathIds.slice(66,68),[4791,4798]);
  for (let s=75300;s<=75320;s++) {
    const x=m.sample(a,s-shift.get(a)), y=m.sample(b,s-shift.get(b));
    for (const r of commonRuns(x.route,y.route)) {
      const u=x.chainageM-r.a, v=r.same ? y.chainageM-r.b : r.endB-y.chainageM;
      assert.ok(Math.max(0,u-80,v-122.85)>=Math.min(r.endA-r.a,u+80,v+122.85));
    }
  }
}

// 無歷史首開。金崙通過車遇長停車，台北到站車遇尚未清尾的前車。
// 兩站均只能換到已連通的股道，保留前車、上一站與全部到離時刻。
for (const pass of [true,false]) for (const mode of ['同股','缺前車實報','有歷史','已清尾','另一股已占用']) {
  const day=pass?'2026-12-18':'2026-12-19', station=pass?'金崙':'台北';
  const b=load(pass?'5898':'129');
  const a=pass?{sys:'tra_sched',train:'6672',carName:'區間車',stops:[
    ['知本',50532,50532],['太麻里',51120,54720],['金崙',55378,55378],['瀧溪',55761,55761]
  ].map(([name,arrSec,depSec])=>({name,arrSec,depSec,stop:arrSec!==depSec}))}:load('1191');
  const plans={...dispatch.plans};
  if (pass) plans['tra_sched:6672:50532:55761']={
    pathIds:[21946,21947,6581],departureHolds:[0,0,0,0],
    stopSignature:JSON.stringify(a.stops.map(s=>['tra_sched:'+s.name,s.arrSec,s.depSec]))
  };
  const {record,planStationTracks}=createPhysicalMotion(pack,{entries:{}},{...dispatch,plans});
  const at=tr=>tr.stops.findIndex(s=>s.name===station);
  const w=at(a), i=at(b);
  if (pass) record(a).sidings=[{stopIndex:w-1}];
  else {
    // 當日曲線在離站後 60 秒走 216.656m，兩車半長和 217.4m。再走 1m 即已清尾。
    const L=2843.7767, y=mode==='已清尾'?217.656:216.656;
    Object.assign(b.stops[i],{rp:{obs:true,T:272,L,xs:[0,60,272],ys:[0,y,L],
      h:[60,212],m:[0,7,14]},rpOff:0,rpDep:50400,rpSegKm:L/1000});
  }
  const next=pass?[21948,6587]:[478,21118], trains=[a,b];
  const before=record(a).plan.pathIds.slice(), after=before.slice();
  after.splice(w-1,2,...next);
  if (mode==='另一股已占用') {
    const c={...a,_crowdV:1};
    const r=record(c);
    r.plan={...r.plan,pathIds:after};
    if (!pass) for (let j=0;j<w;j++) { r.schedule[j].arrSec-=300; r.schedule[j].depSec-=300; }
    trains.push(c);
  }
  const obs=new Map(), shift=tr=>tr===b?(pass?180:60):(pass?60:0);
  for (const tr of [a,b]) {
    tr._rday=day;
    obs.set(tr.train,{day,delay:shift(tr)/60,sta:pass?'5210':'1000',status:2,stopIndex:at(tr)});
  }
  if (mode==='缺前車實報') obs.delete(b.train);
  const t=pass?(mode==='已清尾'?55448:55440):50520;
  const history=mode==='有歷史'?()=>new Map():undefined;
  const front=record(b).plan.pathIds.slice(), times=JSON.stringify(trains.map(tr=>record(tr).schedule));
  planStationTracks(trains,t,shift,true,undefined,tr=>tr===b?(pass?97:274.8):160,
    obs,()=>false,undefined,undefined,history);
  assert.deepEqual(record(a).plan.pathIds.slice(w-1,w+1),mode==='同股'?next:before.slice(w-1,w+1),station+mode);
  assert.deepEqual(record(b).plan.pathIds.slice(i-1,i+1),front.slice(i-1,i+1),station+mode);
  assert.equal(JSON.stringify(trains.map(tr=>record(tr).schedule)),times);
}

// 無歷史首開，查同向月台與對向渡線。彰化終到車保留進站後的全部占用，
// 12/14 的 2223 與 179 將在大村換序，不因首幀重疊改道再另行等車。
// 瑞芳對向 427 須在 246 車尾淨空後才可進站，汐止另一端要併回同一股。
for (const [day,now,station,route,rows] of [
  ['2026-12-19',43740,'彰化',[20279,4614],[
    ['171',0,168.39,'追分'],['131',4,245.7,'成功'],['2016',4,160,'彰化'],['2184',5,160,'大村']]],
  ['2026-12-14',70020,'彰化',null,[
    ['2223',19,160,'成功'],['179',2,245.7,'追分'],['2543',0,160,'追分'],['144',0,245.7,'花壇']]],
  ['2026-12-18',63840,'瑞芳',[21931,21932],[
    ['442',3,245.7,'瑞芳'],['4218',0,160,'瑞芳'],['4733',0,60,'猴硐']]],
  ['2026-12-20',69660,'瑞芳',[21931,21932],[
    ['246',2,180,'瑞芳'],['4738',1,60,'瑞芳'],['427',2,245.7,'猴硐'],['4209',0,160,'瑞芳']]],
  ['2026-12-20',60720,'汐止',[427,21219],[
    ['1227',3,160,'五堵'],['2033',1,160,'七堵'],['223',1,245.7,'七堵'],['141',0,274.8,'七堵']]]
]) for (const mode of ['首開','缺實報','有歷史','已過站','有錄程',...(now===69660?['對向早兩分鐘']:[])]) {
  const m=createPhysicalMotion(pack,{entries:{}},dispatch), trains=rows.map(r=>load(r[0]));
  const [a,b]=trains, at=tr=>tr.stops.findIndex(s=>s.name===station);
  const obs=new Map(), shift=new Map(), lengths=new Map();
  for (const [i,tr] of trains.entries()) {
    tr._rday=day;
    const [,delay,len,name]=rows[i], sec=mode==='對向早兩分鐘' && tr.train==='427'?0:delay*60;
    const index=tr.stops.findIndex(s=>s.name===name);
    assert.ok(index>=0);
    obs.set(tr.train,{day,status:2,delay:sec/60,stopIndex:index});
    shift.set(tr,sec); lengths.set(tr,len);
  }
  if (mode==='缺實報') obs.delete(b.train);
  if (mode==='已過站') obs.get(b.train).stopIndex=at(b)+1;
  if (mode==='有錄程') a._crowdV=1;
  const pair=tr=>m.record(tr).plan.pathIds.slice(at(tr)-1,at(tr)+1);
  const before=pair(a), other=pair(b), times=JSON.stringify(trains.map(t=>m.record(t).schedule));
  // 固定進最後一輪前的已選股道，隔離驗證無歷史首幀的補選條件。
  m.planStationTracks([],now-1,()=>0,true);
  m.planStationTracks(trains,now,t=>shift.get(t),true,undefined,t=>lengths.get(t),obs,()=>false,undefined,undefined,undefined,mode!=='有歷史');
  assert.deepEqual(pair(a),mode==='首開' && route?route:before,station+a.train+mode);
  assert.deepEqual(pair(b),other,station+b.train+mode);
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),times);
}

// 樹林 12/14 08:03。1008 在另一月台即將出發，早於 1140 三分鐘，102 尚未清尾。
// 1008 必須已報樹林，在共用渡線及浮洲都保持在前，否則不能換股。
for (const mode of ['先行','尚未報站','同秒出發','渡線未清','浮洲換序','已過站']) {
  const day='2026-12-14',m=createPhysicalMotion(pack,{entries:{}},dispatch);
  const trains=['1140','102','1008'].map(load), [a,b,c]=trains, obs=new Map();
  const delays=[0,4,1];
  for (const [i,tr] of trains.entries()) {
    tr._rday=day;
    const s=['樹林','南樹林',mode==='尚未報站'?'南樹林':mode==='已過站'?'浮洲':'樹林'][i];
    obs.set(tr.train,{day,status:2,delay:delays[i],stopIndex:tr.stops.findIndex(stop=>stop.name===s),
      sta:s==='樹林'?'1040':s==='南樹林'?'1050':'1030'});
  }
  const through=m.record(b),pass=m.record(c);
  through.schedule[53].arrSec=through.schedule[53].depSec=28732;
  through.schedule[54].arrSec=through.schedule[54].depSec=28919;
  pass.plan={...pass.plan,pathIds:pass.plan.pathIds.map((id,i)=>i===7?1338:i===8?1350:id)};
  pass.schedule[8].depSec=mode==='同秒出發'?29100:mode==='渡線未清'?29099:28920;
  const stop=pass.schedule[9];
  stop.arrSec=stop.depSec=mode==='浮洲換序'?29340:pass.schedule[8].depSec+214.55;
  const before=trains.map(t=>m.record(t).plan.pathIds.slice());
  const clocks=JSON.stringify(trains.map(t=>m.record(t).schedule));
  m.planStationTracks(trains,28980,tr=>delays[trains.indexOf(tr)]*60,true,undefined,
    tr=>tr===b?274.8:160,obs,()=>false);
  if (mode==='先行') before[0][0]=1344;
  assert.deepEqual(trains.map(t=>m.record(t).plan.pathIds.slice(0,3)),before.map(x=>x.slice(0,3)),mode);
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),clocks);
}

// 12/14 林邊和 12/20 南港的終到列車各占用 26、30 分鐘。單獨重播
// 實際進出站兩段，保留終到車與原始的到開秒數。南港另驗先行車清尾。
for (const lin of [true,false]) for (const kind of ['首開','有歷史','已經顯示','無觀測','已有錄程','已過站','未清尾']) {
  const day=lin?'2026-12-14':'2026-12-20', now=lin?61260:63360;
  const plans={...dispatch.plans};
  const train=(no,ids,data)=>{
    const stops=data.map(([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:arrSec!==depSec}));
    const tr={train:no,sys:'tra_sched',stops,_rday:day,carName:'區間車'};
    plans[[tr.sys,no,stops[0].depSec,stops.at(-1).arrSec].join(':')]={
      pathIds:ids,departureHolds:stops.map(()=>0),lengthM:160,
      stopSignature:JSON.stringify(stops.map(s=>['tra_sched:'+s.name,s.arrSec,s.depSec]))};
    return tr;
  };
  const a=lin?train('3032',[20225,11175],[['佳冬',60720,60900],['林邊',61200,61320],['鎮安',61486.65]]):
    train('2253',[21170,457],[['汐科',63000,63060],['南港',63330,63390],['松山',63600,63660]]);
  const b=lin?train('6664',[10314],[['佳冬',60339],['林邊',60540,62100]]):
    train('6099',[21170],[['汐科',61397],['南港',61740,63540]]);
  const c=lin?train('168',[21819,21820],[['佳冬',61758],['林邊',61886],['鎮安',62005]]):
    train('4191',[21236,451],[['汐科',62880,62940],['南港',63210,63270],['松山',63480,63540]]);
  const roster=[a,b,c], m=createPhysicalMotion(pack,{entries:{}},{...dispatch,plans});
  const obs=new Map();
  if (kind!=='無觀測') obs.set(a.train,{day,status:2,stopIndex:kind==='已過站'?2:lin?1:0,sta:lin?'林邊':'汐科',delay:0});
  if (kind==='已有錄程') a._crowdV=1;
  const before=roster.map(t=>m.record(t).plan.pathIds.slice()), clocks=JSON.stringify(roster.map(t=>m.record(t).schedule));
  if (!lin) m.record(a).sidings=[{stopIndex:2}];
  m.planStationTracks([],now-1,()=>0,true);
  m.planStationTracks(roster,now,t=>t===c && kind==='未清尾'?(lin?-626:80):0,true,undefined,
    t=>lin&&t===c?245.7:160,obs,()=>false,undefined,undefined,undefined,kind!=='有歷史',kind!=='已經顯示');
  if (kind==='首開' || kind==='有歷史') before[0]=lin?[21979,21820]:[21236,20584];
  assert.deepEqual(roster.map(t=>m.record(t).plan.pathIds),before,a.train+kind);
  assert.equal(JSON.stringify(roster.map(t=>m.record(t).schedule)),clocks);
}

// 12/14 19:27 開頁。山線 2223 上一站仍報成功 +19、海線 179 追分 +2。
// 當日 179 出站 180 秒實際走約 1034.65m，取樣建立簡化曲線。無曲線時兩車在合流口衝突。
for (const mode of ['分股','合流未清','距離不足一分','缺前車站序','海線已過站','有歷史','有錄程',
                     '花壇換序','原股占用','舊報重送','未實際回跳','錯日']) {
  const day='2026-12-14',m=createPhysicalMotion(pack,{entries:{}},dispatch);
  const trains=['2223','179','2543','144'].map(load), [a,b]=trains;
  const at=t=>t.stops.findIndex(s=>s.name==='彰化');
  const obs=new Map(),shift=new Map(),lengths=new Map();
  for (const [i,tr] of trains.entries()) {
    tr._rday=day;
    const [delay,sta,name,len]=[[19,'3350','成功',160],[2,'2260','追分',245.7],[0,'2260','追分',160],[0,'3370','花壇',245.7]][i];
    obs.set(tr.train,{day,sta,status:2,delay,stopIndex:tr.stops.findIndex(s=>s.name===name)});
    shift.set(tr,delay*60); lengths.set(tr,len);
  }
  const L=m.geometry.unfold(4618).path.length;
  if (mode!=='合流未清') Object.assign(b.stops[at(b)],{rp:{obs:true,T:507,L,
    xs:[0,180,507],ys:[0,1034.65,L],h:[180,327],m:[0,8,16]},rpDep:70020,rpOff:0,rpSegKm:L/1000});
  if (mode==='缺前車站序') obs.get(a.train).sta=null;
  if (mode==='海線已過站') obs.get(b.train).stopIndex=at(b)+1;
  if (mode==='有錄程') a._crowdV=1;
  if (mode==='距離不足一分') m.record(b).schedule[at(b)].depSec--;
  if (mode==='花壇換序') m.record(a).schedule[at(a)+1].depSec+=25;
  const pair=t=>m.record(t).plan.pathIds.slice(at(t)-1,at(t)+1);
  const before=pair(a),other=pair(b),times=JSON.stringify(trains.map(t=>m.record(t).schedule));
  const apply=(sec,dry=false)=>m.planStationTracks(trains,sec,t=>shift.get(t),true,undefined,
    t=>lengths.get(t),new Map(obs),()=>false,undefined,undefined,undefined,dry);
  m.planStationTracks([],70019,()=>0,true);
  apply(70020,mode!=='有歷史');
  const split=['分股','原股占用','舊報重送','未實際回跳','錯日'].includes(mode);
  assert.deepEqual(pair(a),split?[4610,4614]:before,mode);
  assert.deepEqual(pair(b),other,mode);
  if (split) {
    apply(70080); apply(70379);
    if (mode==='原股占用') shift.set(b,360);
    if (mode!=='未實際回跳') shift.set(a,1500);
    obs.set(a.train,{day:mode==='錯日'?'2026-12-13':day,sta:'3360',status:2,delay:25,
      stopIndex:at(a),repeated:mode==='舊報重送'});
    apply(70380);
    assert.deepEqual(pair(a),mode==='分股'?before:[4610,4614],mode);
    assert.deepEqual(pair(b),other,mode);
  }
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),times);
}

// 12/16 11:46 來源 11:41:10。日南北端 2615、178 的實際車身跨進同一組道岔。
// 2615 進站第 300 秒距站心約 611 m。兩端共邊已錯時，採同向 2631 的正線進路。
for (const mode of ['分股','缺站','有歷史','不同輪','過期','有錄程','前夜','無交集','換編組','先移動','下游']) {
  const m=createPhysicalMotion(pack,{entries:{}},dispatch);
  const [a,b]=['2615','178'].map(load),trains=[a,b],day='2026-12-16';
  const i=a.stops.findIndex(s=>s.name==='日南'),j=b.stops.findIndex(s=>s.name==='日南');
  for (const t of trains) t._rday=day;
  const A=m.record(a),B=m.record(b),L=m.geometry.unfold(84).path.length;
  const x=42338.698846489846;
  for (const row of [b.stops[j],B.schedule[j]]) row.arrSec=row.depSec=x;
  if (mode!=='無交集') Object.assign(a.stops[i-1],{rp:{obs:true,T:360,L,xs:[0,300,360],
    ys:[0,L-611,L],h:[300,60],m:[0,19,0]},rpDep:42000,rpOff:0,rpSegKm:L/1000});
  const obs=new Map([
    [a.train,{day,status:2,delay:1,sta:'2180',stopIndex:i-1,eventSec:42000,elapsedSec:10}],
    [b.train,{day,status:2,delay:0,sta:'2200',stopIndex:j-1,eventSec:42150,elapsedSec:-80}]
  ]);
  if(mode==='缺站')obs.delete(b.train);
  if(mode==='不同輪')obs.get(a.train).elapsedSec--;
  if(mode==='過期')for(const q of obs.values())q.elapsedSec-=10;
  if(mode==='下游')obs.get(b.train).stopIndex=j+1;
  if(mode==='有錄程')b._crowdV=1;
  if(mode==='前夜')a.stops._prevNight=true;
  const original=A.plan.pathIds.slice(),other=B.plan.pathIds.slice(),times=JSON.stringify([A.schedule,B.schedule]);
  const apply=(s,first)=>m.planStationTracks(trains,s,t=>t===a?60:0,true,undefined,
    t=>t===b?168.39:mode==='換編組'?200:160,obs,()=>false,undefined,null,null,first);
  m.planStationTracks([],42358,()=>0,true);
  if(mode==='先移動')apply(42359,false);
  apply(42360,mode!=='有歷史'&&mode!=='先移動');
  if(mode==='分股')original.splice(i-1,2,86,124);
  assert.deepEqual(A.plan.pathIds,original,mode);
  assert.deepEqual(B.plan.pathIds,other,mode);
  assert.equal(JSON.stringify([A.schedule,B.schedule]),times);
}

// 12/19 08:55 新竹。末秒仍占股的 1121 與從六家線進站的 1789。
for (const mode of ['末站前實報','缺報','錯站','時差改變','錄程','第三車','已有當輪','一般輪','逆序']) {
  const a=load('1121'),b=load('1789'),m=createPhysicalMotion(pack,{entries:{}},dispatch);
  a.stops.at(-1).stop=b.stops.at(-1).stop=true;
  const now=32100, trains=mode==='逆序'?[b,a]:[a,b], obs=new Map();
  if (mode==='錄程') a._crowdV=60;
  a._rday=b._rday='2026-12-19'; if (mode==='已有當輪') obs.set('1121',{status:2,day:a._rday,delay:2,stopIndex:30});
  const delay=new Map([[a,120]]);
  if (mode==='第三車') {
    const c=load('179');trains.push(c);delay.set(c,now-64290);
  }
  const t0=JSON.stringify(trains.map(t=>m.record(t).schedule)), peer=m.record(b).plan.pathIds.slice();
  const carry={idx:mode==='錯站'?29:30,delay:mode==='時差改變'?1:2};
  const open={terminalCarry:t=>obs.has(t.train)||mode==='缺報'||t!==a?null:carry};
  m.planStationTracks([],now-1,()=>0,true);
  m.planStationTracks(trains,now,t=>delay.get(t)||0,true,undefined,()=>160,obs,()=>false,undefined,null,null,false,mode==='一般輪'?false:open);
  assert.deepEqual(m.record(a).plan.pathIds.slice(-2),['末站前實報','逆序'].includes(mode)?[774,812]:[773,808],mode);
  assert.deepEqual(m.record(b).plan.pathIds,peer);
  assert.equal(JSON.stringify(trains.map(t=>m.record(t).schedule)),t0);
}

// 12/17 嘉義至南靖，僅在當輪通過報告、原股被占且北上來車足夠遠才可選中股。
for (const reverse of [false,true]) for (const mode of ['成功','拒絕','隔日','舊包','缺列','同秒進站','未續報','另一站','鎖定','已在中股']) {
  const day='2026-12-17', now=46260;
  const fast=load('115'), slow=load('3197'), north=load('180');
  const k=fast.stops.findIndex(x=>x.name==='南靖'), i=slow.stops.findIndex(x=>x.name==='嘉義');
  const j=north.stops.findIndex(x=>x.name==='南靖');
  const motion=createPhysicalMotion(pack,{entries:{}},dispatch,{requireSignature:false});
  const roster=[fast,slow,north];
  if (reverse) roster.reverse();
  for (const tr of roster) tr._rday=day;
  for (const [name,t] of [['水上',46028.67428868],['南靖',46113.09454746],['後壁',46305.66041934]]) {
    Object.assign(fast.stops.find(stop=>stop.name===name),{arrSec:t,depSec:t});
  }
  const br=motion.record(fast), hold=motion.record(slow);
  const times=JSON.stringify([fast.stops,slow.stops]);
  const reports=new Map([
    ['115',{day,sta:'4100',status:2,advance:true,anchored:true,stopIndex:k,delay:1,eventSec:fast.stops[k].depSec,
      elapsedSec:46159-fast.stops[k].depSec}],
    ['3197',{day,sta:'4080',status:2,repeated:true,stopIndex:i,delay:13,eventSec:45420,elapsedSec:19}],
    ['180',{day,sta:'4120',status:2,repeated:true,stopIndex:j-2,delay:0,eventSec:45900,elapsedSec:319}]
  ]);
  if (mode==='缺列') reports.delete('180');
  if (mode==='未續報') reports.get('3197').repeated=false;
  if (mode==='舊包') reports.get('3197').elapsedSec++;
  if (mode==='另一站') reports.get('115').sta='4080';
  if (mode==='隔日') slow._rday='2026-12-16';
  if (mode==='鎖定') slow._crowdV=1;
  if (mode==='已在中股') {
    const ids=br.plan.pathIds.slice();
    ids.splice(k-1,2,21966,21967);
    br.plan={...br.plan,pathIds:ids};
  }
  const plan=motion.planStationTracks;
  const shift=tr=>tr===fast?385.92:tr===slow?750.75:mode==='同秒進站'?-173:444.19;
  plan(roster,now-10,shift,false);
  plan(roster,now,shift,true,undefined,tr=>tr===fast?274.8:160,reports,tr=>tr===fast);
  const before=br.plan.pathIds.slice();
  const result=plan.reportedPass(fast,now,46199.25,reports,(lead,trial)=>{
    assert.equal(lead,slow);
    assert.equal(trial.stopIndex,k);
    return mode!=='拒絕';
  });
  assert.equal(result,mode==='成功',mode);
  assert.deepEqual(br.plan.pathIds.slice(k-1,k+1),result?[21966,21967]:before.slice(k-1,k+1));
  assert.deepEqual(hold.plan.pathIds.slice(i+1,i+3),[4952,4953]);
  assert.equal(JSON.stringify([fast.stops,slow.stops]),times);
}
