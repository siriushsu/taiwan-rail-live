import * as THREE90 from "../three.js";
var cM = { wenhu: [14869462, 2589361], y100: [14804191, 15780393], sanying: [14804191, 4299731], taichung: [13226192, 4100969], kaohsiung: [12306117, 4167805], airportlocal: [12042437, 3438029], danhai: [6735588, 2657710], ankeng: [14269033, 11834435], caf: [15067615, 2320199], "700t": [15198434, 15302444], dr1000: [12568777, 15243815], emu800: [12306121, 2183056], c381: [11779265, 1590650] }, on = 2110271, fs = 6911354, B0 = 2502710, W6 = [-1, 1];
function du(a, e) {
  let t = a.height - 0.2, n = a.tram ? 0.24 : a.rubber ? 0.5 : 0.61, i = a.hsr ? 7.8 : a.tram ? 1.1 : a.tra ? 0.64 : a.rubber ? 0.52 : 0.81;
  return { w: a.width / 2, top: t, bottom: n, end: e * 0.5 - (a.tram ? 0.11 : 0.21), nose: i };
}
function fu(a, e, t) {
  let n = e === "front", i = e === "rear", s = n || i, { w: r, top: o, bottom: l, end: d, nose: c } = du(a, t), [f, u] = cM[a.id], h = [], p = [], _ = [], W90 = [], m = new THREE90.Color(), b = (v, y, N, A, R) => {
    let I = h.length / 3;
    h.push(...v, ...y, ...N, ...A), m.setHex(R);
    for (let P = 0; P < 4; P++) p.push(m.r, m.g, m.b);
    _.push(I, I + 1, I + 2, I, I + 2, I + 3);
    for (let P = 0; P < 4; P++) W90.push(R === on ? 1 : 0);
  };
  function x(v, y, N, A, R, I, P) {
    let L = (k, B, U) => [v + A * k / 2, y + R * B / 2, N + I * U / 2];
    for (let k of W6) b(L(k, -1, -k), L(k, -1, k), L(k, 1, k), L(k, 1, -k), P), b(L(-k, -1, k), L(k, -1, k), L(k, 1, k), L(-k, 1, k), P), b(L(-k, k, 1), L(k, k, 1), L(k, k, -1), L(-k, k, -1), P);
  }
  let E = (v, y, N, A) => [[-0.83, A], [-1, A + 0.15], [-1, N - 0.24], [-0.91, N - 0.045], [-0.71, N], [0.71, N], [0.91, N - 0.045], [1, N - 0.24], [1, A + 0.15], [0.83, A]].map(([R, I]) => [R * y * (r - 0.019), I, v]), g = d - (s ? c : 0), w = [E(-d, 1, o, l), E(g, 1, o, l)];
  s && (a.hsr ? w.push(E(d - 5.7, 0.958, o - 0.16, 0.57), E(d - 3.75, 0.89, 2.61, 0.57), E(d - 1.4, 0.673, 1.78, 0.61), E(d, 0.39, 1.33, 0.75)) : w.push(E(d - 0.21, 0.965, o - 0.055, l + 0.02), E(d, 0.885, o - 0.24, l + 0.15)));
  for (let v = 1; v < w.length; v++) {
    let y = w[v - 1], N = w[v];
    for (let A = 0; A < y.length; A++) {
      let R = (A + 1) % y.length;
      b(y[A], y[R], N[R], N[A], A === 9 ? B0 : A === 4 ? 10067869 : f);
    }
  }
  for (let v of [w[0], w.at(-1)]) for (let y = 0; y < 4; y++) b(v[y], v[y + 1], v[8 - y], v[9 - y], f);
  let S = (v, y, N, A, R, I, P = 5e-3) => {
    let L = v * (r - 0.019 + P);
    b([L, A, y], [L, R, y], [L, R, N], [L, A, N], I);
  }, T = a.tram ? 1.18 : a.hsr ? 1.87 : 1.69, C = o - 0.46;
  for (let v of W6) {
    S(v, -d, g, T - 0.29, T - 0.09, u), S(v, -d, g, T - 0.38, T - 0.325, a.id === "emu800" ? 15252558 : u), S(v, -d, g, T - 0.025, C + 0.025, fs);
    let y = -d + 0.17, A = g - 0.17 - y;
    if (a.hsr) {
      let I = Math.floor((A - 2) / 1.27);
      for (let P = 0; P < I; P++) {
        let L = y + 1.98 + P * 1.27;
        S(v, L, L + 1.06, T, C, on, 9e-3), S(v, L, L + 1.06, C - 0.12, C, 5796218, 0.012);
      }
      S(v, y, y + 1.02, l + 0.086, C + 0.1, 12107710, 9e-3), S(v, y + 0.2, y + 0.82, T, C, on, 0.012);
    } else {
      let I = a.tram ? e === "articulation" ? 2 : 1 : a.doors;
      for (let P = 0; P < I; P++) {
        let L = y + P * A / I, k = y + (P + 1) * A / I, B = Math.min(1.42, (k - L) * 0.47);
        S(v, L, L + B, l + 0.125, C + 0.12, 6910583, 8e-3), S(v, L + 0.038, L + B - 0.038, l + 0.16, C + 0.085, a.tram ? u : 13028812, 0.011), S(v, L + 0.1, L + B - 0.1, T, C, on, 0.013), S(v, L + B * 0.5 - 0.014, L + B * 0.5 + 0.014, l + 0.16, C + 0.083, B0, 0.015);
        let U = L + B + 0.12, D = k - 0.12;
        S(v, U, D, T, C, on, 9e-3), S(v, U, D, C - 0.18, C, 5466484, 0.012), D - U > 2.5 && S(v, (U + D) / 2 - 0.055, (U + D) / 2 + 0.055, T, C, fs, 0.014);
      }
    }
    let R = a.rubber ? 0.94 : a.gauge / 2e3 + 0.034;
    for (let I of W6) {
      let P = I * 0.33 * t, L = a.tram ? 0.22 : a.rubber ? 0.34 : 0.32;
      x(v * R, L + 0.05, P, 0.24, 0.31, a.tram ? 0.9 : 1.39, B0);
      for (let k = 0; k < 10; k++) {
        let B = (U, D) => [v * R + D, L + L * Math.cos(U * Math.PI * 0.2), P + L * Math.sin(U * Math.PI * 0.2)];
        b(B(k, -0.082), B(k, 0.082), B(k + 1, 0.082), B(k + 1, -0.082), 1580321), b(B(k, v * 0.082), B(k + 1, v * 0.082), [v * (R + 0.082), L, P], [v * (R + 0.082), L, P], fs);
      }
    }
  }
  x(0, l + 0.025, (g - d) / 2, 1.52 * r, 0.23, g + d - 0.06, B0), x(0, o + 0.08, (g - d) / 2, 1.14 * r, 0.16, Math.min(4.1, (g + d) * 0.56), 8753301);
  for (let v = -2; v <= 2; v++) x(0, o + 0.169, (g - d) / 2 + v * 0.22, 0.89 * r, 0.015, 0.066, fs);
  if (x(0, (l + o) / 2, -d - 0.1, 1.29 * r, o - l - 0.23, a.tram ? 0.19 : 0.29, B0), s || x(0, (l + o) / 2, d + 0.1, 1.29 * r, o - l - 0.23, a.tram ? 0.19 : 0.29, B0), s) {
    let v = (y, N, A, R, I, P, L) => b([-y, N, A], [y, N, A], [R, I, P], [-R, I, P], L);
    if (a.hsr) {
      v(0.79, 2.56, d - 3.51, 0.97, 3.33, d - 5.88, on), v(0.83, 2.79, d - 4.22, 0.84, 2.84, d - 4.36, 8557464);
      for (let y of W6) b([y * 0.49, 1.67, d - 1], [y * 0.75, 1.67, d - 1], [y * 0.89, 1.86, d - 1.52], [y * 0.56, 1.86, d - 1.52], B0);
    } else {
      let y = o - 0.375, N = d + 0.014;
      v(0.8 * r, T - 0.25, N, 0.77 * r, y, N, on), v(0.795 * r, T + 0.19, N + 4e-3, 0.765 * r, T + 0.3, N + 4e-3, 4413285), v(0.024, T - 0.25, N + 8e-3, 0.024, y, N + 8e-3, B0), v(0.78 * r, T - 0.53, N, 0.79 * r, T - 0.28, N, u), a.id === "emu800" && v(0.35 * r, T - 0.67, N + 8e-3, 0.78 * r, T - 0.41, N + 8e-3, 16763938);
    }
  }
  let M = new THREE90.BufferGeometry();
  return M.setAttribute("position", new THREE90.Float32BufferAttribute(h, 3)), M.setAttribute("color", new THREE90.Float32BufferAttribute(p, 3)), M.setAttribute("win", new THREE90.Float32BufferAttribute(W90, 1)), M.setIndex(_), M.computeVertexNormals(), M.computeBoundingSphere(), M;
}
const SM = { "mrt-BR": "wenhu", "mrt-G": "c381", "mrt-G_XBT": "metro-short", "mrt-R": "c381", "mrt-R_XBT": "metro-short", "mrt-O_XINZHUANG": "c381", "mrt-O_LUZHOU": "c381", "mrt-BL": "c321", "mrt-Y": "y100", "tymc-A": "airportlocal", "tmrt-TG": "taichung", "krtc-KR": "kaohsiung", "krtc-KO": "kaohsiung", "sanying-LB": "sanying", "ntdlrt-V": "danhai", "ntdlrt-VB": "danhai", "ntalrt-K": "ankeng", "krtc-C": "caf" };
const LU = { wenhu: ["wenhu", 4, 13.78, 2.54], c381: ["c381", 6, 23.5, 3.2], c321: ["c321", 6, 23.5, 3.2], "metro-short": ["c381", 3, 23.5, 3.2], y100: ["y100", 4, 68.43 / 4, 2.65], airportlocal: ["airportlocal", 4, 82.06 / 4, 3.03], taichung: ["taichung", 2, 22.17, 2.98], kaohsiung: ["kaohsiung", 3, 65.45 / 3, 3.15], sanying: ["sanying", 2, 17.5, 2.6], danhai: ["danhai", 5, 34.45 / 5, 2.65, 1], ankeng: ["ankeng", 5, 34.45 / 5, 2.65, 1], caf: ["caf", 5, 34 / 5, 2.65, 1] };
const DOORS = { wenhu: 2, y100: 3, sanying: 3, airportlocal: 3, taichung: 5 };
export function stockFor(line, color) {
  const key = SM[line];
  if (!key) return null;
  const [id, n, len, w, tram] = LU[key], rubber = key === "wenhu", uid = id + "|" + color;
  const base = cM[id] || [14540253, 2502710];
  if (color) cM[uid] = [base[0], new THREE90.Color(color).getHex()];
  else cM[uid] = base;
  return { key, id: uid, model: id, tram: !!tram, hsr: false, tra: false, rubber, width: w, lengths: Array(n).fill(len), length: n * len, gauge: rubber ? 1880 : 1435, doors: DOORS[key] ?? 4, height: tram ? 3.33 : rubber ? 3.06 : 3.57 };
}
const cache = /* @__PURE__ */ new Map();
export function carGeometry(stock, kind, len) {
  const k = stock.id + "|" + kind + "|" + len.toFixed(3);
  if (!cache.has(k)) {
    const g = fu(stock, kind, len), d = du(stock, len);
    cache.set(k, { g, tris: g.index.count / 3, lampZ: d.end, signZ: d.end, height: stock.height });
  }
  return cache.get(k);
}
