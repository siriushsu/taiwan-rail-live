// 開列車的兩個排行榜：名次、並列、只留最好、榜單、代號、收件時間、行車記錄、擋灌票、開關、刪除，與本週題庫對不對得上線路資料。記憶體 SQLite、假的題目檔與時間，不連網。
// 跑法 node --no-warnings scripts/verify_drive_rank.mjs
import { readFileSync } from 'node:fs';
import { openTestDb } from './d1_local.mjs';
import { driveRank, driveRankPurge } from './drive_rank.mjs';
import { FAULT, boardsOf, cost, dateOf, later, measure, monday, topic, weekly, worth } from '../drive/core/weekly.js';
import CREWS from '../drive/data/crews.js';
import WEEKS from '../drive/data/weekly.js';
import worker, { _bounty } from '../worker.js';

let red = 0, all = 0;
const ok = (msg, pass, detail) => { all++; if (!pass) red++; console.log((pass ? '  ok ' : 'FAIL ') + msg + (pass || detail === undefined ? '' : ' ' + JSON.stringify(detail))); };
const TODAY = '2026-12-26', T0 = Date.parse('2026-12-26T20:00:00+08:00'), MIN = 60e3;
const BOOK = { days: { '2026-12-25': { n: 2, sec: 300 }, [TODAY]: { n: 2, sec: 300 } } };
const TAG = 7027;                                          // 內灣車長 27
// 照題目編一份合理的行車記錄：每站之間勻速走，到站停兩筆
const drove = (n = 2, m = 2400, each = 100) => { const log = [0, 0]; for (let k = 1; k <= n; k++) { const to = Math.round(m * k / n); while (log.at(-1) < to) log.push(Math.min(to, log.at(-1) + each)); log.push(to, to); } return log; };
const code = (n) => String(n).padStart(22, 'x');
const none = { prepare() { throw new Error('不該碰資料庫'); } };
const world = (o = {}) => {
  const { db, DELAY_DB } = openTestDb();
  const call = async (request, more) => { const r = await driveRank(request, { mode: 'on', db: DELAY_DB, book: async () => BOOK, net: '1.2.3.4', secret: 'k', ...o, ...more }); return { status: r.status, cache: r.headers.get('cache-control'), ...await r.json() }; };
  const post = (body, now = T0, more) => call(new Request('https://railisland.tw/api/drive-rank', { method: 'POST', body: JSON.stringify(body) }), { now, ...more });
  const w = {
    db, DELAY_DB, post,
    start: (n, now = T0, more, board = TODAY) => post({ act: 'start', board, id: code(n), tag: TAG }, now, more),
    done: (n, gaps, now = T0 + 5 * MIN, more, board = TODAY, log = drove()) => post({ act: 'done', board, id: code(n), tag: TAG, gaps, log }, now, more),
    play: async (n, gaps, more) => { await w.start(n, T0, { net: `net${n}`, ...more }); return w.done(n, gaps, T0 + 5 * MIN, more); },
    get: (query = '', now = T0 + 5 * MIN, more) => call(new Request('https://railisland.tw/api/drive-rank' + query), { now, ...more }),
    row: (n, board = TODAY) => db.prepare('SELECT * FROM drive_board WHERE board = ? AND id = ?').get(board, code(n)),
    rows: () => db.prepare('SELECT COUNT(*) AS n FROM drive_board').get().n,
  };
  return w;
};

console.log('名次');
{
  const w = world(), s = await w.start(1);
  ok('A1 出發', s.status === 200 && s.ok === true && s.board === TODAY && s.cache === 'no-store', s);
  const a = await w.done(1, [10, 32]);
  ok('A2 第一個開完', a.status === 200 && a.rank === 1 && a.of === 1 && a.best === 42 && a.mine === 42 && a.next === null && a.top === 1 && a.cache === 'no-store', a);
  const b = await w.play(2, [5, 20]), c = await w.play(3, [20, 5]), d = await w.play(4, [40, 40]);
  ok('A3 同分並列，下一個跳號', b.rank === 1 && c.rank === 1 && c.of === 3 && d.rank === 4 && d.of === 4, [b, c, d]);
  const worse = await w.done(4, [300, 300]), better = await w.done(4, [3, 0]);
  ok('A4 只留最好的一次', worse.best === 80 && worse.mine === 600 && worse.rank === 4 && better.best === 3 && better.rank === 1 && w.row(4).runs === 3, [worse, better]);
  const g = await w.get(`?board=${TODAY}&id=${code(1)}`), who = await w.get(`?board=${TODAY}&id=${code(99)}`), bare = await w.get();
  ok('A5 GET 看得到自己的名次與人數', g.on === true && g.rank === 4 && g.of === 4 && g.best === 42 && g.cache === 'no-store', g);
  ok('A6 沒成績的只看得到人數；不帶日期就是今天', who.rank === null && who.best === null && who.of === 4 && bare.on === true && bare.of === 4, [who, bare]);
  await w.start(5, T0, { net: 'n5' });
  ok('A7 出發了還沒開完的不算人數', (await w.get()).of === 4);
}
{
  const w = world();
  for (let i = 1; i <= 40; i++) await w.play(i, [i * 2, 10]);
  const mid = await w.play(41, [51, 10]), first = await w.done(1, [3, 0]), last = await w.play(42, [300, 300]);
  // 前面 25 人，最近的兩成是 5 人：42～50，贏過 42 要再快 0.10 秒
  ok('A8 下一個目標：往前兩成', mid.rank === 26 && mid.of === 41 && mid.next.gap === 10 && mid.next.n === 5 && Math.abs(mid.top - 26 / 41) < 1e-9, mid);
  ok('A9 照著進步，真的超過那幾人', (await w.done(41, [51 - mid.next.gap, 10])).rank === mid.rank - mid.next.n);
  ok('A10 第一名沒有下一個目標', first.rank === 1 && first.next === null, first);
  ok('A11 前面最近的人也差很多時，先追最近的那個', last.rank === 42 && last.next.n === 1 && last.next.gap === 600 - 90 + 1, last);
  const small = world();
  ok('A12 只有自己不提目標，兩個人就有', (await small.play(1, [1, 10])).next === null && (await small.play(2, [9, 10])).next.n === 1);
}
{
  const w = world(), zero = await w.play(1, [0, 0]), me = await w.play(2, [3, 0]);
  ok('B1 每一站都剛好 0：自己看得到名次，別人的名次不受影響', zero.rank === 1 && zero.of === 1 && me.rank === 1 && me.of === 1, [zero, me]);
  ok('B2 只差 0.01 秒就照樣算', (await w.play(3, [1, 0])).rank === 1 && (await w.done(2, [2, 1])).rank === 2);
  await w.done(3, [0, 0]);
  const after = await w.done(2, [2, 1]);
  ok('B3 後來才開出每站都 0 的，一樣先不計', after.rank === 1 && after.of === 1, after);
}

console.log('收件時間');
{
  const w = world(), at = (t) => Date.parse(`2026-12-26T${t}+08:00`), day = '2026-12-25';
  await w.start(1, Date.parse('2026-12-25T23:58:00+08:00'), {}, day);
  const y = await w.done(1, [10, 10], at('00:04:00'), {}, day);
  ok('C1 午夜前出發、午夜後送出，算前一天', y.rank === 1 && w.row(1, day).score === 20 && !w.row(1), y);
  ok('C2 凌晨 1:59 還收，2 點就截止', (await w.done(1, [9, 9], at('01:59:59'), {}, day)).best === 18 && (await w.done(1, [1, 9], at('02:00:00'), {}, day)).error === 'late');
  ok('C3 明天的、前天的都不收', (await w.start(2, T0, {}, '2026-12-27')).error === 'late' && (await w.start(2, at('00:30:00'), {}, '2026-12-24')).error === 'late');
  const late = [await w.start(3, at('00:04:59'), {}, day), await w.start(4, at('00:05:00'), {}, day), await w.start(5, at('01:30:00'), {}, day)];
  ok('C4 過了午夜才出發的，前一天只收到 0:05；收了的照樣能送到凌晨 2 點', late[0].ok && late[1].error === 'late' && late[2].error === 'late' && (await w.done(3, [7, 7], at('01:59:59'), {}, day)).best === 14 && !w.row(4, day), late);
  ok('C5 題目檔裡沒有那天就不排名', (await w.start(2, T0, { book: async () => ({ days: {} }) })).error === 'unranked');
  ok('C6 7 天內的看得到，再早就看不到', (await w.get(`?board=${day}&id=${code(1)}`, T0 + 6 * 86400e3)).best === 18 && (await w.get(`?board=${day}&id=${code(1)}`, T0 + 7 * 86400e3)).error === 'late');
}
{
  const w = world();
  ok('D1 沒出發不收', (await w.done(1, [1, 5])).error === 'unknown' && w.rows() === 0);
  await w.start(1);
  ok('D2 比表定的 15% 還快不收，剛好就收', (await w.done(1, [1, 5], T0 + 44e3)).error === 'short' && (await w.done(1, [1, 5], T0 + 45e3)).best === 6);
  await w.start(1, T0 + 3 * MIN);
  ok('D3 再出發一次，斷線重送的上一趟照收', (await w.done(1, [1, 4], T0 + 3 * MIN + 1e3)).best === 5);
}

console.log('格式');
{
  const w = world(); await w.start(1);
  const bad = async (gaps) => { const r = await w.done(1, gaps); return r.status === 400 && r.error === 'bad'; };
  ok('E1 站數不對', await bad([1]) && await bad([1, 2, 3]) && await bad([]) && await bad(undefined) && await bad('12'));
  ok('E2 超出 0～300、不是整數', await bad([301, 1]) && await bad([-1, 1]) && await bad([1.5, 1]) && await bad([null, 1]) && await bad(['1', 1]));
  ok('E3 剛好 300 收', (await w.done(1, [300, 300])).best === 600);
  const odd = [null, 5, [], {}, { act: 'start' }, { act: 'start', board: TODAY }, { act: 'start', board: TODAY, id: 'short' }, { act: 'start', board: TODAY, id: 'x'.repeat(25) }, { act: 'start', board: TODAY, id: `${code(1).slice(1)}'` }, { act: 'start', board: '今天', id: code(1) }, { act: '?', date: TODAY, id: code(1) },
    { act: 'start', board: TODAY, id: { toString: 1, valueOf: 1 } }, { act: 'start', board: { toString: null, valueOf: null }, id: code(1) }, { act: 'start', board: [TODAY], id: code(1) }, { act: 'start', board: TODAY, id: [code(1)] }, { act: 'start', board: TODAY, id: 1e19 }];
  ok('E4 亂送的都回 400', (await Promise.all(odd.map((b) => w.post(b)))).every((r) => r.status === 400 && r.error === 'bad'));
  ok('E5 GET 的日期或代號不對也回 400', (await w.get('?board=x')).status === 400 && (await w.get(`?board=${TODAY}&id=1`)).status === 400);
}

console.log('擋灌票');
{
  const w = world(), got = [];
  for (let i = 1; i <= 61; i++) got.push(await w.start(i));
  ok('F1 同一個網路一天 60 個新代號，第 61 個擋下', got.slice(0, 60).every((r) => r.ok) && got[60].error === 'busy' && got[60].status === 429 && w.rows() === 60);
  ok('F2 已經出發的照樣能開，別的網路不受影響', (await w.start(5)).ok && (await w.done(5, [5, 5])).rank === 1 && (await w.start(61, T0, { net: '5.6.7.8' })).ok);
  ok('F3 隔天重新算', (await w.start(61, T0 + 86400e3, { book: async () => ({ days: { '2026-12-27': { n: 2, sec: 300 } } }) }, '2026-12-27')).ok);
  ok('F4 資料表裡沒有原始位址，每天的雜湊不一樣', !JSON.stringify(w.db.prepare('SELECT * FROM drive_board').all()).includes('1.2.3.4') && w.row(1).net !== w.row(61, '2026-12-27').net);
  const plain = async (text) => Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toString('hex').slice(0, 16), other = world({ secret: 'k2' });
  await other.start(1);
  const guess = await Promise.all(['drive', 'drive-rank'].map((head) => plain(`${head}|${TODAY}|1.2.3.4`)));
  ok('F5 雜湊加了密鑰：不知道密鑰算不出來，換一把就不一樣', /^[0-9a-f]{16}$/.test(w.row(1).net) && !guess.includes(w.row(1).net) && w.row(1).net !== other.row(1).net, [guess, w.row(1).net, other.row(1).net]);
}
{
  const w = world(), six = (a, b) => ({ net: `2001:db8:${a.toString(16)}:${b.toString(16)}::/64` }), got = [];
  for (let i = 0; i < 600; i++) got.push(await w.start(i, T0, six(1, i % 10)));
  ok('F6 IPv6 同一段 /48 一天 600 個，換 /64 也擋', got.every((r) => r.ok) && (await w.start(600, T0, six(1, 10))).error === 'busy' && w.rows() === 600);
  ok('F7 別段 /48 與 IPv4 不受影響，/64 自己的 60 個照舊', (await w.start(601, T0, six(2, 1))).ok && (await w.start(602)).ok
    && (await Promise.all(Array.from({ length: 60 }, (_, i) => w.start(700 + i, T0, six(2, 1))))).filter((r) => r.ok).length === 59);
}
{
  const fill = (w, from, n, best) => w.db.prepare(`WITH RECURSIVE t(i) AS (SELECT ?2 UNION ALL SELECT i + 1 FROM t WHERE i < ?2 + ?3 - 1)
    INSERT INTO drive_board (board, id, tag, net, wide, start_ms, score) SELECT ?1, printf('%022d', i), 27, printf('%016d', i), printf('%016d', i), 0, ?4 FROM t`).run(TODAY, from, n, best);
  const w = world(); fill(w, 1, 39999, null);
  ok('F8 只出發沒開完的有四萬個名額，沒滿之前別人照樣排得到', (await w.start(1)).ok && (await w.done(1, [5, 5])).rank === 1);
  fill(w, 40000, 1, null);
  ok('F9 滿四萬個還沒開完的就擋新的，已經出發的照收', (await w.start(2)).error === 'busy' && (await w.done(1, [4, 4])).best === 8);
  const v = world(); await v.start(1); fill(v, 1, 19999, 50);
  ok('F10 有成績的滿兩萬個就擋新的，已經出發的照收', (await v.start(2)).ok && (await v.done(1, [5, 5])).of === 20000 && (await v.start(3)).error === 'busy' && (await v.done(2, [5, 5])).of === 20001);
  ok('F11 每分鐘節流', (await w.start(1, T0, { limited: async () => true })).error === 'busy' && (await w.get('', T0, { limited: async () => true })).status === 429);
}
{
  const w = world();
  const s = await Promise.all([w.start(1), w.start(1)]), d = await Promise.all([w.done(1, [30, 30]), w.done(1, [10, 10])]);
  ok('F12 同時出發兩次、同時送出兩次，只有一列而且留最好的', s.every((r) => r.ok) && w.rows() === 1 && w.row(1).score === 20 && w.row(1).runs === 2 && d.some((r) => r.best === 20), [s, d]);
  const many = await Promise.all(Array.from({ length: 70 }, (_, i) => w.start(i + 2)));
  ok('F13 同時出發 70 個，還是只收到 60 個', many.filter((r) => r.ok).length === 59 && w.rows() === 60);
}

console.log('榜單與代號');
{
  const w = world(); for (let i = 1; i <= 30; i++) await w.play(i, [i, 10]);
  const top = await w.get(`?board=${TODAY}&id=${code(3)}&rows=1`), low = await w.get(`?board=${TODAY}&id=${code(25)}&rows=1`), last = await w.get(`?board=${TODAY}&id=${code(30)}&rows=1`), edge = await w.get(`?board=${TODAY}&id=${code(21)}&rows=1`), who = await w.get(`?board=${TODAY}&rows=1`);
  ok('J1 前 20 名裡有自己就只列 20 名', top.rows.length === 20 && top.rows[2].me === true && top.rows.filter((r) => r.me).length === 1 && top.rows.every((r, i) => r.rank === i + 1 && r.score === i + 11), top.rows);
  ok('J2 在後面的，多列前一名、自己、後一名', low.rows.length === 23 && low.rows.slice(20).map((r) => r.rank).join() === '24,25,26' && low.rows[21].me === true, low.rows.slice(20));
  ok('J3 最後一名沒有後一名；第 21 名的前一名已經在上面，不重複', last.rows.slice(20).map((r) => r.rank).join() === '29,30' && edge.rows.slice(20).map((r) => r.rank).join() === '21,22', [last.rows.slice(20), edge.rows.slice(20)]);
  ok('J4 榜上只有名次、代號、成績，沒有 id 也沒有網路雜湊；沒帶 id 的看得到榜', [...low.rows, ...who.rows].every((r) => Object.keys(r).every((k) => ['rank', 'tag', 'score', 'me'].includes(k))) && who.rows.length === 20 && !who.rows.some((r) => r.me), who.rows[0]);
  ok('J5 沒要榜單就不給', (await w.get(`?board=${TODAY}`)).rows === undefined);
  const name = (tag, n = 3) => w.post({ act: 'name', board: TODAY, id: code(n), tag });
  ok('J6 換代號，榜上馬上換', (await name(1005)).ok && (await w.get(`?board=${TODAY}&id=${code(3)}&rows=1`)).rows[2].tag === 1005 && w.row(4).tag === TAG);
  const bad = [0, 1000, -1, 1.5, '27', null, undefined, CREWS.length * 1000 + 1];
  ok('J7 不在清單裡的代號不收，出發、開完、換名字都一樣', (await Promise.all(bad.flatMap((tag) => [name(tag), w.post({ act: 'start', board: TODAY, id: code(40), tag }), w.post({ act: 'done', board: TODAY, id: code(3), tag, gaps: [1, 1], log: drove() })]))).every((r) => r.error === 'bad'));
  const tie = world(); for (let i = 1; i <= 24; i++) await tie.play(i, [i > 18 ? 18 : i, 10]);
  const same = (await tie.get(`?board=${TODAY}&id=${code(24)}&rows=1`)).rows;
  ok('J8 同分的名次一樣', same.length === 22 && same.slice(17).every((r) => r.rank === 18) && same.at(-1).me === true, same.slice(17));
}

console.log('行車記錄');
{
  const w = world(); await w.start(1);
  const sent = async (log) => (await w.done(1, [10, 10], T0 + 5 * MIN, {}, TODAY, log)).error ?? 'ok';
  const jump = drove(); jump[5] += 800;
  ok('K1 沒附、格式不對、只有幾筆', (await Promise.all([null, [], 'x', [0, 0], [0, 1.5, 3], [0, null, 9]].map(sent))).every((x) => x === 'odd'));
  ok('K2 沒停過站、距離太短、一下子跳很遠', await sent([0, ...new Set(drove())]) === 'odd' && await sent([0, 0, 90, 90, 90, 120, 120, 120]) === 'odd' && await sent(jump) === 'odd');
  ok('K3 記錄比真正花的時間還長', await sent(drove(2, 60000)) === 'odd');
  ok('K4 對得上的收；沒收的不會留成績', await sent(drove()) === 'ok' && w.row(1).runs === 1);
}

console.log('本週挑戰');
const at = (t) => Date.parse(`${t}+08:00`), FIRSTWEEK = 'w2026-12-28', WK = '2027-01-04', all3 = boardsOf(WK), noon = at(`${WK}T12:00:00`);
{
  const w = world(), now = at('2026-12-29T12:00:00'), end = now + 40 * MIN, { n, m } = topic(FIRSTWEEK), week = (g, t = end, len = m) => w.post({ act: 'done', board: FIRSTWEEK, id: code(1), tag: TAG, gaps: Array(n).fill(g), log: drove(n, len) }, t);
  await w.start(1, now, {}, FIRSTWEEK);
  const a = await week(10);
  ok('L1 第一週只有一題：收、算名次，跟每日榜分開', boardsOf('2026-12-28').join() === FIRSTWEEK && a.rank === 1 && a.best === 10 * n && w.row(1) === undefined, a);
  ok('L2 全長不對的不收', (await week(10, end, m - 300)).error === 'odd');
  ok('L3 沒有這個榜、下週的不收', (await w.start(2, now, {}, 'w2026-12-29')).error === 'unranked' && (await w.start(2, now, {}, all3[0])).error === 'late' && (await w.get('?board=w2026-12-21', now)).error === 'unranked');
  ok('L4 星期一凌晨 2 點前還收上週的', (await week(9, at('2027-01-04T01:59:00'))).best === 9 * n && (await week(1, at('2027-01-04T02:00:00'))).error === 'late');
  ok('L5 結束後看得到 4 週，再早就看不到', (await w.get(`?board=${FIRSTWEEK}&id=${code(1)}`, at('2027-01-27T12:00:00'))).best === 9 * n && (await w.get(`?board=${FIRSTWEEK}`, at('2027-02-02T12:00:00'))).error === 'late');
}
{
  const kinds = WEEKS.map((_, i) => boardsOf(later(WK, i)).map((b) => topic(b).kind));
  ok('L6 之後一週三題、比的東西都不一樣，輪完從頭來', all3.join() === 'w2027-01-04,w2027-01-05,w2027-01-06' && kinds.every((k) => new Set(k).size === 3) && topic(boardsOf(later(WK, WEEKS.length))[1]) === topic(all3[1]) && topic('w2027-01-07') === null && monday('2027-01-10') === WK, kinds);
  const w = world(), last = at('2027-01-10T23:50:00');
  ok('L7 三題都是整週開放', (await Promise.all(all3.map((b, i) => w.start(i + 1, noon, {}, b)))).every((r) => r.ok) && (await Promise.all(all3.map((b, i) => w.start(i + 10, last, {}, b)))).every((r) => r.ok));
}
// 拉把手的四種：每一種挑一個榜，照題目編一份對得上的
const boards = WEEKS.flatMap((_, i) => boardsOf(later(WK, i))), pick = (kind) => boards.find((b) => topic(b).kind === kind);
const drill = (kind) => { const board = pick(kind), task = topic(board), { n, m } = task, log = drove(n, m, Math.round(task.vmax / 3.6 * 5 * 0.6)), moving = log.filter((x, i) => Math.abs(x - (log[i - 1] ?? 0)) > 1).length * 5; return { board, task, n, log, now: Date.parse(`${dateOf(board)}T12:00:00+08:00`), secs: Math.round(moving / n * 10) }; };
for (const kind of ['stop', 'time', 'fast', 'water']) {
  const { board, n, log, now, secs } = drill(kind), quick = /fast|water/.test(kind), w = world(), ds = quick ? secs : kind === 'time' ? 25 : 0;
  await w.start(1, now, {}, board); await w.start(2, now, { net: 'n2' }, board);
  const send = (o, id = 1, t = now + 60 * MIN) => w.post({ act: 'done', board, id: code(id), tag: TAG, marks: Array(n).fill([20, ds]), faults: 0, spill: 0, log, ...o }, t);
  const a = await send({}), b = await send({ faults: 1 }, 2);
  ok(`M1 ${kind} 收、換算對、犯規排後面`, a.best === n * (20 + ds) && a.rank === 1 && b.rank === 2 && b.best - a.best === FAULT[kind] && b.next.n === 1, [a, b]);
  const wrong = [{ marks: [] }, { marks: Array(n + 1).fill([1, 1]) }, { marks: Array(n).fill([501, 0]) }, { marks: Array(n).fill([-1, 0]) }, { marks: Array(n).fill([1]) }, { marks: Array(n).fill([1, 1.5]) }, { marks: Array(n).fill([1, 99999]) }, { marks: 'x' }, { faults: -1 }, { faults: undefined }, { spill: 1001 }, ...(kind === 'water' ? [] : [{ spill: 1 }]), { marks: undefined, gaps: Array(n).fill(1) }];
  ok(`M2 ${kind} 格式不對的不收`, (await Promise.all(wrong.map((o) => send(o)))).every((r) => r.error === 'bad') && w.row(1, board).runs === 1);
  if (quick) ok(`M3 ${kind} 報的時間跟行車記錄對不上，不收`, (await send({ marks: Array(n).fill([20, Math.round(ds * 0.6)]) })).error === 'odd' && (await send({ marks: Array(n).fill([20, 1]) })).error === 'odd');
  ok(`M4 ${kind} 太快送出、行車記錄對不上，不收`, (await send({}, 1, now + 20e3)).error === 'short' && (await send({ log: drove(n, 500) })).error === 'odd');
}
ok('M5 灑水 1% 加 1 秒', cost('water', { marks: [[0, 100]], spill: 50 }) === 150 && cost('fast', { marks: [[10, 100]], faults: 1 }) === 410);
{
  const s = (o) => ({ stops: true, complete: true, error: 0.2, first: null, secs: 90.4, off: -3.2, faults: 0, ...o });
  ok('M6 從成績頁的每一站整理：停準看第一次停住的位置，準點早晚都算', measure('stop', { stops: [s({ error: -0.02, first: -0.4 })] }).marks[0][0] === 40 && measure('time', { stops: [s()] }).marks[0].join() === '20,32' && measure('fast', { stops: [s()] }).marks[0].join() === '20,904' && measure('water', { stops: [s()] }, 0.95).spill === 50);
  ok('M7 有站沒停就沒有成績', measure('stop', { stops: [s(), s({ error: null })] }) === null && measure('stop', { stops: [s()], failed: true }) === null);
}
{
  const board = pick('far'), { m } = topic(board), now = Date.parse(`${dateOf(board)}T12:00:00+08:00`), w = world(), run = (n, far, more) => w.post({ act: 'done', board, id: code(n), tag: TAG, far, log: drove(4, far, 80), ...more }, now + 40 * MIN);
  for (const n of [1, 2, 3]) await w.start(n, now, { net: `n${n}` }, board);
  const a = await run(1, 6000), b = await run(2, 9000), c = await run(3, 7500), again = await run(1, 9500);
  ok('L8 開多遠：越遠越前面，只留最遠的', a.rank === 1 && b.rank === 1 && c.rank === 2 && again.rank === 1 && worth('far', again.best).far === 9500 && worth('far', (await run(1, 5000)).best).far === 9500, [a, b, c, again]);
  ok('L9 說的跟行車記錄不一樣、超過全長、讓過幾班寫在這一題，都不收', (await run(2, 12000, { log: drove(4, 9000, 80) })).error === 'odd' && (await run(2, m + 300)).error === 'bad' && (await run(2, 9100, { pass: 1 })).error === 'bad' && (await run(2, 0)).error === 'bad' && (await w.post({ act: 'done', board, id: code(2), tag: TAG, gaps: [1], log: drove() }, now + 40 * MIN)).error === 'bad');
}
{
  const board = pick('pass'), now = Date.parse(`${dateOf(board)}T12:00:00+08:00`), w = world(), run = (n, far, pass) => w.post({ act: 'done', board, id: code(n), tag: TAG, far, pass, log: drove(5, far) }, now + 40 * MIN);
  for (const n of [1, 2, 3]) await w.start(n, now, { net: `n${n}` }, board);
  const a = await run(1, 20000, 2), b = await run(2, 16000, 3), c = await run(3, 18000, 3);
  ok('L10 讓過幾班：班數先比，一樣多再比開多遠', a.rank === 1 && b.rank === 1 && c.rank === 1 && w.db.prepare('SELECT id FROM drive_board ORDER BY score').all().map((r) => +r.id.slice(-1)).join() === '3,2,1' && worth('pass', c.best).pass === 3, [a, b, c]);
  ok('L11 讓過的班數比停過的次數還多，不收', (await run(1, 20000, 9)).error === 'odd');
}
{
  const { readFile } = await import('node:fs/promises'), { fileURLToPath } = await import('node:url'), real = globalThis.fetch;
  globalThis.fetch = async (u) => { const body = await readFile(fileURLToPath(String(u).split('?')[0])); return { ok: true, status: 200, text: async () => body.toString(), json: async () => JSON.parse(body), arrayBuffer: async () => body, body: new Blob([body]).stream() }; };
  const { network, buildRun } = await import('../drive/core/services.js'), { byId, lineStatus } = await import('../drive/data/vehicles.js'), { dirs } = await network(), off = [];
  for (const board of [FIRSTWEEK, ...boards]) {
    const { dir, from, to, car, vmax, n, m, sec } = topic(board), s = dirs.get(dir)?.stations, run = await buildRun(weekly(board).config);
    if (!s || s[from[0]].name !== from[1] || s[to[0]].name !== to[1] || n !== run.legs.filter((l) => l.stops).length || Math.abs(Math.abs(s[to[0]].s - s[from[0]].s) - m) > 5 || Math.abs(run.arr - run.dep - sec) > 1 || byId(car)?.vmaxKmh !== vmax || lineStatus(byId(car), dir) !== 'real') off.push([board, dir, run.arr - run.dep, sec]);
  }
  globalThis.fetch = real;
  ok('L12 題庫的站、車、全長、表定秒數跟線路資料一致', off.length === 0, off);
}

console.log('領點數');
{
  const board = all3[0], w = world(), put = w.db.prepare("INSERT INTO drive_board (board, id, tag, net, wide, start_ms, score) VALUES (?, ?, 27, '0000000000000000', '0000000000000000', 0, ?)"), open = at('2027-01-11T12:00:00'), paid = [];
  for (let i = 1; i <= 12; i++) put.run(board, code(i), i === 3 ? 20 : i * 10);   // 2、3 同分並列第 2
  put.run(board, code(50), 0); put.run(board, code(51), null); put.run(FIRSTWEEK, code(1), 5); put.run('2027-01-10', code(1), 5);
  const claim = (id, uid, now = open, b = board) => w.post({ act: 'claim', board: b, id: code(id) }, now, { account: async () => uid, pay: async (who, n, board, id) => { const once = `${board}|`, ref = once + id, had = paid.find((p) => p.ref === ref); if (!had && !paid.some((p) => p.who === who && p.ref.startsWith(once))) paid.push({ who, n, ref }); return paid.find((p) => p.ref === ref)?.who === who; } });
  ok('P1 星期一中午才開始領', (await claim(1, 'a', open - 1)).error === 'early' && paid.length === 0);
  ok('P2 沒登入不能領', (await claim(1, null)).error === 'login' && (await claim(1, null)).status === 401 && paid.length === 0);
  const got = await claim(1, 'a'), tie = [await claim(2, 'b'), await claim(3, 'c')], tenth = await claim(10, 'd'), out = await claim(11, 'e');
  ok('P3 第一名 300、並列第二各 200、第十名 100、第十一名沒有', got.points === 300 && got.rank === 1 && tie.every((r) => r.points === 200 && r.rank === 2) && tenth.points === 100 && tenth.rank === 10 && out.error === 'none', [got, tie, tenth, out]);
  ok('P4 重送照樣回成功但只記一次；別人拿同一筆、同一個帳號拿別筆都不行', (await claim(1, 'a')).ok && (await claim(1, 'z')).error === 'taken' && (await claim(4, 'a')).error === 'taken' && paid.length === 4, paid);
  ok('P5 沒開完、每站都剛好 0、不存在的都沒有', (await Promise.all([claim(50, 'f'), claim(51, 'f'), claim(99, 'f')])).every((r) => r.error === 'none'));
  ok('P6 今日任務與只有一題的那週不送', (await claim(1, 'g', open, '2027-01-10')).error === 'none' && (await claim(1, 'g', open, FIRSTWEEK)).error === 'none' && paid.length === 4);
  ok('P7 沒接上帳本時不送', (await w.post({ act: 'claim', board, id: code(5) }, open)).error === 'none');
}

console.log('前十名先登入');
{
  const [first, second, third] = all3, w = world(), put = w.db.prepare("INSERT INTO drive_board (board, id, tag, net, wide, start_ms, score) VALUES (?, ?, 27, '0000000000000000', '0000000000000000', 1, ?)"), open = at('2027-01-11T12:00:00'), live = at('2027-01-08T20:00:00');
  for (let i = 1; i <= 12; i++) for (const b of all3) put.run(b, code(i), i * 10);
  put.run(first, code(50), null); put.run(first, code(51), 0);
  const keep = (uid, held, now = live) => w.post({ act: 'keep', held: held.map(([b, i]) => [b, code(i)]) }, now, { account: async () => uid }), rows = () => w.db.prepare('SELECT COUNT(*) AS n FROM drive_keep').get().n;
  const bare = await keep(null, [[first, 1]]);
  ok('Q1 沒登入不記', bare.status === 401 && bare.error === 'login' && rows() === 0, bare);
  const a = await keep('amy', [[first, 1]]), again = await keep('amy', [[first, 1]]), bob = await keep('bob', [[first, 1]]);
  ok('Q2 記得住、重送不變；別的帳號蓋不掉，也看不到是誰的', a.kept.join() === first && a.due.length === 0 && again.kept.join() === first && bob.kept.length === 0 && bob.due.length === 0 && rows() === 1 && w.db.prepare('SELECT uid FROM drive_keep').get().uid === 'amy', [a, again, bob]);
  const none3 = await keep('amy', [[first, 50], [first, 51], [first, 99]]);
  ok('Q3 還沒開完的、每站都剛好 0 的、不存在的都不記', none3.kept.length === 0 && rows() === 1, none3);
  await keep('amy', [[second, 12], [third, 9], [third, 4]]);
  const early = await keep('amy', [], open - 1), phone = await keep('amy', [], open);
  ok('Q4 換了手機，什麼都沒帶也查得到：星期一中午起，第 1 名與兩筆裡比較好的第 4 名；第 12 名沒有', early.due.length === 0 && phone.due.map((d) => [d.board, d.rank, d.id, d.best]).join('|') === [[first, 1, code(1), 10], [third, 4, code(4), 40]].join('|'), [early, phone]);
  w.db.prepare('UPDATE drive_board SET start_ms = -1 WHERE board = ? AND id = ?').run(third, code(4));
  const after = await keep('amy', [[third, 9]], open);
  ok('Q5 領過的榜不再說可以領，也告訴別台裝置領過了', after.due.map((d) => d.board).join() === first && after.paid.join() === third, after);
  const bad = [undefined, 'x', [['x', code(1)]], [[TODAY, code(1)]], [[first, 'short']], Array(16).fill([first, code(1)])];
  ok('Q6 格式不對、今日任務、一次太多筆都不收', (await Promise.all(bad.map((held) => w.post({ act: 'keep', held }, live, { account: async () => 'amy' })))).every((r) => r.status === 400) && (await w.post({ act: 'keep', held: [] }, live)).status === 400);
  await driveRankPurge(w.DELAY_DB, at('2027-02-07T12:00:00')); const held5 = rows();
  await driveRankPurge(w.DELAY_DB, at('2027-02-15T12:00:00'));
  ok('Q7 跟榜一起清掉', held5 === 4 && rows() === 0, [held5, rows()]);
  const err = console.error, gone = world(); gone.db.exec('DROP TABLE drive_keep'); console.error = () => {};
  const lost = await gone.post({ act: 'keep', held: [] }, live, { account: async () => 'amy' }); console.error = err;
  ok('Q8 沒有這張表：這個動作回 503，排名與清理照常', lost.status === 503 && (await gone.play(1, [1, 9])).rank === 1 && await driveRankPurge(gone.DELAY_DB, T0) === 0, lost);
}

console.log('開關與沒有表');
{
  const w = world({ db: none });
  for (const mode of ['off', undefined, '', 'ON']) {
    const g = await w.get('', T0, { mode }), p = await w.start(1, T0, { mode });
    ok(`G1 ${mode ?? '沒設'}＝關，不碰資料庫`, g.status === 200 && g.on === false && Object.keys(g).join() === 'status,cache,on' && p.status === 403 && p.error === 'closed', [g, p]);
  }
  for (const secret of [undefined, '']) {
    const g = await w.get('', T0, { secret }), p = await w.start(1, T0, { secret });
    ok(`G2 密鑰${secret === '' ? '是空的' : '沒設'}＝關，不碰資料庫`, g.status === 200 && g.on === false && g.preview === undefined && p.error === 'closed', [g, p]);
  }
  const v = world({ mode: 'preview' });
  ok('G3 preview 照收，但回的是還沒公開', (await v.play(1, [1, 9])).rank === 1 && (await v.get()).on === false && (await v.get()).preview === true);
  const gone = world(); gone.db.exec('DROP TABLE drive_board');
  ok('G4 沒有表：GET 當成關著，POST 說沒開放', (await gone.get()).on === false && (await gone.start(1)).error === 'closed' && (await gone.done(1, [1, 1])).error === 'closed');
  ok('G5 沒有表：每日清理不出錯', await driveRankPurge(gone.DELAY_DB, T0) === 0);
  const err = console.error; console.error = () => {};
  const broken = await world({ db: none }).get(''), nobook = await world().start(1, T0, { book: async () => { throw new Error('x'); } }); console.error = err;
  ok('G6 資料庫或題目檔一時讀不到回 503，不是沒開放', broken.status === 503 && broken.error === 'busy' && nobook.status === 503, [broken, nobook]);
}
{
  const w = world(), put = w.db.prepare("INSERT INTO drive_board (board, id, tag, net, wide, start_ms, score) VALUES (?, ?, 27, '0000000000000000', '0000000000000000', 0, 1)");
  for (const d of ['17', '18', '19', '25', '26']) put.run(`2026-12-${d}`, code(1));
  for (const d of ['w2026-11-16', 'w2026-11-23', 'w2026-12-21']) put.run(d, code(1));
  const n = await driveRankPurge(w.DELAY_DB, T0);
  ok('H1 每日榜刪掉 8 天前的、每週榜刪掉 5 週前的', n === 3 && w.db.prepare('SELECT MIN(board) AS d FROM drive_board').get().d === '2026-12-19' && w.db.prepare("SELECT MIN(board) AS d FROM drive_board WHERE board >= 'w'").get().d === 'w2026-11-23', n);
}

console.log('走 worker');
{
  const { db, DELAY_DB } = openTestDb(), day = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10), asked = [];
  const ASSETS = { fetch: async (r) => { asked.push(new URL(r.url).pathname); return Response.json({ days: { [day]: { n: 2, sec: 300 } } }); } };
  const env = { DELAY_DB, ASSETS, DRIVE_RANK: 'on', TDX_CLIENT_SECRET: 'k' }, ctx = { waitUntil() {} };
  const hit = async (method, body, e = env, ip = '2001:db8:1:2::1', origin) => { const r = await worker.fetch(new Request('https://railisland.tw/api/drive-rank', { method, headers: { 'cf-connecting-ip': ip, ...(origin ? { origin } : {}) }, body: body && JSON.stringify(body) }), e, ctx); return { status: r.status, cache: r.headers.get('cache-control'), ...await r.json() }; };
  const s = await hit('POST', { act: 'start', board: day, tag: TAG, id: code(1) });
  ok('I1 出發，題目檔從資產讀', s.ok === true && s.cache === 'no-store' && asked.join() === '/drive/data/daily.json', [s, asked]);
  await hit('POST', { act: 'start', board: day, tag: TAG, id: code(2) }, env, '2001:db8:1:2:ffff::9'); await hit('POST', { act: 'start', board: day, tag: TAG, id: code(3) }, env, '2001:db8:1:3::1');
  await hit('POST', { act: 'start', board: day, tag: TAG, id: code(9) }, env, '198.51.100.7');
  const [a, b, c, four] = db.prepare('SELECT net, wide FROM drive_board ORDER BY id').all();
  ok('I2 IPv6 同一段 /64 算同一個網路，不同 /64 還是同一段 /48；IPv4 兩欄相同', a.net === b.net && a.net !== c.net && a.wide === b.wide && a.wide === c.wide && a.wide !== a.net && four.wide === four.net, [a, b, c, four]);
  db.exec('UPDATE drive_board SET start_ms = start_ms - 600000');
  ok('I3 送出與查詢', (await hit('POST', { act: 'done', board: day, tag: TAG, id: code(1), gaps: [4, 5], log: drove() })).rank === 1 && (await hit('GET')).of === 1);
  ok('I4 其他方法回 405', (await hit('DELETE')).status === 405 && (await hit('PUT', {})).status === 405);
  ok('I5 沒設開關、沒設密鑰都是關', (await hit('GET', null, { DELAY_DB: none, ASSETS, TDX_CLIENT_SECRET: 'k' })).on === false && (await hit('GET', null, { DELAY_DB: none, ASSETS, DRIVE_RANK: 'on' })).on === false);
  const full = { limit: async () => ({ success: false }) }, go = (e) => hit('POST', { act: 'start', board: day, tag: TAG, id: code(4) }, { ...env, ...e });
  ok('I6 自己的節流器說滿了就擋，懸賞那一桶滿了不相干', (await go({ DRIVE_LIMITER: full })).status === 429 && (await go({ BOUNTY_LIMITER: full })).ok);
  const limiter = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8').match(/"name": "DRIVE_LIMITER", "type": "ratelimit", "namespace_id": "\d+", "simple": \{ "limit": (\d+), "period": 60 \}/);
  ok('I7 wrangler.jsonc 有這個節流器，夠一整班同學同一分鐘出發', Number(limiter?.[1]) === 120, limiter);
  // 領點數：真的帳本、真的驗登入流程（驗登入的外部服務用假的）
  {
    const board = all3[0], when = Date.now, real = globalThis.fetch, points = (uid) => db.prepare("SELECT COALESCE(SUM(delta), 0) AS n FROM chip_ledger WHERE actor = ? AND unit = 'point'").get(uid).n;
    for (let i = 1; i <= 5; i++) db.prepare("INSERT INTO drive_board (board, id, tag, net, wide, start_ms, score) VALUES (?, ?, 27, '0000000000000000', '0000000000000000', 0, ?)").run(board, code(i), i * 10);
    Date.now = () => at('2027-01-11T12:30:00');
    globalThis.fetch = async (u, o) => { if (!String(u).includes('accounts:lookup')) throw new Error('本機驗證不連網'); const t = JSON.parse(o.body).idToken; return t.startsWith('good-') ? Response.json({ users: [{ localId: t.slice(5), createdAt: '1' }] }) : new Response('{}', { status: 400 }); };
    const claim = async (n, token, e = env) => { const r = await worker.fetch(new Request('https://railisland.tw/api/drive-rank', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.9', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify({ act: 'claim', board, id: code(n) }) }), { ...e, FIREBASE_WEB_API_KEY: 'k' }, ctx); return { status: r.status, ...await r.json() }; };
    const bare = [await claim(1), await claim(1, 'bad')], closed = await claim(1, 'good-amy', { ...env, BOUNTY_WRITES: 'off' }), clean = points('amy');
    const same = await Promise.all([1, 2, 3].map(() => claim(1, 'good-amy'))), second = await claim(2, 'good-amy'), thief = await claim(1, 'good-bob'), bob = await claim(4, 'good-bob');
    const purge = (uid) => { db.prepare('DELETE FROM chip_ledger WHERE actor = ?').run(uid); db.prepare('DELETE FROM bounty_points WHERE actor = ?').run(uid); };
    const left = db.prepare("SELECT id FROM drive_board WHERE board = ? AND start_ms = -1").all(board).length;
    const rows = db.prepare("SELECT actor, kind, delta, ref, unit FROM chip_ledger ORDER BY actor").all();
    purge('amy');
    const back = [await claim(1, 'good-amy'), await claim(1, 'good-cat')], gone = points('amy') + points('cat');
    const keep = async (token, held) => { const r = await worker.fetch(new Request('https://railisland.tw/api/drive-rank', { method: 'POST', headers: { 'cf-connecting-ip': '203.0.113.9', ...(token && { Authorization: `Bearer ${token}` }) }, body: JSON.stringify({ act: 'keep', held }) }), { ...env, FIREBASE_WEB_API_KEY: 'k' }, ctx); return { status: r.status, ...await r.json() }; };
    const nobody = await keep(null, [[board, code(3)]]), dan = await keep('good-dan', [[board, code(3)]]), other = await keep('good-dan', []), took = await claim(3, 'good-dan'), told = await keep('good-dan', []);
    await keep('good-eve', [[board, code(5)]]); const had = db.prepare("SELECT COUNT(*) AS n FROM drive_keep WHERE uid = 'eve'").get().n;
    await _bounty.bountyPurgeUid(env, 'eve'); const wiped = db.prepare("SELECT COUNT(*) AS n FROM drive_keep WHERE uid = 'eve'").get().n, stays = db.prepare('SELECT score FROM drive_board WHERE board = ? AND id = ?').get(board, code(5))?.score;
    Date.now = when; globalThis.fetch = real;
    ok('I12 先登入保留、換一台裝置查得到、領得到，領過就不再提', nobody.status === 401 && dan.kept.join() === board && other.due[0]?.id === code(3) && other.due[0]?.rank === 3 && took.points === 200 && told.due.length === 0 && told.paid.join() === board, [nobody, dan, other, took, told]);
    ok('I13 刪帳號：這筆是誰的清掉，榜上那一列匿名留著', had === 1 && wiped === 0 && stays === 50, [had, wiped, stays]);
    ok('I9 領點數：沒登入、假憑證、點數暫停時都不入帳', bare.every((r) => r.status === 401 && r.error === 'login') && closed.status >= 500 && clean === 0, [bare, closed]);
    ok('I10 同時按三次只入一筆 300；同一人的第二筆、別人拿同一筆都不給', same.every((r) => r.ok && r.points === 300) && second.error === 'taken' && thief.error === 'taken' && bob.points === 100 && points('bob') === 100 && left === 2 && rows[0].delta === 300 && rows.length === 2 && rows.every((r) => r.kind === 'adjust' && r.unit === 'point' && r.ref.startsWith(`drive|${board}|`)), [same, second, thief, bob, rows]);
    ok('I11 刪掉帳號以後，同一筆成績同一人、別人都不能再領', back.every((r) => r.error === 'taken') && gone === 0, [back, gone]);
    db.prepare('DELETE FROM drive_board WHERE board = ?').run(board);
  }
  // 每日 cron：前面的誤點統計沒有金鑰會失敗（照舊往外丟），清理還是要跑
  db.exec("INSERT INTO drive_board (board, id, tag, net, wide, start_ms) VALUES ('2026-01-01', 'xxxxxxxxxxxxxxxxxxxxxx', 27, '0000000000000000', '0000000000000000', 0)");
  const keep = [console.error, console.log, console.warn, globalThis.fetch]; console.error = console.log = console.warn = () => {}; globalThis.fetch = async () => { throw new Error('本機驗證不連網'); };
  const threw = await worker.scheduled({ cron: '15 1 * * *', scheduledTime: Date.now() }, { ...env, TDX_CLIENT_SECRET: undefined }, ctx).then(() => false, () => true);
  [console.error, console.log, console.warn, globalThis.fetch] = keep;
  ok('I8 每日 cron 前面失敗，排名照樣清理', threw && !db.prepare("SELECT 1 FROM drive_board WHERE board = '2026-01-01'").get() && db.prepare('SELECT COUNT(*) AS n FROM drive_board').get().n === 5);
}

console.log(red ? `\n${red}／${all} 項沒過` : `\n${all} 項全過`);
process.exit(red ? 1 : 0);
