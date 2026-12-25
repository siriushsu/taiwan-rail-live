// 場景的表面細節：草地斑駁、屋瓦、鋪面接縫、柏油與道碴的顆粒、玻璃帷幕的映影、水波。用世界座標即時算，不加貼圖、不動幾何；
// 縮小到細節不到一個像素時自動淡掉，鏡頭動的時候不會閃。顏色仍由各場景的材質決定，換時段照常。
import * as THREE from './vendor/three.module.js';

const NOISE=`varying vec3 surfAt;uniform float surfTime;uniform vec3 surfTurf;
float surfHash(vec2 p){uvec2 q=uvec2(ivec2(p))*uvec2(1597334673u,3812015801u);return float((q.x^q.y)*1597334673u)/4294967295.;}
float surfNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(surfHash(i),surfHash(i+vec2(1,0)),f.x),mix(surfHash(i+vec2(0,1)),surfHash(i+vec2(1,1)),f.x),f.y);}
float surfFade(float cycles){return 1.-smoothstep(.3,.8,cycles);}
`;
const WATER=`#include <normal_fragment_maps>
{
 vec2 q=surfAt.xy;float px=max(fwidth(q.x),fwidth(q.y)),t=surfTime,flat9=smoothstep(.9,.98,inverseTransformDirection(normal,viewMatrix).z);
 float swell=surfNoise(q*vec2(.35,.8)+vec2(t*.10,-t*.06)),chop=surfNoise(q*vec2(1.5,3.6)+vec2(-t*.22,t*.16)),lap=surfNoise(q*vec2(4.2,9.)+vec2(t*.35,-t*.2));
 float near=surfFade(px*3.6)*flat9,fine=surfFade(px*9.)*flat9;
 diffuseColor.rgb*=1.+(swell-.5)*.30*flat9+(chop-.5)*.20*near;
 diffuseColor.rgb+=vec3(.16,.19,.18)*smoothstep(.62,.86,chop*.55+lap*.45)*fine*smoothstep(.35,.7,swell);
 normal=normalize(normal+(viewMatrix*vec4((chop-.5)*.34*near+(swell-.5)*.12*flat9,(lap-.5)*.30*fine+(swell-.5)*.12*flat9,0.,0.)).xyz);
 roughnessFactor=min(roughnessFactor,.5); // 正交鏡頭加平行光，整片海的反光角度一樣，再亮滑會一整片反白
}`;
const DETAIL=`#include <normal_fragment_maps>
{
 vec3 n=inverseTransformDirection(normal,viewMatrix),c=diffuseColor.rgb;float up=n.z,top=max(c.r,max(c.g,c.b))+1e-4,low=min(c.r,min(c.g,c.b)),tint=(top-low)/top;
 vec2 q=abs(up)>.6?surfAt.xy:vec2(abs(n.x)>abs(n.y)?surfAt.y:surfAt.x,surfAt.z);float px=max(fwidth(q.x),fwidth(q.y));
 float broad=surfNoise(q*.42)*.6+surfNoise(q*1.1+17.)*.4-.5,fine=(surfNoise(q*5.5)-.5)*surfFade(px*5.5),grit=(surfNoise(q*17.)-.5)*surfFade(px*17.);
 float green=smoothstep(.02,.14,(c.g-c.r)/top)*smoothstep(.26,.42,(c.g-c.b)/top),lawn=green*smoothstep(.08,.34,up),flat9=smoothstep(.97,.99,up),wall=1.-smoothstep(.15,.35,abs(up));
 float red=smoothstep(.35,.6,(c.r-c.b)/top)*smoothstep(.25,.45,(c.r-c.g)/top),dark=1.-smoothstep(.10,.22,top),grey=1.-smoothstep(.15,.35,tint);
 // 草地：大片深淺、偏黃與偏青交錯，近看有草叢的顆粒
 vec3 grass=c*surfTurf*(1.+broad*.34+fine*.30+grit*.26)*mix(vec3(1.),vec3(1.10,1.01,.84),clamp(broad*1.6+.2,0.,1.));
 // 其他表面：一點點水漬與顆粒
 vec3 plain=c*(1.+broad*.085+fine*.05+grit*.05);
 // 斜屋頂：一列一列的瓦，沿等高線走
 float slope=smoothstep(.35,.5,up)*(1.-smoothstep(.955,.985,up))*max(red,dark*grey),row=surfAt.z*7.5/max(.2,sqrt(1.-min(up*up,.96)));
 plain*=1.-slope*surfFade(fwidth(row))*(.26*smoothstep(.72,1.,fract(row))-.07);
 // 淺色平面：廣場與月台的鋪面，每塊深淺略不同、接縫暗一點
 float slabs=flat9*(1.-smoothstep(.2,.3,tint))*smoothstep(.3,.42,top),near=surfFade(px*7.);vec2 cell=q/.92,edge=min(fract(cell),1.-fract(cell));
 plain*=1.+slabs*((surfHash(floor(cell)+3.)-.5)*.075*surfFade(px*2.)-(1.-smoothstep(.012,.03,min(edge.x,edge.y)))*.16*near);
 vec2 bay=fract(q/4.6);plain*=1.-slabs*surfFade(px*2.)*.055*max(step(.9,bay.x),step(.9,bay.y));
 // 柏油與道碴：顆粒明顯
 plain*=1.+flat9*(1.-smoothstep(.2,.26,top))*grey*(grit*.30+fine*.14);
 plain*=1.+smoothstep(.85,.95,up)*smoothstep(.29,.36,(c.r-c.b)/top)*(1.-smoothstep(.40,.47,tint))*(1.-smoothstep(.45,.55,top))*(grit*.75+fine*.25);
 // 玻璃帷幕與暗窗：斜斜的天光映影，越往上越亮
 float glassy=wall*max(smoothstep(.12,.3,(c.b-c.r)/top)*smoothstep(.0,.12,(c.g-c.r)/top)*(1.-smoothstep(.3,.42,top)),1.-smoothstep(.03,.055,top)),sheen=surfNoise(vec2((q.x+q.y*.62)*.62,7.))*.7+surfNoise(vec2((q.x+q.y*.62)*2.3,19.))*.3;
 plain=mix(plain,plain*(.82+sheen*.42)+vec3(.075,.10,.115)*smoothstep(.45,.8,sheen),glassy);
 diffuseColor.rgb=mix(plain,grass,lawn);roughnessFactor=mix(clamp(roughnessFactor+(broad*.1+fine*.12)*(1.-lawn),.04,1.),.24,glassy*.85);
}`;
const time={value:0};
export const setSurfaceTime=t=>{time.value=t%3600;};
// 這些不加：貼圖（招牌、時刻表）、透明（玻璃、水花、光斑）、金屬細件。mapped：整座場景用一張色票貼圖上色的，照貼圖的顏色判斷。
const plain=(m,mapped)=>m.isMeshStandardMaterial&&(mapped||!m.map)&&!m.transparent&&!m.userData.surface&&m.metalness<.5;
// 水面：場景標了 userData.water 的，或大片、水平、藍綠色、比地面低的薄面（同色的雨棚與玻璃不算）。
function isWater(o,m){
 if(m.userData.water)return true;const {r,g,b}=m.color;if(m.vertexColors||o.isInstancedMesh&&o.count>3||!(b>r*1.7&&g>r*1.4))return false;
 const box=new THREE.Box3().setFromObject(o),s=box.getSize(new THREE.Vector3());return box.max.z<-.3&&s.z<.12&&s.x*s.y>14&&Math.min(s.x,s.y)>1.4;
}
// turf：草皮的染色，林地可以深一點。
export function enrichSurfaces(root,{turf=[.87,.93,.74],mapped=false}={}){
 const tint={value:new THREE.Vector3(...turf)};
 const seen=new Map();root.updateMatrixWorld(true);root.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(plain(m,mapped))seen.set(m,seen.get(m)||isWater(o,m));});
 for(const [m,water] of seen){m.userData.surface=true;const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=function(s,r){before.call(this,s,r);s.uniforms.surfTime=time;s.uniforms.surfTurf=tint;
   s.vertexShader='varying vec3 surfAt;\n'+s.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
   {vec4 w=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    w=instanceMatrix*w;
   #endif
   surfAt=(modelMatrix*w).xyz;}`);
   s.fragmentShader=NOISE+s.fragmentShader.replace('#include <normal_fragment_maps>',water?WATER:DETAIL);};
  m.customProgramCacheKey=()=>key+(water?'|water':'|surface');m.needsUpdate=true;}
}
