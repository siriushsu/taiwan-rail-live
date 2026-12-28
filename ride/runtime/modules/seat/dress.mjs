// 月台照本站實際的樣子換裝：通用零件（雨棚、柱子、椅子、吊牌）換成本站的。
// 座標跟月台視角一致：s 沿線、j 離本線月台邊、h 離月台面。
export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif', clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export function maker(T, world) {
  const col = new T.Color(), v = new T.Vector3(), sets = new Map();
  const into = name => { let s = sets.get(name); if (!s) sets.set(name, s = { P: [], C: [], U: [] }); return s; };
  const quad = (a, b, c, d, hex, set = 'solid', uv = null) => { const S = into(set); col.set(hex); [a, b, c, a, c, d].forEach((q, i) => { world(q[0], q[1], q[2], v); S.P.push(v.x, v.y, v.z); S.C.push(col.r, col.g, col.b); const t = uv ? uv[[0, 1, 2, 0, 2, 3][i]] : [0, 0]; S.U.push(t[0], t[1]); }); };
  // 沿著 s 走的長條：rail 是 [s, h] 的折線，斷面從 j0 到 j1、h 到 h + t
  const bar = (rail, j0, j1, t, hex, set) => {
    const L = []; for (let i = 1; i < rail.length; i++) { const [a, b] = [rail[i - 1], rail[i]], n = Math.max(1, Math.ceil(Math.abs(b[0] - a[0]) / 6)); for (let k = i > 1 ? 1 : 0; k <= n; k++) L.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    const f = (i, j, top) => [L[i][0], j, L[i][1] + (top ? t : 0)];
    for (let i = 1; i < L.length; i++) for (const [p, q, r, s] of [[[j0, 1], [j1, 1], [j1, 1], [j0, 1]], [[j0, 0], [j1, 0], [j1, 0], [j0, 0]], [[j0, 0], [j0, 1], [j0, 1], [j0, 0]], [[j1, 0], [j1, 1], [j1, 1], [j1, 0]]]) quad(f(i - 1, ...p), f(i - 1, ...q), f(i, ...r), f(i, ...s), hex, set);
    for (const i of [0, L.length - 1]) quad(f(i, j0, 0), f(i, j1, 0), f(i, j1, 1), f(i, j0, 1), hex, set);
  };
  const box = (s0, s1, j0, j1, h0, h1, hex, set) => bar([[s0, h0], [s1, h0]], j0, j1, h1 - h0, hex, set);
  // 橫過軌道的弧形樑：rib 是 [j, h] 的折線
  const rib = (s, w, line, t, hex, set) => { for (let i = 1; i < line.length; i++) { const [a, b] = [line[i - 1], line[i]], ta = t(a[0]), tb = t(b[0]), A = [s - w / 2, s + w / 2]; quad([A[0], a[0], a[1] - ta], [A[1], a[0], a[1] - ta], [A[1], b[0], b[1] - tb], [A[0], b[0], b[1] - tb], hex, set); for (const x of A) quad([x, a[0], a[1] - ta], [x, a[0], a[1]], [x, b[0], b[1]], [x, b[0], b[1] - tb], hex, set); } };
  const tube = (s, j, h0, h1, r0, r1, hex, set, n = 12) => { const at = (i, r, h) => { const a = i / n * Math.PI * 2; return [s + Math.cos(a) * r, j + Math.sin(a) * r, h]; }; for (let i = 0; i < n; i++) { quad(at(i, r0, h0), at(i + 1, r0, h0), at(i + 1, r1, h1), at(i, r1, h1), hex, set, [[i / n * 2, h0], [(i + 1) / n * 2, h0], [(i + 1) / n * 2, h1], [i / n * 2, h1]]); if (r1 > .05) quad(at(i, r1, h1), at(i + 1, r1, h1), [s, j, h1], [s, j, h1], hex, set); } };
  const build = mats => { const g = new T.Group(); for (const [name, S] of sets) { const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(S.P, 3)); G.setAttribute('color', new T.Float32BufferAttribute(S.C, 3)); G.setAttribute('uv', new T.Float32BufferAttribute(S.U, 2)); G.computeVertexNormals(); const m = new T.Mesh(G, mats[name]); m.name = `${/^(leaf|hill|shade|far|dirt)$/.test(name) ? 'dress' : 'platform-dress'} ${name}`; m.frustumCulled = false; g.add(m); } return g; };
  return { quad, box, bar, rib, tube, build };
}
export const picture = (T, w, h, draw, wrap = false) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping; return t; };

// 很多頂點要換成月台座標：先用每公尺一格的表找最近的里程
export function ruler(T, world, reach) {
  const v = new T.Vector3(), F = []; for (let s = -reach; s <= reach; s++) { const a = world(s, 0, 0, new T.Vector3()), b = world(s + .5, 0, 0, v).clone().sub(a).multiplyScalar(2), c = world(s, 1, 0, v).clone().sub(a); F.push([a.x, a.y, a.z, b.x, b.z, c.x, c.z]); }
  const mid = F[reach]; return (p, out) => { let i = clamp(Math.round((p.x - mid[0]) * mid[3] + (p.z - mid[2]) * mid[4]) + reach, 0, F.length - 1); for (let k = 0; k < 3; k++) { const f = F[i], d = (p.x - f[0]) * f[3] + (p.z - f[2]) * f[4]; const n = clamp(i + Math.round(d), 0, F.length - 1); if (n === i) break; i = n; } const f = F[i], x = p.x - f[0], z = p.z - f[2]; out[0] = i - reach + x * f[3] + z * f[4]; out[1] = x * f[5] + z * f[6]; out[2] = p.y - f[1]; return out; };
}
// 從月台地磚底下冒出頭的東西（高架橋面邊緣的擋水緣）：月台範圍內露出來的頂點壓到地磚下，其餘原封不動
export function tuck(T, mesh, find, [s0, s1, j0, j1], high, to) {
  const P = mesh.geometry.attributes.position, v = new T.Vector3(), q = [0, 0, 0]; let n = 0; mesh.updateWorldMatrix(true, false); const m = mesh.matrixWorld, e = m.elements, k = Math.hypot(e[4], e[5], e[6]) || 1;
  for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(m), q); if (q[0] < s0 || q[0] > s1 || q[1] < j0 || q[1] > j1 || q[2] <= to || q[2] > high) continue; P.setY(i, P.getY(i) - (q[2] - to) / k); n++; }
  if (n) P.needsUpdate = true; return n;
}
// 拿掉外框符合條件的三角形，其餘原封不動
export function strip(T, mesh, find, test) {
  const g = mesh.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, v = new T.Vector3(), L = new Float32Array(P.count * 3), q = [0, 0, 0]; mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld), q); L.set(q, i * 3); }
  const keep = []; let gone = 0;
  for (let i = 0; i < n; i += 3) { const k = [0, 1, 2].map(d => I ? I.getX(i + d) : i + d), a = [0, 1, 2].map(c => Math.min(L[k[0] * 3 + c], L[k[1] * 3 + c], L[k[2] * 3 + c])), b = [0, 1, 2].map(c => Math.max(L[k[0] * 3 + c], L[k[1] * 3 + c], L[k[2] * 3 + c])); if (test(a, b, k, L)) gone++; else keep.push(...k); }
  // 月台門的門扇每次開關都會改原本那份頂點，留著同一份才跟著動；複製一份的話門就永遠關著
  if (gone) { mesh.geometry = / leaf-/.test(mesh.name) ? Object.entries(g.attributes).reduce((G, [k, a]) => G.setAttribute(k, a), new T.BufferGeometry()) : g.clone(); mesh.geometry.setIndex(keep); } return gone;
}
// 在樓板上真的切出一個洞：高度在 low 到 high 之間的面，落在 [s0, s1, j0, j1] 裡的部分拿掉，外面的留著
export function carve(T, mesh, find, [s0, s1, j0, j1], low, high) {
  const g = mesh.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, v = new T.Vector3(), L = new Float32Array(P.count * 3), q = [0, 0, 0]; mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld), q); L.set(q, i * 3); }
  const side = [[0, s0, -1], [0, s1, 1], [1, j0, -1], [1, j1, 1]], keep = [], born = []; // born：新的頂點＝原本三個頂點各佔多少
  const cut = (poly, [c, at, way], out) => { const r = [], d = p => (p[c] - at) * way * (out ? 1 : -1); for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], x = d(a), y = d(b); if (x >= 0) r.push(a); if (x > 0 && y < 0 || x < 0 && y > 0) { const k = x / (x - y); r.push(a.map((e, m) => e + (b[m] - e) * k)); } } return r.length > 2 ? r : null; };
  for (let i = 0; i < n; i += 3) {
    const k = [0, 1, 2].map(d => I ? I.getX(i + d) : i + d), at = c => k.map(e => L[e * 3 + c]), S = at(0), J = at(1), H = at(2);
    if (Math.min(...H) < low || Math.max(...H) > high || Math.max(...S) <= s0 || Math.min(...S) >= s1 || Math.max(...J) <= j0 || Math.min(...J) >= j1) { keep.push(...k); continue; }
    let rest = k.map((e, m) => [S[m], J[m], +(m === 0), +(m === 1), +(m === 2)]); for (const e of side) { const o = rest && cut(rest, e, true); if (o) for (let m = 1; m < o.length - 1; m++) for (const w of [o[0], o[m], o[m + 1]]) { keep.push(P.count + born.length); born.push([k, w]); } rest = rest && cut(rest, e, false); }
  }
  if (keep.length === n && !born.length) return 0;
  const G = new T.BufferGeometry(); for (const [name, A] of Object.entries(g.attributes)) { const z = A.itemSize, whole = !A.isInterleavedBufferAttribute && A.array, B = new (whole ? whole.constructor : Float32Array)((P.count + born.length) * z), N = new T.BufferAttribute(B, z, whole ? A.normalized : false); if (whole) B.set(whole.subarray(0, P.count * z)); else for (let i = 0; i < P.count; i++) for (let c = 0; c < z; c++) B[i * z + c] = A.getComponent(i, c); born.forEach(([k, w], i) => { for (let c = 0; c < z; c++) N.setComponent(P.count + i, c, A.getComponent(k[0], c) * w[2] + A.getComponent(k[1], c) * w[3] + A.getComponent(k[2], c) * w[4]); }); G.setAttribute(name, N); }
  G.setIndex(keep); G.boundingSphere = g.boundingSphere; G.boundingBox = g.boundingBox; mesh.geometry = G; return born.length || 1;
}
// 沿線幾個位置，月台面從 from 往外鋪到哪裡：只掃一遍三角形，不用射線
export function floorEdge(T, meshes, find, ss, from) {
  const v = new T.Vector3(), q = [0, 0, 0], rows = ss.map(() => []);
  for (const o of meshes) { const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, L = new Float32Array(P.count * 3); o.updateWorldMatrix(true, false);
    for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld), q); L.set(q, i * 3); }
    for (let i = 0; i < n; i += 3) { const k = [0, 1, 2].map(d => (I ? I.getX(i + d) : i + d) * 3); if (k.some(a => Math.abs(L[a + 2]) > .08)) continue;
      ss.forEach((s, m) => { let a = 99, b = -99; for (let e = 0; e < 3; e++) { const x = k[e], y = k[(e + 1) % 3], d0 = L[x] - s, d1 = L[y] - s; if (d0 * d1 > 0 || d0 === d1) continue; const j = L[x + 1] + (L[y + 1] - L[x + 1]) * d0 / (d0 - d1); a = Math.min(a, j); b = Math.max(b, j); } if (b >= a) rows[m].push([a, b]); }); }
  }
  return rows.map(r => { let far = from; for (const [a, b] of r.sort((x, y) => x[0] - y[0])) if (a < far + .6) far = Math.max(far, b); return far > from ? far : 0; });
}
export const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };

// ── 大里：水泥平頂雨棚、淺綠柱子、圓盤路燈、水泥長凳、白底綠帶站名牌，天橋從站房跨到月台 ──
function dali({ T, scene, world, width, reach }) {
  const find = ruler(T, world, Math.ceil(reach) + 40), K = maker(T, world), q = [0, 0, 0], v = new T.Vector3(), m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), tone = new T.Color(), backs = [], mid = s => width(s) / 2;
  // 地坪：保留月台邊的白線、溝蓋與黃色導盲磚，裡面換成舊水泥
  const concrete = map => { const im = map.image, t = picture(T, im.width, im.height, (x, w, h) => {
    x.drawImage(im, 0, 0); const y0 = Math.round(h * .17), n = (() => { let k = 7; return () => (k = k * 16807 % 2147483647) / 2147483647; })(); x.fillStyle = '#b2aea3'; x.fillRect(0, y0, w, h - y0);
    for (let i = 0; i < 46; i++) { const a = n() * w, b = y0 + n() * (h - y0), R = 20 + n() * 70, g = x.createRadialGradient(a, b, 0, a, b, R), c = n() < .6 ? '84,80,70' : '226,222,210'; g.addColorStop(0, `rgba(${c},${.05 + n() * .09})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; for (const d of [-w, 0, w]) { x.save(); x.translate(d, 0); x.fillRect(a - R, Math.max(y0, b - R), R * 2, R * 2); x.restore(); } }
    for (let i = 0; i < 2600; i++) { x.fillStyle = n() < .5 ? 'rgba(70,66,58,.16)' : 'rgba(240,236,226,.18)'; x.fillRect(n() * w, y0 + n() * (h - y0), 1 + n() * 1.6, 1 + n() * 1.2); }
    x.fillStyle = 'rgba(70,66,58,.42)'; x.fillRect(0, y0, 2, h - y0);
  }); for (const k of ['wrapS', 'wrapT', 'flipY', 'minFilter', 'magFilter', 'anisotropy', 'colorSpace']) t[k] = map[k]; t.repeat.copy(map.repeat); t.offset.copy(map.offset); return t; };
  const ROOF = [-20.5, 21.4], STAIR = [22.8, 36.2], POST = [-14, -6, 2, 10, 18];
  const outer = new Map(); // 靠海那側第二股軌道的位置，每 4 公尺一格
  // 長椅跟柱子一樣 8 公尺一張，但從月台尾端排起，月台長度一改就會跟柱子撞在一起：整排挪到兩根柱子正中間
  const size = m => { const e = m.elements; return [0, 4, 8].map(k => Math.hypot(e[k], e[k + 1], e[k + 2])); }, slide = new T.Matrix4(), v2 = new T.Vector3(); let lag = 0;
  { let a = 0, b = 0; scene.traverse(o => { if (!o.isInstancedMesh || o.name !== 'rail-frames' || !shown(o)) return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const e = m.elements; find(v.set(e[12], e[13], e[14]).applyMatrix4(o.matrixWorld), q); if (size(m)[1] < .16 && q[2] > .34 && q[2] < .62 && q[0] > ROOF[0] && q[0] < ROOF[1]) { a += Math.cos(q[0] * Math.PI / 4); b += Math.sin(q[0] * Math.PI / 4); } } });
    if (a || b) { lag = POST[0] + 4 - Math.atan2(b, a) * 4 / Math.PI; lag -= Math.round(lag / 8) * 8; } }
  scene.traverse(o => {
    if (!o.isMesh || !shown(o)) return;
    if (o.name === 'rail' && !o.isInstancedMesh) { const P = o.geometry.attributes.position; for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld), q); if (q[1] < 6.6 || q[1] > 10.6 || Math.abs(q[0]) > reach + 8) continue; const k = Math.round(q[0] / 4), e = outer.get(k); if (e) { e[0] = Math.min(e[0], q[1]); e[1] = Math.max(e[1], q[1]); e[2] = Math.max(e[2], q[2]); } else outer.set(k, [q[1], q[1], q[2]]); } return; }
    if (o.isInstancedMesh && /^rail-(frames|lights|names)$/.test(o.name)) {
      if (o.name === 'rail-frames' && o.instanceColor) o.instanceColor = o.instanceColor.clone();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); const e = m.elements, w = size(m); find(v.set(e[12], e[13], e[14]).applyMatrix4(o.matrixWorld), q); if (Math.abs(q[0]) > reach + 20) continue;
        if (o.name === 'rail-frames' && q[2] < 1.2) { world(q[0], 0, 0, v); world(q[0] + lag, 0, 0, v2).sub(v); o.setMatrixAt(i, m.premultiply(o.matrixWorld).premultiply(slide.makeTranslation(v2.x, v2.y, v2.z)).premultiply(slide.copy(o.matrixWorld).invert())); q[0] += lag; }
        const [s, , h] = q, foot = Math.abs(w[0] - .27) < .03 && Math.abs(w[1] - .44) < .03 && Math.abs(w[2] - .29) < .03;
        if (o.name !== 'rail-frames' || h > 1.2 || foot || s > STAIR[0] - 2.6 && s < STAIR[1] + 2.8) { o.setMatrixAt(i, none); continue; }
        const sheltered = s > ROOF[0] && s < ROOF[1], seat = w[1] < .16 && h < .62, back = h > .6; // 雨棚下是白色塑膠椅，露天是水泥長凳、沒有椅背
        if (back && !sheltered) backs.push([o, i]);
        o.setColorAt(i, tone.set(sheltered ? (seat || back ? 0xe3e1d8 : 0x8d9190) : seat ? 0xd8d3c4 : 0x4d7ba3));
      }
      o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; if (o.name === 'rail-names') o.userData.back9 = true;
      return;
    }
    if (/^(platform-st6-(parts|deck)|rail-slab)$/.test(o.name)) strip(T, o, find, (a, b) => a[2] > 2.2 && Math.abs(a[0]) < reach + 20);
    if (o.name === 'stationHall' || o.parent?.name === 'stationHall') strip(T, o, find, (a, b) => a[0] > 19.2 && b[0] < 39.5 && a[1] > -15.6 && b[1] < -11.9 && b[2] > -1.4);
    if (/^(rail-paving|platform-st6-floor)$/.test(o.name) && o.material.map) o.material = Object.assign(o.material.clone(), { map: concrete(o.material.map) });
  });

  // 雨棚
  const W = s => Math.min(1.3, width(s) / 2 + .12);
  { const n = 7, S = i => ROOF[0] + (ROOF[1] - ROOF[0]) * i / n; for (let i = 0; i < n; i++) { const a = S(i), b = S(i + 1), A = [mid(a) - W(a), mid(a) + W(a)], B = [mid(b) - W(b), mid(b) + W(b)];
    K.quad([a, A[0], 3.12], [a, A[1], 3.12], [b, B[1], 3.12], [b, B[0], 3.12], 0xc9c5ba); K.quad([a, A[0], 3.5], [a, A[1], 3.5], [b, B[1], 3.5], [b, B[0], 3.5], 0x9b978c);
    for (const k of [0, 1]) { K.quad([a, A[k], 3.02], [a, A[k], 3.5], [b, B[k], 3.5], [b, B[k], 3.02], 0xaaa699); const d = k ? -.12 : .12; K.quad([a, A[k] + d, 3.02], [a, A[k] + d, 3.12], [b, B[k] + d, 3.12], [b, B[k] + d, 3.02], 0xb5b1a4); K.quad([a, A[k], 3.02], [a, A[k] + d, 3.02], [b, B[k] + d, 3.02], [b, B[k], 3.02], 0x8f8b80); }
    if (i === 0) K.quad([a, A[0], 3.02], [a, A[1], 3.02], [a, A[1], 3.5], [a, A[0], 3.5], 0xaaa699); if (i === n - 1) K.quad([b, B[0], 3.02], [b, B[1], 3.02], [b, B[1], 3.5], [b, B[0], 3.5], 0xaaa699); } }
  for (const s of POST) { const j = mid(s); K.box(s - .2, s + .2, j - .2, j + .2, 0, 2.92, 0x8ea897); K.box(s - .21, s + .21, j - .21, j + .21, 0, .22, 0x7f8f84); K.box(s - .19, s + .19, j - W(s) + .15, j + W(s) - .15, 2.86, 3.12, 0xb9b5a9); for (const d of [-2.7, 2.7]) K.box(s + d - .6, s + d + .6, j - .06, j + .06, 3.05, 3.11, 0xfff3d6, 'glow'); }

  // 圓盤路燈
  for (const s of [-27.5, -36.5, -45.5, -54.5, 43, 52]) { const j = mid(s); K.box(s - .16, s + .16, j - .16, j + .16, 0, .34, 0xa9a59a); K.tube(s, j, .34, .8, .075, .06, 0x6d6250); K.tube(s, j, .8, 3.3, .045, .04, 0x7b705d); K.tube(s, j, 3.3, 3.38, .1, .13, 0x6d6250); K.tube(s, j, 3.38, 3.66, .12, .19, 0xf1eadb, 'glow'); K.tube(s, j, 3.66, 3.7, .34, .34, 0x74695a); K.tube(s, j, 3.7, 3.78, .34, .1, 0x74695a); }

  // 立在月台上的站名牌，兩面的前後站方向相反
  const board = way => picture(T, 768, 460, (x, w, h) => {
    x.fillStyle = '#f3f5f2'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.fillStyle = '#20242a'; x.font = `600 118px ${FONT}`; x.fillText('大 里', w / 2, 138); x.font = `500 52px ${FONT}`; x.fillText('Dali', w / 2, 206);
    x.fillStyle = '#2f9a53'; x.fillRect(0, 236, w, 92); x.fillStyle = '#fff'; x.font = `500 40px ${FONT}`; const A = way > 0 ? ['4.7', '大溪 Daxi', '2.7', '石城 Shicheng'] : ['2.7', '石城 Shicheng', '4.7', '大溪 Daxi']; x.fillText(`‹  ${A[0]} 公里 km`, 190, 297); x.fillText(`${A[2]} 公里 km  ›`, w - 190, 297);
    x.fillStyle = '#20242a'; x.font = `500 44px ${FONT}`; x.fillText(A[1], 190, 402); x.fillText(A[3], w - 190, 402);
    x.strokeStyle = '#20242a'; x.lineWidth = 3; x.strokeRect(w - 152, 104, 112, 96); x.font = `500 32px ${FONT}`; x.fillText('宜蘭縣', w - 96, 142); x.fillText('頭城鎮', w - 96, 182);
  });
  for (const s of [-24, 40]) { const j = mid(s), a = s - .85, b = s + .85; for (const x of [a - .05, b + .05]) K.box(x - .05, x + .05, j - .05, j + .05, 0, 2.12, 0x8a7a62); K.box(a, b, j - .035, j + .035, 1.02, 2.06, 0xb9ad97); K.box(a, b, j - .045, j + .045, .97, 1.02, 0x8a7a62); K.box(a, b, j - .045, j + .045, 2.06, 2.1, 0x8a7a62);
    // 面向本線（j 小）那面：s 增加的方向在右手邊還是左手邊由月台在哪一側決定，圖照看的人的左右貼
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]]; K.quad([a, j + .04, 1.02], [b, j + .04, 1.02], [b, j + .04, 2.06], [a, j + .04, 2.06], 0xffffff, 'front', uv); K.quad([b, j - .04, 1.02], [a, j - .04, 1.02], [a, j - .04, 2.06], [b, j - .04, 2.06], 0xffffff, 'rear', uv); }

  // 天橋：靠山的樓梯、跨過兩股軌道的橋身、下到月台的樓梯
  const J0 = -13.75, D = 6.2, X = [36.4, 38.5], TEAL = 0x3d9189, WALL = 0xe9e6dc, PANE = 0x8b8577, ROOFC = 0x64897a, RIB = 0x8fa897;
  const RED = 0xa8383a, REDRIB = 0xb9605c;
  const flight = (j, w, foot, base, top, red = false) => { // 從 foot 往 +s 爬到 top，中間一塊平台
    const rise = D - base, run = top - foot, half = foot + run * .47, land = half + 1.2, hm = base + rise * .5, line = [[foot, base], [half, hm], [land, hm], [top, D]];
    for (const [a, b, n] of [[line[0], line[1], 15], [line[2], line[3], 15]]) for (let i = 0; i < n; i++) { const s0 = a[0] + (b[0] - a[0]) * i / n, s1 = a[0] + (b[0] - a[0]) * (i + 1) / n, h = a[1] + (b[1] - a[1]) * (i + 1) / n; K.quad([s0, j - w, h], [s0, j + w, h], [s1, j + w, h], [s1, j - w, h], 0xb4b0a5); K.quad([s0, j - w, h - rise / 30], [s0, j + w, h - rise / 30], [s0, j + w, h], [s0, j - w, h], 0x8b877d); }
    K.quad([half, j - w, hm], [half, j + w, hm], [land, j + w, hm], [land, j - w, hm], 0xb4b0a5);
    K.bar(line.map(([s, h]) => [s, h - .42]), j - w, j + w, .1, 0xd9d5ca);
    for (const k of [-1, 1]) { const e = j + k * w; K.bar(line.map(([s, h]) => [s, h - .42]), e - .06, e + .06, .62, WALL); K.bar(line.map(([s, h]) => [s, h + .2]), e - .015, e + .015, .85, PANE, 'pane'); K.bar(line.map(([s, h]) => [s, h + 1.05]), e - .04, e + .04, .07, 0x6d6250); K.bar(line.map(([s, h]) => [s, h + 2.12]), e - .04, e + .04, .07, 0x6d6250);
      for (let i = 0; i < 3; i++) { const [a, b] = [line[i], line[i + 1]], n = i === 1 ? 1 : 5; for (let t = 0; t < n; t++) { const s = a[0] + (b[0] - a[0]) * t / n, h = a[1] + (b[1] - a[1]) * t / n; K.box(s, s + .06, e - .035, e + .035, h + .2, h + 2.14, 0x6d6250); } } }
    arch(line.map(([s, h]) => [s, h + 2.15]), j, w + .14, red); return { half, land, hm };
  };
  const hood = (w, n = 7) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * i / n; return [-Math.cos(a) * w, Math.sin(a) * .52]; });
  function arch(line, j, w, red) { const H = hood(w); for (let i = 1; i < line.length; i++) for (let k = 1; k < H.length; k++) { const n = Math.max(1, Math.round((line[i][0] - line[i - 1][0]) / 1.1)); for (let t = 0; t < n; t++) { const f = x => [line[i - 1][0] + (line[i][0] - line[i - 1][0]) * x, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * x], a = f(t / n), b = f((t + .9) / n), c = f((t + 1) / n), p = H[k - 1], r = H[k]; K.quad([a[0], j + p[0], a[1] + p[1]], [a[0], j + r[0], a[1] + r[1]], [b[0], j + r[0], b[1] + r[1]], [b[0], j + p[0], b[1] + p[1]], red ? RED : ROOFC); K.quad([b[0], j + p[0], b[1] + p[1]], [b[0], j + r[0], b[1] + r[1]], [c[0], j + r[0], c[1] + r[1]], [c[0], j + p[0], c[1] + p[1]], red ? REDRIB : RIB); } } }
  const jp = mid(30), w2 = Math.min(.66, width(30) / 2 - .3), hill = flight(J0, .85, 21, -.95, X[0]), isle = flight(jp, w2, STAIR[0], 0, X[0]);
  // 靠海側月台：圍牆與欄杆放低一點，坐著才看得到海、路燈與紅色雨棚
  const shore = [...outer].filter(([, e]) => e[1] - e[0] > .9 && e[1] - e[0] < 1.6).sort((a, b) => a[0] - b[0]).map(([k, e]) => [k * 4, (e[0] + e[1]) / 2 + 1.78, e[2] + 1.03]), sea = shore.length > 12, near9 = s => shore.reduce((a, e) => Math.abs(e[0] - s) < Math.abs(a[0] - s) ? e : a), WIDE = 3.3, jq = sea ? near9(30)[1] + 1.75 : 0, hq = sea ? near9(30)[2] : 0;
  if (sea) {
    for (let i = 1; i < shore.length; i++) { const [a, ja, ha] = shore[i - 1], [b, jb, hb] = shore[i]; if (Math.abs(a) > reach || Math.abs(b) > reach || b - a > 9) continue; const strip = (d0, d1, h0, h1, hex) => K.quad([a, ja + d0, ha + h0], [a, ja + d1, ha + h1], [b, jb + d1, hb + h1], [b, jb + d0, hb + h0], hex);
      strip(0, .3, 0, 0, 0xd9d6cc); strip(.3, .62, .004, .004, 0xd9ab2c); strip(.62, WIDE, 0, 0, 0xa9a599); strip(0, 0, -.22, 0, 0xc9c5ba); strip(.16, .16, -1.7, -.22, 0x6f6c65); strip(0, .16, -.22, -.22, 0x55534e);
      strip(WIDE, WIDE, 0, .7, 0xa7a398); strip(WIDE, WIDE + .2, .7, .7, 0xbdb9ad); strip(WIDE + .2, WIDE + .2, -2.4, .7, 0x959186); for (const h of [.78, 1.1]) { strip(WIDE + .1, WIDE + .1, h, h + .045, 0x6b5136); } for (let t = 0; t < .99; t += .125) { const s = a + (b - a) * t, j = ja + (jb - ja) * t + WIDE + .1, h = ha + (hb - ha) * t, w = t % .5 < .01 ? .03 : .012; K.quad([s - w, j, h + .7], [s + w, j, h + .7], [s + w, j, h + 1.13], [s - w, j, h + 1.13], 0x6b5136); } }
    for (const s of [-50, -39, -28, -17, -5, 44, 54]) { const e = near9(s), j = e[1] + WIDE - .42, h = e[2]; K.box(s - .16, s + .16, j - .16, j + .16, h, h + .34, 0xa9a59a); K.tube(s, j, h + .34, h + .8, .075, .06, 0x6d6250); K.tube(s, j, h + .8, h + 3.3, .045, .04, 0x7b705d); K.tube(s, j, h + 3.3, h + 3.38, .1, .13, 0x6d6250); K.tube(s, j, h + 3.38, h + 3.66, .12, .19, 0xf1eadb, 'glow'); K.tube(s, j, h + 3.66, h + 3.7, .34, .34, 0x74695a); K.tube(s, j, h + 3.7, h + 3.78, .34, .1, 0x74695a); }
    const e = near9(12), j0 = e[1] + .5, j1 = e[1] + WIDE - .15, h = e[2], P0 = 4.5, P1 = 20.5; K.box(P0, P1, j0, j1, h + 2.95, h + 3.03, 0x4a3b3a); K.box(P0 - .06, P1 + .06, j0 - .06, j0 + .04, h + 2.86, h + 3.08, 0xb02a30); K.box(P0 - .06, P1 + .06, j1 - .04, j1 + .06, h + 2.86, h + 3.08, 0xb02a30); for (const s of [P0, P1]) K.box(s - .06, s + .04, j0, j1, h + 2.86, h + 3.08, 0xb02a30); K.box(P0, P1, j0, j1, h + 3.03, h + 3.07, 0x9a3034);
    for (let s = P0 + 1; s < P1; s += 3.5) { const j = j1 - .75; K.box(s - .08, s + .08, j - .08, j + .08, h, h + 2.95, 0x5c2b30); for (const k of [-1, 1]) for (let i = 0; i < 4; i++) { const f = t => [j + k * (.08 + (1 - Math.cos(t * Math.PI / 2)) * (k < 0 ? 1.35 : .6)), h + 2.15 + Math.sin(t * Math.PI / 2) * .8], a = f(i / 4), b = f((i + 1) / 4); K.quad([s - .06, a[0], a[1]], [s + .06, a[0], a[1]], [s + .06, b[0], b[1]], [s - .06, b[0], b[1]], 0x5c2b30); for (const d of [-.06, .06]) K.quad([s + d, a[0], a[1] - .06], [s + d, a[0], a[1] + .06], [s + d, b[0], b[1] + .06], [s + d, b[0], b[1] - .06], 0x5c2b30); } if (s + 2.6 < P1) { K.box(s + .7, s + 2.8, j - .2, j + .2, h + .4, h + .46, 0xe3e1d8); K.box(s + .7, s + 2.8, j + .16, j + .22, h + .46, h + .82, 0xe3e1d8); for (const d of [.9, 2.6]) K.box(s + d - .04, s + d + .04, j - .16, j + .16, h, h + .4, 0x8d9190); } }
  }
  const quay = sea ? flight(jq, .8, 23.4, hq, X[0], true) : null;
  { const a = J0 - .95, b9 = jp + w2 + .1, b = sea ? jq + .9 : b9, s0 = X[0], s1 = X[1], c = (s0 + s1) / 2, half = (s1 - s0) / 2;
    K.box(s0, s1, a, b, D - .12, D, 0xb4b0a5); for (const s of [s0, s1]) { K.box(s - .1, s + .1, a, b, D - .62, D - .02, TEAL); const open = s === s0 ? [[J0 - .85, J0 + .85], [jp - w2, jp + w2], [jq - .8, jq + .8]] : []; const n = sea ? 26 : 14; for (let i = 0; i < n; i++) { const j0 = a + (b - a) * i / n, j1 = a + (b - a) * (i + 1) / n, m = (j0 + j1) / 2; K.box(s - .04, s + .04, j0 - .04, j0 + .04, D, D + 2.15, WALL); if (open.some(([x, y]) => m > x && m < y)) continue; K.box(s - .03, s + .03, j0, j1, D, D + .98, WALL); K.box(s - .012, s + .012, j0 + .05, j1 - .05, D + 1.02, D + 1.86, PANE, 'pane'); } K.box(s - .05, s + .05, a, b, D + .96, D + 1.03, 0x6d6250); K.box(s - .05, s + .05, a, b, D + 2.1, D + 2.18, WALL); }
    for (const j of [a, b]) { K.box(s0, s1, j - .03, j + .03, D, D + .98, WALL); K.box(s0, s1, j - .012, j + .012, D + 1.02, D + 2.1, PANE, 'pane'); }
    const H = hood(half + .16), n = sea ? 34 : 22; for (let i = 0; i < n; i++) for (let k = 1; k < H.length; k++) { const j0 = a - .15 + (b - a + .3) * i / n, j2 = a - .15 + (b - a + .3) * (i + 1) / n, j1 = j0 + (j2 - j0) * .9, p = H[k - 1], r = H[k]; for (const [x, y, hex] of j0 > b9 ? [[j0, j1, RED], [j1, j2, REDRIB]] : [[j0, j1, ROOFC], [j1, j2, RIB]]) K.quad([c + p[0], x, D + 2.15 + p[1]], [c + r[0], x, D + 2.15 + r[1]], [c + r[0], y, D + 2.15 + r[1]], [c + p[0], y, D + 2.15 + p[1]], hex); }
    for (const [j, low] of [[J0 - .5, -1.3], [J0 + .5, -1.3], [jp - .35, 0], [jp + .35, 0], ...(sea ? [[jq - .5, hq - .1], [jq + .5, hq - .1]] : [])]) K.box(c - .19, c + .19, j - .19, j + .19, low, D - .5, TEAL);
    for (const k of [-.5, .5]) K.box(hill.half + .4, hill.half + .75, J0 + k - .15, J0 + k + .15, -1.3, hill.hm - .4, TEAL); K.box(isle.half + .4, isle.half + .75, jp - .2, jp + .2, 0, isle.hm - .4, TEAL); if (quay) for (const k of [-.45, .45]) K.box(quay.half + .4, quay.half + .75, jq + k - .14, jq + k + .14, hq - .1, quay.hm - .4, TEAL); }

  const solid = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), glow = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }), pane = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, opacity: .72 });
  scene.add(K.build({ solid, glow, pane, front: new T.MeshLambertMaterial({ map: board(1), side: T.DoubleSide }), rear: new T.MeshLambertMaterial({ map: board(-1), side: T.DoubleSide }) }));

  const rise = s => { const f = STAIR[0], half = isle.half, land = isle.land, t = X[0]; return s <= f ? 0 : s < half ? isle.hm * (s - f) / (half - f) : s < land ? isle.hm : s < t ? isle.hm + (D - isle.hm) * (s - land) / (t - land) : D; };
  return { stair: { foot: [STAIR[0] - 1, jp], base: [STAIR[0] - .1, jp], top: [X[0] + .9, jp], rise }, late() { const seen = new Set(); for (const [o, i] of backs) { o.setMatrixAt(i, none); seen.add(o); } for (const o of seen) o.instanceMatrix.needsUpdate = true; } };
}

// ── 圓山：兩排圓柱夾著紅色大樑，深灰弧形樑、米色浪板、屋脊天窗，月台門上有黃色警語 ──
function yuanshan({ T, scene, world, end, reach, root }) {
  const find = ruler(T, world, Math.ceil(reach) + 30), K = maker(T, world), M = end.w / 2, L = [M - 2.2, M + 2.2], body = root.children.filter(o => / body$/.test(o.name) && !/leaf/.test(o.name)), posts = [];
  const top = j => 6.5 - 2.3 * Math.pow(Math.min(1, Math.abs(j - M) / 9), 1.35), TIP = [M - 8.9, M + 8.9], span = [1e9, -1e9];
  for (const o of body) strip(T, o, find, (a, b) => { if (a[2] < .6 && b[2] > 2.9 && b[0] - a[0] < .9 && Math.abs((a[1] + b[1]) / 2 - M) < .6 && b[1] - a[1] + b[0] - a[0] > .28) posts.push((a[0] + b[0]) / 2); return false; });
  const by = s => posts.some(p => Math.abs(p - s) < .5);
  for (const o of root.children.filter(o => body.includes(o) || / lamp$/.test(o.name))) strip(T, o, find, (a, b) => {
    const wide = b[0] - a[0] > .14 || b[1] - a[1] > .14, s = (a[0] + b[0]) / 2, j = (a[1] + b[1]) / 2;
    if (a[2] > 3.3 || wide && a[2] > 2.2 && b[2] > 3.4) { if (b[0] - a[0] < 30) { span[0] = Math.min(span[0], a[0]); span[1] = Math.max(span[1], b[0]); } return true; }
    return Math.abs(j - M) < .6 && b[1] - a[1] < 1 && b[0] - a[0] < 1 && b[2] > .04 && by(s);
  });
  const S0 = Math.max(span[0], -reach - 6), S1 = Math.min(span[1], reach + 6), DARK = 0x474d52, STONE = 0xc9c7bf, RED = 0xc31d29;
  // 屋面
  { const n = Math.ceil((S1 - S0) / 5.2), J = []; for (let i = 0; i <= 12; i++) J.push(TIP[0] + (TIP[1] - TIP[0]) * i / 12); J.push(M - .6, M + .6); J.sort((a, b) => a - b); const rows = J.filter((j, i) => !i || j - J[i - 1] > .01);
    for (let i = 0; i < n; i++) { const a = S0 + (S1 - S0) * i / n, b = S0 + (S1 - S0) * (i + 1) / n; for (let k = 1; k < rows.length; k++) { const p = rows[k - 1], q = rows[k], sky = Math.abs((p + q) / 2 - M) < .59; K.quad([a, p, top(p)], [a, q, top(q)], [b, q, top(q)], [b, p, top(p)], 0xffffff, sky ? 'sky' : 'deck', [[p / .42, 0], [q / .42, 0], [q / .42, 1], [p / .42, 1]]); if (!sky) K.quad([a, p, top(p) + .09], [a, q, top(q) + .09], [b, q, top(q) + .09], [b, p, top(p) + .09], 0x8d9294); } }
    for (const j of TIP) K.box(S0, S1, j - .05, j + .05, top(j) - .14, top(j) + .12, DARK); }
  // 弧樑：外側深灰、越往外越薄；屋脊兩邊是淺灰的人字樑
  const line = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const j = a + (b - a) * i / n; return [j, top(j) - .02]; });
  const first = Math.ceil(S0 / 2.6) * 2.6 + .01; for (let s = first; s < S1; s += 2.6) { K.rib(s, .24, line(L[0] + .3, TIP[0], 6), j => .52 - .34 * (L[0] - j) / (L[0] - TIP[0]), DARK); K.rib(s, .24, line(L[1] - .3, TIP[1], 6), j => .52 - .34 * (j - L[1]) / (TIP[1] - L[1]), DARK); K.rib(s, .26, [[L[0], top(L[0]) - .02], [M, top(M) - .1], [L[1], top(L[1]) - .02]], () => .34, 0x9da2a3); }
  // 圓柱、橫樑與紅色大樑
  const cols = []; for (let s = -62.4; s < 63; s += 10.4) if (s > S0 + 1 && s < S1 - 1) cols.push(s);
  for (const s of cols) { for (const j of L) { K.tube(s, j, 0, 3.2, .35, .35, STONE, 'round', 20); K.tube(s, j, 0, .14, .37, .37, 0x8c8b86, 'solid', 20); K.box(s - .16, s + .16, j - .16, j + .16, 3.7, top(j), DARK); } K.box(s - .32, s + .32, L[0] - .62, L[1] + .62, 3.14, 3.72, STONE); }
  for (const j of L) { K.box(S0 + .6, S1 - .6, j - .2, j + .2, 3.2, 3.96, RED);
    for (let s = -57.2; s < 58; s += 10.4) if (s > S0 + 4 && s < S1 - 4) for (const k of [-1, 1]) { const J = j + k * .212, d = 2.35 * k * end.side; K.quad([s - d, J, 3.25], [s + d, J, 3.25], [s + d, J, 3.91], [s - d, J, 3.91], 0xffffff, 'name', [[0, 0], [1, 0], [1, 1], [0, 1]]); } }
  // 靠月台邊那一排燈槽，掛在弧樑下面
  for (const j of [1.25, end.w - 1.25]) { const h = top(j) - .62; K.box(S0 + 1, S1 - 1, j - .17, j + .17, h, h + .09, 0xaeb3b4); for (let s = Math.ceil(S0) + 1.5; s < S1 - 2; s += 1.5) K.box(s, s + 1.24, j - .07, j + .07, h - .03, h, 0xfff6e2, 'glow'); }

  const sheet = picture(T, 64, 8, (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); for (const [p, c] of [[0, '#cbc5b4'], [.42, '#d6d1c2'], [.5, '#8f8a7d'], [.58, '#a39e90'], [.9, '#aaa597'], [1, '#cbc5b4']]) g.addColorStop(p, c); x.fillStyle = g; x.fillRect(0, 0, w, h); }, true);
  const name = picture(T, 1024, 144, (x, w, h) => { x.fillStyle = '#c31d29'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.roundRect(252, 24, 92, 96, 18); x.stroke(); x.textAlign = 'center'; x.font = `700 40px ${FONT}`; x.fillText('R', 298, 66); x.fillText('14', 298, 106); x.textAlign = 'left'; x.font = `600 82px ${FONT}`; x.fillText('圓山', 384, 101); x.font = `500 44px ${FONT}`; x.fillText('YUANSHAN', 572, 97); });
  const both = { vertexColors: true, side: T.DoubleSide }, solid = new T.MeshLambertMaterial(both), g = K.build({ solid, round: solid, glow: new T.MeshBasicMaterial(both), deck: new T.MeshLambertMaterial({ ...both, map: sheet, emissive: 0x2a2822 }), sky: new T.MeshLambertMaterial({ ...both, color: 0xdfe9ec, emissive: 0x3a4246 }), name: new T.MeshLambertMaterial({ ...both, map: name, emissive: 0x2a0507 }) });
  { // 圓柱用平滑的法線
    const m = g.children.find(o => / round$/.test(o.name)), P = m.geometry.attributes.position, N = m.geometry.attributes.normal, v = new T.Vector3(), q = [0, 0, 0]; for (let i = 0; i < P.count; i++) { find(v.fromBufferAttribute(P, i), q); const s = cols.reduce((a, c) => Math.abs(c - q[0]) < Math.abs(a - q[0]) ? c : a, cols[0]), j = q[1] < M ? L[0] : L[1]; world(s, j, 0, v); const x = P.getX(i) - v.x, z = P.getZ(i) - v.z, l = Math.hypot(x, z); if (l > .2) N.setXYZ(i, x / l, 0, z / l); } }
  scene.add(g); return { ...stickers({ T, scene, root, find, end }), rain: { wide: end.w, eave: TIP, lamps: [1.25, end.w - 1.25], roof: top(1.25) - .65 } };
}
// 月台門上緣的黃色警語貼紙，貼在門扇上、跟著門開關
export function stickers({ T, scene, root, find, end }) {
  const map = picture(T, 1024, 132, (x, w, h) => { x.fillStyle = '#f3d012'; x.fillRect(0, 0, w, h); x.fillStyle = '#1d1d1b'; x.textAlign = 'center'; for (const [c, a, b] of [[256, '小心月台間隙', 'Mind the platform gap'], [768, '關門時勿強行進出', 'Please stay clear of closing doors']]) { x.font = `700 56px ${FONT}`; x.fillText(a, c, 66); x.font = `600 27px ${FONT}`; x.fillText(b, c, 108); } });
  const mat = new T.MeshLambertMaterial({ map, side: T.DoubleSide, emissive: 0x2c2604 }), items = [], v = new T.Vector3(), done = new Set();
  const attach = (o, way) => {
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? 4 : 6, Q = []; o.updateWorldMatrix(true, false);
    for (let i = 0; i + n <= P.count; i += n) { const c = Array.from({ length: n }, (_, k) => ({ i: i + k, q: [...find(v.fromBufferAttribute(P, i + k).applyMatrix4(o.matrixWorld), [0, 0, 0])] })), S = c.map(t => t.q[0]), H = c.map(t => t.q[2]), s0 = Math.min(...S), s1 = Math.max(...S), h0 = Math.min(...H), h1 = Math.max(...H); if (h1 - h0 < .5 || s1 - s0 < .3) continue; const at = (s, h) => c.reduce((a, t) => Math.hypot(t.q[0] - s, t.q[2] - h) < Math.hypot(a.q[0] - s, a.q[2] - h) ? t : a).i; Q.push({ a: at(s0, h0), b: at(s1, h0), d: at(s0, h1), lo: (h1 - .3 - h0) / (h1 - h0), hi: (h1 - .05 - h0) / (h1 - h0), s: (s0 + s1) / 2 }); }
    if (!Q.length) return; Q.sort((x, y) => x.s - y.s); const g = new T.BufferGeometry(), A = new T.BufferAttribute(new Float32Array(Q.length * 12), 3), U = [], X = []; A.setUsage(T.DynamicDrawUsage);
    const right = end.side * way; Q.forEach((q, k) => { const u = (k % 2 === 0) === (right > 0) ? 0 : .5, w = right > 0 ? [u, u + .5] : [u + .5, u]; U.push(w[0], 0, w[1], 0, w[1], 1, w[0], 1); X.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
    g.setAttribute('position', A); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(X); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(Q.length * 12), 3));
    const m = new T.Mesh(g, mat); m.name = '月台門貼紙'; m.frustumCulled = false; o.add(m);
    // 往月台裡面那一側浮出一點點
    const c = new T.Vector3().fromBufferAttribute(P, Q[0].a).applyMatrix4(o.matrixWorld), e = new T.Vector3().fromBufferAttribute(P, Q[0].b).applyMatrix4(o.matrixWorld), z = new T.Vector3(e.z - c.z, 0, c.x - e.x).normalize(), here = find(c.clone(), [0, 0, 0])[1], there = find(c.clone().addScaledVector(z, .2), [0, 0, 0])[1]; if ((there - here) * way < 0) z.negate(); const inv = o.matrixWorld.clone().invert(), out = z.clone().transformDirection(inv); for (let i = 0; i < Q.length * 4; i++) g.attributes.normal.setXYZ(i, out.x, out.y, out.z);
    const E = new T.Vector3(), F = new T.Vector3(), G = new T.Vector3(); let last = NaN;
    items.push(() => { const key = P.getX(Q[Q.length >> 1].a) + P.getZ(Q[Q.length >> 1].a) * 3; if (key === last) return; last = key; Q.forEach((q, k) => { E.fromBufferAttribute(P, q.a); F.fromBufferAttribute(P, q.b).sub(E); G.fromBufferAttribute(P, q.d).sub(E); [[.03, q.lo], [.97, q.lo], [.97, q.hi], [.03, q.hi]].forEach(([u, w], i) => A.setXYZ(k * 4 + i, E.x + F.x * u + G.x * w + out.x * .02, E.y + F.y * u + G.y * w, E.z + F.z * u + G.z * w + out.z * .02)); }); A.needsUpdate = true; });
  };
  return { frame() { if (done.size < 2) for (const o of root.children) { const way = / leaf-glass$/.test(o.name) ? 1 : o.name === '另一側門扇' && o.material.isMeshBasicMaterial ? -1 : 0; if (way && !done.has(way)) { done.add(way); attach(o, way); } } for (const f of items) f(); } };
}

export const dress = { dali, yuanshan };
