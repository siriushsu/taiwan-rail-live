import * as T from "../../three.js";
import { environment } from "./surface.js";
let env, refs = 0;
function reflect135() {
  refs++;
  return env ??= environment((w, h, draw) => {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    draw(c.getContext("2d"), w, h);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  });
}
const vertexShader = `
uniform mat4 pose[16],viewPose137[16];
attribute vec3 color136;attribute vec4 tag136;
uniform float fade136[16];
varying vec3 face136,where136,at136,pigment136,flag136;
varying vec2 pixel136;varying float opacity136;
void main(){
 int i=int(tag136.x+.5);
 mat4 p=modelMatrix*pose[i];
 where136=(p*vec4(position,1.)).xyz;
 face136=normalize(mat3(p)*normal);
 at136=position;pixel136=uv;flag136=tag136.xyz;opacity136=mix(1.,fade136[i],tag136.w);pigment136=color136;
 vec4 eyePoint=viewPose137[i]*vec4(position,1.);
 gl_Position=projectionMatrix*eyePoint;
}`;
const fragmentShader = `
uniform vec4 weather;
uniform sampler2D atlas,hue136,env135;
vec4 read136(vec2 at){
 vec2 ya=texture2D(atlas,at).rg;
 vec2 cr=texture2D(hue136,at).rg-vec2(128./255.);
 vec3 rgb=clamp(vec3(ya.x)+vec3(1.402*cr.y,-.344136*cr.x-.714136*cr.y,1.772*cr.x),0.,1.);
 return vec4(rgb,ya.y);
}
uniform int family;uniform float cap137,depth137;uniform vec4 sign136;
varying vec3 face136,where136,at136,pigment136,flag136;
varying vec2 pixel136;varying float opacity136;
float band(float y,float a,float b){
 float s=clamp(fwidth(y)*.56,.002,.07);
 return smoothstep(a-s,a+s,y)*(1.-smoothstep(b-s,b+s,y));
}
void main(){
 if(opacity136<.001)discard;
 int mode=int(flag136.y+.5);
 float night=weather.x, rain=weather.y, tunnel=weather.z, shade=weather.w;
 vec3 eye=normalize(cameraPosition-where136), n=normalize(face136);
 vec3 ref=reflect(-eye,n);
 float rim=pow(1.-clamp(abs(dot(eye,n)),.0,1.),3.);
 float range=length(where136-cameraPosition);
 vec2 angle=vec2(.5+atan(ref.z,ref.x)*.159155,.5-ref.y*.49);
 vec3 env=texture2D(env135,angle).rgb;
 float dark=max(tunnel,night), y=at136.y;
 vec3 sky=mix(vec3(.17,.206,.193),vec3(.65,.795,.948),smoothstep(-.27,.26,ref.y));
 sky=mix(sky,vec3(.085,.09,.10),tunnel);
 vec3 incident=mix(sky,env,.415)*(1.-.71*dark);
 float glint=pow(max(0.,dot(ref,normalize(vec3(.62,.68,.31)))),24.);
 float ao=smoothstep(.03,1.31,y);
 float light=(.61+.25*max(0.,dot(n,normalize(vec3(.51,.83,.33))))+.14*n.y)*mix(.45,1.,ao);
 light*=mix(1.,.31,night)*shade*(1.-.17*rain);
 vec3 pigment=pigment136;
 float metal=mode==1?.6:mode==2&&family!=1?.32:0.;
 vec4 src=read136(pixel136);
 if(flag136.z>.5) pigment=pow(src.rgb,vec3(2.2));
 if(mode==2){
  if(family==0){
   pigment=mix(pigment,vec3(.008,.092,.27),band(y,1.462,1.618));
   pigment=mix(pigment,vec3(.97,.6,.018),band(y,1.618,1.774)+band(y,3.159,3.252));
  }else if(family==1){
   pigment=mix(pigment,vec3(.012,.021,.028),band(y,2.91,3.136));
   pigment=mix(pigment,vec3(.73,.04,.055),band(abs(at136.z),9.55,9.695)*band(y,1.30,2.9));
  }else if(family==2){
   pigment=mix(pigment,vec3(.76,.157,.012),band(y,1.47,1.608));
   pigment=mix(pigment,vec3(1.,.539,.026),band(y,1.608,1.758));
  }else{
   pigment=mix(pigment,vec3(.011,.092,.295),band(y,1.395,1.452)+band(y,1.508,1.753));
  }
  float aa=1.-smoothstep(.003,.042,fwidth(y));
  float rib=(.5+.5*cos(106.8*y))*aa;
  if(family!=1)pigment*=1.-.10*rib*band(y,1.062,1.404);
  pigment*=1.-.15*band(y,3.119,3.149);
  float grain=1.-smoothstep(.007,.052,fwidth(y));
  float wear=.015*grain*sin(y*164.+.6*cos(1.47*at136.z));
  float shine=smoothstep(.0,.034,y-1.075)*(1.-smoothstep(1.14,1.32,y));
  pigment*=1.+(family==1?.02:.098)*shine+wear;
  pigment*=1.-.18*(1.-smoothstep(.91,1.08,y));
 }
 vec3 result=pigment*light;
 if(metal>.0){
  float brush=sin(at136.y*379.)*.031*(1.-smoothstep(.001,.009,fwidth(y)));
  result=result*(1.-metal*.31+brush)+incident*(metal*.29+rim*.1)+glint*.23*metal;
 }
 if(mode==9||mode==10){
  float brush=sin(at136.y*348.)*.038*(1.-smoothstep(.001,.011,fwidth(y)));
  float rib=band(y,.995,1.4)*(.5+.5*cos(112.*y))*(1.-smoothstep(.006,.039,fwidth(y)));
  result*=1.+(mode==9?brush-.13*rib:.0);
  result+=incident*(mode==9?.125+.09*rim:.018+.04*rim)+glint*(mode==9?.145:.05);
 }
 if(mode==4||mode==5){
  vec2 cabin=vec2(fract(at136.z*.246+eye.z*.19+.31+flag136.x*.386),clamp((cap137-y)*depth137,.002,.992));
  vec3 room=read136((vec2(255.,679.)+vec2(478.,153.)*cabin)/1024.).rgb;
  float inside=mode==5?.054:mix(.20,.89,dark)*(.95+.05*cos(at136.z*1.27+flag136.x));
  // 厚玻璃上下緣微暗，窗簾和內側座椅保留亮度落差。
  inside*=.81+.19*smoothstep(1.82,2.08,y);
  vec3 glass=vec3(.008,.024,.038)+pow(room,vec3(2.2))*inside+incident*mix(.20,.58,rim);
  glass+=smoothstep(.1,.45,ref.y)*vec3(.046,.089,.13)*(1.-dark);
  if(mode==5)glass*=.79;
  if(mode==5&&family<0)glass=mix(glass,vec3(.009,.023,.036)+incident*(.068+.16*rim),.56);
  result=mix(result,glass,1.-src.a);
  vec2 at9=abs(pixel136-sign136.xy);if(mode==5&&at9.x<sign136.z&&at9.y<sign136.w&&src.r>.74&&src.g>.26&&src.b<.43)result+=pigment*.67;
 }
 if(mode==6)result+=pigment*(.36+.53*dark);
 if(mode==7||mode==8){
  float r=length(pixel136-.5)*2.;
  if(r>1.)discard;
  vec3 lens=mode==7?vec3(1.,.952,.766):vec3(1.,.012,.008);
  float rings=.054*cos(r*32.)*(1.-smoothstep(9.,21.,range));
  result=lens*(.28+1.28*(1.-r*r)+rings)+incident*.09;
  result+=smoothstep(.86,.94,r)*(1.-smoothstep(.96,1.,r))*.19;
 }
 float fog=1.-exp(-.000004*range*range);
 result=mix(result,mix(vec3(.715,.79,.83),vec3(.027,.033,.05),dark),fog);
 gl_FragColor=vec4(result,opacity136);
 #include <colorspace_fragment>
}`;
export function shellMaterial(c, atlas, pose) {
  const weather = new T.Vector4(0, 0, 0, 1);
  const mat = new T.ShaderMaterial({ side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, vertexShader, fragmentShader, uniforms: {
    viewPose137: { value: pose.map(() => new T.Matrix4()) },
    depth137: { value: c.windowH ? 0.97 / c.windowH : 0.96 },
    cap137: { value: c.paneY ? c.paneY + c.windowH * 0.5 : 2.91 },
    fade136: { value: new Float32Array(16) },
    sign136: { value: new T.Vector4(...(c.sign ? [c.sign[0], c.sign[1], c.sign[2] / 2, c.sign[3] / 2] : [-9, -9, 0, 0]).map((a) => a / 1024)) },
    family: { value: ["emu800", "emu3000", "dr1000", "c381"].indexOf(c.id) },
    weather: { value: weather },
    atlas: { value: atlas.light },
    hue136: { value: atlas.chroma },
    env135: { value: reflect135() },
    pose: { value: pose }
  } });
  mat.name = "train136 " + c.title;
  mat.addEventListener("dispose", () => {
    if (!--refs) {
      env.dispose();
      env = null;
    }
    atlas.light.dispose();
    atlas.chroma.dispose();
  });
  return mat;
}
