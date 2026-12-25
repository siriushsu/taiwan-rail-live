// 場景草地上的小東西：草叢、小花、矮灌木、石頭；山坡另外可以補樹。只在網頁算繪時加，不寫進場景模組。
// 種在哪裡：從正上方把場景畫一張高度圖與一張顏色圖，看得到草地、周圍也都是草地的格子才種，軌道兩側留空。固定亂數，每次開都一樣。
import * as THREE from './vendor/three.module.js';
import {createTaiwanTrees} from './garage-scenes/taiwan-trees.js';

const CELL=8,X=36,Y=27,W=X*2*CELL,H=Y*2*CELL,LOW=-4,TALL=28;
function survey(renderer,group){
 const shell=new THREE.Scene(),home=group.parent,lens=new THREE.OrthographicCamera(-X,X,Y,-Y,.1,80),swap=new Map(),paints=new Map(),hidden=[];
 lens.position.set(0,0,50);lens.up.set(0,1,0);lens.lookAt(0,0,0);lens.updateMatrixWorld();
 const relief=new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,vertexShader:'#include <common>\nvarying float up,z9;void main(){\n#include <beginnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\nup=normalize(transformedNormal).z;z9=50.+mvPosition.z;}',
  fragmentShader:`varying float up,z9;void main(){float k=clamp((z9-(${LOW}.))/${TALL}.,0.,1.)*255.;gl_FragColor=vec4(floor(k)/255.,fract(k),clamp(up,0.,1.),1.);}`});
 const paint=m=>paints.get(m)||(paints.set(m,new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,vertexColors:m.vertexColors,uniforms:{c:{value:m.color}},vertexShader:'#include <common>\n#include <color_pars_vertex>\nvoid main(){\n#include <color_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n}',
  fragmentShader:'#include <common>\n#include <color_pars_fragment>\nuniform vec3 c;void main(){vec4 diffuseColor=vec4(c,1.);\n#include <color_fragment>\ngl_FragColor=vec4(sqrt(diffuseColor.rgb),1.);}'})),paints.get(m));
 const near=new THREE.WebGLRenderTarget(W,H,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false}),shape=new Uint8Array(W*H*4),color=new Uint8Array(W*H*4);
 const {autoClear}=renderer,{enabled,autoUpdate}=renderer.shadowMap,was=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
 shell.add(group);shell.updateMatrixWorld(true);
 group.traverse(o=>{if((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&(!o.isMesh||[].concat(o.material).some(m=>!m.color||m.transparent&&!m.depthWrite)))hidden.push([o,o.visible]);});
 for(const [o] of hidden)o.visible=false;
 try{
  renderer.shadowMap.enabled=false;renderer.autoClear=true;renderer.setClearColor(0,0);renderer.setRenderTarget(near);
  shell.overrideMaterial=relief;renderer.render(shell,lens);renderer.readRenderTargetPixels(near,0,0,W,H,shape);shell.overrideMaterial=null;
  group.traverse(o=>{if(o.isMesh&&o.visible){swap.set(o,o.material);o.material=Array.isArray(o.material)?o.material.map(paint):paint(o.material);}});
  renderer.render(shell,lens);renderer.readRenderTargetPixels(near,0,0,W,H,color);
 }finally{
  swap.forEach((m,o)=>{o.material=m;});for(const [o,v] of hidden)o.visible=v;renderer.setRenderTarget(null);renderer.autoClear=autoClear;Object.assign(renderer.shadowMap,{enabled,autoUpdate});renderer.setClearColor(was,alpha);
  shell.remove(group);home?.add(group);near.dispose();relief.dispose();paints.forEach(m=>m.dispose());
 }
 return{shape,color};
}
// 葉片兩面都用朝上的法線，受光跟草地一致
export const skyward=m=>{const before=m.onBeforeCompile;m.onBeforeCompile=q=>{before.call(m,q);q.fragmentShader=q.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,0.,1.,0.)).xyz);');};const key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+'|up';return m;};
export const tuftGeometry=()=>geometryOf(blade.v,blade.c);
const blade=(()=>{ // 一叢七片葉，法線朝上：受光跟草地一致，不會一片亮一片黑
 const v=[],c=[];for(let i=0;i<7;i++){const a=i*2.4,r=.05+.07*((i*37%7)/7),lean=.07+.05*((i*53%7)/7),h=.62+.38*((i*29%7)/7),x=Math.cos(a)*r,y=Math.sin(a)*r,sx=-Math.sin(a)*.026,sy=Math.cos(a)*.026;
  v.push(x-sx,y-sy,0,x+sx,y+sy,0,x+Math.cos(a)*lean,y+Math.sin(a)*lean,h);c.push(.80,.82,.74,.80,.82,.74,1.26,1.28,1.05);}
 return{v,c};
})();
function geometryOf(v,c,flat){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));if(c)g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));if(flat)g.computeVertexNormals();else g.setAttribute('normal',new THREE.Float32BufferAttribute(v.map((_,i)=>i%3===2?1:0),3));return g;}
// 灌木：三顆壓扁的多面體併成一叢，下半截暗
export function bushGeometry(){const v=[],c=[];for(const [x,y,z,r] of [[0,0,.42,.52],[.42,.12,.28,.36],[-.3,.3,.26,.34]]){const g=new THREE.IcosahedronGeometry(r,1).toNonIndexed(),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=1+.16*Math.sin(p.getX(i)*31+p.getY(i)*17+p.getZ(i)*23),h=z+p.getZ(i)*k*.85;v.push(x+p.getX(i)*k,y+p.getY(i)*k,h);const s=.66+.5*Math.max(0,Math.min(1,h/.85));c.push(s,s,s*.97);}g.dispose();}return geometryOf(v,c,true);}

// woods：山坡補樹 {species:[[樹種,權重]…],count,height:[低,高],slope:只種在比這個陡的坡（法線 z 小於它）,box:[x0,y0,x1,y1]}。
export function createClutter(renderer,world,{seed=77,density=1,woods=null}={}){
 const {shape,color}=survey(renderer,world.group),n=W*H,ok=new Uint8Array(n),z=new Float32Array(n);
 for(let i=0;i<n;i++){const k=i*4;if(!shape[k+3])continue;z[i]=LOW+(shape[k]+shape[k+1]/255)/255*TALL;
  const r=(color[k]/255)**2,g=(color[k+1]/255)**2,b=(color[k+2]/255)**2,up=shape[k+2]/255;
  // 草地是暗一點的黃綠；亮黃綠是稻田，不種
  if(up>.38&&g>r*1.03&&(g-b)/g>.3&&g<.42&&g>.08&&r/g>.45)ok[i]=1;}
 const paths=[],track=p=>{if(!p?.sample)return;const a=p.trackStart??0,l=p.trackLength??p.length;for(let s=a;s<=a+l;s+=.4){const q=p.sample(s);if(q)paths.push([q.x,q.y]);}};
 track(world.path);track(world.opposingPath);world.routes?.forEach(track);
 for(const [x,y] of paths){const cx=Math.round((x+X)*CELL),cy=Math.round((y+Y)*CELL),R=11;for(let j=-R;j<=R;j++)for(let i=-R;i<=R;i++)if(i*i+j*j<=R*R&&cx+i>=0&&cx+i<W&&cy+j>=0&&cy+j<H)ok[(cy+j)*W+cx+i]=0;}
 // 離草地邊緣幾格：先左上再右下掃兩趟
 const gap=new Uint8Array(n);for(let j=1;j<H-1;j++)for(let i=1;i<W-1;i++){const k=j*W+i;if(ok[k])gap[k]=1+Math.min(gap[k-1],gap[k-W],gap[k-W-1],gap[k-W+1],30);}
 for(let j=H-2;j>0;j--)for(let i=W-2;i>0;i--){const k=j*W+i;if(ok[k])gap[k]=Math.min(gap[k],1+Math.min(gap[k+1],gap[k+W],gap[k+W+1],gap[k+W-1]));}
 let s=seed>>>0;const rand=()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296),hash=(i,j)=>{const v=Math.sin(i*127.1+j*311.7)*43758.5453;return v-Math.floor(v);};
 const soft=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return(hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b;};
 const cells=[];for(let k=0;k<n;k++)if(gap[k]>=2)cells.push(k);
 const spot=()=>{const k=cells[Math.floor(rand()*cells.length)],i=k%W,j=(k-i)/W;return{k,gap:gap[k],up:shape[k*4+2]/255,x:(i+rand())/CELL-X,y:(j+rand())/CELL-Y,z:z[k],r:(color[k*4]/255)**2,g:(color[k*4+1]/255)**2,b:(color[k*4+2]/255)**2};};
 const area=cells.length/CELL/CELL,tufts=[],flowers=[],bushes=[],stones=[],group=new THREE.Group(),owned=[];group.name='clutter';
 const tries=(count,f)=>{for(let i=0;i<count;i++)f(spot());};
 if(cells.length>200){
  tries(Math.min(5200,area*4.2*density),p=>{const lush=soft(p.x*.35+9,p.y*.35);if(rand()>.18+lush*1.1)return;const h=(.13+.17*rand())*(.75+lush*.6);tufts.push({...p,h,w:.8+rand()*.9,t:.86+rand()*.3+lush*.05,warm:rand()});});
  tries(area*1.6*density,p=>{if(p.up<.8||soft(p.x*.5+50,p.y*.5+20)<.70||rand()>.8)return;flowers.push({...p,h:.16+rand()*.12,kind:Math.floor(soft(p.x*.12,p.y*.12+70)*3.99)});});
  tries(area*.22*density,p=>{if(p.gap<4)return;const edge=p.gap<9,hill=p.up<.93;if(rand()>(edge?.5:hill?.55:.16))return;bushes.push({...p,h:.42+rand()*.5,t:.62+rand()*.34,warm:rand()});});
  tries(area*.10*density,p=>{if(p.gap<3||rand()>.6)return;stones.push({...p,h:.07+rand()*.13,t:.8+rand()*.3});});
 }
 const dummy=new THREE.Object3D(),tone=new THREE.Color();
 function many(list,geometry,material,place,cast){owned.push(geometry,material);if(!list.length)return;const o=new THREE.InstancedMesh(geometry,material,list.length);list.forEach((p,i)=>{place(p);dummy.updateMatrix();o.setMatrixAt(i,dummy.matrix);o.setColorAt(i,tone);});o.castShadow=cast;o.receiveShadow=true;o.userData.full=list.length;o.computeBoundingSphere();group.add(o);}
 many(tufts,geometryOf(blade.v,blade.c),skyward(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide})),p=>{dummy.position.set(p.x,p.y,p.z-.02);dummy.rotation.set(0,0,p.warm*6.28);dummy.scale.set(p.w,p.w,p.h);tone.setRGB(p.r*p.t*(.66+p.warm*.22),p.g*p.t*.86,p.b*p.t*.55);},false);
 const bud=(()=>{const v=[],c=[];for(const [x,y,h] of [[0,0,1],[.09,.04,.8],[-.05,.09,.7]]){v.push(x-.012,y,0,x+.012,y,0,x,y,h);c.push(.3,.42,.2,.3,.42,.2,.36,.5,.24);const a=.042;for(let i=0;i<4;i++){const u=i*Math.PI/2,w=u+Math.PI/2;v.push(x+Math.cos(u)*a,y+Math.sin(u)*a,h,x+Math.cos(w)*a,y+Math.sin(w)*a,h,x,y,h+.16);c.push(9,9,9,9,9,9,9,9,9);}}return geometryOf(v,c);})();
 const petals=['#f2efe2','#efcf5e','#e7a0ad','#c9b6e0'];
 // 花瓣的頂點色標成 9，莖用固定的綠：同一份幾何畫得出不同花色
 const petal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:THREE.DoubleSide});petal.onBeforeCompile=q=>{q.vertexShader=q.vertexShader.replace('#include <color_vertex>','vColor=color.r>2.?instanceColor.xyz:color.xyz;');};petal.customProgramCacheKey=()=>'petal';skyward(petal);
 many(flowers,bud,petal,p=>{dummy.position.set(p.x,p.y,p.z-.01);dummy.rotation.set(0,0,p.x*9);dummy.scale.set(1.25,1.25,p.h);tone.set(petals[p.kind]);},false);
 many(bushes,bushGeometry(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,flatShading:true}),p=>{dummy.position.set(p.x,p.y,p.z-.05);dummy.rotation.set(0,0,p.warm*6.28);const w=p.h*(.9+p.warm*.5);dummy.scale.set(w,w*.9,p.h);tone.setRGB(p.r*p.t*(.78+p.warm*.2),p.g*p.t*1.08,p.b*p.t*.72);},true);
 many(stones,new THREE.IcosahedronGeometry(1,0),new THREE.MeshStandardMaterial({roughness:.95,flatShading:true}),p=>{dummy.position.set(p.x,p.y,p.z+p.h*.25);dummy.rotation.set(p.x,p.y,p.x*3);dummy.scale.set(p.h*1.5,p.h*1.15,p.h*.8);tone.setRGB(.36*p.t,.35*p.t,.31*p.t);},true);
 if(woods&&cells.length>200){
  const geometries=new Set(),materials=new Set(),trees=createTaiwanTrees({geo:g=>(geometries.add(g),g),material:m=>(materials.add(m),m),ground:new THREE.Color('#87956b'),shadowCap:.0015}),placed=[],{species,count,height:[lo,hi],slope=1.1,box}=woods;
  for(let t=0,made=0;t<count*14&&made<count;t++){const p=spot();if(p.gap<5||p.up>slope||box&&(p.x<box[0]||p.y<box[1]||p.x>box[2]||p.y>box[3]))continue;
   const h=lo+(hi-lo)*rand();if(placed.some(q=>(q.x-p.x)**2+(q.y-p.y)**2<((q.h+h)*.21)**2))continue;
   let pick=rand()*species.reduce((a,x)=>a+x[1],0),name=species[0][0];for(const [k,w] of species){if((pick-=w)<=0){name=k;break;}}
   placed.push({x:p.x,y:p.y,h});trees.plant(name,p.x,p.y,p.z-.06,h);made++;}
  trees.build(group);owned.push(...geometries,...materials);group.userData.trees=placed.length;
 }
 group.userData.counts={area:Math.round(area),tufts:tufts.length,flowers:flowers.length,bushes:bushes.length,stones:stones.length};
 return{group,
  // 手機只畫一半：每種都是隨機順序，取前半就是均勻變疏。
  lite(on){for(const o of group.children)if(o.userData.full)o.count=on?Math.ceil(o.userData.full*.45):o.userData.full;},
  dispose(){group.clear();for(const x of owned)x.dispose();}};
}
