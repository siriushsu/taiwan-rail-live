// node scripts/verify_tra_observed_stops.mjs
// 以每日選用的密化班表為輸入，檢查估算通過時刻前、後及重套預算曲線後的結果。
// 即時回報和實體占用保護由全日重播驗證，這裡只驗開機建立的行車計畫。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInContext, Script } from 'node:vm';
import { makeSandbox, readGpsRunsFile, readPassObs, readTrackSections } from './build_run_profiles.mjs';
import { extract, loadIndexSource } from './lib/extract_from_index.mjs';

const self = fileURLToPath(import.meta.url);
const root = join(dirname(self), '..');

export function timetable(trains) {
  return trains.map(t => ({
    no: String(t.train),
    stops: t.stops.map(s => [s.name, s.stop !== false, s.arrSec, s.depSec]),
  }));
}

export function verifyStops(before, trains, stage) {
  assert.equal(trains.length, before.length, stage + ' 名冊筆數改變');
  let stops = 0, passes = 0;
  for (const [k, t] of trains.entries()) {
    const expected = before[k];
    assert.equal(String(t.train), expected.no, stage + ' 車次改變');
    assert.equal(t.stops.length, expected.stops.length, stage + ' ' + t.train + ' 站數改變');
    for (const [i, s] of t.stops.entries()) {
      const [name, stop, arr, dep] = expected.stops[i];
      const msg = stage + ' ' + t.train + ' ' + i + ' ' + name;
      assert.equal(s.name, name, msg + ' 站序改變');
      assert.equal(s.stop !== false, stop, msg + ' 停靠種類改變');
      assert.ok(Number.isFinite(s.arrSec) && Number.isFinite(s.depSec), msg + ' 缺到離時間');
      assert.ok(!s._plannedDwell && !s._meetStop && !s._overtakeRef, msg + ' 新增停留標記');
      if (stop) {
        assert.equal(s.arrSec, arr, msg + ' 辦客到站時間改變');
        assert.equal(s.depSec, dep, msg + ' 辦客離站時間改變');
        stops++;
      } else {
        assert.equal(s.arrSec, s.depSec, msg + ' 通過站新增停留');
        assert.ok(s.arrSec >= t.stops[i-1]?.depSec && s.depSec <= t.stops[i+1]?.arrSec,
          msg + ' 通過時間越過相鄰站');
        passes++;
      }
    }
  }
  return { stops, passes };
}

// 把各段的數值另存，避免同一個物件被原地改寫時兩邊一起變。
// 無 TDX 實測折點時才套用乘客錄程。保護站對、方向、車種、完整曲線與時間校正。
export function observedRuns(trains, ctx) {
  const result = new Map();
  for (const [i, t] of trains.entries()) {
    const perf = ctx.resolvePerf(t), obs = ctx.state.passObs?.[t.train], s = t.stops;
    let l = 0, hasObservation = false;
    for (let h = 1; h < s.length; h++) {
      const b = s[h];
      if (b.stop === false) {
        const v = obs?.[b.name] ?? obs?.[b.name.replace(/台/g, '臺')];
        if (v > 0 && v < 1000) hasObservation = true;
        continue;
      }
      const a = s[l], key = ctx.gpsRunKey(a.name, b.name, perf);
      if (!hasObservation && ctx.state.gpsRuns?.runs?.[key] && b.arrSec > a.depSec) {
        const rp = a.rp;
        const id = [i,t.train,l,h,key].join('/');
        result.set(id, JSON.stringify([a.rpDep,b._gpsWindowSec,rp?.T,rp?.L,rp?.xs,rp?.ys,rp?.m,
          s.slice(l+1,h).map(p => [p.arrSec,p.depSec,p.rp === rp])]));
      }
      l = h;
      hasObservation = false;
    }
  }
  return result;
}

export function verifyRuns(expected, actual, stage) {
  assert.equal(actual.size, expected.size, stage + ' 錄程區段數改變');
  for (const [k, v] of expected) assert.equal(actual.get(k), v, stage + ' 錄程改變 ' + k);
}

export function verifyAll() {
  const index = join(root, 'index.html'), lines = loadIndexSource(index);
  const file = n => join(root, n ? 'data/tra_' + n + '.json' : 'data/tra.json');
  const read = n => JSON.parse(readFileSync(file(n), 'utf8'));
  const schedule = read('schedule_dense'), track = read(''), profiles = read('run_profiles').trains;
  const ctx = makeSandbox(index);
  Object.assign(ctx.state, { passObs: readPassObs(file('pass_obs')), trackSections: readTrackSections(file('track_sections')),
    gpsRuns: readGpsRunsFile(ctx, file('gps_runs')), overtakeTracks: read('overtake_tracks').stations });
  const sourceGPS = JSON.stringify(ctx.state.gpsRuns), sourceObs = JSON.stringify(ctx.state.passObs);
  runInContext(extract(lines, ['OVERTAKE_THROAT_SEC','attachOvertakePeers']), ctx);

  // 直接執行前端同一段流程，第二階段也包含實際的預算曲線選用條件。
  const source = lines.join('\n');
  const start = source.indexOf('clearPlannedOvertakes(trs);', source.indexOf('function applySchedSystems('));
  const assign = source.indexOf('if (lns.length) assignSchedShapePathsFor(trs, lns);', start);
  const before = source.indexOf(';', assign) + 1;
  const after = source.indexOf('state.runProfiles = pre;', before);
  const end = source.indexOf('attachOvertakePeers(trs);', after);
  assert.ok(start >= 0 && assign > start && before > assign && after > before && end > after &&
    source.slice(before, after).includes('resolveTraTraffic('), '找不到目前的台鐵排程流程');
  const init = new Script(source.slice(start, before));
  const plan = new Script(source.slice(before, after));
  const finish = new Script(source.slice(after, end) + 'attachOvertakePeers(trs);');
  const totals = { days: 0, trains: 0, stops: 0, passes: 0, gps: 0 };
  ctx.lns = track.lines;
  ctx.pre = profiles;
  for (const [day, ids] of Object.entries(schedule.dates)) {
    const data = { trains: structuredClone(schedule.trains), dates: schedule.dates };
    for (const t of data.trains) t.sys = 'tra_sched';
    ctx.sys = { data };
    ctx.trs = ids.map(i => data.trains[i]);
    // 別名只調整名稱，先記下密化輸入的原始到離。
    runInContext('canonicalizeAliasTrains(trs)', ctx);
    const fixed = timetable(ctx.trs);
    verifyStops(fixed, ctx.trs, day + ' 輸入');
    init.runInContext(ctx);
    const gps = observedRuns(ctx.trs, ctx);
    plan.runInContext(ctx);
    verifyStops(fixed, ctx.trs, day + ' 現算');
    verifyRuns(gps, observedRuns(ctx.trs, ctx), day + ' 現算');
    finish.runInContext(ctx);
    const counts = verifyStops(fixed, ctx.trs, day + ' 預算');
    verifyRuns(gps, observedRuns(ctx.trs, ctx), day + ' 預算');
    totals.days++;
    totals.trains += ids.length;
    totals.stops += counts.stops;
    totals.passes += counts.passes;
    totals.gps += gps.size;
  }
  assert.ok(totals.days && totals.stops && totals.passes && totals.gps, '班表、通過站或錄程測例為空');
  assert.equal(JSON.stringify(ctx.state.gpsRuns), sourceGPS, '錄程來源被改寫');
  assert.equal(JSON.stringify(ctx.state.passObs), sourceObs, '通過觀測來源被改寫');
  return totals;
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  const r = verifyAll();
  console.log('完成 ' + r.days + ' 日、' + r.trains + ' 車日。辦客 ' + r.stops + ' 站次到離不變，通過 ' +
    r.passes + ' 站次無新增停留，' + r.gps + ' 段錄程曲線不變。');
}
