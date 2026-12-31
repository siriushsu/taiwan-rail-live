(() => {
  const q = new URLSearchParams(location.search);
  const stats = globalThis.house90Stats = { on: q.get("house90") !== "0", houses: 0, changed: 0, lower: 0, clip: 0, rot: 0, fences: 0, fenceTris: 0, oldStreetKept: 0, treesSeen: 0, treesDrop: 0, treesShrink: 0 };
  if (!stats.on) return;
  const D = globalThis.house90Data || {};
  const lin = (c) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const col = (h) => ({ r: lin(h >> 16 & 255), g: lin(h >> 8 & 255), b: lin(h & 255) });
  const WALL = [col(12104615), col(11118236), col(12894130)], CAP = col(9276034), FOOT = col(13155751);
  const HEDGE = [col(5008180), col(5798459), col(4612655)], HEDGE_TOP = [col(6982725), col(6259264)];
  function fence(o, segs, kind, seed) {
    const b = o.base, at = (x, y) => o.surfaceAt(x, y);
    let n = 0;
    for (const [x1, y1, x2, y2] of segs) {
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 0.3) continue;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux;
      const half = kind === "hedge" ? 0.34 : 0.09;
      const parts = Math.max(1, Math.ceil(len / 2.4));
      for (let k = 0; k < parts; k++) {
        const t0 = k / parts, t1 = (k + 1) / parts;
        const ax = x1 + (x2 - x1) * t0, ay = y1 + (y2 - y1) * t0, bx = x1 + (x2 - x1) * t1, by = y1 + (y2 - y1) * t1;
        const ga = at(ax, ay) - 0.25, gb = at(bx, by) - 0.25;
        const r = (seed + k * 7919 >>> 0) % 97 / 97;
        const h = kind === "hedge" ? 1.15 + 0.35 * r : 1.85;
        const P = (x, y, s, z) => [x + nx * s, z, -(y + ny * s)];
        const c = kind === "hedge" ? HEDGE[(seed + k) % 3] : WALL[(seed + k) % 3];
        const top = kind === "hedge" ? HEDGE_TOP[(seed + k) % 2] : CAP;
        b.face(P(ax, ay, -half, ga), P(bx, by, -half, gb), P(bx, by, -half, gb + h + 0.25), P(ax, ay, -half, ga + h + 0.25), c, 0.62);
        b.face(P(bx, by, half, gb), P(ax, ay, half, ga), P(ax, ay, half, ga + h + 0.25), P(bx, by, half, gb + h + 0.25), c, 0.78);
        b.face(P(ax, ay, -half, ga + h + 0.25), P(bx, by, -half, gb + h + 0.25), P(bx, by, half, gb + h + 0.25), P(ax, ay, half, ga + h + 0.25), top, 0.95);
        n += 6;
      }
    }
    return n;
  }
  // 遠一點的房子照中心點的地面落地，牆腳只多埋 1.2 公尺；蓋在陡坡上時，下坡側補一道擋土牆接到地面。近處的房子場景包自己會補（stats.deep）。
  function skirt(o) {
    const top = o.low - 1.2, R = o.ring, at = (x, z) => o.surfaceAt(x, -z);
    let c = null;
    for (let i = 0; i < R.length; i++) {
      const a = R[i], b = R[(i + 1) % R.length], low = Math.min(at(a.x, a.y), at(b.x, b.y), at((a.x + b.x) / 2, (a.y + b.y) / 2)) - 0.25;
      if (low > top - 0.3) continue;
      if (!c) {
        const w = col(o.row[1]);
        c = { r: w.r * 0.39 + FOOT.r * 0.61, g: w.g * 0.39 + FOOT.g * 0.61, b: w.b * 0.39 + FOOT.b * 0.61 };
        stats.skirts = (stats.skirts || 0) + 1;
      }
      o.base.face([b.x, low, b.y], [a.x, low, a.y], [a.x, top, a.y], [b.x, top, b.y], c, 0.65);
    }
  }
  function house(o, build, tile, idx, dist) {
    stats.houses++;
    const GA = (q) => {
      const deep = q.stats.deep || 0, k = build(q);
      if ((q.stats.deep || 0) === deep) skirt(q);
      return k;
    };
    const fl = o.src?.[1];
    if (fl) {
      const y = o.row[0] * 0.1 - 0.8, per = y / fl;
      if (per > 4.3 || per < 2.6) {
        o.src = o.src.slice();
        o.src[1] = Math.max(1, Math.round(y / 3.25));
        stats.floorFix = (stats.floorFix || 0) + 1;
      }
    }
    // 大里站旁的街屋後緣與站房重疊，沿屋側退至站房外，保留臨街立面。
    const md = tile === "E268_N2158" && idx === 43 && o.row.join(",") === "76,13616820,459,769,474,756,451,728,435,740"
      ? {...D[tile]?.[idx], ring:[459,769,474,756,458,736,443,749]}
      : D[tile]?.[idx];
    if (!md) return GA(o);
    stats.changed++;
    let row = o.row;
    const meta = o.meta ? o.meta.slice() : [true, null, "flat", null, false, null, null, ""];
    if (md.o != null && meta[7] === "oldStreet") {
      meta[7] = md.o;
      stats.mixed = (stats.mixed || 0) + 1;
    }
    const oldStreet = meta[7] === "oldStreet";
    if (md.ring || md.h != null || md.rot || md.c != null) {
      row = row.slice();
      if (md.ring) {
        row = row.slice(0, 2).concat(md.ring);
        stats.clip++;
        meta[5] = null;
        meta[6] = null;
      }
      if (md.h != null) {
        if (md.h < row[0]) stats.lower++;
        row[0] = md.h;
      }
      if (md.c != null && !oldStreet) row[1] = md.c;
      if (md.rot && !meta[5]?.length) {
        const p = row.slice(2), k2 = 2 * md.rot;
        row = row.slice(0, 2).concat(p.slice(k2), p.slice(0, k2));
        stats.rot++;
      }
      o.row = row;
      if (md.h != null && o.src?.[1]) {
        o.src = o.src.slice();
        o.src[1] = Math.max(1, Math.round((md.h * 0.1 - 0.8) / 3.25));
        stats.srcFloors = (stats.srcFloors || 0) + 1;
      }
      if (md.ring || md.rot) {
        const V = o.ring[0].constructor, ring = [];
        let sx = 0, sy = 0;
        for (let i = 2; i < row.length; i += 2) {
          const x = row[i] * 0.25, y = row[i + 1] * 0.25;
          sx += x;
          sy += y;
          ring.push(new V(x, -y));
        }
        o.ring = ring;
        if (md.ring) {
          o.x = sx / ring.length;
          o.y = sy / ring.length;
          o.low = o.surfaceAt(o.x, o.y);
        }
      }
    }
    if ((md.t || md.u) && !oldStreet && meta[0]) {
      const y = row[0] * 0.1;
      const mOf = (r) => {
        let n = Math.imul((o.east + r[2] * 0.25) * 4 | 0, 73856093) ^ Math.imul((o.north + r[3] * 0.25) * 4 | 0, 19349663) ^ Math.imul(r.length, 3432918353);
        n = Math.imul(n ^ n >>> 15, 2246822519);
        return (n ^ n >>> 13) >>> 0;
      };
      if (y >= 7 && y <= 21 && mOf(row) % 10 < 4) {
        const p = row.slice(2), N = p.length / 2;
        for (let k2 = 1; k2 < N; k2++) {
          const r2 = row.slice(0, 2).concat(p.slice(2 * k2), p.slice(0, 2 * k2));
          if (mOf(r2) % 10 >= 4) {
            row = o.row = r2;
            meta[5] = null;
            meta[6] = null;
            const V = o.ring[0].constructor;
            o.ring = [];
            for (let i = 2; i < row.length; i += 2) o.ring.push(new V(row[i] * 0.25, -row[i + 1] * 0.25));
            stats.unstep = (stats.unstep || 0) + 1;
            break;
          }
        }
      }
    }
    if (md.t && !oldStreet) {
      meta[1] = md.t;
      meta[2] = md.r || meta[2];
      if (md.rc != null) meta[3] = md.rc;
      if (md.t === "shed") {
        meta[5] = null;
        meta[6] = null;
      }
    }
    o.meta = meta;
    const k = GA(o);
    if (md.f) {
      if (oldStreet) stats.oldStreetKept++;
      else {
        stats.fences++;
        stats.fenceTris += fence(o, md.f, md.fk || "wall", idx * 2654435761 >>> 0);
      }
    }
    return k;
  }
  function trees(u, rows, tile) {
    // 先指定繪樹方法，房屋避讓仍在每株落地前執行。
    globalThis.__islandTrees?.attach(u, tile);
    if (!rows?.length || u.plant90) return;
    const polys = [], tops = [], grid = /* @__PURE__ */ new Map();
    for (const r of rows) {
      const p = [];
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let i = 2; i < r.length; i += 2) {
        const x = r[i] * 0.25, y = r[i + 1] * 0.25;
        p.push(x, y);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const id = polys.push(p) - 1;
      tops.push(r[0] * 0.1);
      for (let gx = Math.floor((x0 - 10) / 8); gx <= Math.floor((x1 + 10) / 8); gx++) for (let gy = Math.floor((y0 - 10) / 8); gy <= Math.floor((y1 + 10) / 8); gy++) {
        const k = gx + gy * 4096;
        grid.has(k) ? grid.get(k).push(id) : grid.set(k, [id]);
      }
    }
    const wallDist = (p, x, y) => {
      let c = false, best = Infinity;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const ax = p[j], ay = p[j + 1], bx = p[i], by = p[i + 1];
        if (by > y !== ay > y && x < (ax - bx) * (y - by) / (ay - by) + bx) c = !c;
        const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
        best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
      }
      return c ? 0 : best;
    };
    const plant = u.plant.bind(u);
    u.plant90 = true;
    u.plant = (x, y, z, L, I, ...rest) => {
      stats.treesSeen++;
      const north = -z;
      let d = Infinity, top = Infinity;
      for (const id of grid.get(Math.floor(x / 8) + Math.floor(north / 8) * 4096) || []) {
        const w = wallDist(polys[id], x, north);
        if (w < d) d = w;
        if (w < 10) top = Math.min(top, tops[id]);
      }
      const R = L * 1.05 + 1.5;
      if (d < R) {
        const s = (d - 1.5) / (L * 1.05);
        if (d < 2.2 || s < 0.55) {
          stats.treesDrop++;
          return;
        }
        stats.treesShrink++;
        L *= s;
        I *= Math.max(0.72, s);
      }
      if (top < Infinity && I > top + 1.5) {
        I = Math.max(top + 1.5, I * 0.55);
        stats.treesLower = (stats.treesLower || 0) + 1;
      }
      return plant(x, y, z, L, I, ...rest);
    };
  }
  globalThis.house90 = { house, trees };
})();
