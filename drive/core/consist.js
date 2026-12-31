// 自製列車的編組：車頭＋客車＋節數，加減速直接跑這裡的行駛物理，機務段看到的數字就是開起來的感覺。
// 機務段的設計頁與開列車共用。設計的形狀見 my-train-yard.js：coach、count 是 null 就照原本的編組。
import { byId, COACHES, BRAKE_VAN } from '../data/vehicles.js';
import { createTrain } from './physics.js';
import { cabId, controlOf, isOwn, lineup, realSize, unpack } from '../../rail-3d/train-spec.js';

const TRA = ['juguang', 'fuxing', 'bluecoach', 'ppcoach', 'mingricoach', 'bh35', 'ch35', 'n35', 'c35', 'f35', 'ck3'], AFR = ['alicoach'];
const forest = id => /^(afr|tsc)$/.test(byId(id)?.system);
/** 這款車頭能掛的車廂。只列機務段有車模的。前後兩輛機車的推拉列車不拉貨 */
export const coachesFor = id => (forest(id) ? AFR : byId(id)?.loco?.count === 2 ? TRA.filter(c => !COACHES.find(x => x.id === c).freight) : TRA);
export const isHauled = id => !!byId(id)?.loco;
export const maxCoaches = id => (forest(id) ? 6 : 12);
export const stockConsist = id => {
  const v = byId(id), c = v.consist?.find(x => x.default) ?? v.consist?.[0], list = coachesFor(id);
  return { coach: list.includes(c?.coach) ? c.coach : list[0], count: Math.min(maxCoaches(id), c?.count ?? 4) };
};

// 貨車編組尾端多掛一節篷守車（同 drive/data/vehicles.js 的 consistOf）
const vanOf = coach => (coach !== BRAKE_VAN && COACHES.find(x => x.id === coach)?.freight ? COACHES.find(x => x.id === BRAKE_VAN) : null);
const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const UNNAMED = ['自己設計的列車', 'Your own design', '自分でデザインした列車', '직접 설계한 열차'];   // 還沒取名字的
/** 駕駛台與操作：把手照設計裡挑的那一種，段數沿用底款。單把手往上推是出力；定速把手能設到極速 */
function deskOf(v, d, title) {
  const control = controlOf(d), hold = control === 'speedset' ? { minKmh: 10, maxKmh: v.vmaxKmh, stepKmh: 5 } : v.control === 'speedset' ? null : v.holdSpeed;
  return { ...v, control, push: control === 'one', holdSpeed: hold, cab: cabId(d, { vmax: v.vmaxKmh, notches: v.notches, title }) };
}
/** 車體也是自己設計的（design.body）：動車組照底款的每節重量、馬力算，機車頭列車照機車加每節客車算。雙層車廂重一點 */
function bodyOf(base, design, title) {
  const d = unpack(design), v = { ...base, name: title ? Array(4).fill(title) : UNNAMED, own: true }, cars = lineup(d), n = cars.length, lengthM = round(cars.reduce((s, c) => s + realSize(d, c.role).length + .34, 0)), consistId = `own-${d.kind}-${d.deck}-${d.cars.join('.')}`, tall = cars.filter(c => (c.role === 'mid' ? c.type === 'dbl' : d.kind !== 'loco' && +d.deck === 2)).length;
  if (!v.loco) { const k = n / v.cars; return deskOf({ ...v, consistId, cars: n, lengthM, massT: round(v.massT * k + tall * 7), powerKw: round(v.powerKw * k) }, d, title); }
  const l = v.loco, massT = round(l.massT + (n - 1) * 36 + tall * 7), force = Math.min(l.tractiveKN, .3 * l.massT * 9.81);
  return deskOf({ ...v, consistId, cars: n, lengthM, massT, vmaxKmh: Math.max(...v.consist.map(x => x.vmaxKmh)), accelKmhs: Math.max(.3, Math.min(2, (force - massT * .02) / (massT * 1.08) * 3.6)) }, d, title);
}
/** 換好編組的車輛資料，算法同 drive/data/vehicles.js 的 consistOf。沒自己掛客車的照原本那款 */
export function vehicleOf({ modelId, design, name }) {
  const stock = byId(modelId), { coach, count } = design ?? {};
  if (stock && isOwn(design)) return bodyOf(stock, design, name);
  const v = stock && name ? { ...stock, name: Array(4).fill(name) } : stock;   // 取了名字就寫它的名字，行車卡片與分享圖都一樣
  if (!v?.loco || !coach) return v;
  const l = v.loco, n = l.count || 1, c = COACHES.find(x => x.id === coach), van = vanOf(coach), massT = l.massT * n + c.massT * count + (van?.massT ?? 0), force = Math.min(l.tractiveKN * n, .3 * l.massT * n * 9.81);
  return {
    ...v, consistId: `own-${coach}-${count}`, cars: n + count + (van ? 1 : 0), massT, lengthM: round(l.lengthM * n + c.lengthM * count + (van?.lengthM ?? 0)), freight: !!c.freight,
    vmaxKmh: Math.min(Math.max(...v.consist.map(x => x.vmaxKmh)), c.vmaxKmh), accelKmhs: Math.max(.3, Math.min(2, (force - massT * .02) / (massT * 1.08) * 3.6)),
  };
}
const memo = new Map();
/** 全長、總重、極速、加速到 to 要幾秒、從 to 停下要幾公尺、最陡能在多少千分比起步 */
export function figures(train) {
  const v = vehicleOf(train), key = `${v.id}|${v.consistId ?? ''}|${v.lengthM}`;
  if (memo.has(key)) return memo.get(key);
  const to = Math.min(80, Math.floor(v.vmaxKmh * .8 / 10) * 10 || 20), dt = 1 / 30, run = createTrain(v);
  let sec = 0, t = 0;
  while (sec < 400 && run.state.v * 3.6 < to) { run.step(dt, { power: 1, brake: 0 }); sec += dt; }
  run.reset(to / 3.6);
  while (t < 200 && run.state.v > .02) { run.step(dt, { power: 0, brake: 1 }); t += dt; }
  const l = v.loco, pull = l ? l.tractiveKN * (l.count || 1) * (v.kind === 'steam' ? .67 : .75) : 0;
  const out = { cars: v.cars, lengthM: v.lengthM, massT: v.massT, vmax: v.vmaxKmh, to, sec, stopM: run.state.s, grade: l ? Math.max(0, pull / (v.massT * 9.81) * 1000 - 2) : null };
  memo.set(key, out);
  return out;
}
/** 側面小圖要的每一節 */
export function carsOf({ modelId, design }) {
  const v = vehicleOf({ modelId, design });
  if (!v.loco) return Array.from({ length: v.cars }, (_, i) => ({ id: modelId, kind: i === 0 ? 'head' : i === v.cars - 1 ? 'tail' : 'coach' }));
  const { coach, count } = design?.coach ? design : stockConsist(modelId), loco = { id: modelId, kind: 'loco' };
  return [loco, ...Array.from({ length: count }, () => ({ id: coach, kind: 'coach' })), ...(vanOf(coach) ? [{ id: BRAKE_VAN, kind: 'coach' }] : []), ...(v.loco.count > 1 ? [loco] : [])];
}
