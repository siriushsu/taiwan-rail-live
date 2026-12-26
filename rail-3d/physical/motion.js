import {createRouteRuntime} from './route-runtime.js';
import {withDirectionalTracks,directionalProfiles,withCoastDispatch} from './directional-tracks.js';
import {withVerifiedSidings,verifiedSidingProfiles} from './verified-sidings.js';
import {realignedProfiles} from './realigned-tracks.js';
import {afrInitialFacing} from './afr-operation.js';
import {isScheduledTurnback} from './turnbacks.js';
import {profileProgress,stationKey} from './timing.js';
import {createPlanBinding,physicalTrainKey,physicalStopSignature} from './plan-binding.js';
import {createOvertakeSidings} from './overtake-sidings.js';
import {createStationTrackPlanner} from './station-tracks.js';
import {formationFor} from '../integration/formations.js';
import {createAfrTiming,createAfrTimetablePolicy} from './afr-timing.js';
export {physicalTrainKey,physicalStopSignature};
export function createPhysicalMotion(pack,profiles,dispatch,{requireSignature=true}={}){
 const directed=withDirectionalTracks(pack);
 if(directed!==pack)profiles=directionalProfiles(profiles);
 pack=withVerifiedSidings(directed);
 if(pack!==directed)profiles=realignedProfiles(verifiedSidingProfiles(profiles),pack);
 const geometry=createRouteRuntime(pack,profiles);
 dispatch=withCoastDispatch(dispatch,pack,geometry);
 const cache=new WeakMap(),bind=createPlanBinding(dispatch,{canJoin:geometry.joinable,canReverse:geometry.stationReversal}),sidings=createOvertakeSidings(pack,dispatch,geometry),pending=new Map(),recheck=new Set(),afrPolicy=createAfrTimetablePolicy(dispatch,pack);
 // 別班在某站的進出路徑（節點與邊資源）。用它自己的紀錄——它若在別站也待避改道，要算改過的；
 // 互相引用時只讀目前已選好的各站進路。尚未選股的部分沿用原派車，不再遞迴。
 // usual＝它派車表上平常走的那一股，不看它在本站待避時改到哪裡。
 function routeAt(T,name,usual=false){
  if(!T?.stops)return null;
  const r=usual?bindingOf(T):pending.get(T)||record(T),ids=r?.plan?.pathIds,fst=r?.stops||T.stops;if(!ids)return null;
  const key=stationKey('tra_sched',name),j=fst.findIndex(s=>stationKey('tra_sched',s.name)===key);if(j<0)return null;
  const nodes=new Set(),res=new Set();
  for(const id of [ids[j-1],ids[j]])if(id!=null){const u=geometry.unfold(id);for(const n of u.nodeIds)nodes.add(String(n));for(const e of u.edges)res.add(e.resource);}
  return {nodes,res};
 }
 // 同站同時段兩班都在待避：先到站的先選股道（同時到站比車次），後到的避開它選好的那股；不看後到的，免得互等。
 const servedFirst=(a,sa,b,sb)=>sa.arrSec<sb.arrSec||(sa.arrSec===sb.arrSec&&String(a.train)<String(b.train));
 // 班表更新後，兩班即使都能綁到既有計畫，停站與通過時刻也可能已變。
 // 重新核對所有時刻表待避與預排待避。有衝突才在既有路網找另一股。
 const yieldsAt=s=>!!(s?._plannedDwell||s?._ttYield);
 function lengthOf(tr){
  const f=formationFor({systemId:'tra_sched',trainNo:String(tr.train),carName:tr.carName,typeName:tr.typeName},'actual');
  return f?.lengths.reduce((a,b)=>a+b,0)||240;
 }
 function sidingsFor(tr,stops,plan){
  const progress={plan,stops,readers:new Map()};
  pending.set(tr,progress);
  try{
   const names=stops.map(s=>stationKey('tra_sched',s.name)),coords=stops.map(s=>Number.isFinite(s.lon)&&Number.isFinite(s.lat)?[s.lon,s.lat]:null),last=stops.length-1;
   const half=lengthOf(tr)/2,moves=[];let ids=plan.pathIds;
   stops.forEach((s,w)=>{
    if(!yieldsAt(s)||!w||w===last)return;
    const fixed=stops.map((x,k)=>!k||k===last||x.stop!==false||(!!x._plannedDwell&&k!==w));
    const pick=(peers,platforms)=>{
     const avoidNodes=new Set(),avoidRes=new Set();
     for(const T of peers){
      const ts=T.stops?.find(x=>stationKey('tra_sched',x.name)===names[w]);
      const later=yieldsAt(ts)&&!servedFirst(T,ts,tr,s);
      // 晚到的待避車自己會再選股。但它若是表定停靠（_ttYield），平常那股就是它的月台：預排待避的車先避開，沒有別股可停才讓它去換。
      if(later&&!(platforms&&s._plannedDwell&&ts._ttYield))continue;
      // 先到的待避車還在排別站時，這一站的月台可能尚未定案。
      const earlier=!later&&yieldsAt(ts)&&pending.get(T);
      if(earlier){
       if(!earlier.readers.has(names[w]))earlier.readers.set(names[w],new Map());
       earlier.readers.get(names[w]).set(tr,w);
      }
      const route=routeAt(T,s.name,later);if(!route)continue;
      for(const n of route.nodes)avoidNodes.add(n);for(const x of route.res)avoidRes.add(x);
     }
     if(!avoidNodes.size)return null;
     // 要上下客的車留在月台，換股只挑有月台的；沒有第二個月台股時，由聯鎖讓不停的那班走旁邊那一股。
     return sidings.reroute({ids,names,coords,fixed,w,avoidNodes,avoidRes,half,boards:k=>stops[k]?.stop!==false});
    };
    // 先避開待避窗前後 120 秒內到離站的每一班（它們的車身那時可能已壓在站場股道上）；排不出空股就從離待避窗最遠的放掉，最少留 ±30 秒那份。
    const [near,wide]=s._plannedDwell?[s._overtakePeers,s._overtakePeersWide]:[s._ttYield.peers,s._ttYield.peersWide];
    const peers=wide||near||[];
    let r=null;for(const platforms of [true,false])for(let n=peers.length;!r&&n>=(near||[]).length;n--)r=pick(peers.slice(0,n),platforms);
    if(r){
     // 只重新檢查曾依賴舊路徑、且現在和本車同一停點的後到車。
     for(const [reader,i] of progress.readers.get(names[w])||[]){
      const selected=cache.get(reader)?.plan.pathIds[i-1];
      if(selected!=null && pack.paths[selected]?.to===r.node)recheck.add(reader);
     }
     ids=r.ids;progress.plan={pathIds:ids};moves.push({stopIndex:w,node:r.node,changed:r.changed});
    }
   });
   return moves.length?{pathIds:ids,moves}:null;
  }finally{pending.delete(tr);}
 }
 // stops＝綁定實際用的站序：略過派車表沒有的站之後的那一份（見 plan-binding.js），沒略過就是 tr.stops。
 const bindingOf=tr=>requireSignature?bind(tr):{plan:dispatch.plans[physicalTrainKey(tr)],basis:'unchecked'};
 function record(tr){if(cache.has(tr))return cache.get(tr);const binding=bindingOf(tr),bound=binding?.plan;let stops=binding?.stops||tr.stops;
  if(!bound||bound.pathIds.length!==stops.length-1){cache.set(tr,null);return null;}
  const moved=(tr.sys||tr.system)==='tra_sched'&&stops.some(s=>s._plannedDwell||s._ttYield)?sidingsFor(tr,stops,bound):null,plan=moved?{...bound,pathIds:moved.pathIds}:bound;
  const afrRules=(tr.sys||tr.system)==='afr_sched'?afrPolicy(tr,plan):null;
  const afrTiming=afrRules?{...createAfrTiming(stops,plan.pathIds.map(id=>geometry.unfold(id).path.length),afrRules.passTimes),hideAt:afrRules.hideAt}:null;
  if(afrTiming)stops=afrTiming.stops;
  const holds=afrTiming?stops.map(()=>({arrival:0,departure:0})):(plan.holds||plan.departureHolds.map((departure,i)=>({arrival:plan.departureHolds[Math.max(0,i-1)],departure})));
  const schedule=stops.map((s,i)=>({arrSec:s.arrSec+holds[i].arrival,depSec:s.depSec+holds[i].departure}));
  const reversals=[];for(let i=1;i<plan.pathIds.length;i++){const a=geometry.unfold(plan.pathIds[i-1]),b=geometry.unfold(plan.pathIds[i]);if(isScheduledTurnback(tr.sys||tr.system,stops[i].name,a,b))reversals.push(i);}
  // cuts[i]＝第 i 段中途被略過的停靠站（派車表沒有、官方有停，2026-10 起的平鎮臨時站）：k 是原班表站序，at 是那一站座標
  // 投影到這一段實體路徑上、離這一段起點的距離（公尺；股道表 via 用同一個投影當剖面長下限，scripts/lib/track_section_via.mjs）。
  // 車停在投影點到官方離站時刻，前後各截照自己的跑段剖面走；通過站不切。沒有這種站的段是 null，照舊。
  const cuts=binding.stopIndexes&&stops.slice(0,-1).map((_,i)=>{let at=0;const out=[];
   for(let k=binding.stopIndexes[i]+1;k<binding.stopIndexes[i+1];k++){const st=tr.stops[k];if(st.stop===false||!Number.isFinite(st.lat)||!Number.isFinite(st.lon))continue;
    at=Math.max(at,geometry.unfold(plan.pathIds[i]).path.locate([st.lon,st.lat]).s);out.push({k,at});}
   return out.length?out:null;});
  const value={plan,afrTiming,bindingBasis:binding.basis,sourceKey:binding.sourceKey,sourceKeys:binding.sourceKeys||null,sidings:moved?.moves||null,stops,stopIndexes:binding.stopIndexes,cuts,holds,schedule,maxHold:Math.max(...holds.map(h=>h.departure)),reversals,initialFacing:afrInitialFacing(tr)??1};cache.set(tr,value);
  // 整串相依列車都選好股道才重查，保留先到車已確定的進路，避免遞迴互等。
  if(!pending.size&&recheck.size){
   const readers=[...recheck];recheck.clear();
   for(const reader of readers){cache.delete(reader);record(reader);}
  }
  return cache.get(tr);
 }
 // 第 i 段的跑段曲線。併段（中間略過了派車表沒有的站）整段都在同一條曲線上（略過的是通過站）時沿用它、段長取各小段相加；
 // 略過的停靠站由 sample() 照 cuts 分截、各截用各自的曲線，只有那一站沒有座標切不了時才會跨跑段：沒有一條曲線涵蓋整段，
 // 回 null 退回等速，與沒有跑段曲線的段落同一條退路。每次取樣現讀 tr.stops：前端重算剖面（reassignTrainProfile）是就地改寫這些站物件。
 function runOf(r,tr,i){const a=r.stopIndexes?.[i];return a==null?(r.stops[i].rp?r.stops[i]:null):runBetween(tr,a,r.stopIndexes[i+1]);}
 // 原班表第 a 站到第 b 站之間（中間只有通過站）的跑段曲線；同上，各小段不是同一條曲線就回 null 退回等速。
 function runBetween(tr,a,b){const s=tr.stops[a];if(b===a+1)return s.rp?s:null;
  let segKm=0;for(let k=a;k<b;k++){if(!s.rp||tr.stops[k].rp!==s.rp)return null;segKm+=tr.stops[k].rpSegKm;}return {rp:s.rp,rpDep:s.rpDep,rpOff:s.rpOff,rpSegKm:segKm};}
 function sample(tr,clockSec,options){return sampleRoute(tr,record(tr),clockSec,options);}
 function sampleRoute(tr,r,clockSec,{officialDelaySec=0,wrap=(s,t,grace)=>t<s[0].arrSec&&t+86400<=s.at(-1).depSec+grace?t+86400:t}={}){
  // 跨夜判斷拿原班表的陣列：名冊把 _prevNight 等旗標掛在它上面（index.html schedWrapT）。首末站從不略過，時間範圍與綁定站序相同。
  if(!r)return undefined;const stops=r.stops, clock=wrap(tr.stops,clockSec-officialDelaySec,r.maxHold);
  // 首開交會校正只替換預排用的密化通過秒數。軌跡取樣以同一映射回到原曲線。
  const t=r.meet?r.meet.time(clock):clock, schedule=r.meet?.base||r.schedule;
  if(t<schedule[0].arrSec||t>schedule.at(-1).depSec)return null;
  if(r.afrTiming?.hideAt!=null&&t>=r.afrTiming.hideAt)return null;
  // 時間條件放最前面：三個條件都沒有副作用，結果不變；其餘時候不必每次取樣都拼一次車鍵字串去比交接清單。
  if(t>=schedule.at(-1).arrSec&&!r.bindingBasis.startsWith('route-template')&&dispatch.handoffs?.some(h=>h.from===physicalTrainKey(tr)))return null;
  let lo=0,hi=schedule.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(schedule[m].arrSec<=t)lo=m;else hi=m;}
  const i=t>=schedule[hi].arrSec?hi:lo,s=stops[i],dwell=t<=schedule[i].depSec;
  const segment=Math.min(i,r.plan.pathIds.length-1),legStart=r.reversals.filter(k=>k<=segment).at(-1)||0,legEnd=r.reversals.find(k=>k>segment)||r.plan.pathIds.length;
  // 連續通過兩個小站時，對向共用路段可能一路延伸到第三站（如佳冬、東海、枋寮）。
  // 只沿同一跑段延伸，不能跨過停靠、待避或折返去阻擋其他列車。
  const through=tr.sys==='tra_sched' && segment+2<legEnd &&
    stops[segment+1].stop===false && !stops[segment+1]._plannedDwell &&
    stops[segment+2].stop===false && !stops[segment+2]._plannedDwell;
  const from=Math.max(legStart,segment-1),to=Math.min(legEnd,segment+(through?3:2));
  // 全台活躍車超過共用 LRU 容量時，仍由這班車持有當前的線形。
  // 區間改變即替換；WeakMap 跟隨班表物件釋放，不累積整日路線。
  if(!r.activeRoute||r.routeFrom!==from||r.routeTo!==to){r.activeRoute=geometry.route(r.plan.pathIds.slice(from,to),tr.sys||tr.system,tr.color||'#547466',{prefixM:from===legStart?250:0,suffixM:to===legEnd?250:0});r.routeFrom=from;r.routeTo=to;}
  const route=r.activeRoute,formationFacing=r.initialFacing*(r.reversals.filter(k=>k<=segment).length%2?-1:1);
  let f=0,rawTime,chainageM,part=null,stopIndex=r.stopIndexes?r.stopIndexes[i]:i,stopped=dwell;
  const cut=!dwell&&r.cuts?.[i];
  if(cut){
   const start=route.offsets[i-from],end=route.offsets[i+1-from]-start,c=alongCut(tr,r,i,t,schedule,start,end);
   ({stopped,rawTime,chainageM}=c);part=c;if(c.k!=null)stopIndex=c.k;
   f=end>0?(chainageM-start)/end:0;
  }
  else{
  if(dwell)rawTime=Math.min(s.depSec,s.arrSec+Math.max(0,t-schedule[i].arrSec));
  else{const elapsed=t-schedule[i].depSec,span=stops[i+1].arrSec-s.depSec,run=runOf(r,tr,i);rawTime=s.depSec+elapsed;
   if(run){const runTime=(s.depSec-run.rpDep)+elapsed,distance=profileProgress(run.rp,runTime)*run.rp.L,length=run.rpSegKm*1000;f=length>0?Math.max(0,Math.min(1,(distance-run.rpOff)/length)):0;}
   else f=span>0?Math.max(0,Math.min(1,elapsed/span)):0;
  }
  chainageM=route.offsets[i-from]+(dwell?0:(route.offsets[i+1-from]-route.offsets[i-from])*f);
  }
  // 有中途停靠站（cuts）的路段，新舊路徑的長度差只在換股當下那一截內吸收，停在那一站的位置不動。
  if (!dwell && r.approach?.w===i && (!part || part.k===r.approach.part)) {
    const {at,start}=r.approach, base=route.offsets[i-from], g=part?part.g:f, lo=part?part.lo:0, hi=part?part.hi:route.offsets[i+1-from]-base;
    chainageM=base+(g<=start && start>0?lo+(at-lo)*g/start:at+(hi-at)*(g-start)/(1-start));
  }
  const point=route.path.at(Math.max(0,Math.min(route.path.length,chainageM)));
  // stopIndex 換回原班表的站序（呼叫端拿它查 tr.stops）；停在中途略過的停靠站或從那裡開出後，是那一站。segmentIndex 是 plan.pathIds 的段序。
  return {lat:point.coordinate[1],lon:point.coordinate[0],physical:true,route,chainageM,railDirection:1,formationFacing,segmentIndex:segment,stopIndex,dwell:stopped,f,part,rawTime,estimatedHoldSec:Math.max(0,t-rawTime)};
 }
 // 第 i 段中途有略過的停靠站（cuts）：先找此刻在哪一截（官方到站時刻過了幾個切點），停在切點上或照那一截的跑段曲線走。
 // 起站若帶待避（離站延後），整段連同中途停靠一起順延，與沒有切點的段落一樣。start、end＝這一段的起點里程與長度；回傳的 lo、hi、g＝這一截的兩端與走到幾成。
 function alongCut(tr,r,i,t,schedule,start,end){
  const cut=r.cuts[i],s=r.stops[i],shift=schedule[i].depSec-s.depSec;
  let q=0;while(q<cut.length&&t>=tr.stops[cut[q].k].arrSec+shift)q++;
  const c=q?cut[q-1]:null,n=q<cut.length?cut[q]:null,p0=c?tr.stops[c.k]:s,at0=c?c.at:0,k=c?c.k:null;
  const p1=n?tr.stops[n.k]:r.stops[i+1],at1=n?n.at:end;
  if(c&&t<=p0.depSec+shift)return {k,lo:at0,hi:at1,g:0,stopped:true,rawTime:Math.min(p0.depSec,p0.arrSec+Math.max(0,t-(p0.arrSec+shift))),chainageM:start+at0};
  const elapsed=t-(p0.depSec+shift),span=p1.arrSec-p0.depSec,run=runBetween(tr,c?c.k:r.stopIndexes[i],n?n.k:r.stopIndexes[i+1]);
  let g;if(run){const runTime=(p0.depSec-run.rpDep)+elapsed,distance=profileProgress(run.rp,runTime)*run.rp.L,length=run.rpSegKm*1000;g=length>0?Math.max(0,Math.min(1,(distance-run.rpOff)/length)):0;}
  else g=span>0?Math.max(0,Math.min(1,elapsed/span)):0;
  return {k,lo:at0,hi:at1,g,stopped:false,rawTime:p0.depSec+elapsed,chainageM:start+at0+(at1-at0)*g};
 }
 // 第 i 段此刻走到幾成（0＝仍在第 i 站、1＝已到第 i+1 站），與 sampleRoute 同一條曲線。
 // 進路聯鎖用它推算候選進路上每條邊被車身占用的起訖，與畫面同源。
 function progress(tr,r,i,clock){const t=r.meet?r.meet.time(clock):clock,schedule=r.meet?.base||r.schedule,stops=r.stops,s=stops[i];
  if(i+1>=stops.length||t<=schedule[i].depSec)return 0;if(t>=schedule[i+1].arrSec)return 1;
  if(r.cuts?.[i]){const L=geometry.unfold(r.plan.pathIds[i]).path.length;return L>0?Math.max(0,Math.min(1,alongCut(tr,r,i,t,schedule,0,L).chainageM/L)):1;}
  const elapsed=t-schedule[i].depSec,span=stops[i+1].arrSec-s.depSec,run=runOf(r,tr,i);
  if(run){const runTime=(s.depSec-run.rpDep)+elapsed,distance=profileProgress(run.rp,runTime)*run.rp.L,length=run.rpSegKm*1000;return length>0?Math.max(0,Math.min(1,(distance-run.rpOff)/length)):0;}
  return span>0?Math.max(0,Math.min(1,elapsed/span)):0;}
 const planStationTracks=createStationTrackPlanner({record,geometry,sidings,sample,sampleRoute,lengthOf,progress});
 // 這班車在第 w 站還能走哪幾股：[{ids,node,next}…]，第一個是現行進路（ids 沒給就用現行的）。
 const stationRoutes=(tr,w,ids)=>{const r=record(tr);return sidings.stationRoutes({ids:ids||r.plan.pathIds,names:r.stops.map(s=>stationKey('tra_sched',s.name)),coords:r.stops.map(s=>[s.lon,s.lat]),w});};
 return {sample,record,geometry,planStationTracks,stationRoutes,has:tr=>!!record(tr)};
}
