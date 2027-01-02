(() => {
  const q = new URLSearchParams(location.search);
  const on = (k) => q.get(k) !== "0";
  const F = { open: on("open90"), deck: on("deck90"), under: on("under90"), fence: on("fence90"), rail: on("rail90"), wire: on("wire90") };
  const low = q.get("quality") === "low";
  const BRANCH = /^(tra-(pingxi|shenao|jiji)|afr-|tsc-)/;
  const B = globalThis.b90 = { F, low, cur: null, zones: [], runs: [], cx: [], crossAll: [], cutHits: [], audit: [], stats: {}, meshes: [] };
  // 車包進一個站間就先蓋好下一個站間，兩邊的路段輪流蓋，資料要各存一份。here 是正在蓋的那一個，B.cur 是最後開蓋的那一個。
  let here = null;
  const kept = /* @__PURE__ */ new WeakMap();
  // 車包的軌道取樣點 → 那一段隧道襯的左右寬、半徑與洞頂高，街道模組用來把洞裡的路與車拿掉
  const bores = /* @__PURE__ */ new WeakMap(), lining = { mountain_rail: [3, 7], box: [2.75, 6.5], shield: [2.8, 4.6], narrow: [2.1, 4.5], mountain: [2.5, 5.1] };
  B.bore = (p) => bores.get(p);
  const fam = (st) => st.family;
  const edgeOf = (st) => {
    const f = st.family, S1 = st.rubber ? 1.86 : f === "forest" ? 1.31 : f === "tram" ? 1.66 : f === "hsr" ? 2.35 : 2.05;
    return S1 + (f === "hsr" ? 0.53 : f === "tram" ? 0.55 : 0.23);
  };
  const halfOf = (st) => Math.max(st.cap || 0, st.back || 0, st.front || 0);
  const outerZ = (st) => st.d + Math.min(6.7, Math.max(2.6, st.w || 5.8));
  function frame(trip, s) {
    const p = trip.at(s), g = trip.angle(s);
    return { x: p.x, y: p.y, z: p.z, cs: Math.cos(g), sn: Math.sin(g) };
  }
  const lateralOf = (f, x, z) => (x - f.x) * f.cs - (z - f.z) * f.sn;
  function runsOf(trip) {
    const st = trip.style, out = [];
    for (let s = -256; s <= st.trackEnd; s += 2) {
      const k = trip.kind(s), r = out.at(-1);
      if (r && r.k === k) r.s1 = s;
      else out.push({ k, s0: s, s1: s });
    }
    return out;
  }
  const runAt = (s) => here.runs.find((r) => s >= r.s0 - 1 && s <= r.s1 + 1);
  B.begin = (scene, trip) => {
    const st = trip.style, gauge = st.gauge;
    const S = here = {
      trip, zones: [], gaps: /* @__PURE__ */ new Map(), fresh: false,
      edge: edgeOf(st), contact: st.family === "hsr" ? 5.3 : st.family === "tram" ? 4.9 : 5.1,
      runs: runsOf(trip), cx: B.crossAll.filter((c) => match(trip, c))
    };
    kept.set(trip, S).set(st, S);
    // 車包每畫一格軌道、架線與側牆之前都先問這個站間的軌距，趁這時換成它的資料
    st.gauge = (t) => (here = S, gauge(t));
    const { zones, edge, contact, runs, cx } = S;
    Object.assign(B, { cur: trip, scene, secMap: null, meshes: [], zones, edge, contact, runs, cx });
    S.turnouts = F.rail && !st.rubber && trip.physical?.parallel ? turnoutLinks(trip) : [];
    if (!F.deck) return;
    for (const sta of [st.from, st.to]) {
      if (!sta || sta.side == null || !sta.d) continue;
      const half = halfOf(sta);
      let n = 0, up = 0;
      for (let s = sta.s - half; s <= sta.s + half; s += 4) {
        n++;
        if (trip.kind(s) === 1) up++;
      }
      if (!n || up / n < 0.5) continue;
      const K = sta.side, Z = outerZ(sta);
      const f0 = frame(trip, sta.s);
      let island = null;
      for (const nb of st.neighbors(sta.s, { cs: f0.cs, sn: f0.sn, y: f0.y })) {
        const L = lateralOf(f0, nb.x, nb.z);
        if (L * K > 0 && Math.abs(L) > Z - 0.8 && Math.abs(L) < Z + 6) island = Math.min(island ?? 99, Math.abs(L));
      }
      const outer = island != null ? island - S.edge : Z + 0.05;
      const run = runAt(sta.s);
      const s0 = 2 * Math.floor(Math.max(run ? run.s0 : -1e9, sta.s - half) / 2), s1 = 2 * Math.ceil(Math.min(run ? run.s1 : 1e9, sta.s + half) / 2);
      if (s1 - s0 < 20) continue;
      S.zones.push({ name: sta.name || "", s: sta.s, K, Z, half, outer, island: island != null, s0, s1, c0: s0, c1: s1 });
    }
  };
  const smooth = (t) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  function outerAt(z, s) {
    if (s >= z.c0 && s <= z.c1) return z.outer;
    const t = s < z.c0 ? (s - z.s0) / Math.max(1, z.c0 - z.s0) : (z.s1 - s) / Math.max(1, z.s1 - z.c1);
    return here.edge + (z.outer - here.edge) * smooth(t);
  }
  B.outerAt = outerAt;
  B.secs = (M, scene, trip) => {
    if (trip === B.cur) B.secMap = M;
    globalThis.RideCrossovers?.buffers?.(M, trip);
  };
  B.wlog = /* @__PURE__ */ new Map();
  B.wall = (x1, t1, c, skip0) => {
    const r = wall0(x1, t1, c, skip0);
    if (here && c.p && c.deck) seam(x1, t1, c, r);
    if (here && c.p) {
      here.fresh = true;
      const L = c.p.delta == null ? 0 : Math.round(lateralOf(frame(here.trip, x1), c.p.x, c.p.z));
      const k = L + "|" + t1;
      if (!B.wlog.has(k)) B.wlog.set(k, /* @__PURE__ */ new Map());
      B.wlog.get(k).set(Math.round(x1), [skip0 ? 0 : 1, r ? 0 : 1]);
    }
    return r;
  };
  function isolated(col) {
    let n = 0;
    for (const m of B.wlog.values()) {
      const ss = [...m.keys()].sort((a, b) => a - b);
      let run = 0, prev = null, open = false, start = 0;
      const flush = (end) => {
        if (open && end - start + 2 < 10 && m.has(start - 2) && m.has(end + 2)) n++;
      };
      for (const s of ss) {
        const on2 = m.get(s)[col] === 1;
        const cont = prev != null && s - prev <= 2;
        if (on2 && (!open || !cont)) {
          flush(prev);
          open = true;
          start = s;
        }
        if (!on2 && open) {
          flush(prev);
          open = false;
        }
        prev = s;
      }
      flush(prev);
    }
    return n;
  }
  function wall0(x1, t1, c, skip0) {
    // 渡線中央不立護牆，最外兩側的橋緣照舊。
    if (c.p?.crossing30 || c.p?.inside30 === t1) return true;
    if (!here) return skip0;
    // 外側岔軌的橋緣跟著岔軌收窄。這段若再畫本線護牆，會直接切到旁軌。
    if (c.p?.delta == null && here.turnouts.some(t => t.outer === t1 && t.lo <= x1 && x1 < t.hi)) return true;
    if (skip0) {
      const onlyNb = c.E === t1 && c.E !== 2 && !(c.g && t1 === c.g.side);
      if (!(F.fence && onlyNb)) return true;
      if (inner(x1, t1, c)) return true;
      B.stats.innerFill = (B.stats.innerFill || 0) + 1;
    } else if (F.fence && inner(x1, t1, c)) return true;
    if (F.deck && here.zones.length) {
      const p = c.p, isMain = p.delta == null;
      for (const z of here.zones) {
        if (x1 < z.s0 - 0.01 || x1 > z.s1 - 1.99) continue;
        let L;
        if (isMain) L = t1 * here.edge;
        else {
          const f = frame(here.trip, x1);
          L = lateralOf(f, p.x + p.cs * t1 * here.edge, p.z - p.sn * t1 * here.edge);
        }
        if (L * z.K > 0 && Math.abs(L) < outerAt(z, x1) + 0.35) {
          B.stats.wallSkip = (B.stats.wallSkip || 0) + 1;
          return true;
        }
      }
    }
    if (F.rail && !c.hsr && !c.rub && /^(tra|forest)$/.test(here.trip.style.family)) {
      const r = runAt(x1), len = r && r.k === 1 ? r.s1 - r.s0 : 1e9;
      if (len < 400 || BRANCH.test(here.trip.id) && len < 1e3) {
        const a = c.a, t = t1, S = c.span, K = c.dark;
        S(K, a + 0.02 * t, -1.23, a + 0.02 * t, -0.36, "#56605f");
        S(K, a - 0.035 * t, 0.64, a + 0.035 * t, 0.64, "#7d8887"), S(K, a, 0.58, a, 0.64, "#5d6766");
        S(K, a, 0.17, a, 0.22, "#5d6766");
        c.box.add(c.p, c.ang, a, 0.13, 0, 0.06, 1.02, 0.06, "#5f6a69");
        if (!B.low) {
          S(K, a - 0.45 * t, -1.21, a - 0.45 * t, -1.98, "#4c5655"), S(K, a - 0.45 * t - 0.17, -1.98, a - 0.45 * t + 0.17, -1.98, "#3f4847");
        }
        B.stats.rail = (B.stats.rail || 0) + 1;
        return true;
      }
    }
    return false;
  }
  function match(trip, c) {
    if (c.s < -400 || c.s > trip.style.trackEnd + 400) return false;
    const p = trip.at(c.s);
    if (Math.hypot(p.x - c.x, p.z - c.z) >= 4) return false;
    const p0 = trip.at(c.s - 5), p1 = trip.at(c.s + 5), tx = p1.x - p0.x, tz = p1.z - p0.z;
    const cos = Math.abs(tx * c.rx + tz * c.rz) / (Math.hypot(tx, tz) * Math.hypot(c.rx, c.rz) || 1);
    return cos < Math.cos(20 * Math.PI / 180);
  }
  B.cross = (ds, W, O, Y) => {
    if (!F.wire) return;
    const s = ds.s90?.(), A = ds.p90?.();
    if (s == null || !A) return;
    const under = Math.min(O.top, Y.top) - 1.3 - W;
    const c = { s, x: A[0], z: A[1], under, top: W, rx: Y.x - O.x, rz: -(Y.y - O.y) };
    if (B.crossAll.some((o) => Math.abs(o.s - s) < 3 && Math.hypot(o.x - c.x, o.z - c.z) < 3)) return;
    B.crossAll.push(c);
    if (B.crossAll.length > 4e3) B.crossAll.splice(0, 1e3);
    if (B.cur && match(B.cur, c)) {
      B.cx.push(c);
      const M = B.secMap;
      if (M) for (const [k, g] of [...M]) {
        if ((k + 1) * 128 < s - 60 || k * 128 > s + 60) continue;
        g.parent?.remove(g);
        for (const ch of g.children) ch.isInstancedMesh ? ch.dispose() : ch.geometry.dispose();
        M.delete(k);
      }
    }
  };
  const HW = 16;
  B.wcap = (s) => {
    if (!F.wire || !here?.cx.length || s == null) return void 0;
    let cap = 1 / 0;
    for (const c of here.cx) {
      const d = Math.abs(s - c.s);
      if (d > HW + 50) continue;
      const v = c.under - 0.3 + Math.max(0, d - HW) * 0.03;
      cap = Math.min(cap, v);
    }
    return cap === 1 / 0 ? void 0 : Math.max(cap, here.contact + 0.18);
  };
  B.nomast = (s) => F.wire && !!here && here.cx.some((c) => Math.abs(s - c.s) < HW + 3);
  B.cut = (cv, M, st, T, D) => {
    if (!F.under || !st?.from) return null;
    const a = Math.min(cv[4], M[4]), b = Math.max(cv[4], M[4]);
    // 地面至少挖到跟隧道襯一樣寬，不然洞裡會留一塊山壁
    const trip = kept.get(st)?.trip, bore = trip?.open134;
    let L = T, R = D;
    if (bore) for (let s = 2 * Math.floor(a / 2); s < b + 2; s += 2) {
      const o = bore(s);
      L = Math.max(L, -o.lo), R = Math.max(R, o.hi);
    }
    if (trip) {
      const g = trip.angle(cv[4]), [r, top] = lining[st.tunnel] || lining.mountain;
      bores.set(cv, { x: cv[0], z: cv[1], cs: Math.cos(g), sn: Math.sin(g), lo: -L - r, hi: R + r, top });
    }
    for (const sta of [st.from, st.to]) {
      if (!sta) continue;
      const half = halfOf(sta);
      if (b < sta.s - half - 8 || a > sta.s + half + 8) continue;
      const ext = Math.max(outerZ(sta) + 1.6, 9.5) - 3.46;
      const h = st.family === "hsr" ? 8.4 : 7.8;
      B.cutHits.push({ id: B.cur?.id, sta: sta.name, s: a });
      return [Math.max(L, ext), Math.max(R, ext), h];
    }
    return L > T || R > D ? [L, R, /^(mountain_rail|box)$/.test(st.tunnel) ? 7.21 : 5.64] : null;
  };
  function kit(scene) {
    let mesh = null, tex = null;
    let via = null;
    scene.traverse((o) => {
      if (!via && o.name === "viaduct" && o.isMesh && !o.isInstancedMesh && o.material?.map) via = o.material;
      if (!mesh && o.isMesh && !o.isInstancedMesh && o.material?.vertexColors && o.geometry?.attributes?.color && o.material.type === "MeshLambertMaterial") mesh = o;
      const m = o.material?.map;
      if (!tex && m?.image instanceof HTMLCanvasElement) tex = m;
    });
    return { mesh, tex, via };
  }
  function builder() {
    const pos = [], col = [], uv = [], idx = [];
    const c = { r: 1, g: 1, b: 1 };
    const setc = (h) => {
      const n = parseInt(h.slice(1), 16);
      c.r = (n >> 16 & 255) / 255;
      c.g = (n >> 8 & 255) / 255;
      c.b = (n & 255) / 255;
      c.r **= 2.2;
      c.g **= 2.2;
      c.b **= 2.2;
    };
    return {
      // 沿 s 的條帶：每個取樣點兩頂點（lat0,h0）→（lat1,h1）
      strip(frames, f0, f1, color, uvf) {
        const two = Array.isArray(color) ? color : [color, color];
        setc(two[0]);
        const c0 = { ...c };
        setc(two[1]);
        const c1 = { ...c };
        const base = pos.length / 3;
        frames.forEach((fr, i) => {
          const [a0, h0] = f0(fr), [a1, h1] = f1(fr);
          pos.push(fr.x + fr.cs * a0, fr.y + h0, fr.z - fr.sn * a0, fr.x + fr.cs * a1, fr.y + h1, fr.z - fr.sn * a1);
          col.push(c0.r, c0.g, c0.b, c1.r, c1.g, c1.b);
          const u = uvf ? uvf(fr) : [0, 0, 0, 0];
          uv.push(...u);
          if (i) {
            const b = base + 2 * i;
            idx.push(b - 2, b - 1, b, b, b - 1, b + 1);
          }
        });
      },
      // 盒子：在 fr 的局部座標，橫向 a0～a1、高 h0～h1、沿線 -l～+l
      quad(fr, pts, color) {
        const cs = Array.isArray(color) ? color : [color, color, color, color];
        const base = pos.length / 3;
        pts.forEach(([a, h, u, v], i) => {
          setc(cs[i]);
          pos.push(fr.x + fr.cs * a, fr.y + h, fr.z - fr.sn * a);
          col.push(c.r, c.g, c.b);
          uv.push(u, v);
        });
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      },
      box(fr, a0, a1, h0, h1, l, color, vr) {
        setc(color);
        const ts = [-fr.sn, 0, -fr.cs];
        const P = (a, h, t) => [fr.x + fr.cs * a + ts[0] * t, fr.y + h, fr.z - fr.sn * a + ts[2] * t];
        const v = [];
        for (const t of [-l, l]) for (const h of [h0, h1]) for (const a of [a0, a1]) v.push(P(a, h, t));
        const base = pos.length / 3;
        v.forEach((p, i) => {
          pos.push(...p);
          col.push(c.r, c.g, c.b);
          uv.push((i & 1 ? Math.abs(a1 - a0) : 0) / 7.68 + (i & 4 ? 2 * l / 7.68 : 0), vr ? vr[i >> 1 & 1] : 0);
        });
        for (const [a, b, cc, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) idx.push(base + a, base + b, base + cc, base + a, base + cc, base + d);
      },
      pos,
      col,
      uv,
      idx
    };
  }
  function finish(k, b, mat, name, scene) {
    if (!b.idx.length) return null;
    const G = k.mesh.geometry.constructor, A = k.mesh.geometry.attributes.position.constructor;
    const g = new G();
    g.setAttribute("position", new A(new Float32Array(b.pos), 3));
    g.setAttribute("color", new A(new Float32Array(b.col), 3));
    g.setAttribute("uv", new A(new Float32Array(b.uv), 2));
    g.setIndex(b.idx);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const m = new k.mesh.constructor(g, mat);
    m.name = name;
    m.receiveShadow = true;
    scene.add(m);
    if (here.trip === B.cur) B.meshes.push(m);
    return m;
  }
  function samples(trip, s0, s1, step, keep) {
    const out = [];
    for (let s = s0; s <= s1 + 1e-6; s += step) if (!keep || keep(s)) {
      const f = frame(trip, s);
      f.s = s;
      out.push(f);
    }
    return out;
  }
  const GAP = 7.25, MINRUN = 10;
  function gapAt(trip, s, L0, t1, y0) {
    const { gaps } = here, k = Math.round(L0 * 2) + "|" + t1 + "|" + s;
    if (gaps.has(k)) return gaps.get(k);
    const f = frame(trip, s);
    let g = 1e9;
    for (const t of tracksAt(trip, s, f)) {
      const d = (t.L - L0) * t1;
      if (d > 1.45 && Math.abs((t.dy || 0) - y0) < 1.75) g = Math.min(g, d);
    }
    gaps.set(k, g);
    return g;
  }
  function inner(x1, t1, c) {
    const { trip } = here, p = c.p;
    // 前後站畫到場景邊緣為止，兩股中間一樣不該有牆；只看站間的話，停車時會看到牆從月台中間冒出來
    const from = -256, till = trip.style.trackEnd;
    if (x1 < from || x1 > till) return false;
    let L0 = 0, y0 = 0;
    if (p.delta != null) {
      const f = frame(trip, x1);
      L0 = lateralOf(f, p.x, p.z);
      y0 = p.y - f.y;
    }
    const near = (s) => gapAt(trip, s, L0, t1, y0) < GAP;
    B.stats.innerAll = (B.stats.innerAll || 0) + 1;
    if (near(x1)) {
      B.stats.innerNear = (B.stats.innerNear || 0) + 1;
      return true;
    }
    let a = x1, b = x1;
    while (a > x1 - MINRUN && a - 2 >= from && !near(a - 2)) a -= 2;
    while (b < x1 + MINRUN && b + 2 <= till && !near(b + 2)) b += 2;
    if (b - a + 2 < MINRUN) {
      B.stats.innerShort = (B.stats.innerShort || 0) + 1;
      return true;
    }
    const ph = c.rub ? 0.83 : c.hsr ? 1.33 : 1.02;
    if (x1 - 2 >= from && near(x1 - 2) || x1 + 2 <= till && near(x1 + 2)) {
      c.box.add(c.p, c.ang, c.a + 0.085 * t1, (ph - 0.37) / 2, near(x1 - 2) ? -0.9 : 0.9, 0.17, ph + 0.37, 0.12, "#c4c5c0");
      B.stats.innerCap = (B.stats.innerCap || 0) + 1;
    }
    return false;
  }
  // 兩股都在橋上、中間不立護牆時，間距比兩片橋面寬就會留一條看得到地面的縫，補一片橋面接起來。
  // 車包逐股呼叫 wall，先左後右；高鐵的包有時跳過其中一側。同一里程先畫過的股道記在 here.row。
  function seam(x1, t1, c, skipped) {
    const { trip, edge } = here, f = frame(trip, x1), main = c.p.delta == null, L = main ? 0 : lateralOf(f, c.p.x, c.p.z), y = main ? 0 : c.p.y - f.y;
    if (main && t1 < 0 || here.row?.x1 !== x1) here.row = { x1, decks: [] };
    const { decks } = here.row;
    let me = decks.at(-1);
    if (me?.L !== L || me.right !== void 0) decks.push(me = { L, y });
    me[t1 < 0 ? "left" : "right"] = skipped;
    if (t1 < 0) return;
    for (const it of decks) {
      const d = it.L - L, far = Math.abs(d), dy = it.y - y, between = (x) => (x - L) * (it.L - x) > 0 && Math.min(Math.abs(x - L), Math.abs(it.L - x)) > 1;
      if (far < 2 * edge + 0.02 || far > 9 || Math.abs(dy) > 1.75 || !(d > 0 ? me.right && it.left : me.left && it.right)) continue;
      if (decks.some((q) => between(q.L)) || trip.style.neighbors(x1, { cs: f.cs, sn: f.sn, y: f.y }).some((n) => n.type?.kind !== 1 && between(lateralOf(f, n.x, n.z)))) continue;
      // 高架站的月台橋面已經從這股鋪到隔壁
      const mid = (L + it.L) / 2;
      if (here.zones.some((z) => x1 >= z.s0 - 0.01 && x1 <= z.s1 - 1.99 && mid * z.K > 0 && Math.abs(mid) < outerAt(z, x1) + 0.35)) continue;
      // 兩端各塞進橋面底下一點，間距逐段變化時才不會露出細縫。高低差半公尺以上的照低的那片鋪平，到高的那片側面再立起來
      const e = edge * Math.sign(d), step = Math.abs(dy) > 0.5, low = Math.min(0, dy);
      const a = [e, step ? low : 0], b = [d - e, step ? low : dy], [l, r] = d > 0 ? [a, b] : [b, a];
      c.span(c.deck, l[0] - 0.1, l[1] - 0.41, r[0] + 0.1, r[1] - 0.41, "#a7a69e", 1163, 910);
      c.span(c.dark, l[0], l[1] - 1.21, r[0], r[1] - 1.21, "#615f58");
      if (step) c.span(c.deck, dy > 0 ? b[0] : a[0], low - 0.41, dy > 0 ? b[0] : a[0], low + Math.abs(dy) - 1.15, "#afa99e", 1250, 899);
      // 洞內地板比橋面高約一掌，交界沒有立面會從底下看到外面。封板藏在洞內地板下，從橋上看得到、洞裡看不到
      const top = c.hsr ? -0.27 : -0.32;
      for (const [ahead, at] of [[3, -2.03], [-1, 0.03]]) if (!step && trip.kind(x1 + ahead) === 2) c.box.add(c.p, c.ang, d / 2, top - 0.2, at, far + 2 * edge, 0.4, 0.04, "#68635d");
      B.stats.seam = (B.stats.seam || 0) + 1;
    }
  }
  function tracksAt(trip, s, f) {
    const r = [{ L: 0, main: true }];
    for (const nb of trip.style.neighbors(s, { cs: f.cs, sn: f.sn, y: f.y })) r.push({ L: lateralOf(f, nb.x, nb.z), dy: nb.y - f.y });
    return r;
  }
  const RV = (r) => 1 - r / 1536;
  function deck(scene, trip, k) {
    const fam2 = trip.style.family, hsr = fam2 === "hsr", ph = trip.style.rubber ? 0.83 : hsr ? 1.33 : 1.02;
    for (const z of here.zones) {
      const b = builder(), K = z.K, E = here.edge;
      const fr = samples(trip, z.s0, z.s1, 2).map((f) => (f.o = outerAt(z, f.s), f));
      const U = (f) => f.s / 7.68;
      const W2 = 2 * E, nT = Math.max(1, Math.ceil((z.outer - E) / W2));
      for (let i = 0; i < nT; i++) {
        const at = (f, j) => E + Math.min(f.o - E, (i + j) * W2 * (f.o - E) / (nT * W2) * 1);
        const lat0 = (f) => E + (f.o - E) * i / nT, lat1 = (f) => E + (f.o - E) * (i + 1) / nT;
        const r1 = (f) => 1163 + (lat1(f) - lat0(f)) * (910 - 1163) / W2;
        b.strip(fr, (f) => [K * lat0(f), -0.38], (f) => [K * lat1(f), -0.38], "#a7a69e", (f) => [U(f), RV(1163), U(f), RV(r1(f))]);
      }
      if (!z.island) b.strip(fr, (f) => [K * (f.o - 0.45), -0.375], (f) => [K * f.o, -0.375], ["#a7a69e", "#5f5d57"], (f) => [U(f), RV(1e3), U(f), RV(1040)]);
      b.strip(fr, (f) => [K * f.o, -1.21], (f) => [K * E, -1.21], "#615f58", (f) => [U(f), RV(880), U(f), RV(880)]);
      b.strip(fr, (f) => [K * f.o, -1.21], (f) => [K * f.o, -0.35], "#afa99e", (f) => [U(f), RV(1250), U(f), RV(899)]);
      if (!z.island) {
        b.strip(fr, (f) => [K * f.o, -0.37], (f) => [K * f.o, ph], "#d0d3d1", (f) => [U(f), RV(1250), U(f), RV(898)]);
        b.strip(fr, (f) => [K * (f.o + 0.2), -1.21], (f) => [K * (f.o + 0.2), ph], "#c3c4c0", (f) => [U(f), RV(1250), U(f), RV(898)]);
        b.strip(fr, (f) => [K * f.o, ph], (f) => [K * (f.o + 0.2), ph], "#dfe1d9", (f) => [U(f), RV(1240), U(f), RV(1236)]);
        b.strip(fr, (f) => [K * f.o, -1.21], (f) => [K * (f.o + 0.2), -1.21], "#615f58", (f) => [U(f), RV(880), U(f), RV(880)]);
      }
      if (!B.low) {
        for (const w of [0.32, 0.76]) {
          const lat = (f) => E + (f.o - E) * w;
          b.strip(fr, (f) => [K * (lat(f) - 0.3), -1.21], (f) => [K * (lat(f) - 0.3), -2.25], "#9e998e", (f) => [U(f), RV(1250), U(f), RV(1150)]);
          b.strip(fr, (f) => [K * (lat(f) + 0.3), -2.25], (f) => [K * (lat(f) + 0.3), -1.21], "#8f8a80", (f) => [U(f), RV(1150), U(f), RV(1250)]);
          b.strip(fr, (f) => [K * (lat(f) - 0.3), -2.25], (f) => [K * (lat(f) + 0.3), -2.25], "#77736b", (f) => [U(f), RV(880), U(f), RV(880)]);
        }
      }
      for (let s = z.c0 + 4; s <= z.c1 - 2; s += 30) {
        const f = frame(trip, s), o = outerAt(z, s);
        const lo = K > 0 ? -E * 0.6 : -o - (z.island ? 0 : 0.2), hi = K > 0 ? o + (z.island ? 0 : 0.2) : E * 0.6;
        b.box(f, lo, hi, -2.65, -1.21, 0.8, "#aea99d", [RV(1250), RV(1100)]);
        if (o - E > 2) {
          const m2 = K * (E + o) / 2;
          b.box(f, m2 - 0.7, m2 + 0.7, -45, -2.65, 0.7, "#b4afa4", [RV(1250), RV(898)]);
        }
      }
      if (!z.island) for (const e of [z.s0, z.s1]) {
        const f = frame(trip, e), u0 = E / 7.68, u1 = (z.outer + 0.2) / 7.68;
        if (tracksAt(trip, e, f).some((t) => !t.main && t.L * K > 0 && Math.abs(t.L) > E - 1.9 && Math.abs(t.L) < z.outer + 2.1)) {
          B.stats.endSkip = (B.stats.endSkip || 0) + 1;
          continue;
        }
        b.quad(f, [[K * E, -1.21, u0, RV(1250)], [K * (z.outer + 0.2), -1.21, u1, RV(1250)], [K * (z.outer + 0.2), ph, u1, RV(898)], [K * E, ph, u0, RV(898)]], "#d0d3d1");
      }
      const sta = [trip.style.from, trip.style.to].find((a) => Math.abs(a.s - z.s) < 1);
      const J = sta?.h ?? 1.08, d = sta?.d ?? 1.78;
      for (const e of [-1, 1]) {
        const f = frame(trip, z.s + e * (z.half + 0.04));
        const u0 = d / 7.68, u1 = z.Z / 7.68;
        b.quad(f, [[K * d, -0.41, u0, RV(1250)], [K * z.Z, -0.41, u1, RV(1250)], [K * z.Z, -0.38 + 0.5, u1, RV(1180)], [K * d, -0.38 + 0.5, u0, RV(1180)]], ["#5a5853", "#5a5853", "#b9b6ad", "#b9b6ad"]);
        b.quad(f, [[K * d, 0.12, u0, RV(1180)], [K * z.Z, 0.12, u1, RV(1180)], [K * z.Z, J, u1, RV(1060)], [K * d, J, u0, RV(1060)]], "#b9b6ad");
      }
      const m = finish(k, b, k.via, "deck90", scene);
      // 高鐵同一月台段的所有頂點共用軌跡取樣。逐段釋放，避免跨站或跨方向重用。
      const probes = hsr && /^thsr-main-[ab]$/.test(trip.id) ? { coarse: [], fine: new Map() } : null;
      // 逐點自檢要上百毫秒，會讓換場景頓一下，測試時加 audit90=1 才做
      let bad = 0;
      if (q.get("audit90") === "1") for (let i = 0; i < b.pos.length; i += 3) {
        const s = nearestS(trip, b.pos[i], b.pos[i + 2], z.s0, z.s1, probes);
        const f = frame(trip, s), L = lateralOf(f, b.pos[i], b.pos[i + 2]), h = b.pos[i + 1] - f.y;
        for (const t of tracksAt(trip, s, f)) if (Math.abs(L - t.L) < 1.9 && h > -0.2 + (t.dy || 0) && h < 4.6 + (t.dy || 0)) bad++;
        if (Math.abs(s - z.s) < z.half - 0.5 && L * K > 0 && Math.abs(L) > d + 0.05 && Math.abs(L) < z.Z - 0.02 && h > J + 0.02 && h < J + 2.2) bad++;
      }
      B.audit.push({ kind: "deck90", id: trip.id, sta: z.name, verts: b.pos.length / 3, bad, tri: b.idx.length / 3 });
    }
  }
  function sampleXZ(trip, s) {
    const p = trip.at(s);
    return { x: p.x, z: p.z };
  }
  function nearestS(trip, x, zz, a, b, probes) {
    let best = a, bd = 1e18;
    // 依原順序逐點選最近值，等距時沿用第一點。細查的上限跟著 best 移動，不預先截斷。
    for (let s = a - 20, i = 0; s <= b + 20; s += 2, i++) {
      const p = probes ? (probes.coarse[i] ??= sampleXZ(trip, s)) : trip.at(s);
      const d = (p.x - x) ** 2 + (p.z - zz) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    for (let s = best - 2; s <= best + 2; s += 0.25) {
      let p = probes?.fine.get(s);
      if (!p) {
        p = probes ? sampleXZ(trip, s) : trip.at(s);
        probes?.fine.set(s, p);
      }
      const d = (p.x - x) ** 2 + (p.z - zz) ** 2;
      if (d < bd) {
        bd = d;
        best = s;
      }
    }
    return best;
  }
  function fence(scene, trip, k) {
    const st = trip.style;
    if (!(st.family === "metro") || st.rubber) return;
    const stations = [st.from, st.to].filter(Boolean);
    const kindChanges = [];
    for (let i = 1; i < here.runs.length; i++) kindChanges.push(here.runs[i].s0);
    const ok = (s) => trip.kind(s) === 0 && stations.every((a) => Math.abs(s - a.s) > halfOf(a) + 6) && kindChanges.every((c) => Math.abs(s - c) > 24) && s >= 0 && s <= st.length;
    const b = builder(), net = builder();
    let len = 0, minMain = 1e9, minNb = 1e9;
    for (const sgn of [-1, 1]) {
      const raw = [];
      for (let s = 0; s <= st.length; s += 16) {
        if (!ok(s)) {
          raw.push(null);
          continue;
        }
        const f = frame(trip, s);
        let far = 0;
        for (const t of tracksAt(trip, s, f)) if (t.L * sgn > 0 && Math.abs(t.L) < 12 && Math.abs(t.dy || 0) < 1.5) far = Math.max(far, Math.abs(t.L));
        raw.push({ s, f, far });
      }
      const offs = raw.map((r, i) => {
        if (!r) return null;
        let far = 0;
        for (let j = Math.max(0, i - 2); j <= Math.min(raw.length - 1, i + 2); j++) if (raw[j]) far = Math.max(far, raw[j].far);
        return far ? far + 3.3 : 3.6;
      });
      let run = [];
      const flush = () => {
        if (run.length > 2) {
          b.strip(run, (f) => [sgn * f.off, -1.5], (f) => [sgn * f.off, -0.5], "#a3a19a");
          b.strip(run, (f) => [sgn * (f.off + 0.06), 1.1], (f) => [sgn * (f.off + 0.06), 1.17], "#5c6663");
          for (const f of run) b.quad(f, [[sgn * (f.off - 0.02), -0.5, 0, 0], [sgn * (f.off + 0.12), -0.5, 0, 0], [sgn * (f.off + 0.12), 1.17, 0, 0], [sgn * (f.off - 0.02), 1.17, 0, 0]], "#5f6a69");
          net.strip(run, (f) => [sgn * (f.off + 0.06), -0.5], (f) => [sgn * (f.off + 0.06), 1.1], "#ffffff");
          len += run.at(-1).s - run[0].s;
          for (const f of run) {
            for (const t of tracksAt(trip, f.s, f)) {
              const d = Math.abs(sgn * f.off - t.L);
              if (t.main) minMain = Math.min(minMain, d);
              else minNb = Math.min(minNb, d);
            }
          }
        }
        run = [];
      };
      raw.forEach((r, i) => {
        if (!r) return flush();
        r.f.s = r.s;
        r.f.off = offs[i];
        run.push(r.f);
      });
      flush();
    }
    if (!b.idx.length) return;
    finish(k, b, new k.mesh.material.constructor({ vertexColors: true, side: 2 }), "fence90", scene);
    const nm = finish(k, net, new k.mesh.material.constructor({ color: 9279636, transparent: true, opacity: 0.3, depthWrite: false, side: 2, forceSinglePass: true }), "fence90net", scene);
    if (nm) {
      nm.geometry.deleteAttribute("color");
      nm.renderOrder = 2;
    }
    B.audit.push({ kind: "fence90", id: trip.id, length: len, minMain, minNb, bad: (minMain < 3.2 ? 1 : 0) + (minNb < 2.9 ? 1 : 0), tri: b.idx.length / 3 });
  }
  function shade(scene, trip) {
    const st = trip.style;
    for (const sta of [st.from, st.to]) {
      if (!sta || trip.kind(sta.s) !== 2) continue;
      const c = trip.at(sta.s), R = halfOf(sta) + 30;
      let n = 0;
      for (const o of scene.children) {
        o.traverse((m) => {
          if (!m.isMesh || !m.castShadow || m.userData.b90shade) return;
          m.userData.b90shade = 1;
          const g = m.geometry;
          if (m.isInstancedMesh) {
            if (!m.boundingSphere) m.computeBoundingSphere?.();
          } else if (!g.boundingSphere) g.computeBoundingSphere();
          const bs = m.isInstancedMesh ? m.boundingSphere : g.boundingSphere;
          if (!bs) return;
          m.updateWorldMatrix(true, false);
          const p = bs.center.clone().applyMatrix4(m.matrixWorld);
          if (Math.hypot(p.x - c.x, p.z - c.z) < R + bs.radius && p.y < c.y + 12) {
            m.castShadow = false;
            n++;
          }
        });
      }
      B.stats.shade = (B.stats.shade || 0) + n;
    }
  }
  function underground(scene, trip, k) {
    const b = builder();
    for (const sta of [trip.style.from, trip.style.to]) {
      if (!sta || trip.kind(sta.s) !== 2) continue;
      // 地下站的外襯沿原線位延伸，只到連續隧道的最後一個斷面。
      // 車站範圍容納島式月台和對向股道，離站後漸縮，不加橫向封壁。
      const half = halfOf(sta);
      const edge = sign => {
        let s = sta.s;
        for (let d = 2; d <= half + 360; d += 2) {
          const next = sta.s + sign * d;
          if (trip.kind(next) !== 2) break;
          s = next;
        }
        return s;
      };
      // 若洞口落在站體或端部緩衝區內，保留原本開放的站體輪廓。
      const lo = edge(-1), hi = edge(1);
      if (Math.min(sta.s - lo, hi - sta.s) < half + 24) continue;
      const ff = samples(trip, lo, hi, 6);
      if (ff.length < 2) continue;
      // 看得到的股道都要在牆裡面，不讓牆從對向軌中間切過去。寬窄之間照同樣的坡度漸變。
      const tracks = ff.map(f => tracksAt(trip, f.s, f).filter(t => Math.abs(t.L) < 20 && !(Math.abs(t.dy) > 1.6)).map(t => t.L));
      const widths = side => {
        const w = ff.map((f, i) => Math.max(11, Math.min(24, 24 - (Math.abs(f.s - sta.s) - half - 24) / 2), ...tracks[i].map(L => side * L + 3.2)));
        for (let i = 1; i < w.length; i++) w[i] = Math.max(w[i], w[i - 1] - 3);
        for (let i = w.length - 2; i >= 0; i--) w[i] = Math.max(w[i], w[i + 1] - 3);
        return new Map(ff.map((f, i) => [f, side * w[i]]));
      };
      const left = widths(-1), right = widths(1);
      const base = -.9, roof = 9.8;
      for (const wall of [left, right]) b.strip(ff, f => [wall.get(f), base], f => [wall.get(f), roof], "#606265");
      b.strip(ff, f => [left.get(f), base], f => [right.get(f), base], "#333638");
      b.strip(ff, f => [left.get(f), roof], f => [right.get(f), roof], "#686a6c");
    }
    if (b.idx.length) finish(k, b, new k.mesh.material.constructor({ vertexColors: true, side: 2 }), "stationLining", scene);
}
  // 兩股中心距不足 1.45 m，車包就不再畫鄰股。只接端點原本就落在本線上的明線道岔。
  function turnoutLinks(trip) {
    const links = [], st = trip.style;
    for (const row of trip.physical.parallel) for (const dir of [-1, 1]) {
      if (row.length < 2) continue;
      const end = dir > 0 ? row[0] : row.at(-1), tip = end[3] - trip.a.s;
      if (tip < -600 || tip > st.trackEnd || trip.kind(tip) === 2) continue;
      const [x, y] = trip.position(tip);
      if (Math.hypot(x - end[0], y - end[1]) > .8) continue;
      // 跟車包同樣從站點起算，每 2 m 一格，兩端都在門檻外才是已畫出的格子。
      const joint = 2 * Math.round(tip / 2);
      const at = s => st.neighbors(s, frame(trip, s)).find(p => p.path === row);
      let start = joint;
      for (let s = joint + 2 * dir; Math.abs(s - joint) <= 128; s += 2 * dir) {
        const p = at(s);
        if (!p || Math.abs(p.delta) < .25) { start = s; continue; }
        if (Math.abs(p.delta) < 1.45 || !(Math.abs(at(s + 2 * dir)?.delta) >= 1.45)) continue;
        const main = frame(trip, s);
        if (p.type.kind === 2 || trip.kind(s) === 2 || Math.abs(p.y - main.y) > .1 || Math.abs(p.delta) > 2.25) break;
        // 高架最外側的岔軌才延伸護牆，兩股之間的橫渡線要留空。
        const side = Math.sign(p.delta), lo = Math.min(start, s), hi = Math.max(start, s);
        const outer = p.type.kind === 1 && trip.kind(s) === 1 && st.family !== "forest" &&
          !st.neighbors(s, main).some(t => t.path !== row && t.delta * side > 0 && t.delta * side < 7.25 && Math.abs(t.y - main.y) < 1.75);
        links.push({ start, s, p, main, lo, hi, outer: outer ? side : 0 });
        break;
      }
    }
    return links;
  }
  function turnouts(scene, trip, k) {
    const b = builder(), deck = builder(), st = trip.style;
    const forest = st.family === "forest", hsr = st.family === "hsr", tram = st.family === "tram";
    for (const { start, s, p, main, outer } of here.turnouts) {
      // 外端貼合車包的斷面，內端收回本線。林鐵每格三根木枕，其餘沿用原軌道的間距。
      const n = Math.abs(s - start) * (forest ? 1.5 : .5), frames = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, u = start + (s - start) * t, f = frame(trip, u);
        f.s = u;
        f.x += (p.x - main.x) * t;
        f.z += (p.z - main.z) * t;
        f.y += (p.y - main.y) * t;
        f.cs += (p.cs - main.cs) * t;
        f.sn += (p.sn - main.sn) * t;
        frames.push(f);
        if (forest && i && i < n) b.box(f, -.84, .84, -.27, -.14, .093, "#594838");
      }
      const span = (a, h, c, z, color) => b.strip(frames, () => [a, h], () => [c, z], color);
      if (outer) {
        const edge = outer * here.edge, ph = hsr ? 1.33 : 1.02;
        span(0, -.39, edge, -.39, "#908e85");
        deck.strip(frames, () => [edge, -1.21], () => [edge, ph], "#d0d3d1",
          f => [f.s / 7.68, RV(1250), f.s / 7.68, RV(898)]);
        span(edge, ph, edge + outer * .17, ph, "#dfe1d9");
        for (const h of [.22, .34]) span(edge - outer * .085, h, edge - outer * .085, h + .055, "#625f59");
      }
      if (forest) span(-1.18, -.268, 1.18, -.268, "#6e655d");
      if (hsr) span(-1.28, -.185, 1.28, -.185, "#b7b1a5");
      for (const sign of [-1, 1]) {
        const d = sign * (st.gauge(p.type) / 2000 + .034);
        if (forest) span(1.18 * sign, -.268, 1.77 * sign, -.67, "#64574b");
        const groove = tram && p.type.kind === 0;
        if (groove) span(d - .102, -.025, d + .102, -.025, "#343639");
        else if (!forest && !hsr) span(d - .18, -.175, d + .18, -.175, "#9b7661");
        span(d - .034, .001, d + .034, .001, groove ? "#c6c6bf" : "#e7e3d6");
        for (const edge of [d - .034, d + .034]) span(edge, .001, edge, groove ? -.044 : -.17, groove ? "#605e5a" : "#6d4937");
      }
      // 高鐵、輕軌的接觸線和承力索，與車包相同的線高、桿距及垂度。
      if (st.power(p.type) === "wire" && st.power(st.at(s)) === "wire") {
        const h = hsr ? 5.3 : tram ? 4.9 : 5.1, pitch = hsr ? 60 : tram ? 40 : 50;
        const top = f => {
          const r = 2 * (f.s / pitch - Math.floor(f.s / pitch) - .5);
          return Math.min(h + (tram ? 1 : 1.4) - (tram ? .6 : .9) * (1 - r * r), B.wcap(f.s) ?? Infinity);
        };
        for (const level of [() => h, top]) {
          b.strip(frames, f => [-.024, level(f)], f => [.024, level(f)], "#4d4240");
          b.strip(frames, f => [0, level(f) - .024], f => [0, level(f) + .024], "#4d4240");
        }
      }
    }
    const mat = new k.mesh.material.constructor({ vertexColors: true, side: 2 });
    finish(k, b, mat, "railTurnouts", scene);
    if (deck.idx.length) finish(k, deck, k.via || mat, "turnoutWall", scene);
  }
  B.mount = (scene, trip) => {
    const S = kept.get(trip);
    if (!S) return;
    globalThis.mountRideStationHalls?.(scene, trip, B, frame, lateralOf);
    const need = { deck: F.deck && S.zones.length > 0, fence: F.fence && trip.style.family === "metro" && !trip.style.rubber };
    if (F.under && [trip.style.from, trip.style.to].some((t) => t && trip.kind(t.s) === 2)) {
      need.lining = true;
      const p0 = scene.onBeforeRender;
      let fr = 0;
      scene.onBeforeRender = function(...a) {
        if (fr++ % 20 === 0) shade(scene, trip);
        return p0.apply(this, a);
      };
    }
    need.turnouts = S.turnouts.length > 0;
    need.wing = F.open && !!globalThis.b90open?.[trip.id] && q.get("wing90") !== "0";
    if (!need.deck && !need.fence && !need.wing && !need.turnouts && !need.lining) return;
    const prev = scene.onBeforeRender;
    scene.onBeforeRender = function(...a) {
      prev.apply(this, a);
      // 橋面的材質要等蓋到橋才有，其餘一開始就有。沒有新蓋的橋就不必再找
      if (!need.fence && !need.wing && !need.turnouts && !need.lining && !(need.deck && S.fresh)) return;
      S.fresh = false;
      here = S;
      const k = kit(scene);
      if (need.turnouts && k.mesh) { turnouts(scene, trip, k); need.turnouts = false; }
      if (need.lining && k.mesh) { underground(scene, trip, k); need.lining = false; }
      if (need.fence && k.mesh) {
        fence(scene, trip, k);
        need.fence = false;
      }
      if (need.deck && k.via) {
        deck(scene, trip, k);
        need.deck = false;
      }
      if (need.wing && k.mesh) {
        wing(scene, trip, k);
        need.wing = false;
      }
    };
  };
  function wing(scene, trip, k) {
    const b = builder(), st = trip.style;
    let n = 0;
    const names = (globalThis.b90open[trip.id] || []).map((x) => x[2]);
    for (const sta of [st.from, st.to]) {
      if (!sta || !names.includes(sta.name || (sta === st.from ? trip.a : trip.b)?.name)) continue;
      const lo = sta.s - halfOf(sta) - 14, hi = sta.s + halfOf(sta) + 14;
      for (let s = Math.max(-200, lo); s <= Math.min(trip.length + 200, hi); s += 1) {
        const k0 = trip.kind(s), k1 = trip.kind(s + 1);
        if (k0 === 2 === (k1 === 2)) continue;
        const d = k1 === 2 ? 1 : -1, sp = s + 0.5 + d * 0.3, f = frame(trip, sp);
        let seed = Math.round(sp * 7) >>> 0;
        const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
        const V = (t, L, h, col) => {
          const q2 = frame(trip, sp + d * t), i = b.pos.length / 3, l = 0.8 + 0.35 * rnd();
          b.pos.push(q2.x + q2.cs * L, q2.y + h, q2.z - q2.sn * L);
          b.col.push(col[0] * l, col[1] * l, col[2] * l);
          b.uv.push(0, 0);
          return i;
        };
        const T = (a, c2, e) => b.idx.push(a, c2, e);
        const grass = [0.13, 0.2, 0.05], soil = [0.2, 0.17, 0.09], rock = [0.24, 0.23, 0.19];
        for (const g of [-1, 1]) {
          b.quad(f, [[g * 2.6, -1.6, 0, 0], [g * 5.2, -1.6, 0, 0], [g * 5.2, 2.4, 0, 0], [g * 2.6, 4.6, 0, 0]], ["#5e5c52", "#5e5c52", "#8f8b7c", "#8f8b7c"]);
          b.box(f, g < 0 ? -5.3 : 2.5, g < 0 ? -2.5 : 5.3, 4.5, 4.75, 0.25, "#8a877c");
          const cols = [2.6, 5.2, 8, 11.5, 15.5, 20, 26], rows = [[-4, 0], [0, 1], [5, 1], [14, 1]];
          const H = (L, r) => {
            if (r === 0) return -1.4;
            const base = L <= 5.2 ? 4.8 - (L - 2.6) * 0.85 : 2.6 + (L - 5.2) * 0.35;
            return base + (r === 1 ? 0 : r === 2 ? 3.5 : 7) + (rnd() - 0.5) * 0.8;
          };
          const grid = rows.map(([t], r) => cols.map((L, c2) => {
            if (r === 0 && c2 < 2) return null;
            const h = r === 1 && c2 < 2 ? c2 === 0 ? 4.75 : 2.65 : H(L, r);
            return V(r === 0 ? t - (L - 5.2) * 0.25 : t, g * L, h, r === 0 ? soil : h > 9 && rnd() < 0.3 ? rock : grass);
          }));
          for (let r = 0; r + 1 < rows.length; r++) for (let c2 = 0; c2 + 1 < cols.length; c2++) {
            const a00 = grid[r][c2], a01 = grid[r][c2 + 1], a10 = grid[r + 1][c2], a11 = grid[r + 1][c2 + 1];
            if (a00 == null && a01 == null) continue;
            if (a00 == null) {
              T(a01, a11, a10);
              continue;
            }
            T(a00, a01, a11);
            T(a00, a11, a10);
          }
          T(V(0, g * 5.2, -1.6, soil), grid[0][2], grid[1][1]);
        }
        n++;
      }
    }
    if (!n) return;
    finish(k, b, new k.mesh.material.constructor({ vertexColors: true, side: 2 }), "open90wing", scene);
    B.stats.wing = n;
    B.audit.push({ kind: "open90", id: trip.id, portals: n, tri: b.idx.length / 3 });
  }
  B.phys = (t, trip) => {
    const list = F.open && globalThis.b90open?.[trip.id];
    if (!list) return t;
    const hits = list.filter(([s]) => [trip.a?.s, trip.b?.s].some((x) => x != null && Math.abs(x - s) < 1));
    if (!hits.length) return t;
    const types = t.types.slice(), runs = [];
    const open = /* @__PURE__ */ new Map();
    const typeOpen = (i) => {
      if (!open.has(i)) {
        types.push({ ...t.types[i], kind: 0, layer: null, open90: true });
        open.set(i, types.length - 1);
      }
      return open.get(i);
    };
    let src = t.runs;
    for (const [s, half] of hits) {
      const a = s - half - 4, b = s + half + 4, out = [];
      for (const r of src) {
        const [r0, r1, ti, ...rest] = r;
        if (r1 <= a || r0 >= b || t.types[ti]?.kind !== 2 && types[ti]?.kind !== 2) {
          out.push(r);
          continue;
        }
        if (r0 < a) out.push([r0, a, ti, ...rest]);
        out.push([Math.max(r0, a), Math.min(r1, b), typeOpen(ti), ...rest]);
        if (r1 > b) out.push([b, r1, ti, ...rest]);
      }
      src = out;
    }
    B.stats.open = hits.map((h) => h[2]);
    return { ...t, types, runs: src };
  };
  B.leak = (opts = {}) => {
    const trip = B.cur, scene = B.scene, R = opts.range || 300;
    const tris = [];
    scene.updateMatrixWorld(true);
    scene.traverse((m) => {
      if (!m.isMesh || m.isInstancedMesh || !m.visible || m.material?.transparent || m.material?.depthWrite === false) return;
      const g = m.geometry, P = g.attributes?.position;
      if (!P) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      if (g.boundingSphere.radius > 2500) return;
      const e = m.matrixWorld.elements, I = g.index ? g.index.array : null, n = I ? I.length : P.count;
      const w = (i) => {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
        return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
      };
      for (let i = 0; i + 2 < n; i += 3) tris.push([w(I ? I[i] : i), w(I ? I[i + 1] : i + 1), w(I ? I[i + 2] : i + 2)]);
    });
    const hit = (o, d, list) => {
      let best = Infinity;
      for (const [a, b, c] of list) {
        const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        const p = [d[1] * e2[2] - d[2] * e2[1], d[2] * e2[0] - d[0] * e2[2], d[0] * e2[1] - d[1] * e2[0]];
        const det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
        if (Math.abs(det) < 1e-9) continue;
        const inv = 1 / det, t0 = [o[0] - a[0], o[1] - a[1], o[2] - a[2]];
        const u = (t0[0] * p[0] + t0[1] * p[1] + t0[2] * p[2]) * inv;
        if (u < 0 || u > 1) continue;
        const q2 = [t0[1] * e1[2] - t0[2] * e1[1], t0[2] * e1[0] - t0[0] * e1[2], t0[0] * e1[1] - t0[1] * e1[0]];
        const v = (d[0] * q2[0] + d[1] * q2[1] + d[2] * q2[2]) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (e2[0] * q2[0] + e2[1] * q2[1] + e2[2] * q2[2]) * inv;
        if (t > 0.3 && t < best) best = t;
      }
      return best;
    };
    const out = [], ends = [];
    for (const sta of [trip.style.from, trip.style.to]) if (sta) {
      const h = halfOf(sta);
      ends.push(sta.s - h, sta.s + h);
    }
    for (const e0 of ends) for (let ds = -60; ds <= 60; ds += 20) {
      const s = e0 + ds;
      if (s < -150 || s > trip.length + 150) continue;
      const f = frame(trip, s), o = [f.x, f.y + 2.2, f.z];
      const near = tris.filter((t) => Math.min(...t.map((v) => Math.hypot(v[0] - o[0], v[2] - o[2]))) < R);
      const yaws = [];
      for (const base of [0, Math.PI]) for (let a = -50; a <= 50; a += 10) yaws.push(base + a * Math.PI / 180);
      for (const base of [Math.PI / 2, -Math.PI / 2]) for (let a = -30; a <= 30; a += 15) yaws.push(base + a * Math.PI / 180);
      for (const yw of yaws) {
        const fx = -f.sn, fz = -f.cs, lx = f.cs, lz = -f.sn;
        const hx = Math.cos(yw) * fx + Math.sin(yw) * lx, hz = Math.cos(yw) * fz + Math.sin(yw) * lz;
        let miss = null;
        for (let pd = 0; pd <= 30; pd += 3) {
          const p = pd * Math.PI / 180, d = [hx * Math.cos(p), Math.sin(p), hz * Math.cos(p)];
          const t = hit(o, d, near);
          if (t > R) {
            if (miss == null) miss = pd;
          } else if (miss != null && t > 8) {
            out.push({ s: +s.toFixed(1), yaw: Math.round(yw * 180 / Math.PI), sky: miss, solid: pd, at: +t.toFixed(1) });
            break;
          }
        }
      }
    }
    return { tris: tris.length, eyes: ends.length * 7, breaches: out.length, list: out.slice(0, 30) };
  };
  B.report = () => ({ F, id: B.cur?.id, zones: B.zones, cx: B.cx.map((c) => ({ s: +c.s.toFixed(1), under: +c.under.toFixed(2) })), cut: B.cutHits.length, audit: B.audit, stats: B.stats, runs: B.runs.filter((r) => r.k === 1).map((r) => [r.s0, r.s1]), leak: new URLSearchParams(location.search).get("leak90") === "1" ? B.leak() : void 0, innerShort: { before: isolated(0), after: isolated(1), samples: [...B.wlog.values()].reduce((a, m) => a + m.size, 0) } });
})();
