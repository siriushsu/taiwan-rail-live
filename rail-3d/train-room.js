// 自製列車的車廂裡面：地板、內牆、天花板、燈、座椅、隔間、駕駛台與幾個乘客，從窗戶看得到的都在這裡。
// 車殼的窗洞由 train-body.js 開好傳進來，內牆照同一組洞挖。座標同車體：車頭 +X、左 +Y、上 +Z。
// 'room:#顏色' 全部收成同一個材質，顏色記在頂點上；座椅布另外一個材質（cseat），換色不用重做車體。
const { sin, cos, PI, max, min, abs, floor } = Math;
const WALL = 'room:#E6E2D6', FLOOR = 'room:#7C8381', DARK = 'room:#2B3236', PART = 'room:#CFC9B9', WOOD = 'room:#A4754A', WHITE = 'room:#F3F0E6', STEEL = 'room:#B9C2C4', PANEL = 'room:#3C464C', GLASS = 'room:#2C4650';
const COATS = ['#3D5A80', '#8C4A3C', '#D9CDB4', '#4F6B4F', '#6B5B7B', '#C98A3D', '#2F3E46', '#B65C5C', '#7FA3A8'], SKIN = ['#E3B995', '#D6A47E', '#EFC9A8'], HAIR = ['#241C18', '#3A2A20', '#5B5450', '#1B1B1E'];
const CASES = ['#8C4A3C', '#3D5A80', '#B08B4F', '#4F6B4F', '#5C5046', '#A33B3B', '#59656A'];

export function furnish(K, c) {
  const { d, kind, role, two, loco, hoods, long, W, H, tip, neck, face, nose, N, half, rt, holes, hit, cuts, doors, dw, well, up, x0 } = c, seats = [], wide = W / 2 - .09, C = H - .22;
  let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, any = l => l[floor(rnd() * l.length)];
  const wall = z => half(min(z, H)) - .09, byDoor = (x, m = .30) => doors.some(q => abs(x - q) < dw / 2 + m);

  /** 兩側內牆加天花板。lid＝要不要天花板 */
  const row = (x, zs, lid) => [...zs.map(z => [x, wall(z), z]), ...(lid ? [...zs].reverse().map(z => [x, -wall(z), z]) : [])];
  const levels = (F, top) => [...new Set([F, top, ...holes.flatMap(h => [h[3], h[4]]), ...[.1, .3, .5, .7, .9].map(q => H - rt + (top - H + rt) * q)].filter(z => z >= F && z <= top).map(z => +z.toFixed(4)))].sort((a, b) => a - b);
  function lining(a, b, F, top, lid = true, mat = WALL) {
    const zs = levels(F, top), xs = cuts(a, b); for (const e of lid ? [0] : [1, -1]) { const P = xs.flatMap(x => row(x, zs, lid).map(([p, y, z]) => [p, y * (e || 1), z])), m = P.length / xs.length;
      K.add(mat, P, xs.slice(1).flatMap((_, i) => Array.from({ length: m - 1 }, (_, j) => [i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j])), false, (z, x, y) => (hit(x, y, z) ? null : mat)); }
  }
  /** 橫的隔間牆，中間一扇門 */
  function bulkhead(x, F, top, gate = true, mat = PART) {
    const P = row(x, levels(F, top), true); K.add(mat, P, [[...P.keys()]]);
    if (gate) for (const e of [-1, 1]) { const at = [x, 0, e > 0 ? 0 : PI]; K.slab(WOOD, at, -.38, .38, .005, .03, F, min(top - .12, F + 1.86)); if (top - F > 1.7) K.slab(GLASS, at, -.24, .24, .03, .04, F + .85, min(top - .28, F + 1.68)); }
  }
  const ground = (a, b, F, w = wide) => K.slab(FLOOR, [0, 0], -w, w, a, b, F - .05, F);
  const lights = (a, b, z, ys = [-.46, .46]) => { const n = max(1, Math.round((b - a) / 2.2)), l = (b - a) / n; for (const y of ys) for (let i = 0; i < n; i++) K.slab('clight', [a + (i + .5) * l, y], -.07, .07, -l / 2 + .16, l / 2 - .16, z - .035, z - .008); };

  // ── 人：坐著。遠看是一個人的樣子就好 ──
  function person(x, y, z, yaw, coat = any(COATS), hair = any(HAIR)) {
    const s = sin(yaw), q = cos(yaw), at = (t, u, h) => [x + t * q - u * s, y + t * s + u * q, z + h], r = (t, u, h) => [abs(t * q) + abs(u * s), abs(t * s) + abs(u * q), h], skin = any(SKIN), tall = .94 + rnd() * .1;
    K.ball('room:' + coat, at(-.06, 0, .24), r(.125, .185, .30 * tall), 0, PI, 8, 5); K.ball('room:' + skin, at(-.04, 0, .64 * tall), r(.10, .088, .118), 0, PI, 10, 6); K.ball('room:' + hair, at(-.066, 0, .655 * tall), r(.104, .098, .124), 0, PI * .62, 10, 5);
    K.slab(DARK, [x, y, yaw], -.16, .16, -.05, .40, z + .01, z + .15); K.slab(DARK, [x, y, yaw], -.15, .15, .28, .40, z - .40, z + .04);
  }
  const sit = (x, y, z, yaw, p) => { seats.push({ x, y, z, yaw }); if (rnd() < p) person(x, y, z, yaw); };
  /** 一張椅子，朝 yaw。F 是地板 */
  function chair(x, y, F, yaw = 0, { w = .225, h = .74, p = .4, head = true } = {}) {
    const at = [x, y, yaw], z = F + .40, lean = q => -.09 * q / h; K.slab(DARK, at, -w + .04, w - .04, -.16, .12, F, F + .33); K.slab('cseat', at, -w, w, -.22, .24, F + .33, F + .45);
    K.slab('cseat', at, -w, w, -.31, -.20, z, z + h, -.09); if (head) K.slab(WHITE, at, -w + .02, w - .02, -.318 + lean(h - .2), -.192 + lean(h - .2), z + h - .20, z + h + .012, lean(.2)); sit(x, y, F + .45, yaw, p);
  }
  /** 一排一排往前坐 */
  function rows(a, b, F, { ys = [-1.08, -.60, .60, 1.08], pitch = .92, skip = true, ...o } = {}) {
    const n = floor((b - a - .55) / pitch), s = a + .42 + (b - a - .55 - n * pitch) / 2; for (let i = 0; i <= n; i++) { const x = s + i * pitch; if (skip && byDoor(x)) continue; for (const y of ys) chair(x, min(abs(y), wall(F + .5) - .25) * Math.sign(y), F, 0, o); }
  }
  /** 行李架 */
  const rack = (a, b, z) => { for (const s of [1, -1]) K.slab(STEEL, [0, 0], ...(s > 0 ? [wall(z) - .30, wall(z)] : [-wall(z), -wall(z) + .30]), a, b, z, z + .025); };
  /** 通勤車：靠牆長椅、立桿、吊環 */
  function benches(a, b, F, top) {
    const e = [a, ...doors.flatMap(x => [x - dw / 2 - .12, x + dw / 2 + .12]), b], bar = min(top - .22, F + 1.80);
    for (let i = 0; i < e.length; i += 2) { const l = e[i + 1] - e[i]; if (l < .62) continue; const x = (e[i] + e[i + 1]) / 2, m = max(1, floor(l / .47)); for (const s of [1, -1]) {
      const at = [x, s * wall(F + .5), s > 0 ? -PI / 2 : PI / 2]; K.slab(DARK, at, -l / 2 + .05, l / 2 - .05, 0, .34, F, F + .30); K.slab('cseat', at, -l / 2, l / 2, .03, .46, F + .30, F + .43); K.slab('cseat', at, -l / 2, l / 2, .01, .09, F + .47, F + .90);
      for (const q of [-1, 1]) { K.slab(PART, at, q * l / 2 - .015, q * l / 2 + .015, 0, .50, F + .22, F + 1.30); K.tube('metal', [[x + q * l / 2, s * (wall(F + .5) - .50), F], [x + q * l / 2, s * (wall(F + .5) - .50), top]], .017, 6); }
      for (let j = 0; j < m; j++) sit(x + (j - (m - 1) / 2) * .47, s * (wall(F + .5) - .26), F + .43, s > 0 ? -PI / 2 : PI / 2, .45);
    } }
    for (const s of [1, -1]) { K.tube('metal', [[a + .1, s * .74, bar], [b - .1, s * .74, bar]], .014, 6); const n = floor((b - a - .4) / .42); for (let i = 0; i <= n; i++) { const at = [a + .2 + i * .42, s * .74]; K.slab(WHITE, at, -.006, .006, -.012, .012, bar - .20, bar); K.slab(DARK, at, -.012, .012, -.055, .055, bar - .27, bar - .20); } }
  }
  /** 餐桌：桌布、檯燈，兩邊對坐 */
  function dining(x, y, F) {
    K.slab(WHITE, [x, y], -.44, .44, -.31, .31, F + .66, F + .70); K.slab(WHITE, [x, y], -.45, .45, -.32, .32, F + .52, F + .662); K.slab(DARK, [x, y], -.05, .05, -.05, .05, F, F + .52); const l = y + Math.sign(y) * .30; K.cyl('metal', [x, l, F + .78], .014, .16, 'Z', 6); K.cyl('clight', [x, l, F + .90], .085, .11, 'Z', 12, .05);
    for (const e of [-1, 1]) for (const u of [-.23, .23]) chair(x + e * .60, y + u, F, e > 0 ? PI : 0, { w: .20, h: .60, head: false, p: .5 });
  }
  /** 只有一邊的隔間牆，順著車頂內縮 */
  const fin = (mat, x, y0, F, top) => { const P = [[y0, F], ...levels(F, top).map(z => [wall(z), z]), [y0, top]].map(([y, z]) => [x, y, z]); K.add(mat, P, [[...P.keys()]]); };
  /** 臥鋪：走道靠右側，隔間裡上下兩層床 */
  function berths(a, b, F) {
    const n = max(2, Math.round((b - a) / 1.9)), l = (b - a) / n, y0 = -.42, y1 = min(wall(F + .5), wall(F + 1.5)); for (let i = 0; i < n; i++) {
      const u = a + i * l, m = u + l / 2; if (i) fin(WOOD, u, y0, F, C); for (const e of [-1, 1]) K.slab(PART, [m + e * (l / 2 - .30), y0], -.02, .02, -.30, .30, F, C); K.slab(WOOD, [m + .16, y0 - .03], -.02, .02, -.30, .30, F, C - .12); K.slab(GLASS, [m + .16, y0 - .055], -.01, .01, -.15, .15, F + .95, F + 1.6);
      for (const e of [-1, 1]) for (const z of [F + .36, F + 1.30]) { const at = [m + e * (l / 2 - .34), (y0 + y1) / 2], w = (y1 - y0) / 2 - .03; K.slab(WOOD, at, -w, w, -.31, .31, z - .06, z); K.slab(WHITE, at, -w, w, -.29, .29, z, z + .10); K.slab('cseat', at, -w, w * .45, -.30, .30, z + .06, z + .14); K.slab(WHITE, at, w * .55, w - .04, -.20, .20, z + .10, z + .19); }
      if (rnd() < .6) person(m + l / 2 - .40, y1 - .5, F + .5, PI); K.cyl('clight', [m, y1 - .06, F + 1.05], .05, .10, 'Y', 10);
    }
  }
  /** 行李車：兩側架子跟行李箱 */
  function luggage(a, b, F) {
    for (const s of [1, -1]) for (const [z, h] of [[F, .78], [F + .92, .74]]) { if (z > F) K.slab(WOOD, [0, 0], ...(s > 0 ? [wide - .62, wide] : [-wide, -wide + .62]), a + .1, b - .1, z - .05, z); let x = a + .2; while (x < b - .7) { const l = .34 + rnd() * .42, t = h * (.5 + rnd() * .45); if (rnd() < .86) K.slab('room:' + any(CASES), [x + l / 2, s * (wide - .32)], -.26, .26, -l / 2, l / 2, z, z + t); x += l + .06; } }
    for (const x of [a + .1, (a + b) / 2, b - .1]) for (const s of [1, -1]) K.tube('metal', [[x, s * (wide - .62), F], [x, s * (wide - .62), C]], .02, 6);
  }
  /** 車頭裡面從 z0 到 z1、左右 w 這麼寬的東西，最前面能放到哪裡 */
  const room = (w, z0, z1) => { let x = 99; for (let i = 0; i <= 6; i++) for (const y of [0, w * .6, w]) x = min(x, face(y, z0 + (z1 - z0) * i / 6)); return x - .06; };
  /** 駕駛室：xb 是後面的隔間牆 */
  function cab(xb, F, top, gate = true) {
    F = max(F, 1.08); const fx = room(wide - .16, F, F + .86); ground(xb, fx - .1, F, wide - .10); lining(xb, neck - .01, F, top); bulkhead(xb, F, top, gate); const z = F + .74; K.slab(PANEL, [fx - .20, 0], -wide + .16, wide - .16, -.20, .22, F, z); K.slab(DARK, [fx - .22, 0], -wide + .20, wide - .20, -.16, .20, z, z + .10, .06);
    for (const [y, w] of [[.80, .15], [.42, .15], [.08, .11]]) K.slab('cscreen', [fx - .40, y], -w, w, -.012, 0, z - .02, z + .17, .07); K.slab(STEEL, [fx - .42, .62], -.03, .03, -.05, .02, z, z + .13); lights(xb + .02, xb + .50, top, [0]); chair(xb + .40, .60, F, 0, { h: .66, head: false, p: 0 }); person(xb + .40, .60, F + .45, 0, '#26364F', '#1C2A40');
  }

  // ── 照車種排 ──
  if (loco) {
    if (hoods) { const w = neck - .1; ground(-w, w, 1.12, wide); lining(-w, w, 1.12, C); K.slab(PANEL, [0, 0], -.42, .42, -w * .55, w * .55, 1.12, 1.86); for (const e of [1, -1]) K.slab(PANEL, [e * (w - .16), e * .55], -.5, .5, -.14, .14, 1.12, 1.90); lights(-w, w, C, [0]); chair(-w + .42, .92, 1.12, 0, { h: .62, w: .2, head: false, p: 0 }); person(-w + .42, .92, 1.57, 0, '#26364F', '#1C2A40'); return seats; }
    const F = up(N.glass[0]) - N.glass[1] / 2 - .92; for (const back of [false, true]) { K.flip = back; cab(neck - 1.58, F, C); K.flip = false; } return seats;
  }
  if (kind === 'open') { const m = Math.round(7 * (long > 1 ? 2 : 1)); for (const s of [1, -1]) for (let i = 0; i < m; i++) { const x = -tip + .85 + (2 * tip - 1.6) * i / (m - 1); for (const y of [.52, 1.02]) sit(x, s * y, 1.445, 0, .5); } return seats; }

  const F = 1.10, front = role !== 'mid', perch = front && N.perch, a = x0, b = !front ? tip - .12 : nose ? neck - .40 : perch ? neck - .02 : neck - (two ? .74 : .60), bench = doors.length >= 3 && d.leaves === 2 && ['seat', 'dbl', null].includes(kind);
  if (two) {
    const lo = .52, mid = 2.16, hi = 2.26, u = max(a, -well + .07), v = min(b, well - .07), deep = doors.some(x => abs(x) + dw / 2 < well);
    ground(u, v, lo); lining(u, v, lo, mid); lights(u, v, mid); rows(u, v, lo, { skip: deep, h: .62, pitch: .86 }); for (const x of [u, v]) bulkhead(x, lo, mid, false);
    for (const [p, q] of [[a, u], [v, b]]) if (q - p > .3) { ground(p, q, 1.12); lining(p, q, 1.12, mid); lights(p, q, mid, [0]); }
    K.slab(FLOOR, [0, 0], -wide, wide, a, b, mid, hi); lining(a, b, hi, C); lights(a, b, C); rows(a, b, hi, { skip: false, h: .64 }); bulkhead(a, hi, C, false); bulkhead(b, hi, C, false); bulkhead(a, 1.12, mid); if (b > v) bulkhead(b, 1.12, mid);
  } else if (kind === 'dome') {
    const g = 1.62 * long, deck = 2.12; ground(a, b, F); lining(a, -g, F, C); lining(g, b, F, C); lining(-g, g, F, H - rt * .5, false); lights(a, -g - .1, C); lights(g + .1, b, C); K.slab(PART, [0, 0], -wide, wide, -g, g, F, deck);
    for (const x of [-g, g]) K.slab(PART, [x, 0], -wall(H) - .02, wall(H) + .02, -.02, .02, C, H - .02); rows(a, -g - .1, F, { p: .3 }); rows(g + .1, b, F, { p: .3 }); rows(-g, g, deck, { skip: false, h: .62, pitch: .84, p: .6 });
  } else {
    ground(a, perch ? neck + .1 : b, F); lining(a, b, F, C); lights(a, b, C);
    if (kind === 'diner') { const w = a + (b - a) * .26; bulkhead(w, F, C); K.slab(STEEL, [0, 0], wide - .55, wide, a + .1, w - .1, F, F + .90); K.slab(STEEL, [0, 0], wide - .34, wide, a + .1, w - .1, F + 1.36, F + 1.80); K.slab(WOOD, [0, 0], -wide, -wide + .5, a + .1, w - .1, F, F + .95); person((a + w) / 2, .25, F + .62, PI / 2, '#F3F0E6', '#F3F0E6'); const n = max(1, Math.round((b - w - .3) / 1.78)); for (let i = 0; i < n; i++) for (const s of [1, -1]) dining(w + .15 + (i + .5) * (b - w - .3) / n, s * .82, F); }
    else if (kind === 'sleep') berths(a, b, F);
    else if (kind === 'bag') luggage(a, b, F);
    else if (kind === 'view') { const n = floor((b - a - .4) / 1.12), s0 = a + .5 + (b - a - .4 - n * 1.12) / 2; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const x = s0 + i * 1.12; if (byDoor(x, .2)) continue; chair(x, s * .70, F, s * 1.0, { w: .27, h: .58, head: false, p: .5 }); K.cyl(WOOD, [x + .52, s * 1.02, F + .56], .17, .03, 'Z', 14); K.cyl('metal', [x + .52, s * 1.02, F + .28], .018, .56, 'Z', 6); } }
    else if (kind === 'tail') { K.slab(FLOOR, [0, 0], -.98, .98, -tip + .42, a, F - .05, F); for (const y of [-.72, 0, .72]) chair(-tip + (y ? 1.45 : 1.15), y, F, PI + y * .5, { w: .27, h: .58, head: false, p: .6 }); K.cyl(WOOD, [a + 1.35, 0, F + .50], .26, .03, 'Z', 18); K.cyl('metal', [a + 1.35, 0, F + .25], .022, .5, 'Z', 6); for (const s of [1, -1]) chair(a + 1.35, s * .70, F, -s * PI / 2, { w: .40, h: .55, head: false, p: .5 }); rows(a + 2.1, b, F, { ys: [-.95, .95], w: .27, pitch: 1.05 }); }
    else if (bench) benches(a, b, F, C);
    else { rows(a, b, F); rack(a + .1, b - .1, min(C - .34, F + 1.76)); }
    if (kind !== 'tail') bulkhead(a, F, C); if (!perch) bulkhead(b, F, C);
    if (perch) { const t = room(.86, F - .06, F + .1); K.slab(FLOOR, [0, 0], -.86, .86, neck, t, F - .05, F); for (const y of [-.46, .46]) chair(min(neck + .25, t - .42), y, F, 0, { w: .25, h: .56, head: false, p: .8 }); }
  }
  if (front && !nose && !perch) { const [g, h] = [up(N.glass[0]) - (two ? .16 : 0), N.glass[1] + (two ? .14 : 0)], f = g - h / 2 - .92; cab(b + .02, f, C); }
  return seats;
}
