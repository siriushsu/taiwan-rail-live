// 官方還沒報到下一站，車就不再往前開（index.html 的 traUnreportedSec）。用網頁實作和真實班表，配固定的官方站號與誤點；不連線、不開瀏覽器。
// 跑法：node scripts/verify_tra_unreported.mjs
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInContext } from 'node:vm';
import { makeSandbox } from './build_run_profiles.mjs';
import { extract, loadIndexSource } from './lib/extract_from_index.mjs';
import { _crowd } from '../worker.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), page = join(root, 'index.html');
const read = key => JSON.parse(readFileSync(join(root, 'data', key + '.json'), 'utf8'));
let pass = 0, fail = 0;
const ok = (name, cond, extra) => { cond ? pass++ : fail++; console.log(`${cond ? '  ok ' : 'FAIL'} ${name}${cond || extra === undefined ? '' : ' — ' + extra}`); };

const ctx = makeSandbox(page);
Object.assign(ctx, { IS_NATIVE_APP: false, window: {}, TRA_INFER: '' }); // 站內待避推定另有重播量測，這裡關掉
runInContext(extract(loadIndexSource(page), [
  'photoRide', 'schedWrapT', '_clockSkewSamples', 'CLOCK_SKEW_WARN_MS', 'clockSkewMs', 'clockSkewBad', 'liveFresh', 'isPlayTrain', '_traLF',
  '_traPrime', 'traObservationNow', 'liveDataAgeMs', 'liveActive', 'reportedPlatform', '_traCrowd', 'traStnKey', 'nowSecOfDay', 'traInferMode',
  'TRA_NO_REPORT', 'TRA_UNREPORTED_LATE_SEC', 'TRA_SKIP_AFTER', '_traNextReport', 'traNextReport', '_traInferHist', '_traInferFrames', '_traInferMids', 'traInferMid', 'traInferIndex', 'TRA_LOST_FOLLOWERS', '_traLost', 'traBackAfterEnd', 'traLostReport', 'traUnreportedSec', 'liveDelaySec',
]), ctx);
const NO = new Set(runInContext('[...TRA_NO_REPORT]', ctx));
ok('U1 網頁與伺服器的「從來不報的站」是同一份', NO.size > 50 && NO.size === _crowd.CROWD_NO_REPORT.size && [...NO].every(x => _crowd.CROWD_NO_REPORT.has(x)));

const schedule = read('tra_schedule_dense'), key = s => ctx.traStnKey(s.name), midnight = Date.parse(schedule.date + 'T00:00:00+08:00');
const known = new Set(Object.values(read('tra_station_info')).map(x => ctx.traStnKey(x.name)));
ok('U2 名單上的站名都對得到站碼表', [...NO].every(x => known.has(x)), [...NO].filter(x => !known.has(x)).join(' '));
// 真實班次：第 k 站已報到，下一站從來不報、再下一站（n）會報，n 不是終點
let tr, k;
for (const t of schedule.trains) {
  k = t.stops.findIndex((s, i) => i > 0 && i + 3 < t.stops.length && s.depSec > 28800 && s.depSec < 64800 && !NO.has(key(s)) && NO.has(key(t.stops[i + 1])) && !NO.has(key(t.stops[i + 2])));
  if (k > 0) { tr = { ...t, sys: 'tra_sched', _rday: schedule.date }; break; }
}
const s = tr.stops, n = k + 2;
ctx.tzOffsetSec = () => 28800;
let now = 0; ctx.Date = { now: () => midnight + now * 1000, parse: Date.parse };
const twin = no => ({ ...tr, train: no });
Object.assign(ctx.state, { trains: [tr, twin('A1'), twin('A2'), twin('A3')], mode: 'sched', schedSystems: [{ id: 'tra_sched', live: true }], clockAtNow: true });
// at：表定時刻軸走到哪裡；delay：官方誤點（分）；idx：官方報到第幾站；age：官方資料幾秒前；ahead：模擬時鐘比現在快幾秒
function shift(at, { delay = 30, idx = k, age = 30, ahead = 0, status = 2, carry = false } = {}) {
  now = at + delay * 60; ctx.state.simSec = now + ahead;
  const row = { sta: 'x', status, delay, stopIndex: idx, idx, day: schedule.date };
  ctx.state.live = { map: new Map(carry ? [] : [[String(tr.train), delay]]), obs: new Map(carry ? [] : [[String(tr.train), row]]), carry: new Map(carry ? [[String(tr.train), row]] : []),
    platforms: new Map(), departures: new Map(), at: midnight + now * 1000 - 5e3, srcMs: midnight + (now - age) * 1000 };
  runInContext('liveActive.memo = null', ctx);
  return ctx.liveDelaySec(tr);
}
const v = 1800, at = s[n].arrSec, name = `${tr.train} 次 ${s[k].name}→${s[k + 1].name}（不報）→${s[n].name}`;
console.log('夾具：' + name);
ok('U3 還沒到下一個會報的站：照官方誤點', shift(at - 30) === v && shift(s[k + 1].arrSec + 5) === v);
ok('U4 過了 120 秒寬限以內：照官方誤點，車不在站前頓住', shift(at + 60) === v && shift(at + 120) === v);
const held = [130, 600, 3600].map(x => at + x - (shift(at + x) - v));
ok('U5 再久官方都沒報：表定軸停在那一站後 120 秒，車不再往前', held.every(x => x === at + 120), held.join(','));
ok('U6 官方報到那一站：立刻照新的誤點走', shift(at + 40, { idx: n, delay: 45 }) === 2700);
ok('U7 短暫缺列沿用上一筆時一樣停住', shift(at + 600, { carry: true }) === v + 480);
ok('U8 官方一直說準點、車卻沒到下一站：300 秒後停住', shift(at + 299, { delay: 0 }) === 0 && shift(at + 900, { delay: 0 }) === 600);
const a = shift(at + 600, { age: 150 }), b = shift(at + 900, { age: 450 });
ok('U9 官方資料中斷：不再往上加，車照原速往前，不會整排停在站前', a === v + 480 && b === a, a + ',' + b);
ok('U10 快轉到 30 分後：用現在這一刻的落後往前推，不把車釘死', shift(at + 600, { ahead: 1800 }) === v + 480 && shift(at - 600, { ahead: 1800 }) === v);
ok('U11 後面只剩終點或從來不報的站：不停', shift(s.at(-1).arrSec - 1, { idx: s.length - 2 }) === v);
// 官方半途不再更新這班車：比它晚報到第 k 站的車，有兩班已報到它還沒報的第 n 站，才不再停著等
const hist = runInContext('_traInferHist', ctx), T0 = midnight + (at + 1800) * 1000, row = (no, min, idx, late = 0) => hist.set(no, [...(hist.get(no) || []), [T0 + min * 60e3, idx, late, schedule.date]]);
const follow = (list, own = [[-20, 0]]) => { runInContext('_traLost.clear()', ctx); hist.clear(); for (const [min, late] of own) row(String(tr.train), min, k, late); for (const [no, a, b] of list) { row(no, a, k); if (b != null) row(no, b, n); } return shift(at + 600); };
ok('U13 後面只有一班先到（多半是待避讓快車）：照樣停著等', follow([['A1', -15, -5], ['A2', -10]]) === v + 480);
ok('U14 比它早到第 k 站的車不算證據', follow([['A1', -25, -5], ['A2', -24, -4], ['A3', -15, -5]]) === v + 480);
ok('U15 停在第 k 站讓兩班先過、官方還在加它的誤點：剛開走，照樣停著等', follow([['A1', -15, -5], ['A2', -10, -3]], [[-20, 0], [-12, 8], [-2, 18]]) === v + 480);
ok('U16 後面兩班都已報到下一站：這班不在路上，不再停著擋車', follow([['A1', -15, -5], ['A2', -10, -1]]) === v);
hist.clear(); ok('U17 放行以後，歷史被清掉也不會又停回去', shift(at + 900) === v);
ok('U18 官方又報到新的一站：照新的誤點走', shift(at + 40, { idx: n, delay: 45 }) === 2700);
// 官方把車移出名單後又拿舊的一站重報：重新出現時照誤點推已過終點，就是畫面早就收掉的車。seen＝有這班的名單，gone＝有收到、但沒有這班的名單（終點後第幾分）
const frames = runInContext('_traInferFrames', ctx), E0 = midnight + (s.at(-1).arrSec + 1800) * 1000;
const back = (seen, gone, when) => { runInContext('_traLost.clear()', ctx); hist.clear(); frames.clear(); for (const x of [...seen, ...gone]) frames.add(E0 + x * 60e3);
  hist.set(String(tr.train), seen.map(x => [E0 + x * 60e3, k, 30, schedule.date])); return shift(s.at(-1).arrSec + when * 60); };
const wait = when => v + s.at(-1).arrSec + when * 60 - at - 120;
ok('U22 移出名單、過了終點又重報舊的一站：不停著等，收掉的車不會又冒出來', back([-2, -1, 30], [0, 1, 15, 29], 30.5) === v);
ok('U23 舊紀錄已超過保留時間、只看得到重報那一筆：一樣不冒出來', back([30], [0, 15, 29], 30.5) === v);
ok('U24 一直都在名單上的車：過了終點時刻照樣停著等', back([-2, -1, 0, 1, 2], [], 2.5) === wait(2.5));
ok('U25 重新出現時還沒到終點：真的還在跑，照樣停著等', back([-9, -4, -3], [-8, -5], -2.5) === wait(-2.5));
ok('U26 我們自己斷線、中間沒收到名單：不算被移出', back([-2, 30], [], 30.5) === wait(30.5));
hist.clear(); frames.clear();
runInContext('_traLost.clear()', ctx);
ctx.TRA_UNREPORTED = false;
ok('U19 開關關掉回到原本的做法', shift(at + 600) === v);
// 前一次報在基隆的車，官方常不報七堵、直接報汐止；從別站來的車照樣等七堵
const at7 = t => t.stops.findIndex(x => key(x) === '七堵'), names = schedule.trains.map(t => ({ t, s: t.stops, j: at7(t) })).filter(x => x.j > 0 && x.j < x.s.length - 1);
const from = names.filter(x => key(x.s[0]) === '基隆'), other = names.filter(x => key(x.s[0]) !== '基隆');
const next = (x, i) => { const n = ctx.traNextReport(x.s, i); return n < 0 ? null : key(x.s[n]); };
ok('U20 基隆開出的車：下一個會報的站是汐止，不是七堵', from.length > 20 && from.every(x => next(x, 0) !== '七堵') && from.filter(x => next(x, 0) === '汐止').length > 20, from.slice(0, 5).map(x => x.t.train + ':' + next(x, 0)).join(' '));
ok('U21 從別站來的車照樣等七堵', other.length > 20 && other.every(x => { const i = x.s.slice(0, x.j).findLastIndex(y => !NO.has(key(y))); return i < 0 || next(x, i) === '七堵'; }));
console.log(`${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
