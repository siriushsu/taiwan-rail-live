// node --test scripts/verify_tra_pass_prior.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizePrior, restorePrior } from './lib/tra_pass_prior.mjs';

const serviceDay = '2025-01-25';
function fixture(reverse = false) {
  const names = ['甲','乙','丙','丁','戊','己'];
  if (reverse) names.reverse();
  const [other, from, a, b, c, to] = names;
  const tr = { train: 'test', carName: '車型', typeName: '車種', stops: names.map((name, k) => ({
    name, arrSec: 30000 + k*100, depSec: 30000 + k*100, stop: k <= 1 || k === 5,
  })) };
  const schedule = { trains: [tr], dates: { [serviceDay]: [0] } };
  const history = ['2025-01-04','2025-01-11','2025-01-18'].map(date => ({ date }));
  const dates = history.map(x => x.date);
  const audit = { history, serviceDay, changes: [{ train: 'test', start: 1, end: 5, from, to, duration: 400,
    anchors: { [a]: { dates, median: 80, mad: 5 }, [c]: { dates, median: 320, mad: 15 } },
    fractions: { [a]: 200, [b]: 500, [c]: 800 } }] };
  return {
    summaries: summarizePrior(audit, schedule), schedule, layerA: {}, gps: { runs: {} }, reports: {},
    result: { test: { [other]: 300, [a]: 205, [b]: 460, [c]: 830 }, independent: { [a]: 350 } },
    gates: { minDays: 3, madSec: 90, vLo: 8, vFinalHi: 135 }, segDist: () => 2,
  };
}

test('正反方向只補同一跑段，摘要沒有各日原始紀錄。新一週班表日期移動仍可用', () => {
  for (const reverse of [false, true]) {
    const args = fixture(reverse), original = structuredClone(args.result);
    const [entry] = args.summaries;
    assert.deepEqual(entry.fractions, [200,500,800]);
    assert.equal(entry.samples, 3);
    assert.equal(JSON.stringify(entry).includes('2025-01-04'), false);
    args.schedule.dates = { '2025-02-01': [0] };
    args.schedule.trains[0].stops[2].arrSec += 17;
    const { stops } = args.schedule.trains[0];
    const before = structuredClone(args.schedule);
    assert.equal(restorePrior(args).length, 1);
    assert.deepEqual(args.schedule, before);
    assert.deepEqual(args.result.independent, original.independent);
    assert.equal(args.result.test[stops[0].name], 300);
    assert.deepEqual(stops.slice(2,5).map(st => args.result.test[st.name]), [200,500,800]);
  }
});

function reject(fn) {
  const args = fixture();
  fn(args);
  const original = structuredClone(args.result);
  assert.deepEqual(restorePrior(args), []);
  assert.deepEqual(args.result, original);
}

test('任何正式停車時刻、站序、車種或同號異型都使摘要失效', () => {
  reject(a => { a.schedule.trains[0].stops[1].depSec++; });
  reject(a => { a.schedule.trains[0].stops[5].arrSec++; });
  reject(a => { a.schedule.trains[0].stops[0].depSec++; });
  reject(a => { a.schedule.trains[0].stops[3].stop = true; });
  reject(a => { a.schedule.trains[0].stops.reverse(); });
  reject(a => { a.schedule.trains[0].stops[3].name = '他站'; });
  reject(a => { a.schedule.trains[0].carName = '不同車型'; });
  reject(a => {
    const alt = structuredClone(a.schedule.trains[0]);
    alt.stops[3].stop = true;
    a.schedule.trains.push(alt);
  });
});

test('星期改變、訓練日後見資料、無實際運轉日不採用', () => {
  reject(a => { a.schedule.dates = { '2025-01-26': [0] }; });
  reject(a => { a.schedule.dates = { '2025-01-18': [0] }; });
  reject(a => { a.schedule.dates = { '2025-01-11': [0] }; });
  reject(a => { a.schedule.dates = {}; });
});

test('新建置恢復同車次實測、GPS 或終點通報時不覆蓋', () => {
  reject(a => { a.layerA.test = { 丙: 202 }; });
  reject(a => { a.gps.runs['乙|己|2/3/120'] = { n: 3 }; });
  reject(a => { a.reports.recent = { test: { 己: { n: 1 } } }; });
});

test('樣本不足、未通過速度與單調性檢查，不得只留下半段', () => {
  reject(a => { a.summaries[0].samples = 2; });
  reject(a => { a.summaries[0].madSec = 100; });
  reject(a => { a.segDist = () => 20; });
  reject(a => { a.summaries[0].fractions[2] = 200; });
  reject(a => { a.summaries[0].fractions.pop(); });
});
