// 泡在水裡的馬路。河道是最後才往下挖的，只替高架橋把高度補回來，貼地的馬路會跟著地面沉下去。這裡照頁面的順序（山坡 → 河水）重算地面，
// 找出路面低於水面的路段再修：一般馬路與過河的短段改成橋列；魚塭堤上的長小路把底下的地面墊成堤；畫在海裡的小路拿掉。
// 結果寫回 ride/runtime/modules/rivers/river93/*.json（橋列在鍵名「路」底下），頁面由 river93.js 換上。
// RIDE_ROADS_DATA=<輸入資料夾> node scripts/ride-roads/wet.mjs <圖磚夾> [--write]　不帶 --write 只量測，軌道 350 公尺內還有泡水的馬路、150 公尺內有懸在半空的水面就以非零結束
// 圖磚、河水（build_ride_rivers.mjs）或山坡（build_ride_slopes.mjs）換版後，最後都要帶 --write 重跑一次；重跑不會疊加。
import fs from 'node:fs'; import zlib from 'node:zlib';
import { bil, tri, load, rails, cut, road, W as ROOT } from './base.mjs';
const SEA = .36; // 車包海面的高度
const GONE = 40000; // 拿掉的房子往旁邊搬 10 公里（座標單位 0.25 公尺），超出車包畫房子的距離
const CLEAR = .7, SLOPE = .06, STEP = 4;
const OPEN = .62, FAR = 420, LONG = 90; // 離軌道多遠以內才補；窄路連續泡水超過 LONG 公尺，多半是河床裡的便道，只墊到高過水面，不補成高橋

// 這一點的水面高，沒有水是 null。判斷方式跟 river93.js 鋪水面、車包沉海面一樣
function water(t, x, y) {
  const u = Math.min(63.99999, Math.max(0, x / 20)), v = Math.min(63.99999, Math.max(0, y / 20)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = i + j * 65;
  const q = a + b <= 1 ? [[k, 1 - a - b], [k + 1, a], [k + 65, b]] : [[k + 66, a + b - 1], [k + 65, 1 - a], [k + 1, 1 - b]];
  let g = 0, w = 0; for (const [c, m] of q) { g += t.uncut[c] * m; w += t.w ? t.w[c] * m : NaN; }
  const s = w === w ? w : g < SEA ? SEA : null;
  return s != null && tri(t.h, x, y) < s ? s : null;
}

// 周圍 100 公尺有幾成是水
function around(M, x, y) {
  let n = 0, m = 0; for (let a = -100; a <= 100; a += 20) for (let b = -100; b <= 100; b += 20) { if (a * a + b * b > 1e4) continue; const e = Math.floor((x + a) / 1280), f = Math.floor((y + b) / 1280), t = M.get('E' + e + '_N' + f); if (!t) continue; m++; if (water(t, x + a - e * 1280, y + b - f * 1280) != null) n++; }
  return n / (m || 1);
}

// M：河水挖過的圖磚（uncut 新地面、h／hT 壓過軌道旁的新地面、h0 壓過軌道旁的舊地面、w 水位）；R：軌道索引；road：base.mjs 的 road
function lift(M, R, nodes) {
  const X = [], Y = [], T = [], B = [], O = [], rowOf = [], S = [], at = new Map(), rows = [], key = (x, y) => Math.round(x * 2) + ':' + Math.round(y * 2);
  const wet = [], decks = new Map(), cell = (x, y) => Math.floor(x / 24) + Math.floor(y / 24) * 1e6;
  const touch = new Set(); for (const t of M.values()) if (t.w || t.uncut.some(v => v < 0)) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) touch.add('E' + (t.i + a) + '_N' + (t.j + b));
  for (const t of M.values()) {
    if (!touch.has(t.id)) continue;
    t.d[3].forEach((k, n) => {
      const E = k[0] < 0 ? 3 : 2, v = Math.abs(k[0]) * .05, deck = E === 3 && k.some((q, o) => o > 0 && o % 3 === 0 && q >= 12);
      if (deck) { // 原本就有的橋面，記下範圍與高度
        const L = road(t, k, R).L; for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], s = { x: t.E + a.x, y: t.N + a.y, dx: b.x - a.x, dy: b.y - a.y, z: a.top, dz: b.top - a.top, v }; for (const c of new Set([cell(s.x, s.y), cell(s.x + s.dx, s.y + s.dy), cell(s.x + s.dx / 2, s.y + s.dy / 2)])) (decks.get(c) || decks.set(c, []).get(c)).push(s); }
        return;
      }
      const row = { t, n, k, E, v, a: X.length };
      for (let q = 1; q + 1 < k.length; q += E) {
        const x1 = k[q] * .25, y1 = k[q + 1] * .25, i0 = X.length - 1, first = q === 1, x0 = first ? x1 : X[i0] - t.E, y0 = first ? y1 : Y[i0] - t.N, m = first ? 1 : Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / STEP));
        for (let z = 1; z <= m; z++) { const x = x0 + (x1 - x0) * z / m, y = y0 + (y1 - y0) * z / m; X.push(t.E + x); Y.push(t.N + y); B.push(bil(t.h, x, y) + .22); O.push(bil(t.h0, x, y) + .22); T.push(-1e9); rowOf.push(rows.length); }
        const i = X.length - 1, c = key(X[i], Y[i]); (at.get(c) || at.set(c, []).get(c)).push(i);
      }
      row.b = X.length; rows.push(row);
    });
  }
  const over = (x, y, hx, hy, z) => { // 上面已經有同方向的橋面
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const s of decks.get(cell(x + a * 24, y + b * 24)) || []) {
      const l = Math.hypot(s.dx, s.dy) || 1, u = Math.max(0, Math.min(1, ((x - s.x) * s.dx + (y - s.y) * s.dy) / (l * l)));
      if (Math.hypot(x - s.x - s.dx * u, y - s.y - s.dy * u) < 2 && Math.abs(hx * s.dx + hy * s.dy) / l > .9 && s.z + s.dz * u > z - .3 && s.z + s.dz * u < z + 6) return true;
    }
    return false;
  };
  const N = X.length, cover = new Uint8Array(N), low = new Uint8Array(N), open = new Uint8Array(N), W = new Float32Array(N), gone = new Float32Array(N).fill(1e9), heap = []; for (let i = 0; i < N; i++) S.push(0);
  for (const r of rows) for (let i = r.a; i < r.b; i++) {
    const p = Math.max(r.a, i - 1), q = Math.min(r.b - 1, i + 1), l = Math.hypot(X[q] - X[p], Y[q] - Y[p]) || 1, hx = (X[q] - X[p]) / l, hy = (Y[q] - Y[p]) / l, x = X[i] - r.t.E, y = Y[i] - r.t.N;
    let w = null; for (const o of [0, -r.v, r.v]) { const a = x - hy * o, b = y + hx * o; if (a < 0 || b < 0 || a > 1280 || b > 1280) continue; const z = water(r.t, a, b); if (z != null && (w == null || z > w)) w = z; }
    if (w == null || B[i] > w + .12 || !R.near(X[i], Y[i], FAR, true)) continue;
    S[i] = 1; W[i] = w;
    if (over(X[i], Y[i], hx, hy, w)) cover[i] = 1;
  }
  // 同一段連續泡水的路有多長（跨圖磚、跨路口一起算）
  const run = new Float32Array(N), seen = new Uint8Array(N);
  for (let i0 = 0; i0 < N; i0++) {
    if (!S[i0] || seen[i0]) continue; const st = [i0], all = []; let len = 0; seen[i0] = 1;
    while (st.length) { const i = st.pop(), r = rows[rowOf[i]]; all.push(i); for (const j of [i - 1, i + 1, ...at.get(key(X[i], Y[i])) || []]) if (j >= 0 && j < N && S[j] && !seen[j] && (rowOf[j] === rowOf[i] || Math.hypot(X[j] - X[i], Y[j] - Y[i]) < 1)) { seen[j] = 1; len += Math.hypot(X[j] - X[i], Y[j] - Y[i]); st.push(j); } }
    // 魚塭、大片水面才把路底下墊成堤，河道墊了會被堵住
    let sum = 0; for (const i of all) sum += around(M, X[i], Y[i]);
    for (const i of all) { run[i] = len; open[i] = sum / all.length > OPEN ? 1 : 0; }
  }
  for (let i = 0; i < N; i++) if (S[i] && !cover[i]) { const r = rows[rowOf[i]]; if (r.v <= 3.05 && run[i] > LONG && bil(r.t.raw, X[i] - r.t.E, Y[i] - r.t.N) < SEA) { cover[i] = 1; continue; } low[i] = rows[rowOf[i]].v <= 3.05 && run[i] > LONG ? 1 : 0; T[i] = low[i] ? W[i] + CLEAR : Math.max(O[i], W[i] + CLEAR); heap.push(i); }
  // 往兩頭與路口接出去：河道挖低的地方回到原來的路面，再用緩坡落回地面
  if (nodes) { for (let i = 0; i < N; i++) if (low[i] && S[i] && open[i]) nodes(X[i], Y[i], rows[rowOf[i]].v, W[i]); return null; }
  // gone：離泡水的那一點多遠。只有緊鄰的 40 公尺回到原來的高度，再遠就照緩坡下來
  for (const i of heap) gone[i] = 0;
  const say = (j, i, d) => { const g = S[j] ? 0 : gone[i] + d; let z = T[i] - SLOPE * d; if (!low[i] && !low[j] && g < 40 && O[j] - B[j] > .15) z = Math.max(z, Math.min(O[j], T[i] + .14 * d)); if (z > T[j] + .01 && z > B[j] + .12) { T[j] = z; gone[j] = Math.min(gone[j], g); if (low[i] && !S[j]) low[j] = 1; heap.push(j); } };
  while (heap.length) {
    const i = heap.pop(), r = rows[rowOf[i]];
    for (const j of [i - 1, i + 1]) if (j >= r.a && j < r.b && !cover[j]) say(j, i, Math.hypot(X[j] - X[i], Y[j] - Y[i]));
    for (const j of at.get(key(X[i], Y[i])) || []) if (j !== i && !cover[j]) say(j, i, 0);
  }
  const out = new Map, stat = { 補橋: 0, 補橋公尺: 0, 拿掉重複: 0, 貼近軌道略過: 0 };
  const f = v => Math.round(v * 100) / 100;
  for (const r of rows) {
    const { t, k, E, v } = r, up = i => T[i] > B[i] + .12 && !cover[i] ? 1 : cover[i] ? 2 : 0; let any = 0;
    const st = []; for (let i = r.a; i < r.b; i++) { const s = up(i); st.push(s); any |= s; }
    if (!any) continue;
    // 離軌道太近、又高過軌面下 1.4 公尺的橋面，車包會抬到軌道上方，那幾點維持原樣
    for (let i = r.a; i < r.b; i++) if (st[i - r.a] === 1) { const q = R.near(X[i], Y[i], 13 + v, true); if (q && q.y != null && T[i] > q.y - 1.6) { const z = q.y - 1.6; if (z > B[i] + .12) T[i] = z; else { st[i - r.a] = 0; stat.貼近軌道略過++; } } }
    const verts = new Map; { let i = r.a, q = 1; for (; q + 1 < k.length; q += E) { while (i < r.b && Math.hypot(X[i] - t.E - k[q] * .25, Y[i] - t.N - k[q + 1] * .25) > .02) i++; verts.set(i, q); } }
    const list = []; let flat = null;
    const px = i => f((X[i] - t.E) * 4), py = i => f((Y[i] - t.N) * 4), end = () => { if (flat && flat.length > E + 1) list.push(flat); flat = null; };
    for (let i = r.a + 1; i < r.b; i++) {
      const s = Math.max(st[i - 1 - r.a] === 1 || st[i - r.a] === 1 ? 1 : 0, st[i - 1 - r.a] === 2 && st[i - r.a] === 2 ? 2 : 0);
      if (s === 0) { if (!flat) { flat = [k[0], px(i - 1), py(i - 1)]; if (E === 3) flat.push(0); } if (verts.has(i) || i === r.b - 1 || st[i - r.a] || (i + 1 < r.b && st[i + 1 - r.a])) { flat.push(px(i), py(i)); if (E === 3) flat.push(k[verts.get(i) + 2] || 0); } continue; }
      end(); if (s === 2) { stat.拿掉重複++; continue; }
      const L = [i - 1]; while (i < r.b && (st[i - 1 - r.a] === 1 || st[i - r.a] === 1)) L.push(i++); i--;
      // 車包替橋列算高度：離這條軌道夠遠的台鐵橋列照壓過的地面，其他照沒壓過的地面
      const q0 = R.near(X[L[0]], Y[L[0]], 60, true), g = q0?.id.startsWith('tra-') ? t.hT : t.uncut, h = L.map(j => Math.max(0, f(((T[j] > B[j] ? T[j] : B[j]) - .22 - bil(g, X[j] - t.E, Y[j] - t.N)) * 10)));
      // 太平的一段只留 10 公尺一點
      const keep = [0]; for (let a = 1; a < L.length - 1; a++) { const b = keep.at(-1), d = Math.hypot(X[L[a + 1]] - X[L[b]], Y[L[a + 1]] - Y[L[b]]); let ok = d < 9.5 && d > .01; for (let c = b + 1; ok && c <= a; c++) { const u = Math.hypot(X[L[c]] - X[L[b]], Y[L[c]] - Y[L[b]]) / d; if (Math.abs(X[L[b]] + (X[L[a + 1]] - X[L[b]]) * u - X[L[c]]) + Math.abs(Y[L[b]] + (Y[L[a + 1]] - Y[L[b]]) * u - Y[L[c]]) > .1 || Math.abs(h[b] + (h[a + 1] - h[b]) * u - h[c]) > .6) ok = false; } if (!ok) keep.push(a); }
      keep.push(L.length - 1);
      const o = [-Math.abs(k[0])]; for (const a of keep) o.push(px(L[a]), py(L[a]), h[a]);
      if (!o.some((q, a) => a && a % 3 === 0 && q >= 12)) o.push(o.at(-3), o.at(-2), 12); // 同一點再寫一次高度 12：車包只拿它認出這是橋列，不會多畫一段
      list.push(o); stat.補橋++; for (let a = 1; a < L.length; a++) stat.補橋公尺 += Math.hypot(X[L[a]] - X[L[a - 1]], Y[L[a]] - Y[L[a - 1]]);
    }
    end(); (out.get(t.id) || out.set(t.id, []).get(t.id)).push([r.n, ...list]);
  }
  // 原本就有的橋面低過水面的，抬到高過水面，兩頭用緩坡接回
  stat.抬高舊橋 = 0;
  for (const t of M.values()) t.d[3].forEach((k, n) => {
    if (k[0] >= 0 || !k.some((q, o) => o > 0 && o % 3 === 0 && q >= 12)) return;
    const L = road(t, k, R).L, wl = L.map(p => water(t, p.x, p.y)); if (!L.some((p, i) => wl[i] != null && p.top < wl[i] + .05 && R.near(t.E + p.x, t.N + p.y, FAR, true))) return;
    const add = L.map((p, i) => wl[i] == null ? 0 : Math.max(0, wl[i] + CLEAR - p.top));
    for (let i = 1; i < L.length; i++) add[i] = Math.max(add[i], add[i - 1] - SLOPE * L[i].len); for (let i = L.length - 2; i >= 0; i--) add[i] = Math.max(add[i], add[i + 1] - SLOPE * L[i + 1].len);
    const o = [k[0]]; L.forEach((p, i) => o.push(f(p.x * 4), f(p.y * 4), f((p.lift + add[i]) * 10))); if (!o.some((q, a) => a && a % 3 === 0 && q >= 12)) o.push(o.at(-3), o.at(-2), 12);
    (out.get(t.id) || out.set(t.id, []).get(t.id)).push([n, o]); stat.抬高舊橋++;
  });
  stat.補橋公尺 = Math.round(stat.補橋公尺);
  return { out, stat };
}

// ───── 照頁面的順序重算地面 ─────
const DIR = ROOT + '/ride/runtime/modules/rivers/river93/', ground = (H, L) => Float32Array.from(H, (h, k) => !L[k] && h < 95 ? -1.2 : Math.max(.67, h * .1));
function slopes(M) { // ride/runtime/modules/ground/slopes.js
  const text = fs.readFileSync(ROOT + '/ride/runtime/modules/ground/slopes.js', 'utf8'), D = JSON.parse(text.match(/const DATA = (\{[^}]*\});/)[1]); let bad = 0;
  for (const id in D) { const t = M.get(id); if (!t) continue; const H = t.d[0], row = Buffer.from(D[id], 'base64'); if (H.reduce((a, b) => a * 31 + b & 0xffffff, 0) !== (row[0] << 16 | row[1] << 8 | row[2])) { bad++; continue; } for (let i = 3, k = 0; i < row.length; i += 2) H[k += row[i]] += (row[i + 1] << 24 >> 24) * 10; }
  if (bad) throw Error('山坡有 ' + bad + ' 塊對不上圖磚，先重跑 build_ride_slopes.mjs');
}
const lkey = L => { let h = 2166136261; for (let k = 0; k < 4225; k++) h = Math.imul(h ^ L[k], 16777619); return h >>> 0; };
function unpack(t, packed) {
  const b = zlib.inflateRawSync(Buffer.from(packed, 'base64')), code = new Uint8Array(4225), lv = new Int32Array(4225), dh = new Int32Array(4225); let p = 4;
  if (lkey(t.d[1]) !== b.readUInt32BE(0)) throw Error('河水對不上圖磚 ' + t.id + '，先重跑 build_ride_rivers.mjs');
  const next = () => { let x = 0, s = 0, c; do { c = b[p++]; x |= (c & 127) << s; s += 7; } while (c & 128); return x & 1 ? -(x + 1) / 2 : x / 2; };
  for (let k = 0; k < 4225;) { const n = next(), c = b[p++]; code.fill(c, k, k + n); k += n; }
  for (let k = 0, w = 0; k < 4225; k++) { const c = code[k]; if (!c || c === 7) continue; if (c > 2) lv[k] = w += next(); if (c !== 6) dh[k] = next(); }
  t.river = { code, lv, dh };
}
function pack(t) {
  const { code, lv, dh } = t.river, b = [...Buffer.alloc(4)], s = lkey(t.d[1]); [24, 16, 8, 0].forEach((q, i) => b[i] = s >>> q & 255);
  const v = x => { x = x < 0 ? -2 * x - 1 : 2 * x; while (x > 127) { b.push(x & 127 | 128); x >>= 7; } b.push(x); };
  for (let k = 0; k < 4225;) { let m = k; while (m < 4225 && code[m] === code[k]) m++; v(m - k); b.push(code[k]); k = m; }
  for (let k = 0, w = 0; k < 4225; k++) { const c = code[k]; if (!c || c === 7) continue; if (c > 2) { v(lv[k] - w); w = lv[k]; } if (c !== 6) v(dh[k]); }
  return zlib.deflateRawSync(Buffer.from(b), { level: 9 }).toString('base64');
}
function flood(t) { // river93.js 的 fix()
  const H = t.d[0].slice(), L = t.d[1].slice(), was = ground(H, L); t.raw = was; t.w = null;
  if (t.river) {
    const { code, lv, dh } = t.river; t.w = new Float32Array(4225).fill(NaN);
    for (let k = 0; k < 4225; k++) { const c = code[k]; if (!c) { if (L[k] === 0 && H[k] >= 95) L[k] = 1; continue; } if (c > 5) H[k] = L[k] = 0; if (c === 7) continue; if (c > 2) t.w[k] = lv[k] / 10; if (c === 6) continue; if (c === 5) { H[k] += dh[k]; if (!L[k]) L[k] = 35; continue; } if (c > 2) H[k] = lv[k] - dh[k]; else H[k] += dh[k]; L[k] = c & 1 ? 34 : 35; if (H[k] < 7 && c > 2 && H[k] < lv[k]) H[k] = L[k] = 0; }
  }
  const now = ground(H, L), diff = now.map((h, k) => h - was[k]); t.uncut = now; t.h = now.slice(); t.hT = now.slice(); t.h0 = was.slice();
  t.now = t.d[3].map(q => { if (q[0] >= 0 || (q.length - 1) % 3 || !q.some((z, i) => i > 2 && i % 3 === 0 && z >= 12)) return q; const o = q.slice(); for (let i = 1; i < q.length; i += 3) { if (q[i] < 0 || q[i] > 5120 || q[i + 1] < 0 || q[i + 1] > 5120) return q; const d = bil(diff, q[i] / 4, q[i + 1] / 4) * 10; if (Math.abs(d) > .4) o[i + 2] = Math.max(Math.min(q[i + 2], 12), Math.round((q[i + 2] - d) * 100) / 100); } return o; });
}
function ready(M, R) {
  for (const t of M.values()) flood(t);
  const old = new Map([...M].map(([id, t]) => [id, { ...t, h: t.h0, hT: t.h0.slice() }])); cut(old, R); cut(M, R);
  for (const t of M.values()) { t.rows = t.d[3]; t.d = [t.d[0], t.d[1], t.d[2], t.now, ...t.d.slice(4)]; }
}
const reset = M => { for (const t of M.values()) t.d = [t.d[0], t.d[1], t.d[2], t.rows, ...t.d.slice(4)]; };
// 路面低於水面、上面也沒有橋面的路段，離軌道 far 公尺內
function drowned(M, R, far = 350) {
  const out = [];
  for (const t of M.values()) {
    if (!t.w && !t.uncut.some(v => v < 0)) continue; const decks = [];
    const L = t.d[3].map(k => road(t, k, R)); for (const r of L) if (r.b) for (let i = 1; i < r.L.length; i++) decks.push([r.L[i - 1], r.L[i], r.v]);
    const over = (x, y, w) => decks.some(([a, b, v]) => { const dx = b.x - a.x, dy = b.y - a.y, u = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a.x - dx * u, y - a.y - dy * u) < v + .5 && a.top + (b.top - a.top) * u > w - .05; });
    L.forEach((r, n) => { let run = null; const end = () => { if (run && run.len > 6) { const x = t.E + run.x / run.c, y = t.N + run.y / run.c, q = R.near(x, y, far, true); if (q) out.push({ id: t.id, n, deck: r.b, wide: +(2 * r.v).toFixed(1), len: Math.round(run.len), dep: +run.dep.toFixed(2), x: Math.round(x), y: Math.round(y), line: q.id, s: Math.round(q.s), d: Math.round(q.d) }); } run = null; };
      for (let i = 1; i < r.L.length; i++) { const a = r.L[i - 1], b = r.L[i], m = Math.max(1, Math.ceil(b.len / 5)); for (let z = 1; z <= m; z++) { const x = a.x + (b.x - a.x) * z / m, y = a.y + (b.y - a.y) * z / m, top = a.top + (b.top - a.top) * z / m, w = water(t, x, y); if (w != null && top < w && !over(x, y, w)) { run ??= { len: 0, dep: 0, x: 0, y: 0, c: 0 }; run.len += b.len / m; run.dep = Math.max(run.dep, w - top); run.x += x; run.y += y; run.c++; } else end(); } }
      end(); });
  }
  return out.sort((a, b) => b.len - a.len);
}
const say = (name, L) => console.log(name, L.length, '段', L.reduce((a, r) => a + r.len, 0), '公尺；離軌 150 公尺內', L.filter(r => r.d < 150).length, '段');
// 房子跟馬路撞在一起的：橋從房子中間穿過去的，把房子降到橋底下，低到放不下就拿掉；寬 6 公尺以上的馬路穿過去的小房子拿掉（房屋圖比馬路圖舊，多半已經拆了）。
// 圖磚裡的房子不能少列（門面資料照列號對），拿掉的寫 0，頁面把它搬到畫不到的地方。大樓、大片廠房與 4 公尺小路不動
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [e, f] = P[j]; if (b > y !== f > y && x < (e - a) * (y - b) / (f - b) + a) c = !c; } return c; };
function rings() { // house90.js 靠近軌道的房子另有修過的外框，照路線放
  const D = {}; for (const r of ['ride/runtime', 'ride/tra/runtime', 'ride/all/runtime']) { const d = `${ROOT}/${r}/modules/houses/data/r/`; if (fs.existsSync(d)) for (const f of fs.readdirSync(d)) { const x = fs.readFileSync(d + f, 'utf8'); D[f.slice(0, -3)] = JSON.parse(x.slice(x.indexOf('{'), x.lastIndexOf('}') + 1)); } } return D;
}
const ringOf = (v, md) => { const q = md?.ring || v.slice(2), P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i] * .25, q[i + 1] * .25]); return P; };
function houses(M, R) {
  const D = rings(), out = new Map, stat = { 房子降低: 0, 房子拿掉: 0, 降低但另有高度: 0 };
  for (const t of M.values()) {
    if (!R.near(t.E + 640, t.N + 640, 1330, true)) continue; const G = new Map;
    const near = t.d[2].map((v, n) => {
      const q = R.near(t.E + v[2] * .25, t.N + v[3] * .25, FAR, true); if (!q) return null; const md = D[q.id]?.[t.id]?.[n], P = ringOf(v, md), X = P.map(p => p[0]), Y = P.map(p => p[1]), a = Math.min(...X), b = Math.min(...Y), c = Math.max(...X), d = Math.max(...Y);
      const r = { n, P, a, b, c, d, md, area: (c - a) * (d - b), h: (md?.h ?? v[0]) * .1, low: tri(t.h, Math.min(1280, Math.max(0, X.reduce((e, f) => e + f) / P.length)), Math.min(1280, Math.max(0, Y.reduce((e, f) => e + f) / P.length))), len: 0, cap: 1e9, over: 0 };
      for (let i = Math.floor(a / 40); i <= Math.floor(c / 40); i++) for (let j = Math.floor(b / 40); j <= Math.floor(d / 40); j++) { const k = i + j * 99; (G.get(k) || G.set(k, []).get(k)).push(r); } return r;
    });
    for (const k of t.d[3]) {
      const r = road(t, k, R), len = new Map; if (r.v < 2.9 && !r.b) continue;
      for (let i = 1; i < r.L.length; i++) { const a = r.L[i - 1], b = r.L[i], m = Math.max(1, Math.ceil(b.len / 2)); for (let z = 0; z < m; z++) { const u = (z + .5) / m, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, under = a.top + (b.top - a.top) * u - 1.7; for (const h of G.get(Math.floor(x / 40) + Math.floor(y / 40) * 99) || []) if (x > h.a && x < h.c && y > h.b && y < h.d && (!r.b || h.low + h.h > under) && inside(h.P, x, y)) { const q = len.get(h) || len.set(h, [0, 1e9]).get(h); q[0] += b.len / m; q[1] = Math.min(q[1], under - h.low); } } }
      for (const [h, [l, cap]] of len) if (r.b ? l > 4 && r.v >= 2.9 && h.area < 6000 : l > 8 && h.h <= 15 && h.area <= 2500) h.cap = Math.min(h.cap, r.b ? cap : 0);
    }
    // 四角都在水裡的小棚子，還有墊不起來的海面上的小房子拿掉
    for (const h of near) if (h && h.area < 400 && h.P.every(p => p[0] >= 0 && p[1] >= 0 && p[0] <= 1280 && p[1] <= 1280 && water(t, ...p) != null)) { const x = h.P.reduce((a, p) => a + p[0], 0) / h.P.length, y = h.P.reduce((a, p) => a + p[1], 0) / h.P.length, w = water(t, x, y); if (w != null && w - tri(t.h, x, y) > .3 && (h.area < 100 || around(M, t.E + x, t.N + y) > OPEN)) h.cap = 0; }
    for (const h of near) if (h && h.cap < 1e8) {
      let z = h.cap >= 7 ? Math.max(6.9, h.cap - 3.2) : h.cap; z = z < 2.8 ? 0 : Math.round(z * 10); if (z && h.md?.h != null) { stat.降低但另有高度++; z = 0; }
      stat[z ? '房子降低' : '房子拿掉']++; (out.get(t.id) || out.set(t.id, []).get(t.id)).push([h.n, z]);
    }
  }
  return { out, stat };
}
const [dir, write] = process.argv.slice(2); if (!dir) throw Error('要給圖磚夾');
const M = load([dir]), R = rails(), files = new Map(fs.readdirSync(DIR).filter(f => /^\d+\.json$/.test(f)).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(DIR + f))]));
for (const t of M.values()) if (!fs.existsSync(`${dir}/${t.id}.bin`)) throw Error('圖磚夾缺 ' + t.id);
const rest = d => JSON.stringify(d.slice(2)).length, size = new Map([...M].map(([id, t]) => [id, rest(t.d)])); slopes(M);
for (const o of files.values()) for (const id in o) if (id !== '路') unpack(M.get(id), o[id]);
const swap = plan => { for (const [id, L] of plan) { const t = M.get(id), now = new Map(L.map(([n, ...r]) => [n, r])); t.d[3] = t.d[3].flatMap((r, n) => now.get(n) || [r]); } };
const drop = plan => { for (const [id, L] of plan) for (const [n, h] of L) { const r = M.get(id).d[2][n]; M.get(id).d[2][n] = h ? [h, ...r.slice(1)] : [r[0], r[1], ...r.slice(2).map((v, i) => v + GONE)]; } };
ready(M, R);
// 水面懸在半空：水面網格（river93.js 的鋪法）邊緣兩端都高過地面、外側的地又更低。接海淡出的格子看不見，不算
function floating(M, R) {
  const F = [];
  for (const t of M.values()) {
    if (!t.w) continue;
    const { w: W, h: Y } = t, C = t.river.code, E = new Map();
    for (let k = 0; k < 4160; k++) if (k % 65 < 64) for (const q of [[k, k + 1, k + 65], [k + 65, k + 1, k + 66]]) {
      const drawn = q.every(a => W[a] === W[a]) && q.some(a => W[a] > Y[a]);
      for (let z = 0; z < 3; z++) { const a = q[z], b = q[(z + 1) % 3], g = Math.min(a, b) * 4225 + Math.max(a, b); (E.get(g) || E.set(g, []).get(g)).push([drawn, q[(z + 2) % 3], a, b]); }
    }
    for (const L of E.values()) {
      if (L.length < 2 || L[0][0] === L[1][0]) continue;
      const [, c, a, b] = L.find(q => !q[0]), hang = Math.min(W[a] - Y[a], W[b] - Y[b]), lev = (W[a] + W[b]) / 2;
      if (!(hang > 2 && lev - Y[c] > .3) || C[a] === 6 && C[b] === 6) continue;
      const x = t.E + (a % 65 + b % 65) * 10, y = t.N + ((a / 65 | 0) + (b / 65 | 0)) * 10, n = R.near(x, y, 150, true);
      if (n) F.push({ line: n.id, s: Math.round(n.s), d: Math.round(n.d), 懸空: +hang.toFixed(1), x, y });
    }
  }
  return F.sort((a, b) => b.懸空 - a.懸空);
}
if (write !== '--write') {
  for (const o of files.values()) for (const id in o.路 || {}) if (o.路[id][0] !== size.get(id)) throw Error('補的橋對不上圖磚 ' + id + '，帶 --write 重跑');
  const L0 = [...files.values()].flatMap(o => Object.entries(o.路 || {})); swap(L0.map(([id, [, L]]) => [id, L])); drop(L0.map(([id, [, , L]]) => [id, L])); { const { out, stat } = houses(M, R); console.log('還跟馬路撞在一起的房子', [...out.values()].flat().length); if (out.size) { console.log(stat); process.exitCode = 1; } }
  const L = drowned(M, R); say('還泡在水裡', L); for (const r of L.slice(0, +process.env.TOP || 12)) console.log(JSON.stringify(r)); if (process.env.JSON_OUT) fs.writeFileSync(process.env.JSON_OUT, JSON.stringify(L)); const F = floating(M, R); console.log('懸在半空的水面邊', F.length); for (const r of F.slice(0, 5)) console.log(JSON.stringify(r)); process.exit(L.length || F.length ? 1 : process.exitCode || 0);
}
say('修之前', drowned(M, R));
// 長小路底下的格點墊到水面上 0.5 公尺。一個格點最多四塊圖磚共用，要一起改
let up = 0, dry = 0;
const raise = (x, y, v, w) => {
  for (const [a, b] of [[0, 0], [v, 0], [-v, 0], [0, v], [0, -v]]) { const X = (x + a) / 20, Y = (y + b) / 20, i = Math.floor(X), j = Math.floor(Y), low = X - i + Y - j <= 1;
    for (const [p, q] of low ? [[i, j], [i + 1, j], [i, j + 1]] : [[i + 1, j + 1], [i, j + 1], [i + 1, j]]) {
      const own = []; for (const e of new Set([p >> 6, p - 1 >> 6])) for (const n of new Set([q >> 6, q - 1 >> 6])) { const t = M.get('E' + e + '_N' + n); if (t) own.push([t, p - e * 64 + (q - n * 64) * 65]); }
      if (!own.length || own.some(([t]) => !t.river)) continue; const lv = Math.max(4, Math.round(w * 10));
      for (const [t, k] of own) { const g = t.river; if (t.uncut[k] >= w + .5 || t.raw[k] < SEA) continue; g.code[k] = 4; g.lv[k] = lv; g.dh[k] = Math.min(-5, lv - 9); up++; }
    } }
};
lift(M, R, raise);
// 正中央泡在開闊水面裡的房子，底下也墊起來；河岸邊的不動，墊了會截斷河道
for (const t of M.values()) if (t.river) for (const v of t.d[2]) {
  const P = ringOf(v), x = P.reduce((a, p) => a + p[0], 0) / P.length, y = P.reduce((a, p) => a + p[1], 0) / P.length; if (x < 0 || y < 0 || x > 1280 || y > 1280) continue;
  const w = water(t, x, y); if (w == null || w - tri(t.h, x, y) < .3 || !R.near(t.E + x, t.N + y, FAR, true) || around(M, t.E + x, t.N + y) <= OPEN) continue; dry++; for (const p of [[x, y], ...P]) raise(t.E + p[0], t.N + p[1], 0, w);
}
console.log('墊高格點', up, '房子', dry); reset(M); ready(M, R); const { out: plan, stat } = lift(M, R); console.log(stat); swap(plan); const H = houses(M, R); console.log(H.stat); drop(H.out);
for (const [n, o] of files) { delete o.路; const now = Object.fromEntries(Object.keys(o).map(id => [id, pack(M.get(id))])), p = Object.fromEntries([...new Set([...plan.keys(), ...H.out.keys()])].sort().filter(id => +id.split('_N')[1] >> 4 === +n).map(id => [id, [size.get(id), plan.get(id) || [], H.out.get(id) || []]])); if (Object.keys(p).length) now.路 = p; fs.writeFileSync(DIR + n + '.json', JSON.stringify(now).replace(/","/g, '",\n"')); }
say('修之後', drowned(M, R));
