// 開列車的施工慢行（drive/core/works.js、drive/data/slow.json）：日期、方向、車次挑得對不對，套上去開不開得完、誤點有沒有寬免。
// 用法：node scripts/check_drive_works.mjs
import { ride } from './check_drive_trips.mjs';

const L = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ planned, locateWorks }, { enforce }, { byId }, { listServices, buildRun }, { openLines }] = await Promise.all(['core/works.js', 'core/notices.js', 'data/vehicles.js', 'core/services.js', 'core/journey.js'].map(L));
let bad = 0;
const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? '✓' : '✗'} ${name}${pass ? '' : `：${more}`}`); };

// 挑一班真的會經過（或停、或不停）那一站的車，開前後幾站
async function train(dirId, date, at, { stops = null, after = 0, no = null } = {}) {
  for (const s of await listServices({ dirId, date })) {
    const legs = s.legs.filter((l) => l.dirId === dirId), k = legs.findIndex((l) => l.to === at);
    if (k < 1 || k > legs.length - 2 || s.dep < after || no && String(s.no) !== no || stops !== null && !!legs[k].stops !== stops) continue;
    let a = k, b = k + 1;
    while (a > 0 && !legs[a - 1].stops) a--;
    while (b < legs.length - 1 && !legs[b].stops) b++;
    if (a > 0) a--;                                     // 多開一站，慢行才不會落在起步的地方
    while (a > 0 && !legs[a - 1].stops) a--;
    return { mode: 'service', dirId, fromStop: legs[a].legIndex, toStop: legs[b].legIndex + 1, service: s, vehicleId: s.vehicleId, date, startSec: legs[a].dep, assist: 'easy', pace: 1 };
  }
  throw new Error(`${dirId} ${date} 找不到經過 ${at} 的車`);
}
async function zones(config) {
  const vehicle = byId(config.vehicleId), run = await buildRun(config), lines = await openLines(run, vehicle), found = locateWorks(await planned({ config, run }), { run, lines, vehicle });
  enforce(found, { run, lines, vehicle });
  return { found, vehicle, lines, text: found.map((z) => `${z.a}＝${z.b} ${z.kmh}`).join('、') };
}
const is = async (name, config, want) => { const { text } = await zones(config); ok(`${name}：${want || '沒有慢行'}`, text === want, text || '沒有慢行'); };

const [A, B] = ['tra-west-north-a', 'tra-west-north-b'];
for (const [date, want] of [['2026-04-25', ''], ['2026-04-28', '桃園＝中壢 40'], ['2026-05-03', '桃園＝中壢 60'], ['2026-05-07', '桃園＝中壢 80'], ['2026-05-08', '']]) await is(`內壢 南下 ${date}`, await train(A, date, '內壢', { after: 36000 }), want);
for (const [date, want] of [['2026-04-28', '中壢＝內壢 40、內壢＝桃園 40'], ['2026-05-10', '中壢＝內壢 80、內壢＝桃園 40'], ['2026-05-27', '中壢＝內壢 80、內壢＝桃園 80'], ['2026-05-28', '']]) await is(`內壢 北上 ${date}`, await train(B, date, '內壢', { after: 36000 }), want);
await is('板橋樹林 11/30 早上，還沒寫 60 的時候', { ...await train(A, '2026-11-30', '浮洲', { after: 25200 }) }, '');
await is('板橋樹林 11/30 下午南下', await train(A, '2026-11-30', '浮洲', { after: 50400 }), '浮洲＝樹林 60');
await is('板橋樹林 11/30 下午北上', await train(B, '2026-11-30', '浮洲', { after: 50400 }), '');
await is('高鐵台南 6/12 南下', await train('thsr-main-a', '2026-06-12', '嘉義', { after: 36000 }), '台南＝台南 70');
await is('高鐵雲林 7/14 北上不停', await train('thsr-main-b', '2026-07-14', '雲林', { stops: false }), '雲林＝雲林 70');
await is('高鐵台中 9/8 南下有停', await train('thsr-main-a', '2026-09-08', '台中', { stops: true }), '台中＝台中 70');
await is('今天', await train(A, '2026-12-29', '內壢', { after: 36000 }), '');
{
  const c = await train(A, '2026-04-28', '內壢', { after: 36000 }), run = await buildRun(c), n = async (more) => (await planned({ config: { ...c, ...more }, run })).length;
  ok('今日任務、每週挑戰、任務、教學、試開不套', await n({}) > 0 && !(await n({ daily: {} }) + await n({ week: {} }) + await n({ missionId: 'x' }) + await n({ lessonId: 'x' }) + await n({ trial: true })));
}

// 照指示開過去：慢行裡面不超速、沒有冒進、停得準，慢掉的時間記成不算玩家的
const DRIVES = [['內壢南下 40', A, '2026-04-28', '內壢', { after: 36000 }], ['內壢北上 80、40', B, '2026-05-10', '內壢', { after: 36000 }], ['板橋樹林 60', A, '2026-11-30', '浮洲', { after: 50400 }],
  ['高鐵台南 70', 'thsr-main-a', '2026-06-12', '嘉義', { after: 36000 }], ['高鐵雲林 70 不停', 'thsr-main-b', '2026-07-14', '雲林', { stops: false }], ['高鐵台中 70 有停', 'thsr-main-a', '2026-09-08', '台中', { stops: true }]];
await Promise.all(DRIVES.map(async ([name, dirId, date, at, more]) => {
  const config = await train(dirId, date, at, more), { found, vehicle } = await zones(config);
  let over = 0, inside = 0, excused = 0, late = -Infinity;
  const r = await ride(dirId, vehicle, { made: config, watch: (snap) => { const z = found.find((x) => snap.m >= x.from && snap.m < x.to); if (z) { inside++; over = Math.max(over, Math.abs(snap.v) * 3.6 - z.kmh); } excused = Math.max(excused, snap.excused); if (snap.late !== null) late = Math.max(late, snap.late); } });
  ok(`${name}（${config.service.no} 次 ${vehicle.id}）：最多超過 ${over.toFixed(1)}，寬免 ${Math.round(excused)} 秒，最晚 ${Math.round(late)} 秒`, inside > 0 && over < 3 && excused > 0 && !r.bad.length, `${inside} ${r.bad.join('、')}`);
}));
process.exit(bad ? 1 : 0);
