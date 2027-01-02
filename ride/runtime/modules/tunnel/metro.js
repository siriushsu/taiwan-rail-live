// 捷運地下段：月台兩端的箱涵、端牆、圓隧道、機捷雙圓隧道，還有渡線與中央避車線的大箱涵。
// 軌道、道床仍由車包畫。這裡只畫洞壁和壁上的東西，車包在每 128 m 一塊的斷面排好後呼叫 build()。
// 樣子照營運列車的車頭影片（2026-12-31 逐格比對），看不清楚的不畫：
//   北捷 淺褐色平滑環片，兩側每環一根弧形支架；外側上下兩束電纜，靠對向那側一根粗管與低處一排倒 L 形托架，行車時洞內燈不亮
//   高捷 灰白環片、環縫明顯，靠對向那側上方一排小燈，電纜與支架在外側
//   機捷 台北－三重是雙圓潛盾，靠對向那側是整面中隔牆（捷運技術第 44 期：全長 1,584 m，自三重至北門站西側）
// 箱涵尾段長度在影片裡約 20～60 m，逐站的實際長度沒有公開資料，一律取 40 m。
(() => {
  const R = 2.8, CY = 1.8, FLOOR = -.3, TOP = 4.6, TAIL = 40, STUB = 24;
  const IN = 3.155, OUT = 2.652; // 站模月台端的開口：月台側、外牆側離股道中心
  const RING = { mrt: 1, krtc: 8 / 7, tymc: 8 / 7 }; // 一環的寬度，配合貼圖 8 m 一張
  const low1 = Math.asin((FLOOR - CY) / R), arc = Math.PI - 2 * low1, ARCS = 26;
  const on = (t) => t.style?.tunnel === 'shield' && /^(mrt-|krtc-K[RO]-|tymc-A-)/.test(t.id);
  const system = (t) => t.id.slice(0, t.id.indexOf('-'));
  const even = (v) => 2 * Math.round(v / 2);
  const wallX = (y) => Math.sqrt(Math.max(0, R * R - (y - CY) ** 2));

  // ---- 每一段站間先排好哪裡是箱涵、哪裡是圓洞 ----
  const plans = new WeakMap();
  function row(t, s) {
    const p = t.at(s), a = t.angle(s), r = { x: p.x, y: p.y, z: p.z, cs: Math.cos(a), sn: Math.sin(a), s };
    return r;
  }
  function stops(t) {
    return [t.style.from, t.style.to].map((e, i) => {
      const at = i ? t.length : 0, cap = e.cap + .15;
      return { e, a: 2 * (i ? Math.floor((at - cap) / 2) : -Math.ceil(cap / 2)), b: 2 * Math.ceil((at + cap) / 2) };
    });
  }
  function scan(t, from, to) {
    // 用替身跑一次共用洞的判斷，不動到正式場景的車擋與股道紀錄
    const ghost = Object.create(t), rows = [];
    for (let s = from; s <= to; s += 4) {
      if (t.kind(s) !== 2) continue;
      const r = row(t, s);
      r.next = t.style.neighbors(s, r);
      rows.push(r);
    }
    if (rows.length) globalThis.RideCrossovers?.draw(ghost, rows);
    return rows;
  }
  const level = (p, n) => Math.abs(n.y - p.y) < 1.6;
  function plan(t) {
    const key = [t.style.from.cap, t.style.to.cap, t.style.from.side, t.style.to.side].join();
    const old = plans.get(t);
    if (old?.key === key) return old;
    const first = -512, last = t.style.trackEnd + 128, st = stops(t), zones = [];
    const under = (s) => t.kind(s) === 2;
    const inside = (s) => st.some((q) => s > q.a && s < q.b);
    const halls = [];
    let run = null;
    // 台北車站往北門這段是明挖箱涵，四股在裡面收成兩股；過了北門站才是雙圓潛盾
    const airport = /^tymc-A-/.test(t.id) ? st.find((q) => q.e.spec?.code === 'A1') : null, dir = airport?.e === t.style.to ? -1 : 1;
    const wide = airport ? [airport.e.s + dir * 58, airport.e.s + dir * 440].sort((a, b) => a - b) : null;
    const dot = airport ? [airport.e.s + dir * 440, airport.e.s + dir * 2024].map(even).sort((a, b) => a - b) : null;
    for (const p of scan(t, first, last)) {
      let list = p.bore30?.full || [];
      if (wide && p.s >= wide[0] && p.s <= wide[1]) list = p.next.filter((n) => level(p, n) && Math.abs(n.delta) < 27).map((n) => n.delta).concat(list, 0);
      if (!list.length) { run = null; continue; }
      const cell = { s: p.s, lo: Math.min(0, ...list), hi: Math.max(0, ...list), main: p.next.filter((n) => level(p, n) && !n.crossing30 && Math.abs(n.delta) > 2.65).map((n) => n.delta) };
      if (run && p.s - run.at(-1).s <= 40) run.push(cell);
      else halls.push(run = [cell]);
    }
    for (const cells of halls) {
      let a = cells[0].s, b = cells.at(-1).s;
      if (b - a < 8) continue;
      const parts = [[a, b]];
      for (const q of st) for (const part of parts.splice(0)) {
        if (part[1] <= q.a || part[0] >= q.b) { parts.push(part); continue; }
        if (part[0] < q.a) parts.push([part[0], q.a]);
        if (part[1] > q.b) parts.push([q.b, part[1]]);
      }
      for (const [x, y] of parts) if (y - x >= 8) zones.push({ type: 'hall', a: x, b: y, cells });
    }
    for (const q of st) {
      if (!under(q.e.s)) continue;
      const side = q.e.side < 0 ? -1 : 1;
      for (const [edge, dir] of [[q.a, -1], [q.b, 1]]) {
        let far = edge + dir * TAIL;
        // 跟前面的大箱涵、下一站的箱涵或洞口離得近就連起來，中間不再夾一小段圓洞
        for (const z of zones) {
          const near = dir > 0 ? z.a : z.b;
          if ((near - edge) * dir >= 0 && (near - far) * dir < 40) far = near;
          else if (z.a <= edge && z.b >= edge && (dir > 0 ? z.b : -z.a) > dir * edge) far = edge;
        }
        const next = st.find((o) => o !== q && ((dir > 0 ? o.a : o.b) - edge) * dir >= 0);
        if (next) { const stop = dir > 0 ? next.a : next.b; if ((stop - far) * dir < TAIL + 40 && !zones.some((z) => z.type === 'hall' && z.a < Math.max(edge, stop) && z.b > Math.min(edge, stop))) far = stop; }
        if (far !== edge) zones.push({ type: 'tail', a: Math.min(edge, far), b: Math.max(edge, far), side, edge, dir, stop: q });
      }
    }
    // 離洞口最後 10 m 留給原本的圓形洞門
    for (const z of zones) {
      for (let s = z.a; s <= z.b; s += 2) if (!under(s + 1) || !under(s - 1)) {
        if (s - z.a < z.b - s) z.a = Math.max(z.a, s + 10); else z.b = Math.min(z.b, s - 10);
      }
    }
    zones.sort((x, y) => x.a - y.a);
    const list = zones.filter((z) => z.b - z.a >= 2);
    let turn = 0;
    for (let i = 1; i < 12; i++) {
      const s = t.length * i / 12;
      for (const n of t.style.neighbors(s, row(t, s))) if (Math.abs(n.delta) > 2.65 && Math.abs(n.delta) < 30) turn += Math.sign(n.delta);
    }
    // 上下行隧道之間的聯絡通道，約每 250 m 一處
    const doors = [], from = st[0].b, span = st[1].a - from, count = Math.round(span / 250);
    if (span > 420) for (let i = 1; i < count; i++) doors.push(even(from + span * i / count));
    const made = { key, st, list, dot, inside, under, doors, peer: turn > 0 ? 1 : -1 };
    made.at = (s) => {
      if (inside(s)) return { type: 'station', stop: st.find((q) => s > q.a && s < q.b) };
      const z = list.find((z) => z.type === 'hall' && s > z.a && s < z.b) || list.find((z) => s > z.a && s < z.b);
      if (z) return z;
      return dot && s > dot[0] && s < dot[1] ? { type: 'dot' } : { type: 'bore' };
    };
    plans.set(t, made);
    return made;
  }
  // 箱涵在這個里程的左右牆
  function walls(z, s) {
    if (z.type === 'station' || z.type === 'tail') {
      const side = z.side ?? (z.stop.e.side < 0 ? -1 : 1);
      return side > 0 ? [-OUT, IN] : [-IN, OUT];
    }
    const c = z.cells;
    let i = c.findIndex((p) => p.s >= s);
    if (i < 0) i = c.length - 1;
    const q = c[i], p = c[Math.max(0, i - 1)], u = q.s > p.s ? Math.max(0, Math.min(1, (s - p.s) / (q.s - p.s))) : 1;
    const lo = p.lo + (q.lo - p.lo) * u, hi = p.hi + (q.hi - p.hi) * u;
    return [Math.min(-OUT, lo - 2.9), Math.max(OUT, hi + 2.9)];
  }
  const boxy = (z) => z.type === 'station' || z.type === 'tail' || z.type === 'hall';
  function others(z, s) {
    const c = z.cells?.reduce((a, b) => Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a);
    const list = [];
    for (const d of c?.main || []) if (d > c.lo - .6 && d < c.hi + .6 && !list.some((v) => Math.abs(v - d) < 1.5)) list.push(d);
    return list;
  }

  // ---- 貼圖：上面四分之三是環片，下面四分之一是箱涵的混凝土 ----
  const sheets = new Map();
  function noise(seed) { return () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296; }
  function sheet(kind) {
    if (sheets.has(kind)) return sheets.get(kind);
    const W = 1024, H = 768, c = document.createElement('canvas');
    c.width = W; c.height = 1024;
    const g = c.getContext('2d'), r = noise(kind.length * 977 + 31);
    const rect = (col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const tone = { mrt: ['#6b6152', '#94866f', '#a39580', '#998b76'], krtc: ['#77797a', '#a3a6a6', '#b2b5b4', '#a6a9a9'], tymc: ['#73736f', '#9d9d98', '#adada7', '#a1a19c'] }[kind];
    const shade = g.createLinearGradient(0, 0, 0, H);
    [[0, 0], [.13, 1], [.3, 2], [.5, 3], [.7, 2], [.87, 1], [1, 0]].forEach(([at, i]) => shade.addColorStop(at, tone[i]));
    rect(shade, 0, 0, W, H);
    const count = kind === 'mrt' ? 8 : 7, w = W / count, firm = kind === 'mrt' ? .5 : 1;
    for (let i = 0; i < count; i++) {
      const x = i * w;
      rect(r() > .5 ? `rgba(255,248,232,${.05 * r()})` : `rgba(20,16,10,${.1 * r()})`, x, 0, w, H);
      // 環片接縫每環錯開
      for (let k = 0; k < 6; k++) {
        const y = (k * H / 6 + (i % 2 ? H / 12 : 0) + 34) % H;
        rect(`rgba(18,17,15,${.42 * firm})`, x, y, w, 2);
        rect(`rgba(255,250,240,${.16 * firm})`, x, y + 2, w, 1);
        if (kind !== 'mrt') for (const px of [.2, .8]) { rect('rgba(16,17,18,.5)', x + w * px - 5, y + 7, 10, 5); rect('rgba(255,255,255,.18)', x + w * px - 5, y + 12, 10, 1); }
        g.fillStyle = `rgba(20,18,15,${.35 * firm})`; g.beginPath(); g.arc(x + w / 2, y + H / 12, 2.6, 0, 7); g.fill();
      }
    }
    // 沿著環片往下流的水痕
    for (let i = 0; i < 260; i++) {
      const x = r() * W, half = r() < .5, len = 40 + r() ** 2 * 230, y = half ? H * (.32 - r() * .2) - len : H * (.68 + r() * .2), a = .035 + r() * .06;
      const s = g.createLinearGradient(0, y, 0, y + len);
      const col = r() < .72 ? '38,30,20' : '226,218,200';
      s.addColorStop(half ? 1 : 0, `rgba(${col},${a})`); s.addColorStop(half ? 0 : 1, `rgba(${col},0)`);
      rect(s, x, y, 2 + r() * 13, len);
    }
    for (let i = 0; i < count; i++) {
      const x = i * w;
      rect(`rgba(16,14,12,${kind === 'mrt' ? .44 : .72})`, x, 0, kind === 'mrt' ? 2 : 3, H);
      rect(`rgba(255,248,235,${kind === 'mrt' ? .26 : .34})`, x + 3, 0, 2, H);
    }
    // 混凝土：模板縫、螺桿孔、水痕
    const y0 = H, h = 256;
    const con = g.createLinearGradient(0, y0, 0, y0 + h);
    [[0, '#8f8b82'], [.35, '#a09c93'], [.75, '#948f86'], [1, '#6d6860']].forEach(([a, v]) => con.addColorStop(a, v));
    rect(con, 0, y0, W, h);
    for (let i = 0; i < 90; i++) {
      const x = r() * W, len = 50 + r() * 190, s = g.createLinearGradient(0, y0, 0, y0 + len);
      s.addColorStop(0, `rgba(40,34,26,${.05 + r() * .1})`); s.addColorStop(1, 'rgba(40,34,26,0)');
      rect(s, x, y0, 2 + r() * 16, len);
    }
    for (let i = 0; i < 4; i++) {
      const x = i * 256;
      rect(r() > .5 ? 'rgba(255,250,240,.035)' : 'rgba(20,16,10,.05)', x, y0, 256, h);
      rect('rgba(24,22,19,.42)', x, y0, 2, h); rect('rgba(255,250,240,.2)', x + 2, y0, 1, h);
      for (const px of [52, 204]) for (const py of [44, 128, 212]) { g.fillStyle = 'rgba(28,26,22,.5)'; g.beginPath(); g.arc(x + px, y0 + py, 2.4, 0, 7); g.fill(); }
    }
    for (const y of [86, 170]) { rect('rgba(24,22,19,.34)', 0, y0 + y, W, 2); rect('rgba(255,250,240,.14)', 0, y0 + y + 2, W, 1); }
    const px = g.getImageData(0, 0, W, 1024), d = px.data;
    for (let i = 0; i < d.length; i += 4) { const n = (r() + r() - 1) * 9; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(px, 0, 0);
    sheets.set(kind, c);
    return c;
  }
  // 隧道裡的光來自車頭燈：近處亮、遠處暗。洞壁不吃場景燈光，照離鏡頭的距離算
  function skin(T, m, kind) {
    if (m.userData.bore) return;
    m.userData.bore = kind;
    const old = m.map, map = new T.CanvasTexture(sheet(kind));
    map.colorSpace = T.SRGBColorSpace; map.wrapS = T.RepeatWrapping; map.anisotropy = old?.anisotropy ?? 8;
    map.repeat.x = .96; // 車包的橫向貼圖座標是 里程／7.68，乘上去剛好 8 m 一張
    m.map = map;
    const before = m.onBeforeCompile;
    m.onBeforeCompile = function (sh, r) {
      before?.call(this, sh, r);
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      #ifdef USE_FOG
        diffuseColor.rgb*=.3+.62*exp(-vFogDepth*vFogDepth*.0011);
      #endif`);
    };
    m.customProgramCacheKey = () => 'bore' + kind;
    m.needsUpdate = true;
  }

  // ---- 弧形支架：一環一根，整塊用同一份形狀 ----
  const frames = new WeakMap();
  function bars(T, scene, kind, flat, peer) {
    let kept = frames.get(scene);
    if (!kept) frames.set(scene, kept = {});
    const name = kind + flat + peer;
    if (kept[name]) return kept[name];
    const pos = [], col = [], idx = [], c = new T.Color();
    const quad = (a, b, d, e, color) => { const i = pos.length / 3; pos.push(...a, ...b, ...d, ...e); c.set(color); for (let k = 0; k < 4; k++) col.push(c.r, c.g, c.b); idx.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); };
    const tint = kind === 'mrt' ? '#8f8778' : '#94989a', dim = kind === 'mrt' ? '#756d60' : '#787c7e';
    for (const side of kind === 'mrt' ? [-1, 1] : [-peer]) {
      const a = Math.asin((.12 - CY) / R), b = Math.asin((3.3 - CY) / R), n = flat ? 4 : 7, D = .06, w = .026;
      const at = (i, r, z) => { const v = a + (b - a) * i / n; return [side * r * Math.cos(v), CY + r * Math.sin(v), z]; };
      for (let i = 0; i < n; i++) {
        quad(at(i, R - D, -w), at(i + 1, R - D, -w), at(i, R - D, w), at(i + 1, R - D, w), tint);
        for (const z of [-w, w]) quad(at(i, R, z), at(i + 1, R, z), at(i, R - D, z), at(i + 1, R - D, z), dim);
      }
      for (const i of [0, n]) quad(at(i, R, -w), at(i, R - D, -w), at(i, R, w), at(i, R - D, w), dim);
      if (kind !== 'mrt' || side !== peer) continue;
      // 粗管下面那排倒 L 形托架
      const box = (x0, x1, y0, y1, z) => {
        [x0, x1] = [x0 * side, x1 * side];
        quad([x0, y0, -z], [x0, y1, -z], [x0, y0, z], [x0, y1, z], '#bdbbb1');
        quad([x0, y1, -z], [x1, y1, -z], [x0, y1, z], [x1, y1, z], '#cbc9bf');
        for (const k of [-z, z]) quad([x0, y0, k], [x0, y1, k], [x1, y0, k], [x1, y1, k], '#a4a298');
      };
      const wall = wallX(.6);
      box(wall - .3, wall - .24, .3, .66, .045); box(wall - .24, wall + .02, .6, .66, .045);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return kept[name] = { g, m: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }) };
  }

  // ---- 一塊 128 m ----
  /** pens：tube 洞壁、side 平面設備、box 方塊、lamp 發光的東西；skin 是洞壁的材質 */
  function build(T, t, rows, group, pens) {
    if (!on(t) || rows.length < 2) return false;
    const P = plan(t), kind = system(t), ring = RING[kind], { tube, side: flat, box, lamp } = pens, low = !!t.style.low;
    skin(T, pens.skin, kind);
    const posts = [], V = (y) => 1536 - 384 * (Math.max(0, Math.min(1, (y - FLOOR) / (TOP - FLOOR))) * .97 + .015);
    // 出站後共用洞以外看不到對向軌；圓洞旁那一股只留端牆孔裡看得到的一小段
    for (const p of rows) {
      delete p.bore30;
      const s = p.s, z = P.at(s + 1), y = P.at(s - 1);
      if (!P.under(s + 1) || z.type === 'station') continue;
      p.bored = true;
      const stub = z.type === 'bore' || z.type === 'dot' ? P.list.some((h) => h.type === 'hall' && (Math.abs(s - h.b) < STUB || Math.abs(h.a - s) <= STUB)) : false;
      const [lo, hi] = z.type === 'hall' ? walls(z, s) : [0, 0];
      for (const n of p.next) {
        if (z.type === 'hall') { if (level(p, n) && n.delta > lo && n.delta < hi && Math.abs(n.delta) > 2.65) n.link30 = true; }
      }
      // 圓洞、站尾箱涵裡看不到別股，留著會把導電軌當成岔道斷開
      if (z.type !== 'hall' && !t.ramp29) p.next = p.next.filter((n) => stub && Math.abs(n.delta) > 4.75);
    }
    const boxed = (pair, a, b, col) => tube.span(pair, a, b, col);
    const strip = (pair, a, b, col) => flat.span(pair, a, b, col);
    const pipe = (pair, x, y, r, j, col, top) => { // 朝車的一面、上緣
      strip(pair, [x, y - r], [x, y + r], col);
      strip(pair, [x, y + r], [x + j * r * 1.6, y + r * 1.3], top);
    };
    const glow = (s) => { // 站端的光照進洞口幾十公尺
      let d = Infinity;
      for (const q of P.st) if (P.under(q.e.s)) d = Math.min(d, Math.abs(s - q.a), Math.abs(s - q.b));
      return 1 + .3 * Math.exp(-d / 26);
    };
    const tint = (v) => { const k = Math.max(0, Math.min(255, Math.round(255 * v))).toString(16).padStart(2, '0'); return '#' + k + k + k; };

    for (let i = 1; i < rows.length; i++) {
      const p = rows[i - 1], q = rows[i], s = p.s, mid = s + 1, pair = [p, q];
      if (!P.under(mid)) continue;
      const z = P.at(mid), ang = Math.atan2(p.sn, p.cs), light = glow(mid);
      const add = (x, y, dz, w, h, d, col, rz = 0) => box.add(p, ang, x, y, dz, w, h, d, col, rz);
      const prev = P.under(s - 1) ? P.at(s - 1) : null;
      if (prev && (prev !== z && !(prev.type === z.type && !boxy(z)))) face(p, ang, prev, z, s, light);
      if (z.type === 'station') continue;
      if (boxy(z)) {
        const A = walls(z, s + .01), B = walls(z, q.s - .01), tone = .78 * light;
        for (const k of [0, 1]) tube.span(pair, [A[k], FLOOR, V(FLOOR)], [A[k], TOP, V(TOP)], tint(tone), [B[k], B[k], V(FLOOR), V(TOP)]);
        tube.span(pair, [A[0], TOP, 1190], [A[1], TOP, 1190 + Math.min(300, (A[1] - A[0]) * 40)], tint(tone * .62), [B[0], B[1], 1190, 1190 + Math.min(300, (B[1] - B[0]) * 40)]);
        flat.span(pair, [A[0], FLOOR], [A[1], FLOOR], '#5d5b56', [B[0], B[1]]);
        if (z.type === 'tail') tail(p, q, pair, z, A, add, ang);
        else hall(p, pair, z, A, B, add);
        continue;
      }
      // 圓洞。雙圓段靠對向那側換成中隔牆
      const dot = z.type === 'dot', facing = P.peer, cut = dot ? 2.2 : 9;
      for (let k = 0; k < ARCS; k++) {
        const a = low1 + arc * k / ARCS, b = low1 + arc * (k + 1) / ARCS;
        let [x0, y0, x1, y1] = [R * Math.cos(a), CY + R * Math.sin(a), R * Math.cos(b), CY + R * Math.sin(b)];
        if (dot && x0 * facing > cut && x1 * facing > cut) continue;
        if (dot) { x0 = facing * Math.min(cut, x0 * facing); x1 = facing * Math.min(cut, x1 * facing); }
        const up = Math.sin((a + b) / 2), tone = (.97 - .16 * Math.max(0, up) - .2 * Math.max(0, -up)) * light;
        tube.span(pair, [x0, y0, 1152 * k / ARCS], [x1, y1, 1152 * (k + 1) / ARCS], tint(Math.min(1, tone)));
      }
      if (dot) {
        const x = facing * cut, y = CY + Math.sqrt(R * R - cut * cut);
        tube.span(pair, [x, FLOOR, V(FLOOR)], [x, 2.55, V(3)], tint(.95 * light > 1 ? 1 : .95 * light));
        tube.span(pair, [x, 2.55, V(3)], [x, y + .06, V(TOP)], tint(.5)); // 上緣一條深色
      }
      bore(p, pair, s, add, ang, dot ? facing : 0);
      for (let u = 0; u < 2 / ring; u++) { // 環縫跟貼圖同一個起點
        const at = Math.ceil(s / ring - 1e-6 + u) * ring;
        if (at < q.s - 1e-6 && (!low || Math.round(at / ring) % 2 === 0) && !P.doors.some((d) => Math.abs(at + ring / 2 - d) < 1.1)) posts.push([p, ang, at + ring / 2 - s]);
      }
    }
    if (posts.length) {
      const f = bars(T, group.parent || group, kind, low, P.peer), m = new T.InstancedMesh(f.g, f.m, posts.length), M = new T.Matrix4(), N = new T.Matrix4(), white = new T.Color('#ffffff');
      posts.forEach(([p, a, dz], i) => {
        M.makeRotationY(a).setPosition(p.x, p.y, p.z).multiply(N.makeTranslation(0, 0, -dz));
        m.setMatrixAt(i, M); m.setColorAt(i, white);
      });
      m.name = 'tunnelBars'; m.receiveShadow = false; group.add(m);
      // 霧裡 220 m 外看不到，遠處的整塊先不畫
      if (!low && group.parent) {
        const c = rows[rows.length >> 1];
        m.userData.near = (e) => Math.hypot(e[12] - c.x, e[14] - c.z) < 290;
        watch(group.parent);
      }
    }
    return rows.bored = true;

    // 兩種斷面交接的那面牆
    function face(p, ang, from, to, s, light) {
      const A = boxy(from) ? walls(from, s) : null, B = boxy(to) ? walls(to, s) : null;
      const tone = tint(Math.min(1, .7 * light));
      // 用同一點的假斷面橫著鋪，貼圖才不會拉成一條
      const panel = (x0, y0, x1, y1, e0, e1 = e0) => tube.span([{ ...p, s: s + x0 }, { ...p, s: s + e0 }], [x0, y0, V(y0)], [x1, y1, V(y1)], tone, [e0, e1, V(y0), V(y1)]);
      if (!A && !B) { // 圓洞接雙圓：只差中隔牆，補上牆的端面
        for (let k = 0; k < ARCS; k++) {
          const a = low1 + arc * k / ARCS, b = low1 + arc * (k + 1) / ARCS, x0 = P.peer * R * Math.cos(a), x1 = P.peer * R * Math.cos(b), cut = P.peer * 2.2;
          if (Math.max(x0 * P.peer, x1 * P.peer) > 2.2) panel(P.peer * Math.max(2.2, x0 * P.peer), CY + R * Math.sin(a), P.peer * Math.max(2.2, x1 * P.peer), CY + R * Math.sin(b), cut);
        }
        return;
      }
      if (A && B) {
        const [l0, l1] = [A[0], B[0]].sort((a, b) => a - b), [h0, h1] = [A[1], B[1]].sort((a, b) => a - b);
        if (l1 - l0 > .02) panel(l0, FLOOR, l0, TOP, l1);
        if (h1 - h0 > .02) panel(h0, FLOOR, h0, TOP, h1);
        return;
      }
      const [lo, hi] = A || B, z = A ? from : to, out = A ? 1 : -1; // out：圓洞在里程增加的方向
      const round = A ? to : from;
      const holes = [0, ...others(z, s)].sort((a, b) => a - b);
      holes.forEach((d, i) => {
        const left = i ? (holes[i - 1] + d) / 2 : lo, right = i < holes.length - 1 ? (d + holes[i + 1]) / 2 : hi;
        // 雙圓洞朝中隔牆那側是直的，兩股各退 2.2 m，中間就是隔牆的厚度
        const flatSide = round.type === 'dot' ? (d ? -Math.sign(d) : P.peer) : 0, edge = d + flatSide * 2.2;
        for (let k = 0; k < ARCS; k++) {
          const a = low1 + arc * k / ARCS, b = low1 + arc * (k + 1) / ARCS, x0 = d + R * Math.cos(a), x1 = d + R * Math.cos(b), y0 = CY + R * Math.sin(a), y1 = CY + R * Math.sin(b);
          const mid = Math.cos((a + b) / 2), wall = mid > 0 ? right : left, stop = mid * flatSide > 0 ? edge : wall, at = (x) => mid > 0 ? Math.min(x, stop) : Math.max(x, stop);
          panel(at(x0), y0, at(x1), y1, wall);
          // 洞口一圈淺色環框
          const cx = d + (R + .14) * Math.cos((a + b) / 2);
          if ((cx - left) * (right - cx) > 0 && (edge - cx) * flatSide >= 0) box.add(p, ang, cx, CY + (R + .14) * Math.sin((a + b) / 2), out * .06, .28, (R + .3) * arc / ARCS, .16, '#7e8386', (a + b) / 2);
        }
        // 圓頂以上到箱涵頂
        if (CY + R < TOP) panel(left, CY + R, left, TOP, right);
        if (!d) return;
        // 對向股的洞只做一小段，底端塗黑；Y 形岔的另一支會越離越遠，洞跟著它走
        const line = [], fork = (v) => globalThis.RideCrossovers?.forkAt?.(t, v), bend = Math.abs(fork(s) - d) < .6;
        for (let k = 0; k <= STUB; k += 4) { const r = row(t, s + out * k); r.off = bend ? (fork(r.s) ?? d) - d : 0; line.push(r); }
        for (let k = 0; k < ARCS; k++) {
          const a = low1 + arc * k / ARCS, b = low1 + arc * (k + 1) / ARCS, x0 = d + R * Math.cos(a), x1 = d + R * Math.cos(b), y0 = CY + R * Math.sin(a), y1 = CY + R * Math.sin(b);
          if (flatSide ? (x0 - edge) * flatSide > 0 && (x1 - edge) * flatSide > 0 : Math.hypot(x0, y0 - CY) < R && Math.hypot(x1, y1 - CY) < R) continue; // 隔牆後面、跟本股的洞疊到的部分
          for (let j = 1; j < line.length; j++) {
            const [u, v] = [line[j - 1].off, line[j].off], a = 1152 * k / ARCS, b = 1152 * (k + 1) / ARCS;
            tube.span([line[j - 1], line[j]], [x0 + u, y0, a], [x1 + u, y1, b], tint(.62 * (1 - j / line.length) + .05), [x0 + v, x1 + v, a, b]);
          }
          const end = line.at(-1);
          tube.span([end, end], [x0 + end.off, y0, 400], [x1 + end.off, y1, 400], '#07080a', [d + end.off, d + end.off]);
        }
        if (flatSide) for (let j = 1; j < line.length; j++) tube.span([line[j - 1], line[j]], [edge, FLOOR, V(FLOOR)], [edge, CY + 1.8, V(3.6)], tint(.6 * (1 - j / line.length) + .05));
      });
    }
    // 月台端過後的一小段箱涵
    function tail(p, q, pair, z, W, add, ang) {
      const j = z.side, d = Math.abs(p.s + 1 - z.edge), away = Math.round(d - 1), x = j > 0 ? W[1] : W[0], o = j > 0 ? W[0] : W[1];
      const bare = -j;
      // 沒有月台的那面牆：成排黑電纜，頂上一條電纜梯架
      for (const y of [1.1, 1.26, 1.42, 1.74, 1.9, 2.18]) pipe(pair, o + j * .16, y, .038, bare, '#1d1e20', '#3a3c3e');
      strip(pair, [o + j * .2, TOP - .42], [o + j * .78, TOP - .42], '#7d8082');
      for (const v of [.2, .78]) strip(pair, [o + j * v, TOP - .46], [o + j * v, TOP - .34], '#8f9294');
      for (const dz of low ? [0] : [0, -1]) add(o + j * .055, 1.62, dz, .11, 1.36, .05, '#a3a29b');
      if (away % 4 === 0) { add(o + j * .49, TOP - .21, 0, .04, .42, .04, '#75797b'); }
      if (kind === 'krtc') { // 兩側低處的線槽
        for (const v of [-1, 1]) { const w = v > 0 ? W[1] : W[0]; strip(pair, [w - v * .42, FLOOR], [w - v * .42, .08], '#8b8d8c'); strip(pair, [w - v * .42, .08], [w, .08], '#a5a7a5'); }
      }
      if (kind !== 'mrt') return;
      // 月台側的檢修走道和銀色細欄杆，跟月台面同高
      const e = j * 1.93, r = j * 2;
      strip(pair, [e, FLOOR], [e, 1.02], '#5b5e60'); strip(pair, [e, 1.02], [x, 1.02], '#6c7073');
      strip(pair, [e, .96], [e, 1.02], '#a9a69d');
      add(r, 1.55, 0, .042, 1.06, .042, '#b9bec1');
      for (const y of [2.06, 1.55]) { strip(pair, [r - j * .024, y - .022], [r - j * .024, y + .022], '#c3c8ca'); strip(pair, [r - j * .024, y + .022], [r + j * .024, y + .022], '#dfe3e4'); }
      if (low) return;
      if (away % 10 === 4) add(x - j * .17, 2.05, 0, .34, .95, .62, '#8d9391'); // 設備箱
      if (away === 12) { add(x - j * .13, 1.95, .6, .26, .8, .6, '#a5342b'); add(x - j * .27, 2.02, .6, .02, .34, .4, '#d9d2c4'); } // 消防設備
      if (away % 16 === 8) { add(x - j * .04, 3.02, 0, .08, .24, .6, '#1f5d52'); lamp.add(p, ang, x - j * .085, 3.02, 0, .02, .18, .52, '#5fd8b4'); } // 逃生方向燈
      if (away === 4 || away === 20) { add(x - j * .1, 3.62, 0, .2, .12, 1.3, '#a9adad'); lamp.add(p, ang, x - j * .14, 3.55, 0, .16, .04, 1.2, '#eef1ea'); }
    }
    // 渡線、中央避車線：兩股以上共用的箱涵，股間立柱、頂上橫梁
    function hall(p, pair, z, A, B, add) {
      for (const [k, v] of [[0, -1], [1, 1]]) for (const y of [1.4, 1.62, 1.84, 2.2]) {
        const a = A[k] - v * .14, b = B[k] - v * .14;
        flat.span(pair, [a, y - .036], [a, y + .036], '#1d1e20', [b, b]);
      }
      if (Math.round(p.s) % 6 || p.s - z.a < 4 || z.b - p.s < 4) return;
      add((A[0] + A[1]) / 2, TOP - .16, 0, A[1] - A[0], .4, .5, '#5b5f62');
      const all = [0, ...p.next.filter((n) => level(p, n) && n.delta > A[0] && n.delta < A[1]).map((n) => n.delta)].sort((a, b) => a - b);
      for (let i = 1; i < all.length; i++) if (all[i] - all[i - 1] > 4.5) {
        // 兩股之間夠寬才立柱；離兩邊的車都要有 2 m 以上
        const gap = all[i] - all[i - 1], spots = gap > 11 ? [all[i - 1] + 2.55, all[i] - 2.55] : [(all[i] + all[i - 1]) / 2];
        for (const x of spots) { add(x, (TOP + FLOOR) / 2, 0, .5, TOP - FLOOR, .72, '#6b7073'); add(x, .5, 0, .53, 1.1, .75, '#5c6063'); }
      }
    }
    // 圓洞壁上的管線
    function bore(p, pair, s, add, ang, wall) {
      const peer = P.peer, near = (y, gap) => wallX(y) - gap, line = (v, y, gap, r, col, top) => pipe(pair, v * near(y, gap), y, r, v, col, top);
      const door = P.doors.find((d) => d === Math.round(s) || d === Math.round(s) + 2);
      if (kind === 'mrt') {
        for (const y of [1.02, 1.15, 1.28, 1.46, 2.02, 2.15, 2.3]) line(-peer, y, .125, .034, '#1b1c1e', '#3d3d3b');
        if (door === undefined) { line(peer, .82, .24, .075, '#232426', '#4c4b48'); line(peer, 1.86, .115, .03, '#1b1c1e', '#3a3a39'); }
        else add(peer * near(.82, .14), .82, door === Math.round(s) ? -1.94 : 0, .34, .24, .1, '#8a867d'); // 粗管在門邊鑽進牆裡
      } else for (const y of kind === 'tymc' ? [1.3, 1.75, 2.2] : [1.05, 1.22, 1.5, 1.68, 2.1]) line(-peer, y, .125, .038, '#1c1d1f', '#424547');
      if (kind === 'krtc' && Math.round(s) % 10 === 4) { const y = 3.25, x = peer * near(y, .12); add(x, y, 0, .18, .12, .5, '#8d9192'); lamp.add(p, ang, x - peer * .07, y - .05, 0, .06, .06, .4, '#f3efdf'); }
      if (kind === 'mrt' && !low && !t.style.rubber && Math.round(s) % 60 === 28) add(0, -.19, 0, .32, .08, .5, '#a07f2c'); // 軌道中央的感應器
      if (door !== Math.round(s)) return;
      const x = wall ? wall * 2.2 : peer * near(1.1, -.02), v = -Math.sign(x); // 雙圓段的門開在中隔牆上
      add(x + v * .1, .98, 0, .2, 2.5, 1.7, '#7d7a72'); add(x + v * .21, .9, 0, .05, 2.1, 1.1, '#5d6a67');
      add(x + v * .25, .95, .38, .04, .06, .2, '#c9ccc8');
      add(x + v * .12, 2.42, 0, .14, .26, .62, '#1f5d52'); lamp.add(p, ang, x + v * .2, 2.42, 0, .02, .19, .54, '#5fd8b4');
    }
  }
  // 每二十格看一次哪幾塊的支架離鏡頭夠近
  const watched = new WeakSet();
  function watch(scene) {
    if (watched.has(scene)) return;
    watched.add(scene);
    const prev = scene.onBeforeRender;
    let n = 0;
    scene.onBeforeRender = function (r, sc, camera, ...a) {
      if (n++ % 20 === 0) for (const o of scene.children) if (o.name === 'section') for (const m of o.children) if (m.userData.near) m.visible = m.userData.near(camera.matrixWorld.elements);
      return prev.call(this, r, sc, camera, ...a);
    };
  }
  globalThis.RideBore = { on, build, plan, walls };
})();
