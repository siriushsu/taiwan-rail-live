// 追回誤點：拿存下來的即時誤點，看挑得出幾班、預告等誰等多久，再讓自動駕駛一班一班開完，不開瀏覽器。
// 用法：node scripts/check_drive_catchup.mjs <tra-live 存成的 json> [--list 只列班次]
//       存檔：curl 'https://railisland.tw/api/tra-live' > tra-live.json（要跟時刻表同一份資料的日期）
// 有一班開不完、闖紅燈、照規矩開也達不到目標，或等得比預告久很多，離開碼就是 1。
import fs from 'node:fs';
import { ride } from './check_drive_trips.mjs';

const args = process.argv.slice(2), has = (x) => args.includes(x), saved = JSON.parse(fs.readFileSync(args.find((x) => !x.startsWith('--')))), read = globalThis.fetch;
const Real = Date, NOW = Real.parse(saved.at) + 30000;
globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [NOW])); } static now() { return NOW; } };
// 對答案用的兩份假紀錄：今天的 9999 次只記到高雄，前一天的同一車次有記到鳳山
const said = (x) => ({ ok: true, status: 200, json: async () => x }), eve = new Real(Real.parse(saved.at.slice(0, 10)) - 864e5).toISOString().slice(0, 10);
const RECORDS = { 'station-events?train=9999': { date: saved.at.slice(0, 10), events: [{ sta: '4400', delay: 4 }] }, [`delay-replay?date=${eve}`]: { day: eve, names: ['高雄', '鳳山'], tr: [['9999', [0, 1], [600, 610], [7, 6]]] } };
globalThis.fetch = async (url) => (/\/api\/tra-live/.test(url) ? said(saved) : RECORDS[String(url).split('/api/')[1]] ? said(RECORDS[String(url).split('/api/')[1]]) : /\/api\//.test(url) ? { ok: false, status: 404 } : read(url));
const { listCatchups, createTally, outcome, verdict } = await import('../drive/core/catchup.js'), { createLog } = await import('../drive/core/duty.js'), { byId } = await import('../drive/data/vehicles.js');
const clock = (t) => [t / 3600 % 24, t / 60 % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':'), NAMES = { train: '前車', meet: '會車', overtake: '待避' };

const began = performance.now(), { list, snap } = await listCatchups();
console.log(`${snap.date} ${clock(snap.sec)}，${Object.keys(snap.delays).length} 班誤點，挑出 ${list.length} 班（${Math.round(performance.now() - began)} ms）`);
let bad = list.length ? 0 : 1;
for (const made of list) {
  const { catchup: c, service: s } = made, vehicle = byId(made.vehicleId), told = c.waits.map((w) => `${w.at}${w.near ? '' : '外'}${NAMES[w.why]}${w.who} ${w.sec}s`).join('、') || '不用等';
  console.log(`  ${s.no} ${s.type[0]} ${made.vehicleId} ${s.legs.find((l) => l.dirId === made.dirId && l.legIndex === made.fromStop).from}→${c.goal.to} ${Math.round((c.due + c.late - c.begin) / 60)} 分，晚 ${c.late / 60} 分，${c.goal.even ? '追得平' : `目標追回 ${c.goal.sec} 秒`}｜${told}`);
  if (has('--list')) continue;
  const log = createLog(), wrong = [];
  let tally = null, seen = null;
  const out = await ride(made.dirId, vehicle, { made: { ...made, assist: vehicle.loco ? 'standard' : 'real' }, assist: vehicle.loco ? 'standard' : 'real', watch(snap, input, { lines, run }) {
    if (snap.safety.warn === 'vigilance' || snap.safety.lamps.ack) for (const l of lines) l.safety.ack();
    tally ??= createTally({ run });
    log.update(snap);
    if (snap.doors === 'opening' && seen !== snap.leg.to) { seen = snap.leg.to; tally.arrive({ station: snap.leg.to, late: snap.late }); }
  } });
  const waited = log.list.reduce((sum, w) => sum + w.sec, 0), end = tally.result(waited), hint = c.waits.reduce((sum, w) => sum + w.sec, 0);
  wrong.push(...out.bad.filter((x) => !/^停偏|rollback/.test(x)));
  if (!end.done) wrong.push('沒開到終點');
  if (!end.met) wrong.push('照規矩開也達不到目標');
  if (waited - hint > 120) wrong.push(`預告等 ${hint} 秒，真的等 ${Math.round(waited)} 秒`);   // 等得比較少是跟在前車後面慢慢開，沒有真的停下來
  bad += wrong.length > 0;
  console.log(`     追回 ${end.got} 秒${end.even ? '，追平' : ''}｜${tally.rows.map((r) => `${r.name} ${r.late}`).join('、')}｜等 ${log.list.filter((w) => w.sec >= 10).map((w) => `${w.at}${NAMES[w.why]}${w.who} ${Math.round(w.sec)}s`).join('、') || '沒有'}${wrong.length ? `　✗ ${wrong.join('；')}` : ''}`);
}
// 對答案：即時紀錄會漏站，終點站幾乎都沒有；過了該到的時間就要說結果，不能一直說還在路上
const date = saved.at.slice(0, 10), sec = (NOW / 1000 + 28800) % 86400, want = (name, got, ok) => { if (String(got) !== String(ok)) { bad++; console.log(`✗ 對答案 ${name}：${got}，應該是 ${ok}`); } };
for (const [name, day, due, real, ok] of [['到了', date, sec - 900, [240, 180], 'done'], ['過了時間、終點沒紀錄', date, sec - 900, [240, null], 'near'], ['過了時間、整段沒紀錄', date, sec - 900, [null, null], 'none'],
  ['還沒到', date, sec + 600, [240, null], 'on'], ['還沒進這一段', date, sec + 600, [null, null], 'soon'], ['隔天才看', eve, 86000, [240, null], 'near']]) want(name, verdict({ date: day, due, late: 180 }, real).say, ok);
want('今天的紀錄', await outcome({ date, no: '9999' }, ['高雄', '鳳山']), [240, null]);
want('隔天看要查那一天', await outcome({ date: eve, no: '9999' }, ['高雄', '鳳山']), [420, 360]);
// 速限可以關掉的話，這個玩法要排除：關掉就不記超速，「超速的那一站不算」會落空
const rule = fs.readFileSync(new URL('../drive/main.js', import.meta.url), 'utf8').match(/const choosy = [^;]*;/)?.[0];
if (rule && !/!config\.catchup\b/.test(rule)) { bad++; console.log('✗ drive/main.js：追回誤點也能關掉速限（choosy 要加 !config.catchup）'); }
process.exit(bad ? 1 : 0);
