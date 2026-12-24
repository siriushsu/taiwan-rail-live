// 風景站的月台照本站實際的樣子換裝：三貂嶺、十分、福隆、屏東、大湖公園、紅樹林、大安森林公園。
// 座標跟月台視角一致：s 沿線、j 離本線月台邊、h 離月台面。
import { maker, picture, ruler, strip, shown, stickers, FONT } from './dress.mjs';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t;
const random = k => () => (k = k * 16807 % 2147483647) / 2147483647;
const steps = (a, b, d) => { const n = Math.max(1, Math.round((b - a) / d)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

// ── 植物：一張圖分四格，蕨類、姑婆芋、芒草、灌木 ──
const FERN = [0, 0], TARO = [1, 0], GRASS = [0, 1], SHRUB = [1, 1];
const foliage = T => picture(T, 1024, 1024, x => {
  const n = random(11), oval = (px, py, a, b, r, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(px, py, a, b, r, 0, 7); x.fill(); };
  const cell = ([a, b], f) => { x.save(); x.translate(a * 512, b * 512); x.beginPath(); x.rect(2, 2, 508, 508); x.clip(); f(); x.restore(); };
  cell(FERN, () => { for (let i = 0; i < 15; i++) { const a = (i * 7 % 15 / 14 - .5) * 2.5 + (n() - .5) * .2, len = 300 + n() * 150, l = 20 + i * 1.5 + n() * 6, hue = 88 + n() * 20; for (let t = .1; t < 1; t += .036) { const d = a * (1 + t * .5), px = 256 + Math.sin(d) * len * t, py = 500 - Math.cos(d) * len * t + t * t * 60 * Math.abs(a), w = 44 * Math.pow(1 - t, .7) + 7; for (const k of [-1, 1]) oval(px + Math.cos(d + k * .35) * w * .5 * k, py + Math.sin(d + k * .35) * w * .5 * k, w * .56, 5.4, d + k * .35, `hsl(${hue - 4},33%,${l + t * 9}%)`); } } });
  cell(TARO, () => { const at = [[110, 330, 88, -.7], [404, 316, 92, .7], [180, 210, 100, -.35], [346, 190, 104, .4], [262, 120, 98, 0], [70, 200, 66, -1], [446, 206, 64, 1], [256, 300, 96, .1]]; for (const [px, py, r, a] of at) { x.strokeStyle = 'hsl(88,38%,34%)'; x.lineWidth = 9; x.beginPath(); x.moveTo(256, 508); x.quadraticCurveTo(256 + (px - 256) * .3, py + 90, px, py); x.stroke(); }
    for (const [px, py, r, a] of at) { const l = 31 + n() * 11; x.save(); x.translate(px, py); x.rotate(a); x.fillStyle = `hsl(${88 + n() * 12},36%,${l}%)`; x.beginPath(); x.moveTo(0, -r * .5); x.bezierCurveTo(-r * .55, -r * 1.05, -r * 1.05, -r * .2, -r * .55, r * .35); x.quadraticCurveTo(-r * .2, r * .8, 0, r * 1.15); x.quadraticCurveTo(r * .2, r * .8, r * .55, r * .35); x.bezierCurveTo(r * 1.05, -r * .2, r * .55, -r * 1.05, 0, -r * .5); x.fill(); x.strokeStyle = `hsl(86,32%,${l + 15}%)`; x.lineWidth = 4; x.beginPath(); x.moveTo(0, -r * .5); x.lineTo(0, r * 1.05); for (const k of [-1, 1]) for (const t of [0, .4, .75]) { x.moveTo(0, r * (t - .35)); x.lineTo(k * r * (.62 - t * .3), r * (t - .12)); } x.stroke(); x.restore(); } });
  cell(GRASS, () => { for (let i = 0; i < 130; i++) { const a = (n() - .5) * 1.7, len = 240 + n() * 235, bx = 256 + (n() - .5) * 150, tx = bx + Math.sin(a) * len, ty = 508 - Math.cos(a) * len * (.8 + n() * .2); x.fillStyle = `hsl(${68 + n() * 32},${36 + n() * 16}%,${27 + n() * 24}%)`; x.beginPath(); x.moveTo(bx - 5, 510); x.quadraticCurveTo(bx + (tx - bx) * .25 - 5, 508 - len * .6, tx, ty); x.quadraticCurveTo(bx + (tx - bx) * .25 + 7, 508 - len * .55, bx + 6, 510); x.fill(); } });
  cell(SHRUB, () => { const lobe = [[256, 330, 170], [140, 300, 104], [378, 286, 112], [214, 176, 108], [318, 138, 84], [96, 404, 90], [420, 404, 86], [256, 440, 140]]; for (let i = 0; i < 1900; i++) { const t = i / 1900, [lx, ly, lr] = lobe[n() * 8 | 0], a = n() * 6.283, r = Math.pow(n(), .62) * lr * 1.12, px = lx + Math.cos(a) * r, py = ly + Math.sin(a) * r; if (py > 504) continue; oval(px, py, 11 + n() * 9, 6 + n() * 4, n() * 6.3, `hsl(${84 + n() * 24},${27 + n() * 12}%,${13 + t * 24 + n() * 9 - Math.max(0, py - 280) * .03}%)`); } });
});

// 幾塊牌子畫在同一張圖上，回傳每塊的貼圖範圍
function signs(T, W, H, items) {
  let X = 4, Y = 4, R = 0; const uv = {}, place = [];
  for (const [k, [w, h, draw]] of Object.entries(items)) { if (X + w > W) { X = 4; Y += R + 8; R = 0; } place.push([X, Y, w, h, draw]); uv[k] = [X / W, 1 - (Y + h) / H, (X + w) / W, 1 - Y / H]; X += w + 8; R = Math.max(R, h); }
  if (Y + R > H) console.warn('[月台] 牌子放不下', Y + R);
  return { uv, map: picture(T, W, H, x => { for (const [a, b, w, h, draw] of place) { x.save(); x.translate(a, b); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.textAlign = 'center'; x.textBaseline = 'middle'; draw(x, w, h); x.restore(); } }) };
}
const text = (x, s, px, py, size, color, weight = 600, wide = 0) => { x.fillStyle = color; x.font = `${weight} ${size}px ${FONT}`; x.fillText(s, px, py, wide || undefined); };

// 三站共用的準備：收掉通用零件、換地坪，備好蓋東西的工具
function yard({ T, scene, world, width, reach, side }, { floor, wide, above = 2.2, wall = null, edge = null, hide = null, raise = 0, clear = null, also = /^(rail|slab|ground|equipment)$/ }) {
  const find = ruler(T, world, Math.ceil(reach) + 40), K = maker(T, world), n = random(37), v = new T.Vector3(), m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), q = [0, 0, 0], near = reach + 24;
  const paint = map => { // 地坪一張圖 12 公尺長
    const t = picture(T, 1536, Math.round(wide * 128), (x, w, h) => floor(x, w, h, 128, random(71))); for (const k of ['wrapS', 'wrapT', 'flipY', 'minFilter', 'magFilter', 'anisotropy', 'colorSpace']) t[k] = map[k]; t.repeat.set(map.repeat.x / 4, map.repeat.y); t.offset.copy(map.offset); return t;
  };
  // 枕木這類大量重複的零件會隨遠近重新填：版次一變就再收一次
  const swept = new Map(), sweepOut = o => { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); if (m.elements[15] && !m.elements[0] && !m.elements[2]) continue; find(v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld), q); if (clear(q, q)) o.setMatrixAt(i, none); } o.instanceMatrix.needsUpdate = true; swept.set(o, o.instanceMatrix.version); };
  const tidy = () => { for (const o of scene.children) if (o.isInstancedMesh && (o.name === 'equipment' || o.name === 'mast') && also.test(o.name) && swept.get(o) !== o.instanceMatrix.version) sweepOut(o); };
  let fresh = null, dusk = () => {}; const rails = [], tiles = [];
  scene.traverse(o => {
    if (!o.isMesh) return;
    if (clear && also.test(o.name) && (o.parent === scene || o.parent.name === 'section' || !o.parent.name)) { // 場景自己畫錯的股道與路基，遠近兩份都要收
      if (o.isInstancedMesh) sweepOut(o); else strip(T, o, find, clear); return;
    }
    if (!shown(o)) return;
    if (raise && o.name === 'stationHall') { find(v.fromBufferAttribute(o.geometry.attributes.position, 0).applyMatrix4(o.matrixWorld), q); if (Math.abs(q[0]) < near) { o.position.y += raise; o.updateMatrixWorld(); } return; } // 站房的門檻對齊月台
    if (o.name === 'rail' && !o.isInstancedMesh) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld), q); if (Math.abs(q[0]) < near && Math.abs(q[1]) < 24) rails.push([q[0], q[1], q[2]]); } return; }
    if (o.isInstancedMesh && /^rail-(frames|lights|names)(-back133)?$/.test(o.name)) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); find(v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld), q); if (Math.abs(q[0]) < near) o.setMatrixAt(i, none); } o.instanceMatrix.needsUpdate = true; return; }
    if (/^(platform-st6-(parts|deck|light|names)|rail-slab)$/.test(o.name)) strip(T, o, find, (a, b) => Math.abs(a[0]) < near && (a[2] > above || !!hide?.(a, b, o.name)));
    if (wall && o.name === 'rail-slab') o.material = Object.assign(o.material.clone(), { color: new T.Color(wall) });
    if (o.name === 'platform-st6-floor') { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld), q); if (Math.abs(q[0]) < near) tiles.push([q[0], q[1]]); } }
    if (/^(rail-paving|platform-st6-floor)$/.test(o.name) && o.material.map) { fresh ||= paint(o.material.map); o.material = Object.assign(o.material.clone(), { map: fresh }); if (edge) strip(T, o, find, edge); }
  });
  // 旁邊那股軌道的中心：看 j 落在 lo～hi 的鋼軌，每 4 公尺一格
  const track = (lo, hi) => { const G = new Map(); for (const [s, j] of rails) if (j > lo && j < hi) { const k = Math.round(s / 4), e = G.get(k); if (e) { e[0] = Math.min(e[0], j); e[1] = Math.max(e[1], j); } else G.set(k, [j, j]); } const L = [...G].filter(([, e]) => e[1] - e[0] > .95 && e[1] - e[0] < 1.5).map(([k, e]) => [k * 4, (e[0] + e[1]) / 2]).sort((a, b) => a[0] - b[0]); return s => { if (s <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (s <= L[i][0]) return mix(L[i - 1][1], L[i][1], (s - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L.at(-1)[1]; }; };
  // 沿線拉出來的面：line(s) 給每個里程的斷面折線 [j, h]
  const loft = (ss, line, hex, set, uv) => { let P = line(ss[0]); for (let i = 1; i < ss.length; i++) { const Q = line(ss[i]), a = ss[i - 1], b = ss[i]; for (let k = 1; k < P.length; k++) K.quad([a, ...P[k - 1]], [a, ...P[k]], [b, ...Q[k]], [b, ...Q[k - 1]], typeof hex === 'function' ? hex(k - 1, a) : Array.isArray(hex) ? hex[k - 1] : hex, set, uv ? [uv(a, P[k - 1]), uv(a, P[k]), uv(b, Q[k]), uv(b, Q[k - 1])] : null); P = Q; } };
  // 彎樑：path 是 [j, h] 的折線，往兩側各長出一半厚度
  const sweep = (s, w, path, t, hex) => { const L = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [[p[0] - y / l * t / 2, p[1] + x / l * t / 2], [p[0] + y / l * t / 2, p[1] - x / l * t / 2]]; }); for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, d] = L[i]; for (const x of [s - w / 2, s + w / 2]) K.quad([x, ...a], [x, ...b], [x, ...d], [x, ...c], hex); for (const [e, f] of [[a, c], [b, d]]) K.quad([s - w / 2, ...e], [s + w / 2, ...e], [s + w / 2, ...f], [s - w / 2, ...f], hex); } };
  // 斜的圓管：a、b 是兩端的 [s, j, h]
  const pole = (a, b, r, hex, sides = 10, set) => { const d = b.map((x, i) => x - a[i]), l = Math.hypot(...d), u = d.map(x => x / l), k = Math.abs(u[2]) < .9 ? [0, 0, 1] : [1, 0, 0], X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], e = X(u, k), m = Math.hypot(...e), f = e.map(x => x / m), g = X(u, f), at = (o, i) => { const t = i / sides * Math.PI * 2; return o.map((x, z) => x + (f[z] * Math.cos(t) + g[z] * Math.sin(t)) * r); }; for (let i = 0; i < sides; i++) K.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), hex, set); };
  // 平行月台的牌子：look 是看牌子的人面向哪，+1 背對本線、-1 面向本線
  const face = ([u0, v0, u1, v1], s0, s1, h0, h1, j, look, set = 'sign') => { const [a, b] = look * side > 0 ? [s1, s0] : [s0, s1]; K.quad([a, j, h0], [b, j, h0], [b, j, h1], [a, j, h1], 0xffffff, set, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
  // 橫著掛的牌子：way 是看牌子的人往哪邊看，+1 往 s 增加的方向
  const cross = ([u0, v0, u1, v1], s, j0, j1, h0, h1, way, set = 'sign') => { const [a, b] = way * side > 0 ? [j0, j1] : [j1, j0]; K.quad([s, a, h0], [s, b, h0], [s, b, h1], [s, a, h1], 0xffffff, set, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]); };
  const board = (uv, s, w, h0, h1, j, back = uv, t = .03) => { K.box(s - w / 2, s + w / 2, j - t, j + t, h0, h1, 0x5c6468); face(uv, s - w / 2, s + w / 2, h0, h1, j - t - .006, 1); if (back) face(back, s - w / 2, s + w / 2, h0, h1, j + t + .006, -1); };
  // 一片葉子：兩面都畫，法線朝上，才不會一半是黑的
  const leaf = ([cx, cy], s, j, h, w, t, hex = 0xffffff, turn = 0, lean = 0) => { const c = Math.cos(turn) * w / 2, d = Math.sin(turn) * w / 2, u0 = cx / 2 + .004, u1 = cx / 2 + .496, v0 = 1 - (cy + 1) / 2 + .006, v1 = 1 - cy / 2 - .004, a = [s - c, j - d, h], b = [s + c, j + d, h], e = [s + c, j + d + lean, h + t], f = [s - c, j - d + lean, h + t], U = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; K.quad(a, b, e, f, hex, 'leaf', U); K.quad(b, a, f, e, hex, 'leaf', [U[1], U[0], U[3], U[2]]); };
  const clump = (cell, s, j, h, w, t, hex) => { const a = n() * 3; for (const d of [0, 1.25]) leaf(cell, s, j, h, w, t, hex, a + d); };
  // 三人座的椅面：回傳給量測用
  const seats = [], bench = (s, j, y, way, off = [-.62, 0, .62]) => { for (const d of off) seats.push({ s: s + d, j, y, w: .5, way }); };
  // 燈籠形的月台燈
  const lamp = (s, j, h = 0, tall = 3.05, tone = 0x6f5f49) => { K.box(s - .15, s + .15, j - .15, j + .15, h, h + .24, 0x9a968b); K.tube(s, j, h + .24, h + .7, .07, .05, tone); K.tube(s, j, h + .7, h + tall, .04, .036, tone, 'solid', 8); K.tube(s, j, h + tall, h + tall + .07, .05, .13, tone); K.tube(s, j, h + tall + .07, h + tall + .36, .12, .2, 0xf4ecd8, 'glow'); K.tube(s, j, h + tall + .36, h + tall + .41, .33, .33, tone); K.tube(s, j, h + tall + .41, h + tall + .5, .33, .09, tone); };
  const finish = (mats = {}, extra = {}) => {
    const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide });
    const leafy = new T.MeshLambertMaterial({ map: foliage(T), vertexColors: true, alphaTest: .42 }); leafy.map.anisotropy = 4;
    const g = K.build({ solid, glow, leaf: leafy, far: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), ...mats }); world(0, 0, 0, v);
    for (const o of g.children) { if (/ leaf$/.test(o.name)) { const N = o.geometry.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); } o.receiveShadow = true; o.castShadow = !/ (glow|sign|shade)$/.test(o.name); }
    // 月台燈只微微照到旁邊的樹叢與地面
    const dim = [leafy, mats.hill, mats.dirt].filter(Boolean); for (const o of dim) o.emissiveMap = o.map; dusk = () => { const N = window.RideEnv2?.look?.F?.N || 0; for (const o of dim) o.emissive.setRGB(1, .88, .7).multiplyScalar(N * (o === mats.dirt ? .04 : .15)); };
    scene.add(g); return { seats: seats.length ? seats : null, frame: () => dusk(), ...extra }; // 沒有自己擺椅子的站，座位照場景裡的椅子量
  };
  return { K, n, tidy: () => { tidy(); dusk(); }, tiles, track, loft, sweep, pole, face, cross, board, leaf, clump, seats, bench, lamp, finish, mid: s => width(s) / 2 };
}
// 舊水泥的斑駁：深淺色塊、細砂、接縫
const weather = (x, w, h, y0, n, { base, dark = '70,66,56', light = '232,228,214', seam = 0, blot = 60, grit = 5200 }) => {
  x.fillStyle = base; x.fillRect(0, y0, w, h - y0);
  for (let i = 0; i < blot; i++) { const a = n() * w, b = y0 + n() * (h - y0), R = 30 + n() * 130, g = x.createRadialGradient(0, 0, 0, 0, 0, R), c = n() < .62 ? dark : light; g.addColorStop(0, `rgba(${c},${.05 + n() * .12})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; for (const d of [-w, 0, w]) { x.save(); x.translate(a + d, b); x.beginPath(); x.rect(-R, y0 - b, R * 2, h - y0); x.fill(); x.restore(); } }
  for (let i = 0; i < grit; i++) { x.fillStyle = n() < .55 ? `rgba(${dark},.17)` : `rgba(${light},.17)`; x.fillRect(n() * w, y0 + n() * (h - y0), 1 + n() * 1.8, 1 + n() * 1.4); }
  if (seam) for (let i = 0; i < w; i += seam) { x.fillStyle = `rgba(${dark},.5)`; x.fillRect(i, y0, 2, h - y0); }
};

// ── 三貂嶺：靠山的第二月台。岩壁上爬滿蕨類、水泥平頂雨棚頂上長草，往北是跨過兩股軌道的防落石棚，對岸是基隆河谷 ──
function sandiaoling(ctx) {
  const { T, width, side } = ctx, CROSS = -64, ROOF = [-112, -56.5], SHED = [[-48, -9], [4, 84]];
  const Y = yard(ctx, {
    wide: 4.3, wall: 0x9b978b, raise: 2.5, hide: (a, b, name) => name === 'platform-st6-parts' || name === 'rail-slab' && a[0] > CROSS - 1.2 && b[0] < CROSS + 1.2 && b[1] < .9, edge: (a, b) => a[0] > CROSS - 1.2 && b[0] < CROSS + 1.2 && b[1] < .9,
    floor(x, w, h, M, n) { weather(x, w, h, 0, n, { base: '#aea48e', seam: 384, blot: 90 });
      for (let i = 0; i < 16; i++) { const a = i * 96, c = 168 + n() * 22; x.fillStyle = `rgb(${c},${c - 3},${c - 12})`; x.fillRect(a, 0, 95, M * .42); x.fillStyle = 'rgba(60,56,46,.55)'; x.fillRect(a + 94, 0, 2.5, M * .42); } x.fillStyle = 'rgba(60,56,46,.6)'; x.fillRect(0, M * .42, w, 3); // 月台邊的石條
      for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(196,112,52,${.16 + n() * .4})`; x.fillRect(n() * w, M * .78 + n() * 3, 20 + n() * 70, 9 + n() * 2); } // 褪色的橘線
      for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${70 + n() * 30},${92 + n() * 26},48,${.08 + n() * .22})`; const e = n() < .6; x.beginPath(); x.arc(n() * w, e ? h - n() * n() * 90 : n() * 26, 1 + n() * 5, 0, 7); x.fill(); } } // 牆腳與月台邊的青苔
  });
  const { K, n, loft, face, board, leaf, clump, bench, lamp } = Y, t2 = Y.track(-8.8, -3.7), W = s => width(s), OUT = s => t2(s) - 1.78, LOW = -.42;
  const sheltered = (s, d = 0) => SHED.some(([a, b]) => s > a - d && s < b + d), under = s => s > ROOF[0] && s < ROOF[1];
  // 靠山那面：岩壁往上接到山坡
  const lump = (s, k) => Math.sin(s * .37 + k * 2.1) * .5 + Math.sin(s * .83 + k * 4.7) * .32 + Math.sin(s * 1.9 + k) * .18, taper = s => clamp(Math.min(s + 178, 126 - s) / 26, 0, 1);
  const slope = [[.1, -.4], [.16, .9], [.3, 2.2], [.62, 3.7], [1.2, 5.6], [2.5, 8], [5.2, 11], [10, 15], [19, 21]];
  const hill = s => { const t = taper(s), deep = sheltered(s, .5) ? .75 : 0; return slope.map(([j, h], k) => [W(s) + deep + j + (k > 1 ? lump(s, k) * (.12 + k * .11) : lump(s, k) * .04), k ? h * (.12 + .88 * t) + (k > 3 ? lump(s * .7, k + 3) * k * .16 : 0) : h]); };
  loft(steps(-180, 128, 2.2), hill, (k, s) => { const w = n(); return k < 4 ? [0xcfc6ac, 0xdcd3ba, 0xb6bf8e, 0xc2c99c][w * 4 | 0] : [0x6f8a48, 0x7b9450, 0x64803f][w * 3 | 0]; }, 'hill', (s, [j, h]) => [s / 5, (h + j * .5) / 5]);
  const at = (s, h) => { const L = hill(s); for (let k = 1; k < L.length; k++) if (h <= L[k][1]) { const t = (h - L[k - 1][1]) / (L[k][1] - L[k - 1][1]); return [mix(L[k - 1][0], L[k][0], t), h]; } return L.at(-1); };
  for (const s of steps(-172, 120, .55)) { const dark = under(s) || sheltered(s), k = taper(s), top = dark ? 2.5 : 9; if (k < .3) continue; for (let i = 0; i < 3; i++) { const h = (dark ? n() : n() * n()) * top * k + .05, a = s + n(), [j] = at(a, h), z = (dark ? .4 : .55) + n() * (dark ? .5 : .75), c = n(); leaf(c < .72 ? FERN : c < .9 ? SHRUB : TARO, a, j - .04, h - z * .3, z * 1.25, z, dark ? 0xb9c4a8 : 0xffffff, (n() - .5) * .9, -.18 - n() * .3); } }
  for (const s of steps(-170, 118, 1.7)) { const k = taper(s); if (k < .4) continue; for (const h of [6.5, 9.5, 13]) { const a = s + n() * 1.6, y = (h + n() * 2) * k, [j] = at(a, y); clump(n() < .5 ? SHRUB : GRASS, a, j, y - .35, 1.7 + n() * 1.4, 1.3 + n() * 1.1); } }

  // 雨棚：水泥平頂往軌道側挑出，白色方柱，頂上長滿姑婆芋與雜草
  const S = steps(...ROOF, 3.6), lip = .32, post = s => W(s) - 1.35, PALE = 0xd6d1c1;
  loft(S, s => [[W(s) + .2, 2.72], [post(s), 2.74], [lip, 2.9], [lip, 3.18], [W(s) + .3, 3.02]], [0xc9c3b2, 0xc4beac, 0xa9b9b0, 0x7d7a66]);
  for (const s of ROOF) { K.quad([s, lip, 2.9], [s, lip, 3.18], [s, W(s) + .2, 3.02], [s, W(s) + .2, 2.72], 0xa7a798); }
  for (const [i, s] of S.entries()) { const e = i === 0 ? .2 : i === S.length - 1 ? -.2 : 0, j = post(s); K.box(s + e - .13, s + e + .13, j - .13, j + .13, 0, 2.74, PALE); K.box(s + e - .135, s + e + .135, j - .135, j + .135, 0, .16, 0x8f8b7d); if (i) K.box(S[i - 1], s, j - .12, j + .12, 2.46, 2.76, 0xcfc9b8); if (i && i % 2) K.box(s - 2.5, s - 1.2, 1.32, 1.4, 2.76, 2.83, 0xfff1d0, 'glow'); }
  for (const s of [-108, -97, -86.5, -69.4, -58.6]) K.tube(s, .62, 0, 2.9, .035, .035, 0x84867f, 'solid', 8);
  for (const s of steps(ROOF[0] + .6, ROOF[1] - .6, .62)) { const c = n(), j = mix(lip + .15, W(s) - .4, Math.pow(n(), .8)); clump(c < .3 ? TARO : c < .62 ? GRASS : SHRUB, s, j, 3.0, .8 + n() * .8, .55 + n() * .7); if (n() < .4) leaf(FERN, s, lip - .02, 2.98 - n() * .1, .7, .42, 0xffffff, (n() - .5) * .5, -.12); }

  // 牌子
  const BLUE = '#1f3d9c', plate = (x, w, h, draw) => { x.fillStyle = '#eef0ee'; x.fillRect(0, 0, w, h); draw(); };
  const go = (a, b) => (x, w, h) => plate(x, w, h, () => { x.strokeStyle = '#6d4a2f'; x.lineWidth = 16; x.strokeRect(8, 8, w - 16, h - 16); text(x, '三 貂 嶺', w / 2, h * .27, 92, BLUE, 700); text(x, 'Sandiaoling', w / 2, h * .49, 42, BLUE, 500); x.fillStyle = BLUE; x.fillRect(24, h * .6, w - 48, 4); text(x, a[0], w * .25, h * .72, 44, BLUE); text(x, a[1], w * .25, h * .87, 28, BLUE, 500); text(x, b[0], w * .75, h * .72, 44, BLUE); text(x, b[1], w * .75, h * .87, 28, BLUE, 500); text(x, '↔', w / 2, h * .75, 58, BLUE); });
  const SOUTH = ['牡丹', 'Mudan 3.52 km'], NORTH = ['猴硐', 'Houtong 2.54 km'];
  const { uv, map } = signs(T, 2048, 912, {
    two: [620, 172, (x, w, h) => { x.fillStyle = BLUE; x.fillRect(0, 0, w, h); x.strokeStyle = '#dfe4ee'; x.lineWidth = 4; x.strokeRect(8, 8, w - 16, h - 16); text(x, '第 二 月 台', w / 2, h * .38, 82, '#f4f6fa', 700); text(x, 'PLATFORM 2', w / 2, h * .79, 40, '#f4f6fa', 600); }],
    way: [620, 172, (x, w, h) => { x.fillStyle = BLUE; x.fillRect(0, 0, w, h); x.strokeStyle = '#dfe4ee'; x.lineWidth = 4; x.strokeRect(8, 8, w - 16, h - 16); text(x, '往基隆 台北 高雄方面旅客', w / 2, h * .32, 46, '#f4f6fa', 700, w - 40); text(x, '請在本月台乘車', w / 2, h * .72, 50, '#f4f6fa', 700); }],
    name: [120, 520, (x, w, h) => plate(x, w, h, () => { ['三', '貂', '嶺'].forEach((c, i) => text(x, c, w / 2, 76 + i * 120, 98, BLUE, 700)); text(x, 'Sandiaoling', w / 2, h - 60, 22, BLUE, 600, w - 8); })],
    care: [100, 560, (x, w, h) => { x.fillStyle = '#23305e'; x.fillRect(0, 0, w, h); [...'注意兩方來車'].forEach((c, i) => text(x, c, w / 2, 56 + i * 90, 72, '#f1f1ec', 700)); }],
    four: [150, 260, (x, w, h) => { x.fillStyle = '#2f63b8'; x.fillRect(0, 0, w, h); [...'4輛車'].forEach((c, i) => text(x, c, w * .72, 52 + i * 78, 58, '#fff', 700)); [...'電車停'].forEach((c, i) => text(x, c, w * .28, 52 + i * 78, 58, '#fff', 700)); }],
    eight: [150, 260, (x, w, h) => { x.fillStyle = '#2f63b8'; x.fillRect(0, 0, w, h); [...'8輛車'].forEach((c, i) => text(x, c, w * .72, 52 + i * 78, 58, '#fff', 700)); [...'電車停'].forEach((c, i) => text(x, c, w * .28, 52 + i * 78, 58, '#fff', 700)); }],
    hillward: [560, 330, go(SOUTH, NORTH)], riverward: [560, 330, go(NORTH, SOUTH)],
  });
  for (const [s, k] of [[-66.4, 'two'], [-60.2, 'way'], [-95, 'two']]) { board(uv[k], s, 1.55, 2.28, 2.71, .98); for (const d of [-.6, .6]) K.box(s + d - .012, s + d + .012, .97, .99, 2.71, 2.9, 0x6c7072); }
  for (const [i, s] of S.entries()) { if (i === 0 || i === S.length - 1) continue; const j = post(s) - .14; if (i % 3 === 0) { K.box(s - .1, s + .1, j - .02, j, 1.25, 2.12, 0x8b8f92); face(uv.name, s - .1, s + .1, 1.25, 2.12, j - .025, 1); } else if (i % 5 === 2) { K.box(s - .08, s + .08, j - .02, j, 1.3, 2.2, 0x23305e); face(uv.care, s - .08, s + .08, 1.3, 2.2, j - .025, 1); } }
  const stand = (s, j, base, look) => { for (const d of [-.86, .86]) K.box(s + d - .04, s + d + .04, j - .04, j + .04, base, base + 2.0, 0x6d4a2f); K.box(s - .82, s + .82, j - .03, j + .03, base + .98, base + 1.94, 0x6d4a2f); face(look > 0 ? uv.hillward : uv.riverward, s - .8, s + .8, base + 1, base + 1.92, j - .036 * look, look); };
  stand(-119, W(-119) - .75, 0, 1);

  // 防落石棚：靠山一排柱、靠河一排像鰭片的厚柱，上面是橫樑與水泥頂
  const CON = 0x8b897f, DEEP = 0x66655d, bays = ([a, b]) => steps(a, b, 4), jr = s => OUT(s) - 2.95;
  for (const seg of SHED) { const L = bays(seg);
    loft(L, s => [[jr(s) - .75, 6.05], [W(s) + 1.3, 6.05]], DEEP); loft(L, s => [[W(s) + 1.3, 6.5], [jr(s) - .75, 6.5]], 0x7f7e70); loft(L, s => [[jr(s) - .75, 5.75], [jr(s) - .75, 6.95], [jr(s) - .45, 6.95], [jr(s) - .45, 5.75], [jr(s) - .75, 5.75]], [0x9c9a8f, 0xa7a598, DEEP, DEEP]);
    loft(L, s => [[W(s) + .72, 0], [W(s) + .78, 6.05]], 0x4b4b43); // 柱後的擋牆
    for (const s of steps(seg[0] + 1, seg[1] - 1, 2)) K.box(s - .16, s + .16, jr(s) - .6, W(s) + .7, 5.68, 6.06, 0x74736a);
    for (const [i, s] of L.entries()) { const e = i === 0 ? .4 : i === L.length - 1 ? -.4 : 0, r = jr(s), w = W(s), c = i % 3 ? CON : 0x959388;
      K.box(s + e - .4, s + e + .4, r - .72, r + .42, -5, 5.9, c); K.box(s + e - .34, s + e + .34, w - .02, w + .74, 0, 5.9, i % 2 ? 0x77766c : 0x6f6e65); K.quad([s + e - .34, w - .02, 4.5], [s + e - .34, w - .75, 5.3], [s + e + .34, w - .75, 5.3], [s + e + .34, w - .02, 4.5], 0x7d7c72); K.box(s + e - .34, s + e + .34, w - .75, w, 5.3, 5.8, 0x77766c); for (const d of [-.34, .34]) K.quad([s + e + d, w, 4.5], [s + e + d, w - .75, 5.3], [s + e + d, w - .75, 5.31], [s + e + d, w, 5.31], 0x6b6a61); }
    for (const [s, d] of [[seg[0], -1], [seg[1], 1]]) K.box(Math.min(s, s + d * .45), Math.max(s, s + d * .45), jr(s) - .75, W(s) + 1.5, 5.62, 7.3, 0x8f8d82);
    for (const s of steps(seg[0] + .5, seg[1] - .5, 1.1)) { clump(n() < .6 ? GRASS : SHRUB, s, jr(s) - .3 + n() * 1.6, 6.45, 1.3 + n(), .7 + n() * .8); if (n() < .5) leaf(FERN, s, jr(s) - .8, 6.6, 1, .7, 0xffffff, 0, -.3); clump(n() < .5 ? TARO : SHRUB, s, W(s) - .4 + n() * 1.4, 6.45, 1.3 + n(), .9 + n()); } }

  // 對面的第一月台：石條邊、水泥面、褪色橘線，外側是擋土牆與欄杆
  const P1 = steps(-146, 98, 4), rim = s => s > -80.5 && s < -50 ? OUT(s) - 3.6 : jr(s) + .3;
  loft(P1, s => [[OUT(s), -1.75], [OUT(s), LOW], [OUT(s) - .42, LOW], [OUT(s) - .82, LOW + .002], [OUT(s) - .9, LOW + .002], [rim(s), LOW], [rim(s), -8]], [0x77746a, 0xb9b5a8, 0xa39f92, 0xb8834f, 0xa29e91, 0x6f6d62]);
  for (let i = 1; i < P1.length; i++) for (let k = 0; k < 4; k++) { const s = mix(P1[i - 1], P1[i], k / 4); K.box(s - .01, s + .01, OUT(s) - .42, OUT(s) + .004, LOW, LOW + .012, 0x8f8b7e); }
  const rail = (a, b) => { const R = steps(a, b, 2); for (let i = 1; i < R.length; i++) { const u = R[i - 1], v = R[i], ju = rim(u) + .12, jv = rim(v) + .12; for (const [h, t] of [[1.02, .055], [.16, .04]]) { K.quad([u, ju, LOW + h], [v, jv, LOW + h], [v, jv, LOW + h + t], [u, ju, LOW + h + t], 0x93a0a4); K.quad([u, ju - .05, LOW + h + t], [v, jv - .05, LOW + h + t], [v, jv + .02, LOW + h + t], [u, ju + .02, LOW + h + t], 0xaab5b8); } for (let k = 0; k < 8; k++) { const s = mix(u, v, k / 8), j = mix(ju, jv, k / 8), w = k ? .013 : .04; K.quad([s - w, j, LOW], [s + w, j, LOW], [s + w, j, LOW + 1.04], [s - w, j, LOW + 1.04], k ? 0x9caaae : 0x84918f); } } };
  rail(-49, 97);
  for (const s of [-56, -38, -22, 12, 28, 44, 60, 76]) lamp(s, OUT(s) - 1.9, LOW); for (const s of [-53, 91, -128]) lamp(s, W(s) - 1.1); for (const s of [-92, -108, -124]) lamp(s, OUT(s) - 1.6, LOW);
  const stop = (key, s, j, h) => { K.box(s - .02, s + .02, j - .35, j, h + .38, h + .42, 0x6f5f49); K.box(s - .012, s + .012, j - .46, j - .14, h - .12, h + .4, 0x2f63b8); for (const w of [1, -1]) Y.cross(uv[key], s - .016 * w, j - .46, j - .14, h - .12, h + .4, w); };
  stop('four', -53, W(-53) - 1.1, 2.3); stop('eight', -108, OUT(-108) - 1.6, LOW + 2.3); stand(-120, OUT(-120) - 2.2, LOW, -1);

  // 平交道板與月台邊的踏階
  { const s0 = CROSS - 1.3, s1 = CROSS + 1.3, c2 = t2(CROSS), far = OUT(CROSS), h = -1.02, WOOD = [0x5a4b40, 0x64544a, 0x51443a];
    [[-.02, -1.18], [-1.34, -2.3], [-2.46, -3.0], [-3.0, c2 + 1.2], [c2 + 1.2, c2 + .64], [c2 + .48, c2 - .48], [c2 - .64, far + .02]].forEach(([a, b], i) => { for (let k = 0; k < 2; k++) K.box(mix(s0, s1, k / 2) + .01, mix(s0, s1, (k + 1) / 2) - .01, b, a, h - .12, h, i === 3 ? 0xa9a597 : WOOD[(i + k) % 3]); });
    for (let i = 0; i < 3; i++) K.box(CROSS - 1.1, CROSS + 1.1, .86 - (i + 1) * .287, .9, -1.8, -.25 * (i + 1), [0xa29e92, 0x98948a, 0x8e8a7f][i]); for (const d of [-1.1, 1.1]) K.quad([CROSS + d, 0, -1.8], [CROSS + d, .86, -1.8], [CROSS + d, .86, 0], [CROSS + d, 0, 0], 0x827e73); K.quad([CROSS - 1.1, .86, -.3], [CROSS + 1.1, .86, -.3], [CROSS + 1.1, .86, 0], [CROSS - 1.1, .86, 0], 0x827e73);
    K.box(CROSS - 1.3, CROSS + 1.3, far - .9, far + .01, LOW - .35, LOW - .3, 0x8e8a7f); }

  // 站房南邊的廢棄站舍：斑駁水泥牆、空窗洞，屋頂被芒草佔滿
  { const A = -133, B = -86, L = steps(A, B, 4.7), jf = s => OUT(s) - 3.35, H = LOW + 3.0, WALL = [0x8d887a, 0x969183, 0x858172, 0x9b9687];
    loft(steps(A - 13, B + 5, 4), s => [[rim(s), LOW], [rim(s) - 5.5, LOW - .3], [rim(s) - 6.5, -8]], [0x6f7a4a, 0x5f6c42]);
    for (let i = 1; i < L.length; i++) { const u = L[i - 1], v = L[i], wa = mix(u, v, .3), wb = mix(u, v, .72), door = i % 3 === 2, h0 = door ? LOW : LOW + .95, h1 = LOW + 2.15, f = (s, h, d = 0) => [s, jf(s) + d, h], c = WALL[i % 4];
      K.quad(f(u, LOW), f(wa, LOW), f(wa, H), f(u, H), c); K.quad(f(wb, LOW), f(v, LOW), f(v, H), f(wb, H), c); K.quad(f(wa, h1), f(wb, h1), f(wb, H), f(wa, H), c); if (!door) K.quad(f(wa, LOW), f(wb, LOW), f(wb, h0), f(wa, h0), c); K.quad(f(wa, h0, -.4), f(wb, h0, -.4), f(wb, h1, -.4), f(wa, h1, -.4), 0x23281f); for (const s of [wa, wb]) K.quad(f(s, h0), f(s, h0, -.4), f(s, h1, -.4), f(s, h1), 0x6d695d); K.quad(f(wa, h0), f(wb, h0), f(wb, h0, -.4), f(wa, h0, -.4), 0x7a7668);
      if (!door) for (let k = 1; k < 5; k++) { const s = mix(wa, wb, k / 5); K.quad(f(s - .02, h0, -.05), f(s + .02, h0, -.05), f(s + .02, h1, -.05), f(s - .02, h1, -.05), 0x7d8a80); } K.box(u - .16, u + .16, jf(u) - .05, jf(u) + .1, LOW, H, 0xa19c8d); }
    loft(L, s => [[jf(s) - .1, H], [jf(s) + .28, H], [jf(s) + .28, H + .16], [jf(s) + .06, H + .16], [jf(s) + .06, H + .55], [jf(s) - .16, H + .55], [jf(s) - .16, H + .1], [jf(s) - 4.2, H + .1], [jf(s) - 4.2, -7]], [0x6e6a5e, 0x8f8a7c, 0x7f7b6e, 0x8a8577, 0x757164, 0x757164, 0x6b7048, 0x837f71]); for (const s of [A, B]) K.quad([s, jf(s), LOW], [s, jf(s) - 4.2, LOW], [s, jf(s) - 4.2, H + .1], [s, jf(s), H + .1], 0x837f71);
    for (const s of steps(A + .4, B - .4, .5)) { clump(n() < .68 ? GRASS : SHRUB, s, jf(s) - .5 - n() * 3.4, H, 1.3 + n() * 1.1, .8 + n() * 1.0); if (n() < .42) leaf(n() < .5 ? FERN : SHRUB, s, jf(s) + .3, H - .15 - n() * .5, .9 + n() * .5, .8, 0xe8efd8, (n() - .5) * .4, -.1); }
    for (const s of [-90, -97.5, -101, -113, -127]) { const j = OUT(s) - 2.4; K.tube(s, j, LOW, LOW + .38, .16, .24, 0x9b5338); for (const [w, h] of [[1.1, 1.0], [.9, 1.3]]) clump(SHRUB, s, j, LOW + .25, w * (.8 + n() * .5), h * (.7 + n() * .5)); } }
  for (const s of steps(-144, 97, 1.5)) { if (s > -82 && s < -50) continue; clump(n() < .5 ? GRASS : SHRUB, s, rim(s) - .7 - n() * 1.2, LOW - 1.1 - n(), 1.5 + n(), 1.2 + n() * .7); }

  // 水泥長凳：柱子前面一排，北段在防落石棚裡，看出去是柱間的河谷
  for (const s of [-105.4, -94.4, -83.4, -75, -69.4, -60.4, -42, -30, -18, 10, 22, 34, 46, 58, 70]) { const j = W(s) - 1.95; K.box(s - 1, s + 1, j - .21, j + .21, .36, .45, 0xb7b3a6); for (const d of [-.72, .72]) K.box(s + d - .13, s + d + .13, j - .16, j + .16, 0, .36, 0x928e82); bench(s, j, .45, 1); }
  const rock = picture(T, 512, 512, (x, w, h) => { const r = random(5); weather(x, w, h, 0, r, { base: '#a9a28c', blot: 120, grit: 5000 }); for (let i = 0; i < 1500; i++) { const g = r(); x.fillStyle = `rgba(${70 + g * 50},${100 + g * 45},${46 + g * 20},${.12 + r() * .3})`; x.beginPath(); x.ellipse(r() * w, r() * h, 3 + r() * 12, 2 + r() * 6, r() * 3, 0, 7); x.fill(); } x.strokeStyle = 'rgba(50,46,36,.35)'; for (let i = 0; i < 34; i++) { x.lineWidth = 1 + r() * 2.5; x.beginPath(); let a = r() * w, b = r() * h; x.moveTo(a, b); for (let k = 0; k < 4; k++) x.lineTo(a += (r() - .4) * 60, b += (r() - .5) * 40); x.stroke(); } }, true);
  return Y.finish({ sign: new T.MeshLambertMaterial({ map, side: T.DoubleSide }), hill: new T.MeshLambertMaterial({ map: rock, vertexColors: true, side: T.DoubleSide }) });
}

const speckle = (T, base, dark, light, k = 9) => picture(T, 256, 256, (x, w, h) => { const n = random(k); x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { x.fillStyle = n() < .5 ? dark : light; x.globalAlpha = .25 + n() * .55; x.beginPath(); x.ellipse(n() * w, n() * h, 1 + n() * 2, .8 + n() * 1.5, n() * 3, 0, 7); x.fill(); } }, true);

// ── 十分：兩側都靠車的島式月台。深色弧形鋼柱撐著長雨棚，一邊是站房，一邊是基隆河與靜安吊橋 ──
function shifen(ctx) {
  const { T, trip, end } = ctx, NEAR = 126;
  // 對向那股在資料裡比本線高出一公尺左右，站內其實同高：拉平，車才會貼著月台停
  const beside = trip.style.neighbors, loop = new Map(); trip.style.neighbors = (r, h = trip.style.crossSection(r)) => (beside.call(trip.style, r, h) || []).map(n => Math.abs(r - end.s) < 190 ? Object.assign(Object.create(Object.getPrototypeOf(n)), n, { y: h.y }) : n);
  for (let s = -160; s <= 176; s += 4) { const r = end.s + s, h = trip.style.crossSection(r), n = trip.style.neighbors(r, h)[0]; if (n) loop.set(s, ((n.x - h.x) * h.cs - (n.z - h.z) * h.sn) * end.side - end.d); }
  const jc = s => { const k = clamp(Math.floor(s / 4) * 4, -156, 168), a = loop.get(k), b = loop.get(k + 4) ?? a; return a == null ? 7.9 : mix(a, b, clamp((s - k) / 4, 0, 1)); }, W = s => jc(clamp(s, -58, 58)) - 1.79, HALF = 3.75, CAP = 58, GAP = [1, 3.5];
  const Y = yard({ ...ctx, width: W }, { wide: HALF, floor() {}, above: -9, hide: () => true, edge: () => true,
    clear: (a, b) => Math.abs(a[0]) < NEAR && Math.abs(b[0]) < NEAR + 4 && a[1] > .55 && b[1] < 17 || a[0] > NEAR - 4 && b[0] < 178 && a[1] > -.8 && b[1] < 6 && a[2] > -.96 });
  const { K, n, loft, sweep, face, board, leaf, clump, bench, lamp } = Y, mid = s => W(s) / 2;

  // 月台：洗石子地面，兩側邊石與褐黃色的線
  const floor = picture(T, 1536, 480, (x, w, h) => { const r = random(71), M = 128; weather(x, w, h, 0, r, { base: '#94918a', blot: 70, grit: 21000, dark: '58,56,52', light: '226,224,214' }); x.fillStyle = '#b3afa4'; x.fillRect(0, 0, w, M * .34); for (let i = 0; i < 16; i++) { x.fillStyle = `rgba(80,76,66,${.04 + r() * .1})`; x.fillRect(i * 96, 0, 96, M * .34); x.fillStyle = 'rgba(66,62,54,.55)'; x.fillRect(i * 96, 0, 2, M * .34); } x.fillStyle = 'rgba(66,62,54,.55)'; x.fillRect(0, M * .34, w, 2.5); x.fillStyle = '#b8883f'; x.fillRect(0, M * .98, w, 13); for (let i = 0; i < 260; i++) { x.fillStyle = 'rgba(140,136,126,.5)'; x.fillRect(r() * w, M * .98 + r() * 12, 2 + r() * 12, 1.5); } for (const a of [0, 768]) { x.fillStyle = 'rgba(66,62,54,.4)'; x.fillRect(a, M * .34, 2.5, h); } }, true);
  loft(steps(-CAP, CAP, 2.4), s => [[0, 0], [mid(s), 0]], 0xffffff, 'floor', (s, [j]) => [s / 12, 1 - j / HALF]);
  for (const [a, b, cut] of [[-CAP, GAP[0], 0], [...GAP, .9], [GAP[1], CAP, 0]]) { loft(steps(a, b, 2.4), s => [[mid(s), 0], [W(s) - cut, 0]], 0xffffff, 'floor', (s, [j]) => [s / 12, 1 - (W(s) - j) / HALF]); loft(steps(a, b, 2.4), s => [[W(s) - cut, 0], [W(s) - cut, -1.9]], 0x8f8b80); }
  loft(steps(-CAP, CAP, 2.4), s => [[0, 0], [0, -1.9]], 0x8f8b80); for (const s of [-CAP, CAP]) K.quad([s, 0, -1.9], [s, W(s), -1.9], [s, W(s), 0], [s, 0, 0], 0x8f8b80);

  // 站房那側：一股軌道、道碴、草地，再過去是第一月台的石砌擋牆
  const P1 = [-7, 96], EDGE = 11.2, TOP = .12, on1 = s => s > P1[0] && s < P1[1];
  loft(steps(-NEAR, NEAR, 3), s => { const c = jc(s), a = Math.abs(s) < CAP ? W(s) - .3 : Math.min(.55, c - 1.7), g = Math.max(c + 2.4, 0); return [[a, -1.8], [c - 1.65, -1.72], [c - 1.25, -1.2], [c + 1.25, -1.2], [c + 1.7, -1.62], [g, -1.55], [Math.max(g + .5, EDGE - .4), -1.5], [Math.max(g + 1, 16.6), -1.75], [23, -2.6]]; }, k => [0x7d7a55, 0xa9a49b, 0xb4afa6, 0xa9a49b, 0x7f7f4e, 0x74803f, 0x6e7b3c, 0x687739][k], 'dirt', (s, [j]) => [s / 2.4, j / 2.4]);
  { const R = steps(-NEAR, NEAR, 3); for (const d of [-.5735, .5735]) { loft(R, s => [[jc(s) + d - .055, -1.13], [jc(s) + d - .034, -1.01], [jc(s) + d + .034, -1.01], [jc(s) + d + .055, -1.13]], [0x7b4a33, 0xcfccc6, 0x7b4a33], 'far'); } for (let s = -NEAR; s < NEAR; s += .62) K.box(s - .11, s + .11, jc(s) - 1.05, jc(s) + 1.05, -1.22, -1.125, n() < .5 ? 0x8d8880 : 0x98938a, 'far'); }
  for (const s of steps(-NEAR + 4, NEAR - 4, 1.1)) for (const j of [jc(s) + 2.3 + n() * .8, on1(s) ? EDGE - .25 : 12 + n() * 3]) if (n() < .75) clump(GRASS, s + n(), j, -1.58, .5 + n() * .5, .25 + n() * .4, 0xd6dcb4);
  loft(steps(...P1, 3), s => [[EDGE, -1.6], [EDGE, TOP - .16], [EDGE - .06, TOP - .16], [EDGE - .06, TOP], [EDGE + .4, TOP], [16.4, TOP], [16.4, -2.4]], [0xb3ada0, 0x9d998d, 0xb9b5a9, 0xb9b5a9, 0xa8a498, 0x8f8b80], 'dirt', (s, [j, h]) => [s / 2.4, (h + j) / 2.4]); for (const s of P1) K.quad([s, EDGE, -1.6], [s, 16.4, -1.6], [s, 16.4, TOP], [s, EDGE, TOP], 0x9d998d, 'far');
  for (const s of [-4, 1.2, 6, 9.6, 14, 18.5, 22.6, 27, 33, 41, 50]) { const j = s > 5 && s < 26 ? 14.9 : 13.2; K.tube(s, j, TOP, TOP + .4, .17, .25, 0x9b5338, 'far'); for (const [w, h] of [[.95, .9], [.75, 1.2]]) clump(SHRUB, s, j, TOP + .28, w * (.8 + n() * .4), h * (.8 + n() * .5)); }
  for (const s of steps(30, 95, 1.2)) clump(n() < .8 ? SHRUB : GRASS, s, 15.9 + n() * .4, TOP - .1, 1.3 + n() * .5, .9 + n() * .5, 0xdfe6b4);

  // 平交道：從站房走過來，兩頭都有踏階
  { const [a, b] = GAP, s0 = a + .1, s1 = b - .1, c = jc(2), w = W(2), h = -1.03; for (const [x, y] of [[w + .02, c - .64], [c - .5, c + .5], [c + .64, EDGE - .9]]) for (let k = 0; k < 2; k++) K.box(mix(s0, s1, k / 2) + .01, mix(s0, s1, (k + 1) / 2) - .01, x, y, h - .15, h, [0x6a5a4c, 0x5f5146][k]);
    for (let i = 0; i < 3; i++) { K.box(a, b, w - .9, w - .9 + (i + 1) * .3, -1.8, -.25 * (i + 1), 0xa39f93 - i * 0x0a0a0a); K.box(a, b, EDGE - (i + 1) * .3, EDGE, -1.6, TOP - .28 * (i + 1), 0xa39f93 - i * 0x0a0a0a); } for (const s of GAP) { K.quad([s, w - .9, -1.8], [s, w, -1.8], [s, w, 0], [s, w - .9, 0], 0x8f8b80); for (const j of [w - .92, w - .06]) K.tube(s + (s === a ? -.08 : .08), j, 0, .92, .03, .03, 0x4a5668, 'solid', 8); K.box(s + (s === a ? -.1 : .06), s + (s === a ? -.06 : .1), w - .92, w - .06, .86, .92, 0x4a5668); } }

  // 雨棚：中間一排弧形鋼柱往兩側張開，屋面中間低、兩邊高，水從柱邊的落水管走
  const ROOF = [-47, 46.5], COL = steps(...ROOF, 5.2), STEEL = 0x46536a, WIDE = 2.55, low = 3.22, high = 3.62;
  loft(steps(...ROOF, 2.6), s => [[mid(s) - WIDE, high], [mid(s), low], [mid(s) + WIDE, high]], [0xd9d2c0, 0xd9d2c0], 'rib', (s, [j]) => [s * 4, j / 4]); loft(steps(...ROOF, 2.6), s => [[mid(s) + WIDE, high + .1], [mid(s), low + .1], [mid(s) - WIDE, high + .1]], [0x7f8a92, 0x7f8a92]);
  for (const k of [-1, 1]) { loft(steps(...ROOF, 2.6), s => [[mid(s) + k * WIDE, high - .09], [mid(s) + k * (WIDE + .05), high - .09], [mid(s) + k * (WIDE + .05), high + .14], [mid(s) + k * WIDE, high + .14]], STEEL); for (const d of [.55, 1.15, 1.75, 2.3]) loft(steps(...ROOF, 5.2), s => { const y = mix(low, high, d / WIDE); return [[mid(s) + k * d - .04, y - .02], [mid(s) + k * d - .04, y - .14], [mid(s) + k * d + .04, y - .14], [mid(s) + k * d + .04, y - .02]]; }, STEEL); }
  loft(steps(...ROOF, 5.2), s => [[mid(s) - .12, low - .02], [mid(s) - .12, low - .2], [mid(s) + .12, low - .2], [mid(s) + .12, low - .02]], STEEL); for (const s of ROOF) for (const k of [-1, 1]) K.quad([s, mid(s), low - .02], [s, mid(s) + k * WIDE, high - .06], [s, mid(s) + k * WIDE, high + .12], [s, mid(s), low + .12], STEEL);
  for (const [i, s0] of COL.entries()) { const s = s0 + (i === 0 ? .5 : i === COL.length - 1 ? -.5 : 0), m = mid(s); for (const k of [-1, 1]) { const arm = [[m + k * .15, 0], [m + k * .15, 1.55]]; for (let a = 1; a <= 7; a++) { const t = a / 7 * Math.PI / 2; arm.push([m + k * (.15 + 1.2 * (1 - Math.cos(t))), 1.55 + 1.62 * Math.sin(t)]); } arm.push([m + k * 2.3, high - .19]); sweep(s, .16, arm, .17, STEEL); } K.box(s - .1, s + .1, m - .06, m + .06, 0, 1.5, 0x3d495e); K.tube(s + .22, m, 0, low - .1, .055, .055, 0x9aa3a8, 'solid', 8); K.box(s - .24, s + .34, m - .3, m + .3, 0, .05, 0x7e7b74);
    if (i < COL.length - 1) for (const k of [-1, 1]) K.box(s0 + 1.9, s0 + 3.2, m + k * 1.42 - .04, m + k * 1.42 + .04, 3.2, 3.27, 0xfff3d6, 'glow'); }
  // 長椅：暗紅色木條、灰色鋼腳、沒有椅背，兩邊都能坐
  for (const [i, s0] of COL.entries()) { if (i === COL.length - 1) break; const s = s0 + 2.6, m = mid(s); if (i === 2 || i === 14) continue; for (let k = 0; k < 4; k++) K.box(s - 1.15, s + 1.15, m - .24 + k * .123, m - .24 + k * .123 + .108, .39, .44, k % 2 ? 0x74402f : 0x804a36); for (const d of [-.86, .86]) { K.box(s + d - .04, s + d + .04, m - .2, m + .2, .33, .39, 0x8b9094); K.box(s + d - .05, s + d + .05, m - .17, m + .17, 0, .33, 0x9da2a5); } bench(s, m, .44, i % 2 ? 1 : -1, [-.72, 0, .72]); }

  // 牌子
  const GREEN = '#1f8a55', station = (a, b) => (x, w, h) => { x.fillStyle = '#f4f5f1'; x.fillRect(0, 0, w, h); text(x, '十 分', w / 2, h * .25, 118, '#20242a', 700); text(x, 'Shifen', w / 2, h * .46, 54, '#20242a', 500); x.fillStyle = GREEN; x.fillRect(0, h * .57, w, h * .17); text(x, '‹', 46, h * .645, 70, '#fff', 700); text(x, '›', w - 46, h * .645, 70, '#fff', 700); text(x, a[0], w * .25, h * .655, 46, '#fff'); text(x, b[0], w * .75, h * .655, 46, '#fff'); text(x, a[1], w * .25, h * .86, 38, '#20242a', 500); text(x, b[1], w * .75, h * .86, 38, '#20242a', 500); };
  const DAHUA = ['大華', 'Dahua'], WANGGU = ['望古', 'Wanggu'], out = arrow => (x, w, h) => { x.fillStyle = '#f2c417'; x.fillRect(0, 0, w, h); x.strokeStyle = '#1d1d1b'; x.lineWidth = 6; x.strokeRect(8, 8, w - 16, h - 16); text(x, arrow, w / 2, h * .28, 104, '#1d1d1b', 700); text(x, '出口', w / 2, h * .62, 74, '#1d1d1b', 700); text(x, 'EXIT', w / 2, h * .84, 40, '#1d1d1b', 600); };
  const { uv, map } = signs(T, 2160, 472, { river: [760, 460, station(WANGGU, DAHUA)], house: [760, 460, station(DAHUA, WANGGU)], ahead: [200, 320, out('↑')], left: [200, 320, out('←')], right: [200, 320, out('→')] });
  for (const i of [2, 14]) { const s = COL[i] + 2.6, m = mid(s); for (const d of [-.86, .86]) K.box(s + d - .045, s + d + .045, m - .045, m + .045, 0, 2.06, 0x5b6470); board(uv.river, s, 1.62, 1.0, 1.98, m, uv.house, .035); } // 看河那面在月台內側看：左邊是 s 增加的方向
  for (const i of [5, 7, 8, 10, 12]) { const s = COL[i], m = mid(s), to = s < 2.2 ? 1 : -1, j0 = m - .17, j1 = m + .17; for (const way of [1, -1]) { const at = s + (way > 0 ? -.13 : .3); K.box(at - .012, at + .012, j0, j1, 1.55, 2.09, 0x2a2a28); Y.cross(uv[way === to ? 'ahead' : way > 0 ? 'left' : 'right'], at - way * .016, j0, j1, 1.55, 2.09, way); } }
  for (const s of [-54.5, 53.5]) lamp(s, mid(s), 0, 3.0, 0x6b5a48);

  // 河那側：一整排黃綠色的矮樹籬，再過去是跨過基隆河的靜安吊橋
  loft(steps(-57, 62, 3), () => [[-4.05, -1.9], [-4.15, -.92], [-5.0, -.88], [-5.15, -2.2]], [0x55692a, 0x667a34, 0x4a5b26], 'far'); for (const s of steps(-57, 62, .5)) for (const j of [-4.15, -4.75]) clump(SHRUB, s + n() * .3, j, -1.35 - n() * .12, .85 + n() * .3, .66 + n() * .3, 0xffffa8);
  { const A = [-105.2, -15.7], B = [-53.5, -88.2], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], p = [-u[1], u[0]], at = (t, o, h) => [A[0] + u[0] * t + p[0] * o, A[1] + u[1] * t + p[1] * o, h], T0 = 5, T1 = L - 5, HI = 8.2, WHITE = 0xe9e7df, Q = (a, b, c, d, hex) => K.quad(a, b, c, d, hex, 'far');
    const deck = t => -.5 - 1.1 * 4 * clamp(t / L, 0, 1) * (1 - clamp(t / L, 0, 1)), cable = t => { const x = (t - T0) / (T1 - T0); return x < 0 ? mix(HI, -.6, -x * (T1 - T0) / 12) : x > 1 ? mix(HI, -.6, (x - 1) * (T1 - T0) / 12) : 1.1 + (HI - 1.1) * Math.pow(2 * x - 1, 2); };
    const D = steps(0, L, 2.2); for (let i = 1; i < D.length; i++) { const a = D[i - 1], b = D[i]; Q(at(a, -.9, deck(a)), at(a, .9, deck(a)), at(b, .9, deck(b)), at(b, -.9, deck(b)), i % 2 ? 0x9d9484 : 0x91887a); for (const o of [-.9, .9]) { Q(at(a, o, deck(a) - .28), at(a, o, deck(a)), at(b, o, deck(b)), at(b, o, deck(b) - .28), 0xb9b4a8); for (const [y, t] of [[1.05, .09], [.55, .05]]) Q(at(a, o, deck(a) + y), at(a, o, deck(a) + y + t), at(b, o, deck(b) + y + t), at(b, o, deck(b) + y), 0xd8d4c8); Q(at(a - .05, o, deck(a)), at(a + .05, o, deck(a)), at(a + .05, o, deck(a) + 1.1), at(a - .05, o, deck(a) + 1.1), 0xd8d4c8); if (a > T0 && a < T1) Q(at(a - .025, o, deck(a)), at(a + .025, o, deck(a)), at(a + .025, o, cable(a)), at(a - .025, o, cable(a)), 0xc9c6bd); } }
    const C = steps(T0 - 12, T1 + 12, 2.2); for (let i = 1; i < C.length; i++) { const a = C[i - 1], b = C[i]; for (const o of [-1.05, 1.05]) { Q(at(a, o, cable(a) - .07), at(a, o, cable(a) + .07), at(b, o, cable(b) + .07), at(b, o, cable(b) - .07), 0xdedbd2); Q(at(a, o - .07, cable(a)), at(a, o + .07, cable(a)), at(b, o + .07, cable(b)), at(b, o - .07, cable(b)), 0xdedbd2); } }
    const block = (t0, t1, o0, o1, h0, h1) => { const q = [[t0, o0], [t1, o0], [t1, o1], [t0, o1]]; q.forEach((e, i) => { const f = q[(i + 1) % 4]; Q(at(...e, h0), at(...f, h0), at(...f, h1), at(...e, h1), i % 2 ? 0xd8d5cb : WHITE); }); Q(...q.map(e => at(...e, h1)), WHITE); };
    for (const t of [T0, T1]) { for (const o of [-1.35, 1.35]) block(t - .35, t + .35, o - .32, o + .32, t === T0 ? -9 : -15, HI + .25); block(t - .3, t + .3, -1.4, 1.4, HI - .7, HI + .1); block(t - .28, t + .28, -1.4, 1.4, 3.4, 4); } }

  // 老街那頭放的天燈，白天到入夜都有，慢慢往河谷飄
  const body = new T.LatheGeometry([[.24, 0], [.33, .22], [.4, .58], [.35, .92], [.17, 1.08], [0, 1.1]].map(([r, h]) => new T.Vector2(r, h)), 10), tint = new Float32Array(body.attributes.position.count * 3); for (let i = 0; i < tint.length; i += 3) { const k = body.attributes.position.getY(i / 3) / 1.1, g = 1.25 - k * .62; tint.set([g, g * (1 - k * .06), g * (1 - k * .12)], i); } body.setAttribute('color', new T.BufferAttribute(tint, 3));
  const sky = [0xe2503a, 0xf0b23a, 0xe9794a, 0xd9486a, 0xf2d27a, 0xe2503a, 0xef9a3c].map((c, i) => { const o = new T.Mesh(body, new T.MeshBasicMaterial({ color: c, vertexColors: true, side: T.DoubleSide })); o.name = '天燈'; o.frustumCulled = false; ctx.scene.add(o); return { o, from: i * 23.7, s: -84 - (i * 37 % 44), j: 2 - i % 3 * 3, drift: .22 + (i * 13 % 7) / 18, spin: i }; });
  const LIFE = 166, frame = t => { Y.tidy(); const h = (t / 3600 % 24 + 24) % 24, on = h > 9 && h < 20.4; for (const l of sky) { const a = ((t + l.from) % LIFE + LIFE) % LIFE, k = Math.min(1, a / 4, (LIFE - a) / 20); l.o.visible = on && k > .02; if (!l.o.visible) continue; const y = a < 6 ? a * a * .06 : 2.16 + (a - 6) * .3; ctx.world(l.s + Math.sin(a * .07 + l.spin) * 2.5 + a * .15, l.j - a * l.drift + Math.sin(a * .11 + l.spin * 2), y - .6, l.o.position); l.o.rotation.set(Math.sin(a * .4 + l.spin) * .05, a * .12, Math.cos(a * .33 + l.spin) * .05); l.o.scale.setScalar(1.4 * k); } };
  const rib = picture(T, 64, 64, x => { for (let i = 0; i < 64; i++) { const g = 214 + 34 * Math.sin(i / 64 * Math.PI * 2); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i, 0, 1, 64); } }, true), gravel = speckle(T, '#d5d2ca', '#8b877c', '#ffffff');
  const lam = o => new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, ...o }); frame(43200);
  return Y.finish({ sign: new T.MeshLambertMaterial({ map, side: T.DoubleSide }), floor: lam({ map: floor }), rib: lam({ map: rib }), dirt: lam({ map: gravel }) }, { frame, width: W, wide: 7.6, block: [[...GAP, W(2) - 1, W(2) + 1]] });
}

// ── 福隆：第一月台。洗石子圓柱撐著厚平板雨棚，深色地坪、無背石椅，月台中間是地下道樓梯與淺藍色電梯塔 ──
function fulong(ctx) {
  const { T, side } = ctx, LIFT = [-4.2, -1.2], STAIR = [6.3, 20.4], ROOF = [-50, 50];
  const Y0 = { wide: 4.6, wall: 0x8d897f, above: .02, hide: (a, b, name) => name === 'platform-st6-parts' && b[2] > .3, floor(x, w, h, M, n) { weather(x, w, h, 0, n, { base: '#76736d', blot: 60, grit: 24000, dark: '34,33,32', light: '206,203,194' }); x.fillStyle = '#cbc7bc'; x.fillRect(0, 0, w, M * .4); for (let i = 0; i < 12; i++) { x.fillStyle = `rgba(90,86,76,${.03 + n() * .09})`; x.fillRect(i * 128, 0, 128, M * .4); x.fillStyle = 'rgba(66,62,54,.5)'; x.fillRect(i * 128, 0, 2, M * .4); } x.fillStyle = '#8a4b3b'; x.fillRect(0, M * .86, w, M * .3); x.fillStyle = '#a0614f'; for (let i = 0; i < w; i += 7.68) for (let k = 0; k < 5; k++) { x.beginPath(); x.arc(i + 3.8, M * .86 + 4 + k * 7.6, 2.1, 0, 7); x.fill(); } } };
  const Y = yard(ctx, Y0), { K, n, tiles, track, loft, face, board, clump, bench } = Y, t2 = track(6, 8.6), W = s => t2(clamp(s, -58, 58)) - 1.79, mid = s => W(s) / 2;
  // 對面那座月台的左右邊
  const isle = new Map(); for (const [s, j] of tiles) if (j < -3) { const k = Math.round(s / 6), e = isle.get(k); if (e) { e[0] = Math.min(e[0], j); e[1] = Math.max(e[1], j); } else isle.set(k, [j, j]); }
  const far = s => { const k = s / 6, a = isle.get(Math.floor(k)), b = isle.get(Math.ceil(k)), t = k - Math.floor(k); return !a || !b ? a || b || [-12.3, -7.8] : [mix(a[0], b[0], t), mix(a[1], b[1], t)]; };

  // 平板雨棚：厚邊、白色底，圓柱一根一根排過去；樓梯那段柱子分在兩旁
  const roof = (m, half, twin) => { const S = steps(...ROOF, 5); loft(S, s => [[m(s) - half, 3.5], [m(s) + half, 3.5]], 0xe7e3d7); loft(S, s => [[m(s) + half, 4.0], [m(s) - half, 4.0]], 0x8c897f);
    for (const k of [-1, 1]) loft(S, s => [[m(s) + k * (half - .16), 3.5], [m(s) + k * (half - .16), 3.38], [m(s) + k * half, 3.38], [m(s) + k * (half + .05), 4.04], [m(s) + k * (half - .12), 4.04]], [0xd9d5c9, 0xbdb9ae, 0xffffff, 0xaaa69b], 'stone', (s, [j, h]) => [s / 1.2, h / 1.2]); for (const s of ROOF) K.quad([s, m(s) - half, 3.38], [s, m(s) + half, 3.38], [s, m(s) + half, 4.04], [s, m(s) - half, 4.04], 0xd2cec2, 'stone', [[0, 0], [4, 0], [4, .5], [0, .5]]);
    const at = []; for (const [i, s0] of S.entries()) { const s = s0 + (i === 0 ? 1 : i === S.length - 1 ? -1 : 0), wide = twin?.(s); for (const d of wide ? [-wide, wide] : [0]) { const j = m(s) + d; K.tube(s, j, 0, 1.12, .235, .225, 0xe9e5da, 'stone', 18); K.tube(s, j, 1.12, 3.5, .222, .212, 0xc4c1b7, 'stone', 18); at.push([s, j, d]); } if (i) for (const k of [-1, 1]) K.box(s0 - 3.2, s0 - 1.9, m(s0) + k * half * .52 - .05, m(s0) + k * half * .52 + .05, 3.43, 3.5, 0xfff3d6, 'glow'); } return at; };
  const inWell = s => s > STAIR[0] - 1.2 && s < STAIR[1] + 1 || s > LIFT[0] - 1.4 && s < LIFT[1] + 1.4, OURS = roof(mid, 2.5, s => inWell(s) ? 1.5 : 0), THEIRS = roof(s => (far(s)[0] + far(s)[1]) / 2, 2.2);

  // 地下道樓梯：洗石子矮牆、扶手、往下的階梯
  { const [a, b] = STAIR, H = .98, w = .98, m = mid((a + b) / 2); for (const k of [-1, 1]) { const j = m + k * (w + .07); loft([a, b], () => [[j - .07, 0], [j - .07, H], [j + .07, H], [j + .07, 0]], [0xd6d2c6, 0xe4e0d5, 0xd6d2c6], 'stone', (s, [x, h]) => [s / 1.2, (h + x) / 1.2]); K.box(a, b, j - .03, j + .03, H + .1, H + .15, 0xaeb4b8); for (const s of steps(a, b, 1.2)) K.box(s - .015, s + .015, j - .015, j + .015, H, H + .12, 0xaeb4b8); }
    K.box(b, b + .13, m - w - .14, m + w + .14, 0, H, 0xd6d2c6); K.quad([b + .14, m - w - .14, 0], [b + .14, m + w + .14, 0], [b + .14, m + w + .14, H], [b + .14, m - w - .14, H], 0xd6d2c6, 'stone', [[0, 0], [1.87, 0], [1.87, .82], [0, .82]]); for (let i = 0; i < 16; i++) { const s = a + i * .3; K.quad([s, m - w, .012 - i * .02], [s, m + w, .012 - i * .02], [s + .28, m + w, .012 - i * .02], [s + .28, m - w, .012 - i * .02], [0xa9a59a, 0x8f8b81, 0x777369, 0x605d55, 0x4b4842, 0x383631][Math.min(5, i >> 1)]); K.quad([s + .24, m - w, .016 - i * .02], [s + .24, m + w, .016 - i * .02], [s + .28, m + w, .016 - i * .02], [s + .28, m - w, .016 - i * .02], 0xc9a93a); } K.quad([a + 4.8, m - w, .014], [a + 4.8, m + w, .014], [b, m + w, .014], [b, m - w, .014], 0x24231f); }
  // 電梯塔
  const tower = (m, no) => { const [a, b] = LIFT, w = 1.05, BLUE = 0xa9cbd6, PIPE = 0x86b2c2; K.box(a, b, m - w, m + w, 0, 5.3, BLUE); K.box(a - .1, b + .1, m - w - .1, m + w + .1, 5.3, 5.52, 0xdfe6e8); for (const s of [a, b]) for (const j of [m - w, m + w]) K.tube(s, j, 0, 5.3, .07, .07, PIPE, 'solid', 10); for (const h of [2.55, 3.95]) for (const k of [-1, 1]) K.box(a, b, m + k * (w + .012) - .03, m + k * (w + .012) + .03, h, h + .1, PIPE); for (const k of [-1, 1]) for (const [h0, h1] of [[2.7, 3.9], [4.1, 5.2]]) K.box(a + .3, b - .3, m + k * (w + .008) - .01, m + k * (w + .008) + .01, h0, h1, 0x5e8494); K.box(a - .03, a + .02, m - .5, m + .5, 0, 2.15, 0xc3c9cc); K.box(a - .045, a, m - .01, m + .01, .02, 2.13, 0x59646a); K.box(a - .05, a, m + .66, m + .78, 1.0, 1.3, 0x3c464c); for (const look of [1, -1]) face(uv[no], (a + b) / 2 - .55, (a + b) / 2 + .55, 1.2, 2.3, m - look * (w + .014), look); };

  // 牌子
  const INK = '#1c2540', NAVY = '#1d3f8f'; const { uv, map } = signs(T, 2048, 768, {
    name: [150, 480, (x, w, h) => { x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8b9096'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6); text(x, '福', w / 2, 104, 128, INK, 700); text(x, '隆', w / 2, 256, 128, INK, 700); text(x, 'Fulong', w / 2, 386, 40, INK, 600); }],
    stand: [560, 340, (x, w, h) => { x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, w, h); text(x, '福 隆', w / 2, h * .27, 100, INK, 700); text(x, 'Fulong', w / 2, h * .5, 46, INK, 500); x.fillStyle = NAVY; x.fillRect(0, h * .64, w, h * .36); text(x, '石城 Shicheng', w * .26, h * .83, 34, '#fff'); text(x, '貢寮 Gongliao', w * .74, h * .83, 34, '#fff'); }],
    dnats: [560, 340, (x, w, h) => { x.fillStyle = '#f3f3ef'; x.fillRect(0, 0, w, h); text(x, '福 隆', w / 2, h * .27, 100, INK, 700); text(x, 'Fulong', w / 2, h * .5, 46, INK, 500); x.fillStyle = NAVY; x.fillRect(0, h * .64, w, h * .36); text(x, '貢寮 Gongliao', w * .26, h * .83, 34, '#fff'); text(x, '石城 Shicheng', w * .74, h * .83, 34, '#fff'); }],
    exit: [420, 150, (x, w, h) => { x.fillStyle = '#f2c417'; x.fillRect(0, 0, w, h); text(x, '出口', w * .36, h * .53, 92, '#1d1d1b', 700); text(x, 'EXIT', w * .78, h * .54, 50, '#1d1d1b', 700); }],
    one: [780, 190, (x, w, h) => { x.fillStyle = NAVY; x.fillRect(0, 0, w, h); text(x, '第1月台', w / 2, h * .4, 96, '#fff', 700); text(x, 'PLATFORM 1', w / 2, h * .82, 40, '#fff', 600); }],
    two: [780, 190, (x, w, h) => { x.fillStyle = NAVY; x.fillRect(0, 0, w, h); text(x, '第2月台', w / 2, h * .4, 96, '#fff', 700); text(x, 'PLATFORM 2', w / 2, h * .82, 40, '#fff', 600); }],
    lift1: [200, 200, (x, w, h) => { x.fillStyle = '#a9cbd6'; x.fillRect(0, 0, w, h); text(x, '1', w / 2, h * .54, 190, '#f4f7f7', 700); }],
    lift2: [200, 200, (x, w, h) => { x.fillStyle = '#a9cbd6'; x.fillRect(0, 0, w, h); text(x, '2', w / 2, h * .54, 190, '#f4f7f7', 700); }],
  });
  tower(mid(-2.7), 'lift1'); tower((far(-2.7)[0] + far(-2.7)[1]) / 2, 'lift2');
  const tag = (s, j, look) => { K.box(s - .13, s + .13, j + look * -.245 - .012, j + look * -.245 + .012, 1.42, 2.25, 0x8b9096); face(uv.name, s - .13, s + .13, 1.42, 2.25, j - look * .262, look); };
  OURS.forEach(([s, j, d], i) => { if (i % 3 === 1) { if (d <= 0) tag(s, j, 1); if (d >= 0) tag(s, j, -1); } }); THEIRS.forEach(([s, j], i) => { if (i % 3 === 0) { tag(s, j, -1); tag(s, j, 1); } });
  const hang = (key, s, m, w, h) => { for (const d of [-w * .36, w * .36]) K.box(s - .012, s + .012, m + d - .012, m + d + .012, 3.0, 3.5, 0x8b9096); K.box(s - .05, s + .05, m - w / 2, m + w / 2, 3.0 - h, 3.0, 0x39424c); for (const way of [1, -1]) Y.cross(uv[key], s - way * .056, m - w / 2, m + w / 2, 3.0 - h, 3.0, way); };
  for (const s of [-32.5, 32.5]) hang('one', s, mid(s) - 1.25, 1.7, .41); for (const s of [-27.5, 27.5]) hang('two', s, (far(s)[0] + far(s)[1]) / 2 + 1.05, 1.7, .41); hang('exit', 3.8, mid(3.8), 1.15, .41); hang('exit', 22.6, mid(22.6), 1.15, .41);
  for (const s of [-42.5, 42.5]) { const m = mid(s); for (const d of [-.92, .92]) K.box(s + d - .04, s + d + .04, m - .04, m + .04, 0, 2.05, 0x9aa2a8); board(uv.dnats, s, 1.72, .98, 1.98, m, uv.stand, .035); }

  // 無背石椅：灰色磨石，兩邊輪流坐
  [-47.5, -37.5, -32.5, -27.5, -22.5, -17.5, -12.5, -8, 24.8, 27.5, 32.5, 37.5, 47.5].forEach((s, i) => { const m = mid(s); K.box(s - 1, s + 1, m - .22, m + .22, .34, .44, 0xb4b1aa); for (const d of [-.68, .68]) K.box(s + d - .16, s + d + .16, m - .17, m + .17, 0, .34, 0x8f8c85); bench(s, m, .44, i % 2 ? -1 : 1); }); for (const s of [-40, -20, 35]) { const m = (far(s)[0] + far(s)[1]) / 2; K.box(s + 1.4, s + 3.4, m - .22, m + .22, .34, .44, 0xc4c1ba); for (const d of [1.72, 3.08]) K.box(s + d - .16, s + d + .16, m - .17, m + .17, 0, .34, 0x9d9a93); }
  for (const s of [-24.1, 23.3]) { const m = mid(s); [0x3f7f56, 0x2f62a8, 0xb8a43a].forEach((c, k) => { K.tube(s + (k - 1) * .46, m + .02, 0, .74, .19, .2, c); K.tube(s + (k - 1) * .46, m + .02, .74, .8, .21, .17, 0x3a3f42); }); }
  const s0 = LIFT[0] - .1, s1 = LIFT[1] + .1, m = mid(-2.7), stone = speckle(T, '#d2cfc6', '#7d7a72', '#fbfaf4', 23);
  return Y.finish({ sign: new T.MeshLambertMaterial({ map, side: T.DoubleSide }), stone: new T.MeshLambertMaterial({ map: stone, vertexColors: true, side: T.DoubleSide }) }, { width: W, wide: 5.9, block: [[s0, s1, m - 1.1, m + 1.1], [...STAIR, mid(13) - 1.1, mid(13) + 1.1]] });
}

// ── 屏東：高架的兩座島式月台共用一片大弧形鋼屋頂，圓管柱、斜撐、懸吊的燈槽，玻璃拱頂的樓梯口 ──
function pingtung(ctx) {
  const { T } = ctx, P = [-128, 100], NEAR = 172, STEEL = 0xc9cdcf, SILVER = 0xb6bcc0;
  // 旁邊三股軌道的中心
  const find = ruler(T, ctx.world, 216), v = new T.Vector3(), q = [0, 0, 0], bins = new Map(); ctx.scene.updateMatrixWorld(true);
  ctx.scene.traverse(o => { if (o.name !== 'rail' || !o.isMesh || o.isInstancedMesh || !shown(o)) return; const A = o.geometry.attributes.position; for (let i = 0; i < A.count; i++) { find(v.fromBufferAttribute(A, i).applyMatrix4(o.matrixWorld), q); if (q[2] < -.95 && q[1] > 5 && q[1] < 36 && Math.abs(q[0]) < 178) { const k = Math.round(q[0] / 4); bins.has(k) || bins.set(k, []); bins.get(k).push(q[1]); } } });
  const lanes = [...bins].map(([k, L]) => { L.sort((a, b) => a - b); const R = []; for (const j of L) if (R.length && j - R.at(-1)[1] < .35) R.at(-1)[1] = j; else R.push([j, j]); const C = R.map(r => (r[0] + r[1]) / 2), J = []; for (let i = 1; i < C.length; i++) if (C[i] - C[i - 1] > .95 && C[i] - C[i - 1] < 1.35) J.push((C[i] + C[i - 1]) / 2); return [k * 4, J]; }).filter(e => e[1].length === 3).sort((a, b) => a[0] - b[0]);
  const lane = k => s => { const x = clamp(s, lanes[0][0], lanes.at(-1)[0]); let i = 1; while (i < lanes.length - 1 && lanes[i][0] < x) i++; const [a, b] = [lanes[i - 1], lanes[i]]; return mix(a[1][k], b[1][k], clamp((x - a[0]) / (b[0] - a[0]), 0, 1)); }, [t1, t2, t3] = [lane(0), lane(1), lane(2)];
  const W = s => t1(s) - 1.79, A2 = s => t2(s) + 1.79, B2 = s => t3(s) - 1.79, inside = s => s > P[0] - 6 && s < P[1] + 6;
  const tile = (x, w, h, M, n) => { const D = .6 * M; for (let a = 0; a < w; a += D) for (let b = 0; b < h; b += D) { const g = 150 + n() * 16; x.fillStyle = `rgb(${g},${g + 2},${g + 3})`; x.fillRect(a, b, D, D); } for (let i = 0; i < 26000; i++) { x.fillStyle = n() < .5 ? 'rgba(60,64,68,.13)' : 'rgba(236,240,242,.15)'; x.fillRect(n() * w, n() * h, 1.6, 1.4); } x.fillStyle = 'rgba(74,78,82,.55)'; for (let a = 0; a < w; a += D) x.fillRect(a, 0, 1.6, h); for (let b = 0; b < h; b += D) x.fillRect(0, b, w, 1.6);
    x.fillStyle = '#565a5e'; x.fillRect(0, 0, w, M * .4); for (let i = 0; i < 9000; i++) { x.fillStyle = n() < .5 ? 'rgba(20,22,24,.3)' : 'rgba(190,196,200,.24)'; x.fillRect(n() * w, n() * M * .4, 1.8, 1.5); } x.fillStyle = 'rgba(20,22,24,.55)'; for (let a = 0; a < w; a += M) x.fillRect(a, 0, 1.6, M * .4); x.fillStyle = '#d6982c'; x.fillRect(0, M * .8, w, M * .3); for (let a = 0; a < w; a += 7.68) for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(120,78,16,.55)'; x.beginPath(); x.arc(a + 4.4, M * .8 + 4.6 + k * 7.6, 2.4, 0, 7); x.fill(); x.fillStyle = '#f0b94e'; x.beginPath(); x.arc(a + 3.8, M * .8 + 4 + k * 7.6, 2.1, 0, 7); x.fill(); } };
  const Y = yard({ ...ctx, width: W }, { wide: 4.6, floor: tile, hide: (a, b, name) => name === 'platform-st6-parts' && b[2] > .3, edge: (a, b) => a[0] > P[0] - 1 && b[0] < P[1] + 1, also: /^(rail|slab|equipment|viaduct|mast)$/,
    // 兩座月台之間本來多畫了護欄；電桿改掛在屋頂下
    clear: (a, b) => { if (Math.abs(a[0]) > NEAR || b[2] < -1.16 && a !== b) return false; const s = a[0], j = (a[1] + b[1]) / 2, u = Math.abs(j - t2(s)); if (a === b) return inside(s) && j > 8 && j < t3(s) + 4 && u > 1.4 && Math.abs(j - t3(s)) > 1.4; return j > t1(s) + 1.5 && j < t3(s) - 1.5 && u > 1.45; } });
  const { K, loft, sweep, pole, cross, bench } = Y, S = steps(...P, 4), mid1 = s => W(s) / 2, mid2 = s => (A2(s) + B2(s)) / 2;

  // 地坪與月台側牆
  const deck = (lo, hi) => { loft(S, s => [[lo(s), .004], [(lo(s) + hi(s)) / 2, .004]], 0xffffff, 'floor', (s, [j]) => [s / 12, 1 - (j - lo(s)) / 4.6]); loft(S, s => [[(lo(s) + hi(s)) / 2, .004], [hi(s), .004]], 0xffffff, 'floor', (s, [j]) => [s / 12, 1 - (hi(s) - j) / 4.6]); };
  deck(() => 0, W); deck(A2, B2); for (const [f, k] of [[A2, -1], [B2, 1]]) loft(S, s => [[f(s), .004], [f(s), -.2], [f(s) - k * .12, -.2], [f(s) - k * .12, -1.6]], [0x6a6e72, 0x55595c, 0x8f9394]); for (const s of P) K.quad([s, A2(s), -1.6], [s, B2(s), -1.6], [s, B2(s), 0], [s, A2(s), 0], 0x8f9394);

  // 大弧頂：屋面波浪鋼板，中間一排橢圓天窗，外側收邊
  const e0 = () => -1.05, e1 = s => B2(s) + 1.05, mc = s => (e0() + e1(s)) / 2, up = (s, j) => { const u = (j - mc(s)) / (e1(s) - mc(s)); return 5.2 + 3.6 * (1 - u * u); }, hole = s => { const x = ((s - P[0]) % 24 + 24) % 24 - 12, k = 1 - (x / 9.4) ** 2; return s < P[0] + 1 || s > P[1] - 1 || k <= 0 ? 0 : 2.3 * Math.sqrt(k); }, R = steps(...P, 2);
  for (const k of [-1, 1]) { const line = d => s => { const a = k < 0 ? e0() : e1(s), b = mc(s) + k * hole(s); return Array.from({ length: 9 }, (_, i) => { const j = mix(a, b, i / 8); return [j, up(s, j) + d]; }); }; loft(R, line(0), 0x918b84, 'rib', (s, [j]) => [j * 3.2, s / 6]); loft(R, line(.16), 0xa9bac4, 'rib', (s, [j]) => [j * 3.2, s / 6]); loft(R, s => { const j = mc(s) + k * hole(s), h = up(s, j); return [[j, h - .22], [j, h + .34]]; }, STEEL);
    loft(R, s => { const j = k < 0 ? e0() : e1(s); return [[j - k * .5, up(s, j - k * .5) - .02], [j - k * .1, 4.98], [j + k * .28, 5.02], [j + k * .42, 5.28], [j + k * .22, 5.52], [j - k * .4, up(s, j - k * .4) + .18]]; }, [0xb9bec1, 0xaab0b3, 0xd6d9da, 0xe0e3e4, 0xc2c8cb]); }
  for (const s of R) { const w = hole(s); if (w > .7) K.box(s - .03, s + .03, mc(s) - w, mc(s) + w, up(s, mc(s)) + .02, up(s, mc(s)) + .1, STEEL); }
  for (let i = 1; i < 24; i++) { const at = s => mix(e0(), e1(s), i / 24); if (Math.abs(i - 12) < 2) continue; loft(steps(...P, 8), s => { const j = at(s), h = up(s, j); return [[j - .035, h - .02], [j - .035, h - .15], [j + .035, h - .15], [j + .035, h - .02]]; }, 0x7d7a76); }
  for (const s of P) for (let i = 0; i < 16; i++) { const a = mix(e0(), e1(s), i / 16), b = mix(e0(), e1(s), (i + 1) / 16); K.quad([s, a, up(s, a) - .3], [s, b, up(s, b) - .3], [s, b, up(s, b) + .2], [s, a, up(s, a) + .2], 0xd6d9da); }

  // 柱子：直立的大圓管、不鏽鋼柱腳套、往兩側的斜撐；靠中間軌道那側另有外傾的 V 形斜柱
  const STAIR = [13.6, 25.2], LIFT = [-35.2, -32.8], COL = steps(P[0] + 2, P[1] - 2, 8);
  for (const [i, s] of COL.entries()) {
    sweep(s, .2, Array.from({ length: 17 }, (_, k) => { const j = mix(e0() + .3, e1(s) - .3, k / 16); return [j, up(s, j) - .3]; }), .3, STEEL);
    for (const [mid, lo, hi, q] of [[mid1, () => 0, W, 1], [mid2, A2, B2, -1]]) { const m = mid(s), well = s > STAIR[0] - 1 && s < STAIR[1] + 1;
      for (const d of well ? [-1.75, 1.75] : [0]) { const j = m + d, top = up(s, j) - .4; K.tube(s, j, 0, 1.15, .27, .27, SILVER, 'solid', 20); K.tube(s, j, 1.15, top, .235, .22, STEEL, 'solid', 20); K.box(s - .34, s + .34, j - .34, j + .34, 0, .05, 0x8d9296); for (const k of well ? [Math.sign(d)] : [-1, 1]) pole([s, j, 3.95], [s, j + k * 2.5, up(s, j + k * 2.5) - .42], .085, STEEL); }
      K.box(s - .05, s + .05, m - 2.6, m + 2.6, 3.62, 3.72, SILVER); for (const k of [-1, 1]) for (const d of [2.12, 2.58]) K.box(s - .02, s + .02, m + k * d - .02, m + k * d + .02, 3.5, up(s, m + k * d) - .4, SILVER);
      if (i % 2 && i < COL.length - 1) { const x = s + 4, j = q > 0 ? hi(x) - 1.35 : lo(x) + 1.35; K.tube(x, j, 0, .3, .26, .2, SILVER); for (const k of [-1, 1]) pole([x, j, .16], [x + k * 2.3, j + q * 1.9, up(x, j + q * 1.9) - .3], .12, STEEL, 12); } }
  }
  // 掛在屋頂下的電車線支撐
  for (const s of steps(P[0] + 14, P[1] - 14, 40)) { const j = t2(s); pole([s, j - 1.1, up(s, j - 1.1) - .3], [s, j - 1.1, 4.5], .05, 0x8b9196, 8); for (const h of [4.62, 5.4]) pole([s, j - 1.1, h], [s, j + .1, h + (h < 5 ? -.35 : 0)], .025, 0x8b9196, 6); }
  // 燈槽：穿孔板的長條，下面一根一根的燈管
  for (const mid of [mid1, mid2]) for (const k of [-1, 1]) { const at = s => mid(s) + k * 2.35; loft(steps(...P, 8), s => [[at(s) - .24, 3.56], [at(s) - .24, 3.46], [at(s) - .19, 3.5], [at(s) + .19, 3.5], [at(s) + .24, 3.46], [at(s) + .24, 3.56], [at(s) - .24, 3.56]], [0xc4c9cc, 0xaeb4b7, 0xd8dcdd, 0xaeb4b7, 0xc4c9cc, 0xaeb4b7]); for (let s = P[0] + .4; s < P[1] - 1.3; s += 1.55) for (const d of [-.07, .07]) K.quad([s, at(s) + d - .025, 3.485], [s + 1.2, at(s + 1.2) + d - .025, 3.485], [s + 1.2, at(s + 1.2) + d + .025, 3.485], [s, at(s) + d + .025, 3.485], 0xfffaf0, 'glow'); }

  // 樓梯口：淺灰矮牆，上面罩著玻璃拱頂；另一頭是玻璃電梯
  for (const mid of [mid1, mid2]) { const [a, b] = STAIR, m = mid((a + b) / 2), w = 1.2, H = .95, arc = r => Array.from({ length: 13 }, (_, i) => { const t = Math.PI * i / 12; return [m - Math.cos(t) * r, H + Math.sin(t) * (r + .25)]; });
    for (const k of [-1, 1]) K.box(a, b, m + k * w - .08, m + k * w + .08, 0, H, 0xc9ccca); K.box(b - .1, b + .06, m - w - .08, m + w + .08, 0, H, 0xc9ccca); loft([a, b], () => arc(w), 0xcfe0e4, 'glass'); for (const s of steps(a, b, 1.66)) sweep(s, .06, arc(w), .07, 0xd9dcdd); for (const k of [2, 6, 10]) { const [j, h] = arc(w)[k]; K.box(a, b, j - .02, j + .02, h - .02, h + .03, 0xd9dcdd); }
    { const L = arc(w - .02); for (let i = 1; i < 12; i++) K.quad([b, ...L[i]], [b, ...L[i + 1 > 12 ? 12 : i + 1]], [b, m, H], [b, m, H], 0xcfe0e4, 'glass'); }
    for (let i = 0; i < 16; i++) { const s = a + i * .3, c = [0xa8abab, 0x8e9192, 0x757879, 0x5d6061, 0x474a4b, 0x343637][Math.min(5, i >> 1)]; K.quad([s, m - w + .08, .02 - i * .015], [s, m + w - .08, .02 - i * .015], [s + .27, m + w - .08, .02 - i * .015], [s + .27, m - w + .08, .02 - i * .015], c); K.quad([s + .22, m - w + .08, .024 - i * .015], [s + .22, m + w - .08, .024 - i * .015], [s + .27, m + w - .08, .024 - i * .015], [s + .27, m - w + .08, .024 - i * .015], 0xc99a35); } K.quad([a + 4.8, m - w + .08, .012], [a + 4.8, m + w - .08, .012], [b - .1, m + w - .08, .012], [b - .1, m - w + .08, .012], 0x202223); for (const k of [-1, 1]) pole([a + .1, m + k * (w - .2), .9], [a + 4.8, m + k * (w - .2), .62], .022, SILVER, 8);
    const [c, d] = LIFT, n = mid((c + d) / 2), v = 1.1; for (const s of [c, d]) for (const j of [n - v, n + v]) K.box(s - .06, s + .06, j - .06, j + .06, 0, 3.3, SILVER); K.box(c - .1, d + .1, n - v - .1, n + v + .1, 3.24, 3.42, 0xd3d7d8); for (const h of [.02, 1.1, 2.2]) { for (const k of [-1, 1]) K.box(c, d, n + k * v - .03, n + k * v + .03, h, h + .08, SILVER); K.box(d - .03, d + .03, n - v, n + v, h, h + .08, SILVER); } for (const k of [-1, 1]) K.quad([c, n + k * v, .05], [d, n + k * v, .05], [d, n + k * v, 3.24], [c, n + k * v, 3.24], 0xcfe0e4, 'glass'); K.quad([d, n - v, .05], [d, n + v, .05], [d, n + v, 3.24], [d, n - v, 3.24], 0xcfe0e4, 'glass'); K.box(c - .03, c + .02, n - .55, n + .55, 0, 2.2, 0xaab0b3); K.box(c - .04, c, n - .008, n + .008, .02, 2.18, 0x4b5257); K.box(c - .03, c + .02, n - v, n + v, 2.2, 2.42, 0xd3d7d8); K.box(c + .35, d - .35, n - .75, n + .75, .06, 2.35, 0x7f878c); }

  // 椅子：黑色網狀的四人椅，銀色椅腳，有的背對背
  const chair = (s, j, way) => { for (let i = 0; i < 4; i++) { const x = s + (i - 1.5) * .57, f = way > 0 ? -1 : 1; K.box(x - .25, x + .25, j - .2, j + .2, .42, .455, 0x2c3033); K.quad([x - .25, j - f * .2, .5], [x + .25, j - f * .2, .5], [x + .25, j - f * .29, .9], [x - .25, j - f * .29, .9], 0x33383b); K.box(x - .25, x + .25, j - f * .3 - .015, j - f * .3 + .015, .88, .915, SILVER); } for (let i = 0; i < 5; i++) { const x = s + (i - 2) * .57; K.box(x - .02, x + .02, j - .2, j + .18, .62, .65, SILVER); K.box(x - .015, x + .015, j - .015, j + .015, .455, .62, SILVER); } K.box(s - 1.15, s + 1.15, j - .04, j + .04, .35, .42, SILVER); for (const d of [-.8, .8]) { K.box(s + d - .035, s + d + .035, j - .03, j + .03, .04, .36, SILVER); K.box(s + d - .035, s + d + .035, j - .24, j + .24, 0, .045, SILVER); } };
  COL.forEach((s0, i) => { const s = s0 + 4; if (i === COL.length - 1 || s > LIFT[0] - 3 && s < LIFT[1] + 3 || s > STAIR[0] - 3 && s < STAIR[1] + 2) return; const m = mid1(s), n = mid2(s), OFF = [-.855, -.285, .285, .855];
    if (i % 5 === 3) { for (const [k, c] of [[-.5, 0x9aa1a5], [0, 0x8e979c], [.5, 0x9aa1a5]]) for (const q of [m, n]) { K.box(s + k - .21, s + k + .21, q - .2, q + .2, 0, .86, c); K.box(s + k - .12, s + k + .12, q - .215, q + .215, .62, .74, 0x23272a); K.box(s + k - .23, s + k + .23, q - .22, q + .22, .86, .9, 0x5b6469); } return; }
    chair(s, m - .36, 1); bench(s, m - .36, .455, 1, OFF); chair(s, n + .36, -1); if (i % 2) { chair(s, m + .36, -1); bench(s, m + .36, .455, -1, OFF); chair(s, n - .36, 1); } });

  // 牌子
  const NAVY = '#17336f', plate = no => (x, w, h) => { x.fillStyle = '#f6f7f5'; x.fillRect(0, 0, w, h); text(x, '屏 東', w / 2, h * .25, 104, '#1b1f26', 700); text(x, 'PINGTUNG', w / 2, h * .5, 42, '#1b1f26', 600); x.fillStyle = '#15181b'; x.fillRect(w * .12, h * .64, w * .76, h * .29); text(x, no, w / 2, h * .795, 84, '#ff4a2a', 700); }, hall = no => (x, w, h) => { x.fillStyle = NAVY; x.fillRect(0, 0, w, h); text(x, `第${no}月台`, w / 2, h * .38, 92, '#fff', 700); text(x, `Platform ${no}`, w / 2, h * .79, 42, '#fff', 600); };
  const { uv, map } = signs(T, 2048, 640, { c3: [400, 340, plate('3')], c5: [400, 340, plate('5')], c9: [400, 340, plate('9')], one: [600, 180, hall(1)], two: [600, 180, hall(2)], exit: [420, 150, (x, w, h) => { x.fillStyle = '#f2c417'; x.fillRect(0, 0, w, h); text(x, '出口', w * .36, h * .53, 92, '#1d1d1b', 700); text(x, 'EXIT', w * .78, h * .54, 50, '#1d1d1b', 700); }] });
  const hang = (key, s, j, w, h, set = 'sign') => { for (const d of [-w * .38, w * .38]) K.box(s - .015, s + .015, j + d - .015, j + d + .015, 3.24, 3.62, SILVER); K.box(s - .07, s + .07, j - w / 2 - .02, j + w / 2 + .02, 3.24 - h - .02, 3.26, 0x4a5157); for (const way of [1, -1]) cross(uv[key], s - way * .078, j - w / 2, j + w / 2, 3.24 - h, 3.24, way, set); };
  [[-101, 'c9'], [-61, 'c5'], [-21, 'c3'], [67, 'c5']].forEach(([s, k]) => { hang(k, s, mid1(s) - 2.35, .98, .83, 'lit'); hang(k, s + 8, mid2(s + 8) + 2.35, .98, .83, 'lit'); });
  for (const s of [-77, -45, 35, 83]) { hang('one', s, mid1(s) + 2.35, 1.5, .45); hang('two', s, mid2(s) - 2.35, 1.5, .45); } hang('exit', STAIR[0] - 1.4, mid1(12), 1.15, .41); hang('exit', STAIR[0] - 1.4, mid2(12), 1.15, .41); hang('exit', 28.4, mid1(28), 1.15, .41);

  // 軌道外側的圍欄：灰色框、半透明的隔音板
  for (const [at, base] of [[() => -4.32, -.1], [s => t3(s) + 2.5, -1.6]]) { const L = steps(-150, 124, 2); if (base < -1) loft(L, s => [[at(s) - .1, base], [at(s) - .1, 0], [at(s) + .1, 0], [at(s) + .1, base - 6]], 0x9a9d9b); loft(L, s => [[at(s), .06], [at(s), .98]], 0xdfe9ea, 'haze'); loft(L, s => [[at(s) - .035, .98], [at(s) - .035, 1.06], [at(s) + .035, 1.06], [at(s) + .035, .98]], 0x8d969b); loft(L, s => [[at(s) - .035, 0], [at(s) - .035, .07], [at(s) + .035, .07], [at(s) + .035, 0]], 0x8d969b); for (const s of L) K.box(s - .035, s + .035, at(s) - .045, at(s) + .045, -.1, 1.02, 0x8d969b); }

  const ribbed = picture(T, 64, 64, x => { for (let i = 0; i < 64; i++) { const g = 222 + 26 * Math.sin(i / 64 * Math.PI * 2); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i, 0, 1, 64); } }, true), ground = picture(T, 1536, 589, (x, w, h) => tile(x, w, h, 128, random(71)), true), lam = o => new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, ...o }), clear = opacity => lam({ transparent: true, opacity, depthWrite: false });
  const [a, b] = STAIR, m = mid1((a + b) / 2), [c, d] = LIFT, n = mid1((c + d) / 2);
  return Y.finish({ sign: new T.MeshLambertMaterial({ map, side: T.DoubleSide }), lit: new T.MeshBasicMaterial({ map, side: T.DoubleSide }), rib: lam({ map: ribbed }), floor: lam({ map: ground }), glass: clear(.26), haze: clear(.55) }, { frame: Y.tidy, width: W, block: [[a, b, m - 1.3, m + 1.3], [c - .1, d + .1, n - 1.2, n + 1.2]] });
}

// 折線上某個位置的高度
const along = (L, j) => { let i = 1; while (i < L.length - 1 && L[i][0] < j) i++; const [a, b] = [L[i - 1], L[i]]; return mix(a[1], b[1], clamp((j - a[0]) / (b[0] - a[0]), 0, 1)); };
// 車門中心：從門扇玻璃量出來
const doors = (T, root, find) => { const L = []; for (const o of root.children) if (/ leaf-glass$|門扇/.test(o.name) && o.isMesh) strip(T, o, find, (a, b) => { if (b[2] - a[2] > 1.2 && b[0] - a[0] > .25) L.push([a[0], b[0]]); return false; }); L.sort((a, b) => a[0] - b[0]); const R = []; for (const [a, b] of L) if (R.length && a < R.at(-1)[1] + .35) R.at(-1)[1] = Math.max(R.at(-1)[1], b); else R.push([a, b]); return R.map(([a, b]) => (a + b) / 2); };

// 本站自己的牌子換掉以後，原來那批整塊停用：只清掉面的話，補畫背面的程式會照原位再貼一次
const retire = root => { for (const o of root.children) if (/ art$/.test(o.name)) { o.name = '收掉的牌子'; o.visible = false; } };

// ── 大湖公園：高架側式月台。天藍色方柱、水波一樣的吊頂格柵、棕色站名帶，屋簷往上翹，兩側看得到公園 ──
function dahu(ctx) {
  const { T, scene, world, end, reach, root } = ctx, W = end.w, OPP = -7.98, P = [-41.5, 41.5], SKY = 0x62acd8, CREAM = 0xe9e4d6, STEEL = 0xc3c9cc, find = ruler(T, world, Math.ceil(reach) + 30);
  const Y = yard({ ...ctx, width: () => W }, { wide: 1, floor() {}, also: /^(rail|equipment|viaduct)$/, clear: (a, b) => a[0] > P[0] - 2 && b[0] < P[1] + 2 && a[1] > -9.8 && b[1] < -7.5 && b[2] > -1.14 });
  const { K, loft, sweep, pole, face, cross } = Y, S = steps(...P, 2.6), ground = [], D = doors(T, root, find);
  // 通用外觀收掉：屋頂、門楣、牌子、外牆、地磚；門扇、電梯、樓梯、椅子留著
  retire(root); for (const o of root.children) { if (!/ (body|lamp|glass)$/.test(o.name) || /leaf/.test(o.name)) continue;
    strip(T, o, find, (a, b, k, L) => { if (a[0] > -11.4 && b[0] < -8.9 && a[1] > 3.2 && b[1] < 5.1 && b[2] < 3) return false;
      if (a[2] > -.03 && b[2] < .055 && a[1] > -.01) { if (a[1] < .01 && b[1] > 1 || b[1] > 5.45 && b[1] - a[1] > .7) ground.push(k.map(i => [L[i * 3], L[i * 3 + 1], .004])); return b[1] > .3 && !(b[2] > .008 && a[1] > 4.3 && b[1] < 4.95); }
      return b[2] > 2.36 || a[2] > 2.2 || a[1] > 5.04 || a[2] > 1.35 && b[1] < .5 && b[2] < 2.25; }); }
  for (const [a, b, c] of ground) K.quad(a, b, c, c, 0xffffff, 'floor', [a, b, c, c].map(q => [q[0] / 6, 1 - q[1] / 5.5]));

  // 屋頂的斷面：靠門是米白色的大弧面，往外是木色斜頂，兩邊屋簷翹起來；上面是藍色浪板
  const curl = [[.24, 3.05], [.29, 3.32], [.45, 3.62], [.76, 3.92], [1.2, 4.14], [1.75, 4.28]], ceil = [[1.75, 4.28], [3.4, 4.58], [5, 4.86], [6.1, 5.12], [6.95, 5.56]], back = [[0, 3.05], [0, 4.3], [-1.1, 4.4], [-1.95, 4.7], [-2.6, 5.14]], top = [[-2.66, 5.24], [-1.95, 4.92], [-.7, 4.94], [1.3, 5.42], [3.6, 5.2], [5.4, 5.16], [6.3, 5.4], [7.02, 5.68]];
  const under = j => j < 0 ? along([...back].reverse(), j) : j < 1.75 ? along(curl, Math.max(.24, j)) : along(ceil, j);
  const GAPS = [[-40, -29.6], [-28, -17.6], [-16, -5.6], [-2.4, 8], [9.6, 20], [21.6, 32], [33.6, 40]];
  const shell = J => { const M = L => () => L.map(([j, h]) => [J(j), h]);
    loft(S, M(curl), CREAM); loft(S, M(ceil), 0xffffff, 'wood', (s, [j]) => [s / 3.6, J(j) / 2.4]); loft(S, M(back), [0xc4c9c8, CREAM, CREAM, CREAM]); loft(S, M(top), 0x2f6db2, 'rib', (s, [j]) => [s * 2.4, j / 4]);
    for (const [a, b] of [[back.at(-1), top[0]], [ceil.at(-1), top.at(-1)]]) loft(S, M([a, b]), 0xdfe3e4);
    for (const s of P) for (let i = 0; i < 14; i++) { const a = mix(-2.6, 6.95, i / 14), b = mix(-2.6, 6.95, (i + 1) / 14); K.quad([s, J(a), under(a)], [s, J(b), under(b)], [s, J(b), along(top, b)], [s, J(a), along(top, a)], 0xd8dcdc); }
    for (const s of steps(P[0] + .3, P[1] - .3, 5.2)) { sweep(s, .15, ceil.map(([j, h]) => [J(j), h - .12]), .22, 0xe4dfd0); sweep(s, .1, curl.slice(1).map(([j, h]) => [J(j + .02), h - .03]), .06, 0xd3cdbd); }
    for (const j of [1.55, 4.35]) for (let s = P[0] + .8; s < P[1] - 1.6; s += 2.1) K.box(s, s + 1.5, J(j) - .07, J(j) + .07, under(j) - .1, under(j) - .03, 0xfff8ea, 'glow');
    // 門楣、門邊成對的天藍色方柱
    K.box(...P, Math.min(J(.02), J(.24)), Math.max(J(.02), J(.24)), 2.26, 3.06, CREAM); for (const c of D) for (const k of [-1.62, -1.28, 1.28, 1.62]) K.box(c + k - .1, c + k + .1, J(.44) - .1, J(.44) + .1, 0, 3.56, SKY);
    // 外側：白色大圓柱、玻璃欄杆
    for (const s of steps(-36.4, 36.4, 10.4)) { K.tube(s, J(5.55), 0, under(5.55) - .08, .25, .25, 0xecebe5, 'round', 24); K.tube(s, J(5.55), 0, .16, .29, .29, 0x9fa6aa, 'solid', 24); for (const k of [-1, 1]) pole([s, J(5.55), 3.7], [s + k * 1.7, J(5.2), under(5.2) - .16], .055, 0xecebe5, 8); }
    K.box(...P, J(5.5) - .07, J(5.5) + .07, 0, .14, 0xd2cec2); loft(S, () => [[J(5.5), .14], [J(5.5), 1.08]], 0xbfd9dc, 'glass'); K.box(...P, J(5.5) - .035, J(5.5) + .035, 1.08, 1.14, STEEL); for (const s of steps(...P, 1.3)) K.box(s - .025, s + .025, J(5.5) - .03, J(5.5) + .03, .1, 1.1, STEEL);
    // 水波格柵
    for (const [a, b] of GAPS) { const h = s => 3.74 + .15 * Math.sin((s - a) / (b - a) * Math.PI * 4), j0 = 2.35, j1 = 3.35, R = steps(a, b, .4); for (const j of [j0, j1]) loft(R, s => [[J(j) - .03, h(s) - .045], [J(j) - .03, h(s) + .045], [J(j) + .03, h(s) + .045], [J(j) + .03, h(s) - .045], [J(j) - .03, h(s) - .045]], SKY); for (const s of steps(a + .1, b - .1, .27)) K.box(s - .018, s + .018, Math.min(J(j0), J(j1)), Math.max(J(j0), J(j1)), h(s) - .035, h(s) + .035, SKY); for (const s of steps(a + .7, b - .7, 3)) for (const j of [j0, j1]) K.box(s - .012, s + .012, J(j) - .012, J(j) + .012, h(s), under(j), STEEL); }
  };
  shell(j => j);

  // 對面往動物園的月台：同樣的樣子，隔著兩股軌道
  { const J = j => OPP - j; shell(J); loft(S, () => [[J(0), 0], [J(5.6), 0]], 0xffffff, 'floor', (s, [j]) => [s / 6, 1 - (OPP - j) / 5.5]); loft(S, () => [[J(0), 0], [J(0), -.32], [J(.3), -.34], [J(.3), -1.7], [J(5.4), -1.7], [J(5.6), -.3], [J(5.6), 0]], [0xc9c6bb, 0x8f8f8a, 0xa6a49c, 0x8a8984, 0xb3b1a8, 0xc9c6bb]); for (const s of [-31, -10.4, 10.4, 31]) K.box(s - .8, s + .8, J(4.2), J(1.6), -12, -1.7, 0xa6a49c);
    const near = s => D.reduce((m, c) => Math.min(m, Math.abs(s - c)), 9); for (const s of steps(...P, 1.3)) K.box(s - .045, s + .045, J(.2), J(.06), 0, 2.28, STEEL); K.box(...P, J(.2), J(.06), 0, .14, STEEL); K.box(...P, J(.17), J(.09), .98, 1.04, STEEL); K.box(...P, J(.2), J(.06), 2.16, 2.28, 0x3a4348); loft(S, () => [[J(.13), .14], [J(.13), 2.16]], 0xbfd9dc, 'glass'); for (const c of D) for (const k of [-.92, 0, .92]) K.box(c + k - .05, c + k + .05, J(.24), J(.05), 0, 2.2, k ? 0x8f999e : 0x22292d);
    for (const s of steps(-34, 34, 8.5)) if (near(s) > 1.2) { for (const [d, c] of [[-.52, 0x2f6db2], [0, 0xc9cfd2], [.52, 0x2f6db2]]) { K.box(s + d - .23, s + d + .23, J(4.86), J(4.42), .4, .46, c); K.box(s + d - .23, s + d + .23, J(4.92), J(4.86), .46, .92, c); } K.box(s - .75, s + .75, J(4.72), J(4.58), 0, .4, 0x8f999e); } }

  // 牌子：門楣的站名、文湖線路線圖、月台編號，出口吊牌
  const BROWN = '#74502f', LINE = ['動物園', '木柵', '萬芳社區', '萬芳醫院', '辛亥', '麟光', '六張犁', '科技大樓', '大安', '忠孝復興', '南京復興', '中山國中', '松山機場', '大直', '劍南路', '西湖', '港墘', '文德', '內湖', '大湖公園', '葫洲', '東湖', '南港軟體園區', '南港展覽館'], MING = '"Songti TC","Noto Serif TC","Noto Serif CJK TC","PMingLiU",serif';
  const { uv, map } = signs(T, 2048, 760, {
    name: [980, 226, (x, w, h) => { x.fillStyle = BROWN; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.font = `700 118px ${MING}`; x.fillText('大 湖 公 園', w / 2, h * .4); text(x, 'DAHU PARK', w / 2, h * .82, 40, '#fff', 600); }],
    side: [1000, 226, (x, w, h) => { x.fillStyle = BROWN; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 8; x.beginPath(); x.arc(150, h / 2, 66, 0, 7); x.stroke(); text(x, '1', 150, h * .53, 98, '#fff', 700); text(x, '月台', 306, h * .38, 68, '#fff', 700); text(x, 'Platform', 306, h * .74, 36, '#fff', 600); text(x, '往 南港展覽館 ›', 700, h * .38, 62, '#fff', 700); text(x, 'Taipei Nangang Exhibition Center', 700, h * .74, 32, '#fff', 600, 540); }],
    map: [2000, 326, (x, w, h) => { x.fillStyle = '#f1ede0'; x.fillRect(0, 0, w, h); x.fillStyle = '#c48c31'; x.fillRect(60, 62, w - 120, 14); LINE.forEach((n, i) => { const c = 60 + (w - 120) * i / (LINE.length - 1), us = i === 19; x.fillStyle = us ? '#d23b2a' : '#fff'; x.strokeStyle = us ? '#8e2115' : '#7a5418'; x.lineWidth = 5; x.beginPath(); x.arc(c, 69, us ? 20 : 13, 0, 7); x.fill(); x.stroke(); [...n].forEach((t, k) => text(x, t, c, 118 + k * 31, 29, us ? '#b22a1a' : '#33302a', 700)); }); }],
    exit: [420, 130, (x, w, h) => { x.fillStyle = '#17191b'; x.fillRect(0, 0, w, h); text(x, '出口', w * .34, h * .54, 82, '#f5c81f', 700); text(x, 'Exit', w * .76, h * .55, 56, '#f5c81f', 600); }] });
  for (let s = P[0] + .4; s < P[1] - 8; s += 11.8) { const J = .252; face(uv.name, s, s + 3.1, 2.3, 3.02, J, -1); face(uv.map, s + 3.2, s + 7.62, 2.3, 3.02, J, -1); if (s + 10.9 < P[1]) face(uv.side, s + 7.72, s + 10.9, 2.3, 3.02, J, -1); }
  for (const s of [-20.5, 20.5]) { K.box(s - .06, s + .06, 3.48, 4.92, 2.28, 2.74, 0x17191b); for (const j of [3.8, 4.6]) K.box(s - .015, s + .015, j - .015, j + .015, 2.74, under(j), STEEL); for (const way of [1, -1]) cross(uv.exit, s - way * .068, 3.48, 4.92, 2.29, 2.73, way); }
  for (const c of D) for (const k of [-1, 1]) { K.quad([c + k * .82 - .03, .7, .012], [c + k * .82 + .03, .7, .012], [c + k * .82 + .03, 1.9, .012], [c + k * .82 - .03, 1.9, .012], 0xf4f4ef); K.quad([c + k * .82 + .03, 1.84, .012], [c + k * .82 + .03, 1.9, .012], [c + k * .5, 1.9, .012], [c + k * .5, 1.84, .012], 0xf4f4ef); }

  // 米灰小方磚，零星嵌著藍灰與磚紅的長方塊；門前一道棕色花崗石
  const tiles = picture(T, 1536, 1408, (x, w, h) => { const n = random(29), D = 64; for (let a = 0; a < w; a += D) for (let b = 0; b < h; b += D) { const g = n() * 13; x.fillStyle = `rgb(${190 + g},${184 + g},${170 + g})`; x.fillRect(a, b, D, D); } for (let i = 0; i < 20; i++) { const a = Math.floor(n() * 24) * D, b = (2 + Math.floor(n() * 20)) * D, long = n() < .5; x.fillStyle = n() < .55 ? `rgb(${112 + n() * 14},${126 + n() * 12},${140 + n() * 10})` : `rgb(${152 + n() * 14},${98 + n() * 12},${78 + n() * 10})`; x.fillRect(a, b, long ? D * 2 : D, long ? D : D * 2); } for (let i = 0; i < 30000; i++) { x.fillStyle = n() < .5 ? 'rgba(60,54,44,.12)' : 'rgba(255,252,244,.13)'; x.fillRect(n() * w, n() * h, 2, 2); } x.fillStyle = 'rgba(96,90,78,.6)'; for (let a = 0; a < w; a += D) x.fillRect(a, 0, 2, h); for (let b = 0; b < h; b += D) x.fillRect(0, b, w, 2); x.fillStyle = '#7d5f4a'; x.fillRect(0, 64, w, 92); for (let i = 0; i < 9000; i++) { x.fillStyle = n() < .5 ? 'rgba(30,20,14,.28)' : 'rgba(226,200,180,.2)'; x.fillRect(n() * w, 64 + n() * 92, 2, 2); } x.fillStyle = 'rgba(40,28,20,.5)'; for (let a = 0; a < w; a += 154) x.fillRect(a, 64, 2, 92); }, true);
  const wood = picture(T, 512, 512, (x, w, h) => { const n = random(5); for (let i = 0; i < 8; i++) { const g = n() * 16; x.fillStyle = i % 4 === 3 ? '#a7a8a3' : `rgb(${190 + g},${158 + g},${118 + g})`; x.fillRect(i * 64, 0, 64, h); for (let k = 0; k < 26; k++) { x.fillStyle = `rgba(110,78,44,${.05 + n() * .1})`; x.fillRect(i * 64 + n() * 62, 0, 1.4, h); } x.fillStyle = 'rgba(70,52,34,.55)'; x.fillRect(i * 64, 0, 3, h); } x.fillStyle = 'rgba(70,52,34,.4)'; x.fillRect(0, 0, w, 3); }, true);
  const ribbed = picture(T, 64, 64, x => { for (let i = 0; i < 64; i++) { const g = 212 + 38 * Math.sin(i / 64 * Math.PI * 2); x.fillStyle = `rgb(${g},${g},${g})`; x.fillRect(i, 0, 1, 64); } }, true), lam = o => new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, ...o }), tape = stickers({ T, scene, root, find, end });
  return Y.finish({ sign: lam({ map, emissive: 0x1c1a16 }), floor: lam({ map: tiles }), wood: lam({ map: wood, emissive: 0x1d1812 }), rib: lam({ map: ribbed }), round: lam({}), glass: lam({ transparent: true, opacity: .24, depthWrite: false }) }, { ...tape, frame: t => { Y.tidy(); tape?.frame?.(t); } });
}

// ── 紅樹林：道碴軌道兩旁的側式月台。小磁磚牆、紅色站名帶、壁龕裡的座位，對面牆上是綠格子的八角窗，屋頂鋪橘色琉璃瓦 ──
function hongshulin(ctx) {
  const { T, scene, world, end, reach } = ctx, W = end.w, END = 74.2, ROOF = 62, MIDDLE = 24.8, BAY = 3.1, RED = 0xc9172c, WALL = 0xffffff, STEEL = 0xb9c1c5, find = ruler(T, world, Math.ceil(reach) + 30);
  const Y = yard({ ...ctx, width: () => W }, { wide: 1, floor() {} }), { K, loft, face, cross, bench } = Y;
  // 通用月台只留半高的月台門，其他收掉
  const doors9 = []; { const m = new T.Matrix4(), v = new T.Vector3(), q = [0, 0, 0], none = new T.Matrix4().makeScale(0, 0, 0); scene.traverse(o => { if (!o.isMesh || !/^platform/.test(o.name) || /dress/.test(o.name) || !shown(o)) return; if (!o.isInstancedMesh) { o.visible = false; o.userData.back9 = true; return; } o.geometry.computeBoundingBox(); const B = o.geometry.boundingBox;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = 0; k < 8; k++) { find(v.set(k & 1 ? B.max.x : B.min.x, k & 2 ? B.max.y : B.min.y, k & 4 ? B.max.z : B.min.z).applyMatrix4(m), q); for (let d = 0; d < 3; d++) { a[d] = Math.min(a[d], q[d]); b[d] = Math.max(b[d], q[d]); } } if (o.material.isMeshPhongMaterial && b[1] < .3 && b[0] - a[0] > .6 && b[0] - a[0] < 1) doors9.push((a[0] + b[0]) / 2); if (b[1] > .5 || b[2] > 1.45) o.setMatrixAt(i, none); } o.instanceMatrix.needsUpdate = true; }); }
  const D = []; doors9.sort((a, b) => a - b); for (let i = 1; i < doors9.length; i += 2) D.push((doors9[i] + doors9[i - 1]) / 2);
  const opp = s => (s < 0 ? mix(-5.72, -5.85, -s / 60) : mix(-5.72, -5.55, s / 60)) - 1.76, n = random(83);

  // 牌子
  const CR = '#c9172c', disc = (x, no, a, b, r) => { x.strokeStyle = '#fff'; x.lineWidth = r * .13; x.beginPath(); x.arc(a, b, r, 0, 7); x.stroke(); text(x, no, a, b + r * .06, r * 1.5, '#fff', 700); };
  const poster = (sky, sea, title, draw) => (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, sky[0]); g.addColorStop(.6, sky[1]); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = sea; x.fillRect(0, h * .6, w, h * .4); draw(x, w, h); text(x, title, w / 2, h * .12, 40, '#fff', 700); };
  const { uv, map } = signs(T, 2048, 1024, {
    name: [1000, 150, (x, w, h) => { x.fillStyle = CR; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.roundRect(70, 18, 104, 114, 22); x.stroke(); text(x, 'R', 122, 50, 48, '#fff', 700); text(x, '27', 122, 101, 52, '#fff', 700); text(x, '紅樹林', 390, 62, 96, '#fff', 700); text(x, 'HONGSHULIN', 390, 128, 32, '#fff', 600); }],
    one: [1000, 150, (x, w, h) => { x.fillStyle = CR; x.fillRect(0, 0, w, h); text(x, '‹', 60, 68, 120, '#fff', 700); text(x, '往 淡水', 250, 56, 74, '#fff', 700); text(x, 'Tamsui', 250, 120, 34, '#fff', 600); disc(x, '1', 640, 74, 46); text(x, '月台', 770, 56, 60, '#fff', 700); text(x, 'Platform', 770, 114, 32, '#fff', 600); }],
    two: [1000, 150, (x, w, h) => { x.fillStyle = CR; x.fillRect(0, 0, w, h); text(x, '‹', 60, 68, 120, '#fff', 700); text(x, '往 台北車站', 300, 56, 74, '#fff', 700); text(x, 'Taipei Main Station', 300, 120, 34, '#fff', 600); disc(x, '2', 690, 74, 46); text(x, '月台', 820, 56, 60, '#fff', 700); text(x, 'Platform', 820, 114, 32, '#fff', 600); }],
    exit: [600, 130, (x, w, h) => { x.fillStyle = '#17191b'; x.fillRect(0, 0, w, h); text(x, '出口', w * .36, h * .54, 84, '#f5c81f', 700); text(x, 'Exit', w * .72, h * .55, 58, '#f5c81f', 600); }],
    plate: [130, 280, (x, w, h) => { x.fillStyle = CR; x.fillRect(0, 0, w, h); ['紅', '樹', '林'].forEach((c, i) => text(x, c, w / 2, 48 + i * 66, 60, '#fff', 700)); text(x, 'HONGSHULIN', w / 2, 250, 18, '#fff', 600); }],
    hose: [260, 110, (x, w, h) => { x.fillStyle = '#f5f5f2'; x.fillRect(0, 0, w, h); text(x, '消防栓箱', w / 2, h * .42, 54, CR, 700); text(x, 'Hydrant', w / 2, h * .82, 24, '#444', 600); }],
    heron: [360, 500, poster(['#7fb7c8', '#e9e2c4'], '#5d8f8a', '河口的水鳥', (x, w, h) => { x.fillStyle = '#4c7a4a'; for (let i = 0; i < 60; i++) { x.beginPath(); x.ellipse(i * 6.4, h * .59 - (i * 7 % 11) * 2.6, 24, 17, 0, 0, 7); x.fill(); } x.fillStyle = '#fff'; x.beginPath(); x.ellipse(w * .5, h * .66, 42, 24, -.3, 0, 7); x.fill(); x.lineWidth = 10; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.beginPath(); x.moveTo(w * .59, h * .63); x.quadraticCurveTo(w * .72, h * .56, w * .62, h * .47); x.quadraticCurveTo(w * .58, h * .42, w * .66, h * .41); x.stroke(); x.strokeStyle = '#d99a2b'; x.lineWidth = 6; x.beginPath(); x.moveTo(w * .67, h * .41); x.lineTo(w * .8, h * .43); x.stroke(); x.strokeStyle = '#3a3a34'; x.lineWidth = 4; for (const k of [.46, .53]) { x.beginPath(); x.moveTo(w * k, h * .7); x.lineTo(w * k, h * .88); x.stroke(); } })],
    dusk: [360, 500, poster(['#e68a4e', '#f7d49a'], '#a7603f', '淡水河夕照', (x, w, h) => { x.fillStyle = '#fff3cf'; x.beginPath(); x.arc(w * .56, h * .5, 40, 0, 7); x.fill(); x.fillStyle = '#6b4a56'; x.beginPath(); x.moveTo(0, h * .6); x.lineTo(w * .2, h * .46); x.lineTo(w * .42, h * .4); x.lineTo(w * .7, h * .52); x.lineTo(w, h * .56); x.lineTo(w, h * .6); x.fill(); x.fillStyle = 'rgba(255,240,200,.65)'; for (let i = 0; i < 16; i++) x.fillRect(w * .56 - 40 + (i * 13 % 30), h * .62 + i * 11, 60 - i * 2, 4); })] });

  // 兩邊的月台共用同一套畫法：at 把離月台邊的距離換成實際位置
  const block = [], hall = [9.3, 15.5];
  for (const own of [true, false]) {
    const at = own ? (s, j) => j : (s, j) => opp(s) - j, run = (a, b, line, hex, set, uv9) => loft(steps(a, b, 3.1), s => line.map(([j, h]) => [at(s, j), h]), hex, set, uv9), box = (a, b, j0, j1, h0, h1, hex, set) => { const c = (a + b) / 2, p = at(c, j0), q = at(c, j1); K.box(a, b, Math.min(p, q), Math.max(p, q), h0, h1, hex, set); };
    const wall = (a, b, h0, h1, j = 4.42) => { if (b - a > .001) K.quad([a, at(a, j), h0], [b, at(b, j), h0], [b, at(b, j), h1], [a, at(a, j), h1], WALL, 'wall', [[a / 3, h0 / 3], [b / 3, h0 / 3], [b / 3, h1 / 3], [a / 3, h1 / 3]]); }, slot = (s, j0, j1, h0, h1, hex = 0xcfc3b2) => K.quad([s, at(s, j0), h0], [s, at(s, j1), h0], [s, at(s, j1), h1], [s, at(s, j0), h1], hex), sign = (key, a, b, h0, h1, j = 4.37) => face(uv[key], a, b, h0, h1, at((a + b) / 2, j), own ? 1 : -1);
    // 地坪、月台側面
    loft(steps(-END, END, 3), s => [[at(s, 0), .006], [at(s, 4.6), .006]], 0xffffff, 'floor', (s, [j]) => [(own ? s : -s) / 6, 1 - (own ? j : opp(s) - j) / 4.6]); run(-END, END, [[0, .006], [0, -.14], [.42, -.16], [.42, -2.2]], [0xc9c7bf, 0x77756f, 0x9b9890]); run(-END, END, [[4.6, .006], [4.6, -2.4]], 0x9b9890); for (const s of [-END, END]) K.quad([s, at(s, .42), -2.3], [s, at(s, 4.6), -2.3], [s, at(s, 4.6), 0], [s, at(s, .42), 0], 0x9b9890);
    if (!own) { // 對面的半高月台門
      run(-68.4, 68.4, [[.1, .16], [.1, 1.24]], 0xa9c6cf, 'glass'); run(-68.4, 68.4, [[.05, 1.24], [.05, 1.32], [.15, 1.32], [.15, 1.24], [.05, 1.24]], 0x8d979c); run(-68.4, 68.4, [[.06, 0], [.06, .16], [.14, .16], [.14, 0]], 0x8d979c); run(-68.4, 68.4, [[.09, .82], [.09, .88]], 0xe9e8e2);
      for (const c of D) { for (const k of [-1.75, -.9, .9, 1.75]) box(c + k - .06, c + k + .06, .02, .2, 0, 1.33, STEEL); box(c - .03, c + .03, .06, .14, .02, 1.26, 0x2f383e); box(c - .84, c + .84, .02, .19, 1.24, 1.36, 0x3c474d); for (const k of [-1.32, 1.32]) box(c + k - .42, c + k + .42, .02, .19, 1.32, 1.37, 0xd01c30); }
    }
    // 牆：一格一格排過去
    const N = Math.round(ROOF * 2 / BAY), deep = 4.86;
    for (let i = 0; i < N; i++) { const a = -ROOF + i * BAY, b = a + BAY, c = (a + b) / 2, core = Math.abs(c) < 14, H = 2.72; if (own && a > hall[0] - .1 && b < hall[1] + .1) continue;
      const kind = own ? ['poster', 'niche', 'hose', 'niche', 'door', 'niche', 'bin', 'niche'][i % 8] : core ? ['door', 'plate', 'poster', 'niche'][i % 4] : ['window', 'niche'][i % 2];
      if (kind === 'niche') { wall(a, c - .95, 0, H); wall(c + .95, b, 0, H); wall(c - .95, c + .95, 2.2, H); wall(c - .95, c + .95, .4, 2.2, deep); for (const s of [c - .95, c + .95]) slot(s, 4.42, deep, 0, 2.2); K.quad([c - .95, at(c, 4.42), 2.2], [c + .95, at(c, 4.42), 2.2], [c + .95, at(c, deep), 2.2], [c - .95, at(c, deep), 2.2], 0xb9ad9c); box(c - .95, c + .95, 3.86, deep, .36, .44, 0xc7b8a4); box(c - .93, c + .93, 3.94, deep, 0, .36, 0xd8ccbb); if (own) bench(c, 4.08, .44, 1); continue; }
      if (kind === 'window') { K.quad([a, at(a, 4.42), 0], [b, at(b, 4.42), 0], [b, at(b, 4.42), H], [a, at(a, 4.42), H], 0xffffff, 'bay', [[0, 0], [1, 0], [1, 1], [0, 1]]); continue; }
      wall(a, b, 0, H);
      if (kind === 'door') { box(c - .56, c + .56, 4.36, 4.42, 0, 2.18, 0x8b8f90); box(c - .5, c + .5, 4.33, 4.37, .02, 2.12, 0xa56f5d); box(c + .34, c + .42, 4.28, 4.34, .98, 1.04, STEEL); box(c - .16, c + .16, 4.318, 4.33, 1.62, 1.72, 0xf0efe9); }
      if (kind === 'plate') sign('plate', c - .2, c + .2, 1.28, 2.14);
      if (kind === 'poster' || kind === 'bin') { for (const [d, k] of kind === 'poster' ? [[-.52, 'heron'], [.52, 'dusk']] : [[-.72, 'dusk']]) { box(c + d - .43, c + d + .43, 4.36, 4.42, .92, 2.1, 0x8a9094); face(uv[k], c + d - .38, c + d + .38, .98, 2.04, at(c, 4.35), own ? 1 : -1, 'lit'); } if (kind === 'bin') for (const d of [.42, .98]) { K.tube(c + d, at(c, 4.12), 0, .82, .2, .2, STEEL, 'solid', 18); K.tube(c + d, at(c, 4.12), .82, .9, .21, .15, 0x6d767b, 'solid', 18); } }
      if (kind === 'hose') { box(c - .42, c + .42, 4.3, 4.42, .3, 2.02, 0x2e3032); box(c - .3, c + .3, 4.285, 4.3, .5, 1.0, 0xc22a2a); box(c - .24, c - .1, 4.26, 4.3, 1.72, 1.86, 0xd33a34); sign('hose', c - .26, c + .26, 1.24, 1.46, 4.285); }
    }
    // 紅色站名帶、上緣的牆
    for (const [a, b] of own ? [[-ROOF, hall[0]], [hall[1], ROOF]] : [[-ROOF, ROOF]]) run(a, b, [[4.42, 2.72], [4.38, 2.72], [4.38, 3.32], [4.42, 3.32]], RED); if (own) { run(...hall, [[4.38, 2.72], [4.38, 3.32]], RED); } run(-ROOF, ROOF, [[4.42, 3.32], [4.42, 3.56]], 0xd8d0c2);
    for (let i = 0; i < 13; i++) { const s = -ROOF + 1.6 + i * 9.3; if (s + 4 > ROOF) break; sign('name', s, s + 3.8, 2.74, 3.3, 4.366); if (s + 8.4 < ROOF) sign(own ? 'one' : 'two', s + 4.4, s + 8.2, 2.74, 3.3, 4.366); }
    // 天花：白色金屬長條，一排排日光燈
    run(-ROOF, ROOF, [[-.5, 3.56], [4.42, 3.56]], 0xffffff, 'slat', (s, [j]) => [(own ? j : opp(s) - j) / .5, s / 4]); run(-ROOF, ROOF, [[-.5, 3.5], [-.5, 3.98]], 0xe6e4dc); run(-ROOF, ROOF, [[-.5, 3.5], [-.42, 3.5], [-.42, 3.56]], 0xcfcdc5);
    for (let s = -ROOF + 1; s < ROOF - 1.4; s += 2.48) for (const j of [1.1, 3.25]) { box(s - .06, s + 1.3, j - .13, j + .13, 3.53, 3.56, 0xb9b8b1); box(s, s + 1.24, j - .08, j + .08, 3.505, 3.53, 0xfffdf4, 'glow'); }
    // 屋頂：兩端是橘色琉璃瓦的斜屋面，屋脊往外再往下
    for (const k of [-1, 1]) { const [a, b] = k < 0 ? [-ROOF - .7, -MIDDLE] : [MIDDLE, ROOF + .7], eave = [-.95, 3.94], ridge = [4.9, 6.75], off = [6.4, 5.85]; loft(steps(a, b, 3.1), s => [eave, ridge, off].map(([j, h]) => [at(s, j), h]), 0xffffff, 'shade', (s, [j, h]) => [s / 1.2, h / 1.2]); run(a, b, [[-.95, 3.94], [-1, 3.8], [-.5, 3.86]], [0xb9722a, 0xc98a43]); run(a, b, [[4.72, 6.72], [4.76, 6.96], [5.06, 6.96], [5.1, 6.7]], 0xd5852f, 'far'); for (const s of [a, b]) { K.quad([s, at(s, -.5), 3.56], [s, at(s, 4.9), 3.56], [s, at(s, 4.9), 6.72], [s, at(s, -.5), 4.12], 0xd9cbb8); K.quad([s, at(s, 4.9), 3.56], [s, at(s, 5.02), 3.56], [s, at(s, 6.3), 5.86], [s, at(s, 4.9), 6.72], 0xd9cbb8); }
      for (const p of [ROOF * k]) { slot(p, 4.42, 5, 0, 3.56, 0xd9cbb8); } }
    for (const [a, b] of own ? [[-ROOF, hall[0]], [hall[1], ROOF]] : [[-ROOF, ROOF]]) run(a, b, [[5, -2.4], [5, 4.6]], 0xcfc3b2); if (own) run(...hall, [[5, 2.72], [5, 4.6]], 0xcfc3b2);
    // 月台兩頭沒有屋頂：矮牆與欄杆，看得到外面的樹
    for (const k of [-1, 1]) { const a = Math.min(ROOF * k, END * k), b = Math.max(ROOF * k, END * k); run(a, b, [[4.36, 0], [4.36, .86], [4.6, .86], [4.6, -.2]], [0xd9d2c6, 0xc3bbad, 0xd9d2c6]); for (const s of steps(a + .2, b - .2, 1.45)) box(s - .025, s + .025, 4.46, 4.51, .86, 1.36, 0x6f8f86); run(a, b, [[4.455, 1.34], [4.455, 1.4], [4.515, 1.4], [4.515, 1.34]], 0x6f8f86); const s = END * k - .1 * k; for (const h of [.5, 1.02]) box(s - .03, s + .03, .3, 4.5, h, h + .06, 0x6f8f86); for (const j of [.3, 1.7, 3.1, 4.5]) box(s - .03, s + .03, j - .03, j + .03, 0, 1.08, 0x6f8f86); K.tube(ROOF * k + 6 * k, at(s, 3.9), 0, 3.4, .06, .05, 0x59635f, 'solid', 10); box(ROOF * k + 6 * k - .5, ROOF * k + 6 * k + .5, 3.76, 4.04, 3.4, 3.5, 0x59635f); box(ROOF * k + 6 * k - .44, ROOF * k + 6 * k + .44, 3.82, 3.98, 3.38, 3.4, 0xfffdf4, 'glow'); }
  }
  // 中段上方是跨過軌道的大廳：水泥樑一根根，隔幾格留天窗
  { const B = steps(-MIDDLE, MIDDLE, 3.1), lo = s => opp(s) + .5; B.forEach((s, i) => { K.box(s - .2, s + .2, lo(s), -.5, 3.78, 4.52, 0xd6d2c7); if (i && (i - 1) % 4 !== 1) K.quad([B[i - 1], lo(s), 4.5], [B[i - 1], -.5, 4.5], [s, -.5, 4.5], [s, lo(s), 4.5], 0xc9c5ba); }); for (const s of [-MIDDLE, MIDDLE]) { K.box(s - .25, s + .25, lo(s) - .2, -.3, 3.7, 5.6, 0xe6e3da); K.box(s - .03, s + .03, lo(s) - .2, -.3, 6.4, 6.46, 0x6f8f86); for (const j of steps(lo(s), -.4, .9)) K.box(s - .03, s + .03, j - .02, j + .02, 5.6, 6.44, 0x6f8f86); }
    K.box(-13, 13, -10.2, 3, 5.6, 8.4, 0xd9cbb8, 'far'); for (const s of [-13.02, 13.02]) for (const j of steps(-9.4, 1, 2.1)) K.quad([s, j, 6.3], [s, j + 1.5, 6.3], [s, j + 1.5, 8], [s, j, 8], 0x8fb0ae, 'far'); const m = -3.6, rows = [[-11.2, 8.2], [m, 11.6], [4, 8.2]]; loft(steps(-14, 14, 3.1), () => rows, 0xffffff, 'shade', (s, [j, h]) => [s / 1.2, h / 1.2]); for (const s of [-13, 13]) K.quad([s, -10.2, 8.4], [s, 3, 8.4], [s, m, 11.4], [s, m, 11.4], 0xd9cbb8, 'far'); }
  // 通往大廳的開口
  { const [a, b] = hall, f = (s, hex) => K.quad([s, 4.42, 0], [s, 9.4, 0], [s, 9.4, 2.72], [s, 4.42, 2.72], hex); f(a + .02, 0xd2c6b5); f(b - .02, 0xd2c6b5); K.quad([a, 4.42, .006], [b, 4.42, .006], [b, 9.4, .006], [a, 9.4, .006], 0xffffff, 'floor', [[a / 6, .6], [b / 6, .6], [b / 6, .1], [a / 6, .1]]); K.quad([a, 4.42, 2.7], [b, 4.42, 2.7], [b, 9.4, 2.7], [a, 9.4, 2.7], 0xe6e4dc); K.quad([a, 9.4, 0], [b, 9.4, 0], [b, 9.4, 2.72], [a, 9.4, 2.72], 0xffffff, 'wall', [[0, 0], [2.07, 0], [2.07, .9], [0, .9]]); for (const j of [5.6, 7.2, 8.6]) K.box(a + 1, b - 1, j - .07, j + .07, 2.67, 2.7, 0xfffdf4, 'glow'); for (let i = 0; i < 5; i++) { const s = a + .9 + i * 1.1; K.box(s - .12, s + .12, 6.4, 7.9, 0, .98, STEEL); K.box(s - .13, s + .13, 6.4, 7.9, .98, 1.02, 0x4b565c); } K.box(a + 1.2, a + 4.4, 4.24, 4.34, 2.28, 2.7, 0x17191b); face(uv.exit, a + 1.24, a + 4.36, 2.3, 2.68, 4.232, 1); }

  // 貼圖：小磁磚、八角窗、天花長條、琉璃瓦、地磚
  const lay = (x, w, h, d) => { const r = random(19); for (let a = 0; a < w; a += d) for (let b = 0; b < h; b += d) { const g = r() * 12; x.fillStyle = `rgb(${212 + g},${201 + g},${184 + g})`; x.fillRect(a, b, d, d); } x.fillStyle = 'rgba(128,116,98,.62)'; for (let a = 0; a < w; a += d) x.fillRect(a, 0, 1.6, h); for (let b = 0; b < h; b += d) x.fillRect(0, b, w, 1.6); };
  const wall = picture(T, 1024, 1024, (x, w, h) => lay(x, w, h, 51.2), true);
  const bay = picture(T, 1024, 900, (x, w, h) => { lay(x, w, h, 51.2); const cx = w / 2, cy = h * .47, R = 262, oct = r => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.closePath(); }; oct(R + 16); x.fillStyle = '#b7aa97'; x.fill(); x.save(); oct(R); x.clip(); x.clearRect(cx - R, cy - R, R * 2, R * 2); x.strokeStyle = '#2f6a4e'; x.lineWidth = 15; const g = 88; x.beginPath(); for (let i = -3; i <= 3; i++) { x.moveTo(cx + i * g, cy - R); x.lineTo(cx + i * g, cy + R); x.moveTo(cx - R, cy + i * g); x.lineTo(cx + R, cy + i * g); } x.stroke(); x.lineWidth = 10; x.beginPath(); for (let i = -2; i <= 2; i++) for (let k = -2; k <= 2; k++) if ((i + k) % 2 === 0) { const a = cx + i * g, b = cy + k * g; x.moveTo(a - g / 2, b); x.lineTo(a, b - g / 2); x.lineTo(a + g / 2, b); x.lineTo(a, b + g / 2); x.closePath(); } x.stroke(); x.restore(); oct(R); x.strokeStyle = '#2f6a4e'; x.lineWidth = 20; x.stroke(); });
  const slat = picture(T, 128, 16, (x, w, h) => { x.fillStyle = '#efeee8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4; i++) { x.fillStyle = '#a5a49d'; x.fillRect(i * 32, 0, 4, h); x.fillStyle = '#fbfaf5'; x.fillRect(i * 32 + 4, 0, 5, h); } }, true);
  const clay = picture(T, 512, 512, (x, w, h) => { const r = random(61); for (let i = 0; i < 4; i++) { const g = x.createLinearGradient(i * 128, 0, i * 128 + 128, 0); for (const [p, c] of [[0, '#8f5514'], [.1, '#c97f2a'], [.36, '#f2ad52'], [.6, '#e29538'], [.78, '#b87022'], [.86, '#d98f38'], [1, '#8f5514']]) g.addColorStop(p, c); x.fillStyle = g; x.fillRect(i * 128, 0, 128, h); } for (let b = 0; b < h; b += 128) { x.fillStyle = 'rgba(92,48,10,.5)'; x.fillRect(0, b, w, 7); x.fillStyle = 'rgba(255,224,170,.3)'; x.fillRect(0, b + 7, w, 6); } for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(80,50,20,${r() * .13})`; x.fillRect(r() * w, r() * h, 3 + r() * 14, 2 + r() * 20); } }, true);
  const tiles = picture(T, 1536, 1178, (x, w, h) => { const r = random(47), d = 76.8; for (let a = 0; a < w; a += d) for (let b = 0; b < h; b += d) { const g = r() * 11; x.fillStyle = `rgb(${182 + g},${180 + g},${172 + g})`; x.fillRect(a, b, d, d); } for (let i = 0; i < 26000; i++) { x.fillStyle = r() < .5 ? 'rgba(60,58,52,.13)' : 'rgba(250,248,240,.14)'; x.fillRect(r() * w, r() * h, 2, 2); } x.fillStyle = 'rgba(104,100,92,.6)'; for (let a = 0; a < w; a += d) x.fillRect(a, 0, 2, h); for (let b = 0; b < h; b += d) x.fillRect(0, b, w, 2); x.fillStyle = '#a9a69d'; x.fillRect(0, 0, w, 120); for (let i = 0; i < 7000; i++) { x.fillStyle = r() < .5 ? 'rgba(60,58,52,.2)' : 'rgba(250,248,240,.2)'; x.fillRect(r() * w, r() * 120, 2, 2); } x.fillStyle = '#f0c02a'; x.fillRect(0, 122, w, 44); x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [c, t] of [[230, '小心月台間隙'], [768, 'Mind the platform gap'], [1306, '小心月台間隙']]) text(x, t, c, 146, 30, '#b3261e', 700); x.fillStyle = '#c5c2b8'; x.fillRect(0, 168, w, 70); x.fillStyle = 'rgba(104,100,92,.5)'; for (let a = 0; a < w; a += 153.6) x.fillRect(a, 168, 2, 70); }, true);
  const lam = o => new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, ...o });
  return Y.finish({ sign: lam({ map, emissive: 0x1a0406 }), lit: new T.MeshBasicMaterial({ map, side: T.DoubleSide }), wall: lam({ map: wall }), bay: lam({ map: bay, alphaTest: .5 }), slat: lam({ map: slat, emissive: 0x2a2a28 }), shade: lam({ map: clay }), floor: lam({ map: tiles }), glass: lam({ transparent: true, opacity: .3, depthWrite: false }) }, { width: () => W, wide: W });
}

// ── 大安森林公園：地下島式月台。淺金色門楣、一片片橫著排的弧形吊頂、黑框玻璃門，中間是圓筒形的玻璃電梯 ──
function daanpark(ctx) {
  const { T, scene, world, end, reach, root } = ctx, W = end.w, P = [-78, 78], MID = W / 2, LIFT = [13.05, MID], find = ruler(T, world, Math.ceil(reach) + 30), GOLD = 0xefe2ba, STEEL = 0xb9c0c4, part = name => root.children.filter(o => o.name === name);
  const Y = yard({ ...ctx, width: () => W }, { wide: 1, floor() {} }), { K, loft, sweep, face, cross } = Y, rod = new Map();
  const arch = j => 3.44 + .98 * ((j - MID) / 5.9) ** 2, well = (s, j) => Math.abs(s) > 18 && Math.abs(s) < 30 && j > 4.6 && j < 8.65;
  // 平的天花、方盒電梯拿掉；門框改成黑的
  const inLift = (a, b) => a[0] > LIFT[0] - 1.95 && b[0] < LIFT[0] + 1.95 && a[1] > 5.3 && b[1] < 8;
  for (const o of root.children) { if (!o.isMesh || !/^BL12 (solid|art|glass)$|^另一側門扇$/.test(o.name)) continue; const C = o.geometry.attributes.shade, X = C.array, art = o.name === 'BL12 art', done = new Set();
    strip(T, o, find, (a, b, k) => {
      if (inLift(a, b)) return true; if (art) return a[2] > 3.4 || a[2] > 2.6 && b[2] < 3.42 && b[2] - a[2] > .6 && b[0] - a[0] > 1;
      if (b[2] > 3.5 && b[2] < 3.6 && a[2] > 2.7 && a[2] < 2.9 && b[0] - a[0] < .1 && b[1] - a[1] < .1) rod.set(`${a[0].toFixed(1)},${((a[1] + b[1]) / 2).toFixed(1)}`, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      if (Math.min(b[1], W - a[1]) < .36 && a[1] > -.06 && b[1] < W + .06 && a[2] > -.02 && b[2] < 2.44 && !(a[2] > 2.14 && b[2] > 2.23)) for (const i of k) if (!done.has(i)) { done.add(i); const l = (X[i * 3] + X[i * 3 + 1] + X[i * 3 + 2]) / 3 * (X[i * 3] > .2 ? .085 : .42); X[i * 3] = l * .96; X[i * 3 + 1] = l; X[i * 3 + 2] = l * 1.05; }
      if (a[2] > 3.35 && b[2] < 3.6 && a[1] > -.1 && b[1] < W + .1) return b[1] - a[1] > 3 || a[1] > .3 && b[1] < W - .3 && !(a[0] > -30.2 && b[0] < 30.2 && Math.min(Math.abs(a[0]), Math.abs(b[0])) > 17.9 && a[1] > 4.5 && b[1] < 8.75);
      return false; }); C.needsUpdate = true; }
  // 弧形吊頂：深色的底，下面掛一片片橫的葉片，嵌著圓形筒燈
  const J = steps(.36, W - .36, .9), S = steps(...P, 3); for (let i = 1; i < S.length; i++) for (let k = 1; k < J.length; k++) { const s = (S[i] + S[i - 1]) / 2, [a, b] = [J[k - 1], J[k]]; if (!well(s, (a + b) / 2)) K.quad([S[i - 1], a, arch(a) + .13], [S[i - 1], b, arch(b) + .13], [S[i], b, arch(b) + .13], [S[i], a, arch(a) + .13], 0x1b1e21); }
  const slim = steps(.36, W - .36, 1.12); for (let s = P[0] + .1; s < P[1]; s += .24) for (let k = 1; k < slim.length; k++) { const [a, b] = [slim[k - 1], slim[k]]; if (well(s, (a + b) / 2)) continue; K.quad([s, a, arch(a)], [s, b, arch(b)], [s, b, arch(b) + .12], [s, a, arch(a) + .12], 0x5b6166); K.quad([s, a, arch(a)], [s, b, arch(b)], [s + .05, b, arch(b)], [s + .05, a, arch(a)], 0x757b80); }
  for (const s of [-30, -18, 18, 30]) for (const [a, b] of [[4.6, MID], [MID, 8.65]]) K.quad([s, a, arch(a) - .02], [s, b, arch(b) - .02], [s, b, 3.72], [s, a, 3.72], 0x9aa1a5); for (const [a, b] of [[-30, -18], [18, 30]]) for (const j of [4.6, 8.65]) K.quad([a, j, 3.5], [b, j, 3.5], [b, j, 3.72], [a, j, 3.72], 0x9aa1a5);
  const disc = (s, j, h, r, hex, set) => { for (let i = 0; i < 18; i++) { const p = q => [s + Math.cos(q / 9 * Math.PI) * r, j + Math.sin(q / 9 * Math.PI) * r, h + arch(j + Math.sin(q / 9 * Math.PI) * r) - arch(j)]; K.quad([s, j, h], p(i), p(i + 1), [s, j, h], hex, set); } };
  for (let s = P[0] + 1.6; s < P[1]; s += 2.6) for (const j of [1.55, 3.75, W - 3.75, W - 1.55]) { K.tube(s, j, arch(j) - .03, arch(j) + .1, .17, .17, 0xd3d6d7, 'solid', 18); disc(s, j, arch(j) - .02, .145, 0xfffaf0, 'glow'); }
  for (const [s, j] of rod.values()) K.box(s - .02, s + .02, j - .02, j + .02, 3.5, arch(j) + .05, 0x8f979c);
  for (const s of P) for (let k = 1; k < J.length; k++) K.quad([s, J[k - 1], 3.4], [s, J[k], 3.4], [s, J[k], arch(J[k]) + .14], [s, J[k - 1], arch(J[k - 1]) + .14], 0xb9ae9d);

  // 門楣：淺金色金屬板、黑字、朱紅色塊，上緣一條長燈帶
  const RED = '#c0261f', MING = '"Songti TC","Noto Serif TC","Noto Serif CJK TC","PMingLiU",serif', LINE = ['淡水', '紅樹林', '竹圍', '關渡', '忠義', '復興崗', '北投', '奇岩', '唭哩岸', '石牌', '明德', '芝山', '士林', '劍潭', '圓山', '民權西路', '雙連', '中山', '台北車站', '台大醫院', '中正紀念堂', '東門', '大安森林公園', '大安', '信義安和', '台北101/世貿', '象山', '廣慈/奉天宮'], here = '大安森林公園';
  const metal = (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f6ebc8'); g.addColorStop(.5, '#eee0b8'); g.addColorStop(1, '#e3d3a4'); x.fillStyle = g; x.fillRect(0, 0, w, h); };
  const plate = (no, way, en) => (x, w, h) => { metal(x, w, h); x.fillStyle = RED; x.fillRect(40, h * .16, 26, h * .68); x.fillStyle = '#17150f'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = `700 92px ${MING}`; x.fillText('大安森林公園', 92, h * .4); x.font = `600 40px ${MING}`; x.fillText('DAAN PARK', 96, h * .8); x.fillStyle = RED; x.fillRect(720, h * .16, 6, h * .68); x.fillStyle = '#17150f'; x.font = `700 66px ${MING}`; x.fillText(`${no === 1 ? '一' : '二'}月台`, 760, h * .38); x.font = `600 34px ${MING}`; x.fillText(`Platform ${no}`, 762, h * .78); x.textAlign = 'center'; text(x, `‹ 往 ${way}`, 1130, h * .4, 48, '#17150f', 700, 300); text(x, en, 1140, h * .76, 26, '#17150f', 600, 300); };
  const route = L => (x, w, h) => { metal(x, w, h); x.fillStyle = '#d5232f'; x.fillRect(40, 34, w - 80, 12); L.forEach((n, i) => { const c = 40 + (w - 80) * i / (L.length - 1), us = n === here; x.fillStyle = us ? '#d5232f' : '#fff'; x.strokeStyle = us ? '#7c1218' : '#a51d27'; x.lineWidth = 4; x.beginPath(); x.arc(c, 40, us ? 16 : 10, 0, 7); x.fill(); x.stroke(); const z = Math.min(24, 166 / n.length); [...n].forEach((t, k) => text(x, t, c, 78 + k * (z + 1), z, us ? '#b01c26' : '#24211a', 700)); }); };
  const { uv, map } = signs(T, 2048, 1120, {
    one: [1300, 200, plate(1, '淡水', 'Tamsui')], two: [1300, 200, plate(2, '廣慈/奉天宮', 'Guangci/Fengtian Temple')], up: [1500, 268, route(LINE)], down: [1500, 268, route([...LINE].reverse())],
    exit: [640, 106, (x, w, h) => { x.fillStyle = '#121315'; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.moveTo(130, 82); x.lineTo(130, 24); x.moveTo(106, 48); x.lineTo(130, 24); x.lineTo(154, 48); x.stroke(); text(x, '出口', 290, h * .55, 68, '#fff', 700); text(x, 'EXIT', 470, h * .56, 56, '#fff', 600); }],
    small: [360, 108, (x, w, h) => { x.fillStyle = '#121315'; x.fillRect(0, 0, w, h); text(x, '出口', 116, h * .55, 62, '#fff', 700); text(x, 'EXIT', 258, h * .56, 48, '#fff', 600); }],
    lift: [360, 108, (x, w, h) => { x.fillStyle = '#1f56a5'; x.fillRect(0, 0, w, h); text(x, '電梯', 112, h * .54, 58, '#fff', 700); text(x, 'Elevator', 254, h * .56, 40, '#fff', 600); }] });
  for (const [key, line, j, k, look] of [['one', 'up', .372, 1, -1], ['two', 'down', W - .372, -1, 1]]) { const lo = Math.min(j, j - k * .35), hi = Math.max(j, j - k * .35); K.box(...P, lo, hi, 2.46, 3.56, GOLD, 'gold'); for (const h of [2.46, 3.5]) K.box(...P, Math.min(j, j + k * .012), Math.max(j, j + k * .012), h, h + .05, 0x8f8566); K.box(...P, Math.min(j - k * .3, j - k * .05), Math.max(j - k * .3, j - k * .05), 3.56, 3.66, 0xffffff, 'glow'); loft([P[0], P[1]], () => [[j - k * .3, 3.66], [j, arch(.36) + .13]], 0x3a3f43);
    for (let s = P[0] + .3; s < P[1] - 5; s += 11.9) { face(uv[key], s, s + 6.1, 2.52, 3.46, j + k * .008, look); face(uv[line], s + 6.4, s + 11.6, 2.53, 3.45, j + k * .008, look); } }

  // 吊牌：深藍底換成黑底白字
  { const seen = new Set(), v = new T.Vector3(), q = [0, 0, 0]; for (const o of part('BL12 art')) { const at = o.geometry.attributes.position, I = o.geometry.index; for (let i = 0; i < I.count; i += 6) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let d = 0; d < 6; d++) { find(v.fromBufferAttribute(at, I.getX(i + d)).applyMatrix4(o.matrixWorld), q); for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], q[c]); b[c] = Math.max(b[c], q[c]); } } const wide = b[1] - a[1]; if (b[0] - a[0] > .1 || a[2] < 2.38 || b[2] > 3.1 || b[2] < 2.8 || !(wide > 3 && wide < 3.6 || wide > 1 && wide < 1.2)) continue; const key = `${a[0].toFixed(1)},${a[1].toFixed(1)}`; if (seen.has(key)) continue; seen.add(key); for (const way of [1, -1]) cross(uv[wide > 3 ? 'exit' : 'small'], a[0] - way * .05, a[1] - .02, b[1] + .02, a[2] - .02, b[2] + .02, way); K.box(a[0] - .045, a[0] + .045, a[1] - .03, b[1] + .03, a[2] - .03, b[2] + .03, 0x121315); } } }

  // 圓筒形玻璃電梯：橫的不鏽鋼環一圈圈，門朝兩頭
  { const [s, j] = LIFT, R = 1.24, H = arch(j) + .12; K.tube(s, j, 0, H, R, R, 0xa9bcc2, 'glass', 40); K.tube(s, j, 0, .14, R + .05, R + .05, 0x7f878c, 'round', 40); for (let h = .42; h < H - .1; h += .34) { K.tube(s, j, h, h + .035, R + .025, R + .025, STEEL, 'round', 40); } K.tube(s, j, 2.42, 2.66, R + .03, R + .03, STEEL, 'round', 40); for (let i = 0; i < 8; i++) { const a = (i + .5) / 4 * Math.PI; K.box(s + Math.cos(a) * R - .03, s + Math.cos(a) * R + .03, j + Math.sin(a) * R - .03, j + Math.sin(a) * R + .03, 0, H, 0x8d959a); }
    K.box(s - .74, s + .74, j - .7, j + .7, 0, .05, 0x5c6266); K.box(s - .74, s + .74, j - .7, j + .7, 2.36, 2.46, 0xd9dcdd); for (const k of [-1, 1]) K.box(s - .74, s + .74, j + k * .68 - .02, j + k * .68 + .02, .05, 1, 0xaab1b5); disc(s, j, 2.35, .4, 0xfffaf0, 'glow');
    for (const k of [-1, 1]) { const f = s + k * 1.2, box = (a, b, c, d, h0, h1, hex) => K.box(Math.min(f + k * a, f + k * b), Math.max(f + k * a, f + k * b), c, d, h0, h1, hex); for (const d of [-1, 1]) box(-.16, .1, j + d * .66 - .1, j + d * .66 + .1, 0, 2.3, 0xc6ccd0); box(-.16, .1, j - .76, j + .76, 2.1, 2.66, 0xc6ccd0); for (const d of [-1, 1]) box(-.04, 0, j + d * .28 - .265, j + d * .28 + .265, .02, 2.1, 0x9aa3a8); cross(uv.lift, f + k * .11, j - .6, j + .6, 2.22, 2.58, -k); box(.1, .13, j + .62, j + .7, 1, 1.24, 0x2d3336); }
    for (const [a, b] of [[0, 20]]) for (let i = a; i < b; i++) { const p = q => [s + Math.cos(q / 10 * Math.PI) * (R + .35), j + Math.sin(q / 10 * Math.PI) * (R + .35), .004]; K.quad([s, j, .004], p(i), p(i + 1), [s, j, .004], 0x43484b); } }

  // 地坪：灰色方磚，零星嵌著深灰長方塊；原本會映出倒影的材質留著，只換磚的花樣
  const tiles = picture(T, 1600, 1280, (x, w, h) => { const n = random(17), D = 32; for (let a = 0; a < w; a += D) for (let b = 0; b < h; b += D) { const g = n() * 14; x.fillStyle = `rgb(${128 + g},${130 + g},${130 + g})`; x.fillRect(a, b, D, D); } for (let i = 0; i < 46; i++) { const a = Math.floor(2 + n() * 45) * D, b = Math.floor(n() * 38) * D, u = n() < .5; { const g = n() * 12; x.fillStyle = `rgb(${70 + g},${73 + g},${76 + g})`; } x.fillRect(a, b, u ? D * 3 : D * 1, u ? D : D * 3); } for (let i = 0; i < 42000; i++) { x.fillStyle = n() < .5 ? 'rgba(20,22,24,.14)' : 'rgba(230,232,232,.12)'; x.fillRect(n() * w, n() * h, 1.5, 1.5); } x.fillStyle = 'rgba(46,48,50,.7)'; for (let a = 0; a < w; a += D) x.fillRect(a, 0, 1.4, h); for (let b = 0; b < h; b += D) x.fillRect(0, b, w, 1.4); for (const a of [0, w - 46]) { x.fillStyle = '#b4b4ae'; x.fillRect(a, 0, 46, h); x.fillStyle = 'rgba(60,60,58,.5)'; for (let b = 0; b < h; b += 64) x.fillRect(a, b, 46, 1.4); } }, true);
  for (const o of part('BL12 paving')) { const m = o.material; m.uniforms.surface = { value: tiles }; m.fragmentShader = m.fragmentShader.replace('if(abs(inward8-1.56)<.12)c*=vec3(.25,.5,.86);', ''); m.needsUpdate = true; }
  const lam = o => new T.MeshLambertMaterial({ side: T.DoubleSide, vertexColors: true, ...o });
  return Y.finish({ sign: lam({ map, emissiveMap: map, emissive: 0x2e2c28 }), gold: lam({ emissive: 0x231f16 }), round: lam({}), glass: lam({ transparent: true, opacity: .3, depthWrite: false }) });
}

export const scenic = { sandiaoling, shifen, fulong, pingtung, dahu, hongshulin, daanpark };
