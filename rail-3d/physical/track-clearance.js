// 只在兩條實體路徑的共用部分檢查車身。里程一律沿列車方向遞增，
// 因此 B 反向時記錄的是 B 自己的入口，不能拿 A 的出口直接相減。
const indexes = new WeakMap(), intersections = new WeakMap();
export function commonRuns(a,b) {
  let cache = intersections.get(a);
  if (!cache) intersections.set(a,cache=new WeakMap());
  if (cache.has(b)) return cache.get(b);
  let lookup = indexes.get(b);
  if (!lookup) {
    indexes.set(b,lookup=new Map());
    b.edges.forEach((e,j)=>lookup.set(e.edgeId,j));
  }
  const out=[], da=a.path.d, db=b.path.d;
  let run, prev;
  for (let i=0;i<a.edges.length;i++) {
    const e=a.edges[i], j=lookup.get(e.edgeId);
    if (j==null) { run=null; continue; }
    const f=b.edges[j], same=(e.b>e.a)===(f.b>f.a);
    if (!run || run.same!==same || j!==prev+(same?1:-1)) {
      run={a:da[i], b:db[j], endA:da[i+1], endB:db[j+1], same};
      out.push(run);
    } else {
      run.endA=da[i+1];
      if (same) run.endB=db[j+1]; else run.b=db[j];
    }
    prev=j;
  }
  cache.set(b,out);
  return out;
}

// 交會時只有尚未進入共用軌段的車可以讓路。若兩車都已深入單線，
// 原地卡住並不能讓對方離開，照舊保留實際模型位置。
// 長單線的另一端可能在數公里外。用沿線距離限制入口檢查，緯經度只負責粗篩。
// 同向近距離跟車仍採原範圍，不把遠處的合流點當成擋在眼前的車。
const BUFFER_M=8, THROAT_M=35, SINGLE_M=15000;
// 新加入的用戶可能同時看到兩車已深入同一段單線。只有尚未錯身的對向車、
// 或已有車身交集的同向車需要查進路歷史。相鄰平行股道和分岔外不列入。
export function initialContacts(roster,position,lengthOf,observed,prior) {
  const actors=[], contacts=new Set();
  for (const tr of roster) {
    if (tr.sys!=='tra_sched' || tr.loop) continue;
    const p=position(tr);
    if (!p?.physical) continue;
    const h=lengthOf(tr)/2;
    for (const b of actors) {
      if (Math.abs(p.lat-b.p.lat)>SINGLE_M/80000 || Math.abs(p.lon-b.p.lon)>SINGLE_M/80000) continue;
      for (const run of commonRuns(p.route,b.p.route)) {
        const x=p.chainageM-run.a, y=b.p.chainageM-run.b, len=run.endA-run.a;
        if (x+h<=0 || y+b.h<=0 || x-h>=len || y-b.h>=len) continue;
        if (run.same ? Math.abs(x-y)>=h+b.h : x+y>=len+h+b.h) continue;
        contacts.add(tr); contacts.add(b.tr);
        break;
      }
    }
    actors.push({tr,p,h});
  }
  // 單線兩端已各有一車，還要核對正在出清的前一班。只納入同一站間、
  // 同向較早離站，且車尾仍占道岔的前車。首開時用當輪及上一輪的實報查證。
  if (contacts.size===2 && observed && prior) {
    const pair=actors.filter(a=>contacts.has(a.tr));
    const report=a=>{
      const t=a.tr, i=a.p.stopIndex, r=observed.get(String(t.train));
      if (!r || !r.day || !r.sta || r.day!==t._rday || t._crowdV!=null || t.stops._prevNight ||
          a.p.dwell || r.status!==2 || r.stopIndex!==i || r.eventSec!==t.stops[i]?.depSec ||
          !Number.isInteger(r.delay) || !(r.elapsedSec>=0) || !t.stops[i+1]) return;
      const rows=prior.filter(x=>String(x.no)===String(t.train));
      if (rows.length!==1 || rows[0].sta!==r.sta || rows[0].status!==2) return;
      return {from:t.stops[i].name,to:t.stops[i+1].name,station:r.sta,day:r.day,
        elapsed:r.elapsedSec,change:r.delay-rows[0].delay};
    };
    for (const a of pair) {
      const b=pair.find(x=>x!==a), u=report(a), v=report(b);
      if (!u || !v || u.day!==v.day || u.from!==v.to || u.to!==v.from || u.change!==1 ||
          v.change!==0 || !(v.elapsed>u.elapsed) || a.tr.stops[a.p.stopIndex].stop===false) continue;
      const run=commonRuns(a.p.route,b.p.route).find(r=>!r.same &&
        a.p.chainageM+a.h>r.a && b.p.chainageM+b.h>r.b &&
        a.p.chainageM-r.a+b.p.chainageM-r.b<r.endA-r.a);
      if (!run) continue;
      for (const c of actors) {
        if (contacts.has(c.tr) || Math.abs(c.p.lat-a.p.lat)>.03 || Math.abs(c.p.lon-a.p.lon)>.03) continue;
        const w=report(c);
        if (!w || w.day!==u.day || w.station!==v.station || w.change!==0 || w.from!==v.from ||
            w.to!==v.to || w.elapsed<=v.elapsed) continue;
        if (commonRuns(a.p.route,c.p.route).some(r=>!r.same && r.a<=run.a &&
            c.p.chainageM+c.h>r.b && c.p.chainageM-c.h<r.endB &&
            c.p.chainageM-c.h>=r.endB-(run.a-r.a)-2*c.h-THROAT_M &&
            a.p.chainageM-r.a+c.p.chainageM-r.b>=r.endA-r.a+a.h+c.h)) contacts.add(c.tr);
      }
    }
  }
  return contacts;
}

// 來源時間和實際收到的時間都必須連續。當輪可能來自快取，不能以開頁時間代替首次取得時間。
export function openingFrames(d,now) {
  if (!Array.isArray(d?.recent) || (d.brief===true ? d.recent.length<1 || d.recent.length>=5 : d.recent.length<5 || d.recent.length>60) || !Number.isFinite(now) ||
      !Number.isFinite(d.srv) || now<d.srv ||
      !(d.srv>=d.receivedMs && d.srv-d.receivedMs<=90000) ||
      !(now>=d.receivedMs && now-d.receivedMs<=90000)) return null;
  const day=ms=>Math.floor((ms+28800000)/86400000), frames=[...d.recent,d];
  const next=(a,b)=>b-a>=30000 && b-a<=90000;
  let prev, prior;
  for (const f of frames) {
    const at=Date.parse(f?.at), ms=f?.receivedMs;
    if (!Number.isFinite(ms) || day(at)!==day(now) || day(ms)!==day(now) ||
        ms<at || ms-at>150000 || !Array.isArray(f.trains) || !f.trains.length ||
        prev!=null && (!next(prev,ms) || !next(prior,at))) return null;
    prev=ms; prior=at;
  }
  return frames;
}
// 同一組路徑可能因快取淘汰而重新展開，識別碼包含有向路徑及兩端延伸長度。
const sameRoute=v=>v.lastPath===v.p.route.path || v.lastRouteId!=null && v.lastRouteId===v.p.route.id;
// 站前、站後的局部里程會重設。只有前一幀車心確實在同一有向軌段，才換算到新里程。
function priorCenter(v) {
  if (!v.continuous) return NaN;
  if (sameRoute(v)) return v.lastS;
  if (!v.lastRoute) return NaN;
  for (const r of commonRuns(v.lastRoute,v.p.route)) {
    if (r.same && v.lastS>=r.a && v.lastS<=r.endA) return r.b+(v.lastS-r.a);
  }
  return NaN;
}
// 兩車都尚未進入匯流段，且同一幀都要進入時，以已收到的下游站序裁決。
// 兩班從現在起到較遠回報站必須逐站相同，不能比較跨支線或折返的里程。
function reportedOrder(a,b,obs) {
  if (!obs || a.pinned || b.pinned || a.tr.sys!=='tra_sched' || b.tr.sys!=='tra_sched') return 0;
  const ta=a.tr,tb=b.tr,i=a.p.stopIndex,j=b.p.stopIndex;
  const ra=obs.get(String(ta.train)),rb=obs.get(String(tb.train));
  if (!ta._rday || ta._rday!==tb._rday || ra?.day!==ta._rday || rb?.day!==tb._rday ||
      ra.status!==2 || rb.status!==2 || !Number.isInteger(ra.stopIndex) || !Number.isInteger(rb.stopIndex)) return 0;
  const x=ra.stopIndex-i,y=rb.stopIndex-j;
  if (!(x>0 && y>0) || x===y) return 0;
  const seen=new Set();
  for (let k=0;k<=Math.max(x,y);k++) {
    const name=ta.stops[i+k]?.name;
    if (!name || name!==tb.stops[j+k]?.name || seen.has(name)) return 0;
    seen.add(name);
  }
  return x-y;
}
export function limits(a,b,run,obs) {
  const x=a.s-run.a, y=b.s-run.b;
  const ax=a.s-a.half-run.endA, by=b.s-b.half-run.endB;
  if (ax>=THROAT_M || by>=THROAT_M) return;
  if (run.same) {
    // 原訂在這一站讓快車先過。若快車已在站內或接近匯流點，
    // 讓尚未駛出側線的車等它通過，避免反過來在正線扣住快車。
    // 長編組的車頭可能已越過合流點，車心卻還在側線。已進入的車不能倒退待避。
    const yields=(u,v,d,entry)=>d<0 && d>-1800 && u.tr.stops[u.p.stopIndex]?._ttYield?.by.includes(v.tr) &&
      !(priorCenter(u)+u.half>entry);
    if (x<0 && x>=y && yields(a,b,y,run.a)) return [a,run.a-a.half-THROAT_M];
    if (y<0 && y>=x && yields(b,a,x,run.b)) return [b,run.b-b.half-THROAT_M];
    // 不同長度的列車在道岔匯流，車心較靠後的長車可能已先進入正線。
    // 換段後仍以先越過入口的車頭優先。只有兩車上幀都確定在入口外，才可按實報排序。
    if (x<a.half && y<b.half) {
      const prevA=priorCenter(a)+a.half-run.a,prevB=priorCenter(b)+b.half-run.b;
      const wasA=prevA>0,wasB=prevB>0;
      const nx=x+a.half,ny=y+b.half;
      const order=prevA<=0 && prevB<=0 && nx>0 && ny>0 ? reportedOrder(a,b,obs) : 0;
      if (wasA!==wasB || order || nx!==ny) {
        const leadA=wasA!==wasB ? wasA : order ? order>0 : nx>ny;
        return leadA ? [b,run.b-b.half-BUFFER_M] : [a,run.a-a.half-BUFFER_M];
      }
    }
    // 已同股跟車時，追趕的一幀可能預計衝過前車。以兩車上幀實際占用次序決定誰減速。
    if (x>=0 && y>=0 && a.s<=run.endA && b.s<=run.endB) {
      const px=priorCenter(a)-run.a, py=priorCenter(b)-run.b;
      if (px>=0 && py>=0 && px<=x && py<=y) {
        if (px+a.half<=py-b.half && x>=y) return [a,run.a+y-b.half-a.half-BUFFER_M];
        if (py+b.half<=px-a.half && y>=x) return [b,run.b+x-a.half-b.half-BUFFER_M];
      }
    }
    if (x<y) return [a,run.a+Math.max(0,y-b.half)-a.half-BUFFER_M];
    return [b,run.b+Math.max(0,x-a.half)-b.half-BUFFER_M];
  }
  const noseA=x+a.half, noseB=y+b.half;
  if (Math.max(noseA,noseB)<0) return;
  // 一幀可能跨過整個道岔保護區。用上一幀實際放行的車頭鎖定先進者，
  // 另一班更新誤點或追趕時，不能僅憑本幀車頭更深入就交換路權。
  // 對向車跨站時也要換算里程，不能因局部路徑換段就解除單線入口保護。
  const prevNose=(v,d)=>priorCenter(v)+v.half-d;
  const u=prevNose(a,run.a), v=prevNose(b,run.b);
  if (Number.isFinite(u) && Number.isFinite(v) && Math.min(u,v)<=0) {
    const entered=(old,now)=>old>0 ? -1 : now<=0 ? Infinity : -old/(now-old);
    if (entered(u,noseA)!==entered(v,noseB))
      return entered(u,noseA)<entered(v,noseB) ? [b,run.b-b.half-THROAT_M] : [a,run.a-a.half-THROAT_M];
  } else if (Math.min(noseA,noseB)>THROAT_M) return;
  if (noseA<noseB) return [a,run.a-a.half-THROAT_M];
  return [b,run.b-b.half-THROAT_M];
}

export function createTrackClearance() {
  const lengths=new WeakMap(), clocks=new WeakMap();
  // 每兩秒更新附近車對。排序後只比緯度帶內的車，不兩兩掃描全日名冊。
  let checked=-Infinity, pairs=[];
  const active=new Map();
  function protect(groups, now, dt, delayOf, posAt, lengthOf, holds, previous, capped, cap, live=false, waiting, observations) {
    active.clear();
    if (dt>4 || dt<0) { checked=-Infinity; pairs=[]; return; }
    const rebuild=dt===0 || now-checked>=2 || now<checked;
    const actors=[];
    for (const group of groups.values()) for (const it of group) {
      const {tr,key}=it;
      if (tr.loop) continue;
      let a=clocks.get(tr);
      if (!a) clocks.set(tr,a={tr,key});
      const raw=now-delayOf(tr);
      const day=a.at-now>86395 ? 86400 : 0;
      a.lastRoute=a.p?.route;
      a.heldBefore=it.h;
      a.lastPath=a.p?.route?.path;
      a.lastRouteId=a.p?.route?.id;
      a.lastS=a.p?.chainageM;
      a.prev=a.time-day; a.continuous=Math.abs(a.at-day-now+dt)<1e-6 && dt>0;
      a.at=now; a.pinned=it.pinned || tr._crowdV!=null; a.raw=raw; a.time=raw-(holds.get(key)||0); a.p=null;
      // TDX 已把這一幀放慢時，不能再把同一秒全扣一次，否則前車會倒退撞上後車。
      // 僅回收重複計算的閉塞秒數，原始誤點及明確的月台回報不動。
      if (live && !a.pinned && a.continuous && a.time<a.prev && a.time<raw) {
        a.time=Math.min(raw,a.prev);
        if (a.time<raw) holds.set(key,raw-a.time); else holds.delete(key);
        a.p=posAt(tr,a.time);
        if (a.p) previous.set(key,a.p);
      }
      const departure=live && !a.pinned ? waiting?.get(tr) : undefined;
      if (a.time>departure && a.continuous && a.time>a.prev && (a.prev<=departure || it.h>0 && a.yielded===departure)) {
        // 只要合流排序仍要求待避就留在月台。離站由下一次進路判定放行。
        const wait=raw-Math.max(departure,a.prev);
        active.set(key,'departure');
        a.yielded=departure;
        a.time=raw-wait;
        a.p=posAt(tr,a.time);
        holds.set(key,wait);
        if (a.p) previous.set(key,a.p);
        if (wait>=cap) capped.add(key);
      } else a.yielded=null;
      if (rebuild) {
        a.p??=posAt(tr,a.time);
        if (a.p?.physical) actors.push(a);
      }
    }
    if (rebuild) {
      checked=now; pairs=[];
      actors.sort((a,b)=>a.p.lat-b.p.lat);
      for (let i=0;i<actors.length;i++) for (let j=i+1;j<actors.length;j++) {
        const a=actors[i], b=actors[j];
        const dy=b.p.lat-a.p.lat,dx=Math.abs(a.p.lon-b.p.lon);
        if (dy>SINGLE_M/80000) break;
        if (dx>SINGLE_M/80000) continue;
        const close=dy<.028 && dx<.031;
        if (close || commonRuns(a.p.route,b.p.route).some(run=>!run.same)) pairs.push([a,b,close]);
      }
    }
    if (!(dt>0 && dt<=4)) return;
    function locate(a) {
      if (a.at!==now) return false;
      if (a.p==null) a.p=posAt(a.tr,a.time);
      if (!a.p?.physical) return false;
      a.s=a.p.chainageM;
      if (!lengths.has(a.tr)) lengths.set(a.tr,(lengthOf(a.tr)||200)/2);
      a.half=lengths.get(a.tr);
      return true;
    }
    // 中間一列被前車擋住後，後面的車不能沿用它原先預計移到的位置。
    // 只重算受牽連的車對。每輪上界只會減小，最遠傳到本幀最後一列。
    let changed;
    for (let pass=0;pass<=pairs.length;pass++) {
      const moved=new Set();
      for (const [a,b,close] of pairs) {
        if (changed && !changed.has(a) && !changed.has(b)) continue;
        if (!locate(a) || !locate(b)) continue;
        for (const run of commonRuns(a.p.route,b.p.route)) {
          if (!close && (run.same || run.endA-a.s>SINGLE_M && run.endB-b.s>SINGLE_M)) continue;
          // 仍在分流股道時，不因取回舊保護秒而搶在已有下游實報的前車之前合流。
          // 兩車都進入既有 35m 岔前區且尚未佔用共用段，才限制額外追趕，正常走時和原先等待秒數不變。
          if (run.same && live && observations && a.continuous && b.continuous &&
              a.s+a.half<=run.a && a.s+a.half>run.a-THROAT_M &&
              b.s+b.half<=run.b && b.s+b.half>run.b-THROAT_M &&
              sameRoute(a) && sameRoute(b) && a.s>a.lastS && b.s>b.lastS) {
            const order=reportedOrder(a,b,observations);
            const f=order>0 ? b : a, t=f.raw-f.heldBefore;
            if (order && t>=f.prev && t<f.time-1e-7) {
              const p=posAt(f.tr,t);
              if (p?.physical && p.route.path===f.p.route.path && p.chainageM>=f.lastS && p.chainageM<f.s) {
                moved.add(f);
                f.time=t; f.s=p.chainageM; f.p=p;
                previous.set(f.key,p);
                holds.set(f.key,f.heldBefore);
                break;
              }
            }
          }
          const hit=limits(a,b,run,live ? observations : null);
          if (!hit) continue;
          const [f,bound]=hit;
          if (f.pinned || f.s<=bound || !f.continuous || f.time<=f.prev) continue;
          const lead=f===a?b:a;
          // 另一班仍在分離的支線或已清尾時只有預估風險。只有同一段軌道仍被占用，
          // 才能超過預估等待範圍，避免兩個待避點互相等候。
          const entry=lead===a?run.a:run.b, exit=lead===a?run.endA:run.endB;
          const occupied=lead.s+lead.half>entry && lead.s-lead.half<exit;
          // 只比較本幀可走的距離。已停留多久與前車是否清尾無關。
          const path=f.p.route.path;
          const safe=t=>{
            const p=posAt(f.tr,t);
            if (!p?.physical) return false;
            const s=p.route.path===path ? p.chainageM : path.locate([p.lon,p.lat])?.s;
            return s<=bound;
          };
          let lo=occupied?f.prev:Math.max(f.prev,f.raw-cap), hi=f.time;
          if (lo>=hi) continue;
          if (!safe(lo)) {
            // 前一幀可能尚在安全範圍內，但不足以額外預留車距。先保住車身不交疊。
            const p=posAt(f.tr,lo);
            if (!occupied || !p?.physical || p.route.path!==path ||
                p.chainageM>Math.max(bound+(run.same?BUFFER_M:THROAT_M),
                  (f===a?run.a:run.b)-f.half)+1e-5) continue;
            hi=lo;
          }
          for (let k=0;k<10 && lo<hi;k++) {
            const mid=(lo+hi)/2;
            if (safe(mid)) lo=mid; else hi=mid;
          }
          const p=posAt(f.tr,lo);
          if (!p?.physical) continue;
          // 不在已經停妥的車上空扣時間；同一停站內兩個時刻沒有任何位移。
          if (p.dwell && f.p.dwell && p.stopIndex===f.p.stopIndex) continue;
          moved.add(f);
          f.time=lo; f.s=p.chainageM; f.p=p;
          previous.set(f.key,p); holds.set(f.key,f.raw-lo);
          if (occupied) active.set(f.key,lead.key);
          if (f.raw-lo>=cap) capped.add(f.key);
          break;
        }
      }
      if (!moved.size) break;
      changed=moved;
    }
  }
  // 限速只約束位移，無法防止把整段停站時間一次抵掉。回收先到月台，
  // 下一幀才可消化站內剩餘時間，上限是原本已等的秒數。用上一幀套用
  // 清尾保護後的時刻，避免把新一輪誤點或相鄰的通過站算成已經停過。
  protect.recoveryFloor=(tr,now,dt,raw,held,next,wrap,minStop=0)=>{
    const a=clocks.get(tr);
    if (!a || a.pinned || !(dt>0 && dt<=4 && next<held)) return next;
    const day=a.at-now>86395 ? 86400 : 0;
    if (Math.abs(a.at-day-now+dt)>1e-6) return next;
    const stops=tr.stops, prev=wrap(stops,a.time-day,0);
    const base=raw+(prev-(a.time-day));
    if (!(base-next>prev)) return next;
    for (const s of stops) {
      if (s.arrSec>=base-next) break;
      if (s.stop===false || !(s.depSec>s.arrSec) || s.depSec<=prev) continue;
      // 非即時回放留短暫停站，讓跟車時可看見列車停靠。
      let bound=s.depSec;
      if (prev<s.arrSec) bound=s.arrSec;
      else if (prev<s.arrSec+minStop) bound=Math.min(prev+dt,s.depSec);
      return Math.min(held,Math.max(next,base-bound));
    }
    return next;
  };
  // TDX 大幅更正可能把行駛中的車直接倒回另一列車身內。核對上一幀實際
  // 車身投影，只判定是否允許瞬時校正。若重疊，仍用既有速率追蹤原始目標。
  protect.occupiedAt=(tr,pos,now,roster,posAt,lengthOf)=>{
    if (!pos?.physical) return false;
    const self=clocks.get(tr);
    if (!self || now-self.at<0 || now-self.at>4) return false;
    const half=(lengthOf(tr)||200)/2;
    for (const other of roster) {
      if (other===tr) continue;
      const prev=clocks.get(other);
      if (!prev || prev.at!==self.at) continue;
      const p=prev.p??posAt(other,prev.time);
      if (!p?.physical || Math.abs(p.lat-pos.lat)>.01 || Math.abs(p.lon-pos.lon)>.01) continue;
      const rear=(lengthOf(other)||200)/2;
      for (const run of commonRuns(pos.route,p.route)) {
        const x=pos.chainageM-run.a;
        const y=run.same ? p.chainageM-run.b : run.endB-p.chainageM;
        if (Math.max(0,x-half,y-rear)<Math.min(run.endA-run.a,x+half,y+rear)) return true;
      }
    }
    return false;
  };
  // 上一幀同股且不同股道匯入，後車現已報下游，前車卻仍連續報上游。
  // 這種校正只撤消多算的車距等待，既有路徑、官方誤點和停站都不改。
  protect.deferredAnchors=new WeakMap();
  protect.canReanchor=(tr,pos,now,roster,posAt,lengthOf,observations,current,openingBlocked,follow=false,retry=false,pass=false)=>{
    const self=clocks.get(tr), obs=observations.get(String(tr.train));
    if (!pos?.physical || !self || self.pinned || !(now>self.at && now-self.at<=4) ||
        !(obs?.advance || retry && obs?.repeated) || pos.stopIndex!==obs.stopIndex) return false;
    const old=self.p??posAt(tr,self.time), owner=active.get(self.key);
    if (!old?.physical || !owner || owner==='departure') return false;
    const other=roster.find(t=>clocks.get(t)?.key===owner), prev=other && clocks.get(other);
    if (!prev || prev.at!==self.at || prev.pinned || other._crowdV!=null ||
        other.sys!=='tra_sched' || other._rday!==obs.day) return false;
    const p=prev.p??posAt(other,prev.time);
    if (!p?.physical) return false;
    const ahead=observations.get(String(other.train)), i=old.stopIndex, n=obs.stopIndex-i;
    // 前車已到下一站月台而後車仍在進站端時，兩車的站序基準相差一站。
    // 只在前後兩站都同名、前車續報前站且本車已報更下游時，才以共同前站比較。
    if (follow) {
      const a=tr.stops[i], through=tr.stops[i+2], b=other.stops[p.stopIndex-1], next=other.stops[p.stopIndex+1];
      const stamp=obs.eventSec+obs.delay*60+obs.elapsedSec;
      if (n!==2 || p.dwell || old.dwell || pos.dwell || tr.stops._prevNight || other.stops._prevNight ||
          !a?.stop || !b?.stop || a._plannedDwell || b._plannedDwell ||
          through?.stop!==false || through._plannedDwell || !next?.stop || next._plannedDwell ||
          !other.stops[p.stopIndex]?.stop || tr.stops[i+1]?.stop!==false ||
          obs.status!==2 || !obs.sta || !obs.anchored || obs.eventSec!==through.depSec ||
          !(obs.elapsedSec>0 && obs.elapsedSec<=180 && stamp<=now && now-stamp<=150) ||
          !ahead?.steadyClock || !ahead.advancingDelay || ahead.advance || ahead.anchored || !ahead.sta ||
          ahead.sta===obs.sta || ahead.eventSec!==b.depSec || !(ahead.elapsedSec>=0 && ahead.elapsedSec<=90) ||
          stamp!==ahead.eventSec+ahead.delay*60+ahead.elapsedSec || !ahead.delay ||
          active.has(prev.key) || prev.time!==prev.raw) return false;
    }
    const aligned=(p.dwell || follow) && !old.dwell && p.stopIndex>0 && ahead?.stopIndex===p.stopIndex-1 &&
      other.stops[p.stopIndex-1]?.name===tr.stops[i]?.name && other.stops[p.stopIndex]?.name===tr.stops[i+1]?.name;
    const j=aligned ? p.stopIndex-1 : p.stopIndex;
    if (aligned && n<=1 || follow && !aligned) return false;
    if (ahead?.day!==obs.day || ahead.status!==2 || !Number.isInteger(ahead.stopIndex) ||
        n<1 || ahead.stopIndex>=j+n || !ahead.repeated || ahead.elapsedSec==null ||
        !(ahead.eventSec+ahead.elapsedSec<other.stops[j+n]?.arrSec)) return false;
    const seen=new Set();
    for (let offset=0;offset<=n;offset++) {
      const name=tr.stops[i+offset]?.name;
      if (offset>0 && offset<n && tr.stops[i+offset].stop!==false) return false;
      if (!name || name!==other.stops[j+offset]?.name || seen.has(name)) return false;
      seen.add(name);
    }
    const half=(lengthOf(tr)||200)/2, rear=(lengthOf(other)||200)/2;
    const runs=commonRuns(old.route,p.route);
    const merged=runs.some(r=>{
      const a=old.chainageM-r.a, b=p.chainageM-r.b;
      if (!r.same || !(a<b && a+half>0 && b-rear<r.endB-r.b)) return false;
      const u=old.route.path.d.indexOf(r.a), v=p.route.path.d.indexOf(r.b);
      if (u<=0 || v<=0) return false;
      const from=old.route.nodeIds[u-1], via=old.route.nodeIds[u], branch=p.route.nodeIds[v-1];
      if (follow) {
        // 之前兩股在本站匯入，第二個下游站必須再分股。每一股須能容納完整
        // 編組及兩端道岔距離，且落點已經離開再次合流的入口。
        const node=(t,k)=>{
          const q=posAt(t,t.stops[k].arrSec);
          if (!q?.physical) return;
          const index=q.route.path.d.findIndex(d=>Math.abs(d-q.chainageM)<.01);
          return q.route.nodeIds[index];
        };
        const left=node(tr,i+2),right=node(other,j+2);
        if (!left || !right || left===right || [left,right].some(n=>String(n).startsWith('estimated:'))) return false;
        const x=old.route.path.d[old.route.nodeIds.indexOf(left)], y=p.route.path.d[p.route.nodeIds.indexOf(right)];
        const z=pos.route.path.d[pos.route.nodeIds.indexOf(left)];
        if (!(old.chainageM-half>r.a && p.chainageM+rear<r.endB &&
            x-r.endA>half+THROAT_M && y-r.endB>rear+THROAT_M &&
            runs.some(d=>d.same && d.a-x>half+THROAT_M && d.b-y>rear+THROAT_M &&
              old.route.nodeIds[old.route.path.d.indexOf(d.a)]===p.route.nodeIds[p.route.path.d.indexOf(d.b)] &&
              x+pos.chainageM-z>d.a+half+THROAT_M && x+pos.chainageM-z<d.endA))) return false;
      }
      return via===p.route.nodeIds[v] && from!==branch &&
        [from,via,branch].every(id=>id!=null && !String(id).startsWith('estimated:'));
    });
    // 前一站兩班同股，當輪實報已到兩站後的通過點。必須有實際派出的
    // 分流、合流和完整待避長度，且更正落點已清尾，才能撤銷多算的等待。
    function separatedAhead() {
      const stamp=obs.eventSec+obs.delay*60+obs.elapsedSec;
      if (!pass || retry || n!==2 || follow || aligned || old.dwell || p.dwell || pos.dwell || obs.status!==2 ||
          tr.stops._prevNight || other.stops._prevNight || !obs.anchored || obs.sta!=='4100' ||
          !(obs.elapsedSec>0 && obs.elapsedSec<=120 && stamp<=now && now-stamp<=90) ||
          tr.stops[i+2].stop!==false || tr.stops[i+2].depSec!==obs.eventSec ||
          !tr.stops[i].stop || !other.stops[j].stop || !other.stops[j+1].stop ||
          !other.stops[j+2].stop || other.stops[j+2]._plannedDwell ||
          other.stops[j+2].depSec-other.stops[j+2].arrSec<240 ||
          ahead.sta!=='4080' || ahead.stopIndex!==j || ahead.eventSec!==other.stops[j].depSec ||
          active.has(prev.key) || prev.time!==prev.raw || ahead.advance || ahead.anchored ||
          !(ahead.delay>0 && ahead.elapsedSec>=0 && ahead.elapsedSec<=90) ||
          stamp!==ahead.eventSec+ahead.delay*60+ahead.elapsedSec ||
          !runs.some(r=>r.same && old.chainageM>=r.a && p.chainageM<r.endB &&
            p.chainageM-r.b>old.chainageM-r.a+half+rear)) return false;
      const a=pos, b=posAt(other,other.stops[j+2].arrSec);
      if (!b?.physical) return false;
      const at=a.route.path.d[a.route.nodeIds.indexOf('3285339262')];
      const spans=commonRuns(a.route,b.route);
      const first=spans.find(r=>r.same && a.route.nodeIds[a.route.path.d.indexOf(r.endA)]==='nlsc-1221-nanjing-xo-in:a');
      const last=spans.find(r=>r.same && a.route.nodeIds[a.route.path.d.indexOf(r.a)]==='nlsc-1221-nanjing-xo-out:b');
      return first && last && at-first.endA>half+THROAT_M && b.chainageM-first.endB>rear+THROAT_M &&
        last.a-at>half+THROAT_M && last.b-b.chainageM>rear+THROAT_M &&
        pos.chainageM-half>last.a+THROAT_M && pos.chainageM+half<last.endA;
    }
    if (pass ? !separatedAhead() : !merged) return false;
    // 新視窗可能從前車前方才開始。把新車心投影到舊視窗，包括只共用端點的情況。
    const eps=1e-4, projected=[];
    for (const r of commonRuns(old.route,pos.route)) {
      if (r.same && pos.chainageM>=r.b-eps && pos.chainageM<=r.endB+eps)
        projected.push(r.a+(pos.chainageM-r.b));
    }
    const atNode=pos.route.path.d.findIndex(d=>Math.abs(d-pos.chainageM)<=eps);
    if (atNode>=0) {
      const node=pos.route.nodeIds[atNode];
      old.route.nodeIds.forEach((id,i)=>{ if (node!=null && id===node) projected.push(old.route.path.d[i]); });
    }
    if (pass && (projected.length!==1 || !(projected[0]>old.chainageM))) return false;
    // 對向車可能遠在共同區間另一端。檢查整段未交會的進路，不能只比較落點。
    function unsafe(q,t) {
      if (!q?.physical || Math.abs(q.lat-pos.lat)>SINGLE_M/80000 || Math.abs(q.lon-pos.lon)>SINGLE_M/80000) return false;
      const h=(lengthOf(t)||200)/2;
      if (pass && t!==other) {
        const crossed=(path,from,to)=>commonRuns(path,q.route).some(s=>{
          const y=s.a+(s.same?q.chainageM-s.b:s.endB-q.chainageM);
          return Math.max(s.a,from-half-THROAT_M,y-h)<Math.min(s.endA,to+half+THROAT_M,y+h);
        });
        if (crossed(old.route,old.chainageM,projected[0]) || crossed(pos.route,0,pos.chainageM)) return true;
      }
      const before=commonRuns(old.route,q.route).filter(s=>{
        const x=old.chainageM-s.a, y=q.chainageM-s.b;
        return s.same && x<y && x>=-eps && y<=s.endB-s.b+eps;
      });
      if (before.some(s=>projected.some(m=>m<=s.endA+eps && m-s.a>q.chainageM-s.b))) return true;
      for (const r of commonRuns(pos.route,q.route)) {
        const x=pos.chainageM-r.a, y=r.same ? q.chainageM-r.b : r.endB-q.chainageM, len=r.endA-r.a;
        // 校正前後的路徑視窗可能不同。以第三車的有向里程對齊兩個視窗，
        // 若兩列車心都還在同一段共線，不能利用瞬間校正從車尾跳到車頭前。
        if (r.same && x>y && x<=len+eps && y>=-eps && before.length) return true;
        if (x+half+THROAT_M<0 || x-half-THROAT_M>len || y+h+THROAT_M<0 || y-h-THROAT_M>len) continue;
        if (!r.same && x<y || Math.abs(x-y)<half+h+THROAT_M) return true;
      }
      return false;
    }
    for (const t of roster) {
      if (t===tr || t.sys!=='tra_sched') continue;
      const last=clocks.get(t);
      if (last?.at===self.at && unsafe(last.p??posAt(t,last.time),t)) return false;
      if (unsafe(current(t,now),t)) return false;
    }
    return !openingBlocked?.(unsafe);
  };
  // 只接在 canReanchor 通過之後。通過車剛校回本站，停靠車同站持續增報。
  // 兩班實報先後至少差一整分，且停靠車的平滑位置才會顛倒車序時，一起校時。
  protect.pairedDeparture=(tr,pos,now,roster,posAt,lengthOf,reports,current)=>{
    const a=clocks.get(tr), obs=reports.get(String(tr.train)), i=obs?.stopIndex, stop=tr.stops[i];
    if (!a || a.pinned || !(now>a.at && now-a.at<=4) || !active.has(a.key) || !pos?.physical ||
        pos.dwell || pos.stopIndex!==i || !obs?.advance || !obs.anchored || obs.status!==2 ||
        !obs.day || !obs.sta || obs.day!==tr._rday || tr.stops._prevNight || tr._crowdV!=null ||
        stop?.stop!==false || stop._plannedDwell || stop.depSec!==obs.eventSec || !tr.stops[i+1]?.name ||
        !(obs.elapsedSec>60 && obs.elapsedSec<=180)) return;
    const stamp=obs.eventSec+obs.delay*60+obs.elapsedSec;
    if (!(stamp<=now && now-stamp<=150)) return;
    const peers=roster.filter(t=>{
      if (t===tr || t.sys!=='tra_sched' || t.loop || t._rday!==obs.day || t.stops._prevNight) return false;
      const row=reports.get(String(t.train));
      return row?.day===obs.day && row.status===2 && row.sta===obs.sta && row.steadyClock &&
        row.advancingDelay && row.repeated && !row.advance && !row.anchored;
    });
    if (peers.length!==1) return;
    const peer=peers[0], row=reports.get(String(peer.train)), j=row.stopIndex, served=peer.stops[j], b=clocks.get(peer);
    if (!b || b.at!==a.at || b.pinned || active.has(b.key) || b.time!==b.raw || peer._crowdV!=null ||
        !served?.stop || served._plannedDwell || served.name!==stop.name || served.depSec!==row.eventSec ||
        !(served.depSec>served.arrSec) || peer.stops[j+1]?.name!==tr.stops[i+1].name ||
        !(row.delay>0 && row.elapsedSec>=0 && row.elapsedSec<=60 && obs.elapsedSec-row.elapsedSec>60) ||
        stamp!==row.eventSec+row.delay*60+row.elapsedSec) return;
    const old=a.p??posAt(tr,a.time), last=b.p??posAt(peer,b.time), p=current(peer,now), q=posAt(peer,now-row.delay*60);
    if (!old?.physical || ![p,q,last].every(v=>v?.physical && !v.dwell && v.stopIndex===j && v.route===p.route)) return;
    const half=(lengthOf(tr)||200)/2, h=(lengthOf(peer)||200)/2, gap=half+h+THROAT_M;
    // 校正前兩班不能已在連續共線內。校正後兩車身和原平滑位置都需在同一股內。
    if (commonRuns(old.route,p.route).some(r=>r.same && old.chainageM+half>=r.a && last.chainageM-h<=r.endB)) return;
    const lo=q.chainageM-h-THROAT_M, hi=Math.max(last.chainageM,p.chainageM)+h+THROAT_M;
    if (!commonRuns(pos.route,p.route).some(r=>{
      const x=r.b+pos.chainageM-r.a;
      return r.same && lo>r.b && hi<r.endB && x-q.chainageM>gap && Math.min(last.chainageM,p.chainageM)-x>gap;
    })) return;
    // 同步縮回的整段均須清空，包含前幀、當幀、反向及同一輪已校回的車身。
    function blocked(v,t) {
      if (!v?.physical) return false;
      const k=(lengthOf(t)||200)/2;
      for (const r of commonRuns(p.route,v.route)) {
        if (r.endA<=lo || r.a>=hi || v.chainageM-k>=r.endB) continue;
        if (!r.same) return true;
        const centre=r.a+v.chainageM-r.b;
        if (v.chainageM+k>r.b && centre+k>lo && centre-k<hi) return true;
      }
      return false;
    }
    for (const t of roster) {
      if (t===tr || t===peer || t.sys!=='tra_sched') continue;
      const prev=clocks.get(t);
      if (prev?.at===a.at && blocked(prev.p??posAt(t,prev.time),t) || blocked(current(t,now),t)) return;
    }
    return peer;
  };
  // 首包沒有可重播的歷史時，只從已回報離站的下界沿既有曲線反查進路入口。
  protect.resolveFirstReport=(roster,now,delayOf,posAt,current,lengthOf,obs,holds,previous,keyOf,adjust=null)=>{
    const late=!!adjust?.late;
    const actors=[];
    for (const t of roster) {
      if (t.sys!=='tra_sched'||t.loop) continue;
      const p=current(t,now);
      if (!p?.physical) continue;
      const key=keyOf(t), raw=now-delayOf(t);
      actors.push({t,p,h:lengthOf(t)/2,key,raw,time:raw-(holds.get(key)||0),row:obs.get(String(t.train))});
    }
    function grounded(a) {
      const {t,p,row:o,raw}=a;
      return t._crowdV==null && !t.stops._prevNight && o?.status===2 && t._rday && t._rday===o.day &&
        Number.isInteger(o.stopIndex) && o.stopIndex>=0 && o.stopIndex<=p.stopIndex && Number.isFinite(o.delay) &&
        Math.abs(now-raw-o.delay*60)<=30 && t.stops[o.stopIndex].depSec<=a.time;
    }
    function past(a,time) {
      const q=posAt(a.t,time);
      if (!q?.physical) return;
      if (q.route.path===a.p.route.path) return q.chainageM;
      for (const r of commonRuns(a.p.route,q.route)) {
        if (r.same && q.chainageM>=r.b-1e-6 && q.chainageM<=r.endB+1e-6)
          return r.a+(q.chainageM-r.b);
      }
    }
    // 以最後回報站為下界。若該站已在共線內，列車不得退到該站之前。
    function age(a,bound,from) {
      let lo=from??a.t.stops[a.row?.stopIndex??a.p.stopIndex].depSec, hi=a.time;
      // 先前回報可能在路徑視窗外。只對停站車取緊鄰的進站段，不跨過任何辦客站。
      const priorIndex=a.p.stopIndex-1;
      if (a.p.dwell && priorIndex>a.row?.stopIndex) lo=Math.max(lo,a.t.stops[priorIndex].depSec);
      // 晚報車只核對當前站間，避免跨過上一站或查到局部路徑以外。
      if (late) lo=Math.max(lo,a.t.stops[a.p.stopIndex].depSec);
      const first=past(a,lo);
      if (!Number.isFinite(first)) return NaN;
      if (first>bound) return Infinity;
      for (let k=0;k<18;k++) {
        const mid=(lo+hi)*.5, s=past(a,mid);
        if (!Number.isFinite(s)) return NaN;
        if (s<=bound) lo=mid; else hi=mid;
      }
      return a.raw-lo;
    }
    function apply(f,lead,d,dwell=false,from) {
      const wait=age(f,d,from);
      if (!Number.isFinite(wait) || wait<=f.raw-f.time) return;
      const time=f.raw-wait, p=posAt(f.t,time);
      if (!p?.physical || p.dwell || p.stopIndex<(f.row?.stopIndex??f.p.stopIndex) || p.stopIndex>f.p.stopIndex ||
          (dwell && p.stopIndex!==f.p.stopIndex-1)) return;
      for (let i=p.stopIndex+1;i<=f.p.stopIndex-Number(dwell);i++) if (f.t.stops[i].stop!==false) return;
      if (!clear(f,p,null,lead)) return;
      f.time=time; f.p=p;
      previous.set(f.key,p); holds.set(f.key,wait); active.set(f.key,lead.key);
      const last=clocks.get(f.t);
      if (last?.at===now) { last.time=time; last.p=p; }
      checked=-Infinity; pairs=[];
      return true;
    }
    function clear(f,p,skip,partner) {
      for (const b of actors) {
        if (b===f || b===skip || Math.abs(p.lat-b.p.lat)>SINGLE_M/80000 || Math.abs(p.lon-b.p.lon)>SINGLE_M/80000) continue;
        for (const r of commonRuns(p.route,b.p.route)) {
          const x=p.chainageM-r.a, y=r.same?b.p.chainageM-r.b:r.endB-b.p.chainageM, len=r.endA-r.a;
          if (b!==partner && f.p.route.path===p.route.path && y>=0 && y<=len &&
              (f.p.chainageM-r.a-y)*(x-y)<0) return;
          if (x+f.h<=0||x-f.h>=len||y+b.h<=0||y-b.h>=len) continue;
          if (r.same?Math.abs(x-y)<f.h+b.h+BUFFER_M-1e-4:x<y+f.h+b.h) return;
        }
      }
      return true;
    }
    // 首包對向時，若一方的實報站已在局部路徑外，只從入口前仍能定位的通過點縮窄反查範圍。
    function throughEntry(a,b,start,other,v) {
      const i=a.p.stopIndex, s=a.t.stops, p=a.row, q=b.row;
      if (!Number.isFinite(v) || a.p.dwell || b.p.dwell || a.time!==a.raw || b.time!==b.raw ||
          i!==p.stopIndex+2 || q.stopIndex!==b.p.stopIndex || !(p.elapsedSec>=0) ||
          p.eventSec!==s[i-2].depSec || q.eventSec!==b.t.stops[q.stopIndex].depSec ||
          p.eventSec+p.delay*60+p.elapsedSec!==q.eventSec+q.delay*60+q.elapsedSec ||
          Number.isFinite(past(a,p.eventSec)) || s[i-1].stop!==false || s[i-1]._plannedDwell ||
          s[i].stop!==false || !(p.eventSec<s[i-1].depSec && s[i-1].depSec<s[i].depSec && s[i].depSec<a.time)) return;
      // 有排定待避時不得退過待避結束，先後相差不到一個完整秒也不改原順序。
      const from=s[i]._plannedDwell?s[i].depSec:s[i-1].depSec;
      const u=age(a,start-a.h,from);
      if (!Number.isFinite(u) || Math.abs(u-v)<=1) return;
      if (u>v) apply(b,a,other-b.h-THROAT_M);
      else apply(a,b,start-a.h-THROAT_M,false,from);
    }
    // 對向列車先進入單線。等候線若落在已報離站位置後方，僅在月台與
    // 共用段之間確有足夠餘裕時，沿原曲線停在站外，保留完整車身及基本間距。
    function waitBeforeEntry(f,lead,start,u,v) {
      if (apply(f,lead,start-f.h-THROAT_M)) return;
      if (!Number.isFinite(u) || !Number.isFinite(v) || v-u<=1 || f.p.dwell || lead.p.dwell ||
          f.time!==f.raw || lead.time!==lead.raw || !(lead.row.delay>0)) return;
      const i=f.p.stopIndex, j=lead.p.stopIndex, a=f.t.stops[i], b=lead.t.stops[j];
      if (!i || !j || f.row.stopIndex!==i || lead.row.stopIndex!==j ||
          !Number.isFinite(f.row.elapsedSec) || !Number.isFinite(lead.row.elapsedSec) ||
          f.row.elapsedSec<0 || lead.row.elapsedSec<0 || a.stop===false || b.stop===false ||
          a.arrSec>=a.depSec || a.depSec>=f.time || f.t.stops[i+1]?.name!==b.name ||
          lead.t.stops[j+1]?.name!==a.name) return;
      const room=start-past(f,a.depSec)-f.h;
      if (room>BUFFER_M && room<THROAT_M) apply(f,lead,start-f.h-BUFFER_M);
    }
    function absent(f,lead,start,otherStart,len) {
      // 缺列既不當成零分實報，也不能把可見的班次關掉。
      if (!adjust || f.row || !adjust.missing(f.t) || clocks.get(f.t)?.continuous || f.t._crowdV!=null || f.t.stops._prevNight || f.p.dwell || f.raw!==now ||
          f.time!==now || !grounded(lead) || lead.p.dwell || !(lead.row.delay>0) ||
          !Number.isFinite(lead.row.elapsedSec) || lead.row.elapsedSec<0) return;
      const i=f.p.stopIndex,j=lead.p.stopIndex, a=f.t.stops,b=lead.t.stops,p=lead.row;
      if (!i || !a[i+1] || !b[j+1] || a[i].stop===false || a[i+1].stop===false ||
          a[i].name!==b[j+1].name || a[i+1].name!==b[j].name) return;
      // 缺報車仍按原班表。對向車剛報本站通過、兩端均無停靠或待避，
      // 且兩車車頭尚未相遇，只能在首幀把後進者留在原站出口。
      const through=p.stopIndex===j;
      if (through) {
        const source=p.eventSec+p.delay*60+p.elapsedSec, prev=clocks.get(f.t);
        if (!p.sta || p.eventSec!==b[j].depSec || b[j].stop!==false || b[j+1].stop!==false ||
            b[j]._plannedDwell || b[j+1]._plannedDwell || p.repeated || p.anchored || p.advance ||
            lead.time!==lead.raw || Math.abs(now-lead.raw-p.delay*60)>.001 ||
            !(source<=now && now-source<=150) || prev?.at!==now || prev.pinned ||
            f.p.chainageM-start+f.h+lead.p.chainageM-otherStart+lead.h>=len) return;
      } else if (p.stopIndex!==j-1 || b[j].stop===false || b[j+1].stop===false) return;
      // 實報與表定的進路次序同時指向已有實報的前車，才讓未報車在當站出口清尾。
      const u=age(lead,otherStart-lead.h),v=age(f,start-f.h);
      if (!Number.isFinite(u) || !Number.isFinite(v) || !(u>v+(through?1:0) && v>0)) return;
      apply(f,lead,start-f.h-THROAT_M);
    }
    // 前一晚開行的班次在班表內使用隔日秒數。只比較同一封包內、確實落在
    // 今日的兩筆離站實報。對向同一站間只允許移到下一個已報的非辦客通過點。
    function overnightPass(a,b,run,start,otherStart) {
      const r=a.row,q=b.row,n=a.t,s=n.stops,v=b.t.stops,i=a.p.stopIndex,j=b.p.stopIndex;
      const day=s._prevNight?86400:0, otherDay=v._prevNight?86400:0;
      const key=clocks.get(n), other=clocks.get(b.t);
      if (!adjust?.pass || late || day===otherDay || !r?.sta || !q?.sta || r.status!==2 || q.status!==2 ||
          !n._rday || n._rday!==r.day || q.day!==r.day || n._crowdV!=null || b.t._crowdV!=null ||
          key?.at!==now || key.continuous || other?.at!==now || other.continuous ||
          r.repeated || q.repeated || r.advance || q.advance || r.anchored || q.anchored ||
          a.p.dwell || b.p.dwell || a.raw!==a.time || b.raw!==b.time ||
          !Number.isInteger(r.delay) || !Number.isInteger(q.delay) || r.delay<0 || q.delay<0 ||
          Math.abs(now-a.raw-r.delay*60)>.001 || Math.abs(now-b.raw-q.delay*60)>.001 ||
          !(r.elapsedSec<0 && r.elapsedSec>=-90 && q.elapsedSec>=0 && q.elapsedSec<=1800) ||
          !s[i] || !s[i+1] || !v[j] || !v[j+1] || r.stopIndex!==i+1 || !Number.isInteger(q.stopIndex) || q.stopIndex<0 || q.stopIndex>j ||
          s[i]?.name!==v[j+1]?.name || s[i+1]?.name!==v[j]?.name ||
          s[i].stop!==false || s[i]._plannedDwell || s[i+1].stop!==false || s[i+1]._plannedDwell ||
          r.eventSec!==s[i+1].depSec || q.eventSec!==v[q.stopIndex]?.depSec) return;
      const time=r.eventSec-day, peer=q.eventSec-otherDay;
      const source=time+r.delay*60+r.elapsedSec;
      if (!(time>a.raw && time>=0 && time<86400 && peer>=0 && peer<=b.raw &&
          source>=0 && source<86400 && now-source>=0 && now-source<=90 &&
          Math.abs(source-peer-q.delay*60-q.elapsedSec)<.001)) return;
      for (let k=q.stopIndex+1;k<=j;k++) if (v[k].stop!==false || v[k]._plannedDwell) return;
      const p=posAt(n,time), projected=past(a,time);
      const far=start+(run.endA-run.a)-(b.p.chainageM-otherStart);
      if (!p?.physical || p.stopIndex!==i+1 || !Number.isFinite(projected) ||
          projected<=far+a.h+b.h+THROAT_M || !clear(a,p,null,b)) return;
      return firstPass(a,b,key,time,p,projected);
    }
    // 誤點後第一次現身已落入對向列車的進路。若對方也回報同站，
    // 只允許從推估通過點對齊該站，沒有兩站間的辦客或待避可被跳過。
    function passReport(a,b,run,start,otherStart) {
      const r=a.row,q=b.row,n=a.t, s=n.stops, key=clocks.get(n);
      // 首包已報下一站，只有非辦客的密化通過點晚於當前時刻。
      // 對向車必須在同一站間且沒有可被跳過的停站。沿用原來的大幅回跳限制。
      const downstream=!late && r?.eventSec>=now && r.stopIndex===a.p.stopIndex+1 &&
        b.t.stops[b.p.stopIndex+1]?.name===s[a.p.stopIndex]?.name &&
        b.t.stops[b.p.stopIndex]?.name===s[r.stopIndex]?.name;
      const same=r?.sta===q?.sta && q?.stopIndex===b.p.stopIndex;
      // 首包兩班都已報同一站，我方已離開預排會車站。只校正下一個非辦客通過點，
      // 不能跨過真停、重建已顯示的路程或把缺報視為準點。
      const confirmed=same && !late && downstream && r?.delay>=0 && q?.status===2 &&
        s[a.p.stopIndex]?.stop===false && s[r.stopIndex]?.stop===false &&
        !s[r.stopIndex]._plannedDwell && !b.p.dwell && b.raw===b.time && !q.advance && !q.repeated && !q.anchored;
      const source=r && r.eventSec+r.delay*60+r.elapsedSec;
      const exact=confirmed && source>=0 && source<86400 && now-source>=0 && now-source<=90 &&
        Math.abs(source-q.eventSec-q.delay*60-q.elapsedSec)<.01 && !clocks.get(b.t)?.continuous;
      if (!adjust || !r || !q || !r.sta || !grounded(b) || (!same && !downstream) ||
          !Number.isFinite(q.elapsedSec) || q.elapsedSec<0 || !n._rday || n._rday!==r.day ||
          n._crowdV!=null || s._prevNight || a.p.dwell || a.raw!==a.time || !(r.delay>0 || exact) ||
          !Number.isInteger(r.stopIndex) || r.stopIndex<=a.p.stopIndex || r.status!==2 ||
          !Number.isFinite(r.elapsedSec) || r.elapsedSec>=0 || !(r.eventSec>a.raw && (r.eventSec<now || downstream)) ||
          Math.abs(now-a.raw-r.delay*60)>.001 ||
          r.anchored || r.repeated || r.advance || key?.at!==now || key.continuous ||
          late && !(s.at(-1).arrSec<now && s.at(-1).arrSec>a.raw)) return;
      if (!same) for (let j=q.stopIndex+1;j<=b.p.stopIndex;j++)
        if (b.t.stops[j].stop!==false || b.t.stops[j]._plannedDwell) return;
      const target=s[r.stopIndex];
      if (!target || target.name!==b.t.stops[b.p.stopIndex].name || target.depSec!==r.eventSec) return;
      for (let i=a.p.stopIndex;i<=r.stopIndex;i++)
        if (s[i].stop!==false || s[i]._plannedDwell && !(exact && i===a.p.stopIndex && s[i].depSec<=a.raw)) return;
      const p=posAt(n,r.eventSec), projected=past(a,r.eventSec);
      const far=start+(run.endA-run.a)-(b.p.chainageM-otherStart);
      if (!p?.physical || p.stopIndex!==r.stopIndex || !Number.isFinite(projected) ||
          projected<=far+a.h+b.h+BUFFER_M || !clear(a,p,null,b)) return;
      return firstPass(a,b,key,r.eventSec,p,projected);
    }
    // 同一首包已報通過本站，另一班停妥至現在才發車。整分誤點若把通過點
    // 推到來源時間之後，只修回首包能證實的通過時刻，後續沿用原有平滑校時。
    function clearPassing(a,b,start,other,len) {
      const r=a.row,q=b.row,n=a.t,i=r?.stopIndex,j=b.p.stopIndex,s=n.stops,t=b.t.stops;
      const key=clocks.get(n);
      if (!adjust?.pass || !r?.sta || r.sta!==q?.sta || !Number.isInteger(i) || i<1 || !s[i+1] ||
          q.stopIndex!==j || !j || r.anchored || r.repeated || r.advance ||
          a.p.dwell || !b.p.dwell || a.raw!==a.time || b.raw!==b.time ||
          s[i].stop!==false || s[i]._plannedDwell || t[j].stop===false || t[j].depSec<=t[j].arrSec ||
          s[i+1].name!==t[j+1]?.name || s[i].name!==t[j].name || s[i-1].name!==t[j-1].name ||
          key?.at!==now || key.continuous || key.pinned || clocks.get(b.t)?.continuous ||
          !(r.delay>0) || !Number.isFinite(q.elapsedSec) || !(q.elapsedSec<0) ||
          !Number.isFinite(q.delay) || Math.abs(now-b.raw-q.delay*60)>.001 ||
          !Number.isFinite(r.elapsedSec) || !(r.elapsedSec<0) || Math.abs(now-a.raw-r.delay*60)>.001 ||
          r.eventSec!==s[i].depSec || q.eventSec!==t[j].depSec) return;
      const far=start+b.p.chainageM-other;
      const next=i===a.p.stopIndex+1;
      if (next) {
        // 首報已通過下一個非辦客點。另一班仍在該站停靠，兩車在原股的投影已相交。
        // 只允許同一來源、同一到離站間的首幀；通過點的誤差不得超過整分回報的一分鐘。
        if (r.status!==2 || q.status!==2 || !n._rday || n._rday!==r.day || q.day!==n._rday ||
            n._crowdV!=null || b.t._crowdV!=null || s._prevNight || t._prevNight ||
            s[i-1].stop!==false || s[i-1]._plannedDwell ||
            !(s[i].arrSec===r.eventSec && a.raw<r.eventSec && r.eventSec<now && r.elapsedSec>=-60) ||
            !(t[j].arrSec<b.time && b.time<t[j].depSec) ||
            !(a.p.chainageM<far && a.p.chainageM+a.h>far-b.h && a.p.chainageM-a.h>=start)) return;
      } else {
        // 和平同站通過須已在前方，首包來源不能早於停靠車到站。
        if (i!==a.p.stopIndex || !grounded(a) || !grounded(b) || b.time!==t[j].depSec ||
            t[j]._plannedDwell || q.anchored || q.advance || q.repeated || clocks.get(b.t)?.at!==now ||
            !Number.isInteger(r.delay) || r.elapsedSec< -29 || a.p.chainageM<=far ||
            b.p.chainageM<other || a.p.chainageM>start+len) return;
      }
      const src=r.eventSec+r.delay*60+r.elapsedSec;
      if (!(src>t[j].arrSec+q.delay*60 && src<now && now-src<=(next?150:90)) ||
          Math.abs(src-q.eventSec-q.delay*60-q.elapsedSec)>.001) return;
      if (!next && !(src>=0 && src<86400)) return;
      const time=a.raw-r.elapsedSec,p=posAt(n,time),projected=past(a,time);
      if (!next && (!p?.physical || p.route.path!==a.p.route.path || p.chainageM<=a.p.chainageM ||
          projected<=far+a.h+b.h+THROAT_M)) return;
      if (!p?.physical || p.stopIndex!==i || p.dwell || !Number.isFinite(projected) ||
          projected+a.h>start+len || projected<=far+a.h+b.h+BUFFER_M || !clear(a,p,null,b)) return;
      return firstPass(a,b,key,time,p,projected);
    }
    function firstPass(a,b,key,time,p,projected) {
      const n=a.t;
      for (const v of actors) {
        if (v===a || v===b) continue;
        for (const overlap of commonRuns(a.p.route,v.p.route)) {
          const x=overlap.same ? v.p.chainageM-overlap.b : overlap.endB-v.p.chainageM;
          if (Math.max(0,a.p.chainageM-a.h-overlap.a,x-v.h-BUFFER_M) <
              Math.min(overlap.endA-overlap.a,projected+a.h-overlap.a,x+v.h+BUFFER_M)) return;
        }
      }
      if (!adjust.pass(n,now-time)) return;
      a.time=a.raw=time; a.p=p;
      previous.delete(a.key);
      key.time=a.time; key.p=p; key.raw=a.raw;
      checked=-Infinity; pairs=[];
      return true;
    }

    // 首開即在站端重疊。通過車的站點時間是密化值，若另一班正進入既有待避股，
    // 對齊車尾清空道岔的時刻。兩車的原始站況、誤點與下一站停靠時刻不動。
    function alignMeet(a,b,start,end,shifted=false) {
      if (late || !adjust?.meet || a.time!==a.raw || b.time!==b.raw || a.p.dwell || b.p.dwell ||
          a.row.anchored || b.row.anchored || a.row.repeated || b.row.repeated || a.row.advance || b.row.advance) return;
      const i=a.p.stopIndex,j=b.p.stopIndex, s=a.t.stops,t=b.t.stops;
      const here=s[i],there=t[j+1];
      if (!i || !s[i+1] || !there || here.stop!==false || here._plannedDwell ||
          here.name!==there.name || s[i+1].name!==t[j].name || b.row.stopIndex!==j ||
          !(a.row.stopIndex<i) || !(a.time>=here.depSec && a.time<s[i+1].arrSec && b.time<there.arrSec)) return;
      if (shifted) {
        // 班表原已規劃這一對在下一站會車。對方在現站有離站實報，我方末報仍在兩站以前。
        if (!s[i+2]?.stop || s[i+1].stop!==false || s[i+1]._plannedDwell || s[i-1].stop!==false ||
            a.row.stopIndex>=i-1 || t[j].stop!==false || !t[j]._plannedDwell ||
            String(t[j]._meetStop)!==String(a.t.train) || String(t[j]._overtakeBy)!==String(a.t.train) ||
            there.stop!==false || there._plannedDwell || there.arrSec!==there.depSec) return;
      } else if (!s[i+1].stop || !t[j].stop || !there._plannedDwell || !(there.arrSec<there.depSec)) return;
      if ([a,b].some(v=>clocks.get(v.t)?.at!==now||clocks.get(v.t).continuous ||
          !Number.isFinite(v.row.elapsedSec) || v.row.elapsedSec<0 ||
          Math.abs(v.time+v.row.delay*60-now)>.001)) return;
      // 路線可在此站分開，估算對向車尾清出共線的時間，沒有空間就放棄。
      const stamp=v=>v.row.eventSec+v.row.elapsedSec+60*v.row.delay;
      if (!(Math.abs(stamp(a)-stamp(b))<.01 && now-stamp(a)>=0 && now-stamp(a)<=150)) return;
      const boundary=end+b.h+THROAT_M;
      const project=t=>past(b,t);
      let lo=b.raw,hi=there.arrSec;
      if (!(project(lo)<boundary && project(hi)>boundary)) return;
      for (let n=0;n<20;n++) {
        const mid=(lo+hi)/2, z=project(mid);
        if (!Number.isFinite(z)) return;
        if (z<boundary)lo=mid;else hi=mid;
      }
      const pass=Math.ceil(a.raw+hi-b.raw);
      if (!(pass>here.depSec && pass<s[i+1].arrSec && pass-a.raw<there.depSec-b.raw)) return;
      const station=posAt(a.t,here.depSec), approach=posAt(a.t,here.depSec-(pass-a.raw));
      if (!(station?.physical && approach?.physical && approach.stopIndex===i-1 &&
          past(a,here.depSec)+a.h+THROAT_M<start)) return;
      for(const p of [station,approach]) if(!clear(a,p,null,b))return;
      for(const v of actors)if(v!==a&&v!==b) for (const route of new Set([a.p.route,station.route,approach.route]))
        for (const other of commonRuns(route,v.p.route)){
        const z=other.same?v.p.chainageM-other.b:other.endB-v.p.chainageM;
        if(z+v.h>=0 && z-v.h<=other.endA-other.a)return;
      }
      if (!adjust.meet(a.t,i,pass,shifted)) return;
      a.p=posAt(a.t,a.time);
      previous.set(a.key,a.p);
      clocks.get(a.t).p=a.p;
      checked=-Infinity; pairs=[];
      return true;
    }
    // 首包一班恰到辦客站，另一班已在同股通過。上游兩座月台已合流，
    // 以目前的前車車尾為界，只退回到後車實報允許的進站曲線，下一幀照原時鐘平滑。
    function arriving(f,lead,x,y,len) {
      if (!adjust?.approach || !grounded(f) || !grounded(lead) || !f.p.dwell || lead.p.dwell ||
          f.raw!==f.time || lead.raw!==lead.time || !(x>f.h && y>x && y+lead.h<len) ||
          active.has(f.key) || active.has(lead.key)) return;
      const A=f.t.stops,B=lead.t.stops,i=f.p.stopIndex,j=lead.p.stopIndex,a=A[i],b=B[j];
      const q=f.row,r=lead.row;
      if (!i || !j || !a || !b || !q.sta || !r.sta || q.stopIndex!==i-1 || r.stopIndex>=j-1 ||
          a.stop===false || a._plannedDwell || a.arrSec!==f.time || !(a.depSec>a.arrSec) ||
          b.stop!==false || b._plannedDwell || b.arrSec!==b.depSec || !(lead.time>b.depSec && lead.time-b.depSec<=30) ||
          A[i-1].stop===false || B[j-1].stop===false || A[i-1]._plannedDwell || B[j-1]._plannedDwell ||
          A[i-1].name!==B[j-1].name || a.name!==b.name || !A[i+1] || !B[j+1] ||
          A[i+1].name!==B[j+1].name || B[j+1].stop!==false || A[i+1].stop===false ||
          B[j+1].arrSec-lead.time>=A[i+1].arrSec-f.time || q.delay<=0 || r.delay<=q.delay) return;
      for (let k=r.stopIndex;k<j-1;k++) if (B[k].stop!==false || B[k]._plannedDwell) return;
      const stamp=q.eventSec+60*q.delay+q.elapsedSec;
      if (!(now>=stamp && now-stamp<=150 && stamp===r.eventSec+60*r.delay+r.elapsedSec &&
          stamp===B[j-1].depSec+60*r.delay && q.elapsedSec>0 && q.elapsedSec<=30 &&
          r.elapsedSec>q.elapsedSec)) return;
      if (![f,lead].every(v=>!v.row.repeated && !v.row.anchored && !v.row.advance &&
          v.row.eventSec===v.t.stops[v.row.stopIndex].depSec && clocks.get(v.t)?.at===now &&
          !clocks.get(v.t).continuous && !clocks.get(v.t).pinned && Math.abs(v.time+v.row.delay*60-now)<.001)) return;
      const correction=f.h+lead.h+THROAT_M-(y-x), limit=f.p.chainageM-correction;
      if (!(correction>0 && x-correction>f.h+THROAT_M && len-y>lead.h+THROAT_M)) return;
      const seconds=age(f,limit);
      if (!(seconds>0 && seconds<=q.elapsedSec && seconds<a.depSec-a.arrSec)) return;
      const time=f.raw-seconds, at=posAt(f.t,time), d=past(f,time);
      if (!at?.physical || at.dwell || at.stopIndex!==i-1 || !(d<=limit && limit-d<.1) ||
          !clear(f,at,null,lead) || !adjust.approach(f.t,now-time)) return;
      f.time=f.raw=time; f.p=at; previous.set(f.key,at);
      const last=clocks.get(f.t);
      last.time=last.raw=time; last.p=at;
      checked=-Infinity; pairs=[];
      return true;
    }
    // 看板中斷時，若前車終到恰與後車推算發車重合，只能在最後實報站起
    // 全程同股、各站都保持先後時，沿後車進站曲線還原既有的車身淨距。
    function terminalQueue(f,lead,x,y,len) {
      if (!f.p.dwell || x<y-.001 || y<=2*f.h+lead.h+BUFFER_M || x+Math.max(f.h,lead.h)>len ||
          !grounded(f) || !grounded(lead) || ![lead,f].every(v=>{
            const r=v.row, c=clocks.get(v.t);
            return c?.at===now && !c.continuous && !c.pinned && !active.has(v.key) && v.raw===v.time &&
              r.sta && !r.anchored && !r.advance && !r.repeated && r.delay>=0 && Number.isFinite(r.elapsedSec) &&
              r.elapsedSec>=0 && r.eventSec===v.t.stops[r.stopIndex].depSec && v.time+r.delay*60===now &&
              Math.abs(r.eventSec+r.delay*60+r.elapsedSec-adjust.outage)<.001;
          })) return;
      const A=f.t.stops,B=lead.t.stops,i=f.p.stopIndex,j=B.length-1,p=f.row,q=lead.row;
      const gap=j-q.stopIndex, m=i-gap;
      if (gap<=0 || m<=p.stopIndex || lead.p.stopIndex<j-1 || !A[i+1] || !B[j].stop || !A[i].stop ||
          p.sta===q.sta || A[i].arrSec>=A[i].depSec || A[i]._plannedDwell || B[j]._plannedDwell ||
          B[j].arrSec!==B[j].depSec || A[i].name!==B[j].name ||
          A[i].depSec+p.delay*60!==B[j].arrSec+q.delay*60 ||
          A[m].depSec+p.delay*60<=adjust.outage) return;
      for (let k=1;k<=gap;k++) {
        const a=A[i-k],b=B[j-k];
        if (!a?.name || a.name!==b?.name || a._plannedDwell || b._plannedDwell ||
            b.depSec+q.delay*60>=a.depSec+p.delay*60) return;
      }
      // 依動態站序對齊前車的回報站，後車必須還沒通過且兩車至終點實體進路連續。
      const start=posAt(f.t,A[m].depSec), from=past(lead,q.eventSec), end=past(lead,B[j].arrSec);
      if (!start?.physical || !(from<=lead.p.chainageM && lead.p.chainageM<=end &&
          Math.abs(end-lead.p.chainageM-x+y)<.001) ||
          !commonRuns(start.route,lead.p.route).some(r=>r.same && from>=r.b-.001 && r.endB>=end-.001 &&
            Math.abs(r.b+start.chainageM-r.a-from)<.001)) return;
      // 行進時沿用即時同線的既有餘裕。前車終到後只計實際車身及淨距。
      const extra=lead.p.dwell ? 0 : adjust.openingGapM?.(f,lead);
      const dist=Math.max(f.h+lead.h+BUFFER_M,extra||0);
      const bound=f.p.chainageM+y-x-dist, wait=age(f,bound), time=f.raw-wait;
      if (!(wait>0 && wait<now-adjust.outage && time>A[i-1].depSec && time<A[i].arrSec)) return;
      // 切換路徑視窗時仍以同一條共線核對完整回推區間，不能跨過第三車。
      for (const v of actors) if (v!==f && v!==lead) for (const r of commonRuns(v.p.route,lead.p.route)) {
        const d=r.same ? v.p.chainageM-r.a : r.endA-v.p.chainageM;
        if (Math.max(0,lead.p.chainageM-f.h-dist-r.b,d-v.h-BUFFER_M) <
            Math.min(r.endB-r.b,end+f.h-r.b,d+v.h+BUFFER_M)) return;
      }
      if (!apply(f,lead,bound,true)) return;
      if (extra) adjust.linkFollower?.(f,lead);
      return true;
    }
    // 看板停更後，只用既有班表和最後同一包站序。前後兩座辦客站若各自
    // 同秒發車，而中間只有先行車停靠，不能讓後方通過車直接穿過月台。
    function inferFollower(a,b) {
      if (!adjust?.outage || !grounded(a) || !grounded(b) || !a.p.dwell || b.p.dwell ||
          a.raw!==a.time || b.raw!==b.time || !a.row.sta || !b.row.sta || a.row.sta===b.row.sta ||
          ![a,b].every(v=>!v.row.anchored && v.row.elapsedSec>=0 && v.row.eventSec===v.t.stops[v.row.stopIndex].depSec &&
            v.row.eventSec+v.row.delay*60+v.row.elapsedSec===adjust.outage && v.time+v.row.delay*60===now &&
            clocks.get(v.t)?.at===now && !clocks.get(v.t).continuous)) return;
      const i=a.p.stopIndex, A=a.t.stops, B=b.t.stops;
      // 首幀可能在通過點兩側。若剛通過，須能將兩個取樣視窗對齊到同一段實體軌。
      const j=b.p.stopIndex+(B[b.p.stopIndex]?.name===A[i].name?0:1);
      const gap=i-a.row.stopIndex;
      if (gap<2 || j-b.row.stopIndex<=gap || B[j]?.stop!==false || A[i].stop===false ||
          a.time<A[i].arrSec || a.time>A[i].depSec || !(A[i].depSec>A[i].arrSec) ||
          A[i].arrSec>=B[j].arrSec || Math.abs(b.time-B[j].arrSec)>30 || !A[i+1] || !B[j+1]) return;
      for(let k=-gap;k<=1;k++){
        const s=A[i+k], t=B[j+k];
        if (!s?.name || s.name!==t?.name || s._plannedDwell || t._plannedDwell ||
            s.depSec>=t.depSec && k!==0) return;
      }
      for(const k of [-1,1]) {
        const s=A[i+k], t=B[j+k];
        if(s.stop===false || t.stop===false || s.depSec+a.row.delay*60!==t.depSec+b.row.delay*60) return;
      }
      // 反算前車清尾所需的最早時刻和後車最晚位置。以兩車本身的實測或密化
      // 曲線查位置，不增加停站，不讓通過車回到上個辦客站以前。
      const clearance=a.h+b.h+THROAT_M, base=a.p.chainageM, finish=A[i+1].arrSec;
      if (!(past(a,finish)>base+clearance)) return;
      let lo=A[i].depSec, hi=finish;
      for(let k=0;k<20;k++){
        const mid=(lo+hi)/2, m=past(a,mid);
        if(!Number.isFinite(m)) return;
        if(m<base+clearance) lo=mid;else hi=mid;
      }
      const shift=hi+a.row.delay*60-B[j].arrSec, t=now-shift;
      if (!(t>B[j-1].depSec && t<b.time && b.time-t<now-adjust.outage)) return;
      const p=posAt(b.t,t);
      if (!p?.physical || p.dwell || p.stopIndex!==j-1 ||
          !commonRuns(a.p.route,p.route).some(r=>r.same && p.chainageM-b.h>r.b &&
            base+a.h<r.endA && base-r.a-(p.chainageM-r.b)>=clearance)) return;
      let old=b;
      if (p.route!==b.p.route) {
        const runs=commonRuns(p.route,b.p.route).filter(r=>r.same &&
          p.chainageM-b.h>=r.a && b.p.chainageM+b.h<=r.endB &&
          p.chainageM-r.a<b.p.chainageM-r.b);
        if (runs.length!==1) return;
        const r=runs[0], at=r.a+(b.p.chainageM-r.b);
        old={...b,p:{...b.p,route:p.route,chainageM:at}};
      }
      if (!clear(old,p,b,a) || !adjust.infer(b.t,b.row,shift)) return;
      b.p=p; b.time=b.raw=t; previous.set(b.key,p);
      const last=clocks.get(b.t);
      last.time=last.raw=t; last.p=p;
      checked=-Infinity; pairs=[];
      return true;
    }
    // 首開看到同向快車已報前站通過，停站車仍報更上游；兩班按整分誤點定位
    // 卻在下一站重疊。只在兩站間全程同股、且快車仍會先過第三站時反算。
    function entering(f,lead) {
      if (!adjust?.estimate || !grounded(f) || !grounded(lead) || lead.raw!==lead.time ||
          active.has(f.key) && active.get(f.key)!==lead.key) return;
      const A=f.t.stops,B=lead.t.stops, i=f.p.stopIndex,j=lead.row.stopIndex;
      const a=A[i], from=A[i-1], b=B[j], via=B[j+1];
      if (!a || !from || !b || !via || !A[i+1] || !B[j+2] || f.row.stopIndex>=i-1 ||
          !f.row.sta || !lead.row.sta || f.row.delay<=lead.row.delay ||
          from.stop===false || from._plannedDwell || from.name!==b.name || via.name!==a.name ||
          a.stop===false || a._plannedDwell || a.arrSec>=a.depSec || Math.abs(a.depSec-f.raw)>30 ||
          b.stop!==false || b._plannedDwell || via.stop!==false || via._plannedDwell ||
          lead.p.stopIndex>j+1 || Math.abs(via.depSec-lead.time)>30 ||
          A[i+1].stop===false || A[i+1].name!==B[j+2].name ||
          B[j+2].arrSec+lead.row.delay*60>=A[i+1].arrSec+f.row.delay*60) return;
      const source=v=>v.row.eventSec+v.row.delay*60+v.row.elapsedSec, stamp=source(f);
      if (stamp!==source(lead) || !(now>=stamp && now-stamp<=150) ||
          from.depSec+f.row.delay*60>=b.depSec+lead.row.delay*60 || a.arrSec+f.row.delay*60<stamp ||
          ![f,lead].every(v=>Math.abs(v.raw+v.row.delay*60-now)<.001 &&
            !v.row.anchored && !v.row.repeated && !v.row.advance && v.row.elapsedSec>=0 &&
            v.row.eventSec===v.t.stops[v.row.stopIndex].depSec &&
            clocks.get(v.t)?.at===now && !clocks.get(v.t).continuous)) return;
      // 車頭、車尾及 35m 道岔淨空都要通過前站。以快車自己的跑段曲線求最早時刻，
      // 只取當時已走過的距離，不改任何一站的表定到離，也不加等待。
      const p=posAt(f.t,from.depSec), q=posAt(lead.t,b.depSec);
      if (!p?.physical || !q?.physical) return;
      const fast={t:lead.t,p:q}, end=past(fast,via.arrSec), gap=f.h+lead.h+THROAT_M;
      if (!commonRuns(p.route,q.route).some(r=>r.same &&
          Math.abs(p.chainageM-r.a-q.chainageM+r.b)<.01 && p.chainageM>=r.a-.01 &&
          q.chainageM>=r.b-.01 && end<=r.endB+.01 && end>q.chainageM+gap)) return;
      let lo=b.depSec,hi=Math.min(lead.time,via.arrSec);
      if (!(past(fast,hi)-q.chainageM>=gap)) return;
      for (let k=0;k<16;k++) {
        const d=(lo+hi)/2, m=past(fast,d);
        if (!Number.isFinite(m)) return;
        if (m-q.chainageM<gap) lo=d; else hi=d;
      }
      const shift=hi+lead.row.delay*60-from.depSec, time=now-shift;
      if (!(time>from.depSec && time<a.arrSec && f.time-time>0 && f.time-time<=f.row.elapsedSec)) return;
      const at=posAt(f.t,time);
      if (!at?.physical || at.dwell || at.stopIndex!==i-1 || !clear(f,at,null,lead) ||
          !adjust.estimate(f.t,f.row,shift,lead.t,j)) return;
      // 有同一幀跟車保護時，只有校正後的實際位置更靠上游才接手，不重複扣時。
      f.time=f.raw=time; f.p=at; previous.set(f.key,at);
      holds.delete(f.key); active.delete(f.key);
      const last=clocks.get(f.t);
      last.time=last.raw=time; last.p=at;
      checked=-Infinity; pairs=[];
      return true;
    }
    // 車身已經相交，依本輪實報與正在占用的車判斷。不能把所有未報到站視為已出站。
    function resolvePlatform(a,b,r,x,y,len) {
      function limit(f,lead,entry,u,v) {
        if (!grounded(f) || lead.t._crowdV!=null || lead.t.stops._prevNight ||
            lead.row?.status!==2 || lead.row.day!==f.t._rday || !Number.isInteger(lead.row.stopIndex) ||
            Math.abs(now-lead.raw-lead.row.delay*60)>30) return;
        const i=f.p.stopIndex,j=lead.p.stopIndex,A=f.t.stops,B=lead.t.stops;
        const a=A[i], b=B[j], next=A[i+1], bound=entry+v-lead.h-f.h-BUFFER_M;
        if (!a || !b || !next || lead.row.stopIndex>j) return;
        // 始發車與前車同一輪報本站、推算同秒離站。只補足已有保護的小幅清尾不足，
        // 保留原車序，兩班都不得離開回報站至下一站的共同跑段。
        if (i===0 && j>0 && f.raw>f.time && lead.raw===lead.time && !f.p.dwell && !lead.p.dwell &&
            u<v && f.h+lead.h-(v-u)<=2*BUFFER_M && grounded(lead) &&
            f.row.stopIndex===i && lead.row.stopIndex===j && f.row.sta && f.row.sta===lead.row.sta &&
            a.stop!==false && b.stop!==false && a.name===b.name && next.name===B[j+1]?.name &&
            a.depSec===f.row.eventSec && b.depSec===lead.row.eventSec &&
            a.depSec+f.row.delay*60===b.depSec+lead.row.delay*60 &&
            Number.isFinite(f.row.elapsedSec) && f.row.elapsedSec>=0 && f.row.elapsedSec===lead.row.elapsedSec &&
            Math.abs(now-f.raw-f.row.delay*60)<.001 && Math.abs(now-lead.raw-lead.row.delay*60)<.001) {
          const source=a.depSec+f.row.delay*60+f.row.elapsedSec;
          if (now>=source && now-source<=150) return apply(f,lead,bound);
        }
        // 原有跟車間距以線性估算。同一車段已有保護，沿原曲線反算不足的幾公尺。
        if (!f.p.dwell && !lead.p.dwell && f.raw>f.time && u<v && lead.time===lead.raw &&
            a.name===b.name && next.name===B[j+1]?.name &&
            (a.depSec+f.row.delay*60>b.depSec+lead.row.delay*60 || f.row.stopIndex===i && lead.row.stopIndex<j))
          return apply(f,lead,bound);
        // 同向前車仍占月台，後車剛要通過。即使前車的最新回報在更早的站，
        // 僅在兩車共用同一進出站段、先後順序與時刻皆相符時，沿後車原曲線留車距。
        if (!f.p.dwell && next.name===b.name && lead.p.dwell && u<v && j>0 &&
            grounded(lead) && lead.row.stopIndex<j && lead.time===lead.raw && f.time===f.raw && lead.time===b.depSec && b.stop!==false && b.depSec>b.arrSec &&
            f.row.stopIndex===i && Number.isFinite(f.row.elapsedSec) && f.row.elapsedSec>=0 &&
            Number.isFinite(lead.row.elapsedSec) && lead.row.elapsedSec>=0 &&
            a.name===B[j-1].name && next.stop===false && !next._plannedDwell &&
            A[i+2] && A[i+2].name===B[j+1]?.name && next.depSec>f.time && next.arrSec===next.depSec &&
            // 若通過車還要連續通過下一站，且另一班誤點較多、下一站辦客，
            // 這組車序由上方 entering 核對。證據不足時不可反過來扣住通過車。
            !(adjust?.estimate && A[i+2].stop===false && B[j+1].stop!==false &&
              lead.row.delay>f.row.delay && next.depSec-f.time<=30) &&
            a.depSec+f.row.delay*60>B[j-1].depSec+lead.row.delay*60 &&
            next.arrSec+f.row.delay*60>b.depSec+lead.row.delay*60)
          return apply(f,lead,bound);
        if (!f.p.dwell && next.name===b.name && lead.p.dwell && u<v &&
            (next.stop!==false && lead.row.stopIndex===j ||
            lead.row.sta && lead.row.sta===f.row.sta && lead.row.stopIndex===j-1 && b.depSec<=lead.raw))
          return apply(f,lead,bound);
        if (!f.p.dwell || f.row.stopIndex>=i || a.name!==b.name || a.stop===false) return;
        // 後車尚未報到，先到者已回報本站。只可校正在該站進站端的後車。
        if (lead.row.stopIndex===j && a.arrSec+f.row.delay*60>=b.arrSec+lead.row.delay*60)
          return apply(f,lead,bound,true);
        // 兩班都還在同一上游站。中間必須同序且均不停，例如鶯歌至桃園的鳳鳴。
        if (!lead.p.dwell || f.row.sta!==lead.row.sta || !f.row.sta || b.stop===false ||
            i-f.row.stopIndex!==j-lead.row.stopIndex || next.name!==B[j+1]?.name ||
            a.arrSec+f.row.delay*60<=b.arrSec+lead.row.delay*60) return;
        for (let l=1;l<i-f.row.stopIndex;l++)
          if (A[i-l].name!==B[j-l].name || A[i-l].stop!==false || B[j-l].stop!==false) return;
        return apply(f,lead,bound,true);
      }
      return limit(a,b,r.a,x,y) || limit(b,a,r.b,y,x);
    }

    // 過表定終點才首次現身，可能與同向行駛中、仍在平滑校時的前車重疊。
    // 只調整新車第一次可見的等待。前車須連續占用，且兩班均從同一站離開。
    function lateFollower(f,lead,bound) {
      const p=f.row, q=lead.row, prev=clocks.get(f.t), owner=clocks.get(lead.t);
      if (!p?.lateEntry || !grounded(f) || prev?.at!==now || prev.continuous || prev.pinned ||
          owner?.at!==now || !owner.continuous || owner.pinned || lead.t.stops._prevNight ||
          !p.sta || f.p.dwell || lead.p.dwell) return;
      const i=f.p.stopIndex,j=lead.p.stopIndex,A=f.t.stops,B=lead.t.stops;
      // 晚報車初次可見，前車仍占用同一站間。無前車實報時只保護現有車尾，不推算其誤點。
      if (!q && adjust.missing?.(lead.t) && lead.time===now && lead.raw===now &&
          i>0 && p.stopIndex===i-1 && p.eventSec===A[i-1].depSec && p.elapsedSec>=0 && !p.repeated &&
          !A[i]._plannedDwell && !B[j]._plannedDwell &&
          A[i].stop!==false && B[j].stop!==false && A[i].name===B[j].name &&
          A[i+1] && A[i+1].name===B[j+1]?.name && A[i+1].stop!==false && B[j+1].stop!==false &&
          A.at(-1).arrSec<now && f.raw<A.at(-1).arrSec && p.delay>0 && f.raw===now-p.delay*60) {
        return apply(f,lead,bound);
      }
      if (p.sta!==q?.sta || q.day!==p.day || q.status!==2 || !q.repeated ||
          !(q.elapsedSec>=0) || !(lead.time>=q.eventSec)) return;
      if (A[i].stop!==false || B[j].stop!==false || A[i]._plannedDwell || B[j]._plannedDwell ||
          A[i].name!==B[j].name || !A[i+1] || A[i+1].name!==B[j+1]?.name) return;
      apply(f,lead,bound);
    }
    function following(a,b,r,x,y,len) {
      const {t:A,row:p}=a, {t:B,row:q}=b;
      const i=a.p.stopIndex, j=b.p.stopIndex, sa=A.stops, sb=B.stops;
      if (Math.abs(x-y)>=a.h+b.h || Math.min(x-a.h,y-b.h)<0 || Math.max(x+a.h,y+b.h)>len ||
          !p.sta || !q.sta || !Number.isFinite(p.elapsedSec) || !Number.isFinite(q.elapsedSec) || p.elapsedSec<0 || q.elapsedSec<0 ||
          sa[i].name!==sb[j].name || !sa[i+1] || sa[i+1].name!==sb[j+1]?.name ||
          sa[i].stop===false || sb[j].stop===false || Math.abs(now-a.raw-p.delay*60)>.001 || Math.abs(now-b.raw-q.delay*60)>.001) return;
      const offset=(p.delay-q.delay)*60;
      if (p.sta!==q.sta) {
        // 無歷史開頁，兩班實報推算的停站起訖完全相同，整車也在同一段同向月台。
        // 一班已報前站、另一班只報到前兩站，僅從前站出口往後反算足夠清尾的位置。
        if (!a.p.dwell || !b.p.dwell || i<2 || j<2 || a.raw!==a.time || b.raw!==b.time ||
            sa[i].arrSec+offset!==sb[j].arrSec || sa[i].depSec+offset!==sb[j].depSec ||
            sa[i].arrSec>=sa[i].depSec || Math.abs(x-y)>.01) return;
        for (const k of [-2,-1,1]) if (sa[i+k].name!==sb[j+k].name ||
            sa[i+k].stop===false || sb[j+k].stop===false) return;
        const source=p.eventSec+p.delay*60+p.elapsedSec;
        if (!Number.isFinite(source) || now<source || now-source>150 ||
            q.eventSec+q.delay*60+q.elapsedSec!==source ||
            p.eventSec!==sa[p.stopIndex].depSec || q.eventSec!==sb[q.stopIndex].depSec) return;
        if (p.stopIndex===i-1 && q.stopIndex===j-2) apply(b,a,r.b+x-a.h-b.h-BUFFER_M,true);
        if (q.stopIndex===j-1 && p.stopIndex===i-2) apply(a,b,r.a+y-a.h-b.h-BUFFER_M,true);
        return;
      }
      const gap=a.h+b.h+BUFFER_M;
      if (a.p.dwell && b.p.dwell) {
        if (!i||!j||p.stopIndex!==i-1||q.stopIndex!==j-1||sa[i-1].name!==sb[j-1].name||
            sa[i-1].stop===false||sb[j-1].stop===false) return;
        // 同時到站時只用下一個共同辦客站，不以密化的通過秒數定序。
        const arrive=sa[i].arrSec-sb[j].arrSec+offset;
        if (!arrive && (sa[i+1].stop===false || sb[j+1].stop===false)) return;
        const diff=arrive || sa[i+1].arrSec-sb[j+1].arrSec+offset;
        if (diff<0) apply(b,a,r.b+x-gap,true);
        if (diff>0) apply(a,b,r.a+y-gap,true);
        return;
      }
      if (a.p.dwell || b.p.dwell || p.stopIndex!==i || q.stopIndex!==j || (i===0)===(j===0) ||
          sa[i].depSec-sb[j].depSec+offset!==0) return;
      const lead=i?a:b, f=i?b:a, start=i?r.a:r.b, entry=i?r.b:r.a;
      const m=lead.p.stopIndex;
      // 始發與本站再發同時。兩端的辦客時刻都支持先到的車先走，才可重算初始間距。
      if (lead.t.stops[m].arrSec+lead.row.delay*60>=f.t.stops[0].arrSec+f.row.delay*60) return;
      let priority=false;
      for (let k=1;k<f.t.stops.length;k++) {
        const u=lead.t.stops[m+k],v=f.t.stops[k];
        if (!u || u.name!==v.name) return;
        if (u.stop!==false && v.stop!==false) {
          priority=u.arrSec+lead.row.delay*60<v.arrSec+f.row.delay*60;
          break;
        }
      }
      const pos=posAt(lead.t,lead.raw), old=lead.p;
      if (!priority || !(lead.raw>lead.time) || f.time!==f.raw || !pos?.physical || pos.route.path!==old.route.path ||
          pos.stopIndex!==m || pos.chainageM<=old.chainageM || pos.chainageM-start+lead.h>len ||
          pos.chainageM-start-f.p.chainageM+entry>=gap || !clear(lead,pos,f)) return;
      lead.p=pos;
      if (apply(f,lead,entry+pos.chainageM-start-gap)) {
        holds.delete(lead.key); active.delete(lead.key); previous.set(lead.key,pos); lead.time=lead.raw;
        const last=clocks.get(lead.t);
        if (last?.at===now) { last.time=lead.time; last.p=pos; }
      } else lead.p=old;
    }
    for (let i=0;i<actors.length;i++) for (let j=0;j<i;j++) {
      const a=actors[i], b=actors[j];
      if (Math.abs(a.p.lat-b.p.lat)>SINGLE_M/80000 || Math.abs(a.p.lon-b.p.lon)>SINGLE_M/80000) continue;
      for (const r of commonRuns(a.p.route,b.p.route)) {
        const x=a.p.chainageM-r.a, y=b.p.chainageM-r.b, len=r.endA-r.a;
        if (x+a.h<=0 || y+b.h<=0 || x-a.h>=len || y-b.h>=len) continue;
        if (adjust?.outage && r.same && a.t._rday===b.t._rday &&
            (terminalQueue(a,b,x,y,len) || terminalQueue(b,a,y,x,len))) break;
        if (r.same ? Math.abs(x-y)>=a.h+b.h : x+y>=len+a.h+b.h) continue;
        if (a.t._rday!==b.t._rday) break;
        if (adjust?.outage) { if (r.same && !inferFollower(a,b)) inferFollower(b,a); break; }
        if (adjust?.overnight && !(adjust.overnight.has(a.t) && adjust.overnight.has(b.t))) break;
        if (!r.same && !!a.t.stops._prevNight!==!!b.t.stops._prevNight) {
          if (!overnightPass(a,b,r,r.a,r.b)) overnightPass(b,a,r,r.b,r.a);
          break;
        }
        if (adjust?.overnight) break;
        if (!r.same && (!grounded(a)||!grounded(b))) {
          if (!late && !a.row) absent(a,b,r.a,r.b,len);
          else if (!late && !b.row) absent(b,a,r.b,r.a,len);
          else if (!passReport(a,b,r,r.a,r.b)) passReport(b,a,r,r.b,r.a);
          break;
        }
        if (late && r.same && Math.min(x-a.h,y-b.h)>=0 && Math.max(x+a.h,y+b.h)<=len) {
          const gap=a.h+b.h+BUFFER_M;
          if (x<y) lateFollower(a,b,r.a+y-gap);
          if (y<x) lateFollower(b,a,r.b+x-gap);
          break;
        }
        if (!late && r.same && a.p.dwell!==b.p.dwell &&
            (a.p.dwell ? clearPassing(b,a,r.b,r.a,len) : clearPassing(a,b,r.a,r.b,len))) break;
        if (!late && r.same && (arriving(a,b,x,y,len) || arriving(b,a,y,x,len))) break;
        if (!late && r.same && (entering(a,b) || entering(b,a))) break;
        if (!late && r.same && resolvePlatform(a,b,r,x,y,len)) break;
        if (late || !grounded(a) || !grounded(b)) break;
        if (r.same) { following(a,b,r,x,y,len); break; }
        // 兩車都已進入且還沒錯身，較先進入者先行。只在共用段確實有車時才套用。
        if (Math.abs(x+y-len)<a.h+b.h && (alignMeet(a,b,r.a,r.endB)||alignMeet(b,a,r.b,r.endA))) break;
        if (alignMeet(a,b,r.a,r.endB,true)||alignMeet(b,a,r.b,r.endA,true)) break;
        const u=age(a,r.a-a.h),v=age(b,r.b-b.h);
        if (u>v) waitBeforeEntry(b,a,r.b,v,u);
        if (v>u) waitBeforeEntry(a,b,r.a,u,v);
        if (Number.isNaN(u)) throughEntry(a,b,r.a,r.b,v);
        else if (Number.isNaN(v)) throughEntry(b,a,r.b,r.a,u);
        break;
      }
    }
  };

  // 回到實報時不可壓回重建時已清尾的對向道岔。若需保留清尾距離，
  // 僅沿本段原有的運動曲線反查距實報最近的位置，不調整其他列車。
  protect.openingCorrection=(tr,history,target,obs,contacts,roster,at,current,lengthOf,reports)=>{
    const p=at(tr,history), raw=at(tr,target), h=lengthOf(tr)/2;
    if (!p?.physical || !raw?.physical || p.dwell || raw.dwell || p.stopIndex!==obs.stopIndex ||
        raw.stopIndex!==p.stopIndex || raw.route!==p.route || !(raw.chainageM<p.chainageM)) return;
    let hit=false, floor=raw.chainageM, end=p.chainageM;
    for (const b of roster) {
      if (b===tr || b.sys!=='tra_sched' || b.loop) continue;
      const q=current(b);
      if (!q?.physical) continue;
      const k=lengthOf(b)/2;
      for (const r of commonRuns(p.route,q.route)) {
        const z=q.chainageM;
        if (p.chainageM+h+THROAT_M<=r.a || raw.chainageM-h-THROAT_M>=r.endA ||
            z-k-THROAT_M>=r.endB || r.same && z+k+THROAT_M<=r.b) continue;
        if (!r.same) {
          if (!contacts.has(b) || !(p.chainageM-h>r.endA+THROAT_M)) return;
          floor=Math.max(floor,r.endA+h+THROAT_M);
        } else {
          const center=r.a+z-r.b;
          if (p.chainageM>=center) floor=Math.max(floor,center+h+k+THROAT_M);
          else {
            end=Math.min(end,center-h-k-THROAT_M);
            const other=reports.get(String(b.train));
            if (!contacts.has(b) && !q.dwell && p.chainageM+h>center-k &&
                Math.max(r.a,p.chainageM-h,center-k)<Math.min(r.endA,p.chainageM+h,center+k) &&
                other?.status===2 && !b.stops._prevNight &&
                other.sta===obs.sta && other.day===obs.day && b._rday===obs.day && b._crowdV==null &&
                other.stopIndex===q.stopIndex && b.stops[q.stopIndex]?.name===tr.stops[p.stopIndex]?.name &&
                other.eventSec+other.delay*60<obs.eventSec+obs.delay*60) hit=true;
          }
        }
      }
    }
    if (!hit || floor>end) return;
    let lo=target,hi=floor===raw.chainageM?target:history;
    for (let i=0;i<24 && lo<hi;i++) {
      const mid=(lo+hi)/2, test=at(tr,mid);
      if (!test || test.route!==p.route || test.stopIndex!==p.stopIndex) return;
      if (test.chainageM<floor) lo=mid;
      else hi=mid;
    }
    const placed=at(tr,hi);
    if (placed?.route!==p.route || placed.dwell || placed.stopIndex!==p.stopIndex ||
        !(placed.chainageM>=floor && placed.chainageM<=end)) return;
    // 下一幀用實際顯示的首幀接續車序，不能沿用局部重建的舊位置。
    const a=clocks.get(tr);
    if (a && a.time===history) { a.raw=a.time=hi; a.p=placed; a.s=placed.chainageM; }
    return hi;
  };
  // 同一批次兩班對向車都在同站增報一分後又回到原值，只有開頁重建的
  // 其中一班仍帶上一包的平滑差。車心已經錯身才可照當輪原時差定位。
  protect.openingLag=(tr,now,frames,obs,contacts,roster,posAt,current,lengthOf)=>{
    const a=clocks.get(tr), row=obs.get(String(tr.train));
    if (!contacts.has(tr) || !a || a.at!==now || a.pinned || a.raw!==a.time || active.has(a.key) || !(frames?.length>=3)) return;
    const confirmed=(t,r)=>{
      if (r?.status!==2 || !r.sta || !r.day || r.day!==t._rday || !Number.isInteger(r.delay) ||
          !Number.isInteger(r.stopIndex) || r.eventSec!==t.stops[r.stopIndex]?.depSec ||
          t._crowdV!=null || t.stops._prevNight || r.anchored || r.advance) return false;
      const stamp=r.eventSec+r.delay*60+r.elapsedSec;
      if (!Number.isFinite(r.elapsedSec) || !(now>=stamp && now-stamp<=150)) return false;
      return frames.slice(-3).every((f,i)=>{
        const rows=f.trains.filter(q=>String(q?.no)===String(t.train));
        return rows.length===1 && rows[0].sta===r.sta && rows[0].status===2 && rows[0].delay===r.delay+(i===1?1:0);
      });
    };
    if (!confirmed(tr,row)) return;
    const time=now-row.delay*60;
    if (!(time>a.time && time-a.time<60)) return;
    const old=a.p??posAt(tr,a.time), pos=posAt(tr,time), i=row.stopIndex;
    if (!old?.physical || !pos?.physical || old.dwell || pos.dwell || old.stopIndex!==i ||
        pos.stopIndex!==i || old.route!==pos.route || !(pos.chainageM>old.chainageM) ||
        tr.stops[i].stop===false || tr.stops[i]._plannedDwell) return;
    const h=lengthOf(tr)/2;
    let hit=false;
    for (const other of roster) {
      if (other===tr || other.sys!=='tra_sched' || other.loop) continue;
      const b=clocks.get(other);
      const p=current(other);
      if (!p?.physical || Math.abs(p.lat-old.lat)>SINGLE_M/80000 || Math.abs(p.lon-old.lon)>SINGLE_M/80000) continue;
      const l=lengthOf(other)/2;
      for (const r of commonRuns(old.route,p.route)) {
        const x=old.chainageM-r.a, end=pos.chainageM-r.a, y=r.same ? p.chainageM-r.b : r.endB-p.chainageM;
        if (Math.max(0,x-h-THROAT_M,y-l)>=Math.min(r.endA-r.a,end+h+THROAT_M,y+l)) continue;
        const q=obs.get(String(other.train)),j=p.stopIndex;
        if (r.same || x<y || end-y<=h+l+THROAT_M || contacts.has(other) || b?.at!==now || b.pinned ||
            b.time!==now-q?.delay*60 || p.dwell || !confirmed(other,q) ||
            q.sta!==row.sta || q.day!==row.day || q.stopIndex!==j+1 || other.stops[j+1]?.stop!==false ||
            other.stops[j+1]._plannedDwell || other.stops[j+1].name!==tr.stops[i].name ||
            other.stops[j].name!==tr.stops[i+1]?.name) return;
        if (Math.max(0,x-h,y-l)<Math.min(r.endA-r.a,x+h,y+l)) hit=true;
      }
    }
    if (!hit) return;
    a.p=pos; a.time=a.raw=time;
    return pos;
  };
  protect.active=active;
  protect.initialContacts=initialContacts;
  protect.openingFrames=openingFrames;
  // 局部重建後下一幀要重新收齊全線的車對。
  protect.refreshPairs=()=>{ checked=-Infinity; pairs=[]; };
  return protect;
}
