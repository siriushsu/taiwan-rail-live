// 糖鐵新營線勝利號的車內：木條地板、兩側沿牆的長條木椅，前後各一間駕駛室。車身跟車外是同一個模型（outside/shed-victory.mjs）。
// 整列只有一節，眼睛在走道後段往前看，從司機旁的前窗看得到軌道。側窗是開著的，沒有玻璃。
// 座標：地板 y=0，z 往車頭是負的；d 沿行車方向，d=-z。
import { railcar, solid } from '../../../tra/runtime/modules/outside/shed-sugar.mjs';
import { CAR } from '../../../tra/runtime/modules/outside/shed-victory.mjs';
import { seedOf, blind } from './coach.mjs';
import { CLOTH, EYE, LIFT, clear, stamp, trim, frames } from './open-car.mjs';
export { seedOf, blind, CLOTH };
export const key = 'victory';
export const CARS = { tscvictory: { name: '勝利號' } };
const ROW = -2.35, WIDE = CAR.half - .055, AT = { x: 0, y: LIFT - CAR.floor, z: EYE.z + ROW };

// 長椅上的人面向走道；鏡頭正前方兩排不坐人。每一班都只開一站，坐下就坐到終點（rise 大於 0 的座位不參加中途上下車）
export function table(id) {
  const seats = railcar.sit.map(([x, z], i) => ({ i, x, d: z, f: Math.sign(x), yaw: -Math.sign(x) * Math.PI / 2, bench: true, id: id + '-' + (i + 1), h: CAR.seat + LIFT, rise: LIFT }));
  return { id, kind: 'forest', cap: 9, W: WIDE, H: 1.66, d0: -4.1, end: 4.1, doors: [CAR.doors[0]], gap: .66, doorH: 1.5, seatY: CAR.seat, depth: .4, partition: 9, aisle: 0, origin: { x: 0, d: -(EYE.d - EYE.z + AT.z) }, cam139: { x: 0, d: ROW - 1.45 }, seats, holds: [], stands: [], leaves: [], decks: [-1, 1].map(f => ({ f, d: 0, width: 1.02, length: 8.2 })) };
}

export function build({ T, b, k, room, group, main, tier, undo }) {
  clear({ b, room, group, main, undo });
  stamp(k, solid(T, railcar, tier === 'light', true), AT.z, AT); trim(k);
  // 單扇窗太窄，左右窗的視角把相鄰兩扇當成一片
  const row = CAR.side.filter(z => z < 2 && z > -3); frames({ T, group, main, undo }, [-1, 1].flatMap(f => row.filter((_, i) => i % 2 === 0).map((z, i) => [AT.x + f * WIDE, AT.z - z - CAR.pane / 2, AT.z - row[i * 2 + 1] + CAR.pane / 2, AT.y + CAR.sill, AT.y + CAR.head])));
  return { kind: 'open' };
}
