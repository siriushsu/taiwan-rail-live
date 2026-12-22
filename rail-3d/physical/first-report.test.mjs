import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrackClearance} from './track-clearance.js';

const now=36000,day='2026-12-18';
const stop=(name,t,stop=true)=>({name,arrSec:t,depSec:t,stop});
function exercise(mode,flag='') {
 const pass=mode==='pass', late=mode==='late',through=pass||late;
 const edge=(id,reverse=false)=>({edgeId:id,a:reverse?1:0,b:reverse?0:1});
 const route=(name,reverse)=>({id:name,path:{d:[0,110,1110,1220]},edges:[edge(name+'head'),edge('single',reverse),edge(name+'tail')]});
 const aPath=route('a',flag==='reverse'),bPath=route('b',flag!=='reverse');
 const line=(train,stops)=>({train,stops,sys:'tra_sched',_rday:day});
 const first=now-600, anchor=first+120;
 const a=line('a',through?[stop('平',first-80,false),stop('志',anchor,false),stop('終',late?now-100:now+2000)]:[stop('始',first-600),stop('二',first-500),stop('源',first-240),stop('濁',first+300)]);
 const b=line('b',[stop('前',now-2000),stop(through?'志':'濁',now-90),stop(through?'平':'源',now+220)]);
 const c=line('c',[stop('同',first-1200)]);
 const obs=new Map([['a',{day,sta:'1',stopIndex:1,status:2,delay:10,eventSec:through?anchor:first-500,elapsedSec:through?-150:470}]]);
 if(through)obs.set('b',{day,sta:'1',stopIndex:1,status:2,delay:0,eventSec:now-90,elapsedSec:60});
 if(flag==='crowd')a._crowdV={};
 if(flag==='stale')obs.get('a').day='2026-12-15';
 if(flag==='platform')obs.get('a').status=1;
 if(flag==='negative')obs.get('a').elapsedSec=-50;
 if(flag==='repeated')obs.get('a').repeated=true;
 if(flag==='different')obs.get('b').sta='2';
 if(flag==='missed')a.stops[0].stop=true;
 if(flag==='planned')a.stops[0]._plannedDwell=true;
 if(flag==='older')a.stops.at(-1).arrSec=now+1200;
 if(flag==='nonstop')b.stops[1].stop=false;
 if(flag==='other')b.stops[2].name='歧路';
 if(flag==='old')b.stops._prevNight=true;
 if(flag==='empty')obs.delete('a');
 const tr=flag==='third'?[a,b,c]:[a,b], holds=new Map(),previous=new Map(),touched=[];
 const key=t=>t.train, delay=t=>t===a?600:0;
 const posAt=(t,time)=>{
  let s=0,i=1,r=bPath;
  if(t===a) {
    r=aPath;
    if(through){s=time>=anchor?1070:320;i=time>=anchor?1:0;}
    else{s=(time-first+500)*1.5;i=time>first-240?2:1;}
  }else if(t===b){s=(time-now+90)*3;}
  else {r=through?aPath:bPath;s=through?680:55;i=0;}
  return {physical:true,lat:23,lon:121,chainageM:s,route:r,dwell:false,stopIndex:i};
 };
 const cur=(t,time)=>posAt(t,time-delay(t));
 const groups=new Map([['x',tr.map(t=>({tr:t,key:t.train,h:0,pinned:false}))]]);
 const g=createTrackClearance(),length=()=>40;
 function tick(sec,dt){g(groups,sec,dt,delay,posAt,length,holds,previous,new Set(),120,true,null,obs);}
 if(flag==='continuing')tick(now-1,0);
 tick(now,flag==='continuing'?1:0);
 const before=JSON.stringify([...obs]);
 g.resolveFirstReport(tr,now,delay,posAt,cur,length,obs,holds,previous,key,{late,missing:()=>flag!=='carry',pass:(t,d)=>{touched.push([t.train,d]);return true}});
 assert.equal(JSON.stringify([...obs]),before);
 return {holds,touched};
}
for(const f of ['','reverse']) {
 test('只用當輪進路，未報車退至原停靠站出站端 '+f,()=>{const v=exercise('absent',f);assert.equal(v.holds.size,1);assert.ok(Math.abs(v.holds.get('b')-(90-55/3))<.001);});
 for(const mode of ['pass','late'])test('首次對齊通過站 '+mode+f,()=>assert.deepEqual(exercise(mode,f).touched,[['a',480]]));
}
for(const f of ['crowd','stale','platform','negative','nonstop','other','old','empty','carry','third'])
 test('未報車應保留原計算 '+f,()=>assert.equal(exercise('absent',f).holds.size,0));
for(const f of ['crowd','stale','platform','repeated','different','missed','planned','third','empty','continuing','older'])
 test('有連續位置、停靠或資料不足時不前推 '+f,()=>assert.equal(exercise('late',f).touched.length,0));

// 首包一班缺報，對向已報本站通過。用不同方向與名冊順序驗證入口前的車頭位置。
function throughAndMissing(flag) {
 const route=(id,reverse)=>{
  const edge=(edgeId,r=false)=>({edgeId,a:r?1:0,b:r?0:1});
  return {id,path:{d:[0,110,1110,1220]},edges:[edge(id+'in'),edge('main',reverse),edge(id+'out')]};
 };
 const tr=(train,stops)=>({train,stops,sys:'tra_sched',_rday:day});
 const event=now-700, dep=now-(flag==='同時'?107:flag==='先進'?115:90);
 const a=tr('a',[stop('前站',event-120),stop('甲',event,false),stop('乙',event+300,false)]);
 const b=tr('b',[stop('前站',dep-120),stop('乙',dep),stop('甲',dep+420)]);
 const c=tr('c',[stop('前站',dep-200)]);
 const row={day,sta:'A',stopIndex:1,status:2,delay:10,eventSec:event,elapsedSec:70};
 if(flag==='停靠')a.stops[1].stop=true;
 if(flag==='待避')a.stops[2]._plannedDwell=true;
 if(flag==='異站')b.stops[2].name='另站';
 if(flag==='過期')row.elapsedSec=110;
 if(flag==='異日')row.day='2026-12-17';
 if(flag==='時間不合')row.eventSec++;
 if(flag==='重報')row.repeated=true;
 if(flag==='在站')row.status=1;
 if(flag==='定位')b._crowdV={};
 const rev=flag==='反向',pa=route('a',rev),pb=route('b',!rev);
 const actors=flag==='第三車'?[a,b,c]:flag==='倒序'?[b,a]:[a,b];
 const obs=new Map([['a',row]]),holds=new Map(),prev=new Map(),key=t=>t.train;
 const original=JSON.stringify([actors,row]),delay=t=>t===a?600:0;
 const pos=(t,s)=>({physical:true,lat:24,lon:120,route:t===a?pa:pb,dwell:false,stopIndex:t===c?0:1,
  chainageM:t===a?(s-event)*(flag==='已相遇'?9.5:4):t===b?(s-dep)*3:55});
 const g=createTrackClearance(),groups=new Map([['x',actors.map(tr=>({tr,key:key(tr),h:0,pinned:flag==='固定'&&tr===b}))]]);
 const tick=(s,dt)=>g(groups,s,dt,delay,pos,()=>40,holds,prev,new Set(),120,true,null,obs);
 if(flag==='連續')tick(now-1,0);
 tick(now,flag==='連續'?1:0);
 g.resolveFirstReport(actors,now,delay,pos,(t,s)=>pos(t,s-delay(t)),()=>40,obs,holds,prev,key,
   {late:flag==='晚報',missing:t=>t===b&&flag!=='沿用'});
 assert.equal(JSON.stringify([actors,row]),original);
 assert.ok(!holds.has('a'));
 if(['首開','反向','倒序'].includes(flag)) {
  assert.equal(holds.size,1);
  assert.ok(Math.abs(holds.get('b')-(90-55/3))<.001);
  assert.ok(Math.abs(prev.get('b').chainageM+20+35-110)<.001);
  assert.equal(g.active.get('b'),'a');
 } else assert.equal(holds.size,0);
}
for(const f of ['首開','反向','倒序','先進','同時','已相遇','異站','停靠','待避','異日','過期','重報','時間不合','在站','連續','晚報','固定','定位','沿用','第三車'])
 test('首包對向通過與缺報車 '+f,()=>throughAndMissing(f));

function passOnOpening(flag='',reverse=false,swap=false) {
  const line=(train,stops)=>({train,stops,sys:'tra_sched',_rday:day});
  const a=line('通過',[stop('甲',now-320),stop('乙',now-63,false),stop('丙',now+100)]);
  const b=line('停靠',[stop('甲',now-680),{...stop('乙',now),arrSec:now-420},stop('丙',now+300)]);
  const c=line('第三車',[stop('乙',now-500)]);
  const r={day,sta:'2',status:2,stopIndex:1,delay:1,eventSec:now-63,elapsedSec:-27};
  const q={day,sta:'2',status:2,stopIndex:1,delay:0,eventSec:now,elapsedSec:-30};
  const skew=flag==='skew'?30:0;
  if (skew) {b.stops[1].depSec=q.eventSec=now-skew;q.elapsedSec=0;}
  const obs=new Map([[a.train,r],[b.train,q]]),tr=swap?[b,a]:[a,b];
  if (flag==='missing') obs.delete(b.train);
  if (flag==='different') q.sta='3';
  if (flag==='branch') b.stops[2].name='岔';
  if (flag==='otherDay') q.day='前日';
  if (flag==='pinned') q.status=1;
  if (flag==='otherPoll') q.elapsedSec++;
  if (flag==='otherEvent') q.eventSec--;
  if (flag==='repeated') r.repeated=true;
  if (flag==='planned') a.stops[1]._plannedDwell=true;
  if (flag==='nonpass') a.stops[1].stop=true;
  if (flag==='noEvidence') {r.elapsedSec=0;q.elapsedSec=-3;}
  if (flag==='over') {r.elapsedSec=-30;q.elapsedSec=-33;}
  if (flag==='early') b.stops[1].arrSec=now-30;
  const route=(id,rev)=>({path:{d:[0,1800]},edges:[{edgeId:id,a:rev?1:0,b:rev?0:1}]});
  const ra=route(1,reverse),rb=route(1,flag==='opposite'?!reverse:reverse);
  const rc=route(flag==='parallel'?2:1,flag==='oncoming'?!reverse:reverse);
  if (['middle','oncoming','target','parallel'].includes(flag)) tr.push(c);
  let shift=60;
  const delay=t=>t===a?shift:t===b?skew:0;
  const pos=(t,s)=>({physical:true,lat:24,lon:121,stopIndex:t===c?0:1,
    route:t===a?ra:t===b?rb:rc,dwell:t===b && s<=b.stops[1].depSec,
    chainageM:t===a?(flag==='behind'?420:500)+(s-(now-63))*20:
      t===b?500+Math.max(0,s-b.stops[1].depSec)*3:flag==='target'?1110:flag==='oncoming'?980:820});
  const key=t=>t.train,holds=new Map(),previous=new Map(),guard=createTrackClearance(),length=()=>80;
  const cur=(t,s)=>pos(t,s-delay(t)-(holds.get(key(t))||0));
  function tick(sec,dt) {
    const groups=new Map([['x',tr.map(t=>({tr:t,key:key(t),h:holds.get(key(t))||0,pinned:false}))]]);
    guard(groups,sec,dt,delay,pos,length,holds,previous,new Set(),120,true,null,obs);
  }
  if (flag==='continuous') tick(now-1,0);
  tick(now,flag==='continuous'?1:0);
  const before=JSON.stringify([...obs]),calls=[];
  guard.resolveFirstReport(tr,now,delay,pos,cur,length,obs,holds,previous,key,{
    late:false,missing:()=>false,pass(t,d){calls.push([t.train,d]);if (flag==='reject') return false;shift=d;return true;}
  });
  assert.equal(JSON.stringify([...obs]),before);
  if (flag==='reject') {
    assert.deepEqual(calls,[['通過',33]]);
    assert.equal(shift,60); assert.equal(holds.size,0);
    return [];
  }
  if (shift!==60) {
    let x=cur(a,now).chainageM,y=cur(b,now).chainageM;
    assert.equal(x,1100); assert.equal(y,500);
    for (let k=1;k<=36;k++) {
      shift=Math.min(60,shift+.75);
      tick(now+k,1);
      const u=cur(a,now+k).chainageM,v=cur(b,now+k).chainageM;
      assert.ok(u>=x && v>=y && u-v>=88);
      x=u; y=v;
    }
  }
  return calls;
}
test('首包同站同向已報通過，僅修回來源可證明的 27 秒，接續校時不倒退',()=>{
  for (const dir of [true,false]) for (const swap of [true,false])
    for (const k of ['','parallel']) assert.deepEqual(passOnOpening(k,dir,swap),[['通過',33]]);
});
test('通過車不得越過第三車，異輪、異線或無通過證據時不做首包校正',()=>{
  for (const k of ['middle','oncoming','target','missing','different','branch','opposite','otherDay',
      'pinned','otherPoll','otherEvent','repeated','planned','nonpass','noEvidence','over','early','behind','continuous','skew','reject'])
    assert.deepEqual(passOnOpening(k),[],k);
});

function openingPassPair(flag){
  const now=75300,day='2026-12-15';
  const station=(name,arrSec,depSec=arrSec,stop=false)=>({name,arrSec,depSec,stop});
  const train=(train,stops)=>({train,stops,sys:'tra_sched',_rday:day});
  const a=train('143',[station('石龜',74845),station('大林',75004),station('民雄',75177)]);
  const b=train('2223',[station('石龜',73740,73740,true),station('大林',74040,74520,true),station('民雄',74880,75210,true)]);
  const c=train('3',[station('甲',74120),station('乙',75400)]);
  const r={day,sta:'4050',status:2,delay:5,stopIndex:1,eventSec:75004,elapsedSec:-54};
  const q={day,sta:'4050',status:2,delay:17,stopIndex:1,eventSec:74520,elapsedSec:-290};
  const obs=new Map([[a.train,r],[b.train,q]]);
  const tr=flag.startsWith('第三車')?[a,b,c]:flag==='反序'?[b,a]:[a,b];
  const edge=reverse=>({path:{d:[0,3000]},edges:[{edgeId:'同段',a:reverse?1:0,b:reverse?0:1}]});
  const route=edge(flag==='逆向幾何'),reverse=edge(true);
  if(flag==='報時不同')q.elapsedSec++;
  if(flag==='越界61秒'){r.elapsedSec=-61;q.elapsedSec=-297;}
  if(flag==='邊界60秒'){r.elapsedSec=-60;q.elapsedSec=-296;}
  if(flag==='回報跨日')q.day='2026-12-14';
  if(flag==='車次跨日')a._rday='2026-12-14';
  if(flag==='錯站')q.sta='other';
  if(flag==='停站')r.status=1;
  if(flag==='停止回報')q.status=1;
  if(flag==='缺甲')obs.delete(a.train);
  if(flag==='缺乙')obs.delete(b.train);
  if(flag==='重複')r.repeated=true;
  if(flag==='定位')r.anchored=true;
  if(flag==='已進')r.advance=true;
  if(flag==='上站辦客')a.stops[0].stop=true;
  if(flag==='在站辦客')a.stops[1].stop=true;
  if(flag==='原安排停站')a.stops[1]._plannedDwell=true;
  if(flag==='岔路')a.stops[2].name='其他';
  if(flag==='前夜')b.stops._prevNight=true;
  if(flag==='群眾')a._crowdV={};
  if(flag==='群眾乙')b._crowdV={};
  if(flag==='非整數')r.stopIndex=0.5;
  if(flag==='已離站')b.stops[1].depSec=74280;
  if(flag==='無效誤點')q.delay=NaN;
  const holds=new Map(),previous=new Map();
  const delay=t=>t===a?300:t===b?1020:0;
  const length=t=>t===a?245.7:160;
  const key=t=>t.train;
  const pos=(t,time)=>{
    const after=t===a&&time>=75004;
    let s=t===a?after?1600:376:t===b?500:1050;
    if(flag==='第三車對向'&&t===c)s=1950;
    if(flag==='第三車終點'&&t===c)s=1610;
    if(flag==='無重疊'&&t===a&&!after)s=250;
    if(flag==='站前已超越'&&t===a&&!after)s=520;
    if(flag==='不足車距'&&after)s=690;
    if(flag==='超過路徑'&&after)s=2900;
    return {physical:true,lat:23,lon:121,route:t===c&&flag==='第三車對向'?reverse:route,
            chainageM:s,dwell:t===b,stopIndex:t===b?1:after?(flag==='跨越一站'?2:1):0};
  };
  const g=createTrackClearance(),groups=new Map([['同組',tr.map(t=>({tr:t,key:t.train,h:0,pinned:t===a&&flag==='固定'}))]]);
  function tick(s,dt){g(groups,s,dt,delay,pos,length,holds,previous,new Set(),120,true,null,obs);}
  if(flag==='行駛中')tick(now-1,0);
  tick(now,flag==='行駛中'?1:0);
  if(flag==='已保護')holds.set(a.train,2);
  const before=structuredClone(obs),called=[],accepted=[];
  const saved=structuredClone(holds);
  g.resolveFirstReport(tr,now,delay,pos,(t,s)=>pos(t,s-delay(t)),length,obs,holds,previous,key,{
    late:flag==='事後回報',missing:()=>false,
    pass:(t,shift)=>{called.push([t.train,shift]);if(flag==='回呼拒絕')return false;accepted.push([t.train,shift]);return true;}
  });
  assert.deepEqual(obs,before);
  assert.deepEqual(holds,saved);
  if(flag==='回呼拒絕')assert.deepEqual(called,[['143',246]]);
  return accepted;
}
for(const f of ['正常','反序','逆向幾何','邊界60秒'])
  test('校正 '+f,()=>assert.deepEqual(openingPassPair(f),[['143',f==='邊界60秒'?240:246]]));
for(const f of ['報時不同','越界61秒','回報跨日','車次跨日','錯站','停站','停止回報','缺甲','缺乙','重複','定位','已進','上站辦客','在站辦客','原安排停站','岔路','前夜','群眾','群眾乙','非整數','已離站','無效誤點','第三車居間','第三車對向','第三車終點','無重疊','站前已超越','不足車距','超過路徑','跨越一站','固定','行駛中','已保護','事後回報','回呼拒絕'])
  test('不校正 '+f,()=>assert.deepEqual(openingPassPair(f),[]));
