// 台鐵派車照公開的逐股用途修正停靠股與通過股（F3，排在 F2c 之後）。規則與重排在 scripts/lib/tra_station_usage.mjs。
// 只換 pathIds，時刻、待避、列車長度與其他欄位一個都不動；只用 network.json 原本就有的路徑，network.json 不變。
// 保護與 F2c 相同：四份受保護模板整班不動；0913 驗收站與前後各一站不動；具名修復端點、太麻里非電化月台、原生 App 換過走法的路徑不動。
// 冪等：對自己的輸出再跑一次不得有任何改動。
// 用法：node scripts/repair_tra_station_usage.mjs [--write] [--only=站名]   環境變數 DISPATCH、OUT 換讀寫的派車表；V=1 逐份列出
// --only＝只套這一站的規則，別站不動（班表每週換窗，整份重跑會順便換到別站）。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { stationKey } from '../rail-3d/physical/timing.js';
import { withDirectionalTracks } from '../rail-3d/physical/directional-tracks.js';
import { createRouteRuntime } from '../rail-3d/physical/route-runtime.js';
import { retiredPaths } from '../rail-3d/physical/realigned-tracks.js';
import { STATION_USAGE, applyStationUsage } from './lib/tra_station_usage.mjs';
import { createStationConflictModel } from './lib/tra_station_conflicts.mjs';
import { SCHEDULE_REF, loadOvertakeInputs, makeOvertakeJudge, findOvertakePairs, makeMeetCounter } from './lib/tra_overtake_pairs.mjs';

const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), file = process.env.DISPATCH || 'rail-3d/physical/dispatch.json', out = process.env.OUT || file;
const raw = read('rail-3d/physical/network.json'), text = fs.readFileSync(file, 'utf8'), dispatch = JSON.parse(text);
assert.equal(JSON.stringify(dispatch) + (text.endsWith('\n') ? '\n' : ''), text, '派車表不是 JSON.stringify 的原樣，寫回會改到別的位元組');
// 拆掉的股道沒有「留在原股」可選：先換到同一站間還在的那一條，再照規則重排。
const gone = Object.keys(dispatch.plans).filter(k => dispatch.plans[k].pathIds.some(id => retiredPaths[id]));
for (const k of gone) dispatch.plans[k].pathIds = dispatch.plans[k].pathIds.map(id => retiredPaths[id] ?? id);
const proof = read('scripts/fixtures/remaining-routes-0913.json'), taimali = read('scripts/fixtures/taimali-platform-track-0912.json');
const stations = new Map();
for (const c of proof.changes) { if (c.released) continue; const set = stations.get(c.key) || stations.set(c.key, new Set()).get(c.key); for (const n of c.station.split(/[—→]/)) set.add(stationKey('tra_sched', n)); }
const lockedStops = new Set(read('scripts/fixtures/physical-route-conflicts-0912.json').repairs.flatMap(r => r.station.split('—').map(n => r.train + '@' + stationKey('tra_sched', n))));
const only = process.argv.find(a => a.startsWith('--only='))?.slice(7), rules = STATION_USAGE.filter(r => !only || r[1] === only);
assert.ok(rules.length, '規則表沒有這一站：' + only);
const pack = withDirectionalTracks(raw), { joinable } = createRouteRuntime(pack, null);
const plain = s => s.replaceAll('臺', '台'), yields = new Set();
const setup = { pack, rules, yields, rawIds: Object.keys(raw.paths), joinable, guard: { templates: new Set(proof.protectedTemplates), stations }, lockedStops,
  lockedNodes: new Set([taimali.stopNode, taimali.dieselTrack?.stopNode].filter(Boolean).map(String)) };
// 第二步：表定的待避與交會。停靠車從無月台股搬回正線，可能正好和表定從旁通過、對向交會的車同一股。
// 用閘門 verify_tra_overtake_tracks.mjs 同一份衝突模型，拿釘住的班表窗、考卷日與目前這兩週的班表一起比改前改後：
// 改後才出現的重疊（待避對穿越或停成正線、單線交會共用節點、同節點停站 B、停站時被壓過 C），把造成它的那一站換成清單裡的下一股，
// 清單用完就留在原股。每一輪只增加「不准搬到的節點」，最壞是全部留在原股，一定會停。
const pinned = loadOvertakeInputs({ scheduleRef: SCHEDULE_REF, withExam: true }), week = loadOvertakeInputs({ scheduleRef: null, withExam: false });
const extraDays = [...pinned.extraDays, ...Object.keys(week.sched.dates).filter(d => !pinned.sched.dates[d]).map(day => ({ day, sched: week.sched, timed: week.timed }))];
// 班表上誰在哪一站讓同向的後車追過 → Map('車次鍵@站鍵' → 天)。通過時刻落在停站時窗內的都算；通過時刻是推估的，差一分鐘以內時看前一站先開、後一站後到。
function yielding(S, { pairs, near }) {
  const at = (day, st, key) => { const c = S.cells.get(day)?.get(st), d = c?.dwell.find(x => x.key === key), p = d || c?.pass.find(x => x.key === key); return d ? [d.a, d.b] : p && [p.t, p.t]; };
  const overtaken = ({ day, q, p }) => { const names = S.trainOf.get(q.key).names, [a, b, x, y] = [q, p].flatMap(t => [at(day, names[q.i - 1], t.key), at(day, names[q.i + 1], t.key)]); return !!(a && b && x && y) && a[1] < x[0] && b[0] > y[1]; };
  const out = new Map(), add = (q, st, day) => { const k = q.key + '@' + st; (out.get(k) || out.set(k, new Set()).get(k)).add(day); };
  for (const c of pairs) for (const day of c.days) add(c.q, c.st, day);
  for (const c of near) if (overtaken(c)) add(c.q, c.station, c.day);
  return out;
}
const log = console.log, overlaps = plans => {
  console.log = () => {};
  const S = createStationConflictModel({ net: raw, dispatch: structuredClone({ ...dispatch, plans }), sched: pinned.sched, timed: pinned.timed, protectedPlanKeys: new Set(Object.keys(pinned.protectedPlans)),
    report: { materialised: 0 }, stats: {}, roster: 'f2b', base: pinned.base, extraDays });
  console.log = log;
  const J = makeOvertakeJudge(S), found = findOvertakePairs(S), { pairs } = found, out = new Map(), put = (kind, st, a, b) => out.set([kind, st, a.key, b.key].join('|'), { st, sides: [a, b].map(x => S.trainOf.get(x.key)) });
  for (const c of pairs) { const v = J.verdict(c, S.current.get(c.q.key), S.current.get(c.p.key)); if (v.viol) put(v.kind === 'shared' ? '待避重疊' : '待避停正線', c.st, c.q, c.p); }
  const met = []; makeMeetCounter(S, pinned.sections).perDay({ collect: met }); for (const m of met) put('交會', m.st, m.x, m.y);
  // C 的模型把停站時窗前後各放寬 60 秒（通過時刻是推估的）；這裡只收真的落在停站時窗內的，否則前後車跟得近就會被當成重疊、退回錯的股。
  const inside = c => S.cells.get(c.day).get(c.st).pass.some(p => p.key === c.y.key && p.i === c.y.i && p.t >= c.x.a && p.t <= c.x.b);
  for (const c of S.allConflicts()) if (c.type === 'B' || inside(c)) put(c.type, c.st, c.x, c.y);
  // 全部班表裡只開一天、跟別班借計畫的加開車：不為了它把天天開的那班留在錯的股，地圖播放時會逐日替它另選一股。
  const runs = new Map(); for (const [day, cells] of S.cells) for (const c of cells.values()) for (const x of [...c.dwell, ...c.pass]) (runs.get(x.key) || runs.set(x.key, new Set()).get(x.key)).add(day);
  for (const [id, { sides }] of out) if (sides.some(t => t.sourceKey && t.sourceKey !== t.key && runs.get(t.key)?.size === 1)) out.delete(id);
  overlaps.waits = yielding(S, found); overlaps.sources = new Map([...S.trainOf.values()].map(t => [t.key, t.sourceKeys || [t.sourceKey]]));
  return out;
};
const before = overlaps(dispatch.plans), lentBefore = overlaps.sources, avoid = new Set(), nodeOf = (plan, i) => i < plan.pathIds.length ? pack.paths[plan.pathIds[i]].from : pack.paths[plan.pathIds[i - 1]].to;
// 待避車是誰只看班表，跟停哪一股無關，用改前那一次找到的就好。只有一天的（遇到加開車）不算平常在待避；借別班計畫的加開車不算在被借的那一班頭上。
for (const [x, days] of overlaps.waits) { const [key, st] = x.split('@'); if (days.size > 1) for (const k of lentBefore.get(key).map(k => k ?? key)) if (k.split(':')[1] === key.split(':')[1]) yields.add(k + '@' + plain(st.slice(10))); }
let run, left;
for (let round = 1; ; round++) {
  run = applyStationUsage({ ...setup, dispatch, avoid });
  left = [...overlaps(run.plans)].filter(([id]) => !before.has(id));
  const size = avoid.size;
  for (const [, { st, sides }] of left) {
    // 先找在這一站被搬過的（待避車在前），兩班都沒搬就看前後站
    const moved = d => sides.flatMap(t => [...new Set([t.key, t.sourceKey, ...(t.sourceKeys || [])])].filter(k => run.changed.has(k)).flatMap(k => {
      const names = JSON.parse(dispatch.plans[k].stopSignature).map(x => plain(x[0])), at = names.indexOf(plain(st));
      return at < 0 ? [] : [at - d, at + d].filter((i, x, all) => i >= 0 && i < names.length && all.indexOf(i) === x && nodeOf(run.plans[k], i) !== nodeOf(dispatch.plans[k], i)).map(i => k + '@' + i + '@' + nodeOf(run.plans[k], i));
    }));
    // 兩班在這一站都沒被搬：加開車接力借的計畫因為別站換股而改借了另一份，把原本借的那份整份留在原股
    const lost = () => sides.flatMap(t => (lentBefore.get(t.key) || []).filter(k => run.changed.has(k) && !overlaps.sources.get(t.key)?.includes(k))).flatMap(k =>
      JSON.parse(dispatch.plans[k].stopSignature).map((_, i) => [i, nodeOf(run.plans[k], i)]).filter(([i, node]) => node !== nodeOf(dispatch.plans[k], i)).map(([i, node]) => k + '@' + i + '@' + node));
    const pick = moved(0)[0] ?? moved(1)[0]; for (const x of pick ? [pick] : lost()) avoid.add(x);
  }
  console.log(`第 ${round} 輪：改後才有的重疊 ${left.length} 件，不准搬到的節點累計 ${avoid.size} 個`);
  if (avoid.size === size) break;
}
const { plans, changed, stay, kept } = run;
const again = applyStationUsage({ ...setup, dispatch: { ...dispatch, plans }, avoid });
assert.deepEqual([...again.changed.keys()], [], '第二次還有計畫要換');
if (left.length) console.log('仍有改後才有的重疊：' + left.map(([id]) => id.replaceAll('tra_sched:', '')).join('、'));
const rest = p => { const { pathIds, ...o } = p; return o; };
for (const [k, p] of Object.entries(dispatch.plans)) assert.deepEqual(rest(plans[k]), rest(p), k + ' 除了路徑以外也變了');
const verified = [...gone, ...changed.keys()].filter(k => proof.afterPlans[k]);
if (gone.length) console.log(`從拆掉的股道換走 ${gone.length} 份：${gone.map(k => k.slice(10)).join('、')}`);
console.log(`換股的計畫 ${changed.size} 份；為保留站間最長路徑還原 ${kept.length} 份；換不到清單內股道 ${stay.length} 站次`);
if (process.env.V) { for (const [k, n] of changed) console.log(k, n); console.log(kept.map(x => x.join(' ')).join('\n')); console.log(stay.map(x => x.join(' ')).join('\n')); }
if (verified.length) console.log(`0913 驗收計畫被換到驗收站以外的段 ${verified.length} 份，要重釘：node scripts/repin_remaining_routes.mjs ${out} "<說明>"`);
if (process.argv.includes('--write')) { fs.writeFileSync(out, JSON.stringify({ ...dispatch, plans }) + (text.endsWith('\n') ? '\n' : '')); console.log('已寫入', out); }
