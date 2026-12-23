// 搭配 verify_physical_no_overlap.mjs 的瀏覽器環境，走實際的每分鐘輪詢、誤點校時、進路和畫面取樣。
// TEST_DATE=2026-12-20 TRA_DAY_REPLAY=/path/to/minutes.jsonl FOCUS_STATION=二水 node scripts/verify_physical_no_overlap.mjs
// 輸入來自 build_tra_live_replay.py，每行 {t: Unix 秒, body: tra-live 回應}。不讀外網、不修改班表。
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';

export async function replayDay(page,setup,date,input,output,station) {
  // TRA_HOURLY_START=1 在每小時指定分鐘開頁，獨立於整日連播。
  // TRA_MINUTE_START=1 每分鐘獨立開頁並觀察一分鐘，全天剛好各秒一次。
  // TRA_CLOCK_AUDIT=1 獨立檢查每秒的畫面與本班時鐘，保留所有重疊事件。
  const clockAudit=process.env.TRA_CLOCK_AUDIT==='1';
  // 上限實驗（只供量測，不是產品行為）：RAIL_LOOKAHEAD=N 讓每一包先看到之後 N 分鐘的實報，
  // 等同畫面延後 N 分鐘顯示。用來分辨互穿有多少來自誤點晚報。
  const lookN=Number(process.env.RAIL_LOOKAHEAD||0);
  const inspect=String(process.env.TRA_CLOCK_TRAINS||'').split(',').filter(Boolean);
  const minute=process.env.TRA_MINUTE_START==='1';
  // 兩種考卷分開。帶歷史時只採當輪之前已收到的記錄，缺歷史的分鐘照常檢查。
  const recentMinute=process.env.TRA_MINUTE_RECENT==='1';
  if (recentMinute && !minute) throw Error('TRA_MINUTE_RECENT 需搭配逐分鐘開頁');
  if (minute && (process.env.TRA_HOURLY_START==='1'||process.env.TRA_START_MINUTE))
    throw Error('不可混用逐分鐘與分時開頁');
  const hourly=minute || process.env.TRA_HOURLY_START==='1';
  const startMinute=hourly ? Number(process.env.TRA_START_MINUTE||0) : 0;
  if (!Number.isInteger(startMinute) || startMinute<0 || startMinute>57) throw Error('開頁分鐘必須為 0 到 57');
  const minutes=minute?1:hourly?3:60;
  const midnight=Date.parse(date+'T00:00:00+08:00');
  const rows=readFileSync(input,'utf8').trim().split(/\r?\n/).map(line=>JSON.parse(line));
  if (rows.length!==1440 || rows.some((r,i)=>r.t*1000!==midnight+i*60000 || !Array.isArray(r.body?.trains)))
    throw Error('回放檔需完整涵蓋指定日期的 1,440 分鐘');
  if (date!==setup.serviceDate || setup.traTotal!==setup.hasCovered || !setup.physicalReady)
    throw Error('班表服務日或實體路徑覆蓋不符');
  const meta=await page.evaluate(({midnight,station,clockAudit,inspect,lookN})=>{
    const lookStats={rows:0,changed:0,pinned:0};
    function foresee(all,k,s) {
      const body=all[k], srcMs=Date.parse(body.at), fut=[];
      for (let j=k+1;j<=k+lookN && j<all.length;j++) {
        const m=new Map();
        for (const r of all[j].trains) {
          const n=String(r?.no??'').trim(), o=m.get(n);
          if (!o || Number(r.delay)>Number(o.delay)) m.set(n,r);
        }
        fut.push(m);
      }
      const trains=body.trains.map(raw=>{
        const no=String(raw?.no??'').trim();
        lookStats.rows++;
        if (!no || Number(raw.status)!==2) return raw;
        const tr=traLiveTrain(no), row={no,delay:Number(raw.delay)||0,sta:String(raw.sta??''),status:2};
        const ev=tr && traLiveStationEvent(tr,row,srcMs);
        if (!ev) return raw;
        let d=row.delay;
        for (const m of fut) {
          const f=m.get(no);
          if (!f) break;
          if (String(f.sta)!==row.sta) {
            const d2=Number(f.delay)||0;
            const next=traLiveStationEvent(tr,{no,delay:d2,sta:String(f.sta),status:2},srcMs);
            if (next && next.stopIndex>ev.stopIndex && d2>d) d=d2;
            break;
          }
          d=Number(f.delay)||0;
        }
        if (d===row.delay) return raw;
        lookStats.changed++;
        const st=tr.stops[ev.stopIndex];
        let before=st.arrSec-(s-d*60);
        before=((before%86400)+86400+43200)%86400-43200;
        if (before>0 && st.stop!==false) { lookStats.pinned++; return {...raw,delay:d,status:1}; }
        return {...raw,delay:d};
      });
      return {...body,trains};
    }
    const ref=station && state.stnInfoMap[traStnKey(station)];
    if (station && !ref) throw Error('無此站 '+station);
    const roster=state.trains.filter(tr=>tr.sys==='tra_sched'&&!tr.loop);
    const tmeta={};
    for (const t of roster) {
      const m=__modelOf(t);
      if (!m || Math.abs(m.lengthM-railIslandPhysical.formationLengthM(t))>.001)
        throw Error('編組與畫面不同 '+t.train);
      tmeta[t.train]={id:m.id,len:m.lengthM,st:t.stops.map(s=>[s.name,s.arrSec,s.depSec,s.stop!==false,!!s._plannedDwell])};
    }
    state.playing=state.clockAtNow=true;
    state.simSec=0; state.live=null;
    __reset(); _easedShift.clear(); _traLiveStationObs.clear(); _traGateEp.on=false;
    Date.now=()=>midnight+state.simSec*1000;
    Object.defineProperty(performance,'now',{configurable:true,value:()=>state.simSec*1000});
    const audit=clockAudit ? {positions:0,checks:0,unreportedDwell:0,trackHolds:0,withTDX:0,
      clockMismatch:0,platformPins:0,physicalMismatch:0,unexpectedStops:0,
      observedArrivals:0,observedDepartures:0,nominalDwellSeconds:0,atReportBoundary:0,
      inputRows:0,excluded:[],errors:[],
      previewSeconds:0,previewOutside:0,positionMismatch:0,inferMismatch:0,inferredSeconds:0,
      followSeconds:0,followMax:0,followMismatch:0,leadSeconds:0,leadMax:0,
      inferred:{},plannedDwell:0,details:{previewOutside:[],positionMismatch:[],inferMismatch:[],clockMismatch:[],followMismatch:[]},behind:0,ahead:0,maxBehind:null,maxAhead:null,samples:[]} : null;
    const wanted=new Set(inspect);
    const note=(k,o)=>{ if (audit.details[k].length<20) audit.details[k].push(o); };
    let inferNow=new Map();
    function checkClock(tr,p,sec) {
      const no=String(tr.train), delay=liveDelaySec(tr), st=tr.stops;
      const own=trainPosAt(tr,sec-delay), lag=blockHoldSec(tr), q=lag ? trainPosAt(tr,sec-delay-lag) : own;
      const brief=x=>x?{i:x.stopIndex,dwell:!!x.dwell,ch:x.chainageM,route:x.route?.id}:null;
      audit.checks++;
      // 已申報的落後（跟車、讓對向）不超過 60 秒、提前（讓對向先走完）不超過 30 秒，而且停在哪個正式停靠站要跟本班自己的時鐘相同。
      if (lag) {
        const at=x=>x?.dwell && st[x.stopIndex].stop!==false ? x.stopIndex : null;
        if (lag>0) { audit.followSeconds++; audit.followMax=Math.max(audit.followMax,lag); }
        else { audit.leadSeconds++; audit.leadMax=Math.max(audit.leadMax,-lag); }
        if (!(lag>=-30 && lag<=60) || at(own)!==at(q)) {
          audit.followMismatch++;
          note('followMismatch',{no,sec,delay,lag,own:brief(own),screen:brief(q)});
        }
      }
      const same=!!p===!!q && (!q || (p.route?.id===q.route?.id && p.stopIndex===q.stopIndex &&
          p.dwell===q.dwell && Math.abs(p.chainageM-q.chainageM)<.001));
      if (!same) {
        // 始發預覽：本班時鐘還沒到首站時刻，畫面把車放在首站月台。條件由這裡獨立算出。
        if (p && !q) {
          const r=window.railIslandPhysical?.record?.(tr), start=r?r.schedule[0].arrSec:st[0].arrSec;
          const clock=schedWrapT(st,sec-delay,r?r.maxHold:0);
          const at0=trainPosAt(tr,start);
          const okTime=Math.max(clock,clock+delay)>=start-180;
          const okPos=at0 && p.stopIndex===0 && p.dwell && p.route?.id===at0.route?.id &&
            at0.stopIndex===0 && Math.abs(p.chainageM-at0.chainageM)<.001;
          audit.positions++;
          if (okTime && okPos) { audit.previewSeconds++; return; }
          audit.previewOutside++;
          note('previewOutside',{no,sec,okTime,okPos,start,clock,delay,p:brief(p)});
          return;
        }
        audit.positionMismatch++;
        note('positionMismatch',{no,sec,delay,screen:brief(p),clock:brief(q)});
        if (p) audit.positions++;
        return;
      }
      if (!p) return;
      audit.positions++;
      if (lag && !traLiveFollowOn() || blockRunDelay(tr)!==delay) audit.trackHolds++;
      // 逐秒從名冊獨立反查停站區間，包含有些實體路徑中途才投影的辦客站。
      // 進站秒和表定離站秒都還在月台，下一秒才在站外。時間更正可能跳過邊界。
      const stop=st[p.stopIndex], t=schedWrapT(st,sec-delay-lag,0);
      if (!(Math.abs(p.rawTime-t)<.001) || p.estimatedHoldSec>0) {
        audit.physicalMismatch++;
        if (audit.errors.length<5) audit.errors.push({no,sec,t,raw:p.rawTime,hold:p.estimatedHoldSec});
      }
      const i=p.stopIndex;
      const dwell=stop.stop!==false && t>=stop.arrSec && t<=stop.depSec;
      const pastStop=st[i+1] && t>=st[i+1].arrSec && st[i+1].stop!==false;
      if (t<stop.arrSec || pastStop || stop.stop!==false && dwell!==!!p.dwell) {
        audit.unexpectedStops++;
        if (audit.errors.length<5) audit.errors.push({no,sec,t,i,dwell,actual:p.dwell,stop:stop.name});
      }
      if (dwell) {
        audit.nominalDwellSeconds++;
        if (t===stop.arrSec) audit.observedArrivals++;
        if (t===stop.depSec) audit.observedDepartures++;
        if (sec%60===0) audit.atReportBoundary++;
      }
      if (p.dwell && stop.stop===false && stop.depSec>stop.arrSec) {
        if (stop._plannedDwell) audit.plannedDwell++; else audit.unreportedDwell++;
      }
      const obs=state.live.obs?.get(no);
      const current=obs?.day===tr._rday && Number.isFinite(obs.delay) && tr._crowdV==null;
      const diff=current ? delay-obs.delay*60 : null;
      const sample=()=>({no,sec,from:stop.name,to:st[p.stopIndex+1]?.name,dwell:!!p.dwell,tdx:obs?.delay,
        station:st[obs?.stopIndex]?.name,status:obs?.status,shift:delay,diff,ageSec:(Date.now()-state.live.srcMs)/1000});
      if (current) {
        audit.withTDX++;
        if (reportedPlatform(tr)!=null) audit.platformPins++;
        else if (diff!==0) {
          const e=inferNow.get(no);
          // 已申報的推定留站：超出 TDX 誤點的秒數必須等於申報值（log[6]，四捨五入到整秒）；申報 0 的只能差半秒以內。
          if (e && e[2]===tr._rday && Math.abs(diff-e[6])<=(e[6]>0?1:.5)) {
            audit.inferredSeconds++;
            audit.inferred[e[4]]=(audit.inferred[e[4]]||0)+1;
          } else if (e && e[2]===tr._rday) {
            audit.inferMismatch++;
            note('inferMismatch',{no,sec,diff,declared:e[6],why:e[4]});
          } else {
            audit.clockMismatch++;
            note('clockMismatch',{no,sec,diff,delay,tdx:obs.delay,stopIndex:p.stopIndex});
          }
        }
        if (diff>120) audit.behind++;
        if (diff< -120) audit.ahead++;
        if (diff>(audit.maxBehind?.diff??0)) audit.maxBehind=sample();
        if (diff<(audit.maxAhead?.diff??0)) audit.maxAhead=sample();
      }
      if (wanted.has(no) && (sec%60===0 || sec===27073 || sec===25619)) audit.samples.push(sample());
    }
    let previous=new WeakMap(), recent=new WeakMap(), counted=new WeakMap();
    // 與當秒實際收到的 TDX 誤點比較。沒有回報時不把缺值當作準點，也不以漸變後的值代替原值。
    const timing={}, visible={},protection={};
    // 逐班記錄畫面上的站序變化與收到的實報，供事後核對到離站時間。不影響任何判定。
    const events={}, eventCode=new Map(), reports={}, reportKey=new Map(), stopTimes={};
    function measure(label,seconds) {
      const row=timing[label]??={samples:0,absolute:0,signed:0,over60:0,over120:0,max:0};
      const d=Math.abs(seconds);
      row.samples++; row.absolute+=d; row.signed+=seconds;
      if (d>60) row.over60++;
      if (d>120) row.over120++;
      row.max=Math.max(row.max,d);
    }
    function observe(t,p,sec,last) {
      const delay=state.live.map.get(String(t.train));
      if (delay==null || t._crowdV!=null) return;
      const h=blockHoldSec(t), effective=sec-blockRunDelay(t)-h;
      measure('clock',sec-effective-delay*60);
      measure('hold',h);
      if (!last || last.s!==sec-1) return;
      // 只在有連續取樣時量中途停靠站的第一次實際到、離。位置回校時不重複計算。
      for (const [kind,i] of [['arrive',p.stopIndex],['depart',last.p.stopIndex]]) {
        if (!(i>0 && i<t.stops.length-1)) continue;
        const st=t.stops[i], arrival=kind==='arrive';
        if (st.stop===false || st.depSec<=st.arrSec ||
            (arrival ? !p.dwell || last.p.stopIndex===i : !last.p.dwell || p.dwell || p.stopIndex!==i)) continue;
        let seen=counted.get(t);
        if (!seen) counted.set(t,seen=new Set());
        const key=2*i+Number(arrival);
        if (seen.has(key)) continue;
        seen.add(key);
        const diff=sec-(arrival?st.arrSec:st.depSec)-delay*60;
        measure(kind,diff< -43200?diff+86400:diff>43200?diff-86400:diff);
      }
    }
    // 保存不含本秒的前兩分鐘最大等待，區別既已達上限和相交之後才扣滿。
    function remember(t,s,h) {
      let q=recent.get(t);
      if (!q && !h) return 0;
      if (!q) recent.set(t,q=[]);
      while (q.length && q[0].s<s-120) q.shift();
      const prior=q[0]?.h||0;
      if (h>0) {
        while (q.length && q.at(-1).h<=h) q.pop();
        q.push({s,h});
      } else if (!q.length) recent.delete(t);
      return prior;
    }
    const details=({t,p,m,prior})=>({
      prior,
      n:String(t.train),id:m.id,i:p.stopIndex,st:t.stops[p.stopIndex].name,to:t.stops[p.stopIndex+1]?.name,
      d:!!p.dwell,h:blockHoldSec(t),shift:blockRunDelay(t),raw:liveDelaySec(t),dl:state.live.map.get(String(t.train)),
      routeId:p.route.id,chainageM:p.chainageM,formationFacing:p.formationFacing,lat:p.lat,lon:p.lon
    });
    // 同時量首開前用來判定進路的歷史。不可把互穿提前到畫面出現前就算成零。
    let opening=null, priorHold=new Map();
    const step=updateBlockHolds;
    updateBlockHolds=function(...args) {
      const result=step(...args);
      if (!_traPrime || !opening) return result;
      const sampled=[];
      opening.steps++;
      for (const tr of _traPrime.trains) {
        const p=trainPos(tr,state.simSec), h=blockHoldSec(tr);
        if (h>120 && h>(priorHold.get(tr)||0)+.001 && !railIslandPhysical.protectTracks.active.has(blockKeyOf(tr)))
          throw Error('重建時缺少等待依據 '+state.simSec+' '+tr.train);
        priorHold.set(tr,h);
        if (!p) continue;
        if (!p.physical) throw Error('重建時缺少實體路線 '+tr.train);
        const a=__occupancy(p.route,p.chainageM,__modelOf(tr).lengthM);
        for (const [other,b] of sampled) {
          const {m,keys}=__sharedMetres(a,b);
          if (m>.01) opening.hits.push({s:state.simSec,a:tr.train,b:other,m,edge:keys[0]});
        }
        sampled.push([tr.train,a]);
        opening.positions++;
      }
      return result;
    };
    window.__replayHour=(start,inputs,reset,ahead)=>{
      const all=lookN && ahead?.length ? inputs.concat(ahead) : inputs;
      opening=reset ? {start,frames:inputs[0].recent?.length||0,steps:0,positions:0,hits:[]} : null;
      if (reset) {
        priorHold.clear();
        // 只沿用已載入的班表和靜態幾何。各輪間隔足以讓動態選股走 seek 還原原進路。
        state.live=null;
        __reset(); _easedShift.clear(); _traLiveStationObs.clear(); _traGateEp.on=false;
        if (traInferMode()) traInferReset();
        previous=new WeakMap(); recent=new WeakMap(); counted=new WeakMap();
      }
      const seen=new Set(),found=[],near=[],jumps=[];
      let positions=0;
      for (let s=start;s<start+inputs.length*60;s++) {
        state.simSec=s;
        if (!(s%60)) {
          applyTraLivePayload(lookN ? foresee(all,(s-start)/60,s) : inputs[(s-start)/60]); noteClockSkew(Date.now());
          for (const [no,o] of state.live.obs) {
            if (o.stopIndex==null) continue;
            const key=o.stopIndex+'|'+o.delay+'|'+o.status+'|'+(o.day||'');
            if (reportKey.get(no)===key) continue;
            reportKey.set(no,key);
            (reports[no]??=[]).push([s,o.stopIndex,o.delay,o.status,o.day||'']);
          }
        }
        if (!liveActive()) throw Error('即時模式未生效 '+s);
        updateBlockHolds();
        if (audit && s%60===0) {
          const body=inputs[(s-start)/60];
          for (const row of body.trains) {
            audit.inputRows++;
            const no=String(row.no), accepted=state.live.map.get(no);
            if (accepted!==row.delay) audit.excluded.push({sec:s,no,sta:row.sta,
              raw:row.delay,accepted,carry:state.live.carry?.get(no)?.delay});
          }
        }
        const active=[];
        if (audit) {
          inferNow=new Map();
          const L=window.__traInferLog;
          if (L) for (let i=L.length-1;i>=0 && L[i][0]===s;i--) inferNow.set(L[i][1],L[i]);
        }
        for (const t of roster) {
          const p=trainPos(t,s);
          if (audit) checkClock(t,p,s);
          {
            const code=p ? p.stopIndex*2+(p.dwell?1:0) : -1, old=eventCode.get(t);
            if (old!==code && !(old==null && code<0)) {
              eventCode.set(t,code);
              const id=t.train+'@'+(t._rday||'');
              (events[id]??=[]).push([s,code]);
              if (!stopTimes[id]) stopTimes[id]=t.stops.map(x=>[x.name,x.arrSec,x.depSec,x.stop===false?0:1]);
            }
          }
          if (!p) continue;
          const hold=blockHoldSec(t),owner=railIslandPhysical.protectTracks.active?.get(blockKeyOf(t));
          if (!p.physical || !Number.isFinite(hold) || hold<-30) throw Error('股道或等待異常 '+s+' '+t.train);
          if (hold>120 || owner || protection[t.train]?.open) {
            const z=protection[t.train]??={active:0,over:0,peak:0,maxRun:0,last:-2,run:0};
            if (owner) {
              z.active++;
              z.run=(z.last===s-1?z.run:0)+1;
              z.last=s;
              if (z.run>z.maxRun) { z.maxRun=z.run; z.end=s; z.owner=owner; }
            }
            // 超過一般間距預估時，只能由仍然有效的待避或實體占用增加。
            // 解除後允許受速度限制慢慢回收，不能再憑空增加等待。
            if (hold>120 && !owner && hold>(s===start && reset ? priorHold.get(t)||0 : z.hold||0)+.001)
              throw Error('缺少等待依據 '+s+' '+t.train+' '+hold);
            z.hold=hold; z.lastSeen=s;
            if (hold>120) { z.over++; z.open=true; }
            else if (z.open) { z.open=false; z.released=s; }
            if (hold>z.peak) {
              z.peak=hold; z.at=s;
              // 峰值當秒與最長連續保護的結束可能不同，分開記錄，不把缺報當成準點。
              const obs=state.live.obs?.get(String(t.train)),i=p.stopIndex;
              const delay=obs?.day===t._rday && Number.isFinite(obs.delay)?obs.delay:null;
              z.peakPosition={n:String(t.train),i,d:!!p.dwell,st:t.stops[i].name,to:t.stops[i+1]?.name,
                owner:owner??null,delay,reported:obs?.sta??null,
                difference:delay==null?null:hold+blockRunDelay(t)-delay*60};
            }
          }
          const seenAt=visible[t.train]??={first:s,last:s,seconds:0};
          if (seenAt.last<s-1) seenAt.reappeared=(seenAt.reappeared||0)+1;
          seenAt.last=s; seenAt.seconds++;
          seenAt.lastStop=p.stopIndex;
          const a={t,p,m:__modelOf(t),local:ref && Math.abs(p.lat-ref.lat)<.065 && Math.abs(p.lon-ref.lon)<.07};
          a.prior=remember(t,s,blockHoldSec(t));
          const last=previous.get(t);
          if (last?.s===s-1) {
            const delta=haversineKm(p,last.p)*1000;
            if (delta>100) jumps.push([s,t.train,delta,last.p.stopIndex,p.stopIndex]);
          }
          observe(t,p,s,last);
          previous.set(t,{s,p});
          if (a.local && Math.abs(p.lat-ref.lat)<.029 && Math.abs(p.lon-ref.lon)<.031) near.push([s,details(a)]);
          active.push(a); seen.add(t.train); positions++;
        }
        active.sort((a,b)=>a.p.lat-b.p.lat);
        const occ=a=>a.occ??=__occupancy(a.p.route,a.p.chainageM,a.m.lengthM);
        for (let i=0;i<active.length;i++) for (let j=i+1;j<active.length;j++) {
          const A=active[i], B=active[j];
          if (B.p.lat-A.p.lat>.0035) break;
          const dist=haversineKm(A.p,B.p)*1000, local=A.local&&B.local;
          if (dist>(A.m.lengthM+B.m.lengthM)/2+10 && !(local&&dist<350)) continue;
          const {m,keys}=__sharedMetres(occ(A),occ(B));
          if (m<=.01&&!local) continue;
          const hit={s,a:details(A),b:details(B),dist,m:m>.01?m:0};
          if (local) hit.er=haversineKm(A.p,ref)*1000;
          if (m>.01) {
            hit.edge=keys[0];
            const offset=p=>{
              const i=p.route.edges.findIndex(e=>e.edgeId===hit.edge), e=p.route.edges[i], d=p.route.path.d;
              return e.b>e.a ? [1,p.chainageM-d[i]] : [-1,d[i+1]-p.chainageM];
            };
            const [da,sa]=offset(A.p),[db,sb]=offset(B.p);
            hit.same=da===db; hit.order=(sb-sa)*da;
          }
          found.push(hit);
        }
      }
      const infer=traInferMode() ? window.__traInferLog.splice(0) : null;
      return {timing,visible,protection,found,near,jumps,positions,opening,audit,seen:[...seen],events,reports,stopTimes,lookStats,infer};
    };
    return {tmeta};
  },{midnight,station,clockAudit,inspect,lookN});
  const report={setup,meta,found:[],near:[],jumps:[],positions:0,seconds:0,polls:0,windows:0,pairSeconds:0};
  if (recentMinute) {
    if (!rows.some(r=>r.body.recent?.length)) throw Error('全日沒有任何開頁歷史');
    for (const {t,body} of rows) {
      const history=body.recent??[];
      if (!Array.isArray(history) || history.length>60 ||
          !history.every((v,i)=>v.receivedMs<t*1000 && Date.parse(v.at)<Date.parse(body.at) &&
            (!i || history[i-1].receivedMs<v.receivedMs && Date.parse(history[i-1].at)<Date.parse(v.at))))
        throw Error('開頁歷史含未來、倒序或無效記錄 '+t);
    }
    report.recentMinute=true;
  }
  if (hourly) { report.hourlyStartSeconds=minutes*60; report.startMinute=startMinute; }
  const last=new Map(),seen=new Set();
  // 同一分鐘跨小時走，確保每窗都跨過 seek 門檻，不沿用上一輪動態進路。
  for (let h=0;h<(minute?1440:24);h++) {
    const start=minute?h%24*60+Math.floor(h/24):h*60+startMinute;
    const inputs=rows.slice(start,start+minutes).map(r=>r.body);
    if (minute && !recentMinute && inputs[0].recent?.length) throw Error('逐分鐘開頁不可混入歷史');
    const ahead=lookN ? rows.slice(start+minutes,start+minutes+lookN).map(r=>r.body) : [];
    const block=await page.evaluate(([s,inputs,reset,ahead])=>__replayHour(s,inputs,reset,ahead),[start*60,inputs,hourly,ahead]);
    if (lookN) report.lookStats=block.lookStats;
    if (hourly) (report.openings??=[]).push(block.opening);
    for (const row of block.found) if (row.edge) {
      const key=[row.a.n,row.b.n].sort().join('/');
      if (minute && row.s===start*60 || last.get(key)!==row.s-1) report.windows++;
      report.pairSeconds++; last.set(key,row.s);
    }
    for (const k of ['found','near','jumps']) report[k].push(...block[k]);
    for (const n of block.seen) seen.add(n);
    if (block.infer) (report.infer??=[]).push(...block.infer);
    if (clockAudit) report.audit=block.audit;
    report.timing=block.timing;
    report.visible=block.visible; report.protection=block.protection;
    if (!minute) { report.events=block.events; report.reports=block.reports; report.stopTimes=block.stopTimes; }
    report.positions+=block.positions; report.seconds+=inputs.length*60; report.polls+=inputs.length;
    if (!minute || h%24===23) console.log(h+1,minute?'次逐分鐘開頁':hourly?'次開頁（每小時第 '+startMinute+' 分）':'小時',report.windows,'段',last.size,'組',report.pairSeconds,'車對秒');
  }
  report.observed=[...seen]; report.pairs=last.size;
  if (Object.values(report.visible).reduce((n,v)=>n+v.seconds,0)!==report.positions)
    throw Error('顯示秒數與全日位置筆數不符');
  mkdirSync(path.dirname(output),{recursive:true});
  if (clockAudit && report.audit) {
    const planned=Object.values(meta.tmeta).filter(t=>t.st.some(x=>x[4]));
    report.audit.plannedDwellTrains=planned.length;
    report.audit.plannedDwellStops=planned.reduce((n,t)=>n+t.st.filter(x=>x[4]).length,0);
  }
  writeFileSync(output,JSON.stringify(report));
  if (clockAudit && (report.audit?.positions!==report.positions ||
      report.audit?.checks!==report.seconds*setup.traTotal || report.audit?.trackHolds ||
      report.audit?.physicalMismatch || report.audit?.unexpectedStops || report.audit?.clockMismatch || report.audit?.unreportedDwell ||
      report.audit?.previewOutside || report.audit?.positionMismatch || report.audit?.inferMismatch || report.audit?.followMismatch))
    throw Error('時鐘檢查未通過，請核對當輪誤點、檢查筆數、額外保護、非辦客站停留、始發預覽、推定申報與跟車申報');
  if (hourly) {
    if (report.seconds!==(minute?86400:4320) || report.polls!==(minute?1440:72) || !seen.size) throw Error('開頁取樣不足');
    return;
  }
  if (seen.size!==setup.traTotal) throw Error('未出現全部班次 '+seen.size+'/'+setup.traTotal);
}
