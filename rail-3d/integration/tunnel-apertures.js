import * as THREE from '../vendor/three.module.js';
import {PORTAL_DEPTH} from './tunnel-portals.js';
// DEM 沒有洞穴。只在朝向鏡頭的入口內重建洞壁深度，不清空整張地圖的深度。
// 此 pass 位於地表之後、建物之前；洞外的山與遮擋入口的建物仍沿用底圖。
export function createTunnelApertures(groundAt){
 // 只在建立圖層時讀取總鍵（預設開，設為 false 才關）。用原股道的座標物件保留同處網格重建前的狀態。
 const history=globalThis.RAIL_ISLAND_PORTAL_128!==false?new WeakMap():null;
 const scene=new THREE.Scene(),meshes=[],inverse=new THREE.Matrix4(),eye=new THREE.Vector4();
 const material=new THREE.ShaderMaterial({side:THREE.DoubleSide,depthTest:true,depthFunc:THREE.AlwaysDepth,depthWrite:true,
  uniforms:{clip:{value:new THREE.Matrix4()},eye:{value:new THREE.Vector3()},width:{value:3.2},spring:{value:2.8},depth:{value:PORTAL_DEPTH},night:{value:0}},
  vertexShader:'uniform mat4 clip; varying vec3 entrance; void main(){entrance=position;gl_Position=clip*vec4(position,1.);}',
  fragmentShader:`precision highp float;
   uniform mat4 clip; uniform vec3 eye; uniform float width,spring,depth,night; varying vec3 entrance;
   void main(){
    if(eye.y>=-.1)discard;
    vec3 ray=normalize(entrance-eye);if(ray.y<=.001)discard;
    float t=(depth-entrance.y)/ray.y;
    if(abs(ray.x)>.0001)t=min(t,((ray.x>0.?width:-width)-entrance.x)/ray.x);
    if(ray.z<-.0001)t=min(t,(-1.2-entrance.z)/ray.z);
    // 橢圓拱頂與射線的解析交點，與實體拱圈共用 3.2 公尺拱高。
    vec2 o=vec2(entrance.x/width,(entrance.z-spring)/3.2),d=vec2(ray.x/width,ray.z/3.2);
    float a=dot(d,d),b=dot(o,d),c=dot(o,o)-1.,disc=b*b-a*c;
    if(a>.000001&&disc>=0.){float roof=(-b+sqrt(disc))/a;if(roof>0.&&entrance.z+ray.z*roof>=spring)t=min(t,roof);}
    vec3 hit=entrance+ray*max(t,0.);vec4 p=clip*vec4(hit,1.);
    gl_FragDepth=(p.z/p.w)*.5+.5;
    float fade=exp(-hit.y*.12)*(1.-night*.45);
    vec3 ink=mix(vec3(.025,.035,.042),vec3(.19,.25,.27),fade);
    gl_FragColor=vec4(ink,1.);
   }`});
 material.onBeforeRender=(_r,_s,c,_g,m)=>{const u=material.uniforms;if(history)u.sill.value.copy(m.userData.sill);u.clip.value.multiplyMatrices(c.projectionMatrix,m.modelViewMatrix);inverse.copy(u.clip.value).invert();eye.set(0,0,1,0).applyMatrix4(inverse);u.eye.value.set(eye.x/eye.w,eye.y/eye.w,eye.z/eye.w);u.width.value=m.userData.portal.halfWidth;u.spring.value=m.userData.portal.spring;material.uniformsNeedUpdate=true;};
 // 以入口平面為準，從鏡頭把前景地形投回拱面。斜坡左右高度分開裁，未露出的像素連深度都不寫。
 function ridge(m,from,to,length){
   const {halfWidth:w,spring,scale}=m.userData.portal,mat=m.matrixWorld.elements,s=m.userData.sill;
   s.set(-1.2,-1.2,-1.2);
   if(length<=16)return -Infinity;
   let top=-Infinity;peaks.fill(0);s.setScalar(-1e5);
   for(let j=0;j<=16;j++){
     // 原有八個位置和其間的半步，保留洞口周圍 16 個世界單位的地形平滑區。
     const t=(16+(length-16)*j/18)/length,k=1-t,x=from.x+(to.x-from.x)*t,y=from.y+(to.y-from.y)*t,z=from.z+(to.z-from.z)*t;
     const ground=j&&!(j&1)?samples[j/2-1]:groundAt(x,y);
     if(!Number.isFinite(ground))continue;
     const h=(ground-z)/(scale*k);
     top=Math.max(top,h);
     if(top>=3.2)return top;
     // 顯然在道床下方時省去兩翼查詢，近坡才補左右兩條射線。
     if(h+spring+1.5*w < -1.2)continue;
     const dx=mat[0]*w*k,dy=mat[1]*w*k,left=groundAt(x-dx,y-dy),right=groundAt(x+dx,y+dy);
     if(Number.isFinite(left)&&spring+(left-z)/(scale*k)>s.x){s.x=spring+(left-z)/(scale*k);peaks[0]=j;}
     if(spring+h>s.y){s.y=spring+h;peaks[1]=j;}
     if(Number.isFinite(right)&&spring+(right-z)/(scale*k)>s.z){s.z=spring+(right-z)/(scale*k);peaks[2]=j;}
   }
   // 只有局部被擋時才加密。各欄沿著遮擋最深的一段前後補樣，避免整列掃描。
   if(Math.max(s.x,s.y,s.z)>-1.2){
     const step=(length-16)/18,n=Math.min(6,Math.ceil(step/scale));
     for(let c=0;c<3;c++){
       const u=(c-1)*w,xx=from.x+mat[0]*u,yy=from.y+mat[1]*u;
       let h=s.getComponent(c);
       if(h< -1.2-w)continue;
       for(let i=1-n;i<n;i++){
         if(!i)continue;
         const j=peaks[c]+i/n;if(j<0||j>17)continue;
         const t=(16+step*j)/length,k=1-t,g=groundAt(xx*k+to.x*t,yy*k+to.y*t);
         if(Number.isFinite(g))h=Math.max(h,spring+(g-from.z-(to.z-from.z)*t)/(k*scale));
       }
       s.setComponent(c,h+.08);
     }
   }
   s.y=Math.min(s.y,spring+Math.max(top,3.0));
   s.clampScalar(Math.max(-1.2,spring+3.2-5*(3.2-top)),spring+3.2+w);
   return top;
 }
 const peaks=history?new Int8Array(3):null;
 const samples=history?new Float64Array(8):null;
 if(history){
   material.uniforms.sill={value:new THREE.Vector3()};
   material.fragmentShader='uniform highp vec3 sill;\n'+material.fragmentShader.replace('if(eye.y>=-.1)discard;',`
     if(eye.y>=-.1)discard;
     float across=clamp(entrance.x/width,-1.,1.);
     if(entrance.z<mix(sill.y,across<0.?sill.x:sill.z,abs(across)))discard;`);
 }
 function clear(){for(const m of meshes){scene.remove(m);m.geometry.dispose();}meshes.length=0;}
 return {set(portals){clear();for(const p of portals){
   const hw=p.halfWidth,spring=p.spring??2.8,edge=[[-hw,0,-1.2],[hw,0,-1.2],[hw,0,spring]];
   for(let i=1;i<=20;i++){const a=i*Math.PI/20;edge.push([hw*Math.cos(a),0,spring+3.2*Math.sin(a)]);}
   const vertices=[];for(let i=1;i<edge.length-1;i++)vertices.push(...edge[0],...edge[i],...edge[i+1]);
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
   const mesh=new THREE.Mesh(geometry,material),tx=Math.cos(p.angle),ty=Math.sin(p.angle),k=p.scale;
   mesh.matrixAutoUpdate=false;mesh.matrix.set(-ty*k,tx*k,0,p.p[0],tx*k,ty*k,0,p.p[1],0,p.grade*k,k,p.p[2],0,0,0,1);
   mesh.frustumCulled=false;mesh.userData.portal=p;if(history)mesh.userData.sill=new THREE.Vector3();scene.add(mesh);meshes.push(mesh);
  }},render(renderer,camera,night){
   material.uniforms.night.value=night;
   for(const m of meshes){m.updateMatrixWorld(true);inverse.multiplyMatrices(camera.projectionMatrix,m.matrixWorld).invert();eye.set(0,0,1,0).applyMatrix4(inverse);
     const local=new THREE.Vector3(eye.x/eye.w,eye.y/eye.w,eye.z/eye.w);m.visible=local.y<-.1;
     const key=m.userData.portal.coordinate??m.userData.portal;
     if(!m.visible){history?.delete(key);continue;}
     // 只在剛被擋住又小幅反轉時延後重開。持續往同方向轉、退到較遠處或明顯改變俯仰都照舊。
     let limit=2,prev,angle,edge,eyeRange,eyeZ;
     if(history){
       eyeRange=local.length();eyeZ=local.z;prev=history.get(key);angle=Math.atan2(local.x,-local.y);edge=prev?.edge;
       if(edge&&(Math.abs(angle-edge.angle)>.02||Math.abs(eyeRange-edge.range)>2||Math.abs(eyeZ-edge.z)>2))edge=null;
       if(edge&&(angle-edge.angle)*edge.sign<0)limit=1.4;
     }
     // 遠方入口若被另一座山遮住，不能把開口印到前方山坡上。略過洞口旁的 DEM 平滑過渡。
     const from=new THREE.Vector3(0,0,m.userData.portal.spring).applyMatrix4(m.matrixWorld),to=local.applyMatrix4(m.matrixWorld),length=from.distanceTo(to);
     for(let i=1;i<=8&&m.visible;i++){const d=16+(length-16)*i/9;if(d>=length)break;const p=from.clone().lerp(to,d/length),g=groundAt(p.x,p.y);
       if(samples)samples[i-1]=Number.isFinite(g)?g:NaN;
       if(Number.isFinite(g)&&g>p.z+limit)m.visible=false;
     }
     if(history){
       const top=m.visible?ridge(m,from,to,length):Infinity;
       const last=prev&&Math.abs(angle-prev.angle)<.12&&Math.abs(eyeRange-prev.range)<Math.max(2,.1*eyeRange)&&Math.abs(eyeZ-prev.z)<Math.max(2,.1*eyeRange)?prev:null;
       const tangent=Math.PI/2-Math.abs(angle);
       let covered=last?.covered;
       if(top>=3.2){m.visible=false;covered=angle;}
       else if(!last?.visible){
         // 退離剛遮住拱頂的方向，須露出半個上拱。視線剛擦過門面時不重開側邊碎片。
         if((last&&top>1.6)||(tangent<.05&&top>0)||(last&&tangent<.02)||
            (Math.abs(angle-covered)<.02&&top> -1.2))m.visible=false;
       }
       if(m.visible){edge=null;covered=undefined;}
       else if(prev?.visible&&Math.abs(angle-prev.angle)>1e-6)edge={angle,sign:Math.sign(angle-prev.angle),range:eyeRange,z:eyeZ};
       history.set(key,{angle,range:eyeRange,z:eyeZ,visible:m.visible,edge,covered});
     }
   }
   renderer.render(scene,camera);
  },destroy(){clear();material.dispose();}};
}
