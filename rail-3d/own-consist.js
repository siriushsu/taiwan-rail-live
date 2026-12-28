// 自己設計的車放進機務段：跟 garage-model.js 的 createConsist 同一個介面，車體由 train-body.js 當場長出來。車庫裡只停得下前三節。
import * as T from './vendor/three.module.js';
import { finishMaterial } from './garage-finish.js';
import { tailor } from './train-dress.js';
import { unpack } from './train-spec.js';

const { buildTrain, lettering } = tailor(T, finishMaterial), WIDE = 2.84;   // 車寬。車庫的編組都縮成寬 1.25
/** 車體要不要重做：只換顏色、圖案不用，車門另外上色才要 */
export const shapeOf = ({ body, paint }) => JSON.stringify([body, !!paint?.door && paint.door !== 'body']);
export function createOwnTrain(design) {
  const train = buildTrain(unpack(design), { most: 3 }), k = 1.25 / WIDE, root = new T.Group(), cars = [];
  for (const it of train.items) {
    const car = new T.Group(), { geometry, materials } = it.c; it.mesh.position.set(0, 0, -geometry.boundingBox.min.z); it.mesh.rotation.z = 0; car.add(it.mesh); car.scale.setScalar(k); root.add(car);
    cars.push({ car, body: it.mesh, asset: { geometry, materials }, litMaterials: materials, length: it.c.L * k, offset: it.x * k, flip: !!it.turn, heading: 0, cabin: false });
  }
  const head = train.items[0].c, letters = lettering(cars[0].body, head);
  const consist = {
    root, cars, length: train.total * k,
    straight() { for (const c of cars) { c.car.position.set(c.offset, 0, .18); c.car.rotation.z = c.flip ? Math.PI : 0; } },
    dispose() { root.clear(); train.dispose(); },
  };
  consist.straight();
  return { primary: { size: { y: WIDE }, dispose() {} }, consist, mark: head.mark, light: train.light, livery: { wear(x) { const d = unpack(x); train.wear(d); letters.write({ ...x, paint: d.paint }); }, dispose: letters.dispose } };
}
