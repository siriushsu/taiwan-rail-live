(() => {
  const q = new URLSearchParams(location.search);
  if (q.get("curve90") === "0") return;
  const here = document.currentScript?.src || new URL("modules/curves/curve90.js", document.baseURI).href;
  const dir = new URL("data/js/", here).href;
  const index = window.curve90Index || {};
  const data = window.curve90Data || (window.curve90Data = {});
  // 同一里程的另一條進路。只換分岔區間，停車里程和時刻不變，原本的本線改成鄰股。
  const alternate = q.get("unit") === "tymc-express", selected = new WeakMap();
  function stationRoute(d) {
    const r = alternate && d?.stationRoute, a = d?.terminalRoute;
    const direct = a && a.express === alternate;
    if (!r && !direct) return d;
    if (!selected.has(d)) {
      const join = (path, part) => a.express
        ? [...part, ...path.filter(p => p[3] > a.s0 + .8)]
        : [...path.filter(p => p[3] < a.s0 - .8), ...part];
      function use(key) {
        const path = r ? [...d[key].slice(0, r[key].first), ...r[key].points, ...d[key].slice(r[key].end)] : d[key];
        return direct ? join(path, a.turn) : path;
      }
      const parallel = d.parallel.slice(0, direct ? a.keep : undefined);
      if (r) parallel[r.index] = r.track;
      if (direct) {
        for (const [index, row] of Object.entries(a.tracks)) {
          parallel[index] = +index === a.index ? join(parallel[index], row) : row;
        }
      }
      const ends = d.ends.slice();
      if (direct) {
        // 月台前後車身超出路線端點時，沿實走股道的切線延伸。
        const [u,v] = a.express ? a.turn.slice(0,2) : a.turn.slice(-2);
        const dx = v[0]-u[0], dy = v[1]-u[1], len = Math.hypot(dx,dy);
        ends[a.express ? 0 : 1] = [dx/len,dy/len];
      }
      selected.set(d, { ...d, p: use("p"), c: use("c"), ends, parallel,
        stationRoute: null, terminalRoute: null, selectedRuns: direct ? a.runs : r.runs });
    }
    return selected.get(d);
  }
  const sum = (p) => {
    let t = 0;
    for (const v of p) t += v[0] + v[1] + (v[2] || 0) + v[3];
    return t;
  };
  const checked = /* @__PURE__ */ new WeakMap(), copies = /* @__PURE__ */ new WeakMap(), warned = /* @__PURE__ */ new Set();
  function warn(id, why) {
    if (warned.has(id + why)) return;
    warned.add(id + why);
    console.warn("curve90：" + id + " " + why + "，保留原線");
  }
  // 高雄輕軌的籬仔內同時是首站和末站。車頭會停在站點前 17 m，車尾也看得到上一圈。
  // 把車包會畫到的前後兩公里接回同一圈，讓鋼軌、鏡頭和地形取樣用相同的彎道。
  const laps = new WeakMap();
  const shift = (v, by) => [v[0], v[1], v[2], v[3] + by, v[4]];
  // 林口只有外側兩條股道有月台。按實際停站表選股，試乘或自由駕駛逐站停靠。
  // 兩端以相同里程的平滑斜接回到原正線，車高與時間軸不變。
  const atLinkou = new WeakMap();
  function linkou(d,id) {
    if (!d || !/^tymc-A-[ab]$/.test(id)) return d;
    if (atLinkou.has(d)) return atLinkou.get(d);
    const a = id.endsWith('-a'), center = a ? 21260.87 : 30523.72;
    const pass = q.get('a9Through') === '1' || (q.get('s21skip')||'').split(',').map(Number).includes(a ? 7 : 12);
    if (a === pass) return d;
    const lo = center-(a ? 133 : 117.4), hi = center+(a ? 118.5 : 121.59);
    function turn(rows) {
      const added = [];
      for (let s=lo; s<hi; s+=4) added.push(along(rows,s));
      const points = [...rows,...added.filter(r=>!rows.some(x=>Math.abs(x[3]-r[3])<1))].sort((p,q)=>p[3]-q[3]);
      return points.map(v=>{
        const s=v[3];
        if (s<=lo || s>=hi) return v;
        const l=along(rows,s-5), r=along(rows,s+5), dx=r[0]-l[0], dy=r[1]-l[1];
        const u=Math.min(1,(s-lo)/(center-60-lo),(hi-s)/(hi-center-54));
        const w=(a?4.9:-4.08)*u*u*(3-2*u)/Math.hypot(dx,dy);
        return [v[0]+dy*w,v[1]-dx*w,...v.slice(2)];
      });
    }
    const route = {...d,p:turn(d.p),c:turn(d.c),linkou:[lo,hi,a?'447950990':'447950984']};
    atLinkou.set(d,route);
    return route;
  }
  // 崁頂 b 向的原始路徑從剪式渡線起算，站心前 46 m 的直軌須先接回島台東側。
  const atKanding = new WeakMap();
  function lineData(id) {
    const d = linkou(stationRoute(data[id]),id);
    if (d && id === "ntdlrt-V-b") {
      if (!atKanding.has(d)) {
        const lead = [[293803.20,2788104.56,35.53,-46.09,0],[293797.25,2788090.86,35.495,-31.09,0],[293790.89,2788076.21,35.45,-15,0]];
        atKanding.set(d,{...d,p:[...lead,...d.p],c:[...lead,...d.c],ends:[[-.398,-.9174],d.ends[1]]});
      }
      return atKanding.get(d);
    }
    if (!d || !/^krtc-C-[ab]$/.test(id)) return d;
    if (!laps.has(d)) {
      // 反向首站在負里程，原檔開頭已有一小段上一圈。以線尾那份為準，零點也只留一份。
      const lap = d.p.at(-1)[3];
      const wrap = (p) => [
        ...p.filter(v => v[3] > lap - 2048).map(v => shift(v, -lap)),
        ...p.filter(v => v[3] > 0),
        ...p.filter(v => v[3] > 0 && v[3] < 2048).map(v => shift(v, lap))
      ];
      laps.set(d, { ...d, lap, p: wrap(d.p), c: d.c && wrap(d.c) });
    }
    return laps.get(d);
  }
  function loopTracks(rows, lap) {
    // 站前的對向正線在月台附近分成兩段。stitch 會把接點重疊兩格，只取後段的那一份。
    // 沿用頭尾的股道編號，讓原本依編號找軌道的會車、月台也能跨過零點。
    const last = rows.at(-1), prev = rows.at(-2), head = rows[0].filter(v => v[3] > 5);
    const tail = [...prev.filter(v => v[3] > lap - 2048 && v[3] < last[0][3]), ...last];
    const out = rows.slice();
    out[0] = [...tail.map(v => shift(v, -lap)), ...head];
    out[out.length - 1] = [...last, ...head.filter(v => v[3] < 2048).map(v => shift(v, lap))];
    return out;
  }
  // 林鐵上山方向少收的兩段鄰股。對過下山方向，本線與鄰股在這兩站互換。
  function forestLinks(t, paths, own) {
    if (t.id !== "afr-main-1-a") return paths;
    const out = paths.slice();
    // 北門第一股的尾端還接著車包裡的站場正線（550543649），前後站間各有一份。
    // 固定這一股，從分岔前向外接回第二股。兩頭照原來的切線入彎，留出兩格以上的共用區間。
    const a = paths[1], b = paths[2];
    if (a?.at(-1)?.[3] === 1446.6 && b?.[0]?.[3] === 1459.76 && b[5]?.[3] === 1474.22) {
      const start = along(a, 1440), before = along(a, 1436), end = b[4], after = b[5];
      const span = end[3] - start[3], steps = Math.ceil(span / 2);
      const bridge = Array.from({ length: steps }, (_, i) => {
        const t = i / steps, u = 1 - t;
        const point = [0, 1, 2].map(k => start[k] + (end[k] - start[k]) * t * t * (3 - 2 * t)
          + span * u * t * (u * (start[k] - before[k]) / 4 - t * (after[k] - end[k]) / (after[3] - end[3])));
        return [...point, start[3] + span * t, b[0][4]];
      });
      out[2] = [...bridge, ...b.slice(4)];
    }
    // 獨立山：鄰股最後一點離共軌處還有 6 m，照本線開始共軌的里程收回。
    const side = paths[5], joint = t.runs.find(r => r[3] && r[0] === 27358.59);
    if (joint && side?.at(-1)?.[3] === 27352.32) {
      const s = joint[0];
      out[5] = [...side.filter(v => v[3] < s - 18), typed(along(own, s), side.at(-1)[4])];
    }
    return out;
  }
  function path(p, route) {
    const d = lineData(route.id);
    if (!d) return p;
    let ok = checked.get(p);
    if (ok === void 0) {
      ok = d.source.n === p.length && Math.abs(sum(p) - d.source.sum) < 0.05;
      checked.set(p, ok);
    }
    if (!ok) {
      warn(route.id, "路徑來源與資料檔不同");
      return p;
    }
    return d.c || d.p;
  }
  function physical(t, trip) {
    const d = lineData(t.id);
    if (!d || !d.parallel || !t.parallel) return t;
    if (copies.has(t)) return copies.get(t);
    if (d.parallelSource.length !== t.parallel.length || d.parallelSource.some((n, k) => n !== t.parallel[k].length)) {
      warn(t.id, "鄰軌來源與資料檔不同");
      copies.set(t, t);
      return t;
    }
    const own = d.c || d.p, rows = forestLinks(t, d.parallel, own);
    const o = { ...t, parallel: even(level(stitch(rows, t, own), t, own), t, own) };
    if (d.lap) o.parallel = loopTracks(o.parallel, d.lap);
    if (d.selectedRuns) o.runs = d.selectedRuns;
    if (t.id === "ntdlrt-V-b") {
      o.types = [...o.types, {...o.types[o.runs[0][2]],way:"658195690",service:null}];
      o.runs = [[-46.09,0,o.types.length-1,0],...o.runs];
    }
    if (d.linkou) {
      const [lo,hi,way]=d.linkou;
      const base=runAt(o,(lo+hi)/2);
      o.types=[...o.types,{...base,way,service:way==='447950990'?'siding':null}];
      o.runs=o.runs.flatMap(r=>r[1]<=lo || r[0]>=hi ? [r] : [
        ...(r[0]<lo?[[r[0],lo,r[2],r[3]]]:[]),
        [Math.max(lo,r[0]),Math.min(hi,r[1]),o.types.length-1,0],
        ...(r[1]>hi?[[hi,r[1],r[2],0]]:[])
      ]);
    }
    copies.set(t, o);
    return o;
  }
  const runAt = (t, s) => t.types[(t.runs.findLast((r) => r[0] <= s) || t.runs[0])[2]];
  const along = (p, s) => {
    let a = 0, b = p.length - 1;
    while (a + 1 < b) {
      const m = a + b >> 1;
      if (p[m][3] <= s) a = m;
      else b = m;
    }
    const u = p[a], v = p[a + 1], k = (s - u[3]) / (v[3] - u[3] || 1);
    return [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, u[2] + (v[2] - u[2]) * k, s, u[4]];
  };
  const typed = (v, ty) => [v[0], v[1], v[2], v[3], ty];
  // 型別 x → y 的交界（原本在 s）該放哪裡。本線在 4 m 內有同樣的交界就對齊本線：主程式一格畫不畫看本線這一格的中點、
  // 鄰軌這一格的起點，所以洞口要早 1 m；其他交界看斷面本身，放在同一個里程。
  // 換條時前後兩段中間空著的，本線的洞口落在空著的那一段（from 起算）也對齊，不然洞裡會先走一段露天的高度。
  const edge = (t, s, x, y, from = s) => {
    const X = t.types[x], Y = t.types[y], hole = (X.kind === 2) !== (Y.kind === 2);
    const same = (u, v) => hole ? (u.kind === 2) === (v.kind === 2) : u.kind === v.kind && u.layer === v.layer;
    if (!hole && same(X, Y)) return null;
    const r = t.runs.find((r, i) => i && r[0] > (hole ? Math.min(from, s) : s) - 4 && r[0] < s + 4 && same(t.types[t.runs[i - 1][2]], X) && same(t.types[r[2]], Y));
    return r ? hole ? r[0] - 1 : r[0] : null;
  };
  // 折線 p 在 s 的型別交界 x → y 搬到 to
  const move = (p, s, to, x, y) => to > p[0][3] && to < p.at(-1)[3] ? [...p.filter((v) => v[3] < to).map((v) => v[3] >= s ? typed(v, x) : v), typed(along(p, to), y), ...p.filter((v) => v[3] > to).map((v) => v[3] < s ? typed(v, y) : v)] : p;
  // 這幾個接點車包自己會接（引道 rampBind29），兩端的點要保持原樣
  const tied = { "mrt-Y-b": [14085], "tymc-A-a": [2214, 50431.4] };
  // 鄰軌在橋頭、隧道口換一條 way 就另起一條折線。主程式每 2 m 畫一格，前後兩個斷面要是同一條才畫，
  // 換條的那一格就整格空著（鋼軌、道床、橋面、路堤都沒有）。每一條都往回多走兩格，貼著前一條的尾巴；條數和序號不變。
  // 兩格是因為洞口前後車包只認離本線最近的一股，認到哪一條都要在前後那一格找得到同一條；往本線靠 2 mm，讓它固定認後面這一條。
  const CELL = 2.001;
  function stitch(paths, t, own) {
    const hole = (k) => t.types[k].kind === 2, main = (k) => !t.types[k].service;
    // 離本線的橫距（往左為正）
    const off = (v) => {
      const c = along(own, v[3]), a = along(own, v[3] - 2), b = along(own, v[3] + 2), x = b[0] - a[0], y = b[1] - a[1];
      return ((v[1] - c[1]) * x - (v[0] - c[0]) * y) / (Math.hypot(x, y) || 1);
    };
    const out = paths.map((p) => {
      let o = p;
      for (let i = 1; i < p.length; i++) if (p[i][4] !== p[i - 1][4]) {
        const to = edge(t, p[i][3], p[i - 1][4], p[i][4]);
        if (to !== null && Math.abs(to - p[i][3]) > 5e-3) o = move(o, p[i][3], to, p[i - 1][4], p[i][4]);
      }
      // 線路端點差不到一格的補到端點，起訖站的第一格才不會空著
      const z = own.at(-1)[3];
      if (o.length > 1 && o[0][3] > 5e-3 && o[0][3] < CELL) o = [along(o, 0), ...o];
      if (o.length > 1 && z - o.at(-1)[3] > 5e-3 && z - o.at(-1)[3] < CELL) o = [...o, typed(along(o, z), o.at(-2)[4])];
      return o;
    });
    for (const j of paths.map((p, j) => j).filter((j) => paths[j].length > 1).sort((a, b) => paths[a][0][3] - paths[b][0][3])) {
      const f = out[j][0];
      let from = null, best = Infinity;
      for (const p of out) {
        if (p === out[j] || p.length < 2) continue;
        const e = p.at(-1), u = p.at(-2), r = Math.hypot(e[0] - u[0], e[1] - u[1]) || 1, x = (e[0] - u[0]) / r, y = (e[1] - u[1]) / r;
        const ds = f[3] - e[3], dx = f[0] - e[0], dy = f[1] - e[1], side = Math.abs(dx * y - dy * x), room = 0.6 + Math.abs(ds) * 0.05;
        // 前後相距 12 m 內（兩邊都是正線放寬到 25 m）、高度差不多，而且在同一直線上或離本線一樣遠（急彎），才是同一股
        if (ds <= -CELL || ds > (main(p.at(-2)[4]) && main(f[4]) ? 25.1 : 12) || Math.abs(f[2] - e[2]) > room) continue;
        const bend = Math.abs(dx * x + dy * y - ds) > room || side > room ? Math.abs(off(f) - off(e)) : 0;
        if (bend > room || bend && dx * x + dy * y < 0) continue;
        const near = (bend || side) + Math.abs(ds) * 0.1;
        if (near < best) best = near, from = p;
      }
      if (!from) continue;
      const e = from.at(-1), x = from.at(-2)[4], y = f[4], end = Math.min(e[3], f[3]);
      if (tied[t.id]?.some((s) => e[3] < s && s < f[3])) continue;
      const cut = edge(t, f[3], x, y, e[3]) ?? (hole(x) && !hole(y) ? -Infinity : f[3]);
      const a = Math.max(from[0][3], Math.min(e[3] - 2 * CELL, cut === -Infinity ? Infinity : cut));
      if (end - a < 0.01) continue;
      const at = [a, ...from.map((v) => v[3]).filter((s) => s > a + 5e-3 && s < end - 5e-3), ...f[3] - end < 5e-3 ? [] : [end]];
      if (cut > a + 5e-3 && cut < end - 5e-3) at.push(cut);
      const add = at.sort((p, q) => p - q).map((s) => typed(along(from, s), s < cut && !(hole(x) && hole(y)) ? x : y));
      for (const v of add) {
        const [E, N] = along(own, v[3]), r = Math.hypot(E - v[0], N - v[1]) || 1;
        v[0] += (E - v[0]) / r * 2e-3;
        v[1] += (N - v[1]) / r * 2e-3;
      }
      out[j] = [...add, ...cut > f[3] ? move(out[j], f[3], cut, x, y).map((v) => v[3] === f[3] ? typed(v, x) : v) : out[j]];
    }
    return out;
  }
  // 本線跟旁邊那股標示不同（一邊橋一邊平地，或層數不同）的一段，主程式不會把它拉到跟本線同高，畫出來忽高忽低，
  // 層數不同又差超過 1.35 m 的還會整段不畫。這種段落照主程式對同種結構的規則先拉好：7.2 m 內同高，到 12.2 m 回到自己的高度。
  function level(paths, t, own) {
    const cuts = t.runs.map((r) => r[0]), all = [];
    const diff = (v) => {
      const [x, y, h] = along(own, v[3]), u = Math.hypot(v[0] - x, v[1] - y), r = Math.max(0, Math.min(1, (12.2 - u) / 5));
      return { u, d: h - v[2], k: r * r * (3 - 2 * r) };
    };
    paths.forEach((p, j) => {
      const spans = [];
      for (let i = 1; i < p.length; i++) {
        const u = p[i - 1], v = p[i], T = t.types[u[4]], at = [u[3], ...cuts.filter((s) => s > u[3] && s < v[3]), v[3]];
        for (let i = 1; i < at.length; i++) {
          const o = runAt(t, (at[i - 1] + at[i]) / 2), apart = T.layer != null && o.layer != null && T.layer !== o.layer;
          if (!apart && o.kind === T.kind || T.fly) continue;
          // 一邊在洞裡、一邊在洞外
          const mouth = (o.kind === 2) !== (T.kind === 2), l = spans.at(-1), to = at[i];
          if (l && l.stack === (apart && !mouth) && l.mouth === mouth && at[i - 1] - l.b < 1e-6) l.b = to;
          else spans.push({ j, a: at[i - 1], b: to, stack: apart && !mouth, mouth });
        }
      }
      for (const e of spans) {
        // 洞口前後只有一格會畫到
        if (e.mouth && e.b - e.a > 5) continue;
        const at = [e.a, ...p.map((v) => v[3]).filter((s) => s > e.a + 1e-3 && s < e.b - 1e-3), e.b - 1e-6];
        for (let s = e.a + 4; s < e.b - 1; s += 4) at.push(s);
        e.list = at.sort((x, y) => x - y).map((s) => along(p, s));
        e.ds = e.list.map(diff);
        e.lost = e.ds.map((v) => v.u > 1.45 && v.u < 8 && Math.abs(v.d) > 1.35);
        all.push(e);
      }
    });
    // 層數不同的段落接成一串一起看：整串差距都在 2.5 m 內的不可能是上下兩層，只是標示不同，差到 0.7 m 以上看得出來的整串拉平
    const stack = all.filter((e) => e.stack), chain = new Map();
    for (const e of stack) if (!chain.has(e)) {
      const list = [e];
      chain.set(e, list);
      for (const m of list) for (const n of stack) if (!chain.has(n)) {
        const [x, y] = m.a < n.a ? [m, n] : [n, m], u = x.list.at(-1), v = along(paths[y.j], Math.min(Math.max(u[3], y.a), y.b));
        if (Math.abs(y.a - x.b) < 5 && Math.hypot(u[0] - v[0], u[1] - v[1]) < Math.abs(y.a - x.b) + 1) list.push(n), chain.set(n, list);
      }
    }
    const lift = (e) => {
      const { stack, list, ds, lost } = e;
      const flat = () => list.map((v, i) => [v[0], v[1], v[2] + ds[i].d * ds[i].k, v[3], v[4]]);
      // 洞口那一格前後都已經拉平，差幾公分就看得出一個小折角，門檻比橋頭低
      if (!stack) return ds.some((v) => v.k && Math.abs(v.d) > (e.mouth ? 0.03 : 0.3) && Math.abs(v.d) <= 4.5) ? flat() : null;
      const group = chain.get(e);
      if (!group.some((m) => m.ds.some((v) => v.u > 1.45 && v.u < 8 && Math.abs(v.d) > 0.7))) return null;
      if (!group.some((m) => m.ds.some((v) => v.k && Math.abs(v.d) > 2.5))) return flat();
      // 還在爬升的那一段：只把差距收到畫得出來的範圍，離開之後每公尺放寬 3 公分
      const hold = [];
      for (let i = 0; i < lost.length; i++) if (lost[i]) {
        let k = i;
        while (lost[k + 1]) k++;
        if (i && k < lost.length - 1 && ds.slice(i, k + 1).every((v) => Math.abs(v.d) <= 2.5)) hold.push([list[i][3] - 8, list[k][3] + 8]);
        i = k;
      }
      return hold.length ? list.map((v, i) => {
        const room = Math.min(...hold.map(([p, q]) => 1.3 + 0.03 * Math.max(0, p - v[3], v[3] - q))), d = ds[i].d;
        return [v[0], v[1], v[2] + Math.sign(d) * Math.max(0, Math.abs(d) - room), v[3], v[4]];
      }) : null;
    };
    const out = paths.slice();
    for (const e of all) {
      const p = paths[e.j], o = out[e.j], flat = lift(e);
      if (flat) out[e.j] = [...o.filter((v) => v[3] < e.a), ...e.a > p[0][3] ? [along(p, e.a - 1e-6)] : [], ...flat, ...e.b < p.at(-1)[3] ? [along(p, e.b)] : [], ...o.filter((v) => v[3] > e.b)];
    }
    return out;
  }
  // 主程式把 7.2 m 內的鄰股拉到跟本線同高，到 12.2 m 回到自己的高度。鄰股只是往外靠一下（沒有超過 12.2 m）又回來、
  // 或就在這個範圍裡結束的，自己的高度跟本線差多少就會凹下去或拱起來多少：看得出來的整段跟本線同高。差超過 4.5 m 的是真的分開，上下交叉的（fly）也是，都不動。
  function even(paths, t, own) {
    const all = [];
    paths.forEach((p, j) => {
      let e = null, last = -Infinity;
      if (p.length > 1) p.forEach((v, i) => {
        const [x, y, h] = along(own, v[3]), u = Math.hypot(v[0] - x, v[1] - y), r = Math.max(0, Math.min(1, (12.2 - u) / 5)), d = t.types[v[4]].fly ? Infinity : h - v[2];
        if (u > 7.2 && u < 12.2) {
          if (!e) all.push(e = { j, a: i, from: i ? last : null, d: 0, y: 0 });
          e.b = i;
          e.d = Math.max(e.d, Math.abs(d));
          e.y = Math.max(e.y, Math.abs(d) * (1 - r * r * (3 - 2 * r)));
          if (i === p.length - 1) e.to = null;
        } else if (e) e.to = u, e = null;
        last = u;
      });
    });
    // 換一條接著畫的，前後兩段一起看
    const tip = (e, side) => paths[e.j][side ? e.b : e.a], group = new Map();
    for (const e of all) if (!group.has(e)) {
      const list = [e];
      group.set(e, list);
      for (const m of list) for (const [side, open] of [[0, m.from], [1, m.to]]) if (open === null) for (const n of all) {
        if (group.has(n) || (side ? n.from : n.to) !== null) continue;
        const u = tip(m, side), v = tip(n, 1 - side);
        if (Math.abs(u[3] - v[3]) < 5 && Math.hypot(u[0] - v[0], u[1] - v[1]) < Math.abs(u[3] - v[3]) + 1) list.push(n), group.set(n, list);
      }
    }
    const out = paths.slice(), copied = new Set();
    for (const e of all) {
      const list = group.get(e);
      if (list.some((m) => m.from > 12 || m.to > 12 || m.d > 4.5) || !list.some((m) => m.y > 0.3)) continue;
      if (!copied.has(e.j)) copied.add(e.j), out[e.j] = paths[e.j].slice();
      for (let i = e.a; i <= e.b; i++) {
        const v = paths[e.j][i];
        out[e.j][i] = [v[0], v[1], along(own, v[3])[2], v[3], v[4]];
      }
    }
    return out;
  }
  function second(S, V, d0, d1) {
    const n = S.length, cp = new Float64Array(n), dp = new Float64Array(n), M = new Float64Array(n);
    let h = S[1] - S[0];
    cp[0] = 0.5;
    dp[0] = 3 * ((V[1] - V[0]) / h - d0) / h;
    for (let i = 1; i < n; i++) {
      const h0 = S[i] - S[i - 1], last = i === n - 1, h1 = last ? 0 : S[i + 1] - S[i];
      const b = last ? 2 * h0 : 2 * (h0 + h1), r = last ? 6 * (d1 - (V[i] - V[i - 1]) / h0) : 6 * ((V[i + 1] - V[i]) / h1 - (V[i] - V[i - 1]) / h0);
      const m = b - h0 * cp[i - 1];
      cp[i] = h1 / m;
      dp[i] = (r - h0 * dp[i - 1]) / m;
    }
    M[n - 1] = dp[n - 1];
    for (let i = n - 2; i >= 0; i--) M[i] = dp[i] - cp[i] * M[i + 1];
    return M;
  }
  const curves = /* @__PURE__ */ new WeakMap();
  function curve(d) {
    d = stationRoute(d);
    if (curves.has(d)) return curves.get(d);
    const p = d.p, n = p.length, ox = p[0][0], oy = p[0][1];
    const S = new Float64Array(n), X = new Float64Array(n), Y = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      S[i] = p[i][3];
      X[i] = p[i][0] - ox;
      Y[i] = p[i][1] - oy;
    }
    const [[ax, ay], [bx, by]] = d.ends, MX = second(S, X, ax, bx), MY = second(S, Y, ay, by);
    const at = (s, rel) => {
      let lo = 0, hi = n - 1;
      while (lo + 1 < hi) {
        const k2 = lo + hi >> 1;
        if (S[k2] <= s) lo = k2;
        else hi = k2;
      }
      const q2 = p[lo], w = p[lo + 1], z = q2[2] + Math.max(0, Math.min(1, (s - S[lo]) / (S[lo + 1] - S[lo] || 1))) * (w[2] - q2[2]);
      if (s < S[0]) return [p[0][0] + ax * (s - S[0]), p[0][1] + ay * (s - S[0]), z, rel, q2[4]];
      if (s > S[n - 1]) return [p[n - 1][0] + bx * (s - S[n - 1]), p[n - 1][1] + by * (s - S[n - 1]), z, rel, q2[4]];
      const h = S[lo + 1] - S[lo], b = (s - S[lo]) / h, a = 1 - b, k = h * h / 6;
      return [
        ox + a * X[lo] + b * X[lo + 1] + ((a * a * a - a) * MX[lo] + (b * b * b - b) * MX[lo + 1]) * k,
        oy + a * Y[lo] + b * Y[lo + 1] + ((a * a * a - a) * MY[lo] + (b * b * b - b) * MY[lo + 1]) * k,
        z,
        rel,
        q2[4]
      ];
    };
    curves.set(d, at);
    return at;
  }
  function position(p, route, a, f) {
    const d = lineData(route.id);
    if (!d || p !== (d.c || d.p) || !d.ends) return f;
    const at = curve(d), base = a.s;
    return (s) => at(s + base, s);
  }
  globalThis.curve90 = { version: "a5", dir, dirsFor: (id) => index[id] ? [dir] : [], path, physical, position, curve };
})();
