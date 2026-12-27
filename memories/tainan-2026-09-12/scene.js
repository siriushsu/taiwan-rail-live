// 場景：光線、材質、街廓的遠近分級、夜間燈光。太陽位置照台南當天的日期與重播時刻計算；夜間亮度為了看得清楚調亮過，不是實測照度。
import {decodeCity,readTile,buildTile,facades,Z} from './city.js';
import {buildRailway,RAIL_Z} from './railway.js';
export {RAIL_Z};
const QUANT=.01,RAD=Math.PI/180,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),step=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
// 太陽的方位（東為 0、北為 90°，同頁面座標）與仰角，單位弧度。NOAA 簡式，誤差在 1° 內。
export function sunAt(date,sec,[lon,lat]){const [y,m,d]=date.split('-').map(Number),day=(Date.UTC(y,m-1,d)-Date.UTC(y,0,0))/864e5,g=2*Math.PI/365*(day-1+(sec/3600-12)/24),eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g);
 const ha=((sec/60+eq+4*lon-480)/4-180)*RAD,f=lat*RAD,east=-Math.cos(dec)*Math.sin(ha),north=Math.sin(dec)*Math.cos(f)-Math.cos(dec)*Math.sin(f)*Math.cos(ha),up=Math.sin(f)*Math.sin(dec)+Math.cos(f)*Math.cos(dec)*Math.cos(ha);return{altitude:Math.asin(clamp(up,-1,1)),azimuth:Math.atan2(north,east)};}
const LIT=[[0,.34],[1,.2],[3,.1],[5,.14],[6,.24],[17,.3],[18.5,.52],[20,.66],[22,.58],[23,.46],[24,.34]],SHOP=[[0,.14],[5,.1],[6,.2],[16,.8],[18,1],[21,.96],[22,.72],[23,.4],[24,.14]];
const curve=(c,h)=>{let i=1;while(i<c.length-1&&c[i][0]<h)i++;const [a,b]=[c[i-1],c[i]];return a[1]+(b[1]-a[1])*clamp((h-a[0])/(b[0]-a[0]));};
export async function createScene(THREE,{renderer,scene,camera,data,world,bytes,json}){
 const model=await json('city/model.json'),raw=await bytes('city/city.bin'),tiles=decodeCity(raw,model),aniso=Math.min(8,renderer.capabilities.getMaxAnisotropy());
 renderer.toneMapping=THREE.NeutralToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
 const U={night:{value:0},lit:{value:0},shop:{value:0},far:{value:0},head:{value:new THREE.Vector3()},tail:{value:new THREE.Vector3()},cut:{value:new THREE.Vector2(1,0)}};
 // ── 材質：頂點色（sRGB）＋第四欄；外牆另外疊貼圖與亮燈的窗
 const patch=(m,fragment)=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,{uNight:U.night,uLit:U.lit,uShop:U.shop});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 tint;varying vec4 vTint;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTint=tint;');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vTint;uniform float uNight,uLit,uShop;').replace('#include <color_fragment>','vec3 tinted=pow(vTint.rgb,vec3(2.2));diffuseColor.rgb*=tinted;').replace('#include <roughnessmap_fragment>',fragment[0]).replace('#include <emissivemap_fragment>',fragment[1]);};m.customProgramCacheKey=()=>'tainan-'+fragment.join('');return m;};
 const solid=patch(new THREE.MeshStandardMaterial(),['float roughnessFactor=mix(.96,.3,min(vTint.a,.9));','if(vTint.a>.97)totalEmissiveRadiance+=tinted*uNight*1.5;']);
 // 街廓整塊一個網格、一個材質：facade 屬性＝(u,v,外牆種類)，種類 -1 是素面（地面、屋頂、樹、車）
 const sheet=facades(THREE,aniso),city=new THREE.MeshStandardMaterial();city.onBeforeCompile=s=>{Object.assign(s.uniforms,{uNight:U.night,uLit:U.lit,uShop:U.shop,uFacade:{value:sheet.map},uGlow:{value:sheet.glow},uHead:U.head,uTail:U.tail,uCut:U.cut});
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 tint,facade;varying vec4 vTint;varying vec3 vWall;varying float vUp;').replace('#include <begin_vertex>','#include <begin_vertex>\nvTint=tint;vWall=vec3(facade.xy/2048.,facade.z);vUp=position.z*'+QUANT.toFixed(3)+';');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vTint;varying vec3 vWall;uniform float uNight,uLit,uShop;uniform sampler2DArray uFacade,uGlow;varying float vUp;uniform vec3 uHead,uTail;uniform vec2 uCut;')
   // 跟車時，擋在鏡頭與列車之間的房子與樹改成網點半透（留兩成），看得到車也看得出有樓
   .replace('#include <clipping_planes_fragment>',`#ifdef CUTAWAY
    if(vUp>2.2){vec2 e=uTail.xy-uHead.xy;float t=clamp(dot(gl_FragCoord.xy-uHead.xy,e)/max(dot(e,e),1.),0.,1.);vec3 near=mix(uHead,uTail,t);float d=length(gl_FragCoord.xy-near.xy)/uCut.x;if(gl_FragCoord.z<near.z-uCut.y&&d<1.){vec2 p=mod(floor(gl_FragCoord.xy),4.);float g=mod(p.x*2.+p.y*3.+floor(p.y*.5)+floor(p.x*.5)*5.,8.)/8.;if(g>=mix(.2,1.,smoothstep(.72,1.,d)))discard;}}
    #endif`)
   .replace('#include <color_fragment>','vec3 tinted=pow(vTint.rgb,vec3(2.2));bool wall=vWall.z>-.5;vec3 at=vec3(vWall.xy,floor(vWall.z+.5));vec2 dx=dFdx(vWall.xy),dy=dFdy(vWall.xy);diffuseColor.rgb*=tinted;if(wall)diffuseColor.rgb*=textureGrad(uFacade,at,dx,dy).rgb;')
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=wall?.9:mix(.96,.3,min(vTint.a,.9));')
   // 遠看時一格像素蓋住好幾扇窗，逐窗的開關已經平均掉，改用整體亮燈比例
   .replace('#include <emissivemap_fragment>',`if(uNight>.001){if(!wall){if(vTint.a>.97)totalEmissiveRadiance+=tinted*uNight*1.5;}else{vec4 lamp=textureGrad(uGlow,at,dx,dy);bool shine=min(lamp.r,min(lamp.g,lamp.b))>.996;float blur=smoothstep(3.6,5.4,log2(max(length(dx),length(dy))*512.+.0001));
    float on=shine?smoothstep(-.03,.03,uShop*.66-vTint.a):mix(clamp((uLit+(vTint.a-.5)*.5-lamp.a)*7.,0.,1.),uLit*(.35+vTint.a),blur);totalEmissiveRadiance+=(shine?tinted*.85:pow(lamp.rgb,vec3(2.2))*.95)*on*uNight;}}`);};city.customProgramCacheKey=()=>'tainan-city';
 // 列車：沿用原網格的逐頂點顏色與光澤；光澤高又偏暗的面是車窗，入夜從側面透出車內燈光
 const trainMaterial=new THREE.MeshStandardMaterial({side:THREE.DoubleSide});trainMaterial.onBeforeCompile=s=>{Object.assign(s.uniforms,{uNight:U.night});s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 color;attribute float gloss;varying vec4 vPaint;varying vec3 vCar;varying float vSide;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPaint=vec4(color,gloss);vCar=position;vSide=abs(normal.y);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vPaint;varying vec3 vCar;varying float vSide;uniform float uNight;').replace('#include <color_fragment>','vec3 paint=pow(vPaint.rgb,vec3(2.2));diffuseColor.rgb*=paint;').replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(.72,.16,vPaint.a);')
   .replace('#include <emissivemap_fragment>','float bright=max(vPaint.r,max(vPaint.g,vPaint.b));if(vPaint.a>.75&&bright<.42&&vSide>.6){float bay=abs(fract(vCar.x/1.85)-.5);totalEmissiveRadiance+=vec3(1.,.86,.62)*uNight*1.15*(bright<.13?smoothstep(.47,.42,bay)*step(1.55,vCar.z)*step(vCar.z,2.75):1.);}else if(vPaint.a>.75&&bright>.85)totalEmissiveRadiance+=paint*uNight*1.8;');};
 // ── 地面上的光斑：路燈、店面、月台、車窗。加法混色，只在天黑後畫
 const glowMaterial=new THREE.ShaderMaterial({uniforms:{uNight:U.night,uShop:U.shop,uFar:U.far},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,side:THREE.DoubleSide,vertexShader:'attribute vec2 kind;varying vec2 q,k;void main(){q=uv;k=kind;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 q,k;uniform float uNight,uShop,uFar;void main(){float r=clamp(1.-length(q),0.,1.);r*=r;float on=k.y<0.?1.:step(k.y,uShop*.66);vec3 c=k.y<-2.5?vec3(1.,.9,.68):k.y<-1.5?vec3(.86,.9,.82):k.y<0.?vec3(1.,.8,.52):vec3(1.,.76,.46);gl_FragColor=vec4(c*r*k.x*on*uNight*(.5+uFar),1.);}'});
 const glowMesh=(list,name)=>{if(!list.length)return null;const g=new THREE.BufferGeometry(),n=list.length,P=new Float32Array(n*12),Q=new Float32Array(n*8),K=new Float32Array(n*8),I=[];list.forEach(([x,y,rx,ry,a,power,kind,z],i)=>{const c=Math.cos(a),s=Math.sin(a),h=z??(kind===-2?1.29:kind===-1?Z.block+.05:Z.walk+.03);[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([u,v],j)=>{P.set([x+u*rx*c-v*ry*s,y+u*rx*s+v*ry*c,h],(i*4+j)*3);Q.set([u,v],(i*4+j)*2);K.set([power,kind],(i*4+j)*2);});I.push(i*4,i*4+1,i*4+2,i*4,i*4+2,i*4+3);});
  g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('uv',new THREE.BufferAttribute(Q,2));g.setAttribute('kind',new THREE.BufferAttribute(K,2));g.setIndex(I);g.computeBoundingSphere();const m=new THREE.Mesh(g,glowMaterial);m.name=name;m.renderOrder=3;glows.push(m);return m;},glows=[];
 // ── 鐵路
 const rail=buildRailway(THREE,{data,world,model,solidMaterial:solid,anisotropy:aniso});scene.add(rail.group);{const m=glowMesh(rail.glow,'glow-rail');if(m)scene.add(m);}
 // ── 街廓
 const cuts=model.underpasses.map(c=>(x,y)=>{const dx=x-c.c[0],dy=y-c.c[1],u=dx*c.ax+dy*c.ay,v=-dx*c.ay+dy*c.ax;return u>-c.LW-1.5&&u<c.LE+1.5&&v>c.o0-1.5&&v<c.o1+1.5;});
 const options={unit:model.unitM,tileM:model.tileM,plain:sheet.plain,shine:sheet.shine,inCut:(x,y)=>cuts.some(f=>f(x,y)),open:(x,y)=>rail.stationBox(x,y)||model.crossings.some(c=>Math.hypot(x-c.x,y-c.y)<c.w/2+14)};
 const items=tiles.map(t=>({t,far:null,near:null,used:0})),stats={farBuilt:0,nearBuilt:0,farMs:0,nearMs:0};
 function build(it,near){const t0=performance.now(),group=new THREE.Group(),out=buildTile(THREE,it.t,near,options);group.position.set(it.t.x,it.t.y,0);const add=(s,m)=>{const g=s.geometry(THREE,QUANT);if(!g)return;const mesh=new THREE.Mesh(g,m);mesh.scale.setScalar(QUANT);mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);};add(out.solid,city);
  const D=it.t.read,glow=near?out.glow:[...D.lamps.map(l=>[l.x+Math.cos(l.a)*3.2,l.y+Math.sin(l.a)*3.2,10,9,l.a,1,-1]),...D.poles.map(l=>[l.x+Math.cos(l.a)*1.7,l.y+Math.sin(l.a)*1.7,6.5,6,l.a,.6,-1])],m=glowMesh(glow,'glow');if(m)group.add(m);if(!near)it.t.read=null;
  group.updateMatrixWorld(true);group.traverse(o=>{o.matrixAutoUpdate=false;});scene.add(group);it[near?'near':'far']=group;stats[near?'nearBuilt':'farBuilt']++;stats[near?'nearMs':'farMs']+=performance.now()-t0;}
 function drop(it){it.near.traverse(o=>{if(!o.isMesh)return;o.geometry.dispose();const i=glows.indexOf(o);if(i>=0)glows.splice(i,1);});scene.remove(it.near);it.near=null;it.t.read=null;}
 // ── 光
 const hemi=new THREE.HemisphereLight(0xffffff,0x9a9484,1.6),sun=new THREE.DirectionalLight(0xffffff,3);scene.add(hemi,sun,sun.target);sun.castShadow=true;const small=Math.min(innerWidth,innerHeight)<600;sun.shadow.mapSize.setScalar(small?1536:2560);sun.shadow.bias=-.0006;sun.shadow.normalBias=.12;sun.shadow.radius=2.2;
 const C=(...v)=>new THREE.Color(...v),SKY={day:C('#dfe7e8'),dusk:C('#d9b79c'),night:C('#1b2434')},tmp=C(),v3=new THREE.Vector3(),q=new THREE.Quaternion(),lookM=new THREE.Matrix4(),UP=new THREE.Vector3(0,0,1),ZERO=new THREE.Vector3();
 const stationMaterials=[],light={altitude:0,night:0};
 function lighting(sec){const s=sunAt(data.date,sec,data.origin),alt=s.altitude/RAD,day=step(-10,8,alt),low=step(-9,1,alt)*(1-step(4,22,alt)),night=1-step(-6,2,alt),h=sec/3600;light.altitude=alt;light.night=night;U.night.value=night;U.lit.value=curve(LIT,h);U.shop.value=curve(SHOP,h);
  // 白天是太陽；天黑後換成固定方位的微弱冷光，留住屋頂與街道的形體
  const a=alt>-1?s.azimuth:2.2,e=alt>-1?Math.max(s.altitude,9*RAD):50*RAD;v3.set(Math.cos(a)*Math.cos(e),Math.sin(a)*Math.cos(e),Math.sin(e));sun.userData.dir=v3.clone();
  sun.color.set('#fff2dc').lerp(tmp.set('#ff9d5c'),low*.75);sun.intensity=2.35*step(-1,14,alt);if(alt<=-1){sun.color.set('#8fa9d6');sun.intensity=.95*night;}
  hemi.color.set('#a3b2d2').lerp(tmp.set('#eef4ff'),day);hemi.groundColor.set('#5a6072').lerp(tmp.set('#cfc6b4'),day);hemi.intensity=1.5+.95*day;
  const sky=tmp.copy(SKY.night).lerp(SKY.day,day).lerp(SKY.dusk,low*.55);renderer.setClearColor(sky);for(const m of glows)m.visible=night>.02;for(const m of stationMaterials)m.emissiveIntensity=night*.2;for(const m of rail.signs)m.emissiveIntensity=night*.9;}
 // 陰影只罩住畫面看得到的範圍，對齊影子貼圖的格子，跟車時影子邊緣才不會抖
 let shadowKey='',tick=0;
 function shadows(target,span,tilt,aspect){const on=1-step(900,1300,span);sun.castShadow=on>0;if(!on)return;sun.shadow.intensity=on*(light.night>.5?.5:.8);const R=Math.min(900,Math.hypot(span*aspect,span/Math.max(.35,Math.sin(tilt)))/2+30),dir=sun.userData.dir;lookM.lookAt(dir,ZERO,UP);q.setFromRotationMatrix(lookM);const texel=2*R/sun.shadow.mapSize.x,inv=q.clone().invert(),p=v3.copy(target).applyQuaternion(inv);p.x=Math.round(p.x/texel)*texel;p.y=Math.round(p.y/texel)*texel;p.applyQuaternion(q);sun.target.position.copy(p);sun.position.copy(p).addScaledVector(dir,1200);sun.updateMatrixWorld();sun.target.updateMatrixWorld();
  const c=sun.shadow.camera,k=R.toFixed(1);if(c.userData.k!==k){c.userData.k=k;c.left=c.bottom=-R;c.right=c.top=R;c.near=1200-R*1.6-150;c.far=1200+R*1.6+60;c.near=Math.max(1,c.near);c.updateProjectionMatrix();}
  const key=[p.x,p.y,k,dir.x,dir.y,stats.nearBuilt,stats.farBuilt].join();if(key!==shadowKey||tick++%2===0){shadowKey=key;renderer.shadowMap.needsUpdate=true;}}
 // ── 列車的車窗光與頭燈（貼地的光斑）
 const LIGHTS=160,trainGlow=glowMesh(Array.from({length:LIGHTS},()=>[0,0,0,0,0,0,-3,0]),'glow-trains');trainGlow.frustumCulled=false;scene.add(trainGlow);
 function trainLights(trains){if(!trainGlow.visible)return;const P=trainGlow.geometry.attributes.position,K=trainGlow.geometry.attributes.kind;let n=0;const put=(x,y,a,rx,ry,power)=>{if(n>=LIGHTS)return;const c=Math.cos(a),s=Math.sin(a);[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([u,v],j)=>{P.setXYZ(n*4+j,x+u*rx*c-v*ry*s,y+u*rx*s+v*ry*c,RAIL_Z+.02);K.setXY(n*4+j,power,-3);});n++;};
  for(const t of trains){const c=t.cars;for(const m of c)put(m.position.x,m.position.y,m.rotation.z,13,6.2,.95);const a=c[0],b=c[1]||a,h=b===a?a.rotation.z:Math.atan2(a.position.y-b.position.y,a.position.x-b.position.x);put(a.position.x+Math.cos(h)*30,a.position.y+Math.sin(h)*30,h,24,3.6,1.5);}
  trainGlow.geometry.setDrawRange(0,n*6);P.needsUpdate=K.needsUpdate=true;}
 function cutaway(focus,height,mpp){const on=!!focus;if(on!==!!city.defines?.CUTAWAY){city.defines=on?{CUTAWAY:1}:{};city.needsUpdate=true;}if(!on)return;const k=renderer.getPixelRatio(),w=renderer.domElement.width,h=renderer.domElement.height,c=focus.cars;for(const [u,car] of [[U.head,c[0]],[U.tail,c.at(-1)]]){v3.copy(car.position);v3.z+=2;v3.project(camera);u.value.set((v3.x*.5+.5)*w,(v3.y*.5+.5)*h,v3.z*.5+.5);}U.cut.value.set(Math.max(26*k,11/mpp*k),7/(camera.far-camera.near));}
 // ── 每幀：決定哪些街廓用近景級，缺的分批建（每幀最多約 budget 毫秒）
 let nearMode=false,frame=0,lastSec=-1e9;const NEAR_ON=430,NEAR_OFF=500,KEEP=small?14:26;
 // 裝置跑不動時降解析度：一秒內大半的畫格超過 1/24 秒，就把像素倍率降半級，最低 1 倍；只降不升，免得來回跳
 let frames=0,slow=0;function guard(dt){if(dt<=0)return;frames++;if(dt>.042)slow++;if(frames<40)return;const k=renderer.getPixelRatio();if(slow>26&&k>1)renderer.setPixelRatio(Math.max(1,k-.5));frames=slow=0;}
 function update({sec,dt,target,span,tilt,azimuth,width,height,trains,focus=null,budget=7}){guard(dt);frame++;const aspect=width/Math.max(1,height),mpp=span/Math.max(1,height);if(Math.abs(sec-lastSec)>=20||lastSec<0){lastSec=sec;lighting(sec);}
  nearMode=span<(nearMode?NEAR_OFF:NEAR_ON);const cx=Math.cos(azimuth),cy=Math.sin(azimuth),hw=span*aspect/2+210,hf=span/2/Math.sin(tilt)+Math.min(500,40/Math.tan(tilt))+210,want=[];
  for(const it of items){const dx=it.t.x-target.x,dy=it.t.y-target.y,f=Math.abs(dx*cx+dy*cy),r=Math.abs(-dx*cy+dy*cx),seen=f<hf&&r<hw;it.d=Math.hypot(dx,dy);if(seen)it.used=frame;if(seen&&nearMode&&!it.near)want.push([it,true]);if(!it.far&&(!seen||!nearMode||!it.near))want.push([it,false]);it.near&&(it.near.visible=nearMode&&seen);if(it.far)it.far.visible=seen&&!(nearMode&&it.near);}
  want.sort((a,b)=>(b[0].used===frame)-(a[0].used===frame)||a[0].d-b[0].d);const t0=performance.now();for(const [it,near] of want){if(performance.now()-t0>budget)break;build(it,near);if(near){it.near.visible=true;if(it.far)it.far.visible=false;}else it.far.visible=it.used===frame&&!(nearMode&&it.near);for(const m of glows)m.visible=light.night>.02;}
  const kept=items.filter(it=>it.near);if(kept.length>KEEP)for(const it of kept.filter(it=>it.used!==frame).sort((a,b)=>a.used-b.used).slice(0,kept.length-KEEP))drop(it);
  U.far.value=Math.min(1.1,mpp*.32);rail.near.visible=mpp<.36;rail.crowd.visible=mpp<.5;const o=clamp((1.1-mpp)/.8)*.75;rail.wire.material.opacity=o;rail.wire.visible=o>.02;
  rail.updateCrossings(trains.flatMap(t=>[t.cars[0],t.cars[t.cars.length>>1],t.cars.at(-1)].map(c=>[c.position.x,c.position.y])),dt,sec);trainLights(trains);cutaway(focus,height,mpp);shadows(target,span,tilt,aspect);return want.length;}
 // 站房與施工外罩夜間打光：照各材質自己的顏色微微發亮
 const floodlight=materials=>{for(const m of materials){if(m.transparent)continue;m.emissive.copy(m.color).multiply(tmp.set('#ffd9a4'));m.emissiveIntensity=0;stationMaterials.push(m);}};
 return{update,trainMaterial,floodlight,rail,model,tiles:items,stats,light,uniforms:U,sun,ready:()=>items.every(it=>it.far||it.near)};}
