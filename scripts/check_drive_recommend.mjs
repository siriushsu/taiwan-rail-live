// node scripts/check_drive_recommend.mjs　用本機路網排一趟，核對推薦清單與下一趟的難度。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { loadLines } from '../drive/core/lines.js';
import { buildRun } from '../drive/core/services.js';
import { lineStatus, withConsist } from '../drive/data/vehicles.js';
import { createProgress, KEY } from '../drive/core/progress.js';
import { status } from '../drive/core/unlock.js';
import { routesFor, recommendedLevel } from '../drive/core/recommend.js';

globalThis.fetch = async url => String(url).startsWith('file:') && fs.existsSync(new URL(url))
  ? new Response(fs.readFileSync(new URL(url))) : new Response(null, { status: 404 });
const lines = await loadLines();
const box = new Map(), storage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
const read = () => createProgress({ storage });
const { open } = status(read());
assert.equal(recommendedLevel(read().data(), 'standard'), 'easy');

const menus = {
  easy: 'first river tram local fast hill',
  own: 'local first river long branch fast tram',
  standard: 'lever fast hill local steam branch long tram',
  real: 'aim long hill steam fast branch local river',
};
const hops = {
  first: 'c371 北投 新北投', river: 'danhai 紅樹林 竿蓁林', tram: 'caf 籬仔內 凱旋瑞田',
  local: 'emu500 五堵 汐止', lever: 'c321 頂埔 永寧', aim: 'c321 西門 台北車站',
  fast: '700t 台北 板橋', hill: 'dl39 阿里山 沼平', branch: 'dr1000 十分 望古',
  long: 'e500 五堵 汐止', steam: 'ct273 五堵 汐止',
};
const reasons = routes => routes.map(r => r.reason);
for (const [level, keys] of Object.entries(menus)) {
  const all = routesFor(lines, () => true, level), expected = keys.split(' ');
  assert.deepEqual(reasons(all), expected, level);
  assert.deepEqual(reasons(routesFor(lines, open, level)), expected.filter(k => !['long', 'steam'].includes(k)), level);
  for (const { reason, dir, vehicle, fromStop, toStop, consistId, sec } of all) {
    const dirId = dir.id, vehicleId = vehicle.id;
    assert.equal(lineStatus(vehicle, dirId), 'real', reason);
    if (vehicleId === 'e500') {
      assert.equal(consistId, 'ppcoach-12');
      assert.equal(withConsist(vehicle, consistId).cars, 13);   // 車頭加十二節
    }
    const run = await buildRun({ mode: 'free', date: '2026-12-27', startSec: 36000, dirId, vehicleId, fromStop, toStop, consistId });
    assert.equal(run.legs.length, 1, reason);
    const { from, to } = run.legs[0];
    assert.equal([run.vehicleId, from, to].join(' '), hops[reason], reason);
    assert.equal(sec, run.arr - run.dep, reason);
  }
}

// 舊存檔沒有上一趟，沿用習慣的難度。刻意用清單以外的反向站間測試重試和升級。
box.set(KEY, JSON.stringify({ v: 1, legs: {}, vehicles: {}, totalM: 2400, runs: 2 }));
const progress = read();
assert.equal(progress.recovered, false);
assert.equal(recommendedLevel(progress.data(), 'standard'), 'standard');
const leg = { dirId: 'mrt-BL-b', from: '台北車站', to: '西門', stops: true, complete: true, error: 0.1, grade: 'jia', points: 85, total: 85 };
function drive(assist, overrides, next, retry = false) {
  progress.record({ assist, stops: [{ ...leg, ...overrides }] }, { vehicleId: 'c321' });
  const data = read().data(), last = data.lastDrive;
  assert.deepEqual(last, progress.data().lastDrive);
  assert.equal(last.retry, retry);
  assert.equal(recommendedLevel(data, 'easy'), next);
  if (retry || assist !== next && next !== 'duty') {
    const [r] = routesFor(lines, open, next, last);
    assert.equal(r.reason, retry ? 'retry' : next);
    assert.deepEqual([r.vehicle.id, r.dir.id, r.dir.stations[r.fromStop].name, r.dir.stations[r.toStop].name],
      ['c321', leg.dirId, leg.from, leg.to]);
  }
}
drive('easy', {}, 'own');
drive('easy', { helped: true, points: 75 }, 'easy', true);
drive('own', { deductions: [{ code: 'again' }] }, 'own', true);
drive('own', {}, 'standard');
drive('standard', {}, 'real');
drive('real', {}, 'real');
drive('real', { error: -1 }, 'real', true);
drive('real', {}, 'real');
drive('real', {}, 'duty');
assert.equal(read().data().runs, 11);
console.log('通過：推薦路段、編組與秒數，重試、升級、連續停準和舊存檔。');
