import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {groupWindows,noseInside,validateCold,validateColdWeek,validateDay,validateMinute,validateWeek} from './verify_tra_cab_week.mjs';
import {makeSandbox} from './build_run_profiles.mjs';

const train=(chainageM,reverse=false,edgeId=1)=>({
  route:{edges:[{edgeId,a:reverse?2:1,b:reverse?1:2}],path:{d:[0,500],length:500}},chainageM
});
for (const rev of [false,true]) {
  const a=train(50,rev);
  assert.equal(noseInside(a,100,train(110,rev),60),true);
  assert.equal(noseInside(a,100,train(410,!rev),60),true);
  assert.equal(noseInside(a,100,train(110,!rev),60),false);
  assert.equal(noseInside(a,100,train(130,rev),60),false);
  assert.equal(noseInside(a,100,train(110,rev,2),60),false);
  assert.equal(noseInside(train(480,rev),100,a,100),null);
}
const fork=train(50);
fork.route.path.d=[0,100,500];
fork.route.edges.push({edgeId:2,a:2,b:3});
assert.equal(noseInside(fork,100,train(10,false,2),60),true);

const days=Array.from({length:7},(_,i)=>'2026-12-'+(14+i));
validateWeek(days);
assert.throws(()=>validateWeek(days.slice(1)));
assert.throws(()=>validateWeek([...days.slice(1),days.at(-1)]));
assert.throws(()=>validateWeek([...days.slice(0,5),days[6],'2026-12-21']));
const r={setup:{serviceDate:days[0],traTotal:1,hasCovered:1,physicalReady:true},
  seconds:86400,polls:1440,positions:23,timing:{clock:{samples:10}},
  observed:['1'],visible:{1:{seconds:23}},meta:{tmeta:{1:{len:55}}}};
assert.equal(validateDay(r),days[0]);
for (const bad of [{positions:22},{seconds:86399},{polls:1439},{observed:[]}])
  assert.throws(()=>validateDay({...r,...bad}));
const v=(s,x='1',y='2')=>({s,a:{n:x},b:{n:y},m:1,edge:'x',order:1});
const report={found:[v(1),v(1,'3'),v(2,'2','1'),v(4)],windows:3,pairs:2,pairSeconds:4};
assert.deepEqual(groupWindows(report).map(g=>g.length),[2,1,1]);
assert.throws(()=>groupWindows({...report,found:[v(1),v(1)]}));
assert.throws(()=>groupWindows({...report,found:[]}));

// 懸賞用來預測占用時間，不能改寫站間曲線、時刻或官方通過資料。
const ctx=makeSandbox(fileURLToPath(new URL('../index.html',import.meta.url)));
const perf={a:.6,b:.8,v:30};
for (const [from,to,delta,cap,T] of [['甲','乙',40,30,300],['乙','甲',-24,-15,100]]) {
  const stops=[{name:from,depSec:0,arrSec:0,physKm:1},{name:to,arrSec:T,depSec:T}];
  const sample={grid:[],runs:{[ctx.gpsRunKey(from,to,perf)]:{deltaSec:delta}}};
  const apply=(s,gps,obs=null)=>ctx.assignRunProfiles(s,perf,obs,null,null,gps);
  const base=structuredClone(stops);
  apply(base,null);
  apply(stops,sample);
  assert.equal(stops[1]._gpsWindowSec,cap);
  assert.equal(JSON.stringify(stops),JSON.stringify(base));
  apply(stops,null);
  assert.equal(stops[1]._gpsWindowSec,undefined);
  const pass={name:'台中',stop:false,arrSec:T/2,depSec:T/2,physKm:1};
  apply([stops[0],pass,stops[1]],sample,{'臺中':500});
  assert.equal(stops[1]._gpsWindowSec,undefined);
  stops[0]._plannedDwell=true;
  apply(stops,sample);
  assert.equal(stops[1]._gpsWindowSec,undefined);
}
console.log('通過車頭方向、端點、事件分段、完整七日與懸賞時刻隔離檢查');

const cold={...r,seconds:4320,polls:72,startMinute:55,hourlyStartSeconds:180,found:[v(3301)],
  openings:Array.from({length:24},(_,h)=>({start:h*3600+3300,frames:0,steps:0,positions:0,hits:[]}))};
assert.equal(validateCold(cold),days[0]);
assert.throws(()=>validateDay(cold));
assert.throws(()=>validateCold(r));
for(const bad of [{polls:71},{seconds:4319},{startMinute:54},{found:[v(3480)]},{openings:cold.openings.slice(1)},
  {openings:[{...cold.openings[0],frames:5},...cold.openings.slice(1)]}])
  assert.throws(()=>validateCold({...cold,...bad}));
const full=days.flatMap(day=>Array.from({length:12},(_,i)=>({day,startMinute:i*5})));
validateColdWeek(full);
assert.throws(()=>validateColdWeek(full.slice(1)));
assert.throws(()=>validateColdWeek(full.slice(12)));
assert.throws(()=>validateColdWeek([...full,full[0]]));
assert.throws(()=>validateColdWeek([...full.slice(1),{day:days[0],startMinute:60}]));

const allMinutes={...r,hourlyStartSeconds:60,
  openings:Array.from({length:1440},(_,i)=>({start:(i%24*60+Math.floor(i/24))*60,frames:0,steps:0,positions:0,hits:[]}))};
assert.equal(validateMinute(allMinutes),days[0]);
assert.throws(()=>validateDay(allMinutes));
assert.throws(()=>validateMinute(cold));
for (const bad of [{seconds:86399},{polls:1439},{openings:allMinutes.openings.slice(1)},
  {openings:[allMinutes.openings[1],...allMinutes.openings.slice(1)]},
  {openings:[{...allMinutes.openings[0],frames:1},...allMinutes.openings.slice(1)]}])
  assert.throws(()=>validateMinute({...allMinutes,...bad}));
const perMinute={...allMinutes,found:[v(59),v(60),v(61)],pairs:1,pairSeconds:3,windows:2};
assert.deepEqual(groupWindows(perMinute).map(g=>g.length),[1,2]);
assert.throws(()=>groupWindows({...perMinute,windows:1}));

// 可取得歷史與刻意無歷史是兩組不同的開頁樣本，不能互當分母。
const warm={...allMinutes,recentMinute:true,openings:allMinutes.openings.map((v,i)=>i===1?{...v,frames:5,steps:2,positions:12}:v)};
assert.equal(validateMinute(warm,true),days[0]);
assert.throws(()=>validateMinute(warm));
assert.throws(()=>validateMinute(allMinutes,true));
assert.throws(()=>validateMinute({...allMinutes,recentMinute:true},true));
for (const bad of [{frames:61},{steps:-1},{frames:0},{steps:0}])
  assert.throws(()=>validateMinute({...warm,openings:warm.openings.map((v,i)=>i===1?{...v,...bad}:v)},true));
