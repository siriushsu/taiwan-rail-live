// 開列車的兩個排行榜（/api/drive-rank）：今日任務一天一個、本週挑戰一週一個，全站開同一段、同一款車。
// 榜上只有系統發的代號，不用登入。schema：schema/0038_drive_board.sql、0039_drive_keep.sql。題目與成績換算：drive/core/weekly.js。worker.js 與本機試玩站共用這一份。
//
//   POST { act:'start', board, id, tag }                 → { ok, board }
//   POST { act:'done', board, id, tag, gaps, log }       → { rank, of, best, mine, next: { gap, n } | null, top }
//        本週挑戰拉把手的題目，gaps 換成 marks（每站 [停偏幾公分, 幾個 0.1 秒]）、faults（犯規幾次）、spill（水灑掉千分之幾）；一格電與讓車換成 far（公尺）與 pass（班）
//   POST { act:'name', board, id, tag }                  → { ok }，換代號
//   POST { act:'claim', board, id }，帶 Authorization    → { ok, points, rank }，把前十名的點數記進帳號；同一筆、同一個帳號在一個榜都只給一次
//   POST { act:'keep', held:[[board, id]] }，帶 Authorization → { kept:[board], paid:[board], due:[{ board, id, rank, of, best }] }
//        把這台裝置上得名的成績記在帳號底下（先記的算數）；due 是這個帳號現在可以領的，別台裝置記的也在裡面。id 只回給記下它的帳號
//   GET  ?board=&id=&rows=1                              → { on, rank, of, best, rows }，不帶 board 是今天；沒有成績時 rank、best 是 null
//        rows：前 20 名，自己不在裡面就再加自己與前後各一名 [{ rank, tag, score, me }]
// board：2026-12-28 是那天的今日任務，w 開頭是本週挑戰（怎麼命名見 weekly.js）。成績一律是越小越前面的整數。
// id 是瀏覽器每個榜各換一次的 22 字隨機字串，只有本人知道，不會回給別人。tag 是代號：第幾個詞 × 1000 ＋ 號碼。
// log 是行車記錄：遊戲裡每 5 秒離起點幾公尺。拿來核對有沒有真的開過這一段（odd），不存。
// 開關 mode：'on' 開放；'preview' 照常收，GET 回 { on:false, preview:true }，由網頁決定給誰看；其他都是關，GET 回 { on:false }，不碰資料庫。沒有密鑰也當成關著。
// 錯誤：closed 沒開放／bad 格式不對／late 不是這一期（上一期的：出發收到 0:05，成績收到凌晨 2 點）／unranked 那天不排名／unknown 沒有出發紀錄／short 太快／odd 行車記錄對不上／busy 太頻繁或太多／login 沒登入／early 還不能領／none 沒有點數可領／taken 這筆或這個帳號領過了人。
import { CREW, HARD, MOST, cost, dateOf, isWeek, monday, payday, prize, topic } from '../drive/core/weekly.js';
import CREWS from '../drive/data/crews.js';

const DAY = 86400e3, LATE_START = 5 * 60e3, LATE_DONE = 2 * 3600e3;   // 換題後多久還收上一期的出發、上一期的成績
const HELD = 15;         // 一次最多記幾筆：五週，一週三題
const KEEP = 7, KEEP_WEEK = 34;   // 每日榜、每週榜看得到幾天內的；再過一天就刪
const PER_NET = 60;      // 同一個來源網路一天幾個新代號（一整班同學共用一個網路，別訂太低）
const PER_WIDE = 600;    // IPv6 一條線路常拿到整段 /48（六萬多個 /64），另外算一層
const WEEKLY = 5;        // 每週榜放寬幾倍
const DONE = 20000, OPEN = 40000;   // 一個榜幾個有成績的、幾個還沒開完的。分開算，光是一直出發占不滿別人的名額；已經出發的都收
const FASTEST = 0.15;    // 出發到送出至少要表定時間的幾成。8 倍開完最快約兩成
const TOP = 20;          // 榜上列前幾名
const TICK = 5, REAL = 0.12, SLACK = 1.06;   // 行車記錄幾秒一筆；實際花的時間至少是遊戲時間的幾成；車速可以超過極速多少

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const fail = (error, status = 409) => json({ error }, status);
const twDay = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
const noTable = (e) => /no such table/i.test(String(e?.message ?? e));
const bytes = (text) => new TextEncoder().encode(text);
const whole = (x, max) => Number.isInteger(x) && x >= 0 && x <= max;
const isBoard = (x) => typeof x === 'string' && /^w?\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(Date.parse(x.replace('w', '')));
const isId = (x) => typeof x === 'string' && /^[\w-]{20,24}$/.test(x);
// 網路位址總共就那麼多個，沒有密鑰的雜湊一一試就推得回去
async function hash(secret, board, net) {
  const key = await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes(`drive-rank|${board}|${net}`)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 名次只跟這些人比。每一站都剛好 0 的（合計就是 0）先不計，只有自己看得到自己
const CROWD = 'FROM drive_board WHERE board = ?1 AND score >= 0 AND (score > 0 OR id = ?2)';

async function standing(db, board, id, best) {
  const r = await db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(score < ?3), 0) AS ahead ${CROWD}`).bind(board, id, best).first();
  return { rank: best === null ? null : r.ahead + 1, of: r.n };
}

// 前 20 名；自己不在裡面，就接著列前一名、自己、後一名
async function list(db, board, id, best) {
  const get = async (sql, ...more) => (await db.prepare(`SELECT id, tag, score ${CROWD} ${sql}`).bind(board, id, ...more).all()).results;
  const rows = await get('ORDER BY score, id LIMIT ?3', TOP);
  if (best !== null && !rows.some((r) => r.id === id)) {
    const [mine] = await get('AND id = ?2'), prev = await get('AND (score, id) < (?3, ?2) ORDER BY score DESC, id DESC LIMIT 1', best), next = await get('AND (score, id) > (?3, ?2) ORDER BY score, id LIMIT 1', best);
    rows.push(...prev.filter((r) => !rows.some((x) => x.id === r.id)), mine, ...next);
  }
  const ranks = new Map(rows.slice(0, TOP).map((r) => [r.score, rows.findIndex((x) => x.score === r.score) + 1]));
  for (const { score } of rows) if (!ranks.has(score)) ranks.set(score, (await standing(db, board, id, score)).rank);
  return rows.map((r) => ({ rank: ranks.get(r.score), tag: r.tag, score: r.score, ...(r.id === id && { me: true }) }));
}

// 再進步多少，就能超過前面幾人：往前看最近的兩成，但最多只要求進步三分之一。
async function goal(db, board, id, best, kind, { rank, of }) {
  if (of < CREW || rank === 1) return null;
  const { near, far } = await db.prepare(`SELECT MAX(score) AS near, MIN(CASE WHEN score >= ?5 THEN score END) AS far FROM (SELECT score ${CROWD} AND score < ?3 ORDER BY score DESC LIMIT ?4)`)
    .bind(board, id, best, Math.ceil((rank - 1) / 5), best - Math.floor(Math.abs(cost(kind, {}) - best) / 3)).first();
  const to = far ?? near, { n } = await db.prepare(`SELECT COUNT(*) AS n ${CROWD} AND score < ?3 AND score >= ?4`).bind(board, id, best, to).first();
  return { gap: best - to + 1, n };
}

// 第一次出發的時間一直留著：重送、斷線重試都不會變成「太快」。
async function start(db, board, id, tag, net, secret, now) {
  const seen = () => db.prepare('SELECT 1 AS yes FROM drive_board WHERE board = ? AND id = ?').bind(board, id).first();
  if (await seen()) return json({ ok: true, board });
  // wide：IPv6 是 /48，IPv4 跟 net 一樣
  const wide = await hash(secret, board, net.replace(/:[^:]*::\/64$/, '::/48')), times = isWeek(board) ? WEEKLY : 1;
  await db.prepare(`INSERT INTO drive_board (board, id, net, wide, start_ms, tag) SELECT ?1, ?2, ?3, ?4, ?5, ?10
    WHERE (SELECT COUNT(*) FROM drive_board WHERE board = ?1 AND wide = ?4 AND net = ?3) < ?6 AND (SELECT COUNT(*) FROM drive_board WHERE board = ?1 AND wide = ?4) < ?7
      AND (SELECT COUNT(*) FROM drive_board WHERE board = ?1 AND score >= 0) < ?8 AND (SELECT COUNT(*) FROM drive_board WHERE board = ?1 AND score IS NULL) < ?9
    ON CONFLICT (board, id) DO NOTHING`).bind(board, id, await hash(secret, board, net), wide, now, PER_NET * times, PER_WIDE * times, DONE, OPEN, tag).run();
  return await seen() ? json({ ok: true, board }) : fail('busy', 429);
}

/** 行車記錄對不對得上這一題：沒有倒退或瞬間移動、花的時間夠、停過該停的站、全長或開的距離符合。改網址亂送的擋得掉，照著規則自己編一份的擋不掉 */
export function odd(log, { kind, n, m, vmax = 330 }, { far, pass }, spent) {
  if (!Array.isArray(log) || log.length < 3 || log.length > 5000 || !log.every(Number.isInteger)) return true;
  const steps = log.map((x, i) => x - (log[i - 1] ?? 0)), end = log.at(-1), fast = vmax / 3.6 * TICK * SLACK + 5;
  if (steps.some((d) => d < -60 || d > fast) || spent < log.length * TICK * 1000 * REAL) return true;
  const halts = steps.filter((d, i) => Math.abs(d) <= 1 && !(i && Math.abs(steps[i - 1]) <= 1)).length;   // 起站也算一次
  if (kind === 'gap' || HARD.test(kind)) return halts < n || (m ? Math.abs(end - m) > 60 : end < 200 * n);
  return Math.abs(end - far) > 60 || end > m + 60 || pass > halts;
}
// 比快的，報的秒數要跟行車記錄裡車在動的時間一樣長；每一次起步與停車各差一格
function hasty(log, { kind, n, m, vmax }, { marks }) {
  if (!/^(fast|water)$/.test(kind)) return false;
  const said = marks.reduce((a, [, ds]) => a + ds, 0) / 10, moving = log.filter((x, i) => Math.abs(x - (log[i - 1] ?? 0)) > 1).length * TICK;
  return Math.abs(said - moving) > 10 * n + 10 || said < m / (vmax / 3.6);
}

async function done(db, board, id, tag, task, run, log, now) {
  const row = await db.prepare('SELECT start_ms FROM drive_board WHERE board = ? AND id = ?').bind(board, id).first();
  if (!row) return fail('unknown');
  if (task.sec && (task.kind === 'gap' || HARD.test(task.kind)) && now - row.start_ms < task.sec * 1000 * FASTEST) return fail('short');
  if (odd(log, task, run, now - row.start_ms) || hasty(log, task, run)) return fail('odd');
  const mine = cost(task.kind, run);
  const { score: best } = await db.prepare('UPDATE drive_board SET runs = runs + 1, tag = ?4, score = MIN(COALESCE(score, ?3), ?3) WHERE board = ?1 AND id = ?2 RETURNING score')
    .bind(board, id, mine, tag).first();
  const at = await standing(db, board, id, best);
  return json({ ...at, best, mine, next: await goal(db, board, id, best, task.kind, at), top: at.rank / at.of });
}

/** 送來的成績：格式不對回 null */
function read({ gaps, marks, faults, spill = 0, far, pass = 0 }, { kind, n, m }) {
  if (HARD.test(kind)) return Array.isArray(marks) && marks.length === n && marks.every((x) => Array.isArray(x) && x.length === 2 && whole(x[0], MOST) && whole(x[1], kind === 'stop' ? 0 : 36000)) && whole(faults, 999) && whole(spill, kind === 'water' ? 1000 : 0) ? { marks, faults, spill } : null;
  if (kind === 'gap') return Array.isArray(gaps) && gaps.length === n && gaps.every((g) => whole(g, 300)) ? { gap: gaps.reduce((a, b) => a + b, 0) } : null;
  return whole(far, m + 60) && far > 0 && whole(pass, kind === 'pass' ? n : 0) ? { far, pass } : null;
}

// 前十名領點數。pay(uid, points, board, id) 記進帳本：這一筆成績、這個帳號在這個榜，兩樣都沒領過才記；回傳這一筆是不是在這個帳號名下，所以重送也算成功
async function claim(db, board, id, { account, pay }, now) {
  if (now < payday(board)) return fail('early');
  const uid = await account();
  if (!uid) return fail('login', 401);
  const { score } = await db.prepare('SELECT score FROM drive_board WHERE board = ? AND id = ?').bind(board, id).first() ?? {};
  const { rank } = score > 0 ? await standing(db, board, id, score) : {}, points = prize(board, rank);
  if (!points) return fail('none');
  return await pay(uid, points, board, id) ? json({ ok: true, points, rank }) : fail('taken');
}

// 前十名先登入：成績記在帳號底下。同一個帳號在一個榜有好幾筆（在兩台裝置開過）就看最好的那筆
async function hold(db, held, account, now) {
  const uid = await account();
  if (!uid) return fail('login', 401);
  if (held.length) await db.batch(held.map(([board, id]) => db.prepare('INSERT OR IGNORE INTO drive_keep (board, id, uid) SELECT board, id, ?3 FROM drive_board WHERE board = ?1 AND id = ?2 AND score > 0 AND start_ms >= 0').bind(board, id, uid)));
  const { results } = await db.prepare('SELECT k.board, k.id, b.score, b.start_ms FROM drive_keep k JOIN drive_board b ON b.board = k.board AND b.id = k.id WHERE k.uid = ?1 ORDER BY k.board, b.score').bind(uid).all();
  const paid = new Set(results.filter((r) => r.start_ms < 0).map((r) => r.board)), seen = new Set(paid), due = [];
  for (const { board, id, score } of results) {
    if (seen.has(board) || now < payday(board)) continue;
    seen.add(board);
    const { rank, of } = await standing(db, board, id, score);
    if (prize(board, rank)) due.push({ board, id, rank, of, best: score });
  }
  return json({ kept: held.filter(([board, id]) => results.some((r) => r.board === board && r.id === id)).map(([board]) => board), paid: [...paid], due });
}

/** mode 開關；db 是 D1；book() 讀題目檔 drive/data/daily.json；net 來源網路（IPv6 先收成 /64）；secret 只有伺服器知道的字串；limited() 每分鐘節流；account() 驗登入，回帳號或 null；pay() 記點數，見 claim */
export async function driveRank(request, { mode, db, book, net, secret, limited, account, pay, now = Date.now() }) {
  const { method } = request, get = method === 'GET', shown = mode === 'on' ? { on: true } : { on: false, preview: true };
  if (!get && method !== 'POST') return fail('method not allowed', 405);
  const shut = () => get ? json({ on: false }) : fail('closed', 403);
  if ((mode !== 'on' && mode !== 'preview') || !db || !secret) return shut();
  if (await limited?.()) return fail('busy', 429);
  const b = get ? Object.fromEntries(new URL(request.url).searchParams) : await request.json().catch(() => null);
  if (!get && b?.act === 'keep') {
    if (!account || !Array.isArray(b.held) || b.held.length > HELD || !b.held.every((x) => Array.isArray(x) && isBoard(x[0]) && isWeek(x[0]) && isId(x[1]))) return fail('bad', 400);
    try { return await hold(db, b.held, account, now); }
    catch (e) { console.error('[drive-rank] 記到帳號失敗:', e?.message ?? String(e)); return fail('busy', 503); }
  }
  const board = get ? b.board ?? twDay(now) : b?.board, id = get ? b.id ?? '' : b?.id, tag = b?.tag;
  if (!isBoard(board) || !(isId(id) || get && id === '')) return fail('bad', 400);
  if (!get && b.act !== 'claim' && !(whole(tag, CREWS.length * 1000 - 1) && tag % 1000)) return fail('bad', 400);
  const week = isWeek(board), date = dateOf(board), at = (ms) => (week ? monday(twDay(ms)) : twDay(ms));   // at：那個時刻的這一期
  if (week && !topic(board)) return fail('unranked');
  try {
    if (get) {
      if (date > at(now) || date < twDay(now - (week ? KEEP_WEEK : KEEP) * DAY)) return fail('late');
      const best = (await db.prepare('SELECT score FROM drive_board WHERE board = ? AND id = ?').bind(board, id).first())?.score ?? null;
      return json({ ...shown, ...await standing(db, board, id, best), best, ...(b.rows && { rows: await list(db, board, id, best) }) });
    }
    if (b.act === 'name') {
      await db.prepare('UPDATE drive_board SET tag = ?3 WHERE board = ?1 AND id = ?2').bind(board, id, tag).run();
      return json({ ok: true });
    }
    if (b.act === 'claim') return week && account && pay ? await claim(db, board, id, { account, pay }, now) : fail('none');
    if (date !== at(now) && date !== at(now - (b.act === 'start' ? LATE_START : LATE_DONE))) return fail('late');
    const day = week ? null : (await book()).days[date], task = week ? topic(board) : day && { ...day, kind: 'gap' };   // n 停幾站、sec 表定幾秒、m 全長幾公尺（每日榜沒有）
    if (!task) return fail('unranked');
    if (b.act === 'start') return await start(db, board, id, tag, net, secret, now);
    const run = b.act === 'done' ? read(b, task) : null;
    return run ? await done(db, board, id, tag, task, run, b.log, now) : fail('bad', 400);
  } catch (e) {
    if (noTable(e)) return shut();   // 正式庫還沒建表
    console.error('[drive-rank] 失敗:', e?.message ?? String(e));
    return fail('busy', 503);
  }
}

/** 每日 cron：刪掉過期的。開關關著也照刪；還沒建表就當沒事。 */
export async function driveRankPurge(db, now = Date.now()) {
  const old = twDay(now - KEEP_WEEK * DAY);
  try { await db.prepare("DELETE FROM drive_keep WHERE board < 'w' || ?1").bind(old).run(); } catch (e) { if (!noTable(e)) throw e; }
  try { return (await db.prepare("DELETE FROM drive_board WHERE board < ?1 OR board >= 'w' AND board < 'w' || ?2").bind(twDay(now - KEEP * DAY), old).run()).meta.changes; }
  catch (e) { if (noTable(e)) return 0; throw e; }
}
