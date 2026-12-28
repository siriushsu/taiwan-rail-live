// 地圖上的自製列車穿自己的塗裝。地圖車模一個頂點 10 個數（位置、法線、顏色、光澤），顏色就是原廠色碼，照色碼換掉。
// 分區與圖案公式跟機務段同一份（livery-paint.js）；太小的名字與車號在地圖上不寫。
import { PARTS, colorAt, edge, mask } from './livery-paint.js';

// 同一區其他部位的原廠色（PARTS 只寫了第一個部位的）
const MORE = { e7orange: ['#f39a2a'], e8blue: ['#2a46b0'], accent: ['#232b38'], emu3red: ['#c8232c'], e5line: ['#6cc2b6', '#b6c548'], e5g1: ['#c2ede4', '#e8edac'], e5g2: ['#b7e9e0', '#e4eb9c'], e5g3: ['#ade6dc', '#dfe88c'], e5g4: ['#a2e2d8', '#dbe67c'], e5g5: ['#97dfd4', '#d6e36c'], e5pale: ['#b9ebe2', '#e3eca0'], d27flute: ['#a9b0b3'], e1red: ['#e5532e', '#c8202e'], jgwhite: ['#f4f3ef'] };
const STRIDE = 10, FINE = .28, COACH = /coach$|^juguang$|^fuxing$/;
// 地圖上太細的畫不出來：四條細線併成一條直帶，圓點改成漸層
const COARSE = { 9: 6, 16: 3 };
const GRID = []; for (let i = 0; i <= 5; i++) for (let j = 0; j <= 5 - i; j++) GRID.push([i / 5, j / 5, (5 - i - j) / 5]);
export const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), keyOf = (r, g, b) => Math.round(r * 255) << 16 | Math.round(g * 255) << 8 | Math.round(b * 255), numOf = hex => parseInt(hex.slice(1), 16);

/** 這份設計在地圖上看得出來嗎 */
export const painted = d => !!d && (d.pattern > 0 || Object.keys(d.paint || {}).length > 0);
// 又暗又亮的面會被當成車窗，晚上會發光（train-lighting.js 的 prepareWindowLighting），上了漆的面光澤壓低一點
const matte = (v, o) => { if (v[o + 9] > .7) v[o + 9] = .7; };
/** 上圖案用的切三角形：box、nose 見 livery-paint.js 的 mask，two 是第二色，three 是三色帶的第二條（沒有就 false） */
export function coater(pattern, box, nose, two, three) {
  const mode = COARSE[pattern] ?? pattern;
  const at = v => mask(mode, v[0], v[2], box, .02, nose), at3 = v => (three ? edge(mode, v[0], v[2], box, .02, nose) : 0), mid = (a, b) => a.map((x, k) => (x + b[k]) / 2), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // 圖案的邊緣切得比原本的三角形細：三個角、三條邊中點和中心蓋得不一樣多，就從最長的一邊對半切。大的三角形多看幾點，不然細的帶子會整條漏掉
  function split(a, b, c, base, put) {
    const ab = far(a, b), bc = far(b, c), ca = far(c, a), long = Math.max(ab, bc, ca);
    if (long > FINE) {
      const spots = long > .8 ? GRID.map(([i, j, k]) => [a[0] * i + b[0] * j + c[0] * k, 0, a[2] * i + b[2] * j + c[2] * k]) : [a, b, c, mid(a, b), mid(b, c), mid(c, a), mid(mid(a, b), c)], uneven = f => { const k = spots.map(f); return Math.max(...k) - Math.min(...k) > .08; };
      if (long > 2 || uneven(at) || three && uneven(at3)) {
        if (long === ab) { const m = mid(a, b); split(a, m, c, base, put); split(m, b, c, base, put); } else if (long === bc) { const m = mid(b, c); split(a, b, m, base, put); split(a, m, c, base, put); } else { const m = mid(c, a); split(a, b, m, base, put); split(m, b, c, base, put); }
        return;
      }
    }
    for (const v of [a, b, c]) { const w = v.slice(), k = at(v), l = at3(v); for (let j = 0; j < 3; j++) { const under = three ? base[j] + (three[j] - base[j]) * l : base[j]; w[6 + j] = under + (two[j] - under) * k; } matte(w, 0); put(w); }
  }
  return split;
}
/** 換好色的頂點資料。mesh 是網格名（中間車有 -mid），d 是設計加上 model */
export function repaint(data, mesh, d) {
  const id = mesh.replace(/-mid$/, ''), areaOf = new Map(), hue = {}, own = a => d.paint?.[a];
  for (const [area, [, first, ...rest]] of Object.entries(PARTS[id] || {})) for (const hex of [first, ...rest.flatMap(n => MORE[n] || [])]) if (!areaOf.has(numOf(hex))) areaOf.set(numOf(hex), area);
  for (const a of ['body', 'band', 'roof', 'face']) hue[a] = own(a) ? rgb(colorAt(d, id, a)) : null;
  const n = data.length / STRIDE, area = i => areaOf.get(keyOf(data[i * STRIDE + 6], data[i * STRIDE + 7], data[i * STRIDE + 8])) || null, out = new Float32Array(data);
  const wears = a => d.pattern > 0 && (a === 'body' || a === 'band' && own('band') === 'body');
  let lo = 9, hi = 0, half = 0;
  for (let i = 0; i < n; i++) { half = Math.max(half, Math.abs(data[i * STRIDE])); if (area(i) === 'body') { const z = data[i * STRIDE + 2]; if (z < lo) lo = z; if (z > hi) hi = z; } }
  const box = { half, lo, hi }, two = rgb(colorAt(d, id, 'second')), extra = [], mode = COARSE[d.pattern] ?? d.pattern, nose = mesh === id && !COACH.test(id);
  const line = mode === 10 && colorAt(d, id, 'line'), split = coater(mode, box, nose, two, line && rgb(line));   // 分界的細線在地圖上看不到，只畫三色帶的第二條
  for (let t = 0; t < n; t += 3) {
    const a = area(t); if (!a) continue;
    if (!wears(a)) { if (hue[a]) for (let i = t; i < t + 3; i++) { out.set(hue[a], i * STRIDE + 6); matte(out, i * STRIDE); } continue; }
    const tri = [0, 1, 2].map(k => Array.from(data.subarray((t + k) * STRIDE, (t + k + 1) * STRIDE))), base = hue[a] || tri[0].slice(6, 9); let slot = t;
    split(...tri, base, v => { if (slot < t + 3) out.set(v, slot++ * STRIDE); else extra.push(v); });
  }
  if (!extra.length) return out;
  const all = new Float32Array(out.length + extra.length * STRIDE); all.set(out); extra.forEach((v, i) => all.set(v, out.length + i * STRIDE));
  return all;
}
