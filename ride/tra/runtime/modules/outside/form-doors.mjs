// Blender 車身的車門：門扇由頂點程式往旁邊推（見 form.mjs 的 DOOR9），門洞後面另外畫一片看得進去的車廂。
// 對月台門用的門位表跟車身是照片貼圖的那一套同一份（drive/own-doors.js）。
import { READ, ROOM, table } from '../../../../runtime/modules/drive/own-doors.js';
const hole = { v: `uniform mat4 pose[16],viewPose137[16];uniform float step9,open90[16];uniform vec4 door9[16];attribute vec4 spot;attribute vec2 leaf;attribute float car;varying vec3 own137,look90,flag136;varying float move9,mid9;
READ9
void main(){
 int i=int(car+.5);mat4 p=modelMatrix*pose[i];vec3 at=spot.xyz*step9;own137=at;mid9=leaf.x*step9;flag136=vec3(car,0.,0.);
 bool on=open137>.002&&at.x*side137[i]>0.&&slide9(leaf.x*step9,i).z<0.;
 move9=move137*slide9(at.z,i).x;at.z+=move9;look90=transpose(mat3(p))*(cameraPosition-(p*vec4(at,1.)).xyz);
 on=on&&look90.x*at.x>0.; // 從另一側看不到這邊的門洞
 gl_Position=on?projectionMatrix*viewPose137[i]*vec4(at,1.):vec4(2.,2.,2.,1.);
}`,
  f: `#define KIT137
uniform vec3 hemiSky90,sunCol90,haze90,wall90,sill90,cloth90,floor90,ceil90;uniform vec4 weather;uniform vec4 door9[16];uniform float mist90;varying vec3 own137,look90,flag136;varying float move9,mid9;
READ9
ROOM9
// 窄門的車（高鐵、特急、柴聯、客車）：一進門是通道，前後各一道通往客室的門，對面是另一側的車門
vec3 entry9(vec3 p,vec3 d,float s,float F,float dark,float dw,out float deep){
 float C=F+2.12,tw=(-s*half137-p.x)/(abs(d.x)<1e-4?-s*1e-4:d.x),ty=d.y<0.?(F-p.y)/min(d.y,-1e-4):(C-p.y)/max(d.y,1e-4),tz=(mid9+(d.z<0.?-1.:1.)*(dw*.5+.34)-p.z)/(d.z<0.?min(d.z,-1e-4):max(d.z,1e-4)),t=min(tw,min(ty,tz));
 vec3 h=p+d*t,c,view=mix(haze90*.72,vec3(.02,.025,.035),dark),leaf=mix(wall90,vec3(.45),.35);float y=h.y-F;deep=t;
 if(t==tz){float a=abs(h.x);c=wall90;if(a<.42&&y<1.92)c=a>.39||y>1.89?leaf*.4:a<.27&&y>.7&&y<1.72?mix(cloth90,wall90,.35)*.75:leaf;}
 else if(t==tw){float a=abs(h.z-mid9)-dw*.5;c=a<0.?leaf:wall90;if(abs(a)<.012)c*=.35;if(a<-dw*.24&&y>.95&&y<1.6)c=view;}
 else c=d.y<0.?floor90*(abs(h.x)>half137-.3?.55:1.):ceil90+vec3(1.1)*smoothstep(.2,.17,abs(h.x));
 return c*(hemiSky90*.13+sunCol90*.03+vec3(1.,.965,.9)*mix(.2,.6,dark))*exp(-t*.06);
}
#ifdef REAL9
uniform float real137[16];uniform vec2 span137[16];
#endif
void main(){
 int car=int(flag136.x+.5);float deep,range=length(look90),dark=max(weather.z,weather.x);
 vec3 d=-look90/range,result;float F=door9[car].w; // 地板通常比門底高一截，露出來的是門檻
 if(own137.y<F){deep=.01;result=mix(sill90,vec3(.3),.6)*(hemiSky90*.13+vec3(1.,.965,.9)*mix(.12,.4,dark));}
 else if(door9[car].x<.92)result=entry9(own137,d,sign(own137.x),F,dark,door9[car].x,deep);
 else result=inside137(own137,d,sign(own137.x),F,dark,car,deep);
#ifdef REAL9
 {float z=own137.z+move9,real=z>span137[car].x&&z<span137[car].y?real137[car]:0.;if(own137.y<F)real=0.;if(real>=1.)discard;if(real>0.)deep=min(3.3/max(.02,abs(d.x)),(own137.y-F+.09)/max(1e-4,-d.y));} // 真的車廂淡入時退到對面牆，地板只退九公分：再深，轉向架會從地板透出來
#endif
 gl_FragDepth=min(.999999,gl_FragCoord.z+.5*projectionMatrix[3][2]*gl_FragCoord.w*(1./(1.+deep/range)-1.)); // 門洞的深度換成車廂裡的深度，走進去的人才不會被門面切掉
 gl_FragColor=vec4(mix(result,haze90,1.-exp(-mist90*mist90*range*range)),1.);
 #include <colorspace_fragment>
}` };
/** 讓車門可以開。plan 是每節每扇門挪到哪裡、開不開（見 own-doors.js 的 planDoors）；real 是月台那一頁要從門洞露出真的車廂 */
export function hangDoors(T, form, parts, plan, { real = false } = {}) {
  const { data, uniforms, items } = form, map = new T.DataTexture(table(parts, plan), 1024, 16, T.RGBAFormat, T.FloatType); map.needsUpdate = true;
  const array = f => ({ value: Array.from({ length: 16 }, (_, i) => f(parts[i])) }), u = { slide137: { value: map }, move137: { value: 0 }, open137: { value: 0 }, side137: { value: new Float32Array(16) }, half137: { value: parts[0].width / 2 - .09 }, door9: array(p => { const k = p?.form; return k?.doorY ? new T.Vector4(k.dw, ...k.doorY, Math.max(k.doorY[0] + .01, k.base)) : new T.Vector4(0, 9, 9, 0); }) };
  if (real) Object.assign(u, { real137: { value: new Float32Array(16) }, span137: array(() => new T.Vector2()), eye137: array(() => new T.Vector3()) });
  Object.assign(uniforms, u);
  const door = { read: READ, real }, solid = form.make(false, door), glass = items.some(it => it.pane) ? form.make(true, door) : null, was = items.map(it => it.meshes.map(m => m.material));
  const gap = new T.ShaderMaterial({ defines: real ? { REAL9: 1 } : {}, uniforms, vertexShader: hole.v.replace('READ9', READ), fragmentShader: hole.f.replace('READ9', READ).replace('ROOM9', ROOM), side: T.DoubleSide }), gaps = [];
  for (const [name, cars] of form.used) { const k = data.kinds[name]; if (!k.leaf) continue; // 門洞：比門寬一點，藏在車皮後面
    const P = [], D = [], F = [], s = data.step, x = k.leaf.x - .05; for (const z of k.doors) for (const e of [-1, 1]) { const o = P.length / 4; for (const [a, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(e * x / s, (y ? k.doorY[1] : k.leaf.foot) / s, (z + a * (k.dw / 2 + .03)) / s, 0); D.push(z / s, 0); } F.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(cars.length), 1), spot = new T.Float32BufferAttribute(P, 4); at.setUsage(T.DynamicDrawUsage); g.setAttribute('position', spot); g.setAttribute('spot', spot); g.setAttribute('leaf', new T.Float32BufferAttribute(D, 2)); g.setAttribute('car', at); g.setIndex(F); g.instanceCount = 0;
    const m = new T.Mesh(g, gap); m.name = '門洞 ' + name; m.frustumCulled = false; m.onBeforeRender = form.ready; m.visible = false; form.root.add(m); const it = { cars, at, hole: true, lod: 9, meshes: [m] }; items.push(it); gaps.push(it); }
  gap.visible = real; form.stale(); let on = false;
  return { u, get now() { return u.open137.value; },
    // 平常用原本的材質，挪門或開門才換上
    wear(go) { const next = real || go || u.open137.value > 0 || u.move137.value > 0; if (next === on) return; on = gap.visible = next; was.forEach((l, i) => l.forEach((m, j) => { items[i].meshes[j].material = on ? j ? glass : solid : m; })); },
    dispose() { on = true; u.open137.value = u.move137.value = 0; was.forEach((l, i) => l.forEach((m, j) => { items[i].meshes[j].material = m; })); for (const it of gaps) { items.splice(items.indexOf(it), 1); it.meshes[0].removeFromParent(); it.meshes[0].geometry.dispose(); } form.stale(); solid.dispose(); glass?.dispose(); gap.dispose(); map.dispose(); } };
}
