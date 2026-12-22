import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {commonRuns,createTrackClearance,initialContacts,limits,openingFrames} from './track-clearance.js';
import {readableScale} from '../integration/readability.js';

function route(...ids) {
  return {
    edges:ids.map(id=>({edgeId:Math.abs(id),a:id<0?500:0,b:id<0?0:500})),
    path:{d:Array.from({length:ids.length+1},(_,i)=>500*i)}
  };
}
test('同一幀合流先核對當日下游站序，不能改已進入者或採用別條支線',()=>{
  const day='2026-12-18',stops=['猴硐','瑞芳','八堵','七堵'].map(name=>({name}));
  const make=(train,previous,nose)=>{
    const r=route(1,2);
    return {tr:{train,sys:'tra_sched',stops:stops.slice(),_rday:day},continuous:true,half:100,
      s:400+nose,lastS:400+previous,lastPath:r.path,p:{route:r,stopIndex:0}};
  };
  const a=make('223',-25.593,11.194),b=make('421',-15.536,.791);
  const run={a:500,b:500,endA:1000,endB:1000,same:true};
  const obs=new Map([['223',{day,status:2,stopIndex:1}],['421',{day,status:2,stopIndex:3}]]);
  for (const [x,y] of [[a,b],[b,a]]) {
    const waits=()=>limits(x,y,run,obs)[0].tr.train;
    assert.equal(waits(),'223');
    assert.equal(limits(x,y,run)[0].tr.train,'421');
    a.lastS=401;assert.equal(waits(),'421');a.lastS=400-25.593;
    for (const change of [{day:'2026-12-17'},{status:1},{stopIndex:null},{stopIndex:1}]) {
      const row=obs.get('421');
      obs.set('421',{...row,...change});assert.equal(waits(),'421');obs.set('421',row);
    }
    b.tr.stops[2]={name:'別線'};assert.equal(waits(),'421');b.tr.stops[2]=stops[2];
    b.pinned=true;assert.equal(waits(),'421');b.pinned=false;
    assert.equal(waits(),'223');
  }
});
test('同向及反向，各自以入口計算里程，分岔後不連在一起',()=>{
  const a=route(1,2,3,4,5);
  assert.deepEqual(commonRuns(a,route(2,3,6,5)),[
    {a:500,b:0,endA:1500,endB:1000,same:true},
    {a:2000,b:1500,endA:2500,endB:2000,same:true}
  ]);
  assert.deepEqual(commonRuns(a,route(-4,-3,-2)),[{a:500,b:0,endA:2000,endB:1500,same:false}]);
});
test('中途開頁只核對車身已相交或已從兩端進入單線尚未錯身的車',()=>{
  const train=(path,s)=>({sys:'tra_sched',p:{physical:true,lat:23,lon:120,route:path,chainageM:s}});
  const a=train(route(1,2,3,4),650), b=train(route(5,-3,-2,6),490);
  const seen=(...trains)=>[...initialContacts(trains,t=>t.p,()=>100)];
  assert.equal(seen(a,b).length,2);
  assert.equal(seen(b,a).length,2);
  b.p.chainageM=450;
  assert.deepEqual(seen(a,b),[]); // 尚未入線
  b.p.chainageM=1460;
  assert.deepEqual(seen(a,b),[]); // 尾車也已經過
  const c=train(route(8,2,3,9),749);
  assert.equal(seen(a,c).length,2);
  c.p.chainageM=750;
  assert.deepEqual(seen(c,a),[]);
  assert.deepEqual(seen(a,train(route(11,12,13,14),650)),[]);
  assert.deepEqual(seen(train(route(1,2),410),train(route(3,2),430)),[]);
});
test('首開歷程須整段同日、時間遞增，舊快取與未來封包不可回推',()=>{
  const now=Date.parse('2026-12-17T19:00:00+08:00');
  const sample=ms=>({at:new Date(ms-30000).toISOString(),receivedMs:ms,trains:[{no:'A',delay:1}]});
  const feed=ms=>({...sample(ms),srv:ms,recent:[5,4,3,2,1].map(i=>sample(ms-i*60000))});
  assert.equal(openingFrames(feed(now),now+40000).length,6);
  assert.equal(openingFrames(feed(now),now-1),null);
  for (const n of [1,2,3,4]) {
    const f=feed(now);
    f.recent=f.recent.slice(-n);
    assert.equal(openingFrames(f,now),null);
    f.brief=true;
    assert.equal(openingFrames(f,now)?.length,n+1);
    assert.equal(openingFrames(f,now+91000),null);
    f.recent.at(-1).at=f.at;
    assert.equal(openingFrames(f,now),null);
  }
  assert.equal(openingFrames({...feed(now),brief:true},now),null);
  assert.equal(openingFrames({...feed(now),brief:true,recent:[]},now),null);
  assert.equal(openingFrames(feed(now),now+91000),null);
  const midnight=Date.parse('2026-12-17T00:03:00+08:00');
  assert.equal(openingFrames(feed(midnight),midnight),null);
  for (const damage of [
    d=>d.recent.pop(),d=>d.recent.reverse(),d=>d.recent[0].trains=[],
    d=>d.recent[2].receivedMs=now-300000,d=>d.recent[3].at=d.recent[2].at,
    d=>d.recent[4].at=new Date(now).toISOString(),d=>d.recent[0]=null,
    d=>d.srv=now+120000,d=>delete d.receivedMs
  ]) {
    const d=feed(now); damage(d);
    assert.equal(openingFrames(d,now),null,damage.toString());
  }
});
function simulate(pathA,pathB,sa,sb,speedB,cap=120,crowd=false){
  const a={train:'L',stops:[{depSec:0}],route:pathA,s:sa,speed:0};
  const b={train:'F',stops:[{depSec:0}],route:pathB,s:sb,speed:speedB};
  if (crowd) b._crowdV=1;
  const groups=new Map([[1,[{tr:a,key:'a'}]],[2,[{tr:b,key:'b'}]]]);
  const guard=createTrackClearance(), holds=new Map(), prev=new Map(), capped=new Set();
  const pos=(t,s)=>({lat:23,lon:121,route:t.route,physical:true,chainageM:t.s+t.speed*s,stopIndex:0});
  return t=>{
    guard(groups,t,t?1:0,()=>0,pos,()=>160,holds,prev,capped,cap);
    return {h:holds.get('b')||0,s:pos(b,t-(holds.get('b')||0)).chainageM};
  };
}
for(const sign of [-1,1])test('同向'+sign+' 遇前車不倒車，分股或乘客定位不受扣車影響',()=>{
  const track=route(sign,2*sign);
  const follow=simulate(track,track,700,500,25);
  const separate=simulate(track,route(3*sign,4*sign),700,500,25);
  const pinned=simulate(track,track,700,500,25,120,true);
  let prev=0;
  for(let t=0;t<12;t++){
    const cur=follow(t);
    assert.ok(cur.s>=prev&&cur.s<=540);
    prev=cur.s;
    assert.equal(separate(t).h,0);
    assert.equal(pinned(t).h,0);
  }
});
test('對向共用段要等到清尾，入口保護不因等滿而失效',()=>{
  const f=simulate(route(1,2),route(-3,-2),800,365,20,4);
  f(0);
  for(let t=1;t<=4;t++) assert.ok(f(t).s<=420);
  for(let t=5;t<=180;t++) assert.ok(f(t).s<=385);
});
test('台鐵原始車寬，其他系統保留原本的容易辨認模式',()=>{
  const args=[{displayWidthM:2.91},[0,0,0],0,1,16,q=>({x:q[0]/2,y:q[1]/2}),'readable'];
  assert.equal(readableScale(...args,'tra_sched'),1);
  assert.equal(readableScale(...args,'thsr_sched'),2);
});
test('待避進站前短暫缺列不倒退，不把前一班或乘客定位的偏移帶進來',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const state={simSec:1101,live:{obs:new Map()}};
  const calc=new Function('state','liveDelaySec','schedWrapT',src.slice(src.indexOf('let _blockRun ='),src.indexOf('function blockKeyOf('))+';return updateBlockRun;')(state,t=>t.delay,(_,t)=>t);
  const train={train:'T',_rday:'2026-12-20',delay:100,stops:[{depSec:1000},{arrSec:1300,depSec:1600,_ttYield:{by:[{}]}}]};
  state.live.obs.set('T',{stopIndex:0,status:2,day:train._rday});
  assert.equal(calc(train,0,true),100);
  state.simSec=1280;train.delay=160;
  assert.equal(calc(train,0,true),100);
  state.live.obs.clear();state.simSec++;
  assert.equal(calc(train,0,true),100);
  assert.equal(calc({...train},0,true),160);
  train._crowdV=160;
  assert.equal(calc(train,0,true),160);
});

test('同一段的額外等待與官方誤點同時增加，不跳回上一站',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const state={simSec:40905,live:{obs:new Map()}};
  const calc=new Function('state','liveDelaySec','schedWrapT',src.slice(src.indexOf('let _blockRun ='),src.indexOf('function blockKeyOf('))+';return updateBlockRun;')(state,t=>t.delay,(_,t)=>t);
  const t={train:'2528',_rday:'2026-12-20',delay:89,stops:[{depSec:40740},{arrSec:41100,depSec:41520,_ttYield:{by:[{}]}}]};
  state.live.obs.set(t.train,{stopIndex:0,status:2,day:t._rday});
  assert.equal(calc(t,34.19,true),89);
  state.simSec=40976; t.delay=131.75;
  assert.equal(calc(t,104.19,true),89);
  state.simSec++; t.delay=132.5;
  assert.equal(calc(t,105.19,true),89);
});

for(const sign of [-1,1]) test('三班同股連續煞車、前車移動後依序放行 '+sign,()=>{
  const path=route(sign,sign*2);
  const cars=[0,1,2].map(i=>({i,train:String(i),stops:[{depSec:500}]}));
  const holds=new Map(),prev=new Map(),guard=createTrackClearance();
  const groups=new Map([[1,cars.map(tr=>({tr,key:tr.train}))]]);
  // 依緯度先算尾車與中間車。中間車隨後才被最前車限制，須回頭更新尾車。
  const pos=(tr,t)=>({lat:23+.001*tr.i,lon:121,physical:true,route:path,
    chainageM:200+tr.i*168+(tr.i===2?Math.max(0,t-180):t)*10,
    dwell:tr.i===2 && t<=180,stopIndex:0});
  for (let t=0;t<=185;t++) {
    guard(groups,t,t?1:0,()=>0,pos,()=>160,holds,prev,new Set(),120);
    const s=cars.map(c=>pos(c,t-(holds.get(c.train)||0)).chainageM);
    assert.ok(s[2]-s[1]>=167.99 && s[1]-s[0]>=167.99);
    if (t===180) assert.deepEqual(s,[200,368,536]);
    if (t===185) assert.ok(s[1]>368 && s[0]>200);
  }
});
test('另一股的停車車頭在共同入口之前，不能永久扣住主線',()=>{
  const f=simulate(route(1,2),route(3,2),417,350,3);
  let p;
  for (let t=0;t<=260;t++) p=f(t);
  assert.ok(p.s>500 && p.h<=120);
});

for (const sign of [-1,1]) test('合流依已經進入的車頭優先，不能只比兩車中心 '+sign,()=>{
  const guard=createTrackClearance(), holds=new Map();
  const trains=[{train:'長',stops:[{}],path:route(sign,3*sign),half:125},
    {train:'短',stops:[{}],path:route(2*sign,3*sign),half:80}];
  const groups=new Map([[1,trains.map(tr=>({tr,key:tr.train}))]]);
  const pos=(t,s)=>({lat:23,lon:121,route:t.path,physical:true,chainageM:t.half===125?382+s*2:410+s*25,stopIndex:0});
  for (let s=0;s<6;s++) {
    guard(groups,s,s?1:0,()=>0,pos,t=>2*t.half,holds,new Map(),new Set(),120);
    assert.ok(!holds.get('長'));
    assert.ok(pos(trains[1],s-(holds.get('短')||0)).chainageM+80<=500);
  }
});
for (const sign of [-1,1]) test('超過三公里的對向單線要在道岔外守住入口 '+sign,()=>{
  const guard=createTrackClearance(), holds=new Map();
  const common=Array.from({length:15},(_,i)=>(i+2)*sign);
  const trains=[{train:'A',stops:[{}],path:route(sign,...common)},
    {train:'B',stops:[{}],path:route(-20*sign,...common.map(v=>-v).reverse())}];
  const groups=new Map([[1,trains.map(tr=>({tr,key:tr.train}))]]);
  const pos=(t,s)=>({lat:t.train==='A'?23:23.06,lon:121,route:t.path,physical:true,
    chainageM:t.train==='A'?350+15*s:900,stopIndex:0});
  for (let s=0;s<=150;s++) {
    guard(groups,s,s?1:0,()=>0,pos,()=>160,holds,new Map(),new Set(),120);
    assert.ok(pos(trains[0],s-(holds.get('A')||0)).chainageM+80<=500);
    assert.ok(!holds.get('B'));
  }
});

for (const day of [0,86400]) test('回收等待先到站、在站才可消化停站時間，跨日偏移 '+day,()=>{
  const guard=createTrackClearance();
  const tr={stops:[
    {stop:false,arrSec:day+96,depSec:day+98},
    {stop:true,arrSec:day+100,depSec:day+160},
    {stop:true,arrSec:day+200,depSec:day+220}
  ]};
  const groups=new Map([[1,[{tr,key:'2027'}]]]);
  const wrap=(_,s)=>s+day;
  const recover=(prev,held,next,dt=1)=>{
    guard(groups,400,0,()=>400-prev,()=>null,()=>160,new Map(),new Map(),new Set(),120,true);
    return guard.recoveryFloor(tr,400+dt,dt,300,held,next,wrap);
  };
  assert.equal(recover(94,206,129),200); // 一幀若直接追回 77 秒，整個停站會消失
  assert.equal(recover(100,200,125),140);
  assert.equal(recover(160,140,125),125);
  assert.equal(recover(160,140,85),100);
  assert.equal(recover(99.9,199.9,130),199.9); // 不為停站另造等待
  assert.equal(recover(94,206,204),204);
  assert.equal(recover(94,206,129,5),129);
});

test('大幅誤點回算的位置不得落在同股其他車身上，鄰股、清尾與手動跳時不阻擋',()=>{
  const a={train:'a'},b={train:'b'},c={train:'c'};
  const actors=[a,b,c], tracks=[route(11),route(-11),route(12)];
  const groups=new Map([['all',actors.map(tr=>({tr,key:tr.train}))]]);
  const pos=tr=>({lat:24,lon:121,physical:true,route:tracks[actors.indexOf(tr)],chainageM:tr===b?100:25});
  const guard=createTrackClearance(),held=new Map();
  guard(groups,50,0,()=>0,pos,()=>160,held,new Map(),new Set(),120,true);
  const hit=(s,t=51)=>guard.occupiedAt(a,{...pos(a),chainageM:s},t,actors,pos,()=>160);
  assert.equal(hit(400),true);
  assert.equal(hit(240),false);
  assert.equal(hit(25),false);
  assert.equal(hit(400,60),false);
  assert.equal(held.size,0);
});

// 列車換段重設局部里程。上一幀的車身若還能投回同一段軌道，仍可判定前後與路權。
for(const reverse of [false,true]){
  test('換段後已進入合流口的車頭優先於下游實報，對調車序 '+reverse,()=>{
    const day='2026-12-18', stops=['甲','乙','丙'].map(name=>({name}));
    const actor=(train,path,lastRoute,s,lastS)=>({
      tr:{train,sys:'tra_sched',stops,_rday:day},p:{route:path,stopIndex:0},half:80,
      continuous:true,lastRoute,lastPath:lastRoute.path,s,lastS
    });
    const main=route(1,3),side=route(2,3);
    const lead=actor('L',main,route(4,1,3),424,921);
    const next=actor('F',side,side,436,419);
    const obs=new Map([['L',{day,status:2,stopIndex:1}],['F',{day,status:2,stopIndex:2}]]);
    const [a,b]=reverse?[next,lead]:[lead,next];
    const check=()=>limits(a,b,commonRuns(a.p.route,b.p.route)[0],obs);
    assert.deepEqual(check(),[next,412]);
    lead.lastS=920;
    lead.s=440;
    assert.deepEqual(check(),[lead,412]);
    lead.continuous=false;
    assert.deepEqual(check(),[next,412]);
  });
  test('換段後同股跟車不能一幀超過前車，對調車序 '+reverse,()=>{
    const before=route(3,1,2), after=route(1,2,4);
    const actor=(s,lastS)=>({s,half:80,tr:{stops:[]},p:{route:after},continuous:true,lastRoute:before,lastS});
    const lead=actor(470,950), follow=actor(500,780);
    const run=commonRuns(after,after)[0];
    const [wait,at]=reverse?limits(lead,follow,run):limits(follow,lead,run);
    assert.equal(wait,follow);
    assert.equal(at,302);
    follow.continuous=false;
    assert.equal(limits(follow,lead,run)[0],lead);
  });
  test('對向已在單線內，換段不能解除另一端的入口保護，對調車序 '+reverse,()=>{
    const before=route(3,1,2), after=route(1,2,4), incoming=route(6,-2,-1);
    const lead={s:480,half:80,p:{route:after},continuous:true,lastRoute:before,lastS:950};
    const other={s:510,half:80,p:{route:incoming},continuous:true,lastPath:incoming.path,lastRoute:incoming,lastS:380};
    const [x,y]=reverse?[other,lead]:[lead,other];
    const run=commonRuns(x.p.route,y.p.route)[0];
    assert.deepEqual(limits(x,y,run),[other,385]);
    lead.lastRoute=route(7,8);
    assert.equal(limits(x,y,run),undefined);
  });
}

// 汐止合流。待避表只對還沒踏入共同路徑的車有效，已越過道岔的車不能倒退。
for (const reverse of [false,true]) test('汐止待避檢查前一幀車頭，交換列車輸入順序 '+reverse,()=>{
  const main=route(1,3), side=route(2,3);
  const other={s:430,half:85,tr:{stops:[{}]},p:{route:main,stopIndex:0},
    continuous:true,lastRoute:main,lastPath:main.path,lastS:410};
  const lead={s:476,half:85,tr:{stops:[{_ttYield:{by:[other.tr]}}]},p:{route:side,stopIndex:0},
    continuous:true,lastRoute:side,lastPath:side.path,lastS:470};
  const [a,b]=reverse?[other,lead]:[lead,other];
  const check=()=>limits(a,b,commonRuns(a.p.route,b.p.route)[0]);
  assert.deepEqual(check(),[other,407]);
  lead.lastS=415;
  assert.deepEqual(check(),[lead,380]);
});

for (const day of [0,86400]) for (const dt of [1/60,1,4]) test('保留短停，偏移 '+day+' 秒，步長 '+dt,()=>{
  const guard=createTrackClearance(), wrap=(_,s)=>s+day;
  const tr={stops:[{stop:false,arrSec:day+92,depSec:day+98},{stop:true,arrSec:day+100,depSec:day+160},{stop:true,arrSec:day+200,depSec:day+206}]};
  const it={tr,key:'測試'}, groups=new Map([[1,[it]]]);
  const recover=(prev,minStop=9,step=dt)=>{
    const held=300-prev;
    guard(groups,300,0,()=>held,()=>null,()=>160,new Map(),new Map(),new Set(),120,false);
    return 300+step-guard.recoveryFloor(tr,300+step,step,300+step,held,0,wrap,minStop);
  };
  const eq=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,[x,y]);
  eq(recover(95),100);
  eq(recover(100),100+dt);
  eq(recover(105),105+dt);
  eq(recover(109),160);
  eq(recover(160),200);
  eq(recover(200),200+dt);
  eq(recover(205),205+dt);
  eq(recover(206),300+dt);
  eq(recover(100,0),160);
  eq(recover(100,9,5),305);
  it.pinned=true;
  eq(recover(100),300+dt);
});

function testMerge(names,{live=true,old=false,distance=22,preceding=1,recovery=.5,stationary=false,crowd=false}={}) {
  const path=first=>({id:String(first),edges:[first,3].map(edgeId=>({edgeId,a:0,b:1})),path:{d:[0,500,1000]}});
  const actor=(train,name,offset,rate)=>({sys:'tra_sched',train,_rday:'D',route:path(name),
    stops:names.map(name=>({name})),offset,rate});
  const lead=actor('L',1,400-distance,stationary?0:8), follow=actor('F',2,400-distance-5,10);
  const guard=createTrackClearance(),holds=new Map([['F',200]]),previous=new Map(),capped=new Set();
  const pos=(tr,sec)=>({physical:true,lat:24,lon:121,stopIndex:0,route:tr.route,chainageM:tr.offset+tr.rate*(sec-(tr===lead?200:0))});
  const obs=new Map([['L',{day:'D',status:2,stopIndex:2}],['F',{day:old?'Y':'D',status:2,stopIndex:preceding}]]);
  const groups=new Map([[0,[{tr:lead,key:'L',h:0},{tr:follow,key:'F',h:200}]]]);
  const step=(t,dt)=>guard(groups,t,dt,()=>0,pos,()=>200,holds,previous,capped,120,live,null,obs);
  if(crowd)follow._crowdV=1;
  step(200,0);
  holds.set('F',200-recovery);
  step(201,1);
  return [holds.get('F'),guard.active.get('F'),previous.get('F')?.chainageM];
}
test('兩車靠近同向匯流的分支，後車保留正常行進，只撤銷本幀額外追趕',()=>{
  for(const names of [['甲','乙','丙'],['丙','乙','甲']]) {
    assert.deepEqual(testMerge(names),[200,undefined,383]);
    for(const change of [{live:false},{old:true},{distance:60},{preceding:0},{preceding:2},{stationary:true},{crowd:true}])
      assert.equal(testMerge(names,change)[0],199.5,JSON.stringify(change));
    assert.equal(testMerge(names,{recovery:0})[0],200);
  }
});

// 先用正常的兩幀車身檢查建立前車，不能手動指定一個假 owner。
function downstreamPair(reverse=false, predecessor=5, through=false, atNext=false) {
  const day='2026-12-16', sys='tra_sched';
  function actor(train,first,node) {
    const path=route(...[first,2,3,4].map(n=>reverse?-n:n));
    path.nodeIds=[node,20,30,40,50];
    const stops=['甲','乙','丙'].map((name,i)=>({name,arrSec:100*i,stop:i!==1}));
    const tr={train,sys,stops,_rday:day,path};
    return {tr,key:sys+':'+train,h:0};
  }
  const a=actor('1',1,1), b=actor('2',predecessor,predecessor);
  if (!through) {
    b.tr.path.edges[2].edgeId=6;
    b.tr.path.edges[3].edgeId=7;
    b.tr.path.nodeIds.splice(3,2,60,70);
  }
  const at=(route,chainageM,stopIndex=0)=>({route,chainageM,stopIndex,physical:true,lat:24,lon:121});
  const sample=(tr,t)=>tr===b.tr && atNext ? {...at(tr.path,815,1),dwell:true} : at(tr.path,tr===a.tr?599+t*31:815);
  const guard=createTrackClearance(), holds=new Map(), prev=new Map(), roster=[a.tr,b.tr];
  for (const now of [0,1])
    guard(new Map([['line',[a,b]]]),now,now,()=>0,sample,()=>200,holds,prev,new Set(),120,true);
  assert.equal(guard.active.get(a.key),b.key);
  const obs=new Map([['1',{day,status:2,stopIndex:2,advance:true}],
    ['2',{day,status:2,stopIndex:0,repeated:true,eventSec:0,elapsedSec:90}]]);
  const target=at(a.tr.path,1400,2);
  const check=(extra,now=2,openingBlocked,retry=false)=>{
    const other={sys,train:'3'};
    return guard.canReanchor(a.tr,target,now,[...roster,other],sample,()=>200,obs,
      tr=>tr===other?extra:sample(tr,1),openingBlocked,false,retry);
  };
  return {a,b,at,check,obs,target};
}
test('落點空著仍不得在同向共線段內跳過前車或第三車',()=>{
  for (const reverse of [true,false]) {
    assert.equal(downstreamPair(reverse,5,true).check(),false);
    const {a,at,check}=downstreamPair(reverse);
    assert.equal(check(at(a.tr.path,1030)),false);
    assert.equal(check(at(a.tr.path,100)),true);
    assert.equal(check(at(a.tr.path,1700)),true);
    assert.equal(check(),true);
  }
});
test('前車已停下一站而實報仍在上一站，按相同站名對齊，不錯套跨支線車次',()=>{
  const {b,check}=downstreamPair(false,5,false,true);
  assert.equal(check(),true);
  b.tr.stops[0].name='分岔';
  assert.equal(check(),false);
});
test('新視窗從前車前方開始，仍須把校正點接回舊共線，包含恰好落在接點',()=>{
  for (const reverse of [false,true]) {
    const {target,check}=downstreamPair(reverse,5,true);
    target.route=route(...[3,4,8].map(n=>reverse?-n:n));
    target.route.nodeIds=[30,40,50,80];
    target.chainageM=400;
    assert.equal(check(),false);
    target.chainageM=1000;
    assert.equal(check(),false);
    target.route=route(reverse?-8:8);target.route.nodeIds=[50,80];
    target.chainageM=0;
    assert.equal(check(),false);
  }
});
test('不同股匯流後要有兩班當日站序支持，不能跳過停靠站或用推估道岔校正',()=>{
  for (const reverse of [true,false]) {
    const {a,b,check,obs,target}=downstreamPair(reverse);
    assert.equal(check(),true);
    assert.equal(check(null,6),false);
    for (const patch of [{repeated:false},{day:'昨天'},{stopIndex:2},{elapsedSec:200},{status:1}]) {
      const before=obs.get('2');
      obs.set('2',{...before,...patch});assert.equal(check(),false);obs.set('2',before);
    }
    a.tr.stops[1].stop=true;assert.equal(check(),false);a.tr.stops[1].stop=false;
    b.tr.stops[1].name='支線';assert.equal(check(),false);b.tr.stops[1].name='乙';
    target.stopIndex=1;assert.equal(check(),false);target.stopIndex=2;
    b.tr._crowdV=0;assert.equal(check(),false);delete b.tr._crowdV;
    assert.equal(check(),true);
    b.tr.path.nodeIds[0]='estimated:branch';assert.equal(check(),false);
    assert.equal(downstreamPair(reverse,1).check(),false);
  }
});
test('豐原同秒新出現的始發車及尚未交會的對向車都能擋下校正，鄰股不阻擋',()=>{
  const {a,at,check}=downstreamPair();
  assert.equal(check(at(a.tr.path,1400)),false);
  assert.equal(check(at(a.tr.path,1634)),false);
  assert.equal(check(at(route(9,-4,-3,-2),620)),false);
  assert.equal(check(at(route(9,-4,-3,-2),1650)),true);
  assert.equal(check(at(route(7,8,9,10),1400)),true);
});

function openingApproach(same,kind='',dir=1,reverse=false) {
  const {train,actors,guard,reports,holds,prev}=firstReportFixture();
  const stop=(name,depSec,arrSec=depSec,stop=true)=>({name,depSec,arrSec,stop});
  const path=route(1,dir*2,dir*3,4);
  const f=train('後',path,same?970:560,[stop('前',600),stop('甲',same?900:940,same?900:910,!same),
    stop('乙',1002,1002,false),stop('丙',1200)],1,{sta:'甲',stopIndex:1,eventSec:same?900:940,elapsedSec:same?70:30});
  const lead=train('先',same?path:route(5,-dir*3,-dir*2,6),same?1000:1250,
    same?[stop('上',420),stop('前',600),stop('甲',800),stop('乙',940,910),stop('丙',1200)]:
      [stop('上',420),stop('乙',750,720),stop('甲',1100,1100,false)],same?3:1,
    {sta:same?'上':'乙',stopIndex:same?0:1,delay:1,eventSec:same?420:750,elapsedSec:same?490:160});
  if (reverse) actors.reverse();
  const p=reports.get('後'),q=reports.get('先');
  if (kind==='ahead') p.stopIndex=2;
  if (kind==='negative') q.elapsedSec=-1;
  if (kind==='otherDay') q.day='2026-12-17';
  if (kind==='station') q.status=1;
  if (kind==='third') train('丙',path,same?880:420,undefined,0,{status:1});
  if (kind==='split') lead.stops.at(-1).name='歧';
  if (kind==='tight') f.s=564;
  if (kind==='exact') f.s=562;
  if (kind==='inside') { lead.stops[1].depSec=q.eventSec=850; q.elapsedSec=60; }
  if (kind==='planned') f.stops[2]._plannedDwell=true;
  if (kind==='order') lead.stops[2].depSec=840;
  if (kind==='invalid') q.stopIndex=-1;
  if (kind==='held') holds.set('後',2);
  if (kind==='otherEntry') lead.stops[2].name='歧';
  const delay=t=>t===lead?60:0;
  const sample=(t,time)=>{ const st=t.stops[t.index];
    return {physical:true,route:t.path,lat:24,lon:121,stopIndex:t.index,
      dwell:st.stop && time>=st.arrSec && time<=st.depSec,
      chainageM:t.s+(time-1000+delay(t))*(t===f&&!same?2:5)};
  };
  const current=t=>sample(t,1000-delay(t)-(holds.get(t.train)||0));
  guard.resolveFirstReport(actors,1000,delay,sample,current,()=>100,reports,holds,prev,t=>t.train);
  return {holds,prev,guard};
}
test('對向已報離站，停車點與共線相距不足 35 公尺，仍要在離站後保留 8 公尺',()=>{
  for (const dir of [1,-1]) for (const reverse of [true,false]) {
    const {holds,prev,guard}=openingApproach(false,'',dir,reverse);
    assert.deepEqual([...guard.active],[['後','先']]);
    const p=prev.get('後'),gap=500-p.chainageM-50;
    assert.equal(p.dwell,false);
    assert.ok(gap>=8 && gap<8.001);
    assert.ok(Math.abs(holds.get('後')-59)<.001);
    assert.equal(holds.has('先'),false);
  }
  for (const kind of ['tight','exact','inside','ahead','negative','otherDay','station','third','split'])
    assert.equal(openingApproach(false,kind).holds.size,0,kind);
});
test('前車占用月台至發車秒，後車在同一進出站段通過，依已報順序保留車距',()=>{
  for (const dir of [1,-1]) for (const reverse of [true,false]) {
    const {holds,prev,guard}=openingApproach(true,'',dir,reverse);
    assert.deepEqual([...guard.active],[['後','先']]);
    const p=prev.get('後'),gap=1000-p.chainageM-100;
    assert.equal(p.stopIndex,1);
    assert.ok(gap>=8 && gap<8.002);
    assert.ok(Math.abs(holds.get('後')-15.6)<.001);
    assert.equal(holds.has('先'),false);
  }
  assert.deepEqual([...openingApproach(true,'held').holds],[['後',2]]);
  for (const kind of ['ahead','negative','otherDay','station','third','split','otherEntry','planned','order','invalid'])
    assert.equal(openingApproach(true,kind).holds.size,0,kind);
});

function firstReportFixture() {
  const now=1000, guard=createTrackClearance(), actors=[], reports=new Map(), holds=new Map(), prev=new Map();
  function train(no,path,s,stops=[{name:'甲',depSec:900,arrSec:890}],index=0,row={}) {
    const t={train:no,sys:'tra_sched',_rday:'2026-12-16',stops,index,s,path};
    actors.push(t);
    reports.set(no,{day:t._rday,status:2,delay:0,sta:'A',stopIndex:0,elapsedSec:30,...row});
    return t;
  }
  function sample(t,time) {
    const i=t.index,stop=t.stops[i];
    const dwell=time>=stop.arrSec && time<=stop.depSec;
    const d=now<=stop.depSec ? Math.max(0,stop.arrSec-time) : now-time;
    return {physical:true,route:t.path,chainageM:t.s-5*d,lat:24,lon:121,
      stopIndex:time<stop.arrSec?i-1:i,dwell};
  }
  return {train,actors,guard,reports,holds,prev,run:()=>guard.resolveFirstReport(actors,now,()=>0,
    sample,(t,time)=>sample(t,time-(holds.get(t.train)||0)),()=>100,reports,holds,prev,t=>t.train)};
}
test('首包對向先進者照原時刻，後進者不退過已報站，顛倒名冊及方向結果相同',()=>{
  for (const dir of [-1,1]) for (const reverse of [true,false]) {
    const {train,actors,guard,holds,prev,run}=firstReportFixture();
    train('A',route(1,dir*2,dir*3,4),850);
    train('B',route(5,-dir*3,-dir*2,6),560);
    if (reverse) actors.reverse();
    run();
    assert.deepEqual([...guard.active],[['B','A']]);
    assert.ok(Math.abs(prev.get('B').chainageM-415)<.005);
    assert.ok(Math.abs(holds.get('B')-29)<.001);
    assert.equal(holds.has('A'),false);
  }
});
test('首包的前後站、不同日期、站內回報、第三車、鄰股及已清尾不能直接套用對向順序',()=>{
  for (const kind of ['ahead','otherDay','pinned','third','parallel','passed','missing','manual','sameTime']) {
    const {train,holds,run,reports}=firstReportFixture();
    const a=train('A',route(1,2,3,4),kind==='sameTime'?560:850);
    const b=train('B',kind==='parallel'?route(5,-7,-8,6):route(5,-3,-2,6),kind==='passed'?1400:560);
    if (kind==='ahead') reports.get('B').stopIndex=1;
    if (kind==='otherDay') reports.get('B').day='2026-12-15';
    if (kind==='pinned') reports.get('A').status=1;
    if (kind==='missing') reports.delete('A');
    if (kind==='manual') a._crowdV=0;
    if (kind==='third') train('C',b.path,400,undefined,0,{status:1});
    run();
    assert.equal(holds.size,0,kind);
  }
});
test('首包同站同時抵達只按下一共同辦客站分先後，不能拿密化通過站決定',()=>{
  for (const mode of ['A','B','pass','branch','tie','missing']) {
    const {train,holds,prev,run,reports}=firstReportFixture();
    const stops=(eta)=>[{name:'甲',arrSec:870,depSec:880},{name:'乙',arrSec:1000,depSec:1060},
      {name:'丙',arrSec:eta,depSec:eta+60}];
    train('A',route(1,2,3),810,stops(mode==='B'?1300:1200),1);
    const b=train('B',route(1,2,4),810,stops(mode==='B'||mode==='tie'?1200:1300),1);
    if (mode==='pass') b.stops[2].stop=false;
    if (mode==='branch') b.stops[2].name='丁';
    if (mode==='missing') reports.get('A').elapsedSec=null;
    run();
    if (mode==='A'||mode==='B') {
      const follower=mode==='A'?'B':'A';
      assert.deepEqual([...holds.keys()],[follower]);
      assert.ok(Math.abs(prev.get(follower).chainageM-702)<.01);
    } else assert.equal(holds.size,0,mode);
  }
});
test('始發與途中停靠同時出站，校正須確認先到車、共同停靠順序及第三車占用',()=>{
  for (const mode of ['ok','other','occupied']) {
    const {train,holds,prev,run,reports}=firstReportFixture();
    const routeA=route(1,2,3),routeB=route(1,2,4);
    train('A',routeA,800,[{name:'甲',arrSec:500,depSec:540},{name:'乙',arrSec:830,depSec:940},
      {name:'丙',arrSec:1200,depSec:1210}],1,{stopIndex:1});
    train('B',routeB,825,[{name:'乙',arrSec:940,depSec:940},{name:'丙',arrSec:mode==='other'?1100:1260,depSec:1270}]);
    if (mode==='occupied') train('C',routeB,650,undefined,0,{status:1});
    holds.set('A',10);
    run();
    if (mode==='ok') {
      assert.equal(holds.has('A'),false);
      assert.ok(Math.abs(prev.get('B').chainageM-692)<.01);
    } else assert.deepEqual([...holds],[['A',10]]);
  }
});

test('歷史缺列只跳過相鄰站序反退且誤點變小的離站回報',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const start=src.indexOf('function traOpeningContext('), late=src.indexOf('function traLateRun(');
  const probe=new Function('state','guard','Date','nowSecOfDay','liveFresh','photoRide',
    'traLiveTrain','traLiveStationEvent','traOpeningService','_traLiveStationObs',
    src.slice(late,src.indexOf('\n}',late)+2)+src.slice(start,src.indexOf('\n}',start)+2)+';return traOpeningContext(guard);');
  const now=Date.parse('2026-12-19T17:50:00+08:00');
  const row=(idx,delay,status=2)=>({no:'A',sta:String(idx),delay,status});
  const run=(rows,current=false)=>{
    const frame=(r,ms)=>({at:new Date(ms-30000).toISOString(),receivedMs:ms,trains:[r||{no:'B',delay:0}]});
    const recent=Array.from({length:5},(_,i)=>frame(rows[i],now-(5-i)*60000));
    const opening={...frame(current?row(1,0):null,now),srv:now,recent};
    const live={opening,map:new Map(current?[['A',0]]:[]),carry:new Map(),srcMs:now-30000};
    const state={live,playing:true,clockAtNow:true,simSec:64200};
    probe(state,{openingFrames},{now:()=>now,parse:Date.parse},()=>64200,()=>true,false,
      ()=>({_rday:'2026-12-19',stops:[]}),(_,r)=>({stopIndex:Number(r.sta)}),()=>true,new Map());
    return live.carry.get('A')?.delay;
  };
  const a=row(2,6), b=row(1,0);
  assert.equal(run([a,b]),6);
  assert.equal(run([a,b],true),undefined);
  assert.equal(run([a,null,b]),undefined);
  assert.equal(run([a,row(1,0,1)]),undefined);
  assert.equal(run([a,row(3,0)]),undefined);
  assert.equal(run([a,row(1,7)]),7);
  assert.equal(run([a,row(1,3),row(0,0)]),undefined);
});

test('開頁舊快取跨過 90 秒，改驗單次車序，暫停與手動時間不採用',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const start=src.indexOf('function traOpeningContext(');
  assert.notEqual(start,-1);
  const probe=new Function('state','guard','Date','nowSecOfDay','liveFresh','photoRide',
    src.slice(start,src.indexOf('\n}',start)+2)+';return traOpeningContext(guard);');
  const at=Date.parse('2026-12-17T19:00:00+08:00');
  const sample=ms=>({at:new Date(ms-30000).toISOString(),receivedMs:ms,trains:[{no:'A',delay:1}]});
  for (const [age,history,first,playing=true,offset=0,fresh=true] of [
    [90,true,false], [91,false,true], [100,false,true], [91,false,false,false],
    [91,false,false,true,6], [91,false,false,true,0,false]
  ]) {
    const opening={...sample(at),srv:at,recent:[5,4,3,2,1].map(i=>sample(at-i*60000))};
    const live={opening,firstReport:false,map:new Map([['A',1]]),srcMs:at-30000};
    const state={clockAtNow:true,playing,live,simSec:68400+offset};
    const restored=probe(state,{openingFrames},{now:()=>at+age*1000,parse:Date.parse},()=>68400,()=>fresh,false);
    assert.equal(!!restored,history);
    assert.equal(live.firstReport,first);
    assert.equal(live.opening,null);
  }
});

test('地圖校時先更新閉塞，跨午夜、回前景與乘車共用同一時間',()=>{
  const src=readFileSync(new URL('../../index.html',import.meta.url),'utf8');
  const snippet=src.slice(src.indexOf('const LIVE_BLOCK_CATCHUP ='),src.indexOf('function clockDriftGuard()'));
  const harness=new Function('start','target','live',`
    const state={ready:true,playing:true,mode:'sched',clockAtNow:true,trains:[],speedMult:1,live:{}};
    let _blockSim=start, resets=0;
    const _blockRoster=state.trains,_blockHold=new Map([['a',33]]),ticks=[];
    function liveActive(){return live}
    function restartRideBlocks(){resets++;_blockSim=state.simSec}
    function updateBlockHolds(){ticks.push(state.simSec);_blockSim=state.simSec;}
    ${snippet}
    alignLiveClock(target);
    return {ticks,resets,at:state.simSec,block:_blockSim,trim:state._clockTrimSec,first:state.live.firstReport};
  `);
  const m=harness(86398.25,1.5,true);
  assert.deepEqual(m.ticks,[86399.25,0.25,1.25,1.5]);
  for (const s of [3,5,9,61,90,120]) {
    const v=harness(61000,61000+s,true);
    assert.equal(v.at,v.block);
    assert.equal(v.resets,0);
    assert.deepEqual(v.ticks,Array.from({length:s},(_,i)=>61001+i));
  }
  const long=harness(61000,61121,true);
  assert.equal(long.resets,1);
  assert.equal(long.first,true);
  const slow=harness(61000,60992,true);
  assert.equal(slow.resets,0);
  assert.equal(slow.at,61000);
  assert.equal(slow.trim,8);
  assert.equal(harness(61000,60992,false).resets,1);
});

test('首開同股同時停站，前站與前兩站實報只能保留進站清尾間距',()=>{
  for (const dir of [1,-1]) for (const reverse of [true,false]) for (const mode of [
    'ok','old','otherPacket','pinned','missing','otherDay','otherStop','pass','differentArrival',
    'differentDeparture','differentPoint','branch','third','parallel','outOfOrder','invalidEvent'
  ]) {
    const {train,actors,guard,reports,holds,prev,run}=firstReportFixture();
    const names=dir===1?['新豐','湖口','北湖','新富']:['彰化','花壇','大村','員林'];
    const stops=()=>names.map((name,i)=>({name,arrSec:[450,750,1000,1200][i],depSec:[480,780,1030,1230][i]}));
    const a=train('A',route(dir,2*dir,3*dir),810,stops(),2,{sta:'2',stopIndex:1,eventSec:780,elapsedSec:170});
    const b=train('B',route(dir,2*dir,4*dir),810,stops(),2,{sta:'1',stopIndex:0,eventSec:480,elapsedSec:470});
    const p=reports.get('A'),q=reports.get('B');
    if (reverse) actors.reverse();
    if (mode==='old') {p.elapsedSec-=101;q.elapsedSec-=101;}
    if (mode==='otherPacket') q.elapsedSec--;
    if (mode==='pinned') p.status=1;
    if (mode==='missing') reports.delete('B');
    if (mode==='otherDay') q.day='2026-12-15';
    if (mode==='otherStop') b.stops[0].name='其他';
    if (mode==='pass') b.stops[1].stop=false;
    if (mode==='differentArrival') a.stops[2].arrSec--;
    if (mode==='differentDeparture') b.stops[2].depSec++;
    if (mode==='differentPoint') b.s-=.02;
    if (mode==='branch') b.stops[3].name='支線';
    if (mode==='third') train('C',b.path,694,undefined,0,{status:1});
    if (mode==='parallel') b.path=route(dir,8*dir,4*dir);
    if (mode==='outOfOrder') q.stopIndex=1;
    if (mode==='invalidEvent') {p.eventSec--;p.elapsedSec++;}
    run();
    if (mode!=='ok') {assert.equal(holds.size,0,mode);continue;}
    assert.deepEqual([...guard.active],[['B','A']]);
    assert.deepEqual([...holds.keys()],['B']);
    assert.ok(Math.abs(prev.get('B').chainageM-702)<.01);
    assert.equal(prev.get('B').stopIndex,1);
    assert.ok(holds.get('B')<1000-b.stops[1].depSec);
  }
});

test('始發車與本輪回報的前車同秒離開，既有間距只補足到清尾所需距離',()=>{
  for (const dir of [-1,1]) for (const reverse of [true,false]) for (const mode of [
    'ok','noHold','old','missing','fixed','newer','station','scheduled','other','otherSegment',
    'early','through','ahead','third','parallel','deep','negative','null'
  ]) {
    const {train,actors,guard,reports,holds,prev,run}=firstReportFixture();
    const start={name:'甲',arrSec:850,depSec:940},end={name:'乙',arrSec:1100,depSec:1100};
    const p=route(dir,2*dir,3*dir);
    const a=train('A',p,842,[start,end],0,{eventSec:940});
    const b=train('B',p,880,[{name:'丙',arrSec:400,depSec:400},{...start},{...end}],1,{stopIndex:1,eventSec:940});
    if (reverse) actors.reverse();
    if (mode!=='noHold') holds.set('A',10);
    const r=reports.get('A'),q=reports.get('B');
    if (mode==='old') {r.eventSec=q.eventSec=start.depSec=b.stops[1].depSec=800;}
    if (mode==='missing') reports.delete('B');
    if (mode==='fixed') q.status=1;
    if (mode==='newer') r.elapsedSec++;
    if (mode==='station') r.sta='Z';
    if (mode==='scheduled') r.eventSec--;
    if (mode==='other') b.stops[1].name='戊';
    if (mode==='otherSegment') b.stops[2].name='己';
    if (mode==='early') r.eventSec=start.depSec=939;
    if (mode==='through') b.stops[1].stop=false;
    if (mode==='ahead') a.s=940;
    if (mode==='third') train('C',p,675,undefined,0,{status:1});
    if (mode==='parallel') b.path=route(dir,4*dir,3*dir);
    if (mode==='deep') a.s=855;
    if (mode==='null') q.elapsedSec=r.elapsedSec=null;
    if (mode==='negative') q.elapsedSec=r.elapsedSec=-1;
    const before=[...holds];
    run();
    if (mode!=='ok') {assert.deepEqual([...holds],before,mode);continue;}
    assert.deepEqual([...guard.active],[['A','B']]);
    assert.ok(Math.abs(prev.get('A').chainageM-772)<.01);
    assert.ok(Math.abs(holds.get('A')-14)<.001);
    assert.ok(!holds.has('B'));
  }
});

test('首包實報已在視窗外，只在可判序的對向通過站取入口前下界',()=>{
  function check(kind,dir=1,reverse=false,first=false) {
    const {train,actors,guard,reports,holds,prev}=firstReportFixture();
    const pass=t=>({name:String(t),stop:false,arrSec:t,depSec:t});
    const a=train('A',route(1,dir*2,dir*3,4),first?850:650,[pass(830),pass(910),pass(942)],2,{eventSec:830,elapsedSec:150});
    const b=train('B',route(5,-dir*3,-dir*2,6),first?650:850,undefined,0,{eventSec:900,elapsedSec:80});
    if (reverse) actors.reverse();
    if (kind==='stop') a.stops[1].stop=true;
    if (kind==='service') a.stops[2].stop=true;
    if (kind==='upstream') a.stops[1]._plannedDwell=true;
    if (kind==='planned'||kind==='bound') a.stops[2]._plannedDwell=true;
    if (kind==='bound') a.stops[2].depSec=959;
    if (kind==='tie') b.s=a.s;
    if (kind==='near') b.s=a.s+3;
    if (kind==='inside') b.s=960;
    if (kind==='stale') reports.get('A').elapsedSec--;
    if (kind==='third') train('C',a.path,400,undefined,0,{status:1});
    const old=route(20,21);
    const sample=(t,time)=>({physical:true,lat:24,lon:121,dwell:false,
      route:t===a && (time<910 || kind==='missing' && time<930) || t===b && kind==='both' && time===900 ? old : t.path,
      chainageM:t.s-5*(1000-time),stopIndex:t===a?(time<910?0:time<942?1:2):0});
    guard.resolveFirstReport(actors,1000,()=>0,sample,sample,()=>100,reports,holds,prev,t=>t.train);
    return {holds,prev,guard};
  }
  for (const dir of [-1,1]) for (const reverse of [true,false]) for (const first of [true,false]) {
    const {holds,prev,guard}=check('',dir,reverse,first), f=first?'B':'A';
    assert.deepEqual([...guard.active],[[f,first?'A':'B']]);
    assert.ok(Math.abs(prev.get(f).chainageM-415)<.005);
    assert.ok(Math.abs(holds.get(f)-47)<.001);
  }
  assert.ok(Math.abs(check('planned').holds.get('A')-47)<.001);
  for (const kind of ['stop','service','upstream','bound','tie','near','inside','stale','third','missing','both'])
    assert.equal(check(kind).holds.size,0,kind);
});

test('和平無歷史首包只對已重疊的同股通過車採用當輪時戳，不提前使用下一筆誤點',()=>{
  function check(kind,sign,reverse) {
    const now=30300, day='2026-12-18', path=route(...[1,2,3,4,5,6].map(n=>n*sign));
    function train(train,arrSec,depSec,stop) {
      return {train,sys:'tra_sched',_rday:day,stops:[{name:'和仁'},
        {name:'和平',arrSec,depSec,stop},{name:'漢本',arrSec:30600}]};
    }
    const lead=train('405',30237,30237,false), slow=train('4133',29880,30300,true);
    const actors=[lead,slow], holds=new Map(), prev=new Map(), guard=createTrackClearance();
    const obs=new Map([
      ['405',{sta:'7060',day,status:2,delay:1,stopIndex:1,eventSec:30237,elapsedSec:-27}],
      ['4133',{sta:'7060',day,status:2,delay:0,stopIndex:1,eventSec:30300,elapsedSec:-30}]
    ]);
    const r=obs.get('405'),q=obs.get('4133');
    if (kind==='前包') r.anchored=true;
    if (kind==='同站續報') r.repeated=true;
    if (kind==='日期不符') r.day='2026-12-19';
    if (kind==='在站') r.status=1;
    if (kind==='異站') q.sta='7050';
    if (kind==='站序不符') q.stopIndex=0;
    if (kind==='停靠') lead.stops[1].stop=true;
    if (kind==='推定待避') lead.stops[1]._plannedDwell=true;
    if (kind==='不同前站') slow.stops[0].name='其他';
    if (kind==='同站異時') q.elapsedSec=-29;
    if (kind==='秒數越界') {r.elapsedSec=-30;q.elapsedSec=-33;}
    if (kind==='有錄程') lead._crowdV=1;
    if (kind==='有第三車') actors.push(train('3',30200,30400,true));
    if (reverse) actors.reverse();
    const clock=t=>t===lead?60:0, length=t=>t===lead?245.7:160;
    const sample=(t,s)=>({physical:true,route:path,lat:24.298,lon:121.754,
      stopIndex:kind==='跨站' && s>30240 && t===lead ? 2 : 1,dwell:t!==lead,
      chainageM:t===lead?1000+(s-30237)*(kind==='未清尾'?7:30):t===slow?1000:1450});
    const groups=new Map([['線',actors.map(tr=>({tr,key:tr.train}))]]);
    guard(groups,now,0,clock,sample,length,holds,prev,new Set(),120,true);
    const calls=[];
    guard.resolveFirstReport(actors,now,clock,sample,(t,s)=>sample(t,s-clock(t)),length,
      obs,holds,prev,t=>t.train,{late:kind==='逾時首見',pass(t,s){calls.push([t.train,s]);return true;}});
    assert.equal(holds.size,0,kind);
    assert.equal(r.delay,1);
    assert.equal(slow.stops[1].depSec,30300);
    return calls;
  }
  for (const sign of [-1,1]) for (const reverse of [false,true]) {
    assert.deepEqual(check('首開',sign,reverse),[['405',33]]);
    for (const kind of ['前包','同站續報','日期不符','在站','異站','站序不符','停靠','推定待避',
        '不同前站','同站異時','秒數越界','有錄程','有第三車','跨站','未清尾','逾時首見'])
      assert.deepEqual(check(kind,sign,reverse),[],kind);
  }
});


test('開頁重建仍要檢查名冊外第三車先前與當時的占用，不能跨過同股列車',()=>{
  for (const reverse of [false,true]) {
    const {a,at,check}=downstreamPair(reverse);
    const other={sys:'tra_sched',train:'3'};
    const busy=(...positions)=>unsafe=>positions.some(d=>unsafe(at(a.tr.path,d),other));
    assert.equal(check(),true);
    assert.equal(check(null,2,busy(120,1720)),true);
    assert.equal(check(null,2,busy(120,1400)),false);
    assert.equal(check(null,2,busy(1400,1720)),false);
    assert.equal(check(null,2,busy(1030,1720)),false);
    assert.equal(check(null,2,busy(120,1634.9)),false);
    assert.equal(check(null,2,busy(120,1635.1)),true);
  }
});

test('潮州對向首開只消除同一站增報一分又恢復原值留下的平滑差',()=>{
  function check(mode,sign,reverse) {
    const now=62160, day='2026-12-18', sys='tra_sched';
    const make=(train,delay,stops)=>({train,delay,stops,_rday:day,sys});
    const a=make('3073',9,[{name:'潮州',depSec:61440,stop:true},{name:'崁頂',depSec:61740}]);
    const b=make('6672',6,[{name:'崁頂',depSec:61720,stop:false},{name:'潮州',depSec:61873.57,stop:false}]);
    const c=make('3',0,a.stops), roster=[a,b], contacts=new Set([a]);
    const forward=route(...[1,2,3,4].map(x=>x*sign)), opposite=route(...[4,3,2,1].map(x=>-x*sign));
    const row=(tr,i)=>({day,status:2,sta:'5050',stopIndex:i,delay:tr.delay,
      eventSec:tr.stops[i].depSec,elapsedSec:now-30-tr.delay*60-tr.stops[i].depSec});
    const obs=new Map([[a.train,row(a,0)],[b.train,row(b,1)]]);
    const frames=[0,1,0].map(d=>({trains:roster.map(t=>({no:t.train,status:2,sta:'5050',delay:t.delay+d}))}));
    if (mode==='增報不相同') frames[1].trains[0].delay=9;
    if (mode==='早一輪已不同站') frames[0].trains[1].sta='5070';
    if (mode==='缺班') frames[1].trains.pop();
    if (mode==='重複列') frames[0].trains.push(frames[0].trains[0]);
    if (mode==='過期') obs.get(a.train).elapsedSec-=125;
    if (mode==='他日') obs.get(a.train).day='2026-12-17';
    if (mode==='有回報') a._crowdV=1;
    if (mode==='未離站') obs.get(a.train).status=1;
    if (mode==='同為停站車') b.stops[1].stop=true;
    if (mode==='兩班都重建') contacts.add(b);
    if (mode==='第三車') roster.push(c);
    if (reverse) roster.reverse();
    const raw=mode==='淨空未達35m'?1194.99:mode==='淨空超過35m'?1195.01:1300;
    const old=mode==='還沒錯身'?999:mode==='已經清尾'?1161:1005;
    const clock=t=>t===a?584:t.delay*60, length=()=>160;
    const at=(t,time)=>({physical:true,lat:22.529,lon:120.53,stopIndex:0,dwell:false,
      route:t===b && mode!=='同向'?opposite:forward,chainageM:t===a?(time===61620?raw:old):t===b?1000:1230});
    const holds=new Map(),guard=createTrackClearance();
    guard(new Map([['線',roster.map(tr=>({tr,key:tr.train}))]]),now,0,clock,at,length,holds,new Map(),new Set(),120,true);
    const result=guard.openingLag?.(a,now,frames,obs,contacts,roster,at,t=>at(t,now-clock(t)),length);
    assert.equal(holds.size,0);
    assert.equal(obs.get(a.train).delay,9);
    return result?.chainageM;
  }
  for (const sign of [-1,1]) for (const reverse of [false,true]) {
    assert.equal(check('當輪實報',sign,reverse),1300);
    assert.equal(check('淨空超過35m',sign,reverse),1195.01);
    for(const mode of ['增報不相同','早一輪已不同站','缺班','重複列','過期','他日','有回報','未離站',
        '同為停站車','兩班都重建','第三車','淨空未達35m','還沒錯身','已經清尾','同向'])
      assert.equal(check(mode,sign,reverse),undefined,mode);
  }
});

test('首開豐富以已過苗栗的通過車車尾重算進站位置，原始站序與到離完全不動',()=>{
  function run(mode,sign,reverse) {
    const day='2026-12-18', now=67200;
    const path=route(...Array.from({length:12},(_,i)=>(i+1)*sign));
    const train=(train,stops)=>({train,sys:'tra_sched',_rday:day,stops:stops.map(
      ([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:arrSec!==depSec}))});
    const f=train('2234',[['銅鑼',65640,65700],['南勢',65910,65940],['苗栗',66240,66420],
      ['豐富',66630,66660],['造橋',66930,66960]]);
    const a=train('136',[['南勢',66839],['苗栗',67065],['豐富',67202],['造橋',67404]]);
    const actors=[a,f], obs=new Map([
      ['2234',{day,status:2,sta:'3180',delay:9,stopIndex:0,eventSec:65700,elapsedSec:930}],
      ['136',{day,status:2,sta:'3160',delay:0,stopIndex:1,eventSec:67065,elapsedSec:105}]
    ]);
    const r=obs.get('136'), q=obs.get('2234');
    if(mode==='前包') r.anchored=true;
    if(mode==='同站續報') q.repeated=true;
    if(mode==='後站') q.stopIndex=2;
    if(mode==='異日') r.day='2026-12-19';
    if(mode==='在站') q.status=1;
    if(mode==='不同輪') q.elapsedSec--;
    if(mode==='過舊') {q.elapsedSec-=125;r.elapsedSec-=125;}
    if(mode==='未來') {q.elapsedSec+=31;r.elapsedSec+=31;}
    if(mode==='不同前站') a.stops[1].name='別站';
    if(mode==='合流不全') f.offset=35;
    if(mode==='待避') f.stops[2]._plannedDwell=true;
    if(mode==='快車辦客') a.stops[2].stop=true;
    if(mode==='前車落後') a.stops[3].arrSec+=120;
    if(mode==='有錄程') f._crowdV=1;
    if(mode==='新位置被占用') actors.push(train('3',[['苗栗',66240],['豐富',67300]]));
    if(reverse)actors.reverse();
    // 先行者以 30m/s 通過，車長合計一半 202.85m，另留 35m。
    const clock=t=>t===f?540:0,length=t=>t===a?245.7:160;
    const pos=(t,s)=>({physical:true,route:path,lat:24.6,lon:120.82,
      stopIndex:t===a?1:t===f?s<66630?2:3:0,dwell:t===f && s>=66630,
      chainageM:500+(t===a?30*(s-67065):t===f?Math.min(4110,(s-66420)*4110/210)+(t.offset||0):2487)});
    const guard=createTrackClearance(), holds=new Map(), prev=new Map(), calls=[];
    const groups=new Map([['線',actors.map(tr=>({tr,key:tr.train}))]]);
    guard(groups,now,0,clock,pos,length,holds,prev,new Set(),120,true);
    const before=JSON.stringify([actors,[...obs]]);
    guard.resolveFirstReport(actors,now,clock,pos,(t,s)=>pos(t,s-clock(t)),length,
      obs,holds,prev,t=>t.train,{late:mode==='逾時首見',estimate(t,row,shift){
        assert.equal(t,f);assert.equal(row,q);calls.push(shift);return true;
      }});
    assert.equal(JSON.stringify([actors,[...obs]]),before);
    assert.equal(holds.size,0);
    return calls;
  }
  for (const sign of [-1,1]) for (const reverse of [false,true]) {
    const calls=run('首開',sign,reverse);
    assert.equal(calls.length,1);
    const bound=67065+237.85/30-66420;
    assert.ok(calls[0]>=bound && calls[0]<bound+.003);
    for(const mode of ['前包','同站續報','後站','異日','在站','不同輪','過舊','未來','不同前站','待避',
        '合流不全','快車辦客','前車落後','有錄程','新位置被占用','逾時首見'])
      assert.deepEqual(run(mode,sign,reverse),[],mode);
  }
});

test('下游校正遇到同站連續增報，只在兩車均已證實並淨空時一併校回',()=>{
  function run(which,sign,reverse) {
    const day='2026-12-20',now=56220,road=(...ids)=>route(...ids.map(id=>sign*id));
    const actor=(train,stops,path)=>({tr:{train,sys:'tra_sched',_rday:day,stops,path},key:'tra_sched:'+train,h:0});
    const stops=['四城','礁溪','頂埔','頭城','外澳'].map((name,i)=>({name,stop:i===4,arrSec:56099,depSec:56099}));
    const through=actor('273',stops,road(1,2,3,4)),owner=actor('4187',stops.slice(),road(5,2,6,7));
    through.tr.path.nodeIds=[1,20,30,40,50];
    owner.tr.path.nodeIds=[5,20,30,60,70];
    const way=road(8,9,10,11,12,13,14,15,16,17,18);
    const peer=actor('4191',[{name:'頭城',stop:true,arrSec:55560,depSec:55620},{name:'外澳'}],way);
    const third=actor('6099',[],road(19,20)),actors=[through,owner,peer,third];
    const p=(route,chainageM,stopIndex=0)=>({route,chainageM,stopIndex,physical:true,lat:24,lon:121});
    if(reverse)actors.reverse();
    const roster=actors.map(v=>v.tr),obs=new Map([
      ['273',{day,status:2,sta:'7230',stopIndex:3,advance:true,anchored:true,delay:0,eventSec:56099,elapsedSec:91}],
      ['4187',{day,status:2,sta:'7200',stopIndex:0,repeated:true,eventSec:55290,elapsedSec:120,delay:13}],
      ['4191',{day,status:2,sta:'7230',stopIndex:0,steadyClock:true,advancingDelay:true,repeated:true,delay:9,eventSec:55620,elapsedSec:30}]
    ]);
    const q=obs.get('4191');
    if(which==='過期')q.elapsedSec--;
    if(which==='不同輪')q.delay--;
    if(which==='同分'){q.eventSec--;q.elapsedSec++;peer.tr.stops[0].depSec--;}
    if(which==='單次')q.steadyClock=false;
    if(which==='轉站')q.repeated=false;
    if(which==='在站')q.status=1;
    if(which==='前夜')peer.tr.stops._prevNight=true;
    if(which==='錄程')peer.tr._crowdV=1;
    if(which==='推算停站')peer.tr.stops[0]._plannedDwell=true;
    if(which==='不同方向')peer.tr.stops[1].name='頂埔';
    if(which==='前幀第三車')third.tr.path=way;
    if(which==='同股')way.edges.splice(8,2,...road(2,3).edges);
    const sample=(tr,t)=>tr===through.tr?p(tr.path,599+(t-now+2)*31):
      tr===owner.tr?p(tr.path,815):tr===third.tr?p(tr.path,3700):
      p(way,t<=now-540?(which==='車尾不足'?4215:3282):4971);
    const current=t=>t===third.tr && which==='當幀第三車'?p(way,3700):
      t===third.tr && which==='對向第三車'?p(road(-15,-14,-13),650):sample(t,now);
    const guard=createTrackClearance(),holds=new Map(),prev=new Map(),length=()=>200;
    for(const t of [now-2,now-1])
      guard(new Map([['line',actors]]),t,t-now+2,()=>0,sample,length,holds,prev,new Set(),120,true);
    assert.equal(guard.active.get(through.key),owner.key,which);
    const target=p(way,4449,3);
    if(which==='同步')assert.ok(guard.canReanchor(through.tr,target,now,roster,sample,length,obs,current));
    const snap=JSON.stringify([roster,[...holds],[...obs],[...guard.active]]);
    const hit=guard.pairedDeparture(through.tr,target,now,roster,sample,length,obs,current);
    assert.equal(JSON.stringify([roster,[...holds],[...obs],[...guard.active]]),snap);
    return hit?.train;
  }
  for(const sign of [-1,1])for(const reverse of [false,true]){
    assert.equal(run('同步',sign,reverse),'4191');
    for(const mode of ['過期','不同輪','同分','單次','轉站','在站','前夜','錄程','推算停站',
        '不同方向','前幀第三車','當幀第三車','對向第三車','同股','車尾不足'])
      assert.equal(run(mode,sign,reverse),undefined,mode);
  }
});

test('首幀恰進站且通過車已在前，只按同輪實報和同向車身校正進站位置',()=>{
  function check(mode,sign,reverse) {
    const day='2026-12-18', now=80220, route1=route(sign,2*sign,3*sign,4*sign,5*sign);
    const train=(train,stops)=>({train,sys:'tra_sched',_rday:day,stops:stops.map(
      ([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:arrSec!==depSec}))});
    const f=train('3267',[['高雄',79920,79980],['民族',80100,80130],['科工館',80220,80280]]);
    const a=train('5181',[['美術館',79410],['鼓山',79479],['三塊厝',79621],
      ['高雄',79800,79950],['民族',80033],['科工館',80086]]);
    const actors=[a,f], obs=new Map([
      [f.train,{day,status:2,sta:'4400',delay:2,stopIndex:0,eventSec:79980,elapsedSec:30}],
      [a.train,{day,status:2,sta:'4370',delay:3,stopIndex:0,eventSec:79410,elapsedSec:540}]
    ]);
    const r=obs.get(a.train),q=obs.get(f.train);
    if(mode==='舊報')q.repeated=true;
    if(mode==='不同輪')r.elapsedSec--;
    if(mode==='異日')r.day='2026-12-17';
    if(mode==='前夜')f.stops._prevNight=true;
    if(mode==='缺列')obs.delete(a.train);
    if(mode==='在站')q.status=1;
    if(mode==='已停')f.stops[1].arrSec--;
    if(mode==='待避')a.stops[4]._plannedDwell=true;
    if(mode==='停站')a.stops[4].stop=true;
    if(mode==='不同前站')a.stops[3].name='分支';
    if(mode==='不同後站')a.stops[5].name='支線';
    if(mode==='越過辦客站')a.stops[2].stop=true;
    if(mode==='有錄程')f._crowdV=1;
    if(mode==='超過時差'){q.elapsedSec=10;r.elapsedSec-=20;a.stops[3].depSec-=20;}
    if(mode==='第三車')actors.push(train('3',[['高雄',79780,79800],['民族',80220]]));
    if(reverse)actors.reverse();
    const shift=t=>t===f?120:t===a?180:0, length=t=>t===a?274.8:160;
    const pos=(t,s)=>({physical:true,route:route1,lat:22.6387,lon:120.3151,
      stopIndex:t===a?4:t===f?(s<80100?0:1):0,dwell:t===f && s>=80100,
      chainageM:t===a?(mode==='通過車在後'?1400:1748.5):t===f?1600+(s-80100)*5:1380});
    const guard=createTrackClearance(),holds=new Map(),prev=new Map(),calls=[];
    guard(new Map([['線',actors.map(tr=>({tr,key:tr.train}))]]),now,0,shift,pos,length,holds,prev,new Set(),120,true);
    const before=JSON.stringify([actors,[...obs]]);
    guard.resolveFirstReport(actors,now,shift,pos,(t,s)=>pos(t,s-shift(t)),length,
      obs,holds,prev,t=>t.train,{late:mode==='逾時首見',approach(t,d){assert.equal(t,f);calls.push(d);return true;}});
    assert.equal(JSON.stringify([actors,[...obs]]),before);
    assert.equal(holds.size,0);
    return calls;
  }
  for (const sign of [-1,1]) for (const reverse of [false,true]) {
    const ok=check('首開',sign,reverse);
    assert.equal(ok.length,1);
    assert.ok(Math.abs(ok[0]-120-(137.4+80+35-148.5)/5)<.001);
    for(const mode of ['舊報','不同輪','異日','前夜','缺列','在站','已停','待避','停站','不同前站','不同後站',
        '越過辦客站','有錄程','超過時差','第三車','通過車在後','逾時首見'])
      assert.deepEqual(check(mode,sign,reverse),[],mode);
  }
});

test('單線兩端實報升分，獨立納入仍占岔的前車，已清尾或短缺實報則不採用',()=>{
  for(const sign of [1,-1]) for(const reverse of [false,true]) for(const mode of ['同段','改站','有乘客','缺值','已清尾','站序不同','未增報','轉支線','重複']) {
    const day='2026-12-19', obs=new Map(), prior=[];
    function train(train,path,s,from,to,elapsed,delay) {
      const t={sys:'tra_sched',train,_rday:day,stops:[{name:from,depSec:600},{name:to}],
        p:{physical:true,lat:23,lon:120,route:route(...path.map(n=>sign*n)),chainageM:s,stopIndex:0}};
      const row={sta:from,status:2,stopIndex:0,day,eventSec:600,elapsedSec:elapsed,delay};
      obs.set(train,row);
      if (train!=='C' || mode!=='缺值') prior.push({no:train,sta:from,status:2,delay:train==='A' && mode!=='未增報'?delay-1:delay});
      return t;
    }
    const a=train('A',[1,2,3,4],650,'南','北',90,1);
    const b=train('B',[5,-3,-2,6],700,'北','南',250,7);
    const c=train('C',[7,-3,-2,8],mode==='已清尾'?1560:1490,'北','南',460,6);
    if(mode==='有乘客') c._crowdV=1;
    if(mode==='改站') prior.at(-1).sta='別站';
    if(mode==='站序不同') obs.get('C').stopIndex=1;
    if(mode==='轉支線') c.stops[1].name='支線';
    if(mode==='重複') prior.push(prior.at(-1));
    const contacts=initialContacts(reverse?[c,b,a]:[a,b,c],t=>t.p,()=>100,obs,prior);
    assert.equal(contacts.size,mode==='同段'?3:2,mode);
    assert.ok(contacts.has(a) && contacts.has(b));
  }
});

test('同一站續報重查仍須保留連續共線車序與前後幀淨空',()=>{
  for (const reverse of [true,false]) for (const common of [true,false]) {
    const {a,at,check,obs}=downstreamPair(reverse,5,common);
    Object.assign(obs.get('1'),{advance:false,repeated:true});
    assert.equal(check(),false);
    assert.equal(check(null,2,null,true),!common);
    assert.equal(check(null,2,()=>true,true),false);
    assert.equal(check(at(a.tr.path,1400),2,null,true),false);
  }
});

test('前車連續增報、後車回收一分內誤點，只在新報站確有兩股並已再次合流才解除舊保護',()=>{
  function check(mode,sign,reverse) {
    const now=43740,day='2026-12-14',sys='tra_sched';
    const train=(train,nodes,edges,list)=>{
      const path=route(...edges.map(e=>sign*e));
      path.nodeIds=nodes;
      const stops=list.map(([name,arrSec,depSec=arrSec])=>({name,arrSec,depSec,stop:depSec!==arrSec}));
      return {tr:{sys,train,stops,path,_rday:day},key:sys+':'+train,h:0};
    };
    const a=train('116',[1,20,30,40,50,60,70],[1,2,3,4,5,6],
      [['臺中',42480,42600],['精武',42713],['太原',42789]]);
    const b=train('2613',[9,20,30,80,50,60,70],[9,2,7,8,5,6],
      [['臺中',43200,43320],['精武',43470,43500],['太原',43680,44040]]);
    const roster=[a,b];
    if(reverse)roster.reverse();
    const from={day,advance:true,anchored:true,status:2,sta:'3280',stopIndex:2,delay:14,eventSec:42789,elapsedSec:61};
    const other={day,repeated:true,steadyClock:true,advancingDelay:true,status:2,sta:'3300',
      stopIndex:0,delay:5,eventSec:43320,elapsedSec:70};
    const obs=new Map([['116',from],['2613',other]]);
    if(mode==='舊資料')other.elapsedSec--;
    if(mode==='單次')other.steadyClock=false;
    if(mode==='換站')other.repeated=false;
    if(mode==='同站')from.sta=other.sta;
    if(mode==='在站')other.status=1;
    if(mode==='隔日')other.day='2026-12-13';
    if(mode==='錄程')b.tr._crowdV=1;
    if(mode==='中途停靠')a.tr.stops[1].stop=true;
    if(mode==='異名')b.tr.stops[1].name='支線';
    if(mode==='推算停站')b.tr.stops[2]._plannedDwell=true;
    if(mode==='虛擬站點')a.tr.path.nodeIds[3]='estimated:station';
    if(mode==='同股')b.tr.path.nodeIds[3]=40;
    if(mode==='無再合流')b.tr.path.edges.splice(4,2,...route(41*sign,42*sign).edges);
    if(mode==='分支錯向')b.tr.path.edges.splice(4,2,...route(-5*sign,-6*sign).edges);
    if(mode==='月台不夠長')a.tr.path.path.d[3]=1134;
    const pos=(t,d,i)=>({physical:true,route:t.path,stopIndex:i,chainageM:d,lat:24,lon:121});
    const at=(t,sec)=>sec===t.stops[2].arrSec?pos(t,t.path.path.d[3],2):
      t===a.tr?pos(t,599+(sec-now+2)*31,0):pos(t,815,1);
    const guard=createTrackClearance(),holds=new Map(),prev=new Map(),length=()=>200;
    for(const t of [now-2,now-1])
      guard(new Map([['line',roster]]),t,t-now+2,()=>0,at,length,holds,prev,new Set(),120,true);
    assert.equal(guard.active.get(a.key),b.key);
    const extra={sys,train:'第三車'};
    const current=t=>t===extra?(mode==='第三車'?pos(a.tr,2380,2):null):at(t,now-1);
    const snap=JSON.stringify([roster,[...holds],[...obs],[...guard.active]]);
    const result=guard.canReanchor(a.tr,pos(a.tr,mode==='未清尾'?2134:2400,2),now,[...roster.map(t=>t.tr),extra],
      at,length,obs,current,null,mode!=='原判準');
    assert.equal(JSON.stringify([roster,[...holds],[...obs],[...guard.active]]),snap);
    return result;
  }
  for(const sign of [-1,1])for(const reverse of [true,false]) {
    assert.equal(check('兩股',sign,reverse),true);
    for(const mode of ['原判準','舊資料','單次','換站','同站','在站','隔日','錄程','中途停靠',
        '異名','推算停站','虛擬站點','同股','無再合流','分支錯向','月台不夠長','第三車','未清尾'])
      assert.equal(check(mode,sign,reverse),false,mode);
  }
});

test('南靖當輪已報通過，僅當中股可容整列、落點已清尾、第三車不在校正區間才釋放',()=>{
  function check(mode,sign,reverse) {
    const now=46260,day='2026-12-17',sys='tra_sched';
    function make(train,st){
      return {tr:{sys,train,_rday:day,stops:st.map(([name,arrSec,depSec=arrSec])=>({
        name,arrSec,depSec,stop:arrSec!==depSec}))},key:sys+':'+train,h:0};
    }
    const a=make('115',[['嘉義',45660,45780],['水上',46028],['南靖',46113]]);
    const b=make('3197',[['嘉義',45300,45420],['水上',45720,45750],['南靖',45960,46260]]);
    const roster=[a,b];
    if (reverse) roster.reverse();
    const start='nlsc-1221-nanjing-xo-in:a',out='nlsc-1221-nanjing-xo-out:b';
    const mk=(ids,nodes)=>({...route(...ids.map(e=>e*sign)),nodeIds:nodes});
    const common=mk([1,2,3,4,5,6,7,8],[0,1,2,3,start,'main',out,7,8]);
    const visible=mk([1,2,3,4,5],[0,1,2,3,start,'main']);
    const main=mk([4,5,6,7,8],[3,start,'main',out,7,8]);
    const side=mk([4,12,13,7,8],[3,start,'3285339262',out,7,8]);
    const obs=new Map([['115',{day,sta:'4100',advance:true,anchored:true,status:2,stopIndex:2,
      eventSec:46113,delay:1,elapsedSec:46}],['3197',{day,sta:'4080',repeated:true,status:2,
      stopIndex:0,eventSec:45420,delay:13,elapsedSec:19}]]);
    if(mode==='舊資料')obs.get('3197').elapsedSec++;
    if(mode==='另一站')obs.get('3197').sta='4060';
    if(mode==='停靠')a.tr.stops[1].stop=true;
    if(mode==='預排')b.tr.stops[2]._plannedDwell=true;
    if(mode==='北端太短')side.path.d[2]=635;
    if(mode==='南端太短')side.path.d[2]=1365;
    if(mode==='正線太短')main.path.d[2]=1365;
    if(mode==='未分流')side.edges.splice(1,2,...main.edges.slice(1,3));
    if(mode==='反向')side.edges.splice(3,2,...route(-7*sign,-8*sign).edges);
    const pos=(path,x,index=0)=>({route:path,physical:true,lat:23.4,lon:120.4,chainageM:x,stopIndex:index});
    const at=(t,sec)=>t===a.tr?pos(common,599+(sec-now+2)*31):sec===45960?pos(main,main.path.d[2],2):pos(visible,815);
    const guard=createTrackClearance(),holds=new Map(),prev=new Map(),length=()=>200;
    for (const s of [now-2,now-1]) guard(new Map([['line',roster]]),s,s-now+2,()=>0,at,length,holds,prev,new Set(),120,true);
    assert.equal(guard.active.get(a.key),b.key);
    const extra={sys,train:'第三車'};
    const here=t=>t!==extra?at(t,now-1):mode==='另車側線'?pos(side,1050,2):mode==='另車上游'?pos(common,1280):null;
    return guard.canReanchor(a.tr,pos(side,mode==='未清尾'?1635:1860,2),now,[a.tr,b.tr,extra],
      at,length,obs,here,null,false,false,mode!=='原進路');
  }
  for(const sign of [1,-1])for(const reverse of [true,false]){
    assert.equal(check('成功',sign,reverse),true);
    for(const mode of ['舊資料','另一站','停靠','預排','北端太短','南端太短','正線太短','未分流',
      '反向','另車側線','另車上游','未清尾','原進路']) assert.equal(check(mode,sign,reverse),false,mode);
  }
});
