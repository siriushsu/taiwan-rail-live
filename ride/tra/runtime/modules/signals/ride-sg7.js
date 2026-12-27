// 台鐵號誌機：進站、出發、閉塞三種，加上道岔旁的轉轍器。
// 位置照線形推算（示意）：進站號誌機在最外側道岔之外，出發號誌機在月台前端之外，雙線站間每 1.3 公里左右一架閉塞號誌機，隧道內不設。
// 燈號照列車位置推算：前方區間有車＝險阻，下一架是險阻＝注意，其餘平安。列車位置與地圖同源（meet90.convoy），本車通過後自己也會變險阻。
// 沒有道岔的招呼站不設進站、出發號誌機。出錯就整組拆掉，畫面回到原來的樣子。
(() => {
  "use strict";
  const S = { v: 1, on: true, error: null, forced: [], job: null }, STEP = 10, SPAN = 1300, POLE = 50;
  const LOW = window.rideQuality?.loaded === "light";
  const RED = [1, .1, .05], AMBER = [1, .56, .04], GREEN = [.1, 1, .5], DARK = [0, 0, 0];
  let T = null, halo = null;
  const dead = new WeakSet(), known = new WeakSet();

  // ───────────────────────── 擺在哪裡 ─────────────────────────
  // 本線以外看得到的 1067 軌距股道：[橫距, 股道]，右側為正
  function rails(t, s) {
    const q = t.style.crossSection(s), out = [];
    for (const n of t.style.neighbors(s, q) || []) if (Math.abs(n.y - q.y) < 1.5 && (n.type?.gauge ?? 1067) === 1067) out.push([n.delta, n.path]);
    for (const n of t.yardRails1221?.(s, q) || []) out.push([n.delta, n.path]);
    return out;
  }
  // 併進本線的地方就是道岔：某條股道的頭或尾，而且那裡離本線不到一個軌距多一點
  function points(t, from, to) {
    const out = []; let was = new Map();
    for (let s = from; s <= to; s += STEP) {
      const now = new Map(); for (const [d, id] of rails(t, s)) if (!now.has(id) || Math.abs(d) < Math.abs(now.get(id))) now.set(id, d);
      if (s > from) {
        for (const [id, d] of now) if (!was.has(id) && Math.abs(d) < 2.4) out.push({ s, side: Math.sign(d) || 1, way: 1 });
        for (const [id, d] of was) if (!now.has(id) && Math.abs(d) < 2.4) out.push({ s: s - STEP, side: Math.sign(d) || 1, way: -1 });
      }
      was = now;
    }
    return out.filter((p, i) => !out.slice(0, i).some(o => Math.abs(o.s - p.s) < 25));
  }
  // 本線上沒有道岔，但旁邊兩股靠到不足 2.4 公尺（只有道岔才會這麼近）、或有股道橫越本線：這一頭一樣是站場，要有進站、出發號誌機
  function busy(t, from, to) {
    let was = new Map();
    for (let s = from; s <= to; s += STEP / 2) {
      const now = new Map(rails(t, s).filter(([d]) => Math.abs(d) < 9).map(([d, id]) => [id, d])), D = [...now.values()].filter(d => Math.abs(d) > 2.8).sort((a, b) => a - b);
      if (D.some((d, i) => i && d - D[i - 1] > .5 && d - D[i - 1] < 2.4)) return true;
      for (const [id, d] of now) if (was.has(id) && d * was.get(id) < 0 && Math.abs(d - was.get(id)) < 2) return true;
      was = now;
    }
    return false;
  }
  // 電桿每 50 公尺一根，號誌機一律立在兩根中間；dir 是往哪個方向挪
  function between(t, s, dir) { const p = t.phase23 || 0, k = (s + p - POLE / 2) / POLE; return (dir > 0 ? Math.ceil(k) : Math.floor(k)) * POLE + POLE / 2 - p; }
  function outside(t, s, dir) { for (let i = 0; i < 7; i++, s += dir * POLE) if (t.kind(s) !== 2 && t.kind(s + 12) !== 2 && t.kind(s - 12) !== 2) return s; return null; }

  // 本車在前後兩站停妥時車頭的里程；長編組會超出畫出來的月台，出發號誌機要在它前面
  const halts = t => [t.clock(0).s, t.clock(t.duration).s];
  function layout(t) {
    const [stopA, stopB] = halts(t);
    const L = t.length, end = t.style.trackEnd - 30, A = t.style.from, B = t.style.to, near = points(t, -130, Math.min(L / 2, 1000)), far = points(t, Math.max(L / 2, L - 1100), Math.min(end, L + 900));
    const out1 = near.filter(p => p.s > 0), in2 = far.filter(p => p.s < L), out2 = far.filter(p => p.s >= L), yard1 = near.length > 0 || busy(t, -130, Math.min(L / 2, 1000)), yard2 = far.length > 0 || busy(t, Math.max(L / 2, L - 1100), Math.min(end, L + 900));
    let twin = 0, all = 0; for (let s = L * .25; s <= L * .75; s += 100) { all++; const r = rails(t, s).map(v => v[0]).filter(d => d > 2.8 && d < 9); if (r.length || t.kind(s) === 2 && rails(t, s).length) twin++; }
    const double = twin / Math.max(1, all) > .5, list = [];
    const add = (s, kind, way, dir) => { s = between(t, s, dir); s = outside(t, s, dir); if (s != null && s > -120 && s < end && !list.some(x => x.way === way && Math.abs(x.s - s) < 160)) list.push({ s, kind, way }); };
    const front = e => e.front ?? e.cap ?? 60, back = e => e.back ?? e.cap ?? 60;
    // 本車方向
    if (yard1) add(Math.max(front(A) + 8, stopA + 12), "start", 1, 1);
    // 盡頭式股道只進站，不在車擋外再立出發號誌、月台端也不顯示往前開車的燈。
    if (yard2) {
      add((in2.length ? in2[0].s : L - back(B) - 150) - 45, "home", 1, -1);
      if (t.terminalEnd1221 == null) add(Math.max(L + front(B) + 8, stopB + 12), "start", 1, 1);
    }
    // 對向：掛在對向那一股的左側，從本車這邊看到的是背面
    if (yard2) add(L - back(B) - 8, "start", -1, -1);
    if (yard1) add((out1.length ? out1.at(-1).s : front(A) + 150) + 45, "home", -1, 1);
    if (double) for (const way of [1, -1]) {
      const own = list.filter(x => x.way === way).map(x => x.s), a = Math.max(0, ...own.filter(s => s < L / 2)), b = Math.min(L, ...own.filter(s => s > L / 2)), n = Math.max(1, Math.round((b - a) / SPAN));
      for (let i = 1; i < n; i++) add(a + (b - a) * i / n, "block", way, way);
    }
    // 兩股靠得太近、柱子沒地方立的，往站外挪一到三根電桿的距離
    for (const x of list) { seat(t, x, double); const dir = x.kind === "home" ? -x.way : x.way; for (let i = 0, s = x.s; i < 3 && x.J == null; i++) { s = outside(t, s + dir * POLE, dir); if (s == null || s <= -120 || s >= end || list.some(y => y !== x && y.way === x.way && Math.abs(y.s - s) < 160)) break; const y = { ...x, s }; seat(t, y, double); if (y.J != null) Object.assign(x, y); } }
    list.sort((x, y) => x.s - y.s);
    for (const [i, e] of [A, B].entries()) if (e?.side && t.kind(e.s) !== 2) {
      if (i && t.terminalEnd1221 != null) continue;
      // 岔道會把月台末端擠窄。車包已經量過鋪面最窄處，連燈座和後緣護欄一起留出空間。
      const depth = Math.min(1.35, (t.stations25?.[i]?.narrow ?? e.w) - .32);
      list.push({ s: e.s + front(e) - 1.2, kind: "go", way: 1, J: e.side * (e.d + depth), track: 0, deck: e.h, lamp: e.h + 2.55, at: e });
    }
    return { list: list.filter(x => x.J != null), double, turnouts: [...near, ...far].filter(p => t.kind(p.s) !== 2) };
  }
  // 立在哪一側：行進方向的左邊優先，左邊有別股就改右邊，兩邊都有就用兩股之間的矮柱
  function seat(t, x, double) {
    const r = rails(t, x.s).map(v => v[0]), e = [t.style.from, t.style.to].find(e => e?.side && x.s > e.s - (e.back ?? e.cap) - 3 && x.s < e.s + (e.front ?? e.cap) + 3);
    const mine = x.way > 0 || !double ? 0 : r.filter(d => d > 2.8 && d < 9).sort((a, b) => a - b)[0]; if (mine === undefined) return;
    x.track = mine;
    const tracks = [0, ...r], free = (J, gap) => tracks.every(d => Math.abs(d - J) >= gap) && !(e && J * e.side > 0);
    for (const J of [mine - x.way * 2.6, mine + x.way * 2.6]) if (free(J, 2.15)) {
      // 高架橋面只有半寬 2.28 公尺，半寬 .25 的基座要收進橋上。
      // 道岔剛分出來時從靠基座的那一股算。
      const side = Math.sign(J - mine), gap = Math.min(...tracks.map(d => (J - d) * side).filter(d => d > 0));
      x.J = t.kind(x.s) === 1 ? J - side * (gap - 2.02) : J;
      x.tall = true;
      return;
    }
    const beside = tracks.filter(d => (d - mine) * -x.way > 3).sort((a, b) => Math.abs(a - mine) - Math.abs(b - mine))[0];
    if (beside === undefined || Math.abs(beside - mine) >= 6) return;
    const mid = (mine + beside) / 2;
    if (e && mid * e.side > 0) return;
    // 道岔處兩股之間還可能有第三股。矮柱連燈罩也要讓開所有股道，
    // 只調整橫向位置，保留與「開列車」共用的號誌里程、方向和數量。
    x.tall = false;
    const fits = free(mid, 1.85) && (t.kind(x.s) !== 1 || tracks.some(d => Math.abs(d - mid) <= 2.02));
    x.J = fits ? mid : tracks.flatMap(d => [d - 1.86, d + 1.86])
      .filter(J => free(J, 1.85)).sort((a, b) => Math.abs(a - mine) - Math.abs(b - mine))[0];
  }

  // ───────────────────────── 外觀 ─────────────────────────
  class Shape {
    constructor() { this.P = []; this.N = []; this.C = []; this.I = []; }
    put(p, n, c) { this.P.push(...p); this.N.push(...n); this.C.push(...c); return this.P.length / 3 - 1; }
    // q 把（沿行進方向 l、橫向 J、高 K）換成場景座標；color 用畫面上看到的值
    // 圓片的頭尾兩點重合，法線取頭、三分之一、三分之二處三點；取到重合點會得到無效值，疊在上面的燈光會變黑洞
    face(q, pts, color) {
      const v = pts.map(p => q(...p)), a = v[0], b = v[Math.max(1, Math.floor(v.length / 3))], c = v[Math.max(2, Math.floor(v.length * 2 / 3))], e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n) || 1, m = n.map(x => x / l), k = new T.Color(color), i = v.map(p => this.put(p, m, [k.r, k.g, k.b]));
      for (let j = 1; j < i.length - 1; j++) this.I.push(i[0], i[j], i[j + 1]);
    }
    box(q, [l, J, K], [a, b, h], color) {
      const f = (x, y, z) => [l + x * a / 2, J + y * b / 2, K + z * h / 2];
      for (const s of [-1, 1]) { this.face(q, [f(s, -1, -1), f(s, 1, -1), f(s, 1, 1), f(s, -1, 1)], color); this.face(q, [f(-1, s, -1), f(1, s, -1), f(1, s, 1), f(-1, s, 1)], color); this.face(q, [f(-1, -1, s), f(1, -1, s), f(1, 1, s), f(-1, 1, s)], color); }
    }
    pole(q, l, J, K0, K1, r, color) { const n = LOW ? 5 : 8, at = i => [l + Math.cos(i / n * 2 * Math.PI) * r, J + Math.sin(i / n * 2 * Math.PI) * r]; for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); this.face(q, [[...a, K0], [...b, K0], [...b, K1], [...a, K1]], color); } }
    mesh(mat, name) { const g = new T.BufferGeometry(); for (const [k, a] of [["position", this.P], ["normal", this.N], ["color", this.C]]) g.setAttribute(k, new T.Float32BufferAttribute(a, 3)); g.setIndex(this.I); const m = new T.Mesh(g, mat); m.name = name; return m; }
  }
  // 上下兩端是半圓的背板
  const plate = (l, J, K, w, h) => { const n = LOW ? 5 : 9, r = w / 2, out = []; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; out.push([l, J + Math.cos(a) * r, K + h / 2 - r + Math.sin(a) * r]); } for (let i = 0; i <= n; i++) { const a = Math.PI * (1 + i / n); out.push([l, J + Math.cos(a) * r, K - h / 2 + r + Math.sin(a) * r]); } return out; };
  function lampsOf(x) { if (x.kind === "go") return [["G", x.lamp]]; const top = x.lamp ? x.lamp : x.tall ? 4.7 : 1.32, gap = x.tall ? .34 : .27; return [["G", top], ["Y", top - gap], ["R", top - 2 * gap]]; }
  function draw(shape, t, x) {
    const c = t.style.crossSection(x.s), q = (l, J, K) => [c.x + c.cs * J - c.sn * l, c.y + K, c.z - c.sn * J - c.cs * l], f = -x.way, lamps = lampsOf(x), mid = lamps[1][1], w = x.tall ? .56 : .44, h = x.tall ? 1.3 : 1.02, grey = "#8d9192";
    x.q = q; x.face = f;
    shape.box(q, [0, x.J, -.45], [.5, .5, .76], "#9a968d");
    shape.pole(q, 0, x.J, -.1, x.tall ? 2.3 : .5, .085, "#26292b"); shape.pole(q, 0, x.J, x.tall ? 2.3 : .5, mid + .2, .08, grey);
    shape.face(q, plate(f * .17, x.J, mid, w, h), "#111315"); shape.face(q, plate(f * .11, x.J, mid, w, h), "#1b1e20");
    shape.box(q, [f * .1, x.J, mid], [.14, w * .62, h * .8], "#17191b");
    for (const [, K] of lamps) {
      shape.face(q, plate(f * .176, x.J, K, .2, .2), "#2a2d2f");
      // 遮光罩：燈的上半圈往前伸
      const n = LOW ? 4 : 7, r = .118; for (let i = 0; i < n; i++) { const a = Math.PI * (-.12 + 1.24 * i / n), b = Math.PI * (-.12 + 1.24 * (i + 1) / n), e = (v, l) => [f * l, x.J + Math.cos(v) * r, K + Math.sin(v) * r]; shape.face(q, [e(a, .17), e(b, .17), e(b, .36), e(a, .36)], "#0d0f10"); }
    }
    if (x.tall && !LOW) {
      // 背後的維修梯與站台
      for (const j of [-.15, .15]) shape.box(q, [-f * .28, x.J + j, 2.1], [.03, .03, 4.2], grey);
      for (let K = .35; K < 4.2; K += .32) shape.box(q, [-f * .28, x.J, K], [.022, .3, .022], grey);
      shape.box(q, [-f * .3, x.J, 3.86], [.5, .62, .04], "#7b8082");
    }
    shape.box(q, [-f * .55, x.J, .22], [.34, .42, .74], "#a9adab");
  }
  // 開車指示燈：月台前端一根白柱，頂上一顆圓燈朝後，號誌開通、快要開車時亮
  function depart(shape, t, x) {
    const c = t.style.crossSection(x.s), q = (l, J, K) => [c.x + c.cs * J - c.sn * l, c.y + K, c.z - c.sn * J - c.cs * l], f = x.face = -1, K = x.lamp; x.q = q;
    shape.pole(q, 0, x.J, x.deck, K + .1, .055, "#d9dad6"); shape.box(q, [0, x.J, x.deck + .1], [.24, .24, .2], "#a5803f"); shape.box(q, [f * .06, x.J, K], [.12, .2, .2], "#1a1c1e");
    shape.face(q, plate(f * .13, x.J, K, .38, .38), "#121416"); shape.face(q, plate(f * .1, x.J, K, .38, .38), "#1b1e20"); shape.face(q, plate(f * .136, x.J, K, .24, .24), "#26403f");
    const n = LOW ? 5 : 9, r = .135; for (let i = 0; i < n; i++) { const a = Math.PI * (-.1 + 1.2 * i / n), b = Math.PI * (-.1 + 1.2 * (i + 1) / n), e = (v, l) => [f * l, x.J + Math.cos(v) * r, K + Math.sin(v) * r]; shape.face(q, [e(a, .13), e(b, .13), e(b, .4), e(a, .4)], "#0d0f10"); }
  }
  // 轉轍器：道岔旁的電動機箱與連到尖軌的桿
  function motor(shape, t, p) {
    const c = t.style.crossSection(p.s), q = (l, J, K) => [c.x + c.cs * J - c.sn * l, c.y + K, c.z - c.sn * J - c.cs * l], u = -p.side;
    if (rails(t, p.s).some(([d]) => Math.abs(d - u * 1.55) < 1.1 && Math.abs(d) > .5)) return;
    shape.box(q, [0, u * 1.55, -.1], [.82, .44, .24], "#5d6466"); shape.box(q, [0, u * 1.55, .035], [.7, .36, .05], "#747b7d"); shape.box(q, [.2, u * .95, -.12], [.05, .8, .035], "#6a6660"); shape.box(q, [-.12, u * .95, -.12], [.05, .8, .035], "#6a6660");
  }

  function glowMat() {
    if (!halo) { const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 31.5, k = r < .3 ? 1 : Math.max(0, 1 - (r - .3) / .7) ** 2.6 * .5, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(255 * k); d[i + 3] = 255; } halo = new T.DataTexture(d, n, n); halo.magFilter = halo.minFilter = T.LinearFilter; halo.needsUpdate = true; }
    return new T.MeshBasicMaterial({ map: halo, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false });
  }

  function build(sc, t) {
    const t0 = performance.now(), plan = layout(t), shape = new Shape(), root = new T.Group(); root.name = "號誌";
    for (const x of plan.list) x.kind === "go" ? depart(shape, t, x) : draw(shape, t, x);
    for (const p of plan.turnouts) motor(shape, t, p);
    const body = shape.I.length ? shape.mesh(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x121519 }), "號誌機") : null; if (body) root.add(body);
    const n = plan.list.length, g = new T.BufferGeometry(), uv = [], idx = []; for (let i = 0; i < n; i++) { uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3); }
    g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(12 * n), 3)); g.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(12 * n), 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const glow = new T.Mesh(g, glowMat()); glow.name = "號誌燈"; glow.frustumCulled = false; glow.renderOrder = 6; if (n) root.add(glow);
    sc.add(root); root.updateMatrixWorld(true);
    return { t, halts: halts(t), root, glow, body, plan, checked: -1e9, ms: Math.round(performance.now() - t0), drop() { root.removeFromParent(); body?.geometry.dispose(); body?.material.dispose(); g.dispose(); glow.material.dispose(); } };
  }

  // ───────────────────────── 燈號 ─────────────────────────
  // 這一刻附近每班車：車頭車尾的里程、方向、在哪一股。畫面上挪過位置的車以畫面為準
  function traffic() {
    const f = window.trip23?.feed, m = window.meet90, conv = m?.convoy, out = []; if (!f || !conv) return out;
    const shown = new Map((m.bodies || []).map(b => [b.key, b]));
    for (const c of f.others(performance.now())) {
      const b = shown.get(c.run.no); if (b) { out.push({ a: b.a, b: b.b, way: b.way, lat: r => b.lat(r), hold: c.hold }); continue; }
      const e = conv.ends(c.run, c.sec); if (!e) continue; const lane = conv.lane(c.run);
      out.push({ a: Math.min(...e), b: Math.max(...e), way: Math.sign(e[0] - e[1]) || 1, lat: r => lane?.at(Math.round(r / STEP)), hold: c.hold });
    }
    return out;
  }
  // 區間 [a, b] 內那一股上有沒有車
  const inside = (cars, a, b, track) => cars.some(c => { if (c.b < a || c.a > b) return false; const lo = Math.max(a, c.a), hi = Math.min(b, c.b); return [lo, (lo + hi) / 2, hi].some(r => { const d = c.lat(r); return d != null && Math.abs(d - track) < 1.9; }); });

  // 雙線只看同方向的車：地圖偶爾把對向車派到本車這一股，車窗會把它挪開，燈號也不該被它擋住。單線兩個方向都算
  function decide(job, now) {
    const { t, plan } = job, core = window.core90, leg = t.leg23, f = window.trip23?.feed, len = f?.run?.()?.len ?? 160, time = core.t, head = t.clock(time).s, own = { a: head - len, b: head, way: 1, lat: () => 0 };
    const cars = [own, ...traffic()], stopB = leg?.b?.stop !== false, soon = t.clock(time + 25).s, halt = !!f?.hold?.() || window.core90.playing === false && time < 0;
    const wait = leg?.b?.depSec != null && leg?.a?.depSec != null ? leg.b.depSec - leg.a.depSec - time : Infinity;
    for (const way of [1, -1]) {
      const chain = plan.list.filter(x => x.way === way && x.kind !== "go").sort((a, b) => way * (b.s - a.s)); let next = null;
      for (const x of chain) {
        const reach = next ? next.s : x.s + way * 1500, a = Math.min(x.s, reach), b = Math.max(x.s, reach), other = plan.double ? cars.filter(c => c.way === way) : cars; let red = inside(other, a, b, x.track);
        if (way > 0) {
          if (x.kind === "start" && x.s < t.length / 2 && head <= x.s && (time < -20 || halt)) red = true;
          if (x.kind === "start" && x.s > t.length / 2 && stopB && wait > 20) red = true;
        } else if (x.kind !== "block" && !cars.some(c => c.way < 0 && c.a > x.s - 30 && c.a < x.s + 2600)) red = true;   // 沒有車要來，進站與出發平常就是險阻
        x.why = red ? "R" : next?.show === "R" ? "Y" : "G";
        // 地圖上兩車離得比一個區間還近時，本車會在險阻燈前面開過去；這時最多只顯示注意
        if (way > 0 && x.why === "R" && x.s > head && soon > x.s + 1 && !halt) { x.why = "Y"; if (S.forced.length < 40 && !x.forced) S.forced.push([t.a?.name, x.kind, Math.round(x.s)]); x.forced = true; }
        if (x.show !== x.why) { x.show = x.why; x.since = now; }
        next = x;
      }
    }
  }
  // 開車指示燈：這一站的出發號誌機開通、離開車不到 12 秒才亮，車尾離開月台後熄
  function depart2(job) {
    const { t, plan } = job, time = window.core90.t, leg = t.leg23, wait = leg?.b?.depSec != null && leg?.a?.depSec != null ? leg.b.depSec - leg.a.depSec - time : Infinity, tail = t.clock(time).s - (window.trip23?.feed?.run?.()?.len ?? 160);
    for (const x of plan.list) if (x.kind === "go") {
      const first = x.at === t.style.from, gate = plan.list.find(y => y.way > 0 && y.kind === "start" && y.s > x.s && y.s < x.s + 250), stop = (first ? leg?.a : leg?.b)?.stop !== false, passed = t.clock(time).s > (gate?.s ?? x.s);
      x.show = stop && (passed || !gate || gate.show !== "R") && (first ? time > -12 && tail < x.s : wait < 12) ? "G" : null;
    }
  }
  // 遠處的燈至少留幾個像素，看得出顏色；近處是燈本身的大小
  function shine(job, eye) {
    const p = job.glow.geometry.attributes.position, c = job.glow.geometry.attributes.color;
    job.plan.list.forEach((x, i) => {
      const lamp = lampsOf(x).find(v => v[0] === x.show), far = Math.abs(x.s - eye), r = Math.min(1.5, Math.max(.27, far * .0046)), dim = Math.min(1, Math.max(0, (1700 - far) / 500)), k = x.show === "R" ? RED : x.show === "Y" ? AMBER : x.show === "G" ? GREEN : DARK;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], j) => { p.setXYZ(4 * i + j, ...x.q(x.face * (.21 + Math.min(4, far * .014)), x.J + u * r, (lamp?.[1] ?? 0) + v * r)); c.setXYZ(4 * i + j, k[0] * dim, k[1] * dim, k[2] * dim); });
      // 燈只朝來車那一面亮
      if ((eye - x.s) * x.face <= 0) for (let j = 0; j < 4; j++) c.setXYZ(4 * i + j, 0, 0, 0);
    });
    p.needsUpdate = c.needsUpdate = true;
  }

  // ───────────────────────── 掛上與拆下 ─────────────────────────
  function leave() { S.job?.drop(); S.job = null; }
  function frame(sc) {
    // 換場景的第一格，ride 還是上一段的，要看 core90 的
    const t = window.core90?.trip || window.ride?.trip; if (!t?.style || t.style.family !== "tra" || window.lean90?.scene !== sc) return;
    // 地圖的行車資料晚一步到時停車點會變，跟著重擺
    if (S.job?.t !== t || halts(t).some((v, i) => Math.abs(v - S.job.halts[i]) > 5)) { leave(); S.job = build(sc, t); }
    const now = performance.now(), s = window.ride?.trip === t ? window.ride.state : null; if (now - S.job.checked > 200 || S.job.at !== window.core90.t && window.core90.playing === false) { S.job.checked = now; S.job.at = window.core90.t; decide(S.job, now); depart2(S.job); }
    shine(S.job, s?.s ?? t.clock(window.core90.t).s);
  }
  function quit(e) { S.error = String(e?.stack || e); console.error("[號誌] 停用：" + S.error); leave(); }
  function hook(sc) {
    known.add(sc); const run = () => { if (S.on && !S.error) try { frame(sc); } catch (e) { quit(e); } }, prev = sc.onBeforeRender, ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender");
    if (ds?.get) Object.defineProperty(sc, "onBeforeRender", { configurable: true, get: () => function (...a) { run(); return ds.get.call(sc)?.apply(this, a); }, set: ds.set });
    else sc.onBeforeRender = function (...a) { run(); return prev?.apply(this, a); };
  }
  (function find() { if (!S.on) return; requestAnimationFrame(find); if (T) for (const sc of window.RideEnv2?.scenes || []) if (sc.fog && !known.has(sc)) hook(sc); })();
  const ready = import(new URL("three.js", document.baseURI).href).then(m => { T = m; }).catch(e => { S.on = false; S.error = String(e); });
  window.RideSignals = { v: 1, state: S, ready, stop() { S.on = false; leave(); halo?.dispose(); halo = null; } };
})();
