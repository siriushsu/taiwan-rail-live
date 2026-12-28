#!/usr/bin/env node
// 台鐵臨時停駛自動處理的守門。跑法：node scripts/verify_tra_cancel.mjs
// fixture 是臺鐵官網 2026-12-26／27 的六則公告與 12/27 官方當日班表的相關車次；上游全用行內 fetch 替身，時鐘固定。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import worker, { _traCancel } from '../worker.js';
import { TRC_NEWS_BASE, TRA_CANCEL_MAX, trcParseDetail, trcParseList, trcParseNotice, trcParseTrain, traCancelClaims, traCancelMatch, traCancelDecide, traStops } from './tra_cancel.mjs';
import { openTestDb } from './d1_local.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FX = JSON.parse(readFileSync(path.join(ROOT, 'scripts/fixtures/tra_cancel_20261227.json'), 'utf8'));
const INFO = JSON.parse(readFileSync(path.join(ROOT, 'data/tra_station_info.json'), 'utf8'));
const nameOf = new Map(Object.values(INFO).map(x => [String(x.id), x.name]));
const odsOf = no => FX.ods.TrainInfos.find(t => t.Train === no);
const DAY = '2026-12-27';
const tw = (hhmm, day = DAY) => Date.parse(`${day}T${hhmm}:00+08:00`);
let fail = 0;
const ok = (name, pass, detail = '') => { if (!pass) fail++; console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };

// ── 六則公告逐則 ──
const N0740 = '8ae4cac3a2b3cb8b01a2b4c817d800c6', N0600 = '8ae4cac3a2b3cb8b01a2b469f26a0045', N2250 = '8ae4cac3a29f310901a2b2dd8ff22bdc';
const show = notice => notice.claims.map(c => {
  const m = traCancelMatch(c, odsOf(c.no), nameOf);
  return `${c.date.slice(5)} ${c.no}${m.kind === 'off' ? '' : m.kind === 'late' ? '→' + m.from : '✗' + m.why}`;
}).sort().join(' ');
const SEVEN = '12-27 3117 12-27 3118→嘉義 12-27 3122 12-27 3127 12-27 3168→嘉義 12-27 3708 12-27 3709';
for (const [label, id, hhmm, want] of [
  ['12/27 07:40', N0740, '2026-12-27T07:40', SEVEN],
  ['12/27 06:00', N0600, '2026-12-27T06:00', SEVEN],
  ['12/26 22:50', N2250, '2026-12-26T22:50', '12-27 3117 12-27 3118→嘉義 12-27 3122'],
  ['12/26 16:00（132 次出軌，只說旅客改乘）', '8ae4cac3a29f310901a2b18c839d29f3', '2026-12-26T16:00', ''],
  ['12/26 21:20（128 次機車故障）', '8ae4cac3a29f310901a2b2e945152be2', '2026-12-26T21:20', ''],
  ['12/26 18:52（128 次機車故障）', '8ae4cac3a29f310901a2b203c2cc2aa0', '2026-12-26T18:52', ''],
]) {
  const d = trcParseDetail(FX.details[id]);
  const n = d && trcParseNotice(d);
  ok(label, !!n && d.pub === Date.parse(hhmm + ':00+08:00') && show(n) === want && !n.lifts.length && !n.clear, n ? `[${show(n)}]` : '內文認不得');
}
ok('列表', trcParseList(FX.list).length === 8 && trcParseList(FX.list)[0].id === N0740 && trcParseList(FX.list)[0].date === DAY);

// ── 寫法：認得的與寧可不套的 ──
const parse = (text, at = tw('06:00'), title = '公告') => trcParseNotice({ title, pub: at, text });
const A = '新營=潮州間3117次(新營05時02分開)';
const nos = n => n.claims.map(c => c.date.slice(8) + ':' + c.no).join(',');
const only = (name, text, want, at, title) => { const n = parse(text, at, title); ok(name, nos(n) === want, `[${nos(n)}]`); };
only('車次在前、全形、台字', '今（２７）日３１１７次新營＝潮州間（新營０５：０２開）停駛', '27:3117');
only('今日', `今日${A}停駛`, '27:3117');
only('明日（12/28）', `明日(12/28)${A}停駛`, '28:3117');
only('12月28日', `12月28日${A}停駛，造成旅客不便，深致歉忱`, '28:3117');
only('過了午夜才發布的「今」是當天', `今(27)日${A}停駛`, '27:3117', tw('00:10'));
only('括號裡的日跟發佈日對不上', `今(27)日${A}停駛`, '', tw('23:58', '2026-12-26'));
only('沒寫日期', `${A}停駛`, '');
only('日期只寫在前面那段原因', `今(27)日搶修，${A}停駛`, '');
for (const w of ['預計', '研議', '可能']) only(w, `今(27)日${w}${A}停駛`, '');
only('預計寫在原因那段', `預計搶修至中午，今(27)日${A}停駛`, '');
only('後面還有但書', `今(27)日${A}停駛，改由新左營特開`, '');
only('沒寫開車時刻', '今(27)日新營=潮州間3117次停駛', '');
only('括號裡不是起站', '今(27)日新營=潮州間3117次(臺南05時40分開)停駛', '');
only('部分列車、只講路段', '今(27)日南迴線列車停駛。今(27)日部分列車截短或停駛', '');
only('名單裡有一班認不得，整句不套', `今(27)日${A}、3199次停駛`, '');
only('同一則前後講不一樣', `今(27)日${A}停駛。今(27)日新營=臺南間3117次(新營05時02分開)停駛`, '');

const N1 = parse(`今(27)日${A}停駛`);
const eff = (...later) => traCancelClaims([...later, N1], DAY).map(c => c.no + '→' + c.to).join(',');
ok('後發布的公告優先', eff() === '3117→潮州' && eff(parse('今(27)日新營=臺南間3117次(新營05時02分開)停駛', tw('07:00'))) === '3117→臺南');
ok('後來沒再提到的照舊', eff(parse('09時10分恢復雙線通車', tw('07:00'))) === '3117→潮州');
ok('後來說恢復行駛', eff(parse('3117次恢復行駛', tw('07:00'))) === '');
ok('後來又提它停駛但寫法認不得', eff(parse('3117次臺南以南停駛', tw('07:00'))) === '');
ok('更正公告', eff(parse(`今(27)日${A}停駛`, tw('07:00'), '更正公告')) === '');
ok('全線恢復正常行駛', eff(parse('全線列車恢復正常行駛', tw('07:00'))) === '' && eff(parse('停駛列車全部恢復行駛', tw('07:00'))) === '');
ok('更早的恢復公告不影響', eff(parse('3117次恢復行駛', tw('05:00'))) === '3117→潮州');

// ── 跟班表核對 ──
const C = { date: DAY, no: '3168', from: '潮州', to: '嘉義', dep: 535, full: false };
const kind = (over, info = odsOf('3168')) => traCancelMatch({ ...C, ...over }, info, nameOf);
ok('核對：前半段', kind({}).kind === 'late' && kind({}).from === '嘉義' && kind({}).cutDep === 728);
ok('核對：整班', kind({ to: '后里' }).kind === 'off');
for (const [name, over, info] of [['起站對不上', { from: '屏東' }], ['時刻對不上', { dep: 536 }], ['終點站不在路線上', { to: '花蓮' }],
  ['寫全區間卻不到終點', { full: true }], ['停後半段', { from: '嘉義', to: '后里', dep: 728 }], ['班表沒有這班', {}, null]]) {
  const m = kind(over, info);
  ok('核對：' + name, m.kind === 'no', m.why);
}

// ── 即時資料 ──
const m3127 = traCancelMatch({ ...C, no: '3127', from: '嘉義', to: '潮州', dep: 335 }, odsOf('3127'), nameOf), m3168 = kind({});
const at = (sta, hhmm, day) => ({ sta, t: tw(hhmm, day) });
const stop = (m, ev, feed, now) => traCancelDecide(m, ev, feed ? tw(feed) : 0, DAY, tw(now));
ok('3127 停在起站仍算停', stop(m3127, [at('4080', '09:00')], '09:00', '09:02') === true);
ok('3127 走到下一站就不藏', stop(m3127, [at('4080', '05:36'), at('4090', '05:44')], '09:00', '09:02') === false);
ok('昨晚的同號車不算', stop(m3127, [at('5000', '00:20')], '09:00', '09:02') === true);
ok('3168 沒出現過仍算停', stop(m3168, [], '09:20', '09:22') === true);
ok('3168 從嘉義照開', stop(m3168, [at('4080', '12:07'), at('4060', '12:20')], '12:30', '12:32') === true);
ok('3168 開進停駛的那一段就不藏', stop(m3168, [at('5000', '09:20')], '09:30', '09:32') === false);
ok('開車前沒有即時資料：照公告', stop(m3168, [], null, '05:00') === true);
ok('開車後即時資料斷在開車前：不藏', stop(m3168, [], '08:50', '09:12') === false);

// ── 整條路：排程 → D1 → 端點 ──
let nowMs = 0;
Date.now = () => nowMs;
const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(nowMs); } static now() { return nowMs; } };
const log = console.log; console.log = (...a) => { if (!String(a[0]).startsWith('[')) log(...a); };
const warns = []; console.warn = (...a) => warns.push(a.join(' '));
const keys = [];
globalThis.caches = { default: { match: async k => { keys.push(new URL(k.url).search); }, put: async () => {} } };
const up = { news: 'ok', list: FX.list, details: { ...FX.details }, hits: [], extra: [] };
globalThis.fetch = async (url, opt = {}) => {
  const u = String(url.url || url);
  if (u.startsWith(TRC_NEWS_BASE)) {
    const page = u.slice(TRC_NEWS_BASE.length);
    up.hits.push(page);
    if (up.news === '500') return new Response('oops', { status: 500 });
    if (up.news === 'html') return new Response('<html>改版了</html>');
    if (up.news === 'hang') return new Promise((_, rej) => { opt.signal.addEventListener('abort', () => rej(new Error('aborted'))); });
    if (page === 'newsList') return new Response(up.list);
    if (page === 'newsList?page=1') return new Response('<table></table>');
    return new Response(up.details[page.split('newsNo=')[1]] || '');
  }
  if (u.endsWith('/JSON/list')) return new Response(['20261226', '20261227', '20261228'].map(d => `<a href="/x/exceptionDataResource/abc${d}">${d}.json</a>`).join(''));
  if (u.includes('exceptionDataResource/abc')) return new Response(JSON.stringify({ ...FX.ods, TrainInfos: [...FX.ods.TrainInfos, ...up.extra] }));
  throw new Error('unexpected fetch ' + u);
};
const { DELAY_DB } = openTestDb();
const M = JSON.parse(readFileSync(path.join(ROOT, 'scripts/fixtures/tra_marks_20261227.json'), 'utf8').replaceAll('2026-12-27', '2026-12-29'));
const sched = structuredClone(M.sched), i1194 = sched.trains.findIndex(x => x[0] === '1194');
sched.dates['2026-12-29'] = sched.dates['2026-12-29'].filter(i => i !== i1194);   // 站上那份少了 1194
const ASSETS = { fetch: async r => Response.json(String(r.url || r).includes('tra_widget_schedule') ? sched : INFO) };
const env = { DELAY_DB, ASSETS };
const tick = (hhmm, day) => { nowMs = tw(hhmm, day); return _traCancel.traCancelCheck({ scheduledTime: nowMs }, env); };
const get = async (hhmm, day) => {
  nowMs = tw(hhmm, day) + 61e3;
  const r = await worker.fetch(new Request('https://railisland.tw/api/tra-daily-trains'), env);
  return { status: r.status, ...(await r.json()), key: keys.at(-1) };
};
const see = (no, sta, hhmm, day = DAY) => DELAY_DB.prepare('INSERT OR REPLACE INTO tra_station_events (service_date,train_no,sta,status,delay,delay_max,obs_at,delay_last,obs_last) VALUES (?,?,?,?,0,0,?,0,?)')
  .bind(day, no, sta, '2', `${day}T${hhmm}:00+08:00`, `${day}T${hhmm}:00+08:00`).run();
const gone = r => ['3117', '3118', '3122', '3127', '3168', '3708', '3709'].filter(n => !r.trains.includes(n)).join(',');
const late = r => (r.lateStart || []).map(t => t.no + t.from).join(',');
const rows = trcParseList(FX.list), listOf = ids => FX.list.replace(/<tr[\s\S]*?<\/tr>/g, tr => ids.some(id => tr.includes(id)) ? tr : '');

ok('時刻不到不連官網', (await tick('03:47')) && (await tick('04:07')) && up.hits.length === 0);
{ // 沒有自動結果時只剩人工名單
  const r = await get('04:07');
  ok('只有人工名單', gone(r) === '3117,3122' && late(r) === '3118嘉義', `${gone(r)}／${late(r)}`);
}
// 12/26 深夜公告的隔日停駛，當天不生效，跨過午夜才生效
up.list = listOf([N2250]);
await tick('23:02', '2026-12-26');
{ const r = await get('23:02', '2026-12-26'); ok('前一晚：還不生效', r.trains.includes('3117') && !('lateStart' in r)); }
{ const r = await tick('00:02'); ok('過了午夜自動生效', r.off.join() === '3117,3122' && r.late.map(t => t.no).join() === '3118', JSON.stringify(r)); }

up.list = FX.list; up.hits.length = 0;
await see('1', '1000', '05:40');
await tick('05:32'); await tick('07:47');
const key0 = (await get('05:33')).key;
{
  const n = up.hits.filter(h => h.startsWith('newsDtl')).length, uniq = new Set(up.hits.filter(h => h.startsWith('newsDtl'))).size;
  ok('抓過的內文不重抓', n === uniq && n === rows.filter(r => r.date >= '2026-12-26').length - 1, `${n} 次`);
}
await see('3127', '4080', '05:26'); await see('1', '1010', '07:45');
await tick('07:52');
{
  const r = await get('07:52');
  ok('公告的七班都生效（3127 掛在起站）', gone(r) === '3117,3122,3127,3708,3709' && late(r) === '3118嘉義,3168嘉義', `${gone(r)}／${late(r)}`);
  ok('count 與名冊一致', r.count === r.trains.length);
  ok('快取鍵跟著自動結果變', r.key !== key0 && r.key.includes('3127') && r.key.includes('3168-'), r.key);
}
for (const mode of ['500', 'html', 'hang']) {
  up.news = mode;
  const real = globalThis.setTimeout;
  if (mode === 'hang') globalThis.setTimeout = f => real(f, 0);
  const n = warns.length, r = await tick('08:02');
  globalThis.setTimeout = real;
  ok(`官網 ${mode}：結果不變`, r.off.join() === '3117,3122,3709,3708,3127' && r.late.length === 2 && warns.length > n, r.off.join());
}
up.news = 'ok';
await see('3708', '4250', '08:20'); await see('1', '1020', '08:40');
await tick('08:42');
{ const r = await get('08:42'); ok('即時已離站就不藏，其餘照舊', gone(r) === '3117,3122,3127,3709', gone(r)); }
await see('3117', '4160', '08:41'); await tick('08:47');
{ const r = await get('08:47'); ok('人工名單不看即時資料', gone(r) === '3117,3122,3127,3709', gone(r)); }
{ const r = await get('09:30'); ok('排程停了半小時就只剩人工名單', gone(r) === '3117,3122' && late(r) === '3118嘉義', gone(r)); }
{ // D1 讀不到：端點照常
  const bad = { ...env, DELAY_DB: { prepare() { throw new Error('d1 down'); } } };
  nowMs = tw('09:40');
  const r = await worker.fetch(new Request('https://railisland.tw/api/tra-daily-trains'), bad);
  ok('D1 掛掉端點仍回 200', r.status === 200);
}
{ // 超過上限整批不套
  const many = Array.from({ length: TRA_CANCEL_MAX + 1 }, (_, i) => String(4000 + i));
  up.extra = many.map(Train => ({ Train, TimeInfos: odsOf('3117').TimeInfos }));
  const id = 'abcdef0123456789';
  up.list = `<table><tr><td><a href="?newsNo=${id}&amp;page=0">停駛公告</a></td><td>2026/12/27</td></tr></table>`;
  up.details[id] = `<div class="title-liner"><strong>停駛公告</strong><li>發佈日期：2026/12/27 上午 9:45</li></div><div class="article">今(27)日${many.map(n => `新營=潮州間${n}次(新營05時02分開)`).join('、')}停駛。</div><div class="btn-gogroup">`;
  await see('1', '1030', '09:44');
  const r = await tick('09:47');
  ok('超過上限整批不套並記 log', !r.off.length && !r.late.length && warns.some(w => w.includes('超過上限')));
}
{ const r = await tick('00:02', '2026-12-28'); const g = await get('00:02', '2026-12-28'); ok('隔天自動解除', !r.off.length && !r.late.length && gone(g) === '' && !('lateStart' in g) && g.key === ''); }

// ── 官方逐站停駛標記、加班車：fixture 是 12/27 13:43 的車站看板（10 班 59 站）與當日班表，日期平移到 12/29 ──
{
  const D = '2026-12-29', trip = no => traStops(M.ods.TrainInfos.find(t => t.Train === no), nameOf).map(s => s.name);
  // 官網當時寫的停駛區間
  const SAID = { 3187: '嘉義-潮州', 3738: '臺南-永康', 3742: '臺南-善化', 3743: '善化-臺南', 3745: '永康-臺南', 3746: '臺南-永康', 3751: '善化-臺南', 3753: '永康-臺南', 3760: '沙崙-善化', 3861: '善化-沙崙' };
  // 停後段：區間起站還有到，停的是它之後；停前段：區間終站照開，停的是它之前
  const cutOf = no => { const [a, b] = SAID[no].split('-'), s = trip(no), i = s.indexOf(a), j = s.indexOf(b); return i ? s.slice(i + 1, j + 1) : s.slice(0, j === s.length - 1 ? j + 1 : j); };
  ok('官網車次頁：3187 停水上～潮州 42 站', trcParseTrain(M.page3187).join() === cutOf('3187').map(n => n.replace(/台/g, '臺')).join() && trcParseTrain('<html></html>') === null);
  const pages = { 3187: M.page3187 };
  const page = no => pages[no] || trip(no).map(n => `<tr><td>${n.replace(/台/g, '臺')}</td><td>01:00</td><td>01:01</td><td>${cutOf(no).includes(n) ? '停駛' : ''}</td></tr>`).join('');
  const t = { board: M.board.StationLiveBoards, boardOk: true, site: 'ok', asked: [], none: new Set(), extraOds: [] };
  const { DELAY_DB: db } = openTestDb();
  const env = { DELAY_DB: db, TDX_CLIENT_ID: 'x', TDX_CLIENT_SECRET: 'x', ASSETS };
  globalThis.fetch = async url => {
    const u = decodeURIComponent(String(url.url || url));
    if (u.includes('openid-connect/token')) return Response.json({ access_token: 'x', expires_in: 86400 });
    if (u.includes('StationLiveBoard')) return t.boardOk ? Response.json({ UpdateTime: new RealDate(nowMs - 30e3).toISOString(), StationLiveBoards: t.board }) : new Response('', { status: 503 });
    if (u.includes('DailyTrainTimetable')) return Response.json(M.flags);
    if (u.includes('querybytrainno')) {
      const no = u.split('trainNo=')[1];
      t.asked.push(no);
      if (t.site !== 'ok') return new Response('', { status: 500 });
      return new Response(t.none.has(no) ? page(no).replaceAll('停駛', '') : page(no));
    }
    if (u.startsWith(TRC_NEWS_BASE)) return new Response('<table></table>');
    if (u.endsWith('/JSON/list')) return new Response(`<a href="/x/exceptionDataResource/abc20261229">20261229.json</a>`);
    if (u.includes('exceptionDataResource/abc')) return Response.json({ TrainInfos: [...M.ods.TrainInfos, ...t.extraOds] });
    throw new Error('unexpected fetch ' + u);
  };
  const tick = hhmm => { nowMs = tw(hhmm, D); return _traCancel.traCancelCheck({ scheduledTime: nowMs }, env); };
  const get = async hhmm => { nowMs = tw(hhmm, D) + 61e3; const r = await worker.fetch(new Request('https://railisland.tw/api/tra-daily-trains'), env); return { ...(await r.json()), key: keys.at(-1) }; };
  const cutNos = r => (r.cut || []).map(c => c.no).sort().join();
  const PART = '3118,3187,3738,3742,3743,3745,3746,3751,3753';

  await tick('13:47');
  let r = await get('13:47');
  ok('看板標停駛的十班都生效：兩班整班、八班停一段', ['3760', '3861', '3117', '3122'].every(n => !r.trains.includes(n)) && cutNos(r) === PART, cutNos(r));
  ok('每班停的站跟官網寫的區間一樣', Object.keys(SAID).every(no => { const c = (r.cut || []).find(x => x.no === no); return !c || c.off.join() === cutOf(no).join(); }));
  ok('照常開的車不受影響', r.trains.includes('1194') && !(r.cut || []).some(c => c.no === '1194'));
  ok('只停前段的 3118 由逐站標記接手', !('lateStart' in r) && r.cut.find(c => c.no === '3118').off.length > 1);
  {
    const x = (r.extra || [])[0], real = M.sched.trains[i1194], st = M.sched.stations;
    ok('站上沒有的 1194 自動補上，站序與時刻同原班', r.extra.length === 1 && x.no === '1194' && x.stops.length === real[2].length
      && x.stops.every((s, i) => s[0] === st[real[2][i][0]][0] && Math.abs(s[3] - real[2][i][1]) < 90), x && `${x.stops.length} 站`);
  }
  ok('快取鍵帶著停駛與補班', /3187-/.test(r.key) && /1194-x/.test(r.key));
  const asked = t.asked.length;
  await tick('13:52');
  ok('沒有新標記就不再查官網', t.asked.length === asked, `${asked} 次`);
  t.boardOk = false; await tick('13:57'); r = await get('13:57');
  ok('看板抓不到：沿用上一份', cutNos(r) === PART);
  t.boardOk = true; t.board = M.board.StationLiveBoards.filter(x => x.TrainNo !== '3753');
  await tick('14:02'); r = await get('14:02');
  ok('只消失一次不算恢復', cutNos(r) === PART);
  await tick('14:07'); r = await get('14:07');
  ok('連續兩次沒有標記才恢復行駛', cutNos(r) === PART.replace(',3753', ''), cutNos(r));
  await db.prepare('INSERT INTO tra_station_events (service_date,train_no,sta,status,delay,delay_max,obs_at,delay_last,obs_last) VALUES (?,?,?,?,0,0,?,0,?)')
    .bind(D, '3760', M.ods.TrainInfos.find(x => x.Train === '3760').TimeInfos[3].Station, '2', `${D}T18:40:00+08:00`, `${D}T18:40:00+08:00`).run();
  await tick('18:42'); r = await get('18:42');
  ok('即時看到它開到停駛的站就不藏', r.trains.includes('3760') && !(r.cut || []).some(c => c.no === '3760') && !r.trains.includes('3861'));

  // 官網說沒停：不套；官網查不到：先用看板的站
  const row = (no, k) => ({ StationID: M.ods.TrainInfos.find(x => x.Train === no).TimeInfos[k].Station, TrainNo: no, ScheduleDepartureTime: '20:00:00' });
  t.board = [...t.board, row('1194', -1 + M.ods.TrainInfos.find(x => x.Train === '1194').TimeInfos.length)]; t.none.add('1194'); SAID[1194] = '嘉義-潮州';
  await tick('18:47'); r = await get('18:47');
  ok('看板與官網矛盾：不套', !(r.cut || []).some(c => c.no === '1194') && r.trains.includes('1194'));
  t.site = 'down'; await tick('18:52'); r = await get('18:52');
  ok('官網查不到：先停看板標的那一站', r.cut.find(c => c.no === '1194').off.length === 1);
  // 開到一半才停駛（12/28 的 3128：06:04 開到新左營停住，之後潮州～水上整段一起標停駛）：開過的照畫，後面照停
  {
    const E = JSON.parse(readFileSync(path.join(ROOT, 'scripts/fixtures/tra_marks_enroute_20261228.json'), 'utf8').replaceAll('2026-12-28', D));
    const names = traStops(E.ods, nameOf).map(s => s.name), between = (a, b) => names.slice(names.indexOf(a), names.indexOf(b) + 1).join();
    const { DELAY_DB: db2 } = openTestDb();
    env.DELAY_DB = db2; t.site = 'ok'; t.extraOds = [E.ods]; pages['3128'] = E.page;
    t.board = E.board.map(StationID => ({ StationID, TrainNo: '3128', ScheduleDepartureTime: '08:00:00' }));
    const at = (sta, obs, last = obs) => db2.prepare('INSERT OR REPLACE INTO tra_station_events (service_date,train_no,sta,status,delay,delay_max,obs_at,delay_last,obs_last) VALUES (?,?,?,?,0,0,?,0,?)').bind(D, '3128', sta, '2', obs, last).run();
    for (const e of E.events.filter(e => e.obs_at < `${D}T06:47`)) await at(e.sta, e.obs_at, e.obs_last);
    const cutNow = async hhmm => { await tick(hhmm); const r = await get(hhmm); return { on: r.trains.includes('3128') || (r.extra || []).some(x => x.no === '3128'), off: ((r.cut || []).find(c => c.no === '3128') || { off: [] }).off.join() }; };
    let c = await cutNow('06:47');
    ok('開到一半才停駛：只停還沒開的那段', c.on && c.off === between('楠梓', '水上'), c.off);
    await at('4330', `${D}T06:55:00+08:00`); c = await cutNow('06:57');
    ok('標停駛後多開一站才停：跟著往後移', c.off === between('橋頭', '水上'), c.off);
    await at('4290', `${D}T07:15:00+08:00`); c = await cutNow('07:17');
    ok('標停駛後還一路開下去：以即時為準不藏', c.on && c.off === '', c.off);
  }
  // 折返車只停起站（12/28 的 3052 停新左營，折返的 3051 也停新左營）：看板上從頭到尾沒有 3051，要靠 3052 帶出來
  {
    const R = JSON.parse(readFileSync(path.join(ROOT, 'scripts/fixtures/tra_marks_turn_20261228.json'), 'utf8').replaceAll('2026-12-28', D));
    const start = () => { env.DELAY_DB = openTestDb().DELAY_DB; t.site = 'ok'; t.extraOds = R.ods; t.asked = []; Object.assign(pages, R.pages); t.board = []; };
    const cuts = async hhmm => { await tick(hhmm); return ((await get(hhmm)).cut || []).filter(c => R.pages[c.no]).map(c => c.no + c.off.join('')).sort().join(); };
    start(); await cuts('06:47'); t.board = R.board;
    let c = await cuts('06:52');
    ok('折返車只停起站：跟著停，同站先開的車不受影響', c === '3051新左營,3052新左營', c);
    ok('折返車只查同一站接著開的那兩班', t.asked.slice().sort().join() === '3003,3051,3052', t.asked.join());
    await cuts('06:57'); await cuts('07:02'); c = await cuts('07:07');
    ok('看板一直沒有折返車也不算恢復，查滿三次就不再查', c === '3051新左營,3052新左營' && t.asked.filter(n => n === '3003').length === 3 && t.asked.filter(n => n === '3051').length === 1, t.asked.join());
    start(); pages['3051'] = R.pages['3051'].replaceAll('停駛', ''); t.board = R.board;
    const early = await cuts('06:52'); pages['3051'] = R.pages['3051'];
    ok('官網晚一點才標折返車：下一發補上', early === '3052新左營' && await cuts('06:57') === '3051新左營,3052新左營', early);
    start(); t.board = R.board; t.site = 'down'; await cuts('06:52'); t.site = 'ok'; c = await cuts('06:57');
    ok('官網一時連不上：下一發再查', c === '3051新左營,3052新左營', c);
  }
  // 清晨的看板：昨晚跨午夜那班的站不算今天的車
  const night = [['1000', '23:50:00'], ['0990', '23:56:00'], ['0980', '00:05:00']].map(([Station, v], i) => ({ Station, Order: String(i + 1), ARRTime: v, DEPTime: v }));
  ok('跨午夜的時刻往後加', traStops({ TimeInfos: night }, nameOf).map(s => s.dep).join() === '1430,1436,1445');
}

log(fail ? `\nFAIL ${fail}` : '\n全部通過');
process.exit(fail ? 1 : 0);
