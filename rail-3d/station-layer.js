import {modelHours,mapLightClock,lightModelScene} from './environment/model-hours.js';
import {buildingCatalog,buildBlenderBuilding,inspectBlenderBuilding} from './blender-buildings.js';
import * as THREE from './vendor/three.module.js';
import {disposeStation} from './station-models.js';
import {landmarkCatalog} from './landmark-catalog.js';
import {stationCatalog} from './station-catalog.js';
import {inPolygon,distanceToSegment} from './geo.js';
import {mapStationMesh,MAP_STATIONS,circleHitsRing} from './xmas-stations.js';
import {nightAmount} from './integration/train-lighting.js';

// 北車兩套 LOD 的一樓外牆半寬約 73m、柱腳半深約 59.6m。以模型座標畫接觸陰影，
// 與站體共用投影和高度，旋轉與縮放時仍貼住柱腳，不擴大地名遮罩和建物命中範圍。
function taipeiContactShadow(){
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 localM;
      void main(){
        localM=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
      }`,
    fragmentShader:`varying vec2 localM;
      void main(){
        float d=length(max(abs(localM)-vec2(73.0,59.5),vec2(0.0)));
        float shade=.18*exp(-.33*d)+.12*(1.0-smoothstep(0.0,11.0,d));
        gl_FragColor=vec4(.026,.052,.067,shade*(1.0-smoothstep(10.0,13.0,d)));
      }`
  });
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(172,145),material);
  mesh.name='taipei-ground-contact';
  mesh.frustumCulled=false;
  return mesh;
}

function removeContactShadow(r){
  if(!r.contactShadow)return;
  r.scene.remove(r.contactShadow);
  disposeStation(r.contactShadow);
  r.contactShadow=null;
}

export async function createStationLayer(map,getState,onUpdate=()=>{}, {assetsBase=new URL('./assets/stations/',import.meta.url),maplibre=globalThis.maplibregl,clearance=null,stationOutfits=()=>null}={}){
  const failures=[],records=[],catalog=[...stationCatalog,...landmarkCatalog];
  const imports=await buildingCatalog();
  for(const imported of imports){
    const {meta,footprint}=imported,entry=catalog.find(e=>e.id===meta.id)||{id:meta.id,key:meta.id,name:meta.name};
    const features=footprint.type==='FeatureCollection'?footprint.features:[footprint],masks=features.map(f=>f.geometry.coordinates);
    const maskBounds=masks.map(r=>{const xs=r[0].map(p=>p[0]),ys=r[0].map(p=>p[1]);return [Math.min(...xs)-.00002,Math.min(...ys)-.00002,Math.max(...xs)+.00002,Math.max(...ys)+.00002];});
    const anchor=maplibre.MercatorCoordinate.fromLngLat(meta.anchor,0),s=anchor.meterInMercatorCoordinateUnits(),transform=new THREE.Matrix4().makeTranslation(anchor.x,anchor.y,0).scale(new THREE.Vector3(s,-s,s));
    const scene=new THREE.Scene();const ambient=new THREE.AmbientLight(0xffffff,1.65);scene.add(ambient);const sun=new THREE.DirectionalLight(0xfff3db,1.8);sun.position.set(-160,-260,500);scene.add(sun);
    records.push({sun,ambient,hours:modelHours(meta.id,meta.name),entry,meta,footprint,masks,maskBounds,scene,transform,imported,model:null,lastUsed:0,loading:null,retryAt:new Map(),
      stats:{id:meta.id,blender:true,ready:false,visible:false,inspection:false,groundM:null,displayHeightM:meta.displayHeightM,railElevationM:null,realBuildingHeightM:meta.realBuildingHeightM||null,meshes:0,triangles:0,masked:false,excludedFeatureIds:[],revision:0}});
  }
  records.sort((a,b)=>catalog.findIndex(e=>e.id===a.meta.id)-catalog.findIndex(e=>e.id===b.meta.id));
  const camera=new THREE.Camera(),projection=new THREE.Matrix4(),filters=new Map(),symbolFilters=new Map(),appliedSymbols=new Map();
  let renderer,ownedSource,disposed=false,timer=0,viewTimer=0,sourceEpoch=0,maskEpoch=-1,maskKey='',contextKeys=[],labelKey='',lastVisible='',clock=0,engineeringMasks=[],engineeringMaskKey='',labelBounds=[];
  function primary(){return records.find(r=>r.entry.key===getState().place)||records.find(r=>r.stats.visible)||records[0];}
  function expandedBox(r,padding){const points=r.masks.flat(2),xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),dx=padding/(111320*Math.cos(r.meta.anchor[1]*Math.PI/180)),dy=padding/111320;return [Math.min(...xs)-dx,Math.min(...ys)-dy,Math.max(...xs)+dx,Math.max(...ys)+dy];}
  function rectangle([w,s,e,n]){return [[[w,s],[e,s],[e,n],[w,n],[w,s]]];}
  // 每一棟建物(feature)的判定結果依「圖磚:id」快取:分件歸屬哪座站房、是否壓到行車走廊都是靜態幾何,
  // 圖磚還在就不必再解碼、再跑 owner()/blocked(),remainders 的 Feature 物件也直接留用。
  // 2026-09-08 桌面 6x 降速實測:一次重算 620ms,其中 blocked() 190ms、把一萬多個分件座標
  // JSON.stringify 兩遍 135ms、解碼 110ms;圖磚集合沒變時這些全是重複工。
  // 解碼、owner() 只跟工程遮罩有關,快取只在工程遮罩改變時整批作廢,圖磚卸載時逐條淘汰;
  // 路線集合(clearance.revision)變了只重判 blocked()。跟車時列車進出畫面就會改 revision,
  // 原本整批作廢、下一次重算在同一幀重新解碼全部建物(2026-09-23 桌面 1x 實跟台鐵 132–229ms 長幀)。
  const partCache=new Map();let partCacheKey='';
  // 待算的分件分片做,算滿預算就讓出主執行緒,全部進快取之後的下一片才一次套用。
  // 一輪只 querySourceFeatures 一次,各片沿用同一份清單,套用結果與一次算完相同。
  // 預算＝上一片結束到這一片開始(≈一幀)的 30%,夾在 6–20ms:幀本來就慢時每片只拉長三成,
  // 固定 6ms 在桌面 4x 降速(一幀 150ms+、每幀只輪到一片)時台北車站整批冷算要 16s 以上才套用。
  const MASK_SLICE_MS=6,MASK_SLICE_MAX_MS=20;let pending=null,maskSliced=false;
  // 只在新分件進快取時序列化一次；沿用原版的完整多邊形相等規則，不以短雜湊代替。
  function polygonHash(rings){return JSON.stringify(rings);}
  function maskBuildings(active){
    if(!pending){
      const visibleKey=active.map(r=>r.meta.id).join(',')+':'+(clearance?.revision||0);if(maskEpoch===sourceEpoch&&visibleKey===lastVisible)return false;
      maskEpoch=sourceEpoch;lastVisible=visibleKey;
      if(engineeringMaskKey!==partCacheKey){partCacheKey=engineeringMaskKey;partCache.clear();}
      pending={active,next:0,at:performance.now(),features:map.getSource('openmaptiles')&&(active.length||clearance)?map.querySourceFeatures('openmaptiles',{sourceLayer:'building'}):[]};
    }
    const {active:snapshot,features}=pending,ids=new Set(),activeSet=new Set(snapshot),candidates=[...records,...engineeringMasks];
    const polygons=f=>f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.type==='MultiPolygon'?f.geometry.coordinates:[];
    // 凹輪廓不能用中心放大當緩衝（凹角會把自己的頂點排除）。只容許 1.5m
    // 邊界量化差，並先以 bbox 淘汰遠處建物。歸屬對全部站房算(不只可見的),結果才能跨次重用。
    const owners=p=>candidates.filter(r=>p[0].every(q=>r.masks.some((mask,i)=>{const [w,s,e,n]=r.maskBounds[i];return q[0]>=w&&q[0]<=e&&q[1]>=s&&q[1]<=n&&(inPolygon(q[0],q[1],mask)||mask.some(ring=>ring.slice(1).some((b,k)=>distanceToSegment(q[0],q[1],ring[k],b)<1.5/111320)));})));
    // 以分件為單位檢查預算:圖磚把整磚同屬性建物併成一個 MultiPolygon,一個 feature 可能有上百個分件。
    // 做到一半的 feature 暫存在 pending.cur,整個做完才進快取;rev 記開始時的版本,中途路線變了下一輪會重判。
    const start=performance.now(),budget=Math.min(MASK_SLICE_MAX_MS,Math.max(MASK_SLICE_MS,(start-pending.at)*.3));let worked=false;
    const over=()=>{if(worked&&performance.now()-start>=budget){pending.at=performance.now();return true;}worked=true;return false;};
    for(;pending.next<features.length;pending.next++){const f=features[pending.next];if(f.id===undefined)continue;
      const key=f.tile.z+'/'+f.tile.x+'/'+f.tile.y+':'+f.id;
      if(!pending.cur){const parts=partCache.get(key),rev=clearance?.revision||0;if(parts?.rev===rev)continue;if(over())return null;
        pending.cur=parts?{parts,rev,i:0}:{parts:[],rev,polys:polygons(f),i:0};}
      const cur=pending.cur,{parts,polys}=cur;
      for(;cur.i<(polys||parts).length;cur.i++){if(over())return null;const i=cur.i;
        // 圖磚緩衝區會讓同一分件在相鄰圖磚各出現一次(座標逐 byte 相同),sig 對整個多邊形雜湊,remainders 只畫一份。
        if(polys){const p=polys[i];parts.push({owners:owners(p),key:key+':'+i,sig:f.id+':'+polygonHash(p),feature:{type:'Feature',properties:{...f.properties,station_original_id:f.id},geometry:{type:'Polygon',coordinates:p}}});}
        parts[i].blocked=!!clearance?.blocked(parts[i].feature.geometry.coordinates);
      }
      parts.rev=cur.rev;if(polys)partCache.set(key,parts);pending.cur=null;
    }
    if(worked)return null;
    pending=null;for(const r of candidates){r.stats.masked=r.stats.visible;r.stats.excludedFeatureIds=[];}
    // 圖磚會把站房和遠處建物合併成同一 MultiPolygon；拆出站房後，把其餘
    // 分件原位重畫，不能讓背景建物消失，也不能保留一個方塊蓋住新屋頂。
    const live=new Set(),remainders=[],entries=[],hit=x=>x.blocked||x.owners.some(r=>activeSet.has(r));
    for(const f of features){if(f.id===undefined)continue;const key=f.tile.z+'/'+f.tile.x+'/'+f.tile.y+':'+f.id;live.add(key);
      const parts=partCache.get(key);entries.push([f.id,parts,key+':']);
      for(const x of parts)if(hit(x)){ids.add(f.id);const r=x.owners.find(r=>activeSet.has(r));if(r&&!r.stats.excludedFeatureIds.includes(f.id))r.stats.excludedFeatureIds.push(f.id);}
    }
    // 同一個 id 在相鄰圖磚的另一份可能剛好沒有被遮到的分件,但整個 id 已從 building-3d 排除,它的分件也要重畫。
    // 分件 key＝featureKey+':'+i,featureKey(z/x/y:id)只有一個冒號,所以照 key 字串排時同一 feature 的分件必相鄰:
    // feature 之間照 (featureKey+':') 的字串序、feature 內照 String(i) 的字串序(0,1,10,11,…,2)。先排 feature 再照固定順序展開,
    // 與原本把 1.4 萬分件逐一字串排序逐物件同序(離線隨機 3000 例與兩種突變驗過),桌面 4x 跟車省下整段排序(5–15ms)。
    const picked=entries.filter(e=>ids.has(e[0])).sort((a,b)=>a[2]<b[2]?-1:a[2]>b[2]?1:0);
    for(const [,parts] of picked){const order=indexOrder(parts.length);for(let j=0;j<order.length;j++){const x=parts[order[j]];if(!hit(x))remainders.push(x);}}
    for(const key of partCache.keys())if(!live.has(key))partCache.delete(key);
    const sigs=new Set(),unique=remainders.filter(x=>!sigs.has(x.sig)&&sigs.add(x.sig));let changed=false;
    if(unique.length!==contextKeys.length||unique.some((x,i)=>x.key!==contextKeys[i])){contextKeys=unique.map(x=>x.key);setRemainders(unique);changed=true;}
    // filter 形狀固定、由這裡組出,不必每次跑 style-spec 驗證(桌面 4x 每次套用 6–16ms,是 setFilter 的大宗)。
    const values=[...ids].sort((a,b)=>a-b),key=values.join(',');if(key!==maskKey){maskKey=key;for(const [id,original] of filters){const exclude=['!', ['in',['id'],['literal',values]]];map.setFilter(id,values.length?(original?['all',original,exclude]:exclude):original,{validate:false});}rttPending=1;changed=true;}return changed;
  }
  const indexOrders=new Map();
  function indexOrder(n){let o=indexOrders.get(n);if(!o){o=[...Array(n).keys()].sort((a,b)=>{const x=String(a),y=String(b);return x<y?-1:x>y?1:0;});indexOrders.set(n,o);}return o;}
  // setData 會在主執行緒把整份 FeatureCollection JSON.stringify 一遍(1.4 萬分件約 6MB,桌面 4x 27–55ms、A54 18–30ms)。
  // 分件建好後內容不變,JSON 只在第一次送出時算,之後用快取片段 join 成單一平坦字串(頭尾併進第一與最後一片,
  // 免得 postMessage 再攤平一次)。只在這一次同步的 setData 期間,讓 JSON.stringify(這份 data) 直接回這串字;
  // MapLibre 在 worker 忙時會延後序列化,那時已還原成原生 stringify,結果相同只是沒省到。
  function setRemainders(unique){
    const data={type:'FeatureCollection',features:unique.map(x=>x.feature)},json=unique.map(x=>x.json??=JSON.stringify(x.feature));
    if(json.length){json[0]='{"type":"FeatureCollection","features":['+json[0];json[json.length-1]+=']}';}
    const text=json.length?json.join(','):'{"type":"FeatureCollection","features":[]}',stringify=JSON.stringify;
    JSON.stringify=function(value){return value===data&&arguments.length===1?text:stringify.apply(this,arguments);};
    try{ownedSource.setData(data);}finally{JSON.stringify=stringify;}
  }
  function maskLabels(active){
    // 預留字幅及傾斜屋頂的投影範圍；透視仍不讓地名穿入站房，實體招牌保留。
    const boxes=active.map(r=>expandedBox(r,100+Math.min(450,r.meta.displayHeightM*Math.tan(map.getPitch()*Math.PI/180))));
    const key=JSON.stringify([boxes,sourceEpoch]);if(key===labelKey)return false;labelKey=key;
    const geometry={type:'MultiPolygon',coordinates:boxes.map(rectangle)},lineNames=new Map();
    // 長道路線不一定整條 within 站區，另依相交線段移除名稱。
    for(const {sourceLayer} of symbolFilters.values())if(sourceLayer&&!lineNames.has(sourceLayer)){
      const names=new Set();if(boxes.length)for(const f of map.querySourceFeatures('openmaptiles',{sourceLayer})){
        const lines=f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.type==='MultiLineString'?f.geometry.coordinates:[];
        if(lines.some(line=>line.some((p,i)=>{const q=line[i+1]||p;return boxes.some(([w,s,e,n])=>Math.min(p[0],q[0])<=e&&Math.max(p[0],q[0])>=w&&Math.min(p[1],q[1])<=n&&Math.max(p[1],q[1])>=s)})))for(const field of ['name','name:zh','name:zh-Hant'])if(f.properties[field])names.add(f.properties[field]);
      }lineNames.set(sourceLayer,[...names].sort());
    }
    let changed=false;const apply=(id,value)=>{const key=JSON.stringify(value);if(appliedSymbols.get(id)===key)return;appliedSymbols.set(id,key);map.setFilter(id,value,{validate:false});changed=true;};
    for(const [id,{original,sourceLayer}] of symbolFilters){
      if(!boxes.length){apply(id,original);continue;}
      const clauses=[['!', ['within',geometry]]],names=lineNames.get(sourceLayer)||[];
      if(names.length)for(const field of ['name','name:zh','name:zh-Hant'])clauses.push(['!', ['in',['coalesce',['get',field],''],['literal',names]]]);
      apply(id,['all',...(original?[original]:[]),...clauses]);
    }return changed;
  }
  // 聖誕樹的障礙物（站房錨點 250 公尺內，換成站房場景的公尺座標：+x 東、+y 北，原點＝錨點），跟新地景同一套規則：
  // 建物＝畫得出來的 3D 建物外框（openmaptiles 建物圖層＋站房遮罩重畫的分件；這座站房自己遮掉的不算，那裡畫的是站房模型，decorateMapStation 自己會避開）；
  // 鐵軌＝openmaptiles 的 rail／transit（隧道不算）與地圖上跑車的路線（clearance）：樹圍離軌道中心線要多 1 公尺以上；
  // 車道＝openmaptiles 車走的路（高架、隧道不算），沒有路寬，照等級估半寬：花台（樹心 th×2.2/10.9 公尺內）不能壓到路面。
  const ROAD_HALF={motorway:12,trunk:10,primary:8,secondary:7,tertiary:6,minor:4,service:3};
  function treeBlocker(r){
    if(!map.getSource('openmaptiles'))return null;
    const A=maplibre.MercatorCoordinate.fromLngLat(r.meta.anchor,0),s=A.meterInMercatorCoordinateUnits(),dLng=250/(111320*Math.cos(r.meta.anchor[1]*Math.PI/180)),dLat=250/111320;
    const toM=([lng,lat])=>{const m=maplibre.MercatorCoordinate.fromLngLat([lng,lat],0);return [(m.x-A.x)/s,-(m.y-A.y)/s];},near=([lng,lat])=>Math.abs(lng-r.meta.anchor[0])<dLng&&Math.abs(lat-r.meta.anchor[1])<dLat;
    const toLL=(x,y)=>{const ll=new maplibre.MercatorCoordinate(A.x+x*s,A.y-y*s,0).toLngLat();return [ll.lng,ll.lat];};
    const own=new Set(r.stats.excludedFeatureIds),list=[],lines=[];
    const add=f=>{const g=f.geometry,polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
      for(const p of polys){const o=p[0];if(!o||o.length<3||!o.some(near))continue;
        const ring=o.map(toM),xs=ring.map(q=>q[0]),ys=ring.map(q=>q[1]);list.push({ring,x0:Math.min(...xs),y0:Math.min(...ys),x1:Math.max(...xs),y1:Math.max(...ys)});}};
    for(const f of map.querySourceFeatures('openmaptiles',{sourceLayer:'building'}))if(!own.has(f.id))add(f);
    if(map.getSource('station-building-remainders'))for(const f of map.querySourceFeatures('station-building-remainders'))add(f);
    for(const f of map.querySourceFeatures('openmaptiles',{sourceLayer:'transportation'})){
      const p=f.properties||{},rail=p.class==='rail'||p.class==='transit',hw=ROAD_HALF[p.class];if(p.brunnel==='tunnel'||(!rail&&(hw==null||p.brunnel==='bridge')))continue;
      const g=f.geometry,parts=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
      for(const c of parts)for(let i=1;i<c.length;i++){if(!near(c[i-1])&&!near(c[i]))continue;const a=toM(c[i-1]),b=toM(c[i]);lines.push({a,b,rail,hw:rail?0:hw,x0:Math.min(a[0],b[0]),y0:Math.min(a[1],b[1]),x1:Math.max(a[0],b[0]),y1:Math.max(a[1],b[1])});}
    }
    const segDist=(x,y,{a,b})=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)):0;return Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y);};
    return (x,y,rad,th)=>{const pot=th*2.2/10.9;
      if(list.some(b=>b.x1>x-rad&&b.x0<x+rad&&b.y1>y-rad&&b.y0<y+rad&&circleHitsRing(b.ring,x,y,rad)))return true;
      if(lines.some(o=>{const w=o.rail?rad+1:o.hw+pot;return o.x1>x-w&&o.x0<x+w&&o.y1>y-w&&o.y0<y+w&&segDist(x,y,o)<w;}))return true;
      return !!clearance?.blocked([Array.from({length:12},(_,i)=>toLL(x+Math.cos(i*Math.PI/6)*rad,y+Math.sin(i*Math.PI/6)*rad))],1);};
  }
  function refresh(){
    if(disposed||!ownedSource||map.getSource('station-building-remainders')!==ownedSource)return;const state=getState(),c=map.getCenter();let changed=false;
    for(const r of records){
      const near=Math.hypot((c.lng-r.meta.anchor[0])*101000,(c.lat-r.meta.anchor[1])*111320)<3500;
      const resolved=clearance?.model(r.meta,r.footprint),key=JSON.stringify(resolved?.excluded||[]);
      if(r.clearanceKey!==key){r.clearanceKey=key;r.appearanceKey=null;r.stats.excludedComponents=resolved?.excluded||[];r.stats.clearanceHidden=false;maskEpoch=-1;changed=true;}
      const inRange=state.buildings&&map.getZoom()>=14&&near;
      // 只等建物所在位置的地形；遠處圖磚未完成不應隱藏已可定位的模型。
      const ground=inRange?(state.terrain?map.queryTerrainElevation(r.meta.anchor):0):null;
      const canShow=inRange&&Number.isFinite(ground)&&!globalThis.RailMapArt?.usePhoto(r.meta.id),lod=map.getZoom()>=16?'near':'far';
      if(canShow&&r.model?.userData.lod!==lod&&r.loading?.lod!==lod&&performance.now()>=(r.retryAt.get(lod)||0)){
        const ticket={lod};r.loading=ticket;
        buildBlenderBuilding(r.imported,lod).then(model=>{
          if(disposed||r.loading!==ticket){disposeStation(model);return;}
          if(r.model){r.scene.remove(r.model);disposeStation(r.model);}r.model=model;r.scene.add(model);r.loading=null;r.appearanceKey=null;r.stats.groundM=null;
          r.labelBox=new THREE.Box3().setFromObject(model);r.stats.meshes=0;r.stats.triangles=0;model.traverse(o=>{if(o.isMesh){r.stats.meshes++;r.stats.triangles+=o.geometry.drawRange.count/3;}});r.stats.ready=true;r.stats.lod=lod;delete r.stats.loadError;r.retryAt.delete(lod);for(let i=failures.length-1;i>=0;i--)if(failures[i].key===r.entry.key)failures.splice(i,1);maskEpoch=-1;refresh();
        }).catch(error=>{if(disposed||r.loading!==ticket)return;r.loading=null;r.retryAt.set(lod,performance.now()+30000);r.stats.loadError=error.message;if(!failures.some(f=>f.key===r.entry.key))failures.push({key:r.entry.key,message:error.message});onUpdate(r.stats);});
      }
      const visible=canShow&&!!r.model;r.maskActive=visible;let revision=r.stats.visible!==visible;
      if(r.model){r.model.visible=visible;if(visible){r.lastUsed=++clock;if(r.stats.groundM!==ground){r.model.position.z=ground;r.stats.groundM=ground;revision=true;}
        // 複合園區逐棟貼地；相連的月台與棚架可共用地面錨點，避免棚柱懸空。
        if(r.meta.calibration){
          const heights=new Map(r.meta.calibration.parts.map(p=>[p.id,state.terrain?map.queryTerrainElevation(p.terrainAnchor||p.anchor):(p.flatGroundOffsetM??0)]));
          r.model.traverse(mesh=>{if(!mesh.isMesh)return;const h=heights.get(mesh.userData.component);const ready=Number.isFinite(h);if(mesh.visible!==ready){mesh.visible=ready;revision=true;}if(ready&&mesh.position.z!==h-ground){mesh.position.z=h-ground;revision=true;}});
        }
        const inspect=!!state.stationInspection&&(state.stationInspectionAll||r.entry.key===state.place),appearance=JSON.stringify([inspect,r.stats.excludedComponents,!!state.stationSolidAppearance]);
        if(r.appearanceKey!==appearance){inspectBlenderBuilding(r.model,inspect,r.stats.excludedComponents,!!state.stationSolidAppearance,r.meta.id);r.appearanceKey=appearance;r.stats.inspection=inspect;revision=true;}
      }}
      if(r.meta.id==='taipei-main-v1'){
        const contact=visible&&!!globalThis.RailMapArt?.sat()&&!r.stats.inspection;
        if(contact){
          if(!r.contactShadow){r.contactShadow=taipeiContactShadow();r.scene.add(r.contactShadow);revision=true;}
          r.contactShadow.rotation.z=r.model.rotation.z;
          r.contactShadow.position.z=r.model.position.z+.06;
        }else if(r.contactShadow){removeContactShadow(r);revision=true;}
        r.stats.contactShadow=contact;
      }
      // 聖誕換裝（兌換品，xmas-stations.js）：有買這座站房任一系統的車站換裝，站前一棵大樹、正面一個大花圈。
      // 位置照第一次載到的模型算一次（換 LOD 不重算），高度跟著站房。
      const owned=stationOutfits(),dress=!!owned&&(MAP_STATIONS[r.meta.id]||[]).some(x=>owned.has(x));
      // 樹要避開 3D 建物、鐵軌、車道（treeBlocker）：openmaptiles 圖磚還沒載完先等，最多 4 秒（之後照當下有的算）。
      if(dress&&!r.xmas&&r.model&&visible){r.xmasWait??=performance.now();
        if(map.isSourceLoaded('openmaptiles')||performance.now()-r.xmasWait>4000){r.xmas=mapStationMesh(r.model,{id:r.meta.id,bearing:r.entry.bearing,blocked:treeBlocker(r)});r.xmasWait=null;r.scene.add(r.xmas.mesh);revision=true;}}
      else if(!dress&&r.xmas){r.xmas.dispose();r.xmas=null;revision=true;}
      if(!visible)r.xmasWait=null;
      if(r.xmas){r.xmas.mesh.visible=visible;if(visible)r.xmas.mesh.position.z=r.model.position.z;}
      r.stats.visible=visible;if(revision){r.stats.revision++;changed=true;}
    }
    // 環島巡覽只保留最近三座的 GPU 幾何。
    const cached=records.filter(r=>r.model).sort((a,b)=>b.lastUsed-a.lastUsed);for(const r of cached.slice(3))if(!r.stats.visible){r.scene.remove(r.model);disposeStation(r.model);r.model=null;r.stats.ready=false;r.stats.inspection=false;}
    if(changed){onUpdate(primary()?.stats);map.triggerRepaint();}
    scheduleMasks();
  }
  // 建物遮罩延後到「相機真的停下來」再算。maskBuildings 把所有已載入圖磚的建物解碼出來,逐棟做
  // owner() 與 clearance.blocked();maskLabels 則對每一個 symbol 圖層 setFilter,而 filter 一變
  // MapLibre 就要重跑整批圖磚的符號排版。平移時每張新圖磚都讓 sourceEpoch++,於是這兩件事每幾秒
  // 就重來一次,每次都是一個明顯的停頓。
  // 前期桌面 6x 降速排查(台北車站、拖曳 25 秒、建築 3D 開):整層移除後 >150ms 的幀
  // 由 9-15 個變成 0、p99 由 433-488ms 降到 99-103ms，指向此層的重算尖峰。
  // 判準用「距上次相機移動多久」而不是 map.isMoving():手指離開螢幕的瞬間 isMoving 就是 false,
  // 兩次滑動之間照樣會掃,等於沒延後(2026-09-08 已實測無效)。
  // 跟車時相機每幀都在動,故最多延後 MASK_DEFER_MS 一定要算一次,不會永遠不更新。
  const MASK_STILL_MS=400,MASK_DEFER_MS=15000;let maskTimer=0,maskDeferSince=0,lastMoveAt=0;
  function noteMove(){lastMoveAt=performance.now();}
  function runMasks(){
    if(disposed||!ownedSource||map.getSource('station-building-remainders')!==ownedSource){maskDeferSince=0;pending=null;maskSliced=false;return;}
    const active=[...records.filter(r=>r.stats.visible),...engineeringMasks];
    let changed=maskBuildings(clearance?[...records.filter(r=>r.maskActive),...engineeringMasks]:active);
    // 還沒算完:下一片照同一條規則排。maskDeferSince 留到算完才歸零,手指還在拖就先停,
    // 跟車(相機一直在動)已過 15s 上限就接著算,不會每一片都再等 15s。
    if(changed===null){maskSliced=true;scheduleMasks();return;}
    maskDeferSince=0;changed=maskLabels(active)||changed;
    if(changed){onUpdate(primary()?.stats);map.triggerRepaint();}
    // 分片期間進來的失效(新圖磚、路線或可見站房變了)被這一輪的快照蓋過,算完再排一次;沒變就在 maskBuildings 開頭返回。
    if(maskSliced){maskSliced=false;scheduleMasks();}
  }
  function scheduleMasks(){
    if(maskTimer||disposed)return;
    const now=performance.now();
    if(now-lastMoveAt<MASK_STILL_MS){
      if(!maskDeferSince)maskDeferSince=now;
      if(now-maskDeferSince<MASK_DEFER_MS){maskTimer=setTimeout(()=>{maskTimer=0;scheduleMasks();},150);return;}
    }
    maskTimer=setTimeout(()=>{maskTimer=0;runMasks();},0);
  }
  // 切換鏡頭可重用快取圖磚，不一定再發 content 事件；idle 時仍需重新辨識。
  // 實際 setFilter / setData 都有內容比對，不會因這次辨識啟動無限重繪。
  // 連續 render/idle 不能一直延後更新；快裝置會讓地形與模型永久不同步。
  // 合併這 100ms 內的事件，但保證第一個事件排定的更新能執行。
  function schedule(){if(timer||disposed)return;timer=setTimeout(()=>{timer=0;refresh();},100);}
  // 移動鏡頭可能換成已快取的圖磚，要重掃遮罩；一般 idle／地形更新只需重算高度。
  // openmaptiles 新資料由 sourceEpoch 使遮罩失效，不在每次 idle 強制掃建築物。
  function viewChanged(){
    // 跟車每幀都有 moveend；重用圖磚的遮罩等鏡頭暫停才重掃。
    // 模型高度仍由獨立的 schedule 準時更新，新圖磚則由 sourceEpoch 即時失效。
    clearTimeout(viewTimer);viewTimer=setTimeout(()=>{viewTimer=0;maskEpoch=-1;labelKey='';schedule();},100);schedule();
  }
  // 地形開著時,地面上的 2D 建物(building 的 fill 圖層)畫在地形貼圖(render-to-texture)裡。建物 filter 一變,
  // MapLibre 5.9 在 style 事件當下就全清貼圖,但那時圖磚還是舊 filter 的內容,下一幀就用舊內容重畫;
  // 新圖磚回來時逐磚的 freeRtt(tileID) 用 overscaledZ 判父子,openmaptiles 在 z14 以上是超採樣圖磚
  // (overscaledZ 16、canonical 14),比不到 z15–16 的地形磚(0 張),輪廓就停在舊 filter(上游 main 同樣寫法)。
  // 2026-09-23 地景＋地形台北車站:遮罩套用後的畫面與 freeRtt() 強迫重畫差 3.2 萬 px。
  // 所以等重載真的開始(styledata 時 openmaptiles 未載完)、再等它全部載完的那個圖磚事件,全清一次。
  // 全清後那一幀桌面 1x 中位數 +0.2ms、4x +1ms,不掉幀(CDP 量測);不看地形開關,地形關著時沒有貼圖可清。
  let rttPending=0;
  function styleChanged(){if(rttPending===1&&!map.isSourceLoaded('openmaptiles'))rttPending=2;}
  // MapLibre 5.9 的單張圖磚完成事件有 tile，但沒有 sourceDataType。
  // 只收 content 會漏掉拖回快取區域後的圖磚更新，使遮罩停在上一區。
  function sourceChanged(e){if(e.sourceDataType!=='content'&&!e.tile)return;if(e.sourceId==='openmaptiles'){sourceEpoch++;
    if(rttPending===2&&e.tile&&map.isSourceLoaded('openmaptiles')){rttPending=0;if(map.terrain){map.terrain.sourceCache.freeRtt();map.triggerRepaint();}}
    schedule();}else if(e.sourceId==='terrain')schedule();}
  return {
    id:'island-stations',type:'custom',renderingMode:'3d',failures,refresh,
    setEngineeringMasks(collection){
      const key=JSON.stringify(collection||null);if(key===engineeringMaskKey)return;engineeringMaskKey=key;
      engineeringMasks=(collection?.features||[]).map(f=>{const ring=f.geometry.coordinates[0],xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]);return {meta:{id:'rail-'+f.properties.stationId,anchor:[xs.reduce((a,b)=>a+b)/xs.length,ys.reduce((a,b)=>a+b)/ys.length],displayHeightM:30},masks:f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates,maskBounds:[[Math.min(...xs)-.00002,Math.min(...ys)-.00002,Math.max(...xs)+.00002,Math.max(...ys)+.00002]],stats:{visible:true,excludedFeatureIds:[]}};});
      maskEpoch=-1;labelKey='';refresh();
    },
    get engineeringMasks(){return engineeringMasks.map(r=>r.stats);},get labelBounds(){return labelBounds;},
    get stats(){return primary()?.stats;},get model(){return primary()?.model;},get meta(){return primary()?.meta;},get footprint(){return primary()?.footprint;},
    getModel(id){return records.find(r=>r.meta.id===id)?.model||null;},
    get entries(){return records.map(r=>({key:r.entry.key,...r.stats}));},
    contains:(lng,lat)=>[...records,...engineeringMasks].some(r=>r.masks.some((mask,i)=>{const [w,s,e,n]=r.maskBounds[i];return lng>=w&&lng<=e&&lat>=s&&lat<=n&&inPolygon(lng,lat,mask);})),
    onAdd(_,gl){
      for(const l of map.getStyle().layers){if(l.id==='building-3d'||(l.type==='fill'&&l['source-layer']==='building'))filters.set(l.id,map.getFilter(l.id)||null);if(l.type==='symbol')symbolFilters.set(l.id,{original:map.getFilter(l.id)||null,sourceLayer:l['source-layer']});}
      map.addSource('station-building-remainders',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
      ownedSource=map.getSource('station-building-remainders');
      const building=map.getStyle().layers.find(l=>l.id==='building-3d');
      if(building)map.addLayer({id:'station-building-context',type:'fill-extrusion',source:'station-building-remainders',minzoom:13,paint:building.paint},'building-3d');
      renderer=new THREE.WebGLRenderer({canvas:map.getCanvas(),context:gl});renderer.autoClear=false;
      map.on('idle',schedule);map.on('moveend',viewChanged);map.on('sourcedata',sourceChanged);map.on('styledata',styleChanged);map.on('move',noteMove);refresh();
    },
    render(gl,args){labelBounds=[];const clock=mapLightClock(getState().landscape ? globalThis.railIslandSunlight?.current : null),night=getState().landscape?nightAmount(globalThis.railIslandSunlight?.current):0;const canvas=map.getCanvas();for(const r of records)if(r.stats.visible&&r.model){lightModelScene(r.sun,r.ambient,r.hours,clock,1.8,1.65);r.xmas?.update(night);camera.projectionMatrix.copy(projection.fromArray(args.defaultProjectionData.mainMatrix).multiply(r.transform));renderer.resetState();renderer.render(r.scene,camera);
      const points=[];for(const x of [r.labelBox.min.x,r.labelBox.max.x])for(const y of [r.labelBox.min.y,r.labelBox.max.y])for(const z of [r.labelBox.min.z,r.labelBox.max.z]){const p=new THREE.Vector3(x,y,z+r.stats.groundM).applyMatrix4(camera.projectionMatrix);if(p.z>=-1&&p.z<=1)points.push({x:(p.x+1)*canvas.clientWidth/2,y:(1-p.y)*canvas.clientHeight/2});}
      if(points.length){const xs=points.map(p=>p.x),ys=points.map(p=>p.y),x=Math.min(...xs),y=Math.min(...ys);labelBounds.push({id:r.meta.id,x,y,width:Math.max(...xs)-x,height:Math.max(...ys)-y});}
    }},
    onRemove(){if(disposed)return;disposed=true;clearTimeout(timer);clearTimeout(viewTimer);clearTimeout(maskTimer);map.off('idle',schedule);map.off('moveend',viewChanged);map.off('sourcedata',sourceChanged);map.off('styledata',styleChanged);map.off('move',noteMove);if(ownedSource&&map.getSource('station-building-remainders')===ownedSource){for(const [id,f] of filters)if(map.getLayer(id))map.setFilter(id,f);for(const [id,{original}] of symbolFilters)if(map.getLayer(id))map.setFilter(id,original);if(map.getLayer('station-building-context'))map.removeLayer('station-building-context');if(map.getSource('station-building-remainders'))map.removeSource('station-building-remainders');}for(const r of records){removeContactShadow(r);if(r.model)disposeStation(r.model);r.xmas?.dispose();}renderer?.dispose();}
  };
}
