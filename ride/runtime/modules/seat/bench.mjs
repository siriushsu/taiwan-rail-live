// 場景裡沒有椅子的車站，沿月台擺幾組四人座長椅。只放在前後左右都走得過去的空地上。
import { maker } from './dress.mjs';

const STEEL = 0xb9bfc3, DARK = 0x8d959a, GAP = .57;

export function addBenches({ T, scene, world, grid, side, wells, pits, at, wave, mid = 0 }) { // pits：照平面蓋的站，往樓下的梯井從哪到哪（這時還沒登記成不能走）； at：照實際平面，背靠背擺在這幾個位置；mid：貼著外側放的那幾張，從這裡往兩頭擺；wave：橫擺的波浪形石椅，沒有椅背，兩頭各坐一個人
  const K = maker(T, world), list = [], { free, width, reach, mark } = grid;
  const mouth = s => (wells || []).some(w => (w.s - s) * w.dir > -.5 && (w.s - s) * w.dir < 3.2) || (pits || []).some(([a, b]) => s > a - 2.4 && s < b + 2.4); // 樓梯口前面留空、梯井上不擺
  const roomy = (s, j, way) => { for (let a = -1.5; a <= 1.5; a += .25) for (const b of [-.5, -.25, 0, .25, .5]) if (!free(s + a, j + b)) return false; return [-.8, 0, .8].every(a => [.75, 1.1].every(b => free(s + a, j - way * b))); };
  const chair = (s, j, way, slim = false) => { // slim：窄月台，椅子前面少佔一點，人才過得去
    const f = -way; // 椅背在人的背後
    for (let i = 0; i < 4; i++) {
      const x = s + (i - 1.5) * GAP;
      K.box(x - .25, x + .25, j - .21, j + .21, .43, .46, STEEL);
      K.quad([x - .25, j - f * .21, .5], [x + .25, j - f * .21, .5], [x + .25, j - f * .29, .9], [x - .25, j - f * .29, .9], STEEL);
      K.quad([x - .25, j - f * .225, .5], [x + .25, j - f * .225, .5], [x + .25, j - f * .305, .9], [x - .25, j - f * .305, .9], DARK);
      list.push({ s: x, j, y: .46, w: .5, way });
    }
    for (let i = 0; i < 5; i++) { const x = s + (i - 2) * GAP; K.box(x - .02, x + .02, j - .2, j + .18, .63, .66, DARK); K.box(x - .015, x + .015, j - .015, j + .015, .46, .63, DARK); }
    K.box(s - 1.15, s + 1.15, j - .04, j + .04, .36, .43, DARK);
    for (const d of [-.8, .8]) { K.box(s + d - .035, s + d + .035, j - .03, j + .03, .04, .37, DARK); K.box(s + d - .035, s + d + .035, j - .24, j + .24, 0, .045, DARK); }
    mark(s - 1.2, s + 1.2, j - (slim ? .02 : .3), j + .3);
  };
  // 由站中心往兩頭找，每組至少隔 11 公尺；寬的月台背靠背，窄的一律面向本線
  const put = [];
  const ripple = s => { const m = width(s) / 2, L = 1.06, n = 22, P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * 2 - 1, a = Math.PI * 1.15, d = Math.atan2(.27 * a * Math.cos(t * a), L), c = [s + .27 * Math.sin(t * a), m + t * L]; return [-1, 1].map(k => [c[0] + k * .22 * Math.cos(d), c[1] - k * .22 * Math.sin(d)]); });
    for (let i = 0; i < n; i++) { const [a, b] = P[i], [c, d] = P[i + 1]; K.quad([...a, .45], [...b, .45], [...d, .45], [...c, .45], i % 8 === 7 ? 0x9a9c9d : 0xa9abac); for (const [p, q] of [[a, c], [d, b]]) K.quad([...p, 0], [...q, 0], [...q, .45], [...p, .45], 0x85888a); } for (const [p, q] of [P[0], P[n]]) K.quad([...p, 0], [...q, 0], [...q, .45], [...p, .45], 0x7c7f81);
    for (const k of [-1, 1]) list.push({ s: s + .27 * Math.sin(k * Math.PI * .92), j: m + k * (L - .22), y: .45, w: .5, way: -k }); mark(s - .5, s + .5, m - L, m + L); };
  for (const s of at || []) { const j = width(s) / 2; if (wave) { ripple(s); continue; } chair(s, j - .33, 1); chair(s, j + .33, -1); }
  if (!at) for (let d = 4; d < reach - 6 && put.length < 10; d += .5) for (const s of [d, -d]) {
    if (put.some(x => Math.abs(x - s) < 11) || mouth(s)) continue;
    const w = width(s);
    if (w > 5) { const j = w / 2; if (roomy(s, j - .4, 1) && roomy(s, j + .4, -1)) { chair(s, j - .33, 1); chair(s, j + .33, -1); put.push(s); } }
    else for (const j of [w - 1, w - 1.3, w / 2]) if (roomy(s, j, 1)) { chair(s, j, 1); put.push(s); break; }
  }
  // 太窄或太短的月台：椅子貼著外側放，人從前面過
  const cell = reach * 2 / grid.ns, open = (s, j) => j < width(s) - .02 && !grid.block[Math.floor((s + reach) / cell) * grid.nj + Math.floor(j / cell)], snug = (s, j) => { for (let a = -1.2; a <= 1.2; a += .2) for (const b of [-.24, 0, .2]) if (!open(s + a, j + b)) return false; return [-.8, 0, .8].every(a => free(s + a, j - .6)); };
  if (!list.length) for (let d = 3; d < reach - 1.8 + Math.abs(mid) && put.length < 6; d += .5) for (const s of [mid + d, mid - d]) {
    if (Math.abs(s) >= reach - 1.8 || put.some(x => Math.abs(x - s) < 9) || mouth(s)) continue;
    for (const k of [.28, .36, .42, .5, .6, .8]) if (snug(s, width(s) - k)) { chair(s, width(s) - k, 1, true); put.push(s); break; }
  }
  if (!list.length) return list;
  const g = K.build({ solid: new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, emissive: 0x23272a }) }); g.name = 'platform-bench'; scene.add(g);
  return list.map(p => ({ ...p, front: p.j - p.way * (free(p.s, p.j - p.way * .75) ? .75 : .6) }));
}
