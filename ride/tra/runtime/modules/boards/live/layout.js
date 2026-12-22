import { railHang, clear133 } from "./rail-hang.js";
export function layout(trip, data, kind, ratio) {
  const { s: s0, side: f, d, cap, spec } = data;
  if (spec && ["tra", "hsr"].includes(trip.style.family)) return railHang(trip, data, kind, ratio);
  const metro = !!spec, under = trip.kind(s0) === 2, rubber = !!trip.style.rubber;
  const island = spec?.layout === "island" && !spec?.stacked && spec.code !== "G12";
  const fam = trip.style.family, tram = fam === "tram", rail = fam === "tra" || fam === "hsr";
  const H = metro ? under ? 4.34 : rubber ? 4.22 : 4.77 : fam === "hsr" ? 7.3 : rail ? 6.7 : tram ? 3.42 : 4.28;
  const width = metro ? Math.min(Math.max(data.w, 2.45), 15.8) : Math.min(6.7, Math.max(2.6, data.w));
  const q = cap / Math.ceil(cap / (metro ? 3.1 : 4.6)), step = Math.max(8, Math.min(13, cap / 4));
  const full = metro && (spec.psd || spec.psdHint || (under || rubber ? "full" : "half")) === "full";
  const signAt = rubber && f === 1 ? 0.35 : full ? 0.84 : 0.83;
  const supports = ["sanying", "xbt", "xbt-shell", "xia"].includes(kind) || spec?.code === "R15" || kind === "klrt" && trip.id.startsWith("krtc-C") && (s0 ? trip.b : trip.a).name !== "科工館";
  const cases = [], poles = [], signs = [];
  for (let k = -Math.ceil(cap / q); k <= Math.ceil(cap / q); k++) {
    if (metro) {
      if (k % 3 === 0) poles.push((k + 0.5) * q);
    } else if (k % 2 === 0) {
      poles.push(k * q);
      signs.push(k * q);
    }
  }
  const station = s0 ? trip.b : trip.a;
  const gap = kind === "danhai" && (station?.code === "V02" || station?.name === "竿蓁林") ? metro ? 4.15 : 3.65 : 1.16;
  const ridge = spec?.code === "R15";
  if (ridge) {
    const n = Math.round((cap - 3) * 2 / 9);
    poles.length = 0;
    for (let i = 0; i <= n; i++) poles.push((cap - 3) * (2 * i / n - 1));
  }
  if (metro) for (let k = -4; k <= 4; k++) {
    const s = k * step + signAt;
    if (Math.abs(s) <= cap - 2.55) signs.push(s);
  }
  const target = ["bl", "o", "daan", "r", "g", "bl11"].includes(kind) || rail ? 3 : ["tmrt", "ankeng", "danhai"].includes(kind) ? 2 : 1;
  const clearance = (s, xs) => Math.min(1e3, ...xs.map((x) => Math.abs(s - x)));
  const colsY26 = (island0) => {
    const wide = Math.min(Math.max(data.w, 2.45), 15.8), col = d + Math.min(wide - 0.43, Math.max(1.43, wide * 0.48));
    return poles.map((p) => {
      let local = wide;
      if (island0 && trip.style.neighbors) for (const m of [s0 + p - q / 2, s0 + p, s0 + p + q / 2]) {
        const near = trip.style.neighbors(m, trip.style.crossSection(m)).filter((o) => o.type.kind === trip.kind(m) && o.delta * f > 2 * d);
        if (near.length) local = Math.min(local, Math.max(1.5, Math.abs(near[0].delta) - 2 * d - 0.15));
      }
      return { s: p, x: Math.min(col, d + local - 0.45), hx: 0.25, hs: 0.3 };
    });
  };
  const cols = ridge ? [] : metro ? colsY26(spec?.layout === "island") : poles.map((p) => ({ s: p, x: Math.min(d + 2.2, d + width - 0.6), hx: 0.19, hs: 0.185 }));
  const half = metro ? 1.5 * q : q;
  function make(ds, others = cases) {
    if (Math.abs(ds) > cap - 2.02 || clearance(ds, poles) < (ridge ? 3.85 : gap) || clearance(ds, signs) < 2.16 || others.some((c) => Math.abs(c.ds - ds) < 5.3)) return null;
    const s = s0 + ds;
    let span = width;
    if (island && trip.style.neighbors) for (const t of [s - 0.23, s, s + 0.23]) {
      const near = trip.style.neighbors(t, trip.style.crossSection(t)).filter((o) => o.type.kind === trip.kind(t) && o.delta * f > 2 * d);
      if (near.length) span = Math.min(span, Math.max(1.5, Math.abs(near[0].delta) - 2 * d - 0.15));
    }
    const pairs = island && span >= 4.65 && !["xbt", "xbt-shell", "xia", "xia-shell"].includes(kind);
    const maxW = (pairs ? span / 2 : span) - 0.7;
    const w = Math.min(maxW, ratio < 2 ? 1.45 : rail ? 2.55 : ratio > 6 ? 2.48 : 2.26, ratio * (tram ? 0.62 : 0.91));
    const h = w / ratio, y = Math.max(2.16 + h / 2, tram ? 2.55 : full ? 2.56 : 2.78);
    const left = d + (tram ? Math.min(0.65, span - w - 0.205) : 0.39);
    const centre = left + w / 2;
    const heads = [{ x: centre, other: false }];
    if (pairs) heads.push({ x: d + span - (centre - d), other: true });
    const position = { ds, s, y, w, h, heads, span, H, supports, signGap: clearance(ds, signs), postGap: clearance(ds, poles) };
    return position;
  }
  function place(aim) {
    let best;
    for (let n = 0; n <= 144; n++) for (const r of n ? [1, -1] : [1]) {
      const position = make(aim + n * r * 0.125);
      if (!position) continue;
      if (!best || position.w > best.w) best = position;
      if (position.w >= 1.12) return position;
    }
    return best;
  }
  for (const aim of [-Math.min(cap * 0.26, 4.18), cap * 0.58, -cap * 0.62].slice(0, target)) {
    const v = place(aim);
    if (v) cases.push(v);
  }
  for (const [k, c] of cases.entries()) {
    const others = cases.filter((v, j) => j !== k);
    cases[k] = clear133(c, (ds) => make(ds, others), cols, half);
  }
  return cases;
}
