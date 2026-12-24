// 觀光列車「海風號」「山嵐號」的客室。兩列都由 EMU500 改造：外側兩對車門留著，中間那對改成落地窗，
// 長椅換成圓桶椅、四人沙發、面窗長檯與拱形隔屏。底子只留地板、車門、端牆與隔間，其餘照官方座位配置圖重做。
// 海風號是第 4 車、山嵐號是第 1 車，都是駕駛室在前面的那一節。座標：地板 y=0，z 往車頭是負的；d 沿行車方向，d=-z。
import { face, sweep, ring, seedOf, blind } from './coach.mjs';
export { seedOf, blind };
export const key = 'lounge';
const PI = Math.PI, WALL = 1.296, TOP = 1.775, CEIL = 2.10, GLASS = 1.334, HIGH = .455, EDGE = .32;
const lerp = (a, b, t) => a + (b - a) * t, clamp = x => Math.min(1, Math.max(0, x));

// 家具：[側 -1 左 1 右, 種類, d, 長…]。four 四人對坐、two 兩張圓椅對坐、tub 面窗圓椅、turn 斜放圓椅（f 是朝車頭或車尾）、desk 窗邊長檯、delta 三角桌
const HAI = [
  [-1, 'four', -8.17], [1, 'two', -8.16],
  [-1, 'cabinet', -4.21, 1.48], [-1, 'arch', -3.39], [-1, 'four', -2.06], [-1, 'stool', -.33], [-1, 'stool', .45], [-1, 'four', 2.175], [-1, 'arch', 3.46], [-1, 'cabinet', 4.28, 1.48],
  [1, 'cabinet', -4.52, .91], [1, 'desk', -2.61, 2.77], [1, 'tub', -3.61], [1, 'tub', -2.62], [1, 'tub', -1.62], [1, 'side', -.52], [1, 'tub', .10], [1, 'desk', 2.62, 2.77], [1, 'tub', 1.62], [1, 'tub', 2.63], [1, 'tub', 3.62], [1, 'cabinet', 4.55, .86]
], SHAN = [
  [1, 'four', -8.39], [-1, 'two', -8.39],
  [1, 'table', -4.69], [1, 'face', -3.89, -1], [1, 'arch', -3.41], [1, 'four', -2.14], [1, 'stool', -.41], [1, 'stool', .38], [1, 'four', 2.095], [1, 'arch', 3.37], [1, 'face', 3.85, 1], [1, 'table', 4.61],
  [-1, 'cabinet', -4.34, 1.49], [-1, 'turn', -2.81, 1], [-1, 'delta', -2.195], [-1, 'turn', -1.55, -1], [-1, 'tub', -.03], [-1, 'side', .67], [-1, 'turn', 1.52, 1], [-1, 'delta', 2.145], [-1, 'turn', 2.79, -1], [-1, 'cabinet', 4.29, 1.46]
];
export const CARS = {
  haifeng: { leaf: 0xc9d3d0, name: '海風號（EMU500 改造）', plan: HAI, aisle: .09, wall: 0xb4bebb, duct: 0xadbcbb, roof: 0xb4c9cf, end: 0x949f9e, warm: 0xf0d2aa, joint: 0x87928f, cloth: 0x436b76, floor: 0x86867f, top: 0xeeece8, rim: 0x40343a, post: 0x56a08a, box: 0x5ba48d, lid: 0xb3c8d2, gold: 0xb39b74, ring: 0xc7ccca, stars: .12, glow: 0xff9d3a },
  shanlan: { leaf: 0xd3d5bd, name: '山嵐號（EMU500 改造）', plan: SHAN, aisle: -.09, wall: 0xbcbd8a, duct: 0xbfc08d, roof: 0xcfd196, end: 0xb6b886, warm: 0xf8f3d6, joint: 0x9ea188, cloth: 0x568c68, floor: 0x989082, top: 0xf4f2ee, rim: 0xc6a266, post: 0x5b8270, box: 0x8fb0a7, lid: 0xaec7c5, gold: 0x9c8465, ring: 0xc9cbb4, stars: .9, glow: 0xffa53c }
};
// 每側五扇窗加車尾一扇：[d, 寬, 下緣]。正中那扇是原本的車門，開到接近地板
export const WINDOWS = [[-8.18, 1.16, .85], [-4.2, 1.16, .85], [-2.07, 1.16, .85], [.03, 1.24, .30], [2.14, 1.16, .85], [4.3, 1.16, .85]], SILL = 1.725, DOORS = [-6.27, 6.41];
const yawOf = (fx, fd) => Math.atan2(fx, -fd);
// 每張椅子：[x, d, 朝向, 幾人座]
export function chairs(S) {
  const L = [];
  for (const [s, kind, d, a] of S.plan) {
    if (kind === 'four') for (const e of [-1, 1]) L.push([s * .725, d + e * .785, yawOf(0, -e), 2, s]);
    else if (kind === 'two') for (const e of [-1, 1]) L.push([s * .90, d + e * .80, yawOf(0, -e), 1, s]);
    else if (kind === 'tub') L.push([s * .64, d, yawOf(s, 0), 1, s, 1]);
    else if (kind === 'turn') L.push([s * .70, d, yawOf(s * .72, a * .69), 1, s, 1]);
    else if (kind === 'face') L.push([s * .56, d, yawOf(0, a), 1, s]);
  }
  return L;
}
// 給乘客模組的座位表。面窗的座位起身要繞過椅子，坐下就一路坐到終點（rise 大於 0 的座位不參加中途上下車）
export function table(id) {
  const S = CARS[id], seats = [], end = 10.04;
  for (const [x, d, yaw, n, f, stay] of chairs(S)) for (const e of n > 1 ? [-1, 1] : [0]) {
    const c = Math.cos(yaw), t = Math.sin(yaw), back = n > 1 ? -.04 : -.02;
    seats.push({ i: seats.length, x: x + t * back + c * e * .27, d: d - c * back + t * e * .27, f, yaw, bench: false, id: id + '-' + (seats.length + 1), h: HIGH, rise: stay ? 1e-4 : 0 });
  }
  return { id, kind: 'local', cap: 8, W: 1.319, H: CEIL, d0: -end, end, doors: DOORS, gap: 1.2, doorH: 1.86, seatY: HIGH, depth: .454, partition: 0, aisle: S.aisle, origin: { x: 0, d: 8.92 }, cam139: { x: 0, d: -5.808 }, seats, holds: [], stands: [],
    leaves: [-1, 1].flatMap(f => DOORS.flatMap((d, door) => [-1, 1].map(dir => ({ f, door, d, start: d + dir * .303, dir, size: .612, stroke: .616, plug: false })))), decks: [] };
}

// 接在內裝材質的編號後面：25 絨布、26 地毯、27 穿孔天花板、28 牆板、29 人造石桌面
export const CLOTH = `
  if(t6==25.){
   float rim6=1.-abs(dot(d6,n6)),nap6=noise6(flat6*vec2(7.,9.));
   outgoingLight=base6*(.90+.14*nap6+(hash6(floor(flat6*380.))-.5)*.20*clamp(1.5-length(fwidth(flat6))*300.,0.,1.)+.60*rim6*rim6*rim6);
  }else if(t6==26.){
   vec2 q=P6.xz*vec2(62.,17.),aa=fwidth(q);q.y+=floor(q.x)*.5;vec2 c=floor(q);float h=hash6(c),far6=clamp(max(aa.x,aa.y)*1.3-.25,0.,1.);
   outgoingLight=base6*mix(mix(.86,1.05,smoothstep(.2,.8,h)),.955,far6)*(.95+.10*noise6(P6.xz*vec2(2.,1.3)))*(1.+(hash6(floor(P6.xz*300.))-.5)*.16*clamp(1.5-aa.x*2.,0.,1.));
  }else if(t6==27.){
   // 小孔排成一片一片，有些透出後面的燈
   vec2 q=P6.xz/vec2(.036,.058),aa=fwidth(q),c=floor(q),f=(fract(q)-.5)*vec2(.034,.062);float h=hash6(c),near6=in6D.x>.5?exp(-pow((P6.x-.30*sin(P6.z*.85+.6))/.30,2.))*(.62+.5*noise6(c*vec2(.2,.16))):noise6(vec2(c.x*.31,c.y*.035)+4.)*.82;
   float w6=max(fwidth(P6.x),fwidth(P6.z)),hole=smoothstep(.0068+w6,.0068-w6,length(f*vec2(1.,.62)))*step(1.12-near6*.95,h)*clamp(1.5-max(aa.x,aa.y)*1.5,0.,1.);
   vec3 k6=hash6(c+9.)<in6D.x?vec3(1.10,1.06,.96):base6*.42;
   outgoingLight=mix(base6,k6,hole);
  }else if(t6==28.){
   outgoingLight=base6*(.985+.05*(noise6(flat6*vec2(120.,130.))-.5)*clamp(1.4-length(fwidth(flat6))*90.,0.,1.));
   // 越靠近牆頂的燈槽越暖
   if(side6>1.2&&P6.y<1.79)outgoingLight+=(in6D.x>.5?vec3(.16,.15,.09):vec3(.20,.12,.03))*LIT6*exp((P6.y-1.79)*6.5);
  }else if(t6==29.){
   float f6=pow(1.-clamp(-dot(d6,n6),0.,1.),3.);outgoingLight=base6*(.98+.05*noise6(flat6*vec2(6.,9.)))+vec3(.20,.21,.22)*f6;
  }
  // 燈在車頂`;

// ── 造形工具 ──
// 一格一格的曲面：P(i,j) 給 [x,y,z,nx,ny,nz]，三角形照法線翻到正面
function grid(k, n, m, P, hex, type) {
  const o = k.p.length / 3, G = []; k.col.setHex(hex);
  for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const q = P(i, j); G.push(q); k.put(...q, type * 4 + .5, .5); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const a = j * (n + 1) + i, q = [a, a + 1, a + n + 2, a + n + 1];
    for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) {
      const [A, B, C] = t.map(v => G[v]), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...c);
      if (l < 1e-9) continue; const s = c[0] * (A[3] + B[3] + C[3]) + c[1] * (A[4] + B[4] + C[4]) + c[2] * (A[5] + B[5] + C[5]); k.i.push(...(s < 0 ? [t[0], t[2], t[1]] : t).map(e => o + e));
    }
  }
}
// 圓角多邊形，回傳 [a, b, 法線 a, 法線 b]，頭尾不重複
function poly(P, R, n) {
  const out = [], c = P.reduce((s, p) => [s[0] + p[0] / P.length, s[1] + p[1] / P.length], [0, 0]);
  P.forEach((B, i) => {
    const A = P[(i + P.length - 1) % P.length], C = P[(i + 1) % P.length], un = (p, q) => { const l = Math.hypot(p[0] - q[0], p[1] - q[1]); return [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; }, u = un(A, B), v = un(C, B), r = Math.max(.002, Array.isArray(R) ? R[i] : R);
    const half = Math.acos(u[0] * v[0] + u[1] * v[1]) / 2, m = un([u[0] + v[0], u[1] + v[1]], [0, 0]), O = [B[0] + m[0] * r / Math.sin(half), B[1] + m[1] * r / Math.sin(half)], side = (e, w) => { const q = [e[1], -e[0]]; return q[0] * (B[0] - c[0]) + q[1] * (B[1] - c[1]) > 0 && q[0] * w[0] + q[1] * w[1] < 0 || q[0] * w[0] + q[1] * w[1] < 0 ? q : [-q[0], -q[1]]; };
    const a = side(u, v), b = side(v, u); let t0 = Math.atan2(a[1], a[0]), dt = Math.atan2(b[1], b[0]) - t0; dt = Math.atan2(Math.sin(dt), Math.cos(dt));
    for (let j = 0; j <= n; j++) { const t = t0 + dt * j / n; out.push([O[0] + r * Math.cos(t), O[1] + r * Math.sin(t), Math.cos(t), Math.sin(t)]); }
  });
  return out;
}
const box4 = (w, d, x = 0, z = 0) => [[x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2], [x - w / 2, z - d / 2]];
// 平放的厚板：側面、收圓的上緣、頂面
function slab(k, L, y0, y1, r, top, side, type, kind = type) {
  const n = L.length, at = i => L[i % n];
  grid(k, n, 1, (i, j) => { const q = at(i); return [q[0], j ? y1 - r : y0, q[1], q[2], 0, q[3]]; }, side, type);
  grid(k, n, 2, (i, j) => { const q = at(i), t = j / 2 * PI / 2, e = r * (1 - Math.cos(t)); return [q[0] - q[2] * e, y1 - r + r * Math.sin(t), q[1] - q[3] * e, q[2] * Math.cos(t), Math.sin(t), q[3] * Math.cos(t)]; }, side === top ? top : side, type);
  const o = k.p.length / 3; k.col.setHex(top); for (const q of L) k.put(q[0] - q[2] * r, y1, q[1] - q[3] * r, 0, 1, 0, kind * 4 + .5, .5);
  const a = L[0], b = L[1], c = L[(n / 2) | 0], up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; for (let i = 1; i < n - 1; i++) k.i.push(...up ? [o, o + i, o + i + 1] : [o, o + i + 1, o + i]);
}
// 牆上開一個圓角的洞：洞的四角各自對到外框的四角。M(u, v) 把牆面座標換成車廂座標
function pierce(k, M, N, [u0, u1, v0, v1], [u, v, w, h, r], n, hex, type) {
  const H = poly([[u + w / 2, v + h / 2], [u - w / 2, v + h / 2], [u - w / 2, v - h / 2], [u + w / 2, v - h / 2]], r, n), C = [[u1, v1], [u0, v1], [u0, v0], [u1, v0]];
  for (let q = 0; q < 4; q++) {
    for (let j = 0; j < n; j++) { const a = H[q * (n + 1) + j], b = H[q * (n + 1) + j + 1]; face(k, [M(a[0], a[1]), M(...C[q]), M(...C[q]), M(b[0], b[1])], N, hex, type); }
    const a = H[q * (n + 1) + n], b = H[(q + 1) % 4 * (n + 1)]; face(k, [M(a[0], a[1]), M(...C[q]), M(...C[(q + 1) % 4]), M(b[0], b[1])], N, hex, type);
  }
}
// 圍著坐的椅殼：從右扶手繞過椅背到左扶手，扶手端收圓。人面向 +z
function shell(k, w, dp, hex, q) {
  const t = .10, a = w / 2 - t / 2, zb = -dp / 2 + t / 2, zf = dp / 2 - .17, r = Math.min(a, .29), P = [], arc = (cx, cz, t0) => { for (let i = 0; i <= q; i++) { const e = t0 + i / q * PI / 2; P.push([cx + r * Math.cos(e), cz - r * Math.sin(e), Math.cos(e), -Math.sin(e), 1]); } };
  for (const [e, m] of [[.045, 0], [.036, .5], [.018, .86]]) P.push([a, zf + e, 1, 0, m]); P.push([a, zf, 1, 0, 1]); if (zf - (zb + r) > .1) P.push([a, (zf + zb + r) / 2, 1, 0, 1]);
  arc(a - r, zb + r, 0); arc(-(a - r), zb + r, PI / 2); if (zf - (zb + r) > .1) P.push([-a, (zf + zb + r) / 2, -1, 0, 1]); P.push([-a, zf, -1, 0, 1]); for (const [e, m] of [[.018, .86], [.036, .5], [.045, 0]]) P.push([-a, zf + e, -1, 0, m]);
  const cut = q > 3 ? [[1, 0, 0, 1, 0], [1, 1, -.045, 1, .1], [.72, 1, -.012, .7, .7], [0, 1, 0, 0, 1], [-.72, 1, -.012, -.7, .7], [-1, 1, -.045, -1, .1], [-1, 2, 0, -1, 0]] : [[1, 0, 0, 1, 0], [1, 1, -.03, .8, .5], [0, 1, 0, 0, 1], [-1, 1, -.03, -.8, .5], [-1, 2, 0, -1, 0]];
  grid(k, P.length - 1, cut.length - 1, (i, j) => { const p = P[i], c = cut[j], up = clamp((zf - p[1]) / (zf - zb)), h = lerp(.605, .755, up * up * (3 - 2 * up)) - (1 - p[4]) * .03, y = c[1] === 0 ? .175 : c[1] === 2 ? .36 : h + c[2], o = c[0] * t / 2 * p[4], f = 1 - p[4], l = Math.hypot(c[3], c[4], f) || 1; return [p[0] + p[2] * o, y, p[1] + p[3] * o, (p[2] * c[3]) / l, c[4] / l, (p[3] * c[3] + f) / l]; }, hex, 25);
}

export function build({ T, b, k, room, group, main, book, doors, straps, spec: S, tier, undo, seed = 7 }) {
  const fine = tier !== 'light', q = { fine: 6, standard: 4, light: 2 }[tier], seg = { fine: 14, standard: 9, light: 6 }[tier], F = room.floor = 0;
  const at = (x, y, z) => new T.Matrix4().makeTranslation(x, y, z), ry = a => new T.Matrix4().makeRotationY(a), put = (x, d, a = 0) => k.at(at(x, 0, -d).multiply(ry(a))), home = () => k.at(null), near = (a, c, e) => Math.abs(a - c) < e;
  const rnd = (s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x6d2b79f5 | 0, (s >>> 0) / 4294967296))(seed);
  const away = o => { if (!o.visible) return; o.visible = false; undo.push(() => { o.visible = true; }); }, colors = o => [...o.runs.keys()];

  // ── 底子：只留地板、外側兩對車門的門框、端牆與駕駛室後面的隔間 ──
  const edge = z => DOORS.some(d => Math.abs(z + d) < .74), slab0 = b.pick(0x6c9881), rooms = b.pick(0xd5d5ce, p => p.h > 1.9 && p.d > 1.5), walls = b.pick(0xe4e0d5, p => p.h > .2);
  const keep = new Set([...slab0, ...rooms, ...walls.filter(p => p.z < -7.0 && p.d > 2 || p.w > 2 && p.z > 0 || edge(p.z) && p.d < 1.25 && p.h < .4), ...b.pick(colors(b), p => p.z > 9.8 && Math.abs(p.x) < .5),
    ...b.pick(colors(b), p => edge(p.z) && Math.abs(p.x) > 1.15 && (p.h > 1.7 || p.y < .03 || p.y > 1.86 && p.d > 1) && !walls.includes(p))]);
  for (const h of colors(b)) b.hide(b.pick(h, p => !keep.has(p)));
  for (const s of straps) away(s.mesh); for (const g of group.parent.children) for (const o of g.children) if (o.isMesh && o !== main && !doors.includes(o)) { const m = o.material; if (m.isMeshBasicMaterial && !o.isInstancedMesh && o.geometry.attributes.position.count < 400 || o.name === '內裝細修') away(o); }
  // 中間那對車門拆掉；舊的窗玻璃收掉，下面照新的窗重做
  // 外側兩對的門扇換成細長窗，跟車外看到的一樣；門縫的膠條、門底的踢腳板沿用
  const leaf = { y: .985, w: .27, h: 1.42 };
  for (const o of doors) {
    const p = book(o), all = p.pick(colors(p)), t = new k.constructor(), s = Math.sign(all[0].x); p.hide(all.filter(e => Math.abs(e.z + .07) < .8));
    for (const d of DOORS) {
      const L = all.filter(e => Math.abs(e.z + d) < .8); if (!L.length) continue; const z0 = Math.min(...L.map(e => e.lo[2])), z1 = Math.max(...L.map(e => e.hi[2])), z = (z0 + z1) / 2, big = L.reduce((a, e) => e.h * e.d > a.h * a.d ? e : a);
      p.hide(L.filter(e => !(e.h > 1.7 && e.d < .08) && e.hi[1] > .22)); pierce(t, (u, v) => [s * 1.353, v, u], [-s, 0, 0], [z0, z1, 0, 1.86], [z, leaf.y, leaf.w + .05, leaf.h + .05, .12], fine ? q : 2, S.leaf, 0);
      ring(t, s, 1.350, leaf.y, z, leaf.w, leaf.h, .026, .095, .034, 0x23282a, 0x14181a, fine ? q : 2); { const e = z > -d ? 1 : -1; t.box(s * 1.372, .93, (e > 0 ? z0 : z1) + e * .011, .062, 1.85, .022, 0x151b1d, 4); }
    }
    const m = t.mesh(o.material); o.add(m); m.updateMatrixWorld(true); undo.push(() => { m.removeFromParent(); m.geometry.dispose(); });
  }
  let pane = null; for (const g of group.parent.children) for (const o of g.children) {
    if (!o.isMesh || !o.material.uniforms?.room135) continue; const A = o.geometry.attributes.position, old = A.array.slice(), lone = A.count === 12 || A.count === 18, X = Math.abs(A.getX(0)); if (X < 1.25 || !lone && A.count !== 40 && A.count !== 30) continue;
    if (A.count === 40) pane = o; const w = lone && A.count / 3, s = Math.sign(A.getX(0));
    for (let i = 0; i < A.count; i++) { if (!lone) { A.setXYZ(i, X, 0, 0); continue; } let a = 9, e = -9; for (let j = i - i % w; j < i - i % w + w; j++) { const z = old[j * 3 + 2]; a = Math.min(a, z); e = Math.max(e, z); } const c = (a + e) / 2, z = Math.abs(c + .07) < .8 ? null : c, up = A.getY(i) > 1.32;
      if (z === null) A.setXYZ(i, X, 0, 0); else A.setXYZ(i, s * X, leaf.y + (up ? .5 : -.5) * (leaf.h - .01), z + Math.sign(old[i * 3 + 2] - c) * (leaf.w - .01) / 2); } A.needsUpdate = true; undo.push(() => { A.array.set(old); A.needsUpdate = true; });
  }

  // ── 地板、牆 ──
  b.tint(slab0, S.floor, 26); b.tint(walls.filter(p => p.w < 1), S.wall, 28); b.tint(walls.filter(p => p.w > 1), S.end, 28); b.tint(rooms, S.end, 28); b.tint(b.pick(0xb6b8af, p => keep.has(p)), S.joint); b.tint(b.pick(0xa0adab, p => keep.has(p)), S.wall, 28);
  const span = [[-9.98, -7.0], [-5.55, 5.69]], n = fine ? q : 2, quads = [];
  for (const s of [-1, 1]) for (const [a, e] of span) {
    const W = WINDOWS.filter(w => w[0] > a && w[0] < e), cuts = [a, ...W.slice(1).map((w, i) => (w[0] + W[i][0]) / 2), e], M = (u, v) => [s * WALL, v, -u];
    W.forEach(([d, w, low], i) => {
      const h = SILL - low, y = (SILL + low) / 2; pierce(k, M, [-s, 0, 0], [cuts[i], cuts[i + 1], F, TOP], [d, y, w + .05, h + .05, .15], n, S.wall, 28);
      ring(k, s, WALL - .004, y, -d, w, h, .042, .125, .040, S.ring, 0x1a1d1f, n); quads.push([s, d, y, w - .01, h - .01]);
      for (const c of [d - w / 2 - .17, d + w / 2 + .17]) k.box(s * (WALL - .002), TOP / 2, -c, .006, TOP, .011, S.joint, 0);
      if (low < .5) for (const c of [-1, 1]) rail(s, d + c * (w / 2 + .10), .62, 1.42);
    });
    // 牆頂的燈槽
    face(k, [[s * WALL, TOP, -a], [s * WALL, TOP, -e], [s * (WALL + .02), 1.88, -e], [s * (WALL + .02), 1.88, -a]], [-s, 0, 0], S.warm, 20); k.box(s * (WALL - .01), .045, -(a + e) / 2, .02, .09, e - a, S.joint, 0);
    for (const [c, f] of [[a, -1], [e, 1]]) { k.box(s * 1.32, 1.0, -c, .06, 2.0, .02, S.joint, 0); if (Math.abs(c) < 9) k.box(s * 1.372, .95, -(c + f * .065), .07, 1.9, .13, S.wall, 0); }
    if (a > -7) for (const c of [a + .16, e - .16]) rail(s, c, .72, 1.40);
  }
  function rail(s, d, y0, y1) { const x = s * (WALL - .055); k.pipe([[s * (WALL - .005), y0 - .035, -d], [x, y0, -d], [x, y1, -d], [s * (WALL - .005), y1 + .035, -d]], .0125, fine ? 7 : 5, S.gold, 9); }
  if (pane) { // 玻璃用底子的材質，雨滴與夜裡的倒影才接得上
    const g = new T.BufferGeometry(), P = [], U = [], I = []; for (const [s, d, y, w, h] of quads) { const o = P.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(s * GLASS, y + f * h / 2, -(d + e * w / 2)); U.push((e + 1) / 2, (f + 1) / 2); } I.push(...s > 0 ? [o, o + 2, o + 1, o, o + 3, o + 2] : [o, o + 1, o + 2, o, o + 2, o + 3]); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); add(new T.Mesh(g, pane.material), '車窗', pane.renderOrder, null);
  }
  function add(m, name, order, own = m.material) { m.name = name; m.renderOrder = order; m.position.copy(main.position); m.matrixAutoUpdate = false; m.updateMatrix(); (pane?.parent || group).add(m); m.updateMatrixWorld(true); undo.push(() => { m.removeFromParent(); m.geometry.dispose(); own?.dispose(); }); }

  // ── 車頂：兩側圓鼓鼓的風管、穿孔天花板 ──
  const Z0 = 9.98, Z1 = -8.28, tube = [[1.312, 1.872], [1.285, 1.822], [1.225, 1.793], [1.14, 1.782], [1.05, 1.796], [.965, 1.838], [.895, 1.905], [.85, 1.985], [.835, 2.06], [.835, CEIL]].map(p => [...p, S.duct]);
  sweep(k, tube, Z0, Z1, 28); for (let z = Z0 - 1.1; z > Z1; z -= 1.27) sweep(k, tube.map(([x, y]) => [x - .003, y - .003, S.joint]), z - .003, z + .003, 0);
  face(k, [[-.84, CEIL, Z0], [.84, CEIL, Z0], [.84, CEIL, -10], [-.84, CEIL, -10]], [0, -1, 0], S.roof, 27); room.glow = S.stars; for (let z = 8.6; z > -8; z -= 2.45) face(k, [[-.83, CEIL - .001, z - .003], [.83, CEIL - .001, z - .003], [.83, CEIL - .001, z + .003], [-.83, CEIL - .001, z + .003]], [0, -1, 0], S.joint, 0);
  for (const [x, z] of [[-.30, 2.6], [.34, -2.4]]) { k.lathe(x, CEIL, z, [[0, -.052], [.030, -.050], [.052, -.036], [.058, -.012], [.058, 0]], seg, 0xeceeed, 0); k.lathe(x, CEIL - .044, z, [[0, -.036], [.022, -.030], [.034, -.014], [.036, 0]], seg, 0x15181a, 4); }
  for (const z of [4.6, .1, -4.4]) k.lathe(.02, CEIL, z, [[0, -.006], [.052, -.007], [.062, 0]], seg, 0xfff1d2, 20);
  room.lamp = [.86, 1.24, 1.83, .3];

  // ── 前端：隔間之間的走道，門上的窗望得到前方軌道 ──
  const zc = Math.max(...rooms.map(p => p.hi[2])), zd = -9.97, dark = 0x2a2f31; k.box(0, 2.045, zc + .012, 2.62, .13, .04, S.end, 28); for (const s of [-1, 1]) { k.box(s * .457, .98, zc + .014, .03, 1.96, .03, S.joint, 0); }
  pierce(k, (u, v) => [u, v, zd], [0, 0, 1], [-.47, .47, 0, CEIL], [0, 1.32, .50, .90, .11], n, S.end, 28);
  { const H = poly([[.25, 1.77], [-.25, 1.77], [-.25, .87], [.25, .87]], .10, n); k.at(null); k.loop(H.map(p => [p[0], p[1], zd + .006]), .03, .022, 0x1a1d1f, 4); }
  k.box(.33, 1.0, zd + .03, .03, .16, .03, 0xb9bdbb, 0); for (const s of [-1, 1]) face(k, [[s * .95, 0, zd - .02], [s * .95, 0, -11.25], [s * .95, CEIL, -11.25], [s * .95, CEIL, zd - .02]], [-s, 0, 0], dark, 0);
  face(k, [[-.95, .02, zd - .02], [.95, .02, zd - .02], [.95, .02, -11.25], [-.95, .02, -11.25]], [0, 1, 0], dark, 0); face(k, [[-.95, CEIL, zd - .02], [.95, CEIL, zd - .02], [.95, CEIL, -11.25], [-.95, CEIL, -11.25]], [0, -1, 0], dark, 0);
  pierce(k, (u, v) => [u, v, -11.25], [0, 0, 1], [-.95, .95, 0, CEIL], [0, 1.42, .62, .92, .10], n, dark, 0);
  // 隔間牆上的告示與海報
  k.box(-.86, 1.46, zc + .012, .40, .20, .014, 0x23282a, 0); for (let i = 0; i < 4; i++) k.box(-.93 + i * .05, 1.46 + (i % 2 ? .03 : -.02), zc + .0195, .03, .006, .002, 0xb9c2c2, 0);
  k.box(.84, 1.46, zc + .010, .20, .27, .014, S.gold, 0); face(k, [[.755, 1.34, zc + .018], [.925, 1.34, zc + .018], [.925, 1.58, zc + .018], [.755, 1.58, zc + .018]], [0, 0, 1], S === CARS.haifeng ? [0x436b76, 0x436b76, 0xeadfc6, 0xf1d9b0] : [0x568c68, 0x5b8270, 0xe9e4b8, 0xf0e6a8], 0);

  // ── 家具 ──
  const glow = [], shade = [], arches = [], tabled = [];
  const seat = (x, d, yaw, two) => {
    const w = two ? 1.13 : .66, dp = two ? .72 : .67; put(x, d, yaw); shell(k, w, dp, S.cloth, q);
    slab(k, poly(box4(w - .012, dp - .07, 0, -.028), [two ? .28 : .30, .12, .12, two ? .28 : .30], q), .175, .345, .014, S.cloth, S.cloth, 25);
    for (const e of two ? [-1, 1] : [0]) { const cw = two ? (w - .215) / 2 : w - .205; slab(k, poly(box4(cw, dp - .115, e * (cw / 2 + .003), .036), two ? [.10, .13, .13, .10] : [.20, .21, .21, .20], q), .33, HIGH + .012, .035, S.cloth, S.cloth, 25); }
    k.lathe(0, 0, 0, [[.17, 0], [.165, .010], [.062, .016], [.058, .18]], seg, S.post, 0); home(); glow.push([x, d, two ? 1.5 : 1.12, two ? 1.25 : 1.12]); shade.push([x, d, two ? 1.35 : .95, .95]);
  };
  // 桌面與綠色桌柱；靠牆那側用托架
  const board = (L, y = .725) => slab(k, L, y - .036, y, .005, S.top, S.rim, 0, 29);
  const post = (x, z, w, d, h) => slab(k, poly(box4(w, d, x, z), Math.min(w, d) * .42, fine ? 3 : 1), 0, h, .004, S.post, S.post, 0);
  const treat = (x, d, y = .725) => { // 桌上的甜點與茶：有人點了才有
    if (!fine || rnd() > .62) return; const hue = S === CARS.haifeng ? [0xf3efe6, 0x9ccbc6, 0xe9b7ae, 0x6f4a35] : [0xf1ead2, 0xa9c58a, 0xd9a55c, 0x6b4a33], c = hue[rnd() * 4 | 0], z = -d, a = rnd() * 6.3, cup = [x + Math.cos(a) * .145, z + Math.sin(a) * .145];
    k.lathe(x, y, z, [[0, .006], [.058, .006], [.088, .014], [.090, .011], [.060, 0]], seg, 0xfafaf7, 24); k.lathe(x, y + .006, z, [[0, .046], [.030, .046], [.036, .040], [.036, 0]], seg, c, 0); k.lathe(x + .006, y + .05, z, [[0, .017], [.010, .012], [.011, 0]], 6, 0xc23b3b, 0);
    k.lathe(cup[0], y, cup[1], [[0, .050], [.029, .050], [.033, .058], [.034, .056], [.024, .004], [.022, 0]], seg, 0xf4f4f0, 24);
  };
  for (const [s, kind, d, a] of S.plan) {
    const wall = s * WALL, z = -d;
    if (kind === 'four') { put(s * .77, d); board(poly(box4(1.04, .66), [s > 0 ? .02 : .07, s > 0 ? .02 : .07, s > 0 ? .07 : .02, s > 0 ? .07 : .02], q)); post(s * .30, 0, .13, .30, .69); home(); tabled.push([s * .77, d]); for (const [x, e] of [[.45, -.19], [.99, -.19], [.45, .19], [.99, .19]]) treat(s * x, d + e); }
    else if (kind === 'two') { put(s * 1.02, d); board(poly(box4(.55, .62), .06, q)); post(0, 0, .13, .22, .69); home(); treat(s * 1.0, d - .15); treat(s * 1.0, d + .15); }
    else if (kind === 'table') { put(s * .77, d); board(poly(box4(1.04, .70), .07, q)); post(s * .18, 0, .15, .30, .69); home(); treat(s * .60, d + (d > 0 ? -.14 : .14)); }
    else if (kind === 'side') { put(s * 1.12, d); board(poly(box4(.35, .48), .07, q)); post(0, 0, .10, .10, .69); home(); treat(s * 1.10, d); }
    else if (kind === 'desk') { const w = .30; put(s * (WALL - w / 2 - .002), d); board(poly(box4(w, a), [s > 0 ? .10 : .02, s > 0 ? .10 : .02, s > 0 ? .10 : .02, s > 0 ? .10 : .02], q)); for (let i = 0; i < 3; i++) { k.box(s * .03, .655, (i - 1) * a * .36, .22, .035, .035, 0x2a2e30, 0); k.box(s * .125, .59, (i - 1) * a * .36, .02, .16, .035, 0x2a2e30, 0); } home(); }
    else if (kind === 'delta') { put(0, d); const x0 = s * (WALL - .004), x1 = s * (WALL - .56); board(poly([[x0, .62], [x0, -.62], [x1, 0]], [.03, .03, .13], q)); k.box(s * 1.10, .655, 0, .34, .035, .04, 0x3c4a44, 0); k.box(s * (WALL - .02), .58, 0, .02, .18, .04, 0x3c4a44, 0); home(); treat(s * 1.02, d + .12); treat(s * 1.02, d - .12); }
    else if (kind === 'cabinet') { const w = .51, L = o => poly(box4(w + o, a + o * 2, -s * o / 2), s > 0 ? [.01, .01, .13, .13] : [.13, .13, .01, .01], q); put(s * (WALL - w / 2 - .002), d); slab(k, L(0), 0, .915, .004, S.box, S.box, 0); slab(k, L(.016), .912, .94, .005, S.lid, S === CARS.haifeng ? S.rim : 0xd9e2df, 0, 29); for (let i = 1; i < Math.round(a / .48); i++) k.box(-s * (w / 2 + .0015), .47, -a / 2 + i * a / Math.round(a / .48), .004, .84, .006, 0x24403a, 0); home(); shade.push([s * 1.0, d, .95, a + .4]); }
    else if (kind === 'stool') { put(s * .84, d, yawOf(s, 0)); k.lathe(0, 0, 0, [[.155, 0], [.15, .010], [.045, .016], [.042, .33]], seg, S.post, 0); k.lathe(0, .33, 0, [[0, .125], [.15, .122], [.178, .10], [.185, .05], [.175, 0]], seg, S.cloth, 25); grid(k, q * 2, 2, (i, j) => { const t = (i / q / 2 - .5) * 1.9 - PI / 2, c = Math.cos(t), e = Math.sin(t); return [c * .175, .43 + [0, .15, .17][j], e * .175, c, j === 2 ? 1 : 0, e]; }, S.cloth, 25); grid(k, q * 2, 2, (i, j) => { const t = (i / q / 2 - .5) * 1.9 - PI / 2, c = Math.cos(t), e = Math.sin(t); return [c * .135, .43 + [0, .15, .17][j], e * .135, -c, j === 2 ? 1 : 0, -e]; }, S.cloth, 25); grid(k, q * 2, 1, (i, j) => { const t = (i / q / 2 - .5) * 1.9 - PI / 2, r = j ? .175 : .135; return [Math.cos(t) * r, .60, Math.sin(t) * r, 0, 1, 0]; }, S.cloth, 25); home(); shade.push([s * .84, d, .55, .55]); }
    else if (kind === 'arch') { // 拱形隔屏：金屬框、黑膠條，中間是直紋壓花玻璃
      const x0 = WALL - .01, x1 = .10, r = (x0 - x1) / 2, xm = (x0 + x1) / 2, y1 = 1.33 - r, m = fine ? 20 : 10, L = [[x0, .03], [x0, y1]]; for (let i = 1; i < m; i++) { const t = i / m * PI; L.push([xm + r * Math.cos(t), y1 + r * Math.sin(t)]); } L.push([x1, y1], [x1, .03]); if (s < 0) L.reverse(); const P = L.map(p => [s * p[0], p[1], z]), IN = P.map(p => [s * xm + (p[0] - s * xm) * (1 - .034 / r), p[1] > y1 ? y1 + (p[1] - y1) * (1 - .034 / r) : Math.max(p[1], .062), z]);
      k.loop(P, .05, .036, S.gold, 9); k.loop(IN, .034, .022, 0x191b1c, 4); arches.push(IN); k.box(s * (xm + .2), .012, z, .5, .024, .09, S.gold, 9);
    }
  }
  for (const [x, d, yaw, two] of chairs(S)) seat(x, d, yaw, two > 1);
  for (const [s, kind, d] of S.plan) if (kind === 'tub') treat(s * 1.13, d);

  // ── 椅子底下的暖光與影子、隔屏的玻璃 ──
  const N = 32, soft = new Uint8Array(N * N * 4); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const r = Math.hypot(i - 15.5, j - 15.5) / 15.5, e = clamp(1 - r); soft.set([255, 255, 255, 255 * e * e * (3 - 2 * e)], (j * N + i) * 4); }
  const dot = new T.DataTexture(soft, N, N); dot.minFilter = dot.magFilter = T.LinearFilter; dot.needsUpdate = true;
  const flat = (L, y, m, name, order) => { const g = new T.BufferGeometry(), P = [], U = [], I = []; for (const [x, d, w, l] of L) { const o = P.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(Math.max(-WALL, Math.min(WALL, x + e * w / 2)), y, -d + f * l / 2); U.push((e + 1) / 2, (f + 1) / 2); } I.push(o, o + 2, o + 1, o, o + 3, o + 2); } g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); add(new T.Mesh(g, m), name, order); };
  flat(shade, .008, new T.MeshBasicMaterial({ map: dot, color: 0x14100c, transparent: true, opacity: .55, depthWrite: false }), '椅下陰影', 1);
  flat(glow, .012, new T.MeshBasicMaterial({ map: dot, color: S.glow, transparent: true, opacity: .42, depthWrite: false, blending: T.AdditiveBlending }), '椅下燈光', 2);
  const gw = 64, gh = 64, rib = new Uint8Array(gw * gh * 4); for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const row = j < gh / 2 ? 0 : .5, v = (j % (gh / 2)) / (gh / 2), u = (i / gw * 4 + row) % 1, lens = Math.sin(u * PI) * Math.sin(v * PI), l = .52 + .48 * lens; rib.set([255 * l, 255 * l, 255 * l, 255 * (.80 - .34 * lens)], (j * gw + i) * 4); }
  const flute = new T.DataTexture(rib, gw, gh); flute.wrapS = flute.wrapT = T.RepeatWrapping; flute.generateMipmaps = true; flute.minFilter = T.LinearMipmapLinearFilter; flute.magFilter = T.LinearFilter; flute.anisotropy = 4; flute.needsUpdate = true;
  { const g = new T.BufferGeometry(), P = [], U = [], I = []; for (const L of arches) { const o = P.length / 3, c = L.reduce((e, p) => [e[0] + p[0] / L.length, e[1] + p[1] / L.length], [0, 0]); for (const p of [[c[0], .7, L[0][2]], ...L]) { P.push(...p); U.push(p[0] / .066, p[1] / .062); } for (let i = 0; i < L.length; i++) I.push(o, o + 1 + i, o + 1 + (i + 1) % L.length); }
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); add(new T.Mesh(g, new T.MeshBasicMaterial({ map: flute, color: S === CARS.haifeng ? 0xd8dcda : 0xdfe6dc, transparent: true, side: T.DoubleSide, depthWrite: false })), '隔屏玻璃', 3); }
  undo.push(() => { dot.dispose(); flute.dispose(); });
  return { kind: 'lounge', windows: WINDOWS };
}
