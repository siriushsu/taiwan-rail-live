import { pace } from "../../../../runtime/modules/motion/pace.js";
import { picture } from "../../../../runtime/modules/motion/pic.js";
function Qe() {
}
function Ue() {
  return 0;
}
function u1() {
  let e, t, n, c, s;
  return function(i, o, d, r, u) {
    let h = i.fillStyle;
    if (!o || !Number.isInteger(d) || !Number.isInteger(r) || !/^#[\da-f]{6}$/i.test(h) || typeof i.drawImage != "function") return void 0;
    if (o !== t || n !== u || c !== h) {
      let p = Ue(o);
      if (p < 192 || p > 1024) return void 0;
      e ??= document.createElement("canvas"), e.width = p * 4, e.height = 96;
      let O = e.getContext("2d", { willReadFrequently: true });
      O.scale(4, 4), O.fillStyle = h, O.fillRect(0, 0, p, 24), s = p, t = o, n = u, c = h;
    }
    i.drawImage(e, d, r, s, 24), i.fillStyle = u;
  };
}
function h1(e, t) {
  let n = e.solid;
  if (!n || n.transparent || n.defines.IMAGE || !n.depthWrite) return false;
  let c = t.find((l) => l.material === n)?.geometry.attributes.effect;
  if (!c || c.itemSize !== 3 || !c.count || !n.vertexShader.includes("finish=effect.z-10.*part61;")) return false;
  for (let l = 2; l < c.array.length; l += 3) {
    let i = c.array[l];
    if (!(i >= 0 && i % 10 <= 2)) return false;
  }
  let s = "if(finish>2.5&&!gl_FrontFacing)discard;";
  return n.fragmentShader.includes(s) ? (n.fragmentShader = n.fragmentShader.replace(s, ""), true) : false;
}
function Xe(e, t, n) {
  let c = new e.Frustum(), s = new e.Vector3(), l = new e.Matrix4(), i = new e.Sphere(), o = n.map((r) => {
    let u = r.geometry, h = u.index.array, p = u.attributes.position.array, O = /* @__PURE__ */ new Map();
    for (let L = 0; L < h.length; L += 3) {
      let a = Math.floor(p[h[L] * 3 + 2] / 3), f = O.get(a);
      f || (f = { indices: [], bounds: new e.Box3() }, O.set(a, f));
      for (let g = 0; g < 3; g++) {
        let b = h[L + g];
        f.indices.push(b), f.bounds.expandByPoint(s.fromArray(p, 3 * b));
      }
    }
    let x = [...O.keys()].sort((L, a) => L - a).map((L) => O.get(L)), m = 0;
    for (let L of x) L.start = m, h.set(L.indices, m), m += L.indices.length, L.end = m, L.indices = null, L.bounds.expandByScalar(1.12);
    return () => {
      let L = 1 / 0, a = 0;
      for (let f of x) c.intersectsBox(f.bounds) && (L = Math.min(L, f.start), a = f.end);
      r.visible = a > 0, a > 0 && u.setDrawRange(L, a - L);
    };
  }), d = (r) => (i.center.set(r[0], r[1] + 0.93, r[2]), i.radius = 1.83, c.intersectsSphere(i));
  return (r) => {
    r.updateMatrixWorld(), c.setFromProjectionMatrix(l.multiplyMatrices(r.projectionMatrix, r.matrixWorldInverse).multiply(t.matrixWorld));
    for (let u of o) u();
    return d;
  };
}
function je(e) {
  let t = e.solid, n = (d, r) => d.fragmentShader.split("#ifdef " + r)[1].split("#endif")[0], c = t.fragmentShader, s = n(t, "HARDWARE"), l = n(e.lid, "LID"), i = n(e.column, "COLUMN"), o = n(e.wall, "STONE").replaceAll("texture2D(surface,vUv)", "px61");
  return t.uniforms.lid61 = e.lid.uniforms.surface, t.uniforms.paint61 = e.column.uniforms.surface, t.uniforms.stone61 = e.wall.uniforms.surface, t.vertexShader = `varying float part61;
` + t.vertexShader.replace("finish=effect.z;", "part61=floor(effect.z/10.);finish=effect.z-10.*part61;"), t.fragmentShader = `varying float part61; uniform sampler2D lid61,paint61,stone61;
` + c.replace("#ifdef PAVING", `
  vec2 x61=dFdx(vUv),y61=dFdy(vUv);
  if(part61>.5){
   vec4 px61=part61<1.5?textureGrad(lid61,vUv,x61,y61):part61<2.5?textureGrad(paint61,vUv,x61,y61):textureGrad(stone61,vUv,x61,y61);
   c*=px61.rgb;
   if(part61<1.5){${l}}else if(part61<2.5){${i}}else{${o}}
  }
  #ifdef PAVING`).replace(s, `
 if(part61<.5){` + s + `}
`), e;
}
var De = { band0: [1, 1, 1508, 179], band1: [1, 187, 1508, 179], go0: [1519, 1, 1118, 179], go1: [1519, 187, 1118, 179], transfer: [2646, 1, 422, 361], wall: [1, 376, 706, 170], caution: [719, 376, 546, 113], alight: [1281, 376, 610, 81], car0: [1901, 379, 184, 132], car1: [2093, 379, 184, 132], car2: [2285, 379, 184, 132], car3: [2477, 379, 184, 132], car4: [2669, 379, 184, 132], car5: [2861, 379, 184, 132], exit: [1, 563, 374, 109], name: [381, 563, 721, 148], lamp: [1111, 563, 699, 128], vent: [1818, 563, 638, 118], aux0: [2471, 563, 188, 90], aux1: [2669, 563, 188, 90], aux2: [2867, 563, 188, 90], ad0: [1, 725, 1016, 500], ad1: [1025, 725, 1016, 500], ad2: [2049, 725, 1016, 500], ad3: [1, 1235, 1016, 500], ad4: [1025, 1235, 1016, 500], ad5: [2049, 1235, 1016, 500], route: [1, 1751, 1618, 292], queue: [1631, 1751, 771, 285], help: [2411, 1751, 650, 284] };
var B = [1, -1], re = Math.PI, Z1 = `
 attribute vec3 shade;
 attribute vec3 effect;
 uniform float slide;
 varying vec3 vShade, vPoint, vLocal, vNormal;
 varying vec2 vUv;
 varying float finish;
 void main(){
  vShade=shade; vUv=uv; finish=effect.z;
  vec3 p=position+vec3(effect.x,0.,effect.y)*slide;
  vLocal=p; vNormal=normal;
  vec4 wp=modelMatrix*vec4(p,1.);
  vPoint=wp.xyz;
  // 先在雙精度組出相對鏡頭矩陣，避免投影矩陣與全線大座標相乘丟失深度精度。
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(p,1.));
 }`, I1 = `
 varying vec3 vShade,vPoint,vLocal,vNormal;
 varying float finish;
 varying vec2 vUv;
 uniform sampler2D surface,reflection;
 uniform mat4 projector;
 uniform vec3 viewer;
 uniform float flash;
 float sq(float x){return x*x;}
 void main(){
  if(finish>2.5&&!gl_FrontFacing)discard;
  vec3 ray=normalize(viewer-vLocal);
  vec3 n=normalize(vNormal);
  float a=1.;
  vec3 c=vShade;
  #ifdef IMAGE
   vec4 px=texture2D(surface,vUv);
   // 藍帶使用螢幕像素的斜向四點覆蓋，遠距離逐漸切到較粗的 mip。
   // 近距離保留原字圖，梯度在條件外求，避免分支交界的導數不連續。
   vec2 gx=dFdx(vUv),gy=dFdy(vUv);
   if(finish>3.5){
    vec2 size=vec2(3072.,2048.);
    float minify=smoothstep(1.25,7.0,max(length(gx*size),length(gy*size)));
    float wide=minify*(1.-smoothstep(.29,.77,abs(dot(ray,n))));
    vec2 r1=(gx*0.39+gy*0.17)*wide,r2=(gy*0.39-gx*0.17)*wide;
    gx*=1.+.32*wide;gy*=1.+.32*wide;
    px=.25*(textureGrad(surface,vUv+r1,gx,gy)+textureGrad(surface,vUv-r1,gx,gy)
            +textureGrad(surface,vUv+r2,gx,gy)+textureGrad(surface,vUv-r2,gx,gy));
   }
   if(px.a<.4)discard;
   c*=px.rgb;
  #endif
  #ifdef PAVING
   vec3 r=vLocal+ray*vec3(-1.,1.,-1.)*(3.48/max(ray.y,.001));
   vec2 door=abs(vLocal.xz);
   float bank=length(max(vec2(0.),vec2(door.x-2.48,abs(door.y-24.)-5.7)));
   float lift=length(max(vec2(0.),door-vec2(1.50,1.81)));
   float seat=min(min(abs(door.y-7.),abs(door.y-40.)),min(abs(door.y-61.),abs(door.y-78.)));
   float legs=length(max(vec2(0.),vec2(door.x-.38,seat-1.44)));
   c*=.545*(1.-.50*exp(-min(bank,lift)*3.5)-.42*exp(-legs*5.));
   float sheen=.057+.108*pow(1.-abs(ray.y),2.);
   vec2 tile=fract(vUv*vec2(50.,40.));
   float bevel=smoothstep(.0,.04,min(min(tile.y,1.-tile.y),min(tile.x,1.-tile.x)));
   float grain=(c.r-.22)*.018;
   #ifdef MIRROR
    vec4 proj=projector*vec4(vPoint,1.);
    vec2 q=proj.xy/proj.w*.5+.5;
    q+=vec2(tile.x-.5,tile.y-.5)*.002+vec2(grain*.2,grain);
    float blur=smoothstep(1.8,17.,length(viewer-vLocal));
    vec2 d=vec2(.0025,.004)*(1.08+blur*1.9);
    vec3 reflected=(texture2D(reflection,q).rgb*2.+texture2D(reflection,q+d).rgb+texture2D(reflection,q-d).rgb+texture2D(reflection,q+vec2(-d.x,d.y)).rgb+texture2D(reflection,q+vec2(d.x,-d.y)).rgb)/6.;
    vec2 k=vec2(-d.x,d.y);
    vec3 soft=(texture2D(reflection,q+1.64*d).rgb+texture2D(reflection,q-1.64*d).rgb+texture2D(reflection,q+1.64*k).rgb+texture2D(reflection,q-1.64*k).rgb)*.25;
    c=mix(c,mix(reflected,soft,.20+.28*blur)*.83,sheen*(1.+.57*bevel)*step(0.,proj.w));
   #endif
   float line=exp(-sq((abs(r.x)-5.25)*3.7))+exp(-sq((abs(r.x)-1.5)*3.7));
   c+=vec3(1.,.996,.956)*(.021+.019*bevel)*line*smoothstep(.0,.14,abs(fract((r.z+1.5)/3.)-.5))*(1.-smoothstep(12.,28.,length(r)));
  #endif
  #ifdef COLUMN
   vec3 r=reflect(-ray,n);
   c*=.766;
   float bend=atan(n.z,n.x);
   float glaze=pow(.5+.5*cos(bend*5.+ray.x*1.4-ray.z*.9),10.);
   c+=vec3(.109,.114,.119)*glaze*smoothstep(.11,.65,vLocal.y);
   float streaks=.6*sin(47.*bend+vLocal.y*.5)+.4*sin(113.*bend+vLocal.y*.9);
   c*=1.-(.013+.024*exp(-sq((vLocal.y-.29)*4.)))*(1.+streaks);
   float e=clamp(.42+.31*sin(4.*atan(r.z,r.x)+.8)+.205*cos(7.*atan(r.z,r.x))+.089*sin(17.*atan(r.z,r.x)),.0,1.);
   float v=pow(e,6.);
   vec3 hit=vLocal+r*((3.42-vLocal.y)/max(.002,r.y));
   float stripe=(exp(-sq((abs(hit.x)-5.25)*3.8))+exp(-sq((abs(hit.x)-1.5)*3.8)))*smoothstep(.01,.3,r.y);
   stripe*=.55+.45*smoothstep(0.,.15,abs(fract((hit.z+1.5)/3.)-.5));
   c+=vec3(.064,.06,.058)*v+vec3(.26,.251,.241)*stripe;
   c+=vec3(.015,.03,.055)*max(r.x,0.)*exp(-sq((r.y-.21)*6.));
   if(vLocal.y<.165)c=c*(.58+e*.62)+v*.105;
   c*=1.-.13*exp(-max(0.,3.55-vLocal.y)*4.);
  #endif
  #ifdef STONE
   c*=.76+.22*exp(-sq((vUv.x-.5)*3.8));
  #endif
  #ifdef LID
   c*=.388;
   float grid=min(abs(fract(vUv.x*20.+.5)-.5),abs(fract(vUv.y*8.+.5)-.5));
   c*=.48+.52*smoothstep(.002,.005+fwidth(grid),grid);
   float sky=exp(-sq((abs(vLocal.x)-6.8)*1.75));
   c+=sky*vec3(.006,.034,.095);
   c+=vec3(.04,.032,.026)*pow(max(0.,cos(vLocal.z*1.047)),3.)*sky;
  #endif
  #ifdef GLASS
   a=.27+.26*pow(1.-abs(ray.x),2.);
   float l=exp(-sq((vLocal.y-1.06-ray.y*2.)*19.));
   float gloss=.5+.5*cos(1.7*vLocal.z+ray.z*4.);
   c*=.51+.29*gloss;
   c+=l*vec3(.32)+vec3(.062)*pow(abs(cos(vLocal.z*.55+ray.z*4.)),4.);
  #endif
  if(finish>.5&&finish<1.5){
   vec3 r=reflect(-ray,n);
   float s=.46+.33*cos(r.x*8.+r.y*2.)+.18*cos(r.z*20.);
   c=c*(.58+.58*s)+pow(max(s,0.),6.)*vec3(.19,.20,.22);
  }
  if(finish>1.5&&finish<2.5)c=mix(c,vec3(2.2,.52,.018),flash);
  #ifdef HARDWARE
   float ao=clamp(.79+.20*cos(vLocal.y*1.5-2.)+.064*cos(vLocal.z*1.75),.56,1.);
   c*=ao;
  #endif
  float dist=length(cameraPosition-vPoint);
  c=mix(c,vec3(.007,.009,.013),1.-exp(-sq(dist*.0086)));
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
 }`;
function p1(e, t, n) {
  let c = { slide: { value: 0 }, flash: { value: 0 }, projector: { value: new e.Matrix4() }, viewer: { value: new e.Vector3() }, reflection: { value: null } };
  function s(l, i = {}, o = false) {
    let d = t[l], r = new e.ShaderMaterial({ uniforms: { ...c, surface: { value: d || null } }, defines: { ...d ? { IMAGE: 1 } : {}, ...i }, side: e.DoubleSide, transparent: o, depthWrite: !o, vertexShader: Z1, fragmentShader: I1 });
    return (l === "art" || l === "board") && (r.polygonOffset = true, r.polygonOffsetFactor = -0.35, r.polygonOffsetUnits = -5), r.forceSinglePass = true, r;
  }
  return { shared: c, solid: s("solid", { HARDWARE: 1 }), art: s("art"), glass: s("glass", { GLASS: 1 }, true), board: s("board"), paving: s("floor", n ? { PAVING: 1 } : { PAVING: 1, MIRROR: 1 }), lid: s("ceiling", { LID: 1 }), wall: s("stone", { STONE: 1 }), column: s("enamel", { COLUMN: 1 }) };
}
function Ee(e, t, n, c) {
  let s = "solid", l = 0, i = 0, o = null, d = /* @__PURE__ */ new Map(), r = /* @__PURE__ */ new Map(), u = [];
  function h(w) {
    return r.has(w) || r.set(w, { p: [], n: [], c: [], tex: [], eff: [], idx: [] }), r.get(w);
  }
  let p = (w) => (d.has(w) || d.set(w, new e.Color(w)), d.get(w)), O = (w, v, R) => {
    let y = Math.hypot(w, v, R) || 1;
    return [w / y, v / y, R / y];
  };
  function x(w, v, R, y, S = 16777215, D = null, N = 1, P = null, k = s) {
    let M = k === "lid" ? 10 : k === "column" ? 20 : k === "wall" ? 30 : 0, { p: X, n: Z, c: j, tex: A, eff: q, idx: F } = h(M ? "solid" : k), C = X.length / 3, G = p(S), [I, U, T, K] = D ?? [0, 0, 1, 1], V = v[0] - w[0], Y = v[1] - w[1], Q = v[2] - w[2], H = y[0] - w[0], ie = y[1] - w[1], ae = y[2] - w[2], he = P ? null : O(Y * ae - Q * ie, Q * H - V * ae, V * ie - Y * H), pe = 0;
    for (let fe of [w, v, R, y]) {
      let z = o ?? fe[2], ke = fe[2] - z, [Me, Ne, F1, Ve, Ye] = c(z), f1 = fe[0] - 9.27;
      X.push(Me + f1 * Ve + ke * Ye, Ne + fe[1], F1 - f1 * Ye + ke * Ve), q.push(l * Ye, l * Ve, i + M), Z.push(...P ? P[pe] : he);
      let Je = Array.isArray(N) ? N[pe] : N;
      j.push(G.r * Je, G.g * Je, G.b * Je), pe++;
    }
    (k === "art" || k === "board") && n.fitPrint?.(X, C * 3, k, I, U, T, K), A.push(I, U, I + T, U, I + T, U + K, I, U + K), F.push(C, C + 1, C + 2, C, C + 2, C + 3);
  }
  function m(w, v, R, y, S, D, N, P = 0) {
    let k = w - y / 2, M = w + y / 2, X = v - S / 2, Z = v + S / 2, j = R - D / 2, A = R + D / 2;
    i = P, x([k, X, A], [M, X, A], [M, Z, A], [k, Z, A], N, null, 0.86), x([M, X, j], [k, X, j], [k, Z, j], [M, Z, j], N, null, 0.83), x([k, X, j], [k, X, A], [k, Z, A], [k, Z, j], N, null, [0.78, 0.78, 1, 1]), x([M, X, A], [M, X, j], [M, Z, j], [M, Z, A], N, null, [0.76, 0.76, 0.97, 0.97]), x([k, Z, A], [M, Z, A], [M, Z, j], [k, Z, j], N, null, 1.16), x([k, X, j], [M, X, j], [M, X, A], [k, X, A], N, null, 0.56), i = 0;
  }
  function L(w) {
    let [v, R, y, S] = De[w];
    return [v / 3072, 1 - (R + S) / 2048, y / 3072, S / 2048];
  }
  function a(w, v, R, y, S, D, N, P, k = 1, M = "art", X = null) {
    let Z = P * S / 2, j = -N * S / 2;
    i = w.startsWith("band") ? 4 : 3, x([v - Z, R - D / 2, y - j], [v + Z, R - D / 2, y + j], [v + Z, R + D / 2, y + j], [v - Z, R + D / 2, y - j], 16777215, X || L(w), k, null, M), i = 0;
  }
  function f(w, v, R, y, S, D, N = 1, P = 1) {
    let k = S / 2 * N, M = D / 2 * N;
    x([v - k, R, y + M], [v + k, R, y + M], [v + k, R, y - M], [v - k, R, y - M], 16777215, L(w), P, null, "art");
  }
  function g(w, v, R, y, S, D, N = 6e-3) {
    let P = 0.5 * S / (Math.hypot(w - R, v - y) || 1), k = (v - y) * P, M = (R - w) * P;
    x([w - k, N, v - M], [w + k, N, v + M], [R + k, N, y + M], [R - k, N, y - M], D);
  }
  function b(w, v, R, y, S, D, N = 24, P = 0) {
    i = P;
    for (let k = 0; k < N; k++) {
      let M = (F, C) => [w + S * Math.cos(F * re * 2 / N), C, v + S * Math.sin(F * re * 2 / N)], X = M(k, R), Z = M(k + 1, R), j = M(k + 1, y), A = M(k, y), q = 0.76 + 0.2 * Math.cos(k * re * 4 / N);
      x(X, Z, j, A, D, null, q), x(A, j, [w, y, v], [w, y, v], D);
    }
    i = 0;
  }
  function E() {
    for (let [w, v] of r) {
      if (!v.p.length) continue;
      let R = new e.BufferGeometry();
      for (let [S, D, N] of [["position", v.p, 3], ["normal", v.n, 3], ["shade", v.c, 3], ["uv", v.tex, 2], ["effect", v.eff, 3]]) R.setAttribute(S, new e.Float32BufferAttribute(D, N));
      R.setIndex(v.idx), R.computeBoundingSphere(), R.boundingSphere.radius += 1.1;
      let y = new e.Mesh(R, n[w]);
      y.name = "BL12 " + w, t.add(y), u.push(y);
    }
    r.clear();
  }
  return { quad: x, box: m, label: a, flat: f, line: g, cylinder: b, surface: L, flush: E, meshes: u, set pivot(w) {
    o = w;
  }, set slide(w) {
    l = w;
  }, set group(w) {
    s = w;
  } };
}
function m1(e, t, n, c) {
  let s = { calls: 0, tri: 0 };
  if (c) return { update() {
  }, dispose() {
  }, frames: 0, pass: s };
  let l = new e.WebGLRenderTarget(432, 270), i = new e.PerspectiveCamera(), o = new e.Vector3(), d = [], r = t.position.y, u = new e.Vector3();
  t.traverse((x) => {
    (x.material === n.paving || x.name.includes("腳底")) && d.push(x);
  });
  let h = 0, p = 0, O = NaN;
  return { pass: s, update(x, m, L) {
    if (s.calls = 0, s.tri = 0, m.getWorldDirection(o), h++ % 4 !== 0 && Math.abs(L - O) < 1.3 && o.dot(u) > 0.995) return;
    u.copy(o), O = L, p++, i.position.copy(m.position), i.position.y = 2 * r - m.position.y, m.getWorldDirection(o), o.y *= -1, i.up.set(0, 1, 0).applyQuaternion(m.quaternion), i.up.y *= -1, i.lookAt(o.add(i.position)), i.projectionMatrix.copy(m.projectionMatrix), i.updateMatrixWorld();
    let a = n.shared;
    a.projector.value.multiplyMatrices(i.projectionMatrix, i.matrixWorldInverse);
    let f = x.getRenderTarget(), g = d.map((b) => b.visible);
    try {
      d.forEach((w) => w.visible = false);
      let { calls: b, triangles: E } = x.info.render;
      x.setRenderTarget(l), x.clear(), x.render(t, i), s.calls = x.info.render.calls - b, s.tri = x.info.render.triangles - E;
    } finally {
      x.setRenderTarget(f), d.forEach((b, E) => b.visible = g[E]);
    }
    a.reflection.value = l.texture;
  }, get frames() {
    return p;
  }, dispose() {
    l.dispose();
  } };
}
function g1(e, t, n, c, s, l) {
  let i = [], h = c.angle(s.s), p = new e.Vector3(), O = [];
  for (let x = 0; x < 6; x++) {
    let E = function(v, R) {
      let y = R - v, S = (v + R) / 2;
      a(b, 1.03, S, 0.072, 2.07, y, 12962250, 1), a(b - 0.048, 0.612, S, 0.034, 0.207, y, 2114679), a(b - 0.044, 0.462, S, 0.027, 0.033, y, 2114679);
      for (let N of [0.083, 0.145, 0.204, 0.26, 0.315]) a(b - 0.038, N, S, 0.013, 0.019, y, 9080977, 1);
      let D = y > 3 ? 2 : 1;
      for (let N = 0; N < D; N++) {
        let P = v + (N + 0.5) * y / D, k = y / D - 0.283;
        a(b - 0.04, 1.381, P, 0.041, 0.969, k, 1318437), a(b - 0.074, 1.381, P, 0.022, 0.871, k - 0.091, 6321018), a(b - 0.089, 1.372, P, 0.017, 0.772, k - 0.107, 3887194), a(b - 0.094, 1.632, P, 0.017, 0.022, k - 0.107, 13229531), a(b - 0.094, 1.069, P, 0.017, 0.042, k - 0.107, 7311500);
      }
      a(10.43, 0.46, S, 0.415, 0.156, y - 0.11, 3317398), a(10.587, 0.706, S, 0.11, 0.417, y - 0.16, 3843227);
    }, m = new e.Group();
    m.name = "C321 外觀示意 " + (x + 1), t.add(m);
    let L = Ee(e, m, n, (v) => [0, 0, v, 1, 0]), { box: a, label: f } = L, g = (x - 2.5) * 23.5, b = 9.27 - 1.465;
    a(9.27, -0.136, 0, 2.918, 0.279, 23.21, 7827297, 1), a(9.27, 9e-3, 0, 2.908, 0.01, 23.18, 11841185), a(9.27, 2.41, 0, 2.95, 0.26, 23.28, 12962250, 1), a(9.27, 2.23, 0, 2.915, 0.131, 23.16, 13815234), a(9.27, -0.47, 0, 2.41, 0.43, 22.75, 1318437);
    for (let v of B) a(9.27, 1.146, v * 11.603, 2.934, 2.39, 0.092, 10132375, 1), a(9.27, 1.139, v * 11.69, 1.526, 2.267, 0.114, 1318437), a(9.27 + 0.83 * v, 2.14, 0, 0.154, 0.041, 22.99, 16776935);
    a(10.69, 1.12, 0, 0.085, 2.34, 23.09, 15329242), a(10.63, 1.323, 0, 0.04, 0.855, 22.93, 3755350), a(b, 2.176, 0, 0.08, 0.262, 23.2, 12962250, 1), a(b - 0.046, 2.255, 0, 0.024, 0.112, 23.19, 2114679), a(b - 0.048, 2.147, 0, 0.016, 0.022, 23.19, 2114679);
    let w = -11.56;
    for (let v = 0; v < 4; v++) {
      let R = l[x * 4 + v] - g;
      E(w, R - 0.754), w = R + 0.754, a(9.27, 0.024, R, 2.953, 0.021, 1.488, 13547855), a(10.615, 1.058, R, 0.1, 2.072, 1.529, 14013897), f("route", 10.555, 1.72, R, 1.422, 0.256, -1, 0, 1.12), a(b - 0.051, 2.063, R, 0.039, 0.093, 0.228, 8637580, 2);
      for (let y of B) {
        a(8.28, 1.026, R + y * 0.875, 0.042, 2.159, 0.042, 12303286, 1), a(b, 1.026, R + y * 0.744, 0.102, 2.041, 0.041, 1318437), a(10.51, 1.32, R + y * 0.365, 0.145, 0.841, 0.557, 3887192), L.slide = y * 0.73;
        let S = R + y * 0.372;
        a(b + 0.094, 1.018, S, 0.064, 2.006, 0.73, 11580333, 1), a(b + 0.057, 1.021, R + y * 0.014, 0.031, 2.01, 0.02, 1318437), a(b + 0.053, 0.602, S, 0.021, 0.204, 0.703, 2114679), a(b + 0.053, 0.458, S, 0.021, 0.034, 0.703, 2114679), a(b + 0.043, 1.347, S, 0.042, 0.914, 0.55, 1318437), a(b + 0.014, 1.341, S, 0.035, 0.812, 0.47, 4281436), a(b - 4e-3, 1.586, S, 0.021, 0.018, 0.442, 8558488), L.slide = 0;
      }
    }
    if (E(w, 11.56), !x || x === 5) {
      let v = x === 0 ? -1 : 1;
      a(9.27, 1.693, v * 11.718, 2.734, 1.427, 0.068, 1318437), a(9.27, 0.525, v * 11.731, 2.775, 0.818, 0.04, 12962250, 1);
      for (let R of B) a(9.27 + R * 0.921, 1.514, v * 11.76, 0.68, 0.91, 0.021, 4215387), a(9.27 + R * 1.07, 0.565, v * 11.783, 0.302, 0.139, 0.022, x === 0 ? 16777192 : 11943994);
      f("name", 9.27, 2.179, v * 11.77, 1.043, 0.205, 0, v, 1.37);
    }
    L.flush(), O.push(...L.meshes), i.push({ car: m, mid: g });
  }
  return { update(x) {
    for (let { car: m, mid: L } of i) {
      let a = x.s - L;
      m.visible = Math.abs(a - s.s) < 128, m.visible && (p.copy(c.at(a)), p.y += s.h, m.position.copy(t.worldToLocal(p)), m.rotation.y = c.angle(a) - h);
    }
  }, dispose() {
    for (let { car: x } of i) x.removeFromParent();
    O.forEach((x) => x.geometry.dispose());
  } };
}
var me = { "trtc-R07a": { "key": "trtc-R07a", "sys": "trtc", "code": "R07", "id": 901, "name": "東門", "en": "Dongmen", "width": 13.37, "widthData": 13.37, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.8, "lid": "平頂", "atrium": 0, "wall": 14473420, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 14876716, "lift": 13, "offset": 2.845, "colour": 14876716, "line": "R", "lineName": "淡水信義線", "lineEn": "Tamsui–Xinyi Line", "index": 6, "names": ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], "ends": ["廣慈/奉天宮", "淡水"], "endsEn": ["Guangci/Fengtian Temple", "Tamsui"], "transfers": [{ "code": "O06", "name": "中和新蘆線", "en": "Zhonghe–Xinlu Line", "colour": 16299548 }], "psd": "full", "full": true, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "a", "seed": 932844 }, "trtc-R07b": { "key": "trtc-R07b", "sys": "trtc", "code": "R07", "id": 902, "name": "東門", "en": "Dongmen", "width": 15.19, "widthData": 15.19, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.8, "lid": "平頂", "atrium": 0, "wall": 14473420, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 14876716, "lift": -13, "offset": 3.755, "colour": 14876716, "line": "R", "lineName": "淡水信義線", "lineEn": "Tamsui–Xinyi Line", "index": 6, "names": ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], "ends": ["廣慈/奉天宮", "淡水"], "endsEn": ["Guangci/Fengtian Temple", "Tamsui"], "transfers": [{ "code": "O06", "name": "中和新蘆線", "en": "Zhonghe–Xinlu Line", "colour": 16299548 }], "psd": "full", "full": true, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "b", "seed": 933841 }, "trtc-R08a": { "key": "trtc-R08a", "sys": "trtc", "code": "R08", "id": 903, "name": "中正紀念堂", "en": "Chiang Kai-Shek Memorial Hall", "width": 19.92, "widthData": 19.92, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.85, "lid": "平頂", "atrium": 0, "wall": 14474454, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 14876716, "lift": 13, "offset": 6.12, "colour": 14876716, "line": "R", "lineName": "淡水信義線", "lineEn": "Tamsui–Xinyi Line", "index": 7, "names": ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], "ends": ["廣慈/奉天宮", "淡水"], "endsEn": ["Guangci/Fengtian Temple", "Tamsui"], "transfers": [{ "code": "G10", "name": "松山新店線", "en": "Songshan–Xindian Line", "colour": 34393 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "a", "seed": 934838 }, "trtc-R08b": { "key": "trtc-R08b", "sys": "trtc", "code": "R08", "id": 904, "name": "中正紀念堂", "en": "Chiang Kai-Shek Memorial Hall", "width": 19.97, "widthData": 19.97, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.85, "lid": "平頂", "atrium": 0, "wall": 14474454, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 14876716, "lift": -13, "offset": 6.145, "colour": 14876716, "line": "R", "lineName": "淡水信義線", "lineEn": "Tamsui–Xinyi Line", "index": 7, "names": ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], "ends": ["廣慈/奉天宮", "淡水"], "endsEn": ["Guangci/Fengtian Temple", "Tamsui"], "transfers": [{ "code": "G10", "name": "松山新店線", "en": "Songshan–Xindian Line", "colour": 34393 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "b", "seed": 935835 }, "trtc-G09a": { "key": "trtc-G09a", "sys": "trtc", "code": "G09", "id": 905, "name": "古亭", "en": "Guting", "width": 15.01, "widthData": 15.01, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": 13, "offset": 3.665, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 8, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [{ "code": "O05", "name": "中和新蘆線", "en": "Zhonghe–Xinlu Line", "colour": 16299548 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "a", "seed": 936832 }, "trtc-G09b": { "key": "trtc-G09b", "sys": "trtc", "code": "G09", "id": 906, "name": "古亭", "en": "Guting", "width": 14.22, "widthData": 14.22, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": -13, "offset": 3.27, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 8, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [{ "code": "O05", "name": "中和新蘆線", "en": "Zhonghe–Xinlu Line", "colour": 16299548 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "b", "seed": 937829 }, "trtc-G10a": { "key": "trtc-G10a", "sys": "trtc", "code": "G10", "id": 907, "name": "中正紀念堂", "en": "Chiang Kai-Shek Memorial Hall", "width": 19.92, "widthData": 19.92, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.85, "lid": "平頂", "atrium": 0, "wall": 14474454, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": 13, "offset": 6.12, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 9, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [{ "code": "R08", "name": "淡水信義線", "en": "Tamsui–Xinyi Line", "colour": 14876716 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "a", "seed": 938826 }, "trtc-G10b": { "key": "trtc-G10b", "sys": "trtc", "code": "G10", "id": 908, "name": "中正紀念堂", "en": "Chiang Kai-Shek Memorial Hall", "width": 19.97, "widthData": 19.97, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.85, "lid": "平頂", "atrium": 0, "wall": 14474454, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": -13, "offset": 6.145, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 9, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [{ "code": "R08", "name": "淡水信義線", "en": "Tamsui–Xinyi Line", "colour": 14876716 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "b", "seed": 939823 }, "trtc-G12a": { "key": "trtc-G12a", "sys": "trtc", "code": "G12", "id": 909, "name": "西門", "en": "Ximen", "width": 10.3, "widthData": 10.3, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": 13, "offset": 1.31, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 11, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [{ "code": "BL11", "name": "板南線", "en": "Bannan Line", "colour": 28861 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "a", "seed": 940820 }, "trtc-G12b": { "key": "trtc-G12b", "sys": "trtc", "code": "G12", "id": 910, "name": "西門", "en": "Ximen", "width": 10.3, "widthData": 10.3, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": -13, "offset": 1.31, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 11, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [{ "code": "BL11", "name": "板南線", "en": "Bannan Line", "colour": 28861 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "b", "seed": 941817 }, "trtc-O05a": { "key": "trtc-O05a", "sys": "trtc", "code": "O05", "id": 911, "name": "古亭", "en": "Guting", "width": 15.01, "widthData": 15.01, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": 13, "offset": 3.665, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 4, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [{ "code": "G09", "name": "松山新店線", "en": "Songshan–Xindian Line", "colour": 34393 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "a", "seed": 942814 }, "trtc-O05b": { "key": "trtc-O05b", "sys": "trtc", "code": "O05", "id": 912, "name": "古亭", "en": "Guting", "width": 14.22, "widthData": 14.22, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": -13, "offset": 3.27, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 4, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [{ "code": "G09", "name": "松山新店線", "en": "Songshan–Xindian Line", "colour": 34393 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "b", "seed": 943811 }, "trtc-O06a": { "key": "trtc-O06a", "sys": "trtc", "code": "O06", "id": 913, "name": "東門", "en": "Dongmen", "width": 13.37, "widthData": 13.37, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.8, "lid": "平頂", "atrium": 0, "wall": 14473420, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": 13, "offset": 2.845, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 5, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [{ "code": "R07", "name": "淡水信義線", "en": "Tamsui–Xinyi Line", "colour": 14876716 }], "psd": "full", "full": true, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": false, "dirOnly": "a", "seed": 944808 }, "trtc-O06b": { "key": "trtc-O06b", "sys": "trtc", "code": "O06", "id": 914, "name": "東門", "en": "Dongmen", "width": 15.19, "widthData": 15.19, "cap": 78, "shape": "中圓", "pitch": 12, "radius": 0.8, "lid": "平頂", "atrium": 0, "wall": 14473420, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": -13, "offset": 3.755, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 5, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [{ "code": "R07", "name": "淡水信義線", "en": "Tamsui–Xinyi Line", "colour": 14876716 }], "psd": "full", "full": true, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": "b", "seed": 945805 }, "trtc-O02a": { "key": "trtc-O02a", "sys": "trtc", "code": "O02", "id": 915, "name": "景安", "en": "Jingan", "width": 8.01, "widthData": 8.01, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15724266, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": 13, "offset": 0.165, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 1, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [{ "code": "Y11", "name": "環狀線", "en": "Circular Line", "colour": 16767744 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": true, "dirOnly": "a", "seed": 946802 }, "trtc-O02b": { "key": "trtc-O02b", "sys": "trtc", "code": "O02", "id": 916, "name": "景安", "en": "Jingan", "width": 8.01, "widthData": 8.01, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15724266, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": -13, "offset": 0.165, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 1, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [{ "code": "Y11", "name": "環狀線", "en": "Circular Line", "colour": 16767744 }], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": true, "dirOnly": "b", "seed": 947799 }, "trtc-O03a": { "key": "trtc-O03a", "sys": "trtc", "code": "O03", "id": 917, "name": "永安市場", "en": "Yongan Market", "width": 8, "widthData": 8, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15526367, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": 13, "offset": 0.16, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 2, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": true, "dirOnly": "a", "seed": 948796 }, "trtc-O03b": { "key": "trtc-O03b", "sys": "trtc", "code": "O03", "id": 918, "name": "永安市場", "en": "Yongan Market", "width": 8, "widthData": 8, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15526367, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": -13, "offset": 0.16, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 2, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": true, "dirOnly": "b", "seed": 949793 }, "trtc-O13a": { "key": "trtc-O13a", "sys": "trtc", "code": "O13", "id": 919, "name": "台北橋", "en": "Taipei Bridge", "width": 8, "widthData": 8, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": 13, "offset": 0.16, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 12, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [], "psd": "full", "full": true, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": true, "dirOnly": "a", "seed": 950790 }, "trtc-O13b": { "key": "trtc-O13b", "sys": "trtc", "code": "O13", "id": 920, "name": "台北橋", "en": "Taipei Bridge", "width": 8, "widthData": 8, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 16299548, "lift": -13, "offset": 0.16, "colour": 16299548, "line": "O_XINZHUANG", "lineName": "中和新蘆線", "lineEn": "Zhonghe–Xinlu Line", "index": 12, "names": ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], "ends": ["南勢角", "迴龍／蘆洲"], "endsEn": ["Nanshijiao", "Huilong / Luzhou"], "transfers": [], "psd": "full", "full": true, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": true, "dirOnly": "b", "seed": 951787 }, "trtc-G03": { "key": "trtc-G03", "sys": "trtc", "code": "G03", "id": 921, "name": "七張", "en": "Qizhang", "width": 6.97, "widthData": 4.1, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": 13, "offset": -0.355, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 2, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": 1, "sideOnly": true, "dirOnly": null, "seed": 952784 }, "trtc-G07": { "key": "trtc-G07", "sys": "trtc", "code": "G07", "id": 922, "name": "公館", "en": "Gongguan", "width": 9.9, "widthData": 9.9, "cap": 78, "shape": "無中柱", "pitch": 12, "radius": 0.5, "lid": "平頂", "atrium": 0, "wall": 15131610, "belt": 2.48, "floor": "灰", "stairs": [-18, 18], "exits": 0, "guide": "", "guideEn": "", "accent": 34393, "lift": -13, "offset": 1.11, "colour": 34393, "line": "G", "lineName": "松山新店線", "lineEn": "Songshan–Xindian Line", "index": 6, "names": ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], "ends": ["新店", "松山"], "endsEn": ["Xindian", "Songshan"], "transfers": [], "psd": "half", "full": false, "cars": 6, "doorsPerCar": 4, "trainLen": 141, "side": -1, "sideOnly": false, "dirOnly": null, "seed": 953781 }, "trtc-R01": { key: "trtc-R01", sys: "trtc", code: "R01", id: 101, name: "廣慈/奉天宮", en: "Guangci/Fengtian Temple", width: 7.84, widthData: 7.84, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15459535, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: 13, offset: 0.08, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 0, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 135244 }, "trtc-R02": { key: "trtc-R02", sys: "trtc", code: "R02", id: 102, name: "象山", en: "Xiangshan", width: 14.07, widthData: 14.07, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15459535, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: -13, offset: 3.195, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 1, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 136241 }, "trtc-R03": { key: "trtc-R03", sys: "trtc", code: "R03", id: 103, name: "台北101/世貿", en: "Taipei 101/World Trade Center", width: 15.77, widthData: 15.77, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15327948, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: 13, offset: 4.045, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 2, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 137238 }, "trtc-R04": { key: "trtc-R04", sys: "trtc", code: "R04", id: 104, name: "信義安和", en: "Xinyi Anhe", width: 14.97, widthData: 14.97, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15724524, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: -13, offset: 3.645, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 3, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 138235 }, "trtc-R05": { key: "trtc-R05", sys: "trtc", code: "R05", id: 105, name: "大安", en: "Daan", width: 15.78, widthData: 15.78, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 15525588, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: 13, offset: 4.05, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 4, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [{ code: "BR09", name: "文湖線", en: "Wenhu Line", colour: 12880945 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 139232 }, "trtc-R06": { key: "trtc-R06", sys: "trtc", code: "R06", id: 106, name: "大安森林公園", en: "Daan Park", width: 13.25, widthData: 13.25, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 15525069, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: -13, offset: 2.785, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 5, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 140229 }, "trtc-R09": { key: "trtc-R09", sys: "trtc", code: "R09", id: 107, name: "台大醫院", en: "NTU Hospital", width: 10.94, widthData: 10.94, cap: 90, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15001316, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: 13, offset: 1.63, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 8, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 141226 }, "trtc-R10": { key: "trtc-R10", sys: "trtc", code: "R10", id: 108, name: "台北車站", en: "Taipei Main Station", width: 14.91, widthData: 14.91, cap: 102, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 5916221, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: -13, offset: 3.615, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 9, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [{ code: "THSR:1000", name: "高鐵", en: "High Speed Rail", colour: 9678272 }, { code: "TRA:1000", name: "台鐵", en: "TRA", colour: 9678272 }, { code: "BL12", name: "板南線", en: "Bannan Line", colour: 28861 }, { code: "A1", name: "桃園機場捷運", en: "Airport MRT", colour: 8537775 }], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 142223 }, "trtc-R11": { key: "trtc-R11", sys: "trtc", code: "R11", id: 109, name: "中山", en: "Zhongshan", width: 11.16, widthData: 11.16, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15329766, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: 13, offset: 1.74, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 10, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [{ code: "G14", name: "松山新店線", en: "Songshan–Xindian Line", colour: 34393 }], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 143220 }, "trtc-R12": { key: "trtc-R12", sys: "trtc", code: "R12", id: 110, name: "雙連", en: "Shuanglian", width: 11.47, widthData: 11.47, cap: 78, shape: "中圓", pitch: 10, radius: 0.5, lid: "平頂", atrium: 0, wall: 14474972, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: -13, offset: 1.895, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 11, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 144217 }, "trtc-R13": { key: "trtc-R13", sys: "trtc", code: "R13", id: 111, name: "民權西路", en: "Minquan W. Rd.", width: 13.12, widthData: 13.12, cap: 78, shape: "中圓", pitch: 10, radius: 0.75, lid: "平頂", atrium: 0, wall: 8291206, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14876716, lift: 13, offset: 2.72, colour: 14876716, line: "R", lineName: "淡水信義線", lineEn: "Tamsui–Xinyi Line", index: 12, names: ["廣慈/奉天宮", "象山", "台北101/世貿", "信義安和", "大安", "大安森林公園", "東門", "中正紀念堂", "台大醫院", "台北車站", "中山", "雙連", "民權西路", "圓山", "劍潭", "士林", "芝山", "明德", "石牌", "唭哩岸", "奇岩", "北投", "復興崗", "忠義", "關渡", "竹圍", "紅樹林", "淡水"], ends: ["廣慈/奉天宮", "淡水"], endsEn: ["Guangci/Fengtian Temple", "Tamsui"], transfers: [{ code: "O11", name: "中和新蘆線", en: "Zhonghe–Xinlu Line", colour: 16299548 }], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 145214 }, "trtc-G01": { key: "trtc-G01", sys: "trtc", code: "G01", id: 141, name: "新店", en: "Xindian", width: 8.63, widthData: 8.63, cap: 78, shape: "中圓", pitch: 12, radius: 0.9, lid: "平頂", atrium: 0, wall: 15000798, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: 0.475, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 0, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: 1, sideOnly: false, seed: 175124 }, "trtc-G02": { key: "trtc-G02", sys: "trtc", code: "G02", id: 142, name: "新店區公所", en: "Xindian District Office", width: 6.97, widthData: 4.1, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15527142, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: -0.355, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 1, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: 1, sideOnly: true, seed: 176121 }, "trtc-G04": { key: "trtc-G04", sys: "trtc", code: "G04", id: 131, name: "大坪林", en: "Dapinglin", width: 6.97, widthData: 6.87, cap: 90, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 13623214, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: -0.355, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 3, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [{ code: "Y07", name: "環狀線", en: "Circular Line", colour: 16767744 }], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 165154 }, "trtc-G05": { key: "trtc-G05", sys: "trtc", code: "G05", id: 132, name: "景美", en: "Jingmei", width: 11.08, widthData: 11.08, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 14474710, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: 1.7, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 4, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 166151 }, "trtc-G06": { key: "trtc-G06", sys: "trtc", code: "G06", id: 133, name: "萬隆", en: "Wanlong", width: 10.22, widthData: 10.22, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 15131348, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: 1.27, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 5, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 167148 }, "trtc-G08": { key: "trtc-G08", sys: "trtc", code: "G08", id: 134, name: "台電大樓", en: "Taipower Building", width: 9.58, widthData: 9.58, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 14869472, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: 0.95, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 7, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 168145 }, "trtc-G11": { key: "trtc-G11", sys: "trtc", code: "G11", id: 135, name: "小南門", en: "Xiaonanmen", width: 10.3, widthData: 10.3, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 14932408, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: 1.31, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 10, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 169142 }, "trtc-G13": { key: "trtc-G13", sys: "trtc", code: "G13", id: 143, name: "北門", en: "Beimen", width: 6.97, widthData: 4.27, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15195328, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: -0.355, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 12, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: 1, sideOnly: true, seed: 177118 }, "trtc-G14": { key: "trtc-G14", sys: "trtc", code: "G14", id: 136, name: "中山", en: "Zhongshan", width: 8.4, widthData: 8.4, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 15262397, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: 0.36, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 13, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [{ code: "R11", name: "淡水信義線", en: "Tamsui–Xinyi Line", colour: 14876716 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 170139 }, "trtc-G15": { key: "trtc-G15", sys: "trtc", code: "G15", id: 144, name: "松江南京", en: "Songjiang Nanjing", width: 6.97, widthData: 6.61, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15525589, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: -0.355, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 14, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [{ code: "O08", name: "中和新蘆線", en: "Zhonghe–Xinlu Line", colour: 16299548 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: 1, sideOnly: true, seed: 178115 }, "trtc-G16": { key: "trtc-G16", sys: "trtc", code: "G16", id: 137, name: "南京復興", en: "Nanjing Fuxing", width: 10.25, widthData: 10.25, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15261640, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: 1.285, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 15, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [{ code: "BR11", name: "文湖線", en: "Wenhu Line", colour: 12880945 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 171136 }, "trtc-G17": { key: "trtc-G17", sys: "trtc", code: "G17", id: 138, name: "台北小巨蛋", en: "Taipei Arena", width: 8.53, widthData: 8.53, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15526104, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: 0.425, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 16, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 172133 }, "trtc-G18": { key: "trtc-G18", sys: "trtc", code: "G18", id: 139, name: "南京三民", en: "Nanjing Sanmin", width: 7.9, widthData: 7.9, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15459535, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: 13, offset: 0.11, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 17, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 173130 }, "trtc-G19": { key: "trtc-G19", sys: "trtc", code: "G19", id: 140, name: "松山", en: "Songshan", width: 7.12, widthData: 7.12, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15459535, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 34393, lift: -13, offset: -0.28, colour: 34393, line: "G", lineName: "松山新店線", lineEn: "Songshan–Xindian Line", index: 18, names: ["新店", "新店區公所", "七張", "大坪林", "景美", "萬隆", "公館", "台電大樓", "古亭", "中正紀念堂", "小南門", "西門", "北門", "中山", "松江南京", "南京復興", "台北小巨蛋", "南京三民", "松山"], ends: ["新店", "松山"], endsEn: ["Xindian", "Songshan"], transfers: [{ code: "TRA:0990", name: "台鐵", en: "TRA", colour: 9678272 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 174127 }, "trtc-O01": { key: "trtc-O01", sys: "trtc", code: "O01", id: 161, name: "南勢角", en: "Nanshijiao", width: 12.5, widthData: 12.5, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15131610, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 2.41, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 0, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 195064 }, "trtc-O04": { key: "trtc-O04", sys: "trtc", code: "O04", id: 162, name: "頂溪", en: "Dingxi", width: 8.03, widthData: 8.03, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15129792, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 0.175, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 3, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [], psd: "half", full: false, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 196061 }, "trtc-O07": { key: "trtc-O07", sys: "trtc", code: "O07", id: 163, name: "忠孝新生", en: "Zhongxiao Xinsheng", width: 18.53, widthData: 18.53, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15722970, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 5.425, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 6, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [{ code: "BL14", name: "板南線", en: "Bannan Line", colour: 28861 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 197058 }, "trtc-O08": { key: "trtc-O08", sys: "trtc", code: "O08", id: 164, name: "松江南京", en: "Songjiang Nanjing", width: 18.79, widthData: 18.79, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15722970, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 5.555, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 7, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [{ code: "G15", name: "松山新店線", en: "Songshan–Xindian Line", colour: 34393 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 198055 }, "trtc-O09": { key: "trtc-O09", sys: "trtc", code: "O09", id: 165, name: "行天宮", en: "Xingtian Temple", width: 10, widthData: 10, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 1.16, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 8, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 199052 }, "trtc-O10": { key: "trtc-O10", sys: "trtc", code: "O10", id: 166, name: "中山國小", en: "Zhongshan Elementary School", width: 8.45, widthData: 8.45, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15459535, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 0.385, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 9, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 200049 }, "trtc-O11": { key: "trtc-O11", sys: "trtc", code: "O11", id: 167, name: "民權西路", en: "Minquan W. Rd.", width: 12.22, widthData: 12.22, cap: 78, shape: "中圓", pitch: 12, radius: 0.6, lid: "平頂", atrium: 0, wall: 15131610, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 2.27, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 10, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [{ code: "R13", name: "淡水信義線", en: "Tamsui–Xinyi Line", colour: 14876716 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 201046 }, "trtc-O12": { key: "trtc-O12", sys: "trtc", code: "O12", id: 168, name: "大橋頭", en: "Daqiaotou", width: 8.92, widthData: 8.92, cap: 78, shape: "中圓", pitch: 12, radius: 0.6, lid: "平頂", atrium: 0, wall: 15657434, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 0.62, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 11, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍／蘆洲"], endsEn: ["Nanshijiao", "Huilong / Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 202043 }, "trtc-O14": { key: "trtc-O14", sys: "trtc", code: "O14", id: 169, name: "菜寮", en: "Cailiao", width: 10.74, widthData: 10.74, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 1.53, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 13, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 203040 }, "trtc-O15": { key: "trtc-O15", sys: "trtc", code: "O15", id: 170, name: "三重", en: "Sanchong", width: 15.69, widthData: 15.69, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 4.005, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 14, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [{ code: "A2", name: "桃園機場捷運", en: "Airport MRT", colour: 8537775 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 204037 }, "trtc-O16": { key: "trtc-O16", sys: "trtc", code: "O16", id: 171, name: "先嗇宮", en: "Xianse Temple", width: 10.07, widthData: 10.07, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 1.195, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 15, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 205034 }, "trtc-O17": { key: "trtc-O17", sys: "trtc", code: "O17", id: 172, name: "頭前庄", en: "Touqianzhuang", width: 9.4, widthData: 9.4, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 0.86, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 16, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [{ code: "Y18", name: "環狀線", en: "Circular Line", colour: 16767744 }], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 206031 }, "trtc-O18": { key: "trtc-O18", sys: "trtc", code: "O18", id: 173, name: "新莊", en: "Xinzhuang", width: 9.72, widthData: 9.72, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 1.02, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 17, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 207028 }, "trtc-O19": { key: "trtc-O19", sys: "trtc", code: "O19", id: 174, name: "輔大", en: "Fu Jen University", width: 15.09, widthData: 15.09, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 3.705, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 18, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 208025 }, "trtc-O20": { key: "trtc-O20", sys: "trtc", code: "O20", id: 175, name: "丹鳳", en: "Danfeng", width: 10.07, widthData: 10.07, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 1.195, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 19, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 209022 }, "trtc-O21": { key: "trtc-O21", sys: "trtc", code: "O21", id: 176, name: "迴龍", en: "Huilong", width: 12.13, widthData: 12.13, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 2.225, colour: 16299548, line: "O_XINZHUANG", lineName: "中和新蘆線（迴龍）", lineEn: "Zhonghe–Xinlu Line", index: 20, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "台北橋", "菜寮", "三重", "先嗇宮", "頭前庄", "新莊", "輔大", "丹鳳", "迴龍"], ends: ["南勢角", "迴龍"], endsEn: ["Nanshijiao", "Huilong"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 210019 }, "trtc-O50": { key: "trtc-O50", sys: "trtc", code: "O50", id: 199, name: "三重國小", en: "Sanchong Elementary School", width: 7.39, widthData: 7.39, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: -0.145, colour: 16299548, line: "O_LUZHOU", lineName: "中和新蘆線（蘆洲）", lineEn: "Zhonghe–Xinlu Line", index: 12, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "三重國小", "三和國中", "徐匯中學", "三民高中", "蘆洲"], ends: ["南勢角", "蘆洲"], endsEn: ["Nanshijiao", "Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 232950 }, "trtc-O51": { key: "trtc-O51", sys: "trtc", code: "O51", id: 200, name: "三和國中", en: "Sanhe Junior High School", width: 9.56, widthData: 9.56, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 0.94, colour: 16299548, line: "O_LUZHOU", lineName: "中和新蘆線（蘆洲）", lineEn: "Zhonghe–Xinlu Line", index: 13, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "三重國小", "三和國中", "徐匯中學", "三民高中", "蘆洲"], ends: ["南勢角", "蘆洲"], endsEn: ["Nanshijiao", "Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 233947 }, "trtc-O52": { key: "trtc-O52", sys: "trtc", code: "O52", id: 201, name: "徐匯中學", en: "St.lgnatius High School", width: 11.04, widthData: 11.04, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 1.68, colour: 16299548, line: "O_LUZHOU", lineName: "中和新蘆線（蘆洲）", lineEn: "Zhonghe–Xinlu Line", index: 14, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "三重國小", "三和國中", "徐匯中學", "三民高中", "蘆洲"], ends: ["南勢角", "蘆洲"], endsEn: ["Nanshijiao", "Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 234944 }, "trtc-O53": { key: "trtc-O53", sys: "trtc", code: "O53", id: 202, name: "三民高中", en: "Sanmin Senior High School", width: 11.62, widthData: 11.62, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: -13, offset: 1.97, colour: 16299548, line: "O_LUZHOU", lineName: "中和新蘆線（蘆洲）", lineEn: "Zhonghe–Xinlu Line", index: 15, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "三重國小", "三和國中", "徐匯中學", "三民高中", "蘆洲"], ends: ["南勢角", "蘆洲"], endsEn: ["Nanshijiao", "Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: -1, sideOnly: false, seed: 235941 }, "trtc-O54": { key: "trtc-O54", sys: "trtc", code: "O54", id: 203, name: "蘆洲", en: "Luzhou", width: 9.08, widthData: 9.08, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15723227, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16299548, lift: 13, offset: 0.7, colour: 16299548, line: "O_LUZHOU", lineName: "中和新蘆線（蘆洲）", lineEn: "Zhonghe–Xinlu Line", index: 16, names: ["南勢角", "景安", "永安市場", "頂溪", "古亭", "東門", "忠孝新生", "松江南京", "行天宮", "中山國小", "民權西路", "大橋頭", "三重國小", "三和國中", "徐匯中學", "三民高中", "蘆洲"], ends: ["南勢角", "蘆洲"], endsEn: ["Nanshijiao", "Luzhou"], transfers: [], psd: "full", full: true, cars: 6, doorsPerCar: 4, trainLen: 141, side: 1, sideOnly: false, seed: 236938 }, "trtc-BR13": { key: "trtc-BR13", sys: "trtc", code: "BR13", id: 221, name: "松山機場", en: "Songshan Airport", width: 11.89, widthData: 11.89, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 13817041, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 12880945, lift: 13, offset: 2.105, colour: 12880945, line: "BR", lineName: "文湖線", lineEn: "Wenhu Line", index: 12, names: ["動物園", "木柵", "萬芳社區", "萬芳醫院", "辛亥", "麟光", "六張犁", "科技大樓", "大安", "忠孝復興", "南京復興", "中山國中", "松山機場", "大直", "劍南路", "西湖", "港墘", "文德", "內湖", "大湖公園", "葫洲", "東湖", "南港軟體園區", "南港展覽館"], ends: ["動物園", "南港展覽館"], endsEn: ["Taipei Zoo", "Taipei Nangang Exhibition Center"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 2, trainLen: 55.12, side: -1, sideOnly: false, seed: 254884 }, "trtc-BR14": { key: "trtc-BR14", sys: "trtc", code: "BR14", id: 222, name: "大直", en: "Dazhi", width: 10.57, widthData: 10.57, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15527661, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 12880945, lift: -13, offset: 1.445, colour: 12880945, line: "BR", lineName: "文湖線", lineEn: "Wenhu Line", index: 13, names: ["動物園", "木柵", "萬芳社區", "萬芳醫院", "辛亥", "麟光", "六張犁", "科技大樓", "大安", "忠孝復興", "南京復興", "中山國中", "松山機場", "大直", "劍南路", "西湖", "港墘", "文德", "內湖", "大湖公園", "葫洲", "東湖", "南港軟體園區", "南港展覽館"], ends: ["動物園", "南港展覽館"], endsEn: ["Taipei Zoo", "Taipei Nangang Exhibition Center"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 2, trainLen: 55.12, side: -1, sideOnly: false, seed: 255881 }, "trtc-Y07": { key: "trtc-Y07", sys: "trtc", code: "Y07", id: 251, name: "大坪林", en: "Dapinglin", width: 7.92, widthData: 7.92, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 15856110, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16767744, lift: 13, offset: 0.12, colour: 16767744, line: "Y", lineName: "環狀線", lineEn: "Circular Line", index: 0, names: ["大坪林", "十四張", "秀朗橋", "景平", "景安", "中和", "橋和", "中原", "板新", "板橋", "新埔民生", "頭前庄", "幸福", "新北產業園區"], ends: ["大坪林", "新北產業園區"], endsEn: ["Dapinglin", "New Taipei Industrial Park"], transfers: [{ code: "G04", name: "松山新店線", en: "Songshan–Xindian Line", colour: 34393 }], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 68.43, side: -1, sideOnly: false, seed: 284794 }, "tymc-A1": { key: "tymc-A1", sys: "tymc", code: "A1", id: 284, name: "台北車站", en: "Taipei Main Station", width: 15.58, widthData: 15.58, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 14869476, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 8537775, lift: -13, offset: 3.95, colour: 8537775, line: "A", lineName: "機場捷運", lineEn: "Airport MRT", index: 0, names: ["台北車站", "三重站", "新北產業園區站", "新莊副都心站", "泰山站", "泰山貴和站", "體育大學站", "長庚醫院站", "林口站", "山鼻站", "坑口站", "機場第一航廈站", "機場第二航廈站", "機場旅館站", "大園站", "橫山站", "領航站", "高鐵桃園站", "桃園體育園區站", "興南站", "環北站", "老街溪站"], ends: ["台北車站", "老街溪站"], endsEn: ["Taipei Main Station", "Laojie River Station"], transfers: [{ code: "THSR:1000", name: "高鐵", en: "High Speed Rail", colour: 9678272 }, { code: "TRA:1000", name: "台鐵", en: "TRA", colour: 9678272 }, { code: "BL12", name: "板南線", en: "Bannan Line", colour: 28861 }, { code: "R10", name: "淡水信義線", en: "Tamsui–Xinyi Line", colour: 14876716 }], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 82.06, side: 1, sideOnly: false, seed: 317695 }, "tymc-A7": { key: "tymc-A7", sys: "tymc", code: "A7", id: 285, name: "體育大學站", en: "National Taiwan Sport University Station", width: 6.97, widthData: 5.01, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 11061472, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 8537775, lift: 13, offset: -0.355, colour: 8537775, line: "A", lineName: "機場捷運", lineEn: "Airport MRT", index: 6, names: ["台北車站", "三重站", "新北產業園區站", "新莊副都心站", "泰山站", "泰山貴和站", "體育大學站", "長庚醫院站", "林口站", "山鼻站", "坑口站", "機場第一航廈站", "機場第二航廈站", "機場旅館站", "大園站", "橫山站", "領航站", "高鐵桃園站", "桃園體育園區站", "興南站", "環北站", "老街溪站"], ends: ["台北車站", "老街溪站"], endsEn: ["Taipei Main Station", "Laojie River Station"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 82.06, side: 1, sideOnly: true, seed: 318692 }, "tymc-A12": { key: "tymc-A12", sys: "tymc", code: "A12", id: 281, name: "機場第一航廈站", en: "Airport Terminal 1 Station", width: 12.24, widthData: 12.24, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 2895408, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 8537775, lift: 13, offset: 2.28, colour: 8537775, line: "A", lineName: "機場捷運", lineEn: "Airport MRT", index: 11, names: ["台北車站", "三重站", "新北產業園區站", "新莊副都心站", "泰山站", "泰山貴和站", "體育大學站", "長庚醫院站", "林口站", "山鼻站", "坑口站", "機場第一航廈站", "機場第二航廈站", "機場旅館站", "大園站", "橫山站", "領航站", "高鐵桃園站", "桃園體育園區站", "興南站", "環北站", "老街溪站"], ends: ["台北車站", "老街溪站"], endsEn: ["Taipei Main Station", "Laojie River Station"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 82.06, side: -1, sideOnly: false, seed: 314704 }, "tymc-A13": { key: "tymc-A13", sys: "tymc", code: "A13", id: 286, name: "機場第二航廈站", en: "Airport Terminal 2 Station", width: 6.97, widthData: 4.99, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 15658732, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 8537775, lift: -13, offset: -0.355, colour: 8537775, line: "A", lineName: "機場捷運", lineEn: "Airport MRT", index: 12, names: ["台北車站", "三重站", "新北產業園區站", "新莊副都心站", "泰山站", "泰山貴和站", "體育大學站", "長庚醫院站", "林口站", "山鼻站", "坑口站", "機場第一航廈站", "機場第二航廈站", "機場旅館站", "大園站", "橫山站", "領航站", "高鐵桃園站", "桃園體育園區站", "興南站", "環北站", "老街溪站"], ends: ["台北車站", "老街溪站"], endsEn: ["Taipei Main Station", "Laojie River Station"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 82.06, side: 1, sideOnly: true, seed: 319689 }, "tymc-A14a": { key: "tymc-A14a", sys: "tymc", code: "A14a", id: 282, name: "機場旅館站", en: "Airport Hotel Station", width: 12.25, widthData: 12.25, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 4869198, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 8537775, lift: -13, offset: 2.285, colour: 8537775, line: "A", lineName: "機場捷運", lineEn: "Airport MRT", index: 13, names: ["台北車站", "三重站", "新北產業園區站", "新莊副都心站", "泰山站", "泰山貴和站", "體育大學站", "長庚醫院站", "林口站", "山鼻站", "坑口站", "機場第一航廈站", "機場第二航廈站", "機場旅館站", "大園站", "橫山站", "領航站", "高鐵桃園站", "桃園體育園區站", "興南站", "環北站", "老街溪站"], ends: ["台北車站", "老街溪站"], endsEn: ["Taipei Main Station", "Laojie River Station"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 82.06, side: -1, sideOnly: false, seed: 315701 }, "tymc-A21": { key: "tymc-A21", sys: "tymc", code: "A21", id: 283, name: "環北站", en: "Huanbei Station", width: 18.18, widthData: 18.18, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 4869198, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 8537775, lift: 13, offset: 5.25, colour: 8537775, line: "A", lineName: "機場捷運", lineEn: "Airport MRT", index: 20, names: ["台北車站", "三重站", "新北產業園區站", "新莊副都心站", "泰山站", "泰山貴和站", "體育大學站", "長庚醫院站", "林口站", "山鼻站", "坑口站", "機場第一航廈站", "機場第二航廈站", "機場旅館站", "大園站", "橫山站", "領航站", "高鐵桃園站", "桃園體育園區站", "興南站", "環北站", "老街溪站"], ends: ["台北車站", "老街溪站"], endsEn: ["Taipei Main Station", "Laojie River Station"], transfers: [], psd: "full", full: true, cars: 4, doorsPerCar: 3, trainLen: 82.06, side: -1, sideOnly: false, seed: 316698 }, "krtc-R3": { key: "krtc-R3", sys: "krtc", code: "R3", id: 341, name: "小港", en: "Siaogang", width: 6.97, widthData: 5.7, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: -0.355, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 0, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 374524 }, "krtc-R4": { key: "krtc-R4", sys: "krtc", code: "R4", id: 342, name: "高雄國際機場", en: "Kaohsiung International Airport", width: 6.97, widthData: 6.33, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: -0.355, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 1, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 375521 }, "krtc-R4A": { key: "krtc-R4A", sys: "krtc", code: "R4A", id: 343, name: "草衙", en: "Caoya", width: 8.88, widthData: 8.88, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: 0.6, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 2, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 376518 }, "krtc-R5": { key: "krtc-R5", sys: "krtc", code: "R5", id: 344, name: "前鎮高中", en: "Cianjhen Senior High School", width: 6.97, widthData: 4.75, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: -0.355, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 3, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 377515 }, "krtc-R6": { key: "krtc-R6", sys: "krtc", code: "R6", id: 345, name: "凱旋", en: "Kaisyuan", width: 6.97, widthData: 6.19, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: -0.355, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 4, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 378512 }, "krtc-R7": { key: "krtc-R7", sys: "krtc", code: "R7", id: 346, name: "獅甲", en: "Shihjia", width: 16.19, widthData: 16.19, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: 4.255, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 5, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 379509 }, "krtc-R8": { key: "krtc-R8", sys: "krtc", code: "R8", id: 347, name: "三多商圈", en: "Sanduo Shopping District", width: 7.88, widthData: 7.88, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: 0.1, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 6, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 380506 }, "krtc-R9": { key: "krtc-R9", sys: "krtc", code: "R9", id: 348, name: "中央公園", en: "Central Park", width: 10.21, widthData: 10.21, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: 1.265, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 7, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 381503 }, "krtc-R10": { key: "krtc-R10", sys: "krtc", code: "R10", id: 349, name: "美麗島", en: "Formosa Boulevard", width: 7.42, widthData: 7.42, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: -0.13, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 8, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [{ code: "O5", name: "橘線", en: "", colour: 16291869 }], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 382500 }, "krtc-R11": { key: "krtc-R11", sys: "krtc", code: "R11", id: 350, name: "高雄車站", en: "Kaohsiung Main Station", width: 14.05, widthData: 14.05, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: 3.185, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 9, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [{ code: "TRA:4400", name: "台鐵", en: "TRA", colour: 9678272 }], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 383497 }, "krtc-R12": { key: "krtc-R12", sys: "krtc", code: "R12", id: 351, name: "後驛", en: "Houyi", width: 13.52, widthData: 13.52, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: 2.92, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 10, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 384494 }, "krtc-R13": { key: "krtc-R13", sys: "krtc", code: "R13", id: 352, name: "凹子底", en: "Aozihdi", width: 11.25, widthData: 11.25, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: 1.785, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 11, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 385491 }, "krtc-R14": { key: "krtc-R14", sys: "krtc", code: "R14", id: 353, name: "巨蛋", en: "Kaohsiung Arena", width: 11.18, widthData: 11.18, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: 1.75, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 12, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 386488 }, "krtc-R15": { key: "krtc-R15", sys: "krtc", code: "R15", id: 354, name: "生態園區", en: "Ecological District", width: 10.74, widthData: 10.74, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: -13, offset: 1.53, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 13, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 387485 }, "krtc-R16": { key: "krtc-R16", sys: "krtc", code: "R16", id: 355, name: "左營", en: "Zuoying", width: 12.5, widthData: 12.5, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 14942251, lift: 13, offset: 2.41, colour: 14942251, line: "KR", lineName: "紅線", lineEn: "", index: 14, names: ["小港", "高雄國際機場", "草衙", "前鎮高中", "凱旋", "獅甲", "三多商圈", "中央公園", "美麗島", "高雄車站", "後驛", "凹子底", "巨蛋", "生態園區", "左營", "世運", "油廠國小", "楠梓科技園區", "後勁", "都會公園", "青埔", "橋頭糖廠", "橋頭火車站", "岡山高醫", "岡山車站"], ends: ["小港", "岡山車站"], endsEn: ["Siaogang", "Gangshan Station"], transfers: [{ code: "THSR:1070", name: "高鐵", en: "High Speed Rail", colour: 9678272 }, { code: "TRA:4340", name: "台鐵", en: "TRA", colour: 9678272 }], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 388482 }, "krtc-O1": { key: "krtc-O1", sys: "krtc", code: "O1", id: 371, name: "哈瑪星", en: "Hamasen", width: 6.97, widthData: 5.34, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: 13, offset: -0.355, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 0, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [{ code: "C14", name: "環狀輕軌", en: "", colour: 7848003 }], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 404434 }, "krtc-O2": { key: "krtc-O2", sys: "krtc", code: "O2", id: 372, name: "鹽埕埔", en: "Yanchengpu", width: 8.08, widthData: 8.08, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: -13, offset: 0.2, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 1, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 405431 }, "krtc-O4": { key: "krtc-O4", sys: "krtc", code: "O4", id: 373, name: "前金", en: "Cianjin", width: 10.58, widthData: 10.58, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: 13, offset: 1.45, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 2, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 406428 }, "krtc-O5": { key: "krtc-O5", sys: "krtc", code: "O5", id: 382, name: "美麗島", en: "Formosa Boulevard", width: 8.96, widthData: 8.96, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "暗頂", atrium: 0, wall: 14211284, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: -13, offset: 0.64, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 3, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [{ code: "R10", name: "紅線", en: "", colour: 14942251 }], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: 1, sideOnly: true, seed: 415401 }, "krtc-O6": { key: "krtc-O6", sys: "krtc", code: "O6", id: 374, name: "信義國小", en: "Sinyi Elementary School", width: 8.49, widthData: 8.49, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: -13, offset: 0.405, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 4, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 407425 }, "krtc-O7": { key: "krtc-O7", sys: "krtc", code: "O7", id: 375, name: "文化中心", en: "Cultural Center", width: 11.81, widthData: 11.81, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: 13, offset: 2.065, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 5, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 408422 }, "krtc-O8": { key: "krtc-O8", sys: "krtc", code: "O8", id: 376, name: "五塊厝", en: "Wukuaicuo", width: 6.97, widthData: 3.87, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: -13, offset: -0.355, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 6, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 409419 }, "krtc-O9": { key: "krtc-O9", sys: "krtc", code: "O9", id: 377, name: "苓雅運動園區", en: "Lingya Sports Park", width: 6.97, widthData: 4.4, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: 13, offset: -0.355, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 7, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 410416 }, "krtc-O10": { key: "krtc-O10", sys: "krtc", code: "O10", id: 378, name: "衛武營", en: "Weiwuying", width: 7.02, widthData: 7.02, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: -13, offset: -0.33, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 8, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 411413 }, "krtc-O11": { key: "krtc-O11", sys: "krtc", code: "O11", id: 379, name: "鳳山西站", en: "Fongshan West", width: 6.97, widthData: 3.98, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: 13, offset: -0.355, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 9, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 412410 }, "krtc-O12": { key: "krtc-O12", sys: "krtc", code: "O12", id: 380, name: "鳳山", en: "Fongshan", width: 6.97, widthData: 5.2, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: -13, offset: -0.355, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 10, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 413407 }, "krtc-O14": { key: "krtc-O14", sys: "krtc", code: "O14", id: 381, name: "鳳山國中", en: "Fongshan Junior High School", width: 12.48, widthData: 12.48, cap: 78, shape: "無中柱", pitch: 12, radius: 0.5, lid: "平頂", atrium: 0, wall: 11120048, belt: 2.48, floor: "灰", stairs: [-18, 18], exits: 0, guide: "", guideEn: "", accent: 16291869, lift: 13, offset: 2.4, colour: 16291869, line: "KO", lineName: "橘線", lineEn: "", index: 12, names: ["哈瑪星", "鹽埕埔", "前金", "美麗島", "信義國小", "文化中心", "五塊厝", "苓雅運動園區", "衛武營", "鳳山西站", "鳳山", "大東", "鳳山國中", "大寮"], ends: ["哈瑪星", "大寮"], endsEn: ["Hamasen", "Daliao"], transfers: [], psd: "full", full: true, cars: 3, doorsPerCar: 4, trainLen: 65.45, side: -1, sideOnly: false, seed: 414404 } };
function le(e) {
  let t = e.width / 2, n = 7.5 - t, c = t < 4.4 ? 5.54 : 4.74, s = 1 - n / c;
  return { origin: n, edge: c, ratio: s, X: (i) => Math.abs(i) >= c ? i > 0 ? i : i + 2 * n : n + i * s };
}
function He(e, t) {
  let { X: n, ratio: c, origin: s } = le(t), l = ([u, h, p]) => [n(u), h, p];
  function i(u, h, p, O, ...x) {
    let m = n(u - O / 2), L = n(u + O / 2);
    e.box((m + L) / 2, h, p, L - m, ...x);
  }
  function o(u, h, p, O, ...x) {
    e.quad(l(u), l(h), l(p), l(O), ...x);
  }
  function d(u, h, p, O, x, m, L, a, ...f) {
    let g = n(h - x / 2), b = n(h + x / 2);
    e.label(u, a ? (g + b) / 2 : n(h), p, O, a ? b - g : x, m, L, a, ...f);
  }
  function r(u, h, p, O, x, ...m) {
    let L = n(h - x / 2), a = n(h + x / 2);
    e.flat(u, (L + a) / 2, p, O, a - L, ...m);
  }
  return { box: i, quad: o, label: d, flat: r, origin: s, ratio: c, X: n, raw: e, surface: e.surface, set slide(u) {
    e.slide = u;
  }, line: (u, h, p, ...O) => e.line(n(u), h, n(p), ...O), cylinder: (u, h, p, O, x, ...m) => e.cylinder(n(u), h, p, O, x, ...m) };
}
var ge = 9013126, B1 = 14342870, ze = 2697774;
function x1(e, t, n) {
  let { box: c, cylinder: s, label: l } = e.raw;
  if (t.shape === "無中柱") return;
  let i = t.shape === "雙圓" || t.shape === "雙環" || t.shape === "側方", o = t.radius, d = t.pitch, r = i ? 0 : d / 2;
  for (let u = r; u < t.cap - 2; u += d) if (!(t.shape === "端圓" && u < Math.max(44, t.atrium))) for (let h of u ? B : [1]) {
    let p = u * h, O = t.stairs.some((x) => Math.abs(p - x - Math.sign(x) * 6) < 8);
    if (!(Math.abs(p - t.lift) < 3.17 && Math.abs(t.offset) < 2.1) && !(!i && (O || [7, 48, 65, 79].some((x) => Math.abs(u - x) < 2.75)))) for (let x of i ? B : [0]) {
      let m = e.origin + x * t.offset, L = Math.abs(p) < t.atrium ? 6.95 : 3.55, a = t.id === 19 ? 2206087 : t.id === 18 ? 15051840 : t.id === 7 ? 14335906 : t.id === 22 ? 5330528 : t.id === 5 ? 10198173 : B1;
      if (t.shape.endsWith("方")) {
        c(m, 0.112, p, o * 2 + 0.052, 0.224, o * 2 + 0.052, ge, 1), c(m, L * 0.5 + 0.111, p, o * 2, L - 0.222, o * 2, a);
        for (let f = 1.18; f < L; f += 1.18) c(m, f, p, o * 2 + 7e-3, 0.012, o * 2 + 7e-3, 9671825);
      } else {
        s(m, p, 0, 0.16, o + 0.019, ge, n ? 12 : 28, 1), s(m, p, 0.16, L, o, a, n ? 16 : 40);
        for (let f of t.shape === "雙環" ? [0.72, 0.86, 2.4, 2.53, 2.66] : [1.32, 2.51, 3.49]) {
          let g = t.shape === "雙環";
          s(m, p, f, f + (g ? 0.074 : 0.012), o + 8e-3, g ? f > 2.5 ? 6310197 : 10315073 : 11118499, n ? 12 : 32);
        }
      }
      for (let f of B) x && x !== f || (c(m + f * (o + 0.018), 2.01, p, 0.052, 0.368, 1.43, ze), l("name", m + f * (o + 0.047), 2.01, p, 1.397, 0.334, f, 0, 1.3));
      if (t.id === 14 || t.id === 7) for (let f of B) c(m, 1.63, p + f * (o + 0.018), 0.82, 0.7, 0.052, ze), l("transfer", m, 1.63, p + f * (o + 0.047), 0.78, 0.664, 0, f);
    }
  }
}
function b1(e, t, n, c, s) {
  let { box: l, cylinder: i, quad: o } = e, d = t.lid === "暗挑高" || t.lid === "暗頂" ? 2697524 : t.lid === "木格柵" ? 10054471 : t.lid === "金格柵" ? 12231293 : t.lid === "藍格柵" ? 2442081 : 12435389;
  if (Math.abs(n) < t.atrium) {
    l(0, 7.04, n, 15.02, 0.18, 12, d);
    for (let r of B) {
      l(r * 6.397, 4.962, n, 0.177, 3.55, 12, 5723734), l(r * 6.105, 3.681, n, 2.854, 0.26, 12, 13419956), l(r * 4.709, 3.669, n, 0.095, 0.23, 12, ge, 1), l(r * 4.709, 4.857, n, 0.092, 0.063, 12, ge, 1);
      for (let u = 0; u < 6; u++) {
        let h = n - 6 + 2 * u, p = h + 2, O = 4.71 * r;
        l(O, 4.277, h, 0.064, 1.09, 0.059, ge, 1), o([O, 3.78, h], [O, 3.78, p], [O, 4.83, p], [O, 4.83, h], 11787234, null, 1, null, "glass");
      }
      for (let u of [-4, -1, 2, 5]) l(5.65 * r, 5.963, n + u, 0.16, 0.092, 2.585, 16776937), l(2.81 * r, 6.79, n + u, 0.34, 0.088, 2.39, 16776935);
      l(r * 4.72, 5.31, n + 5.85, 0.136, 3.21, 0.186, 7368046, 1);
    }
    if (Math.abs(n) === t.atrium - 6 && l(0, 5.237, n + Math.sign(n) * 5.96, 15, 3.48, 0.091, d), !c && (t.id === 15 && n === 0 || Math.abs(n) === t.atrium - 6)) {
      l(0, 3.743, n, 9.7, 0.37, 5.23, 13617076);
      for (let r of B) {
        l(0, 4.93, n + r * 2.56, 9.6, 0.048, 0.081, ge);
        for (let u = -4; u <= 4; u++) l(u, 4.445, n + r * 2.56, 0.051, 1.008, 0.056, ge);
      }
    }
    for (let r of [-4.5, -1.5, 1.5, 4.5]) l(0, 6.86, n + r, 15, 0.176, 0.245, d);
  }
  if (t.lid.includes("格柵") || t.id === 4) {
    let r = Math.abs(n) < t.atrium;
    for (let u = 0, h = s ? 8 : 24; u < h; u++) {
      let p = n - 6 + 12 * (u + 0.5) / h;
      if (r ? l(0, 6.822, p, 10.51, 0.135, 0.08, d) : t.id !== 4 && l(0, 3.526, p, c ? 4.6 : 8.4, 0.04, 0.034, d), t.id === 4) for (let O of B) l(3.29 * O, 3.528, p, 0.31, 0.021, 0.5, 1080769);
    }
  }
  if (t.id === 17 && Math.abs(n) < t.atrium) for (let r of [-3, 3]) for (let u of B) l(u * 1.92, 5.117, n + r, 0.052, 3.48, 0.058, ze), i(u * 1.92, n + r, 3.531, 3.695, 0.82, 3749690, 6), i(u * 1.92, n + r, 3.48, 3.546, 0.738, 16776416, 6);
}
function y1(e, t) {
  let { box: n, label: c } = e;
  if (t.atrium) for (let s of B) {
    n(0, 5.09, t.lift + s * 1.476, 2.61, 3.11, 0.144, 5988451), n(1.257 * s, 5.09, t.lift, 0.115, 3.11, 2.94, 9670794);
    for (let l = 0; l < 4; l++) n(1.34 * s, 3.772 + l * 0.821, t.lift, 0.117, 0.052, 3.01, 11973806);
  }
  if ([14, 15, 7, 8, 22].includes(t.id)) for (let s of t.stairs) {
    let l = Math.sign(s);
    for (let i of B) {
      n(i * 2.64, 1.03, s + 6 * l, 0.139, 0.163, 11.84, t.accent);
      for (let [o, d] of [[3e-3, 0.124], [6e-3, 0.045]]) n(i * (2.92 + o * 55), o, s - l * 3.38, d, 0.011, 6.42, t.accent);
      n(2.53 * i, 1.87, s + l * 2.42, 0.16, 1.782, 1.26, 1317155), c("transfer", i * 2.62, 1.82, s + l * 2.42, 1.21, 1.04, i, 0, 1.2), n(i * 2.53, 2.63, s + l * 2.42, 0.178, 0.113, 1.26, t.accent);
    }
  }
}
var Fe = [1024, 196];
function Oe(e) {
  let [t, n] = e === "board" ? Fe : De[e].slice(2);
  return t / n;
}
var Pe = (e, t, n) => Math.hypot(e[t] - e[n], e[t + 1] - e[n + 1], e[t + 2] - e[n + 2]);
function qe(e, t, n, c) {
  for (let s = 0; s < 3; s++) {
    let l = (e[n + s] - e[t + s]) * c;
    e[t + s] += l, e[n + s] -= l;
  }
}
function w1(e, t, n, c, s, l, i) {
  let o = n === "board";
  if (!o) for (let g of ["vent", "lamp"]) {
    let b = De[g];
    if (Math.abs(3072 * c - b[0]) < 1e-3 && Math.abs(2048 * i - b[3]) < 1e-3) return;
  }
  let d = o ? Oe("board") : l * 3072 / (i * 2048), r = t, u = t + 3, h = t + 6, p = t + 9, O = e[u] - e[r], x = e[u + 1] - e[r + 1], m = e[u + 2] - e[r + 2], L = Math.hypot(O, x, m), a = ((e[p] - e[r]) * O + (e[p + 1] - e[r + 1]) * x + (e[p + 2] - e[r + 2]) * m) / L;
  if (Math.abs(a) > 1e-8 && Math.abs(e[p] - e[r]) + Math.abs(e[p + 2] - e[r + 2]) < 1e-8) {
    let g = Math.sqrt(Pe(e, r, p) ** 2 - a ** 2), b = Math.min(1, L / (d * g + Math.abs(a))), E = d * g * b / L;
    for (let w = 0; w < 3; w++) {
      let v = (e[r + w] + e[h + w]) * 0.5, R = e[u + w] - e[r + w], y = R * E * 0.5, S = (e[p + w] - e[r + w] - R * a / L) * b * 0.5;
      e[r + w] = v - y - S, e[u + w] = v + y - S, e[h + w] = v + y + S, e[p + w] = v - y + S;
    }
    return;
  }
  let f = (Pe(e, r, u) + Pe(e, h, p)) / (Pe(e, r, p) + Pe(e, u, h));
  if (!(Math.abs(f / d - 1) < 1e-9)) if (f > d) {
    let g = 0.5 * (1 - d / f);
    qe(e, r, u, g), qe(e, p, h, g);
  } else {
    let g = 0.5 * (1 - f / d);
    qe(e, r, p, g), qe(e, u, h, g);
  }
}
function Ze(e, t, n, c) {
  let s = p1(e, t, true);
  if (s.fitPrint = w1, c.id === 12) return s;
  let l = (a) => "vec3(" + a.map((f) => f.toFixed(4)).join(",") + ")", i = c.floor, o = (a) => a.toFixed(4), { ratio: d, origin: r } = le(c), [u, h] = c.stairs, p = ["雙環", "雙圓", "側方"].includes(c.shape), O = c.shape === "無中柱" ? "" : `
   float mark=${p ? "0." : "0.5"};
   float postZ=(floor(vLocal.z/${o(c.pitch)}+.5-mark)+mark)*${o(c.pitch)};
   float gap=length(vec2(door.x-${o(p ? c.offset : 0)},vLocal.z-postZ))-${o(c.radius)};
   if(abs(postZ)<${o(c.cap - 2)} && abs(postZ)>${o(c.shape === "端圓" ? Math.max(c.atrium, 44) - 0.01 : -1)}
    && abs(postZ-(${o(c.lift)}))>3.17
    ${p ? "" : `&& abs(postZ-(${o(u - 6)}))>=8. && abs(postZ-${o(h + 6)})>=8.
    && abs(abs(postZ)-7.)>2.75 && abs(abs(postZ)-48.)>2.75 && abs(abs(postZ)-65.)>2.75 && abs(abs(postZ)-79.)>2.75`})
     c*=1.-.67*exp(-max(0.,gap)*4.);
 `;
  s.paving.fragmentShader = s.paving.fragmentShader.replace("vec2 door=abs(vLocal.xz);", `vec2 door=abs(vLocal.xz-vec2(${o(r)},0.));${O}`).replace("door.x-2.48,abs(door.y-24.)", `door.x-${o(2.48 * d)},min(abs(vLocal.z-(${o(u - 6)})),abs(vLocal.z-${o(h + 6)}))`).replace("door-vec2(1.50,1.81)", `vec2(door.x,abs(vLocal.z-(${o(c.lift)})))-vec2(${o(1.5 * d)},1.81)`).replace("door.y-40.", "door.y-48.").replace("door.y-61.", "door.y-65.").replace("door.y-78.", c.cap > 82 ? "door.y-79." : "door.y-110.");
  let x = i === "米黃" || i === "磚紅" || i === "粉紅" ? [1.33, 1.2, 0.98] : i === "藍灰" ? [0.86, 1.05, 1.19] : i === "藍白" || i === "灰白" ? [1.46, 1.47, 1.55] : [1.04, 1.09, 1.16], m = { 磚紅: [0.54, 0.196, 0.129], 粉紅: [1.12, 0.57, 0.55], 藍灰: [0.069, 0.258, 0.49], 藍白: [0.056, 0.271, 0.536] }[i];
  s.paving.fragmentShader = s.paving.fragmentShader.replace("#ifdef PAVING", `#ifdef PAVING
   vec2 meter=vec2(abs(vUv.x-.5)*15.,vUv.y*12.);
   c*=${l(x)};
   float joint=min(abs(meter.x-4.05),abs(meter.x-1.05));
   ${m ? `if((joint<.149||abs(meter.x-3.45)<.15||abs(meter.x-2.55)<.151&&abs(fract(meter.y/1.8)-.5)<.161)&&meter.x<6.2)c=mix(c,vec3(c.r)*${l(m)},.84);` : ""}
  `);
  let L = c.lid.startsWith("暗") || c.lid === "六角燈" ? [0.188, 0.204, 0.21] : c.lid === "木格柵" ? [1.02, 0.68, 0.42] : c.lid === "藍格柵" ? [0.27, 0.44, 0.71] : c.lid === "金格柵" ? [1.23, 0.98, 0.54] : [1.27, 1.32, 1.39];
  return s.lid.fragmentShader = s.lid.fragmentShader.replace("c*=.388;", `c*=.388*${l(L)};`), s.wall.fragmentShader = s.wall.fragmentShader.replace("#ifdef STONE", `#ifdef STONE
   float variation=.83+.17*fract(sin(floor((vPoint.y+20.)*2.)*.31+floor(vUv.x*12.)*43.)*121.);
   c=vShade*(.49+.95*texture2D(surface,vUv).r)*variation;
   float seam=min(abs(fract(vUv.x*12.+.5)-.5),abs(fract(vUv.y*6.+.5)-.5));
   c*=.68+.32*smoothstep(.0,.006+fwidth(seam),seam);
  `), s;
}
var ee = 2368810, te = 11446691, T1 = 13683135;
function e1(e, t, n, c) {
  let { box: s, quad: l, label: i, line: o } = e, d = (h) => t * (c + h), r = 2.48;
  s(0, 6.3, d(6), 5.07, 0.27, 12.06, 10196107), s(0, 4.81, d(11.92), 5.03, 3.23, 0.19, 14405313), s(0, 1.947, d(10.48), 4.92, 3.94, 3.015, 9078400, 1);
  for (let h of B) {
    let p = function(O, x, m, L, a, f, g, b) {
      let E = O - b / 2, w = O + b / 2, v = d(m), R = d(L);
      l([E, a, v], [w, a, v], [w, f, R], [E, f, R], g);
      for (let y of [E, w]) l([y, a - x, v], [y, f - x, R], [y, f, R], [y, a, v], g, null, [0.41, 0.47, 0.96, 1.12]);
      l([E, a - x, v], [w, a - x, v], [w, a, v], [E, a, v], g, null, 0.66);
    };
    s(r * h, 4.79, d(6), 0.164, 3.13, 12.06, 13025206, 1);
    for (let O = 1; O <= 3; O++) s(h * 1.32, 6.14, d(O * 3), 1.8, 0.104, 0.373, 16777215), s(h * r, 1.765, d(6 + O * 1.68), 0.183, 3.54, 0.021, 4604734);
    s((r - 0.012) * h, 1.78, d(8.84), 0.177, 3.56, 6.32, 12037793, 1), i("route", h * 2.563, 1.73, d(8.74), 4.19, 0.761, h, 0, 1.16), s(h * 2.56, 1.286, d(8.74), 0.083, 0.076, 4.21, ee, 1);
    for (let O = 0; O < 23; O++) {
      let x = 1 + O * 0.345, m = 0.165 + O * 0.176;
      if (s(h * 1.69, m - 0.125, d(x), 1.025, 0.242, 0.35, 3683896), s(h * 1.69, m - 1e-3, d(x - 0.159), 1.014, 0.013, 0.028, 16759605), !n) for (let L of B) s(h * 1.69 + L * 0.482, m + 2e-3, d(x), 0.023, 9e-3, 0.305, 15711322);
    }
    for (let O of [1.075, 2.32]) {
      let x = h * O;
      p(x, 1.188, 0.81, 8.96, 1.01, 5.12, te, 0.185), p(x, 0.092, 0.81, 8.96, 1.044, 5.154, ee, 0.121), p(x, 0.028, 0.81, 8.96, 0.91, 5.02, 15722974, 0.188), s(x, 0.49, d(0.46), 0.183, 0.962, 0.74, 10986397, 1), s(x, 0.976, d(0.46), 0.138, 0.095, 0.749, ee);
      for (let m = 0; m < 5; m++) {
        let L = m * re / 10, a = L + re / 10;
        p(x, 0.086, 0.102 - 0.34 * Math.sin(L), 0.102 - 0.34 * Math.sin(a), 0.683 + 0.34 * Math.cos(L), 0.683 + 0.34 * Math.cos(a), ee, 0.14);
      }
      s(x, 0.365, d(0.06), 0.203, 0.725, 0.113, te, 1), s(x, 0.552, d(-5e-3), 0.128, 0.125, 0.032, O > 2 ? 5297043 : 9710635);
    }
    for (let O of [2.32, 1.075]) {
      let x = h * O;
      l([x, 0, d(0.44)], [x, 0, d(10)], [x, 4.7, d(10)], [x, 0.686, d(0.44)], 9011836);
    }
    p(h * 0.936, 0.047, 0.79, 9.03, 0.902, 5.068, 13223354, 0.048);
    for (let O of [1.18, 2.16]) o(h * O, d(-1.49), h * O, d(0.056), 0.034, 15117377, 0.011);
    for (let O of [-1.49, 0.056]) o(h * 1.18, d(O), h * 2.16, d(O), 0.034, 15117377, 0.011);
    for (let O = 0; O < 6; O++) for (let x of B) {
      let m = -2.28 + O * 0.411, L = Math.max(-1.49, m), a = Math.min(0.056, m + 0.98);
      L >= a || o(h * (1.67 + x * (L - m - 0.49)), d(L), h * (1.67 + x * (a - m - 0.49)), d(a), 0.021, 15117377, 0.012);
    }
  }
  for (let h = 0; h < 25; h++) {
    let p = 0.93 + h * 0.321, O = (h + 1) * 0.162;
    s(0, O - 0.123, d(p), 1.98, 0.239, 0.328, 10655628), s(0, O - 0.016, d(p - 0.158), 1.99, 0.031, 0.034, 13946306, 1), n || s(0, O - 5e-3, d(p - 0.113), 1.96, 0.012, 0.029, 5590855);
  }
  let u = Math.max(2.55, 4.17 * e.ratio);
  e.raw.box(e.origin, 2.758, d(-0.646), u + 0.1, 0.582, 0.163, ee), e.raw.label("go" + +(t === 1), e.origin, 2.759, d(-0.733), u, 0.513, 0, -t, 1.27);
  for (let h of B) e.raw.box(e.origin + h * u * 0.37, 3.246, d(-0.646), 0.048, 0.606, 0.048, te, 1);
}
function Ie(e, t) {
  let n = (s, l, i, ...o) => e.box(s, l, i + t, ...o), c = (s, l, i, o, ...d) => e.label(s, l, i, o + t, ...d);
  n(0, 1.77, 0, 2.85, 3.54, 3.25, 9603972, 1);
  for (let s of B) {
    n(0, 1.226, 1.654 * s, 1.953, 2.45, 0.112, 3552057);
    for (let l of B) n(0.419 * l, 1.154, 1.716 * s, 0.831, 2.304, 0.102, te, 1), n(0.771 * l, 1.467, 1.77 * s, 0.033, 0.445, 0.029, 5065031), n(0.964 * l, 1.212, 1.694 * s, 0.118, 2.43, 0.181, 12498862, 1);
    n(0, 2.444, 1.69 * s, 2.041, 0.12, 0.193, 11184031, 1), n(0, 2.838, 1.675 * s, 1.128, 0.474, 0.112, ee), c("aux1", 0, 2.838, 1.739 * s, 1.02, 0.425, 0, s, 1.34), n(s * 1.204, 1.2, s * 1.65, 0.151, 0.381, 0.124, 4210235);
    for (let l of [-1, 1]) n(s * 1.204, 1.2 + l * 0.065, s * 1.721, 0.042, 0.036, 0.021, l < 0 ? 10065554 : 16760673);
    n(s * 1.444, 1.698, 0, 0.065, 1.178, 2.682, 3157552), c("help", s * 1.482, 1.693, 0, 2.54, 1.102, s, 0, 1.17), n(s * 1.436, 0.172, 0, 0.039, 0.344, 3.261, te, 1);
    for (let l of B) n(s * 1.43, 1.772, l * 1.488, 0.031, 3.55, 0.021, 6118235);
  }
}
function t1(e, t, n) {
  let { box: c } = e;
  for (let s of B) {
    c(t + s * 0.161, 0.277, n, 0.076, 0.103, 2.74, 6840667, 1);
    for (let l of B) c(t + s * 0.139, 0.165, n + l * 1.143, 0.078, 0.327, 0.097, te, 1);
    for (let l = -2; l <= 2; l++) {
      let i = n + l * 0.579;
      c(t + s * 0.291, 0.43, i, 0.48, 0.089, 0.547, 11055534, 1), c(t + s * 0.048, 0.696, i, 0.065, 0.468, 0.548, 10726828, 1);
      for (let o = -2; o <= 2; o++) c(t + s * 0.083, 0.707 + o * 0.052, i, 0.012, 0.015, 0.391, 5462103);
    }
    for (let l of [-1, 1]) c(t + s * 0.234, 0.681, n + l * 1.439, 0.405, 0.036, 0.046, te, 1), c(t + s * 0.37, 0.55, n + l * 1.439, 0.046, 0.242, 0.046, te, 1);
  }
}
function v1(e, t, n) {
  let { box: c, label: s, cylinder: l } = e;
  for (let i of n.stairs) n.id === 14 && i < 0 ? K1(e, i) : e1(e, Math.sign(i), t, Math.abs(i));
  Ie(e, n.lift);
  for (let i of B) {
    for (let d of [7, 48, 65, 79]) {
      if (d + 4 >= n.cap || n.stairs.some((u) => Math.abs(i * d - u - i * 6) < 10)) continue;
      t1(e, 0, i * d);
      let r = i * (d + 3);
      c(0, 0.473, r, 0.545, 0.946, 0.846, 6776681, 1), c(0, 0.962, r, 0.61, 0.082, 0.891, te, 1);
      for (let u of B) c(0, 1.011, r + u * 0.202, 0.399, 0.024, 0.281, ee), c(u * 0.28, 0.715, r, 0.023, 0.117, 0.78, 2783110);
    }
    for (let d of [50, 72]) {
      let r = d * i, u = i * 2.595;
      c(u, 0.47, r, 0.401, 0.938, 0.66, 9184811), c(u - 0.213 * i, 0.457, r, 0.024, 0.823, 0.574, 3743522);
      for (let h of B) l(u - 0.204 * i, r + h * 0.135, 0.08, 0.72, 0.101, 13120041, t ? 8 : 16), c(u - 0.298 * i, 0.419, r + h * 0.135, 0.032, 0.18, 0.149, 16180945), c(u - 0.217 * i, 0.755, r + h * 0.135, 0.076, 0.064, 0.14, 3024936);
    }
    let o = 12 * i;
    c(2.54 * i, 0.561, o, 0.224, 1.121, 0.466, te, 1), c(2.54 * i, 1.321, o, 0.406, 0.621, 0.482, 2651998), c(2.318 * i, 1.338, o, 0.041, 0.435, 0.374, 2439736), c(2.28 * i, 1.345, o + 0.126, 0.06, 0.361, 0.073, ee);
    for (let d = 0; d < 4; d++) for (let r = 0; r < 3; r++) c(2.284 * i, 1.226 + d * 0.049, o - 0.126 + r * 0.056, 0.042, 0.033, 0.038, W1);
    s("aux2", 2.32 * i, 1.77, o, 0.524, 0.234, -i, 0), c(2.48 * i, 1.729, o, 0.301, 0.271, 0.541, 2698030);
    for (let d of [-73, -51, -15, 15, 51, 73]) {
      let r = i * 6.482;
      l(r, d, 3.319, 3.534, 0.036, 5657428, 8), l(r, d, 3.226, 3.373, 0.144, 14145233, 12), l(r, d, 3.129, 3.231, 0.106, 1909031, 12), c(r - i * 0.086, 3.174, d, 0.062, 0.05, 0.062, 5795978);
    }
  }
}
var W1 = 12962243;
function K1(e, t) {
  let { box: n, quad: c } = e, s = 15567641;
  n(0, -2.22, t - 6, 4.96, 4.44, 0.06, ee), n(0, -4.55, t - 6, 5.02, 0.22, 12.14, ee), n(0, -1.61, t - 11.88, 4.97, 5.32, 0.22, T1), n(0, -2.15, t, 4.97, 4.22, 0.04, te), n(0, -0.039, t - 0.24, 5, 0.075, 0.49, 14988612);
  for (let l of B) {
    n(2.46 * l, -1.8, t - 6, 0.071, 5.5, 12, 12368562), n(2.46 * l, 0.54, t - 6, 0.164, 1.077, 12, 14210511), n(2.458 * l, 1.112, t - 6, 0.19, 0.09, 12, ee);
    for (let i = 0; i < 12; i++) n(2.46 * l, 0.5, t - i - 0.5, 0.17, 1.01, 0.012, te);
    for (let i of [1.02, 2.266]) {
      let o = i * l;
      for (let d of [-0.055, 0.055]) {
        let r = o + d;
        c([r, -0.25, t - 0.45], [r, -4.57, t - 9.56], [r, -3.27, t - 9.56], [r, 1.01, t - 0.45], te), c([r, 0.935, t - 0.45], [r, -3.35, t - 9.56], [r, -3.22, t - 9.56], [r, 1.063, t - 0.45], ee);
      }
      c([o - 0.055, 1.063, t - 0.45], [o + 0.055, 1.063, t - 0.45], [o + 0.055, -3.22, t - 9.56], [o - 0.055, -3.22, t - 9.56], ee), n(o, 0.483, t - 0.31, 0.14, 0.97, 0.39, te, 1), n(o, 1.011, t - 0.31, 0.146, 0.11, 0.416, ee);
    }
    e.raw.box(e.origin + l * 0.945, 3.239, t + 0.846, 0.054, 0.606, 0.054, te);
  }
  for (let l = 0; l < 26; l++) {
    let i = t - 0.626 - l * 0.346, o = -0.083 - 0.165 * l;
    n(0, o - 0.11, i, 4.66, 0.219, 0.35, 5460570), n(0, o, i + 0.16, 4.66, 0.01, 0.029, 16764237), n(0, o + 2e-3, i - 0.034, 1.933, 0.011, 0.318, 10987170);
  }
  e.raw.box(e.origin, 2.672, t + 0.846, 2.68, 0.595, 0.22, ee), e.raw.box(e.origin, 2.987, t + 0.846, 2.68, 0.062, 0.22, s), e.raw.label("go1", e.origin, 2.672, t + 0.961, 2.55, 0.524, 0, 1, 1.27);
}
var $1 = 2368295, Le = 1579552, Ae = 11512228, O1 = 8815492;
function _1(e, t, n, c, s) {
  let { quad: l, box: i, label: o } = e, d = s ? 24 : 48;
  for (let r = 0; r < d; r++) {
    let u = (p) => [Math.cos(p * re * 2 / d), 0, Math.sin(p * re * 2 / d)], h = (p, O, x) => [t + x * u(p)[0], O, n + x * u(p)[2]];
    for (let [p, O, x] of [[0, 0.16, 0.76], [0.16, 3.49, 0.75], [3.49, 3.55, 0.77]]) l(h(r, p, x), h(r + 1, p, x), h(r + 1, O, x), h(r, O, x), 16777215, [r / d, p / 3.55, 1 / d, (O - p) / 3.55], 1, [u(r), u(r + 1), u(r + 1), u(r)], "column"), p === 0 && l(h(r, O, x), h(r + 1, O, x), h(r + 1, O, 0.75), h(r, O, 0.75), Ae);
  }
  for (let r of B) {
    let [u, h, p, O] = e.surface("transfer"), x = 12, m = re * 0.5 * r, L = x * 2 * 0.755 * Math.sin(0.7 / x) / Oe("transfer"), a = 2.005 - L / 2, f = 2.005 + L / 2, g = (b, E) => [t + 0.755 * Math.cos(m + r * (0.7 - b * 1.4 / x)), E, n + 0.755 * Math.sin(m + r * (0.7 - b * 1.4 / x))];
    for (let b = 0; b < x; b++) {
      let E = r === 1 ? b : x - b, w = E + r;
      l(g(E, a), g(w, a), g(w, f), g(E, f), 16777215, [u + p * b / x, h, p / x, O], 1, null, "art");
    }
  }
  Math.abs(n % 24) < 1 && (i(t + c * 0.775, 2.04, n, 0.065, 0.373, 1.56, $1), o("name", t + c * 0.81, 2.04, n, 1.525, 0.325, c, 0, 1.31));
}
function V1(e, t, n) {
  let c = e / 2 - 0.533, s = e < 8, l = s ? 1.16 : 1.25, i = n ? s ? 0.82 : 1.61 : 0, o = t ? 2.68 : Math.min(2.55, c - 0.045 - i), d = c - o / 2, r = s ? 0 : d - (o + l) / 2 - 0.25;
  return { main: o, offset: d, inner: r, small: l, shared: s };
}
function E1(e, t, n, c, s, l, i) {
  let { box: o, label: d } = e.raw, r = s / Oe(i ? "board" : l);
  o(t, c, n, s + 0.089, r + 0.079, 0.167, 1118485), o(t, c - r / 2 - 0.035, n, s + 0.07, 0.018, 0.159, 5197133, 1);
  for (let u of B) o(t + s * 0.34 * u, (c + r / 2 + 3.55) / 2, n, 0.038, 3.55 - c - r / 2, 0.038, 4867394, 1), o(t + s * 0.34 * u, 3.54, n, 0.18, 0.022, 0.113, 4077878), d(l, t, c, n + u * 0.085, s, r, 0, u, 1.32, i ? "board" : "art", i ? [0, 0, 1, 1] : null);
}
function L1(e, t, n, c, s, l, i, o) {
  let d = l && i.stairs.some((m) => m + Math.sign(m) * 6 === t), r = d && i.id === 14 && t < 0, u = l && Math.abs(t) < i.atrium;
  l && b1(e, i, t, d, s);
  let { quad: h, box: p, label: O, flat: x } = e;
  for (let m = 0; m < 6; m++) {
    let L = t - 6 + 2 * m, a = L + 2;
    for (let [f, g] of [[0, "paving"], [3.55, "lid"]]) for (let [b, E] of f && u ? [[-7.5, -4.68], [4.68, 7.5]] : (f ? d && !r : r) ? [[-7.5, -2.45], [2.45, 7.5]] : [[-7.5, 7.5]]) {
        h([b, f, a], [E, f, a], [E, f, L], [b, f, L], 16777215, [0.5 + b / 15, 1 - (m + 1) / 6, (E - b) / 15, 1 / 6], 1, null, g);
        if (!f) p((b + E) / 2, -0.65, (a + L) / 2, E - b - 0.016, 1.28, a - L, 5459532);
      }
  }
  for (let m of B) {
    let L = +(c !== m), a = 7.235 * m;
    if (i.id === 12) {
      e.raw.pivot = t;
      try {
        _1(e, m * 3.6, t, m, s);
      } finally {
        e.raw.pivot = null;
      }
    }
    p(7.415 * m, -0.565, t, 0.17, 1.12, 12, 5459532), p(7.43 * m, -0.121, t, 0.19, 0.219, 12, 9669760), p(a, 2.714, t, 0.32, 0.076, 12, Ae, 1), p(a, 2.669, t, 0.218, 0.026, 11.998, 16777215);
    for (let y of B) {
      let S = t + 3 * y;
      p(a, 3.12, S, 0.28, 0.854, 5.97, 3556181), p(a, 3.164, S, 0.303, 0.684, 5.97, 809116), O("band" + L, a - m * 0.155, 3.163, S, 5.97, 0.666, -m, 0, 1.57), O("band" + L, a + m * 0.155, 3.163, S, 5.97, 0.666, m, 0, 1.08), p(a, 3.13, t + (y === 1 ? 0 : -6), 0.317, 0.77, 0.032, 2368811), x("lamp", a, 2.655, S, 0.21, 5.94, 1, 2);
    }
    if (p(m * 9.81, 3.649, t, 4.68, 0.21, 12, 2697003), p(m * 9.81, -1.36, t, 4.68, 0.18, 12, 2697258), m < 0 && !i.trackBuilt) for (let y of B) p(m * 9.27 + y * 0.717, -1.11, t, 0.078, 0.128, 12, 8814972, 1), p(m * 9.27 + y * 0.717, -1.198, t, 0.17, 0.07, 12, 5394248);
    for (let y of [-4, -1, 2, 5]) p(m * 9.78, 3.357, t + y, 4.57, 0.376, 0.19, 3157037), s || p(m * 11.82, 2.89, t + y, 0.255, 0.059, 0.045, 2367521);
    for (let y of [2.94, 3.019, 3.095]) p(m * 11.725, y, t, 0.095, 0.059, 12, 2170398);
    for (let y = 0; y < 3; y++) {
      let S = t - 6 + 4 * y, D = S + 4, N = m * 11.926;
      h([N, -1.25, S], [N, -1.25, D], [N, 3.55, D], [N, 3.55, S], i.id === 12 ? 16777215 : i.wall, [y / 3, 0, 1 / 3, 1], 1, null, "wall");
    }
    if (p(m * 11.85, -0.695, t, 0.17, 1.18, 12, 3748916), p(m * 11.79, -0.098, t, 0.12, 0.053, 12, O1, 1), i.belt) {
      let y = i.id === 21 ? 8527923 : i.id === 9 ? 1587554 : i.id > 100 ? i.colour : 1205153;
      for (let S = -4; S <= 4; S += 4) p(m * 11.896, i.belt, t + S, 0.048, 0.256, 3.997, y);
      for (let S = -5; S < 6; S += 1) p(m * 11.913, 1.492, t + S, 0.019, 3.041, 0.012, 6317157);
      if (i.id === 4) for (let S = 0; S < 9; S++) for (let D = 0; D < 4; D++) (D + S * 3 + n + 20) % 4 !== 1 && p(m * 11.854, 0.51 + D * 0.393, t + m * (2.28 + 0.399 * S), 0.052, 0.38, 0.382, [1072560, 6528969, 2454976, 9289690][(S + D + 2) % 4]);
      if (i.id === 22) for (let S of B) for (let D = 0; D < 9; D++) {
        let N = t + S * (2.247 + 0.438 * D);
        p(m * 11.847, 2.678, N, 0.055, 1.031, 0.431, [1525889, 2644628, 3368600, 1392496][(D + n + 28) % 4]);
        for (let P = 0; P < 3; P++) p(m * 11.84, 0.475 + 0.519 * P, N, 0.061, 0.5, 0.431, [15779967, 8434887, 5147801, 13725529, 15852219, 14851188][(n * 5 + D * D + P * 7 + 90) % 6]);
      }
    }
    let f = o.next();
    p(m * 11.79, 1.42, t, 0.257, 1.96, 3.935, 2170401), p(m * 11.65, 1.42, t, 0.031, 1.886, 3.862, 6051151, 1);
    let g = f % 8 * 384 + 6, b = 730 + 204 * Math.floor(f / 8);
    if (O("ad" + f, m * 11.629, 1.42, t, 3.78, 1.818, -m, 0, 1.46, "art", [g / 3072, 1 - (b + 186) / 2048, 372 / 3072, 186 / 2048]), i.id === 12) O("wall", m * 11.917, 1.56, t + 4 * m, 2.19, 0.514, -m, 0, 0.83);
    else {
      let y = i.id === 7 ? 2.24 : 1.54;
      p(m * 11.774, y, t + 4 * m, 0.13, 0.628, 2.48, 15130573), O("wall", m * 11.699, y, t + 4 * m, 2.38, 0.581, -m, 0, 1.12);
    }
    for (let y of d || u ? [5.25] : [1.5, 5.25]) for (let S of [-4.5, -1.5, 1.5, 4.5]) {
      let D = m * y, N = t + S;
      p(D, 3.532, N, 0.48, 0.043, 2.601, 4275773), p(D, 3.472, N, 0.452, 0.088, 2.568, 11513258, 1), p(D, 3.421, N, 0.422, 0.02, 2.513, 16777215), h([D - 0.21, 3.408, N - 1.25], [D - 0.21, 3.408, N + 1.25], [D + 0.21, 3.408, N + 1.25], [D + 0.21, 3.408, N - 1.25], 16777215, e.surface("lamp"), 1.38, null, "art");
    }
    for (let y of B) {
      let S = m * 4.52, D = t + y * 3.25;
      p(S, 3.535, D, 0.38, 0.04, 2.2, 6775395), h([S - 0.165, 3.511, D - 1.06], [S - 0.165, 3.511, D + 1.06], [S + 0.165, 3.511, D + 1.06], [S + 0.165, 3.511, D - 1.06], 16777215, e.surface("vent"), 0.88, null, "art");
    }
    let E = false;
    if (n % 2) continue;
    let w = !E && !d && !u, v = V1(i.width, E, w), R = t + (E ? 1.72 : -2.26);
    E1(e, e.origin + m * v.offset, R, 2.602, v.main, "go" + +(n % 3 === 0), E), w && (!v.shared || m > 0) && E1(e, e.origin + m * v.inner, R, 2.69, v.small, "exit", false);
  }
}
// 一道門讓出一次，免得整排月台門在同一格做完
function* Be(e, t, n, c, s = B) {
  let { quad: l, box: i, label: o, line: d } = e, r = 1448225, u = t.length > 1 ? t[1] - t[0] : 5.875, h = u === 5.875, p = t.length, O = t.perCar || 4, x = h ? 2.9375 : u / 2, m = h ? 1.5375 : x - 1.4, L = h ? 2.16875 : 1.4 + m / 2, a = h ? 2.916 : x - 0.0215;
  function f(g, b, E) {
    l([g, 0.217, b - E / 2], [g, 0.217, b + E / 2], [g, 1.185, b + E / 2], [g, 1.185, b - E / 2], 9810869, null, [0.51, 0.51, 1.04, 1.04], null, "glass");
  }
  for (let g of s) {
    let E = function(v, R) {
      f(b, v, R), i(b, 0.118, v, 0.143, 0.236, R, Ae, 1), i(b, 1.206, v, 0.092, 0.042, R, 6581361, 1), i(b, 1.235, v, 0.099, 0.024, R, 2648995), i(b, 0.243, v, 0.09, 0.035, R, Le), i(b, 1.177, v, 0.059, 0.017, R, Le), i(b, 0.748, v, 0.104, 0.012, R, 15132381), i(b, 1.248, v, 0.085, 4e-3, R, 7579075);
    }, b = g * 7.314, w = t.at(-1) + x;
    for (let v of B) {
      let R = (c - w) / 18;
      for (let y = 0; y < 18; y++) {
        let S = v * (w + R * (y + 0.5));
        E(S, R), i(b, 0.623, S - v * R / 2, 0.117, 1.246, 0.047, O1, 1);
      }
    }
    for (let v = 0; v < t.length; v++) {
      let R = t[v];
      for (let y of B) {
        let S = R + y * 1.2, D = R + y * L;
        E(D, m), y > 0 && (i(b - g * 0.018, 0.952, D, 0.011, 0.211, 1.155, 8623001), o("route", b - g * 0.026, 0.952, D, 1.136, 0.208, -g, 0, 1.1)), n || i(b - g * 0.081, 0.106, D, 0.018, 0.035, 0.16, 3487031), i(b, 0.666, S, 0.214, 1.332, 0.4, Ae, 1), i(b, 1.391, S, 0.208, 0.122, 0.384, 4428742), i(b, 1.457, S, 0.184, 0.017, 0.355, 8176361, g > 0 ? 2 : 0), n || (i(b, 1.318, S, 0.23, 0.028, 0.396, 8699354), i(b, 1.443, S, 0.219, 0.023, 0.365, 7717867), i(b, 0.058, S, 0.23, 0.102, 0.405, 4407622, 1)), i(b, 0.622, R + y * a, 0.096, 1.244, 0.041, 2894634);
        for (let X of B) i(b + X * 0.11, 0.681, S, 0.024, 1.25, 0.323, r), X === -g && o("car" + Math.floor((g > 0 ? v : p - 1 - v) / O), b + X * 0.124, 1.125, S, 0.294, 0.203, X, 0, 1.44), n || (i(b + X * 0.124, 0.961, S, 9e-3, 0.025, 0.118, 8295062), i(b + X * 0.127, 0.935, S, 9e-3, 7e-3, 0.12, 3291193), i(b + X * 0.126, 0.284, S, 0.014, 0.013, 0.18, 11907244), i(b + X * 0.129, 0.29, S + 0.118, 0.012, 0.055, 0.024, 13978936));
        e.slide = g === 1 ? y * 1.004 : 0;
        let N = b + 0.136 * g, P = R + y * 0.501;
        f(N, P, 0.981), i(N, 0.115, P, 0.061, 0.225, 0.99, Ae, 1), i(N, 1.205, P, 0.057, 0.041, 0.99, 6383210, 1), i(N, 1.235, P, 0.062, 0.023, 0.99, 2648995), i(N - g * 0.019, 1.031, P, 8e-3, 0.142, 0.661, 8819863), o("caution", N - g * 0.026, 1.031, P, 0.65, 0.137, -g, 0, 1.05);
        for (let X of B) i(N, 0.711, P + 0.469 * X, 0.068, 0.985, 0.041, Le);
        i(N, 0.222, P, 0.064, 0.034, 0.98, Le), i(N, 1.177, P, 0.047, 0.016, 0.985, Le), i(N, 0.623, R + y * 0.016, 0.076, 1.246, 0.024, Le), e.slide = 0;
        let k = R + y * 1.085, M = R + y * 1.57;
        d(g * 7.177, k, g * 5.49, k, 0.033, 16250344), d(g * 5.49, k, g * 4.65, M, 0.033, 16250344), d(g * 6.98, k + y * 0.24, g * 6.83, k + y * 0.34, 0.03, 15723999), d(g * 6.98, k + y * 0.24, g * 6.83, k + y * 0.14, 0.03, 15723999);
      }
      l([g * 6.89, 9e-3, R - 0.957 * g], [g * 6.89, 9e-3, R + 0.957 * g], [g * 7.12, 9e-3, R + 0.957 * g], [g * 7.12, 9e-3, R - 0.957 * g], 16777215, e.surface("alight"), 1, null, "art");
      yield;
    }
  }
}
function Te(e, t, n) {
  let { quad: c, box: s, label: l } = e;
  for (let [i, o] of t.entries()) {
    let d = i ? 1 : -1, r = Math.abs(o) - n.cap, u = d * (n.cap + r / 2);
    s(0, 3.615, u, 24.22, 0.13, r + 0.08, 6446682), s(0, -1.32, u, 24.22, 0.18, r + 0.08, 3486258);
    for (let h of [-1, 1]) {
      let p = h * 9.27, O = 7433834;
      s(h * 12.014, 1.1, u, 0.184, 5.02, r + 0.08, 7627610);
      // 本股這側留成方口，月台外的箱涵尾段接在後面（tunnel/metro.js）
      for (let x = 0; h < 0 && x < 18; x++) {
        let m = (b, E) => [p + Math.cos(b * Math.PI / 18) * E, 0.75 + Math.sin(b * Math.PI / 18) * E, o], L = m(x, 2.8), a = m(x + 1, 2.8), f = m(x, 3), g = m(x + 1, 3);
        c(L, a, [a[0], 3.7, o], [L[0], 3.7, o], O), f[2] = g[2] = L[2] = a[2] = o - d * 0.018, c(L, a, g, f, x % 3 ? 5262925 : 5460045);
      }
      h < 0 && s(p, 1.1, o + d * 0.19, 5.63, 5.3, 0.3, 657931), s(h * 5.32, 0.96, o - d * 0.054, 1.59, 4.69, 0.119, 6445394), s(h * 4.61, 0.36, o - d * 0.13, 0.1, 3.63, 0.09, 2696744);
    }
    s(0, 1.08, o, 12.944, 5.2, 0.13, 7103839), s(0, -0.63, u, 13.24, 1.24, r + 0.06, 5920855);
    for (let h = -3; h <= 3; h++) s(h * 1.18, 1.75, o - d * 0.073, 0.014, 3.53, 0.015, 3288364);
    for (let h of [-1, 1]) s(h * 2.72, 1.154, o - 0.09 * d, 1.49, 2.32, 0.136, 2697255), s(h * 2.72, 1.118, o - 0.178 * d, 1.36, 2.202, 0.057, 7697008, 1), l("aux0", h * 2.72, 1.648, o - d * 0.21, 0.48, 0.227, 0, -d), s(h * 3.14, 1.006, o - 0.224 * d, 0.18, 0.037, 0.078, 12697529, 1), l("vent", h * 2.72, 0.45, o - 0.215 * d, 1.03, 0.53, 0, -d), s(5.51 * h, 2.2, o - 0.23 * d, 0.33, 0.45, 0.26, 2499363), s(5.51 * h, 2.21, o - 0.366 * d, 0.16, 0.16, 0.03, 16727331);
    l("name", 0, 2.01, o - 0.098 * d, 3.14, 0.67, 0, -d), l("route", 0, 1.29, o - 0.098 * d, 3.14, 0.576, 0, -d);
  }
}
function S1(e, t, n, c, s) {
  let l = e.measureText(t).width;
  if (!(l > s)) return e.fillText(t, n, c);
  let i = s / l;
  e.save(), e.translate(n, c), e.scale(i, i), e.fillText(t, 0, 0), e.restore();
}
var R1 = (e) => String(e).padStart(2, "0"), k1 = (e) => R1(Math.floor(e / 60)) + ":" + R1(Math.floor(e % 60));
function M1(e, t, n, c, s, l, i) {
  let o = document.createElement("canvas");
  o.width = Fe[0], o.height = Fe[1];
  let d = o.getContext("2d"), r = new e.CanvasTexture(o);
  r.colorSpace = e.SRGBColorSpace, r.anisotropy = 4;
  let u = c.times[c.days[l.day]], h = +(t < 0), p = u[h], O = u[h ^ 1], x = i ? l.arrival + 8 : l.departure, m = "", L = [], a = (g, b, E, w, v = "#f9db9b", R = 400) => {
    d.fillStyle = v, d.textBaseline = "middle", d.textAlign = "left", d.font = "600 " + w + 'px "PingFang TC",sans-serif', S1(d, g, b, E, R);
  };
  function f(g) {
    let b = Math.floor(x + g - 8);
    if (b !== m) {
      m = b, d.fillStyle = "#070d15", d.fillRect(0, 0, o.width, o.height), a("模擬時間", 24, 42, 32, "#91dbe2"), a(k1(b % 86400 / 60), 19, 114, 53, "#ffe7bc"), d.fillStyle = "#486079", d.fillRect(188, 10, 2, 174), L = [];
      for (let E = 0; E < 2; E++) {
        let w = E ? O : p, v = !E && g < 8 ? [x, h ? 0 : c.names.length - 1] : w.find((N) => N[0] > b), R = !E && g >= -2 && g < 8, y = R ? c.names[h ? 0 : c.names.length - 1] : v ? c.names[v[1]] : "末班已過", S = s + ((t === 1 ? 0 : 1) ^ E), D = R ? g < 0 ? "進站中" : g < 5 ? "停靠中" : "即將開車" : v ? k1(v[0] - b) : "—";
        a(S + " 月台", 218, 53 + E * 88, 41, "#fff6da"), a(y, 406, 53 + E * 88, 48, "#ffdb96", 275), a(R ? "本班" : "下一班", 702, 53 + E * 88, 32, "#97d5c3"), a(D, 824, 53 + E * 88, 47, R ? "#ffc276" : "#a7ebc2", 178), L.push({ platform: S, name: y, status: D, sec: R ? x : v?.[0] });
      }
      d.fillStyle = "#00000029";
      for (let E = 0; E < o.height; E += 4) d.fillRect(0, E, 1024, 1);
      r.needsUpdate = true;
    }
  }
  return { texture: r, update: f, base: x, get now() {
    return m;
  }, get rows() {
    return L;
  } };
}
var { PI: Se, cos: _, sin: W, hypot: Ge, abs: ne, min: se, max: oe, floor: We } = Math, de = Se * 2, J = [-1, 1], ce = 0.875, ue = 0.48, n1 = 0.085, xe = (e) => oe(0, se(1, e)), be = (e) => (e = xe(e), e * e * (3 - 2 * e)), $ = (e, t, n) => Math.exp(-(((e - t) / n) ** 2));
function a1(e) {
  return () => (e = Math.imul(e, 1664525) + 1013904223 >>> 0, e / 4294967296);
}
var we = [["knit", "bob", "phone", "bag"], ["polo", "part", "idle", "bag glasses"], ["coat", "tail", "walk", "mask"], ["stripe", "silver", "idle", "glasses"], ["hood", "crop", "phone", "mask bag"], ["tee", "bob", "fold", "cap"], ["office", "part", "walk", "glasses bag"], ["hood", "bun", "idle", "bag"], ["stripe", "tail", "phone", "glasses"], ["coat", "crop", "fold", "mask"], ["tee", "crop", "walk", "cap bag"], ["polo", "silver", "fold", "mask"], ["office", "part", "phone", "bag"], ["knit", "bun", "walk", "bag glasses"], ["tee", "bob", "idle", "mask bag"], ["coat", "part", "idle", "glasses"], ["knit", "waves", "idle", "skirt tote"], ["tee", "long", "phone", "skirt glasses"], ["coat", "part", "idle", "case"], ["polo", "silver", "idle", "case glasses"], ["stripe", "long", "idle", "case"], ["knit", "tail", "fold", "skirt glasses"], ["hood", "crop", "idle", "cap"], ["tee", "braid", "walk", ""], ["coat", "waves", "phone", ""], ["polo", "crop", "walk", "glasses"], ["tee", "braid", "idle", "skirt tote"], ["office", "silver", "idle", "glasses"]], i1 = [2, 6, 10, 13, 23, 25], Ce = [0, 1, 3, 4, 5, 7, 8, 9, 11, 12, 14, 15, 16, 17, 21, 22, 24, 26, 27], ye = (e) => we[e][3].includes("case"), Ke = (e) => e === "waves" || e === "long" || e === "braid", Y1 = { 1: [1.019, 1.012], 3: [0.879, 1.036], 5: [0.844, 0.784], 6: [1.039, 0.978], 7: [0.876, 0.931], 9: [0.98, 1.076], 11: [0.888, 1.07], 12: [1.002, 0.924], 16: [0.968, 0.876], 17: [0.901, 0.813], 18: [1.035, 1.01], 19: [0.86, 0.976], 20: [0.943, 0.876], 21: [0.924, 0.969], 22: [0.927, 1.08], 23: [0.916, 0.858], 24: [0.973, 0.876], 25: [0.861, 0.843], 26: [0.884, 0.795], 27: [1.005, 1.042] }, J1 = [16041896, 14327675, 15777174, 14393471, 15711129], Q1 = [2313060, 4159079, 15063490, 12620112, 3311763, 9128258, 5335169, 6847830, 13675941, 3225157, 6321830, 15263707, 9454426, 6115931], z1 = [3685189, 3228768, 7498594, 5137540, 11441788, 2435122, 5201508], N1 = [15129542, 4871257, 3288625, 8538419, 4080970, 3493990];
function et(e, t, n) {
  let [c, s] = we[e.type], l = (r) => r[We(t() * r.length)], i = ["bun", "tail", "bob"].includes(s) || Ke(s), o = Y1[e.type];
  e.height = o ? o[0] + t() * 0.045 : (i || s === "silver" ? 0.912 : 0.955) + t() * 0.096, e.width = o ? o[1] + t() * 0.046 : (i ? 0.88 : 0.95) + t() * 0.108;
  let d = [l(J1), s === "silver" ? 10591894 : l([2827304, 4008998, 5388335, 2564906]), c === "office" ? 14935788 : l(Q1), l(z1), l(N1), l(N1), l([14802384, 13164774, 4542037, 15983038]), 15263711, 2237997, 11778230, 10965322, 10015698, 13557990, 7684663];
  if (n && (d[2] = [12146024, 14665876, 3376517, 5337978][e.type] ?? d[2], d[3] = [6323100, 4015956, 3487812, 11902598][e.type] ?? d[3], d[5] = e.type === 0 ? 7947829 : 4278353), ye(e.type) && (d[5] = [12483400, 3828086, 12608866][e.type - 18]), we[e.type][3].includes("skirt") && (d[2] = [13137256, 15783335, 9680306, 11564178][[16, 17, 21, 26].indexOf(e.type)], d[3] = [4149338, 4871544, 8931661, 5325896][[16, 17, 21, 26].indexOf(e.type)]), !n && e.id != null) {
    let r = e.id * 43 % 79 - 39;
    d[2] = [16, 8, 0].reduce((u, h, p) => u + (se(250, oe(24, (d[2] >> h & 255) + Math.round(r * [0.55, 0.3, -0.32][p]))) << h), 0);
  }
  e.palette = d.flatMap((r) => [16, 8, 0].map((u) => {
    let h = (r >> u & 255) / 255;
    return h < 0.04045 ? h / 12.92 : ((h + 0.055) / 1.055) ** 2.4;
  }));
}
function tt({ bay: e, doors: t, period: n, row: c, cap: s = 102, compact: l = false, seed: i = 13112 }) {
  let { origin: o, X: d } = le(c), r = (E) => E + (E < 0 ? 2 * o : 0), u = () => l ? 5.25 + p() * 0.05 : 5.16 + p() * 0.14;
  ["day", "morning", "evening", "night"].includes(n) || (n = "day");
  let h = { morning: 1, evening: 2, night: 3 }[n] || 0, p = a1(i + h * 919), O = (E) => E[We(p() * E.length)], x = [], m = [], L = t.filter((E) => ne(E) < (e ? 5.7 : 99)).sort((E, w) => E - w), f = (["雙圓", "雙環", "側方"].includes(c.shape) ? c.offset : 0) + c.radius + 0.1, g = [{ x: d(5.17), z: -5, rx: 0.36, rz: 1.16 }, { x: o, z: 0, rx: oe(f, d(2.85) - o), rz: s }];
  for (let E of J) for (let w of L) g.push({ x: r(E * 6.68), z: w, rx: 0.94, rz: 1, gate: E });
  function b(E, w, v, R, y = 0, S = 0, D = false) {
    if (c.sideOnly && w < 0) return false;
    let N = ye(E) ? 0.59 : y || S ? 0.4 : 0.38, P = Math.sign(w);
    w = r(w);
    let k = S ? 8.5 : w, M = { x: (w + k) / 2, z: v + y / 2, rx: N + ne(k - w) / 2, rz: N + y / 2 }, X = (j, A) => ne(M.x - j.x) < M.rx + j.rx + A && ne(M.z - j.z) < M.rz + j.rz + A;
    if (ne(v + y / 2) + M.rz >= (e ? 5.98 : s - 0.25) || ne(w - o) + N > c.width / 2 - 0.71 || g.some((j) => !(S && j.gate === 1 && j.z === v) && X(j, 0.028)) || m.some((j) => X(j, 0.045))) return false;
    if (!e && !D) {
      let j = y || S ? i1 : Ce, A = x.filter((F) => ne(F.z - v) < (F.side === P ? 19 : 10)), q = j.indexOf(E);
      for (let F = 0; F < j.length; F++) {
        let C = j[(q + F) % j.length];
        if (!A.some((G) => G.type === C)) {
          E = C;
          break;
        }
      }
    }
    let Z = { id: x.length, type: E, side: P, x: w, z: v, yaw: R, travel: y, flow: S, time: p(), speed: 0.69 + p() * 0.28 };
    return et(Z, p, e), x.push(Z), m.push(M), true;
  }
  if (e) {
    b(2, l ? 5.27 : 5.18, -2.55, 0, 5.05);
    let E = L.flatMap((w) => [w + 1.56, w - 1.57]).sort((w, v) => w - v);
    for (let w = -5.4; w < 5.5; w += 0.56) E.push(w);
    for (let w of E) {
      if (x.length === 4) break;
      b([2, 1, 0, 3][x.length], 6.26, w, 1.18 + p() * 0.74);
    }
  } else for (let E of [1, -1]) {
    let w = x.length, v = (n === "night" ? 14 : n === "day" ? 36 : 40) + We(p() * 3);
    if (E > 0) {
      let S = 0;
      for (let D of L.filter((N) => N > 8 && N < 66 && ne(N - 32) > 5)) {
        if (S >= (n === "night" ? 2 : 4)) break;
        let N = S % 2 ? -1 : 1, P = S === 0 ? 23 : O(i1);
        b(P, (l ? 5.5 : 5.28) + p() * 0.31, D, N * Se / 2, 0, N) && S++;
      }
    }
    if (L.length >= 20) {
      let S = i === 13309 || i !== 13112 && i % 2 === 1, D = [[S ? 22 : 3, -4.84, 1.08], [S ? 16 : 17, -1.18, 1.99], [S ? 19 : 18, 1.06, 1.68], [S ? 15 : 22, 4.91, 1.03], [S ? 8 : 1, 6.92, 1.31], [S ? 17 : 16, 10.61, 1.8], [20, 12.79, 1.14], [24, 30.52, 1.93], [S ? 18 : 19, 34.17, 1.03], [26, -30.43, 1.28], [20, -34.12, 1.88]], N = [[26, -4.78, 1.48], [15, -1.22, 1.89], [8, 1.08, 1.24], [19, 10.74, 1.51], [21, 12.91, 1.04]], P = E > 0 ? D : N;
      for (let k = 0; k < P.length; k++) {
        if (n === "night" && k % 2 === 0) continue;
        let [M, X, Z] = P[k], j = Ce.length, A = (c.id * 7 + (S ? 3 : 0) + k * 5 + (E < 0 ? 1 : 0)) % j, q = c.id === 12 ? M : ye(M) ? 18 + (c.id + k + (S ? 1 : 0)) % 3 : Ce[A], F = ye(q) ? 6.09 : 6.03 + p() * 0.29;
        b(q, E * F, X + 0.12 * (p() - 0.5), E * (Z + 0.24 * (p() - 0.5)), 0, 0, true);
      }
    }
    let R = n === "night" ? [0, 45] : [-66, -37, -7, 12, 48, 66];
    for (let S of R) {
      let D = O(i1);
      for (let N = 0; N < 14; N++) {
        let P = 2.6 + p() * 5.3;
        if (b(D, E * u(), S - P / 2 + (p() - 0.5) * 13, 0, P)) break;
      }
    }
    let y = L.map((S) => [S, p() - (ne(S) < 12 ? 0.25 : 0)]).sort((S, D) => S[1] - D[1]);
    for (let S = 0; x.length - w < v && S < 200; S++) {
      let D = y[S % y.length]?.[0] ?? 0, N = S < 2 * y.length ? D + (p() < 0.5 ? -1 : 1) * (1.48 + p() * 0.84) : (p() - 0.5) * 165, P = E * (6.05 + p() * 0.35), k = E * (1.03 + p() * 1.04);
      b(O(Ce), P, N, k) && p() < 0.24 && x.length - w < v && b(O(Ce), E * u(), N + (p() - 0.5) * 0.47, k + 0.2);
    }
  }
  return { actors: x, occupied: m };
}
function nt(e) {
  let t = [], n = [], c = [], s = [], l = [], i = a1(112), o = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
  function d(f, g, b, E, w) {
    let v = o;
    t.push(v[0] * f + v[3] * g + v[6] * b + v[9], v[1] * f + v[4] * g + v[7] * b + v[10], v[2] * f + v[5] * g + v[8] * b + v[11]), n.push(E), c.push(w * (0.957 + i() * 0.083));
  }
  function r(f, g) {
    let b = o, E = [];
    for (let w = 0; w < 12; w += 3) for (let v = 0; v < 3; v++) E.push(b[v] * f[w] + b[v + 3] * f[w + 1] + b[v + 6] * f[w + 2] + (w === 9 ? b[v + 9] : 0));
    o = E, g(), o = b;
  }
  function u(f, g, b, E, w, v) {
    let R = _(E), y = W(E), S = _(w), D = W(w);
    r([S, 0, -D, D * y, R, S * y, D * R, -y, S * R, f, g, b], v);
  }
  function h(f, g) {
    let b = n.length;
    g(), l.push({ name: f, from: b, to: n.length });
  }
  function p(f, g, b, E, w) {
    let v = n.length;
    for (let R = 0; R < g.length; ++R) {
      let [y, S, D, N = 1, P = 0, k = 0, M = f] = g[R], X = g[oe(0, R - 1)], Z = g[se(g.length - 1, R + 1)], j = (X[1] - Z[1]) / Ge(X[1] - Z[1], Z[0] - X[0], 5e-3);
      for (let A = 0; A < b; A++) {
        let q = A * de / b, F = W(q), C = _(q), G = o, I = e ? (0.39 * (G[0] * F + G[3] * j + G[6] * C) + 0.82 * (G[1] * F + G[4] * j + G[7] * C) + 0.33 * (G[2] * F + G[5] * j + G[8] * C)) / Math.sqrt(1 + j * j) : F * 0.39 + C * 0.33 + j * 0.82, U = N * oe(0.21, 0.63 + I * 0.45 + oe(0, I) * 0.22 + 0.13 * C * C), T = E?.(R, F, C), K = k + F * S + (T?.[0] || 0), V = y + (T?.[1] || 0), Y = P + C * D + (T?.[2] || 0);
        if (d(K, V, Y, M, w ? U * w(K, V, Y, F, C, q, R) : U), R) {
          let Q = v + (R - 1) * b + A, H = v + (R - 1) * b + (A + 1) % b;
          s.push(Q, H, Q + b, H, H + b, Q + b);
        }
      }
    }
  }
  function O(f, g, b, E, w, v, R, y = 6, S = 1) {
    let D = oe(3, We(y / 2)), N = [];
    for (let P = 0; P <= D; P++) {
      let k = Se * P / D, M = W(k);
      N.push([b - v * _(k), w * M, R * M, S, E, g]);
    }
    p(f, N, y);
  }
  function x(f, g, b) {
    let E = g[0] - f[0], w = g[1] - f[1], v = g[2] - f[2], R = Ge(E, w, v), y = E / R, S = w / R, D = v / R, N = Ge(y, S), P = N ? S / N : 1, k = N ? -y / N : 0;
    r([P, k, 0, y, S, D, k * D, -P * D, P * S - k * y, ...f], () => b(R));
  }
  function m(f, g, b, E, w = E, v = 5, R = 1) {
    x(g, b, (y) => p(f, [[0, E, E, R * 0.92], [y, w, w, R]], v));
  }
  function L(f, g, b, E, w, v, R, y = 1) {
    let S = n.length;
    for (let D of J) for (let N of J) for (let P of J) d(g + P * w / 2, b + N * v / 2, E + D * R / 2, f, y * (0.87 + 0.13 * N + 0.04 * P));
    for (let [D, N, P, k] of [[4, 5, 6, 7], [1, 0, 3, 2], [0, 4, 2, 6], [5, 1, 7, 3], [6, 7, 2, 3], [0, 1, 4, 5]]) s.push(S + D, S + N, S + P, S + P, S + N, S + k);
  }
  function a(f, g, b = 6) {
    let E = n.length;
    for (let w = 0; w < g.length; w++) {
      let [v, R, y, S, D, N = 1] = g[w], P = g[oe(w - 1, 0)], k = g[se(w + 1, g.length - 1)], M = k[1] - P[1], X = k[2] - P[2], Z = Ge(M, X), j = -X / Z, A = M / Z;
      for (let q = 0; q < b; q++) {
        let F = q * de / b, C = D * _(F);
        if (d(v + S * W(F), R + C * j, y + C * A, f, N * (0.78 + 0.19 * _(F) * (j + A) + 0.16 * W(F))), w) {
          let G = E + (w - 1) * b + q, I = E + (w - 1) * b + (q + 1) % b;
          s.push(G, I, G + b, I, I + b, G + b);
        }
      }
    }
  }
  return { rotate: u, part: h, loft: p, ball: O, limb: x, link: m, box: L, ribbon: a, done: () => ({ groups: l, xyz: new Float32Array(t), color: new Uint8Array(n), light: new Float32Array(c), ix: new Uint16Array(s) }) };
}
function it(e, t, n, c) {
  let { loft: s, ball: l, rotate: i, link: o, box: d, ribbon: r } = e, u = c === 2, h = n.includes("mask"), p = n.includes("cap"), O = t === "crop" || t === "silver", x = t === "bob" || Ke(t) && t !== "braid";
  if (!c) {
    s(0, [[-0.108, 0.04, 0.05, 0.58, 0.04], [-0.046, 0.09, 0.104, 1, 0.015], [0.063, 0.096, 0.107]], 5), s(1, [[-0.085, 0.095, 0.074, 0.8, -0.05], [0.081, 0.108, 0.12], [0.141, 0.045, 0.05]], 5);
    return;
  }
  if (s(0, u ? [[-0.108, 4e-3, 9e-3, 0.58, 0.072], [-0.1, 0.038, 0.046, 0.72, 0.054], [-0.083, 0.058, 0.064, 0.91, 0.037], [-0.061, 0.074, 0.084, 0.96, 0.022], [-0.048, 0.08, 0.09, 0.91, 0.019], [-0.034, 0.085, 0.096, 0.96, 0.014], [-0.018, 0.089, 0.099, 1.01, 9e-3], [-0.01, 0.088, 0.098, 0.97, 8e-3], [1e-3, 0.087, 0.097, 0.96, 8e-3], [0.013, 0.088, 0.098, 0.99, 8e-3], [0.022, 0.089, 0.1, 1, 6e-3], [0.042, 0.09, 0.104, 1, 3e-3], [0.06, 0.089, 0.106, 1, -2e-3], [0.104, 0.069, 0.079, 0.85, -2e-3], [0.122, 0.014, 0.028, 0.76]] : [[-0.108, 0.032, 0.048, 0.69, 0.051], [-0.035, 0.089, 0.099, 0.94, 0.012], [0.051, 0.092, 0.105], [0.119, 0.053, 0.067]], u ? 26 : 8, null, u ? (a, f, g, b, E) => {
    if (E < 0.15) return 0.86;
    let w = $(ne(a), 0.034, 0.023) * $(f, 5e-3, 0.012), v = $(a, -0.015, 0.013) * $(f, -0.025, 0.025), R = $(ne(a), 0.048, 0.025) * $(f, -0.023, 0.019), y = $(f, 0.062 - 0.02 * b, 0.028);
    return 1 + 0.13 * R - 0.37 * w - 0.32 * v - 0.27 * y - 0.18 * $(f, -0.084, 0.013);
  } : null), u) {
    s(0, [[-0.045, 8e-3, 4e-3, 0.55, 0.109], [-0.039, 0.016, 0.011, 0.79, 0.114], [-0.034, 0.015, 0.016, 1, 0.115], [-0.029, 0.011, 0.015, 1.16, 0.113], [-0.011, 9e-3, 0.011, 1.05, 0.105], [0.016, 6e-3, 6e-3, 0.87, 0.101]], 10);
    for (let a of J) {
      let f = a * 0.034;
      if (l(0, 0.087 * a, -0.012, -4e-3, 0.015, 0.03, 0.017, 6, 0.85), l(13, 0.093 * a, -0.013, 5e-3, 8e-3, 0.018, 0.011, 5, 0.83), !O && !h && l(9, 0.094 * a, -0.042, 3e-3, 5e-3, 7e-3, 4e-3, 5, 1.45), i(f, -3e-3, 0.097, 0, 0.405 * a, () => {
        l(7, 0, 0, 1e-3, 0.016, 54e-4, 4e-3, 7, 0.88), l(13, 0, 0, 4e-3, 58e-4, 5e-3, 34e-4, 7, 0.6), l(8, 0, 0, 5e-3, 37e-4, 45e-4, 3e-3, 6, 0.64), l(7, 12e-4, 16e-4, 8e-3, 12e-4, 12e-4, 12e-4, 4, 1.6), o(1, [-0.015 * a, -1e-3, 3e-3], [0, 5e-3, 4e-3], 11e-4, 18e-4, 4, 0.67), o(1, [0, 5e-3, 4e-3], [0.017 * a, 1e-3, 2e-3], 18e-4, 14e-4, 4, 0.67), o(13, [1e-3, -5e-3, 4e-3], [0.014 * a, -3e-3, 1e-3], 8e-4, 7e-4, 4, 0.93), o(1, [-0.017 * a, 0.016, 4e-3], [6e-3 * a, 0.02, 4e-3], 22e-4, 33e-4, 5, 0.87), o(1, [6e-3 * a, 0.02, 4e-3], [0.024 * a, 0.015, 1e-3], 33e-4, 8e-4, 5, 0.87);
      }), h || (l(13, 8e-3 * a, -0.04, 0.122, 33e-4, 15e-4, 26e-4, 4, 0.57), o(10, [0, -0.061, 0.108], [6e-3 * a, -0.06, 0.108], 2e-3, 26e-4, 5), o(10, [6e-3 * a, -0.06, 0.108], [0.019 * a, -0.06, 0.102], 26e-4, 11e-4, 5), o(13, [0, -0.063, 0.109], [0.019 * a, -0.06, 0.102], 1e-3, 7e-4, 4, 0.75), o(10, [0, -0.066, 0.107], [0.018 * a, -0.061, 0.101], 23e-4, 14e-4, 5, 1.36)), n.includes("glasses")) {
        let g = (b) => [f + 0.026 * _(b), -6e-3 + 0.018 * W(b), 0.119 - 4e-3 * a * _(b)];
        for (let b = 0; b < 12; b++) o(8, g(b * de / 12), g((b + 1) * de / 12), 2e-3, 2e-3, 4);
        o(8, [a * 0.06, -2e-3, 0.115], [a * 0.095, 2e-3, 6e-3], 22e-4, 22e-4, 4);
      }
    }
    n.includes("glasses") && o(8, [-9e-3, -4e-3, 0.122], [9e-3, -4e-3, 0.122], 2e-3, 2e-3, 5);
  } else {
    for (let a of J) o(1, [0.019 * a, 2e-3, 0.106], [0.048 * a, 3e-3, 0.093], 4e-3, 3e-3, 4, 0.74);
    h || o(10, [-0.017, -0.06, 0.102], [0.017, -0.06, 0.102], 3e-3, 3e-3, 4);
  }
  if (h && (s(11, [[-0.109, 0.04, 0.042, 0.64, 0.061], [-0.088, 0.069, 0.056, 0.94, 0.063], [-0.058, 0.082, 0.06, 1, 0.07], [-0.04, 0.081, 0.061, 1, u ? 0.077 : 0.072], [-0.027, 0.076, 0.057, 0.98, u ? 0.077 : 0.07]], u ? 12 : 7), u)) for (let a of J) {
    o(7, [a * 0.069, -0.029, 0.094], [a * 0.099, 5e-3, 0], 23e-4, 23e-4, 4), o(7, [a * 0.061, -0.091, 0.079], [a * 0.096, -0.028, 0], 23e-4, 23e-4, 4);
    for (let f of [-0.052, -0.069]) {
      let g = f === -0.052 ? 0.135 : 0.129;
      o(11, [0, f, g], [a * 0.036, f - 4e-3, g - 8e-3], 15e-4, 15e-4, 4, 0.72), o(11, [a * 0.036, f - 4e-3, g - 8e-3], [a * 0.067, f - 8e-3, g - 0.032], 15e-4, 1e-3, 4, 0.72);
    }
  }
  let m = x ? -0.194 : O ? -0.061 : -0.074, L = [[m, 0.086, 0.101, 0.65, -9e-3], [-6e-3, 0.101, 0.116, 0.94, -9e-3], [0.045, 0.106, 0.118, 1, -8e-3], [0.087, 0.098, 0.113, 1.08, -5e-3], [0.119, 0.078, 0.089, 1.11, -2e-3], [0.139, 0.04, 0.051, 0.98], [0.144, 1e-3, 1e-3, 0.87]];
  if (u && L.splice(1, 0, [-0.027, 0.094, 0.107, 0.82, -8e-3]), s(1, L, u ? 40 : 8, (a, f, g) => {
    let b = be((g - 0.055) / 0.68);
    if (u) {
      let E = oe(0, -g), w = 1 - E, v = x ? -0.179 + 0.038 * E - 0.014 * f - 0.012 * _(9 * f) : -0.037 - 0.046 * E + 6e-3 * W(7 * f) - 3e-3 * _(15 * f) + (O ? 0.011 : 0);
      return a === 0 ? [f * (x ? 0.011 : -0.012), v - m + (0.054 - v) * b, 0.011 * g + E * (x ? 9e-3 : 0.043)] : a === 1 ? [x ? 0.011 * f : 0, (x ? -0.073 + 6e-3 * _(19 * f) : -0.013 * E + 0.012 * w) * (1 - b) + 0.09 * b, 9e-3 * E] : a === 2 ? [x ? 9e-3 * f : 0, 0.074 * b, 2e-3 * g] : a === 3 ? [3e-3 * f * 0.5, 0.035 * b, 0] : a === L.length - 1 ? [0.014, 0, 0] : a >= 4 ? [5e-3 * f * g + 0.011 * ((a - 4) / 2) ** 2, 3e-3 * f, 2e-3 * _(6 * f)] : void 0;
    }
    if (a === 0) return [x ? 0.016 * f : 0, (0.061 - m) * b, 0.01 * g];
    if (a === 1) return [0, 0.077 * b, 2e-3 * g];
    if (a === 2) return [0, 0.034 * b, 0];
  }, u ? (a, f, g, b, E, w) => {
    let v = 0.78 + 0.11 * _(17 * w + f * 11) + 0.092 * W(7 * w - f * 7), R = $(f, 0.064 + 0.018 * b, 0.033);
    return v * (0.96 + 0.52 * R) + 0.12 * R;
  } : null), (t === "tail" || t === "bun") && (l(1, 0, 0.059, -0.117, 0.058, 0.062, 0.055, u ? 9 : 5), t === "tail" && i(0, 0.032, -0.145, 0.2, 0, () => {
    s(1, [[-0.23, 0.034, 0.019, 0.67, 0, 0.022], [-0.17, 0.043, 0.04, 0.86], [-0.087, 0.048, 0.044, 1], [0, 0.028, 0.026, 0.84]], u ? 9 : 5), l(6, 0, 0, 0, 0.035, 0.015, 0.035, 6);
  })), u && !p) {
    for (let a = -6; a <= 6; a++) {
      let f = a / 6, g = O ? 0.052 + 9e-3 * W(a * 1.43) : 0.041 + 0.021 * _(1.9 * f - 0.31) - 0.012 * f * f, b = O ? -6e-3 : 0.022 * (1 - 0.8 * f * f), E = 0.109 - 0.054 * f * f - 7e-3 * f ** 4, w = f * 0.079;
      s(1, [[g, 1e-3, 1e-3, 0.78, E, w - 5e-3], [g + 0.012, 9e-3, 8e-3, 0.91, E - 2e-3, w], [0.086, 0.015, 0.014, 1.27 + 0.22 * W(a * 2), E - 0.011, w * 0.95 + b / 2], [0.103, 0.011, 9e-3, 1.18, E - 0.034, w * 0.74 + b], [0.117, 2e-3, 4e-3, 1.01, E - 0.057, w * 0.68 + b]], 5);
    }
    if (!x && t !== "tail") for (let a = -3; a <= 3; a++) {
      let f = a / 3, g = f * 0.069;
      r(1, [[g + 3e-3, 0.059, -0.12 + 0.029 * f * f, 9e-3, 3e-3, 1.12], [g, 4e-3, -0.124 + 0.033 * f * f, 6e-3, 3e-3, 0.78], [g - 3e-3, -0.031, -0.112 + 0.031 * f * f, 6e-3, 4e-3, 0.88], [g * 0.87, -0.072 + 0.013 * f * f + 6e-3 * W(13 * f), -0.073 + 0.023 * f * f, 1e-3, 2e-3, 0.83]], 4);
    }
    for (let a of J) if (o(1, [0.078 * a, 0.061, 0.05], [0.089 * a, -0.015, 0.033], 0.021, 4e-3, 6, 0.9), x) for (let f = 0; f < 3; f++) {
      let g = 0.042 - 0.017 * f;
      r(1, [[0.073 * a, 0.084, g + 0.013, 8e-3, 5e-3], [0.095 * a, 0.037, g, 9e-3, 0.012, 1.2], [0.098 * a, -0.023, g - 3e-3, 7e-3, 0.012, 0.87], [0.108 * a, -0.102, g - 3e-3, 0.011, 0.022, 1.18], [0.092 * a, -0.165 - 0.018 * f, g - 0.033 + 0.013 * a, 2e-3, 3e-3, 0.84]], 5);
    }
  }
  p && (s(5, [[0.057, 0.109, 0.129, 0.8], [0.094, 0.108, 0.129, 1], [0.147, 0.063, 0.078, 1], [0.16, 1e-3, 1e-3, 0.94]], u ? 14 : 7), l(5, 0, 0.067, 0.123, 0.099, 9e-3, 0.074, u ? 10 : 6, 0.86), u && d(7, 0, 0.098, 0.126, 0.038, 0.019, 4e-3, 0.85));
}
function st(e, t, n, c, s) {
  let { loft: l, ribbon: i } = e, o = n === 2, d = c + (s ? 0.071 : 0.019);
  if (t === "braid") {
    let u = [];
    for (let h = 0; h <= (o ? 18 : 5); h++) {
      let p = h / (o ? 18 : 5), O = 0.018 + 0.021 * p;
      u.push([1.115 + 0.481 * p, O * (1 + 0.16 * (h % 2)), O, 0.79 + 0.35 * (h % 2), -0.181 + 0.042 * p * p + d * p ** 3, 0.067 - 0.073 * p + 9e-3 * W(37 * p)]);
    }
    l(1, u, o ? 9 : 5), n && l(6, [[1.15, 0.023, 0.023, 0.8, -0.181, 0.062], [1.174, 0.024, 0.024, 1, -0.18, 0.059]], 7);
    return;
  }
  let r = t === "waves";
  if (l(1, [[r ? 1.058 : 1.012, 0.106, 0.018, 0.73, -0.163], [1.165, 0.131, 0.035, 0.95, -0.166], [1.303, 0.137, 0.041, 1, -0.154], [1.385, 0.132, 0.048, 1.02, -0.125 + c * 0.46], [1.47, 0.113, 0.053, 0.87, -0.085 + c], [1.542, 0.095, 0.052, 0.76, -0.067 + d], [1.596, 0.067, 0.038, 0.75, -0.063 + d]], o ? 32 : n ? 10 : 5, (u, h, p) => {
    let O = r ? 0.024 * W(u * 2.6 + h) : 7e-3 * W(u + h);
    return [O, 9e-3 * W(h * 13 + u * 0.5) + (u === 0 ? 0.052 * h * h : 0), 0.047 * h * h + 8e-3 * W(16 * h + u * 0.3) + O * h];
  }, o ? (u, h, p, O, x, m) => 0.87 + 0.12 * _(9 * m + 6 * h) + 0.27 * $(h, 1.364 + 0.046 * O, 0.064) : null), n) for (let u of J) {
    let h = r ? 1.148 : 1.107;
    for (let p = 0; p < (o ? 3 : 1); p++) {
      let O = u * (0.096 + 0.015 * p), x = 0.012 * p;
      i(1, [[u * 0.078, 1.59, 0.024 + d, 0.013, 0.017], [O, 1.497, 0.057 + d, 0.018, 0.024, 1.13], [O + u * 0.014, 1.431, 0.099 + c, 0.02, 0.026, 0.87], [O - (r ? 0.018 * u : 0), 1.352, 0.135 + c, 0.019, 0.023, 1.1], [O + (r ? 0.02 * u : 0), 1.264, 0.145 + c * 0.79, 0.019, 0.022, 0.88], [O - 0.018 * u, h + 0.052 + x, 0.137 + c * 0.61, 0.015, 0.014, 1.02], [O - 0.021 * u, h + x, 0.147 + c * 0.53, 1e-3, 3e-3, 0.73]], o ? 5 : 3);
    }
  }
}
function at(e, t) {
  let { loft: n, link: c, box: s, ball: l } = e, i = 0.334, o = -0.027;
  if (!t) {
    s(5, i, 0.286, o, 0.198, 0.49, 0.306), s(9, i, 0.683, o, 0.018, 0.31, 0.057);
    return;
  }
  let d = t === 2;
  n(5, [[0.057, 0.076, 0.124, 0.47, o, i], [0.08, 0.101, 0.153, 0.82, o, i], [0.497, 0.101, 0.153, 1, o, i], [0.532, 0.091, 0.137, 1.11, o, i], [0.545, 0.064, 0.11, 0.9, o, i], [0.547, 0, 0, 0.83, o, i]], d ? 16 : 8, (r, u, h) => [0.019 * u * (1 - ne(u)), 0, 0.038 * h * (1 - ne(h))]);
  for (let r of J) {
    c(9, [i, 0.543, o + r * 0.053], [i, 0.838, o + r * 0.053], 7e-3, 7e-3, d ? 7 : 4), s(8, i, 0.294, o + r * 0.153, 0.012, 0.416, 9e-3);
    for (let u of J) d ? (l(8, i + 0.071 * u, 0.033, o + r * 0.111, 0.018, 0.033, 0.032, 8), l(9, i + 0.079 * u, 0.033, o + r * 0.111, 0.014, 0.015, 0.015, 5), s(8, i + 0.071 * u, 0.064, o + r * 0.111, 0.026, 0.06, 0.031)) : s(8, i + 0.067 * u, 0.036, o + r * 0.107, 0.042, 0.072, 0.044);
  }
  if (c(8, [i, 0.839, o - 0.073], [i, 0.839, o + 0.073], 0.014, 0.014, d ? 8 : 4), d) {
    for (let r = -2; r <= 2; r++) s(5, i + 0.097 - 4e-3 * r * r, 0.289, o + r * 0.046, 0.012, 0.366, 0.013, 1.2);
    s(6, i + 0.105, 0.407, o, 6e-3, 0.046, 0.087, 1.1), s(8, i + 0.11, 0.408, o, 4e-3, 6e-3, 0.044), s(8, i, 0.535, o, 0.069, 0.028, 0.189);
  }
}
function ot(e, t, n, c, s, l) {
  let { loft: i, link: o, ball: d } = e, [r, u, h] = t, p = c ? 0.026 : 0.029, O = l ? 0.033 : c ? 0.045 : 0.041;
  i(0, [[u - O, 0.014, 0.021, 0.76, h, r - 4e-3 * n], [u - O * 0.53, p, 0.032, 0.98, h, r], [u, p, 0.036, 0.96, h, r], [u + O * 0.72, 0.024, 0.031, 0.99, h - 2e-3, r + 2e-3 * n], [u + O, 6e-3, 0.014, 0.91, h, r]], 10);
  for (let L = 0; L < 4; L++) {
    let a = (L - 1.5) * 0.015, f = [0.8, 0.96, 1, 0.88][L], g = c ? [r, u + a, h + 0.017] : s ? [r, u + a, h + 0.01] : [r + 8e-3 * n, u - 0.018, h + a], b = c ? [r - 0.021 * n, u + a + 4e-3, h + 0.024] : s ? [r - 0.031 * n, u + a - 8e-3, h + 0.028 * n] : l ? [r - 0.011 * n, u - 0.032, h + a] : [r + 6e-3 * n, u - 0.052 * f, h + a + 4e-3], E = c ? [r - 0.038 * n, u + a + 8e-3, h + 0.016 - 5e-3 * L] : s ? [r - 0.062 * n * f, u + a - 0.014, h + 0.033 * n] : l ? [r - 0.028 * n, u + 1e-3, h + a] : [r - 8e-3 * n, u - 0.079 * f, h + a + 9e-3];
    o(0, g, b, 9e-3, 8e-3, 6, 0.96), d(0, ...b, 8e-3, 8e-3, 8e-3, 4, 0.92), o(0, b, E, 8e-3, 6e-3, 6, 0.88), d(0, ...E, 6e-3, 6e-3, 6e-3, 4, 0.99);
  }
  let x = [r - 0.022 * n, u + 9e-3, h + (c ? -0.012 : 0.022)], m = [r - 0.031 * n, u + (c ? 0.039 : -0.019), h + (c ? -0.021 : 0.035)];
  o(0, [r - 7e-3 * n, u, h], x, 0.017, 0.013, 6, 0.92), o(0, x, m, 0.013, 9e-3, 6), d(0, ...m, 9e-3, 9e-3, 9e-3, 5);
}
function rt(e, t) {
  let [n, c, s, l] = we[e], i = t === 2, o = !t, d = nt(i), { loft: r, link: u, limb: h, box: p, part: O, rotate: x, ball: m, ribbon: L } = d, a = i ? 10 : o ? 4 : 6, f = s === "phone", g = s === "walk", b = s === "fold", E = l.includes("bag"), w = n === "hood", v = n === "coat", R = ["polo", "tee", "stripe"].includes(n), y = f ? 0.052 : g || c === "silver" ? 0.023 : 9e-3, S = l.includes("skirt"), D = g ? 0 : (S ? 0.021 : 0.025 + 9e-3 * (e % 6)) * (e % 2 ? 1 : -1), N = ["tail", "bob", "bun"].includes(c) || Ke(c) ? 0.153 : 0.175;
  function P(k, M, X, Z, j) {
    let A = ne(k), q = j > 0, F = $(M, 1.183, 0.235), C = (1 - 0.38 * $(A, 0.18, 0.036) * F) * (0.98 + 0.06 * W(19 * Z + 8 * M) * _(31 * M + 5 * Z) + 0.033 * _(37 * Z + 11 * M));
    if (C *= 1 - 0.36 * $(k, 0, 0.093) * $(M, 1.42, 0.061), E) if (q) {
      let G = 0.113 + 0.051 * xe((1.38 - M) / 0.33) ** 1.5, I = be((M - 1.017) / 0.102);
      C *= 1 - I * (0.41 * $(A, G, 0.031) + 0.25 * $(A, G, 0.056));
    } else C *= 1 - 0.63 * $(k, 0, 0.159) * $(M, 1.196, 0.227);
    if (q) {
      if (n === "office" && (C *= 1 - 0.34 * $(k, -0.01, 0.036) * $(M, 1.197, 0.25)), (n === "polo" || n === "office" || v) && (C *= 1 - 0.38 * $(A, 0.04 + (M - 1.37) * 0.54, 0.04) * $(M, 1.367, 0.091)), b || f) {
        let G = f ? 1.149 - 0.47 * A : 0.98 + 0.32 * A;
        C *= 1 - 0.44 * $(M, G, 0.078) - 0.1 * $(M, G, 0.14);
      }
      if (f && (C *= 1 - 0.21 * $(k, 0, 0.1) * $(M, 1.18, 0.15)), e === 1 || e === 14) {
        let G = e === 1 ? k : -k;
        C *= 1 - 0.49 * $(G, 0.166, 0.052) * $(M, 1.184, 0.18);
      }
    }
    return C;
  }
  O("torso", () => {
    if (S) {
      let M = e === 17 ? 0.224 : e === 26 ? 0.355 : 0.419, X = [[M, 0.224, 0.186, 0.59], [M + 0.012, 0.229, 0.189, 0.94], [0.583, 0.208, 0.164, 1.04], [0.753, 0.188, 0.143, 0.94], [0.829, 0.18, 0.121, 0.64], [0.93, 0.137, 0.091, 0.47]];
      r(3, o ? [X[0], X[3], X[5]] : X, i ? 44 : o ? 7 : 12, (Z, j, A) => {
        let q = Math.atan2(j, A), F = 0.012 * (1 - Z * 0.148) * W(12 * q + 0.4 * Z);
        return [j * F, 0.011 * W(4 * q) + 4e-3 * W(11 * q), A * F];
      }, i ? (Z, j, A, q, F, C, G) => 0.86 + 0.23 * _(12 * C + 0.4 * G) + 0.09 * _(4 * C) : null);
    } else o || r(3, [[0.767, 0.035, 0.046, 0.43], [0.779, 0.137, 0.08, 0.58], [0.8, 0.155, 0.099, 0.67], [0.847, 0.163, 0.112, 0.48]], a);
    let k = i ? [[0.806, 0.023, 0.023, 0.56], [0.809, 0.191, 0.144, 0.68], [0.826, 0.198, 0.148, 1.05], [0.854, 0.186, 0.143, 0.79], [0.873, 0.195, 0.149, 0.98], [0.904, 0.187, 0.142, 0.88], [0.919, 0.192, 0.148, 1.1], [0.938, 0.186, 0.143, 0.82], [0.979, 0.178, 0.138, 1], [1.034, N, 0.126, 0.92], [1.102, N, 0.131, 0.98], [1.198, 0.187, 0.145, 0.99], [1.257, 0.191, 0.148, 1.03], [1.324, 0.196, 0.136, 0.93], [1.383, 0.193, 0.113, 0.99], [1.414, 0.157, 0.099, 1.11], [1.434, 0.096, 0.083, 0.8], [1.436, 0.038, 0.049, 0.58]] : o ? [[0.804, 0.213, 0.17, 0.8], [1.34, 0.201, 0.156, 1], [1.438, 0.105, 0.071, 0.8]] : [[0.808, 0.19, 0.14, 0.72], [0.888, 0.193, 0.145, 1], [1.05, N, 0.136, 0.93], [1.24, 0.197, 0.15, 1], [1.38, 0.196, 0.113, 0.99], [1.431, 0.081, 0.079, 0.87]];
    for (let M of k) M[4] = (M[0] - 0.818) * y / 0.612;
    if (n === "stripe" && !o) for (let M = 1; M < k.length - 1; ++M) {
      let X = k[M], Z = k[M - 1];
      if (X[0] - Z[0] < 0.039) continue;
      let j = [0.64, 0.77].flatMap((A) => {
        let q = X.map((F, C) => F * A + Z[C] * (1 - A));
        return A < 0.7 ? [q, [...q, 0, 7]] : [[...q, 0, 7], q];
      });
      k.splice(M, 0, ...j), M += 4;
    }
    if (r(2, k, i ? n === "stripe" ? 20 : 26 : o ? 5 : 8, i ? (M, X, Z) => [4e-3 * Z * _(M * 2), 0.014 * X * W(k[M][0] * 11 + Z * 2), 5e-3 * X * W(M * 2)] : null, i ? P : null), r(0, [[1.41, 0.07, 0.074, 0.48, y], [1.5, 0.059, 0.062, 0.73, y + (f ? 0.035 : 0.013)], [1.553, 0.055, 0.057, 0.61, y + (f ? 0.06 : 0.019)]], a), !o) {
      if (r(w ? 2 : 6, [[1.416, 0.098, 0.093, 0.67, y], [1.439, 0.092, 0.093, 1.12, y], [1.44, 0.058, 0.068, 0.7, y]], a), w && m(2, 0, 1.391, y - 0.09, 0.153, 0.086, 0.091, i ? 10 : 5, 0.86), v || n === "office" || n === "polo") {
        for (let M of J) L(6, [[0.072 * M, 1.418, 0.034 + y, 0.018, 0.011], [0.075 * M, 1.449, 0.05 + y, 0.027, 0.012], [0.063 * M, 1.413, 0.104 + y, 0.029, 0.01, 1.24], [0.027 * M, 1.34, 0.139 + y, 0.019, 9e-3], [0, 1.316, 0.136 + y, 7e-3, 6e-3, 0.81]]);
        n === "office" ? L(5, [[0, 1.395, 0.132 + y, 0.021, 0.011], [0, 1.372, 0.149 + y, 0.015, 9e-3, 0.74], [0, 1.265, 0.16 + y * 0.72, 0.022, 9e-3], [0, 1.15, 0.155 + y * 0.62, 0.03, 8e-3], [0, 1.03, 0.149 + y * 0.35, 0.039, 8e-3], [0, 0.991, 0.145 + y * 0.3, 1e-3, 4e-3]]) : v && L(6, [[0, 1.338, 0.146 + y, 7e-3, 7e-3], [0, 1.258, 0.154 + y * 0.78, 7e-3, 7e-3], [0, 1.19, 0.154 + y * 0.64, 7e-3, 7e-3], [0, 1.104, 0.144 + y * 0.46, 7e-3, 7e-3], [0, 1.03, 0.133 + y * 0.35, 7e-3, 7e-3], [0, 0.92, 0.153 + y * 0.2, 7e-3, 7e-3], [0, 0.827, 0.151, 7e-3, 7e-3]], 4);
      }
      if (i) {
        for (let M of J) w && L(7, [[0.057 * M, 1.425, 0.08 + y, 4e-3, 5e-3], [0.056 * M, 1.366, 0.142 + y, 4e-3, 5e-3], [0.051 * M, 1.277, 0.151 + y * 0.8, 4e-3, 4e-3], [0.049 * M, 1.224, 0.156 + y * 0.75, 4e-3, 4e-3]], 4), (v || w) && u(2, [M * 0.138, 1.015, 0.08 + y * 0.4], [M * 0.085, 0.941, 0.134], 9e-3, 6e-3, 5, 0.54);
        if (n === "polo") for (let M = 0; M < 3; M++) m(7, 0, 1.308 - M * 0.03, 0.139 + y, 5e-3, 5e-3, 5e-3, 4);
        n === "tee" && p(6, 0.073, 1.265, 0.138 + y * 0.7, 0.038, 0.047, 8e-3);
      }
    }
    if (E && (r(5, [[0.907, 0.101, 0.063, 0.49, -0.169], [0.948, 0.143, 0.097, 0.87, -0.171], [1.202, 0.148, 0.102, 1, -0.153], [1.31, 0.112, 0.089, 1.12, -0.138], [1.34, 0.044, 0.048, 0.89, -0.125]], o ? 4 : a), !o)) {
      p(5, 0, 1.046, -0.243, 0.231, 0.157, 0.073, 0.93), p(8, 0, 1.116, -0.281, 0.212, 9e-3, 6e-3);
      for (let M of J) L(5, [[M * 0.122, 1.211, -0.163, 0.028, 0.018, 0.79], [M * 0.122, 1.355, -0.113 + y * 0.41, 0.032, 0.016], [M * 0.114, 1.426, -0.054 + y, 0.026, 0.011], [M * 0.109, 1.444, 0.018 + y, 0.025, 0.012, 1.21], [M * 0.106, 1.414, 0.089 + y, 0.023, 0.013], [M * 0.113, 1.363, 0.125 + y, 0.023, 0.013], [M * 0.121, 1.293, 0.135 + y * 0.79, 0.023, 0.013], [M * 0.129, 1.212, 0.129 + y * 0.71, 0.022, 0.014], [M * 0.144, 1.125, 0.098 + y * 0.56, 0.016, 0.012], [M * 0.18, 1.039, 0.036 + y * 0.43, 0.015, 0.012, 0.7], [M * 0.177, 1.009, -0.061, 0.012, 0.012, 0.7], [M * 0.112, 1.02, -0.176, 0.012, 0.012, 0.7]], i ? 6 : 4), i && (p(8, 0.13 * M, 1.218, 0.136 + y * 0.72, 0.047, 0.02, 0.018), u(5, [0.134 * M, 1.173, -0.213], [0.143 * M, 0.959, -0.232], 3e-3, 4e-3, 4, 1.43));
      i && (p(9, 0.07, 1.101, -0.289, 9e-3, 0.029, 5e-3), p(6, 0, 1.221, -0.257, 0.05, 0.032, 4e-3), m(5, 0, 1.335, -0.15, 0.062, 0.034, 0.018, 8));
    }
    Ke(c) && st(d, c, t, y, f), f && x(0, 1.218, 0.282, -0.43, 0, () => {
      if (p(8, 0, 0, 0, 0.078, 0.155, 0.014), i) {
        p(12, 0, 0, -75e-4, 0.071, 0.136, 2e-3, 1.4), p(9, -0.018, 0.05, 8e-3, 0.031, 0.034, 5e-3);
        for (let M of J) m(8, -0.018 + M * 7e-3, 0.05, 0.011, 6e-3, 6e-3, 2e-3, 5);
      }
    });
  }), ye(e) && O("case", () => at(d, t)), O("head", () => x(0, 1.571, y + (f ? 0.068 : 0.022), f ? i ? 0.41 : 0.49 : 0.04, f ? 0 : 0.12 * W(e * 3), () => it(d, c, l, t)));
  for (let k of J) {
    let M = [k * 0.18, 1.369, y], X = (e === 3 || l.includes("tote")) && k < 0, Z = e === 1 && k > 0 || e === 14 && k < 0, j = ye(e) && k > 0, A = j ? [0.27, 1.084, -0.063] : f ? [k * 0.201, 1.107, 0.103] : b ? [k * 0.205, 1.103, 0.052] : Z ? [k * 0.215, 1.111, 0.112] : [k * 0.224, 1.087, -0.047], q = j ? [0.334, 0.842, -0.027] : f ? [k * 0.046, 1.188, 0.288] : b ? [k * 0.03, 1.021 + k * 0.019, 0.184] : Z ? [k * 0.137, 1.28, 0.151 + y] : X ? [-0.248, 0.844, 0.019] : [k * 0.231, 0.843, 0.056 + k * D];
    O("arm" + k, () => {
      if (i) {
        let G = R ? M.map((I, U) => I * 0.32 + A[U] * 0.68) : A;
        h(M, G, (I) => {
          r(2, [[-0.059, 0, 0, 0.94], [-0.056, 0.019, 0.026, 0.91], [-0.043, 0.049, 0.052, 1], [-0.016, 0.066, 0.069, 1.08], [8e-3, 0.071, 0.072, 1], [0.035, 0.071, 0.073, 0.97], [I * 0.46, 0.066, 0.066, 0.92], [I * 0.63, 0.063, 0.065, 0.93], [I * 0.72, 0.061, 0.062, 0.77], [I * 0.86, 0.064, 0.064, 1], [I * 0.91, 0.06, 0.06, 0.72], [I, 0.058, 0.057, 0.92]], 14, (U, T, K) => [U < 4 ? 0.012 * k * (4 - U) / 4 : 0, 4e-3 * W(2.4 * T + U * 0.3), 2e-3 * _(4 * K + U)], (U, T, K, V, Y) => 1 - 0.32 * oe(0, V * k) * be((T - 0.028) / 0.067));
        }), R && (u(0, G, A, 0.051, 0.046, a), h(G, A, (I) => r(2, [[-7e-3, 0.059, 0.059, 0.89], [I * 0.08, 0.06, 0.06, 0.95], [I * 0.11, 0.055, 0.055, 0.64], [I * 0.11, 0.044, 0.044, 0.56]], 14)));
      } else if (o) u(2, [M[0] * 0.8, 1.411, M[2]], M, 0.044, 0.069, 4), u(2, M, A.map((G, I) => G + 0.11 * (G - M[I])), 0.069, 0.054, a);
      else if (R) {
        m(2, ...M, 0.067, 0.059, 0.071, a, 0.96);
        let G = M.map((I, U) => I * 0.32 + A[U] * 0.68);
        u(2, M, G, 0.066, 0.061, a), u(0, G, A, 0.051, 0.046, a);
      } else m(2, ...M, 0.067, 0.059, 0.071, a, 0.96), u(2, M, A, 0.069, 0.054, a);
      let C = R ? 0 : 2;
      if (i) {
        let G = R ? 0.05 : 0.058;
        m(C, ...A, G, G, G, 12, 0.88);
      } else o || m(C, ...A, 0.052, 0.05, 0.05, a, 0.88);
      if (h(A, q, (G) => {
        let I = R ? [[0, 0.048, 0.048, 0.86], [G * 0.2, 0.05, 0.05, 0.93], [G * 0.32, 0.048, 0.047, 1], [G * 0.52, 0.043, 0.042, 0.99], [G * 0.78, 0.033, 0.034, 0.94], [G * 0.9, 0.031, 0.032, 0.89], [G, 0.026, 0.028, 0.85]] : [[0, 0.056, 0.058, 0.81], [G * 0.19, 0.056, 0.059, 0.94], [G * 0.29, 0.061, 0.06, 1.02], [G * 0.39, 0.048, 0.051, 0.77], [G * 0.58, 0.05, 0.048, 1], [G * 0.71, 0.043, 0.046, 0.83], [G * 0.81, 0.045, 0.045, 0.96], [G * 0.84, 0.039, 0.041, 0.72], [G * 0.91, 0.038, 0.041, 0.92], [G, 0.028, 0.031, 0.79]];
        r(C, i ? I : [[0, 0.052, 0.052, 0.86], [G, 0.034, 0.034, 0.98]], i ? 12 : a), i && (k === 1 || !R) && (r(R ? 8 : 2, [[G - 0.059, 0.044, 0.044, 0.76], [G - 0.033, 0.042, 0.043, 0.9]], 8), R && m(9, 0.042, G - 0.046, 0, 6e-3, 0.016, 0.016, 6));
      }), o ? u(0, q, [q[0], q[1] - 0.066, q[2] + 0.013], 0.039, 0.023, 4) : i ? ot(d, q, k, f || Z, b, j || X) : m(0, ...q, 0.033, 0.057, 0.039, a, 0.95), X) if (p(5, -0.252, 0.495, 0.012, 0.09, 0.329, 0.246), o) u(5, [-0.25, 0.644, 0.014], [-0.25, 0.829, 0.014], 0.015, 0.015, 4);
      else {
        p(6, -0.252, 0.633, 0.012, 0.093, 0.039, 0.249), p(6, -0.298, 0.49, 0.012, 4e-3, 0.082, 0.115);
        for (let G of J) u(5, [-0.252, 0.647, 0.012 + G * 0.098], [-0.249, 0.827, 0.012 + G * 0.029], 9e-3, 9e-3, 5), u(5, [-0.249, 0.827, 0.012 + G * 0.029], [-0.249, 0.838, 0.012], 9e-3, 9e-3, 5);
      }
    });
    let F = k * 0.092;
    S || O("thigh" + k, () => {
      o || m(3, F, ue, D * k * 0.48, 0.069, 0.072, 0.072, i ? 8 : 5, 0.86), r(3, o ? [[ue - 0.046, 0.076, 0.076, 0.87, D * k * 0.48, F], [ce, 0.081, 0.077, 0.9, 0, F * 0.94]] : [[ue - 0.042, 0.067, 0.074, 0.77, D * k * 0.48, F], [ue + 0.027, 0.073, 0.081, 0.96, D * k * 0.47, F], [0.618, 0.08, 0.085, 1, D * k * 0.3, F], [0.777, 0.086, 0.099, 0.86, 0, F * 0.96], [ce, 0.073, 0.074, 0.53, 0, F * 0.9]], a);
    }), O("calf" + k, () => {
      let C = (G, I, U) => [G, I, I * 1.08, U, D * k * (1.1 - G * 1.3), F];
      if (S) {
        r(e === 16 ? 8 : 0, o ? [C(0.078, 0.036, 0.74), C(0.485, 0.061, 0.79)] : [C(0.074, 0.037, 0.73), C(0.15, 0.04, 0.94), C(0.296, 0.059, 0.96), C(0.362, 0.061, 0.91), C(0.48, 0.054, 0.56)], a), i && r(7, [C(0.083, 0.042, 0.58), C(0.139, 0.043, 0.94), C(0.147, 0.045, 0.78)], a);
        return;
      }
      r(3, i ? [C(0.079, 0.058, 0.66), C(0.1, 0.065, 0.96), C(0.124, 0.061, 0.76), C(0.139, 0.066, 1.1), C(0.167, 0.061, 0.86), C(0.33, 0.069, 1), C(0.417, 0.068, 0.84), C(0.463, 0.073, 1), C(0.495, 0.067, 0.82)] : [C(0.079, 0.061, 0.76), C(ue + 0.035, 0.073, 0.92)], a);
    }), O("shoe" + k, () => x(F, 0, D * k, 0, k * (g ? 0.042 : 0.134), () => {
      if (i) {
        r(7, [[0, 0.054, 0.122, 0.26, 0.046, 0, 8], [7e-3, 0.06, 0.13, 0.54, 0.048, 0, 8], [9e-3, 0.061, 0.132, 0.56, 0.048], [0.021, 0.062, 0.132, 0.91, 0.048], [0.025, 0.059, 0.13, 0.67, 0.048]], a), r(4, [[0.024, 0.06, 0.131, 0.65, 0.048], [0.039, 0.061, 0.129, 0.89, 0.048], [0.051, 0.059, 0.127, 0.98, 0.046], [0.063, 0.058, 0.109, 1.05, 0.039], [0.079, 0.053, 0.079, 0.92, 0.024], [0.104, 0.048, 0.057, 0.68], [0.107, 4e-3, 4e-3, 0.58]], a, null, (C, G, I) => 1 - 0.43 * $(G, 0.098, 0.022) * $(I, 0, 0.07));
        for (let C = 0; C < 3; C++) {
          let G = 0.072 + 9e-3 * C, I = 0.116 - 0.018 * C;
          u(7, [-0.027, G, I], [0, G + 5e-3, I + 9e-3], 25e-4, 25e-4, 4), u(7, [0, G + 5e-3, I + 9e-3], [0.027, G, I], 25e-4, 25e-4, 4);
        }
      } else o || r(7, [[0, 0.055, 0.124, 0.43, 0.048], [0.024, 0.061, 0.132, 0.96, 0.048]], a), r(4, [[o ? 0 : 0.021, 0.06, 0.132, 0.63, 0.048], [0.062, 0.06, 0.118, 1, 0.042], [0.103, 0.047, 0.057, 0.78], [0.107, 4e-3, 4e-3, 0.64]], a);
    }));
  }
  return d.done();
}
var D1 = [[], [], []];
function s1(e, t) {
  return D1[t][e] ??= rt(e, t);
}
function* $e(e = false) {
  for (let t = 0; t <= (e ? 1 : 2); t++) {
    let n = 0;
    for (let c = 0; c < we.length; ++c) D1[t][c] || (s1(c, t), ++n >= [5, 2, 1][t] && (n = 0, yield));
    n && (yield);
  }
}
function lt(e, t, n, c) {
  if (e.cx = e.x, e.cz = e.z, e.angle = e.yaw, e.step = 0, e.strength = 0, e.turn = 0, e.flow) {
    let s = xe((c - (2.16 + e.time * 0.2)) / 2.83);
    if (e.flow > 0 && s === 1 || e.flow < 0 && s === 0) return false;
    let l = e.flow > 0 ? s : 1 - s;
    if (l > 0.45 && n < 0.64) return false;
    e.cx += l * (8.5 - e.x), e.step = s * 4, e.strength = be(se(s, 1 - s) * 11), e.stride = (8.5 - e.x) / 4;
  } else if (e.travel) {
    let s = e.travel / e.speed, l = s + 0.98, i = ((t + e.time * l * 2) % (2 * l) + 2 * l) % (2 * l), o = i >= l, d = i % l, r = se(1, d / s), u = Math.ceil(e.travel / 0.826);
    e.turn = be((d - s) / 0.98), e.cz += e.travel * (o ? 1 - r : r), e.angle = Se * ((o ? 1 : 0) + e.turn), e.step = r * u, e.stride = e.travel / u, e.strength = be(se(r, 1 - r) * u * 4);
  }
  return true;
}
function ct(e, t, n, c) {
  let { xyz: s, groups: l } = e.body, { width: i, height: o, step: d, strength: r } = e, u = e.travel || e.flow, h = e.offset * 3, p = _(e.angle), O = W(e.angle), x = (t + e.time * 8) * (1.1 + 0.4 * e.time), m = 0, L = u ? 0.017 * r * W(de * d) : 6e-3 * W(x);
  if (u) {
    for (let a of J) {
      let f = e.legs[a + 1], g = (d + (a === 1 ? 0.5 : 0)) % 1, b = 2 * g - 1;
      f.z = r * (e.stride / (4 * i) * (b <= 0 ? 1 - 4 * g : 4 * be(b) - 2 * b - 1) - 0.051), f.lift = e.turn > 0 && e.turn < 1 ? 0.044 * W(Se * xe(2 * e.turn - (a > 0 ? 1 : 0))) ** 2 : b > 0 ? 0.072 * r * W(Se * b) ** 2 : 0;
      let E = ce - n1;
      m = se(m, Math.sqrt(E * E - f.z * f.z) + f.lift - E - 6e-3 * r);
    }
    for (let a of J) {
      let f = e.legs[a + 1], g = ce + m - n1 - f.lift, b = f.z, E = Math.atan2(-b, g), w = Math.acos(xe(Ge(g, b) / (ce - n1)));
      f.upper = E - w, f.lower = E + w, f.yk = ce + m - (ce - ue) * _(f.upper), f.zk = -(ce - ue) * W(f.upper);
    }
  }
  for (let a of l) {
    let { name: f, from: g, to: b } = a, E = f === "head", w = f === "torso", v = f.startsWith("thigh"), R = f.endsWith("-1") ? -1 : 1, y = e.legs[R + 1], S = e.angle, D = 0, N = 0, P = m, k = 0, M = L;
    if (f === "case") M = 0;
    else if (E) {
      let q = we[e.type][2] === "phone" ? 0.038 : 0.225;
      S += q * W(0.77 * x) * (0.7 + 0.3 * _(x * 0.45)), N = 1.552, P += N, D = 0.031 * W(x * 0.81) + (u ? 0 : 0.016);
    } else !w && f.startsWith("arm") ? u && (N = 1.37, P += N, D = R * 0.276 * r * _(de * d)) : w || (M = 0, u ? v ? (N = ce, P = ce + m, D = y.upper) : f.startsWith("calf") ? (N = ue, P = y.yk, k = y.zk, D = y.lower) : (P = y.lift, k = y.z) : P = 0);
    let X = E ? _(S) : p, Z = E ? W(S) : O, j = _(D), A = W(D);
    for (let q = g * 3; q < b * 3; q += 3) {
      let F = (s[q] + M) * i, C = s[q + 1] - N, G = s[q + 2], I = u && v ? xe(-C / 0.116) : 1, U = (k + G + I * (C * A + G * (j - 1))) * i;
      c[h + q] = e.px + F * X + U * Z, c[h + q + 1] = e.py + o * (P + C + I * (C * (j - 1) - G * A)), c[h + q + 2] = e.pz - F * Z + U * X;
    }
  }
}
function dt(e, t, n) {
  let s = new Uint8Array(9216);
  for (let a = 0; a < 48; a++) for (let f = 0; f < 48; f++) {
    let g = ((2 * f + 1) / 48 - 1) ** 2 + ((2 * a + 1) / 48 - 1) ** 2, b = 4 * (f + a * 48);
    s[b] = s[b + 1] = s[b + 2] = 255, s[b + 3] = Math.round(255 * (1 - xe(g)) ** 1.74);
  }
  let l = new e.DataTexture(s, 48, 48);
  l.magFilter = l.minFilter = e.LinearFilter, l.needsUpdate = true;
  let i = new e.BufferGeometry(), o = new e.MeshBasicMaterial({ color: 1380891, transparent: true, vertexColors: true, map: l, depthWrite: false, toneMapped: false, side: e.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  o.forceSinglePass = true;
  let d = new e.BufferAttribute(new Float32Array(t * 48), 3).setUsage(e.DynamicDrawUsage), r = new e.BufferAttribute(new Uint8Array(t * 64).fill(255), 4, true).setUsage(e.DynamicDrawUsage), u = [], h = [];
  for (let a = 0; a < 4 * t; a++) {
    let f = a * 4;
    h.push(f, f + 2, f + 1, f + 2, f + 3, f + 1), u.push(0, 0, 1, 0, 0, 1, 1, 1);
  }
  i.setAttribute("position", d), i.setAttribute("color", r), i.setAttribute("uv", new e.Float32BufferAttribute(u, 2)), i.setIndex(h);
  let p = new e.Mesh(i, o);
  p.name = "旅客腳底接觸影", p.frustumCulled = false;
  let O = 0;
  function x(a, f) {
    let g = _(a.angle), b = W(a.angle);
    f === 0 && (O = 0);
    for (let E = -1; E <= (ye(a.type) ? 2 : 1); E++) {
      let w = a.legs[E + 1], v = w?.lift || 0, R = we[a.type][3].includes("skirt") ? 0.021 : 0.025 + 9e-3 * (a.type % 6), y = E && !(a.travel || a.flow) ? R * E * (a.type % 2 ? 1 : -1) : w?.z || 0, S = E === 2 ? 186 : E ? (n ? 202 : 228) - v * 1780 : n ? 110 : 129;
      for (let D of J) for (let N of J) {
        let P = a.width * (E === 2 ? 0.334 + N * 0.184 : 0.092 * E + N * (E ? 0.171 : 0.547)), k = a.width * (E === 2 ? -0.027 + D * 0.239 : (E ? 0.046 : -0.039) + y + D * (E ? 0.279 : 0.468));
        d.setXYZ(O, a.px + g * P + b * k, a.py + 0.012, a.pz - b * P + g * k), r.array[O * 4 + 3] = S, O++;
      }
    }
  }
  function m(a) {
    i.setDrawRange(0, a ? O * 1.5 : 0), d.needsUpdate = r.needsUpdate = true, p.visible = a > 0;
  }
  function L() {
    l.dispose(), i.dispose(), o.dispose();
  }
  return { mesh: p, update: x, finish: m, dispose: L };
}
function ft(e) {
  let n = new Uint8Array(16384), c = a1(1506);
  for (let l = 0; l < 64; l++) for (let i = 0; i < 64; i++) {
    let o = 4 * (l * 64 + i), d = _(de * (i + l) / 4) + 0.76 * _(de * (i - 2 * l) / 8), r = 0.5 * W(de * i / 16) + 0.35 * W(de * (l + i) / 32), u = !i && !l ? 255 : se(255, Math.round(227 + 13 * d + 9 * r + 23 * (c() - 0.5)));
    n[o] = n[o + 1] = n[o + 2] = u, n[o + 3] = 255;
  }
  let s = new e.DataTexture(n, 64, 64);
  return s.wrapS = s.wrapT = e.RepeatWrapping, s.magFilter = e.LinearFilter, s.minFilter = e.LinearMipmapLinearFilter, s.generateMipmaps = true, s.needsUpdate = true, s;
}
function _e(e, t, n = {}) {
  let { low: c = false, bay: s = false, warp: l } = n, i = n.row ?? me[t.name?.split(" ")[0]] ?? me.BL12, { origin: o, ratio: d, edge: r } = le(i), u = (A) => ne(A - o) < r - o ? (A - o) / d : A < o ? A - 2 * o : A, { actors: h, occupied: p } = tt({ doors: [], cap: i.cap, compact: i.width < 8.8, ...n, row: i }), O = new Set(h.map((A) => A.type)), x = [h.length, se(h.length, 7), c ? 0 : se(h.length, 1)], m = [], L = 0, a = 0;
  for (let A = 0; A < 3; A++) {
    let q = m[A] = [];
    if (!x[A]) continue;
    let F = 0, C = 0;
    for (let G of O) {
      let I = s1(G, A);
      F = oe(F, I.color.length), C = oe(C, I.ix.length);
    }
    for (let G = 0; G < x[A]; G++) q.push(L), L += F, a += C;
  }
  let f = c ? null : ft(e), g = new e.BufferGeometry(), b = new e.MeshBasicMaterial({ vertexColors: true, map: f, toneMapped: false }), E = new e.BufferAttribute(new Float32Array(L * 3), 3).setUsage(e.DynamicDrawUsage), w = new e.BufferAttribute(new Uint16Array(L * 3), 3, true).setUsage(e.DynamicDrawUsage), v = new e.BufferAttribute(L >= 65535 ? new Uint32Array(a) : new Uint16Array(a), 1).setUsage(e.DynamicDrawUsage);
  g.setAttribute("position", E), g.setAttribute("color", w), g.setIndex(v);
  let R = f ? new e.BufferAttribute(new Float32Array(L * 2), 2).setUsage(e.DynamicDrawUsage) : null;
  R && g.setAttribute("uv", R);
  let y = new e.Mesh(g, b), S = dt(e, h.length, c);
  y.name = "BL12 月台旅客", y.frustumCulled = false, t.add(y, S.mesh);
  for (let A of h) A.legs = [{}, null, {}], A.level = -1;
  let D = { count: h.length, levels: [0, 0, 0], triangles: 0, draws: 0, walkers: h.filter((A) => A.travel).length, flows: h.filter((A) => A.flow).length }, N = h.slice(), P = NaN, k = NaN, M = NaN, X = false;
  function Z(A = 0, q = 0, F = 0, C = 0, G = "arrival", I, U) {
    if (X) return;
    Number.isFinite(A) || (A = 0), Number.isFinite(I) || (I = G === "departure" ? A + 8 : -1);
    let T = A !== P || C !== k || I !== M;
    P = A, k = C, M = I;
    for (let H of h) H.dd = lt(H, A, C, I) && (!U || U(l(u(H.cx), H.cz))) ? (H.cx - q) ** 2 + (H.cz - F) ** 2 : 1 / 0;
    N.sort((H, ie) => H.dd - ie.dd || H.id - ie.id);
    let K = D.levels;
    K.fill(0);
    let V = false;
    for (let H of N) {
      let ie = H.dd > (c ? 105 : 180) ** 2 ? -1 : H.dd < 18.0625 && K[2] < Math.min(x[2], 1) ? 2 : H.dd < (c ? 9 : 10) ** 2 && K[1] < 7 && K[1] < x[1] ? 1 : 0;
      ie >= 0 && K[ie]++, H.level !== ie && (H.level >= 0 && m[H.level].push(H.offset), V = true), H.next = ie;
    }
    if (!T && !V) return;
    E.clearUpdateRanges(), V && (w.clearUpdateRanges(), R?.clearUpdateRanges());
    let Y = 0, Q = 0;
    for (let H of h) {
      let ie = H.level !== H.next;
      if (H.level = H.next, !(H.level < 0)) {
        if (ie) {
          H.offset = m[H.level].pop(), H.body = s1(H.type, H.level);
          let { color: ae, light: he, xyz: pe } = H.body, fe = H.offset * 3;
          for (let z = 0; z < ae.length; z++) {
            let ke = H.level === 2 && (ae[z] === 2 || ae[z] === 3 || ae[z] === 5);
            R && (ke ? R.setXY(H.offset + z, 3.93 * (pe[z * 3] + 0.84 * pe[z * 3 + 2]), pe[z * 3 + 1] * 3.93) : R.setXY(H.offset + z, 1 / 128, 1 / 128));
            let Me = 3 * ae[z], Ne = 65535 * he[z] * (ke ? 1.12 : 1);
            w.array[fe++] = se(65535, Ne * H.palette[Me]), w.array[fe++] = se(65535, Ne * H.palette[Me + 1]), w.array[fe++] = se(65535, Ne * H.palette[Me + 2]);
          }
          w.addUpdateRange(H.offset * 3, H.body.xyz.length), R?.addUpdateRange(H.offset * 2, ae.length * 2);
        }
        if (V) {
          let { ix: ae } = H.body;
          for (let he = 0; he < ae.length; he++) v.array[Q++] = ae[he] + H.offset;
        }
        (ie || T && (H.travel || H.flow)) && (l ? [H.px, H.py, H.pz] = l(u(H.cx), H.cz) : (H.px = H.cx, H.py = 0, H.pz = H.cz)), (ie || T && (H.travel || H.flow || H.level > 0)) && (ct(H, H.level || H.travel || H.flow ? A : 0, H.level, E.array), E.addUpdateRange(H.offset * 3, H.body.xyz.length)), S.update(H, Y++);
      }
    }
    S.finish(Y), V && (g.setDrawRange(0, Q), v.clearUpdateRanges(), Q && v.addUpdateRange(0, Q), v.needsUpdate = true, w.updateRanges.length && (w.needsUpdate = true), R?.updateRanges.length && (R.needsUpdate = true), y.visible = Y > 0, D.triangles = Q / 3 + (Y ? S.mesh.geometry.drawRange.count / 3 : 0), D.draws = Y ? 2 : 0), E.updateRanges.length && (E.needsUpdate = true);
  }
  function j() {
    X || (X = true, t.remove(y, S.mesh), S.dispose(), g.dispose(), b.dispose(), f?.dispose());
  }
  let go = () => Z(0, s ? 6 : 9, 0);
  n.later || go();
  return { go, update: Z, dispose: j, stats: D, actors: h, occupied: p };
}
var ut = new URL("./art/", import.meta.url).href, ht = (e, t) => Array.from({ length: e }, (n, c) => t(c)), pt = (e) => {
  let t = (e.cars || 6) * (e.doorsPerCar || 4), n = (e.trainLen || 141) / t, z = globalThis.st92doors;
  if (z && z.length) {
    let c2 = [...z];
    return c2.perCar = z.perCar || e.doorsPerCar || 4, c2;
  }
  let c = t === 24 && n === 5.875 ? Array.from({ length: 24 }, (s, l) => (l - 11.5) * 5.875) : Array.from({ length: t }, (s, l) => (l - (t - 1) / 2) * n);
  return c.perCar = e.doorsPerCar || 4, c;
};
function gt(e, t, n) {
  let c = n.s, s = t.angle(c), l = Math.cos(s), i = Math.sin(s), o = t.at(c), d = new e.Group();
  d.name = "BL12 島式月台", d.position.set(o.x - 9.27 * l, o.y + n.h, o.z + 9.27 * i), d.rotation.y = s;
  let r = /* @__PURE__ */ new Map(), u = (p) => {
    if (!r.has(p)) {
      let O = t.at(c - p), x = t.angle(c - p) - s, m = O.x - o.x, L = O.z - o.z;
      r.set(p, [9.27 + m * l - L * i, O.y - o.y, m * i + L * l, Math.cos(x), Math.sin(x)]);
    }
    return r.get(p);
  };
  return { root: d, path: u, warp: (p, O) => {
    let x = u(Math.round(O * 2) * 0.5), m = O - Math.round(O * 2) * 0.5;
    return [x[0] + (p - 9.27) * x[3] + m * x[4], x[1], x[2] - (p - 9.27) * x[4] + m * x[3]];
  } };
}
async function P1(e, t, n, c, s) {
  let l = { ...me[n.spec.code], trackBuilt: n.trackBuilt }, { code: i, cap: o } = l, d = pt(l), { X: r } = le(l), u = (o - 6) / 12, h = ht(u * 2 + 1, (U) => (U - u) * 12), p = t.style.low, O = new URLSearchParams(location.search), x = O.get("bay131") === "1", m = O.get("period"), L = t.id.endsWith("-a") ? 1 : -1, a = null, f = {}, g = a ? M1(e, L, m, a, l.id === 12 ? 3 : 1, t.run61, n.s !== 0) : { texture: new e.Texture(), update() {
  }, rows: [] };
  f.board = g.texture;
  let b = Promise.all(["floor", "ceiling", "stone", "enamel", "bl12"].map(async (U) => {
    let K = await picture(e, (U === "bl12" ? ut + l.key : c + U + (l.id !== 12 && ["floor", "ceiling"].includes(U) ? "-line" : "")) + ".webp", U === "bl12", !!p);
    K.needsUpdate = true, K.colorSpace = e.SRGBColorSpace, K.anisotropy = p ? 4 : 8, f[U === "bl12" ? "art" : U] = K;
  })), { root: E, path: w, warp: v } = gt(e, t, n), rest = pace(s), R = async () => {
    rest.due() && await rest();
  };
  for (let U of $e(p)) await R();
  await b, E.name = i + " 島式月台";
  let y = je(Ze(e, f, p, l)), S = Ee(e, E, y, w), D = He(S, l), N = 0, P = [], k = { next() {
    let U = (l.id * 11 + N++ * 7) % 36;
    return P.push(U), U;
  } };
  !x && l.id !== 12 && (x1(D, l, p), y1(D, l));
  for (let [U, T] of h.entries()) L1(D, T, U - u, L, p, !x, l, k), U % 4 === 3 && await R();
  for (let U of Be(D, d, p, o)) await R();
  await R();
  let M = [n.s - Math.ceil((n.s + o + 0.15) / 2) * 2, n.s - Math.floor((n.s - o - 0.15) / 2) * 2];
  Te(D, M, l), x || v1(D, p, l), await R(), S.flush(), await R();
  let X = _e(e, E, { later: true, row: l, low: p, bay: x, doors: d, columns: h, period: m, warp: (U, T) => v(r(U), T), cap: o, compact: l.width < 8.8, seed: l.seed + (L < 0 ? 197 : 0) });
  // 旅客的外形一個一個先備好，最後才一起擺
  for (let U of X.actors) s1(U.type, 0), await R();
  X.go(), await R();
  let Z = O.get("lens131") === "boarding" ? g1(e, E, y, t, n, d) : null, j = Xe(e, E, S.meshes);
  await R();
  let A = m1(e, E, y, true), q = new e.Vector3(), F = { code: i, ids: P, limits: M, doors: d, columns: h, people: X.stats, dir: L, low: p, reflection: A.pass }, C = !!n.s;
  function G(U, T, K) {
    let V = C ? U.t - t.duration : U.t + 8, Y = Math.abs(U.s - n.s) < 0.01 ? U.door : 0, { shared: Q } = y;
    g.update(V), F.rows = g.rows, F.time61 = g.now, F.base61 = g.base, Q.slide.value = Y, Q.flash.value = Y > 0 ? +(Math.cos(U.t * 8) > 0) : 0, E.worldToLocal(q.copy(T.position)), Q.viewer.value.copy(q), X.update(V, q.x, q.z, Y, C ? "arrival" : "departure", V, j(T)), Z?.update(U), A.update(K, T, q.z), F.reflections = A.frames, F.open = Y;
  }
  function I() {
    E.removeFromParent(), Z?.dispose(), X.dispose(), A.dispose(), S.meshes.forEach((U) => U.geometry.dispose()), Object.values(f).forEach((U) => U.dispose()), Object.values(y).forEach((U) => U.dispose?.());
  }
  return { root: E, info: F, update: G, dispose: I };
}
function A1() {
  return () => [{ clock: "", title: "", shift: 0 }];
}
var ve = 2238254, xt = 862022, o1 = [2694 / 3072, 1 - 1732 / 2048, 372 / 3072, 186 / 2048];
function G1(e, t, n, c, s, l) {
  let { box: i, label: o } = e, d = t.full, r = t.id === 11 && c < 0, u = t.id === 11 ? +(c < 0) : t.id === 6 ? +(t.dir < 0) : (c > 0 ? t.platform : t.other) - 1, h = d ? t.id === 1 ? 11711923 : 14804451 : r ? 480823 : 1128564, p = d ? 2.39 : 2.68, O = (p + 3.55) / 2;
  i(n, O, s, 0.285, 3.55 - p, l, h, d ? 1 : 0), i(n, p + 0.04, s, 0.31, 0.078, l, 3488065), i(n, p - 0.017, s, 0.317, 0.033, l, 13948890, 1);
  let x = d ? 3.01 : 3.16;
  for (let m of B) o("band" + u, n + m * 0.146, x, s, l - 0.012, (l - 0.012) * 179 / 1508, m, 0, d ? 1.1 : 1.47), i(n + m * 0.141, 3.525, s, 0.034, 0.025, l, 6711665);
  i(n, x, s + l / 2 - 0.013, 0.298, d ? 1.05 : 0.705, 0.024, d ? 9606808 : 729138), d ? (i(n, 2.51, s, 0.306, 0.038, l, 6712175), i(n, 2.563, s, 0.342, 0.056, 0.37, ve), i(n, 2.56, s, 0.347, 0.031, 0.114, 11085101, c > 0 ? 2 : 0)) : i(n, 2.624, s, 0.237, 0.04, l - 0.06, 16775127);
}
function C1(e, t, n, c, s = 2.235) {
  e.quad([t, 0.127, n - c / 2], [t, 0.127, n + c / 2], [t, s, n + c / 2], [t, s, n - c / 2], 9090490, null, [0.42, 0.42, 0.92, 0.92], null, "glass");
}
function U1(e, t, n, c) {
  let { box: s, quad: l, label: i } = e, o = t.id === 23, d = o ? 15001316 : 11975353, r = n.length > 1 ? n[1] - n[0] : 5.875, u = r === 5.875, h = n.length, p = n.perCar || 4, O = u ? 2.9375 : r / 2, x = n.at(-1) + O, m = u ? 1.61 : O - 1.327, L = u ? 2.132 : 1.327 + m / 2, a = u ? 2.914 : O - 0.0235;
  for (let f of B) {
    let g = f * 7.305, b = (w, v) => {
      C1(e, g, w, v), s(g, 0.082, w, 0.13, 0.164, v, d, 1), s(g, 0.162, w, 0.092, 0.024, v, ve), s(g, 2.296, w, 0.126, 0.177, v, d, 1), s(g, 2.206, w, 0.104, 0.037, v, ve), s(g, 1.034, w, 0.077, 0.092, v, o ? 2516647 : 5794162);
    }, E = t.cap - x;
    for (let w of B) {
      let v = Math.ceil(E / 1.55), R = E / v;
      for (let y = 0; y < v; y++) {
        let S = w * (x + (y + 0.5) * R);
        b(S, R), s(g, 1.2, S + w * R / 2, 0.16, 2.4, 0.092, d, 1);
      }
    }
    for (let [w, v] of n.entries()) {
      let R = Math.floor((t.heading === 1 ? w : h - 1 - w) / p);
      for (let y of B) {
        let S = v + y * 1.164, D = v + y * L;
        b(D, m), s(g, 1.18, v + y * a, 0.143, 2.36, 0.051, d, 1), s(g, 1.184, S, 0.18, 2.369, 0.354, d, 1), s(g, 1.157, S - y * 0.159, 0.19, 2.315, 0.044, ve), s(g - f * 0.094, 1.166, S, 0.032, 1.73, 0.233, o ? 12041409 : 3291452), s(g, 2.28, S, 0.212, 0.253, 0.374, xt), i("car" + R, g - f * 0.111, 2.28, S, 0.314, 0.225, -f, 0, 1.38), c || (s(g - f * 0.113, 1.262, S, 0.026, 0.071, 0.138, 11843773, 1), s(g - f * 0.128, 1.277, S, 0.012, 0.028, 0.063, 10142566), s(g - f * 0.109, 0.48, S, 0.02, 0.122, 0.094, 5592411)), y === 1 && (s(g, 1.433, D, 0.062, 0.24, 1.246, 6845816), i("route", g - f * 0.035, 1.433, D, 1.213, 0.223, -f, 0, 1.21)), e.slide = f === 1 ? y * 1.004 : 0;
        let N = g + 0.142 * f, P = v + y * 0.5;
        C1(e, N, P, 0.986, 2.185), s(N, 0.087, P, 0.067, 0.174, 1, d, 1), s(N, 2.269, P, 0.073, 0.17, 1, d, 1);
        for (let k of B) s(N, 1.18, P + k * 0.477, 0.075, 2.109, 0.046, ve);
        s(N, 0.177, P, 0.067, 0.026, 0.985, ve), s(N, 2.159, P, 0.063, 0.056, 0.986, ve), s(N, 1.034, P, 0.05, 0.092, 0.967, o ? 3170978 : 5862021), s(N, 1.466, P, 0.045, 0.15, 0.671, 7701895), i("caution", N - f * 0.026, 1.466, P, 0.65, 0.137, -f, 0, 1.02), e.slide = 0, e.line(f * 7.145, v + y * 1.08, f * 5.17, v + y * 1.08, 0.032, o ? 6712693 : 15066590);
      }
      l([f * 6.89, 9e-3, v - 0.957 * f], [f * 6.89, 9e-3, v + 0.957 * f], [f * 7.12, 9e-3, v + 0.957 * f], [f * 7.12, 9e-3, v - 0.957 * f], 16777215, e.surface("alight"), 1, null, "art");
    }
  }
}
function X1(e, t, n, c, s, l, i) {
  let { quad: o, box: d, label: r } = e, u = t.id === 11 && n < 0, h = u ? 33126 : t.id > 100 ? t.colour : 1202074;
  if (d(n * 7.435, -0.56, c, 0.18, 1.127, s, 5987168), d(n * 7.473, -0.127, c, 0.145, 0.199, s, 9539205), d(n * 9.8, 3.655, c, 4.74, 0.218, s + 0.022, 2697521), d(n * 9.8, -1.322, c, 4.74, 0.197, s + 0.022, 3487030), n < 0 && !t.trackBuilt) {
    for (let x of B) d(-9.27 + x * 0.717, -1.11, c, 0.082, 0.141, s, 10855584, 1), d(-9.27 + x * 0.717, -1.18, c, 0.154, 0.074, s, 5590345);
    if (!l) for (let x = 0; x < s; x += 0.75) d(-9.27, -1.208, c - s / 2 + x + 0.2, 2.6, 0.09, 0.202, 7629157);
    d(-10.66, -0.968, c, 0.23, 0.135, s, 11511705);
  }
  for (let x = 0; x < 3; x++) {
    let m = c - s / 2 + s * x / 3, L = m + s / 3, a = n * 11.926;
    o([a, -1.26, m], [a, -1.26, L], [a, 3.57, L], [a, 3.57, m], t.wall, [x / 3, 0, 1 / 3, 1], 1, null, "wall"), d(n * 9.86, 3.392, m + 0.245, 4.65, 0.295, 0.195, 3684154);
  }
  for (let x of [0.055, 0.15, 2.89, 3.03]) d(11.79 * n, x, c, 0.073, 0.056, s, 3026995);
  d(11.843 * n, -0.629, c, 0.129, 1.18, s, 4209723), t.full && d(n * 11.892, 2.414, c, 0.052, 0.234, s, h), d(n * 11.754, 1.471, c + 3 * n, 0.19, 0.655, 2.61, 14933974), u ? (d(n * 11.75, 1.471, c + 3 * n, 0.197, 0.986, 2.16, 284993), r("g12", n * 11.647, 1.471, c + 3 * n, 1.92, 0.96, -n, 0, 1.24, "art", o1)) : r("wall", n * 11.654, 1.471, c + 3 * n, 2.47, 0.595, -n, 0, 1.26), d(11.78 * n, 1.38, c - 1.4 * n, 0.205, 2.055, 4.004, 2434858), d(11.67 * n, 1.38, c - 1.4 * n, 0.04, 1.962, 3.883, 9012865, 1);
  let p = i % 8 * 384 + 6, O = 730 + 204 * Math.floor(i / 8);
  r("ad" + i, 11.645 * n, 1.38, c - 1.4 * n, 3.812, 1.906, -n, 0, 1.4, "art", [p / 3072, 1 - (O + 186) / 2048, 372 / 3072, 186 / 2048]);
}
var Re = 12370630, d1 = 3553339;
function j1(e, t) {
  let n = t.id === 6, c = t.full, s = t.id === 23, l = n ? "vec3(1.52,1.49,1.43)" : s ? "vec3(.72,.74,.8)" : "vec3(1.13,1.14,1.19)", i = c ? s ? [65, 72] : [90, 5] : [24, 20];
  return e.lid.fragmentShader = e.lid.fragmentShader.replace(/float grid=[\s\S]*?float sky=/, `
   vec2 unit8=vUv*vec2(${i[0]}.,${i[1]}.);
   vec2 dist8=abs(fract(unit8+.5)-.5);
   vec2 fw8=fwidth(unit8);
   vec2 seam8=(1.-smoothstep(vec2(.0),vec2(${s ? ".21" : ".07"})+fw8,dist8))*(1.-smoothstep(.2,.74,fw8));
   c*=${l}*(1.-${s ? ".86" : ".54"}*max(seam8.x,seam8.y));
   float sky=`), e.paving.fragmentShader = e.paving.fragmentShader.replace("#ifdef PAVING", `#ifdef PAVING
   float inward8=(.5-abs(vUv.x-.5))*${t.width.toFixed(3)};
   vec2 block8=floor(vec2(inward8,vLocal.z)*1.666667);
   ${t.id === 1 ? "c*=inward8<1.42?mix(vec3(.34,.36,.38),vec3(.47,.49,.51),mod(block8.x+block8.y,2.)):vec3(1.13);" : n ? "if(inward8>1.&&inward8<1.8)c*=mod(block8.x+block8.y,3.)<1.?vec3(1.22,.69,.65):vec3(.54,.87,1.24);" : s ? "c*=vec3(1.24);" : "if(abs(inward8-1.56)<.12)c*=vec3(.25,.5,.86);"}
  `), c && (e.glass.fragmentShader = e.glass.fragmentShader.replace("a=.27+.26", "a=.19+.38").replace("c*=.51+.29", "c*=.61+.33")), e;
}
function r1(e, t, n, c, s) {
  let { box: l, cylinder: i, label: o } = e.raw, d = t.radius, r = s ? 16 : 36, u = t.id === 6 ? 2721159 : t.id === 11 ? 7712207 : Re;
  e.raw.pivot = c;
  try {
    if (i(n, c, 0, 0.196, d + 8e-3, 6579303, r, 1), i(n, c, 0.196, 3.55, d, t.id === 23 ? Re : 15196108, r, 1), t.id === 23) {
      for (let h of [0.219, 1.16, 2.78, 3.34]) i(n, c, h, h + 0.018, d + 3e-3, d1, r);
      return;
    }
    for (let [h, p] of t.id === 6 ? [[2.2, 2.65]] : [[0.225, 0.39], [2.73, 3.02]]) i(n, c, h, p, d + 6e-3, u, r, 1), i(n, c, h - 0.02, h, d + 9e-3, Re, r);
    for (let h of B) l(n + h * (d + 4e-3), 1.663, c, 0.101, 0.353, 1.24, 1266567), o("name", n + h * (d + 0.058), 1.663, c, 1.213, 0.29, h, 0, 1.34);
    if (!s) for (let h of [0.77, 1.368, 2.013, 3.12]) i(n, c, h, h + 8e-3, d + 3e-3, 11184541, r);
  } finally {
    e.raw.pivot = null;
  }
}
function l1(e, t, n, c, s, l) {
  let { box: i, label: o } = e.raw, d = s === "board", r = l / (d ? 1248 / 136 : Oe(s));
  i(t, n, c, l + 0.093, r + 0.085, 0.166, d ? 3157545 : 1118742), i(t, n - r / 2 - 0.036, c, l + 0.084, 0.015, 0.168, Re, 1);
  for (let u of B) {
    let h = t + u * l * 0.352;
    i(h, (n + r / 2 + 3.55) / 2, c, 0.043, 3.55 - n - r / 2, 0.043, Re, 1), i(h, 3.527, c, 0.125, 0.042, 0.123, d1), o(s, t, n, c + u * 0.087, l, r, 0, u, d ? 1.68 : 1.42, d ? "board" : "art", d ? [0, 0, 1, 1] : null);
  }
}
function bt(e, t, n, c, s) {
  let { box: l, label: i } = e.raw;
  l(0.32, 1.16, n, 0.36, 4.87, c + 6e-3, 13288372), l(0.505, 2.425, n, 0.049, 0.45, c, 2458514), l(0.54, 0.115, n, 0.092, 0.23, c, 7434604);
  for (let o = 0; o < 9; o++) l(0.501, 1.826, n + c * (o / 9 - 0.5), 0.012, 3.388, 0.018, 8617337);
  for (let o of [0.67, 1.18, 1.69, 3.12]) l(0.504, o, n, 8e-3, 0.012, c, 10721417);
  s % 3 === 1 ? (l(0.55, 1.36, n, 0.084, 1.56, 3.34, d1), i("help", 0.596, 1.36, n, 3.29, 1.49, 1, 0, 1.28)) : (l(0.53, 1.59, n, 0.091, 0.58, 2.41, 1526403), i("name", 0.58, 1.59, n, 2.34, 0.498, 1, 0, 1.33));
}
function c1(e, t, n) {
  let c = e.raw, s = (i) => n + i * t, l = ([i, ...o]) => [s(i), ...o];
  return { raw: c, origin: n, ratio: t, box: (i, o, d, r, ...u) => c.box(s(i), o, d, r * t, ...u), label: (i, o, d, r, u, h, p, O, ...x) => c.label(i, s(o), d, r, O ? u * t : u, h, p, O, ...x), quad: (i, o, d, r, ...u) => c.quad(l(i), l(o), l(d), l(r), ...u), line: (i, o, d, ...r) => c.line(s(i), o, s(d), ...r) };
}
function* H1(e, t, n, c, s, l, i) {
  let { quad: o, box: d, flat: r } = e, u = t.cap, h = t.sideOnly ? [1] : B, p = t.sideOnly ? c1(e, 0.692, 2.47) : e, O = Math.ceil(2 * u / 12), x = 2 * u / O;
  for (let m = 0; m < O; m++) {
    let L = (m - (O - 1) / 2) * x;
    for (let a of h) {
      X1(e, t, a, L, x, n, i.next());
      for (let f of B) G1(e, t, a * 7.305, a, L + f * x / 4, x / 2);
    }
    t.sideOnly && bt(e, t, L, x, m);
    yield;
  }
  for (let m = -u; m < u; ) {
    let L = Math.min(u, m + 2, ...t.stairs.flatMap((g) => [g, g + Math.sign(g) * 12]).filter((g) => g > m)), a = t.stairs.some((g) => Math.abs((m + L) * 0.5 - g - Math.sign(g) * 6) < 6), f = 1 - ((m + u) % 12 + (L - m)) / 12;
    for (let g of [0, 3.55]) {
      if (t.sideOnly && a && g) {
        for (let [b, E] of [[0.5, 0.77], [4.17, 7.5]]) e.raw.quad([b, g, L], [E, g, L], [E, g, m], [b, g, m], 16777215, [(b - 0.5) / 7, f, (E - b) / 7, (L - m) / 12], 1, null, "lid");
        continue;
      }
      for (let [b, E] of g && a ? [[-7.5, -2.45], [2.45, 7.5]] : [[-7.5, 7.5]]) {
        o([b, g, L], [E, g, L], [E, g, m], [b, g, m], 16777215, [0.5 + b / 15, f, (E - b) / 15, (L - m) / 12], 1, null, g ? "lid" : "paving");
        if (!g) d((b + E) / 2, -0.65, (L + m) / 2, E - b - 0.016, 1.28, L - m, 5459532);
      }
    }
    m = L;
    yield;
  }
  for (let m = -u; m < u; m += 3) {
    let L = Math.min(3, u - m), a = m + L / 2;
    for (let f of h) {
      let g = f * (t.id === 1 ? 5.826 : 5.93);
      if (d(g, 3.508, a, 0.609, 0.086, L, 6382698), r("lamp", g, 3.46, a, 0.495, L - 0.092, 1, 2.04), !n) for (let b of B) d(g + b * 0.279, 3.447, a, 0.033, 0.09, L, Re, 1);
      t.full || r("lamp", f * 7.285, 2.597, a, 0.23, L - 0.024, 1, 2), (t.id === 23 || t.id === 1) && d(f * 3.81, 3.49, a, 0.123, 0.119, L, 5001301);
    }
    t.sideOnly && !t.stairs.some((f) => Math.abs(a - f - Math.sign(f) * 6) < 7.48) && Math.abs(a) > 3 && r("lamp", -4.71, 3.502, a, 0.424, L - 0.119, 1, 1.72);
    yield;
  }
  if (t.pitch) for (let m = t.id === 11 ? 0 : 4.5; m < u - 1; m += t.pitch) for (let L of m === 0 ? [1] : B) {
    let a = m * L;
    if (t.id === 6) t.stairs.some((f) => Math.abs(a - f - Math.sign(f) * 6) < 6.84) || r1(e, t, 2.5, a, n);
    else if (t.id === 11) for (let f of B) r1(e, t, e.origin + f * t.offset, a, n);
    else t.stairs.some((f) => Math.abs(a - f - Math.sign(f) * 6) < 7.4) || r1(e, t, e.origin, a, n);
    yield;
  }
  for (let m of t.stairs) e1(p, Math.sign(m), n, Math.abs(m));
  t.sideOnly ? Ie(c1(e, 0.947, 2.54), 0) : Ie(e, t.lift);
  for (let m of [-53, 53]) t1(t.sideOnly ? c1(e, 0.94, 2.42) : e, 0, t.id === 23 || t.id === 6 ? Math.sign(m) * 54 : m);
  for (let m of [-44, -16, 7, 37, 63]) for (let L of h) {
    let a = t.width > 13, f = t.sideOnly ? 3.25 : a ? 3.47 : 2.91, g = t.sideOnly ? 5.05 : L === 1 ? 5.01 : 2 * e.origin - 5.01;
    l1(e, g, 2.69, m, t.id === 11 ? L === 1 ? "go0" : "go1" : m === 37 ? "go1" : "go0", f), t.id !== 11 && !t.sideOnly && a && l1(e, g - L * 2.45, 2.69, m, "exit", 1.07);
  }
  if (c) for (let m of [-56, -2, 49]) l1(e, 5.19, 2.801, m, "board", 3.314);
  if (t.full) U1(e, t, s, n);
  else {
    let m = e.label;
    e.label = (L, a, f, g, b, E, w, v, R, ...y) => {
      if (t.id === 11 && a < 0 && L === "route") return m("g12", a, f, g, b, E, w, v, R, "art", o1);
      L.startsWith("car") && t.heading === -1 && (L = "car" + (5 - Number(L.slice(3)))), m(L, a, f, g, b, E, w, v, R, ...y);
    }, (yield* Be(e, s, n, u, h)), e.label = m;
  }
  Te(e, l, t);
}
function q1(e, t, n) {
  let c = me[e];
  if (!c) return;
  let s = n?.side ?? c.side ?? -1;
  if (!c.full && !c.sideOnly && s === -1) return;
  let l = t === 1;
  return { ...c, trackBuilt: n?.trackBuilt, pitch: c.shape === "無中柱" ? 0 : c.pitch, side: s, level: "", platform: l ? 1 : 2, other: c.sideOnly ? null : l ? 2 : 1, green: null, heading: -s, dir: t, art: c.key, goal: "" };
}
var yt = new URL("./art/", import.meta.url).href, wt = (e) => {
  let t = (e.cars || 6) * (e.doorsPerCar || 4), n = (e.trainLen || 141) / t, z = globalThis.st92doors;
  if (z && z.length) {
    let c2 = [...z];
    return c2.perCar = z.perCar || e.doorsPerCar || 4, c2;
  }
  let c = t === 24 && n === 5.875 ? Array.from({ length: 24 }, (s, l) => (l - 11.5) * 5.875) : Array.from({ length: t }, (s, l) => (l - (t - 1) / 2) * n);
  return c.perCar = e.doorsPerCar || 4, c;
};
function vt(e, t, n, c, s) {
  if (!s) return { texture: new e.Texture(), rows: [], redraws: 0, update() {
  } };
  let l = document.createElement("canvas");
  l.width = 1248, l.height = 136;
  let i = l.getContext("2d", n.id === 11 ? { willReadFrequently: true } : void 0), o = new e.CanvasTexture(l);
  o.colorSpace = e.SRGBColorSpace, o.anisotropy = 8, o.minFilter = e.LinearMipmapLinearFilter, o.generateMipmaps = true;
  let d = n.id === 11 ? u1() : Qe, r = A1(t, n.id - 1, c), u = "";
  return { texture: o, rows: [], redraws: 0, update(h) {
    let p = r(h)[0], O = [p.clock, p.title, p.shift].join("/");
    this.rows = [p], u !== O && (u = O, this.redraws++, i.save(), i.scale(4, 4), i.fillStyle = "#141316", i.fillRect(0, 0, 312, 34), i.save(), i.beginPath(), i.rect(3, 4, 220, 26), i.clip(), d(i, p.title, 3 + Math.max(0, Math.round((220 - Ue(p.title)) / 2)) - p.shift, 5, n.id === 6 ? "#ffce65" : "#ff7846"), i.restore(), p.clock, n.id, i.restore(), o.needsUpdate = true);
  } };
}
function Et(e, t, n, c) {
  let s = n.s, l = t.angle(s), i = l + (c.side === 1 ? Math.PI : 0), o = Math.cos(i), d = Math.sin(i), r = t.at(s), u = new e.Group();
  u.position.set(r.x - 9.27 * o, r.y + n.h, r.z + 9.27 * d), u.rotation.y = i;
  let h = /* @__PURE__ */ new Map();
  function p(x) {
    if (!h.has(x)) {
      let m = s - x * c.heading, L = t.at(m), a = t.angle(m) - l, f = L.x - r.x, g = L.z - r.z;
      h.set(x, [9.27 + f * o - g * d, L.y - r.y, f * d + g * o, Math.cos(a), Math.sin(a)]);
    }
    return h.get(x);
  }
  function O(x, m) {
    let L = Math.round(m * 2) * 0.5, a = p(L);
    return [a[0] + (x - 9.27) * a[3] + (m - L) * a[4], a[1], a[2] - (x - 9.27) * a[4] + (m - L) * a[3]];
  }
  return { root: u, path: p, warp: O };
}
async function Ot(e, t, n, c, s) {
  let l = t.id.endsWith("-a") ? 1 : -1, i = q1(n.spec.code, l, n), o = i ? wt(i) : null;
  if (!i) return P1(e, t, n, c, s);
  let { code: d, cap: r, side: u, level: h, platform: p, other: O, green: x, heading: m } = i, L = t.style.low, { X: a } = le(i), f = new URLSearchParams(location.search), g = f.get("period"), b = f.get("pids133") === "1" && !i.full, E = vt(e, t, i, g, b && !!c), w = { board: E.texture }, v = Promise.all(["floor", "ceiling", "stone", "enamel", "art"].map(async (U) => {
    let K = await picture(e, U === "art" ? yt + i.art + ".webp" : c + U + (["floor", "ceiling"].includes(U) ? "-line" : "") + ".webp", U === "art", !!L);
    K.needsUpdate = true, K.colorSpace = e.SRGBColorSpace, K.anisotropy = L ? 4 : 8, w[U] = K;
  })), { root: R, path: y, warp: S } = Et(e, t, n, i), rest = pace(s), D = async () => {
    rest.due() && await rest();
  };
  for (let U of $e(L)) await D();
  await v, R.name = d + " " + h + " " + p + "月台";
  let N = je(j1(Ze(e, w, true, i), i)), P = Ee(e, R, N, y), k = He(P, i), M = [n.s - Math.ceil((n.s + r + 0.15) / 2) * 2, n.s - Math.floor((n.s - r - 0.15) / 2) * 2].map((U) => m * U).sort((U, T) => U - T), X = [];
  for (let U of H1(k, i, L, b, o, M, { next() {
    let U = (i.id * 11 + X.length * 7) % 36;
    return X.push(U), U;
  } })) await D();
  await D(), P.flush(), i.id === 11 && b && h1(N, P.meshes);
  await D();
  let j = _e(e, R, { later: true, row: i, low: L, bay: false, doors: o, period: g, warp: (U, T) => S(a(U), T), cap: r, compact: i.width < 8.8, seed: i.seed + (l < 0 ? 197 : 0) });
  for (let U of j.actors) s1(U.type, 0), await D();
  j.go(), await D();
  let A = Xe(e, R, P.meshes), q = new e.Vector3(), F = !!n.s, C = { code: d, side: u, level: h, platform: p, other: O, green: x, heading: m, ids: X, limits: M, doors: o, people: j.stats, dir: l, low: L, reflection: 0, led: b };
  function G(U, T) {
    let K = F ? U.t - t.duration : U.t + 8, V = Math.abs(U.s - n.s) < 0.01 ? U.door : 0, { shared: Y } = N;
    E.update(U), C.rows = E.rows, C.uploads133 = E.redraws, Y.slide.value = V, Y.flash.value = V > 0 ? +(Math.cos(U.t * 8) > 0) : 0, R.worldToLocal(q.copy(T.position)), Y.viewer.value.copy(q), j.update(K, q.x, q.z, V, F ? "arrival" : "departure", K, A(T)), C.open = V;
  }
  function I() {
    R.removeFromParent(), j.dispose(), P.meshes.forEach((U) => U.geometry.dispose()), Object.values(w).forEach((U) => U.dispose()), Object.values(N).forEach((U) => U.dispose?.());
  }
  return { root: R, info: C, update: G, dispose: I };
}
export { Ot as makeStation };
