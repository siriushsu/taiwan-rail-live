// 台鐵不停靠站秒數校正。用網頁實作和真實班表，配固定的官方站號及誤點事件；不連線。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInContext } from 'node:vm';
import { makeSandbox } from './build_run_profiles.mjs';
import { extract, loadIndexSource } from './lib/extract_from_index.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const page = join(root, 'index.html');
const read = key => JSON.parse(readFileSync(join(root, 'data', key + '.json'), 'utf8'));
const ctx = makeSandbox(page);
ctx.IS_NATIVE_APP = false;
const names = [
  'isPlayTrain', 'TRA_CAL_NONE', 'traCalOf', '_easedShift', '_traGateEp', 'TRA_MOTION_MIN_RATE',
  'TRA_MOTION_MAX_RATE', 'TRA_SNAP_RISE_SEC', 'TRA_MOTION_PROFILE', 'gateEpoch', 'bigRise', 'easedShift',
  '_traStrike', 'evalTraAnomaly', 'liveDataAgeMs', 'liveActive', '_traLiveStationObs', '_traLiveStationRevision',
  'traLiveTrain', 'traLiveSourceSec', 'traLiveStationEvent', 'traLiveRowRank', 'preferTraLiveRow',
  'applyTraLivePayload', 'liveDelaySec', '_traCrowd', 'traStnKey', 'nowSecOfDay'
];
runInContext(extract(loadIndexSource(page), names), ctx);
const stations = read('tra_station_info'), schedule = read('tra_schedule_dense');
const lines = Object.values(read('bounty_units').lines).filter(l => l.sys === 'tra_sched')
  .map(l => new Map(l.stations.map(x => [ctx.traStnKey(x.name), x.d])));
const station = s => stations[ctx.traStnKey(s.name)]?.id;
const examples = new Map();
for (const train of schedule.trains) {
  const tr = { ...train, sys: 'tra_sched', _rday: schedule.date };
  if (ctx.traCalOf(tr).under) continue;
  for (let i = 1; i + 1 < tr.stops.length; i++) {
    const a = tr.stops[i - 1], b = tr.stops[i];
    if (b.stop !== false || a.depSec < 3600 || b.depSec > 82000 || b.depSec - a.depSec < 60 ||
        b.depSec - a.depSec > 1200 || !station(a) || !station(b) || station(a) === station(b)) continue;
    const dir = lines.map(m => Math.sign(m.get(ctx.traStnKey(b.name)) - m.get(ctx.traStnKey(a.name)))).find(x => x);
    if (dir && !examples.has(dir)) examples.set(dir, { tr, a, b });
  }
  if (examples.size === 2) break;
}
assert.equal(examples.size, 2, '需有兩方向的真實過站車次');
const midnight = Date.parse(schedule.date + 'T00:00:00+08:00');
ctx.tzOffsetSec = () => 28800;
ctx.Date = { now: () => midnight + ctx.state.simSec * 1000, parse: Date.parse };
ctx.performance = { now: ctx.Date.now };
Object.assign(ctx.state, { stnInfoMap: stations, mode: 'sched', schedSystems: [{ id: 'tra_sched', live: true }] });
const reset = runInContext(`() => {
  _traLiveStationObs.clear(); _easedShift.clear(); _traGateEp.on = false;
  _traGateEp.ep = 0; _traGateEp.at = 0; liveActive.memo = null;
}`, ctx);
for (const [dir, { tr, a, b }] of examples) {
  const no = String(tr.train);
  const start = () => {
    reset();
    ctx.state.trains = [tr]; ctx.state.live = null;
    tr._rday = schedule.date;
  };
  const send = (s, at, delay = 1, status = 2) => {
    ctx.state.simSec = at;
    ctx.applyTraLivePayload({ at: new Date(ctx.Date.now()).toISOString(), trains: [{ no, sta: station(s), status, delay }] });
    return ctx.state.live.obs.get(no);
  };
  const tick = sec => { ctx.state.simSec = sec; return ctx.liveDelaySec(tr); };
  for (const [lag, expected] of [[-80, -29], [7, -14], [27, 0], [47, 14], [100, 29]]) {
    start();
    const at = b.depSec + 60 + lag;
    const prior = at - 60;
    send(a, prior); assert.equal(tick(prior), 60);
    tick(at - 1);
    const obs = send(b, at);
    assert.equal(obs.passSec, expected);
    assert.equal(ctx.state.live.map.get(no), 1);
    let old = 60;
    for (let i = 0; i <= 60; i++) {
      const sec = tick(at + i);
      assert.equal(Math.round(sec / 60), 1, '不得改變顯示的整分');
      assert(sec - old <= .75 && old - sec <= 1, '單純秒數修正也要遵守平滑速率');
      assert.equal(tick(at + i), sec, '同一格內定位應一致');
      old = sec;
    }
    assert.equal(old, 60 + expected);
    const repeat = send(b, at + 60);
    assert.equal(repeat.passSec, expected, '重複資料不重新推算通過時間');
    assert.equal(repeat.passAt, midnight + 1000 * at, '重複資料不能續期');
    assert.equal(tick(at + 300), old);
    tick(at + 301);
    assert.equal(tick(at + 360), 60, '過期後平滑退回官方整分');
  }
  const eventT = b.depSec + 60 + 47;
  start(); ctx.IS_NATIVE_APP = true; send(a, eventT - 60);
  assert.equal(send(b, eventT).passSec, null, '原生橋接保留整分及既有區間車補秒');
  ctx.IS_NATIVE_APP = false;
  start(); assert.equal(send(b, eventT).passSec, null, '首輪不能冒充換站');
  start(); send(a, eventT - 20); assert.equal(send(b, eventT, 1, 1).passSec, null, '非離站資料');
  start(); send(a, eventT - 20); assert.equal(send(b, b.depSec + 241).passSec, null, '過站偏離過大');
  start(); send(a, eventT - 160); assert.equal(send(b, eventT).passSec, null, '中斷後不推定首次通過');
  start(); send(a, eventT - 120);
  ctx.applyTraLivePayload({ at: new Date(midnight + 1000 * (eventT - 60)).toISOString(), trains: [] });
  assert.equal(send(b, eventT).passSec, null, '缺一輪直接放棄');
  start(); send(a, eventT + 60); assert.equal(send(b, eventT).passSec, null, '不能使用時間倒退的快照');
  start(); send(b, eventT - 30); assert.equal(send(a, eventT).passSec, null, '不接受逆站序');
  start(); send(a, eventT - 30); send(b, eventT);
  assert.equal(send(b, eventT - 1).passAt, midnight + 1000 * eventT, '舊快照不能覆寫較新的狀態');
  const t = b.depSec + 60 + 7;
  start(); send(a, t - 60); assert.equal(send(b, t).passSec, -14);
  send(a, t - 60, 4);
  assert.equal(ctx.state.live.map.get(no), 1, '晚到的舊列不能蓋掉官方誤點');
  const again = send(b, t + 60);
  assert.equal(again.passSec, -14, '退序後的同站通報不能重算過站秒數');
  assert.equal(again.passAt, midnight + t * 1000, '退序後同站通報不能續期');
  start(); send(a, eventT - 20); tr._rday = 'next'; assert.equal(send(b, eventT).passSec, null, '跨營運日');
  start(); send(a, eventT - 20); b._plannedDwell = true;
  assert.equal(send(b, eventT).passSec, null, '預排待避不套用'); delete b._plannedDwell;
  start(); send(a, eventT - 20); send(b, eventT);
  assert.equal(send(b, eventT + 60, 2).passSec, null, '誤點變動時不可沿用舊修正');
  start(); send(a, b.depSec - 80, 0); tick(b.depSec - 80); tick(b.depSec - 1);
  send(b, b.depSec, 0); tick(b.depSec);
  assert.equal(tick(b.depSec + 40), -19, '準點車早通過時允許負秒數');
  assert(Math.round(tick(b.depSec + 40) / 60) === 0);
  assert.equal(ctx.liveDelaySec({ ...tr, sys: 'thsr_sched' }), 0, '高鐵同號不得套用');
  console.log('通過', dir > 0 ? '里程遞增' : '里程遞減', no, a.name, '→', b.name);
}
