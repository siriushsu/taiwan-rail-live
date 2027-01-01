// 機廠、基地、尾軌與別條線的股道：車包只畫本線旁邊那幾股，其餘的由這裡補上。
// 位置、高度與橋柱由 scripts/build_ride_yards.mjs 從圖資產生，每個方向一檔（data/），載入後放在 window.rideYardData。
// 貼著本線、跟本線同高的股道交給車包原本的鋪軌（RideCrossovers.draw），其餘自己蓋網格。沒載入就照原樣畫。
(() => {
  'use strict';
  const w = window, LOW = w.rideQuality?.loaded === 'light', DATA = new Set('afr-main-1-a afr-main-1-b afr-shenmu-a afr-shenmu-b afr-zhaoping-a afr-zhaoping-b afr-zhushan-a afr-zhushan-b krtc-C-a krtc-C-b krtc-KO-a krtc-KO-b krtc-KR-a krtc-KR-b mrt-BR-a mrt-BR-b mrt-R-a mrt-R-b mrt-R_XBT-a mrt-R_XBT-b mrt-Y-a mrt-Y-b ntalrt-K-a ntalrt-K-b ntdlrt-V-a ntdlrt-V-b ntdlrt-VB-a ntdlrt-VB-b sanying-LB-a sanying-LB-b thsr-main-a thsr-main-b tmrt-TG-a tmrt-TG-b tsc-huwei-a tsc-huwei-b tsc-suantou-a tsc-suantou-b tsc-wushulin-a tsc-wushulin-b tsc-xinying-a tsc-xinying-b tymc-A-a tymc-A-b'.split(' '));
  const info = w.RideYards = { has: id => DATA.has(id), builds: 0, tracks: 0, triangles: 0, error: null };
  if (!w.b90?.mount) return;
  let T = null, kit = null;
  const three = import(new URL('three.js', document.baseURI).href).then(m => { T = m; });
  const quit = e => { info.error ??= String(e?.stack || e); console.warn('[場線] 停用：' + info.error); };
  const mix = (a, b, k) => a + (b - a) * k;

  // ── 讀資料：公分差分還原成場景座標 ──
  const memo = new WeakMap();
  function tracks(trip) {
    let list = memo.get(trip); if (list) return list; memo.set(trip, list = []);
    const D = w.rideYardData; if (!D || !trip.id.startsWith(D.id)) return list;
    const at = trip.at(0), [E, N] = trip.position(0), dx = D.o[0] - E + at.x, dz = at.z + N - D.o[1];
    // 直達車一段跨好幾個站間，把範圍內各站間看得到的股道合起來
    const from = trip.a.s, to = from + trip.length, want = new Set();
    for (const k in D.legs) { const [a, b] = k.split(',').map(Number), m = (a + b) / 2; if (m > from && m < to) for (const i of D.legs[k]) want.add(i); }
    const read = (v, n) => { const out = [], c = new Array(n).fill(0); for (let i = 0; i < v.length; i += n) { for (let k = 0; k < n; k++) c[k] += v[i + k]; out.push([c[0] / 100 + dx, c[2] / 100, dz - c[1] / 100, n > 3 ? c[3] / 100 : 0]); } return out; };
    // 開到北投為止的車自己走奇岩站外那條岔道，不再當成旁邊的股道畫一次
    const own = D.id === 'mrt-R-a' && new URLSearchParams(location.search).get('beitouEnd') === '1' ? Array.from({ length: Math.ceil(trip.length / 4) + 1 }, (_, i) => trip.at(i * 4)) : null;
    const mine = p => own?.length && p.every(([x, , z]) => own.some(o => Math.hypot(o.x - x, o.z - z) < 2.5));
    for (const i of want) { const [flag, v, side, base, hug] = D.p[i], p = read(v, 3); if (!mine(p)) list.push({ flag, p, side: side && [...side].map(Number), base: base && read(base, 4), hug: hug && [...hug].map(c => c === '0' ? null : (parseInt(c, 36) - 1) * .225 - 3.6) }); }
    return list;
  }

  // ── 貼著本線的股道：每 2 公尺的斷面上插一股 ──
  const cross = w.RideCrossovers;
  if (cross?.draw) {
    const draw = cross.draw;
    cross.draw = (t, rows) => {
      draw(t, rows);
      try { if (rows.length) beside(t, rows); } catch (e) { quit(e); }
    };
  }
  function beside(t, rows) {
    const mid = rows[rows.length >> 1], R = rows.length + 12;
    tracks(t).forEach((q, i) => {
      if (!(q.flag & 16)) return;
      for (let k = 1; k < q.p.length; k++) {
        const a = q.p[k - 1], b = q.p[k];
        if (Math.hypot((a[0] + b[0]) / 2 - mid.x, (a[2] + b[2]) / 2 - mid.z) > R + Math.hypot(a[0] - b[0], a[2] - b[2]) / 2) continue;
        for (const p of rows) {
          const u = -(a[0] - p.x) * p.sn - (a[2] - p.z) * p.cs, v = -(b[0] - p.x) * p.sn - (b[2] - p.z) * p.cs;
          if (u * v > 0 || u === v) continue;
          const f = u / (u - v), d = mix((a[0] - p.x) * p.cs - (a[2] - p.z) * p.sn, (b[0] - p.x) * p.cs - (b[2] - p.z) * p.sn, f), y = mix(a[1], b[1], f);
          if (Math.abs(d) > 11 || p.next.some(n => n.path === 'yard/' + i || Math.abs(n.delta - d) < .5 && Math.abs(n.y - y) < .6)) continue;
          p.next.push({ x: p.x + p.cs * d, y, z: p.z - p.sn * d, cs: p.cs, sn: p.sn, s: p.s, delta: d, sourceHeight: y, path: 'yard/' + i, link30: true, crossing30: true, type: { ...t.style.at(p.s), way: 'yard', power: 'no' } });
        }
      }
    });
  }

  // ── 電車線桿：桿位落在補上的股道裡，就改立到那一股外側，頂上不拉饋電線 ──
  const wire = w.wire1228, grids = new WeakMap(), GRID = 25;
  function across(t, f) { // 這個斷面上，補的股道離 f 多遠
    let g = grids.get(t);
    if (!g) {
      grids.set(t, g = new Map());
      for (const q of tracks(t)) for (let i = 1; i < q.p.length; i++) {
        const a = q.p[i - 1], b = q.p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / GRID) || 1;
        for (let k = 0; k <= n; k++) { const c = Math.floor(mix(a[0], b[0], k / n) / GRID) + ',' + Math.floor(mix(a[2], b[2], k / n) / GRID); let l = g.get(c); if (!l) g.set(c, l = new Set()); l.add(b.seg ??= [a, b]); }
      }
    }
    const out = [], X = Math.floor(f.x / GRID), Z = Math.floor(f.z / GRID), seen = new Set();
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const s of g.get((X + i) + ',' + (Z + j)) || []) {
      if (seen.has(s)) continue; seen.add(s); const [a, b] = s, u = -(a[0] - f.x) * f.sn - (a[2] - f.z) * f.cs, v = -(b[0] - f.x) * f.sn - (b[2] - f.z) * f.cs; if (u * v > 0 || u === v) continue;
      const k = u / (u - v); if (Math.abs(mix(a[1], b[1], k) - f.y) < 2.5) out.push(mix((a[0] - f.x) * f.cs - (a[2] - f.z) * f.sn, (b[0] - f.x) * f.cs - (b[2] - f.z) * f.sn, k));
    }
    return out;
  }
  if (wire) {
    const draw = wire.draw;
    wire.draw = o => {
      const t = o.trip1228;
      try {
        if (t && !o.yardPole1221 && tracks(t).length) {
          o.yardPole1221 = (f, D) => {
            const way = Math.sign(D), xs = across(t, f).map(x => x * way).sort((a, b) => a - b); let x = Math.abs(D);
            for (const v of xs) if (Math.abs(v - x) < 2.3) x = v + 2.6;
            return x === Math.abs(D) ? null : x < 8 ? [way * x] : { reach: { posts: [{ x: way * x }], tip: -way * .6 } };
          };
          t.yardTracks1228 ??= s => { const p = t.at(s), a = t.at(s - 1), b = t.at(s + 1), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return across(t, { x: p.x, y: p.y, z: p.z, cs: -(b.z - a.z) / l, sn: -(b.x - a.x) / l }).filter(x => Math.abs(x) < 10); };
        }
      } catch (e) { quit(e); }
      return draw(o);
    };
  }

  // ── 貼圖：左半是碎石道床與水泥枕，右半只有碎石；各寬 3.4 m，長 5.2 m 一循環 ──
  function sheet() {
    const W = LOW ? 128 : 256, H = LOW ? 192 : 384, c = document.createElement('canvas'); c.width = W * 2; c.height = H;
    const g = c.getContext('2d'); let s = 7331; const rnd = () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
    g.fillStyle = '#8b857b'; g.fillRect(0, 0, W * 2, H);
    const tone = ['#a39c90', '#6f695f', '#8f8a83', '#7a746b', '#5d574e', '#b3aca0'];
    for (let i = 0; i < W * H / 4.5; i++) { g.fillStyle = tone[i % 6]; const r = W / 256 * (1 + rnd() * 2.4), x = rnd() * W * 2, y = rnd() * H; for (const k of y < 4 ? [0, H] : y > H - 4 ? [0, -H] : [0]) g.fillRect(x, y + k, r * 1.4, r); }
    const step = H / 8, half = 1.2 / 3.4 * W, tall = .22 / 5.2 * H;
    for (let i = 0; i < 8; i++) {
      const y = (i + .5) * step - tall / 2;
      g.fillStyle = '#2f2b2666'; g.fillRect(W / 2 - half - 1, y - 1.5, half * 2 + 2, tall + 4);
      g.fillStyle = ['#b9b4a9', '#aea99e', '#bdb8ae', '#b2ada3'][i % 4]; g.fillRect(W / 2 - half, y, half * 2, tall);
      g.fillStyle = '#5a5148'; for (const k of [-1, 1]) g.fillRect(W / 2 + k * .7535 / 3.4 * W - W * .028, y - .5, W * .056, tall + 1);
    }
    g.fillStyle = '#4b392c55'; for (const k of [-1, 1]) g.fillRect(W / 2 + k * .7535 / 3.4 * W - W * .03, 0, W * .06, H);
    const t = new T.CanvasTexture(c); t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
  }
  const inks = new Map(), ink = hex => { let c = inks.get(hex); if (!c) { const k = new T.Color(hex); inks.set(hex, c = [k.r, k.g, k.b]); } return c; };
  function tools() {
    if (kit) return kit;
    kit = { bed: new T.MeshLambertMaterial({ vertexColors: true, map: sheet(), side: T.DoubleSide }), plain: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }) };
    // 每塊場景拆掉時會一起清材質，這兩份整趟共用
    for (const m of [kit.bed, kit.plain]) { m.dispose = () => {}; if (m.map) m.map.dispose = () => {}; }
    return kit;
  }
  class Pen {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
    // 四點依序繞一圈；n 為法線
    quad(a, b, c, d, n, color, uv) {
      const k = this.p.length / 3; this.p.push(...a, ...b, ...c, ...d); for (let j = 0; j < 4; j++) { this.n.push(...n); this.c.push(...color); }
      this.u.push(...(uv || [0, 0, 0, 0, 0, 0, 0, 0]));
      // 繞的方向跟法線要一致，不然受光會反過來
      const x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2], p = d[0] - b[0], q = d[1] - b[1], r = d[2] - b[2];
      if ((y * r - z * q) * n[0] + (z * p - x * r) * n[1] + (x * q - y * p) * n[2] > 0) this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); else this.i.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    mesh(material, name) {
      if (!this.i.length) return null;
      const g = new T.BufferGeometry(), f = (k, v, n) => g.setAttribute(k, new T.BufferAttribute(Float32Array.from(v), n));
      f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); if (material.map) f('uv', this.u, 2);
      g.setIndex(new T.BufferAttribute(this.p.length / 3 > 65535 ? Uint32Array.from(this.i) : Uint16Array.from(this.i), 1)); g.computeBoundingSphere();
      const m = new T.Mesh(g, material); m.name = name; m.receiveShadow = true; m.matrixAutoUpdate = false; info.triangles += this.i.length / 3; return m;
    }
  }

  const CELL = 160, UP = [0, 1, 0], DOWN = [0, -1, 0], SIDE = [.88, .86, .83], EDGE = [.74, .72, .68];
  function* lay(list, group) {
    const { bed, plain } = tools(), cells = new Map(), pens = (x, z) => { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let c = cells.get(k); if (!c) cells.set(k, c = [new Pen(), new Pen()]); return c; };
    let work = 0;
    for (const q of list) {
      const P = q.p, n = P.length, narrow = q.flag & 8, half = narrow ? .415 : q.flag & 32 ? .57 : .7535, way = [];
      for (let i = 0; i < n; i++) {
        const a = P[Math.max(0, i - 1)], b = P[i], c = P[Math.min(n - 1, i + 1)], u = [b[0] - a[0], b[2] - a[2]], v = [c[0] - b[0], c[2] - b[2]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
        let x = u[0] / lu + v[0] / lv, z = u[1] / lu + v[1] / lv; const l = Math.hypot(x, z) || 1; x /= l; z /= l;
        way.push({ x: b[0], y: b[1] - .008, z: b[2], rx: -z, rz: x });
      }
      const pt = (f, d, h) => [f.x + f.rx * d, f.y + h, f.z + f.rz * d];
      if (!(q.flag & 16)) {
        let run = 0;
        for (let i = 1; i < n; i++) {
          const f = way[i - 1], g = way[i], L = Math.hypot(g.x - f.x, g.z - f.z), [B, S] = pens((f.x + g.x) / 2, (f.z + g.z) / 2), N = [f.rx, 0, f.rz], M = [-f.rx, 0, -f.rz];
          const strip = (pen, a, ha, b, hb, normal, color, uv) => pen.quad(pt(f, a, ha), pt(f, b, hb), pt(g, b, hb), pt(g, a, ha), normal, color, uv);
          const v0 = run / 5.2, v1 = (run + L) / 5.2, W = narrow ? 1.15 : 1.6, u = x => .25 + x / 6.8 * (narrow ? 1.5 : 1); run += L;
          if (q.flag & 1) {
            // 高架：橋面、兩側遮牆、梁身；旁邊有並行股道的那一側不立牆，橋面接到中間，快併進車包畫的股道時縮窄
            const side = q.side[i - 1] & q.side[i], wide = (q.side[i - 1] | q.side[i]) & 4 ? 1.5 : 2.35, l = side & 1 ? wide : 1.95, r = side & 2 ? wide : 1.95, deck = ink('#aba9a2'), wall = ink('#c9cbc8'), under = ink('#6d6b65');
            strip(S, -l, -.26, r, -.26, UP, deck);
            strip(S, -1.5, -1.5, 1.5, -1.5, DOWN, under);
            for (const [k, e, open] of [[-1, l, side & 1], [1, r, side & 2]]) {
              const O = k > 0 ? N : M, I = k > 0 ? M : N, high = open ? -.26 : .86;
              strip(S, k * e, high, k * e, -.62, O, wall); strip(S, k * e, -.62, k * 1.5, -1.5, O, ink('#9b9992'));
              if (!open) { strip(S, k * (e - .14), -.26, k * (e - .14), high, I, wall); strip(S, k * (e - .14), high, k * e, high, UP, ink('#dcdedb')); }
            }
            for (const k of [-1, 1]) strip(S, k * half - .16, -.18, k * half + .16, -.18, UP, ink('#8d8b86'));
          } else {
            // 快併進車包畫的股道時，靠過去的那側只鋪到對方底下，另一側漸漸收窄
            const room = (j, k) => { const h = q.hug?.[j]; if (h == null) return W + 1.5; const a = Math.abs(h); return Math.min(W + 1.5, Math.max(.3, h * k > 0 ? a + 1 : 1.1 + Math.max(0, a - .6) * 2.1 - a)); };
            const [la, ra, lb, rb] = [room(i - 1, -1), room(i - 1, 1), room(i, -1), room(i, 1)], in_ = e => Math.min(W, e), drop = e => -.2 - .16 * Math.max(0, e - W);
            B.quad(pt(f, -in_(la), -.2), pt(f, in_(ra), -.2), pt(g, in_(rb), -.2), pt(g, -in_(lb), -.2), UP, [1, 1, 1], [u(-in_(la)), v0, u(in_(ra)), v0, u(in_(rb)), v1, u(-in_(lb)), v1]);
            // 肩部緩緩往外斜，並排的股道就連成一片道碴；最外緣才往下收進地面
            for (const [k, ea, eb] of [[-1, la, lb], [1, ra, rb]]) {
              if (ea > W || eb > W) B.quad(pt(f, k * in_(ea), -.2), pt(f, k * ea, drop(ea)), pt(g, k * eb, drop(eb)), pt(g, k * in_(eb), -.2), [f.rx * k * .16, .98, f.rz * k * .16], SIDE, [.52, v0, .74, v0, .74, v1, .52, v1]);
              if (Math.min(ea, eb) < W + 1.5 && (q.hug[i] ?? q.hug[i - 1]) * k > 0) continue;
              const a = q.side ? q.side[i - 1] / 2 : 0, b = q.side ? q.side[i] / 2 : 0;
              B.quad(pt(f, k * ea, drop(ea)), pt(f, k * (ea + .6 + a * 1.3), -1.1 - a), pt(g, k * (eb + .6 + b * 1.3), -1.1 - b), pt(g, k * eb, drop(eb)), [f.rx * k * .6, .8, f.rz * k * .6], EDGE, [.74, v0, .74 + (.6 + a) / 6.8, v0, .74 + (.6 + b) / 6.8, v1, .74, v1]);
            }
          }
          for (const k of [-1, 1]) {
            const c = k * half;
            strip(S, c - .036, 0, c + .036, 0, UP, ink('#b9ada0'));
            strip(S, c - .036, 0, c - .036, -.2, M, ink('#6d4937')); strip(S, c + .036, -.2, c + .036, 0, N, ink('#6d4937'));
          }
          if ((work += 1) % 220 === 0) yield;
        }
        for (const [x, y, z, g] of q.base || []) pier(pens(x, z)[1], x, y, z, g, way);
      }
      if (q.flag & 2) stop(pens(way[0].x, way[0].z)[1], way[0], pt, -1, half);
      if (q.flag & 4) stop(pens(way[n - 1].x, way[n - 1].z)[1], way[n - 1], pt, 1, half);
    }
    yield;
    for (const [B, S] of cells.values()) { for (const m of [B.mesh(bed, 'yard'), S.mesh(plain, 'yard')]) if (m) group.add(m); yield; }
  }
  function box(pen, c, rx, rz, a, b, y0, y1, color) { // a：橫向半寬，b：沿線半長
    const q = (u, v, y) => [c[0] + rx * u + rz * v, y, c[2] + rz * u - rx * v];
    for (const k of [-1, 1]) { pen.quad(q(k * a, -b, y0), q(k * a, b, y0), q(k * a, b, y1), q(k * a, -b, y1), [rx * k, 0, rz * k], color); pen.quad(q(-a, k * b, y0), q(a, k * b, y0), q(a, k * b, y1), q(-a, k * b, y1), [rz * k, 0, -rx * k], color); }
    pen.quad(q(-a, -b, y1), q(a, -b, y1), q(a, b, y1), q(-a, b, y1), UP, color);
  }
  function pier(pen, x, y, z, ground, way) {
    let best = way[0], d = 1e9; for (const f of way) { const e = Math.hypot(f.x - x, f.z - z); if (e < d) { d = e; best = f; } }
    box(pen, [x, y, z], best.rx, best.rz, 1.45, .95, y - 2.3, y - 1.48, ink('#b3b1aa')); box(pen, [x, y, z], best.rx, best.rz, .85, .8, ground - 1.2, y - 2.3, ink('#a9a79f'));
  }
  // 止衝擋：兩根立柱、後撐與橫梁
  function stop(pen, f, pt, dir, half) {
    const back = (d, h, u) => { const p = pt(f, d, h); return [p[0] + f.rz * u * dir, p[1], p[2] - f.rx * u * dir]; }, dark = ink('#3c3f40');
    for (const k of [-1, 1]) { box(pen, back(k * half, 0, -.5), f.rx, f.rz, .07, .07, f.y - .2, f.y + 1.02, dark); box(pen, back(k * half, 0, .15), f.rx, f.rz, .06, .6, f.y - .2, f.y + .16, dark); }
    const c = back(0, 0, -.6), n = 8, w2 = half + .42;
    for (let i = 0; i < n; i++) { const m = pt({ ...f, x: c[0], z: c[2] }, mix(-w2, w2, (i + .5) / n), 0); box(pen, m, f.rx, f.rz, w2 / n, .09, f.y + .7, f.y + 1.06, ink(i % 2 ? '#d8d5cc' : '#b8372c')); }
  }

  // ── 樹、灌木與路邊植栽不種在股道上 ──
  const SPOT = 4; let spots = null;
  function taken(E, N) {
    const D = w.rideYardData; if (!D) return false;
    if (!spots) {
      spots = new Set();
      for (const [flag, v] of D.p) {
        if (flag & 1) continue; let a = null, c = [0, 0];
        for (let i = 0; i < v.length; i += 3) {
          c = [c[0] + v[i], c[1] + v[i + 1]]; const b = [D.o[0] + c[0] / 100, D.o[1] + c[1] / 100];
          if (a) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) || 1; for (let k = 0; k <= n; k++) spots.add(Math.round(mix(a[0], b[0], k / n) / SPOT) + ',' + Math.round(mix(a[1], b[1], k / n) / SPOT)); }
          a = b;
        }
      }
    }
    const x = Math.round(E / SPOT), y = Math.round(N / SPOT);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (spots.has((x + i) + ',' + (y + j))) return true;
    return false;
  }
  const trees = w.house90?.trees;
  if (trees) w.house90.trees = function (grove, row, tile) {
    const back = trees.apply(this, arguments);
    if (w.rideYardData && !grove.yards) { const plant = grove.plant; grove.yards = true; grove.plant = function (x, y, z) { if (!taken(tile.east + x, tile.north - z)) return plant.apply(this, arguments); }; }
    return back;
  };

  const mount = w.b90.mount;
  w.b90.mount = (scene, trip) => {
    const back = mount.call(w.b90, scene, trip);
    try {
      const list = tracks(trip); if (!list.length) return back;
      info.tracks = list.length;
      three.then(() => {
        const group = new T.Group(); group.name = 'yards'; scene.add(group); const job = lay(list, group);
        const pump = () => { try { const t = performance.now(); while (performance.now() - t < 4) if (job.next().done) { info.builds++; return; } setTimeout(pump, 0); } catch (e) { quit(e); } };
        pump();
      }).catch(quit);
    } catch (e) { quit(e); }
    return back;
  };
})();
