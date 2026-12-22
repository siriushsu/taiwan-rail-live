import test from 'node:test';
import assert from 'node:assert/strict';
import { timetable, verifyStops, observedRuns, verifyRuns } from './verify_tra_observed_stops.mjs';

function make(reverse) {
  const names = ['甲','乙','丙','丁'];
  if (reverse) names.reverse();
  const times = [[90,100],[160,160],[240,260],[370,370]];
  const stops = names.map((name, i) => ({
    name, stop: i !== 1, arrSec: times[i][0], depSec: times[i][1],
  }));
  const rp = { T: 140, L: 1800, xs: [0,60,140], ys: [0,700,1800], m: [0,15,0] };
  stops[0].rp = stops[1].rp = rp;
  stops[0].rpDep = stops[1].rpDep = 100;
  stops[2]._gpsWindowSec = 2;
  const trains = [{train:'T',stops}];
  const ctx = { resolvePerf: () => ({}), gpsRunKey: (a,b) => a + '|' + b,
    state: { gpsRuns: { runs: { [names[0]+'|'+names[2]]: {f:[400]} } } } };
  return { trains, stops, ctx };
}

for (const reverse of [false,true]) {
  const direction = reverse ? '反向' : '正向';
  test(direction + '允許辦客待避原有的停站，通過估時可以調整', () => {
    const { trains, stops } = make(reverse), original = timetable(trains);
    stops[1].arrSec = stops[1].depSec = 157;
    stops[2]._ttYield = { by:['U'] };
    assert.deepEqual(verifyStops(original, trains, '驗證'), {stops:3,passes:1});
  });

  test(direction + '拒絕站序、辦客時間、停靠種類及未標記的新增停留', () => {
    for (const [change, reason] of [
      [(s,t) => t.pop(), /名冊/],
      [s => s.splice(1,1), /站數/],
      [s => { s[1].name = '其他'; }, /站序/],
      [s => { s[1].stop = true; }, /停靠種類/],
      [s => { s[1]._plannedDwell = true; }, /新增停留標記/],
      [s => { s[1]._meetStop = 'U'; }, /新增停留標記/],
      [s => { s[1].depSec += 1; }, /通過站新增停留/],
      [s => { s[1].arrSec = s[1].depSec = 99; }, /越過相鄰站/],
      [s => { s[1].arrSec = NaN; }, /缺到離時間/],
      [s => { s[2].arrSec -= 1; }, /辦客到站/],
      [s => { s[2].depSec += 1; }, /辦客離站/],
    ]) {
      const { trains, stops } = make(reverse), before = timetable(trains);
      change(stops,trains);
      assert.throws(() => verifyStops(before,trains,'驗證'),reason);
    }
  });

  test(direction + '拒絕原地改寫乘客錄程曲線、區段校正及通過時刻', () => {
    for (const change of [
      s => { s[0].rp.xs[1] += 1; },
      s => { s[0].rp.ys[1] -= 1; },
      s => { s[0].rp.m[1] += 1; },
      s => { s[1].arrSec = s[1].depSec = 158; },
      s => { s[2]._gpsWindowSec = 10; },
      s => { s[1].rp = {...s[0].rp}; },
    ]) {
      const { trains, stops, ctx } = make(reverse), saved = observedRuns(trains,ctx);
      assert.equal(saved.size,1);
      verifyRuns(saved,observedRuns(trains,ctx),'原樣');
      change(stops);
      assert.throws(() => verifyRuns(saved,observedRuns(trains,ctx),'驗證'), /錄程改變/);
    }
  });
}
