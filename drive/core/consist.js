// 自製列車的編組：車頭＋客車＋節數，加減速直接跑這裡的行駛物理，機務段看到的數字就是開起來的感覺。
// 機務段的設計頁與開列車共用。設計的形狀見 my-train-yard.js：coach、count 是 null 就照原本的編組。
import { byId, COACHES } from '../data/vehicles.js';
import { createTrain } from './physics.js';

const TRA = ['juguang', 'fuxing', 'bluecoach', 'ppcoach', 'mingricoach'], AFR = ['alicoach'];
const forest = id => byId(id)?.system === 'afr';
/** 這款車頭能掛的客車。只列機務段有車模的 */
export const coachesFor = id => (forest(id) ? AFR : TRA);
export const isHauled = id => !!byId(id)?.loco;
export const maxCoaches = id => (forest(id) ? 6 : 12);
export const stockConsist = id => {
  const v = byId(id), c = v.consist?.find(x => x.default) ?? v.consist?.[0], list = coachesFor(id);
  return { coach: list.includes(c?.coach) ? c.coach : list[0], count: Math.min(maxCoaches(id), c?.count ?? 4) };
};

const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
/** 換好編組的車輛資料，算法同 drive/data/vehicles.js 的 consistOf。沒自己掛客車的照原本那款 */
export function vehicleOf({ modelId, design }) {
  const v = byId(modelId), { coach, count } = design ?? {};
  if (!v?.loco || !coach) return v;
  const l = v.loco, n = l.count || 1, c = COACHES.find(x => x.id === coach), massT = l.massT * n + c.massT * count, force = Math.min(l.tractiveKN * n, .3 * l.massT * n * 9.81);
  return {
    ...v, consistId: `own-${coach}-${count}`, cars: n + count, massT, lengthM: round(l.lengthM * n + c.lengthM * count),
    vmaxKmh: Math.min(Math.max(...v.consist.map(x => x.vmaxKmh)), c.vmaxKmh), accelKmhs: Math.max(.3, Math.min(2, (force - massT * .02) / (massT * 1.08) * 3.6)),
  };
}
const memo = new Map();
/** 全長、總重、極速、加速到 to 要幾秒、從 to 停下要幾公尺、最陡能在多少千分比起步 */
export function figures(train) {
  const v = vehicleOf(train), key = `${v.id}|${v.consistId ?? ''}`;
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
  return [loco, ...Array.from({ length: count }, () => ({ id: coach, kind: 'coach' })), ...(v.loco.count > 1 ? [loco] : [])];
}
