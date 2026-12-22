// 逐秒車頭檢查。輸入由 verify_physical_no_overlap.mjs 的 TRA_DAY_REPLAY 模式產生。
// node scripts/verify_tra_cab_week.mjs --out output/tra-cab --schedule /path/to/tra_schedule_dense.json [--schedule ...] day1.json ... day7.json
// 加 --cold-start 時，另驗每五分鐘開頁一次的完整批次，每天 12 份、每份 24 窗、每窗 180 秒。
// --minute-recent 另驗 TRA_MINUTE_RECENT=1 在當時可取得的開頁歷史，逐秒計入重建過程的交集。
// 加 --minute-start 時，輸入 TRA_MINUTE_START=1 的逐分鐘開頁檔，每天一份。
// 資料不完整或還有同股事件一律非零退出。只輸出本機校正懸賞建議，不改任務、獎勵或線上資料。
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {resolve,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createRouteRuntime} from '../rail-3d/physical/route-runtime.js';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';
import {makeSandbox} from './build_run_profiles.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const read=path=>JSON.parse(readFileSync(path,'utf8'));
const fromRoot=path=>read(join(root,path));
const check=(ok,message)=>{if (!ok) throw Error(message)};
const time=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(i=>String(i).padStart(2,'0')).join(':');
const station=s=>s.replaceAll('台','臺');

// 車頭指行進方向最前端，取畫面實際編組全長的一半。站內折返時路徑順序已換向。
// 不能只看共用邊代號或車心直線距離。兩班在同一條長邊上也可能相隔數百公尺。
export function noseInside(a,body,b,other) {
  const at=a.chainageM+body/2, route=a.route, d=route.path.d;
  if (!Number.isFinite(at) || !Number.isFinite(b.chainageM) || !(body>0 && other>0) || at<0 || at>route.path.length) return null;
  let projected=false;
  for (let i=0;i<route.edges.length;i++) {
    if (at<d[i] || at>d[i+1] || d[i+1]<=d[i]) continue;
    projected=true;
    const e=route.edges[i], u=(at-d[i])/(d[i+1]-d[i]);
    for (let j=0;j<b.route.edges.length;j++) {
      const f=b.route.edges[j];
      if (e.edgeId!==f.edgeId) continue;
      const z=b.route.path.d;
      const s=z[j]+(z[j+1]-z[j])*((e.b>e.a)===(f.b>f.a)?u:1-u);
      if (Math.abs(s-b.chainageM)<other/2) return true;
    }
  }
  return projected?false:null;
}

function validateSample(r,full) {
  const day=r.setup?.serviceDate;
  check(/^\d{4}-\d\d-\d\d$/.test(day) && Number.isFinite(Date.parse(day)),'重播日期不完整');
  const total=r.setup.traTotal;
  check(Number.isInteger(total) && total>0 && total===r.setup.hasCovered && r.setup.physicalReady && r.positions>0 && r.timing?.clock?.samples>0 &&
    r.observed.length>0 && new Set(r.observed).size===r.observed.length && r.observed.length<=total &&
    (!full || r.observed.length===total) && r.observed.length===Object.keys(r.visible).length && r.observed.every(n=>r.visible?.[n]?.seconds>0 && Number.isFinite(r.meta.tmeta[n]?.len) && r.meta.tmeta[n].len>0) &&
    Object.values(r.visible).reduce((sum,v)=>sum+v.seconds,0)===r.positions,'班次或實體位置不足 '+day);
  return day;
}
export function validateDay(r) {
  check(r.polls===1440 && r.seconds===86400 && !r.openings,'整日重播秒數或輪次不完整');
  return validateSample(r,true);
}
export function validateCold(r) {
  const m=r.startMinute;
  check(Number.isInteger(m) && m>=0 && m<60 && m%5===0 && r.hourlyStartSeconds===180 &&
    r.seconds===4320 && r.polls===72 && r.openings?.length===24 &&
    r.openings.every((v,h)=>v.start===h*3600+m*60 && !v.hits?.length && Array.isArray(v.hits) &&
      v.frames===0 && v.steps===0 && v.positions===0),'缺少無歷史開頁資料或混入歷史');
  check(r.found.every(v=>v.s%3600>=m*60 && v.s%3600<m*60+180),'事件時刻不在開頁窗內');
  return validateSample(r,false);
}
export function validateMinute(r,recent=false) {
  check(recent ? r.recentMinute===true && r.openings?.some(v=>v.frames>0) : !r.recentMinute,'逐分鐘開頁歷史模式不符');
  check(r.hourlyStartSeconds===60 && r.seconds===86400 && r.polls===1440 &&
    r.openings?.length===1440 && r.openings.every((v,i)=>v.start===(i%24*60+Math.floor(i/24))*60 &&
      Array.isArray(v.hits) && (recent && v.frames>0 ?
        Number.isInteger(v.frames) && v.frames<=60 && Number.isInteger(v.steps) && v.steps>=0 &&
        Number.isInteger(v.positions) && v.positions>=0 && (v.steps>0 || !v.hits.length && !v.positions) :
        !v.hits.length && v.frames===0 && v.steps===0 && v.positions===0)),
    '逐分鐘開頁不完整、順序錯誤或混入歷史');
  return validateSample(r,false);
}
export function validateColdWeek(rows) {
  const byDate=new Map();
  for (const {day,startMinute:m} of rows) {
    if (!byDate.has(day)) byDate.set(day,new Set());
    const starts=byDate.get(day);
    check(Number.isInteger(m) && m>=0 && m<60 && m%5===0 && !starts.has(m),'開頁起點無效或重複 '+day);
    starts.add(m);
  }
  validateWeek([...byDate.keys()].sort());
  for (const [day,starts] of byDate) check(starts.size===12,'未完成全日每五分鐘開頁 '+day);
}
export function validateWeek(days) {
  check(days.length>=7 && days.every((x,i)=>!i || Date.parse(x)-Date.parse(days[i-1])===86400000),'需至少七個連續服務日，不能重複或跳日');
}
function equipment() {
  const pack=withVerifiedSidings(withDirectionalTracks(fromRoot('rail-3d/physical/network.json')));
  const geometry=createRouteRuntime(pack,null);
  const routes=new Map();
  return a=>{
    if (!routes.has(a.routeId)) {
      const [kind,ids,before,after]=a.routeId.split(':');
      check(kind==='physical','不明股道資料');
      routes.set(a.routeId,geometry.route(ids.split(',').map(Number),'tra_sched',null,{prefixM:+before,suffixM:+after}));
    }
    const route=routes.get(a.routeId);
    const [x,y]=route.path.at(a.chainageM).coordinate;
    check(Math.hypot(x-a.lon,y-a.lat)<1e-6,'路網與重播不符 '+a.n);
    return {route,chainageM:a.chainageM};
  };
}

export function groupWindows(r) {
  const groups=[],last=new Map();
  for (const v of r.found) {
    check(Number.isFinite(v.m),'重播缺少交集長度');
    if (v.m<=.01) continue;
    check(v.edge && v.s>=0 && v.s<86400 && Number.isInteger(v.s) && Number.isFinite(v.order),'缺少股道或時刻');
    const key=[v.a.n,v.b.n].sort().join('/');
    let g=last.get(key);
    // 逐分鐘獨立開頁會重置車對狀態，兩個視窗的同一車對須分列。
    if (!g || r.hourlyStartSeconds===60 && Math.floor(v.s/60)!==Math.floor(g.at(-1).s/60) || g.at(-1).s+1<v.s) {
      g=[]; groups.push(g);last.set(key,g);
    }
    check(!g.length || g.at(-1).s+1===v.s,'車對秒重複或逆序');
    g.push(v);
  }
  check(groups.length===r.windows && last.size===r.pairs && groups.reduce((n,g)=>n+g.length,0)===r.pairSeconds,'重播事件總數不符');
  return groups;
}

// 將當天的真實車種與路段對回現有任務。跨站、分岔或無對應任務時不臆造代碼。
function bounty(schedules) {
  const b=fromRoot('data/bounty_units.json'), gps=fromRoot('data/tra_gps_runs.json');
  const ctx=makeSandbox(join(root,'index.html'));
  const ids=new Map(), tracks=new Map(), stops=new Map(), requests=new Map();
  for (const file of schedules) {
    const s=read(file);
    for (const [day,indices] of Object.entries(s.dates)) {
      if (!ids.has(day)) ids.set(day,new Map());
      for (const i of indices) add(ids.get(day),String(s.trains[i].train),s.trains[i]);
    }
  }
  function add(map,k,v) { if (!map.has(k)) map.set(k,[]); map.get(k).push(v); }
  for (const u of b.units) {
    if (u.sys!=='tra_sched') continue;
    const [,line,x,y]=u.segKey.split('|'), stopsOf=b.lines['tra_sched|'+line].stations;
    if (u.kind==='dwell') add(stops,[station(x),u.trainKind,u.slot].join('|'),u);
    if (u.kind!=='track') continue;
    const d=n=>stopsOf.find(v=>v.name===n)?.d;
    if (!Number.isFinite(d(x)) || !Number.isFinite(d(y)) || d(x)===d(y)) continue;
    const pair=(d(x)<d(y))===(u.dir===0)?[x,y]:[y,x];
    add(tracks,[...pair.map(station),u.trainKind].join('|'),u);
  }
  function mark(day,r,v,a,risk,collection=requests) {
    const st=r.meta.tmeta[a.n].st;
    // 滾動班表涵蓋的日期會重疊，也有前一日發車的過夜班。車號、站序與兩端時刻都要吻合。
    const previous=new Date(Date.parse(day)-86400000).toISOString().slice(0,10);
    const matches=t=>t.stops.length===st.length && t.stops.every((z,i)=>station(z.name)===station(st[i][0])) &&
      t.stops[0].depSec===st[0][2] && t.stops.at(-1).arrSec===st.at(-1)[1];
    const kindOf=t=>t.typeName||t.carName||'其他';
    const candidates=[day,previous].map(d=>ids.get(d)?.get(a.n)?.filter(matches)).find(c=>c?.length);
    if (!candidates || new Set(candidates.map(kindOf)).size!==1) return false;
    const train=candidates[0], kind=kindOf(train);
    const i=a.i, dwell=a.d && st[i][3] && !st[i][4] && st[i][2]>st[i][1];
    const holiday=[0,6].includes(new Date(day).getUTCDay());
    const slot=holiday?'holiday':b.peakHoursBySys.tra_sched.includes(Math.floor(v.s/3600))?'peak':'off';
    const list=dwell?stops.get([station(a.st),kind,slot].join('|')):
      a.to && tracks.get([station(a.st),station(a.to),kind].join('|'));
    if (list?.length!==1) return false;
    const unit=list[0], key=[unit.segKey,unit.kind,unit.dir,unit.trainKind,unit.slot].join('|');
    let row=collection.get(key);
    if (!row) {
      row={...unit,from:a.st,to:dwell?a.st:a.to,days:new Set(),count:0,risk:0,examples:new Set(),curves:new Set()};
      collection.set(key,row);
    }
    if (!dwell) {
      let start=i,end=i+1;
      while(start>0 && !st[start][3]) start--;
      while(end<st.length-1 && !st[end][3]) end++;
      const perf=ctx.resolvePerf({...train,sys:'tra_sched'});
      const k=ctx.gpsRunKey(st[start][0],st[end][0],perf);
      if (gps.runs[k]) row.curves.add(k);
    }
    row.days.add(day); row.count++; row.risk+=Number(risk);
    if (row.examples.size<4) row.examples.add(day+' '+time(v.s)+' '+a.n);
    return true;
  }
  return {mark,rows:(collection=requests)=>[...collection.values()].map(r=>({...r,days:[...r.days],examples:[...r.examples],curves:[...r.curves]}))
    .sort((a,b)=>b.days.length-a.days.length || b.risk-a.risk || b.count-a.count || a.segKey.localeCompare(b.segKey))};
}
function run() {
  const {values,positionals}=parseArgs({allowPositionals:true,options:{'minute-recent':{type:'boolean'},'minute-start':{type:'boolean'},'cold-start':{type:'boolean'},out:{type:'string'},schedule:{type:'string',multiple:true}}});
  check(values.out && values.schedule?.length,'請指定 --out 及各日期對應的 --schedule');
  const request=bounty(values.schedule), days=[],events=[],holdUnits=new Map(),holds=[];
  const recent=values['minute-recent'];
  check(!(recent && values['minute-start']),'逐分鐘開頁兩種歷史模式不可混用');
  const cold=values['cold-start'], minute=recent || values['minute-start'], vehicle=equipment();
  check(!(cold && minute),'一次只能檢查一種開頁模式');
  for (const path of positionals) {
    const r=read(path),day=minute?validateMinute(r,recent):cold?validateCold(r):validateDay(r),groups=groupWindows(r);
    const opening=recent?{minuteRecent:true}:minute?{minuteStart:true}:cold?{startMinute:r.startMinute}:{};
    let risk=0,unresolved=0,matches=0,noseSeconds=0;
    for (const g of groups) {
      const peak=g.reduce((a,b)=>a.m>=b.m?a:b), hit=new Set();
      let n=0;
      for (const v of g) {
        const a=vehicle(v.a),b=vehicle(v.b),l=r.meta.tmeta[v.a.n].len,k=r.meta.tmeta[v.b.n].len;
        const x=noseInside(a,l,b,k),y=noseInside(b,k,a,l);
        if (x) hit.add(v.a.n);
        if (y) hit.add(v.b.n);
        if (x || y) n++;
        if (x===null || y===null) unresolved++;
      }
      if (hit.size) risk++;
      noseSeconds+=n;
      for (const z of [peak.a,peak.b]) matches+=Number(request.mark(day,r,peak,z,hit.has(z.n)));
      events.push({day,...opening,...(minute?{startMinute:Math.floor(g[0].s/60)%60}:{}),start:time(g[0].s),end:time(g.at(-1).s),a:peak.a.n,b:peak.b.n,edge:peak.edge,peak:time(peak.s),
        from:peak.a.st,other:peak.b.st,noseInside:[...hit],noseSeconds:n});
    }
    // 互穿清零後仍須追查時間差。每車日只取等待峰值，另存錄程採樣清單，
    // 無歷史批次則以每天各起始分鐘分開計算。
    // 不能把沒有即時回報的秒數當成與實際出發相差的秒數。
    for (const z of Object.values(r.protection||{})) {
      const a=z.peakPosition;
      if (!(z.peak>120) || !a) continue;
      const matched=request.mark(day,r,{s:z.at},a,false,holdUnits);
      holds.push({day,...opening,time:time(z.at),peak:z.peak,...a,matched});
    }
    const row={day,...opening,positions:r.positions,pairSeconds:r.pairSeconds,seen:r.observed.length,windows:groups.length,risk,noseSeconds,unresolved,matches,jumps:r.jumps.length};
    if (recent) {
      row.withHistory=r.openings.filter(v=>v.frames>0).length;
      row.replayed=r.openings.filter(v=>v.steps>0).length;
      row.priorHits=r.openings.reduce((n,v)=>n+v.hits.length,0);
    }
    days.push(row); console.log(row);
  }
  if (cold) validateColdWeek(days);
  else validateWeek(days.map(v=>v.day));
  const tasks=request.rows();
  mkdirSync(values.out,{recursive:true});
  for(const [name,data] of Object.entries({days,events,tasks,holds,holdTasks:request.rows(holdUnits)})) writeFileSync(join(values.out,name+'.json'),JSON.stringify(data,null,2)+'\n');
  const failed=days.some(d=>d.windows || d.unresolved || d.priorHits);
  console.log(failed?'未通過零同股重疊檢查':minute?'連續七日以上逐分鐘開頁未偵測到同股重疊':cold?'連續七日以上每五分鐘無歷史開頁未偵測到同股重疊':'連續七日以上未偵測到同股重疊','任務建議',tasks.length);
  if (failed) process.exitCode=1;
}
if (resolve(process.argv[1])===fileURLToPath(import.meta.url)) run();
