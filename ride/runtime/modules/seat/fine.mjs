// 高架站一站一套的材質：月台吃天光與日影，大廳吃自己的燈；兩邊都映得出周圍。表面的板縫、孔洞、磁磚用 solid.mjs 同一套畫法
import { picture } from './dress.mjs';
import { FRAG, rank, BACK } from './solid.mjs';

const part = (a, b) => { const i = FRAG.indexOf(a), j = FRAG.indexOf(b, i); if (i < 0 || j < 0) throw Error('fine: ' + a); return FRAG.slice(i, j).replace(/\bmap\b/g, 'pic9'); };
const TOOLS = part('vec3 look(', 'void main(){'), LIGHT = part('float L,hall=', '#if STYLE==1'), META = part('#if STYLE==9||STYLE==10', '#if STYLE==6||STYLE==7');
// 天花板的畫法只用在朝下的面，同一種板子立起來另外畫縫
const SKIN = part('#if STYLE==1', '#if STYLE==9||STYLE==10').replace(/#if STYLE==(4|5)\n\{/g, '#if STYLE==$1\nif(n0.z<-.5){').replace('(a-.5)*.2*far', '(a-.5)*.09*far').replace('-.5)*.011*far', '-.5)*.0035*far').replace('-.5)*.006*far,1.)', '-.5)*.0022*far,1.)');
const GRID = part('#if STYLE==6||STYLE==7', '#else\nfloat f=pow(').replaceAll('gl_FragColor=', 'grid9=') + '#endif\n';
const MORE = `
#if STYLE==12
if(abs(n0.z)<.5){vec3 g=normalize(vec3(-n.y,n.x,0.));vec2 q=vec2(dot(P,g),up),f=max(fwidth(q),vec2(1e-4)),id=floor(q/brick9),d=vec2(near0(q.x,brick9.x),near0(q.y,brick9.y));float far=1.-smoothstep(.12,.6,max(f.x,f.y)/brick9.x);cut=max(seam(d.x,.007,f.x),seam(d.y,.007,f.y));base*=1.+(hash(id)-.5)*.10*far+(noise(q*.5)-.5)*.07;vec2 b=smoothstep(.016,.0,abs(d))*sign(d)*.16*(1.-smoothstep(.006,.03,max(f.x,f.y)))+(vec2(hash(id+3.),hash(id+9.))-.5)*.022*far+(vec2(noise(q*3.),noise(q*3.+9.))-.5)*.012;n=normalize(n+g*b.x+vec3(0.,0.,1.)*b.y);gloss=.75+.5*hash(id+5.);base=mix(base,base*.42,cut);}
#endif
#if STYLE==4||STYLE==5||STYLE==16
if(n0.z>=-.5&&abs(n0.z)<.5){vec3 g=normalize(vec3(-n.y,n.x,0.));vec2 q=vec2(dot(P,g),up),W=vec2(1.2,1.2),f=max(fwidth(q),vec2(1e-4)),id=floor(q/W),d=vec2(near0(q.x,W.x),near0(q.y,W.y));cut=max(seam(d.x,.009,f.x),seam(d.y,.009,f.y));base*=1.+(hash(id)-.5)*.07+(noise(q*vec2(1.3,.6))-.5)*.05;vec2 b=smoothstep(.022,.0,abs(d))*sign(d)*.14*(1.-smoothstep(.008,.035,max(f.x,f.y)))+(vec2(hash(id+3.),hash(id+9.))-.5)*.02;n=normalize(n+g*b.x+vec3(0.,0.,1.)*b.y);base=mix(base,base*.3,cut);}
#endif
#if STYLE==16
if(n0.z<-.3){float w=.24,f=max(fwidth(P.y),1e-4),x=P.y/w*6.2832,far=1.-smoothstep(.10,.42,f/w),c=clamp(cos(x)*2.4,-1.,1.);n=normalize(n+vec3(0.,sin(x)*.42*far,0.));base*=1.+c*.085*far-.05*far;gloss=.45;float sheet=near0(P.x,6.);cut=seam(sheet,.012,max(fwidth(P.x),1e-4))*.6;base*=1.+(hash(vec2(floor(P.x/6.+.5),floor(P.y/1.)))-.5)*.05;}
#endif
#if STYLE==14||STYLE==17
{vec3 a=abs(n0);vec2 q=a.z>.6?P.xy:a.x>a.y?P.yz:P.xz;float f=max(fwidth(q.x),fwidth(q.y)),near=1.-smoothstep(.01,.05,f);
#if STYLE==14
base*=1.+(noise(q*.7)-.5)*.12+(noise(q*3.1+4.)-.5)*.06+(noise(q*37.)-.5)*.07*near;n=normalize(n+(vec3(noise(q*21.),noise(q*21.+5.),noise(q*21.+9.))-.5)*.05*near);gloss=.5+.9*noise(q*1.7);
#else
base*=1.+(noise(q*.9)-.5)*.05;n=normalize(n+(vec3(noise(q*2.3),noise(q*2.3+5.),noise(q*2.3+9.))-.5)*.018);gloss=.8+.4*noise(q*2.);
#endif
}
#endif
#if STYLE==18
{vec3 a=abs(n0);vec2 q=a.z>.6?P.xy:a.x>a.y?vec2(P.y,up):vec2(P.x,up),W=vec2(1.2,1.2),f=max(fwidth(q),vec2(1e-4)),id=floor(q/W),d=vec2(near0(q.x,W.x),near0(q.y,W.y));float near=1.-smoothstep(.004,.02,max(f.x,f.y)),far=1.-smoothstep(.12,.6,max(f.x,f.y)/W.x);cut=max(seam(d.x,.008,f.x),seam(d.y,.008,f.y));base*=(.95+.1*mix(.5,noise(q*vec2(150.,3.)),near))*(1.+(hash(id)-.5)*.10*far+(noise(q*.8)-.5)*.10);vec3 g=normalize(vec3(-n.y,n.x,0.)+vec3(1e-4,0.,0.));vec2 b=smoothstep(.02,.0,abs(d))*sign(d)*.12*(1.-smoothstep(.008,.035,max(f.x,f.y)))+(vec2(hash(id+3.),hash(id+9.))-.5)*.03*far+(vec2(noise(q*1.6),noise(q*1.6+9.))-.5)*.02;n=normalize(n+g*b.x+vec3(0.,0.,1.)*b.y);gloss=.82+.3*noise(q*1.1);base=mix(base,base*.3,cut);}
#endif
#if STYLE==15
{vec3 a=abs(n0);vec2 q=a.z>.6?P.xy:a.x>a.y?P.yz:P.xz;float near=1.-smoothstep(.004,.02,max(fwidth(q.x),fwidth(q.y)));base*=.93+.14*mix(.5,noise(q*vec2(3.,160.)),near);n=normalize(n+vec3(0.,0.,1.)*(noise(q*vec2(2.,70.))-.5)*.05*near);gloss=.85+.3*noise(q*1.4);}
#endif
`;
// k0 正看的反光、kf 貼著看的反光、lod 反光多糊、metal 多像金屬；style 是表面畫法
const LOOKS = {
  floor: { k0: .06, kf: .72, lod: 2.7, style: 1, rough: .4 }, stone: { k0: .03, kf: .3, lod: 3.6, style: 14, rough: .85 }, wall: { k0: .055, kf: .62, lod: 2, style: 12, rough: .35 }, rib: { k0: .1, kf: .6, lod: 3.6, style: 3, rough: .5 }, brick: { k0: .02, kf: .2, lod: 4, rough: .9 },
  paint: { k0: .04, kf: .38, lod: 3, style: 17, rough: .42 }, panel: { k0: .06, kf: .4, lod: 3.2, style: 4, rough: .5 }, strip: { k0: .22, kf: .65, lod: 2.8, metal: .7, style: 5, rough: .4 }, egg: { style: 6 }, coffer: { style: 7 }, fins: { style: 8 },
  enamel: { k0: .07, kf: .8, lod: 1.4, style: 9, rough: .25 }, bronze: { k0: .16, kf: .34, lod: 3.6, metal: .25, style: 10, rough: .5 }, alloy: { k0: .86, kf: 1, lod: 0, metal: 1, rough: .1 }, steel: { k0: .46, kf: .88, lod: 2.6, metal: .75, style: 15, rough: .35 },
  plate: { k0: .40, kf: .86, lod: 2.2, metal: .75, style: 18, rough: .35 }, rubber: { k0: .035, kf: .4, lod: 3, rough: .7 }, print: { k0: .05, kf: .5, lod: 2, rough: .5 }, mural: { k0: .06, kf: .55, lod: 1.8, style: 11, rough: .4 }, leaf: { rough: .95 }, glass: { k0: .1, kf: .85, lod: 1, glass: true, rough: .06 },
};
const f4 = x => Number(x).toFixed(4);

export function fine(T, { scene, world, lite = false, zones, posts = [], brick = false, wall = [.6, .6] }) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, speck = (x, q, n, lo, hi, a = .5) => { for (let i = 0; i < n; i++) { const g = lo + rnd() * (hi - lo) | 0; x.fillStyle = `rgba(${g},${g},${g - 3},${a})`; x.fillRect(rnd() * q, rnd() * q, 1.6, 1.6); } };
  const own = { white: picture(T, 4, 4, x => { x.fillStyle = '#fff'; x.fillRect(0, 0, 4, 4); }, true), none: picture(T, 4, 4, x => { x.fillStyle = '#000'; x.fillRect(0, 0, 4, 4); }, true), floor: picture(T, 512, 512, x => { x.fillStyle = '#efeeea'; x.fillRect(0, 0, 512, 512); speck(x, 512, 9000, 130, 255); speck(x, 512, 1300, 80, 130); }, true), stone: picture(T, 256, 256, x => { x.fillStyle = '#f4f3f1'; x.fillRect(0, 0, 256, 256); speck(x, 256, 5200, 170, 255, .4); }, true), wall: picture(T, 512, 512, x => { x.fillStyle = '#ebe9e5'; x.fillRect(0, 0, 512, 512); speck(x, 512, 15000, 170, 255, .45); speck(x, 512, 3000, 90, 140, .4); }, true) };
  // 紅磚：一張圖是橫 5 塊、直 16 層，1.2 公尺見方
  if (brick) own.brick = picture(T, 1024, 1024, x => { x.fillStyle = '#b9aa9c'; x.fillRect(0, 0, 1024, 1024); for (let r = 0; r < 16; r++) for (let i = -1; i < 6; i++) { const g = 255 - rnd() * 52, d = rnd() * 14; x.fillStyle = `rgb(${g | 0},${g - d | 0},${g - d | 0})`; x.fillRect(i * 204.8 + r % 2 * 102.4 + 5, r * 64 + 5, 195, 55); } speck(x, 1024, 9000, 120, 255, .2); }, true);
  const glow = { value: 0 }, Z = zones.map(z => new T.Vector4(...z)), Q = (lite ? [] : posts).map(p => new T.Vector2(...p)), nq = Math.max(1, Q.length); if (!Q.length) Q.push(new T.Vector2(1e4, 1e4));
  const blank = new T.WebGLCubeRenderTarget(4), sets = [], lamp = new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); lamp.name = 'fine lamp';
  const LUX = `float lux9(){if(at9.x>5e3)return .15;float l=.035;for(int i=0;i<${Z.length};i++){vec2 d=max(max(zone9[i].xz-P.xy,P.xy-zone9[i].yw),vec2(0.));l=max(l,exp(-length(d)*.3)*.96);}for(int i=0;i<${nq};i++){vec2 d=P.xy-post9[i];l+=.7*exp(-dot(d,d)*.045);}return min(l,1.1);}`;
  const HEAD = `varying vec3 at9,nl9,to9;varying vec2 uv9;vec3 P;uniform float glow9,ready,night,cell,base9;uniform vec4 zone9[${Z.length}],field,tile9;uniform vec2 post9[${nq}],level,brick9;uniform float lampz;uniform sampler2D pic9,lights,bulbs;uniform samplerCube roomA,roomB,roomC,roomD;uniform vec3 atC,atD,lo2,hi2;uniform float link9,deep9,drop9;uniform vec3 atA,atB,lo,hi;uniform mat3 turn;\n${TOOLS}\nvec3 deep(samplerCube m,vec3 at,vec3 r,float lod,vec3 p){vec3 t3=((step(0.,r)*(hi2-lo2)+lo2)-p)/(r+vec3(1e-5));float t=max(.4,min(t3.x,min(t3.y,t3.z)));vec3 c=textureLod(m,turn*(p+r*t-at),lod).rgb;return any(isnan(c))||any(isinf(c))?vec3(0.):c;}\n${LUX}\n`;
  const START = `P=vec3(at9.x>5e3?at9.x-1e4:at9.x,at9.y,at9.z-base9);vec3 n0=normalize(nl9),n=n0,v=normalize(to9*turn),C=vColor;vec2 U=uv9;vec4 t=texture2D(pic9,U);vec3 base=C*t.rgb;float gloss=1.,cut=0.;vec4 grid9=vec4(0.);
${LIGHT}
${SKIN}${MORE}${META}${GRID}
vec4 map9=texture2D(lights,(P.xy+n0.xy*.5-field.xy)*field.zw);float shell9=at9.x>5e3?0.:1.,in9=map9.g*shell9,sky9=1.,under9=0.,foot9=abs(n0.z)<.5?1.-.42*exp(-max(up,0.)*4.):n0.z>.5&&abs(up)<.1?map9.b:1.;
#ifdef DECK
under9=step(lo.x,P.x)*step(P.x,hi.x)*step(lo.y-1.,P.y)*step(P.y,hi.y+1.)*step(-.3,P.z)*(1.-step(.3,n0.z)*step(2.6,P.z))*shell9;
{float a=max(P.y-lo.y,0.),b=max(hi.y-P.y,0.),h=n0.z<-.3?max(P.z,.6):max(hi.z-P.z,.8);sky9=mix(1.,(.56+1.1*(1.-.5*(a/length(vec2(a,h))+b/length(vec2(b,h)))))*foot9,under9);}
if(P.z<-.12)L=n0.z>.5?.70:n0.z<-.5?.40:.60;in9*=smoothstep(-.3,-1.6,P.z);
#else
in9*=1.-step(level.y-.05,P.z)*step(.5,n0.z);sky9=mix(1.,foot9,step(level.x-.1,P.z));
#endif
`;
  const COLOR = `
#ifdef DECK
float low9=link9*smoothstep(-.3,-1.6,P.z),go9=mix(ready,deep9,low9);vec3 q9=P+vec3(0.,0.,drop9);
#else
float go9=ready;
#endif
float f9=pow(1.-clamp(dot(v,n),0.,1.),5.),k9=clamp((K0+(KF-K0)*f9)*go9*gloss*(1.-cut),0.,1.);vec3 r9=reflect(-v,n),g9=vec3(0.);{float w=smoothstep(-14.,14.,P.x);if(w<.999)g9+=min(look(roomA,atA,r9,LOD),vec3(2.6))*(1.-w);if(w>.001)g9+=min(look(roomB,atB,r9,LOD),vec3(2.6))*w;}
#ifdef DECK
if(low9>0.){float w=smoothstep(-14.,14.,P.x);vec3 c9=vec3(0.);if(w<.999)c9+=min(deep(roomC,atC,r9,LOD,q9),vec3(2.6))*(1.-w);if(w>.001)c9+=min(deep(roomD,atD,r9,LOD,q9),vec3(2.6))*w;g9=mix(g9,c9,low9);if(abs(n0.z)<.5)L*=mix(1.,(1.-.36*exp(-max(q9.z-lo2.z,0.)*3.6))*(.84+.16*exp(-max(hi2.z-q9.z,0.)*1.2)),low9);}
#endif
vec3 own9=base*L*vec3(1.24,1.22,1.18);
#if STYLE==1
if(n0.z>.5){float s=0.,H=max(lampz-P.z,.5),m=float(textureSize(bulbs,0).x)*field.z;for(int i=-3;i<=3;i++){float z=r9.z+float(i)*.02;if(z<.03)continue;vec2 d=r9.xy*(H/z);s+=exp(-float(i*i)*.2)*textureLod(bulbs,(P.xy+d-field.xy)*field.zw,log2(max(1.,(H+length(d))*.03*m))).r;}
#ifndef DECK
if(r9.z>.03){vec2 d=r9.xy*(H/r9.z);s*=texture2D(lights,(P.xy+d*.3-field.xy)*field.zw).g*texture2D(lights,(P.xy+d*.62-field.xy)*field.zw).g;}
#endif
#ifdef DECK
g9=min(g9,vec3(.8));
#else
g9*=min(1.,.46/max(max(g9.r,g9.g),max(g9.b,1e-3)));
#endif
g9+=vec3(1.,.98,.94)*s*.62;}
#endif
#if STYLE==6||STYLE==7||STYLE==8
own9=grid9.rgb;k9=0.;
#endif
#ifdef DECK
outgoingLight+=base*(vec3(1.,.96,.88)*lm*(n0.z<-.3?.12:.22)+vec3(.94,.97,1.)*(n0.z<-.3?.26:n0.z>.5?.10:.13)*foot9)*under9*(1.-glow9);k9*=mix(.35,1.,max(under9,low9));
#endif
outgoingLight=mix(outgoingLight,outgoingLight*.6+base*vec3(1.,.96,.88)*lux9()*.5,glow9);
#ifdef DECK
outgoingLight=mix(outgoingLight,own9*vec3(1.,.97,.9),glow9*under9*.8);
#endif
#ifdef GLASS
outgoingLight=mix(outgoingLight,g9,go9*.75);diffuseColor.a=mix(clamp(.10+.75*f9,0.,.8),.6,step(.9,abs(n0.z)));
#ifdef DECK
{float top9=step(.35,abs(n0.z))*step(2.4,P.z);outgoingLight=mix(outgoingLight,C*mix(vec3(.93,.97,1.),vec3(.05,.06,.08),glow9)*(.94+.06*noise(P.xy*1.7)),top9*.9);diffuseColor.a=mix(diffuseColor.a,.8,top9);}
#endif
#else
outgoingLight=mix(outgoingLight,g9*mix(vec3(1.),C,METAL),k9);
#endif
diffuseColor.rgb*=1.-glow9;/* 共用著色器晚上會替所有東西整片加亮，這裡自己算過了 */
#include <opaque_fragment>
`;
  // 站內照自己的燈，不經過室外的曝光；門口與窗邊照得進來的太陽另外加上
  const INDOOR = `#include <tonemapping_fragment>
#ifdef GLASS
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(C*L,g9,go9*.8),in9);
#else
gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(own9+reflectedLight.directDiffuse*.55*(1.-glow9),g9*mix(vec3(1.),C,METAL),k9),in9);
#endif
`;
  const kinds = deck => deck ? { ...LOOKS, panel: { ...LOOKS.panel, style: 16 } } : LOOKS;
  const frameOf = W => { const o = W(0, 0, 0, new T.Vector3()).clone(), x = W(1, 0, 0, new T.Vector3()).clone().sub(o), y = W(0, 1, 0, new T.Vector3()).clone().sub(o); x.y = y.y = 0; x.normalize(); y.normalize(); return new T.Matrix3().set(x.x, y.x, 0, 0, 0, 1, x.z, y.z, 0); };
  const make = ({ deck = false, U, maps = {} }) => { const M = {}; for (const [n, k] of Object.entries(kinds(deck))) { if (n === 'brick' && !brick) continue; const o = { vertexColors: true, ...k.glass ? { transparent: true, depthWrite: false } : {} }, m = lite ? new T.MeshLambertMaterial(o) : new T.MeshStandardMaterial({ ...o, roughness: k.rough ?? .7, metalness: 0 }), pic = { value: maps[n] || own[n] || own.white };
    m.defines = { ...m.defines, ...rank(n), K0: f4(k.k0 || 0), KF: f4(k.kf || 0), LOD: f4(k.lod || 0), METAL: f4(k.metal || 0), STYLE: k.style || 0, ...deck ? { DECK: 1 } : {}, ...k.glass ? { GLASS: 1 } : {} }; m.name = 'fine ' + n;
    m.onBeforeCompile = s => { Object.assign(s.uniforms, U, { pic9: pic, glow9: glow, zone9: { value: Z }, post9: { value: Q } });
      s.vertexShader = s.vertexShader.replace('void main() {', 'attribute vec3 sjh,nrm;varying vec3 at9,nl9,to9;varying vec2 uv9;\nvoid main() {at9=sjh;nl9=nrm;uv9=uv;to9=cameraPosition-(modelMatrix*vec4(position,1.)).xyz;').replace('#include <project_vertex>', '#include <project_vertex>' + BACK);
      s.fragmentShader = s.fragmentShader.replace('void main() {', HEAD + 'void main() {' + START).replace('#include <color_fragment>', 'diffuseColor.rgb=base;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(turn*(n-n0),0.)).xyz);').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=sky9;').replace('#include <opaque_fragment>', COLOR).replace('#include <tonemapping_fragment>', INDOOR); };
    m.customProgramCacheKey = () => 'fine' + Z.length + '.' + nq; M[n] = m; } M.lamp = M.sky = lamp; if (brick) M.wall = M.brick; else M.brick = M.wall; return M; };
  const uniforms = (W, o) => ({ lights: { value: own.white }, bulbs: { value: own.none }, lampz: { value: 4 }, field: { value: new T.Vector4(0, 0, 1, 1) }, roomA: { value: blank.texture }, roomB: { value: blank.texture }, atA: { value: new T.Vector3() }, atB: { value: new T.Vector3() }, lo: { value: new T.Vector3(...o.box[0]) }, hi: { value: new T.Vector3(...o.box[1]) }, turn: { value: frameOf(W) }, level: { value: new T.Vector2(...o.level) }, ready: { value: 0 }, night: glow, cell: { value: .3 }, base9: { value: o.base || 0 }, brick9: { value: new T.Vector2(...wall) }, tile9: { value: new T.Vector4(0, 0, 0, 0) }, eye: { value: new T.Vector3() } });
  // 靠著地面立起來的東西，腳邊要暗一圈：從蓋好的零件找出貼地的邊
  const feet = (g, h) => { const L = []; for (const m of g.children) { if (!/^concourse (?!glass|lamp|sky|leaf)/.test(m.name) || !m.geometry?.attributes.sjh) continue; const A = m.geometry.attributes.sjh, N = m.geometry.attributes.nrm, I = m.geometry.index.array; for (let i = 0; i < I.length; i += 3) for (let k = 0; k < 3; k++) { const a = I[i + k], b = I[i + (k + 1) % 3]; if (Math.abs(N.getZ(a)) > .3 || Math.abs(A.getZ(a) - h) > .07 || Math.abs(A.getZ(b) - h) > .07) continue; const x = v => v > 5e3 ? v - 1e4 : v; L.push([x(A.getX(a)), A.getY(a), x(A.getX(b)), A.getY(b)]); } } return L; };
  // 掛在頭上的燈：朝下的發光面，一片四個角
  const bulb = (g, h) => { const L = []; for (const m of g.children) if (m.name === 'concourse lamp') { const A = m.geometry.attributes.sjh, N = m.geometry.attributes.nrm; for (let i = 0; i + 3 < A.count; i += 4) if (N.getZ(i) < -.7 && A.getZ(i) - h > 1.9) L.push({ p: [0, 1, 2, 3].map(k => [A.getX(i + k), A.getY(i + k)]), z: A.getZ(i) - h }); } return L; };
  const shine = (U, n, f, px, L) => { if (!L.length) return; U.lampz.value = L.map(q => q.z).sort((a, b) => a - b)[L.length >> 1]; U.bulbs.value = own['bulb' + n] = chart(f, px, (x, a, b, X, Y) => { x.fillStyle = '#000'; x.fillRect(0, 0, a, b); x.fillStyle = x.strokeStyle = '#fff'; x.lineWidth = .06 * px; for (const q of L) { poly(x, q.p, X, Y); x.fill(); x.stroke(); } }); };
  // 一層一張圖：紅＝燈光、綠＝算不算室內、藍＝腳邊的暗
  const chart = (f, px, draw) => { const t = picture(T, Math.max(4, Math.ceil(f[2] * px)), Math.max(4, Math.ceil(f[3] * px)), (x, a, b) => draw(x, a, b, s => (s - f[0]) / f[2] * a, j => b - (j - f[1]) / f[3] * b), false); t.colorSpace = T.NoColorSpace; return t; };
  const poly = (x, P, X, Y) => { x.beginPath(); P.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); x.closePath(); }, only = (x, a, b, c) => { x.globalCompositeOperation = 'multiply'; x.fillStyle = c; x.fillRect(0, 0, a, b); x.globalCompositeOperation = 'lighter'; };
  const soft = (x, L, X, Y, px, c, W = [1.3, .8, .45, .2]) => { x.globalCompositeOperation = 'multiply'; x.lineCap = 'round'; for (const w of W) { x.strokeStyle = c; x.lineWidth = w * px; x.beginPath(); for (const [a, b, d, e] of L) { x.moveTo(X(a), Y(b)); x.lineTo(X(d), Y(e)); } x.stroke(); } };
  // 月台那套材質往下看到的大廳：反光借大廳的環景
  const under = { roomC: { value: blank.texture }, roomD: { value: blank.texture }, atC: { value: new T.Vector3() }, atD: { value: new T.Vector3() }, lo2: { value: new T.Vector3() }, hi2: { value: new T.Vector3(1, 1, 1) }, link9: { value: 0 }, deep9: { value: 0 }, drop9: { value: 0 } }; let link = null;
  const D = Object.assign(uniforms(world, { box: [[-70, -3, 0], [70, 12, 4]], level: [0, 4] }), under), deck = make({ deck: true, U: D });
  const add = (U, spots, W, first) => { const size = lite ? 128 : 256, cams = spots.map(p => { const t = new T.WebGLCubeRenderTarget(size, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), c = new T.CubeCamera(.1, 400, t); W(...p, c.position); return { t, c }; }); U.atA.value.set(...spots[0]); U.atB.value.set(...spots[1]); const o9 = new T.Vector3(); sets[first ? 'unshift' : 'push']({ U, cams, turn: 0, was: -1, drop: world(0, 0, 0, o9).y - W(0, 0, 0, o9).y }); };
  // 反光的環景一次拍一顆，隔一會兒再拍下一顆；天色變了重拍
  let start = 0, next = 0; const shoot = (renderer, night, now) => { start ||= now; if (now < next || now - start < 2500) return; const S = sets.find(S => S.turn < 2 || Math.abs(night - S.was) > .12 || S.turn < 4 && now - start > 7000); if (!S) return; if (S.turn >= 2 && !(S.turn % 2) && Math.abs(night - S.was) > .12) S.turn = 2; const { U } = S, { t, c } = S.cams[S.turn % 2], off = [], keep = [U.ready.value, U.roomA.value, U.roomB.value];
    scene.traverse(o => { if (o.visible && /^(月台人物|手機)$/.test(o.name)) { o.visible = false; off.push(o); } }); U.ready.value = 0; U.roomA.value = U.roomB.value = blank.texture; if (S === link) { under.deep9.value = 0; under.roomC.value = under.roomD.value = blank.texture; } lamp.color.setScalar(5);
    try { c.updateMatrixWorld(true); c.update(renderer, scene); } finally { [U.ready.value, U.roomA.value, U.roomB.value] = keep; lamp.color.setScalar(1); for (const o of off) o.visible = true; } U[S.turn % 2 ? 'roomB' : 'roomA'].value = t.texture; if (S.turn % 2) { U.ready.value = 1; S.was = night; } if (S === link) { under.roomC.value = U.roomA.value; under.roomD.value = U.roomB.value; under.deep9.value = U.ready.value; } S.turn++; next = now + 120; };
  const scaleBrick = 1.2, extra = [], decks = [];
  const self = { M: deck, U: { night: { value: 0 }, eye: { value: new T.Vector3() } },
    // 一層一套：大廳帶自己的燈與環景；月台那一層的零件用月台這套，只是高度的起點不同
    room({ lid, maps, lights, field, box, level, floor, exits = [], tile, cell, world: W }) {
      if (!lid) { const U = { ...D, base9: { value: level[0] } }, M = make({ deck: true, U }); extra.push(M); return { M, U: self.U, ready: g => { decks.push([g, level[0]]); return self.ready(g); }, probe: () => ({ step() {}, dispose() {} }), dispose() {} }; }
      const U = uniforms(W, { box, level, cell }), M = make({ U, maps: { print: maps?.print, mural: maps?.mural } }); extra.push(M); if (tile?.[1]) { const c = new T.Color(tile[0]); U.tile9.value.set(c.r, c.g, c.b, tile[1]); } let pic;
      return { M, U: { ...U, night: { value: 0 } }, ready(g) { const L = feet(g, level[0]), px = Math.min(lite ? 6 : 10, (lite ? 1020 : 2040) / Math.max(field[2], field[3])); self.ready(g); pic = own['room' + Object.keys(own).length] = chart(field, px, (x, a, b, X, Y) => { x.drawImage(lights.image, 0, 0, a, b); soft(x, L, X, Y, px, '#d2d2d2'); only(x, a, b, '#ff0000'); x.fillStyle = '#00ff00'; poly(x, floor, X, Y); x.fill(); x.globalCompositeOperation = 'multiply'; for (const [s, j] of exits) { const R = 5 * px, q = x.createRadialGradient(X(s), Y(j), 0, X(s), Y(j), R); q.addColorStop(0, '#ff6aff'); q.addColorStop(.4, '#ff9cff'); q.addColorStop(1, '#ffffff'); x.fillStyle = q; x.fillRect(X(s) - R, Y(j) - R, R * 2, R * 2); } x.globalCompositeOperation = 'lighter'; x.fillStyle = '#0000ff'; x.fillRect(0, 0, a, b); soft(x, L, X, Y, px, '#ffffd2'); });
        U.lights.value = pic; U.field.value.set(field[0], field[1], 1 / field[2], 1 / field[3]); const B = bulb(g, level[0]).map(q => ({ ...q, z: q.z + level[0] })); shine(U, Object.keys(own).length, field, px, B); return g; }, probe(spots) { add(U, spots, W); return { step() {}, dispose() {} }; }, dispose() {} }; },
    // 月台：燈從掛好的燈管找，柱子、椅子、牆腳的暗從零件找；halls 是底下大廳的範圍，梯井往下就照大廳的光
    deck({ groups, halls, span: [s0, s1, j0, j1] }) { const lamps = [], L = [], B = []; let top = 0; for (const [g, h] of [...groups, ...decks]) { L.push(...feet(g, h)); B.push(...bulb(g, h)); } for (const q of B) { const s = q.p.map(p => p[0]), j = q.p.map(p => p[1]); lamps.push([(Math.min(...s) + Math.max(...s)) / 2, (Math.min(...j) + Math.max(...j)) / 2, Math.max(...s) - Math.min(...s)]); top = Math.max(top, q.z); }
      const H = clampH(top + .7), f = [s0 - 4, j0 - 2, s1 - s0 + 8, j1 - j0 + 4], px = Math.min(lite ? 6 : 12, (lite ? 1020 : 2040) / f[2]); D.lo.value.set(s0, j0, 0); D.hi.value.set(s1, j1, H); D.level.value.set(0, H); D.field.value.set(f[0], f[1], 1 / f[2], 1 / f[3]);
      shine(D, 'deck', f, px, B); D.lights.value = own.deck = chart(f, px, (x, a, b, X, Y) => { x.fillStyle = '#3c3c3c'; x.fillRect(0, 0, a, b); x.globalCompositeOperation = 'lighter'; for (const [s, j, l] of lamps) for (const k of l > 1.6 ? [-.3, .3] : [0]) { const R = 3.6 * px, q = x.createRadialGradient(X(s + k * l), Y(j), 0, X(s + k * l), Y(j), R); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(.5, 'rgba(255,255,255,.14)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(X(s + k * l) - R, Y(j) - R, R * 2, R * 2); } soft(x, L, X, Y, px, '#d2d2d2'); only(x, a, b, '#ff0000'); x.fillStyle = '#00ff00'; for (const P of halls) { poly(x, P, X, Y); x.fill(); } x.fillStyle = '#0000ff'; x.fillRect(0, 0, a, b); soft(x, L, X, Y, px, '#ffffd2'); });
      const m = (s0 + s1) / 2, q = (s1 - s0) / 5, j = (j0 + j1) / 2; link = sets.filter(S => S.drop > 1).sort((a, b) => a.drop - b.drop)[0] || null; if (link) { const { U } = link; under.link9.value = 1; under.drop9.value = link.drop; under.atC.value.copy(U.atA.value); under.atD.value.copy(U.atB.value); under.lo2.value.copy(U.lo.value); under.hi2.value.copy(U.hi.value); } add(D, [[m - q, j, 1.8], [m + q, j, 1.8]], world, true); },
    // 法線：打光用世界座標那份，零件自己的沿線座標那份留給表面的畫法
    ready: g => { g.traverse(m => { const n = m.isMesh && /^concourse (\w+)$/.exec(m.name)?.[1], G = m.geometry; if (!n || !G.attributes.nrm || G.attributes.normal) return; const N = G.attributes.nrm.clone(), L = G.attributes.sjh, o9 = new T.Vector3(), axes = new Map(); for (let i = 0; i < N.count; i++) { const e = Math.max(-74, Math.min(74, Math.round(L.getX(i) / 4) * 4)); let A = axes.get(e); if (!A) { const f = (a, b) => { const v = new T.Vector3(); world(e + a, b, 0, v); return v.sub(world(e, 0, 0, o9)).normalize(); }; axes.set(e, A = [f(e > 0 ? -1 : 1, 0).multiplyScalar(e > 0 ? -1 : 1), f(0, 1)]); } const x = N.getX(i), y = N.getY(i), z = N.getZ(i); o9.set(0, z, 0).addScaledVector(A[0], x).addScaledVector(A[1], y).normalize(); N.setXYZ(i, o9.x, o9.y, o9.z); } G.setAttribute('normal', N); if (brick && (n === 'brick' || n === 'wall')) { const U = G.attributes.uv; for (let i = 0; i < U.count * 2; i++) U.array[i] /= scaleBrick; } m.castShadow = n !== 'glass' && n !== 'lamp'; m.receiveShadow = n !== 'lamp'; }); return g; },
    frame(renderer, night) { glow.value = night; shoot(renderer, night, performance.now()); },
    dispose() { for (const S of sets) for (const q of S.cams) q.t.dispose(); blank.dispose(); lamp.dispose(); for (const M of [deck, ...extra]) for (const m of Object.values(M)) m.dispose(); for (const t of Object.values(own)) t.dispose(); } };
  return self;
}
const clampH = h => Math.max(3.2, Math.min(7, h));
