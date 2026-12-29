// 自製列車的車體：由一組參數即時長出來。斷面、車頭曲線、門窗、轉向架的規則搬自車庫車模的建模腳本
// （prototypes/tiny-trains/blender/tw-v2 的 zoned_shell、emu_body、bogies），所以長出來的車跟車庫裡的車同一種比例與質感。
// 輸出跟車庫車模同格式：一份 geometry＋分組＋材質名，塗裝、車窗內裝、燈都能沿用。軸向：車頭 +X、左 +Y、上 +Z，公尺（Q 版比例）。
// 這一檔只算幾何，不碰 three：車庫跟車窗頁各有一份 three，誰要用誰自己包成網格（train-dress.js）；地圖直接讀三角形（train-map.js）。
import { furnish } from './train-room.js';
import { NOSES, WINDOWS } from './train-spec.js';

const { sin, cos, PI, max, min, abs, sqrt, hypot, ceil, round } = Math, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => min(b, max(a, v));
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = v => { const l = hypot(...v) || 1; return v.map(x => x / l); };

// ── 幾何收集：同材質放一起 ──
const TONES = new Map(), linear = hex => [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
class Kit {
  bags = new Map(); flip = false; lean = null;
  /** 'room:#顏色' 都收在同一個 room 材質裡，顏色記在頂點上 */
  bag(m) { const [name, hex] = m.split(':'); let b = this.bags.get(name); if (!b) this.bags.set(name, b = { p: [], n: [], i: [], c: hex ? [] : null, tone: null }); if (hex) { b.tone = TONES.get(hex); if (!b.tone) TONES.set(hex, b.tone = linear(hex)); } return b; }
  /** P 頂點、F 面。smooth 共用法線；pick(面心) 可以把同一張網格分到不同材質，法線仍連續；回傳 null 就是開洞 */
  add(mat, P, F, smooth = false, pick = null) {
    if (this.lean) P = P.map(([x, y, z]) => [x, y - Math.sign(y) * this.lean(z), z]);
    if (this.flip) P = P.map(([x, y, z]) => [-x, -y, z]);
    const N = smooth ? P.map(() => [0, 0, 0]) : null, faceN = f => { let n = [0, 0, 0]; for (let k = 1; k + 1 < f.length; k++) { const c = cross(sub(P[f[k]], P[f[0]]), sub(P[f[k + 1]], P[f[0]])); n = n.map((v, i) => v + c[i]); } return n; };
    if (smooth) { for (const f of F) { const n = faceN(f); for (const k of f) for (let i = 0; i < 3; i++) N[k][i] += n[i]; } }
    const maps = new Map();
    for (const f of F) {
      const mean = i => f.reduce((s, k) => s + P[k][i], 0) / f.length, e = this.flip ? -1 : 1, m = pick ? pick(mean(2), e * mean(0), e * mean(1)) : mat; if (m === null) continue; const b = this.bag(m), flat = smooth ? null : unit(faceN(f)), tone = b.c && b.tone; let ids;
      if (smooth) { let map = maps.get(m); if (!map) maps.set(m, map = new Map()); ids = f.map(k => { let j = map.get(k); if (j === undefined) { j = b.p.length / 3; map.set(k, j); b.p.push(...P[k]); b.n.push(...unit(N[k])); if (tone) b.c.push(...tone); } return j; }); }
      else ids = f.map(k => { const j = b.p.length / 3; b.p.push(...P[k]); b.n.push(...flat); if (tone) b.c.push(...tone); return j; });
      for (let k = 1; k + 1 < ids.length; k++) b.i.push(ids[0], ids[k], ids[k + 1]);
    }
  }
  /** 面要朝外（影子的偏移才對）。at 是貼著的曲面，往外一點的方向跟第一片的法線相反就整批翻面 */
  outward(at, u, v, P, F) { if (!F.length) return F; const f = F[0], n = cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]])), d = sub(at(u, v, .05), at(u, v, 0)); return n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? F.map(q => [...q].reverse()) : F; }
  convex(mat, P, F) { const c = [0, 1, 2].map(i => P.reduce((s, p) => s + p[i], 0) / P.length); this.add(mat, P, F.map(f => { const n = cross(sub(P[f[1]], P[f[0]]), sub(P[f[2]], P[f[0]])), d = sub(P[f[0]], c); return n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? [...f].reverse() : f; })); }
  box(mat, [x, y, z], [a, b, c], bevel = .02) {
    const h = [a / 2, b / 2, c / 2], e = min(bevel, min(a, b, c) / 3), P = [], id = {};
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) for (let ax = 0; ax < 3; ax++) { const s = [i, j, k]; id[[i, j, k, ax]] = P.length; P.push([x, y, z].map((o, q) => o + s[q] * (h[q] - (q === ax ? 0 : e)))); }
    const F = [], at = (s, ax) => id[[...s, ax]], S = [-1, 1];
    for (let ax = 0; ax < 3; ax++) for (const d of S) { const [u, v] = [0, 1, 2].filter(q => q !== ax), c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => { const s = [0, 0, 0]; s[ax] = d; s[u] = m; s[v] = n; return at(s, ax); }); F.push(c4); }
    for (let ax = 0; ax < 3; ax++) { const [u, v] = [0, 1, 2].filter(q => q !== ax); for (const m of S) for (const n of S) { const s = d => { const t = [0, 0, 0]; t[ax] = d; t[u] = m; t[v] = n; return t; }; F.push([at(s(-1), u), at(s(1), u), at(s(1), v), at(s(-1), v)]); } }
    for (const i of S) for (const j of S) for (const k of S) F.push([0, 1, 2].map(ax => at([i, j, k], ax)));
    this.convex(mat, P, F);
  }
  cyl(mat, c, r, d, axis = 'Z', n = 24, r2 = r) {
    const P = [], ax = 'XYZ'.indexOf(axis), [u, v] = [(ax + 1) % 3, (ax + 2) % 3];
    for (const [s, q] of [[-1, r], [1, r2]]) for (let i = 0; i < n; i++) { const p = [...c]; p[ax] += s * d / 2; p[u] += q * cos(2 * PI * i / n); p[v] += q * sin(2 * PI * i / n); P.push(p); }
    this.add(mat, P, Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + (i + 1) % n, n + i]), true);
    this.add(mat, P, [[...Array(n).keys()].reverse(), [...Array(n).keys()].map(i => i + n)]);
  }
  torus(mat, c, R, r, axis = 'Y', n = 32, m = 6) {
    const P = [], ax = 'XYZ'.indexOf(axis), [u, v] = [(ax + 1) % 3, (ax + 2) % 3]; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = 2 * PI * i / n, b = 2 * PI * j / m, p = [...c]; p[u] += (R + r * cos(b)) * cos(a); p[v] += (R + r * cos(b)) * sin(a); p[ax] += r * sin(b); P.push(p); }
    this.add(mat, P, Array.from({ length: n * m }, (_, q) => { const i = q / m | 0, j = q % m; return [i * m + j, (i + 1) % n * m + j, (i + 1) % n * m + (j + 1) % m, i * m + (j + 1) % m]; }), true);
  }
  tube(mat, pts, r, n = 8) {
    for (let k = 0; k + 1 < pts.length; k++) { const a = pts[k], b = pts[k + 1], d = unit(sub(b, a)); let u = cross(d, [0, 0, 1]); if (hypot(...u) < .01) u = cross(d, [0, 1, 0]); u = unit(u); const v = cross(d, u), P = []; for (const p of [a, b]) for (let i = 0; i < n; i++) P.push(p.map((o, q) => o + r * (cos(2 * PI * i / n) * u[q] + sin(2 * PI * i / n) * v[q]))); this.add(mat, P, Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + (i + 1) % n, n + i]), true); }
  }
  /** 圓角薄片。side：立在車側（法線 ±Y）；front：立在車端（法線 ±X）；top：平放 */
  panel(mat, c, w, h, r = .05, depth = .018, plane = 'side') {
    const q = min(r, w / 2 - .001, h / 2 - .001), ring = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 5; i++) { const a = (a0 + i / 5) * PI / 2; ring.push([sx * (w / 2 - q) + q * cos(a), sz * (h / 2 - q) + q * sin(a)]); }
    const n = ring.length, put = (u, v, d) => plane === 'side' ? [c[0] + u, c[1] + d, c[2] + v] : plane === 'front' ? [c[0] + d, c[1] + u, c[2] + v] : [c[0] + u, c[1] + v, c[2] + d], P = [-1, 1].flatMap(s => ring.map(([u, v]) => put(u, v, s * depth / 2)));
    this.convex(mat, P, [[...Array(n).keys()], [...Array(n).keys()].map(i => i + n), ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + (i + 1) % n, n + i])]);
  }
  /** 兩圈輪廓（外 A、內 B）中間的框，厚度從 d0 到 d1。put(u, v, 往外多少) 回傳點 */
  rim(mat, put, A, B, d0, d1) {
    const n = A.length, P = [[A, d1], [B, d1], [A, d0], [B, d0]].flatMap(([o, d]) => o.map(([u, v]) => put(u, v, d))), F = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, j, n + j, n + i], [n + i, n + j, 3 * n + j, 3 * n + i], [2 * n + i, 2 * n + j, j, i]); } this.add(mat, P, this.outward(put, ...A[0], P, F));
  }
  sheet(mat, put, A, d) { const P = A.map(([u, v]) => put(u, v, d)), n = A.length, t = this.outward(put, ...A[0], [P[0], P[n / 3 | 0], P[n * 2 / 3 | 0]], [[0, 1, 2]])[0][0]; this.add(mat, P, [t ? [...A.keys()].reverse() : [...A.keys()]]); }
  /** 有斜度的方塊，朝向可以轉：u 左右、t 前後（往前是正），top 把上緣往前推多少 */
  slab(mat, [x, y, yaw = 0], u0, u1, t0, t1, z0, z1, top = 0) {
    const s = sin(yaw), c = cos(yaw), P = []; for (const [z, q] of [[z0, 0], [z1, top]]) for (const [u, t] of [[u0, t0], [u1, t0], [u1, t1], [u0, t1]]) P.push([x + (t + q) * c - u * s, y + (t + q) * s + u * c, z]);
    this.add(mat, P, [[0, 1, 2, 3], [7, 6, 5, 4], [4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3]]);
  }
  /** 橢球的一段：v 從 a 到 b（0 是頂） */
  ball(mat, [x, y, z], [rx, ry, rz], a = 0, b = PI, n = 12, m = 7) {
    const P = []; for (let i = 0; i <= m; i++) for (let j = 0; j < n; j++) { const v = lerp(a, b, i / m), h = 2 * PI * j / n; P.push([x + rx * sin(v) * cos(h), y + ry * sin(v) * sin(h), z + rz * cos(v)]); }
    this.add(mat, P, Array.from({ length: n * m }, (_, q) => { const i = q / n | 0, j = q % n; return [i * n + j, (i + 1) * n + j, (i + 1) * n + (j + 1) % n, i * n + (j + 1) % n]; }), true);
  }
  /** 貼在曲面上的圓角片。at(u, v, 往外多少) 回傳點；edge 收邊往裡折（0＝只有一面）；us、vs 是要對齊的位置，skip(u, v) 開洞 */
  wrap(mat, at, u, v, w, h, r, off, { rows = 14, cols = 18, skew = 0, taper = 0, edge = off * .9, us = [], vs: zs = [], skip = null } = {}) {
    const P = [], half = t => { const d = abs(t) * h / 2, k = h / 2 - r; return (w / 2 - (d > k ? r - sqrt(max(0, r * r - (d - k) ** 2)) : 0)) * (1 - taper * t); }, id = (i, j) => i * (cols + 1) + j;
    const vs = merge(Array.from({ length: rows + 1 }, (_, i) => { const t = 2 * i / rows - 1; return abs(t) < 1e-9 ? 0 : Math.sign(t) * (1 - (1 - abs(t)) ** 1.35); }), zs.map(z => (z - v) * 2 / h)), hs = merge(Array.from({ length: cols + 1 }, (_, j) => 2 * j / cols - 1), us.map(y => (y - u) * 2 / w)); rows = vs.length - 1; cols = hs.length - 1;
    for (const o of [off, off - edge]) for (const t of vs) for (let j = 0; j <= cols; j++) { const uu = u + half(t) * hs[j]; P.push(at(uu, v + t * h / 2 + (typeof skew === 'function' ? skew(uu) : skew * abs(uu)), o)); }
    const F = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (!skip || !skip(u + (hs[j] + hs[j + 1]) * w / 4, v + (vs[i] + vs[i + 1]) * h / 4)) F.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]); const F2 = this.outward(at, u, v, P, F), flat = F2 === F; this.add(mat, P.slice(0, (rows + 1) * (cols + 1)), F2, true); if (!edge) return;
    const rim = [...Array.from({ length: cols }, (_, j) => id(0, j)), ...Array.from({ length: rows }, (_, i) => id(i, cols)), ...Array.from({ length: cols }, (_, j) => id(rows, cols - j)), ...Array.from({ length: rows }, (_, i) => id(rows - i, 0))], N = (rows + 1) * (cols + 1);
    this.add(mat, P, rim.map((a, k) => { const b = rim[(k + 1) % rim.length]; return flat ? [a, a + N, b + N, b] : [b, b + N, a + N, a]; }), true);
  }
  /** 曲面 at(u, v, 往外多少) 上的一塊方片 */
  patch(mat, at, u0, u1, v0, v1, o = 0, n = 10, m = 8) {
    const P = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(at(lerp(u0, u1, i / n), lerp(v0, v1, j / m), o));
    this.add(mat, P, this.outward(at, (u0 + u1) / 2, (v0 + v1) / 2, [P[(n / 2 | 0) * (m + 1) + (m / 2 | 0)], P[((n / 2 | 0) + 1) * (m + 1) + (m / 2 | 0)], P[((n / 2 | 0) + 1) * (m + 1) + (m / 2 | 0) + 1]], [[0, 1, 2]])[0][0] ? Array.from({ length: n * m }, (_, q) => { const i = q / m | 0, j = q % m, k = i * (m + 1) + j; return [k + 1, k + m + 2, k + m + 1, k]; }) : Array.from({ length: n * m }, (_, q) => { const i = q / m | 0, j = q % m, k = i * (m + 1) + j; return [k, k + m + 1, k + m + 2, k + 1]; }), true);
  }
  /** 曲面上的格子，us、vs 是每一條線的位置，skip(u, v) 的格子不做 */
  lattice(mat, at, us, vs, o = 0, skip = null) {
    const m = vs.length, F = []; for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < m; j++) if (!skip || !skip((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) F.push([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]);
    const P = us.flatMap(u => vs.map(v => at(u, v, o))), g = F[F.length >> 1]; if (!g) return; const i = g[0] / m | 0, j = g[0] % m; this.add(mat, P, this.outward(at, us[i], vs[j], g.map(k => P[k]), [[0, 1, 2]])[0][0] ? F.map(f => [...f].reverse()) : F, true);
  }
  /** 繞著一條軸轉出來的零件：dir 朝外，rows 是一圈一圈的 [半徑, 往外多少, 到下一圈的材質] */
  turn(o, dir, rows, n = 20) {
    const w = unit(dir), u = unit(abs(w[2]) < .9 ? cross([0, 0, 1], w) : cross([0, 1, 0], w)), v = cross(w, u), at = ([r, h]) => Array.from({ length: r ? n : 1 }, (_, i) => { const a = 2 * PI * i / n, c = r * cos(a), s = r * sin(a); return o.map((q, k) => q + u[k] * c + v[k] * s + w[k] * h); });
    for (let k = 0; k + 1 < rows.length; k++) { const m = rows[k][2], A = at(rows[k]), B = at(rows[k + 1]); if (m) this.add(m, [...A, ...B], Array.from({ length: n }, (_, i) => { const j = (i + 1) % n; return A.length < 2 ? [0, 1 + j, 1 + i] : B.length < 2 ? [i, j, n] : [i, j, n + j, n + i]; }), true); }
  }
  /** 貼著 at 的細線：板子的接縫、門縫、蓋子的輪廓。o 是往外多少 */
  line(mat, at, pts, w, o, closed = false) {
    if (closed) pts = [...pts, pts[0]]; const l = []; for (let k = 0; k + 1 < pts.length; k++) { const [a, b] = [pts[k], pts[k + 1]], m = max(1, ceil(hypot(b[0] - a[0], b[1] - a[1]) / (at.flat ? 9 : .06))); for (let i = 0; i < m; i++) l.push([lerp(a[0], b[0], i / m), lerp(a[1], b[1], i / m)]); } l.push(pts.at(-1));
    const m = l.length - 1, P = l.flatMap(([u, v], i) => { const side = (a, b) => { const d = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; }, p = side(l[i ? i - 1 : closed ? m - 1 : 0], i || closed ? l[i] : l[1]), q = side(i < m || closed ? l[i] : l[m - 1], l[i < m ? i + 1 : closed ? 1 : m]), k = max(.4, (1 + p[0] * q[0] + p[1] * q[1]) / 2), x = (p[0] + q[0]) / 2 / k * w / 2, y = (p[1] + q[1]) / 2 / k * w / 2; return [at(u + x, v + y, o), at(u - x, v - y, o)]; });
    this.add(mat, P, this.outward(at, ...l[0], P, Array.from({ length: m }, (_, i) => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2])), true);
  }
  /** 一片長方形，貼在 at 上 */
  tile(mat, at, u0, u1, v0, v1, o) { const P = [at(u0, v0, o), at(u1, v0, o), at(u1, v1, o), at(u0, v1, o)]; this.add(mat, P, this.outward(at, u0, v0, P, [[0, 1, 2, 3]])); }
  /** 長方塊，沒有倒角 */
  bar(mat, x0, x1, y0, y1, z0, z1) { this.slab(mat, [0, 0], min(y0, y1), max(y0, y1), x0, x1, z0, z1); }
  /** 點矩陣字：h 是字高，e 是字往哪個方向排（從外面看是往右） */
  word(mat, at, u, v, h, o, e = 1) { const q = h / 12, P = [], F = []; DOTS.forEach((rows, k) => rows.forEach((row, i) => { for (const m of row.matchAll(/#+/g)) { const a = u + e * q * (m.index - 13.5 + k * 14), b = a + e * q * (m[0].length - .12), z = v + h / 2 - q * i, n = P.length; P.push(at(a, z, o), at(b, z, o), at(b, z - q * .86, o), at(a, z - q * .86, o)); F.push([n, n + 1, n + 2, n + 3]); } })); this.add(mat, P, this.outward(at, u, v, P, F)); }
}
/** 方向幕上的「軌島」 */
const DOTS = ['...#....#..../#######.#..../...#..######./######..#..#./#..#.#..#..#./######..#..#./#..#.#..#..#./######..#..#./...#....#..#./#######.#..#./...#...#...##/...#..#....##', '.....##....../..#########../..#.......#../..#########../..#.......#../..#########../..#........../..###########/............#/.#...#...#..#/.#...#...#..#/.#########.##'].map(g => g.split('/'));
/** 長方形 [u0, u1, v0, v1] 扣掉幾塊，剩下的切成幾片 */
const minus = (list, cuts) => cuts.reduce((l, [a, b, c, d]) => l.flatMap(t => { const [p, q, r, s] = t; return a >= q || b <= p || c >= s || d <= r ? [t] : [[p, a, r, s], [b, q, r, s], [max(p, a), min(q, b), r, c], [max(p, a), min(q, b), d, s]].filter(([i, j, k, m]) => j - i > .004 && m - k > .004); }), list);

/** 兩份位置併在一起，太近的只留一個 */
const merge = (a, b) => [...a, ...b.filter(v => v > a[0] && v < a[a.length - 1])].sort((p, q) => p - q).filter((v, i, l) => !i || v - l[i - 1] > 1e-4);
/** 圓角方形的一圈點，同樣的 k 點數一樣，兩圈才接得起來 */
const oval = (u, v, w, h, r = .001, k = 5) => { const q = max(.001, min(r, w / 2 - .001, h / 2 - .001)), P = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= k; i++) { const a = (a0 + i / k) * PI / 2; P.push([u + sx * (w / 2 - q) + q * cos(a), v + sz * (h / 2 - q) + q * sin(a)]); } return P; };
const loop = oval;

const interp = (p, z) => { if (z <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (z <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; };
// 折線的曲線磨圓：樣條通過每個點
const curve = p => { const out = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(p.length - 1, i + 2)], s1 = (c[1] - a[1]) / (c[0] - a[0] || 1), s2 = (d[1] - b[1]) / (d[0] - b[0] || 1), h = c[0] - b[0]; for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t; out.push([b[0] + h * t, (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * h * s1 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * h * s2]); } } out.push(p[p.length - 1]); return out; };

const LINING = 'room:#E6E2D6', Z0 = .83, RB = .12, wy0 = 1.432;
/** lod 1 是遠看用的：車側不開洞、裡面沒有東西。long 是車身比 Q 版長幾倍（照真實長度的車）。
 *  bogie: false 不做轉向架與車輪，照回傳的 bogies 自己擺；folk: false 車裡不放人偶，座位照樣回傳 */
export function buildCar(d, role = 'head', { lod = 0, long = 1, bogie = true, folk = true } = {}) {
  const K = new Kit(), loco = d.kind === 'loco' && role !== 'mid', head = role === 'head', kind = role === 'mid' ? d.type || 'seat' : null;
  const two = kind ? kind === 'dbl' : !loco && +d.deck === 2, hoods = loco && d.form && d.form !== 'box', DBL = { up: 3.13 + d.H - 3.45, lo: 1.46, h: .64 };
  const lite = lod > 0, holes = [], late = [], put = s => (u, v, y) => [u, s * y, v];   // holes：車側的窗洞 [哪一側, x0, x1, z0, z1]，side 0 是車頂；late：等窗洞都定了才做的車殼
  const L = d.L * long, W = 2.84, H = two ? d.H + .66 : d.H, lean = two ? z => max(0, z - 2.66) * .17 : d.section === 'tilt' ? z => max(0, z - .95) * .085 : () => 0, rt = d.section === 'round' ? .62 : .42, N = NOSES[d.nose], tip = L / 2, up = z => Z0 + (z - Z0) * (H - Z0) / (3.45 - Z0);
  const half = z => side(z) - lean(z), side = z => { if (z < Z0 + RB) { const q = Z0 + RB - z; return W / 2 - RB + sqrt(max(0, RB * RB - q * q)); } if (z > H - rt) { const q = z - (H - rt); return W / 2 - rt + sqrt(max(0, rt * rt - q * q)); } return W / 2; };
  const cut = H - .12, paint = z => (z > cut ? 'droof' : 'dbody'), bz = two ? (d.beltZ ?? 1.62) + .76 : up(d.beltZ ?? 1.62), bh = d.beltH ?? .15, door = d.paint.door && d.paint.door !== 'body' ? 'ddoor' : 'dbody', r0 = (loco ? 1.42 : 1.02) + (long > 1 ? .55 : 0), gear = L * .31 + r0;
  /** 裙板下緣的高度：轉向架的地方往上收，接下一節的那一端不再放下來 */
  const ZB = two ? .56 : .42, low = x => lerp(two || d.rail === 'hsr' ? .70 : .79, ZB, (abs(x) > L * .31 && (kind || (x < 0 && !loco))) ? 0 : clamp((abs(abs(x) - L * .31) - r0 + .10) / .26, 0, 1));
  /** 裙板比車側外面多少：下半往裡收 */
  const tuck = z => (z > .62 ? .010 : .010 - .30 * (.62 - z) ** 1.4);
  // 斷面：底、側、肩、頂。窗洞的上下緣要剛好落在線上
  const [q0, q1, q2] = kind && kind !== 'tail' ? [8, 3, 12] : [14, 12, 18];   // 沒有車頭的車，側面是平的，不用切那麼細
  const heights = () => [...new Set([...Array.from({ length: q0 + 1 }, (_, i) => Z0 + RB * (1 - cos(i / q0 * PI / 2))), ...Array.from({ length: q1 + 1 }, (_, i) => lerp(Z0 + RB, H - rt, i / q1)), ...Array.from({ length: q2 + 1 }, (_, i) => H - rt + rt * sin(i / q2 * PI / 2)), cut, ...(two ? [2.66] : []), ...holes.flatMap(h => [h[3], h[4]])].filter(z => z >= Z0 && z <= H).map(z => +z.toFixed(4)))].sort((a, b) => a - b);
  const top = Array.from({ length: 9 }, (_, j) => [half(H) * (1 - 2 * (j + 1) / 10), H]), under = Array.from({ length: 9 }, (_, j) => [half(Z0) * (-1 + 2 * (j + 1) / 10), Z0]);
  const hoop = () => [...zs.map(z => [half(z), z]), ...top, ...[...zs].reverse().map(z => [-half(z), z]), ...under];
  let zs = heights(), ring = hoop(), n = ring.length;
  let level = (x, z) => z; const hit = (x, y, z) => { z = level(x, z); return holes.some(h => (h[0] ? y * h[0] > 0 : true) && x > h[1] && x < h[2] && z > h[3] && z < h[4]); };
  /** 從 a 到 b，中間每個窗邊都切一刀 */
  const cuts = (a, b) => merge([a, b], holes.flatMap(h => [h[1], h[2]]));
  const open = (s, x, z, w, h) => holes.push([s, x - w / 2, x + w / 2, z - h / 2, z + h / 2]);
  const tube = (rows, pick = paint) => K.add('dbody', rows.flat(), rows.slice(1).flatMap((_, k) => Array.from({ length: n }, (_, i) => [k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i])), true, (z, x, y) => (hit(x, y, z) ? null : pick(level(x, z), x)));
  // 近看版的小零件。wall(s)：貼在車側，o 是離車身幾公分；seam 是接縫
  const wall = s => Object.assign((u, v, o) => [u, s * (W / 2 + o), v], { flat: true }), box4 = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], seam = (s, pts, closed = false, o = .014, w = .012) => K.line('frame', wall(s), pts, w, o, closed);
  /** 直的扶手，兩頭有座 */
  const grab = (x, y, z0, z1, r = .015) => { const i = y - Math.sign(y) * .05; K.tube('metal', [[x, y, z0], [x, y, z1]], r, 6); for (const z of [z0 + .04, z1 - .04]) K.tube('metal', [[x, i, z], [x, y, z]], r * .8, 5); };
  /** 百葉：黑底加幾片 */
  const louver = (at, u0, u1, v0, v1, o, n = 5, mat = 'chassis') => { K.tile('frame', at, u0, u1, v0, v1, o); const h = (v1 - v0) / n; for (let i = 0; i < n; i++) K.tile(mat, at, u0 + .02, u1 - .02, v0 + h * (i + .3), v0 + h * (i + .82), o + .006); };
  /** 一顆燈：鍍鉻圈、黑色內襯、鏡面反光碗、鼓起來的透鏡 */
  const eye = (at, u, v, r, o, m, n = 20) => { const c = at(u, v, 0), d = sub(at(u, v, 1), c); K.turn(c, d, [[r + .030, o - .05, 'metal'], [r + .030, o + .030, 'metal'], [r + .016, o + .042, 'metal'], [r + .004, o + .034, 'frame'], [r - .004, o + .016, 'metal'], [r * .80, o + .010, m], [r * .52, o + .026, m], [0, o + .032]], n); };
  const flatEnd = x => K.add('dbody', ring.map(([y, z]) => [x, y, z]), [x < 0 ? [...Array(n).keys()].reverse() : [...Array(n).keys()]]);
  let neck = tip, face = null, nose = null;

  if (hoods) hooded();
  else if (kind === 'open') openCar();
  else if (kind === 'tail') roundEnd();
  else if (!head) late.push(() => { tube(cuts(-tip, tip).map(x => ring.map(([y, z]) => [x, y, z]))); flatEnd(tip); flatEnd(-tip); });
  else if (N.loft) {
    // 長鼻：斷面一路縮小、往下壓到鼻尖
    const len = N.len * d.rake * (long > 1 ? 1.8 : 1), a = tip - len, S = 34, shape = u => { const s = u * u * (3 - 2 * u), cap = u < .86 ? 1 : sqrt(max(.0004, 1 - ((u - .86) / .14) ** 2)), w = W / 2 * (1 - N.slim * u ** 2.1), hi = H - (H - N.low * (H / 3.45)) * (s ** 1.12) * (.92 + .08 * u), lo = Z0 + .10 * u * u, mid = lerp(lo, hi, .42); return { w: w * lerp(1, cap, .92), hi: mid + (hi - mid) * cap, lo: mid + (lo - mid) * (N.blunt ? cap ** .28 : cap), k: u }; };
    const put = (u, y, z) => { const q = shape(u), t = (z - Z0) / (H - Z0), rr = lerp(1, .985, u); return [a + len * u, y / (W / 2) * q.w * rr, lerp(q.lo, q.hi, t)]; };
    // 往鼻尖走，斷面由圓角方形變成橢圓
    const oval = ([y, z], u) => { const m = clamp(u * 1.25, 0, 1) * .78, cz = (Z0 + H) / 2, hh = (H - Z0) / 2, an = Math.atan2((z - cz) / hh, y / (W / 2)); return [lerp(y, W / 2 * cos(an), m), lerp(z, cz + hh * sin(an), m)]; };
    const us = Array.from({ length: S + 1 }, (_, i) => i / S < .8 ? i / S : .8 + .2 * sin((i / S - .8) / .2 * PI / 2)); neck = a;
    late.push(() => {
      tube([...cuts(-tip, a - .02).map(x => ring.map(([y, z]) => [x, y, z])), ...us.map(u => ring.map(p => put(u, ...oval(p, u))))], (z, x) => (z > cut && x < a + .05 ? 'droof' : 'dbody')); flatEnd(-tip);
      const last = ring.map(p => put(1, ...oval(p, 1))); K.add('dbody', last, [[...Array(n).keys()]]);
    });
    // 鼻面上某一點（u 往前、y 往左）的高度：在那個斷面上找
    const skin = (x, y) => { const u = clamp((x - a) / len, 0, 1), row = ring.slice(0, zs.length + 5).map(p => put(u, ...oval(p, u))), yy = abs(y); for (let i = row.length - 1; i > 0; i--) { const p = row[i], q = row[i - 1]; if (yy >= p[1] - 1e-6 && yy <= q[1]) return lerp(p[2], q[2], (yy - p[1]) / (q[1] - p[1] || 1)); } return row[row.length - 1][2]; };
    const at = (y, x, o) => { const e = .02, z = skin(x, y), nx = unit(cross(sub([x + e, y, skin(x + e, y)], [x, y, z]), sub([x, y + e, skin(x, y + e)], [x, y, z]))); const s = nx[2] < 0 ? -1 : 1; return [x + nx[0] * o * s, y + nx[1] * o * s, z + nx[2] * o * s]; };
    nose = { at, a, len }; const e9 = d.lamp === 'eye' ? .95 : .90;   // 連結器蓋的接縫在鼻面的哪裡，色帶到這裡為止
    if (d.belt !== 'none' && d.belt !== 'side') for (const s of [1, -1]) { const M = 30, P = []; for (let i = 0; i <= M; i++) { const u = e9 * i / M; for (const z of [bz - bh / 2, bz + bh / 2]) { const p = put(u, ...oval([s * half(z), z], u)); P.push([p[0] + .006 * u, p[1] + s * .010, p[2]]); } } K.add('dband', P, Array.from({ length: M }, (_, i) => [2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1]), true); }
    // 整流罩接著車鼻在這個高度的外緣往下包
    const foot = u => { const row = ring.map(p => put(u, ...oval(p, u))); for (let i = 0; i < n; i++) { const p = row[i], q = row[(i + 1) % n], t = (1.0 - p[2]) / (q[2] - p[2] || 1e-9); if (t >= 0 && t <= 1 && lerp(p[1], q[1], t) >= 0) return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; } return null; };
    apron(us.map(foot).filter(p => p && p[0] > (d.skirt ? a : gear)), 1.0);
    const gx = a + len * (N.pane || .30), gl = len * (N.pane ? .42 : .30);
    if (d.mask !== 'none') K.wrap('dface', at, 0, gx + (d.mask === 'full' ? len * .06 : 0), d.mask === 'full' ? 1.86 : 1.62, gl + (d.mask === 'full' ? .62 : .22), .28, .014, { rows: 22, cols: 24, taper: .22 });
    K.wrap('glass', at, 0, gx, 1.38, gl, .22, .028, { rows: 18, cols: 22, taper: .20 });
    if (!lite) {
      const lx = a + len * (d.lamp === 'eye' ? .80 : N.pane ? .80 : .72); for (const s of [1, -1]) if (d.lamp === 'eye') lights(at, s, s * .56, lx + .39, -1); else if (d.lamp === 'round') lights(at, s, s * .58, lx, -1); else upright(s, s * .50, lx);
      wiper(at, .10, gx + gl / 2 + .04, -.26, -gl * .30, .62, .03); K.line('metal', at, loop(0, gx, 1.40, gl + .02, .23, 6).map(([y, x]) => [y * (1 - .4 * (x - gx) / gl), x]), .014, .030, true);
      // 鼻端的連結器蓋：繞著車鼻一圈的接縫
      const [t0, t1] = [e9, e9 + .01].map(u => put(u, ...oval([0, H], u))), rows = [0, .00014 / hypot(...sub(t1, t0))].map(q => ring.filter(p => p[1] > Z0 + .02).map(p => { const v = put(e9 + q, ...oval(p, e9)), c = put(e9, 0, (Z0 + H) / 2)[2], k = 1 + .006 / hypot(v[1], v[2] - c); return [v[0], v[1] * k, c + (v[2] - c) * k]; })), m = rows[0].length; K.add('frame', rows.flat(), Array.from({ length: m - 1 }, (_, i) => [i, i + 1, m + i + 1, m + i]), true);
    } else if (d.lamp === 'eye') for (const s of [1, -1]) { const lx = a + len * .80, o = { rows: 8, cols: 12, skew: -.75 }; K.wrap('frame', at, s * .52, lx + .39, .56, .19, .06, .016, o); K.wrap('lamp', at, s * .44, lx + .39, .26, .10, .04, .026, o); K.wrap('taillamp', at, s * .68, lx + .39, .13, .10, .04, .026, o); }
    else for (const s of [1, -1]) { const lx = a + len * (N.pane ? .80 : .72), ly = s * .50; K.wrap('frame', at, ly, lx, d.lamp === 'bar' ? .10 : .22, d.lamp === 'round' ? .22 : .44, .05, .016, { rows: 8, cols: 6 }); K.wrap('lamp', at, ly, lx + (d.lamp === 'round' ? 0 : .08), d.lamp === 'bar' ? .055 : .13, d.lamp === 'round' ? .13 : .20, .04, .026, { rows: 8, cols: 6 }); if (d.lamp !== 'round') K.wrap('taillamp', at, ly, lx - .13, d.lamp === 'bar' ? .055 : .11, .09, .03, .026, { rows: 6, cols: 6 }); }
  } else {
    const prof = curve(N.prof.map(([z, x]) => [up(z), x * (z > 1.6 ? d.rake : 1)])), bow = N.bow * d.bow, f0 = z => tip - interp(prof, z);
    const f = (y, z) => f0(z) - bow * (N.knee ? max(0, (abs(y) - N.knee) / (W / 2 - N.knee)) ** 1.12 : (abs(y) / (W / 2)) ** N.pw);
    face = f; neck = min(...ring.map(([y, z]) => f(y, z))) - .06;
    late.push(() => { tube([...(loco ? [ring.map(([y, z]) => [-f(y, z), y, z])] : []), ...cuts(loco ? -neck : -tip, neck).map(x => ring.map(([y, z]) => [x, y, z])), ring.map(([y, z]) => [f(y, z), y, z])]); if (!loco) flatEnd(-tip); });
    for (const back of loco ? [false, true] : [false]) { K.flip = back; const gaps = front(back); cap(f, gaps); if (!lite) cap((y, z) => f(y, z) - .045, gaps, .97, LINING); K.flip = false; }
  }
  /** 車頭那一面。gaps 是前窗的洞 [左右中心, 高低中心, 寬, 高]，k 是比車身窄多少 */
  function cap(f, gaps = [], k = 1, mat = 'dbody') {
    const ts = merge(Array.from({ length: 29 }, (_, j) => j / 14 - 1), gaps.flatMap(([u, , w]) => [u - w / 2, u + w / 2]).map(y => y / k / (W / 2))), hs = merge(zs, gaps.flatMap(([, v, , h]) => [v - h / 2, v + h / 2])), inn = shut(gaps);
    K.add(mat, hs.flatMap(z => ts.map(t => [f(half(z) * t * k, z), half(z) * t * k, z])), hs.slice(1).flatMap((_, i) => ts.slice(1).flatMap((_, j) => (inn((ts[j] + ts[j + 1]) * W / 4 * k, (hs[i] + hs[i + 1]) / 2) ? [] : [[i * ts.length + j, i * ts.length + j + 1, (i + 1) * ts.length + j + 1, (i + 1) * ts.length + j]]))), true);
  }
  function shut(gaps) { return (y, z) => gaps.some(([u, v, w, h]) => abs(y - u) < w / 2 && abs(z - v) < h / 2); }
  /** 車頭下方的罩子：沿著車頭的平面輪廓往下包，下緣往裡收，後端接到裙板 */
  function apron(right, top) {
    if (!right.length) return; const x0 = d.skirt ? (nose ? nose.a : min(neck, gear)) : min(gear, right[0][0]), more = [.12, .26].map(q => x0 + q).filter(x => x < right[0][0]), line = [x0, ...more].map(x => [x, nose && d.skirt ? W / 2 : right[0][1]]).concat(right[0][0] > x0 ? right : right.slice(1)), ring2 = [...line, ...[...line].reverse().map(([x, y]) => [x, -y])], m = ring2.length;
    const lv = [0, .3, .6, .82, 1, 1.12], P = lv.flatMap(t => ring2.map(([x, y]) => { const zb = d.skirt ? low(x) : lerp(top - .14, .44, clamp((x - x0) / .26, 0, 1)), z = lerp(top, zb, min(1, t)), f = clamp((x - x0) / (tip - x0 || 1), 0, 1), q = max(0, .74 - z) ** 1.5 * .55 * f + max(0, t - 1) * .5; return [x - q * f, y * (1 + tuck(z) / (W / 2) - q * .4), z]; }));
    K.add('dskirt', P, lv.slice(1).flatMap((_, k) => Array.from({ length: m - 1 }, (_, i) => [k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i])), true);
  }
  /** 車頭的色帶：兩端要跟車側那一條接起來，所以一路貼到車角 */
  function sash(skew = () => 0) {
    const at = (y, z, o) => { const q = z + skew(y), h = half(min(q, H)), t = y / (W / 2); return [face(t * h, q) + o, t * (h + o), q]; }; K.lattice('dband', at, Array.from({ length: 41 }, (_, i) => lerp(-W / 2, W / 2, i / 40)), [bz - bh / 2, bz, bz + bh / 2], .011);
  }
  /** 雨刷：軸在 (u, v)，刷片的中心在 (u + du, v + dv)，len 是刷片長 */
  function wiper(at, u, v, du, dv, len, o) {
    const a = at(u, v, o), e = sub(at(u, v, o + 1), a), w = Math.sign(du) || 1, c = at(u + du, v + dv, o + .035), t = dv * .22; K.turn(at(u, v, o - .03), e, [[.030, 0, 'chassis'], [.030, .05, 'chassis'], [.012, .065, 'chassis'], [0, .068]], 10); K.tube('chassis', [at(u, v, o + .03), at(u + du * .55, v + dv * .62, o + .045), c], .011, 6);
    for (const q of [[-1, 0], [0, 1]]) K.tube('frame', q.map(k => at(u + du + w * k * len / 2, v + dv + k * t, o + .026)), .012, 5);
  }
  /** 一邊的車燈。at(y, v, 往外多少)；(u, v) 是燈組中心，e 是上下的方向（長鼻的 v 是往前，所以是 -1） */
  function lights(at, s, u, v, e = 1) {
    const o = e < 0 ? .012 : .024, box = (w, h, r, more = {}) => { K.wrap('metal', at, u, v, w + .026, h + .026, r + .013, o + .004, { rows: 6, cols: 10, ...more }); K.wrap('frame', at, u, v, w, h, r, o + .012, { rows: 6, cols: 10, ...more }); }, cover = (w, h, r, more = {}) => K.wrap('pane', at, u, v, w - .02, h - .02, r, o + .052, { rows: 5, cols: 9, edge: .036, ...more });
    const cells = (m, u0, u1, n, h, skew) => { const w = (u1 - u0) / n; for (let i = 0; i < n; i++) { const c = u + s * (u0 + (i + .5) * w); K.wrap('metal', at, c, v, w - .008, h, .016, o + .018, { rows: 2, cols: 2, skew, edge: 0 }); K.wrap(m, at, c, v, w - .030, h - .024, .012, o + .026, { rows: 2, cols: 3, skew, edge: .008 }); } };
    if (d.lamp === 'round') { eye(at, u, v, .105, e < 0 ? .01 : .02, 'lamp', 22); eye(at, u - s * .30, v, .060, e < 0 ? .01 : .02, 'taillamp', 16); }
    else if (d.lamp === 'pod') { box(.56, .24, .10); eye(at, u - s * .115, v, .074, o - .004, 'lamp', 18); eye(at, u + s * .145, v, .062, o - .004, 'taillamp', 16); cover(.56, .24, .10); }
    else { const bar = d.lamp === 'bar', skew = bar ? 0 : e < 0 ? -.75 : .20, h = bar ? .13 : .19, q = bar && d.mask === 'ring' ? .8 : 1, w = bar ? .74 * q : .62; box(w, h, bar ? .05 : .08, { skew, cols: 12 }); cells('lamp', bar ? -.34 * q : -.25, bar ? .14 * q : .11, bar ? 6 : 3, bar ? .072 : .115, skew); cells('taillamp', bar ? .18 * q : .15, bar ? .34 * q : .27, bar ? 2 : 1, bar ? .072 : .115, skew); cover(w, h, bar ? .05 : .08, { skew, cols: 12 }); }
  }
  /** 長鼻上直立的燈座：頭燈在下、尾燈在上 */
  function upright(s, u, v) {
    const at = nose.at, bar = d.lamp === 'bar', w = bar ? .115 : .23, h = .46; K.wrap('metal', at, u, v, w + .024, h + .024, w * .42, .010, { rows: 10, cols: 4 }); K.wrap('frame', at, u, v, w, h, w * .40, .018, { rows: 10, cols: 4 });
    if (bar) for (let i = 0; i < 5; i++) K.wrap(i < 1 ? 'taillamp' : 'lamp', at, u, v - .165 + i * .082, .062, .062, .012, .030, { rows: 2, cols: 2, edge: .010 }); else { eye(at, u, v + .075, .070, .012, 'lamp', 18); eye(at, u, v - .125, .056, .012, 'taillamp', 16); }
    K.wrap('pane', at, u, v, w - .014, h - .014, w * .40, .054, { rows: 8, cols: 3, edge: .034 });
  }
  function front(back) {
    const at = (y0, z, o) => { const e = .01, lim = half(min(z, H)) - .035, y = clamp(y0, -lim, lim), x = face(y, z), nn = unit([1, -(face(y + e, z) - face(y - e, z)) / (2 * e), -(face(y, z + e) - face(y, z - e)) / (2 * e)]); return [x + nn[0] * o, y + nn[1] * o, z + nn[2] * o]; };
    const [gz, gh, gw] = [up(N.glass[0]) - (two ? .16 : 0), N.glass[1] + (two ? .14 : 0), N.glass[2]], [ly, lz] = [N.lamp[0] - (d.mask === 'ring' ? .07 : 0), up(N.lamp[1])];   // 粗框會蓋到車角，燈往中間讓一點
    // 前窗：外框、玻璃、後面的洞。洞比玻璃小一圈，邊緣是黑色的膠條
    const dt = gz + gh * .46, wins = (d.pane === 'door' ? [[-gw * .335, gz, gw * .31, gh * .92, .09], [gw * .335, gz, gw * .31, gh * .92, .09], [0, dt - .46, .40, .66, .05]] : d.pane === 'two' ? [[-gw * .255, gz, gw * .46, gh * .92, .09], [gw * .255, gz, gw * .46, gh * .92, .09]] : [[0, gz, gw, gh, .16]]), gaps = lite ? [] : wins.map(([u, v, w, h]) => [u, v, w - .09, h - .09]);
    const cutting = lite ? {} : { us: gaps.flatMap(([u, , w]) => [u - w / 2, u + w / 2]), vs: gaps.flatMap(([, v, , h]) => [v - h / 2, v + h / 2]), skip: shut(gaps) };
    const seal = ([u, v, w, h, r], rows, cols, off = .024) => {
      if (lite) { K.wrap('frame', at, u, v, w + .05, h + .05, r + .02, off, { rows, cols }); K.wrap('glass', at, u, v, w, h, r, off + .01, { rows, cols }); return; }
      const A = oval(u, v, w + .06, h + .06, r + .03, 8), B = oval(u, v, w - .11, h - .11, max(.02, r - .055), 8), mid = q => A.map(([a, b], i) => [lerp(a, B[i][0], q), lerp(b, B[i][1], q)]);
      // 兩圈點數要一樣，照中間那一圈的長度加密
      const m = mid(.5), k = m.map(([a, b], i) => { const [c, e] = m[(i + 1) % m.length]; return max(1, ceil(hypot(c - a, e - b) / .16)); }), fine = l => l.flatMap(([a, b], i) => { const [c, e] = l[(i + 1) % l.length]; return Array.from({ length: k[i] }, (_, j) => [lerp(a, c, j / k[i]), lerp(b, e, j / k[i])]); });
      K.rim('frame', at, fine(A), fine(B), -.05, off + .012); K.wrap('pane', at, u, v, w - .04, h - .04, r - .02, off + .004, { rows, cols, edge: 0 });
    };
    if (d.mask === 'full') { const lo = lz - .26, hi = H - rt * .55; K.wrap('dface', at, 0, (lo + hi) / 2, W - .16, hi - lo, .34, .016, { rows: 26, cols: 30, ...cutting }); }
    else if (d.mask === 'glass') K.wrap('dface', at, 0, gz + .04, gw + .22, gh + .24, .20, .014, { rows: 20, cols: 26, ...cutting });
    else if (d.mask === 'ring') { // 沿著車頭外緣一圈粗框
      const mid = (Z0 + H) / 2, path = ring.filter((_, i) => i % 2 === 0).map(([y, z]) => [y * (1 - .13 / (W / 2)), z + (mid - z) * .10 / (H / 2)]), m = path.length, V = 12, P = [];
      for (let i = 0; i < m; i++) { const [y, z] = path[i], q = path[(i + 1) % m], p = path[(i + m - 1) % m], t = unit([0, q[0] - p[0], q[1] - p[1]]), c = at(y, z, .05); for (let j = 0; j < V; j++) { const a = 2 * PI * j / V; P.push([c[0] + .13 * sin(a), c[1] + .15 * cos(a) * t[2], c[2] - .15 * cos(a) * t[1]]); } }
      K.add('dface', P, Array.from({ length: m * V }, (_, q) => { const i = q / V | 0, j = q % V; return [i * V + j, (i + 1) % m * V + j, (i + 1) % m * V + (j + 1) % V, i * V + (j + 1) % V]; }), true);
    }
    if (d.pane === 'door') {
      const w = .66; K.wrap('frame', at, 0, (dt + .92) / 2, w + .06, dt - .92 + .06, .06, .026, { cols: 8, ...cutting }); K.wrap(door, at, 0, (dt + .92) / 2, w, dt - .92, .05, .038, { cols: 8, ...cutting });
    }
    for (const [i, q] of wins.entries()) seal(q, 14, i === 2 ? 6 : d.pane === 'one' ? 26 : 18, i === 2 ? .042 : .024);
    const steep = N.prof[N.prof.length - 1][1] > 1, zw = gz - gh / 2; if (!lite) { if (d.pane === 'one') for (const q of gw > 2 && !steep ? [.10, -.62] : [.02]) wiper(at, q, zw - .012, steep ? .36 : .40, .10, .66, .03); else for (const q of [-1, 1]) { const [u, , w] = wins[q < 0 ? 0 : 1]; wiper(at, u + q * w * .32, gz - gh * .46 - .010, -q * w * .30, .12, min(.62, w * .74), .03); } }
    else for (const s of d.pane !== 'one' ? [1, -1] : [1]) { const y = s * gw * (d.pane === 'door' ? .33 : .2), a = at(y, gz - gh / 2 + .02, .06), b = at(y - s * .16, gz - gh / 2 + .40, .06), c = at(y - s * .20, gz - gh / 2 + .66, .055); K.tube('chassis', [a, b], .012); K.tube('frame', [b, c], .014); }
    for (const s of [1, -1]) {
      if (!lite) { lights(at, s, d.lamp === 'round' ? s * ly : d.lamp === 'bar' ? s * (ly - .10) : s * (ly - .06), d.lamp === 'eye' ? lz - .17 : lz); continue; }
      const lamp = (y, z, r, m) => { if (N.bow > .5) { K.wrap('metal', at, y, z, 2 * r + .05, 2 * r + .05, r + .024, .05, { rows: 12, cols: 8 }); K.wrap(m, at, y, z, 2 * r, 2 * r, r - .001, .058, { rows: 12, cols: 8, edge: .01 }); return; } const c = at(y, z, .03); K.cyl('metal', c, r + .025, .07, 'X', 28); K.cyl(m, [c[0] + .042, c[1], c[2]], r, .016, 'X', 24); };
      if (d.lamp === 'round') { lamp(s * ly, lz, .105, 'lamp'); lamp(s * (ly - .30), lz, .062, 'taillamp'); }
      else if (d.lamp === 'pod') { K.wrap('frame', at, s * (ly - .06), lz, .56, .24, .09, .03, { rows: 8, cols: 12 }); const c1 = at(s * (ly - .17), lz, .046), c2 = at(s * (ly + .09), lz, .046); K.cyl('lamp', c1, .078, .02, 'X', 24); K.cyl('taillamp', c2, .070, .02, 'X', 24); }
      else if (d.lamp === 'bar') { K.wrap('frame', at, s * (ly - .10), lz, .74, .13, .05, .024, { rows: 6, cols: 14 }); K.wrap('lamp', at, s * (ly - .19), lz, .46, .062, .028, .034, { rows: 6, cols: 12 }); K.wrap('taillamp', at, s * (ly + .16), lz, .16, .062, .028, .034, { rows: 6, cols: 6 }); }
      else { K.wrap('frame', at, s * (ly - .06), lz - .17, .62, .19, .08, .026, { rows: 8, cols: 14, skew: .20 }); K.wrap('lamp', at, s * (ly - .13), lz - .17, .30, .10, .045, .036, { rows: 6, cols: 10, skew: .20 }); K.wrap('taillamp', at, s * (ly + .13), lz - .17, .14, .10, .04, .036, { rows: 6, cols: 6, skew: .20 }); }
    }
    // 整面面罩會蓋住色帶，V 字跟笑臉就再往下垂，從面罩下緣繞過去
    const dip = v => (d.mask === 'full' ? max(v, bz - (lz - .26 - bh / 2 - .05)) : v);
    const skew = d.belt === 'vee' ? u => dip(.42) * (abs(u) / (W / 2) - 1) : d.belt === 'smile' ? u => dip(.30) * ((u / (W / 2)) ** 2 - 1) : () => 0; if (d.belt !== 'none' && d.belt !== 'side') sash(skew);
    if (!lite) features(at, skew, back); else if (d.led !== false) { const z = d.pane === 'door' ? gz + gh / 2 + .16 : gz + gh / 2 - .13; K.wrap('frame', at, 0, z, .74, .17, .03, .042, { rows: 5, cols: 12 }); K.wrap('led', at, 0, z, .52, .07, .01, .047, { rows: 4, cols: 10 }); }
    if (d.topLamp) { const x = face(0, H - .16); K.box('droof', [x - .20, 0, H + .02], [.56, .66, .24], .06); for (const y of [-.15, .15]) if (!lite) eye((u, v, o) => [x + .08 + o, u, v], y, H + .02, .078, .02, 'lamp', 20); else { K.cyl('metal', [x + .09, y, H + .02], .098, .05, 'X', 24); K.cyl('lamp', [x + .12, y, H + .02], .076, .02, 'X', 24); } }
    if (d.chin === 'cover') { const M = 16; apron(Array.from({ length: M + 1 }, (_, i) => { const y = W / 2 * (1 - i / M); return [face(y, .92) - .012, y]; }), .97); const x = y => face(y, .92) - .032; for (const y of lite ? [-.36, .36] : [-.46, .46]) K.tube('frame', [[x(y) + .024, y, .92], [x(y) + .022, y, .74], [x(y) + .012, y, .60]], .008, 4); }
    if (N.perch && !back) perch();
    chin(); return gaps;
  }
  /** 車頭上的小東西：方向幕、扶手、連結器開口或蓋子、標識燈 */
  function features(at, skew, back) {
    const gz = up(N.glass[0]) - (two ? .16 : 0), gh = N.glass[1] + (two ? .14 : 0), gw = N.glass[2], lz = up(N.lamp[1]) - (d.lamp === 'eye' ? .17 : 0), low9 = d.belt === 'none' || d.belt === 'side' ? 9 : bz - bh / 2 + skew(.3) - .05, steep = N.prof[N.prof.length - 1][1] > 1, one = d.pane === 'one', zd = one ? gz + gh / 2 - .13 : gz + gh / 2 + (d.pane === 'door' ? .16 : .13);
    // 方向幕：黑底、上緣一條遮簷、點矩陣字
    K.wrap('frame', at, 0, zd, .72, .17, .035, one ? .046 : .030, { rows: 5, cols: 10 }); K.word('led', at, 0, zd - .006, .105, one ? .051 : .035, 1);
    if (!steep && gz - gh / 2 - .10 > lz + .16) { if (d.pane === 'two') for (const q of [-1, 1]) { const l = [.30, .84].map(y => at(q * y, gz - gh / 2 - .11, .055)); K.tube('metal', l, .014, 6); for (const y of [.33, .81]) K.tube('metal', [at(q * y, gz - gh / 2 - .11, 0), at(q * y, gz - gh / 2 - .11, .055)], .011, 5); } }
    if (d.pane === 'door') for (const q of [-1, 1]) { K.tube('metal', [1.22, 1.75, 2.25].map(z => at(q * .43, z, .065)), .014, 6); for (const z of [1.26, 2.21]) K.tube('metal', [at(q * .43, z, 0), at(q * .43, z, .065)], .011, 5); K.tile('metal', at, q * .24 - .016, q * .24 + .016, 1.62, 1.78, .046); }
    if (loco && d.topLamp && d.mask !== 'ring') for (const q of [-1, 1]) eye(at, q * min(.80, gw * .36), min(H - .20, gz + gh / 2 + .17), .036, .006, 'taillamp', 12);
    // 車角的小攝影機
    if (!loco) for (const q of [-1, 1]) { const x = neck - .02, z = min(H - rt - .02, gz + gh * .5 + .10), y = q * (half(z) + .012); K.slab('frame', [x, y], -.028, .028, -.07, .07, z - .035, z + .035); K.turn([x + .07, y, z], [1, 0, 0], [[.022, 0, 'metal'], [.022, .012, 'frame'], [0, .014]], 8); }
    else for (const q of [-1, 1]) { const y = q * (W / 2 + .13), x = neck + .02, z = gz + .06; K.tube('chassis', [[x - .04, q * (half(z + .20) - .02), z + .20], [x, y, z + .20], [x, y, z - .18]], .012, 5); K.slab('frame', [x, y], -.055, .055, -.012, .012, z - .16, z + .14); }
    if (d.chin === 'cover') { // 連結器蓋
      const z1 = min(1.34, low9, lz - .16); if (z1 > 1.10) { K.line('frame', at, [[-.46, .90], [-.46, z1 - .10], [-.36, z1], [.36, z1], [.46, z1 - .10], [.46, .90]], .013, .014); K.line('frame', at, [[0, .90], [0, z1]], .010, .014); for (const q of [-.40, .40]) K.tile('metal', at, q - .022, q + .022, .98, 1.02, .016); }
    } else if (!loco && one && d.mask !== 'ring') { // 連結器的開口
      const z1 = min(1.36, low9, d.mask === 'full' ? lz - .32 : lz - .18); if (z1 > 1.08) { K.wrap('frame', at, 0, (z1 + .85) / 2, 1.24, z1 - .85, .09, .012, { rows: 9, cols: 12, edge: 0 }); K.line('metal', at, [[-.60, .87], [-.60, z1 - .08], [-.53, z1 - .012], [.53, z1 - .012], [.60, z1 - .08], [.60, .87]], .010, .016); }
    } else if (!loco) for (const z of [.94, 1.02]) if (z < low9) K.wrap('chassis', at, 0, z, W - .34, .034, .010, .030, { rows: 2, cols: 16, edge: .028 });   // 防爬條
    if (d.chin !== 'cover') for (const q of [-1, 1]) { const y = q * (W / 2 - .34), z = min(1.12, low9 - .06); if (z > 1.0 && (one && !loco || loco)) { K.wrap('metal', at, y, z, .11, .11, .02, .030, { rows: 2, cols: 2, edge: .03 }); K.turn(at(y, z, .03), sub(at(y, z, 1), at(y, z, 0)), [[.036, 0, 'chassis'], [.036, .02, 'frame'], [0, .02]], 10); } }   // 連結線的插座
  }
  function chin() {
    if (d.chin === 'buffer' && !lite) { const at = (y, z, o) => [face(y, z) + o, y, z]; K.wrap('chassis', at, 0, .93, W * .88, .19, .03, .034, { rows: 2, cols: 18, edge: .034 }); for (const s of [1, -1]) K.turn(at(s * .90, .93, .02), [1, 0, 0], [[.135, 0, 'chassis'], [.135, .045, 'chassis'], [.10, .06, 'chassis'], [.10, .15, 'metal'], [.072, .16, 'metal'], [.072, .24, 'metal'], [.17, .245, 'metal'], [.19, .26, 'metal'], [.18, .285, 'metal'], [0, .30]], 20); }
    else if (d.chin === 'buffer') { const x = face(0, 1); K.box('chassis', [min(x, face(W * .42, 1) + .04) - .06, 0, .93], [.16, W * .92, .26], .03); for (const s of [1, -1]) { const b = face(.90, 1); K.cyl('chassis', [b + .10, s * .90, .93], .10, .26, 'X', 18); K.cyl('metal', [b + .24, s * .90, .93], .19, .045, 'X', 28); } }
    if (d.chin === 'guard') { const x = face(W / 2 - .2, Z0) - .02, n = 11, w = W * .96 / n, h = .46; K.box('chassis', [x - .10, 0, .60], [.09, W * .9, h - .04], .02); for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * w, P = [[x, y - w / 2 - .12, .60 - h / 2], [x, y + w / 2 - .12, .60 - h / 2], [x, y + w / 2 + .12, .60 + h / 2], [x, y - w / 2 + .12, .60 + h / 2]].map(([, b, c]) => { const v = clamp(b, -W * .48, W * .48); return [min(face(v, 1), tip) - .03, v, c]; }); K.add(i & 1 ? 'dwarn' : 'frame', P, [[0, 1, 2, 3]]); } }
  }

  // ── 車側 ──
  const wy = W / 2 + .012, wide = kind === 'view' ? WINDOWS.view : kind === 'sleep' ? WINDOWS.small : kind === 'diner' || kind === 'tail' || kind === 'dome' ? WINDOWS.big : WINDOWS[d.win], nd = role === 'mid' ? ({ diner: 1, sleep: 1, bag: 2, view: 1, dome: 1, tail: 1, open: 0 }[kind] ?? d.doors) : loco ? 0 : d.doors, leaves = d.leaves, dw = leaves === 2 ? .84 : .62;
  const zc = H - wide.z, doorTop = two ? 2.62 : H - .52, well = L * .31 - 1.02, rear = head && loco ? -neck + .3 : kind === 'tail' ? -tip + 1.62 : -tip + .34, cabin = head && !loco && !nose, fore = head ? neck - (cabin ? .62 : N.cab) : tip - .34, old = ['flat', 'round', 'knee'].includes(d.nose) && d.kind === 'emu';
  const spanA = rear + (nd > 1 ? .55 : .25), spanB = fore - (nd > 1 ? .55 : .25), doors = nd === 0 ? [] : nd === 1 ? [head ? spanA + .2 : spanA + .1] : Array.from({ length: nd }, (_, i) => lerp(spanA, spanB, i / (nd - 1)));
  /** 一扇窗：外框、玻璃、後面的洞。圓角大的窗，方洞跟圓角中間補車身 */
  function glassOn(x, y, z, w, h, r, s) {
    if (lite) { K.panel('frame', [x, s * y, z], w + .07, h + .07, r + .02); K.panel('glass', [x, s * (y + .010), z], w, h, r, .016); return; }
    const p = put(s), k = r > .2 ? 7 : 4, inn = oval(x, z, w, h, r, k); open(s, x, z, w + .02, h + .02); if (r > .07) K.rim('dbody', p, oval(x, z, w + .05, h + .05, .001, k), oval(x, z, w + .03, h + .03, r + .01, k), W / 2 - .02, W / 2 + .002);
    K.rim('frame', p, oval(x, z, w + .07, h + .07, r + .02, k), inn, W / 2 - .085, y + .009); K.sheet('pane', p, inn, y + .002);
  }
  /** 一扇門：底框、門板、門上的窗。y 是門板外面離車身中線多遠 */
  function leaf(mat, x, z, w, h, r, gz, gw, gh, s, y, room = .05, grip = 0) {
    if (lite) { K.panel('frame', [x, s * (y - .024), z], w + room, h + .05, r + .01); K.panel(mat, [x, s * (y - .011), z], w, h, r, .022); K.panel('frame', [x, s * (y + .001), gz], gw + .04, gh + .04, .05, .01); K.panel('glass', [x, s * (y + .009), gz], gw, gh, .045, .01); return; }
    const p = put(s), o = (w, h, r) => oval(x, gz, w, h, r, 3); open(s, x, gz, gw + .02, gh + .02); K.rim('frame', p, oval(x, z, w + .028, h + .028, r + .012, 3), o(gw + .02, gh + .02, .05), y - .036, y - .004); K.rim(mat, p, oval(x, z, w, h, r, 3), o(gw + .04, gh + .04, .05), y - .022, y);
    K.rim('frame', p, o(gw + .07, gh + .07, .06), o(gw, gh, .045), W / 2 - .085, y + .008); K.sheet('pane', p, o(gw, gh, .045), y + .001);
    // 色帶連續穿過門扇，碰到門窗就讓開；把手是一個凹槽
    const at = wall(s), e = y - W / 2, zb = hoods ? clamp(bz, 1.25, 1.7) : bz; if (d.belt !== 'none') for (const [a, b, c, f] of minus([[x - w / 2, x + w / 2, zb - bh / 2, zb + bh / 2]], [[x - gw / 2 - .03, x + gw / 2 + .03, gz - gh / 2 - .03, gz + gh / 2 + .03]])) K.tile('dband', at, a, b, c, f, e + .003);
    if (grip) { const g = x + grip * (w / 2 - .075), v = two ? 1.30 : 1.50; K.tile('frame', at, g - .026, g + .026, v - .085, v + .085, e + .006); K.tube('metal', [[g, s * (y + .018), v - .06], [g, s * (y + .018), v + .06]], .009, 5); }
  }
  /** 一整條窗帶：每格一片玻璃，格子之間是黑色的窗柱 */
  function strip(x, z, w, gap, h, r, s) {
    if (lite) { K.panel('glass', [x, s * (wy + .008), z], w, h, r, .014); return; }
    const p = put(s), inn = oval(x, z, w, h, r, 3); open(s, x, z, w + .01, h + .01); K.rim('frame', p, oval(x, z, w + gap + .002, h + .14, .001, 3), inn, W / 2 - .085, wy + .006); K.sheet('pane', p, inn, wy + .001);
  }
  if (!hoods && kind !== 'open') for (const s of [1, -1]) {
    K.lean = lean;
    if (loco) { // 機車頭：駕駛室側門、小窗，中段是百葉
      for (const e of [1, -1]) { const x = e * (neck - .52); leaf(door, x, 1.86, .53, 1.86, .035, 2.42, .32, .46, s, wy + .021); glassOn(x - e * .72, wy, 2.42, .50, .52, .06, s); for (const q of [-.36, .36]) K.tube('metal', [[x + q, s * (wy + .05), 1.15], [x + q, s * (wy + .05), 2.2]], .016); }
      const a = neck - 1.75, m = max(3, round(a * 2 / .95)); for (let i = 0; i < m; i++) { const x = -a + (i + .5) * 2 * a / m; K.panel('dgrille', [x, s * wy, 2.42], 2 * a / m - .12, .62, .04); for (let k = 0; k < 6; k++) K.box('frame', [x, s * (wy + .014), 2.17 + k * .1], [2 * a / m - .2, .012, .034], .004); }
    } else if (kind === 'bag') for (const x of [-1.7, 1.7]) { if (lite) K.panel('frame', [x, s * wy, 1.86], 1.76, 1.92, .03); for (const q of [-.43, .43]) { leaf(door, x + q, 1.86, .85, 1.86, .025, 2.44, .42, .34, s, wy + .025, .05, q > 0 ? -1 : 1); } }
    else {
      const edges = [rear, ...doors.flatMap(x => [x - dw / 2 - .13, x + dw / 2 + .13]), fore], spans = []; for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] - edges[i] > .34) spans.push([edges[i], edges[i + 1]]);
      if (two) { // 上層一整排，下層在兩個轉向架中間往下沉的那一段
        const h = min(wide.h, DBL.h), fit = (u, v, z) => { if (v - u < .5) return; const ww = min(wide.w, 1.2), c = max(1, round((v - u + wide.gap) / (ww + wide.gap))), w = (v - u - wide.gap * (c - 1)) / c - .04; if (wide.band && lite) K.panel('frame', [(u + v) / 2, s * (wy - .004), z], v - u, h + .14, .10, .016); for (let i = 0; i < c; i++) { const x = u + .02 + w / 2 + i * (w + .04 + wide.gap); if (wide.band) strip(x, z, w + .02, .02 + wide.gap, h, wide.r, s); else glassOn(x, wy, z, min(w, ww * 1.25), h, min(wide.r, h / 2), s); } };
        fit(-tip + .50, head ? (nose ? nose.a - .10 : neck - 1.05) : tip - .50, DBL.up);
        for (const [u, v] of spans) fit(max(u, -well + .06), min(v, well - .06), DBL.lo);
        spans.length = 0;
      }
      if (wide.band && spans.length && lite) { const u = spans[0][0], v = spans.at(-1)[1]; K.panel('frame', [(u + v) / 2, s * (wy - .004), zc], v - u, wide.h + .14, .10, .016); }
      for (const [u, v] of spans) { const c = max(1, round((v - u + wide.gap) / (wide.w + wide.gap))), w = (v - u - wide.gap * (c - 1)) / c - .04; for (let i = 0; i < c; i++) { const x = u + .02 + w / 2 + i * (w + .04 + wide.gap); if (wide.band) strip(x, zc, w + .02, .02 + wide.gap, wide.h, wide.r, s); else glassOn(x, wy, zc, min(w, wide.w * 1.25), wide.h, wide.r, s); if (wide.sky) sky(x, min(w, wide.w * 1.25), s); } }
    }
    if (!lite) trim(s);
    if (cabin) glassOn(neck - (two ? .42 : .30), wy, two ? up(N.glass[0]) - .10 : min(zc, H - 1.0), .34, .56, .07, s);
    if (kind !== 'bag') for (const x of doors) {
      const dz0 = two && abs(x) + dw / 2 < well ? .58 : .92, h = doorTop - dz0, z = dz0 + h / 2, gz = two ? 1.86 : doorTop - .54, gh = two ? .62 : .80;
      for (let i = 0; i < leaves; i++) { const xx = x + (i - (leaves - 1) / 2) * dw / leaves, w = dw / leaves - .022; leaf(door, xx, z, w, h, .03, gz, w * .62, gh, s, wy + .029, .08, leaves === 1 ? (x > 0 ? -1 : 1) : i ? -1 : 1); }
      if (lite) { K.box('metal', [x, s * (W / 2 + .01), dz0 - .02], [dw + .08, .11, .042], .008); continue; }
      K.bar('metal', x - dw / 2 - .04, x + dw / 2 + .04, s * (W / 2 - .05), s * (W / 2 + .065), dz0 - .041, dz0 + .001); K.bar(d.belt !== 'none' && abs(doorTop + .05 - bz) < bh / 2 ? 'dband' : 'dbody', x - dw / 2 - .07, x + dw / 2 + .07, s * (W / 2 - .02), s * (W / 2 + .058), doorTop + .035, doorTop + .062);
      const q = dw / 2 + .085, side9 = x > 0 ? -1 : 1, g = x + side9 * q; if (!two && leaves === 1 && d.rail !== 'hsr' && (kind || old)) for (const e of [1, -1]) grab(x + e * q, s * (W / 2 + .062), 1.12, 1.98, .014);   // 客車：門兩邊的扶手
      else K.turn([g, s * W / 2, 1.62 + (two ? .1 : 0)], [0, s, 0], [[.036, 0, 'metal'], [.036, .014, 'metal'], [.024, .014, 'led'], [0, .018]], 10);   // 開門鈕
    }
    if (d.belt !== 'none') { const a = head ? (nose ? nose.a + .02 : face(half(bz), bz) + (d.belt === 'side' ? 0 : .010)) : tip - .005, b = head && loco ? -a : kind === 'tail' ? -tip + 1.25 : -tip + .005; 
      if (lite) K.box('dband', [(a + b) / 2, s * (W / 2 + .001), bz], [a - b, .020, bh], .003); else for (const [u, v, z0, z1] of minus([[b, a, bz - bh / 2, bz + bh / 2]], holes.filter(h => h[0] === s && h[4] < H).map(h => h.slice(1)))) K.bar('dband', u, v, s * (W / 2 - .01), s * (W / 2 + .011), z0, z1); }
    if (d.skin === 'flute' && !loco) { const [r0, r1] = two ? [2, 2.66] : [.98, zc - wide.h / 2 - .12]; const cuts = kind === 'bag' ? [] : doors, a = head ? (nose ? nose.a : neck) - .04 : tip - .06; let u = -tip + (kind === 'tail' ? 1.3 : .06); for (const x of [...cuts, null]) { const v = x === null ? a : x - dw / 2 - .05; if (v - u > .1) for (let z = r0; z < r1; z += .085) if (d.belt === 'none' || abs(z - bz) > bh / 2 + .04) lite ? K.box('dbody', [(u + v) / 2, s * (W / 2 + .004), z], [v - u, .022, .034], .008) : K.add('dbody', [u, v].flatMap(x => [[-.02, 0], [-.010, .015], [.010, .015], [.02, 0]].map(([q, o]) => [x, s * (W / 2 + o), z + q])), [0, 1, 2].map(i => [i, i + 1, i + 5, i + 4])); if (x !== null) u = x + dw / 2 + .05; } }
    if (d.skirt && kind !== 'tail') skirt(s);
    K.lean = null;
  }
  /** 裙板：接著車身下緣往下包一整條，轉向架的地方往上收，露出輪子 */
  function skirt(s) {
    const c = L * .31, zt = .985, zb = ZB, a = head && loco ? -neck + .02 : -tip + .05, b = head ? (nose ? nose.a : d.chin === 'cover' ? min(neck, gear) + .01 : neck) : tip - .05, wellOff = two ? well + .02 : 0;
    const marks = [a, -c - r0 - .16, -c - r0 + .10, -c + r0 - .10, -c + r0 + .16, c - r0 - .16, c - r0 + .10, c + r0 - .10, c + r0 + .16, b].filter((x, i) => x >= a && x <= b).sort((p, q) => p - q);
    const out = tuck, at = (x, t, o) => { const z = lerp(zt, low(x), min(1, t)); return [x, s * (W / 2 + out(z) + o - max(0, t - 1) * .5), z]; }, xs = marks;
    for (const [u, v] of wellOff ? [[a, -wellOff], [wellOff, b]] : [[a, b]]) if (v - u > .1) K.lattice('dskirt', at, merge([u, v], xs), [0, .3, .6, .8, 1, 1.12], 0);
    if (lite || two) return;
    // 分格的接縫、散熱口、鎖扣
    const pw = () => Object.assign((x, y, o) => [x, s * (W / 2 + out(y) + o), y], { flat: true }), w = pw(), n = max(2, round((c - r0) * 2 / 1.05)); for (let i = 0; i <= n; i++) { const x = lerp(-c + r0 + .18, c - r0 - .18, i / n); K.line('frame', w, [.02, .3, .6, .8, .97].map(t => [x, lerp(zt, zb, t)]), .011, .004); if (i < n) { const m = x + (c - r0 - .18) / n; if (i % 2) louver(w, m - .26, m + .26, .58, .82, .004, 6, 'dskirt'); else for (const q of [-.3, .3]) K.tile('metal', w, m + q - .03, m + q + .03, .885, .905, .005); } }
  }
  /** 車側的小零件：接縫、檢修蓋、側面方向幕。車頭那一節要讓開寫車名的那一塊 */
  function trim(s) {
    if (kind === 'bag') return; const at = wall(s), spot = head ? sign() : null, free = (u, v, z0, z1) => !spot || v < spot.x - spot.wide / 2 - .06 || u > spot.x + spot.wide / 2 + .06 || z1 < spot.z - spot.wide / 10 - .02 || z0 > spot.z + spot.wide / 10 + .02;
    const top9 = zc + wide.h / 2 + .055, z9 = H - rt - .02, belt = d.belt === 'none' ? 9 : bz - bh / 2 - .05, zh = min(1.42, belt, two ? 9 : zc - wide.h / 2 - .09);
    if (!loco) {
      // 側面方向幕：放得下就在窗戶上面，不然在靠門的窗裡面
      const spots = two ? doors.map(x => [x, 2.715]) : (doors.length ? [doors[0], doors.at(-1)] : []).filter((x, i, l) => !i || x !== l[0]).map(x => [x + (x > (rear + fore) / 2 ? -1 : 1) * (dw / 2 + .42), top9 + .055]);
      if (two || z9 - top9 > .10) for (const [x, z] of spots) { const h = two ? .11 : min(.15, z9 - top9), v = two ? z : top9 + h / 2; K.sheet('frame', put(s), oval(x, v, .46, h, .02, 2), W / 2 + (two ? .062 : .007)); K.word('led', at, x, v, h * .62, two ? .066 : .011, -s); }
      // 窗戶下面的檢修蓋與接縫
      if (d.skin !== 'flute' && zh > 1.17) { const ed = [rear, ...doors.flatMap(x => [x - dw / 2 - .16, x + dw / 2 + .16]), fore]; for (let i = 0; i < ed.length; i += 2) { const [u, v] = [ed[i], ed[i + 1]]; if (v - u < .9 || two && (u < -well || v > well || true)) continue; const m = (v - u) / 2; for (const [k, q] of [[0, u + min(.45, m * .5)], [1, v - min(.45, m * .5)]]) if (free(q - .26, q + .26, .99, zh)) { if ((i / 2 + k) % 2) louver(at, q - .19, q + .19, 1.02, zh - .03, .005, 4); else { seam(s, box4(q - .23, q + .23, 1.01, zh), true); K.tile('metal', at, q + .16, q + .19, (1.01 + zh) / 2 - .035, (1.01 + zh) / 2 + .035, .008); } } } }
    } else { // 機車頭：機器間下半的檢修門
      const a = neck - 1.62, n = max(2, round(a * 2 / 1.15)), z1 = min(1.92, belt); for (let i = 0; i < n; i++) { const u = lerp(-a, a, (i + .1) / n), v = lerp(-a, a, (i + .9) / n); if (z1 > 1.3 && free(u, v, 1.0, z1)) { seam(s, box4(u, v, 1.02, z1), true); K.tile('metal', at, v - .09, v - .05, (1.02 + z1) / 2 - .05, (1.02 + z1) / 2 + .05, .008); } }
      for (const e of [1, -1]) for (const z of [.36, .60]) { const x = e * (neck - .52); K.bar('metal', x - .24, x + .24, s * (W / 2 - .24), s * (W / 2 + .03), z - .018, z + .018); if (z < .5) for (const q of [-.2, .2]) K.bar('chassis', x + q - .015, x + q + .015, s * (W / 2 - .05), s * (W / 2 - .02), z, .86); }
    }
    if (cabin) crew(s);
    else if (head && nose) { const x = neck - .26, z1 = two ? min(doorTop + .02, bz - bh / 2 - .06) : doorTop + .02, zw = two ? 1.78 : zc + .02; seam(s, box4(x - .20, x + .20, .97, z1), true, .014); K.panel('frame', [x, s * (W / 2 + .004), zw], .17, .62, .07, .014); K.panel('glass', [x, s * (W / 2 + .010), zw], .125, .575, .055, .014); K.tile('frame', at, x - .15, x - .115, 1.42, 1.58, .016); }
  }
  /** 司機室的側門：門縫、把手、兩邊扶手、踏階、後照鏡 */
  function crew(s) {
    const x = neck - (two ? .42 : .30), at = wall(s), z1 = two ? up(N.glass[0]) + .26 : min(H - rt + .06, zc + .46), e = z1 > H - rt ? H - rt : z1; { const u = x - .225, v = x + .225; seam(s, two ? [[u, .97], [v, .97], [v, 2.66], [v, e], [u, e], [u, 2.66]] : box4(u, v, .97, e), true, .014); } K.tile('frame', at, x - .185, x - .145, 1.42, 1.58, .016); K.tube('metal', [[x - .165, s * (W / 2 + .03), 1.44], [x - .165, s * (W / 2 + .03), 1.56]], .009, 5);
    if (!old || !doors.some(v => abs(v + dw / 2 - x + .225) < .5)) grab(x - .285, s * (W / 2 + .062), 1.15, 2.05); if (d.skirt) for (const z of [.56, .76]) if (z - .08 > low(x)) { K.tile('frame', (u, v, o) => [u, s * (W / 2 + o), v], x - .15, x + .15, z - .05, z + .05, .014); K.bar('metal', x - .14, x + .14, s * (W / 2 - .02), s * (W / 2 + .035), z - .05, z - .03); }
    else if (d.chin !== 'cover') for (const z of [.40, .64]) { K.bar('metal', x - .19, x + .19, s * (W / 2 - .12), s * (W / 2 + .03), z - .018, z + .018); if (z < .5) for (const q of [-.17, .17]) K.bar('chassis', x + q - .014, x + q + .014, s * (W / 2 - .06), s * (W / 2 - .03), z, .86); }
  }
  function sky(x, w, s) { const P = [], F = [], c = W / 2 - rt, m = 8; if (!lite) { const at = (u, v, o) => [x + u, s * (c + (rt + o) * cos(v)), H - rt + (rt + o) * sin(v)], vs = Array.from({ length: m + 1 }, (_, i) => lerp(.10, 1.08, i / m)), z = a => H - rt + rt * sin(a), e = .035; holes.push([s, x - w / 2 - .01, x + w / 2 + .01, z(.10), z(1.08)]); K.lattice('frame', at, [-w / 2 - e, -w / 2, w / 2, w / 2 + e], [.10 - e, ...vs, 1.08 + e], .012, (u, v) => abs(u) < w / 2 && v > .10 && v < 1.08); K.lattice('pane', at, [-w / 2, w / 2], vs, .004); return; } for (const [o, mm] of [[.012, 'frame'], [.022, 'glass']]) { const q = mm === 'frame' ? .035 : 0; P.length = F.length = 0; for (let i = 0; i <= m; i++) { const a = lerp(.10 - q, 1.08 + q, i / m); for (const e of [-1, 1]) P.push([x + e * (w / 2 + q), s * (c + (rt + o) * cos(a)), H - rt + (rt + o) * sin(a)]); } for (let i = 0; i < m; i++) F.push([2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2]); K.add(mm, [...P], [...F], true); } }

  // ── 車頂 ──
  if (kind === 'dome') { // 屋頂中段一個玻璃圓頂
    const at = blister(-1.95 * long, 1.95 * long, 1.0, .74, .5, .45); const list = (a, step, w, c) => Array.from({ length: c }, (_, i) => [a + i * step, a + i * step + w]), us = list(.165, .135, .12, 5), vs = list(.085, .21, .19, 4), fill = (l, k) => l.flatMap(([a, b]) => Array.from({ length: k + 1 }, (_, i) => lerp(a, b, i / k)));
    if (lite) { K.patch('droof', at, 0, 1, 0, 1, 0, 26, 18); K.patch('frame', at, .15, .85, .06, .94, .012, 22, 18); for (const [a, b] of us) for (const [c, e] of vs) K.patch('glass', at, a, b, c, e, .026, 4, 5); }
    else {
      const inn = (l, v) => l.some(([a, b]) => v > a && v < b); holes.push([0, -1.60 * long, 1.60 * long, H - .001, 9]);
      K.lattice('droof', at, [0, .02, .05, .09, .15, .85, .91, .95, .98, 1], [0, .03, .06, ...fill(vs, 2), .94, .97, 1], 0, (u, v) => u > .15 && u < .85 && v > .06 && v < .94); K.lattice('frame', at, [.15, ...fill(us, 3), .85], [.06, ...fill(vs, 3), .94], .012, (u, v) => inn(us, u) && inn(vs, v)); K.lattice('frame', at, [.15, ...fill(us, 3), .85], [.06, ...fill(vs, 3), .94], -.03, (u, v) => inn(us, u) && inn(vs, v)); for (const [a, b] of us) for (const [c, e] of vs) K.patch('pane', at, a, b, c, e, .006, 4, 5);
    }
  }
  const ac = loco || ['dome', 'open'].includes(kind) ? 0 : d.ac, end = nose ? nose.a - .6 : head ? neck - (N.perch ? 2.3 : .85) : tip - .4, back = head && loco ? -end : kind === 'tail' ? -tip + 1.5 : -tip + .4, ah = two ? .13 : .20;
  const panto = d.power === 'wire' && (loco || d.panto), px = hoods ? 0 : loco ? -L * .2 : -L * .30;
  for (let i = 0; i < ac; i++) { const from = panto ? px + .9 : d.power === 'diesel' && !loco && head ? back + 1.4 : back, x = lerp(from, end, (i + .5) / ac), l = min(1.9, (end - from) / ac - .3); if (l < .6) continue; if (!lite) { cooler(x, l); continue; } K.box('droof', [x, 0, H - .01 + ah / 2], [l, W * .60, ah], min(.07, ah / 2.2)); for (let k = 0; k < 7; k++) K.box('chassis', [x - l * .38 + k * l * .127, 0, H - .008 + ah], [.035, W * .44, .01], .002); }
  if (loco && !hoods) { K.box('droof', [L * .12, 0, H + .07], [2.2, 1.5, .16], .05); if (d.power === 'diesel') for (const y of [-.3, .3]) { K.cyl('chassis', [-L * .12, y, H + .10], .17, .24, 'Z', lite ? 24 : 16); K.cyl('frame', [-L * .12, y, H + .225], .13, .01, 'Z', lite ? 24 : 16); } }
  // 柴油車：車尾上方一組散熱風扇跟排氣管
  if (d.power === 'diesel' && !loco && head) {
    K.box('dgear', [back + .62, 0, H + .07], [1.15, 1.9, .20], .05); for (const y of [-.46, .46]) { if (!lite) { fan(back + .62, y, H + .17, .40); continue; } K.cyl('chassis', [back + .62, y, H + .18], .38, .03, 'Z', 32); K.torus('metal', [back + .62, y, H + .19], .38, .025, 'Z', 32); for (const a of [0, PI / 2]) K.box('frame', [back + .62, y, H + .20], a ? [.05, .72, .02] : [.72, .05, .02], .004); }
    for (const y of [-.62, .62]) if (lite) K.cyl('chassis', [back - .12, y, H + .10], .09, .38, 'Z', 18); else K.turn([back - .12, y, H - .06], [0, 0, 1], [[.13, 0, 'chassis'], [.13, .10, 'chassis'], [.09, .13, 'chassis'], [.09, .34, 'metal'], [.075, .35, 'frame'], [.07, .28, 'frame'], [0, .28]], 14);
  }
  if (panto) pole(px, back < px ? 1 : 0);
  if (!lite && !hoods && kind !== 'open') roof();
  /** 車頂冷氣：斜角外殼、上面的格柵與風扇、兩側的散熱口 */
  function cooler(x, l) {
    const w = W * .60, sleek = d.rail === 'hsr' || N.prof?.at(-1)[1] > 1 && !kind, z1 = H + ah - .01;
    if (sleek) { const e = .30; K.add('droof', [[-l / 2 - e / 2, 0, w / 2], [-l / 2 + e, ah, w / 2 - .10], [l / 2 - e, ah, w / 2 - .10], [l / 2 + e / 2, 0, w / 2]].flatMap(([q, h, y]) => [[x + q, y, H - .02 + h], [x + q, -y, H - .02 + h]]), [[0, 2, 3, 1], [2, 4, 5, 3], [4, 6, 7, 5], [0, 6, 4, 2], [1, 3, 5, 7]].map(f => [...f].reverse())); }
    else K.box('droof', [x, 0, H - .01 + ah / 2], [l, w, ah], min(.07, ah / 2.2));
    const top9 = (u, v, o) => [x + u, v, z1 - (sleek ? .01 : 0) + o], gw = w * .74, a = -l / 2 + (sleek ? .36 : .14), b = l / 2 - (sleek ? .36 : .14), f = l > 1.2 && !sleek ? .52 : 0; K.tile('chassis', top9, a, b - f, -gw / 2, gw / 2, .004);
    const n = max(4, round((b - f - a) / .115)); for (let i = 0; i < n; i++) { const u = lerp(a, b - f, (i + .5) / n); K.tile('droof', top9, u - .022, u + .022, -gw / 2 + .02, gw / 2 - .02, .013); } K.tile('metal', top9, a, b - f, -.012, .012, .017);
    if (f) for (const y of [-.36, .36]) fan(x + b - f / 2 + .02, y, z1 - .004, .205, 16);
    if (!sleek) for (const s of [1, -1]) louver((u, v, o) => [x + u, s * (w / 2 + o), v], -l * .40, l * .40, H + .022, H + ah - .062, .004, 4, 'droof');
  }
  /** 散熱風扇：外圈、葉片、護網 */
  function fan(x, y, z, r, n = 22) {
    K.turn([x, y, z], [0, 0, 1], [[r, -.02, 'metal'], [r, .035, 'metal'], [r - .035, .035, 'chassis'], [r - .045, .006, 'frame'], [r * .22, .006, 'metal'], [r * .20, .03, 'metal'], [0, .034]], n);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI, p = (q, t, h) => [x + cos(a) * q - sin(a) * t, y + sin(a) * q + cos(a) * t, z + h]; K.add('chassis', [p(r * .2, -.02, .026), p(r * .86, -.05, .030), p(r * .86, .05, .012), p(r * .2, .02, .012)], [[0, 1, 2, 3]]); }
    for (const t of [-.5, 0, .5]) K.bar('metal', x - r * .86, x + r * .86, y + t * r - .006, y + t * r + .006, z + .032, z + .040);
  }
  /** 礙子：一片一片的瓷裙 */
  function insulator(x, y, z, h, r = .062) { if (lite) { K.cyl('dcream', [x, y, z + h / 2], r + .008, h, 'Z', 16); return; } K.turn([x, y, z], [0, 0, 1], [[r * .62, 0, 'dcream'], [r * 1.25, h * .16, 'dcream'], [r * .62, h * .30, 'dcream'], [r * 1.25, h * .46, 'dcream'], [r * .62, h * .60, 'dcream'], [r * 1.25, h * .76, 'dcream'], [r * .62, h * .90, 'dcream'], [r * .62, h]], 9); }
  /** 集電弓：底架站在四支礙子上，粗的下臂、細的上框、兩條滑板 */
  function pole(x, way) {
    const z = H + .26, k = long > 1 ? 1.16 : 1, zk = z + .40 * k, zt = z + .74 * k, xk = x + .60; for (const y of [-.40, .40]) for (const q of [-.34, .34]) insulator(x + q, y, H - .01, .22);
    if (lite) { K.box('chassis', [x, 0, z], [.94, 1.0, .08], .025); K.tube('chassis', [[x - .38, 0, z + .04], [xk, 0, zk]], .042); for (const y of [-.05, .05]) K.tube('chassis', [[xk, y, zk], [x - .10, y * 5, zt]], .022); K.box('metal', [x - .10, 0, zt + .03], [.22, 1.60, .05], .012); return; }
    for (const y of [-.40, .40]) K.bar('chassis', x - .47, x + .47, y - .045, y + .045, z - .045, z + .035); for (const q of [-.42, 0, .42]) K.bar('chassis', x + q - .045, x + q + .045, -.36, .36, z - .035, z + .025);
    K.bar('chassis', x - .46, x - .20, -.17, .17, z + .02, z + .13); K.turn([x + .02, .20, z + .06], [1, 0, 0], [[.045, -.18, 'metal'], [.045, .18, 'metal'], [0, .18]], 8); K.turn([x + .02, -.20, z + .06], [1, 0, 0], [[.045, -.18, 'metal'], [.045, .18, 'metal'], [0, .18]], 8);
    K.tube('chassis', [[x - .36, 0, z + .10], [xk, 0, zk]], .042, 8); K.tube('metal', [[x - .24, .07, z + .03], [xk + .03, .07, zk - .06]], .013, 5); K.turn([xk, -.09, zk], [0, 1, 0], [[0, 0, 'chassis'], [.055, 0, 'chassis'], [.055, .18, 'chassis'], [0, .18]], 10);
    for (const y of [-1, 1]) { K.tube('chassis', [[xk, y * .06, zk], [x + .16, y * .17, lerp(zk, zt, .64)], [x - .06, y * .34, zt - .03]], .020, 6); K.tube('metal', [[x - .16, y * .74, zt + .035], [x - .16, y * .90, zt + .02], [x - .16, y * 1.0, zt - .06]], .016, 5); K.tube('metal', [[x + .04, y * .74, zt + .035], [x + .04, y * .90, zt + .02], [x + .04, y * 1.0, zt - .06]], .016, 5); K.bar('metal', x - .18, x + .06, y * .60 - .02, y * .60 + .02, zt - .02, zt + .02); }
    for (const q of [-.16, .04]) { K.bar('metal', x + q - .030, x + q + .030, -.76, .76, zt + .012, zt + .040); K.bar('frame', x + q - .022, x + q + .022, -.62, .62, zt + .040, zt + .062); } K.tube('chassis', [[x - .06, -.34, zt - .03], [x - .06, .34, zt - .03]], .014, 5);
    // 高壓線
    const far = hoods ? neck - .42 : loco ? L * .30 : px + (way ? .74 : -.74), y = loco ? .66 : .56; insulator(far, y, H - .01, .17, .05); K.tube('metal', [[x + (far > x ? .42 : -.42), .40, z + .02], [far, y, H + .19]], .012, 5); if (loco) K.bar('dgear', far - .12, far + .30, y - .16, y + .10, H - .02, H + .10);
  }
  /** 車頂的其他東西：雨槽、壓筋、天線、通風口、汽笛 */
  function roof() {
    const a = kind === 'tail' ? -tip + 1.5 : head && loco ? -neck + .1 : -tip + .06, b = head ? (nose ? nose.a - .1 : neck - .06) : tip - .06, zg = H - rt * .36, yg = half(zg); if (kind !== 'dome') for (const s of [1, -1]) { K.bar('droof', a, b, s * (yg - .01), s * (yg + .022), zg - .012, zg + .012); }
    if (d.rail !== 'hsr' && kind !== 'dome') for (const y of [-.94, .94].map(v => v * (half(H) / (W / 2 - .42)))) K.bar('droof', a + .1, b - (head ? .5 : .1), y - .016, y + .016, H - .004, H + .014);
    if (head && !N.perch) { const x = loco ? neck - .9 : end + (nose ? .40 : .28); if (d.rail === 'hsr') K.slab('droof', [x, 0], -.022, .022, -.16, .16, H - .01, H + .20, -.09); else { K.box('chassis', [x, 0, H + .025], [.20, .16, .05], .012); K.tube('chassis', [[x, 0, H + .04], [x - .03, 0, H + .26]], .010, 5); K.box('frame', [x - .30, .34, H + .03], [.16, .16, .06], .02); } }
    if (loco) for (const e of [1, -1]) { const x = e * (neck - .52); for (const y of [.50, .66]) K.turn([x, y, H + .06], [e, 0, 0], [[.022, -.16, 'metal'], [.022, .06, 'metal'], [.050, .16, 'frame'], [.030, .10, 'frame'], [0, .10]], 10); K.bar('chassis', x - .10, x + .02, .46, .70, H - .02, H + .045); }
    if (loco) { const x = L * .12; for (let i = 0; i < 4; i++) { const u = x - 1.0 + i * .5; K.tile('chassis', (p, q, o) => [p, q, H + .15 + o], u + .03, u + .47, -.62, .62, .004); for (let k = 0; k < 4; k++) K.tile('droof', (p, q, o) => [p, q, H + .15 + o], u + .07 + k * .10, u + .12 + k * .10, -.58, .58, .012); } }
    else if (kind !== 'dome') for (const e of head || kind === 'tail' ? [-1] : [1, -1]) { const x = e * (tip - .30); if (d.ac || !kind) for (const y of [-.5, .5]) K.box('droof', [x, y, H + .02], [.26, .30, .06], .02); }
  }

  // ── 車底 ──
  const ax = loco ? 3 : 2, r = loco ? .42 : .38;
  const bogies = [-L * .31, L * .31].map(x => ({ x, r, axles: Array.from({ length: ax }, (_, i) => x + (i - (ax - 1) / 2) * (ax === 3 ? .88 : 1.05) * (long > 1 ? 1.9 : 1)) }));
  if (bogie) for (const { x: c, axles: xs } of bogies) {
    if (!lite) { truck(c, xs); continue; }
    const l = xs[ax - 1] - xs[0]; K.box('chassis', [c, 0, .57], [l + .75, W * .64, .23], .06);
    for (const x of xs) { K.cyl('chassis', [x, 0, r], .09, W * .78, 'Y', 14); for (const s of [-1, 1]) { K.cyl('chassis', [x, s * W * .35, r], r, .20, 'Y', 32); K.torus('metal', [x, s * (W * .35 + .105), r], r * .90, .025); K.cyl('metal', [x, s * (W * .35 + .13), r], r * .27, .055, 'Y', 20); } }
    for (const s of [-1, 1]) { K.box('chassis', [c, s * W * .33, .64], [l + .73, .13, .22], .045); for (const q of [-.34, .34]) { K.cyl('rubber', [c + q, s * W * .28, .85], .18, .16, 'Z', 20); K.tube('metal', [[c + q - .19, s * W * .38, .42], [c + q + .19, s * W * .38, .78]], .03); } }
  }
  { const x1 = nose ? L * .31 + .1 : L * .4; K.box('chassis', [(x1 - L * .4) / 2, 0, .86], [L * .4 + x1, W * .72, .28], .04); }
  if (two && lite) K.box('dbody', [0, 0, .69], [well * 2, W - .006, .56], .10);
  else if (two) { // 往下沉的那一段：車側直直往下接，兩頭斜著收
    const prof = [[W / 2 + .003, .99], [W / 2 + .003, .86], [W / 2 + .003, .60], [W / 2 - .012, .52], [W / 2 - .05, .455], [W / 2 - .12, .415], [0, .41]], xs = [-well - .02, -well + .10, 0, well - .10, well + .02], at = s => (u, k, o) => { const [y, z] = prof[k], e = abs(u) > well - .05 ? .05 : 0; return [u, s * (max(0, y - e * (k > 1 ? 1 : 0)) + o), z + (k > 2 ? e : 0)]; };
    for (const s of [1, -1]) { K.lattice('dbody', at(s), xs, prof.map((_, k) => k), 0); for (const e of [-1, 1]) K.add('chassis', prof.map((_, k) => at(s)(e * (well + .02), k, 0)).concat([[e * (well + .02), 0, .99]]), [[...Array(prof.length + 1).keys()]]); const w = wall(s); K.line('frame', w, [[-well + .06, .955], [well - .06, .955]], .010, .006); for (const x of [-well * .62, 0, well * .62]) K.line('frame', w, [[x, .95], [x, .62]], .010, .006); for (const x of [-well * .31, well * .31]) louver(w, x - .24, x + .24, .66, .86, .006, 5); }
  }
  else if (!lite) belly();
  else for (const x of [-.72, .58]) { K.box('dgear', [x, 0, .62], [.92, W * .6, .46], .04); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.box('chassis', [x - .3 + k * .2, s * (W * .30 + .006), .62], [.06, .015, .30], .004); }
  const couple = (x, e, gang) => { if (!lite) { hook(x, e, gang); return; } K.box('chassis', [x, 0, .67], [.32, .68, .26], .035); K.box('metal', [x + e * .23, 0, .67], [.25, .43, .23], .045); if (gang) { K.panel('frame', [x - e * .02, 0, 2.0], .87, 1.75, .12, .03, 'front'); for (let i = 0; i < 5; i++) K.panel('rubber', [x + e * (.03 + i * .045), 0, 2.0], 1.04, 1.89, .13, .022, 'front'); } };
  if (head) { if (!nose && d.chin !== 'cover') couple(face(0, Z0) + .10, 1, false); if (!loco || d.chin !== 'cover') couple(loco ? -face(0, Z0) - .10 : -tip - .03, -1, !loco); } else { couple(tip + .03, 1, kind !== 'open'); couple(-tip - .03 + (kind === 'tail' ? .10 : 0), -1, kind !== 'open' && kind !== 'tail'); }
  if (!hoods && !(head && loco)) for (const e of kind === 'tail' ? [1] : kind ? [1, -1] : [-1]) { if (!lite) rump(e); else if (kind) for (const y of [-.94, .94]) K.cyl('taillamp', [e * (tip + .01), y, 1.21], .06, .03, 'X', 8); }

  /** 轉向架：車輪、軸箱、彈簧、側樑、避震器、煞車 */
  function truck(c, xs) {
    const l = xs[ax - 1] - xs[0], yo = W * .35 + .10; K.box('chassis', [c, 0, .60], [min(l * .5, .9), W * .62, .22], .05);
    for (const x of xs) {
      K.cyl('chassis', [x, 0, r], .062, W * .7, 'Y', 10);
      for (const s of [-1, 1]) {
        K.turn([x, s * (yo - .16), r], [0, s, 0], [[.055, 0, 'chassis'], [r * .84, 0, 'metal'], [r, .005, 'metal'], [r, .032, 'metal'], [r - .022, .044, 'metal'], [r - .022, .152, 'metal'], [r * .84, .165, 'metal'], [r * .80, .145, 'chassis'], [.06, .115]], 20);
        K.box(two ? 'metal' : 'dgear', [x, s * (yo + .055), r], [.21, .10, .21], .03); K.turn([x, s * (yo + .10), r], [0, s, 0], [[.068, 0, 'metal'], [.068, .022, 'metal'], [.03, .030, 'chassis'], [0, .030]], 10);
        K.turn([x, s * (yo + .055), r + .10], [0, 0, 1], [[.062, 0, 'metal'], [.040, .03, 'metal'], [.062, .06, 'metal'], [.040, .09, 'metal'], [.062, .12]], 7);
      }
    }
    for (const s of [-1, 1]) {
      const y = s * (yo + .015), y2 = s * (yo + .095), h = .60, bar = (a, b, z0, z1) => K.bar('chassis', a, b, y, y2, z0, z1); bar(xs[0] - .20, xs[ax - 1] + (nose && c > 0 ? .10 : .20), h, h + .10);
      for (const x of xs) for (const q of nose && x > c && c > 0 ? [-1] : [-1, 1]) bar(x + q * .145 - .022, x + q * .145 + .022, r - .08, h);
      for (let i = 0; i + 1 < ax; i++) { const m = (xs[i] + xs[i + 1]) / 2, w = (xs[i + 1] - xs[i]) / 2 - .24; if (w > .1) { K.slab('chassis', [m, 0], min(y, y2), max(y, y2), -w, w, .46, h); K.tile('metal', (u, v, o) => [u, y2 + s * o, v], m - .07, m + .07, .50, .56, .004); }
        for (const [x, e] of [[xs[i], 1], [xs[i + 1], -1]]) K.bar('rubber', x + e * (r + .005), x + e * (r + .05), s * (yo - .15), s * (yo - .01), r - .07, r + .11); }
      if (nose && c > 0) continue;   // 車鼻下面比較窄，裝不下外側這一組
      // 空氣彈簧、上下與左右的避震器
      for (const q of ax === 3 ? [-l * .25, l * .25] : [0]) K.turn([c + q, s * (yo - .03), h + .06], [0, 0, 1], [[.15, 0, 'rubber'], [.18, .035, 'rubber'], [.15, .07, 'rubber'], [.18, .105, 'rubber'], [.15, .14, 'rubber'], [.15, .22]], 10);
      const q = min(.30, l * .28); if (!d.skirt) { K.tube('metal', [[c + q, y2 + s * .025, .50], [c + q, y2 + s * .025, .84]], .017, 5); K.tube('chassis', [[c + q, y2 + s * .025, .62], [c + q, y2 + s * .025, .80]], .030, 6); }
      if (ax === 2) { K.tube('metal', [[c - q - .04, y2 + s * .03, .74], [c + q - .10, y2 + s * .03, .77]], .016, 5); K.tube('chassis', [[c - q - .04, y2 + s * .03, .74], [c + .02, y2 + s * .03, .757]], .030, 6); }
      if (loco) K.tube('rubber', [[xs[0] - .22, y2 + s * .02, .82], [xs[0] - .16, y2 + s * .03, .56], [xs[0] - .04, y2 + s * .03, .50]], .016, 5);   // 撒砂管
    }
  }
  /** 車底的設備：兩側各一排箱子、氣瓶，上面一條管線 */
  function belly() {
    const a = L * .31 - r0 - .14, y1 = W / 2 - .15, y0 = .34, zt = .84, diesel = d.power === 'diesel'; if (a < .3) return;
    if (d.skirt) { K.bar('dgear', -a, a, -y1 + .10, y1 - .10, .46, zt); return; }
    if (loco && diesel) { // 大油箱
      K.box('dgear', [0, 0, .60], [a * 2, W * .84, .46], .11); for (const s of [1, -1]) { const at = Object.assign((u, v, o) => [u, s * (W * .42 + o), v], { flat: true }); for (const q of [-.5, 0, .5]) K.line('frame', at, [[a * q, .49], [a * q, .72]], .012, .003); K.turn([a * .72, s * W * .42, .68], [0, s, 0], [[.055, 0, 'metal'], [.055, .035, 'metal'], [.03, .05, 'metal'], [0, .05]], 10); K.sheet('dcream', at, oval(-a * .75, .64, .05, .14, .02, 2), .004); }
      return;
    }
    K.bar('chassis', -a, a, -y0, y0, .60, zt);
    for (const s of [1, -1]) {
      const list = diesel ? ['tank', 'vent', 'air', 'box'] : ['vent', 'box', 'air', 'box', 'vent'], n = clamp(round(2 * a / .92), 2, 7), w = 2 * a / n, at = Object.assign((u, v, o) => [u, s * (y1 + o), v], { flat: true });
      K.bar('chassis', -a - .1, a + .1, s * (y1 - .10), s * (y1 - .02), zt - .03, zt + .02); K.tube('metal', [[-a - .7, s * (y1 + .03), .805], [a + .7, s * (y1 + .03), .805]], .015, 5); K.tube('rubber', [[-a - .7, s * (y1 + .03), .77], [a + .7, s * (y1 + .03), .77]], .011, 4);
      for (let i = 0; i < n; i++) {
        const x0 = -a + i * w + .045, x1 = x0 + w - .09, m = (x0 + x1) / 2, k = list[(i + (s < 0 ? 2 : 0)) % list.length];
        if (k === 'air' || k === 'tank') { const g = k === 'tank'; for (const [y, z, q] of g ? [[y1 - .22, .60, .20]] : [[y1 - .11, .70, .095], [y1 - .11, .49, .095]]) { K.turn([x0 + .02, s * y, z], [1, 0, 0], [[0, 0, g ? 'dgear' : 'metal'], [q * .62, .018, g ? 'dgear' : 'metal'], [q, .075, g ? 'dgear' : 'metal'], [q, x1 - x0 - .115, g ? 'dgear' : 'metal'], [q * .62, x1 - x0 - .058, g ? 'dgear' : 'metal'], [0, x1 - x0 - .04]], 12); for (const u of [.24, .76]) { const x = lerp(x0, x1, u); K.turn([x - .02, s * y, z], [1, 0, 0], [[q, 0, 'chassis'], [q + .010, 0, 'chassis'], [q + .010, .04, 'chassis'], [q, .04]], 12); } } for (const u of [.24, .76]) { const x = lerp(x0, x1, u); K.bar('chassis', x - .02, x + .02, s * (y1 - .23), s * (y1 - .20), .46, zt); } continue; }
        const lo = k === 'vent' ? .42 : .46 + .04 * (i % 2); K.box('dgear', [m, s * (y0 + y1) / 2, (lo + zt) / 2], [x1 - x0, y1 - y0, zt - lo], .022);
        if (k === 'vent') { louver(at, x0 + .06, x1 - .06, lo + .07, zt - .09, .004, 5); for (const x of [x0 + .03, x1 - .03]) for (const z of [lo + .05, zt - .07]) K.tile('metal', at, x - .009, x + .009, z - .009, z + .009, .005); }
        else { K.line('frame', at, box4(x0 + .05, m - .012, lo + .05, zt - .07), .010, .004, true); K.line('frame', at, box4(m + .012, x1 - .05, lo + .05, zt - .07), .010, .004, true); for (const q of [-.07, .07]) K.tile('metal', at, m + q - .014, m + q + .014, .60, .68, .008); if (i % 2) K.tile('metal', at, x0 + .09, x0 + .19, zt - .16, zt - .11, .006); }
      }
    }
  }
  /** 車鉤：緩衝座、鉤頭、兩側的軟管跟解鉤桿；gang 是兩節車中間的風擋 */
  function hook(x, e, gang) {
    const b = (a, c, y0, y1, z0, z1, m) => K.bar(m, x + e * a, x + e * c, y0, y1, z0, z1), auto = d.kind === 'emu' && (!old || d.doors > 2), end = (y, z, o) => [x + e * o, y, z]; K.box('chassis', [x - e * .02, 0, .67], [.26, .62, .24], .03); b(.08, .22, -.085, .085, .60, .75, 'chassis');
    if (auto) { // 密著連結器：方形鉤頭、上面的錐孔、下面一塊電氣連結器
      K.box('metal', [x + e * .27, 0, .685], [.17, .36, .25], .035); for (const y of [-.085, .085]) K.turn([x + e * .352, y, .70], [e, 0, 0], [[.062, 0, 'metal'], [.062, .010, 'metal'], [.050, .010, 'frame'], [0, .004]], 12); K.box('chassis', [x + e * .27, 0, .515], [.15, .42, .10], .02); for (const y of [-.12, .12]) K.tile('metal', end, y - .07, y + .07, .49, .54, .347);
    } else { // 自動連結器：鉤舌、鉤頭跟上面的插銷
      K.add('metal', [.555, .80].flatMap(z => [[.16, -.12], [.30, -.17], [.40, -.15], [.41, -.02], [.33, .03], [.33, .08], [.42, .12], [.36, .19], [.24, .17], [.16, .12]].map(([o, y]) => [x + e * o, y, z])), [[...Array(10).keys()], [...Array(10).keys()].map(i => i + 10), ...Array.from({ length: 10 }, (_, i) => [i, (i + 1) % 10, 10 + (i + 1) % 10, 10 + i])]); K.turn([x + e * .33, .13, .80], [0, 0, 1], [[.035, 0, 'chassis'], [.035, .04, 'chassis'], [0, .04]], 8);
      K.tube('metal', [[x + e * .28, 0, .80], [x + e * .25, .02, .87], [x + e * .10, .26, .82], [x + e * .10, .62, .81], [x + e * .15, .66, .70]], .013, 5);   // 解鉤桿
    }
    for (const s of [1, -1]) { K.tube('rubber', [[x + e * .06, s * .42, .80], [x + e * .16, s * .43, .70], [x + e * .22, s * .39, .56], [x + e * .20, s * .33, .47]], .026, 6); K.turn([x + e * .06, s * .42, .80], [-e * .4, 0, 1], [[.040, -.02, 'metal'], [.040, .05, 'metal'], [0, .05]], 8); K.box('metal', [x + e * .20, s * .33, .45], [.06, .06, .07], .015); }
    if (!gang) return;
    // 風擋：一摺一摺的橡膠、門洞、渡板
    const rings = Array.from({ length: 9 }, (_, i) => oval(0, 2.0, 1.05 * (i % 2 ? .93 : 1), 1.90 * (i % 2 ? .965 : 1), .13, 3).map(([y, z]) => [x + e * (-.02 + i * .03075), y, z])), m = rings[0].length; K.add('rubber', rings.flat(), Array.from({ length: 8 * m }, (_, q) => { const i = q / m | 0, j = q % m; return e > 0 ? [i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] : [i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m]; }), false);
    const out = .226; K.rim('metal', end, oval(0, 2.0, 1.05, 1.90, .13, 3), oval(0, 2.0, .92, 1.77, .09, 3), out - .02, out + .012); K.sheet('frame', end, oval(0, 2.0, 1.02, 1.87, .09, 3), .03); K.rim('metal', end, oval(0, 1.97, .80, 1.70, .05, 3), oval(0, 2.30, .34, .62, .05, 3), .032, .045); K.sheet('pane', end, oval(0, 2.30, .34, .62, .05, 3), .040); K.tile('metal', end, .27, .31, 1.70, 1.92, .055); b(.02, .27, -.40, .40, 1.045, 1.065, 'metal');
  }
  /** 車端：尾燈、扶手、梯子、跳線跟接縫 */
  function rump(e) {
    const at = Object.assign((y, z, o) => [e * (tip + o), y, z], { flat: true }), open9 = kind === 'open', zr = H - rt; for (const y of [-.94, .94]) eye(at, y, 1.21, .058, .004, 'taillamp', 14); if (open9) return;
    for (const s of [1, -1]) { const y = s * 1.21, x = e * (tip + .055); K.tube('metal', [[x, y, 1.02], [x, y, 1.95]], .014, 6); for (const z of [1.06, 1.91]) K.tube('metal', [[e * (tip - .01), y, z], [x, y, z]], .011, 5); K.tube('rubber', [[e * (tip - .02), s * .68, 1.02], [e * (tip + .10), s * .68, .98], [e * (tip + .13), s * .66, .84], [e * (tip + .06), s * .62, .72]], .022, 6); K.box('chassis', [e * (tip + .012), s * .68, 1.04], [.05, .13, .12], .015); K.line('frame', at, [[s * .62, .92], [s * .62, H - .16]], .010, .003); }
    for (const y of [-1.10, -.80]) { const x = e * (tip + .05); K.tube('metal', [[x, y, 1.42], [x, y, zr + .12]], .012, 5); } for (let z = 1.52; z < zr + .08; z += .27) K.tube('metal', [[e * (tip + .05), -1.10, z], [e * (tip + .05), -.80, z]], .010, 5);
    for (const z of [1.46, zr + .08]) for (const y of [-1.10, -.80]) K.tube('metal', [[e * (tip - .01), y, z], [e * (tip + .05), y, z]], .010, 4); K.sheet('metal', at, oval(.94, 1.60, .24, .13, .02, 2), .004);
  }
  zs = heights(); ring = hoop(); n = ring.length; for (const f of late) f();
  const seats = lite ? [] : furnish(K, { folk, d, kind, role, two, loco, hoods, long, L, W, H, tip, neck, face, nose, N, half, rt, holes, hit, cuts, doors, dw, well, DBL, up, x0: kind === 'tail' ? -tip + 1.05 : -tip + .12 });
  return { kit: K, seats, bogies, L, H, neck, holes, box: { half: L / 2, lo: two ? .41 : Z0, hi: cut }, ...(head ? { sign: sign(), mark: mark() } : {}) };

  /** 車身哪裡可以寫名字：避開門、窗跟色帶，挑最寬、最靠前的一塊 */
  function sign() {
    const croc = d.form === 'croc', b0 = d.belt === 'none' ? 0 : bz - bh / 2, b1 = d.belt === 'none' ? 0 : bz + bh / 2, [lo, hi] = two ? [1.84, DBL.up - DBL.h / 2 - .06] : [.97, hoods ? H - 1.40 : loco ? 2.04 : zc - wide.h / 2 - .08];
    const rows = (b0 > lo && b1 < hi ? [[lo, b0 - .03], [b1 + .03, hi]] : b1 ? [[max(lo, b1 >= hi ? lo : b1 + .03), b1 >= hi ? min(hi, b0 - .03) : hi]] : [[lo, hi]]).sort((p, q) => (q[1] - q[0]) - (p[1] - p[0])), [z0, z1] = rows[0];
    const edges = hoods ? (croc ? [[-1.16, 1.16]] : [[-1.16, .24]]) : loco ? [[-neck + .95, neck - .95]] : [rear, ...doors.flatMap(x => [x - dw / 2 - .08, x + dw / 2 + .08]), fore].reduce((l, v, i, all) => (i % 2 ? l : [...l, [v, all[i + 1]]]), []);
    const spot = edges.map(([a, b]) => { const w = min(2.3, (z1 - z0) * 4.4, b - a - .08); return { w, x: clamp(loco ? 0 : L * .15, a + w / 2 + .04, b - w / 2 - .04) }; }).sort((p, q) => q.w - p.w || q.x - p.x)[0], z = (z0 + z1) / 2;
    return { x: spot.x, z, wide: max(.6, spot.w), y: W / 2 - lean(z - spot.w / 10) + (d.skin === 'flute' && !loco ? .034 : .014) };
  }
  /** 頭牌掛在車頭正中間、前窗下面，貼著車頭的斜度 */
  function mark() {
    if (hoods) return { x: tip - .30, z: 1.62, t: 0, r: d.form === 'croc' ? .30 : .36 };
    if (nose) { const x = nose.a + nose.len * .66, p = nose.at(0, x, .03), q = nose.at(0, x, 1.03); return { x: p[0], z: p[2], t: Math.atan2(q[2] - p[2], q[0] - p[0]), r: .32 }; }
    const r = .36, z = max(up(N.glass[0]) - N.glass[1] / 2 - .14 - r, Z0 + r + .06), e = r * .7, t = Math.atan((face(0, z - e) - face(0, z + e)) / (2 * e)); return { x: max(face(0, z), (face(0, z - e) + face(0, z + e)) / 2) + .05, z, t, r };
  }

  /** 車頂上的鼓包：x0 到 x1、半寬 w、高 h，peak 是最高點的位置、top 是最高處平的那一段有多長 */
  function blister(x0, x1, w, h, peak, top = 0) {
    const a = peak * (1 - top), b = 1 - (1 - peak) * (1 - top), rise = u => (u < a ? sin(u / a * PI / 2) : u > b ? cos((u - b) / (1 - b) * PI / 2) : 1);
    return (u, v, o) => { const k = max(0, rise(u)) ** .8, q = v * PI; return [lerp(x0, x1, u), (w * (.62 + .38 * k) + o) * cos(q), H - .06 + (h * k + o) * sin(q)]; };
  }
  /** 展望室車頭：前面整片給乘客看，駕駛室在車頂 */
  function perch() {
    const at = blister(tip - 4.0, tip - 1.05, .96, .72, .66, .12); K.patch('dbody', at, 0, 1, 0, 1, 0, 34, 18);
    K.patch('frame', at, .735, .945, .15, .85, .012, 12, 18); for (const [a, b] of [[.17, .38], [.395, .605], [.62, .83]]) K.patch('glass', at, .75, .93, a, b, .026, 10, 6);
    for (const e of [0, 1]) K.patch('glass', at, .60, .71, e ? .84 : .05, e ? .95 : .16, .018, 5, 4);
  }
  /** 圓尾展望車：後端是一整圈玻璃 */
  function roundEnd() {
    const R = 1.25, x0 = -tip + R, S = 16, sag = (z, u) => z - .16 * u ** 3 * max(0, (z - Z0) / (H - Z0)) ** 2;
    level = (x, z) => { let q = z; if (x < x0) for (let i = 0; i < 5; i++) q = z + .16 * min(1, (x0 - x) / R) ** 3.75 * ((q - Z0) / (H - Z0)) ** 2; return q; };   // 尾端往下斜，量窗洞與分車頂的顏色時先扶正
    if (!lite) for (const s of [1, -1]) holes.push([s, -tip - 9, x0 - R * sin(PI / S) ** .8 + 1e-4, 1.76, 2.88]);
    late.push(() => { tube([...cuts(x0, tip).reverse().map(x => ring.map(([y, z]) => [x, y, z])), ...Array.from({ length: S }, (_, i) => { const a = (i + 1) / S * PI / 2; return ring.map(([y, z]) => [x0 - R * sin(a) ** .8, y * max(1e-6, cos(a)) ** .8, sag(z, sin(a))]); })].reverse()); flatEnd(tip); });
    const p = (q, z) => { const a = max(.0001, cos(q)), b = sin(q); return [x0 - R * a ** .8, Math.sign(b) * abs(b) ** .8 * half(min(z, H)), sag(z, a)]; };
    const at = (q, z, o) => { const e = .02, c = p(q, z), n = unit(cross(sub(p(q + e, z), p(q - e, z)), [0, 0, 1])), g = n[0] * (c[0] - x0) + n[1] * c[1] < 0 ? -1 : 1; return c.map((v, i) => v + n[i] * o * g); };
    const w5 = [.50, .52, .60, .52, .50], us = w5.map((w, i) => { const a = -1.36 + w5.slice(0, i).reduce((t, v) => t + v + .02, 0); return [a + .02, a + w - .02]; });
    if (lite) { K.patch('frame', at, -1.42, 1.42, 1.72, 2.92, .012, 44, 3); for (const [a, b] of us) K.patch('glass', at, a, b, 1.78, 2.86, .026, 10, 3); }
    else for (const [o, only] of [[.012], [-.05]]) { K.lattice('frame', at, [-1.42, ...us.flatMap(([a, b]) => Array.from({ length: 9 }, (_, i) => lerp(a, b, i / 8))), 1.42], [1.72, 1.80, 2.84, 2.92], o, (u, v) => v > 1.80 && v < 2.84 && us.some(([a, b]) => u > a && u < b)); if (o > 0) for (const [a, b] of us) K.patch('pane', at, a, b, 1.80, 2.84, .004, 10, 3); }
    K.stern = p;
    if (d.belt !== 'none') K.patch('dband', at, -PI / 2, PI / 2, bz - bh / 2, bz + bh / 2, .011, 48, 2);
    for (const q of [-.62, .62]) { if (!lite) { eye(at, q, 1.24, .075, .004, 'taillamp', 18); continue; } const c = at(q, 1.24, .02); K.cyl('metal', c, .10, .07, 'X', 24); K.cyl('taillamp', [c[0] - .042, c[1], c[2]], .078, .016, 'X', 24); }
    const c = at(0, 1.30, .03); if (lite) { K.cyl('dband', c, .27, .05, 'X', 36); K.torus('metal', c, .27, .028, 'X', 36, 8); return; }
    K.turn(at(0, 1.30, 0), [-1, 0, 0], [[.30, -.04, 'metal'], [.30, .04, 'metal'], [.285, .055, 'metal'], [.262, .04, 'dband'], [.10, .046, 'metal'], [.08, .055, 'metal'], [0, .055]], 32);
    for (const [u, v] of us) K.line('metal', at, loop((u + v) / 2, 2.32, v - u - .03, 1.02, .05, 3), .010, .016, true);   // 每片玻璃一圈壓條
    for (const z of [1.72, 2.92]) K.line('metal', at, [[-1.42, z], [1.42, z]], .016, .016); for (const q of [-1.12, 1.12]) { K.tube('metal', [1.02, 1.62].map(z => at(q, z, .07)), .014, 6); for (const z of [1.05, 1.59]) K.tube('metal', [at(q, z, 0), at(q, z, .07)], .011, 5); }
  }
  /** 露天車：半高的車側、椅子、細柱子撐一片薄頂 */
  function openCar() {
    const top = 1.62, zr = 3.0, n = 6; K.box('dgear', [0, 0, .90], [L - .06, W - .06, .14], .03);
    if (!lite) for (const s of [1, -1]) { const at = wall(s), b0 = 1.36 - min(bh, .24) / 2 - .04, m = 6; for (let i = 0; i < m; i++) { const u = lerp(-tip + .16, tip - .16, i / m) + .04, v = lerp(-tip + .16, tip - .16, (i + 1) / m) - .04; K.line('frame', at, box4(u, v, .94, b0), .010, .003, true); if (i === 0 || i === m - 1) { K.tile('metal', at, i ? u + .05 : v - .09, i ? u + .09 : v - .05, 1.04, 1.12, .006); const x = (u + v) / 2; for (const z of [.40, .62]) K.bar('metal', x - .24, x + .24, s * (W / 2 - .16), s * (W / 2 + .03), z - .016, z + .016); for (const q of [-.22, .22]) K.bar('chassis', x + q - .014, x + q + .014, s * (W / 2 - .08), s * (W / 2 - .05), .40, .86); } }
      for (const z of [1.80, 1.90]) K.tube('metal', [[-tip + .05, s * (W / 2 - .06), z], [tip - .05, s * (W / 2 - .06), z]], .011, 5); K.bar('metal', -tip, tip, s * (W / 2 - .115), s * (W / 2 + .012), top - .012, top + .014); }
    for (const s of [1, -1]) {
      K.box('dbody', [0, s * (W / 2 - .05), (Z0 + top) / 2], [L, .10, top - Z0], .03); K.box('dbody', [s * (tip - .05), 0, (Z0 + top) / 2], [.10, W - .1, top - Z0], .03);
      K.tube('metal', [[-tip + .05, s * (W / 2 - .05), top + .09], [tip - .05, s * (W / 2 - .05), top + .09]], .032);
      for (let i = 0; i <= n; i++) { const x = lerp(-tip + .08, tip - .08, i / n); K.tube('metal', [[x, s * (W / 2 - .05), top - .04], [x, s * (W / 2 - .12), zr]], .034); }
      if (d.belt !== 'none') K.box('dband', [0, s * (W / 2 + .001), 1.36], [L - .02, .020, min(bh, .24)], .003);
      const m = 7; for (let i = 0; i < m; i++) { const x = lerp(-tip + .85, tip - .75, i / (m - 1)); K.box('dcream', [x, s * .78, 1.40], [.50, 1.06, .09], .03); K.box('dcream', [x - .24, s * .78, 1.72], [.08, 1.06, .62], .03); K.box('chassis', [x, s * .78, 1.16], [.30, .80, .40], .02); }
    }
    const at = (u, v, o) => [lerp(-tip + .02, tip - .02, u), lerp(-W / 2 + .02, W / 2 - .02, v), zr + o + .16 * sin(v * PI)]; K.patch('droof', at, 0, 1, 0, 1, .06, 2, 18); K.patch('droof', at, 0, 1, 0, 1, 0, 2, 18); for (const v of [0, 1]) K.tube('droof', [at(0, v, .03), at(1, v, .03)], .035);
  }
  /** 罩子車體的機車頭：中間一間駕駛室，前後是比較矮的機器罩 */
  function hooded() {
    const croc = d.form === 'croc', cw = croc ? 1.95 : 1.22, hw = croc ? 1.62 : 1.98, hz = croc ? 2.18 : 2.36, front = tip - .32, z0 = .98, b2 = clamp(bz, 1.25, 1.7); neck = cw + .02; face = () => tip - .17;
    const block = (mat, rows, r, pick) => { const cs = rows.map(([x, w, lo, hi]) => { const q = min(r, w / 2 - .01), P = [[w / 2, lo]]; for (let i = 0; i <= 8; i++) { const a = i / 8 * PI / 2; P.push([w / 2 - q + q * cos(a), hi - q + q * sin(a)]); } return [...P, ...[...P].reverse().map(([y, z]) => [-y, z])].map(([y, z]) => [x, y, z]); }), m = cs[0].length; K.add(mat, cs.flat(), cs.slice(1).flatMap((_, k) => Array.from({ length: m - 1 }, (_, i) => [k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i])), true, pick); for (const c of [cs[0], cs.at(-1)]) K.add(mat, c, [[...Array(m).keys()]]); };
    const ends = (x0, x1, w, lo, hi, e) => { const a = Array.from({ length: 6 }, (_, i) => i / 5 * PI / 2); return [...a.map(t => [x0 + e - e * cos(t), w - 2 * e * (1 - sin(t)), lo, hi(x0) - e * (1 - sin(t))]), ...a.map(t => [x1 - e + e * sin(t), w - 2 * e * (1 - cos(t)), lo, hi(x1) - e * (1 - cos(t))])]; };
    K.box('chassis', [0, 0, .90], [L - .30, W - .04, .17], .03); if (lite) block('dbody', ends(-cw, cw, W, .95, () => H, .10), rt, z => (z > cut - .02 ? 'droof' : 'dbody'));
    const zg = (hz + H - .30) / 2 + .02, hg = H - .34 - hz - .10, e = .08, end = t => ring.map(([y, z]) => [cw - e + e * sin(t), y * (1 - 2 * e * (1 - cos(t)) / W), z - (z > 2 ? e * (1 - cos(t)) : 0)]), arc = [0, 1, 2, 3, 4].map(i => i / 4 * PI / 2), eyes = [-.66, .66].map(y => [y, zg, 1.0 - .02, hg - .02]);
    if (!lite) late.push(() => { const rows = arc.map(end); tube([...[...rows].reverse().map(l => l.map(([x, y, z]) => [-x, y, z])), ...cuts(-cw + e, cw - e).slice(1, -1).map(x => ring.map(([y, z]) => [x, y, z])), ...rows]); for (const back of [false, true]) { K.flip = back; cap(() => cw, eyes, 1 - 2 * e / W); cap(() => cw - .05, eyes, .93, LINING); K.flip = false; } });
    for (const back of [false, true]) {
      K.flip = back; const hi = x => (croc ? lerp(hz, hz - .34, clamp((x - cw) / (front - cw), 0, 1)) : hz), hx = (cw + front) / 2, len = front - cw; block('dbody', ends(cw - .3, front, hw, z0, hi, .20), .22);
      for (const s of [1, -1]) { if (lite) { K.panel('frame', [cw + .012, s * .66, zg], 1.06, hg + .06, .08, .02, 'front'); K.panel('glass', [cw + .024, s * .66, zg], 1.0, hg, .07, .02, 'front'); continue; } const p = (u, v, x) => [x, u, v]; K.rim('frame', p, oval(s * .66, zg, 1.06, hg + .06, .08), oval(s * .66, zg, .98, hg - .02, .06), cw - .05, cw + .022); K.sheet('pane', p, oval(s * .66, zg, .98, hg - .02, .06), cw + .012); }
      for (const s of [1, -1]) {
        const m = croc ? 2 : 3; for (let i = 0; i < m; i++) { const w = (len - .7) / m, x = cw + .28 + (i + .5) * w, z = (z0 + hi(x)) / 2 + .10, h = croc ? .52 : .72; K.panel('dgrille', [x, s * (hw / 2 + .008), z], w - .10, h, .04); for (let k = 0; k < 6; k++) K.box('frame', [x, s * (hw / 2 + .020), z - h / 2 + .07 + k * (h - .14) / 5], [w - .18, .012, .032], .004); }
        if (d.belt !== 'none') K.box('dband', [hx - .1, s * (hw / 2 + .002), z0 + .12], [len - .1, .020, min(bh, .2)], .003);
        K.tube('metal', [[cw + .1, s * (W / 2 - .07), 1.78], [front - .1, s * (W / 2 - .07), 1.78]], .024); for (let i = 0; i < 4; i++) { const x = lerp(cw + .12, front - .12, i / 3); K.tube('metal', [[x, s * (W / 2 - .07), .96], [x, s * (W / 2 - .07), 1.78]], .020); }
        const c = [front + .02, s * (hw / 2 - .34), 1.42]; if (!lite) { const at = (u, v, o) => [front + o, u, v]; eye(at, c[1], 1.44, .098, .03, 'lamp', 22); eye(at, c[1], 1.16, .056, .016, 'taillamp', 16); continue; } K.cyl('metal', c, .13, .08, 'X', 28); K.cyl('lamp', [c[0] + .045, c[1], c[2]], .105, .016, 'X', 24); K.cyl('metal', [front + .01, s * (hw / 2 - .34), 1.14], .075, .06, 'X', 24); K.cyl('taillamp', [front + .045, s * (hw / 2 - .34), 1.14], .058, .012, 'X', 24);
      }
      if (d.belt !== 'none') K.box('dband', [front + .002, 0, 1.70], [.018, hw - .5, min(bh, .16)], .003);
      if (d.topLamp) { K.box('droof', [cw - .08, 0, H + .02], [.40, .62, .22], .06); for (const y of [-.14, .14]) if (!lite) eye((u, v, o) => [cw + .10 + o, u, v], y, H + .02, .075, .02, 'lamp', 20); else { K.cyl('metal', [cw + .13, y, H + .02], .092, .05, 'X', 24); K.cyl('lamp', [cw + .16, y, H + .02], .072, .02, 'X', 24); } }
      if (!lite) bonnet(hi, len); if (d.power === 'diesel') { if (lite) K.cyl('chassis', [cw + .75, 0, hz + .10], .15, .34, 'Z', 24); else K.turn([cw + .62, 0, hz - .03], [0, 0, 1], [[.24, 0, 'chassis'], [.24, .05, 'chassis'], [.14, .09, 'chassis'], [.14, .30, 'metal'], [.125, .31, 'frame'], [.12, .22, 'frame'], [0, .22]], 18); } else if (croc) K.box('dgear', [cw + 1.0, 0, hi(cw + 1) + .05], [1.0, .7, .14], .04);
      chin(); K.flip = false;
    }
    /** 機器罩的細節：檢修門縫、鎖扣、走道的欄杆與踏階、罩頂的風扇 */
    function bonnet(hi, len) {
      const m = croc ? 2 : 3, w = (len - .7) / m, face9 = Object.assign((u, v, o) => [front + o, u, v], { flat: true }), zf = hi(front), xe = tip - .20;
      for (const s of [1, -1]) {
        const at = Object.assign((u, v, o) => [u, s * (hw / 2 + o), v], { flat: true }), yr = s * (W / 2 - .07);
        for (let i = 0; i <= m; i++) { const x = cw + .28 + i * w; K.line('frame', at, [[x, z0 + .24], [x, hi(x) - .24]], .012, .004); if (i < m) for (const z of [1.36, 1.98]) if (z < hi(x + w) - .28) K.tile('metal', at, x + .015, x + .055, z - .035, z + .035, .010); }
        K.line('frame', at, [[cw + .28, z0 + .24], [front - .24, z0 + .24]], .010, .004); if (front - .06 - (cw + .28 + m * w) > .2) louver(at, cw + .34 + m * w, front - .24, z0 + .42, hi(front) - .34, .005, 7);
        K.tube('metal', [[cw + .1, yr, 1.40], [front - .1, yr, 1.40]], .014, 5); K.bar('metal', cw, xe + .08, s * (W / 2 - .045), s * (W / 2 - .018), .985, 1.035);
        for (const z of [.36, .60, .82]) K.bar('metal', xe - .36, xe + .02, s * (W / 2 - .30), s * (W / 2 - .02), z - .016, z + .016); for (const x of [xe - .37, xe + .02]) K.bar('chassis', x, x + .02, s * (W / 2 - .30), s * (W / 2 - .05), .34, .92);
        K.tube('metal', [[xe, s * .46, 1.0], [xe, s * .46, 1.78], [xe, s * (W / 2 - .30), 1.78], [xe, s * (W / 2 - .30), 1.0]], .018, 6); K.tube('metal', [[xe, s * .46, 1.40], [xe, s * (W / 2 - .30), 1.40]], .012, 5);
        K.tube('metal', [[cw + .25, s * hw * .30, hi(cw + .25) + .06], [front - .35, s * hw * .30, hi(front - .35) + .06]], .012, 5); for (const x of [cw + .3, front - .4]) K.tube('metal', [[x, s * hw * .30, hi(x) - .02], [x, s * hw * .30, hi(x) + .06]], .010, 4);
      }
      K.line('frame', face9, [[-.34, z0 + .16], [-.34, zf - .24], [.34, zf - .24], [.34, z0 + .16]], .012, .004); const zn = croc ? 1.44 : 1.98; K.sheet('frame', face9, oval(0, zn, .56, .17, .02, 2), .012); K.word('led', face9, 0, zn, .11, .018, 1);
      if (!croc && d.power === 'diesel') fan(lerp(cw, front, .62), 0, hz + .012, .36); else if (!croc) for (const q of [.40, .70]) K.box('dgear', [lerp(cw, front, q), 0, hz + .05], [.42, .9, .14], .03); else for (const y of [-.36, .36]) K.turn([front - .8, y, hi(front - .8) - .03], [0, 0, 1], [[.05, 0, 'metal'], [.05, .08, 'metal'], [.12, .10, 'metal'], [.09, .14, 'metal'], [0, .16]], 12);
      const yg = half(H - rt * .36); for (const s of [1, -1]) K.bar('droof', 0, cw - .10, s * (yg - .01), s * (yg + .026), H - rt * .36 - .012, H - rt * .36 + .012); for (const y of [.40, .56]) K.turn([cw - .30, y, H + .05], [1, 0, 0], [[.020, -.14, 'metal'], [.020, .06, 'metal'], [.046, .15, 'frame'], [.026, .09, 'frame'], [0, .09]], 10); K.bar('chassis', cw - .40, cw - .28, .36, .60, H - .02, H + .035);
    }
    for (const s of [1, -1]) {
      const zw = H - 1.02; for (const x of croc ? [cw - .46, -cw + .46] : [.66]) { leaf(door, x, 1.90, .55, 1.90, .035, zw, .34, .50, s, wy0 + .021, .05, x > 0 ? -1 : 1); for (const q of [-.37, .37]) K.tube('metal', [[x + q, s * (wy0 + .05), 1.15], [x + q, s * (wy0 + .05), 2.2]], .016); }
      for (const x of croc ? [-.52, .52] : [-.42]) glassOn(x, wy0, zw, croc ? .78 : .92, .60, .07, s);
      if (d.belt !== 'none') K.box('dband', [0, s * (W / 2 + .001), b2], [cw * 2 - .1, .020, bh], .003);
      if (croc) for (const c of [-L * .31, L * .31]) K.box('metal', [c, s * (W * .35 + .19), .40], [2.0, .035, .085], .012);
    }
  }
}
