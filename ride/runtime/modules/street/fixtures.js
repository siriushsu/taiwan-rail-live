// 街道設施：平交道鋪面、遮斷桿與閃光燈、路口紅綠燈、巷弄電線桿。由 street.js 在路網算好後呼叫，全部合成一個物件、一次送繪。
// 燈號在著色器裡用跟車流同一套時相計算；遮斷桿會動，另外用一組共用的小物件。
;(() => {
  'use strict';
  const { hypot, min, max, floor, ceil, abs, cos, sin, PI } = Math;
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, rgb = h => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const C = { road: [.088, .086, .086], slab: rgb(0x7f7d77), tram: rgb(0xc2a25c), side: rgb(0x77736a), white: rgb(0xe4e3dd), yellow: rgb(0xe2b21c), black: rgb(0x202224), pole: rgb(0x8d9692), box: rgb(0x23282a), conc: rgb(0x9f9c94), wire: rgb(0x2b2d2f), can: rgb(0x7f8a8c), red: rgb(0xb4231c), dim: rgb(0x171a1a) };
  class Bag {
    constructor() { this.p = []; this.n = []; this.c = []; this.l = []; this.at(0, 0, 0, 1, 0); }
    at(x, y, z, hx, hz) { this.o = [x, y, z, hx, hz]; return this; } // 之後的 (r 右, u 上, f 前) 都以這裡為原點
    v(r, u, f) { const [x, y, z, a, b] = this.o; return [x - b * r + a * f, y + u, z + a * r + b * f]; }
    tri(a, b, c, col, lamp) {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...n) || 1;
      for (const q of [a, b, c]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); this.l.push(...(lamp || [0, 0, 0])); }
    }
    quad(a, b, c, d, col, lamp) { this.tri(a, b, c, col, lamp); this.tri(a, c, d, col, lamp); }
    box(r0, r1, u0, u1, f0, f1, col) {
      const v = (r, u, f) => this.v(r, u, f), a = v(r0, u0, f0), b = v(r1, u0, f0), c = v(r1, u1, f0), d = v(r0, u1, f0), e = v(r0, u0, f1), f = v(r1, u0, f1), g = v(r1, u1, f1), h = v(r0, u1, f1);
      this.quad(a, d, c, b, col); this.quad(e, f, g, h, col); this.quad(a, e, h, d, col); this.quad(b, c, g, f, col); this.quad(d, h, g, c, col); this.quad(a, b, f, e, col);
    }
    pole(r, f, u0, u1, w0, w1, col, sides = 6) { for (let i = 0; i < sides; i++) { const a = i / sides * 2 * PI, b = (i + 1) / sides * 2 * PI, q = (t, u, w) => this.v(r + cos(t) * w, u, f + sin(t) * w); this.quad(q(a, u0, w0), q(a, u1, w1), q(b, u1, w1), q(b, u0, w0), col); } }
    disc(r, u, f, w, col, lamp) { for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, b = (i + 1) / 6 * 2 * PI; this.tri(this.v(r, u, f), this.v(r + cos(b) * w, u + sin(b) * w, f), this.v(r + cos(a) * w, u + sin(a) * w, f), col, lamp); } }
  }
  // 三色燈橫式：面向來車（-f 方向），由左而右紅黃綠
  function heads(g, r, u, f, off, side, kind = 1) {
    g.box(r - .62, r + .62, u - .2, u + .2, f - .02, f + .2, C.box);
    for (let i = 0; i < 3; i++) { const x = r + (i - 1) * .4; g.disc(x, u, f - .035, .15, C.dim, [kind, off, i + side * 4]); g.quad(g.v(x - .17, u + .19, f - .02), g.v(x + .17, u + .19, f - .02), g.v(x + .15, u + .16, f - .27), g.v(x - .15, u + .16, f - .27), C.box); }
  }
  function signal(g, r, off, side, reach, kind) { // 立桿在路的右邊，橫桿往路中央伸
    g.box(r - .22, r + .22, -.2, .3, -.22, .22, C.conc); g.pole(r, 0, 0, 6.3, .1, .07, C.pole);
    const a = g.v(r, 5.75, 0); g.quad(g.v(r, 5.7, -.05), g.v(r, 5.85, -.05), g.v(r - reach, 6.2, -.04), g.v(r - reach, 6.1, -.04), C.pole); g.quad(g.v(r, 5.7, .05), g.v(r - reach, 6.1, .04), g.v(r - reach, 6.2, .04), g.v(r, 5.85, .05), C.pole); g.quad(g.v(r, 5.85, -.05), g.v(r, 5.85, .05), g.v(r - reach, 6.2, .04), g.v(r - reach, 6.2, -.04), C.pole);
    heads(g, r - reach + .5, 6.1, -.12, off, side, kind); heads(g, r, 3.1, -.14, off, side, kind);
  }
  // 輕軌路口的黃色鋪面：前後兩邊跟軌道平行，路在軌道旁轉彎或斜著過也是整齊的一塊。回傳某點在鋪面邊線內多少公尺。p90 給的是最近的取樣點，找方向要隔遠一點
  function band(r, i, j, dist) {
    const near = (x, z) => { dist(x, z); const p = dist.p90?.(); return p && [p[0], p[1]]; }, a = near(r.x[i], r.z[i]); if (!a) return null;
    let dx = 0, dz = 0; for (const k of [-20, 20]) for (const h of [0, 1]) { const p = near(a[0] + (h ? 0 : k), a[1] + (h ? k : 0)); if (!p) continue; const x = p[0] - a[0], z = p[1] - a[1], q = x * dx + z * dz < 0 ? -1 : 1; if (hypot(x, z) < 40) { dx += x * q; dz += z * q; } }
    const l = hypot(dx, dz); if (l < 2) return null; const nx = -dz / l, nz = dx / l, u = r.x[i] * nx + r.z[i] * nz, v = r.x[j] * nx + r.z[j] * nz, s = v < u ? -1 : 1, e = [u - s * (1.75 - r.pier[i]), v + s * (1.75 - r.pier[j])], lo = min(...e), hi = max(...e);
    return hi - lo < 2 ? null : [q => q[0] * nx + q[2] * nz - lo, q => hi - q[0] * nx - q[2] * nz];
  }
  const cut = (P, f, s) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = f(a) * s, v = f(b) * s; if (u >= 0) o.push(a); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push(a.map((q, k) => q + (b[k] - q) * t)); } }); return o; };
  const fan = (g, P, col) => { for (let i = 1; i < P.length - 1; i++) g.tri(P[0], P[i], P[i + 1], col); };
  // 平交道：路面抬到軌頂、兩側緩坡，柱上有閃光燈，警示格線
  function crossing(g, r, gate, id, lane, light, busy, dist, height, stops) {
    const o = {}, i0 = r.arc.findIndex(a => a >= gate.r0), w = r.w + .35; let last = null, lo = Infinity, hi = -1;
    // 輕軌路口的黃色鋪面從第一股鋪到最後一股，中間不留柏油
    if (light) for (let i = max(0, i0); i < r.n && r.arc[i] <= gate.r1 + .01; i++) if (r.pier[i] < 1.75) { lo = min(lo, i); hi = i; }
    // 林鐵路堤旁的地面左右不一樣高：鋪面橫向分四格，離開鐵軌的部分跟著地面抬，草皮才不會穿出來。高出太多的是山坡，讓它蓋住路邊
    const lift = gate.held && (([x, y, z]) => { const h = height(x, z) + .04; return [x, h > y && h < y + .5 && dist.pier(x, z, true) > 1.9 ? h : y, z]; });
    // 一般平交道：鋪面切成一公尺多的小格，每個角照自己離軌道多遠貼到軌面，路斜著過、左右不一樣高也是平的
    const fit = ([x, y, z]) => { const q = dist.pier(x, z, true), k = min(1, (5.2 - q) / 2.2), h = height(x, z) + .03; if (k > 0) { const t = gate.rail(x, z) - .02; if (abs(t - y) < 1.6) y += (t - y) * k; } return [x, q > 3 && h > y && h < y + .4 ? h : y, z, q]; };
    const mix = (a, b, t) => a.map((v, j) => v + (b[j] - v) * t), mix4 = (a, b, t) => a.map((p, j) => mix(p, b[j], t)), cols = 2 * ceil(w / 1.3), slab = p => 1.75 - gate.rail.off(p[0], p[2]); let tail = null;
    const lay = (row, arc) => {
      const top = Array.from({ length: cols + 1 }, (_, k) => fit(mix(row[0], row[2], k / cols))), side = [[top[0], row[1]], [top[cols], row[3]]].map(([e, f]) => [e.slice(0, 3), [f[0], e[1] + f[1] - row[0][1], f[2]]]);
      if (tail) {
        for (let k = 1; k <= cols; k++) for (const P of [[tail.top[k - 1], tail.top[k], top[k]], [tail.top[k - 1], top[k], top[k - 1]]]) for (const [d, col] of [[1, C.slab], [-1, C.road]]) fan(g, cut(P, slab, d).map(p => p.slice(0, 3)), col);
        const [a, b] = tail.side, [c, d] = side, m = cols >> 1; g.quad(a[0], c[0], c[1], a[1], C.side); g.quad(b[0], b[1], d[1], d[0], C.side);
        if (top[m][3] > 2.2 && tail.top[m][3] > 2.2 && !r.dir && r.w >= 2.9 && arc % 10 < 5) { const c = (t, k) => mix(t[m], t[m + k], .035 * cols / w).slice(0, 3).map((v, j) => j === 1 ? v + .025 : v); g.quad(c(tail.top, -1), c(tail.top, 1), c(top, 1), c(top, -1), C.yellow); }
      }
      tail = { top, side };
    };
    const edge = hi >= 0 ? band(r, lo, hi, dist) : null;
    for (let i = max(0, i0); i < r.n && r.arc[i] <= gate.r1 + .01; i++) {
      const a = max(0, i - 1), b = min(r.n - 1, i + 1), dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = hypot(dx, dz) || 1, y = r.y[i];
      const row = [-1, 1].flatMap(k => [[r.x[i] - dz / l * w * k, y + (r.grade?.[i] || 0) * w * k, r.z[i] + dx / l * w * k], [r.x[i] - dz / l * (w + .5) * k, y - (gate.bare && !gate.held ? 4 : 1.3), r.z[i] + dx / l * (w + .5) * k]]); row.on = edge ? edge.every(f => f([r.x[i], y, r.z[i]]) > 0) : r.pier[i] < 1.75 || i > lo && i < hi;
      if (lift) { row.top = [0, .25, .5, .75, 1].map(k => lift(row[0].map((q, j) => q + (row[2][j] - q) * k))); row[0] = row.top[0]; row[2] = row.top[4]; }
      if (gate.rail) { if (last) for (let u = 1, n = ceil((r.arc[i] - last.arc) / 1); u <= n; u++) lay(mix4(last, row, u / n), last.arc + (r.arc[i] - last.arc) * u / n); else lay(row, r.arc[i]); last = row; last.arc = r.arc[i]; continue; }
      if (last) { const col = row.on || last.on ? light ? C.tram : C.slab : C.road; if (edge) for (const T of [[last[0], last[2], row[2]], [last[0], row[2], row[0]]]) { fan(g, cut(cut(T, edge[0], 1), edge[1], 1), C.tram); fan(g, cut(T, edge[0], -1), C.road); fan(g, cut(T, edge[1], -1), C.road); } else if (lift) for (let k = 1; k < 5; k++) g.quad(last.top[k - 1], last.top[k], row.top[k], row.top[k - 1], col); else g.quad(last[0], last[2], row[2], row[0], col); g.quad(last[0], row[0], row[1], last[1], C.side);
        if (!row.on && !last.on && !r.dir && r.w >= 2.9 && r.arc[i] % 10 < 5) { const c = (e, k) => [(e[0][0] + e[2][0]) / 2 + (e[2][0] - e[0][0]) / w * .035 * k, (e.top?.[2] || e[0])[1] + .025, (e[0][2] + e[2][2]) / 2 + (e[2][2] - e[0][2]) / w * .035 * k]; g.quad(c(last, -1), c(last, 1), c(row, 1), c(row, -1), C.yellow); } g.quad(last[2], last[3], row[3], row[2], C.side); }
      last = row;
    }
    for (const d of [0, 1]) {
      const s = d ? gate.s1 - .4 : gate.s0 + .4, h = d ? -1 : 1; lane(r, s, o); if (!light && dist.pier(o.x, o.z, true) < (gate.held || gate.bare ? 4.5 : 2.4)) continue; const at = q => g.at(o.x, o.y, o.z, o.hx * h, o.hz * h);
      at(); g.quad(g.v(-r.w * (r.dir ? 1 : .02), .05, -1.3), g.v(r.w - .15, .05, -1.3), g.v(r.w - .15, .05, -.95), g.v(-r.w * (r.dir ? 1 : .02), .05, -.95), C.white); // 停止線
      if (light) { if (!busy(o.x, o.z)) signal(g, r.w + .8, id, 0, min(4.2, r.w + .4), 3); continue; } // 輕軌路口靠一般紅綠燈管制
      const p = r.w + .75;
      if (gate.bare) { // 場景包沒有立標誌的平交道：同一條路存了兩份的，柵欄與交叉板只立一組。
        if (stops.some(q => hypot(q[0] - o.x, q[1] - o.z) < 3 && q[2] * o.hx * h + q[3] * o.hz * h > .9)) continue; stops.push([o.x, o.z, o.hx * h, o.hz * h]);
        // 交叉板與警示燈自己立。路貼著軌道走的那一頭會擋到車，不立
        const free = k => dist.pier(o.x - o.hz * h * p * k, o.z + o.hx * h * p * k, true) > 5.3;
        if (free(1) && free((p + 1.1) / p)) post(g, p + .6, id);
        if (!free(1) || r.w > 3.2 && !free(-1)) continue;
      }
      const long = r.w > 3.2 ? r.w + .5 : min(2 * r.w + .9, 7);
      for (const k of r.w > 3.2 ? [1, -1] : [1]) {
        // 路斜著過軌道時，桿子放下來會不會伸到鐵軌上（車身半寬加一點餘裕）
        let near = 99; for (let u = 0; u <= long; u += .5) near = min(near, dist.pier(o.x - o.hz * h * k * (p - u), o.z + o.hx * h * k * (p - u), true)); if (near < 2.4) continue;
        g.box(p * k - .2, p * k + .2, -.3, 1.15, -.18, .18, C.can); gate.arms.push({ x: o.x - o.hz * h * p * k, y: o.y + 1, z: o.z + o.hx * h * p * k, a: Math.atan2(o.hz * h * k, -o.hx * h * k), l: long, k });
      }
    }
  }
  // 跟場景包的一樣高：黑黃柱、兩盞紅燈、紅白交叉板。r 是離路中央多遠，面向來車
  function post(g, r, id) {
    g.box(r - .25, r + .25, -.34, .15, -.25, .25, C.conc); g.pole(r, 0, .15, 3.25, .08, .08, C.black);
    for (let i = 0; i < 4; i++) g.pole(r, 0, .4 + i * .47, .63 + i * .47, .086, .086, C.yellow);
    g.box(r - .48, r + .48, 2.09, 2.32, -.03, .03, C.can);
    for (const k of [-1, 1]) {
      g.box(r + k * .283 - .19, r + k * .283 + .19, 2.05, 2.43, -.06, -.03, C.box); g.disc(r + k * .283, 2.24, -.075, .14, C.dim, [2, id, (k + 1) / 2]);
      const arm = (a, b, col) => { const q = (t, w) => g.v(r + t - k * .63 * w, 2.96 + k * .63 * t + w, -.07 - k * .01), l = [q(a, -.081), q(b, -.081), q(b, .081), q(a, .081)]; g.quad(l[0], l[3], l[2], l[1], col); g.quad(...l, col); };
      arm(-.59, -.39, C.red); arm(-.39, .39, C.white); arm(.39, .59, C.red);
    }
  }
  // 場景包已經立好交叉板與警示燈的柱子，這裡只讓燈會閃；立柱條件照場景包的寫法
  function flashers(g, L) {
    let n = 0;
    for (const q of L.plan.plots) for (const m of q.markers129 || []) {
      if (m[0] !== 1) continue; const [, u, v, a, b] = m, x = q.X - L.E + u, z = L.N - q.Y + v, id = L.crossings.findIndex(c => hypot(c.x - x, c.z - z) < 32); if (id < 0) continue;
      const d = L.dist(x, z); if (d > (q.low ? 57 : 102) || L.dist.pier(x, z, true) < 5.3 || (q.lamps || []).some(([s, t]) => hypot(s - u, t - v) < 1.15)) continue;
      if ((q.edges || []).some(([s, t, e, f]) => { const c = e - s, h = f - t, k = min(1, max(0, ((u - s) * c + (v - t) * h) / (c * c + h * h || 1))); return hypot(s + k * c - u, t + k * h - v) < .36; })) continue;
      g.at(x, L.height(L.E + x, L.N - z), z, -a, b); for (const k of [-1, 1]) g.disc(k * .283, 2.24, -.075, .14, C.dim, [2, id, (k + 1) / 2]); n++;
    }
    return n;
  }
  function wire(g, a, b, sag, w) { let p = a; for (let i = 1; i <= 5; i++) { const t = i / 5, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; g.quad([p[0], p[1] - w, p[2]], [q[0], q[1] - w, q[2]], [q[0], q[1] + w, q[2]], [p[0], p[1] + w, p[2]], C.wire); p = q; } }
  function pylon(g, h, can) {
    g.pole(0, 0, -.4, h, .17, .1, C.conc, 7); for (const u of [h - .35, h - 1.05]) g.box(-.95, .95, u - .05, u + .05, -.16, -.08, C.can);
    for (const r of [-.85, -.35, .85]) g.pole(r, -.12, h - .3, h - .1, .045, .035, C.side, 4);
    if (can) { g.pole(.42, 0, h - 2.6, h - 1.7, .25, .25, C.can, 7); g.quad(g.v(.17, h - 1.7, -.25), g.v(.67, h - 1.7, -.25), g.v(.67, h - 1.7, .25), g.v(.17, h - 1.7, .25), C.can); }
  }

  // L 是 street.js 算好的一塊街道；回傳合併好的幾何。util：lane 沿路取點、clear 這點能不能立東西、rng、near 離軌上限
  window.street90Fixtures = (T, L, { spot, clear, rng, reach }) => {
    const g = new Bag, o = {}, st = { signals: 0, poles: 0, gates: 0 };
    L.crossings = []; const stops = [], line = (r, s, o) => spot(r, s, o);
    for (const r of L.roads) for (const gate of r.gates) { gate.arms = []; const id = L.crossings.length; if (id >= 16) break; L.crossings.push(gate); crossing(g, r, gate, id, line, L.light, (x, z) => L.near(x, z).some(p => [p.n0, p.n1].some(n => n.sig && hypot(n.x - x, n.z - z) < 16)), L.dist, (x, z) => L.height(L.E + x, L.N - z), stops); st.gates++; }
    st.flash = L.light ? 0 : flashers(g, L);
    // 號誌：立在過了路口的右前方，沒有對向的路就立在路口前
    for (const n of L.nodes) {
      if (!n.sig || L.dist(n.x, n.z) > reach) continue; const used = [];
      for (const e of n.out) {
        const p = e.p, enter = 1 - e.d; if (p.w < 2.9 || p.len < 24 || p.b || p.dir && p.dir !== (enter ? -1 : 1)) continue; // 往路口方向能走才需要燈
        const h = e.d ? p.h1.map(v => v) : p.h0.map(v => -v), side = e.side ? 1 : 0, off = n.grp.off; // h：駛入路口的方向
        const far = n.out.find(k => k !== e && !k.p.b && (() => { const c = k.d ? [-k.p.h1[0], -k.p.h1[1]] : k.p.h0; return c[0] * h[0] + c[1] * h[1] > .85; })());
        for (const [q, s, sign] of [far && [far, n.r + .4, 1], [e, n.r + .6, -1]].filter(Boolean)) {
          const c = q.p, at = q.d ? c.a1 - s : c.a0 + s; if (s > c.len) continue; spot(c.r, at, o); const k = (q.d ? -1 : 1) * sign, hx = o.hx * k, hz = o.hz * k, w = c.w + .75, x = o.x - hz * w, z = o.z + hx * w;
          if (!clear(x, z, .3) || used.some(u => hypot(u[0] - x, u[1] - z) < 1.6)) continue;
          used.push([x, z]); g.at(o.x, o.y, o.z, hx, hz); signal(g, w, off, side, min(4.6, c.w)); st.signals++; break;
        }
      }
    }
    const spans = L.roads.filter(r => r.b).map(r => [r, min(...r.x) - 10, max(...r.x) + 10, min(...r.z) - 10, max(...r.z) + 10]), under = (x, y, z) => spans.some(([r, a, b, c, d]) => x > a && x < b && z > c && z < d && over(r, x, y, z)); // 正上方有橋就不立，燈頭才不會穿出橋面
    // 電線桿：市區邊緣與鄉鎮的窄路，同一條路立同一邊
    const poles = [];
    for (const r of L.roads) {
      if (r.b || r.w > 3.3 || r.len < 50) continue; const rnd = rng(r.x[0] * 7 ^ r.z[0] * 13), side = rnd() < .5 ? 1 : -1; if (rnd() > .62) continue; let last = null;
      for (let s = 9 + rnd() * 14; s < r.len - 6; s += 28 + rnd() * 7) {
        spot(r, s, o); const x = o.x - o.hz * side * (r.w + .4), z = o.z + o.hx * side * (r.w + .4), d = L.dist(x, z), town = L.town(x, z);
        if (d > reach * .62 || town < .12 || !clear(x, z, .15) || under(x, o.y, z) || L.near(x, z).some(p => p.n0.sig && hypot(p.n0.x - x, p.n0.z - z) < 14)) { last = null; continue; }
        const q = { x, y: L.height(L.E + x, L.N - z), z, hx: o.hx, hz: o.hz, d, side, h: 8.2 + rnd() * 1.2, can: rnd() < .28, prev: last }; poles.push(q); last = q;
      }
    }
    poles.sort((a, b) => a.d - b.d); const cap = { fine: 230, standard: 150, smooth: 100, light: 60 }[window.rideQuality?.loaded] || 150;
    for (const q of poles.slice(0, cap)) {
      g.at(q.x, q.y, q.z, q.hx, q.hz); pylon(g, q.h, q.can); st.poles++; const a = q.prev; if (!a) continue;
      let hit = 0; for (let i = 1; i < 8; i++) if (L.built(a.x + (q.x - a.x) * i / 8, a.z + (q.z - a.z) * i / 8)) hit++; if (hit) continue;
      const ends = [[-.85, -.1], [-.35, -.1], [.85, -.1], [0, -2.9]].map(([r, u]) => [g.v(r, q.h + u, 0), g.at(a.x, a.y, a.z, a.hx, a.hz).v(r, a.h + u, 0), g.at(q.x, q.y, q.z, q.hx, q.hz)]);
      ends.forEach(([b, c], i) => wire(g, c, b, i === 3 ? .55 : .38, i === 3 ? .035 : .014));
    }
    // 路燈：場景包立好的先用，大路缺的補上，窄路掛在電線桿上；燈頭光點與路面亮度只在晚上看得到。[x, 地面高, z, 燈高, 色調, 照到多遠]
    const lights = [], most = { fine: 190, standard: 130, smooth: 90, light: 55 }[window.rideQuality?.loaded] || 130, more = [];
    L.fell = []; // 場景包立在橋下、燈頭會穿出橋面的燈桿，交給 fells() 收掉
    for (const q of L.plan.plots) for (const [u, v, a, b] of q.lamps || []) {
      const x = q.X - L.E + u, z = L.N - q.Y + v, y = L.height(L.E + x, L.N - z); if (L.dist(x, z) > 92 || L.dist.pier(x, z, true) < 8.1) continue;
      if (under(x, y, z)) { L.fell.push([x, y, z, a, b]); continue; }
      lights.push([x + a * 1.75, y, z + b * 1.75, 6.34, q.X * 7 + q.Y, 19]);
    }
    for (const r of L.roads) {
      if (r.b || r.w < 2.9) continue; let side = 1;
      for (let s = 12; s < r.len - 8; s += 17) {
        side = -side; spot(r, s, o); const w = r.w + .7, x = o.x - o.hz * side * w, z = o.z + o.hx * side * w, d = L.dist(x, z); if (d > reach || !clear(x, z, .2) || under(x, o.y, z) || lights.some(l => abs(l[0] - x) < 15 && abs(l[2] - z) < 15 && hypot(l[0] - x, l[2] - z) < 15)) continue;
        more.push({ x, y: L.height(L.E + x, L.N - z), z, a: o.hz * side, b: -o.hx * side, d, tone: r.x[0] * 3 + r.z[0] | 0 });
      }
    }
    more.sort((a, b) => a.d - b.d);
    const post = (q, h) => { g.at(q.x, q.y, q.z, q.a, q.b); g.pole(0, 0, -.25, h, .075, .06, C.pole, 4); g.quad(g.v(-.05, h - .1, 0), g.v(.05, h - .1, 0), g.v(.05, h + .55, 1.5), g.v(-.05, h + .55, 1.5), C.pole); g.quad(g.v(0, h - .16, 0), g.v(0, h - .04, 0), g.v(0, h + .6, 1.5), g.v(0, h + .5, 1.5), C.pole); g.box(-.14, .14, h + .48, h + .6, 1.35, 2.05, C.can); };
    for (const q of more.slice(0, most)) { post(q, 5.9); lights.push([q.x + q.a * 1.75, q.y, q.z + q.b * 1.75, 6.34, q.tone, 19]); }
    poles.slice(0, cap).forEach((q, i) => { if (i % 2) return; const a = q.hz * q.side, b = -q.hx * q.side; g.at(q.x, q.y, q.z, a, b); g.quad(g.v(-.03, 5.2, .1), g.v(.03, 5.2, .1), g.v(.03, 5.6, 1.1), g.v(-.03, 5.6, 1.1), C.pole); g.box(-.1, .1, 5.55, 5.64, 1, 1.5, C.can); lights.push([q.x + a * 1.3, q.y, q.z + b * 1.3, 5.5, q.x * 5 + q.z | 0, 15]); });
    L.lights = lights; st.lamps = lights.length;
    // 高架橋的燈立在護欄上，一律暖白光：雙向左右輪流，單向只立右側。貼著軌道、上面還有一層橋的地方不立
    const span = [], decks = L.decks = [];
    for (const r of L.roads) {
      if (!r.b || r.w < 3.9 || r.len < 24) continue; let side = r.dir || 1;
      for (let s = min(15, r.len / 2); s < r.len - 6; s += 30) {
        if (!r.dir) side = -side; spot(r, s, o); const x = o.x - o.hz * side * (r.w - .1), z = o.z + o.hx * side * (r.w - .1), y = o.y, d = L.dist(x, z);
        if (d > reach || d < 9 || span.some(q => abs(q.y - y) < 4 && hypot(q.x - x, q.z - z) < 20) || under(x, y, z)) continue;
        span.push({ x, y, z, a: o.hz * side, b: -o.hx * side, d });
      }
    }
    span.sort((a, b) => a.d - b.d);
    for (const q of span.slice(0, most >> 1)) { post(q, 7.9); decks.push([q.x + q.a * 1.75, q.y, q.z + q.b * 1.75, 8.34, 5, 25]); }
    st.spans = decks.length;
    Object.assign(L.stats, st);
    if (!g.p.length) return null;
    const geo = new T.BufferGeometry(); for (const [k, v, n] of [['position', g.p, 3], ['normal', g.n, 3], ['color', g.c, 3], ['stLamp', g.l, 3]]) geo.setAttribute(k, new T.BufferAttribute(Float32Array.from(v), n));
    L.stats.fixed = g.p.length / 9; return geo;
  };
  // 這一點正上方有沒有別的橋，或燈會不會插進隔壁的橋面
  function over(r, x, y, z) { for (let i = 1; i < r.n; i++) { const dx = r.x[i] - r.x[i - 1], dz = r.z[i] - r.z[i - 1], t = max(0, min(1, ((x - r.x[i - 1]) * dx + (z - r.z[i - 1]) * dz) / (dx * dx + dz * dz || 1))), h = r.y[i - 1] + (r.y[i] - r.y[i - 1]) * t - y, d = hypot(x - r.x[i - 1] - dx * t, z - r.z[i - 1] - dz * t); if (h > 1.5 && h < 14 ? d < r.w + 2.5 : abs(h) <= 1.5 && d < r.w - .9) return true; } return false; }
  // 橋上路燈照在橋面的光：沿著橋鋪一條貼地的光帶，超出橋面的部分不畫
  window.street90Decks = (T, L, spot) => {
    if (!L.decks?.length) return null; const P = [], G = [], I = [], o = {}, B = L.roads.filter(r => r.b && r.w >= 2.6).map(r => [r, min(...r.x), max(...r.x), min(...r.z), max(...r.z)]);
    for (const [x, y, z, , tone, reach] of L.decks) for (const [r, x0, x1, z0, z1] of B) {
      if (x < x0 - reach || x > x1 + reach || z < z0 - reach || z > z1 + reach) continue;
      let best = 1e9, s0 = 0, h = 0; for (let i = 1; i < r.n; i++) { const dx = r.x[i] - r.x[i - 1], dz = r.z[i] - r.z[i - 1], t = max(0, min(1, ((x - r.x[i - 1]) * dx + (z - r.z[i - 1]) * dz) / (dx * dx + dz * dz || 1))), d = hypot(x - r.x[i - 1] - dx * t, z - r.z[i - 1] - dz * t); if (d < best) { best = d; s0 = r.arc[i - 1] + (r.arc[i] - r.arc[i - 1]) * t; h = r.y[i - 1] + (r.y[i] - r.y[i - 1]) * t; } }
      if (best > reach * .9 || abs(h - y) > 2) continue; const a = max(0, s0 - reach), b = min(r.len, s0 + reach), k = ceil((b - a) / 5); if (b - a < .5) continue;
      for (let i = 0; i <= k; i++) { spot(r, a + (b - a) * i / k, o); const n = P.length / 3; for (const w of [-1, 1]) { const px = o.x - o.hz * w * (r.w - .25), pz = o.z + o.hx * w * (r.w - .25); P.push(px, o.y + .075, pz); G.push((px - x) / reach, (pz - z) / reach, abs(tone % 10) < 3 ? 0 : 1); } if (i) I.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    }
    if (!I.length) return null; const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(P), 3)); geo.setAttribute('stGlow', new T.BufferAttribute(Float32Array.from(G), 3)); geo.setIndex(I); return geo;
  };
  // 燈頭：每盞一個面向鏡頭的光點；照在平面路面上的光由 street.js 的地面著色器處理
  window.street90Lights = (T, L) => {
    const all = [...L.lights || [], ...L.decks || []]; if (!all.length) return null; const P = [], G = [], I = [];
    for (const [x, y, z, h, tone] of all) { const n = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x, y + h, z); G.push(a, b, abs(tone % 10) < 3 ? 0 : 1); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(Float32Array.from(P), 3)); geo.setAttribute('stGlow', new T.BufferAttribute(Float32Array.from(G), 3)); geo.setIndex(I);
    return geo;
  };
  window.street90Glow = (T, u, flat) => { // flat：橋面光帶
    const mat = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); mat.dispose = () => {};
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\nattribute vec3 stGlow;varying vec3 stW;varying float stD;').replace('#include <project_vertex>', () => `#include <project_vertex>
stW=stGlow;stD=-mvPosition.z;${flat ? '' : 'mvPosition.xy+=stGlow.xy*max(.46,stD*.0052);mvPosition.xyz*=1.-min(.4,.7/max(stD,.1));gl_Position=projectionMatrix*mvPosition;'}`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nvarying vec3 stW;varying float stD;uniform float stNight,stHaze;').replace('#include <color_fragment>', () => `#include <color_fragment>
float stR=1.-dot(stW.xy,stW.xy);if(stR<0.)discard;
diffuseColor=vec4(${flat ? 'mix(vec3(.62,.35,.13),vec3(.62,.55,.44),stW.z)*stR*stR*.034' : 'mix(vec3(1.,.62,.26),vec3(1.,.92,.78),stW.z)*(stR*stR*stR*.6+smoothstep(.86,.95,stR)*.5)'}*smoothstep(.2,.7,stNight)*exp(-stD*(.0012+.009*stHaze)),1.);`);
    };
    mat.customProgramCacheKey = () => flat ? 'street90d' : 'street90w'; return mat;
  };
  // 遮斷桿：黃黑相間，桿長一公尺，用時再縮放
  window.street90Arm = T => { const g = new Bag().at(0, 0, 0, 0, 1); for (let i = 0; i < 10; i++) g.box(-.035, .035, -.05, .05, i / 10, (i + 1) / 10, i & 1 ? C.black : C.yellow); const geo = new T.BufferGeometry(); for (const [k, v, n] of [['position', g.p, 3], ['normal', g.n, 3], ['color', g.c, 3], ['stLamp', g.l, 3]]) geo.setAttribute(k, new T.BufferAttribute(Float32Array.from(v), n)); return geo; };
})();
