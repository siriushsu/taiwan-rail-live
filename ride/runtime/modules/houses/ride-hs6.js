// 沿線房子細修：透天厝一間一間分開上色，公寓大樓換成台灣常見的磁磚與水泥色；
// 屋頂補上鐵皮加蓋、樓梯間、不鏽鋼水塔與女兒牆；外牆貼圖重畫成鐵窗、鋁窗、陽台與側牆。
// 房子的位置、輪廓、樓層與店面都照原本的資料，只換外觀；出錯就停用，後面的房子照原樣畫。
(() => {
  "use strict";
  const S = window.rideHouses = Object.assign({ v: 1, on: true, error: null, n: 0, units: 0, sheds: 0, stairs: 0, tanks: 0, signs: 0, bays: 0, awnings: 0, tris: 0, ms: 0, atlas: 0, towers: 0, relief: 0 }, window.rideHouses);
  if (!S.on) return;
  const loaded = window.rideQuality?.loaded, LOW = loaded === "light", FINE = loaded === "fine" && !matchMedia("(pointer: coarse)").matches;
  const NEAR = LOW ? 40 : FINE ? 80 : 60, MID = LOW ? 85 : FINE ? 170 : 130, FAR = LOW ? 0 : FINE ? 300 : 220;

  // ───────────── 顏色與亂數 ─────────────
  const lin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
  const memo = new Map(), col = hex => { let c = memo.get(hex); if (!c) { const n = parseInt(hex.slice(1), 16); memo.set(hex, c = { r: lin(n >> 16), g: lin(n >> 8 & 255), b: lin(n & 255) }); } return c; };
  const mul = (c, k) => ({ r: c.r * k, g: c.g * k, b: c.b * k }), mix = (a, b, t) => ({ r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t });
  const roll = (seed, k) => { let h = Math.imul(seed ^ Math.imul(k + 1, 0x9E3779B1), 0x85EBCA6B); h = Math.imul(h ^ h >>> 13, 0xC2B2AE35); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const pick = (list, r) => { let t = r * list.sum; for (const x of list) if ((t -= x[1]) < 0) return x[0]; return list[0][0]; };
  const pal = list => (list.sum = list.reduce((s, x) => s + x[1], 0), list);
  const NORTH = /[?&]line=(mrt|tymc)/.test(location.search);
  // 透天厝與老公寓：白漆、水泥、米黃與粉膚磁磚、褐紅小口磚
  const WALL = pal([["#dedbd1", 15], ["#d9d2c0", 14], ["#cdc3a9", 7], ["#b9b7af", 12], ["#cbcac3", 12], ["#ccb7ab", 6], ["#8d6b60", 6], ["#7d6c61", 5], ["#a68a7b", 3], ["#b8bdb2", 4], ["#b2babb", 4], ["#a29283", 6], ["#e6e4dd", 8]]);
  const CEMENT = pal([["#b4b2aa", 10], ["#a7a59d", 7], ["#c4c2ba", 9], ["#d3d0c6", 7], ["#98968f", 3]]);
  // 電梯大樓：米、灰、粉褐磁磚，國宅的紅褐磚
  const TOWER = pal([["#d3ccbe", 10], ["#c5bcad", 8], ["#c8c5bd", 9], ["#b6b2aa", 6], ["#bba99e", 6], ["#977b71", 4], ["#a3978b", 5], ["#dad6cb", 8], ["#b9bab8", 5]]);
  const STONE = pal([["#7b736b", 4], ["#8d8579", 4], ["#6b625c", 3], ["#9a8d7f", 3]]);
  const DECK = pal([["#a3a39b", 22], ["#b8b7ae", 14], ["#8f908b", 10], ["#74917f", 14], ["#91a595", 10], ["#97685c", 7], ["#b3b9b9", 8]]);
  const SHEET = pal(NORTH
    ? [["#6d917f", 26], ["#93ab9a", 16], ["#c4c9c7", 22], ["#9da2a1", 10], ["#9b5b4d", 8], ["#93705b", 6], ["#6487a6", 5], ["#9bb5c1", 5]]
    : [["#6d917f", 14], ["#93ab9a", 8], ["#c4c9c7", 24], ["#9da2a1", 11], ["#9b5b4d", 13], ["#93705b", 8], ["#64839f", 14], ["#92aec2", 7]]);
  const SIDING = pal([["#ced1cd", 10], ["#b9c0be", 9], ["#d7d3c6", 6], ["#adbbb0", 4], ["#aab8c4", 5], ["#9c9f9c", 4]]);
  const AWNING = pal([["#5f8773", 5], ["#c3c8c5", 5], ["#7593a6", 2], ["#9a7d66", 2]]);
  const STEEL = col("#cdd3d5"), STEEL_TOP = col("#b4bbbd"), DARK = col("#4c4b48"), WHITE = col("#f2efe6"), TRIM = col("#c9c6bc");
  const SKIP = new Set(["oldStreet", "industrialBuilding", "factory", "warehouse", "greenhouse"]);

  // ───────────── 幾何零件 ─────────────
  // 外牆貼圖第 slot 大格；u 以三個開間為 1，v 以三層樓為 1。
  function tex(B, a, b, c, d, color, low, slot, u0, u1, v0, v1) {
    const k = B.uv.length; B.face(a, b, c, d, color, low); const q = B.uv, x = 128 * slot;
    q[k] = q[k + 6] = x + u0; q[k + 2] = q[k + 4] = x + u1; q[k + 1] = q[k + 3] = v0; q[k + 5] = q[k + 7] = v1; S.tris += 2;
  }
  const flat = (B, a, b, c, d, color, low = 1) => { B.face(a, b, c, d, color, low); S.tris += 2; };
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  // 浪板：a→b 橫跨肋條，肋條沿 b→c；一張貼圖格最多蓋 5.4 公尺寬
  function sheet(B, a, b, c, d, color, low = .9) {
    const w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.ceil(w / 5.4));
    for (let i = 0; i < n; i++) tex(B, lerp3(a, b, i / n), lerp3(a, b, (i + 1) / n), lerp3(d, c, (i + 1) / n), lerp3(d, c, i / n), color, low, 10, .682, .984, .012, .318);
  }
  // 水泥面：取側牆貼圖沒有窗戶的那一格，上緣帶水痕；part 是取多高（1 為整層）
  const plaster = (B, a, b, c, d, color, low, part = 1, k = 0) => tex(B, a, b, c, d, color, low, 1, .672 + .1 * k, .8 + .19 * k, .662 - .324 * part, .662);
  function plan(ring) {
    let L = 0, ux = 1, uy = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y); if (l > L) { L = l; ux = (b.x - a.x) / l; uy = (b.y - a.y) / l; } }
    let u0 = 1e9, u1 = -1e9, w0 = 1e9, w1 = -1e9, area = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], u = a.x * ux + a.y * uy, w = a.y * ux - a.x * uy; u0 = Math.min(u0, u); u1 = Math.max(u1, u); w0 = Math.min(w0, w); w1 = Math.max(w1, w); area += a.x * b.y - b.x * a.y; }
    let long = u1 - u0, short = w1 - w0;
    if (short > long) { [ux, uy] = [-uy, ux]; [u0, u1, w0, w1] = [w0, w1, -u1, -u0]; [long, short] = [short, long]; }
    return { ring, ux, uy, u0, u1, w0, w1, long, short, area: Math.abs(area) / 2, at: (u, w, h) => [u * ux - w * uy, h, u * uy + w * ux], U: (x, z) => x * ux + z * uy };
  }
  function inside(P, u, w) {
    const [x, , y] = P.at(u, w, 0), r = P.ring; let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i].y > y !== r[j].y > y && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) c = !c;
    return c;
  }
  const fits = (P, a, b, c, d) => { const e = .12, m = (a + b) / 2, n = (c + d) / 2; return inside(P, a + e, c + e) && inside(P, b - e, c + e) && inside(P, a + e, d - e) && inside(P, b - e, d - e) && inside(P, m, c + e) && inside(P, m, d - e) && inside(P, a + e, n) && inside(P, b - e, n); };
  function box(B, P, a, b, c, d, h0, h1, side, top, low = .82) {
    const p = P.at, q = [[a, c], [b, c], [b, d], [a, d]];
    for (let i = 0; i < 4; i++) { const A = q[i], C = q[(i + 1) % 4]; flat(B, p(...A, h0), p(...C, h0), p(...C, h1), p(...A, h1), side, low); }
    flat(B, p(a, c, h1), p(b, c, h1), p(b, d, h1), p(a, d, h1), top);
  }
  // 不鏽鋼水塔：圓筒、斜頂、底座
  function tank(B, P, u, w, h0, r, h, sides) {
    const p = (i, k, y) => { const a = i / sides * Math.PI * 2; return P.at(u + Math.cos(a) * r * k, w + Math.sin(a) * r * k, y); };
    const base = h0 + .45; if (sides > 6) box(B, P, u - r * .7, u + r * .7, w - r * .7, w + r * .7, h0, base, DARK, DARK);
    for (let i = 0; i < sides; i++) { flat(B, p(i, 1, base), p(i + 1, 1, base), p(i + 1, 1, base + h), p(i, 1, base + h), STEEL, .78); if (sides > 6) flat(B, p(i, 1, base + h), p(i + 1, 1, base + h), p(i + 1, .12, base + h + r * .34), p(i, .12, base + h + r * .34), STEEL_TOP); }
    if (sides < 7) flat(B, p(0, 1, base + h), p(1, 1, base + h), p(2, 1, base + h), p(3.5, .81, base + h), STEEL_TOP);
    S.tanks++;
  }
  // 鐵皮加蓋：kind 0 屋脊沿街、1 單斜、2 屋脊朝街
  function shed(o, P, a, b, c, d, h0, seed, near) {
    const F = o.faces, p = P.at, roof = mul(col(pick(SHEET, roll(seed, 1))), .92 + .16 * roll(seed, 2)), wall = roll(seed, 3) < .4 ? mix(roof, WHITE, .25) : col(pick(SIDING, roll(seed, 4)));
    const hw = h0 + 2.2 + .5 * roll(seed, 5), kind = b - a > 7 ? 0 : [0, 1, 1, 2][roll(seed, 6) * 4 | 0], span = kind === 2 ? b - a : d - c, rise = Math.min(1.5, (kind === 1 ? .11 : .2) * span + .12), g = .28, open = roll(seed, 7) < .16;
    const top = (u, w) => kind === 1 ? hw + rise * (1 - (w - c) / (d - c)) : hw, m = kind === 2 ? (a + b) / 2 : (c + d) / 2;
    if (!open) {
      const glass = near && roll(seed, 8) < .6;
      for (const [A, C] of [[[a, c], [b, c]], [[b, c], [b, d]], [[b, d], [a, d]], [[a, d], [a, c]]]) {
        const across = A[1] === C[1], P0 = p(...A, h0), P1 = p(...C, h0), P2 = p(...C, top(...C)), P3 = p(...A, top(...A));
        if (glass && across) { const n = Math.max(1, Math.round((b - a) / 3.4)); tex(F, P0, P1, P2, P3, mix(wall, WHITE, .3), .85, 4, 0, n / 3, 0, .333); } else sheet(F, P0, P1, P2, P3, wall, .8);
      }
      if (kind !== 1) for (const e of kind === 0 ? [[a, c, a, d, a, m], [b, c, b, d, b, m]] : [[a, c, b, c, m, c], [a, d, b, d, m, d]]) { const t = p(e[4], e[5], hw + rise); flat(o.base, p(e[0], e[1], hw), p(e[2], e[3], hw), t, t, wall); }
    } else for (const [u, w] of [[a, c], [b, c], [b, d], [a, d]]) box(o.base, P, u - .06, u + .06, w - .06, w + .06, h0, hw, TRIM, TRIM);
    const slope = rise / span * (kind === 1 ? 1 : 2) * g;
    if (kind === 1) sheet(F, p(a - g, c - g, hw + rise + slope), p(b + g, c - g, hw + rise + slope), p(b + g, d + g, hw - slope), p(a - g, d + g, hw - slope), roof);
    else if (kind === 0) for (const [w, s] of [[c, -1], [d, 1]]) sheet(F, p(a - g, m, hw + rise), p(b + g, m, hw + rise), p(b + g, w + s * g, hw - slope), p(a - g, w + s * g, hw - slope), roof);
    else for (const [u, s] of [[a, -1], [b, 1]]) sheet(F, p(m, c - g, hw + rise), p(m, d + g, hw + rise), p(u + s * g, d + g, hw - slope), p(u + s * g, c - g, hw - slope), roof);
    S.sheds++; return hw + rise;
  }
  // 樓梯間：突出屋面的小屋，上面常架水塔
  function stair(o, P, a, b, c, d, h0, tint, seed, near) {
    const h = h0 + 2.5 + .3 * roll(seed, 21), t = mix(tint, col("#c9c7bf"), .45);
    const q = [[a, c], [b, c], [b, d], [a, d]]; for (let i = 0; i < 4; i++) { const A = q[i], C = q[(i + 1) % 4]; plaster(o.faces, P.at(...A, h0), P.at(...C, h0), P.at(...C, h), P.at(...A, h), t, .84, .8, i & 1); }
    const cap = col("#a9a8a0"), at = P.at; if (!near) flat(o.base, at(a, c, h), at(b, c, h), at(b, d, h), at(a, d, h), cap);
    else { box(o.base, P, a - .22, b + .22, c - .22, d + .22, h, h + .16, TRIM, cap); const m = (a + b) / 2, w = c - .03; flat(o.base, P.at(m - .45, w, h0), P.at(m + .45, w, h0), P.at(m + .45, w, h0 + 2), P.at(m - .45, w, h0 + 2), DARK); }
    S.stairs++; return h + .16;
  }

  // ───────────── 屋頂 ─────────────
  function roofs(o, P, h0, floors, seed, tintOf, unit) {
    const rg = o.range, near = rg < NEAR, tall = floors > 7, sides = near ? 9 : 5;
    if (tall) {
      const L = Math.min(P.long * .42, 9), W = Math.min(P.short * .5, 7), u = (P.u0 + P.u1) / 2 + (roll(seed, 31) - .5) * P.long * .25, w = (P.w0 + P.w1) / 2;
      if (L < 2.5 || W < 2.5 || !fits(P, u - L / 2, u + L / 2, w - W / 2, w + W / 2)) return;
      const t = tintOf(0), h = h0 + 3.2 + 1.8 * roll(seed, 32); box(o.base, P, u - L / 2, u + L / 2, w - W / 2, w + W / 2, h0, h, t, TRIM);
      box(o.base, P, u - L * .3, u + L * .12, w - W * .32, w + W * .32, h, h + 2.4, mix(t, WHITE, .2), TRIM);
      if (rg < MID) for (const s of [-1, 1]) if (fits(P, u + s * (L / 2 + 2) - 1, u + s * (L / 2 + 2) + 1, w - 1, w + 1)) tank(o.base, P, u + s * (L / 2 + 2), w, h0, .95, 2, sides);
      return;
    }
    const n = Math.min(14, Math.max(1, Math.round(P.long / unit))), W = P.long / n;
    // 超過二十公尺深的街廓前後各算一排
    const rows = P.short > 21 ? 2 : 1, D = P.short / rows;
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
      const s = seed + 977 * i + 7919 * j | 0, a = P.u0 + i * W, b = a + W, c = P.w0 + j * D, d = c + D, r = roll(s, 11), front = .5 + 2.4 * roll(s, 12), back = .4 + 1.2 * roll(s, 13), flip = roll(s, 14) < .5;
      let c1 = c + (flip ? back : front), d1 = d - (flip ? front : back);
      if (r < (tall ? 0 : .5)) {
        let ok = false;
        for (let k = 0; k < 3 && d1 - c1 > 2.6; k++) { if (fits(P, a + .12, b - .12, c1, d1)) { ok = true; break; } flip ? d1 -= D * .24 : c1 += D * .24; }
        if (ok) { const top = shed(o, P, a + .12, b - .12, c1, d1, h0, s, near); if (rg < MID * .7 && roll(s, 15) < .35) { const u = a + W * .5, w = flip ? d1 + .95 : c1 - .95; if (fits(P, u - .6, u + .6, w - .6, w + .6)) tank(o.base, P, u, w, h0, .58, 1.5, sides); } continue; }
      }
      const sw = Math.min(2.7, W - .6), sd = 3.3, u = a + (roll(s, 16) < .5 ? .25 : W - sw - .25), w = c + (D - sd) * (.2 + .6 * roll(s, 17));
      if (sw > 1.7 && D > 5 && r < .86 && fits(P, u, u + sw, w, w + sd)) {
        const top = stair(o, P, u, u + sw, w, w + sd, h0, tintOf(i), s, near);
        if (rg < MID * .8 && roll(s, 18) < .75) { tank(o.base, P, u + sw * .5, w + sd * .3, top, .6, 1.55, sides); if (roll(s, 19) < .45) tank(o.base, P, u + sw * .5, w + sd * .74, top, .55, 1.4, sides); }
      } else if (rg < MID * .8) { const q = a + W * (.25 + .5 * roll(s, 20)), v = c + D * (.3 + .4 * roll(s, 22)); if (fits(P, q - .8, q + .8, v - .8, v + .8)) tank(o.base, P, q, v, h0, .62, 1.6, sides); }
    }
  }

  // ───────────── 外牆 ─────────────
  // 直式招牌：四個字一格一格往下排，字取自同一張招牌貼圖
  function sign(F, P0, out, along, y, slot, seed, big = 1) {
    const t = slot - 12, narrow = (Math.floor(t / 6) + t % 3) % 4 === 2, step = narrow ? 20.5 : 22, h = .78 * big, d0 = .22, d1 = .22 + .8 * big, th = .1;
    const q = (d, k, z) => [P0[0] + out[0] * d + along[0] * k, z, P0[2] + out[1] * d + along[1] * k];
    for (let i = 0; i < 4; i++) {
      const m = (64 + (i - 1.5) * step) / 128, e = 10.4 / 128, top = y - i * h, bot = top - h;
      tex(F, q(d1, th, bot), q(d0, th, bot), q(d0, th, top), q(d1, th, top), WHITE, .95, slot, m - e, m + e, .735, .965);
      tex(F, q(d0, -th, bot), q(d1, -th, bot), q(d1, -th, top), q(d0, -th, top), WHITE, .95, slot, m - e, m + e, .735, .965);
    }
    tex(F, q(d1, -th, y - 4 * h), q(d1, th, y - 4 * h), q(d1, th, y), q(d1, -th, y), WHITE, .9, slot, .2, .21, .72, .73); S.signs++;
  }
  function walls(o, P, h0, tail, seed, type, floors, id) {
    const F = o.faces, B = o.base, rg = o.range, near = rg < NEAR, mid = rg < MID, town = type === "townhouse", tall = floors > 7;
    const deep = town && P.short <= 7.5 && P.long >= 1.35 * P.short, row = P.long > 1.5 * P.short && P.short <= 24, unit = town ? 4.9 : tall ? 10.4 : 8.6;
    const nU = Math.max(1, Math.round(P.long / unit)), W = P.long / nU, main = col(pick(tall ? TOWER : WALL, roll(seed, 41))), jit = .93 + .13 * roll(seed, 42);
    const glassy = tall && roll(seed, 43) < .1, second = tall ? mix(main, roll(seed, 44) < .55 ? WHITE : col(pick(STONE, roll(seed, 45))), .45) : main;
    const estate = roll(seed, 40) < .5; // 同一批蓋的整排房子牆色相同，只有幾戶後來改過
    const tintOf = i => town && nU > 1 && !deep && !(estate && roll(seed + i * 131, 39) < .72) ? mul(col(pick(WALL, roll(seed + i * 131, 46))), .93 + .13 * roll(seed + i * 131, 47)) : mul(main, jit);
    const grey = mul(col(pick(CEMENT, roll(seed, 48))), .95 + .1 * roll(seed, 49));
    const FRONT = town ? [0, 4, 5, 5, 6, 7, 7] : tall ? [2, 6, 2, 0] : [4, 5, 7, 6, 4, 5, 0], stone = tall ? col(pick(STONE, roll(seed, 50))) : null;
    let shop = 0, wall = 0, seenWall = new Set();
    const front6 = RT && !LOW && rg < 520 && RT.frontAds({ ring: o.ring.map(p => [p.x, -p.y]), F: floors, org: RT.tileOrigin(id) });
    for (let k = 0; k < tail.uv.length / 8; k++) {
      const p = tail.p.slice(k * 12, k * 12 + 12), uv = tail.uv.slice(k * 8, k * 8 + 8), slot = Math.floor(uv[0] / 128);
      if (slot > 7) {
        const n = F.p.length / 3; F.p.push(...p); F.c.push(...tail.c.slice(k * 12, k * 12 + 12)); F.uv.push(...uv); F.i.push(n, n + 1, n + 2, n + 2, n + 3, n);
        if (slot >= 12) shop ||= slot; continue;
      }
      wall++;
      const A = [p[0], p[1], p[2]], C = [p[3], p[4], p[5]], y0 = p[1], y1 = p[7], len = Math.hypot(C[0] - A[0], C[2] - A[2]), v = Math.max(1, Math.round(Math.abs(uv[5] - uv[1]) * 3)), dx = (C[0] - A[0]) / len, dz = (C[2] - A[2]) / len, along = Math.abs(dx * P.ux + dz * P.uy) > .75, out = [-dz, dx], sid = shop; shop = 0;
      if (sid && front6) seenWall.add([A, C, y1]);
      const front = sid || (deep ? !along : row ? along : roll(seed + wall * 17, 51) < .72), a0 = P.U(A[0], A[2]), a1 = P.U(C[0], C[2]);
      // 分段：沿長邊的牆照街廓的間距切，前後兩面才會是同一戶
      const cuts = [0]; const tag = [];
      if (rg < (LOW ? MID : FAR) && (front || tall) && len > unit * 1.45) {
        const lone = rg >= MID ? 3 : 1;
        if (along && Math.abs(a1 - a0) > W) {
          const w = W * Math.max(1, Math.round(lone)), lo = Math.min(a0, a1), hi = Math.max(a0, a1);
          for (let j = Math.ceil((lo - P.u0) / w + .25); P.u0 + j * w < hi - w * .25; j++) { cuts.push((P.u0 + j * w - a0) / (a1 - a0)); }
          cuts.sort((x, y) => x - y); for (let i = 0; i < cuts.length; i++) tag.push(Math.floor((a0 + (a1 - a0) * (cuts[i] + (cuts[i + 1] ?? 1)) / 2 - P.u0) / W));
        } else { const n = Math.max(1, Math.round(len / (unit * lone))); for (let i = 1; i < n; i++) cuts.push(i / n); for (let i = 0; i < n; i++) tag.push(i + 40 * wall); }
      } else tag.push(along ? Math.floor(((a0 + a1) / 2 - P.u0) / W) : (a0 + a1) / 2 > (P.u0 + P.u1) / 2 ? nU - 1 : 0);
      cuts.push(1); const fh = (y1 - y0) / v, shops = !!sid, at = (t, y, d = 0) => [A[0] + (C[0] - A[0]) * t + out[0] * d, y, A[2] + (C[2] - A[2]) * t + out[1] * d];
      for (let i = 0; i + 1 < cuts.length; i++) {
        const s = seed + tag[i] * 131 + wall * 1009 | 0, t0 = cuts[i], t1 = cuts[i + 1], w = (t1 - t0) * len, bays = Math.max(1, Math.round(w / 3.45)), r = roll(s, 52);
        let tint = front || tall ? tintOf(tag[i]) : mix(tintOf(tag[i]), grey, .55), cell = front ? FRONT[roll(s, 53) * FRONT.length | 0] : (tall ? len > 7 : len > 13 && !deep) ? 0 : 1;
        if (tall) { if (glassy) { cell = 3; tint = mix(tint, col("#aab6ba"), .5); } else if (i % 2 && cuts.length > 2) { tint = second; cell = cell === 0 ? 2 : 0; } }
        const u0 = (roll(s, 54) * 3 | 0) / 3, v0 = (roll(seed, 55) * 3 | 0) / 3, lowK = shops ? .9 : .78; S.units++;
        // 沒有店面的透天厝一樓是鐵捲門或大門；大樓底部換石材色
        let b = 0; const split = mid && y0 < y1 - fh * 1.5 && !shops && front && (town || tall);
        if (split && town) { b = 1; tex(F, at(t0, y0), at(t1, y0), at(t1, y0 + fh), at(t0, y0 + fh), mix(tint, WHITE, .2), .74, 10, r < .62 ? .012 : .345, (r < .62 ? .012 : .345) + .31, .006, .325); }
        else if (split && v > 5) { b = 2; tex(F, at(t0, y0), at(t1, y0), at(t1, y0 + 2 * fh), at(t0, y0 + 2 * fh), stone, .72, cell === 3 ? 3 : 0, u0, u0 + bays / 3, 0, 2 / 3); }
        // 部分樓上外推，臨街立面才有深淺
        const d = town && front && near && rg > 7 && v - b >= 1 && w > 2.6 && roll(s, 56) < .42 ? .42 + .38 * roll(s, 57) : 0, yb = y0 + b * fh, e = d ? .12 / w : 0, T0 = t0 + (t1 - t0) * e, T1 = t1 - (t1 - t0) * e;
        tex(F, at(T0, yb, d), at(T1, yb, d), at(T1, y1, d), at(T0, y1, d), tint, b ? .86 : lowK, cell, u0, u0 + bays / 3, v0 + b / 3, v0 + v / 3);
        if (d) { for (const t of [T0, T1]) flat(B, at(t, yb), at(t, yb, d), at(t, y1, d), at(t, y1), tint, .74); flat(B, at(T0, yb), at(T1, yb), at(T1, yb, d), at(T0, yb, d), mul(tint, .5)); flat(B, at(T0, y1), at(T1, y1), at(T1, y1, d), at(T0, y1, d), TRIM); S.bays++; }
        if (o.flat6 && mid) { const ph = town ? .75 + .55 * roll(s, 58) : 1.05; plaster(F, at(T0, y1, d), at(T1, y1, d), at(T1, y1 + ph, d), at(T0, y1 + ph, d), tint, .94, .34, roll(s, 65)); }
        // 遮雨棚
        if (near && front && !tall && !d) for (let f = b; f < v; f++) for (let q = 0; q < bays; q++) if (roll(s + f * 31 + q * 7, 59) < .2) {
          const g0 = t0 + (t1 - t0) * (q + .1) / bays, g1 = t0 + (t1 - t0) * (q + .9) / bays, y = y0 + (f + .93) * fh; flat(B, at(g0, y - .34, .72), at(g1, y - .34, .72), at(g1, y, .02), at(g0, y, .02), col(pick(AWNING, roll(s, 60)))); S.awnings++;
        }
        if (shops && rg < (LOW ? 0 : 100) && rg > 5 && !d && v >= 2 && w > 3 && roll(s, 61) < .5) sign(F, at(t0 + .3 / len, y0), out, [dx, dz], Math.min(y1 - .3, y0 + 3.5 + fh * (roll(s, 62) * Math.max(0, v - 1.6) | 0)), roll(s, 63) < .5 ? sid : 12 + (roll(s, 64) * 24 | 0), s);
      }
    }
    if (front6) for (const [A, C, y1] of seenWall) boards(o, front6, A, C, o.low, y1, floors);
    return { tintOf, unit };
  }

  // ───────────── 大樓 ─────────────
  // 款式、量體、牆色都跟地景地圖同一套（towers.js 由 scripts/build_ride_towers.mjs 產生），同一棟在兩邊長得一樣。
  // 牆面用第 64 格以後的編號交給著色器畫：x＝128×(64＋款式)＋64＋從牆中央數的開間，y＝樓層＋128×種子。
  const RT = window.rideTowers, floorsOf = (o) => Math.max(1, Math.min(95, o.src?.[1] || Math.round((o.row[0] * .1 - .8) / 3.25)));
  const isTower = (o, kind) => RT && !o.meta?.[4] && (!kind || kind === "apartment" ? floorsOf(o) >= 7 : kind === "hall" && floorsOf(o) >= 6);
  const estates = new Map();
  function boards(o, t, A, C, z0, zt, n) {
    if (LOW || o.range > 520 || n < 2) return;
    const F = o.faces, B = o.base, len = Math.hypot(C[0] - A[0], C[2] - A[2]), ux = (C[0] - A[0]) / len, uz = (C[2] - A[2]) / len, out = [-uz, ux], fh = (zt - z0) / n, P = (s, d, y) => [A[0] + ux * s + out[0] * d, y, A[2] + uz * s + out[1] * d];
    RT.towerAds(t, len, { F: n, level: k => z0 + k * fh, top: zt, uh: fh }, (kind, s0, s1, za, zb, d, r) => {
      const slot = 12 + Math.floor(r * 24);
      if (kind === "v") return sign(F, P(s0, 0, z0), out, [ux, uz], zb, slot, 0, Math.min(2.2, (zb - za) / 3.12));
      const y = kind === "r" ? -.8 : d; S.signs++;
      tex(F, P(s0, y, za), P(s1, y, za), P(s1, y, zb), P(s0, y, zb), WHITE, 1, slot, .02, .98, .728, .962);
      if (kind === "r") { flat(B, P(s1, y - .25, za), P(s0, y - .25, za), P(s0, y - .25, zb), P(s1, y - .25, zb), TRIM, .7); if (!d) for (let k = s0 + .6; k < s1; k += 2.6) flat(B, P(k, y - .1, zt - .2), P(k + .16, y - .1, zt - .2), P(k + .16, y - .1, za), P(k, y - .1, za), TRIM, .5); }
      else { flat(B, P(s0, 0, zb), P(s1, 0, zb), P(s1, y, zb), P(s0, y, zb), TRIM, .8); flat(B, P(s0, 0, za), P(s0, y, za), P(s0, y, zb), P(s0, 0, zb), TRIM, .6); flat(B, P(s1, y, za), P(s1, 0, za), P(s1, 0, zb), P(s1, y, zb), TRIM, .6); }
    });
  }
  // 簡單多邊形切三角形，給退縮後的屋頂用
  function cap(B, ring, h, color) {
    const p = ring.slice(), cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let g = 0; p.length > 2 && g < 400; g++) {
      const n = p.length, i = g % n, a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
      if (n > 3 && (cr(a, b, c) <= 0 || p.some(q => q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0))) continue;
      flat(B, [a[0], h, -a[1]], [b[0], h, -b[1]], [c[0], h, -c[1]], [c[0], h, -c[1]], color); p.splice(i, 1);
    }
  }
  function towers(GA, o, kind, id, dist) {
    const F = floorsOf(o), F0 = o.faces, B = o.base, rg = o.range;
    let ring = o.ring.map(p => [p.x, -p.y]); if (ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) < 0) ring.reverse();
    let E = estates.get(id); if (!E) estates.set(id, E = { org: RT.tileOrigin(id), seen: [] });
    const t = RT.towerSpec({ ring, F, type: kind || "apartment", org: E.org, seen: E.seen }), m = RT.towerMass(t, t.round || ring, F), H = o.row[0] * .1, uh = H / F, base = o.low;
    if (t.round) { const V = o.ring[0].constructor; ring = t.round; o.ring = ring.map(p => new V(p[0], -p[1])); } // 場景會用到向量的方法，要用同一個類別
    // 原本的函式只畫最下面一塊（店面、騎樓、牆腳、屋面都由它處理），外牆改成大樓的編號
    const h1 = m.pod ? m.pod.floors * uh * 1.06 : m.cap ? H - m.capF * uh : H, F1 = m.pod ? m.pod.floors : m.cap ? F - m.capF : F;
    o.row = o.row.slice(); o.row[0] = h1 * 10; o.src = o.src ? o.src.slice() : []; o.src[1] = F1;
    if (o.meta) { o.meta = o.meta.slice(); o.meta[2] = "plain"; } // 屋頂小屋改由款式決定
    const deck = col(pick(DECK, roll(t.sd, 72))), hex = parseInt(pick(DECK, roll(t.sd, 72)).slice(1), 16); o.meta ? o.meta[3] = hex : o.src[0] = hex;
    const f0 = F0.p.length, q0 = F0.i.length, w0 = F0.uv.length, H1 = GA(o), y1 = base + H1;
    const tail = { p: F0.p.splice(f0), c: F0.c.splice(f0), uv: F0.uv.splice(w0) }; F0.i.length = q0;
    const wall = col(t.wall), stone = col(pick(STONE, roll(t.sd, 50))), podWall = mix(wall, stone, .35);
    const face = (A, C, z0, z1, v0, v1, st, color, low = .8) => {
      const len = Math.hypot(C[0] - A[0], C[2] - A[2]), hb = RT.towerBays(len) / 2, k = F0.uv.length, x = 128 * (64 + (hb ? st : 15)) + 64, y = 128 * t.sd;
      F0.face([A[0], z0, A[2]], [C[0], z0, C[2]], [C[0], z1, C[2]], [A[0], z1, A[2]], color, low);
      const q = F0.uv; q[k] = q[k + 6] = x - hb; q[k + 2] = q[k + 4] = x + hb; q[k + 1] = q[k + 3] = y + v0; q[k + 5] = q[k + 7] = y + v1; S.tris += 2;
    };
    // 近處朝著軌道的牆才加立體的陽台、柱子
    const relief = (A, C, z0, zt, n, st) => {
      if (LOW || rg > NEAR * 1.25 || n < 2) return;
      const len = Math.hypot(C[0] - A[0], C[2] - A[2]); if (!RT.towerBays(len)) return;
      const ux = (C[0] - A[0]) / len, uz = (C[2] - A[2]) / len, ox = -uz, oz = ux, mx = (A[0] + C[0]) / 2, mz = (A[2] + C[2]) / 2;
      if (dist && dist(mx + ox * 2, -(mz + oz * 2)) > dist(mx, -mz) - .4) return;
      const fh = (zt - z0) / n, P = (s, d, y) => [A[0] + ux * s + ox * d, y, A[2] + uz * s + oz * d];
      RT.towerRelief({ ...t, st }, [wall.r, wall.g, wall.b], len, { F: n, level: k => z0 + k * fh, top: zt, uh: fh, foot: z0 }, (s0, s1, za, zb, d, c) => {
        const cc = { r: c[0], g: c[1], b: c[2] };
        flat(B, P(s0, d, za), P(s1, d, za), P(s1, d, zb), P(s0, d, zb), cc);
        flat(B, P(s0, 0, za), P(s0, d, za), P(s0, d, zb), P(s0, 0, zb), cc, .86); flat(B, P(s1, d, za), P(s1, 0, za), P(s1, 0, zb), P(s1, d, zb), cc, .86);
        const y = za > base + 11 ? za : zb; flat(B, P(s0, 0, y), P(s1, 0, y), P(s1, d, y), P(s0, d, y), cc, y === za ? .6 : 1); S.relief++;
      });
    };
    // 老站前的招牌：只掛在有店面的那幾面牆
    const streets = [];
    const ads = (A, C, z0, zt, n) => {
      if (!t.ad) return;
      const len = Math.hypot(C[0] - A[0], C[2] - A[2]), ux = (C[0] - A[0]) / len, uz = (C[2] - A[2]) / len;
      if (streets.some(q => Math.abs((q[0] - A[0]) * -uz + (q[2] - A[2]) * ux) < .8 && Math.abs(q[3] * uz - q[4] * ux) < .1)) boards(o, t, A, C, z0, zt, n);
    };
    const lip = (r, h, st, color) => { if (rg < MID) for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length]; face([a[0], 0, -a[1]], [c[0], 0, -c[1]], h, h + 1.05, 0, .3, 15, color, 1); } };
    if (t.ad) for (let k = 0; k < tail.uv.length / 8; k++) if (tail.uv[k * 8] >= 128 * 12) { const p = tail.p.slice(k * 12, k * 12 + 6), l = Math.hypot(p[3] - p[0], p[5] - p[2]); if (l > 1) streets.push([p[0], 0, p[2], (p[3] - p[0]) / l, (p[5] - p[2]) / l]); }
    for (let k = 0; k < tail.uv.length / 8; k++) {
      const p = tail.p.slice(k * 12, k * 12 + 12), uv = tail.uv.slice(k * 8, k * 8 + 8), slot = Math.floor(uv[0] / 128);
      if (slot > 7) { const n = F0.p.length / 3; F0.p.push(...p); F0.c.push(...tail.c.slice(k * 12, k * 12 + 12)); F0.uv.push(...uv); F0.i.push(n, n + 1, n + 2, n + 2, n + 3, n); continue; }
      const A = [p[0], p[1], p[2]], C = [p[3], p[4], p[5]], z0 = p[1], z1 = p[7], fh = H1 / F1, v0 = Math.max(0, (z0 - base) / fh), low = v0 < .6;
      // 沒有店面的一、二樓：石柱配玻璃的門廳
      const foot = low && !m.pod && F1 > 4 ? Math.min(z1, base + fh * (F > 14 ? 2 : 1)) : z0;
      if (foot > z0) face(A, C, z0, foot, v0, (foot - base) / fh, 12, podWall, .72);
      face(A, C, foot, z1, (foot - base) / fh, F1, m.pod ? 12 : t.st, m.pod ? podWall : wall, foot > z0 ? .9 : .72);
      if (z1 - foot > fh * 1.5) relief(A, C, foot - (foot > z0 ? 0 : 0), z1, Math.max(1, Math.round((z1 - foot) / fh)), m.pod ? 12 : t.st);
      if (v0 < 3) ads(A, C, base, z1, F1);
    }
    lip(ring, y1, 15, m.pod ? podWall : wall);
    let top = y1;
    const block = (r, z0, z1, n0, n1) => {
      for (let i = 0; i < r.length; i++) { const a = r[i], c = r[(i + 1) % r.length], A = [a[0], 0, -a[1]], C = [c[0], 0, -c[1]]; face(A, C, z0, z1, n0, n1, t.st, wall, .92); relief(A, C, z0, z1, n1 - n0, t.st); }
      cap(B, r, z1, deck); lip(r, z1, 15, wall); top = z1;
    };
    if (m.pod) block(m.body, y1, base + (m.cap ? H - m.capF * uh : H), F1, m.cap ? F - m.capF : F);
    if (m.cap) block(m.cap, top, base + H, F - m.capF, F);
    // 屋頂的機房、構架、斜頂；很遠只留最大的一塊
    const last = m.cap || m.body;
    if (rg < 900 || F >= 12) for (const [lo, hi, z0, z1, hx] of RT.crownOf(t, F, last).slice(0, rg < 240 ? 9 : rg < 620 ? 3 : 1)) {
      if (rg > (LOW ? 60 : 240) && Math.hypot(lo[1][0] - lo[0][0], lo[1][1] - lo[0][1]) < 2.8) continue; // 水塔這種小東西，遠了看不到
      const c = col(hx), n = lo.length;
      for (let i = 0; i < n; i++) { const a = lo[i], b = lo[(i + 1) % n], a2 = hi[i], b2 = hi[(i + 1) % n]; flat(B, [a[0], top + z0, -a[1]], [b[0], top + z0, -b[1]], [b2[0], top + z1, -b2[1]], [a2[0], top + z1, -a2[1]], c, .86); }
      cap(B, hi, top + z1, c);
    }
    S.towers++; return H;
  }

  // ───────────── 接在房子函式後面 ─────────────
  function build(GA, o, id, dist) {
    const kind = o.meta?.[1], use = o.meta?.[7], roof = o.meta?.[2], big = kind && !/townhouse|apartment|shed/.test(kind);
    if (SKIP.has(use)) return GA(o);
    if (isTower(o, kind)) { S.n++; return towers(GA, o, kind, id, dist); }
    if (big) return GA(o);
    const r0 = o.row, seed = Math.imul((o.east + r0[2] * .25) * 4 | 0, 73856093) ^ Math.imul((o.north + r0[3] * .25) * 4 | 0, 19349663) ^ r0.length;
    const isShed = kind === "shed", high = r0[0] * .1, capped = !isShed && roof !== "tile" && roof !== "temple" && !o.meta?.[4];
    // 屋面顏色；遠處看不到加蓋的零件，直接讓一部分屋頂是鐵皮的顏色
    const sheetTop = isShed || capped && o.range >= MID && high < 24 && roll(seed, 71) < .42, deck = parseInt(pick(sheetTop ? SHEET : DECK, roll(seed, 72)).slice(1), 16);
    if (capped || isShed) { if (o.meta) { o.meta = o.meta.slice(); o.meta[3] = deck; if (capped && o.meta[2] === "flat") o.meta[2] = "plain"; } else { o.src = o.src ? o.src.slice() : []; o.src[0] = deck; } }
    const F = o.faces, B = o.base, f0 = F.p.length, q0 = F.i.length, w0 = F.uv.length, b0 = B.p.length;
    const H = GA(o), h0 = o.low + H;
    if ((F.p.length - f0) / 3 * 2 !== F.uv.length - w0 || (F.p.length - f0) % 12) return H;
    const tail = { p: F.p.splice(f0), c: F.c.splice(f0), uv: F.uv.splice(w0) }; F.i.length = q0;
    if (isShed) { const c = col(pick(SIDING, roll(seed, 73))); for (let k = 0; k < tail.uv.length / 8; k++) { const n = F.p.length / 3; F.p.push(...tail.p.slice(k * 12, k * 12 + 12)); F.uv.push(...tail.uv.slice(k * 8, k * 8 + 8)); for (let i = 0; i < 4; i++) { const s = i < 2 ? .72 : 1; F.c.push(c.r * s, c.g * s, c.b * s); } F.i.push(n, n + 1, n + 2, n + 2, n + 3, n); } return H; }
    // 原本的矮女兒牆收平，改由每一戶自己的高度
    const mid = o.range < MID; o.flat6 = capped;
    if (capped && mid) for (let k = b0 / 3; k + 3 < B.p.length / 3; k++) if (Math.abs(B.p[k * 3 + 1] - h0 - .39) < 2e-3) B.p[k * 3 + 1] = h0;
    const floors = Math.max(1, Math.round((H - .8) / 3.25)), P = plan(o.ring), type = kind || (floors <= 5 && P.area < 900 ? "townhouse" : "apartment");
    const { tintOf, unit } = walls(o, P, h0, tail, seed, type, floors, id);
    if (capped && H > 5.5 && P.area > 24) {
      if (mid) roofs(o, P, h0, floors, seed, tintOf, floors > 7 ? 10 : unit);
      else if (o.range < FAR && floors <= 7 && roll(seed, 74) < .5) { const n = P.long > 26 ? 2 : 1, W = P.long / n; for (let i = 0; i < n; i++) { const a = P.u0 + W * (i + .08), b = P.u0 + W * (i + .5 + .4 * roll(seed + i, 75)), c = P.w0 + P.short * .1, d = P.w1 - P.short * .12; if (fits(P, a, b, c, d)) box(B, P, a, b, c, d, h0, h0 + 2.5, col(pick(SIDING, roll(seed + i, 76))), col(pick(SHEET, roll(seed + i, 77)))); } }
      else if (floors > 7 && o.range < 620) roofs(o, P, h0, floors, seed, tintOf, 10);
    }
    S.n++; return H;
  }
  let inner;
  Object.defineProperty(window, "house90", {
    configurable: true, get: () => inner, set(v) {
      inner = v; const house = v?.house; if (!house || v.hs6) return; v.hs6 = true;
      v.house = (o, GA, tile, idx, dist) => house(o, q => {
        if (!S.on || S.error) return GA(q);
        const t = performance.now(), F = q.faces, B = q.base, mark = [F.p.length, F.c.length, F.uv.length, F.i.length, B.p.length, B.c.length, B.uv.length, B.i.length], keep = [q.meta, q.src, q.row, q.ring];
        try { return build(GA, q, tile, dist); } catch (e) {
          S.error = String(e?.stack || e); console.error("[房子] 停用：" + S.error);
          [F.p, F.c, F.uv, F.i, B.p, B.c, B.uv, B.i].forEach((a, i) => a.length = mark[i]); [q.meta, q.src, q.row, q.ring] = keep; return GA(q);
        } finally { S.ms += performance.now() - t; }
      }, tile, idx, dist);
    }
  });

  // ───────────── 外牆貼圖 ─────────────
  // 每大格是三開間乘三層樓，一小格 85.3 像素，約 3.45 公尺寬、3.25 公尺高。底色近白，牆色由房子自己上。
  function paint(canvas) {
    const g = canvas.getContext("2d"), K = canvas.width / 1024, C = 256 / 3; let seed = 20261223;
    const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296, one = a => a[rnd() * a.length | 0];
    const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
    const GLASS = ["#2e4a60", "#384f60", "#41606f", "#33495c", "#49626c", "#2b4156"], CURTAIN = ["#cfc6b6", "#b9b3a6", "#c4ccd0", "#a7ab9c", "#d8d2c4"];
    // 窗：鋁框、窗扇、窗簾或毛玻璃
    function win(x, y, w, h, n, frame = "#c3c7c6", cover = .4) {
      R(x - 2, y - 2, w + 4, h + 4, "#4b4d4c"); R(x - 1, y - 1, w + 2, h + 2, frame);
      for (let i = 0; i < n; i++) { const X = x + i * w / n + .6, W = w / n - 1.2, q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, "#1c2935"); q.addColorStop(.35, one(GLASS)); q.addColorStop(1, "#7d959c"); g.fillStyle = q; g.fillRect(X, y, W, h); if (rnd() < cover) R(X, y, W, rnd() < .5 ? h : h * (.35 + .5 * rnd()), one(CURTAIN)); R(X, y + h * .52, W, .7, "#10182040"); }
      R(x, y, w, 2.5, "#0d151d70");
    }
    const grille = (x, y, w, h, c = "#d3d5d0", step = 5) => { for (let i = x; i <= x + w; i += step) { R(i, y, 1.6, h, "#2f353670"); R(i, y, .9, h, c); } for (let j = y + 1; j < y + h; j += h / 3 - .4) R(x, j, w, 1.4, c); };
    const ac = (x, y) => { R(x - 1, y + 2, 19, 13, "#1a181455"); R(x, y, 18, 11.5, "#d9d6cb"); R(x + 1.5, y + 1.5, 10, 8.5, "#6f7472"); for (let i = 0; i < 10; i += 2) R(x + 1.5 + i, y + 1.5, .9, 8.5, "#cbc7bb"); R(x + 4, y + 12, 1.2, 14 + rnd() * 12, "#5a4c3a38"); };
    const streak = (x, w, y0, h, a = "2e") => { const q = g.createLinearGradient(0, y0, 0, y0 + h); q.addColorStop(0, "#40382f" + a); q.addColorStop(1, "#40382f00"); g.fillStyle = q; g.fillRect(x, y0, w, h); };
    const tiles = (a = "1c") => { for (let y = 0; y < C; y += 4) R(0, y, C, .8, "#2b2926" + a); for (let x = 0; x < C; x += 7) R(x, 0, .7, C, "#2b2926" + a); };
    const plants = (x, y, w) => { for (let i = 0; i < w / 1.7; i++) R(x + rnd() * w, y - rnd() * 8, 2.6, 3 + rnd() * 5, one(["#48622f", "#6b7f3c", "#38593f", "#7a9560"])); R(x, y, w, 3.5, "#9c5d43"); };
    const wash = (x, y, w) => { R(x, y, w, .9, "#e4e2da"); for (let i = 2; i < w - 6; i += 7 + rnd() * 3) R(x + i, y + .8, 5.5, 8 + rnd() * 7, one(["#c9d3d8", "#b7605a", "#d9c58e", "#6f8aa3", "#e9e6dd", "#8a9a7d"])); };
    // 樓板線與底色
    function ground(tile) { R(0, 0, C + 1, C + 1, one(["#f7f4ec", "#f3f2ec", "#f6f1e6", "#f1f1ee"])); if (tile) tiles(); else for (let i = 0; i < 5; i++) R(rnd() * 80, rnd() * 80, 6 + rnd() * 18, 4 + rnd() * 12, "#6d675c0d"); for (let i = 0; i < 6; i++) streak(rnd() * 82, 1 + rnd() * 5, 0, 18 + rnd() * 55, "24"); }
    const slab = () => { R(0, 0, C + 1, 2.4, "#3f3b3548"); R(0, C - 4, C + 1, 4, "#fbf9f2"); R(0, C - 1.1, C + 1, 1.1, "#5d595140"); };
    const CELL = {
      // 0 磁磚牆開鋁窗，部分加鐵窗或冷氣
      0(p, f) { ground(1); const wide = p !== 1, x = wide ? 13 : 24, w = wide ? 58 : 36, k = (p + f * 2) % 5; streak(x, 4, 58, 24); streak(x + w - 4, 4, 58, 20); win(x, 20, w, 36, wide ? 4 : 2); R(x - 5, 13, w + 10, 3, "#e6e2d7"); R(x - 5, 16, w + 10, 2, "#2a272040"); R(x - 3, 58, w + 6, 2.4, "#c8c4b9"); if (k === 1 || k === 3) grille(x - 1, 17, w + 2, 41); if (k === 2) ac(x + w - 14, 62); if (k === 4) plants(x + 6, 57, 22); slab(); },
      // 1 側牆與後牆：大片水泥，零星小窗、水管與水痕
      1(p, f) { ground(0); for (let i = 0; i < 5; i++) streak(rnd() * 78, 3 + rnd() * 9, 0, 40 + rnd() * 45, "30"); const k = (p * 2 + f) % 6; if (k === 1) { win(34, 24, 17, 15, 2, "#b9bdbc", .5); R(31, 20, 23, 2, "#bdb9ae"); streak(34, 17, 41, 36, "3a"); } else if (k === 4) { win(22, 24, 38, 27, 2, "#b9bdbc", .5); grille(21, 21, 40, 32, "#b9bcb7"); R(17, 16, 48, 3, "#cfccc2"); streak(22, 38, 55, 26, "34"); } else if (k === 2) { R(44, 26, 11, 9, "#4a4f50"); R(45, 27, 9, 7, "#8b8f8d"); } if (p === 0) { R(5, 0, 2.6, C, "#b8b6ae"); R(7.4, 0, .8, C, "#3a383250"); } R(0, 0, C + 1, 1.2, "#4a463f30"); R(0, C - 1.2, C + 1, 1.2, "#ffffff40"); },
      // 2 大樓陽台：實牆欄杆，裡面是落地窗與冷氣主機
      2(p, f) { ground(1); if (p === 1) { win(18, 16, 48, 40, 3); R(14, 58, 56, 2.5, "#d6d2c6"); } else { R(5, 5, 76, 60, "#54534e"); R(9, 9, 68, 52, "#7d7c76"); win(14, 13, 44, 47, 3, "#b7bbba"); if ((p + f) % 2) ac(60, 47); R(5, 5, 76, 7, "#1d1c1a80"); R(2, 46, 82, 24, "#f4f0e6"); for (let y = 46; y < 70; y += 4) R(2, y, 82, .8, "#2b29261c"); R(2, 44, 82, 2.4, "#d9d6cc"); R(4, 40, 78, 1.3, "#8f9592"); for (let x = 6; x < 82; x += 12) R(x, 40, 1.2, 5, "#8f9592"); R(2, 70, 82, 3, "#24211d4a"); } slab(); },
      // 4 陽台外推的整排鋁窗
      4(p, f) { ground(1); win(4, 14, 78, 40, 5, "#cfd3d2", .5); R(4, 27, 78, 1.6, "#c6cac8"); R(1, 6, 84, 6, "#e9e6dc"); R(1, 12, 84, 2.4, "#26231f66"); R(1, 55, 84, 24, "#f2ede1"); for (let y = 57; y < 79; y += 4) R(1, y, 84, .8, "#2b292620"); R(1, 55, 84, 2, "#dad7cd"); if ((p + f) % 3 === 0) ac(56, 60); if ((p + f * 2) % 4 === 1) R(4, 14, 78, 9, "#8a9b93"); slab(); },
      // 5 突出的鐵窗籠：雨棚、欄杆、盆栽與衣物
      5(p, f) { ground(0); win(11, 18, 62, 44, 3, "#a9adac", .35); R(6, 66, 74, 5, "#1f1c194a"); const c = one(["#d6d8d3", "#b9c4c0", "#8c9995", "#c5b8a4"]); if ((p + f) % 3 === 1) wash(12, 20, 60); if ((p + f) % 3 === 2) plants(12, 60, 40); grille(6, 14, 73, 50, c); R(4, 62, 77, 3, c); R(3, 7, 79, 6, one(["#7f9a8c", "#b9beba", "#94a6b0", "#a08b77"])); R(3, 13, 79, 2, "#1d1a1760"); streak(8, 12, 68, 16, "40"); if ((p * 2 + f) % 4 === 0) ac(60, 66); slab(); },
      // 6 開放式陽台：磁磚矮牆、鐵欄杆、晾衣
      6(p, f) { ground(1); R(5, 7, 76, 60, "#4b4a46"); R(9, 10, 68, 52, "#8b8982"); win(33, 14, 40, 46, 2, "#aeb2b0"); R(13, 16, 15, 45, "#75695a"); R(5, 7, 76, 8, "#1b1a187a"); if ((p + f) % 2 === 0) wash(8, 18, 66); R(2, 49, 82, 21, "#efeadd"); R(2, 55, 82, 8, one(["#a77f69", "#8b9b8c", "#b9ab93", "#97755f"])); R(2, 47, 82, 2.4, "#dcd9cf"); for (let x = 5; x < 82; x += 5) R(x, 39, 1.1, 9, "#5b625f"); R(3, 38, 80, 1.5, "#6f7673"); if ((p + f * 2) % 3 === 1) plants(48, 47, 24); R(2, 70, 82, 3, "#24211d50"); slab(); },
      // 7 窗上加浪板雨遮
      7(p, f) { ground(0); const wide = p !== 2, x = wide ? 10 : 20, w = wide ? 64 : 44; win(x, 27, w, 32, wide ? 4 : 2); if ((p + f) % 2) grille(x - 2, 24, w + 4, 38); R(x - 3, 61, w + 6, 2.6, "#c1beb3"); streak(x, w * .4, 64, 20, "3c"); const c = one(["#6f9482", "#b8bdba", "#7d98ab", "#93806c", "#86a596"]); g.fillStyle = c; g.beginPath(); g.moveTo(x - 1, 9); g.lineTo(x + w + 1, 9); g.lineTo(x + w + 6, 22); g.lineTo(x - 6, 22); g.fill(); for (let i = 0; i < w; i += 4) R(x + i, 9, .9, 13, "#1b1f1d2c"); R(x - 6, 22, w + 12, 3.4, "#17151266"); if ((p * 2 + f) % 3 === 0) ac(x + w - 18, 66); slab(); }
    };
    // 鐵皮屋最下排：鐵捲門、開窗的浪板、整片浪板
    const ribs = (step, dark) => { R(0, 0, C + 1, C + 1, "#eceeea"); for (let x = 0; x < C; x += step) { R(x, 0, step * .34, C, dark); R(x + step * .5, 0, step * .28, C, "#ffffffb0"); } };
    const SHED = [
      () => { R(0, 0, C + 1, C + 1, "#e9e6dc"); R(6, 5, 73, 9, "#b3b5b0"); R(6, 14, 73, C - 14, "#c3c6c1"); for (let y = 15; y < C; y += 3.6) { R(6, y, 73, 1.1, "#5e646290"); R(6, y + 1.2, 73, .8, "#f0f2ee"); } R(4, 5, 2.5, C, "#8b8e8a"); R(79, 5, 2.5, C, "#8b8e8a"); R(6, 14, 73, 3, "#1c1b195a"); R(6, C - 2, 73, 2, "#3c3a36"); },
      () => { R(0, 0, C + 1, C + 1, "#eae7dd"); win(8, 16, 30, 32, 2); grille(6, 14, 34, 36); R(46, 14, 33, C - 14, "#8d8f8b"); R(48, 16, 29, C - 16, "#b3a491"); R(62, 16, 1.2, C, "#5d5448"); for (let y = 20; y < C; y += 14) { R(50, y, 10, 9, "#8f7e68"); R(65, y, 10, 9, "#8f7e68"); } R(3, 7, 79, 4, "#c0bdb2"); R(3, 11, 79, 2.6, "#26231f5c"); R(0, C - 5, C + 1, 5, "#9d9a91"); },
      () => ribs(5, "#6a716f8c")
    ];
    g.save();
    const cell = (x, y, f) => { g.setTransform(K, 0, 0, K, x * K, y * K); g.save(); g.beginPath(); g.rect(0, 0, C, C); g.clip(); f(); g.restore(); };
    for (const [slot, f] of Object.entries(CELL)) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) cell(slot % 4 * 256 + x * C, (slot / 4 | 0) * 256 + y * C, () => f(x, y));
    SHED.forEach((f, x) => cell(512 + x * C, 512 + 2 * C, f));
    g.restore();
  }
  // 大樓的牆面由著色器畫，遠近都清楚，不靠貼圖。掛在外牆材質上，整頁一次。
  function glaze(m) {
    const before = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = function (sh, r) {
      before.call(this, sh, r);
      const at = "vec4 sampledDiffuseColor=textureGrad(map, painted44, dFdx(vMapUv)*size44, dFdy(vMapUv)*size44);", id = "vec2 paneId=floor(vMapUv*vec2(12.,4.));";
      let f = sh.fragmentShader; if (f.split(at).length !== 2 || f.split(id).length !== 2) { S.error ||= "外牆著色器對不上"; return; }
      f = f.replace(at, () => at + `
 float rtG=0.;
 if(slot44>=64.){
  float rtS=slot44-64.,rtD=floor(vMapUv.y/128.);vec2 rtU=vec2(vMapUv.x-slot44*128.-64.,vMapUv.y-rtD*128.);vec3 rtC,rtT;
  vec2 rtW=fwidth(rtU);twTower(rtS,rtD/255.,vColor.rgb,rtU.x,rtU.y,999.,rtW,rtC,rtG,rtT);
  // 這裡的陽光比地景地圖強，牆面收一點、玻璃壓暗，白天的窗才會比牆深
  float rtL=dot(rtC,vec3(.3,.59,.11));rtC=mix(vec3(rtL),rtC,.64)*.76;rtT*=(rtS>5.5&&rtS<6.5)?.42:.46;
  sampledDiffuseColor=vec4(mix(rtC,rtT,rtG)/max(vColor.rgb,vec3(.02)),1.);
 }`).replace(id, () => `vec2 paneId=slot44>=64.?floor(vMapUv):floor(vMapUv*vec2(12.,4.));`)
        .replace("float glassRatio=smoothstep(.026,.084,sampledDiffuseColor.b-sampledDiffuseColor.r);", () => `float glassRatio=slot44>=64.?rtG*(slot44>69.5&&slot44<70.5||slot44>75.5?.8:.2):smoothstep(.026,.084,sampledDiffuseColor.b-sampledDiffuseColor.r);
vec2 rtN=fwidth(vMapUv);
if(slot44>=64.){   // 上面的比例只管倒影；夜裡亮著的窗照整片玻璃算。遠到分不出一扇扇時取平均，才不會閃
 paneLight=mix(paneLight,.35,smoothstep(.4,1.1,max(rtN.x,rtN.y)));outgoingLight+=(rtG-glassRatio)*riNight*paneLight*vec3(.94,.58,.24);
}
#ifdef USE_FOG
 // 玻璃映出來的東西：往上看是天空，往下是對面的樓影和街道，每扇窗略歪一點
 if(slot44>=64.&&rtG>.01){
  vec3 rtV=normalize(vViewPosition),rtO=normalize((vec4(-vViewPosition,0.)*viewMatrix).xyz);float rtS=slot44-64.,rtK=tTh(paneId+7.),rtE=rtO.y+(rtK-.5)*.05,rtZ=atan(rtO.x,rtO.z)*9.;
  float rtH=mix(.02,.30,tTh(vec2(floor(rtZ),5.)))*step(.25,tTh(vec2(floor(rtZ),9.))),rtQ=smoothstep(rtH-.012,rtH+.012,rtE),rtR=1.-clamp(abs(dot(normal,rtV)),0.,1.);
  vec3 rtM=mix(fogColor*mix(vec3(.30,.30,.29),vec3(.44,.42,.38),tTh(vec2(floor(rtZ),2.))),fogColor*1.06,rtQ);
  bool rtB=rtS>5.5&&rtS<6.5||rtS>11.5;outgoingLight=mix(outgoingLight,rtM,rtG*((rtB?.20:.03)*(.6+.8*rtK)+(rtB?.55:.28)*rtR*rtR*rtR));
 }
#endif`);
      sh.fragmentShader = f.replace("void main() {", () => RT.TOWER_GLSL + "\nvoid main() {");
    };
    m.customProgramCacheKey = () => key + "|rt"; m.needsUpdate = true;
  }
  // 整頁共用同一張外牆貼圖，找到並重畫一次就收工。
  let beat = 0;
  (function find() {
    if (!S.on || S.error || S.atlas) return;
    requestAnimationFrame(find);
    if (!S.n || ++beat % 6) return;
    let map = null, mat = null; for (const sc of window.RideEnv2?.scenes || []) { if (map) break; sc.traverse(o => { const m = o.material?.map; if (!map && m && /外牆$/.test(m.name) && m.image?.getContext) map = m, mat = o.material; }); }
    if (map) try { if (RT) glaze(mat); paint(map.image); map.needsUpdate = true; S.atlas++; } catch (e) { S.error = String(e?.stack || e); console.error("[房子] 貼圖停用：" + S.error); }
  })();
})();
