import {terrainElevation} from './terrain-elevation.js';
import * as THREE from '../vendor/three.module.js';
import {registerTerrainProtocol} from '../terrain.js';
import {terrainArchive} from '../terrain-source.js';
import {createStationLayer} from '../station-layer.js';
import {createWenhuGeometry,createWenhuMaterial} from '../assets/wenhu-v1/wenhu.js';
import {createRailClearance} from './rail-clearance.js';
import {routeWidth,midLift,readableScale,stationNames,vehicleMarkers} from './readability.js';
import {formationFor,assembleFormation} from './formations.js';
import {makePath,shapeKey,makeHeightProfile,formationPoses} from './train-path.js';
import {qScale,qFormation,qParts,clampAnchor,laneSide,createLane,stepLane,laneOffsetM,shiftCoordinate,depthLiftM,depthLifts,depthScale,qUndergroundFloorM,qMaxPushM,Q_BASE_HEIGHT_M,Q_REACH_M} from './q-trains.js';
import {profileLines} from './profile-lines.js';
import {createRailStructures,VIADUCT_LIFT_M,DECK_DROP as LANDSCAPE_RAIL_LIFT} from './rail-structures.js';
import {createTrainHalo} from './train-halo.js';
import {createHeadlightSpill} from './headlight-spill.js';
import {createTunnelApertures} from './tunnel-apertures.js';
import {groupTunnelPortals,PORTAL_GROUND_U} from './tunnel-portals.js';
import {installTrainLighting,setTrainSun,prepareWindowLighting,createTrainLamps,nightAmount,tunnelAmount} from './train-lighting.js';
import {headFramingDistance,headFramingPadding} from './follow-framing.js';
import {cameraMotion} from './camera-motion.js';
import {createLandscapeTrees} from './landscape-trees.js';
import {orderBuildingPasses} from './layer-order.js';
import {trainDisplayOpacity,createFadingTrainMaterial} from './train-display.js';
import {createMapOutfit,wornOutfits,vehicleOutfitSystem} from '../xmas-outfit.js';
import {painted,repaint} from '../livery-map.js';

const asset=p=>new URL('../'+p,import.meta.url).href;
const json=async p=>{const r=await fetch(asset(p));if(!r.ok)throw Error(p+' 載入失敗');return r.json();};
let libraries;
function loadScript(url){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src=url;s.onload=resolve;s.onerror=()=>reject(Error('地圖程式載入失敗'));document.head.append(s);});}
async function library(){if(!libraries)libraries=(async()=>{
  // 主站與立體列車共用固定的 MapLibre 5.9.0。
  const ml=globalThis.maplibregl;if(ml.getVersion?.()!=='5.9.0')throw Error('整合預覽需要固定的 MapLibre 5.9.0');
  await loadScript(asset('vendor/pmtiles.js'));
  registerTerrainProtocol(ml,{archive:await terrainArchive(pmtiles)});return ml;
})();return libraries;}
const empty=()=>({type:'FeatureCollection',features:[]});
// 地下透視往下要看得到多深（公尺，海平面以下）。資料最深的軌面約 −40 m，verify_3d_close_zoom 會檢查沒超過。
const UNDERGROUND_FLOOR_M=50;
const feature=(geometry,properties)=>({type:'Feature',geometry,properties});

const eyeM=new THREE.Matrix4(),eyeV=new THREE.Vector4(),eyeC=new THREE.Vector3();
export async function createLiveMap({map,landscape=false,isCurrent=()=>true,onGesture,onInteract,onError,getHeading,trainSizeMode='readable',groundMode='flat',formationMode='actual'}){
  const assertCurrent=()=>{if(!isCurrent())throw new DOMException('地圖樣式已切換','AbortError');};
  const ml=await library(),[catalog,profileData]=await Promise.all([json('assets/blender-map-v1/manifest.json'),json('integration/display-profiles.json')]);
  assertCurrent();
  const el=map.getContainer(),landscapeTheme=landscape?'landscape':'original';
  // 視口尺寸只在 map 'resize' 時重讀:project() 每車每幀都問 clientWidth,讀版面會在幀內逼瀏覽器重排(基準佔 update 11%)。
  let viewW=el.clientWidth,viewH=el.clientHeight;
  let trees=null,terrainRefreshPending=groundMode==='terrain';
  let disposed=false,ready=false,lastDetail=null,stationLayer=null,stationLabels=null,markers=null,inspection=false,frame=null,routeKey='',routeRefs=[],lastBuild=0,dirty=true,buildCenter=null,buildElev=0,buildView=null,lastNear=null,farSpan=0,farMissing=false,popup=null;
  // DEM 到貨要不要重建：近景（或還沒建過）照舊；遠景的 3D 示意線高度來自建置資料，只有上次建置有樣本因 DEM 沒到
  // 而被跳過（railHeight 回 null）才需要——不然平移過起伏地形時每片圖磚到貨都重建一次（實測半個畫面 5 次、每次 40～57ms）。
  const demRebuildWanted=()=>lastNear!==false||farMissing;
  const clearance=createRailClearance();
  const terrainState={landscape,terrain:groundMode==='terrain',buildings:true,labels:true,stationInspection:false,stationInspectionAll:true,exaggeration:1};
  const scene=new THREE.Scene(),camera=new THREE.Camera(),projection=new THREE.Matrix4(),deepProjection=new THREE.Matrix4(),anchor=ml.MercatorCoordinate.fromLngLat([121,24]),unit=anchor.meterInMercatorCoordinateUnits();
  const transform=new THREE.Matrix4().makeTranslation(anchor.x,anchor.y,0).scale(new THREE.Vector3(unit,-unit,unit));
  const cache=new Map(),pending=new Map(),models=new Map(),failed=new Set(),paths=new WeakMap(),motion=new Map(),formations=new WeakMap(),qModels=new WeakMap();
  const rails=profileLines(scene),undergroundRails=profileLines(scene,{underground:true}),structures=createRailStructures(scene),apertures=createTunnelApertures((x,y)=>{const q=new ml.MercatorCoordinate(anchor.x+x*unit,anchor.y-y*unit).toLngLat(),h=terrainSample([q.lng,q.lat]);return Number.isFinite(h)?world([q.lng,q.lat],h)[2]:null;});
  let followingCamera=false,zoomFollows=null,followReturn=null,framingView=null,framingPanelAt=0,framingPanelTop=null,framingControlsBottom=0;const pointers=new Set();
  const motionCamera=cameraMotion(map,{apply:pose=>{const previous=state._autoPan;state._autoPan=true;followingCamera=true;try{map.jumpTo(pose);}finally{followingCamera=false;state._autoPan=previous;}},onEnd:()=>map.fire('pitchend')});
  let profileVertices=[],gesture=false,gesturePanned=false,gestureOrbited=false,gestureTimer=0,ambientWas=false,realNear=false,ambientView=null,cameraAt=0,orbitBearing=0;
  const material=createWenhuMaterial(THREE);installTrainLighting(material,THREE);const lamps=createTrainLamps(THREE);material.transparent=false;material.opacity=1;
  // 在 CPU 的雙精度矩陣先合成每節車的投影，避免 GPU 以全台公尺座標做大數相減。
  // 只替換列車材質；路線、底圖、建物與車體的實際位置完全沿用原本資料。
  material.uniforms.trainClipMatrix={value:new THREE.Matrix4()};
  material.vertexShader='uniform mat4 trainClipMatrix;\n'+material.vertexShader.replace('projectionMatrix*modelViewMatrix*vec4(position,1.0)','trainClipMatrix*vec4(position,1.0)');
  function lightUniforms(mat,view,mesh){mat.uniforms.trainClipMatrix.value.multiplyMatrices(view.projectionMatrix,mesh.modelViewMatrix);const l=mesh.userData.trainLight;mat.uniforms.trainNight.value=nightAmount(globalThis.railIslandSunlight?.current);mat.uniforms.trainTunnel.value.fromArray(l?.tunnel||[0,0,0]);mat.uniforms.trainOpacity.value=(mesh.userData.trainTranslucent?.42:1)*trainDisplayOpacity(mesh.userData.displayOpacity);const box=mesh.geometry.boundingBox;mat.uniforms.trainBounds.value.set(box.min.x,box.max.x);mat.uniformsNeedUpdate=true;}
  material.onBeforeRender=(_renderer,_scene,view,_geometry,mesh)=>lightUniforms(material,view,mesh);
  const undergroundMaterial=material.clone();undergroundMaterial.transparent=true;undergroundMaterial.depthTest=true;undergroundMaterial.depthWrite=false;
  // 車體已有自己的深度前置 pass，背面被深度擋住；不再為透明雙面車逐節重畫背／正面兩次。
  undergroundMaterial.forceSinglePass=true;
  undergroundMaterial.uniforms.trainOpacity.value=.42;
  undergroundMaterial.onBeforeRender=(_renderer,_scene,view,_geometry,mesh)=>{lightUniforms(undergroundMaterial,view,mesh);};
  // 新地景時被大樓擋住的地下列車另畫一遍淡的（見 live-underground-3d）：照原本的不透明度再乘 behindK。
  const behindMaterial=undergroundMaterial.clone();behindMaterial.forceSinglePass=true;let behindK=1;
  behindMaterial.onBeforeRender=(_renderer,_scene,view,_geometry,mesh)=>{lightUniforms(behindMaterial,view,mesh);behindMaterial.uniforms.trainOpacity.value*=behindK;};
  const fadingMaterial=createFadingTrainMaterial(material,lightUniforms);
  const vehicleMaterials=[material,fadingMaterial,undergroundMaterial,behindMaterial];
  // 聖誕換裝（兌換品，xmas-outfit.js）：錢包有那個系統的列車換裝，列車兩端那節各掛一份（鹿角、項圈與鈴鐺，一個網格），只顯示朝前那一端（跟頭燈同一個判斷）；
  // 車站換裝交給 station-layer。錢包清單由 index.html 的 railIslandOutfitItems 給，一秒讀一次；季節與車庫的開關看 wornOutfits（跟車庫同一支）。
  const outfit=createMapOutfit();let wornAt=-Infinity,worn=null;
  const wornNow=()=>{const t=performance.now();if(t-wornAt>1000){wornAt=t;worn=wornOutfits(globalThis.railIslandOutfitItems?.());}return worn;};
  function dressModel(m){const list=[],ends=m.cars.length>1?[[0,1],[m.cars.length-1,-1]]:[[0,1],[0,-1]];
    for(const [index,side] of ends){const part=m.model.parts[index],car=m.cars[index];list.push({index,side,mesh:outfit.attach(car,car.children[0],side*(part.flip?-1:1),part.mesh)});}return list;}
  const vehicleDepthMaterial=material.clone();vehicleDepthMaterial.colorWrite=false;vehicleDepthMaterial.depthWrite=true;vehicleDepthMaterial.depthTest=true;
  vehicleDepthMaterial.onBeforeRender=(_renderer,_scene,view,_geometry,mesh)=>{vehicleDepthMaterial.uniforms.trainClipMatrix.value.multiplyMatrices(view.projectionMatrix,mesh.modelViewMatrix);vehicleDepthMaterial.uniformsNeedUpdate=true;};
  const ambientLight=new THREE.AmbientLight(0xffffff,1.9);scene.add(ambientLight);const sun=new THREE.DirectionalLight(0xfff3dc,2);sun.position.set(-100,-150,300);scene.add(sun);
  const sprite=document.createElement('canvas');sprite.width=sprite.height=32;const sc=sprite.getContext('2d');sc.fillStyle='#fff';sc.beginPath();sc.arc(16,16,13,0,Math.PI*2);sc.fill();
  const pointTexture=new THREE.CanvasTexture(sprite);
  const pointGeometry=new THREE.BufferGeometry(),pointMaterial=new THREE.PointsMaterial({size:10,map:pointTexture,alphaTest:.5,sizeAttenuation:false,vertexColors:true,depthTest:true});
  const points=new THREE.Points(pointGeometry,pointMaterial);points.frustumCulled=false;scene.add(points);
  const arrowGeometry=new THREE.BufferGeometry(),arrowMaterial=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  const arrows=new THREE.Mesh(arrowGeometry,arrowMaterial);arrows.frustumCulled=false;scene.add(arrows);let arrowPositions=new Float32Array(0),arrowColors=new Float32Array(0);
  const inputListeners=[];
  let vehicleLayer,underlayLayer,undergroundLayer,webgl,positions=new Float32Array(0),colors=new Float32Array(0),hits=[];
  const headlightSpill=createHeadlightSpill(scene),trainHalo=createTrainHalo(scene);
  const stats={trainHalo:trainHalo.stats,headlightSpill:headlightSpill.stats,structures:structures.stats,frames:0,vehicles:0,models:0,routeBuilds:0,geometryVersion:null,railElevationM:null,displayHeight:terrainState.terrain?'DEM + estimated rail levels':'estimated rail levels',demUnavailable:false,groundMode,landscapeTheme,trainSizeMode,formationMode,errors:[],poseSamples:[],get stationLabels(){return stationLabels?.count||0;},get routeWidthPx(){return routeWidth(map.getZoom());}};
  const report=e=>{const text=e?.message||String(e);if(stats.errors.length<20)stats.errors.push(text);onError?.(text);};
  function world(coord,height){const m=ml.MercatorCoordinate.fromLngLat(coord);return [(m.x-anchor.x)/unit,-(m.y-anchor.y)/unit,height*m.meterInMercatorCoordinateUnits()/unit];}
  // 新地景接手時（landscape-web/site.js 掛上 map.railIslandGround），地面高度改問新地景：畫面上的地形是它畫的，列車與軌道要貼這一份；
  // 它還沒載到的地方回 null，跟 MapLibre DEM 沒到貨同一個意思。新地景的地面一格一格查表，比 MapLibre 每次解析 DEM 圖磚便宜得多。
  const engineGround=()=>map.railIslandGround;
  function terrainSample(coord){const g=engineGround();if(g){const h=g.at(coord[0],coord[1]);return Number.isFinite(h)?h:null;}return terrainElevation(map,coord,ml);}
  // 起伏模式下高程讀不到時，列車與軌道一律不畫——等 DEM 到貨才擺到正確高度，免得先浮在 0 公尺再跳上山。
  // 但 DEM 要是【根本不會到】（圖磚讀壞、裝置讀不動內建地形檔），這條等待就沒有終點：畫面上是「立體列車
  // 整批消失」，不報錯也不重試。地景底圖是唯一預設起伏的底圖（rail-3d.js 的 landscapeGround），所以症狀
  // 只出現在地景，別的底圖照常有車 — 2026-09-18 Android 回報。
  // DEM 真的沒有時，MapLibre 自己也是把地表畫在 0 公尺，所以退回平坦高度才是跟畫面一致的畫法。
  // 兩個訊號都算「DEM 不會來」，任何一張圖磚到貨就一起歸零，所以慢網路下的空窗仍然照舊等待：
  //   1. 地形來源自己連續丟出載入錯誤（圖磚讀壞、分片長度不符、連粗圖磚都取不到）。
  //   2. 起伏開著、畫面中心等了 DEM_WAIT_MS 還是問不到高程——錯誤事件不是每次都有，光靠計數會漏。
  const DEM_FAIL_LIMIT=3,DEM_WAIT_MS=12000;
  let demFailures=0,demWaitFrom=terrainState.terrain?performance.now():0,demUnavailable=false;
  const terrainHeights=()=>terrainState.terrain&&!demUnavailable;
  function demGaveUp(why){if(demUnavailable)return;demUnavailable=stats.demUnavailable=true;
    report(why instanceof Error?why:Error('地形高程無法取得('+why+')，立體列車改以平坦高度顯示'));dirty=true;lastBuild=-Infinity;}
  function demRecovered(){if(!demUnavailable&&!demFailures)return;demFailures=0;demUnavailable=stats.demUnavailable=false;lastBuild=-Infinity;}
  // 逐台車、逐幀都會問 terrainHeights()，所以逾時判斷只在重建時做一次：terrainSample 要重新解析圖磚，
  // 不能放進那條熱路徑。
  function demWatch(){
    if(!terrainState.terrain){demWaitFrom=0;return;}
    // 新地景接手時（map.railIslandGround）地面是它的圖磚，換地方時中心這一點要等圖磚到才有值。MapLibre 那條靠地形圖磚每次到貨
    // （下面 sourcedata）把等待歸零、放棄後恢復，接手期間不聽它，所以這裡自己做：從中心問不到那一刻起算，問得到就歸零；
    // 放棄之後問得到了就恢復、重建。少了這段，接手 12 秒後一換地方就永久退成平坦高度（列車與跟車鏡頭都掉到約 0 公尺）。
    // 新地景的地面是查表，每次 update 問一次很便宜。
    if(engineGround()){
      if(Number.isFinite(terrainSample(map.getCenter().toArray()))){demWaitFrom=0;if(demUnavailable){demRecovered();dirty=true;}return;}
      if(!demWaitFrom)demWaitFrom=performance.now();
      if(!demUnavailable&&performance.now()-demWaitFrom>=DEM_WAIT_MS)demGaveUp('逾時');
      return;
    }
    if(!demWaitFrom)demWaitFrom=performance.now();
    if(demUnavailable||performance.now()-demWaitFrom<DEM_WAIT_MS)return;
    if(!Number.isFinite(terrainSample(map.getCenter().toArray())))demGaveUp('逾時');
  }
  function height(coord){if(!terrainHeights())return .65;const h=terrainSample(coord);return Number.isFinite(h)?h+.65:null;}
  // 同一個里程的 level，一次重建裡會被問到五次：railHeight 兩次、buriedDraw 兩次、橋墩判斷一次。
  // 借來的 level 每一次都要重跑 displayLevelAt——3x3 網格撈候選股道、逐條 locate 最近點——台北那種
  // 多線重疊的地方一個取樣點就要比對幾十條。只記住最後一次的答案，五次查詢就變一次；查詢結果只看
  // 建置期的股道資料，同一個里程不會因為地形載入或視角改變而不同，記住是安全的。
  const memoLevel=fn=>{if(!fn||fn.memoized)return fn;let lastS=NaN,last=null;
    const g=s=>{if(s!==lastS){lastS=s;last=fn(s);}return last;};
    g.memoized=true;if(fn.borrowed)g.borrowed=true;return g;};
  function pathFor(route){if(!route?.coordinates?.length)return null;if(route.physical&&route.path){route.path.elevation=route.elevation;route.path.level=memoLevel(route.level);return route.path;}let p=paths.get(route.coordinates);if(!p){p=makePath(route.coordinates,route.loop);const data=profileData.entries[shapeKey(route.coordinates)];p.elevation=route.elevation||(data&&Math.abs(data.lengthM-p.length)<.01?makeHeightProfile(data.values,data.stepM,p.length):null);p.level=memoLevel(route.level);paths.set(route.coordinates,p);}
    if(!route.physical&&!p.level&&globalThis.railIslandPhysical?.systems?.includes(route.systemId)){p.level=s=>{
      const q=p.at(s);if(!q)return null;const a=p.coordinates[q.index],b=p.coordinates[q.index+1],angle=Math.atan2(b[1]-a[1],(b[0]-a[0])*Math.cos(q.coordinate[1]*Math.PI/180));
      return globalThis.railIslandPhysical.displayLevelAt(route.systemId,q.coordinate,angle)||{kind:'surface',offsetM:0,estimated:true,displayOnly:true};
    };p.level.borrowed=true;p.level=memoLevel(p.level);}return p;
  }
  // 一次重建裡，同一個取樣點的地形高程會被問三次：railHeight、覆土複查、橋墩地面用的是同一組經緯度。
  // queryTerrainElevation 每一次都要重新解析「這是哪一張 DEM 圖磚」，實測台北 z15 一次重建有 41%
  // 的時間花在這上面。只記住上一次的座標與答案，比兩個數就擋掉後面兩次查詢。
  // 兩件事不要做：(1) 別拿座標拼字串當鍵——浮點數轉字串比查詢本身還貴，實測光拼鍵就吃掉 82 毫秒；
  // (2) 別跨重建留著——算繪每一幀都在問列車腳下的高程，圖磚到貨後舊答案就是錯的。
  let terrainCaching=false,tcLon=NaN,tcLat=NaN,tcValue=null;
  function terrainAt(coordinate){
    if(terrainCaching&&coordinate[0]===tcLon&&coordinate[1]===tcLat)return tcValue;
    const g=terrainSample(coordinate);
    if(terrainCaching){tcLon=coordinate[0];tcLat=coordinate[1];tcValue=g;}
    return g;
  }
  // 有 terrainHeightM 時，地表查詢只是拿來問「這裡的 DEM 到貨了沒」——高度本身來自建置資料，
  // 查回來的值當場丟掉。但逐節車廂每一幀都問一次：台北車站畫面裡一百多列車、上千節車廂，
  // 等於為同一張 DEM 圖磚重複解析上千次，實測平移時有 22% 的時間花在這組查詢上。
  // 一張 DEM 圖磚橫跨好幾公里，用 0.001 度（約 110 公尺）一格的格線記住答案綽綽有餘；
  // 答案會隨圖磚到貨改變，所以每一幀清一次。
  const LOADED_STEP=.001,loadedCells=new Map();
  function terrainLoaded(coordinate){
    const key=Math.round(coordinate[0]/LOADED_STEP)*4e7+Math.round(coordinate[1]/LOADED_STEP);
    if(loadedCells.has(key))return loadedCells.get(key);
    const v=Number.isFinite(terrainSample(coordinate));loadedCells.set(key,v);return v;
  }
  function railHeight(path,s){
    if(path)s=path.closed?((s%path.length)+path.length)%path.length:Math.max(0,Math.min(path.length,s));
    // 實體軌道以畫面地表為基準；舊 DEM 淨空含全線 +2.5m，不能再把它當路基高度。
    // 軌道、逐節車廂及跟車鏡頭共用此函式，保留交會層差，不以橋墩填補資料誤差。
    // 新地景接手時，股道改貼新地景自己的軌頂（landscape-web/site.js railTop）：它畫的道床、橋就在那個高度，
    // 建置期剖面照舊 DEM 求解，小橋與月台處會多拱 1～6 公尺、洞口高好幾公尺。隧道也一起換，洞口內外才接得上（App 的新擺位同樣連地下段都用它）。
    // 網站的道床頂面在軌頂下 .35（rail-structures.js DECK_DROP），所以軌頂抬 .35，網站道床頂面正好落在新地景軌頂、比它的道床面高 .17，兩層不打架。
    // 找不到同一條股道就照原本的剖面。
    if(path?.level&&terrainHeights()){const g=engineGround(),level=g?.railTop?path.level(s):null;
      if(level?.wayId){const q=path.at(s)?.coordinate,top=q?g.railTop(level.wayId,q[0],q[1]):NaN;if(Number.isFinite(top))return top+LANDSCAPE_RAIL_LIFT;}}
    if(path?.level){const absolute=terrainHeights()?path.level(s)?.terrainHeightM:undefined;if(Number.isFinite(absolute))return terrainLoaded(path.at(s).coordinate)?absolute+.65:null;const ground=terrainHeights()?terrainAt(path.at(s).coordinate):0,level=path.level(s),offset=(terrainHeights()?level?.offsetM:level?.flatOffsetM??level?.offsetM)??0;return Number.isFinite(ground)?ground+offset+.65:null;}
    const h=path?.elevation?(terrainHeights()?path.elevation(s):0):terrainHeights()?null:0;return Number.isFinite(h)?h+.65:null;
  }
  // 鋼軌 .14 公尺寬，z17 以下不到一個像素，畫了只是燒頂點。枕木再近一級才長出來。
  const detailLevel=()=>{const z=map.getZoom();return z>=18.5?2:z>=17?1:0;};
  // 舊地景起伏專用。只在剛跨過 z17 後往回縮的窄區間續畫洞口，鋼軌與橋墩仍用既有細節門檻。
  const stablePortalZoom=globalThis.RAIL_ISLAND_PORTAL_128!==false;
  let lastPortalDetail=false;
  const showPortals=detail=>detail>=1||(stablePortalZoom&&lastPortalDetail&&terrainState.terrain&&!engineGround()&&map.getZoom()>=16.95);
  // 開關預設開，設為 false 才關。近景圖磚只到一部分時，已知車身中心高度的列車才補缺值。
  // 暫時沿用同一股道最靠近缺口的已知高度，等該點圖磚到貨再改回正常取樣。
  // 車廂中心與俯仰的前後取樣共用此函式，避免 null 參與算術後當成海拔零公尺。
  function provisionalRail(s,rail,h){
    const bounds=[];
    return x=>{
      const z=rail(x);if(Number.isFinite(z))return z;
      const side=x<s?0:1;
      let anchor=bounds[side];
      if(!anchor||Math.abs(x-s)<Math.abs(anchor.at-s)){
        let at=s,missing=x,height=h;
        // 缺值時往車身中心反查接縫位置，兩側各自從已知邊界延續。
        for(let k=0;k<10;k++){
          const mid=(at+missing)/2,value=rail(mid);
          if(Number.isFinite(value)){at=mid;height=value;}else missing=mid;
        }
        anchor=bounds[side]={at,z:height};
      }
      return anchor.z;
    };
  }
  // 大寮露天切坡。軌頂採新地形，地面繪製仍會被舊地形的深度截掉。
  // 只替已核對的三段股道（兩股正線與其間的渡線）另選現有的深度繪製次序，不改車身的實際位置或隧道分層。
  const daliaoWays126=new Set(['542835033','542835034','500125482']);
  function daliaoPath126(path,v,q,portalPath){
    if(globalThis.RAIL_ISLAND_PORTAL_128===false||q||v.route?.physical!==true||
      map.railIslandPhotoWatching||!terrainHeights()||!path?.level||path.level.borrowed)return portalPath;
    const g=engineGround();if(!g?.railTop)return portalPath;
    return {length:path.length,level(s){
      const l=portalPath.level(s);
      if(l?.kind!=='surface'||!daliaoWays126.has(String(l.wayId))||
         l.displayOnly||l.sourceWayId||l.terrainTransition!==false||l.layer!=null)return l;
      const p=path.at(s)?.coordinate;if(!p)return l;
      const top=g.railTop(l.wayId,p[0],p[1]),ground=terrainAt(p);
      if(!Number.isFinite(top)||!Number.isFinite(ground)||top<ground)return l;
      return {...l,offsetM:top-ground,daliaoOpen126:true};
    }};
  }
  // 洞口外的露天引道：求解用的原始層位會沿坡道從地下拉上來，數值低於 -3，但那一段已經在洞外。
  // 有沒有露出來要看畫面上的軌面與地面，不看原始層位；地面還沒到貨、或軌面真的比地面低（路塹蓋在舊地形下）才照地下段畫。
  const onRamp=level=>!!level&&level.kind!=='tunnel'&&level.kind!=='bridge'&&(level.offsetM??0)<-3;
  function isUnderground(path,s){const level=path?.level?.(s);if(level?.kind==='tunnel')return true;if(!onRamp(level))return false;
    const q=path.at?.(Math.max(0,Math.min(path.length,s)))?.coordinate;if(!q)return true;
    const h=railHeight(path,s),g=terrainHeights()?terrainAt(q):0;return !(Number.isFinite(h)&&Number.isFinite(g)&&h>=g);}
  // 地下軌道分三種畫法：
  //   xray  透視——live-underground-3d 那一層自己清深度，看得穿地表，台北地下路網正是靠它。
  //   depth 一般線層——會被地形擋住，山自己把山岳隧道遮掉。
  //   none  完全不畫——軌面比地表還高的隧道段，畫出來就是一條浮在半空的線。
  // 分界不看隧道種類：種類是整條連續隧道一個值，台北地下段一路連到南港的丘陵，整段會被算成
  // 山岳。改成逐點量「這一點的地表是不是山坡」——取樣點周圍 ±55 公尺十字的地形高差。
  // 實測台北地下段中位 0.6 公尺（p90 1.5），高鐵三義穿山脊那段 38～39 公尺；取 10 公尺為界，
  // 台北只有 3% 受影響。山坡表面露出軌道線的問題就出在山脊那一段。
  // 覆土深度仍是第二道：全台 42984 個取樣點 72.7% 淺於 30 公尺，30 公尺約十層樓，再深線就
  // 不像在腳下。建置期的地表值（display-profiles）比隨站出貨的 DEM 平均高 5.2 公尺（p90 11.8），
  // 所以淺覆土段要拿真正畫得出來的地形再判一次，深的直接用建置值判，省下逐點地形查詢。
  const SEE_THROUGH_COVER_M=30,SEE_THROUGH_RELIEF_M=10,RELIEF_STEP=.0005,COVER_RECHECK_M=12;
  // 格子的十字探點正好落在相鄰格子的中心上，所以探點的高程另外記一份，相鄰格子互相沿用，
  // 一格五次查詢攤下來只剩約一次。鍵用整數格號算出來的數字，不走字串。
  const reliefCells=new Map(),reliefPoints=new Map(),cellKey=(gx,gy)=>gx*4e7+gy;
  function reliefPoint(gx,gy){
    const key=cellKey(gx,gy);if(reliefPoints.has(key))return reliefPoints.get(key);
    const g=terrainSample([gx*RELIEF_STEP,gy*RELIEF_STEP]);reliefPoints.set(key,g);return g;
  }
  function localRelief(coordinate){
    const gx=Math.round(coordinate[0]/RELIEF_STEP),gy=Math.round(coordinate[1]/RELIEF_STEP),key=cellKey(gx,gy);
    if(reliefCells.has(key))return reliefCells.get(key);
    let lo=Infinity,hi=-Infinity,value=null;
    for(const [dx,dy] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
      const g=reliefPoint(gx+dx,gy+dy);
      if(!Number.isFinite(g)){lo=Infinity;break;}
      lo=Math.min(lo,g);hi=Math.max(hi,g);}
    if(lo!==Infinity)value=hi-lo;
    reliefCells.set(key,value);return value;
  }
  function buriedDraw(path,s,coordinate,railM){
    if(!isUnderground(path,s))return null;
    const cover=path?.level?.(s)?.coverM;
    if(!Number.isFinite(cover)||!terrainState.terrain)return 'xray';   // 沒有覆土資料、或平面模式沒有山可擋，沿用舊行為
    if(cover<=0)return 'none';
    const relief=localRelief(coordinate),hilly=Number.isFinite(relief)&&relief>=SEE_THROUGH_RELIEF_M;
    if(hilly||cover<COVER_RECHECK_M){const g=terrainAt(coordinate);if(Number.isFinite(g)&&g<=railM)return 'none';}
    return hilly||cover>SEE_THROUGH_COVER_M?'depth':'xray';
  }
  // 分段重建的狀態（見 startLines）。LINE_MARGIN＝原本近景建置範圍的外框（度）；BUILD_EXTEND＝再往外推畫面寬高的幾成。
  const LINE_SLICE_MS=6,LINE_MARGIN=.004,BUILD_EXTEND=.25,lineChannel=new MessageChannel();
  let lineJob=null,lineQueued=false,lineDeadline=Infinity,builtBox=null,haveLines=false,groundRev=-1;
  let renderedPiers=[],checkPierGround=false,pierTileZoom=null;
  function clearLines(){renderedPiers=[];haveLines=false;stats.undergroundRailSegments=stats.buriedDepthSegments=stats.buriedHiddenSegments=0;reliefCells.clear();reliefPoints.clear();profileVertices=[];rails.set([]);undergroundRails.set([]);structures.set([],[]);apertures.set([]);}
  // 遠景（raw zoom <14）的起伏地形：示意線形一樣走這個 3D 自訂層，不交給 MapLibre 的地形 RTT。
  // RTT 依距離把遠處換成低一、兩級的地形圖磚貼圖（pitch 62 時 z12→z11→z10→z9），同一條線一過圖磚
  // 交界就變粗變糊，交界連起來是圍著鏡頭的一圈；原生 R3dLines 也是全程 3D 畫線、靠深度到地平線。
  // 只畫示意線：實體股道、橋墩、洞口、profileVertices 都是近景的事。取樣步距跟畫面比例走（每 2.5 個
  // CSS 像素一點、最少 20 公尺），範圍取可見邊界外推四分之一，鏡頭移過邊界的兩成才重建（見 update）。
  // 遠景跟 App 的平面線一樣不分地上地下：地下段貼著地表畫（取軌頂與地表＋0.65 m 的高者），不藏、不透視。
  // 示意線借來的層位在隧道口、短隧道與短橋交錯處每幾百公尺就換一次，照近景規則藏起來，線會斷成一節一節。
  function* buildFarLines(bounds){
    const c=map.getCenter(),mpp=40075016.686*Math.cos(c.lat*Math.PI/180)/(512*2**map.getZoom()),stepM=Math.max(20,2.5*mpp);
    const spanLon=bounds.getEast()-bounds.getWest(),spanLat=bounds.getNorth()-bounds.getSouth();
    const w=bounds.getWest()-spanLon/4,e=bounds.getEast()+spanLon/4,s0=bounds.getSouth()-spanLat/4,n0=bounds.getNorth()+spanLat/4;
    farSpan=Math.max(spanLon,spanLat);
    const lineSegments=[];let missing=0,tick=0;
    for(const r of frame.routes){if(r.physical)continue;const path=pathFor(r);if(!path?.elevation)continue;const coords=r.coordinates;
      for(let i=1;i<coords.length;i++){const a=coords[i-1],b=coords[i];
        if(Math.min(a[0],b[0])>e||Math.max(a[0],b[0])<w||Math.min(a[1],b[1])>n0||Math.max(a[1],b[1])<s0)continue;
        const start=path.d[i-1],end=path.d[i],length=end-start;if(!(length>0))continue;
        const n=Math.max(1,Math.ceil(length/stepM));let prev=null;
        for(let k=0;k<=n;k++){if(!(++tick&15)&&performance.now()>lineDeadline)yield;const s=start+length*k/n,q=path.at(Math.min(path.length,s)).coordinate,h=railHeight(path,s),g=h!==null&&isUnderground(path,s)?terrainAt(q):NaN,p=h===null?null:world(q,Number.isFinite(g)?Math.max(h,g+.65):h);if(h===null)missing++;
          if(prev&&p)lineSegments.push({a:prev,b:p,color:r.displayColor||r.color,physical:false});
          prev=p;}
      }}
    const railsReady=yield* rails.build(lineSegments,lineDue);
    if(lineDue())yield;
    return ()=>{clearLines();railsReady();stats.railSegments=lineSegments.length;farMissing=missing>0;stats.farMissingSamples=missing;};
  }
  function* lineBuild(){
    if(!frame)return clearLines;
    const c=map.getCenter(),near=map.getZoom()>=14,view=map.getBounds();lastNear=near;const detail=detailLevel();lastDetail=detail;lastPortalDetail=showPortals(detail);buildCenter=[c.lng,c.lat];buildElev=terrainState.terrain?terrainSample(buildCenter):0;buildView=[map.getZoom(),map.getPitch(),map.getBearing()];lastBuild=performance.now();dirty=false;stats.routeBuilds++;
    reliefCells.clear();reliefPoints.clear();
    if(!near){builtBox=null;if(terrainState.terrain)return yield* buildFarLines(view);return clearLines;}
    // 近景建得比畫面大：四邊各外推畫面寬高的 BUILD_EXTEND（再加原本 .004 度、約 400 公尺的邊）。update 只在畫面超出這一圈時才重建，
    // 轉動、縮放、短距離平移都沿用同一份。範圍只會比原本大，原本畫得到的線一條不少。
    const ew=LINE_MARGIN+(view.getEast()-view.getWest())*BUILD_EXTEND,ns=LINE_MARGIN+(view.getNorth()-view.getSouth())*BUILD_EXTEND,west=view.getWest()-ew,east=view.getEast()+ew,south=view.getSouth()-ns,north=view.getNorth()+ns;
    builtBox=[west,south,east,north];
    const lineSegments=[],buriedSegments=[],structureSegments=[],piers=[],pv=[];let hidden=0,depthN=0,tick=0;
    // 洞口取建置時算好的清單（railIslandPhysical.portals），不從股道取樣推。算繪端只走「當下
    // 有車在跑」的股道，沒車的隧道整段都取樣不到，推不出任何一個洞口。
    const portals=[];
    if(lastPortalDetail)for(const source of globalThis.railIslandPhysical?.portalPaths||[]){
      const {coordinate:q,angle,system}=source,[lon,lat]=q;
      if(lon<west||lon>east||lat<south||lat>north)continue;
      const sample=d=>{const point=source.at(d),level=point.level,h=railHeight({level:()=>level,at:()=>point,length:0},0);return Number.isFinite(h)?world(point.coordinate,h):null;};
      const p=sample(0),samples=[0,3,6,9,12].map(sample);if(!p||samples.some(p=>!p))continue;
      portals.push({p,angle,system,coordinate:q,samples,scale:ml.MercatorCoordinate.fromLngLat(q).meterInMercatorCoordinateUnits()/unit});
    }
    const portalGroups=groupTunnelPortals(portals);
    for(const item of portalGroups){
      // 合併後再沿外牆取樣，且橫向的正負必須與模型的 u 軸一致。
      const mx=anchor.x+item.p[0]*unit,my=anchor.y-item.p[1]*unit,
            center=new ml.MercatorCoordinate(mx,my,0).toLngLat(),mLon=111320*Math.cos(center.lat*Math.PI/180),
            ux=-Math.sin(item.angle),uy=Math.cos(item.angle);
      item.ground=PORTAL_GROUND_U.map(f=>{
        const u=f*(item.halfWidth+4),q=[center.lng+ux*u/mLon,center.lat+uy*u/110574],g=terrainState.terrain?terrainAt(q):0;
        return Number.isFinite(g)?world(q,g)[2]:null;
      });
    }
    const ground=q=>terrainState.terrain?terrainAt(q):0,PIER_M=32;
    for(const r of frame.routes){const coords=r.coordinates,vertices=[],path=pathFor(r);let lastPierS=-Infinity;for(let i=1;i<coords.length;i++){
      const a=coords[i-1],b=coords[i];if(Math.min(a[0],b[0])>east||Math.max(a[0],b[0])<west||Math.min(a[1],b[1])>north||Math.max(a[1],b[1])<south)continue;
      for(const [lo,hi] of r.drawingRanges||[[0,Infinity]]){
      const start=Math.max(path.d[i-1],lo),end=Math.min(path.d[i],hi);if(end<=start)continue;
      // 露天段每 5 公尺取樣是為了貼地形與接結構；地下段兩者都不需要，密度照舊只是在燒 CPU。
      // 實測台北車站 z15 一次重建 28613 段、559 ms（桌面 6x 降速），幾乎全是地下段。改成 20 公尺
      // 一格：弦與真實線形的偏差在半徑 150 公尺的彎道也只有 0.33 公尺，隔著地表看不出來。
      const length=end-start,stepM=isUnderground(path,start)?20:5,n=(terrainState.terrain||path.level)?Math.max(1,Math.ceil(length/stepM)):1;let prev=null,prevGround=null,prevQ=null;
      for(let k=0;k<=n;k++){if(!(++tick&15)&&performance.now()>lineDeadline)yield;const s=start+length*k/n,q=path.at(Math.min(path.length,s)).coordinate,h=railHeight(path,s),p=h===null?null:world(q,h),
        // 兩端的節點跟相鄰股道共用，在節點上問會問到隔壁那條：洞口前最後一小段會被當成隧道而漏畫。往這一段內側退一點再問。
        inside=k===0?s+Math.min(.05,length/2):k===n?s-Math.min(.05,length/2):s;if(prev&&p){vertices.push(...prev,...p);
        if(terrainState.terrain||r.physical||r.drawingRanges){const draw=buriedDraw(path,inside,q,h);
          if(draw==='none')hidden++;
          else{if(draw==='depth')depthN++;(draw==='xray'?buriedSegments:lineSegments).push({a:prev,b:p,color:r.displayColor||r.color,physical:!!r.physical,depth:draw==='depth'});}}}
        if(r.physical&&p&&!isUnderground(path,inside)){
          const g=ground(q),gp=Number.isFinite(g)?world(q,g)[2]:null,level=path.level?.(inside),scale=ml.MercatorCoordinate.fromLngLat(q).meterInMercatorCoordinateUnits()/unit;
          if(prev&&Number.isFinite(gp)&&Number.isFinite(prevGround)){const seg={a:prev,b:p,groundA:prevGround,groundB:gp,bridge:level?.kind==='bridge'&&level.offsetM>0,transition:!!level?.terrainTransition,scale,narrow:r.systemId==='tsc_sched'};
            // 新地景在這裡畫了平交道鋪板：這一小段道床讓開（鋼軌留著），見 rail-structures.js 的 gap。
            const gap=seg.bridge?null:engineGround()?.deckSpan?.(prevQ,q);if(gap)seg.gap=gap;structureSegments.push(seg);}
          prevGround=gp;
        }else prevGround=null;
        prev=p;prevQ=q;}
      // 橋墩放在「量化方位的投影格線」上（格距 32 公尺，格線綁世界座標，平移視角不會滑動）：雙線的兩條平行股道
      // 投影到同一條格線，橋墩才會對齊成一排，而不是各自從自己的里程原點數、兩線錯開半根。方位量化成 10° 一格，
      // 同格的平行線共用格線；轉彎換格時允許一次不規則間距，但同一股道兩根不得近於格距四成。地形未載入時不猜地面高度。
      if(r.physical){const wa=world(a,0),wb=world(b,0),bin=Math.round(Math.atan2(wb[1]-wa[1],wb[0]-wa[0])/(Math.PI/18))*(Math.PI/18),cx=Math.cos(bin),cy=Math.sin(bin),qa=wa[0]*cx+wa[1]*cy,qb=wb[0]*cx+wb[1]*cy,dq=qb-qa,segLen=path.d[i]-path.d[i-1];
       if(Math.abs(dq)>1e-6)for(let k=Math.ceil(Math.min(qa,qb)/PIER_M);k*PIER_M<=Math.max(qa,qb);k++){const s=path.d[i-1]+(k*PIER_M-qa)/dq*segLen;if(s<start||s>=end||Math.abs(s-lastPierS)<PIER_M*.4)continue;
        const level=path.level?.(s);
        if(isUnderground(path,s))continue;
        const point=path.at(s),q=point.coordinate,h=railHeight(path,s),g=ground(q);if(!Number.isFinite(h)||!Number.isFinite(g))continue;
        // 高填方段照高架橋畫（見 rail-structures.js VIADUCT_LIFT_M），橋墩要跟著補，否則橋面會浮在半空。
        if(!(level?.kind==='bridge'&&level.offsetM>0)&&!(h-g>=VIADUCT_LIFT_M))continue;
        lastPierS=s;
        const scale=ml.MercatorCoordinate.fromLngLat(q).meterInMercatorCoordinateUnits()/unit;
        piers.push({p:world(q,h),ground:world(q,g)[2],angle:Math.atan2(b[1]-a[1],(b[0]-a[0])*Math.cos(q[1]*Math.PI/180)),scale,coordinate:q,railHeightM:h,groundM:g,narrow:r.systemId==='tsc_sched'});
      }}
      }
    }if(vertices.length)pv.push(vertices);}
    // 橋墩、路基、洞口的模型也分段算（俯角大時這一步自己就要一百毫秒上下），算完才跟線一起換上
    const structuresReady=yield* structures.build(structureSegments,piers,detail,portalGroups,lineDue);
    // 示意線的頂點陣列也分段填（俯角大時好幾萬段）；這一段的時間用完了就先讓出，換上那一步自己佔一段、只剩把算好的陣列接上去
    const railsReady=yield* rails.build(lineSegments,lineDue),buriedReady=yield* undergroundRails.build(buriedSegments,lineDue);
    if(lineDue())yield;
    // 換上：到這裡才清掉上一份（重建途中畫面照舊是上一份，不會一閃空白）
    return ()=>{clearLines();profileVertices=pv;stats.buriedHiddenSegments=hidden;stats.buriedDepthSegments=depthN;railsReady();buriedReady();structuresReady();renderedPiers=piers;checkPierGround=true;apertures.set(terrainState.terrain?portalGroups:[]);stats.undergroundRailSegments=buriedSegments.length;
    stats.railSegments=lineSegments.length;};
  }
  // 重建分段做：一次重建約兩百毫秒（沿線取高、生成橋墩隧道與剖面線），原本整段卡在一格裡，轉動、縮放時每 250 ms 一次＝操作時感覺到的卡頓。
  // 改成產生器，每段最多做 LINE_SLICE_MS 就讓出主執行緒（下一段用 MessageChannel 排在畫面之間接著做，不等下一格），
  // 做完才一次換上。第一次建、近景／遠景切換、線被清掉之後（畫面上沒有可沿用的那一份）仍一次做完，跟原本一樣。
  const lineDue=()=>performance.now()>lineDeadline;
  function startLines(sync){
    lineJob={gen:lineBuild(),ms:0,slices:0,sliceMax:0};
    if(sync)stepLines(Infinity);else{stepLines(LINE_SLICE_MS);if(lineJob)queueLines();}
  }
  function stepLines(budget){
    const job=lineJob,t0=performance.now();lineDeadline=t0+budget;terrainCaching=true;tcLon=tcLat=NaN;let r;
    try{r=job.gen.next();}catch(e){lineJob=null;throw e;}
    finally{terrainCaching=false;const d=performance.now()-t0;job.ms+=d;job.slices++;job.sliceMax=Math.max(job.sliceMax,d);}
    if(!r.done)return;
    lineJob=null;const c0=performance.now();r.value?.();haveLines=true;const commit=performance.now()-c0;job.ms+=commit;
    stats.lineBuildMs=+job.ms.toFixed(1);stats.lineBuildMaxMs=Math.max(stats.lineBuildMaxMs||0,stats.lineBuildMs);stats.lineBuildSlices=job.slices;stats.lineSliceMaxMs=+job.sliceMax.toFixed(1);stats.lineCommitMs=+commit.toFixed(1);
  }
  // 分段建置會跨過 DEM 換片。即將顯示的那份橋墩必須對到本幀的地面，
  // 新幾何完成、圖磚到貨或取樣層級改變才核對；穩定畫面不用逐幀巡橋墩。
  function alignPierGround(){
    if(!terrainState.terrain||!frame||!renderedPiers.length)return;
    const tileZoom=map.transform.tileZoom;
    if(!checkPierGround&&tileZoom===pierTileZoom)return;
    pierTileZoom=tileZoom;
    const stale=renderedPiers.some(({coordinate,groundM})=>{
      const current=terrainSample(coordinate);
      return current===null||Math.abs(current-groundM)>.01;
    });
    if(stale)startLines(true);
    checkPierGround=false;
  }
  function queueLines(){if(!lineQueued&&!disposed){lineQueued=true;lineChannel.port2.postMessage(0);}}
  lineChannel.port1.onmessage=()=>{lineQueued=false;if(disposed||!lineJob)return;try{stepLines(LINE_SLICE_MS);}catch(e){report(e);return;}if(lineJob)queueLines();else map.triggerRepaint();};

  async function geometry(id){if(cache.has(id))return cache.get(id);if(!pending.has(id))pending.set(id,(async()=>{
    const meta=catalog.meshes[id],r=await fetch(asset('assets/blender-map-v1/'+meta.file));if(!r.ok)throw Error('列車模型載入失敗');const b=await r.arrayBuffer();
    if(b.byteLength!==meta.byteLength)throw Error('列車模型長度不符');
    if(globalThis.crypto?.subtle){
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
      if(hash!==meta.sha256)throw Error('列車模型版本不符');
    }
    const data=new Float32Array(b.byteLength/4),view=new DataView(b);for(let i=0;i<data.length;i++)data[i]=view.getFloat32(i*4,true);const g=createWenhuGeometry(THREE,{data});prepareWindowLighting(g,THREE);if(disposed){g.dispose();return null;}cache.set(id,g);return g;
  })());try{return await pending.get(id);}finally{pending.delete(id);}}
  // 自製列車的塗裝：同一個網格換好顏色另存一份，設計改了就用新的那份，舊的留最近 24 份。
  const coated=new Map();
  async function geometryOf(id,model){
    if(!model.own&&!painted(model.paint))return geometry(id);
    const key=model.paintKey+'|'+id;let g=coated.get(key);
    if(!g&&model.own){g=createWenhuGeometry(THREE,{data:ownMap.dataOf(id)});prepareWindowLighting(g,THREE);}
    else if(!g){const base=await geometry(id);if(!base)return null;g=coated.get(key);
      if(!g){g=createWenhuGeometry(THREE,{data:repaint(base.getAttribute('position').data.array,id,model.paint)});prepareWindowLighting(g,THREE);}}
    coated.delete(key);coated.set(key,g);
    for(const [k,old] of coated){if(coated.size<=24)break;coated.delete(k);old.dispose();}
    return g;
  }
  const qMode=()=>trainSizeMode==='q',fMode=()=>qMode()?'three':formationMode;
  // 聖誕老人雪橇（formations.js XMAS_SLEIGH）：頭車麋鹿的腳是另一組網格，legFrames 格奔跑＋最後一格站立。
  // 跑的時候照牆鐘換格（一圈 SLEIGH_GAIT_MS，跟地圖倍速無關，快轉時腳步不會糊成一片）；停站、地圖暫停時站著。
  // 雪橇恆走 Q 的三節排法（網格本身就是實際大小），但倍率恆為 1：不放大、不側移、也不套「好讀」加寬，貼著真實股道跑。
  // 放大就會插進旁邊的東西——新地景電桿在軌道中心外 3 m、腕臂 5.1 m 起（landscape-web tw2-infra ocsGeo），雪橇寬 3.2 m、高 4.9 m。
  const SLEIGH_GAIT_MS=520;
  function sleighLegIds(model){return model.sleigh&&model.legFrames?[...Array.from({length:model.legFrames},(_,i)=>'xmas-sleigh-legs-'+i),'xmas-sleigh-legs-stand']:[];}
  function sleighLegs(legs,body,moving,now){const g=moving?legs.frames[Math.floor(now/SLEIGH_GAIT_MS*legs.frames.length)%legs.frames.length]:legs.stand;if(legs.mesh.geometry!==g)legs.mesh.geometry=g;
    const mesh=legs.mesh;mesh.userData=body.userData;mesh.material=body.material;mesh.layers.mask=body.layers.mask;legs.frame=moving?legs.frames.indexOf(g):-1;}
  // 雪橇讓車（12-12 使用者：「有列車來的時候 他們應該要能夠閃避」，選「飛起來」）：同一股道上有別的車靠近，麋鹿帶頭往上飛，
  // 整台高過電桿頂，車過了再落回軌道；停在站上有車進同一股，也浮在上空等它開走。純畫面：排班、位置、時刻都不變，
  // 網頁與 App 各自照眼前的車算。高度＝台鐵電桿 7.3 m（landscape-web tw2-infra ocsGeo 的 H）再高 1.7 m；起降時會穿過電車線一下。
  // 高度只看「離最近那台車的車身還有幾公尺」（不看時間），快轉、暫停、拖時鐘都一樣；離車身 10 m 內整台飛滿，約 68 m 外貼軌。
  // 每節多算「離車頭幾公尺」，所以麋鹿先起、雪橇後起，降落時雪橇先著地——車頭一路朝上。
  // 地下段與隧道只升到車頂上方（車高約 4.2 m），離洞口 40 m 內照比例壓低。
  const SLEIGH_FLY_M=9,SLEIGH_FLY_LOW_M=5,SLEIGH_FLY_FULL_M=10,SLEIGH_FLY_RAMP_M=40,SLEIGH_TOUCH_M=3.1,SLEIGH_CLEAR_M=3.7,SLEIGH_OPEN_M=40;
  function vehicleLengthM(o){const mm=models.get(o.id);if(mm?.model?.q&&mm.qS)return mm.model.lengthM*mm.qS;const f=formationFor(o,fMode());return f?f.lengths.reduce((x,y)=>x+y,0):0;}
  function openSky(path,x){let f=1;for(let d=-SLEIGH_OPEN_M;d<=SLEIGH_OPEN_M;d+=10)if(isUnderground(path,x+d))f=Math.min(f,Math.abs(d)/SLEIGH_OPEN_M);return f;}
  // 回傳給 formationPoses 的軌面高度函式（車身高度與俯仰都從它來）；m.flyM＝車頭這一幀飛多高。
  function sleighRail(v,m,path,s,facing,parts,vehicles){
    const first=parts[0],last=parts.at(-1),front=s+facing*(first.offsetM+first.lengthM/2),back=s+facing*(last.offsetM-last.lengthM/2),lo=Math.min(front,back),hi=Math.max(front,back),cos=Math.cos(v.latitude*Math.PI/180);
    // 沿別台車的車身每 10 m 量一次離雪橇股道多遠：中心距 3.1 m 內兩邊車身疊在一起，要讓；3.7 m 外（相鄰股道至少 3.8 m）擦不到。
    // 只看車身中心的話，車尾還在這一股、或正斜著過岔道的車就不會讓。層差 3 m 以上的是立體交叉，也不算。
    const near=[];
    for(const o of vehicles){if(o===v||o.xmasSleigh||o.systemId!==v.systemId)continue;const len=vehicleLengthM(o);if(!len)continue;
      if(Math.hypot((o.longitude-v.longitude)*111320*cos,(o.latitude-v.latitude)*110574)>(hi-lo+len)/2+SLEIGH_FLY_FULL_M+SLEIGH_FLY_RAMP_M+20)continue;
      const own=Number.isFinite(o.chainageM)?pathFor(o.route):null;
      for(let d=-len/2;;d=Math.min(len/2,d+10)){
        const q=own?own.at(o.chainageM+d)?.coordinate:d+10>0&&d<=0?[o.longitude,o.latitude]:null,at=q&&path.locate(q,s);
        if(at&&at.error<SLEIGH_CLEAR_M&&!(own&&Math.abs(railHeight(own,o.chainageM+d)-railHeight(path,at.s))>3)){
          const t=Math.max(0,Math.min(1,(SLEIGH_CLEAR_M-at.error)/(SLEIGH_CLEAR_M-SLEIGH_TOUCH_M)));near.push([Math.max(0,at.s-hi,lo-at.s),t*t*(3-2*t)]);}
        if(d>=len/2)break;}}
    // 車頭在空隙 < 10 m＋雪橇全長＋40 m 時開始起飛；空隙 < 10 m 時連最後一節都飛滿。
    const L=hi-lo;m.flyM=0;if(!near.some(([gap])=>gap<SLEIGH_FLY_FULL_M+L+SLEIGH_FLY_RAMP_M))return x=>railHeight(path,x);
    const lift=x=>{const behind=Math.max(0,(front-x)*facing);let top=0;
      for(const [gap,w] of near){const t=Math.max(0,Math.min(1,1-(gap+behind-SLEIGH_FLY_FULL_M-L)/SLEIGH_FLY_RAMP_M));top=Math.max(top,w*t*t*(3-2*t));}
      return top&&top*(SLEIGH_FLY_LOW_M+(SLEIGH_FLY_M-SLEIGH_FLY_LOW_M)*openSky(path,x));};
    m.flyM=lift(front);
    return x=>{const h=railHeight(path,x);return h===null?null:h+lift(x);};
  }
  // 自己設計的車（rail-3d/own-map.js）：網格當場長，Q 版用短車身、其他照真實長度，所以兩種各存一份。
  let ownMap=null;const ownForms=new WeakMap();
  function ownModel(spec){if(!ownMap)return null;let pair=ownForms.get(spec);if(!pair)ownForms.set(spec,pair={});const q=qMode();
    if(!pair[q]){const base=assembleFormation(ownMap.dress(spec,catalog,!q),catalog);pair[q]=q?qFormation(base,catalog):base;}return pair[q];}
  function modelFor(spec){if(!spec)return null;if(spec.own)return ownModel(spec);if(!formations.has(spec))formations.set(spec,assembleFormation(spec,catalog));const base=formations.get(spec);if(!qMode()&&!base.sleigh)return base;if(!qModels.has(base))qModels.set(base,qFormation(base,catalog));return qModels.get(base);}
  // 跟車取景照這一幀放大後的尺寸；不是 Q 版就是原本的編組。
  function framingModel(v){const m=models.get(v.id);return m?.model?.q&&m.parts?{...m.model,parts:m.parts,displayWidthM:m.model.widthM*m.qS}:modelFor(formationFor(v,fMode()));}
  function scaledParts(m,S){if(m.qS!==S){m.qS=S;m.parts=qParts(m.model.parts,S);}return m.parts;}
  // poses 是這一幀才算的，直接改座標；車身、柔光、挖窗都讀 pose，自然一起靠邊。
  function placeInLane(m,v,poses,S,coord,now,h){
    const lane=m.lane||=createLane(),back=(v.formationFacing||1)<0?Math.PI:0,dt=(now-(m.laneAt??now))/1000;m.laneAt=now;
    stepLane(lane,{heading:poses[poses.length>>1].angle+back,side:laneSide(v.systemId),dt});
    const offset=laneOffsetM(lane,S,m.model.widthM);if(offset)for(const pose of poses)pose.coordinate=shiftCoordinate(pose.coordinate,pose.angle+back+Math.PI/2,offset);
    const above=h-(terrainHeights()?terrainAt(coord):0);m.baseLiftM=Number.isFinite(above)?depthLiftM(above,S):0;
  }
  async function ensureModel(v){const spec=formationFor(v,fMode());if(!spec)return;const key=spec.key+(qMode()?':q':''),old=models.get(v.id);if(old&&old.key!==key){if(old.group)scene.remove(old.group);models.delete(v.id);}if(models.has(v.id)||failed.has(v.id))return;
    const ticket={loading:true,key};models.set(v.id,ticket);try{if(spec.own)ownMap||=await import('../own-map.js');const model=modelFor(spec),geometries=await Promise.all(model.parts.map(p=>geometryOf(p.mesh,model))),legIds=sleighLegIds(model),legGeometries=await Promise.all(legIds.map(geometry));if(disposed||models.get(v.id)!==ticket)return;
      const group=new THREE.Group(),cars=model.parts.map((part,i)=>{const car=new THREE.Group(),mesh=new THREE.Mesh(geometries[i],material),meta=catalog.meshes[part.mesh],sx=part.bodyLengthM/(meta.max[0]-meta.min[0]),sy=model.widthM/(meta.max[1]-meta.min[1]);mesh.scale.set(sx,sy,sy);mesh.position.set(-(meta.min[0]+meta.max[0])/2*sx+part.bodyShiftM*(part.flip?-1:1),0,-part.groundAnchorZ*sy);mesh.renderOrder=3;car.add(mesh);group.add(car);return car;});const lightPoints=[];
      // 雪橇頭車的腳：跟身體同一個外框（build.mjs 補了錨點），縮放與位移照抄身體那個網格；每幀換 geometry，見 sleighLegs。
      let legs=null;if(legIds.length){const body=cars[0].children[0],mesh=new THREE.Mesh(legGeometries[0],material);mesh.scale.copy(body.scale);mesh.position.copy(body.position);mesh.renderOrder=3;cars[0].add(mesh);legs={mesh,ids:legIds,frames:legGeometries.slice(0,-1),stand:legGeometries.at(-1)};}
      // 雪橇沒有頭燈：領頭麋鹿前面一顆白點像鼻子在發光。尾燈留著。
      for(const [index,side] of model.sleigh?[[cars.length-1,-1]]:[[0,1],[cars.length-1,-1]]){const part=model.parts[index],localSide=side*(part.flip?-1:1);lightPoints.push({index,side,points:lamps.add(cars[index],part,model.widthM,localSide)});}
      group.visible=false;scene.add(group);models.set(v.id,{group,cars,model,lightPoints,key,legs});
    }catch(e){if(!disposed&&models.get(v.id)===ticket){models.delete(v.id);failed.add(v.id);report(e);}}
  }
  // 只從這班車自己的來源路線取車體切線；車輛錨點保持原站經緯度，無跨線吸附。
  function tangent(v){const coord=[v.longitude,v.latitude],shape=v.route?.coordinates;if(!shape||shape.length<2)return 0;let best=Infinity,angle=0;
    for(let i=1;i<shape.length;i++){const a=shape[i-1],b=shape[i],x=(a[0]-coord[0])*101000,y=(a[1]-coord[1])*111320,dx=(b[0]-a[0])*101000,dy=(b[1]-a[1])*111320,d=dx*dx+dy*dy;if(d===0)continue;
      const t=Math.max(0,Math.min(1,-(x*dx+y*dy)/d)),dist=(x+t*dx)**2+(y+t*dy)**2;if(dist<best){best=dist;angle=Math.atan2(dy,dx);}}
    return angle;
  }
  function routeProfile(v){const path=pathFor(v.route);if(!path)return null;const old=motion.get(v.id),hint=Number.isFinite(v.chainageM)?v.chainageM:old?.path===path?old.s:null;let nearest=path.locate([v.longitude,v.latitude],hint);if(!nearest||nearest.error>3)nearest=path.locate([v.longitude,v.latitude]);if(!nearest||nearest.error>3)return null;
    const knownDirection=Math.abs(v.railDirection)===1?v.railDirection:v.sourceKind==='timetable'&&v.systemId.endsWith('_sched')&&Math.abs(v.direction)===1?v.direction:null;
    const heading=knownDirection===null?getHeading?.(v):null,direction=knownDirection??(heading!=null?(Math.cos(heading-nearest.angle)>=0?1:-1):old?.direction||1);
    motion.set(v.id,{path,s:nearest.s,direction,level:old?.level});const h=railHeight(path,nearest.s);
    return {...nearest,path,direction,height:h,distance:nearest.error,z:h===null?null:world([v.longitude,v.latitude],h)[2]};
  }
  // 未綁上股道的示意列車:整列沿用錨點借到的高度,借不到就沿用上一幀的——不讓相鄰車廂各自吸到不同股道(車廂會一節一節折、在地面與地下之間跳)。
  function formationPath(v,profile){const path=profile.path;if(!path.level?.borrowed)return path;const state=motion.get(v.id),fresh=path.level(profile.s),level=fresh?.sourceWayId?fresh:state?.level||fresh;if(state)state.level=level;return Object.create(path,{level:{value:()=>level}});}
  // 新地景有自己的軌頂。明確在正層位、露天且軌頂不低於地表時，避免舊地形的負偏移讓車廂在橋前先變成地下，再切回地面。
  // 僅供車廂分層與明暗判斷。沒有新地景、缺少圖磚或開關未啟用時照舊。
  // 浮洲橋下僅接受實際股道上洞口外這幾段露天車廂。先用當節中心排除橋區外車輛。
  function fuzhouBox128(path,pose,v,part,facing){
    if(!v.route?.physical||pose.underground||pose.separateDepth126||v.xmasSleigh)return false;
    const [x,y]=pose.coordinate;
    if(!(Math.abs(x-121.45224)<.00068&&Math.abs(y-25.00382)<.00025))return false;
    // 前端、後端沿本車所屬路徑取樣，套用實際模型車身長與端部偏移量。翻轉網格不改車身所在的里程範圍。
    const center=pose.s+facing*part.bodyShiftM,half=part.bodyLengthM/2;
    function onTrack(s){
      if(!(s>=0&&s<=path.length))return false;
      const l=path.level(s),way=String(l?.wayId);
      // 洞口到平面段之間是一座短橋，也在同一座高架道路下：整節都在橋上的車廂要跟前後節一致。
      return l?.kind==='surface'&&(way==='966445957'||way==='712373728')||l?.kind==='bridge'&&(way==='194118027'||way==='712373730');
    }
    return onTrack(pose.s)||onTrack(center-half)||onTrack(center+half);
  }
  function vehiclePortalPath(path){
    if(globalThis.RAIL_ISLAND_PORTAL_128===false||!terrainHeights()||!path?.level)return path;
    const g=engineGround();if(!g?.railTop)return path;
    return {length:path.length,closed:path.closed,at:s=>path.at(s),level(s){
      const l=path.level(s);
      if(l?.kind!=='surface'||!(l.layer>0&&l.offsetM<-3))return l;
      // 只處理浮洲兩股道的露天段。其他正層位路段仍可能受到舊地形遮蔽。
      const way=String(l.wayId);
      if(way!=='966445957'&&way!=='712373728')return l;
      const q=path.at(s)?.coordinate;if(!q)return l;
      const top=g.railTop(l.wayId,q[0],q[1]),ground=terrainAt(q);
      return Number.isFinite(top)&&Number.isFinite(ground)&&top>=ground?{...l,offsetM:top-ground}:l;
    }};
  }
  function syncRoutes(next){const key=next.routes.map(r=>r.id+':'+(r.displayColor||r.color)).join('|');if(key===routeKey&&next.routes.every((r,i)=>routeRefs[i]===r.coordinates))return;
    routeKey=key;routeRefs=next.routes.map(r=>r.coordinates);dirty=true;
  }
  function update(next){if(!ready||disposed)return;frame=next;loadedCells.clear();
    {const g=engineGround(),rev=g?g.rev:-1;if(rev!==groundRev){const swapped=(groundRev<0)!==(rev<0);groundRev=rev;checkPierGround=true;if(swapped||demRebuildWanted())dirty=true;if(swapped){lastBuild=-Infinity;demRecovered();demWaitFrom=0;}}}
    demWatch();syncZoomAnchor();
    if(clearance.update([...(next.clearanceRoutes||next.routes),...next.vehicles.filter(v=>!v.route?.physical).map(v=>v.route).filter(Boolean)]))stationLayer?.refresh();
    trees?.refresh();
    syncRoutes(next);stats.vehicles=next.vehicles.length;stats.geometryVersion=next.geometryVersion;
    const now=performance.now(),center=map.getCenter(),near=map.getZoom()>=14;
    // 遠景的取樣步距跟縮放走，縮放、俯仰、轉動照原本的門檻重建；近景改看「畫面有沒有超出上次建置的範圍」（builtBox，見 lineBuild），轉動與縮放本身不重建。
    if(buildView&&!lastNear&&(Math.abs(map.getZoom()-buildView[0])>.4||Math.abs(map.getPitch()-buildView[1])>5||Math.abs(map.getBearing()-buildView[2])>15))dirty=true;
    // 單一到貨事件可能早於整片 DEM 到齊:建置當時的地面高程若已經不同,同樣要重建。
    if(terrainState.terrain&&buildCenter&&demRebuildWanted()){const e=terrainSample(buildCenter);if(Number.isFinite(e)&&Math.abs(e-buildElev)>.5)dirty=true;}
    const moveLimit=lastNear||!terrainState.terrain?.003:Math.max(.003,farSpan*.2); // 遠景的 3D 示意線建得比畫面大四分之一，鏡頭移過邊界兩成再重建
    let outside;if(lastNear&&builtBox){const v=map.getBounds();outside=v.getWest()-LINE_MARGIN<builtBox[0]||v.getSouth()-LINE_MARGIN<builtBox[1]||v.getEast()+LINE_MARGIN>builtBox[2]||v.getNorth()+LINE_MARGIN>builtBox[3];}
    else outside=!!buildCenter&&Math.hypot(center.lng-buildCenter[0],center.lat-buildCenter[1])>moveLimit;
    const layout=near!==lastNear||detailLevel()!==lastDetail||(stablePortalZoom&&showPortals(lastDetail)!==lastPortalDetail);
    if(layout||((dirty||!buildCenter||outside)&&now-lastBuild>250&&!lineJob))startLines(!haveLines||near!==lastNear);
    const all=next.display?.modelMode==='all'||!!next.display?.ambient,bounds=map.getBounds();
    // 候選不能只看車身中心點：拉近到一節車占滿畫面、鏡頭對準頭尾車廂時，141 m 六節車的中心早已出框。
    // 編組以車輛座標為中心、前後各半列長；地下或高架的車在畫面上還會沿視線偏移「高低差 × 視線斜率」，
    // 高低差最多算到地下透視的深度。
    const reachM=UNDERGROUND_FLOOR_M*viewSlope(),inReach=v=>{const m=(v.xmasSleigh?Q_REACH_M:qMode()?Q_REACH_M*qScale(map.getZoom()):formationFor(v,fMode()).lengths.reduce((a,b)=>a+b,0)/2)+reachM,dx=m/(111320*Math.cos(v.latitude*Math.PI/180)),dy=m/110574;
      return v.longitude>=bounds.getWest()-dx&&v.longitude<=bounds.getEast()+dx&&v.latitude>=bounds.getSouth()-dy&&v.latitude<=bounds.getNorth()+dy;};
    // 放空時的車只有兩種樣子：拉近到看得清車型才換成實車（跟亮帶淡完的那一級對齊），之前是車號牌加光點。
    realNear=next.display?.ambient&&!qMode()?map.getZoom()>=(realNear?16.5:16.7):near;
    // 同一縮放門檻及比例函式用於每一輛模型；一般模式只有選取車，全部模式涵蓋畫面內可用車型。
    const candidates=next.vehicles.map(v=>({v})).filter(({v})=>near&&((all||v.followed)&&realNear||v.xmasSleigh)&&next.display?.enabled!==false&&formationFor(v,fMode())&&(v.followed||inReach(v)));
    stats.modelMode=all?'all':'selected';stats.modelCandidates=candidates.length;
    const wanted=new Set(candidates.map(x=>x.v.id));for(const [id,m]of models)if(!wanted.has(id)){if(m.group)scene.remove(m.group);models.delete(id);}
    for(const {v}of candidates)void ensureModel(v);
    if(!pointGeometry.attributes.position||positions.length!==next.vehicles.length*3){positions=new Float32Array(next.vehicles.length*3);colors=new Float32Array(positions.length);pointGeometry.setAttribute('position',new THREE.BufferAttribute(positions,3));pointGeometry.setAttribute('color',new THREE.BufferAttribute(colors,3));}
    const ids=new Set(next.vehicles.map(v=>v.id));for(const id of motion.keys())if(!ids.has(id))motion.delete(id);
    // 畫面外的車在點雲裡會被 GPU 直接剔掉，高度是多少都看不到；但每一幀還是為它解析一張 DEM 圖磚。
    // 實測台北車站畫面每幀 398 次地表查詢裡有 235 次來自畫面外的車，占六成。邊界放寬四分之一，
    // 跟車的那一列一律照算，免得鏡頭跟著的車在邊緣掉高度；要畫車模的候選也照算，中心點出了這個框、車頭還在畫面裡。
    const vw=bounds.getWest(),ve=bounds.getEast(),vs=bounds.getSouth(),vn=bounds.getNorth(),
          padX=(ve-vw)*.25,padY=(vn-vs)*.25;
    const onScreen=(c,v)=>v.followed||(c[0]>=vw-padX&&c[0]<=ve+padX&&c[1]>=vs-padY&&c[1]<=vn+padY);
    hits=[];stats.models=0;stats.undergroundModels=0;stats.poseSamples=[];stats.modelFallbacks=[];const arrowP=[],arrowC=[],beams=[],beamLimit=viewW<768?8:24;let beamMs=0;
    next.vehicles.forEach((v,i)=>{const coord=[v.longitude,v.latitude],profile=near&&(onScreen(coord,v)||wanted.has(v.id))&&(terrainState.terrain||v.route?.level||wanted.has(v.id))&&Math.hypot(coord[0]-center.lng,coord[1]-center.lat)<.08?routeProfile(v):null,path=profile&&formationPath(v,profile),ratio=ml.MercatorCoordinate.fromLngLat(coord).meterInMercatorCoordinateUnits()/unit,
      h=(profile?path===profile.path?profile.height:railHeight(path,profile.s):undefined)??(onScreen(coord,v)?height(coord):null),p=world(coord,h??.65),m=models.get(v.id),opacity=trainDisplayOpacity(v.displayOpacity),color=new THREE.Color(v.followed?'#d65130':v.color||'#287766');
      positions.set(p,i*3);colors.set([color.r,color.g,color.b],i*3);const hit={v,p,modelled:false};hits.push(hit);
      if(m?.group){const q=m.model.q,S=q?(m.model.sleigh?1:qScale(map.getZoom())):1,parts=q?scaledParts(m,S):m.model.parts,facing=profile?profile.direction*(v.formationFacing||1):1,rail=m.model.sleigh&&profile&&path?sleighRail(v,m,path,profile.s,facing,parts,next.vehicles):s=>railHeight(path,s),ready=opacity>0&&profile&&h!==null&&(!terrainHeights()||path.elevation||path.level),
          poseRail=ready&&globalThis.RAIL_ISLAND_PORTAL_128!==false&&terrainHeights()&&Number.isFinite(h)?provisionalRail(profile.s,rail,h):rail,
          poses=ready?formationPoses(path,profile.s,facing,parts,poseRail)||(q?formationPoses(path,clampAnchor(profile.s,m.model.lengthM*S/2,path.length),facing,parts,poseRail):null):null;m.group.visible=!!poses;
        if(poses){const displayScale=m.displayScale??1,portalPath=vehiclePortalPath(path),visiblePath=daliaoPath126(path,v,q,portalPath);if(q)placeInLane(m,v,poses,S,coord,now,h);
          // 「透視顯示」切到實體時,地下列車改用實色車體:仍留在地下圖層,與地面列車的前後關係不變,只是不再半透明。
          // 地下軌道線照舊半透明(profile-lines 的 .32),所以還看得出這一段在地下——只有列車改成實色。
          m.cars.forEach((car,k)=>{const part=parts[k],pose=poses[k],r=ml.MercatorCoordinate.fromLngLat(pose.coordinate).meterInMercatorCoordinateUnits()/unit;pose.underground=isUnderground(portalPath,pose.s);
            const inCut=visiblePath!==portalPath&&visiblePath.level(pose.s)?.daliaoOpen126;
            // 露天引道同樣可能低於舊地形：那幾節留在獨立深度那一層，不被舊地形截掉。
            if((inCut||onRamp(portalPath.level?.(pose.s)))&&!pose.underground){
              const old=map.queryTerrainElevation?.(pose.coordinate);
              if(Number.isFinite(old)&&old>pose.height)pose.separateDepth126=true;
            }
            const direction=profile.direction*(v.formationFacing||1)*(part.flip?-1:1),half=part.bodyLengthM/2;
            pose.light={night:nightAmount(globalThis.railIslandSunlight?.current),tunnel:[-half,0,half].map(d=>tunnelAmount(visiblePath,pose.s+d*direction))};const mesh=car.children[0];mesh.userData.trainLight=pose.light;
            mesh.userData.fuzhou128=portalPath!==path&&fuzhouBox128(path,pose,v,part,facing);
            mesh.userData.displayOpacity=opacity;mesh.userData.trainTranslucent=pose.translucent=pose.underground&&inspection&&!inCut;mesh.material=opacity<1?fadingMaterial:pose.translucent?undergroundMaterial:material;mesh.layers.set((pose.underground||pose.separateDepth126)?1:0);if(opacity===1)mesh.layers.enable(2);car.position.set(...world(pose.coordinate,pose.height));car.scale.set(r*S,r*S*displayScale,r*S);if(q){(car.userData.qBase||=new THREE.Vector3()).copy(car.position);car.userData.qRatio=r;car.userData.qUnder=pose.underground;}car.rotation.set(0,part.flip?pose.pitch:-pose.pitch,pose.angle+(part.flip?Math.PI:0),'ZYX');});
          if(m.legs)sleighLegs(m.legs,m.cars[0].children[0],v.sleighMoving||(m.flyM>.5&&!!next.clock?.playing),now); // 飛起來讓車時腳也在跑（停站浮著時也是）
          for(const lamp of m.lightPoints){const pose=poses[lamp.index],tail=lamp.side*(v.formationFacing||1)<0;lamp.points.userData.tail=tail;lamp.points.userData.lightStrength=Math.max(pose.light.night,...pose.light.tunnel)*(tail?.7:1)*opacity;lamp.points.visible=lamp.points.userData.lightStrength>.01;lamp.points.layers.set((pose.underground||pose.separateDepth126)?1:0);}
          // 換裝：只畫朝前那一端；在地下、淡入淡出中、縮放 16 以下（車寬不到 3 px）不畫。
          const dress=!m.model.sleigh&&!!wornNow()?.train.has(vehicleOutfitSystem(v));if(dress&&!m.outfit)m.outfit=dressModel(m);else if(!dress&&m.outfit){for(const o of m.outfit)o.mesh.removeFromParent();m.outfit=null;}
          if(m.outfit)for(const o of m.outfit)o.mesh.visible=opacity===1&&o.side*(v.formationFacing||1)>0&&!poses[o.index].underground&&map.getZoom()>=16;
          // 洞外、近景才畫地面柔光。沿真正股道取樣，高架只照亮橋面寬度，平面段延伸到兩旁。
          if(map.getZoom()>=16&&S<1.5&&!m.model.sleigh&&(beams.length<beamLimit||v.followed)){
            const beamStart=performance.now(),forward=(v.formationFacing||1)>0,index=forward?0:poses.length-1,pose=poses[index],direction=profile.direction;
            if(!pose.underground&&pose.light.night>.05){const leadS=pose.s+direction*parts[index].bodyLengthM/2,rows=[];
              for(let i=0;i<=6;i++){const d=3+i*5,s=leadS+direction*d;if(s<0||s>path.length||isUnderground(portalPath,s))break;
                const q=path.at(s),h=railHeight(path,s);if(!q||!Number.isFinite(h))break;
                const ground=terrainState.terrain?terrainAt(q.coordinate):0;if(!Number.isFinite(ground))break;
                const elevated=h-ground>2,half=elevated?2.15:1.1+d*.13,
                  a=path.coordinates[q.index],b=path.coordinates[q.index+1]||a,dx=(b[0]-a[0])*Math.cos(q.coordinate[1]*Math.PI/180),dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,ux=-dy/len,uy=dx/len;
                rows.push([-1,-.5,0,.5,1].map(f=>{const coord=[q.coordinate[0]+ux*f*half/(111320*Math.cos(q.coordinate[1]*Math.PI/180)),q.coordinate[1]+uy*f*half/110574];
                  const z=elevated?h-.1:Math.max(ground+.12,h-.1-Math.max(0,Math.abs(f)*half-1.5)*.45);return world(coord,z);}));
              }
              if(rows.length>1){if(beams.length>=beamLimit)beams.pop();beams.push({rows,strength:pose.light.night*opacity});}
            }
            beamMs+=performance.now()-beamStart;
          }
          stats.undergroundModels+=poses.some(p=>p.underground||p.separateDepth126)?1:0;hit.modelled=true;positions[i*3+2]=-1e7;stats.models++;stats.poseSamples.push({id:v.id,legFrame:m.legs?m.legs.frame:undefined,flyM:m.model.sleigh?m.flyM:undefined,coordinate:coord,displayHeightM:h,railElevationM:null,level:profile.path.level?.(profile.s)||null,underground:poses.some(p=>p.underground),angle:poses[0].angle,displayScale,lengthScale:1,lengthM:m.model.lengthM,widthM:m.model.widthM,carCount:m.cars.length,formationQuality:m.model.quality,formationMode,modelId:m.model.id,actualCarCount:m.model.actualCarCount,countBasis:m.model.countBasis,lengthKnown:m.model.lengthKnown,caption:m.model.caption,label:v.publicLabel,cars:poses});
          m.screenPose={p,followed:!!v.followed,color:v.color,displayOpacity:opacity,angle:poses[0].angle,ratio,sample:stats.poseSamples.at(-1),physical:!!v.route?.physical,ownTrain:!!v.ownTrain,haloOn:v.haloOn,haloSizeMul:v.haloSizeMul,plate:v.plate,systemId:v.systemId,back:(v.formationFacing||1)<0};
        }else stats.modelFallbacks.push({id:v.id,reason:!profile?'來源位置不在線形上':terrainState.terrain&&!profile.path.elevation?'缺少固定顯示高程':'編組超出已知線形端點'});
      }else if(v.followed&&!formationFor(v,fMode()))stats.modelFallbacks.push({id:v.id,reason:'車型或編組長度尚未確認'});
      const screen=!markers&&next.display?.dirArrow?project(p):null;
      const heading=screen&&screen.z>=-1&&screen.z<=1&&screen.x>=0&&screen.y>=0&&screen.x<=viewW&&screen.y<=viewH&&!m?.group?.visible&&h!==null?getHeading?.(v):null;
      if(heading!==null&&heading!==undefined){const angle=heading,dx=Math.cos(angle),dy=Math.sin(angle),a=screen,b=project([p[0]+dx*ratio,p[1]+dy*ratio,p[2]]),s=ratio/Math.max(.015,Math.hypot(b.x-a.x,b.y-a.y));
        for(const [x,y]of [[12,0],[5,3],[5,-3]]){arrowP.push(p[0]+(dx*x-dy*y)*s,p[1]+(dy*x+dx*y)*s,p[2]+.1);arrowC.push(color.r,color.g,color.b);}}
    });
    map.railIslandTrainPoses=stats.poseSamples; // 新地景的近景在車底畫影子（landscape-web/near.mjs）
    headlightSpill.update(beams);stats.headlightSpill.totalMs=beamMs+stats.headlightSpill.buildMs;
    // 每節車廂的位置直接取自指派股道的里程；過岔道時自然逐節轉向。
    // 近距離或地表投影交疊不等於共用股道，不能再整列橫移來掩蓋派軌衝突。
    if(!arrowGeometry.attributes.position||arrowPositions.length!==arrowP.length){arrowPositions=new Float32Array(arrowP.length);arrowColors=new Float32Array(arrowP.length);arrowGeometry.setAttribute('position',new THREE.BufferAttribute(arrowPositions,3));arrowGeometry.setAttribute('color',new THREE.BufferAttribute(arrowColors,3));}
    arrowPositions.set(arrowP);arrowColors.set(arrowC);arrowGeometry.attributes.position.needsUpdate=true;arrowGeometry.attributes.color.needsUpdate=true;arrowGeometry.setDrawRange(0,arrowP.length/3);stats.directionArrows=arrowP.length/9;
    pointGeometry.attributes.position.needsUpdate=true;pointGeometry.attributes.color.needsUpdate=true;pointGeometry.computeBoundingSphere();
    // 換車後釋放用不到的精修網格；保留小型快取，避免走遍全台後把整座車庫常駐 GPU。
    if(cache.size>18&&![...models.values()].some(m=>m.loading)){const used=new Set([...models.values()].flatMap(m=>[...(m.model?.parts.map(p=>p.mesh)||[]),...(m.legs?.ids||[])]));for(const [id,g]of cache){if(cache.size<=18)break;if(!used.has(id)){g.dispose();cache.delete(id);}}}
    stats.appearance='blender-map-lod';stats.cachedMeshes=cache.size;
    syncAmbient(!!next.display?.ambient && next.display?.ambientStyle==='follow');map.triggerRepaint();
  }
  function syncZoomAnchor(){
    const follows=!!frame?.followLock&&!!frame?.selectedVehicleId;
    if(!follows){followReturn=null;stats.followReturning=false;}
    if(gesture||ambientWas||zoomFollows===follows)return;
    // enable 本身不會更新已啟用的滾輪選項；僅在跟車鎖改變、沒有手勢時重設。
    // 只換選項、不換開關：ambientWas 是在同一次 render 的最後才更新，放空跟車第一次咬到車的那一幀
    // 這裡的 ambientWas 還是 false ⇒ 無條件 enable 會把主站放空鎖起來的滾輪／捏合偷偷解鎖
    //（放空的相機主權見 index.html setMapGestures；只有這兩顆會被解鎖，dragPan 仍鎖著 ⇒ 安全網看不見）。
    const options=follows?{around:'center'}:undefined;
    for(const handler of [map.scrollZoom,map.touchZoomRotate]){const was=handler.isEnabled();handler.disable();if(was)handler.enable(options);}
    zoomFollows=follows;
  }
  // 世界轉裁切矩陣把鏡頭中心送到 w＝0，所以 (0,0,1,0) 的反推就是鏡頭位置。
  function cameraCenter(){eyeM.copy(camera.projectionMatrix).invert();eyeV.set(0,0,1,0).applyMatrix4(eyeM);return Math.abs(eyeV.w)>1e-12?eyeC.set(eyeV.x/eyeV.w,eyeV.y/eyeV.w,eyeV.z/eyeV.w):null;}
  // 這一幀畫得出來的 Q 版車，換成 depthLifts 要的盒子；彎道上車身比頭尾連線外凸，半寬要加上去。r 全部共用，不然遠離原點的座標會差幾公尺。
  function layerBox(id,m,r){const first=m.cars[0].userData.qBase,last=m.cars.at(-1).userData.qBase,mid=m.cars[m.cars.length>>1],c=mid.userData.qBase;
    const dx=first.x-last.x,dy=first.y-last.y,len=Math.hypot(dx,dy)||1,tx=dx/len,ty=dy/len,bow=Math.abs((c.x-(first.x+last.x)/2)*-ty+(c.y-(first.y+last.y)/2)*tx)/r,halfH=Q_BASE_HEIGHT_M*m.qS/2,under=m.cars.every(car=>car.userData.qUnder);
    return {id,x:c.x/r,y:c.y/r,z:c.z/r+halfH,tx,ty,halfL:m.model.lengthM*m.qS/2,halfW:m.model.widthM*m.qS/2+bow,halfH,under,lift:under?m.baseLiftM:Math.max(0,m.baseLiftM)};}
  function updateDepthLayers(eye){
    const drawn=[...models].filter(([,m])=>m.group?.visible&&m.model?.q&&m.screenPose);if(!drawn.length)return;
    const r=drawn[0][1].cars[0].userData.qRatio,boxes=drawn.map(([id,m])=>layerBox(id,m,r)),lifts=depthLifts(boxes,{x:eye.x/r,y:eye.y/r,z:eye.z/r},qMaxPushM(qScale(map.getZoom())));
    drawn.forEach(([id,m],i)=>{const lift=lifts.get(id);m.depthLiftM=lift===boxes[i].lift?m.baseLiftM:lift;});
  }
  function liftCars(m,eye){m.screenPose.sample.displayScale=m.qS;
    // 地表那一趟的遠裁切面只比地面深約 1%，只有畫在地下那一趟的車才能往遠處推。
    for(const car of m.cars){const base=car.userData.qBase,r=car.userData.qRatio,lift=car.userData.qUnder?m.depthLiftM:Math.max(0,m.depthLiftM),f=eye&&lift?depthScale(lift,base.distanceTo(eye)/r):1;
      if(eye)car.position.copy(base).sub(eye).multiplyScalar(f).add(eye);else car.position.copy(base);car.scale.setScalar(r*m.qS*f);}
  }
  function updateModelScales(){
    const q=qMode(),light=engineGround()?.sun,eye=q||light?cameraCenter():null;
    setTrainSun(vehicleMaterials,light,eye);
    if(q&&eye)updateDepthLayers(eye);
    // MapLibre 已給出本幀縮放／旋轉矩陣後才求螢幕寬度；所有車輛共用這個時點。
    for(const m of models.values())if(m.group?.visible&&m.screenPose){if(m.model.q){liftCars(m,eye);continue;}const {p,angle,ratio,sample}=m.screenPose;
      const scale=readableScale(m.model,p,angle,ratio,map.getZoom(),project,trainSizeMode,m.screenPose.systemId);
      for(const car of m.cars)car.scale.y=car.scale.x*scale;
      m.displayScale=sample.displayScale=scale;
    }
  }
  // 被新地景大樓擋住的地下列車與地下軌道線（live-underground-3d 用）：site.js 的 'depth' 那一遍已在模板把大樓蓋到的像素記成 1，
  // 這裡深度清掉、只寫車體深度（地面列車擋在大樓前面的地方照舊不透過去、同一列只留最前面那一面），再用模板＝1 畫，只會落在大樓擋住的地方。
  // 不透明度：被大樓擋住＝乘 UNDERGROUND_BEHIND（map.railIslandUndergroundBehind 可改，閘門與前後對照用；0＝整段藏起來）。
  // 車窗燈點、地下光暈這一遍不畫（被大樓擋住就不透光）。
  // 這一遍只有開頭的車體深度寫深度（behindMaterial、地下軌道線都 depthWrite false），畫完深度＝「清掉＋車體」，回 true 時呼叫端不必再還原。
  const UNDERGROUND_BEHIND=.25,deepMain=new THREE.Matrix4();
  // stencilWrite 在 three 是「開模板測試」；寫入遮罩 0＝只測不改
  const behindStencil=(m,on)=>{m.stencilWrite=on;m.stencilWriteMask=0;m.stencilFunc=THREE.EqualStencilFunc;m.stencilRef=1;};
  function undergroundBehind(){
    const k=map.railIslandUndergroundBehind??UNDERGROUND_BEHIND;if(!(k>0))return false;
    webgl.resetState();webgl.clearDepth();
    camera.layers.set(2);scene.overrideMaterial=vehicleDepthMaterial;webgl.render(scene,camera);scene.overrideMaterial=null;camera.layers.set(1);
    const swapped=[],hidden=[],lines=undergroundRails.meshes,stencilled=[behindMaterial,...lines.map(l=>l.material)];
    scene.traverseVisible(o=>{if(o===scene||!o.layers.isEnabled(1))return;
      if(o.isMesh&&(o.material===material||o.material===undergroundMaterial||o.material===fadingMaterial)){swapped.push(o,o.material);o.material=behindMaterial;}
      else if((o.isMesh||o.isPoints)&&!lines.includes(o)){hidden.push(o);o.visible=false;}});
    behindK=k;undergroundRails.setBehind(k);for(const m of stencilled)behindStencil(m,true);
    try{webgl.render(scene,camera);}finally{for(const m of stencilled)behindStencil(m,false);undergroundRails.setBehind(1);behindK=1;for(let i=0;i<swapped.length;i+=2)swapped[i].material=swapped[i+1];for(const o of hidden)o.visible=true;}
    return true;
  }
  // MapLibre 的遠裁切面只算到地表以下約 1%：俯角 0、拉近到 z16 以上，地下十幾公尺的板南線整列被裁掉。
  // 地下那一趟會清掉深度自己重畫，遠裁切面可以單獨往下延伸：同一條視線上距離與高低差成正比，
  // 把「鏡頭到地表」按比例拉長到地下 UNDERGROUND_FLOOR_M。只改深度那一列，畫面上的 x、y 不變；
  // 近裁切面不動，深度精度不受影響。主畫面那一趟要跟 MapLibre 的建物比深度，維持原樣。
  function deepenFar(m){const t=map.transform,n=t.nearZ,floor=qMode()?qUndergroundFloorM(qScale(map.getZoom())):UNDERGROUND_FLOOR_M,far=t.farZ*(1+floor/Math.max(1,t.getCameraAltitude())),a=(far+n)/(n-far),b=2*far*n/(n-far),e=m.elements;
    e[2]=-a*e[3];e[6]=-a*e[7];e[10]=-a*e[11];e[14]=-a*e[15]+b;return m;}
  // 畫面四角視線與鉛直夾角的正切（最斜的那條），封頂在 2（約俯角 45 的畫面上緣）：再斜的視線落在畫面遠端，
  // 透視壓得很扁，多放寬的距離在畫面上只差幾個像素，卻會把一大片畫面外的車變成候選
  // （台北車站俯角 60、z16 實測：封頂 6 時候選 34 列、封頂 2 時 22 列，畫面上看得到的都是 16 列）。
  function viewSlope(){const p=map.getPitch()*Math.PI/180,ty=Math.tan(map.getVerticalFieldOfView()*Math.PI/360),tx=ty*viewW/Math.max(1,viewH);
    return Math.min(2,Math.hypot(tx,Math.sin(p)+ty*Math.cos(p))/Math.max(1e-6,Math.cos(p)-ty*Math.sin(p)));}
  function project(p,deep){const a=new THREE.Vector3(...p).applyMatrix4(deep?deepProjection:camera.projectionMatrix);return {x:(a.x+1)*viewW/2,y:(1-a.y)*viewH/2,z:a.z};}
  // 建物挖窗（vendor/maplibre-gl.js 建物著色器補丁讀 map.railIslandBuildingShade）：每節地面車廂一條沿車身的膠囊，
  // 傳繪圖緩衝區像素（左下原點）的兩端點、半徑與車最近的深度，只挖比車近的建物片段；車廂外框以內全挖，再往外一圈點狀漸層。
  // 在本幀畫建物之前（prerender）用本幀矩陣算，拖曳時窗不會落後一幀。跟著的那列優先，其餘依離畫面中心排，最多 HOLE_MAX 節。
  const HOLE_MAX=16,holes={seg:{data:new Float32Array(HOLE_MAX*4),version:0},par:{data:new Float32Array(HOLE_MAX*4),version:0}},holeV=new THREE.Vector4(),holeBox=[];
  function clipToScreen(v,m,W,H,range){holeV.set(v[0],v[1],v[2],1).applyMatrix4(m);if(holeV.w<=1e-6)return null;const w=holeV.w;return [(holeV.x/w+1)*W/2,(holeV.y/w+1)*H/2,range[0]+(range[1]-range[0])*(holeV.z/w*.5+.5)];}
  function updateBuildingHoles(gl){
    const shade=map.railIslandBuildingShade;if(!shade)return;
    const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,range=map.painter?.depthRangeFor3D||[0,1],k=W/Math.max(1,viewW),list=[];
    if(terrainState.buildings&&map.getZoom()>=14)for(const [id,m]of models){if(!m.group?.visible)continue;m.group.updateMatrixWorld();
      for(const car of m.cars){const mesh=car.children[0];if(!mesh.layers.isEnabled(0)||!(mesh.userData.displayOpacity>0))continue;
        const b=mesh.geometry.boundingBox,mw=mesh.matrixWorld,cy=(b.min.y+b.max.y)/2,cz=(b.min.z+b.max.z)/2,m4=holeBox;m4.length=0;let ok=true,zmin=Infinity;
        for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){const q=clipToScreen(new THREE.Vector3(x,y,z).applyMatrix4(mw).toArray(),camera.projectionMatrix,W,H,range);if(!q){ok=false;break;}m4.push(q);zmin=Math.min(zmin,q[2]);}
        const a=ok&&clipToScreen(new THREE.Vector3(b.min.x,cy,cz).applyMatrix4(mw).toArray(),camera.projectionMatrix,W,H,range),e=ok&&clipToScreen(new THREE.Vector3(b.max.x,cy,cz).applyMatrix4(mw).toArray(),camera.projectionMatrix,W,H,range);
        if(!a||!e)continue;
        const dx=e[0]-a[0],dy=e[1]-a[1],dd=Math.max(1,dx*dx+dy*dy);let r=0;for(const q of m4){const t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/dd));r=Math.max(r,Math.hypot(q[0]-a[0]-dx*t,q[1]-a[1]-dy*t));}
        const pad=6*k+r*.35,out=r+pad;
        if(Math.max(a[0],e[0])+out<0||Math.min(a[0],e[0])-out>W||Math.max(a[1],e[1])+out<0||Math.min(a[1],e[1])-out>H)continue;
        list.push({a,e,out,inner:r/out,z:zmin,rank:(id===frame?.selectedVehicleId?0:1e9)+Math.hypot((a[0]+e[0])/2-W/2,(a[1]+e[1])/2-H/2)});}}
    list.sort((p,q)=>p.rank-q.rank);const n=Math.min(HOLE_MAX,list.length),S=holes.seg.data,P=holes.par.data;
    for(let i=0;i<n;i++){const h=list[i];S.set([h.a[0],h.a[1],h.e[0],h.e[1]],i*4);P.set([h.out,h.z,h.inner,0],i*4);}
    holes.seg.version++;holes.par.version++;shade.seg=holes.seg;shade.par=holes.par;shade.n=n;stats.buildingHoles=n;
  }
  function syncAmbient(on){if(on===ambientWas)return;ambientWas=on;cameraAt=performance.now();
    if(on){ambientView={pitch:map.getPitch(),bearing:map.getBearing(),zoom:map.getZoom()};orbitBearing=map.getBearing();}
    if(!on&&ambientView){ambientView=null;zoomFollows=null;syncZoomAnchor();}
  }
  function cinematicPose(v){if(!ambientWas||!v)return null;const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-cameraAt)/1000));cameraAt=now;
    const mode=frame.display.ambientCamera||'side',heading=90-(getHeading?.(v)??tangent(v))*180/Math.PI,target=heading+65;
    if(mode==='orbit')orbitBearing+=dt*4;
    else{const delta=((target-orbitBearing)%360+540)%360-180;orbitBearing+=delta*(1-Math.exp(-dt*1.4));}
    stats.ambientCamera=mode;return {bearing:orbitBearing,pitch:mode==='orbit'?52:62,zoom:Math.max(16.8,map.getZoom())};
  }
  function destroy(){if(disposed)return;disposed=true;lineJob=null;lineChannel.port1.close();if(map.railIslandBuildingShade)map.railIslandBuildingShade.n=0;motionCamera.cancel();trees?.destroy();clearTimeout(gestureTimer);for(const [target,type,handler]of inputListeners)target.removeEventListener(type,handler,true);
    for(const [type,handler]of mapListeners)map.off(type,handler);if(stationLayer){if(map.getLayer(stationLayer.id)?.implementation===stationLayer)map.removeLayer(stationLayer.id);else stationLayer.onRemove();}
    if(map.getLayer('live-tunnel-apertures'))map.removeLayer('live-tunnel-apertures');
    if(vehicleLayer&&map.getLayer('live-vehicles-3d')===vehicleLayer)map.removeLayer('live-vehicles-3d');if(underlayLayer&&map.getLayer('live-vehicles-underlay')===underlayLayer)map.removeLayer('live-vehicles-underlay');
    if(undergroundLayer&&map.getLayer('live-underground-3d')===undergroundLayer)map.removeLayer('live-underground-3d');
    clearLines();for(const m of models.values())if(m.group)scene.remove(m.group);models.clear();rails.destroy();undergroundRails.destroy();structures.destroy();apertures.destroy();headlightSpill.destroy();trainHalo.destroy();lamps.destroy();undergroundMaterial.dispose();behindMaterial.dispose();fadingMaterial.dispose();vehicleDepthMaterial.dispose();for(const g of [...cache.values(),...coated.values()])g.dispose();material.dispose();outfit.dispose();pointGeometry.dispose();pointMaterial.dispose();pointTexture.dispose();arrowGeometry.dispose();arrowMaterial.dispose();webgl?.dispose();}
  const mapListeners=[];const listenMap=(type,handler)=>{map.on(type,handler);mapListeners.push([type,handler]);};
  try{
    if(!map.getSource('terrain'))map.addSource('terrain',{type:'raster-dem',tiles:['island-dem://{z}/{x}/{y}'],minzoom:0,maxzoom:12,tileSize:512,encoding:'terrarium',attribution:'<a href="https://mapterhorn.com/attribution/" target="_blank" rel="noopener">© Mapterhorn · 內政部 20m DTM</a>'});
    if(terrainState.terrain)map.setTerrain({source:'terrain',exaggeration:1});
    if(landscape){
      map.addLayer({id:'landscape-hillshade',type:'hillshade',source:'terrain',paint:{'hillshade-exaggeration':.42,'hillshade-shadow-color':'#5c785f','hillshade-highlight-color':'#fff4d6','hillshade-accent-color':'#90a580','hillshade-illumination-direction':315}},'building');
      trees=createLandscapeTrees({map,THREE,scene,world,clearance,getTerrain:()=>terrainState.terrain});
      stats.landscape=trees.stats;
    }
    points.visible=arrows.visible=false;
    map.addLayer({id:'live-vehicles-3d',type:'custom',renderingMode:'3d',onAdd(_,gl){webgl=new THREE.WebGLRenderer({canvas:map.getCanvas(),context:gl});webgl.autoClear=false;},
      prerender(gl,args){camera.projectionMatrix.copy(projection.fromArray(args.defaultProjectionData.mainMatrix).multiply(transform));updateModelScales();updateBuildingHoles(gl);},
      render(gl,args){
        // DEM 在 MapLibre 本幀準備完成後才同步橋墩與車體，避免沿用前一幀地表。
        if(terrainRefreshPending&&terrainState.terrain&&frame&&!engineGround()&&Number.isFinite(terrainSample(map.getCenter().toArray()))){if(demRebuildWanted()){dirty=true;lastBuild=-Infinity;update(frame);}if(map.isSourceLoaded('terrain'))terrainRefreshPending=false;}
        alignPierGround();
        const night=nightAmount(globalThis.railIslandSunlight?.current);outfit.update(night);ambientLight.intensity=1.9*(1-night*.7);sun.intensity=2*(1-night*.94);camera.projectionMatrix.copy(projection.fromArray(args.defaultProjectionData.mainMatrix).multiply(transform));deepenFar(deepProjection.copy(camera.projectionMatrix));updateModelScales();trainHalo.update(models,(c,h,deep)=>project(world(c,h),deep),viewW,viewH,frame?.display);structures.setVisible(map.getZoom()>=14&&!engineGround());rails.setFade(map.railIslandDistanceFade);undergroundRails.setFade(map.railIslandDistanceFade);rails.setLift(midLift(map.getZoom()));rails.render(viewW,viewH,routeWidth(map.getZoom()),!engineGround()&&(terrainState.terrain||(map.getZoom()>=14&&frame?.routes.some(r=>r.physical||r.drawingRanges))),frame?.display?.dark,camera.projectionMatrix);webgl.resetState();camera.layers.enable(3);webgl.render(scene,camera);camera.layers.disable(3);stats.frames++;
        const lead=models.get(frame?.selectedVehicleId)?.cars?.[0],pad=map.getPadding();
        stats.headLockErrorPx=frame?.headLocked&&lead?Math.hypot(project(lead.position.toArray()).x-(viewW+pad.left-pad.right)/2,project(lead.position.toArray()).y-(viewH+pad.top-pad.bottom)/2):null;
      }});vehicleLayer=map.getLayer('live-vehicles-3d');
    map.addLayer({id:'live-tunnel-apertures',type:'custom',renderingMode:'3d',render(gl,args){
      if(!terrainState.terrain||!stats.structures.portals)return;
      camera.projectionMatrix.copy(projection.fromArray(args.defaultProjectionData.mainMatrix).multiply(transform));
      webgl.resetState();apertures.render(webgl,camera,nightAmount(globalThis.railIslandSunlight?.current));
    }},map.getLayer('building-3d')?'building-3d':'live-vehicles-3d');
    // 透明 extrusion 仍寫深度；先在牆面下畫一次車體，才有真實車色可供玻璃混合。
    // 最後的正常深度 pass 再恢復位於建築前方的車體，路線不會蓋住車身。
    if(map.getLayer('building-3d'))map.addLayer({id:'live-vehicles-underlay',type:'custom',renderingMode:'3d',render(gl,args){
      if(!terrainState.stationInspection)return;camera.projectionMatrix.copy(projection.fromArray(args.defaultProjectionData.mainMatrix).multiply(transform));updateModelScales();
      rails.render(viewW,viewH,0,false);webgl.resetState();webgl.render(scene,camera);
    }},'building-3d');underlayLayer=map.getLayer('live-vehicles-underlay');
    // 衛星底圖沒有 openmaptiles / building-3d，獨立 Blender 模型仍需建立。
    {stationLayer=await createStationLayer(map,()=>terrainState,()=>{}, {maplibre:ml,clearance,stationOutfits:()=>wornNow()?.station||null});assertCurrent();map.addLayer(stationLayer);for(const e of stationLayer.failures)report(e.message);}
    map.addLayer({id:'live-underground-3d',type:'custom',renderingMode:'3d',render(gl,args){
      // 地上攝影機只看得到洞外的車廂，避免車頭與車燈在隧道上方穿山而過。
      if(map.railIslandPhotoWatching)return;
      if(!stats.undergroundModels&&!stats.undergroundRailSegments)return;
      // 地下這一趟用往下延伸的遠裁切面（見 deepenFar），畫完還原成主畫面的投影。遠處淡出跟地面上的路線同一組（新地景才有，見 landscape-web/site.js）。
      undergroundRails.setFade(map.railIslandDistanceFade);
      deepenFar(camera.projectionMatrix.copy(projection.fromArray(args.defaultProjectionData.mainMatrix).multiply(transform)));
      // 只對地下模型建立自己的深度，再半透明混合；不讓背面及內部三角形累積成黑色雜點。
      undergroundRails.render(viewW,viewH,0,false);
      webgl.resetState();webgl.clearDepth();
      // 先保留所有車體的前後關係，僅略過地表與建物；地下透視不能蓋過上層列車。
      camera.layers.set(2);scene.overrideMaterial=vehicleDepthMaterial;webgl.render(scene,camera);scene.overrideMaterial=null;camera.layers.set(1);
      // 新地景的大樓畫在另一張畫布，這一趟原本看不到它們：地下列車整列蓋在大樓的牆與屋頂上，像浮在半空穿過大樓。
      // 有新地景時（landscape-web/site.js 掛 map.railIslandUndergroundMask）把地景大樓也畫進這一趟的深度：路面、空地上方照舊透出來，
      // 被大樓擋住的部分另畫一遍淡的（undergroundBehind），看得出車在大樓底下、也還找得到車。投影是同一個往下延伸的（deepenFar），深度可以直接比。
      const mask=map.railIslandUndergroundMask,masked=!!mask&&(webgl.resetState(),mask(gl,deepenFar(deepMain.fromArray(args.defaultProjectionData.mainMatrix)).elements,'depth'));
      if(masked)webgl.resetState();
      undergroundRails.setLift(midLift(map.getZoom()));undergroundRails.render(viewW,viewH,routeWidth(map.getZoom()),map.getZoom()>=14||terrainState.terrain,frame?.display?.dark);webgl.render(scene,camera);
      if(masked){
        // 深度還原成原本這一趟畫完的樣子（清掉＋車體），後面的圖層看到的跟沒有新地景時一樣；淡影那一遍畫了就已經是這樣
        if(!undergroundBehind()){webgl.resetState();webgl.clearDepth();camera.layers.set(2);scene.overrideMaterial=vehicleDepthMaterial;webgl.render(scene,camera);scene.overrideMaterial=null;}
        // 模板是 'depth' 那一遍寫的，清掉交還 MapLibre
        webgl.resetState();mask(gl,null,'release');webgl.resetState();}
      camera.layers.set(0);camera.projectionMatrix.copy(projection);
    }});undergroundLayer=map.getLayer('live-underground-3d');
    orderBuildingPasses(map);
    // 跟車、導覽會關掉「中心貼地」並指定中心高程；離開那個情境後（或高程當初取自還沒載好的地形）旋轉與傾斜會繞著地底或半空中的點轉、鏡頭鑽進山裡。
    // 使用者一動手，只要不是在跟車、而且中心高程不在畫面中心地面的 [-1, +600] 公尺內（導覽高樓會繞半腰轉），就交回 MapLibre 逐幀貼地形。
    // 按下那一刻（手勢還沒開始）先同步把高程設到地面；手勢進行中不能 jumpTo（會中止手勢），只開貼地。
    const cameraFollows=()=>!!(frame?.vehicles?.some(v=>v.followed)||(frame?.followLock&&frame?.selectedVehicleId));
    function regroundPivot(){
      if(map.getCenterClampedToGround()||cameraFollows())return;
      const ground=map.queryTerrainElevation?.(map.getCenter()),elevation=map.getCenterElevation(),known=Number.isFinite(ground);
      if(known&&elevation>=ground-1&&elevation<=ground+600)return;
      if(known&&!map.isMoving()&&!map.handlers?.isActive?.())map.jumpTo({elevation:ground});
      map.setCenterClampedToGround(true);stats.pivotRegrounded=(stats.pivotRegrounded||0)+1;map.triggerRepaint();
    }
    function startGesture(e){if(!e.originalEvent)return;motionCamera.cancel();onInteract?.();regroundPivot();if(!gesture){gesturePanned=false;gestureOrbited=false;followReturn=null;stats.followReturning=false;}gesture=true;clearTimeout(gestureTimer);}
    // 在引擎下一個 rAF 處理手勢前就保留操作權，避免跟車 jumpTo 先中止輸入。
    function listen(target,type,handler){target.addEventListener(type,handler,{capture:true,passive:true});inputListeners.push([target,type,handler]);}
    listen(map.getCanvas(),'pointerdown',e=>{pointers.add(e.pointerId);startGesture({originalEvent:e});
      // 滑鼠拖出畫布仍由同一畫布接到放開，避免引擎一直停在旋轉中。
      if(e.isTrusted&&e.pointerType==='mouse')map.getCanvas().setPointerCapture(e.pointerId);
    });
    for(const type of ['pointerup','pointercancel'])listen(document,type,e=>{if(pointers.delete(e.pointerId))finishGesture();});
    listen(map.getCanvas(),'wheel',e=>{startGesture({originalEvent:e});gestureOrbited=true;finishGesture();});
    listen(window,'blur',e=>{if(e.target===window){pointers.clear();finishGesture();}});
    listenMap('resize',()=>{viewW=el.clientWidth;viewH=el.clientHeight;});
    listenMap('movestart',startGesture);
    listenMap('move',e=>{if(e.originalEvent)onInteract?.();});
    listenMap('dragstart',e=>{startGesture(e);if(e.originalEvent){const input=e.originalEvent;
      if(input.touches?input.touches.length===1:input.button===0&&!input.ctrlKey&&!input.metaKey&&!input.shiftKey){gesturePanned=true;
        // 拖去別處：導覽／跟車指定的中心高程只屬於原地，平移就交回貼地形（MapLibre 平移結束會把高程收斂到新的地面）
        if(!cameraFollows()&&!map.getCenterClampedToGround())map.setCenterClampedToGround(true);}}});
    for(const type of ['zoomstart','rotatestart','pitchstart'])listenMap(type,e=>{startGesture(e);if(e.originalEvent)gestureOrbited=true;});
    function finishGesture(){clearTimeout(gestureTimer);if(!gesture)return;gestureTimer=setTimeout(()=>{if(pointers.size||map.isMoving()){finishGesture();return;}const pan=gesturePanned&&!gestureOrbited;gesture=false;gesturePanned=gestureOrbited=false;if(pan&&!frame?.headLocked)onGesture();else if(frame?.followLock&&frame.selectedVehicleId)followReturn={id:frame.selectedVehicleId};},80);}
    listenMap('moveend',e=>{if(e.originalEvent)dirty=true;if(gesture)finishGesture();});
    // 圖磚到貨的 sourcedata 帶的是 e.tile,sourceDataType 是 undefined(只有 metadata／visibility 才有值),
    // 舊條件永遠不成立 ⇒ DEM 晚於首次建置抵達時,橋墩與橋面會一直停在 0m 被地形埋住。
    listenMap('sourcedata',e=>{if(terrainState.terrain&&e.sourceId==='terrain'&&(e.tile||e.sourceDataType==='content')&&!engineGround()){
      // 圖磚回來了就把退場歸零；本來已經退成平坦的話，順手要求重建，列車會回到起伏高度。
      demRecovered();demWaitFrom=0;
      if(demRebuildWanted())dirty=true;checkPierGround=true;terrainRefreshPending=true;}});
    // 地形來源自己的載入錯誤（島內 DEM 圖磚讀壞、分片長度不符、連粗圖磚都取不到）。
    // 取消中的圖磚不算——平移縮放時 MapLibre 本來就會大量中止請求。
    listenMap('error',e=>{
      if(e?.sourceId!=='terrain'||!terrainState.terrain||e?.error?.name==='AbortError'||engineGround())return;
      if(++demFailures<DEM_FAIL_LIMIT)return;
      demGaveUp(e.error||Error('地形圖磚載入失敗，立體列車改以平坦高度顯示'));if(frame)update(frame);
    });
    ready=true;
    return {map,stats,update,animateCamera:motionCamera.animate,cancelCamera:motionCamera.cancel,get transitioning(){return motionCamera.active;},get positioning(){return motionCamera.positioning;},get interacting(){return gesture;},getVehicleLabels:()=>markers?.boxes||[],getRenderMemory:()=>({...webgl.info.memory}),
      setRailBedStyle(value){structures.setBedStyle(value);rails.setPhysicalQuiet(value!=='original');map.triggerRepaint();},
      setGroundMode(mode){const relief=mode==='terrain';if(relief===terrainState.terrain)return;if(relief){demRecovered();demWaitFrom=performance.now();}terrainState.terrain=relief;terrainRefreshPending=relief;groundMode=relief?'terrain':'flat';stats.groundMode=groundMode;stats.displayHeight=relief?'DEM + estimated rail levels':'estimated rail levels';map.setTerrain(relief?{source:'terrain',exaggeration:1}:null);map.jumpTo({elevation:0});lineJob=null;clearLines();dirty=true;lastBuild=0;stationLayer?.refresh();trees?.schedule();if(frame)update(frame);},
      setFormationMode(mode){formationMode=mode==='three'?'three':'actual';stats.formationMode=formationMode;failed.clear();if(frame)update(frame);},getStations:()=>stationLayer,getStationLabels:()=>stationLabels?.boxes||[],setTrainSizeMode(mode){trainSizeMode=mode==='scale'||mode==='q'?mode:'readable';failed.clear();if(frame)update(frame);stats.trainSizeMode=trainSizeMode;},resize:()=>map.resize(),getView:()=>({center:map.getCenter().toArray(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()}),
      setView(v){const c=map.getCenter();if(Math.abs(c.lng-v.center[0])+Math.abs(c.lat-v.center[1])>1e-9||Math.abs(map.getZoom()-v.zoom)>1e-6)map.jumpTo(v);},
      pinnedCameraTarget(){
        if(!frame?.headLocked||!frame.selectedVehicleId)return null;
        const v=frame.vehicles.find(v=>v.id===frame.selectedVehicleId),model=v&&framingModel(v),profile=v&&routeProfile(v);if(!profile)return null;
        const direction=profile.direction*(v.formationFacing||1),distance=model?.parts[0]?.offsetM||0,target=profile.path.at(profile.s+direction*distance)||profile.path.at(profile.s);
        const elevation=railHeight(profile.path,target.s);if(!Number.isFinite(elevation))return null;
        stats.followFraming={id:v.id,distanceM:distance,coordinate:target.coordinate,elevation,headLocked:true};
        return {coordinate:target.coordinate,elevation};
      },
      followCoordinate(coord,insets){
        if(motionCamera.positioning)motionCamera.cancel();
        if(gesture){
          if(!gestureOrbited||!frame?.followLock){stats.followSuppressed=(stats.followSuppressed||0)+1;return;}
        }
        const w=viewW,h=viewH,padding={...insets};
        if(padding.left+padding.right>w-80){const k=(w-80)/(padding.left+padding.right);padding.left*=k;padding.right*=k;}
        if(padding.top+padding.bottom>h-80){const k=(h-80)/(padding.top+padding.bottom);padding.top*=k;padding.bottom*=k;}
        const v=frame?.vehicles.find(v=>v.followed),model=v&&framingModel(v);
        // 原站相機呼叫早於 draw；用本次傳入的位置求線形與高度，不讀前一幀的車輛里程。
        const profile=v&&(terrainState.terrain||v.route?.level||model?.parts?.length)&&routeProfile({...v,longitude:coord[0],latitude:coord[1],chainageM:null});
        const elevation=profile?.height??height(coord)??0,c=map.getCenter(),p=map.getPadding();
        const pose=frame?.display?.northUp?null:cinematicPose(v);
        const view={id:v?.id,zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing(),formation:model?.key,width:w,height:h};
        const isHeadingUp=!!(frame?.display?.headingUp||globalThis.state?.followHeadingUp);
        const viewKeys=isHeadingUp?['zoom','pitch','formation','width','height']:['zoom','pitch','bearing','formation','width','height'];
        if(!followReturn&&!motionCamera.active&&!ambientWas&&framingView?.id===view.id&&viewKeys.some(k=>view[k]!==framingView[k]))followReturn={id:view.id};
        framingView=view;
        let center=coord,viewElevation=elevation;
        if(profile&&(!terrainState.terrain||profile.path.elevation||profile.path.level)){
          const direction=profile.direction*(v.formationFacing||1),first=model?.parts[0],headS=profile.s+direction*(first?.offsetM??0),span=Math.min(8,(first?.lengthM??20)*.32),a=profile.path.at(headS-direction*span),b=profile.path.at(headS+direction*span);
          const angle=a&&b?Math.atan2(b.coordinate[1]-a.coordinate[1],(b.coordinate[0]-a.coordinate[0])*Math.cos(coord[1]*Math.PI/180)):profile.angle+(direction<0?Math.PI:0);
          const framing={zoom:pose?.zoom??map.getZoom(),pitch:pose?.pitch??map.getPitch(),bearing:pose?.bearing??map.getBearing(),angle,latitude:coord[1],width:w,height:h,padding};
          // 窄螢幕的長車頭橫跨小卡旁的窄縫時，改用小卡上方的完整寬度。
          // 只量可見的左下跟車卡；抽屜與橫向側欄仍保留原本的讓位範圍。
          if(w<=768&&h>w&&padding.left>0&&padding.right<=80){
            if(performance.now()-framingPanelAt>80){framingPanelAt=performance.now();framingPanelTop=null;const rect=el.getBoundingClientRect(),actions=document.getElementById('mapActions');framingControlsBottom=0;if(actions){const style=getComputedStyle(actions),b=actions.getBoundingClientRect();if(style.visibility!=='hidden'&&Number(style.opacity)>=.5&&b.width&&b.height)framingControlsBottom=Math.max(0,b.bottom-rect.top+12);}
              for(const id of ['followPanel','freqCard']){const card=document.getElementById(id);if(!card||card.hidden||card.closest('.board'))continue;const style=getComputedStyle(card),b=card.getBoundingClientRect();if(style.visibility==='hidden'||Number(style.opacity)<.5||!b.width||!b.height||b.left>rect.left+w*.3||b.top<rect.top+h*.45)continue;framingPanelTop=Math.min(framingPanelTop??h,b.top-rect.top);}
            }
            Object.assign(padding,headFramingPadding(model,framing,framingPanelTop,framingControlsBottom));
          }
          const distance=headFramingDistance(model,framing);
          const target=distance>0&&profile.path.at(profile.s+direction*distance);
          if(target){center=target.coordinate;viewElevation=railHeight(profile.path,target.s);}
          stats.followFraming={id:v.id,distanceM:target?distance:0,coordinate:center,elevation:viewElevation};
        }else stats.followFraming={id:v?.id,distanceM:0,coordinate:center,elevation:viewElevation};
        if(followReturn?.id!==v?.id||!frame?.followLock)followReturn=null;
        if(followReturn){const now=performance.now();
          if(followReturn.at==null)Object.assign(followReturn,{at:now,offset:[c.lng-center[0],c.lat-center[1]],height:map.getCenterElevation()-viewElevation});
          const t=Math.min(1,(now-followReturn.at)/320),remaining=1-t*t*(3-2*t);
          // 只讓手勢結束後的鏡頭偏移收斂；列車仍逐幀畫在班表的原始位置。
          center=[center[0]+followReturn.offset[0]*remaining,center[1]+followReturn.offset[1]*remaining];viewElevation+=followReturn.height*remaining;
          if(t===1)followReturn=null;
        }
        stats.followReturning=!!followReturn;
        if(!pose&&Math.abs(c.lng-center[0])+Math.abs(c.lat-center[1])<1e-9&&Object.keys(padding).every(k=>Math.abs(p[k]-padding[k])<.5)&&Math.abs(map.getCenterElevation()-viewElevation)<.05)return;
        map.setCenterClampedToGround(false);followingCamera=true;try{
          // 手勢進行中不能用 jumpTo:它會 stop() 並重設旋轉 handler,使用者永遠轉不動。
          // 沿用 follow-camera-lock 那條已驗證的路徑,只提交中心與 padding;bearing／pitch
          // 這時是使用者在開,cinematicPose 不參一腳(手放開後由 applyFollowHeading 收斂)。
          if(gesture&&(pointers.size||map.handlers?.isActive())){
            const next=map._getTransformForUpdate();
            next.setCenter(new ml.LngLat(center[0],center[1]));next.setElevation(viewElevation);next.setPadding(padding);
            map._applyUpdatedTransform(next);map.fire('move');map._update();
          }else map.jumpTo({center,elevation:viewElevation,padding,...pose});
          stats.followMoves=(stats.followMoves||0)+1;}finally{followingCamera=false;}
      },
      togglePitch(){const flat=map.getPitch()>0;map.jumpTo({pitch:flat?0:55});return flat;},
      syncLayerOrder(){orderBuildingPasses(map);},
      setAppearance({buildings,dark,transparent,satellite=false,landscape=false}){dark=dark&&!landscape;terrainState.landscape=landscape;terrainState.buildings=buildings;terrainState.stationSolidAppearance=(satellite||landscape)&&!transparent;terrainState.stationInspection=transparent;inspection=transparent;const look=globalThis.railIslandBuildingLooks?.[landscape?'landscape':dark&&!satellite?'dark':'light'];for(const id of ['building-3d','station-building-context'])if(map.getLayer(id)){if(look)map.setPaintProperty(id,'fill-extrusion-color',look.color);map.setPaintProperty(id,'fill-extrusion-opacity',transparent?.24:1);map.setLayoutProperty(id,'visibility',buildings?'visible':'none');}stationLayer?.refresh();},
      alignment(){const h=hits.find(h=>h.v.followed);if(!h)return null;let closest=null;for(const a of profileVertices){for(let i=0;i<a.length;i+=6){const dx=a[i+3]-a[i],dy=a[i+4]-a[i+1],d=dx*dx+dy*dy,t=Math.max(0,Math.min(1,((h.p[0]-a[i])*dx+(h.p[1]-a[i+1])*dy)/(d||1))),p=[a[i]+dx*t,a[i+1]+dy*t,a[i+2]+(a[i+5]-a[i+2])*t],horizontal=Math.hypot(p[0]-h.p[0],p[1]-h.p[1]);if(!closest||horizontal<closest.horizontal)closest={horizontal,heightDelta:p[2]-h.p[2],vehicle:project(h.p),rail:project(p),p,train:h.p};}}return closest;},
      projectedRailSamples(){return profileVertices.flatMap(a=>{const out=[];for(let i=0;i<a.length;i+=6)out.push(project([(a[i]+a[i+3])/2,(a[i+1]+a[i+4])/2,(a[i+2]+a[i+5])/2]));return out;});},
      projectedModels(){return [...models].flatMap(([id,m])=>{if(!m.group?.visible)return [];const box=new THREE.Box3().setFromObject(m.group),points=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(project([x,y,z]));return [{id,width:Math.max(...points.map(p=>p.x))-Math.min(...points.map(p=>p.x)),height:Math.max(...points.map(p=>p.y))-Math.min(...points.map(p=>p.y))}];});},
      projectedCars(){return [...models].flatMap(([id,m])=>m.group?.visible?m.cars.map((car,index)=>{const mesh=car.children[0],box=mesh.geometry.boundingBox,corners=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])corners.push(project(new THREE.Vector3(x,y,z).applyMatrix4(mesh.matrixWorld).toArray()));return {id,index,corners,fuzhou128:mesh.userData.fuzhou128===true,center:project(car.position.toArray()),roof:project([car.position.x,car.position.y,car.position.z+2]),scale:car.scale.toArray(),bounds:{left:Math.min(...corners.map(p=>p.x)),right:Math.max(...corners.map(p=>p.x)),top:Math.min(...corners.map(p=>p.y)),bottom:Math.max(...corners.map(p=>p.y))}};}):[]);},
      frontScreen(){const m=models.get(frame?.selectedVehicleId);return m?.group?.visible&&(frame?.headLocked||stats.followFraming?.distanceM>0)?project(m.cars[0].position.toArray()):null;},
      hasModel:id=>!!models.get(id)?.group?.visible,
      // 立體列車編號用：每一班看得見的車，從車頭到車尾（折返後反向行駛的車倒過來排）每節車頂中心在畫面上的位置（鏡頭後面、裁切面外的那幾節是 null）。
      roofs(){const out=[],v=new THREE.Vector3();for(const [id,m]of models){if(!m.group?.visible||!m.screenPose)continue;const points=[];
        for(const car of m.cars){const mesh=car.children[0],b=mesh.geometry.boundingBox,p=project(v.set((b.min.x+b.max.x)/2,(b.min.y+b.max.y)/2,b.max.z).applyMatrix4(mesh.matrixWorld).toArray(),mesh.layers.isEnabled(1));points.push(p.z>=-1&&p.z<=1?p:null);}
        const {back}=m.screenPose;if(back)points.reverse();if(points.some(Boolean))out.push({id,points,back,big:!!m.model.q,coordinate:m.screenPose.sample.coordinate,opacity:m.screenPose.displayOpacity,followed:m.screenPose.followed});}return out;},
      // 起伏地形下任何縮放都由這層畫示意線（buildFarLines），GL 線圖層要讓開；平面只在近景讓實體股道接手。
      profileKeys:()=>map.getZoom()>=14||terrainState.terrain?[...(terrainState.terrain?(frame?.routes||[]).filter(r=>!r.physical&&pathFor(r)?.elevation).map(r=>r.lineKey):[]),...(map.getZoom()>=14?(frame?.replacedLineKeys||[]):[])]:[],
      // 地下車廂的點擊判定用地下那一趟的深度範圍（x、y 跟畫面相同），才不會因為超出主畫面的遠裁切面而點不到；地面車廂照主畫面。
      hitTest(point){const out=[];for(const [id,m]of models)if(m.group?.visible){for(const car of m.cars){const mesh=car.children[0],box=mesh.geometry.boundingBox,deep=mesh.layers.isEnabled(1),ps=[];for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const p=project(new THREE.Vector3(x,y,z).applyMatrix4(mesh.matrixWorld).toArray(),deep);if(p.z>=-1&&p.z<=1)ps.push(p);}if(!ps.length)continue;const left=Math.min(...ps.map(p=>p.x)),right=Math.max(...ps.map(p=>p.x)),top=Math.min(...ps.map(p=>p.y)),bottom=Math.max(...ps.map(p=>p.y));if(point.x>=left-5&&point.x<=right+5&&point.y>=top-7&&point.y<=bottom+7){out.push({id,dist:0,boxed:true});break;}}}return out;},
      projectCoordinate:(coordinate,altitudeM)=>project(world(coordinate,altitudeM)),
      // 列車視角進出時，鏡頭要站在車頭的軌面上。
      railHeightAt:(route,s)=>{const path=pathFor(route);return path?railHeight(path,s):null;},
      projectedVehicles:()=>hits.map(h=>({id:h.v.id,...project(h.p),coordinate:[h.v.longitude,h.v.latitude]})),destroy};
  }catch(e){destroy();throw e;}
}
