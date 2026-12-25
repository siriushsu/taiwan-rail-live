// 車庫的光影：物體貼著地面與接縫處的暗部（看畫好的深度與朝向算），以及近看那一格車底的影子。
// 正交與透視鏡頭都能用；直接乘在畫好的畫面上，算繪流程、色調映射與透明底不變，這一步失敗時畫面照原樣。
import * as THREE from './vendor/three.module.js';

const FULL='varying vec2 at;void main(){at=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}';
const pass=(uniforms,fragmentShader,more)=>new THREE.ShaderMaterial({uniforms,vertexShader:FULL,fragmentShader:'precision highp float;varying vec2 at;'+fragmentShader,depthTest:false,depthWrite:false,toneMapped:false,...more});
function screen(){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
 const mesh=new THREE.Mesh(g),lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1);mesh.frustumCulled=false;
 return{draw(renderer,material,target){mesh.material=material;renderer.setRenderTarget(target);renderer.render(mesh,lens);},dispose(){g.dispose();}};
}
const paper=(w,h,more)=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false,...more});

export function createShade(renderer,taps=16){
 // 朝向＋離鏡頭多遠。實例化的物件（枕木、樹、人）照樣算；裁切面跟著畫面那一趟。
 const facing=new THREE.ShaderMaterial({side:THREE.DoubleSide,clipping:true,toneMapped:false,
  vertexShader:`#include <common>\n#include <clipping_planes_pars_vertex>\nvarying vec3 n;varying float far9;void main(){\n#include <beginnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\n#include <clipping_planes_vertex>\nn=transformedNormal;far9=-mvPosition.z;}`,
  fragmentShader:`#include <common>\n#include <clipping_planes_pars_fragment>\nvarying vec3 n;varying float far9;void main(){\n#include <clipping_planes_fragment>\ngl_FragColor=vec4(normalize(gl_FrontFacing?n:-n),far9);}`});
 const quad=screen(),view={span:{value:new THREE.Vector2()},ortho:{value:0},src:{value:null},way:{value:new THREE.Vector2()},unit:{value:1},gain:{value:1},dim:{value:null}};
 const dusk=pass(view,`uniform sampler2D src;uniform vec2 span;uniform float ortho,unit,gain;
  vec3 spot(vec2 p,float z){vec2 q=(p*2.-1.)*span;return vec3(ortho>.5?q:q*z,-z);}
  float grain(vec2 p){return fract(52.9829189*fract(dot(floor(p),vec2(.06711056,.00583715))));}
  void main(){
   vec4 g=texture2D(src,at);float away=ortho>.5?1.:1.-smoothstep(45.,110.,g.w);if(g.w<=0.||away<=0.){gl_FragColor=vec4(1.,max(g.w,0.),0.,1.);return;}
   vec3 P=spot(at,g.w),n=g.xyz;float turn=grain(gl_FragCoord.xy)*6.2832,shift=grain(gl_FragCoord.yx+7.),sum=0.,see=ortho>.5?1.:g.w;P+=n*unit*.012;
   // away：透視鏡頭看出去的遠景（海平線、小島）不算暗部，留給空氣的霧感。
   // 近的一圈看接縫與把手，遠的一圈看車底、屋簷與牆角
   for(int i=0;i<TAPS;i++){
    float k=(float(i)+.5+.4*shift)/float(TAPS),a=turn+float(i)*2.39996,R=unit*(mod(float(i),2.)<.5?.16:.62);
    vec2 o=vec2(cos(a),sin(a))*sqrt(k)*min(vec2(R)/(span*2.*see),vec2(.2));vec4 h=texture2D(src,at+o);if(h.w<=0.)continue;
    vec3 v=spot(at+o,h.w)-P;float d2=dot(v,v);sum+=max(0.,dot(v,n)-unit*.012)/sqrt(d2+unit*unit*.0006)*max(0.,1.-d2/(R*R));
   }
   gl_FragColor=vec4(1.-clamp(sum/float(TAPS)*gain,0.,.84)*away,g.w,0.,1.);
  }`,{defines:{TAPS:taps}});
 // 抹平雜點，不越過物體的邊緣
 const calm=pass(view,`uniform sampler2D src;uniform vec2 way;uniform float unit;void main(){vec4 c=texture2D(src,at);float s=c.x,w=1.;
  for(int i=1;i<=3;i++)for(int k=-1;k<=1;k+=2){vec2 q=texture2D(src,at+way*float(i*k)).xy;float g=exp(-float(i*i)*.12)*max(0.,1.-abs(q.y-c.y)/(unit*.22));s+=q.x*g;w+=g;}gl_FragColor=vec4(s/w,c.y,0.,1.);}`);
 const end=pass(view,`uniform sampler2D dim;void main(){float k=texture2D(dim,at).x;gl_FragColor=vec4(pow(vec3(k),vec3(1.12,1.04,.96)),1.);}`,
  {transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor});
 // 場景的鏡頭在 100 單位外，16 位元浮點的深度一格就有 .06，斜坡會出現一圈一圈的紋；裝置支援就用 32 位元。
 const deep=renderer.extensions.has('EXT_color_buffer_float')?THREE.FloatType:THREE.HalfFloatType;
 let near=null,dim=[],hidden=[];
 const drop=()=>{near?.dispose();dim.forEach(t=>t.dispose());near=null;dim=[];};
 return{
  // 畫完那一格之後呼叫。unit：車寬 1.25 時是 1；strength：暗部的份量。clips：穿越場景的裁切面，只裁 clipped 這幾列車，場景本身不裁。
  draw(scene,camera,w,h,{unit=1,strength=1,clips=null,clipped=[]}={}){
   const k=Math.min(1,Math.sqrt(1.5e6/(w*h))),sw=Math.max(1,Math.round(w*k)),sh=Math.max(1,Math.round(h*k));
   if(!near||near.width!==sw||near.height!==sh){drop();near=paper(sw,sh,{minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,type:deep});dim=[paper(sw,sh,{depthBuffer:false}),paper(sw,sh,{depthBuffer:false})];}
   const {autoClear}=renderer,{autoUpdate,enabled}=renderer.shadowMap,{background,overrideMaterial}=scene,color=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha();
   // 透明、發光片、線不擋光：水面、光暈、電線、影子片
   scene.traverseVisible(o=>{if((o.isMesh||o.isLine||o.isPoints||o.isSprite)&&(!o.isMesh||[].concat(o.material).every(m=>m.transparent||!m.depthWrite||!m.colorWrite))){hidden.push(o);}});
   for(const o of hidden)o.visible=false;
   try{
    renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;scene.background=null;scene.overrideMaterial=facing;facing.clippingPlanes=null;renderer.setClearColor(0,0);renderer.setRenderTarget(near);
    const cut=clips?clipped.filter(o=>o.visible):[];for(const o of cut)o.visible=false;renderer.render(scene,camera);for(const o of cut)o.visible=true;
    if(cut.length){const rest=scene.children.filter(o=>o.visible&&!cut.includes(o));for(const o of rest)o.visible=false;facing.clippingPlanes=clips;renderer.autoClear=false;try{renderer.render(scene,camera);}finally{for(const o of rest)o.visible=true;facing.clippingPlanes=null;}}
    const e=camera.projectionMatrix.elements;view.span.value.set(1/e[0],1/e[5]);view.ortho.value=camera.isOrthographicCamera?1:0;view.unit.value=unit;view.gain.value=2.6*strength;
    renderer.autoClear=false;view.src.value=near.texture;quad.draw(renderer,dusk,dim[0]);
    view.src.value=dim[0].texture;view.way.value.set(1/sw,0);quad.draw(renderer,calm,dim[1]);view.src.value=dim[1].texture;view.way.value.set(0,1/sh);quad.draw(renderer,calm,dim[0]);
    view.dim.value=dim[0].texture;quad.draw(renderer,end,null);
   }finally{
    for(const o of hidden)o.visible=true;hidden=[];renderer.setRenderTarget(null);renderer.autoClear=autoClear;renderer.shadowMap.autoUpdate=autoUpdate;renderer.shadowMap.enabled=enabled;scene.background=background;scene.overrideMaterial=overrideMaterial;renderer.setClearColor(color,alpha);
   }
  },
  dispose(){drop();quad.dispose();for(const m of [facing,dusk,calm,end])m.dispose();}
 };
}

const SOFT_SUN=`
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
float softSun(){vec3 p=vDirectionalShadowCoord[0].xyz/vDirectionalShadowCoord[0].w;if(p.z>1.||any(lessThan(p.xy,vec2(.014)))||any(greaterThan(p.xy,vec2(.986))))return 1.;p.z+=directionalLightShadows[0].shadowBias;float turn=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.2832,gap=0.,hit=0.,lit=0.;
 for(int i=0;i<10;i++){float a=turn+float(i)*2.39996,d=unpackRGBAToDepth(texture2D(directionalShadowMap[0],p.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/10.)*.013));if(d<p.z){gap+=p.z-d;hit+=1.;}}
 if(hit<.5)return 1.;float wide=clamp(gap/hit*.1,.0012,.013);
 for(int i=0;i<24;i++){float a=turn+float(i)*2.39996;lit+=texture2DCompare(directionalShadowMap[0],p.xy+vec2(cos(a),sin(a))*sqrt((float(i)+.5)/24.)*wide,p.z);}
 return lit/24.;}
#else
float softSun(){return 1.;}
#endif
`;
// 近看那一格：車底貼地的影子。從地面往上看一次車底離地多高，暈開後鋪在地上；車不動，換車才重算。
export function createContact(renderer){
 const size=512,near=paper(size,size),swap=paper(size,size,{depthBuffer:false}),lens=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quad=screen(),reach={value:1};
 const under=new THREE.ShaderMaterial({side:THREE.DoubleSide,toneMapped:false,uniforms:{reach},vertexShader:'varying float up;uniform float reach;void main(){vec4 p=modelMatrix*vec4(position,1.);vec4 q=viewMatrix*p;up=-q.z/reach;gl_Position=projectionMatrix*q;}',fragmentShader:'varying float up;void main(){gl_FragColor=vec4(0.,0.,0.,pow(clamp(1.-up,0.,1.),1.6));}'});
 const u={src:{value:near.texture},way:{value:new THREE.Vector2()}},soft=pass(u,'uniform sampler2D src;uniform vec2 way;void main(){float s=0.,w=0.;for(int i=-7;i<=7;i++){float g=exp(-float(i*i)*.05);s+=texture2D(src,at+way*float(i)).a*g;w+=g;}gl_FragColor=vec4(0.,0.,0.,s/w);}');
 const geometry=new THREE.PlaneGeometry(2,2),material=new THREE.MeshBasicMaterial({map:near.texture,color:'#2b2a26',transparent:true,opacity:.62,depthWrite:false,toneMapped:false}),sunMaterial=new THREE.ShadowMaterial({color:'#2b2a26',opacity:.2});
 // 取景只照車身抓，影子會比車身寬：靠近畫布邊緣就淡掉，不會被邊緣切出一條直線。frame＝畫布像素。
 const frame={value:new THREE.Vector2(1,1)};
 for(const m of [material,sunMaterial]){m.onBeforeCompile=s=>{s.uniforms.frame=frame;s.fragmentShader='uniform vec2 frame;\n'+s.fragmentShader.replace('#include <colorspace_fragment>','#include <colorspace_fragment>\nvec2 rim=smoothstep(vec2(4.),vec2(frame.y*.1),min(gl_FragCoord.xy,frame-gl_FragCoord.xy));gl_FragColor.a*=rim.x*rim.y;')
   // 主光的影子離車越遠越柔：先找擋光的東西離地多遠，再決定抹開多寬。
   if(m===sunMaterial)s.fragmentShader=s.fragmentShader.replace('void main() {',SOFT_SUN+'void main() {').replace('getShadowMask()','softSun()');};m.customProgramCacheKey=()=>'garage-ground-rim'+(m===sunMaterial?'|soft':'');}
 const group=new THREE.Group(),contact=new THREE.Mesh(geometry,material),ground=new THREE.Mesh(geometry,sunMaterial);ground.receiveShadow=true;contact.renderOrder=1;group.add(ground,contact);
 return{group,frame:frame.value,
  update(root,box){
   const c=box.getCenter(new THREE.Vector3()),s=box.getSize(new THREE.Vector3()),hx=s.x*.5+s.y*.45,hy=s.y*.5+s.y*.45,z=box.min.z;reach.value=s.z*.42;
   Object.assign(lens,{left:-hx,right:hx,top:hy,bottom:-hy,near:0,far:s.z});lens.position.set(c.x,c.y,z-.001);lens.up.set(0,1,0);lens.lookAt(c.x,c.y,z+1);lens.updateProjectionMatrix();lens.updateMatrixWorld();
   const shell=new THREE.Scene(),home=root.parent,color=renderer.getClearColor(new THREE.Color()),alpha=renderer.getClearAlpha(),{autoClear}=renderer,{autoUpdate}=renderer.shadowMap;
   shell.overrideMaterial=under;shell.add(root);renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;renderer.setClearColor(0,0);
   renderer.setRenderTarget(near);renderer.render(shell,lens);home?.add(root);
   for(const r of [1.6,2.6]){u.src.value=near.texture;u.way.value.set(r/size*hy/hx,0);quad.draw(renderer,soft,swap);u.src.value=swap.texture;u.way.value.set(0,r/size);quad.draw(renderer,soft,near);}
   renderer.setRenderTarget(null);renderer.autoClear=autoClear;renderer.shadowMap.autoUpdate=autoUpdate;renderer.setClearColor(color,alpha);
   // 從下往上看，畫面左右跟地面的 x 相反
   contact.position.set(c.x,c.y,z+.004);contact.scale.set(-hx,hy,1);material.side=THREE.DoubleSide;ground.position.set(c.x,c.y,z);ground.scale.set(s.x*1.6,s.x*1.6,1);
  },
  dispose(){near.dispose();swap.dispose();quad.dispose();geometry.dispose();for(const m of [under,soft,material,sunMaterial])m.dispose();}
 };
}

// 攝影棚：上方一長條柔光、左前大片主光、右後冷色輪廓光，地面暗一點，亮光漆與玻璃才有一條一條的反光。
export function createStudio(renderer){
 const scene=new THREE.Scene(),dome=new THREE.SphereGeometry(40,32,20),plane=new THREE.PlaneGeometry(1,1),mats=[];
 const sky=new THREE.ShaderMaterial({side:THREE.BackSide,toneMapped:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 d;void main(){float h=normalize(d).z;vec3 c=mix(vec3(.27,.28,.30),vec3(.38,.42,.48),smoothstep(0.,.9,h));c=mix(c,vec3(.36,.335,.29),smoothstep(.0,-.4,h));gl_FragColor=vec4(c,1.);}'});mats.push(sky);scene.add(new THREE.Mesh(dome,sky));
 const soft=(pos,size,rgb)=>{const m=new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,uniforms:{rgb:{value:new THREE.Vector3(...rgb)}},vertexShader:'varying vec2 p;void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 p;uniform vec3 rgb;void main(){vec2 e=1.-smoothstep(vec2(.72),vec2(1.),abs(p));gl_FragColor=vec4(rgb*e.x*e.y,1.);}'}),o=new THREE.Mesh(plane,m);o.position.set(...pos);o.up.set(0,0,1);o.lookAt(0,0,0);o.scale.set(...size,1);mats.push(m);scene.add(o);};
 soft([0,-4,16],[34,1.6],[4.8,4.65,4.35]);soft([4,-17,8.5],[22,2.6],[3.4,3.25,3]);soft([-6,17,7],[22,2],[1.9,2.2,2.7]);soft([18,2,6.5],[7,3.4],[2.6,2.6,2.6]);
 const pmrem=new THREE.PMREMGenerator(renderer),target=pmrem.fromScene(scene,.015,.1,80);pmrem.dispose();dome.dispose();plane.dispose();mats.forEach(m=>m.dispose());return target;
}

// 場景頁的天光：天頂、地平線、地面三段漸層，太陽那一側亮一點。平均亮度照原本的單色環境，只多了方向，側面與屋簷下才分得出深淺。
const SKY={day:[[.42,.55,.68],[.52,.55,.55],[.20,.20,.165],[.5,.45,.34]],sunset:[[.34,.38,.50],[.62,.48,.38],[.21,.165,.135],[1.1,.58,.26]],night:[[.30,.38,.52],[.40,.45,.52],[.15,.17,.21],[.12,.15,.2]]};
export function createSky(renderer,period,sun){
 const [top,rim,ground,glow]=SKY[period].map(c=>({value:new THREE.Vector3(...c)})),scene=new THREE.Scene(),dome=new THREE.SphereGeometry(40,32,20);
 const m=new THREE.ShaderMaterial({side:THREE.BackSide,toneMapped:false,uniforms:{top,rim,ground,glow,sun:{value:sun.clone().normalize()}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec3 d;uniform vec3 top,rim,ground,glow,sun;void main(){vec3 n=normalize(d),c=mix(rim,top,smoothstep(0.,.7,n.z));c=mix(c,ground,smoothstep(.02,-.25,n.z));c+=glow*pow(max(0.,dot(n,sun)),6.);gl_FragColor=vec4(c,1.);}'});
 scene.add(new THREE.Mesh(dome,m));const pmrem=new THREE.PMREMGenerator(renderer),target=pmrem.fromScene(scene,.02,.1,80);pmrem.dispose();dome.dispose();m.dispose();return target;
}
