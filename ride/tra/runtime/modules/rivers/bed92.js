;
(function() {
  const q = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
  const mode = +(q.get("bed92") ?? 1);
  if (!(mode >= 1 && mode <= 3)) return;
  const BED = /* @__PURE__ */ new Set([1, 34, 35]);
  const P = mode === 2 ? { R: 11, p: 0.5, minc: 14 } : { R: 6, p: 0.22, minc: 6 };
  const hash = (k) => {
    let h = Math.imul(k ^ 2654435769, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    return ((h ^ h >>> 16) >>> 0) / 4294967296;
  };
  const lkey = (L) => {
    let h = 2166136261;
    for (let k = 0; k < 4225; k++) h = Math.imul(h ^ L[k], 16777619);
    return (h >>> 0).toString(36);
  };
  const stats = { tiles: 0, bed: 0, water: 0, grass: 0, slope: 0, pond: 0, narrow: 0 };
  function fix(H, L, dump) {
    const seeds = dump ? null : globalThis.ponds92?.[lkey(L)];
    const out = new Uint8Array(4225);
    out.tone = new Float32Array(4225);
    let any = false;
    for (let k = 0; k < 4225; k++) if (L[k] === 0 && H[k] > 0) {
      any = true;
      break;
    }
    if (!any) return out;
    const isBed = (m) => L[m] === 0 && H[m] > 0 || BED.has(L[m] % 64) && L[m] !== 0;
    const cand = new Uint8Array(4225), pct = new Float32Array(4225).fill(-1);
    for (let k = 0; k < 4225; k++) {
      if (L[k] !== 0 || !(H[k] > 0)) continue;
      const i = k % 65, j = k / 65 | 0;
      let hmin = Infinity;
      for (let dj = -3; dj <= 3; dj++) for (let di = -3; di <= 3; di++) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii > 64 || jj > 64) continue;
        const m = ii + 65 * jj;
        if (isBed(m)) hmin = Math.min(hmin, H[m]);
      }
      if (H[k] - hmin > 4) {
        stats.slope++;
        continue;
      }
      cand[k] = 1;
    }
    {
      const keep = [];
      for (let k = 0; k < 4225; k++) {
        if (!cand[k]) continue;
        const i = k % 65, j = k / 65 | 0;
        let n = 0;
        for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
          const ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii > 64 || jj > 64) {
            n += 0.5;
            continue;
          }
          if (isBed(ii + 65 * jj)) n++;
        }
        if (n < 30) keep.push(k);
      }
      for (const k of keep) cand[k] = 0;
      stats.narrow += keep.length;
    }
    {
      const lab = new Uint8Array(4225);
      for (let k = 0; k < 4225; k++) {
        if (!cand[k] || lab[k]) continue;
        const st = [k], comp = [];
        lab[k] = 1;
        let i0 = 99, i1 = -1, j0 = 99, j1 = -1, edge = false;
        while (st.length) {
          const x = st.pop();
          comp.push(x);
          const i = x % 65, j = x / 65 | 0;
          i0 = Math.min(i0, i);
          i1 = Math.max(i1, i);
          j0 = Math.min(j0, j);
          j1 = Math.max(j1, j);
          if (i === 0 || j === 0 || i === 64 || j === 64) edge = true;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj;
            if (ii < 0 || jj < 0 || ii > 64 || jj > 64) continue;
            const m = ii + 65 * jj;
            if (cand[m] && !lab[m]) {
              lab[m] = 1;
              st.push(m);
            }
          }
        }
        if (edge && dump) dump.push(comp);
        const seeded = edge && seeds && comp.some((x) => seeds.includes(x));
        if (!edge && i1 - i0 <= 25 && j1 - j0 <= 25 || seeded) {
          for (const x of comp) cand[x] = 0;
          stats.pond += comp.length;
        }
      }
    }
    const R = P.R;
    for (let k = 0; k < 4225; k++) {
      if (!cand[k]) continue;
      const i = k % 65, j = k / 65 | 0;
      let n = 0, sx = 0, sy = 0, sz = 0, sxx = 0, syy = 0, sxy = 0, sxz = 0, syz = 0;
      const ms = [];
      for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
        if (di * di + dj * dj > R * R + R) continue;
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii > 64 || jj > 64) continue;
        const m = ii + 65 * jj;
        if (!isBed(m)) continue;
        const z = H[m];
        n++;
        sx += di;
        sy += dj;
        sz += z;
        sxx += di * di;
        syy += dj * dj;
        sxy += di * dj;
        sxz += di * z;
        syz += dj * z;
        ms.push(m, di, dj);
      }
      const mx = sx / n, my = sy / n, mz = sz / n;
      const cxx = sxx / n - mx * mx, cyy = syy / n - my * my, cxy = sxy / n - mx * my, cxz = sxz / n - mx * mz, cyz = syz / n - my * mz;
      const det = cxx * cyy - cxy * cxy;
      let b = 0, c2 = 0;
      if (Math.abs(det) > 1e-6) {
        b = (cxz * cyy - cyz * cxy) / det;
        c2 = (cyz * cxx - cxz * cxy) / det;
      }
      const a = mz - b * mx - c2 * my;
      const r0 = H[k] - a;
      let lo = 0, eq = 0;
      for (let t = 0; t < ms.length; t += 3) {
        const r = H[ms[t]] - (a + b * ms[t + 1] + c2 * ms[t + 2]);
        if (r < r0 - 0.05) lo++;
        else if (r <= r0 + 0.05) eq++;
      }
      pct[k] = (lo + eq * 0.5) / Math.max(1, n);
    }
    const nb4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], nb8 = [...nb4, [1, 1], [-1, -1], [1, -1], [-1, 1]];
    const inT = (i, j) => i >= 0 && j >= 0 && i <= 64 && j <= 64;
    const osm = (m) => L[m] !== 0 && L[m] % 64 === 1;
    let w = new Uint8Array(4225);
    for (let k = 0; k < 4225; k++) if (cand[k] && pct[k] < P.p) w[k] = 1;
    const w2 = new Uint8Array(4225);
    for (let k = 0; k < 4225; k++) {
      if (!cand[k]) continue;
      const i = k % 65, j = k / 65 | 0;
      let s = w[k], t = 1;
      for (const [di, dj] of nb8) {
        if (!inT(i + di, j + dj)) continue;
        const m = i + di + 65 * (j + dj);
        if (!cand[m] && !osm(m)) continue;
        t++;
        s += cand[m] ? w[m] : 1;
      }
      w2[k] = s * 2 > t ? 1 : 0;
    }
    w = w2;
    const seen = new Uint8Array(4225);
    for (let k = 0; k < 4225; k++) {
      if (!w[k] || seen[k]) continue;
      const st = [k], comp = [];
      seen[k] = 1;
      let touch = false;
      while (st.length) {
        const x = st.pop();
        comp.push(x);
        const i = x % 65, j = x / 65 | 0;
        if (i === 0 || j === 0 || i === 64 || j === 64) touch = true;
        for (const [di, dj] of nb8) {
          if (!inT(i + di, j + dj)) continue;
          const m = i + di + 65 * (j + dj);
          if (osm(m)) touch = true;
          if (w[m] && !seen[m]) {
            seen[m] = 1;
            st.push(m);
          }
        }
      }
      if (comp.length < P.minc && !touch) for (const x of comp) w[x] = 0;
    }
    for (let k = 0; k < 4225; k++) {
      if (!cand[k]) continue;
      stats.bed++;
      const i = k % 65, j = k / 65 | 0;
      let pick;
      if (w[k]) {
        pick = 1;
        stats.water++;
      } else {
        let near = false;
        for (const [di, dj] of nb8) {
          if (!inT(i + di, j + dj)) continue;
          const m = i + di + 65 * (j + dj);
          if (w[m] || osm(m)) {
            near = true;
            break;
          }
        }
        if (mode === 2) pick = near || pct[k] < 0.55 ? 34 : 35;
        else pick = near ? 34 : 35;
        if (mode === 3 && !near && pct[k] > 0.72) {
          const g2 = hash(Math.floor((i + 1) / 3) * 977 + Math.floor((j + 2) / 3) * 131 + 7);
          if (g2 < 0.5) {
            pick = 3;
            stats.grass++;
          }
        }
      }
      out[k] = pick;
      out.tone[k] = Math.max(0, Math.min(1, (pct[k] - P.p) / (1 - P.p)));
    }
    stats.tiles++;
    return out;
  }
  const memo = /* @__PURE__ */ new WeakMap();
  function c(H, L, Q) {
    let t = memo.get(L);
    if (!t) {
      t = fix(H, L);
      memo.set(L, t);
    }
    return t[Q];
  }
  const lin = (h) => [h >> 16, h >> 8 & 255, h & 255].map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const PAL = mode === 2 ? { wet: lin(9930857), dry: lin(13351311) } : { wet: lin(8748393), dry: lin(11642764) };
  const GRASS = lin(8096331);
  function col(H, L, Q) {
    const t = memo.get(L) || (memo.set(L, fix(H, L)), memo.get(L)), k = t[Q];
    if (!k || k === 1) return 0;
    if (k === 3) return { r: GRASS[0], g: GRASS[1], b: GRASS[2] };
    const x = k === 34 ? Math.min(t.tone[Q], 0.25) : t.tone[Q], a = x * x * (3 - 2 * x);
    return { r: PAL.wet[0] + (PAL.dry[0] - PAL.wet[0]) * a, g: PAL.wet[1] + (PAL.dry[1] - PAL.wet[1]) * a, b: PAL.wet[2] + (PAL.dry[2] - PAL.wet[2]) * a };
  }
  const g = globalThis.ground90;
  const ANCHOR = "f45*=valid45;", VANCHOR = "#include <begin_vertex>", GRAIN = "#include <alphamap_fragment>";
  stats.attached = 0;
  stats.compiled = 0;
  if (g?.wrap && g?.attach) {
    const wrap0 = g.wrap, attach0 = g.attach;
    g.wrap = function(mat, tile) {
      const m = wrap0.call(this, mat, tile);
      const d = tile?.data;
      if (m && d && d[0] && d[1]) {
        const f = fix(d[0], d[1]);
        memo.set(d[1], f);
        if (f.some((v) => v && v !== 1)) m.userData.bed92 = f;
      }
      return m;
    };
    g.attach = function(geo, mat) {
      const r = attach0.call(this, geo, mat);
      const f = mat?.userData?.bed92;
      if (!f || !geo?.attributes?.position) return r;
      const pos = geo.attributes.position, n = pos.count, out = new Float32Array(n);
      for (let v = 0; v < n; v++) {
        const i = Math.min(64, Math.max(0, Math.round(pos.getX(v) / 20))), j = Math.min(64, Math.max(0, Math.round(-pos.getZ(v) / 20)));
        const t = f[i + 65 * j];
        out[v] = t && t !== 1 ? 1 : 0;
      }
      geo.setAttribute("b92", new pos.constructor(out, 1));
      stats.attached++;
      if (!mat.userData.post92) {
        mat.userData.post92 = true;
        const key = mat.customProgramCacheKey();
        mat.customProgramCacheKey = () => key + "-b92";
        const desc = Object.getOwnPropertyDescriptor(mat, "onBeforeCompile");
        let inner = desc ? null : mat.onBeforeCompile, outer = null;
        const base = () => desc?.get ? desc.get() : inner;
        const make = (fn) => function(sh, rr) {
          fn?.call(this, sh, rr);
          if (sh.vertexShader.includes("vB92")) return;
          if (sh.fragmentShader.split(ANCHOR).length !== 2 || sh.vertexShader.split(VANCHOR).length !== 2) return;
          sh.vertexShader = "attribute float b92;\nvarying float vB92;\n" + sh.vertexShader.replace(VANCHOR, () => VANCHOR + "\n vB92=b92;");
          sh.fragmentShader = "varying float vB92;\n" + sh.fragmentShader.replace(ANCHOR, () => ANCHOR + "f45*=1.-smoothstep(0.,.3,vB92)*smoothstep(.0,.03,land45.g-land45.r)*smoothstep(-.006,.01,land45.b-land45.g);");
          // 近看才有的砂石顆粒與深淺斑塊；只畫在河床上
          if (sh.fragmentShader.split(GRAIN).length === 2) sh.fragmentShader = sh.fragmentShader.replace(GRAIN, () => `float bed92=clamp(vB92,0.,1.);
if(bed92>0.){
 float near92=1.-smoothstep(25.,110.,range45),mid92=1.-smoothstep(160.,600.,range45);
 vec3 far92=texture2D(meadow,xy45*.0093).rgb;
 float grain92=(texture2D(meadow,xy45*.83).g-.48)*.75*near92+(texture2D(meadow,mat2(.8,.6,-.6,.8)*xy45*.17).g-.48)*.6*mid92+(far92.g-.48)*.55;
 diffuseColor.rgb*=1.+bed92*clamp(grain92,-.4,.4);
 diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.84,.97,.7),bed92*.35*smoothstep(.02,.13,far92.b-.44));
}
` + GRAIN);
          stats.compiled++;
        };
        Object.defineProperty(mat, "onBeforeCompile", {
          configurable: true,
          get: () => outer || (outer = make(base())),
          set: (fn) => {
            if (desc?.set) desc.set(fn);
            else inner = fn;
            outer = null;
          }
        });
      }
      return r;
    };
  }
  globalThis.bed92 = { lkey, fix, c, col, stats, mode };
})();
