// Blender 做的車身：照軌道擺每一節、上材質（讀檔在 form-data.mjs）。模型與門窗位置由 scripts/blender/cars 產生，看進去的客室照同一份門窗開洞。
// 同一種車廂共用一份網格，每節只多一個編號；近的三節用細的那份，其餘用簡化的。
import { NATURE } from './skin.mjs';
import { HEAD } from './skin-all.mjs';
import { kindOf } from './form-data.mjs';
const GLASSY = [4, 5, 6];

// ── 材質 ──
const vertex = `
uniform mat4 pose[16],viewPose137[16];uniform float step9,open90[16];
attribute vec4 spot,face,tint;attribute float car;
#ifdef COAT9
varying vec2 coat9;
#endif
varying vec3 face136,where136,at136,pigment136,flag136,look90;varying float shade9;
#ifdef DOOR9
attribute vec2 leaf;uniform vec4 door9[16];varying float move9;
READ9
#endif
void main(){
 int i=int(car+.5);mat4 p=modelMatrix*pose[i];vec3 at=spot.xyz*step9;float m=spot.w;at136=at;
#ifdef DOOR9
 // 門扇推到門框邊就停在那裡，等於收進車身裡；接著整塊沿車長挪去對月台門
 if(leaf.y!=0.&&open137>0.&&at.x*side137[i]>0.&&slide9(leaf.x*step9,i).z<0.){float c=leaf.x*step9,w=door9[i].x*.5;at.z=clamp(at.z+leaf.y*open137*w*.95,c-w,c+w);at136.z=at.z;}
 move9=move137*slide9(at.z,i).x;at.z+=move9;
#endif
 where136=(p*vec4(at,1.)).xyz;face136=normalize(mat3(p)*face.xyz);look90=transpose(mat3(p))*(cameraPosition-where136);
#ifdef COAT9
 coat9=vec2(mod(floor(m/128.),2.),step(255.5,m));m=mod(m,128.);
#endif
 flag136=vec3(car,mod(m,64.),step(63.5,m));pigment136=tint.rgb;shade9=tint.a;
 gl_Position=projectionMatrix*viewPose137[i]*vec4(at,1.);
 // 看得進去的車，窗玻璃另外畫透明的那一份。在這裡收掉，不在畫素階段丟：手機顯示卡才能先剔掉被車殼擋住的東西
 bool open=open90[i]>.5,pane=flag136.y>3.5&&flag136.y<6.5;
#ifdef GLASS90
 if(!open)gl_Position=vec4(2.,2.,2.,1.);
#else
 if(open&&pane)gl_Position=vec4(2.,2.,2.,1.);
#endif
}`;
const fragment = coat => `
uniform mat4 pose[16];uniform vec4 weather,halt9,lamp9;uniform sampler2D sign9;uniform vec3 body9,berth9[16];
varying vec3 face136,where136,at136,pigment136,flag136;varying float shade9;
${HEAD}
#ifdef REAL9
uniform vec4 door9[16];uniform float half137,side137[16],real137[16];uniform vec3 eye137[16];uniform vec2 span137[16];varying float move9;
#endif
${coat?.head || ''}
// 車身看到的四周。k 是表面多糊：0 是烤漆與玻璃，1 是拉絲不鏽鋼（上下糊開、左右留得住）
vec3 env9(vec3 r,vec3 at,float k){
 vec2 g=at.xz+r.xz*24.;float top=.03+.17*n90(g*.055),w=mix(.022,.36,k);
#ifndef SPARE9
 top+=.05*n90(g*.31)*(1.-k);
#endif
 vec3 sky=mix(haze90,mix(hemiSky90*vec3(.42,.58,.82),haze90*.85,rain90),smoothstep(.02,.75,r.y));
#ifndef PLAIN9
 sky=mix(sky,hemiSky90*.5+sunCol90*.09,smoothstep(.48,.8,n90(r.xz/(abs(r.y)+.3)*1.9))*smoothstep(.04,.34,r.y)*(1.-rain90)*(.5-.3*k));
#endif
 vec3 tree=(hemiSky90*.13+sunCol90*.09)*mix(vec3(.55,.72,.42),vec3(.95,.93,.9),smoothstep(.45,.6,n90(g*.09+7.)))*TREE9,land=(hemiLand90*.2+sunCol90*.11)*vec3(.72,.7,.62);
 return mix(mix(land,tree,smoothstep(-.09-w*.5,-.01+w*.3,r.y)),sky,smoothstep(top-w,top+w,r.y));
}
void main(){
 int car=int(flag136.x+.5),mode=int(flag136.y+.5);bool pane=mode==4||mode==5||mode==6;
#ifdef REAL9
 // 門洞裡露出真的車廂（見 seat/cabin.mjs）：從門洞看進去才看得到的車身內側都不畫
 if(real137[car]>0.){vec3 e=eye137[car],d=vec3(at136.xy,at136.z+move9)-e;float t=(side137[car]*half137-e.x)/d.x;vec3 c=e+d*t;if(t>0.&&t<.985&&c.z>span137[car].x&&c.z<span137[car].y&&c.y>door9[car].y-.05&&c.y<door9[car].z+.05)discard;}
#endif
 float dark=max(weather.z,weather.x),y=at136.y,px=max(fwidth(at136.y),fwidth(at136.z)*.7);
 vec3 eye=normalize(cameraPosition-where136),n=normalize(face136),lat=normalize(vec3(face136.x,1e-5,face136.z));
 bool hull=mode==0||mode==1||mode==10||mode==11||mode==12||mode==13;
 // 壓出來的直肋與橫肋：近看有凹凸，遠了只剩平均的明暗
 float rib=0.;
 if(mode==12){float k=1.-smoothstep(.006,.022,px);rib=k;n=normalize(n+vec3(0.,1.,0.)*sin(y*157.)*.34*k);}
 if(mode==13){float w=max(fwidth(at136.x),1e-4),k=1.-smoothstep(.006,.024,w);rib=k;vec3 s=normalize(cross(vec3(0.,0.,1.),vec3(0.,1.,0.)));s=(pose[car]*vec4(1.,0.,0.,0.)).xyz;n=normalize(n+s*sin(at136.x*126.)*.42*k);}
#ifndef SPARE9
 if(hull&&abs(face136.y)<.7){float a=(mode==0||mode==10)?.012:.03;vec2 q=vec2(at136.z*.9+flag136.x*7.3,y*1.7);n=normalize(n+((n90(q)-.5)*normalize(vec3(lat.z,0.,-lat.x))+(n90(q*1.3+31.)-.5)*vec3(0.,1.4,0.))*a);}
#endif
 if(pane)n=normalize(n+((pigment136.r-.5)*normalize(vec3(lat.z,0.,-lat.x))+(pigment136.g-.5)*vec3(0.,1.,0.))*.03);
 vec3 drop90=vec3(0.);
 if(wet90>.01){
  bool lid=n.y>.8;drop90=lid?rings90(at136.xz):n.y>-.3?water90(vec2(abs(face136.y)>.9?at136.x:abs(at136.x)>1.1?at136.z:at136.x+at136.z,y)):vec3(0.);
  vec3 along=normalize(cross(vec3(0.,1.,0.),lat));n=normalize(n+(lid?vec3(drop90.x,0.,drop90.y)*.34:along*drop90.x*.42+vec3(0.,1.,0.)*drop90.y*.42)*min(1.,drop90.z));
 }
 vec3 ref=reflect(-eye,n);float rim=pow(1.-clamp(abs(dot(eye,n)),0.,1.),5.),range=length(where136-cameraPosition);
 float down=1.-smoothstep(.12,1.25,y),ao=smoothstep(.03,1.2,y*body9.x),k9=mix(shade9,1.,flag136.z*smoothstep(.002,.009,px)*.85);
 vec3 light=(mix(hemiLand90,hemiSky90,mix(n.y*.5+.5,min(n.y*.5+.5,.4),down))*.318+sunCol90*.318*max(0.,dot(n,sunDir90))*(1.-down*step(.5,n.y)))*mix(.36,1.,ao)*weather.w*mix(.35,1.,k9);
 bool steel=mode==1||mode==12||mode==13;vec3 hue9=pow(pigment136,vec3(2.2));
#ifdef COAT9
 hue9=coatOver(hue9,car,at136,steel);
#endif
float mask=(1.-.72*down)*mix(.4,1.,k9),facing=smoothstep(-.02,.12,dot(n,sunDir90))*(1.-rain90)*mask,lobe=max(0.,dot(ref,sunDir90));
 vec3 incident=env9(ref,where136,steel?1.:0.);
 // 天黑或在地下：月台的燈照在車側，烤漆與玻璃上看得到一排燈管的倒影；月台之間的隧道只有壁燈。halt9 是兩個月台的起迄里程，berth9 是每節車的里程與方向
 if(lamp9.z>.01){
  vec3 b=berth9[car],left=(pose[car]*vec4(b.z,0.,0.,0.)).xyz,front=(pose[car]*vec4(0.,0.,b.z,0.)).xyz,warm=vec3(1.,.95,.87);float s=b.x+b.y*at136.z;
  vec2 e=smoothstep(-8.,5.,vec2(min(s-halt9.x,halt9.y-s),min(s-halt9.z,halt9.w-s)));float stop=max(e.x,e.y),side=e.x>e.y?lamp9.x:lamp9.y,sum=dot(light,vec3(.3,.5,.2)),room=lamp9.z*(1.-smoothstep(.06,.42,sum));
#ifdef BOTH9
  side=dot(n,left)<0.?-1.:1.; // 旁邊的車：不管月台在哪一側，朝著光的那一面都亮
#endif
  light=mix(light,vec3(sum),.6*lamp9.z);
  light+=warm*room*mix(.36,1.,ao)*mix(.35,1.,k9)*(.016+stop*(.05+.34*max(0.,dot(n,left)*side*.8+n.y*.25+.08)*(.93+.16*cos(s*.698))));
  incident*=1.-.88*lamp9.w;
#ifndef PLAIN9
  float a=mix(abs(dot(ref,left)),dot(ref,left)*side,step(.5,stop))*smoothstep(.6,.25,abs(dot(n,front))); // 車頭的曲面會把燈管扭成一條白線，只留車側
  if(a>.1){float t=3.2/max(.1,abs(dot(ref,left))),hy=y+ref.y*t,hs=s+dot(ref,front)*b.y*b.z*t,gap=mix(12.,9.,step(.5,stop)),d=abs(fract(hs/gap)-.5)*gap,w=steel?.7:.13;
   float tube=smoothstep(w,0.,abs(hy-4.1)-.03)*smoothstep(1.5+w,1.5-w,d);incident+=warm*lamp9.z*smoothstep(.1,.32,a)*(mix(lamp9.w*.5,1.,stop)*tube*(steel?1.1:5.)+stop*.2*smoothstep(4.4,3.6,hy));}
#endif
 }
 incident*=mask;
 vec3 pigment=hue9*mix(.6,1.,k9),result;
 // 車側下緣的塵土、雨水乾掉的直痕
 if(hull){float dust=(1.-smoothstep(.95,1.75,y*body9.x))*(.45+.55*n90(vec2(at136.z*1.7+flag136.x*9.,y*2.6)))*.2+.05*smoothstep(.55,.9,n90(vec2(at136.z*13.+flag136.x*31.,y*.7)))*step(.8,y);pigment=mix(pigment,vec3(.3,.265,.21),dust*(1.-.5*wet90));
#ifndef PLAIN9
  if(face136.y>.55)pigment=mix(pigment,vec3(.17,.155,.135),(.1+.34*smoothstep(.3,.8,n90(at136.xz*vec2(5.,.8)+flag136.x*5.)))*smoothstep(.55,.95,face136.y)*(1.-.4*wet90)); // 車頂的煤灰
#endif
 }else if(!pane&&mode<6&&down>0.){float g=.5;
#ifndef PLAIN9
  g=n90(at136.zy*vec2(3.1,4.7)+at136.x*3.);
#endif
  pigment=mix(pigment,vec3(.105,.078,.056),down*(.2+.45*g)*(1.-.35*wet90)); // 車底的煞車粉與塵土
 }
 pigment*=1.-wet90*(hull?.17:.34);
 if(mode==4||mode==5){
  vec3 g=cabin90(at136,-normalize(look90),dark)*vec3(.46,.53,.52)+incident*(.055+.85*rim);g+=sunCol90*.7*pow(lobe,900.)*facing;if(wet90>0.)g=mix(g,g*.86+incident*.2,min(1.,drop90.z));result=g;
 }else if(mode==6)result=vec3(.006,.012,.016)+incident*(.07+.8*rim);
 else if(steel){
  // 不鏽鋼：順著車長拉絲，陽光拉成一道直立的亮帶；一片一片鋼板明暗差一點點
  float brush=sin(y*348.)*.03*(1.-smoothstep(.001,.011,fwidth(y))),sheet=h90(vec2(floor(at136.z/1.32+.37),flag136.x+3.*step(0.,at136.x)))-.5,grain=dot(normalize((pose[car]*vec4(0.,0.,1.,0.)).xyz),normalize(eye+sunDir90)),band=pow(max(0.,1.-grain*grain),90.);
  result=pigment*light*(.5+brush+.035*sheet)+incident*pigment*(.78+.07*sheet)+incident*.3*rim+sunCol90*pigment*(.11*band+.1*pow(lobe,24.))*facing;
 }else if(mode==3)result=pigment*light*.6+incident*pigment*(.62+.3*rim)+sunCol90*(.35*pow(lobe,60.)+.05*pow(lobe,9.))*pigment*facing;
 else if(mode==2||mode==15||mode==11){result=pigment*light+incident*(.008+.05*rim);if(wet90>0.)result+=incident*wet90*(.05+.4*rim);}
 else if(mode==14)result=pigment*(.55+.9*dark)+pigment*light*.4;
 else if(mode==16)result=car==int(body9.y+.5)?vec3(1.,.035,.02)*1.25+incident*.06:vec3(.9,.95,1.)*(car==0?1.05*beam9:.0)+pigment*light*.5+incident*.08; // 燈條：車頭亮白、車尾亮紅
 else if(mode==9){vec3 s=texture2D(sign9,vec2(pigment136.r,(1.-pigment136.g+floor(pigment136.b*3.+.5))*.25)).rgb;result=pow(s,vec3(2.2))*(.9+.5*dark)+vec3(.006)+incident*(.03+.6*rim);}
 else if(mode==7||mode==8){
  float r=length(pigment136.rg-.5)*2.;vec3 lens=mode==7?vec3(1.,.952,.8):vec3(1.,.02,.012);bool lit=mode==7?car==0&&at136.z>0.&&beam9>0.:car==int(body9.y+.5)&&(car==0?at136.z<0.:at136.z>0.);if(mode==7)lens*=beam9;
  vec3 bowl=mix(vec3(.32,.33,.34),vec3(.8),.5+.5*sin(atan(pigment136.g-.5,pigment136.r-.5)*24.)*smoothstep(.1,.5,r))*light*(mode==7?1.:.0)+(mode==8?vec3(.22,.012,.012)*light*2.:vec3(0.))+incident*(.12+.5*rim);
  result=lit?lens*(.35+1.35*(1.-r*r)+.05*cos(r*32.)*(1.-smoothstep(9.,21.,range)))+incident*.08:bowl;result*=1.-.5*smoothstep(.86,1.,r);
 }else{float f=mode==10?.055+.8*rim:.042+.62*rim;result=mix(pigment*light,incident,clamp(f*(1.+.9*wet90),0.,.85))+sunCol90*(.55*pow(lobe,700.)+.075*pow(lobe,42.))*facing;} // 烤漆：外層透明漆的倒影與太陽亮點
#ifdef GLASS90
 {float f=.075+.8*rim,a=mode==6?.5:.2;vec3 g=incident*f*(mode==6?.8:1.)+sunCol90*.7*pow(lobe,900.)*facing;
  if(wet90>0.){float k=min(1.,drop90.z);g+=incident*.2*k;a=mix(a,.42,k);}
  float air=exp(-mist90*mist90*range*range);g=g*air+haze90*(1.-air)*a;gl_FragColor=vec4(g,a+f*.6);
  #include <colorspace_fragment>
  return;}
#endif
 if(wet90>0.){float k=min(1.,drop90.z)*(hull||pane?1.:.4);result=mix(result,result*.84+incident*(hull?.17:.24),k);}
 float fog=1.-exp(-mist90*mist90*range*range);result=mix(result,haze90,fog);
 gl_FragColor=vec4(result,1.);
 #include <colorspace_fragment>
}`;

// 同一款車常常同時開來好幾班：頂點與三角形在顯示卡上只放一份，最後一班收掉才釋放
function bank(T, g) {
  return g.bank ||= (() => { const at = new T.BufferAttribute(g.P, 4), pane = [], ix = a => new T.BufferAttribute(g.P.length / 4 < 65536 ? new Uint16Array(a) : new Uint32Array(a), 1); for (let i = 0; i < g.F.length; i += 3) if (GLASSY.includes(g.P[g.F[i] * 4 + 3] & 63)) pane.push(g.F[i], g.F[i + 1], g.F[i + 2]);
    return { use: 0, solid: ix(g.F), pane: pane.length ? ix(pane) : null, list: { position: at, spot: at, face: new T.BufferAttribute(g.N, 4, true), tint: new T.BufferAttribute(g.C, 4, true), leaf: new T.BufferAttribute(g.D || new Int16Array(g.P.length / 2), 2) } }; })();
}
function release(g, meshes) { const last = !--g.bank.use; for (const m of meshes) { if (!last) { for (const k in g.bank.list) m.geometry.deleteAttribute(k); m.geometry.index = null; } m.geometry.dispose(); } if (last) g.bank = null; }

// ── 會變的字：終點、車種。四列，一列一種看板 ──
function signs(T, look = {}, to, more) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#050607'; x.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 4; i++) { const s = look[i] || look[0] || {}, t = String(s.text ? s.text.replace('{to}', to).replace('{no}', more.no || '') : to); x.fillStyle = s.bg || '#0a0b0c'; x.fillRect(0, i * 64, 512, 64); x.fillStyle = s.fg || '#ff5a2a'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${s.weight || 600} ${s.size || 46}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`; if (s.gap) x.letterSpacing = s.gap + 'px'; x.fillText(t, 256, i * 64 + 34, 490); }
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.NoColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

// 整列車。parts 是每節的資料，U 是車身材質共用的數值（日光、雨水、座位表），body 是原本的車身（只借它更新姿態），near 是旁邊的車：沒有備好的客室，玻璃不必透明；rooms 是月台上看的車，窗裡有客室
export function createForm(T, { data, parts, uniforms: U, body, low, lite, to, run, coat = null, near = false, rooms = false }) {
  const n = parts.length, root = new T.Group(); root.name = '車身（Blender）'; const sign = signs(T, data.signs, to, { no: run?.train });
  const uniforms = { ...U, ...coat?.uniforms, step9: { value: data.step }, sign9: { value: sign }, halt9: { value: new T.Vector4() }, lamp9: { value: new T.Vector4() }, berth9: { value: Array.from({ length: 16 }, () => new T.Vector3(0, 1, 1)) }, body9: { value: new T.Vector3(Math.min(2.2, Math.max(1, .8 / Math.max(.2, parts[0].floor))), n - 1, 0) } };
  const make = (glass, door) => new T.ShaderMaterial({ defines: { ...glass && { GLASS90: 1 }, ...door && { DOOR9: 1 }, ...door?.real && { REAL9: 1 }, ...coat && { COAT9: 1 }, ...near && { BOTH9: 1 }, ...low && { PLAIN9: 1 }, ...(low || lite) && { SPARE9: 1 }, TREE9: low || lite ? '.85' : 'mix(.55+.6*n90(g*.9),.85,k)' }, vertexShader: vertex.replace('READ9', () => door?.read || ''), fragmentShader: fragment(coat), uniforms, side: T.DoubleSide, ...glass && { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor } });
  const solid = make(false), glass = low || near && !rooms ? null : make(true), items = [], before = body.onBeforeRender, ready = function (r, s, c) { before(r, s, c); this.material.uniformsNeedUpdate = true; };
  const used = new Map(); for (const p of parts) { const k = kindOf(data, p, n); (used.get(k) || used.set(k, []).get(k)).push(p.i); }
  for (const [name, cars] of used) for (const [lod, g] of data.kinds[name].lods.entries()) {
    if (low && !lod) continue; const B = bank(T, g), at = new T.InstancedBufferAttribute(new Float32Array(cars.length), 1); at.setUsage(T.DynamicDrawUsage);
    const geo = ix => { const o = new T.InstancedBufferGeometry(); for (const k in B.list) o.setAttribute(k, B.list[k]); o.setAttribute('car', at); o.setIndex(ix); o.instanceCount = 0; return o; };
    const a = new T.Mesh(geo(B.solid), solid), it = { g, cars, lod, at, meshes: [a] }; B.use++;
    if (glass && !lod && B.pane) { const b = new T.Mesh(geo(B.pane), glass); b.renderOrder = 1; b.name = '車窗玻璃'; it.meshes.push(b); it.pane = b; }
    for (const m of it.meshes) { m.frustumCulled = false; m.onBeforeRender = ready; root.add(m); } a.name = `車身 ${name} ${lod}`; items.push(it);
  }
  let key = '';
  return { root, uniforms, solid, items, make, ready, data, used, stale() { key = null; },
    // 近的幾節用細的模型；live 是客室已經備好、玻璃要透明的車
    select(near, visible, live) {
      const k = near.join() + '|' + visible.join() + '|' + live.join(); if (k === key) return; key = k;
      for (const it of items) { let c = 0; for (const i of it.cars) if (visible.includes(i) && (it.hole ? !live.includes(i) : low || near.includes(i) === !it.lod)) it.at.array[c++] = i; it.at.needsUpdate = true; for (const m of it.meshes) { m.geometry.instanceCount = c; m.visible = c > 0 && (m !== it.pane || live.length > 0); } }
    },
    // 車停在哪、月台在哪一側（gate.side：-1 是行進方向左邊），夜裡與地下的燈照這個算
    berth({ mids, s0, w, lit, cave, gate, length }) {
      const total = parts.reduce((a, p) => a + p.lengthM, 0), half = k => ((gate?.[k]?.length || total + 14) / 2), side = k => -(gate?.[k]?.side || -1);
      uniforms.halt9.value.set(-half(0), half(0), length - half(1), length + half(1)); uniforms.lamp9.value.set(side(0), side(1), lit, cave);
      for (const [i, p] of parts.entries()) { const t = p.flip ? -1 : 1; uniforms.berth9.value[i].set(s0 - w * mids[i], w * t, t); }
    },
    lamps: () => [[0, 7], [n - 1, 8]].flatMap(([i, mode]) => (parts[i].form.lamps || []).filter(l => l[0] === mode && l[3] * (mode === 8 && n === 1 ? -1 : 1) > 0).map(([, x, y, z]) => ({ i, at: new T.Vector3(x, y, z) }))),
    tris: () => items.reduce((s, it) => s + (it.meshes[0].visible ? it.meshes[0].geometry.instanceCount * it.meshes[0].geometry.index.count / 3 : 0), 0),
    dispose() { root.removeFromParent(); for (const it of items) if (it.g) release(it.g, it.meshes); else for (const m of it.meshes) m.geometry.dispose(); solid.dispose(); glass?.dispose(); sign.dispose(); } };
}
