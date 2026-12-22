// 地圖座標與車窗線形之間的換算，以及把取樣點接成平順的行駛曲線。純函式，車窗與離線驗收共用。
const F = 1 / 298.257222101, N3 = F / (2 - F), RADIUS = .9999 * 6378137 / (1 + N3) * (1 + N3 ** 2 / 4 + N3 ** 4 / 64);
const ALPHA = [N3 / 2 - 2 * N3 ** 2 / 3 + 5 * N3 ** 3 / 16, 13 * N3 ** 2 / 48 - 3 * N3 ** 3 / 5, 61 * N3 ** 3 / 240], Q0 = 2 * Math.sqrt(N3) / (1 + N3);
// 經緯度 → TWD97 TM2（中央經線 121°），台灣範圍誤差小於 1 mm。
export function tm2(lon, lat) {
  const p = Math.sin(lat * Math.PI / 180), l = (lon - 121) * Math.PI / 180, t = Math.sinh(Math.atanh(p) - Q0 * Math.atanh(Q0 * p));
  const x = Math.atan2(t, Math.cos(l)), y = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t));
  let E = y, N = x;
  for (let i = 0; i < 3; i++) { const j = 2 * (i + 1); E += ALPHA[i] * Math.cos(j * x) * Math.sinh(j * y); N += ALPHA[i] * Math.sin(j * x) * Math.cosh(j * y); }
  return [250000 + RADIUS * E, RADIUS * N];
}
// 地圖股道 {xy:[經,緯,…], m:[各點里程，第一點為 0]} → 每 STEP 公尺里程一點的平面座標。
export const STEP = 10;
export function plane({xy, m}) {
  const n = m.length, len = m[n - 1], k = Math.max(1, Math.ceil(len / STEP)), p = new Float64Array(2 * k + 2);
  let i = 0, a = tm2(xy[0], xy[1]), b = tm2(xy[2], xy[3]);
  for (let j = 0; j <= k; j++) {
    const c = j * STEP;
    while (i < n - 2 && m[i + 1] < c) { i++; a = b; b = tm2(xy[2 * i + 2], xy[2 * i + 3]); }
    const u = (c - m[i]) / (m[i + 1] - m[i] || 1);
    p[2 * j] = a[0] + (b[0] - a[0]) * u; p[2 * j + 1] = a[1] + (b[1] - a[1]) * u;
  }
  return {p, count: k + 1};
}
export function pointAt({p, count}, c) {
  const x = c / STEP, i = Math.max(0, Math.min(count - 2, Math.floor(x))) * 2, u = x - i / 2;
  return [p[i] + (p[i + 2] - p[i]) * u, p[i + 1] + (p[i + 3] - p[i + 1]) * u];
}

// 車窗線路。points＝[E,N,高,里程,…]。head、tail＝[換線車站或線路端點的共用路徑, 站點里程]（見 joint.mjs），那一段改走共用路徑。
export function createLine(points, {head, tail} = {}) {
  const from = head ? head[1] + head[0].to : -Infinity, to = tail ? tail[1] + tail[0].from : Infinity, lay = ([J, s]) => J.points.map(p => [p[0], p[1], p[2], s + p[3]]);
  const P = head || tail ? [...head ? lay(head).filter(p => p[3] < from) : [], ...points.filter(p => p[3] >= from && p[3] <= to), ...tail ? lay(tail).filter(p => p[3] > to) : []] : points, last = P.length - 2;
  const find = s => { let a = 0, b = P.length - 1; while (a + 1 < b) { const m = a + b >> 1; if (P[m][3] <= s) a = m; else b = m; } return a; };
  return {
    points: P,
    // 投影：s 全線里程、lat 橫距（行車方向右側為正）、d 離線路多遠
    project(E, N, hint = null, span = 1500) {
      const a = hint == null ? 0 : Math.max(0, find(hint - span)), b = hint == null ? last : Math.min(last, find(hint + span));
      let best = Infinity, s = 0, lat = 0;
      for (let i = a; i <= b; i++) {
        const p = P[i], q = P[i + 1], x = q[0] - p[0], y = q[1] - p[1], l = x * x + y * y || 1, u = ((E - p[0]) * x + (N - p[1]) * y) / l, t = u < 0 && i ? 0 : u > 1 && i < last ? 1 : u;
        const dx = E - p[0] - x * t, dy = N - p[1] - y * t, d = dx * dx + dy * dy;
        if (d < best) { best = d; s = p[3] + (q[3] - p[3]) * t; lat = (dx * y - dy * x) / Math.sqrt(l); }
      }
      return {s, lat, d: Math.sqrt(best)};
    }
  };
}

// 站間的量尺：每 STEP 公尺一個橫斷面。section(r) → {E,N,cs,sn}，(cs,sn) 為右方、(−sn,cs) 為前方的單位向量。
const CELL = 500, NEAR = 60, REACH = 250;
export function createRuler(section, from, to) {
  const base = Math.floor(from / STEP), n = Math.ceil(to / STEP) - base + 1, q = new Float64Array(4 * n), cells = new Set();
  for (let i = 0; i < n; i++) {
    const c = section((base + i) * STEP), x = Math.floor(c.E / CELL), y = Math.floor(c.N / CELL);
    q[4 * i] = c.E; q[4 * i + 1] = c.N; q[4 * i + 2] = c.cs; q[4 * i + 3] = c.sn;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) cells.add((x + u) * 65536 + y + v);
  }
  const far = (i, E, N) => (E - q[4 * i]) ** 2 + (N - q[4 * i + 1]) ** 2, ahead = (i, E, N) => (N - q[4 * i + 1]) * q[4 * i + 2] - (E - q[4 * i]) * q[4 * i + 3];
  return {
    close: (E, N) => cells.has(Math.floor(E / CELL) * 65536 + Math.floor(N / CELL)),
    // 平面點 → r 與橫距 d（右正），i 給下一點當起點；離線路太遠或超出兩端回 null
    locate(E, N, i) {
      if (i == null) { let best = Infinity; for (let k = 0; k < n; k += 3) { const d = far(k, E, N); if (d < best) { best = d; i = k; } } }
      let d = far(i, E, N);
      for (;;) { const a = i ? far(i - 1, E, N) : Infinity, b = i < n - 1 ? far(i + 1, E, N) : Infinity; if (a < d && a <= b) { d = a; i--; } else if (b < d) { d = b; i++; } else break; }
      if (d > (NEAR + STEP) ** 2) return null;
      let k = i, u = ahead(i, E, N); if (u < 0) { if (!i) return null; k = i - 1; } else if (i === n - 1) { if (u > 0) return null; k = i - 1; }
      const a = ahead(k, E, N), b = ahead(k + 1, E, N), f = a - b > 0 ? Math.max(0, Math.min(1, a / (a - b))) : 0, j = 4 * k, g = 1 - f;
      const cs = q[j + 2] * g + q[j + 6] * f, sn = q[j + 3] * g + q[j + 7] * f, lat = ((E - q[j] * g - q[j + 4] * f) * cs + (N - q[j + 1] * g - q[j + 5] * f) * sn) / Math.hypot(cs, sn);
      return Math.abs(lat) > NEAR ? null : {r: (base + k + f) * STEP, d: lat, i};
    }
  };
}
// 地圖股道在站間座標的樣子：每 STEP 公尺車行里程一點的 r（s）與橫距（d）。
// 離本線 NEAR 公尺以上沒有橫距，但 r 照車行里程再往外延，車頭先離開走廊時整列車才不會突然消失。
export function laneOn(ruler, P) {
  const n = P.count, s = new Float64Array(n).fill(NaN), d = new Float64Array(n).fill(NaN); let hint = null, any = false;
  for (let i = 0; i < n; i += 10) {
    if (!ruler.close(P.p[2 * i], P.p[2 * i + 1])) { hint = null; continue; }
    for (let j = i; j < Math.min(n, i + 10); j++) { const x = ruler.locate(P.p[2 * j], P.p[2 * j + 1], hint); if (x) { s[j] = x.r; d[j] = x.d; hint = x.i; any = true; } else hint = null; }
  }
  if (!any) return null;
  for (let i = 0; i < n;) {
    if (!Number.isNaN(s[i])) { i++; continue; }
    let j = i; while (j < n && Number.isNaN(s[j])) j++;
    const a = i > 1 ? Math.sign(s[i - 1] - s[i - 2]) : 0, b = j < n - 1 ? Math.sign(s[j + 1] - s[j]) : 0, u = i ? s[i - 1] : 0, v = j < n ? s[j] : 0, w = j - i + 1;
    if (i && j < n && w < 2 * REACH) for (let k = i; k < j; k++) s[k] = u + (v - u) * (k - i + 1) / w;
    else for (let k = i; k < j; k++) { const e = k - i + 1, f = j - k; if (a && e <= REACH) s[k] = u + a * e * STEP; else if (b && f <= REACH) s[k] = v - b * f * STEP; }
    i = j;
  }
  return {s, d};
}

// 單調、速度連續的曲線。等加速度的取樣會還原成等加速度；停著的地方速度就是 0。
export function smooth(T, X) {
  const n = T.length, M = new Float64Array(n), slope = i => (X[i + 1] - X[i]) / (T[i + 1] - T[i]);
  for (let i = 1; i < n - 1; i++) {
    const a = slope(i - 1), b = slope(i), h = T[i] - T[i - 1], g = T[i + 1] - T[i];
    if (a * b > 0) { const m = (a * g + b * h) / (h + g); M[i] = Math.sign(m) * Math.min(Math.abs(m), 3 * Math.min(Math.abs(a), Math.abs(b))); }
  }
  if (n > 1) { M[0] = slope(0); M[n - 1] = slope(n - 2); if (n > 2) { M[0] = end(slope(0), M[1]); M[n - 1] = end(slope(n - 2), M[n - 2]); } }
  function end(d, m) { const v = 1.5 * d - .5 * m; return v * d <= 0 ? 0 : Math.abs(v) > 3 * Math.abs(d) ? 3 * d : v; }
  let k = 0;
  return {from: T[0], to: T[n - 1], at(t) {
    if (!(t > T[0])) return {x: X[0], v: 0};
    if (t >= T[n - 1]) return {x: X[n - 1], v: 0};
    if (!(T[k] <= t && t < T[k + 1])) { if (T[k + 1] <= t && t < T[k + 2]) k++; else { let a = 0, b = n - 1; while (a + 1 < b) { const m = a + b >> 1; if (T[m] <= t) a = m; else b = m; } k = a; } }
    const h = T[k + 1] - T[k], u = (t - T[k]) / h, a = X[k], b = X[k + 1], p = M[k] * h, q = M[k + 1] * h, d = b - a;
    return {x: a + u * (p + u * (3 * d - 2 * p - q + u * (p + q - 2 * d))), v: (p + u * (2 * (3 * d - 2 * p - q) + 3 * u * (p + q - 2 * d))) / h};
  }};
}
