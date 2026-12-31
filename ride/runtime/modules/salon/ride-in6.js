// 車廂內裝的細修。內裝是一整塊合併好的網格：照顏色與尺寸認出零件，收起、改色或改形，再補上新的零件。
// 材質沿用原本的，另外接上幾樣紋理：地板映出車頂燈、椅布花紋、碎石地板。出錯就整組拆掉，回到原本的內裝。
(() => {
  "use strict";
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const mix = (a, b, t) => a + (b - a) * t;
  // 零件的細緻程度跟著車窗畫質走。觸控裝置最多用到標準；單獨開車窗頁沒有分級。
  const level = window.rideQuality?.loaded || "fine", tier = level === "light" ? level :
    level === "fine" && !matchMedia("(pointer: coarse)").matches ? level : "standard";
  const S = { on: true, error: null, id: null, ms: 0, parts: 0, tris: 0 };
  let T = null, rig = null;

  // ───────────────────────── 拆零件 ─────────────────────────
  // 座標是車廂自己的公尺：地板 y=0、車廂正中 x=0、z 向車尾。合併時同一個零件的頂點連在一起，所以記起訖就夠。
  class Book {
    constructor(mesh) {
      const g = mesh.geometry, A = g.attributes; this.mesh = mesh; this.g = g;
      this.P = A.position.array; this.N = A.normal.array; this.U = A.uv.array; this.I = g.index.array;
      if (A.color) this.C = A.color.array; else { const c = mesh.material.color; this.C = new Float32Array(this.P.length); for (let i = 0; i < this.C.length; i += 3) { this.C[i] = c.r; this.C[i + 1] = c.g; this.C[i + 2] = c.b; } }
      this.runs = new Map(); this.cut = new Map(); this.kept = []; this.used = new Set(); this.col = new T.Color();
      const C = this.C, n = C.length / 3; let a = 0, k = 0;
      for (let i = 1; i <= n; i++) {
        if (i < n && C[i * 3] === C[a * 3] && C[i * 3 + 1] === C[a * 3 + 1] && C[i * 3 + 2] === C[a * 3 + 2]) continue;
        const h = this.col.setRGB(C[a * 3], C[a * 3 + 1], C[a * 3 + 2]).getHex(), t0 = k; while (k < this.I.length && this.I[k] < i) k += 3;
        let r = this.runs.get(h); if (!r) this.runs.set(h, r = []); r.push([a, i, t0, k]); a = i;
      }
    }
    // 同色的連續段再用共用的頂點切成一個一個零件。
    parts(hex) {
      let L = this.cut.get(hex); if (L) return L; this.cut.set(hex, L = []);
      const { P, I, U } = this;
      for (const [a, b, t0, t1] of this.runs.get(hex) || []) {
        const up = new Int32Array(b - a), H = new Map(); for (let i = 0; i < up.length; i++) up[i] = i;
        const f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
        for (let i = a; i < b; i++) {
          const k = (Math.round(P[i * 3 + 2] * 2e3) * 16384 + Math.round(P[i * 3 + 1] * 2e3)) * 16384 + Math.round(P[i * 3] * 2e3), h = H.get(k);
          if (h === undefined) H.set(k, i - a); else up[f(i - a)] = f(h);
        }
        for (let t = t0; t < t1; t += 3) { const q = f(I[t] - a); up[f(I[t + 1] - a)] = q; up[f(I[t + 2] - a)] = q; }
        for (let s = a, i = a + 1; i <= b; i++) if (i === b || f(i - a) !== f(s - a)) {
          const lo = [9, 9, 99], hi = [-9, -9, -99];
          for (let v = s; v < i; v++) for (let d = 0; d < 3; d++) {
            const q = P[v * 3 + d]; if (q < lo[d]) lo[d] = q; if (q > hi[d]) hi[d] = q;
          }
          L.push({ a: s, b: i, n: i - s, hex, type: Math.floor(U[s * 2] / 4), w: hi[0] - lo[0], h: hi[1] - lo[1], d: hi[2] - lo[2],
            x: (lo[0] + hi[0]) / 2, y: (lo[1] + hi[1]) / 2, z: (lo[2] + hi[2]) / 2, lo, hi }); s = i;
        }
      }
      return L;
    }
    pick(hex, f = () => true) { return [].concat(hex).flatMap(h => this.parts(h)).filter(f); }
    keep(p) {
      if (p.kept) return; p.kept = true; S.parts++;
      for (const [k, s] of [["P", 3], ["N", 3], ["U", 2], ["C", 3]]) this.kept.push([this[k], p.a * s, this[k].slice(p.a * s, p.b * s)]);
    }
    // 收成一點就看不見。C321 的零件頂點不連續，會切成碎片，要給同一個 to 才不會在碎片之間留下殘面。
    hide(L, to) { for (const p of L) { this.keep(p); this.used.add("position"); const q = to || this.P.slice(p.a * 3, p.a * 3 + 3); for (let i = p.a; i < p.b; i++) this.P.set(q, i * 3); p.gone = true; } }
    tint(L, hex, type) {
      const c = this.col.setHex(hex);
      for (const p of L) { this.keep(p); this.used.add("color"); for (let i = p.a; i < p.b; i++) { this.C[i * 3] = c.r; this.C[i * 3 + 1] = c.g; this.C[i * 3 + 2] = c.b; } if (type != null) this.kind([p], type); }
    }
    kind(L, type) { for (const p of L) { this.keep(p); this.used.add("uv"); for (let i = p.a; i < p.b; i++) this.U[i * 2] = type * 4 + .5; } }
    bend(L, f) { for (const p of L) { this.keep(p); this.used.add("position"); for (let i = p.a; i < p.b; i++) { const q = f(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2], p); this.P.set(q, i * 3); } } }
    send() { for (const k of this.used) { const a = k === "index" ? this.g.index : this.g.attributes[k]; if (a) a.needsUpdate = true; } }
    back() { for (const [a, i, old] of this.kept) a.set(old, i); this.send(); this.kept.length = 0; }
  }

  // ───────────────────────── 補零件 ─────────────────────────
  // 新零件全部併成一塊，跟原本的內裝用同一種材質，所以光線、反射、色調都一致。
  class Kit {
    constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.col = new T.Color(); this.v = new T.Vector3(); this.m = null; this.nm = new T.Matrix3(); this.at(null); }
    at(m) { this.m = m; if (m) this.nm.getNormalMatrix(m); return this; }
    put(x, y, z, nx, ny, nz, u, v) {
      const w = this.v.set(x, y, z); if (this.m) w.applyMatrix4(this.m); this.p.push(w.x, w.y, w.z);
      w.set(nx, ny, nz); if (this.m) w.applyMatrix3(this.nm); w.normalize(); this.n.push(w.x, w.y, w.z);
      this.u.push(u, v); this.c.push(this.col.r, this.col.g, this.col.b);
    }
    // 四角依逆時針給，正面朝看的人。
    quad(a, b, c, d, hex, type, uv) {
      this.col.setHex(hex); const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], s = this.p.length / 3,
        n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      [a, b, c, d].forEach((q, k) => this.put(q[0], q[1], q[2], n[0], n[1], n[2], uv ? 44 + uv[k === 1 || k === 2 ? 2 : 0] : type * 4 + .5, uv ? uv[k > 1 ? 3 : 1] : .5));
      this.i.push(s, s + 1, s + 2, s, s + 2, s + 3);
    }
    box(x, y, z, w, h, d, hex, type = 9) {
      const a = x - w / 2, b = x + w / 2, e = y - h / 2, f = y + h / 2, g = z - d / 2, k = z + d / 2;
      this.quad([a, e, k], [b, e, k], [b, f, k], [a, f, k], hex, type); this.quad([b, e, g], [a, e, g], [a, f, g], [b, f, g], hex, type);
      this.quad([b, e, k], [b, e, g], [b, f, g], [b, f, k], hex, type); this.quad([a, e, g], [a, e, k], [a, f, k], [a, f, g], hex, type);
      this.quad([a, f, k], [b, f, k], [b, f, g], [a, f, g], hex, type); this.quad([a, e, g], [b, e, g], [b, e, k], [a, e, k], hex, type);
    }
    // 沿 x 拉長的斷面。輪廓點是 [y, z]，順著外側走；round 為真時轉角的法線平滑相接。
    strip(L, x0, x1, hex, type, round = true) {
      this.col.setHex(hex); const N = L.slice(1).map((q, i) => { const y = q[0] - L[i][0], z = q[1] - L[i][1], l = Math.hypot(y, z) || 1; return [z / l, -y / l]; });
      L.forEach((q, i) => {
        const s = this.p.length / 3, a = N[Math.max(0, i - 1)], b = N[Math.min(N.length - 1, i)];
        if (round) { for (const x of [x0, x1]) this.put(x, q[0], q[1], 0, a[0] + b[0], a[1] + b[1], type * 4 + .5, .5); if (i) this.i.push(s - 2, s + 1, s - 1, s - 2, s, s + 1); }
        else if (i) {
          const t = this.p.length / 3, p = L[i - 1];
          for (const [x, r] of [[x0, p], [x1, p], [x1, q], [x0, q]]) this.put(x, r[0], r[1], 0, a[0], a[1], type * 4 + .5, .5);
          this.i.push(t, t + 2, t + 1, t, t + 3, t + 2);
        }
      });
    }
    // 繞著軸轉一圈的零件（把手、圓盤）。輪廓點是 [半徑, 高]，軸向 up 為 1 是 y、2 是 z。
    lathe(x, y, z, L, seg, hex, type, up = 1) {
      this.col.setHex(hex); const s = this.p.length / 3;
      L.forEach(([r, h], i) => {
        const p = L[Math.max(0, i - 1)], q = L[Math.min(L.length - 1, i + 1)], dr = q[0] - p[0], dh = q[1] - p[1];
        for (let k = 0; k <= seg; k++) {
          const a = k / seg * Math.PI * 2, c = Math.cos(a), t = Math.sin(a);
          up === 1 ? this.put(x + r * c, y + h, z - r * t, dh * c, -dr, -dh * t, type * 4 + .5, .5) : this.put(x + r * c, y + r * t, z + h, dh * c, dh * t, -dr, type * 4 + .5, .5);
          if (i && k) { const o = s + i * (seg + 1) + k; this.i.push(o - seg - 2, o - seg - 1, o, o - seg - 2, o, o - 1); }
        }
      });
    }
    // 沿著一條空間曲線走的扁帶。寬 w 沿著 z、厚 t 朝外。
    loop(L, w, t, hex, type) {
      this.col.setHex(hex); const s = this.p.length / 3, n = L.length;
      L.forEach((q, i) => {
        const a = L[(i + n - 1) % n], b = L[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ox = dy / l, oy = -dx / l;
        for (const [e, f, nx, nz] of [[1, 1, 1, .5], [1, -1, 1, -.5], [-1, -1, -1, -.5], [-1, 1, -1, .5]])
          this.put(q[0] + ox * t / 2 * e, q[1] + oy * t / 2 * e, (q[2] || 0) + w / 2 * f, ox * nx, oy * nx, nz, type * 4 + .5, .5);
        const o = s + i * 4, m = s + (i + 1) % n * 4;
        for (let k = 0; k < 4; k++) { const e = (k + 1) % 4; this.i.push(o + k, m + e, m + k, o + k, o + e, m + e); }
      });
    }
    // 有厚度的平板，輪廓是 xy 平面上的凸多邊形。
    slab(L, z, t, hex, type) {
      const n = L.length, area = L.reduce((s, q, i) => s + q[0] * L[(i + 1) % n][1] - L[(i + 1) % n][0] * q[1], 0); if (area < 0) L = [...L].reverse(); this.col.setHex(hex);
      for (const e of [1, -1]) {
        const v = this.p.length / 3; for (const q of L) this.put(q[0], q[1], z + e * t / 2, 0, 0, e, type * 4 + .5, .5);
        for (let i = 1; i < n - 1; i++) e > 0 ? this.i.push(v, v + i, v + i + 1) : this.i.push(v, v + i + 1, v + i);
      }
      L.forEach((q, i) => { const w = L[(i + 1) % n], a = z - t / 2, b = z + t / 2; this.quad([...q, a], [...w, a], [...w, b], [...q, b], hex, type); });
    }
    // 沿著曲線走的圓管，曲線躺在 xy 平面上；open 為真時頭尾不相接。
    tube(L, r, sides, hex, type, open = false) {
      this.col.setHex(hex); const s = this.p.length / 3, n = L.length;
      L.forEach((q, i) => {
        const a = L[open ? Math.max(0, i - 1) : (i + n - 1) % n], b = L[open ? Math.min(n - 1, i + 1) : (i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ox = dy / l, oy = -dx / l, m = s + (i + 1) % n * sides, o = s + i * sides;
        for (let k = 0; k < sides; k++) {
          const t = k / sides * Math.PI * 2, c = Math.cos(t), z = Math.sin(t), e = (k + 1) % sides; this.put(q[0] + ox * r * c, q[1] + oy * r * c, r * z, ox * c, oy * c, z, type * 4 + .5, .5);
          if (!open || i < n - 1) this.i.push(o + k, m + e, m + k, o + k, o + e, m + e);
        }
      });
    }
    // 近乎直立的管子，點列是 [x, y, z]。
    pipe(L, r, sides, hex, type) {
      this.col.setHex(hex); const s = this.p.length / 3;
      L.forEach((q, i) => {
        for (let k = 0; k < sides; k++) {
          const t = k / sides * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); this.put(q[0] + r * c, q[1], q[2] + r * z, c, 0, z, type * 4 + .5, .5);
          if (i) { const e = (k + 1) % sides, o = s + (i - 1) * sides, m = o + sides; this.i.push(o + k, m + k, m + e, o + k, m + e, o + e); }
        }
      });
    }
    // 四邊收圓的厚墊（椅面、椅背）：x 左右置中、y 由 0 往上、正面朝 +z，厚度往後。
    pad(w, h, t, r, hex, type) {
      const n = tier === "light" ? 2 : 4, e = t * .45, rim = [], s = this.p.length / 3; this.col.setHex(hex);
      for (const [x, y, q] of [[w / 2 - r, h - r, 0], [r - w / 2, h - r, 1], [r - w / 2, r, 2], [w / 2 - r, r, 3]]) for (let k = 0; k <= n; k++) { const a = (q + k / n) * Math.PI / 2; rim.push([x, y, Math.cos(a), Math.sin(a)]); }
      const m = rim.length;
      [[-e, 0, 1], [-e * .3, -t * .1, .72], [0, -t * .36, .12], [0, -t * .64, -.12], [-e * .3, -t * .9, -.72], [-e, -t, -1]].forEach(([g, z, d], i) => {
        const f = Math.sqrt(1 - d * d); for (const [x, y, a, b] of rim) this.put(x + a * (r + g), y + b * (r + g), z, a * f, b * f, d, type * 4 + .5, .5);
        if (i) for (let k = 0; k < m; k++) { const j = (k + 1) % m, o = s + (i - 1) * m, c = o + m; this.i.push(o + k, c + k, c + j, o + k, c + j, o + j); }
      });
      const c = s + 5 * m; for (let k = 1; k < m - 1; k++) { this.i.push(s, s + k, s + k + 1); this.i.push(c, c + k + 1, c + k); }
    }
    mesh(material) {
      const g = new T.BufferGeometry(); for (const [k, a, s] of [["position", this.p, 3], ["normal", this.n, 3], ["uv", this.u, 2], ["color", this.c, 3]]) g.setAttribute(k, new T.BufferAttribute(new Float32Array(a), s));
      g.setIndex(this.i); const m = new T.Mesh(g, material); m.name = "內裝細修"; m.matrixAutoUpdate = false; S.tris = this.i.length / 3; return m;
    }
  }

  // ───────────────────────── 材質 ─────────────────────────
  // 種類接在原本的編號後面：31 紫底小飛鳥紋椅布、18 直條椅布、19 旗形花椅布、20 發光燈板、21 橫肋頂板、22 色塊椅布、23 上下兩色椅面、24 亮面塑膠。
  const U = {
    in6A: { value: null }, // 燈管內緣、外緣（離車廂正中）、高度、倒影強度
    in6B: { value: null }, // 碎石的密度、格距、車廂半寬、椅面換色的高度
    in6C: { value: null }, in6D: { value: null }, // 碎石兩色；椅面換色時 in6D 是上半
    in6O: { value: 0 } // 地板的高度
  };
  const LOOK = `
 {
  float t6=floor(vIn6.w+.5);vec3 P6=vIn6.xyz;
  vec3 d6=-inverseTransformDirection(normalize(vViewPosition),viewMatrix);
  float side6=abs(P6.x);
  vec3 g6=abs(normalize(cross(dFdx(P6),dFdy(P6))));
  vec2 flat6=g6.x>.72?P6.zy:g6.y>.72?P6.xz:P6.xy;
  if(t6==6.){
   vec2 tile6=abs(fract((P6.xz+vec2(0.,.73))/vec2(1.51,1.92))-.5)*vec2(1.51,1.92),ta6=fwidth(P6.xz)*.7+.0007;
   float seam6=max(1.-smoothstep(.0011,.0011+ta6.x,tile6.x),1.-smoothstep(.0011,.0011+ta6.y,tile6.y))*clamp(.0022/max(ta6.x,ta6.y),.25,1.);
   float worn6=noise6(P6.xz*vec2(3.1,.9))*.6+noise6(P6.xz*vec2(9.,3.3))*.4;
   outgoingLight=base6*(.93+.10*worn6+(hash6(floor(P6.xz*322.))-.5)*.16*clamp(1.6-length(fwidth(P6.xz))*260.,0.,1.))*(1.-.22*seam6);
   #ifndef LITE135
   if(in6B.x>0.){
    vec2 q=P6.xz/in6B.y,c=floor(q);float h=hash6(c),k=hash6(c+17.3),aa=length(fwidth(q));
    vec2 o=(fract(q)-.5-(vec2(hash6(c+3.1),hash6(c+7.7))-.5)*.5)*vec2(1.,mix(.7,1.5,k));
    float r=mix(.10,.30,k*k),chip=step(1.-in6B.x,h)*(1.-smoothstep(r-aa,r+aa,length(o)))*clamp(1.7-aa*2.,0.,1.);
    outgoingLight=mix(outgoingLight,(hash6(c+5.9)<.62?in6C:in6D)*LIT6,chip*.85);
   }
   #endif
   // 車頂燈在地板上的倒影：反射線到燈管高度時落在哪裡，離得越遠越糊，磨過的地方再散開一點。
   float up6=max(-d6.y,.03),run6=(in6A.z-P6.y)/up6;
   float wave6=(noise6(P6.xz*vec2(4.,1.1))-.5)*.011;
   float at6=abs(P6.x+(d6.x+wave6)*run6),soft6=.045+(.034+.018*worn6)*run6;
   float lamp6=smoothstep(in6A.x-soft6,in6A.x+soft6*.6,at6)*(1.-smoothstep(in6A.y-soft6*.6,in6A.y+soft6,at6));
   float f6=.035+.62*pow(1.-up6,4.5);
   outgoingLight*=.52+.48*smoothstep(0.,.42,in6B.z-side6);outgoingLight+=vec3(1.,.985,.94)*lamp6*f6*(.82+.3*worn6)*in6A.w*smoothstep(0.,.3,in6B.z-side6);
  }else if(t6==18.){
   // 深灰底，淺灰與紫灰細直條；遠看收斂成平均色。
   float x=fract(P6.x*31.),aa=fwidth(P6.x*31.);
   #define BAR(c,w) (smoothstep(w+aa,w-aa,abs(x-c)))
   vec3 s=base6;s=mix(s,base6*2.3+vec3(.05,.05,.052),BAR(.16,.035));s=mix(s,base6*1.45+vec3(.022,.018,.034),BAR(.50,.07));s=mix(s,base6*1.9+vec3(.03,.03,.034),BAR(.66,.022));s=mix(s,base6*.6,BAR(.84,.06));
   outgoingLight=mix(s,base6*1.32+vec3(.012,.01,.014),clamp(aa*1.6-.35,0.,1.))*(1.+(hash6(floor(P6.xy*430.))-.5)*.16*clamp(1.4-aa*4.,0.,1.));
  }else if(t6==31.){
   // 紫布上稀疏的小勾紋，金色與淺藍輪流
   vec2 q=flat6*vec2(11.,13.),aa=fwidth(q);q.x+=.5*mod(floor(q.y),2.);vec2 c=floor(q),f=fract(q)-.5+(vec2(hash6(c),hash6(c+5.3))-.5)*.34;float w=.016+max(aa.x,aa.y)*.5;f.x+=f.y*.45;
   float a6=(1.-smoothstep(w,w*2.,abs(f.x-.07*sin(f.y*14.))))*smoothstep(.15,.11,abs(f.y))*clamp(1.15-max(aa.x,aa.y)*2.6,0.,1.);
   outgoingLight=mix(base6*(.95+.10*noise6(flat6*vec2(170.,170.))),(mod(c.x+c.y,2.)<.5?vec3(.72,.55,.38):vec3(.42,.50,.78))*max(LIT6,.4),a6*.42);
  }else if(t6==19.){
   // 湖水綠底，米色、灰藍、淺綠的旗形小塊，每塊隨機轉向。
   vec3 lit=base6/max(diffuseColor.rgb,vec3(.004));float aa=length(fwidth(flat6))*17.,far6=clamp(aa*1.6-.4,0.,1.);
   vec3 cloth=base6*.93;
   for(int i=0;i<2;i++){
    vec2 q=flat6*17.+float(i)*vec2(.47,.53);q.x+=.37*floor(q.y);vec2 c=floor(q)+float(i)*41.;float h=hash6(c),o=hash6(c+9.7);
    vec2 f=fract(q)-.5-(vec2(o,fract(o*17.))-.5)*.16;if(h<.5)f=f.yx;if(fract(h*7.)<.5)f=-f;if(fract(h*3.)<.5)f.y=-f.y;
    float z=mix(.8,1.1,fract(o*5.)),m=smoothstep(.27*z+aa,.27*z-aa,abs(f.x))*smoothstep(.20*z+aa,.20*z-aa,abs(f.y+.10*f.x))*smoothstep(-aa,aa,f.x+.27*z-(.20*z-abs(f.y))*.8);
    float n=fract(h*13.);vec3 k=n<.36?vec3(.31,.36,.22):n<.68?vec3(.14,.21,.26):vec3(.17,.34,.31);
    cloth=mix(cloth,k*lit*(.9+.2*fract(o*31.)),m*.74*(1.-far6)*step(.10,fract(h*31.)));
   }
   outgoingLight=mix(cloth,cloth+lit*vec3(.040,.034,.012),far6)*(1.+(hash6(floor(flat6*430.))-.5)*.2*clamp(1.4-aa*5.,0.,1.));
  }else if(t6==20.){
   outgoingLight=diffuseColor.rgb*(1.02-.1*pow(abs(dot(normalize(vViewPosition),normal)),2.));
  }else if(t6==21.){
   float z=P6.z*21.,aa=fwidth(z);outgoingLight=base6*(1.+.16*sin(z*6.2832)*clamp(1.3-aa*2.2,0.,1.));
  }else if(t6==22.){
   // 深藍絨布上的長短色塊。
   vec2 q=flat6*34.;float r=floor(q.y*.5);q.x+=r*1.7;vec2 c=vec2(floor(q.x*.5),r),f=fract(q*.5);
   float h=hash6(c),aa=length(fwidth(q))*.5;
   float m=step(.42,h)*smoothstep(.08-aa,.08+aa,f.x)*smoothstep(.92+aa,.92-aa,f.x)*smoothstep(.22-aa,.22+aa,f.y)*smoothstep(.62+aa,.62-aa,f.y);
   vec3 k=base6*mix(vec3(1.7,1.75,2.),vec3(2.5,2.1,2.7),fract(h*9.))+vec3(.01,.012,.03);
   outgoingLight=mix(mix(base6,k,m*.75),base6*1.32,clamp(aa*1.8-.5,0.,1.));
  }else if(t6==23.){
   vec3 lit=base6/max(diffuseColor.rgb,vec3(.004));float y=in6B.w,aa=fwidth(P6.y)+.0015;
   outgoingLight=mix(outgoingLight,in6D*lit*1.02,smoothstep(y-aa,y+aa,P6.y));
   outgoingLight*=1.-.28*smoothstep(.006+aa,.001,abs(P6.y-y));
  }else if(t6==24.){
   // 射出成形的亮面椅，映出一條車頂燈。
   vec3 r=reflect(d6,n6);float run=(in6A.z-P6.y)/max(r.y,.05),x=abs(P6.x+r.x*run),w=.05+.07*run;
   float lamp=smoothstep(in6A.x-w,in6A.x+w*.5,x)*(1.-smoothstep(in6A.y-w*.5,in6A.y+w,x))*smoothstep(.02,.2,r.y);
   outgoingLight+=vec3(1.,.985,.94)*lamp*(.10+.5*pow(1.-clamp(-dot(d6,n6),0.,1.),3.));
  }
  // 燈在車頂，越靠地板越暗；燈管旁的頂板最亮，牆頂轉角收一點。
  if(t6!=6.&&t6!=20.&&t6!=10.&&t6!=11.){
   outgoingLight*=mix(.80,1.,smoothstep(.05,1.25,P6.y));
   float gap6=max(max(in6A.x-side6,side6-in6A.y),0.),top6=smoothstep(in6A.z-.22,in6A.z-.02,P6.y);
   outgoingLight*=mix(vec3(1.),vec3(1.12,1.05,.985),smoothstep(.1,-.55,n6.y)*smoothstep(1.5,1.9,P6.y));
   outgoingLight*=1.+top6*(.20*exp(-gap6*5.)-.10*smoothstep(in6B.z-.42,in6B.z,side6));
  }
 }`;
  const HASH = `uniform vec4 in6A,in6B;uniform vec3 in6C,in6D;uniform float in6S;varying vec4 vIn6;
 float hash6(vec2 x){vec3 p=fract(vec3(x.xyx)*vec3(.1031,.103,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
 float noise6(vec2 x){vec2 i=floor(x),f=fract(x);f*=f*(3.-2.*f);return mix(mix(hash6(i),hash6(i+vec2(1.,0.)),f.x),mix(hash6(i+vec2(0.,1.)),hash6(i+1.),f.x),f.y);}
`;
  function dress(m) {
    const v = m.clone(), woven = stock()?.salon, key = m.customProgramCacheKey() + (woven ? "|" + (stock().coach.key || "coach") : "");
    v.onBeforeCompile = (sh, r) => {
      m.onBeforeCompile(sh, r);
      const known = sh.fragmentShader.includes("vec3 base135"), OUT = "#include <opaque_fragment>";
      if (sh.fragmentShader.split(OUT).length !== 2) return;
      Object.assign(sh.uniforms, U, { in6S: sh.uniforms.shade135 || { value: 1 } });
      sh.vertexShader = "varying vec4 vIn6;uniform float in6O;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvIn6=vec4(position.x,position.y-in6O,position.z,floor(uv.x*.25));");
      sh.fragmentShader = HASH + sh.fragmentShader.replace(OUT, () => (known ? "\n#define LIT6 (.42+.58*in6S)\nvec3 base6=base135,n6=n135;" :
        "\n#define LIT6 (dot(base6,vec3(.33))/max(dot(diffuseColor.rgb,vec3(.33)),.004))\nvec3 base6=outgoingLight,n6=inverseTransformDirection(normal,viewMatrix);") + (woven ? LOOK.replace("  // 燈在車頂", () => stock().coach.CLOTH) : LOOK) + "\n" + OUT);
    };
    v.customProgramCacheKey = () => key + "|in6"; return v;
  }
  // 駕駛室有同一種材質：還坐在駕駛室時就先把車內要用的著色程式交給瀏覽器在背景編好，切進車內時直接拿來用，不會多停一下。
  // 找不到同款材質的車，就在第一次畫之前跟原本那支同時編。上一段的材質先留著，換段時接手，不必重編。
  let spare = null, tries = 0;
  function brew({ r, sc, cam }, list) {
    const was = [r.getRenderTarget(), r.getActiveCubeFace(), r.getActiveMipmapLevel()], o = new T.Group(); for (const [g, m] of list) o.add(new T.Mesh(g, m));
    r.setRenderTarget(null); try { r.compile(o, cam, sc); } finally { r.setRenderTarget(...was); }
  }
  function early(cab) {
    let o = null; cab.sc.traverse(q => { if (!o && q.isMesh && q.geometry.attributes.color && q.material.isMeshPhongMaterial && /fine135/.test(q.material.customProgramCacheKey())) o = q; });
    if (o) brew(cab, [[o.geometry, spare = dress(o.material)]]);
  }
  // 夜裡玻璃上的倒影另外畫在小圖上，又小又糊，沿用原本的材質就好，省下一支著色程式；倒影裡本來就不放乘客，後面那節車的人也一樣。
  function skin(mirror) {
    const m = mirror ? rig.m : rig.v; if (rig.on === m) return; rig.on = m;
    for (const o of rig.skin) o.material = m; for (const o of rig.train?.people || []) o.visible = !mirror;
  }

  // ───────────────────────── 標示貼圖 ─────────────────────────
  // 原圖把亮度和色度分開存成兩張、上下顛倒。重畫一塊時照同樣的格式寫回去。
  function plate(m, x, y, w, h, draw) {
    const Y = m.signage135?.image, C = m.chroma135?.image; if (!Y?.data || !C?.data) return;
    const k = Y.width / 1024, c = document.createElement("canvas"); c.width = w * k; c.height = h * k;
    const g = c.getContext("2d", { willReadFrequently: true }); g.scale(k, k); draw(g, w, h);
    const D = g.getImageData(0, 0, c.width, c.height).data, X = Math.round(x * k), V = Math.round(y * k), W = Y.width, H = Y.height;
    const keepY = Y.data.slice(), keepC = C.data.slice(); rig.undo.push(() => { Y.data.set(keepY); C.data.set(keepC); m.signage135.needsUpdate = m.chroma135.needsUpdate = true; });
    for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) {
      const s = (j * c.width + i) * 4, r = D[s], e = D[s + 1], b = D[s + 2], l = r * .299 + e * .587 + b * .114, row = H - 1 - (V + j), col = X + i;
      Y.data[row * W + col] = l; if (row & 1 || col & 1) continue;
      const q = (row >> 1) * W + (col >> 1) * 2; C.data[q] = 128 + (b - l) * .564; C.data[q + 1] = 128 + (r - l) * .713;
    }
    m.signage135.needsUpdate = m.chroma135.needsUpdate = true;
  }
  const FONT = '"PingFang TC","Noto Sans CJK TC","Microsoft JhengHei",sans-serif';
  const write = (g, s, x, y, size, color, max, align = "center", weight = 700) => {
    g.font = `${weight} ${size}px ${FONT}`; const w = g.measureText(s).width; if (w > max) g.font = `${weight} ${size * max / w}px ${FONT}`;
    g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, x, y);
  };

  // ───────────────────────── 各款車 ─────────────────────────
  const near = (a, b, e = .006) => Math.abs(a - b) < e, size = (w, h, d, e = .006) => p => near(p.w, w, e) && near(p.h, h, e) && near(p.d, d, e);
  const PI = Math.PI, seg = { fine: 14, standard: 9, light: 6 }[tier], STEP = { fine: 10, standard: 7, light: 4 }[tier], SIDES = { fine: 12, standard: 8, light: 6 }[tier]; // 圓周、彎角、管子各分幾段
  const arc = (x, y, rx, ry, a = 0, b = PI / 2, n = STEP) => Array.from({ length: n + 1 }, (_, i) => { const q = mix(a, b, i / n); return [x + rx * Math.cos(q), y + ry * Math.sin(q)]; });
  // 對號車的椅子都朝車頭。每張椅背後面有一塊桌板，用它的中心推回椅背自己的座標：y 沿椅背向上、z 朝乘客。
  const seats = (b, hex, at, y, z, tilt) => b.pick(hex, at).map(p => {
    const m = new T.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new T.Matrix4().makeRotationY(PI)).multiply(new T.Matrix4().makeRotationX(tilt)).multiply(new T.Matrix4().makeTranslation(0, -y, -z));
    return { x: p.x, z: p.z, m };
  });
  const behind = (s, z) => s.m.clone().multiply(new T.Matrix4().makeTranslation(0, 0, z)).multiply(new T.Matrix4().makeRotationY(PI));
  const wobble = s => { const h = Math.sin(s.x * 91.7 + s.z * 37.3) * 4375.5; return h - Math.floor(h) - .5; };

  // 車門旁窗上的路線圖：站名直接用這班車的車站表
  function routes(group) {
    const L = window.core90?.line?.stations || []; if (L.length < 2) return;
    const c = document.createElement("canvas"); c.width = 1536; c.height = 208; const g = c.getContext("2d"), x = i => 70 + i * (c.width - 170) / (L.length - 1);
    g.fillStyle = "#f3f2ee"; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = "#7a4a9e"; g.lineWidth = 13; g.beginPath(); g.moveTo(x(0), 158); g.lineTo(x(L.length - 1), 158); g.stroke();
    L.forEach((q, i) => { g.fillStyle = "#fff"; g.strokeStyle = "#7a4a9e"; g.lineWidth = 5; g.beginPath(); g.arc(x(i), 158, 11, 0, 7); g.fill(); g.stroke(); g.save(); g.translate(x(i) - 4, 134); g.rotate(-.72); write(g, q.name === "台北車站" ? q.name : q.name.replace(/站$/, ""), 0, 0, 23, "#33303a", 170, "left", 600); g.restore(); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const m = new T.MeshBasicMaterial({ map: t, color: 0xdedcd6 }), o = new T.PlaneGeometry(1.86, .252);
    for (const s of [-1, 1]) for (const z of [-4.0, -15.74]) { const p = new T.Mesh(o, m); p.name = "路線圖"; p.position.set(s * 1.392, .495, z); p.rotation.set(0, -s * Math.PI / 2, 0); p.rotateX(.10); group.add(p); p.updateMatrixWorld(true); rig.undo.push(() => group.remove(p)); }
    rig.undo.push(() => { t.dispose(); m.dispose(); o.dispose(); });
  }

  const CARS = {
    "thsr-700t"({ b, k, m, room }, old) { // old：0 系，椅布棕灰、行李架與端門沒有藍帶
      const [cloth9, weave9] = old ? [0x8a7f74, 7] : [dye(0x1c666d), dyed == null ? 19 : 7], line9 = old ? 0xb9bec0 : 0x1272ad;
      // 頭枕布：從椅背頂端垂在前面，後面只收一小段。
      b.hide(b.pick(0xf0eee6)); const L = seats(b, 0x706f67, size(.36, .271, .045, .01), .407, -.101, -.101),
        grips = b.pick(0x405455, p => near(p.h, .18, .01)), cloth = [[.7935, -.034], [.7965, -.030], [.7965, -.008], [.783, .040], [.738, .0605], [.684, .0785], [.600, .0765], [.505, .0755]];
      b.hide(grips); b.hide(b.pick([0x283333, 0x939992], p => p.y > .95 && p.y < 1.15 && p.w < .05)); b.hide(b.pick([0x898477, 0x5c5c53]));
      b.tint(b.pick(0x3f7d7d), cloth9, weave9); b.tint(b.pick(0xb0a995, size(.384, .593, .078, .01)), cloth9, weave9); b.tint(b.pick(0xe1dbcf), 0xe6e5e1); b.tint(b.pick(0x706f67), 0x4a4744, 8); b.tint(b.pick(0xd6cfb9), 0x5b5854, 8); b.tint(b.pick(0x82847c), 0x4d4b48);
      b.hide(b.pick(0xffffff, p => p.type === 11 && near(p.w, .238, .01) && p.y < .8));
      b.bend(b.pick(0xffffff, p => p.type === 11 && near(p.w, .245, .004) && near(p.h, .122, .006)), (x, y, z, p) => [p.x + (x - p.x) * 1.26, p.y + .004 + (y - p.y) * 1.26, p.z + (z - p.z) * 1.26 + .0012]);
      for (const s of L) {
        const v = wobble(s), side = grips.find(g => Math.abs(g.z - s.z) < .15 && Math.abs(g.x - s.x) < .25);
        k.at(s.m); k.strip(cloth, -.15 + v * .012, .15 + v * .012, old ? 0xeeebe2 : 0xced1d0, 7);
        if (side) k.lathe((s.x - side.x) * .93, .790, -.028, [[.018, -.02], [.018, .024], [.031, .036], [.034, .054], [.026, .070], [0, .075]], seg, 0x85827d, 8);
        k.at(behind(s, -.087));
        k.lathe(0, .551, .021, [[.037, 0], [.037, .012], [.031, .016], [0, .016]], seg, 0x74706a, 8, 2); k.lathe(0, .551, .0375, [[.021, 0], [0, .0005]], seg, 0x2c2a28, 4, 2); k.box(0, .541, .041, .012, .05, .010, 0x8b877f, 8);
        for (const e of [-1, 1]) k.box(e * .192, .150, .010, .013, .30, .022, 0x4d4a47, 8);
        if (old) continue; const a = -.097 + v * .03, c = a + .194, z = .031;
        k.quad([a, .034, z], [c, .034, z], [c, .098, z], [a, .098, z], 0x73843c, 8); k.quad([a, .098, z], [c, .098, z], [c, .162, z], [a, .162, z], 0x9fb4c2, 8); k.quad([a, .162, z], [c, .162, z], [c, .258, z], [a, .258, z], 0xe4e6e3, 8);
        if (tier !== "light") { k.quad([a, .247, z + .001], [c, .247, z + .001], [c, .258, z + .001], [a, .258, z + .001], 0xe0b62c, 8); k.quad([a + .012, .210, z + .001], [a + .085, .210, z + .001], [a + .085, .232, z + .001], [a + .012, .232, z + .001], 0x3f8fa3, 8); }
      }
      // 行李架前緣的藍帶。
      b.tint(b.pick(0x8c9698, p => p.d > 5 && p.y > 1.7), line9, 9);
      // 0 系的窗簾收在窗與窗之間，粉紫色
      if (old) { k.at(null); for (const p of b.pick(0xe1dbcf, p => p.y > 1 && p.y < 1.5 && p.h > .35 && p.d < .8)) for (let i = 0; i < 7; i++) k.box(p.x - Math.sign(p.x) * (.035 + i % 2 * .012), 1.18, p.z + (i - 3) * .034, .02, .74, .036, i % 2 ? 0xc79db0 : 0xb98ea3, 7); }
      // 兩側是整條發光燈板，中間是橫肋頂板。
      b.hide(b.pick([0x727c79, 0x606663], p => p.y > 2.2)); k.at(null); const [z0, z1] = room.z, H = 2.222;
      k.quad([-.31, H, z0], [.31, H, z0], [.31, H, z1], [-.31, H, z1], 0xd3d6d3, 21);
      for (const e of [-1, 1]) {
        const q = (x0, y0, x1, y1, hex, type) => e > 0 ? k.quad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1], hex, type) : k.quad([-x1, y1, z0], [-x0, y0, z0], [-x0, y0, z1], [-x1, y1, z1], hex, type);
        q(.31, H, .335, H - .006, 0xb9c0bf, 9); q(.335, H - .006, .39, H - .008, 0xe9efee, 20); q(.39, H - .008, .70, H - .020, 0xffffff, 20); q(.70, H - .020, .755, H - .022, 0xe9efee, 20); q(.755, H - .022, .79, H - .020, 0xc3c9c7, 9);
        k.quad(...(e > 0 ? [[.79, H - .02, z1], [.79, H - .02, z0], [.79, H + .1, z0], [.79, H + .1, z1]] : [[-.79, H - .02, z0], [-.79, H - .02, z1], [-.79, H + .1, z1], [-.79, H + .1, z0]]), 0xd9dcd8, 9);
      }
      room.lamp = [.335, .755, H - .01, 1.5];
      // 端門：淺灰門片、正中一條藍。
      for (const p of b.pick(0xb6b8af, size(.829, 1.872, .064, .01))) {
        b.tint([p], 0x9aa0a3); const s = p.z < 0 ? 1 : -1, z = p.z + s * .036; if (old) continue; k.box(p.x, .42, z, .30, .68, .008, 0x1272ad, 9); k.box(p.x, 1.765, z, .30, .16, .008, 0x1272ad, 9);
      }
      room.chips = [.46, .024, 0xa7a49c, 0x80584c]; b.tint(b.pick(0x686d75, p => p.type === 6), 0x504f4e);
      plate(m, 10, 487, 488, 224, (g, w, h) => {
        g.fillStyle = "#5b5854"; g.fillRect(0, 0, w, h); if (old) return; g.fillStyle = "#323437"; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 12); g.fill(); const c = "#eceae4";
        write(g, "← 高雄・左營 方向", 92, 27, 21, c, 160); write(g, "For Kaohsiung, Zuoying", 92, 46, 11, c, 150, "center", 500); write(g, "台北・南港 方向 →", 398, 27, 21, c, 160); write(g, "For Taipei, Nangang", 398, 46, 11, c, 150, "center", 500);
        g.strokeStyle = "#d6322e"; g.lineWidth = 3.5; g.fillStyle = "#fff"; g.beginPath(); g.arc(206, 34, 13, 0, 7); g.fill(); g.stroke(); g.fillStyle = "#222"; g.fillRect(198, 32, 16, 4); g.beginPath(); g.moveTo(197, 25); g.lineTo(215, 43); g.stroke();
        write(g, "全車禁菸", 258, 28, 19, c, 74); write(g, "No Smoking", 258, 45, 11, c, 74, "center", 500);
        g.strokeStyle = c; g.lineWidth = 2; for (const [i, n] of ["2", "3", "4"].entries()) {
          const x = 62 + i * 122, o = i === 1; g.fillStyle = o ? c : "#323437"; g.fillRect(x + 14, 64, 94, 46); g.strokeRect(x + 14, 64, 94, 46); g.strokeRect(x, 64, 14, 46);
          write(g, n, x + 50, 87, 27, o ? "#26282a" : c, 40); write(g, "車", x + 74, 82, 13, o ? "#26282a" : c, 20); write(g, "Car", x + 75, 97, 9, o ? "#26282a" : c, 20, "center", 500);
        }
        for (const [i, n] of ["6車", "4,12車", "1,5,11車", "5車", "1,3,5,7,9,11車"].entries()) { const x = [52, 112, 184, 264, 326][i]; g.fillStyle = c; g.fillRect(x, 122, 18, 19); g.fillStyle = "#323437"; g.beginPath(); g.arc(x + 9, 127.5, 3, 0, 7); g.fill(); g.fillRect(x + 5.5, 131, 7, 8); write(g, n, x + 23, 132, 13, c, i === 4 ? 112 : 50, "left", 500); }
        g.fillStyle = "#c93732"; g.fillRect(50, 152, 104, 18); g.fillStyle = "#f3f0ea"; g.fillRect(70, 154, 82, 14); g.fillStyle = "#e6c235"; g.fillRect(50, 173, 104, 15); g.fillRect(50, 191, 104, 15);
        write(g, "桌面限重10公斤", 102, 181, 11, "#2b2b28", 96); write(g, "請勿使用個人物品佔用座位", 102, 199, 11, "#2b2b28", 96);
        g.globalAlpha = .75; for (let i = 0; i < 5; i++) { g.fillStyle = c; for (let x = 166; x < 424 - (i % 3) * 26; x += 9) g.fillRect(x, 155 + i * 11, 7, 3.4); } g.globalAlpha = 1;
      });
    },
    // 機捷直達車：蛋形椅頂的紫色高背椅配白頭枕布，椅背後面是小桌板與網袋；行李架兩端是斜撐的白色框，頂板兩側各一道黑色出風槽。
    "tymc-express"({ b, k, room, book, group }) {
      const F = room.floor = -1.4945, T4 = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), rx = a => new T.Matrix4().makeRotationX(a), ry = a => new T.Matrix4().makeRotationY(a), rz = a => new T.Matrix4().makeRotationZ(a);
      const LILAC = 0x6c59a9, DEEP = 0x2e2856, WHITE = 0xe9e7df, GREY = 0xb4b7b8, CHROME = 0xc3c8ca, fine = tier !== "light", inside = p => p.z < -1.5 && p.z > -15.4 && Math.abs(p.x) < 1.4;
      const pans = b.pick(0x5e5490, size(.44, .11, .46, .012)), rears = b.pick(0x5e5490, p => p.h > .7), list = pans.map(p => ({ x: p.x, z: p.z, f: Math.sign(p.z - rears.filter(q => near(q.x, p.x, .02)).reduce((u, q) => Math.abs(q.z - p.z) < Math.abs(u.z - p.z) ? q : u).z) }));
      for (const h of [0x5e5490, 0x6f63a8, 0x7168a5, 0x48515a, 0x222a2b, 0x4a5254, 0xb4b4ad, 0x585951, 0x8b8e8e]) b.hide(b.pick(h, inside));
      const metal = group.children.find(o => o.isMesh && o.material.color?.getHex() === 0x98a9b2 && o.geometry.index && o.geometry.attributes.uv), bars = metal && book(metal), steel = f => bars ? bars.pick([...bars.runs.keys()], f) : [];
      if (bars) bars.hide(steel(p => near(p.w, .92, .01) || near(p.w, .11, .01) && near(p.d, 1.81, .02) || near(p.w, .56, .01)));
      // 蛋形椅背：一圈一圈往上收，前後兩面都是弧的
      const wide = y => y < .40 ? .224 : .224 * (1 - .60 * Math.pow((y - .40) / .42, 2.1)), thick = y => .056 - .022 * y / .82, H = .82, nu = { fine: 20, standard: 14, light: 10 }[tier], Y = tier === "light" ? [0, .02, .40, .60, .74, .815, .82] : [0, .012, .05, .40, .52, .62, .70, .76, .80, .817, .82];
      const shut = y => y > .79 ? Math.sqrt(Math.max(0, 1 - Math.pow((y - .79) / .03, 2))) : y < .03 ? Math.sqrt(1 - Math.pow((.03 - y) / .03, 2) * .9) : 1;
      const ring = (y, j) => { const t = j / nu * PI * 2, c = Math.cos(t), z = Math.sin(t), q = shut(y), e = .035; return [Math.sign(c) * Math.pow(Math.abs(c), .5) * (wide(y) - e + e * q), y, Math.sign(z) * Math.pow(Math.abs(z), .62) * thick(y) * q - .05]; };
      const shell = Y.map(y => Array.from({ length: nu }, (_, j) => ring(y, j))), tilt = shell.map((L, i) => L.map((_, j) => {
        const u = L[(j + 1) % nu], v = L[(j + nu - 1) % nu], o = shell[Math.min(Y.length - 1, i + 1)][j], p = shell[Math.max(0, i - 1)][j], A = [u[0] - v[0], u[1] - v[1], u[2] - v[2]], B = [o[0] - p[0], o[1] - p[1], o[2] - p[2]];
        const n = [A[2] * B[1] - A[1] * B[2], A[0] * B[2] - A[2] * B[0], A[1] * B[0] - A[0] * B[1]], l = Math.hypot(...n), out = n[0] * L[j][0] + n[2] * (L[j][2] + .05) < 0 ? -1 : 1; return i === Y.length - 1 || !l ? [0, 1, 0] : n.map(q => q / l * out);
      }));
      const egg = hex => { k.col.setHex(hex); const s = k.p.length / 3; shell.forEach((L, i) => L.forEach((q, j) => { k.put(...q, ...tilt[i][j], 31 * 4 + .5, .5); if (i) { const e = (j + 1) % nu, o = s + (i - 1) * nu, c = o + nu; k.i.push(o + j, c + e, o + e, o + j, c + j, c + e); } })); };
      const first = Math.max(...list.map(s => s.z)), last = Math.min(...list.map(s => s.z));
      for (const s of list) {
        const near0 = s.z > first - .1 || s.z < last + .1, cloth = near0 ? DEEP : LILAC, side = Math.sign(s.x), out = Math.abs(s.x) > .9, base = T4(s.x, F, s.z).multiply(ry(s.f > 0 ? 0 : PI)), at = (x, y, z) => base.clone().multiply(T4(x, y, z)), isle = -side * s.f, rest = at(0, .455, -.165).multiply(rx(-.15)), rear = rest.clone().multiply(T4(0, 0, -.108)).multiply(ry(PI));
        k.at(at(0, .50, -.20).multiply(rx(PI / 2)).multiply(ry(PI))); k.pad(.462, .49, .115, .06, cloth, 31); k.at(base); k.box(0, .365, .03, .43, .04, .40, WHITE, 0);
        k.at(rest); egg(cloth);
        // 頭枕布翻過椅頂，前面長、後面短
        const top = [[.60, .004], [.70, -.003], [.775, -.007], [.806, -.012], [.825, -.026], [.8305, -.05], [.825, -.074], [.806, -.088], [.775, -.093], [.745, -.096]]; for (const [u, v] of [[-.098, .098]]) k.strip([...top].reverse(), u, v, 0xf1f0ec, 0);
        // 椅背後面：小桌板、上緣的杯座、紅框說明、網袋
        k.at(rear); k.box(0, .400, .004, .315, .105, .020, 0xd5d5cf, 0); k.lathe(0, .447, .004, [[.052, 0], [.052, .012], [0, .012]], fine ? 14 : 8, 0xd5d5cf, 0, 2); k.box(0, .392, .0148, .145, .042, .002, 0xb8403c, 0); k.box(0, .392, .0158, .135, .032, .002, 0xeeeeea, 0);
        for (const e of [-1, 1]) k.box(e * .165, .375, .008, .022, .10, .024, 0xc4c5c0, 0);
        k.box(0, .235, .000, .325, .20, .014, 0x1c1b24, 0); if (fine) for (let i = -5; i < 6; i++) for (const e of [-1, 1]) { k.at(rear.clone().multiply(T4(i * .028, .235, .0085)).multiply(rz(e * .62))); k.box(0, 0, 0, .0028, .185, .002, 0x4d4a63, 0); } k.at(rear); k.box(0, .335, .006, .33, .014, .012, 0x2a2834, 0);
        // 椅肩靠走道那邊的提把
        if (!out) { k.at(rest.clone().multiply(T4(isle * .190, .575, -.05)).multiply(rz(isle * .30)).multiply(ry(PI / 2)).multiply(T4(0, 0, .022))); k.pad(.095, .185, .045, .04, GREY, 0); }
        // 扶手：一對椅子兩側各一支，中間沒有
        const e = out ? -isle : isle; k.at(at(e * .252, .705, -.13).multiply(rx(PI / 2 + .07)).multiply(ry(PI))); k.pad(.052, .345, .032, .022, GREY, 0); k.at(at(e * .252, .56, -.075).multiply(rx(.30))); k.box(0, 0, 0, .034, .27, .062, WHITE, 0);
        // 椅腳：靠走道一支白柱，靠牆的一側架在牆上
        k.at(base); if (!out) { k.box(isle * .165, .178, .06, .062, .356, .078, WHITE, 0); k.box(isle * .165, .010, .06, .105, .020, .15, 0xcfcec6, 0); } else k.box(-isle * .20, .335, .02, .16, .06, .12, 0xcfcec6, 0);
      }
      // 行李架兩端：白框加斜撐，上緣靠走道的角是斜的；朝座位的一面嵌著螢幕
      k.at(null); const walls = b.pick(0xaca9be, p => p.h > 1.5); b.hide(walls); b.hide(b.pick([0x929ca4], p => near(p.w, .57, .01) && p.y < -1.3)); b.tint(b.pick(0x929ca4, p => p.w > .4), WHITE);
      const slab = (A, B, w, z, d, hex) => { const dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy); k.at(T4((A[0] + B[0]) / 2, F + (A[1] + B[1]) / 2, z).multiply(rz(Math.atan2(dy, dx)))); k.box(0, 0, 0, l, w, d, hex, 0); };
      for (const p of walls) {
        const s = Math.sign(p.x), X = v => s * v, z = p.z, mate = walls.filter(q => q !== p && Math.sign(q.x) === s).reduce((u, q) => Math.abs(q.z - z) < Math.abs(u.z - z) ? q : u, { z: 99 }), n = Math.sign(z - mate.z), a = .80, c = 1.40;
        for (const [A, B, w] of [[[a, 0], [a, 1.30], .085], [[a, 1.27], [a + .10, 1.70], .085], [[c - .02, 0], [c - .02, 1.70], .075], [[a - .04, .05], [c, .05], .12], [[a + .07, 1.70], [c, 1.70], .10], [[a, 1.20], [c, 1.20], .10], [[a, .62], [c, .62], .07], [[a + .03, .10], [c - .05, .60], .075], [[c - .04, .66], [a + .28, 1.18], .075], [[a + .28, 1.18], [a + .02, .66], .065]]) slab([X(A[0]), A[1]], [X(B[0]), B[1]], w, z, .048, WHITE);
        slab([X(a + .08), 1.45], [X(c), 1.45], .44, z, .040, WHITE); slab([X(a + .15), 1.455], [X(c - .06), 1.455], .30, z + n * .022, .010, 0x17191d);
        k.at(T4(X((a + c) / 2 + .045), F + 1.455, z + n * .0285).multiply(ry(n > 0 ? 0 : PI))); k.box(0, 0, 0, .355, .262, .003, 0x24449a, 0); if (fine) for (let i = 0; i < 6; i++) { k.box(0, .098 - i * .037, .0022, .33, i ? .013 : .022, .001, i ? 0x6f8fd8 : 0x7c3f8e, 0); }
      }
      // 車門旁的擋板：不鏽鋼圓管彎成門形，下半是灰色面板
      const curve = (x0, x1, y0, y1, r) => { const L = [[x0, y0]]; for (const [cx, cy, q] of [[x0 + r, y1 - r, 1], [x1 - r, y1 - r, 0]]) for (let i = 0; i <= 5; i++) { const t = q ? PI - i / 5 * PI / 2 : PI / 2 - i / 5 * PI / 2; L.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return [...L, [x1, y0]]; };
      for (const s of [-1, 1]) for (const [z, e] of [[-1.47, 1], [-18.27, -1]]) {
        if (walls.some(p => Math.sign(p.x) === s && Math.abs(p.z - z) < .6)) continue;
        k.at(T4(s * 1.02, F, z)); const L = curve(-.38, .38, .02, 1.12, .13), n = fine ? 9 : 6; k.tube(L, .0185, n, CHROME, 1); k.i.length -= n * 6; /* 管子不繞回起點 */ k.box(0, .52, 0, .68, .78, .014, 0xa9acab, 0); for (const u of [-.2, .2]) k.box(u, 1.03, 0, .05, .16, .034, 0xc9cbc9, 0);
      }
      // 走道中央的立柱，中段分成三股
      for (const z of [-1.78, -18.0]) { k.at(T4(0, F, z)); const top = room.lamp ? room.lamp[2] - F + .03 : 2.22; k.lathe(0, 0, 0, [[.05, 0], [.05, .012], [.019, .03], [.019, .82]], seg, CHROME, 1); k.lathe(0, 0, 0, [[.019, 1.72], [.019, top - .02], [.05, top - .008], [.05, top]], seg, CHROME, 1); for (let i = 0; i < 3; i++) { const t = i * PI * 2 / 3 + .4, L = []; for (let j = 0; j <= 12; j++) { const v = j / 12, r = .085 * Math.pow(Math.sin(v * PI), .6); L.push([r * Math.cos(t), .80 + v * .94, r * Math.sin(t)]); } k.pipe(L, .015, fine ? 8 : 5, CHROME, 1); } }
      // 牆面米白、窗框同色；窗上緣一條鋁飾條；地板是素面淺灰
      k.at(null); b.tint(b.pick(0xa4acac, p => near(p.h, .93, .02)), 0xe2dfd4); b.tint(b.pick(0xb7bec2), 0xcfccc2); b.tint(b.pick(0xbec4c5), 0xdedbd0);
      for (const s of [-1, 1]) k.box(s * 1.408, .345, -9.87, .014, .030, 16.7, 0xa9abaa, 0);
      const mat = group.children.find(o => o.isMesh && o.material.map && o.geometry.attributes.position.count === 4 && Math.abs(o.geometry.attributes.position.array[1] - F) < .02); if (mat) { mat.visible = false; rig.undo.push(() => { mat.visible = true; }); }
      b.tint(b.pick(0x9c9d9c, p => p.d > 20), 0xc9c7bf, 6);
      // 頂板：兩道黑色出風槽、一組一組的回風格柵、一段一段的燈罩
      const roof = b.pick(0xfff8e9, p => p.w > 2.9); b.tint(roof, 0xe0ddd3); const y = roof[0] ? roof[0].lo[1] - .004 : 2.2;
      for (const s of [-1, 1]) { for (const u of [.50, .575]) k.box(s * u, y, -9.46, .030, .006, 21.9, 0x25272a, 0); k.box(s * .5375, y - .004, -9.46, .024, .012, 21.9, 0xb9b8b0, 0); k.box(s * .625, y - .005, -9.46, .05, .012, 21.9, 0xc4c2b8, 0); }
      for (let z = -3.1; z > -18; z -= 3.6) { k.box(0, y, z, .74, .012, .92, 0xbdbbb2, 0); k.box(0, y - .003, z, .66, .012, .84, 0x24262a, 0); for (let i = 0; i < (fine ? 15 : 7); i++) { const g = fine ? 15 : 7; k.box(0, y - .008, z - .40 + (i + .5) * .8 / g, .65, .008, .30 / g, 0xb4b3ab, 0); } k.box(0, y - .010, z, .018, .010, .84, 0xbdbbb2, 0); }
      if (room.lamp) for (let z = -.2; z > -20; z -= 1.56) for (const s of [-1, 1]) k.box(s * (room.lamp[0] + room.lamp[1]) / 2, room.lamp[2] - .004, z, room.lamp[1] - room.lamp[0] + .02, .012, .035, 0xcfccc2, 0);
      routes(group);
    },
    temu2000({ b, k, m, room }) {
      const L = seats(b, 0x767c7c, size(.39, .298, .052, .012), .399, -.129, -.117), grips = b.pick(0x363e4c, p => near(p.h, .197, .012));
      b.hide(grips); b.hide(b.pick([0x858d8f, 0x373e42, 0x414748, 0x969fa3], p => p.y > .9 && p.y < 1.1)); b.hide(b.pick([0x2d363a, 0x707272], p => p.y < .3 && p.w > .29 && p.w < .33)); b.hide(b.pick(0x9aacb2, size(.023, .215, .042, .008)));
      // 椅頭是深灰直條布，椅面兩側紅、中間灰條；椅背硬殼米白。
      b.tint(b.pick(0xa5293d), 0x2b3038, 18); b.tint(b.pick(0x862436), 0x23272c); b.tint(b.pick(0x384d6d), 0x4a4e54, 18); b.tint(b.pick(0x2f4265), 0x454a50, 18); b.tint(b.pick(0xa33440), 0xb32a27);
      b.tint(b.pick(0x8a918f, size(.434, .534, .091, .012)), 0xc6c1b3); b.tint(b.pick(0x767c7c), 0xb5b0a2); b.tint(b.pick(0xd8d5c9, p => near(p.w, .377, .012)), 0xcdc8ba); b.tint(b.pick(0xa2a9a6, p => near(p.w, .367, .012)), 0xbdb8aa); b.tint(b.pick(0x575d5a, p => p.y < .8), 0x9a9588);
      b.tint(b.pick(0x8e9593, p => p.w < .05), 0xc6c1b3); b.tint(b.pick(0x384451, p => p.w < .05), 0xbab5a7);
      b.bend(b.pick(0xffffff, p => p.type === 11 && near(p.w, .268, .004) && near(p.h, .124, .01)), (x, y, z, p) => [p.x + (x - p.x) * 1.2, p.y - .008 + (y - p.y) * 1.36, p.z + (z - p.z) * 1.36 + .0015]);
      for (const s of L) {
        const side = grips.find(g => Math.abs(g.z - s.z) < .2 && Math.abs(g.x - s.x) < .27); k.at(s.m);
        if (side) k.lathe((s.x - side.x) * .93, .800, -.012, [[.022, -.03], [.022, .012], [.036, .024], [.043, .042], [.037, .058], [0, .066]], seg, 0xd0cbbc, 8);
        k.at(behind(s, -.104)); k.lathe(0, .548, .034, [[.044, 0], [.044, .013], [.037, .018], [0, .018]], seg, 0xcbc6b7, 8, 2); k.lathe(0, .548, .0525, [[.026, 0], [0, .0005]], seg, 0x8f8b7f, 8, 2); k.box(0, .536, .056, .013, .056, .011, 0xdad5c7, 8);
      }
      for (const p of b.pick(0xa41f38, size(.829, 1.872, .064, .01))) b.tint([p], 0xd6d2c7);
      // 燈槽兩側是白色頂板，正中一組一組的空調格柵。
      b.tint(b.pick([0x727c79, 0x606663], p => p.y > 2.05), 0xd9dad4); b.hide(b.pick(0x838c8c, p => p.y > 2.1 && p.w < .02)); k.at(null);
      for (let z = room.z[0] + 1.6; z < room.z[1] - 1; z += 2.9) {
        k.box(0, 2.183, z, .62, .014, 1.02, 0xdfe0da);
        for (const x of [-.145, .145]) for (let i = 0; i < 4; i++) { const c = z + (i - 1.5) * .225; k.quad([x - .118, 2.1745, c - .092], [x + .118, 2.1745, c - .092], [x + .118, 2.1745, c + .092], [x - .118, 2.1745, c + .092], 0x24282b, 4); if (tier !== "light") for (let j = 1; j < 5; j++) k.box(x, 2.172, c - .092 + j * .0368, .236, .005, .009, 0xcfd1cb); }
      }
      b.tint(b.pick(0x96897c, p => p.type === 6), 0x9b8878);
      plate(m, 10, 487, 488, 224, (g, w, h) => {
        g.fillStyle = "#cdc8ba"; g.fillRect(0, 0, w, h); g.fillStyle = "#86837a"; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 14); g.fill(); const c = "#e9e5d8"; g.fillStyle = g.strokeStyle = c;
        for (let i = 0; i < 12; i++) { const x = 20 + i * 38; g.fillRect(x, 14, 28, 24); g.fillStyle = "#86837a"; g.beginPath(); g.arc(x + 14, 20, 3.4, 0, 7); g.fill(); g.fillRect(x + 10, 25, 8, 10); g.fillStyle = c; g.fillRect(x + 1, 43, 26, 2.6); g.fillRect(x + 4, 48, 20, 2.2); }
        for (let r = 0; r < 3; r++) for (let i = 0; i < 3; i++) { const n = r * 3 + i + 1; if (n > 8) break; const x = 18 + i * 154, y = 64 + r * 50; write(g, n + "號車", x + 24, y + 5, 11, c, 46, "center", 600); g.lineWidth = 1.7; g.strokeRect(x, y + 13, 144, 25); for (const q of [22, 44, 100, 122]) { g.beginPath(); g.moveTo(x + q, y + 13); g.lineTo(x + q, y + 38); g.stroke(); } g.fillRect(x + 5, y + 19, 10, 12); g.fillRect(x + 28, y + 19, 9, 12); g.fillRect(x + 128, y + 19, 10, 12); }
        write(g, "請收妥桌板  Fold table after use", 398, 190, 12, c, 152, "center", 500);
      });
    }
  };
  // 新自強：車內模型借用普悠瑪的車廂（同樣 13 排、每排 4 位），椅子整組換掉，牆面、地板、燈與隔間門照實車改。
  CARS.emu800 = ({ b, k, room }) => {
    screen(b, k); plates(b);
    b.tint(b.pick(0x2c5083, p => p.type === 16), 0x1f3158, 22); b.tint(b.pick(0x836092, p => p.type === 16), 0x86224c, 22);
    b.tint(b.pick(0x797f87, p => p.type === 6), 0x74888b); b.tint(b.pick(0xd6ae52, p => p.type === 6), 0xd8973c); room.chips = [.42, .030, 0xc9cbbd, 0x4c6468];
    b.tint(b.pick(0x8c9698, p => p.d > 2 && p.y > 1.7), 0x2b4b8c);
  };
  CARS.emu900 = ({ b, k, room }) => {
    screen(b, k); plates(b);
    b.tint(b.pick(0x6c9cbd, p => p.type === 7), dye(0x6b80cb), 23); b.tint(b.pick(0xd78496, p => p.type === 7), 0xcf6fa2); room.top = [.715, dyed == null ? 0x8dc3e6 : new T.Color(dyed).lerp(new T.Color(0xffffff), .22).getHex()];
    b.tint(b.pick(0x969994, p => p.type === 6), 0x848d93);
  };
  CARS.emu500 = ({ b, straps }) => {
    b.tint(b.pick([0x287860, 0x28665e], p => p.type === 16), 0x263b3d, 9); b.tint(b.pick(0x6c9881, p => p.type === 6), 0x4d7056);
    for (const q of straps) triangle(q, 0xf4bd21, 0xd9c79c);
  };
  // EMU600 跟 EMU500 同一種車廂：椅子是寶藍絨布，地板亮一點的綠，握把米白
  CARS.emu600 = ({ b, straps }) => {
    b.tint(b.pick([0x287860, 0x28665e], p => p.type === 16), 0x21418f, 9); b.tint(b.pick(0x6c9881, p => p.type === 6), 0x4f8a62);
    for (const q of straps) triangle(q, 0xf4bd21, 0xe6e0c8);
  };
  // EMU400：奶油色側板與車頂，墨綠長椅、亮綠地板、米色三角握把
  CARS.emu400 = ({ b, straps }) => {
    b.tint(b.pick([0x287860, 0x28665e], p => p.type === 16), 0x24473c, 9); b.tint(b.pick(0x6c9881, p => p.type === 6), 0x587f4e);
    for (const q of straps) triangle(q, 0xf4bd21, 0xe0d3ab);
  };
  CARS.shinkansen0 = o => CARS["thsr-700t"](o, true);
  // 圓環換成圓角三角形的握把，尖端朝上、底邊水平。
  function triangle(q, from, color, big = 1) {
    const L = q.b.pick(from, p => p.h > .09), k = new Kit(), n = { fine: 7, standard: 5, light: 3 }[tier], side = Math.sign(q.mesh.parent.position.x) || 1, P = [];
    for (const [t, x, y] of [[PI / 2, 0, .052], [PI * 7 / 6, -.045, -.044], [PI * 11 / 6, .045, -.044]]) for (let i = 0; i < n; i++) { const a = t + (i / (n - 1) - .5) * PI * 2 / 3; P.push([x + .021 * Math.cos(a), y + .021 * Math.sin(a), 0]); }
    q.b.hide(L); for (const p of L) { k.at(new T.Matrix4().makeTranslation(p.x, p.y + .003, p.z).multiply(new T.Matrix4().makeRotationY(side * .28)).multiply(new T.Matrix4().makeScale(big, big, big))); k.tube(P, .0085, { fine: 8, standard: 6, light: 4 }[tier], color, 8); }
    q.add(k);
  }
  // 下一站顯示器的外殼：從頂板一路包到螢幕四周，前後都看得到螢幕。
  function screen(b, k) {
    const up = b.pick(0x808583, size(.176, .134, .09, .01)); b.hide(up); k.at(null);
    for (const p of b.pick(0x292d2e, size(.739, .255, .061, .012))) {
      const x = p.x, y = p.y, z = p.z, top = up[0] ? up[0].hi[1] : y + .24, t = y + .132, w = .40, a = .043, c = .085, hex = 0xe3e5df;
      for (const e of [1, -1]) { const n = e > 0 ? (...q) => q : (p0, p1, p2, p3) => [p1, p0, p3, p2]; k.quad(...n([x - w, t, z + a * e], [x + w, t, z + a * e], [x + w + .02, top, z + c * e], [x - w - .02, top, z + c * e]), hex, 9); }
      for (const e of [1, -1]) { const n = e > 0 ? (...q) => q : (p0, p1, p2, p3) => [p1, p0, p3, p2]; k.quad(...n([x + w * e, t, z + a], [x + w * e, t, z - a], [x + (w + .02) * e, top, z - c], [x + (w + .02) * e, top, z + c]), hex, 9); k.box(x + e * (w - .0135), y - .005, z, .027, .274, a * 2, hex); }
      k.box(x, y - .136, z, w * 2, .014, a * 2, hex); k.box(x, t - .002, z, w * 2, .010, a * 2, hex);
    }
  }
  // 窗上的廣告與路線牌被窗簾盒壓住下緣：縮到窗簾盒與行李架之間放得下的大小。
  function plates(b) {
    b.bend(b.pick([0x979d97, 0xe9e7de, 0xffffff], p => p.w < .012 && Math.abs(p.y - 1.701) < .02 && Math.abs(p.x) > 1.2 && p.d > .5 && p.d < .7), (x, y, z, p) => { const f = p.d < .58 ? .6 : .81; return [x, 1.733 + (y - p.y) * f, p.z + (z - p.z) * f]; });
  }
  // 車門上方的顯示器有一截埋在頂部飾條裡。飾條底面收到顯示器上緣以上，色條貼著頂板邊。
  function cornice(b, group) {
    const L = b.pick(0xd1d5d0, p => p.d > 8 && near(p.w, .255, .004) && near(p.h, .099, .004)); if (!L.length) return; let top = 0;
    group.traverse(o => { const A = o.geometry?.attributes?.position; if (o.material?.isMeshBasicMaterial && o.material.map && A && !o.isInstancedMesh) for (let i = 0; i < A.count; i++) if (Math.abs(A.getX(i)) > 1) top = Math.max(top, A.getY(i)); });
    const lo = L[0].lo[1], hi = L[0].hi[1], y1 = Math.min(top + .022, hi - .012); if (lo > top + .004 || top > hi) return;
    const cap = b.pick(0x606663, p => p.d > 8 && p.w < .02)[0]; b.bend(L, (x, y, z, p) => [x, y < p.y ? y1 : y, z]);
    b.bend(b.pick([0x348f85, 0x359278, 0x32637f, 0x676494, 0x889690], p => p.d > 8 && near(p.w, .036, .004) && near(p.h, .015, .004)), (x, y, z, p) => [x, y + Math.min(y1 - lo, cap ? cap.y - .0185 - p.y : 9), z]);
  }
  // 行李袋垂下來的背帶與吊牌懸在半空，收掉。
  function bags(b) {
    b.hide(b.pick([0x292c33, 0x393f45], p => p.y > 1.6 && p.w < .07 && p.h > .024 && p.h < .14)); b.hide(b.pick([0xb78e4f, 0xfdf6e1], p => p.y > 1.6 && p.w < .02)); b.hide(b.pick(0x1c2428, p => p.y > 1.6 && p.w < .0025 && p.h < .009));
  }
  CARS["krtc-siemens"] = ({ b, k, straps, group }) => {
    // 座椅端是落地到頂的立柱，椅側只有一小塊斜的白色側板。
    ends(b, k, group, { post: [.918, 1.497], wall: 1.428, line: [[.918, .02], [.918, 1.80], [.905, 1.85], [.8565, 1.905]], clips: [], clip: [], cap: [0xe4e5e0, [[1.46, .355], [1.46, .60], [1.37, .60], [1.01, .465], [.955, .41], [.955, .355]], .030] });
    // 吊環是一條寬扁帶繞成的水滴形，黑色座扣在橫桿上。
    const drop = [], n = { fine: 18, standard: 12, light: 8 }[tier];
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2, t = (1 - Math.cos(a)) / 2; drop.push([Math.sin(a) * mix(.008, .058, Math.pow(t, .8)), .006 - t - .04 * Math.sin(a / 2)]); }
    for (const q of straps) {
      const L = q.b.pick([0x559878, 0xd39834]), k = new Kit(), side = Math.sign(q.mesh.parent.position.x) || 1; q.b.hide(L);
      for (const p of q.b.pick(0x414644)) {
        const low = Math.min(...L.filter(o => Math.abs(o.z - p.z) < .08).map(o => o.lo[1]), p.y - .28), h = (p.y - low) / 1.04;
        k.at(new T.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new T.Matrix4().makeRotationY(side * .28))); k.loop(drop.map(([x, y]) => [x, y * h]), .036, .0055, 0x2f9c78, 8);
      }
      q.add(k);
    }
    b.tint(b.pick(0x399e88, p => p.type === 8), 0x25936f); b.tint(b.pick(0xabb0b1, p => p.type === 6), 0xbcbdb8);
  };
  // 高雄輕軌 Urbos 3：走道側的椅背頂上是一支寬而低的不鏽鋼橫桿，背對背的兩張共用一支。原本是插在椅角的黑色馬蹄形握把。
  CARS["klrt-urbos3"] = ({ b, k }) => {
    const old = b.pick(0x1f2a31, p => near(p.w, .12, .01) && near(p.h, .2, .01)), backs = b.pick([0x92b4c3, 0x8fbd72], p => near(p.w, .436, .01) && near(p.h, .489, .01));
    const HALF = .158, RISE = .092, R = .05, LEAN = .09, done = new Set();
    for (const p of old) {
      // 椅背在椅子靠近握把的那一端，頂緣厚 4.7 公分，桿子立在正中間
      const top = s => Math.abs(s.lo[2] - p.z) < Math.abs(s.hi[2] - p.z) ? s.lo[2] + .0235 : s.hi[2] - .0235, near2 = backs.filter(s => s.x * p.x > 0 && Math.abs(top(s) - p.z) < .06);
      if (!near2.length) continue; b.hide([p]);
      const X = near2.reduce((x, s) => Math.abs(s.x) < Math.abs(x) ? s.x : x, 9), L = near2.filter(s => near(s.x, X, .01)), z = L.reduce((t, s) => t + top(s), 0) / L.length, id = X.toFixed(1) + "|" + z.toFixed(1);
      if (done.has(id)) continue; done.add(id);
      const y = L[0].hi[1] + RISE, side = arc(HALF - R, y - R, R, R, LEAN), leg = [side[0][0] + .1 * Math.sin(LEAN), side[0][1] - .1 * Math.cos(LEAN)], half = [leg, ...side];
      k.at(new T.Matrix4().makeTranslation(X, 0, z)); k.tube([...half.map(([x, h]) => [-x, h]), ...half.reverse()], .0125, SIDES, 0x9aacb2, 1, true);
    }
    k.at(null);
  };
  // 淡海、安坑輕軌：每張椅背頂上都有一個跟椅背同寬的黑色提框。原本只有走道側的椅角插一支馬蹄形握把。
  CARS["danhai-lrt"] = CARS["ankeng-lrt"] = ({ b, k }) => {
    const BLACK = 0x1f2a31, R = .026, UP = .066, LOW = -.002, HALF = .204, n = { fine: 4, standard: 3, light: 2 }[tier], sides = { fine: 8, standard: 6, light: 5 }[tier];
    b.hide(b.pick(BLACK, p => near(p.w, .12, .01) && near(p.h, .2, .01)));
    const side = [[1, UP - R], [-1, UP - R], [-1, LOW + R], [1, LOW + R]].flatMap(([e, y], i) => arc(e * (HALF - R), y, R, R, i * PI / 2, (i + 1) * PI / 2, n));
    for (const s of b.pick([0x76b9d8, 0x235987, 0xe1ad36, 0x9f3537], p => near(p.h, .489, .01) && (near(p.w, .436, .01) || near(p.d, .436, .01)))) {
      // 椅背在頂緣所在的那一邊；橫向座椅沿 x、長椅沿 z
      const across = near(s.w, .436, .01), d = across ? 2 : 0; let sum = 0, hit = 0;
      for (let i = s.a; i < s.b; i++) if (b.P[i * 3 + 1] > s.hi[1] - .03) { sum += b.P[i * 3 + d]; hit++; }
      const at = sum / hit < (s.lo[d] + s.hi[d]) / 2 ? s.lo[d] + .0235 : s.hi[d] - .0235;
      k.at(new T.Matrix4().makeTranslation(across ? s.x : at, s.hi[1], across ? at : s.z).multiply(new T.Matrix4().makeRotationY(across ? 0 : PI / 2))); k.tube(side, .0125, sides, BLACK, 0); k.box(0, -.013, 0, .404, .032, .051, BLACK, 0); // 下緣包住椅背的上緣
    }
    k.at(null);
  };
  // 桃園機捷普通車：座椅端是向走道鼓出來的亮管，白色夾座夾著下白上灰的隔板。
  CARS["tymc-commuter"] = ({ b, k, group }) => {
    const line = smooth([[.915, .02], [.858, .30], [.826, .66], [.824, 1.02], [.862, 1.34], [.965, 1.545], [1.12, 1.625], [1.25, 1.64], [1.389, 1.64]]);
    ends(b, k, group, { post: [.858, 1.467], wall: 1.389, line, clips: [.31, .955, 1.36], clip: [0xe2e5e4, .085, .070, .034], board: [.285, .955, 0xe6e7e2], glass: [.965, 1.5], gap: .045, smoke: true });
  };
  // 中捷的座椅端是四分之一圓的扶手：從車壁彎到椅緣，底下一片透明板，椅子同色的夾座。
  const QUARTER = [[.885, .345], [.84, .348], [.81, .368], [.80, .41], ...arc(1.29, .52, -.49, .50), [1.336, 1.02]];
  // 中捷的地板是深綠亮面，連頂板都映著綠。
  CARS["tmrt-green"] = ({ b, k, room, group }) => {
    const seats = b.pick([0xef96ab, 0x88bd4e], p => p.h > .4); ends(b, k, group, { post: [.865, 1.494], wall: 1.336, line: QUARTER, clips: [.50], clip: [(s, z) => seats.filter(q => q.x * s > 0).reduce((a, q) => Math.abs(q.z - z) < Math.abs(a.z - z) ? q : a).hex, .075, .050, .034], glass: [.40, 9], gap: .03, smoke: true });
    b.tint(b.pick(0x719e97, p => p.type === 6), 0x238567); b.tint(b.pick(0xe3e3da, p => p.type === 9 && p.y > 2), 0xc3d8cc); b.tint(b.pick([0x727c79, 0x606663], p => p.y > 1.9), 0x6c8d7e); if (room.lamp) room.lamp[3] = 1.9;
  };
  // 環狀線：黃色扶手立在椅端的白色托座上，往上彎到車壁。
  CARS.y100 = ({ b, k, group }) => {
    ends(b, k, group, { hex: 0xf9c126, type: 0, post: [.661, 1.442], wall: 1.184, line: [[.668, .37], [.668, .92], ...arc(.948, .92, -.28, .28), [1.184, 1.20]], clips: [.55, .88], clip: [0xf9c126, .052, .075, .020], cap: [0xe6e7e4, [[1.17, .445], [1.17, .345], ...arc(.69, .395, -.05, -.05, PI / 2, 0), ...arc(.69, .395, -.05, .05)], .044] });
  };
  // 板南線與中和新蘆線：座椅端一支落地立柱，到窗頂往走道彎進吊環橫桿；三個夾座夾住一片高隔板。
  const pillar = o => ({ post: [.911, 1.497], wall: 1.42, line: [[.911, .02], [.911, 1.56], ...Array.from({ length: STEP }, (_, i) => { const t = (i + 1) / STEP; return [mix(.911, .8565, t * t * (3 - 2 * t)), mix(1.56, 1.78, t)]; }), [.8565, 1.905]],
    clips: [.27, .81, 1.38], plate: [[1.416, .13], ...arc(1.036, .22, -.09, -.09, PI / 2, 0), ...arc(1.036, 1.43, -.09, .09), [1.416, 1.52]], ...o });
  CARS.c321 = ({ b, k, group }) => ends(b, k, group, pillar({ clip: [0x1d2327, .085, .050, .026], smoke: true }));
  CARS.c371 = ({ b, k, m, trip, group }) => {
    // 椅背上沒有握把；走道側那支立柱是真的
    b.hide(b.pick(0x9aacb2, p => p.n === 90 && near(p.w, .129, .01) && near(p.h, .224, .01))); ends(b, k, group, pillar({ clip: [0xb4bcbe, .095, .072, .026] }));
    // 支線的車內牌寫自己的線名與代表色。
    if (!/支線/.test(trip?.line || "")) return; const c = trip.color, ink = "#33292c";
    plate(m, 10, 94, 612, 106, (g, w, h) => {
      g.fillStyle = "#faf7ee"; g.fillRect(0, 0, w, h); g.fillStyle = c; g.fillRect(0, 0, 124, h); g.fillRect(139, 76, 451, 6);
      write(g, trip.line, 62, 38, 30, ink, 112); write(g, "C371", 62, 77, 20, ink, 112);
      [trip.a.name, trip.b.name].forEach((n, i) => { const x = i ? 477 : 249; write(g, n, x, 37, 40, "#1f3038", 208); for (const [r, f] of [[13, c], [7, "#fff"]]) { g.fillStyle = f; g.beginPath(); g.arc(x, 79, r, 0, 7); g.fill(); } });
      g.fillStyle = c; g.beginPath(); g.moveTo(348, 64); g.lineTo(378, 79); g.lineTo(348, 94); g.fill();
    });
  };
  // DR1000 與 C381 的路線圖照車款畫死，一款只有一條線。同款車跑別條線時，重畫成那條線自己的站。
  // 座標照原圖的 1728×288，四周各多畫 8，蓋掉原圖向外延伸的邊。
  const strip = (m, draw) => plate(m, 4, 4, 872, 152, g => { g.scale(.5, .5); g.translate(8, 8); g.fillStyle = "#fffef9"; g.fillRect(-8, -8, 1744, 304); draw(g); });
  const route = key => Array.isArray(window.catalog) && window.catalog.find(l => l.id === key + "-a");
  const rail = (g, x0, x1, y, w, r, n, color) => {
    g.fillStyle = color; g.fillRect(x0, y - w / 2, x1 - x0, w);
    for (let i = 0; i < n; i++) for (const [q, c] of [[r, color], [r * .58, "#fff"]]) { g.fillStyle = c; g.beginPath(); g.arc(x0 + (x1 - x0) * i / (n - 1), y, q, 0, 7); g.fill(); }
  };
  // 一整排字用同一個大小：最寬的那個放得下為準。
  const fit = (g, L, size, max, weight) => { g.font = `${weight} ${size}px ${FONT}`; return Math.min(size, size * max / Math.max(...L.map(t => g.measureText(t).width))); };
  const BRANCH = { "tra-jiji": "Jiji", "tra-shenao": "Shen’ao", "tra-neiwan": "Neiwan", "tra-pingxi": "" };
  const LATIN = { 二水: "Ershui", 源泉: "Yuanquan", 濁水: "Zhuoshui", 龍泉: "Longquan", 集集: "Jiji", 水里: "Shuili", 車埕: "Checheng", 瑞芳: "Ruifang", 海科館: "Haikeguan", 八斗子: "Badouzi",
    新竹: "Hsinchu", 北新竹: "North Hsinchu", 千甲: "Qianjia", 新莊: "Xinzhuang", 竹中: "Zhuzhong", 上員: "Shangyuan", 榮華: "Ronghua", 竹東: "Zhudong", 橫山: "Hengshan", 九讚頭: "Jiuzantou", 合興: "Hexing", 富貴: "Fugui", 內灣: "Neiwan" };
  CARS.dr1000 = ({ m, trip }) => {
    // 直通車會跨線：在支線上寫那條支線，開到幹線時寫這班車原本的支線。
    const here = trip?.id?.slice(0, -2), key = here in BRANCH ? here : window.trip23?.line, en = BRANCH[key], line = en && route(key); if (!line) return;
    const names = line.stations.map(s => s.name); if (key === "tra-neiwan" && names[0] === "北新竹") names.unshift("新竹");
    const n = names.length, x0 = 130, gap = (1728 - x0 * 2) / (n - 1), sub = names.map(s => (LATIN[s] || "").split(" "));
    strip(m, g => {
      g.fillStyle = "#204b4c"; g.fillRect(-8, -8, 1744, 72); write(g, line.line, 114, 33, 46, "#fff", 212); write(g, en + " Line", 252, 34, 36, "#fff", 305, "left", 600); write(g, "試乘路線圖", 1575, 34, 33, "#fff", 260);
      for (const [c, P] of [["#507c69", [584, 64, 729, 26, 768, 42, 894, 8, 1021, 53, 1088, 25, 1211, 64]], ["#88a985", [683, 64, 807, 32, 875, 57, 962, 31, 1076, 58, 1192, 17, 1321, 64]]]) {
        g.fillStyle = c; g.beginPath(); for (let i = 0; i < P.length; i += 2) g.lineTo(P[i], P[i + 1]); g.fill();
      }
      rail(g, x0, 1728 - x0, 183, 18, 22, n, line.color);
      const a = fit(g, names, 51, Math.min(210, gap - 14), 700), b = fit(g, sub.flat(), 34, Math.min(223, gap - 12), 600);
      names.forEach((s, i) => { const x = x0 + gap * i; write(g, s, x, 116, a, "#172935", 999); sub[i].forEach((t, j) => write(g, t, x, (sub[i].length > 1 ? 232 : 243) + j * b * 1.1, b, "#172935", 999, "center", 600)); });
    });
    // 車廂廣告裡的地名也跟著換。
    plate(m, 22, 399, 95, 15, (g, w, h) => { g.fillStyle = "#d9eedc"; g.fillRect(0, 0, w, h); write(g, line.line.slice(0, -1) + "風景明信片", 47.5, 7, 12.5, "#246356", 93, "center", 600); });
  };
  CARS.c381 = ({ b, k, m, trip, group }) => {
    ends(b, k, group, { post: null, wall: 1.451, line: x => [[x, .02], ...arc(x + .13, 1.583, -.13, .13), [1.451, 1.713]], clips: [.31, .86, 1.45], clip: [0xb4bcbe, .077, .058, .024], glass: [.24, 9], gap: .034 });
    const line = /^mrt-G-[ab]$/.test(trip?.id || "") && route("mrt-G"); if (!line) return;
    const names = line.stations.map(s => s.name), n = names.length, x0 = 54, gap = (1728 - x0 * 2) / (n - 1), c = line.color;
    strip(m, g => {
      g.fillStyle = c; g.fillRect(-8, -8, 1744, 53); write(g, line.line, 114, 24, 34, "#fff", 212); write(g, "Songshan–Xindian Line", 252, 24, 29, "#fff", 335, "left", 600); write(g, "試乘路線圖", 1600, 24, 27, "#fff", 260);
      rail(g, x0, 1728 - x0, 209, 11, 16, n, c);
      names.forEach((s, i) => {
        const x = x0 + gap * i; [...s].forEach((t, j) => write(g, t, x, 176 - (s.length - 1 - j) * 26, 26, "#172935", 48));
        g.fillStyle = c; g.fillRect(x - 32, 234, 64, 42); write(g, "G" + String(i + 1).padStart(2, "0"), x, 256, 27, "#fff", 60);
      });
    });
  };
  CARS["alishan-dl"] = ({ b, k }) => {
    // 椅背跟高鐵同一個形狀，只是沒有桌板，改從椅背本身推回座標。
    const L = seats(b, 0x517258, size(.409, .76, .213, .012), .403, -.004, -.101); b.hide(b.pick(0xa5c492)); b.hide(b.pick([0x9aacb2, 0x707272, 0x4d5450], p => near(p.w, .31, .02) && p.y < .3 && p.h < .05 && p.d < .05));
    const cloth = [[.752, -.0835], [.786, -.062], [.7965, -.042], [.7965, -.012], [.783, .040], [.738, .0605], [.684, .0785], [.600, .0765], [.545, .076]];
    for (const s of L) { k.at(s.m); k.strip(cloth, -.15 + wobble(s) * .012, .15 + wobble(s) * .012, 0xa9c597, 7); }
  };

  // 三鶯線：米白椅、兩端天空藍，藍色門片、天空藍吊環、深紫藍地板，走道正中是三股合抱的立柱。
  CARS.sanying = ({ b, k, room, group, book, straps, doors }) => {
    const F = room.floor = -1.4955, WALL = 0xe7e5e5, SKY = 0x3d9ad4, bays = [0, 1, 2, 3].map(i => -4.25 - 4.74 * i), sides = [-1, 1];
    room.half = 1.5; room.z = [-20.23, 1.6]; if (room.lamp) room.lamp = [room.lamp[0], room.lamp[1], room.lamp[2] - F, 1.25];
    const child = f => group.children.filter(o => o.isMesh && f(o)), hue = h => child(o => !o.geometry.attributes.color && o.material.isMeshPhongMaterial && !o.material.map && o.material.color.getHex() === h).map(book);
    b.tint(b.pick(0xf3f4f4), WALL); b.tint(b.pick(0xf3f4f4, p => p.w > 2.9), 0xf6f7f7); b.tint(b.pick(0xb7bec2), 0xdfe2e3);
    // 椅子：每張長椅頭尾兩席是藍的。
    const pads = b.pick(0x2f6fb0), next = (p, d) => pads.some(q => q.n === p.n && Math.abs(q.x - p.x) < .02 && Math.abs(q.z - p.z - d) < .06 && Math.abs(q.y - p.y) < .02);
    for (const p of pads) b.tint([p], next(p, .492) && next(p, -.492) ? 0xebe8e0 : SKY, 24);
    b.tint(b.pick(0xf4f7f9), 0xebe8e0, 24); b.tint(b.pick(0x265c93), 0xdbd8d0); b.hide(b.pick([0x2d6aa9, 0x184068, 0x8ea7b0, 0xbec4c5, 0x273038]));
    b.tint(b.pick(0xfac842), 0x2a3035); b.tint(b.pick(0xa4acac, p => p.w < .02 && p.d > 2), 0xd3d4d5);
    b.tint(b.pick(0xa4acac, p => p.d < .1), WALL); b.bend(b.pick(0xa4acac, p => p.d < .1), (x, y, z, p) => [x, y, p.z + (z - p.z) * 11]);
    for (const p of b.pick(0xa4acac, p => p.d < .1)) for (const e of sides) k.box(p.x, p.y, p.z + e * .131, .034, .87, .012, 0x1d2429);
    for (const q of hue(0x364553)) q.hide(q.pick(0x364553, p => p.d > 1.6 && p.w < .03 || p.h > 1.9 && p.z < -20));
    for (const q of hue(0x98a9b2)) q.hide(q.pick(0x98a9b2, p => p.d > 1.9 && p.h < .04 || near(p.w, .49, .01) && p.h < .04 || p.h > 1.8 && p.w > .08));
    // 地板的花紋改由材質自己算。
    for (const o of child(o => o.material.map && o.material.isMeshPhongMaterial)) { o.visible = false; rig.undo.push(() => { o.visible = true; }); }
    b.tint(b.pick(0x364150), 0x54537b, 6); room.chips = [.55, .021, 0x7e7da3, 0x3a3957];
    for (const o of doors) { const q = book(o); q.tint(q.pick(0xb7bec1), 0x2c8ccb); }
    for (const q of straps) {
      if (q.mesh.geometry.attributes.color) { q.b.tint(q.b.pick(0x6f7379), 0xd9dcdd); triangle(q, 0x316eb3, 0x4aa7de, 1.22); }
      else { const m = q.mesh.material, c = q.mesh.material = m.clone(); c.color.setHex(0xc3c8ca); rig.undo.push(() => { q.mesh.material = m; c.dispose(); }); }
    }
    // 車門兩側的立柱飾板、緊急設備，椅子端頭的玻璃隔板。
    const post = [[0, -.135], [.075, -.135], [.098, -.122], [.108, -.095], [.108, .095], [.098, .122], [.075, .135], [0, .135]], turn = e => new T.Matrix4().makeRotationZ(e * PI / 2), glass = new Kit(), n = { fine: 6, standard: 4, light: 2 }[tier];
    for (const z of bays) {
      for (const x of sides) for (const e of sides) {
        const q = z + e * .895; k.at(new T.Matrix4().makeTranslation(x * 1.478, 0, q).multiply(turn(x))); x > 0 ? k.strip(post, F, .47, WALL, 0) : k.strip(post, -.47, -F, WALL, 0); k.at(null);
        if (e < 0) continue; const f = x * 1.3695, face = (y, w, h, hex) => x < 0 ? k.quad([f, y - h / 2, q + w / 2], [f, y - h / 2, q - w / 2], [f, y + h / 2, q - w / 2], [f, y + h / 2, q + w / 2], hex, 0) : k.quad([f, y - h / 2, q - w / 2], [f, y - h / 2, q + w / 2], [f, y + h / 2, q + w / 2], [f, y + h / 2, q - w / 2], hex, 0);
        face(.10, .13, .20, 0xeeeeec); face(.035, .13, .055, 0xc93a30); k.box(x * 1.355, -.25, q, .034, .24, .062, 0xb9342b); k.box(x * 1.340, -.275, q, .02, .09, .05, 0xf0b92a); face(-.56, .13, .22, 0xeeeeec); face(-.635, .13, .06, 0xc93a30);
      }
      cage(k, 0, z, F, .74);
    }
    const mid = [...new Set(pads.map(p => Math.round((p.z + 1.88) / 4.74)))].map(i => -1.88 + 4.74 * i);
    for (const z of mid) for (const x of sides) {
      k.box(x * 1.30, F + .315, z, .28, .10, 1.94, 0xd2cfc8);
      for (const e of sides) {
        const q = z + e * 1.029, L = [[1.425, -1.00], [.945, -1.00], [.945, -.04]], P = [1.425, -1.00]; for (let i = 0; i <= n; i++) { const a = i / n * PI / 2; L.push([1.105 - .16 * Math.cos(a), -.04 + .16 * Math.sin(a)]); } L.push([1.425, .12]);
        for (let i = 1; i < L.length - 1; i++) { const s = glass.p.length / 3; glass.col.setHex(0xffffff); for (const v of [P, L[i], L[i + 1]]) glass.put(x * v[0], v[1], q, 0, 0, 1, .5, .5); glass.i.push(s, s + 1, s + 2); }
        for (let i = 2; i < L.length; i++) { const u = L[i - 1], v = L[i], l = Math.hypot(v[0] - u[0], v[1] - u[1]); k.at(new T.Matrix4().makeTranslation(x * (u[0] + v[0]) / 2, (u[1] + v[1]) / 2, q).multiply(new T.Matrix4().makeRotationZ(Math.atan2(v[1] - u[1], x * (v[0] - u[0]))))); k.box(0, 0, 0, l, .005, .009, 0xc4d6d8); } k.at(null);
        for (const y of [-.72, -.30]) k.box(x * .934, y, q, .036, .034, .040, 0x4b5053);
      }
    }
    pane(glass, group);
    // 車頂：兩道風口、接縫，吊桿頂端的底座。
    for (const x of [-.31, .31]) { k.quad([x - .035, .7295, room.z[0]], [x + .035, .7295, room.z[0]], [x + .035, .7295, room.z[1]], [x - .035, .7295, room.z[1]], 0x596166, 0); k.box(x, .7285, -9.3, .010, .004, 21.8, 0xd9dcdc); }
    for (let z = 1.2; z > -20; z -= 2.37) k.quad([-.59, .730, z - .004], [.59, .730, z - .004], [.59, .730, z + .004], [-.59, .730, z + .004], 0x9da3a5, 0);
    // 車端改成開放走道。
    b.bend(b.pick(0xf3f4f4, p => near(p.w, 1.045) && p.h > 2), (x, y, z) => [Math.abs(x) < .7 ? Math.sign(x) * .64 : x, y, z]); b.bend(b.pick(0xf3f4f4, p => near(p.w, 1.14) && p.h < .5), (x, y, z) => [x * 1.14, y < .5 ? .47 : y, z]);
    bellows(k, .64, F, .47, -20.27, 9);
  };
  // 三股合抱的中央立柱。
  function cage(k, x, z, y0, y1) {
    const n = { fine: 14, standard: 9, light: 5 }[tier], g = { fine: 9, standard: 6, light: 4 }[tier], c = 0x9a9ea0, a = y0 + .27, h = y1 - .24 - a;
    k.lathe(x, y0, z, [[.052, 0], [.050, .010], [.020, .020]], seg, c, 0); k.pipe([[x, y0 + .01, z], [x, a + .04, z]], .0165, g, c, 0); k.pipe([[x, a + h - .04, z], [x, y1, z]], .0165, g, c, 0);
    for (let j = 0; j < 3; j++) { const L = [], t = j / 3 * PI * 2 + .5; for (let i = 0; i <= n; i++) { const u = i / n, r = .012 + .112 * Math.pow(Math.sin(PI * u), .8); L.push([x + r * Math.cos(t), a + h * u, z + r * Math.sin(t)]); } k.pipe(L, .0135, g, c, 0); }
  }
  // 折棚：一圈一圈深淺相間。
  function bellows(k, half, y0, y1, z, n) {
    for (let i = 0; i < n; i++) {
      const q = z - .044 - i * .088, a = i & 1 ? .055 : 0, c = i & 1 ? 0x363c40 : 0x5d666a;
      for (const x of [-1, 1]) k.box(x * (half + .05 + a), (y0 + y1) / 2, q, .10, y1 - y0, .088, c); k.box(0, y1 + .04 + a, q, half * 2 + .2, .08, .088, c); k.box(0, y0 - .003, q, half * 2, .010, .080, i & 1 ? 0x8d9699 : 0x6b7478);
    }
  }
  const smooth = P => new T.CatmullRomCurve3(P.map(([x, y]) => new T.Vector3(x, y, 0))).getPoints(STEP * 3).map(v => [v.x, v.y]);
  // 長椅兩端的扶手：一支彎管加上夾座與隔板，取代原本的立柱、折角框與矮隔板。尺寸都從車廂正中往車壁量，左右對稱。
  // post 是原本立柱的 [位置, 高]，line 是新管子由下往上的走法，clips 是夾座的高度，clip 是夾座的 [顏色, 寬, 高, 厚]。
  // board 與 glass 是順著管子彎的隔板，寫 [下緣, 上緣]，離管子 gap；plate 是自己有輪廓的透明板；smoke 是灰玻璃；cap 是椅端托座或側板的 [顏色, 輪廓, 厚]。
  function ends(b, k, group, { hex = 0x9aacb2, type = 1, post, wall, line, clips, clip, board, glass, plate, gap, smoke, cap }) {
    const r = .0165, panes = new Kit(), at = [], old = p => p.d < .04 && (post ? near(Math.abs(p.x), post[0], .02) && near(p.h, post[1], .02) : near(p.w, .032, .004) && near(p.h, 1.88, .02));
    for (const p of b.pick(hex, old)) {
      const s = Math.sign(p.x), L = b.pick(hex, q => q.x * s > 0 && Math.abs(q.z - p.z) < .02 && near(q.x, p.x, .02)), z = (Math.min(...L.map(q => q.lo[2])) + Math.max(...L.map(q => q.hi[2]))) / 2;
      if (!at.some(q => q.s === s && near(q.z, z, .05))) at.push({ s, z, x: Math.abs(p.x) });
    }
    const beside = (x, z, e) => at.some(q => q.s * x > 0 && Math.abs(q.z - z) < e);
    const gone = b.pick([hex, 0xb6b8af, 0x364553, 0xacbdc1], p => p.d < .06 && beside(p.x, p.z, .03) && (old(p) || p.h < 1.7 && Math.abs(p.x) < wall));
    for (const { s, z, x } of at) b.hide(gone.filter(p => p.x * s > 0 && Math.abs(p.z - z) < .03), [s * x, .3, z]);
    for (const { s, z, x } of at) {
      const L = typeof line === "function" ? line(x) : line, flip = Q => Q.map(([u, y]) => [s * u, y]), up = y => { const i = Math.max(1, L.findIndex(q => q[1] >= y)), a = L[i - 1], c = L[i]; return mix(a[0], c[0], clamp((y - a[1]) / (c[1] - a[1] || 1))); };
      k.at(new T.Matrix4().makeTranslation(0, 0, z)); k.tube(flip(L), r, SIDES, hex, type, true); k.at(null);
      if (L[0][1] < .05) k.lathe(s * L[0][0], 0, z, [[.030, 0], [.028, .030], [r, .055]], seg, hex, type);
      const [ex, ey] = L[L.length - 1]; if (ex === wall) { k.at(new T.Matrix4().makeTranslation(s * wall, ey, z).multiply(new T.Matrix4().makeRotationZ(s * PI / 2))); k.lathe(0, 0, 0, [[.026, 0], [.025, .012], [r, .016]], seg, hex, type); k.at(null); }
      else if (ey > 1.8) {
        // 頂端接進吊環橫桿；橫桿沒伸到立柱這裡的，補一截過來
        const bar = b.pick(hex, q => q.d > .3 && q.x * s > 0 && near(Math.abs(q.x), ex, .02) && near(q.y, ey, .02)).map(q => clamp(z, q.lo[2], q.hi[2])).reduce((m, q) => Math.abs(q - z) < Math.abs(m - z) ? q : m, 99), d = Math.abs(bar - z), Y = 1.915;
        if (d > .001 && d < .4) { k.at(new T.Matrix4().makeTranslation(s * ex, Y, (bar + z) / 2).multiply(new T.Matrix4().makeRotationY(PI / 2))); k.tube([[-d / 2, 0], [d / 2, 0]], .0155, SIDES, hex, type, true); k.at(null); }
        k.lathe(s * ex, Y, z, [[0, -.024], [.020, -.020], [.020, .020], [0, .024]], seg, hex, type, 2);
      }
      // 夾座：套住管子的一截，加上往車壁伸的方塊
      const [ch, cw, chh, cd] = clip, tone = typeof ch === "function" ? ch(s, z) : ch, ct = tone === 0xb4bcbe ? 1 : 0;
      for (const y of clips) { const q = up(y), h = chh / 2 + .009; k.lathe(s * q, y, z, [[r, -h], [.0225, -h + .002], [.0225, h - .002], [r, h]], seg, ct ? hex : tone, ct ? type : 0); k.box(s * (q + .017 + (cw - .017) / 2), y, z, cw - .017, chh, cd, tone, ct); }
      if (cap) k.slab(flip(cap[1]), z, cap[2], cap[0], 9);
      // 順著管子的隔板輪廓：每一點朝車壁那側退 gap，再接到車壁
      const inner = gap && L.map((q, i) => { const a = L[Math.max(0, i - 1)], c = L[Math.min(L.length - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; return [q[0] + dy / l * gap, q[1] - dx / l * gap]; });
      const cut = ([lo, hi]) => { const Q = [], P = inner.filter((q, i) => !i || q[1] > inner[i - 1][1]); P.forEach((q, i) => { const a = P[i - 1]; for (const y of [lo, hi]) if (a && a[1] < y && q[1] > y) Q.push([mix(a[0], q[0], (y - a[1]) / (q[1] - a[1])), y]); if (q[1] >= lo && q[1] <= hi && q[0] < wall - .006) Q.push(q); }); const e = wall - .006; return [[e, lo], ...Q, [e, Q[Q.length - 1][1]]]; };
      if (board) k.slab(flip(cut(board)), z, .020, board[2], 9);
      const G = plate || glass && cut(glass); if (!G) continue;
      const Q = flip(G), v = panes.p.length / 3; panes.col.setHex(0xffffff); for (const q of Q) panes.put(q[0], q[1], z, 0, 0, 1, .5, .5); for (let i = 1; i < Q.length - 1; i++) panes.i.push(v, v + i, v + i + 1);
      for (let i = 1; i < Q.length; i++) { const u = Q[i - 1], w = Q[i]; k.at(new T.Matrix4().makeTranslation((u[0] + w[0]) / 2, (u[1] + w[1]) / 2, z).multiply(new T.Matrix4().makeRotationZ(Math.atan2(w[1] - u[1], w[0] - u[0])))); k.box(0, 0, 0, Math.hypot(w[0] - u[0], w[1] - u[1]), .004, .009, smoke ? 0x4d575b : 0xc4d6d8); }
      k.at(null);
    }
    pane(panes, group, smoke);
    // 折角框裡的舊玻璃跟車窗併在同一塊網格，一片四個頂點，只收這幾片。
    group.traverse(o => {
      const A = o.material?.isShaderMaterial && o.geometry?.index && o.geometry.attributes.position; if (!A) return; const P = A.array, keep = P.slice(); let hit = 0;
      for (let i = 0; i + 12 <= P.length; i += 12) if ([2, 5, 8, 11].every(j => beside(P[i], P[i + j], .02)) && Math.abs(P[i]) < wall - .02) { for (let v = 3; v < 12; v++) P[i + v] = P[i + v % 3]; hit++; }
      if (hit) { A.needsUpdate = true; rig.undo.push(() => { P.set(keep); A.needsUpdate = true; }); }
    });
  }
  // 透明隔板另外一塊，不寫深度。
  function pane(k, group, smoke) {
    if (!k.i.length) return; const m = new T.MeshBasicMaterial({ color: smoke ? 0x2c3437 : 0xe3eef0, transparent: true, opacity: smoke ? .34 : .13, side: T.DoubleSide, depthWrite: false }), o = k.mesh(m);
    o.name = "玻璃隔板"; o.updateMatrix(); group.add(o); o.updateMatrixWorld(true); rig.undo.push(() => { group.remove(o); o.geometry.dispose(); m.dispose(); });
  }

  // ───────────────────────── 後面幾節車 ─────────────────────────
  // 捷運重運量與三鶯線的車廂之間是開放走道，一路望得到後面幾節。把這節車從走道口看得見的部分抄一份接上去，彎道時一節一節跟著軌道擺。
  // cut 是走道的盡頭、front 是下一節車的起點（車廂場景的 z）；沒寫就從折棚與地板找。door 是要拿掉的門片。
  const OPEN = { c321: { cars: 3 }, c371: { cars: 3 }, c381: { cars: 3, cut: -21.6, front: 2.336, door: 0x888f88 }, "krtc-siemens": { cars: 2 }, "tymc-commuter": { cars: 2 }, sanying: { cars: 1, cut: -21.062, front: 1.6 } };
  function through({ b, k, room, group, main, doors, straps, trip }, spec) {
    const G = main.matrixWorld.elements[14], cut = spec.cut != null ? spec.cut - G : Math.min(...b.pick(0x41484a, p => p.h > 1.5 && p.z < 0).map(p => p.lo[2])), front = spec.front != null ? spec.front - G : room.z[1], pitch = front - cut;
    if (!(pitch > 8 && pitch < 40)) return; if (spec.door) b.hide(b.pick(spec.door, p => p.w > 1 && p.h > 1.5));
    const count = Math.min(/支線/.test(trip?.line || "") ? 1 : spec.cars, { fine: 3, standard: 2, light: 1 }[tier]), edge = { fine: .045, standard: .08, light: .2 }[tier] ** 2;
    const eye = rig.cab.cam.matrixWorld.elements[14] - G, wide = .66 / (eye - cut), inv = main.matrixWorld.clone().invert(), v = new T.Vector3();
    // 抄一份：只留走道口看得見、夠大的面。原本那截假車廂順手從網格裡拿掉。
    const copy = (list, names) => {
      const out = names.map(() => []), index = []; let n = 0;
      for (const { o, q } of list) {
        const X = o && o !== main ? inv.clone().multiply(o.matrixWorld) : null, N = X && new T.Matrix3().getNormalMatrix(X), src = { position: q.P, normal: q.N, uv: q.U, color: q.C }, I = q.I, map = new Int32Array(q.P.length / 3).fill(-1); let P = q.P;
        if (X) { P = new Float32Array(q.P); for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(X); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; } }
        for (let t = 0; t < I.length; t += 3) {
          const a = I[t] * 3, c = I[t + 1] * 3, d = I[t + 2] * 3, z0 = Math.min(P[a + 2], P[c + 2], P[d + 2]);
          if (z0 < cut - .02) { if (q.kept) { q.kept.push([I, t, I.slice(t, t + 3)]); I[t + 1] = I[t + 2] = I[t]; q.used.add("index"); } continue; }
          if (Math.max(P[a + 2], P[c + 2], P[d + 2]) > front + .01 || z0 > front - .3) continue;
          // 靠牆的小零件要到遠處才看得見；大片的牆與窗框在彎道上會露出來，一律留著。
          const l = (e, f) => (P[e] - P[f]) ** 2 + (P[e + 1] - P[f + 1]) ** 2 + (P[e + 2] - P[f + 2]) ** 2, far = Math.max(l(a, c), l(c, d), l(d, a));
          if (far < edge || far < .3 && Math.min(Math.abs(P[a]), Math.abs(P[c]), Math.abs(P[d])) > .45 + wide * (eye - z0 + pitch)) continue;
          for (const e of [a, c, d]) {
            const i = e / 3; if (map[i] < 0) {
              map[i] = n++; names.forEach((k, j) => {
                if (k === "position") out[j].push(P[e], P[e + 1], P[e + 2]); else if (k === "normal") { v.set(q.N[e], q.N[e + 1], q.N[e + 2]); if (N) v.applyMatrix3(N).normalize(); out[j].push(v.x, v.y, v.z); }
                else if (k === "uv") out[j].push(q.U[i * 2], q.U[i * 2 + 1]); else out[j].push(src[k][e], src[k][e + 1], src[k][e + 2]);
              });
            }
            index.push(map[i]);
          }
        }
      }
      const g = new T.BufferGeometry(); names.forEach((k, j) => g.setAttribute(k, new T.BufferAttribute(new Float32Array(out[j]), k === "uv" ? 2 : 3))); g.setIndex(index); return g;
    };
    const raw = o => { const A = o.geometry.attributes; return { o, q: { P: A.position.array, N: A.normal.array, U: A.uv.array, C: A.color?.array, I: o.geometry.index.array } }; };
    const body = [{ o: main, q: b }, { o: null, q: { P: k.p, N: k.n, U: k.u, C: k.c, I: k.i } }, ...doors.map(raw)];
    if (tier === "fine") for (const s of straps) for (const o of s.mesh.parent.children) if (o.isMesh && o.geometry.attributes.color && !body.some(x => x.o === o)) body.push(raw(o));
    const lights = []; for (const o of group.children) if (o.isMesh && o.material.isMeshBasicMaterial && !o.material.map && o.geometry.attributes.uv && o.geometry.index && Math.min(o.material.color.r, o.material.color.g, o.material.color.b) > .8 && !o.material.transparent) { const q = new Book(o); rig.books.push(q); lights.push({ o, q }); }
    const list = [[copy(body, ["position", "normal", "uv", "color"]), main.material]]; if (lights.length) list.push([copy(lights, ["position"]), lights[0].o.material]);
    const end = new Kit(), y = room.floor, z = cut + .02; end.quad([-1.45, y, z], [1.45, y, z], [1.45, y + 2.2, z], [-1.45, y + 2.2, z], 0xc9ccca, 0); end.quad([-.42, y, z + .02], [.42, y, z + .02], [.42, y + 1.86, z + .02], [-.42, y + 1.86, z + .02], 0x9aa3a5, 0); end.quad([-.22, y + 1.02, z + .03], [.22, y + 1.02, z + .03], [.22, y + 1.62, z + .03], [-.22, y + 1.62, z + .03], 0x2b353b, 0);
    const people = []; if (tier === "fine") rig.cab.sc.traverse(o => { if (o.name === "車內旅客135" && o.isMesh) people.push(o); });
    const train = rig.train = { s: NaN, cut, front, pitch, cars: [], people: [], tris: list.reduce((n, [g]) => n + g.index.count / 3, 0) };
    for (let i = 0; i < count; i++) {
      const g = new T.Group(); g.name = "後面的車廂"; g.matrixAutoUpdate = false; group.add(g); train.cars.push(g);
      const add = (geo, m, X) => { const o = new T.Mesh(geo, m); o.matrixAutoUpdate = false; if (X) { o.matrix.copy(X); o.frustumCulled = false; train.people.push(o); } g.add(o); };
      for (const [geo, m] of list) add(geo, m); if (i === count - 1) { const o = end.mesh(main.material); g.add(o); list.push([o.geometry]); }
      // 下一節車的人：同一群人左右對調，動作跟著這節車一起算，不另外花力氣。
      if (!i) for (const o of people) add(o.geometry, o.material, new T.Matrix4().makeScale(-1, 1, 1).multiply(inv).multiply(o.matrixWorld));
    }
    rig.undo.push(() => { for (const g of train.cars) group.remove(g); for (const [g] of list) g.dispose(); });
  }
  // 每節車照自己那段軌道的方向擺，再加一點行駛中的搖晃。
  function sway(r) {
    // 換場景的第一格，ride 還是上一段的，要看 core90 的
    const t = window.core90?.trip || window.ride?.trip, s = t && window.ride?.trip !== t ? t.clock?.(window.core90.t).s : window.ride?.state?.s; if (!t?.angle || !(Math.abs(s - r.s) > .04 || r.s !== r.s)) return; r.s = s;
    const a0 = t.angle(s), live = clamp((window.ride.state.v || 0) / 15), E = r.E ||= new T.Euler(0, 0, 0, "YXZ"), M = r.M ||= new T.Matrix4(); let x = 0, z = r.cut;
    r.cars.forEach((g, i) => {
      let a = t.angle(s + r.pitch * (i + 1)) - a0; a = Math.atan2(Math.sin(a), Math.cos(a)); if (!(Math.abs(a) < .9)) a = 0;
      E.set(0, a + .0014 * live * Math.sin(s * .19 + i * 1.7), .0022 * live * Math.sin(s * .31 + i * 2.1)); g.matrix.makeRotationFromEuler(E).setPosition(x, 0, z).multiply(M.makeTranslation(0, 0, -r.front));
      g.updateMatrixWorld(true); x -= Math.sin(a) * r.pitch; z -= Math.cos(a) * r.pitch;
    });
  }

  // ───────────────────────── 掛上與拆下 ─────────────────────────
  // 台鐵的對號車由班次決定車款（trip23.stock），客室另外照 coach.mjs 做；藍皮普快跟莒光號共用底子，內裝各自不同。
  const LEND = { emu600: "emu500", emu400: "emu500", shinkansen0: "thsr-700t" };
  const stock = () => window.trip23?.stock, asked = new URLSearchParams((window.frameElement?.src || '').split('?')[1]), chosen = asked.get('body'), id = () => stock()?.salon || (m => m && m === LEND[chosen] ? chosen : m)(window.ride?.state?.fleet39?.id); // 借同一種車廂、自己上色的車；車款看外框的網址，頁面自己的網址開起來就被改寫過
  // 自製列車自己挑的椅布顏色，沒有就照車款
  const dyed = /^[\da-f]{6}$/i.test(asked.get('cloth')) ? parseInt(asked.get('cloth'), 16) : null, dye = hex => dyed ?? hex;
  function measure(b, group) {
    const F = [...b.runs.keys()].flatMap(h => b.pick(h, p => p.type === 6 && p.w * p.d > .2)), room = { floor: 0, z: [99, -99], half: 0, lamp: null, chips: null, top: null };
    for (const p of F) { room.z[0] = Math.min(room.z[0], p.lo[2]); room.z[1] = Math.max(room.z[1], p.hi[2]); room.half = Math.max(room.half, Math.abs(p.lo[0]), Math.abs(p.hi[0])); }
    // 燈管：純發光、接近白色、貼在車頂的那幾片。
    let lo = 9, hi = 0, top = 0; const off = b.mesh.position;
    group.traverse(o => {
      const m = o.material, A = o.geometry?.attributes?.position; if (!m?.isMeshBasicMaterial || m.map || !A || o.isInstancedMesh || Math.min(m.color.r, m.color.g, m.color.b) < .8) return;
      for (let i = 0; i < A.count; i++) top = Math.max(top, A.getY(i));
      for (let i = 0; i < A.count; i++) if (A.getY(i) > top - .05) { const x = Math.abs(A.getX(i)); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    });
    if (hi > lo) room.lamp = [lo, hi, top, 1];
    return room;
  }
  // 吊環是一整排併成一塊、原點在橫桿上，整塊一起晃。
  const hangs = o => { const b = new T.Box3().setFromBufferAttribute(o.geometry.attributes.position); return b.max.y < .1 && b.min.y > -.7 && b.max.x - b.min.x < .3 && b.max.z - b.min.z > 2; };
  function mount(cab, home) {
    // 三鶯線的內裝是另一種較簡單的材質，沒有共用的標示貼圖。
    const { coach } = stock() || {}, base = coach?.CARS[id()], spec = base && dyed != null ? { ...base, seat: [dyed, 25], cover: base.cover && [0xe9e8e2, base.cover[1]], cloth: dyed } : base, plain = spec || id() === "sanying" || id() === "tymc-express", mine = o => plain ? o.material?.isMeshPhongMaterial && !o.geometry.attributes.blWeight : o.material?.signage135;
    let main = null; home.traverse(o => { if (o.isMesh && mine(o) && o.geometry.attributes.uv && o.geometry.attributes.color && o.geometry.index && (!main || o.geometry.attributes.position.count > main.geometry.attributes.position.count)) main = o; });
    if (!main) return null;
    const t0 = performance.now(), m = main.material, group = main.parent; rig = { cab, main, m, undo: [], id: id() };
    const b = new Book(main), k = new Kit(), room = measure(b, group); rig.b = b; rig.room = room; S.parts = 0;
    // 燈罩接縫與格柵上的細條原本浮在頂板下面，遠看像掛著的棍子。
    b.hide(b.pick(0xb6b8af, p => p.y > 1.7 && p.h < .014 && (near(p.w, .194, .006) || near(p.w, .36, .02)) && p.d < .03));
    const straps = rig.straps = [], doors = [], books = rig.books = [b], book = o => { const q = new Book(o); books.push(q); return q; };
    for (const g of group.parent.children) for (const o of g.children) {
      if (o === main || !o.isMesh || !mine(o) || !o.geometry?.index || !o.geometry.attributes.uv) continue;
      if (hangs(o)) straps.push({ mesh: o, b: book(o), add(k) { const t = k.mesh(o.material); g.add(t); t.updateMatrixWorld(true); rig.undo.push(() => { g.remove(t); t.geometry.dispose(); }); } });
      else if (g !== group && o.geometry.attributes.color) doors.push(o);
    }
    const car = { b, k, m, room, cab, straps, doors, book, group, main, trip: window.core90?.trip };
    if (spec) { rig.seating = coach.build({ T, ...car, spec, tier, undo: rig.undo, seed: coach.seedOf(window.trip23?.feed?.run()?.train ?? '') }); if (room.glow) room.top = [9, 0]; }
    else { bags(b); cornice(b, group); CARS[rig.id]?.(car); }
    // 扶手桿頂到燈罩的地方補上底座。
    if (room.lamp) for (const p of b.pick(0x9aacb2, p => p.h > .9 && p.w < .05 && p.d < .05 && Math.abs(p.hi[1] - room.lamp[2]) < .07 && Math.abs(p.x) > room.lamp[0] - .03 && Math.abs(p.x) < room.lamp[1] + .03)) k.lathe(p.x, room.lamp[2] - .016, p.z, [[.017, -.03], [.030, -.012], [.036, 0], [.036, .014]], seg, 0xa9b6ba, 1);
    const v = rig.v = dress(m); main.material = v; rig.undo.push(() => { main.material = m; spare?.dispose(); spare = v; });
    const V = (x, y, z, w) => new T.Vector4(x, y, z, w), A = room.lamp || [0, 0, 2, 0], C = room.chips, H = room.top;
    U.in6A.value = V(...A); U.in6B.value = V(C && tier !== "light" ? C[0] : 0, C ? C[1] : .03, room.half, H ? H[0] : 9);
    U.in6C.value = new T.Color(C ? C[2] : 0); U.in6D.value = room.glow ? new T.Color(room.glow, 0, 0) : new T.Color(H ? H[1] : C ? C[3] : 0); U.in6O.value = room.floor;
    if (OPEN[rig.id]) through(car, OPEN[rig.id]);
    for (const q of books) q.send();
    if (k.i.length) { const o = k.mesh(v); o.position.copy(main.position); o.updateMatrix(); group.add(o); o.updateMatrixWorld(true); rig.undo.push(() => { group.remove(o); o.geometry.dispose(); }); }
    // 敞開的客車看得到前面幾節
    if (rig.seating?.ahead) { const people = []; cab.sc.traverse(o => { if (o.name === "車內旅客135" && o.isMesh) people.push(o); }); rig.train = rig.seating.ahead(v, people); }
    // 椅子底下的接觸陰影太黑，淡一點。
    group.traverse(o => { const q = o.material; if (q?.isMeshBasicMaterial && q.map?.image?.width === 96 && q.transparent) { const a = q.opacity; q.opacity = a * .6; rig.undo.push(() => { q.opacity = a; }); } });
    rig.on = v; rig.skin = []; group.traverse(o => { if (o.material === v) rig.skin.push(o); }); brew(cab, [[main.geometry, v], [main.geometry, m]]);
    S.id = rig.id; S.ms = Math.round(performance.now() - t0); return rig;
  }
  function leave() { if (!rig) return; const r = rig; rig = null; for (const f of r.undo.reverse()) f(); for (const q of r.books || []) q.back(); }
  // 車內燈是電燈，天黑了也一樣亮。夜裡把環境光補回進隧道時的亮度，畫完就放回原值，不影響別的模組計算。
  const saved = []; let depth = 0;
  function lamps(sc) {
    if (depth++ || !rig) return;
    for (const o of sc.children) {
      if (!o.isLight) continue; const c = o.color, was = [o, o.intensity, c.r, c.g, c.b];
      if (o.isHemisphereLight) {
        const lack = clamp((2.34 - o.intensity) / .5); if (!lack) continue; saved.push(was); o.intensity = mix(o.intensity, 2.34, lack);
        c.setRGB(mix(c.r, .86, lack), mix(c.g, .87, lack), mix(c.b, .85, lack));
      } else if (o.isDirectionalLight && o.intensity < .3) { saved.push(was); o.intensity = .42; c.setRGB(1, .93, .82); }
    }
  }
  function dim() {
    if (--depth > 0) return; depth = 0;
    for (const [o, i, r, g, b] of saved) { o.intensity = i; o.color.setRGB(r, g, b); } saved.length = 0;
  }
  // 車內場景裡依序有三組：駕駛室、空的一組、車廂；切換視角就是換哪一組顯示。看車廂那組有沒有顯示，切進來的第一格就掛好，不會先閃一下原來的樣子。
  function frame(sc, target) {
    if (rig && (rig.cab.sc !== sc || !rig.main.parent || rig.id !== id())) { leave(); frame.seen = ""; }
    const name = stock()?.coach?.CARS[id()]?.name, unit = window.core90?.trip?.fleet39; if (name && unit) unit.name = name; // 左上角的車款說明
    const home = sc.children.filter(o => o.isGroup)[2]; if (!home?.visible) return;
    const seen = sc.children.length + "|" + home.children.length; if (!rig && seen !== frame.seen) { frame.seen = seen; mount(window.mm2gl.cab, home); }
    if (!rig) return; skin(target); if (rig.train) sway(rig.train); lamps(sc);
  }

  // ───────────────────────── 掛鉤 ─────────────────────────
  function quit(e) {
    S.error = String(e?.stack || e); console.error("[車內] 停用：" + S.error); try { depth = 1; dim(); leave(); } catch {}
  }
  function wrap(sc, name, mine, first) {
    const ds = Object.getOwnPropertyDescriptor(sc, name), prev = ds?.get ? ds.get.call(sc) : sc[name];
    const run = a => { if (S.on && !S.error) try { mine(...a); } catch (e) { quit(e); } };
    const f = function (...a) { if (first) run(a); const v = prev?.apply(this, a); if (!first) run(a); return v; };
    if (ds?.get) Object.defineProperty(sc, name, { configurable: true, get: () => f, set: ds.set }); else sc[name] = f;
  }
  const known = new WeakSet();
  (function find() {
    if (!S.on) return; requestAnimationFrame(find); const cab = window.mm2gl?.cab, sc = cab?.sc; if (!T || !sc) return;
    if (!spare && !rig && !S.error && tries < 600 && ++tries % 15 === 0) try { early(cab); } catch (e) { quit(e); }
    meet(sc);
  })();
  // mm2-hook 在新車廂第一次要畫之前也會叫這裡，第一格就是加工好的樣子
  function meet(sc) {
    if (!S.on || !T || known.has(sc)) return;
    known.add(sc); frame.seen = ""; wrap(sc, "onBeforeRender", (r, s, c, target) => frame(s, target)); wrap(sc, "onAfterRender", dim, true);
  }
  const ready = import(new URL("three.js", document.baseURI).href).then(m => { T = m; }).catch(e => { S.on = false; S.error = String(e); });
  // 月台那一頁在車進站前就先掛好，不要等到走進車門的那一格；換車款之前也由它先卸下來
  const early9 = sc => { if (!S.on || S.error || !T) return; try { frame(sc, null); dim(); } catch (e) { quit(e); } };
  window.RideSalon = { v: 6, state: S, ready, meet, early: early9, leave() { leave(); frame.seen = ""; }, get rig() { return rig; }, stop() { S.on = false; depth = 1; dim(); leave(); spare?.dispose(); spare = null; } };
})();
