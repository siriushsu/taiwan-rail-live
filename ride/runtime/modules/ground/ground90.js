;
(function() {
  const q = new URLSearchParams(typeof location === "undefined" ? "" : location.search);
  const on = (k) => q.get(k) !== "0";
  const flags = { ground: on("ground90"), yard: on("yard90") };
  const N = 128, CELL = 10;
  const DEBUG = q.get("g90debug");
  const GRAY = /* @__PURE__ */ new Set([12, 20, 23, 24, 25, 26, 28, 32]);
  const VEG = /* @__PURE__ */ new Set([2, 3, 4, 13, 14]);
  const RIV = /* @__PURE__ */ new Set([1, 34, 35]);
  const BED = /* @__PURE__ */ new Set([34, 35]);
  const OPEN = /* @__PURE__ */ new Set([1, 18, 30, 34, 35]);
  const URB = /* @__PURE__ */ new Set([12, 20, 21, 22, 23, 24, 25, 26, 28, 32]);
  const PAVED = /* @__PURE__ */ new Set([21, 22]);
  const SOFT = /* @__PURE__ */ new Set([2, 3, 4, 5, 6, 8, 13, 14, 16, 19, 27, 31, 17]);
  const cls = (v) => v === 0 ? 1 : v % 64;
  const smooth = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  function inside(ring, x, y) {
    let c = false;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const xi = ring[i], yi = ring[i + 1], xj = ring[j], yj = ring[j + 1];
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  }
  const RN = 320, RC = 4;
  // 底下幾張小表把「問集合、數鄰格」一次算好：結果跟逐格去數一樣，蓋一塊場景少停一截
  const kind = (set) => Uint8Array.from({ length: 64 }, (_, c) => set.has(c) ? 1 : 0);
  const isVeg = kind(VEG), isRiv = kind(RIV), isBed = kind(BED), isOpen = kind(OPEN), isUrb = kind(URB);
  // 每一點周圍 r 格內有幾格屬於這一類；超出邊界的格子照原本的算法，重複數邊上那一格
  function around(C, is, r) {
    const W = 65 + 2 * r, S = new Uint16Array((W + 1) * (W + 1)), out = new Uint8Array(65 * 65);
    for (let j = 0; j < W; j++) {
      const row = 65 * Math.min(64, Math.max(0, j - r));
      for (let i = 0, line = 0; i < W; i++) {
        line += is[C[Math.min(64, Math.max(0, i - r)) + row]];
        S[i + 1 + (W + 1) * (j + 1)] = S[i + 1 + (W + 1) * j] + line;
      }
    }
    const w = 2 * r + 1;
    for (let j = 0; j < 65; j++) for (let i = 0; i < 65; i++) {
      const a = i + (W + 1) * j, b = a + (W + 1) * w;
      out[i + 65 * j] = S[b + w] - S[b] - S[a + w] + S[a];
    }
    return out;
  }
  function roadRaster(RD) {
    const r = new Uint8Array(RN * RN);
    for (const n of RD || []) {
      const a = n[0] < 0 ? 3 : 2, hw = 2 * (Math.abs(n[0]) * 0.025 + 0.94) / RC;
      for (let q2 = 1; q2 + a < n.length; q2 += a) {
        const x0 = n[q2] * 0.25 / RC, y0 = n[q2 + 1] * 0.25 / RC, x1 = n[q2 + a] * 0.25 / RC, y1 = n[q2 + a + 1] * 0.25 / RC;
        const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) || 1;
        for (let t = 0; t <= steps; t++) {
          const x = x0 + (x1 - x0) * t / steps, y = y0 + (y1 - y0) * t / steps;
          for (let j = Math.max(0, Math.floor(y - hw)); j < Math.min(RN, Math.ceil(y + hw)); j++)
            for (let i = Math.max(0, Math.floor(x - hw)); i < Math.min(RN, Math.ceil(x + hw)); i++) r[i + RN * j] = 1;
        }
      }
    }
    return r;
  }
  function roadFlags(r) {
    const f = new Uint8Array(65 * 65), PX = 20 / RC;
    for (let j = 0; j < 65; j++) for (let i = 0; i < 65; i++) {
      const cx = i * PX, cy = j * PX;
      let hit = 0;
      for (let y = Math.max(0, Math.floor(cy - 1.5)); y <= Math.min(RN - 1, Math.ceil(cy + 0.5)) && !hit; y++)
        for (let x = Math.max(0, Math.floor(cx - 1.5)); x <= Math.min(RN - 1, Math.ceil(cx + 0.5)); x++) if (r[x + RN * y]) {
          hit = 1;
          break;
        }
      f[i + 65 * j] = hit;
    }
    let added = 0;
    for (let y = 0; y < RN; y++) for (let x = 0; x < RN; x++) if (r[x + RN * y]) {
      const gx = (x + 0.5) / PX, gy = (y + 0.5) / PX, a = Math.min(63, gx | 0), b = Math.min(63, gy | 0), u = gx - a, v = gy - b;
      const F = (di, dj) => f[a + di + 65 * (b + dj)];
      const tA = u > v ? F(0, 0) || F(1, 0) || F(1, 1) : F(0, 0) || F(0, 1) || F(1, 1);
      const tB = u + v < 1 ? F(0, 0) || F(1, 0) || F(0, 1) : F(1, 0) || F(0, 1) || F(1, 1);
      if (!tA || !tB) {
        f[a + Math.round(u) + 65 * (b + Math.round(v))] = 1;
        added++;
      }
    }
    f.added = added;
    return f;
  }
  function weights(data, opt = flags) {
    const [H, L, B, RD] = data;
    const occ = new Uint8Array(N * N);
    for (const b of B || []) {
      const ring = [];
      for (let k = 2; k + 1 < b.length; k += 2) ring.push(b[k] * 0.25, b[k + 1] * 0.25);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (let k = 0; k < ring.length; k += 2) {
        x0 = Math.min(x0, ring[k]);
        x1 = Math.max(x1, ring[k]);
        y0 = Math.min(y0, ring[k + 1]);
        y1 = Math.max(y1, ring[k + 1]);
      }
      const i0 = Math.max(0, Math.floor(x0 / CELL)), i1 = Math.min(N - 1, Math.floor(x1 / CELL)), j0 = Math.max(0, Math.floor(y0 / CELL)), j1 = Math.min(N - 1, Math.floor(y1 / CELL));
      let hit = false;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (inside(ring, (i + 0.5) * CELL, (j + 0.5) * CELL)) {
        occ[i + N * j] = 1;
        hit = true;
      }
      if (!hit && i0 <= i1 && j0 <= j1) occ[Math.min(N - 1, Math.max(0, Math.floor((x0 + x1) / 2 / CELL))) + N * Math.min(N - 1, Math.max(0, Math.floor((y0 + y1) / 2 / CELL)))] = 1;
    }
    const dist = new Uint8Array(N * N).fill(6);
    // 離最近的房子幾格（橫、直、斜都算一格），最多數到 6：來回各掃一遍
    for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) {
      let d = occ[k] ? 0 : 6;
      if (i) d = Math.min(d, dist[k - 1] + 1);
      if (j) d = Math.min(d, dist[k - N] + 1, i ? dist[k - N - 1] + 1 : 6, i < N - 1 ? dist[k - N + 1] + 1 : 6);
      dist[k] = d;
    }
    for (let j = N - 1, k = N * N - 1; j >= 0; j--) for (let i = N - 1; i >= 0; i--, k--) {
      let d = dist[k];
      if (i < N - 1) d = Math.min(d, dist[k + 1] + 1);
      if (j < N - 1) d = Math.min(d, dist[k + N] + 1, i < N - 1 ? dist[k + N + 1] + 1 : 6, i ? dist[k + N - 1] + 1 : 6);
      dist[k] = d;
    }
    const sum = new Uint16Array((N + 1) * (N + 1));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) sum[i + 1 + (N + 1) * (j + 1)] = occ[i + N * j] + sum[i + (N + 1) * (j + 1)] + sum[i + 1 + (N + 1) * j] - sum[i + (N + 1) * j];
    const dens = (i, j, r) => {
      const a = Math.max(0, i - r), b = Math.max(0, j - r), c = Math.min(N, i + r + 1), d = Math.min(N, j + r + 1);
      return (sum[c + (N + 1) * d] - sum[a + (N + 1) * d] - sum[c + (N + 1) * b] + sum[a + (N + 1) * b]) / ((c - a) * (d - b));
    };
    const C = new Uint8Array(65 * 65);
    for (let k = 0; k < C.length; k++) C[k] = cls(L[k]);
    const vegN = around(C, isVeg, 2), rivN = around(C, isRiv, 2), urbN = around(C, isUrb, 2), riv3 = around(C, isRiv, 3), bed5 = around(C, isBed, 5), open5 = around(C, isOpen, 5);
    for (let k = 0; k < bed5.length; k++) bed5[k] = bed5[k] || open5[k] >= 25 ? 1 : 0;
    // 這一格、往前二十公尺、往後二十公尺各落在高度表的哪一欄
    const at = (d) => Uint8Array.from({ length: N }, (_, i) => Math.max(0, Math.min(64, Math.round(((i + 0.5) * CELL + d) / 20))));
    const mid = at(0), fore = at(20), back = at(-20);
    const out = new Uint8Array(N * N * 4);
    const stat = { gray: 0, fill: 0, urban: 0, rural: 0, left: 0, road: 0 };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const li = mid[i] + 65 * mid[j], c = C[li];
      const gx = (H[fore[i] + 65 * mid[j]] - H[back[i] + 65 * mid[j]]) / 40, gy = (H[mid[i] + 65 * fore[j]] - H[mid[i] + 65 * back[j]]) / 40;
      const g2 = gx * gx + gy * gy, steep = g2 < 0.0255 ? 0 : g2 > 0.1157 ? 1 : smooth(0.16, 0.34, Math.hypot(gx, gy));
      const k = 4 * (i + N * j), d = dist[i + N * j];
      let R = 0, G = 0, Bw = 0;
      const bare = !bed5[li] && (c === 17 ? vegN[li] && vegN[li] >= rivN[li] || urbN[li] && !rivN[li] : c === 18 && vegN[li] && !riv3[li]);
      const gray = GRAY.has(c) || bare, paved = PAVED.has(c);
      if (gray || paved) {
        stat.gray++;
        const town = paved ? 1 : smooth(0.05, 0.14, dens(i, j, 3)) * (1 - steep);
        const yard = (1 - town) * (1 - smooth(1.5, 3.2, d));
        if (opt.yard) {
          R = town;
          Bw = yard;
        }
        if (opt.ground && !paved) G = Math.max(0, 1 - town - yard);
        if (R + G + Bw < 0.5) stat.left++;
        if (G >= 0.5) stat.fill++;
        else if (R >= 0.5) stat.urban++;
        else if (Bw >= 0.5) stat.rural++;
      } else if (opt.yard && SOFT.has(c) && d <= 3) {
        Bw = 1 - smooth(1, 3.2, d);
      }
      out[k] = Math.round(255 * R);
      out[k + 1] = Math.round(255 * G);
      out[k + 2] = Math.round(255 * Bw);
      out[k + 3] = Math.round(255 * steep);
    }
    return { data: out, stat, road: roadFlags(roadRaster(RD)) };
  }
  const lin = (hex) => [hex >> 16, hex >> 8 & 255, hex & 255].map((v) => ((v / 255) ** 2.2).toFixed(4));
  const v3 = (hex) => "vec3(" + lin(hex).join(",") + ")";
  function chunk(f) {
    const s = [];
    s.push(`
 float keep90=0.;
 {
  vec4 w90=vW90;
  vec2 q90=groundPt;
  float px90=max(length(dFdx(q90)),length(dFdy(q90)));
  vec3 n90=texture2D(meadow,groundPt*.0173).rgb;
  vec3 m90=texture2D(meadow,groundPt*.083).rgb;
  vec3 col90=diffuseColor.rgb;
  float fine90=1.-smoothstep(.35,1.2,px90);
  float mid90=1.-smoothstep(2.5,9.,px90);
  float far90=1.-smoothstep(7.,24.,px90);
  float aw90=max(.6*px90,.05);`);
    if (f.ground) s.push(`
  if(w90.g>.004){
   // 陡坡：林冠斑塊；平地：草地、菜田、灌叢、休耕地拼塊（不規則錯位）

   float canopy90=smoothstep(.3,.72,texture2D(meadow,groundPt*.047).r*.6+n90.r*.4);

   // 兩層不同大小、不同方向的林冠格疊起來（取較高者），打散整齊格紋
   vec3 ca90=crown90(q90/7.3+n90.rg*.35),cb90=crown90(mat2(.8,.6,-.6,.8)*q90/4.9+17.);
   vec3 cc90=ca90.x>=cb90.x?ca90:cb90;
   float cr90=max(ca90.x,cb90.x);
   float td90=cc90.y;
   vec3 leaf90=mix(${v3(4742702)},${v3(6584123)},cc90.z)*(1.1-.42*td90);
   vec3 hill90=mix(${v3(3095844)},leaf90,cr90);
   hill90=mix(mix(${v3(4939315)},${v3(6123065)},canopy90)*(.82+.28*m90.g),hill90,mid90);
   float row90=floor(q90.y/23.);
   vec2 c90=floor(vec2(q90.x/31.+hash90(vec2(row90,7.))*.9,row90));
   float h90=hash90(c90);
   vec2 f90=fract(vec2(q90.x/31.+hash90(vec2(row90,7.))*.9,q90.y/23.));
   vec3 flat90;
   if(h90<.3)flat90=mix(${v3(8360524)},${v3(9214549)},n90.g);
   else if(h90<.46)flat90=mix(${v3(7835722)},${v3(8947290)},mid90*step(.5,fract((h90>.37?q90.x:q90.y)*.42)));
   else if(h90<.66)flat90=mix(${v3(6452797)},${v3(7833418)},m90.r);
   else if(h90<.76)flat90=mix(${v3(9800300)},${v3(8622671)},smoothstep(.35,.65,n90.b));
   else flat90=mix(${v3(8820303)},${v3(7440964)},n90.r);
   float edge90=min(min(f90.x,1.-f90.x)*31.,min(f90.y,1.-f90.y)*23.);
   flat90=mix(flat90,${v3(8221270)},(1.-smoothstep(.35,.9,edge90))*fine90*step(.5,h90));
   // 灌木、樹叢斑塊（平地約三成、坡地更多）
   float bush90=smoothstep(.5,.6,texture2D(meadow,groundPt*.009).g*.55+n90.g*.45+w90.a*.2);
   vec3 scrub90=mix(${v3(5202738)},${v3(6649661)},canopy90)*(.82+.3*m90.b);
   flat90=mix(flat90,scrub90,bush90);
   vec3 fill90=mix(mix(${v3(7504970)},flat90,mid90),hill90,smoothstep(0.,.45,w90.a));
   float gw90=smoothstep(.15,.85,w90.g+(n90.b-.5)*.7);
   col90=mix(col90,fill90,gw90);
   keep90=gw90;
  }`);
    if (f.yard) s.push(`
  if(w90.r>.004){
   // 街廓：44×34 m 一格，外圈半條車道＋人行道，內部依格子亂數為停車場、水泥埕、綠帶或磚鋪
   vec2 b90=q90/vec2(44.,34.);
   vec2 id90=floor(b90);
   vec2 u90=fract(b90)*vec2(44.,34.);
   float e90=min(min(u90.x,44.-u90.x),min(u90.y,34.-u90.y));
   float h90=hash90(id90+31.);
   vec3 inner90;
   if(h90<.3){
    vec2 st90=vec2(mod(u90.x,2.6),u90.y);
    float stall90=(1.-step(.14,st90.x))*(step(7.,u90.y)*(1.-step(12.,u90.y))+step(22.,u90.y)*(1.-step(27.,u90.y)));
    inner90=mix(${v3(7171692)},${v3(14210764)},stall90*fine90)*(.92+.16*m90.g);
   }else if(h90<.58){
    float j90b=(1.-step(.12,mod(u90.x,6.)))+(1.-step(.12,mod(u90.y,6.)));
    inner90=${v3(11183769)}*(1.-.12*min(1.,j90b)*fine90)*(.9+.2*m90.r);
   }else if(h90<.8){
    inner90=mix(${v3(8822864)},${v3(10135410)},smoothstep(.4,.6,n90.r));
    inner90=mix(${v3(11906719)},inner90,step(1.6,abs(u90.x-22.)));
   }else{
    inner90=${v3(11573893)}*(.9+.18*m90.b);
   }

   vec3 walk90=${v3(12564650)}*(.95+.08*m90.g);
   vec3 road90=${v3(5198419)}*(.94+.1*m90.r);
   road90=mix(road90,${v3(14275779)},(1.-step(.16,e90))*step(.5,fract((u90.x+u90.y)/6.))*fine90);
   float rd90=1.-smoothstep(3.-aw90,3.+aw90,e90);
   float wk90=(1.-smoothstep(5.3-aw90,5.3+aw90,e90))-rd90;
   vec3 town90=mix(mix(inner90,walk90,wk90),road90,rd90);
   town90=mix(${v3(9078652)},town90,far90);
   col90=mix(col90,town90,w90.r);
  }
  if(w90.b>.004){
   // 院落：12 m 一格，碎石地、水泥埕、菜園畦、小路
   vec2 id91=floor(q90/12.);
   float h91=hash90(id91+71.);
   vec2 u91=fract(q90/12.)*12.;
   vec3 yard91;
   if(h91<.34)yard91=mix(${v3(11774095)},${v3(10326650)},m90.r)*(.9+.2*texture2D(meadow,groundPt*.31).g*fine90);
   else if(h91<.6)yard91=${v3(12170406)}*(.93+.1*m90.g);
   else if(h91<.84){float r91=step(.5,fract(((h91>.72)?u91.x:u91.y)/1.3));yard91=mix(${v3(9073494)},${v3(7311680)},mix(.5,r91,fine90));}
   else yard91=mix(${v3(9676378)},${v3(10787452)},smoothstep(.4,.6,n90.g));
   float path91=(1.-smoothstep(.7,1.1,abs(u91.x-6.)))*step(.75,hash90(id91+3.));
   yard91=mix(yard91,${v3(11050630)},path91*mid90);
   yard91=mix(${v3(10854278)},yard91,far90);
   col90=mix(col90,yard91,w90.b);
   keep90=max(keep90,w90.b);
  }`);
    if (DEBUG && DEBUG !== "4") s.push(`
  col90=vec3(1.,0.,1.);`);
    s.push(`
  diffuseColor.rgb=col90;
 }
`);
    return s.join("");
  }
  const HASH = "float hash90(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\nvec3 crown90(vec2 p){vec2 i=floor(p);vec2 f=fract(p)-.5+(vec2(hash90(i),hash90(i+3.1))-.5)*.7;float r=.5+.45*hash90(i+5.3);float d=length(f)/r;return vec3((1.-smoothstep(.72,1.,d))*step(.18,hash90(i+8.9)),min(d,1.),hash90(i+9.7));}\n";
  const P45 = "diffuseColor.rgb=mix(diffuseColor.rgb,shaded45,f45);";
  const POST = "float hi45=max(max(land45.r,land45.g),land45.b);\n    float gray45=(1.-smoothstep(.35,.6,(hi45-min(min(land45.r,land45.g),land45.b))/max(hi45,.001)))*smoothstep(.12,.22,dot(land45,vec3(.3,.59,.11)));\n    f45*=1.-gray45*keep90*(1.-step(.001,vR90))*.9;\n    " + (DEBUG === "2" ? "f45=0.;\n    " : "") + "diffuseColor.rgb=mix(diffuseColor.rgb,shaded45,f45);" + (DEBUG === "3" ? "\n    diffuseColor.rgb=vec3(keep90,0.,gray45);" : "");
  const ANCHOR = "float grassMask=", VANCHOR = "#include <begin_vertex>";
  const stats = { tiles: 0, gray: 0, fill: 0, urban: 0, rural: 0, left: 0, vertices: 0, attrBytes: 0 };
  function wrap(mat, tile) {
    if (!(flags.ground || flags.yard) || !tile?.data || !mat) return mat;
    const { data, stat, road } = weights(tile.data);
    mat.userData.road90 = road;
    for (const k in stat) stats[k] += stat[k];
    stats.tiles++;
    mat.userData.ground90 = data;
    const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey();
    const tag = "-g90" + (flags.ground ? "g" : "") + (flags.yard ? "y" : "");
    mat.customProgramCacheKey = () => key + tag;
    const code = chunk(flags);
    mat.onBeforeCompile = function(sh, r) {
      prev.call(this, sh, r);
      if (sh.fragmentShader.split(ANCHOR).length !== 2 || sh.vertexShader.split(VANCHOR).length !== 2) throw Error("ground90 著色器接點不唯一");
      sh.vertexShader = "attribute vec4 w90;\nattribute float r90;\nvarying vec4 vW90;\nvarying float vR90;\n" + sh.vertexShader.replace(VANCHOR, () => VANCHOR + "\n vW90=w90;vR90=r90;");
      sh.fragmentShader = "varying vec4 vW90;\nvarying float vR90;\n" + HASH + sh.fragmentShader.replace(ANCHOR, () => code + ANCHOR);
    };
    return mat;
  }
  function attach(geo, mat) {
    const w = mat?.userData?.ground90;
    if (!w && flags.ground && mat && geo?.attributes && hasWall(geo)) {
      wrapWall(mat);
      stats.wallGeos = (stats.wallGeos || 0) + 1;
    }
    if (!w || !geo?.attributes?.position) return;
    if (!mat.userData.post90) {
      mat.userData.post90 = true;
      const key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + "-p90";
      let inner = mat.onBeforeCompile, outer = null;
      const make = (f) => function(sh, r) {
        f.call(this, sh, r);
        if (!sh.fragmentShader.includes("float gray45=") && sh.fragmentShader.split(P45).length === 2) sh.fragmentShader = sh.fragmentShader.replace(P45, () => POST);
      };
      Object.defineProperty(mat, "onBeforeCompile", { configurable: true, get: () => outer || (outer = make(inner)), set: (f) => {
        inner = f;
        outer = null;
      } });
    }
    const pos = geo.attributes.position, n = pos.count, out = new Uint8Array(n * 4);
    for (let v = 0; v < n; v++) {
      const fx = Math.min(N - 1, Math.max(0, pos.getX(v) / CELL - 0.5)), fy = Math.min(N - 1, Math.max(0, -pos.getZ(v) / CELL - 0.5));
      const i = Math.min(N - 2, fx | 0), j = Math.min(N - 2, fy | 0), a = fx - i, b = fy - j;
      for (let c = 0; c < 4; c++) {
        const k = c + 4 * (i + N * j);
        out[4 * v + c] = Math.round((w[k] * (1 - a) + w[k + 4] * a) * (1 - b) + (w[k + 4 * N] * (1 - a) + w[k + 4 * N + 4] * a) * b);
      }
    }
    const Base = Object.getPrototypeOf(pos.constructor).name === "Function" ? pos.constructor : Object.getPrototypeOf(pos.constructor);
    let attr;
    try {
      attr = new Base(out, 4, true);
    } catch {
      attr = new pos.constructor(Array.from(out, (x) => x / 255), 4);
    }
    geo.setAttribute("w90", attr);
    const rr = mat.userData.road90, ro = new Uint8Array(n);
    if (rr) for (let v = 0; v < n; v++) {
      const i = Math.min(64, Math.max(0, Math.round(pos.getX(v) / 20))), j = Math.min(64, Math.max(0, Math.round(-pos.getZ(v) / 20)));
      ro[v] = rr[i + 65 * j] * 255;
    }
    let rattr;
    try {
      rattr = new Base(ro, 1, true);
    } catch {
      rattr = new pos.constructor(Array.from(ro, (x) => x / 255), 1);
    }
    geo.setAttribute("r90", rattr);
    stats.vertices += n;
    stats.attrBytes += out.byteLength + ro.byteLength;
  }
  const WR = 0.953, WB = 0.871;
  function wall(c) {
    if (!flags.ground || !c?.clone) return null;
    const g = c.clone(), L = Math.max(0.08, Math.min(0.46, c.g * 0.42 + 0.1));
    g.r = L * WR;
    g.g = L;
    g.b = L * WB;
    return g;
  }
  const WALLFN = "float vn90(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash90(i),hash90(i+vec2(1.,0.)),f.x),mix(hash90(i+vec2(0.,1.)),hash90(i+1.),f.x),f.y);}\nfloat ln90(float d,float w,float a){return clamp((min(d+a*.5,w)-max(d-a*.5,-w))/a,0.,1.);}\n";
  const WALLFS = `
#ifdef USE_COLOR
 {
  vec3 vc90=vColor.rgb;float gq90=max(vc90.g,1e-4);
  vec3 p90=vWall90,nn90=normalize(cross(dFdx(p90),dFdy(p90)));
  if(abs(vc90.r/gq90-${WR})<.0015&&abs(vc90.b/gq90-${WB})<.0015&&abs(nn90.y)<.3){
   vec2 t90=normalize(vec2(-nn90.z,nn90.x)+1e-5);
   float u90=dot(p90.xz,t90),v90=p90.y;
   float auW=max(fwidth(u90),1e-3),avW=max(fwidth(v90),1e-3);
   float rowW=floor(v90/.55),fvW=v90-rowW*.55;
   float uoW=u90+hash90(vec2(rowW,3.1))*1.1,colW=floor(uoW/1.1),fuW=uoW-colW*1.1;
   float spW=step(.45,hash90(vec2(colW,rowW))),cutW=1.1*(.3+.45*hash90(vec2(rowW,colW)+4.7));
   float duW=min(fuW,1.1-fuW);duW=mix(duW,min(duW,abs(fuW-cutW)),spW);
   float dvW=min(fvW,.55-fvW);
   float jointW=max(ln90(dvW,.035,avW),ln90(duW,.035,auW));
   float idW=hash90(vec2(colW*2.+spW*step(cutW,fuW),rowW)+1.3);
   float detW=1.-smoothstep(.06,.22,max(auW,avW));
   float edgeW=1.-smoothstep(0.,.13,min(duW,dvW));
   vec3 stoneW=vec3(.95+.12*idW,.95+.1*idW,.94+.08*hash90(vec2(rowW,colW)+9.1))*(1.-.2*edgeW)*(.95+.1*fvW/.55);
   vec3 patW=mix(vec3(.985),stoneW,detW);
   patW=mix(patW,vec3(.42,.42,.4),jointW);
   diffuseColor.rgb*=patW;
   float stW=smoothstep(.55,.84,vn90(vec2(u90/1.1,v90/6.5)));
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.74,.86,.66),stW*.68);
   float mnW=vn90(vec2(u90,v90)/1.7)*.65+vn90(vec2(u90,v90)/.6+7.)*.35;
   float mossW=clamp(smoothstep(.6,.78,mnW)*.85+jointW*smoothstep(.5,.68,mnW)*.6,0.,1.);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.56,.84,.4),mossW*.85);
${DEBUG === "4" ? "   diffuseColor.rgb=vec3(1.,0.,1.);\n" : ""}  }
 }
#endif
`;
  function wrapWall(mat) {
    if (mat.userData.wall90) return;
    mat.userData.wall90 = true;
    const key = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => key + "-wall90";
    let inner = mat.onBeforeCompile, outer = null;
    const make = (f) => function(sh, r) {
      f.call(this, sh, r);
      if (sh.fragmentShader.includes("vWall90")) return;
      if (sh.fragmentShader.split("#include <color_fragment>").length !== 2 || sh.vertexShader.split(VANCHOR).length !== 2) return;
      sh.vertexShader = "varying vec3 vWall90;\n" + sh.vertexShader.replace(VANCHOR, () => VANCHOR + "\n vWall90=(modelMatrix*vec4(transformed,1.)).xyz;");
      sh.fragmentShader = "varying vec3 vWall90;\n" + (sh.fragmentShader.includes("float hash90(") ? "" : HASH.split("\n")[0] + "\n") + (sh.fragmentShader.includes("float vn90(") ? "" : WALLFN) + sh.fragmentShader.replace("#include <color_fragment>", () => "#include <color_fragment>" + WALLFS);
    };
    Object.defineProperty(mat, "onBeforeCompile", { configurable: true, get: () => outer || (outer = make(inner)), set: (f) => {
      inner = f;
      outer = null;
    } });
  }
  function hasWall(geo) {
    const c = geo.attributes.color;
    if (!c) return false;
    const a = c.array;
    let hit = 0;
    for (let k = 0; k + 2 < a.length; k += c.itemSize) {
      const g = a[k + 1];
      if (g > 1e-4 && Math.abs(a[k] / g - WR) < 5e-4 && Math.abs(a[k + 2] / g - WB) < 5e-4 && ++hit >= 3) return true;
    }
    return false;
  }
  globalThis.ground90 = { wall, flags, weights, roadRaster, roadFlags, RN, RC, wrap, attach, stats, GRAY, PAVED, cls };
})();
