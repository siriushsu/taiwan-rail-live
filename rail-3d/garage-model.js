// 車庫的完整 Blender 素材與既有中間車／輕軌分節共用載入器。
import * as THREE from './vendor/three.module.js';
import {createDoorControl} from './garage-doors.js';
import {buildGarageParts,createPantograph} from './garage-parts.js';
import {festoonChannel} from './garage-festoon.js';
import {finishMaterial,measureCabin,glazeCabin} from './garage-finish.js';
const base=new URL('./assets/garage-blender-v1/',import.meta.url),mapBase=new URL('./assets/blender-map-v1/',import.meta.url);
// 這些中間車已有車庫等級的 Blender 資產（門、集電弓），不再借用地圖 LOD。
const GARAGE_OWN=new Set(['emu3000-mid','xmas-emu3000-mid']);
async function json(url,signal){const r=await fetch(url,{signal});if(!r.ok)throw Error('model metadata');return r.json();}
async function checked(url,signal,bytes,sha,gzip=false){
 const r=await fetch(url,{signal});if(!r.ok)throw Error('model mesh');let b=await r.arrayBuffer();
 if(gzip){let decoded;if(typeof DecompressionStream==='function')try{decoded=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}catch{}
  if(!decoded){const {gunzipSync}=await import('./vendor/fflate-gunzip.js');const a=gunzipSync(new Uint8Array(b));decoded=a.buffer.slice(a.byteOffset,a.byteOffset+a.byteLength);}b=decoded;
 }
 if(b.byteLength!==bytes)throw Error('model size');
 if(globalThis.crypto?.subtle){
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),v=>v.toString(16).padStart(2,'0')).join('');
  if(digest!==sha)throw Error('model hash');
 }
 return b;
}
function grey(m){m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\ngl_FragColor.rgb=vec3(dot(gl_FragColor.rgb,vec3(.2126,.7152,.0722)));');};return m;}
export async function loadGarageModel(id,signal,mapMeta,reference){
 const geometry=new THREE.BufferGeometry();let materials=[],lockedMaterials=[],doors=null,pantograph=null;
 try{
  if(mapMeta){
   const b=await checked(new URL(mapMeta.file,mapBase),signal,mapMeta.byteLength,mapMeta.sha256),data=new Float32Array(b),buffer=new THREE.InterleavedBuffer(data,10);
   // 地圖衍生 mesh 的頂點色是 sRGB；轉回線性後與車頭使用同一組 PBR 光源。
   const rgb=new Float32Array(data.length/10*3),c=new THREE.Color();for(let i=0;i<data.length/10;i++){c.setRGB(data[i*10+6],data[i*10+7],data[i*10+8],THREE.SRGBColorSpace);rgb.set([c.r,c.g,c.b],i*3);}
   geometry.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));geometry.setAttribute('normal',new THREE.InterleavedBufferAttribute(buffer,3,3));geometry.setAttribute('color',new THREE.BufferAttribute(rgb,3));
   if(reference){
    // 地圖 LOD 保留了色票與粗糙度；還原完整模型的材質，避免中間車整節共用塑膠表面。
    materials=reference.materials.map(m=>m.clone());lockedMaterials=reference.lockedMaterials.map(m=>grey(m.clone()));
    const key=(r,g,b,gloss)=>[r,g,b,gloss].map(v=>Math.round(v*10000)).join(','),palette=new Map(),swatches=[],buckets=materials.map(()=>[]);
    for(const [i,m]of materials.entries()){const s=m.color.clone().convertLinearToSRGB();const gloss=m.userData.gloss;palette.set(key(s.r,s.g,s.b,gloss),i);swatches.push([s.r,s.g,s.b,gloss]);}
    const a=new THREE.Vector3(),b=new THREE.Vector3(),n=new THREE.Vector3();
    for(let i=0;i<data.length/10;i+=3){
     const j=i*10,k=key(data[j+6],data[j+7],data[j+8],data[j+9]);let mi=palette.get(k);
     // Blender 與 Three 的色彩轉換有浮點近似差；只容許極小誤差，仍須同時符合粗糙度。
     if(mi===undefined){mi=swatches.findIndex(s=>s.every((v,k)=>Math.abs(v-data[j+6+k])<.0002));if(mi<0)throw Error('model material');palette.set(k,mi);}
     buckets[mi].push(i,i+1,i+2);
     if(materials[mi].name==='glass'){
      // 簡化時的平滑法線會把平面玻璃變成鼓起的反光；車窗用實際三角面方向。
      a.set(data[j+10]-data[j],data[j+11]-data[j+1],data[j+12]-data[j+2]);b.set(data[j+20]-data[j],data[j+21]-data[j+1],data[j+22]-data[j+2]);n.crossVectors(a,b).normalize();
      for(let k=0;k<3;k++)n.toArray(data,j+k*10+3);
     }
    }
    const indices=[];for(const [i,bucket]of buckets.entries())if(bucket.length){geometry.addGroup(indices.length,bucket.length,i);for(const v of bucket)indices.push(v);}geometry.setIndex(indices);
   }else{
    geometry.addGroup(0,geometry.getAttribute('position').count,0);
    materials=[new THREE.MeshPhysicalMaterial({vertexColors:true,metalness:.18,roughness:.42,side:THREE.DoubleSide})];lockedMaterials=[grey(new THREE.MeshPhysicalMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}))];
   }
  }else{
   const meta=await json(new URL(id+'.json',base),signal),b=await checked(new URL(meta.mesh.file,base),signal,meta.mesh.vertexCount*24,meta.mesh.sha256,true),buffer=new THREE.InterleavedBuffer(new Float32Array(b),6);
   geometry.setAttribute('position',new THREE.InterleavedBufferAttribute(buffer,3,0));geometry.setAttribute('normal',new THREE.InterleavedBufferAttribute(buffer,3,3));
   doors=meta.doors||null;pantograph=meta.pantograph||null;
   const flat=v=>Math.min(1,Math.max(0,(v*.95-.5)*.45+.5));
   for(const [i,g]of meta.mesh.drawGroups.entries()){
    // 帶車門的資產把燈的材質叫 railLight:<位置>:<材質>（例如 railLight:headFront:lamp）；車燈（garage-coast.js）認的是最後一段 lamp／glass。
    const name=g.name.startsWith('railLight:')?g.name.slice(g.name.lastIndexOf(':')+1):g.name;
    geometry.addGroup(g.start,g.count,i);materials.push(new THREE.MeshPhysicalMaterial({name,color:new THREE.Color(...g.color),metalness:g.metalness,roughness:g.roughness,clearcoat:g.clearcoat,side:THREE.DoubleSide}));
    materials[i].userData.railLightingRole=g.lightingRole||null;finishMaterial(materials[i],name);
    // 燈串（garage-festoon.js）：自發光用燈泡自己的顏色，亮度每幀由 lightFestoon 寫；沒入庫的灰階材質不帶標記、不亮。
    const festoon=festoonChannel(name);if(festoon>=0){materials[i].emissive.setRGB(...g.color);materials[i].emissiveIntensity=0;materials[i].userData.festoon=festoon;}
    const l=flat(.2126*g.color[0]+.7152*g.color[1]+.0722*g.color[2]);lockedMaterials.push(grey(new THREE.MeshPhysicalMaterial({name:name+':locked',color:new THREE.Color(l,l,l),roughness:.9,side:THREE.DoubleSide})));
   }
  }
  // 車窗看得進車內：尺寸照這一節自己的側窗。
  for(const g of geometry.groups){const m=materials[g.materialIndex];if(m?.name==='glass'){delete m.userData.cabin;glazeCabin(m,measureCabin(geometry,g,id));}}
  geometry.computeBoundingBox();geometry.computeBoundingSphere();const center=new THREE.Vector3(),size=new THREE.Vector3();geometry.boundingBox.getCenter(center);geometry.boundingBox.getSize(size);
  return{geometry,materials,lockedMaterials,center,size,doors,pantograph,dispose(){geometry.dispose();[...materials,...lockedMaterials].forEach(m=>m.dispose());}};
 }catch(e){geometry.dispose();[...materials,...lockedMaterials].forEach(m=>m.dispose());throw e;}
}
// 關節零件庫（集電弓、乘客、場景用的 Blender 零件）：JSON＋gzip 網格，長度與 sha256 同車模一樣先驗。
export async function loadGarageParts(jsonUrl,signal){
 const meta=await json(jsonUrl,signal),b=await checked(new URL(meta.mesh.file,jsonUrl),signal,meta.mesh.vertexCount*24,meta.mesh.sha256,true);
 return buildGarageParts(meta,b);
}
let manifestPromise;
// 機車類車款（同 native railcore GarageCabin）：編組裡車模就是車款本身的那節是機車或動力車，沒有客室，車窗不透暖光（garage-coast.js cabinRange）。
const LOCO=new Set(['electric','hood','forestloco','steam']);
// 純客車款跑動時由哪款機車牽引（同 native railcore GarageLead）：車庫編組換成機車＋客車，車模本身與地圖 3D 不變。推拉客車前後各一台。
// 福森號、栩悅號的車模本身是端車（見下），不配機車。family 給電車線規則用（garage-diorama.js catenaryFor）。
export const COACH_LEAD={fuxing:{mesh:'e400',family:'electric'},juguang:{mesh:'e200',family:'electric'},ppcoach:{mesh:'e500',family:'electric',pushPull:true},bluecoach:{mesh:'blue',family:'hood'},mingricoach:{mesh:'mingri',family:'electric'},alicoach:{mesh:'dl39',family:'forestloco'},hinoki:{mesh:'dl45',family:'forestloco'},wufen:{mesh:'tsc346',family:'steam'},pc32701:{mesh:'e200',family:'electric'},sa32820:{mesh:'e200',family:'electric'},
 // 貨車：機車頭＋本車＋篷守車（tail 掉頭，開放平台朝外）。篷守車自己那款中間掛一節篷車（manifest 的 parts[1]）。
 bh35:{mesh:'e400',family:'electric',tail:'ck3'},ch35:{mesh:'e400',family:'electric',tail:'ck3'},n35:{mesh:'e200',family:'electric',tail:'ck3'},
 c35:{mesh:'r100',family:'hood',tail:'ck3'},f35:{mesh:'r100',family:'hood',tail:'ck3'},ck3:{mesh:'r100',family:'hood',tail:'ck3'}};
// 貨車的整列比例不照本車自己的車寬算，固定用莒光號客車的車寬（車模公尺），機車頭才不會跟著貨車忽大忽小。
const FREIGHT_REF_WIDTH=2.98;
export async function createConsist(id,primary,signal,opts={}){
 // Manifest 只含已發布的素材與示意編組；不推論使用者是否真的搭過這個編組。
 const catalog=await (manifestPromise??=json(new URL('manifest.json',mapBase)).catch(e=>{manifestPromise=null;throw e;}));
 const template=catalog.models[id];if(!template)throw Error('formation missing');
 // opts.parts：自己排的編組（機車＋客車三節），沒給就照型錄。
 let parts=opts.parts?opts.parts:template.articulated?[template.parts[0],template.parts[2],template.parts[4]]:template.parts;
 if(parts.length===1)parts=[parts[0],{mesh:'bluecoach',flip:false},{mesh:'bluecoach',flip:false}];
 if(parts.length!==3)throw Error('formation count');
 const lead=opts.parts?null:COACH_LEAD[id];
 const freight=!!COACH_LEAD[id]?.tail;
 if(lead)parts=[{mesh:lead.mesh,flip:false},parts[1],lead.pushPull?{mesh:lead.mesh,flip:true}:lead.tail?{mesh:lead.tail,flip:true}:parts[2]];
 // 阿里山林鐵的機關車固定連結在下山端、以推進方式上山（交通部觀光署與農業部都記載之字形是「時而前拖、時而後推」）。
 // 整列倒序把機關車換到編組另一端，機關車再整台轉 180°：車模的 +X 是車頭（駕駛室）端，換端後駕駛室要朝外、不朝客車。
 // 換到尾端的那節跟相鄰那節同款（福森號、栩悅號、客車三節同款）就不是機關車，不轉；福森號、栩悅號的端車由下一段處理。
 if(opts.locoAtTail){parts=[...parts].reverse();if(parts[2].mesh!==parts[1].mesh)parts[2]={...parts[2],flip:!parts[2].flip};}
 // 福森號、栩悅號的車模是端車：+X 端是觀景窗與頭燈、另一端是貫通門。三節同向會讓觀景窗頂著前一節、尾端露出貫通門，尾車轉 180° 讓兩端都是車頭面。
 // 要排在 locoAtTail 換端之後：先 flip 再整列倒序，被 flip 的那節會換到頭車，兩端的觀景窗全部朝內。
 if(id==='fushen'||id==='xuyue')parts=[parts[0],parts[1],{...parts[2],flip:true}];
 const assets=new Map([[id,primary]]),owned=[],root=new THREE.Group(),cars=[];
 try{
  for(const part of parts){if(assets.has(part.mesh))continue;
   const derived=!GARAGE_OWN.has(part.mesh)&&(part.mesh.includes('-mid')||part.mesh.includes('-section-'));
   const a=await loadGarageModel(part.mesh,signal,derived?catalog.meshes[part.mesh]:null,derived?primary:null);assets.set(part.mesh,a);owned.push(a);
  }
  const scale=1.25/(freight?FREIGHT_REF_WIDTH:primary.size.y),items=parts.map(part=>({...part,asset:assets.get(part.mesh)}));
  const gap=template.articulated?.08:.14,total=items.reduce((n,p)=>n+p.asset.size.x*scale,0)+gap*2;let front=total/2;
  for(const part of items){const a=part.asset,length=a.size.x*scale,car=new THREE.Group(),body=new THREE.Mesh(a.geometry,a.materials);
   body.position.set(-a.center.x,-a.center.y,-a.geometry.boundingBox.min.z);car.add(body);car.scale.setScalar(scale);car.rotation.z=part.flip?Math.PI:0;car.position.set(front-length/2,0,.18);front-=length+gap;root.add(car);cars.push({car,body,asset:a,id:part.mesh,length,offset:car.position.x,flip:part.flip,heading:0,cabin:!freight&&part.mesh!==lead?.mesh&&!(LOCO.has(template.family)&&part.mesh===id)});
  }
  const couplers=[],cg=new THREE.BoxGeometry(1,.11,.11),cm=new THREE.MeshStandardMaterial({color:'#343b3c',roughness:.8});
  for(let i=0;i<2;i++){const c=new THREE.Mesh(cg,cm);root.add(c);couplers.push(c);}
  function couple(){for(let i=0;i<2;i++){const a=cars[i],b=cars[i+1],ax=a.car.position.x-Math.cos(a.heading)*a.length/2,ay=a.car.position.y-Math.sin(a.heading)*a.length/2,bx=b.car.position.x+Math.cos(b.heading)*b.length/2,by=b.car.position.y+Math.sin(b.heading)*b.length/2,c=couplers[i];c.position.set((ax+bx)/2,(ay+by)/2,.44);c.rotation.z=Math.atan2(by-ay,bx-ax);c.scale.x=Math.hypot(bx-ax,by-ay)+.08;}}
  function straight(direction){root.rotation.z=direction===-1?0:Math.PI;for(const c of cars){c.car.position.set(c.offset,0,.18);c.car.rotation.z=c.flip?Math.PI:0;c.heading=0;}couple();}
  function follow(path,distance,direction){
   root.rotation.z=0;
   // 車身由前後轉向架之間的弦決定。反向＝整列掉頭（同 straight() 整列旋轉）：車序沿路徑以編組中心前後對調、每節跟著轉向，
   // 頭車永遠在行進方向最前面；只把每節原地轉 180° 會讓頭尾車頭都轉進車廂之間。
   const d=direction===-1?-1:1;
   for(const c of cars){const s=distance+d*c.offset,a=path.sample(s+d*c.length*.30),b=path.sample(s-d*c.length*.30);c.heading=Math.atan2(a.y-b.y,a.x-b.x);c.car.position.set((a.x+b.x)/2,(a.y+b.y)/2,.18);c.car.rotation.z=c.heading+(c.flip?Math.PI:0);}
   couple();
  }
  straight(1);
  // 車門只在要停站開門的地方用（opts.doors，車庫場景）：它把材質換成每節一份的複本，車燈（garage-coast.js）改的是原本那份。
  for(const c of cars)c.litMaterials=c.asset.materials;
  const doors=opts.doors&&!freight?createDoorControl(cars):null;
  // 集電弓：車模中繼資料的 mount 是底座鉸鏈的車模座標；弓頭依場景接觸線高度解兩節連桿（無線＝降弓）。
  const rigs=[],hinge=new THREE.Vector3(),tip=new THREE.Vector3();let wireZ=null;
  for(const c of cars){const pg=c.asset.pantograph;if(!pg)continue;const kit=await loadGarageParts(new URL(pg.parts+'.json',base),signal),rig=createPantograph(kit);rig.root.position.set(...pg.mount);c.body.add(rig.root);rigs.push({c,kit,rig});}
  // 車身有俯仰時「鉸鏈到弓頭」不再是純垂直，所以先解一次，再用接觸點實際世界高度修正兩次。
  function updateParts(){for(const {c,rig}of rigs){c.car.updateWorldMatrix(true,true);rig.root.getWorldPosition(hinge);if(wireZ===null){rig.pose(null);continue;}
   let target=(wireZ-hinge.z)/c.car.scale.z;rig.pose(target);for(let k=0;k<2;k++){rig.contact.getWorldPosition(tip);target+=(wireZ-tip.z)/c.car.scale.z;rig.pose(target);}}}
  updateParts();
  return{root,cars,length:total,straight,follow,doors,setContactWire(z){wireZ=z??null;updateParts();},updateParts,
   update(owned){for(const c of cars)c.body.material=owned?c.litMaterials:c.asset.lockedMaterials;},
   dispose(){doors?.dispose();rigs.forEach(r=>{r.rig.dispose();r.kit.dispose();});root.clear();owned.forEach(a=>a.dispose());cg.dispose();cm.dispose();}};
 }catch(e){owned.forEach(a=>a.dispose());throw e;}
}
