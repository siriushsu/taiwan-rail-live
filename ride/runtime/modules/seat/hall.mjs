// 月台到閘門口的站廳。地下站的手扶梯井都是同一種樣子（往上 3.9 公尺），站廳照井的位置生出來，人搭手扶梯直接走上去。
// 座標跟月台同一套：s 沿線、j 離本線月台邊、h 離月台面。看板版位見 ads.mjs。
import { picture, FONT, ruler, strip, carve, shown } from './dress.mjs';
import { look, CEIL, wingGeometry } from './hall-look.mjs';

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), STEEL = 0xb4babd, DARK = 0x2a3036, CELL = .25;
export const RISE = 3.925, LOFTY = 3.25, PACE = .62; // 站廳地板離月台面、站廳淨高

const LAYER = /^(deck\d*|slab|viaduct|equipment|rail|ground|道岔燈|platform)$/;

// ── 找出手扶梯井：扶手是一條長八公尺、往上到 5 公尺的斜面 ──
export function findWells({ T, world, reach, root }) {
  const find = ruler(T, world, Math.ceil(reach) + 20), v = new T.Vector3(), q = [0, 0, 0], hits = [];
  root.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.position || !shown(o)) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; o.updateWorldMatrix(true, false);
    for (let i = 0; i < n; i += 3) {
      const p = [0, 1, 2].map(k => { find(v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(o.matrixWorld), q); return [...q]; }).sort((a, b) => a[2] - b[2]);
      const [lo, , hi] = p, run = Math.abs(hi[0] - lo[0]); if (lo[2] > .9 && lo[2] < 1.1 && hi[2] > 5 && hi[2] < 5.3 && run > 7.9 && run < 8.4 && Math.abs(hi[1] - lo[1]) < .3) hits.push([lo[0], Math.sign(hi[0] - lo[0]), (lo[1] + hi[1]) / 2]);
    }
  });
  const wells = [];
  for (const [s, dir, j] of hits) { const w = wells.find(w => w.dir === dir && Math.abs(w.at - s) < 1.5 && Math.abs((w.j0 + w.j1) / 2 - j) < 4.4); if (w) { w.j0 = Math.min(w.j0, j); w.j1 = Math.max(w.j1, j); } else wells.push({ at: s, dir, j0: j, j1: j }); }
  return wells.filter(w => w.j1 - w.j0 > 1).map(w => ({ s: w.at - w.dir * .81, dir: w.dir, j: (w.j0 + w.j1) / 2, r: (w.j1 - w.j0) / 4.825 })).sort((a, b) => a.s - b.s); // r：月台窄的站，整座井照比例收窄
}

// 高架站：月台模型本來就有往下的樓梯口，位置照 stations/island.js、wk24-side.js 留在 trip.well135 的那一份
export function wellsBelow({ trip, at, width, side }) {
  const w = trip.well135?.[1]; if (!w?.spans?.length) return []; const back = side ? width - .46 : width - w.front;
  return w.spans.map(([a, b], i) => { const l = b - a, c = (a + b) / 2 - at, dir = Math.sign(c) || 1; return { s: c - dir * l / 2, dir, j: (w.front + back) / 2, half: (back - w.front) / 2, len: l, auto: dir > 0, below: true }; }).filter(w => w.len > 4 && w.half > .3).sort((a, b) => a.s - b.s);
}

// 台鐵、高鐵的地下站：月台上方是一片平的天花板，站廳在它上面。回傳天花板多高、從月台邊算起多寬
export function vault({ T, scene, world }) {
  const l = []; scene.traverse(o => { if (o.isMesh && /st6-ceil/.test(o.name) && shown(o)) l.push(o); }); if (!l.length) return null;
  const rc = new T.Raycaster(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), hit = (s, j) => { rc.set(world(s, j, 1, v), up); rc.far = 5; return rc.intersectObjects(l, false)[0]?.distance; }, h = hit(0, 1.5) || hit(20, 1.5); if (!h) return null;
  let w = 99; for (const s of [-30, -10, 10, 30]) { let j = 1; while (j < 16 && hit(s, j + .25)) j += .25; if (j > 1) w = Math.min(w, j); } return w < 99 ? { h: h + 1, w } : null;
}

// 場景只給了雨棚的地下站（大東、老街溪）：補一片平的天花板與兩道燈帶，往上的樓梯才有地方開
export function soffit({ T, scene, world, reach, w }) {
  // 天花板以上的雨棚收掉，不然會穿進站廳
  const find = ruler(T, world, Math.ceil(reach) + 20), m9 = new T.Matrix4(), v = new T.Vector3(), q = [0, 0, 0], none = new T.Matrix4().makeScale(0, 0, 0);
  scene.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position || !shown(o) || o.parent?.name !== 'platform') return; if (!o.isInstancedMesh) return void strip(T, o, find, a => a[2] > 3.42);
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); let hit = false; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m9); m9.premultiply(o.matrixWorld); const e = m9.elements; let low = 99, top = -99, j0 = 99, j1 = -99, s0 = 999, s1 = -999; for (let k = 0; k < 8; k++) { v.set(...['x', 'y', 'z'].map((c, n) => g.boundingBox[k >> n & 1 ? 'max' : 'min'][c])).applyMatrix4(m9); find(v, q); low = Math.min(low, q[2]); top = Math.max(top, q[2]); j0 = Math.min(j0, q[1]); j1 = Math.max(j1, q[1]); s0 = Math.min(s0, q[0]); s1 = Math.max(s1, q[0]); } if (e[15] && (low > 3.42 || low > 2.2 && top > 3.8 && j1 - j0 + s1 - s0 > .4)) { o.setMatrixAt(i, none); hit = true; } } if (hit) o.instanceMatrix.needsUpdate = true; });
  const h = 3.4, K = kit(T, world), out = reach + 14, dim = (s, j) => .62 + .3 * Math.exp(-Math.min(Math.abs(j - w * .28), Math.abs(j - w * .72)) / 1.4);
  K.flat(-out, out, -3.9, w + 3.9, h, '#8f979b', { set: 'ceil', step: 1.2, shade: dim }); for (const j of [w * .28, w * .72]) for (let s = -out + 1; s < out - 5; s += 5.2) K.flat(s, s + 4.6, j - .11, j + .11, h - .012, '#ffffff', { set: 'lamp', step: 2.4 });
  const m = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), g = K.build({ ceil: m, lamp: m }, 'platform'); g.children.forEach(o => { o.name = 'platform-st6-ceil'; }); scene.add(g); g.updateMatrixWorld(true); return { h, w };
}

function makeRoom({ T, scene, world, lid, reach }, boxes) {
  const find = ruler(T, world, Math.ceil(reach) + 20), q = [0, 0, 0], v = new T.Vector3(), m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), inside = (s, j) => boxes.some(b => s > b[0] && s < b[1] && j > b[2] && j < b[3]);
  scene.traverse(o => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position || !shown(o) || /floor|ceil|slab|bed|paving|人影/.test(o.name) || !/platform/.test(o.parent?.name || '')) return;
    if (o.isInstancedMesh) { for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); v.setFromMatrixPosition(m.premultiply(o.matrixWorld)); find(v, q); if (q[2] > -.1 && q[2] < lid - .4 && inside(q[0], q[1])) { o.setMatrixAt(i, none); o.instanceMatrix.needsUpdate = true; } } }
    else strip(T, o, find, (a, b) => a[2] > -.05 && (b[2] < lid - .1 || a[2] < .2) && inside(a[0], a[1]) && inside(b[0], b[1]));
  });
}

// 月台沒有樓梯口的站：找一塊沒有東西、旁邊還走得過去的地方開一座。側式開在外側，島式開在中間，太窄就開在月台尾端。lid：往上走的站，天花板的高度
export function dig({ T, scene, world, grid, end, twin, most = 2, lid = 0 }) {
  const { reach, ns, nj } = grid, lo = grid.lo || 0, found = []; let block = grid.block;
  const busy = (s0, s1, j0, j1) => { for (let a = Math.max(0, Math.floor((s0 + reach) / CELL)); a <= Math.min(ns - 1, Math.floor((s1 + reach) / CELL)); a++) for (let b = Math.max(0, Math.floor((j0 - lo) / CELL)); b <= Math.min(nj - 1, Math.floor((j1 - lo) / CELL)); b++) if (block[a * nj + b]) return true; return false; };
  const lane = (s0, s1, j) => { for (let s = s0; s <= s1; s += .25) if (!grid.free(s, j)) return false; return true; }, ideal = clamp(end.cap * .4, 7, 34), lens = lid ? [10.4] : [6.4, 5.4];
  const scan = () => { for (const dir of [-1, 1]) {
    let best = null; const last = Math.min(reach, dir > 0 ? grid.ends[1] : -grid.ends[0]);
    for (const len of lens) for (let x = 5; x <= last - len - .2; x += .5) {
      const at = dir * x, s0 = Math.min(at, at + dir * len), s1 = s0 + len, w = Math.min(grid.width(s0), grid.width(s1), grid.width((s0 + s1) / 2)), tail = x + len > last - 6; // 尾端後面沒什麼人要過
      for (const half of lid ? [1.1, .9] : twin ? [.95, .8, .65] : [.85, .7, .6]) for (let k = 0; k < (twin ? w > 8 ? 56 : 9 : 14); k++) {
        const j = twin ? w / 2 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .15 : w - .26 - half - k * .12; if (j - half < (tail ? .5 : 1.25) || twin && w - j - half < .5) continue;
        // 障礙物已經多留了人的半徑，樓梯口可以再靠近一點
        if (busy(s0 + .1, s1 - .1, j - half + .17, j + half - .17) || busy(...[at - dir * 1.5, at].sort((a, b) => a - b), j - .3, j + .3)) continue;
        if (!tail) { let ok = false; for (let q = .7; q < j - half - .4; q += .2) if (lane(s0 - 1, s1 + 1, q)) { ok = true; break; } if (!ok) continue; }
        const cost = Math.abs(x - ideal) + (lens[0] - len) * 6 + (.95 - half) * 14 + k * (w > 8 ? .2 : .6) + (tail ? 3 : 0) + (lid && [3, 5, 7].some(q => grid.high(at + dir * q, j, 2.4)) ? 8 : 0); if (!best || cost < best.cost) best = { cost, s: at, dir, j, half, len, own: true, ...lid ? { r: half / 2.45, lid } : { below: true } };
      }
    }
    if (best) found.push(best);
  } };
  scan();
  // 地下站的樓梯有十公尺長，柱子與長椅排得密就沒有整塊空地：先讓出長椅，再不行連柱子一起讓
  for (const map of lid && scene ? [grid.hard, grid.bare] : []) if (!found.length) { block = map; scan(); if (found.length) makeRoom({ T, scene, world, lid, reach }, found.flatMap(w => { const [a, b] = [w.s - w.dir * 1.6, w.s + w.dir * w.len].sort((p, q) => p - q); return grid.evict(a, b, w.j - w.half, w.j + w.half); })); }
  if (most < 2 && found.length > 1) { found.sort((a, b) => a.cost - b.cost); found.length = 1; }
  if (lid) { for (const w of found) { const [a, b] = [w.s + w.dir * .4, w.s + w.dir * 10.3].sort((p, q) => p - q); grid.mark(a, b, w.j - w.half, w.j + w.half); grid.mark(a, b, w.j - w.half, w.j + w.half, .05, [0, 250]); } return found.sort((a, b) => a.s - b.s); }
  for (const w of found) { w.auto = w.dir > 0 && w.half >= .65 && found.length > 1; const [s0, s1] = [w.s, w.s + w.dir * w.len].sort((a, b) => a - b); for (const j of [w.j - w.half, w.j + w.half]) grid.mark(s0, s1, j - .03, j + .03); grid.mark(s0 + .3, s1, w.j - w.half, w.j + w.half, 0); }
  return found.sort((a, b) => a.s - b.s);
}

// ── 幾何：同一種材質收成一塊，頂點顏色帶著角落的暗部 ──
export function kit(T, W) {
  const sets = new Map(), v = new T.Vector3(), c = new T.Color(), zero = W(0, 0, 0, new T.Vector3()).clone(), into = n => sets.get(n) || sets.set(n, { P: [], C: [], U: [], I: [] }).get(n);
  const quad = (q, hex, shade = 1, set = 'solid', uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => { const S = into(set), n = S.P.length / 3; c.set(hex); q.forEach((p, i) => { W(p[0], p[1], p[2], v).sub(zero); S.P.push(v.x, v.y, v.z); const k = shade[i] ?? shade; S.C.push(c.r * k, c.g * k, c.b * k); S.U.push(...uv[i]); }); S.I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  const cuts = (a, b, step, more = []) => { const l = [a, b]; const n = Math.max(1, Math.round((b - a) / step)); for (let i = 1; i < n; i++) l.push(a + (b - a) * i / n); for (const x of more) if (x > a + .01 && x < b - .01) l.push(x); return [...new Set(l.map(x => +x.toFixed(3)))].sort((x, y) => x - y); };
  // 水平面：holes 是不鋪的矩形
  const flat = (s0, s1, j0, j1, h, hex, { shade = () => 1, set = 'solid', tile = 2.4, holes = [], step = 2 } = {}) => { const S = cuts(s0, s1, step, holes.flatMap(o => [o[0], o[1]])), J = cuts(j0, j1, step, holes.flatMap(o => [o[2], o[3]])); for (let a = 0; a < S.length - 1; a++) for (let b = 0; b < J.length - 1; b++) { const x = (S[a] + S[a + 1]) / 2, y = (J[b] + J[b + 1]) / 2; if (holes.some(o => x > o[0] && x < o[1] && y > o[2] && y < o[3])) continue; const q = [[S[a], J[b]], [S[a + 1], J[b]], [S[a + 1], J[b + 1]], [S[a], J[b + 1]]]; quad(q.map(p => [...p, h]), hex, q.map(p => shade(...p)), set, q.map(p => [p[0] / tile, p[1] / tile])); } };
  const along = (s0, s1, j, h0, h1, hex, { shade = () => 1, set = 'solid', tile = 2.4, rows = [h0, h1] } = {}) => { const S = cuts(s0, s1, 3); for (let a = 0; a < S.length - 1; a++) for (let b = 0; b < rows.length - 1; b++) { const q = [[S[a], rows[b]], [S[a + 1], rows[b]], [S[a + 1], rows[b + 1]], [S[a], rows[b + 1]]]; quad(q.map(p => [p[0], j, p[1]]), hex, q.map(p => shade(p[0], p[1])), set, q.map(p => [p[0] / tile, (p[1] - h0) / tile])); } };
  const across = (j0, j1, s, h0, h1, hex, { shade = () => 1, set = 'solid', tile = 2.4, rows = [h0, h1] } = {}) => { const J = cuts(j0, j1, 3); for (let a = 0; a < J.length - 1; a++) for (let b = 0; b < rows.length - 1; b++) { const q = [[J[a], rows[b]], [J[a + 1], rows[b]], [J[a + 1], rows[b + 1]], [J[a], rows[b + 1]]]; quad(q.map(p => [s, p[0], p[1]]), hex, q.map(p => shade(p[0], p[1])), set, q.map(p => [p[0] / tile, (p[1] - h0) / tile])); } };
  const box = (s0, s1, j0, j1, h0, h1, hex, set = 'solid', foot = 1) => {
    along(s0, s1, j0, h0, h1, hex, { set, shade: (_, h) => .8 * (h <= h0 ? foot : 1) }); along(s0, s1, j1, h0, h1, hex, { set, shade: (_, h) => .8 * (h <= h0 ? foot : 1) });
    across(j0, j1, s0, h0, h1, hex, { set, shade: (_, h) => .68 * (h <= h0 ? foot : 1) }); across(j0, j1, s1, h0, h1, hex, { set, shade: (_, h) => .68 * (h <= h0 ? foot : 1) });
    flat(s0, s1, j0, j1, h1, hex, { set, step: 3 }); flat(s0, s1, j0, j1, h0, hex, { set, step: 3, shade: () => .5 });
  };
  const build = (mats, name) => { const g = new T.Group(); g.name = name; g.position.copy(zero); for (const [n, S] of sets) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(S.P, 3)); G.setAttribute('color', new T.Float32BufferAttribute(S.C, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(S.U, 2)); G.setIndex(S.I); const m = new T.Mesh(G, mats[n]); m.name = 'concourse ' + n; m.renderOrder = /glass|sheen/.test(n) ? 3 : 0; g.add(m); } return g; };
  return { quad, flat, along, across, box, build, zero };
}

// ── 字與圖 ──
export const font = (x, px, w = 700) => { x.font = `${w} ${px}px ${FONT}`; };
export const fit = (x, text, px, most, w = 700) => { font(x, px, w); const l = x.measureText(text).width; if (l > most) font(x, px * most / l, w); };
export const label = (x, text, X, Y, px, color, { w = 700, most = 1e4, align = 'left' } = {}) => { fit(x, text, px, most, w); x.fillStyle = color; x.textAlign = align; x.textBaseline = 'middle'; x.fillText(text, X, Y); const l = x.measureText(text).width; return align === 'left' ? X + l : X; };
export const arrow = (x, X, Y, r, deg, color) => { x.save(); x.translate(X, Y); x.rotate(deg * Math.PI / 180); x.strokeStyle = color; x.lineWidth = r * .3; x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath(); x.moveTo(0, r); x.lineTo(0, -r * .85); x.moveTo(-r * .72, -r * .16); x.lineTo(0, -r * .9); x.lineTo(r * .72, -r * .16); x.stroke(); x.restore(); };
export const pill = (x, X, Y, w, h, r, color) => { x.fillStyle = color; x.beginPath(); x.roundRect(X, Y, w, h, r); x.fill(); };
export const ink = hex => { const n = parseInt(hex.slice(1), 16); return (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 > 165 ? '#17202a' : '#fff'; };

// info：{ name, en, code, color, line, a:{name,en}, b:{…} }；wells：手扶梯井；side：本線在月台哪一側；adsAt(slot, w, h)：看板貼圖
export function buildHall({ T, scene, world, spot, root, wells, side, info, palette = {}, ads, lite = false, deck = 1.5, edge = 0, wide = 0 }) {
  // 高架站的站廳在月台下面：樓板厚 deck，側式月台的站廳靠外側牆、往軌道底下伸過去
  const below = !!wells[0].below, lid = wells[0].lid || 0, tiny = !!lid || info.size === 'lobby', HW = lid ? (info.side ? 5.2 : clamp(wide / 2 - .2, 3.8, 6.3)) : tiny ? 5.2 : 8.6, jc = lid ? (info.side ? .3 + HW : wide / 2) : edge ? edge + .2 - HW : wells.reduce((a, w) => a + w.j, 0) / wells.length, J0 = jc - HW, J1 = jc + HW, C = below ? -deck - .06 : RISE + LOFTY, F = C - LOFTY;
  if (below) for (const w of wells) { w.slope = Math.max(.6, 3.7 / w.len); w.run = .6 + -F / w.slope; } const yAt = (w, x) => clamp(-(x - .6) * w.slope, F, 0);
  // 直線往外延：月台頭尾以外沿著最後的方向走。樓梯那一段要跟月台同一套座標，不然換樓層的那一步人會跳一下
  const E = Math.max(34, ...wells.map(w => Math.max(Math.abs(w.s), Math.abs(w.s + w.dir * (below ? w.run + 1.9 : 11.3))) + 1)), p0 = new T.Vector3(), p1 = new T.Vector3(), W = (s, j, h, out) => { const e = clamp(s, -E, E); world(e, j, h, out); if (e !== s) { world(e - Math.sign(s), j, h, p0); p1.copy(out).sub(p0); out.addScaledVector(p1, Math.abs(s - e)); } return out; };
  const spotAt = s => spot(clamp(s, -E, E));
  const K = kit(T, W), first = wells[0], last = wells.at(-1), left = first.dir < 0 ? first : null, right = last.dir > 0 ? last : null;
  const off = w => below ? w.run + (tiny ? 6.5 : 10.5) : 20.5, foyer = tiny ? 8.5 : 12.5, gate = [left ? left.s - off(left) : first.s - 6, right ? right.s + off(right) : last.s + 6], S0 = left ? gate[0] - foyer : gate[0], S1 = right ? gate[1] + foyer : gate[1]; // 只有一座手扶梯的站，另一頭是牆
  const holes = below ? [] : wells.map(w => { const a = w.s + w.dir * .1, b = w.s + w.dir * 8.95; return [Math.min(a, b), Math.max(a, b), w.j - 2.45 * w.r, w.j + 2.45 * w.r]; });
  const L9 = look(info.id), wallC = palette.wall && palette.wall !== '#a9adb0' ? palette.wall : L9.wall, floorC = L9.floor, block = [], tall = [], seats = [], slots = [];
  const solid = (s0, s1, j0, j1, h = 2.4) => { block.push([s0, s1, j0, j1]); if (h > 1.3) tall.push([s0, s1, j0, j1, 0, h]); };

  const shafts = below ? wells.map(w => [...[w.s, w.s + w.dir * w.len].sort((a, b) => a - b), w.j - w.half, w.j + w.half]) : [];
  // 手扶梯井上半截的牆與頂蓋拿掉，換成站廳的樓板與玻璃欄杆
  const find = ruler(T, world, Math.ceil(Math.max(...wells.map(w => Math.abs(w.s)))) + 40);
  if (below) root?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry?.attributes.position && shown(o)) strip(T, o, find, (a, b) => a[2] < -.12 && b[2] < 1.2 && shafts.some(q => a[0] > q[0] - .08 && b[0] < q[1] + .08 && a[1] > q[2] - .012 && b[1] < q[3] + .012 && !(b[2] > -.004 && (b[1] - a[1] < .001 || b[0] - a[0] < .001) && a[2] > -deck - .02))); });
  else root?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry?.attributes.position && shown(o)) strip(T, o, find, (a, b) => (a[2] > 3.1 && b[2] > 5.9 && b[2] < 6.8 || a[2] > 3.88 && b[2] < 3.935) && wells.some(w => { const x = [w.s, w.s + w.dir * 12.3].sort((p, q) => p - q); return a[0] > x[0] - .4 && b[0] < x[1] + .4 && a[1] > w.j - 2.75 * w.r && b[1] < w.j + 2.75 * w.r; })); });
  // 有專用月台模型、樓梯口卻是自己開的站（圓山）：樓板照樓梯口切開，鏡頭降到樓板那個高度時才不會鑽進樓板裡
  if (below && !root) for (const o of scene.children) if (/^(島式|側式)月台/.test(o.name)) o.traverse(m => { if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry?.attributes.position && shown(m)) for (const q of shafts) carve(T, m, find, q, C - .3, .07); });
  // 月台上方吊牌子的桿子會穿過樓板：站廳蓋好後才載入的也要收
  const trimmed = new WeakSet(), trim = o => { if (!o.isMesh || o.isInstancedMesh || !o.geometry?.attributes.position || trimmed.has(o.geometry)) return; const inWell = (a, b) => wells.some(w => { const x = [w.s - w.dir, w.s + w.dir * 12.3].sort((p, q) => p - q); return a[0] > x[0] && b[0] < x[1] && a[1] > w.j - 2.75 * w.r && b[1] < w.j + 2.75 * w.r; }); strip(T, o, find, (a, b) => a[2] > 2.2 && b[2] > F + .005 && b[2] < C + 2 && a[0] > S0 && b[0] < S1 && a[1] > J0 && b[1] < J1 && !inWell(a, b)); trimmed.add(o.geometry); };
  if (!below) root?.traverse(trim);
  // 井夠寬就是中間樓梯、兩邊手扶梯；窄的拆掉裡面縮小的那組，換成一座正常寬度的手扶梯，放得下再加樓梯
  const slim = wells.filter(w => !below && w.r < .62), lanes = [], stairs = [], step9 = up => ({ flow: up ? 1 : -1, x0: 1, y0: .168, dy: .176, n: 23 });
  if (slim.length) root?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry?.attributes.position && shown(o)) strip(T, o, find, (a, b) => a[2] > .012 && b[2] < 5.95 && slim.some(w => { const x = [w.s - w.dir * 1.6, w.s + w.dir * 11.7].sort((p, q) => p - q); return a[0] > x[0] && b[0] < x[1] && a[1] > w.j - 2.24 * w.r && b[1] < w.j + 2.24 * w.r; })); });
  // 手扶梯頂端平的那一段欄板與扶手，尾端收圓
  const crest = (w, j, t) => { const x = [8.9, 9.95].map(v => w.s + w.dir * v).sort((a, b) => a - b), e = w.s + w.dir * 9.95; K.box(x[0], x[1], j - t, j + t, F, 5.03, '#cbc8bf', 'solid', .7); K.box(x[0], x[1], j - .055, j + .055, 5.03, 5.13, '#272c30'); for (let n = 0; n < 6; n++) { const a = n * Math.PI / 6, b = a + Math.PI / 6, p = u => [e + w.dir * Math.sin(u) * .36, 4.74 + Math.cos(u) * .36]; const [s0, h0] = p(a), [s1, h1] = p(b); K.quad([[s0, j - .055, h0], [s1, j - .055, h1], [s1, j + .055, h1], [s0, j + .055, h0]], '#272c30', .9 - n * .08); K.quad([[e, j - t * .8, 4.74], [s0, j - t * .8, h0 - .02], [s1, j - t * .8, h1], [e, j - t * .8, 4.74]], '#b9b6ad', .8); K.quad([[e, j + t * .8, 4.74], [s0, j + t * .8, h0 - .02], [s1, j + t * .8, h1], [e, j + t * .8, 4.74]], '#b9b6ad', .8); } K.box(...[e, e + w.dir * .3].sort((a, b) => a - b), j - t * .8, j + t * .8, F, 4.45, '#cbc8bf', 'solid', .7); };
  // 往下的樓梯口：一座手扶梯（往月台）、一座樓梯；底下包起來，背面留一面牆掛看板
  const flight = w => {
    const at = x => w.s + w.dir * x, B = w.half - .02, j0 = w.j - B, j1 = w.j + B, body = '#c9c6bd', xs = [0, .6, w.run, w.run + .55], span = (x0, x1) => [at(x0), at(x1)].sort((a, b) => a - b);
    const wide = w.auto ? Math.min(1, B * 2 - .4) : B * 2 - .16; if (w.auto) lanes.push({ w, j: w.j, wide, flow: -1, x0: .6, y0: -.02, dy: -.345 * w.slope, n: Math.ceil(-F / (.345 * w.slope)) }); else stairs.push({ w, j: w.j });
    if (!w.auto) { const n = Math.round(-F / .165); for (let i = 0; i < n; i++) { const x = .6 + i * (w.run - .6) / n, x1 = .6 + (i + 1) * (w.run - .6) / n, y = -(i + 1) * -F / n; K.across(j0, j1, at(x), y, y - F / n * 1, '#a3a09a', { shade: () => .7 }); K.flat(...span(x, x1), j0, j1, y, '#b9b6af', { step: 4, shade: () => .92 }); K.flat(...span(x1 - .026, x1), j0, j1, y + .004, '#c9ab48', { step: 4 }); } }
    for (const k of [-1, 1]) { // 兩側的欄板、扶手
      const a = w.j + k * (w.auto ? wide / 2 + .02 : B - .07), b = w.j + k * B, lift = w.auto ? .9 : .02, L = Math.min(a, b), R = Math.max(a, b);
      for (let i = 0; i < 3; i++) { const p = xs[i], q = xs[i + 1], y0 = yAt(w, p), y1 = yAt(w, q); if (w.auto || i) K.quad([[at(p), L, y0 + lift], [at(q), L, y1 + lift], [at(q), R, y1 + lift], [at(p), R, y0 + lift]], body, 1); for (const j of [L, R]) K.quad([[at(p), j, y0 - .3], [at(q), j, y1 - .3], [at(q), j, y1 + lift], [at(p), j, y0 + lift]], body, [.6, .7, .92, .86]);
        const g = w.auto ? (L + R) / 2 : a - k * .02, H = .98, t = w.auto ? .055 : .025; for (const [y, c] of [[H + .05, 1], [H, .7]]) K.quad([[at(p), g - t, y0 + y], [at(q), g - t, y1 + y], [at(q), g + t, y1 + y], [at(p), g + t, y0 + y]], w.auto ? '#272c30' : '#b4babd', c); for (const d of [-t, t]) K.quad([[at(p), g + d, y0 + H], [at(q), g + d, y1 + H], [at(q), g + d, y1 + H + .05], [at(p), g + d, y0 + H + .05]], w.auto ? '#1d2124' : '#8f979b');
        if (!w.auto) for (let x = p + .3; x < q; x += 1.3) K.box(...span(x - .02, x + .02), g - .02, g + .02, yAt(w, x), yAt(w, x) + H, '#a4abae'); }
      if (w.auto) K.box(...span(w.run + .55, w.run + .9), L, R, F, F + .9, body, 'solid', .7);
      // 底下的三角形側牆
      const xc = .6 + -C / w.slope, side9 = (p, q, a, b) => K.quad([[at(p), b9, F], [at(q), b9, F], [at(q), b9, b], [at(p), b9, a]], wallC, [.62, .62, .96, .9], 'wall', [[at(p) / 1.5, 0], [at(q) / 1.5, 0], [at(q) / 1.5, (b - F) / 1.5], [at(p) / 1.5, (a - F) / 1.5]]), b9 = b + k * .012; side9(.05, xc, C, C); side9(xc, w.run, C, F + .01);
      K.quad([[at(0), w.j + k * w.half, -.01], [at(w.len), w.j + k * w.half, -.01], [at(w.len), w.j + k * w.half, C], [at(0), w.j + k * w.half, C]].map(p => [p[0], p[1] - k * .006, p[2]]), '#cfd3d3', [.95, .95, .7, .7]);
    }
    K.across(w.j - B, w.j + B, at(.05), F, C, wallC, { set: 'wall', tile: 1.5, shade: (_, h) => h < F + .01 ? .62 : .94 }); for (const x of [0, w.len]) K.across(w.j - w.half, w.j + w.half, at(x) + (x ? -1 : 1) * w.dir * .006, C, -.01, '#cfd3d3', { shade: () => .74 });
    solid(...span(0, w.run + .3), w.j - w.half - .02, w.j + w.half + .02, 3);
    K.flat(...span(0, .6), j0, j1, -.004, w.auto ? '#8e979b' : '#c3c6c4', { step: 4 }); K.flat(...span(w.run, w.run + .9), w.j - wide / 2, w.j + wide / 2, F + .012, w.auto ? '#8e979b' : '#d8b45a', { step: 4 });
  };
  // 自己開的樓梯口：三面玻璃欄杆，入口留著，上面掛出口牌
  const parapet = w => { const a = w.s, b = w.s + w.dir * w.len, [s0, s1] = [a, b].sort((p, q) => p - q), post = (s, j) => K.box(s - .03, s + .03, j - .03, j + .03, 0, 1.12, '#5f6c74');
    for (const j of [w.j - w.half - .03, w.j + w.half + .03]) { K.box(s0, s1, j - .04, j + .04, 1.1, 1.17, '#d5dadc'); K.box(s0, s1, j - .045, j + .045, -.03, .16, '#8e989d'); K.along(s0, s1, j, .16, 1.1, '#cfe6ea', { set: 'glass' }); for (let i = 0; i <= 4; i++) post(s0 + (s1 - s0) * i / 4, j); }
    K.box(...[b - .04, b + .04], w.j - w.half - .06, w.j + w.half + .06, -.03, 1.12, '#dfe2e2', 'solid', .7); K.box(b - .05, b + .05, w.j - w.half - .06, w.j + w.half + .06, 1.12, 1.18, '#d5dadc');
    for (let i = 0; i < 3; i++) K.flat(...[a - w.dir * (.05 + i * .083), a - w.dir * (.111 + i * .083)].sort((p, q) => p - q), w.j - w.half, w.j + w.half, .012, '#e0b52a', { step: 4 }); };
  for (const w of wells) if (w.own && !lid) parapet(w); else if (lid) for (let i = 0; i < 3; i++) K.flat(...[w.s - w.dir * (.05 + i * .083), w.s - w.dir * (.111 + i * .083)].sort((p, q) => p - q), w.j - 2.3 * w.r, w.j + 2.3 * w.r, .012, '#e0b52a', { step: 4 });
  if (below) wells.forEach(flight); else wells.forEach((w, i) => {
    if (w.r >= .62) { for (const j of [-2.32, -1.075, 1.075, 2.32]) crest(w, w.j + j * w.r, .1 * w.r + .02); for (const k of [1, -1]) lanes.push({ w, j: w.j + k * 1.69 * w.r, wide: 1.03 * w.r, up: k === side * w.dir, ...step9(k === side * w.dir) }); return; }
    const B = 2.2275 * w.r, up = wells.length < 2 || !(i % 2), at = x => w.s + w.dir * x, body = '#c9c6bd', slope = (j0, j1, lift, hex, grip) => { // 沿手扶梯斜上去的欄板
      const P = [[.44, .686], [1.05, 1.02 - .1], [8.96, 5.02], [10.2, 5.02]].map(([x, h]) => [at(x), h + lift]); for (let n = 1; n < P.length; n++) { const [a, b] = [P[n - 1], P[n]]; K.quad([[a[0], j0, a[1]], [b[0], j0, b[1]], [b[0], j1, b[1]], [a[0], j1, a[1]]], hex, grip ? .95 : 1); for (const j of [j0, j1]) K.quad([[a[0], j, 0], [b[0], j, 0], [b[0], j, b[1]], [a[0], j, a[1]]], hex, [.55, .7, .92, .85]); }
      K.quad([[P[0][0], j0, 0], [P[0][0], j1, 0], [P[0][0], j1, P[0][1]], [P[0][0], j0, P[0][1]]], hex, .8); };
    const rail = j => { for (let n = 0; n < 3; n++) { const P = [[.4, .72], [1.05, 1.03], [8.96, 5.12], [9.7, 5.12]], [a, b] = [P[n], P[n + 1]]; for (const [y, k] of [[.05, 1], [0, .7]]) K.quad([[at(a[0]), j - .05, a[1] + y], [at(b[0]), j - .05, b[1] + y], [at(b[0]), j + .05, b[1] + y], [at(a[0]), j + .05, a[1] + y]], '#272c30', k); for (const d of [-.05, .05]) K.quad([[at(a[0]), j + d, a[1]], [at(b[0]), j + d, b[1]], [at(b[0]), j + d, b[1] + .05], [at(a[0]), j + d, a[1] + .05]], '#1d2124'); } };
    if (w.own) { // 自己開的：外側的欄板、背面的牆與看板、入口的牌子都要自己來
      const t = .1 * w.r + .02, z = at(10.22), o = 2.32 * w.r; for (const k of [-1, 1]) { slope(w.j + k * o - t, w.j + k * o + t, 0, body); rail(w.j + k * o); } K.box(...[z, z + w.dir * .06].sort((a, b) => a - b), w.j - o - t, w.j + o + t, 0, lid, '#d9dcdc', 'solid', .7); K.box(...[z, z + w.dir * .075].sort((a, b) => a - b), w.j - o - t, w.j + o + t, 0, .16, '#8e989d');
    }
    for (const k of [-1, 1]) crest(w, w.j + k * 2.32 * w.r, .1 * w.r + .02); const two = B * 2 > 1.95, wide = two ? 1 : Math.min(B * 2 - .04, 1.1), j = two ? w.j - B + .1 + wide / 2 : w.j; lanes.push({ w, j, wide, up, ...step9(up) });
    if (two) { slope(j + wide / 2 + .02, j + wide / 2 + .18, 0, body); rail(j + wide / 2 + .1); crest(w, j + wide / 2 + .1, .08); slope(w.j - B, j - wide / 2 - .01, -.36, body); }
    else if (B * 2 - wide > .1) { slope(w.j - B, j - wide / 2 - .01, -.36, body); slope(j + wide / 2 + .01, w.j + B, -.36, body); }
    if (two) { const j0 = j + wide / 2 + .18, j1 = w.j + B; stairs.push({ w, j: (j0 + j1) / 2, wide: j1 - j0 }); for (let n = 0; n < 22; n++) { const x = 1 + n * .345, h = n * RISE / 22, y = h + RISE / 22; K.across(j0, j1, at(x), h, y, '#a3a09a', { shade: () => .68 }); K.flat(Math.min(at(x), at(x + .345)), Math.max(at(x), at(x + .345)), j0, j1, y, '#b9b6af', { step: 4, shade: () => .92 }); K.flat(Math.min(at(x), at(x + .04)), Math.max(at(x), at(x + .04)), j0, j1, y + .004, '#d6b23a', { step: 4 }); } }
  });

  // ── 地板、天花板、牆 ──
  const near = (x, k, r) => 1 - k * Math.exp(-Math.max(0, x) / r), floorShade = (s, j) => near(Math.min(j - J0, J1 - j), .34, .55) * near(Math.min(s - S0, S1 - s), .3, .6);
  K.flat(S0, S1, J0, J1, F, floorC, { set: 'floor', holes, shade: floorShade, step: 1.2 });
  for (const j of tiny ? [edge ? jc - .4 : jc - 2.9] : [jc - 5.3, jc + 5.3]) K.flat(S0 + 1, S1 - 1, j - .15, j + .15, F + .004, '#d8b45a', { set: 'solid', step: 3, shade: () => .92 }); // 導盲磚
  for (const o of holes) for (const [q, k] of [[[[o[0], o[2]], [o[1], o[2]]], .72], [[[o[0], o[3]], [o[1], o[3]]], .72], [[[o[0], o[2]], [o[0], o[3]]], .62], [[[o[1], o[2]], [o[1], o[3]]], .62]]) K.quad([[...q[0], lid || 3.2], [...q[1], lid || 3.2], [...q[1], F], [...q[0], F]], '#cfd3d3', [k * .7, k * .7, k, k]);
  const beam = (s, j) => .93 - .12 * Math.exp(-Math.min(j - J0, J1 - j) / .8);
  K.flat(S0, S1, J0, J1, C, L9.system === 'trtc' && palette.ceil || L9.ceiling, { set: 'ceiling', shade: beam, step: 1.2, tile: 1.2, holes: shafts });
  const rows = [F, F + .12, F + .9, F + 1.6, F + 2.55, F + 2.72, C - .25, C], wallShade = (s, h) => (h <= F + .01 ? .62 : h >= C - .01 ? .8 : h < F + .5 ? .86 : 1) * near(Math.min(s - S0, S1 - s), .22, .5);
  for (const j of [J0, J1]) { const e = j === J0 ? .9 : -.9; K.flat(S0, S1, Math.min(j, j + e), Math.max(j, j + e), F + .003, '#7f8385', { set: 'floor', step: 3, shade: floorShade });
    K.along(S0, S1, j, F, C, wallC, { set: 'wall', rows, shade: wallShade, tile: 1.5 });
    const n = j === J0 ? 1 : -1; K.along(S0, S1, j + n * .012, F + .14, F + .62, L9.dado, { set: 'wall', shade: (s, h) => h < F + .2 ? .72 : .95, tile: 1.5 }); K.box(S0, S1, Math.min(j, j + n * .03), Math.max(j, j + n * .03), F, F + .14, L9.foot); K.box(S0, S1, Math.min(j, j + n * .025), Math.max(j, j + n * .025), F + 2.56, F + 2.74, info.color);
  }
  // 燈帶：沿月台方向兩道長的，柱子外側各一道，地上帶一點反光
  const lamps = tiny ? [jc - 2.7, edge ? jc + .6 : jc + 2.7] : [jc - 5.9, jc - 3.05, jc + 3.05, jc + 5.9];
  // 樓梯井上方沒有天花板，燈碰到井口就截斷，不然走樓梯會從燈箱裡穿過去
  const lit9 = (s, e, j) => shafts.reduce((L, o) => j + .19 < o[2] || j - .19 > o[3] ? L : L.flatMap(([a, b]) => [[a, Math.min(b, o[0] - .06)], [Math.max(a, o[1] + .06), b]].filter(q => q[1] - q[0] > .5)), [[s, e]]);
  for (const j of lamps) for (let s9 = S0 + 1.5; s9 < S1 - 2; s9 += 5.2) for (const [s, e] of lit9(s9, Math.min(s9 + 4.6, S1 - 1), j)) { K.box(s, e, j - .19, j + .19, C - .05, C + .02, '#7b8285'); K.flat(s + .05, e - .05, j - .15, j + .15, C - .055, '#ffffff', { set: 'lamp', step: 5 }); if (!holes.some(o => e > o[0] && s < o[1] && j > o[2] - .4 && j < o[3] + .4)) K.quad([[s - .3, j - .75, F + .006], [e + .3, j - .75, F + .006], [e + .3, j + .75, F + .006], [s - .3, j + .75, F + .006]], '#ffffff', 1, 'sheen'); }

  if (L9.dots) for (const j of [jc - 7.3, jc - 1.5, jc + 1.5, jc + 7.3]) if (j > J0 + .3 && j < J1 - .3) for (let s = S0 + 1.2; s < S1 - 1; s += 2.4) if (!shafts.some(o => s > o[0] - .3 && s < o[1] + .3 && j > o[2] - .3 && j < o[3] + .3)) K.flat(s - .11, s + .11, j - .11, j + .11, C - .012, '#ffffff', { set: 'lamp', step: 5 });

  // ── 柱子 ──
  const pillars = [];
  if (!tiny) for (const j of [jc - 4.35, jc + 4.35]) for (let s = Math.ceil((S0 + 4) / 8.4) * 8.4; s < S1 - 3; s += 8.4) {
    if (gate.some(g => Math.abs(g - s) < 2.4)) continue; const r = .42; pillars.push([s, j]); solid(s - r, s + r, j - r, j + r, 3);
    K.box(s - r, s + r, j - r, j + r, F, C, L9.pillar, 'solid', .7); K.box(s - r - .02, s + r + .02, j - r - .02, j + r + .02, F, F + .22, '#60686c'); K.box(s - r - .015, s + r + .015, j - r - .015, j + r + .015, F + 2.56, F + 2.74, info.color);
  }

  // ── 平面看板與指標：n 是正面朝哪邊（'j+'：朝 j 增加的方向） ──
  const extra = new T.Group(), mats = [], basic = o => { const m = new T.MeshBasicMaterial({ side: T.DoubleSide, ...o }); mats.push(m); return m; };
  const sheet = (tex, s, j, h, w, t, n, o = {}) => {
    const k = n[1] === '+' ? 1 : -1, u = n[0] === 'j' ? [side * k, 0] : [0, -side * k], at = (a, b) => W(s + u[0] * a, j + u[1] * a, h + b, new T.Vector3()).sub(K.zero), G = new T.BufferGeometry(), p = [[-w / 2, -t / 2], [w / 2, -t / 2], [w / 2, t / 2], [-w / 2, t / 2]].flatMap(q => at(...q).toArray());
    G.setAttribute('position', new T.Float32BufferAttribute(p, 3)); G.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); G.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new T.Mesh(G, tex.isMaterial ? tex : basic({ map: tex, toneMapped: false, side: T.FrontSide, ...o })); m.name = 'concourse sheet'; extra.add(m); return m;
  };
  // 正面要朝著看的人：FrontSide 的方向靠 sheet 的 u 決定，背面另外封一片深色
  const boardJ = (s, j, h, w, t, n, frame = .06, deep = .12) => { const k = n[1] === '+' ? 1 : -1; K.box(s - w / 2 - frame, s + w / 2 + frame, Math.min(j, j + k * deep), Math.max(j, j + k * deep), h - t / 2 - frame, h + t / 2 + frame, DARK); return j + k * (deep + .004); };
  const boardS = (s, j, h, w, t, deep = .09, hex = L9.rim || L9.sign) => K.box(s - deep / 2, s + deep / 2, j - w / 2 - .02, j + w / 2 + .02, h - t / 2 - .02, h + t / 2 + .02, hex);
  const hang = (s, j, w, top, set) => { for (const d of [-.38, .38]) K.box(s - .02, s + .02, j + d * w - .02, j + d * w + .02, top, C, '#8b9296'); };

  // 廣告燈箱：牆上橫式、柱面直式、電子看板
  const slot = (kind, s, j, h, w, t, n) => { const id = `${info.code || info.name}-${{ wide: 'W', tall: 'P', pillar: 'C', screen: 'D' }[kind]}${String(slots.filter(x => x.kind === kind).length + 1).padStart(2, '0')}`; const o = { id, kind, w, h: t }; slots.push(o); o.mesh = sheet(ads.face(o), s, j, h, w, t, n); return o; };
  const behind = (s, w, j) => below && wells.some(q => Math.abs(q.j - j) < 3 && Math.abs(s - (q.s + q.dir * q.run / 2)) < q.run / 2 + w / 2 + .3), clearOf = (s, w) => !gate.some(g => Math.abs(g - s) < w / 2 + 1.4);
  for (const [j, n] of [[J0, 'j+'], [J1, 'j-']]) {
    let k = 0; for (let s = Math.max(S0 + 3.6, gate[0] - 8); s < Math.min(S1 - 3.6, gate[1] + 8); s += 5.6, k++) {
      if (s < gate[0] + 1 || s > gate[1] - 1 || !clearOf(s, 3.2) || behind(s, 3.4, j)) continue;
      if (k % 4 === 3) { const y = boardJ(s, j, F + 1.5, 2.4, 1.6, n, .05, .06); sheet(plan(), s, y, F + 1.5, 2.4, 1.6, n); continue; }
      if (k % 4 === 1) for (const d of [-.95, .95]) slot('tall', s + d, boardJ(s + d, j, F + 1.52, 1.2, 1.8, n), F + 1.52, 1.2, 1.8, n);
      else slot('wide', s, boardJ(s, j, F + 1.55, 3.4, 1.7, n), F + 1.55, 3.4, 1.7, n);
    }
  }
  pillars.forEach(([s, j], i) => { if (i % 2 || s < gate[0] || s > gate[1]) return; const n = j < jc ? 'j+' : 'j-', y = j + (j < jc ? 1 : -1) * .46; K.box(s - .37, s + .37, Math.min(j, y), Math.max(j, y), F + .72, F + 2.18, DARK); slot('pillar', s, y + (j < jc ? .004 : -.004), F + 1.45, .68, 1.36, n); });

  if (below) for (const w of wells) { const m = Math.min(1.2, w.half * 2 - .2); slot('tall', w.s + w.dir * .03, w.j, F + 1.5, m, m * 1.5, w.dir > 0 ? 's-' : 's+'); } // 樓梯背面
  // 路線圖：官方資料的站序，標出現在這一站
  function plan() {
    return plan.map9 ||= picture(T, lite ? 768 : 1152, lite ? 512 : 768, (x, w, h) => {
      x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, w, h); x.fillStyle = info.color; x.fillRect(0, 0, w, h * .15); label(x, `${info.system || ''} ${info.line || ''}`.trim(), w * .04, h * .078, h * .072, ink(info.color), { most: w * .9 });
      const L = info.stations || [], per = L.length > 26 ? Math.ceil(L.length / 2) : L.length, two = L.length > 26; x.lineWidth = h * .02; x.strokeStyle = info.color;
      L.forEach((q, i) => { const r = two && i >= per ? 1 : 0, X = w * (.05 + .9 * (i - r * per + .5) / per), Y = h * (two ? .33 + r * .42 : .42); if (i % per) { x.beginPath(); x.moveTo(X, Y); x.lineTo(X - w * .9 / per, Y); x.stroke(); } });
      L.forEach((q, i) => { const r = two && i >= per ? 1 : 0, X = w * (.05 + .9 * (i - r * per + .5) / per), Y = h * (two ? .33 + r * .42 : .42), me = q.code === info.code && q.name === info.name; x.beginPath(); x.arc(X, Y, h * (me ? .024 : .014), 0, 7); x.fillStyle = me ? '#d62f2f' : '#fff'; x.fill(); x.lineWidth = h * .006; x.strokeStyle = me ? '#d62f2f' : info.color; x.stroke(); x.lineWidth = h * .02; x.strokeStyle = info.color; const n = q.name.replace(/站$/, ''), px = Math.min(h * .032, w * .9 / per * .72, h * .3 / n.length); font(x, px, me ? 800 : 500); x.fillStyle = me ? '#d62f2f' : '#222b33'; x.textAlign = 'center'; x.textBaseline = 'middle'; [...n].forEach((c, k) => x.fillText(c, X, Y + h * .055 + k * px * 1.12)); });
    });
  }

  // ── 吊掛指標 ──
  const NAVY = L9.sign, FG = ink(NAVY), FG2 = FG === '#fff' ? '#dfe6ee' : '#4a545c', sign = (draw, w, t) => picture(T, Math.round(w * (lite ? 150 : 220)), Math.round(t * (lite ? 150 : 220)), (x, a, b) => { x.fillStyle = NAVY; x.fillRect(0, 0, a, b); draw(x, a, b); });
  const badge = (x, X, Y, r) => { if (info.rail) return X - r * .9; pill(x, X, Y - r, r * 2, r * 2, r * .3, info.color); const t = ink(info.color), m = /^([A-Z]*)(\d.*)$/.exec(info.code || ''); if (m && m[1]) { label(x, m[1], X + r, Y - r * .42, r * .82, t, { align: 'center', most: r * 1.6 }); label(x, m[2], X + r, Y + r * .42, r * .95, t, { align: 'center', most: r * 1.6 }); } else label(x, info.code || '', X + r, Y, r * .9, t, { align: 'center', most: r * 1.7 }); return X + r * 2; };
  const toPlatform = sign((x, w, h) => { arrow(x, h * .55, h * .5, h * .26, below ? 0 : 180, FG); let X = badge(x, h * 1.05, h * .5, h * .3) + h * .28; const e = label(x, '月台', X, h * .36, h * .32, FG); label(x, 'Platform', X, h * .71, h * .19, FG, { w: 600 }); X = Math.max(e, X + h * .85) + h * .35; const go = info.to ? [info.to] : [info.a, info.b], t = go.map(q => q?.name).filter(Boolean).join('・'); label(x, '往 ' + t, X, h * .36, h * .27, FG, { most: w - X - h * .25 }); const te = go.map(q => q?.en).filter(Boolean).join(' / '); if (te) label(x, 'To ' + te, X, h * .71, h * .18, FG2, { w: 600, most: w - X - h * .25 }); }, 3.8, .56);
  const toExit = deg => sign((x, w, h) => { const [bg, fg] = L9.exit; if (bg !== NAVY) pill(x, h * .12, h * .12, w - h * .24, h * .76, h * .06, bg); arrow(x, h * .62, h * .5, h * .25, deg, fg); label(x, '出口', h * 1.15, h * .4, h * .42, fg); label(x, 'Exit', h * 1.15 + h * 1.02, h * .43, h * .34, fg, { w: 600 }); }, 2.4, .56);
  const hereW = clamp((info.rail ? .2 : .62) + Math.max(info.name.length * .235, (info.en || '').length * .066), 1.3, 2.8), here = sign((x, w, h) => { const X = badge(x, h * .2, h * .5, h * .3) + h * .28; label(x, info.name, X, h * .37, h * .4, FG, { most: w - X - h * .2 }); label(x, info.en || '', X, h * .75, h * .2, FG2, { w: 600, most: w - X - h * .2 }); }, hereW, .56);
  const both = (s, j, h, w, t, a, b) => { boardS(s, j, h, w, t); hang(s, j, w, h + t / 2 + .02); sheet(a, s + .05, j, h, w - .02, t - .02, 's+'); sheet(b, s - .05, j, h, w - .02, t - .02, 's-'); };
  const outA = toExit(0), H = F + 2.62;
  for (const w of wells) { const s = w.s + w.dir * (below ? w.run + 1.4 : 10.9); both(s, w.j, H, 3.8, .56, toPlatform, toPlatform); }
  for (const [g, d] of [[gate[0], -1], [gate[1], 1]]) if (d < 0 ? left : right) { const s = g - d * 2.6; for (const j of tiny ? [jc - 2.6] : [jc - 5.7, jc + 5.7]) both(s, j, H, 2.4, .56, outA, outA); both(s, tiny ? jc + 1 : jc, H, hereW, .56, here, here); }

  for (const w of wells) if (lid) { const s = w.s - w.dir * .5, h = lid - .55, m = Math.min(1.2, w.r * 4.4 - .3); boardS(s, w.j, h, 2.4, .5); for (const d of [-.9, .9]) K.box(s - .02, s + .02, w.j + d - .02, w.j + d + .02, h + .27, lid, '#8b9296'); sheet(outA, s + .05, w.j, h, 2.38, .48, 's+'); sheet(outA, s - .05, w.j, h, 2.38, .48, 's-'); const z = w.s + w.dir * 10.29; K.box(...[z, z + w.dir * .05].sort((a, b) => a - b), w.j - m / 2 - .05, w.j + m / 2 + .05, 1.5 - m * .75 - .05, 1.5 + m * .75 + .05, DARK); slot('tall', z + w.dir * .056, w.j, 1.5, m, m * 1.5, w.dir > 0 ? 's+' : 's-'); }

  // ── 手扶梯口的玻璃欄杆 ──
  if (!below) wells.forEach((w, i) => { const o = holes[i], foot = w.dir > 0 ? o[0] : o[1]; const rail = (a, b, j0, j1) => { K.box(a, b, j0, j1, F + 1.06, F + 1.12, STEEL); K.box(a, b, j0, j1, F, F + .1, '#7d868a'); };
    for (const j of [o[2] - .06, o[3] + .06]) { rail(o[0], o[1], j - .03, j + .03); K.along(o[0], o[1], j, F + .1, F + 1.06, '#cfe6ea', { set: 'glass' }); solid(o[0], o[1], j - .05, j + .05, 1.1); }
    rail(foot - .04, foot + .04, o[2] - .06, o[3] + .06); K.across(o[2], o[3], foot, F + .1, F + 1.06, '#cfe6ea', { set: 'glass' }); block.push(o);
    for (const l of lanes) if (l.w === w) K.box(...[w.s + w.dir * 8.95, w.s + w.dir * 9.75].sort((a, b) => a - b), l.j - l.wide / 2, l.j + l.wide / 2, F, F + .012, '#8e979b'); }); // 梳齒板

  // ── 閘門：一排通道，靠牆一側是詢問處 ──
  const passes = [], ways = []; let ask9;
  for (const [g, d] of [[gate[0], -1], [gate[1], 1]]) if (d < 0 ? left : right) {
    const booth = [J1 - (tiny ? 2.6 : 3.3), J1], n = lid ? clamp(Math.floor((HW * 2 - 3.9) / .92), 4, 9) : tiny ? 4 : Math.floor((booth[0] - .5 - J0 - 1.15) / .92), from = tiny ? booth[0] - .8 - n * .92 : J0 + 1.15, a0 = g - 1, a1 = g + 1;
    for (let i = 0; i <= n; i++) {
      const j = from + i * .92 + (i === n ? .3 : 0), wide = i === n; K.box(a0, a1, j - .14, j + .14, F, F + .96, L9.gate, 'solid', .6); K.box(a0 + .04, a1 - .04, j - .125, j + .125, F + .96, F + 1.0, L9.cap); K.box(a0 - .012, a1 + .012, j - .1, j + .1, F + (L9.tag ? .5 : .3), F + .8, L9.face); if (L9.tag) K.box(a0 - .012, a1 + .012, j - .1, j + .1, F + .16, F + .46, L9.tag);
      for (const s of [a0 + .34, a1 - .34]) K.flat(s - .1, s + .1, j - .09, j + .09, F + 1.004, '#3aa0e6', { set: 'lamp', step: 3 });
      solid(a0, a1, j - .14, j + .14, 1.05); if (i === n) break;
      const q = j + (i === n - 1 ? .61 : .46), gap = i === n - 1 ? .46 : .31; ways.push({ g, d, j: q, gap, out: i % 3 !== 2, open: 0 });
      for (const [s, f] of [[a0 - .016, 's-'], [a1 + .016, 's+']]) passes.push([s, j, f, (f === 's-') === (d > 0) ? i % 3 !== 2 : i % 3 === 2]); // 出站的多、進站的少
    }
    K.box(g - .03, g + .03, J0, from - .14, F, F + 1.06, '#c6cbcd', 'glass'); K.box(g - .03, g + .03, J0, from - .14, F + 1.06, F + 1.12, STEEL); block.push([g - 1, g + 1, J0, J1]);
    // 詢問處
    const b0 = g - 1.9, b1 = g + 1.9; solid(b0, b1, booth[0], booth[1], 2.6); K.box(b0, b1, booth[0], booth[1], F, F + 1.02, L9.desk, 'solid', .7); K.box(b0 - .03, b1 + .03, booth[0] - .1, booth[1], F + 1.02, F + 1.07, '#8d969a'); K.box(b0, b1, booth[0], booth[1], F + 2.35, C, '#eceeed'); K.box(b0 - .01, b1 + .01, booth[0] - .01, booth[1], F + 2.35, F + 2.5, info.color);
    K.along(b0, b1, booth[0] + .02, F + 1.07, F + 2.35, '#cfe6ea', { set: 'glass' }); for (const s of [b0, b1]) K.across(booth[0], booth[1], s, F + 1.07, F + 2.35, '#cfe6ea', { set: 'glass' }); for (const s of [b0, g, b1]) K.box(s - .03, s + .03, booth[0], booth[0] + .06, F + 1.07, F + 2.35, STEEL);
    K.along(b0 + .1, b1 - .1, booth[1] - .06, F + 1.07, F + 2.35, '#b8bfc1', { shade: () => .95 }); K.box(b0 + .5, b0 + 1.3, booth[0] + .5, booth[0] + .56, F + 1.1, F + 1.6, DARK); K.box(b1 - 1.5, b1 - .5, booth[1] - .5, booth[1] - .1, F + 1.02, F + 1.9, '#9aa3a6');
    const ask = ask9 ||= picture(T, 640, 110, (x, w, h) => { x.fillStyle = NAVY; x.fillRect(0, 0, w, h); pill(x, 20, 20, 70, 70, 35, FG); label(x, 'i', 55, 57, 58, NAVY, { align: 'center', w: 800 }); const e = label(x, '詢問處', 112, 56, 54, FG); label(x, 'Information', e + 24, 58, 40, FG2, { w: 600 }); });
    sheet(ask, g, booth[0] - .016, F + 2.76, 2.6, .44, 'j-');
    // 付費區外：售票機、往出口的樓梯
    const o0 = Math.min(g, g + d * 12.5), o1 = Math.max(g, g + d * 12.5), m0 = g + d * (tiny ? 4.4 : 5.2);
    for (let i = 0; i < (tiny ? 3 : 5); i++) { const s = m0 + d * (i - 1) * 1.12; K.box(s - .5, s + .5, J0, J0 + .62, F, F + 2.05, i < 3 ? '#dfe3e4' : '#c7ccce', 'solid', .7); sheet(machine(i < 3 ? 0 : 1), s, J0 + .626, F + 1.03, .96, 2, 'j+'); }
    K.box(m0 - d * 2.2 - .02, m0 - d * 2.2 + .02, J0, J0 + .3, F + 2.1, F + 2.5, NAVY);
    const e0 = jc - (tiny ? 1.9 : 3.1), e1 = jc + (tiny ? 1.9 : 3.1), z = d > 0 ? S1 : S0; K.across(J0, e0, z, F, C, wallC, { set: 'wall', rows, shade: (_, h) => h < F + .1 ? .6 : .92, tile: 1.5 }); K.across(e1, J1, z, F, C, wallC, { set: 'wall', rows, shade: (_, h) => h < F + .1 ? .6 : .92, tile: 1.5 }); K.across(e0, e1, z, F + 2.6, C, wallC, { set: 'wall', shade: () => .9, tile: 1.5 });
    if (below) { // 高架站的出口：走出去是往地面的樓梯，盡頭是天光
      const lip = z + d * 2.6, far = z + d * 8, ends = (a, b) => [a, b].sort((p, q) => p - q); K.flat(...ends(z, lip), e0, e1, F, floorC, { set: 'floor', shade: () => .92 }); for (let i = 0; i < 16; i++) { const s = lip + d * i * .31, y = F - (i + 1) * .165; K.flat(...ends(s, s + d * .31), e0, e1, y, '#c3c6c4', { step: 4, shade: () => .95 }); K.across(e0, e1, s, y, y + .165, '#c3c6c4', { shade: () => .75 }); K.flat(...ends(s, s + d * .04), e0, e1, y + .169, '#d6b23a', { step: 4 }); }
      for (const j of [e0, e1]) { K.along(...ends(z, far), j, F - 2.7, F + 2.6, wallC, { set: 'wall', tile: 1.5, shade: (s, h) => h < F ? .7 : .97 }); const r = j + (j < jc ? .09 : -.09); K.quad([[lip, r, F + .92], [far, r, F + .92 - 2.9], [far, r, F + .98 - 2.9], [lip, r, F + .98]], STEEL); } for (const r of [jc - .04, jc + .04]) K.quad([[lip, r, F + .92], [far, r, F + .92 - 2.9], [far, r, F + .98 - 2.9], [lip, r, F + .98]], STEEL);
      K.flat(...ends(z, far), e0, e1, F + 2.6, '#c9cecf', { step: 3, shade: s => Math.abs(s - z) < 1 ? .72 : .98 }); K.across(e0, e1, far, F - 2.7, F + 2.6, '#ffffff', { set: 'sky' });
    } else { for (let i = 0; i < 22; i++) { const s = z + d * i * .31, h = F + i * .165, t = .62 + i * .02; K.across(e0, e1, s, h, h + .165, '#c3c6c4', { shade: () => t * .82 }); K.flat(Math.min(s, s + d * .31), Math.max(s, s + d * .31), e0, e1, h + .165, '#d3d6d4', { shade: () => t, step: 4 }); }
    for (const j of [e0, e1]) { const q = [[z, j, F], [z + d * 6.9, j, F + 3.63], [z + d * 6.9, j, F + 6.2], [z, j, F + 2.6]]; K.quad(q, wallC, [.6, .95, 1, .75], 'wall', q.map(p => [p[0] / 1.5, p[2] / 1.5])); K.quad([[z, j + (j < jc ? .08 : -.08), F + .92], [z + d * 6.9, j + (j < jc ? .08 : -.08), F + 4.55], [z + d * 6.9, j + (j < jc ? .08 : -.08), F + 4.61], [z, j + (j < jc ? .08 : -.08), F + .98]], STEEL); }
    K.quad([[z, e0, F + 2.6], [z, e1, F + 2.6], [z + d * 6.9, e1, F + 6.2], [z + d * 6.9, e0, F + 6.2]], '#c9cecf', [.6, .6, 1, 1]); K.quad([[z + d * 6.9, e0, F + 3.6], [z + d * 6.9, e1, F + 3.6], [z + d * 6.9, e1, F + 6.2], [z + d * 6.9, e0, F + 6.2]], '#ffffff', 1, 'sky'); }
    K.box(...[z, z - d * .06].sort((a, b) => a - b), jc - 1.5, jc + 1.5, F + 2.66, F + 3.16, NAVY); sheet(outA, z - d * .068, jc, F + 2.91, 2.4, .5, d > 0 ? 's-' : 's+');
  } else K.across(J0, J1, g, F, C, wallC, { set: 'wall', rows, shade: (_, h) => h < F + .1 ? .6 : .94, tile: 1.5 });
  // 閘門正面的箭頭與禁止號誌
  const pass = [0, 1].map(k => basic({ map: picture(T, 96, 192, (x, w, h) => { x.fillStyle = '#10191f'; x.fillRect(0, 0, w, h); if (k) arrow(x, w / 2, h * .42, w * .27, 0, '#46e07a'); else { x.fillStyle = '#f04438'; x.beginPath(); x.arc(w / 2, h * .42, w * .29, 0, 7); x.fill(); x.fillStyle = '#fff'; x.fillRect(w * .28, h * .38, w * .44, h * .08); } }), toneMapped: false, side: T.FrontSide }));
  for (const [s, j, f, ok] of passes) sheet(pass[+ok], s, j, F + (L9.tag ? .65 : .56), L9.tag ? .15 : .2, L9.tag ? .3 : .4, f);
  function machine(k) { return (machine.map9 ||= [])[k] ||= basic({ side: T.FrontSide, map: picture(T, 256, 533, (x, w, h) => { x.fillStyle = '#e3e6e7'; x.fillRect(0, 0, w, h); x.fillStyle = k ? '#2c6fb3' : info.color; x.fillRect(0, 0, w, h * .13); label(x, info.rail ? '自動售票機' : k ? '加值機' : '售票加值機', w / 2, h * .05, 34, k ? '#fff' : ink(info.color), { align: 'center', most: w * .9 }); label(x, k && !info.rail ? 'Add Value' : 'Tickets', w / 2, h * .1, 20, k ? '#fff' : ink(info.color), { align: 'center', w: 600 }); const g = x.createLinearGradient(0, h * .2, 0, h * .42); g.addColorStop(0, '#2e6f9e'); g.addColorStop(1, '#173e5c'); x.fillStyle = '#1b232a'; x.fillRect(w * .1, h * .17, w * .8, h * .27); x.fillStyle = g; x.fillRect(w * .13, h * .185, w * .74, h * .24); for (let i = 0; i < 6; i++) pill(x, w * (.17 + i % 3 * .235), h * (.215 + (i > 2 ? .1 : 0)), w * .2, h * .075, 6, i ? '#f3f6f8' : '#ffd24a'); x.fillStyle = '#1b232a'; x.fillRect(w * .12, h * .5, w * .3, h * .035); x.fillRect(w * .58, h * .5, w * .3, h * .06); pill(x, w * .14, h * .58, w * .24, h * .06, 8, '#4aa3df'); x.fillStyle = '#2a333a'; x.fillRect(w * .25, h * .7, w * .5, h * .09); x.fillStyle = '#c4cacc'; x.fillRect(0, h * .86, w, h * .14); }) }); }

  // ── 付費區中段：長椅、立式電子看板、垃圾桶 ──
  const mid = [left ? left.s : S0 + 1, right ? right.s : S1 - 1], bench = (s, j, way) => { for (let i = 0; i < 4; i++) { const x = s + (i - 1.5) * .6; K.box(x - .27, x + .27, j - .22, j + .22, F + .42, F + .46, STEEL); K.box(x - .27, x + .27, j + way * .21 - .015, j + way * .21 + .015, F + .5, F + .9, STEEL); seats.push({ s: x, j, y: .46, w: .5, way, front: j - way * .8 }); } K.box(s - 1.2, s + 1.2, j - .04, j + .04, F + .34, F + .42, '#7c868a'); for (const d of [-.9, .9]) K.box(s + d - .04, s + d + .04, j - .04, j + .04, F, F + .36, '#7c868a'); solid(s - 1.25, s + 1.25, j - .3, j + .3, .95); };
  const span = mid[1] - mid[0]; if (span > 12) { const c = (mid[0] + mid[1]) / 2, off = Math.min(9, span / 2 - 4.4); for (const s of [c - off, c + off]) { bench(s, jc + .32, -1); bench(s, jc - .32, 1); } const y = c; K.box(y - .1, y + .1, jc - .58, jc + .58, F, F + 2.3, DARK, 'solid', .7); solid(y - .12, y + .12, jc - .6, jc + .6, 2.3); for (const [s, n] of [[y - .106, 's-'], [y + .106, 's+']]) slot('screen', s, jc, F + 1.3, 1.02, 1.82, n); }
  for (const [g, d, on] of [[gate[0], -1, left], [gate[1], 1, right]]) if (on) bench(g - d * 4.4, J0 + .34, -1); // 閘門內側靠牆的一張
  for (const w of wells) { const s = w.s + w.dir * (below ? w.run + 3 : 12.4), j = below ? w.j - (w.half + .7) : w.j - side * (2.5 * w.r + .8); K.box(s - .24, s + .24, j - .2, j + .2, F, F + .86, '#4b555b', 'solid', .7); K.box(s - .24, s + .24, j - .2, j + .2, F + .86, F + .9, '#e8a11c'); solid(s - .24, s + .24, j - .2, j + .2, .9); }

  // ── 會動的手扶梯踏階：蓋在月台模型原本不動的踏階上 ──
  const N = Math.max(1, ...lanes.map(l => l.n)), steps = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0x3c4449 }), lanes.length * N), lips = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color: 0xe0b02a }), lanes.length * N); steps.name = lips.name = 'concourse steps'; steps.frustumCulled = lips.frustumCulled = false;
  const m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), a = new T.Vector3(), b = new T.Vector3(), size = new T.Vector3();
  const base = lanes.map(l => { W(l.w.s, l.j, 0, a).sub(K.zero); W(l.w.s + l.w.dir, l.j, 0, b).sub(K.zero).sub(a); q.setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(b.x, 0, b.z).normalize()); return { at: a.clone(), d: b.clone(), q: q.clone() }; });
  function roll(t) { lanes.forEach((l, i) => { const B = base[i], f = (l.flow * t * PACE / .345 % 1 + 1) % 1, x1 = l.x0 + (l.n - .1) * .345; for (let k = 0; k < N; k++) { const x = l.x0 + (Math.min(k, l.n) + f - .5) * .345, h = below ? Math.min(-.012, l.y0 + (x - l.x0) / .345 * l.dy) : l.y0 + (x - l.x0) / .345 * l.dy, e = clamp(Math.min(x - l.x0 + .1, x1 - x) / .3, .02, 1); a.copy(B.at).addScaledVector(B.d, x); a.y += h - .12 * e; m.compose(a, B.q, size.set(.345, .24 * e, l.wide)); steps.setMatrixAt(i * N + k, m); a.addScaledVector(B.d, -.165 * Math.sign(l.dy)); a.y += .12 * e + .003; m.compose(a, B.q, size.set(.03, .008, l.wide - .02)); lips.setMatrixAt(i * N + k, m); } }); steps.instanceMatrix.needsUpdate = lips.instanceMatrix.needsUpdate = true; }

  // 閘門的門片：有人要過就往兩邊收
  const flaps = new T.InstancedMesh(wingGeometry(T, L9.wing.shape), new T.MeshBasicMaterial({ color: L9.wing.color, side: T.DoubleSide }), Math.max(1, ways.length * 2)); flaps.name = 'concourse flaps'; flaps.frustumCulled = false; const dz = new T.Vector3(0, 0, 1);
  const seatOf = ways.map(w => [-1, 1].map(k => { W(w.g, w.j + k * w.gap, F + .64, a).sub(K.zero); W(w.g, w.j, F + .64, b).sub(K.zero).sub(a); return { at: a.clone(), q: new T.Quaternion().setFromUnitVectors(dz, new T.Vector3(b.x, 0, b.z).normalize()) }; }));
  const swing = () => { ways.forEach((w, i) => seatOf[i].forEach((p, n) => { m.compose(p.at, p.q, size.set(1, .56, (w.gap - .02) * (1 - .9 * w.open))); flaps.setMatrixAt(i * 2 + n, m); })); flaps.instanceMatrix.needsUpdate = true; };

  // ── 材質 ──
  const tile = picture(T, 512, 512, (x, w) => { const Q = L9.cell; let n = 11; const r = () => (n = n * 16807 % 2147483647) / 2147483647; for (let i = 0; i < Q; i++) for (let k = 0; k < Q; k++) { const g = 236 + Math.round(r() * 16); x.fillStyle = `rgb(${g},${g},${g - 2})`; x.fillRect(i * w / Q, k * w / Q, w / Q, w / Q); } for (let i = 0; i < 5200; i++) { const g = r() > .5 ? 255 : 150; x.fillStyle = `rgba(${g},${g},${g},${.05 + r() * L9.speck})`; x.fillRect(r() * w, r() * w, L9.speck > .3 ? 3 : 1.6, L9.speck > .3 ? 3 : 1.6); } x.fillStyle = 'rgba(96,100,100,.55)'; for (let i = 0; i < Q; i++) { x.fillRect(i * w / Q - 1, 0, 2, w); x.fillRect(0, i * w / Q - 1, w, 2); } }, true);
  const panel = picture(T, 256, 256, (x, w) => { const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#f3f4f4'); g.addColorStop(1, '#fdfdfd'); x.fillStyle = g; x.fillRect(0, 0, w, w); x.fillStyle = 'rgba(70,78,82,.42)'; x.fillRect(0, 0, 2.5, w); x.fillRect(0, w * .5, w, 1.4); }, true);
  const slats = picture(T, 128, 128, (x, w) => { x.fillStyle = '#f2f3f3'; x.fillRect(0, 0, w, w); CEIL[L9.ceil](x, w); }, true);
  const gloss = picture(T, 128, 64, (x, w, h) => { const d = x.createImageData(w, h); for (let i = 0; i < w * h; i++) { const u = Math.abs((i % w) / w - .5) * 2, k = Math.abs(Math.floor(i / w) / h - .5) * 2, g = Math.exp(-k * k * 7) * (1 - u ** 6); d.data.set([255, 255, 255, g * 255], i * 4); } x.putImageData(d, 0, 0); });
  const M = { solid: basic({ vertexColors: true }), floor: basic({ vertexColors: true, map: tile }), wall: basic({ vertexColors: true, map: panel }), ceiling: basic({ vertexColors: true, map: slats }), lamp: basic({ vertexColors: true, toneMapped: false }), sky: basic({ color: 0xf4f9ff, toneMapped: false }), glass: basic({ color: 0xbfd9df, transparent: true, opacity: .2, depthWrite: false }), sheen: basic({ map: gloss, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }) };
  const group = K.build(M, '站廳'); group.add(extra, steps, lips, flaps); roll(0); swing(); scene.add(group);
  // 高架橋面會擋在樓梯口底下：站廳最先畫，再用看不見的一片把開口封住，後面才畫的橋面就蓋不上去
  if (below || lid) { // 地下站往上走的也一樣，只是封在天花板那個高度
    const G = new T.BufferGeometry(), P = [], I = []; // 月台中間會微微拱起，半公尺一段照著月台高度走，不然地磚會從中段透出來
    for (const o of lid ? holes : shafts) for (let i = 0, n = Math.ceil((o[1] - o[0]) / .5), k = P.length / 3; i <= n; i++) { for (const j of [o[2], o[3]]) P.push(...W(o[0] + (o[1] - o[0]) * i / n, j, lid ? lid - .012 : root ? -.014 : .015, a).sub(K.zero).toArray()); if (i) I.push(...[-2, -1, 1, -2, 1, 0].map(q => k + i * 2 + q)); }
    G.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G.setIndex(I);
    const hole = new T.Mesh(G, new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false })); hole.name = 'concourse shaft'; hole.renderOrder = -2; mats.push(hole.material); group.add(hole);
    group.traverse(o => { if (o.isMesh && o !== hole && !o.material.transparent) o.renderOrder = -3; }); group.shaft = hole;
  }

  // ── 走得到的地方 ──
  const lo = J0 + .35, reach = Math.max(-gate[0], gate[1]) + .5, ns = Math.ceil(reach * 2 / CELL), nj = Math.ceil((J1 - J0) / CELL), no = new Uint8Array(ns * nj), peak = [new Uint8Array(ns * nj).fill(255), new Uint8Array(ns * nj)];
  const cells = (o, pad, f) => { for (let x = Math.max(0, Math.floor((o[0] - pad + reach) / CELL)); x <= Math.min(ns - 1, Math.floor((o[1] + pad + reach) / CELL)); x++) for (let y = Math.max(0, Math.floor((o[2] - pad - J0) / CELL)); y <= Math.min(nj - 1, Math.floor((o[3] + pad - J0) / CELL)); y++) f(x * nj + y); };
  for (const o of block) cells(o, .24, i => { no[i] = 1; }); for (const o of tall) cells(o, .05, i => { peak[0][i] = Math.min(peak[0][i], o[4] * 50); peak[1][i] = Math.max(peak[1][i], Math.min(255, o[5] * 50)); });
  const cell = (s, j) => { const x = Math.floor((s + reach) / CELL), y = Math.floor((j - J0) / CELL); return x >= 0 && x < ns && y >= 0 && y < nj ? x * nj + y : -1; };
  const grid = { reach, lo: J0, width: () => J1, rim: () => .35, ns, nj, block: no, list: seats, free: (s, j) => { const i = cell(s, j); return i >= 0 && !no[i] && s > gate[0] + 1.3 && s < gate[1] - 1.3 && j > lo && j < J1 - .35; }, high: (s, j, h) => { const i = cell(s, j); return i >= 0 && h * 50 > peak[0][i] - 8 && h * 50 < peak[1][i] + 8; } };
  // 手扶梯：上行、下行各一條，路徑點帶著高度
  // 每座井往上、往下各走哪一道；沒有那個方向的手扶梯就走樓梯，兩樣都沒有就到另一座井去
  // 靠哪一邊：樓梯上下都靠右，手扶梯上別人靠右站、自己從左邊走，才不會從別人身上穿過去。窄的偏不了那麼多
  const keep = (w, out, mine, wide, walk) => { const right = Math.sign((out ? 1 : -1) * w.dir * side), most = Math.max(0, wide / 2 - .24); return right * (walk ? Math.min(.34, most) : mine ? -Math.min(.25, most) : Math.min(.22, most)); };
  const links = below ? wells.map(w => { // 樓梯上下都能走，手扶梯只往月台
    let off = 0; const at = (x, y, more) => Object.assign([w.s + w.dir * x, w.j + off], { y, ride: true }, w.auto ? {} : { walk: true }, more), has = out => !out || !w.auto || wells.length < 2 || wells.every(q => q.auto);
    const path = (out, mine) => { off = keep(w, out, mine, w.auto ? Math.min(1, w.half * 2 - .44) : w.half * 2 - .2, !w.auto); return out ? [at(.1, 0), at(.6, 0), at(w.run, F), at(w.run + .7, F, { lv: 1 })] : [at(w.run + .7, F), at(w.run, F), at(.6, 0), at(.1, 0, { lv: 0 })]; };
    return { s: w.s, j: w.j, dir: w.dir, half: w.half, has, foot: (out, mine) => [w.s - w.dir * .9, path(out, mine)[0][1]], head: (out, mine) => [w.s + w.dir * (w.run + 1.9), path(out, mine)[0][1]], path, hit: (a, h, lv) => a > (lv ? .2 : -.4) && a < w.run + .4 && h < Math.max(yAt(w, a), F) + 1.2 };
  }) : wells.map(w => {
    const lane = up => lanes.find(l => l.w === w && l.up === up)?.j ?? stairs.find(l => l.w === w)?.j, walks = up => !lanes.some(l => l.w === w && l.up === up);
    const has = up => lane(up) != null || wells.length < 2, line = up => lane(up) ?? lanes.find(l => l.w === w).j, at = (x, j, y, more) => Object.assign([w.s + w.dir * x, j], { y, ride: true }, more), out = w.r < .62 ? .9 : 1.1;
    const path = (up, mine) => { const k = walks(up) && has(up) ? { walk: true } : {}, j = line(up) + keep(w, up, mine, k.walk ? stairs.find(l => l.w === w).wide - .08 : lanes.find(l => l.w === w && l.up === up)?.wide ?? .9, k.walk); return up ? [at(.35, j, 0, k), at(1.1, j, .18, k), at(8.65, j, RISE + .08, k), at(9.5, j, RISE, { ...k, lv: 1 })] : [at(9.5, j, RISE, k), at(8.65, j, RISE + .08, k), at(1.1, j, .18, k), at(.35, j, 0, { ...k, lv: 0 })]; };
    return { s: w.s, j: w.j, dir: w.dir, half: 2.3 * w.r, has, foot: (up, mine) => [w.s - w.dir * out, path(up, mine)[0][1]], head: (up, mine) => [w.s + w.dir * 11.3, path(up, mine)[0][1]], path, hit: (a, h, lv) => a > (lv ? .2 : -.4) && a < 9.2 && h > 0 && (lv ? h < F + 1 : h < clamp(a, .6, 8) * .51 + 1.2) };
  });
  const view = [left, right].flatMap((w, i) => w ? [{ s: gate[i] - w.dir * 5.4, j: jc - side * w.dir * 1.2, dir: w.dir }] : []);
  // 離本線近的月台頭尾是彎的，站廳兩端拉直，換算要一致
  const o9 = new T.Vector3(), a9 = new T.Vector3(), b9 = new T.Vector3(), locate = (x, z) => { let s = 0, j = 0, y = 0; for (let i = 0; i < 6; i++) { W(s, 0, 0, o9); W(s + .5, 0, 0, a9).sub(o9).multiplyScalar(2); W(s, 1, 0, b9).sub(o9); const dx = x - o9.x, dz = z - o9.z, ds = dx * a9.x + dz * a9.z; j = dx * b9.x + dz * b9.z; y = o9.y; s += ds; if (Math.abs(ds) < .01) break; } return { s, j, y }; };
  // 往下走到地板以後，橋身、地面、街景都在牆外，畫的當下收起來，畫完放回去；剛低過月台面時只收會橫在樓梯口裡的那幾層
  const kept = [scene.onBeforeRender, scene.onAfterRender], veil = [];
  const q8 = [0, 0, 0], above = c => find(c, q8)[2], RIM = .12; // 鏡頭離腳下那一段月台面多高。月台有坡度，拿正中央的高度比會差十幾公分；離月台面 12 公分以內就算進了樓梯口，再近的話封住開口的那一片會被鏡頭裁掉
  if (lid) { // 上樓以後，月台的天花板與隧道頂板都在樓板附近，收起來才不會橫在站廳裡
    const over = []; scene.traverse(o => { if (o.isMesh && shown(o) && /st6-ceil/.test(o.name)) over.push(o); else if (o.isMesh && !o.isInstancedMesh && shown(o) && /st6-parts|hall-edge/.test(o.name)) over.push(o); });
    for (let i = 0; i < over.length; i++) { const o = over[i]; if (/st6-ceil/.test(o.name)) continue; const roof = new T.Mesh(o.geometry, o.material); roof.name = 'platform roof'; roof.position.copy(o.position); roof.quaternion.copy(o.quaternion); roof.scale.copy(o.scale); roof.renderOrder = o.renderOrder; o.parent.add(roof); over[i] = roof; const high = (a, b) => b[2] > lid + .4 && (a[2] > lid - .5 || a[1] > J0 - .1 && b[1] < J1 + .1); if (strip(T, o, find, high)) strip(T, roof, find, (a, b) => !high(a, b)); else { roof.removeFromParent(); over.splice(i--, 1); } }
    // 吊牌子的桿子常常伸得比天花板還高，截到天花板為止
    const M9 = new T.Matrix4(), lo9 = new T.Vector3(), hi9 = new T.Vector3(), q9 = [0, 0, 0], inv = new T.Matrix4(); scene.traverse(o => {
      if (!o.isInstancedMesh || !shown(o) || o === steps || o === lips || o === flaps) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox; let hit = false; inv.copy(o.matrixWorld).invert();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, M9); M9.premultiply(o.matrixWorld); const e = M9.elements; if (Math.abs(e[5]) < .1) continue; lo9.set((min.x + max.x) / 2, min.y, (min.z + max.z) / 2).applyMatrix4(M9); hi9.set((min.x + max.x) / 2, max.y, (min.z + max.z) / 2).applyMatrix4(M9); find(lo9, q9); const [s, j, h0] = q9; find(hi9, q9); const h1 = q9[2];
        if (h1 < lid + .3 || s < S0 - 9 || s > S1 + 9 || j < J0 - .3 || j > J1 + .3) continue; const k = clamp((lid + .05 - h0) / (h1 - h0), .0001, 1); e[13] += (1 - k) * (e[1] * 0 + e[5] * min.y); e[4] *= k; e[5] *= k; e[6] *= k; M9.premultiply(inv); o.setMatrixAt(i, M9); hit = true;
      } if (hit) o.instanceMatrix.needsUpdate = true; });
    scene.onBeforeRender = function (...a) { kept[0].apply(this, a); W(0, 0, 0, o9); if (a[2].position.y < o9.y + lid - .14 || veil.length) return; for (const o of [...over, ...scene.children]) if (o.visible && !(o === group || o.isLight || o.renderOrder < 0 || /^(platform|platform-bench|鄰車|月台.*)$/.test(o.name))) { o.visible = false; veil.push(o); } };
    scene.onAfterRender = function (...a) { for (const o of veil) o.visible = true; veil.length = 0; kept[1].apply(this, a); };
  }
  // 弧形天花的兩側比站廳地板還高（大安森林公園）：上樓以後把高出來的那兩片收起來
  if (!lid && !below) {
    const arch = []; scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && /^platform-dress (solid|glow)$/.test(o.name) && shown(o)) arch.push(o); });
    const high = (a, b) => b[2] > F - .15 && b[2] < F + 1.2 && a[2] > F - 1.2 && (b[1] < 4 || a[1] > J1 - 6), rest = [];
    for (const o of arch) { const roof = new T.Mesh(o.geometry, o.material); roof.name = 'platform roof'; roof.position.copy(o.position); roof.quaternion.copy(o.quaternion); roof.scale.copy(o.scale); roof.renderOrder = o.renderOrder; o.parent.add(roof); if (strip(T, o, find, high)) { strip(T, roof, find, (a, b) => !high(a, b)); rest.push(roof); } else roof.removeFromParent(); }
    if (rest.length) { scene.onBeforeRender = function (...a) { kept[0].apply(this, a); W(0, 0, 0, o9); const y = a[2].position.y > o9.y + F - .14; for (const o of rest) o.visible = !y; }; scene.onAfterRender = function (...a) { for (const o of rest) o.visible = true; kept[1].apply(this, a); }; }
  }
  if (below) {
    // 從樓梯底下往上看，樓梯口外面是屋頂和柱子，不是空的天：月台面與它上面的零件（樓梯口那幾塊除外）另外留一份，鏡頭低過月台面時改畫這一份
    const over = new Map(), M9 = new T.Matrix4(), v9 = new T.Vector3(), q9 = [0, 0, 0], hit = (a, b, o) => b[0] > o[0] && a[0] < o[1] && b[1] > o[2] && a[1] < o[3];
    const air = (a, b) => b[2] > -.2 && !(a[2] < C + .02 && hit(a, b, [S0, S1, J0, J1])) && !(a[2] < .05 && shafts.some(o => hit(a, b, o)));
    const loft = m => {
      const g = m.geometry; let up;
      if (m.isInstancedMesh) {
        if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox, keep = [];
        for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M9); M9.premultiply(m.matrixWorld); const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let k = 0; k < 8; k++) { find(v9.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyMatrix4(M9), q9); for (let c = 0; c < 3; c++) { a[c] = Math.min(a[c], q9[c]); b[c] = Math.max(b[c], q9[c]); } } if (air(a, b)) keep.push(i); }
        if (!keep.length) return; up = new T.InstancedMesh(g, m.material, keep.length); keep.forEach((k, i) => { m.getMatrixAt(k, M9); up.setMatrixAt(i, M9); if (m.instanceColor) { up.instanceColor ||= new T.InstancedBufferAttribute(new Float32Array(keep.length * 3), 3); for (let c = 0; c < 3; c++) up.instanceColor.setComponent(i, c, m.instanceColor.getComponent(k, c)); } }); up.computeBoundingSphere();
      } else {
        const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, L = new Float32Array(P.count * 3), keep = []; for (let i = 0; i < P.count; i++) { find(v9.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld), q9); L.set(q9, i * 3); }
        for (let i = 0; i < n; i += 3) { const k = [0, 1, 2].map(d => (I ? I.getX(i + d) : i + d) * 3), of = f => [0, 1, 2].map(c => f(L[k[0] + c], L[k[1] + c], L[k[2] + c])); if (air(of(Math.min), of(Math.max))) keep.push(k[0] / 3, k[1] / 3, k[2] / 3); }
        if (!keep.length) return; const G = new T.BufferGeometry(); for (const k in g.attributes) G.setAttribute(k, g.attributes[k]); G.setIndex(keep); if (!g.boundingSphere) g.computeBoundingSphere(); G.boundingSphere = g.boundingSphere; up = new T.Mesh(G, m.material);
      }
      up.name = 'platform loft'; up.position.copy(m.position); up.quaternion.copy(m.quaternion); up.scale.copy(m.scale); up.renderOrder = m.renderOrder; up.frustumCulled = m.frustumCulled; up.visible = false; return up;
    };
    for (const o of scene.children) if (o !== group && o !== root && shown(o) && (o.name === 'platform' || /^(島式|側式)月台/.test(o.name) || o.children.some(c => /^platform-dress /.test(c.name)))) { const l = []; o.traverse(m => { if (m.isMesh && !m.isSkinnedMesh && !Array.isArray(m.material) && m.geometry?.attributes.position && shown(m)) l.push(m); }); const got = []; for (const m of l) { m.updateWorldMatrix(true, false); const up = loft(m); if (up) { m.parent.add(up); up.updateWorldMatrix(false, false); got.push([m, up]); } } over.set(o, [l, got]); }
    const lit = [], hide = o => { if (o.visible) { o.visible = false; veil.push(o); } }, sink = (o, deep) => { if (LAYER.test(o.name)) hide(o); else if (deep) for (const q of o.children) sink(q, deep - 1); }; // 地面在圖磚那一層底下
    scene.onBeforeRender = function (...a) {
      kept[0].apply(this, a); const y = above(a[2].position); if (y > RIM || veil.length) return;
      for (const o of scene.children) if (o === group || o === root || o.isLight || o.renderOrder < 0 || /^(月台|鄰車|pids133$|platform-bench$)/.test(o.name)) continue; // 車、人、看板都在站廳天花板上面，不會橫進來
        else if (over.has(o)) { const [all, up] = over.get(o); for (const [m, u] of up) if (m.visible) { u.visible = true; lit.push(u); } for (const m of all) hide(m); }
        else if (y < C + .7) hide(o); else sink(o, 3);
    };
    scene.onAfterRender = function (...a) { for (const o of veil) o.visible = true; veil.length = 0; for (const o of lit) o.visible = false; lit.length = 0; kept[1].apply(this, a); };
  }
  let last9 = 0; const day9 = M.sky.color.clone(), dusk9 = new T.Color(0x141d29), frame = (t, me, cam, folk, night = 0) => { let moved = false; M.sky.color.lerpColors(day9, dusk9, clamp(+night || 0, 0, 1)); // 出口外面跟著天色
    if (group.visible && folk) for (const w of ways) { const want = folk.some(p => p.lv && Math.abs(p.j - w.j) < .5 && Math.abs(p.s - w.g) < 1.7) ? 1 : 0; if (w.open !== want) { w.open = clamp(w.open + Math.sign(want - w.open) * .09, 0, 1); moved = true; } } if (moved) swing(); const now = performance.now(); if (now - last9 > 1500) { last9 = now; for (const o of scene.children) if (o.name === 'pids133') o.traverse(trim); } if (group.shaft) { W(0, 0, 0, o9); group.shaft.visible = lid ? cam.position.y < o9.y + lid - .14 : above(cam.position) > RIM; } group.visible = Math.abs(me.y) > .01 || links.some(k => { W(k.s, k.j, 0, o9); return o9.distanceTo(cam.position) < 26; }); if (group.visible) roll(t); };
  // 搭手扶梯時鏡頭在人後面，不能卡進樓板裡
  const open9 = below ? shafts : holes, slab = (s, j, h) => h > (below ? C - .14 : 3.1) && h < (below ? .3 : F + .3) && !open9.some(o => s > o[0] + .12 && s < o[1] - .12 && j > o[2] + .1 && j < o[3] - .1);
  return { group, grid, links, slab, ways, mid: (gate[0] + gate[1]) / 2, slots, gate, view, jc, floor: F, below, lid, top: C, pace: PACE, span: [S0, S1], world: W, locate, spot: s => spotAt(s), frame, ads, dispose() { [scene.onBeforeRender, scene.onAfterRender] = kept; for (const x of mats) { x.map?.dispose(); x.dispose(); } group.traverse(o => o.geometry?.dispose()); group.removeFromParent(); } };
}

// 沒有站廳的小站：驗票機與出口牌立在月台兩頭，旁邊一座看板
export function buildStop({ T, scene, world, grid, end, side, info, ads, lite = false }) {
  const K = kit(T, world), extra = new T.Group(), mats = [], slots = [], basic = o => { const m = new T.MeshBasicMaterial({ side: T.DoubleSide, ...o }); mats.push(m); return m; };
  const sheet = (tex, s, j, h, w, t, n) => { const k = n[1] === '+' ? 1 : -1, u = n[0] === 'j' ? [side * k, 0] : [0, -side * k], G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute([[-w / 2, -t / 2], [w / 2, -t / 2], [w / 2, t / 2], [-w / 2, t / 2]].flatMap(q => world(s + u[0] * q[0], j + u[1] * q[0], h + q[1], new T.Vector3()).sub(K.zero).toArray()), 3)); G.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); G.setIndex([0, 1, 2, 0, 2, 3]); const m = new T.Mesh(G, tex.isMaterial ? tex : basic({ map: tex, toneMapped: false, side: T.FrontSide })); extra.add(m); return m; };
  const spare = (s0, s1, j0, j1) => { for (let s = s0; s <= s1; s += .2) for (let j = j0; j <= j1; j += .2) if (!grid.free(s, j)) return false; return true; };
  const exit = picture(T, 420, 110, (x, w, h) => { x.fillStyle = '#15243a'; x.fillRect(0, 0, w, h); pill(x, 10, 10, w - 20, h - 20, 10, '#f4c51d'); label(x, '出口', 30, h / 2, 50, '#14202b'); label(x, 'Exit', 158, h / 2 + 2, 42, '#14202b', { w: 600 }); });
  const face = n => picture(T, 128, 160, (x, w, h) => { x.fillStyle = '#0f1b24'; x.fillRect(0, 0, w, h); label(x, n, w / 2, 30, 27, '#fff', { align: 'center' }); pill(x, 24, 58, 80, 60, 10, '#2f9be0'); label(x, '感應區', w / 2, 88, 22, '#fff', { align: 'center' }); label(x, 'Tap here', w / 2, 138, 19, '#cfe3f2', { align: 'center', w: 600 }); });
  // 淡海、安坑輕軌進站刷藍色、出站刷紅色，兩支分開；林鐵的小站沒有驗票機，只立出口牌
  const taps = info.tap === 'pair' ? [['進站', '#1f6fc4', -.55], ['出站', '#c8332e', .55]] : info.tap === 'none' ? [] : [['驗票機', info.color, 0]], screens = taps.map(q => face(q[0])), spots = [];
  for (const d of [-1, 1]) for (let x = grid.reach - 1.2; x > 5; x -= .5) {
    const s = d * x, w = grid.width(s), thin = w < 1.9, j = thin ? w - .2 : info.side ? w - Math.max(.62, grid.rim(s) + .3) : w / 2, wing = taps.length > 1 ? .7 : .3; if (thin ? !spare(s - wing, s + wing, .55, w - grid.rim(s) - .02) : j < 1.15 || !spare(s - wing, s + wing, j - .3, j + .1)) continue;
    taps.forEach(([, hex, dx], n) => { const x = s + dx; K.box(x - .13, x + .13, j - .1, j + .1, 0, 1.02, hex, 'solid', .7); K.box(x - .15, x + .15, j - .12, j + .12, 1.02, 1.36, '#1b2730'); sheet(screens[n], x, j - .126, 1.19, .24, .3, 'j-'); }); K.box(s - .03, s + .03, j + .02, j + .08, taps.length === 1 ? 1.36 : 0, 2.2, '#8d969b'); K.box(s - .5, s + .5, j + .01, j + .09, 2.2, 2.48, '#15243a'); sheet(exit, s, j + .004, 2.34, .96, .25, 'j-'); sheet(exit, s, j + .096, 2.34, .96, .25, 'j+');
    grid.mark(s - wing + .15, s + wing - .15, j - .12, j + .12); spots.push([s, j]);
    for (let y = x - 2.4; y > 4; y -= .5) { const t = d * y, q = grid.width(t) - grid.rim(t) - .04; if (q < 1.3 || !spare(t - .7, t + .7, q - .25, q - .02)) continue; K.box(t - .62, t + .62, q - .05, q + .05, .28, 2.06, '#2a3036'); for (const k of [-.52, .52]) K.box(t + k - .035, t + k + .035, q - .035, q + .035, 0, .3, '#8d969b'); const o = { id: `${info.code || info.name}-P${String(slots.length + 1).padStart(2, '0')}`, kind: 'tall', w: 1.1, h: 1.65 }; slots.push(o); o.mesh = sheet(ads.face(o), t, q - .056, 1.17, 1.1, 1.65, 'j-'); grid.mark(t - .62, t + .62, q - .05, q + .05); break; }
    break;
  }
  if (!spots.length) return null; const group = K.build({ solid: basic({ vertexColors: true }) }, '月台驗票機'); group.add(extra); scene.add(group);
  return { group, slots, spots, ads };
}
