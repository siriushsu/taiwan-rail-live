import * as THREE from "../vendor/three.module.js";
export function parseT2(params, coarse) {
  const T = coarse ? { l: 0, n: 0 } : { l: 1, n: 1 };
  const all = params.get("t2");
  if (all === "0") T.l = T.n = 0;
  else if (all === "1") T.l = T.n = 1;
  for (const [k, p] of [["l", "t2l"], ["n", "t2n"]]) if (params.has(p)) T[k] = +params.get(p) ? 1 : 0;
  const num = (k, d) => {
    const x = params.get(k);
    return x != null && x !== "" && isFinite(+x) ? +x : d;
  };
  Object.assign(T, { k: num("t2k", 1.8), u: num("t2u", 0.8), g: num("t2g", 0.5), r: num("t2r", 180), cap: Math.max(1, Math.round(num("t2cap", 150))), a: num("t2a", 0.2), lift: num("t2lift", 0.62) });
  T.any = T.l + T.n > 0;
  T.key = T.any ? `-t2${T.l}${T.n}` + (T.l ? `k${T.k}u${T.u}g${T.g}` : "") + (T.n ? `a${T.a}l${T.lift}` : "") : "";
  return T;
}
const need = (s, a, b, what) => {
  if (!s.includes(a)) throw Error(`近景樹第二輪（${what}）對不上：${a.slice(0, 60)}`);
  return s.replace(a, b);
};
const f = (x) => (+x).toFixed(4);
const NOISE = `float t2H(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float t2N(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(t2H(i), t2H(i + vec3(1., 0., 0.)), f.x), mix(t2H(i + vec3(0., 1., 0.)), t2H(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(t2H(i + vec3(0., 0., 1.)), t2H(i + vec3(1., 0., 1.)), f.x), mix(t2H(i + vec3(0., 1., 1.)), t2H(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }`;
const NEAR_FN = (a, lift) => `${NOISE}
vec3 t2Seed(vec3 o){ float k = fract(sin(dot(o.xz, vec2(12.9898, 78.233))) * 43758.5453); return vec3(k * 37.1, fract(k * 7.13) * 23.7, fract(k * 3.71) * 31.3); }
float t2Rm(vec3 o){ return smoothstep(uT2R * .7, uT2R, distance(o, uT2C)); }   // 離鏡頭 .7～1 倍半徑：0→1（收樹冠底、葉團都在這段淡回原本的樣子）
float t2Lf(vec3 o){ return mix(${f(lift)}, 1., t2Rm(o)); }
vec3 t2Pos(vec3 p, vec3 sd, float lf){ bool up = p.y > .8; vec3 c0 = vec3(0., .8, 0.), sc = vec3(1., up ? .85 : .73, 1.), u = (p - c0) / sc; vec3 d = normalize(u); sc.y *= up ? 1. : lf;
  return c0 + u * (1. + ${f(a)} * ((t2N(d * 2.3 + sd) - .5) * 1.1 + (t2N(d * 4.9 + sd * 1.7 + 7.3) - .5) * .9)) * sc; }`;
const NEAR_NRM = `
  if (aT2 > 1.5) t2Nrm = normalize(vec3(position.x, 0., position.z));
  else if (aT2 > .5) { vec3 sd = t2Seed(instanceMatrix[3].xyz), n0 = normalize(normal), a1 = normalize(cross(n0, abs(n0.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), a2 = cross(n0, a1);
    float lf = t2Lf(instanceMatrix[3].xyz + aT2O); vec3 P0 = t2Pos(position, sd, lf); t2Nrm = normalize(cross(t2Pos(position + a1 * .05, sd, lf) - P0, t2Pos(position + a2 * .05, sd, lf) - P0)); if (dot(t2Nrm, n0) < 0.) t2Nrm = -t2Nrm; }`;
const NEAR_POS = `
  if (aT2 > .5) transformed = (aT2 > 1.5 ? position : t2Pos(position, t2Seed(instanceMatrix[3].xyz), t2Lf(instanceMatrix[3].xyz + aT2O))) + inverse(mat3(instanceMatrix)) * aT2O;`;
// 換成精細樹的交界不是一刀切：半徑最外面這一段，遠樹往樹冠中心縮進去，精細樹同時從裡面長出來（tree-canopy.mjs 的 out 用同一段）。
// 列車遮擋（site.js）在另一張畫布重畫這些樹，也用這個函式，輪廓才對得起來。o 樹的位置、c 鏡頭、r 半徑；收光時整棵縮成一點。
export const T2_FAR = `vec3 t2Far(vec3 p, vec3 o, vec3 c, float r){ float k = distance(o, c) / r; return k > .89 ? mix(vec3(0., .8, 0.), p, smoothstep(.89, .98, k)) : vec3(0.); }`;
const HIDE = `
  if (aT2 < .5 && uT2R > 0.) transformed = t2Far(transformed, (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xyz, uT2C, uT2R);`;
export function t2WrapTree(mat, T, U) {
  if (!T.any) return;
  const ob = mat.onBeforeCompile, k0 = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(sh, r) {
    ob.call(this, sh, r);
    let v = sh.vertexShader, fr = sh.fragmentShader;
    const ride = fr.includes("varying float vTF");
    if (T.n) {
      sh.uniforms.uT2C = U.c;
      sh.uniforms.uT2R = U.r;
      v = need(v, "#include <common>", `#include <common>
attribute float aT2; attribute vec3 aT2O; uniform vec3 uT2C; uniform float uT2R; varying float vT2K; varying vec3 vT2P; varying float vT2R;
${T2_FAR}
${NEAR_FN(T.a, T.lift)}`, "樹 頂點");
      v = need(v, "#include <defaultnormal_vertex>", `#ifdef USE_INSTANCING
  { vec3 t2Nrm = objectNormal;${NEAR_NRM} objectNormal = t2Nrm; }
#endif
#include <defaultnormal_vertex>`, "樹 法線");
      v = need(v, "#include <begin_vertex>", `#include <begin_vertex>
  vT2K = aT2; vT2P = position; vT2R = 1.;
#ifdef USE_INSTANCING
  vT2P += t2Seed(instanceMatrix[3].xyz) * .37; if (aT2 > .5) vT2R = t2Rm(instanceMatrix[3].xyz + aT2O);${NEAR_POS}${HIDE}
#endif`, "樹 位置");
      fr = need(fr, "#include <common>", `#include <common>
varying float vT2K; varying vec3 vT2P; varying float vT2R;
${NOISE}`, "樹 片段");
      fr = need(fr, "#include <color_fragment>", `#include <color_fragment>
  if (vT2K > 1.5) diffuseColor.rgb = vec3(.085, .072, .06);
  float t2Lv = (vT2K > .5 && vT2K < 1.5 ? 1. - vT2R : 0.) * (1. - smoothstep(.028, .068, length(fwidth(vT2P)))), t2Bh = 0.;
  if (t2Lv > .001) { float t2C = t2N(vT2P * 6.) * .7 + t2N(vT2P * 13. + 3.1) * .3; diffuseColor.rgb *= mix(1., .72 + .5 * smoothstep(.25, .75, t2C), t2Lv); t2Bh = t2C * .2 * t2Lv; }`, "樹 樹幹色、葉團");
      fr = need(fr, "#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { vec3 t2Sx = dFdx(-vViewPosition), t2Sy = dFdy(-vViewPosition), t2R1 = cross(t2Sy, normal), t2R2 = cross(normal, t2Sx); float t2Dt = dot(t2Sx, t2R1);
    normal = normalize(abs(t2Dt) * normal - sign(t2Dt) * (dFdx(t2Bh) * t2R1 + dFdy(t2Bh) * t2R2) + 1e-6); }`, "樹 葉團凹凸");
    }
    if (T.l) {
      fr = need(fr, "#include <lights_fragment_end>", `#include <lights_fragment_end>
  { vec3 t2A = max(material.diffuseColor, vec3(0.)); float t2Y = max(dot(t2A, vec3(.2126, .7152, .0722)), 1e-4), t2Dn = .5 - .5 * inverseTransformDirection(normal, viewMatrix).y;
    vec3 t2F = ${f(T.k)} * mix(vec3(1.), min(t2A / t2Y, vec3(3.)), ${f(T.g)}) * (1. + ${f(T.u)} * t2Dn);
    reflectedLight.indirectDiffuse *= ${ride ? "mix(t2F, vec3(1.), vTF)" : "t2F"}; }`, "樹 間接光");
    }
    sh.vertexShader = v;
    sh.fragmentShader = fr;
  };
  mat.customProgramCacheKey = () => k0 + T.key;
  mat.needsUpdate = true;
}
function depthMat(T, U, near) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT2C = U.c;
    sh.uniforms.uT2R = U.r;
    let v = need(sh.vertexShader, "#include <common>", `#include <common>
attribute float aT2; uniform vec3 uT2C; uniform float uT2R;
${T2_FAR}${near ? "\nattribute vec3 aT2O;\n" + NEAR_FN(T.a, T.lift) : ""}`, "陰影 頂點");
    v = need(v, "#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING${near ? NEAR_POS : HIDE}
#endif`, "陰影 位置");
    sh.vertexShader = v;
  };
  m.customProgramCacheKey = () => "t2depth" + (near ? "n" + T.a + "l" + T.lift : "h");
  return m;
}
export function makeNearGeo() {
  const hash = (x, y, z) => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return s - Math.floor(s);
  };
  const src = new THREE.IcosahedronGeometry(1, 1).attributes.position, dirs = [];
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i), key = Math.round(x * 50) + "," + Math.round(y * 50) + "," + Math.round(z * 50);
    if (!dirs.some((d) => d.key === key)) dirs.push({ key, x, y, z, k: 1 + (hash(Math.round(x * 50), Math.round(y * 50), Math.round(z * 50)) - 0.5) * 0.29 });
  }
  const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let sw = 0, sk = 0;
    for (const d of dirs) {
      const w = Math.exp(-(1 - (x * d.x + y * d.y + z * d.z)) / 0.045);
      sw += w;
      sk += w * d.k;
    }
    const k = sk / sw, yy = y * k * (y > 0 ? 0.85 : 0.73) + 0.8;
    p.setXYZ(i, x * k, yy, z * k);
    const s = 0.52 + 0.57 * Math.max(0, Math.min(1, yy / 1.7));
    c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = s;
  }
  geo.computeVertexNormals();
  const nm = geo.attributes.normal, acc = /* @__PURE__ */ new Map();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(4) + "," + p.getY(i).toFixed(4) + "," + p.getZ(i).toFixed(4);
    const a = acc.get(key) || [0, 0, 0];
    a[0] += nm.getX(i);
    a[1] += nm.getY(i);
    a[2] += nm.getZ(i);
    acc.set(key, a);
  }
  for (let i = 0; i < p.count; i++) {
    const a = acc.get(p.getX(i).toFixed(4) + "," + p.getY(i).toFixed(4) + "," + p.getZ(i).toFixed(4)), l = Math.hypot(a[0], a[1], a[2]) || 1;
    nm.setXYZ(i, a[0] / l, a[1] / l, a[2] / l);
  }
  const tp = [], tn = [], S = 6, cyl = (j, y) => {
    const a = j / S * Math.PI * 2, r = y < 0 ? 0.07 : 0.045;
    return [Math.cos(a) * r, y, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a)];
  };
  for (let j = 0; j < S; j++) {
    const a0 = cyl(j, -0.15), a1 = cyl(j + 1, -0.15), b0 = cyl(j, 0.62), b1 = cyl(j + 1, 0.62);
    for (const v of [a0, b0, a1, a1, b0, b1]) {
      tp.push(v[0], v[1], v[2]);
      tn.push(v[3], v[4], v[5]);
    }
  }
  const n0 = p.count, n1 = tp.length / 3, P = new Float32Array((n0 + n1) * 3), N = new Float32Array((n0 + n1) * 3), C = new Float32Array((n0 + n1) * 3).fill(1), K = new Float32Array(n0 + n1);
  P.set(p.array);
  P.set(tp, n0 * 3);
  N.set(nm.array);
  N.set(tn, n0 * 3);
  C.set(c);
  K.fill(1, 0, n0);
  K.fill(2, n0);
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(P, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(N, 3));
  out.setAttribute("color", new THREE.BufferAttribute(C, 3));
  out.setAttribute("aT2", new THREE.BufferAttribute(K, 1));
  geo.dispose();
  return out;
}
export function createT2Near({ T, U, mat, geo, scene }) {
  const cap = T.cap, g = geo;
  const aNT = new THREE.InstancedBufferAttribute(new Int8Array(cap * 4), 4, true), aO = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  g.setAttribute("aNT", aNT);
  g.setAttribute("aT2O", aO);
  const mesh = new THREE.InstancedMesh(g, mat, cap);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = "t2-near";
  const pine = mesh.userData.pine = new Uint8Array(cap);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
  mesh.customDepthMaterial = depthMat(T, U, true);
  scene.add(mesh);
  const depth = depthMat(T, U, false), zero = /* @__PURE__ */ new Map();
  const prep = (gg) => {
    const n = gg.attributes.position.count;
    let a = zero.get(n);
    if (!a) zero.set(n, a = new THREE.BufferAttribute(new Float32Array(n), 1));
    gg.setAttribute("aT2", a);
    return gg;
  };
  const cand = [], last = { x: 1e9, y: 0, z: 0, t: -1e9, n: -1 }, shown = (o) => {
    for (; o; o = o.parent) if (!o.visible) return false;
    return true;
  }, CELL = 32;
  const grid = (m) => {
    let G = m.userData.t2g;
    if (G && G.n === m.count) return G;
    const A = m.instanceMatrix.array, cells = /* @__PURE__ */ new Map();
    for (let i = 0; i < m.count; i++) {
      const k = Math.floor(A[i * 16 + 12] / CELL) + "," + Math.floor(A[i * 16 + 14] / CELL);
      let c = cells.get(k);
      if (!c) cells.set(k, c = []);
      c.push(i);
    }
    return m.userData.t2g = { n: m.count, cells };
  };
  let stat = { n: 0, cand: 0, r: 0, ms: 0 };
  function update(tiles, camera, now, on) {
    if (!on) {
      if (mesh.count || U.r.value) {
        mesh.count = 0;
        U.r.value = 0;
        stat = { n: 0, cand: 0, r: 0, ms: 0 };
      }
      last.n = -1;
      return;
    }
    const c = camera.position;
    let n = 0;
    for (const t of tiles.values()) if (t.near?.treeMesh) n++;
    if (now - last.t < 120 && Math.abs(c.x - last.x) + Math.abs(c.y - last.y) + Math.abs(c.z - last.z) < 2 && n === last.n) return;
    const t0 = performance.now();
    last.t = now;
    last.x = c.x;
    last.y = c.y;
    last.z = c.z;
    last.n = n;
    cand.length = 0;
    const R = T.r, Rg = R + 10, Rg2 = Rg * Rg;
    for (const t of tiles.values()) {
      const m = t.near?.treeMesh;
      if (!m || !m.count || !shown(m)) continue;
      if (!m.customDepthMaterial) m.customDepthMaterial = depth;
      m.updateWorldMatrix(true, false);
      const W = m.matrixWorld.elements, ox = W[12], oy = W[13], oz = W[14], lx = c.x - ox, lz = c.z - oz;
      if (lx < -Rg || lz > Rg || lx > 1280 + Rg || -lz > 1280 + Rg) continue;
      const G = grid(m), A = m.instanceMatrix.array;
      for (let cj = Math.floor((lz - Rg) / CELL); cj <= Math.floor((lz + Rg) / CELL); cj++) for (let ci = Math.floor((lx - Rg) / CELL); ci <= Math.floor((lx + Rg) / CELL); ci++) {
        const cell = G.cells.get(ci + "," + cj);
        if (!cell) continue;
        for (const i of cell) {
          const dx = A[i * 16 + 12] + ox - c.x, dy = A[i * 16 + 13] + oy - c.y, dz = A[i * 16 + 14] + oz - c.z, d2 = dx * dx + dy * dy + dz * dz;
          if (d2 < Rg2) cand.push({ d2, m, i });
        }
      }
    }
    cand.sort((a, b) => a.d2 - b.d2);
    let inR = 0;
    while (inR < cand.length && cand[inR].d2 < R * R) inR++;
    const k = Math.min(cap, inR), rEff = !k ? 0 : k < cand.length ? (Math.sqrt(cand[k - 1].d2) + Math.sqrt(cand[k].d2)) / 2 : Rg;
    const IM = mesh.instanceMatrix.array, IC = mesh.instanceColor.array, NT = aNT.array, O = aO.array;
    for (let j = 0; j < k; j++) {
      const { m, i } = cand[j], A = m.instanceMatrix.array, W = m.matrixWorld.elements, C = m.instanceColor.array, S = m.geometry.attributes.aNT?.array;
      pine[j] = m.userData.pine ? m.userData.pine[i] : 0;
      for (let q = 0; q < 16; q++) IM[j * 16 + q] = A[i * 16 + q];
      O[j * 3] = W[12];
      O[j * 3 + 1] = W[13];
      O[j * 3 + 2] = W[14];
      IC[j * 3] = C[i * 3];
      IC[j * 3 + 1] = C[i * 3 + 1];
      IC[j * 3 + 2] = C[i * 3 + 2];
      for (let q = 0; q < 4; q++) NT[j * 4 + q] = S ? S[i * 4 + q] : 0;
    }
    mesh.count = k;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    aNT.needsUpdate = true;
    aO.needsUpdate = true;
    U.c.value.copy(c);
    U.r.value = rEff;
    stat = { n: k, cand: inR, r: +rEff.toFixed(1), ms: +(performance.now() - t0).toFixed(2) };
  }
  return { mesh, prep, update, stat: () => stat };
}
