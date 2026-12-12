import assert from 'node:assert/strict';
import { predictGpsRun } from './lib/tra_gps_time.mjs';

const median = numbers => {
  const a = numbers.slice().sort((x, y) => x - y);
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
};
const predict = (T, scheduled) => predictGpsRun([{ T, schedT: scheduled, f: [.2, .5, .8] }],
  scheduled, [0, 1, 2], median);
assert.equal(predict(180, 100).seconds, 115);
assert.equal(predict(60, 100).seconds, 85);
assert.equal(predict(480, 400).seconds, 430);
assert.equal(predict(300, 400).seconds, 370);
assert.deepEqual(predict(103, 100), { seconds: 103, fractions: [.2, .5, .8] });
const data = [100, 100, 150].map(T => ({ T, schedT: 100, f: [T === 100 ? .2 : .95] }));
const near = predictGpsRun(data, 100, [0], median);
const far = predictGpsRun(data, 150, [0], median);
assert.equal(near.seconds, 100);
assert.equal(far.seconds, 150);
assert(near.fractions[0] < .201 && far.fractions[0] > .27 && far.fractions[0] <= .28);
console.log('通過站間時間雙向上限、歷史中位數、依預估歷時加權及離群折點上限');
