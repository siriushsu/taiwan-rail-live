// 自己設計的車在地圖上的網格：用 train-body.js 的遠看版（窗戶不開洞、沒有內裝），轉成地圖車模的頂點格式（位置、法線、顏色、光澤，見 livery-map.js）。
// 地圖車隊裡真的有自己設計的車才載這支。
import { buildCar } from './train-body.js';
import { LOOK, AREA } from './train-dress.js';
import { coater, rgb } from './livery-map.js';
import { unpack, trueLong } from './train-spec.js';

const GLOSS = { glass: .81, lamp: .62, rubber: .23, chassis: .62, frame: .62 }, SHINY = .66;
const stock = new Map();

/** 一節車的頂點資料與外框。car 是 lineup() 的一項，long 是真實長度模式（不是 Q 版的短車身） */
function carOf(design, car, long) {
  const d = unpack(design), b = buildCar({ ...d, type: car.type || null, panto: car.panto }, car.role, { lod: 1, long: long ? trueLong(d, car.role) : 1 });
  const out = [], min = [9e9, 9e9, 9e9], max = [-9e9, -9e9, -9e9], two = rgb(d.paint.second), three = d.pattern === 10 && d.paint.line && rgb(d.paint.line), split = d.pattern > 0 && coater(d.pattern, b.box, car.role === 'head', two, three), put = v => { for (const x of v) out.push(x); };
  for (const [name, { p, n, i }] of b.kit.bags) {
    const area = AREA[name], hex = area ? (d.paint[area] === 'body' ? d.paint.body : d.paint[area]) : LOOK[name]?.[0], base = rgb(hex || '#999999'), gloss = GLOSS[name] ?? SHINY;
    const at = k => [p[k * 3], p[k * 3 + 1], p[k * 3 + 2], n[k * 3], n[k * 3 + 1], n[k * 3 + 2], ...base, gloss];
    for (let k = 0; k < i.length; k += 3) { const tri = [at(i[k]), at(i[k + 1]), at(i[k + 2])]; if (split && area === 'body') split(...tri, base, put); else tri.forEach(put); }
  }
  for (let k = 0; k < out.length; k += 10) for (let j = 0; j < 3; j++) { const v = out[k + j]; if (v < min[j]) min[j] = v; if (v > max[j]) max[j] = v; }
  return { data: new Float32Array(out), min, max };
}
const idOf = (spec, car, long) => ['own', spec.paintKey, car.role, car.type, +car.panto, +long].join('|');
/** 這列車在地圖上的編組：每一節的網格登記進 catalog，之後照一般車模排 */
export function dress(spec, catalog, long) {
  const parts = spec.own.map(car => {
    const mesh = idOf(spec, car, long);
    if (!stock.has(mesh)) stock.set(mesh, { ...carOf(spec.paint, car, long), again: () => carOf(spec.paint, car, long).data });
    const { min, max } = stock.get(mesh); catalog.meshes[mesh] = { min, max };
    return { mesh, flip: !!car.turn };
  });
  return { ...spec, template: { id: spec.id, parts } };
}
/** 網格的頂點資料，一節約 1 MB。交出去就不留，做成網格的那一份自己有 */
export function dataOf(mesh) { const s = stock.get(mesh), data = s.data ?? s.again(); s.data = null; return data; }
