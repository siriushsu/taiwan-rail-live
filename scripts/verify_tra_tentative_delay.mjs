// 官方誤點加一分、下一包又收回時，列車不可以整列退一公里多再跳回來（index.html applyTraLivePayload 的 traTentativeDelay）。
// 用網頁實作和真實班表餵連續幾包官方回報，量列車吃到的誤點秒數；不連線、不開瀏覽器。
// 跑法：node scripts/verify_tra_tentative_delay.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInContext } from 'node:vm';
import { makeSandbox } from './build_run_profiles.mjs';
import { extract, loadIndexSource } from './lib/extract_from_index.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), page = join(root, 'index.html');
const read = key => JSON.parse(readFileSync(join(root, 'data', key + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log(`${cond ? '  ok ' : 'FAIL'} ${name}${cond || extra === undefined ? '' : ' — ' + extra}`); };

const ctx = makeSandbox(page);
Object.assign(ctx, { IS_NATIVE_APP: false, window: {}, TRA_INFER: '', TRA_UNREPORTED: false, evalTraAnomaly() {}, tzOffsetSec: () => 28800 });
runInContext(extract(loadIndexSource(page), [
  'photoRide', 'schedWrapT', '_clockSkewSamples', 'CLOCK_SKEW_WARN_MS', 'clockSkewMs', 'clockSkewBad', 'liveFresh', 'isPlayTrain', '_traLF', '_traPrime',
  'traObservationNow', 'liveDataAgeMs', 'liveActive', 'reportedPlatform', '_traCrowd', 'traStnKey', 'nowSecOfDay', 'traInferMode', 'traUnreportedSec',
  '_traLiveStationObs', '_traLiveStationRevision', 'traLiveTrain', 'traLiveSourceSec', 'traLiveStationEvent', 'traLiveRowRank', 'preferTraLiveRow',
  'traLateRun', 'applyTraLivePayload', 'traHeldSec', 'liveDelaySec'
]), ctx);

const schedule = read('tra_schedule_dense'), midnight = Date.parse(schedule.date + 'T00:00:00+08:00');
const info = Object.fromEntries(Object.values(read('tra_station_info')).map(x => [ctx.traStnKey(x.name), x]));
const id = s => String(info[ctx.traStnKey(s.name)].id), day = s => s.depSec > 28800 && s.depSec < 64800;
// k＝停兩分鐘內的一般停靠站；p＝不停的通過站，前一站也對得到站碼
const pick = test => { for (const t of schedule.trains) { const i = t.stops.findIndex((s, i) => i > 0 && i + 2 < t.stops.length && day(s) && info[ctx.traStnKey(s.name)] && info[ctx.traStnKey(t.stops[i - 1].name)] && test(s)); if (i > 0) return { tr: { ...t, sys: 'tra_sched', _rday: schedule.date }, i }; } };
const halt = pick(s => s.stop !== false && s.depSec > s.arrSec), through = pick(s => s.stop === false);
ok('資料裡找得到停靠站與通過站的樣本', !!halt && !!through);

let now = 0; ctx.Date = { now: () => midnight + now * 1000, parse: Date.parse };
const iso = sec => new Date(midnight + sec * 1000).toISOString();
// 每包 [來源時刻, 站序, 誤點分]，60 秒後送達；回傳每包送達當下列車吃到的誤點、看板要顯示的誤點
function feed({ tr }, packets, { recent } = {}) {
  runInContext('_traLiveStationObs.clear(); _traCrowd.clear()', ctx);
  Object.assign(ctx.state, { trains: [tr], live: null, mode: 'sched', schedSystems: [{ id: 'tra_sched', live: true }], clockAtNow: true, stnInfoMap: info });
  const row = ([, i, delay]) => ({ no: String(tr.train), sta: id(tr.stops[i]), status: 2, delay }), out = [];
  const send = (p, extra) => { now = p[0] + 60; ctx.state.simSec = now; ctx.applyTraLivePayload({ at: iso(p[0]), trains: [row(p)], ...extra }); out.push([ctx.liveDelaySec(tr), ctx.liveDelaySec(tr) + ctx.traHeldSec(tr)]); };
  packets.forEach((p, n) => send(p, n === 0 && recent ? { recent: recent.map(q => ({ at: iso(q[0]), trains: [row(q)] })) } : {}));
  return { pos: out.map(x => x[0]).join(), shown: out.map(x => x[1]).join() };
}
const D = halt.tr.stops[halt.i].depSec, i = halt.i;
const eq = (name, got, pos, shown) => ok(name, got.pos === pos && got.shown === shown, JSON.stringify(got));
eq('停靠站：加一分、下一包收回，位置不動，看板照官方', feed(halt, [[D + 8, i, 0], [D + 68, i, 1], [D + 128, i, 0]]), '0,0,0', '0,60,0');
eq('停靠站：下一包還在就照官方的走', feed(halt, [[D + 8, i, 0], [D + 68, i, 1], [D + 128, i, 1]]), '0,0,60', '0,60,60');
eq('停靠站：同一包重送沿用原判定', feed(halt, [[D + 8, i, 0], [D + 68, i, 1], [D + 68, i, 1], [D + 128, i, 0]]), '0,0,0,0', '0,60,60,0');
eq('停靠站：連續第二次加分當下生效', feed(halt, [[D + 8, i, 0], [D + 68, i, 1], [D + 128, i, 2]]), '0,0,120', '0,60,120');
eq('停靠站：晚到的加分（過了一分半以後）當下生效', feed(halt, [[D + 38, i, 0], [D + 98, i, 1]]), '0,60', '0,60');
eq('停靠站：一次加兩分當下生效', feed(halt, [[D + 8, i, 0], [D + 68, i, 2]]), '0,120', '0,120');
eq('原本就晚的車也一樣', feed(halt, [[D + 308, i, 5], [D + 368, i, 6], [D + 428, i, 5]]), '300,300,300', '300,360,300');
const P = through.tr.stops[through.i].depSec, j = through.i;
eq('通過站：剛報到就加一分、下一包收回，位置不動', feed(through, [[P - 30, j - 1, 0], [P + 30, j, 1], [P + 90, j, 0]]), '0,0,0', '0,60,0');
eq('停靠站：剛報到的加分是真的，當下生效', feed(halt, [[D - 30, i - 1, 0], [D + 30, i, 1]]), '0,60', '0,60');
eq('重新開頁：從附帶歷史得到跟連續觀看一樣的位置', feed(halt, [[D + 68, i, 1], [D + 128, i, 0]], { recent: [[D + 8, i, 0], [D + 68, i, 1]] }), '0,0', '60,0');
ctx.TRA_TENTATIVE = false;
eq('反向對照：關掉規則就會退一分再跳回來', feed(halt, [[D + 8, i, 0], [D + 68, i, 1], [D + 128, i, 0]]), '0,60,0', '0,60,0');
console.log(`${pass} 過 ${fail} 紅`); process.exit(fail ? 1 : 0);
