// 從車外看進去的車廂：座椅、牆面、行李架、燈條，以及坐在位子上的乘客。
// 只畫最近的幾節，其餘車廂由車身材質自己畫簡化版，兩邊共用同一張座位表。第 2 節就是車內視角坐的那一節，乘客、捲簾都跟車內相同。
// 座標跟車身一樣：原點在車廂中央的軌面，x 左右、y 向上、z 沿車長。
import { createFolks } from './folks.mjs';
import { moodAt } from '../../../../runtime/modules/people/real/moods.mjs';
import { LID } from '../../../../runtime/modules/people/real/people.mjs';
import { blind } from '../../../../runtime/modules/salon/coach.mjs';
const FLOOR = 1.15, SEAT = FLOOR + .45, WALL = 1.35, SKIN = 1.437, PANE = [2.37, .462], COLS = [-1.075, -.565, .565, 1.075], WIDE = [-1.02, .42, 1.04];
export const hex = (c, o, a) => { const h = parseInt((c || '#8b9099').slice(1), 16); a[o] = h >> 16; a[o + 1] = h >> 8 & 255; a[o + 2] = h & 255; };
export const rng = s => () => (s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0, ((s ^ s >>> 13) >>> 0) / 4294967296);
// 20 位人物原本那套上衣的平均色，遠處車廂用
export const BASE = ['#464754', '#8c8f7f', '#656a7c', '#833043', '#71735c', '#69404e', '#d2bfac', '#78b5ac', '#eae5e7', '#729584', '#a4acbb', '#661621', '#b1c3e7', '#bba88b', '#243f51', '#d3b092', '#cf742c', '#4a6953', '#a54e3a', '#353e52'], ROOM = 1; // ROOM：車內視角坐在第幾節（從 0 算）

// 每節車廂的窗距、座位與乘客。一扇窗配一排座位
function plan(parts, panesOf, seed) {
  const rnd = rng(seed);
  return parts.map((p, i) => {
    const { panes, doors } = panesOf(p), win = panes.filter(a => a.role === 'seat').map(a => a.z).sort((a, b) => a - b), wide = i === 5, f = p.flip ? -1 : 1;
    const bay = { z0: win[0], pitch: win[1] - win[0], n: win.length, half: panes[0].w / 2 }, seats = []; let last = -1;
    for (let r = 0; r < win.length; r++) for (const [c, x] of (wide ? WIDE : COLS).entries()) {
      const s = { r, c, x, z: win[r] - f * .1, who: null }; seats.push(s);
      if (rnd() > (wide ? .5 : Math.abs(x) > .8 ? .66 : .4)) continue;
      let cast; do cast = Math.floor(rnd() * 20); while (cast === last || (cast === 6 || cast === 7) && rnd() < .6); last = cast;
      s.who = { cast, look: rnd() * 4294967296 >>> 0 };
    }
    return { bay, wide, f, doors, seats, shade: win.map((_, r) => [0, 1].map(k => blind(seed + i - ROOM, f > 0 ? r : win.length - 1 - r, (k ? -1 : 1) * f))), cab: p.cab, driver: i === 0 };
  });
}
// 車內視角現在坐著的人，換到這節車廂的座位上。車內往車頭是 +d、面向車頭時右手邊是 +x
function board(L, crew) {
  const n = L.bay.n, rows = [...new Set(crew.table.map(s => s.d))].sort((a, b) => a - b);
  return L.seats.map(s => { const r = L.f > 0 ? s.r : n - 1 - s.r, x = -s.x * L.f, who = crew.list.find(w => w.q > .5 && Math.sign(w.x) === Math.sign(x) && Math.abs(w.x) > .8 === Math.abs(x) > .8 && Math.abs(w.d - rows[r]) < .3); return { ...s, who: who ? { cast: who.cast, look: who.look } : null }; });
}

// ── 幾何 ──
export class Bag {
  constructor() { this.p = []; this.n = []; this.c = []; }
  // 四個角要從正面看逆時針；kind 0 一般、1 發光、2 布面
  quad(a, b, c, d, col, kind = 0, n) {
    if (!n) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; n = n.map(e => e / l); }
    const N = Array.isArray(n[0]) ? n : [n, n, n, n], h = parseInt(col.slice(1), 16), C = [h >> 16, h >> 8 & 255, h & 255, kind];
    const P = [a, b, c, d]; for (const k of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[k]); this.n.push(...N[k]); this.c.push(...C); }
  }
  box(x0, x1, y0, y1, z0, z1, col, kind = 0, skip = '') {
    const q = (...a) => this.quad(...a, col, kind);
    if (!skip.includes('z')) { q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); }
    if (!skip.includes('x')) { q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); }
    if (!skip.includes('y')) { q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); }
  }
  // 椅背、椅墊：四邊收圓的厚片。at(u,v,w)：u 左右 ±1、v 上下 0～1、w 厚度 0（前）～1（後）
  pad(at, w, h, t, r, col, back = col, kind = 2) {
    const N = 3, rim = []; // 外框一圈，角落收圓
    for (const [cx, cy, a0] of [[w / 2 - r, h - r, 0], [-w / 2 + r, h - r, 1], [-w / 2 + r, r, 2], [w / 2 - r, r, 3]]) for (let k = 0; k <= N; k++) { const a = (a0 + k / N) * Math.PI / 2; rim.push([cx, cy, Math.cos(a), Math.sin(a)]); }
    const e = t * .42, ring = (grow, z, nz) => rim.map(([x, y, a, b]) => { const s = Math.sqrt(1 - nz * nz); return [at(x + a * (r + grow), y + b * (r + grow), z), [a * s, b * s, nz]]; });
    const F0 = ring(-e, 0, .95), F1 = ring(-e * .25, t * .13, .6), F2 = ring(0, t * .45, 0), B1 = ring(-e * .25, t * .87, -.6), B0 = ring(-e, t, -.95), dir = n => { const o = at(0, 0, 0), X = at(1, 0, 0), Y = at(0, 1, 0), Z = at(0, 0, -1); return [0, 1, 2].map(i => (X[i] - o[i]) * n[0] + (Y[i] - o[i]) * n[1] + (Z[i] - o[i]) * n[2]); };
    const strip = (A, B, c) => { for (let k = 0; k < A.length; k++) { const j = (k + 1) % A.length; this.quad(A[k][0], B[k][0], B[j][0], A[j][0], c, kind, [A[k][1], B[k][1], B[j][1], A[j][1]].map(dir)); } };
    strip(F0, F1, col); strip(F1, F2, col); strip(F2, B1, back); strip(B1, B0, back);
    const cap = (R, n, c, flip) => { const m = R.length; for (let k = 1; k < m - 2; k += 2) { const q = [R[0][0], R[k][0], R[k + 1][0], R[k + 2][0]]; if (flip) q.reverse(); this.quad(...q, c, kind, dir(n)); } };
    cap(F0, [0, 0, 1], col); cap(B0, [0, 0, -1], back, true);
  }
  geometry(T) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(this.n.map(v => Math.round(v * 127))), 3, true)); g.setAttribute('color', new T.BufferAttribute(new Uint8Array(this.c), 4)); return g; }
}
const WHITE = '#e9e9e6', TRIM = '#c9c9c5', DARK = '#2b2d31', CLOTH = '#595a5f', COVER = '#96999a', TABLE = '#b3b8b8', LEATHER = '#6a4a3c';

function chair(b, x, z, f, wide, aisle) {
  const w = wide ? .56 : .465, fabric = wide ? LEATHER : CLOTH, lean = .11;
  // 椅背稍微後仰；f 是面朝的方向
  const back = (u, v, t) => [x + u * f, SEAT - .03 + v, z + f * (-.165 - v * lean - t)];
  b.pad(back, w, .73, .1, .07, fabric);
  b.pad((u, v, t) => back(u, v + .5, t - .012), w * .86, .215, .03, .05, COVER);                    // 頭枕布
  const face = (u0, u1, v0, v1, t, c, k = 0) => b.quad(back(u1, v0, t), back(u0, v0, t), back(u0, v1, t), back(u1, v1, t), c, k, [0, -.1, -f]);
  face(-w * .37, w * .37, .3, .56, .106, TABLE); face(-w * .33, w * .33, .345, .5, .113, '#8f9294'); face(-w * .37, w * .37, .06, .24, .106, DARK); // 小桌與網袋
  b.pad((u, v, t) => [x + u * f, SEAT - t, z + f * (-.17 + v)], w, .49, .13, .06, fabric);
  const e = w / 2 + .022; for (const s of [-1, 1]) b.box(x + s * e - .022, x + s * e + .022, SEAT + .17, SEAT + .205, Math.min(z - f * .16, z + f * .22), Math.max(z - f * .16, z + f * .22), DARK);
  const grip = x + (Math.abs(x) > .8 ? -aisle : aisle) * w * .42; b.pad((u, v, t) => [grip + u, SEAT + .672 + v, z - f * .3 + .036 - t], .1, .072, .072, .034, '#1b1c1e', '#1b1c1e', 0); // 椅頂的扶手：靠走道的在走道側，靠窗的在窗側
  b.box(x - .17, x + .17, FLOOR, SEAT - .12, z - .16, z + .14, DARK, 0, 'y');
}

function shell(T, L, p) {
  const b = new Bag(), { bay, f, doors, seats, wide } = L, half = p.bodyLengthM / 2, holes = [];
  for (let k = 0; k < bay.n; k++) holes.push([bay.z0 + k * bay.pitch, bay.half - .03, PANE[0] - PANE[1], PANE[0] + PANE[1], k]);
  for (const z of doors) holes.push([z, .37, 1.9, 2.87, -1]); holes.sort((a, c) => a[0] - c[0]);
  // 靠車頭端：一般車廂到車端為止，駕駛車到駕駛室後牆為止
  const A = -half + .12, B = p.cab ? 5.94 : half - .12;
  for (const s of [-1, 1]) {
    const X = s * WALL, wall = (z0, z1, y0, y1, c) => s > 0 ? b.quad([X, y0, z0], [X, y0, z1], [X, y1, z1], [X, y1, z0], c, 0, [-1, 0, 0]) : b.quad([X, y0, z1], [X, y0, z0], [X, y1, z0], [X, y1, z1], c, 0, [1, 0, 0]);
    wall(A, B, FLOOR, FLOOR + .16, TRIM); wall(A, B, FLOOR + .16, 1.9, WHITE); wall(A, B, 2.87, 3.02, WHITE); let z = A;
    for (const [c, h, lo, hi, k] of holes) {
      wall(z, c - h, 1.9, 2.87, WHITE); z = c + h; if (lo > 1.9) wall(c - h, c + h, 1.9, lo, WHITE); if (hi < 2.87) wall(c - h, c + h, hi, 2.87, WHITE);
      const O = s * SKIN, r = (a, d, e, g, n) => b.quad(a, d, e, g, '#8b8d8c', 0, n); // 窗框的深度
      r([X, lo, c - h], [X, lo, c + h], [O, lo, c + h], [O, lo, c - h], [0, 1, 0]); r([X, hi, c - h], [X, hi, c + h], [O, hi, c + h], [O, hi, c - h], [0, -1, 0]);
      r([X, lo, c - h], [X, hi, c - h], [O, hi, c - h], [O, lo, c - h], [0, 0, 1]); r([X, lo, c + h], [X, hi, c + h], [O, hi, c + h], [O, lo, c + h], [0, 0, -1]);
      if (k < 0) continue;
      b.box(Math.min(X - s * .07, X), Math.max(X - s * .07, X), lo - .03, lo, c - h - .02, c + h + .02, WHITE);  // 窗台
      const drop = L.shade[k][s > 0 ? 1 : 0] * PANE[1] * 2; b.box(Math.min(X, X + s * .03), Math.max(X, X + s * .03), hi - .055, hi - .004, c - h + .006, c + h - .006, '#c4c3bd'); // 捲簾盒
      if (drop) { const Y = hi - drop, x = X + s * .022; for (const n of [-1, 1]) b.quad([x, Y, c - h], [x, Y, c + h], [x, hi, c + h], [x, hi, c - h], '#a9a69c', 2, [n, 0, 0]); b.box(x - .012, x + .012, Y - .02, Y, c - h + .006, c + h - .006, TRIM); }
    }
    wall(z, B, 1.9, 2.87, WHITE);
    // 行李架與上方的弧面，一路接到天花板
    const strip = (x0, y0, x1, y1, c, k = 0) => { let n = [y0 - y1, x1 - x0]; const l = Math.hypot(...n), to = n[0] * -x0 + n[1] * (2.2 - y0) < 0 ? -1 : 1; n = n.map(v => v / l * to); b.quad([s * x0, y0, A], [s * x0, y0, B], [s * x1, y1, B], [s * x1, y1, A], c, k, [s * n[0], n[1], 0]); };
    strip(1.35, 3.0, .93, 2.975, '#dcdbd6'); strip(.93, 2.975, .915, 3.03, TRIM); strip(1.35, 3.02, 1.16, 3.26, WHITE); strip(1.16, 3.26, .52, 3.34, WHITE); strip(.52, 3.34, .44, 3.35, '#fffdf6', 1); strip(.44, 3.35, 0, 3.36, WHITE);
    for (let k = 0; k < bay.n; k++) for (const e of [-.17, .17]) b.quad([s * 1.12, 2.982, bay.z0 + k * bay.pitch + e - .035], [s * 1.12, 2.982, bay.z0 + k * bay.pitch + e + .035], [s * 1.06, 2.978, bay.z0 + k * bay.pitch + e + .035], [s * 1.06, 2.978, bay.z0 + k * bay.pitch + e - .035], '#efe9d8', 1, [0, -1, 0]);
  }
  b.quad([-WALL, FLOOR, A], [-WALL, FLOOR, B], [WALL, FLOOR, B], [WALL, FLOOR, A], '#3d3f44', 0, [0, 1, 0]);
  // 客室兩端的隔板（中間是自動門的玻璃，直接留空）、車端
  const lo = bay.z0 - bay.pitch * .5 - .28, hi = bay.z0 + (bay.n - .5) * bay.pitch + .1;
  for (const [z, open] of [[lo, 1], [hi, 1], [A, 0], [B, 0]]) for (const s of [-1, 1]) { const x0 = open ? .42 : 0; for (const n of [-1, 1]) { const q = z + n * .012; b.quad([s * x0, FLOOR, q], [s * WALL, FLOOR, q], [s * WALL, 3.3, q], [s * x0, 3.3, q], open ? '#d4d3ce' : '#b9bab8', 0, [0, 0, n]); if (open && s > 0) b.quad([-x0, 3.02, q], [x0, 3.02, q], [x0, 3.36, q], [-x0, 3.36, q], '#24272b', 0, [0, 0, n]); } }
  for (const s of seats) chair(b, s.x, s.z, f, wide, -Math.sign(s.x));
  // 駕駛室：後牆、側牆、操作台與座椅。車頭在 +z
  if (p.cab) {
    const Z0 = 5.98, G = '#4a4e52'; b.quad([-WALL, FLOOR, Z0], [WALL, FLOOR, Z0], [WALL, 3.4, Z0], [-WALL, 3.4, Z0], '#80858a', 0, [0, 0, 1]);
    b.quad([-WALL, FLOOR + .1, Z0], [-WALL, FLOOR + .1, 8.2], [WALL, FLOOR + .1, 8.2], [WALL, FLOOR + .1, Z0], '#2c2e32', 0, [0, 1, 0]); b.quad([-WALL, 3.36, Z0], [-WALL, 3.36, 8.1], [WALL, 3.36, 8.1], [WALL, 3.36, Z0], '#6d7276', 0, [0, -1, 0]);
    for (const s of [-1, 1]) { const x = s * 1.36, w = (z0, z1, y0, y1) => b.quad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], '#7b8085', 0, [-s, 0, 0]); w(Z0, 8.2, FLOOR, 1.86); w(Z0, 5.99, 1.86, 3.36); w(6.42, 8.0, 1.86, 3.3); w(Z0, 8.0, 2.95, 3.36); }
    b.box(-1.02, 1.02, FLOOR, 1.96, 8.62, 9.15, G); b.quad([-1.02, 1.96, 8.62], [1.02, 1.96, 8.62], [1.02, 2.12, 8.98], [-1.02, 2.12, 8.98], '#33363a', 0, [0, .9, -.4]);
    // 前擋風下緣的台面，前緣順著車頭的弧度
    const front = u => 10.05 - 2.35 * (.11 + .89 * u ** 4); for (let k = -7; k < 7; k++) { const u = k / 8, v = (k + 1) / 8; b.quad([u * 1.4, 1.955, 8.6], [v * 1.4, 1.955, 8.6], [v * 1.4, 1.955, Math.max(8.6, front(v))], [u * 1.4, 1.955, Math.max(8.6, front(u))], '#26282c', 0, [0, 1, 0]); }
    for (const [x, w] of [[.18, .26], [.52, .26], [.86, .22]]) b.quad([x - w / 2, 2.005, 8.69], [x + w / 2, 2.005, 8.69], [x + w / 2, 2.112, 8.93], [x - w / 2, 2.112, 8.93], '#5d8fb5', 1, [0, .9, -.4]);
    const at = (u, v, t) => [.45 + u, SEAT + .16 + v, 7.62 - v * .1 - t]; b.pad(at, .5, .78, .12, .08, '#2f3338'); b.pad((u, v, t) => [.45 + u, SEAT + .19 - t, 7.6 + v], .5, .5, .14, .06, '#2f3338'); b.box(.3, .6, FLOOR, SEAT + .06, 7.7, 7.95, DARK, 0, 'y');
  }
  return b.geometry(T);
}

// ── 材質 ──
export const LIGHT = `
uniform vec3 sunDir90,sunCol90,hemiSky90,hemiLand90,haze90;uniform float mist90,rain90;uniform vec4 weather,bay90;
varying vec3 at9,face9,far9;varying vec3 sun9;
// 陽光照得到這一點嗎：往太陽的方向走到車側，看是不是落在窗戶裡
float ray9(vec3 p){
 if(sun9.y<.02||abs(sun9.x)<.03)return 0.;
 float t=((sun9.x>0.?1.39:-1.39)-p.x)/sun9.x;if(t<0.)return 0.;vec3 q=p+sun9*t;
 float k=clamp(floor((q.z-bay90.x)/bay90.y+.5),0.,bay90.z-1.),d=abs(q.z-bay90.x-k*bay90.y);
 return (1.-smoothstep(bay90.w-.06,bay90.w-.02,d))*(1.-smoothstep(.42,.47,abs(q.y-2.37)))*mix(1.,.45,min(1.,t/2.6));
}
vec3 room9(vec3 a,vec3 n,vec3 p,float cab){
 float dark=max(weather.z,weather.x),low=mix(.42,1.,smoothstep(1.2,2.05,p.y));
 vec3 e=vec3(0.);
 for(int i=0;i<2;i++){float s=i==0?1.:-1.,d=1.4-s*p.x;e+=(.1+.9*max(0.,dot(n,vec3(s*.94,.34,0.))))/(1.+d*d*1.5);}
 e*=hemiSky90*.318*mix(.62,.9,cab);
 if(cab>.5)e+=hemiSky90*.318*(.12+.7*max(0.,dot(n,vec3(0.,.35,.94))));
 e+=sunCol90*.04*(.6+.4*n.y);                                              // 陽光在車內來回反射的底光
 e+=sunCol90*.318*.62*max(0.,dot(n,sun9))*ray9(p)*(1.-cab);
 vec3 lamp=vec3(1.,.965,.9)*mix(.2,.74,dark)*(.58+.42*n.y)*mix(1.,.12,cab);
 return a*(e*low+lamp*mix(low,1.,.45));
}
vec3 air9(vec3 c){float r=length(far9);return mix(c,haze90,1.-exp(-mist90*mist90*r*r));}`;
const PLACE = `gl_Position=projectionMatrix*viewMatrix*w;far9=w.xyz-cameraPosition;sun9=normalize(transpose(mat3(modelMatrix))*sunDir90);`;
export const SHELL = { v: `attribute vec4 color;varying vec4 tint9;varying vec3 at9,face9,far9,sun9;uniform vec3 sunDir90;
void main(){at9=position;face9=normal;tint9=vec4(pow(color.rgb/255.,vec3(2.2)),color.a);vec4 w=modelMatrix*vec4(position,1.);${PLACE}}`,
f: `varying vec4 tint9;${LIGHT}
float hash9(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
void main(){
 vec3 n=normalize(face9),c=tint9.rgb;float cab=step(5.97,at9.z)*step(3.,bay90.z)*cab90;
 if(tint9.a>1.5){vec2 g=abs(n.z)>.5?at9.xy:abs(n.x)>.5?at9.zy:at9.xz;float px=max(fwidth(g.x),fwidth(g.y));c*=1.+(hash9(floor(g/.006))-.5)*.34*(1.-smoothstep(.0012,.003,px));} // 布面的織紋
 vec3 r=tint9.a>.5&&tint9.a<1.5?c*mix(.72,1.5,max(weather.x,weather.z)):room9(c,n,at9,cab);
 gl_FragColor=vec4(air9(r),1.);
 #include <colorspace_fragment>
}` };
export const RIDER = { v: `attribute vec4 top,bottom,aux,bite;attribute float kit;varying vec4 cheek9;varying vec3 eye9;varying vec4 top9,low9;varying vec3 at9,face9,far9,sun9;varying vec2 uv9,mean9;varying float kit9;
uniform vec3 sunDir90;uniform sampler2D who9;uniform float clock90;
vec3 spin(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.-c);}
float slow(float t){float i=floor(t),f=t-i;f=smoothstep(.0,.22,f);return mix(fract(sin(i*12.9898)*43758.5453),fract(sin((i+1.)*12.9898)*43758.5453),f);}
void main(){
 int k=int(aux.y+.5);vec4 a=texelFetch(who9,ivec2(0,k),0),b=texelFetch(who9,ivec2(1,k),0),m=texelFetch(who9,ivec2(2,k),0);cheek9=texelFetch(who9,ivec2(3,k),0);eye9=vec3((aux.zw-128.)/31.,m.z);
 // a 脖子位置與身體朝向；b 轉頭看哪邊、是不是一直看窗外、種子、睡著；m 貼圖平均亮度、第幾位人物、吃便當；cheek9 臉頰的貼圖座標、閉眼
 float t=clock90+b.z*500.,w=aux.x/255.,out9=smoothstep(.35,.75,slow(t*.13+b.z*31.));
 float yaw=b.x*max(out9,b.y*.6)+.08*sin(t*.21)*(1.-b.w)*(1.-m.w),nod=.03*sin(t*.5+b.z*9.)+b.w*(.035*sin(t*.21)-.14*pow(max(0.,sin(t*.17)),30.));
 float g=fract(clock90/(4.8+b.z*2.4)+b.z*7.),eat=(smoothstep(.30,.45,g)-smoothstep(.55,.72,g))*m.w;nod+=m.w*.02*sin(t*7.5)*(1.-eat);
 vec3 p=position+bite.xyz*eat,n=normal,right=vec3(cos(a.w),0.,-sin(a.w));
 p-=a.xyz;p=spin(p,vec3(0.,1.,0.),yaw*w);n=spin(n,vec3(0.,1.,0.),yaw*w);p=spin(p,right,nod*w);n=spin(n,right,nod*w);p+=a.xyz;
 float h=max(0.,p.y-1.6);p.x+=h*(.006*sin(clock90*2.3+p.z*.4)+.004*sin(clock90*3.7));p.y+=h*.0025*sin(t*1.5);
 at9=p;face9=n;uv9=uv;kit9=kit;top9=vec4(pow(top.rgb/255.,vec3(2.2)),top.a/255.);low9=vec4(pow(bottom.rgb/255.,vec3(2.2)),bottom.a/255.);mean9=m.xy;
 vec4 w4=modelMatrix*vec4(p,1.);${PLACE.replace('*w;', '*w4;').replace('w.xyz', 'w4.xyz')}
}`,
f: `varying vec4 top9,low9,cheek9;varying vec3 eye9;varying vec2 uv9,mean9;varying float kit9;uniform sampler2D cloth9;${LIGHT}
${LID}
vec2 cell9(vec2 u){float id=floor(eye9.z+.5);return(vec2(mod(id,5.),floor(id/5.))+clamp(u,.004,.996))/vec2(5.,4.);}
void main(){
 vec3 n=normalize(face9)*(gl_FrontFacing?1.:-1.),c;
 if(kit9>5.5&&kit9<6.5&&max(abs(uv9.x-.5)*2.-.89,abs(uv9.y-.5)*2.-.92)<0.){gl_FragColor=vec4(air9(vec3(.62,.72,.8)*mix(.5,.9,max(weather.x,weather.z))),1.);}
 else{
  if(kit9>6.5)c=top9.rgb;
  else if(kit9>4.5)c=vec3(.012);
  else if(kit9>1.5)c=top9.rgb;
  else if(kit9>.5){float f=0.;for(int i=0;i<3;i++)f+=smoothstep(.03,0.,abs(uv9.y-.36-float(i)*.16))*.16;c=top9.rgb*(1.-f);}
  else{
   vec4 t=texture2D(cloth9,cell9(uv9));float g=dot(t.rgb,vec3(.3,.59,.11)),up=smoothstep(.87,.95,t.a),lo=1.-smoothstep(.65,.74,t.a);
   t.rgb=mix(t.rgb,top9.rgb*pow(clamp(g/mean9.x,.05,2.4),.8),up*top9.a);t.rgb=mix(t.rgb,low9.rgb*pow(clamp(g/mean9.y,.05,2.4),.8),lo*low9.a);
   if(cheek9.z>.5&&abs(eye9.y)<2.)t.rgb=lid(t.rgb,texture2D(cloth9,cell9(cheek9.xy)).rgb,vec2(abs(eye9.x)-1.,eye9.y),1.);
   c=t.rgb;
  }
  gl_FragColor=vec4(air9(room9(c,n,at9,step(5.97,at9.z)*cab90)),1.);
 }
 #include <colorspace_fragment>
}` };

export async function createCabin({ T, parts, layout, uniforms: U, seed, lite }) {
  const plans = plan(parts, layout, seed), folks = await createFolks(T, lite), sec = () => window.trip23?.feed?.at?.() ?? 36000;
  // 給車身材質畫遠處車廂用的座位表：一格一個座位，rgb 上衣、a 有沒有人與髮色
  const seats = new Uint8Array(64 * 16 * 4), bays = Array.from({ length: 16 }, () => new T.Vector4(0, 1.16, 13, 1)), table = new T.DataTexture(seats, 64, 16);
  function fill(i) { const L = plans[i]; bays[i].set(L.bay.z0, L.bay.pitch, L.bay.n, L.f); seats.fill(0, i * 256, i * 256 + 256); for (const s of L.seats) if (s.who) { const c = L.wide ? [0, 2, 3][s.c] : s.c, o = (i * 64 + s.r * 4 + c) * 4; hex(folks.wearOf(s.who.cast, s.who.look).top || BASE[s.who.cast], o, seats); seats[o + 3] = 100 + s.who.look % 155; } table.needsUpdate = true; }

  // 這節車廂現在有誰、各自在做什麼
  function crowd(i) {
    const L = plans[i]; if (i === ROOM) { const c = window.riders9, now = c?.now?.cabin, list = c?.aboard?.(); if (list?.length && now?.seats?.length && now.id === 'emu3000') { const next = board(L, { list, table: now.seats }), key = a => a.map(s => s.who?.look ?? '').join(); if (key(next) !== key(L.seats)) { L.seats = next; fill(i); } } }
    const list = L.seats.filter(s => s.who).map(({ x, z, who }) => { const side = Math.sign(x) * L.f; return { ...who, wear: folks.wearOf(who.cast, who.look), kind: moodAt(who.look, sec(), 'end'), side, turn: (who.look % 97 / 97 - .5) * .1, x, y: FLOOR, z, f: L.f, seat: .45 }; });
    if (L.driver) list.push({ cast: 4, look: 37, wear: { top: '#34425f', bottom: '#23262c' }, kind: 'plain', driver: true, side: 0, turn: 0, x: .45, y: FLOOR + .19, z: 7.78, f: 1, seat: .45 });
    return list;
  }
  for (const i of plans.keys()) fill(i);

  const shared = {}; for (const k of ['sunDir90', 'sunCol90', 'hemiSky90', 'hemiLand90', 'haze90', 'mist90', 'rain90', 'clock90', 'weather']) shared[k] = U[k];
  const rooms = new Map(); let look = 0;
  const names = list => list.map(w => w.look + w.kind).join();
  function room(i) {
    const L = plans[i], u = { ...shared, bay90: { value: new T.Vector4(L.bay.z0, L.bay.pitch, L.bay.n, L.bay.half) }, cab90: { value: L.cab ? 1 : 0 } }, mat = (s, o, side) => new T.ShaderMaterial({ vertexShader: s.v, fragmentShader: 'uniform float cab90;' + s.f, uniforms: { ...u, ...o }, side });
    const r = new T.Group(), a = new T.Mesh(shell(T, L, parts[i]), mat(SHELL, {}, T.DoubleSide)); let b = null; r.name = `車廂內 ${i + 1}`; r.matrixAutoUpdate = false; const own = m => { r.add(m); m.frustumCulled = false; m.matrixAutoUpdate = false; }; own(a);
    const drop = () => { if (!b) return; b.removeFromParent(); b.geometry.dispose(); b.material.dispose(); b.data.dispose(); b = null; };
    // 乘客分幾格做完，換心情或換人時在背後重做一份再換上去
    r.check = () => { const list = crowd(i), k = names(list); if (k !== r.who) { r.who = k; r.job = folks.job(list); } };
    r.step = ms => { const w = r.job?.step(ms); if (!w) return; r.job = null; drop(); b = new T.Mesh(w.g, mat(RIDER, { who9: { value: w.data }, cloth9: { value: folks.map } }, T.DoubleSide)); b.data = w.data; own(b); r.updateMatrixWorld(true); r.ready = true; r.count = w.n; };
    r.free = () => { r.removeFromParent(); drop(); a.geometry.dispose(); a.material.dispose(); }; r.check(); rooms.set(i, r); return r;
  }
  return { plans, table, bays, rooms, crowd,
    // near：由近到遠的車廂；回傳真的有立體車內的那幾節
    frame(root, near, objects) {
      const want = near.slice(0, lite ? 2 : 3), now = performance.now(); for (const i of want) if (!rooms.has(i)) { room(i); break; }
      if (now - look > 2000) { look = now; for (const i of want) rooms.get(i)?.check(); }
      const busy = want.map(i => rooms.get(i)).find(r => r?.job); busy?.step(lite ? 5 : 6);
      const live = want.filter(i => rooms.get(i)?.ready);
      for (const [i, r] of rooms) { const on = live.includes(i); if (on) { if (r.parent !== root) root.add(r); r.matrix.copy(objects[i].matrix); r.matrixWorldNeedsUpdate = true; r.updateMatrixWorld(true); } r.visible = on; if (!want.includes(i) && rooms.size > 5) { r.free(); rooms.delete(i); } }
      return live;
    },
    dispose() { for (const r of rooms.values()) r.free(); rooms.clear(); folks.dispose(); table.dispose(); } };
}
