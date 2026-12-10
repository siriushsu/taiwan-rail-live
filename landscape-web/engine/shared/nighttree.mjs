import * as THREE from "../vendor/three.module.js";
export const NT_K = { rho: 0.053, wrap: 0.5, poolR: 10, poolK: 0.22, poolC: [1, 0.68, 0.4], floorK: 0.025, floorC: [1, 0.64, 0.34], bd0: 0.07, bd1: 0.32, ft0: 0.3, ft1: 0.7, off: 22, rd0: 20, rd1: 30, vmax: 2, cell: 64 };
export function parseNt(params) {
  const v = (params.has("nt") ? params.get("nt") : "1").toLowerCase(), all = v === "1" || v === "all";
  const lamp = all || v === "lamp", floor = all || v === "floor", on = lamp || floor;
  const num = (k, d) => {
    const x = params.get("nt" + k);
    return x != null && x !== "" && isFinite(+x) ? +x : d;
  };
  return { on, lamp, floor, key: on ? `-nt1${lamp ? "l" : ""}${floor ? "f" : ""}` : "", rho: num("rho", NT_K.rho), wrap: num("w", NT_K.wrap) };
}
const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const q8 = (v) => Math.min(127, Math.max(-127, Math.floor(v * 127 + 0.5)));
const maskAt = (mask, x, y) => {
  const { r, w, h } = mask, s = x / 1280 * w - 0.5, t = (1 - y / 1280) * h - 0.5, i0 = Math.floor(s), j0 = Math.floor(t), fs = s - i0, ft = t - j0;
  const c = (i, j) => r[Math.min(h - 1, Math.max(0, j)) * w + Math.min(w - 1, Math.max(0, i))];
  return ((c(i0, j0) * (1 - fs) + c(i0 + 1, j0) * fs) * (1 - ft) + (c(i0, j0 + 1) * (1 - fs) + c(i0 + 1, j0 + 1) * fs) * ft) / 255;
};
export const ntBuilt = (mask, x, y, K = NT_K) => {
  const o = K.off, foot = maskAt(mask, x, y), bd = (foot + maskAt(mask, x + o, y) + maskAt(mask, x - o, y) + maskAt(mask, x, y + o) + maskAt(mask, x, y - o)) * 0.2;
  return sstep(K.bd0, K.bd1, bd) * (1 - sstep(K.ft0, K.ft1, foot));
};
export function ntTreeLight(tr, n, lamps, pool, mask, K = NT_K) {
  const C = K.cell, G = Math.ceil(1280 / C), nl = Math.floor(lamps.length / 3), cells = Array.from({ length: G * G }, () => []);
  for (let k = 0; k < nl; k++) {
    const ci = Math.floor(lamps[k * 3] / C), cj = Math.floor(lamps[k * 3 + 1] / C);
    if (ci >= 0 && cj >= 0 && ci < G && cj < G) cells[cj * G + ci].push(k);
  }
  const out = new Int8Array(n * 4), R = K.poolR, R2 = R * R;
  for (let i = 0; i < n; i++) {
    const x = tr[i * 5], y = tr[i * 5 + 1], z = tr[i * 5 + 2] + 0.8 * tr[i * 5 + 4], rad = tr[i * 5 + 3], ci = Math.floor(x / C), cj = Math.floor(y / C);
    let vx = 0, vy = 0, vz = 0, rmin = Infinity;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const a = ci + di, b = cj + dj;
      if (a < 0 || b < 0 || a >= G || b >= G) continue;
      for (const k of cells[b * G + a]) {
        const dx = lamps[k * 3] - x, dy = lamps[k * 3 + 1] - y, r = Math.sqrt(dx * dx + dy * dy);
        if (r < rmin) rmin = r;
        if (!pool[k] || r >= R + rad) continue;
        const rr = Math.max(0, r - rad), u = 1 - rr * rr / R2, w = u * u, dz = lamps[k * 3 + 2] - z, d = Math.max(1e-6, Math.sqrt(dx * dx + dy * dy + dz * dz));
        vx += w * dx / d;
        vy += w * dy / d;
        vz += w * dz / d;
      }
    }
    out[i * 4] = q8(vx / K.vmax);
    out[i * 4 + 1] = q8(vy / K.vmax);
    out[i * 4 + 2] = q8(vz / K.vmax);
    out[i * 4 + 3] = Math.min(126, q8(Math.max(mask ? ntBuilt(mask, x, y, K) : 0, 1 - sstep(K.rd0, K.rd1, rmin))));
  }
  return out;
}
const treeOf = (m, o, tr, i) => {
  tr[i * 5] = m[o + 12];
  tr[i * 5 + 1] = -m[o + 14];
  tr[i * 5 + 2] = m[o + 13];
  tr[i * 5 + 3] = Math.sqrt(m[o] * m[o] + m[o + 2] * m[o + 2]);
  tr[i * 5 + 4] = m[o + 5];
};
let ntCv = null;
export function ntMask(img) {
  if (!img?.width) return null;
  const w = img.width, h = img.height;
  if (img.data instanceof Uint8Array) {
    const channels = img.data.length / (w * h), r2 = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const row = (h - 1 - y) * w * channels;
      for (let x = 0; x < w; x++) r2[y * w + x] = img.data[row + x * channels];
    }
    return { r: r2, w, h };
  }
  ntCv ||= document.createElement("canvas");
  if (ntCv.width !== w || ntCv.height !== h) {
    ntCv.width = w;
    ntCv.height = h;
  }
  const cx = ntCv.getContext("2d", { willReadFrequently: true });
  cx.drawImage(img, 0, 0);
  const d = cx.getImageData(0, 0, w, h).data, r = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) r[i] = d[i * 4];
  return { r, w, h };
}
export function ntAttach(NT, mesh, t, treeLo, treeHi) {
  if (!NT.on) return 0;
  const lp = t.group.children.find((o) => o.isPoints && o.geometry?.attributes?.aSeed), P = lp ? lp.geometry.attributes.position.array : new Float32Array(0), nl = P.length / 3;
  const lamps = new Float64Array(nl * 3), pool = new Uint8Array(nl), poolSet = /* @__PURE__ */ new Set();
  if (t.pools) for (let k = 0; k < t.pools.length; k += 3) poolSet.add(t.pools[k] + "," + t.pools[k + 1]);
  for (let k = 0; k < nl; k++) {
    lamps[k * 3] = P[k * 3];
    lamps[k * 3 + 1] = -P[k * 3 + 2];
    lamps[k * 3 + 2] = P[k * 3 + 1];
    pool[k] = poolSet.has(lamps[k * 3] + "," + lamps[k * 3 + 1]) ? 1 : 0;
  }
  const M = mesh.userData.mt, nAll = mesh.instanceMatrix.count, n0 = M ? M.n : nAll, m = mesh.instanceMatrix.array, tr = new Float64Array(n0 * 5);
  for (let i = 0; i < n0; i++) treeOf(m, i * 16, tr, i);
  const t0 = performance.now(), mask = NT.floor ? ntMask(t.textures?.[1]?.image) : null, t1 = performance.now();
  const a0 = ntTreeLight(tr, n0, lamps, pool, mask), arr = new Int8Array(nAll * 4);
  arr.set(a0);
  if (M && M.E) {
    const te = new Float64Array(M.E * 5);
    for (let i = 0; i < M.E; i++) treeOf(M.em, i * 16, te, i);
    M.ntO = a0;
    M.ntX = ntTreeLight(te, M.E, lamps, pool, mask);
  }
  mesh.userData.ntMs = [+(t1 - t0).toFixed(2), +(performance.now() - t1).toFixed(2)];
  const attr = new THREE.InstancedBufferAttribute(arr, 4, true), lo = treeLo.clone(), hi = treeHi === treeLo ? lo : treeHi.clone();
  lo.setAttribute("aNT", attr);
  if (hi !== lo) hi.setAttribute("aNT", attr);
  mesh.geometry = lo;
  mesh.userData.ntG = [lo, hi];
  mesh.addEventListener("dispose", () => {
    lo.dispose();
    hi.dispose();
  });
  const gb = (g) => Object.values(g.attributes).reduce((s, a) => s + (a.isInstancedBufferAttribute ? 0 : a.array.byteLength), 0);
  return arr.byteLength + gb(lo) + (hi !== lo ? gb(hi) : 0);
}
export function ntSlots(mesh, M, act, h) {
  if (!M?.ntO) return;
  const A = mesh.geometry.attributes.aNT;
  if (!A) return;
  const a = A.array;
  a.set(M.ntO.subarray(0, h * 4), 0);
  act.forEach((k, i) => a.set(M.ntX.subarray(k * 4, k * 4 + 4), (h + i) * 4));
  a.set(M.ntO.subarray(h * 4, M.n * 4), (h + act.length) * 4);
  A.needsUpdate = true;
}
const rep = (s, a, b) => {
  if (!s.includes(a)) throw Error("夜間樹冠（nt）著色器對不上：" + a.slice(0, 60));
  return s.replace(a, b);
};
const f4 = (x) => x.toFixed(4);
export function ntWrapTree(mat, NT, U) {
  if (!NT.on) return;
  const lamp = NT.lamp && !!(U.lampOn && U.poolD), floor = NT.floor, w = NT.wrap, ri = 1 / NT.rho;
  const LC = NT_K.poolC.map((c) => f4(c * NT_K.poolK * ri)).join(", "), FC = NT_K.floorC.map((c) => f4(c * NT_K.floorK * ri)).join(", ");
  const ob = mat.onBeforeCompile, k0 = mat.customProgramCacheKey();
  mat.onBeforeCompile = function(sh, r) {
    ob.call(this, sh, r);
    sh.uniforms.uNtNight = U.night;
    if (lamp) {
      sh.uniforms.uNtLampOn = U.lampOn;
      sh.uniforms.uNtPoolD = U.poolD;
    }
    sh.vertexShader = rep(sh.vertexShader, "#include <common>", "#include <common>\nattribute vec4 aNT; varying vec4 vNtV;");
    sh.vertexShader = rep(sh.vertexShader, "#include <begin_vertex>", `#include <begin_vertex>
  vNtV = vec4(mat3(viewMatrix) * vec3(aNT.x, aNT.z, -aNT.y) * ${f4(NT_K.vmax)}, aNT.w);   // 夜間樹冠：燈的方向×強度（東北上 → three）、底光`);
    sh.fragmentShader = rep(sh.fragmentShader, "#include <common>", `#include <common>
uniform float uNtNight;${lamp ? " uniform float uNtLampOn, uNtPoolD;" : ""} varying vec4 vNtV;`);
    sh.fragmentShader = rep(sh.fragmentShader, "#include <emissivemap_fragment>", `#include <emissivemap_fragment>
  { vec3 ntE = vec3(0.);${lamp ? `
    float ntL = length(vNtV.xyz), ntLit = max(0., dot(normal, vNtV.xyz) + ${f4(w)} * ntL) * ${f4(1 / (1 + w))} * (1. - smoothstep(uNtPoolD, uNtPoolD * 1.3, length(vViewPosition)));
    ntE += vec3(${LC}) * (ntLit * uNtLampOn);` : ""}${floor ? `
    ntE += vec3(${FC}) * (vNtV.w * uNtNight);` : ""}
    float ntY = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)); vec3 ntD = mix(vec3(ntY), diffuseColor.rgb, .5) * min(1., ${f4(NT_K.rho * 1.5)} / max(ntY, .0001));   // 亮的（淺綠）樹不再被 ÷ρref 放大成螢光綠：亮度封頂 1.5ρref、彩度減半
    totalEmissiveRadiance += ntD * ntE; }   // 夜間樹冠（nt）：路燈照亮一側＋城市底光，樹的顏色÷ρref`);
  };
  mat.customProgramCacheKey = () => k0 + NT.key;
  mat.needsUpdate = true;
}
