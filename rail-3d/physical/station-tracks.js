import {stationKey} from './timing.js';
import {commonRuns} from './track-clearance.js';

// 只以同一個取樣時刻、同一段實體股道的車身交集判斷，站名相同不足以換股。
function trainsTouch(p,q,a,b) {
  if (!p?.route || !q?.route) return false;
  for (const r of commonRuns(p.route,q.route)) {
    const x=p.chainageM-r.a,y=r.same ? q.chainageM-r.b : r.endB-q.chainageM;
    if (Math.max(0,x-a,y-b)<Math.min(r.endA-r.a,x+a,y+b)) return true;
  }
  return false;
}

// 同站的到離時窗計入即時誤點與閉塞帶來的秒差。進站前就決定股道，
// 只換「前站→本站→後站」兩段，兩端節點固定，不移動已上軌的任何車廂。
const STEP = 10, PLAN_AHEAD = 90, CONFLICT = 40, CLEAR = 90, LOOKAHEAD = 1200;
// 呼叫端不再扣車時傳 null。選路分支改讀「沒有任何車被扣住」的占用視圖，
// 不能因為拿掉等待就一起關掉選股。WIDE=false 時只恢復開頁重建與後車借股兩處。
const NOT_HELD = () => false, WIDE = false;
const defaultWrap = (s,t,grace) => t < s[0].arrSec && t+86400 <= s.at(-1).depSec+grace ? t+86400 : t;
const gap = (a,b) => Math.max(a.arr-b.dep,b.arr-a.dep);
const idsOf = a => a.r.plan.pathIds;
const pairOf = a => [idsOf(a)[a.w-1],idsOf(a)[a.w]].filter(id=>id!=null);
// 台鐵始發車從表定發車前 ORIGIN_LEAD 秒（牆上時鐘）起停在始發月台，等到依實報推算的發車時刻
// （index.html traOriginWaitT）。占用從那一刻算起：回傳要提前的班表秒數，已發車回 0。
const ORIGIN_LEAD = 180;
const originLead = (tr,r,t,simSec) => tr.stops._prevNight || t>=r.schedule[0].arrSec ? 0 : ORIGIN_LEAD+Math.max(0,simSec-t);

// 已核對同向替代進路。後站與其後路徑不動，出發前再依實際同股停靠決定是否可借。
const replayOrigin=r=>{
  const id=r.plan.pathIds[0], from=r.stops[0]?.name, to=r.stops[1]?.name;
  if (r.bindingBasis==='route-template' && id===4826 && from==='彰化' && to==='成功') return 20184;
  if (id===1615 && from==='新豐' && to==='湖口' && r.bindingBasis==='derived-pass-times') return 1621;
  if (id===1740 && from==='苗栗' && to==='豐富' && r.bindingBasis==='exact') return 1737;
  if (id===1350 && from==='樹林' && to==='浮洲' && r.bindingBasis==='derived-pass-times') return 1344;
  if (id===4939 && from==='嘉義' && to==='水上' && r.bindingBasis==='exact') return 21954;
};
export function createStationTrackPlanner({record,geometry,sidings,sample,sampleRoute,lengthOf,progress,onlyOrigin}) {
  let last = null, roster = null, lastLive, selectOnly = false;
  let reached = new WeakMap(), lastObs, decided = new WeakMap(), revisits = new WeakMap(), fresh = true, freshRecs = new WeakSet();
  const clocks = new WeakMap(); // 列車 → 上一輪的 [模擬秒, 本班時鐘]
  const info = new WeakMap();
  const changes = new Map();
  const selectedOrigins = new WeakSet();
  const reservedOrigins = new WeakMap();
  function metadata(tr,r,formationLengthM) {
    if (!info.has(r)) {
      const locked = new Set(r.sidings?.map(m=>m.stopIndex));
      r.stops.forEach((s,i)=>{ if (s._plannedDwell) locked.add(i); });
      info.set(r,{
        names:r.stops.map(s=>stationKey('tra_sched',s.name)),
        coords:r.stops.map(s=>Number.isFinite(s.lon)&&Number.isFinite(s.lat)?[s.lon,s.lat]:null),
        half:(formationLengthM?.(tr)||lengthOf(tr))/2, locked
      });
    }
    return info.get(r);
  }
  function occupied(peers) {
    const avoidNodes = new Set(), avoidRes = new Set();
    for (const b of peers) for (const id of pairOf(b)) {
      const p = geometry.unfold(id);
      for (const n of p.nodeIds) avoidNodes.add(String(n));
      for (const e of p.edges) avoidRes.add(e.resource);
    }
    return {avoidNodes,avoidRes};
  }
  // 目標站前後的區間一併鎖住。已改過的站不能被鄰站另一次選路改掉進出路徑。
  function assign({r,tr,meta,w},move) {
    if (!changes.has(r)) changes.set(r,{tr,base:r.plan,cuts:r.cuts});
    if (move.cuts) r.cuts=move.cuts;
    r.plan = {...r.plan,pathIds:move.ids};
    r.activeRoute = null;
    meta.locked.add(w);
  }
  // 兩車的到站時刻可以相隔數分鐘，卻在同一段單線上相向行駛。
  // 站序須互為反向，且同一條實體邊上的方向相反。複線隔股列車不必為此改道。
  const opposing=new Map();
  function sameWindow(a,b) {
    const w=a.w, i=b.w, next=a.meta.names[w+1];
    if (!next || !i || next!==b.meta.names[i-1] || longStay(a) || a.dep>=b.arr-CONFLICT ||
        b.r.schedule[i-1].depSec-b.t>=a.r.schedule[w+1].arrSec-a.t-CONFLICT) return false;
    return true;
  }
  function opposite(x,y) {
    const key=x+'>'+y;
    if (!opposing.has(key)) {
      const left=geometry.unfold(x),right=geometry.unfold(y);
      const edges=new Map(left.edges.map(e=>[e.edgeId,e.b>e.a]));
      let shared=0;
      right.edges.forEach((e,j)=>{
        if (edges.get(e.edgeId)===(e.b<e.a)) shared+=right.path.d[j+1]-right.path.d[j];
      });
      // 短渡線僅需車身清尾，不為一個交叉點重排兩站之間的列車。
      opposing.set(key,shared>=.5*Math.min(left.path.length,right.path.length));
    }
    return opposing.get(key);
  }
  function meetOnLeg(a,b,protectLocked=false) {
    if (longStay(b) && !(protectLocked && b.meta.locked.has(b.w))) return false;
    return sameWindow(a,b) && opposite(idsOf(a)[a.w],idsOf(b)[b.w-1]);
  }
  // 由汐科中股出發的車若與同向直行車同時經過汐止西端，留在中股通過。
  // 兩車停點不同，實際衝突發生在轉入側線前短暫共用的 194089096:8。
  function rinanApproach(a,b,now,obs,sampleRoute,wrap) {
    let stamp;
    for (const v of [a,b]) {
      const q=obs.get(String(v.tr.train));
      if (q.stopIndex!==(v.r.stopIndexes?.[v.w-1]??v.w-1) || !Number.isInteger(q.delay) ||
          q.eventSec!==v.r.schedule[v.w-1].depSec || Math.abs(v.t+q.delay*60-now)>.001) return false;
      const when=q.eventSec+q.delay*60+q.elapsedSec;
      if (!(now>=when && now-when<300) || stamp!=null && stamp!==when) return false;
      stamp=when;
    }
    const A=geometry.unfold(84), B=geometry.unfold(1061), side=geometry.unfold(86), exit=geometry.unfold(124);
    const u=sampleRoute(a.tr,a.r,a.t,{wrap}), v=sampleRoute(b.tr,b.r,b.t,{wrap});
    if (u?.segmentIndex!==a.w-1 || v?.segmentIndex!==b.w || u.dwell || v.dwell) return false;
    if (!A.edges.some(e=>e.edgeId==='789641635:1') || !B.edges.some(e=>e.edgeId==='789641635:1') ||
        !side.edges.some(e=>e.edgeId==='211886381:12') || !exit.edges.some(e=>e.edgeId==='211886381:0')) return false;
    const j=side.edges.findIndex(e=>e.edgeId==='747411526:0'), k=exit.edges.findIndex(e=>e.edgeId==='789641634:0');
    if (j<0 || k<0 || side.path.length-side.path.d[j+1]<=a.meta.half+35 ||
        exit.path.d[k]<=a.meta.half+35) return false;
    // 南北端原本共用的道岔仍須錯時。從原曲線反算最末共邊的車尾與第一共邊的車頭。
    const towards=geometry.unfold(1021);
    // name＝股道段號，或那一段的兩端節點。改線會在股道中間補折點、段號跟著往後移，那種股道要用節點認。
    function ahead(x,y,name) {
      const at=(u,last)=>{
        if (!Array.isArray(name)) return u.edges.findIndex(e=>e.edgeId===name);
        const [i,j]=name.map(k=>u.nodeIds.indexOf(k)).sort((p,q)=>p-q); return i<0 ? -1 : last ? j-1 : i;
      };
      const m=at(x.path,true), n=at(y.path,false);
      if (m<0 || n<0 || x.path.nodeIds[m]!==y.path.nodeIds[n+1] ||
          x.path.nodeIds[m+1]!==y.path.nodeIds[n]) return false;
      const off=windowOn(x.v,x.k,x.path,m,x.path.path.d[m+1]+x.v.meta.half+35);
      const on=windowOn(y.v,y.k,y.path,n,y.path.path.d[n]-y.v.meta.half-35);
      return off && on && off[1]<0 && on[0]>0 && off[1]+STEP<on[0];
    }
    return ahead({v:a,k:a.w-1,path:side},{v:b,k:b.w,path:B},['2218236326','2218236329']) &&
        ahead({v:b,k:b.w-1,path:towards},{v:a,k:a.w,path:exit},'789641632:0');
  }
  function centerConflict(a,b) {
    if (a.rinan===b.tr) return true;
    const w=a.w, i=b.w, ids=idsOf(a);
    // 七堵南下由站內跨入北上正線。只在首開時雙方車頭已在同一段且尚未錯身才改股。
    if (a.qidu && i && idsOf(b)[i-1]===1488 && sameWindow(a,b)) {
      const p=sampleRoute?.(a.tr,a.r,a.t+a.qidu,{wrap:(_,t)=>t});
      const q=sampleRoute?.(b.tr,b.r,b.t+a.qidu,{wrap:(_,t)=>t});
      if (p?.route && q?.route && commonRuns(p.route,q.route).some(r=>{
        const x=p.chainageM-r.a, y=q.chainageM-r.b;
        return !r.same && x+a.meta.half>0 && y+b.meta.half>0 &&
          x+y<r.endA-r.a+a.meta.half+b.meta.half;
      })) return true;
    }
    return lastLive && w>=2 && i>0 && ids[w-2]===21914 && ids[w-1]===21141 && ids[w]===1453 &&
      idsOf(b)[i-1]===21189 && a.arr+CONFLICT>=b.r.schedule[i-1].depSec-b.t &&
      b.arr+CONFLICT>=a.r.schedule[w-1].depSec-a.t;
  }
  // 同站抵達時間相近，或下一段會被追上時，先找能避開來車的另一股。
  function close(a,b,forecast=false) {
    if (gap(a,b)<=CONFLICT || centerConflict(a,b)) return true;
    // 跨夜列車與當日上午的列車可能在枋山站外相遇，兩者原始秒數相隔一天。
    if (gap(a,b)<=CLEAR && a.meta.names[a.w]==='tra_sched:枋山' &&
        (meetOnLeg(a,b)||meetOnLeg(b,a))) return true;
    if (lastLive && (meetOnLeg(a,b) || meetOnLeg(b,a))) return true;
    // 同一上游站回報的兩班停靠車，誤點仍可能改變。只提早找空股，不改發車先後或時刻。
    if (lastLive && gap(a,b)<=330 && a.upstream && a.upstream===b.upstream &&
        a.r.stops[a.w].stop!==false && b.r.stops[b.w].stop!==false &&
        a.meta.names[a.w-1] && a.meta.names[a.w-1]===b.meta.names[b.w-1] &&
        a.meta.names[a.w+1] && a.meta.names[a.w+1]===b.meta.names[b.w+1]) return true;
    // 有實報才把不確定的時間列入選股。錄程只用來檢查停靠列車改道時是否有足夠的清空時間。
    if (lastLive && (a.observed || b.observed) && (forecast
        ? Math.max(a.early-b.late,b.early-a.late)
        : Math.max(a.tdxEarly-b.tdxLate,b.tdxEarly-a.tdxLate))<=CLEAR) return true;
    if (!lastLive || (!a.observed && !b.observed) || gap(a,b)>360) return false;
    const before=a.dep<b.arr?a:b, after=before===a?b:a;
    const w=before.w, i=after.w;
    if (before.r.stops[w].stop===false || !before.meta.names[w+1] || before.meta.names[w+1]!==after.meta.names[i+1]) return false;
    const spread=after.r.schedule[i+1].arrSec-after.t-(before.r.schedule[w+1].arrSec-before.t);
    return spread<=150 && (after.r.stops[i].stop===false || spread<60);
  }
  const longStay=a=>lastLive && a.dep-a.arr>=LOOKAHEAD && a.r.stops[a.w].stop!==false;
  // 長停車可在已經指定待避股道的鄰站接回原路，該站整列車身下的有向邊必須保持不變。
  function sameEnd(old,next,half,tail) {
    for (let n=0;n<Math.min(old.edges.length,next.edges.length);n++) {
      const i=tail?old.edges.length-n-1:n, j=tail?next.edges.length-n-1:n;
      if (old.edges[i].edgeId!==next.edges[j].edgeId || old.nodeIds[i]!==next.nodeIds[j]) return false;
      if ((tail?old.path.length-old.path.d[i]:old.path.d[i+1])>=half) return true;
    }
    return false;
  }
  // 永康已核對的雙端待避進路。離開新市後若仍在相同前綴且沒有切點或舊改道，
  // 可按車頭餘距及新增共用邊的時窗檢查。通過車維持原有條件。
  function yongkangApproach({r,w}) {
    return lastLive && w>0 && r.plan.pathIds[w-1]===5033 && r.plan.pathIds[w]===5058 &&
      r.stops[w].stop!==false && !r.cuts?.[w-1] && r.approach?.w!==w-1;
  }
  // 改道前先把車頭進入、車尾離開同一段道岔的里程反算成時刻。使用畫面同一條跑段曲線，
  // 時刻相對於這一幀。兩端都要計入尚未消化的誤點與預測範圍。無法判定時保持原進路。
  function windowOn(a,k,path,j,boundary=null) {
    const {r,tr,meta,t}=a, start=r.schedule[k].depSec, end=r.schedule[k+1].arrSec;
    // 列車已進入前站跑段時，僅可在前方分流。把兩條進站線的長度差加到車身兩端，
    // 同時涵蓋改道後依剩餘里程重新插值的誤差。
    const extra=k===a.w-1 && t>start && (r.plan.pathIds[k]===612 || yongkangApproach(a)) ?
      Math.abs(path.path.length-geometry.unfold(r.plan.pathIds[k]).path.length) : 0;
    const lo=boundary??(path.path.d[j]-meta.half-extra), hi=boundary??(path.path.d[j+1]+meta.half+extra);
    // 反向列車也可能停平鎮。只讀其完整停靠曲線，不改動對向列車的路徑或切點。
    const cut=r.cuts?.[k];
    if ((cut && !(cut.length===1 && tr.stops[cut[0].k]?.name==='平鎮')) || start>=end || lo<=0 || hi>=path.path.length) return null;
    function crossing(bound,upper) {
      let l=start,h=end;
      while (h-l>.25) {
        const m=(l+h)/2,p=sample(tr,m,{wrap:(_,x)=>x});
        if (!p || p.segmentIndex!==k || !Number.isFinite(p.f)) return NaN;
        const approach=r.approach?.w===k ? r.approach : null;
        // 曾在進站途中改道的來車要沿螢幕上的剩餘里程反算，不能再用全段比例。
        const distance=approach ? p.chainageM-p.route.offsets[k-r.routeFrom] : p.f*path.path.length;
        if (!Number.isFinite(distance)) return NaN;
        if (distance<bound) l=m; else h=m;
      }
      return (upper?h:l)-t;
    }
    return [crossing(lo,false)+a.early-a.arr,crossing(hi,true)+a.late-a.dep];
  }
  // 月台前後的共用邊可能跨越停車時間。最接近站心的邊以左右兩邊
  // 可完整反算的外側邊作上下界，整段停留一併納入。終到車進站後不假設清空。
  function platformWindow(a,k,j,source,opening,precise=false) {
    const m=a.w, ids=idsOf(a);
    const via=opening || (source ? [352,385] : [ids[m-1],ids[m]]);
    if (!opening && (via[1]!==385 || m && ![342,352].includes(via[0]))) return null;
    const enter=m ? geometry.unfold(via[0]) : null, leave=via[1]!=null ? geometry.unfold(via[1]) : null;
    const first=leave?.edges.findIndex((_,i)=>leave.path.d[i]>a.meta.half)??-1;
    const last=enter ? enter.edges.findLastIndex((_,i)=>enter.path.d[i+1]+a.meta.half<enter.path.length) : -1;
    if (k===m ? j>=first : k!==m-1 || j<=last) return null;
    // 南港站心兩端的共用邊。車頭跨入出站段時，車尾仍在進站段，
    // 分別按編組半長反算兩端的占用時間，避免把整段月台的時間套在每一條邊。
    if (precise && enter && leave && via[0]===21236 && (via[1]===451 || via[1]===20584)) {
      const path=k===m ? leave : enter, base=k===m ? 0 : -enter.path.length;
      const at=(x,side)=>x<0 ? windowOn(a,m-1,enter,0,enter.path.length+x)?.[side] :
        x>0 ? windowOn(a,m,leave,0,x)?.[side] : side ? a.late : a.early;
      const start=at(base+path.path.d[j]-a.meta.half,0), end=at(base+path.path.d[j+1]+a.meta.half,1);
      if (Number.isFinite(start) && Number.isFinite(end) && start<end) return [start,end];
    }
    const lo=!m ? a.early : last>=0 ? windowOn(a,m-1,enter,last)?.[0] : null;
    if (!leave && Number.isFinite(lo)) return [lo,Infinity];
    const hi=first>=0 ? windowOn(a,m,leave,first)?.[1] : null;
    return Number.isFinite(lo) && Number.isFinite(hi) && hi>lo ? [lo,hi] : null;
  }
  function clearDuringMove(a,k,path,j,peers,shulin=false) {
    const origin=a.w===0;
    if (!a.rebuildDwell && !origin && a.t>a.r.schedule[a.w-1].depSec &&
        !yongkangApproach(a) && (idsOf(a)[a.w-1]!==612 || a.r.approach?.w===a.w-1)) return false;
    const here=windowOn(a,k,path,j) || (a.qidu && platformWindow(a,k,j,true)) ||
      (a.openingPair && platformWindow(a,k,j,false,a.openingPair,a.terminalPeer));
    if (!here) return false;
    for (const b of peers) for (const m of [b.w-1,b.w]) {
      const id=idsOf(b)[m];
      if (id==null) continue;
      const other=geometry.unfold(id);
      for (let n=0;n<other.edges.length;n++) if (other.edges[n].resource===path.edges[j].resource) {
        // 樹林 1344 與其他兩股同向合流，只准先清尾、後車再進入，不以改股交換車序。
        const exit=origin && m!==b.w-1;
        // 樹林始發車仍在月台，另一股已報本站的停車若先發車，須在浮洲也保持領先。
        // 兩車車身逐邊核對，禁止靠改股把後車送到前車之前。
        const first=exit && shulin && b.station && !b.past && b.r.stops[b.w].stop!==false &&
          b.dep>=0 && b.dep<a.dep && b.r.schedule[m+1].depSec-b.t+STEP<a.r.schedule[1].arrSec-a.t;
        if (exit && !(shulin && b.observed && b.meta.names[m+1]===a.meta.names[1] &&
            (id===1348 || id===1350) && (first || b.dep>a.dep) &&
            (other.edges[n].b>other.edges[n].a)===(path.edges[j].b>path.edges[j].a))) return false;
        const there=windowOn(b,m,other,n) || (a.qidu && platformWindow(b,m,n,false)) ||
          (a.openingPair && b.w>0 && (!a.zhunanRestore || idsOf(b)[b.w-1]===1744 && idsOf(b)[b.w]===1126) && platformWindow(b,m,n,false,[idsOf(b)[b.w-1],idsOf(b)[b.w]],a.terminalPeer));
        if (!there || !(Math.max(here[0]-there[1],there[0]-here[1])>STEP) || exit && !((first ? here[0]-there[1] : there[0]-here[1])>STEP)) return false;
      }
    }
    return true;
  }
  // 金崙另一月台的進站路徑保留太麻里已選定的出站股，直到金崙站內才分流。
  const continuesSiding=(ids,w)=>ids[w-2]===21946 && ids[w-1]===21947 && ids[w]===6581;
  const viaPingzhen=(r,w,tr)=>r.plan.pathIds[w-1]===612 && [620,621].includes(r.plan.pathIds[w]) &&
    r.cuts?.[w]?.length===1 && tr.stops[r.cuts[w][0].k]?.name==='平鎮';
  // 太麻里始發、金崙長停。列車仍在起站時才可決定下一站分股。
  const jinlunOrigin=a=>a.w===1 && idsOf(a)[0]===6296 && idsOf(a)[1]===6587 &&
    a.meta.names[0]==='tra_sched:太麻里' && a.meta.names[1]==='tra_sched:金崙' && a.meta.names[2]==='tra_sched:瀧溪' &&
    a.r.stops[1].stop!==false && a.meta.half<=90 && a.dep-a.arr>=LOOKAHEAD && a.t<a.r.schedule[0].depSec;
  function eligible(a,restore) {
    const {r,w,t,meta} = a;
    if (a.tr._crowdV!=null || !w || w >= r.schedule.length-1 || r.cuts?.[w-1] || (r.cuts?.[w] && !viaPingzhen(r,w,a.tr))) return false;
    const origin=jinlunOrigin(a), lead = (origin?r.schedule[0].depSec:r.schedule[w-1].arrSec) - t;
    if (lead > PLAN_AHEAD || (a.dep > LOOKAHEAD-CLEAR && !longStay(a) && !origin) || (!a.rebuildDwell && lead<=0 && (!a.observed || a.arr<15))) return false;
    // 下一站已選好股時，指定的出站段只要停進同一個位置就不影響它。
    const sameNext=a.openingPair && geometry.unfold(a.openingPair[1])?.to===geometry.unfold(idsOf(a)[w])?.to;
    for (let i=w-1;i<=w+1;i++) if (r.reversals.includes(i) || meta.locked.has(i) && !(i===w && restore) && !(sameNext && i===w+1) && !(a.terminalPeer && i===w+1 && idsOf(a)[w]===457) && (i===w || !longStay(a)) && !(i===w-1 && continuesSiding(idsOf(a),w))) return false;
    return true;
  }
  // 前站進站時車頭可先伸過站心，但轉轍點須在車頭前至少 35 m。
  // 停妥時車心在站心。開車後另按實際行駛里程及剩餘路徑檢查。
  function incomingPrefixM({tr,r,w,t,meta}) {
    if (!w || t>r.schedule[w-1].depSec) return meta.half;
    if (t>=r.schedule[w-1].arrSec) return meta.half+35;
    if (w===1) return meta.half;
    const pos=sample(tr,t,{wrap:(_,s)=>s});
    if (!pos || pos.segmentIndex!==w-2) return meta.half;
    const at=pos.chainageM-pos.route.offsets[w-1-r.routeFrom];
    return Math.max(meta.half,at+meta.half+35);
  }
  // 首開重建遇到三車同時停站：兩車同股，另一方向的停車點又擋住待避股。
  // 兩端尚未離開前站才可同時試排。每一條新共用邊都要有足夠清尾時間。
  function stationPair(a,group,at) {
    const w=a.w, ids=idsOf(a), key=ids[w-1], out=ids[w];
    const plan=key===8587 && out===8597 && a.meta.names[w]==='tra_sched:宜蘭' ? [21937,21938,8716,4041,8717,4044] :
      key===1677 && out===1693 && a.meta.names[w]==='tra_sched:瑞芳' ? [21931,21932,1782,20308,20699,20706] : null;
    if (!plan || !group.some(c=>c.tr!==a.tr && idsOf(c)[c.w-1]===key && idsOf(c)[c.w]===out &&
        c.r.stops[c.w].stop!==false && c.arr<=at && c.dep>=at)) return false;
    const targets=group.filter(c=>idsOf(c)[c.w-1]===plan[2] && idsOf(c)[c.w]===plan[3] && gap(a,c)<=0);
    if (targets.length!==1) return false;
    const b=targets[0];
    const canMove=c=>c.w>0 && c.w<c.r.schedule.length-1 && c.tr._crowdV==null &&
      c.t<=c.r.schedule[c.w-1].depSec && c.r.stops[c.w].stop!==false &&
      ![c.w-1,c.w,c.w+1].some(h=>c.r.reversals.includes(h)||c.meta.locked.has(h)) &&
      !c.r.cuts?.[c.w-1] && !c.r.cuts?.[c.w];
    if (!canMove(a)||!canMove(b)||!geometry.joinable(plan[0],plan[1])||!geometry.joinable(plan[4],plan[5])) return false;
    const trial=(c,pair)=>{
      const route=idsOf(c).slice(); route.splice(c.w-1,2,...pair);
      return {...c,r:{...c.r,activeRoute:null,plan:{...c.r.plan,pathIds:route}}};
    };
    const x=trial(a,plan.slice(0,2)),y=trial(b,plan.slice(4,6));
    function check(c,test,paired,other) {
      const list=group.filter(u=>u.tr!==c.tr).map(u=>u===other?paired:u), busy=occupied(list);
      const {meta,w}=c, old=idsOf(c), pair=pairOf(test);
      const avoidRes=new Set(),avoidNodes=new Set();
      for (const u of list) {
        if (gap(u,c)>CLEAR) continue;
        const before=idsOf(u)[u.w-1], after=idsOf(u)[u.w];
        avoidNodes.add(after!=null?geometry.unfold(after).from:geometry.unfold(before).to);
        for (const edge of sidings.body(before,after,u.meta.half)) avoidRes.add(edge);
      }
      // 對向車換股的理由是讓出試排中的待避股。新兩股間不得共用停車位置。
      if (c===b && !sidings.body(old[w-1],old[w],meta.half).some(e=>avoidRes.has(e))) return;
      const resources=new Set(pairOf(c).flatMap(id=>geometry.unfold(id).edges.map(e=>e.resource)));
      return sidings.reroute({
        ids:old,names:meta.names,coords:meta.coords,w,avoidNodes,avoidRes,half:meta.half,maxSpan:2,
        allowPath:(k,id)=>{
          if (id!==pair[k-w+1]) return false;
          const path=geometry.unfold(id);
          if (!sameEnd(geometry.unfold(old[k]),path,k===w?meta.half:incomingPrefixM(c),k===w)) return false;
          return path.edges.every((e,n)=>!busy.avoidRes.has(e.resource)||resources.has(e.resource)||
            clearDuringMove(c,k,path,n,list));
        }
      });
    }
    const m=check(a,x,y,b);
    if (!m) return false;
    const n=check(b,y,x,a);
    if (!n) return false;
    assign(a,m); assign(b,n); return true;
  }
  // 大林第三月台東側。通過車的尾部在站心仍會覆蓋北端道岔。
  // 限無歷史首開，先到的待避車尚未抵達石龜時分流，南端則由通過車先清尾。
  function dalinPlatform(a,peers,group) {
    const {w,meta,r,t}=a;
    if (!sidings.dalin || !a.openingDwell || r.stops[w-1].stop===false || r.stops[w].stop===false ||
         meta.half!==80 || t>=r.schedule[w-1].arrSec ||
        peers.length!==1 || idsOf(a)[w-1]!==4791 || idsOf(a)[w]!==4795) return false;
    const b=peers[0], i=b.w;
    if (b.r.stops[i].stop!==false || idsOf(b)[i-1]!==4791 || idsOf(b)[i]!==4798 ||
        !(a.late>b.early && a.arr+CLEAR<b.early && b.late+CLEAR<a.dep)) return false;
    const enter=geometry.unfold(21977), leave=geometry.unfold(21978);
    const at=(u,key)=>u.edges.findIndex(e=>e.edgeId===key);
    const j=at(enter,'30889475:2'), k=at(leave,'30889475:6');
    if (j<0 || k<0 || !(enter.path.length-enter.path.d[j+1]>meta.half+35 && leave.path.d[k]>meta.half+35)) return false;
    if (group.some(c=>c.tr!==a.tr && c.tr!==b.tr && pairOf(c).some(id=>
        geometry.unfold(id).edges.some(e=>e.wayId==='518370765' || e.wayId==='30889475')))) return false;
    // 通過車車尾跨過站心才會離開北端共邊，取更上游一整條邊的車頭時間作保守界線。
    const main=geometry.unfold(4791), out=geometry.unfold(4798);
    const before=at(main,'30889475:0'), after=at(out,'30889475:6');
    if (before<0 || after<0) return false;
    const x=windowOn(a,w-1,enter,j), y=windowOn(b,i-1,main,before);
    const u=windowOn(b,i,out,after), v=windowOn(a,w,leave,k);
    return x && y && u && v && x[1]+STEP<y[0] && u[1]+STEP<v[0];
  }
  // 南靖通過車已報本站，前車仍報嘉義。兩車原先同股，通過車可沿
  // 已驗證的站內中股完成實報校正。舊位置和落點各自在共同進、出站段，
  // 只有當輪、同一對車且全車已清空道岔才確認換股。
  let passes=new WeakMap(),confirmed=new WeakMap();
  planStationTracks.reportedPass=(tr,now,time,obs,accept)=>{
    const plan=passes.get(tr);
    if (!plan || plan.now!==now || plan.obs!==obs) return false;
    const {a,b,group}=plan, {w,r,meta}=a, ids=idsOf(a), i=b.w;
    const report=obs.get(String(tr.train)), prev=obs.get(String(b.tr.train));
    if (!report?.day || report.day!==tr._rday || prev?.day!==report.day || b.tr._rday!==report.day ||
        tr.stops._prevNight || b.tr.stops._prevNight || tr._crowdV!=null || b.tr._crowdV!=null ||
        report.status!==2 || report.sta!=='4100' || !report.advance || !report.anchored ||
        prev.status!==2 || prev.sta!=='4080' || !prev.repeated || prev.advance || prev.anchored ||
        report.stopIndex!==(r.stopIndexes?.[w]??w) || prev.stopIndex!==(b.r.stopIndexes?.[i-2]??i-2) ||
        !(report.elapsedSec>0 && report.elapsedSec<=120 && prev.delay>0 && prev.elapsedSec>=0 && prev.elapsedSec<=90) ||
        report.eventSec!==r.stops[w].depSec || prev.eventSec!==b.r.stops[i-2].depSec ||
        !r.stops[w-2].stop || r.stops[w-1].stop!==false || r.stops[w].stop!==false ||
        !b.r.stops[i-1].stop || !b.r.stops[i-2].stop || !b.r.stops[i].stop || b.r.stops[i]._plannedDwell ||
        ids[w-1]!==4952 || ids[w]!==4953 || ids[w-2]!==4939 || idsOf(b)[i-2]!==4939 ||
        idsOf(b)[i-1]!==4952 || idsOf(b)[i]!==4953 ||
        [w-1,w,w+1].some(k=>meta.locked.has(k) || r.reversals.includes(k)) ||
        r.cuts?.[w-1] || r.cuts?.[w]) return false;
    const src=report.eventSec+report.delay*60+report.elapsedSec;
    if (!(src<=now && now-src<=90 && src===prev.eventSec+prev.delay*60+prev.elapsedSec)) return false;
    // 中股可能另有北上進路。逐車確認其車頭最早抵達入口的時刻，
    // 已進站、無法反推整列位置或沒有 10 秒餘裕就不採用。
    const [inside,outside]=[21966,21967].map(id=>geometry.unfold(id));
    if (!inside || !outside) return false;
    const old=new Set(pairOf(a).flatMap(id=>geometry.unfold(id).edges.map(e=>e.resource)));
    const added=new Set([...inside.edges,...outside.edges].map(e=>e.resource).filter(k=>!old.has(k)));
    for (const c of group) if (c!==a && c!==b && pairOf(c).some(id=>geometry.unfold(id).edges.some(e=>added.has(e.resource)))) {
      const inc=c.w && geometry.unfold(idsOf(c)[c.w-1]);
      const j=inc && inc.edges.findIndex(e=>added.has(e.resource));
      const live=obs.get(String(c.tr.train));
      if (!c.observed || c.past || !live || live.day!==report.day || live.status!==2 ||
          !(live.stopIndex>=0 && live.stopIndex<(c.r.stopIndexes?.[c.w]??c.w)) ||
          !(Math.abs(live.eventSec+live.delay*60+live.elapsedSec-src)<.001) ||
          !inc || !(j>0) || c.t>=c.r.schedule[c.w].arrSec) return false;
      const enter=windowOn(c,c.w-1,inc,j,inc.path.d[j]-c.meta.half-35);
      if (!enter || !(enter[0]>STEP)) return false;
    }
    const move=sidings.reroute({ids,names:meta.names,coords:meta.coords,w,...occupied([b]),
      half:meta.half,maxSpan:2,allowPath:(k,id)=>id===(k===w?21967:21966) &&
        sameEnd(geometry.unfold(ids[k]),geometry.unfold(id),meta.half+35,k===w)});
    if (!move) return false;
    const trial={...r,activeRoute:null,plan:{...r.plan,pathIds:move.ids}};
    if (!accept(b.tr,sampleRoute(tr,trial,time,{wrap:(_,s)=>s}))) return false;
    assign(a,move); confirmed.set(b.tr,{i,day:prev.day,now});
    passes.delete(tr);
    return true;
  };
  function reassign(a,peers,group,queue,departed,clear) {
    const {r,w,meta,tr,t} = a, ids = idsOf(a);
    const inId=ids[w-1], outId=ids[w];
    const body=new Set(sidings.body(inId,outId,meta.half));
    // 只有兩班同時會用到的車身範圍才觸發改道。例：較早到站的列車進站時
    // 經過另一班的停車點，但停妥後兩班並排，不能只因它們的進站路徑重疊就改股。
    const throughCenter=peers.some(b=>centerConflict(a,b));
    if (!throughCenter && !peers.some(b=>{
      if (!close(a,b)) return false;
      const path=idsOf(b), i=b.w;
      return sidings.body(path[i-1],path[i],b.meta.half).some(e=>body.has(e));
    })) return false;
    // 已離站的對向車僅供檢查新進路，不觸發分流或延長等待。
    const approaching=departed?.get(meta.names[w])?.filter(b=>
      b.tr!==tr && meta.names[w-1]===b.meta.names[b.w+1] && opposite(inId,idsOf(b)[b.w]));
    const occupiedPeers=approaching?.length ? peers.concat(approaching) : peers;
    const {avoidNodes,avoidRes}=occupied(occupiedPeers);
    // 也要從另一列車的角度核對。新股的停車位置能分開，但分流點可能還在
    // 對方的車身下方，例如路竹出站 117 m 即合流，容不下半列 137.4 m 的車。
    const otherBodies=new Set(), otherStops=new Set();
    for (const b of occupiedPeers) {
      const path=idsOf(b), before=path[b.w-1], after=path[b.w];
      otherStops.add(after!=null?geometry.unfold(after).from:geometry.unfold(before).to);
      for (const edge of sidings.body(before,after,b.meta.half)) otherBodies.add(edge);
    }
    // 缺少可用歷史且開頁當下應停在此站，僅在預排期間核對已派用的替代股。
    // 只檢查同向同股、前站尚未出發的停站車。已選好的其他進路不動。
    const fallback=a.openingDwell && t<=r.schedule[w-1].depSec &&
      peers.some(b=>idsOf(b)[b.w-1]===inId && idsOf(b)[b.w]===outId && close(a,b)) ?
      (inId===1677 && outId===1693 ? [21931,21932] :
        inId===1148 && outId===1560 ? [1150,1564] :
        inId===4611 && outId===4618 ? [4610,4614] : null) : null;
    const gangshan=inId===5116 && outId===5129 && t<=r.schedule[w-1].depSec;
    const zhongli=inId===612 && (outId===620 || outId===621);
    // 永康南下既有待避股經兩端渡線。按車頭進入與車尾
    // 清空時間逐邊核對所有相鄰列車，避免把整段北上正線都視為同時占用。
    const yongkang=lastLive && inId===5033 && outId===5058 && r.stops[w].stop!==false &&
      (t<=r.schedule[w-1].depSec || yongkangApproach(a));
    // 太麻里電化側線的兩段接頭亦經過鄰股進出路徑。逐邊確認咽喉錯時淨空。
    const taimali=inId===6288 && outId===6294 && meta.names[w]==='tra_sched:太麻里';
    // 三股在同一時刻確實都有車，才開放長停車借用第四股。
    const origin=jinlunOrigin(a);
    const jinlun=origin && peers.some(p=>{
      if (idsOf(p)[p.w-1]!==6184 || idsOf(p)[p.w]!==6190 || p.arr<a.arr || p.arr>a.dep) return false;
      const holds=(i,j)=>peers.some(b=>b.arr<=p.arr && b.dep>=p.arr && idsOf(b)[b.w-1]===i && idsOf(b)[b.w]===j);
      return holds(6296,6587) && holds(21032,21033);
    });
    if (origin && !jinlun) return false;
    // 龜山北上通過車只在同向待避車占著 2B 時才能走中間股。
    // 南下也可能經兩端渡線使用 2A，另查整組列車的車身及道岔時間窗。
    const passGuishan=inId===8617 && outId===8619 && r.stops[w].stop===false &&
      peers.some(b=>idsOf(b)[b.w-1]===8617 && idsOf(b)[b.w]===8619 && b.r.stops[b.w].stop!==false &&
        b.arr<=a.arr && a.dep<=b.dep);
    // 北上待避車可能短暫共用南下進路，核對整組車的進出時窗再選股。
    const zhunan=lastLive && inId===1744 && outId===1126 && r.stops[w].stop!==false && t<=r.schedule[w-1].depSec;
    const busy=a.directMeet || a.openingPair || zhunan || passGuishan || zhongli || throughCenter || yongkang || taimali || jinlun || fallback ? group.filter(b=>b.tr!==tr) : null;
    const traffic=busy && occupied(busy).avoidRes;
    const prefix=incomingPrefixM(a);
    if (!Number.isFinite(prefix)) return false;
    // 兩班原來可能共用站外正線。長停車只有在額外共用的道岔已確認錯時通過時才允許改道。
    const old = new Set();
    for (const id of [inId,outId]) for (const e of geometry.unfold(id).edges) old.add(e.resource);
    const dalin=inId===4791 && dalinPlatform(a,occupiedPeers,group);
    const move = sidings.reroute({
      ids, names:meta.names, coords:meta.coords, w, avoidNodes, avoidRes, half:meta.half, maxSpan:2, boards:k=>boardsAt(r,k),
      jinlun,throughCenter,passGuishan,terminalPeer:a.terminalPeer,dalinPlatform:dalin,
      passLongStay:inId===1091 && outId===1100 && peers.some(b=>longStay(b) && close(a,b) &&
        b.dep-b.arr>a.dep-a.arr && idsOf(b)[b.w-1]===inId && idsOf(b)[b.w]===outId),
      allowPath:(k,id)=>{
        if (jinlun && id!==(k===w?21982:21981)) return false;
        if (taimali && id!==(k===w?21947:21946)) return false;
        if (dalin && id!==(k===w?21978:21977)) return false;
        if (a.jin && id!==(k===w?21369:21129)) return false;
        if (id===21970 && !zhunan) return false;
        if (queue && id!==queue[k-w+1]) return false;
        if (yongkang && t>r.schedule[w-1].depSec && id!==(k===w?21927:21926)) return false;
        if (throughCenter && !a.rinan && id!==(a.qidu ? (k===w?385:352) : (k===w?1456:21913))) return false;
        const path=geometry.unfold(id), tail=k===w;
        if (path.nodeIds.some(n=>otherStops.has(n)) || path.edges.some(e=>otherBodies.has(e.resource) &&
            !(dalin && id===21977 && (e.edgeId==='30889475:1' || e.edgeId==='30889475:2')))) return false;
        const timed=a.ruifangDiesel || !fallback || id===fallback[k-w+1] ? traffic : null;
        if (timed && !path.edges.every((e,j)=>!timed.has(e.resource) || old.has(e.resource) ||
            clearDuringMove(a,k,path,j,busy))) return false;
        if (!sameEnd(geometry.unfold(ids[k]),path,tail?meta.half:prefix,tail)) return false;
        return path.edges.every((e,j)=>!avoidRes.has(e.resource) || old.has(e.resource) ||
          (longStay(a) || timed || gangshan && (id===21922 || id===21923)) && clearDuringMove(a,k,path,j,peers));
      }
    });
    if (!move) return false;
    // 汐止中股兩端都有一段會借用對向正線。前車讓開後，閉塞的秒差可能縮小，
    // 不能只用此刻被擋住的到站時間來判定對向車已經通過。
    if (outId===21169 && move.ids[w]===21219 && group.some(b=>
      b.tr!==tr && b.w>0 && idsOf(b)[b.w-1]===21913 && idsOf(b)[b.w]===1456 &&
      Math.max(a.early-b.late,b.early-a.late)<=CLEAR+CONFLICT)) return false;
    // 北新竹往新竹的中股也與六家線出發路徑重合。
    if (outId===808 && move.ids[w]===20090 && group.some(b=>b.w===1 && idsOf(b)[0]===1562 &&
        Math.max(a.early-b.late,b.early-a.late)<=CLEAR+CONFLICT)) return false;
    if (viaPingzhen(r,w,tr)) {
      // 平鎮位於回到原路以後，從新的路徑起點重新量測里程。停點和時刻均不變。
      const cut=r.cuts[w][0], before=geometry.unfold(outId), after=geometry.unfold(move.ids[w]);
      const remaining=before.path.length-cut.at;
      if (![21955,21958].includes(move.ids[w-1]) || !sameEnd(before,after,remaining+meta.half,true)) return false;
      move.cuts=r.cuts.slice();
      move.cuts[w]=[{...cut,at:after.path.length-remaining}];
    }
    if (continuesSiding(ids,w) && (move.ids[w-1]!==21948 || move.ids[w]!==6587)) return false;
    // 誤點晚報時只允許在車頭前方、尚未到達的道岔分流。原路與新路必須同向，
    // 且只讓剩餘行程吸收微小長度差。兩條線的交會點不能視為相同的前綴。
    if (!a.rebuildDwell && t>=r.schedule[w-1].arrSec) {
      const old=geometry.unfold(inId), next=geometry.unfold(move.ids[w-1]);
      let j=0;
      while (j<old.edges.length && old.edges[j].edgeId===next.edges[j]?.edgeId && old.nodeIds[j]===next.nodeIds[j] && old.nodeIds[j+1]===next.nodeIds[j+1]) j++;
      const pos=sample(tr,t,{wrap:(_,s)=>s});
      if (!pos || pos.segmentIndex!==w-1 || pos.f>=1) return false;
      const at=pos.chainageM-pos.route.offsets[w-1-r.routeFrom];
      if (!(old.path.d[j] > at+meta.half+35) || Math.abs(next.path.length-old.path.length)>Math.min(50,.05*(old.path.length-at))) return false;
      if (pos.f>0) r.approach={w:w-1,at,start:pos.f};
    }
    if (clear && !clear(move)) return false;
    if (jinlun && !lastLive) selectedOrigins.add(r);
    assign(a,move);
    return true;
  }
  // 兩班在月台有各自的股道，但出站後會併回同向正線。快車若即將趕上，
  // 在慢車發車前就確認先後；一旦駛離，不能把它拉回站內。
  // 樹林兩條南下線分別有始發車和終到車，第三班必須在兩車停留時通過。
  // 只在始發出現前及終到車離開浮洲前成對試排。第三月台不作通過股，
  // 北端渡線新增的每一條共用邊均須逐車確認已清空。
  function shulinPair(a,peers,group,pick) {
    if (!sidings.shulinTerminal || a.w || idsOf(a)[0]!==541 || a.meta.names[0]!=='tra_sched:樹林' ||
        a.meta.names[1]!=='tra_sched:南樹林') return null;
    const terminal=peers.filter(b=>b.w>1 && b.w===b.r.schedule.length-1 &&
      idsOf(b)[b.w-1]===532 && b.meta.names[b.w-1]==='tra_sched:浮洲');
    if (terminal.length!==1) return null;
    const b=terminal[0], k=b.w-1, ids=idsOf(b).slice();
    if (b.past || b.station || b.r.approach?.w===k || b.tr._crowdV!=null || b.r.cuts?.[k] || b.r.reversals.includes(k) ||
        b.meta.locked.has(k) || b.meta.locked.has(b.w) || !(b.r.schedule[k].depSec-b.t+b.early-b.arr>0) ||
        !geometry.joinable(ids[k-1],21971) ||
        !peers.some(c=>!c.past && idsOf(c)[c.w-1]===529 && idsOf(c)[c.w]===541 &&
          c.r.stops[c.w].stop===false && c.arr>=Math.max(a.arr,b.arr) && c.dep<=Math.min(a.dep,b.dep))) return null;
    const path=geometry.unfold(21971), old=geometry.unfold(532);
    if (path.to!=='2438359695' || !sameEnd(old,path,incomingPrefixM(b),false)) return null;
    const others=group.filter(c=>c.tr!==b.tr);
    // 第三月台發車的 1344 和進站段共用相反方向的整個尾段。
    // 核對完整節點序列後，在最外共用邊反算兩車進出時窗，車頭進入前必須淨空。
    const cleared=new Set(), sharedStart=path.nodeIds.findIndex((n,i)=>n==='7928458887' && path.nodeIds.indexOf('7928458888')>i);
    for (const c of others) {
      if (c.w || idsOf(c)[0]!==1344) continue;
      const other=geometry.unfold(1344), start=sharedStart;
      const len=path.edges.length-start;
      if (start<0 || other.edges.length<len || c.r.cuts?.[0] || c.r.approach?.w===0) return null;
      for (let i=0;i<=len;i++) if (path.nodeIds[start+i]!==other.nodeIds[len-i]) return null;
      const before=windowOn(c,0,other,len-1), after=windowOn(b,k,path,start);
      if (!before || !after || !(after[0]-before[1]>STEP)) return null;
      // 無有效里程或取樣覆蓋不到最外邊，不把跑段結尾當作已清空。
      const tail=other.path.d[len]+c.meta.half;
      const last=sample(c.tr,c.r.schedule[1].arrSec-.001,{wrap:(_,s)=>s});
      if (last?.segmentIndex!==0 || !(last.f*other.path.length>=tail)) return null;
      cleared.add(c);
    }
    const onOld=new Set(old.edges.map(e=>e.resource));
    for (let j=0;j<path.edges.length;j++) {
      const edge=path.edges[j];
      if (onOld.has(edge.resource)) continue;
      const share=others.filter(c=>pairOf(c).some(id=>geometry.unfold(id).edges.some(e=>e.resource===edge.resource)) && !(cleared.has(c) && j>=sharedStart));
      if (share.length && !clearDuringMove(b,k,path,j,share)) return null;
    }
    ids[k]=21971;
    const trial={...b,r:{...b.r,plan:{...b.r.plan,pathIds:ids}}};
    const next=peers.map(c=>c===b?trial:c), move=pick(next,occupied(next));
    return move?.ids[0]===544 ? {b,ids,move} : null;
  }
  function ruifangEntry(a,b) {
    if (!sidings.ruifangThird || !sample) return false;
    const path=geometry.unfold(21976), other=geometry.unfold(1677), exit=geometry.unfold(1698);
    const j=path?.nodeIds.indexOf('nlsc-1221-ruifang-3:a')-1, k=exit?.edges.findIndex(e=>e.edgeId==='975957770:0');
    if (!(j>=0 && k>=0 && other.edges[j]?.edgeId===path.edges[j].edgeId &&
        path.edges[j+1]?.wayId==='nlsc-1221-ruifang-3' &&
        path.path.length-path.path.d[j+2]>a.meta.half+35 && exit.path.d[k]>a.meta.half+35)) return false;
    const here=windowOn(a,a.w-1,path,j), there=windowOn(b,b.w-1,other,j);
    return here && there && here[0]>there[1]+STEP;
  }
  // 彰化南下兩個停車位置的出站進路，鍵是第二月台那一條、值是另一停車位置；花壇停正線與停待避股各一對。
  const changhuaSouth={4618:4614,22014:22056}, changhuaSide=Object.values(changhuaSouth);
  // 海線由追分南下進彰化的進路，值是同一個起點、停另一停車位置的那一條；追分兩個停車位置各一對。
  const changhuaSea={319:20279,20783:20784};
  // 彰化山、海線南下在花壇前的合流。往南第一條共邊按兩班實際編組和
  // 曲線量車頭與車尾，且下一站原車序不能翻轉。
  function southMerge(a,b) {
    if (a.upstream!=='3350' || !b.observed || b.past || !(b.station || b.upstream==='2260') ||
        !changhuaSea[idsOf(b)[b.w-1]] || !changhuaSouth[idsOf(b)[b.w]] || b.dep-a.dep<60 ||
        a.meta.names[a.w+1]!=='tra_sched:花壇' || b.meta.names[b.w+1]!==a.meta.names[a.w+1]) return false;
    const out=idsOf(a)[a.w], side=geometry.unfold(changhuaSouth[out] ?? out), main=geometry.unfold(idsOf(b)[b.w]);
    const j=side.edges.findIndex(e=>e.edgeId==='479817133:2');
    const k=main.edges.findIndex(e=>e.edgeId==='479817133:2');
    if (j<0 || k<0 || side.nodeIds[j]!==main.nodeIds[k] || side.nodeIds[j+1]!==main.nodeIds[k+1] ||
        side.path.d[j]<=a.meta.half+35 || main.path.d[k]<=b.meta.half+35) return false;
    const x=windowOn(a,a.w,side,j), y=windowOn(b,b.w,main,k);
    if (!x || !y) return false;
    return x[1]+STEP<y[0] &&
      a.r.schedule[a.w+1].depSec-a.t+STEP<b.r.schedule[b.w+1].arrSec-b.t;
  }
  function shouldWait(a,b,group) {
    if (a.meta.firstMerge?.w===a.w && a.meta.firstMerge.peer===b.tr &&
        changhuaSide.includes(idsOf(a)[a.w]) && southMerge(a,b)) return false;
    if (b.dep< -20) return false;
    // 被下游實報確認仍在上游的車到了表定發車時刻。後續通過車若還在
    // 更上游，且本站車尾能先清空合流道岔，不再為它預排延長待避。
    if (confirmed.get(a.tr)?.i===a.w && confirmed.get(a.tr).day===a.tr._rday &&
        last>=confirmed.get(a.tr).now && last-confirmed.get(a.tr).now<LOOKAHEAD && a.station && !a.past && a.dep<=0 && b.observed && b.upstream &&
        b.dep-a.dep>60 && b.r.stops[b.w].stop===false && idsOf(a)[a.w]===4953 && idsOf(b)[b.w]===21967) {
      const m=geometry.unfold(4953), n=geometry.unfold(21967);
      const u=m.nodeIds.indexOf('nlsc-1221-nanjing-xo-out:b'), v=n.nodeIds.indexOf('nlsc-1221-nanjing-xo-out:b');
      if (u>0 && v>0) {
        const leave=windowOn(a,a.w,m,u,m.path.d[u]+a.meta.half+35);
        const enter=windowOn(b,b.w,n,v,n.path.d[v]-b.meta.half-35);
        if (leave && enter && enter[0]-leave[1]>STEP) return false;
      }
    }
    // 八堵始發車仍報班表外的七堵，不能用該筆當成瑞芳的精確離站時刻。
    // 後車已報本站且慢一分鐘以上，合流口可先清尾才解除預排，逐幀保護不變。
    if (sidings.ruifangThird && a.outsideBadu && idsOf(a)[a.w-1]===21976 && idsOf(a)[a.w]===1698 &&
        b.station && idsOf(b)[b.w-1]===1677 && (idsOf(b)[b.w]===21736 || idsOf(b)[b.w]===1693) && b.dep-a.dep>=60) {
      const out=geometry.unfold(1698),other=geometry.unfold(idsOf(b)[b.w]);
      const m=out.edges.findIndex(e=>e.edgeId==='975957770:0'),n=other.edges.findIndex(e=>e.edgeId==='975957770:0');
      if (m>=0 && n>=0 && out.path.d[m]>a.meta.half+35 && other.path.d[n]>b.meta.half+35) {
        const here=windowOn(a,a.w,out,m), there=windowOn(b,b.w,other,n);
        if (here && there && there[0]-here[1]>STEP) return false;
      }
    }
    const {w,meta,r}=a, i=b.w;
    const stop=r.stops[w];
    // 單線兩端時刻已確定要在此交換先後。只有對應的超越車可按即時誤點重算出站順序。
    const yieldTo=stop._plannedDwell && stop._overtakeRef?.originalArrival!=null && stop._overtakeRef.tr===b.tr;
    if (!meta.names[w+1] || meta.names[w+1]!==b.meta.names[i+1] || (stop.stop===false && !yieldTo)) return false;
    // 最多往前看三站，遇分岔或兩分鐘以上的停站便截止，在下一次發車前再判斷。
    let k=1;
    while (k<3 && a.meta.names[w+k+1] && a.meta.names[w+k+1]===b.meta.names[i+k+1]) {
      const l=r.schedule[w+k], f=b.r.schedule[i+k];
      if (l.depSec-l.arrSec>=120 || f.depSec-f.arrSec>=120) break;
      k++;
    }
    const passing=b.r.schedule[i+k].arrSec-b.t, leaving=r.schedule[w+k].arrSec-a.t;
    const through=b.r.stops[i].stop===false;
    const at=r.schedule[w], passTime=b.r.schedule[i].depSec;
    const planned=r.stops[w]._ttYield?.by?.includes(b.tr) || at.arrSec<=passTime && passTime<=at.depSec;
    const margin=a.observed && through && planned ? 120 : 0;
    const firstArrival=b.r.schedule[i+1].arrSec-b.t-(r.schedule[w+1].arrSec-a.t);

    if (a.dep< -STEP && !a.station) return false;
    // 原有待避預測五分鐘內的後車。放行另按實際占用判斷。
    const horizon=a.observed && planned ? 300 : 120;
    if (passing>=leaving+margin || b.dep-a.dep>horizon) return false;
    // 後面兩站都通過、第三站共同辦客。若新實報顯示後車連到該站都
    // 不會先到，且距本站仍有兩分鐘以上，不用原有待避餘裕另扣前車。
    if (margin && a.station && b.observed && b.upstream && k===3 && b.dep-a.dep>120 &&
        firstArrival>120 && passing>=leaving &&
        r.stops[w+1].stop===false && b.r.stops[i+1].stop===false &&
        r.stops[w+2].stop===false && b.r.stops[i+2].stop===false &&
        r.stops[w+3].stop!==false && b.r.stops[i+3].stop!==false) return false;
    // 前車已報本站，後車才報上游。若兩班預估下一辦客站同時到達、後車也
    // 不會先開，就不能只依兩、三站以外的預測要求前車待避。
    const tied=firstArrival===0 && a.station && b.observed && b.upstream && through &&
      r.stops[w+1].stop!==false && b.r.stops[i+1].stop!==false &&
      b.r.schedule[i+1].depSec-b.t>=r.schedule[w+1].depSec-a.t;
    if ((firstArrival>0 || tied) && b.dep-a.dep>60 && !planned) return false;
    const ids=idsOf(a), other=idsOf(b);
    const busy=new Set(pairOf(b).flatMap(id=>geometry.unfold(id).edges.map(e=>e.resource)));
    const body=new Set(sidings.body(ids[w-1],ids[w],meta.half));
    if (Array.from(body).some(e=>busy.has(e))) return false;
    // 延後發車不能占住下一班始發車或進站車的月台。
    for (const c of group) {
      if (c.tr===a.tr || c.tr===b.tr || c.dep<0 || c.arr>Math.max(b.dep+45,60)) continue;
      const path=idsOf(c);
      if (sidings.body(path[c.w-1],path[c.w],c.meta.half).some(e=>body.has(e))) return false;
    }
    const out=geometry.unfold(ids[w]), pass=geometry.unfold(other[i]);
    const forward=new Set(pass.edges.map((e,k)=>pass.nodeIds[k]+'>'+pass.nodeIds[k+1]));
    return out.edges.some((e,k)=>forward.has(out.nodeIds[k]+'>'+out.nodeIds[k+1]));
  }
  // 八堵東端的另一月台經暖暖、四腳亭，在 9030180295 回到原線。這段會借用
  // 回程正線，須連同進站道岔、始發車尾與沿途對向車核對。僅核對過柴油支線車。
  function baduOrigin(a,stations,isDiesel) {
    const {meta,r,tr}=a, ids=idsOf(a);
    const siding=ids[2]===21931 && ids[3]===21932;
    if (a.w!==0 || ids[0]!==1669 || ids[1]!==1670 || (!siding && (ids[2]!==1677 || ids[3]!==1693)) ||
        !isDiesel?.(tr) || !['八堵','暖暖','四腳亭','瑞芳'].every((s,i)=>
          meta.names[i]==='tra_sched:'+s && (!meta.locked.has(i) || i===3 && siding) && !r.reversals.includes(i) && !r.cuts?.[i])) return;
    const alt=[1668,1674,siding?21963:1678];
    if (!alt.every((id,i)=>geometry.joinable(id,alt[i+1]??ids[3]))) return;
    const last=geometry.unfold(alt[2]);
    if (last.nodeIds[9]!=='9030180295' || !sameEnd(geometry.unfold(ids[2]),last,meta.half,true)) return;
    const path=geometry.route(alt,'tra_sched',null,{prefixM:250});
    if (path.offsets[0]<meta.half) return;
    // 四腳亭東端清尾後不再借用回程線，瑞芳的月台及待避可能再晚好幾分鐘。
    const clear=windowOn(a,2,last,8)?.[1];
    if (!Number.isFinite(clear)) return;
    const end=path.offsets[2]+last.path.d[9];
    const borrowed=new Set(path.edges.filter((e,j)=>path.path.d[j+1]>path.offsets[0]-meta.half &&
      path.path.d[j]<end).map(e=>e.resource));
    // 對向車即使尚未進入八堵的時間窗，也可能已在四腳亭。分段查到瑞芳端。
    for (let i=0;i<=3;i++) for (const b of stations.get(meta.names[i])||[]) {
      if (b.tr===tr) continue;
      for (const k of [b.w-1,b.w]) {
        const id=idsOf(b)[k];
        if (id==null || b.r.schedule[k+1].arrSec-b.t+b.late-b.dep<a.early-CLEAR ||
            b.r.schedule[k].depSec-b.t+b.early-b.arr>clear+CLEAR) continue;
        if (geometry.unfold(id).edges.some(e=>borrowed.has(e.resource))) return;
      }
    }
    return {ids:[...alt,...ids.slice(3)]};
  }
  // 借股前以整列占用核對：新進路上原路沒有用到的每一條邊，本車車頭進入到車尾離開的
  // 時窗，必須與同站所有其他列車（含第三車）在該邊的時窗相隔一個 STEP 以上。
  // 任何一方的時窗算不出來就不借股，維持原路。只選路，不產生任何等待。
  function clearNewEdges(a,move,group) {
    const others=group.filter(b=>b.tr!==a.tr);
    for (const k of [a.w-1,a.w]) {
      const old=idsOf(a)[k], id=move.ids[k];
      if (k<0 || id==null || id===old) continue;
      const used=new Set(old!=null ? geometry.unfold(old).edges.map(e=>e.resource) : []);
      const path=geometry.unfold(id);
      for (let j=0;j<path.edges.length;j++) {
        if (used.has(path.edges[j].resource)) continue;
        if (!windowOn(a,k,path,j) || !clearDuringMove(a,k,path,j,others)) return false;
      }
    }
    return true;
  }
  // 大林、七堵的兩條同向進路。原股被停靠車占到本站離站之後時，另一股
  // 若只排給未駛離前站、晚至少 90 秒抵達的同向列車，可依原有車距先後通過。
  function followOnSiding(a,peers,group) {
    const incoming=idsOf(a)[a.w-1], outgoing=idsOf(a)[a.w];
    const dalin=incoming===4791 && outgoing===4798 && !longStay(a);
    const qidu=incoming===1497 && outgoing===1528 && a.dep-a.arr<240;
    if (!dalin && !qidu) return false;
    if (!peers.some(b=>idsOf(b)[b.w-1]===incoming && idsOf(b)[b.w]===outgoing &&
        b.dep>a.dep+CLEAR && (dalin ? longStay(b) && b.arr<=0 : b.arr<a.arr))) return false;
    const candidates=dalin ? group.filter(b=>b.tr!==a.tr) : peers;
    const first=candidates.filter(b=>{
      const x=idsOf(b)[b.w-1], y=idsOf(b)[b.w];
      const follow=dalin ? x===4792 && (y===4802 || y===20405) : x===1498 && (y===1536 || y===1538);
      return !follow || b.arr<a.arr+CLEAR || b.r.schedule[b.w-1].depSec<=b.t;
    });
    return first.length<candidates.length && reassign(a,first,group,null,null,move=>clearNewEdges(a,move,group));
  }
  // 六家線從新竹出發，與借用中股南下的列車在新竹北端共用一段進路。
  // 竹北出發前先檢查兩邊的時窗，有對向車才改走同端點的南下直行線。
  function protectNorth(a,group) {
    const {tr,r,w,meta,t}=a, ids=idsOf(a);
    if (w<1 || w+2>=r.stops.length || ids[w-1]!==774 || ids[w]!==812 || ids[w+1]!==7 ||
        t>=r.schedule[w-1].depSec || tr._crowdV!=null || r.stops[w].stop!==false ||
        [w-1,w,w+1,w+2].some(i=>meta.locked.has(i)||r.reversals.includes(i)||r.cuts?.[i])) return false;
    const busy=group.filter(b=>b.tr!==tr);
    if (!busy.some(b=>b.w===1 && idsOf(b)[0]===20179 && idsOf(b)[1]===14213 &&
        b.r.schedule[0].depSec-b.t<=r.schedule[w+1].arrSec-t+CLEAR && b.late+CLEAR>=a.early))return false;
    const next=ids.slice();
    next.splice(w-1,3,773,808,1);
    if (!sameEnd(geometry.unfold(774),geometry.unfold(773),meta.half,false) ||
        !sameEnd(geometry.unfold(7),geometry.unfold(1),meta.half,true)) return false;
    for (let i=Math.max(0,w-2);i<=w+1 && i+1<next.length;i++) if (!geometry.joinable(next[i],next[i+1])) return false;
    if (busy.some(b=>gap(a,b)<=CLEAR && (idsOf(b)[b.w]===808||idsOf(b)[b.w-1]===773))) return false;
    assign(a,{ids:next});
    meta.locked.add(w+1);
    return true;
  }
  // 已在前站前排成同一列，本站正線又有久停車。讓通過車沿同一列已選的同向進路跟行。
  // 前車校正到下游時，只有本車和同列後車都還有實報，才可單憑後車的進路選股。
  function followQueue(a,peers,group) {
    const {w,meta}=a, ids=idsOf(a);
    if (!lastLive || w<2 || a.r.stops[w].stop!==false ||
        !peers.some(b=>idsOf(b)[b.w-1]===ids[w-1] && idsOf(b)[b.w]===ids[w] &&
          b.dep-b.arr>=300 && b.arr<=a.arr+CLEAR && b.dep>a.dep+300)) return false;
    const offset=b=>{
      const i=b.w;
      if (b.tr._crowdV!=null || i<2 || b.meta.names[i-1]!==meta.names[w-1] || b.meta.names[i+1]!==meta.names[w+1]) return null;
      const p=sample(b.tr,b.t,{wrap:(_,s)=>s});
      if (!p || p.dwell || p.segmentIndex!==i-2) return null;
      const x=p.chainageM-p.route.offsets[i-1-b.r.routeFrom];
      return Number.isFinite(x) && x+b.meta.half<0 ? x : null;
    };
    const here=offset(a);
    if (here===null) return false;
    const prior=geometry.unfold(ids[w-2]);
    const candidates=new Map();
    for (const b of peers) {
      const i=b.w, path=idsOf(b), x=offset(b);
      if (x===null || path[i-1]===ids[w-1] || path[i]===ids[w]) continue;
      if (!sameEnd(prior,geometry.unfold(path[i-2]),Math.max(meta.half-here,b.meta.half-x),true)) continue;
      const key=path[i-1]+'/'+path[i];
      if (!candidates.has(key)) candidates.set(key,[]);
      candidates.get(key).push({x,b});
    }
    for (const row of candidates.values()) {
      const through=row.some(q=>q.x>here && q.b.r.stops[q.b.w].stop===false);
      const first=a.observed && row.every(q=>q.x<here && q.b.observed);
      if (!row.some(q=>q.x<here) || (!through && !first)) continue;
      const chain=[...row,{x:here,b:a}].sort((l,r)=>l.x-r.x);
      if (chain.some((q,i)=>i && q.x-chain[i-1].x<=q.b.meta.half+chain[i-1].b.meta.half)) continue;
      const other=peers.filter(b=>!row.some(q=>q.b===b));
      if (reassign(a,other,group,pairOf(row[0].b),null,move=>clearNewEdges(a,move,group))) return true;
    }
    return false;
  }
  // 岡山與瑞芳的預排待避會跨過對向進路。開頁前若兩列車已在同一條邊上
  // 實際重疊，先撤銷這一站的預選，再讓兩邊進站車按當下的誤點重選。
  // 離開這次時間位置時，changes 仍可還原原始計畫。時刻、停靠及其他站的選股不變。
  function resetBusySidings(trains,startAt,shiftOf,wrap,formationLengthM,origins=false) {
    if (!sampleRoute || (origins && !changes.size)) return;
    const bodies=new Map(), picks=[];
    const spans=(tr,r,meta,t)=>{
      const p=sampleRoute(tr,r,t,{wrap:(_,s)=>s});
      if (!p?.route?.edges) return [];
      const edges=[], {d}=p.route.path;
      for (let k=0;k<p.route.edges.length;k++) {
        const lo=Math.max(0,p.chainageM-meta.half-d[k]), hi=Math.min(d[k+1]-d[k],p.chainageM+meta.half-d[k]);
        if (!(hi>lo)) continue;
        const e=p.route.edges[k], rev=e.b<e.a;
        if (!bodies.has(e.edgeId)) bodies.set(e.edgeId,new Set());
        edges.push({tr,lo:rev?d[k+1]-d[k]-hi:lo,hi:rev?d[k+1]-d[k]-lo:hi,group:bodies.get(e.edgeId)});
      }
      return edges;
    };
    const occupied=edges=>edges.some(e=>{
      for (const b of e.group) if (e.tr!==b.tr && Math.min(e.hi,b.hi)>Math.max(e.lo,b.lo)) return true;
      return false;
    });
    for (const tr of trains) {
      if ((tr.sys||tr.system)!=='tra_sched'||tr.cancelled||tr._cancelled||tr.loop||!tr.stops?.length) continue;
      const r=record(tr);
      if (!r) continue;
      const t=wrap(tr.stops,startAt-shiftOf(tr),r.maxHold);
      if (t<r.schedule[0].arrSec || t>r.schedule.at(-1).depSec) continue;
      const meta=metadata(tr,r,formationLengthM), edges=spans(tr,r,meta,t);
      for (const edge of edges) edge.group.add(edge);
      if (tr._crowdV!=null) continue;
      if (origins) {
        // 始發車在重建時改股，開頁時已駛出月台，借用的出站線卻有來車。
        const base=changes.get(r)?.base.pathIds[0];
        if (base!=null && base!==r.plan.pathIds[0] && meta.locked.has(0) &&
            !r.cuts?.[0] && t>=r.schedule[0].depSec && t<=r.schedule[1].arrSec)
          picks.push({tr,r,meta,t,w:0,edges,base});
        continue;
      }
      for (const move of r.sidings||[]) {
        const w=move.stopIndex, ids=r.plan.pathIds;
        if (!w || w>=ids.length || r.stops[w]._plannedDwell || r.cuts?.[w-1] || r.cuts?.[w] ||
            t<r.schedule[w-1].depSec || t>r.schedule[w].depSec) continue;
        const base=ids[w-1]===21931 && ids[w]===21932 ? [1677,1693] :
          ids[w-1]===21922 && ids[w]===21923 ? [5116,5129] : null;
        if (base) picks.push({tr,r,meta,t,w,edges,base});
      }
    }
    for (const a of picks) {
      const arrival=a.r.schedule[a.w].arrSec;
      // 岡山進站車尚未碰到同股月台。只有開頁已停妥的對向車仍將停留到本車抵達，
      // 且兩個車身確實相交，才把預排的月台恢復為同端點原進路。
      const approaching=!origins && idsOf(a)[a.w-1]===21922 && idsOf(a)[a.w]===21923 &&
        a.t<arrival && arrival-a.t<=PLAN_AHEAD && spans(a.tr,a.r,a.meta,arrival).some(e=>{
          for (const b of e.group) {
            if (b.tr===a.tr || !(Math.min(e.hi,b.hi)>Math.max(e.lo,b.lo))) continue;
            const r=record(b.tr), t=wrap(b.tr.stops,startAt-shiftOf(b.tr),r.maxHold);
            const w=r.plan.pathIds.indexOf(20979);
            if (w>0 && r.plan.pathIds[w-1]===20978 && r.schedule[w].arrSec<=t && t+arrival-a.t<=r.schedule[w].depSec) return true;
          }
          return false;
        });
      if (!approaching && !occupied(a.edges)) continue;
      const ids=idsOf(a).slice();
      if (origins) {
        if (ids.length>1 && !geometry.joinable(a.base,ids[1])) continue;
        ids[0]=a.base;
      } else {
        // 只接回同端點、同方向的正線，含相鄰兩站的道岔及月台前後車身。
        const [i,o]=a.base, w=a.w, half=a.meta.half;
        if (w>1 && !geometry.joinable(ids[w-2],i) || !geometry.joinable(i,o) ||
            w+1<ids.length && !geometry.joinable(o,ids[w+1]) ||
            !sameEnd(geometry.unfold(ids[w-1]),geometry.unfold(i),half,false) ||
            !sameEnd(geometry.unfold(ids[w]),geometry.unfold(o),half,true)) continue;
        ids.splice(w-1,2,i,o);
      }
      // 先在副本上試算同一秒的位置。原股若有第三車便不可還原，也不可影響後車判讀。
      const trial={...a.r,activeRoute:null,plan:{...a.r.plan,pathIds:ids}};
      const next=spans(a.tr,trial,a.meta,a.t);
      if (!next.length || occupied(next) || approaching && occupied(spans(a.tr,trial,a.meta,arrival))) continue;
      for (const e of a.edges) e.group.delete(e);
      for (const e of next) e.group.add(e);
      assign(a,{ids});
      if (!origins) a.meta.locked.delete(a.w);
    }
  }
  // 已過表定終到才首次收到上游回報。原預排會把主線來車排到六家線的終到股。
  // 首次顯示前，核對已派用的竹北經北新竹到新竹另一組進路。只換未顯示過的那班。
  function hsinchuArrival(a,group,all,wrap,shiftOf,formationLengthM,simSec,observations,terminal=false) {
    const {w,t,tr,r,meta}=a, ids=idsOf(a), k=w-1, base=changes.get(r)?.base.pathIds;
    if (!sampleRoute || k<2 || tr._crowdV!=null || a.past || a.dep!==a.arr || ids[k-1]!==773 ||
        (terminal ? a.arr!==0 || ids[k]!==808 : !a.observed || a.arr<=0 || ids[k]!==20604 || base?.[k-1]!==773 || base[k]!==808) ||
        meta.names[k-1]!=='tra_sched:竹北' || meta.names[k]!=='tra_sched:北新竹' ||
        meta.names[w]!=='tra_sched:新竹' || r.stops[k].stop===false || r.stops[w].stop===false ||
        [k-1,k,w].some(i=>r.stops[i]._plannedDwell || r.reversals.includes(i) || r.cuts?.[i] ||
          r.sidings?.some(v=>v.stopIndex===i) || i!==w && meta.locked.has(i)) ||
        !geometry.joinable(ids[k-2],774) || !geometry.joinable(774,812)) return;
    const before=sampleRoute(tr,r,t,{wrap});
    if (!before?.route || (!terminal && (before.segmentIndex!==k || before.dwell)) || !group.some(b=>b.tr!==tr &&
        (terminal ? b.arr>=0 && b.arr<=CLEAR : b.arr===a.arr) &&
        b.w===b.r.schedule.length-1 && idsOf(b)[b.w-2]===14191 && idsOf(b)[b.w-1]===(terminal?808:20604) &&
        trainsTouch(before,sampleRoute(b.tr,b.r,b.t,{wrap}),meta.half,b.meta.half))) return;
    const alt=ids.slice(); alt.splice(k-1,2,774,812);
    const trial={...r,activeRoute:null,plan:{...r.plan,pathIds:alt}};
    const p=sampleRoute(tr,trial,t,{wrap});
    if (!p?.route || (terminal ? !p.dwell : p.segmentIndex!==k || !(p.chainageM-p.route.offsets[k-trial.routeFrom]>meta.half+35))) return;
    // 從車尾到終點都須空著。另一車尚未進到站場時也要查它預計使用的整段進路。
    const resources=new Set(geometry.unfold(812).edges.map(e=>e.resource));
    for (const other of all) {
      if (other===tr || other.sys!=='tra_sched' || other.loop || other.cancelled || other._cancelled) continue;
      const q=record(other);
      if (!q) continue;
      const s=q.schedule, clock=wrap(other.stops,simSec-shiftOf(other),q.maxHold);
      const obs=observations.get(String(other.train));
      const predicted=obs?.day===other._rday && Number.isFinite(obs?.delay) ?
        wrap(other.stops,simSec-obs.delay*60,q.maxHold) : clock;
      const early=Math.max(clock,predicted), late=Math.min(clock,predicted);
      if (s[0].arrSec-early>a.late+CLEAR || s.at(-1).depSec-late< -CLEAR) continue;
      const b=sampleRoute(other,q,clock,{wrap});
      if (b && trainsTouch(p,b,meta.half+35,metadata(other,q,formationLengthM).half)) return;
      for (let j=0;j<s.length-1 && s[j].arrSec-early<=a.late+CLEAR;j++) {
        if (s[j+1].depSec-late< -CLEAR) continue;
        if (terminal && q.plan.pathIds[j]===811 && s[j+1].arrSec-late<r.schedule[k].arrSec-t-CLEAR &&
            s[j+1].depSec-early>CLEAR) continue;
        if (geometry.unfold(q.plan.pathIds[j]).edges.some(e=>resources.has(e.resource))) return;
      }
    }
    return {ids:alt};
  }

  // ── 進路聯鎖通則 ──
  // 每站在列車到最後一個分歧點前選定進站到出站的進路，之後不再改：停在前站的車在發車前 DECIDE 秒、
  // 行駛中的車在車頭離候選分歧點 SPLIT_AHEAD 公尺內、始發車在出現前 DECIDE 秒。
  // 候選是同起訖的各組進出路徑（sidings.stationRoutes，原進路排第一，只用路網與派車表的資料條件）。
  // 占用與畫面同源：每組候選把進站段與出站段接成一條，用畫面同一條跑段曲線（progress）推算整列車身
  // （車頭到車尾）壓在每條邊上的起訖；段落邊界不截斷車身。兩班車的衝突＝同一條邊（不分方向）的時間區間重疊秒數。
  // 決定時把同一時段會用到這一站的列車（含對向、通過車、已固定的車）放在一起，在各自此刻還能選的候選裡
  // 找總衝突最小的組合；同分取變動最少、且由停站久的車讓開通過車。只定下到了決定時刻的那一班，
  // 其餘到自己的決定時刻再以當下時刻表位置（含即時誤點）重算。只換股道，不改任何時刻、不產生等待。
  const DECIDE = 60, REVISIT = 30, SPLIT_AHEAD = 1500, ZONE_M = 1000, GROUP_MAX = 8, COMBOS = 4096, TABLE_STEP = 2, SIDE_DEG = 10;
  // TDX 的誤點約落後實況兩分鐘：還沒被報到下一站的車，到期後 TAIL 秒內可能仍在站內。只當成本，不改任何時刻。
  // 七日真實重播：0 秒 57,627、120 秒 53,534、180 秒 54,007 車對秒；180 讓雙線對向多一成。
  // 兩班在單線交會的先後可能對調，會車就改到這一站：對這種車，到期後 MEET_TAIL 秒內都算可能還在（成本仍以 TAIL 秒為上限）。
  const TAIL = 120, MEET_TAIL = 600;
  // 尾巴風險併進主要成本：站區衝突 1 秒抵尾巴 LATE_SHARE 秒。別站差一秒的小衝突，不該換來「前車晚走就整段撞上」。
  // 主要成本一律以 1/LATE_SHARE 秒為單位（整數，同分才比得準）。兩日真實重播：不併 18,131、10:1 為 18,061、
  // 4:1 為 18,143、2:1 為 18,169 車對秒。
  const LATE_SHARE = 10;
  // 備用進路（verified-sidings.js spare）要能少等一分鐘以上才走。
  const SPARE = 60*LATE_SHARE;
  // 還沒登場的始發車：這麼多秒內會出現在月台上的，先到站的列車選股時就要看得到它等一下占哪一股。
  const ORIGIN_AHEAD = 1800;
  // 官方仍報在本站、同一站的誤點連續上調這麼多次：時鐘就算走過離站時刻，車也還在站內。
  const HELD_MIN = 2;
  let obsNow = null;
  const routeSets = new Map(), nextSets = new Map();
  function routesAt(r,meta,k) {
    const ids=r.plan.pathIds;
    const key=[ids[k-2],ids[k-1],ids[k],ids[k+1],meta.names[k-1],meta.names[k],meta.names[k+1],k===0,k===ids.length].join('|');
    if (!routeSets.has(key)) {
      const list=sidings.stationRoutes?.({ids,names:meta.names,coords:meta.coords,w:k})||[{ids}];
      routeSets.set(key,{key,list:list.map((c,i)=>({in:c.ids[k-1],out:c.ids[k],after:c.ids[k+1],spare:[c.ids[k-1],c.ids[k]].some(id=>sidings.spare?.(id)) ? SPARE : 0,through:sidings.passShare?.(meta.names[k-1],meta.names[k],meta.names[k+1],c.node)??null,elsewhere:k>0 && !!sidings.stopsElsewhere?.(meta.names[k-1],meta.names[k],c.node),
        nextElsewhere:!!c.next && !!sidings.stopsElsewhere?.(meta.names[k],meta.names[k+1],c.next),off:!!sidings.bareStop?.(c.node),bare:i>0 && !!sidings.bareStop?.(c.node),
        bareNext:i>0 && c.next!==list[0].next && !!sidings.bareStop?.(c.next)}))});
    }
    return routeSets.get(key);
  }
  const sameEdge=(u,v,i,j)=>u.edges[i].edgeId===v.edges[j].edgeId && u.nodeIds[i]===v.nodeIds[j] && u.nodeIds[i+1]===v.nodeIds[j+1];
  // 現行進站路徑與候選的第一條不同邊，離前站停車節點幾公尺（同一條路徑回傳 Infinity）。
  const splits = new Map();
  function splitAt(curIn,altIn) {
    if (curIn===altIn) return Infinity;
    const key=curIn+'>'+altIn;
    if (!splits.has(key)) {
      const u=geometry.unfold(curIn), v=geometry.unfold(altIn);
      let j=0;
      while (j<u.edges.length && j<v.edges.length && sameEdge(u,v,j,j)) j++;
      splits.set(key,u.path.d[j]);
    }
    return splits.get(key);
  }
  // 現行出站路徑離停車節點幾公尺才跟候選走上同一段（一直沒有就回傳 0）。
  const joins = new Map();
  function joinAt(curOut,altOut) {
    if (curOut===altOut) return 0;
    const key=curOut+'>'+altOut;
    if (!joins.has(key)) {
      const u=geometry.unfold(curOut), alt=new Set(geometry.unfold(altOut).edges.map(e=>e.edgeId));
      joins.set(key,u.path.d[Math.max(0,u.edges.findIndex(e=>alt.has(e.edgeId)))]);
    }
    return joins.get(key);
  }
  const swapped=(ids,j,c)=>{ const next=ids.slice(); if (j>0) next[j-1]=c.in; if (j<ids.length) next[j]=c.out; if (j+1<ids.length) next[j+1]=c.after; return next; };
  // 中途停靠站（cuts，例：平鎮）所在的路段換了路徑：車身停在那一站時壓到的邊必須是同一段，停車里程照新路徑重新量；做不到就不准換。
  const recuts=new Map();
  function recut(r,half,ids) {
    if (!r.cuts) return [];
    const cuts=r.cuts.slice();
    for (let i=0;i<cuts.length;i++) if (cuts[i] && ids[i]!==r.plan.pathIds[i]) {
      cuts[i]=cuts[i].map(c=>{
        const key=[r.plan.pathIds[i],ids[i],c.at,half].join('|');
        if (!recuts.has(key)) {
          const u=geometry.unfold(r.plan.pathIds[i]), v=geometry.unfold(ids[i]), d=u.path.d;
          const a=u.edges.findIndex((e,k)=>d[k+1]>c.at-half), b=v.edges.findIndex((e,k)=>sameEdge(u,v,a,k));
          let n=0;
          while (b>=0 && a+n<u.edges.length && d[a+n]<c.at+half && b+n<v.edges.length && sameEdge(u,v,a+n,b+n)) n++;
          recuts.set(key,b>=0 && (a+n===u.edges.length || d[a+n]>=c.at+half) ? v.path.d[b]+c.at-d[a] : null);
        }
        const at=recuts.get(key);
        return at==null ? null : {...c,at};
      });
      if (cuts[i].includes(null)) return null;
    }
    return cuts;
  }
  // 第 i 段的（本車時鐘, 進度）對照表，進度單調不減。沒有跑段曲線時以時刻表等速。
  const tables = new WeakMap();
  function table(tr,r,i) {
    let m=tables.get(r);
    if (!m) tables.set(r,m=new Map());
    if (m.has(i)) return m.get(i);
    const s=r.schedule, a=s[i].depSec, b=s[i+1].arrSec, t=[], f=[];
    let top=0;
    for (let x=a;;x=Math.min(b,x+TABLE_STEP)) {
      const v=progress ? progress(tr,r,i,x) : b>a ? (x-a)/(b-a) : 1;
      top=Math.max(top,Math.min(1,Math.max(0,v||0)));
      t.push(x); f.push(x>=b ? 1 : top);
      if (x>=b) break;
    }
    const out={t,f};
    m.set(i,out);
    return out;
  }
  // 進度第一次達到 v 的時刻。
  function reach({t,f},v) {
    if (v<=f[0]) return t[0];
    let lo=0, hi=f.length-1;
    if (v>f[hi]) return t[hi];
    while (hi-lo>1) { const m=(lo+hi)>>1; if (f[m]>=v) hi=m; else lo=m; }
    const g=f[hi]-f[lo];
    return t[lo]+(g>0 ? (v-f[lo])/g : 0)*(t[hi]-t[lo]);
  }
  // 停在第 j 站、走候選 c 進出的列車，車身壓在站區每條邊上的起訖（本車時鐘）。
  // 站區＝進站段、出站段離停車點 zone（預設 ZONE_M）＋半列以內。實測看整段進出路徑在真實與延後情境較差，選股與診斷都只看站區。
  const crossings = new WeakMap();
  // pre：始發站從預覽登場起就占著月台（originLead，本車時鐘提前的秒數）。
  function crossing(tr,r,half,j,c,zone=ZONE_M,pre=0) {
    const stops=crossings.get(r)||crossings.set(r,new Map()).get(r), m=stops.get(j)||stops.set(j,new Map()).get(j);
    pre=j===0 ? Math.round(pre) : 0;
    const key=c.in+'|'+c.out+'|'+Math.round(half)+'|'+zone+'|'+pre;
    if (m.has(key)) return m.get(key);
    // 先只算起訖；逐邊的占用表等到真的要比時才建（多數候選用不到），也不讓還沒建表的候選抓著整段路徑不放。
    const {U,V,L1,at,start,end}=passage(tr,r,j,c,pre), du=U?.path.d, dv=V?.path.d;
    const lo=U ? at(du[U.edges.findIndex((_,k)=>du[k+1]>L1-zone-half)]-half,true) : start;
    const hi=V ? at(L1+dv[V.edges.findLastIndex((_,k)=>dv[k]<zone+half)+1]+half,false) : end;
    let built=null;
    const build=()=>built??=occupancy(tr,r,half,j,c,zone,pre);
    const out={lo,hi,get map() { return build().map; },get ids() { return build().ids; }};
    m.set(key,out);
    return out;
  }
  // 第 j 站走候選 c 進出的路徑，與車身中心第一次到達（strict 時為越過）里程 x 的時刻；x 從進站段起點量起，超出兩端時取前後站的停站時刻。
  function passage(tr,r,j,c,pre) {
    const s=r.schedule, last=s.length-1;
    const U=j>0 && c.in!=null ? geometry.unfold(c.in) : null, V=j<last && c.out!=null ? geometry.unfold(c.out) : null;
    const L1=U ? U.path.length : 0, L2=V ? V.path.length : 0, tin=U && table(tr,r,j-1), tout=V && table(tr,r,j);
    const start=j>0 ? s[j-1].arrSec : s[0].arrSec-pre, end=j<last ? s[j+1].depSec : s[j].depSec;
    const at=(x,strict)=>{
      if (x<0) return start;
      if (Math.abs(x-L1)<1e-6) return strict ? (V ? s[j].depSec : end) : s[j].arrSec;
      if (x<L1) return x===0 ? (strict ? s[j-1].depSec : start) : reach(tin,x/L1);
      if (x<L1+L2) return reach(tout,(x-L1)/L2);
      return end;
    };
    return {U,V,L1,at,start,end};
  }
  function occupancy(tr,r,half,j,c,zone,pre) {
    const {U,V,L1,at}=passage(tr,r,j,c,pre), map=new Map(), ids=new Set();
    const add=(e,a,b)=>{
      const from=at(a-half,true), to=at(b+half,false);
      if (!(to>from)) return;
      const w=map.get(e.resource);
      if (w) { w[0]=Math.min(w[0],from); w[1]=Math.max(w[1],to); } else map.set(e.resource,[from,to]);
      ids.add(e.edgeId);
    };
    if (U) { const d=U.path.d; U.edges.forEach((e,k)=>{ if (d[k+1]>L1-zone-half) add(e,d[k],d[k+1]); }); }
    if (V) { const d=V.path.d; V.edges.forEach((e,k)=>{ if (d[k]<zone+half) add(e,L1+d[k],L1+d[k+1]); }); }
    // 始發站車尾、終點站車頭伸出路徑端點的部分，沿畫面同一條延伸線（sampleRoute 的 250 m 前後延伸）。
    if (!U && V) {
      const R=geometry.route([c.out],tr.sys||tr.system||'tra_sched',tr.color||'#547466',{prefixM:250}), d=R.path.d, P=R.prefixLength;
      R.edges.forEach((e,k)=>{ if (d[k]<P) add(e,d[k]-P,d[k+1]-P); });
    }
    if (U && !V) {
      const R=geometry.route([c.in],tr.sys||tr.system||'tra_sched',tr.color||'#547466',{suffixM:250}), d=R.path.d;
      R.edges.forEach((e,k)=>{ if (d[k+1]>L1) add(e,d[k],d[k+1]); });
    }
    return {map,ids};
  }
  // 離站超過 PAST 秒的站不會再拿來比，丟掉它的占用表與跑段表，整天開著的頁面記憶體才不會一直長。
  const PAST=600;
  function forget(r,t) {
    const s=r.schedule, stops=crossings.get(r), legs=tables.get(r);
    if (stops) for (const j of stops.keys()) if (s[j].depSec<t-PAST) stops.delete(j);
    if (legs) for (const i of legs.keys()) if (s[i+1].depSec<t-PAST) legs.delete(i);
  }
  // 這組進出路徑沿對向正線逆向走的邊。
  const againsts=new Map();
  function against(c) {
    const key=c.in+'|'+c.out;
    if (!againsts.has(key)) againsts.set(key,new Set([c.in,c.out].flatMap(id=>id==null ? [] : (sidings.contraflow?.(id)||[]).map(e=>e.resource))));
    return againsts.get(key);
  }
  // 兩班車（各自時鐘加上換算成絕對秒的位移）在同一條邊上同時有車身的秒數（多條邊同時重疊只算一次）。
  // 進路在停車點一側 ZONE_M 以內的累積轉角（度）；tail＝取路徑尾端（進站段），否則取開頭（出站段）。
  const turnCache=new Map();
  function turnNear(id,tail) {
    if (id==null) return 0;
    const key=id+(tail ? 't' : 'h');
    if (turnCache.has(key)) return turnCache.get(key);
    const u=geometry.unfold(id), d=u.path.d, L=d.at(-1), c=u.coordinates||[];
    let sum=0, prev=null, last=null;
    for (let i=0;i<c.length;i++) {
      if (tail ? d[i]<L-ZONE_M : d[i]>ZONE_M) continue;
      if (last) {
        const dx=(c[i][0]-last[0])*Math.cos(c[i][1]*Math.PI/180), dy=c[i][1]-last[1];
        if (Math.hypot(dx,dy)<1e-7) continue;
        const h=Math.atan2(dy,dx);
        if (prev!=null) { const x=h-prev; sum+=Math.abs(Math.atan2(Math.sin(x),Math.cos(x))); }
        prev=h;
      }
      last=c[i];
    }
    const deg=sum*180/Math.PI;
    turnCache.set(key,deg);
    return deg;
  }
  // 兩班照這樣走，後到的要等先到的讓開幾秒（每一段共用軌道各算一次等待時段，取聯集）。只算兩班重疊幾秒會漏算：
  // 通過車占用月台才十幾秒，跟在停站車後面卻要等到它開走。
  // tx、ty：這班車可能晚開時的尾巴 {arr,held}，到站之後的邊占用延長 TAIL 秒；null 照原占用。
  const lateEnd=(t,late,tail)=>late && t>late.arr ? Math.max(t,late.held)+tail : t;
  const lateHi=(x,late,tail)=>late ? Math.max(x.hi,late.held)+tail : x.hi;
  // 兩班此刻就壓在同一條邊上（t、u＝各自的時鐘）。已經停在那裡的車讓不開，選過去等於有一班要整個退回站外，當成 HERE 秒的衝突。
  const HERE=3600;
  function hereNow(x,t,y,u) {
    if (t<x.lo || t>=x.hi || u<y.lo || u>=y.hi) return false;
    for (const [res,w] of x.map) { const v=t>=w[0] && t<w[1] && y.map.get(res); if (v && u>=v[0] && u<v[1]) return true; }
    return false;
  }
  function overlapSec(x,dx,y,dy,tx=null,ty=null,tail=TAIL) {
    if (lateHi(x,tx,tail)+dx<=y.lo+dy || lateHi(y,ty,tail)+dy<=x.lo+dx) return 0;
    const iv=[];
    const [p,dp,tp,q,dq,tq]=x.map.size<=y.map.size ? [x,dx,tx,y,dy,ty] : [y,dy,ty,x,dx,tx];
    for (const [res,w] of p.map) {
      const v=q.map.get(res);
      if (!v) continue;
      const a=w[0]+dp, b=v[0]+dq, x=lateEnd(w[1],tp,tail)+dp, y=lateEnd(v[1],tq,tail)+dq, lo=Math.max(a,b);
      if (Math.min(x,y)>lo) iv.push([lo,a<b ? x : a>b ? y : Math.min(x,y)]);
    }
    if (!iv.length) return 0;
    iv.sort((u,v)=>u[0]-v[0]);
    let sum=0, lo=iv[0][0], hi=iv[0][1];
    for (const [u,v] of iv) { if (u>hi) { sum+=hi-lo; lo=u; hi=v; } else hi=Math.max(hi,v); }
    return Math.round(sum+hi-lo);
  }
  // 一班車在第 j 站此刻還能選的候選（第一個是現行進路）。已決定、已到站、已越過分歧點、
  // 折返或切點段只剩現行進路；行駛中只可換車頭前方 35 m 以外才分歧、長度相近的路徑。
  // mode='all' 是診斷用：不看決定與位置，只看路網條件。mode='fresh'（剛開頁或跳時後第一輪）：開頁重建時已停在站內的車也可改（畫面還沒畫出）；行駛中的車照常受分歧點與長度限制。
  // mode='leap'（實報讓這班剛跳進、跳過第 j 站）：位置這一輪本來就會整個換掉，不看決定與分歧點。
  const boardsAt=(r,j)=>r.stops[j]?.stop!==false;
  function choices(a,j,mode) {
    const {tr,r,meta,t}=a, ids=r.plan.pathIds, s=r.schedule;
    const cur={in:ids[j-1],out:ids[j],after:ids[j+1]};
    const set=routesAt(r,meta,j);
    // 要上下客的車不換到沒有月台的股（連帶換掉的下一站也一樣）；派車本來就排在那裡的維持原股。
    const usable=set.list.filter(c=>!(c.bare && boardsAt(r,j)) && !(c.bareNext && boardsAt(r,j+1)));
    if (usable.length<2 || tr._crowdV!=null || [j-1,j,j+1].some(i=>r.reversals.includes(i))) return [cur];
    const list=r.cuts?.some(Boolean) ? usable.filter(c=>recut(r,meta.half,swapped(ids,j,c))) : usable;
    // 下一站也在這一輪補選名單上（已經先選好）：這一站怎麼換都不動到下一站停哪一股。
    if (mode==='leap' && a.leap?.includes(j+1)) return list.filter(c=>c.after===cur.after);
    if (mode==='all' || mode==='leap') return list;
    if (mode!=='seed' && mode!=='fresh' && decided.get(r)?.has(j)) return [cur];
    if (j===0) return t<s[0].arrSec || (mode==='fresh' && rebuilding) ? list : [cur];
    if (t>=s[j].arrSec) return mode==='fresh' && rebuilding ? list : [cur];
    const running=t>s[j-1].depSec;
    let head=-Infinity, at=0;
    if (t>=s[j-1].arrSec) {
      const p=a.pos??=sampleRoute?.(tr,r,t,{wrap:(_,x)=>x})||null;
      const on=p?.route && p.segmentIndex===j-1 && j-1>=r.routeFrom && j-1<r.routeTo;
      if (running && !on) return [cur];
      at=on ? Math.max(0,p.chainageM-p.route.offsets[j-1-r.routeFrom]) : 0;
      head=at+meta.half;
    }
    const old=geometry.unfold(ids[j-1]).path.length;
    return list.filter(c=>c.in===ids[j-1] || (head+35<=splitAt(ids[j-1],c.in) &&
      (!running || Math.abs(geometry.unfold(c.in).path.length-old)<=Math.min(50,.05*(old-at)))));
  }
  // 兩條相反方向的站間路徑是否走在同一條單線上（共用的軌道超過較短那條的一半）。
  const opposedCache=new Map();
  function opposed(out,back) {
    if (out==null || back==null) return false;
    const key=out+'|'+back;
    if (!opposedCache.has(key)) {
      const A=geometry.unfold(out), B=geometry.unfold(back), own=new Set(A.edges.map(e=>e.resource)), d=B.path.d;
      let sum=0;
      B.edges.forEach((e,k)=>{ if (own.has(e.resource)) sum+=d[k+1]-d[k]; });
      opposedCache.set(key,sum>.5*Math.min(A.path.length,B.path.length));
    }
    return opposedCache.get(key);
  }
  // 站間是不是只有一條線：派車表兩個方向走過的每一對路徑都共用一半以上的軌道。七堵—八堵這種多線區間，
  // 兩班車剛好派到同一股時不算，畫面的單線交會推定也不會讓停站車等。
  const singles=new Map();
  function singleTrack(here,next) {
    const key=here+'>'+next;
    if (!singles.has(key)) {
      const go=sidings.pairPaths?.(here,next)||[], back=sidings.pairPaths?.(next,here)||[];
      singles.set(key,go.length>0 && back.length>0 && go.every(a=>back.every(b=>opposed(a,b))));
    }
    return singles.get(key);
  }
  // 照畫面排位（index.html traLFSolve）的先後規則，估這班車在第 j 站要多等幾秒才開得出去。只用來估股道占用，不改任何到離站時刻。
  //   單線對向：班表排它先過這一段的，除非它比本班多晚超過 LATE_MEET，否則等它進站；它已經開進來了也等。
  //   同向：班表上該排在本班前面、快要到了的（多晚 LATE_SAME 以內看 YIELD_FAR 秒，否則只看 YIELD_NEAR 秒），讓它先過。
  const MEET_WAIT=900, MEET_CLEAR=20, LATE_MEET=720, LATE_SAME=360, YIELD_FAR=300, YIELD_NEAR=120;
  // 這一輪每一站有哪些車、是各自的第幾站，照 pool 的順序；名冊只建一次，不必每次求解都把全部列車的站名再找一遍。
  const atStation=(pool,name)=>{
    if (!pool.byName) {
      pool.byName=new Map();
      for (const a of pool) a.meta.names.forEach((n,j)=>{
        const list=pool.byName.get(n);
        if (list) list.push([a,j]); else pool.byName.set(n,[[a,j]]);
      });
    }
    return pool.byName.get(name)||[];
  };
  function meetWait(a,j,pool,simSec) {
    const {r,meta}=a, s=r.schedule, out=r.plan.pathIds[j], here=meta.names[j], next=meta.names[j+1];
    if (next===undefined || out==null || a.t>s[j].depSec+.5) return 0; // 已經開出這一站的不會再等
    const shift=simSec-a.t, due=s[j].depSec+shift, plan=due-a.v;
    let wait=0;
    if (singleTrack(here,next)) for (const [b,k] of atStation(pool,next)) {
      if (b===a || b.meta.names[k+1]!==here) continue;
      const q=b.r.schedule, d=simSec-b.t, w=q[k+1].arrSec+d-due;
      if (w<=wait || w>MEET_WAIT) continue;
      const entered=q[k].depSec+d<=due, itsTurn=q[k+1].arrSec+d-b.v<=plan+30;
      const myTurn=plan+(s[j+1].arrSec-s[j].depSec)<=q[k].depSec+d-b.v+30;
      if (itsTurn ? !entered && b.v-a.v>LATE_MEET : !entered || myTurn && a.v-b.v<=LATE_MEET) continue;
      if (opposed(out,b.r.plan.pathIds[k])) wait=w;
    }
    if (boardsAt(r,j) || s[j].depSec-s[j].arrSec>=20) for (const [b,k] of atStation(pool,here)) {
      if (b===a || b.meta.names[k+1]!==next) continue;
      const q=b.r.schedule, d=simSec-b.t, y=q[k].depSec+d-due;
      if (y>wait && q[k].depSec+d-b.v<plan && y<=(b.v-a.v<=LATE_SAME ? YIELD_FAR : YIELD_NEAR)) wait=y;
    }
    return wait && wait+MEET_CLEAR;
  }
  // 兩班方向相反、而且這一站至少有一側是單線：誰先誰後一變，會車就可能改在這一站。
  const mayMeet=(m,n)=>{
    const p=m.a.meta.names, q=n.a.meta.names, h=p[m.j], a=p[m.j-1], b=p[m.j+1], c=q[n.j-1], e=q[n.j+1];
    return (b!==undefined && b===c && singleTrack(h,b)) || (a!==undefined && a===e && singleTrack(h,a));
  };
  // 候選進路停在哪個節點；兩班是不是迎面而來（一班的下一站是另一班的上一站）。
  const stopOf=c=>c.node??=c.in!=null ? geometry.unfold(c.in).nodeIds.at(-1) : geometry.unfold(c.out).nodeIds[0];
  const facing=(m,n)=>{
    const p=m.a.meta.names, q=n.a.meta.names, a=p[m.j-1], b=p[m.j+1];
    return (b!==undefined && b===q[n.j-1]) || (a!==undefined && a===q[n.j+1]);
  };
  // 占用表改成晚 w 秒才開：離站後才用到的邊整段後移，月台上的邊延長。
  function departLater(x,dep,w) {
    if (!w) return x;
    let map=null;
    return {lo:x.lo,hi:x.hi+w,get map() {
      if (!map) { map=new Map(); for (const [k,[f,t]] of x.map) map.set(k,[f>=dep ? f+w : f,t>=dep ? t+w : t]); }
      return map;
    }};
  }
  // 從第 i 站開出去時第 k 站要不要先選好：下一站一定要；再過去的站，一路都是單線、中間的站都只是通過時也要——進了單線就讓不開了。
  const through=(a,i,k)=>{
    if (k===i+1) return true;
    for (let q=i+1;q<=k;q++) if (!singleTrack(a.meta.names[q-1],a.meta.names[q]) || q<k && (a.r.stops[q]?.stop!==false || a.r.schedule[q].depSec-a.r.schedule[q].arrSec>=20)) return false;
    return true;
  };
  // 以 seed（第 j0 站）為起點，把同一時段用到這一站的列車收成一組，找總衝突最小的組合。
  function solve(seed,j0,pool,simSec,mode) {
    const name=seed.meta.names[j0];
    const member=(a,j,m)=>{
      const pre=j===0 ? originLead(a.tr,a.r,a.t,simSec) : 0;
      const wait=m==='all' ? 0 : meetWait(a,j,pool,simSec), dep=a.r.schedule[j].depSec;
      const occ=(c,zone)=>departLater(crossing(a.tr,a.r,a.meta.half,j,c,zone,pre),dep,wait);
      const opts=choices(a,j,m), d=simSec-a.t, cross=opts.map(c=>occ(c,ZONE_M));
      let lo=Infinity, hi=-Infinity;
      for (const x of cross) { lo=Math.min(lo,x.lo+d); hi=Math.max(hi,x.hi+d); }
      // 官方站序照班表數，派車表可能少了中途的站（平鎮），比對前先換算。
      const s=a.r.schedule[j], o=obsNow?.get(String(a.tr.train)), index=a.r.stopIndexes?.[j] ?? j;
      const known=o?.day===a.tr._rday && Number.isInteger(o?.stopIndex);
      const tail=TAIL>0 && !(known && o.stopIndex>index);
      const held=tail && known && o.stopIndex===index && o.increments>=HELD_MIN && a.t>s.arrSec ? a.t : -Infinity;
      return {a,j,opts,cross,occ,pre,d,lo,hi:Math.max(hi,held+d+TAIL),arr:s.arrSec+d,dwell:s.depSec-s.arrSec,pass:a.r.stops[j]?.stop===false,present:a.t>=s.arrSec,late:tail ? {arr:s.arrSec,held} : null};
    };
    const M=[member(seed,j0,mode==='all' || mode==='fresh' || mode==='leap' ? mode : 'seed')], rest=[];
    for (const [a,j] of atStation(pool,name)) {
      if (a===seed && j===j0) continue;
      const s=a.r.schedule[j], d=simSec-a.t;
      if (s.depSec+d<simSec-PAST || s.arrSec+d>simSec+3600) continue;
      rest.push(member(a,j,mode==='leap' ? (a.loose?.has(j) ? mode : undefined) : mode));
    }
    // 依序加入時窗與組內任一班重疊的列車，先收到站時刻離 seed 近的。可選股的成員最多 GROUP_MAX 班；
    // 只剩一條進路的（已決定、已停在站內、已越過分歧點）不增加組合數，時窗重疊就一律收進來當限制，
    // 否則停站很久的車會因為到站時刻離得遠被擠出組外，別班選到它占著的那一股。
    rest.sort((x,y)=>Math.abs(x.arr-M[0].arr)-Math.abs(y.arr-M[0].arr));
    // 只剩一條進路的車另以整段進出路徑的時窗對 seed 比（站區 1 km 外的多正線跟車，給次要目標用）。
    let free=M[0].opts.length>1 ? 1 : 0;
    const whole=(m,o)=>(m.full??=[])[o]??=m.occ(m.opts[o],Infinity);
    const span=(m,o)=>{ const c=whole(m,o); return [c.lo+m.d,c.hi+m.d]; };
    const seedSpan=mode==='all' ? null : M[0].opts.map((_,o)=>span(M[0],o));
    for (let grew=true;grew;) {
      grew=false;
      for (let i=0;i<rest.length;i++) {
        const x=rest[i], fixed=x.opts.length<2;
        if (!fixed && free>=GROUP_MAX) continue;
        if (!M.some(m=>{ const g=mayMeet(m,x) ? MEET_TAIL : 0; return x.lo<m.hi+g && m.lo<x.hi+g; }) &&
            !(fixed && seedSpan && (([lo,hi])=>seedSpan.some(w=>lo<w[1] && w[0]<hi))(span(x,0)))) continue;
        M.push(x); rest.splice(i--,1); grew=true;
        if (!fixed) free++;
      }
    }
    // 組合太多時，離 seed 最遠的成員只保留現行進路。
    for (let n=M.reduce((p,m)=>p*m.opts.length,1),i=M.length-1;n>COMBOS && i>0;i--) {
      n/=M[i].opts.length; M[i].opts=M[i].opts.slice(0,1); M[i].cross=M[i].cross.slice(0,1);
    }
    // 每個候選一個連續編號，兩兩的衝突秒數算過就記住。
    let slots=0;
    for (const m of M) { m.at=slots; slots+=m.opts.length; }
    const once=f=>{
      const seen=new Int32Array(slots*slots); // 存秒數＋1；0＝還沒算
      return (i,o,k,q)=>{
        const n=(M[i].at+o)*slots+M[k].at+q;
        return (seen[n]||=1+(M[i].a.tr===M[k].a.tr ? 0 : f(M[i],o,M[k],q)))-1;
      };
    };
    const cost=once((m,o,n,q)=>overlapSec(m.cross[o],m.d,n.cross[q],n.d)+(mode!=='all' && hereNow(m.cross[o],m.a.t,n.cross[q],n.a.t) ? HERE : 0));
    // 次要目標（站區衝突同分時才比）：整段進出路徑的衝突秒。站區 1 km 外的多正線區間，出站段換到前車那條正線時，
    // 站區看不到；用整段占用分出同分組合裡不跟車的那一組。主要目標仍只看站區（整段當主要目標時延後情境的站內同向較差）。
    const cost2=once((m,o,n,q)=>m.opts.length<2 && n.opts.length<2 ? 0 : overlapSec(whole(m,o),m.d,whole(n,q),n.d));
    const second=mode!=='all';
    // 尾巴：到站之後的邊，占用延長 TAIL 秒（可能晚開）。
    const late3=once((m,o,n,q)=>{
      const v=overlapSec(m.cross[o],m.d,n.cross[q],n.d,m.late,n.late);
      return v || !mayMeet(m,n) ? v : Math.min(TAIL,overlapSec(m.cross[o],m.d,n.cross[q],n.d,m.late,n.late,MEET_TAIL));
    });
    const cost3=(i,o,k,q)=>M[i].late || M[k].late ? late3(i,o,k,q) : cost(i,o,k,q);
    // 迎面而來的兩班前後腳停同一個位置：前一班只要晚開，後一班就整列進不來。這種尾巴照站區衝突算，不打折。
    const swap=(i,o,k,q)=>facing(M[i],M[k]) && stopOf(M[i].opts[o])===stopOf(M[k].opts[q]) ? (LATE_SHARE-1)*cost3(i,o,k,q) : 0;
    // 讓開的代價（只在總衝突同分時比）：通過車繞側線記 3，不論它現在派在哪一股——正線沒被占時通過車走直通。側線＝派車表裡
    // 同方向的通過車不到一成走的股道；這個方向沒有通過車時，改看站區累積轉角比最直的候選多 SIDE_DEG 度以上（正線本身在彎道上時
    // 轉角分不出來，例：瑞芳）。停站車換股記 1＋1/(1＋停站分鐘)（停越久越該讓）；
    // 開頁第一輪已停在站內的車換股另加 10（先讓還沒出現在畫面上的車換）。
    const bend=c=>turnNear(c.in,true)+turnNear(c.out,false);
    for (const m of M) {
      const B=m.opts.map(bend), min=Math.min(...B);
      m.side=m.opts.map((c,o)=>c.through==null ? B[o]>min+SIDE_DEG : c.through<.1);
    }
    // 三種不正常的走法，排在站間跟車之前比，只有真的避開站區衝突才會選到：停在沒有月台的股上下客記 2；
    // 沿對向正線逆行（比逆行最少的候選多 30 公尺以上）記 1；通過車繞側線記 1。
    for (const m of M) {
      const run=m.opts.map(c=>sidings.contraM?.(c.in,c.out)||0), low=Math.min(...run);
      m.odd=m.opts.map((c,o)=>1e6*((c.off && boardsAt(m.a.r,m.j) ? 2 : 0)+(run[o]>low+30 ? 1 : 0)+(m.pass && m.side[o] ? 1 : 0)));
    }
    // 同分時不順便改掉下一站的停車股（.5）。
    const pen=(m,o)=>(m.pass ? (m.side[o] ? 3 : 0) : o ? 1+1/(1+m.dwell/60) : 0)+(o && m.present ? 10 : 0)+(m.opts[o].after!==m.opts[0].after ? .5 : 0);
    // 候選會改掉下一站可選的停車股（出站段不同，下一站只能從新的出發節點再選）時，下一站不在這一組裡：
    // 對每個候選，取它在下一站還能選的各組進出路徑裡，與其他用到下一站的列車（現行進路）衝突最小者，加到該候選上。
    // 下一站已經選定時，進下一站的那一段就是這裡選的出站段，不能指望下一站再改一次：輪到它重看時，車可能已經開走。
    const S=M[0], ids0=S.a.r.plan.pathIds, j1=S.j+1, nextName=S.a.meta.names[j1];
    const ahead=new Array(S.opts.length).fill(0), ahead3=ahead.slice(), settled=!!decided.get(S.a.r)?.has(j1);
    let lookNext=null;
    if (mode!=='all' && nextName && j1<ids0.length && S.opts.some(c=>c.out!==S.opts[0].out)) {
      const others=[];
      for (const [b,j] of atStation(pool,nextName)) {
        if (b===S.a) continue;
        const sb=b.r.schedule[j], d=simSec-b.t, ib=b.r.plan.pathIds;
        if (sb.depSec+d<simSec-PAST || sb.arrSec+d>simSec+3600) continue;
        const x=crossing(b.tr,b.r,b.meta.half,j,{in:ib[j-1],out:ib[j]},ZONE_M,j===0 ? originLead(b.tr,b.r,b.t,simSec) : 0);
        others.push([departLater(x,sb.depSec,meetWait(b,j,pool,simSec)),d,mayMeet({a:S.a,j:j1},{a:b,j}) && {arr:sb.arrSec,held:-Infinity}]);
      }
      const s1=S.a.r.schedule[j1], mine={arr:s1.arrSec,held:-Infinity}, wait1=others.length ? meetWait(S.a,j1,pool,simSec) : 0;
      // 這班到下一站照某組進出路徑走，跟別班的衝突秒與（會在那裡會車的）尾巴秒。
      const clash=n=>{
        const x=departLater(crossing(S.a.tr,S.a.r,S.a.meta.half,j1,n),s1.depSec,wait1);
        let sum=0, sum3=0;
        for (const [y,d,late] of others) { sum+=overlapSec(x,S.d,y,d); if (late) sum3+=Math.min(TAIL,overlapSec(x,S.d,y,d,mine,late,MEET_TAIL)); }
        return [sum,sum3];
      };
      if (others.length) lookNext=(c,o)=>{
        const next=ids0.slice();
        if (S.j>0) next[S.j-1]=c.in;
        next[S.j]=c.out;
        if (c.after!==undefined && S.j+1<next.length) next[S.j+1]=c.after;
        const boards=boardsAt(S.a.r,j1), key=next.slice(Math.max(0,j1-2),j1+2).join(',')+'|'+S.a.meta.names.slice(j1-1,j1+2).join(',')+'|'+boards+'|'+settled;
        if (!nextSets.has(key)) nextSets.set(key,(sidings.stationRoutes?.({ids:next,names:S.a.meta.names,coords:S.a.meta.coords,w:j1})||[{ids:next}])
          .filter((x,i)=>!i || (!settled || x.ids[j1-1]===c.out) && (!boards || !sidings.bareStop?.(x.node))).map(x=>({in:x.ids[j1-1],out:x.ids[j1]})));
        let low=Infinity, low3=Infinity;
        for (const n of nextSets.get(key)) {
          const [sum,sum3]=clash(n);
          if (sum<low || sum===low && sum3<low3) { low=sum; low3=sum3; }
          if (!low && !low3) break;
        }
        ahead[o]=low; ahead3[o]=low3;
        // 下一站還能再選，但這個候選先帶它去的那一股就會撞到人：同分時排後面。
        const [sum,sum3]=clash({in:next[j1-1],out:next[j1]});
        S.odd[o]+=sum+sum3;
      };
    }
    // 站區以外沿對向正線走的那一段（汐科 1B 往南港、臺北進萬華待避股）：走不走由這次選股決定，對向車在那裡的占用
    // 要算進主要成本，不能等同分才比。逐一比用到這一站的其他列車（現行進路、整段占用）。
    // 兩邊都可能晚到：各把占用延長 TAIL 秒再比一次，放進尾巴成本，否則「前車可能晚開」會壓過「對向車可能晚到」。
    const contra=new Array(S.opts.length).fill(0), contra3=contra.slice();
    const lookContra=(c,o)=>{
      const wrong=against(c);
      if (!wrong.size) return;
      const own=new Map(), late=new Map();
      for (const [k,w] of crossing(S.a.tr,S.a.r,S.a.meta.half,S.j,c,Infinity,S.pre).map)
        if (wrong.has(k) && !S.cross[o].map.has(k)) { own.set(k,w); late.set(k,[w[0],w[1]+TAIL]); }
      if (!own.size) return;
      const all=map=>({map,lo:-Infinity,hi:Infinity});
      for (const [b,j] of atStation(pool,name)) {
        if (b===S.a) continue;
        const ib=b.r.plan.pathIds, d=simSec-b.t, sb=b.r.schedule[j];
        if (sb.depSec+d<simSec-PAST || sb.arrSec+d>simSec+3600) continue;
        const other=crossing(b.tr,b.r,b.meta.half,j,{in:ib[j-1],out:ib[j]},Infinity,j===0 ? originLead(b.tr,b.r,b.t,simSec) : 0).map, met=new Map();
        for (const [k,w] of own) { const v=other.get(k); if (v) met.set(k,[v[0],v[1]+TAIL]); }
        if (!met.size) continue;
        contra[o]+=overlapSec(all(own),S.d,all(other),d);
        contra3[o]+=overlapSec(all(late),S.d,all(met),d);
      }
    };
    const look=o=>{ lookNext?.(S.opts[o],o); if (mode!=='all') lookContra(S.opts[o],o); };
    const pick=new Array(M.length);
    let best=null;
    const tail=mode==='all' ? 0 : 1;
    look(0);
    let now=LATE_SHARE*(ahead[0]+contra[0])+tail*(contra3[0]+ahead3[0]);
    // 派車表沒派到這個方向平常不走的股，這一站（或連帶換掉的下一站）換過去跟備用進路同一個門檻。
    const sent=(a,j)=>{
      const ids=(changes.get(a.r)?.base || a.r.plan).pathIds, names=a.meta.names;
      return !!sidings.stopsElsewhere?.(names[j-1],names[j],geometry.unfold(ids[j-1]).nodeIds.at(-1));
    };
    const spare=(m,o)=>{
      const c=m.opts[o];
      return c.spare||(c.elsewhere && !sent(m.a,m.j) || c.nextElsewhere && !sent(m.a,m.j+1) ? SPARE : 0);
    };
    for (const m of M) now+=spare(m,0);
    for (let i=0;i<M.length;i++) for (let k=0;k<i;k++) now+=LATE_SHARE*cost(k,0,i,0)+tail*(cost3(k,0,i,0)+swap(k,0,i,0));
    // 重看時至少要省 LATE_SHARE 才換股（interlock）：現行的還不到這麼多，不必找。
    if ((mode==='revisit' || mode==='leap') && now<LATE_SHARE) return {M,best,now,cost,name};
    for (let o=1;o<S.opts.length;o++) look(o);
    const dfs=(i,acc,acc3,acc2,p)=>{
      if (best && (acc>best.cost || (acc===best.cost && (acc3>best.cost3 || (acc3===best.cost3 && (acc2>best.cost2 || (acc2===best.cost2 && p>=best.pen-1e-9))))))) return;
      if (i===M.length) { best={cost:acc,cost3:acc3,cost2:acc2,pen:p,pick:pick.slice()}; return; }
      for (let o=0;o<M[i].opts.length;o++) {
        let add=spare(M[i],o)+(i ? 0 : LATE_SHARE*(ahead[o]+contra[o])+tail*(contra3[o]+ahead3[o])), add2=M[i].odd[o], add3=i ? 0 : contra3[o]+ahead3[o];
        // 各項都不會是負的：加到一半就超過目前最好的，這條分支不必算完。
        for (let k=0;k<i && !(best && acc+add>best.cost);k++) {
          add+=LATE_SHARE*cost(k,pick[k],i,o);
          if (!second) continue;
          const late=cost3(k,pick[k],i,o);
          add+=tail*(late+swap(k,pick[k],i,o)); add3+=late;
        }
        if (best && (acc+add>best.cost || (acc+add===best.cost && acc3+add3>best.cost3))) continue;
        if (second) for (let k=0;k<i;k++) add2+=cost2(k,pick[k],i,o);
        pick[i]=o;
        dfs(i+1,acc+add,acc3+add3,acc2+add2,p+pen(M[i],o));
      }
    };
    dfs(0,0,0,0,0);
    return {M,best,now,cost,name};
  }
  let rebuilding = false;
  // 時鐘過了第 j 站的離站時刻，車尾還壓在站內那一股（還沒走到各股併回同一段的地方）。
  function inStation(a,j) {
    const {tr,r,t}=a, out=r.plan.pathIds[j], p=out!=null && (a.pos??=sampleRoute?.(tr,r,t,{wrap:(_,x)=>x})||null);
    if (!p?.route || p.segmentIndex!==j || j<r.routeFrom || j>=r.routeTo) return false;
    const tail=p.chainageM-a.meta.half-p.route.offsets[j-r.routeFrom];
    return routesAt(r,a.meta,j).list.some(c=>c.out!=null && tail<joinAt(out,c.out));
  }
  function interlock(trains,simSec,shiftOf,wrap,formationLengthM,rebuild=false,observations=null) {
    rebuilding=rebuild; obsNow=observations;
    const pending=[], pool=[];
    for (const tr of trains) {
      if ((tr.sys||tr.system)!=='tra_sched'||tr.cancelled||tr._cancelled||tr.loop||!tr.stops?.length) continue;
      const r=record(tr);
      if (!r) continue;
      const t=wrap(tr.stops,simSec-shiftOf(tr),r.maxHold), s=r.schedule;
      const pre=originLead(tr,r,t,simSec), early=t<s[0].arrSec-pre-DECIDE;
      if (t<s[0].arrSec-pre-ORIGIN_AHEAD) continue;
      forget(r,t);
      if (t>s.at(-1).depSec) continue;
      const a={tr,r,meta:metadata(tr,r,formationLengthM),t,early,v:shiftOf(tr)};
      pool.push(a);
      // 最新實報讓這班一下子跳過、跳進（或跳回）某一站：進站前的決定時刻被跳過了，位置本來就要校正，這一輪補選那一站。
      const was=clocks.get(r); clocks.set(r,[simSec,t]);
      const jumped=was && !fresh && simSec>=was[0] && Math.abs(t-was[1]-(simSec-was[0]))>=59.9; // 官方誤點整分跳：剛好一分鐘也算，不受小數誤差影響
      if (jumped) {
        const j=Math.max(0,s.findLastIndex(q=>q.arrSec<=t)); // 拉回還沒發車的，始發那一股也要重選
        if (t>=s[j].arrSec && was[1]<s[j].arrSec || was[1]>s[j].depSec && (t<=s[j].depSec || inStation(a,j))) a.leap=[j];
      }
      if (early) continue;
      // 始發車只在第一次顯示前選股（與既有始發選股同一個判準：表定到站還沒到）。
      if (t<s[0].arrSec) { if (!decided.get(r)?.has(0) && s[0].arrSec-t>pre) pending.push({a,k:0,at:s[0].arrSec-t-pre}); continue; }
      let i=0;
      while (i+1<s.length && s[i+1].arrSec<=t) i++;
      // 停在前站：發車前 DECIDE 秒選下一站。行進中：車頭離候選分歧點不到 SPLIT_AHEAD 公尺才選，
      // 讓先到站的列車先選。已越過分歧點就維持原進路。
      for (let k=i+1;k<s.length && k<=i+3;k++) {
        if (decided.get(r)?.has(k)) {
          // 已決定、但還沒走到分歧點的下一站：每 REVISIT 秒以當下的時刻表位置（含剛上調的誤點）重看一次，
          // 現行進路比最佳組合多 1 秒以上站區衝突才換（例：前車誤點一直上調、留在站內比決定當時預估得久；
          // 或前車被扣在站內，每一刻都預估馬上就走，只有尾巴看得出會撞）。
          const seen=revisits.get(r)||revisits.set(r,new Map()).get(r);
          if (through(a,i,k) && !fresh && simSec-(seen.get(k)??-Infinity)>=REVISIT) {
            seen.set(k,simSec);
            if (routesAt(r,a.meta,k).list.length>1 && choices(a,k,'seed').length>1) pending.push({a,k,at:s[k].arrSec-t,mode:'revisit'});
          }
          continue;
        }
        if (t<=s[i].depSec) {
          if (!through(a,i,k)) break;
          if (t>=s[i].depSec-DECIDE) pending.push({a,k,at:s[k].arrSec-t});
          continue;
        }
        const set=routesAt(r,a.meta,k);
        if (set.list.length<2) continue;
        const p=a.pos??=sampleRoute?.(tr,r,t,{wrap:(_,x)=>x})||null;
        if (!p?.route || k-1<r.routeFrom || k-1>=r.routeTo) break;
        const head=p.chainageM+a.meta.half-p.route.offsets[k-1-r.routeFrom];
        const split=Math.min(...set.list.map(c=>splitAt(r.plan.pathIds[k-1],c.in)));
        // 最新實報讓車直接跳過分歧點：位置本來就要校正，這一輪照樣選這一站，不留在原派車。
        if (head+35>split) { if (jumped && k===i+1) (a.leap??=[]).push(k); else if (!fresh) (decided.get(r)||decided.set(r,new Set()).get(r)).add(k); continue; }
        // 單線區間在開進去之前就要選好，兩班才知道在哪一站會車。
        if (head>=Math.min(split,singleTrack(a.meta.names[k-1],a.meta.names[k]) ? 0 : Infinity)-SPLIT_AHEAD) pending.push({a,k,at:s[k].arrSec-t});
        break;
      }
    }
    // 開頁或跳時後的第一輪，畫面上還沒有任何列車：已在進站段或已停在站內、但這一頁還沒選過股的列車，
    // 照同一套占用與成組選股補選，讓重新開頁與連續觀看由同一份時刻表與誤點得到同一個答案，不因錯過決定時刻就留在原派車。
    for (const a of pool) {
      const {r,t}=a, s=r.schedule;
      if (a.early || !fresh && !freshRecs.has(r)) continue;
      freshRecs.delete(r);
      // 始發車已在預覽窗內（月台上已有車）：連續觀看會在預覽登場前選好，這裡補選同一站。
      if (t<s[0].arrSec) {
        if (!decided.get(r)?.has(0) && !pending.some(p=>p.a===a && p.k===0)) pending.push({a,k:0,at:0,mode:'fresh'});
        continue;
      }
      let i=0;
      while (i+1<s.length && s[i+1].arrSec<=t) i++;
      const k=t<=s[i].depSec ? i : i+1;
      if (k>=s.length || decided.get(r)?.has(k) || pending.some(p=>p.a===a && p.k===k)) continue;
      pending.push({a,k,at:s[k].arrSec-t,mode:'fresh'});
    }
    // 沒有即時資料時把時間拖到別處：整個畫面都會換掉，已經過了分歧點、停在站內的車也一起重擺，不留在原派車那一股。
    // 這一輪還沒輪到的車也都還沒畫出來，一起當作可換（loose），需要兩班同時換股才避得開的才找得到。
    if (fresh) for (const p of pending) { p.mode=observations || rebuilding ? 'fresh' : 'leap'; if (p.mode==='leap') (p.a.loose??=new Set()).add(p.k); }
    else for (const a of pool) for (const k of a.leap||[]) if (!pending.some(p=>p.a===a && p.k===k)) pending.push({a,k,at:0,mode:'leap'});
    fresh=false;
    pending.sort((x,y)=>x.at-y.at || String(x.a.tr.train).localeCompare(String(y.a.tr.train)) || (x.mode==='leap' ? y.k-x.k : x.k-y.k)); // 補選的先選車頭前面那一站
    let count=0;
    for (const {a,k,mode} of pending) {
      const {tr,r,meta,t}=a, ids=r.plan.pathIds, s=r.schedule;
      a.loose?.delete(k);
      if (mode==='revisit' || mode==='leap') {
        const {M,best,now}=solve(a,k,pool,simSec,mode);
        const pick=best && now-best.cost>=LATE_SHARE && M[0].opts[best.pick[0]];
        if (!pick || (pick.in===ids[k-1] && pick.out===ids[k] && pick.after===ids[k+1])) continue;
      }
      if (!decided.has(r)) decided.set(r,new Set());
      decided.get(r).add(k);
      if (routesAt(r,meta,k).list.length<2) continue;
      const {M,best,now,name}=solve(a,k,pool,simSec,mode);
      const pick=best && M[0].opts[best.pick[0]];
      if (globalThis.__q2Trace) globalThis.__q2Trace.push({s:simSec,n:String(tr.train),st:name,k,
        g:M.map(m=>[String(m.a.tr.train),m.opts.length]),best:best?.cost,now,o:best?.pick[0],
        pass:M[0].pass,side:best ? M[0].side[best.pick[0]] : null,ids:pick ? [pick.in,pick.out] : null});
      if (pick && (pick.in!==ids[k-1] || pick.out!==ids[k] || pick.after!==ids[k+1])) {
        const running=mode!=='leap' && k>0 && t>s[k-1].depSec;
        const next=swapped(ids,k,pick), cuts=recut(r,meta.half,next);
        const pos=running && pick.in!==ids[k-1] && (a.pos??=sampleRoute?.(tr,r,t,{wrap:(_,x)=>x})||null);
        if (pos?.route && pos.segmentIndex===k-1) {
          const at=pos.chainageM-pos.route.offsets[k-1-r.routeFrom], start=pos.part ? pos.part.g : pos.f;
          if (start>0) r.approach={w:k-1,at,start,part:pos.part?.k};
        }
        assign({r,tr,meta,w:k},{ids:next,cuts:r.cuts && cuts});
        a.pos=null;
        count++;
        // 換了股才鎖站，既有選路分支不再改；維持原進路時，既有選路分支的已核對例外仍可接手。
        meta.locked.add(k);
      }
      // 會在這一站會車的對向班次還沒輪到它選，現行進路卻跟這班選好的同一股：先照這次成組的結果換過去（輪到它時仍會重看），
      // 否則在它選之前，兩班看起來只能在別站會車。
      if (best) for (let i=1;i<M.length;i++) {
        const m=M[i], b=m.a, o=best.pick[i], jb=m.j, at=b.r.schedule;
        if (!o || !mayMeet(M[0],m) || decided.get(b.r)?.has(jb) || (jb ? b.t>at[jb-1].depSec : b.t>=at[0].arrSec)) continue;
        const clashSec=q=>overlapSec(M[0].cross[best.pick[0]],M[0].d,m.cross[q],m.d,M[0].late,m.late,MEET_TAIL);
        if (clashSec(0)<=clashSec(o)) continue;
        const next=swapped(b.r.plan.pathIds,jb,m.opts[o]), cuts=recut(b.r,b.meta.half,next);
        if (b.r.cuts && !cuts) continue;
        assign({r:b.r,tr:b.tr,meta:b.meta,w:jb},{ids:next,cuts:b.r.cuts && cuts});
        b.pos=null; count++;
      }
    }
    return count;
  }
  // 診斷（不改任何進路）：兩班車此刻在某站的站區重疊，若把同一時段用到這一站的列車全部改成可自由選股，
  // 最少還剩幾秒衝突。edgeId 用來找出重疊發生在哪一站（也可直接給站鍵）。
  function diagnose(trA,trB,simSec,shiftOf,wrap,formationLengthM,trains,edgeId) {
    const pool=[];
    for (const tr of trains) {
      if ((tr.sys||tr.system)!=='tra_sched'||tr.cancelled||tr._cancelled||tr.loop||!tr.stops?.length) continue;
      const r=record(tr);
      if (!r) continue;
      const t=wrap(tr.stops,simSec-shiftOf(tr),r.maxHold), s=r.schedule;
      if (t<s[0].arrSec-3600 || t>s.at(-1).depSec+600) continue;
      pool.push({tr,r,meta:metadata(tr,r,formationLengthM),t,v:shiftOf(tr)});
    }
    const A=pool.find(a=>a.tr===trA), B=pool.find(a=>a.tr===trB);
    if (!A || !B) return null;
    let found=null;
    for (let j=0;j<A.meta.names.length && found==null;j++) {
      const sj=A.r.schedule[j], d=simSec-A.t, ids=A.r.plan.pathIds;
      if (sj.depSec+d<simSec-900 || sj.arrSec+d>simSec+900 || !B.meta.names.includes(A.meta.names[j])) continue;
      if (String(edgeId).startsWith('tra_sched:') ? A.meta.names[j]===edgeId :
          crossing(trA,A.r,A.meta.half,j,{in:ids[j-1],out:ids[j]}).ids.has(edgeId)) found=j;
    }
    if (found==null) return null;
    const sol=solve(A,found,pool,simSec,'all'), {M,best,cost}=sol, b=M.findIndex(m=>m.a===B);
    const group=M.map(m=>[String(m.a.tr.train),m.opts.length]);
    const now=sol.now/LATE_SHARE, min=best && best.cost/LATE_SHARE;
    if (b<0) return {st:sol.name,group,now,min,pair:null};
    let pair=Infinity;
    for (let o=0;o<M[0].opts.length;o++) for (let q=0;q<M[b].opts.length;q++) pair=Math.min(pair,cost(0,o,b,q));
    return {st:sol.name,group,now,min,pair,pairNow:cost(0,0,b,0),pairBest:best ? cost(0,best.pick[0],b,best.pick[b]) : null};
  }
  function planStationTracks(trains,simSec,shiftOf,live,wrap=defaultWrap,formationLengthM,observations,blocked,isDiesel,startAt,history,dryOpening=false,opening=false) {
    if (blocked==null) { selectOnly=true; if (WIDE) blocked=NOT_HELD; }
    const dt = last==null ? Infinity : simSec-last;
    // 自然跨日仍延續前夜股道。名冊陣列可能只因「顯示虛構專列」而重建，
    // 留在名冊內的同一班車要保留進路，只有真的移除該車或另拉時刻才復原。
    const elapsed = dt < -86100 ? dt+86400 : dt;
    const seek = elapsed<0 || elapsed>300;
    // 中途開頁時，已進站的車通常早已通過分岔。先以第一筆 TDX 時差重建
    // 進站前可選的股道，沒有歷史站況就不外推在站／離站，也不回放閉塞秒數。
    // 限同一個服務日。重建只執行選股，不能發出任何虛擬的到離站事件。
    if (seek && live && (blocked || selectOnly) && observations?.size && simSec>=900) {
      const shifts=new Map();
      const offset=tr=>{
        if (!shifts.has(tr)) shifts.set(tr,shiftOf(tr));
        return shifts.get(tr);
      };
      last=null;
      for (let s=simSec-900;s<simSec;s+=30) {
        // 只有分岔前已收到、開頁當下仍報同站的列車，才可採用共同上游分股規則。
        // 不把後來的誤點或站況當成歷史實報。
        const prior=history?.(simSec-s);
        planStationTracks(trains,s,offset,true,wrap,formationLengthM,null,()=>false,isDiesel,simSec,prior);
      }
      resetBusySidings(trains,simSec,offset,wrap,formationLengthM,true);
      return planStationTracks(trains,simSec,shiftOf,live,wrap,formationLengthM,observations,selectOnly && !WIDE ? null : blocked,isDiesel,null,null,!history?.(60),{terminalCarry:history?.terminalCarry});
    }
    if (seek || trains!==roster) {
      const keep = !seek && changes.size ? new Set(trains) : null;
      for (const [r,{tr,base,cuts}] of changes) {
        if (keep?.has(tr)) continue;
        // 跳時後仍是同一班可見的車，沿用已選的始發股。
        if (!live && selectedOrigins.has(r) && simSec>=r.schedule[0].arrSec &&
            simSec<=r.schedule.at(-1).depSec && (trains===roster || trains.includes(tr))) continue;
        r.approach=null; r.plan=base; r.cuts=cuts;
        r.activeRoute=null;
        info.delete(r);
        changes.delete(r);
        decided.delete(r);
        freshRecs.add(r);
      }
      if (seek && startAt!=null && sample) resetBusySidings(trains,startAt,shiftOf,wrap,formationLengthM);
    } else if (elapsed<STEP && live===lastLive && (!live || observations===lastObs)) return 0;
    if (seek || live!==lastLive) { reached=new WeakMap(); passes=new WeakMap(); confirmed=new WeakMap(); decided=new WeakMap(); revisits=new WeakMap(); fresh=true; }
    lastObs=observations;
    last=simSec; roster=trains; lastLive=live;
    const waiting=planStationTracks.waiting=new WeakMap();
    return evaluate(trains,simSec,shiftOf,live,wrap,formationLengthM,observations,blocked,isDiesel,startAt,seek,reached,waiting,true,startAt!=null?history:null,dryOpening,opening);
  }
  // 從過去的觀測重建在站順序時，沿用當前的進出股道。使用獨立站序，
  // 不可把歷史上的待避和站況帶給同時間的其他列車。
  // 第 j 站走哪一股還沒選定、而且有別的走法讓第 from～to 段碰不到 taken（edgeId）：現在的進路只是預設，畫面排位不拿它來擋別班。t＝本班時鐘。
  planStationTracks.open=(tr,t,j,from,to,taken,formationLengthM)=>{
    const r=record(tr);
    if (!r || decided.get(r)?.has(j)) return false;
    return choices({tr,r,t,meta:metadata(tr,r,formationLengthM)},j,'seed').some(c=>{
      const ids=swapped(r.plan.pathIds,j,c);
      for (let k=from;k<=to;k++) if (geometry.unfold(ids[k]).edges.some(e=>taken.has(e.edgeId))) return false;
      return true;
    });
  };
  planStationTracks.diagnose=diagnose;
  planStationTracks.openingWait=(history,simSec,shiftOf,wrap,formationLengthM,observations,blocked)=>{
    if (!history.waiting || simSec-history.checked>=STEP || observations!==history.obs) {
      history.waiting=new WeakMap();
      history.checked=simSec;
      history.obs=observations;
      evaluate(history.trains,simSec,shiftOf,true,wrap,formationLengthM,observations,blocked,null,null,false,
        history.reached,history.waiting,false);
    }
    return history.waiting;
  };
  function evaluate(trains,simSec,shiftOf,live,wrap,formationLengthM,observations,blocked,isDiesel,startAt,seek,reached,waiting,chooseTracks,prior,dryOpening,opening) {
    const stations = new Map(), departed = new Map();
    // 長時間停車會跨過一般的二十分鐘預測範圍。僅查這個站直到清尾，
    // 不能跳過長停車，也不能漏掉稍後才進入本區的班次。
    function laterAt(a) {
      const out=[],name=a.meta.names[a.w];
      for (const tr of trains) {
        if (tr===a.tr || (tr.sys||tr.system)!=='tra_sched' || tr.cancelled || tr._cancelled || tr.loop || !tr.stops?.length) continue;
        const r=record(tr);
        if (!r) continue;
        const meta=metadata(tr,r,formationLengthM);
        if (!meta.names.includes(name)) continue;
        const t=wrap(tr.stops,simSec-shiftOf(tr),r.maxHold);
        const obs=observations?.get(String(tr.train));
        const reported=obs?.day===tr._rday && Number.isFinite(obs?.delay) ? wrap(tr.stops,simSec-obs.delay*60,r.maxHold) : t;
        const drift=reported-t;
        for (let i=meta.names.indexOf(name);i>=0;i=meta.names.indexOf(name,i+1)) {
          const arr=r.schedule[i].arrSec-t, dep=r.schedule[i].depSec-t;
          const tdxEarly=arr-Math.max(0,drift),tdxLate=dep-Math.min(0,drift);
          const early=tdxEarly+Math.min(0,r.stops[i]._gpsWindowSec||0);
          const late=tdxLate+Math.max(0,r.stops[i]._gpsWindowSec||0);
          if (arr>LOOKAHEAD && early<=a.late+CLEAR) out.push({tr,r,t,meta,w:i,arr,dep,tdxEarly,tdxLate,early,late});
        }
      }
      return out;
    }
    for (const tr of trains) {
      if ((tr.sys||tr.system)!=='tra_sched'||tr.cancelled||tr._cancelled||tr.loop||!tr.stops?.length) continue;
      const r=record(tr);
      if (!r) continue;
      const t=wrap(tr.stops,simSec-shiftOf(tr),r.maxHold), s=r.schedule;
      if (s[0].arrSec-t>LOOKAHEAD || s.at(-1).depSec<t-CLEAR) continue;
      const meta=metadata(tr,r,formationLengthM);
      let lo=0,hi=s.length;
      while (lo<hi) { const m=(lo+hi)>>1; if (s[m].depSec<t-CLEAR) lo=m+1; else hi=m; }
      const report=observations?.get(String(tr.train));
      // 同日已到過後站，前站不能再按推測要求待避。逆序重送或缺列時
      // 最多承接五分鐘，既有車距保護與站內定位仍由實際占用決定。
      const prev=live && reached.get(tr);
      let seen=prev;
      if (seen && (seen.day!==tr._rday || (simSec-seen.at+86400)%86400>=300)) seen=null;
      if (live && tr._rday && report?.day===tr._rday && (report.status===1 || report.status===2) &&
          Number.isInteger(report.stopIndex) && report.stopIndex>=0 && report.stopIndex<tr.stops.length &&
          (!seen || report.stopIndex>=seen.index) && prev?.report!==report) {
        seen={day:tr._rday,index:report.stopIndex,at:simSec,report};
        reached.set(tr,seen);
      }
      const swap=meta.firstMerge;
      if (chooseTracks && live && swap) {
        const w=swap.w;
        // 首開僅因上游站序作的分流，後續 TDX 大幅校回同站的那一幀，
        // 如原月台已空，恢復原派車。連續移動的車不換線。
        if (swap.t>r.schedule[w].depSec && t<=swap.t-300 && t>=r.schedule[w].arrSec && t<=r.schedule[w].depSec &&
            report?.sta==='3360' && report.status===2 && report.day===tr._rday && report.stopIndex===(r.stopIndexes?.[w]??w) &&
            Math.abs(simSec-report.delay*60-t)<.001 && !report.repeated &&
            r.plan.pathIds[w-1]===4610 && changhuaSide.includes(r.plan.pathIds[w])) {
          const ids=r.plan.pathIds.slice();
          ids[w-1]=4611; ids[w]=+Object.keys(changhuaSouth).find(id=>changhuaSouth[id]===ids[w]);
          const trial={...r,activeRoute:null,plan:{...r.plan,pathIds:ids}};
          const p=sampleRoute(tr,trial,t,{wrap:(_,s)=>s});
          if (p?.route && !trains.some(b=>b!==tr && b.sys==='tra_sched' && !b.loop &&
              trainsTouch(p,sampleRoute(b,record(b),simSec-shiftOf(b),{wrap}),meta.half,
                (formationLengthM?.(b)||lengthOf(b))/2))) {
            r.activeRoute=null;
            r.plan=trial.plan;
            delete meta.firstMerge;
          }
        }
        swap.t=t;
      }
      const observed=report?.status===2 && report.day===tr._rday && report.stopIndex!=null;
      // 把等待解除／誤點吸收的可能範圍算進占用窗。只用來找空股，列車時鐘仍由呼叫端提供。
      const target=live && observed && Number.isFinite(report.delay) ? wrap(tr.stops,simSec-report.delay*60,r.maxHold) : t;
      const offset=Math.abs(target-t)<=LOOKAHEAD?target-t:0;
      // 對向車離站超過 CLEAR 仍可能在共用站間。只為改股驗證保留其出站路徑，
      // 不用來發起改股、預測會車順序或扣車。
      if (chooseTracks && live && observed && lo>0 && lo<s.length && t<s[lo].arrSec) {
        const w=lo-1, name=meta.names[w];
        if (!departed.has(name)) departed.set(name,[]);
        departed.get(name).push({tr,r,meta,w});
      }
      for (let w=lo;w<s.length && s[w].arrSec-t<=LOOKAHEAD;w++) {
        const key=meta.names[w];
        // 懸賞錄程只擴張月台可能占用的時間，不移動到離時刻或改寫 TDX 誤點。
        const delta=live ? r.stops[w]._gpsWindowSec || 0 : 0;
        if (!stations.has(key)) stations.set(key,[]);
        const pre=w===0 ? originLead(tr,r,t,simSec) : 0;
        const tdxEarly=s[w].arrSec-t-pre-Math.max(0,offset),tdxLate=s[w].depSec-t-Math.min(0,offset);
        const index=r.stopIndexes?.[w]??w;
        const before=prior?.get(String(tr.train));
        const upstream=observed && report.stopIndex<index ? report.sta :
          before && before.day===tr._rday && before.stopIndex<index ? before.sta : null;
        const outsideBadu=report?.status===2 && report.day===tr._rday && report.stopIndex==null &&
          report.sta==='0930' && meta.names[0]==='tra_sched:八堵';
        stations.get(key).push({tr,r,meta,t,w,observed,outsideBadu,tdxEarly,tdxLate,upstream,past:seen?.index>index,station:observed && index===report.stopIndex,arr:s[w].arrSec-t-pre,dep:s[w].depSec-t,
          early:tdxEarly+Math.min(0,delta),late:tdxLate+Math.max(0,delta)});
      }
    }
    // 直接開在金崙停站期間時，從始發前一秒重建同一組分股。只用於
    // 跳時或初次載入，不在連續行駛時改動已通過的道岔。
    if (seek && !live && !onlyOrigin) for (const {tr,r,w,meta} of stations.get('tra_sched:金崙')||[]) {
      if (w!==1 || r.plan.pathIds[0]!==6296 || r.plan.pathIds[1]!==6587 ||
          simSec<r.schedule[0].depSec || simSec>r.schedule[2].arrSec) continue;
      const draft={...r};
      const plan=createStationTrackPlanner({record:v=>v===tr?draft:record(v),geometry,sidings,sample,sampleRoute,lengthOf,progress,onlyOrigin:tr});
      plan(trains,r.schedule[0].depSec-1,()=>0,false,defaultWrap,formationLengthM,null,null,null);
      if (draft.plan.pathIds[0]!==21981 || draft.plan.pathIds[1]!==21982) continue;
      selectedOrigins.add(r);
      assign({r,tr,meta,w:1},{ids:draft.plan.pathIds});
    }
    // 始發預覽即將登場時，同站有先到的別班車身會壓到始發位置（還沒到的取它在本站的位置，已開出的取現在位置），
    // 就先不登場（App TraLiveSidings.reserveOrigin）。已登場的預覽不受影響（index.html traOriginWaitT）。
    if (chooseTracks && sampleRoute) for (const group of stations.values()) for (const a of group) {
      const wait=a.w===0 ? a.r.schedule[0].arrSec-a.t : 0;
      if (wait<=0 || a.arr>STEP) continue;
      const here=sampleRoute(a.tr,a.r,a.r.schedule[0].arrSec,{wrap:(_,x)=>x});
      reservedOrigins.set(a.tr,group.some(b=>b.tr!==a.tr && b.arr<wait &&
        trainsTouch(here,sampleRoute(b.tr,b.r,Math.max(b.t,b.r.schedule[b.w].arrSec),{wrap:(_,x)=>x}),a.meta.half,b.meta.half)));
    }
    let count=chooseTracks && live && !onlyOrigin && sidings.stationRoutes ? interlock(trains,simSec,shiftOf,wrap,formationLengthM,startAt!=null,observations) : 0;
    for (const group of stations.values()) {
      if (group.length<2 && !longStay(group[0])) continue;
      if (!onlyOrigin) group.sort((a,b)=>b.arr-a.arr || String(b.tr.train).localeCompare(String(a.tr.train)));
      if (chooseTracks) for (const a of group) {
        if (onlyOrigin && (a.tr!==onlyOrigin || !jinlunOrigin(a))) continue;
        // 連續播放時，成組選股已經決定過這一站（含「維持原股」）的車，下面的逐例分支不再另外搬它。
        if (live && !seek && startAt==null && !dryOpening && !opening && decided.get(a.r)?.has(a.w)) continue;
        // 樹林的時刻表推算待避股若已被長停終到車占至本車離站後，
        // 可在分岔前重新選股。保留計畫停等、相鄰站和已改進路的限制。
        if (idsOf(a)[a.w]===812 && protectNorth(a,group)) { count++; continue; }
        const restore=live && blocked && idsOf(a)[a.w-1]===1338 && idsOf(a)[a.w]===1350 &&
          a.r.sidings?.some(m=>m.stopIndex===a.w) && !a.r.stops[a.w]._plannedDwell &&
          group.some(b=>b.tr!==a.tr && b.w===b.r.schedule.length-1 && longStay(b) &&
            b.arr<=0 && b.dep>a.dep && idsOf(b)[b.w-1]===1338);
        // 開頁前就已停妥的長停列車，分流可能早於重建範圍。照常逐邊驗證
        // 道岔占用，只有首輪可以回看進站路徑，畫面出現後絕不切換已走過的分岔。
        // 預排第一輪兩車尚在不同進站段，開頁時已同時長停。此時仍可選金崙另一月台。
        a.jin=seek && startAt!=null && idsOf(a)[a.w-1]===20636 && idsOf(a)[a.w]===20083 && a.arr<=startAt-simSec &&
          group.some(b=>b.tr!==a.tr && longStay(b) && idsOf(b)[b.w-1]===20082 && idsOf(b)[b.w]===6581 &&
            b.arr<=startAt-simSec && b.dep>=startAt-simSec);
        a.rebuildDwell=seek && startAt!=null && longStay(a) && (a.arr<=0 || a.jin) && a.dep>=startAt-simSec;
        a.qidu=startAt!=null && idsOf(a)[a.w-1]===350 && idsOf(a)[a.w]===380 && a.dep<=startAt-simSec &&
          a.r.schedule[a.w+1].arrSec-a.t>startAt-simSec && a.t<=a.r.schedule[a.w-1].depSec && startAt-simSec;
        // 沒有歷史的第一幀。兩班同向實報都落在汐止同一月台，其中一班正要發車。
        // 只有顯示前能用已排班的中股，避免把已通過的車當作仍在站內。
        const exit=dryOpening && a.station && a.arr<0 && a.dep===0 && a.r.stops[a.w].stop!==false &&
          idsOf(a)[a.w-1]===426 && idsOf(a)[a.w]===21169 && group.some(b=>
            b.tr!==a.tr && b.station && b.arr<=0 && b.dep>0 && b.r.stops[b.w].stop!==false &&
            idsOf(b)[b.w-1]===426 && idsOf(b)[b.w]===21169);
        // 無歷史首幀兩班都報本站，且依實際車長仍有交集，才從既有進路選另一股。
        // 太麻里長停後通過金崙的列車可從原側線接另一月台。台北只動到站車，
        // 保留已出站列車的原路。兩案都不調整到離時間，首次顯示後不回頭切換。
        let parallel=null;
        if (dryOpening && a.station && sampleRoute) {
          const pass=continuesSiding(idsOf(a),a.w) && a.r.stops[a.w].stop===false && Math.abs(a.arr)<=STEP;
          const stop=idsOf(a)[a.w-1]===474 && idsOf(a)[a.w]===21117 &&
            a.r.stops[a.w].stop!==false && a.arr<=0 && a.dep>0;
          if ((pass || stop) && group.some(b=>
              b.tr!==a.tr && b.station && b.r.stops[b.w].stop!==false &&
              (pass ? longStay(b) && b.arr<0 && b.dep>0 && idsOf(b)[b.w-1]===20082 && idsOf(b)[b.w]===6581 :
                b.dep<0 && idsOf(b)[b.w-1]===474 && idsOf(b)[b.w]===21117) &&
              trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(b.tr,b.r,b.t,{wrap}),a.meta.half,b.meta.half))) {
            parallel=pass ? [21948,6587] : [478,21118];
          }
        }
        // 首開站內同股。瑞芳往猴硐、汐止往汐科可在出站前換股，彰化南下
        // 則須核對海線、山線合流及北上交叉。實報皆不得已越過本站。
        if (!exit && dryOpening && sampleRoute && a.observed && !a.past && a.r.stops[a.w].stop!==false) {
          const [inId,outId]=pairOf(a);
          const split=a.dep===0 && a.arr<0 &&
            (inId===1677 && outId===1693 && a.station || inId===426 && outId===21169 && !a.station);
          const south=(!!changhuaSea[inId] || inId===4611) && !!changhuaSouth[outId];
          if ((split || south) && group.some(b=>{
            if (b.tr===a.tr || b.tr._crowdV!=null || !b.observed || b.past || b.r.stops[b.w].stop===false) return false;
            const i=idsOf(b)[b.w-1],o=idsOf(b)[b.w];
            if (split ? !(i===inId && o===outId && b.arr<=0 && b.dep>0 && (inId!==1677 || b.station)) :
                !((changhuaSea[i] || i===4611) && (changhuaSouth[o] || o==null && a.station && a.dep<0 && b.arr===0))) return false;
            // 成功仍為最後一筆山線實報，與來自追分的車同時停在彰化。
            // 只在已重疊的首幀使用平行月台，先確認南端合流淨空。
            if (south && inId===4611 && a.arr<=0 && a.dep>=0 && b.arr<=a.dep && southMerge(a,b) &&
                (b.arr<=0 && trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(b.tr,b.r,b.t,{wrap}),a.meta.half,b.meta.half) ||
                 b.arr>0 && a.arr===0 && departed.get(a.meta.names[a.w])?.some(c=>{
                   const o=observations.get(String(c.tr.train));
                   return c.tr!==a.tr && c.tr!==b.tr && c.tr._crowdV==null && c.tr._rday===a.tr._rday &&
                     o?.status===2 && o.day===c.tr._rday && o.sta==='3360' && o.stopIndex===(c.r.stopIndexes?.[c.w]??c.w) &&
                     idsOf(c)[c.w-1]===4611 && changhuaSouth[idsOf(c)[c.w]] &&
                     trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(c.tr,c.r,simSec-shiftOf(c.tr),{wrap}),a.meta.half,c.meta.half);
                 }))) {
              a.mergePeer=b.tr;
              return true;
            }
            // 其餘列車保留原有三站內先後的檢查，終到車不再進入下一段。
            if (o!=null) {
              const first=a.dep<b.dep?a:b, last=first===a?b:a;
              if (last.dep-first.dep<=STEP) return false;
              for (let j=1;j<=3;j++) {
                const u=first.w+j, v=last.w+j;
                if (!first.meta.names[u] || first.meta.names[u]!==last.meta.names[v]) break;
                if (last.r.schedule[v].arrSec-last.t<=first.r.schedule[u].depSec-first.t+STEP) return false;
              }
            }
            return trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(b.tr,b.r,b.t,{wrap}),a.meta.half,b.meta.half);
          })) {
            // 兩端完整車身的共同路段逐邊核對，包含對向和稍後才會進站的第三車。
            parallel=a.openingPair=split ? (inId===1677 ? [21931,21932] : [427,21219]) :
              [changhuaSea[inId] || 4610,changhuaSouth[outId]];
          }
        }
        // 終到車在開頁前已停妥，且班表仍占用月台。只在首次定位時為
        // 同股的辦客車選擇相同前後端點的進路，保留停妥車的原股及兩車時刻。
        if (opening && !parallel && a.observed && !a.past && a.arr<=0 && a.dep>=0 &&
            a.r.stops[a.w].stop!==false && sampleRoute && !a.r.stops[a.w]._plannedDwell) {
          const [i,o]=pairOf(a);
          const lin=i===20225 && o===11175 && a.station && a.r.stops[a.w-1].stop!==false;
          const gang=i===21170 && o===457 && (a.station || a.upstream);
          if ((lin || gang) && group.some(b=>b.tr!==a.tr && b.w===b.r.schedule.length-1 &&
              b.arr<=a.arr && b.dep>a.dep && longStay(b) && idsOf(b)[b.w-1]===(lin?10314:21170) &&
              trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(b.tr,b.r,b.t,{wrap}),a.meta.half,b.meta.half))) {
            parallel=lin ? [21979,21820] : [21236,20584];
            a.terminalPeer=true; a.openingPair=parallel;
          }
        }
        // 竹南原預排待避股及大武月台在首幀與對向站內車身交疊。僅採已配對且
        // 同方向同端點的進路，預估道岔清尾後仍需核對首幀實際第三車。
        if (dryOpening && a.station && a.arr<=0 && a.dep>=0 && sampleRoute && !a.r.stops[a.w]._plannedDwell &&
            a.r.stops[a.w].stop!==false) {
          const zhunan=idsOf(a)[a.w-1]===21928 && idsOf(a)[a.w]===1122 && a.r.sidings?.some(m=>m.stopIndex===a.w);
          const dawu=idsOf(a)[a.w-1]===19475 && idsOf(a)[a.w]===6170 && a.dep===0;
          if ((zhunan || dawu) && group.some(b=>b.tr!==a.tr && b.observed && b.upstream && b.arr<=0 && b.dep>=0 &&
              b.r.stops[b.w].stop!==false && idsOf(b)[b.w-1]===(zhunan?30:20866) &&
              idsOf(b)[b.w]===(zhunan?819:20873) &&
              trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(b.tr,b.r,b.t,{wrap}),a.meta.half,b.meta.half))) {
            parallel=zhunan?[1744,1126]:[19479,6179];
            a.directMeet=true; a.zhunanRestore=zhunan; if (zhunan) a.openingPair=parallel;
          }
        }
        // 日南北端兩股在站外共用道岔。南下進站若已與北上通過車交疊，
        // 可在第一次顯示前選同端點的東側正線，不改車序與行車時鐘。
        if (dryOpening && sampleRoute && a.upstream==='2180' && a.observed &&
            a.arr>0 && a.arr<=90 && a.dep>a.arr && a.r.stops[a.w].stop!==false &&
            idsOf(a)[a.w-1]===84 && idsOf(a)[a.w]===117 && a.meta.half===80 &&
            !a.r.approach && !a.r.stops[a.w]._plannedDwell && !a.tr.stops._prevNight) {
          const peer=group.find(b=>b.tr!==a.tr && b.upstream==='2200' && b.observed &&
            b.arr===b.dep && b.dep<0 && b.dep>=-90 && b.r.stops[b.w].stop===false &&
            idsOf(b)[b.w-1]===1021 && idsOf(b)[b.w]===1061 && b.tr._rday===a.tr._rday &&
            !b.tr.stops._prevNight && !b.r.stops[b.w]._plannedDwell && b.tr._crowdV==null &&
            trainsTouch(sampleRoute(a.tr,a.r,a.t,{wrap}),sampleRoute(b.tr,b.r,b.t,{wrap}),a.meta.half,b.meta.half));
          if (peer && rinanApproach(a,peer,simSec,observations,sampleRoute,wrap)) {
            a.rinan=peer.tr;
            parallel=a.openingPair=[86,124];
          }
        }
        if (exit || parallel) a.rebuildDwell=true;
        if (live && !seek && startAt==null && observations && blocked && a.station && !a.past && a.w>=2 &&
            idsOf(a)[a.w-1]===4952 && idsOf(a)[a.w]===4953 && blocked(a.tr) &&
            a.t>a.r.schedule[a.w-2].depSec && a.t<a.r.schedule[a.w-1].arrSec) {
          const slow=group.filter(c=>c!==a && c.w>=2 && idsOf(c)[c.w-1]===4952 && idsOf(c)[c.w]===4953 &&
            c.dep-c.arr>=240 && c.observed && !c.past && !blocked(c.tr) &&
            c.t>c.r.schedule[c.w-2].depSec && c.t<c.r.schedule[c.w-1].arrSec);
          if (slow.length===1) passes.set(a.tr,{now:simSec,obs:observations,a,b:slow[0],group});
        }
        if (!eligible(a,restore || a.directMeet)) continue;
        // TDX 預測的同股衝突才能觸發改道。對停靠車保留額外的進出站餘裕，
        // 避免為了站內分流而闖入相鄰站來車的進路。通過車不套用月台停靠預測。
        const stopping=a.r.stops[a.w].stop!==false;
        // 長停車進站前也會占用單線。若已分股，通過車為了避開第三班車而改道時，
        // 不能改到長停車已選的股道。只保留進路，仍由下方的 close 判斷是否需要改道。
        const peers=group.filter(b=>b.tr!==a.tr && (gap(a,b)<=CLEAR || close(a,b,stopping) ||
          !stopping && longStay(b) && meetOnLeg(a,b,true)));
        a.openingDwell=stopping && startAt!=null && !prior && a.arr<=startAt-simSec && startAt-simSec<=a.dep;
        if (longStay(a)) peers.push(...laterAt(a));
        if (!peers.some(b=>close(a,b))) continue;
        if (exit || parallel) {
          const clear=move=>{
            const trial={...a.r,activeRoute:null,plan:{...a.r.plan,pathIds:move.ids}};
            const p=sampleRoute?.(a.tr,trial,a.t,{wrap:(_,s)=>s});
            return p?.route && !trains.some(b=>b!==a.tr && b.sys==='tra_sched' && !b.loop &&
              trainsTouch(p,sampleRoute(b,record(b),simSec-shiftOf(b),{wrap}),a.meta.half,
                (formationLengthM?.(b)||lengthOf(b))/2));
          };
          if (parallel) {
            // 已排在後面的同股通過車，仍逐邊檢查當下到完全清尾的時窗。
            const current=a.terminalPeer ? peers.filter(b=>b.late+STEP>=a.early && b.early<=a.late+STEP) :
              a.zhunanRestore ? peers.filter(b=>!(idsOf(b)[b.w-1]===1744 && idsOf(b)[b.w]===1126 &&
              b.early>=a.late+CLEAR && b.r.stops[b.w].stop===false)) : peers;
            if (reassign(a,current,group,parallel,departed,clear)) {
              count++;
              if (a.mergePeer) a.meta.firstMerge={w:a.w,t:a.t,peer:a.mergePeer};
            }
            continue;
          }
          // 同路後車仍未到五堵。依兩班全車長推算，須先清空汐止西端渡線，
          // 後車才會進東端，且汐科先後不會互換。其他進路一律照常排除。
          const keep=peers.filter(b=>{
            if (b.early<=CLEAR || !b.observed || b.tr._crowdV!=null ||
                idsOf(b)[b.w-1]!==427 || idsOf(b)[b.w]!==21219 ||
                b.t>=b.r.schedule[b.w-1].arrSec ||
                a.r.schedule[a.w+1].depSec-a.t>=b.r.schedule[b.w+1].arrSec-b.t) return true;
            const incoming=geometry.unfold(427), outgoing=geometry.unfold(21219);
            const enter=incoming.edges.findIndex(e=>e.wayId==='395582843');
            const leave=outgoing.edges.findIndex(e=>e.wayId==='395582824');
            if (enter<0 || leave<0) return true;
            const next=windowOn(b,b.w-1,incoming,enter);
            const clear=windowOn(a,a.w,outgoing,leave);
            return !next || !clear || !(next[0]>clear[1]+STEP);
          });
          if (reassign(a,keep,group,[427,21219],departed,clear)) count++;
          continue;
        }
        if (a.openingDwell && stationPair(a,group,startAt-simSec)) { count+=2; continue; }
        if (reassign(a,peers,group,null,departed)) { count++; continue; }
        // 瑞芳既有待避股與對向車共線。只有無歷史首開的柴油車，另一班同股
        // 較早進站、預計同秒離站，方可在四腳亭出發前改走第三月台。
        if (a.openingDwell && idsOf(a)[a.w-1]===1677 && idsOf(a)[a.w]===1693 &&
            isDiesel?.(a.tr) && a.t<=a.r.schedule[a.w-1].depSec && peers.some(b=>
              b.r.stops[b.w].stop!==false && idsOf(b)[b.w-1]===1677 && idsOf(b)[b.w]===1693 &&
              b.arr<a.arr && b.dep===a.dep && ruifangEntry(a,b)) &&
            reassign({...a,ruifangDiesel:true},peers,group,[21976,1698],departed)) { count++; continue; }
        if ((blocked || selectOnly) && (stopping
            ? followOnSiding(a,peers,group) : followQueue(a,peers,group))) count++;
      }
      // 始發車只在第一次顯示前選股。終到車在前站發車前也要檢查，不能只看有出站段的車。
      if (chooseTracks) for (const a of group) {
        const {tr,r,meta,w,arr,t}=a;
        // 回放只在第一次顯示前檢查始發車。既有的停站車不改股。
        if (onlyOrigin && tr!==onlyOrigin) continue;
        if (!live && (w!==0 || !replayOrigin(r))) continue;
        const last=w>0 && w===r.schedule.length-1, choose=last?sidings.terminal:sidings.origin;
        const first=last && arr>0 && observations?.get(String(tr.train));
        if (blocked && first?.lateApproach && first.day===tr._rday && first.status===2 && !seek && startAt==null &&
            first.stopIndex===(r.stopIndexes?.[w-2]??(w-2)) && t+first.delay*60===simSec &&
            reached.get(tr)?.at===simSec) {
          const move=hsinchuArrival(a,group,trains,wrap,shiftOf,formationLengthM,simSec,observations);
          if (move) { assign(a,move); meta.locked.add(w-1); count++; continue; }
        }
        const row=last && arr===0 && observations?.get(String(tr.train));
        // 北新竹兩路合流，終到車在最後一秒仍占股。先確認兩車車身交集，
        // 再從實際的北新竹出發股改選另一條已派車的新竹終到進路。
        const carried=last && arr===0 && !a.observed && w>=2 && idsOf(a)[w-2]===773 &&
          idsOf(a)[w-1]===808 && meta.names[w]==='tra_sched:新竹' && meta.names[w-1]==='tra_sched:北新竹' &&
          group.some(b=>b.tr!==tr && b.w===b.r.schedule.length-1 && b.arr>=0 && b.arr<=CLEAR &&
            idsOf(b)[b.w-2]===14191 && idsOf(b)[b.w-1]===808) && opening?.terminalCarry?.(tr);
        const carryEnd=carried && carried.idx===(r.stopIndexes?.[w-1]??(w-1)) && carried.delay>0 &&
          t+carried.delay*60===simSec && r.schedule[w].depSec===t;
        if (carryEnd && !a.past && !meta.locked.has(w) && tr._crowdV==null) {
          const move=hsinchuArrival(a,group,trains,wrap,shiftOf,formationLengthM,simSec,observations,true);
          if (move) { assign(a,move); meta.locked.add(w-1); count++; continue; }
        }
        const lateTerminal=!!row?.lateTerminal && row.day===tr._rday && row.status===2 &&
          row.stopIndex===(r.stopIndexes?.[w-1]??(w-1)) && !startAt && !seek && a.observed &&
          !a.past && t+row.delay*60===simSec && r.schedule[w].depSec===t;
        // 樹林北上始發車還沒起步。只限無歷史開頁時，已通過本站的同股車尚未清尾。
        const shulin=dryOpening && !last && w===0 && a.station && !a.past && arr<0 && a.dep>0 &&
          blocked && idsOf(a)[0]===20958 && idsOf(a)[1]===1354 && r.stops[0].stop!==false &&
          meta.names[0]==='tra_sched:樹林' && meta.names[1]==='tra_sched:浮洲';
        // 原點未報、表定始發當秒，對向終到車才首次補報。僅在兩車尚未呈現前選股。
        const firstOrigin=live && blocked && !seek && startAt==null && w===0 && arr===0 && a.dep===0 &&
          t===simSec && !blocked(tr) && r.stops[0].stop!==false && observations && !observations.has(String(tr.train)) &&
          !reached.has(tr) && sampleRoute && sampleRoute(tr,r,t-1,{wrap:(_,s)=>s})===null;
        if (!choose || (!last && w!==0) || !(arr>0 || lateTerminal || shulin || firstOrigin) || tr._crowdV!=null || meta.locked.has(w)) continue;
        const neighbor=last?w-1:1, k=last?w-1:0;
        if (meta.locked.has(neighbor) && (last || meta.names[0]!=='tra_sched:通霄') || r.cuts?.[k] || r.reversals.includes(neighbor)) continue;
        if (last && !lateTerminal) {
          const prev=r.schedule[w-1];
          if (prev.depSec<=t || prev.arrSec-t>PLAN_AHEAD || (prev.arrSec<=t && prev.depSec-t>PLAN_AHEAD)) continue;
        } else if (!last && !shulin && !firstOrigin && (arr>PLAN_AHEAD || r.schedule[0].arrSec<=simSec)) continue;
        const peers=group.filter(b=>b.tr!==tr && (gap(a,b)<=CLEAR || close(a,b,true)));
        const here=(lateTerminal || shulin || firstOrigin) && sampleRoute?.(tr,r,t,{wrap:(_,s)=>s});
        if (firstOrigin && !peers.some(b=>{
          const o=observations.get(String(b.tr.train));
          return b.w>0 && b.w===b.r.schedule.length-1 && b.arr>0 && b.arr<=CLEAR &&
            b.observed && !b.past && b.tr._crowdV==null && b.tr._rday===tr._rday && b.meta.names[b.w-1]===meta.names[1] &&
            o?.lateTerminal && !o.repeated && !o.anchored && o.stopIndex===(b.r.stopIndexes?.[b.w-1]??(b.w-1)) &&
            b.t+o.delay*60===simSec && reached.get(b.tr)?.at===simSec &&
            trainsTouch(here,sampleRoute(b.tr,b.r,b.t,{wrap:(_,s)=>s}),meta.half,b.meta.half);
        })) continue;
        if (shulin && !peers.some(b=>b.observed && !b.past && b.upstream && b.r.stops[b.w].stop===false &&
            idsOf(b)[b.w-1]===20957 && idsOf(b)[b.w]===20958 && b.dep<0 &&
            trainsTouch(here,sampleRoute?.(b.tr,b.r,b.t,{wrap:(_,s)=>s}),meta.half,b.meta.half))) continue;
        // 千甲線來車在北新竹尚未出發時即可選用既有的第三月台進路。
        // 兩班表定到離時間雖有間隔，前車準備離站時，終到車車頭可能已進月台。
        const branch=last && blocked && w>=2 && idsOf(a)[w-2]===14191 && idsOf(a)[w-1]===808 &&
          meta.names[w-2]==='tra_sched:千甲' && meta.names[w-1]==='tra_sched:北新竹' &&
          meta.names[w]==='tra_sched:新竹' && !lateTerminal;
        const atDeparture=b=>branch && b.dep>0 && b.dep<a.arr && b.dep>=a.arr-CLEAR &&
          b.r.stops[b.w].stop!==false && idsOf(b)[b.w]===1 &&
          trainsTouch(sampleRoute?.(tr,r,t+b.dep,{wrap:(_,s)=>s}),
            sampleRoute?.(b.tr,b.r,b.t+b.dep,{wrap:(_,s)=>s}),meta.half,b.meta.half);
        if (!peers.some(b=>lateTerminal ? trainsTouch(here,sampleRoute?.(b.tr,b.r,b.t,{wrap:(_,s)=>s}),meta.half,b.meta.half)
              : close(a,b) || atDeparture(b))) continue;
        if (!live) {
          const first=geometry.unfold(idsOf(a)[0]);
          if (!peers.some(b=>{
            // 新豐的通過車仍在消化閉塞等待。始發前最後一輪才依當前車鐘預估
            // 同向車在停點的車身範圍。有重疊才試用另一條已派過車的月台股。
            if (replayOrigin(r)===1621 && blocked && arr<=STEP && b.w>0 &&
                idsOf(b)[b.w]===idsOf(a)[0] && b.r.stops[b.w].stop===false) {
              const p=sample(b.tr,b.t+arr,{wrap:(_,s)=>s});
              const mark=p?.route?.offsets?.[b.w-b.r.routeFrom];
              return Number.isFinite(mark) && Math.abs(p.chainageM-mark)<meta.half+b.meta.half;
            }
            if (b.arr>arr || (!b.w && b.arr>=arr) || b.dep<=arr ||
                !b.r.stops[b.w].stop || idsOf(b)[b.w]==null) return false;
            const other=geometry.unfold(idsOf(b)[b.w]);
            return first.nodeIds[0]===other.nodeIds[0] && first.edges[0].edgeId===other.edges[0].edgeId;
          })) continue;
        }
        const {avoidNodes,avoidRes}=occupied(peers);
        const alternate=!last && !firstOrigin && blocked && idsOf(a)[0]===1669 &&
          sidings.body(null,1669,meta.half).some(e=>avoidRes.has(e)) && baduOrigin(a,stations,isDiesel);
        if (alternate) {
          assign(a,alternate);
          meta.locked.add(1); meta.locked.add(2);
          count++;
          continue;
        }
        const prefix=incomingPrefixM(a);
        if (!Number.isFinite(prefix)) continue;
        const pick=(peers,{avoidRes,avoidNodes})=>choose({lateTerminal,shulin,firstOrigin,ids:idsOf(a),names:meta.names,half:meta.half,arr,avoidRes,avoidNodes,guarded:!!blocked,
          clearExit:(path,j)=>clearDuringMove(a,0,path,j,group.filter(b=>b.tr!==tr),shulin),
          accept:(i,id)=>{
            const path=geometry.unfold(id);
            if (!sameEnd(geometry.unfold(idsOf(a)[i]),path,prefix,!last)) return false;
            const res=new Set(path.edges.map(e=>e.resource));
            return !peers.some(b=>sidings.body(idsOf(b)[b.w-1],idsOf(b)[b.w],b.meta.half).some(e=>res.has(e)));
          }});
        let move=pick(peers,{avoidRes,avoidNodes});
        if (!move && live && !last && !firstOrigin && blocked) {
          const pair=shulinPair(a,peers,group,pick);
          if (pair) { assign(pair.b,{ids:pair.ids}); count++; move=pair.move; }
        }
        if (!move || (!live && move.ids[0]!==replayOrigin(r))) continue;
        if (lateTerminal || shulin || firstOrigin) {
          // 連同起訖端車身的延伸一併試排。檢查已離開本站預測時窗但還沒清尾的第三車。
          const trial={...r,activeRoute:null,plan:{...r.plan,pathIds:move.ids}};
          const p=sampleRoute(tr,trial,t,{wrap:(_,s)=>s});
          if (!p?.route || trains.some(b=>b!==tr && b.sys==='tra_sched' && !b.loop &&
              trainsTouch(p,sampleRoute(b,record(b),simSec-shiftOf(b),{wrap}),meta.half,
                (formationLengthM?.(b)||lengthOf(b))/2))) continue;
        }
        if (!live) selectedOrigins.add(r);
        assign(a,move);
        count++;
      }
      if (live && !selectOnly) for (const a of group) {
        if (a.past || a.tr._crowdV!=null || a.dep < -60 || a.dep > STEP+2) continue;
        // 要讓的那班已被實體占用擋住時，不讓兩車互相等候。共軌入口仍會逐幀檢查。
        if (group.some(b=>b.tr!==a.tr && !blocked?.(b.tr) && shouldWait(a,b,group))) waiting.set(a.tr,simSec-shiftOf(a.tr)+a.dep);
      }
    }
    return count;
  }
  // 首次開頁與跳時可能先取樣再進入主迴圈。只對還沒有取過實體位置的始發車，
  // 用出發前一秒的站場資料檢查一次。其他列車只提供占用資訊。
  planStationTracks.originReserved=tr=>!!reservedOrigins.get(tr);
  planStationTracks.prepareOrigin=(tr,trains,t,simSec,formationLengthM,blocked)=>{
    if (t!==simSec || !trains || tr._crowdV!=null) return;
    const r=record(tr);
    if (!r || r.activeRoute || r.routeFrom!=null || !replayOrigin(r) || info.get(r)?.locked.has(0)) return;
    const start=r.schedule[0].arrSec;
    if (t<start || t>=r.schedule[0].depSec+CLEAR || !trains.includes(tr)) return;
    const draft={...r};
    const plan=createStationTrackPlanner({record:v=>v===tr?draft:record(v),geometry,sidings,sample,sampleRoute,lengthOf,progress,onlyOrigin:tr});
    plan(trains,start-1,()=>0,false,defaultWrap,formationLengthM,null,blocked,null);
    if (draft.plan.pathIds[0]!==replayOrigin(r)) return;
    selectedOrigins.add(r);
    assign({r,tr,meta:metadata(tr,r,formationLengthM),w:0},{ids:draft.plan.pathIds});
  };
  return planStationTracks;
}
