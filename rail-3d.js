/* 與主站共用 MapLibre、行車時鐘及點擊/跟隨；只接入 3D 顯示。 */
(async()=>{
  // index.html 在 boot 開始前已經快照 query；必須在第一個 await 之前接手。
  // fallback 給舊 index.html 配新 rail-3d.js 的短暫靜態資產快取組合。
  const params=typeof RAIL_3D_BOOT_PARAMS==='undefined'?new URLSearchParams(location.search):RAIL_3D_BOOT_PARAMS;
  const base='./rail-3d/integration/';
  const {installFollowCameraLock}=await import(base+'follow-camera-lock.js');
  let cameraLock=null,guide=null,lastTilt={pitch:55,bearing:0,elevation:0};
  try{lastTilt={...lastTilt,...JSON.parse(localStorage.getItem('ri-last-tilt')||'{}')};}catch{}
  const {createPlaceGuide}=await import(base+'place-guide.js');
  const {formationFor,tripDirection,stationDirection}=await import(base+'formations.js');
  const directionCache=new WeakMap();function timetableDirection(tr,ln){if(!directionCache.has(tr))directionCache.set(tr,tripDirection(tr,ln.stations.length,!!ln.loop));return directionCache.get(tr);}
  // 防追撞要用 3D 編組資料的 actual 長度；不能讀 dispatch plan.lengthM，那是派車預留值（例如區間車可只有 60 m）。
  const formationLengthM=tr=>{const sp=specialOf(tr),f=formationFor({systemId:tr.sys,trainNo:String(tr.train),carName:tr.carName,typeName:tr.typeName,
    stockId:sp?.stock?.id,branchId:sp?.branch?.id,namedId:sp?.named?.id},'actual');return f?.lengths.reduce((a,b)=>a+b,0)||null;};
  // 機捷車種讀官方 TrainType(index.html 的 tymcKindOf,來源 TDX StationTimeTable),不由停靠樣態回推——
  // 官方另有「跳站的普通車」,回推會把它畫成 5 節直達車。實測今日兩種日型 607 班官方全部有標,
  // 回推則 11 班猜不出、6 班猜錯。官方沒標的留 null,照舊退成 3 節示意並標「當班編組待確認」。
  const TYMC_SERVICE={com:'local',exp:'express'};
  // 只為了坐列車視角而開的頁面看不到地圖：不掛立體層。捷運的車窗也用不到實體股道
  const lite=typeof RIDE_LITE!=='undefined'&&RIDE_LITE;
  const physicalLoad=params.get('tracks')!=='legacy'&&!(lite&&!/_sched$/.test(RIDE_RELAY.sys))?import('./rail-3d/physical/client.js').then(m=>m.loadPhysicalMotion()).then(m=>{m.formationLengthM=formationLengthM;window.railIslandPhysical=m;glTracks.sig='';return m;}).catch(e=>{console.error('實體股道',e);return null;}):Promise.resolve(null);
  // 這一區的 ri-* 全是使用者在「觀看設定」裡按過的選擇(立體列車開關、編組、地形、車身大小、透視…),
  // 原本記在 sessionStorage,分頁一關(手機上就是把 app 滑掉)整組就沒了,下次開又回預設——
  // 這正是實際踩到過的問題。設定要跨次開啟活著,只能放 localStorage,
  // 與 index.html 的 trainmap-* 同一套做法。舊 session 值不必搬:它本來就活不過這次關閉。
  // 網址參數(?scene=2d、?formation=…)仍然只是這一次的覆寫,照舊不落盤,分享連結才不會改到對方的設定。
  const read=(key,fallback)=>{try{return localStorage.getItem(key)||fallback;}catch{return fallback;}};
  let enabled=params.get('scene')!=='2d'&&read('ri-trains-enabled','1')!=='0',formationMode=params.get('formation')||read('ri-formation-mode','actual'),
    // 列車大小沒選過的預設「容易辨認」（v1118b 起，原本是 Q 版）；選過的照 ri-train-size-v21 存的
    groundMode=params.get('ground')||read('ri-ground-mode','flat'),trainSizeMode=params.get('trainSize')||read('ri-train-size-v21','readable'),
    modelMode=read('ri-model-mode','all'),ambientCamera=read('ri-ambient-camera','side'),transparent=read('ri-transparent','0')==='1',satelliteTransparent=read('ri-satellite-transparent','0')==='1';
  let landscapeGround=(params.get('ground')||read('ri-landscape-ground','terrain'))==='flat'?'flat':'terrain';
  // 新地景（landscape-web/）有自己的真實地形：列車一律跟起伏地面走，「平坦」只對舊地景有意義
  const effectiveGround=()=>state.basemap==='landscape'?(globalThis.railIslandLandscapeWebWanted?.()?'terrain':landscapeGround):groundMode;
  formationMode=formationMode==='three'?'three':'actual';groundMode=groundMode==='terrain'?'terrain':'flat';trainSizeMode=trainSizeMode==='scale'||trainSizeMode==='q'?trainSizeMode:'readable';
  let renderer=null,lastFrame=null,loading=false,loadSerial=Promise.resolve(),epoch=0,manualTarget=null,appearanceKey='',noteAt=0,renderAt=-Infinity,farAt=0,noteLang='';
  let trainIds=new WeakMap(),lineIds=new WeakMap();
  const shapeCache=new WeakMap(),lineBounds=new WeakMap(),stationIds=new WeakMap(),tripKeys=new WeakMap(),targets=new Map(),stationTargets=new Map(),motionItems=new Map(),headings=new Map(),errors=[];
  const save=(key,value)=>{try{localStorage.setItem(key,String(value));}catch{}};
  function tripKey(tr){
    if(!tripKeys.has(tr)){let h=2166136261;for(const c of JSON.stringify(tr)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}tripKeys.set(tr,(h>>>0).toString(36));}return tripKeys.get(tr);
  }
  function coreRouteDirection(tr,ln){const ps=tr?.trajectory?.map(p=>p.progress).filter(Number.isFinite)||[],next=ps.find(p=>Math.abs(p-ps[0])>1e-6),sampled=stationDirection(ps[0],next??tr?.nextCall?.stationIndex??ps[0],ln.stations.length,!!ln.loop);
    // 待發軌跡可以整段停在同一點；Core direction 是 1/2 枚舉，不可直接 Math.sign
    // （兩者都會變 +1）。沒有位移切線時明確換成本站路線的正／反向。
    return sampled??(Number(tr?.direction)===2?1:Number(tr?.direction)===1?-1:null);}
  function lineRecord(ln,systemId){
    const shape=ln.shape;
    let coordinates=shapeCache.get(shape||ln);
    if(!coordinates){coordinates=shape?shape.map(c=>[c[1],c[0]]):(ln.stations||[]).map(s=>[s.lon,s.lat]);shapeCache.set(shape||ln,coordinates);}
    return {id:systemId+':'+ln.id,systemId,routeId:String(ln.id),lineKey:(ln._sys||ln.sys||systemId)+'|'+ln.id,color:ln.color||'#547466',coordinates,loop:!!ln.loop};
  }
  function capture({cull=false,linesOnly=false}={}){
    const skipVehicles=state.collectMap||linesOnly; // linesOnly：遠景的起伏地形只要路線（給 3D 層畫示意線），車輛一輛都不收
    const epoch=Date.now()/1000,day=taipeiServiceDayStr(),vehicles=[],routes=[],stations=[];
    // 近景只送附近車輛進 3D；遠方捷運不用每幀再反查線形、換算實體股道。
    // 來源示意線與股道可能略有差距，邊界額外保留約兩公里，跟隨車一律保留。
    const view=cull&&M.raw.getZoom()>=14?M.raw.getBounds():null;
    const west=view?.getWest()-.02,east=view?.getEast()+.02,south=view?.getSouth()-.02,north=view?.getNorth()+.02;
    const nearby=(pos,followed)=>!view||followed||pos.lon>=west&&pos.lon<=east&&pos.lat>=south&&pos.lat<=north;
    const nearbyLine=ln=>{
      const f=state.freqFollow,followed=f?.ln===ln||f?.vehicleId!=null&&String(f.lineId)===String(ln.id)&&(!f.core||String(f.systemId)===String(freqSysIdOf(ln)));
      if(!view||followed)return true;
      const key=ln.shape||ln;let box=lineBounds.get(key);
      if(!box){const points=ln.shape||(ln.stations||[]).map(s=>[s.lat,s.lon]);if(!points.length)return true;
        box=[Infinity,Infinity,-Infinity,-Infinity];for(const [lat,lon]of points){box[0]=Math.min(box[0],lon);box[1]=Math.min(box[1],lat);box[2]=Math.max(box[2],lon);box[3]=Math.max(box[3],lat);}lineBounds.set(key,box);}
      return box[0]<=east&&box[2]>=west&&box[1]<=north&&box[3]>=south;
    };
    if(!skipVehicles)window.railIslandPhysical?.metro?.beginFrame();
    targets.clear();stationTargets.clear();motionItems.clear();trainIds=new WeakMap();lineIds=new WeakMap();
    function add(id,pos,meta,target){if(!pos||!Number.isFinite(pos.lat)||!Number.isFinite(pos.lon)||!nearby(pos,meta.followed))return;
      if(target.ln&&window.railIslandPhysical?.metro){const dir=meta.railDirection||Math.sign(meta.direction||0);pos=railIslandPhysical.metro.sample(target.ln,pos,dir,{service:meta.airportService,id:target.vehicleId??id,to:target.tr?target.tr.at(-2):target.to});if(pos?.physical)meta={...meta,route:pos.route,chainageM:pos.chainageM,railDirection:pos.railDirection};}if(!pos||!Number.isFinite(pos.lat)||!Number.isFinite(pos.lon))return;
      targets.set(id,target);
      // canvas 的每一輛車都會問 hasModel；用來源身分索引，避免每次走訪整份全台列車名單。
      if(target.ln){let ids=lineIds.get(target.ln);if(!ids)lineIds.set(target.ln,ids=new Map());const key=target.tr|| (target.vehicleId!=null?!!target.core+':'+String(target.vehicleId):target.k);if(!ids.has(key))ids.set(key,id);}
      else if(!trainIds.has(target.tr))trainIds.set(target.tr,id);
      // 空想地圖（my-train-recast.js）：只換外觀，位置、車次、長度都照原本那班車。列車視角借這支收車時不換。
      const cast=lite?null:window.MyTrainRecast?.castFor(id,meta,target.tr);
      vehicles.push({id,longitude:pos.lon,latitude:pos.lat,railElevationM:null,...meta,...(cast&&{cast})});}
    function station(st,sys,ln){const board=ln?{name:st.name,lat:st.lat,lon:st.lon,sys:state.mode==='sched'?'deco':'freq',metroSysId:sys}:st;
      let sid=stationIds.get(st);if(!sid||sid.sys!==sys)stationIds.set(st,sid={sys,id:[sys,st.id||st.name,st.lat,st.lon].join(':')});const id=sid.id;if(stationTargets.has(id))return;stationTargets.set(id,board);stations.push({id,name:st.name,systemId:sys,longitude:st.lon,latitude:st.lat});}
    const pools=state.mode==='sched'?(state.deco?state.decoLines||[]:[]):state.lines||[];
    if(state.mode==='sched'){
      for(const ln of state.trackLines||[])if(!state.trackVisible||state.trackVisible.has(ln.id))routes.push(lineRecord(ln,ln.sys||ln._sys||'rail'));
      for(const st of state.schedStations||[])station(st,st.sys);
      if(!skipVehicles)for(const tr of state.trains){
        if(tr!==state.followTrain&&!state.visible.has(tr.typeName))continue;
        const pos=trainPos(tr,state.simSec);if(!pos||!nearby(pos,state.followTrain===tr))continue;
        const g=trainSeg(tr,state.simSec-blockRunDelay(tr)-blockHoldSec(tr));
        const route=pos.physical?pos.route:g?.ln?lineRecord(g.ln,tr.sys):null;
        const id=[tr.sys,day,tr.train,tr.stops[0]?.depSec,tr.stops.at(-1)?.arrSec].join(':');
        add(id,pos,{systemId:tr.sys,routeId:route?.routeId||null,route,color:tr.color||'#438477',publicLabel:String(tr.train),trainNo:String(tr.train),typeName:tr.typeName,carName:tr.carName,stockId:specialOf(tr)?.stock?.id||null,branchId:specialOf(tr)?.branch?.id||null,namedId:specialOf(tr)?.named?.id||null,chainageM:pos.physical?pos.chainageM:Number.isFinite(g?.d)?g.d*1000:null,railDirection:pos.physical?pos.railDirection:null,formationFacing:pos.formationFacing||1,
          sourceKind:'timetable',direction:g?.dir??null,followed:state.followTrain===tr},{tr});
      }
      // 自製列車:另外掃一輪,條件跟 2D(ownTrainDraw2D)一樣——系統有載入、chip 開著,
      // 正在跟著它時不管 chip。實體股道借用不必額外接線:trainPos()內部的
      // window.railIslandPhysical.sample()對任何 tr 物件一視同仁,自製車形狀比照真車。
      if(!skipVehicles)for(const tr of state.myTrains||[]){
        const followed=state.followTrain===tr;
        if(!followed&&!(ownTrainOnTab(tr.sys)&&state.ownTrainShow))continue;
        const pos=trainPos(tr,state.simSec);if(!pos)continue;
        const g=trainSeg(tr,state.simSec-blockRunDelay(tr)-blockHoldSec(tr));
        const route=pos.physical?pos.route:g?.ln?lineRecord(g.ln,tr.sys):null;
        const id=[tr.sys,day,tr.train,tr.stops[0]?.depSec,tr.stops.at(-1)?.arrSec].join(':');
        add(id,pos,{systemId:tr.sys,routeId:route?.routeId||null,route,color:tr.color,publicLabel:tr.label,typeName:tr.typeName,carName:tr.carName,
          modelId:tr.modelId,design:tr._ownDesign||null,ownTrain:true,plate:ownTrainPlate(tr),haloOn:state.ownTrainAppearance.haloOn,haloSizeMul:OWN_TRAIN_SIZE_MUL[state.ownTrainAppearance.haloSize]||1,
          chainageM:pos.physical?pos.chainageM:Number.isFinite(g?.d)?g.d*1000:null,railDirection:pos.physical?pos.railDirection:null,formationFacing:pos.formationFacing||1,
          sourceKind:'timetable',direction:g?.dir??null,followed},{tr});
      }
      // 聖誕老人雪橇（季節彩蛋，index.html xmasSleighSync）：條件同 2D（台鐵頁籤或正在跟著它）。
      // sleighMoving＝麋鹿腳要不要跑：時鐘在走、而且不是停在站上（起站等發車那段是 dwell）。
      if(!skipVehicles)for(const tr of state.xmasSleigh?.recs||[]){
        const followed=state.followTrain===tr;
        if(!followed&&!ownTrainOnTab('tra_sched'))continue;
        const pos=trainPos(tr,state.simSec);if(!pos)continue;
        const g=trainSeg(tr,state.simSec);
        const route=pos.physical?pos.route:g?.ln?lineRecord(g.ln,tr.sys):null;
        const id=['xmas-sleigh',tr.train].join(':');
        add(id,pos,{systemId:tr.sys,routeId:route?.routeId||null,route,color:tr.color,publicLabel:t(tr.label),typeName:tr.typeName,carName:'',
          xmasSleigh:true,sleighMoving:!!(state.playing&&g&&!g.dwell),
          chainageM:pos.physical?pos.chainageM:Number.isFinite(g?.d)?g.d*1000:null,railDirection:pos.physical?pos.railDirection:null,formationFacing:pos.formationFacing||1,
          sourceKind:'timetable',direction:g?.dir??null,followed},{tr});
      }
    }
    for(const ln of pools){
      if(state.mode!=='sched'&&!state.visible.has(ln.id))continue;
      const sys=freqSysIdOf(ln),route=lineRecord(ln,sys),common={systemId:sys,routeId:String(ln.id),route,color:ln.color,publicLabel:ln.abbr||ln.name};
      routes.push(route);for(const st of ln.stations||[])station(st,sys,ln);
      if(skipVehicles||!nearbyLine(ln))continue;
      const core=typeof metroCoreDisplayItemsForLine==='function'?metroCoreDisplayItemsForLine(ln,epoch):metroCoreItemsForLine(ln,epoch),official=core===null?trtcOfficialItemsForLine(ln,epoch):null;
      if(core!==null||official!==null){
        for(const item of core??official){const kind=core!==null?'core':'official',f=state.freqFollow;
          const followed=!!f&&!!f.core===(kind==='core')&&String(f.lineId)===String(ln.id)&&String(f.vehicleId)===String(item.vehicleId)&&(!f.core||String(f.systemId)===String(item.systemId));
          const id=[sys,ln.id,kind,item.vehicleId].join(':');motionItems.set(id,item);
          add(id,item.pos,{...common,sourceKind:kind,publicLabel:item.publicLabel||item.officialNo||ln.abbr,direction:item.train?.direction??item.vehicle?.direction??null,railDirection:kind==='official'?trtcOfficialMotionStep(item.vehicle,item.pos):coreRouteDirection(item.train,ln),terminalDisplay:!!item.terminalDisplay,displayOpacity:item.displayOpacity??1,followed},
            {ln,vehicleId:item.vehicleId,core:kind==='core',systemId:item.systemId,to:item.train?.destinationStationIndex??item.vehicle?.dest});
        }continue;
      }
      if(ln._tt){for(const tr of ln._tt){const f=state.freqFollow;
        add([sys,ln.id,ln._ttServiceDay||day,'tt',tripKey(tr)].join(':'),freqTrainPosAt(ln,tr,state.simSec),{...common,airportService:sys==='tymc'?(TYMC_SERVICE[tymcKindOf(ln,tr)]||null):null,sourceKind:'timetable',direction:Math.sign(tr.at(-2)-tr[0]),railDirection:timetableDirection(tr,ln),followed:!!f&&f.ln===ln&&f.tr===tr},{ln,tr});}
      }else if(ln.sched)for(let k=0;k<ln.n;k++){const tau=(state.mode==='sched'?state.decoElapsed:state.elapsed)*state.speedMult+k*ln.period/ln.n,f=state.freqFollow;
        add([sys,ln.id,day,'frequency',k].join(':'),posPeriodic(ln,tau),{...common,sourceKind:'frequency',direction:null,followed:!!f&&f.ln===ln&&f.k===k},{ln,k});}
    }
    const physical=window.railIslandPhysical,near=M.raw.getZoom()>=14,replacedLineKeys=[];
    // 名單只讀 client.js 的 physical.systems——這裡曾另外寫死一份,09-08 只改了一邊就讓林鐵
    // 近景「示意線形被抽掉、股道又沒有它」整條消失。舊快取沒有 systems 時退成空陣列＝不抽換。
    if(physical&&near){const originals=routes.filter(r=>(physical.systems||[]).includes(r.systemId));replacedLineKeys.push(...originals.map(r=>r.lineKey));const mapped=physical.visibleRoutes(originals,M.raw.getBounds());for(let i=routes.length-1;i>=0;i--)if(originals.includes(routes[i]))routes.splice(i,1);routes.push(...mapped);}
    if(physical?.metro&&near){for(const ln of pools){const pair=[physical.metro.routeFor(ln,1),physical.metro.routeFor(ln,-1)].filter(Boolean);if(pair.length===2){const key=(ln._sys||ln.sys)+'|'+ln.id;replacedLineKeys.push(key);for(let i=routes.length-1;i>=0;i--)if(routes[i].lineKey===key){
      // 股道資料可能落後新站；只抽換兩方向共同涵蓋的區間，保留未涵蓋的原線形。
      const start=Math.max(...pair.map(p=>p.record.startIndex)),end=Math.min(...pair.map(p=>p.record.endIndex)),ranges=[];
      if(start>0)ranges.push([0,ln.stations[start].d*1000]);
      if(end<ln.stations.length-1)ranges.push([ln.stations[end].d*1000,Infinity]);
      // 環線最後一站到第 0 站仍是一段真的軌道。實體雙股道資料目前以最後一個真實站索引
      // 收尾，不能因為 end===stations.length-1 就把這段示意線形一併抽掉；Core 的攤平
      // 37→38 正是在這段上走，保留後也讓超出實體資料範圍的車與看得見的路線同層對齊。
      else if(ln.loop&&end===ln.stations.length-1)ranges.push([ln.stations[end].d*1000,Infinity]);
      if(ranges.length)routes[i]={...routes[i],drawingRanges:ranges};else routes.splice(i,1);
    }for(const p of pair)routes.push(p.route);routes.push(...physical.metro.sidings(ln));}}}
    for(const id of headings.keys())if(!targets.has(id))headings.delete(id);
    return {clock:{serviceDay:day,simSec:state.simSec,wallEpochSec:epoch,playing:state.playing,speed:state.speedMult},geometryVersion:'original-'+BUILD,
      clearanceRoutes:[...routes.filter(r=>r.physical),...[...new Set([...(state.trackLines||[]),...(state.lines||[]),...(state.decoLines||[])])].map(ln=>lineRecord(ln,ln.sys||ln._sys||'rail'))],
      replacedLineKeys,visible:[...state.visible],vehicles,routes:(state.collectMap||state.trackStyle==='hidden'?[]:routes).map(r=>({...r,displayColor:r.systemId.endsWith('_sched')||r.systemId==='rail'?trackLineColor(r.color):metroLineColor(r.color)})),stations,
      display:{enabled,trainHalo:trainHaloEnabled,modelMode,formationMode,ambient:!!state.ambient,ambientStyle:state.ambientStyle,ambientCamera,northUp:!!state._northReset||state._northUpTarget===(state.followTrain||state.freqFollow),headingUp:!!state.followHeadingUp,dark:state.mapDark&&state.basemap!=='landscape',dirArrow:!!state.dirArrow,fontScale:Number(getComputedStyle(document.body).getPropertyValue('--ui'))||1},
      followLock:state.followLock,headLocked:followHeadLocked(),selectedVehicleId:vehicles.find(v=>v.followed)?.id||null};
  }
  function headingFor(v){const hit=targets.get(v.id),item=motionItems.get(v.id);if(!hit)return null;let previous;
    if(!hit.ln)previous=trainPos(hit.tr,state.simSec-DIR_DT_SEC);
    else if(item)previous=hit.core?metroCorePositionAt(hit.ln,item.train,Date.now()/1000-DIR_DT_SEC):trtcOfficialDirectionPrevious(hit.ln,item.vehicle,item.pos);
    else if(hit.tr)previous=freqTrainPosAt(hit.ln,hit.tr,state.simSec-DIR_DT_SEC);
    else{const ln=hit.ln,tau=(state.mode==='sched'?state.decoElapsed:state.elapsed)*state.speedMult+hit.k*ln.period/ln.n;previous=posPeriodic(ln,tau-DIR_DT_SEC);}
    if(previous){const dx=(v.longitude-previous.lon)*Math.cos(v.latitude*Math.PI/180),dy=v.latitude-previous.lat;if(Math.hypot(dx,dy)>1e-6)headings.set(v.id,Math.atan2(dy,dx));}
    return headings.get(v.id)??null;
  }

  function sameTarget(a,b){return !!a&&!!b&&(a.ln?b.ln===a.ln&&(a.tr?a.tr===b.tr:a.vehicleId!=null?String(a.vehicleId)===String(b.vehicleId)&&!!a.core===!!b.core:a.k===b.k):a.tr===b.tr&&!b.ln);}
  function currentTarget(){return state.followTrain?{tr:state.followTrain}:state.freqFollow;}
  function idFor(target){if(!target)return null;return (target.ln?lineIds.get(target.ln)?.get(target.tr||(target.vehicleId!=null?!!target.core+':'+String(target.vehicleId):target.k)):trainIds.get(target.tr))??null;}
  function select(id){const hit=targets.get(id);if(!hit)return false;manualTarget=null;if(hit.ln)setFreqFollow(hit);else setFollow(hit.tr,false,true);return true;}
  // 編組說明寫在跟車小卡上;換語言後的第一幀不等 300ms 節流,否則小卡這一行會停在上一個語言(09-25)。
  function updateNote(){const lang=document.documentElement.lang;if(performance.now()-noteAt<300&&lang===noteLang)return;noteAt=performance.now();noteLang=lang;const v=lastFrame?.vehicles.find(v=>v.followed),spec=v&&formationFor(v,formationMode);
    for(const panel of [document.getElementById('followPanel'),document.getElementById('freqCard')]){if(!panel)continue;panel.style.setProperty('--follow-color',v?.color||'var(--red)');let el=panel.querySelector('.ri-formation-caption');if(!el){el=document.createElement('div');el.className='ri-formation-caption';panel.append(el);}let text=spec?v.cast?t('地圖上換成「{car}」的樣子',{car:v.cast.name}):(spec.mode==='three'?t('3 節示意'):spec.countBasis==='unknown'?t('3 節示意 · 當班編組待確認'):spec.countBasis==='estimated'?t('{n} 節 · 推估編組',{n:spec.actualCarCount}):t(spec.articulated?'{n} 分節 · 標準編組':'{n} 節 · 標準編組',{n:spec.actualCarCount})):'';if(v?.route?.physical)text+=' · '+t('推估股道');el.hidden=!enabled||!spec;el.textContent=text?text+(effectiveGround()==='terrain'?' · '+t('地表起伏示意'):''):'';}
  }
  // 衛星原貌與街圖透視各自記住選擇，避免沿用舊街圖的預設透明。
  let landscapeTransparent=read('ri-landscape-transparent','0')==='1';
  function inspectionEnabled(){return state.basemap==='landscape'?landscapeTransparent:state.basemap==='sat'?satelliteTransparent:transparent;}
  function syncAppearance(force=false){if(!renderer)return;const satellite=state.basemap==='sat',landscape=state.basemap==='landscape',inspection=inspectionEnabled(),key=[state.map3d,state.mapDark,satellite,landscape,inspection].join(':');if(!force&&key===appearanceKey)return;appearanceKey=key;renderer.setAppearance({buildings:state.map3d,dark:state.mapDark,transparent:inspection,satellite,landscape});syncUI();}
  // 立體算繪器(three.js、整合模組、約 23 MB 的股道剖面)等到看得到立體列車的視角才掛:全台平面視角
  // 掛了也畫不出東西(下面 13.8 以下直接清空),卻讓每個人開機多載、多解析這一大包。
  // 漫遊、鎖頭跟車、衛星原貌／地形、?scene=3d 與 ?visit 深連結一律視為要用,照舊一開始就掛。
  let attachPending=false,attachFailed=false;
  function rendererWanted(){return !lite&&(state.basemap==='landscape'||effectiveGround()==='terrain'||!!state.ambient||followHeadLocked()||M.raw.getZoom()>=12.5||params.get('scene')==='3d'||params.has('visit'));}
  // 「該掛還沒掛」：render() 下一幀就會開始掛。對外的 loading 也把這一幀算進去,輪詢 loading／renderer 的驗收
  // 不會搶在 attach 之前過。掛失敗(map3d.js 或剖面載不到)不在每幀重試,等下一次 style.load 或選項呼叫 attach()。
  function attachDue(){return !renderer&&!loading&&!attachPending&&!attachFailed&&state.ready&&M.isStyleReady()&&rendererWanted();}
  function render(now){
    if(!renderer){if(attachDue()){attachPending=true;attach();}return;}
    if(!M.raw.getLayer('live-vehicles-3d')||!state.ready||document.hidden)return;try{
    // tick 才節流；選項呼叫 render() 時立即生效，暫停中的跳時也不受間隔限制。
    // 相機有動作維持全速，同一視角的列車更新則與主 canvas 的待機頻率一致。
    // 暫停時仍低頻檢查資料與模型到貨；官方即時捷運使用牆鐘，不能因回放暫停而降成靜態。
    let fullRate=true;
    if(Number.isFinite(now)){
      fullRate=state.followTrain||state.freqFollow||state.ambient||renderer.interacting||M.raw.isMoving()||now-(state._interactAt||0)<1500;
      const live=lastFrame?.vehicles.some(v=>v.sourceKind==='core'||v.sourceKind==='official');
      const interval=fullRate?0:state.playing||live?30:250;
      if(now-renderAt<interval&&(state.playing||lastFrame?.clock.simSec===state.simSec))return;
    }
    renderAt=Number.isFinite(now)?now:performance.now();
    if(M.raw.getZoom()<13.8&&!followHeadLocked()){
      // 起伏地形的遠景示意線改由 3D 層畫（map3d buildFarLines，不進 MapLibre 的地形 RTT），frame 要照送、只省掉車輛；
      // 沒有車要動，鏡頭不動時每 250ms 送一次就夠（路線開關、DEM 到貨要不要重建都在 map3d 的 update 裡判斷）。
      // 平面照舊：清空一次車輛就停，遠景沒有東西要畫。
      if(effectiveGround()==='terrain'){if(!fullRate&&lastFrame&&renderAt-farAt<250)return;farAt=renderAt;lastFrame=capture({cull:true,linesOnly:true});renderer.update(lastFrame);return;}
      if(lastFrame?.vehicles.length){lastFrame={...lastFrame,vehicles:[],selectedVehicleId:null};renderer.update(lastFrame);}return;}
    lastFrame=capture({cull:true});renderer.update(lastFrame);syncAppearance();updateNote();
  }catch(e){if(errors.length<5){errors.push(String(e.stack||e));console.error('3D 顯示',e);}enabled=false;syncUI();}}
  // renderer.interacting 期間本來一律讓位;純旋轉／傾斜手勢改交給 followCoordinate 自己判斷
  // (它只在 gestureOrbited 且 followLock 時才續跟),免得落到平面 setView 去搶同一個中心。
  function recenter(lat,lon,extra){if(!renderer||!M.raw.getLayer('live-vehicles-3d')||!enabled||M.raw.getZoom()<14||!lastFrame?.selectedVehicleId||renderer.interacting&&!followOrbitGesture())return false;
    // 完整編組自己沿軌預留車頭空間，不再疊加平面模式的像素前瞻。
    const padding={...mapInsets()};for(const key of ['top','bottom','left','right'])padding[key]=Math.max(0,Number(padding[key])||0);
    state._autoPan=true;try{const v=lastFrame?.vehicles.find(v=>v.id===lastFrame.selectedVehicleId);renderer.followCoordinate(v?.route?.physical?[v.longitude,v.latitude]:[lon,lat],padding);}finally{state._autoPan=false;}return true;
  }
  function attach(){const ticket=++epoch;loadSerial=loadSerial.catch(()=>{}).then(async()=>{attachPending=false;attachFailed=false;if(ticket!==epoch)return;loading=true;syncUI();renderer?.destroy();renderer=null;appearanceKey='';
    try{const [{createLiveMap},phys]=await Promise.all([import(base+'map3d.js'),physicalLoad]);if(ticket!==epoch)return;
      if(phys?.ensureProfiles)await phys.ensureProfiles();if(ticket!==epoch)return; // 股道剖面延後到這裡才載(client.js):算繪器建立前就要在位,橋隧結構才不會先用平地剖面蓋一次
      const next=await createLiveMap({map:M.raw,isCurrent:()=>ticket===epoch&&M.isStyleReady(),landscape:state.basemap==='landscape',groundMode:effectiveGround(),formationMode,trainSizeMode,getHeading:headingFor,onGesture:()=>{if(!followHeadLocked())setFollowLock(false);},onInteract:()=>{state._gestureAt=state._interactAt=performance.now();},onError:e=>{if(errors.length<20)errors.push(e);}});
      if(ticket!==epoch){next.destroy();return;}renderer=next;syncAppearance();render();
    }catch(e){attachFailed=true;if(e.name!=='AbortError'){errors.push(String(e.stack||e));showToast(t('立體顯示載入失敗，請重試'));}}finally{loading=false;syncUI();}});}
  async function setPerspective(mode){
    if(!renderer){if(!loading)attach();await loadSerial;}if(!renderer)return false;
    const r=renderer,v=r.getView();
    if(mode==='flat'&&v.pitch>1&&!r.transitioning){lastTilt={pitch:v.pitch,bearing:v.bearing,elevation:r.map.getCenterElevation()};save('ri-last-tilt',JSON.stringify(lastTilt));}
    if(mode!=='flat')setMap3d(true);
    manualTarget=currentTarget();
    const done=await r.animateCamera(mode==='flat'?{pitch:0,bearing:0,elevation:0}:lastTilt);
    syncUI();return done;
  }
  const labels={perspective:['地圖視角','俯視','傾斜'],enabled:['立體列車','開啟','關閉'],formation:['列車編組','完整編組','三節示意'],ground:['地形','平坦','起伏試驗'],size:['列車大小','Q 版','容易辨認','原始比例'],models:['顯示列車','全部近景','只看選取'],inspection:['透視顯示','透視','實體'],camera:['賞車視角','側拍','環繞']};
  function syncUI(){for(const row of document.querySelectorAll('[data-rail3d]')){const key=row.dataset.rail3d,value={perspective:M.getPitch()<1?'flat':'tilt',enabled:enabled?'on':'off',formation:formationMode,ground:effectiveGround(),size:trainSizeMode,models:modelMode,inspection:inspectionEnabled()?'on':'off',camera:ambientCamera}[key];for(const b of row.querySelectorAll('button')){b.setAttribute('aria-pressed',String(b.dataset.value===value));b.classList.toggle('on',b.dataset.value===value);b.disabled=loading;}}}
  // persist=false 給 index.html 的 3D 自動降級用:只關這一次,不動使用者記住的 ri-trains-enabled,下次開頁重新判斷。
  function setOption(key,value,persist=true){switch(key){case 'perspective':void setPerspective(value);return;case 'enabled':enabled=value==='on';if(persist)save('ri-trains-enabled',enabled?'1':'0');break;
    case 'formation':formationMode=value==='three'?'three':'actual';save('ri-formation-mode',formationMode);renderer?.setFormationMode(formationMode);break;
    case 'ground':if(state.basemap==='landscape'){landscapeGround=value==='terrain'?'terrain':'flat';save('ri-landscape-ground',landscapeGround);}else{groundMode=value==='terrain'?'terrain':'flat';save('ri-ground-mode',groundMode);}renderer?.setGroundMode(effectiveGround());glTracks.sig='';M.raw.getLayer('building-glass-edges')?.implementation?.schedule();break;
    case 'size':trainSizeMode=value==='scale'||value==='q'?value:'readable';save('ri-train-size-v21',trainSizeMode);renderer?.setTrainSizeMode(trainSizeMode);break;
    case 'models':modelMode=value==='selected'?'selected':'all';save('ri-model-mode',modelMode);break;
    case 'inspection':if(state.basemap==='landscape'){landscapeTransparent=value==='on';save('ri-landscape-transparent',landscapeTransparent?'1':'0');}else if(state.basemap==='sat'){satelliteTransparent=value==='on';save('ri-satellite-transparent',satelliteTransparent?'1':'0');}else{transparent=value==='on';save('ri-transparent',transparent?'1':'0');}break;
    case 'camera':ambientCamera=value==='orbit'?'orbit':'side';save('ri-ambient-camera',ambientCamera);break;}
    if(enabled&&!renderer&&!loading&&M.isStyleReady())attach();
    syncAppearance();syncUI();render();M.raw.triggerRepaint();}
  function setup(){const host=document.getElementById('map3dRow');if(!host||!M?.raw)return;
    cameraLock=installFollowCameraLock(M.raw,()=>{
      if(!followHeadLocked()||camBlocked()||state._transition||document.body.classList.contains('search-open'))return null;
      const target=enabled&&renderer?.pinnedCameraTarget(),padding={...mapInsets()},size=M.getSize();
      for(const k of ['top','bottom','left','right'])padding[k]=Math.max(0,Number(padding[k])||0);
      for(const [a,b,total]of [['left','right',size.x],['top','bottom',size.y]])if(padding[a]+padding[b]>total-80){const f=(total-80)/(padding[a]+padding[b]);padding[a]*=f;padding[b]*=f;}
      if(target)return {center:new maplibregl.LngLat(...target.coordinate),elevation:target.elevation,padding};
      const fallback=state._pinnedFollowTarget;if(fallback?.owner!==(state.followTrain||state.freqFollow))return null;
      return {center:new maplibregl.LngLat(fallback.lon,fallback.lat),elevation:0,padding};
    });
    const group=document.createElement('div');group.className='ri-3d-settings';
    const values={perspective:['flat','tilt'],enabled:['on','off'],formation:['actual','three'],ground:['flat','terrain'],size:['q','readable','scale'],models:['all','selected'],inspection:['on','off'],camera:['side','orbit']};
    for(const [key,[label,...options]]of Object.entries(labels)){const row=document.createElement('div');row.className='ms-row ri-3d-row';row.dataset.rail3d=key;const name=document.createElement('span');name.className='nm';name.textContent=t(label);row.append(name);const seg=document.createElement('div');seg.className='seg';seg.setAttribute('role','group');seg.setAttribute('aria-label',t(label));options.forEach((text,i)=>{const b=document.createElement('button');b.type='button';b.dataset.value=values[key][i];b.textContent=t(text);b.onclick=e=>{e.stopPropagation();setOption(key,b.dataset.value);};seg.append(b);});row.append(seg);group.append(row);}
    const sizeHint=document.createElement('p');sizeHint.className='ri-3d-help';sizeHint.textContent=t('Q 版把列車畫成放大的三節，遠看也看得清楚，列車編組的設定不影響；容易辨認會在遠景加寬車身，近看維持原始比例。');group.querySelector('[data-rail3d="size"]').append(sizeHint);
    const help=document.createElement('p');help.className='ri-3d-help';help.textContent=t('放大地圖即可看見立體列車。完整編組依車型或路線標準；缺少當班資料時顯示三節示意。起伏為地表顯示，非實測軌道高程。透視顯示同時管建築與地下列車，切到實體就看得到地下列車原本的顏色。');group.append(help);host.after(group);
    guide=createPlaceGuide({getRenderer:()=>renderer,ensure3D:async()=>{if(!enabled)setOption('enabled','on');if(!renderer){if(!loading)attach();await loadSerial;}setMap3d(true);return !!renderer;},getRoutes:()=>lastFrame?.routes||[],unlock:()=>{setFollowLock(false);renderer?.cancelCamera();},onSelect:()=>{},onView:v=>{lastTilt={pitch:v.pitch,bearing:v.bearing,elevation:v.elevation};save('ri-last-tilt',JSON.stringify(lastTilt));},closePanels:()=>{window.railViewControls?.close();document.getElementById('moreClose').click();closeBoard();},toast:showToast,translate:t});
    setTimeout(()=>window.dispatchEvent(new Event('rail-place-guide-ready')),0); // 查詢首頁「去哪裡」的地點 chip 要等目錄到了才畫得出來
    import(base+'view-controls.js').then(({mountViewControls})=>mountViewControls({translate:t}));
    M.raw.on('pitchend',syncUI);
    if(params.has('visit'))queueMicrotask(()=>loadSerial.then(()=>guide.goTo(params.get('visit'))));

    M.raw.on('style.load',()=>{if(rendererWanted())attach();});M.raw.on('rotatestart',e=>{if(e.originalEvent)manualTarget=currentTarget();});M.raw.on('pitchstart',e=>{if(e.originalEvent)manualTarget=currentTarget();});
    if(state.basemap==='landscape'){setMap3d(true);if(M.getPitch()<20)M.setPitch(50);}
    if(params.get('scene')==='3d'){setMap3d(true);M.setPitch(55);const zoom=Number(params.get('z'));if(Number.isFinite(zoom)&&zoom>=14&&zoom<=21){M.stop();M.raw.setZoom(zoom-ML_Z);}}if(M.isStyleReady()&&rendererWanted())attach();syncUI();
  }
  window.railIslandIntegration={version:26,get guide(){return guide;},setPerspective,beforeStyleChange(){epoch++;renderer?.destroy();renderer=null;appearanceKey='';},get active(){return !!renderer&&enabled&&!!M.raw.getLayer('live-vehicles-3d');},get renderer(){return renderer;},get loading(){return loading||attachDue();},get deferred(){return !renderer&&!loading&&!attachPending&&!rendererWanted();},errors,capture,render,recenter,select,
    get enabled(){return enabled;},
    syncCameraLock(){return cameraLock?.sync()||false;},
    get frame(){return lastFrame;},
    get formationMode(){return formationMode;},get groundMode(){return effectiveGround();},get interacting(){return renderer?.interacting||false;},
    frontScreen(){return enabled&&renderer?.frontScreen();},
    resetManualHeading(){manualTarget=null;},
    keepBearing(){return !!renderer?.transitioning||(!state.followHeadingUp&&enabled&&M?.raw?.getZoom()>=14&&(sameTarget(manualTarget,currentTarget())||state.ambient&&state.ambientStyle==='follow'));},
    hasModel(target){const id=idFor(target);return enabled&&id&&!!M.raw.getLayer('live-vehicles-3d')&&renderer?.hasModel(id);},
    // 已換成 3D 的車：對應的班次、Core／官方名冊那一筆，與每節車頂的螢幕位置（index.html 的 drawModelTags）。
    modelled(){if(!enabled||!M.raw.getLayer('live-vehicles-3d'))return [];return (renderer?.roofs()||[]).map(m=>({...m,target:targets.get(m.id),item:motionItems.get(m.id)})).filter(m=>m.target);},
    hits(point,freq){if(!enabled||!M.raw.getLayer('live-vehicles-3d'))return [];return renderer?.hitTest(point).map(hit=>({...targets.get(hit.id),dist:hit.dist,boxed:true})).filter(hit=>!!hit.ln===freq)||[];},
    profileKeys(){return renderer?.profileKeys()||[];},syncLayerOrder(){renderer?.syncLayerOrder();},setMode:(value,persist)=>setOption('enabled',value?'on':'off',persist),setGroundMode:value=>setOption('ground',value),setFormationMode:value=>setOption('formation',value),setTrainSize:value=>setOption('size',value),setModelMode:value=>setOption('models',value),setAmbientCamera:value=>setOption('camera',value),setInspection:value=>setOption('inspection',value?'on':'off'),syncAppearance,
    shareParams(url){if(state.basemap==='landscape'){url.searchParams.set('map','landscape');url.searchParams.set('ground',effectiveGround());}if(!enabled)url.searchParams.set('scene','2d');if(effectiveGround()==='terrain')url.searchParams.set('ground','terrain');if(formationMode==='three')url.searchParams.set('formation','three');return url;}};
  if(state.ready)setup();else{const timer=setInterval(()=>{if(state.ready){clearInterval(timer);setup();}},100);}
})().catch(error=>console.error('3D 接點',error));
