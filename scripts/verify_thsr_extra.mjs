#!/usr/bin/env node
// 高鐵當日加開補班的守門。跑法：node scripts/verify_thsr_extra.mjs
// fixture 是高鐵官網 2026-12-24 加開公告（公告頁表格與列表 JSON 各一份）；上游全用行內 fetch 替身。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _thsr } from '../worker.js';
import { thsrParseExtras, THSR_NEWS_URL, THSR_EXTRA_NOTE } from './thsr_extra.mjs';
import { openTestDb } from './d1_local.mjs';

const { thsrExtraCheck, thsrSelfHeal, ingestThsrSchedule, thsrSchedule, thsrBuildStationMap } = _thsr;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(path.join(ROOT, p), 'utf8');
let fail = 0;
const ok = (name, pass, detail = '') => { if (!pass) fail++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };

const dense = JSON.parse(read('data/thsr_schedule_dense.json'));
const stationMap = thsrBuildStationMap(dense);
const TABLE = read('scripts/fixtures/thsr_extra_20261224.html');
const RECORD = JSON.parse(read('scripts/fixtures/thsr_extra_20261224.json'))[0];
const DAY = '2026-12-24';
const ST = ['南港', '台北', '板橋', '桃園', '新竹', '苗栗', '台中', '彰化', '雲林', '嘉義', '台南', '左營'];
// 照公告字面手抄
const EXPECT = {
  8815: '13:15 13:26 13:35 13:50 14:02 14:15 14:36 14:50 15:04 15:20 15:38 15:50',
  8855: '- 18:05 18:13 18:27 18:38 18:49 19:08 19:19 19:29 19:43 20:02 20:15',
  8857: '- 19:05 19:13 19:27 19:38 19:49 20:08 20:19 20:29 20:43 21:02 21:15',
  8529: '- 20:56 21:04 21:17 21:28 21:40 21:56 - - - - -',
};
const want = no => EXPECT[no].split(' ').map((t, i) => t === '-' ? null : `${ST[i]} ${t} ${t}`).filter(Boolean).join('|');
const hm = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}`;
const got = t => t.stops.map(s => `${s.name} ${hm(s.arrSec)} ${hm(s.depSec)}`).join('|');
const nos = trains => trains.map(t => t.train).join(',');

const parse = (content, over = {}, day = DAY) => {
  // 換日的案例把上線日一起換掉，驗的是列裡的日期那一道。
  const r = thsrParseExtras([{ ...RECORD, OnlineTime: day + 'T06:00:00', NewsContent: content, ...over }], day, stationMap, '#E85D0D');
  return { trains: Object.values(r.news).flat(), warnings: r.warnings };
};

for (const [label, content] of [['公告頁 HTML', TABLE], ['列表 JSON', RECORD.NewsContent]]) {
  const { trains, warnings } = parse(content);
  ok(`${label}：四班`, nos(trains) === '8815,8855,8857,8529' && !warnings.length, nos(trains) + ' ' + warnings.join(';'));
  for (const t of trains) ok(`${label}：${t.train} 逐站時刻`, got(t) === want(t.train), got(t) === want(t.train) ? `${t.stops.length} 站` : got(t));
  ok(`${label}：座標與順序`, trains.every(t => t.stops.every((s, i) => s.order === i + 1 && s.stop === true && s.lat === stationMap.get(s.name).lat)));
}

// ── 保守條件：改壞哪一班就只少哪一班；表頭或公告層級的問題整則不補 ──
const without = (name, content, gone, over, day) => {
  const { trains, warnings } = parse(content, over, day);
  const expect = ['8815', '8855', '8857', '8529'].filter(n => !gone.includes(n)).join(',');
  ok(name, nos(trains) === expect && (gone.length === 0 || warnings.length > 0 || over), `得 [${nos(trains)}] ${warnings[0] || ''}`);
};
const ALL = ['8815', '8855', '8857', '8529'];
const sub = (a, b) => { if (!TABLE.includes(a)) throw new Error('fixture 沒有 ' + a); return TABLE.replace(a, b); };
const none = (name, content, over, day) => {
  const { trains, warnings } = parse(content, over, day);
  ok(name, trains.length === 0, `得 [${nos(trains)}] ${warnings[0] || ''}`);
};
none('日期對不上（隔天看同一則）', TABLE, {}, '2026-12-25');
none('日期欄不是今天', sub('12/24 (四)', '12/25 (五)'));
none('星期對不上', sub('12/24 (四)', '12/24 (五)'));
none('不是今天上線的公告（擋去年同月日）', TABLE, { OnlineTime: '2025-12-24T06:00:00' });
without('車次格式不對', sub('>8855<', '>885A<'), ['8855']);
none('站名對不到站表', sub('<th>苗栗</th>', '<th>苗栗北</th>'));
without('時刻不遞增', sub('>18:13<', '>18:01<'), ['8855']);
without('時刻格認不得', sub('>19:13<', '>19:13*<'), ['8857']);
without('劃掉的字', sub('>19:13<', '><s>19:13</s><'), ['8857']);
without('起訖少於兩站', TABLE.replace(/>(21:04|21:17|21:28|21:40|21:56)</g, '>&nbsp;<'), ['8529']);
none('表頭沒有車次欄', sub('<th>車次</th>', '<th>班次</th>'));
none('表頭多一欄認不得', sub('<th>車次</th>', '<th>車次</th><th>自由座</th>'));
none('表頭站序亂掉', TABLE.replace('<th>台北</th>', '<th>@</th>').replace('<th>板橋</th>', '<th>台北</th>').replace('<th>@</th>', '<th>板橋</th>'));
without('少一格', sub('<td title="板橋">18:13</td>', ''), ['8855']);
none('有 colspan', sub('<td title="車次">8815</td>', '<td colspan="2">8815</td>'));
none('取消公告', TABLE, { Title: '今(24)日加開列車取消' });
none('停駛公告', TABLE, { Title: '今(24)日加開列車停駛' });
none('不是當天公告', TABLE, { Title: '12/24 加開 4 班次' });
none('其他語言', TABLE, { Lang: 'EN' });
{
  const late = ['23:15', '23:26', '23:35', '00:10', '00:22', '00:35', '00:56', '01:10', '01:24', '01:40', '01:58', '02:10'];
  const r = parse(EXPECT[8815].split(' ').reduce((h, t, i) => h.replace(`>${t}<`, `>${late[i]}<`), TABLE));
  const t = r.trains.find(x => x.train === '8815');
  ok('跨午夜接 86400', !!t && t.stops[3].arrSec === 86400 + 600 && t.stops.every((s, i) => !i || s.arrSec > t.stops[i - 1].depSec), t ? got(t) : r.warnings[0]);
}

// ── 整條路：ingest → 補班 → 重抓／自癒 → 換日 ──
let nowMs = 0;
Date.now = () => nowMs;
const tw = (iso, hhmm) => Date.parse(`${iso}T${hhmm}:00+08:00`);
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const up = { news: 'ok', records: [RECORD], extraTdx: [], newsHits: 0 };
const tdxRec = (no, a, b) => ({ DailyTrainInfo: { TrainNo: no }, StopTimes: [
  { StopSequence: 1, StationName: { Zh_tw: '台北' }, DepartureTime: a },
  { StopSequence: 2, StationName: { Zh_tw: '左營' }, ArrivalTime: b }] });
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url.url || url);
  if (u === THSR_NEWS_URL) {
    up.newsHits++;
    if (up.news === '500') return new Response('oops', { status: 500 });
    if (up.news === 'html') return new Response('<html>改版了</html>', { status: 200 });
    if (up.news === 'hang') return new Promise((_, rej) => opt.signal.addEventListener('abort', () => rej(new Error('aborted'))));
    return json(up.records);
  }
  if (u.includes('/DailyTimetable/')) return json([tdxRec('0803', '07:00', '09:00'), ...up.extraTdx]);
  if (u.includes('token')) return json({ access_token: 'x', expires_in: 86400 });
  throw new Error('unexpected fetch ' + u);
};
const { DELAY_DB } = openTestDb();
const env = { DELAY_DB, TDX_CLIENT_ID: 'x', TDX_CLIENT_SECRET: 'x', ASSETS: { fetch: async () => json(dense) } };
const row = () => DELAY_DB.prepare("SELECT v, updated FROM kv_blobs WHERE k='thsr_sched'").first();
const dayDoc = async key => JSON.parse((await row()).v).days[key];
const served = async () => (await (await thsrSchedule(new Request('https://railisland.tw/api/thsr-schedule'), env)).json());
const check = hhmm => { nowMs = tw(DAY, hhmm); return thsrExtraCheck({ scheduledTime: nowMs }, env); };
const BASE = '0803', FULL = '0803,8815,8855,8857,8529';

nowMs = tw(DAY, '04:00');
console.warn = () => {}; console.log = (orig => (...a) => { if (!String(a[0]).startsWith('[')) orig(...a); })(console.log);
await ingestThsrSchedule(env);
const before = await served();
ok('起點：只有 TDX', nos(before.trains) === BASE);

ok('不到時刻不查', (await check('08:12')).skipped === 'cadence' && (await check('04:07')).skipped === 'off-hours' && up.newsHits === 0);
for (const mode of ['500', 'html', 'hang']) {
  up.news = mode;
  const a = await row();
  let threw = false;
  try { await check('08:07'); } catch (e) { threw = true; }
  const b = await row();
  ok(`官網 ${mode}：blob 一個字沒動`, threw && a.v === b.v && a.updated === b.updated);
}
up.news = 'ok';

await DELAY_DB.prepare("UPDATE kv_blobs SET updated='2026-12-23 01:15:00' WHERE k='thsr_sched'").run();
const r1 = await check('08:37');
const after = await served();
ok('補上四班', r1.written === true && nos(after.trains) === FULL, nos(after.trains));
ok('頂層鍵不變', JSON.stringify(Object.keys(after)) === JSON.stringify(Object.keys(before)), Object.keys(after).join(','));
ok('來源附註', after.source_notes.endsWith(THSR_EXTRA_NOTE));
ok('不動 updated（自癒照樣知道 TDX 沒更新）', (await row()).updated === '2026-12-23 01:15:00');
ok('別天沒有', nos((await dayDoc('20261225')).trains) === BASE);
ok('懸賞精簡班表也有', !!JSON.parse((await DELAY_DB.prepare("SELECT v FROM kv_blobs WHERE k='thsr_sched_hist'").first()).v).days['20261224']['8855']);
ok('同樣公告不重寫', (await check('09:07')).written === false);

nowMs = tw(DAY, '09:47');
const heal = await thsrSelfHeal({ scheduledTime: nowMs }, env);
ok('自我檢查重抓後仍在、不重複', heal.stale === true && nos((await served()).trains) === FULL, nos((await served()).trains));
up.news = '500';
await ingestThsrSchedule(env);
ok('每日重抓後仍在（官網掛著也在）', nos((await served()).trains) === FULL);
up.news = 'ok';

up.extraTdx = [tdxRec('8855', '18:06', '20:16')];
await ingestThsrSchedule(env);
let d = await served();
const t8855 = d.trains.filter(t => t.train === '8855');
ok('TDX 收了同車次：以 TDX 為準、不重複', t8855.length === 1 && hm(t8855[0].stops[0].depSec) === '18:06' && d.trains.length === 5, nos(d.trains));
await check('10:07');
d = await served();
ok('之後再查公告也不蓋掉 TDX', d.trains.filter(t => t.train === '8855').length === 1 && hm(d.trains.find(t => t.train === '8855').stops[0].depSec) === '18:06');
up.extraTdx = [];
await ingestThsrSchedule(env);

up.records = [{ ...RECORD, NewsContent: TABLE.replace('>18:05<', '>18:04<') }];
await check('10:37');
d = await served();
ok('公告改時刻跟著改', d.trains.length === 5 && hm(d.trains.find(t => t.train === '8855').stops[0].depSec) === '18:04');

nowMs = tw('2026-12-25', '09:15');
await ingestThsrSchedule(env);
d = await served();
ok('換日不殘留', d.date === '20261225' && nos(d.trains) === BASE && !d.source_notes.includes(THSR_EXTRA_NOTE), `${d.date} ${nos(d.trains)}`);
nowMs = tw('2026-12-25', '10:07');
await thsrExtraCheck({ scheduledTime: nowMs }, env);
ok('隔天再查同一則公告不補', nos((await served()).trains) === BASE);

console.info(fail ? `\n${fail} 項 FAIL` : '\n全部通過');
process.exit(fail ? 1 : 0);
