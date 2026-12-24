// 近看用的車身質感：把鄰車共用的車身材質換上場景同一組日光、會映出沿線的烤漆、有縱深的車窗，以及雨水。
// 只改本車自己的那一份材質，鄰車照舊。找不到要換的段落就丟例外，由外層停用。
// 沿線的倒影、雨水：各款車共用
export const NATURE = `
uniform vec3 sunDir90,sunCol90,hemiSky90,hemiLand90,haze90;uniform float mist90,wet90,rain90,clock90,run90,fine90,open90[16];uniform vec4 bays90[16];uniform vec2 doors90[16];uniform sampler2D seats90;
varying vec3 look90;
float h90(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n90(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h90(i),h90(i+vec2(1,0)),f.x),mix(h90(i+vec2(0,1)),h90(i+vec2(1,1)),f.x),f.y);}
// 反射看到的沿線：天空、遠處的樹與房子、地面。固定在地上，車子走過去映像就跟著滑動。
vec3 around90(vec3 r,vec3 at){
 vec2 g=at.xz+r.xz*24.;
 float top=.03+.17*n90(g*.055)+.05*n90(g*.31);
 vec3 sky=mix(haze90,mix(hemiSky90*vec3(.42,.58,.82),haze90*.85,rain90),smoothstep(.02,.75,r.y));
 sky+=sunCol90*(pow(max(0.,dot(r,sunDir90)),260.)*2.6+pow(max(0.,dot(r,sunDir90)),18.)*.12)*(1.-rain90);
 vec3 tree=(hemiSky90*.13+sunCol90*.09)*mix(vec3(.55,.72,.42),vec3(.95,.93,.9),smoothstep(.45,.6,n90(g*.09+7.)))*(.55+.6*n90(g*.9));
 vec3 land=(hemiLand90*.2+sunCol90*.11)*vec3(.72,.7,.62);
 vec3 low=mix(land,tree,smoothstep(-.09,-.01,r.y));
 return mix(low,sky,smoothstep(top-.025,top+.025,r.y));
}
// 雨水：靜止的水珠、往下又往後拖的水痕。xy 為法線偏移，z 為水量
vec3 beads90(vec2 p,float size,float keep){
 vec2 c=floor(p/size),f=fract(p/size)-.5;float r=h90(c);
 vec2 o=vec2(h90(c+3.1),h90(c+7.7))*.5-.25;f-=o;f.y*=.82;
 float R=(.13+.2*r*r)*step(keep,r),d=length(f);
 return vec3(f/max(R,.001),1.)*(1.-smoothstep(R*.72,R,d));
}
vec3 water90(vec2 p){
 float px=max(fwidth(p.x),fwidth(p.y)),near=1.-smoothstep(.007,.024,px);if(near<=0.)return vec3(0.);
 float lean=min(1.9,run90*.07);
 vec3 w=beads90(p,.041,.66)*.75;w+=beads90(p+5.3,.019,.6)*.45*(1.-smoothstep(.002,.006,px));p.x+=p.y*lean;
 for(int i=0;i<2;i++){
  float cell=i==0?.083:.137,c=floor(p.x/cell),r=h90(vec2(c,4.+float(i)*9.)),x=(fract(p.x/cell)-.5)*cell;
  x-=cell*(.32*(r-.5)+.09*sin(p.y*(9.+7.*r)+r*40.));
  float H=1.7+1.1*r,y=fract(p.y/H+clock90*(.13+.34*r*r)+r*7.)*H,tail=exp(-y*3.2)*step(.03,y),head=1.-smoothstep(.006,.012,length(vec2(x,(y-.02)*.6)));
  float q=max(head,(1.-smoothstep(.0025,.0058,abs(x)))*tail*.85);
  w+=vec3(x*150.,-.35*head,1.)*q*step(.42,r);
 }
 return w*near*min(1.,wet90*1.3);
}
// 水平面：雨點打出一圈圈漣漪
vec3 rings90(vec2 p){
 float px=max(fwidth(p.x),fwidth(p.y)),near=1.-smoothstep(.012,.035,px);if(near<=0.)return vec3(0.);
 vec3 w=vec3(0.);
 for(int i=0;i<2;i++){
  vec2 q=p*(i==0?7.:11.)+float(i)*3.7,c=floor(q);float r=h90(c),t=clock90*(2.1+1.5*r)+r*19.,k=fract(t);
  vec2 f=fract(q)-.5-(vec2(h90(c+floor(t)),h90(c-floor(t)))-.5)*.55;float d=length(f),R=.06+.38*k;
  float a=(1.-smoothstep(.0,.07,abs(d-R)))*(1.-k)*(1.-k);
  w+=vec3(f/max(d,.01)*sign(d-R),1.)*a;
 }
 return w*near*rain90;
}
float box90(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
`;
const HEAD = NATURE + `// 遠處車廂的裡面：從車窗看進去，依視線算出碰到的座椅、乘客、對側車窗或天花板。座位表跟近處的立體車廂同一份
vec3 cabin90(vec3 at,vec3 d,float dark){
 vec4 bay=bays90[int(flag136.x+.5)];float side=sign(at.x);vec3 p=vec3(1.36*side,at.y,at.z);
 vec3 day=hemiSky90*.13+sunCol90*.03,lamp=day+vec3(1.,.965,.9)*mix(.14,.6,dark),view=mix(haze90*.72,vec3(.02,.025,.035),dark);
 float best=abs(2.72/max(1e-4,abs(d.x)));vec3 q=p+d*best,col=vec3(.72,.71,.68)*lamp;
 float cell=q.z-bay.x;cell-=clamp(floor(cell/bay.y+.5),0.,bay.z-1.)*bay.y;
 col=mix(view*(.75+.5*n90(vec2(q.z*.6,q.y*1.3))),col,smoothstep(-.01,.01,box90(vec2(cell,q.y-2.37),vec2(bay.y*.5-.12,.46),.08)));
 if(d.y>0.){float t=(3.2-p.y)/d.y;if(t<best){best=t;q=p+d*t;col=lamp*(.72+1.5*(1.-smoothstep(.04,.08,abs(abs(q.x)-.48))));}}
 if(d.y<0.){float t=(1.15-p.y)/d.y;if(t<best){best=t;q=p+d*t;col=vec3(.05,.051,.056)*lamp;}}
 float dz=abs(d.z)<1e-4?1e-4:d.z,s=sign(dz),r=(p.z-bay.x)/bay.y+bay.w*.3/bay.y;r=s>0.?ceil(r):floor(r);
 for(int i=0;i<5;i++){
  float t=(bay.x+r*bay.y-bay.w*.3-p.z)/dz;if(t>=best)break;vec3 k=p+d*t;float a=abs(k.x);
  if(r>-.5&&r<bay.z-.5&&a>.33&&a<1.31){float u=a-(a<.82?.565:1.075),b=box90(vec2(u,k.y-1.93),vec2(.23,.36),.07);
   if(b<0.){float front=step(0.,-s*bay.w);col=mix(vec3(.109,.112,.125),mix(vec3(.45,.479,.479),vec3(.27,.305,.296),front),1.-smoothstep(-.01,.01,box90(vec2(u,k.y-mix(1.98,2.19,front)),vec2(.17,mix(.13,.1,front)),.03)))*lamp*(.6+.4*smoothstep(1.4,2.2,k.y));best=t;break;}}
  r+=s;
 }
 for(int i=0;i<4;i++){
  float c=i==0?-1.075:i==1?-.565:i==2?.565:1.075,row=clamp(floor((p.z+d.z*(c-p.x)/d.x-bay.x+bay.w*.1)/bay.y+.5),0.,bay.z-1.);
  vec4 who=texelFetch(seats90,ivec2(int(row)*4+i,int(flag136.x+.5)),0);if(who.a<.2)continue;
  vec3 o=vec3(c,2.335,bay.x+row*bay.y-bay.w*.13),w=(o-p)/vec3(.082,.118,.1),e=d/vec3(.082,.118,.1);float A=dot(e,e),t=dot(w,e)/A,h=dot(w,w)-t*t*A;
  if(h<1.&&t>0.&&t<best){t-=sqrt((1.-h)/A);vec3 k=normalize((p+d*t-o)/vec3(.082,.118,.1));best=t;
   col=mix(vec3(.022,.018,.016)*(1.+2.*fract(who.a*17.)),vec3(.47,.3,.21),smoothstep(.02,.2,k.z*bay.w-.75*k.y-.05))*lamp*(.75+.35*k.y);}
  o.y=1.93;o.z-=bay.w*.04;w=(o-p)/vec3(.215,.27,.125);e=d/vec3(.215,.27,.125);A=dot(e,e);t=dot(w,e)/A;h=dot(w,w)-t*t*A;
  if(h<1.&&t>0.){t-=sqrt((1.-h)/A);if(t<best){vec3 k=normalize((p+d*t-o)/vec3(.215,.27,.125));best=t;col=pow(who.rgb,vec3(2.2))*lamp*(.72+.4*k.y);}}
 }
 return col*(1.-.3*smoothstep(0.,6.,best));
}`;
// 車殼本身是整片的，近處車廂要在車窗與車門窗的位置挖洞
const HOLES = `
#ifndef GLASS90
 if(mode==2&&open90[int(flag136.x+.5)]>.5&&at136.y>1.8&&at136.y<2.95){
  int car=int(flag136.x+.5);vec4 bay=bays90[car];float z=at136.z-bay.x;z-=clamp(floor(z/bay.y+.5),0.,bay.z-1.)*bay.y;
  if(box90(vec2(z,at136.y-2.37),vec2(bay.y*.5-.146,.444),.08)<0.)discard;
  vec2 d=abs(vec2(at136.z)-doors90[car]);if(box90(vec2(min(d.x,d.y),at136.y-2.39),vec2(.345,.43),.05)<0.)discard;
  if(doors90[car].y<6.&&box90(vec2(at136.z-6.176,at136.y-2.4),vec2(.155,.41),.04)<0.)discard; // 駕駛室門
 }
#endif`;
export const FRONT = 'void main(){\n if(opacity136<.001)discard;';
// 近處車窗的玻璃：車身在這裡挖空，另外疊一層會反光、掛雨水的薄片。顏色已乘上不透明度
const PANE = `
#ifdef GLASS90
 {float f=.075+.8*pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.),a=.2;vec3 g=incident*f;
  if(mode==5&&at136.y>1.8&&abs(at136.z)>7.8){a=.52;f*=.8;g=incident*f;}
  if(wet90>0.){float k=min(1.,drop90.z);g+=incident*.2*k;a=mix(a,.42,k);}
  float air=exp(-mist90*mist90*range*range);g=g*air+haze90*(1.-air)*a;
  gl_FragColor=vec4(g*keep90,(a+f*.6)*keep90);
  #include <colorspace_fragment>
  return;}
#endif
`;
// 日光、天光、倒影、霧：各款車共用的替換
export const common = [
  ['float light=(.61+.25*max(0.,dot(n,normalize(vec3(.51,.83,.33))))+.14*n.y)*mix(.45,1.,ao);',
    ` vec3 light=(mix(hemiLand90,hemiSky90,mix(n.y*.5+.5,min(n.y*.5+.5,.4),down90))*.318+sunCol90*.318*max(0.,dot(n,sunDir90))*(1.-down90*step(.5,n.y)))*mix(.36,1.,ao);`],
  ['light*=mix(1.,.31,night)*shade*(1.-.17*rain);', 'light*=shade;'],
  ['vec3 incident=mix(sky,env,.415)*(1.-.71*dark);', 'float down90=1.-smoothstep(.12,1.25,y);vec3 incident=around90(ref,where136)*(1.-.72*down90);'],
  ['result=result*(1.-metal*.31+brush)+incident*(metal*.29+rim*.1)+glint*.23*metal;', 'result=result*(1.-metal*.31+brush)+incident*(metal*.15+rim*.1)+glint*.23*metal;'],
  ['float glint=pow(max(0.,dot(ref,normalize(vec3(.62,.68,.31)))),24.);', 'float glint=pow(max(0.,dot(ref,sunDir90)),40.)*(1.-rain90);'],
  ['result=mix(result,mix(vec3(.715,.79,.83),vec3(.027,.033,.05),dark),fog);', 'result=mix(result,haze90,fog);']
];
const swaps = [
  [FRONT, `void main(){\n if(opacity136<.001)discard;\n vec3 drop90=vec3(0.);float gloss90=0.,pane90=1.;`],
  ['int mode=int(flag136.y+.5);', 'int mode=int(flag136.y+.5);' + HOLES],
  ['n=normalize(face136);', `n=normalize(face136);
 vec3 lat90=normalize(vec3(face136.x,1e-5,face136.z));
 // 車頂原本是幾片平面，照弧度把明暗接順
 if(mode==2){float th=smoothstep(2.98,3.62,at136.y)*1.42;n=normalize(lat90*cos(th)+vec3(0.,1.,0.)*sin(th));}
 if(wet90>.01){
  bool lid=n.y>.93;float up90=at136.y<2.98?at136.y:2.98+.85*smoothstep(2.98,3.62,at136.y);drop90=lid?rings90(vec2(at136.x,at136.z))  :n.y>-.3?water90(vec2(at136.z*(abs(at136.x)>.3?1.:0.)+at136.x*(abs(at136.x)>.3?0.:1.),up90)):vec3(0.);
  vec3 along=normalize(cross(vec3(0.,1.,0.),lat90));
  n=normalize(n+(lid?vec3(drop90.x,0.,drop90.y)*.34:along*drop90.x*.42+vec3(0.,1.,0.)*drop90.y*.42)*min(1.,drop90.z));
 }`],
  ...common,
  ['vec3 result=pigment*light;', `if(mode==2||mode==0||mode==1){
  // 車側下緣的塵土、雨水乾掉的直痕
  float dust=(1.-smoothstep(.95,1.75,y))*(.45+.55*n90(vec2(at136.z*1.7+flag136.x*9.,y*2.6)))*.26+.05*smoothstep(.55,.9,n90(vec2(at136.z*13.+flag136.x*31.,y*.7)))*step(.8,y);
  if(mode==2){pigment=mix(pigment,vec3(.3,.265,.21),dust*(1.-.5*wet90));
   // 側板接縫
   float seam=min(abs(fract(at136.z/4.9+.5)-.5)*4.9,abs(y-1.12)),fw=max(fwidth(at136.z),fwidth(y));
   pigment*=1.-.3*(1.-smoothstep(.003,.003+fw*1.2,seam))*(1.-smoothstep(.004,.03,fw))*step(y,3.);}
 }
 pigment*=1.-wet90*(mode==2?.17:.34);
 vec3 result=pigment*light;
 if(mode==2||mode==5&&at136.z>7.79&&src.a>.9){float f=mode==5?.022+.2*rim:.045+.62*rim;gloss90=f*(1.+.9*wet90);result=mix(result,incident,clamp(gloss90*(n.y>.5?.62:1.),0.,.8))+sunCol90*.09*glint;}
 if((mode==0||mode==1)&&wet90>0.)result+=incident*wet90*(.07+.5*rim);`],
  ['if(mode==4||mode==5){', `if(mode==5&&pixel136.x>817./1024.&&pixel136.y<217./1024.)discard;
 bool seat90=mode==4&&pixel136.x>465./1024.&&pixel136.x<813./1024.&&pixel136.y<215./1024.;
 bool open=open90[int(flag136.x+.5)]>.5;
#ifdef GLASS90
 float keep90=1.;if(!open||mode!=4&&mode!=5)discard;
#endif
 if(seat90&&fine90>.5){
  vec2 uv=(pixel136-vec2(466.,2.)/1024.)/(vec2(346.,212.)/1024.)-.5;
  float wide=length(vec2(dFdx(at136.z),dFdy(at136.z)))/max(1e-7,length(vec2(dFdx(uv.x),dFdy(uv.x))));wide=clamp(wide,.4,2.4);
  vec2 p=vec2(uv.x*wide,-uv.y*.99);float e=box90(p,vec2(wide*.5-.02,.465),.105),aa=fwidth(e);
  if(e>aa*1.5)discard;
#ifdef GLASS90
  if(e>-.034)discard;
#else
  if(open&&e<-.036)discard;
#endif
  float rimG=pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.);
#ifndef GLASS90
  vec3 room=cabin90(at136,-normalize(look90),dark);
  vec3 g=room*vec3(.46,.53,.52)+incident*(.055+.85*rimG);
  if(wet90>0.)g=mix(g,g*.86+incident*.2,min(1.,drop90.z));
  float gasket=smoothstep(-.036-aa,-.036,e);
  result=mix(g,vec3(.012,.014,.016)+incident*.035,gasket);
  result+=vec3(.5)*light*(1.-smoothstep(.0,.004+aa,abs(e+.004)))*.55;
  vec3 wall=mix(vec3(.87,.86,.81)*(1.-.17*wet90)*light,incident,clamp((.045+.62*rim)*(1.+.9*wet90),0.,.8));result=mix(result,wall,smoothstep(-aa,aa,e));
#endif
 }else if(mode==4||mode==5){
#ifdef GLASS90
  keep90=1.-src.a;if(keep90<.3)discard;
#else
  if(open&&src.a<.5)discard;
  if(open&&src.a<.995)result=mix(vec3(.012)+incident*.03,result,smoothstep(.93,.995,src.a));
  result=mix(vec3(dot(result,vec3(.3333))),result,smoothstep(.12,.28,dot(src.rgb,vec3(.3,.59,.11)))); // 貼圖的色度比較粗，黑邊會糊出紫色
#endif
`],
  ['float fog=1.-exp(-.000004*range*range);', PANE + `if(wet90>0.&&!(seat90&&fine90>.5)){float k=min(1.,drop90.z)*(mode==4||mode==5||mode==2?1.:.4);result=mix(result,result*.84+incident*(mode==2?.17:.24),k);}
 float fog=1.-exp(-mist90*mist90*range*range);`]
];
export function reskin(T, material, more) {
  let f = material.fragmentShader, v = material.vertexShader;
  const swap = (s, a, b) => { if (s.split(a).length !== 2) throw Error('車身材質對不上：' + a.slice(0, 40)); return s.replace(a, () => b); };
  for (const [a, b] of more?.swaps || swaps) f = swap(f, a, b);
  f = swap(f, 'float band(float y,float a,float b){', (more?.HEAD || HEAD) + '\nfloat band(float y,float a,float b){');
  v = swap(v, 'varying vec2 pixel136;', 'varying vec3 look90;varying vec2 pixel136;');
  v = swap(v, 'at136=position;', 'at136=position;look90=transpose(mat3(p))*(cameraPosition-where136);');
  material.fragmentShader = f; material.vertexShader = v;
  const u = { sunDir90: { value: new T.Vector3(0, 1, 0) }, sunCol90: { value: new T.Vector3() }, hemiSky90: { value: new T.Vector3() }, hemiLand90: { value: new T.Vector3() }, haze90: { value: new T.Vector3() },
    mist90: { value: 0 }, wet90: { value: 0 }, rain90: { value: 0 }, clock90: { value: 0 }, run90: { value: 0 }, fine90: { value: 1 }, open90: { value: new Float32Array(16) }, bays90: { value: Array.from({ length: 16 }, () => new T.Vector4(0, 1.16, 13, 1)) }, doors90: { value: Array.from({ length: 16 }, () => new T.Vector2(99, 99)) }, seats90: { value: null } };
  Object.assign(material.uniforms, u, more?.uniforms); material.needsUpdate = true;
  return u;
}
// 玻璃薄片：跟車身共用頂點與數值，只取車窗、車門窗與前擋風的四邊形，疊在車身後面畫
export function glazing(T, body) {
  const from = body.geometry, tag = from.attributes.tag136, ix = [];
  for (let i = 0; i < tag.count;) { const m = tag.getY(i); if (m === 4 || m === 5) { ix.push(i, i + 1, i + 2, i, i + 2, i + 3); i += 4; } else i++; }
  const g = new T.BufferGeometry(); for (const k in from.attributes) g.setAttribute(k, from.attributes[k]); g.setIndex(ix);
  const m = new T.ShaderMaterial({ defines: { GLASS90: 1 }, vertexShader: body.material.vertexShader, fragmentShader: body.material.fragmentShader, uniforms: body.material.uniforms, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor });
  const o = new T.Mesh(g, m); o.name = '車窗玻璃'; o.frustumCulled = false; o.renderOrder = 1; o.onBeforeRender = () => { m.uniformsNeedUpdate = true; };
  return { mesh: o, dispose() { o.removeFromParent(); g.dispose(); m.dispose(); } };
}
// 車頭是一片片平面拼的，法線改用原本的曲面算，明暗與反光才會順著弧度走
export function roundNose(parts, body) {
  const g = body.geometry, P = g.attributes.position, N = g.attributes.normal, tag = g.attributes.tag136;
  for (let i = 0; i < P.count; i++) {
    const c = parts[tag.getX(i)], z = P.getZ(i); if (tag.getY(i) !== 5 || !c.nose || z < c.bodyLengthM / 2 - c.nose - .01 || Math.abs(P.getX(i)) > 1.45) continue;
    const lo = .795, H = c.roof - lo, y = P.getY(i), w = c.width / 2 - .015, v = Math.max(0, ((y - lo) / H - .25) / .75), rake = v ** 1.6, f = Math.max(-1, Math.min(1, P.getX(i) / w)), f3 = f * f * f;
    const x = c.nose * (1 - rake) * 4 * f3 / w, u = c.nose * (1 - f3 * f) * 1.6 * v ** .6 / .75 / H, l = Math.hypot(x, u, 1); N.setXYZ(i, x / l, u / l, 1 / l);
  }
  N.needsUpdate = true;
}
