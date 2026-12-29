// 自製列車的車廂裡面：牆、天花板、燈、行李架、窗簾、座椅、隔間、駕駛室與幾個乘客，從窗戶看得到的都在這裡。
// 車殼的窗洞由 train-body.js 開好傳進來，內牆照同一組洞挖。座標同車體：車頭 +X、左 +Y、上 +Z。
// 'room:#顏色' 全部收成同一個材質，顏色記在頂點上；座椅布另外一個材質（cseat），換色不用重做車體。
import { cabOf, realSize, TONES } from './train-spec.js';

const { sin, cos, PI, max, min, abs, floor, hypot, sign } = Math, C = h => 'room:' + h;
const DARK = C('#2B3236'), WOOD = C('#A4754A'), WHITE = C('#F3F0E6'), STEEL = C('#B9C2C4'), PANEL = C('#3C464C'), GLASS = C('#2C4650'), PALE = C('#BFD0D2'), RED = C('#B8322A'), BRASS = C('#B8923E'), SHELL = C('#C3C4BD'), NET = C('#4A4F52'), BLUE = C('#2F5B8C'), GREEN = C('#4F7A4A');
const COATS = ['#3D5A80', '#8C4A3C', '#D9CDB4', '#4F6B4F', '#6B5B7B', '#C98A3D', '#2F3E46', '#B65C5C', '#7FA3A8', '#ECE8DC'], LEGS = ['#2B3236', '#34425A', '#5C5046', '#6E7478'], SKIN = ['#E3B995', '#D6A47E', '#EFC9A8'], HAIR = ['#241C18', '#3A2A20', '#5B5450', '#1B1B1E'];
const CASES = ['#8C4A3C', '#3D5A80', '#B08B4F', '#4F6B4F', '#5C5046', '#A33B3B', '#59656A'], POSTERS = ['#C9803C', '#3E7F8C', '#8DA35A', '#B65C5C', '#5F6F9C', '#D9B45A'];
// 牆、腰板、天花板、地板、走道、隔間
const STYLE = {
  metro: { wall: '#E4E6E2', low: '#C3CBCC', ceil: '#F0F1EE', floor: '#848C8F', aisle: '#737C80', end: '#D3D8D8' },
  modern: { wall: '#EAE7DE', low: '#D3CCBB', ceil: '#F3F1EA', floor: '#5C6266', aisle: '#454C52', end: '#D9CFB9' },
  classic: { wall: '#E9E1CC', low: '#A8B9A6', ceil: '#F1ECDD', floor: '#7A6A58', aisle: '#5E5244', end: '#B98A5B' },
};

/** folk：要不要放人偶。開列車的車外另外放真人比例的乘客，就只回傳座位 */
export function furnish(K, c) {
  const { d, DBL, kind, role, two, loco, hoods, long, W, H, tip, neck, face, nose, N, half, rt, holes, hit, cuts, doors, dw, well, up, x0, folk = true } = c, seats = [], wide = W / 2 - .09, top0 = H - .22;
  const fine = long === 1 && !two, hsr = long > 1 && d.rail === 'hsr', S = hsr ? 2.84 / realSize(d).width : 1;   // S：照真實大小時，高鐵的車體放大得比較多，椅子要縮回來
  let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647, any = l => l[floor(rnd() * l.length)];
  const wall = z => half(min(z, H)) - .09, byDoor = (x, m = .30) => doors.some(q => abs(x - q) < dw / 2 + m);
  const bench = doors.length >= 3 && d.leaves === 2 && ['seat', 'dbl', null].includes(kind), old = ['flat', 'round', 'knee'].includes(d.nose) && (d.mask === 'none' || d.section === 'round'), look = STYLE[bench ? 'metro' : old || kind === 'sleep' ? 'classic' : 'modern'];
  const windows = holes.filter(h => h[0] && !doors.some(q => abs((h[1] + h[2]) / 2 - q) < dw / 2 + .04) && h[2] - h[1] < 8);

  // ── 小零件 ──
  /** 椅子、人、櫃子自己的座標：t 往前、u 往左、h 離地板多高 */
  const spot = (x, y, F, yaw = 0, q = 1) => { const s = sin(yaw), e = cos(yaw); return (t, u, h) => [x + (t * e - u * s) * q, y + (t * s + u * e) * q, F + h * q]; };
  /** 側面輪廓拉出一段寬度：fore、rear 是前後（或上下）兩條線 [t, h]，點數一樣。e 是兩側收圓多少 */
  function pad(mat, at, fore, rear, u0, u1, e = 0) {
    const L = [...fore, ...[...rear].reverse()], n = L.length, m = fore.length, g = [0, 1].map(i => L.reduce((s, p) => s + p[i], 0) / n), inn = L.map(p => { const q = 1 - min(.5, e / (hypot(p[0] - g[0], p[1] - g[1]) || 1)); return [g[0] + (p[0] - g[0]) * q, g[1] + (p[1] - g[1]) * q]; });
    const rows = e ? [[inn, u0], [L, u0 + e], [L, u1 - e], [inn, u1]] : [[L, u0], [L, u1]], P = rows.flatMap(([l, u]) => l.map(([t, h]) => at(t, u, h))), F = [], b = (rows.length - 1) * n;
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([r * n + i, r * n + j, (r + 1) * n + j, (r + 1) * n + i]); }
    const lids = []; for (let i = 0; i + 1 < m; i++) lids.push([n - 1 - i, n - 2 - i, i + 1, i], [b + i, b + i + 1, b + n - 2 - i, b + n - 1 - i]);
    if (e) K.add(mat, P, [...F, ...lids], true); else { K.add(mat, P, F, true); K.add(mat, P, lids); }
  }
  /** 一片薄的：四個角 [t, u, h] */
  const card = (mat, at, ...q) => K.add(mat, q.map(p => at(...p)), [[0, 1, 2, 3]]);
  /** 立著的一片，面朝 t */
  const plate = (mat, at, t, u0, u1, h0, h1, lean = 0) => card(mat, at, [t, u0, h0], [t, u1, h0], [t + lean, u1, h1], [t + lean, u0, h1]);
  /** 一圈一圈疊起來的身體：[中心 t, h, 前後半徑, 左右半徑] */
  function loft(mat, at, rows, n = 8) { const P = rows.flatMap(([t, h, a, b]) => Array.from({ length: n }, (_, i) => at(t + a * cos(2 * PI * i / n), b * sin(2 * PI * i / n), h))); K.add(mat, P, rows.slice(1).flatMap((_, r) => Array.from({ length: n }, (_, i) => [r * n + i, r * n + (i + 1) % n, (r + 1) * n + (i + 1) % n, (r + 1) * n + i])), true); }
  const rod = (mat, at, pts, r, n = 5) => K.tube(mat, pts.map(p => at(...p)), r * S, n);

  // ── 車廂的殼 ──
  /** 兩側內牆加天花板，沒有窗的一整段只用一片。lid＝要不要天花板 */
  const row = (x, zs, lid) => [...zs.map(z => [x, wall(z), z]), ...(lid ? [...zs].reverse().map(z => [x, -wall(z), z]) : [])];
  const levels = (F, top, more = []) => [...new Set([F, top, ...more, ...holes.flatMap(h => [h[3], h[4]]), ...[.1, .3, .5, .7, .9].map(q => H - rt + (top - H + rt) * q)].filter(z => z >= F && z <= top).map(z => +z.toFixed(4)))].sort((a, b) => a - b);
  function lining(a, b, F, top, lid = true, tone = look) {
    const own = windows.filter(h => h[3] > F && h[4] < top && h[2] > a && h[1] < b), dado = min(F + .66, ...own.map(h => h[3] - .05)), zs = levels(F, top, [dado]), xs = cuts(a, b), bags = new Map(), put = (hex, ...q) => { const g = bags.get(hex) || bags.set(hex, [[], []]).get(hex), n = g[0].length; g[0].push(...q); g[1].push([n, n + 1, n + 2, n + 3]); };
    for (const e of [1, -1]) for (let j = 0; j + 1 < zs.length; j++) { const [p, q] = [zs[j], zs[j + 1]], m = (p + q) / 2, y = e * (wall(p) + wall(q)) / 2; let from = null; for (let i = 0; i < xs.length; i++) { const shut = i + 1 < xs.length && !hit((xs[i] + xs[i + 1]) / 2, y, m); if (shut) from ??= xs[i]; else if (from != null) { put(m < dado ? tone.low : tone.wall, ...[[from, p], [xs[i], p], [xs[i], q], [from, q]].map(([x, z]) => [x, e * wall(z), z])); from = null; } } }
    if (lid) { const y = wall(top); put(tone.ceil, [a, y, top], [b, y, top], [b, -y, top], [a, -y, top]); } for (const [hex, [P, F]] of bags) K.add(C(hex), P, F);
    return own;
  }
  /** 地板，中間一條走道 */
  const ground = (a, b, F, w = wide, lane = .30) => { K.slab(C(look.floor), [0, 0], -w, w, a, b, F - .05, F); if (lane) K.slab(C(look.aisle), [0, 0], -lane, lane, a, b, F, F + .008); };
  /** 橫的隔間牆，中間一扇門：門框、玻璃、把手，上面有字幕，旁邊是告示與滅火器 */
  function bulkhead(x, F, top, gate = true, mat = look.end, sides = [1, -1]) {
    const P = row(x, levels(F, top), true), h = min(top - F - .14, 1.92), w = old ? .34 : .40; K.add(C(mat), P, [[...P.keys()]]);
    for (const e of sides) {
      const at = spot(x, 0, F, e > 0 ? 0 : PI); if (!gate) { if (top - F > 1.2) plate(C(look.low), at, .006, -wide + .2, wide - .2, .06, .74); continue; }
      K.slab(old ? WOOD : STEEL, [x, 0, e > 0 ? 0 : PI], -w - .06, w + .06, .004, .03, F, F + h); plate(old ? C('#8E6038') : C('#E2E0D8'), at, .036, -w, w, .02, h - .06); plate(GLASS, at, .042, -w + .10, w - .10, old ? .92 : .34, h - .20); if (!old) plate(PALE, at, .046, -w + .13, -w + .19, .38, h - .24, .0);
      K.slab('metal', [x, 0, e > 0 ? 0 : PI], w - .075, w - .045, .04, .07, F + .82, F + 1.10);
      if (top - F - h > .12) { K.slab(DARK, [x, 0, e > 0 ? 0 : PI], -.30, .30, .004, .05, F + h + .015, F + h + .125); plate(C('#E8A23C'), at, .053, -.24, .16, h + .045, h + .095); }
      for (const [u, t] of [[.62, '#3E7F8C'], [-.66, '#B65C5C']]) if (abs(u) + .17 < wall(F + 1.6)) { plate(WHITE, at, .008, u - .13, u + .13, 1.12, 1.50); plate(C(t), at, .012, u - .11, u + .11, 1.38, 1.47); for (const q of [1.18, 1.24, 1.30]) plate(SHELL, at, .012, u - .10, u + .08, q, q + .022); }
      loft(RED, spot(...at(.07, -.88, 0).slice(0, 2), F), [[0, .16, .001, .001], [0, .17, .055, .055], [0, .50, .055, .055], [0, .56, .02, .02], [0, .60, .02, .02]], 7);
    }
  }
  /** 天花板上的長條：只做底面與兩側 */
  const tray = (mat, x, y, w, l, z0, z1) => K.add(mat, [[-l, -w, z1], [-l, -w, z0], [-l, w, z0], [-l, w, z1], [l, -w, z1], [l, -w, z0], [l, w, z0], [l, w, z1]].map(([t, u, z]) => [x + t, y + u, z]), [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6]]);
  /** 燈：兩條長燈，中間是冷氣出風口 */
  const lights = (a, b, z, ys = [-.46, .46]) => {
    const n = max(1, Math.round((b - a) / 2.2)), l = (b - a) / n; for (let i = 0; i < n; i++) { const x = a + (i + .5) * l; for (const y of ys) { tray(SHELL, x, y, .10, l / 2 - .12, z - .022, z - .004); tray('clight', x, y, .07, l / 2 - .16, z - .045, z - .018); }
      if (ys.length > 1 && l > 1.4) { tray(SHELL, x, 0, .24, .46, z - .02, z - .004); for (let j = 0; j < 4; j++) card(NET, spot(x, 0, z - .022), [-.40, -.18 + j * .1, 0], [.40, -.18 + j * .1, 0], [.40, -.12 + j * .1, 0], [-.40, -.12 + j * .1, 0]); } }
  };
  /** 貼著側牆的橫條：上面、朝車裡的那一面、底面。d 是凸出牆面多少 */
  const ledge = (mat, e, y, d, x, l, z0, z1) => K.add(mat, [[0, z1], [d, z1], [d, z0], [0, z0]].flatMap(([o, z]) => [[x - l, e * (y - o), z], [x + l, e * (y - o), z]]), [[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6]]);
  /** 窗邊：窗台、捲簾或窗簾。shut 是整片拉上，圓頂底下墊高的那一段用 */
  function dressing(list, style = bench ? 'none' : old ? 'drape' : 'blind') {
    for (const [e, a, b, z0, z1] of list) {
      const y = (z, o) => e * (wall(z) - o), w = b - a, m = (a + b) / 2; if (z1 - z0 > .3) ledge(C(look.low), e, wall(z0), .055, m, w / 2 + .03, z0 - .045, z0 - .012);
      const cloth = (x, q, z, o = .02) => [x, y(z, o + q), z];
      if (style === 'blind') { const h = z1 - z0, drop = h * (rnd() < .7 ? .05 : .12 + rnd() * .22), z = z1 + .02 - drop; ledge(SHELL, e, wall(z1), .06, m, w / 2 + .02, z1 - .015, z1 + .045); K.add(C('#CDC6B2'), [cloth(a, 0, z1 + .02), cloth(b, 0, z1 + .02), cloth(b, 0, z), cloth(a, 0, z)], [[0, 1, 2, 3]]); ledge(STEEL, e, wall(z), .035, m, w / 2 - .01, z - .022, z); }
      if (style === 'shut') K.add(C('#93AA94'), [z1 + .04, z0 - .04].flatMap(z => Array.from({ length: 13 }, (_, i) => cloth(a - .05 + (w + .1) * i / 12, i % 2 ? .06 : .018, z, 0))), Array.from({ length: 12 }, (_, i) => [i, i + 1, 14 + i, 13 + i]));
      if (style === 'drape') { ledge(STEEL, e, wall(z1), .06, m, w / 2 + .06, z1 + .035, z1 + .055); const n = 4, s = min(.20, w * .17); for (const g of [1, -1]) { const from = g > 0 ? a - .05 : b + .05, P = Array.from({ length: n + 1 }, (_, i) => [from + g * s * i / n, i % 2 ? .06 : .018]); K.add(C('#93AA94'), [z1 + .04, z0 - .04].flatMap(z => P.map(([x, q]) => cloth(x, q, z, 0))), P.slice(1).map((_, i) => [i, i + 1, n + 2 + i, n + 1 + i])); } }
    }
  }
  /** 行李架：托架、架面、前緣，上面零星放幾個包 */
  const trunk = (x, y, z, l, w, h, hex) => { const at = spot(x, y, z); pad(C(hex), at, [[-l / 2, h * .22], [-l / 2 + .05, h], [l / 2 - .05, h], [l / 2, h * .22]], [[-l / 2 + .02, 0], [-l / 4, 0], [l / 4, 0], [l / 2 - .02, 0]], -w / 2, w / 2, .035); K.slab(DARK, [x, y], -.012, .012, -.07, .07, z + h, z + h + .028); };
  function rack(a, b, z, room = 9) {
    const n = max(2, Math.round((b - a) / 1.05)), l = (b - a) / n; for (const s of [1, -1]) { const y = wall(z), at = spot(0, 0, z, s > 0 ? 0 : 0), put = (o, h, x) => [x, s * (y - o), h];
      if (old) for (const o of [.05, .15, .25, .35]) K.tube(STEEL, [[a, s * (y - o), z + .01], [b, s * (y - o), z + .01]], .011, 4); else card(C('#D9D8D0'), at, put(0, .012, a), put(0, .012, b), put(.36, 0, b), put(.36, 0, a));
      K.slab(STEEL, [0, 0], ...(s > 0 ? [y - .385, y - .355] : [-y + .355, -y + .385]), a, b, z - .016, z + .038);
      for (let i = 0; i <= n; i++) { const x = a + i * l; card(STEEL, at, put(.002, -.15, x), put(.34, -.012, x), put(.36, .02, x), put(.002, .02, x)); }
      if (room > .3) for (let i = 0; i < n; i++) if (rnd() < .42) trunk(a + (i + .3 + rnd() * .4) * l, s * (y - .20), z + .025, .36 + rnd() * .24, .26, min(room - .05, .19 + rnd() * .10), any(CASES)); }
  }

  // ── 人：坐著。雙層車一節有五十幾個座位，窗戶下面看不到的小腿與鞋子不做。開列車的車外用不到，那裡另外有真人比例的乘客 ──
  function person(x, y, z, yaw, { coat = any(COATS), hair = any(HAIR), crew = false, hold = null } = {}) {
    const q = (.95 + rnd() * .08) * S, at = spot(x, y, z, yaw, q), skin = C(any(SKIN)), legs = C(crew ? '#1C2432' : any(LEGS)), light = two && !crew, long9 = !crew && rnd() < .45, phone = !crew && rnd() < .4, cloth = C(coat);
    loft(cloth, at, [[-.03, .0, .13, .165], ...(light ? [] : [[-.05, .14, .115, .15]]), [-.05, .30, .115, .17], [-.055, .42, .095, .185], [-.055, .49, .062, .11], [-.05, .53, .045, .05]], light ? 7 : 8); loft(skin, at, [[-.045, .50, .042, .042], [-.035, .60, .042, .042]], 6);
    const head = at(-.02, 0, .695); K.ball(skin, head, [.092 * q, .080 * q, .118 * q], light ? PI * .3 : 0, PI, light ? 8 : 9, light ? 4 : 6);
    for (const s of [1, -1]) K.add(DARK, [[.038, .700], [.029, .694], [.020, .700], [.019, .710], [.028, .717], [.037, .710]].map(([u, h]) => at(.0705 - (u - .02) * .25, s * u, h)), [[0, 1, 2, 3, 4, 5]]);
    if (crew) { const cap = at(-.03, 0, .775); K.ball(C('#1C2A40'), cap, [.118 * q, .108 * q, .062 * q], 0, PI * .55, 10, 3); pad(C('#11161F'), at, [[.05, .765], [.16, .745]], [[.05, .755], [.16, .737]], -.075, .075); K.ball(C(hair), at(-.05, 0, .70), [.082 * q, .084 * q, .09 * q], PI * .3, PI * .8, 8, 3); plate(BRASS, at, .092, -.02, .02, .765, .80); for (const u of [.13, -.13]) K.slab(BRASS, [...at(-.05, u, 0).slice(0, 2), yaw], -.035, .035, -.03, .03, at(0, 0, .475)[2], at(0, 0, .49)[2]); plate(DARK, at, .068, -.02, .02, .22, .44, -.02); }
    else { K.ball(C(hair), at(-.042, 0, .715), [.096 * q, .090 * q, .114 * q], 0, PI * .56, light ? 9 : 10, light ? 3 : 4); if (long9) loft(C(hair), at, [[-.055, .73, .07, .092], [-.075, .60, .05, .088], [-.09, .50, .035, .07]], light ? 6 : 8); }
    const hands = hold || (phone ? [[.24, .05, .26], [.24, -.04, .26]] : [[.24, .08, .13], [.24, -.08, .13]]);
    for (const [i, s] of [1, -1].entries()) { const h = hands[i], e = [(h[0] - .05) * .42 - .04, s * .225, .5 * h[2] + .12]; rod(cloth, at, [[-.055, s * .165, .43], e, [h[0] * .8, h[1] * .8 + s * .045, h[2] * .8 + e[2] * .2]], .040, light ? 4 : 5); K.ball(crew ? WHITE : skin, at(...h), [.038 * q, .034 * q, .032 * q], 0, PI, 5, light ? 2 : 3); if (light) { rod(legs, at, [[.0, s * .085, .055], [.42, s * .095, .05]], .060, 6); continue; } rod(legs, at, [[.0, s * .085, .055], [.40, s * .095, .05], [.41, s * .095, -.36]], .060, 6); K.slab(DARK, [...at(.45, s * .095, 0).slice(0, 2), yaw], -.045 * q, .045 * q, -.10 * q, .11 * q, at(0, 0, -.44)[2], at(0, 0, -.36)[2]); }
    if (phone) K.slab(DARK, [...at(.27, .005, 0).slice(0, 2), yaw], -.037, .037, -.006, .006, at(0, 0, .25)[2], at(0, 0, .38)[2], -.05);
  }
  const sit = (x, y, z, yaw, p, more) => { const taken = !!more?.crew || rnd() < p; seats.push({ x, y, z, yaw, taken, ...more }); if (taken && folk) person(x, y, z, yaw, more?.crew ? { coat: '#26364F', hair: '#1C2A40', ...more } : more); };

  // ── 椅子 ──
  /** 對號座椅，朝 yaw。F 是地板 */
  function chair(x, y, F, yaw = 0, { w = .225, h = .74, p = .4, head = true, mat = 'cseat', arms = true, back = true, crew } = {}) {
    const at = spot(x, y, F, yaw, S), r = h / .74, z = q => .40 + (q - .40) * r, e = fine ? .028 : 0, T = l => l.map(([t, q]) => [t, z(q)]);
    const cut4 = l => T(two ? l.filter((_, i) => i !== 1) : l); pad(mat, at, cut4([[-.165, .40], [-.180, .62], [-.225, .88], [-.236, 1.03], [-.278, 1.155]]), cut4([[-.265, .40], [-.285, .62], [-.330, .88], [-.350, 1.04], [-.330, 1.15]]), -w, w, e);
    if (fine) pad(mat, at, [[-.19, .445], [.02, .43], [.20, .455], [.27, .415]], [[-.19, .33], [.02, .31], [.20, .31], [.25, .34]], -w, w, e); else pad(mat, at, [[-.19, .44], [.19, .455], [.27, .41]], [[-.19, .32], [.19, .31], [.25, .34]], -w, w);
    if (head) { const O = T(fine ? [[-.216, .88], [-.226, 1.03], [-.268, 1.170], [-.338, 1.166], [-.360, 1.04], [-.346, .95]] : [[-.216, .88], [-.226, 1.03], [-.268, 1.170], [-.338, 1.166], [-.352, .96]]), v = w - .012; K.add(WHITE, O.flatMap(([t, q]) => [at(t, v, q), at(t, -v, q)]), O.slice(1).map((_, i) => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2]), true); }
    if (back) { const v = w - .03, g = (m, o, a, b, q0, q1) => plate(m, at, -.265 - .13 * (q0 - .4) - o, a, b, z(q0), z(q1), -.13 * (q1 - q0)); g(C('#737B80'), .010, -v, v, .42, .87); g(C('#A9AEAC'), .018, -v + .02, v - .02, .68, .85); g(NET, .016, -v + .03, v - .03, .45, .60); if (fine) g(DARK, .022, -.03, .03, .81, .84); }
    if (arms) for (const s of [1, -1]) { const u = s * (w + .016); if (!fine) { K.add(DARK, [[-.20, .655], [.16, .645], [.15, .60]].flatMap(([t, q]) => [at(t, u + .022, q), at(t, u - .022, q)]).concat([at(-.20, u + s * .022, .60)]), [[0, 1, 3, 2], s > 0 ? [0, 2, 4, 6] : [1, 3, 5, 6]]); continue; } pad(DARK, at, [[-.20, .655], [.16, .645]], [[-.20, .61], [.15, .60]], u - .022, u + .022); if (fine) pad(SHELL, at, [[-.14, .60], [.08, .60]], [[-.12, .36], [.02, .36]], u - .012, u + .012); }
    if (two) card(DARK, at, [.02, -w + .06, 0], [.02, w - .06, 0], [.02, w - .06, .32], [.02, -w + .06, .32]); else K.slab(DARK, [x, y, yaw], (-w + .06) * S, (w - .06) * S, -.15 * S, .15 * S, F, F + .32 * S); sit(x, y, F + .45 * S, yaw, p, crew);
  }
  /** 寬的沙發椅：扶手包到前面，底下一根圓柱可以轉 */
  function sofa(x, y, F, yaw = 0, { w = .27, p = .5, h = .56 } = {}) {
    const at = spot(x, y, F, yaw, S), q = .42 + h; pad('cseat', at, [[-.17, .40], [-.20, .62], [-.245, q - .06], [-.29, q]], [[-.30, .40], [-.325, .62], [-.36, q - .08], [-.34, q]], -w, w, fine ? .05 : 0); pad('cseat', at, [[-.19, .45], [.02, .435], [.22, .46], [.29, .41]], [[-.19, .28], [.02, .26], [.22, .26], [.27, .30]], -w + .03, w - .03, fine ? .035 : 0);
    for (const s of [1, -1]) pad('cseat', at, [[-.26, .68], [.10, .65], [.21, .60], [.25, .50]], [[-.28, .30], [.0, .27], [.12, .27], [.22, .30]], s * w - .045 + s * .02, s * w + .045 + s * .02, fine ? .022 : 0); K.cyl('metal', at(-.02, 0, .15), .035 * S, .26 * S, 'Z', 7); K.cyl(DARK, at(-.02, 0, .02), .19 * S, .03, 'Z', 12); sit(x, y, F + .46 * S, yaw, p);
  }
  /** 小圓桌，上面一杯飲料 */
  const teapoy = (x, y, F, r = .17, h = .56) => { K.cyl(WOOD, [x, y, F + h * S], r, .03, 'Z', 14); K.cyl('metal', [x, y, F + h / 2 * S], .018, h * S - .03, 'Z', 6); K.cyl(DARK, [x, y, F + .015], .11, .03, 'Z', 10); K.cyl(WHITE, [x + .04, y, F + h * S + .055], .028, .08, 'Z', 7, .035); };
  /** 一排一排往前坐 */
  function rows(a, b, F, { ys = hsr && !two ? [-1.10, -.70, -.30, .70, 1.10] : [-1.08, -.60, .60, 1.08], pitch = hsr ? .86 : .92, skip = true, ...o } = {}) {
    const n = floor((b - a - .98) / pitch), s = a + .40 + (b - a - .98 - n * pitch) / 2; for (let i = 0; i <= n; i++) { const x = s + i * pitch; if (skip && byDoor(x)) continue; for (const y of ys) chair(x, min(abs(y), wall(F + .5) - .25 * S) * sign(y), F, 0, o); }
  }
  /** 通勤車：靠牆的長椅一人一格，兩端有擋板與立桿，上面是吊環，門上方是路線圖與螢幕 */
  function benches(a, b, F, top) {
    const e = [a, ...doors.flatMap(x => [x - dw / 2 - .12, x + dw / 2 + .12]), b], bar = min(top - .22, F + 1.80), hang = [];
    for (let i = 0; i < e.length; i += 2) { const l = e[i + 1] - e[i]; if (l < .62) continue; const x = (e[i] + e[i + 1]) / 2, m = max(1, floor((l - .06) / .46)), g = (l - .06) / m; hang.push([e[i], e[i + 1]]); for (const s of [1, -1]) {
      const y = s * wall(F + .5), yaw = s > 0 ? -PI / 2 : PI / 2, at = spot(x, y, F, yaw); K.slab(C('#9AA3A5'), [x, y, yaw], -l / 2 + .05, l / 2 - .05, 0, .33, F + .08, F + .31); K.slab(DARK, [x, y, yaw], -l / 2 + .08, l / 2 - .08, .332, .335, F + .13, F + .26);
      for (let j = 0; j < m; j++) { const u = (j - (m - 1) / 2) * g, v = g / 2 - .012; pad('cseat', at, [[.07, .44], [.20, .415], [.38, .43], [.46, .395]], [[.07, .33], [.20, .32], [.38, .32], [.44, .33]], u - v, u + v, fine ? .02 : 0); pad('cseat', at, [[.115, .47], [.085, .66], [.055, .84], [.03, .90]], [[.01, .47], [.005, .66], [.005, .84], [.01, .90]], u - v, u + v, fine ? .02 : 0); sit(x + (s > 0 ? u : -u), y - s * .25, F + .43, yaw, .45); }
      for (const q of [-1, 1]) { const u = q * (l / 2 - .012), O = [[.02, .20], [.47, .20], [.50, .30], [.50, .86], [.44, .96], [.02, .96]]; for (const o of [-.014, .014]) K.add(C(look.end), O.map(([t, h]) => at(t, u + o, h)), [[0, 1, 2, 3, 4, 5]]); K.add(STEEL, [-.016, .016].flatMap(o => O.map(([t, h]) => at(t, u + o, h))), O.map((_, i) => [i, (i + 1) % 6, 6 + (i + 1) % 6, 6 + i])); card(PALE, at, [.05, u, .99], [.43, u, .99], [.40, u, 1.34], [.05, u, 1.34]); rod('metal', at, [[.50, u, .02], [.50, u, 1.30], [.42, u, top - F]], .017, 6); }
      const y1 = wall(F + 1.72), n = max(1, Math.round(l / 1.1)); for (let j = 0; j < n; j++) { const u = x + (j - (n - 1) / 2) * l / n, z0 = min(top - .30, max(F + 1.70, ...windows.map(h => h[4] + .05))), z1 = min(top - .06, z0 + .24), P = [[u - .30, z0], [u + .30, z0], [u + .30, z1], [u - .30, z1]].map(([x, z]) => [x, s * (wall(z) - .012), z]); if (z1 - z0 > .1) { K.add(C(any(POSTERS)), P, [[0, 1, 2, 3]]); K.add(WHITE, P.map(([x, y, z], i) => [u + (x - u) * .8, y - s * .004, i < 2 ? z0 + .03 : z0 + (z1 - z0) * .45]), [[0, 1, 2, 3]]); } }
    } }
    for (const x of doors) if (x > a && x < b) { K.tube('metal', [[x, 0, F], [x, 0, top]], .019, 7); for (const s of [1, -1]) { const z = min(top - .10, F + 1.86), y = wall(z), yaw = s > 0 ? -PI / 2 : PI / 2, at = spot(x, s * y, F, yaw), h = z - F; K.slab(C('#E9EAE6'), [x, s * y, yaw], -dw / 2 - .02, dw / 2 + .02, .0, .10, z - .13, z + .08, -.04); plate('cscreen', at, .101, -.30, .02, h - .09, h + .04, -.026); plate(DARK, at, .101, .06, .36, h - .09, h + .04, -.026); plate(C('#E8A23C'), at, .102, .10, .30, h - .045, h - .01, -.005); } }
    for (const s of [1, -1]) { const y = s * .74; K.tube('metal', [[a + .1, y, bar], [b - .1, y, bar]], .014, 6);
      for (const [p, q] of hang) { const n = max(1, floor((q - p) / .46)); for (let i = 0; i < n; i++) { const x = p + (i + .5) * (q - p) / n, at = spot(x, y, bar); K.slab(WHITE, [x, y], -.004, .004, -.014, .014, bar - .19, bar + .015); const g = (r, o) => [[-.052, -.30], [.052, -.30], [.062, -.275], [.018, -.185], [-.018, -.185], [-.062, -.275]].map(([u, h]) => [u * r, o + (h + .245) * r]); K.rim(C('#E9E6DA'), (u, v, q) => at(u, q, v), g(1, -.245), g(.70, -.247), -.008, .008); } } }
  }
  /** 餐桌：桌布、檯燈、杯盤，兩邊對坐 */
  function dining(x, y, F) {
    const s = sign(y); K.slab(WHITE, [x, y], -.44, .44, -.31, .31, F + .68, F + .70); pad(WHITE, spot(x, y, F), [[-.32, .52], [-.31, .68]], [[.32, .52], [.31, .68]], -.45, .45); K.cyl(DARK, [x, y, F + .27], .05, .5, 'Z', 7); const l = y + s * .32; K.cyl(BRASS, [x, l, F + .78], .013, .16, 'Z', 6); K.cyl(BRASS, [x, l, F + .71], .05, .02, 'Z', 10); K.cyl('clight', [x, l, F + .90], .085, .11, 'Z', 12, .05);
    for (const e of [-1, 1]) for (const u of [-.21, .21]) { K.cyl(C('#E1DED2'), [x + e * .19, y + u, F + .706], .095, .012, 'Z', 12); K.cyl(C(e * u > 0 ? '#B7693C' : '#7F9A56'), [x + e * .19, y + u, F + .718], .055, .02, 'Z', 8, .04); K.cyl(PALE, [x + e * .08, y + u + .12, F + .75], .018, .10, 'Z', 6, .026); chair(x + e * .62, y + u, F, e > 0 ? PI : 0, { w: .20, h: .62, head: false, p: .5, arms: false }); }
  }
  /** 餐車的廚房：檯面、咖啡機、酒瓶架、菜單，廚師站在走道 */
  function galley(a, b, F) {
    const y = min(wide, wall(F + 1.62)), m = (a + b) / 2, l = (b - a) / 2 - .1; for (const s of [1, -1]) { const r = (o, w) => (s > 0 ? [y - o - w, y - o] : [-y + o, -y + o + w]); K.slab(s > 0 ? STEEL : WOOD, [m, 0], ...r(0, .52), -l, l, F, F + .88); K.slab(s > 0 ? C('#DDE1E0') : C('#7A4E2E'), [m, 0], ...r(0, .56), -l - .02, l + .02, F + .88, F + .92); K.slab(s > 0 ? STEEL : WOOD, [m, 0], ...r(.02, .24), -l, l, F + 1.42, F + 1.45);
      for (let x = -l + .12, i = 0; x < l - .06; x += .13, i++) { const c = [m + x, s * (y - .14)]; if (s > 0) K.cyl(i % 3 ? WHITE : C('#C9803C'), [...c, F + 1.49], .045, .07, 'Z', 7); else { K.cyl(C(['#3F5B45', '#7A2F2B', '#B08B4F'][i % 3]), [...c, F + 1.53], .033, .16, 'Z', 7); K.cyl(DARK, [...c, F + 1.64], .013, .07, 'Z', 5); } } }
    K.slab(DARK, [m - .1, y - .26], -.18, .18, -.17, .17, F + .92, F + 1.24); K.slab(STEEL, [m - .1, y - .26], -.19, -.17, -.12, .12, F + 1.05, F + 1.20); K.cyl(WHITE, [m + .22, y - .30, F + .97], .04, .09, 'Z', 8); K.cyl(C('#E1B86A'), [m + .1, -y + .30, F + .95], .12, .05, 'Z', 12, .09); if (folk) { person(m, .30, F + .62, PI / 2, { coat: '#F3F0E6', hair: '#F3F0E6' }); K.cyl(WHITE, [m, .30, F + 1.50], .085, .14, 'Z', 10, .105); }
  }
  /** 只有一邊的隔間牆，順著車頂內縮 */
  const fin = (mat, x, y0, F, top) => { const P = [[y0, F], ...levels(F, top).map(z => [wall(z), z]), [y0, top]].map(([y, z]) => [x, y, z]); K.add(mat, P, [[...P.keys()]]); };
  /** 臥鋪：走道靠右側，隔間裡上下兩層床，有枕頭、棉被、布簾、梯子與床頭燈 */
  function berths(a, b, F) {
    const n = max(2, Math.round((b - a) / 1.9)), l = (b - a) / n, y0 = -.42, y1 = min(wall(F + .5), wall(F + 1.5)), Z = top0; for (let i = 0; i < n; i++) {
      const u = a + i * l, m = u + l / 2; if (i) fin(WOOD, u, y0, F, Z); for (const e of [-1, 1]) K.slab(C('#C99F6E'), [m + e * (l / 2 - .30), y0], -.02, .02, -.30, .30, F, Z); K.slab(C('#8E6038'), [m + .16, y0 - .03], -.02, .02, -.30, .30, F, Z - .12); K.slab(GLASS, [m + .16, y0 - .055], -.01, .01, -.15, .15, F + .95, F + 1.6); K.slab(BRASS, [m - .08, y0 - .06], -.02, .02, -.012, .012, F + .92, F + 1.02); K.slab(WHITE, [m + .16, y0 - .056], -.004, .004, -.05, .05, F + 1.66, F + 1.74);
      for (const e of [-1, 1]) for (const z of [.36, 1.30]) { const x = m + e * (l / 2 - .34), y = (y0 + y1) / 2, w = (y1 - y0) / 2 - .03, at = spot(x, y, F); K.slab(WOOD, [x, y], -w, w, -.31, .31, F + z - .06, F + z); pad(WHITE, at, [[-.30, z + .09], [.30, z + .09]], [[-.30, z], [.30, z]], -w, w); pad('cseat', at, [[-.315, z + .05], [-.27, z + .135], [.27, z + .135], [.315, z + .05]], [[-.315, z + .02], [-.27, z + .02], [.27, z + .02], [.315, z + .02]], -w, w * .42, .03); pad(WHITE, at, [[-.31, z + .10], [-.26, z + .15], [.26, z + .15], [.31, z + .10]], [[-.31, z + .05], [-.26, z + .05], [.26, z + .05], [.31, z + .05]], w * .30, w * .44); pad(WHITE, at, [[-.19, z + .14], [-.10, z + .21], [.10, z + .21], [.19, z + .14]], [[-.19, z + .10], [-.10, z + .09], [.10, z + .09], [.19, z + .10]], w * .56, w - .03, .02);
        K.cyl('clight', [x + e * .22, min(y1, wall(F + z + .56)) - .05, F + z + .52], .035, .08, 'Y', 8); if (z > 1) K.tube('metal', [[x - e * .31, y - .35, F + z + .22], [x - e * .31, y + .25, F + z + .22]], .012, 5); }
      for (const q of [-.16, .16]) K.tube('metal', [[m + q, y0 + .10, F], [m + q, y0 + .10, F + 1.55]], .014, 5); for (let j = 1; j < 5; j++) K.tube('metal', [[m - .16, y0 + .10, F + j * .3], [m + .16, y0 + .10, F + j * .3]], .012, 5);
      K.slab(WOOD, [m, y1 - .12], -.12, .12, -.15, .15, F + .62, F + .65); K.cyl(WHITE, [m, y1 - .14, F + .70], .035, .09, 'Z', 7); if (rnd() < .6) sit(m + l / 2 - .40, y1 - .5, F + .5, PI, 1);
    }
    K.tube('metal', [[a + .1, -wall(F + .95) + .05, F + .95], [b - .1, -wall(F + .95) + .05, F + .95]], .014, 5);
  }
  /** 行李車：兩側木架，皮箱、木箱、郵袋，外面攔一片網 */
  function luggage(a, b, F) {
    for (const s of [1, -1]) { const y = s * (wide - .32); for (const [z, h] of [[F, .78], [F + .92, .74]]) {
      if (z > F) for (let i = 0; i < 4; i++) K.slab(WOOD, [0, s * (wide - .08 - i * .16)], -.065, .065, a + .1, b - .1, z - .04, z); let x = a + .2; while (x < b - .7) { const l = .36 + rnd() * .40, t = h * (.45 + rnd() * .45), q = rnd(); if (byDoor(x + l / 2, l / 2 - .1) && z === F) { x += l + .06; continue; }
        if (q < .52) { trunk(x + l / 2, y, z, l, .48, t, any(CASES)); for (const o of [-.28, .28]) K.slab(BRASS, [x + l / 2 + o * l, y], -.245, .245, -.012, .012, z + t * .3, z + t + .006); } else if (q < .72) { K.slab(C('#B98A5B'), [x + l / 2, y], -.24, .24, -l / 2, l / 2, z, z + t); for (const o of [.15, .5, .85]) K.slab(C('#8E6038'), [x + l / 2, y], -.246, .246, -l / 2 - .006, l / 2 + .006, z + t * o - .02, z + t * o + .02); } else if (q < .9) loft(C(q < .8 ? '#C8B88E' : '#6F7F62'), spot(x + l / 2, y, z), [[0, .0, l * .40, .20], [0, t * .4, l * .46, .23], [0, t * .8, l * .30, .16], [0, t * .92, .05, .05], [0, t, .09, .08]], 8); x += l + .06; } }
      for (let i = 0; i < 6; i++) { const x = a + .2 + (b - a - .4) * i / 5; K.tube('metal', [[x, s * (wide - .62), F], [x, s * (wide - .62), top0]], .018, 6); } K.tube(STEEL, [[a + .2, s * (wide - .62), F + 1.25], [b - .2, s * (wide - .62), F + 1.25]], .012, 5); }
  }
  /** 樓梯：從平台往上到上層 */
  function stairs(x, y, F, z, e) { const n = 5, h = (z - F) / n; for (let i = 0; i < n; i++) { const at = spot(x, y, F, e > 0 ? 0 : PI), t = i * .20, z1 = (i + 1) * h; K.add(C(look.end), [[t, -.30], [t + .22, -.30], [t, .30], [t + .22, .30]].flatMap(([t, u]) => [at(t, u, i * h), at(t, u, z1 - .02)]), [[0, 4, 5, 1], [0, 1, 3, 2], [4, 6, 7, 5]]); K.add(DARK, [[t - .015, z1 - .02], [t - .015, z1], [t + .22, z1]].flatMap(([t, q]) => [at(t, -.30, q), at(t, .30, q)]), [[0, 1, 3, 2], [2, 3, 5, 4]]); } for (const u of [-.32, .32]) K.tube('metal', [[x, y + u, F + .85], [x + e * n * .2, y + u, min(z + .85, H - .5)]], .016, 5); }

  // ── 駕駛室 ──
  /** 車頭裡面從 z0 到 z1、左右 w 這麼寬的東西，最前面能放到哪裡 */
  const room = (w, z0, z1) => { let x = 99; for (let i = 0; i <= 6; i++) for (const y of [0, w * .6, w]) x = min(x, face(y, z0 + (z1 - z0) * i / 6)); return x - .06; };
  const cab = cabOf(d), tone = TONES[cab.tone], T = Object.fromEntries(Object.entries(tone).filter(([, v]) => typeof v === 'string').map(([q, v]) => [q, C(v)])), DIAL = C({ black: '#14181B', white: '#F2F2EC', cream: '#EFE3C2' }[cab.face]), RING = tone.brass ? BRASS : STEEL, ROOM = { wall: tone.wall, low: tone.wall, ceil: tone.ceil };
  /** 圓錶：錶圈、錶面、指針。at 的 t 朝司機的反方向 */
  const dial = (at, t, u, h, r) => { const c = at(t, u, h); K.cyl(RING, c, r, .03, 'X', 12); K.cyl(DIAL, [c[0] - .018, c[1], c[2]], r * .84, .008, 'X', 12); K.slab(cab.face === 'black' ? WHITE : DARK, [c[0] - .024, c[1]], -.005, .005, -.002, .002, c[2], c[2] + r * .7); };
  const grip = (at, t, u, h) => { rod('metal', at, [[t, u, h - .10], [t - .02, u, h]], .011, 5); if (cab.grip === 'ball') K.ball(DARK, at(t - .02, u, h + .015), [.03, .03, .03], 0, PI, 7, 4); else if (cab.grip === 'pistol') rod(DARK, at, [[t - .02, u, h - .02], [t - .05, u, h + .09]], .020, 6); else rod(cab.grip === 'wood' ? WOOD : DARK, at, [[t - .02, u - .07, h + .01], [t - .02, u + .07, h + .01]], .017, 6); };
  /** 台上的小東西，放在玻璃後面 */
  function toy(id, x, y, z) {
    const at = spot(x, y, z); if (id === 'watch') { K.cyl(WOOD, at(0, 0, .02), .05, .04, 'Z', 8); K.cyl(BRASS, at(0, 0, .09), .055, .02, 'X', 14); K.cyl(WHITE, at(0, 0, .09), .046, .026, 'X', 14); }
    if (id === 'card') { pad(WHITE, at, [[.03, .17], [.05, 0]], [[.02, .17], [.04, 0]], -.07, .07); pad(STEEL, at, [[-.03, .02], [.07, .02]], [[-.03, 0], [.07, 0]], -.08, .08); }
    if (id === 'cup') { K.cyl(C('#3E7F8C'), at(0, 0, .085), .036, .17, 'Z', 10, .042); K.cyl(STEEL, at(0, 0, .185), .036, .035, 'Z', 10); }
    if (id === 'fan') { K.cyl(WHITE, at(0, 0, .012), .055, .024, 'Z', 10); rod(WHITE, at, [[0, 0, .02], [0, 0, .13]], .010); K.torus(WHITE, at(0, 0, .19), .075, .007, 'X', 14, 4); K.cyl(C('#7FA3A8'), at(0, 0, .19), .055, .008, 'X', 3); K.cyl(WHITE, at(0, 0, .19), .018, .04, 'X', 7); }
    if (id === 'plant') { K.cyl(C('#C27B4F'), at(0, 0, .035), .034, .07, 'Z', 9, .046); for (const [t, u, h, r] of [[0, 0, .13, .055], [.02, .045, .10, .038], [-.01, -.045, .11, .04]]) K.ball(GREEN, at(t, u, h), [r, r, r * 1.1], 0, PI, 7, 4); }
    if (id === 'cat') { K.ball(WHITE, at(0, 0, .06), [.045, .052, .065], 0, PI, 8, 5); K.ball(WHITE, at(0, 0, .145), [.042, .048, .042], 0, PI, 8, 5); for (const u of [.03, -.03]) K.cyl(WHITE, at(0, u, .19), .016, .03, 'Z', 4, .002); rod(WHITE, at, [[0, .05, .08], [.02, .062, .18]], .014); K.cyl(RED, at(0, 0, .108), .040, .014, 'Z', 9); K.cyl(BRASS, at(.042, 0, .075), .018, .008, 'X', 8); }
  }
  /** 立式操縱台：斜面上兩個錶、一支大把手 */
  function stand(x, y, F, yaw) {
    const at = spot(x, y, F, yaw), e = cos(yaw) > 0 ? 1 : -1; pad(T.kick, at, [[-.17, 0], [-.17, .92], [.05, 1.10]], [[.17, 0], [.17, .92], [.17, 1.10]], -.36, .36, .02); pad(T.desk, at, [[-.20, .93], [.05, 1.125]], [[-.17, .90], [.07, 1.095]], -.38, .38); for (const [u, r] of [[.20, .075], [.02, .075], [-.16, .055]]) { const c = at(-.02, u, 1.16); K.cyl(RING, c, r, .05, 'X', 12); K.cyl(DIAL, [c[0] - e * .027, c[1], c[2]], r * .84, .008, 'X', 12); }
    K.cyl(BRASS, at(-.14, -.20, 1.02), .07, .05, 'Z', 12); rod(BRASS, at, [[-.14, -.20, 1.06], [-.24, -.10, 1.09]], .013); K.ball(cab.grip === 'wood' ? WOOD : DARK, at(-.24, -.10, 1.11), [.028, .028, .032], 0, PI, 7, 4);
  }
  /** 司機的椅子 */
  function helm(x, y, F, crew) {
    if (cab.chair === 'round') { K.cyl(T.chair, [x, y, F + .47], .17, .07, 'Z', 14); K.cyl('metal', [x, y, F + .23], .03, .44, 'Z', 7); K.cyl(DARK, [x, y, F + .015], .16, .03, 'Z', 12); if (crew) sit(x, y, F + .50, 0, 1, crew); return; }
    const p = crew ? 1 : 0; chair(x, y, F, 0, { w: .225, h: cab.chair === 'high' ? .86 : .60, head: false, mat: T.chair, back: false, p, crew: crew || undefined }); if (cab.chair === 'high') { const at = spot(x, y, F, 0, S); pad(T.chair, at, [[-.25, 1.14], [-.255, 1.30]], [[-.35, 1.14], [-.35, 1.30]], -.13, .13, .03); }
  }
  /** xb 是後面的隔間牆。crew：有沒有人在開 */
  function cabin(xb, F, top, crew = true) {
    F = max(F, 1.08); const w = wide - .13, z = F + .74, yd = .60, edge = y => min(face(y, F + .3), face(y, z), face(y, z + .06)) - .09, fx = min(room(w, F, F + .86), edge(yd)), kind9 = cab.desk; ground(xb, room(wide - .16, F, F + .5) - .06, F, wide - .10, 0); lining(xb, neck - .01, F, top, true, ROOM);
    // 後牆：門、配電箱、告示、掛著的外套
    bulkhead(xb, F, top, true, tone.wall, [1]); const at = spot(xb, 0, F); K.slab(C(tone.kick), [xb, 0], -1.06, -.56, .004, .13, F + .42, F + 1.62); for (const u of [-1.02, -.80]) plate(C(tone.wall), at, .134, u, u + .20, .48, 1.30); for (let i = 0; i < 5; i++) plate(C(['#B8322A', '#E8A23C', '#7F9A56', '#E8A23C', '#F3F0E6'][i]), at, .134, -1.00 + i * .08, -.955 + i * .08, 1.44, 1.49); for (const u of [-.83, -.61]) K.slab(DARK, [xb, 0], u - .012, u + .012, .13, .15, F + .84, F + .96);
    if (abs(wall(F + 1.5)) > 1.05) { K.slab(DARK, [xb, .98], -.05, .05, .004, .03, F + 1.60, F + 1.63); loft(C('#26364F'), spot(xb + .055, .98, F), [[0, .98, .035, .085], [0, 1.30, .045, .095], [0, 1.50, .040, .085], [0, 1.57, .02, .03]], 8); }
    // 台子：前緣跟著車頭的弧度，後緣照選的形狀
    const n = 10, rear = y => { const q = abs(y - yd); return kind9 === 'wide' ? fx - .34 - .20 * (y / w) ** 2 : kind9 === 'wrap' ? fx - .36 - .34 * max(0, min(1, (q - .30) / .30)) ** 1.5 * (q < .95 ? 1 : max(0, 1 - (q - .95) / .3)) : kind9 === 'stand' ? fx - .20 : fx - .42; }, ys = Array.from({ length: n + 1 }, (_, i) => -w + 2 * w * i / n), strip = (mat, f, g, smooth = false) => K.add(mat, ys.flatMap(y => [f(y), g(y)]), ys.slice(1).map((_, i) => [2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2]), smooth);
    strip(T.desk, y => [max(rear(y) + .1, edge(y)), y, z], y => [rear(y), y, z]); strip(T.desk, y => [rear(y), y, z], y => [rear(y) + .01, y, z - .05], true); strip(T.kick, y => [rear(y) + .035, y, z - .05], y => [rear(y) + .07, y, F], true); for (const s of [1, -1]) K.add(T.kick, [[rear(s * w), s * w, z], [edge(s * w), s * w, z], [edge(s * w), s * w, F], [rear(s * w) + .06, s * w, F]], [[0, 1, 2, 3]]);
    const hx = fx - (kind9 === 'stand' ? .10 : .20), p = spot(hx, yd, z), hood = (a, b, h) => { a = max(a, -w - yd + .02); b = min(b, w - yd - .02); pad(T.panel, p, [[-.10, .0], [-.075, h * .75], [-.105, h]], [[.12, .0], [.09, h * .6], [.0, h + .012]], a, b, .02); };
    if (kind9 === 'stand') { stand(hx - .16, yd - .02, F, 0); }
    else if (cab.dash === 'dials') { hood(-.52, .46, .17); for (const u of [-.40, -.25, -.10, .05, .20, .35]) if (yd + u < w - .07) dial(p, -.095, u, .085, .058); }
    else if (cab.dash === 'dome') { hood(-.50, .46, .13); K.cyl(T.panel, p(-.02, 0, .12), .15, .16, 'X', 16); dial(p, -.11, 0, .13, .125); for (const u of [-.36, -.22, .24]) dial(p, -.095, u, .07, .045); }
    else if (cab.dash === 'glass') { hood(-.72, .50, .22); plate('cscreen', p, -.108, -.68, .44, .03, .20, .006); }
    else { const s = cab.dash === 'screens' ? [-.42, -.07, .28] : [-.30, .06]; hood(-.62, .46, .10); for (const u of s) { pad(DARK, p, [[-.115, .05], [-.09, .24]], [[-.075, .05], [-.05, .24]], u - .155, u + .155, .012); plate('cscreen', p, -.119, u - .135, u + .135, .07, .22, .021); } if (cab.dash === 'mix') for (const u of [.30, -.54]) dial(p, -.10, u, .10, .062); }
    if (kind9 !== 'stand') { const g = spot(rear(yd) + .10, yd, z); for (const u of cab.stick === 'two' ? [.28, -.28] : cab.stick === 'one' ? [.26] : [-.26]) grip(g, 0, u, .13); if (cab.stick === 'set') K.cyl(DARK, g(0, .24, .02), .03, .03, 'Z', 8); }
    // 無線電、電話、台上小物；前窗上緣的遮陽板
    const rx = y => edge(y) - .10; K.slab(PANEL, [rx(-.05) - .02, -.10], -.10, .10, -.07, .07, z, z + .10); rod(DARK, spot(rx(-.05) - .10, -.10, z), [[0, -.07, .13], [0, .07, .13]], .022, 6);
    for (const [i, id] of cab.toys.filter(q => q !== 'charm').entries()) toy(id, rx(-.38 - i * .28), -.38 - i * .28, z); const zt = min(top - .05, up(N.glass[0]) + N.glass[1] / 2 + .02), vx = y => min(face(y, zt), face(y, zt - .1)) - .11;
    for (const y of [.54, -.54]) { const x = min(vx(y + .3 * sign(y)), vx(y)), q = spot(x, y, zt); pad(T.frame, q, [[.0, .0], [-.05, -.15]], [[-.018, .0], [-.068, -.15]], -.30, .30); }
    if (cab.toys.includes('charm')) { const x = vx(0) - .02, q = spot(x, -.12, zt); rod(BRASS, q, [[0, 0, 0], [0, 0, -.14]], .004, 4); pad(RED, q, [[.01, -.13], [.012, -.24]], [[-.01, -.13], [-.012, -.24]], -.035, .035); plate(BRASS, q, .014, -.012, .012, -.22, -.15); }
    lights(xb + .02, min(xb + .55, neck - .05), top, [0]); const sx = min(xb + (kind9 === 'stand' ? .30 : .42), rear(yd) - .12); helm(sx, yd, F, crew ? { crew: true, hold: [[.32, .16, .30], [.32, -.16, .30]] } : null);
  }

  // ── 照車種排 ──
  if (loco) {
    if (hoods) { // 前後的機器罩伸進駕駛室一點，用機器櫃包起來；前窗在罩頂上面，椅子墊高才看得過去
      const w = neck - .1, F = 1.12, [hw, hz] = d.form === 'croc' ? [.83, 2.20] : [1.01, 2.38], x0 = neck - .36; ground(-w, w, F, wide, 0); lining(-w, w, F, top0, true, ROOM); K.slab(T.kick, [0, -.30], -.42, .42, -w * .42, w * .42, F, F + .84); K.slab(T.desk, [0, -.30], -.44, .44, -w * .43, w * .43, F + .84, F + .88); for (let i = 0; i < 4; i++) K.slab(C(['#B8322A', '#E8A23C', '#7F9A56', '#F3F0E6'][i]), [-w * .3 + i * w * .2, -.30], -.03, .03, -.03, .03, F + .88, F + .91);
      for (const e of [1, -1]) { K.slab(T.kick, [e * (x0 + .15), 0], -hw, hw, -.15, .15, F, hz - .03); K.slab(T.desk, [e * (x0 + .14), 0], -hw - .01, hw + .01, -.17, .17, hz - .03, hz); for (const u of [-.55, -.05]) K.slab(T.panel, [e * (x0 - .005), e * u], -.22, .22, -.008, .008, F + .12, F + .86); stand(e * (x0 - .18), e * .62, F, e > 0 ? 0 : PI); loft(RED, spot(e * (x0 - .08), -e * .95, F), [[0, .0, .06, .06], [0, .42, .06, .06], [0, .50, .02, .02]], 7); }
      lights(-w, w, top0, [0]); toyRow(x0 + .16, -.55, hz); K.slab(T.kick, [x0 - .66, .66], -.36, .36, -.30, .34, F, F + .26); K.slab(DARK, [x0 - .66, .66], -.38, .38, -.32, .36, F + .26, F + .28); helm(x0 - .62, .66, F + .28, { crew: true, hold: [[.32, .05, .16], [.34, -.12, .16]] }); return seats;
    }
    const F = up(N.glass[0]) - N.glass[1] / 2 - .92; for (const back of [false, true]) { K.flip = back; const s = seats.length; cabin(neck - 1.58, F, top0, !back); if (back) seats.length = s; K.flip = false; } return seats;
  }
  function toyRow(x, y, z) { for (const [i, id] of cab.toys.filter(q => q !== 'charm').entries()) toy(id, x, y - .22 + i * .22, z); }
  if (kind === 'open') { const m = Math.round(7 * (long > 1 ? 2 : 1)); for (const s of [1, -1]) for (let i = 0; i < m; i++) { const x = -tip + .85 + (2 * tip - 1.6) * i / (m - 1); for (const y of [.52, 1.02]) sit(x, s * y, 1.445, 0, .5); } return seats; }

  const F = hsr && !two ? 1.28 : 1.10, front = role !== 'mid', perch = front && N.perch, a = x0, b = !front ? tip - .12 : nose ? neck - .40 : perch ? neck - .02 : neck - (two ? .74 : .60);
  if (two) {
    const lo = .52, hi = max(2.06, DBL.up - 1.01), mid = hi - .10, u = max(a, -well + .07), v = min(b, well - .07), deep = doors.some(x => abs(x) + dw / 2 < well);
    ground(u, v, lo); dressing(lining(u, v, lo, mid)); lights(u, v, mid); rows(u, v, lo, { skip: deep, h: .62, pitch: .86 }); for (const x of [u, v]) bulkhead(x, lo, mid, false);
    for (const [p, q, e] of [[a, u, -1], [v, b, 1]]) if (q - p > .3) { ground(p, q, 1.12); lining(p, q, 1.12, mid); lights(p, q, mid, [0]); if (q - p > 1.35) stairs(e > 0 ? p + .10 : q - .10, -.78, 1.12, mid - .02, e); for (const s of [1, -1]) K.tube('metal', [[e > 0 ? p + .06 : q - .06, s * .40, 1.12], [e > 0 ? p + .06 : q - .06, s * .40, mid]], .017, 6); }
    K.slab(C(look.floor), [0, 0], -wide, wide, a, b, mid, hi); K.slab(C(look.aisle), [0, 0], -.30, .30, a, b, hi, hi + .008); dressing(lining(a, b, hi, top0)); lights(a, b, top0); rows(a, b, hi, { skip: false, h: .64 }); bulkhead(a, hi, top0, true, look.end, [1]); bulkhead(b, hi, top0, true, look.end, [-1]); bulkhead(a, 1.12, mid, true, look.end, [1]); if (b > v) bulkhead(b, 1.12, mid, true, look.end, [-1]);
  } else if (kind === 'dome') {
    const g = 1.62 * long, deck = min(2.12, H - 1.38), y9 = min(.99, half(deck + 1.24) - .24); ground(a, b, F); dressing([...lining(a, -g, F, top0), ...lining(g, b, F, top0)]); dressing(lining(-g, g, F, H - rt * .5, false), 'shut'); lights(a, -g - .1, top0); lights(g + .1, b, top0); const w9 = wall(deck) - .07; K.slab(C(look.low), [0, 0], -w9, w9, -g, g, F, deck - .02); K.slab(C(look.aisle), [0, 0], -w9, w9, -g, g, deck - .02, deck);
    for (const x of [-g, g]) { K.slab(C(look.end), [x, 0], -wall(H) - .02, wall(H) + .02, -.02, .02, top0, H - .02); K.tube('metal', [[x * .985, -wall(H) + .06, H - .02], [x * .985, wall(H) - .06, H - .02]], .018, 6); } if (b - g > 1.3) stairs(g + 1.02, 0, F, deck, -1); if (-g - a > 1.3) stairs(-g - 1.02, 0, F, deck, 1);
    rows(a, -g - 1.0, F, { p: .3 }); rows(g + 1.0, b, F, { p: .3 }); rows(-g, g, deck, { ys: [-y9, .47 - y9, y9 - .47, y9], skip: false, h: .60, pitch: .84, p: .6 }); bulkhead(a, F, top0, true, look.end, [1]); bulkhead(b, F, top0, true, look.end, [-1]);
  } else {
    ground(a, perch ? neck + .1 : b, F); const own = lining(a, b, F, top0); lights(a, b, top0); if (kind !== 'bag') dressing(own, kind === 'sleep' || kind === 'diner' ? 'drape' : kind === 'view' || kind === 'tail' ? 'none' : undefined); const shelf = min(top0 - .34, max(F + 1.70, ...own.map(h => h[4] + .10)));
    if (kind === 'diner') { const w = a + (b - a) * .26; bulkhead(w, F, top0); galley(a, w, F); const n = max(1, Math.round((b - w - .3) / 1.78)); for (let i = 0; i < n; i++) for (const s of [1, -1]) dining(w + .15 + (i + .5) * (b - w - .3) / n, s * .82, F); }
    else if (kind === 'sleep') berths(a, b, F);
    else if (kind === 'bag') luggage(a, b, F);
    else if (kind === 'view') { const n = floor((b - a - .4) / 1.12), s0 = a + .5 + (b - a - .4 - n * 1.12) / 2; for (let i = 0; i < n; i++) for (const s of [1, -1]) { const x = s0 + i * 1.12; if (byDoor(x, .2)) continue; sofa(x, s * .70, F, s * 1.0); teapoy(x + .54, s * 1.04, F); } for (const s of [1, -1]) K.tube('metal', [[a + .2, s * (wall(F + .82) - .04), F + .82], [b - .2, s * (wall(F + .82) - .04), F + .82]], .014, 5); }
    else if (kind === 'tail') { K.slab(C(look.floor), [0, 0], -.98, .98, -tip + .42, a, F - .05, F); for (const y of [-.72, 0, .72]) sofa(-tip + (y ? 1.45 : 1.15), y, F, PI + y * .5, { p: .6 }); teapoy(a + 1.35, 0, F, .26, .50); for (const s of [1, -1]) sofa(a + 1.35, s * .70, F, -s * PI / 2, { w: .40 }); rows(a + 2.1, b, F, { ys: [-.95, .95], w: .27, pitch: 1.05 }); K.tube(BRASS, [-.8, -.4, 0, .4, .8].map(y => [-tip + .30 + .42 * y * y, y, F + .86]), .016, 6); }
    else if (bench) benches(a, b, F, top0);
    else {   // 車端的門跟客室中間有一道隔間
      const p = [a, b], lone = doors.filter(x => x > a && x < b); for (const x of lone) { if (x - a < 1.3 && lone.length > 1 || x - a < .9) p[0] = max(p[0], x + dw / 2 + .11); else if (b - x < 1.3 && !perch) p[1] = min(p[1], x - dw / 2 - .11); }
      if (p[0] > a) bulkhead(p[0], F, top0); if (p[1] < b) bulkhead(p[1], F, top0); rows(p[0], p[1], F); rack(p[0] + .08, p[1] - .08, shelf, top0 - shelf - .06);
      for (const x of lone) if (x > p[0] && x < p[1]) for (const e of [1, -1]) for (const s of [1, -1]) { const q = x + e * (dw / 2 + .11), y = wall(F + .5); K.slab(C(look.end), [q, s * (y - .24)], -.24, .24, -.012, .012, F, F + 1.02); K.tube('metal', [[q, s * (y - .50), F], [q, s * (y - .50), top0]], .017, 6); }
    }
    if (kind !== 'tail') bulkhead(a, F, top0, true, look.end, [1]); if (!perch) bulkhead(b, F, top0, true, look.end, [-1]);
    if (perch) { const t = room(.86, F - .06, F + .1); K.slab(C(look.floor), [0, 0], -.86, .86, neck, t, F - .05, F); for (const y of [-.50, .50]) sofa(min(neck + .25, t - .42), y, F, 0, { p: .8 }); teapoy(min(neck + .40, t - .20), 0, F, .14, .50); }
  }
  if (front && !nose && !perch) { const [g, h] = [up(N.glass[0]) - (two ? .16 : 0), N.glass[1] + (two ? .14 : 0)], f = g - h / 2 - .92; cabin(b + .02, f, top0); }
  return seats;
}
