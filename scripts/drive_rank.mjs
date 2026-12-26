// 開列車今日任務的全站排名（/api/drive-rank）：每一站煞車早或晚幾秒，加起來最少的排第一。
// 只告訴玩家自己第幾名，沒有名字、不用登入。schema：schema/0037_drive_rank.sql。worker.js 與本機試玩站共用這一份。
//
//   POST { act:'start', date, id }       → { ok, day }
//   POST { act:'done', date, id, gaps }  → { rank, of, best, mine, next: { gap, n } | null, top }
//   GET  ?date=&id=                      → { on, rank, of, best }，不帶 date 是今天；沒有成績時 rank、best 是 null
// 秒數一律是 0.01 秒的整數。id 是瀏覽器每天換的 22 字隨機字串。
// 開關 mode：'on' 開放；'preview' 照常收，GET 回 { on:false, preview:true }，由網頁決定給誰看；其他都是關，GET 回 { on:false }，不碰資料庫。沒有密鑰也當成關著。
// 錯誤：closed 沒開放／bad 格式不對／late 不是今天（前一天的：出發收到 0:05，成績收到凌晨 2 點）／unranked 那天不排名／unknown 沒有出發紀錄／short 太快／busy 太頻繁或太多人。

const DAY = 86400e3, LATE_START = 5 * 60e3, LATE_DONE = 2 * 3600e3;   // 午夜後多久還收前一天的出發、前一天的成績
const KEEP = 7;          // GET 看得到幾天內的；再過一天就刪
const PER_NET = 60;      // 同一個來源網路一天幾個新代號（一整班同學共用一個網路，別訂太低）
const PER_WIDE = 600;    // IPv6 一條線路常拿到整段 /48（六萬多個 /64），另外算一層
const DONE = 20000, OPEN = 40000;   // 全站一天幾個有成績的、幾個還沒開完的。分開算，光是一直出發占不滿別人的名額；已經出發的都收
const FASTEST = 0.4;     // 出發到送出至少要表定時間的幾成（快轉開完約一半）
const CREW = 20;         // 不到幾人就不提下一個目標

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const fail = (error, status = 409) => json({ error }, status);
const twDay = (ms) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10);
const noTable = (e) => /no such table/i.test(String(e?.message ?? e));
const bytes = (text) => new TextEncoder().encode(text);
// 網路位址總共就那麼多個，沒有密鑰的雜湊一一試就推得回去
async function hash(secret, day, net) {
  const key = await crypto.subtle.importKey('raw', bytes(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes(`drive-rank|${day}|${net}`)))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
}

// 名次只跟這些人比。每一站都剛好 0 的（合計就是 0）先不計，只有自己看得到自己
const CROWD = 'FROM drive_rank WHERE day = ?1 AND best >= 0 AND (best > 0 OR id = ?2)';

async function standing(db, day, id, best) {
  const r = await db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(best < ?3), 0) AS ahead ${CROWD}`).bind(day, id, best).first();
  return { rank: best === null ? null : r.ahead + 1, of: r.n };
}

// 再進步多少，就能超過前面幾人：往前看最近的兩成，但最多只要求進步三分之一。
async function goal(db, day, id, best, { rank, of }) {
  if (of < CREW || rank === 1) return null;
  const { near, far } = await db.prepare(`SELECT MAX(best) AS near, MIN(CASE WHEN best >= ?5 THEN best END) AS far FROM (SELECT best ${CROWD} AND best < ?3 ORDER BY best DESC LIMIT ?4)`)
    .bind(day, id, best, Math.ceil((rank - 1) / 5), best - Math.floor(best / 3)).first();
  const to = far ?? near, { n } = await db.prepare(`SELECT COUNT(*) AS n ${CROWD} AND best < ?3 AND best >= ?4`).bind(day, id, best, to).first();
  return { gap: best - to + 1, n };
}

// 第一次出發的時間一直留著：重送、斷線重試都不會變成「太快」。
async function start(db, day, id, net, secret, now) {
  const seen = () => db.prepare('SELECT 1 AS yes FROM drive_rank WHERE day = ? AND id = ?').bind(day, id).first();
  if (await seen()) return json({ ok: true, day });
  // wide：IPv6 是 /48，IPv4 跟 net 一樣
  const wide = await hash(secret, day, net.replace(/:[^:]*::\/64$/, '::/48'));
  await db.prepare(`INSERT INTO drive_rank (day, id, net, wide, start_ms) SELECT ?1, ?2, ?3, ?4, ?5
    WHERE (SELECT COUNT(*) FROM drive_rank WHERE day = ?1 AND wide = ?4 AND net = ?3) < ?6 AND (SELECT COUNT(*) FROM drive_rank WHERE day = ?1 AND wide = ?4) < ?7
      AND (SELECT COUNT(*) FROM drive_rank WHERE day = ?1 AND best >= 0) < ?8 AND (SELECT COUNT(*) FROM drive_rank WHERE day = ?1 AND best IS NULL) < ?9
    ON CONFLICT (day, id) DO NOTHING`).bind(day, id, await hash(secret, day, net), wide, now, PER_NET, PER_WIDE, DONE, OPEN).run();
  return await seen() ? json({ ok: true, day }) : fail('busy', 429);
}

async function done(db, day, id, gaps, sec, now) {
  const row = await db.prepare('SELECT start_ms FROM drive_rank WHERE day = ? AND id = ?').bind(day, id).first();
  if (!row) return fail('unknown');
  if (now - row.start_ms < sec * 1000 * FASTEST) return fail('short');
  const mine = gaps.reduce((a, b) => a + b, 0);
  const { best } = await db.prepare('UPDATE drive_rank SET runs = runs + 1, best = MIN(COALESCE(best, ?3), ?3) WHERE day = ?1 AND id = ?2 RETURNING best')
    .bind(day, id, mine).first();
  const at = await standing(db, day, id, best);
  return json({ ...at, best, mine, next: await goal(db, day, id, best, at), top: at.rank / at.of });
}

/** mode 開關；db 是 D1；book() 讀題目檔 drive/data/daily.json；net 來源網路（IPv6 先收成 /64）；secret 只有伺服器知道的字串；limited() 每分鐘節流 */
export async function driveRank(request, { mode, db, book, net, secret, limited, now = Date.now() }) {
  const { method } = request, get = method === 'GET', shown = mode === 'on' ? { on: true } : { on: false, preview: true };
  if (!get && method !== 'POST') return fail('method not allowed', 405);
  const shut = () => get ? json({ on: false }) : fail('closed', 403);
  if ((mode !== 'on' && mode !== 'preview') || !db || !secret) return shut();
  if (await limited?.()) return fail('busy', 429);
  const today = twDay(now), b = get ? Object.fromEntries(new URL(request.url).searchParams) : await request.json().catch(() => null);
  const date = get ? b.date ?? today : b?.date, id = get ? b.id ?? '' : b?.id;
  if (typeof date !== 'string' || typeof id !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(date) || !(/^[\w-]{20,24}$/.test(id) || get && id === '')) return fail('bad', 400);
  try {
    if (get) {
      if (date > today || date < twDay(now - KEEP * DAY)) return fail('late');
      const best = (await db.prepare('SELECT best FROM drive_rank WHERE day = ? AND id = ?').bind(date, id).first())?.best ?? null;
      return json({ ...shown, ...await standing(db, date, id, best), best });
    }
    if (date !== today && date !== twDay(now - (b.act === 'start' ? LATE_START : LATE_DONE))) return fail('late');
    const task = (await book()).days[date];   // n 停幾站、sec 表定幾秒
    if (!task) return fail('unranked');
    if (b.act === 'start') return await start(db, date, id, net, secret, now);
    if (b.act !== 'done' || !Array.isArray(b.gaps) || b.gaps.length !== task.n || !b.gaps.every((g) => Number.isInteger(g) && g >= 0 && g <= 300)) return fail('bad', 400);
    return await done(db, date, id, b.gaps, task.sec, now);
  } catch (e) {
    if (noTable(e)) return shut();   // 正式庫還沒建表
    console.error('[drive-rank] 失敗:', e?.message ?? String(e));
    return fail('busy', 503);
  }
}

/** 每日 cron：刪掉 8 天前的。開關關著也照刪；還沒建表就當沒事。 */
export async function driveRankPurge(db, now = Date.now()) {
  try { return (await db.prepare('DELETE FROM drive_rank WHERE day < ?').bind(twDay(now - KEEP * DAY)).run()).meta.changes; }
  catch (e) { if (noTable(e)) return 0; throw e; }
}
