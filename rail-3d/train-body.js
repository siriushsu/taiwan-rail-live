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
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, j, n + j, n + i], [n + i, n + j, 3 * n + j, 3 * n + i], [2 * n + i, 2 * n + j, j, i]); } this.add(mat, P, F);
  }
  sheet(mat, put, A, d) { this.add(mat, A.map(([u, v]) => put(u, v, d)), [[...A.keys()]]); }
  /** 有斜度的方塊，朝向可以轉：u 左右、t 前後（往前是正），top 把上緣往前推多少 */
  slab(mat, [x, y, yaw = 0], u0, u1, t0, t1, z0, z1, top = 0) {
    const s = sin(yaw), c = cos(yaw), P = []; for (const [z, q] of [[z0, 0], [z1, top]]) for (const [u, t] of [[u0, t0], [u1, t0], [u1, t1], [u0, t1]]) P.push([x + (t + q) * c - u * s, y + (t + q) * s + u * c, z]);
    this.add(mat, P, [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]);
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
    const F = []; for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) if (!skip || !skip(u + (hs[j] + hs[j + 1]) * w / 4, v + (vs[i] + vs[i + 1]) * h / 4)) F.push([id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i + 1, j)]); this.add(mat, P.slice(0, (rows + 1) * (cols + 1)), F, true); if (!edge) return;
    const rim = [...Array.from({ length: cols }, (_, j) => id(0, j)), ...Array.from({ length: rows }, (_, i) => id(i, cols)), ...Array.from({ length: cols }, (_, j) => id(rows, cols - j)), ...Array.from({ length: rows }, (_, i) => id(rows - i, 0))], N = (rows + 1) * (cols + 1);
    this.add(mat, P, rim.map((a, k) => { const b = rim[(k + 1) % rim.length]; return [a, a + N, b + N, b]; }), true);
  }
  /** 曲面 at(u, v, 往外多少) 上的一塊方片 */
  patch(mat, at, u0, u1, v0, v1, o = 0, n = 10, m = 8) {
    const P = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) P.push(at(lerp(u0, u1, i / n), lerp(v0, v1, j / m), o));
    this.add(mat, P, Array.from({ length: n * m }, (_, q) => { const i = q / m | 0, j = q % m, k = i * (m + 1) + j; return [k, k + m + 1, k + m + 2, k + 1]; }), true);
  }
  /** 曲面上的格子，us、vs 是每一條線的位置，skip(u, v) 的格子不做 */
  lattice(mat, at, us, vs, o = 0, skip = null) {
    const m = vs.length, F = []; for (let i = 0; i + 1 < us.length; i++) for (let j = 0; j + 1 < m; j++) if (!skip || !skip((us[i] + us[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2)) F.push([i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1]);
    this.add(mat, us.flatMap(u => vs.map(v => at(u, v, o))), F, true);
  }
}

/** 兩份位置併在一起，太近的只留一個 */
const merge = (a, b) => [...a, ...b.filter(v => v > a[0] && v < a[a.length - 1])].sort((p, q) => p - q).filter((v, i, l) => !i || v - l[i - 1] > 1e-4);
/** 圓角方形的一圈點，同樣的 k 點數一樣，兩圈才接得起來 */
const oval = (u, v, w, h, r = .001, k = 5) => { const q = max(.001, min(r, w / 2 - .001, h / 2 - .001)), P = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= k; i++) { const a = (a0 + i / k) * PI / 2; P.push([u + sx * (w / 2 - q) + q * cos(a), v + sz * (h / 2 - q) + q * sin(a)]); } return P; };



const interp = (p, z) => { if (z <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (z <= p[i][0]) return lerp(p[i - 1][1], p[i][1], (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0])); return p[p.length - 1][1]; };
// 折線的曲線磨圓：樣條通過每個點
const curve = p => { const out = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[max(0, i - 1)], b = p[i], c = p[i + 1], d = p[min(p.length - 1, i + 2)], s1 = (c[1] - a[1]) / (c[0] - a[0] || 1), s2 = (d[1] - b[1]) / (d[0] - b[0] || 1), h = c[0] - b[0]; for (let k = 0; k < 6; k++) { const t = k / 6, t2 = t * t, t3 = t2 * t; out.push([b[0] + h * t, (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * h * s1 + (3 * t2 - 2 * t3) * c[1] + (t3 - t2) * h * s2]); } } out.push(p[p.length - 1]); return out; };

const LINING = 'room:#E6E2D6', Z0 = .83, RB = .12, wy0 = 1.432;
/** lod 1 是遠看用的：車側不開洞、裡面沒有東西。long 是車身比 Q 版長幾倍（照真實長度的車） */
export function buildCar(d, role = 'head', { lod = 0, long = 1 } = {}) {
  const K = new Kit(), loco = d.kind === 'loco' && role !== 'mid', head = role === 'head', kind = role === 'mid' ? d.type || 'seat' : null;
  const two = kind ? kind === 'dbl' : !loco && +d.deck === 2, hoods = loco && d.form && d.form !== 'box', DBL = { up: 3.13 + d.H - 3.45, lo: 1.46, h: .64 };
  const lite = lod > 0, holes = [], late = [], put = s => (u, v, y) => [u, s * y, v];   // holes：車側的窗洞 [哪一側, x0, x1, z0, z1]，side 0 是車頂；late：等窗洞都定了才做的車殼
  const L = d.L * long, W = 2.84, H = two ? d.H + .66 : d.H, lean = two ? z => max(0, z - 2.66) * .17 : d.section === 'tilt' ? z => max(0, z - .95) * .085 : () => 0, rt = d.section === 'round' ? .62 : .42, N = NOSES[d.nose], tip = L / 2, up = z => Z0 + (z - Z0) * (H - Z0) / (3.45 - Z0);
  const half = z => side(z) - lean(z), side = z => { if (z < Z0 + RB) { const q = Z0 + RB - z; return W / 2 - RB + sqrt(max(0, RB * RB - q * q)); } if (z > H - rt) { const q = z - (H - rt); return W / 2 - rt + sqrt(max(0, rt * rt - q * q)); } return W / 2; };
  const cut = H - .12, paint = z => (z > cut ? 'droof' : 'dbody'), bz = two ? (d.beltZ ?? 1.62) + .76 : up(d.beltZ ?? 1.62), bh = d.beltH ?? .15, door = d.paint.door && d.paint.door !== 'body' ? 'ddoor' : 'dbody', gear = L * .31 + (loco ? 1.42 : 1.02);
  // 斷面：底、側、肩、頂。窗洞的上下緣要剛好落在線上
  const heights = () => [...new Set([...Array.from({ length: 15 }, (_, i) => Z0 + RB * (1 - cos(i / 14 * PI / 2))), ...Array.from({ length: 13 }, (_, i) => lerp(Z0 + RB, H - rt, i / 12)), ...Array.from({ length: 19 }, (_, i) => H - rt + rt * sin(i / 18 * PI / 2)), cut, ...holes.flatMap(h => [h[3], h[4]])].filter(z => z >= Z0 && z <= H).map(z => +z.toFixed(4)))].sort((a, b) => a - b);
  const top = Array.from({ length: 9 }, (_, j) => [half(H) * (1 - 2 * (j + 1) / 10), H]), under = Array.from({ length: 9 }, (_, j) => [half(Z0) * (-1 + 2 * (j + 1) / 10), Z0]);
  const hoop = () => [...zs.map(z => [half(z), z]), ...top, ...[...zs].reverse().map(z => [-half(z), z]), ...under];
  let zs = heights(), ring = hoop(), n = ring.length;
  let level = (x, z) => z; const hit = (x, y, z) => { z = level(x, z); return holes.some(h => (h[0] ? y * h[0] > 0 : true) && x > h[1] && x < h[2] && z > h[3] && z < h[4]); };
  /** 從 a 到 b，中間每個窗邊都切一刀 */
  const cuts = (a, b) => merge([a, b], holes.flatMap(h => [h[1], h[2]]));
  const open = (s, x, z, w, h) => holes.push([s, x - w / 2, x + w / 2, z - h / 2, z + h / 2]);
  const tube = (rows, pick = paint) => K.add('dbody', rows.flat(), rows.slice(1).flatMap((_, k) => Array.from({ length: n }, (_, i) => [k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i])), true, (z, x, y) => (hit(x, y, z) ? null : pick(z, x)));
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
    nose = { at, a, len };
    if (d.belt !== 'none' && d.belt !== 'side') for (const s of [1, -1]) { const M = 30, P = []; for (let i = 0; i <= M; i++) { const u = .985 * i / M; for (const z of [bz - bh / 2, bz + bh / 2]) { const p = put(u, ...oval([s * half(z), z], u)); P.push([p[0] + .006 * u, p[1] + s * .010, p[2]]); } } K.add('dband', P, Array.from({ length: M }, (_, i) => [2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1]), true); }
    // 整流罩接著車鼻在這個高度的外緣往下包
    const foot = u => { const row = ring.map(p => put(u, ...oval(p, u))); for (let i = 0; i < n; i++) { const p = row[i], q = row[(i + 1) % n], t = (1.0 - p[2]) / (q[2] - p[2] || 1e-9); if (t >= 0 && t <= 1 && lerp(p[1], q[1], t) >= 0) return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)]; } return null; };
    apron(us.map(foot).filter(p => p && p[0] > gear), 1.0);
    const gx = a + len * (N.pane || .30), gl = len * (N.pane ? .42 : .30);
    if (d.mask !== 'none') K.wrap('dface', at, 0, gx + (d.mask === 'full' ? len * .06 : 0), d.mask === 'full' ? 1.86 : 1.62, gl + (d.mask === 'full' ? .62 : .22), .28, .014, { rows: 22, cols: 24, taper: .22 });
    K.wrap('glass', at, 0, gx, 1.38, gl, .22, .028, { rows: 18, cols: 22, taper: .20 });
    if (d.lamp === 'eye') for (const s of [1, -1]) { const lx = a + len * .80, o = { rows: 8, cols: 12, skew: -.75 }; K.wrap('frame', at, s * .52, lx + .39, .56, .19, .06, .016, o); K.wrap('lamp', at, s * .44, lx + .39, .26, .10, .04, .026, o); K.wrap('taillamp', at, s * .68, lx + .39, .13, .10, .04, .026, o); }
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
  /** 車頭下方的罩子：沿著車頭的平面輪廓往下包，下緣往裡收 */
  function apron(right, top) {
    if (!right.length) return; const line = [[gear, right[0][1]], ...right], ring2 = [...line, ...[...line].reverse().map(([x, y]) => [x, -y])], lv = [[top, 0], [.62, .03], [.44, .10]], P = lv.flatMap(([z, q]) => ring2.map(([x, y]) => [x - q * (x - gear) / (tip - gear || 1), y * (1 - q * .5) * .985, z])), m = ring2.length;
    K.add('dskirt', P, [0, 1].flatMap(k => Array.from({ length: m - 1 }, (_, i) => [k * m + i, k * m + i + 1, (k + 1) * m + i + 1, (k + 1) * m + i])), true);
  }
  function front(back) {
    const at = (y0, z, o) => { const e = .01, lim = half(min(z, H)) - .035, y = clamp(y0, -lim, lim), x = face(y, z), nn = unit([1, -(face(y + e, z) - face(y - e, z)) / (2 * e), -(face(y, z + e) - face(y, z - e)) / (2 * e)]); return [x + nn[0] * o, y + nn[1] * o, z + nn[2] * o]; };
    const [gz, gh, gw] = [up(N.glass[0]) - (two ? .16 : 0), N.glass[1] + (two ? .14 : 0), N.glass[2]], [ly, lz] = [N.lamp[0], up(N.lamp[1])];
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
    for (const s of d.pane !== 'one' ? [1, -1] : [1]) { const y = s * gw * (d.pane === 'door' ? .33 : .2), a = at(y, gz - gh / 2 + .02, .06), b = at(y - s * .16, gz - gh / 2 + .40, .06), c = at(y - s * .20, gz - gh / 2 + .66, .055); K.tube('chassis', [a, b], .012); K.tube('frame', [b, c], .014); }
    for (const s of [1, -1]) {
      const lamp = (y, z, r, m) => { if (N.bow > .5) { K.wrap('metal', at, y, z, 2 * r + .05, 2 * r + .05, r + .024, .05, { rows: 12, cols: 8 }); K.wrap(m, at, y, z, 2 * r, 2 * r, r - .001, .058, { rows: 12, cols: 8, edge: .01 }); return; } const c = at(y, z, .03); K.cyl('metal', c, r + .025, .07, 'X', 28); K.cyl(m, [c[0] + .042, c[1], c[2]], r, .016, 'X', 24); };
      if (d.lamp === 'round') { lamp(s * ly, lz, .105, 'lamp'); lamp(s * (ly - .30), lz, .062, 'taillamp'); }
      else if (d.lamp === 'pod') { K.wrap('frame', at, s * (ly - .06), lz, .56, .24, .09, .03, { rows: 8, cols: 12 }); const c1 = at(s * (ly - .17), lz, .046), c2 = at(s * (ly + .09), lz, .046); K.cyl('lamp', c1, .078, .02, 'X', 24); K.cyl('taillamp', c2, .070, .02, 'X', 24); }
      else if (d.lamp === 'bar') { K.wrap('frame', at, s * (ly - .10), lz, .74, .13, .05, .024, { rows: 6, cols: 14 }); K.wrap('lamp', at, s * (ly - .19), lz, .46, .062, .028, .034, { rows: 6, cols: 12 }); K.wrap('taillamp', at, s * (ly + .16), lz, .16, .062, .028, .034, { rows: 6, cols: 6 }); }
      else { K.wrap('frame', at, s * (ly - .06), lz - .17, .62, .19, .08, .026, { rows: 8, cols: 14, skew: .20 }); K.wrap('lamp', at, s * (ly - .13), lz - .17, .30, .10, .045, .036, { rows: 6, cols: 10, skew: .20 }); K.wrap('taillamp', at, s * (ly + .13), lz - .17, .14, .10, .04, .036, { rows: 6, cols: 6, skew: .20 }); }
    }
    // 整面面罩會蓋住色帶，V 字跟笑臉就再往下垂，從面罩下緣繞過去
    const dip = v => (d.mask === 'full' ? max(v, bz - (lz - .26 - bh / 2 - .05)) : v);
    if (d.belt !== 'none' && d.belt !== 'side') K.wrap('dband', at, 0, bz, W - .02, bh, .001, .008, { rows: 4, cols: 40, edge: .006, skew: d.belt === 'vee' ? u => dip(.42) * (abs(u) / (W / 2) - 1) : d.belt === 'smile' ? u => dip(.30) * ((u / (W / 2)) ** 2 - 1) : 0 });
    if (d.led !== false) { const z = d.pane === 'door' ? gz + gh / 2 + .16 : gz + gh / 2 - .13; K.wrap('frame', at, 0, z, .74, .17, .03, .042, { rows: 5, cols: 12 }); K.wrap('led', at, 0, z, .52, .07, .01, .047, { rows: 4, cols: 10 }); }
    if (d.topLamp) { const x = face(0, H - .16); K.box('droof', [x - .20, 0, H + .02], [.56, .66, .24], .06); for (const y of [-.15, .15]) { K.cyl('metal', [x + .09, y, H + .02], .098, .05, 'X', 24); K.cyl('lamp', [x + .12, y, H + .02], .076, .02, 'X', 24); } }
    if (d.chin === 'cover') { const M = 16; apron(Array.from({ length: M + 1 }, (_, i) => { const y = W / 2 * (1 - i / M); return [face(y, .92) - .02, y]; }), .92); const x = y => face(y, .92) - .032; for (const y of [-.36, .36]) K.tube('frame', [[x(y), y, .88], [x(y) - .03, y, .62], [x(y) - .07, y, .46]], .010, 6); }
    if (N.perch && !back) perch();
    chin(); return gaps;
  }
  function chin() {
    if (d.chin === 'buffer') { const x = face(0, 1); K.box('chassis', [min(x, face(W * .42, 1) + .04) - .06, 0, .93], [.16, W * .92, .26], .03); for (const s of [1, -1]) { const b = face(.90, 1); K.cyl('chassis', [b + .10, s * .90, .93], .10, .26, 'X', 18); K.cyl('metal', [b + .24, s * .90, .93], .19, .045, 'X', 28); } }
    if (d.chin === 'guard') { const x = face(W / 2 - .2, Z0) - .02, n = 11, w = W * .96 / n, h = .46; K.box('chassis', [x - .10, 0, .60], [.09, W * .9, h - .04], .02); for (let i = 0; i < n; i++) { const y = (i - (n - 1) / 2) * w, P = [[x, y - w / 2 - .12, .60 - h / 2], [x, y + w / 2 - .12, .60 - h / 2], [x, y + w / 2 + .12, .60 + h / 2], [x, y - w / 2 + .12, .60 + h / 2]].map(([, b, c]) => { const v = clamp(b, -W * .48, W * .48); return [min(face(v, 1), tip) - .03, v, c]; }); K.add(i & 1 ? 'dwarn' : 'frame', P, [[0, 1, 2, 3]]); } }
  }

  // ── 車側 ──
  const wy = W / 2 + .012, wide = kind === 'view' ? WINDOWS.view : kind === 'sleep' ? WINDOWS.small : kind === 'diner' || kind === 'tail' || kind === 'dome' ? WINDOWS.big : WINDOWS[d.win], nd = role === 'mid' ? ({ diner: 1, sleep: 1, bag: 2, view: 1, dome: 1, tail: 1, open: 0 }[kind] ?? d.doors) : loco ? 0 : d.doors, leaves = d.leaves, dw = leaves === 2 ? .84 : .62;
  const zc = H - wide.z, doorTop = two ? 2.62 : H - .52, well = L * .31 - 1.02, rear = head && loco ? -neck + .3 : kind === 'tail' ? -tip + 1.62 : -tip + .34, cabin = head && !loco && !nose, fore = head ? neck - (cabin ? .62 : N.cab) : tip - .34;
  const spanA = rear + (nd > 1 ? .55 : .25), spanB = fore - (nd > 1 ? .55 : .25), doors = nd === 0 ? [] : nd === 1 ? [head ? spanA + .2 : spanA + .1] : Array.from({ length: nd }, (_, i) => lerp(spanA, spanB, i / (nd - 1)));
  /** 一扇窗：外框、玻璃、後面的洞。圓角大的窗，方洞跟圓角中間補車身 */
  function glassOn(x, y, z, w, h, r, s) {
    if (lite) { K.panel('frame', [x, s * y, z], w + .07, h + .07, r + .02); K.panel('glass', [x, s * (y + .010), z], w, h, r, .016); return; }
    const p = put(s), k = r > .2 ? 7 : 4, inn = oval(x, z, w, h, r, k); open(s, x, z, w + .02, h + .02); if (r > .07) K.rim('dbody', p, oval(x, z, w + .05, h + .05, .001, k), oval(x, z, w + .03, h + .03, r + .01, k), W / 2 - .02, W / 2 + .002);
    K.rim('frame', p, oval(x, z, w + .07, h + .07, r + .02, k), inn, W / 2 - .085, y + .009); K.sheet('pane', p, inn, y + .002);
  }
  /** 一扇門：底框、門板、門上的窗。y 是門板外面離車身中線多遠 */
  function leaf(mat, x, z, w, h, r, gz, gw, gh, s, y, room = .05) {
    if (lite) { K.panel('frame', [x, s * (y - .024), z], w + room, h + .05, r + .01); K.panel(mat, [x, s * (y - .011), z], w, h, r, .022); K.panel('frame', [x, s * (y + .001), gz], gw + .04, gh + .04, .05, .01); K.panel('glass', [x, s * (y + .009), gz], gw, gh, .045, .01); return; }
    const p = put(s), o = (w, h, r) => oval(x, gz, w, h, r, 3); open(s, x, gz, gw + .02, gh + .02); K.rim('frame', p, oval(x, z, w + room, h + .05, r + .01, 3), o(gw + .02, gh + .02, .05), y - .034, y - .014); K.rim(mat, p, oval(x, z, w, h, r, 3), o(gw + .04, gh + .04, .05), y - .022, y);
    K.rim('frame', p, o(gw + .07, gh + .07, .06), o(gw, gh, .045), W / 2 - .085, y + .008); K.sheet('pane', p, o(gw, gh, .045), y + .001);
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
    } else if (kind === 'bag') for (const x of [-1.7, 1.7]) { if (lite) K.panel('frame', [x, s * wy, 1.86], 1.76, 1.92, .03); for (const q of [-.43, .43]) { leaf(door, x + q, 1.86, .85, 1.86, .025, 2.44, .42, .34, s, wy + .025); } }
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
    if (cabin) glassOn(neck - (two ? .42 : .30), wy, two ? up(N.glass[0]) - .10 : min(zc, H - 1.0), .34, .56, .07, s);
    if (kind !== 'bag') for (const x of doors) {
      const dz0 = two && abs(x) + dw / 2 < well ? .58 : .92, h = doorTop - dz0, z = dz0 + h / 2, gz = two ? 1.86 : doorTop - .54, gh = two ? .62 : .80;
      for (let i = 0; i < leaves; i++) { const xx = x + (i - (leaves - 1) / 2) * dw / leaves, w = dw / leaves - .022; leaf(door, xx, z, w, h, .03, gz, w * .62, gh, s, wy + .029, .08); }
      K.box('metal', [x, s * (W / 2 + .01), dz0 - .02], [dw + .08, .11, .042], .008);
    }
    if (d.belt !== 'none') { const a = head ? (nose ? nose.a + .02 : face(W / 2 - .001, bz)) : tip - .005, b = head && loco ? -a : kind === 'tail' ? -tip + 1.25 : -tip + .005; K.box('dband', [(a + b) / 2, s * (W / 2 + .001), bz], [a - b, .020, bh], .003); }
    if (d.skin === 'flute' && !loco) { const [r0, r1] = two ? [2, 2.66] : [.98, zc - wide.h / 2 - .12]; const cuts = kind === 'bag' ? [] : doors, a = head ? (nose ? nose.a : neck) - .04 : tip - .06; let u = -tip + (kind === 'tail' ? 1.3 : .06); for (const x of [...cuts, null]) { const v = x === null ? a : x - dw / 2 - .05; if (v - u > .1) for (let z = r0; z < r1; z += .085) if (d.belt === 'none' || abs(z - bz) > bh / 2 + .04) K.box('dbody', [(u + v) / 2, s * (W / 2 + .004), z], [v - u, .022, .034], .008); if (x !== null) u = x + dw / 2 + .05; } }
    if (d.skirt) { const c = L * .31, zt = .84, zb = two ? .56 : .40, e = two ? c - 1.0 : c + 1.02; for (const [u, v] of [...(two ? [] : [[-c + 1.02, c - 1.02]]), [-(head && loco ? neck : tip - .10), -e], ...(head && (nose || d.chin === 'cover') ? (two ? [[e, gear - .1]] : []) : [[e, head ? neck : tip - .10]])]) if (v - u > .16) K.panel('dskirt', [(u + v) / 2, s * (W / 2 - .05), (zt + zb) / 2], v - u, zt - zb, .06, .05); }
    K.lean = null;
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
  const ac = loco || ['dome', 'open'].includes(kind) ? 0 : d.ac, end = nose ? nose.a - .3 : head ? neck - (N.perch ? 2.3 : .5) : tip - .4, back = head && loco ? -end : kind === 'tail' ? -tip + 1.5 : -tip + .4, ah = two ? .13 : .20;
  const panto = d.power === 'wire' && (loco || d.panto), px = hoods ? 0 : loco ? -L * .2 : -L * .30;
  for (let i = 0; i < ac; i++) { const from = panto ? px + .9 : d.power === 'diesel' && !loco && head ? back + 1.4 : back, x = lerp(from, end, (i + .5) / ac), l = min(1.9, (end - from) / ac - .3); if (l < .6) continue; K.box('droof', [x, 0, H - .01 + ah / 2], [l, W * .60, ah], min(.07, ah / 2.2)); for (let k = 0; k < 7; k++) K.box('chassis', [x - l * .38 + k * l * .127, 0, H - .008 + ah], [.035, W * .44, .01], .002); }
  if (loco && !hoods) { K.box('droof', [L * .12, 0, H + .07], [2.2, 1.5, .16], .05); if (d.power === 'diesel') for (const y of [-.3, .3]) { K.cyl('chassis', [-L * .12, y, H + .10], .17, .24, 'Z', 24); K.cyl('frame', [-L * .12, y, H + .225], .13, .01, 'Z', 24); } }
  // 柴油車：車尾上方一組散熱風扇跟排氣管
  if (d.power === 'diesel' && !loco && head) {
    K.box('dgear', [back + .62, 0, H + .07], [1.15, 1.9, .20], .05); for (const y of [-.46, .46]) { K.cyl('chassis', [back + .62, y, H + .18], .38, .03, 'Z', 32); K.torus('metal', [back + .62, y, H + .19], .38, .025, 'Z', 32); for (const a of [0, PI / 2]) K.box('frame', [back + .62, y, H + .20], a ? [.05, .72, .02] : [.72, .05, .02], .004); }
    for (const y of [-.62, .62]) K.cyl('chassis', [back - .12, y, H + .10], .09, .38, 'Z', 18);
  }
  if (panto) { for (const y of [-.43, .43]) for (const q of [-.32, .32]) K.cyl('dcream', [px + q, y, H + .12], .07, .24, 'Z', 16); K.box('chassis', [px, 0, H + .28], [.94, 1.03, .08], .025); for (const y of [-.15, .15]) K.tube('chassis', [[px - .4, y, H + .32], [px + .58, y, H + .72], [px - .12, y, H + 1.04]], .026); K.box('metal', [px - .12, 0, H + 1.06], [.13, 1.72, .055], .012); for (const s of [-1, 1]) K.tube('metal', [[px - .12, s * .85, H + 1.06], [px - .12, s * 1.0, H + .98]], .02); }

  // ── 車底 ──
  const ax = loco ? 3 : 2, r = loco ? .42 : .38;
  for (const c of [-L * .31, L * .31]) {
    const xs = Array.from({ length: ax }, (_, i) => c + (i - (ax - 1) / 2) * (ax === 3 ? .88 : 1.05) * (long > 1 ? 1.9 : 1)), l = xs[ax - 1] - xs[0]; K.box('chassis', [c, 0, .57], [l + .75, W * .64, .23], .06);
    for (const x of xs) { K.cyl('chassis', [x, 0, r], .09, W * .78, 'Y', 14); for (const s of [-1, 1]) { K.cyl('chassis', [x, s * W * .35, r], r, .20, 'Y', 32); K.torus('metal', [x, s * (W * .35 + .105), r], r * .90, .025); K.cyl('metal', [x, s * (W * .35 + .13), r], r * .27, .055, 'Y', 20); } }
    for (const s of [-1, 1]) { K.box('chassis', [c, s * W * .33, .64], [l + .73, .13, .22], .045); for (const q of [-.34, .34]) { K.cyl('rubber', [c + q, s * W * .28, .85], .18, .16, 'Z', 20); K.tube('metal', [[c + q - .19, s * W * .38, .42], [c + q + .19, s * W * .38, .78]], .03); } }
  }
  K.box('chassis', [0, 0, .86], [L * .8, W * .72, .28], .04);
  if (two) { K.box('dbody', [0, 0, .69], [well * 2, W - .006, .56], .10); }
  else for (const x of [-.72, .58]) { K.box('dgear', [x, 0, .62], [.92, W * .6, .46], .04); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) K.box('chassis', [x - .3 + k * .2, s * (W * .30 + .006), .62], [.06, .015, .30], .004); }
  const couple = (x, e, gang) => { K.box('chassis', [x, 0, .67], [.32, .68, .26], .035); K.box('metal', [x + e * .23, 0, .67], [.25, .43, .23], .045); if (gang) { K.panel('frame', [x - e * .02, 0, 2.0], .87, 1.75, .12, .03, 'front'); for (let i = 0; i < 5; i++) K.panel('rubber', [x + e * (.03 + i * .045), 0, 2.0], 1.04, 1.89, .13, .022, 'front'); } };
  if (head) { if (!nose && d.chin !== 'cover') couple(face(0, Z0) + .10, 1, false); if (!loco || d.chin !== 'cover') couple(loco ? -face(0, Z0) - .10 : -tip - .03, -1, !loco); } else { couple(tip + .03, 1, kind !== 'open'); couple(-tip - .03 + (kind === 'tail' ? .10 : 0), -1, kind !== 'open' && kind !== 'tail'); }
  zs = heights(); ring = hoop(); n = ring.length; for (const f of late) f();
  const seats = lite ? [] : furnish(K, { d, kind, role, two, loco, hoods, long, L, W, H, tip, neck, face, nose, N, half, rt, holes, hit, cuts, doors, dw, well, DBL, up, x0: kind === 'tail' ? -tip + 1.05 : -tip + .12 });
  return { kit: K, seats, L, H, neck, holes, box: { half: L / 2, lo: two ? .41 : Z0, hi: cut }, ...(head ? { sign: sign(), mark: mark() } : {}) };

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
    level = (x, z) => (x > x0 ? z : z + .16 * min(1, (x0 - x) / R) ** 3.75 * ((z + .08 - Z0) / (H - Z0)) ** 2);   // 尾端往下斜，量窗洞時先扶正
    if (!lite) for (const s of [1, -1]) holes.push([s, -tip - 9, x0 - R * sin(PI / S) ** .8 + 1e-4, 1.76, 2.88]);
    late.push(() => { tube([...cuts(x0, tip).reverse().map(x => ring.map(([y, z]) => [x, y, z])), ...Array.from({ length: S }, (_, i) => { const a = (i + 1) / S * PI / 2; return ring.map(([y, z]) => [x0 - R * sin(a) ** .8, y * max(.001, cos(a)) ** .8, sag(z, sin(a))]); })].reverse()); flatEnd(tip); });
    const p = (q, z) => { const a = max(.0001, cos(q)), b = sin(q); return [x0 - R * a ** .8, Math.sign(b) * abs(b) ** .8 * half(min(z, H)), sag(z, a)]; };
    const at = (q, z, o) => { const e = .02, c = p(q, z), n = unit(cross(sub(p(q + e, z), p(q - e, z)), [0, 0, 1])), g = n[0] * (c[0] - x0) + n[1] * c[1] < 0 ? -1 : 1; return c.map((v, i) => v + n[i] * o * g); };
    const w5 = [.50, .52, .60, .52, .50], us = w5.map((w, i) => { const a = -1.36 + w5.slice(0, i).reduce((t, v) => t + v + .02, 0); return [a + .02, a + w - .02]; });
    if (lite) { K.patch('frame', at, -1.42, 1.42, 1.72, 2.92, .012, 44, 3); for (const [a, b] of us) K.patch('glass', at, a, b, 1.78, 2.86, .026, 10, 3); }
    else for (const [o, only] of [[.012], [-.05]]) { K.lattice('frame', at, [-1.42, ...us.flatMap(([a, b]) => Array.from({ length: 9 }, (_, i) => lerp(a, b, i / 8))), 1.42], [1.72, 1.80, 2.84, 2.92], o, (u, v) => v > 1.80 && v < 2.84 && us.some(([a, b]) => u > a && u < b)); if (o > 0) for (const [a, b] of us) K.patch('pane', at, a, b, 1.80, 2.84, .004, 10, 3); }
    K.stern = p;
    if (d.belt !== 'none') K.patch('dband', at, -PI / 2, PI / 2, bz - bh / 2, bz + bh / 2, .011, 48, 2);
    for (const q of [-.62, .62]) { const c = at(q, 1.24, .02); K.cyl('metal', c, .10, .07, 'X', 24); K.cyl('taillamp', [c[0] - .042, c[1], c[2]], .078, .016, 'X', 24); }
    const c = at(0, 1.30, .03); K.cyl('dband', c, .27, .05, 'X', 36); K.torus('metal', c, .27, .028, 'X', 36, 8);
  }
  /** 露天車：半高的車側、椅子、細柱子撐一片薄頂 */
  function openCar() {
    const top = 1.62, zr = 3.0, n = 6; K.box('dgear', [0, 0, .90], [L - .06, W - .06, .14], .03);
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
        const c = [front + .02, s * (hw / 2 - .34), 1.42]; K.cyl('metal', c, .13, .08, 'X', 28); K.cyl('lamp', [c[0] + .045, c[1], c[2]], .105, .016, 'X', 24); K.cyl('metal', [front + .01, s * (hw / 2 - .34), 1.14], .075, .06, 'X', 24); K.cyl('taillamp', [front + .045, s * (hw / 2 - .34), 1.14], .058, .012, 'X', 24);
      }
      if (d.belt !== 'none') K.box('dband', [front + .002, 0, 1.70], [.018, hw - .5, min(bh, .16)], .003);
      if (d.topLamp) { K.box('droof', [cw - .08, 0, H + .02], [.40, .62, .22], .06); for (const y of [-.14, .14]) { K.cyl('metal', [cw + .13, y, H + .02], .092, .05, 'X', 24); K.cyl('lamp', [cw + .16, y, H + .02], .072, .02, 'X', 24); } }
      if (d.power === 'diesel') K.cyl('chassis', [cw + .75, 0, hz + .10], .15, .34, 'Z', 24); else if (croc) K.box('dgear', [cw + 1.0, 0, hi(cw + 1) + .05], [1.0, .7, .14], .04);
      chin(); K.flip = false;
    }
    for (const s of [1, -1]) {
      const zw = H - 1.02; for (const x of croc ? [cw - .46, -cw + .46] : [.66]) { leaf(door, x, 1.90, .55, 1.90, .035, zw, .34, .50, s, wy0 + .021); for (const q of [-.37, .37]) K.tube('metal', [[x + q, s * (wy0 + .05), 1.15], [x + q, s * (wy0 + .05), 2.2]], .016); }
      for (const x of croc ? [-.52, .52] : [-.42]) glassOn(x, wy0, zw, croc ? .78 : .92, .60, .07, s);
      if (d.belt !== 'none') K.box('dband', [0, s * (W / 2 + .001), b2], [cw * 2 - .1, .020, bh], .003);
      if (croc) for (const c of [-L * .31, L * .31]) K.box('metal', [c, s * (W * .35 + .19), .40], [2.0, .035, .085], .012);
    }
  }
}
