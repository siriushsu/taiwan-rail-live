export function hidden133(c, cols) {
  let hid = 0, all = 0;
  for (const head of c.heads) for (const side of [1, -1]) {
    const ex = head.x + 0.3, es = c.ds + side * 3.25;
    for (let i = 0; i <= 20; i++) for (const v of [-0.35, 0, 0.35]) {
      const px = head.x - c.w / 2 + c.w * i / 20, py = c.y + v * c.h;
      all++;
      if (cols.some((b) => cut133(ex, 1.61, es, px, py, c.ds, b))) hid++;
    }
  }
  return all ? hid / all : 0;
}
function cut133(x0, y0, s0, x1, y1, s1, b) {
  let t0 = 0, t1 = 1;
  for (const [p, q, lo, hi] of [[x0, x1, b.x - b.hx, b.x + b.hx], [y0, y1, -1, 99], [s0, s1, b.s - b.hs, b.s + b.hs]]) {
    const d = q - p;
    if (Math.abs(d) < 1e-9) {
      if (p < lo || p > hi) return false;
      continue;
    }
    let a = (lo - p) / d, e = (hi - p) / d;
    if (a > e) [a, e] = [e, a];
    t0 = Math.max(t0, a);
    t1 = Math.min(t1, e);
    if (t0 > t1) return false;
  }
  return true;
}
export function clear133(best, make, cols, half) {
  if (!best) return best;
  const before = hidden133(best, cols);
  best.sight133 = { from: best.ds, hidden: before, moved: false, half };
  if (before === 0) return best;
  let pick = null;
  for (let k = 1; k <= Math.floor(half * 4 + 1e-9); k++) for (const sgn of [1, -1]) {
    const c = make(best.ds + sgn * k / 4);
    if (!c || c.w < best.w - 5e-3) continue;
    const h = hidden133(c, cols);
    if (!pick || h < pick.h - 1e-9) pick = { c, h };
  }
  if (!pick || pick.h >= before - 1e-9) return best;
  pick.c.score = best.score;
  pick.c.sight133 = { from: best.ds, hidden: before, moved: true, to: pick.c.ds, after: pick.h, half };
  return pick.c;
}
export function railHang(trip, data, kind, ratio) {
  const { s: s0, side: f, d, h, cap, spec } = data, style = trip.style;
  const hsr = style.family === "hsr", under = trip.kind(s0) === 2, halt = spec.stationType === "halt";
  const poles = [], signs = [];
  const roof = hsr ? under ? 7.36 : 5.45 : (under ? 6.74 : halt ? 4.07 : trip.kind(s0) === 1 ? 4.67 : 4.46) - h - 0.08;
  const minimum = (s) => {
    const pt = style.crossSection(s);
    let w = hsr ? data.w : Math.min(data.w, 10);
    if (!hsr && pt.kind === 2 !== under) return 0;
    for (const near of style.neighbors(s, pt)) {
      const gap = near.delta * f;
      if (Math.abs(near.y - pt.y) > 4.5 || gap < (hsr ? 1.45 : 1.2)) continue;
      w = Math.min(w, gap - d - (hsr ? 2.06 : 1.97));
    }
    // 月台旁的側線也佔寬度，跟月台本身同一個算法，看板才不會掛到側線上
    const yard = hsr ? Infinity : trip.yardLimit1221?.(s, f, pt) ?? Infinity;
    return Number.isFinite(yard) ? Math.min(w, yard - d - 1.97) : w;
  };
  let start = -cap, end = cap, width;
  if (hsr) {
    let w = data.w;
    for (let j = -Math.ceil(cap); j <= Math.ceil(cap); j++) w = Math.min(w, minimum(s0 + j));
    if (w < 1.45) return [];
    width = () => w;
    const n = Math.ceil(cap / 3.8);
    for (let j = -n; j < n; j++) if (j % 2 === 0) poles.push(j * cap / n);
    for (let j = -Math.floor((cap - 3) / 23); j <= Math.floor((cap - 3) / 23); j++) signs.push(j * 23 + 0.89);
  } else {
    const L = data.back + data.front, n = Math.ceil(L), step = L / n, mid = Math.round(data.back / step);
    const raw = Array.from({ length: n + 1 }, (_, j) => minimum(s0 - data.back + j * step));
    const spans = raw.map((_, j) => Math.min(...raw.slice(Math.max(0, j - 2), j + 3)));
    for (let i = 1; i <= n; i++) spans[i] = Math.min(spans[i], spans[i - 1] + 0.24);
    for (let i = n - 1; i >= 0; i--) spans[i] = Math.min(spans[i], spans[i + 1] + 0.24);
    let lo = mid, hi = mid;
    while (lo > 0 && spans[lo - 1] >= 1) lo--;
    while (hi < n && spans[hi + 1] >= 1) hi++;
    const ds = (j) => (lo + j) * step - data.back, count = hi - lo, margin = Math.ceil(1.94 / step);
    const sign = Math.max(margin, Math.min(count - margin, Math.round((1 - ds(0)) / step)));
    const edge = under ? 0 : Math.floor(count * (halt ? 0.2 : 0.1));
    const left = Math.min(edge, Math.max(0, sign - 5)), right = Math.max(count - edge, Math.min(count, sign + 5));
    start = ds(left);
    end = ds(right);
    for (let j = left + 1; j < right; j += halt ? 6 : 8) poles.push(ds(j));
    for (const stride of [24, 32]) {
      for (let j = sign; j <= right - 2; j += stride) signs.push(ds(j));
      for (let j = sign - stride; j >= left + 2; j -= stride) signs.push(ds(j));
    }
    width = (x) => {
      const i = Math.round((x + data.back) / step);
      return Math.min(...spans.slice(Math.max(lo, i - 1), Math.min(i + 2, hi + 1)));
    };
  }
  const sightline = kind === "tra-song-led" || kind === "tra-wanhua" || kind === "tra-big";
  const cases = [], dist = (values, t) => Math.min(999, ...values.map((v) => Math.abs(t - v)));
  const colX = (Q) => Q < 1.95 ? Q - 0.25 : Math.min(Q - 0.42, Math.max(1.62, Q * 0.66));
  const cols = poles.map((p) => ({ s: p, x: d + colX(width(p)), hx: 0.1, hs: 0.13 }));
  const half = (poles.length > 1 ? poles[1] - poles[0] : 8) / 2;
  const make = (ds, limit = end, others = cases) => {
    if (ds < start + 0.58 || ds > limit - 0.58 || dist(poles, ds) < 0.88 || dist(signs, ds) < 2.15 || dist(others.map((v) => v.ds), ds) < 9) return null;
    const span = width(ds);
    if (!(span < 99)) return null;
    const setback = !hsr && span >= 1.64;
    const w = Math.min(hsr ? 3.04 : 2.51, span - (setback ? 1.07 : 0.6), ratio * Math.min(0.92, roof - 2.38));
    if (w < 0.56) return null;
    const y = Math.min(hsr ? 3.09 : 2.67, roof - 0.21 - w / ratio / 2), inset = setback ? 0.79 : 0.34;
    return {
      score: 0,
      s: s0 + ds,
      ds,
      w,
      h: w / ratio,
      y,
      span,
      H: roof,
      heads: [{ x: d + inset + w / 2, other: false }],
      supports: false,
      postGap: dist(poles, ds),
      signGap: dist(signs, ds),
      family: style.family,
      sloped: hsr && !under
    };
  };
  const front133 = (best, make2) => {
    const S = globalThis.stop90;
    if (!S || hsr || style.family !== "tra" || !Number.isFinite(trip.i)) return best;
    const k = s0 ? trip.i + 1 : trip.i, pf = S.platform?.(trip.id, k), cab = S.at?.(trip.id, k);
    if (!pf || !Number.isFinite(cab)) return best;
    const top = pf[1] - 0.58, low = cab + 2.86;
    let pick = null;
    for (let ds = top; ds >= low - 1e-9; ds -= 0.25) {
      const c2 = make2(ds, Infinity);
      if (!c2) continue;
      const h2 = hidden133(c2, cols);
      if (!pick || h2 < pick.h - 1e-9) pick = { c: c2, h: h2 };
      if (h2 === 0) break;
    }
    if (!pick) {
      best.t2 = { ok: false, from: best.ds, top, low, cab, front: pf[1] };
      return best;
    }
    const c = pick.c;
    c.score = best.score;
    c.supports = c.ds > end - 0.58;
    c.sight133 = best.sight133;
    c.t2 = { ok: true, from: best.ds, to: c.ds, top, low, cab, front: pf[1], hidden: pick.h, post: c.supports };
    return c;
  };
  for (const target of [-4.1, end * 0.56, start * 0.6]) {
    let best = null;
    for (let i = 0; i <= (end - start) * 4; i++) {
      const ds = start + i / 4;
      if (ds < start + 0.58 || ds > end - 0.58 || dist(poles, ds) < 0.88 || dist(signs, ds) < 2.15 || dist(cases.map((v) => v.ds), ds) < 9) continue;
      const span = width(ds);
      const setback = !hsr && span >= 1.64;
      const w = Math.min(hsr ? 3.04 : 2.51, span - (setback ? 1.07 : 0.6), ratio * Math.min(0.92, roof - 2.38));
      if (w < 0.56) continue;
      const score = Math.abs(ds - target) + Math.max(0, 1.75 - w) * 9 + (sightline ? Math.max(0, 3.75 - dist(poles, ds)) * 6 : 0);
      if (best && best.score <= score) continue;
      const y = Math.min(hsr ? 3.09 : 2.67, roof - 0.21 - w / ratio / 2);
      const inset = setback ? 0.79 : 0.34;
      best = {
        score,
        s: s0 + ds,
        ds,
        w,
        h: w / ratio,
        y,
        span,
        H: roof,
        heads: [{ x: d + inset + w / 2, other: false }],
        supports: false,
        postGap: dist(poles, ds),
        signGap: dist(signs, ds),
        family: style.family,
        sloped: hsr && !under
      };
    }
    if (best) {
      best.front133 = target === end * 0.56;
      cases.push(best);
    }
    if (cases.length >= 2) break;
  }
  for (const [k, c] of cases.entries()) {
    const others = cases.filter((v2, j) => j !== k), only = (ds, limit = end) => make(ds, limit, others);
    let v = clear133(c, only, cols, half);
    if (c.front133) v = front133(v, only);
    cases[k] = v;
  }
  return globalThis.RideBranch?.hang(trip, data, cases) ?? cases;
}
