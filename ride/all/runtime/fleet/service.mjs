const DAY = 86400;
export const ACCEL = { tra: 0.73, thsr: 0.61, afr: 0.73, tsc: 0.35 };
export function taipeiNow(ms = Date.now()) {
  const d = new Date(ms + 8 * 36e5);
  return { date: d.toISOString().slice(0, 10), sec: d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() };
}
export const hhmm = (s) => {
  s = (Math.round(s) % DAY + DAY) % DAY;
  return String(Math.floor(s / 3600)).padStart(2, "0") + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0");
};
export const hhmmss = (s) => hhmm(s) + ":" + String((Math.round(s) % 60 + 60) % 60).padStart(2, "0");
export async function loadGroup(group, fetchJSON) {
  return fetchJSON(group + ".json");
}
export function dateIndex(G, date) {
  const k = G.dates.indexOf(date);
  return k;
}
export function runsOn(G, t, date) {
  if (!/^(tra|metro|tsc)$/.test(G.sys)) return true;
  const k = dateIndex(G, date);
  if (k < 0) {
    const w = (/* @__PURE__ */ new Date(date + "T00:00:00Z")).getUTCDay(), alt = G.dates.findIndex((d) => (/* @__PURE__ */ new Date(d + "T00:00:00Z")).getUTCDay() === w);
    return alt >= 0 && !!(t.m & 1 << alt);
  }
  return !!(t.m & 1 << k);
}
export function segment(G, routeId, i) {
  const b = routeId === G.routes.b;
  const n = G.stations.length;
  if (!b) return { from: i, to: i + 1, dir: 1 };
  const name = (k) => G.bStations[k]?.name;
  // 兩個方向站序相反時直接照位置對：環線頭尾兩站同名，用站名找會認成另一頭
  if (G.stations[n - 1 - i]?.name === name(i) && G.stations[n - 2 - i]?.name === name(i + 1)) return { from: n - 1 - i, to: n - 2 - i, dir: -1 };
  const from = G.stations.findIndex((s) => s.name === name(i)), to = G.stations.findIndex((s) => s.name === name(i + 1));
  if (from < 0 || to < 0) return { from: n - 1 - i, to: n - 2 - i, dir: -1 };
  return { from, to, dir: Math.sign(to - from) };
}
// 班表檔裡的站點里程是產檔當時的 a 方向。改用車窗這個方向自己的里程，
// 別班車在每一段的位置都跟本車同一把尺，換站間時才不會跳。
export function alignStations(G, routeId, catalog) {
  if (G?.sys !== "metro" || G.alignedTo === routeId) return G;
  const own = catalog?.find((c) => c.id === routeId)?.stations, n = G.stations.length, back = routeId === G.routes.b;
  if (own?.length !== n) return G;
  const at = (j) => own[back ? n - 1 - j : j];
  if (G.stations.some((s, j) => s.name !== at(j).name)) return G;
  G.stations = G.stations.map((s, j) => ({ ...s, s: back ? own[n - 1].s - at(j).s : at(j).s }));
  G.alignedTo = routeId;
  return G;
}
const at = (t, j) => t.st.find((x) => x[0] === j);
const nm = (n) => String(n).replace(/臺/g, "台").replace(/\s+/g, "").replace(/\(.*\)$/, "");
export function pickTrain(G, routeId, i, { date, sec, train } = {}) {
  const now = taipeiNow();
  date = date || now.date;
  sec = sec ?? now.sec;
  resolveDay(G, date);
  const seg = segment(G, routeId, i);
  const cands = [];
  for (const t of G.trains) {
    if (t.dir !== seg.dir || !runsOn(G, t, date)) continue;
    const A = at(t, seg.from), B = at(t, seg.to);
    if (!A || !B || A[3] !== 1 || !(B[1] > A[2])) continue;
    cands.push({ t, dep: A[2], arr: B[1], run: runTime(G, seg.from, seg.to, B[1] - A[2]), stopB: B[3] === 1 });
  }
  if (train) {
    const c = cands.find((c2) => c2.t.n === String(train));
    return c ? { ...c, seg, date, picked: "指定" } : null;
  }
  for (const need of [true, false]) {
    const list = cands.filter((c) => !need || c.stopB).map((c) => ({ c, d: ((c.dep - sec) % DAY + DAY) % DAY })).sort((a, b) => a.d - b.d);
    if (list.length) return { ...list[0].c, seg, date, picked: need ? "最近一班" : "最近一班（終點站通過）" };
  }
  return null;
}
function profile(L, D, accel, stopA, stopB) {
  if (!(D > 0)) return (u) => u > 0 ? L : 0;
  if (!stopA || !stopB || 4 * L / accel > D * D) return (u) => L * Math.max(0, Math.min(1, u / D));
  const edge = (D - Math.sqrt(D * D - 4 * L / accel)) / 2, speed = L / (D - edge);
  return (u) => {
    if (u <= 0) return 0;
    if (u >= D) return L;
    const w = Math.min(u, D - u), x = Math.max(0, Math.min(1, w / edge));
    const s = w < edge ? speed * edge * x * x / 2 : speed * (w - edge / 2);
    return u > D / 2 ? L - s : s;
  };
}
export function position(G, t, T) {
  const st = t.st, acc = ACCEL[G.sys] || 0.73;
  if (T < st[0][1] - 1 || T > st.at(-1)[2] + 1) return null;
  for (let k = 0; k < st.length; k++) {
    const [j, a, d] = st[k];
    if (T >= a && T <= d) return { s: G.stations[j].s, at: j, dwell: true, v: 0, k };
    const nx = st[k + 1];
    if (nx && T > d && T < nx[1]) {
      const s0 = G.stations[j].s, s1 = G.stations[nx[0]].s, L = Math.abs(s1 - s0);
      // 高鐵每一段自己帶行車曲線（hsr.mjs）
      const De = nx[5] ? nx[1] - d : runTime(G, j, nx[0], nx[1] - d);
      if (T - d > De) return { s: s1, at: nx[0], dwell: true, v: 0, k: k + 1, early: true };
      const f = nx[5] || profile(L, De, acc, st[k][3], nx[3]), x = f(T - d);
      const v = f(T - d + 0.5) - f(T - d - 0.5);
      return { s: s0 + Math.sign(s1 - s0) * x, at: null, dwell: false, v, k, from: j, to: nx[0] };
    }
  }
  if (T < st[0][1]) return { s: G.stations[st[0][0]].s, at: st[0][0], dwell: true, v: 0, k: 0 };
  return null;
}
const nominal = /* @__PURE__ */ new WeakMap();
export function runTime(G, a, b, D) {
  let m = nominal.get(G);
  if (!m) {
    m = /* @__PURE__ */ new Map();
    nominal.set(G, m);
  }
  const key = Math.min(a, b) + "-" + Math.max(a, b);
  if (!m.has(key)) {
    const list = [];
    for (const t of G.trains) for (let k = 1; k < t.st.length; k++) {
      const p = t.st[k - 1], q = t.st[k];
      if (Math.min(p[0], q[0]) === Math.min(a, b) && Math.max(p[0], q[0]) === Math.max(a, b)) list.push(q[1] - p[2]);
    }
    list.sort((x, y) => x - y);
    m.set(key, list.length ? list[Math.floor(list.length * 0.15)] : D);
    m.set("min:" + key, list.length ? list[0] : D);
  }
  const n = m.get(key);
  return D > n * 1.3 + 30 ? Math.ceil(n * 1.15 + 10) : D;
}
export function nominalRun(G, a, b, fastest = false) {
  runTime(G, a, b, 0);
  return nominal.get(G).get((fastest ? "min:" : "") + Math.min(a, b) + "-" + Math.max(a, b));
}
export function carModel(G, t) {
  const cn = t.k || "";
  if (G.sys === "metro") return "metro";
  if (G.sys === "thsr") return "thsr";
  if (G.sys === "afr") return "forest";
  if (G.sys === "tsc") return "sugar";
  if (/^自強\(3000|^110[KM]$/.test(cn)) return "emu3000";
  if (cn.includes("(太,")) return "taroko";
  if (cn.includes("(普,")) return "puyuma";
  if (cn.includes("(PP")) return "pp";
  if (cn.includes("(D31")) return "dr3100";
  if (/莒光|普通車/.test(cn)) return "chukuang";
  const branch = G.group.replace(/^tra-/, "");
  if (/區間/.test(cn) && ["pingxi", "shenao", "jiji", "neiwan"].includes(branch)) return "dr1000";
  if (/區間/.test(cn) && /^3[78]\d\d$/.test(t.n)) return "commuter4";
  if (/區間/.test(cn) && ["1006", "3029", "3005", "3028"].includes(t.n)) return "commuter10";
  return "commuter";
}
const singles = /* @__PURE__ */ new WeakMap();
export function singleTrack(G, from, to) {
  let m = singles.get(G);
  if (!m) {
    m = /* @__PURE__ */ new Map();
    singles.set(G, m);
  }
  const key = Math.min(from, to) + "-" + Math.max(from, to);
  if (!m.has(key)) {
    const k = G.trackPaths?.[key];
    m.set(key, k >= 1 ? k === 1 : singleByDispatch(G, from, to));
  }
  return m.get(key);
}
function singleByDispatch(G, from, to) {
  const a = /* @__PURE__ */ new Set(), b = /* @__PURE__ */ new Set();
  for (const t of G.trains) {
    if (!t.legs) continue;
    for (let k = 1; k < t.st.length; k++) {
      const p = t.st[k - 1][0], q = t.st[k][0];
      if (Math.min(p, q) !== Math.min(from, to) || Math.max(p, q) !== Math.max(from, to)) continue;
      const set = q > p ? a : b;
      (t.legs[k - 1] || []).forEach((w) => set.add(w));
    }
  }
  if (!a.size || !b.size) return null;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / Math.min(a.size, b.size) > 0.5;
}
const WAIT_GAP = 30;
export function singleZones(G, j) {
  const z = G.singleZones?.[j + "-" + (j + 1)], s0 = G.stations[j].s, s1 = G.stations[j + 1].s;
  if (!z) return [[Math.min(s0, s1), Math.max(s0, s1)]];
  return z.map(([a, b]) => {
    const x = s0 + a * (s1 - s0), y = s0 + b * (s1 - s0);
    return [Math.min(x, y) - 50, Math.max(x, y) + 50];
  });
}
export function resolveDay(G, date) {
  if (G.sys !== "tra" && G.sys !== "afr") return G.unresolved = [];
  if (G.resolvedDate === date) return G.unresolved;
  for (const t of G.trains) {
    if (!t.st0) t.st0 = t.st.map((x) => x.slice());
    t.st = t.st0.map((x) => x.slice());
    for (const x of t.st) if (x[3] === 0) x[4] = null;
  }
  const day = G.trains.filter((t) => runsOn(G, t, date));
  const pairs = [];
  for (let j = 0; j + 1 < G.stations.length; j++) {
    runTime(G, j, j + 1, 0);
    if (singleTrack(G, j, j + 1) === true) pairs.push(j);
  }
  const n = (a, b) => nominalRun(G, a, b, true);
  const occ = (t, j) => {
    for (let k = 1; k < t.st.length; k++) {
      const p = t.st[k - 1], q = t.st[k];
      if (Math.min(p[0], q[0]) === j && Math.max(p[0], q[0]) === j + 1) {
        const D = runTime(G, p[0], q[0], q[1] - p[2]), zs = singleZones(G, j), win = zs.map(() => null);
        for (let T = p[2]; T <= p[2] + D; T += 2) {
          const x = position(G, t, T);
          if (!x) continue;
          zs.forEach((z, i) => {
            if (x.s >= z[0] && x.s <= z[1]) {
              if (!win[i]) win[i] = [T, T];
              else win[i][1] = T;
            }
          });
        }
        return { t, k, from: p[0], to: q[0], a: p[2], b: p[2] + D, win };
      }
    }
    return null;
  };
  const clash = (X, Y) => X.win.some((w, i) => w && Y.win[i] && w[0] < Y.win[i][1] + 2 && Y.win[i][0] < w[1] + 2);
  function delay(t, k, dep) {
    const st = t.st.map((x2) => x2.slice()), x = st[k];
    x[2] = dep;
    x[3] = 2;
    for (let m = k + 1; m < st.length; m++) {
      const need = st[m - 1][2] + n(st[m - 1][0], st[m][0]);
      if (st[m][3] === 1) {
        if (st[m][1] < need) return null;
        break;
      }
      if (st[m][1] >= need) break;
      st[m][1] = need;
      st[m][2] = Math.max(st[m][2], need);
    }
    return st;
  }
  const unresolved = [];
  for (let round = 0; round < 6; round++) {
    let changed = false;
    for (const j of pairs) scan: for (let guard = 0; guard < 50; guard++) {
      const list = day.map((t) => occ(t, j)).filter(Boolean);
      for (const X of list) for (const Y of list) {
        if (X.t === Y.t || !(X.to > X.from) || !(Y.to < Y.from)) continue;
        if (!clash(X, Y)) continue;
        const opts = [];
        for (const [W, O, k] of [[Y, X, Y.k - 1], [X, Y, X.k - 1]]) {
          const e = W.t.st[k];
          if (e[3] === 1) continue;
          const dep = O.b + WAIT_GAP, st = delay(W.t, k, Math.max(e[2], dep));
          if (st) opts.push({ cost: dep - e[2], t: W.t, st, how: "等候" });
        }
        for (const [E, O] of [[X, Y], [Y, X]]) {
          const e = E.t.st[E.k];
          if (e[3] === 1) continue;
          const arr = E.a + n(E.from, E.to);
          if (arr > O.a - WAIT_GAP) continue;
          const st = E.t.st.map((x) => x.slice());
          st[E.k][1] = arr;
          st[E.k][2] = Math.max(st[E.k][2], arr);
          st[E.k][3] = 2;
          opts.push({ cost: e[1] - arr, t: E.t, st, how: "提早到站" });
        }
        opts.sort((a, b) => a.cost - b.cost);
        if (opts.length) {
          opts[0].t.st = opts[0].st;
          changed = true;
          continue scan;
        }
        if (!unresolved.some((u) => u.a === X.t.n && u.b === Y.t.n)) unresolved.push({ pair: G.stations[j].name + "—" + G.stations[j + 1].name, a: X.t.n, b: Y.t.n, T: Math.max(X.a, Y.a) });
      }
      break;
    }
    if (!changed) break;
  }
  G.resolvedDate = date;
  G.unresolved = unresolved;
  return unresolved;
}
export function encounters(G, pick, { pad = 20 } = {}) {
  resolveDay(G, pick.date);
  const R = pick.t, seg = pick.seg, s0 = G.stations[seg.from].s, s1 = G.stations[seg.to].s;
  const lo = Math.min(s0, s1), hi = Math.max(s0, s1), T0 = pick.dep - pad, T1 = pick.arr + pad;
  const single = singleTrack(G, seg.from, seg.to);
  const rPos = (T) => position(G, R, T);
  const out = [];
  for (const t of G.trains) {
    if (t === R || !runsOn(G, t, pick.date)) continue;
    if (t.st[0][1] > T1 + 60 || t.st.at(-1)[2] < T0 - 60) continue;
    const tE = t.st.at(-1), tS = t.st[0], rE = R.st.at(-1), rS = R.st[0];
    const ends = (x, X) => nm(G.stations[X[0]].name) === nm(x.d);
    if (t.dir !== R.dir && (tE[0] === rS[0] && ends(t, tE) && tE[1] <= rS[2] && rS[2] - tE[1] < 5400 || rE[0] === tS[0] && ends(R, rE) && rE[1] <= tS[2] && tS[2] - rE[1] < 5400)) continue;
    let prev = null, stationMeet = null;
    for (let T = T0; T <= T1; T += 0.5) {
      const p = position(G, t, T), r = rPos(T);
      if (!p || !r) {
        prev = null;
        continue;
      }
      const inSeg = p.s >= lo - 1 && p.s <= hi + 1;
      if (!inSeg) {
        prev = null;
        continue;
      }
      const rel = (p.s - r.s) * seg.dir;
      if (prev && Math.sign(rel) !== Math.sign(prev.rel) && Math.sign(prev.rel) !== 0) {
        let a = T - 0.5, b = T;
        for (let n = 0; n < 20; n++) {
          const m = (a + b) / 2, pm2 = position(G, t, m), rm2 = rPos(m);
          if (!pm2 || !rm2) break;
          const x = (pm2.s - rm2.s) * seg.dir;
          if (Math.sign(x) === Math.sign(prev.rel)) a = m;
          else b = m;
        }
        const Tm = (a + b) / 2, pm = position(G, t, Tm), rm = rPos(Tm);
        let e = make(G, pick, t, Tm, pm, rm, single);
        if (!e.same && single === true && !pm.dwell && !rm.dwell) {
          const OA = at(t, seg.from), OB = at(t, seg.to), RA = at(R, seg.from), RB = at(R, seg.to);
          const vA = OA && RA ? OA[1] - RA[2] : Infinity, vB = OB && RB ? RB[1] - OB[2] : Infinity;
          const k = Math.abs(vA) <= Math.abs(vB) ? "A" : "B", v = Math.min(Math.abs(vA), Math.abs(vB));
          if (v <= 90) {
            const j = k === "A" ? seg.from : seg.to, sj = G.stations[j].s;
            e = { ...e, where: G.stations[j].name + "站", station: j, dwell: true, f: k === "A" ? 0 : 1, s: sj, km: +(sj / 1e3).toFixed(3), T: k === "A" ? Math.max(OA[1], RA[2]) : Math.max(RB[1], OB[2]), minute: true };
          }
        }
        if (e.same && !pm.dwell && !rm.dwell) {
          const A = at(t, seg.from), RA = at(R, seg.from);
          if (A && RA && Math.abs(A[2] - RA[2]) <= 90) {
            e = { ...e, kind: "待避", where: G.stations[seg.from].name + "站", station: seg.from, dwell: true, f: 0, s: s0, km: +(s0 / 1e3).toFixed(3), T: Math.max(A[2], RA[2]), minute: true };
          }
        }
        out.push(e);
      }
      if (p.dwell && (p.at === seg.from || p.at === seg.to) && !stationMeet && Math.abs(p.s - r.s) < 1 && r.dwell) stationMeet = { T, p, r };
      prev = { rel };
    }
    if (!out.some((e) => e.train === t.n)) {
      for (const j of [seg.from, seg.to]) {
        const sj = G.stations[j].s, X = at(t, j);
        if (!X) continue;
        const Tr = j === seg.from ? pick.dep : pick.arr;
        if (X[1] <= Tr + 1 && X[2] >= Tr - 1) {
          const pm = position(G, t, Tr) || { s: sj, dwell: true, v: 0, at: j }, rm = rPos(Tr) || { s: sj, v: 0 };
          out.push(make(G, pick, t, Math.min(Math.max(Tr, X[1]), X[2]), { ...pm, s: sj, at: j, dwell: true }, rm, single, j));
        }
      }
    }
  }
  return out.sort((a, b) => a.T - b.T);
}
function make(G, pick, t, T, p, r, single, stationIdx = null) {
  const seg = pick.seg, s0 = G.stations[seg.from].s, s1 = G.stations[seg.to].s;
  const same = t.dir === seg.dir;
  const kind = same ? p.dwell || r.dwell ? "待避" : "超越" : "交會";
  let near = null;
  for (const j2 of [seg.from, seg.to]) {
    const sj = G.stations[j2].s;
    if (Math.abs(p.s - sj) < 30 && Math.abs(r.s - sj) < 30) near = j2;
  }
  if (near != null && !p.dwell && (r.dwell || p.v < 3)) {
    p = { ...p, s: G.stations[near].s, dwell: true, at: near };
  }
  const st = p.dwell ? p.at : stationIdx;
  const where = st != null ? G.stations[st].name + "站" : G.stations[seg.from].name + "—" + G.stations[seg.to].name;
  const j = st ?? null, X = j != null ? at(t, j) : null, RX = j != null ? at(pick.t, j) : null;
  const est = !!(X && X[3] !== 1) || !!(RX && RX[3] !== 1);
  return {
    ref: t,
    train: t.n,
    type: t.ty,
    car: t.k,
    model: carModel(G, t),
    from: t.o,
    to: t.d,
    dir: t.dir,
    same,
    kind,
    T,
    f: (p.s - s0) / (s1 - s0),
    s: p.s,
    km: +(p.s / 1e3).toFixed(3),
    where,
    station: j,
    dwell: !!p.dwell,
    vRel: +(Math.abs((r.v || 0) - (same ? 1 : -1) * (p.v || 0) * (t.dir * seg.dir)) * 3.6).toFixed(1),
    vSelf: +((r.v || 0) * 3.6).toFixed(1),
    vOther: +((p.v || 0) * 3.6).toFixed(1),
    node: X?.[4] || null,
    single,
    est,
    plan: t.plan
  };
}
export function neighbourTimes(G, t, T) {
  const st = t.st;
  let k = st.findIndex((x) => x[2] >= T);
  if (k < 0) k = st.length - 1;
  const prev = st[Math.max(0, k - (st[k][1] <= T ? 0 : 1))], next = st[k];
  const f = (x) => x && { station: G.stations[x[0]].name, arr: hhmm(x[1]), dep: hhmm(x[2]), stop: x[3] === 1 };
  return { prev: f(prev), next: f(next) };
}
