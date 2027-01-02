// 新自強以外各款車的車身質感。日光、倒影、雨水與新自強共用；車窗位置、車內顏色由 cars.mjs 給。
import { NATURE, FRONT, common } from './skin.mjs';
import { CUT, holesOf } from './cars.mjs';
const HEAD = NATURE.replace(/uniform vec4 bays90\[16\];.*$/m, `uniform vec4 bays90[16],pane90[16],door90[16],side90[16],body90[16];uniform sampler2D seats90;
uniform vec4 room90;uniform vec3 cloth90,cover90,back90,wall90,sill90,floor90,ceil90;uniform float cols90[5],leaf90,beam9;uniform int ncol90;`) + CUT + `
// 遠處車廂的裡面：依視線算出碰到的座椅、乘客、對側車窗或天花板。座位表跟近處的立體車廂同一份
vec3 cabin90(vec3 at,vec3 d,float dark){
 int car=int(flag136.x+.5);vec4 bay=bays90[car],g=pane90[car],dr=door90[car];float side=sign(at.x),W=room90.z,F=room90.x;bool bench=room90.w>.5;vec3 p=vec3((W-.02)*side,at.y,at.z);
 vec3 day=hemiSky90*.13+sunCol90*.03,lamp=day+vec3(1.,.965,.9)*mix(.14,.6,dark),view=mix(haze90*.72,vec3(.02,.025,.035),dark);
 float best=2.*W/max(1e-4,abs(d.x));vec3 q=p+d*best;vec4 c=cut90(q.z,car);
 vec3 col=mix(sill90,wall90,step(g.x-g.y*.5-.06,q.y));if(bench&&c.w>.12)col=mix(col,cloth90,step(F+.42,q.y)*step(q.y,F+.88));col*=lamp;
 float e=min(hole90(c.x+.03,abs(q.y-g.x)-(g.y*.5-.04),.08),hole90(c.y,abs(q.y-dr.x)-dr.y,.05));
 col=mix(view*(.75+.5*n90(vec2(q.z*.6,q.y*1.3))),col,smoothstep(-.01,.01,e));
 if(d.y>0.){float t=(room90.y-p.y)/d.y;if(t<best){best=t;q=p+d*t;col=ceil90*lamp*(.8+1.5*(1.-smoothstep(.04,.08,abs(abs(q.x)-.5))));}}
 if(d.y<0.){float t=(F-p.y)/d.y;if(t<best){best=t;q=p+d*t;col=floor90*lamp*.7;}}
 if(bay.z<.5)return col*(1.-.3*smoothstep(0.,6.,best));
 float dz=abs(d.z)<1e-4?1e-4:d.z,s=sign(dz);
 if(!bench){
  float r=(p.z-bay.x)/bay.y+bay.w*.3/bay.y;r=s>0.?ceil(r):floor(r);
  for(int i=0;i<5;i++){
   float t=(bay.x+r*bay.y-bay.w*.3-p.z)/dz;if(t>=best)break;vec3 k=p+d*t;
   if(r>-.5&&r<bay.z-.5){float u=9.;for(int j=0;j<ncol90;j++){float v=k.x-cols90[j];if(abs(v)<abs(u))u=v;}
    float b=box90(vec2(u,k.y-F-.78),vec2(.215,.36),.07);
    if(b<0.){float front=step(0.,-s*bay.w);col=mix(mix(cloth90,back90,1.-front),cover90,1.-smoothstep(-.01,.01,box90(vec2(u,k.y-F-1.04),vec2(.17,.1),.03)))*lamp*(.6+.4*smoothstep(F+.25,F+1.05,k.y));best=t;break;}}
   r+=s;
  }
 }
 for(int i=0;i<ncol90;i++){
  float x=cols90[i],stand=bench&&i>1?.42:0.,row=clamp(floor((p.z+d.z*(x-p.x)/(abs(d.x)<1e-4?1e-4:d.x)-bay.x)/bay.y+.5),0.,bay.z-1.);
  vec4 who=texelFetch(seats90,ivec2(int(row)*ncol90+i,car),0);if(who.a<.2)continue;
  float back=bench?0.:bay.w;vec3 o=vec3(x,F+1.185+stand,bay.x+row*bay.y-back*.05),w=(o-p)/vec3(.082,.118,.1),v=d/vec3(.082,.118,.1);float A=dot(v,v),t=dot(w,v)/A,h=dot(w,w)-t*t*A;
  if(h<1.&&t>0.&&t<best){t-=sqrt((1.-h)/A);vec3 k=normalize((p+d*t-o)/vec3(.082,.118,.1));best=t;
   col=mix(vec3(.022,.018,.016)*(1.+2.*fract(who.a*17.)),vec3(.47,.3,.21),smoothstep(.02,.2,(bench?-sign(x)*k.x:k.z*bay.w)-.75*k.y-.05))*lamp*(.75+.35*k.y);}
  vec3 m=vec3(bench?.14:.215,.27+stand*.2,bench?.215:.125);o.y=F+.78+stand;o.z-=back*.04;w=(o-p)/m;v=d/m;A=dot(v,v);t=dot(w,v)/A;h=dot(w,w)-t*t*A;
  if(h<1.&&t>0.){t-=sqrt((1.-h)/A);if(t<best){vec3 k=normalize((p+d*t-o)/m);best=t;col=pow(who.rgb,vec3(2.2))*lamp*(.72+.4*k.y);}}
 }
 return col*(1.-.3*smoothstep(0.,6.,best));
}`;
// 車殼是整片的，近處車廂要在車窗、車門窗與駕駛室側窗的位置挖洞
const HOLES = `
 int car90=int(flag136.x+.5);bool hull90=mode==2||mode==9||mode==10,open=open90[car90]>.5;vec4 cut9=cut90(at136.z,car90),pane9=pane90[car90],body9=body90[car90];
 float glass9=hole90(cut9.x+.02,abs(at136.y-pane9.x)-(pane9.y*.5-.02),pane9.z);
#ifndef GLASS90
 if(open&&mode==0&&pane9.w>0.&&abs(at136.z)>pane9.w-.03&&abs(at136.x)<1.12&&at136.y>.36&&at136.y<2.7)discard; // 電車的車廂之間是通的
 if(hull90&&open&&at136.y<body9.y+.4){
  if(glass9<-.018)discard;
  if(hole90(cut9.y-.012,abs(at136.y-door90[car90].x)-door90[car90].y-.012,.03)<0.)discard;
  if(hole90(cut9.z-.012,abs(at136.y-side90[car90].x)-side90[car90].y-.012,.03)<0.)discard;
 }
#endif`;
const PANE = `
#ifdef GLASS90
 {float f=.075+.8*pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.),a=.2;vec3 g=incident*f;
  if(mode==5&&abs(at136.z)>body9.x){a=.5;f*=.8;g=incident*f;}
  if(wet90>0.){float k=min(1.,drop90.z);g+=incident*.2*k;a=mix(a,.42,k);}
  float air=exp(-mist90*mist90*range*range);g=g*air+haze90*(1.-air)*a;
  gl_FragColor=vec4(g*keep90,(a+f*.6)*keep90);
  #include <colorspace_fragment>
  return;}
#endif
`;
const swaps = [
  ['result=lens*(.28+1.28*(1.-r*r)+rings)+incident*.09;', 'result=lens*(.28+1.28*(1.-r*r)+rings)*(mode==7?beam9:1.)+incident*.09;'],
  [FRONT, `void main(){\n if(opacity136<.001)discard;\n vec3 drop90=vec3(0.);float gloss90=0.;`],
  ['int mode=int(flag136.y+.5);', 'int mode=int(flag136.y+.5);' + HOLES],
  ['n=normalize(face136);', `n=normalize(face136);
 vec3 lat90=normalize(vec3(face136.x,1e-5,face136.z));
 if(hull90&&body9.y<50.){float th=smoothstep(body9.y,body9.z,at136.y)*1.42;n=normalize(lat90*cos(th)+vec3(0.,1.,0.)*sin(th));}
 if(wet90>.01){
  bool lid=n.y>.93;float up90=at136.y<body9.y?at136.y:body9.y+.85*smoothstep(body9.y,body9.z,at136.y);drop90=lid?rings90(vec2(at136.x,at136.z)):n.y>-.3?water90(vec2(at136.z*(abs(at136.x)>.3?1.:0.)+at136.x*(abs(at136.x)>.3?0.:1.),up90)):vec3(0.);
  vec3 along=normalize(cross(vec3(0.,1.,0.),lat90));
  n=normalize(n+(lid?vec3(drop90.x,0.,drop90.y)*.34:along*drop90.x*.42+vec3(0.,1.,0.)*drop90.y*.42)*min(1.,drop90.z));
 }`],
  ...common,
  ['float ao=smoothstep(.03,1.31,y);', 'float ao=smoothstep(.03,1.31,y*body9.w);'],
  ['float down90=1.-smoothstep(.12,1.25,y);', 'float down90=1.-smoothstep(.12,1.25,y*body9.w);'],
  ['vec3 result=pigment*light;', `if(hull90||mode==0||mode==1){
  float dust=(1.-smoothstep(.95,1.75,y*body9.w))*(.45+.55*n90(vec2(at136.z*1.7+flag136.x*9.,y*2.6)))*.24+.05*smoothstep(.55,.9,n90(vec2(at136.z*13.+flag136.x*31.,y*.7)))*step(.8,y);
  if(hull90)pigment=mix(pigment,vec3(.3,.265,.21),dust*(1.-.5*wet90));
 }
 pigment*=1.-wet90*(hull90?.17:.34);
 vec3 result=pigment*light;
 if(hull90||mode==5&&abs(at136.z)>body9.x&&src.a>.9){float f=mode==5?.022+.2*rim:mode==10?.045+.6*rim:.05+.4*rim;gloss90=f*(1.+.9*wet90);result=mix(result,incident,clamp(gloss90*(n.y>.5?.62:1.),0.,.8))+sunCol90*.09*glint;}
 if((mode==0||mode==1)&&wet90>0.)result+=incident*wet90*(.07+.5*rim);`],
  ['if(mode==4||mode==5){', `
 bool seat90=mode==4&&pixel136.x>465./1024.&&pixel136.x<813./1024.&&pixel136.y<215./1024.;
 // 細長的門窗、落地窗：玻璃範圍用開孔表算，不看貼圖的透明度，遠處才不會糊成斑點
 if(leaf90>.5&&mode==4&&!seat90){float e=hole90(cut9.y+.02,abs(at136.y-door90[car90].x)-door90[car90].y+.02,.07),aa=clamp(fwidth(at136.y)+fwidth(at136.z),.002,.08);src.a=smoothstep(-aa,aa,e);}
#ifdef GLASS90
 float keep90=1.;if(!open||mode!=4&&mode!=5)discard;
#endif
 if(seat90&&fine90>.5){
  float e=glass9,aa=clamp(fwidth(e),.0005,.05);
  if(e>aa*.4)discard;
#ifdef GLASS90
  if(e>-.034)discard;
#else
  if(open&&e<-.036)discard;
#endif
  float rimG=pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.);
#ifndef GLASS90
  vec3 g=vec3(0.);if(e<-.03)g=cabin90(at136,-normalize(look90),dark)*vec3(.46,.53,.52)+incident*(.055+.85*rimG);
  if(wet90>0.)g=mix(g,g*.86+incident*.2,min(1.,drop90.z));
  float gasket=smoothstep(-.036-aa,-.036,e);
  result=mix(g,vec3(.012,.014,.016)+incident*.035,gasket);
  result+=vec3(.5)*light*(1.-smoothstep(.0,.004+aa,abs(e+.004)))*.4;
#endif
 }else if(mode==4||mode==5){
#ifdef GLASS90
  keep90=1.-src.a;if(keep90<.3)discard;
#else
  if(open&&src.a<.5)discard;
  if(open&&src.a<.995)result=mix(vec3(.012)+incident*.03,result,smoothstep(.93,.995,src.a));
  result=mix(vec3(dot(result,vec3(.3333))),result,smoothstep(.12,.28,dot(src.rgb,vec3(.3,.59,.11))));
#endif
`],
  ['float fog=1.-exp(-.000004*range*range);', PANE + `if(wet90>0.&&!(seat90&&fine90>.5)){float k=min(1.,drop90.z)*(mode==4||mode==5||hull90?1.:.4);result=mix(result,result*.84+incident*(hull90?.17:.24),k);}
 float fog=1.-exp(-mist90*mist90*range*range);`]
];
export const linear = hex => { const h = parseInt(hex.slice(1), 16); return [h >> 16, h >> 8 & 255, h & 255].map(v => (v / 255) ** 2.2); };
export function extras(T, shapes, kit) {
  const V4 = () => ({ value: Array.from({ length: 16 }, () => new T.Vector4()) }), c = k => ({ value: new T.Vector3(...linear(kit[k] || kit.cloth)) }), u = { beam9: { value: 1 }, holes90: { value: holesOf(T, shapes) }, pane90: V4(), door90: V4(), side90: V4(), body90: V4(), room90: { value: new T.Vector4(...kit.box, kit.rows ? 0 : 1) }, cols90: { value: new Float32Array(5) }, ncol90: { value: 4 }, leaf90: { value: kit.tour ? 1 : 0 },
    cloth90: c('cloth'), cover90: c('cover'), back90: c('shell'), wall90: c('wall'), sill90: c('low'), floor90: c('floor'), ceil90: c('ceil') };
  for (const [i, s] of shapes.entries()) { const mid = g => [(g.lo + g.hi) / 2, (g.hi - g.lo) / 2]; u.pane90.value[i].set(s.cy, s.ch, s.round, s.p.tram ? s.L : 0); u.door90.value[i].set(...mid(s.doorGlass), 0, 0); u.side90.value[i].set(...mid(s.cabGlass), 0, 0); u.body90.value[i].set(s.p.nose ? s.r - .01 : 90, ...s.arc, Math.min(2.2, Math.max(1, .8 / s.low))); }
  return u;
}
export { swaps, HEAD };
