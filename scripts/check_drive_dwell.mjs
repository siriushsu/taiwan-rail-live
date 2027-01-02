// 開列車：自己挑路線的時候，不會在中途的月台上被晾著。單線上的前車與對向車要趕快讓開，早到也不必等到估出來的開車時刻。
// 捷運不能超車：本車早到、整張時刻提前時，前車也要跟著提早，不然後半段每一站都被前車壓速。
// 用法：node --no-warnings scripts/check_drive_dwell.mjs      約 25 秒
import assert from 'node:assert/strict';
import { ride } from './check_drive_trips.mjs';
import { byId, vehiclesForLine } from '../drive/data/vehicles.js';
import { loadTrack } from '../drive/core/track.js';

const date = '2026-12-24', MOST = 150, DT = 1 / 20;
/** 從頭開到尾，回傳中途每一站停妥到車動了幾秒。lift：每一段的表定到站往後挪幾秒，模擬開得比估的快 */
async function stays(dirId, hour, { to, lift = 0, assist = 'standard' } = {}) {
  const [vehicle] = vehiclesForLine(dirId), { stations } = await loadTrack(dirId), out = [];
  let since = null, done = false;
  const watch = (s, _, { run }) => {
    if (!done) { done = true; if (lift) run.legs.forEach((l, i) => { l.dep += lift * i; l.arr += lift * (i + 1); }); }
    if (/opening|dwell|closing/.test(s.phase) || (s.v === 0 && s.guard)) { if (s.phase === 'opening') since ??= { at: s.leg.to, sec: 0 }; if (since) since.sec += DT; }
    else if (since && s.v > 0.3) { out.push(since); since = null; }
  };
  const { bad } = await ride(dirId, vehicle, { made: { mode: 'free', dirId, fromStop: 0, toStop: Math.min(stations.length - 1, to ?? 99), service: null, vehicleId: vehicle.id, date, startSec: hour * 3600, assist, pace: 1 }, watch });
  assert.deepEqual(bad, [], `${dirId} ${hour} 點開不完`);
  assert.ok(out.length, `${dirId} ${hour} 點中途一站都沒停到`);
  return out;
}

const bad = [];
// 前車要走完好幾站才讓得開的支線，兩個方向
for (const [dirId, hour] of [['tra-pingxi-a', 18.883], ['tra-pingxi-a', 9.167], ['tra-pingxi-a', 15.217], ['tra-jiji-b', 15.217], ['tra-jiji-b', 14.667], ['tra-jiji-b', 20.9], ['tra-neiwan-a', 16.867]]) {
  for (const { at, sec } of await stays(dirId, hour)) if (sec > MOST) bad.push(`${dirId} ${hour} 點在${at}停了 ${Math.round(sec)} 秒`);
}
// 開得比估的快：每一段都早到兩分鐘，停站照平常的長度
for (const [dirId, to] of [['tra-yilan-a', 12], ['mrt-R-a', 4]]) {
  const usual = await stays(dirId, 10, { to }), early = await stays(dirId, 10, { to, lift: 120 });
  early.forEach(({ at, sec }, i) => { if (sec > usual[i].sec + 15) bad.push(`${dirId} 早到兩分鐘，在${at}停了 ${Math.round(sec)} 秒，平常 ${Math.round(usual[i].sec)} 秒`); });
}
// 雙線本來就有號誌護著，不必催前面的車：催到一半放慢，後面三百公里的車會來不及停
for (const [dirId, car, hours, from, to] of [['thsr-main-a', '700t', [10, 14.25, 18.5], 0, 11], ['thsr-main-b', '700t', [9.5, 13, 17.75], 0, 11], ['tra-west-north-a', 'emu3000', [8, 17.5], 0, 12], ['tra-west-south-b', 'emu3000', [8, 17.5], 0, 12], ['tra-south-link-a', 'emu3000', [8, 14.5], 0, 11]]) {
  const vehicle = byId(car);
  for (const hour of hours) {
    const { bad: wrong } = await ride(dirId, vehicle, { made: { mode: 'free', dirId, fromStop: from, toStop: to, service: null, vehicleId: car, date, startSec: hour * 3600, assist: 'easy', pace: 1 } });
    if (wrong.length) bad.push(`${dirId} ${car} ${hour} 點自由行駛：${wrong[0]}`);
  }
}
// 捷運從頭開到尾，站間貼著前車（400 公尺內）被壓速的時間加起來
for (const [dirId, hour] of [['mrt-R-a', 10], ['mrt-R-a', 17]]) {
  const [vehicle] = vehiclesForLine(dirId), { stations } = await loadTrack(dirId);
  let sec = 0;
  const watch = ({ phase, safety }) => { if (/running|stopped/.test(phase) && safety.targetKind === 'train' && safety.targetDist < 400) sec += DT; };
  await ride(dirId, vehicle, { made: { mode: 'free', dirId, fromStop: 0, toStop: stations.length - 1, service: null, vehicleId: vehicle.id, date, startSec: hour * 3600, assist: 'standard', pace: 1 }, watch });
  if (sec > 60) bad.push(`${dirId} ${hour} 點整趟有 ${Math.round(sec)} 秒被前車壓速`);
}
if (bad.length) { console.error(bad.map((x) => `✗ ${x}`).join('\n')); process.exit(1); }
console.log('✓ 自己挑路線，中途每一站都開得了車');
