import * as T from "../../three.js";
const PI = Math.PI;
export const low = new URLSearchParams(location.search).get("quality") === "low";
export const ink = 1844264, seal = 1383197;
export function environment(canvas) {
  const env = canvas(low ? 128 : 256, low ? 64 : 128, (c, w, h) => {
    c.scale(w / 256, h / 128);
    const grad = c.createLinearGradient(0, 0, 0, 128);
    for (const [p, col] of [[0, "#525d64"], [0.13, "#c3c6bc"], [0.26, "#7f8987"], [0.29, "#eee6db"], [0.39, "#394955"], [0.52, "#202c32"], [0.57, "#adbac0"], [0.64, "#8a957d"], [0.7, "#5e7476"], [0.78, "#1e292c"], [1, "#6a7374"]]) grad.addColorStop(p, col);
    c.fillStyle = grad;
    c.fillRect(0, 0, 256, 128);
    for (let k = -1; k < 3; k++) {
      const x = k * 128;
      c.fillStyle = "#263235";
      c.fillRect(x + 12, 42, 100, 30);
      for (let i = 0; i < 4; i++) {
        const y = 44 + i % 2 * 2, u = x + 14 + i * 24, g = c.createLinearGradient(u, y, u + 3, y + 24);
        g.addColorStop(0, "#fbfeff");
        g.addColorStop(0.6, "#bedae8");
        g.addColorStop(0.61, "#77938b");
        g.addColorStop(1, "#465e54");
        c.fillStyle = g;
        c.fillRect(u, y, 20, 23);
        c.fillStyle = "#eaf2eb";
        c.fillRect(u - 2, y - 7, 1, 42);
        c.fillStyle = "#304148";
        c.fillRect(u - 4, y - 7, 1, 48);
      }
      for (let j = 0; j < 3; j++) {
        c.fillStyle = "#fffdf4";
        c.fillRect(x + 5 + 41 * j, 16, 39, 5);
        c.fillRect(x + 5 + 41 * j, 24, 39, 2);
        c.fillStyle = "#d0dddd";
        c.fillRect(x + 8 + 41 * j, 99, 35, 2);
      }
      c.fillStyle = "#cbbc9e";
      c.fillRect(x + 34, 76, 62, 2);
    }
  });
  env.wrapS = T.RepeatWrapping;
  env.name = "車內反射";
  return env;
}
const declarations = `
varying vec3 local135;
varying float type135;
varying vec2 mark135;
uniform sampler2D label135;
uniform sampler2D tint135;
uniform sampler2D room135;
uniform float shade135;
float speck135(vec2 x) {
 vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z)-.5;
}
float band135(float x,float halfw){
 float a=max(.0001,fwidth(x)*.6);
 return (1.-smoothstep(halfw-a,halfw+a,abs(x)))*min(1.,halfw*2./a);
}
vec3 ray135(vec3 direction){
 return texture2D(room135,vec2(atan(direction.z,direction.x)*.159155+.5,.5+asin(clamp(direction.y,-.999,.999))*.31831)).rgb;
}
`;
const reflect = `
 vec3 n135=inverseTransformDirection(normal,viewMatrix);
 vec3 look135=normalize(vViewPosition);
 vec3 r135=inverseTransformDirection(reflect(-look135,normal),viewMatrix);
 vec3 e135=ray135(r135)*shade135;
 float rim135=clamp(1.-abs(dot(look135,normal)),0.,1.);
 float angle135=rim135*rim135;
 vec3 p135=local135;
 vec3 abs135=abs(n135);
 vec2 sheet135=vec2(p135.x+abs135.x*p135.z,p135.y+abs135.y*p135.z);
 float t135=floor(type135+.5);
 float grain135=speck135(floor(sheet135*490.))*clamp(1.5-length(fwidth(sheet135))*120.,.0,1.);
 float wear135=clamp((1.-max(max(abs135.x,abs135.y),abs135.z))*3.3,0.,1.);
 float light135=shade135;
 vec3 base135=outgoingLight;
 if(t135==11.){
  float lum=texture2D(label135,mark135).r;
  vec2 cc=texture2D(tint135,mark135).rg-vec2(128./255.);
  vec3 ink=lum+vec3(1.402*cc.y,-.344136*cc.x-.714136*cc.y,1.772*cc.x);
  outgoingLight=sRGBTransferEOTF(vec4(clamp(ink,0.,1.),1.)).rgb*(.85+.15*light135);
 }else if(t135>0.5 && t135<3.5){
  // 拉絲不鏽鋼、深色鍍層、黃銅色握把。曲面高光隨鏡位改變。
  float brush=grain135*.07;
  #ifndef LITE135
   brush+=speck135(floor(sheet135*vec2(160.,1120.)))*.084;
  #endif
  vec3 polish=t135>2.5?vec3(.991,.686,.313):vec3(.865,.954,1.);
  float amount=t135<1.5?.93:(t135<2.5?.24:.66);
  outgoingLight=base135*.23+polish*(amount+.18*angle135)*(.013+e135*(.86+brush)+pow(e135,vec3(8.))*.65);
 }else if(t135==4.){
  outgoingLight=base135*.77+e135*(.007+.036*angle135);
 }else if(t135==5.){
  outgoingLight=base135+e135*(.055+.14*angle135);
 }else if(t135==6.){
  vec2 floorUV=p135.xz;
  float edge=abs(p135.x),dist=(.99-edge);
  vec2 tile=abs(fract((floorUV+vec2(.0,.73))*vec2(1./1.51,1./1.92))-.5);
  float seam=max(band135(tile.x,.0019),band135(tile.y,.0014));
  float shine=band135(edge-.49,.079)+.55*band135(edge-.48,.143);
  float fleck=speck135(floor(floorUV*322.));
  float scuff=0.;
  #ifndef LITE135
  float skew=floorUV.y+.13*floorUV.x;
  float nick=speck135(floor(vec2(floorUV.x*4.,skew*445.)));
  scuff=step(.476,abs(nick))*nick*.20*clamp(1.-fwidth(skew)*91.,0.,1.);
  #endif
  outgoingLight=base135*(1.+fleck*.21+scuff-.19*seam)*(.55+.45*smoothstep(-.13,.48,dist))
   +shine*(.037+.13*angle135)*(.74+fleck*.3)*vec3(.93,.99,1.)+e135*.036;
 }else if(t135==7.){
  vec2 threads=sheet135*vec2(1286.,970.);
  float warp=sin(threads.x+sin(threads.y))*cos(threads.y);
  outgoingLight=base135*(1.+grain135*.24+.15*warp*clamp(1.-length(fwidth(threads))*.18,0.,1.))+.022*angle135;
 }else if(t135==8.){
  outgoingLight=base135*(.93+.09*grain135)+e135*(.048+.33*angle135);
 }else if(t135==9.){
  outgoingLight=base135*(1.+grain135*.118)+e135*(.019+.047*angle135)+wear135*light135*.035;
 }else if(t135==10.){
  outgoingLight=base135*.38+diffuseColor.rgb*1.18+e135*(.31+.22*angle135);
 }else{
  outgoingLight=base135*(1.+grain135*.062)+e135*(.009+.035*angle135);
 }
`;
function shader(mat, env, light, kind = 0, labels = { value: env }, tint = { value: env }) {
  mat.customProgramCacheKey = () => String(kind) + (low ? "lite" : "fine") + "135-v2";
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.room135 = { value: env };
    sh.uniforms.label135 = labels;
    sh.uniforms.tint135 = tint;
    sh.uniforms.shade135 = light;
    sh.vertexShader = "varying vec3 local135;varying float type135;varying vec2 mark135;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
  local135=position;type135=${kind ? kind + "." : "floor(uv.x*.25)"};mark135=vec2(uv.x-44.,uv.y);`);
    sh.fragmentShader = (low ? "#define LITE135\n" : "") + declarations + sh.fragmentShader.replace("#include <opaque_fragment>", reflect + "\n#include <opaque_fragment>");
  };
  return mat;
}
export function finishes(h) {
  const env = environment(h.canvas), light = { value: 1 };
  h.metal.envMap = h.rim.envMap = null;
  const labels = { value: env }, tint = { value: env };
  shader(h.standard, env, light, 0, labels, tint);
  shader(h.metal, env, light, 1);
  shader(h.rim, env, light, 2);
  h.standard.specular.setHex(2105633);
  h.standard.shininess = 31;
  const glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: { room135: { value: env }, shade135: light },
    vertexShader: `varying vec3 dir;varying vec3 n;varying vec2 coords;
   void main(){vec4 p=modelViewMatrix*vec4(position,1.);dir=p.xyz;n=normalMatrix*normal;coords=uv;gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec3 dir;varying vec3 n;varying vec2 coords;
   uniform sampler2D room135;uniform float shade135;
   void main(){
    vec3 R=reflect(normalize(dir),normalize(n))*mat3(viewMatrix);
    float a=pow(1.-abs(dot(normalize(dir),normalize(n))),2.);
    vec2 pt=vec2(.5+atan(R.z,R.x)*.159155,.5+asin(clamp(R.y,-.999,.999))*.31831);
    vec3 e=texture2D(room135,pt).rgb*.73+texture2D(room135,pt+vec2(.005,.011)).rgb*.27;
    vec2 d=min(coords,1.-coords);
    float frame=1.-smoothstep(.0,.084,min(d.x,d.y));
    gl_FragColor=vec4((e*.59+vec3(.025,.079,.124))*shade135,.102+.23*a+.15*frame);
    #include <colorspace_fragment>
   }`
  });
  const contact = h.basic(h.canvas(96, 96, (c, w, h2) => {
    const g = c.createRadialGradient(48, 48, 1, 48, 48, 48);
    for (const [u, v] of [[0, 0.88], [0.52, 0.63], [0.83, 0.21], [1, 0]]) g.addColorStop(u, "rgba(13,19,22," + v + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h2);
  }), { transparent: true, depthWrite: false });
  const darken = (g, x, y, z, w, hgt, angle = 0) => {
    const a = h.plane(g, contact, x, y, z, w, hgt);
    a.rotation.x = angle;
    return a;
  };
  return { env, light, glass, contact, darken, base: h.standard, labels, tint };
}
export function kinds(h) {
  const tag = (obj, v) => {
    obj.userData.fine135 = v;
    return obj;
  };
  const map = (fn, v) => (...q) => tag(h[fn](...q), v);
  return { tag, steel: map("rod", 1), bronze: map("rod", 3), skin: map("box", 9), grip: map("box", 4), tire: map("rod", 4), poly: map("box", 8), light: map("ball", 10) };
}
export function graphic(h, g, atlas, name, x, y, z, w, b) {
  const [u0, v0, u1, v1] = atlas.uv[name];
  let geo;
  if (name !== "sticker") geo = new T.PlaneGeometry(w, b);
  else if (!atlas.isDR) geo = new T.CircleGeometry(0.483 * w, low ? 16 : 32);
  else {
    geo = new T.BufferGeometry();
    const q = [0.5, 0.963, 0.012, 0.091, 0.988, 0.091];
    geo.setAttribute("uv", new T.Float32BufferAttribute(q, 2));
    geo.setAttribute("position", new T.Float32BufferAttribute([0, 0.463 * b, 0, -0.488 * w, -0.409 * b, 0, 0.488 * w, -0.409 * b, 0], 3));
    geo.setIndex([0, 1, 2]);
    geo.computeVertexNormals();
  }
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + (u1 - u0) * uv.getX(i), v0 + (v1 - v0) * uv.getY(i));
  return h.put(g, geo, atlas.mat, x, y, z);
}
