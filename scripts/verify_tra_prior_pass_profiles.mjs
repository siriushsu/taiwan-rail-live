// node --test scripts/verify_tra_prior_pass_profiles.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { build, estimateRun, stationReports } from './build_tra_prior_pass_profiles.mjs';

const day = i => new Date(Date.UTC(2020, 0, i)).toISOString().slice(0, 10);

function sample(reverse = false) {
  const names = ['甲', '乙', '丙', '丁', '戊'];
  if (reverse) names.reverse();
  const stops = names.map((name, i) => ({ name, stop: i === 0 || i === 4, arrSec: 21600 + 150 * i, depSec: 21600 + 150 * i }));
  const tr = { train: 'test', carName: '測試', stops };
  const history = [1, 2, 3].map(k => ({
    date: day(k), trains: new Map([['test', structuredClone(tr)]]),
    reports: new Map([['test', new Map([
      [names[0], [{ t: 21600 + k * 60, delay: k }]],
      [names[1], [{ t: 21720 + k * 60 + (k - 2) * 20, delay: 0 }]],
      [names[3], [{ t: 22020 + k * 60 + (k - 2) * 20, delay: 0 }]],
    ])]]),
  }));
  const model = { trains_layerA: {}, calib: { first: 0 }, calib_station: {},
    gates: { minDays: 3, winMax: 240, nMax: 5, madSec: 90, vLo: 8, vFinalHi: 135 } };
  return { tr, i: 0, j: 4, projected: stops.map(s => ({ ...s, rpSegKm: 2.5 })), history,
    variants: [tr], model, gps: { runs: {} } };
}

test('正反兩方向均用起站誤點，缺報的中間站沿原曲線分配，正式停車時刻維持原值', () => {
  for (const reverse of [false, true]) {
    const args = sample(reverse), before = structuredClone(args);
    const run = estimateRun(args);
    assert.deepEqual(run.fractions, reverse ? { 丁: 200, 丙: 450, 乙: 700 } : { 乙: 200, 丙: 450, 丁: 700 });
    assert.equal(run.duration, 600);
    assert.equal(run.anchors[reverse ? '丁' : '乙'].mad, 20);
    assert.deepEqual(args, before);
  }
});

test('既有實測、GPS、終點回報、不同班表變體、資料不足都不覆蓋', () => {
  const reject = mutate => {
    const args = sample();
    mutate(args);
    assert.equal(estimateRun(args), null);
  };
  reject(x => { x.model.trains_layerA.test = { 丙: 450 }; });
  reject(x => { x.gps.runs['甲|戊|2.5/3/120'] = { n: 12 }; });
  reject(x => x.history[0].reports.get('test').set('戊', [{ t: 22200, delay: 0 }]));
  reject(x => x.history.pop());
  reject(x => x.history[0].reports.get('test').delete('甲'));
  reject(x => { x.history[0].trains.get('test').stops[4].arrSec++; });
  reject(x => { x.history[0].trains.get('test').carName = '其他'; });
  reject(x => {
    const alt = structuredClone(x.tr);
    alt.stops[1].stop = true;
    x.variants.push(alt);
  });
});

test('通報中斷、倒序、過寬、分散、超速和跨日均不寫入', () => {
  for (const mutate of [
    x => { x.history[0].reports.get('test').get('乙').suspect = true; },
    x => { x.history[0].reports.get('test').get('乙')[0].t += 400; },
    x => x.history[0].reports.get('test').get('乙').push({ t: 22120, delay: 1 }),
    x => { x.history[0].reports.get('test').get('丁')[0].t -= 100; x.history[2].reports.get('test').get('丁')[0].t += 100; },
    x => { x.projected[1].rpSegKm = 30; },
    x => { x.tr.stops[4].arrSec = 86401; },
  ]) {
    const args = sample(); mutate(args);
    assert.equal(estimateRun(args), null);
  }
});

test('資料無順序且含 BOM，使用來源時間，排除前一天資料並標出斷訊後的第一筆', () => {
  const row = (name, t) => JSON.stringify({ TrainNo: 'test', StationName: { Zh_tw: name },
    DelayTime: 0, SrcUpdateTime: t + '+08:00', UpdateTime: day(1) + 'T09:00:00+08:00' });
  const text = [row('台中', day(2) + 'T08:01:00'), row('乙', day(2) + 'T08:10:00'),
    row('甲', day(1) + 'T23:59:59'), row('臺中', day(2) + 'T08:00:00')].join('\n\uFEFF');
  const stations = stationReports(text, day(2)).get('test');
  assert.deepEqual(stations.get('臺中').map(x => x.t), [28800, 28860]);
  assert.equal(stations.get('乙').suspect, true);
  assert.equal(stations.has('甲'), false);
});

test('未來資料、重複日期與已有目錄均拒絕。沒有歷史不建立輸出', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tra-prior-')), out = join(dir, 'out'), cfg = join(dir, 'config.json');
  const set = days => writeFileSync(cfg, JSON.stringify({ source: '.', serviceDay: day(4), from: '甲', via: '乙',
    history: days.map(k => ({ date: day(k) })) }));
  set([1, 2]);
  assert.deepEqual(build(cfg, out), []);
  assert.throws(() => build(cfg, dir), /全新目錄/);
  for (const bad of [[1, 1, 2], [1, 2, 4], [1, 2, 5]]) {
    set(bad);
    assert.throws(() => build(cfg, out), /訓練日/);
  }
  assert.equal(existsSync(out), false);
});
