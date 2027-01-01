// 車站細修：台鐵地下站、台鐵地面與高架站、高鐵站照實站照片重做月台周圍；
// 台鐵、高鐵、林鐵與捷運高架站的月台補上候車的人，捷運高架站的站名牌補上背面。
// 原本的月台不刪，只把被取代的面收起來；出錯就整組拆掉，回到原來的樣子。
(() => {
  "use strict";
  const S = { v: 9, on: true, error: null, ms: 0, list: [] };
  let T = null;
  const loaded = window.rideQuality?.loaded, tier = loaded === "light" ? "light" : loaded === "fine" && !matchMedia("(pointer: coarse)").matches ? "fine" : "standard";
  const LOW = tier === "light", FINE = tier === "fine";
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const dice = seed => { let a = hash(seed); return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  // 顏色一律用畫面上看到的值寫，k 是明暗倍率（同樣是畫面上的感覺），換成計算用的線性值。
  const cache = new Map(), rgb = (hex, k = 1) => { const key = hex + "/" + k; let c = cache.get(key); if (!c) { const q = new T.Color(hex), f = Math.pow(k, 2.2); cache.set(key, c = [q.r * f, q.g * f, q.b * f]); } return c; };

  // ───────────────────────── 零件 ─────────────────────────
  // 座標一律用「沿線里程 s、離軌道中心的距離 J（往月台為正）、離軌面的高度 K」。
  class Kit {
    constructor(line, ground = false) { this.line = line; this.ground = ground; this.P = []; this.N = []; this.C = []; this.U = []; this.I = []; }
    put(p, n, c, u, v) { const i = this.P.length / 3; this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(c[0], c[1], c[2]); this.U.push(u, v); return i; }
    // 沿線的帶子：a、b 是每一列的 [J, K]，ca、cb 是兩側顏色，uv(列, 哪一側, J, K) 給貼圖位置
    band(rows, a, b, ca, cb = ca, uv = null) {
      if (this.ground) this.line.floors.push([rows, a, b]);
      const f = (q, r) => typeof q === "function" ? q(r) : q; let last = -1;
      for (const r of rows) {
        const A = f(a, r), B = f(b, r);
        if (!A || !B) { last = -1; continue; }
        const dJ = B[0] - A[0], dK = B[1] - A[1], l = Math.hypot(dJ, dK) || 1, u = this.line.side, n = [-dK / l * u * r.c, dJ / l, dK / l * u * r.n];
        const q = uv ? uv(r, 0, ...A) : W0, w = uv ? uv(r, 1, ...B) : W0;
        const i = this.put(this.line.P(r, ...A), n, f(ca, r), ...q); this.put(this.line.P(r, ...B), n, f(cb, r), ...w);
        if (last >= 0) u > 0 ? this.I.push(last, last + 1, i, i, last + 1, i + 1) : this.I.push(last, i, last + 1, i, i + 1, last + 1);
        last = i;
      }
    }
    // 四個角的面，順序繞一圈；shade 可給四個角各自的明暗
    face(a, b, c, d, col, uv = null, cols = null) {
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n) || 1;
      n[0] /= l; n[1] /= l; n[2] /= l; const q = uv || [W0, W0, W0, W0], k = [a, b, c, d].map((p, j) => this.put(p, n, cols ? cols[j] : col, ...q[j]));
      this.I.push(k[0], k[1], k[2], k[0], k[2], k[3]);
    }
    // 方塊：中心在 (s, J, K)，尺寸 [沿線, 高, 橫向]；lit 是 [朝月台, 背月台, 上, 下, 前後] 的明暗，low 是底部再暗多少
    box(s, J, K, [L, H, D], hex, lit = LIT, low = 1, uv = null) {
      if (K + H / 2 > this.line.h + .1 && K - H / 2 < this.line.h + 1.75) this.line.solids.push([s, J, L / 2, D / 2]);
      const r = this.line.at(s), p = (x, y, z) => this.line.Q(r, x, J + z, K + y), a = L / 2, h = H / 2, d = D / 2, C = (i, y) => rgb(hex, lit[i] * (y > 0 ? 1 : low)), W = uv ? (n, w) => uv(n, w, H) : () => null;
      const side = (i, A, B, w) => { const t = C(i, 1), b = C(i, -1); this.face(p(A[0], -h, A[1]), p(B[0], -h, B[1]), p(B[0], h, B[1]), p(A[0], h, A[1]), null, W(i, w), [b, b, t, t]); };
      side(0, [-a, d], [a, d], L); side(1, [a, -d], [-a, -d], L); side(4, [a, d], [a, -d], D); side(4, [-a, -d], [-a, d], D);
      if (lit[2] != null) this.face(p(-a, h, d), p(a, h, d), p(a, h, -d), p(-a, h, -d), C(2, 1));
      if (lit[3] != null) this.face(p(-a, -h, -d), p(a, -h, -d), p(a, -h, d), p(-a, -h, d), C(3, 1));
    }
    // 斜梁：在里程 s 上，從 (J0, K0) 到 (J1, K1)，寬 w、高 H
    beam(s, [J0, K0], [J1, K1], w, H, hex, k = [.8, 1, .55]) {
      const r = this.line.at(s), q = (x, J, K) => this.line.Q(r, x, J, K), a = w / 2, c = rgb(hex, k[0]), t = rgb(hex, k[1]), b = rgb(hex, k[2]);
      for (const x of [-a, a]) this.face(q(x, J0, K0 - H), q(x, J1, K1 - H), q(x, J1, K1), q(x, J0, K0), null, null, [b, b, c, c]);
      this.face(q(-a, J0, K0 - H), q(a, J0, K0 - H), q(a, J1, K1 - H), q(-a, J1, K1 - H), b); this.face(q(-a, J0, K0), q(a, J0, K0), q(a, J1, K1), q(-a, J1, K1), t);
    }
    // 沿線的一片片板子，每片用圖集的一格
    panels(s0, s1, L, J, K0, K1, uv, dir, k = 1, top = k, turn = false) {
      for (let s = s0; s + L <= s1 + .01; s += L) { const A = this.line.at(s), B = this.line.at(s + L), [u0, v0, u1, v1] = uv, lo = rgb(0xffffff, k), hi = rgb(0xffffff, top); this.face(this.line.P(A, J, K0), this.line.P(B, J, K0), this.line.P(B, J, K1), this.line.P(A, J, K1), null, turn ? [[u0, v0], [u0, v1], [u1, v1], [u1, v0]] : [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [lo, lo, hi, hi]); }
    }
    // 直立的牌子：朝 dir（1 朝月台那側、-1 朝軌道那側、"+"／"-" 朝前後），uv 是圖集裡的格子
    card(s, J, K, w, h, cell, dir, k = 1) {
      const r = this.line.at(s), c = rgb(0xffffff, k), [u0, v0, u1, v1] = cell, side = this.line.side;
      let q;
      if (dir === 1 || dir === -1) { const e = dir * side; q = [[-1, 0], [1, 0]].map(([x]) => x * e * w / 2); this.face(this.line.Q(r, q[0], J, K - h / 2), this.line.Q(r, q[1], J, K - h / 2), this.line.Q(r, q[1], J, K + h / 2), this.line.Q(r, q[0], J, K + h / 2), c, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
      else { const e = (dir === "-" ? 1 : -1) * side; q = [-e * w / 2, e * w / 2]; this.face(this.line.Q(r, 0, J + q[0], K - h / 2), this.line.Q(r, 0, J + q[1], K - h / 2), this.line.Q(r, 0, J + q[1], K + h / 2), this.line.Q(r, 0, J + q[0], K + h / 2), c, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); }
    }
    // 圓管：沿一串 [s, J, K, 半徑] 掃過去
    pipe(s, pts, n, hex) {
      const r = this.line.at(s), c = rgb(hex), V = pts.map(q => { const f = this.line.at(s - q[0]); return this.line.Q(f, 0, q[1], q[2]); }), start = this.P.length / 3;
      V.forEach((p, j) => {
        const a = V[Math.max(0, j - 1)], b = V[Math.min(V.length - 1, j + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), x = unit(Math.abs(t[1]) > .9 ? [t[1], -t[0], 0] : [t[2], 0, -t[0]]), y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]];
        for (let i = 0; i <= n; i++) { const w = i / n * Math.PI * 2, u = Math.cos(w), v = Math.sin(w), m = [x[0] * u + y[0] * v, x[1] * u + y[1] * v, x[2] * u + y[2] * v], R = pts[j][3]; this.put([p[0] + m[0] * R, p[1] + m[1] * R, p[2] + m[2] * R], m, c, ...W0); }
        if (j) for (let i = 0; i < n; i++) { const o = start + (j - 1) * (n + 1) + i; this.I.push(o, o + 1, o + n + 1, o + n + 1, o + 1, o + n + 2); }
      });
    }
    mesh(mat, name) {
      if (!this.I.length) return null;
      const g = new T.BufferGeometry(), F = (a, k) => new T.Float32BufferAttribute(a, k);
      g.setAttribute("position", F(this.P, 3)); g.setAttribute("normal", F(this.N, 3)); g.setAttribute("color", F(this.C, 3)); g.setAttribute("uv", F(this.U, 2)); g.setIndex(this.I);
      const m = new T.Mesh(g, mat); m.name = name; return m;
    }
  }
  const unit = v => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const LIT = [.86, .7, 1, .5, .78];
  // 圖集右下角留一塊純白，沒有圖案的零件都指到那裡
  const W0 = [.995, .005];

  // ───────────────────────── 貼圖 ─────────────────────────
  const sheets = new Map();
  function sheet(key, w, h, draw, wrap) {
    let t = sheets.get(key); if (t) return t;
    const k = LOW ? .5 : 1, c = document.createElement("canvas"); c.width = w * k; c.height = h * k; const x = c.getContext("2d"); x.scale(k, k); draw(x, w, h);
    t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = LOW ? 2 : 8; if (wrap) { t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; } sheets.set(key, t); return t;
  }
  const FONT = '"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  const text = (x, s, cx, cy, size, color, max, weight = 600) => { x.font = weight + " " + size + "px " + FONT; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = color; x.fillText(s, cx, cy, max); };
  const grain = (x, w, h, n, r, a) => { for (let i = 0; i < n; i++) { x.fillStyle = r() < .5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; x.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); } };
  // 地面：橫向 8 公尺（上緣是月台邊），沿線 3.2 公尺循環。1 公尺＝128（橫）、160（沿線）
  const FLOOR = {
    // 台鐵地下站：灰色溝槽導盲帶、淺灰地磚、細的橘褐色導盲線
    tra(x, w, h) {
      const r = dice("floor-tra"), m = h / 8, l = w / 3.2;
      x.fillStyle = "#83827d"; x.fillRect(0, 0, w, h);
      for (let j = 0; j < 14; j++) for (let i = 0; i < 8; i++) { const v = 172 + r() * 20; x.fillStyle = `rgb(${v},${v - 1},${v - 5})`; x.fillRect(i * l * .4 + 1, (.74 + j * .6) * m + 1, l * .4 - 2.2, .6 * m - 2.2); }
      grain(x, w, h, 5200, r, .035);
      x.fillStyle = "#e6e4dc"; x.fillRect(0, 0, w, .07 * m);
      x.fillStyle = "#8f908d"; x.fillRect(0, .07 * m, w, .67 * m);
      x.fillStyle = "#4d4f50"; for (let j = 0; j < 7; j++) for (let i = 0; i < 16; i++) x.fillRect(i * l * .2 + l * .025, (.12 + j * .088) * m, l * .15, .034 * m);
      x.fillStyle = "#94683f"; x.fillRect(0, 1.5 * m, w, .13 * m); x.fillStyle = "#b08558"; for (let i = 0; i < 64; i++) x.fillRect(i * w / 64 + 1, 1.515 * m, w / 64 - 3, .1 * m);
    },
    // 高鐵地下站：外側深灰石材、橘色細線、淺色地磚
    hsrug(x, w, h) {
      const r = dice("floor-hug"), m = h / 8, l = w / 3.2;
      for (let j = 0; j < 14; j++) for (let i = 0; i < 4; i++) { const v = 118 + r() * 16; x.fillStyle = "#5c5d5c"; x.fillRect(i * l * .8, j * .6 * m, l * .8, .6 * m); x.fillStyle = `rgb(${v},${v - 1},${v - 5})`; x.fillRect(i * l * .8 + 1, j * .6 * m + 1, l * .8 - 2, .6 * m - 2); }
      x.fillStyle = "#56595b"; x.fillRect(0, 0, w, 1.32 * m); x.fillStyle = "#b9bab6"; x.fillRect(0, 0, w, .06 * m);
      grain(x, w, h, 5200, r, .04);
      x.fillStyle = "#474a4c"; x.fillRect(0, .9 * m, w, .3 * m); x.fillStyle = "#74787a"; for (let j = 0; j < 4; j++) for (let i = 0; i < 48; i++) { x.beginPath(); x.arc((i + .5) * w / 48, (.94 + j * .075) * m, 2.7, 0, 7); x.fill(); }
      x.fillStyle = "#e59a1f"; x.fillRect(0, .78 * m, w, .085 * m);
    },
    // 高鐵高架站：石材收邊、橘黃線、突點導盲帶、深淺相間的地磚
    hsr(x, w, h, two) {
      const r = dice("floor-hsr"), m = h / 8, l = w / 3.2;
      for (let j = 0; j < 27; j++) for (let i = 0; i < 10; i++) { const v = (two ? (i < 5) === (Math.floor(j / 3) % 2 === 0) ? 158 : 192 : 188) + r() * 11; x.fillStyle = "#8f8b83"; x.fillRect(i * l * .32, j * .3 * m, l * .32, .3 * m); x.fillStyle = `rgb(${v},${v - 3},${v - 9})`; x.fillRect(i * l * .32 + 1, j * .3 * m + 1, l * .32 - 1.7, .3 * m - 1.7); }
      x.fillStyle = "#a5a6a3"; x.fillRect(0, 0, w, .92 * m); x.fillStyle = "#e4e3de"; x.fillRect(0, 0, w, .1 * m); grain(x, w, h, 6200, r, .045);
      x.fillStyle = "#74777a"; x.fillRect(0, 1.38 * m, w, .34 * m); x.fillStyle = "#d79a2b"; x.fillRect(0, .92 * m, w, .1 * m);
      x.fillStyle = "#b9b6ad"; x.fillRect(0, 1.02 * m, w, .36 * m); x.fillStyle = "#d8d6ce"; for (let j = 0; j < 5; j++) for (let i = 0; i < 52; i++) { x.beginPath(); x.arc((i + .5) * w / 52, (1.056 + j * .072) * m, 2.6, 0, 7); x.fill(); }
    }
  };
  // 高鐵板橋：灰石材、黃線、灰色導盲帶、兩條橘紅線、米色地磚
  FLOOR.hsrbq = (x, w, h) => { const r = dice("floor-hbq"), m = h / 8, l = w / 3.2; for (let j = 0; j < 20; j++) for (let i = 0; i < 8; i++) { const v = 214 + r() * 13; x.fillStyle = "#a5a096"; x.fillRect(i * l * .4, j * .4 * m, l * .4, .4 * m); x.fillStyle = `rgb(${v},${v - 6},${v - 21})`; x.fillRect(i * l * .4 + 1, j * .4 * m + 1, l * .4 - 2, .4 * m - 2); } x.fillStyle = "#7f807d"; x.fillRect(0, 0, w, 1.35 * m); x.fillStyle = "#e6e4db"; x.fillRect(0, 0, w, .12 * m); grain(x, w, h, 5000, r, .035); x.fillStyle = "#e9ab2a"; x.fillRect(0, .84 * m, w, .1 * m); x.fillStyle = "#6e7170"; x.fillRect(0, .98 * m, w, .34 * m); x.fillStyle = "#979a98"; for (let j = 0; j < 4; j++) for (let i = 0; i < 48; i++) { x.beginPath(); x.arc((i + .5) * w / 48, (1.03 + j * .08) * m, 2.7, 0, 7); x.fill(); } x.fillStyle = "#c25a3b"; x.fillRect(0, 1.95 * m, w, .06 * m); x.fillRect(0, 2.75 * m, w, .06 * m); };
  // 高鐵桃園：米白地磚、兩條橘線
  FLOOR.hsrty = (x, w, h) => { const r = dice("floor-hty"), m = h / 8, l = w / 3.2; for (let j = 0; j < 14; j++) for (let i = 0; i < 5; i++) { const v = 208 + r() * 13; x.fillStyle = "#8d8a82"; x.fillRect(i * l * .64, j * .6 * m, l * .64, .6 * m); x.fillStyle = `rgb(${v},${v - 4},${v - 13})`; x.fillRect(i * l * .64 + 1.2, j * .6 * m + 1.2, l * .64 - 2.4, .6 * m - 2.4); } x.fillStyle = "#8b8c89"; x.fillRect(0, 0, w, .8 * m); x.fillStyle = "#e6e4db"; x.fillRect(0, 0, w, .1 * m); grain(x, w, h, 5000, r, .035); x.fillStyle = "#e3a22a"; x.fillRect(0, .8 * m, w, .1 * m); x.fillStyle = "#dc7440"; x.fillRect(0, 1.6 * m, w, .07 * m); x.fillRect(0, 2.3 * m, w, .07 * m); };
  // 屋頂浪板底面：3.2 公尺見方，橫條是檁條
  FLOOR.hsr2 = (x, w, h) => FLOOR.hsr(x, w, h, true);
  const DECK = c => (x, w) => { const [a, b, p] = c; for (let i = 0; i < 24; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * w / 24, 0, w / 24 + 1, w); } for (const v of [.02, .52]) { x.fillStyle = "#00000040"; x.fillRect(0, w * v + w * .045, w, w * .03); x.fillStyle = p; x.fillRect(0, w * v, w, w * .05); } };
  const CONC = (x, w) => { const r = dice("conc-wall"); concrete(x, [0, 0, w, w], r, "#7a7872", true); };
  // 桃園的牆：白板、薄荷綠橫帶（1.6 × 3.4 公尺）
  const MINT = (x, w, h) => { x.fillStyle = "#eceee9"; x.fillRect(0, 0, w, h); x.fillStyle = "#8fc6ae"; x.fillRect(0, h * .06, w, h * .1); x.fillRect(0, h * .74, w, h * .16); x.fillStyle = "#3c4044"; x.fillRect(0, h * .96, w, h * .04); x.fillStyle = "#b9bdb8"; for (const u of [0, .5]) x.fillRect(w * u, 0, 2, h); x.fillRect(0, h * .36, w, 2); };
  // 台北、南港的牆與柱：米白烤漆板（1.2 × 1.7 公尺）
  const PANEL = (x, w) => { x.fillStyle = "#dedbd2"; x.fillRect(0, 0, w, w); x.fillStyle = "#98958d"; x.fillRect(0, 0, w, 3); x.fillRect(0, 0, 3, w); x.fillStyle = "#ffffff50"; x.fillRect(3, 3, w, 2); };
  // 白色小磁磚：1.2 公尺見方循環
  const TILE = (x, w) => { const r = dice("tile"), n = 12, q = w / n; x.fillStyle = "#8f9391"; x.fillRect(0, 0, w, w); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const v = 232 + r() * 14; x.fillStyle = `rgb(${v},${v},${v - 5})`; x.fillRect(i * q + .9, j * q + .9, q - 1.8, q - 1.8); } };
  // 標示圖集：格子用 [x, y, 寬, 高]（像素，1024×1024），cell() 換成貼圖位置
  const NUMS = Object.fromEntries(Array.from({ length: 12 }, (_, i) => ["n" + (i + 1), [i % 6 * 85, 640 + (i / 6 | 0) * 75, 85, 75]]));
  const CELL = { ...NUMS, wallh: [0, 440, 512, 190], block: [520, 448, 300, 180], fence: [520, 260, 300, 180], name: [0, 0, 640, 250], plate: [648, 0, 368, 190], exit: [0, 260, 512, 170], wall: [0, 440, 512, 190], ad0: [520, 260, 300, 180], ad1: [520, 448, 300, 180], door: [832, 200, 184, 330], conc: [0, 640, 256, 256], pylon: [832, 540, 150, 440], vend: [264, 640, 256, 236], roof: [540, 640, 280, 256], lamp: [0, 904, 100, 100], mark0: [108, 904, 148, 56], mark1: [108, 966, 148, 56], led: [540, 904, 180, 110], stop: [726, 904, 96, 110] };
  const cell = k => { const [x, y, w, h] = CELL[k]; return [(x + 1) / 1024, 1 - (y + h - 1) / 1024, (x + w - 1) / 1024, 1 - (y + 1) / 1024]; };
  // 站名貼圖一站一張，跟著月台走：最後一座用到它的月台拆掉就釋放，坐再多站也不會越積越多
  const uses = new Map();
  function signs(spec, hsr, job) {
    const key = "sign/" + hsr + spec.name; if (job.sign !== key) { job.sign = key; uses.set(key, (uses.get(key) || 0) + 1); job.undo.push(() => { const n = uses.get(key) - 1; job.sign = null; if (n) uses.set(key, n); else { uses.delete(key); sheets.get(key)?.dispose(); sheets.delete(key); } }); }
    return sheet(key, 1024, 1024, x => {
      const R = (k, c, i = 0) => { const [a, b, w, h] = CELL[k]; x.fillStyle = c; x.fillRect(a + i, b + i, w - 2 * i, h - 2 * i); }, at = (k, u, v) => [CELL[k][0] + CELL[k][2] * u, CELL[k][1] + CELL[k][3] * v], r = dice("sheet" + spec.name);
      x.fillStyle = "#888"; x.fillRect(0, 0, 1024, 1024);
      R("name", "#c9ccca"); R("name", "#fbfbf8", 6); text(x, spec.name, ...at("name", .5, .4), 122, "#17191b", 600, 700); text(x, spec.en, ...at("name", .5, .82), 52, "#17191b", 600, 500);
      R("plate", hsr ? "#f4f4f1" : "#e9e9e4"); R("plate", hsr ? "#f4f4f1" : "#fbfbf6", 6); text(x, spec.name, ...at("plate", .5, .38), 92, "#1b1d1f", 340, 700); text(x, spec.en, ...at("plate", .5, .8), 40, "#1b1d1f", 340, 500);
      R("exit", hsr ? "#1d2422" : "#1c3f73"); text(x, "出口", ...at("exit", .36, .38), 76, hsr ? "#f4d92e" : "#fff", 250, 700); text(x, "Exit", ...at("exit", .36, .8), 40, hsr ? "#f4d92e" : "#fff", 250, 600);
      { const [a, b] = at("exit", .8, .5); x.strokeStyle = hsr ? "#f4d92e" : "#ffd84a"; x.lineWidth = 15; x.beginPath(); x.moveTo(a - 44, b); x.lineTo(a + 40, b); x.moveTo(a + 8, b - 34); x.lineTo(a + 42, b); x.lineTo(a + 8, b + 34); x.stroke(); }
      if (!hsr) { R("wall", "#20468a"); R("wall", "#1c3f73", 5); text(x, spec.name + "車站", ...at("wall", .5, .4), 74, "#fff", 470, 700); text(x, spec.en + " Station", ...at("wall", .5, .8), 36, "#dfe7f2", 470, 500); }
      if (!hsr) for (const [k, c] of [["ad0", ["#1fb7c4", "#8fe6de", "#0f7f95"]], ["ad1", ["#f0a13a", "#ffe0a0", "#c4552d"]]]) { const [a, b, w, h] = CELL[k], g = x.createLinearGradient(a, b, a + w, b + h); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(a, b, w, h); x.fillStyle = c[2]; x.beginPath(); x.moveTo(a, b + h); for (let i = 0; i <= 10; i++) x.lineTo(a + w * i / 10, b + h * (.72 - .22 * Math.sin(i * .8 + (k === "ad1" ? 2 : 0)))); x.lineTo(a + w, b + h); x.fill(); x.fillStyle = "#ffffffcc"; x.beginPath(); x.arc(a + w * .72, b + h * .3, h * .13, 0, 7); x.fill(); }
      R("door", "#6d7374"); R("door", "#868d8d", 9); { const [a, b, w, h] = CELL.door; x.fillStyle = "#5d6364"; x.fillRect(a + w / 2 - 2, b + 9, 4, h - 18); x.fillStyle = "#30363a"; x.fillRect(a + w * .18, b + h * .16, w * .2, h * .22); x.fillRect(a + w * .62, b + h * .16, w * .2, h * .22); }
      if (hsr) {
        for (let i = 1; i < 13; i++) { R("n" + i, "#1c2226"); text(x, String(i), ...at("n" + i, .5, .5), 58, "#fff", 78, 700); }
        concrete(x, CELL.roof, r, "#8b8984");
        { const [a, b, w, h] = CELL.wallh, n = 7, q = w / n; for (let i = 0; i < n; i++) { const v = 184 + r() * 20, X = a + i * q; x.fillStyle = `rgb(${v},${v + 1},${v - 2})`; x.fillRect(X, b, q + 1, h); for (const [o, c] of [[.2, "#0000001c"], [.24, "#ffffff40"], [.46, "#0000001c"], [.5, "#ffffff40"], [.72, "#0000001c"], [.76, "#ffffff40"]]) { x.fillStyle = c; x.fillRect(X + q * o, b, 2.4, h); } x.fillStyle = "#4d4f4e"; x.fillRect(X, b, 2.6, h); x.fillStyle = "#f0f1ee"; x.fillRect(X + q - 4, b, 4, h); for (let k = 0; k < 7; k++) { x.fillStyle = "#6b5d4414"; x.fillRect(X + 3, b + r() * h, q * (.3 + r() * .6), 3 + r() * 12); } } }
        { const [a, b, w, h] = CELL.block; x.fillStyle = "#55534f"; x.fillRect(a, b, w, h); for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) concrete(x, [a + i * w / 3 + 3, b + j * h / 3 + 3, w / 3 - 6, h / 3 - 6], r, ["#a19d94", "#96928a", "#a9a59c"][(i + 2 * j) % 3]); }
        { const [a, b, w, h] = CELL.fence; const c = spec.name === "嘉義" ? ["#46686b", "#6d9a9c", "#87b1b1", "#7fa9aa"] : ["#5a6266", "#8c969a", "#a9b1b4", "#9aa3a7"]; x.fillStyle = c[0]; x.fillRect(a, b, w, h); for (let i = 0; i < 20; i++) { x.fillStyle = c[1]; x.fillRect(a + i * w / 20 + 3, b, 7, h); x.fillStyle = c[2]; x.fillRect(a + i * w / 20 + 3, b, 2, h); } x.fillStyle = c[3]; x.fillRect(a, b, w, 13); x.fillRect(a, b + h - 15, w, 15); }
      } else {
        concrete(x, CELL.conc, r); const [a, b, w, h] = CELL.vend; x.fillStyle = "#c9cdcc"; x.fillRect(a, b, w, h);
        for (const [i, c] of [[0, "#b8322c"], [1, "#2a62a0"]]) { const X = a + i * w / 2 + 3, q = w / 2 - 6; x.fillStyle = c; x.fillRect(X, b + 2, q, h - 10); x.fillStyle = "#f3f6f4"; x.fillRect(X + 7, b + 14, q - 14, h * .5); for (let j = 0; j < 3; j++) { for (let k = 0; k < 7; k++) { x.fillStyle = ["#d8453a", "#2f7d4f", "#e8b23a", "#3b6fb6", "#f0efe9", "#7a4a2f", "#4fa3b5"][(k * 3 + j * 2 + i) % 7]; x.fillRect(X + 12 + k * (q - 24) / 7, b + 22 + j * 37, (q - 24) / 7 - 4, 24); } x.fillStyle = "#8f9694"; x.fillRect(X + 9, b + 48 + j * 37, q - 18, 5); } x.fillStyle = "#e9ecea"; x.fillRect(X + 10, b + h * .62, q * .42, 22); x.fillStyle = "#17191b"; x.fillRect(X + q * .62, b + h * .6, q * .26, 34); x.fillStyle = "#22262a"; x.fillRect(X + 12, b + h * .8, q - 24, 26); }
      }
      { const [a, b, w] = CELL.lamp, c = [a + w / 2, b + w / 2], g = x.createRadialGradient(...c, 0, ...c, w / 2); for (const [k, v] of [[0, "#ffe3dc"], [.22, "#ff6a58"], [.44, "#f0261c"], [.5, "#6b3532"], [.6, "#a97a75"], [1, "#8f908d"]]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(a, b, w, w); }
      for (const [k, c, q] of [["mark0", "#2d55a4", "乘車處"], ["mark1", "#f0851f", "排隊候車"]]) { R(k, c); text(x, q, ...at(k, .5, .54), 32, "#fff", 136, 700); }
      R("led", "#0c0f12"); { const [a, b, w] = CELL.led; ["#46d36b", "#ff5a3c", "#46d36b"].forEach((c, i) => { x.fillStyle = c; for (const [u, l] of [[10, 34], [54, 46], [112, 24], [144, 26]]) for (let q = 0; q < l; q += 4) if (r() < .82) x.fillRect(a + u + q, b + 14 + i * 32 + r() * 6, 3, 12 + r() * 4); }); x.fillStyle = "#1a63b8"; x.fillRect(a, b, w, 5); }
      R("stop", "#fff"); { const [a, b, w] = CELL.stop; x.strokeStyle = "#d3232a"; x.lineWidth = 8; x.beginPath(); x.arc(a + w / 2, b + 40, 27, 0, 7); x.moveTo(a + w / 2 - 19, b + 59); x.lineTo(a + w / 2 + 19, b + 21); x.stroke(); text(x, "旅客止步", a + w / 2, b + 90, 20, "#1b1d1f", 86, 700); }
      R("pylon", "#1b2436"); { const [a, b, w] = CELL.pylon; text(x, "出", a + w / 2, b + 170, 72, "#e9c63a", 120, 700); text(x, "口", a + w / 2, b + 250, 72, "#e9c63a", 120, 700); text(x, "Exit", a + w / 2, b + 330, 44, "#e9c63a", 130, 600); x.fillStyle = "#e9c63a"; x.fillRect(a + 24, b + 116, w - 48, 6); x.beginPath(); x.moveTo(a + w / 2, b + 26); x.lineTo(a + w / 2 + 34, b + 66); x.lineTo(a + w / 2 + 12, b + 66); x.lineTo(a + w / 2 + 12, b + 100); x.lineTo(a + w / 2 - 12, b + 100); x.lineTo(a + w / 2 - 12, b + 66); x.lineTo(a + w / 2 - 34, b + 66); x.fill(); }
      if (!hsr) { const [a, b, w, h] = CELL.roof; for (let i = 0; i < 28; i++) { x.fillStyle = i % 2 ? "#5f655f" : "#747a73"; x.fillRect(a + i * w / 28, b, w / 28 + 1, h); } }
      x.fillStyle = "#fff"; x.fillRect(1004, 1004, 20, 20);
    });
  }
  // 清水混凝土：平滑的灰、淡淡的水痕、模板接縫與螺桿孔
  function concrete(x, [a, b, w, h], r, base = "#94908a", tile = false) {
    x.save(); x.beginPath(); x.rect(a, b, w, h); x.clip(); x.fillStyle = base; x.fillRect(a, b, w, h);
    for (let i = 0; i < 46; i++) { const X = a + r() * w, Y = b + r() * h, R = w * (.08 + r() * .3), g = x.createRadialGradient(X, Y, 0, X, Y, R), c = r() < .5 ? "0,0,0" : "255,250,240"; g.addColorStop(0, `rgba(${c},${.035 + r() * .05})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; for (const [u, v] of tile ? [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]] : [[0, 0]]) { x.setTransform(x.getTransform().translate(u, v)); x.fillRect(X - R, Y - R, 2 * R, 2 * R); x.setTransform(x.getTransform().translate(-u, -v)); } }
    for (let i = 0; i < 1500; i++) { x.fillStyle = r() < .5 ? "#0000000b" : "#ffffff0d"; x.fillRect(a + r() * w, b + r() * h, 1 + r() * 2, 1 + r() * 2); }
    x.fillStyle = "#0000002b"; x.fillRect(a, b + h * .5, w, 1.6); x.fillStyle = "#ffffff16"; x.fillRect(a, b + h * .5 + 1.6, w, 1.4);
    for (const u of [.18, .82]) for (const v of [.14, .38, .64, .88]) { x.fillStyle = "#3a383580"; x.beginPath(); x.arc(a + w * u, b + h * v, 2.6, 0, 7); x.fill(); }
    for (let i = 0; i < 5; i++) { x.fillStyle = "#4a443a12"; x.fillRect(a + r() * w, b, 5 + r() * 16, h * (.2 + r() * .5)); }
    x.restore();
  }
  // 碎石道床，1.6 公尺循環
  const BALLAST = (x, w) => { const r = dice("ballast"); x.fillStyle = "#2b2a28"; x.fillRect(0, 0, w, w); for (let i = 0; i < 1500; i++) { const v = 62 + r() * 86, X = r() * w, Y = r() * w, R = 2.4 + r() * 3.4, a0 = r() * 6; for (const [u, q] of [[0, 0], [w, 0], [0, w], [-w, 0], [0, -w]]) { if (X + u < -8 || X + u > w + 8 || Y + q < -8 || Y + q > w + 8) continue; x.fillStyle = `rgb(${v},${v - 3},${v - 9})`; x.beginPath(); for (let k = 0; k < 5; k++) { const b = a0 + k * 1.257, l = R * (.75 + .25 * Math.sin(k * 7 + i)); x[k ? "lineTo" : "moveTo"](X + u + Math.cos(b) * l, Y + q + Math.sin(b) * l * .8); } x.fill(); } } };

  // ───────────────────────── 材質 ─────────────────────────
  // 地下站自己亮自己的，照明直接畫在顏色裡；霧淡一點，遠處的月台才看得到。
  function basic(map, o = {}) {
    const m = new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide, ...o });
    if (m.fog) m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace("#include <fog_fragment>", "#ifdef USE_FOG\n#ifdef FOG_EXP2\nfloat st6=fogDensity*vFogDepth*.42;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-st6*st6));\n#else\ngl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,smoothstep(fogNear,fogFar,vFogDepth));\n#endif\n#endif"); };
    m.customProgramCacheKey = () => "st6-basic"; return m;
  }

  const lambert = map => new T.MeshLambertMaterial({ map, vertexColors: true, side: T.DoubleSide });
  const plain = map => new T.MeshBasicMaterial({ map, vertexColors: true, side: T.DoubleSide });
  const cloth = () => new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x121519 });
  const under = () => new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  // 場景一準備好就先把上面每一種交給瀏覽器先編，各留一份在手上：開進站、換下一段時才不會為了編譯停住。
  let kept = null; const warm = new WeakSet();
  function brew(sc) {
    const { renderer: r, camera } = window.lean90, was = r.getRenderTarget();
    if (!kept) {
      const shape = n => { const g = new T.BufferGeometry(); for (const [k, w] of [["position", 3], ["normal", 3], ["uv", 2], ["color", n]]) g.setAttribute(k, new T.Float32BufferAttribute(new Float32Array(3 * w), w)); return g; };
      const map = new T.DataTexture(new Uint8Array(4), 1, 1), g = shape(3); kept = new T.Group(); kept.target = new T.WebGLRenderTarget(1, 1);
      for (const m of [basic(map), basic(map, { fog: false }), lambert(map), plain(map), cloth()]) kept.add(new T.Mesh(g, m)); kept.add(new T.Mesh(shape(4), under()));
    }
    warm.add(sc); if (window.ready90) return void ready90.wait(kept, { scene: sc }); r.setRenderTarget(kept.target); try { r.compile(kept, camera, sc); } finally { r.setRenderTarget(was); }
  }

  // ───────────────────────── 月台的座標 ─────────────────────────
  function lineOf(t, e) {
    const side = e.side, memo = new Map(), at = s => { let r = memo.get(s); if (!r) { const q = t.style.crossSection(s); memo.set(s, r = { s, x: q.x, y: q.y, z: q.z, c: q.cs, n: q.sn }); } return r; };
    return { side, at, h: e.h, floors: [], solids: [], P: (r, J, K) => [r.x + side * r.c * J, r.y + K, r.z - side * r.n * J], Q: (r, l, J, K) => [r.x + side * r.c * J - r.n * l, r.y + K, r.z - side * r.n * J - r.c * l] };
  }
  // 原本的鋪面每公尺一列，寬度會跟著隔壁股道收窄；照它量，新的地面才會剛好貼齊。
  function widths(g, d) {
    const p = g.attributes.position, u = g.attributes.uv; let n = 1; while (2 * n < p.count && u.getX(2 * n) > u.getX(2 * n - 2)) n++;
    const last = p.count - 2 * n, out = []; for (let i = 0; i < n; i++) { const a = 2 * i, b = last + 2 * i + 1; out.push([u.getX(a) * 3, Math.hypot(p.getX(b) - p.getX(a), p.getZ(b) - p.getZ(a))]); } return out;
  }
  // 兩側有沒有別的股道：opp 是對側緊鄰的、far 是對側更遠的、isl 是同一座島式月台另一面的。回傳都是離本股的距離。
  function around(t, e, r) {
    const q = t.style.crossSection(r.s), o = {};
    for (const b of t.style.neighbors(r.s, q)) { if (Math.abs(b.y - q.y) > 1.6) continue; const J = b.delta * e.side; if (J < -3.6 && J > -9) o.opp = Math.max(o.opp ?? -99, J); else if (J <= -9 && J > -30) o.far = Math.max(o.far ?? -99, J); else if (J > e.d + 4.5 && J < 30) o.isl = Math.min(o.isl ?? 99, J); }
    return o;
  }
  // 每列的值補齊再抹平，避免隔壁股道的資料一有一無時牆面跳動。hug 是抹平後不准比量到的股道更靠近的方向
  function smooth(rows, key, fall, hug) {
    const v = rows.map(r => r[key]), raw = v.slice(); if (v.every(x => x == null)) { for (const r of rows) r[key] = fall; return false; }
    for (let i = 0; i < v.length; i++) if (v[i] == null) { let a = i, b = i; while (a >= 0 && v[a] == null) a--; while (b < v.length && v[b] == null) b++; v[i] = a < 0 ? v[b] : b >= v.length ? v[a] : mix(v[a], v[b], (i - a) / (b - a)); }
    for (let k = 0; k < 2; k++) for (let i = 1; i < v.length - 1; i++) v[i] = (v[i - 1] + 2 * v[i] + v[i + 1]) / 4;
    rows.forEach((r, i) => { r[key] = hug ? hug(v[i], ...raw.slice(Math.max(0, i - 1), i + 2).filter(x => x != null)) : v[i]; }); return true;
  }
  // 兩股之間真的空著、前後接得起來的最長一段；股道靠攏或換股的地方斷開
  function stretch(rows) {
    let from = -1, last = -1, best = [0, 0]; const close = () => { if (from >= 0 && last + 1 - from > best[1] - best[0]) best = [from, last + 1]; };
    rows.forEach((r, i) => { if (r.a == null) return; const p = rows[last]; if (from < 0 || i - last > 3 || Math.min(p.a, r.a) - Math.max(p.b, r.b) < 5.5) { close(); from = i; } last = i; }); close(); return rows.slice(...best);
  }

  // ───────────────────────── 收起原本的面 ─────────────────────────
  // 每個動作都登記還原方式，拆掉時倒著做回去。
  const same = (g, i, hex) => { const q = rgb(hex); return Math.abs(g.getX(i) - q[0]) + Math.abs(g.getY(i) - q[1]) + Math.abs(g.getZ(i) - q[2]) < .004; };
  function strips(job, mesh, find, rule) {
    const g = mesh.geometry, u = g.attributes.uv, c = g.attributes.color, old = c.array.slice(), idx = g.index, dead = new Uint8Array(u.count);
    for (let a = 0, i = 2; i <= u.count; i += 2) {
      if (i < u.count && u.getX(i) > u.getX(i - 2) && c.getX(i) === c.getX(a) && c.getZ(i) === c.getZ(a)) continue;
      const n = (i - a) / 2, act = rule(hex => same(c, a, hex), n, n < 3 ? () => { const v = mesh.geometry.attributes.position, m = mesh.matrixWorld.elements, A = find(v.getX(a) + m[12], v.getY(a) + m[13], v.getZ(a) + m[14]), B = find(v.getX(a + 1) + m[12], v.getY(a + 1) + m[13], v.getZ(a + 1) + m[14]); return Math.max(A[1], B[1]); } : null);
      if (act === "hide") dead.fill(1, a, i); else if (act) for (let j = a; j < i; j++) { const q = typeof act === "number" ? [c.getX(j) * act, c.getY(j) * act, c.getZ(j) * act] : act; c.setXYZ(j, ...q); }
      a = i;
    }
    const keep = []; for (let i = 0; i < idx.count; i += 3) { const v = idx.getX(i); if (!dead[v]) keep.push(v, idx.getX(i + 1), idx.getX(i + 2)); }
    g.setIndex(keep); c.needsUpdate = true; job.undo.push(() => { g.setIndex(idx); c.array.set(old); c.needsUpdate = true; });
  }
  function sift(job, mesh, find, rule) {
    const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), k = new T.Vector3(), old = mesh.instanceMatrix.array.slice(), gone = new T.Matrix4().makeScale(0, 0, 0); let n = 0;
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); m.decompose(p, q, k); const [s, J, K] = find(p.x, p.y, p.z); if (rule(s, J, K, k)) { mesh.setMatrixAt(i, gone); n++; } }
    if (n) { mesh.instanceMatrix.needsUpdate = true; job.undo.push(() => { mesh.instanceMatrix.array.set(old); mesh.instanceMatrix.needsUpdate = true; }); } return n;
  }
  function veil(job, mesh) { if (!mesh) return; const v = mesh.visible; mesh.visible = false; job.undo.push(() => { mesh.visible = v; }); }
  // 地景是一塊一塊晚載入的：每載進一塊，就把落在月台與股道範圍裡的圍籬、樹收掉。
  function uproot(job, rows, [J0, J1], [K0, K1]) {
    const { line } = job, a = rows[0], b = rows.at(-1), L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, find = finder(rows, line.side), seen = new WeakSet(), sp = new T.Sphere(), mid = new T.Vector3((a.x + b.x) / 2, a.y, (a.z + b.z) / 2), wide = Math.max(Math.abs(J0), Math.abs(J1)) + 12; let tick = 0;
    job.late = () => {
      if (tick++ % 20) return; let done = 0;
      for (const box of job.sc.children) if (/^E\d+_N\d+$/.test(box.children[0]?.name)) for (const tile of box.children) for (const m of tile.children) {
        if (!m.isMesh || seen.has(m) || m.name === "ground" || done > 1) continue; const cut = globalThis.lean90?.cuts?.find(r => r.o === m); if (cut && !cut.src) continue; seen.add(m); const g = m.geometry; if (!g?.index || m.isInstancedMesh) continue; m.updateWorldMatrix(true, false); if (!g.boundingSphere) g.computeBoundingSphere(); sp.copy(g.boundingSphere).applyMatrix4(m.matrixWorld); if (sp.center.distanceTo(mid) > sp.radius + L / 2 + 20) continue;
        const v = g.attributes.position, e = m.matrixWorld.elements, hit = new Uint8Array(v.count); let n = 0;
        for (let i = 0; i < v.count; i++) { const x = v.getX(i) + e[12], y = v.getY(i) + e[13], z = v.getZ(i) + e[14], q = (x - a.x) * ux + (z - a.z) * uz, w = (x - a.x) * uz - (z - a.z) * ux; if (q < -1 || q > L + 1 || Math.abs(w) > wide) continue; const [, J, K] = find(x, y, z); if (J > J0 && J < J1 && K > K0 && K < K1) { hit[i] = 1; n++; } }
        done++; if (!n) continue;
        // 樹林只畫看得到的那幾段，索引每隔一陣子就從底稿重抄一次：要收的三角形在底稿裡壓扁，長度不變
        if (cut) { const src = cut.src, was = src.slice(); for (let i = 0; i < src.length; i += 3) if (hit[src[i]] && hit[src[i + 1]] && hit[src[i + 2]]) src[i + 1] = src[i + 2] = src[i]; cut.at = null; job.undo.push(() => { src.set(was); cut.at = null; }); continue; }
        const old = g.index, keep = []; for (let i = 0; i < old.count; i += 3) { const p = old.getX(i), q = old.getX(i + 1), r = old.getX(i + 2); if (!(hit[p] && hit[q] && hit[r])) keep.push(p, q, r); }
        g.setIndex(keep); job.undo.push(() => { g.setIndex(old); });
      }
    };
  }
  // 月台上已經有的柱子、椅子：給 [里程, J] 就知道站不站得下
  function solid(job, mesh, h) {
    const find = finder(job.rows, job.line.side), a = mesh.instanceMatrix.array, out = [];
    for (let i = 0; i < mesh.count; i++) { const k = i * 16, [s, J, K] = find(a[k + 12], a[k + 13], a[k + 14]), H = Math.hypot(a[k + 4], a[k + 5], a[k + 6]) / 2; if (K + H < h + .1 || K - H > h + 1.7 || H < .02) continue; out.push([s, J, Math.hypot(a[k + 8], a[k + 9], a[k + 10]) / 2, Math.hypot(a[k], a[k + 1], a[k + 2]) / 2]); }
    return (s, J, m = .34) => !out.some(q => Math.abs(q[0] - s) < q[2] + m && Math.abs(q[1] - J) < q[3] + m);
  }
  // 世界座標換回 [里程, J, K]
  const finder = (rows, side) => (x, y, z) => { let b = rows[0], m = 1 / 0; for (const r of rows) { const l = (r.x - x) ** 2 + (r.z - z) ** 2; if (l < m) { m = l; b = r; } } const X = x - b.x, Z = z - b.z; return [b.s - X * b.n - Z * b.c, side * (X * b.c - Z * b.n), y - b.y]; };

  // ───────────────────────── 候車的人 ─────────────────────────
  // 沿月台分散站著的人，姿勢固定、整批併成一塊，不佔每格的運算。靠車門那一段原本就有會動的候車旅客，留給他們。
  const pool = [], NEED = FINE ? 16 : LOW ? 7 : 11;
  function cast(n) {
    while (pool.length < n && window.RailCrowd135?.elevatedCast) { const g = window.RailCrowd135.elevatedCast(T, pool.length, true, "st6").geometry, a = g.attributes; pool.push({ P: a.position.array.slice(), N: a.normal.array.slice(), C: a.color.array.slice(), I: Array.from(g.index.array) }); g.dispose(); }
    return pool.length;
  }
  // spots：[里程, J, K, 轉角]，轉角 0 是面向軌道，π 是背向
  function crowd(job, spots, seed, add = m => job.add(m), fits = null) {
    if (SEAT(job)) return; // 月台視角的人另外放
    // 上下車的人怎麼走要等人物那支排好才知道；還沒排好就晚一點再放人，最多等三百格
    if (!paths(job) && job.hold !== 0) { job.hold ??= 300; job.crowd = () => crowd(job, spots, seed, add, fits); return; }
    // 背後備車時，月台跟人分兩格放
    if (globalThis.calm90?.on && !job.eased) { job.eased = true; job.hold ??= 300; job.crowd = () => crowd(job, spots, seed, add, fits); return; }
    spots = spread(job, spots, fits); if (!spots.length || !cast(NEED)) return;
    const { line } = job, u = line.side, P = [], N = [], C = [], I = [], sP = [], sC = [], sI = [], r0 = Math.floor(dice(seed)() * pool.length);
    spots.forEach(([s, J, K, a], k) => {
      const q = pool[(r0 + k * 5) % pool.length], r = line.at(s), o = line.P(r, J, K), ca = Math.cos(a), sa = Math.sin(a), f = [-ca * u * r.c - sa * r.n, ca * u * r.n - sa * r.c], x = [f[1], -f[0]], base = P.length / 3;
      for (let i = 0; i < q.P.length; i += 3) { const X = q.P[i], Z = q.P[i + 2], nx = q.N[i], nz = q.N[i + 2]; P.push(o[0] + x[0] * X + f[0] * Z, o[1] + q.P[i + 1], o[2] + x[1] * X + f[1] * Z); N.push(x[0] * nx + f[0] * nz, q.N[i + 1], x[1] * nx + f[1] * nz); C.push(q.C[i], q.C[i + 1], q.C[i + 2]); }
      for (const i of q.I) I.push(base + i);
      const b = sP.length / 3; sP.push(o[0], o[1] + .012, o[2]); sC.push(0, 0, 0, .46);
      for (let i = 0; i < 10; i++) { const w = i * Math.PI / 5; sP.push(o[0] + Math.cos(w) * .4, o[1] + .012, o[2] + Math.sin(w) * .4); sC.push(0, 0, 0, 0); sI.push(b, b + 1 + (i + 1) % 10, b + 1 + i); }
    });
    const mesh = (P, N, C, n, I, mat, name) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); if (N) g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); g.setAttribute("color", new T.Float32BufferAttribute(C, n)); g.setIndex(I); const m = new T.Mesh(g, mat); m.name = name; add(m); return m; };
    const m = mesh(P, N, C, 3, I, cloth(), "platform-st6-people"); m.receiveShadow = true;
    const b = mesh(sP, null, sC, 4, sI, under(), "platform-st6-feet"); b.renderOrder = 1;
    job.info = { ...job.info, people: spots.length };
  }
  // 這個位置站不站得下：腳下前後左右四十公分都要踩在月台上，也不能碰到柱子、椅子、樓梯間
  function stands(line, s, J, m = .42, deck = line.deck) {
    const at = (q, r) => typeof q === "function" ? q(r) : q, on = (x, j) => deck?.(x, j) || line.floors.some(([rows, a, b]) => {
      let i = 0, k = rows.length - 1; if (k < 1 || x < rows[0].s || x > rows[k].s) return false;
      while (k - i > 1) { const c = (i + k) >> 1; if (rows[c].s > x) k = c; else i = c; }
      const A = at(a, rows[i]), B = at(b, rows[i]), C = at(a, rows[k]), D = at(b, rows[k]); if (!A || !B || !C || !D) return false;
      const w = clamp((x - rows[i].s) / (rows[k].s - rows[i].s || 1)), p = mix(A[0], C[0], w), q = mix(B[0], D[0], w); return j > Math.min(p, q) - .01 && j < Math.max(p, q) + .01;
    });
    return [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([x, j]) => on(s + x, J + j)) && !line.solids.some(q => Math.abs(q[0] - s) < q[2] + .36 && Math.abs(q[1] - J) < q[3] + .36);
  }
  // 一個一個排進去：站不下、離別人不到八十公分、或擋到上下車的人要走的路，就在旁邊找位置，找不到就不站
  const AROUND = [[0, 0], [0, .5], [0, -.5], [.9, 0], [-.9, 0], [0, 1], [0, -1], [1.7, .4], [-1.7, -.4], [0, 1.6], [2.6, .2], [-2.6, .2], [0, 2.4], [0, 3.2], [4.2, .2], [-4.2, .2], [6.4, 0], [-6.4, 0], [6.4, .6], [-6.4, .6]];
  // 圖包自己也在月台上擺了幾個候車的人（中捷、三鶯等），一人一塊三十個頂點的腳下影子，拿影子當位置
  function riders(job) {
    const out = [], { e, line } = job, rows = [], v = new T.Vector3(); let find;
    for (const w of job.g.children) if (w.name === "月台候車示意") for (const m of w.children) {
      if (!m.material?.isMeshBasicMaterial) continue; if (!find) { for (let s = e.s - (e.cap || 60) - 30; s <= e.s + (e.cap || 60) + 30; s += 2) rows.push(line.at(s)); find = finder(rows, e.side); }
      const p = m.geometry.attributes.position; m.updateWorldMatrix(true, false); for (let i = 0; i < p.count; i += 10) out.push(find(...v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)));
    }
    return out;
  }
  const paths = job => job.t.crowd135?.walk135?.(job.e === job.t.style.to);
  function spread(job, spots, fits) {
    const { e } = job;
    if (!fits) {
      const { line } = job, half = (e.cap || 60) + 30, rows = []; for (let s = e.s - half; s <= e.s + half; s += 2) rows.push(line.at(s));
      const kids = job.g.children.filter(m => m.isInstancedMesh && m.visible), kept = kids.map(m => solid({ ...job, rows }, m, line.h));
      // 平面車站自己這側的月台面是車站底座鋪的，不在 floors 裡，另外從底座的網格量出來
      const base = job.g.children.filter(m => m.isMesh && !m.isInstancedMesh && m.visible && /^rail-(slab|paving)$/.test(m.name)), it = taken(rows, e.side, e.d, line.h, base, kids); let k = it.next(); while (!k.done) k = it.next(); line.deck = k.value.on;
      // 自己這側要離月台邊一公尺以上；鐵軌另一側（對面月台）的邊在靠我們這頭，往這頭也要有地板
      fits = (s, J) => (J > e.d + 1.1 || J < e.d - 1.5 && stands(line, s, J + .7)) && stands(line, s, J) && kept.every(f => f(s, J));
    }
    const walk = (paths(job) || []).concat(job.wait || [], riders(job)), out = [], near = (L, s, J, m) => L.some(q => Math.hypot(q[0] - s, q[1] - J) < m);
    for (const [s, J, ...q] of spots) for (const [u, V] of AROUND) { const v = J < e.d ? -V : V; if (!near(out, s + u, J + v, .8) && !near(walk, s + u, J + v, .75) && fits(s + u, J + v)) { out.push([s + u, J + v, ...q]); break; } }
    job.info = { ...job.info, asked: spots.length, walk: walk.length }; return out;
  }
  // 三三兩兩：一組一到三人，組與組隔開；keep 決定那個位置能不能站
  function groups(r, s0, s1, n, J0, J1, K, face, keep) {
    const out = [], slot = (s1 - s0) / n; let i = 0;
    while (i < n) { const s = s0 + (i + .2 + r() * .6) * slot, m = r() < .5 ? 1 : r() < .75 ? 2 : 3, J = mix(J0(s), J1(s), r()); for (let k = 0; k < m; k++) { const q = [s + k * (.86 + r() * .35), J + (k ? (r() - .5) * .5 : 0), K, face + (m > 1 && r() < .5 ? (k ? -.9 : .9) : (r() - .5) * 1.1)]; if (keep(...q)) out.push(q); } i += m; }
    return out;
  }

  // ───────────────────────── 支線與小站 ─────────────────────────
  // 照各站實景畫的支線與小站。月台視角另有自己的布置，那邊不套；上車以後備的下一站間照常套。
  const SEAT = job => !!window.seatTrip?.(job.t);
  function branch(job, o) {
    const B = window.RideBranch, S = !SEAT(job) && B?.site(job.e.spec); if (!S) return null; if (S.keep) return "keep";
    const { t, e, g, line } = job, F = B.floors[S.floor || "cement"], floorMap = sheet("halt-" + S.floor, 384, 512, B.pave(F, dice), true);
    const made = B.build(job, S, { ...o, T, Kit, rgb, LOW, FINE, dice, nearest, lambert, plain, basic, floorMap, deckMap: () => sheet("deck-halt", 256, 256, DECK(["#ffffff", "#e6e8e6", "#c4c8c7"]), true), uproot: (rows, J) => uproot(job, rows, J, [e.h - 1.6, e.h + 5]) });
    if (!made) return null;
    if (made.none) { for (const m of g.children) if (!/st6/.test(m.name)) veil(job, m); return made; }   // 號誌站沒有月台：整座收起來
    const was = o.pave.material; o.pave.material = Object.assign(was.clone(), { map: floorMap }); const mat = o.pave.material; job.undo.push(() => { o.pave.material = was; mat.dispose(); });
    for (const m of g.children) if (m !== o.pave && m !== o.slab && (m.isInstancedMesh || /^rail-(frames|names|lights)$/.test(m.name)) && !/st6/.test(m.name)) veil(job, m);
    // 月台底座留著，高過月台面的屋頂與欄杆收掉
    if (o.slab) { const find = finder(o.rows, line.side), G = o.slab.geometry, P = G.attributes.position, was = G.index, M = o.slab.matrixWorld, v = new T.Vector3(), high = new Uint8Array(P.count), keep = []; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); high[i] = find(v.x, v.y, v.z)[2] > e.h + .06; } for (let i = 0; i < was.count; i += 3) { const q = [0, 1, 2].map(k => was.getX(i + k)); if (!q.some(k => high[k])) keep.push(...q); } G.setIndex(keep); job.undo.push(() => G.setIndex(was)); }
    job.halt = made; return made;
  }

  // ───────────────────────── 台鐵地下站 ─────────────────────────
  // 實站的樣子：軌道上方全暗，兩股道之間一排方形混凝土大柱，對面月台整條亮著；本側月台的天花板比軌道上方低，
  // 沿月台邊一長排日光燈，地上是灰色溝槽導盲帶嵌紅色警示燈。
  const DARK = 0x17181a, GLOW = 1.35, UP = 0xf0eadb;
  function lampRow(kit, light, rows, J0, K, a, b, out) {
    // 一節一節的燈管；輕量畫質畫成整條
    const [s0, s1] = [rows[0].s + .4, rows.at(-1).s - .4], tube = rgb(0xfffdf6, GLOW), base = rgb(0xdedfda, .5);
    kit.band(rows, r => [J0(r) + a - .05, K + .012], r => [J0(r) + b + .05, K + .012], base);
    const two = [[a, a + (b - a) * .46], [b - (b - a) * .46, b]];
    if (LOW) for (const [p, q] of two) light.band(rows, r => [J0(r) + p, K], r => [J0(r) + q, K], tube);
    else for (let s = s0; s + 1.22 <= s1; s += 1.3) { const r = kit.line.at(s + .61), j = J0(nearest(rows, s)); for (const [p, q] of two) light.face(kit.line.Q(r, -.61, j + p, K), kit.line.Q(r, .61, j + p, K), kit.line.Q(r, .61, j + q, K), kit.line.Q(r, -.61, j + q, K), tube); }
    if (out != null) light.band(rows, r => [J0(r) + out, K], r => [J0(r) + out, K + .075], tube);
  }
  const nearest = (rows, s) => rows[Math.round(clamp((s - rows[0].s) / (rows.at(-1).s - rows[0].s)) * (rows.length - 1))];
  const grid = (s0, s1, step, from, f) => { for (let s = from - Math.floor((from - s0) / step) * step; s <= s1; s += step) if (s >= s0) f(s); };
  // 對側股道出了月台還有一段隧道，越遠越黑，盡頭才不會是一面牆
  function beyond(b, rows) {
    const L = 34, out = []; for (const [r, e] of [[rows[0], -1], [rows.at(-1), 1]]) { const q = []; for (let i = 0; i <= 5; i++) q.push({ ...b.kit.line.at(r.s + e * L * i / 5), opp: r.opp, back: r.back, dim: (1 - i / 5) ** 1.6 }); out.push(e < 0 ? q.reverse() : q); } return out;
  }
  // 對側：軌道、月台、牆與柱
  function across(b, rows, o) {
    const { kit, tile, floor, ceil, light, bed, h, yC, F, spec } = b, [s0, s1] = [rows[0].s, rows.at(-1).s], X1 = r => r.opp, X2 = r => r.opp - 1.78, X3 = r => r.back;
    const uvB = (r, i, J) => [r.s / 1.6, J / 1.6], EX = beyond(b, rows);
    for (const q of [rows, ...EX]) { const k = r => r.dim ?? 1; bed.band(q, r => [q === rows ? -3.08 : X1(r) + 2.1, -.45], r => [X1(r), -.45], r => rgb(0xffffff, .8 * k(r)), r => rgb(0xffffff, .5 * k(r)), uvB); bed.band(q, r => [X1(r), -.45], r => [q === rows ? X2(r) : X1(r) - 2.1, -.45], r => rgb(0xffffff, .5 * k(r)), r => rgb(0xffffff, .62 * k(r)), uvB); }
    for (const R of [rows, ...EX]) for (const q of [-.57, .57]) { const k = r => r.dim ?? 1; kit.band(R, r => [X1(r) + q - .036, -.22], r => [X1(r) + q + .036, -.22], r => rgb(0xc9ccce, .74 * k(r))); kit.band(R, r => [X1(r) + q + .036, -.22], r => [X1(r) + q + .036, -.4], r => rgb(0x4c3d34, .5 * k(r))); }
    for (const R of EX) { const c = [r => rgb(0x6d6b66, .62 * r.dim), r => rgb(0x6d6b66, .4 * r.dim)]; for (const q of [-2.1, 2.1]) kit.band(R, r => [X1(r) + q, -.45], r => [X1(r) + q, 4.9], ...c); kit.band(R, r => [X1(r) - 2.1, 4.9], r => [X1(r) + 2.1, 4.9], c[1]); }
    kit.band(rows, r => [X2(r), -.45], r => [X2(r), h - .3], rgb(0x3a3733, .4), rgb(0x3a3733, .62)); kit.band(rows, r => [X2(r), h - .3], r => [X2(r), h], rgb(0xb8b5ab, .7), rgb(0xe9e6da, .92));
    floor.band(rows, r => [X2(r), h], r => [X3(r), h], rgb(0xffffff), rgb(0xf4f1e6, .86), (r, i, J) => [r.s / 3.2, 1 - Math.abs(J - X2(r)) / 8]);
    ceil.band(rows, r => [X2(r) + .3, yC], r => [X3(r), yC], rgb(UP, .9), rgb(UP, .72), (r, i, J) => [r.s / 2.4, J / 2.4]);
    kit.band(rows, r => [X2(r) + .3, yC - .02], r => [X2(r) + .3, yC + .7], rgb(0x8b8a84, .62), rgb(DARK, .5));
    lampRow(kit, light, rows, X2, yC - .05, -.42, 0, .29);
    // 後牆：島式月台中間是一段一段的樓梯間，中間看得穿；側式月台是整面牆
    const seg = o.open ? [16, 26] : [1e3, 1e3], tileUV = (r, i, J, K) => [r.s / 1.2, K / 1.2];
    const part = rows.map(r => !o.open || (r.s - s0 + 6) % seg[1] < seg[0]);
        tile.band(rows.map((r, i) => part[i] ? r : { ...r, skip: 1 }), r => r.skip ? null : [X3(r), h], r => r.skip ? null : [X3(r), yC], rgb(0xfffdf4, .82), rgb(0xfffdf4, .97), tileUV);
    kit.band(rows, r => [X3(r) - (o.open ? 6 : .02), yC], r => [X3(r) - (o.open ? 6 : .02), F], rgb(DARK, .7), rgb(DARK, .5));
    if (o.open) { kit.band(rows, r => [X3(r), h], r => [X3(r) - 3.4, h], rgb(0xbdb9ae, .72), rgb(0xbdb9ae, .5)); kit.band(rows, r => [X3(r) - 6, -.45], r => [X3(r) - 6, yC], rgb(DARK, .8), rgb(DARK, .9)); ceil.band(rows, r => [X3(r), yC], r => [X3(r) - 3.4, yC], rgb(UP, .7), rgb(UP, .6), (r, i, J) => [r.s / 2.4, J / 2.4]); }
    grid(s0 + 3, s1 - 3, 8, b.col + 4, s => { const r = nearest(rows, s); tile.box(s, X2(r) - 2.3, (h + yC) / 2, [.8, yC - h, .8], 0xfffdf4, [.94, .7, null, null, .84], .86, (n, w, H) => [[0, 0], [w / 1.2, 0], [w / 1.2, H / 1.2], [0, H / 1.2]]); if (!LOW) kit.card(s, X2(r) - 1.88, h + 1.95, .62, .32, cell("plate"), 1, .95); });
    const r0 = dice(spec.code + "opp"); let i = 0;
    grid(s0 + 6, s1 - 6, 6.4, e0(b), s => { const r = nearest(rows, s), j = X3(r) + .05, on = !o.open || part[rows.indexOf(r)]; if (!on) return; const k = i++ % 4; if (k === 0) { kit.box(s, j, h + 1.95, [2.9, 1.16, .07], 0x9a9d9b, [.8, null, .8, .6, .6]); kit.card(s, j + .045, h + 1.95, 2.72, 1.06, cell("name"), 1, 1); } else if (k === 2) { hang(b, s, X2(r) - 1.5, h, yC); kit.box(s, j, h + 1.5, [2, 1.3, .1], 0x6f7473, [.7, null, .7, .6, .6]); light.card(s, j + .06, h + 1.5, 1.86, 1.14, cell(r0() < .5 ? "ad0" : "ad1"), 1, 1); } else if (k === 3) kit.card(s, j + .01, h + 1.05, 1.15, 2.1, cell("door"), 1, .92); else kit.card(s, j + .03, h + 2.35, 1.9, .7, cell("wall"), 1, 1); });
  }
  // 吊著的跑馬燈與底下的長椅
  function hang({ kit, light }, s, J, h, yC) {
    for (const x of [-.7, .7]) kit.box(s + x, J - .5, (h + 2.75 + yC) / 2, [.05, yC - h - 2.75, .05], 0x4b5052, LIT);
    kit.box(s, J - .5, h + 2.5, [1.9, .5, .16], 0x23282b, [.9, .7, 1, .6, .8]); light.card(s, J - .41, h + 2.5, 1.78, .42, cell("led"), 1, 1.1);
    kit.box(s + 3.4, J - 1.7, h + .43, [2.5, .07, .46], 0x4a3f3a, [.9, .6, 1, .4, .7]); for (const x of [-1, 0, 1]) kit.box(s + 3.4 + x, J - 1.7, h + .2, [.06, .4, .4], 0x35393b, LIT); kit.box(s + 3.4, J - 1.93, h + .72, [2.5, .42, .05], 0x4a3f3a, [.86, .6, .9, .4, .7]);
  }
  const e0 = b => b.col + 2;
  // 台鐵大站不只一組對向月台。逐列用軌道法線切實際月台多邊形，
  // 再以現場景的股道和已鋪好的月台留淨空。帶狀圖徵只有中心線，兩側寬度
  // 受相鄰股道限制。資料只收台鐵自己的樓層，不把高鐵共構的月台投上來。
  function otherTraDecks(job, rows, underground = false) {
    const {t, e, line} = job, code = e.spec.code, platforms = t.stationDecks?.[code];
    if (!platforms) return;
    const h = e.h, tile = new Kit(line), wall = new Kit(line), roof = new Kit(line);
    // 車埕 1559038154 比停車的島式月台往水里多伸出約 39 m。用實際股道
    // 投影兩塊多邊形，取樣範圍要涵蓋兩座，不能被較短的主月台截斷。
    if (code === "3436") {
      const home = e === t.style.to ? t.length : 0;
      rows = Array.from({length:161}, (_, i) => ({...line.at(home + i - 80), w:e.w}));
    }
    const sample = rows.map(r => {
      const q = t.style.crossSection(r.s), [E, N] = t.position(r.s);
      const rails = [0, ...t.style.neighbors(r.s, q).filter(v => Math.abs(v.y-q.y) < 2 && (v.type.gauge ?? 1067) === 1067).map(v => v.delta), ...(t.yardSpans1221?.(r.s, q) ?? [])];
      const used = [[e.d, e.d + r.w]];
      for (const [p,a,b] of line.floors) {
        if (!p.length || r.s < p[0].s || r.s > p.at(-1).s) continue;
        const o = nearest(p, r.s), A = typeof a === "function" ? a(o) : a, B = typeof b === "function" ? b(o) : b;
        if (A && B && Math.abs(A[1] - h) < .15) used.push([Math.min(A[0],B[0]), Math.max(A[0],B[0])]);
      }
      return {r, E, N, used, rails:rails.map(d=>d*e.side)};
    });
    const cut = (p, {r,E,N}) => {
      const hit = [];
      let last, d;
      for (let i=2; i<p.length+(p[1]?2:0); i+=2) {
        const k = i < p.length ? i : 2, x=p[k]/100-E, y=p[k+1]/100-N;
        const u=y*r.c-x*r.n, v=(x*r.c+y*r.n)*e.side;
        if (last!==undefined && (last<0)!==(u<0)) hit.push(d+(v-d)*last/(last-u));
        last=u; d=v;
      }
      if (!hit.length) return null;
      if (!p[1]) return [hit[0]-2.4,hit[0]+2.4];
      return hit.length>1 ? [Math.min(...hit),Math.max(...hit)] : null;
    };
    // 站心附近的橫距辨識本車月台，避免站模與底圖些微錯位時又補一座。
    const rank = platforms.map(p => {
      const distances = sample.flatMap(q => {
        const a = cut(p,q);
        return a && Math.abs(q.r.s-e.s)<60 ? [Math.abs((a[0]+a[1]-q.r.w)/2-e.d)] : [];
      }).sort((a,b)=>a-b);
      return [p,distances[distances.length>>1]??Infinity];
    }).sort((a,b)=>a[1]-b[1]);
    const draw = strip => {
      if (strip.length < 3 || strip.at(-1).s-strip[0].s < 15) return;
      const middle = r => (r.l+r.u)/2, A = r=>[r.l,h], B=r=>[r.u,h], M=r=>[middle(r), h], white=rgb(0xffffff);
      for (const [a,b,k,sign] of [[A,M,"l",1],[M,B,"u",-1]]) {
        tile.band(strip,a,b,white,white,(r,i,x)=>[r.s/3.2,1-(x-r[k])*sign/8]);
        wall.band(strip,r=>[r[k],-.55],r=>[r[k],h-.24],rgb(0x625f5a),rgb(0x938f87));
        wall.band(strip,r=>[r[k],h-.24],r=>[r[k],h],rgb(0xcac4b7));
      }
      for (const r of [strip[0], strip.at(-1)]) wall.face(line.P(r,r.l,-.55),line.P(r,r.u,-.55),line.P(r,r.u,h),line.P(r,r.l,h),rgb(0x837e76));
      const R = strip.filter(r=>Math.abs(r.s-e.s)<88 && r.u-r.l>2.5);
      if (R.length<4) return;
      const top=h+3.4;
      roof.band(R,r=>[r.l+.2,top],r=>[r.u-.2,top],white,white,(r,i,x)=>[r.s/3,x/3]);
      for (const k of ["l","u"]) {
        const x = r=>r[k]+(k==="l"?.2:-.2);
        wall.band(R,r=>[x(r),top-.09],r=>[x(r),top+.14],rgb(underground?0xd1cec3:0x33597b));
      }
      grid(R[0].s+1,R.at(-1).s-1,10,e.s,s=>wall.box(s,middle(nearest(R,s)),h+1.7,[.24,3.4,.24],0xaeb7ba,LIT));
    };
    for (const [p] of rank.slice(1)) {
      // 樹林第三月台是外側長條，圖資中段只有約 1.2 m，不能沿用一般島式的最小寬度。
      const minWidth = p[0] === 235771914 ? .95 : 1.25;
      let strip = [];
      for (const q of sample) {
        const range=cut(p,q);
        if (!range) { draw(strip); strip=[]; continue; }
        let [l,u]=range;
        const m=(l+u)/2;
        for (const d of q.rails) {
          if (d<m) l=Math.max(l,d+1.78);
          else u=Math.min(u,d-1.78);
        }
        for (const [a,b] of q.used) {
          // 圖資涵蓋原有月台的背緣時直接銜接，不能留溝另畫一條。
          if (a<m && b>m) {l=u;break;}
          if (b<=m) l=Math.max(l,b);
          else if (a>=m) u=Math.min(u,a);
        }
        if (u-l<minWidth || Math.abs(m)>60 || strip.length && Math.abs((strip.at(-1).l+strip.at(-1).u-l-u)/2)>2.2) {
          draw(strip);strip=[];
        }
        if (u-l>=minWidth && Math.abs(m)<=60) strip.push({...q.r,l,u});
      }
      draw(strip);
    }
    const mat=underground?basic:lambert;
    for(const [k,map,name] of [[tile,()=>sheet("floor-tra",512,1024,FLOOR.tra,true),"floor"],[wall,()=>null,"edge"],[roof,()=>sheet("deck-tra",256,256,STEEL,true),"roof"]]){
      if(!k.I.length)continue;
      const mesh=k.mesh(mat(map()),"platform-st6-yard-"+name);
      mesh.receiveShadow=!underground; job.add(mesh);
    }
  }
  // 臺南兩座島式月台。由開門側重排股序，從待避股看去，另一座島和另外三股都在同一邊。
  // 軌道由站場鋪設，這裡只做月台與站殼，端部的四個通道均要留空。
  function otherIslands(b, line, j = 0) {
    const {rows,kit,floor,ceil,tile,light,h,F,yC,col} = b;
    const lo = r => r.others[j][0], hi = r => r.others[j][1], mid = r => (lo(r)+hi(r))/2;
    const surface = j => (r,i,x) => [r.s/3.2,1-Math.abs(x-j(r))/8];
    const white = rgb(0xffffff), edge = rgb(0x98948d,.87);
    floor.band(rows,r=>[lo(r),h],r=>[mid(r),h],white,white,surface(lo));
    floor.band(rows,r=>[mid(r),h],r=>[hi(r),h],white,white,surface(hi));
    ceil.band(rows,r=>[lo(r)-.3,yC],r=>[hi(r)+.3,yC],rgb(UP,.86));
    for (const j of [lo,hi]) {
      kit.band(rows,r=>[j(r),-.45],r=>[j(r),h],edge);
      lampRow(kit,light,rows,j,yC-.05,-.22,.22,null);
    }
    grid(rows[0].s+3,rows.at(-1).s-3,8,col,s=>{
      const r=nearest(rows,s), x=mid(r);
      if(hi(r)-lo(r)<2.2)return;
      tile.box(s,x,(yC+h)/2,[.8,yC-h,.8],0xfffdf4,[.88,.95,null,null,.9],.85);
      for (const d of [-1,1]) kit.card(s,x+.408*d,h+2.28,.65,.36,cell("plate"),d,.96);
    });
    for (const r of [rows[0],rows.at(-1)]) for (const [a,z] of [[b.spec.d??1.78,r.edge],[lo(r),hi(r)]]) {
      kit.face(line.P(r,a,-.45),line.P(r,z,-.45),line.P(r,z,h),line.P(r,a,h),edge);
    }
    if (j) return;
    kit.band(rows,r=>[r.low,F],r=>[r.high,F],rgb(DARK,.6));
    kit.band(rows,r=>[r.low,-.48],r=>[r.high,-.48],rgb(DARK,.6));
    for(const j of ['low','high']) kit.band(rows,r=>[r[j],-.48],r=>[r[j],F],rgb(DARK,.7));
  }

  // 站殼比隧道寬，兩頭要有一面牆把差的那圈補起來，不然從月台尾端看得到洞外的天。牆只開隧道那麼大，每一股都通得過。
  // 隧道每 2 公尺一段，站殼多半差一點才到，中間這截照站殼接過去。
  function headwalls({rows, kit, F}, line, t, side, widths) {
    const box = t.style.tunnel === "box", r = box ? 2.75 : 3, spring = box ? 6.5 : 4, tone = rgb(0x4a4a49, .62), deep = rgb(DARK, .7);
    for (const [q, ahead] of [[rows[0], -1], [rows.at(-1), 1]]) {
      const s = ahead * (Math.floor(ahead * q.s / 2 + .01) + 1) * 2; if (t.kind(s + ahead) !== 2) continue;
      const at = line.at(s), P = (j, k) => line.P(at, j, k), ds = widths(s).map(x => x * side), lo = Math.min(...ds) - r, hi = Math.max(...ds) + r, mid = (lo + hi) / 2, half = (hi - lo) / 2, low = Math.min(q.low, lo), high = Math.max(q.high, hi);
      // 站殼的一角接到牆面的一角；隧道比站殼寬幾十公分的站也要接得起來
      const link = (a, b, c, e) => kit.face(line.P(q, ...a), P(...b), P(...c), line.P(q, ...e), deep), L = q.low, H = q.high;
      link([L, F], [low, F], [high, F], [H, F]); link([L, -.48], [low, -.48], [high, -.48], [H, -.48]); link([L, -.48], [low, -.48], [low, F], [L, F]); link([H, -.48], [high, -.48], [high, F], [H, F]);
      kit.face(P(low, -.75), P(high, -.75), P(high, -.28), P(low, -.28), deep);
      if (lo - low > .01) kit.face(P(low, -.75), P(lo, -.75), P(lo, F), P(low, F), tone);
      if (high - hi > .01) kit.face(P(hi, -.75), P(high, -.75), P(high, F), P(hi, F), tone);
      const n = box ? 1 : LOW ? 12 : 24, top = box ? [[lo, spring], [hi, spring]] : Array.from({ length: n + 1 }, (_, i) => [mid - half * Math.cos(Math.PI * i / n), spring + r * Math.sin(Math.PI * i / n)]);
      for (let i = 0; i < n; i++) kit.face(P(...top[i]), P(...top[i + 1]), P(top[i + 1][0], F), P(top[i][0], F), tone);
    }
  }

  // 站場的通過線到站場盡頭、對向股到分孔的地方，都是鑽進自己的隧道。不開洞口的話鋼軌會直接插進牆裡。
  function branches(kit, line, t, side, yard, home) {
    const list = (t.forks1228 || []).filter(f => Math.abs(f.s - home) < t.length / 2);
    for (const [s, dir] of yard ? [[yard.start, -1], [yard.end, 1]] : []) {
      const u = s + 4 * dir, h = t.style.crossSection(u); if (t.kind(s) !== 2 || t.kind(u) !== 2) continue;
      const on = t.style.neighbors(u, h).filter(v => v.type.kind === 2).map(v => v.delta);
      for (const d of yard.widths(s)) if (Math.abs(d) > 2.5 && !on.some(x => Math.abs(x - d) < 1.5)) list.push({ s, d, dir });
    }
    const box = t.style.tunnel === "box", spring = box ? 6.3 : 3.9, n = 12, dark = rgb(0x0a0b0c);
    const known = t.mouths1228 ??= []; for (const m of list) if (!known.some(q => q.s === m.s && q.d === m.d)) known.push(m);
    for (const { s, d, dir } of list) {
      // 兩股很近的地方洞口收窄，不能蓋到本車和旁邊還要往前開的那幾股
      const u = s + 4 * dir, stay = [0, ...t.style.neighbors(u, t.style.crossSection(u)).filter(v => v.type.kind === 2 && !list.some(m => m.s === s && Math.abs(m.d - v.delta) < 1.5)).map(v => v.delta)];
      const room = way => Math.min(2.6, ...stay.map(x => (x - d) * way).filter(x => x > 0).map(x => x - 1.9)), lo = room(-1), hi = room(1);
      const at = line.at(s - .05 * dir), mid = d + (hi - lo) / 2, r = (hi + lo) / 2, P = (x, k) => line.P(at, (mid + x) * side, k);
      kit.face(P(-r, -.45), P(r, -.45), P(r, spring), P(-r, spring), dark);
      if (!box) for (let i = 0; i < n; i++) { const a = Math.PI * i / n, b = Math.PI * (i + 1) / n; kit.face(P(r * Math.cos(a), spring), P(r * Math.cos(a), spring + r * Math.sin(a)), P(r * Math.cos(b), spring + r * Math.sin(b)), P(r * Math.cos(b), spring), dark); }
    }
  }

  function underTra(job) {
    const { t, e, g, line } = job, spec = e.spec, d = e.d, h = e.h, F = 6.74, yC = h + 3.35, by = n => g.children.find(o => o.name === n), slab = by("rail-slab"), pave = by("rail-paving"), frames = by("rail-frames");
    if (!slab || !pave || !frames) return false;
    const W = widths(pave.geometry, d), step = LOW ? 8 : 4, rows = []; for (let i = 0; i < W.length; i += step) rows.push(i); if (rows.at(-1) !== W.length - 1) rows.push(W.length - 1);
    rows.forEach((i, k) => { const r = { ...line.at(W[i][0]), w: W[i][1] }; Object.assign(r, around(t, e, r)); rows[k] = r; });
    const yard = t.undergroundYards?.[spec.code];
    const tn = spec.code === "4220" && t.tainan;
    const multi = tn || yard;
    if (multi) for (const r of rows) {
      const axis = multi.widths(r.s).map(x=>x*e.side);
      const sorted = axis.slice().sort((a,b)=>a-b);
      // 兩股之間放島式月台，位於最外邊的單面月台向牆面延伸。
      const edges = ([a,b]) => {
        if (a<0 || b<0) {
          const k=Math.max(a,b), x=axis[k], sign = (k===0 ? -1 : 1) * e.side * (t.id.endsWith("-a") ? 1 : -1);
          return sign<0 ? [x-6.3,x-d] : [x+d,x+6.3];
        }
        return [Math.min(axis[a],axis[b])+d, Math.max(axis[a],axis[b])-d];
      };
      const decks=yard ? yard.decks.map(edges) : [[sorted[0]+d,sorted[1]-d],[sorted[2]+d,sorted[3]-d]];
      const k=yard ? yard.key : tn.outer ? 0 : 1;
      r.others=decks.filter((_,i)=>i!==k);
      [r.islandL,r.islandR]=r.others[0];
      r.low = Math.min(sorted[0]-2.7,...decks.map(x=>x[0]-.15));
      r.high = Math.max(sorted.at(-1)+2.7,...decks.map(x=>x[1]+.15));
      r.isl = decks[k][1]+d;
      r.w=decks[k][1]-d;
    }
    const island = /島/.test(spec.layout || ""), hasOpp = rows.some(r => r.opp != null), hasFar = rows.some(r => r.far != null), hasIsl = rows.some(r => r.isl != null);
    smooth(rows, "isl", null); smooth(rows, "opp", -6.3); const far = smooth(rows, "far", null);
    // 對側月台的後牆：有更外側的股道就停在它的月台邊，否則給一般島式月台的一半寬
    for (const r of rows) { const x2 = r.opp - 1.78; r.back = far ? Math.min(x2 - 1.4, Math.max(x2 - 5.4, r.far + 4.6)) : x2 - 5.2; r.edge = multi ? d + r.w : hasIsl ? Math.max(r.isl - 1.78, d + r.w + .6) : island ? d + Math.max(r.w + 3, 9.4) : null; r.wall = d + r.w; }
    const [s0, s1] = [rows[0].s, rows.at(-1).s], K = () => new Kit(line), kit = K(), tile = K(), floor = new Kit(line, true), ceil = K(), light = K(), bed = K();
    // 原本的柱子每 8 公尺一根，新的磁磚柱就包在它外面
    const find = finder(W.map(q => line.at(q[0])), e.side); let col = e.s, post = [];
    { const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), k = new T.Vector3(); for (let i = 0; i < frames.count; i++) { frames.getMatrixAt(i, m); m.decompose(p, q, k); if (Math.abs(k.x - .175) + Math.abs(k.z - .216) < .02 || Math.abs(k.z - .175) + Math.abs(k.x - .216) < .02) { const [s, J] = find(p.x, p.y, p.z); post.push([s, J]); } } if (post.length) col = post[0][0]; }
    const b = { kit, tile, floor, ceil, light, bed, h, yC, F, spec, col, rows };
    const tileUV = (n, w, H) => [[0, 0], [w / 1.2, 0], [w / 1.2, H / 1.2], [0, H / 1.2]];

    // 南港北上走最外側的 194118030，其他兩座島式月台都在右方。
    // 這裡若套用「對向股在左方」的預設，會在牆外多生出一座。
    const outside = spec.code === "0980" && t.id === "tra-west-north-b";
    // 拱頂的半地下站另有自己的牆、頂與燈（branch.js），不用下面這一套
    const gap = Math.min(...rows.map(r => -r.opp)), halt = !SEAT(job) && window.RideBranch?.site(spec), hall = !multi && !!halt?.hall && hasOpp && !rows[0].edge && window.RideBranch.vault(job, halt, { rows, h, F, d, kit, light, floor, bed, beyond: () => beyond(b, rows) }, { T, Kit, rgb, LOW, basic, nearest });
    if (hall) post = []; else {
    // 本側月台：地面、天花板、日光燈、紅色警示燈
    const mid = r => r.edge ? (d + r.edge) / 2 : r.wall, uvF = (r, i, J) => [r.s / 3.2, 1 - (J - d) / 8], uvC = (r, i, J) => [r.s / 2.4, J / 2.4];
    floor.band(rows, r => [d, h], r => [mid(r), h], rgb(0xffffff), rgb(0xfaf7ee, .88), uvF);
    ceil.band(rows, r => [d - .3, yC], r => [d + 1.5, yC], rgb(UP, .93), rgb(UP, .78), uvC); ceil.band(rows, r => [d + 1.5, yC], r => [mid(r), yC], rgb(UP, .78), rgb(UP, .7), uvC);
    kit.band(rows, r => [d - .3, yC - .03], r => [d - .3, yC + .8], rgb(0x9b9a94, .66), rgb(DARK, .5));
    lampRow(kit, light, rows, () => d, yC - .05, -.06, .4, null);
    const decal = (kt, s, J, w, l, name, k) => { const r = line.at(s), [u0, v0, u1, v1] = cell(name), e = -e2; kt.face(line.Q(r, -e * w / 2, J - l / 2, h + .012), line.Q(r, e * w / 2, J - l / 2, h + .012), line.Q(r, e * w / 2, J + l / 2, h + .012), line.Q(r, -e * w / 2, J + l / 2, h + .012), rgb(0xffffff, k), [[u1, v1], [u0, v1], [u0, v0], [u1, v0]]); }, e2 = e.side;
    if (!LOW) { for (let s = s0 + 1; s < s1 - 1; s += 1.8) decal(light, s, d + .4, .3, .3, "lamp", 1); for (let s = s0 + 7, i = 0; s < s1 - 4; s += 5, i++) decal(kit, s, i % 2 ? d + 1.88 : d + 1.12, .56, .22, i % 2 ? "mark1" : "mark0", .95); }
    for (const [s, J] of post) {
      tile.box(s, J, (h + yC) / 2, [.82, yC - h, .82], 0xfffdf4, [.8, .97, null, null, .9], .88, tileUV); kit.box(s, J, h + .06, [.86, .12, .86], 0x55595a, [.5, .75, .7, null, .7]);
      if (!LOW) for (const q of ["+", "-"]) kit.card(s + (q === "+" ? .425 : -.425), J, h + 2.5, .62, .32, cell("plate"), q, .95); kit.card(s, J - .425, h + 1.75, .62, .32, cell("plate"), -1, 1);
    }
    if (rows[0].edge) {
      // 島式月台的另一面：地面、天花板、燈列、暗的軌道與最外側的牆
      floor.band(rows, r => [mid(r), h], r => [r.edge, h], rgb(0xfaf7ee, .88), rgb(0xffffff), (r, i, J) => [r.s / 3.2, 1 - (r.edge - J) / 8]);
      ceil.band(rows, r => [mid(r), yC], r => [r.edge + .3, yC], rgb(UP, .7), rgb(UP, .9), uvC); lampRow(kit, light, rows, r => r.edge, yC - .05, -.4, .06, null);
      kit.band(rows, r => [r.edge, h], r => [r.edge, -.45], rgb(0x6d6a63, .6), rgb(0x3a3733, .4)); kit.band(rows, r => [r.edge, -.45], r => [r.edge + 5.1, -.45], rgb(0x57534c, .3)); if (!multi) kit.band(rows, r => [r.edge + 5.1, -.45], r => [r.edge + 5.1, F], rgb(0x4a4a49, .6), rgb(DARK, .6)); kit.band(rows, r => [r.edge + .3, yC], r => [r.edge + .3, yC + .8], rgb(DARK, .8));
      // 樓梯間：白磁磚的長方形量體，兩面掛出口指標與燈箱
      let n = 0; const rn = dice(spec.code + "core");
      grid(s0 + 12, s1 - 12, 40, col + 20, s => { const r = nearest(rows, s), jc = mid(r), D = clamp(r.edge - d - 6.4, 1.6, 3.6); if (r.edge - d < 6.6) return; for (const x of [-6, -2, 2, 6]) tile.box(s + x, jc, (h + yC) / 2, [4.004, yC - h, D], 0xfffdf4, [.94, .94, null, null, .86], .88, (q, w, H) => [[0, 0], [w / 1.2, 0], [w / 1.2, H / 1.2], [0, H / 1.2]]);
        const j = jc - D / 2 - .03; kit.card(s - 4.6, j, h + 2.4, 1.9, .62, cell("exit"), -1, 1); kit.card(s + 4.6, j, h + 1.05, 1.15, 2.1, cell("door"), -1, .9); light.card(s, j, h + 1.5, 1.9, 1.15, cell(rn() < .5 ? "ad0" : "ad1"), -1, 1); if (n++ % 2 === 0) kit.card(s + 2.4, j, h + 2.45, 1.9, .7, cell("wall"), -1, 1); });
      grid(s0 + 3, s1 - 3, 8, col, s => { const r = nearest(rows, s), J = r.edge - 2.36; if (J - d < 5.2) return; tile.box(s, J, (h + yC) / 2, [.82, yC - h, .82], 0xfffdf4, [.9, .8, null, null, .86], .88, tileUV); });
    } else { tile.band(rows, r => [r.wall - .02, h], r => [r.wall - .02, yC], rgb(0xfffdf4, .84), rgb(0xfffdf4, .97), (r, i, J, K) => [r.s / 1.2, K / 1.2]); let n = 0; const rn = dice(spec.code + "wall"); grid(s0 + 5, s1 - 5, 7.2, col + 4, s => { const r = nearest(rows, s), j = r.wall - .06, k = n++ % 3; if (k === 0) light.card(s, j, h + 1.5, 1.9, 1.15, cell(rn() < .5 ? "ad0" : "ad1"), -1, 1); else if (k === 1) kit.card(s, j, h + 2.45, 1.9, .7, cell("wall"), -1, 1); else kit.card(s, j, h + 1.05, 1.15, 2.1, cell("door"), -1, .92); }); }
    if (multi) { rows[0].others.forEach((_,i)=>otherIslands(b, line, i)); headwalls(b, line, t, e.side, s => multi.widths(s)); branches(kit, line, t, e.side, yard, e.s); }
    else {
    // 軌道上方的暗處
    kit.band(rows, r => [r.back - 6, F], r => [(r.edge ?? r.wall) + 5.1, F], rgb(DARK, .55)); kit.band(rows, r => [r.back - 6, F], r => [r.back - 6, -.45], rgb(DARK, .55));
    // 兩股道之間的混凝土柱
    const D = clamp(gap - 4.9, 0, .95), side = !hasOpp || gap > 5.4;
    if (side) grid(s0 + 2, s1 - 2, 8, col, s => {
      const r = nearest(rows, s), J = r.opp / 2, C = (n, w, H) => { const [u0, v0, u1, v1] = cell("conc"); return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; };
      for (const [a, z, up, dn] of [[-.45, 1.6, .9, .56], [1.6, yC, .62, .9], [yC, F, .18, .62]]) { const c = [up, up * .94, null, null, up * .8]; kit.box(s, J, (a + z) / 2, [1.15, z - a, D], 0xb9b5aa, c, dn / up, C); }
      kit.card(s, J + D / 2 + .012, h + 1.3, .74, .38, cell("plate"), 1, .74); if (!LOW) kit.card(s, J - D / 2 - .012, h + 1.3, .74, .38, cell("plate"), -1, .6);
    });
    if (!outside) across(b, rows, { open: far || (island && !hasOpp) });
    // 兩端：月台盡頭是牆，其餘是暗的
    for (const [r, x] of [[rows[0], -.02], [rows.at(-1), .02]]) {
      const Q = (J, K) => line.Q(r, x, J, K), wall = (J0, J1, K0, K1, c0, c1 = c0) => kit.face(Q(J0, K0), Q(J1, K0), Q(J1, K1), Q(J0, K1), null, null, [c0, c0, c1, c1]), end = r.edge ?? r.wall;
      const o1 = r.opp + 2.1, o2 = r.opp - 2.1, dk = [rgb(DARK, .9), rgb(DARK, .6)]; wall(o1, -3.08, -.45, F, ...dk); wall(r.back - 6, o2, -.45, F, ...dk); wall(o2, o1, 4.9, F, dk[1]);
      { const q = [[d - .02, h], [end, h], [end, yC + .02], [d - .02, yC + .02]]; tile.face(...q.map(([J, K]) => Q(J, K)), rgb(0xfffdf4, .8), q.map(([J, K]) => [J / 1.2, K / 1.2])); }
      { const e = x > 0 ? "-" : "+", o = x > 0 ? -.05 : .05; kit.card(r.s + o, d + 2.4, h + 1.05, 1.15, 2.1, cell("door"), e, .9); kit.card(r.s + o, d + 1.2, h + 1.6, .42, .48, cell("stop"), e, 1); }
      for (const u of [-1, 1]) kit.face(...[[2.18, -.27], [2.77, -.27], [2.77, .3], [2.18, .3]].map(([J, K]) => line.Q(line.at(x > 0 ? Math.ceil(r.s / 2) * 2 - .01 : Math.floor(r.s / 2) * 2 + .01), 0, u * J, K)), rgb(0x6f706e, .5)); wall(r.wall, end + 5.1, yC, F, rgb(DARK, .5)); wall(end, end + 5.1, -.45, yC, rgb(DARK, .7)); wall(d, end, -.45, h, rgb(DARK, .7));
      if (!outside) { const q = [[r.back, h], [r.opp - 1.78, h], [r.opp - 1.78, yC], [r.back, yC]]; tile.face(...q.map(v => line.Q(r, x * -2, ...v)), rgb(0xfffdf4, .74), q.map(([J, K]) => [J / 1.2, K / 1.2])); }
      kit.face(...[[d, h], [end, h], [end, yC], [d, yC]].map(q => line.Q(r, x * 2.5, ...q)), rgb(0x55534e, .6)); { const s9 = r.s + Math.sign(x) * 2.1, R = line.at(s9), c = rgb(DARK, .7); kit.face(line.P(R, -3.4, F - .05), line.P(R, 3.4, F - .05), line.P(R, 3.4, F + 1.6), line.P(R, -3.4, F + 1.6), c); kit.face(line.P(r, -3.4, F), line.P(R, -3.4, F), line.P(R, 3.4, F), line.P(r, 3.4, F), c); }
    }

    }
    }
    // 收掉原本的牆、天花板、燈與鋪面
    strips(job, slab, find, (is, n, J) => n <= 2 ? multi || J() > d + .3 ? "hide" : .05 : [0x9c9d9a, 0xd0cdbe, 0x405e7b, 0xe5dfc7, 0x6c7980, 0xc2bfaf, 0x9da19e, 0x59646a, 0xeeeade].some(is) ? "hide" : is(0x68635d) ? rgb(0x57534c, .62) : is(0x837e76) ? rgb(0x3a3733, .7) : null);
    if (hall) veil(job, frames); else sift(job, frames, find, (s, J, K, k) => K > F - .5); veil(job, by("rail-lights")); veil(job, pave);
    const map = signs(spec, false, job), M = (kt, mat, name) => { const m = kt.mesh(mat, "platform-st6-" + name); if (m) job.add(m); };
    M(kit, basic(map), "parts"); M(tile, basic(sheet("tile", 256, 256, TILE, true)), "tile"); M(floor, basic(sheet("floor-tra", 512, 1024, FLOOR.tra, true)), "floor"); M(ceil, basic(sheet("ceil", 256, 256, CEIL, true)), "ceil"); M(bed, basic(sheet("ballast", 256, 256, BALLAST, true)), "bed"); M(light, basic(map, { fog: false }), "light");
    if (!multi) otherTraDecks(job, rows, true);
    job.info = { rows: rows.length, opp: hasOpp, far, isl: hasIsl, gap: +gap.toFixed(1) };
    const stop = (e === t.style.to ? t.s90b : t.s90a) ?? e.s, rp = dice(spec.code + "people"), n = FINE ? 38 : LOW ? 9 : 20, J = f => s => f(nearest(rows, s)), solid = post.map(q => q[0]), free = (s, J) => !(J > d + 1.5 && J < d + 3.4 && solid.some(q => Math.abs(q - s) < .95));
    const all = groups(rp, s0 + 8, s1 - 8, n, () => d + 1.75, J(r => d + Math.min(r.w - .4, 3.2)), h, 0, (s, J) => free(s, J) && !(s > stop - 34 && s < stop + 8 && J < d + 1.9));
    if (rows[0].edge) all.push(...groups(rp, s0 + 10, s1 - 10, Math.round(n * .4), J(r => r.edge - 3), J(r => r.edge - 1.7), h, Math.PI, s => (nearest(rows, s).edge - d) > 6));
    if (!outside && !multi) all.push(...groups(rp, s0 + 8, s1 - 8, Math.round(n * .85), J(r => r.opp - 1.78 - 3), J(r => r.opp - 1.78 - 1.5), h, Math.PI, s => { const r = nearest(rows, s); return r.opp - 1.78 - r.back > 3.4; }));
    if (multi) all.push(...groups(rp, s0+8, s1-8, Math.round(n*.85), J(r=>r.islandL+.85), J(r=>r.islandL+1.7), h, Math.PI, s=>nearest(rows,s).islandR-nearest(rows,s).islandL>4));
    crowd(job, all, spec.code); return true;
  }
  // ───────────────────────── 台鐵地面站與高架站 ─────────────────────────
  // 骨架沿用原本的，補上實站一定看得到的：候車的人（多寡照台鐵公布的站等級）、浪板屋頂底面與檁條、
  // 島式月台另一側的警示帶、側式月台後緣的護欄、大站的販賣機。
  const RANK = [["台北 台中 高雄 花蓮", 34], ["基隆 南港 松山 萬華 板橋 樹林 桃園 中壢 新竹 竹南 苗栗 豐原 彰化 員林 斗六 嘉義 新營 台南 岡山 新左營 屏東 潮州 台東 瑞芳 宜蘭 蘇澳新 玉里 七堵", 24], ["八堵 汐止 鶯歌 大甲 台中港 沙鹿 新烏日 田中 二水 斗南 隆田 善化 永康 中洲 楠梓 鳳山 枋寮 雙溪 羅東 冬山 蘇澳 東澳 和平 新城", 14], ["山佳 內壢 楊梅 富岡 湖口 新豐 竹北 後龍 白沙屯 通霄 苑裡 清水 龍井 大肚 追分 銅鑼 三義 后里 潭子 社頭 林內 大林 民雄 新市 保安 大湖 路竹 橋頭 九曲堂 西勢 南州 林邊 加祿 枋野 大武 金崙 太麻里 知本 四腳亭 猴硐 三貂嶺 福隆 頭城 礁溪 二結 永樂 南澳 漢本 和仁 崇德 北埔 吉安 志學 壽豐 鳳林 萬榮 光復 富源 瑞穗 三民 東里 東竹 富里 池上 關山 瑞源 鹿野 山里", 8]].map(([n, k]) => [new Set(n.split(" ")), k]);
  const STEEL = DECK(["#dcdfdc", "#d2d6d3", "#8e9799"]);
  // 分岔處的鄰股會離開月台，不能跟著它把月台拉到站外。依原鋪面每公尺的淨寬收邊，
  // 最多補一條警示帶。已因鄰軌而縮窄的列只補原鋪面與月台邊的留距差（1.97 − 1.76）。
  function islandEdge(line, e, W, rows) {
    let i = 1;
    const edge = W.map(([s, w]) => {
      while (i < rows.length - 1 && rows[i].s < s) i++;
      const a = rows[i - 1], b = rows[i], rail = mix(a.isl, b.isl, (s - a.s) / (b.s - a.s));
      const wall = e.d + w, room = w < e.w - .01 ? .21 : 1.35;
      return { ...line.at(s), wall, back: clamp(rail - 1.76, wall, wall + room) };
    });
    // 換股處從兩端往內收，延用鋪面每列最多變寬 24 公分的斜率。
    const trim = (r, q) => { r.back = Math.max(r.wall, Math.min(r.back, q.back + .24)); };
    for (let j = 1; j < edge.length; j++) trim(edge[j], edge[j - 1]);
    for (let j = edge.length - 2; j >= 0; j--) trim(edge[j], edge[j + 1]);
    return edge;
  }
  function overTra(job) {
    const { t, e, g, line } = job, spec = e.spec, d = e.d, h = e.h, by = n => g.children.find(m => m.name === n), pave = by("rail-paving"), slab = by("rail-slab"), frames = by("rail-frames"), names = by("rail-names"); if (!pave || !frames) return false;
    const W = widths(pave.geometry, d), pu = pave.geometry.attributes.uv; if (W.length < 3) return false;
    // 每列量出兩側的股道：a 是對側第一股、b 是隔著月台的下一股、isl 是本側月台背後那股
    const rows = job.rows = W.filter((q, i) => i % (LOW ? 6 : 3) === 0 || i === W.length - 1).map(([s, w]) => {
      const c = t.style.crossSection(s), r = { ...line.at(s), w }, J = [...t.style.neighbors(s, c).filter(n => Math.abs(n.y - c.y) < 4.5).map(n => n.delta), ...(t.yardSpans1221?.(s, c) || [])].map(x => x * e.side);
      for (const j of J) if (j > d + w + .6) r.isl = Math.min(r.isl ?? 99, j);
      // 對面從近到遠一股一股看，九公尺內第一個寬到放得下月台的空隙就是對面月台；再過去是站場
      const far = J.filter(j => j < -2.6).sort((x, y) => y - x); for (let i = 0; i < far.length - 1 && far[i] > -9; i++) { const gap = far[i] - far[i + 1]; if (gap <= 6.2) continue; if (gap < 15) { r.a = far[i]; r.b = far[i + 1]; } break; } return r;
    });
    const s0 = rows[0].s, s1 = rows.at(-1).s, stop = (e === t.style.to ? t.s90b : t.s90a) ?? e.s, free = (...q) => clear(...q), W9 = s => nearest(rows, s).w, name = spec.name.replace(/臺/g, "台").replace(/ .*/, ""), rank = RANK.find(([q]) => q.has(name))?.[1] ?? 4, wide = rows.reduce((a, r) => a + r.w, 0) / rows.length;
    // 蘇澳新往蘇澳及新營往高雄的另一座月台位在同側，對面空隙是站場。
    const sameBank = spec.code === "7130" && t.id === "tra-yilan-b" || spec.code === "4120" && t.id === "tra-west-south-a";
    const mid = (k, q = rows) => { const v = q.map(r => r[k] ?? null).filter(x => x != null).sort((a, b) => a - b); return v.length > q.length * .6 ? v[v.length >> 1] : null; }, X = stretch(rows), isl = mid("isl"), island = isl != null && isl - d - wide < 3.6, across = !sameBank && X.length > rows.length / 2 && mid("a", X) - mid("b", X) > 7; smooth(rows, "isl", 99, Math.min);
    // 支線與小站：雨棚、欄杆、站名牌、對面月台照各站的實景另外畫（branch.js），原本共用的那一套收起來
    const edge = island && islandEdge(line, e, W, rows), wide9 = s => island ? nearest(edge, s).back - d : W9(s), own = branch(job, { rows, island, width: wide9, pave, slab, frames, names }), still = own === "keep", mine = own && !still;
    if (own?.none) { job.info = { halt: own, rows: rows.length }; return true; }
    if (!mine && across) { smooth(X, "a", 0, Math.min); smooth(X, "b", 0, Math.max); }
    const posted = mine ? null : solid(job, frames, h), clear = (s, J, m = .34) => posted ? posted(s, J, m) : !line.solids.some(q => Math.abs(q[0] - s) < q[2] + m && Math.abs(q[1] - J) < q[3] + m);
    const kit = new Kit(line), floor = new Kit(line, true), deck = new Kit(line), light = new Kit(line), board = new Kit(line), K1 = h + .014, BK = r => d + r.w;
    // 鋪面沿用原本那張圖：v 從月台邊往內走，鏡射就是另一側的警示帶
    const v0 = pu.getY(0), dv = (pu.getY(pu.count - 1) - v0) / W.at(-1)[1], pavement = (edge, dir) => (r, i, J) => [r.s / 3, v0 + (J - edge(r)) * dir * dv], C1 = rgb(0xffffff);
    const face = (rows, J, o) => { kit.band(rows, r => [J(r), h - .18], r => [J(r), h], rgb(0xd8d2c4)); kit.band(rows, r => [J(r), h - .31], r => [J(r), h - .18], rgb(0x464f55)); kit.band(rows, r => [J(r), -.6], r => [J(r), h - .31], rgb(0x837e76, .74), rgb(0x837e76)); };
    // 屋頂底面
    let roof = null;
    if (slab && !mine) {
      const G = slab.geometry, u = G.attributes.uv, c = G.attributes.color, v = G.attributes.position, m = slab.matrixWorld.elements;
      for (let a = 0, i = 2; i <= u.count; i += 2) { if (i < u.count && u.getX(i) > u.getX(i - 2) && c.getX(i) === c.getX(a) && c.getZ(i) === c.getZ(a)) continue; if (i - a > 8 && same(c, a, 0xb9bcb9)) { roof = [u.getX(a) * 3, u.getX(i - 2) * 3]; for (let j = a; j < i; j += 2) { const w = Math.hypot(v.getX(j) - v.getX(j + 1), v.getZ(j) - v.getZ(j + 1)), q = deck.P.length / 3, S9 = u.getX(j) * 3; for (const z of [0, 1]) deck.put([v.getX(j + z) + m[12], v.getY(j + z) + m[13] - .02, v.getZ(j + z) + m[14]], [0, -1, 0], C1, S9 / 3.2, z * w / 3.2); if (j > a) line.side < 0 ? deck.I.push(q - 2, q - 1, q, q, q - 1, q + 1) : deck.I.push(q - 2, q, q - 1, q, q + 1, q - 1); } } a = i; }
    }
    // 月台後側：島式畫另一條警示帶，側式立護欄（站房前留出入口）
    if (island) {
      const back = r => r.back;
      floor.band(edge, r => [Math.max(d, r.back - 1.35), K1], r => [r.back, K1], C1, C1, pavement(back, -1)); face(edge, back);
      for (const r of [edge[0], edge.at(-1)]) if (r.back > r.wall) kit.face(line.P(r, r.wall, -.55), line.P(r, r.back, -.55), line.P(r, r.back, K1), line.P(r, r.wall, K1), rgb(0x837e76, .86));
    }
    else if (!own) for (const [a, b] of [[s0 + .2, e.s - 5], [e.s + 5, s1 - .2]]) { const q = rows.filter(r => r.s > a && r.s < b); if (q.length < 2) continue; for (const y of [.52, 1.08]) { kit.band(q, r => [BK(r) - .14, h + y - .035], r => [BK(r) - .14, h + y + .035], rgb(0xb4babb, .84), rgb(0xd5dada)); kit.band(q, r => [BK(r) - .14, h + y + .035], r => [BK(r) - .07, h + y + .035], rgb(0xd5dada)); } grid(q[0].s, q.at(-1).s, LOW ? 6 : 2, a, s => kit.box(s, d + W9(s) - .11, h + .56, [.07, 1.12, .07], 0xaab1b2, [.9, .7, 1, null, .82])); }
    if (spec.code === "4220" && t.tainan?.surface && t.tainan.south) {
      const R = rows.filter(r=>r.s-t.tainan.home>=-150&&r.s-t.tainan.home<=175);
      const rail = r=>t.tainan.widths(r.s).at(-1);
      const inner = r=>rail(r)+1.78, outer = r=>rail(r)+6.04;
      floor.band(R, r=>[inner(r),h], r=>[outer(r),h], C1,C1,pavement(inner,1));
      face(R,inner); face(R,outer);
      const top=h+3.38;
      deck.band(R,r=>[inner(r)-.2,top],r=>[outer(r)+.3,top],C1,C1,(r,i,J)=>[r.s/3,J/3]);
      kit.band(R,r=>[inner(r)-.2,top],r=>[inner(r)-.2,top+.15],rgb(0x30567a));
      if(R.length) grid(R[0].s+4,R.at(-1).s-4,8,e.s,s=>kit.box(s,inner(nearest(R,s))+2.45,h+1.69,[.22,3.38,.22],0xb0b6bd,LIT));
    }
    // 對面的島式月台：兩股軌道之間空出來的地方。收邊、鋪面、柱子、屋頂跟這一側同款
    const near = r => r.a - 1.76, farE = r => r.b + 1.76, c0 = r => (r.a + r.b) / 2, posts = [];
    if (across && !mine) {
      floor.band(X, r => [near(r), h], r => [c0(r), h], C1, C1, pavement(near, -1)); floor.band(X, r => [c0(r), h], r => [farE(r), h], C1, C1, pavement(farE, 1)); face(X, near); if (!LOW) face(X, farE);
      for (const r of [X[0], X.at(-1)]) kit.face(line.P(r, near(r), -.6), line.P(r, farE(r), -.6), line.P(r, farE(r), h), line.P(r, near(r), h), rgb(0x837e76, .86));
      const R = roof ? X.filter(r => r.s >= roof[0] - 2 && r.s <= roof[1] + 2) : [];
      if (R.length > 3) {
        const H = r => Math.min(2.7, (r.a - r.b) / 2 - 1.5), Ka = h + 3.3, L = r => c0(r) + H(r), Z = r => c0(r) - H(r), blue = 0x30567a;
        deck.band(R, r => [L(r), Ka], r => [Z(r), Ka], C1, C1, (r, i, J) => [r.s / 3.2, J / 3.2]); kit.band(R, r => [L(r), Ka + .14], r => [Z(r), Ka + .14], rgb(0x7f898d)); for (const q of [L, Z]) { kit.band(R, r => [q(r), Ka - .11], r => [q(r), Ka + .2], rgb(blue, .9), rgb(blue)); kit.band(R, r => [q(r), Ka - .17], r => [q(r), Ka - .11], rgb(0xe5dfc7)); }
        for (const r of [R[0], R.at(-1)]) kit.face(line.P(r, Z(r), Ka - .11), line.P(r, L(r), Ka - .11), line.P(r, L(r), Ka + .2), line.P(r, Z(r), Ka + .2), rgb(blue, .9));
        grid(R[0].s + 2, R.at(-1).s - 2, 8, e.s + 2, s => { const r = nearest(R, s), j = c0(r); posts.push(s); kit.box(s, j, h + 1.7, [.18, 3.4, .22], 0xaeb7ba, [.9, .74, 1, null, .82]); kit.box(s, j, h + .22, [.28, .44, .3], 0x4a565c, [.9, .7, 1, null, .8]); kit.box(s, j, h + 1.74, [.21, .26, .25], 0x2f5f97, [.95, .76, 1, .6, .85]); kit.box(s, j, h + 1.58, [.2, .06, .24], 0xe2b93a, [.95, .76, 1, .6, .85]); kit.box(s, j, Ka - .12, [.17, .19, 2 * H(r) - .3], 0x7f8f99, [.9, .8, 1, .55, .8]); });
        for (let s = R[0].s + 2; s < R.at(-1).s - 2; s += LOW ? 8 : 4) { const r = nearest(R, s), a = line.at(s); for (const q of [L(r) - .75, Z(r) + .75]) { kit.box(s, q, Ka - .07, [1.5, .08, .2], 0xc9cdcc, LIT); light.face(line.Q(a, -.7, q - .07, Ka - .115), line.Q(a, .7, q - .07, Ka - .115), line.Q(a, .7, q + .07, Ka - .115), line.Q(a, -.7, q + .07, Ka - .115), rgb(0xfffdf2, 1.1)); } }
        // 最後一跨的屋頂或月台可能比柱列短。吊牌或座椅放不下就往前一跨。
        posts.forEach((s, i) => {
          const sign = i % 3 === 1 && names?.material.map, bench = i % 2 === 0;
          if (!sign && !bench) return;
          let x = s + 3.4;
          if ((sign && x + 1.21 > R.at(-1).s) || (bench && x + 1.1 > X.at(-1).s)) x -= 8;
          if (x - 1.21 < R[0].s) return;
          const j = c0(nearest(R, x));
          if (bench) { for (const q of [1, -1]) { kit.box(x, j + q * .3, h + .43, [2.2, .07, .42], 0x9a6a45, [.92, .74, 1, .5, .8]); kit.box(x, j + q * .08, h + .76, [2.2, .42, .05], 0x2b5c96, [.95, .8, 1.1, .5, .8]); } for (const q of [-.8, .8]) kit.box(x + q, j, h + .2, [.26, .4, .6], 0x6a767c, [.95, .8, 1, null, .85]); }
          if (sign) { kit.box(x, j, h + 2.62, [2.42, .86, .1], 0x26303a, [.8, .8, 1, .6, .8]); board.card(x, j + .056, h + 2.62, 2.36, .8, [0, 0, 1, 1], 1, 1); board.card(x, j - .056, h + 2.62, 2.36, .8, [0, 0, 1, 1], -1, 1); for (const q of [-.9, .9]) kit.box(x + q, j, h + 3.16, [.05, .26, .05], 0x50585b, LIT); }
        });
      }
    }
    // 販賣機與回收桶
    if (rank > 8 && wide > 3 && !mine) for (const q of [-21, 27]) { const s = e.s + q; if (s < s0 + 4 || s > s1 - 4) continue; const J = island ? d + W9(s) / 2 : d + W9(s) - .62; if (!free(s, J, 1.1)) continue; kit.box(s, J, h + .92, [2.06, 1.84, .74], 0xd9dcdb, [.9, .7, 1, null, .8]); kit.card(s, J - .38, h + .92, 2, 1.8, cell("vend"), -1, 1); if (island) kit.card(s, J + .38, h + .92, 2, 1.8, cell("vend"), 1, 1); [0x4f7f5a, 0x3f6f9a, 0x8a8f90].forEach((c, i) => { if (free(s + 1.5 + i * .5, J, .3)) { kit.box(s + 1.5 + i * .5, J, h + .46, [.44, .92, .46], c, [.9, .7, 1, null, .8]); kit.box(s + 1.5 + i * .5, J, h + .95, [.46, .06, .48], 0xc9cdcc, [.9, .7, 1, null, .8]); } }); }
    const put = (k, mat, n, cast) => { const m = k.P.length && k.mesh(mat, "platform-st6-" + n); if (m) { m.castShadow = !!cast; m.receiveShadow = !mat.isMeshBasicMaterial; job.add(m); } };
    put(kit, lambert(signs(spec, false, job)), "parts", true); put(floor, lambert(pave.material.map), "floor"); put(deck, lambert(sheet("deck-tra", 256, 256, STEEL, true)), "deck"); put(light, basic(signs(spec, false, job)), "light"); if (board.P.length) put(board, plain(names.material.map), "names");
    otherTraDecks(job, rows);
    job.info = { ...mine && { halt: own }, rows: rows.length, island, across: across && +(mid("a", X) - mid("b", X) - 3.5).toFixed(1), w: +wide.toFixed(1), rank };
    // 候車的人
    const rp = dice(spec.code + "people"), n = Math.max(1, Math.round(rank * (FINE ? 1 : LOW ? .3 : .6))), lo = Math.min(1.55, wide * .45), all = groups(rp, s0 + 5, s1 - 5, n, () => d + lo, s => d + clamp(W9(s) - (island ? 1.7 : .7), lo + .1, 3.4), h, 0, (s, J) => free(s, J) && J < d + W9(s) - .5 && !(s > stop - 34 && s < stop + 8 && J < d + 1.9));
    if (island && rank > 8) all.push(...groups(rp, s0 + 9, s1 - 9, Math.round(n * .4), s => d + W9(s) - 1.6, s => d + W9(s) - 1.4, h, Math.PI, (s, J) => free(s, J) && J > d + 2.2));
    if (across && !mine) all.push(...groups(rp, X[0].s + 6, X.at(-1).s - 6, Math.round(n * .6), s => near(nearest(X, s)) - 1.5, s => near(nearest(X, s)) - 2.1, h, Math.PI, (s, J) => !posts.some(q => Math.abs(q - s) < .5)));
    crowd(job, all, spec.code); return true;
  }

  // ───────────────────────── 高鐵高架站與地面站 ─────────────────────────
  // 新竹、嘉義、台南照實照：成束鋼管柱往外彎開撐住單斜雨棚，股道另一側是掛站名的隔音牆，牆外看得到對面月台的雨棚。
  // 台中是石塊矮牆加橫梁，左營是白色鋼構平頂、柱腳有混凝土墩、兩股道中間沒有牆。苗栗、彰化、雲林查不到月台照片，沿用同一型。
  const slope = (J, a, b) => a[1] + (J - a[0]) / (b[0] - a[0]) * (b[1] - a[1]);
  function tree(kit, s, Jc, h, A, B, hex, sgn) {
    const n = LOW ? 5 : FINE ? 10 : 7, q = kit.line.at(s);
    kit.box(s, Jc, h + .16, [1.05, .32, .95], 0x6f7475, [.8, .7, 1, null, .74]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const J1 = Jc + b * sgn * (b < 0 ? 2.7 : 2.2), top = slope(J1, A, B) - .3;
      kit.pipe(s, [[a * .23, Jc + b * sgn * .2, h, .19], [a * .23, Jc + b * sgn * .2, h + 1.75, .19], [a * .32, Jc + b * sgn * .3, h + 2.35, .19], [a * .72, Jc + b * sgn * .72, h + 3.02, .18], [a * 2.95, J1, top, .15]], n, hex);
    }
  }
  function canopy({ kit, deck, light }, rows, A, B, o) {
    const [s0, s1] = [rows[0].s, rows.at(-1).s], up = .2, hx = o.top, f = (J, K) => () => [J, K], w = Math.hypot(B[0] - A[0], B[1] - A[1]), e = Math.sign(B[0] - A[0]);
    const [p, q] = e > 0 ? [B, A] : [A, B]; deck.band(rows, f(...p), f(...q), rgb(0xffffff), rgb(0xffffff), (r, i) => [r.s / 3.2, i ? 0 : w / 3.2]);
    kit.band(rows, f(A[0], A[1] + up), f(B[0], B[1] + up), rgb(hx, .96)); kit.band(rows, f(A[0], A[1] - .1), f(A[0], A[1] + up + .06), rgb(hx, .8), rgb(hx, 1)); kit.band(rows, f(B[0], B[1] - .12), f(B[0], B[1] + up + .06), rgb(hx, .8), rgb(hx, .96));
    for (const r of [rows[0], rows.at(-1)]) kit.face(kit.line.P(r, ...A), kit.line.P(r, ...B), kit.line.P(r, B[0], B[1] + up), kit.line.P(r, A[0], A[1] + up), rgb(hx, .84));
    for (let s = s0 + 1.6; s < s1; s += LOW ? 6.4 : 3.2) kit.beam(s, [A[0] + e * .25, slope(A[0] + e * .25, A, B)], [B[0] - e * .25, slope(B[0] - e * .25, A, B)], .13, .24, o.steel);
    for (const J of o.rails) { const K = slope(J, A, B); kit.band(rows, f(J - .1, K - .42), f(J + .1, K - .42), rgb(o.steel, .55)); for (const x of [-.1, .1]) kit.band(rows, f(J + x, K - .42), f(J + x, K - .2), rgb(o.steel, .66), rgb(o.steel, .8)); }
    if (o.lamp != null) { const K = slope(o.lamp, A, B) - .34; for (let s = s0 + 1.6; s < s1; s += LOW ? 6.4 : 3.2) { const r = kit.line.at(s); kit.box(s, o.lamp, K + .06, [1.5, .1, .2], 0xc9cdcc, LIT); light.face(kit.line.Q(r, -.7, o.lamp - .06, K), kit.line.Q(r, .7, o.lamp - .06, K), kit.line.Q(r, .7, o.lamp + .06, K), kit.line.Q(r, -.7, o.lamp + .06, K), rgb(0xfffdf6, 1.2)); } }
  }
  // 吊牌：黑底車廂號，朝月台兩端
  function numbers(b, stop, dir, J, K, up) {
    for (let i = 0; i < 12; i++) { const s = stop - 14.5 - i * 25, no = dir > 0 ? i + 1 : 12 - i; if (s < b.s0 + 2 || s > b.s1 - 2) continue; b.kit.box(s, J, K, [.12, .44, 1.3], 0x1c2226, [.9, .9, 1, .7, 1]); for (const q of ["+", "-"]) { const x = s + (q === "+" ? .066 : -.066); b.kit.card(x, J, K, .46, .4, cell("n" + no), q, 1); } b.kit.box(s, J, K - .235, [.13, .035, 1.3], 0x4caf50, [1, 1, 1, 1, 1]); for (const x of [-.5, .5]) b.kit.box(s, J + x, K + .22 + up / 2, [.05, up, .05], 0x50585b, LIT); }
  }
  function overHsr(job) {
    const { t, e, g, line } = job, spec = e.spec, d = e.d, h = e.h, idx = e === t.style.to ? 1 : 0, hall = spec.name === "左營", stone = spec.name === "台中", s0 = e.s - e.cap, s1 = e.s + e.cap, stop = (idx ? t.s90b : t.s90a) ?? e.s + e.cap - 3;
    const w0 = t.stations25?.[idx]?.width || e.w, w = w0 < e.w - .05 ? w0 : Math.max(w0, 7), step = LOW ? 10 : 5, rows = []; for (let i = 0, n = Math.round((s1 - s0) / step); i <= n; i++) rows.push({ ...line.at(mix(s0, s1, i / n)) });
    for (const r of rows) for (const b of t.style.neighbors(r.s, t.style.crossSection(r.s))) { const J = b.delta * e.side; if (Math.abs(b.y - r.y) > 1.6) continue; if (J < -3.4 && J > -9) r.near = Math.max(r.near ?? -99, J); if (J < -11.5 && J > -21) r.far = Math.min(r.far ?? 99, J); }
    const near = smooth(rows, "near", null), far = smooth(rows, "far", hall ? -5 : null) || hall, K = () => new Kit(line), kit = K(), floor = new Kit(line, true), deck = K(), light = K(), bed = K(), b = { kit, floor, deck, light, s0, s1 }, map = signs(spec, true, job);
    // 月台面、台側、背後的欄杆
    const f = (J, K) => () => [J, K], mid = d + Math.min(w, 8), uvF = (r, i, J) => [r.s / 3.2, 1 - (J - d) / 8];
    floor.band(rows, f(d, h), f(mid, h), rgb(0xffffff), rgb(0xffffff), uvF); if (w > 8) floor.band(rows, f(mid, h), f(d + w, h), rgb(0xffffff), rgb(0xffffff), (r, i, J) => [r.s / 3.2, 1 - (d + w - J) / 8]);
    kit.band(rows, f(d, h - .32), f(d, h), rgb(0xb9b6ad, .86), rgb(0xd5d2c9)); kit.band(rows, f(d + .06, -.7), f(d + .06, h - .32), rgb(0x77746c, .55), rgb(0x8f8b82, .8)); kit.band(rows, f(d + w, -.9), f(d + w, h), rgb(0xa9a69d, .7), rgb(0xb9b6ad));
    for (const r of [rows[0], rows.at(-1)]) kit.face(line.P(r, d, -.7), line.P(r, d + w, -.7), line.P(r, d + w, h), line.P(r, d, h), rgb(0xa9a69d, .8));
    const PL = LOW ? 5 : 2.5, back = d + w - .12; if (!hall) { kit.panels(s0, s1, PL, back, h + .1, h + 1.3, cell("fence"), 1, .9); for (const q of [-.05, .05]) kit.band(rows, f(back + q, h + 1.3), f(back + q, h + 1.38), rgb(0xa3aeb0)); kit.band(rows, f(back - .05, h + 1.38), f(back + .05, h + 1.38), rgb(0xbdc6c8)); }
    // 月台兩端的欄杆
    for (const [r, x] of [[rows[0], .16], [rows.at(-1), -.16]]) { const [u0, v0, u1, v1] = cell("fence"), n = Math.max(1, Math.round((w - 1) / 2.5)); for (let i = 0; i < n; i++) { const J0 = mix(d + .9, d + w - .1, i / n), J1 = mix(d + .9, d + w - .1, (i + 1) / n); kit.face(line.Q(r, -x, J0, h + .1), line.Q(r, -x, J1, h + .1), line.Q(r, -x, J1, h + 1.3), line.Q(r, -x, J0, h + 1.3), rgb(0xffffff, .92), [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); } kit.beam(r.s + x, [d + .9, h + 1.38], [d + w - .1, h + 1.38], .1, .09, 0xa3aeb0); for (const J of [d + .9, d + 2.3]) kit.box(r.s + x, J, h + .69, [.09, 1.38, .09], 0xa3aeb0, LIT); }
    // 雨棚
    const roof = hall ? [h + 5.5, h + 5.5] : [h + 6.3, h + 4.75], A = [d - .55, roof[0]], B = [d + w + .7, roof[1]], Jc = d + w * .57, steel = hall ? 0xe9ebe8 : 0x8b979d, col = hall ? 12 : 12.5, o = { top: hall ? 0xeceeec : 0xb9c0c1, steel: hall ? 0xd9dcda : 0x79858a, rails: hall ? [Jc - 1.4, Jc + 1.4] : [Jc - 2.7, Jc + 2.2], lamp: d + .75 };
    canopy(b, rows, A, B, o);
    const posts = []; grid(s0 + 4, s1 - 4, col, e.s + col / 2, s => posts.push(s));
    const twin = (s, J, lo) => { if (lo) kit.box(s, J, h + .5, [1.9, 1, .8], 0x9c9a94, [.9, .7, 1, null, .8]); for (const x of [-.55, .55]) kit.box(s + x, J, h + (lo ? 3.2 : 2.75), [.26, lo ? 4.6 : 5.5, .3], 0xe4e6e3, [.92, .74, 1, null, .84]); };
    for (const s of posts) hall ? twin(s, Jc, true) : tree(kit, s, Jc, h, A, B, steel, 1);
    if (hall) { kit.band(rows, f(d + .12, h + 3.85), f(d + .12, h + 4.2), rgb(0xe9ebe8)); kit.band(rows, f(d + .12, h + 3.85), f(d + .34, h + 3.85), rgb(0xe9ebe8, .6)); kit.band(rows, f(d + .12, h + 4.2), f(d + .34, h + 4.2), rgb(0xf4f5f3)); for (const s of posts) kit.beam(s, [d + .2, h + 4.1], [Jc, h + 4.1], .16, .24, 0xe4e6e3); }
    // 立柱牌、長椅、吊牌、樓梯口
    const dir = /-b$/.test(t.id) ? -1 : 1; numbers(b, stop, dir, d + 1.95, h + 2.95, slope(d + 1.95, A, B) - h - 3.4);
    posts.forEach((s, i) => { if (i % 3 === 1) { const x = s + 3.4; kit.box(x, Jc - 1.5, h + 1.45, [.16, 2.9, .46], 0x1b2436, [.9, .8, 1, null, 1]); for (const q of ["+", "-"]) kit.card(x + (q === "+" ? .086 : -.086), Jc - 1.5, h + 1.98, .44, 1.3, cell("pylon"), q, 1); } if (i % 2 === 0) { const x = s + 5.2, J = d + w - .95; kit.box(x, J, h + .43, [2.4, .06, .44], 0xa8adac, [.9, .7, 1, .5, .8]); kit.box(x, J + .24, h + .74, [2.4, .34, .05], 0xa8adac, [.95, .8, 1, .5, .8]); for (const q of [-.95, .95]) kit.box(x + q, J, h + .2, [.06, .4, .4], 0x5d6567, LIT); } });
    for (const q of [-52, 48]) { const c = e.s + q, J = d + w - 1.75, L = 11; kit.box(c, J - 1.15, h + .6, [L, 1.2, .1], 0xd9dcda, [.96, .8, 1, null, .86]); kit.box(c + L / 2, J, h + .6, [.1, 1.2, 2.3], 0xd9dcda, [.96, .8, 1, null, .86]); kit.box(c, J - 1.15, h + 1.26, [L, .07, .07], 0xb9bfc0, [1, .8, 1.05, .6, .9]); const r = line.at(c); kit.face(line.Q(r, -L / 2, J - 1.1, h + .03), line.Q(r, L / 2, J - 1.1, h + .3), line.Q(r, L / 2, J + 1.3, h + .3), line.Q(r, -L / 2, J + 1.3, h + .03), null, null, [rgb(0x4a4c4c), rgb(0x141617), rgb(0x141617), rgb(0x4a4c4c)]); kit.box(c - L / 2 + .6, J, h + 2.95, [.14, .5, 1.7], 0x1d2422, [.9, .9, 1, .7, 1]); for (const u of ["+", "-"]) kit.card(c - L / 2 + .6 + (u === "+" ? .076 : -.076), J, h + 2.95, 1.45, .48, cell("exit"), u, 1); for (const x of [-.6, .6]) kit.box(c - L / 2 + .6, J + x, h + 4, [.05, 1.6, .05], 0x50585b, LIT); }
    // 股道另一側
    if (near) {
      const Jw = Math.max(-2.64, Math.min(...rows.map(r => r.near / 2)) < -2 ? -2.64 : -2.1, Math.max(...rows.map(r => r.near)) / 2), top = stone ? 1.75 : 3.3, uv = cell(stone ? "block" : "wallh"), ext = u => { let n = 0; for (; n < 18; n++) { const q = (u > 0 ? s1 : s0) + u * (n + 1) * PL, c = t.style.crossSection(q); if (!t.style.neighbors(q, c).some(b => { const J = b.delta * e.side; return J < -4.9 && J > -9 && Math.abs(b.y - c.y) < 1.2; })) break; } return n * PL; }, a0 = s0 - ext(-1), a1 = s1 + ext(1), wide = [], hx = stone ? 0xa19d94 : 0xd3d6d4;
      for (let i = 0, n = Math.round((a1 - a0) / 5); i <= n; i++) wide.push(line.at(mix(a0, a1, i / n)));
      kit.panels(a0, a1, PL, Jw, -.42, top, uv, 1, stone ? .7 : .74, 1, !stone); kit.panels(a0, a1, PL, Jw - .14, -.42, top, uv, -1, .7, .95, !stone); kit.band(wide, f(Jw - .16, top), f(Jw + .02, top), rgb(hx)); kit.band(wide, f(Jw + .02, top - .09), f(Jw + .02, top), rgb(hx, .94));
      if (stone) { grid(s0 + 1, s1 - 1, 5, e.s, s => kit.box(s, Jw - .05, 2.7, [.26, 1.95, .24], 0x8f9493, [.9, .7, null, null, .8])); for (const [K0, K1, c] of [[3.62, 4.75, 0xa9a59c]]) { kit.band(rows, f(Jw + .06, K0), f(Jw + .06, K1), rgb(c, .82), rgb(c)); kit.band(rows, f(Jw - .2, K0), f(Jw - .2, K1), rgb(c, .8), rgb(c, .95)); kit.band(rows, f(Jw - .2, K0), f(Jw + .06, K0), rgb(c, .5)); kit.band(rows, f(Jw - .2, K1), f(Jw + .06, K1), rgb(c)); } }
      else for (let s = a0; s <= a1 + .1; s += PL) kit.box(s, Jw + .03, 1.46, [.13, 3.8, .15], 0xe6e8e5, [.96, .7, 1, null, .84], .8);
      grid(s0 + 2, s1 - 2, 10, e.s + 1.25, s => { const y = stone ? 4.18 : 2.42, j = Jw + (stone ? .1 : .13); kit.box(s, j, y, [1.72, .6, .05], 0xf4f4f1, [1, .8, 1, .7, .9]); kit.card(s, j + .03, y, 1.44, .56, cell("name"), 1, 1); });
    }
    if (hall && !t.stations25?.[idx]?.extraPlatforms) {
      const X = -5, uvB = (r, i, J) => [r.s / 1.6, J / 1.6], out = 170, long = []; for (let s = s0 - out; s <= s1 + out; s += 5) long.push(line.at(s)); bed.band(long, f(-1.7, -.2), f(X - 1.6, -.2), rgb(0xffffff), rgb(0xffffff), uvB); bed.band(long, f(X - 1.6, -.2), f(X - 3, -1.3), rgb(0xffffff), rgb(0xffffff, .7), uvB); for (const q of [-.7535, .7535]) { kit.band(long, f(X + q - .036, .02), f(X + q + .036, .02), rgb(0xc9ccce)); for (const y of [-.036, .036]) kit.band(long, f(X + q + y, -.17), f(X + q + y, .02), rgb(0x6b4a38, .8), rgb(0x7d5a45)); }
      if (!LOW) for (let s = s0 - 60; s < s1 + 60; s += .9) kit.box(s, X, -.15, [.24, .08, 2.5], 0xb7b3a8, [null, .8, 1, null, .74]);
      uproot(job, long, [-8.4, -2.3], [-1.2, 6]);
    }
    if (far && !t.stations25?.[idx]?.extraPlatforms) {
      // 對面月台：同一型雨棚倒過來
      const m = rows.map(r => r.far), J2 = m.reduce((a, x) => a + x, 0) / m.length - 1.76, W2 = 7, C = [J2 + .55, roof[0]], D = [J2 - W2 - .7, roof[1]], c2 = J2 - W2 * .57;
      floor.band(rows, f(J2, h), f(J2 - W2, h), rgb(0xffffff), rgb(0xffffff), (r, i, J) => [r.s / 3.2, 1 - (J2 - J) / 8]); kit.band(rows, f(J2, h - .32), f(J2, h), rgb(0xb9b6ad, .86), rgb(0xd5d2c9)); kit.band(rows, f(J2 - .06, -.7), f(J2 - .06, h - .32), rgb(0x77746c, .55), rgb(0x8f8b82, .8)); if (!LOW || hall) kit.panels(s0, s1, PL, J2 - W2 + .12, h + .1, h + 1.3, cell("fence"), 1, .9); kit.band(rows, f(J2 - W2, -.9), f(J2 - W2, h), rgb(0xa9a69d));
      canopy(b, rows, C, D, { ...o, rails: hall ? [c2 - 1.4, c2 + 1.4] : [c2 + 2.7, c2 - 2.2], lamp: J2 - .75 });
      for (const s of posts) hall ? twin(s, c2, true) : tree(kit, s, c2, h, C, D, steel, -1); if (hall) { kit.band(rows, f(J2 - .12, h + 3.85), f(J2 - .12, h + 4.2), rgb(0xe9ebe8)); posts.forEach((s, i) => { if (i % 2) { kit.box(s + 3, c2 + 1.4, h + 1.45, [.46, 2.9, .16], 0x1b2436, [1, .8, 1, null, .9]); kit.card(s + 3, c2 + 1.49, h + 1.98, .44, 1.3, cell("pylon"), 1, 1); } }); }
      b.J2 = J2;
    }
    for (const m of g.children) if (m.isInstancedMesh && m.material?.name !== "hsrYard" || m.name === "platform-back133") veil(job, m);
    const add = (kt, mat, name, cast) => { const m = kt.mesh(mat, "platform-st6-" + name); if (!m) return; m.castShadow = !!cast; m.receiveShadow = !mat.isMeshBasicMaterial; job.add(m); };
    add(kit, lambert(map), "parts", true); const fl = /新竹|台中|左營/.test(spec.name) ? "hsr" : "hsr2"; add(floor, lambert(sheet("floor-" + fl, 512, 1024, FLOOR[fl], true)), "floor"); add(deck, lambert(sheet("deck" + hall, 256, 256, DECK(hall ? ["#eceeeb", "#e2e5e2", "#d2d6d4"] : ["#9aa19f", "#868e8c", "#6b7577"]), true)), "deck", true); add(light, basic(map), "light"); add(bed, lambert(sheet("ballast", 256, 256, BALLAST, true)), "bed");
    job.info = { rows: rows.length, near, far: b.J2 && +b.J2.toFixed(1), w: +w.toFixed(1) };
    const rp = dice(spec.code + "people"), n = FINE ? 50 : LOW ? 11 : 24, clear = (s, J) => !posts.some(q => Math.abs(q - s) < 1.1 && Math.abs(J - Jc) < 1) && ![-52, 48].some(q => Math.abs(s - e.s - q) < 6.6 && J > d + w - 3.4);
    const all = groups(rp, s0 + 6, s1 - 6, n, () => d + 1.95, () => d + Math.min(w - 1.6, 4.6), h, 0, (s, J) => clear(s, J) && !(s > stop - 34 && s < stop + 8 && J < d + 1.9));
    if (hall && b.J2) all.push(...groups(rp, s0 + 6, s1 - 6, Math.round(n * .6), () => b.J2 - 1.8, () => b.J2 - 3.2, h, Math.PI, () => true));
    crowd(job, all, spec.code); return true;
  }

  // ───────────────────────── 高鐵地下站 ─────────────────────────
  // 台北、南港：不鏽鋼玻璃矮圍欄、米灰天花板、黑底車廂號吊牌、深色地坪；板橋：磁磚柱、出口牌、混凝土側牆；
  // 桃園：白牆板配薄荷綠橫帶、直立站名。南港查不到月台照片，沿用台北。
  function underHsr(job) {
    const { t, e, g, line } = job, spec = e.spec, d = e.d, h = e.h, idx = e === t.style.to ? 1 : 0, nm = spec.name, bq = nm === "板橋", ty = nm === "桃園", F = 7, yC = h + 3.55, stop = (idx ? t.s90b : t.s90a) ?? e.s + e.cap - 3, yard = t.stations25?.[idx], room = yard?.yardRoom, Jw = room ? -room[1] : -3.06;
    const end = u => { let o = 2 * Math.round(e.s / 2); while (Math.abs(o + u - e.s) < e.cap) o += u * 2; return o; }, s0 = end(-1) + 1.1, s1 = end(1) - 1.1, step = LOW ? 10 : 5, rows = [];
    for (let i = 0, n = Math.round((s1 - s0) / step); i <= n; i++) { const r = { ...line.at(mix(s0, s1, i / n)) }; Object.assign(r, around(t, e, r)); if (yard?.islandGap?.(r.s)) r.isl = yard.islandGap(r.s); delete r.opp; rows.push(r); }
    const isl = smooth(rows, "isl", null), w0 = t.stations25?.[idx]?.width || e.w, island = isl || /island/.test(spec.layout || ""), w = ty || bq ? Math.max(w0, 6.6) : w0; for (const r of rows) { r.edge = island ? isl ? Math.max(r.isl - 1.82, d + 1.4) : d + 9.6 : null; r.wall = d + w; }
    const K = () => new Kit(line), kit = K(), tile = K(), floor = new Kit(line, true), ceil = K(), light = K(), conc = K(), glass = K(), f = (J, K) => () => [J, K], mid = r => r.edge ? (d + r.edge) / 2 : r.wall, uvC = (r, i, J) => [r.s / 2.4, J / 2.4], b = { kit, light, s0, s1 };
    const q = ty ? [1.6, 3.4] : bq ? [1.2, 1.2] : [1.2, 1.7], uvT = (r, i, J, K) => [r.s / q[0], (K - h) / q[1]], uvB = (n, w, H) => [[0, 0], [w / q[0], 0], [w / q[0], H / q[1]], [0, H / q[1]]], WALL = ty ? 0xffffff : 0xfffaf0;
    floor.band(rows, f(d, h), r => [mid(r), h], rgb(0xffffff, .96), rgb(0xffffff, .82), (r, i, J) => [r.s / 3.2, 1 - (J - d) / 8]); kit.band(rows, f(d, h - .3), f(d, h), rgb(0x8f8d86, .7), rgb(0xd9d7cf, .9)); kit.band(rows, f(d, -.9), f(d, h - .3), rgb(0x3a3937, .4), rgb(0x55534f, .7));
    ceil.band(rows, f(d - .3, yC), f(d + 1.5, yC), rgb(UP, .93), rgb(UP, .78), uvC); ceil.band(rows, f(d + 1.5, yC), r => [mid(r), yC], rgb(UP, .78), rgb(UP, .68), uvC); kit.band(rows, f(d - .3, yC - .03), f(d - .3, F), rgb(0x9b9a94, .66), rgb(DARK, .6)); lampRow(kit, light, rows, () => d, yC - .05, bq ? -.06 : .35, bq ? .3 : .75, null);
    if (rows[0].edge) {
      floor.band(rows, r => [mid(r), h], r => [r.edge, h], rgb(0xffffff, .82), rgb(0xffffff, .96), (r, i, J) => [r.s / 3.2, 1 - (r.edge - J) / 8]); ceil.band(rows, r => [mid(r), yC], r => [r.edge + .3, yC], rgb(UP, .68), rgb(UP, .9), uvC); lampRow(kit, light, rows, r => r.edge, yC - .05, -.75, -.35, null);
      kit.band(rows, r => [r.edge, h], r => [r.edge, -.6], rgb(0x6d6a63, .6), rgb(0x3a3733, .4)); kit.band(rows, r => [r.edge, -.6], r => [room?.[0] ?? (r.edge + 4.9), -.6], rgb(0x57534c, .3)); conc.band(rows, r => [room?.[0] ?? (r.edge + 4.9), -.6], r => [room?.[0] ?? (r.edge + 4.9), F], rgb(0xffffff, .62), rgb(0xffffff, .3), (r, i, J, K) => [r.s / 4, K / 4]); kit.band(rows, r => [r.edge + .3, yC], r => [r.edge + .3, F], rgb(DARK, .8));
    } else { tile.band(rows, r => [r.wall, h], r => [r.wall, yC], rgb(WALL, .86), rgb(WALL, .96), uvT); let n = 0; grid(s0 + 5, s1 - 5, 7.5, e.s + 3, s => { const j = d + w - .04, k = n++ % 4; if (k === 0) { if (ty) { kit.box(s, j, h + 1.9, [.62, 1.7, .04], 0xeceee9, LIT); kit.card(s, j - .03, h + 1.95, 1.7, .66, cell("name"), -1, 1); } else { kit.box(s, j, h + 2.1, [2.1, .84, .06], 0xf4f4f1, LIT); kit.card(s, j - .04, h + 2.1, 1.95, .76, cell("name"), -1, 1); } } else if (k === 1) kit.card(s, j, h + 1.05, 1.15, 2.1, cell("door"), -1, .92); else if (k === 2) { kit.box(s, j - .25, h + .43, [2.4, .06, .44], 0x8f9595, [.9, .7, 1, .5, .8]); for (const q of [-.95, .95]) kit.box(s + q, j - .25, h + .2, [.06, .4, .4], 0x4d5355, LIT); } else { kit.box(s, d + 2.9, h + 1.45, [.16, 2.9, .46], 0x1b2436, [.9, .8, 1, null, 1]); for (const u of ["+", "-"]) kit.card(s + (u === "+" ? .086 : -.086), d + 2.9, h + 1.98, .44, 1.3, cell("pylon"), u, 1); } }); }
    // 柱子與樓梯間
    const posts = []; if (!ty) grid(s0 + 4, s1 - 4, 10, e.s + 5, s => { posts.push(s); const Js = rows[0].edge ? [d + 3.1, nearest(rows, s).edge - 3.1] : [d + 3.3]; if (Js.length > 1 && Js[1] - Js[0] < 2.4) Js.pop(); for (const J of Js) { tile.box(s, J, (h + yC) / 2, [1, yC - h, .9], WALL, [.8, .97, null, null, .9], .9, uvB); kit.box(s, J, h + .08, [1.04, .16, .94], 0x3f4446, [.6, .8, .7, null, .7]); } });
    if (rows[0].edge) grid(s0 + 20, s1 - 20, 40, e.s + 10, s => { const r = nearest(rows, s), jc = mid(r), D = clamp(r.edge - d - 8.4, 1.4, 3.4); if (r.edge - d < 9) return; for (const x of [-6, -2, 2, 6]) tile.box(s + x, jc, (h + yC) / 2, [4.004, yC - h, D], WALL, [.92, .92, null, null, .84], .9, uvB); kit.card(s - 4, jc - D / 2 - .03, h + 2.45, 1.9, .62, cell("exit"), -1, 1); kit.card(s + 4, jc - D / 2 - .03, h + 1.05, 1.15, 2.1, cell("door"), -1, .9); });
    // 出口吊牌與車廂號
    numbers(b, stop, /-b$/.test(t.id) ? -1 : 1, d + 1.5, h + 2.72, yC - h - 2.94);
    grid(s0 + 9, s1 - 9, 30, e.s + 9, s => { kit.box(s, d + 3.4, h + 2.85, [.14, .5, 1.6], 0x1d2422, [.9, .9, 1, .7, 1]); for (const u of ["+", "-"]) kit.card(s + (u === "+" ? .076 : -.076), d + 3.4, h + 2.85, 1.45, .48, cell("exit"), u, 1); for (const x of [-.6, .6]) kit.box(s, d + 3.4 + x, (h + 3.1 + yC) / 2, [.05, yC - h - 3.1, .05], 0x50585b, LIT); });
    // 不鏽鋼玻璃矮圍欄：車門的位置留口
    if (!ty && !bq) { const doors = []; for (let i = 0; i < 12; i++) for (const q of [-10.805, 10.805]) doors.push(stop - 12.6 - i * 25 + q); doors.sort((a, b) => a - b); let a = s0 + .6; const J = d + .3; for (const p of [...doors, s1 + 1]) { const z = Math.min(p - 1.05, s1 - .6); if (z - a > .5) { const n = Math.max(1, Math.round((z - a) / 1.9)), L = (z - a) / n; for (let i = 0; i <= n; i++) kit.box(a + i * L, J, h + .56, [i && i < n ? .05 : .16, 1.12, .1], 0xb4babb, [.95, .8, 1, null, .84], .8); for (let i = 0; i < n; i++) { const c = a + (i + .5) * L; kit.box(c, J, h + 1.11, [L, .07, .09], 0xd3d8d8, [1, .8, 1.05, .6, .9]); kit.box(c, J, h + .1, [L, .12, .06], 0x8c9394, LIT); const r = line.at(c); glass.face(line.Q(r, -L / 2, J, h + .16), line.Q(r, L / 2, J, h + .16), line.Q(r, L / 2, J, h + 1.06), line.Q(r, -L / 2, J, h + 1.06), rgb(0xa9c4c6)); } } a = p + 1.05; } }
    // 股道另一側：混凝土牆、電纜架與小燈
    conc.band(rows, f(Jw, -.9), f(Jw, F), rgb(0xffffff, .82), rgb(0xffffff, .36), (r, i, J, K) => [r.s / 4, K / 4]); kit.band(rows, f(Jw, F), r => [room?.[0] ?? ((r.edge ?? r.wall) + 5), F], rgb(DARK, .7)); for (const [y, q] of [[.62, .07], [.8, .07], [3.86, .045], [3.98, .045]]) kit.band(rows, f(Jw + .09, y), f(Jw + .09, y + q), rgb(0x1f2224, .8)); if (!LOW) grid(s0 + 1, s1 - 1, 3.2, e.s, s => { kit.box(s, Jw + .06, .74, [.05, .44, .12], 0x4c5153, LIT); kit.box(s, Jw + .05, 3.94, [.04, .24, .08], 0x4c5153, LIT); }); grid(s0 + 4, s1 - 4, 16, e.s, s => { kit.box(s, Jw + .1, 3.3, [.9, .14, .12], 0x8b8f8f, LIT); light.card(s, Jw + .17, 3.3, .8, .08, [W0[0], W0[1], W0[0], W0[1]], 1, 1.1); });
    for (const [r, x] of [[rows[0], .02], [rows.at(-1), -.02]]) { const Q = (J, K) => line.Q(r, -x, J, K), z = r.edge ?? r.wall, p = [[d - .3, h], [z, h], [z, yC], [d - .3, yC]]; tile.face(...p.map(v => Q(...v)), rgb(WALL, .84), p.map(([J, K]) => [J / q[0], (K - h) / q[1]])); kit.face(...[[d - .3, yC], [z, yC], [z, F], [d - .3, F]].map(v => Q(...v)), rgb(DARK, .7)); const u = x > 0 ? "+" : "-", o = x * 2.5; kit.card(r.s + o, d + 2.4, h + 1.05, 1.15, 2.1, cell("door"), u, .9); kit.card(r.s + o, d + 1.2, h + 1.6, .42, .48, cell("stop"), u, 1); }
    // 原本的站房收起來，隧道口的牆面壓暗
    for (const m of g.children) if (m.isInstancedMesh && m.material?.name !== "hsrYard" || m.name === "platform-back133") veil(job, m); else if (m.name === "hall-edge") { const c = m.geometry.attributes.color, old = c.array.slice(); for (let i = 0; i < c.array.length; i++) c.array[i] = old[i] * .07; c.needsUpdate = true; job.undo.push(() => { c.array.set(old); c.needsUpdate = true; }); }
    const map = signs(spec, true, job), M = (kt, mat, name) => { const m = kt.mesh(mat, "platform-st6-" + name); if (m) job.add(m); return m; }, fl = ty ? "hsrty" : bq ? "hsrbq" : "hsrug";
    M(kit, basic(map), "parts"); M(tile, basic(ty ? sheet("mint", 256, 512, MINT, true) : bq ? sheet("tile", 256, 256, TILE, true) : sheet("panel", 256, 256, PANEL, true)), "tile"); M(floor, basic(sheet("floor-" + fl, 512, 1024, FLOOR[fl], true)), "floor"); M(ceil, basic(sheet("ceil", 256, 256, CEIL, true)), "ceil"); M(conc, basic(sheet("conc-wall", 512, 512, CONC, true)), "bed"); M(light, basic(map, { fog: false }), "light"); const gl = M(glass, basic(null, { transparent: true, opacity: .2, depthWrite: false }), "glass"); if (gl) gl.renderOrder = 2;
    job.info = { rows: rows.length, isl, w: +w.toFixed(1) };
    const rp = dice(spec.code + "people"), n = FINE ? 52 : LOW ? 11 : 24, free = (s, J) => !(J > d + 2.4 && J < d + 4 && posts.some(p => Math.abs(p - s) < 1)), J = q => s => q(nearest(rows, s));
    const all = groups(rp, s0 + 8, s1 - 8, n, () => d + 1.75, J(r => d + Math.min((r.edge ?? r.wall) - d - .6, 4.6)), h, 0, (s, J) => free(s, J) && !(s > stop - 34 && s < stop + 8 && J < d + 1.9)); if (rows[0].edge) all.push(...groups(rp, s0 + 10, s1 - 10, Math.round(n * .5), J(r => r.edge - 2.6), J(r => r.edge - 1.7), h, Math.PI, () => true));
    crowd(job, all, spec.code); return true;
  }
  // ───────────────────────── 捷運高架站與林鐵站 ─────────────────────────
  // 月台上已經有的東西（人、柱子、椅子、看板）記在 0.4 公尺的格子裡，新來的人只站空格；順便量出月台實際從哪裡到哪裡，
  // 並把月台面畫進 0.2 公尺的格子：腳下沒有地板的地方不站人
  // 一塊一塊擺出來的月台：頂面跟月台同高的是地板，站得到人那個高度的是柱子、椅子、玻璃。
  // 板子可能很長、也可能跟彎的軌道斜著放，所以照它真正的位置和角度去鋪，不當成跟軌道平行
  function* blocks(rows, side, h, meshes, floor, wall) {
    const find = finder(rows, side); let k = 0;
    for (const m of meshes) {
      const q = m.instanceMatrix.array;
      for (let i = 0; i < m.count; i++) {
        if (++k % 120 === 0) yield;
        const o = i * 16, X = Math.hypot(q[o], q[o + 1], q[o + 2]), Y = Math.hypot(q[o + 4], q[o + 5], q[o + 6]), Z = Math.hypot(q[o + 8], q[o + 9], q[o + 10]), [, j, K] = find(q[o + 12], q[o + 13], q[o + 14]), top = K + Y / 2 - h;
        const put = Math.abs(top) < .08 ? floor : top > .25 && top - Y < 1.7 && Y > .04 ? wall : null; if (!put || j < -Math.max(X, Z) || j > 16 + Math.max(X, Z)) continue;
        const e = put === floor ? .15 : .35, nx = Math.ceil(X / e) || 1, nz = Math.ceil(Z / e) || 1; let A, B;
        for (let z = 0; z <= nz; z++) {
          // 每兩公尺重新對一次軌道，彎的地方才對得準
          if (z % Math.ceil(2 / e) === 0) { const p = z / nz - .5, r = (p, u) => find(q[o + 12] + q[o + 8] * p + q[o] * u, q[o + 13], q[o + 14] + q[o + 10] * p + q[o + 2] * u); A = [r(p, -.5), r(p, .5), z]; const w = Math.min(nz, z + Math.ceil(2 / e)); B = [r(w / nz - .5, -.5), r(w / nz - .5, .5), w]; }
          const t = B[2] > A[2] ? (z - A[2]) / (B[2] - A[2]) : 0;
          for (let x = 0; x <= nx; x++) { const u = x / nx, s = mix(mix(A[0][0], A[1][0], u), mix(B[0][0], B[1][0], u), t), J = mix(mix(A[0][1], A[1][1], u), mix(B[0][1], B[1][1], u), t); if (J >= 0 && J < 16) put(s, J); }
        }
      }
    }
  }
  function* taken(rows, side, d, h, meshes, boxes = []) {
    const set = new Set(), deck = new Set(), cell = (u, v) => Math.floor(u / .2) * 128 + Math.floor(v / .2), span = [1e9, -1e9], n = rows.length - 1, a = rows[0], b = rows[n], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, step = (b.s - a.s) / n;
    for (const m of meshes) {
      const p = m.geometry.attributes.position, e = m.matrixWorld.elements, lo = Math.min(...rows.map(r => r.y)) + h - .1, hi = Math.max(...rows.map(r => r.y)) + h + 1.75, at = new Float32Array(p.count * 3).fill(NaN);
      for (let i = 0; i < p.count; i++) {
        if (i % 20000 === 19999) yield;
        const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), y = e[1] * X + e[5] * Y + e[9] * Z + e[13]; if (y < lo - 2 || y > hi + 2) continue;
        const x = e[0] * X + e[4] * Y + e[8] * Z + e[12], z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; let k = Math.round(clamp(((x - a.x) * dx + (z - a.z) * dz) / L2) * n), r, l;
        for (let t = 0; t < 4; t++) { r = rows[k]; l = -(x - r.x) * r.n - (z - r.z) * r.c; const q = clamp(k + Math.round(l / step), 0, n); if (q === k) break; k = q; }
        const J = side * ((x - r.x) * r.c - (z - r.z) * r.n); at[3 * i] = r.s + l - a.s; at[3 * i + 1] = J; at[3 * i + 2] = y - r.y - h; if (y > r.y + h + 1.75) continue; if (y < r.y + h + .3) { if (Math.abs(y - r.y - h) < .06 && J > d - .1 && J < d + 1.4) { span[0] = Math.min(span[0], r.s + l); span[1] = Math.max(span[1], r.s + l); } continue; } if (J > 0 && J < 16) set.add(Math.round((r.s + l - a.s) / .4) * 64 + Math.round(J / .4));
      }
      const I = m.geometry.index?.array; if (!I) continue;
      for (let i = 0; i < I.length; i += 3) {
        if (i % 60000 === 59997) yield;
        const [u, v, w] = [3 * I[i], 3 * I[i + 1], 3 * I[i + 2]], A = at[u], B = at[u + 1], C = at[v], D = at[v + 1], E = at[w], F = at[w + 1], ka = at[u + 2], kb = at[v + 2], kc = at[w + 2];
        // 大片的牆、欄杆、玻璃只有角落有頂點：拿三個高度去切，切到的線也算佔住
        if (Math.max(A, C, E) - Math.min(A, C, E) > .5 || Math.max(B, D, F) - Math.min(B, D, F) > .5) for (const K of [.55, 1, 1.45]) {
          const q = []; for (const [a, b, k, c, d, m] of [[A, B, ka, C, D, kb], [C, D, kb, E, F, kc], [E, F, kc, A, B, ka]]) if (k < K !== m < K) { const t = (K - k) / (m - k); q.push(a + (c - a) * t, b + (d - b) * t); }
          if (q.length === 4) for (let t = 0, n = Math.ceil(Math.hypot(q[2] - q[0], q[3] - q[1]) / .3); t <= n; t++) { const J = mix(q[1], q[3], t / (n || 1)); if (J > 0 && J < 16) set.add(Math.round(mix(q[0], q[2], t / (n || 1)) / .4) * 64 + Math.round(J / .4)); }
        }
        const area = (C - A) * (F - B) - (E - A) * (D - B); if (!(Math.abs(ka) < .06 && Math.abs(kb) < .06 && Math.abs(kc) < .06 && Math.abs(area) > .02)) continue;
        for (let u = Math.floor(Math.min(A, C, E) / .2) * .2 + .1; u < Math.max(A, C, E); u += .2) for (let v = Math.max(0, Math.floor(Math.min(B, D, F) / .2) * .2) + .1; v < Math.min(20, Math.max(B, D, F)); v += .2) {
          const p = ((C - u) * (F - v) - (E - u) * (D - v)) / area, q = ((E - u) * (B - v) - (A - u) * (F - v)) / area; if (p > -.01 && q > -.01 && p + q < 1.01) deck.add(cell(u, v));
        }
      }
    }
    yield* blocks(rows, side, h, boxes, (s, J) => deck.add(cell(s - a.s, J)), (s, J) => set.add(Math.round((s - a.s) / .4) * 64 + Math.round(clamp(J, 0, 16) / .4)));
    const foot = (s, J) => deck.size < 200 || [[0, 0], [.4, 0], [-.4, 0], [0, .4], [0, -.4]].every(([u, v]) => deck.has(cell(s - a.s + u, J + v)));
    return { span: span[1] - span[0] > 20 ? span : null, deck: deck.size, on: (s, J) => J >= 0 && deck.has(cell(s - a.s, J)), foot, free: (s, J) => { const i = Math.round((s - a.s) / .4), j = Math.round(J / .4); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) if (set.has((i + u) * 64 + j + v)) return false; return true; } };
  }
  // 只印了一面的牌子（月台兩端的大站名牌、對面那側的方向牌），另一面原本是空白的：把同一張圖翻過來貼上去
  function backs(root, find, d) {
    const art = root.children.find(m => / art$/.test(m.name)); if (!art) return null;
    const p = art.geometry.attributes.position, u = art.geometry.attributes.uv, m = art.matrixWorld.elements, P = [], U = [], I = [], W = (i, q) => { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i); return find(m[0] * X + m[4] * Y + m[8] * Z + m[12], m[1] * X + m[5] * Y + m[9] * Z + m[13], m[2] * X + m[6] * Y + m[10] * Z + m[14]); };
    for (let i = 0; i + 3 < p.count; i += 4) {
      const q = [0, 1, 2, 3].map(k => W(i + k)), wide = Math.abs(q[1][1] - q[0][1]), long = Math.abs(q[1][0] - q[0][0]), K = q[0][2]; if (K < 2.9) continue;
      const end = wide > 4 && long < .4, far = long > 2 && wide < .3 && q[1][0] < q[0][0] && q[0][1] > d + 2.4 && q[2][2] - K < .8; if (!end && !far) continue;
      const e = [p.getX(i + 1) - p.getX(i), p.getZ(i + 1) - p.getZ(i)], l = Math.hypot(...e), t = end ? .135 : .096, n = [e[1] / l * t, -e[0] / l * t], b = P.length / 3;
      for (const [k, v] of [[1, 0], [0, 1], [3, 2], [2, 3]]) { P.push(p.getX(i + k) + n[0], p.getY(i + k), p.getZ(i + k) + n[1]); U.push(u.getX(i + v), u.getY(i + v)); } I.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    if (!I.length) return null; const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(U, 2)); g.setIndex(I); const o = new T.Mesh(g, art.material); o.name = "月台 背面"; return o;
  }
  // ───────────────────────── 對面那座側式月台 ─────────────────────────
  // 兩座側式月台夾著兩股軌道的站，圖包與專屬模型都只蓋自己停的這一座。對面那座拿自己這座繞兩股中間轉半圈擺過去，
  // 前後左右跟著對面那股軌道走，彎的站才貼得準。上下疊的站（中和、橋和、中原）旁邊沒有同高的股道，不會蓋。
  // 月台視角照各站平面圖自己蓋兩座，那邊不套。
  // 同側、錯位及多股站場不能把本站月台旋轉半圈。範圍取雙向路徑及月台輪廓的
  // 局部投影（© OpenStreetMap contributors），沿實際股距收窄，門側不受副月台影響。
  function companion(job) {
    if (SEAT(job)) return;
    const { t, e, sc, line } = job, id = t.id, code = e.spec?.code, a = id.endsWith("-a");
    const kit = new Kit(line), tram = t.style.family === "tram", h = e.h, ug = t.kind(e.s) === 2;
    function deck(lo, hi, offset = 0, cap = e.cap, island = false) {
      const rows = [], center = e.s + offset;
      for (let i = 0, n = Math.ceil(cap); i <= n; i++) {
        const s = center + cap * (2 * i / n - 1), r = line.at(s), q = t.style.crossSection(s);
        const ways = t.style.neighbors(s, q).filter(o => Math.abs(o.y - r.y) < 1.6);
        const near = d => ways.reduce((x, o) => Math.abs(o.delta - d) < Math.abs(x - d) ? o.delta : x, d + 2);
        const snap = d => { const v = near(d); return Math.abs(v - d) < 1.95 ? v : d; };
        let L = typeof lo === "function" ? lo(snap) : lo, R = typeof hi === "function" ? hi(snap) : hi;
        if (R - L < 1.05) throw Error("副月台侵入軌道 " + id + code);
        if (e.side < 0) [L, R] = [-R, -L];
        rows.push({ ...r, L, R });
      }
      const edge = (side, x, y) => r => [r[side] + x, y];
      const left = (x, y) => edge("L", x, y), right = (x, y) => edge("R", x, y);
      const base = t.kind(e.s) === 0 ? -1 : -.38, roof = h + (tram ? 3.05 : 4.2);
      kit.band(rows, left(0, base), left(0, h), rgb(0x625d59), rgb(0xc0b9ac));
      kit.band(rows, right(0, h), right(0, base), rgb(0xc0b9ac), rgb(0x625d59));
      kit.band(rows, left(0, h), right(0, h), rgb(0xd5cfc5), rgb(0xbab9b7));
      for (const pos of [left, right]) {
        const sign = pos === left ? 1 : -1;
        kit.band(rows, pos(.18 * sign, h + .009), pos(.29 * sign, h + .009), rgb(0xffc14a));
        kit.band(rows, pos(.43 * sign, h + .008), pos(.65 * sign, h + .008), rgb(0xeac77b));
      }
      const canopy = rows.slice(2, -2);
      if (!ug) {
        kit.band(canopy, left(0, roof), right(0, roof), rgb(0xe4e5dd));
        for (const pos of [left, right]) kit.band(canopy, pos(0, roof - .22), pos(0, roof), rgb(0x617b89));
      }
      for (let i = 4; i < rows.length - 3; i += tram ? 4 : 6) {
        const { s, L, R } = rows[i], col = island ? (L + R) / 2 : (Math.abs(L) > Math.abs(R) ? L + .32 : R - .32);
        kit.box(s, col, (roof + h) / 2, [.21, roof - h, .21], 0x82949c);
        kit.box(s, (L + R) / 2, roof - .19, [.22, .32, R - L], 0x828c94);
        kit.box(s + .4, (L + R) / 2, roof - .09, [2.5, .1, .18], 0xfff6da);
      }
    }
    if (id.startsWith("krtc-C-") && /^(C21A|C21)$/.test(code)) {
      if (a) deck(s => s(-6.2) - 4.4, s => s(-6.2) - 1.42);
      else deck(s => s(-6.2) + 1.42, s => Math.min(-1.42, s(-6.2) + 4.4));
    } else if (id.startsWith("krtc-C-") && /^C(2[4-9]|3[01])$/.test(code)) {
      // 大順路兩方向均停在路口前方的左側，另一座在路口的另一端。
      const [offset, cap] = { C24: [108, 21], C25: [107, 22], C26: [112, 22], C27: [88, 20],
        C28: [87, 20], C29: [93, 20], C30: [99, 15], C31: [87, 17] }[code];
      const d = code === "C24" ? -7.4 : -6.2;
      deck(s => s(d) + 1.43, s => Math.min(-1.43, s(d) + 4.38), offset, cap);
    } else if (id.startsWith("ntalrt-K-") && code === "K06") {
      if (a) deck(s => s(-13.5) - 4.45, s => s(-13.5) - 1.45);
      else deck(s => s(-13.5) + 1.45, s => s(-5.2) - 1.45, 0, 20, true);
    } else if (id.startsWith("tymc-A-") && code === "A1") {
      if ([170432840, 198163706].includes(Number(t.style.at(e.s).way))) {
        deck(s => s(-24.4) + 1.78, s => s(-5.7) - 1.78, 0, e.cap, true);
      } else deck(s => s(24.4) + 1.78, s => s(43.2) - 1.78, 0, e.cap, true);
    } else if (id.startsWith("tymc-A-") && (code === "A3" || code === "A11")) {
      const span = code === "A3" ? (a ? 14.35 : 13.05) : (a ? 10.85 : 12.65);
      deck(s => s(-4.2)-span+1.75, s => s(-4.2)-1.75, 0, e.cap, true);
    } else if (id.startsWith("tymc-A-") && code === "A9") {
      const through = ["111203717","447950984"].includes(t.style.at(e.s).way);
      const d = through ? (a ? -8.45 : -9.25) : -13.33;
      deck(d-6.75,d-1.75,0,54);
    } else if (id.startsWith("tymc-A-") && code === "A17") {
      deck(s => s(-14) + 1.78, s => s(-4.5) - 1.78, -13.4, 43, true);
    } else if (id.startsWith("tymc-A-") && code === "A8") {
      // 普通車停外股、直達車停內股。
      const shift = e.side > 0 ? (a ? 10.9 : 12) : 0;
      deck(s => s(-30.3 + shift) + 1.78, s => s((a ? -18.3 : -19.4) + shift) - 1.78, 0, 48, true);
    } else if (id.startsWith("mrt-R") && code === "R22") {
      if (id.startsWith("mrt-R_XBT-")) {
        if (a) deck(-26.5, -23.1);
        else deck(23.1, 26.5);
      } else if (a) {
        deck(s => s(5) + 1.78, s => s(17.4) - 1.78, 0, 72, true);
        deck(24.2, 27.8);
      } else if (e.side < 0) {
        deck(s => s(5) + 1.78, s => s(5) + 5);
        deck(-22.8, -19.1);
      } else {
        deck(-10.7, -6.94);
        deck(19.18, 22.5);
      }
    } else return;
    const mesh = kit.mesh(ug ? plain(null) : cloth(), "platform-st6-next");
    // 專站模型取代通用站時，仍共用這一座。和原站同時卸載，避免換段重複。
    sc.add(mesh); mesh.updateMatrixWorld(true); job.undo.push(() => drop(mesh));
    job.info = { ...job.info, extra: true };
  }
  const PAIRED = /^(mrt-(BR|R|Y)|tymc-A|tmrt-TG|krtc-KR|sanying-LB)-/;
  // 採用有效路徑的站碼。中間夾一座島台、錯位或共用軌道的站另依站場處理。
  function pair(job) {
    const { t, e } = job, id = t.id, code = e.spec?.code;
    if (SEAT(job) || !code) return false;
    if (id.startsWith("tymc-A-") && /^(A3|A9|A11)$/.test(code)) return false;
    if (t.style.family === "tram") {
      if (id.startsWith("krtc-C-")) return /^C([1-9]|1[0-9]|20|3[2-7])$/.test(code);
      if (id.startsWith("ntalrt-")) return /^K0[134578]$/.test(code);
      return /^V(0[2-7]|28)$/.test(code);
    }
    if (t.kind(e.s) === 2) return (/^mrt-G/.test(id) && /^G(02|03|13|15)$/.test(code))
      || (id.startsWith("tymc-A-") && /^(A7|A13)$/.test(code)) || (id.startsWith("krtc-KO-") && code === "O5");
    return (PAIRED.test(id) && e.spec.layout === "side") || (id.startsWith("tymc-A-") && code === "A18");
  }
  function facing(job) {
    const { t, e, line } = job; if (!pair(job)) return null;
    const code = e.spec.code, offset = code === "K04" ? -92.5 : 0;
    const half = Math.max(e.cap || 0, 20) + 40, rows = [], limit = code === "A13" ? 18 : code === "G02" ? 12 : 9.6;
    for (let s = e.s - half + offset; s <= e.s + half; s += 2) {
      const r = line.at(s), o = { s, x: r.x, y: r.y, z: r.z, c: r.c, n: r.n, gap: null, up: null };
      for (const b of t.style.neighbors(s, t.style.crossSection(s))) {
        const J = -b.delta * e.side;
        if (J > 2.6 && J < limit && Math.abs(b.y - r.y) < 1.6 && (o.gap == null || J < o.gap)) { o.gap = J; o.up = b.y - r.y; }
      }
      // 北門、七張支線和環狀線終端有方向缺少鄰股。補值取同一站反向車窗的投影。
      if (o.gap == null) o.gap = window.RideCrossovers?.opposite?.(t.id, code) ?? null;
      rows.push(o);
    }
    // 端點的鄰軌資料到站心為止，分母按這一段實際能取樣的長度算。
    const cover = rows.filter(r => Math.abs(r.s - e.s - offset) < half - 40);
    const visible = cover.filter(r => r.s >= 0 && r.s <= t.length);
    if (cover.filter(r => r.gap).length < Math.max(4, visible.length / 2)) return null;
    smooth(rows, "gap", 4); smooth(rows, "up", 0); rows.forEach((r, i) => { const p = rows[Math.max(0, i - 1)], q = rows[Math.min(rows.length - 1, i + 1)]; r.bend = Math.abs(p.c * q.n - p.n * q.c) / (q.s - p.s);
      // 對面那股軌道自己的方向：股道間距沿路在變的站，兩股並不平行
      const k = e.side * (q.gap - p.gap) / (q.s - p.s), w = Math.hypot(1, k); r.c2 = (r.c - k * r.n) / w; r.n2 = (r.n + k * r.c) / w; });
    const n = rows.length - 1, a = rows[0], b = rows[n], dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz, u = e.side;
    // 世界座標換成 [里程, J]，寫進 q
    const find = (x, z, q) => { let k = Math.round(clamp(((x - a.x) * dx + (z - a.z) * dz) / L2) * n), r, l; for (let i = 0; i < 5; i++) { r = rows[k]; l = -(x - r.x) * r.n - (z - r.z) * r.c; const m = clamp(k + Math.round(l / 2), 0, n); if (m === k) break; k = m; } q[0] = r.s + l; q[1] = u * ((x - r.x) * r.c - (z - r.z) * r.n); };
    const at = (s, o) => { const v = (s - a.s) / 2, k = clamp(Math.floor(v), 0, n - 1), f = v - k, p = rows[k], q = rows[k + 1]; for (const w in p) o[w] = p[w] + (q[w] - p[w]) * f; return o; };
    return { rows, find, at, offset, flip: s => 2 * e.s + offset - s };
  }
  // 換到下一段的時候，剛停的這一站會整座重蓋。兩段的座標只差一個平移、零件相同，到站時做好的對面月台直接搬過來，
  // 不然換段那一格要重算幾十萬個頂點，手機會頓一下。只留最近一站：通用的與專屬模型各一份
  const spare = new Map(), AXES = ["x", "y", "z"], first = m => { m.updateWorldMatrix(true, false); return new T.Vector3().fromBufferAttribute(m.geometry.attributes.position, 0).applyMatrix4(m.matrixWorld).toArray(); };
  function* across2(job, meshes, add, now, kind) {
    const { e, t } = job, o = job.face.at(e.s, {}), id = [t.id, e.spec?.code, e.spec?.name, e.side, e.d, e.w, e.cap, o.gap.toFixed(2), meshes.length].join("|"), old = kind && e === t.style.from && spare.get(kind);
    if (old?.id === id && old.parts.every(q => { const m = meshes[q.k], g = m.geometry.attributes.position; return g.count === q.count && (m.isInstancedMesh ? m.count === q.many : Math.hypot(...first(m).map((v, k) => v - o[AXES[k]] - q.at[k])) < 1.5); })) {
      spare.delete(kind);
      for (const q of old.parts) {
        const m = meshes[q.k];
        if (m.isInstancedMesh) { put(m, q.out.map(([i, Z]) => { Z = Z.slice(); Z[12] += o.x - old.x; Z[13] += o.y - old.y; Z[14] += o.z - old.z; return [i, Z]; }), add); continue; }
        skin(m, q, [q.O[0] + o.x - old.x, q.O[1] + o.y - old.y, q.O[2] + o.z - old.z], add);
      }
      job.info = { ...job.info, reuse: kind }; return;
    }
    const parts = []; yield* turn(job, meshes, add, now, parts);
    if (kind && e === t.style.to) { for (const q of parts) if (q.O) q.at = first(meshes[q.k]).map((v, k) => v - o[AXES[k]]); spare.set(kind, { id, x: o.x, y: o.y, z: o.z, parts }); }
  }
  // 合併網格與一塊一塊的零件，各自做成對面那一份
  function skin(m, q, O, add) {
    const g = m.geometry, o = new T.BufferGeometry(), same = Object.keys(g.attributes).filter(k => k !== "position" && k !== "normal" && !(k === "uv" && q.uv)); for (const k of same) o.setAttribute(k, g.attributes[k]);
    o.setAttribute("position", new T.BufferAttribute(q.P, 3)); if (q.R) o.setAttribute("normal", new T.BufferAttribute(q.R, 3)); if (q.uv) o.setAttribute("uv", new T.BufferAttribute(q.uv, 2)); o.setIndex(new T.BufferAttribute(q.keep, 1)); o.boundingSphere = new T.Sphere(new T.Vector3(...q.mid), q.r);
    const x = new T.Mesh(o, m.material); x.name = "月台 對面"; x.userData.same = same; x.renderOrder = m.renderOrder; x.castShadow = m.castShadow; x.receiveShadow = m.receiveShadow; add(x, O);
  }
  function put(m, out, add) {
    const x = new T.InstancedMesh(m.geometry, m.material, out.length), tone = new T.Color(), M = new T.Matrix4();
    out.forEach(([i, Z], k) => { x.setMatrixAt(k, M.fromArray(Z)); if (m.instanceColor) { m.getColorAt(i, tone); x.setColorAt(k, tone); } });
    x.name = "月台 對面"; x.renderOrder = m.renderOrder; x.castShadow = m.castShadow; x.receiveShadow = m.receiveShadow; add(x, null);
  }
  // meshes 是自己這座的零件；做好的交給 add。now 為真就一口氣做完，不然分幾格做
  function* turn(job, meshes, add, now, parts) {
    const { e } = job, F = job.face, { find, at, flip } = F, d = e.d, u = e.side, q = [0, 0], A = {}, B = {}, v = new T.Vector3(), M = new T.Matrix4(), E = M.elements, slab = job.t.kind(e.s) === 0, wall = [], lots = [];
    // 先量自己的屋頂往軌道上方伸到哪裡：對面的屋頂接到那裡為止，兩片才不會交叉
    let reach = 0;
    for (const m of meshes) {
      m.updateWorldMatrix(true, false); const w = m.matrixWorld.elements;
      if (m.isInstancedMesh) {
        const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const size = g.boundingBox.getSize(new T.Vector3()).toArray(), list = [];
        for (let i = 0; i < m.count; i++) {
          m.getMatrixAt(i, M); M.premultiply(m.matrixWorld); if (Math.abs(M.determinant()) < 1e-9) continue;
          find(E[12], E[14], q); at(q[0], A); let h = 0; for (let k = 0; k < 3; k++) h += Math.abs(E[k * 4] * A.c - E[k * 4 + 2] * A.n) * size[k] / 2;
          list.push({ i, s: q[0], J: q[1], h, E: E.slice() }); reach = Math.min(reach, q[1] - h);
        }
        lots.push([m, list, size]);
      } else {
        const shut = job.leaves?.find(l => l.attr === m.geometry.attributes.position)?.closed ?? m.geometry.attributes.position.array, N = shut.length / 3, S = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) { const x = shut[i * 3], y = shut[i * 3 + 1], z = shut[i * 3 + 2]; find(w[0] * x + w[4] * y + w[8] * z + w[12], w[2] * x + w[6] * y + w[10] * z + w[14], q); S[i * 3] = q[0] - e.s; S[i * 3 + 1] = q[1]; S[i * 3 + 2] = w[1] * x + w[5] * y + w[9] * z + w[13]; if (q[1] < reach) reach = q[1]; if (!now && i % 12000 === 11999) yield; }
        wall.push([m, S]);
      }
    }
    const G = at(e.s, {}).gap, least = Math.min(Math.max(-G / 2, -G - reach), d - .15);
    job.info = { ...job.info, face: +G.toFixed(2), reach: +reach.toFixed(2) };
    for (const [m, S] of wall) {
      const g = m.geometry, N = S.length / 3, P = new Float32Array(N * 3), src = g.attributes.normal, R = src && new Float32Array(N * 3), w = m.matrixWorld.elements, O = [w[12], w[13], w[14]], I = g.index?.array, C = I ? I.length : N, keep = [];
      for (let i = 0; i < N; i++) {
        const s = S[i * 3] + e.s, J = Math.max(S[i * 3 + 1], least); at(s, A); at(flip(s), B); const j = -B.gap - J;
        P[i * 3] = B.x + u * B.c * j - O[0]; P[i * 3 + 1] = B.y + B.up + S[i * 3 + 2] - A.y - O[1]; P[i * 3 + 2] = B.z - u * B.n * j - O[2];
        if (R) { const x = src.getX(i), z = src.getZ(i), c = -(A.c * B.c2 + A.n * B.n2), k = A.n * B.c2 - A.c * B.n2; R[i * 3] = x * c + z * k; R[i * 3 + 1] = src.getY(i); R[i * 3 + 2] = z * c - x * k; }
        if (!now && i % 12000 === 11999) yield;
      }
      // 整片都在軌道上方的不要；隔著兩股軌道看不到的小顆粒（導盲磚的點）也不要
      for (let i = 0; i < C; i += 3) { const a = I ? I[i] : i, b = I ? I[i + 1] : i + 1, c = I ? I[i + 2] : i + 2; if (S[a * 3 + 1] <= least && S[b * 3 + 1] <= least && S[c * 3 + 1] <= least) continue; let big = 0; for (let k = 0; k < 3; k++) big = Math.max(big, Math.abs(S[a * 3 + k] - S[b * 3 + k]), Math.abs(S[b * 3 + k] - S[c * 3 + k])); if (big > .09) keep.push(a, b, c); }
      if (!keep.length) continue; let uv = null;
      // 寫著往哪裡的牌子換成對向那一面：字圖裡兩個方向上下相鄰，差 186 格
      if (/ art$/.test(m.name) && g.attributes.uv) { const x = g.attributes.uv; uv = new Float32Array(x.count * 2); for (let i = 0; i < x.count; i++) { uv[i * 2] = x.getX(i); uv[i * 2 + 1] = x.getY(i); } for (let i = 0; i + 3 < x.count; i += 4) { let top = 0; for (let k = 0; k < 4; k++) top = Math.max(top, x.getY(i + k)); const row = (1 - top) * 2048, to = row < 20 ? 186 : row > 170 && row < 210 ? -186 : 0; if (to) for (let k = 0; k < 4; k++) uv[(i + k) * 2 + 1] -= to / 2048; } }
      at(e.s, B); const part = { k: meshes.indexOf(m), count: N, P, R, uv, keep: new Uint32Array(keep), O, mid: [B.x - O[0], B.y - O[1], B.z - O[2]], r: (e.cap || 60) + 45 + Math.abs(F.offset) }; parts.push(part); skin(m, part, O, add); if (!now) yield;
    }
    const k9 = e === job.t.style.to ? 1 : 0, ajar = job.t.stations25?.[k9]?.open || 0, doors = ajar ? (e.gap78 || window.rideDoors?.centers?.((k9 ? job.t.s90b : job.t.s90a) - e.s) || []) : [];
    for (const [m, list, size] of lots) {
      const out = [];
      for (const { i, s: s0, J, h, E: whole } of list) {
        if (J + h <= least + .02) continue; at(s0, A);
        // 一根十幾公尺以上的直欄杆，切成六公尺左右一段順著軌道排，彎的站才不會跨出月台邊
        let rod = -1, len = 0; for (let n = 0; n < 3; n++) { const l = Math.abs(whole[n * 4] * A.n + whole[n * 4 + 2] * A.c) * size[n]; if (l > len) { len = l; rod = n; } } const cuts = len > 12 ? Math.ceil(len / 6) : 1;
        for (let cut = 0; cut < cuts; cut++) {
          const s = s0 + ((cut + .5) / cuts - .5) * len, Z = whole.slice(); if (cuts > 1) for (let n = 0; n < 3; n++) Z[rod * 4 + n] /= cuts; let x = J;
          // 開著的月台門先關回去：門扇貼在門的正面，照門的中心往中間推
          let s1 = s; if (doors.length && J - d > .018 && J - d < .041 && Z[13] - A.y < e.h + 2.6) { const c = doors.reduce((b, p) => Math.abs(p - (s - e.s)) < Math.abs(b - (s - e.s)) ? p : b, 1e9); if (Math.abs(s - e.s - c) < 1.8) s1 -= Math.sign(s - e.s - c) * .85 * ajar; }
          // 跨到軌道上方太遠的（橫梁、屋頂板）裁短
          if (J - h < least) { let k = 0; const across = n => Z[n * 4] * A.c - Z[n * 4 + 2] * A.n; for (let n = 1; n < 3; n++) if (Math.abs(across(n)) * size[n] > Math.abs(across(k)) * size[k]) k = n; const f = (J + h - least) / (2 * h), step = (h - f * h) / (u * across(k)); x = J + h - f * h; Z[13] += Z[k * 4 + 1] * step; for (let n = 0; n < 3; n++) Z[k * 4 + n] *= f; }
          at(flip(s1), B); const j = -B.gap - x, c = -(A.c * B.c2 + A.n * B.n2), k = A.n * B.c2 - A.c * B.n2, y = Z[13] - A.y;
          for (let n = 0; n < 12; n += 4) { const X = Z[n], W = Z[n + 2]; Z[n] = X * c + W * k; Z[n + 2] = W * c - X * k; }
          Z[12] = B.x + u * B.c * j; Z[13] = B.y + B.up + y; Z[14] = B.z - u * B.n * j;
          // 彎道外側一塊一塊之間會拉開，長的零件順著軌道補長一點
          for (let n = 0; n < 12; n += 4) if (Math.abs(Z[n] * B.n + Z[n + 2] * B.c) * size[n / 4] > 1) { const f = 1 + B.bend * (B.gap + 2 * Math.abs(x)); Z[n] *= f; Z[n + 1] *= f; Z[n + 2] *= f; }
          // 平面車站的月台座往下多埋兩公尺，對面地勢低一點也不會懸空
          const H = Math.hypot(Z[4], Z[5], Z[6]) * size[1]; if (slab && H > 1.2 && Math.abs(y + H / 2 - e.h) < .06) { const f = (H + 2) / H; Z[4] *= f; Z[5] *= f; Z[6] *= f; Z[13] -= 1; }
          out.push([i, Z]);
        }
      }
      if (!out.length) continue; parts.push({ k: meshes.indexOf(m), count: m.geometry.attributes.position.count, many: m.count, out }); put(m, out, add); if (!now) yield;
    }
  }
  // 對面那座跟自己這座共用材質、顏色與零件形狀，拆的時候只放掉自己的
  function drop(m) { m.removeFromParent(); if (m.name !== "月台 對面") { m.geometry.dispose(); if (m.name !== "月台 背面") m.material.dispose(); } else if (m.isInstancedMesh) m.dispose(); else { for (const k of m.userData.same) m.geometry.deleteAttribute(k); m.geometry.dispose(); } }

  // 月台本體晚一步載入：等它到了再補牌子的另一面，並讓候車的人分散到整座月台（原本只站在正中央前後三十公尺）。
  function overMetro(job) {
    const { t, e, g, sc, line } = job, d = e.d, h = e.h, half = Math.max(e.cap || 0, 20), rows = []; for (let s = e.s - half - 50; s <= e.s + half + 50; s += 2) rows.push(line.at(s));
    const find = finder(rows, e.side), done = new Map(), island = /island|島/.test(e.spec.layout || "") || e.w > 7.5, level = window.RailCrowd135?.platformLevel78?.(t, e === t.style.to) ?? 0, n = [.32, .17, .25, .32, .46][level] * (FINE ? 1 : LOW ? .28 : .55); let tick = 0;
    job.face = facing(job);
    const fill = function* (root, meshes, add, boxes) {
      const { span, deck, foot, free } = yield* taken(rows, e.side, d, h, meshes, boxes), ok = (s, J) => free(s, J) && foot(s, J), r = dice(e.spec.code + "metro"), [a, b] = span ? [span[0] + 2, span[1] - 2] : [e.s - half + 4, e.s + half - 4], w = e.w, L = b - a, all = [], stop = (e === t.style.to ? t.s90b : t.s90a) ?? e.s, doors = (window.rideDoors?.centers?.(stop - e.s) || e.gap78 || []).map(x => e.s + x).filter(x => x > a && x < b), clear = (s, J) => J > d + .95 && (J > d + 2.5 || !doors.some(x => Math.abs(x - s) < 1.05));
      // 車門兩旁排隊：一門一側，一到三人，車門正前方留空
      if (doors.length) { const p = n * L * (island ? .36 : .5) / doors.length / 1.7; for (const x of doors) for (const q of [-1, 1]) if (r() < p / 2 + (x > stop - 12 ? .3 : 0)) for (let i = 0, m = r() < .5 ? 1 : r() < .7 ? 2 : 3; i < m; i++) { const u = [x + q * (1.3 + r() * .2), d + 1.28 + i * (.85 + r() * .12), h, (r() - .5) * .7]; if (u[1] < d + w - .5 && ok(u[0], u[1])) all.push(u); } }
      all.push(...groups(r, a, b, Math.round(n * L * (doors.length ? (island ? .24 : .36) : island ? .55 : .8)), () => d + 1.15, () => d + Math.min(w - .95, island ? 2.5 : 2.7), h, 0, (s, J) => J > d + .95 && clear(s, J) && ok(s, J) && !all.some(q => Math.abs(q[0] - s) < .5 && Math.abs(q[1] - J) < .5)));
      if (island) all.push(...groups(r, a, b, Math.round(n * L * .6), () => d + w - 2.4, () => d + w - 1.2, h, Math.PI, (s, J) => J < d + w - .95 && ok(s, J)));
      // 對面月台也站幾個人：先照自己這座排，再轉過去
      const far = job.face, B = {}, home = (s, J) => ok(far.flip(s), -far.at(s, B).gap - J);
      if (far) for (const [s, J, , q] of groups(dice(e.spec.code + "對面"), a, b, Math.round(n * L * (root === g ? .3 : .16)), () => d + 1.15, () => d + Math.min(w - .95, 2.7), h, 0, (s, J) => J > d + .95 && ok(s, J))) { far.at(far.flip(s), B); all.push([B.s, -B.gap - J, h + B.up, Math.PI + q]); }
      yield; crowd(job, all, e.spec.code, add, (s, J) => J < 0 ? !!far && home(s, J) : clear(s, J) && ok(s, J) && (!island || foot(s, J + .5))); job.info = { ...job.info, deck, span: span?.map(x => Math.round(x - e.s)) };
    };
    // 一格只做一小段，列車開進站時才不會頓一下
    const settle = function* (root) {
      const list = [], own = root !== g; done.set(root, list); job.wait = root.userData.wait135;
      if (own && job.face) { job.leaves = root.userData.leaves; yield* across2(job, root.children.filter(m => m.isMesh), (m, O) => { m.position.fromArray(O); root.attach(m); m.updateMatrixWorld(true); list.push(m); }, e === t.style.from, "model"); if (e === t.style.from) yield; }
      if (own && t.kind(e.s) === 2) return;
      if (own) {
        const inv = root.matrixWorld.clone().invert(), add = m => { m.geometry.applyMatrix4(inv); root.add(m); m.updateMatrixWorld(true); list.push(m); }, back = backs(root, find, d);
        if (back) { root.add(back); back.updateMatrixWorld(true); list.push(back); } yield;
        yield* fill(root, root.children.filter(m => / body$/.test(m.name) && !/leaf/.test(m.name)), add); job.info = { ...job.info, body: true, back: back ? back.geometry.index.count / 6 : 0 };
      } else { yield* fill(g, g.children.filter(m => m.isMesh && !m.isInstancedMesh && (m.geometry.attributes.position.count > 5000 || /posters/.test(m.name)) && !/^platform-|對面/.test(m.name)), m => job.add(m), g.children.filter(m => m.isInstancedMesh && m.visible && m.name !== "月台 對面")); job.info = { ...job.info, body: false }; }
    };
    // 對向列車靠左走。左邊就是月台、旁邊又沒有股道資料的站，對向列車會畫在預設的四公尺外，正好壓在月台上，這一段先不畫。
    const blind = e.side === -1 && !t.style.neighbors(e.s, t.style.crossSection(e.s)).some(q => q.delta < -2.6 && q.delta > -40);
    let run = null, spent = 0, peak = 0;
    job.late = () => {
      if (run) {
        const t0 = performance.now(), end = run.next().done, ms = performance.now() - t0; spent += ms; peak = Math.max(peak, ms); if (!end) return;
        run = null; job.info = { ...job.info, late: Math.round(spent), peak: Math.round(peak) }; Object.assign(job.log || {}, job.info); return;
      }
      // 出發那一站的模型一到就接著補，不然換到這一段的時候對面會空一下
      if (tick++ % 12 && !(e === t.style.from && job.face && !done.size && tick < 900)) return;
      if (blind) for (const m of sc.children) if (m.visible && m.name === "A9 班表會車") veil(job, m);
      for (const [root, list] of done) if (root.parent !== sc) { for (const m of list) drop(m); done.delete(root); }
      const underground = job.face && t.kind(e.s) === 2 && sc.children.find(c =>
        c.name.startsWith(e.spec.code + " ") && c.name.endsWith("月台") && c.children[0]?.isMesh && !done.has(c));
      const root = underground || sc.children.find(c => /^(側式|島式)月台/.test(c.name) && !done.has(c) && c.children[0] && (() => { c.updateMatrixWorld(true); const m = c.children[0], v = m.geometry.attributes.position, q = m.matrixWorld.elements, x = v.getX(0) * q[0] + v.getZ(0) * q[8] + q[12] - rows[rows.length >> 1].x, z = v.getX(0) * q[2] + v.getZ(0) * q[10] + q[14] - rows[rows.length >> 1].z; return Math.hypot(x, z) < half + 40; })())
        || (tick > 60 && !done.size && g.visible && Math.abs((window.ride?.state?.s ?? 1e9) - e.s) < 260 ? g : null);
      if (root) { spent = peak = 0; root.updateMatrixWorld(true); run = settle(root); if (job.face && e === t.style.from) run.next(); }
    };
    if (job.face) { const now = e === t.style.from; let it = across2(job, g.children.filter(m => m.isMesh && !/^platform-st6/.test(m.name)), (m, O) => { if (O) m.position.fromArray(O); g.add(m); m.updateMatrixWorld(true); job.undo.push(() => drop(m)); }, now, "plain"); while (now && !it.next().done);
      // 下一站還遠，分幾格做，不擠在換段那一格
      if (!now) { const wait = job.late; job.late = () => { if (it) { if (it.next().done) it = null; } else wait(); }; job.undo.push(() => { it = null; }); }
      // 地景晚一步載入的樹與圍籬，長在對面月台裡的收掉
      const R = job.face.rows.filter(r => Math.abs(r.s - e.s - job.face.offset) < half), G = R.map(r => r.gap), late = job.late; uproot(job, R, [-Math.max(...G) - d - e.w - .3, -Math.min(...G) - d], [.1, 3.8]); const weed = job.late; job.late = () => { weed(); late(); }; }
    job.undo.push(() => { run = null; for (const list of done.values()) for (const m of list) drop(m); done.clear(); });
    return true;
  }
  // 林鐵與糖鐵站：月台上三三兩兩的遊客，大站多、小站一兩個
  const FOREST = { 嘉義: 12, 北門: 7, 竹崎: 4, 奮起湖: 16, 十字路: 4, 二萬平: 3, 神木: 8, 沼平: 9, 阿里山: 16, 祝山: 10, 對高岳: 4, 溪湖: 8, 花卉中心: 7, 捷運橋頭糖廠: 6, 烏樹林: 8, 新頂埤: 5, 新營: 4, 中興: 7, 火燒店: 5, 蒜頭: 12, 故宮南院: 7 }; // 虎尾線不載客，月台寬寫 1.5，這裡不會叫到
  function forest(job) {
    const { t, e, g, line } = job, d = e.d, h = e.h, half = e.cap || 30, wood = g.children.filter(m => m.isInstancedMesh && m.count > 60)[0]; if (!wood) return false; const rows = job.rows = []; for (let s = e.s - half; s <= e.s + half; s += 2) rows.push(line.at(s));
    const it = taken(rows, e.side, d, h, [], g.children.filter(m => m.isInstancedMesh && m.visible)); let q; do q = it.next(); while (!q.done); const { free, foot } = q.value, stop = (e === t.style.to ? t.s90b : t.s90a) ?? e.s, a = Math.max(rows[0].s + 2, Math.min(stop, e.s) - half), b = rows.at(-1).s - 2, k = t.stations25?.[e === t.style.to ? 1 : 0]?.narrow, w = Math.min(e.w, k ?? 99), n = Math.max(1, Math.round((FOREST[e.spec.name.replace(/站$/, "")] ?? 2) * (FINE ? 1 : LOW ? .4 : .7)));
    crowd(job, groups(dice(e.spec.name + "people"), a, b, n, () => d + 1.12, () => d + Math.max(1.2, w - .75), h, 0, () => true), e.spec.name, undefined, (s, J) => free(s, J) && foot(s, J) && foot(s, J - .3) && J > d + .95 && J < d + w - .42 && s > e.s - (e.back ?? half) + .5 && s < e.s + (e.front ?? half) - .5); return true;
  }

  // 天花板：2.4 公尺的板子、細縫、偶爾一個出風口
  const CEIL = (x, w) => { const r = dice("ceil"); x.fillStyle = "#e4e1d8"; x.fillRect(0, 0, w, w); grain(x, w, w, 900, r, .02); x.fillStyle = "#b9b6ad"; x.fillRect(0, 0, w, 1.6); x.fillRect(0, 0, 1.6, w); x.fillRect(w / 2, 0, 1, w); x.fillStyle = "#c9c6bd"; x.beginPath(); x.arc(w * .27, w * .55, 9, 0, 7); x.fill(); x.fillStyle = "#77766f"; x.fillRect(w * .66, w * .36, 44, 44); x.fillStyle = "#c4c1b8"; for (let i = 0; i < 5; i++) x.fillRect(w * .66 + 3, w * .36 + 4 + i * 8, 38, 4); };

  // ───────────────────────── 掛上與拆下 ─────────────────────────
  const jobs = new Map();
  // once：只蓋一座就先回來，還有沒蓋的回 true
  function build(sc, t, once) {
    for (const g of sc.children) {
      if (g.name !== "platform" || !g.children.length || jobs.has(g)) continue;
      // 地下站的第一件是端牆，離站心可達八十公尺。只在指定的雙側式地下站使用完整邊界。
      const first = g.children[0], box = new T.Box3().setFromObject(first), e = [t.style.from, t.style.to].find(q => { if (!q?.side) return false; const p = t.at(q.s); const point = new T.Vector3(p.x, p.y, p.z);
        if (box.distanceToPoint(point) < 9) return true;
        return t.style.family === "metro"
          && (pair({ t, e: q }) || (t.id.startsWith("tymc-A-") && /^(A1|A3|A9|A11)$/.test(q.spec?.code)))
          && new T.Box3().setFromObject(g).distanceToPoint(point) < 9; });
      if (!e) continue;
      if (once === 0) return true;
      if (once) once = 0;
      const t0 = performance.now(), job = { sc, t, e, g, line: lineOf(t, e), undo: [], add(m) { g.add(m); m.updateMatrixWorld(true); job.undo.push(() => { g.remove(m); m.geometry.dispose(); m.material.dispose(); }); } };
      jobs.set(g, job); const own = riders(job); if (own.length) (t.riders135 ??= [])[e === t.style.to ? 1 : 0] = own; const ug = t.kind(e.s) === 2, fam = t.style.family; let ok = false;
      try { if (fam === "tra") ok = ug ? underTra(job) : overTra(job); else if (fam === "hsr") ok = ug ? underHsr(job) : overHsr(job); else if (fam === "forest") ok = forest(job); else if ((!ug && (fam === "metro" || fam === "rubber")) || pair(job)) ok = overMetro(job); if (fam === "metro" || fam === "tram") companion(job); } catch (err) { tear(job); throw err; }
      S.list.push(job.log = { at: e.spec?.name, kind: fam + (ug ? "地下" : ""), ok, ms: Math.round(performance.now() - t0), ...job.info }); if (S.list.length > 8) S.list.shift();
    }
  }
  function tear(job) { for (const f of job.undo.reverse()) try { f(); } catch {} job.undo.length = 0; }
  function leave() { for (const j of jobs.values()) tear(j); jobs.clear(); spare.clear(); }
  function frame(sc) {
    // 換場景的第一格，ride.trip 還是上一段的，要看 core90 的，不然會把上一站蓋到這一站上，或是閃一格沒有月台
    const t = window.core90?.trip || window.ride?.trip; if (!t?.style || window.lean90?.scene !== sc) return;
    // 背後備車時一格做一點：先把人一個一個捏好，再一座一座蓋月台
    const calm = !!globalThis.calm90?.on;
    if (pool.length < NEED && (calm || ++frame.k % 9 === 0)) { cast(pool.length + 1); if (calm && window.RailCrowd135?.elevatedCast) return; }
    for (const [g, j] of jobs) if (g.parent !== j.sc) { tear(j); jobs.delete(g); } else if (j.sc === sc) { if (j.crowd && (paths(j) || --j.hold <= 0)) { const f = j.crowd; j.crowd = null; j.hold = 0; f(); } j.late?.(); }
    // 沒有月台要蓋的時候，順手收掉已經離開的場景，一格收一座；不收的話整個舊場景都會被留著
    if (sc.children.length === frame.n && frame.t === t && frame.sc === sc) { for (const [g, j] of jobs) if (j.sc !== sc) { tear(j); jobs.delete(g); break; } return; }
    frame.n = sc.children.length; frame.t = t; frame.sc = sc; if (build(sc, t, calm)) frame.n = -1;
  }

  frame.k = 0;

  // ───────────────────────── 掛鉤 ─────────────────────────
  function quit(e) { S.error = String(e?.stack || e); console.error("[車站] 停用：" + S.error); leave(); }
  const known = new WeakSet();
  function hook(sc) {
    known.add(sc); const prev = sc.onBeforeRender, ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender");
    const f = function (...a) { if (S.on && !S.error) try { frame(sc); } catch (e) { quit(e); } return (ds?.get ? ds.get.call(sc) : prev)?.apply(this, a); };
    if (ds?.get) { const get = ds.get; Object.defineProperty(sc, "onBeforeRender", { configurable: true, get: () => function (...a) { if (S.on && !S.error) try { frame(sc); } catch (e) { quit(e); } return get.call(sc)?.apply(this, a); }, set: ds.set }); } else sc.onBeforeRender = f;
  }
  (function find() {
    if (!S.on) return; requestAnimationFrame(find); if (!T) return;
    for (const sc of window.RideEnv2?.scenes || []) if (sc.fog) { if (!known.has(sc)) hook(sc); if (!warm.has(sc) && window.lean90?.renderer && !S.error) try { brew(sc); } catch (e) { quit(e); } }
  })();
  const ready = import(new URL("three.js", document.baseURI).href).then(m => { T = m; }).catch(e => { S.on = false; S.error = String(e); });
  window.RideStation = { v: 9, state: S, ready, get jobs() { return jobs; }, stop() { S.on = false; leave(); if (kept) { for (const o of kept.children) o.material.dispose(); kept.target.dispose(); kept = null; } } };
})();
