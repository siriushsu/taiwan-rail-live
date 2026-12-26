// 雨打在車頂、道碴與鋼軌上的水花，車輪帶起的水珠與水霧。全部由顯示卡計算，一次送繪。
// 位置用「沿軌道、離中心、離軌面」表示：打在地上的固定在地面，打在車頂的跟著車走。
const SPAN = 64; // 只在鏡頭看的地方前後這麼長的範圍內有水花（公尺）
// lid：柴油機車只有駕駛室那一段是高的 [駕駛室頂前緣、後緣離車頭多遠, 機車多長, 機罩頂多高, 駕駛室頂多高]，沒有就整列一樣高
export function createSpray(T, { mids, parts, low, touch, axles, half = 1.44, lid = [0, 0, 0, 0, 0] }) {
  const k = low ? .3 : touch ? .5 : 1, len = parts.reduce((a, p) => a + p.lengthM, 0);
  const rows = [], add = (n, kind, f = () => [0, 0]) => { for (let i = 0; i < Math.round(n * k); i++) { const [a, b] = f(i); rows.push([Math.random(), Math.random(), Math.random(), kind, a, b]); } };
  const wheels = axles || []; if (!axles) parts.forEach((p, i) => { for (const e of [1, -1]) for (const g of [1, -1]) wheels.push(mids[i] - e * p.truck / 2 - g * p.axle / 2); });
  add(2800, 0); add(2000, 1);                                                   // 地面、車頂
  add(wheels.length * 11, 2, i => [wheels[i % wheels.length], i % 2 ? 1 : -1]);    // 車輪水霧
  add(wheels.length * 20, 3, i => [wheels[i % wheels.length], i % 2 ? 1 : -1]);   // 車輪甩出的水珠
  add(420, 4);                                                                  // 車頂被風扯散的水霧
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('seed', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(0, 4))), 4));
  g.setAttribute('spot', new T.InstancedBufferAttribute(new Float32Array(rows.flatMap(r => r.slice(4))), 2)); g.instanceCount = rows.length;
  const V3 = () => ({ value: new T.Vector3() }), F = (v = 0) => ({ value: v });
  const u = { O: V3(), D: V3(), K: V3(), haze: V3(), lamp: V3(), clock: F(), run: F(), rain: F(), wet: F(), nose: F(), here: F(), len: F(len), top: F((parts[1] || parts[0]).roof), half9: F(half), lid9: { value: lid } };
  const mat = new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `
attribute vec4 seed;attribute vec2 spot;
uniform vec3 O,D,K;uniform float clock,run,rain,wet,nose,here,len,top,half9,lid9[5];
varying vec2 q;varying float age,kind,tone,rnd;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float roof9(float d,float c,float y){return d<lid9[2]?(d>lid9[0]&&d<lid9[1]?lid9[4]:lid9[3])-.07*c*c:y;}
void main(){
 q=position.xy;kind=seed.w;rnd=seed.z;
 float life=kind<1.5?.2+.12*seed.z:kind<2.5?.55+.5*seed.z:kind<3.5?.26+.22*seed.z:.35+.3*seed.z;
 float t=clock/life+seed.z*37.,turn=floor(t);age=t-turn;
 float r1=h(vec2(seed.x*91.,turn)),r2=h(vec2(turn,seed.y*77.)),r3=h(vec2(turn+3.,seed.x*53.)),fast=smoothstep(3.,30.,run);
 float x=0.,lat=0.,y=0.;vec2 size=vec2(.1);tone=1.;vec2 pull=vec2(0.);
 float L=${SPAN.toFixed(1)};
 if(kind<.5){ // 道碴與軌枕
  x=mod(seed.x*L+r1*3.-here,L)-L*.5;lat=(seed.y-.5)*13.+(r2-.5)*.6;
  float a=abs(lat);y=a<.52?-.17:abs(a-.57)<.05?.0:a<1.5?-.17:-.27;
  size=vec2(.1,.085)*(.55+1.1*r3);tone=step(r3*.98,rain);
  // 車底淋不到雨
  if(a<1.25&&x<nose&&x>nose-len)tone=0.;
 }else if(kind<1.5){ // 車頂
  x=mod(seed.x*L+r1*2.+nose,L)-L*.5;lat=(seed.y*2.-1.)*1.36*half9/1.44;float c=abs(lat)/half9;y=top-.06-.42*pow(c,4.)-.03*c;
  size=vec2(.085,.09)*(.55+1.1*r3);tone=step(r3*.98,rain);x-=age*life*run*.35*(.3+r2);
  y=roof9(nose-x,c,y);if(x>nose-2.4||x<nose-len+2.4)tone=0.;
 }else if(kind<2.5){ // 水霧
  x=nose-spot.x-run*life*age*(.3+.3*r1)-.2;lat=spot.y*(.8+(.35+1.5*r2)*pow(age,.6)*(.4+.6*fast));y=.1+(.2+1.15*r3*r3)*pow(age,.75)*fast;
  size=vec2(mix(.2,1.2,age)*(1.+.9*fast),mix(.12,.62,age))*(.7+.6*r3);tone=fast*wet;
 }else if(kind<3.5){ // 水珠
  float v=run*(.35+.4*r1),s=age*life;x=nose-spot.x-(run-v*.55)*s;lat=spot.y*(.72+(1.2+3.6*r2)*s*(.5+fast));y=.1+(1.3+3.1*r3)*fast*s-4.9*s*s;
  size=vec2(.014+.07*fast,.011)*(.6+r3);tone=fast*wet;
 }else{ // 車頂水霧
  x=mod(seed.x*L+r1*6.+nose,L)-L*.5;x-=run*life*age*.6;lat=(r2*2.-1.)*1.3*half9/1.44;float c=abs(lat)/half9;y=roof9(nose-x,c,top-.42*pow(c,4.))+.02+.3*age*(.4+r3);
  size=vec2(mix(.18,.8,age)*(1.+fast),mix(.05,.2,age));tone=rain*(.2+.8*fast)*.55;
  if(x>nose-3.||x<nose-len+2.)tone=0.;
 }
 if(abs(x)>L*.75)tone=0.;
 vec3 F=normalize(D+K*x),R=normalize(cross(F,vec3(0.,1.,0.))),at=O+D*x+K*x*x*.5+R*lat;at.y+=y;
 vec4 e=viewMatrix*vec4(at,1.);
 // 水花站在地上，水霧與水珠沿著車子走的方向拉長
 vec2 dir=kind<1.5?vec2(1.,0.):normalize((viewMatrix*vec4(F,0.)).xy+vec2(1e-4,0.));
 vec2 p=q*size;if(kind<1.5)p.y+=size.y*.85;
 float px=.0011*-e.z;if(kind<1.5||kind>2.5&&kind<3.5)p*=max(1.,px*1.6/size.y*.5); // 遠處不小於約一個像素
 e.xy+=dir*p.x+vec2(-dir.y,dir.x)*p.y;
 if(tone<=.001||e.z>-.4){gl_Position=vec4(2.,2.,2.,1.);return;}
 tone*=smoothstep(.4,2.2,-e.z)*(1.-smoothstep(26.,44.,-e.z));
 gl_Position=projectionMatrix*e;
 // 靠鏡頭這一側的水霧，深度往前讓兩公尺多，才不會被車裙切出直線
 if(kind>1.5&&kind<2.5&&dot(cameraPosition-at,R)*lat>0.){vec4 c=projectionMatrix*vec4(e.xyz*(1.-min(2.4,-e.z*.4)/length(e.xyz)),1.);gl_Position.z=c.z/c.w*gl_Position.w;}
}`, fragmentShader: `
uniform vec3 haze,lamp;varying vec2 q;varying float age,kind,tone,rnd;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){
 float a=0.;
 if(kind<1.5){ // 水冠：底下一圈，上面濺起幾顆水珠
  float ring=abs(length(vec2(q.x,(q.y+.82)*3.2))-.18-.62*age);a=(1.-smoothstep(.03,.13,ring))*(1.-age)*.4;
  for(int i=0;i<6;i++){float f=float(i),r=h(vec2(f,rnd*91.)),v=(r-.5)*1.9,up=1.5+1.3*h(vec2(rnd*57.,f));
   vec2 c=vec2(v*age,-.82+up*age-1.9*age*age);a+=(1.-smoothstep(.02,.12,length((q-c)*vec2(1.,.62))))*(1.-age*.8)*.75;}
  a+=(1.-smoothstep(.0,.34,length(vec2(q.x,(q.y+.62)*.9))))*(1.-smoothstep(.0,.35,age))*.8;
 }else if(kind>2.5&&kind<3.5)a=(1.-smoothstep(.25,1.,length(q)))*(1.-age*.6);
 else{float d=length(q);a=(1.-smoothstep(.1,1.,d))*(.35+.9*n(q*1.9+rnd*40.+age*1.5))*smoothstep(0.,.12,age)*(1.-age)*(1.-age*.3);}
 gl_FragColor=vec4(haze*(kind<1.5||kind>2.5&&kind<3.5?1.12:1.06)+lamp,clamp(a*tone*(kind<1.5?.72:1.),0.,.9));
}` });
  const mesh = new T.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 20; mesh.name = '水花'; mesh.visible = false;
  const p = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(); let clock = 0;
  function frame(n, st, along, U, dt) {
    mesh.visible = U.wet90.value > .02; if (!mesh.visible) return;
    const w = n.reverse23 ? -1 : 1, s = st.s - w * along, H = 24, c = n.at(s), f = n.at(s + w * H), r = n.at(s - w * H);
    p.set(c.x, c.y, c.z); a.set(f.x, f.y, f.z).sub(p); b.set(r.x, r.y, r.z).sub(p);
    u.O.value.copy(p); u.D.value.subVectors(a, b).multiplyScalar(.5 / H); u.K.value.addVectors(a, b).multiplyScalar(1 / H / H);
    clock = (clock + dt) % 900; u.clock.value = clock; u.run.value = st.v / 3.6; u.rain.value = U.rain90.value; u.wet.value = U.wet90.value;
    u.nose.value = along; u.here.value = ((w * s) % SPAN + SPAN) % SPAN; u.haze.value.copy(U.haze90.value).lerp(U.hemiSky90.value, .12);
  }
  return { mesh, frame, uniforms: u, dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); } };
}
