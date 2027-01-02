// 沿線街上的車流、停放車輛與行人。接手場景包原本的 street48 圖層，window.rideStreet={on:false} 可退回原樣。
// 場景包在兩個地方呼叫：每建一條路呼叫 road()，整塊場景建好呼叫 layer()；接點由 scripts/patch_ride_street.mjs 補上。
// 車子沿整個路網行駛：路口有號誌或讓車，平交道在列車通過前不放行，高架道路也有車。全為示意，不代表實際路況。
;(() => {
  'use strict';
  const S = { on: true, error: null, builds: 0, ms: 0, get stats() { return cur?.stats; } };
  window.street90 = { state: S, road, layer, get now() { return cur; } };
  const off = () => window.rideStreet?.on === false || !S.on;
  const quit = e => { if (S.error) return; S.error = String(e?.stack || e); S.on = false; if (kit) kit.group.visible = false; console.warn('[街道] 停用：' + S.error); };
  let T = null, kit = null, cur = null;
  import(new URL('three.js', document.baseURI).href).then(m => { T = m; }).catch(quit);

  // R：看得到車的半徑；near、mid：近景與中景模型的距離；man：行人距離；move、still：行駛與停放的上限
  const LEVEL = {
    fine: { R: 270, move: 240, near: 46, mid: 130, man: 85, still: 420 },
    standard: { R: 215, move: 150, near: 30, mid: 90, man: 58, still: 260 },
    smooth: { R: 185, move: 110, near: 24, mid: 75, man: 48, still: 180 },
    light: { R: 145, move: 70, near: 18, mid: 58, man: 38, still: 120 }
  }[window.rideQuality?.loaded] || { R: 215, move: 150, near: 30, mid: 90, man: 58, still: 260 };
  // 一天之中每個整點的車流多寡，尖峰為 1
  const BUSY = [.34, .22, .16, .14, .16, .32, .7, 1, 1, .92, .9, .92, .95, .92, .9, .92, .97, 1, 1, .95, .88, .78, .62, .46];
  const PUSH = matchMedia('(pointer:fine)').matches ? .3 : .5; // 陰影圖的格子在手機上大一倍
  const CLEAR = 9; // 停止線沿著路離軌道中心至少幾公尺
  const TILE = 1280, CELL = 32, { hypot, min, max, floor, ceil, abs, PI } = Math;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 1972281) ^ Math.imul(b | 0, 0x9716a5e9) ^ Math.imul(c | 0, 0x54be9175); h = Math.imul(h ^ h >>> 16, 0x7feb352d); h = Math.imul(h ^ h >>> 15, 0x846ca68b); return (h ^ h >>> 16) >>> 0; };
  const rng = x => () => { x = x + 0x6d2b79f5 | 0; let z = Math.imul(x ^ x >>> 15, x | 1); z ^= z + Math.imul(z ^ z >>> 7, z | 61); return ((z ^ z >>> 14) >>> 0) / 4294967296; };

  // ───────── 從場景包收資料 ─────────
  const bags = new WeakMap();
  // 這一點鋪半寬 w 的路，左右會不會碰到隧道襯：會的話回傳襯裡面的高低範圍。near 要先量過這一點
  const bore = (near, x, z, w) => {
    const top = near.track(), b = near.kind134?.() === 2 && top != null && globalThis.b90?.bore?.(near.p90()); if (!b) return null;
    const a = (x - b.x) * b.cs - (z - b.z) * b.sn; return a > b.lo - w && a < b.hi + w ? [top - 4.3, top + b.top + .2] : null;
  };
  // 地形資料比洞頂低的地方，路會橫穿隧道。場景包自己畫的路面：跨過隧道的那一段壓到地底，兩端在襯外面垂直折下去
  function bury(K, p, m, w, near, street) {
    for (let e = K.length - 1; e > 0; e--) { // 有街廓貼圖的段落場景包不畫，只看連續沒貼圖的 K[g..e]
      const bare = i => !street?.((K[i].x + K[i - 1].x) / 2, (K[i].y + K[i - 1].y) / 2);
      if (!bare(e)) continue;
      let g = e - 1, len = K[e].len; while (g > 0 && bare(g)) len += K[g--].len;
      if (near(p + K[g].x, m - K[g].y) - len <= w + NEAR) sink(K, g, e, p, m, w, near);
      e = g + 1;
    }
  }
  const NEAR = 24, deep = q => ({ ...q, top: -90 });
  function sink(K, g, e, p, m, w, near) {
    const at = (i, t) => { const a = K[i - 1], b = K[i]; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, top: a.top + (b.top - a.top) * t, len: 0 }; };
    const runs = []; let run = null, last = null;
    for (let i = g + 1; i <= e; i++) {
      const c = at(i, .5), n = near(p + c.x, m - c.y) - K[i].len / 2 > w + NEAR ? 1 : ceil(K[i].len / 1.8) || 1;
      for (let k = i > g + 1 ? 1 : 0; k <= n; k++) {
        const q = at(i, k / n), x = p + q.x, z = m - q.y, h = near(x, z) < w + NEAR ? bore(near, x, z, w) : null;
        if (h) { run || runs.push(run = { from: last, to: null, low: false }); if (q.top > h[0] && q.top < h[1]) run.low = true; }
        else if (run) { run.to = [i, q]; run = null; }
        last = [i, q];
      }
    }
    for (const { from: u, to: v, low } of runs.reverse()) {
      if (!low) continue; const i = u ? u[0] : g, j = v ? v[0] : e + 1;
      const add = [...u ? [u[1], deep(u[1])] : [deep(K[g])], ...v ? [deep(v[1]), v[1]] : [deep(K[e])]];
      K.splice(i, j - i, ...add);
    }
  }
  // 單洞雙線的中央離兩股都夠遠，場景包會在洞裡種草：量離軌距離時，襯裡面一律當成貼著軌道
  function narrow(near) {
    const pier = near.pier; if (!pier || near.lined) return; near.lined = true;
    near.pier = (x, z, all) => { const d = pier(x, z, all); return all && d < NEAR && bore(near, x, z, 0) ? 0 : d; };
  }
  // K 是這條路的取樣點（圖磚座標，top 是路面高），half 半寬，near 是離本線軌道的距離
  function road(parent, p, m, K, half, bridge, near, tile) {
    narrow(near); collect(parent, p, m, K, half, bridge, near, tile);
    if (!bridge) try { bury(K, p, m, half + .3, near, tile.plot44?.street); } catch (e) { quit(e); }
  }
  function collect(parent, p, m, K, half, bridge, near, tile) {
    if (off() || half < 1.9 || K.length < 2) return;
    try {
      if (!bridge) uproot(tile, K, half - .2);
      let len = 0;
      for (let i = 1; i < K.length; i++) len += K[i].len;
      const reach = LEVEL.R + 60, d = near(p + K[0].x, m - K[0].y);
      let bag = bags.get(parent);
      if (bridge && d - len < 460) { // 橋面高度與範圍，給 rails 收掉重疊處的護牆
        if (!bag) bags.set(parent, bag = { roads: [], tiles: new Map() });
        (bag.spans ||= []).push({ id: tile.id, w: half, s: Float32Array.from(K.flatMap(q => [p + q.x, q.top, m - q.y])) });
      }
      if (d - len > reach) return;
      if (!bag) bags.set(parent, bag = { roads: [], tiles: new Map() });
      if (!bag.tiles.has(tile.id)) bag.tiles.set(tile.id, { id: tile.id, p, m, i: Math.round(tile.east / TILE), j: Math.round(tile.north / TILE), rows: tile.data[2] });
      const n = K.length, a = new Float32Array(n * 3), f = new Uint8Array(n), street = !bridge && tile.plot44?.street;
      for (let i = 0; i < n; i++) {
        a[i * 3] = p + K[i].x; a[i * 3 + 1] = K[i].top; a[i * 3 + 2] = m - K[i].y;
        if (i && street) f[i] = street((K[i].x + K[i - 1].x) / 2, (K[i].y + K[i - 1].y) / 2) ? 1 : 0; // 1：路面由街廓貼圖顯示
      }
      bag.roads.push({ a, f, w: half, b: bridge });
    } catch (e) { quit(e); }
  }
  // 樹在鋪完路之後才種：落在車道上的先從清單拿掉
  function uproot(tile, K, w) {
    for (const q of tile.plot44?.plan?.plots || []) {
      const x = tile.east - q.X, y = q.Y - tile.north; let hit = null; if (!q.grove?.length) continue;
      for (let i = 1; i < K.length; i++) {
        const ax = K[i - 1].x + x, ay = y - K[i - 1].y, dx = K[i].x - K[i - 1].x, dy = K[i - 1].y - K[i].y, l = dx * dx + dy * dy || 1;
        if (max(ax, ax + dx) < -w || min(ax, ax + dx) > q.size + w || max(ay, ay + dy) < -w || min(ay, ay + dy) > q.size + w) continue;
        for (const g of q.grove) { const k = clamp(((g[0] - ax) * dx + (g[1] - ay) * dy) / l); if ((g[0] - ax - dx * k) ** 2 + (g[1] - ay - dy * k) ** 2 < w * w) (hit ||= new Set()).add(g); }
      }
      if (hit) q.grove = q.grove.filter(g => !hit.has(g));
    }
  }
  function layer(parent, plan, E, N, height, dist) {
    if (off() || !plan) return false; // 有些路段沒有街廓資料，照原本的程式略過
    const bag = bags.get(parent) || { roads: [], tiles: new Map() };
    bags.delete(parent);
    const L = new Layer(parent, plan, E, N, height, dist, bag);
    parent.userData.drawStreet48 = (t, eye) => { if (S.on) try { L.frame(t, eye); } catch (e) { quit(e); } };
    return true;
  }

  // 投影。畫陰影圖時沿光線往後挪一點，牆面與橋面才不會被自己的影子畫出細條紋；n 是只畫前幾個索引
  function casts(mesh, n) {
    let start = 0, count = Infinity; mesh.castShadow = true;
    mesh.onBeforeShadow = (r, o, c, s, g, depth) => { globalThis.shadowTwin90?.(mesh, depth); o.modelViewMatrix.elements[14] -= PUSH; if (n) { ({ start, count } = g.drawRange); g.setDrawRange(0, n); } };
    if (n) mesh.onAfterShadow = (r, o, c, s, g) => g.setDrawRange(start, count);
  }

  // ───────── 路網 ─────────
  const AXIS = (hx, hz) => { let a = Math.atan2(hz, hx); if (a < 0) a += PI; return a >= PI ? a - PI : a; };
  const turnOf = (a, b) => { const d = abs(a - b); return min(d, PI - d); };
  class Layer {
    constructor(parent, plan, E, N, height, dist, bag) {
      Object.assign(this, { parent, plan, E, N, height, dist, ready: false, V: [], roads: [], nodes: [], pieces: [], cells: new Map(), masks: new Map(), plots: [], live: [], at: null, last: null });
      this.stats = plan.stats.street48 = { props: 0, paths: 0, triangles: 0, peak: 0, draws: 0, parkCar: 0, parkBike: 0, person: 0, driveCar: 0, driveBike: 0 };
      this.mends = T && [...bag.tiles.values()].map(t => mend(parent, t)).filter(Boolean); // 趕在編譯之前接上；開頁時 three 還沒到，留到 build 再接
      this.job = this.build(bag);
      const pump = () => { if (this.ready || !S.on) return; try { if (!T || !this.work(5)) setTimeout(pump, T ? 0 : 30); } catch (e) { quit(e); } };
      setTimeout(pump, 0);
    }
    work(ms) { // 分段做，不卡住畫面
      const t = performance.now();
      while (!this.ready && performance.now() - t < ms) if (this.job.next().done) { this.ready = true; this.job = null; S.builds++; }
      return this.ready;
    }
    *build({ roads, tiles, spans }) {
      const { E, N, height, dist } = this, t0 = performance.now();
      this.mends ||= [...tiles.values()].map(t => mend(this.parent, t)).filter(Boolean);
      for (const t of tiles.values()) { this.pave(t); this.masks.set(t.i + '_' + t.j, footprint(t, dist)); yield; }
      for (const plot of this.plan.plots) if (plot.street48) { this.plots.push({ x: plot.X - E + 212, z: N - plot.Y + 212, dx: plot.X - E, dz: N - plot.Y, raw: plot.street48.still, items: null }); this.stats.props += plot.street48.still.length; this.stats.paths += plot.street48.lanes.length; }
      let n = 0;
      // 平交道以場景資料的標誌位置為準；輕軌走平面，路口全部放行
      const light = this.light = /^(krtc-C|ntdlrt|ntalrt)/.test(globalThis.summary45?.id || ''), posts = [];
      for (const q of this.plan.plots) for (const m of q.markers129 || []) if (m[0] === 1) posts.push([q.X - E + m[1], N - q.Y + m[2]]);
      const real = (x, z) => light || posts.some(p => hypot(p[0] - x, p[1] - z) < 32);
      // 標誌表漏了的官方平交道：林鐵的在 hill-data.js，台鐵的在 gates.js（雙線、多股的站場，路最靠近的不一定是本線，放寬到 14 公尺）
      const known = (x, z) => !light && (globalThis.hill90?.crossing?.(E + x, N - z) || globalThis.streetGates?.some(([a, b]) => hypot(a - E - x, N - b - z) < 14));
      for (const r of roads) { const q = trace(r, E, N, height, dist, real, light, known); if (q) this.roads.push(q); if (++n % 12 === 0) yield; }
      // 同一處已經有路好好地跨過去，沿著軌道走的那條就不另外開口
      if (globalThis.streetGates) { const over = this.roads.flatMap(r => r.gates.filter(g => !g.cut)); for (const r of this.roads) r.gates = r.gates.filter(g => {
        if (!g.cut || !over.some(o => hypot(o.x - g.x, o.z - g.z) < 12)) return true;
        r.block.push([g.r0, g.r1]); r.block.sort((a, b) => a[0] - b[0]); for (let i = 0; i < r.n; i++) if (r.arc[i] >= g.r0 && r.arc[i] <= g.r1) r.shut[i] = 1;
      }); }
      yield* this.rails(spans);
      yield* this.link();
      yield;
      for (const r of this.roads) for (const g of r.gates) this.ramp(r, g);
      this.surface();
      yield;
      this.fixtures();
      yield;
      for (const t of tiles.values()) { const g = this.parent.getObjectByName(t.id); yield* this.fells(g); yield* this.shade(g); }
      const foot = { p: [], a: [], i: [] }; for (const t of tiles.values()) { yield* this.foot(t, foot); t.rows = null; }
      this.footing(foot);
      yield;
      for (const m of this.mends) { fillMask(m, this.roads, this.lights); yield; }
      S.build = performance.now() - t0;
    }
    built(x, z) { // 這一點在不在房子裡
      const X = this.E + x, Y = this.N - z, m = this.masks.get(floor(X / TILE) + '_' + floor(Y / TILE));
      if (!m) return false;
      const i = floor((X % TILE) / 1.25) + floor((Y % TILE) / 1.25) * 1024;
      return (m.bits[i >> 3] >> (i & 7) & 1) === 1;
    }
    town(x, z) { const X = this.E + x, Y = this.N - z, m = this.masks.get(floor(X / TILE) + '_' + floor(Y / TILE)); return m ? clamp(m.town[floor((X % TILE) / 80) + floor((Y % TILE) / 80) * 16] / 7) : 0; }

    // 遠處的地面是二十公尺一格的草地色：房屋密的地方改成鋪面色，樓房才不會站在草坪上
    pave(t) {
      const mesh = this.parent.getObjectByName(t.id)?.getObjectByName('ground'), color = mesh?.geometry.attributes.color; if (!color || color.count < 4225) return;
      const v = new Float32Array(4225);
      for (const U of t.rows || []) {
        let x = 0, y = 0, a = 0; const n = (U.length - 2) / 2;
        for (let i = 0, j = n - 1; i < n; j = i++) { const p = U[2 + i * 2], q = U[3 + i * 2], u = U[2 + j * 2], w = U[3 + j * 2]; x += p; y += q; a += u * q - p * w; }
        x = x / n / 80; y = y / n / 80; a = min(1.4, abs(a) / 32 / 260 + .16);
        for (let i = max(0, floor(x) - 1); i <= min(64, floor(x) + 2); i++) for (let j = max(0, floor(y) - 1); j <= min(64, floor(y) + 2); j++) { const d = hypot(i - x, j - y); if (d < 2) v[i + j * 65] += a * (1 - d / 2); }
      }
      const c = color.array; // 顏色是線性值
      for (let i = 0; i < 4225; i++) { const k = clamp(v[i] * 1.15 - .12) * .82; if (k <= 0 || c[i * 3 + 2] > c[i * 3] * 1.15) continue; const g = .9 + (hash(i, t.i, t.j) % 100) / 500; for (let j = 0; j < 3; j++) c[i * 3 + j] += (PAVE[j] * g - c[i * 3 + j]) * k; }
      color.needsUpdate = true;
    }
    // 路寬橫跨一段有坡度的鋼軌。從這塊地景的軌道取樣點估算縱坡，
    // 讓鋪面兩側跟著高低差走，避免上坡前一截鋼軌被水平鋪面埋掉。
    crossingGrade(r, g) {
      const dist = this.dist, rails = this.rails90(g);
      if (rails) return rails;
      if (r.b || !dist.p90 || dist(g.x, g.z) > 3.4) return;
      const p = dist.p90();
      if (!p || p[2] == null || p[3] !== 0) return;
      const i = r.arc.findIndex(a => a >= g.mid - .01), a = max(0, i - 1), b = min(r.n - 1, i + 1);
      const dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], len = hypot(dx, dz);
      if (!len) return;
      // 道路法向的兩邊各找一點，間距要大於車包最疏的取樣間距。
      const point = k => { dist(p[0] - k*dz/len, p[1] + k*dx/len); return dist.p90(); };
      const u = point(-20), v = point(20);
      if (u?.[2] == null || v?.[2] == null) return;
      const x = v[0] - u[0], z = v[1] - u[1], l = x*x + z*z, slope = (v[2] - u[2]) / l;
      if (l < 64 || abs(slope)*Math.sqrt(l) > .1) return;
      return (X, Z) => p[2] + ((X-p[0])*x + (Z-p[1])*z)*slope;
    }
    // 列車頁登記了線形的（rails90）：平交道前後每 4 公尺取一個斷面，本線與旁邊每一股的軌面各照自己的高度，兩股之間漸變
    rails90(g) {
      const t = globalThis.rails90?.get(this.E + ',' + this.N); if (!t) return null;
      const style = t.style, along = (c, x, z) => (x - c.x) * c.sn + (z - c.z) * c.cs; let s = 0, near = 1e9;
      for (let u = -600; u <= t.length + 600; u += 40) { const p = t.at(u), d = hypot(p.x - g.x, p.z - g.z); if (d < near) { near = d; s = u; } }
      for (let i = 0, d = 1; i < 8 && abs(d) > .05; i++) s -= d = along(style.crossSection(s), g.x, g.z);
      const cuts = []; for (let u = s - 36; u <= s + 36; u += 4) {
        const c = style.crossSection(u), up = (style.crossSection(u + 2).y - style.crossSection(u - 2).y) / 4, lines = [[0, c.y]];
        for (const n of style.neighbors(u, c) ?? []) lines.push([n.delta, n.y ?? c.y]); for (const n of t.yardRails1221?.(u, c) ?? []) lines.push([n.delta, c.y + (n.rise || 0)]);
        cuts.push({ c, up, lines: lines.filter(l => abs(l[1] - c.y) < 1.5) });
      }
      const { c, lines } = cuts[9], side = (g.x - c.x) * c.cs - (g.z - c.z) * c.sn; if (!lines.some(l => abs(l[0] - side) < 3.4)) return null;
      const spot = (x, z) => { let k = null, far = 1e9; for (const q of cuts) { const d = along(q.c, x, z); if (abs(d) < abs(far)) { far = d; k = q; } } return [k, far, (x - k.c.x) * k.c.cs - (z - k.c.z) * k.c.sn]; };
      const rail = (x, z) => { const [k, far, l] = spot(x, z); let y = 0, w = 0; for (const [d, h] of k.lines) { const m = 1 / ((l - d) ** 4 + .01); y += h * m; w += m; } return y / w - k.up * far; };
      rail.off = (x, z) => { const [k, , l] = spot(x, z); return min(...k.lines.map(([d]) => abs(l - d))); };
      return rail;
    }
    // 平交道兩側的緩坡：路面接到軌頂，遇到路口就在路口前收平
    ramp(r, g) {
      const rail = this.crossingGrade(r, g), held = globalThis.hill90?.graded(this.E + g.x, this.N - g.z), { r0, r1 } = g; g.held = !!held; // 林鐵的路基已經修到軌頂，只要蓋過鐵軌
      const over = g.bare && !held; // 岔路口落在軌道上或緊貼最外一股的，先把每一股都跨過去再往下接
      let lo = 0, hi = r.len; for (const { n, s } of r.ends) if (n.out.length > 2 && !(over && this.dist.pier(n.x, n.z, true) < 5)) { if (s < g.mid) lo = max(lo, s + n.r); else hi = min(hi, s - n.r); }
      // 一般平交道：離軌道 3 公尺以內整片跟軌面齊平。路口離軌道太近、坡道不夠長的，從路口中間就開始爬
      const flat = !held && !this.light && rail, on = []; if (flat) { g.rail = rail; for (let j = 0; j < r.n; j++) if (r.arc[j] > r0 - .01 && r.arc[j] < r1 + .01 && r.pier[j] <= 3.4) on.push(r.arc[j]); }
      const climb = [[on[0], -1], [on.at(-1), 1]].map(([to, side]) => r.ends.reduce((from, { n, s }) => n.out.length > 2 && (s - to) * side > 2 && (from - s) * side > 0 ? s : from, to + side * 4.5));
      for (let j = 0; j < r.n; j++) {
        const a = r.arc[j], q = r.pier[j]; if (q > 40 || abs(a - g.mid) > 40 || g.cut && !over && (a < r0 || a > r1)) continue;
        const room = a < g.mid ? a - lo : hi - a;
        let y = g.top[j], rise = held ? 1 : max(clamp(room / 4.5), over ? clamp((6 - q) / 3) : 0), margin = held ? 3.4 : flat ? 3 : 2.1;
        if (on.length) rise = max(rise, a >= on[0] && a <= on.at(-1) ? 1 : clamp(a < on[0] ? (a - climb[0]) / (on[0] - climb[0]) : (climb[1] - a) / (climb[1] - on.at(-1))));
        if (over && g.cut) y -= .14 * max(0, r0 - a, a - r1); // 過了軌道就沿著軌道走的，順著路慢慢降，不要切成斷崖
        if (rail && q < 8 && (abs(a - g.mid) < 14 || a > on[0] - 8 && a < on.at(-1) + 8)) {
          const h = rail(r.x[j], r.z[j]), weight = clamp((8 - q) / 4);
          if (abs(h-y) < .5) {
            y += weight * (h-y);
            // 路口靠近軌道時，先跨過草皮邊緣，再開始往下接平面道路。
            if (this.light) { rise = max(rise, clamp((6-q)/3)); margin = 3.2; }
            const p = max(0,j-1), n = min(r.n-1,j+1), x = r.x[n]-r.x[p], z = r.z[n]-r.z[p];
            (r.grade ??= [])[j] = weight * (rail(r.x[j]-z, r.z[j]+x)-h) / (hypot(x,z)||1);
          }
        }
        const top = r.y[j] + (y - .02 - (held ? .6 : .075) * max(0, q - margin) - r.y[j]) * rise, d = max(0, q - 3), cap = flat && q < 8 && a > on[0] - 8 && a < on.at(-1) + 8 ? y - .02 + .1 * d + .1 * d * d : Infinity; if (!(top > r.y[j]) && r.y[j] <= cap) continue;
        r.y[j] = max(top, min(r.y[j], cap)); g.r0 = min(g.r0, r.arc[max(0, j - 1)]); g.r1 = max(g.r1, r.arc[min(r.n - 1, j + 1)]);
      }
      // 再過去就是橋面的，鋪到橋頭，中間不留草皮
      if (over) for (const { n, s } of r.ends) if (n.out.some(e => e.p.b) && (s > g.r1 ? s - g.r1 : g.r0 - s) < 9) {
        for (let j = 0; j < r.n; j++) if (r.arc[j] > g.r1 && r.arc[j] <= s || r.arc[j] < g.r0 && r.arc[j] >= s) r.y[j] += .05;
        g.r0 = min(g.r0, s); g.r1 = max(g.r1, s);
      }
      g.top = null;
    }
    // 街廓貼圖只畫到離鏡頭 119～164 公尺；更遠的路在這裡接上，用同一條曲線淡入
    surface() {
      const pos = [], lane = [], idx = [], list = this.roads.filter(r => !r.b).sort((a, b) => a.w - b.w);
      for (const walk of [1, 0]) for (const r of list) {
        let last = -1;
        for (let i = 1; i < r.n; i++) {
          if (!r.plot[i] || r.dark?.[i]) { last = -1; continue; }
          const put = j => { // 一個橫斷面：左緣、右緣，含兩側人行道
            const a = max(0, j - 1), b = min(r.n - 1, j + 1), dx = r.x[b] - r.x[a], dz = r.z[b] - r.z[a], l = hypot(dx, dz) || 1, w = r.w + (walk ? 1.9 : .06), near = this.lines(r, r.arc[j]);
            for (const k of [-1, 1]) { pos.push(r.x[j] - dz / l * w * k, r.y[j] + (r.grade?.[j] != null ? r.grade[j] * w * k - .01 : .05), r.z[j] + dx / l * w * k); lane.push(w * k, r.arc[j], walk ? -r.w : r.w, near); }
            return pos.length / 3 - 2;
          };
          if (last < 0) last = put(i - 1);
          if (i < r.n - 1 && r.plot[i + 1] && !r.dark?.[i + 1] && !r.gates.some(g => r.arc[i] > g.r0 - 3 && r.arc[i] < g.r1 + 3) && r.arc[i] - lane[last * 4 + 1] < 7.5 && this.lines(r, r.arc[i]) === lane[last * 4 + 3]) continue;
          const at = put(i); idx.push(last, last + 1, at, at, last + 1, at + 1); last = at;
        }
      }
      kit ||= new Kit(); if (!idx.length) return;
      const g = new T.BufferGeometry(), nor = new Float32Array(pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
      g.setAttribute('position', new T.BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('stLane', new T.BufferAttribute(Float32Array.from(lane), 4)); g.setIndex(idx);
      const m = new T.Mesh(g, kit.road); m.name = 'street48'; m.receiveShadow = false; m.renderOrder = -1; this.parent.add(m); this.stats.far = idx.length / 3;
    }
    // 牆腳：沿房屋平面往外鋪一圈水泥地坪，靠牆處變暗，樓房才不像直接擺在草地上
    *foot({ rows, p, m }, { p: P, a: A, i: I }) {
      const far = { fine: 135, standard: 105, smooth: 75, light: 50 }[window.rideQuality?.loaded] || 105, { dist, E, N, height } = this; let done = 0;
      const lamps = (x, z) => { let a = 0, w = 0; for (const [lx, , lz, , tone, r] of this.lights || []) { const f = 1 - ((lx - x) ** 2 + (lz - z) ** 2) / (r * r); if (f > 0) { a += f * f * .66; if (abs(tone % 10) >= 3) w += f * f * .66; } } return [min(1, a), min(1, w)]; };
      for (const U of rows || []) {
        if (dist(p + U[2] * .25, m - U[3] * .25) > far) continue; if (++done % 8 === 0) yield;
        const K = []; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, area = 0;
        for (let i = 2; i < U.length; i += 2) { const x = p + U[i] * .25, z = m - U[i + 1] * .25, l = K.at(-1); if (l && hypot(l[0] - x, l[1] - z) < .3) continue; K.push([x, z]); x0 = min(x0, x); x1 = max(x1, x); z0 = min(z0, z); z1 = max(z1, z); }
        const n = K.length; if (n < 3 || dist((x0 + x1) / 2, (z0 + z1) / 2) < 8 + hypot(x1 - x0, z1 - z0) / 2) continue; // 太靠近軌道的房子場景包不畫
        for (let i = 0; i < n; i++) { const a = K[i], b = K[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
        const out = area > 0 ? 1 : -1, nor = K.map((a, i) => { const b = K[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l * out, (a[0] - b[0]) / l * out]; });
        const miter = i => { const a = nor[(i + n - 1) % n], b = nor[i], x = a[0] + b[0], z = a[1] + b[1], d = max(.5, (x * b[0] + z * b[1])); return [x / d, z / d]; };
        for (let i = 0; i < n; i++) {
          const a = K[i], b = K[(i + 1) % n], q = nor[i], l = hypot(b[0] - a[0], b[1] - a[1]); if (l < .4 || this.built((a[0] + b[0]) / 2 + q[0] * 1.6, (a[1] + b[1]) / 2 + q[1] * 1.6)) continue; // 緊鄰另一棟的那面看不到
          const c = miter(i), d = miter((i + 1) % n), k = max(1, ceil(l / 5));
          for (let j = 0; j <= k; j++) {
            const t = j / k, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t, ox = j ? j === k ? d[0] : q[0] : c[0], oz = j ? j === k ? d[1] : q[1] : c[1], v = P.length / 3, g = lamps(x + q[0], z + q[1]);
            for (const w of [-.15, WALK]) { const X = x + ox * w, Z = z + oz * w; P.push(X, height(E + X, N - Z) + .04, Z); A.push(w > 0 ? 1 : 0, w > 0 && this.onRoad(X, Z, -.4) ? .3 : 1, ...g); }
            if (j) out < 0 ? I.push(v - 2, v - 1, v, v, v - 1, v + 1) : I.push(v - 2, v, v - 1, v, v + 1, v - 1); // 正面朝上
          }
        }
      }
    }
    // 收掉 L.fell 那幾支燈桿：整個三角形都落在燈桿範圍內的才收，橋面與房子的大三角形不會中
    *fells(group) {
      if (!group || !this.fell?.length) return; this.parent.updateWorldMatrix(true, false); const o = this.parent.matrixWorld.elements;
      for (const mesh of group.children) {
        const { index, attributes: { position: pos } } = mesh.geometry || {}; if (mesh.name || !index?.array || !pos?.array) continue;
        mesh.updateWorldMatrix(true, false); const e = mesh.matrixWorld.elements, X = e[12] - o[12], Y = e[13] - o[13], Z = e[14] - o[14], v = pos.array, I = index.array, hit = new Uint8Array(pos.count);
        mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox(); const { min: a, max: b } = mesh.geometry.boundingBox;
        const list = this.fell.filter(l => l[0] > a.x + X - 3 && l[0] < b.x + X + 3 && l[2] > a.z + Z - 3 && l[2] < b.z + Z + 3); if (!list.length) continue;
        for (let k = 0; k < pos.count; k++) {
          const x = v[k * 3] + X, y = v[k * 3 + 1] + Y, z = v[k * 3 + 2] + Z; if (k % 20000 === 19999) yield;
          for (let j = 0; j < list.length; j++) { const l = list[j], u = x - l[0], w = z - l[2]; if (abs(u) > 2.4 || abs(w) > 2.4 || y < l[1] - .4 || y > l[1] + 6.8) continue; const f = u * l[3] + w * l[4]; if (f > -.2 && f < 2.3 && abs(u * l[4] - w * l[3]) < .2) { hit[k] = j + 1; break; } }
        }
        let n = 0; for (let k = 0; k < I.length; k += 3) { const h = hit[I[k]]; if (h && h === hit[I[k + 1]] && h === hit[I[k + 2]]) { I[k + 1] = I[k + 2] = I[k]; n++; } }
        if (n) { index.needsUpdate = true; this.stats.fell = (this.stats.fell || 0) + n; } yield;
      }
    }
    // 匝道併進主線、兩座橋並排同高時，場景包照樣各畫兩道護牆，牆會立在對方的橋面中間。整段落在別座同高橋面裡的牆收掉，剩下的就是合起來的外緣
    *rails(spans) {
      if (!spans || spans.length < 2) return; const near = this.over = decks(spans), ids = new Set(spans.map(r => r.id));
      const inside = (x, y, z) => near(x, z, (top, d, w) => abs(top - y) < .6 && d < w - .2);
      // 重疊的橋面高低差一點點時，看得到的是上面那片：車與路燈照上面那片站
      for (const r of this.roads) if (r.b) for (let i = 0; i < r.n; i++) { const y = r.y[i]; near(r.x[i], r.z[i], (top, d, w) => { if (top > r.y[i] && top < y + 1.2 && d < w) r.y[i] = top; }); }
      yield; this.parent.updateWorldMatrix(true, false); const o = this.parent.matrixWorld.elements;
      for (const id of ids) for (const mesh of this.parent.getObjectByName(id)?.children || []) {
        const { index, attributes: { position: pos } = {} } = mesh.geometry || {}; if (mesh.name || !mesh.isMesh || mesh.isInstancedMesh || !index?.array || !pos?.array) continue;
        mesh.updateWorldMatrix(true, false); const e = mesh.matrixWorld.elements, X = e[12] - o[12], Y = e[13] - o[13], Z = e[14] - o[14], v = pos.array, I = index.array; let n = 0;
        for (let k = 0; k + 5 < I.length; k += 6) {
          if (k % 60000 === 59994) yield; const a = I[k]; if (I[k + 1] !== a + 1 || I[k + 2] !== a + 2 || I[k + 4] !== a + 3) continue; // 一片四邊形；護牆是橋面下 1.3 到上 0.58 的直立面
          const p = a * 3, h = v[p + 10] - v[p + 1]; if (abs(h - 1.88) > .012 || abs(v[p + 7] - v[p + 4] - 1.88) > .012 || v[p] !== v[p + 9] || v[p + 2] !== v[p + 11] || v[p + 3] !== v[p + 6] || v[p + 5] !== v[p + 8]) continue;
          if (!inside((v[p] + v[p + 3]) / 2 + X, (v[p + 1] + v[p + 4]) / 2 + 1.3 + Y, (v[p + 2] + v[p + 5]) / 2 + Z)) continue;
          I.fill(a, k, k + 6); n++;
        }
        if (n) { index.needsUpdate = true; this.stats.rails = (this.stats.rails || 0) + n; } yield;
      }
    }
    // 房子、高架橋與橋墩也投影：把軌道附近的三角形排到索引最前面，畫陰影圖時只畫那一段；貼地的路面不必投
    *shade(group) {
      const far = { fine: 130, standard: 95, smooth: 95 }[window.rideQuality?.loaded] || 0; if (!far || !group) return;
      this.parent.updateWorldMatrix(true, false); const o = this.parent.matrixWorld.elements, { E, N, height, dist } = this, near = new Map();
      const close = (x, z) => { const k = floor(x / 16) + floor(z / 16) * 65536; let d = near.get(k); if (d === undefined) near.set(k, d = dist((floor(x / 16) + .5) * 16, (floor(z / 16) + .5) * 16) < far); return d; };
      for (const mesh of group.children) {
        const { index, attributes: { position: pos } = {} } = mesh.geometry || {}; if (!mesh.isMesh || mesh.isInstancedMesh || mesh.name && mesh.name !== '道路橋梁飾面' || !index?.array || !pos?.array) continue;
        mesh.updateWorldMatrix(true, false); const e = mesh.matrixWorld.elements, X = e[12] - o[12], Y = e[13] - o[13], Z = e[14] - o[14], v = pos.array, I = index.array, rest = []; let n = 0;
        for (let k = 0; k < I.length; k += 3) {
          if (k % 24000 === 23997) yield;
          const a = I[k], b = I[k + 1], c = I[k + 2], p = a * 3, q = b * 3, r = c * 3, x = v[p] + X, z = v[p + 2] + Z; let cast = a !== b && close(x, z);
          if (cast) {
            const ux = v[q] - v[p], uy = v[q + 1] - v[p + 1], uz = v[q + 2] - v[p + 2], wx = v[r] - v[p], wy = v[r + 1] - v[p + 1], wz = v[r + 2] - v[p + 2], ny = uz * wx - ux * wz;
            if (abs(ny) > .9 * hypot(uy * wz - uz * wy, ny, ux * wy - uy * wx) && v[p + 1] + Y - height(E + x, N - z) < 1.6) cast = false;
          }
          if (cast) { I[n] = a; I[n + 1] = b; I[n + 2] = c; n += 3; } else rest.push(a, b, c);
        }
        if (!n) continue; I.set(rest, n); index.needsUpdate = true; casts(mesh, n); this.stats.shade = (this.stats.shade || 0) + n / 3; yield;
      }
    }
    footing({ p, a, i }) {
      if (!i.length) return; const g = new T.BufferGeometry(), nor = new Float32Array(p.length); for (let k = 1; k < nor.length; k += 3) nor[k] = 1;
      g.setAttribute('position', new T.BufferAttribute(Float32Array.from(p), 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('stFoot', new T.BufferAttribute(Float32Array.from(a), 4)); g.setIndex(i);
      const m = new T.Mesh(g, kit.foot); m.name = 'street48'; m.receiveShadow = !!this.parent.getObjectByName('ground')?.receiveShadow; m.renderOrder = -1; this.parent.add(m); this.stats.foot = i.length / 3;
    }
    onRoad(x, z, pad) { const l = this.cells.get(floor(x / CELL) + floor(z / CELL) * 65536) || []; for (let k = 0; k < l.length; k += 2) { const r = l[k], i = l[k + 1]; if (r.b) continue; const dx = r.x[i] - r.x[i - 1], dz = r.z[i] - r.z[i - 1], t = clamp(((x - r.x[i - 1]) * dx + (z - r.z[i - 1]) * dz) / (dx * dx + dz * dz || 1)); if (hypot(x - r.x[i - 1] - dx * t, z - r.z[i - 1] - dz * t) < r.w + pad) return true; } return false; }
    fixtures() {
      this.grid = new Map(); for (const p of this.pieces) { const k = floor(p.mx / 64) + floor(p.mz / 64) * 65536; this.grid.has(k) || this.grid.set(k, []); this.grid.get(k).push(p); }
      const geo = window.street90Fixtures?.(T, this, { spot, rng, reach: LEVEL.R, clear: (x, z, pad) => !this.built(x, z) && !this.onRoad(x, z, pad) && this.dist.pier(x, z, true) > 5.6 });
      if (geo) { const m = new T.Mesh(geo, kit.fixed); m.name = 'street48'; m.castShadow = false; m.receiveShadow = false; this.parent.add(m); }
      const add = (geo, mat) => { if (!geo) return; const m = new T.Mesh(geo, mat); m.name = 'street48'; m.visible = false; m.renderOrder = 2; this.parent.add(m); this.lamps.push(m); };
      this.lamps = []; add(window.street90Lights?.(T, this), kit.lamp); add(window.street90Decks?.(T, this, spot), kit.span);
    }
    lines(r, s) { for (const n of r.ends) if (n.n.r && abs(n.s - s) < n.n.r + 1.5) return 0; return r.dir ? 1 : 2; }

    *link() {
      const { roads, nodes, cells } = this, grid = new Map();
      const node = (x, y, z) => { // 2.2 公尺內、同一層的點算同一個路口
        const a = floor(x / 4), b = floor(z / 4);
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const n of grid.get(a + i + (b + j) * 65536) || []) if ((n.x - x) ** 2 + (n.z - z) ** 2 < 4.84 && abs(n.y - y) < 1.7) return n;
        const n = { id: nodes.length, x, y, z, out: [], r: 0, sig: null, busy: -1, hold: null, until: -1 }; nodes.push(n);
        const k = a + b * 65536; grid.has(k) || grid.set(k, []); grid.get(k).push(n);
        return n;
      };
      let count = 0;
      for (const r of roads) for (let i = 1; i < r.n; i++) {
        const a = floor(min(r.x[i - 1], r.x[i]) / CELL), b = floor(max(r.x[i - 1], r.x[i]) / CELL), c = floor(min(r.z[i - 1], r.z[i]) / CELL), d = floor(max(r.z[i - 1], r.z[i]) / CELL);
        for (let u = a; u <= b; u++) for (let v = c; v <= d; v++) { const k = u + v * 65536; cells.has(k) || cells.set(k, []); cells.get(k).push(r, i); }
      }
      yield;
      for (const r of roads) { r.ev = [{ s: 0, n: node(r.x[0], r.y[0], r.z[0]) }, { s: r.len, n: node(r.x[r.n - 1], r.y[r.n - 1], r.z[r.n - 1]) }]; }
      yield;
      // 端點靠在別條路中間
      for (const r of roads) {
        for (const e of [r.ev[0], r.ev[1]]) {
          const q = e.n;
          for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) {
            const list = cells.get(floor(q.x / CELL) + u + (floor(q.z / CELL) + v) * 65536);
            if (list) for (let k = 0; k < list.length; k += 2) {
              const o = list[k], i = list[k + 1]; if (o === r) continue;
              const x = o.x[i - 1], z = o.z[i - 1], dx = o.x[i] - x, dz = o.z[i] - z, l = dx * dx + dz * dz || 1, t = clamp(((q.x - x) * dx + (q.z - z) * dz) / l);
              if ((q.x - x - dx * t) ** 2 + (q.z - z - dz * t) ** 2 < 3 && abs(o.y[i - 1] + (o.y[i] - o.y[i - 1]) * t - q.y) < 1.7) o.ev.push({ s: o.arc[i - 1] + t * Math.sqrt(l), n: q });
            }
          }
        }
        if (++count % 40 === 0) yield;
      }
      // 平面交叉但資料沒有共用節點
      for (const list of cells.values()) {
        for (let a = 0; a < list.length; a += 2) for (let b = a + 2; b < list.length; b += 2) {
          const r = list[a], o = list[b]; if (r === o) continue;
          const i = list[a + 1], j = list[b + 1], x = r.x[i - 1], z = r.z[i - 1], ax = r.x[i] - x, az = r.z[i] - z, u = o.x[j - 1], v = o.z[j - 1], bx = o.x[j] - u, bz = o.z[j] - v, det = ax * bz - az * bx;
          if (abs(det) < 1e-6) continue;
          const s = ((u - x) * bz - (v - z) * bx) / det, t = ((u - x) * az - (v - z) * ax) / det;
          if (s < 0 || s > 1 || t < 0 || t > 1) continue;
          const y = r.y[i - 1] + (r.y[i] - r.y[i - 1]) * s; if (abs(y - o.y[j - 1] - (o.y[j] - o.y[j - 1]) * t) > 1.6) continue;
          const q = node(x + ax * s, y, z + az * s);
          r.ev.push({ s: r.arc[i - 1] + s * hypot(ax, az), n: q }); o.ev.push({ s: o.arc[j - 1] + t * hypot(bx, bz), n: q });
        }
        if (++count % 30 === 0) yield;
      }
      for (const r of roads) { this.oneway(r); if (++count % 30 === 0) yield; }
      const root = n => { while (n.to) n = n.to; return n; };
      for (const r of roads) { r.ev.sort((a, b) => a.s - b.s); for (let i = 1; i < r.ev.length; i++) if (r.ev[i].s - r.ev[i - 1].s < 3) { const a = root(r.ev[i - 1].n), b = root(r.ev[i].n); if (a !== b) b.to = a; } }
      for (const r of [...roads].sort((a, b) => !!b.b - !!a.b)) { this.cut(r, root); if (++count % 60 === 0) yield; }
      yield;
      this.junctions();
    }
    // 分隔的雙向道路在資料裡是兩條線：靠右行駛，對向在左邊，由此推出這條線的行車方向
    oneway(r) {
      r.dir = 0; if (r.w < 2.9 || r.len < 24) return;
      let vote = 0, n = 0;
      for (let s = 10; s < r.len; s += 36) {
        const i = seek(r, s), dx = r.x[i] - r.x[i - 1], dz = r.z[i] - r.z[i - 1], l = hypot(dx, dz) || 1, hx = dx / l, hz = dz / l, k = (s - r.arc[i - 1]) / l, x = r.x[i - 1] + dx * k, z = r.z[i - 1] + dz * k, y = r.y[i];
        let lo = 0, hi = 0;
        for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) {
          const list = this.cells.get(floor(x / CELL) + u + (floor(z / CELL) + v) * 65536);
          if (list) for (let q = 0; q < list.length; q += 2) {
            const o = list[q], j = list[q + 1]; if (o === r || o.w < 2.9 || abs(o.y[j] - y) > 2.6) continue;
            const ex = o.x[j] - o.x[j - 1], ez = o.z[j] - o.z[j - 1], m = hypot(ex, ez) || 1; if (abs(ex * hx + ez * hz) / m < .968) continue;
            const t = ((x - o.x[j - 1]) * ex + (z - o.z[j - 1]) * ez) / (m * m); if (t < -.02 || t > 1.02) continue;
            const side = (o.x[j - 1] + ex * t - x) * -hz + (o.z[j - 1] + ez * t - z) * hx; // 正數在右邊
            if (abs(side) < 4 || abs(side) > r.w + o.w + 9) continue;
            lo = min(lo, side); hi = max(hi, side);
          }
        }
        n++; if (lo + hi < -3) vote++; else if (lo + hi > 3) vote--;
      }
      if (abs(vote) > n * .5) r.dir = vote > 0 ? 1 : -1;
    }
    cut(r, root) { // 依路口切段，長段再切短；卡到軌道的部分拿掉
      const list = [];
      for (const e of r.ev) if (!list.length || e.s - list.at(-1).s >= 3) list.push({ s: e.s, n: root(e.n) });
      if (list.length < 2) { r.ev = null; r.ends = []; return; }
      r.ev = null; r.ends = [...list];
      // 幾公尺內併成同一個路口的幾個點只留一個，不然中間會多出頭尾都接在同一個路口的短段，車子進去就一直繞圈
      for (let i = 1; i < list.length;) if (list[i].n === list[i - 1].n && list[i].s - list[i - 1].s < 12) list.splice(list[i + 1]?.n === list[i].n ? i - 1 : i, 1); else i++;
      const add = (s0, n0, s1, n1) => {
        const L = s1 - s0; if (L < 3 || this.twin(r, (s0 + s1) / 2, L)) return;
        const k = max(1, ceil(L / 110)); let a = n0;
        for (let i = 1; i <= k; i++) {
          const e = s0 + L * i / k, j = seek(r, e), t = (e - r.arc[j - 1]) / (r.arc[j] - r.arc[j - 1] || 1), b = i === k ? n1 : { id: -1, x: r.x[j - 1] + (r.x[j] - r.x[j - 1]) * t, y: r.y[j], z: r.z[j - 1] + (r.z[j] - r.z[j - 1]) * t, out: [], r: 0, busy: -1, until: -1 };
          this.piece(r, e - L / k, e, a, b); a = b;
        }
      };
      for (let i = 1; i < list.length; i++) {
        let s = list[i - 1].s, n = list[i - 1].n; const end = list[i].s;
        for (const b of r.block) {
          if (b[1] <= s || b[0] >= end) continue;
          if (b[0] > s) add(s, n, b[0], blank());
          s = b[1]; n = blank();
        }
        if (s < end) add(s, n, end, list[i].n);
      }
      function blank() { return { id: -1, x: 0, y: 0, z: 0, out: [], r: 0, busy: -1, until: -1, stub: true }; }
    }
    twin(r, s, len) { // 跨圖磚的路兩塊圖磚各存一份，同一段只留先來的
      const o = {}, all = this.segs ||= new Map(), at = (a, b) => a + b * 65536; spot(r, s, o); const { x, y, z } = o, a = floor(x / 4), b = floor(z / 4); spot(r, s + 1, o); const hx = o.x - x, hz = o.z - z;
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of all.get(at(a + i, b + j)) || []) if (q.r !== r && hypot(q.x - x, q.z - z) < 1.5 && abs(q.y - y) < 1.6 && abs(q.len - len) < 2 && abs(q.hx * hx + q.hz * hz) > .95 * hypot(hx, hz) * hypot(q.hx, q.hz)) return true;
      const k = at(a, b); all.has(k) || all.set(k, []); all.get(k).push({ r, x, y, z, len, hx, hz }); return false;
    }
    piece(r, a0, a1, n0, n1) {
      const o = {}, len = a1 - a0, p = { r, a0, a1, len, n0, n1, w: r.w, b: r.b, dir: r.dir, on: false, q: [[], []], stops: [[], []], rows: null, h: hash(r.x[0] * 4, r.z[0] * 4, a0) };
      const chord = (s, t) => { spot(r, s, o); const x = o.x, z = o.z; spot(r, t, o); const l = hypot(o.x - x, o.z - z) || 1; return [(o.x - x) / l, (o.z - z) / l]; };
      p.h0 = chord(a0, min(a1, a0 + 7)); p.h1 = chord(max(a0, a1 - 7), a1);
      spot(r, (a0 + a1) / 2, o); p.mx = o.x; p.mz = o.z;
      // 停止線。這一段從停止線裡面才開始的（岔路口緊鄰軌道、路剛好在平交道斷開），s 是負的：停在還沒開進這一段的地方
      // in、out：壓到鐵軌的那一段從哪裡到哪裡
      for (const g of r.gates) {
        const from = min(g.s0, g.mid - CLEAR), to = max(g.s1, g.mid + CLEAR); if (g.k0 == null) { g.k0 = g.k1 = g.mid; for (let j = 0; j < r.n; j++) if (r.pier[j] < 3.4 && r.arc[j] > g.r0 - .01 && r.arc[j] < g.r1 + .01) { g.k0 = min(g.k0, r.arc[j]); g.k1 = max(g.k1, r.arc[j]); } }
        if (from <= a1 && g.k1 > a0) p.stops[0].push({ s: from - a0, in: g.k0 - a0, out: g.k1 - a0, g }); if (to >= a0 && g.k0 < a1) p.stops[1].push({ s: a1 - to, in: a1 - g.k1, out: a1 - g.k0, g });
      }
      n0.out.push({ p, d: 0 }); n1.out.push({ p, d: 1 });
      this.pieces.push(p);
    }
    junctions() {
      const sig = [];
      for (const p of this.pieces) for (const n of [p.n0, p.n1]) {
        if (n.seen) continue; n.seen = true;
        n.edge = n.out.length < 2 && !n.stub;
        if (n.out.length < 3) continue;
        const arms = n.out.map(e => { const h = e.d ? e.p.h1 : e.p.h0; return { e, a: AXIS(h[0], h[1]), w: e.p.w, dir: e.p.dir }; }).sort((a, b) => b.w - a.w);
        const main = arms[0].a;
        for (const a of arms) { a.side = turnOf(a.a, main) > .72; a.e.side = a.side; }
        const wide = side => max(0, ...arms.filter(a => a.side === side).map(a => a.w)), w0 = wide(false), w1 = wide(true);
        n.r = max(w0, w1) + (max(w0, w1) > 3.4 ? 3.4 : 1.6); n.main = main; n.even = w1 > w0 - .6;
        if (w0 >= 3.7 && w1 >= 3.7) { n.sig = { off: 0, axis: main, n: 1 }; sig.push(n); }
      }
      // 靠在一起的號誌路口共用時相
      for (const n of sig) { if (n.grp) continue; const g = { axis: n.main, off: hash(n.x / 60, n.z / 60, 5) % 50 }, todo = [n]; n.grp = g; while (todo.length) { const a = todo.pop(); for (const b of sig) if (!b.grp && (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < 1300 && abs(a.y - b.y) < 3) { b.grp = g; todo.push(b); } } }
      // 死巷不讓車開進去
      let again = true;
      for (const p of this.pieces) p.dead = false;
      for (let k = 0; k < 6 && again; k++) { again = false; for (const p of this.pieces) if (!p.dead && [p.n0, p.n1].some(n => n.stub || !n.out.some(e => e.p !== p && !e.p.dead))) { const far = [p.n0, p.n1].some(n => n.edge && this.dist(n.x, n.z) > LEVEL.R - 20); if (!far) { p.dead = true; again = true; } } }
    }

    // ───────── 每格更新 ─────────
    frame(t, eye) {
      const t0 = performance.now(), { parent } = this;
      if (!T) return;
      kit ||= new Kit();
      kit.group.visible = parent.visible && globalThis.ready90?.(kit.group) !== false;
      if (!parent.visible) return;
      const same = cur && cur !== this && cur.E === this.E && cur.N === this.N;
      if (!this.ready) { this.work(same ? 3 : 8); if (!this.ready && same) return cur.draw(t, eye, parent); if (!this.ready) return; }
      if (cur !== this) { if (same && cur.at != null && abs(t - cur.at) < 3) this.adopt(cur, eye); if (cur) cur.V = []; cur = this; }
      this.draw(t, eye, parent);
      S.ms += (performance.now() - t0 - S.ms) * .05;
    }
    draw(t, eye, parent) {
      const root = parent.parent; if (!root) return;
      if (kit.group.parent !== root) root.add(kit.group);
      for (const m of root.children) if ((m.name === 'viaduct' || m.name === 'railPier') && !m.castShadow) casts(m); // 軌道的高架橋與橋墩
      const jump = this.at == null || t < this.at - .01 || t - this.at > 3 || !this.last || hypot(eye.x - this.last.x, eye.z - this.last.z) > 160;
      let dt = jump ? 0 : t - this.at;
      const look = window.RideEnv3?.look; this.night = look?.N || 0; if (jump || !((this.count = (this.count || 0) + 1) % 60)) { const h = ((window.RideEnv?.look?.tod ?? 43200) / 3600 + 24) % 24, i = floor(h); this.calm = BUSY[i] + (BUSY[(i + 1) % 24] - BUSY[i]) * (h - i); } kit.u.stHaze.value = clamp(look?.fog || 0); for (const m of this.lamps || []) m.visible = this.night > .2;
      if (jump) { this.V = []; for (const p of this.live) { p.on = false; p.q = [[], []]; } this.live = []; this.last = null; }
      if (!jump) this.gates(eye, dt);
      if (!this.last || hypot(eye.x - this.last.x, eye.z - this.last.z) > 18) { this.refresh(eye, !this.last); this.last = { x: eye.x, z: eye.z }; }
      if (jump) this.gates(eye, 0);
      this.at = t;
      if (jump) for (let i = 0; i < 90; i++) this.step(.2, t - 18 + i * .2, eye); // 先跑一小段，讓路口排好隊
      else for (; dt > 0; dt -= .25) this.step(min(dt, .25), t - dt, eye);
      this.topup(eye, t);
      this.paint(t, eye);
    }
    adopt(old, eye) { // 換到下一塊場景：車子留在原地繼續開
      this.at = old.at; this.last = { x: eye.x, z: eye.z }; this.refresh(eye, false, true);
      const o = {};
      for (const q of old.V) {
        lane(q.p, q.d, q.s, 0, o); const x = o.x, z = o.z, y = o.y, hx = o.hx, hz = o.hz; let best = null, bd = .8;
        for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const p of this.near(x + u * 60, z + v * 60)) {
          if (!p.on || !p.lane || p.w !== q.p.w) continue;
          const r = p.r;
          for (let i = seek(r, p.a0 + .01); i < r.n && r.arc[i - 1] < p.a1; i++) {
            const dx = r.x[i] - r.x[i - 1], dz = r.z[i] - r.z[i - 1], l = hypot(dx, dz) || 1, k = clamp(((x - r.x[i - 1]) * dx + (z - r.z[i - 1]) * dz) / (l * l)), d = hypot(x - r.x[i - 1] - dx * k, z - r.z[i - 1] - dz * k);
            if (d >= bd || abs(r.y[i] - y) > 2 || abs(dx * hx + dz * hz) / l < .8) continue;
            const s = r.arc[i - 1] + l * k, to = dx * hx + dz * hz > 0 ? 0 : 1; if (s < p.a0 - .1 || s > p.a1 + .1 || !p.lane[to]) continue; // 新場景把這條路判成反向單行，車就不接過去
            bd = d; best = { p, d: to, s };
          }
        }
        if (!best) continue;
        const n = { ...q, p: best.p, d: best.d, s: best.d ? best.p.a1 - best.s : best.s - best.p.a0, bn: null, bp: null, k: q.bike ? -1 : min(q.k, best.p.lane[best.d].n - 1) };
        this.choose(n); best.p.q[best.d].push(n); this.V.push(n);
      }
      if (this.V.length < old.V.length * .5) for (const p of this.live) if (!p.q[0].length && !p.q[1].length) this.fill(p, eye, false);
    }
    near(x, z) { return this.grid.get(floor(x / 64) + floor(z / 64) * 65536) || []; }
    refresh(eye, first, bare) {
      const { R } = LEVEL, live = [], k = ceil((R + 60) / 64), a = floor(eye.x / 64), b = floor(eye.z / 64), fresh = [];
      for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) for (const p of this.grid.get(a + i + (b + j) * 65536) || []) {
        if ((p.mx - eye.x) ** 2 + (p.mz - eye.z) ** 2 > (R + 55) ** 2) continue;
        p.keep = true; live.push(p); if (!p.on) { p.on = true; fresh.push(p); }
      }
      for (const p of this.live) if (!p.keep) { p.on = false; for (const l of p.q) for (const q of l) q.gone = true; p.q = [[], []]; }
      for (const p of live) p.keep = false;
      this.live = live; this.V = this.V.filter(q => !q.gone);
      this.rim = null;
      for (const g of this.plots) { g.near = hypot(g.x - eye.x, g.z - eye.z) < R + 300; if (g.near && !g.items) this.stand(g); }
      for (const p of fresh) if (!p.lane) this.dress(p);
      if (!bare) for (const p of fresh) this.fill(p, eye, first);
    }
    // 停放的車、站著的人：沿用原本的擺放資料，拿掉離軌道太近、坡度太陡的
    stand(g) {
      const { E, N, height, dist } = this, near = (x, z) => height(E + x, N - z); g.items = [];
      for (const [kind, seed, u, v, angle] of g.raw) {
        const x = u + g.dx, z = v + g.dz; if (kind === 2 && (seed >>> 9) % 100 > 10 + this.town(x, z) * 300) continue; // 沒什麼房子的地方，路邊只留零星的人
        const y = near(x, z); if (y < .6 || dist.pier(x, z, true) < [7.49, 6.1, 5.4][kind]) continue;
        const ex = (near(x + 1, z) - near(x - 1, z)) * .5, ez = (near(x, z + 1) - near(x, z - 1)) * .5; if (ex * ex + ez * ez > .027) continue;
        const cs = Math.cos(angle), sn = Math.sin(angle), it = { kind, x, y: y + .02, z, cs, sn, tilt: ex * cs + ez * sn, hide: false };
        look(it, seed, kind, this.town(x, z), rng(seed)); g.items.push(it);
      }
    }
    // 第一次用到這段路時：車道、路邊佔用、騎樓前成排的機車
    dress(p) {
      const { w, r } = p, o = {}, rnd = rng(p.h), town = p.town = this.town(p.mx, p.mz), edge = [0, 0], c = {};
      const flat = !p.b;
      if (flat) for (const g of this.plots) {
        if (!g.items || abs(g.x - p.mx) > 280 || abs(g.z - p.mz) > 280) continue;
        for (const it of g.items) {
          if ((it.x - p.mx) ** 2 + (it.z - p.mz) ** 2 > (p.len / 2 + 12) ** 2) continue;
          nearest(p, it.x, it.z, c); if (abs(c.off) > w + .6 || c.end) continue;
          if (this.onTrack(r, c.s, .9)) { it.hide = true; continue; } // 平交道的路面墊高過，原本站在地面上的會陷進去
          if (it.kind === 2) continue;
          const side = c.off > 0 ? 0 : 1, take = w - abs(c.off) + (it.kind ? .5 : 1.05);
          if (w - take < (p.dir ? 1.2 - w : 2.35)) it.hide = true; else edge[side] = max(edge[side], take);
        }
      }
      p.rows = [];
      if (flat && w >= 2.6 && w < 6.2 && town > .3) for (const side of [0, 1]) {
        if (edge[side] > 1.3) continue;
        for (let s = 5 + rnd() * 9; s < p.len - 8; s += 9 + rnd() * 16) {
          if (rnd() > .28 + town * .34) continue;
          const n = 3 + floor(rnd() * 7), lean = (rnd() - .5) * .5; let put = 0;
          for (let i = 0; i < n && s < p.len - 6; i++, s += .74) {
            spot(r, p.a0 + s, o); const k = side ? -1 : 1, nx = -o.hz * k, nz = o.hx * k, at = w + .42; // n 指向路外
            const x = o.x + nx * at, z = o.z + nz * at; if (!o.plot) break;
            if (this.built(x + nx * .9, z + nz * .9) || this.built(x, z) || !(this.built(x + nx * 2.6, z + nz * 2.6) || this.built(x + nx * 4.2, z + nz * 4.2))) continue;
            const d = this.dist.pier(x, z, true); if (d < 6.4) break;
            const a = Math.atan2(nz, nx) + PI + lean + (rnd() - .5) * .1, it = { kind: 1, x, y: this.height(this.E + x, this.N - z) + .02, z, cs: Math.cos(a), sn: Math.sin(a), tilt: 0, hide: false };
            look(it, hash(x * 50, z * 50), 1, town, rnd); p.rows.push(it); put++;
          }
          if (put) edge[side] = max(edge[side], .85);
        }
      }
      // 車道：off 是離中線距離，正數在行車方向右側
      p.lane = [0, 1].map(d => {
        if (p.dir && p.dir !== (d ? -1 : 1)) return null;
        const e = edge[d], lone = !!p.dir, lo = lone ? -w + .5 + edge[1 - d] : .12, side = w >= 3.4 ? 1.05 : 0, hi = w - max(.3, e) - side, use = max(1.6, hi - lo), n = max(1, floor(use / 2.95));
        return { n, off: Array.from({ length: n }, (_, i) => w < 2.6 ? .15 : lo + use / n * (i + .5)), bike: w < 2.6 ? .9 : w - max(.72, e + .5) };
      });
      p.solo = w < 2.6 ? p.h & 1 : -1; // 窄巷汽車只走一個方向
      const big = w >= 5.6 ? 2.5 : w >= 3.9 ? 1.9 : w >= 2.9 ? .9 : .22, least = w >= 5 ? .7 : w >= 3.9 ? .45 : .25, rural = least + (1 - least) * town; // 大路有過路車，郊外也不會空著
      p.cars = p.dead ? 0 : p.b ? (w >= 3.9 ? 2.3 : .5) : big * rural;
      p.bikes = p.dead ? 0 : p.b && w >= 4.4 ? 0 : (w >= 3.9 ? 3 : w >= 2.9 ? 1.6 : .6) * (.16 + .84 * town);
      p.v = p.b && w >= 4.4 ? 19 : w >= 5.6 ? 13.5 : w >= 3.9 ? 11.5 : w >= 2.9 ? 9 : 5.5;
    }
    fill(p, eye, first) {
      const o = {}, { R } = LEVEL, rnd = rng(p.h ^ (first ? 77 : floor((this.at || 0) / 40) * 7919));
      for (const d of [0, 1]) {
        const l = p.lane[d]; if (!l) continue;
        const put = (n, bike) => {
          for (let i = floor(n + rnd()); i > 0; i--) {
            if (this.V.length >= LEVEL.move) return;
            const s = 2 + rnd() * max(1, p.len - 4); lane(p, d, s, 0, o);
            const far = hypot(o.x - eye.x, o.z - eye.z); if (far > R + 50 || !first && far < R * .7) continue;
            this.spawn(p, d, s, bike, rnd);
          }
        };
        if (p.solo < 0 || p.solo === d) put(p.cars * l.n * p.len / 100 * this.calm, false);
        put(p.bikes * p.len / 100 * this.calm, true);
      }
    }
    // 車會開出範圍：每半秒對照這附近該有多少車，不夠就從外圍補
    topup(eye, t) {
      if (this.next > t && this.next < t + 1) return; this.next = t + .5;
      if (!this.rim) {
        this.rim = []; this.goal = 0;
        for (const p of this.live) { let k = 0; for (const l of p.lane) if (l) k += p.bikes + p.cars * l.n * (p.solo < 0 ? 1 : .5); k *= p.len / 100; if (!k) continue; this.goal += k; const d = hypot(p.mx - eye.x, p.mz - eye.z); if (d > LEVEL.R * .72) this.rim.push([k * (d > LEVEL.R * .9 ? 2 : 1), p]); }
      }
      const { rim } = this, rnd = this.dice ||= rng(9), o = {}; let lack = min(8, ceil((min(LEVEL.move, this.goal * this.calm) - this.V.length) * .2));
      for (let i = 0; i < 24 && lack > 0 && rim.length; i++) {
        const p = pickBy(rim, rnd()), d = rnd() < .5 ? 0 : 1, l = p.lane[d]; if (!l || !p.on) continue;
        const bike = rnd() * (p.bikes + p.cars * l.n) < p.bikes; if (!bike && p.solo >= 0 && p.solo !== d) continue;
        const s = 2 + rnd() * max(1, p.len - 4), n = this.V.length; lane(p, d, s, 0, o); if (hypot(o.x - eye.x, o.z - eye.z) < LEVEL.R * .7) continue;
        this.spawn(p, d, s, bike, rnd); if (this.V.length > n) lack--;
      }
    }
    spawn(p, d, s, bike, rnd) {
      const l = p.lane[d], q = { p, d, s, v: 0, a: 0, bike, k: bike ? -1 : floor(rnd() * l.n), next: null, bn: null, bp: null, wait: 0, rnd: rng(floor(rnd() * 4294967296)), tick: rnd() * .15, age: 0 };
      look(q, floor(rnd() * 4294967296), bike ? 3 : 0, p.town, rnd, p);
      q.o = q.to = bike ? l.bike - rnd() * .35 : l.off[q.k];
      q.v0 = (bike ? .92 : 1) * (.86 + rnd() * .28); q.v = p.v * q.v0 * .8;
      const m = q.long / 2 + .8; if (p.len < m * 2) return; s = q.s = clamp(s, m, p.len - m); // 不壓到前後段
      if (this.onTrack(p.r, d ? p.a1 - s : p.a0 + s, m)) return;
      for (const z of p.q[d]) if (abs(z.o - q.o) < (z.wide + q.wide) / 2 + .2 && abs(z.s - s) < (z.long + q.long) / 2 + 3) return;
      this.choose(q); if (this.bars(q).some(b => b.x < q.v * q.v / 10)) return; // 停不在停止線前的不放，平交道關著它也會開過去
      p.q[d].push(q); this.V.push(q);
    }
    // 往前排好五十幾公尺的路線：前車、號誌、平交道都沿這條路線往前看
    choose(q) { q.plan = []; q.bn = null; this.extend(q); }
    extend(q) {
      const { plan } = q; let ahead = q.p.len - q.s, a = plan.at(-1) || q; for (const l of plan) ahead += l.p.len;
      while (ahead < 58 && plan.length < 24) { const l = this.leg(q, a); if (!l) break; plan.push(l); ahead += l.p.len; a = l; }
      const l = plan[0]; q.next = l || null; q.left = !!l?.left; if (l) { q.bend = l.bend; q.no = l.o; q.r = l.r; }
    }
    leg(q, { p, d, k, o }) {
      const n = d ? p.n0 : p.n1, h = d ? [-p.h0[0], -p.h0[1]] : p.h1; let sum = 0; const list = [];
      for (const e of n.out) {
        const c = e.p; if (c === p || !c.on || !c.lane?.[e.d] || c.dead && !p.dead || !q.bike && c.solo >= 0 && c.solo !== e.d) continue;
        const g = e.d ? [-c.h1[0], -c.h1[1]] : c.h0, cos = h[0] * g[0] + h[1] * g[1]; if (cos < -.75) continue;
        if (q.long > 6 && c.w < 3.4 && p.w >= 3.4) continue;
        const w = (cos > .9 ? 7 : cos > .3 ? 1.6 : 1) * c.w * c.w * (q.bike && c.b && c.w >= 4.4 ? .02 : 1); sum += w; list.push([w, e, cos, h[0] * g[1] - h[1] * g[0]]);
      }
      if (!list.length) return null;
      let x = q.rnd() * sum, pick = list[0]; for (const e of list) if ((x -= e[0]) <= 0) { pick = e; break; }
      const [, e, bend, side] = pick, c = e.p, l = c.lane[e.d], j = q.bike ? -1 : clamp(bend > .8 ? k : side > 0 ? l.n - 1 : 0, 0, l.n - 1);
      return { p: c, d: e.d, k: j, o: q.bike ? l.bike - clamp(p.lane[d].bike - o, 0, .35) : l.off[j], bend, left: side < -.3, r: min(bend > .96 ? 2.5 : clamp(n.r + 1, 3, 15), p.len * .48, c.len * .48) };
    }
    curve(q) { // 進出路口的二次曲線：兩邊車道線的交點當控制點
      const a = {}, b = {}, e = q.next; lane(q.p, q.d, q.p.len - q.r, q.o, a); lane(e.p, e.d, q.r, q.no, b);
      const det = a.hx * b.hz - a.hz * b.hx; let cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2;
      if (abs(det) > .2) { const t = ((b.x - a.x) * b.hz - (b.z - a.z) * b.hx) / det; if (t > 0 && t < q.r * 4) { cx = a.x + a.hx * t; cz = a.z + a.hz * t; } }
      return { a, b, cx, cz, r: q.r };
    }
    put(q, s, o) { // 車子路徑上某一點的位置
      const { p, d } = q;
      if (q.next && s > p.len - q.r) { q.bn ||= this.curve(q); if (s <= p.len + q.r) return bez(q.bn, (s - p.len + q.r) / (2 * q.r), o); return lane(q.next.p, q.next.d, s - p.len, q.no, o); }
      if (q.bp && s < q.bp.r) { if (s >= -q.bp.r) return bez(q.bp, .5 + s / (2 * q.bp.r), o); const a = q.bp.a, k = s + q.bp.r; o.x = a.x + a.hx * k; o.y = a.y; o.z = a.z + a.hz * k; return; }
      lane(p, d, s, q.o, o);
    }
    // 列車在這塊街道的哪裡：車頭、對向車車頭（都是這一段的里程），每一處平交道也換成里程。沒有行程可查就回傳 null，改看眼睛離多遠
    way(eye) {
      const core = window.core90, trip = core?.trip; if (!trip?.at || !trip.clock) return null;
      const head = trip.clock(core.t).s, here = trip.at(head); if (!here || !(hypot(here.x - eye.x, here.z - eye.z) < 600)) return null;
      if (this.trip !== trip) {
        this.trip = trip; const line = []; for (let u = -600; u <= trip.length + 600; u += 20) { const p = trip.at(u); if (p && Number.isFinite(p.x)) line.push([u, p.x, p.z]); }
        for (const g of this.doors) { let near = 30; g.way = null; for (const [u, x, z] of line) { const d = hypot(x - g.x, z - g.z); if (d < near) { near = d; g.way = u; } } }
      }
      const meet = window.ride?.state?.meet; return { head, meet: Number.isFinite(meet) ? meet : null };
    }
    // 平交道：列車接近時放下，整列過完才放行；對向車快到了就繼續關著。距離照街上的時鐘留夠車子開走的時間，
    // 快轉又掉格時街上的時鐘會比列車慢，要更早放下。dt 是 0 代表剛換到這裡
    gates(eye, dt) {
      const long = window.DriveScene?.long || window.tail90?.trainLen || 0, doors = this.doors ||= this.roads.flatMap(r => r.gates), way = this.way(eye), was = dt ? this.seen : null, step = max(dt, .01); this.seen = way;
      const speed = (a, b, old) => { const v = abs(a - b) / step; return v < 400 ? max(v, (old || 0) * .97) : old || 0; }; // 換了一班車的那一格不算
      this.pace = way && was ? speed(way.head, was.head, this.pace) : 0; this.rush = way && was && way.meet != null && was.meet != null && was.meet > way.meet ? speed(way.meet, was.meet, this.rush) : 0;
      for (const g of doors) {
        const d = hypot(g.x - eye.x, g.z - eye.z), old = g.shut, far = v => max(420, v * max(16, (g.s1 - g.s0) / 4 + 8)), past = -long - 15;
        if (way && g.way != null) {
          const own = g.way - way.head, other = way.meet - g.way;
          g.shut = own > past && own < (old && dt ? 1800 : far(this.pace)) || this.rush > 1 && other > past && other < far(this.rush);
        } else { const rest = max(48, window.tail90?.rear ? 0 : long + 15); if (!dt || g.d == null || d < g.d - .02) g.shut = d < 420; else if (d > g.d + .02 && d > rest) g.shut = false; }
        g.down = !g.shut ? 0 : old && dt ? g.down + dt : dt && g.d != null ? 0 : 99; g.d = d; // 關了幾秒
      }
    }
    // 前面的平交道，從車頭量：x 到停止線、near 到鐵軌邊、out 整台車離開鐵軌。兩處中間停不下一台車的，共用第一處的停止線
    bars(q) {
      const list = [], half = q.long / 2; let base = -q.s, last = null;
      const add = l => { for (const { s, in: a, out, g } of l.p.stops[l.d]) { if (base + out + half < 0) continue; let x = base + s - half - .4; if (last && last.g !== g && x < last.out + 1) x = min(x, last.x); if (last?.g === g) continue; list.push(last = { x, near: base + a - half - .4, out: base + out + half, g }); } base += l.p.len; };
      add(q); for (const l of q.plan) { if (base > 52) break; add(l); } return list;
    }
    // 車身有沒有壓在平交道裡；路口的停等不能讓車停在這裡
    onTrack(r, s, half) { return r.gates.find(g => s + half > g.r0 && s - half < g.r1); }
    step(dt, t, eye) {
      const { V } = this, far = (LEVEL.R + 25) ** 2; let gone = false;
      for (const q of V) {
        q.age += dt; q.tick -= dt; if (q.tick <= 0) { q.tick = .12 + (q.tick < -.3 ? 0 : q.tick); this.think(q, t); }
        q.v = clamp(q.v + q.a * dt, 0, 30); q.s += q.v * dt; q.wait = q.v < .3 ? q.wait + dt : 0;
        const move = clamp(q.to - q.o, -.9 * dt, .9 * dt); if (move && !(q.next && q.s > q.p.len - q.r)) { q.o += move; }
        if (q.s < q.p.len) continue;
        const e = q.next, l = q.p.q[q.d]; l.splice(l.indexOf(q), 1);
        if (!e || !e.p.on) { q.gone = gone = true; continue; }
        q.bn ||= this.curve(q); q.from = q.p; q.was = q.o; q.s -= q.p.len; q.p = e.p; q.d = e.d; q.k = e.k; q.o = q.no; q.bp = q.bn; q.to = q.bike ? q.o : e.p.lane[e.d].off[q.k]; e.p.q[e.d].push(q); q.plan.shift(); q.bn = null; this.extend(q);
        if ((e.p.mx - eye.x) ** 2 + (e.p.mz - eye.z) ** 2 > far + 6e3) { e.p.q[e.d].pop(); q.gone = gone = true; }
      }
      if (gone) this.V = V.filter(q => !q.gone);
    }
    think(q, t) { // 跟車、路口、平交道
      const { p, d } = q; let v0 = p.v * q.v0, gap = 1e3, vl = 0, stop = 1e3, lead = null;
      const left = p.len - q.s; if (left < 60 && !(q.next?.p.on) && (d ? p.n0 : p.n1).out.length > 1) this.choose(q); else this.extend(q);
      if (q.next && q.bend < .8 && left < 22) v0 = min(v0, 4.2 + max(0, left - q.r) * .35); if (q.bp && q.bp.r > 3 && q.s < q.bp.r) v0 = min(v0, 5.2);
      if (this.wet) v0 *= .88;
      const follow = (g, v, z) => { if (g < gap) { gap = g; vl = v; lead = z; } };
      for (const z of p.q[d]) if (z !== q && z.s >= q.s && abs(z.o - q.o) < (z.wide + q.wide) / 2 + .15 && (z.s > q.s || z.age > q.age)) follow(z.s - q.s - (z.long + q.long) / 2, z.v, z);
      const halt = x => { if (x > -1.2 && x < stop && q.v * q.v < 11 * (x + 1.4)) stop = x; };
      const bars = this.bars(q), within = bars.reduce((m, b) => b.x < -1.2 ? max(m, b.out) : m, -1); // 過了停止線、車尾還沒離開鐵軌
      // 關著的：停在停止線。已經過線的趕快開走；關好一陣子了才進來、還沒壓到鐵軌的，停在鐵軌前面
      for (const b of bars) if (b.g.shut) { halt(b.x); if (b.g.down > 3 && b.near > -.8) halt(b.near); }
      const flee = q.flee > t || bars.some(b => b.g.shut && b.near < 0); if (flee) v0 = max(v0, 8);
      // 等號誌與讓車不能停在鐵軌上；平交道關了，擋在前面的也一起往前開
      const wait = x => { if (!flee && x > within) halt(x); };
      let base = left, a = q;
      for (const l of q.plan) {
        if (base > 52) break;
        for (const z of l.p.q[l.d]) if (z !== q && abs(z.o - l.o) < (z.wide + q.wide) / 2 + .15) follow(base + z.s - (z.long + q.long) / 2, z.v, z);
        this.junction(q, a, l, base, t, wait, follow);
        base += l.p.len; a = l;
      }
      if (flee && lead && gap < 20) lead.flee = t + .6;
      // 對面沒有位置就先不進平交道
      const room = min(stop, gap + (!lead || lead.v < .5 && lead.wait > .5 ? 0 : lead.end ?? 1e3)); q.end = room;
      for (const b of bars) if (room < b.out + 1.5) halt(b.x);
      if (stop < gap) { gap = stop; vl = 0; }
      const want = 1.7 + max(0, q.v * 1.15 + q.v * (q.v - vl) / 3.9); q.a = clamp(1.7 * (1 - (q.v / v0) ** 4 - (gap < 200 ? (want / max(gap + (stop === gap ? 1.7 : 0), .15)) ** 2 : 0)), -7, 1.7);
    }

    // 從 a 段開進 b 段的路口，離停止點還有 left 公尺
    junction(q, a, b, left, t, halt, follow) {
      const { p, d } = a, n = d ? p.n0 : p.n1;
      // 隔壁車道也要併進同一線：在前面的先走
      if (left < 34) for (const z of p.q[d]) {
        if (z === q || z.next?.p !== b.p || abs(z.no - b.o) > (z.wide + q.wide) / 2 + .15 || abs(z.o - a.o) < (z.wide + q.wide) / 2 + .15) continue;
        const far = p.len - z.s; if (far < left - .01 || far < left + .01 && z.age > q.age) follow(max(.2, left - far - (z.long + q.long) / 2), z.v, z);
      }
      if (n.out.length < 3) return;
      // 別的路也要匯進同一段：照離路口遠近排隊
      if (left < 34) for (const k of n.out) if (k.p !== p && k.p !== b.p) for (const z of k.p.q[1 - k.d]) {
        if (z.next?.p !== b.p || abs(z.no - b.o) > (z.wide + q.wide) / 2 + .15) continue;
        const far = k.p.len - z.s; if (far < left - .01 && (z.v > 1 || far < n.r + 3)) follow(max(.2, left - far - (z.long + q.long) / 2), z.v, z);
      }
      // 前車從同一車道轉去別條路，車尾還沒離開分岔處
      if (left < 40) for (const k of n.out) if (k.p !== b.p && k.p !== p) for (const z of k.p.q[k.d]) {
        if (z === q || z.from !== p || z.s - z.long / 2 > (z.bp?.r || 2) || abs(z.was - a.o) > (z.wide + q.wide) / 2 + .15) continue;
        follow(max(.2, left + z.s - (z.long + q.long) / 2), z.v, z);
      }
      if (!n.r) return;
      const e = n.out.find(x => x.p === p), x = left - n.r - .6 - (n.sig && !q.bike ? 3.4 : 0) - q.long / 2, o = d ? p.n1 : p.n0;
      if (n.sig) { if (!(o.grp === n.grp && p.len < 40) && !green(n.grp, AXIS(...(d ? p.h0 : p.h1)), t)) halt(x); }
      else if (n.even || e.side) { // 支線讓幹道；一樣寬就先到先走
        if (x < 9 && q.wait < 9 && (n.busy > t && n.by !== q || n.until > t && n.hold !== q && n.heldBy !== e.side)) halt(max(x, 0)); else if (x < 3) { n.hold = q; n.heldBy = e.side; n.until = t + .5; }
      } else if (left < max(8, q.v * 3)) { n.busy = t + .35; n.by = q; }
      if (b.left && x < 6 && x > -1 && q.wait < 8 && n.out.some(k => k.p !== p && k.p !== b.p && k.p.q[1 - k.d].some(z => z.v > 1 && k.p.len - z.s < z.v * 2.6 + n.r))) halt(max(x, 0));
    }

    paint(t, eye) {
      const { near, mid, man, R, still } = LEVEL, k = kit, st = this.stats, a = {}, b = {}, c = {}, m = {}, lit = this.night;
      const rain = window.RideEnv3?.look?.rain || 0; this.wet = rain > .1; k.begin(lit, rain); k.u.stEye.value.set(eye.x, eye.z);
      st.parkCar = st.parkBike = st.person = st.driveCar = st.driveBike = 0;
      for (const q of this.V) {
        const h = q.long * .34; this.put(q, q.s + h, a); this.put(q, q.s - h, b);
        const x = (a.x + b.x) / 2, z = (a.z + b.z) / 2, e = hypot(x - eye.x, z - eye.z); if (e > R) continue;
        const dx = a.x - b.x, dz = a.z - b.z, l = hypot(dx, dz) || 1, cs = dx / l, sn = dz / l, y = (a.y + b.y) / 2, tilt = clamp((a.y - b.y) / l, -.3, .3), fade = min(1, (R - e) / 24, q.age / .6, q.next ? 1 : (q.p.len - q.s) / 5); if (fade <= .02) continue;
        const state = 1 + (q.a < -.7 || q.v < .4 ? 2 : 0);
        k.add(q.bike ? 1 : 0, q.bike ? (e < near ? 0 : 1) : e < near ? 0 : e < mid ? 1 : 2, q, x, y, z, cs, sn, tilt, fade, state);
        if (e < mid * 1.3) k.shade(x, y, z, cs, sn, tilt, fade * .62, q.wide / 2, q.long / 2);
        if (lit > .15 && e < R * .8) { const far = q.bike ? 6 : 9; this.put(q, q.s + h + far / 2, m); this.put(q, q.s + h + far, c); k.beam(x + cs * h, a.y, z + sn * h, cs, sn, clamp((c.y - a.y) / far, -.3, .3), fade, q.bike, clamp(m.y - (a.y + c.y) / 2, -.6, .6)); } // 光貼著車頭前方的路面，不照車身的斜度
        q.bike ? st.driveBike++ : st.driveCar++;
      }
      k.u.stTime.value = t; let na = 0; const ds = this.at0 == null ? 9 : abs(t - this.at0); this.at0 = t;
      (this.crossings || []).forEach((g, i) => {
        k.u.stShut.value[i] = g.shut ? 1 : 0; g.arm += clamp((g.shut ? 1 : 0) - g.arm, -ds * .3, ds * .3); if (hypot(g.x - eye.x, g.z - eye.z) > R + 40) return;
        for (const q of g.arms) { const m = k.arms[na]; if (!m) return; na++; m.visible = true; m.position.set(q.x, q.y, q.z); m.rotation.set(-(1 - g.arm) * 1.42, q.a, 0); m.scale.set(1, 1, q.l); m.updateMatrix(); m.updateMatrixWorld(true); }
      });
      for (; na < k.arms.length; na++) k.arms[na].visible = false;
      let n = 0;
      const stand = it => {
        if (it.hide || n >= still || it.kind === 2 && S.folk) return; // S.folk：自己開的時候，路人由 modules/drive/folk.js 畫
        const e = hypot(it.x - eye.x, it.z - eye.z), lim = it.kind === 2 ? man : it.kind ? mid * 1.15 : R * .85; if (e > lim) return;
        const fade = min(1, (lim - e) / 10); n++;
        k.add(it.kind ? 1 : 0, it.kind ? (e < near * (it.kind === 2 ? .8 : .7) ? 0 : 1) : e < near ? 0 : e < mid ? 1 : 2, it, it.x, it.y, it.z, it.cs, it.sn, it.tilt, fade, 0);
        if (e < mid) k.shade(it.x, it.y, it.z, it.cs, it.sn, it.tilt, fade * (it.kind === 2 ? .4 : .6), it.wide / 2, it.long / 2);
        it.kind === 0 ? st.parkCar++ : it.kind === 1 ? st.parkBike++ : st.person++;
      };
      for (const g of this.plots) if (g.near) for (const it of g.items) stand(it);
      for (const p of this.live) if (p.rows) for (const it of p.rows) stand(it);
      k.end(st);
    }
  }

  // 號誌一輪 52 秒：幹道與支線輪流，中間留黃燈與全紅
  function green(g, axis, t) { const x = ((t + g.off) % 52 + 52) % 52, side = turnOf(axis, g.axis) > .72; return side ? x > 29 && x < 47 : x < 25; }
  const seek = (r, s) => { const { arc, n } = r; let l = 0, h = n - 1; while (h - l > 1) { const m = l + h >> 1; if (arc[m] > s) h = m; else l = m; } return h; };
  function spot(r, s, o) {
    const i = seek(r, s), j = i - 1, l = r.arc[i] - r.arc[j] || 1, k = clamp((s - r.arc[j]) / l, -.5, 1.5);
    o.hx = (r.x[i] - r.x[j]) / l; o.hz = (r.z[i] - r.z[j]) / l; o.x = r.x[j] + (r.x[i] - r.x[j]) * k; o.y = r.y[j] + (r.y[i] - r.y[j]) * k; o.z = r.z[j] + (r.z[i] - r.z[j]) * k; o.plot = r.plot[i];
  }
  // 沿行車方向 s 公尺、右側 off 公尺；d=0 順著資料方向
  function lane(p, d, s, off, o) {
    spot(p.r, d ? p.a1 - s : p.a0 + s, o); if (d) { o.hx = -o.hx; o.hz = -o.hz; }
    o.x -= o.hz * off; o.z += o.hx * off;
  }
  function bez(c, u, o) {
    const v = 1 - u, i = v * v, j = 2 * u * v, k = u * u; o.x = c.a.x * i + c.cx * j + c.b.x * k; o.z = c.a.z * i + c.cz * j + c.b.z * k; o.y = c.a.y * v + c.b.y * u;
  }
  function nearest(p, x, z, c) {
    const r = p.r; let bd = 1e9;
    for (let i = seek(r, p.a0 + .01); i < r.n && r.arc[i - 1] < p.a1; i++) {
      const dx = r.x[i] - r.x[i - 1], dz = r.z[i] - r.z[i - 1], l = hypot(dx, dz) || 1, t = ((x - r.x[i - 1]) * dx + (z - r.z[i - 1]) * dz) / (l * l), k = clamp(t), d = hypot(x - r.x[i - 1] - dx * k, z - r.z[i - 1] - dz * k);
      if (d < bd) { bd = d; c.off = ((x - r.x[i - 1]) * -dz + (z - r.z[i - 1]) * dx) / l; const s = c.s = r.arc[i - 1] + l * k; c.end = s <= p.a0 + .01 && t < 0 || s >= p.a1 - .01 && t > 1; }
    }
  }
  // 查一點附近有哪些橋面：fn(橋面高, 離中線多遠, 半寬) 回傳真就停
  function decks(spans) {
    const G = new Map();
    spans.forEach((r, n) => { for (let i = 3; i < r.s.length; i += 3) { const [ax, , az, bx, , bz] = r.s.subarray(i - 3, i + 3); for (let u = floor((min(ax, bx) - r.w) / 16); u <= floor((max(ax, bx) + r.w) / 16); u++) for (let v = floor((min(az, bz) - r.w) / 16); v <= floor((max(az, bz) + r.w) / 16); v++) { const k = u + v * 65536; (G.get(k) || G.set(k, []).get(k)).push(n, i); } } });
    const near = (x, z, fn) => { const L = G.get(floor(x / 16) + floor(z / 16) * 65536); if (L) for (let q = 0; q < L.length; q += 2) {
      const r = spans[L[q]], s = r.s, i = L[q + 1], ax = s[i - 3], az = s[i - 1], dx = s[i] - ax, dz = s[i + 2] - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      if (fn(s[i - 2] + (s[i + 1] - s[i - 2]) * k, hypot(x - ax - dx * k, z - az - dz * k), r.w)) return true;
    } return false; }; near.spans = spans; return near;
  }
  // 重新取樣、貼地，並標出跟軌道的關係：gates 是平交道，block 是不能走的範圍
  function trace({ a, f, w, b }, E, N, height, dist, real, light, known) {
    const X = [], Y = [], Z = [], A = [], P = [], D = [], M = [], H = [], Q = []; let s = 0;
    const put = (x, y, z, plot) => {
      if (X.length) { const l = hypot(x - X.at(-1), z - Z.at(-1)); if (l < .05) return; s += l; }
      const d = dist(x, z), ty = dist.track(), under = ty == null || dist.kind134?.() === 2, air = light && dist.kind134?.() === 1; if (plot) y = height(E + x, N - z) + .02;
      let m = 0, near = 99; const dy = under ? -99 : ty - y, hole = under && d < w + NEAR && bore(dist, x, z, w + 2.2);
      if (abs(dy) <= 4.3 && d < 60) near = dist.pier(x, z, true);
      const low = air && dy > 1.5; // 輕軌走在高架上、路從底下過：不是平交道
      if (near < 7.4 && !low) m = 1; else if ((dy > 4.3 || low) && d < 3.1) m = 2; if (hole && y > hole[0] && y < hole[1]) m = 3;
      X.push(x); Y.push(y); Z.push(z); A.push(s); P.push(plot); D.push(d); M.push(m); H.push(ty); Q.push(near);
    };
    put(a[0], a[1], a[2], f[1]);
    for (let i = 1; i < f.length; i++) {
      const j = i * 3, k = j - 3, l = hypot(a[j] - a[k], a[j + 2] - a[k + 2]), mid = b ? 99 : dist((a[j] + a[k]) / 2, (a[j + 2] + a[k + 2]) / 2) - l / 2, n = mid < 24 ? ceil(l / 1.8) : f[i] || mid < 34 ? ceil(l / 4) : 1;
      for (let u = 1; u <= n; u++) put(a[k] + (a[j] - a[k]) * u / n, a[k + 1] + (a[j + 1] - a[k + 1]) * u / n, a[k + 2] + (a[j + 2] - a[k + 2]) * u / n, f[i]);
    }
    const n = X.length; if (n < 2) return null;
    const gates = [], block = []; let dark = null;
    for (let i = 0; i < n; i++) {
      if (!M[i]) continue;
      if (M[i] === 3) { let j = i; while (j + 1 < n && M[j + 1] === 3) j++; block.push([A[max(0, i - 1)], A[min(n - 1, j + 1)]]); M.fill(0, i, j + 1); for (let k = i; k <= min(n - 1, j + 1); k++) (dark ||= new Uint8Array(n))[k] = 1; i = j; continue; }
      if (M[i] === 2) { let j = i; while (j + 1 < n && M[j + 1] === 2) j++; if (A[j] - A[i] > 9) block.push([A[max(0, i - 1)], A[min(n - 1, j + 1)]]); M.fill(0, i, j + 1); i = j; continue; }
      const k = 1, from = i; let low = i; while (i + 1 < n && M[i + 1] === k) { i++; if (D[i] < D[low]) low = i; }
      const s0 = A[max(0, from - 1)], s1 = A[min(n - 1, i + 1)];
      const mark = real(X[low], Z[low]), miss = !mark && known(X[low], Z[low]), on = D[low] < 3.4 || miss && globalThis.streetGates && Q[low] < 2.4, up = low > from ? (D[from] - D[low]) / (A[low] - A[from]) : 0, down = i > low ? (D[i] - D[low]) / (A[i] - A[low]) : 0;
      if (on && max(up, down) > .4 && min(low > from ? up : 1, i > low ? down : 1) > .3 && (mark || miss)) {
        // 沒有標誌的，停止線退到路邊立得下交叉板的地方
        const back = (j, d) => { const t = A[j]; while (!mark && Q[j] < w + 6.2 && j + d >= 0 && j + d < n && abs(A[j + d] - t) < 14) j += d; return A[j]; };
        gates.push({ bare: !mark, s0: max(0, back(max(0, from - 1), -1) - 1), s1: min(s, back(min(n - 1, i + 1), 1) + 1), x: X[low], z: Z[low], shut: false, d: null, arm: 0, r0: s0, r1: s1, mid: A[low], top: H });
      }
      else if (D[low] < 3.4 && (miss || known(X[low], Z[low]))) { // 過了軌道就轉成沿著軌道走：只開跨軌的這一段，其餘照舊不讓車走
        let u = low, v = low; while (u > from && A[low] - A[u - 1] < w + 6) u--; while (v < i && A[v + 1] - A[low] < w + 6) v++;
        if (u > from) block.push([s0, A[u]]); if (v < i) block.push([A[v], s1]);
        gates.push({ bare: !mark, cut: true, s0: max(0, A[u] - 1), s1: min(s, A[v] + 1), x: X[low], z: Z[low], shut: false, d: null, arm: 0, r0: A[u], r1: A[v], mid: A[low], top: H });
        M.fill(0, u, v + 1); continue;
      }
      else { block.push([s0, s1]); continue; }
      for (let j = from; j <= i; j++) M[j] = 0;
    }
    return { x: Float32Array.from(X), y: Float32Array.from(Y), z: Float32Array.from(Z), arc: Float32Array.from(A), plot: Uint8Array.from(P), shut: Uint8Array.from(M), pier: Float32Array.from(Q), dark, n, len: s, w, b, gates, block, dir: 0 };
  }
  // 街廓貼圖漏畫的路：路網畫成兩公尺一格的距離圖交給地面著色器，路該在的地方若是草或土就補成柏油；巷弄一併壓成柏油色
  const WALK = 1.9; // 牆腳地坪寬（公尺）
  const MASK = 640, LIT = 256, STEP = TILE / (MASK - 1), GLOWS = TILE / (LIT - 1); // 首尾兩格對齊圖磚邊緣，隔壁的圖磚才接得起來。 同一張圖下半截另存五公尺一格的路燈亮度，省一個貼圖位
  const U = { stNight: { value: 0 }, stWet: { value: 0 }, stHaze: { value: 0 } };
  function mend(parent, t) {
    const tile = parent.getObjectByName(t.id), mesh = tile?.getObjectByName('ground'), mat = mesh?.material; if (!mat || !T) return null;
    for (const m of tile.children) if (m.isMesh && m.material?.vertexColors) { if (m.name === 'street') deck(m.material, SPAN); else if (!m.name && !m.geometry.attributes.uv) deck(m.material, DECK); }
    const data = new Uint8Array(MASK * (MASK + LIT) * 2), tex = new T.DataTexture(data, MASK, MASK + LIT, T.RGFormat, T.UnsignedByteType); tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 2; tex.needsUpdate = true;
    const old = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), at = 'float leaf45=';
    mat.onBeforeCompile = function (sh, r) {
      old.call(this, sh, r); if (sh.fragmentShader.split(at).length !== 2) return;
      sh.uniforms.stMask = { value: tex }; sh.uniforms.stNight = U.stNight; sh.fragmentShader = 'uniform sampler2D stMask;uniform float stNight;\n' + sh.fragmentShader.replace(at, () => MEND + at).replace('#include <emissivemap_fragment>', () => '#include <emissivemap_fragment>' + LIT_GLSL);
    };
    mat.customProgramCacheKey = () => key() + '-street90'; mat.needsUpdate = true;
    mesh.geometry.addEventListener('dispose', () => tex.dispose());
    return { ...t, data, tex };
  }
  // 高架橋面、墊高的路面換成跟平面道路一樣的柏油：DECK 跟素面牆同一個材質，認顏色；SPAN 是另一種有貼圖的橋面，去掉染上的黃褐色
  function deck(mat, code) {
    if (mat.userData.street90) return; mat.userData.street90 = true;
    const old = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), v = '#include <project_vertex>', f = '#include <color_fragment>';
    mat.onBeforeCompile = function (sh, r) {
      old.call(this, sh, r); if (sh.vertexShader.split(v).length !== 2 || sh.fragmentShader.split(f).length !== 2) return;
      sh.vertexShader = 'varying vec2 stD;\n' + sh.vertexShader.replace(v, () => v + '\nstD=(modelMatrix*vec4(transformed,1.)).xz;');
      sh.fragmentShader = 'varying vec2 stD;\n' + DECK_FN + sh.fragmentShader.replace(f, () => f + code);
    };
    mat.customProgramCacheKey = () => key() + '-street90' + (code === SPAN ? 's' : ''); mat.needsUpdate = true;
  }
  function fillMask({ data, tex, p, m }, roads, lights) {
    let any = false;
    for (const [lx, , lz, , tone, reach] of lights || []) { // 每盞燈在地上的光：中心最亮，往外柔和變暗
      const x = (lx - p) / GLOWS, y = (m - lz) / GLOWS, k = reach / GLOWS, white = abs(tone % 10) < 3 ? 0 : 1;
      if (x < -k || y < -k || x > LIT + k || y > LIT + k) continue; any = true;
      for (let j = max(0, ceil(y - k)); j <= min(LIT - 1, floor(y + k)); j++) for (let i = max(0, ceil(x - k)); i <= min(LIT - 1, floor(x + k)); i++) {
        const f = 1 - ((i - x) ** 2 + (j - y) ** 2) / (k * k); if (f <= 0) continue;
        const q = (i + (MASK + j) * MASK) * 2, add = min(255 - data[q], f * f * 168 | 0); data[q] += add; if (white) data[q + 1] += add;
      }
    }
    for (const r of roads) {
      if (r.b) continue;
      const lane = r.w < 2.6, pad = r.w + 4;
      for (let i = 1; i < r.n; i++) {
        if (!r.plot[i] || r.shut[i]) continue;
        const ax = r.x[i - 1] - p, ay = m - r.z[i - 1], bx = r.x[i] - p, by = m - r.z[i], x0 = max(0, floor((min(ax, bx) - pad) / STEP)), x1 = min(MASK - 1, ceil((max(ax, bx) + pad) / STEP)), y0 = max(0, floor((min(ay, by) - pad) / STEP)), y1 = min(MASK - 1, ceil((max(ay, by) + pad) / STEP));
        if (x0 > x1 || y0 > y1) continue; any = true;
        const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
          const u = x * STEP - ax, v = y * STEP - ay, k = clamp((u * dx + v * dy) / l), d = hypot(u - dx * k, v - dy * k), q = (x + y * MASK) * 2, e = clamp((r.w - d) / 8 + .5) * 255 | 0;
          if (e > data[q]) data[q] = e; if (!lane && e > data[q + 1]) data[q + 1] = e;
        }
      }
    }
    if (any) tex.needsUpdate = true;
  }
  // 房屋平面的點陣（1.25 公尺一格）與每 80 公尺的房屋數
  function footprint({ rows, p, m }, dist) {
    const bits = new Uint8Array(131072), town = new Uint8Array(256);
    for (const U of rows || []) {
      const x0 = U[2] * .25, y0 = U[3] * .25, c = clamp(floor(x0 / 80), 0, 15) + clamp(floor(y0 / 80), 0, 15) * 16; if (town[c] < 255) town[c]++;
      if (dist(p + x0, m - y0) > 190) continue;
      let lo = 1e9, hi = -1e9; const n = (U.length - 2) / 2; for (let i = 0; i < n; i++) { const y = U[3 + i * 2] * .2; lo = min(lo, y); hi = max(hi, y); }
      for (let y = max(0, floor(lo)); y <= min(1023, floor(hi)); y++) {
        const cut = [], c = y + .5;
        for (let i = 0, j = n - 1; i < n; j = i++) { const a = U[3 + i * 2] * .2, b = U[3 + j * 2] * .2; if (a > c !== b > c) cut.push(U[2 + i * 2] * .2 + (c - a) / (b - a) * (U[2 + j * 2] - U[2 + i * 2]) * .2); }
        cut.sort((a, b) => a - b);
        for (let i = 1; i < cut.length; i += 2) for (let x = max(0, floor(cut[i - 1] + .5)); x < min(1024, cut[i] + .5); x++) { const q = x + y * 1024; bits[q >> 3] |= 1 << (q & 7); }
      }
    }
    return { bits, town };
  }

  // ───────── 車種與顏色 ─────────
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, rgb = h => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const PAINT = [[24, 0xe8e9e6], [13, 0xb4b8ba], [11, 0x767b7f], [15, 0x1f2224], [6, 0x2c4260], [4, 0x4d6f92], [5, 0x8a2622], [3, 0x5a4a3c], [2, 0xb9a888], [2, 0x2f4a3c], [1, 0xc9682b]].map(([k, h]) => [k, rgb(h)]);
  const PAVE = rgb(0xa39d8f);
  const BIKE = [0xe8e8e4, 0x25272a, 0xa9adb0, 0x9b2a24, 0x2f5f94, 0xd9c79b, 0x3f6b57, 0x7a7f83].map(rgb), TAXI = rgb(0xf2b400), BLUE = rgb(0x2a5fa6), BUS = [0x2f8f56, 0x2d6fb4, 0xd0b03a, 0xc9ccca, 0xb23a30].map(rgb), PLAIN = [1, 1, 1];
  const SIZE = [[1.78, 4.62], [1.7, 3.98], [1.84, 4.56], [1.73, 4.62], [1.71, 4.72], [1.78, 4.62], [1.73, 4.62], [1.62, 4.38], [1.62, 4.38], [1.62, 4.38], [2, 6.22], [2.5, 11.2], [2.5, 11.9]];
  const pickBy = (list, x) => { let sum = 0; for (const e of list) sum += e[0]; x *= sum; for (const e of list) if ((x -= e[0]) <= 0) return e[1]; return list[0][1]; };
  // kind：0 汽車、1 停放機車、2 行人、3 騎乘中的機車
  function look(it, seed, kind, town, rnd, p) {
    const x = rnd(), y = rnd();
    if (kind === 0) {
      const bus = p && p.w >= 3.9 && !(p.b && p.w >= 4.4), road = !!p;
      it.row = pickBy([[24, 0], [17, 1], [25, 2], [7, 3], [6, 4], [road ? 3 + 9 * town : 1, 5], [road ? 1 + 5 * town : .4, 6], [3 + 3 * (1 - town), 7], [2.5, 8], [2 + 3 * (1 - town), 9], [road ? 3.4 : 1, 10], [bus ? 3.2 : 0, 11], [p?.b && p.w >= 4.4 ? 2.5 : 0, 12]], x);
      it.col = it.row === 5 || it.row === 6 ? TAXI : it.row >= 7 && it.row <= 9 ? (y < .74 ? BLUE : PAINT[0][1]) : it.row === 10 ? (y < .6 ? PAINT[0][1] : BLUE) : it.row >= 11 ? BUS[floor(y * 5)] : it.row === 4 && y < .5 ? PAINT[0][1] : pickBy(PAINT, y);
      [it.wide, it.long] = SIZE[it.row];
    } else if (kind === 2) { it.row = 13 + seed % 16; it.col = PLAIN; it.wide = .5; it.long = .42; }
    else { it.row = kind === 1 ? seed & 1 : x < .74 ? 2 + floor(y * 6) : x < .9 ? 8 + floor(y * 3) : 11 + floor(y * 2); it.col = BIKE[(seed >>> 3) % 8]; it.wide = .68; it.long = 1.85; }
  }

  // ───────── 繪製：每一級一次送繪，造型存在貼圖裡，由頂點編號取用 ─────────
  class Kit {
    constructor() {
      const M = window.street90Models(T), group = this.group = new T.Group(), LOW = LEVEL.move < 150;
      group.name = 'street48'; group.matrixAutoUpdate = false;
      this.u = U;
      this.sets = [[0, 1, 2].map(l => this.set(M.big.map(m => m[1](l)), [64, 170, 420][l], l)), [0, 1].map(l => this.set(M.small.map(m => m[1](l)), [90, 460][l], l + 3))];
      this.shadow = this.quads(700, SHADOW, false); this.glow = this.quads(420, GLOW, true);
      for (const s of [...this.sets.flat(), this.shadow, this.glow]) group.add(s.mesh);
      // 路面、人行道、影子都是朝同一面的平貼片：一次畫完就好。照預設會分背面、正面畫兩次，而且每次都重找著色器
      const road = this.road = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); road.dispose = () => {}; this.u.stEye = { value: new T.Vector2() };
      road.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, this.u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\nattribute vec4 stLane;varying vec4 stR;varying vec2 stG;').replace('#include <begin_vertex>', () => '#include <begin_vertex>\nstR=stLane;stG=position.xz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nvarying vec4 stR;varying vec2 stG;uniform vec2 stEye;uniform float stNight;').replace('#include <color_fragment>', () => '#include <color_fragment>\n' + FAR).replace('#include <emissivemap_fragment>', () => '#include <emissivemap_fragment>' + FAR_LIT);
      };
      road.customProgramCacheKey = () => 'street90r';
      const foot = this.foot = new T.MeshLambertMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); foot.dispose = () => {};
      foot.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, this.u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\nattribute vec4 stFoot;varying vec4 stF;varying vec2 stD;').replace('#include <begin_vertex>', () => '#include <begin_vertex>\nstF=stFoot;stD=position.xz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nvarying vec4 stF;varying vec2 stD;uniform float stNight;\n' + DECK_FN).replace('#include <color_fragment>', () => '#include <color_fragment>\n' + FOOT).replace('#include <emissivemap_fragment>', () => '#include <emissivemap_fragment>' + FOOT_LIT);
      };
      foot.customProgramCacheKey = () => 'street90p';
      Object.assign(this.u, { stTime: { value: 0 }, stShut: { value: new Float32Array(16) } });
      const fixed = this.fixed = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); fixed.dispose = () => {};
      fixed.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, this.u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\nattribute vec3 stLamp;varying vec3 stL;').replace('#include <begin_vertex>', () => '#include <begin_vertex>\nstL=stLamp;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nvarying vec3 stL;uniform float stTime,stShut[16];').replace('#include <emissivemap_fragment>', () => '#include <emissivemap_fragment>' + SIGNAL);
      };
      fixed.customProgramCacheKey = () => 'street90f';
      this.lamp = window.street90Glow?.(T, this.u); this.span = window.street90Glow?.(T, this.u, true);
      const arm = window.street90Arm?.(T); this.arms = arm ? Array.from({ length: 8 }, () => { const m = new T.Mesh(arm, fixed); m.name = 'street48'; m.visible = false; m.rotation.order = 'YXZ'; group.add(m); return m; }) : []; if (arm) arm.dispose = () => {};
    }
    buffer(geo, cap) {
      const data = new Float32Array(cap * 12), buf = new T.InstancedInterleavedBuffer(data, 12, 1); buf.setUsage(T.DynamicDrawUsage);
      ['iA', 'iB', 'iC'].forEach((k, i) => geo.setAttribute(k, new T.InterleavedBufferAttribute(buf, 4, i * 4)));
      geo.instanceCount = 0; geo.boundingSphere = new T.Sphere(new T.Vector3(), 1e5); geo.dispose = () => {};
      return { data, buf, geo, cap, n: 0 };
    }
    mesh(s, mat) {
      mat.dispose = () => {}; // 整趟共用，換場景時不跟著丟掉
      const m = s.mesh = new T.Mesh(s.geo, mat); m.name = 'street48'; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.layers.set(0); m.visible = false; m.matrixAutoUpdate = false;
      return s;
    }
    set(models, cap, id) {
      const most = max(...models.map(m => m.length / 3)), rows = ceil(most / 1024), W = 3072, H = rows * models.length, half = T.DataUtils.toHalfFloat, data = new Uint16Array(W * H * 4), tris = models.map(m => m.length / 9);
      models.forEach((m, k) => { for (let i = 0; i < m.length / 3; i++) { const [p, n, c] = [m[i * 3], m[i * 3 + 1], m[i * 3 + 2]], at = ((k * rows + (i >> 10)) * W + (i & 1023) * 3) * 4; [...p, c.l, ...n, c.p, ...c.c, c.g].forEach((v, j) => { data[at + j] = half(v); }); } });
      const tex = new T.DataTexture(data, W, H, T.RGBAFormat, T.HalfFloatType); tex.needsUpdate = true; tex.dispose = () => {};
      const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Uint8Array(most * 3), 3));
      const s = this.buffer(geo, cap), mat = new T.MeshLambertMaterial({ side: T.DoubleSide }), u = { stShape: { value: tex }, stRows: { value: rows }, ...this.u };
      mat.onBeforeCompile = sh => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\n' + VHEAD).replace('#include <beginnormal_vertex>', () => VNORM).replace('#include <begin_vertex>', () => VPOS);
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\n' + FHEAD).replace('#include <color_fragment>', () => '#include <color_fragment>\ndiffuseColor.rgb=stInk;').replace('#include <alphatest_fragment>', () => FADE + '#include <alphatest_fragment>').replace('#include <emissivemap_fragment>', () => '#include <emissivemap_fragment>' + LAMPS);
      };
      mat.customProgramCacheKey = () => 'street90'; s.tris = tris;
      return this.mesh(s, mat);
    }
    quads(cap, [vert, frag], add) {
      const geo = new T.InstancedBufferGeometry(), at = [], n = add ? 5 : 1; for (let i = 0; i < n; i++) { const a = i * 2 / n - 1, b = a + 2 / n; at.push(-1, 0, a, 1, 0, a, 1, 0, b, -1, 0, a, 1, 0, b, -1, 0, b); } // 車燈的光切五段，路有起伏也貼得住
      geo.setAttribute('position', new T.BufferAttribute(new Float32Array(at), 3));
      const s = this.buffer(geo, cap), mat = new T.MeshBasicMaterial({ color: add ? 0xffffff : 0, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, blending: add ? T.AdditiveBlending : T.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, this.u); sh.vertexShader = sh.vertexShader.replace('#include <common>', () => '#include <common>\nattribute vec4 iA,iB,iC;varying vec2 stQ;varying vec4 stV;uniform float stNight;').replace('#include <begin_vertex>', () => vert); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', () => '#include <common>\nvarying vec2 stQ;varying vec4 stV;uniform float stNight,stWet;').replace('#include <color_fragment>', () => '#include <color_fragment>\n' + frag); };
      mat.customProgramCacheKey = () => 'street90' + (add ? 'g' : 's');
      this.mesh(s, mat); s.mesh.renderOrder = add ? 2 : 1; return s;
    }
    begin(night, rain) { this.u.stNight.value = night; this.u.stWet.value = rain; this.tri = 0; for (const s of [...this.sets.flat(), this.shadow, this.glow]) s.n = 0; }
    row(s, a, b, c, d, e, f, g, h, i, j, k, l) { if (s.n >= s.cap) return false; const o = s.n++ * 12, v = s.data; v[o] = a; v[o + 1] = b; v[o + 2] = c; v[o + 3] = d; v[o + 4] = e; v[o + 5] = f; v[o + 6] = g; v[o + 7] = h; v[o + 8] = i; v[o + 9] = j; v[o + 10] = k; v[o + 11] = l; return true; }
    add(kind, lod, it, x, y, z, cs, sn, tilt, fade, state) {
      const sets = this.sets[kind], [r, g, b] = it.col;
      for (let l = lod; l < sets.length; l++) if (this.row(sets[l], x, y, z, it.row, cs, sn, tilt, fade, r, g, b, state)) { this.tri += sets[l].tris[it.row]; return; }
    }
    shade(x, y, z, cs, sn, tilt, k, w, l) { this.row(this.shadow, x, y + .012, z, 0, cs, sn, tilt, k, w, l, 0, 0); }
    beam(x, y, z, cs, sn, tilt, k, bike, bow) { this.row(this.glow, x, y + .02, z, bike ? 1 : 0, cs, sn, tilt, k, bike ? 1.1 : 1.9, bike ? 6 : 9, bow, 0); }
    end(st) {
      let draws = 0;
      for (const s of [...this.sets.flat(), this.shadow, this.glow]) { s.mesh.visible = s.n > 0; if (!s.n) continue; draws++; s.geo.instanceCount = s.n; s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, s.n * 12); s.buf.needsUpdate = true; }
      st.draws = draws; st.triangles = this.tri; st.peak = max(st.peak, this.tri);
    }
  }
  const VHEAD = `
attribute vec4 iA,iB,iC;uniform highp sampler2D stShape;uniform int stRows;
varying vec3 stInk,stCode;varying float stFade;`;
  const VNORM = `
ivec2 stAt=ivec2((gl_VertexID%1024)*3,int(iA.w+.5)*stRows+gl_VertexID/1024);
vec4 stP=texelFetch(stShape,stAt,0),stN=texelFetch(stShape,stAt+ivec2(1,0),0),stC=texelFetch(stShape,stAt+ivec2(2,0),0);
stInk=stC.rgb*mix(vec3(1.),iC.rgb,stN.w);stCode=vec3(stP.w,stC.w,iC.w);stFade=iB.w;
vec3 stM=vec3(stN.x,stN.y,stN.z-iB.z*stN.y);
vec3 objectNormal=normalize(vec3(stM.x*iB.y+stM.z*iB.x,stM.y,-stM.x*iB.x+stM.z*iB.y)+vec3(0.,1e-5,0.));`;
  const VPOS = `
vec3 transformed=vec3(iA.x+stP.x*iB.y+stP.z*iB.x,iA.y+stP.y+iB.z*stP.z,iA.z-stP.x*iB.x+stP.z*iB.y);`;
  const FHEAD = `
uniform float stNight,stWet;varying vec3 stInk,stCode;varying float stFade;`;
  const FADE = `
if(stFade<.995&&stFade<=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))))discard;
`;
  // 玻璃與烤漆映天光；車燈入夜才亮，煞車燈白天也亮
  const LAMPS = `
{totalEmissiveRadiance+=diffuseColor.rgb*.1*smoothstep(.2,.8,stNight)*vec3(1.,.88,.7);float stF=pow(1.-min(1.,abs(dot(normal,normalize(vViewPosition)))),3.),stOn=max(stNight,stWet*.6)*step(.5,stCode.z),stStop=step(2.5,stCode.z);
#ifdef USE_FOG
totalEmissiveRadiance+=fogColor*(stCode.y>1.5?.07+.5*stF:stCode.y>.5?.02+.16*stF:0.);
#endif
if(stCode.x>3.5)totalEmissiveRadiance+=vec3(1.,.88,.66)*stOn*.34;
else if(stCode.x>2.5)totalEmissiveRadiance+=stInk*(.22+stNight*1.1);
else if(stCode.x>1.5)totalEmissiveRadiance+=vec3(.95,.05,.02)*(stOn*.42+stStop*.75);
else if(stCode.x>.5)totalEmissiveRadiance+=vec3(1.,.94,.80)*stOn*1.7;}`;
  const DECK_FN = `float stH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float stV(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(stH(i),stH(i+vec2(1.,0.)),f.x),mix(stH(i+vec2(0.,1.)),stH(i+1.),f.x),f.y)-.5;}
`;
  const DECK = `
#ifdef USE_COLOR
{float stW=max(length(dFdx(stD)),length(dFdy(stD)));vec3 stC=abs(vColor.rgb-vec3(.1221,.1274,.1356));
if(max(stC.r,max(stC.g,stC.b))<.002){vec2 p=mod(stD,2048.);
diffuseColor.rgb*=vec3(1.01,.95,.88)*(1.+.3*stV(p*.13)+.34*stV(p*1.1+7.)*(1.-smoothstep(.35,1.4,stW))+.5*stV(p*9.)*(1.-smoothstep(.04,.17,stW)));}}
#endif`;
  const FOOT = `
{vec2 p=mod(stD,2048.);float stN=stV(p*.9)+.5*stV(p*3.1);
diffuseColor=vec4(vec3(.262,.247,.222)*(1.+.28*stN)*mix(.34,1.,smoothstep(0.,.5,stF.x)),stF.y*.92*(1.-smoothstep(.74,1.,stF.x+.3*stN)));}`;
  const FOOT_LIT = `
totalEmissiveRadiance+=diffuseColor.rgb*stF.z*smoothstep(.2,.8,stNight)*mix(vec3(.62,.35,.13),vec3(.62,.55,.44),stF.w/max(stF.z,.004));`;
  const SPAN = `
#ifdef USE_MAP
{float stW=max(length(dFdx(stD)),length(dFdy(stD)));vec2 p=mod(stD,2048.);
diffuseColor.rgb=vec3(.1233,.121,.1193)*mix(1.,dot(sampledDiffuseColor.rgb,vec3(2.12)),.4)*(1.+.3*stV(p*.13)+.34*stV(p*1.1+7.)*(1.-smoothstep(.35,1.4,stW))+.5*stV(p*9.)*(1.-smoothstep(.04,.17,stW)));}
#endif`;
  // R 離路緣距離（寬路與巷弄）、G 只算寬路；單位 8 公尺。紅藍差：柏油 .05 以下，草地與泥土 .13 以上
  const LIT_GLSL = `
{vec2 stL=texture2D(stMask,(vMapUv*255.+vec2(.5,640.5))/vec2(640.,896.)).rg;
totalEmissiveRadiance+=diffuseColor.rgb*stL.r*smoothstep(.2,.8,stNight)*mix(vec3(.62,.35,.13),vec3(.62,.55,.44),stL.g/max(stL.r,.004));}`;
  const MEND = `
{vec2 stM=(texture2D(stMask,(vMapUv*639.+.5)/vec2(640.,896.)).rg-.5)*8.;float stF=max(fwidth(stM.x),.03),stS=land45.r+land45.g+land45.b+.001,stC=(land45.r-land45.b)/stS,stG=(land45.g*2.-land45.r-land45.b)/stS;
float stIn=smoothstep(-stF,stF,stM.g)*valid45,stGap=stIn*smoothstep(.075,.115,stC)*max(1.-smoothstep(.3,.38,stC),smoothstep(.2,.32,stG))*smoothstep(-.07,-.02,stG);
vec3 stTar=vec3(.122,.121,.12);stTar=mix(stTar,vec3(.5),(1.-smoothstep(.08,.08+stF,abs(stM.g-.42)))*clamp(.16/stF,0.,1.));
land45=mix(land45,stTar,stGap);
float stAy=smoothstep(-.15-stF,.15+stF,stM.x)*(1.-stIn)*valid45,stAl=stAy*smoothstep(.3,.42,stS)*(1.-smoothstep(1.,1.3,stS));
stAl=max(stAl,smoothstep(-2.6,-.5,stM.x)*(1.-stIn)*valid45*smoothstep(.3,.42,stS)*(1.-smoothstep(.72,.95,stS))*(1.-smoothstep(.05,.1,abs(stC))));
land45=mix(land45,land45*vec3(.66,.68,.72),stAl);
land45=mix(land45,vec3(.145,.143,.14),max(stAl*(1.-smoothstep(.3,.38,stC)),stAy*smoothstep(.2,.32,stG))*smoothstep(.1,.15,stC)*.85);}
`;
  // 紅綠燈與平交道閃光燈；時相要跟 green() 一致
  const SIGNAL = `
if(stL.x>.5){float stOn=0.;vec3 stCol=vec3(1.,.05,.03);
if(stL.x<1.5){float x=mod(stTime+stL.y,52.),sd=step(3.5,stL.z),k=stL.z-sd*4.;float gr=sd>.5?step(29.,x)*step(x,47.):step(x,25.),ye=sd>.5?step(47.,x)*step(x,50.):step(25.,x)*step(x,28.);
stOn=k<.5?1.-max(gr,ye):k<1.5?ye:gr;stCol=k<.5?stCol:k<1.5?vec3(1.,.55,.04):vec3(.05,.95,.55);}
else if(stL.x>2.5){float on=stShut[int(stL.y+.5)];stOn=stL.z<.5?on:stL.z<1.5?0.:1.-on;stCol=stL.z<.5?stCol:vec3(.05,.95,.55);}
else{int i=int(stL.y+.5);stOn=stShut[i]*step(.5,abs(fract(stTime*.9)-stL.z*.5-.25)<.25?1.:0.);}
totalEmissiveRadiance+=stCol*stOn*1.5;}`;
  const FAR = `
{float stA=smoothstep(119.,164.,distance(stEye,stG));if(stA<.01)discard;
float stU=abs(stR.x),stW=max(fwidth(stR.x),.02);vec2 stH=floor(stG*.6);float stN=fract(sin(dot(stH,vec2(12.9898,78.233)))*43758.5453);
if(stR.z<0.)diffuseColor=vec4(vec3(.27,.243,.218)*(.94+.12*stN),stA*.8);
else{vec3 stC=vec3(.088,.086,.086)*(.97+.06*stN);float stE=clamp(.14/stW,0.,1.),stO=step(.5,stR.w);
stC=mix(stC,vec3(.62),stO*step(2.4,stR.z)*stE*(1.-smoothstep(.07,.07+stW,abs(stU-stR.z+.32))));
stC=mix(stC,stR.w>1.5?vec3(.62,.42,.06):vec3(.62),stO*step(2.9,stR.z)*stE*(1.-smoothstep(.07,.07+stW,stU))*step(.55,fract(stR.y*.1)));
diffuseColor=vec4(stC,stA);}}`;
  const FAR_LIT = `
totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.2,.8,stNight)*step(2.85,abs(stR.z))*(.42+.34*cos((stR.y-12.)*.3696))*vec3(.62,.53,.4);`;
  const SHADOW = [`
vec2 stH=iC.xy+vec2(.34);stQ=position.xz*stH;stV=vec4(iC.xy,iB.w,0.);vec2 stL=stQ;
vec3 transformed=vec3(iA.x+stL.x*iB.y+stL.y*iB.x,iA.y+iB.z*stL.y,iA.z-stL.x*iB.x+stL.y*iB.y);`, `
vec2 stD=max(abs(stQ)-stV.xy+vec2(.18),0.);diffuseColor.a=stV.z*(1.-smoothstep(0.,.5,length(stD)));`];
  const GLOW = [`
stQ=vec2(position.x,position.z*.5+.5);stV=vec4(iB.w,iA.w,0.,0.);vec2 stL=vec2(position.x*iC.x*(.55+.9*stQ.y),stQ.y*iC.y);
vec3 transformed=vec3(iA.x+stL.x*iB.y+stL.y*iB.x,iA.y+iB.z*stL.y+iC.z*4.*stQ.y*(1.-stQ.y),iA.z-stL.x*iB.x+stL.y*iB.y);`, `
float stG=(1.-stQ.x*stQ.x)*smoothstep(0.,.16,stQ.y)*(1.-stQ.y)*(1.-stQ.y);diffuseColor=vec4(vec3(1.,.9,.7)*stG*stV.x*stNight*.42,1.);`];
})();
