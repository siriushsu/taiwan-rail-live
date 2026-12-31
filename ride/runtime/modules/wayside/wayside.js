// 電車線與沿線設備的外觀。場景包每兩公尺叫一次 wire1228.draw；回傳 true 就由這裡畫，沒有這支或出錯就回到包裡原本的簡化桿。
// 桿型、懸臂、礙子、號牌照實景照片：台鐵地面段水泥圓桿、高架與新電化區間鍍鋅方桿、三股以上的站場用格子桁架門架；
// 高鐵深灰圓鋼管桿配淺灰礙子；淡海輕軌平面段的桿立在兩股中間、兩邊各伸一支，路口的列車號誌與速限牌用淺藍方桿。位置與張力輪的間隔是示意。
// 桿位跟原本一樣（台鐵與輕軌、高鐵各自的跨距），號誌機立在兩桿中間、開列車的號誌里程都不受影響。
(() => {
  'use strict';
  const w = window, LOW = w.rideQuality?.loaded === 'light', TAU = Math.PI*2;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a)*k;
  const dice = n => { n = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); n = Math.imul(n ^ n >>> 12, 0x297a2d39); return ((n ^ n >>> 15) >>> 0)/4294967296; };

  // ── 字樣圖：白色格給素面用，字是白的、顏色由頂點決定，底是透明的 ──
  const SIDE = 512, TINY = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ/.-+', BIG = '鳴高壓危險停車軌';
  const PLAIN = [.98, .98, .02, .02], cells = new Map();
  [...TINY].forEach((c, i) => cells.set(c, [i%16*32, Math.floor(i/16)*48, 32, 48]));
  [...BIG].forEach((c, i) => cells.set(c, [i%8*64, 144 + Math.floor(i/8)*64, 64, 64]));
  const uvOf = c => { const [x, y, a, b] = cells.get(c); return [(x + .5)/SIDE, (x + a - .5)/SIDE, 1 - (y + b - .5)/SIDE, 1 - (y + .5)/SIDE]; };
  let sheet = null;
  function texture(Texture) {
    if (sheet) return sheet;
    const c = document.createElement('canvas'); c.width = c.height = SIDE; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillRect(SIDE - 24, SIDE - 24, 24, 24);
    for (const [ch, [x, y, a, b]] of cells) { g.font = a > 40 ? `700 ${b*.84}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif` : `700 ${b*.86}px "Helvetica Neue",Arial,sans-serif`; g.fillText(ch, x + a/2, y + b*.53, a - 2); }
    sheet = new Texture(c); sheet.colorSpace = 'srgb'; sheet.anisotropy = 4;
    return sheet;
  }

  // ── 形狀。座標是 [橫向 J（右正）, 高 K（軌頂為 0）, 沿線 B（迎著來車為正）] ──
  const inks = new Map(), ink = hex => { let c = inks.get(hex); if (!c) inks.set(hex, c = [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16)/255; return v <= .04045 ? v/12.92 : ((v + .055)/1.055)**2.4; })); return c; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  const unit = a => { const l = Math.hypot(...a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; }, lerp = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
  class Mold {
    constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; this.k = 1; this.lamps = []; this.f = {x: 0, y: 0, z: 0, cs: 1, sn: 0}; }
    on(f) { this.f = f; return this; }
    put(P, N, c, u, v) { const {x, y, z, cs, sn} = this.f; this.p.push(x + cs*P[0] + sn*P[2], y + P[1], z - sn*P[0] + cs*P[2]); this.n.push(cs*N[0] + sn*N[2], N[1], cs*N[2] - sn*N[0]); this.c.push(c[0], c[1], c[2]); this.u.push(u, v); return this.p.length/3 - 1; }
    // 凸多邊形，從外面看逆時針；uv 只給四角形用（左下、右下、右上、左上）
    face(pts, hex, uv = PLAIN) {
      const N = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), c = this.k === 1 ? ink(hex) : ink(hex).map(v => v*this.k), at = pts.map((p, k) => this.put(p, N, c, uv[k === 0 || k === 3 ? 0 : 1], uv[k < 2 ? 2 : 3]));
      for (let k = 1; k < at.length - 1; k++) this.i.push(at[0], at[k], at[k + 1]);
    }
    box([J, K, B], [a, h, b], hex, foot = false) {
      const q = (x, y, z) => [J + x*a/2, K + y*h/2, B + z*b/2];
      this.face([q(-1, -1, 1), q(1, -1, 1), q(1, 1, 1), q(-1, 1, 1)], hex); this.face([q(1, -1, -1), q(-1, -1, -1), q(-1, 1, -1), q(1, 1, -1)], hex);
      this.face([q(1, -1, 1), q(1, -1, -1), q(1, 1, -1), q(1, 1, 1)], hex); this.face([q(-1, -1, -1), q(-1, -1, 1), q(-1, 1, 1), q(-1, 1, -1)], hex);
      this.face([q(-1, 1, 1), q(1, 1, 1), q(1, 1, -1), q(-1, 1, -1)], hex); if (foot) this.face([q(-1, -1, -1), q(1, -1, -1), q(1, -1, 1), q(-1, -1, 1)], hex);
    }
    // 沿 a→b 的旋轉體，rings＝[位置 0–1, 半徑]
    turn(a, b, rings, hex, sides) {
      const d = unit(sub(b, a)), u = unit(cross(Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], d)), v = cross(d, u), c = ink(hex); let last = null;
      for (const [t, r] of rings) {
        const m = lerp(a, b, t), row = [];
        for (let k = 0; k <= sides; k++) { const q = TAU*k/sides, N = [0, 1, 2].map(j => Math.cos(q)*u[j] + Math.sin(q)*v[j]); row.push(this.put(m.map((x, j) => x + N[j]*r), N, c, PLAIN[0], PLAIN[2])); }
        if (last) for (let k = 0; k < sides; k++) this.i.push(last[k], last[k + 1], row[k + 1], last[k], row[k + 1], row[k]);
        last = row;
      }
    }
    tube(a, b, r, hex, sides = LOW ? 4 : 5, end = r) { this.turn(a, b, [[0, r], [1, end]], hex, sides); }
    // 多裙礙子：一節粗一節細
    shed(a, b, thin, fat, count, hex) { const rings = []; if (LOW) count = Math.min(count, 4); for (let k = 0; k < count; k++) rings.push([k/count, thin], [(k + .42)/count, fat], [(k + .62)/count, fat*.94], [(k + .7)/count, thin]); rings.push([1, thin]); this.turn(a, b, rings, hex, LOW ? 5 : 7); }
    disc([J, K, B], r, hex, way = 1, n = LOW ? 10 : 20) { this.face(Array.from({length: n}, (_, k) => [J + way*Math.cos(TAU*k/n)*r, K + Math.sin(TAU*k/n)*r, B]), hex); }
    lid([J, K, B], r, hex, n = LOW ? 6 : 10) { this.face(Array.from({length: n}, (_, k) => [J + Math.sin(TAU*k/n)*r, K, B + Math.cos(TAU*k/n)*r]), hex); }
    // 面向 way（1＝來車）的平板
    card([J, K, B], a, h, hex, way = 1, uv) { this.face([[J - way*a/2, K - h/2, B], [J + way*a/2, K - h/2, B], [J + way*a/2, K + h/2, B], [J - way*a/2, K + h/2, B]], hex, uv); }
    text(str, [J, K, B], h, hex, way = 1, tight = .6) { const s = [...String(str)], big = s.some(c => BIG.includes(c)), a = h*(big ? 1 : tight); s.forEach((c, k) => { if (cells.has(c)) this.card([J + way*(k - (s.length - 1)/2)*a, K, B + way*.004], h*(BIG.includes(c) ? 1 : 2/3), h, hex, way, uvOf(c)); }); }
    empty() { return !this.i.length; }
    mesh({Geometry, Attribute, Mesh, Texture, Material}, name) {
      const g = new Geometry; for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['color', this.c, 3], ['uv', this.u, 2]]) g.setAttribute(k, new Attribute(a, n));
      g.setIndex(this.i); g.computeBoundingSphere(); const m = new Mesh(g, coat(Material, Texture)); m.name = name; m.receiveShadow = false; return m;
    }
  }
  const coats = new Map();
  function coat(Material, Texture) {
    let m = coats.get(Material); if (w.trip23 && sheet) (w.trip23.tiles ??= new WeakSet()).add(sheet); // 換一段時不要跟著清掉
    if (m) return m;
    m = new Material({vertexColors: true, map: texture(Texture), alphaTest: .45}); m.name = '沿線設備'; coats.set(Material, m); return m;
  }

  // ── 里程 ──
  // 這一段的 s 換成官方里程（公里）；沒有資料就回 null
  const spans = new WeakMap();
  function span(t) {
    let q = spans.get(t); if (q !== undefined) return q; q = null;
    const d = w.rideMarks?.[t.id], i = d ? d.s.findIndex(x => x[0] === t.a?.code) : -1, j = d ? d.s.findIndex(x => x[0] === t.b?.code) : -1;
    if (i >= 0 && j > i && (!d.k || d.k[i] && d.k[j - 1])) q = {d, base: d.s[i][1], next: d.s[j][1], ...d.k && {from: d.k[i][0], to: d.k[j - 1][1]}};
    spans.set(t, q); return q;
  }
  const kmAt = (t, s) => { const q = span(t); return q?.from != null ? q.from + (q.to - q.from)*s/t.length : null; };

  // ── 架線的左右位置 ──
  // 直線上每根桿左右交替拉 20 公分，彎道上每根桿都往外拉、兩桿之間走弦線
  const turnAt = (t, s) => { const d = t.angle(s + 20) - t.angle(s - 20); return -Math.atan2(Math.sin(d), Math.cos(d))/40; }; // 右彎為正
  const sways = new WeakMap();
  function sway(t, s, phase, p, reach) {
    let bank = sways.get(t); if (!bank) sways.set(t, bank = new Map());
    const k = Math.floor((s + phase)/p + 1e-6), hook = n => { let v = bank.get(n); if (v === undefined) { const c = turnAt(t, n*p - phase); bank.set(n, v = Math.abs(c) > 1/1800 ? -Math.sign(c)*reach : n%2 ? reach : -reach); } return v; };
    const u = clamp((s + phase)/p - k, 0, 1), arc = clamp(turnAt(t, s)*p*p/8, -.42, .42); return mix(hook(k), hook(k + 1), u) + arc*4*u*(1 - u);
  }

  // ── 零件 ──
  const LOOK = {
    tra: {tube: '#77766f', shed: '#4b2c23', fat: .092, thin: .04, reach: .2},
    fresh: {tube: '#a3a8a8', shed: '#5b362a', fat: .092, thin: .04, reach: .2},
    hsr: {tube: '#83888a', shed: '#a7aaa6', fat: .085, thin: .045, reach: .2},
    tram: {tube: '#5d6164', shed: '#8f9396', fat: .046, thin: .026, reach: .14},
  };
  // 懸臂：桿在 D、軌道中心在 C、接觸線偏 a。上支幾乎水平、下支斜上去撐住，水平定位管掛一支彎的定位臂把接觸線拉住
  function arm(m, D, C, a, h, g, look, thick, short = false) {
    const o = Math.sign(D - C), at = (r, y, b = 0) => [D - o*r, y, b], R = Math.abs(D - C), hold = clamp(R - o*a, .5, R + .5), {tube, shed} = look, rib = LOW ? 4 : 6;
    const near = thick + .03, tip = Math.min(near + .66, R*.4), pole = tip + .1, up = g + .1, low = short ? h + .62 : h + .12, bend = short ? h + .74 : h + .34;
    for (const [y, s] of [[up + .05, 1], [low, 1]]) m.box(at(thick*.5, y), [thick + .12, .07, thick*1.7 + .06], tube);
    m.shed(at(near, up + .05), at(tip, up + .02), look.thin, look.fat, rib, shed); m.shed(at(near, low), at(tip, bend), look.thin, look.fat, rib, shed);
    m.tube(at(tip, up + .02), at(R + .42, up - .03), .024, tube); m.tube(at(tip, bend), at(R - .1, up - .03), .026, tube);
    m.tube(at(hold, up - .02), at(hold, g - .02), .012, tube, 3);
    let from;
    if (short) { m.tube(at(pole + .12, up + .16), at(pole + .12, h + .24), .03, tube); from = at(pole + .12, h + .3); }
    else { const k = .2; from = at(mix(tip, R - .1, k), mix(bend, up - .03, k)); }
    const end = at(R + .5, h + .34); m.tube(from, end, .021, tube); m.tube(at(R + .28, up - .03), at(R + .4, h + .35), .006, '#3c3b38', 3);
    const root = clamp(o*a > 0 && !short ? hold + .82 : hold - .82, Math.abs(from[0] - D) + .08, R + .48), k = (root - Math.abs(from[0] - D))/(R + .5 - Math.abs(from[0] - D)), y0 = mix(from[1], h + .34, k);
    const p = [at(root, y0 - .02), at(mix(root, hold, .3), y0 - .035), at(mix(root, hold, .72), h + .16), at(hold, h + .025)]; m.box(at(root, y0 - .02), [.05, .09, .05], tube);
    for (let n = 0; n < 3; n++) m.tube(p[n], p[n + 1], .013, tube, 4);
  }
  // 號牌：公里在上、序號在下，兩面都有
  function plate(m, D, out, K, km, count, r, wide = .24) {
    if (km == null) return; const top = String(Math.floor(Math.max(0, km))), low = String(count);
    for (const way of [1, -1]) { m.card([D, K, way*(r + .012)], wide, .36, '#e9e8e2', way); if (LOW) continue; m.text(top, [D, K + .085, way*(r + .016)], .13, '#1c1d1e', way); m.card([D, K, way*(r + .017)], wide*.8, .012, '#1c1d1e', way); m.text(low, [D, K - .09, way*(r + .016)], .13, '#1c1d1e', way); }
  }
  const CONCRETE = ['#a39c90', '#99938a', '#a8a298', '#928c82'], GALV = ['#b7bcbc', '#adb2b2', '#bfc3c1'];
  // 台鐵支柱；上端的橫擔帶一條負饋線，桿身中段夾一條架空地線
  function post(m, D, o, top, kind, id, bare) {
    if (kind === 'steel') { m.box([D, (top - 1)/2, 0], [.23, top + 1, .21], GALV[id%3]); m.box([D, .06, 0], [.5, .05, .46], '#9da2a2'); m.box([D, -.35, 0], [.62, .78, .58], '#97938a'); }
    else { m.turn([D, -1.2, 0], [D, top, 0], [[0, .205], [.24, .192], [1, .138]], CONCRETE[id%4], LOW ? 6 : 10); m.lid([D, top, 0], .138, '#77736b'); }
    if (bare) return;
    m.box([D + o*.34, top - .33, 0], [.86, .07, .08], '#8f9493', true); m.shed([D + o*.62, top - .3, 0], [D + o*.62, top + .02, 0], .025, .058, 3, '#4b2c23'); m.box([D - o*.17, top - .95, 0], [.1, .08, .1], '#8f9493', true);
  }
  // 自動張力裝置：滑輪與一疊平衡錘，約 1.2 公里一組
  function tension(m, D, o, g, face) {
    const B = face*.34; m.box([D, g + .1, B/2], [.1, .12, Math.abs(B) + .1], '#8f9493', true);
    for (const way of [1, -1]) { m.disc([D + o*.02, g + .1, B + way*.03], .3, '#5c5f5e', way, 16); m.disc([D + o*.02, g + .1, B + way*.034], .2, '#898e8d', way, 12); }
    m.tube([D + o*.3, g + .1, B], [D + o*.3, 2.5, B], .008, '#3c3b38', 3); const n = LOW ? 1 : 9; for (let k = 0; k < n; k++) m.box([D + o*.3, 1.45 + (k + .5)*1.05/n, B], [.3, 1.05/n*.86, .24], k%2 ? '#5f3a30' : '#6c4437', true); m.tube([D + o*.3, .7, B], [D + o*.3, 2.7, B], .014, '#7a4a3b', 3);
  }
  // 格子桁架門架：兩根柱、上下弦與斜材，每股從下弦垂一支吊柱掛懸臂
  function gantry(m, plan, h, g, steel, id, t, s, phase, p) {
    const {left, right, tracks} = plan, wide = right - left, low = g + .62, high = low + .56, paint = steel ? '#a9aeae' : '#8a8a80', look = steel ? LOOK.fresh : LOOK.tra;
    for (const [n, x] of [left, right].entries()) { post(m, x, n ? 1 : -1, high + .35, steel ? 'steel' : 'pole', id + n, true); }
    for (const y of [low, high]) for (const b of [-.24, .24]) m.box([(left + right)/2, y, b], [wide, .065, .065], paint, true);
    truss(m,left,wide,low,high,paint);
    const bias = sway(t, s, phase, p, look.reach);
    addArms(m,tracks,bias,h,g,look,low,paint);
  }
  function addArms(m,tracks,bias,h,g,look,low,paint) {
    for (let k=0;k<tracks.length;k++) {
      const C=tracks[k];
      let o=k%2?1:-1;
      for (const x of tracks) if (Math.abs(x-C-o*1.75)<1.2) { o=-o; break; }
      const D=C+o*1.75;
      m.box([D,(low+h+.4)/2,0],[.12,low-h-.4,.12],paint,true);
      arm(m,D,C,bias,h,g,look,.06,true);
    }
  }
  // 獨立繪製門架桁梁，兩側斜桿交替。避免在多股站場的熱迴圈反覆建立迭代器。
  function truss(m,left,wide,low,high,paint) {
    const n=Math.max(3,Math.round(wide/(LOW?1.6:.8))), q=wide/n;
    for (let k=0;k<n;k++) {
      const a=left+k*q, b=a+q, y=k%2?high:low, z=k%2?low:high;
      if (!LOW) m.tube([a,y,-.24],[b,z,-.24],.02,paint,4);
      m.tube([a,y,.24],[b,z,.24],.02,paint,4);
      if (!LOW) m.tube([a,low,-.24],[b,low,.24],.014,paint,3);
    }
  }

  // ── 沿線標誌（台鐵）──
  // 里程、速限、平交道、隧道口取自 marks.js；立牌的橫向位置與避讓是示意。
  const WHITE = '#efeee8', BLACK = '#17191a', BACK = '#9ea2a1', plans = new WeakMap();
  function planned(t) {
    let q = plans.get(t); if (q !== undefined) return q; const k = span(t); q = null;
    if (k && TRAM.test(t.id)) {
      q = new Map(); const {d, base, next} = k, at = m => (m - base)*t.length/(next - base), put = (s, type, data) => { if (s < 2 || s > t.length - 2) return; const c = Math.floor(s/2)*2; if (!q.has(c)) q.set(c, []); q.get(c).push({s, type, data}); };
      const off = s => { const u = ((s + (t.phase23 || 0))%40 + 40)%40; return u < 1.6 ? s + 2 : u > 38.4 ? s - 2 : s; }, caps = /^nt/.test(t.id) ? d.r.filter(([m]) => m > base - 1 && m < next - 1).map(([m, v]) => [at(m), v]) : [];
      // 停止線在路口前十來公尺；同方向的燈朝來車，對向的在路口另一頭、看到的是背面。速限剛好在路口邊的掛同一根桿
      for (const m of d.x) { if (m <= base || m >= next) continue; const s = at(m), same = caps.find(c => !c[2] && Math.abs(c[0] - s) < 45); if (same) same[2] = true; put(off(s - 13), 'tram', [1, s, m, same?.[1]]); put(off(s + 13), 'tram', [-1, s, m]); }
      for (const [s, v, done] of caps) if (!done) put(off(s), 'diamond', v);
    }
    if (k && t.id.startsWith('tra-')) {
      q = new Map(); const {d, base, from, to} = k, L = t.length, next = d.s[d.s.findIndex(x => x[0] === t.b.code)][1], scale = L/Math.max(1, next - base), at = m => (m - base)*scale, taken = [];
      const add = (s, type, data, left) => {
        // 讓開電桿（每 50 公尺）與立在兩桿中間的號誌機，也不跟別的牌子疊在一起
        for (const move of [0, -4, 4, -8, 8, -12, 12]) { const x = s + move, u = ((x + (t.phase23 || 0))%25 + 25)%25; if (x < 4 || x > L - 4 || Math.min(u, 25 - u) < 2.2 || taken.some(y => y[1] === left && Math.abs(y[0] - x) < 3)) continue; taken.push([x, left]); const c = Math.floor(x/2)*2; if (!q.has(c)) q.set(c, []); q.get(c).push({s: x, type, data, left}); return; }
      };
      const up = d.r.filter(([m]) => m > base - 1 && m < next - 1), lean = d.t ? d.t.filter(([m]) => m > base - 1 && m < next - 1) : [], last = (list, m) => list?.filter(x => x[0] <= m + 1).at(-1)?.[1];
      for (const m of new Set([...up, ...lean].map(x => x[0]))) add(at(m), 'limit', [last(d.r, m), last(d.t, m)], true);
      for (const m of d.x) if (m > base && m < next) { add(at(m) - 14, 'alarm', null, true); add(at(m) + 17, 'cabin'); }
      let heard = -1e9; for (const m of [...d.x, ...d.u].sort((a, b) => a - b)) if (m - 600 > heard + 250 && m - 600 > base - 1 && m - 600 < next) { heard = m - 600; add(at(heard), 'whistle', null, true); }
      const [a, b] = [Math.min(from, to), Math.max(from, to)]; for (let n = Math.ceil(a*10); n <= b*10; n++) { if (LOW && n%5) continue; add((n/10 - from)/(to - from)*L, n%10 ? n%5 ? 'post' : 'half' : 'km', [Math.floor(n/10), n%10], false); }
    }
    plans.set(t, q); return q;
  }
  const diamond = (m, [J, K, B], r, hex, way = 1) => m.face([[J, K - r, B], [J + way*r, K, B], [J, K + r, B], [J - way*r, K, B]], hex);
  const DRAW = {
    km(m, J, [n]) { m.tube([J, -.7, 0], [J, 1.9, 0], .035, WHITE); for (const v of [1, -1]) { m.card([J, 1.55, v*.04], .56, .56, '#1c4f9c', v); m.text(n, [J, 1.55, v*.045], n > 99 ? .27 : .34, '#f4f4f0', v); } },
    half(m, J) { m.tube([J, -.7, 0], [J, 1.7, 0], .035, WHITE); for (const v of [1, -1]) { m.disc([J, 1.5, v*.04], .25, '#1c4f9c', v); m.text('1/2', [J, 1.5, v*.045], .2, '#f4f4f0', v); } },
    post(m, J, [n, k]) { m.box([J, .24, 0], [.17, .86, .17], WHITE); m.box([J, -.42, 0], [.171, .48, .171], '#24282a'); for (const v of [1, -1]) { m.text(n, [J, .5, v*.087], n > 99 ? .1 : .13, BLACK, v, .5); m.text(k, [J, .26, v*.087], .2, BLACK, v); } },
    limit(m, J, [plain, lean]) {
      const two = lean != null; m.tube([J, -.7, 0], [J, two ? 2.65 : 2.1, 0], .035, WHITE);
      for (const [n, K, rim] of [[plain, 1.8, null], ...two ? [[lean, 2.36, '#e2582a']] : []]) { m.disc([J, K, .04], .27, rim ?? WHITE); if (rim) m.disc([J, K, .044], .215, WHITE); m.disc([J, K, .036], .27, BACK, -1); m.text(n, [J, K, .048], n > 99 ? .24 : .31, BLACK, 1, .57); }
    },
    whistle(m, J) { m.tube([J, -.7, 0], [J, 2.05, 0], .035, WHITE); diamond(m, [J, 1.9, .04], .43, BLACK); diamond(m, [J, 1.9, .044], .375, WHITE); diamond(m, [J, 1.9, .036], .43, BACK, -1); m.text('鳴', [J, 1.9, .046], .4, BLACK); },
    // 平交道前的緊急警告燈：五角形黑板五顆紅燈，平常不亮
    // 平交道旁的不鏽鋼器具箱
    cabin(m, J) { m.box([J, -1.1, 0], [.62, 1.7, .9], '#9a968d'); m.box([J, .52, 0], [.5, 1.54, .8], '#c6c8c2'); m.box([J, 1.31, 0], [.58, .05, .88], '#b4b7b1'); if (!LOW) m.box([J - Math.sign(J)*.255, .52, .1], [.02, .2, .04], '#5c5f5b'); },
    alarm(m, J) {
      m.tube([J, -.7, 0], [J, 3.05, 0], .05, '#c9ccca'); const five = (r, B, v) => Array.from({length: 5}, (_, k) => { const a = Math.PI/2 + TAU*k/5; return [J + v*Math.cos(a)*r, 2.72 + Math.sin(a)*r, B]; });
      m.face(five(.44, .1, 1), '#141617'); m.face(five(.44, .05, -1), '#2a2d2e'); for (const [x, y] of five(.27, .11, 1)) { m.disc([x, y, .104], .088, '#2b2e30', 1, 10); m.disc([x, y, .108], .066, '#6d1712', 1, 10); } m.box([J, .75, -.12], [.3, .42, .2], '#b4b8b6');
    },
  };
  // 輕軌的路口號誌：直槓通行、橫槓停止、三角三個燈面。平常亮直槓，開列車時照遊戲的路口號誌切換
  const TRAM = /^(ntdlrt|ntalrt|krtc-C)-/, PAINT = t => t.id.startsWith('ntdlrt') ? '#78bcdc' : '#b4babb';
  const stick = (m, J, top, hex) => { m.box([J, top/2 - .2, 0], [.1, top + .4, .1], hex); m.box([J, .03, 0], [.3, .05, .3], hex); };
  const badge = (m, J, K, v, n) => { diamond(m, [J, K, v*.075], .34, '#24407c', v); diamond(m, [J, K, v*.079], .3, '#f1f1ec', v); diamond(m, [J, K, v*.07], .34, '#a4a9ab', -v); m.text(n, [J, K, v*.082], .25, BLACK, v); };
  DRAW.diamond = (m, J, n, t) => { stick(m, J, 2.7, PAINT(t)); badge(m, J, 2.15, 1, n); };
  DRAW.tram = (m, J, [v, road, at0, n], t) => {
    stick(m, J, 3.3, PAINT(t)); m.box([J, 2.75, v*.13], [.32, .98, .16], '#16181a', true); m.box([J, 1.1, -v*.12], [.24, .5, .16], '#a9afb0', true); if (n) badge(m, J, 1.9, v, n);
    const at = [3.05, 2.75, 2.45], B = v*.215, bar = (q, K, a, h, hex, up = 0) => q.card([J, K, B + v*up], a, h, hex, v);
    for (const K of at) { bar(m, K, .26, .26, '#1f2224'); if (!LOW) m.box([J, K + .135, v*.27], [.28, .012, .13], '#0e0f10', true); }
    bar(m, at[0], .19, .055, '#34383a', .003); m.face([[J - v*.09, at[1] - .075, B + v*.003], [J + v*.09, at[1] - .075, B + v*.003], [J, at[1] + .085, B + v*.003]], '#34383a'); bar(m, at[2], .055, .19, '#34383a', .003);
    if (v < 0) return; const lit = f => { const q = new Mold().on(m.f); q.k = 7; f(q); return q; };
    m.lamps.push({trip: t, s: road, m: at0, stop: lit(q => bar(q, at[0], .2, .062, '#ffffff', .008)), go: lit(q => bar(q, at[2], .062, .2, '#ffffff', .008))});
  };
  function signs(o) {
    const {pair: [f], kind, side, edge = 2.28, trip1228: t} = o, list = kind === 2 ? null : planned(t)?.get(f.s); if (!list) return;
    const halt = t.railStationAt?.(f.s), beside = [0, ...(t.yardTracks1228?.(f.s) ?? (f.next ?? []).map(q => q.delta))], tram = TRAM.test(t.id);
    for (const x of list) {
      if (tram) { const by = beside.filter(d => Math.abs(d) > 3.3 && Math.abs(d) < 6)[0], J = by && kind === 0 ? by/2 : (side || 1)*(kind === 1 ? edge - .2 : 2.1), u = x.s - f.s; if (beside.some(d => Math.abs(d - J) < 1.6)) continue; DRAW[x.type](mold(o).on({...f, x: f.x - f.sn*u, z: f.z - f.cs*u}), J, x.data, t); S.signs++; continue; }
      if (halt && x.type !== 'limit' || kind && x.type === 'cabin') continue; const first = x.left ? -1 : side || 1, far = kind === 1 ? edge - .2 : x.type === 'post' ? 2.3 : x.type === 'cabin' ? 3.1 : 2.5; let J;
      for (const way of [first, -first]) { if (halt && way === Math.sign(halt.side)) continue; if (beside.every(d => Math.abs(d - way*far) > (x.type === 'cabin' ? 2.3 : 1.98))) { J = way*far; break; } const by = beside.filter(d => d*way > 3.96).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; if (x.type !== 'cabin' && by && Math.abs(by) < 6 && beside.every(d => Math.abs(d - by/2) > 1.95)) { J = by/2; break; } }
      if (J === undefined) continue; const u = x.s - f.s, frame = {...f, x: f.x - f.sn*u, z: f.z - f.cs*u}; DRAW[x.type](mold(o).on(frame), J, x.data); S.signs++;
    }
  }

  // ── 兩公尺一段 ──
  const SYS = {hsr: [5.3, 60, 8.2, 6.7], tram: [4.9, 40, 6.9, 5.9], tra: [5.1, 50, 7.35, 6.5]};
  const FRESH = /^tra-(liujia|shalun|south-link|taitung)-/, CENTRE = /^(ntdlrt|ntalrt)-/;
  const molds = new WeakMap(), kits = new WeakMap(), shown = new WeakMap(), S = {v: 1, on: true, error: null, posts: 0, gantries: 0, signs: 0, trams: []};
  function mold(o) {
    let m = molds.get(o.masts); if (m) return m; molds.set(o.masts, m = new Mold); const done = o.masts.done, [Geometry, Attribute, Mesh, Texture] = o.kit1228;
    o.masts.done = function (parent, material, ...rest) {
      const parts = {Geometry, Attribute, Mesh, Texture, Material: material.constructor}; if (!m.empty()) parent.add(m.mesh(parts, '電車線'));
      // 燈片帶自己的 onBeforeRender，motion/lean.js 就不會把直槓與橫槓併成一片
      for (const {trip, s, m: at, go, stop} of m.lamps.splice(0)) { const x = {trip, s, m: at, go: go.mesh(parts, '輕軌號誌'), stop: stop.mesh(parts, '輕軌號誌')}; x.stop.visible = false; for (const lamp of [x.go, x.stop]) lamp.onBeforeRender = () => {}; parent.add(x.go, x.stop); S.trams.push(x); x.go.geometry.addEventListener('dispose', () => { S.trams = S.trams.filter(y => y !== x); }); }
      return done.call(this, parent, material, ...rest); };
    return m;
  }
  function draw(o) {
    if (!S.on || !o.kit1228 || !o.trip1228) return false;
    try { paint(o); return true; } catch (e) { S.on = false; S.error = String(e?.stack || e); console.error('[電車線] 退回簡化桿：' + S.error); return false; }
  }
  function paint(o) {
    const {pair: [f, l], wire, masts, side, kind, hsr, small, edge, far, trip1228: t, phase$23: phase = 0} = o, sys = hsr ? 'hsr' : small ? 'tram' : 'tra';
    const [h, p, top, g] = SYS[sys], fresh = sys === 'tra' && (kind === 1 || FRESH.test(t.id)), look = LOOK[fresh ? 'fresh' : sys], b90 = globalThis.b90;
    const s = f.s, on = Math.abs((s + phase)/p - Math.round((s + phase)/p)) < 1e-6, ten = Math.abs((s + phase)/10 - Math.round((s + phase)/10)) < 1e-6;
    const a0 = sway(t, s, phase, p, look.reach), a1 = sway(t, l.s, phase, p, look.reach);
    // 線的材質沒有貼圖，貼圖座標拿來記每個頂點離線心多遠：u 是線的方向，v 是 4 ± 半寬（平放）或 8 ± 半寬（直立）。車外視角靠它把鏡頭旁邊的線收細（outside.js）
    const line = (y0, y1, x0, x1, r, hex) => {
      const q = [[f, y0], [l, y1]].map(([p, y]) => ({...p, y: p.y + y, s: Math.atan2(p.sn, p.cs)*7.68})), v = k => (1 - k)*1536;
      wire.span(q, [x0 - r, 0, v(4 - r)], [x0 + r, 0, v(4 + r)], hex, [x1 - r, x1 + r]); wire.span(q, [x0, -r, v(8 - r)], [x0, r, v(8 + r)], hex, [x1, x1]);
    };
    const r = far ? .024 : .016;
    if (kind === 2) {
      line(h, h, a0, a1, r, '#c2b6a0'); if (!ten) return;
      // 洞頂的短吊架：吊桿、橫礙子、定位臂
      const m = mold(o).on(f), J = a0 > 0 ? -.62 : .62; m.tube([J, h + .8, 0], [J, h + .26, 0], .034, '#74777a'); m.shed([J, h + .3, 0], [mix(J, a0, .55), h + .27, 0], .026, .055, 3, '#6b4334'); m.tube([mix(J, a0, .55), h + .27, 0], [a0, h + .02, 0], .015, '#8b8e8f', 4); return;
    }
    const sag = x => { const k = (x + phase)/p, n = Math.abs(k - Math.floor(k) - .5)*2; return Math.min(g - (small ? .6 : .9)*(1 - n*n), b90?.wcap?.(x) ?? 1/0); };
    line(h, h, a0, a1, r, '#4a3f3b'); line(sag(s), sag(l.s), a0, a1, r*.85, '#47484a');
    if (ten && !on && sag(s) - h > .05) mold(o).on(f).tube([a0, h, 0], [a0, sag(s), 0], .008, '#3f3e3b', 3);
    feeders(o, sys, s, p, phase, top, line);
    if (!far && sys === 'tra' && kind === 0) sidings(t, f, l, p, phase, (x, y) => { line(h, h, x + a0, y + a1, r, '#4a3f3b'); line(sag(s), sag(l.s), x + a0, y + a1, r*.85, '#47484a'); });
    if (!on || !side || b90?.nomast?.(s)) return;
    const n = Math.round((s + phase)/p), id = Math.abs(Math.floor(dice(n*7 + (far ? 3 : 0))*12)), m = mold(o).on(f), km = kmAt(t, s);
    let D = side*(kind === 1 ? edge - .18 : small ? 2.32 : 3), bare = false;
    if (sys === 'tram' && kind === 0 && CENTRE.test(t.id)) {
      // 平面段兩股中間立一根，兩邊各伸一支
      const mate = far ? -f.delta : (f.next ?? []).map(q => q.delta).filter(d => Math.abs(d) > 3.3 && Math.abs(d) < 5.6)[0];
      if (mate && Math.abs(mate) > 3.3 && Math.abs(mate) < 5.6) { D = mate/2; if (!far) { tram(m, D, top); S.posts++; } arm(m, D, 0, a0, h, g, look, .13); return; }
    }
    const give = o.yardPole1221?.(f, D, masts);
    if (give?.gantry) {
      let seen = shown.get(masts); if (!seen) shown.set(masts, seen = new Set); if (seen.has(s)) return; seen.add(s); S.gantries++;
      gantry(m.on(give.frame), give.gantry, h, g, fresh, id, t, s, phase, p); plate(m, give.gantry.left, 0, 2.1, km, serial(km, p, -1, sys), steelOr(fresh)); return;
    }
    if (give) { D = give[0]; bare = !!give.shared; }
    const way = Math.sign(D);
    if (give?.reach) { frame(m, give, h, g, fresh, look, a0, id); return; }
    if (!bare) {
      S.posts++;
      if (sys === 'tra') { post(m, D, way, top, fresh ? 'steel' : 'pole', id, false); plate(m, D, way, 2.1, km, serial(km, p, way, sys), steelOr(fresh)); }
      else if (sys === 'hsr') {
        m.turn([D, kind === 1 ? -.3 : -.9, 0], [D, top, 0], [[0, .165], [1, .15]], '#5f6567', LOW ? 6 : 10); m.box([D, .05, 0], [.56, .06, .5], '#7c8183'); m.box([D, -.3, 0], [.62, .66, .56], '#9b978f');
        m.box([D + way*.36, top - .3, 0], [.72, .08, .09], '#767c7e', true); m.shed([D + way*.62, top - .26, 0], [D + way*.62, top + .2, 0], .032, .07, 4, '#a7aaa6'); m.box([D + way*.26, 6, 0], [.36, .06, .07], '#767c7e', true);
        plate(m, D, way, 2.6, km, serial(km, p, way, sys), .165, .3);
        if (id%4 === 0) for (const v of [1, -1]) { m.card([D, 3.35, v*.18], .3, .4, '#e2b11f', v); if (!LOW) { m.text('高壓', [D, 3.44, v*.185], .13, '#1c1d1e', v); m.text('危險', [D, 3.27, v*.185], .13, '#1c1d1e', v); } }
      } else tram(m, D, top);
      if (sys !== 'tram' && n%24 === 0) tension(m, D, way, g, far ? -1 : 1);
    }
    arm(m, D, 0, a0, h, g, look, sys === 'tram' ? .13 : sys === 'hsr' ? .16 : fresh ? .12 : .15);
  }
  const steelOr = fresh => fresh ? .11 : .19;
  // 一公里內從 1 數起，兩側分單雙號
  const serial = (km, p, way, sys) => { if (km == null) return ''; const n = Math.floor((km - Math.floor(km))*1000/p + .02); return sys === 'hsr' ? `${n*2 + 1}-${way > 0 ? 2 : 1}` : n*2 + (way > 0 ? 2 : 1); };
  function tram(m, D, top) { m.turn([D, -.5, 0], [D, top, 0], [[0, .15], [1, .13]], '#c5c8d2', LOW ? 6 : 10); m.box([D, -.6, 0], [.58, 1.34, .58], '#8f9295'); m.box([D, .3, 0], [.4, .5, .4], '#b3b7c1'); m.lid([D, top, 0], .13, '#aeb1ba'); }
  // 道岔旁沒有地方立桿時的跨股門架或單邊懸挑
  function frame(m, give, h, g, fresh, look, a, id) {
    const {posts, tip} = give.reach, xs = [...posts.map(p => p.x), ...(tip == null ? [] : [tip])], left = Math.min(...xs), right = Math.max(...xs), wide = right - left, low = g + .12, high = low + .5, paint = fresh ? '#a9aeae' : '#8a8a80';
    for (const [k, q] of posts.entries()) if (!q.shared) { post(m, q.x, Math.sign(q.x), high + .3, fresh ? 'steel' : 'pole', id + k, true); S.posts++; }
    for (const y of [low, high]) m.box([(left + right)/2, y, 0], [wide + .2, .075, .09], paint, true);
    const n = Math.max(2, Math.ceil(wide/.9)), q = wide/n; for (let k = 0; k < n; k++) m.tube([left + k*q, k%2 ? high : low, 0], [left + (k + 1)*q, k%2 ? low : high, 0], .02, paint, 4);
    m.shed([a, low, 0], [a, g - .28, 0], look.thin, look.fat, 3, look.shed); m.tube([a, g - .28, 0], [a, h + .3, 0], .02, look.tube); m.tube([a - .3, h + .3, 0], [a, h + .03, 0], .014, look.tube, 4); m.tube([a - .32, h + .3, 0], [a + .1, h + .3, 0], .02, look.tube);
  }

  // 補畫的側線不經過包裡的架線程式：前後兩根桿位都是門架的地方，照股道的走向補上接觸線與吊架線
  function sidings(t, f, l, p, phase, put) {
    const k = Math.floor((f.s + phase)/p + 1e-6)*p - phase; if (!t.yardSpans1221 || !t.yardGantry1228?.(k) || !t.yardGantry1228(k + p)) return;
    const [a, b] = [t.yardGantry1228(k), t.yardGantry1228(k + p)].map(q => q.gantry), left = Math.max(a.left, b.left), right = Math.min(a.right, b.right), next = t.yardSpans1221(l.s);
    for (const x of t.yardSpans1221(f.s)) { if (x < left || x > right) continue; const y = next.reduce((m, v) => Math.abs(v - x) < Math.abs(m - x) ? v : m, 1/0); if (Math.abs(y - x) < .7) put(x, y); }
  }
  // 桿頂的饋電線：兩根桿都是一般位置、同一種路基才有，照弦線走，中間垂下來一點
  const plainAt = new WeakMap();
  function feeders(o, sys, s, p, phase, top, line) {
    const {pair: [f, l], side, kind, edge, trip1228: t, far} = o; if (sys === 'tram' || !side || kind === 2) return;
    let bank = plainAt.get(t); if (!bank) plainAt.set(t, bank = new Map());
    const k = Math.floor((s + phase)/p + 1e-6), base = side*(kind === 1 ? edge - .18 : 3), lane = far ? f.delta ?? 0 : 0;
    const good = n => { const at = n*p - phase, key = `${n},${side},${Math.round(lane)}`; let v = bank.get(key); if (v === undefined) { v = t.kind(at) === kind && !globalThis.b90?.nomast?.(at) && !(t.yardTracks1228?.(at) ?? []).some(x => Math.abs(x - lane - base) < 2 || Math.abs(x) > 6 && Math.abs(x) < 26 && (t.yardTracks1228(at).length > 2)); bank.set(key, v); } return v; };
    if (!good(k) || !good(k + 1)) return;
    const arc = clamp(turnAt(t, s)*p*p/8, -1.1, 1.1), way = Math.sign(base), rows = sys === 'hsr' ? [[top + .2, .62, .5, .017], [6.02, .42, .45, .012]] : [[top + .02, .62, .5, .013], [top - .92, -.2, .45, .009]];
    const u0 = (s + phase)/p - k, u1 = (l.s + phase)/p - k, bow = u => 4*u*(1 - u);
    for (const [y, x, sag, r] of rows) line(y - sag*bow(u0), y - sag*bow(u1), base + way*x + arc*bow(u0), base + way*x + arc*bow(u1), far ? r*1.3 : r, '#4a4b4c');
  }

  w.RideWayside = {v: 1, state: S, LOW, Mold, dice, span, kmAt, coat};
  globalThis.wire1228 = {draw, signs(o) { if (S.on && o.kit1228 && o.trip1228 && !o.far) try { signs(o); } catch (e) { S.on = false; S.error = String(e?.stack || e); console.error('[沿線標誌] 停用：' + S.error); } }};
})();
