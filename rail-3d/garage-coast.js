// 頭城海岸風景示意。天空、島、海、陸地與軌道全部經同一個世界座標及相機投影。
import * as THREE from './vendor/three.module.js';
import {glazeCabin} from './garage-finish.js';
import {bushGeometry,skyward,tuftGeometry} from './garage-clutter.js';
const THEMES={
 sunrise:{top:'#596f9c',horizon:'#f6c8a4',sea:'#306b88',shallow:'#5da3ac',sun:'#ffe2b1',light:'#ffdbc0',ambient:'#adc1df',power:2.0,night:0,sunZ:.045},
 day:{top:'#4193d0',horizon:'#c4e3ee',sea:'#125e89',shallow:'#369caa',sun:'#fff5db',light:'#fff4de',ambient:'#cee4f4',power:2.6,night:0,sunZ:.48},
 sunset:{top:'#626b97',horizon:'#edb3a0',sea:'#445b80',shallow:'#80989f',sun:'#facfae',light:'#f5c0a4',ambient:'#b8b6ce',power:1.6,night:0,sunZ:-.24},
 night:{top:'#040b1c',horizon:'#31465f',sea:'#0c243d',shallow:'#23505e',sun:'#d2e7ed',light:'#b1c8e7',ambient:'#607995',power:.85,night:1,sunZ:.13}
};
const wrap=(x,m)=>((x%m)+m)%m;
const noiseGLSL=`
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// 格點先折回 ±512 格再算 hash：sin 的參數跟著行駛距離變大，GPU 算不準，跑約 2 km 道碴紋路就平掉（Mali 約 100 m）。
// ±512 格內亂數不變；紋路每 1024 格重複（道碴 15.8 m，看不出來）。同 App 的 coastLatticeHash。
float latticeHash(vec2 i){return hash(i-1024.*floor(i/1024.+.5));}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(latticeHash(i),latticeHash(i+vec2(1.,0.)),f.x),mix(latticeHash(i+vec2(0.,1.)),latticeHash(i+1.),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.03)*.27+noise(p*4.07)*.13+noise(p*8.11)*.05;}
`;
const shoreGLSL=`float shoreAt(float x){return 20.+sin(x*.055)*.65+sin(x*.17)*.22;}`;
// 車燈照地，同 App 的 coastTrainSpill：cabin＝車窗暖光、編組兩端 x、灑地強度；beam＝車頭端 x、行進方向、強度。回傳線性照度，只照貼地的東西。
const spillGLSL=`vec3 coastTrainSpill(vec3 p,vec4 cabin,vec4 beam){float ground=1.-smoothstep(.3,.7,p.z),side=abs(p.y)-.62;
 float along=smoothstep(cabin.y-.3,cabin.y+1.5,p.x)*(1.-smoothstep(cabin.z-1.5,cabin.z+.3,p.x));
 float windows=cabin.x*cabin.w*along*smoothstep(0.,.3,side)*exp(-max(side,0.)*1.2);
 float ahead=(p.x-beam.x)*beam.y,width=.7+max(ahead,0.)*.28;
 float pool=beam.z*smoothstep(0.,.5,ahead)*exp(-max(ahead,0.)*.16)*(1.-smoothstep(width*.55,width,abs(p.y)));
 return ground*(vec3(1.,.76,.46)*windows+vec3(1.,.92,.78)*pool);}`;
// lampTail.w＝1：尾端有 taillamp（尾燈鏡片），亮的是尾燈、頭燈燈體不亮；0：沒有尾燈鏡片的車退回頭燈燈體亮紅光。
const lampGLSL='outgoingLight+=vec3(1.,.91,.68)*5.*lampHead.z*step(lampHead.x,lightWorld.x)*step(lightWorld.x,lampHead.y)+vec3(1.,.05,.02)*2.5*lampTail.z*(1.-lampTail.w)*step(lampTail.x,lightWorld.x)*step(lightWorld.x,lampTail.y);';
const tailGLSL='outgoingLight+=vec3(1.,.05,.02)*2.5*lampTail.z*lampTail.w*step(lampTail.x,lightWorld.x)*step(lightWorld.x,lampTail.y);';
// 車內燈在天花板：窗上緣亮、下緣（座椅背）暗；兩端駕駛室不亮。顏色、強度、下緣同 App（11-02 改暖、改柔）。
const cabinGLSL='\n#ifdef GARAGE_CABIN\nvec3 inside=mix(vec3(1.),cabinView.rgb*1.5+.18,cabinView.w);\n#else\nvec3 inside=vec3(1.);\n#endif\noutgoingLight+=inside*vec3(1.,.8,.52)*cabin.x*mix(.3,1.,smoothstep(.55,1.25,lightWorld.z))*smoothstep(cabin.y+.35,cabin.y+.8,lightWorld.x)*(1.-smoothstep(cabin.z-.8,cabin.z-.35,lightWorld.x));';
const groundGLSL='outgoingLight+=material.diffuseColor*coastTrainSpill(lightWorld,cabin,beam)/PI;';
// 在 PBR 材質加世界座標，色調映射前把車燈光加進 outgoingLight（同 App 在 ACES 前加色）。燈關著時 uniform 全 0，畫面不變。
// 快取鍵接上原本的鍵：道床已有 onBeforeCompile，不分開的話鋼軌會拿到道床的程式。
// framed：車庫場景的車（createTrainLamps）改用 uniforms.lampFrame（車模 → 直線編組座標）取代 modelMatrix，同 App 的 lightFrame。
function addLight(m,uniforms,code,framed=false){const before=m.onBeforeCompile,key=m.customProgramCacheKey()+'|'+code+(framed?'|framed':'');
 m.customProgramCacheKey=()=>key;m.onBeforeCompile=(s,r)=>{before.call(m,s,r);Object.assign(s.uniforms,uniforms);
  s.vertexShader='varying vec3 lightWorld;\n'+(framed?'uniform mat4 lampFrame;\n':'')+s.vertexShader.replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvec4 lightPos=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlightPos=instanceMatrix*lightPos;\n#endif\nlightWorld=('+(framed?'lampFrame':'modelMatrix')+'*lightPos).xyz;');
  s.fragmentShader=`varying vec3 lightWorld;uniform vec4 ${Object.keys(uniforms).filter(k=>k!=='lampFrame').join(',')};\n${spillGLSL}\n`+s.fragmentShader.replace('#include <opaque_fragment>',code+'\n#include <opaque_fragment>');};
 m.needsUpdate=true;return m;}
// 車模 lamp（頭燈）或 taillamp（尾燈）材質的燈體（模型座標）：0.25 m 格子分群、相鄰 26 格算同一盞，同 App 的 lampBlobs。
const blobCache=new WeakMap();
function lampBlobs(asset,name='lamp'){
 const byName=blobCache.get(asset)||{};blobCache.set(asset,byName);let blobs=byName[name];if(blobs)return blobs;blobs=[];
 const g=asset.geometry,pos=g.attributes.position,index=g.index,cells=new Map();
 for(const group of g.groups)if(asset.materials[group.materialIndex]?.name===name)for(let k=group.start;k<group.start+group.count;k++){
  const p=new THREE.Vector3().fromBufferAttribute(pos,index?index.getX(k):k),cell=[p.x,p.y,p.z].map(v=>Math.floor(v/.25)),key=cell.join(),box=cells.get(key);
  if(box)box.expandByPoint(p);else cells.set(key,Object.assign(new THREE.Box3(p.clone(),p.clone()),{cell}));
 }
 while(cells.size){const [seed,first]=cells.entries().next().value;cells.delete(seed);const stack=[first],box=first.clone();
  while(stack.length){const [x,y,z]=stack.pop().cell;for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){const key=[x+dx,y+dy,z+dz].join(),next=cells.get(key);if(!next)continue;cells.delete(key);stack.push(next);box.union(next);}}
  blobs.push({center:box.getCenter(new THREE.Vector3()),size:box.getSize(new THREE.Vector3())});
 }
 byName[name]=blobs;return blobs;
}
// 各時段的車燈強度（燈體、光暈、車窗、車窗灑地、頭燈照地），同 App 的 lampStrength（海岸行旅與車庫場景共用）；白天只有燈體微亮。
const LIGHTS={sunrise:[.6,.45,0,0,.3],day:[.3,0,0,0,0],sunset:[1,1,0,0,.7],night:[1,1,1,1,1]},MAX_HALOS=32;
// 車燈光暈：面向鏡頭的方片（半徑是世界公尺），中心偏白、外圈是燈色，加法混色、不寫深度，同 App 的 glow_fs；輸出不轉色彩空間，跟 App 一樣直接疊在畫面上。
function createHalos(){
 const plane=new THREE.PlaneGeometry(2,2),geometry=new THREE.InstancedBufferGeometry().copy(plane);plane.dispose();
 const at=new THREE.InstancedBufferAttribute(new Float32Array(MAX_HALOS*4),4),tint=new THREE.InstancedBufferAttribute(new Float32Array(MAX_HALOS*4),4);
 geometry.setAttribute('halo',at);geometry.setAttribute('tint',tint);geometry.instanceCount=0;
 const mesh=new THREE.Mesh(geometry,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  vertexShader:'attribute vec4 halo,tint;varying vec2 v;varying vec4 c;void main(){v=position.xy;c=tint;vec3 right=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);gl_Position=projectionMatrix*viewMatrix*vec4(halo.xyz+(right*position.x+up*position.y)*halo.w,1.);}',
  fragmentShader:'varying vec2 v;varying vec4 c;void main(){float r=length(v),glow=(exp(-r*r*9.)*.9+exp(-r*4.)*.25)*(1.-smoothstep(.8,1.,r)),core=1.-smoothstep(.03,.12,r);gl_FragColor=vec4(mix(c.rgb,vec3(1.,.99,.94),core*.85),min(1.,(glow+core*.8)*c.w));}'}));
 mesh.frustumCulled=false;mesh.renderOrder=1;mesh.visible=false;let n=0,limit=Infinity;
 // clip(x)：世界 |x| 超過 x 的光暈不加（車庫場景穿越的車在底座邊緣被裁掉，燈也跟著不見）。clear() 之後設。
 return{mesh,clear(){n=0;limit=Infinity;geometry.instanceCount=0;mesh.visible=false;},clip(x){limit=x;},
  add(center,radius,tail,strength){if(n>=MAX_HALOS||Math.abs(center.x)>limit)return;at.setXYZW(n,center.x,center.y,center.z,radius);if(tail)tint.setXYZW(n,1,.16,.06,strength*.8);else tint.setXYZW(n,1,.91,.68,strength);n++;},
  commit(){geometry.instanceCount=n;mesh.visible=n>0;at.needsUpdate=tint.needsUpdate=true;return n;},
  dispose(){geometry.dispose();mesh.material.dispose();}};
}
// 編組一端的頭燈或尾燈，同 App 的 addEndLamps。frame：車模 → 燈座標（燈的範圍在這裡比）；world：燈座標 → 世界（光暈畫的位置，null＝同一個座標）。
// 範圍寫進 target（lampHead／lampTail 的 uniform），光暈加進 halos。回傳這端有沒有燈體：沒有就不亮、不畫光暈（照實車：純客車編組的頭端、推拉客車的兩端全暗）。
const toEye=new THREE.Vector3(),lampAt=new THREE.Vector3();
function endLamps(c,frame,world,endX,tail,[lamp,halo],eye,target,halos){
 const scale=c.car.scale.x;
 const near=name=>lampBlobs(c.asset,name).map(b=>({center:b.center.clone().applyMatrix4(frame),half:b.size.clone().multiplyScalar(.5*scale)})).filter(l=>Math.abs(l.center.x-endX)<c.length*.3);
 // 尾端先找尾燈鏡片（taillamp），有就只亮尾燈；沒有才用頭燈燈體亮紅光。
 const tails=tail?near('taillamp'):[],taillamp=tails.length>0,lamps=taillamp?tails:near('lamp');
 if(!lamps.length)return false;
 const x0=Math.min(...lamps.map(l=>l.center.x-l.half.x))-.03,x1=Math.max(...lamps.map(l=>l.center.x+l.half.x))+.03;
 target.value.set(x0,x1,lamp*(tail?.8:1),taillamp?1:0);
 if(halo>0)for(const l of lamps){const p=world?lampAt.copy(l.center).applyMatrix4(world):l.center;
  // 光暈往鏡頭拉近半個車寬：投影位置不變，只是不被車身側面擋住。
  halos.add(toEye.subVectors(eye,p).normalize().multiplyScalar(.75).add(p),Math.min(1.3,Math.max(.9,Math.max(l.half.y,l.half.z)*4))*(tail?.6:1),tail,halo);
 }
 return true;
}
// 車窗暖光的 x 範圍（燈座標），同 App 的 cabinRange：只涵蓋有客室的車（c.cabin；機車、動力車沒有）。sign 是車的 offset 到燈座標的正負。
// 編組端是機車時範圍收到客車那端再往外 .35，抵掉 cabinGLSL 為避開駕駛室留的漸暗（客車端窗照常亮、機車全暗）；整列都沒有客室就回 null。
function cabinRange(consist,sign){
 const spans=consist.cars.filter(c=>c.cabin).map(c=>[sign*c.offset-c.length/2,sign*c.offset+c.length/2]);if(!spans.length)return null;
 const half=consist.length/2,low=Math.min(...spans.map(s=>s[0])),high=Math.max(...spans.map(s=>s[1]));
 return[low>.01-half?low-.35:-half,high<half-.01?high+.35:half];
}
// 車庫場景（garage-diorama.js）的車燈，同 App 的 dioramaLights：車身沿路徑彎曲，燈在每節車的直線編組座標裡比（App 的 lightFrame，排法同海岸行旅
// direction −1），光暈畫在這節車實際的位置；頭燈照地改成車頭前方一盞點光，場景與列車都照得到。
// 車模材質跟海岸行旅共用，three 不會逐物件重傳同一份材質的 uniform，所以每節車各複製一份燈、車窗材質，lampFrame 釘在這節車的直線編組位置。
// 要在編組剛建好、還沒 follow 時建；入庫的車每幀先 apply() 換上這份材質，畫之前（matrixWorld 已更新）再 lights()。
export function createTrainLamps(consist,environment,sharedBeam=null){
 const train={lampHead:{value:new THREE.Vector4()},lampTail:{value:new THREE.Vector4()},cabin:{value:new THREE.Vector4()}},code={lamp:lampGLSL,taillamp:tailGLSL,glass:cabinGLSL},clones=[];
 consist.straight(-1);consist.root.updateMatrixWorld(true);
 // 從 litMaterials 複製：有車門的車那幾份是開門位移的複本（garage-doors.js），clone() 不帶 onBeforeCompile，接回去再疊燈；
 // 其餘是車模原本那份，海岸行旅可能已在上面疊過它自己的燈，照舊丟掉。
 const cars=consist.cars.map(c=>{const frame=c.body.matrixWorld.clone();
  const materials=c.litMaterials.map((src,i)=>{if(!code[src.name])return src;const m=src.clone();if(src!==c.asset.materials[i])Object.assign(m,{onBeforeCompile:src.onBeforeCompile,customProgramCacheKey:src.customProgramCacheKey});else glazeCabin(m);if(m.name==='glass')Object.assign(m,{envMap:environment,envMapIntensity:1});clones.push(m);
   return addLight(m,{...train,lampFrame:{value:frame}},code[m.name],true);});
  return{c,frame,inverse:frame.clone().invert(),materials};});
 // 車頭前 1.8 m、軌面上 1 m 的點光（同 App：場景的燈是 9 cd、7 m，這盞亮一點、照遠一點）；一直掛著、白天強度 0，燈數不變就不重編場景的材質。
 const halos=createHalos(),beam=sharedBeam??new THREE.PointLight(new THREE.Color(1,.92,.78),0,9,2),world=new THREE.Matrix4();
 return{halos:halos.mesh,beam,materials:clones,
  apply(){for(const k of cars)k.c.body.material=k.materials;},
  // travel：沿路徑前進 +1、倒退 −1（阿里山折返時列車不掉頭，頭尾燈對調）。on＝false（沒入庫、關燈）就全部關掉。回傳光暈數。
  // clipX：穿越的場景裁切線（世界 x），線外的光暈與照地點光不畫。
  lights(on,period,travel,eye,clipX=Infinity){
   for(const u of Object.values(train))u.value.set(0,0,0,0);halos.clear();halos.clip(clipX);beam.intensity=0;
   if(!on)return 0;
   const strength=LIGHTS[period]||LIGHTS.day,headX=travel*consist.length/2,[head,tail]=travel>0?[cars[0],cars.at(-1)]:[cars.at(-1),cars[0]];
   const toWorld=k=>world.multiplyMatrices(k.c.body.matrixWorld,k.inverse);
   if(endLamps(head.c,head.frame,toWorld(head),headX,false,strength,eye,train.lampHead,halos)&&strength[4]>0){beam.position.set(headX+travel*1.8,0,1.18).applyMatrix4(world);if(Math.abs(beam.position.x)<=clipX)beam.intensity=12*strength[4];}
   endLamps(tail.c,tail.frame,toWorld(tail),-headX,true,strength,eye,train.lampTail,halos);
   const range=cabinRange(consist,1);if(range)train.cabin.value.set(strength[2],range[0],range[1],0);
   return halos.commit();
  },
  dispose(){clones.forEach(m=>m.dispose());halos.dispose();beam.dispose();}};
}
const color=s=>new THREE.Color(s);
// 海岸車窗反射同一時段的天光；PMREM 保留世界 Z 軸朝上，與場景及車體一致。
export function createCoastReflection(renderer,theme){
 const scene=new THREE.Scene(),geometry=new THREE.SphereGeometry(30,32,16);
 const material=new THREE.ShaderMaterial({side:THREE.BackSide,toneMapped:false,uniforms:{
  top:{value:color(theme.top)},horizon:{value:color(theme.horizon)},sea:{value:color(theme.sea)},ground:{value:color(theme.night?'#17271f':'#73815b')},sun:{value:color(theme.sun)},sunDir:{value:new THREE.Vector3(-.24,.96,theme.sunZ).normalize()},night:{value:theme.night}
 },vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
 varying vec3 direction;uniform vec3 top,horizon,sea,ground,sun,sunDir;uniform float night;
 void main(){vec3 d=normalize(direction);float h=max(d.z,0.);vec3 sky=mix(horizon,top,pow(clamp(h,0.,1.),.55));
 float clouds=pow(.5+.5*sin(atan(d.y,d.x)*4.+h*15.),3.)*exp(-pow((h-.28)*5.,2.));
 sky=mix(sky,mix(horizon,vec3(1.),.5),clouds*(1.-night)*.45);
 vec3 land=mix(ground,sea,smoothstep(-.1,.2,d.y));land=mix(land,horizon,exp(d.z*8.)*.25);
 vec3 c=mix(land,sky,smoothstep(-.025,.025,d.z));c+=sun*exp(-length(d-sunDir)*24.)*(night>.5?.12:2.5);
 gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>
 }`});
 const sphere=new THREE.Mesh(geometry,material);scene.add(sphere);const pmrem=new THREE.PMREMGenerator(renderer);
 try{return pmrem.fromScene(scene,.035,.1,100);}finally{geometry.dispose();material.dispose();pmrem.dispose();}
}
export function createCoast(){
 const group=new THREE.Group(),geometries=new Set(),materials=new Set(),instances=[];
 const geometry=g=>(geometries.add(g),g),material=m=>(materials.add(m),m);
 const mesh=(g,m)=>{const o=new THREE.Mesh(geometry(g),material(m));group.add(o);return o;};
 const uniforms={distance:{value:0},time:{value:0},top:{value:color(THEMES.day.top)},horizon:{value:color(THEMES.day.horizon)},deep:{value:color(THEMES.day.sea)},shallow:{value:color(THEMES.day.shallow)},sun:{value:color(THEMES.day.sun)},sunDir:{value:new THREE.Vector3(-.24,.96,.48).normalize()},night:{value:0},
  lampHead:{value:new THREE.Vector4()},lampTail:{value:new THREE.Vector4()},cabin:{value:new THREE.Vector4()},beam:{value:new THREE.Vector4()}};
 const shader=(vertexShader,fragmentShader,extra={})=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,...extra});
 const worldVertex=`varying vec3 world;void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`;
 const finish=`gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>`;
 const sky=mesh(new THREE.SphereGeometry(1400,40,20),shader(worldVertex,`
 varying vec3 world;uniform vec3 top,horizon,sun,sunDir;uniform float night;${noiseGLSL}
 void main(){vec3 d=normalize(world-cameraPosition);float h=max(0.,d.z);vec3 c=mix(horizon,top,pow(clamp(h*1.6,0.,1.),.52));
 float a=length(d-sunDir);c+=sun*exp(-a*16.)*(night>.5?.08:.25);c=mix(c,sun,(1.-smoothstep(.008,.012,a)));
 vec2 uv=vec2(atan(d.x,d.y),asin(d.z));
 if(night>.5){vec2 grid=uv*vec2(110.,85.);vec2 cell=floor(grid),f=fract(grid)-.5;float star=(1.-smoothstep(.035,.16,length(f))) * step(.985,hash(cell));c+=vec3(.8,.86,1.)*star*smoothstep(.015,.15,d.z);}
 else {vec2 q=uv*vec2(2.5,13.);float cloud=smoothstep(.52,.76,fbm(q+fbm(q*.6)));cloud*=smoothstep(.015,.12,d.z)*(1.-smoothstep(.32,.6,d.z));c=mix(c,mix(horizon,vec3(1.),.45),cloud*.65);}
 ${finish}}
 `,{side:THREE.BackSide,depthWrite:false,toneMapped:false}));sky.renderOrder=-10;sky.frustumCulled=false;
 const sea=mesh(new THREE.PlaneGeometry(2800,2800),shader(worldVertex,`
 varying vec3 world;uniform vec3 deep,shallow,horizon,sun,sunDir;uniform float distance,time,night;${noiseGLSL}${shoreGLSL}
 void main(){vec2 p=world.xy;p.x-=distance;float depth=max(0.,p.y-shoreAt(p.x));float n=fbm(p*vec2(.65,2.8)+vec2(time*.06,-time*.2));
 float ripple=sin(p.y*4.1+p.x*.34-time*1.15+noise(p*.8)*2.);float ripple2=sin(p.y*8.5-p.x*.65-time*1.9+noise(p*2.)*5.);
 vec3 normal=normalize(vec3(.025*cos(p.x*.7+p.y*3.-time+noise(p)*3.),.032*ripple+.019*ripple2,1.));vec3 view=normalize(cameraPosition-world);
 float fresnel=pow(1.-max(0.,dot(view,normal)),4.);vec3 c=mix(shallow,deep,smoothstep(0.,45.,depth));c*=.87+n*.28;
 c=mix(c,horizon,fresnel*.18);float spec=pow(max(0.,dot(reflect(-sunDir,normal),view)),170.);c+=sun*spec*(night>.5?.32:.55);
 float edge=sin(depth*3.5-time*1.1+noise(p*.6)*1.3);float foam=smoothstep(.83,1.,edge)*exp(-depth*.75);foam+=exp(-depth*depth*3.)*.30;c=mix(c,mix(horizon,vec3(1.),.5),foam*.75);
 float haze=1.-exp(-length(world-cameraPosition)*.0014);c=mix(c,horizon,haze*.75);${finish}}
 `,{toneMapped:false}));sea.position.z=-.64;
 // 緩坡草地 → 礫石／濕沙 → 水線。岸線函式與海浪共用，轉動相機時不會裂開。
 const land=mesh(new THREE.PlaneGeometry(400,120,220,86).translate(0,-20,0),shader(`
 varying vec3 world;uniform float distance;${noiseGLSL}${shoreGLSL}
 void main(){vec3 p=position;float x=p.x-distance,sh=shoreAt(x);float dune=smoothstep(1.5,3.,abs(p.y))*(1.-smoothstep(4.,sh,p.y));
 p.z=dune*(.05+fbm(vec2(x*.35,p.y*.5))*.18)-smoothstep(sh-3.,sh+1.,p.y)*.62;
 world=(modelMatrix*vec4(p,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,`
 varying vec3 world;uniform float distance,night;uniform vec3 horizon,sun;uniform vec4 cabin,beam;${noiseGLSL}${shoreGLSL}${spillGLSL}
 void main(){vec2 p=world.xy;p.x-=distance;float sh=shoreAt(p.x),grain=noise(p*95.),variation=fbm(p*.7);float view=length(world-cameraPosition),near=1.-smoothstep(14.,34.,view);
 // 草地：大片深淺、枯草斑、順著坡面的明暗，近處看得到一撮一撮的草
 float wide=fbm(p*.16+7.),clump=fbm(p*vec2(2.3,3.1)),tuft=noise(p*vec2(15.,24.)),slope=fbm(p*.7+vec2(.16,.2))-variation;
 vec3 meadow=mix(vec3(.085,.165,.060),vec3(.235,.335,.105),clamp(variation*.65+wide*.55-.08,0.,1.));
 meadow=mix(meadow,vec3(.36,.36,.17),smoothstep(.56,.74,fbm(p*.42+31.))*.55);meadow*=(.80+clump*.42)*(1.+slope*1.5)*mix(1.,.74+tuft*.52,near);
 // 道碴坡腳：踩實的土與碎石
 float verge=1.-smoothstep(1.42,1.95+clump*.5,abs(p.y));meadow=mix(meadow,vec3(.25,.235,.195)*(.66+tuft*.6),verge*.85);
 vec3 sand=mix(vec3(.18,.19,.175),vec3(.34,.33,.29),variation);vec3 c=mix(meadow,sand,smoothstep(sh-4.,sh-2.,p.y));c*=mix(1.,.82+grain*.32,.45+.55*near);
 c*=1.-smoothstep(sh-1.9,sh+.2,p.y)*.40;vec3 trainLight=(c+vec3(.05,.03,0.))*coastTrainSpill(world,cabin,beam)*.5;c*=mix(mix(vec3(1.),sun,.5)*1.06,vec3(.27,.31,.37),night);c+=trainLight;c=mix(c,horizon,(1.-exp(-length(world-cameraPosition)*.002))*.6);${finish}}
 `,{toneMapped:false}));land.position.z=-.18;
 // 列車落在草地上的影子：跟草地同一片起伏，只畫影子。
 const shade=new THREE.Mesh(land.geometry,material(new THREE.ShadowMaterial({color:'#0b1410',opacity:.42,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})));
 shade.material.onBeforeCompile=s=>{s.uniforms.distance=uniforms.distance;s.vertexShader='uniform float distance;'+noiseGLSL+shoreGLSL+'\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  {float x=position.x-distance,sh=shoreAt(x);float dune=smoothstep(1.5,3.,abs(position.y))*(1.-smoothstep(4.,sh,position.y));transformed.z=dune*(.05+fbm(vec2(x*.35,position.y*.5))*.18)-smoothstep(sh-3.,sh+1.,position.y)*.62;}`);};
 shade.position.z=-.18;shade.receiveShadow=true;group.add(shade);
 // 龜甲、龜首和低平龜尾是有深度的山體；細分山坡保留侵蝕溝與海崖，不用平面剪影。
 const islandGeometry=new THREE.PlaneGeometry(76,40,220,110),ip=islandGeometry.attributes.position;
 const colors=new Float32Array(ip.count*3);
 const noise2=(x,y)=>{const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),h=(a,b)=>{const t=Math.sin(a*127.1+b*311.7)*43758.5453;return t-Math.floor(t);};return (h(ix,iy)*(1-u)+h(ix+1,iy)*u)*(1-v)+(h(ix,iy+1)*(1-u)+h(ix+1,iy+1)*u)*v;};
 const terrain=(x,y)=>{
  const r=Math.hypot((x+6)/25,y/13),body=12.8*Math.pow(Math.max(0,1-Math.pow(r,1.45)),1.22);
  const head=5.0*Math.pow(Math.max(0,1-Math.hypot((x-25)/7,(y+1)/6)),.52);
  const neck=2.5*Math.max(0,1-Math.hypot((x-17)/10,y/5));
  const tail=1.25*Math.max(0,1-Math.hypot((x+29)/9,y/4));
  const h=Math.max(body,head,neck,tail),edge=Math.min(1,h/1.2);
  const erosion=(Math.sin(Math.atan2(y,x+6)*13+Math.hypot(x+6,y)*.19)*.46+(noise2(x*.5,y*.5)-.5)*.38+(noise2(x*1.6,y*1.6)-.5)*.12)*edge;
  return Math.max(-.78,h+erosion-.55);
 };
 for(let i=0;i<ip.count;i++){const x=ip.getX(i),y=ip.getY(i),h=terrain(x,y);ip.setZ(i,h);
  const slope=Math.hypot(terrain(x+.2,y)-terrain(x-.2,y),terrain(x,y+.2)-terrain(x,y-.2))/.4;
  const v=noise2(x*.75,y*.75)*.7+noise2(x*2.3,y*2.3)*.3;
  const cliff=THREE.MathUtils.clamp((1.5-h)/1.3,0,1)*.85+THREE.MathUtils.clamp((slope-1.1)/2,0,.65);
  const c=new THREE.Color(.022+v*.025,.065+v*.04,.032+v*.02).lerp(new THREE.Color(.13,.14,.125),Math.min(1,cliff));
  colors.set([c.r,c.g,c.b],i*3);
 }
 islandGeometry.setAttribute('color',new THREE.BufferAttribute(colors,3));islandGeometry.computeVertexNormals();
 const island=mesh(islandGeometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0}));island.position.set(18,150,0);
 const ground={cabin:uniforms.cabin,beam:uniforms.beam},receive=m=>addLight(m,ground,groundGLSL);
 const train={lampHead:uniforms.lampHead,lampTail:uniforms.lampTail,cabin:uniforms.cabin},lit=new WeakSet();
 const bedMat=material(new THREE.MeshStandardMaterial({color:'#7b817d',roughness:1}));
 bedMat.onBeforeCompile=s=>{s.uniforms.distance=uniforms.distance;s.vertexShader='varying vec3 groundPos;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ngroundPos=position;');s.fragmentShader='uniform float distance;varying vec3 groundPos;\n'+noiseGLSL+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nfloat grain=noise(vec2((groundPos.x-distance)*65.,groundPos.y*65.));float lump=noise(vec2((groundPos.x-distance)*19.,groundPos.y*19.));diffuseColor.rgb*=(.60+grain*.62)*(.80+lump*.42)*mix(vec3(1.),vec3(1.10,1.,.88),lump);');};receive(bedMat);
 function box(w,d,h,m,x,y,z){const o=mesh(new THREE.BoxGeometry(w,d,h),m);o.position.set(x,y,z);return o;}
 // 道碴兩側有坡肩
 const bed=box(400,2.05,.24,bedMat,0,0,-.13);{const at=bed.geometry.attributes.position;for(let i=0;i<at.count;i++)if(at.getZ(i)<0)at.setY(i,at.getY(i)*1.42);bed.geometry.computeVertexNormals();}
 const steel=receive(new THREE.MeshStandardMaterial({color:'#85949b',roughness:.34,metalness:.75}));for(const y of [-.55,.55]){box(400,.07,.095,steel,0,y,.11);box(400,.13,.025,steel,0,y,.16).receiveShadow=true;}bed.receiveShadow=true;
 const sleepers=new THREE.InstancedMesh(geometry(new THREE.BoxGeometry(.16,1.80,.10)),material(receive(new THREE.MeshStandardMaterial({color:'#756d60',roughness:1}))),321);sleepers.receiveShadow=true;group.add(sleepers);instances.push(sleepers);
 const dummy=new THREE.Object3D();
 // 草叢、野花、灌木與岸邊碎石：位置固定，排成 160 長的一段、前後接兩份，整組跟著道床一起移動，每幀不用重算。
 const TILE=160,meadow=new THREE.Group();group.add(meadow);
 let seed=1977;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;},tone=new THREE.Color();
 const rise=y=>-.18+THREE.MathUtils.smoothstep(Math.abs(y),1.5,3)*(1-THREE.MathUtils.smoothstep(y,4,20))*.14-THREE.MathUtils.smoothstep(y,17,21)*.62;
 function strew(count,g,m,place){const o=new THREE.InstancedMesh(geometry(g),material(receive(m)),count*2);
  for(let i=0;i<count;i++){const x=random()*TILE;place(x);for(const k of [0,1]){dummy.position.x=x+k*TILE;dummy.updateMatrix();o.setMatrixAt(i*2+k,dummy.matrix);o.setColorAt(i*2+k,tone);}}
  o.receiveShadow=true;o.userData.full=count;o.computeBoundingSphere();meadow.add(o);instances.push(o);return o;}
 const put=(y,z,sx,sy,sz)=>{dummy.position.set(0,y,z);dummy.rotation.set(0,0,random()*6.28);dummy.scale.set(sx,sy,sz);};
 // 靠鏡頭那側與軌道旁密，往海邊漸疏；一片一片長，不均勻撒
 const patch=(x,y)=>.5+.5*Math.sin(x*Math.PI/20+Math.sin(y*.9)*1.4)*Math.cos(y*.7+Math.sin(x*Math.PI/8)*.8),side=()=>random()<.68?-1.95-Math.pow(random(),1.25)*11:1.95+Math.pow(random(),1.5)*13.5;
 strew(2600,tuftGeometry(),skyward(new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.95})),x=>{const y=side(),lush=patch(x,y),h=(.13+random()*.17)*(.7+lush*.75),dry=random()*.6+(1-lush)*.4;
  put(y,rise(y)-.02,.8+random()*.8,.8+random()*.8,h);tone.setRGB(.095+dry*.12,.155+dry*.105,.034+dry*.026);});
 const petals=['#f1eee0','#f0cf58','#d98fae'].map(color);
 strew(420,new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.8}),x=>{const y=side(),r=patch(x,y)>.58?.030+random()*.022:0;put(y,rise(y)+.10+random()*.09,r,r,r*.7);tone.copy(petals[Math.floor(patch(x+40,y)*2.99)]);});
 strew(130,bushGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true}),x=>{const shore=random()<.72,y=shore?11+random()*5.6:random()<.5?-6.5-random()*6:3.4+random()*5,h=shore?.42+random()*.55:.28+random()*.3,t=.75+random()*.5;
  put(y,rise(y)-.05,h*(1.1+random()*.6),h*(1+random()*.5),h);tone.setRGB(.085*t,.165*t,.062*t);});
 strew(260,new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:'#7b8078',roughness:1,flatShading:true}),()=>{const y=17.5+random()*2.1,r=.10+random()*random()*.42;put(y,-.04,r,r,r*.65);tone.setScalar(.8+random()*.4);});
 const shadow=mesh(new THREE.PlaneGeometry(14,2.5),new THREE.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;void main(){float a=(1.-smoothstep(.2,.5,abs(v.y-.5)))*(1.-smoothstep(.43,.5,abs(v.x-.5)));gl_FragColor=vec4(.015,.022,.024,a*.52);}'}));shadow.position.z=-.001;
 const halos=createHalos();group.add(halos.mesh);
 let previousPeriod;
 return {group,island,land,sea,bed,sky,shadow,
 // 手機草叢畫少一點：順序是隨機的，取前面就是均勻變疏。
 lite(on){for(const o of meadow.children)o.count=2*Math.ceil(o.userData.full*(on?.45:1));},update(distance,period,camera,time=0){
  const p=THEMES[period]||THEMES.day;uniforms.distance.value=distance;uniforms.time.value=time;
  sky.position.copy(camera.position);
  if(period!==previousPeriod){for(const [key,value]of Object.entries({top:p.top,horizon:p.horizon,deep:p.sea,shallow:p.shallow,sun:p.sun}))uniforms[key].value.set(value);uniforms.night.value=p.night;uniforms.sunDir.value.set(-.24,.96,p.sunZ).normalize();previousPeriod=period;}
  const phase=wrap(distance,.5);for(let i=0;i<321;i++){dummy.position.set((i-160)*.5+phase,0,.015);dummy.rotation.set(0,0,0);dummy.scale.setScalar(1);dummy.updateMatrix();sleepers.setMatrixAt(i,dummy.matrix);}sleepers.instanceMatrix.needsUpdate=true;
  meadow.position.x=wrap(distance,TILE)-TILE*1.5;
  return p;
 },
 // 海岸行旅的車燈，同 App 的 trackLights：列車沿世界 x 軸排成直線（呼叫前要更新過 matrixWorld），行進方向那端是頭燈、另一端是尾燈。
 // 某一端沒有燈體就不亮、頭端沒燈也不照地（照實車）。consist 給 null（沒入庫、環形、近看）就全部關掉。回傳光暈數。
 lights(consist,direction,period,eye){
  for(const k of Object.keys(train))train[k].value.set(0,0,0,0);uniforms.beam.value.set(0,0,0,0);halos.clear();
  if(!consist)return 0;
  const code={lamp:lampGLSL,taillamp:tailGLSL,glass:cabinGLSL};
  for(const c of consist.cars)for(const m of c.asset.materials)if(code[m.name]&&!lit.has(m)){lit.add(m);addLight(m,train,code[m.name]);}
  const strength=LIGHTS[period]||LIGHTS.day,[,,cabin,spill,beam]=strength,travel=direction===-1?1:-1,headX=travel*consist.length/2,[first,last]=[consist.cars[0],consist.cars.at(-1)];
  const headLit=endLamps(first,first.body.matrixWorld,null,headX,false,strength,eye,train.lampHead,halos);
  endLamps(last,last.body.matrixWorld,null,-headX,true,strength,eye,train.lampTail,halos);
  const range=cabinRange(consist,travel);if(range)train.cabin.value.set(cabin,range[0],range[1],spill*3);
  if(headLit)uniforms.beam.value.set(headX,travel,beam*6,0);
  return halos.commit();
 },dispose(){halos.dispose();instances.forEach(o=>o.dispose());geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());}};
}
