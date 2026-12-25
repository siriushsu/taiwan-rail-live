// 車模的表面：依部位分成漆面、不鏽鋼、車頂、底盤四種質感，車窗看得進車內。只改算繪時的參數，不動 Blender 資產。
// 部位看材質名稱（建模時車頂都叫 *roof、不鏽鋼叫 *stain／*silver）與金屬度；認不出來的不改。
import * as THREE from './vendor/three.module.js';

const KEEP=/^(lamp|taillamp|led|amber|festoon.*|xmas.*|.*(led|lens|lamp|lampglass|smoke|amber))$/i;
const ROOF=/roof$|設備罩/,UNDER=/^(rubber|chassis|gerubber|e1rubber|hdhose)$|bellow$|底盤|膠輪/,SEAL=/^frame$|seam$|窗膠/,SOOT=/coal$|soot$|void$|check$|deck$/;
const STEEL=/stain$|silver$|flute$|門灰銀/;
// 不鏽鋼的髮絲紋：沿車長拉長的細紋，只擾動粗糙度與一點明暗；縮小到一條紋不到一個像素時自動淡掉，不會閃。
function brush(m){
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec3 steelAt;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsteelAt=position;');
  s.fragmentShader=`varying vec3 steelAt;
float steelHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float steelLine(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(steelHash(i),steelHash(i+vec2(1,0)),f.x),mix(steelHash(i+vec2(0,1)),steelHash(i+vec2(1,1)),f.x),f.y);}
`+s.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  vec2 steelUv=vec2(steelAt.x*1.6,(steelAt.z+steelAt.y)*46.);
  float steelFade=1.-smoothstep(.35,1.1,fwidth(steelUv.y)),steelGrain=(steelLine(steelUv)*.65+steelLine(steelUv*vec2(2.3,2.1))*.35-.5)*steelFade;
  roughnessFactor=clamp(roughnessFactor+steelGrain*.26,.12,1.);diffuseColor.rgb*=1.+steelGrain*.16;`);
 };
 m.customProgramCacheKey=()=>'steel';return m;
}
export function finishMaterial(m,name){
 // 中間車要拿原本的粗糙度對色票（garage-model.js），改之前先記下來。
 m.userData.gloss=1-m.roughness;
 if(name==='glass'){Object.assign(m,{roughness:.06,metalness:0,clearcoat:1,clearcoatRoughness:.03});return m;}
 if(KEEP.test(name))return m;
 if(SOOT.test(name))Object.assign(m,{roughness:.94,clearcoat:0,metalness:.05});
 else if(UNDER.test(name))Object.assign(m,{roughness:.82,clearcoat:0,metalness:.12});
 else if(ROOF.test(name))Object.assign(m,{roughness:.66,clearcoat:0,metalness:.18});
 else if(SEAL.test(name))Object.assign(m,{roughness:.62,clearcoat:0});
 else if(STEEL.test(name))brush(Object.assign(m,{roughness:.34,metalness:.72,clearcoat:0,envMapIntensity:1.35}));
 else if(name==='metal'||m.metalness>=.6)Object.assign(m,{roughness:Math.min(m.roughness,.32),metalness:Math.max(m.metalness,.8),clearcoat:0});
 else if(m.metalness<=.2&&m.clearcoat>0)Object.assign(m,{roughness:.46,clearcoat:.85,clearcoatRoughness:.12}); // 烤漆：底色霧、上面一層亮光漆
 return m;
}

// 車窗裡面：從玻璃往車內射一條線，看先碰到椅背、地板、天花板還是對側的窗。尺寸由這款車自己的側窗量出來。
// bench：捷運與輕軌是靠牆長椅加立桿；其餘是一排排的椅子，中間走道。
const BENCH=/^(c3\d1|val256|wenhu|airportlocal|y100|sanying|taichung|kaohsiung|danhai|ankeng|caf|citadis|emu[5679]00)/;
export function measureCabin(geometry,groupOf,id){
 const p=geometry.getAttribute('position'),n=geometry.getAttribute('normal'),index=geometry.index,x=[],z=[],y=[];
 for(let k=groupOf.start;k<groupOf.start+groupOf.count;k++){const v=index?index.getX(k):k;if(Math.abs(n.getY(v))>.8){x.push(p.getX(v));z.push(p.getZ(v));y.push(Math.abs(p.getY(v)));}}
 // 側窗只佔一小段的是機車（駕駛室），沒有客室。
 const b=new THREE.Box3().setFromBufferAttribute(p);if(z.length<30||x.reduce((a,v)=>Math.max(a,v),-1e9)-x.reduce((a,v)=>Math.min(a,v),1e9)<(b.max.x-b.min.x)*.35)return null;
 z.sort((a,b)=>a-b);y.sort((a,b)=>a-b);const at=(a,q)=>a[Math.floor((a.length-1)*q)];
 return{low:at(z,.1),high:at(z,.9),wide:at(y,.5),bench:BENCH.test(id)?1:0};
}
const INSIDE=`
uniform vec4 cabinBox;uniform vec3 cabinSun;varying vec3 cabinAt,cabinEye,cabinN;
// 回傳車內的顏色；w 是「看得進去」的程度（只有側窗有，車頭玻璃與端窗沒有）。
vec4 lookInside(){
 float side=smoothstep(.72,.9,abs(cabinN.y));if(side<=0.)return vec4(0.);
 vec3 o=cabinAt,d=normalize(cabinEye);float wide=cabinBox.z,low=cabinBox.x,high=cabinBox.y,tall=high-low,s=sign(o.y);
 if(d.y*s>-.02)return vec4(0.);
 float floorZ=low-tall*.95,roofZ=high+tall*.28,seatZ=low+tall*mix(.34,.06,cabinBox.w);
 // 對側車壁：窗的高度是亮的，窗間柱照一般窗距交錯
 float t=(-s*wide-o.y)/d.y;vec3 q=o+d*t;
 float pane=smoothstep(low-.03,low+.03,q.z)*(1.-smoothstep(high-.03,high+.03,q.z)),post=smoothstep(.06,.1,abs(fract(q.x/1.05)-.5)*1.05);
 vec3 c=mix(vec3(.34,.33,.31),cabinSun,pane*post);
 float tc=(roofZ-o.z)/d.z;if(d.z>0.&&tc<t){t=tc;q=o+d*t;c=vec3(.52,.51,.48)+vec3(.75,.74,.68)*(1.-smoothstep(.1,.16,abs(abs(q.y)-wide*.32)));}
 float tf=(floorZ-o.z)/d.z;if(d.z<0.&&tf<t){t=tf;q=o+d*t;c=vec3(.16,.17,.18);}
 if(cabinBox.w<.5){
  // 椅背：沿車長每 .92 一排，走道兩側各一組
  float pitch=.92,dir=sign(d.x);float x0=(floor(o.x/pitch+(dir>0.?1.:0.)))*pitch;
  for(int i=0;i<4;i++){float ts=(x0+dir*pitch*float(i)-o.x)/(abs(d.x)<1e-4?1e-4:d.x);if(ts<0.||ts>t)continue;vec3 r=o+d*ts;float a=abs(r.y);
   float top=seatZ-.10*smoothstep(.10,.24,abs(a-wide*.6));
   if(r.z<top&&a>wide*.2&&a<wide*.97){t=ts;q=r;c=mix(vec3(.13,.2,.3),vec3(.72,.7,.64),smoothstep(top-tall*.24,top-tall*.2,r.z));break;}}
 }else{
  // 長椅的椅背在近側與遠側車壁下緣，立桿在走道
  if(q.z<seatZ&&abs(q.y)>wide*.7)c=vec3(.16,.3,.44);
  float pitch=1.5,x0=(floor(o.x/pitch)+.5)*pitch;
  for(int i=-1;i<=1;i++){vec2 e=vec2(x0+float(i)*pitch,s*wide*.3)-o.xy;float a=dot(e,normalize(d.xy)),off=length(e-normalize(d.xy)*a);float ts=a/max(length(d.xy),1e-3);if(a>0.&&ts<t&&off<.028)c=vec3(.86,.85,.8);}
 }
 return vec4(c*mix(1.,.55,clamp(t/6.,0.,1.)),side);
}
`;
// 玻璃材質的 shader：白天看得到車內，夜晚的車窗燈（garage-coast.js）乘上同一份車內。clone() 不帶 onBeforeCompile，複製之後要再叫一次。
export function glazeCabin(m,box=m.userData.cabin){
 if(!box)return m;m.userData.cabin=box;
 const before=m.onBeforeCompile,key=m.customProgramCacheKey();
 const uniforms={cabinBox:{value:new THREE.Vector4(box.low,box.high,box.wide,box.bench)},cabinSun:{value:new THREE.Color(.95,1.02,1.08)}};
 m.onBeforeCompile=function(s,r){before.call(this,s,r);Object.assign(s.uniforms,uniforms);
  s.vertexShader='varying vec3 cabinAt,cabinEye,cabinN;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
  cabinAt=position;cabinN=normal;
  {mat3 toModel=transpose(mat3(modelViewMatrix));float k=dot(modelViewMatrix[0].xyz,modelViewMatrix[0].xyz);cabinEye=toModel*(isOrthographic?vec3(0.,0.,-1.):mvPosition.xyz)/k;}`);
  s.fragmentShader='#define GARAGE_CABIN\n'+INSIDE+s.fragmentShader.replace('#include <opaque_fragment>',`
  float cabinDay=1.;
  #if NUM_HEMI_LIGHTS > 0
  cabinDay=clamp(dot(hemisphereLights[0].skyColor,vec3(.2126,.7152,.0722))*.8,0.,1.);
  #endif
  float cabinSeen=cabinView.w*(1.-pow(1.-saturate(dot(normal,geometryViewDir)),3.));outgoingLight+=cabinView.rgb*vec3(.30,.40,.44)*cabinSeen*cabinDay;
  #include <opaque_fragment>`).replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nvec4 cabinView=lookInside();');
 };
 m.customProgramCacheKey=()=>key+'|cabin';m.needsUpdate=true;return m;
}
