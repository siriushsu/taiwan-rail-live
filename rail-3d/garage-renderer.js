// 近看使用完整 Blender 網格；海岸保留目前車款的三節編組，共用單一 WebGL context。
// 第 4 格「場景」（garage-diorama.js）另有自己的 Three 場景與編組，同樣畫在這個 context 上。
import * as THREE from './vendor/three.module.js';
import {createCoast,createCoastReflection} from './garage-coast.js';
import {createLoop} from './garage-loop.js';
import {createShade,createContact,createStudio} from './garage-shade.js';
import {loadGarageModel,createConsist,COACH_LEAD} from './garage-model.js';
import {createDiorama,SCENES} from './garage-diorama.js';
import {dressConsist,outfitSystem,modelOutfitSystem,wornOutfits,outfitSeason,outfitSwitchOn,setOutfitSwitch,OUTFIT_ITEMS} from './xmas-outfit.js';
import {lightFestoon,setFestoonStill,setFestoonClock} from './garage-festoon.js';
export {SCENES,outfitSystem,modelOutfitSystem,wornOutfits,outfitSeason,outfitSwitchOn,setOutfitSwitch,OUTFIT_ITEMS};

export function createRenderer(onLost = () => {}) {
  // stencil：田園小站的隧道透視要用（garage-diorama.js）。
  const renderer = new THREE.WebGLRenderer({alpha:true, antialias:true, preserveDrawingBuffer:true, stencil:true});
  // 只有場景頁的太陽投影（原型同款柔邊陰影）；其餘三格沒有投影光源，不受影響。
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-6,6,4,-4,.1,160);
  camera.up.set(0,0,1);
  const hemi=new THREE.HemisphereLight('#e6efff','#938670',1.75);scene.add(hemi);const lights=[];
  const coastCamera=new THREE.PerspectiveCamera(44,1,.1,2000);coastCamera.up.set(0,0,1);
  for (const [color,intensity,pos] of [['#fff5e6',3,[7,-9,14]],['#d7e8ff',1.5,[-7,5,8]]]) {
    const light = new THREE.DirectionalLight(color,intensity);light.position.set(...pos);scene.add(light);lights.push(light);
  }
  // 攝影棚的反光、暗部與近看那一格車底的影子（garage-shade.js）。
  const environment=createStudio(renderer);scene.environment=environment.texture;
  const shade=createShade(renderer),contact=createContact(renderer),key=lights[0];scene.add(contact.group,key.target);
  key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.0002;
  // 主光的影子只框住這一格的東西：half＝半徑（世界單位）。
  function castKey(on,x=0,y=0,z=0,half=1,way=[7/17,-9/17,14/17]){
   key.castShadow=on;renderer.shadowMap.enabled=on;if(!on)return;
   key.target.position.set(x,y,z);key.position.set(x+way[0]*half*3,y+way[1]*half*3,z+way[2]*half*3);Object.assign(key.shadow.camera,{left:-half,right:half,top:half,bottom:-half,near:half,far:half*5});key.shadow.camera.updateProjectionMatrix();key.shadow.normalBias=half*.0035;
  }
  // 跑不動就自動退級：2＝暗部＋投影，1＝只留投影，0＝都不畫。每種畫面頭幾格等 GPU 畫完量時間（前兩格在編著色器，不算；剛換車或換場景的那一格在上傳模型，也不算），取最快的一格比。
  const paces=new Map(),onePixel=new Uint8Array(4);
  const paceOf=key=>paces.get(key)||(paces.set(key,{level:2,n:0,best:Infinity}),paces.get(key));
  function timed(pace,floor,draw){
   if(pace.n>=6||pace.level<=floor)return draw();
   if(pace.seen!==loadKey){pace.seen=loadKey;return draw();}
   const start=performance.now(),out=draw(),gl=renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,onePixel);
   if(pace.n++>=2)pace.best=Math.min(pace.best,performance.now()-start);
   if(pace.n===6&&pace.best>(pace.level===2?14:24))Object.assign(pace,{level:pace.level-1,n:0,best:Infinity});
   return out;
  }
  const trainRoot=new THREE.Group();scene.add(trainRoot);
  let coast,loop,primary,consist,car,abort,coastalReflection,reflectedTheme,diorama,revision=0,disposed=false,lost=false,id='',loadKey='',dioramaKey='',family='';
  const focus=new THREE.Vector3(),project=new THREE.Vector3(),loopFocus=new THREE.Vector3(),viewRight=new THREE.Vector3(),viewUp=new THREE.Vector3();
  const dropDiorama=()=>{diorama?.dispose();diorama=null;dioramaKey='';};
  // 聖誕換裝（兌換品，xmas-outfit.js）：近看那一節、環形與海岸的編組，draw 帶 outfit.train 才掛；關掉、換車、編組重建就拆。
  // 近看的網格沒有歸零（同 createConsist 的 body 位移），掛在一個反向位移的 holder 裡，裝飾才落在車身上。
  let dressedCar=null,dressedConsist=null,shadowOf=null;
  const undress=()=>{dressedCar?.o.dispose();dressedCar?.holder.removeFromParent();dressedCar=null;dressedConsist?.o.dispose();dressedConsist=null;};
  function dress(on,onScene){
   const lead={leadFamily:COACH_LEAD[id]?.family};
   if(on&&onScene&&consist){if(dressedConsist?.of!==consist){dressedConsist?.o.dispose();dressedConsist={of:consist,o:dressConsist(consist,family,lead)};}}
   else if(dressedConsist){dressedConsist.o.dispose();dressedConsist=null;}
   if(on&&!onScene&&car){if(dressedCar?.of!==car){const b=primary.geometry.boundingBox,off={x:-primary.center.x,y:-primary.center.y,z:-b.min.z},holder=new THREE.Group();
     holder.position.set(-off.x,-off.y,-off.z);car.add(holder);dressedCar={of:car,holder,o:dressConsist({cars:[{car:holder,body:{position:off},asset:primary}]},family,lead)};}}
   else if(dressedCar){dressedCar.o.dispose();dressedCar.holder.removeFromParent();dressedCar=null;}
   return dressedConsist?.o||dressedCar?.o||null;
  }
  const clear=()=>{undress();dropDiorama();trainRoot.clear();primary?.dispose();primary=null;car=null;if(consist){scene.remove(consist.root);consist.dispose();consist=null;}id=loadKey='';};
  const boundsIn=(cars,view,w,h)=>cars.map(c=>{const b=new THREE.Box3().setFromObject(c.car),points=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){project.set(x,y,z).project(view);points.push([(project.x+1)*w/2,(1-project.y)*h/2]);}return{model:c.id,left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),top:Math.min(...points.map(p=>p[1])),bottom:Math.max(...points.map(p=>p[1]))};});
  // 給量測用：焦點與它旁邊兩點（+x、+y 各 1）投到畫面上的 CSS px，從外面看得出地面怎麼跟著手勢走。
  const probe=(view,f,rect)=>JSON.stringify([[0,0],[1,0],[0,1]].map(([x,y])=>{project.set(f[0]+x,f[1]+y,f[2]).project(view);return[(project.x+1)*rect.width/2,(1-project.y)*rect.height/2];}));
  renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();if(!disposed){lost=true;onLost();}});
  return {
    // mode 'scene' 要帶 scene（場景 id）與 family（田園小站的電車線依車款）；同一款車只留目前這一座。
    async load(nextId,mode='model',{scene:sceneId='',family:nextFamily,mates}={}){
      if(disposed||lost)throw Error('renderer unavailable');
      const key=nextId+':'+mode+(mode==='scene'?':'+sceneId:'');if(key===loadKey){revision++;abort?.abort();return;}
      const ticket=++revision;abort?.abort();abort=new AbortController();const {signal}=abort;
      if(id!==nextId){clear();const a=await loadGarageModel(nextId,signal);if(disposed||ticket!==revision){a.dispose();return;}
        primary=a;car=new THREE.Mesh(a.geometry,a.materials);car.castShadow=car.receiveShadow=true;trainRoot.add(car);id=nextId;
      }
      if((mode==='loop'||mode==='track')&&!consist){const c=await createConsist(id,primary,signal);if(disposed||ticket!==revision){c.dispose();return;}consist=c;c.root.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true;});scene.add(c.root);}
      if(mode==='scene'&&dioramaKey!==sceneId){dropDiorama();const d=await createDiorama(renderer,sceneId,id,primary,{family:nextFamily,signal,mates,shade});if(disposed||ticket!==revision){d.dispose();return;}diorama=d;dioramaKey=sceneId;}
      if(!disposed&&ticket===revision){loadKey=key;family=nextFamily||'';}
    },
    draw(target,row,angle,options={}){
      if(disposed||lost||row.id!==id||!car)return false;
      const onDiorama=options.mode==='scene',pan=options.pan||[0,0];
      if(onDiorama&&(!diorama||dioramaKey!==options.scene))return false;
      const rect=target.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,onDiorama&&options.lite?1:options.lite?1.5:2),w=Math.max(1,Math.round(rect.width*dpr)),h=Math.max(1,Math.round(rect.height*dpr)),aspect=w/h;
      if(target.width!==w||target.height!==h){target.width=w;target.height=h;}
      if(renderer.domElement.width!==w||renderer.domElement.height!==h)renderer.setSize(w,h,false);
      if(onDiorama){
        // 海岸行旅的燈材質跟場景的編組共用，先關掉；場景的車燈每節車另有一份材質（garage-coast.js createTrainLamps）。
        if(coast){coast.group.visible=false;coast.lights(null);}
        const zoom=Math.max(.7,Math.min(1.8,options.zoom??1)),elevation=Math.max(.2,Math.min(1.2,options.elevation??diorama.meta.world));
        diorama.light(options.period);
        for(const a of new Set(diorama.consists.flatMap(x=>x.cars.map(c=>c.asset))))for(const m of [...a.materials,...a.lockedMaterials])if(m.name==='glass'||m.name==='glass:locked'){
          if(m.envMap!==diorama.scene.environment){m.envMap=diorama.scene.environment;m.needsUpdate=true;}m.envMapIntensity=1;
        }
        this.festive=row.owned&&primary.materials.some(m=>m.userData.festoon!==undefined);
        const pace=paceOf('scene:'+options.scene+!!options.trainView),shot=timed(pace,1,()=>diorama.draw(w,h,{shaded:pace.level>1,period:options.period,time:options.time||0,trainView:!!options.trainView,yaw:angle,elevation,zoom,owned:row.owned,lite:!!options.lite,lights:options.lights!==false,pan,
          outfit:{train:!!options.outfit?.train&&row.owned,station:!!options.outfit?.station}}));
        const ctx=target.getContext('2d');ctx.clearRect(0,0,w,h);ctx.drawImage(renderer.domElement,0,0);
        Object.assign(target.dataset,{rendered:id,appearance:'blender-original',lock:row.owned?'off':'grey',vertices:String(primary.geometry.attributes.position.count),mode:'scene',scene:options.scene,
          yaw:String(angle),zoom:String(zoom),elevation:String(elevation),drawCalls:String(shot.calls),triangles:String(shot.triangles),carCount:'3',projection:'orthographic',
          period:shot.period,distance:String(shot.distance),trainView:String(!!options.trainView),shadows:String(shot.shadows),effects:String(pace.level),catenary:String(diorama.wires),inTunnel:String(shot.inTunnel),lampHalos:String(shot.halos),pixelRatio:String(dpr),
          formation:JSON.stringify(boundsIn(diorama.consist.cars,diorama.camera,w,h))});
        // 這一幀的鏡頭留給手勢換算（train-garage.js lens）；u＝每 CSS px 幾個世界單位。
        this.view={key:'scene:'+options.scene+(options.trainView?':train':''),u:2*shot.span/rect.height,zoom,base:shot.base,box:shot.box,pan:[shot.focus[0]-shot.base[0],shot.focus[1]-shot.base[1]]};
        Object.assign(target.dataset,{focus:JSON.stringify(shot.focus),probe:probe(diorama.camera,shot.focus,rect),pan:JSON.stringify(this.view.pan)});
        return true;
      }
          const elevation=Math.max(.08,Math.min(1.48,options.elevation??.39)),onTrack=options.mode==='track',onLoop=options.mode==='loop',onScene=onTrack||onLoop,pace=paceOf(onTrack?'track':onLoop?'loop':'model');
      car.material=row.owned?primary.materials:primary.lockedMaterials;dress(!!options.outfit?.train&&row.owned,onScene)?.update(options.period||'day');trainRoot.visible=!onScene;contact.group.visible=!onScene;if(consist)consist.root.visible=onScene;if(loop)loop.group.visible=onLoop;if(coast)coast.group.visible=onTrack;
      const zoom=Math.max(.7,Math.min(3,options.zoom??1));camera.zoom=coastCamera.zoom=zoom;
      let view=camera,u,base,box,baseAt;
      if(onTrack){
        if(!consist)return false;if(!coast){coast=createCoast();scene.add(coast.group);}coast.group.visible=true;
        consist.update(row.owned);const heading=options.direction===-1?0:Math.PI;consist.straight(options.direction);
        const span=Math.max(3.6,consist.length*.61/aspect),radius=span/Math.tan(THREE.MathUtils.degToRad(22)),reach=consist.length/2;
        // 平移只沿著編組左右、前後各 2，車拖不出畫面。
        base=[0,0];box=[-reach,-2,reach,2];u=2*span/(zoom*rect.height);focus.set(Math.max(-reach,Math.min(reach,pan[0])),Math.max(-2,Math.min(2,pan[1])),1.9);
        coastCamera.aspect=aspect;coastCamera.updateProjectionMatrix();coastCamera.position.set(focus.x+radius*Math.cos(elevation)*Math.cos(angle),focus.y+radius*Math.cos(elevation)*Math.sin(angle),focus.z+radius*Math.sin(elevation));coastCamera.lookAt(focus);coastCamera.updateMatrixWorld();view=coastCamera;
        const theme=coast.update(options.distance||0,options.period,view,options.time||0);coast.shadow.scale.x=consist.length/14;
        if(reflectedTheme!==theme){const reflection=createCoastReflection(renderer,theme);coastalReflection?.dispose();coastalReflection=reflection;reflectedTheme=theme;}scene.environment=coastalReflection.texture;
        hemi.color.set(theme.ambient);hemi.groundColor.set('#525c4a');hemi.intensity=theme.night?.75:1.05;
        castKey(pace.level>0,0,0,1,consist.length/2+2,[-.50,-.58,.643]);lights[0].color.set(theme.light);lights[0].intensity=theme.power;coast.lite(!!options.lite);lights[1].intensity=theme.night?.28:.7;
        if(!scene.fog)scene.fog=new THREE.FogExp2();scene.fog.color.set(theme.horizon);scene.fog.density=theme.night?.0024:.0018;renderer.toneMappingExposure=theme.night?.75:1.0;
        scene.updateMatrixWorld(true);
        // options.lights===false 關車燈（同 App 的 r3dCoastLights 0），給量玻璃反射的閘門用。
        target.dataset.lampHalos=String(coast.lights(row.owned&&options.lights!==false?consist:null,options.direction,options.period,view.position));
        const anchors={railA:[-6,0,.18],railB:[6,0,.18],shoreA:[-6,20,-.64],shoreB:[6,20,-.64],land:[0,-2.5,-.08],water:[-6,40,-.64],island:[12,150,12.4]};
        for(const [key,p]of Object.entries(anchors)){project.set(...p).project(view);anchors[key]=[(project.x+1)*w/2,(1-project.y)*h/2];}
        const bounds=consist.cars.map(c=>{const b=new THREE.Box3().setFromObject(c.car),points=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){project.set(x,y,z).project(view);points.push([(project.x+1)*w/2,(1-project.y)*h/2]);}return{model:c.id,left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),top:Math.min(...points.map(p=>p[1])),bottom:Math.max(...points.map(p=>p[1]))};});
        target.dataset.formation=JSON.stringify(bounds);target.dataset.coastAnchors=JSON.stringify(anchors);target.dataset.carCount='3';target.dataset.projection='perspective';
        target.dataset.trackX=String(-(options.distance||0));target.dataset.trackY='0';target.dataset.trackHeading=String(heading);target.dataset.distance=String(options.distance||0);target.dataset.period=options.period||'day';
      }else{
        if(coast){coast.group.visible=false;coast.lights(null);}scene.environment=environment.texture;scene.fog=null;hemi.color.set('#e6efff');hemi.groundColor.set('#938670');hemi.intensity=.5;lights[0].color.set('#fff3e2');lights[0].intensity=2.3;lights[1].intensity=.6;renderer.toneMappingExposure=1.09;
        if(onLoop){
          if(!consist)return false;if(!loop){loop=createLoop(renderer);scene.add(loop.group);}loop.group.visible=true;loop.lite(!!options.lite);
          consist.update(row.owned);consist.follow(loop,options.distance||0,options.direction);
          const horizontal=loop.half*Math.abs(Math.sin(angle))+loop.outer,vertical=Math.sin(elevation)*(loop.half*Math.abs(Math.cos(angle))+loop.outer)+2.3*Math.cos(elevation),span=Math.max(horizontal/aspect,vertical)*1.07;
          renderer.toneMappingExposure=.94;castKey(pace.level>0,0,0,0,loop.half+loop.outer+.4);scene.updateMatrixWorld(true);focus.set(0,0,1.0);
          {
            // 依畫面方向取得整列車的中心，彎道也同時照顧前、中、後三節。
            // 100% 保留全景；100–120% 隨縮放連續轉向列車，之後鎖住編組。每幀都算：手勢以游標為準縮放時要知道放大後焦點在哪（baseAt）。
            viewRight.set(-Math.sin(angle),Math.cos(angle),0);viewUp.set(-Math.sin(elevation)*Math.cos(angle),-Math.sin(elevation)*Math.sin(angle),Math.cos(elevation));
            let left=Infinity,right=-Infinity,bottom=Infinity,top=-Infinity;loopFocus.set(0,0,0);
            for(const c of consist.cars){const b=c.asset.geometry.boundingBox;
              for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){
                project.set(x,y,z).applyMatrix4(c.body.matrixWorld);loopFocus.addScaledVector(project,1/24);
                const u=project.dot(viewRight),v=project.dot(viewUp);left=Math.min(left,u);right=Math.max(right,u);bottom=Math.min(bottom,v);top=Math.max(top,v);
              }
            }
            loopFocus.addScaledVector(viewRight,(left+right)/2-loopFocus.dot(viewRight));loopFocus.addScaledVector(viewUp,(bottom+top)/2-loopFocus.dot(viewUp));
            focus.lerp(loopFocus,THREE.MathUtils.smoothstep(zoom,1,1.2));
          }
          // 平移：焦點限在環形底座範圍內。
          const reach=loop.half+loop.outer,follow=[loopFocus.x,loopFocus.y];baseAt=z=>{const k=THREE.MathUtils.smoothstep(z,1,1.2);return[follow[0]*k,follow[1]*k];};
          base=[focus.x,focus.y];box=[-reach,-loop.outer,reach,loop.outer];u=2*span/(zoom*rect.height);
          focus.x=Math.max(box[0],Math.min(box[2],focus.x+pan[0]));focus.y=Math.max(box[1],Math.min(box[3],focus.y+pan[1]));
          Object.assign(camera,{left:-span*aspect,right:span*aspect,top:span,bottom:-span});camera.updateProjectionMatrix();camera.position.set(focus.x+60*Math.cos(elevation)*Math.cos(angle),focus.y+60*Math.cos(elevation)*Math.sin(angle),focus.z+60*Math.sin(elevation));camera.lookAt(focus);camera.updateMatrixWorld();
          target.dataset.carCount='3';target.dataset.projection='orthographic';target.dataset.distance=String(options.distance||0);target.dataset.loopLength=String(loop.length);
          target.dataset.poses=JSON.stringify(consist.cars.map(c=>({model:c.id,x:c.car.position.x,y:c.car.position.y,heading:c.car.rotation.z,length:c.length})));
          target.dataset.formation=JSON.stringify(consist.cars.map(c=>{const b=new THREE.Box3().setFromObject(c.car),points=[];for(const x of [b.min.x,b.max.x])for(const y of [b.min.y,b.max.y])for(const z of [b.min.z,b.max.z]){project.set(x,y,z).project(camera);points.push([(project.x+1)*w/2,(1-project.y)*h/2]);}return{model:c.id,left:Math.min(...points.map(p=>p[0])),right:Math.max(...points.map(p=>p[0])),top:Math.min(...points.map(p=>p[1])),bottom:Math.max(...points.map(p=>p[1]))};}));
        }else{
        const {size,center}=primary,diag=Math.hypot(size.x,size.y);castKey(pace.level>0,center.x,center.y,center.z,diag*.62);contact.frame.set(w,h);if(shadowOf!==car){shadowOf=car;contact.update(trainRoot,primary.geometry.boundingBox);}
        const span=Math.max(diag/2/aspect,diag*Math.sin(elevation)/2+size.z*Math.cos(elevation)/2)*1.12;
        // 平移：焦點限在車身底面再往外半個畫面高（這個縮放下），車身最近的一點還在畫面裡。
        const margin=.5*span/zoom;base=[center.x,center.y];box=[center.x-size.x/2-margin,center.y-size.y/2-margin,center.x+size.x/2+margin,center.y+size.y/2+margin];u=2*span/(zoom*rect.height);
        focus.set(Math.max(box[0],Math.min(box[2],center.x+pan[0])),Math.max(box[1],Math.min(box[3],center.y+pan[1])),center.z);
        Object.assign(camera,{left:-span*aspect,right:span*aspect,top:span,bottom:-span});camera.updateProjectionMatrix();camera.position.set(focus.x+50*Math.cos(elevation)*Math.cos(angle),focus.y+50*Math.cos(elevation)*Math.sin(angle),focus.z+50*Math.sin(elevation));camera.lookAt(focus);target.dataset.carCount='1';target.dataset.projection='orthographic';
        }
      }
      // 玻璃單獨使用環境反射強度；只依賴 scene.environment 時，Three 會改用場景的統一強度。
      for(const a of new Set(onScene?consist.cars.map(c=>c.asset):[primary]))for(const m of [...a.materials,...a.lockedMaterials])if(m.name==='glass'||m.name==='glass:locked'){
        if(m.envMap!==scene.environment){m.envMap=scene.environment;m.needsUpdate=true;}m.envMapIntensity=onTrack&&m.name==='glass'?3.2:1;
      }
      // 燈串：近看與環形是攝影棚的亮度，海岸行旅照時段；沒入庫掛的是灰階材質，不會亮。festive＝這一幀有燈在跑，舞台要一直重畫。
      this.festive=lightFestoon(onScene?consist.cars.map(c=>c.body):[car],onTrack?options.period||'day':'studio',options.lights!==false);
      // 海岸的遠景只有天空與海，暗部只算得到列車與近岸。
      const calls=timed(pace,0,()=>{renderer.render(scene,view);const {calls}=renderer.info.render;if(pace.level>1)shade.draw(scene,view,w,h,{unit:onScene?1:primary.size.y/1.25,strength:onTrack&&options.period==='night'?.6:1});return calls;});
      const ctx=target.getContext('2d');ctx.clearRect(0,0,w,h);ctx.drawImage(renderer.domElement,0,0);
      target.dataset.rendered=id;target.dataset.appearance='blender-original';target.dataset.lock=row.owned?'off':'grey';target.dataset.vertices=String(primary.geometry.attributes.position.count);
      target.dataset.mode=onLoop?'loop':onTrack?'track':'model';target.dataset.yaw=String(angle);target.dataset.zoom=String(zoom);target.dataset.elevation=String(elevation);target.dataset.drawCalls=String(calls);target.dataset.effects=String(pace.level);
      this.view={key:target.dataset.mode,u,zoom,base,box,baseAt,pan:[focus.x-base[0],focus.y-base[1]]};
      Object.assign(target.dataset,{focus:JSON.stringify([focus.x,focus.y,focus.z]),probe:probe(view,[focus.x,focus.y,focus.z],rect),pan:JSON.stringify(this.view.pan)});
      return true;
    },
    festive:false,
    // 減少動態效果：燈串停在同一個亮度不閃。clock 給量測與截圖釘住時間（秒）。
    festoon({still,clock}={}){if(still!==undefined)setFestoonStill(still);if(clock!==undefined)setFestoonClock(clock===null?null:()=>clock);},
    // 車庫關掉時不丟 context：留著環境光、已編好的 shader 與目前這款車，重開才不用冷啟動（A54 冷啟動約 0.4 秒，舞台先空白再出車）。
    // 場景、海岸、環形與編組佔記憶體，先放掉；重開一律從近看開始，用得到再載。
    trim(){if(disposed)return;revision++;abort?.abort();dropDiorama();loadKey='';
      if(consist){dressedConsist?.o.dispose();dressedConsist=null;scene.remove(consist.root);consist.dispose();consist=null;}
      if(coast){scene.remove(coast.group);coast.dispose();coast=null;}if(loop){scene.remove(loop.group);loop.dispose();loop=null;}
      coastalReflection?.dispose();coastalReflection=null;reflectedTheme=undefined;scene.environment=environment.texture;scene.fog=null;
      renderer.setSize(1,1,false);},
    dispose(){disposed=true;revision++;abort?.abort();clear();coast?.dispose();loop?.dispose();coastalReflection?.dispose();environment.dispose();shade.dispose();contact.dispose();key.shadow.map?.dispose();renderer.dispose();renderer.forceContextLoss();}
  };
}
