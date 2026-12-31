// 阿里山 DL-39 柴油機車。尺寸、門窗、百葉與燈具照實車照片量：車身跟底盤同寬、沒有側走道，全車紅漆，一道白帶在車頭收成 V 字。
// 座標跟車身模型一樣：原點在車身中央的軌面，x 左右（+x 是車的左側）、y 向上、z 往前；短鼻與駕駛室在 +z。
// 白帶、V 字、門縫都是把同一片鋼板分格上色，不另外疊一層薄片，遠近都不會閃。
const { PI, sin, cos, abs, min, max, hypot } = Math, TAU = PI * 2, sides = [-1, 1];
const RED = '#ad1d1d', DEEP = '#881315', WHITE = '#e6e3d8', COAL = '#1c2023', SOOT = '#121517', GAP = '#1a0a0b', GREY = '#8f9392', GUM = '#a9aca6', ALU = '#b3aea0';
// 材質代號：11 機車的紅漆、12 沾了油塵的黑鐵、13 燈具的玻璃、14 沖壓百葉（遠了縫自動變淡，不會變成跳動的細線）
const PAINT = 11, IRON = 12, LENS = 13, SLAT = 14;
const X = 1.05, Y0 = 1.13, EDGE = 2.3, R = .07, BAND = [1.77, 1.97], NOSE = 4.6, TAIL = -4.6; // 車身半寬、紅色車身的下緣、頂部圓角起點、圓角半徑、白帶上下緣、前後端
export const CAB = { z: 2.405, w: 2.12, d: 2.11, lo: Y0, hi: 2.93, side: [2.03, 1.2, 2.47, .7], sides: [[2.03, 1.2], [3.085, .47]], ends: [[-.52, .78], [.52, .78]], rear: [[-.56, .56], [.56, .56]], y: 2.672, h: .455 };
const crown = x => .065 * max(0, 1 - (x / (X - R)) ** 2), lift = (x, y) => y + crown(x) * min(1, max(0, (y - 2) / .3));
// 白帶在兩端往中間收成 V：x 處的上緣與下緣。k 越大弧度越彎
const vee = (wide, k, drop) => ({ hi: x => BAND[1] - drop[0] * max(0, 1 - abs(x) / wide) ** k, lo: x => BAND[0] - drop[1] * max(0, 1 - abs(x) / wide) ** k,
  // 高度 y 的橫葉上，離中線多遠到多遠是白的
  span(y) { const at = (d, top) => y >= top ? wide : y <= top - d ? 0 : wide * (1 - ((top - y) / d) ** (1 / k)); return y >= BAND[1] ? null : y <= BAND[0] - drop[1] ? null : [y >= BAND[1] - drop[0] ? at(drop[0], BAND[1]) : 0, y >= BAND[0] ? 9 : at(drop[1], BAND[0])]; } });
const FRONT = vee(.74, 1.75, [.44, .5]), REAR = vee(.63, 1.2, [.42, .56]);

// ── 畫零件的工具 ──
export function tools(g, low = false) {
  const thin = []; let light = false;
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], unit = v => { const l = hypot(...v) || 1; return v.map(a => a / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  // 三角形或四邊形；n 給一個方向，或每個角各給一個
  function put(p, n, color, mode = PAINT, map = null, uv) { const at = g.n.length, many = Array.isArray(n[0]); g.face(p[0], p[1], p[2], p[3] || null, color, mode, map, many ? n[0] : n, uv); if (many) for (let i = 0; i < p.length; i++) for (let k = 0; k < 3; k++) g.n[at + i * 3 + k] = n[i][k]; for (let i = 0; i < p.length; i++) thin.push(light); }
  // 不知道法線時照 toward 那一側算
  const flat = (p, toward, color, mode, map, uv) => { let n = unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))); if (dot(n, toward) < 0) n = n.map(a => -a); put(p, n, color, mode, map, uv); };
  // 方塊；e 是倒角
  function box(x, y, z, w, h, l, color, mode = IRON, e = 0, omit = '') {
    if (low) e = 0; // 省電畫質不倒角
    const c = [x, y, z], d = [w / 2, h / 2, l / 2], P = (a, b, k, s) => { const v = [...c]; v[a] += s[0]; v[b] += s[1]; v[k] += s[2]; return v; };
    for (const [a, b, k, name] of [[1, 2, 0, 'x'], [0, 2, 1, 'y'], [0, 1, 2, 'z']]) for (const s of sides) {
      const n = [0, 0, 0]; n[k] = s; if (!omit.includes(name) && !omit.includes((s > 0 ? '+' : '-') + name)) { const A = d[a] - e, B = d[b] - e, K = s * d[k]; put([P(a, b, k, [-A, -B, K]), P(a, b, k, [A, -B, K]), P(a, b, k, [A, B, K]), P(a, b, k, [-A, B, K])], n, color, mode); }
      if (e) for (const t of sides) { const A = s * d[a], B = t * d[b], K = d[k] - e, m = [0, 0, 0]; m[a] = s * .7071; m[b] = t * .7071; put([P(a, b, k, [A - s * e, B, -K]), P(a, b, k, [A - s * e, B, K]), P(a, b, k, [A, B - t * e, K]), P(a, b, k, [A, B - t * e, -K])], m, color, mode); }
    }
    if (e) for (const s of sides) for (const t of sides) for (const u of sides) { const v = [x + s * d[0], y + t * d[1], z + u * d[2]]; put([[v[0] - s * e, v[1] - t * e, v[2]], [v[0] - s * e, v[1], v[2] - u * e], [v[0], v[1] - t * e, v[2] - u * e]], [s * .577, t * .577, u * .577], color, mode); }
  }
  // 沿軸心轉一圈的零件：pts 是 [離軸心多遠, 沿軸多遠]，由裡到外
  function lathe(o, axis, pts, N, color, mode = PAINT) {
    const w = unit(axis), u = unit(cross(abs(w[1]) > .9 ? [0, 0, 1] : [0, 1, 0], w)), v = cross(w, u), at = (i, [r, t]) => { const a = TAU * i / N; return add(add(add(o, w, t), u, r * cos(a)), v, r * sin(a)); }, C = i => typeof color === 'function' ? color(i) : color;
    for (let j = 1; j < pts.length; j++) { const [r0, t0] = pts[j - 1], [r1, t1] = pts[j], l = hypot(r1 - r0, t1 - t0) || 1, nr = (t0 - t1) / l * -1, nw = (r0 - r1) / l; // 往外往前
      for (let i = 0; i < N; i++) { const n = k => { const a = TAU * k / N; return unit(add(add(w.map(e => e * nw), u, nr * cos(a)), v, nr * sin(a))); }; if (r0 < 1e-4) put([at(i, pts[j]), at(i + 1, pts[j]), at(i, pts[j - 1])], [n(i), n(i + 1), w.map(e => e * Math.sign(nw || 1))], C(j), mode); else if (r1 < 1e-4) put([at(i, pts[j - 1]), at(i + 1, pts[j - 1]), at(i, pts[j])], [n(i), n(i + 1), w.map(e => e * Math.sign(nw || 1))], C(j), mode); else put([at(i, pts[j - 1]), at(i + 1, pts[j - 1]), at(i + 1, pts[j]), at(i, pts[j])], [n(i), n(i + 1), n(i + 1), n(i)], C(j), mode); } }
  }
  // 圓管：沿折線走，bend 是轉彎半徑
  function tube(path, r, color, mode = IRON, N = 6, bend = 0) {
    if (bend) { const out = [path[0]]; for (let i = 1; i < path.length - 1; i++) { const a = unit(sub(path[i - 1], path[i])), b = unit(sub(path[i + 1], path[i])), d = min(bend, hypot(...sub(path[i - 1], path[i])) / 2, hypot(...sub(path[i + 1], path[i])) / 2); for (const t of [0, .5, 1]) { const p = add(path[i], a, d * (1 - t) ** 2), q = add(p, b, d * t * t); out.push(q); } } out.push(path.at(-1)); path = out; }
    light = true; let u = null; const rings = path.map((p, i) => { const d = unit(sub(path[min(i + 1, path.length - 1)], path[max(i - 1, 0)])); u = unit(u ? sub(u, d.map(e => e * dot(u, d))) : cross(abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0], d)); const v = cross(d, u); return Array.from({ length: N }, (_, k) => { const n = add(u.map(e => e * cos(TAU * k / N)), v, sin(TAU * k / N)); return [add(p, n, r), n]; }); });
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < N; k++) { const [a, b, c, d] = [rings[i - 1][k], rings[i - 1][(k + 1) % N], rings[i][(k + 1) % N], rings[i][k]]; put([a[0], b[0], c[0], d[0]], [a[1], b[1], c[1], d[1]], color, mode); }
    light = false;
  }
  // 圓角長方形的一圈點
  const rr = (w, h, r, n) => { const out = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, .25], [-1, -1, .5], [1, -1, .75]]) for (let i = 0; i <= n; i++) { const a = TAU * (a0 + .25 * i / n); out.push([sx * (w / 2 - r) + r * cos(a), sy * (h / 2 - r) + r * sin(a)]); } return out; };
  // 一扇窗：牆上的洞是方的，四角補回圓角，外面一圈膠條，裡面是玻璃。o 是窗中心，u 是牆面上的橫向，n 朝外
  function pane(o, u, n, w, h, r, wall, { gum = GUM, wide = .024, round = 4, up = [0, 1, 0] } = {}) {
    const at = (p, t) => add(add(add(o, u, p[0]), up, p[1]), n, t), A = rr(w, h, r, round), M = rr(w - wide * .7, h - wide * .7, r - wide * .35, round), B = rr(w - wide * 2, h - wide * 2, max(.012, r - wide), round), K = A.length;
    for (let i = 0; i < K; i++) { const j = (i + 1) % K, c = (i / (round + 1) | 0), corner = [[1, 1], [-1, 1], [-1, -1], [1, -1]][c]; if (i % (round + 1) < round) put([at([corner[0] * w / 2, corner[1] * h / 2], 0), at(A[i], 0), at(A[j], 0)], n, wall);
      const rad = p => { const a = add(u.map(e => e * p[0] / w), up, p[1] / h); return unit(a); }, ni = rad(A[i]), nj = rad(A[j]);
      put([at(A[i], 0), at(A[j], 0), at(M[j], .012), at(M[i], .012)], [unit(add(ni, n, .5)), unit(add(nj, n, .5)), n, n], gum, IRON); put([at(M[i], .012), at(M[j], .012), at(B[j], -.022), at(B[i], -.022)], [n, n, unit(add(n, nj, -.8)), unit(add(n, ni, -.8))], gum, IRON); }
    const a = w / 2 - wide * .8, b = h / 2 - wide * .8; put([at([-a, b], -.018), at([a, b], -.018), at([a, -b], -.018), at([-a, -b], -.018)], n, '#ffffff', 5, 'cab', [.16, .2, .5, .8]);
  }
  // 沖壓百葉：每片上緣貼著鋼板、下緣翹出來。tone(y, x) 給顏色。受光照鋼板的朝向算，層次交給縫裡的暗；不然低角度的太陽只照亮百葉，會像自己在發光
  function louvers(o, u, n, w, h, count, tone, { deep = .015, cuts = 1 } = {}) {
    const step = h / count, at = (x, y, t) => add(add(add(o, u, x), [0, 1, 0], y), n, t); light = true;
    for (let i = 0; i < count; i++) { const t = h / 2 - i * step - step * .1, b = t - step * .74; for (let k = 0; k < cuts; k++) { const l = -w / 2 + w * k / cuts, r = l + w / cuts, c = tone(o[1] + (t + b) / 2, (l + r) / 2); put([at(l, t, .001), at(r, t, .001), at(r, b, deep), at(l, b, deep)], n, c, SLAT); put([at(l, b, deep), at(r, b, deep), at(r, b - step * .22, .001), at(l, b - step * .22, .001)], n, c, SLAT); for (let v = 1; v < 5; v++) g.tags[g.tags.length - v * 4 + 2] = .1; } // 縫裡是暗的
      for (const s of sides) put([at(s * w / 2, t, .001), at(s * w / 2, b, deep), at(s * w / 2, b, .001)], u.map(e => e * s), tone(o[1] + (t + b) / 2, s * w / 2), SLAT); }
    light = false;
  }
  // 扶手：兩端彎進車身，沿 a→b，離牆 off
  const grab = (a, b, n, off = .055, r = .0135) => tube([a, add(a, n, off), add(b, n, off), b], r, SOOT, IRON, 6, .05);
  const seam = (p, q, n, wide = .009, color = GAP) => { const d = unit(sub(q, p)), k = cross(d, n).map(e => e * wide / 2), a = add(p, n, .003), b = add(q, n, .003); light = true; put([sub(a, k), add(a, k), add(b, k), sub(b, k)], n, color, SLAT); for (let v = 1; v < 5; v++) g.tags[g.tags.length - v * 4 + 2] = .3; light = false; };
  // 會亮的燈片：車燈那套要整格 0～1 的座標
  const lamp = (x, y, z, r, s) => { put([[x - r, y + r, z], [x + r, y + r, z], [x + r, y - r, z], [x - r, y - r, z]], [0, 0, s], '#ffffff', 7); g.tex.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1); };
  return { span: low ? 1.2 : .42, lamp, put, flat, box, lathe, tube, pane, louvers, grab, seam, add, unit, thin };
}

// ── 殼：機房與車鼻。平面是圓角長方形，頂上有弧度，白帶與 V 字是同一片鋼板分格上色 ──
function shell(k, a, b, V) { // a 是接駕駛室的那端，b 是露在外面的那端
  const s = Math.sign(b - a), out = [], n = Math.ceil(abs(b - a) / k.span), end = b - s * R;
  const push = (x, z, nx, nz) => out.push({ x, z, nx, nz });
  for (let i = 0; i <= n; i++) push(X, a + (end - a) * i / n, 1, 0);
  for (const t of [.25, .5, .75, 1]) { const q = t * PI / 2; push(X - R + R * cos(q), end + s * R * sin(q), cos(q), s * sin(q)); }
  const cols = 18; for (let i = 1; i < cols; i++) push((X - R) * (1 - 2 * i / cols), b, 0, s);
  for (const t of [1, .75, .5, .25]) { const q = t * PI / 2; push(-(X - R + R * cos(q)), end + s * R * sin(q), -cos(q), s * sin(q)); }
  for (let i = n; i >= 0; i--) push(-X, a + (end - a) * i / n, -1, 0);
  // 每一點由下往上：車身下緣、白帶下緣、白帶上緣、圓角起點、圓角
  const ring = o => { const f = abs(o.nz) > .9, lo = f ? V.lo(o.x) : BAND[0], hi = f ? V.hi(o.x) : BAND[1], m = (p, q, t) => p + (q - p) * t; return [[Y0, 0], [m(Y0, lo, .2), 0], [m(Y0, lo, .6), 0], [lo, 0], [hi, 0], [m(hi, EDGE, .55), 0], [EDGE, 0], [EDGE, 1 / 3], [EDGE, 2 / 3], [EDGE, 1]].map(([y, t]) => { const q = t * PI / 2, i = R * (1 - cos(q)), x = o.x - o.nx * i, z = o.z - o.nz * i; return { p: [x, lift(x, y) + R * sin(q), z], n: [o.nx * cos(q), sin(q), o.nz * cos(q)] }; }); };
  const rings = out.map(ring);
  for (let i = 1; i < rings.length; i++) for (let j = 1; j < rings[0].length; j++) { const [p, q, r, t] = [rings[i - 1][j - 1], rings[i][j - 1], rings[i][j], rings[i - 1][j]]; k.put([p.p, q.p, r.p, t.p], [p.n, q.n, r.n, t.n], j === 4 ? WHITE : RED); }
  // 頂板
  const xs = [-1, -.6, -.2, .2, .6, 1].map(t => t * (X - R)), top = x => lift(x, EDGE) + R, up = x => k.unit([.13 * x / (X - R) ** 2, 1, 0]);
  for (let i = 0; i < n; i++) for (let j = 1; j < xs.length; j++) { const z0 = a + (end - a) * i / n, z1 = a + (end - a) * (i + 1) / n, [l, r] = [xs[j - 1], xs[j]]; k.put([[l, top(l), z0], [r, top(r), z0], [r, top(r), z1], [l, top(l), z1]], [up(l), up(r), up(r), up(l)], RED); }
}
const roofY = x => lift(x, EDGE) + R; // 機房頂在 x 處的高度

// 圓頭燈：外面一圈厚白框，紅色燈筒，玻璃在裡面。lit 是會亮的燈，交給車燈那套畫
function headlamp(k, x, y, z, s, drum, N, lit) {
  const o = [x, y, z], ax = [0, 0, s];
  k.lathe(o, ax, [[.196, -.02], [.196, drum]], N, RED);
  k.lathe(o, ax, [[.196, drum], [.19, drum + .012], [.186, drum + .055], [.176, drum + .078], [.158, drum + .088], [.128, drum + .08], [.112, drum + .055]], N, i => i === 1 ? DEEP : WHITE);
  k.lathe(o, ax, [[.112, drum + .055], [.106, drum + .04]], N, SOOT, IRON);
  const d = z + s * (drum + .05); if (lit) k.lamp(x, y, d, .108, s); else k.lathe(o, ax, [[.108, drum + .045], [.075, drum + .058], [.04, drum + .064], [0, drum + .066]], N, '#cfd0c4', LENS);
}
function smallLamp(k, x, y, z, s, r, glass, rim, N) { k.lathe([x, y, z], [0, 0, s], [[r * .8, -.01], [r * .98, .03], [r * 1.12, .07], [r * 1.12, .085], [r * .97, .092]], N, rim, rim === RED ? PAINT : IRON); k.lathe([x, y, z], [0, 0, s], [[r * .97, .09], [r * .7, .108], [r * .35, .118], [0, .121]], N, glass, LENS); }

// 前後兩端共用：砂箱、端樑、連結器、排障架、軟管
function buffer(k, s, fine, low) {
  const z = s * 4.62, f = (v) => s * v;
  if (!fine) {
    k.box(0, .885, f(4.7), 2.1, .4, .12, COAL, IRON, .012); k.box(0, 1.098, f(4.735), 1.42, .03, .3, '#2a2f32', IRON);
    for (const e of sides) { // 兩角的砂箱，內側下緣斜切
      const P = [[1.08, 1.12], [.4, 1.12], [.4, .84], [.62, .56], [1.08, .56]].map(([x, y]) => [e * x, y]), a = f(4.63), b = f(4.92);
      for (let i = 0; i < 5; i++) { const p = P[i], q = P[(i + 1) % 5]; k.flat([[...p, a], [...q, a], [...q, b], [...p, b]], [(p[0] + q[0]) / 2 - e * .76, (p[1] + q[1]) / 2 - .86, 0], COAL, IRON); }
      for (const w of [a, b]) { const n = [0, 0, w === b ? s : -s]; k.put([P[0], P[1], P[2], P[3]].map(p => [...p, w]), n, COAL, IRON); k.put([P[0], P[3], P[4]].map(p => [...p, w]), n, COAL, IRON); }
      k.box(e * .74, 1.13, f(4.775), .72, .02, .32, '#2b3033', IRON);
      const leg = [[.6, 4.84], [.34, 4.86], [.13, 4.985]]; for (const [d, h] of [[.02, 1], [-.02, -1]]) for (let i = 1; i < 3; i++) k.flat([-.07, .07, .07, -.07].map((t, j) => { const [y, q] = leg[j < 2 ? i - 1 : i]; return [e * (.88 + t), y, f(q + d)]; }), [0, .2, s * h], SOOT, IRON); k.box(e * .95, .36, f(4.8), .02, .42, .14, SOOT, IRON);
    }
    k.box(0, .17, f(4.96), 1.84, .05, .06, SOOT, IRON); k.box(0, .3, f(4.86), 1.8, .04, .05, SOOT, IRON);
    for (let i = -3; i <= 3; i++) { const x = i * .27; k.flat([[x - .02, .3, f(4.84)], [x + .02, .3, f(4.84)], [x + .02, .15, f(4.985)], [x - .02, .15, f(4.985)]], [0, .5, s], '#2a2e30', IRON); }
    k.box(0, .62, f(4.74), .34, .26, .34, SOOT, IRON, .015); k.lathe([0, .62, f(4.9)], [0, 0, s], [[.06, 0], [.075, .1], [.13, .12], [.14, .15], [.13, .185], [.07, .2], [0, .17]], low ? 8 : 14, '#24282a', IRON); k.box(s * .075, .62, f(5.12), .07, .2, .12, '#2c3032', IRON, .015);
    return;
  }
  k.tube([[.42, .99, f(4.76)], [.44, .93, f(4.98)], [.36, .7, f(5.05)], [.12, .5, f(5.08)], [-.16, .5, f(5.08)], [-.38, .62, f(5.02)], [-.42, .82, f(4.86)]].map(p => [p[0] * s, p[1], p[2]]), .026, '#1a1c1d', IRON, low ? 5 : 8, .1);
  k.lathe([.42 * s, .985, f(4.8)], [0, -.5, s], [[.03, 0], [.034, .05], [.024, .09]], 8, RED, PAINT);
  if (!low) { for (let i = 0; i < 9; i++) for (const e of sides) { const y = .98 - i * .052; k.box(e * .5, y, f(4.96), i % 2 ? .03 : .012, .05, i % 2 ? .012 : .03, '#3a3632', IRON); } // 鏈條
    for (const e of sides) { k.lathe([e * .24, .86, f(4.76)], [0, 0, s], [[.075, 0], [.075, .03], [0, .034]], 12, '#23272a', IRON); for (const [x, y] of [[.46, 1.05], [1.02, 1.05], [1.02, .63], [.7, .63]]) k.lathe([e * x, y, f(4.92)], [0, 0, s], [[.016, 0], [.014, .012], [0, .014]], 6, '#33383b', IRON); } }
  for (const e of sides) k.put([[e * .74 - .1, .93, f(4.924)], [e * .74 + .1, .93, f(4.924)], [e * .74 + .1, .83, f(4.924)], [e * .74 - .1, .83, f(4.924)]].map((p, i, a) => s > 0 ? p : a[[1, 0, 3, 2][i]]), [0, 0, s], '#ffffff', IRON, 'face', DECAL.sand);
}

// ── 車頭貼圖：號牌、砂箱字樣、網箱、風扇，畫在車頭正面那一格（這款車沒有整片的車頭貼圖） ──
const px = (x, y, w, h) => [x / 458, y / 528, (x + w) / 458, (y + h) / 528], DECAL = { plate: px(10, 10, 210, 72), side: px(236, 10, 210, 72), sand: px(10, 94, 120, 60), mesh: px(10, 166, 196, 352), fan: px(226, 100, 220, 220), keep: px(236, 342, 50, 174) };
function decals(c, p, dest, { rect, text, circle }) {
  rect(0, 0, 458, 528, 0, '#14181a');
  for (const [x, w] of [[10, 6], [236, 4]]) { rect(x - 6, 4, 222, 84, 0, '#0e1011'); rect(x + w, 10 + w, 210 - 2 * w, 72 - 2 * w, 2, '#eceae2'); text(p.no, x + 105, 48, 52, '#101314', 178, 700); }
  rect(4, 90, 132, 68, 0, '#1c2023'); text('砂箱', 70, 125, 40, '#c9c9c2', 104, 500);
  rect(230, 336, 62, 186, 0, '#e9e7e0'); [...'危險請勿攀附'].forEach((t, i) => text(t, 261, 358 + i * 28.4, 27, '#b3161c', 40, 700));
  // 菱形網：底是暗的，網線紅色，白帶經過的地方是白的
  rect(4, 160, 208, 364, 0, '#1b0809'); c.save(); c.beginPath(); c.rect(4, 160, 208, 364); c.clip(); c.lineWidth = 2.6;
  for (const [a, b, col] of [[160, 524, RED], [232, 308, WHITE]]) { c.save(); c.beginPath(); c.rect(4, a, 208, b - a); c.clip(); c.strokeStyle = col; c.beginPath(); for (let i = -40; i < 40; i++) for (const d of sides) { c.moveTo(4 + i * 11, 160); c.lineTo(4 + i * 11 + d * 190, 524); } c.stroke(); c.restore(); } c.restore();
  // 散熱風扇
  rect(220, 94, 232, 232, 0, '#7f1015'); circle(336, 210, 108, '#0d0f10'); c.save(); c.translate(336, 210); c.fillStyle = '#23282a'; for (let i = 0; i < 6; i++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(12, -8); c.quadraticCurveTo(60, -44, 98, -26); c.lineTo(100, 10); c.quadraticCurveTo(60, -8, 14, 10); c.fill(); }
  c.strokeStyle = '#5b1216'; c.lineWidth = 3; for (const r of [26, 46, 66, 86, 106]) { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); } for (let i = 0; i < 4; i++) { c.rotate(PI / 4); c.fillStyle = '#5b1216'; c.fillRect(-106, -2, 212, 4); } c.restore(); circle(336, 210, 15, '#5b1216');
}
// 號牌：黑底板上貼字
function plate(k, o, u, n, w, h, tile) { const at = (x, y, t) => k.add(k.add(k.add(o, u, x), [0, 1, 0], y), n, t), a = w / 2, b = h / 2; for (const [p, q, m] of [[[-a, b], [a, b], [0, 1, 0]], [[-a, -b], [a, -b], [0, -1, 0]], [[-a, -b], [-a, b], u.map(e => -e)], [[a, -b], [a, b], u]]) k.put([at(...p, 0), at(...q, 0), at(...q, .014), at(...p, .014)], m, SOOT, IRON); k.put([at(-a, b, .014), at(a, b, .014), at(a, -b, .014), at(-a, -b, .014)], n, '#ffffff', PAINT, 'face', tile); }

// ── 整節機車 ──
export function build(g, c, fine, low) {
  const from = g.p.length / 3, k = tools(g, low), N = low ? 10 : 20, W = CAB.w / 2, back = CAB.z - CAB.d / 2, front = CAB.z + CAB.d / 2, bandAt = y => y > BAND[0] && y < BAND[1] ? WHITE : RED, noseAt = (y, x) => y > FRONT.lo(x) && y < FRONT.hi(x) ? WHITE : RED;
  if (!fine) {
    shell(k, front, NOSE, FRONT); shell(k, back, TAIL, REAR);
    cabin(k, W, back, front);
    // 底盤：上下兩道翼板夾著凹進去的腹板
    k.box(0, 1.105, 0, 2.18, .05, 9.44, COAL, IRON, .008); for (const s of sides) { k.box(s * 1.045, .83, 0, .07, .06, 9.4, COAL, IRON); k.box(s * .88, .955, 0, .04, .25, 9.4, SOOT, IRON, 0, 'y'); for (const z of [4.45, 3.42, 2.74, 1.3, .1, -1.1, -2.2, -3.1, -3.8, -4.45]) k.box(s * .995, .967, z, .155, .226, .05, COAL, IRON, 0, 'y'); }
    k.box(0, .8, 0, 1.5, .24, 9.3, SOOT, IRON); k.box(0, .58, .1, 1.05, .5, 3.1, SOOT, IRON, .03);
    // 風缸：左邊一支短的，右邊一支長的；左後是器材箱與排氣管
    const tank = (x, y, z, r, l) => k.lathe([x, y, z - l / 2], [0, 0, 1], [[0, 0], [r * .6, .02], [r * .9, .06], [r, .13], [r, l - .13], [r * .9, l - .06], [r * .6, l - .02], [0, l]], N, '#24282a', IRON);
    tank(.86, .57, 1.0, .19, .76); tank(-.84, .56, .2, .235, 2.36); k.box(.84, .56, -1.5, .4, .42, .8, '#22272a', IRON, .015); k.box(-.84, .6, -1.62, .36, .34, .6, '#22272a', IRON, .015);
    k.lathe([.95, .74, -.3], [.35, -1, 0], [[.055, 0], [.055, .3], [.045, .3], [.04, .1]], 10, '#3a332d', IRON);
    // 兩側吊掛的踏階
    for (const s of sides) for (const z of [3.08, -3.45]) { for (const e of sides) k.box(s * 1.05, .69, z + e * .2, .09, .82, .028, COAL, IRON); for (const y of [.3, .58]) k.box(s * 1.0, y, z, .2, .028, .4, '#2c3134', IRON); }
    for (const s of sides) buffer(k, s, false, low);
    // 前端：頭燈、黃霧燈，紅尾燈只有一顆，在車的右側；號牌
    for (const s of sides) { headlamp(k, s * .87, 2.235, NOSE, 1, .045, N, true); headlamp(k, s * .87, 2.235, TAIL, -1, .1, N, false); smallLamp(k, s * .86, 1.68, NOSE, 1, .078, '#b99a14', SOOT, low ? 8 : 14); }
    smallLamp(k, -.84, 1.4, NOSE, 1, .098, '#a01216', RED, low ? 8 : 16); smallLamp(k, .84, 1.4, TAIL, -1, .098, '#a01216', RED, low ? 8 : 16); smallLamp(k, -.84, 1.62, TAIL, -1, .078, '#b99a14', SOOT, low ? 8 : 14);
    plate(k, [0, 2.24, NOSE], [1, 0, 0], [0, 0, 1], .47, .16, DECAL.plate);
    // 尾端散熱口：突出的外框，一片片橫葉，V 字漆在橫葉上
    grille(k, low); plate(k, [0, 2.345, TAIL - .05], [-1, 0, 0], [0, 0, -1], .47, .15, DECAL.plate);
    // 機房側面靠尾端的散熱口
    for (const s of sides) sideGrille(k, s, bandAt);
    // 車頂：兩個蘑菇形排氣帽、散熱風扇座、檢修蓋
    for (const [x, z] of [[.3, -.78], [-.3, -1.06]]) k.lathe([x, roofY(x) - .01, z], [0, 1, 0], [[.12, 0], [.12, .1], [.27, .11], [.285, .135], [.25, .175], [.14, .21], [0, .22]], N, i => i < 3 ? DEEP : RED);
    const y = roofY(.45); k.box(0, y + .045, -3.2, 1.06, .09, 1.06, RED, PAINT, .015); k.lathe([0, y + .09, -3.2], [0, 1, 0], [[.5, 0], [.5, .05], [.46, .05], [.44, .02]], low ? 12 : 28, RED); k.put([[-.45, y + .112, -3.65], [.45, y + .112, -3.65], [.45, y + .112, -2.75], [-.45, y + .112, -2.75]], [0, 1, 0], '#ffffff', PAINT, 'face', DECAL.fan);
    k.box(0, roofY(.4) + .018, -1.95, 1.0, .036, .95, RED, PAINT, .01); k.box(0, roofY(.4) + .018, .35, 1.1, .036, 1.2, RED, PAINT, .01);
    // 駕駛室後面的冷氣箱：紅框、兩側黑網；旁邊一支朝後的喇叭
    k.box(-.14, 2.72, 1.03, .27, .52, .58, RED, PAINT, .012); k.box(-.14, 2.45, 1.03, .3, .05, .62, SOOT, IRON); for (const e of sides) k.put([[-.14 + e * .139, 2.93, .8], [-.14 + e * .139, 2.93, 1.28], [-.14 + e * .139, 2.5, 1.28], [-.14 + e * .139, 2.5, .8]], [e, 0, 0], '#1b1413', IRON);
    k.lathe([.14, 2.86, back - .01], [0, .04, -1], [[.02, 0], [.028, .12], [.05, .22], [.088, .29], [.08, .288], [.03, .2]], low ? 8 : 16, '#7c3327', IRON);
    // 車頭左側燈下的直式警語
    k.put([[.874, 1.59, NOSE + .004], [.966, 1.59, NOSE + .004], [.966, 1.27, NOSE + .004], [.874, 1.27, NOSE + .004]], [0, 0, 1], '#ffffff', PAINT, 'face', DECAL.keep);
    // 右側車鼻突出的網箱、左側兩扇百葉門的門框
    k.box(-X - .02, 1.69, 4.02, .05, .98, .84, RED, PAINT, .012, '+x'); const m = -X - .0475; k.put([[m, 2.12, 3.72], [m, 2.12, 4.32], [m, 1.26, 4.32], [m, 1.26, 3.72]], [-1, 0, 0], '#ffffff', PAINT, 'face', DECAL.mesh);
    return finish(g, c, from, k.thin, false);
  }
  const L = (s, z, y0, y1, w, n) => k.louvers([s * X, (y0 + y1) / 2, z], [0, 0, 1], [s, 0, 0], w, y1 - y0, n, bandAt);
  for (const s of sides) {
    if (!low) {
      // 機房側面的百葉與檢修門
      for (const z of [.2, -.22]) L(s, z, 1.22, 2.22, .21, 18); for (const z of [-.74, -1.15, -1.655, -2.055, -2.525, -2.93, -3.455]) L(s, z, 1.86, 2.22, .21, 7);
      for (const z of [.44, -.01, -.48, -.945, -1.4, -1.855, -2.29, -2.73, -3.17, -3.74]) k.seam([s * X, 1.16, z], [s * X, 2.28, z], [s, 0, 0]); for (const y of [1.16, 2.28]) k.seam([s * X, y, .44], [s * X, y, -3.74], [s, 0, 0], .007);
      for (const z of [.44, -.48, -1.4, -2.29, -3.17]) for (const y of [1.42, 2.08]) { k.box(s * (X + .008), y, z, .016, .06, .05, RED, PAINT); }
      for (const z of [-.25, -1.17, -2.05, -2.95]) k.tube([[s * X, 1.42, z], [s * (X + .03), 1.42, z], [s * (X + .03), 1.56, z], [s * X, 1.56, z]], .006, DEEP, PAINT, 5, .012);
      // 駕駛室下緣的小百葉、踢腳檢修板
      for (const z of [1.62, 1.98]) k.louvers([s * W, 1.29, z], [0, 0, 1], [s, 0, 0], .28, .13, 4, () => RED); k.louvers([s * X, 1.33, 1.08], [0, 0, 1], [s, 0, 0], .28, .17, 4, () => RED);
      if (s > 0) for (const z of [4.28, 3.815]) { L(1, z, 1.31, 2.19, .37, 16); for (const e of sides) k.seam([X, 1.24, z + e * .225], [X, 2.26, z + e * .225], [1, 0, 0]); }
      else for (const z of [3.64, 4.4]) for (const y of [1.28, 1.6, 1.92, 2.12]) k.lathe([-X - .046, y, z], [-1, 0, 0], [[.011, 0], [0, .008]], 6, DEEP);
    }
    // 扶手：機房尾端兩支、門的前後各一支、四個角、車頂邊緣一長條
    for (const z of [-3.2, -3.68]) k.grab([s * X, 1.3, z], [s * X, 2.2, z], [s, 0, 0], .06); for (const z of [2.73, 3.43]) k.grab([s * W, 1.2, z], [s * W, 2.86, z], [s, 0, 0], .05);
    for (const e of sides) k.grab([s * X, 1.26, e > 0 ? 4.5 : TAIL + .1], [s * X, 2.08, e > 0 ? 4.5 : TAIL + .1], [s, 0, 0], .06, .015);
    k.tube([[s * .93, 2.37, 1.2], [s * .93, 2.46, 1.14], [s * .93, 2.46, -4.2], [s * .93, 2.36, -4.32]], .014, SOOT, IRON, 6, .05); for (let z = .4; z > -4; z -= .9) k.tube([[s * .93, 2.36, z], [s * .93, 2.46, z]], .009, SOOT, IRON, 4);
    // 吊耳
    for (const z of [4.42, 3.62, 1.0, -2.45, -4.4]) k.tube([[s * .8 - .045, roofY(.8) - .01, z], [s * .8 - .045, roofY(.8) + .07, z], [s * .8 + .045, roofY(.8) + .07, z], [s * .8 + .045, roofY(.8) - .01, z]], .011, RED, PAINT, 5, .04);
    // 底盤側面的管線
    for (const [y, x, r] of [[1.03, .96, .022], [.95, .985, .014], [.9, .95, .018]]) k.tube([[s * x, y, 4.3], [s * x, y, s > 0 ? -4.3 : -4.3]], r, y > 1 ? '#2b3033' : '#33383a', IRON, low ? 4 : 6);
    door(k, s, W, low);
    // 前窗的雨刷由上往下掛
    k.tube([[s * .56, 2.965, front + .03], [s * .56, 2.95, front + .06], [s * .42, 2.62, front + .045]], .007, SOOT, IRON, 4); k.tube([[s * .48, 2.8, front + .028], [s * .38, 2.52, front + .028]], .008, '#3c4144', IRON, 4);
  }
  if (!low) {
    // 車鼻正面兩扇門：門縫、上下百葉、把手與鉸鏈
    const z = NOSE, n = [0, 0, 1], u = [1, 0, 0]; k.seam([0, 1.16, z], [0, 2.15, z], n, .011); for (const s of sides) { k.seam([s * .64, 1.16, z], [s * .64, 2.36, z], n); k.seam([0, 1.16, z], [s * .64, 1.16, z], n, .008);
      k.louvers([s * .255, 1.99, z], u, n, .25, .28, 8, y => RED); k.louvers([s * .165, 1.4, z], u, n, .23, .34, 9, (y, x) => noseAt(y, s * .165 + x), { cuts: 5 }); k.louvers([s * .425, 1.4, z], u, n, .23, .34, 9, (y, x) => noseAt(y, s * .425 + x), { cuts: 3 });
      for (const y of [1.36, 2.1]) k.box(s * .655, y, z + .01, .05, .07, .02, RED, PAINT); }
    k.tube([[.04, 1.72, z], [.04, 1.72, z + .035], [.04, 1.86, z + .035], [.04, 1.86, z]], .008, SOOT, IRON, 5, .015); k.box(-.03, 1.9, z + .012, .03, .05, .024, DEEP, PAINT);
    // 尾端外框的螺絲
    for (const s of sides) for (let i = 0; i < 9; i++) k.lathe([s * .612, 1.24 + i * .118, TAIL - .05], [0, 0, -1], [[.012, 0], [0, .009]], 6, DEEP);
  }
  // 車鼻頂的黑色橫桿、尾端頂的橫桿、喇叭
  k.tube([[-.66, roofY(.66) - .01, 4.36], [-.66, 2.5, 4.36], [-.3, 2.54, 4.36], [.3, 2.54, 4.36], [.66, 2.5, 4.36], [.66, roofY(.66) - .01, 4.36]], .015, SOOT, IRON, 6, .05); k.tube([[-.6, roofY(.6) - .01, -4.36], [-.6, 2.51, -4.36], [.6, 2.51, -4.36], [.6, roofY(.6) - .01, -4.36]], .015, SOOT, IRON, 6, .06);
  k.box(0, 2.7, front + .014, .15, .38, .028, SOOT, IRON, .006); k.tube([[0, 2.95, front - .02], [0, 2.99, front + .1]], .03, '#4a4f50', IRON, 8); k.lathe([0, 2.985, front + .06], [0, .04, 1], [[.02, 0], [.028, .12], [.05, .22], [.088, .29], [.08, .288], [.03, .2]], low ? 8 : 16, '#6d706c', IRON);
  for (const s of sides) buffer(k, s, true, low);
  finish(g, c, from, k.thin, true);
}
// 尾端散熱口
function grille(k, low) {
  const z = TAIL, x = .585, y0 = 1.18, y1 = 2.24, D = .05, n = 12, step = (y1 - y0) / n;
  for (const s of sides) k.box(s * .612, (y0 + y1) / 2 - .03, z - D / 2, .054, y1 - y0 + .02, D, RED, PAINT, .008); k.box(0, y1 + .055, z - D / 2, 1.278, .15, D, RED, PAINT, .008, '-y'); k.box(0, y0 - .02, z - D / 2, 1.17, .04, D, RED, PAINT);
  k.put([[-x, y0, z - .004], [x, y0, z - .004], [x, y1, z - .004], [-x, y1, z - .004]], [0, 0, -1], GAP, IRON);
  for (let i = 0; i < n; i++) { const t = y1 - i * step - .006, b = t - step * .66, zt = z - .014, zb = z - .043;
    // 每片橫葉依白帶的斜邊分成紅白幾段，上下緣各自算交點，斜邊才是直的
    const A = REAR.span(t), B = REAR.span(b), at = (e, v) => min(x, max(0, e ? e[v] : v ? 0 : 0)), a0 = A ? at(A, 0) : B ? at(B, 0) : 0, b0 = B ? at(B, 0) : A ? at(A, 0) : 0, a1 = A ? at(A, 1) : B && t >= BAND[1] ? x : 0, b1 = B ? at(B, 1) : 0, none = !A && !B;
    for (const s of sides) for (const [p, q, r, w, col] of none ? [[0, 0, x, x, RED]] : [[0, 0, a0, b0, RED], [a0, b0, max(a0, a1), max(b0, b1), WHITE], [max(a0, a1), max(b0, b1), x, x, RED]]) if (r - p > .002 || w - q > .002) k.put([[s * p, t, zt], [s * r, t, zt], [s * w, b, zb], [s * q, b, zb]], [0, 0, -1], col, SLAT);
    k.put([[-x, b, zb], [x, b, zb], [x, b - .006, zt + .008], [-x, b - .006, zt + .008]], [0, -1, 0], GAP, IRON); }
}
function sideGrille(k, s, tone) {
  const z = -4.17, w = .5, y0 = 1.2, y1 = 2.24, D = .045, n = 12, x = s * X, step = (y1 - y0) / n;
  for (const e of sides) k.box(x + s * D / 2, (y0 + y1) / 2, z + e * (w / 2 - .02), D, y1 - y0 + .06, .04, RED, PAINT, .007); for (const y of [y0 - .015, y1 + .015]) k.box(x + s * D / 2, y, z, D, .03, w - .08, RED, PAINT);
  const a = w / 2 - .04; k.put([[x + s * .004, y0, z - a], [x + s * .004, y0, z + a], [x + s * .004, y1, z + a], [x + s * .004, y1, z - a]], [s, 0, 0], GAP, IRON);
  for (let i = 0; i < n; i++) { const t = y1 - i * step - .008, b = t - step * .66, xt = x + s * .01, xb = x + s * .036; k.put([[xt, t, z - a], [xt, t, z + a], [xb, b, z + a], [xb, b, z - a]], [s, 0, 0], tone((t + b) / 2), SLAT); k.put([[xb, b, z - a], [xb, b, z + a], [xt, b - .004, z + a], [xt, b - .004, z - a]], [0, -1, 0], GAP, IRON); }
}
// 駕駛室：牆照窗戶的位置留洞，車頂是五折的弧形，前後出簷
function cabin(k, W, back, front) {
  const ROOF = [[1.15, 2.86], [.98, 2.955], [.6, 3.045], [.25, 3.085], [0, 3.09]], under = x => { x = abs(x); for (let i = 1; i < ROOF.length; i++) if (x >= ROOF[i][0]) { const [a, y] = ROOF[i - 1], [b, u] = ROOF[i]; return u + (y - u) * (x - b) / (a - b) - .045; } return 3.045; };
  const wall = (at, n, xs, ys, open, tone, top) => { for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) { const a = xs[i - 1], b = xs[i], lo = ys[j - 1], hi = ys[j]; if (open.some(([c, w, y, h]) => (a + b) / 2 > c - w / 2 && (a + b) / 2 < c + w / 2 && (lo + hi) / 2 > y - h / 2 && (lo + hi) / 2 < y + h / 2)) continue; const last = j === ys.length - 1; k.put([at(a, lo), at(b, lo), at(b, last && top ? top(b) : hi), at(a, last && top ? top(a) : hi)], n, tone((lo + hi) / 2)); } };
  const cut = (list, more) => [...new Set([...list, ...more].map(v => Math.round(v * 1e4) / 1e4))].sort((a, b) => a - b), tone = y => y > BAND[0] && y < BAND[1] ? WHITE : RED;
  const S = CAB.sides.map(([z, w]) => [z, w, CAB.side[2], CAB.side[3]]), zs = cut([back, front, 2.72], S.flatMap(([z, w]) => [z - w / 2, z + w / 2])), ys = cut([Y0, 1.3, 1.55, ...BAND, 2.9], [CAB.side[2] - CAB.side[3] / 2, CAB.side[2] + CAB.side[3] / 2]);
  for (const s of sides) { wall((z, y) => [s * W, y, z], [s, 0, 0], zs, ys, S, tone);
    k.pane([s * W, CAB.side[2], 3.085], [0, 0, 1], [s, 0, 0], .47, .7, .075, RED);
    // 後面的拉窗：鋁框、三扇窗扇、窗台
    const [z, w] = CAB.sides[0], y = CAB.side[2], h = CAB.side[3]; k.pane([s * W, y, z], [0, 0, 1], [s, 0, 0], w, h, .016, RED, { gum: ALU, wide: .034, round: 1 }); for (const e of sides) k.box(s * (W - .004), y, z + e * w / 6, .02, h - .05, .036, ALU, 1); k.box(s * (W + .022), y - h / 2 - .018, z, .05, .03, w + .1, RED, PAINT, .006); }
  // 駕駛室比車身寬 1 公分，前後的窄邊封起來
  for (const [z, n] of [[front, 1], [back, -1]]) for (const s of sides) for (const [lo, hi, col] of [[Y0, BAND[0], RED], [...BAND, WHITE], [BAND[1], EDGE, RED]]) k.put([[s * (X - .01), lo, z], [s * W, lo, z], [s * W, hi, z], [s * (X - .01), hi, z]], [s, 0, 0], col, SLAT);
  const X0 = CAB.y - CAB.h / 2, X1 = CAB.y + CAB.h / 2;
  for (const [z, n, holes] of [[front, 1, CAB.ends], [back, -1, CAB.rear]]) { const H = holes.map(([x, w]) => [x, w, CAB.y, CAB.h]); wall((x, y) => [x, y, z], [0, 0, n], cut([-W, W, 0, -.95, .95, -.6, .6, -.25, .25], H.flatMap(([x, w]) => [x - w / 2, x + w / 2])), [EDGE, X0, X1, 3], H, () => RED, under); for (const [x, w] of holes) k.pane([x, CAB.y, z], [n, 0, 0], [0, 0, n], w, CAB.h, .07, RED); }
  // 車頂
  const a = back - .2, b = front + .22, T = .045, N = i => { const [x0, y0] = ROOF[i - 1], [x1, y1] = ROOF[i], l = hypot(x0 - x1, y1 - y0); return [(y1 - y0) / l, (x0 - x1) / l]; }, zz = [a, a + .2, (a + b) / 2, b - .22, b];
  for (const s of sides) { for (let i = 1; i < ROOF.length; i++) { const [x0, y0] = ROOF[i - 1], [x1, y1] = ROOF[i], n = N(i); for (let j = 1; j < zz.length; j++) { k.put([[s * x0, y0, zz[j - 1]], [s * x0, y0, zz[j]], [s * x1, y1, zz[j]], [s * x1, y1, zz[j - 1]]], [s * n[0], n[1], 0], RED); k.put([[s * x0, y0 - T, zz[j - 1]], [s * x0, y0 - T, zz[j]], [s * x1, y1 - T, zz[j]], [s * x1, y1 - T, zz[j - 1]]], [-s * n[0], -n[1], 0], DEEP); } for (const [z, e] of [[a, -1], [b, 1]]) k.put([[s * x0, y0, z], [s * x1, y1, z], [s * x1, y1 - T, z], [s * x0, y0 - T, z]], [0, 0, e], RED); }
    const [x, y] = ROOF[0]; for (let j = 1; j < zz.length; j++) k.put([[s * x, y, zz[j - 1]], [s * x, y, zz[j]], [s * x, y - T, zz[j]], [s * x, y - T, zz[j - 1]]], [s, 0, 0], RED); k.box(s * (x + .012), y - T - .008, (a + b) / 2, .024, .02, b - a, DEEP, PAINT); } // 雨溝
  k.box(0, 3.105, CAB.z - .1, .9, .04, .7, RED, PAINT, .01);
}
// 駕駛室側面：門縫、門把、鉸鏈、號牌
function door(k, s, W, low) {
  const n = [s, 0, 0], a = 2.79, b = 3.38; for (const z of [a, b]) k.seam([s * W, 1.17, z], [s * W, 2.86, z], n, .012); for (const y of [1.17, 2.86]) k.seam([s * W, y, a], [s * W, y, b], n, .012);
  if (!low) { k.box(s * (W + .012), 1.72, 2.84, .024, .05, .05, '#8b7a4a', IRON, .006); k.tube([[s * W, 1.72, 2.84], [s * (W + .04), 1.72, 2.84], [s * (W + .04), 1.7, 2.94]], .009, '#a39a7c', IRON, 6, .015); for (const y of [1.35, 2.0, 2.75]) k.box(s * (W + .009), y, b + .012, .018, .08, .03, RED, PAINT); }
  plate(k, [s * W, 1.87, 2.19], [0, 0, -s], n, .44, .15, DECAL.side);
}

// ── 角落的暗：鋼板交界、簷下、百葉縫、燈座旁邊。把零件填進小方格，從每個頂點往外看有多少被擋住 ──
const CELL = .07, grids = new WeakMap(), DIRS = Array.from({ length: 14 }, (_, i) => { const z = Math.sqrt(1 - (i + .5) / 14 * .96), r = Math.sqrt(1 - z * z), a = i * 2.39996; return [r * cos(a), r * sin(a), z]; });
export function finish(g, c, from, thin, fine, [wide, high, long] = [1.4, 3.5, 5.6]) { // 半寬、高、半長
  const NX = Math.round(wide * 2 / CELL), NY = Math.round(high / CELL), NZ = Math.round(long * 2 / CELL), grid = fine && grids.get(c) || new Uint8Array(NX * NY * NZ), P = g.p, at = (x, y, z) => { const i = (x + wide) / CELL | 0, j = y / CELL | 0, l = (z + long) / CELL | 0; return i < 0 || j < 0 || l < 0 || i >= NX || j >= NY || l >= NZ ? -1 : (l * NY + j) * NX + i; };
  const f = g.faces; for (let t = 0; t < f.length; t += 3) { const a = f[t], b = f[t + 1], d = f[t + 2]; if (a < from || thin[a - from]) continue; const A = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], U = [0, 1, 2].map(e => P[b * 3 + e] - A[e]), V = [0, 1, 2].map(e => P[d * 3 + e] - A[e]), m = Math.ceil(max(hypot(...U), hypot(...V)) / .055) || 1; for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const o = at(A[0] + (U[0] * i + V[0] * j) / m, A[1] + (U[1] * i + V[1] * j) / m, A[2] + (U[2] * i + V[2] * j) / m); if (o >= 0) grid[o] = 1; } }
  grids.set(c, grid);
  for (let v = from; v < P.length / 3; v++) { if (g.tags[v * 4 + 2]) continue; // 有貼圖的不算
    const n = [g.n[v * 3], g.n[v * 3 + 1], g.n[v * 3 + 2]], h = abs(n[1]) > .9 ? [1, 0, 0] : [0, 1, 0]; let u = [h[1] * n[2] - h[2] * n[1], h[2] * n[0] - h[0] * n[2], h[0] * n[1] - h[1] * n[0]]; const l = hypot(...u) || 1; u = u.map(e => e / l); const w = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]; let shut = 0;
    for (const [a, b, d] of DIRS) { const e = [0, 1, 2].map(i => u[i] * a + w[i] * b + n[i] * d); for (let t = 1; t < 9; t++) { const r = .035 + t * .068, o = at(P[v * 3] + n[0] * .075 + e[0] * r, P[v * 3 + 1] + n[1] * .075 + e[1] * r, P[v * 3 + 2] + n[2] * .075 + e[2] * r); if (o >= 0 && grid[o]) { shut += 1 - t / 11; break; } } }
    g.tags[v * 4 + 2] = .49 * max(.3, 1 - 1.05 * shut / DIRS.length); }
}

// ── 質感：只有阿里山這款車的著色器才加上這幾段，別款車不受影響 ──
const lookIn = gap => swaps => [...swaps, // gap：遠看時縫隙混成的顏色
  ['bool hull90=mode==2||mode==9||mode==10,', 'bool coat39=mode==11||mode==14,hull90=mode==2||mode==9||mode==10||coat39,'],
  ['if(flag136.z>.5) pigment=pow(src.rgb,vec3(2.2));', `if(flag136.z>.5) pigment=pow(src.rgb,vec3(2.2));
 float shut39=flag136.x<.5&&flag136.z<.5?clamp(flag136.z/.49,0.,1.):1.,in39=1.-smoothstep(1.01,1.08,length(face136)),edge39=(1.-clamp(abs(dot(eye,n)),0.,1.))*in39, // 圓管的邊緣像素，法線會算到面外，長度超過 1：不給反光
  fres39=edge39*edge39*edge39*edge39*edge39,far39=mode==14?smoothstep(9.,26.,range):0.,
  calm39=(1.-smoothstep(.1,.45,length(fwidth(n))))*in39; // 細圓管只剩一兩個像素寬時收掉亮點，不然鏡頭一動就一閃一閃
 bool red39=coat39&&pigment.r>pigment.b*4.;
 if(mode==14){if(pigment.r<.03)pigment=mix(pigment,vec3(${gap}),.8*smoothstep(4.,13.,range));pigment*=.95;shut39=mix(shut39,1.,far39);}`],
  ['if(hull90)pigment=mix(pigment,vec3(.3,.265,.21),dust*(1.-.5*wet90));', 'if(hull90)pigment=mix(pigment,vec3(.3,.265,.21),dust*(1.-.5*wet90)*(coat39?.45:1.));'],
  ['vec3 result=pigment*light;', 'vec3 result=pigment*light*shut39;'],
  // 漆面的反光只在很斜的角度才強；天空的藍不留在紅漆上，朝天的面才不會變成粉紅色
  ['float f=mode==5?.022+.2*rim:', 'float f=coat39?(.03+.18*fres39)*shut39*shut39:mode==5?.022+.2*rim:'],
  ['if(mode==6)result+=pigment*(.36+.53*dark);', `if(mode==6)result+=pigment*(.36+.53*dark);
 if(mode==12){float grime=n90(at136.zy*vec2(5.,9.)+at136.x*7.);result*=.82+.36*grime;result+=(incident*(.018+.06*fres39)*(1.+1.6*wet90)+sunCol90*.035*glint)*shut39*calm39;}
 if(red39)result.b=min(result.b,result.g*1.08);
 if(mode==13){float up=clamp(ref.y*.5+.5,0.,1.);result=pigment*(light*.42+incident*.3*up)+incident*(.09+.7*fres39)+sunCol90*.5*glint;}`]
];
export const look = lookIn('.16,.012,.012'), look2 = lookIn('.02,.02,.023'); // 紅色的林鐵機車、其他顏色的機車

// ── 機車的轉向架：黑色鋼板側框、外置軸箱、螺旋彈簧、煞車拉桿。輪對沿用共用的那份，顏色改成鐵鏽黑 ──
export const GEAR = { z: [3.2, -3.2], R: .3395, axle: 1.33, rail: .762, make: frame39, tone(set) { const c = set.attributes.color; for (let i = 0; i < c.count; i++) { const v = (c.getX(i) + c.getY(i) + c.getZ(i)) / 3, k = v > .4 ? .17 : v > .1 ? .32 : .5; c.setXYZ(i, c.getX(i) * k * 1.06, c.getY(i) * k, c.getZ(i) * k * .92); } } };
function frame39(T, simple) {
  const g = { p: [], n: [], tex: [], faces: [], tags: [], col: [], face(a, b, c, d, tint, mode, map, n) { const o = this.p.length / 3, C = new T.Color(tint); for (const v of d ? [a, b, c, d] : [a, b, c]) { this.p.push(...v); this.n.push(...n); this.col.push(C.r, C.g, C.b); } this.faces.push(o, o + 1, o + 2); if (d) this.faces.push(o, o + 2, o + 3); } }, k = tools(g, simple), A = .665, R = .3395, x = .62, N = simple ? 8 : 14;
  for (const s of sides) {
    k.box(s * x, .66, 0, .07, .17, 2.3, '#23282a', IRON, .01); for (const e of sides) { // 側框兩端往下收成軸箱導框
      const z = e * A; k.box(s * x, .47, z + .17, .06, .3, .07, '#23282a', IRON); k.box(s * x, .47, z - .17, .06, .3, .07, '#23282a', IRON); k.box(s * (x + .01), R + .01, z, .15, .22, .25, '#2b3033', IRON, .015); k.lathe([s * (x + .08), R, z], [s, 0, 0], [[.095, 0], [.095, .03], [.075, .045], [0, .05]], N, '#3a4043', IRON);
      for (const d of [-.1, .1]) k.lathe([s * x, R + .11, z + d], [0, 1, 0], simple ? [[.036, 0], [.036, .16]] : Array.from({ length: 11 }, (_, i) => [i % 2 ? .042 : .031, i * .016]), simple ? 6 : 9, '#4d4239', IRON);
      k.box(s * .455, R + .02, z - e * .37, .09, .26, .05, '#3d342d', IRON, .01); k.tube([[s * .47, .76, z - e * .33], [s * .47, .3, z - e * .39]], .022, '#2a2e30', IRON, 6); } // 煞車閘瓦與吊桿
    k.tube([[s * (x + .05), .2, -A - .2], [s * (x + .05), .2, A + .2]], .018, '#3b4042', IRON, 6); for (const z of [-.42, .42]) k.box(s * (x + .05), .4, z, .03, .42, .06, '#2a2f31', IRON); k.box(s * (x + .02), .79, 0, .16, .1, .5, '#2b3033', IRON, .012);
  }
  for (const z of [-.3, .3]) k.box(0, .66, z, x * 2, .15, .14, '#1d2123', IRON); k.box(0, .52, 0, .5, .34, .8, '#1a1d1f', IRON, .02); for (const e of sides) k.box(0, .62, e * 1.12, x * 2, .1, .06, '#23282a', IRON);
  const b = new T.BufferGeometry(), idx = g.faces, get = (a, n) => { const o = new Float32Array(idx.length * n); for (const [i, v] of idx.entries()) for (let j = 0; j < n; j++) o[i * n + j] = a[v * n + j]; return new T.BufferAttribute(o, n); };
  b.setAttribute('position', get(g.p, 3)); b.setAttribute('normal', get(g.n, 3)); b.setAttribute('color', get(g.col, 3)); b.computeBoundingSphere(); return b;
}

// 客車的車門：跟車身同一套顏色，米白窗帶與兩道白線在門上接得起來
function leaf(c, p, name, { rect, frame, bolt }, grad, glass, w, h) {
  const at = y => h * (1 - (y - .84) / 1.886), belt = (y, t, col) => rect(4, at(y + t / 2), w - 8, t * h / 1.886, 0, col);
  rect(0, 0, w, h, 0, '#15181a'); rect(4, 4, w - 8, h - 8, 4, CAR.skin); belt(1.94, 1.09, CAR.band); belt(1.202, .121, CAR.band); belt(1.011, .043, CAR.band);
  frame(w * .2, 34, w * .6, 150, 26); rect(w * .2 - 5, 29, w * .6 + 10, 160, 30, null, 2, '#9a9688'); rect(w - 46, 212, 12, 46, 5, '#2a2d2f'); rect(w - 44, 214, 5, 42, 2, '#c4c2b8');
  rect(4, 4, w - 8, 2, 0, '#c9514f'); rect(4, h - 22, w - 8, 1.5, 0, '#5c0d11'); for (const y of [14, 150, 300, h - 12]) bolt(11, y);
}

// 影子的外形：車鼻、駕駛室、長機房各一塊 [中心 z, 長, 寬, 底, 頂]
const CAST = [[4.05, 1.1, 2.0, .55, 2.35], [CAB.z, 2.4, 2.1, .55, 3.05], [-1.63, 5.9, 2.0, .55, 2.35]];
// 雨打在哪裡：駕駛室頂的前後緣離車頭多遠、機車多長、機罩頂與駕駛室頂多高
const splash = (mid, length) => [mid - 3.68, mid - 1.15, length, 2.42, 3.07];
const NO = /^DL-\d\d$/.exec(new URLSearchParams(globalThis.location?.search).get('loco') || '')?.[0] || 'DL-39';
const CAR = { skin: '#a31c1e', band: '#e6dfca', accent: '#e6dfca' };
// 客車都是單端側門，整列同向排列，末節不套用電聯車駕駛端反向的預設。
export const alishan = p => p.i ? { ...CAR, coat: PAINT, flip: false } : { ...CAR, endSkin: '#8b161b', leaf, nose: 0, build, hood: CAB, splash, no: NO, mask: decals, gear: GEAR, cast: CAST };
