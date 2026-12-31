/* 新北輕軌逐車觀測模型。純函式；秒值均為絕對 epoch，不依賴瀏覽器時鐘或靜態班次。
 * 方向別標準站間秒：官方 roadmap/danhai.js、ankeng.js，2026-09-30 擷取。
 * 這些秒數只用於未觀測站間推估；最新明確車號的到站倒數才是時間錨點。 */
(function (root) {
  'use strict';
  const TTL = 150, DWELL = 30;
  // 官方暫時沒列某台車時不收車：照最後的軌跡開到終點，在月台等它被列成下一班。HOLD＝最後一次列到後最多等多久、
  // BERTHS＝終點站的股道數。12-31 實錄：到終點後沒被列出的車，八成在 8 分鐘內又出現。
  const HOLD = 600, BERTHS = 2;
  const ROUTES = {
    V: { feed: 'danhai', route: 3, codes: ['V01','V02','V03','V04','V05','V06','V07','V08','V09','V10','V11'],
      up: [130,90,105,75,50,125,145,100,130,140], down: [150,95,110,70,50,120,105,100,210,140] },
    VB: { feed: 'danhai', route: 4, codes: ['V01','V02','V03','V04','V05','V06','V07','V08','V09','V28','V27','V26'],
      up: [130,95,110,75,60,125,115,95,140,165,215], down: [145,100,110,70,60,120,105,130,170,155,210] },
    K: { feed: 'ankeng', route: 1, codes: ['K01','K02','K03','K04','K05','K06','K07','K08','K09'],
      up: [70,110,120,100,180,100,220,160], down: [90,120,110,120,170,90,210,160] },
  };
  const fresh = (at, now) => Number.isFinite(at) && Number.isFinite(now) && now-at >= -5 && now-at <= TTL;
  const seconds = value => value == null || String(value).trim()==='' || !Number.isFinite(Number(value)) || Number(value)<0 || Number(value)>7200 ? null : Number(value);
  const lineFor = (feed, route) => Object.keys(ROUTES).find(id=>ROUTES[id].feed===feed && ROUTES[id].route===Number(route));
  function rows(feed, src, branches = false) {
    const out=[];
    if(!['danhai','ankeng'].includes(feed) || !Array.isArray(src && src.gpsData))return out;
    src.gpsData.forEach((group,gi)=>{
      if(!group || typeof group!=='object' || gi >= (feed==='ankeng'?2:6))return;
      const dir=(feed==='ankeng'?gi===0:gi<=2)?1:-1;
      for(const [code,row] of Object.entries(group)){
        if(!row || row.routeId==null)continue;
        const primary=lineFor(feed, row.timeRouteId==null?row.routeId:row.timeRouteId);
        const car=/^\d{1,8}$/.test(String(row.carNum||'').trim())?String(row.carNum).trim():null;
        const add=(lineId,value)=>{
          if(!lineId)return false;
          const si=ROUTES[lineId].codes.indexOf(code),sec=seconds(value);
          if(si<0 || sec==null)return false;
          // time3/time4 可屬另一台車；只能把 primary time、車輛路線一致的列連到此車號。
          const identified=!!car && primary===lineId && Number(row.routeId)===ROUTES[lineId].route && sec===seconds(row.time);
          out.push({lineId,si,dir,seconds:sec,code,car:identified?car:null,quality:identified?'observed':'forecast'});
          return true;
        };
        if(branches && feed==='danhai' && (gi===0 || gi===5)){
          const a=add('V',row.time3),b=add('VB',row.time4);
          if(a||b)continue;
        }
        add(primary,row.time);
      }
    });
    return out;
  }
  function sample(train, at) {
    if(!train || at>=train.retireAt || !train.trajectory.length)return null;
    const tr=train.trajectory;
    if(at<=tr[0].epoch)return tr[0].progress;
    for(let i=1;i<tr.length;i++)if(at<=tr[i].epoch){const a=tr[i-1],b=tr[i];return a.progress+(b.progress-a.progress)*(at-a.epoch)/(b.epoch-a.epoch||1);}
    return tr[tr.length-1].progress;
  }
  function run(line, from, to) {
    const route=ROUTES[line];
    return route && Math.abs(to-from)===1 ? (to>from?route.up[from]:route.down[to]) : null;
  }
  function baseTrain(obs, at, arrival = at+obs.seconds) {
    const route=ROUTES[obs.lineId],last=route.codes.length-1,step=obs.dir;
    const origin=step>0?0:last,dest=step>0?last:0,eta=arrival;
    const trajectory=[],calls=[];
    const put=(epoch,progress,stateAfter)=>trajectory.push({epoch,progress,stateAfter});
    // 起點 time 是到站欄位，並非可靠的發車指令（實測 time=4、drivingTime 卻是九分鐘後）。
    if(obs.si===origin){
      put(at,origin,'pending');put(at+TTL,origin,'pending');
      calls.push({stationIndex:origin,arrivalEpoch:at,departureEpoch:null});
    } else {
      put(eta-run(obs.lineId,obs.si-step,obs.si),obs.si-step,'running');
      put(eta,obs.si,obs.si===dest?'terminal':'dwelling');
      let departure=eta+DWELL;
      calls.push({stationIndex:obs.si,arrivalEpoch:eta,departureEpoch:obs.si===dest?null:departure});
      for(let si=obs.si;si!==dest;si+=step){
        put(departure,si,'running');
        const arrival=departure+run(obs.lineId,si,si+step);
        put(arrival,si+step,si+step===dest?'terminal':'dwelling');
        calls.push({stationIndex:si+step,arrivalEpoch:arrival,departureEpoch:si+step===dest?null:arrival+DWELL});
        departure=arrival+DWELL;
      }
    }
    return {lineId:obs.lineId,direction:step>0?2:1,destinationStationIndex:dest,
      publicLabel:obs.car,sourceAt:at,observation:{...obs,at},trajectory,calls,
      // 官方時間不可被動畫 join 的速度上限改寫；0 秒只代表此批回報到站，不是新到站事件。
      sourceCall:{stationIndex:obs.si,arrivalEpoch:at+obs.seconds,departureEpoch:null,basis:'official',sourceAt:at},
      retireAt:at+TTL,pending:obs.si===origin,quality:{source:obs.si===origin?'ntm-pending':'ntm-observed',confidence:1}};
  }
  function travel(line, from, to) {
    if(from===to)return 0;
    const step=to>from?1:-1;let p=from,total=0;
    while(step*(to-p)>1e-8){
      const end=step>0?Math.min(to,Math.floor(p+1e-8)+1):Math.max(to,Math.ceil(p-1e-8)-1);
      const low=Math.floor(Math.min(p,end)+1e-8),sec=step>0?ROUTES[line].up[low]:ROUTES[line].down[low];
      if(!(sec>0))return Infinity;
      total+=Math.abs(end-p)*sec;p=end;
    }
    return total;
  }
  function join(train, previous, now) {
    const old=sample(previous,now),ideal=sample(train,now),step=train.direction===2?1:-1;
    if(old==null || ideal==null || previous.lineId!==train.lineId || previous.direction!==train.direction)return train;
    // 只向前接續上一畫格，不瞬移、不倒退，也不把官方來不及抵達的 deadline 畫成瞬間加速。
    const points=[{epoch:now,progress:old,stateAfter:'running'}];
    let last=points[0],delay=0;
    for(const p of train.trajectory){
      if(p.epoch<=now || step*(p.progress-last.progress)<-1e-8)continue;
      const earliest=last.epoch+travel(train.lineId,last.progress,p.progress)/2;
      const epoch=Math.max(p.epoch+delay,earliest);
      delay=Math.max(delay,epoch-p.epoch);
      points.push({...p,epoch});last=points[points.length-1];
    }
    if(points.length===1){
      // 官方到終點的時刻已過、畫面還差一截：後面沒有別的點可接，要把剩下的路開完，不能停在站外。
      const end=train.trajectory[train.trajectory.length-1];
      points.push(step*(end.progress-old)>1e-8
        ? {...end,epoch:now+travel(train.lineId,old,end.progress)/2}
        : {epoch:train.retireAt,progress:old,stateAfter:'dwelling'});
    }
    train.trajectory=points;
    for(const call of train.calls){
      if(call.arrivalEpoch<=now && step*(old-call.stationIndex)>=-1e-8)continue;
      const p=points.find(p=>Math.abs(p.progress-call.stationIndex)<1e-8 && p.epoch>=call.arrivalEpoch);
      if(p && p.epoch>call.arrivalEpoch){const delta=p.epoch-call.arrivalEpoch;call.arrivalEpoch=p.epoch;if(call.departureEpoch!=null)call.departureEpoch+=delta;}
    }
    if(delay>1 || step*(old-ideal)>.05)train.quality={source:'ntm-constrained',confidence:.5};
    return train;
  }
  // 兩台車在下一批之前（60 秒內）會在站間疊在一起或互相開過去。
  function meets(a, b, now) {
    if(a.direction!==b.direction)return false;
    const step=a.direction===2?1:-1,ca=ROUTES[a.lineId].codes,cb=ROUTES[b.lineId].codes;
    const gap=t=>{
      const p=sample(a,t),q=sample(b,t);
      if(!(p>0 && p<ca.length-1 && q>0 && q<cb.length-1))return null; // 停在起終點的車另有月台，不算
      const i=step>0?Math.ceil(Math.max(p,q)):Math.floor(Math.min(p,q));
      return ca[i]===cb[i]?step*(p-q):null;
    };
    const g=[0,20,40,60].map(s=>gap(now+s)).filter(v=>v!=null);
    return g.some(v=>Math.abs(v)<.12) || g.some(v=>v>0) && g.some(v=>v<0);
  }
  // 這一批沒採用到官方列的車延後收車。官方有列的車要從它身上開過去時才收；
  // 終點月台停不下時，先收最久沒被列出的那台。
  function hold(trains, at, now) {
    const waiting=new Map();
    for(const [car,t]of trains){
      if(t.sourceAt<at){
        const limit=Math.max(t.sourceAt+HOLD,t.trajectory[t.trajectory.length-1].epoch+TTL);
        trains.set(car,t.retireAt>=limit?t:{...t,retireAt:Math.max(t.retireAt,Math.min(limit,at+TTL))});
      }
      if(at-t.sourceAt>TTL && [...trains.values()].some(o=>at-o.sourceAt<=TTL && meets(trains.get(car),o,now))){trains.delete(car);continue;}
      const codes=ROUTES[t.lineId].codes,p=sample(trains.get(car),now);
      if(p===0 || p===codes.length-1){const a=waiting.get(codes[p])||[];a.push(trains.get(car));waiting.set(codes[p],a);}
    }
    for(const a of waiting.values()){
      const late=a.filter(t=>at-t.sourceAt>TTL).sort((x,y)=>x.sourceAt-y.sourceAt);
      for(let extra=a.length-BERTHS;extra>0 && late.length;extra--)trains.delete(late.shift().publicLabel);
    }
  }
  function update(model, feed, src, at, now) {
    if(!fresh(at,now) || !['danhai','ankeng'].includes(feed) || !Array.isArray(src && src.gpsData))return false;
    const feeds=model.feeds||(model.feeds={}),previous=feeds[feed];
    if(previous && at<=previous.at)return false; // 同批快取不續命、不重建軌跡。
    const board=rows(feed,src,true),observations=rows(feed,src).filter(r=>r.car),grouped=new Map();
    for(const row of observations){const a=grouped.get(row.car)||[];a.push(row);grouped.set(row.car,a);}
    const trains=new Map((previous?.trains||[]).filter(t=>t.retireAt>now).map(t=>[t.publicLabel,t]));
    const signatures={},lines={}; // lines：這一批各車號報的路線，下一批用來確認改線不是只報錯一輪。
    for(const [car,rec]of Object.entries(previous?.signatures||{}))if(at-rec.lastSeen<=TTL)signatures[car]=rec;
    for(const [car,choices]of grouped){
      const distinct=new Set(choices.map(o=>`${o.lineId}/${o.dir}/${o.si}/${o.seconds}`));
      if(distinct.size!==1)continue; // 同車出現在矛盾站點／方向，不猜哪筆是真的。
      const obs=choices[0];let old=trains.get(car);lines[car]=obs.lineId;
      if(old && (old.lineId!==obs.lineId || old.direction!==(obs.dir>0?2:1))){
        const was=sample(old,now);
        const origin=obs.dir>0?0:ROUTES[obs.lineId].codes.length-1;
        const oldDest=old.destinationStationIndex;
        const sameTerminal=ROUTES[old.lineId].codes[oldDest]===ROUTES[obs.lineId].codes[origin];
        // 共線段上官方改報另一條線（綠山⇄藍海）：軌道與站序都相同，同一台車原地接著開。
        // 分岔附近常只報錯一輪又改回來，所以連兩批都報新線才換。
        const shared=si=>ROUTES[old.lineId].codes[si]===ROUTES[obs.lineId].codes[si];
        const stale=at-old.sourceAt>TTL; // 靠留車才還在的車，不必再等第二批確認
        const onTrunk=was!=null && old.direction===(obs.dir>0?2:1) && (stale || previous.lines?.[car]===obs.lineId)
          && shared(Math.ceil(was)) && shared(obs.si);
        // 快取可能跳過待發的那一批；在同一終點折返、下一筆已到相鄰站仍可接車。
        // 路線切換只接受真正共用的終點，絕不把 V11 當成 V26。
        const joins=onTrunk || (was!=null && sameTerminal && Math.abs(was-oldDest)<=.1 && Math.abs(obs.si-origin)<=1);
        // 正要開進這個終點、官方已列成下一班：先把剩下的路開完，下一批再接。
        const arriving=was!=null && sameTerminal && obs.si===origin && Math.abs(was-oldDest)<1;
        if(!joins && (!stale || arriving))continue;
        // 留著的車太久沒被列出、又接不上官方新位置：以官方為準，從新位置重新開始。
        old=!joins ? null : {...old,lineId:obs.lineId,direction:obs.dir>0?2:1,
          trajectory:[{epoch:now,progress:onTrunk?was:origin,stateAfter:onTrunk?'running':'pending'}]};
      }
      // 行車中正倒數長期凍結不能續命。起點本就只代表待發，不論秒值都不據此虛構發車。
      const signature=`${obs.lineId}/${obs.dir}/${obs.si}/${obs.seconds}`;
      const prior=signatures[car],since=prior?.signature===signature?prior.since:at;
      signatures[car]={signature,since,lastSeen:at};
      const atOrigin=obs.si===(obs.dir>0?0:ROUTES[obs.lineId].codes.length-1);
      if(!atOrigin && obs.seconds>1 && at-since>45)continue;
      // 連續的「已到站」不是每批又到站一次，不能每次重加一段停站時間。
      const priorCall=old?.lineId===obs.lineId && old.direction===(obs.dir>0?2:1)
        ? old.calls.find(c=>c.stationIndex===obs.si) : null;
      const arrival=obs.seconds<=1 && priorCall && priorCall.arrivalEpoch<=at
        ? Math.max(at-TTL,priorCall.arrivalEpoch) : at+obs.seconds;
      const fresher=baseTrain(obs,at,arrival);
      if(old && at-old.sourceAt>TTL && Math.abs(sample(old,now)-sample(fresher,now))>1)old=null;
      const train=join(fresher,old,now);
      train.vehicleId=`ntm:${feed}:${car}`;
      train.signature=signature;train.signatureSince=since;
      if(train.retireAt>now)trains.set(car,train);
    }
    hold(trains,at,now);
    feeds[feed]={at,rows:board,trains:[...trains.values()],signatures,lines};
    return true;
  }
  function system(model,feed,now){
    const f=model?.feeds?.[feed];if(!f || !fresh(f.at,now))return null;
    const trains=f.trains.filter(t=>sample(t,now)!=null).map(t=>({...t,
      nextCall:!t.pending && t.sourceCall.arrivalEpoch>=now-30 ? t.sourceCall
        : t.calls.find(c=>c.departureEpoch==null?c.arrivalEpoch>=now:c.departureEpoch>=now)||t.calls[t.calls.length-1]}));
    return {systemId:feed==='danhai'?'ntdlrt':'ntalrt',trains,boards:[],sourceAt:f.at};
  }
  const api={TTL,DWELL,HOLD,BERTHS,ROUTES,fresh,rows,sample,run,update,system};
  root.NtmLiveModel=api;
  if(typeof module==='object' && module.exports)module.exports=api;
})(typeof globalThis==='object'?globalThis:this);
