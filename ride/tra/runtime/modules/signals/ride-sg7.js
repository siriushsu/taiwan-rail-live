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
  // 照實景：進站、出發是四燈（紅、黃、綠、黃），兩顆黃燈一起亮就是雙黃；閉塞是三燈（綠、黃、紅），桿上掛號碼牌：上行公里，下行百公尺加東西正線與上下行。
  // 形狀工具借 modules/wayside/wayside.js，座標是 [橫向 J, 高 K, 迎著來車 B]
  const W = window.RideWayside, STEEL = "#a4a9a8", INK = "#121416";
  function lampsOf(x) {
    if (x.kind === "go") return [["G", x.lamp]];
    if (x.kind === "block") { const top = x.tall ? 4.72 : 1.36, gap = x.tall ? .33 : .27; return [["G", top], ["Y", top - gap], ["R", top - 2 * gap]]; }
    const top = x.tall ? 4.95 : 1.5, gap = x.tall ? .31 : .25; return [["R", top], ["Y", top - gap], ["G", top - 2 * gap], ["Y2", top - 3 * gap]];
  }
  // 上下兩端是半圓的背板
  function capsule(m, J, K, B, w, h, hex, way) { const n = LOW ? 5 : 9, r = w / 2, out = []; for (const [at, up] of [[0, 1], [1, -1]]) for (let i = 0; i <= n; i++) { const a = Math.PI * (at + i / n); out.push([J + way * Math.cos(a) * r, K + up * (h / 2 - r) + Math.sin(a) * r, B]); } m.face(out, hex); }
  // 遮光罩：罩住燈的上半圈與兩側，下面留一道缺口
  function hood(m, J, K, B, r, deep, way) {
    const n = LOW ? 5 : 10, at = (i, b) => { const a = Math.PI * (-.28 + 1.56 * i / n); return [J + Math.cos(a) * r, K + Math.sin(a) * r, B + way * b]; };
    for (let i = 0; i < n; i++) { const cut = deep * (1 - .22 * Math.abs(i + .5 - n / 2) / (n / 2)), q = [at(i, 0), at(i, cut), at(i + 1, cut), at(i + 1, 0)]; m.face(q, "#16181a"); m.face([...q].reverse(), "#0b0c0d"); }
  }
  function draw(m, t, x) {
    const c = t.style.crossSection(x.s), v = x.way, J = x.J, lamps = lampsOf(x), top = lamps[0][1], low = lamps.at(-1)[1], mid = (top + low) / 2, w = x.tall ? .52 : .42, h = top - low + w;
    x.q = (l, j, k) => [c.x + c.cs * j - c.sn * l, c.y + k, c.z - c.sn * j - c.cs * l]; x.face = -v; x.twin = lamps[3] ? lamps[1][1] - low : 0; m.on(c);
    m.box([J, -.45, 0], [.5, .76, .5], "#9a968d");
    m.tube([J, -.1, 0], [J, x.tall ? top + .34 : low - .1, 0], x.tall ? .08 : .07, STEEL, LOW ? 5 : 9);
    m.box([J, mid, v * .1], [w * .7, h * .84, .16], "#1a1c1e", true); capsule(m, J, mid, v * .19, w, h, INK, v); capsule(m, J, mid, v * .165, w, h, "#22262a", -v);
    for (const [, K] of lamps) { m.disc([J, K, v * .194], .108, "#33373a", v); m.disc([J, K, v * .198], .09, "#1d2123", v); hood(m, J, K, v * .19, x.tall ? .128 : .11, x.tall ? .34 : .24, v); }
    if (x.tall) {
      const deck = low - .42;
      if (!LOW) {
        // 背後的爬梯、工作台與欄杆
        for (const j of [-.17, .17]) m.box([J + j, (deck - .4) / 2, -v * .3], [.035, deck + .4, .035], STEEL);
        for (let K = -.1; K < deck; K += .32) m.box([J, K, -v * .3], [.32, .024, .024], STEEL);
        m.box([J, deck, -v * .42], [.74, .045, .62], "#858b8b", true);
        for (const [a, b] of [[[-.35, -.72], [.35, -.72]], [[-.35, -.72], [-.35, -.13]], [[.35, -.72], [.35, -.13]]]) for (const K of [.5, .95]) m.tube([J + a[0], deck + K, v * a[1]], [J + b[0], deck + K, v * b[1]], .016, STEEL, 4);
        for (const [j, b] of [[-.35, -.72], [.35, -.72], [-.35, -.13], [.35, -.13]]) m.tube([J + j, deck, v * b], [J + j, deck + .95, v * b], .018, STEEL, 4);
      }
      // 號碼牌。靠左行車，下行走東正線、上行走西正線
      const km = x.kind === "block" ? W.kmAt(t, x.s) : null; if (km != null) {
        const n = Math.round(km * 10), down = (W.kmAt(t, x.s + 20) ?? km) > km === v > 0; m.card([J, 2.35, v * .1], .44, .54, "#efeee8", v); m.card([J, 2.35, v * .095], .44, .54, "#9ea2a1", -v); m.card([J, 2.35, v * .103], .34, .014, INK, v);
        m.text(String(Math.floor(n / 10)).padStart(3, "0"), [J, 2.48, v * .104], .17, INK, v); m.text(n % 10 + (down ? "ED" : "WU"), [J, 2.21, v * .104], .17, INK, v);
      }
    }
    const back = x.tall ? .62 : .5; m.box([J, .22, -v * back], [.46, .8, .34], "#b1b5b3"); m.box([J, .63, -v * back], [.52, .04, .4], "#9a9e9c", true);
    if (!LOW) { m.box([J, -.2, v * .95], [.07, .5, .07], "#8d9191"); m.box([J, .14, v * .95], [.3, .24, .2], "#d6b32a"); }   // 黃色接線箱
    // 軌間的列車自動防護感應子，號誌機前成對
    if (!LOW) for (const b of [4, 7]) m.box([x.track, -.1, v * b], [.42, .07, .3], "#c9a21d");
  }
  // 開車指示燈：月台前端一根米白柱，柱頂往前彎，吊一顆藍綠色圓燈朝後，號誌開通、快要開車時亮
  function depart(m, t, x) {
    const c = t.style.crossSection(x.s), J = x.J, K = x.lamp, POST = "#ddd8c6"; x.q = (l, j, k) => [c.x + c.cs * j - c.sn * l, c.y + k, c.z - c.sn * j - c.cs * l]; x.face = -1; m.on(c);
    m.tube([J, x.deck, -.06], [J, K + .2, -.06], .05, POST, LOW ? 5 : 8); m.tube([J, K + .2, -.06], [J, K + .3, .02], .045, POST, LOW ? 4 : 6); m.box([J, x.deck + .03, -.06], [.24, .06, .24], "#8d9191"); m.box([J, K, .05], [.2, .22, .12], "#1a1c1e", true);
    m.disc([J, K, .13], .2, INK, 1); m.disc([J, K, .115], .2, "#22262a", -1); m.disc([J, K, .134], .115, "#23403f", 1); hood(m, J, K, .13, .14, .3, 1);
  }
  // 道岔旁：電動轉轍器（黑身黃蓋）、連到尖軌的桿、兩股分開到 3.3 公尺處的警衝標
  function motor(m, t, p) {
    const c = t.style.crossSection(p.s), u = -p.side; m.on(c);
    if (!rails(t, p.s).some(([d]) => Math.abs(d - u * 1.55) < 1.1 && Math.abs(d) > .5)) {
      m.box([u * 1.55, -.12, 0], [.44, .22, .86], "#23272a"); m.box([u * 1.55, .02, 0], [.4, .07, .74], "#d0a81f"); for (const b of [-.2, .12]) m.box([u * .95, -.12, b], [.8, .035, .05], "#6a6660");
    }
    for (let k = 1; k < 16; k++) {
      const s = p.s + p.way * k * 5, r = rails(t, s).map(([d]) => d), d = r.filter(d => d * p.side > 2).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; if (d === undefined || Math.abs(d) < 3.3) continue;
      if (Math.abs(d) < 4.6 && [0, ...r].every(x => Math.abs(x - d / 2) > 1.5)) { m.on(t.style.crossSection(s)); m.box([d / 2, -.12, 0], [.2, .34, .2], "#efeee8"); m.turn([d / 2, .05, 0], [d / 2, .16, 0], [[0, .14], [1, .02]], "#efeee8", 4); }
      return;
    }
  }

  // 站場咽喉：進站號誌機往站內一側，最外股的外側排一列不鏽鋼器具箱（水泥座、深色頂蓋）；兩股中間的道床埋一條加蓋的水泥電纜槽，到月台端為止
  function throat(m, t, plan) {
    const L = t.length, A = t.style.from, B = t.style.to, roads = W.span(t), road = roads ? roads.d.x.map(v => (v - roads.base) * L / (roads.next - roads.base)) : [], at = s => t.style.crossSection(s), all = s => [0, ...rails(t, s).map(v => v[0])];
    const flat = s => t.kind(s) === 0 && road.every(r => Math.abs(r - s) > 14);
    for (const x of plan.list) if (x.kind === "home") {
      const s0 = x.s + x.way * 8, near = all(s0), side = Math.sign(x.J - x.track) || 1, J = (side > 0 ? Math.max(...near) : Math.min(...near)) + side * 3.5;
      if (![0, 3, 6].every(d => flat(s0 + x.way * d) && all(s0 + x.way * d).every(k => Math.abs(k - J) > 2.75))) continue;
      for (let i = 0; i < (LOW ? 2 : 4); i++) {
        m.on(at(s0 + x.way * i * 1.3)); m.box([J, -1.1, 0], [.86, 1.7, 1.12], "#9a968d"); m.box([J, .62, 0], [.7, 1.74, 1], "#c6c8c2"); m.box([J, 1.52, 0], [.8, .07, 1.1], "#75695f");
        if (!LOW) { m.box([J - side * .355, .62, 0], [.012, 1.6, .02], "#83867f"); m.box([J - side * .36, .62, .1], [.02, .2, .04], "#5c5f5b"); }
      }
    }
    if (LOW) return;
    const home1 = plan.list.find(x => x.kind === "home" && x.way < 0)?.s, home2 = plan.list.find(x => x.kind === "home" && x.way > 0)?.s, low = plan.list.filter(x => !x.tall && x.kind !== "go");
    for (const [a, b] of [[A && home1 != null ? (A.front ?? A.cap ?? 60) + 4 : 0, home1], [home2, B ? L - (B.back ?? B.cap ?? 60) - 4 : 0]]) {
      // 左右兩個間隙只選一個，連續 28 公尺以上才埋，免得一段一段跳來跳去
      let best = [], long = 0; if (!(b - a < 1500)) continue;
      for (const side of [1, -1]) {
        const runs = [[]]; let sum = 0;
        for (let s = a + 2; s < b; s += 4) {
          const near = all(s), d = near.filter(k => k * side > 3.7 && k * side < 5.4).sort((p, q) => Math.abs(p) - Math.abs(q))[0], run = runs.at(-1), J = d / 2;
          if (d === undefined || !flat(s) || low.some(x => Math.abs(x.s - s) < 3.2 && Math.abs(x.J - J) < 1) || near.some(k => Math.abs(k - J) < 1.75) || run.length && Math.abs(run.at(-1)[1] - J) > .25) { if (run.length) runs.push([]); continue; }
          run.push([s, J]);
        }
        const keep = runs.filter(r => r.length > 6); for (const r of keep) sum += r.length; if (sum > long) { long = sum; best = keep; }
      }
      for (const [s, J] of best.flat()) { m.on(at(s)); m.box([J, -.68, 0], [.4, .5, 4.02], "#8f8c83"); m.box([J, -.41, 0], [.34, .05, 4.02], "#aba89e"); for (const k of [-1.5, -.5, .5, 1.5]) m.box([J, -.383, k], [.34, .012, .025], "#6f6c64"); }
    }
  }

  function glowMat() {
    if (!halo) { const n = 64, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 31.5, k = r < .3 ? 1 : Math.max(0, 1 - (r - .3) / .7) ** 2.6 * .5, i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(255 * k); d[i + 3] = 255; } halo = new T.DataTexture(d, n, n); halo.magFilter = halo.minFilter = T.LinearFilter; halo.needsUpdate = true; }
    return new T.MeshBasicMaterial({ map: halo, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide, forceSinglePass: true, toneMapped: false });
  }

  function build(sc, t) {
    const t0 = performance.now(), plan = layout(t), shape = new W.Mold(), root = new T.Group(); root.name = "號誌";
    for (const x of plan.list) x.kind === "go" ? depart(shape, t, x) : draw(shape, t, x);
    for (const p of plan.turnouts) motor(shape, t, p);
    throat(shape, t, plan);
    const body = shape.empty() ? null : shape.mesh({ Geometry: T.BufferGeometry, Attribute: T.Float32BufferAttribute, Mesh: T.Mesh, Texture: T.CanvasTexture, Material: T.MeshLambertMaterial }, "號誌機"); if (body) root.add(body);
    const n = plan.list.length, g = new T.BufferGeometry(), uv = [], idx = []; for (let i = 0; i < n; i++) { uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(4 * i, 4 * i + 1, 4 * i + 2, 4 * i, 4 * i + 2, 4 * i + 3); }
    g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(12 * n), 3)); g.setAttribute("color", new T.Float32BufferAttribute(new Float32Array(12 * n), 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const glow = new T.Mesh(g, glowMat()); glow.name = "號誌燈"; glow.frustumCulled = false; glow.renderOrder = 6; if (n) root.add(glow);
    sc.add(root); root.updateMatrixWorld(true);
    return { t, halts: halts(t), root, glow, body, plan, checked: -1e9, ms: Math.round(performance.now() - t0), drop() { root.removeFromParent(); body?.geometry.dispose(); g.dispose(); glow.material.dispose(); } };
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
