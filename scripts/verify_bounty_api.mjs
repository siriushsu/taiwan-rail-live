// 懸賞四個端點的離線驗收。不起伺服器、不用 wrangler：直接呼叫 worker.js 導出的處理函式，
// D1 用 scripts/d1_local.mjs 的真 SQLite 替身（模式抄 scripts/verify_rate_limit.mjs）。
// 跑法：node scripts/verify_bounty_api.mjs
import { readFileSync } from 'node:fs';
import worker, { _bounty } from '../worker.js';
import { openTestDb } from './d1_local.mjs';

// Node 沒有全域 caches（Workers Cache API），worker.js 多個端點含 bountyBoard 都用
// caches.default——比照 verify_rate_limit.mjs／verify_usage_split.mjs／dev_server.mjs 的既有慣例補 mock。
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };

const R = [];
const ok = (n, p, msg = '') => { R.push({ n, p }); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const req = (path, init) => new Request('https://railisland.tw' + path, init);
const body = async res => JSON.parse(await res.text());

// 節流替身：limit() 回 success:false 代表額度用完
const limiter = blocked => ({ limit: async () => ({ success: !blocked }) });
// ASSETS 替身：bountyRules() 讀 data/bounty_rules.json、bountyUnits() 讀 data/bounty_units.json
// ——兩份都與前端／正式 cron 讀的是同一份實體檔。
// 🔴 2026-07-29：舊版無論網址是什麼都回 bounty_rules.json。bountySubmit 加上路線白名單之後，
// 那種「一律回同一份」的替身會讓 units.lines 恆為 undefined、每一批都被判 unknown_line——
// 替身與真實環境形狀不符時，測試量到的是替身的行為，不是實作的行為。
const ASSETS = { fetch: async r => new Response(
  readFileSync(String(r.url).includes('bounty_units') ? 'data/bounty_units.json' : 'data/bounty_rules.json', 'utf8'),
  { status: 200 }) };
// 🔴 2026-09-29（路段懸賞 v2）：GPS 錄程限 App——bountySubmit 沒帶 client、或 platform 不是 ios／android，
// 一律 400 app_only。這支檔案的送交 body（C 組 OKBODY、L 組 OK）原本沒有這個欄位，改契約後全部吃 400；
// 補上合法的 client 是 fixture 跟上契約，不是放寬任何斷言（沒帶 client 的負對照在 verify_bounty_ledger.mjs S 組）。
const APP_CLIENT = { platform: 'ios', app: '1.6.13', simulator: false };
// BOUNTY_NOW 釘死：bountySubmit 的乘車日窗（最近 7 天到明天）若跟著真實時鐘跑，這支測試會在
// 今天全綠、下週自己變紅。台北時間 2026-07-29 10:00，窗＝[2026-07-22, 2026-07-30]。
const NOW_MS = Date.parse('2026-07-29T02:00:00Z');
const ENV = (DELAY_DB, over = {}) => ({ DELAY_DB, BOUNTY_LIMITER: limiter(false), ASSETS, BOUNTY_NOW: String(NOW_MS), ...over });

// 種子：兩條線、track 與 dwell 都有、一筆已收滿
const SEED = `
INSERT INTO bounty_board (seg_key,sys,train_kind,dir,kind,slot,l1,l2,points,per_day,first_listed_at,first_claimable_at,sample_count,covered_at) VALUES
 ('tra_sched|南迴線|大武|太麻里','tra_sched','自強',0,'track','',3,1,3,4,1700000000000,1700000000000,0,NULL),
 ('tra_sched|南迴線|大武|枋寮',  'tra_sched','自強',0,'track','',3,1,3,4,1700000000000,1700000000000,0,NULL),
 ('tra_sched|南迴線|大武|太麻里','tra_sched','自強',1,'track','',3,1,3,4,1700000000000,1700000000000,0,NULL),
 ('tra_sched|縱貫線北段|七堵|臺北',  'tra_sched','區間',0,'track','',1,1,1,60,1700000000000,1700000000000,1,1700000900000),
 ('tra_sched|南迴線|臺東|臺東',  'tra_sched','自強',0,'dwell','peak',3,1,3,4,1700000000000,1700000000000,0,NULL);
INSERT INTO bounty_claims (id,actor,seg_key,train_kind,dir,kind,slot,points_locked,claimed_at,expires_at,status) VALUES
 ('c1|0','dev-a','tra_sched|南迴線|大武|太麻里','自強',0,'track','',3,1700000000000,1799999999999,'open'),
 ('c2|0','dev-b','tra_sched|南迴線|大武|太麻里','自強',0,'track','',3,1700000000000,1700000000001,'open');
`;

// ── A 組：GET /api/bounty-board ───────────────────────────────────────────
{
  const { groupBoardRows, bountyCardId, bountySegLine } = _bounty;

  // A1 純函式分組：判準由測試自己算，不呼叫實作的聚合
  const rows = [
    { seg_key: 'tra_sched|南迴線|大武|太麻里', sys: 'tra_sched', train_kind: '自強', dir: 0, kind: 'track', slot: '', points: 3, sample_count: 0 },
    { seg_key: 'tra_sched|南迴線|大武|枋寮', sys: 'tra_sched', train_kind: '自強', dir: 0, kind: 'track', slot: '', points: 3, sample_count: 0 },
    { seg_key: 'tra_sched|南迴線|大武|太麻里', sys: 'tra_sched', train_kind: '自強', dir: 1, kind: 'track', slot: '', points: 3, sample_count: 0 },
  ];
  const cards = groupBoardRows(rows, new Map([['tra_sched|南迴線|大武|太麻里|自強|0|track|', 2]]), { TRA: 1, THSR: 1, metro: 3 });
  const dir0 = cards.find(c => c.dir === 0), dir1 = cards.find(c => c.dir === 1);
  ok('A1 依 (sys,lnId,dir,trainKind,kind,slot) 分組成兩張卡', cards.length === 2, JSON.stringify(cards.map(c => c.id)));
  ok('A2 dir0 卡有 2 個單位、6 點（3+3，測試自己加的）', dir0 && dir0.units === 2 && dir0.points === 6, JSON.stringify(dir0));
  ok('A3 dir1 卡有 1 個單位、3 點', dir1 && dir1.units === 1 && dir1.points === 3, JSON.stringify(dir1));
  ok('A4 cardId 六段', bountyCardId(rows[0]) === 'tra_sched|南迴線|0|自強|track|', bountyCardId(rows[0]));
  ok('A5 dwell 鍵解得出 isDwell', bountySegLine('tra_sched|南迴線|臺東|臺東').isDwell === true && bountySegLine('tra_sched|南迴線|大武|枋寮').isDwell === false);
  ok('A6 claimers 取自傳入的計數，不是自己去查 D1', dir0 && dir0.claimers === 2, JSON.stringify(dir0));

  // A7–A10 端點層
  const { DELAY_DB } = openTestDb(SEED);
  const res = await _bounty.bountyBoard(req('/api/bounty-board'), ENV(DELAY_DB));
  const b = await body(res);
  ok('A7 回 200 且有 cards', res.status === 200 && Array.isArray(b.cards), String(res.status));
  ok('A8 已收滿的 track 單位不在板上', !b.cards.some(c => c.unitKeys.includes('tra_sched|縱貫線北段|七堵|臺北')),
    JSON.stringify(b.cards.map(c => c.id)));
  ok('A9 收滿的 dwell 仍在板上（規格 §4：停站點留著、獎勵衰減但不歸零）',
    b.cards.some(c => c.kind === 'dwell'), JSON.stringify(b.cards.map(c => c.id)));
  // A10 過期的 claim 不算人數：種子裡 c2 的 expires_at 已過
  const nh0 = b.cards.find(c => c.id === 'tra_sched|南迴線|0|自強|track|');
  ok('A10 過期的認領不計入 claimers（應為 1 不是 2）', nh0 && nh0.claimers === 1, JSON.stringify(nh0));
  ok('A11 回應帶 coverN 供前端顯示「已有 1/3 趟」', b.coverN && b.coverN.metro === 3, JSON.stringify(b.coverN));
}

// A12–A18 retireBlock、valuationOk：估值的兩個狀態（kv_blobs 的 bounty_retire_block、bounty_valuation_ok 兩列，由估值 cron 寫，寫的那端見 verify_bounty_valuation.mjs E29–E46）。
// 沒有那一列＝null；有就是 retireBlock {at, generatedAt, msg}、valuationOk {at, generatedAt}；讀不到（D1 錯誤、任何一列的值壞掉）＝兩個欄位一起省略，
// 讀的人才分得出「沒有」與「不知道」。鍵名、欄位名手寫，不從 worker.js 拿。
{
  const KEY = 'bounty_retire_block', OKKEY = 'bounty_valuation_ok';
  const get = async DB => { const res = await _bounty.bountyBoard(req('/api/bounty-board'), ENV(DB)); return { status: res.status, b: await body(res) }; };
  const put = (db, v, k = KEY) => db.prepare("INSERT INTO kv_blobs (k, v, updated) VALUES (?, ?, 'x') ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(k, v);
  const del = (db, k) => db.prepare('DELETE FROM kv_blobs WHERE k = ?').run(k);
  const BLOCK_MSG = 'bounty_units shrink: tra_sched 21/200（確認是真的換班表，就把 BOUNTY_RETIRE_ACK 設成 1790758000000）';

  const { db, DELAY_DB } = openTestDb(SEED);
  const none = await get(DELAY_DB);
  ok('A12 kv_blobs 沒有這兩列 → 200，retireBlock 與 valuationOk 都是 null（兩個欄位都在、值都是 null），cards 照常',
    none.status === 200 && 'retireBlock' in none.b && none.b.retireBlock === null && 'valuationOk' in none.b && none.b.valuationOk === null &&
      Array.isArray(none.b.cards) && none.b.cards.length > 0,
    JSON.stringify({ status: none.status, rb: none.b.retireBlock, vo: none.b.valuationOk, keys: Object.keys(none.b) }));

  // 值裡多出來的欄位不外露：retireBlock 只回 at、generatedAt、msg 三個，valuationOk 只回 at、generatedAt 兩個
  put(db, JSON.stringify({ at: 1790758089689, generatedAt: 1790758000000, msg: BLOCK_MSG, extra: 'x' }));
  put(db, JSON.stringify({ at: 1790758089000, generatedAt: 1790757000000, extra: 'y' }), OKKEY);
  const withGen = await get(DELAY_DB);
  put(db, JSON.stringify({ at: 1790758089690, generatedAt: null, msg: 'bounty_units empty' }));
  put(db, JSON.stringify({ at: 1790758089001, generatedAt: null }), OKKEY);
  const noGen = await get(DELAY_DB);
  ok('A13 有這兩列 → 200，retireBlock 正好是 {at, generatedAt, msg}、valuationOk 正好是 {at, generatedAt}（值照寫進去的；generatedAt 為 null 時仍是 null；多出來的欄位不外露）',
    withGen.status === 200 && JSON.stringify(withGen.b.retireBlock) === JSON.stringify({ at: 1790758089689, generatedAt: 1790758000000, msg: BLOCK_MSG }) &&
      JSON.stringify(withGen.b.valuationOk) === JSON.stringify({ at: 1790758089000, generatedAt: 1790757000000 }) &&
      noGen.status === 200 && JSON.stringify(noGen.b.retireBlock) === JSON.stringify({ at: 1790758089690, generatedAt: null, msg: 'bounty_units empty' }) &&
      JSON.stringify(noGen.b.valuationOk) === JSON.stringify({ at: 1790758089001, generatedAt: null }) &&
      Array.isArray(withGen.b.cards) && withGen.b.cards.length > 0,
    JSON.stringify({ withGen: [withGen.b.retireBlock, withGen.b.valuationOk], noGen: [noGen.b.retireBlock, noGen.b.valuationOk] }));

  // 讀 kv_blobs 丟錯：看板照樣 200、cards 照常，只是兩個欄位都沒有（不是 503，也不是 null，也不是只省略其中一個）
  const dead = { _sql: '', bind() { return this; }, run: async () => { throw new Error('D1 注入的錯'); }, all: async () => { throw new Error('D1 注入的錯'); }, first: async () => { throw new Error('D1 注入的錯'); } };
  const failing = { prepare: sql => /kv_blobs/.test(sql) ? dead : DELAY_DB.prepare(sql), batch: s => DELAY_DB.batch(s), exec: s => DELAY_DB.exec(s) };
  const broken = await get(failing);
  ok('A14 讀 kv_blobs 丟錯 → 看板照樣 200、cards 照常帶，但 retireBlock 與 valuationOk 兩個欄位都沒有（不是 503、不是 null、也不是只省略其中一個）',
    broken.status === 200 && !('retireBlock' in broken.b) && !('valuationOk' in broken.b) && Array.isArray(broken.b.cards) && broken.b.cards.length > 0 &&
      broken.b.coverN && broken.b.coverN.metro === 3,
    JSON.stringify({ status: broken.status, keys: Object.keys(broken.b) }));

  // 那一列在、但值讀不出物件（不是 JSON、JSON 但不是物件）：同樣當「不知道」，兩個欄位一起省略——只壞 retireBlock、只壞 valuationOk、兩列都壞各一遍
  const GOOD_BLOCK = JSON.stringify({ at: 1790758089689, generatedAt: 1790758000000, msg: 'bounty_units empty' });
  const GOOD_OK = JSON.stringify({ at: 1790758089000, generatedAt: 1790757000000 });
  const odd = [];
  for (const v of ['not json', '"str"', '123', '[1]', 'null', '']) {
    for (const [which, bv, ov] of [['retireBlock 壞', v, GOOD_OK], ['valuationOk 壞', GOOD_BLOCK, v], ['兩列都壞', v, v]]) {
      put(db, bv); put(db, ov, OKKEY);
      const r = await get(DELAY_DB);
      odd.push({ v, which, status: r.status, retireBlock: 'retireBlock' in r.b, valuationOk: 'valuationOk' in r.b });
    }
  }
  ok('A15 任何一列的值不是 JSON 物件（壞掉的字串、字串、數字、陣列、null、空字串；只壞 retireBlock、只壞 valuationOk、兩列都壞）→ 看板照樣 200，兩個欄位一起省略（不會只剩其中一個）',
    odd.length === 18 && odd.every(o => o.status === 200 && o.retireBlock === false && o.valuationOk === false), JSON.stringify(odd.filter(o => o.status !== 200 || o.retireBlock || o.valuationOk)));

  // 快取：兩個欄位跟著看板同一份邊緣快取（寫進快取的內容就是回給呼叫端的內容），標頭沿用原本的 5 分鐘＋15 分鐘
  const CC = 'public, s-maxage=300, stale-while-revalidate=900';
  const capture = async DB => {
    const puts = [], edge = globalThis.caches.default, orig = edge.put;
    edge.put = async (k, r) => { puts.push({ cc: r.headers.get('cache-control'), text: await r.text() }); };
    try {
      const res = await _bounty.bountyBoard(req('/api/bounty-board'), ENV(DB));
      return { status: res.status, cc: res.headers.get('cache-control'), text: await res.text(), puts };
    } finally { edge.put = orig; }
  };
  del(db, KEY); del(db, OKKEY);
  const cNone = await capture(DELAY_DB);
  put(db, JSON.stringify({ at: 1790758089689, generatedAt: 1790758000000, msg: 'bounty_units empty' }));
  put(db, GOOD_OK, OKKEY);
  const cBlock = await capture(DELAY_DB);
  const cOmit = await capture(failing);
  const cached = c => c.puts.length === 1 && c.puts[0].cc === CC && c.puts[0].text === c.text && c.status === 200 && c.cc === CC;
  const inCache = c => JSON.parse(c.puts[0].text);
  ok('A16 retireBlock、valuationOk 跟看板同一份邊緣快取：三種狀態（兩列都沒有＝兩個 null、兩列都在、讀不到＝兩個欄位都省略）都是 200，回給呼叫端的與寫進快取的是同一份內容，Cache-Control 都是 public, s-maxage=300, stale-while-revalidate=900',
    cached(cNone) && inCache(cNone).retireBlock === null && inCache(cNone).valuationOk === null &&
      cached(cBlock) && JSON.stringify(inCache(cBlock).retireBlock) === JSON.stringify({ at: 1790758089689, generatedAt: 1790758000000, msg: 'bounty_units empty' }) &&
        JSON.stringify(inCache(cBlock).valuationOk) === GOOD_OK &&
      cached(cOmit) && !('retireBlock' in inCache(cOmit)) && !('valuationOk' in inCache(cOmit)),
    JSON.stringify([cNone, cBlock, cOmit].map(c => ({ status: c.status, cc: c.cc, puts: c.puts.length, same: c.puts[0] && c.puts[0].text === c.text }))));

  // A17：兩列用一句主鍵查詢讀——看板這一發碰 kv_blobs 的 SQL 恰好一句（不是兩句），拿同一句在庫上跑 EXPLAIN QUERY PLAN，只走 PRIMARY KEY、沒有 SCAN
  const seen = [];
  const spy = { prepare: sql => { if (/kv_blobs/.test(sql)) seen.push(sql); return DELAY_DB.prepare(sql); }, batch: s => DELAY_DB.batch(s), exec: s => DELAY_DB.exec(s) };
  await get(spy);
  const nParam = seen[0] ? (seen[0].match(/\?/g) || []).length : 0;
  const plan = seen[0] ? db.prepare('EXPLAIN QUERY PLAN ' + seen[0]).all(...Array(nParam).fill('probe')).map(r => String(r.detail)) : [];
  ok('A17 看板讀這兩列只用一句查詢（碰 kv_blobs 的 SQL 恰好一句），而且是主鍵查詢（EXPLAIN QUERY PLAN 全是 USING PRIMARY KEY、沒有 SCAN）',
    seen.length === 1 && plan.length > 0 && plan.every(d => /USING PRIMARY KEY/.test(d)) && !plan.some(d => /SCAN/.test(d)), JSON.stringify({ seen, plan }));

  // A18：兩個欄位各讀各的——四種組合（兩列都沒有、只有擋下、只有成功、兩列都有）各自對得上，互不影響
  const BLOCK = { at: 5, generatedAt: 6, msg: 'm' }, OKV = { at: 7, generatedAt: 8 };
  const combos = [];
  for (const [hasBlock, hasOk] of [[false, false], [true, false], [false, true], [true, true]]) {
    del(db, KEY); del(db, OKKEY);
    if (hasBlock) put(db, JSON.stringify(BLOCK));
    if (hasOk) put(db, JSON.stringify(OKV), OKKEY);
    const r = await get(DELAY_DB);
    combos.push({ hasBlock, hasOk, rb: JSON.stringify(r.b.retireBlock), vo: JSON.stringify(r.b.valuationOk) });
  }
  ok('A18 兩個欄位各讀各的：兩列都沒有＝null／null、只有擋下＝物件／null、只有成功＝null／物件、兩列都有＝物件／物件，互不影響',
    combos.every(c => c.rb === JSON.stringify(c.hasBlock ? BLOCK : null) && c.vo === JSON.stringify(c.hasOk ? OKV : null)), JSON.stringify(combos));
}

// ── B 組：POST /api/bounty-claim ──────────────────────────────────────────
// 🔴 actor 字面值已從 brief 原文的 'dev-x'/'dev-y'/'dev-old'（5/5/7 碼）訂正為
// 'device-x'/'device-y'/'device-old'（8/8/10 碼）：Step 4 的 isActorId 正規表示式下限是
// {8,64}，brief 原文的短助記字串短於下限，逐字照抄會讓 B2/B4/B6/B7/B9 全部卡在 400 bad_actor，
// 測不到真正要驗的情境（B1 因節流檢查在 isActorId 之前短路不受影響；B8 的四個髒輸入案例無論
// actor 長度為何都預期 400，不受影響，但放著不修會讓 B8 變成掩蓋 B2 等真實失敗的巧合通過）。
// 8/8/10 碼與正式環境實測的 actor 長度吻合（index.html:5616 userDataDeviceId()：
// crypto.randomUUID() 36 碼／回退格式 20+ 碼／保底 'ephemeral' 9 碼，三條路徑全部 ≥9 碼）。
// SEED 常數裡的 'dev-a'／'dev-b'（Task 2 既有、直接寫入 D1 的認領列）不受影響——那兩個從未經過
// isActorId（不是任何 B 組測試呼叫 bountyClaim() 時傳入的 b.actor）。B9 的 'uid-1' 也不變——
// 它是 resolveActor 查表後的內部值，同樣從未經過 isActorId。
{
  const { bountyClaim } = _bounty;
  const post = (b, over) => req('/api/bounty-claim', {
    method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...(over || {}) },
    body: JSON.stringify(b),
  });

  // B1 節流擋在任何 D1 寫入之前（判準是「有沒有寫進去」，不是「回不回 429」）
  {
    const { db, DELAY_DB } = openTestDb(SEED);
    const r = await bountyClaim(post({ actor: 'device-x', cardId: 'tra_sched|南迴線|0|自強|track|' }),
      ENV(DELAY_DB, { BOUNTY_LIMITER: limiter(true) }));
    const n = db.prepare('SELECT COUNT(*) c FROM bounty_claims').get().c;
    ok('B1 被節流時回 429 且一列都沒寫進 D1', r.status === 429 && n === 2, `status=${r.status} rows=${n}`);
  }

  // B2 正常認領：把卡展開成單位、鎖當時的點數
  const { db, DELAY_DB } = openTestDb(SEED);
  const r2 = await bountyClaim(post({ actor: 'device-x', cardId: 'tra_sched|南迴線|0|自強|track|' }), ENV(DELAY_DB));
  const b2 = await body(r2);
  ok('B2 回 200、2 個單位、鎖 6 點（測試自己加：3+3）',
    r2.status === 200 && b2.units === 2 && b2.pointsLocked === 6, JSON.stringify(b2));
  ok('B3 24 小時後過期', Math.abs((b2.expiresAt - Date.now()) - 86400000) < 5000, String(b2.expiresAt));

  // B4 鎖價不獨佔：第二個人接同一張卡照樣成功
  const r4 = await bountyClaim(post({ actor: 'device-y', cardId: 'tra_sched|南迴線|0|自強|track|' }), ENV(DELAY_DB));
  const b4 = await body(r4);
  ok('B4 第二人接同一張卡照樣成功（鎖價不鎖獨佔）', r4.status === 200 && b4.units === 2, JSON.stringify(b4));
  ok('B5 回傳「已有 N 人接了這段」', b4.claimers >= 2, String(b4.claimers));

  // B6 鎖價真的鎖住：板上漲價之後，先接的那筆 points_locked 不動
  db.exec("UPDATE bounty_board SET points=99 WHERE seg_key='tra_sched|南迴線|大武|太麻里'");
  const locked = db.prepare("SELECT points_locked FROM bounty_claims WHERE actor='device-x' AND seg_key='tra_sched|南迴線|大武|太麻里'").get();
  ok('B6 事後漲價不影響已鎖的價', locked && locked.points_locked === 3, JSON.stringify(locked));

  // B7 已收滿的 track 單位不可認領
  const r7 = await bountyClaim(post({ actor: 'device-x', cardId: 'tra_sched|縱貫線北段|0|區間|track|' }), ENV(DELAY_DB));
  ok('B7 已收滿的卡回 404', r7.status === 404, String(r7.status));

  // B8 髒輸入不打 D1
  for (const bad of [{ actor: 'device-x' }, { cardId: 'tra_sched|南迴線|0|自強|track|' }, { actor: '../../etc', cardId: 'tra_sched|南迴線|0|自強|track|' },
    { actor: 'device-x', cardId: 'not-a-card' }]) {
    const rr = await bountyClaim(post(bad), ENV(DELAY_DB));
    ok('B8 髒輸入回 400 — ' + JSON.stringify(bad), rr.status === 400, String(rr.status));
  }

  // B9 resolveActor：合併過的 device token 寫入要轉向 uid
  {
    const { DELAY_DB: DB2, db: db2 } = openTestDb(SEED + `
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-old',NULL,0,'uid-1',1700000000000);
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('uid-1','uid-1',5,NULL,1700000000000);`);
    await bountyClaim(post({ actor: 'device-old', cardId: 'tra_sched|南迴線|0|自強|track|' }), ENV(DB2));
    const who = db2.prepare("SELECT DISTINCT actor FROM bounty_claims WHERE seg_key='tra_sched|南迴線|大武|枋寮'").all().map(x => x.actor);
    ok('B9 合併過的 token 認領記在 uid 名下', who.includes('uid-1') && !who.includes('device-old'), who.join(','));
  }

  // B10–B13 一張卡只對得到「它那條線」的單位（2026-12-08）：線名是原樣比對，裡面的 % 與 _ 不是萬用字元。
  // 判準是「寫進 bounty_claims 幾列」，不只看狀態碼。種子多放一條名字以「南迴線」開頭的線、一條別的線，兩條都有開著的單位。
  {
    const SEED2 = SEED + `
      INSERT INTO bounty_board (seg_key,sys,train_kind,dir,kind,slot,l1,l2,points,per_day,first_listed_at,first_claimable_at,sample_count,covered_at) VALUES
       ('tra_sched|南迴線支線|甲|乙','tra_sched','自強',0,'track','',3,1,5,4,1700000000000,1700000000000,0,NULL),
       ('tra_sched|屏東線|潮州|枋寮','tra_sched','自強',0,'track','',3,1,7,4,1700000000000,1700000000000,0,NULL);`;
    const mine = db => db.prepare("SELECT seg_key FROM bounty_claims WHERE actor='device-w' ORDER BY seg_key").all().map(x => x.seg_key);
    for (const [name, ln] of [['B10 線名是 %', '%'], ['B11 線名含 _（南迴_）', '南迴_']]) {
      const { db, DELAY_DB } = openTestDb(SEED2);
      const r = await bountyClaim(post({ actor: 'device-w', cardId: `tra_sched|${ln}|0|自強|track|` }), ENV(DELAY_DB));
      ok(`${name} → 404 no_open_units、一列認領都沒寫`, r.status === 404 && mine(db).length === 0, `status=${r.status} rows=${JSON.stringify(mine(db))}`);
    }
    {
      const { db, DELAY_DB } = openTestDb(SEED2);
      const r = await bountyClaim(post({ actor: 'device-w', cardId: `tra_sched|${'線'.repeat(33)}|0|自強|track|` }), ENV(DELAY_DB));
      ok('B12 線名超過 32 個字 → 400 bad_card、不寫入', r.status === 400 && (await body(r)).error === 'bad_card' && mine(db).length === 0, String(r.status));
    }
    {
      const { db, DELAY_DB } = openTestDb(SEED2);
      const r = await bountyClaim(post({ actor: 'device-w', cardId: 'tra_sched|南迴線|0|自強|track|' }), ENV(DELAY_DB));
      const b = await body(r);
      ok('B13 正常的卡照舊：南迴線那張恰好 2 個單位（不含「南迴線支線」與屏東線）',
        r.status === 200 && b.units === 2 && JSON.stringify(mine(db)) === JSON.stringify(['tra_sched|南迴線|大武|太麻里', 'tra_sched|南迴線|大武|枋寮']),
        JSON.stringify({ status: r.status, units: b.units, rows: mine(db) }));
    }
  }
}

// ── C 組：POST /api/bounty-submit ─────────────────────────────────────────
{
  const { bountySubmit, hasGeoKeys, sanitizeSamples } = _bounty;
  const post = b => req('/api/bounty-submit', {
    method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
    body: JSON.stringify(b),
  });
  // 🔴 actor 字面值已從 brief 原文的 'dev-x'（5 碼）訂正為 'device-x'（8 碼）：isActorId 的長度
  // 下限是 {8,64}（Task 3 建立），brief 原文的短助記字串短於下限，逐字照抄會讓 C4/C5/C7 卡在
  // 400 bad_actor（已實測確認，見 task-4-report.md）。與 Task 3 的 B 組是同一類、不同處的矛盾，
  // 同一種修法：只動字面值長度，不動任何斷言邏輯或 isActorId 本身。
  // 🔴 sys/lnId 從 'TRA'/'NH' 訂正為真實鍵空間（2026-07-29 稽核）：那組值是早就作廢的鍵空間，
  // data/bounty_units.json 裡根本沒有這條線。bountySubmit 加上路線白名單之後，整個 C 組會全部
  // 吃 400 unknown_line——同一個 fixture 缺口，這次是被新的檢查照出來的（上一次是 C5b 的中文線名）。
  const OKBODY = {
    actor: 'device-x', sys: 'tra_sched', lnId: '南迴線', trainNo: '312', dir: 0, tripDate: '2026-07-28', batch: 1,
    client: APP_CLIENT,
    samples: [{ d: 1000, t: 30000, v: 25, acc: 8 }, { d: 1025, t: 30001, v: 25.1, acc: 9 }],
  };

  // C1 經緯度掃描是正向掃 key，不是抽查特定欄位（規格 §11）
  ok('C1 hasGeoKeys 抓得到各種寫法', [
    { lat: 25 }, { lon: 121 }, { latitude: 25 }, { longitude: 121 }, { coords: { latitude: 25 } },
    [{ a: 1 }, { LAT: 25 }], { deep: { deeper: [{ lng: 121 }] } },
  ].every(hasGeoKeys) && !hasGeoKeys({ d: 1, t: 2, v: 3, acc: 4 }));

  // C2 sanitizeSamples 只留四個欄位，多的直接丟（不是保留、不是報錯）
  {
    const r = sanitizeSamples([{ d: 1, t: 2, v: 3, acc: 4, lat: 25, note: 'x' }, { d: 'bad' }, { d: 5, t: 6, v: 7, acc: 8 }], 100);
    ok('C2 只留 d/t/v/acc 且丟掉壞列',
      r.samples.length === 2 && JSON.stringify(Object.keys(r.samples[0]).sort()) === '["acc","d","t","v"]' && r.dropped === 1,
      JSON.stringify(r));
  }

  const { db, DELAY_DB } = openTestDb(SEED);

  // C0 router entry 真的接上（驗收條件 3）：不透過 _bounty.bountySubmit() 直接呼叫，改走完整
  // worker.fetch() 的路由分派——這裡故意送一個必然在 bountySubmit() 內部驗證第一關就失敗的
  // body（actor 空字串），斷言回應是 bountySubmit() 自己的 JSON 錯誤碼 bad_actor。
  // 為什麼這樣就能證明「真的接上」：405 白名單（API_POST_ALLOWED）Task 3 已經放行這個路徑，
  // 不會卡在那關；若 router 那行 else-if 沒接上，會落到 `else res = await env.ASSETS.fetch(request)`
  // ——這裡的 env 沒有提供 ASSETS，對 undefined 呼叫 .fetch 會直接拋例外，測試會整個崩潰而不是
  // 拿到一個乾淨的 400 JSON。「沒有拋例外、且錯誤碼精確等於 bad_actor（不是隨便一個 4xx）」
  // 兩者合起來才是真正命中 bountySubmit() 的證據。
  {
    const r = await worker.fetch(req('/api/bounty-submit', {
      method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
      body: JSON.stringify({ ...OKBODY, actor: '' }),
    }), {});
    const b = await body(r);
    ok('C0 router entry 真的接上：完整 worker.fetch() 路由分派命中 bountySubmit()，不是掉到 405 或資產層 fallback',
      r.status === 400 && b.error === 'bad_actor', JSON.stringify({ status: r.status, body: b }));
  }

  // C3 節流擋在 D1 寫入之前
  {
    const r = await bountySubmit(post(OKBODY), ENV(DELAY_DB, { BOUNTY_LIMITER: limiter(true) }));
    const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('C3 被節流時回 429 且零寫入', r.status === 429 && n === 0, `status=${r.status} rows=${n}`);
  }

  // C4 正常上傳
  {
    const r = await bountySubmit(post(OKBODY), ENV(DELAY_DB));
    const b = await body(r);
    const row = db.prepare('SELECT * FROM bounty_samples').get();
    ok('C4 回 200、verdict=pending、寫進一列',
      r.status === 200 && b.verdict === 'pending' && b.accepted === 2 && row && row.verdict === 'pending',
      JSON.stringify({ s: r.status, b, row: row && row.id }));
    ok('C5 payload 裡沒有任何經緯度欄位（正向掃存進 D1 的那份字串）',
      row && !hasGeoKeys(JSON.parse(row.payload)) && !/lat|lon|lng/i.test(row.payload), String(row && row.payload).slice(0, 80));
  }

  // C5b 真實鍵空間：台鐵 16 條線的 lnId 本身就是中文（data/tra.json 的 lines[].id）。
  // 這一組是 2026-07-29 補的迴歸——原本 lnId 用 /^[A-Za-z0-9_-]{1,32}$/ 擋，等於每一批
  // 台鐵上傳都吃 400 bad_line、整條上傳路徑是死的，而 394 項驗收全綠，因為上面 OKBODY 的
  // fixture 寫 lnId:'NH'（早就作廢的鍵空間，剛好是 ASCII）——fixture 缺了能讓它變紅的那一筆。
  // 兩個方向都要驗：中文線名進得去，'|' 進不去（seg_key 與卡片 id 都用 '|' 分段，放進來
  // 就能偽造段鍵），否則放寬之後又變成沒有牙的檢查。
  {
    const before = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    // 🔴 trainNo 刻意換成 999：C7 用 (actor,trip_date,train_no) 數同一趟該有幾列,
    // 沿用 OKBODY 的 312 會把這裡多寫的一列算進去、把 C7 從 2 撞成 3。
    const zh = await bountySubmit(post({ ...OKBODY, sys: 'tra_sched', lnId: '南迴線', trainNo: '999' }), ENV(DELAY_DB));
    const zhBody = await body(zh);
    const row = db.prepare('SELECT ln_id FROM bounty_samples ORDER BY rowid DESC LIMIT 1').get();
    ok('C5b 中文線名（南迴線）收得下,而且原樣寫進 D1',
      zh.status === 200 && zhBody.verdict === 'pending' && row && row.ln_id === '南迴線',
      JSON.stringify({ s: zh.status, b: zhBody, ln: row && row.ln_id }));
    const after = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    const pipe = await bountySubmit(post({ ...OKBODY, sys: 'tra_sched', lnId: '南迴|線' }), ENV(DELAY_DB));
    const pipeBody = await body(pipe);
    const after2 = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok("C5c lnId 含 '|' 仍然擋下且零寫入（放寬不等於放行偽造段鍵）",
      pipe.status === 400 && pipeBody.error === 'bad_line' && after2 === after,
      JSON.stringify({ s: pipe.status, b: pipeBody, rows: `${before}→${after}→${after2}` }));
  }

  // C6 夾帶座標一律 400，且不寫任何一列
  {
    const before = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    const r = await bountySubmit(post({ ...OKBODY, samples: [{ d: 1, t: 2, v: 3, acc: 4, latitude: 25.04 }] }), ENV(DELAY_DB));
    const after = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('C6 夾帶座標回 400 且零寫入', r.status === 400 && before === after, `status=${r.status}`);
  }

  // C7 同一趟的第二批獨立成列（斷線時已傳出去的不會丟＝部分覆蓋也計點的前提）
  {
    await bountySubmit(post({ ...OKBODY, batch: 2, samples: [{ d: 2000, t: 30060, v: 26, acc: 7 }] }), ENV(DELAY_DB));
    const rows = db.prepare("SELECT id FROM bounty_samples WHERE actor='device-x' AND trip_date='2026-07-28' AND train_no='312'").all();
    ok('C7 兩批各一列，靠 (actor,trip_date,train_no) 併回同一趟', rows.length === 2, String(rows.length));
  }

  // C8 髒輸入與超量
  for (const [name, b] of [
    ['沒有 actor', { ...OKBODY, actor: '' }],
    ['車次號有奇怪字元', { ...OKBODY, trainNo: '../x' }],
    ['日期格式不對', { ...OKBODY, tripDate: '2026/07/28' }],
    ['samples 不是陣列', { ...OKBODY, samples: 'x' }],
    ['samples 空陣列', { ...OKBODY, samples: [] }],
    ['一批塞五千筆', { ...OKBODY, samples: Array.from({ length: 5000 }, (_, i) => ({ d: i, t: i, v: 1, acc: 1 })) }],
  ]) {
    const r = await bountySubmit(post(b), ENV(DELAY_DB));
    ok('C8 ' + name + ' → 400', r.status === 400, String(r.status));
  }

  // ── 驗收條件 4（硬要求）：值形狀判準，不是 key 名稱判準 ────────────────────
  // hasGeoKeys 是「已知 key 名」的黑名單（C1/C5/C6 驗的是這一層）。C9/C10 要證明的是另一層、
  // 不依賴 key 名稱的防線：即使座標換了個 hasGeoKeys 認不出來的 key 名字（甚至塞進陣列），
  // 真正落進 D1 的資料裡仍然找不到「看起來像座標」的數值形狀。
  //
  // 判準只看「同一個物件或同一個陣列裡，有沒有一個數字落在台灣緯度(21.5–25.5)、同時有另一個
  // 數字落在台灣經度(119.5–122.5)」——用「一緯一經同時出現」當條件，不是「單一數字落在任一
  // 區間」。理由：後者會對合法資料假陽性——OKBODY 自己的 v:25／v:25.1（正常車速 90/90.4km/h）
  // 就剛好落在緯度區間，d/v/acc 的合法值域本來就會自然跟座標區間重疊(25m/s 是正常速度、
  // 22 公尺是正常精度或短區間距離)。「一緯一經同時出現」才是「這是座標」唯一站得住腳的證據，
  // 也正是規格 §11 舉的 {a:24.1, b:121.5} 範例的形狀。
  const TW_LAT = v => typeof v === 'number' && Number.isFinite(v) && v >= 21.5 && v <= 25.5;
  const TW_LON = v => typeof v === 'number' && Number.isFinite(v) && v >= 119.5 && v <= 122.5;
  function scanCoordPairs(node) {
    const hits = [];
    const walk = (v, p) => {
      if (v == null || typeof v !== 'object') return;
      const entries = Array.isArray(v) ? v.map((x, i) => [String(i), x]) : Object.entries(v);
      const nums = entries.filter(([, val]) => typeof val === 'number');
      if (nums.some(([, val]) => TW_LAT(val)) && nums.some(([, val]) => TW_LON(val)))
        hits.push({ path: p.join('.') || '(root)', nums: nums.map(([k, val]) => `${k}=${val}`) });
      for (const [k, val] of entries) walk(val, p.concat(k));
    };
    walk(node, []);
    return hits;
  }
  // C8b 掃描器自檢：先證明它不會對合法資料假陽性、也真的抓得到規格舉例的攻擊形狀——
  // 否則下面 C9b/C10b 的「零命中」證明不了任何事（可能只是掃描器本身是瞎的）。
  ok('C8b 值形狀掃描器自檢：合法 OKBODY.samples 零命中（v:25/25.1 不該被單獨當座標），規格範例攻擊形狀抓得到',
    scanCoordPairs(OKBODY.samples).length === 0 && scanCoordPairs({ a: 24.1, b: 121.5 }).length === 1,
    JSON.stringify({ legit: scanCoordPairs(OKBODY.samples), attack: scanCoordPairs({ a: 24.1, b: 121.5 }) }));

  // C9 座標對藏在 hasGeoKeys 認不出來的 key 名底下（a/b，不是 lat/lon 系列字樣），且藏在
  // samples[i] 物件裡，與合法的 d/t/v/acc 同一層。
  {
    const c9Body = { ...OKBODY, batch: 10, samples: [{ d: 500, t: 100, v: 10, acc: 5, a: 24.1, b: 121.5 }] };
    ok('C9 前提：偽裝過的座標對真的騙得過 hasGeoKeys（證明「只擋已知 key 名」這層不夠，見上方理由）',
      hasGeoKeys(c9Body) === false, String(hasGeoKeys(c9Body)));
    const r = await bountySubmit(post(c9Body), ENV(DELAY_DB));
    const b = await body(r);
    ok('C9a 因此這包被接受（200），不是被 hasGeoKeys 擋下——後面才驗證真正的防線在哪',
      r.status === 200, JSON.stringify(b));
    const row = b.id && db.prepare('SELECT payload FROM bounty_samples WHERE id=?').get(b.id);
    const hits = row ? scanCoordPairs(JSON.parse(row.payload)) : [{ path: '(查無此列，異常)' }];
    ok('C9b 值形狀掃描：即使騙過 hasGeoKeys，真正寫進 D1 的 payload 裡仍找不到座標對' +
      '（靠 sanitizeSamples 的正向白名單擋下——a/b 不在 d/t/v/acc 之列，進不了 D1）',
      hits.length === 0, JSON.stringify(hits));
  }

  // C10 座標對塞在陣列裡、藏在一個不像座標的根層欄位名（extra）底下（規格 §11 點名的漏洞形態）：
  // hasGeoKeys 對陣列只遞迴陣列「元素」，元素若本身就是原始數字
  // （不是物件），迴圈一進去就因 typeof !== 'object' 直接返回 false，等於沒掃到。
  {
    const c10Body = { ...OKBODY, batch: 11, extra: [24.1, 121.5] };
    ok('C10 前提：陣列包原始數字的座標對，一樣騙得過 hasGeoKeys',
      hasGeoKeys(c10Body) === false, String(hasGeoKeys(c10Body)));
    const r = await bountySubmit(post(c10Body), ENV(DELAY_DB));
    const b = await body(r);
    ok('C10a 因此這包被接受（200）', r.status === 200, JSON.stringify(b));
    const row = b.id && db.prepare('SELECT payload FROM bounty_samples WHERE id=?').get(b.id);
    const hits = row ? scanCoordPairs(JSON.parse(row.payload)) : [{ path: '(查無此列，異常)' }];
    ok('C10b 值形狀掃描：extra 欄位整個沒有被讀取／寫入（bountySubmit 的 INSERT 語句只認得白名單' +
      '欄位，extra 從未被引用），D1 裡零座標對',
      hits.length === 0, JSON.stringify(hits));
  }
}

// ── I 組：GET /api/bounty-me ──────────────────────────────────────────────
{
  const { db, DELAY_DB } = openTestDb();
  const actor = 'device-batches', day = '2026-07-28';
  const ins = db.prepare("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,quality_code,reject_code)" +
    " VALUES (?,?,?,?,?,0,?,'[]',?,?,?,?,?)");
  let n = 0;
  const put = (no, verdict, { sys = 'tra_sched', ln = '山線', date = day, segs = [], quality = null } = {}) =>
    ins.run('batch-' + ++n, actor, sys, ln, no, date, JSON.stringify(segs), n, verdict, quality, 'doppler_too_clean');
  const read = async () => body(await _bounty.bountyMe(req('/api/bounty-me?actor=' + actor), ENV(DELAY_DB)));
  put('2103', 'ok', { date: '2026-07-27' });
  put('2103', 'ok', { sys: 'thsr_sched', ln: 'THSR' });
  put('2103', 'ok', { segs: [{ key: 'tra_sched|山線|A|B' }] });
  put('2103', 'unusable', { ln: '縱貫線北段', quality: 'acc_blocked' });
  for (let i = 0; i < 65; i++) put('2103', 'pending');
  const b = await read(), t = b.trips[0];
  ok('I12a 同日同系統同車次 67 批合為 1 趟，跨系統、跨營運日各為 1 趟，最早一批的採用段仍在',
    b.trips.length === 3 && t.id === 'tra_sched|2026-07-28|2103' && t.batches === 67 && t.pendingBatches === 65 &&
    t.verdict === 'pending' && t.basePoints === null && t.rescue === null && b.corrected.adopted === 1, JSON.stringify(t));
  ok('I12b 兩線三種狀態保留原因、建議與批數，混合狀態不洩漏內部判定',
    t.mixed && t.details.length === 3 && t.details.some(d => d.verdict === 'pending' && d.batches === 65) &&
    t.details.some(d => d.lnId === '縱貫線北段' && d.verdict === 'unusable' && d.quality?.how) &&
    !/reject|doppler_too_clean/.test(JSON.stringify(b)), JSON.stringify(t.details));
  db.exec("UPDATE bounty_samples SET verdict='ok' WHERE verdict='pending'");
  const done = await read();
  ok('I12c 混合判定已結束，同日同車次跨系統帳本無法歸屬時不重複顯示基本點',
    done.trips[0].id === t.id && done.trips[0].verdict === 'ok' && done.trips[0].pendingBatches === 0 &&
    done.trips[0].mixed && done.trips[0].basePoints === null && done.trips[1].basePoints === null && done.trips[2].basePoints === 0);
  for (let i = 0; i < 60; i++) put(String(3000 + i), 'ok');
  for (let i = 0; i < 65; i++) put('3059', 'ok');
  const c = await read();
  ok('I12d 分組後才取最新 60 趟，第 1 趟的 66 批沒有擠掉第 60 趟',
    c.trips.length === 60 && c.trips[0].trainNo === '3059' && c.trips[0].batches === 66 && c.trips.at(-1).trainNo === '3000');
  const add = db.prepare('INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES (?,?,?,?,?,?,1,?)');
  const ref = 'former-id|2026-07-28|3059';
  add.run('old', actor, 'trip', 1, ref, day, 'chip');
  add.run('extra', actor, 'trip', 3, ref + '|topup|53', day, 'point');
  add.run('fix', actor, 'adjust', 2, 'rejudge|' + ref, day, 'point');
  add.run('other', actor, 'adjust', 4, 'plus|' + ref, day, 'point');
  const credited = await read();
  ok('I12e 基本點含合併帳號前的籌碼換算、補差額、重判，通行證加成另計', credited.trips[0].basePoints === 55, JSON.stringify(credited.trips[0]));
  ok('I12f 撞號、待判、已入帳與缺少定位範圍的舊資料不推測原因',
    [...b.trips, ...done.trips, ...credited.trips].every(x => x.pointReason === null));
}
{
  const actor = 'device-zero-points', day = '2026-07-28';
  const { db, DELAY_DB } = openTestDb();
  let i = 0;
  const put = (no, start, end, m, { v = 'ok', ln = '山線', sim = false, sys = 'tra_sched' } = {}) =>
    db.prepare('INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client,kept_d0,kept_d1)' +
      " VALUES (?,?,?,?,?,0,?,?,'[]',?,?,?,?,?)")
      .run('z' + ++i, actor, sys, ln, no, day, JSON.stringify([{ t: start, d: 0 }, { t: end, d: m }]), i, v,
        JSON.stringify({ simulator: sim }), v === 'ok' ? 0 : null, v === 'ok' ? m : null);
  put('1', 86200, 250, 1800);  // 跨午夜 450 秒
  put('2', 200, 800, 999);
  put('3', 200, 900, 3000, { v: 'unusable' });
  put('4', 100, 400, 1800);
  put('4', 500, 850, 2000, { ln: '海線', v: 'unusable' });
  put('5', 100, 400, 1800, { sim: true });
  put('6', 100, 400, 1800);
  put('6', 410, 420, 50, { v: 'suspect' });
  put('7', 100, 450, 500);
  put('7', 450, 700, 500, { ln: '海線' });
  put('8', 100, 150, 50);
  put('8', 100, 150, 50, { sys: 'thsr_sched' });
  const read = async () => body(await _bounty.bountyMe(req('/api/bounty-me?actor=' + actor), ENV(DELAY_DB)));
  const b = await read(), reason = no => b.trips.find(t => t.trainNo === no).pointReason;
  ok('I13a 跨午夜的整趟 450 秒為時間不足，滿 600 秒但只移動 999 m 為里程不足，沒有採用則另列',
    reason('1') === 'too_short' && reason('2') === 'too_little_movement' && reason('3') === 'no_adopted', JSON.stringify(b.trips));
  ok('I13b 時間含不採用的線、里程按採用路線加總，模擬器、混有可疑批次或跨系統撞號不誤判',
    b.trips.filter(t => Number(t.trainNo) >= 4).every(t => t.pointReason === null));
  put('9', 100, 400, 1800);
  for (let j = 0; j < 59; j++) put('A' + j, 100, 400, 1800);
  put('9', 100, 400, 1800, { sys: 'thsr_sched' });
  const collision = (await read()).trips;
  ok('I13c 同日同號另一系統在 60 趟之外，仍然無法把帳本點數歸屬某一趟',
    collision.length === 60 && collision[0].trainNo === '9' && collision[0].basePoints === null && collision[0].pointReason === null);
}

// 🔴 actor 字面值已從 brief 原文的 'dev-x'（5 碼）訂正為 'device-x'（8 碼）：與 Task 3／Task 4
// 同一類、第三次獨立踩到的矛盾——isActorId 的長度下限是 {8,64}，brief 原文的短助記字串短於
// 下限。已實測 RED 證據（訂正前）：I1 回 400 bad_actor（不是 200），I2 因此崩潰——
// `TypeError: Cannot read properties of undefined (reading 'filter')`（b.trips 不存在，因為
// bountyMe 在 isActorId 這關就短路回傳 {error:'bad_actor'}）。修法比照 Task 3/4：只動字面值
// 長度，不動任何斷言邏輯或 isActorId 本身。I8 的 '../x' 維持不變——那是測字元集合不合法，
// 不論長度門檻在哪都預期 400。
{
  const { bountyMe } = _bounty;
  const { DELAY_DB } = openTestDb(`
    INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-x',NULL,42,NULL,1700000000000);
    INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,verdict_at,quality_code,reject_code) VALUES
     ('m1','device-x','tra_sched','南迴線','312',0,'2026-07-28','[]','[{"key":"tra_sched|南迴線|A|B","cov":1},{"key":"tra_sched|南迴線|B|C","cov":1}]',1,'ok',2,NULL,NULL),
     ('m2','device-x','tra_sched','南迴線','313',0,'2026-07-27','[]','[{"key":"tra_sched|南迴線|C|D","cov":0.9}]',1,'unusable',2,'acc_blocked',NULL),
     ('m3','device-x','tra_sched','縱貫線北段','101',0,'2026-07-26','[]','[]',1,'suspect',2,NULL,'doppler_too_clean');`);

  const r = await bountyMe(req('/api/bounty-me?actor=device-x'), ENV(DELAY_DB));
  const b = await body(r);
  ok('I1 回 200 與點數', r.status === 200 && b.points === 42, JSON.stringify({ s: r.status, p: b.points }));
  // 護照那句「校正 12 段（其中 9 段已採用）」：分子分母是**段**不是**趟**
  ok('I2 corrected 數的是段：3 段校正（ok 2 + unusable 1）、2 段已採用',
    b.corrected && b.corrected.segs === 3 && b.corrected.adopted === 2, JSON.stringify(b.corrected));
  ok('I3 suspect 不計入付出（那一筆沒排除作弊，章本來就沒給）',
    b.trips.filter(t => t.verdict === 'suspect').length === 1 && b.corrected.segs === 3, JSON.stringify(b.corrected));
  const unusable = b.trips.find(t => t.id === 'tra_sched|2026-07-27|313');
  ok('I4 unusable 那筆帶得出「原因＋怎麼改善」的文案',
    unusable?.quality?.code === 'acc_blocked' && unusable.quality.title && unusable.quality.how,
    JSON.stringify(unusable));
  ok('I5 逐線統計（校正者印章是路線專屬的）',
    Array.isArray(b.lines) && b.lines.some(l => l.lnId === '南迴線' && l.segs === 3), JSON.stringify(b.lines));

  // 🔴 I6 正向掃整包回應的所有字串，不是抽查特定欄位（規格 §11）
  {
    const raw = JSON.stringify(b);
    const leaked = ['doppler_too_clean', 'impossible_physics', 'delay_mismatch', 'future_date', 'stale_date']
      .filter(code => raw.includes(code));
    ok('I6 整包回應不含任何 reject_code 的值', leaked.length === 0, leaked.join(','));
    ok('I7 也不含 reject_code 這個欄位名（免得日後有人手滑把整列 SELECT * 丟出去）',
      !raw.includes('reject'), raw.slice(0, 120));
  }
  ok('I8 髒 actor 回 400', (await bountyMe(req('/api/bounty-me?actor=../x'), ENV(DELAY_DB))).status === 400);

  // I9 掃描器自檢（比照 Task 4 的 C8b，驗收條件 4 硬要求）：I6/I7 用的是「整包 JSON.stringify
  // 後字串搜尋」這個機制本身——不是一個獨立函式，所以自檢直接對「刻意構造的洩漏樣本」跑同一套
  // 掃法，證明零命中不是因為掃描器是瞎的。兩種藏法都要驗：(a) 特徵值被塞進深層巢狀欄位或跟其他
  // 文字拼接（I6 那種「掃值」的自檢）；(b) 藏著 reject 這個字樣本身，包含被塞進一個看起來無害的
  // 欄位名或訊息字串（I7 那種「掃欄位名／字樣」的自檢）。
  {
    const leakyValue = { ok: true, nested: { deeper: [{ note: 'debug hint: doppler_too_clean happened here' }] } };
    const rawLeakyValue = JSON.stringify(leakyValue);
    const leakedValue = ['doppler_too_clean', 'impossible_physics', 'delay_mismatch', 'future_date', 'stale_date']
      .filter(code => rawLeakyValue.includes(code));
    ok('I9a 自檢（對應 I6）：刻意藏進巢狀欄位＋拼接文字裡的 reject_code 特徵值，同一套掃法真的抓得到',
      leakedValue.length === 1 && leakedValue[0] === 'doppler_too_clean', JSON.stringify(leakedValue));

    const leakyKey = { ok: true, debugInfo: { rejectCodeHint: 'x' } };
    const rawLeakyKey = JSON.stringify(leakyKey);
    ok('I9b 自檢（對應 I7）：刻意藏進看似無害的巢狀欄位名（rejectCodeHint）裡的 "reject" 字樣，同一套掃法真的抓得到',
      rawLeakyKey.includes('reject'), rawLeakyKey);

    // 反向對照：確認這套掃法對「真的乾淨」的樣本不會誤報（不是掃太寬、隨便什麼都算命中）
    const cleanSample = JSON.stringify({ ok: true, quality: { code: 'acc_blocked', title: '訊號被遮蔽了' } });
    const cleanLeaked = ['doppler_too_clean', 'impossible_physics', 'delay_mismatch', 'future_date', 'stale_date']
      .filter(code => cleanSample.includes(code));
    ok('I9c 反向對照：不含任何 reject_code 特徵值／reject 字樣的乾淨樣本，掃描結果真的是零命中（不是誤報帶來的假陽性）',
      cleanLeaked.length === 0 && !cleanSample.includes('reject'), cleanSample);
  }
}

// ── I 組（續）：只錄停站卡的人也有記錄可以顯示（dwellStops）──────────────────────────────────────────
// 停站（dwell）不是路段：corrected.segs 與 lines 的段數照舊只數路段（I2、I5 守著）。dwellStops 是另外一個數字，
// 只給「段數是 0、但錄過停站」的人用。規則比照路段：suspect 整筆不算；ok 與 unusable 都算；還沒判定（pending）的沒有覆蓋段，不算。
// 判準的期望值都是這裡手算寫死的（不呼叫實作）；樣本的 segs 欄位是判定 cron 寫進去的覆蓋段形狀。
{
  const { bountyMe } = _bounty;
  const DW = (stn, slot = 'peak') => ({ key: `tra_sched|南迴線|${stn}|${stn}`, kind: 'dwell', slot, dir: 0, cov: 1 });
  const TK = (a, b) => ({ key: `tra_sched|南迴線|${a}|${b}`, kind: 'track', slot: '', dir: 0, cov: 1 });
  const rowSql = (id, verdict, segs, quality = null, day = '2026-07-28') =>
    `('${id}','device-dw','tra_sched','南迴線','31${id.length}',0,'${day}','[]',${segs === null ? 'NULL' : `'${JSON.stringify(segs)}'`},1,'${verdict}',${verdict === 'pending' ? 'NULL' : '2'},${quality ? `'${quality}'` : 'NULL'},NULL)`;
  const mk = rows => openTestDb(`
    INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-dw',NULL,7,NULL,1700000000000);
    INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,verdict_at,quality_code,reject_code) VALUES
    ${rows.map(r => rowSql(...r)).join(',\n')};`);
  const ask = async rows => { const r = await bountyMe(req('/api/bounty-me?actor=device-dw'), ENV(mk(rows).DELAY_DB)); return { status: r.status, b: await body(r) }; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // 停站各一筆：資料能用（ok）、資料不能用（unusable）各自單獨成立
  const dOk = await ask([['d1', 'ok', [DW('大武')]]]);
  ok('I10a 只有一筆 ok 的停站：dwellStops＝1、corrected.segs＝0、adopted＝0；那一線在 lines 裡（段數 0）',
    dOk.status === 200 && dOk.b.dwellStops === 1 && same(dOk.b.corrected, { segs: 0, adopted: 0 }) && same(dOk.b.lines, [{ sys: 'tra_sched', lnId: '南迴線', segs: 0, adopted: 0 }]), JSON.stringify(dOk.b));
  const dBad = await ask([['d2', 'unusable', [DW('臺東', 'off')], 'acc_blocked']]);
  ok('I10b 只有一筆 unusable 的停站（資料不能用）：dwellStops 照樣是 1、corrected.segs＝0；那一筆的原因與怎麼改善帶得出來（護照要靠它說明）',
    dBad.status === 200 && dBad.b.dwellStops === 1 && same(dBad.b.corrected, { segs: 0, adopted: 0 }) &&
      dBad.b.trips.length === 1 && !!dBad.b.trips[0].quality && !!dBad.b.trips[0].quality.title && !!dBad.b.trips[0].quality.how, JSON.stringify(dBad.b));

  // 五筆混在一起：suspect 不算、還沒判定的不算、同一站不同時段只算一次
  const five = await ask([
    ['d1', 'ok', [DW('大武')]],
    ['d22', 'unusable', [DW('臺東', 'off')], 'acc_blocked'],
    ['d333', 'suspect', [DW('七堵')]],
    ['d4444', 'pending', null],
    ['d55555', 'ok', [DW('大武', 'off')]],
  ]);
  ok('I10c 五筆（ok、unusable、suspect、pending、同一站另一時段的 ok）：dwellStops＝2（大武、臺東）——suspect 的七堵不算、pending 沒有覆蓋段不算、大武只算一次',
    five.status === 200 && five.b.dwellStops === 2, JSON.stringify(five.b));
  ok('I10d 同一組五筆：corrected＝{segs 0、adopted 0}（停站不進路段數）、lines 只有南迴線一條（suspect 那筆的線不出現）',
    same(five.b.corrected, { segs: 0, adopted: 0 }) && same(five.b.lines, [{ sys: 'tra_sched', lnId: '南迴線', segs: 0, adopted: 0 }]) && five.b.trips.length === 5, JSON.stringify(five.b));
  const susOnly = await ask([['s1', 'suspect', [DW('七堵')]]]);
  ok('I10e 只有被判 suspect 的停站：dwellStops＝0（對照 I10a：同樣的覆蓋段，差別只在判定）', susOnly.status === 200 && susOnly.b.dwellStops === 0 && susOnly.b.lines.length === 0, JSON.stringify(susOnly.b));

  // 路段與停站都有：路段的數字（corrected、lines、firsts）與「同一組樣本拿掉停站」完全相同；多出來的只有 dwellStops
  const track = [
    ['m1', 'ok', [TK('A', 'B'), TK('B', 'C'), DW('大武')]],
    ['m22', 'unusable', [TK('C', 'D'), DW('臺東')], 'acc_blocked'],
    ['m333', 'suspect', [TK('E', 'F'), DW('七堵')]],
  ];
  const mixed = await ask(track);
  const trackOnly = await ask(track.map(([id, v, segs, q]) => [id, v, segs.filter(c => c.kind === 'track'), q]));
  const num = r => ({ corrected: r.b.corrected, lines: r.b.lines, firsts: r.b.firsts });
  ok('I11a 路段與停站都有：corrected＝{segs 3、adopted 2}、lines＝南迴線 3 段／採用 2 段；跟「同一組樣本拿掉停站」逐欄相同（停站不改路段的任何數字）',
    same(num(mixed), num(trackOnly)) && same(mixed.b.corrected, { segs: 3, adopted: 2 }) && same(mixed.b.lines, [{ sys: 'tra_sched', lnId: '南迴線', segs: 3, adopted: 2 }]), JSON.stringify({ mixed: num(mixed), trackOnly: num(trackOnly) }));
  ok('I11b 同一組：dwellStops＝2（大武、臺東；suspect 的七堵不算）；拿掉停站那一組是 0',
    mixed.b.dwellStops === 2 && trackOnly.b.dwellStops === 0, JSON.stringify({ mixed: mixed.b.dwellStops, trackOnly: trackOnly.b.dwellStops }));
  const keysOf = r => Object.keys(r.b).sort().join();
  ok('I11c 回應的欄位：只多了 dwellStops、lateBonus（誤點車加成紀錄，2026-12-10，契約第 10 節）與 patrol（巡軌島民稱號，2026-12-24），其餘欄位的名字不變（原生 App 也讀這支）',
    keysOf(mixed) === ['actor', 'corrected', 'dwellStops', 'firsts', 'lateBonus', 'lines', 'patrol', 'points', 'trips'].join() && same(Object.keys(mixed.b.corrected), ['segs', 'adopted']), keysOf(mixed));
  // 沒有任何覆蓋段的人（空陣列、還沒判定）：dwellStops 是 0，而且是數字
  const none = await ask([['n1', 'ok', []], ['n22', 'pending', null]]);
  ok('I11d 沒有任何覆蓋段（空陣列的 ok、還沒判定的）：dwellStops 是數字 0、corrected＝{0,0}', none.status === 200 && none.b.dwellStops === 0 && same(none.b.corrected, { segs: 0, adopted: 0 }), JSON.stringify(none.b));
  // 整包回應仍然沒有拒絕原因（I6、I7 的掃法，套在新欄位出現的回應上）
  {
    const raw = JSON.stringify(mixed.b) + JSON.stringify(five.b);
    ok('I11e 有 dwellStops 的回應：同樣不含任何 reject_code 的值或 reject 字樣', !['doppler_too_clean', 'impossible_physics', 'delay_mismatch', 'future_date', 'stale_date'].some(c => raw.includes(c)) && !raw.includes('reject'), raw.slice(0, 120));
  }
}

// ── IR 組：GET /api/bounty-me?rides=1（App 護照的搭乘紀錄）──────────────────────────────────────────
// 樣本用真的里程表與真的班表：台鐵 141（竹南→臺中，山線里程遞增）、反向與跨線、高鐵，各一趟。期望值手寫，不呼叫實作。
{
  const { bountyMe } = _bounty;
  const units = JSON.parse(readFileSync(new URL('../data/bounty_units.json', import.meta.url), 'utf8'));
  const W = JSON.parse(readFileSync(new URL('../data/tra_widget_schedule.json', import.meta.url), 'utf8'));
  const at = (ln, name) => Math.round(units.lines[ln].stations.find(s => s.name === name).d * 1000);
  const pts = (d0, t0, d1, t1) => JSON.stringify([[d0, t0], [(d0 + d1) / 2, (t0 + t1) / 2], [d1, t1]].map(([d, t]) => ({ d: Math.round(d), t: Math.round(t), v: 20, acc: 8 })));
  // 上面共用的 ASSETS 替身對班表檔也回規則檔；這一組要讀真的班表，照網址給檔。
  const FILES = { fetch: async r => new Response(readFileSync(new URL('..' + new URL(r.url).pathname, import.meta.url), 'utf8')) };
  let n = 0;
  const row = (no, ln, payload, { sys = 'tra_sched', day = '2026-12-01', verdict = 'ok', q = null } = {}) =>
    `('r${n++}','device-ride','${sys}','${ln}','${no}',0,'${day}','${payload}','[]',1,'${verdict}',2,${q ? `'${q}'` : 'NULL'},NULL)`;
  const ask = async (rows, qs = '&rides=1') => body(await bountyMe(req('/api/bounty-me?actor=device-ride' + qs), ENV(openTestDb(`
    INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-ride',NULL,7,NULL,1700000000000);
    INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,verdict_at,quality_code,reject_code) VALUES
    ${rows.join(',\n')};`).DELAY_DB, { ASSETS: FILES })));
  const S = '山線', N = '縱貫線北段', zn = at('tra_sched|' + S, '竹南'), tc = at('tra_sched|' + S, '臺中');
  const line = r => r && `${r.trainNo} ${r.from}→${r.to}`;
  const tr141 = W.trains.find(t => t[0] === '141');
  ok('IR0 [前提] 141 次在班表檔裡，竹南、臺中都停', !!tr141 && ['竹南', '臺中'].every(x => tr141[2].some(s => s[3] !== 0 && W.stations[s[0]][0] === x)), tr141 && tr141[1]);

  const b0 = await ask([row('141', S, pts(zn, 68220, tc, 71400))], '');
  ok('IR1 沒帶 rides=1：回應沒有 rides（舊 App 與網頁不多讀一次）', !('rides' in b0), Object.keys(b0).join());

  // 同一趟三批、第二批還沒判定、第三批資料不能用：合成一趟。
  const mid = (zn + tc) / 2;
  const b1 = await ask([row('141', S, pts(zn - 0, 68220, zn + 9000, 68820)), row('141', S, pts(zn + 9000, 68880, mid, 69900), { verdict: 'pending' }),
    row('141', S, pts(mid, 69960, tc + 200, 71400), { verdict: 'unusable', q: 'too_short' })]);
  const r1 = b1.rides && b1.rides[0];
  ok('IR2 三批合成一趟：141 次 竹南→臺中', b1.rides.length === 1 && line(r1) === '141 竹南→臺中' && r1.id === 'tra_sched|141|2026-12-01', JSON.stringify(b1.rides));
  ok('IR2b 車種、公里（站到站 67.9）、開始時刻（12/1 18:57 台北）', r1.kind === tr141[1] && r1.km === 67.9 && r1.at === Date.parse('2026-12-01T18:57:00+08:00'), JSON.stringify(r1));

  // 兩站中間才開錄、中間就停錄：上車站是剛過的停靠站，下車站是前面的下一個停靠站（不是沿途沒停的小站）。
  const stopsOn = tr141[2].filter(s => s[3] !== 0).map(s => W.stations[s[0]][0]).filter(x => units.lines['tra_sched|' + S].stations.some(s => s.name === x));
  const [A, B, C] = stopsOn.slice(0, 3), m = x => at('tra_sched|' + S, x);
  const b2 = await ask([row('141', S, pts(m(A) + 3000, 69000, m(C) - 3000, 70000))]);
  ok(`IR3 站間開錄、站間停錄：${A}→${C}（${B} 在中間）`, line(b2.rides[0]) === `141 ${A}→${C}`, JSON.stringify(b2.rides));

  // 反向（里程遞減）與跨線：往北的同線道車次，從山線的一站開到縱貫線北段。
  const north = W.trains.find(t => { const names = t[2].filter(s => s[3] !== 0).map(s => W.stations[s[0]][0]); const i = names.indexOf('苗栗'), j = names.indexOf('新竹'); return i >= 0 && j > i && names.includes('竹南') && t[1] === '自強'; });
  ok('IR4 [前提] 找得到苗栗、竹南、新竹都停的北上自強', !!north, north && north[0]);
  const b3 = await ask([row(north[0], S, pts(m('苗栗') + 100, 30000, 50, 30800)), row(north[0], N, pts(at('tra_sched|' + N, '竹南') - 20, 30860, at('tra_sched|' + N, '新竹') + 120, 31700))]);
  const km = Math.round((m('苗栗') + at('tra_sched|' + N, '竹南') - at('tra_sched|' + N, '新竹')) / 100) / 10;
  ok('IR4b 里程遞減、跨兩條線合成一趟：苗栗→新竹', b3.rides.length === 1 && line(b3.rides[0]) === `${north[0]} 苗栗→新竹` && Math.abs(b3.rides[0].km - km) <= 0.2, JSON.stringify(b3.rides) + ' km≈' + km);

  const T = 'thsr_sched|THSR', b4 = await ask([row('0108', 'THSR', pts(at(T, '台中') - 10, 31140, at(T, '台北') + 30, 34140), { sys: 'thsr_sched' })]);
  ok('IR5 高鐵：0108 台中→台北（站名照高鐵寫法）', line(b4.rides[0]) === '0108 台中→台北' && b4.rides[0].kind === '高鐵', JSON.stringify(b4.rides));

  // 跨午夜：23:50 到 00:20，秒數會變小。
  const b5 = await ask([row('141', S, pts(zn, 85800, zn + 9000, 86390)), row('141', S, pts(zn + 9000, 10, tc, 1800))]);
  ok('IR6 跨午夜照時間先後接：竹南→臺中', b5.rides.length === 1 && line(b5.rides[0]) === '141 竹南→臺中' && b5.rides[0].at === Date.parse('2026-12-01T23:50:00+08:00'), JSON.stringify(b5.rides));

  const b6 = await ask([row('141', S, pts(zn - 20, 68000, zn + 30, 68200)), row('141', S, pts(zn, 68220, tc, 71400), { day: '2026-12-02', verdict: 'suspect' }),
    row('141', S, pts(zn, 68220, tc, 71400), { day: '2026-12-03', verdict: 'unusable', q: 'unknown_train' }), row('141', S, '[]', { day: '2026-12-04' })]);
  ok('IR7 只在月台錄停站、被判可疑、認不出是哪班車、空批次：都不列', Array.isArray(b6.rides) && b6.rides.length === 0, JSON.stringify(b6.rides));

  const b7 = await ask([row('141', S, pts(zn, 68220, tc, 71400), { day: '2026-11-03' }), row('9998', S, pts(m('豐原') + 10, 40000, zn + 10, 43000), { day: '2026-12-05' })]);
  ok('IR8 新到舊；班表查不到的車次照沿線車站認（豐原→竹南、車種留白）', b7.rides.map(line).join() === '9998 豐原→竹南,141 竹南→臺中' && b7.rides[0].kind === '', JSON.stringify(b7.rides));
}

// ── J 組：POST /api/bounty-merge ──────────────────────────────────────────
{
  const { bountyMerge } = _bounty;
  // Firebase 替身：lookup 回一個固定 uid。🔴 驗收條件 5：全程零真實網路——worker.js 沒有任何
  // import，所有 fetch(...) 呼叫點都是解析到 globalThis.fetch 的裸識別字（比照
  // scripts/verify_rate_limit.mjs 已驗證過的同一套技巧），這裡額外記錄每次呼叫的網址與次數，
  // 不只是覆寫掉而已——次數與網址都要能斷言，零命中或命中到非預期網址都要能被抓到。
  const realFetch = globalThis.fetch;
  const fetchCalls = [];
  globalThis.fetch = async (url) => {
    fetchCalls.push(String(url));
    return new Response(JSON.stringify({ users: [{ localId: 'uid-777' }] }), { status: 200 });
  };
  const post = (b, tok) => req('/api/bounty-merge', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...(tok ? { Authorization: 'Bearer ' + tok } : {}) },
    body: JSON.stringify(b),
  });
  const FB = { FIREBASE_WEB_API_KEY: 'k', AUTH_LIMITER: limiter(false) };

  const { db, DELAY_DB } = openTestDb(`
    INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('dev-mine',NULL,30,NULL,1);
    INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('uid-777','uid-777',5,NULL,1);`);

  ok('J1 沒帶 token 回 401', (await bountyMerge(post({ actor: 'dev-mine' }), ENV(DELAY_DB, FB))).status === 401);
  ok('J1b 沒帶 token 時 firebaseUid 完全沒被呼叫（isActorId 通過但 auth 沒有 Bearer，短路在打 Firebase 之前）',
    fetchCalls.length === 0, JSON.stringify(fetchCalls));
  ok('J2 髒 actor 回 400', (await bountyMerge(post({ actor: '../x' }, 'tok'), ENV(DELAY_DB, FB))).status === 400);
  ok('J2b 髒 actor 短路在 isActorId，同樣沒有打到 Firebase（即使帶了 token）',
    fetchCalls.length === 0, JSON.stringify(fetchCalls));

  const r3 = await bountyMerge(post({ actor: 'dev-mine' }, 'tok'), ENV(DELAY_DB, FB));
  const b3 = await body(r3);
  const uidRow = () => db.prepare("SELECT * FROM bounty_points WHERE actor='uid-777'").get();
  const devRow = () => db.prepare("SELECT * FROM bounty_points WHERE actor='dev-mine'").get();
  ok('J3 合併後 uid 拿到 35 點（5+30，測試自己加）',
    r3.status === 200 && b3.points === 35 && uidRow().points === 35, JSON.stringify({ s: r3.status, b3, u: uidRow() }));
  ok('J4 來源列歸零並標上 merged_into',
    devRow().points === 0 && devRow().merged_into === 'uid-777', JSON.stringify(devRow()));

  const r5 = await bountyMerge(post({ actor: 'dev-mine' }, 'tok'), ENV(DELAY_DB, FB));
  const b5 = await body(r5);
  ok('J5 重複合併不重複計點（冪等）', r5.status === 200 && uidRow().points === 35 && b5.merged === false,
    JSON.stringify({ u: uidRow(), b5 }));

  ok('J6 沒有點數的裝置也能合併（第一次登入的正常情況）',
    (await bountyMerge(post({ actor: 'dev-fresh' }, 'tok'), ENV(DELAY_DB, FB))).status === 200);
  ok('J7 合併後 resolveActor 會把該 token 的寫入轉向 uid',
    (await _bounty.resolveActor(ENV(DELAY_DB, FB), 'dev-mine')) === 'uid-777');

  // J8（我方補寫，對應驗收條件 4「router entry 真的接上」）：brief 給的 J1–J7 全部透過
  // _bounty.bountyMerge() 直接呼叫，從未走過 worker.fetch() 的路由分派，測不到 router 那行
  // else-if 有沒有真的接上（比照 Task 4 的 C0／Task 7 的 I9 慣例，補一個獨立案例）。這裡故意
  // 送一個必然在 bountyMerge() 內部驗證第一關（isActorId）就失敗的 body（actor 空字串），
  // env 刻意不給 ASSETS：若 router 那行沒接上，會落到 `else res = await env.ASSETS.fetch(request)`
  // ——對 undefined 呼叫 .fetch 會直接拋例外讓整支測試崩潰，不會拿到一個乾淨的 400 JSON。
  // 「沒有拋例外、且錯誤碼精確等於 bad_actor（不是隨便一個 4xx，例如 404 或 405）」兩者合起來
  // 才是真正命中 bountyMerge() 的證據。
  {
    const r = await worker.fetch(req('/api/bounty-merge', {
      method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' },
      body: JSON.stringify({ actor: '' }),
    }), {});
    const b = await body(r);
    ok('J8 router entry 真的接上：完整 worker.fetch() 路由分派命中 bountyMerge()，不是掉到 404 或資產層 fallback',
      r.status === 400 && b.error === 'bad_actor', JSON.stringify({ status: r.status, body: b }));
  }

  // J9（我方補寫，對應驗收條件 3「冪等性要用連續呼叫兩次的實測證明」硬要求的完整範圍）：
  // brief 給的 J3–J5 只驗證了 bounty_points 的點數冪等；驗收條件 3 明文還要求
  // 「bounty_samples 筆數、bounty_claims 筆數在第二次呼叫前後完全相同」——這兩張表 J1–J7 完全
  // 沒碰。用獨立種子資料（新開一個 DELAY_DB，不與 J1–J7 共用，避免互相污染）直接驗證：
  // 種子先塞兩筆 bounty_samples／一筆 bounty_claims（actor='dev-mine2'），呼叫兩次
  // bountyMerge，比較兩次呼叫「後」的快照（點數總和／樣本列數／認領列數）是否完全相同。
  {
    const { db: db9, DELAY_DB: DB9 } = openTestDb(`
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('dev-mine2',NULL,10,NULL,1);
      INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict) VALUES
        ('js1','dev-mine2','tra_sched','南迴線','312',0,'2026-07-28','[]',1,'pending'),
        ('js2','dev-mine2','tra_sched','南迴線','313',0,'2026-07-27','[]',1,'pending');
      INSERT INTO bounty_claims (id,actor,seg_key,train_kind,dir,kind,slot,points_locked,claimed_at,expires_at,status) VALUES
        ('jc1|0','dev-mine2','tra_sched|南迴線|大武|太麻里','自強',0,'track','',3,1,1799999999999,'open');`);
    const snapshot = () => ({
      pointsSum: db9.prepare('SELECT COALESCE(SUM(points),0) s FROM bounty_points').get().s,
      samples: db9.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c,
      claims: db9.prepare('SELECT COUNT(*) c FROM bounty_claims').get().c,
    });

    const r1 = await bountyMerge(post({ actor: 'dev-mine2' }, 'tok'), ENV(DB9, FB));
    const b1 = await body(r1);
    const snap1 = snapshot();
    ok('J9a 第一次呼叫成功搬動 bounty_samples／bounty_claims 的 actor（前提：搬動真的發生了，不是原本就沒東西可搬）',
      r1.status === 200 && b1.merged === true &&
      db9.prepare("SELECT COUNT(*) c FROM bounty_samples WHERE actor='uid-777'").get().c === 2 &&
      db9.prepare("SELECT COUNT(*) c FROM bounty_claims WHERE actor='uid-777'").get().c === 1,
      JSON.stringify({ b1, snap1 }));

    const r2 = await bountyMerge(post({ actor: 'dev-mine2' }, 'tok'), ENV(DB9, FB));
    const b2 = await body(r2);
    const snap2 = snapshot();
    ok('J9b 連續呼叫第二次：狀態 200、merged=false，且點數總和／bounty_samples 筆數／bounty_claims 筆數三者與第一次呼叫後完全相同（驗收條件 3 硬要求）',
      r2.status === 200 && b2.merged === false &&
      snap2.pointsSum === snap1.pointsSum && snap2.samples === snap1.samples && snap2.claims === snap1.claims,
      JSON.stringify({ snap1, snap2, b2 }));
  }

  // J10（驗收條件 5：全程零真實網路的最終斷言）：整個 J 區塊結束前，累計的 fetchCalls 應該
  // 恰好等於「有帶 token 且 actor 通過 isActorId」的呼叫次數（J3/J5/J6/J9a/J9b 共 5 次；
  // J1/J2/J8 因短路不打 Firebase，已各自在上方即時斷言為 0），且每一次都命中預期的
  // identitytoolkit 端點——不是 0（證明 mock 真的被跑到，不是死程式碼）、也沒有命中任何其他
  // 網址（證明沒有意外打到真實端點或其他上游）。這支腳本從頭到尾只有這裡改寫過
  // globalThis.fetch，離開這個區塊前才復原，架構上 realFetch 在此之前不可能被任何程式碼路徑
  // 呼叫到——這裡的斷言是「反面驗證」：如果真的不慎打到真網路，網址不會是 identitytoolkit
  // 假網址返回的固定字串，命中數與網址其中一項就會不符而崩潰測試。
  ok('J10 全程零真實網路：5 次 Firebase 查 uid 呼叫全部命中假的 globalThis.fetch（identitytoolkit 端點），次數精確吻合「有 token 且 actor 合法」的呼叫次數',
    fetchCalls.length === 5 && fetchCalls.every(u => u.includes('identitytoolkit.googleapis.com')),
    JSON.stringify(fetchCalls));

  globalThis.fetch = realFetch;
  ok('J11 離開區塊後 globalThis.fetch 已還原成真正的 fetch（後續測試／腳本收尾不會繼續被假掉）',
    globalThis.fetch === realFetch, String(globalThis.fetch === realFetch));
}

// ── L 組：2026-07-29 Codex 稽核三項高風險修復的迴歸 ────────────────────────
// 每一條的寫法都先回答「哪一筆輸入能讓它變紅」——答不出來的判準等於沒有判準（見既有 C5b 的教訓）。
{
  const { bountySubmit, bountyClaim, bountyMerge, bountyPurgeUid } = _bounty;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ users: [{ localId: 'uid-777' }] }), { status: 200 });
  const FB = { FIREBASE_WEB_API_KEY: 'k', AUTH_LIMITER: limiter(false), DELETE_LIMITER: limiter(false) };
  const postTo = (path, b, hdr = {}) => req(path, {
    method: 'POST', headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...hdr },
    body: JSON.stringify(b),
  });
  const OK = {
    actor: 'device-L', sys: 'tra_sched', lnId: '南迴線', trainNo: '312', dir: 0, tripDate: '2026-07-28',
    client: APP_CLIENT,
    samples: [{ d: 1000, t: 30000, v: 25, acc: 8 }],
  };

  // L1 併發合併不重複計點（高風險 1）。舊版是「讀點數 → 標記來源 → 把讀到的值加進 uid」三個獨立
  // round-trip，兩個交錯的請求會雙雙讀到 30 再各加一次＝65。這裡不 await 第一個就發第二個，讓它們
  // 真的在 await 點交錯（d1_local 的 batch 佇列模擬真 SQLite 的單寫者排隊）。
  // 能讓它變紅的輸入就是這一筆：把實作改回「先 SELECT 再算 carry」，總分立刻變 65。
  {
    const { db, DELAY_DB } = openTestDb(`
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-race',NULL,30,NULL,1);
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('uid-777','uid-777',5,NULL,1);`);
    const both = await Promise.all([
      bountyMerge(postTo('/api/bounty-merge', { actor: 'device-race' }, { Authorization: 'Bearer t' }), ENV(DELAY_DB, FB)),
      bountyMerge(postTo('/api/bounty-merge', { actor: 'device-race' }, { Authorization: 'Bearer t' }), ENV(DELAY_DB, FB)),
    ]);
    const uidPts = db.prepare("SELECT points FROM bounty_points WHERE actor='uid-777'").get().points;
    const src = db.prepare("SELECT points, merged_into FROM bounty_points WHERE actor='device-race'").get();
    const bodies = await Promise.all(both.map(body));
    ok('L1 兩個併發合併：uid 只拿到 35 點（5+30），不是 65——來源值在交易內讀，重複計點的窗被關掉',
      uidPts === 35 && src.points === 0 && src.merged_into === 'uid-777',
      JSON.stringify({ uidPts, src, statuses: both.map(r => r.status) }));
    ok('L1b 而且只有其中一個回報 merged=true（另一個看到的是已標記的來源列）',
      bodies.filter(b => b.merged === true).length === 1, JSON.stringify(bodies));
  }

  // L1c 結構性判準（與 L1 不同源）：合併期間所有寫入都必須走同一個 batch()。舊版是 4 個獨立
  // .run()、零個 batch()，所以這條精確的計數對舊版是紅的。
  {
    const { DELAY_DB } = openTestDb(
      `INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-cnt',NULL,7,NULL,1);`);
    // inBatch 旗標是必要的：batch() 內部本來就是逐句 run()，不分辨的話那 5 句會被算成獨立寫入
    // （第一版就是這樣量出 standaloneWrites=5 的假紅燈）。同一時間只有一次合併在跑，旗標夠用。
    let batches = 0, standaloneWrites = 0, inBatch = false;
    const spy = {
      prepare: sql => {
        const s = DELAY_DB.prepare(sql);
        const isWrite = /^\s*(INSERT|UPDATE|DELETE)/i.test(sql);
        return { bind: (...p) => { const b = s.bind(...p); return {
          all: () => b.all(), first: c => b.first(c),
          run: () => { if (isWrite && !inBatch) standaloneWrites++; return b.run(); },
        }; } };
      },
      batch: st => { batches++; inBatch = true; return DELAY_DB.batch(st).finally(() => { inBatch = false; }); },
    };
    await bountyMerge(postTo('/api/bounty-merge', { actor: 'device-cnt' }, { Authorization: 'Bearer t' }), ENV(spy, FB));
    ok('L1c 合併的寫入全部在單一 batch()（1 個 batch、0 個獨立寫入語句）——交易邊界是結構保證，不是註解',
      batches === 1 && standaloneWrites === 0, JSON.stringify({ batches, standaloneWrites }));
  }

  // L2 路線白名單（高風險 2 的一部分）：形狀合法但不存在於 data/bounty_units.json 的線一律不收。
  // 正對照是 C4／C5b（真線收得下），這裡是負對照。
  {
    const { db, DELAY_DB } = openTestDb();
    const before = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    const r = await bountySubmit(postTo('/api/bounty-submit', { ...OK, sys: 'metro_tpe', lnId: '文湖線' }), ENV(DELAY_DB));
    const b = await body(r);
    const after = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('L2 形狀合法但不存在的線 → 400 unknown_line 且零寫入（捷運不進懸賞，卻擋不掉就會變成永遠 pending 的垃圾列）',
      r.status === 400 && b.error === 'unknown_line' && after === before, JSON.stringify({ s: r.status, b }));
  }

  // L3 每人每日批次上限：擋在 INSERT 之前。上限 720，所以 719 → 收，720 → 429。
  // 兩個方向都驗，否則「一律 429」也會過。
  {
    const rows = Array.from({ length: 719 }, (_, i) =>
      `('q${i}','device-q','tra_sched','南迴線','312',0,'2026-07-28','[]',1,'pending')`).join(',');
    const { db, DELAY_DB } = openTestDb(
      `INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict) VALUES ${rows};`);
    const r719 = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-q' }), ENV(DELAY_DB));
    const n720 = db.prepare("SELECT COUNT(*) c FROM bounty_samples WHERE actor='device-q'").get().c;
    const r720 = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-q' }), ENV(DELAY_DB));
    const b720 = await body(r720);
    const after = db.prepare("SELECT COUNT(*) c FROM bounty_samples WHERE actor='device-q'").get().c;
    ok('L3 第 720 批仍收（額度未滿就不擋）', r719.status === 200 && n720 === 720, JSON.stringify({ s: r719.status, n720 }));
    ok('L3b 第 721 批 → 429 daily_quota 且零寫入（擋在 INSERT 之前，不是寫完才說不行）',
      r720.status === 429 && b720.error === 'daily_quota' && after === 720, JSON.stringify({ s: r720.status, b720, after }));
    // 同一天額度用完，換一天照樣收——證明上限押的是 (actor, trip_date) 不是 actor
    const rNext = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-q', tripDate: '2026-07-29' }), ENV(DELAY_DB));
    ok('L3c 換一天照樣收（上限押的是 actor+trip_date）', rNext.status === 200, String(rNext.status));
  }

  // L4 乘車日窗（讓 L3 的每日額度真的有界——否則換一個假日期就換到一份新額度）。
  // BOUNTY_NOW 釘在台北 2026-07-29，窗＝[2026-07-22, 2026-07-30]。四個邊界各驗一點。
  {
    const { db, DELAY_DB } = openTestDb();
    const cases = [
      ['2026-07-22', 200, '窗內最舊的一天'], ['2026-07-21', 400, '再舊一天'],
      ['2026-07-30', 200, '明天（跨日錄製）'], ['2026-07-31', 400, '後天＝偽造'],
      ['1999-01-01', 400, '遠古'], ['2099-01-01', 400, '遠未來'],
    ];
    let allRight = true; const detail = [];
    for (const [d, want, why] of cases) {
      const r = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-d', tripDate: d }), ENV(DELAY_DB));
      if (r.status !== want) allRight = false;
      detail.push(`${d}(${why})→${r.status} 期望${want}`);
    }
    const rows = db.prepare("SELECT COUNT(*) c FROM bounty_samples WHERE actor='device-d'").get().c;
    ok('L4 乘車日窗四個邊界都對，且被擋的都零寫入（收下 2 筆＝兩個 200）', allRight && rows === 2, detail.join('; '));
  }

  // L5 伺服器端寫入總閘：出事時不必改前端、不必等 App 送審就能停掉懸賞寫入。
  // 反向對照（沒設旗標時照常運作）就是上面整個 C 組，這裡只驗「設了就真的關」。
  {
    const { db, DELAY_DB } = openTestDb(SEED);
    const OFF = { BOUNTY_WRITES: 'off' };
    const rs = await bountySubmit(postTo('/api/bounty-submit', OK), ENV(DELAY_DB, OFF));
    const rc = await bountyClaim(postTo('/api/bounty-claim',
      { actor: 'device-L', cardId: 'tra_sched|南迴線|0|自強|track|' }), ENV(DELAY_DB, OFF));
    const bs = await body(rs), bc = await body(rc);
    const samples = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    const claims = db.prepare("SELECT COUNT(*) c FROM bounty_claims WHERE actor='device-L'").get().c;
    ok('L5 BOUNTY_WRITES=off → 上傳與認領都 503 bounty_paused 且零寫入',
      rs.status === 503 && bs.error === 'bounty_paused' && rc.status === 503 && bc.error === 'bounty_paused' &&
      samples === 0 && claims === 0, JSON.stringify({ rs: rs.status, rc: rc.status, samples, claims }));
  }

  // L6 限流器故障時，寫入端點 fail-closed（唯讀端點維持 fail-open，見 verify_rate_limit.mjs）。
  {
    const { db, DELAY_DB } = openTestDb(SEED);
    const boom = { limit: async () => { throw new Error('limiter down'); } };
    const r = await bountySubmit(postTo('/api/bounty-submit', OK), ENV(DELAY_DB, { BOUNTY_LIMITER: boom }));
    const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('L6 限流服務丟例外時上傳回 429 且零寫入（fail-closed：限流器掛掉不等於寫入無上限）',
      r.status === 429 && n === 0, JSON.stringify({ s: r.status, n }));
  }

  // L7 刪帳號真的清掉 D1 的校正旅程資料（高風險 3）。三種列各驗一次，尤其是「不該被刪的那一筆」
  // ——只驗「有刪到」的測試，換成 DELETE 全表也會過。
  {
    const { db, DELAY_DB } = openTestDb(`
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES
        ('uid-777','uid-777',40,NULL,1),          -- 本人
        ('dev-merged',NULL,0,'uid-777',1),        -- 曾併進本人的匿名 token
        ('dev-self',NULL,9,NULL,1),               -- 本機當下的 device actor（還沒併過）
        ('dev-other',NULL,3,'uid-999',1),         -- 併進「別人」的 token：一根寒毛都不能動
        ('uid-999','uid-999',50,NULL,1);
      INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict) VALUES
        ('s1','uid-777','tra_sched','南迴線','312',0,'2026-07-28','[]',1,'ok'),
        ('s2','dev-merged','tra_sched','南迴線','313',0,'2026-07-28','[]',1,'ok'),
        ('s3','dev-self','tra_sched','南迴線','314',0,'2026-07-28','[]',1,'ok'),
        ('s4','dev-other','tra_sched','南迴線','315',0,'2026-07-28','[]',1,'ok'),
        ('s5','uid-999','tra_sched','南迴線','316',0,'2026-07-28','[]',1,'ok');
      INSERT INTO bounty_claims (id,actor,seg_key,train_kind,dir,kind,slot,points_locked,claimed_at,expires_at,status) VALUES
        ('k1|0','uid-777','tra_sched|南迴線|大武|太麻里','自強',0,'track','',3,1,1799999999999,'open'),
        ('k2|0','dev-self','tra_sched|南迴線|大武|太麻里','自強',0,'track','',3,1,1799999999999,'open'),
        ('k3|0','dev-other','tra_sched|南迴線|大武|太麻里','自強',0,'track','',3,1,1799999999999,'open');`);
    const left = t => db.prepare(`SELECT actor FROM ${t} ORDER BY actor`).all().map(r => r.actor);
    const res = await worker.fetch(postTo('/api/account-delete',
      { actor: 'dev-self' }, { Authorization: 'Bearer t' }), ENV(DELAY_DB, FB));
    const b = await body(res);
    const s = left('bounty_samples'), c = left('bounty_claims'), p = left('bounty_points');
    ok('L7 刪帳號清掉本人＋已併入本人的 token＋本機 device actor 的三張表',
      res.status === 200 &&
      JSON.stringify(s) === JSON.stringify(['dev-other', 'uid-999']) &&
      JSON.stringify(c) === JSON.stringify(['dev-other']) &&
      JSON.stringify(p) === JSON.stringify(['dev-other', 'uid-999']),
      JSON.stringify({ status: res.status, b, s, c, p }));
    ok('L7b 併進「別人 uid」的 token 一列都沒被碰（不是 DELETE 全表也會過的那種測試）',
      s.includes('dev-other') && c.includes('dev-other') && p.includes('dev-other'), JSON.stringify({ s, c, p }));
    ok('L7c 回應如實回報刪了幾列（前端與稽核都看得到，不是靜默成功）',
      b.deleted && b.deleted.samples === 3 && b.deleted.claims === 2 && b.deleted.points === 3, JSON.stringify(b.deleted));
  }

  // L8 沒設 RevenueCat 的環境也要刪得掉校正資料——舊版在這種環境直接 503，等於資料永遠留著。
  {
    const { db, DELAY_DB } = openTestDb(`
      INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict) VALUES
        ('s9','uid-777','tra_sched','南迴線','312',0,'2026-07-28','[]',1,'ok');`);
    const res = await worker.fetch(postTo('/api/account-delete', {}, { Authorization: 'Bearer t' }), ENV(DELAY_DB, FB));
    const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('L8 未設定 RevenueCat 時仍回 200 並刪掉校正資料（購買服務的設定狀態不該綁架個資刪除）',
      res.status === 200 && n === 0, JSON.stringify({ s: res.status, n }));
  }

  // L9 未帶／帶錯 token 時什麼都不刪——刪除是不可逆動作，授權判準要有負對照。
  {
    const { db, DELAY_DB } = openTestDb(`
      INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict) VALUES
        ('sA','uid-777','tra_sched','南迴線','312',0,'2026-07-28','[]',1,'ok');`);
    const noTok = await worker.fetch(postTo('/api/account-delete', { actor: 'uid-777' }), ENV(DELAY_DB, FB));
    const saved = globalThis.fetch;
    globalThis.fetch = async () => new Response('{}', { status: 400 });     // Firebase 說這個 token 無效
    const badTok = await worker.fetch(postTo('/api/account-delete', { actor: 'uid-777' }, { Authorization: 'Bearer bad' }), ENV(DELAY_DB, FB));
    globalThis.fetch = saved;
    const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('L9 沒帶 token／token 無效都回 401 且一列都沒刪',
      noTok.status === 401 && badTok.status === 401 && n === 1, JSON.stringify({ noTok: noTok.status, badTok: badTok.status, n }));
  }

  // L10 bountyPurgeUid 不帶 deviceActor 時只碰 uid 家族（deleteAccountData 以外的呼叫端契約）
  {
    const { db, DELAY_DB } = openTestDb(`
      INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('dev-keep',NULL,5,NULL,1);
      INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict) VALUES
        ('sB','dev-keep','tra_sched','南迴線','312',0,'2026-07-28','[]',1,'ok');`);
    const out = await bountyPurgeUid({ DELAY_DB }, 'uid-777');
    const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
    ok('L10 不傳 deviceActor 時不會誤刪任何匿名 token 的資料', out.samples === 0 && n === 1, JSON.stringify({ out, n }));
  }

  // L12–L19 新身分的全站每日總量（BOUNTY_NEW_ACTOR_DAILY_BYTES）：沒登入、沒併進帳號、也還沒拿過點數的身分
  // 合起來一天有一個總量；有帳號的、拿過點數的不算在內，總量滿了也不擋他們。計數在 kv_blobs，一天一列。
  {
    const CAP = _bounty.BOUNTY_NEW_ACTOR_DAILY_BYTES;
    const DAY_KEY = 'day_budget|bounty_new|2026-07-29';        // NOW_MS 的台北日
    const counter = (db, k = DAY_KEY) => { const r = db.prepare('SELECT v FROM kv_blobs WHERE k=?').get(k); return r ? Number(r.v) : null; };
    const full = (v = CAP, k = DAY_KEY) => `INSERT INTO kv_blobs (k, v, updated) VALUES ('${k}', '${v}', 'x');`;
    const bytes = JSON.stringify([{ d: 1000, t: 30000, v: 25, acc: 8 }]).length;   // OK 那一批清洗後的大小
    ok('L12（前提）上限是正整數，而且比一批大得多', Number.isInteger(CAP) && CAP > 600 * 100, String(CAP));
    {
      // 還有額度：收，計數加上這一批的位元組
      const { db, DELAY_DB } = openTestDb();
      const r = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new1' }), ENV(DELAY_DB));
      ok('L13 新身分、還有額度 → 收，計數＝這一批的位元組', r.status === 200 && counter(db) === bytes,
        JSON.stringify({ s: r.status, counter: counter(db), bytes }));
      const r2 = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new2' }), ENV(DELAY_DB));
      ok('L13b 另一個新身分算在同一個計數上（總量是全站的，不是每個身分各一份）',
        r2.status === 200 && counter(db) === bytes * 2, JSON.stringify({ s: r2.status, counter: counter(db) }));
    }
    {
      // 今天的額度剛好剩不下這一批：429 daily_quota、一列都沒寫、計數不動
      const { db, DELAY_DB } = openTestDb(full(CAP - bytes + 1));
      const r = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new3' }), ENV(DELAY_DB));
      const b = await body(r);
      const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
      ok('L14 新身分、額度用完 → 429 daily_quota 且零寫入（App 把這個碼當成晚點再送）',
        r.status === 429 && b.error === 'daily_quota' && n === 0, JSON.stringify({ s: r.status, b, n }));
      ok('L14b 被擋的那一批不記進計數', counter(db) === CAP - bytes + 1, String(counter(db)));
      // 剛好放得下的那一批要收：兩個方向都驗，否則「一律 429」也會過
      db.prepare('UPDATE kv_blobs SET v=? WHERE k=?').run(String(CAP - bytes), DAY_KEY);
      const rFit = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new3' }), ENV(DELAY_DB));
      ok('L14c 剛好放得下的那一批照收，計數到頂', rFit.status === 200 && counter(db) === CAP,
        JSON.stringify({ s: rFit.status, counter: counter(db) }));
    }
    {
      // 額度用完時，站得住腳的身分照收：拿過點數的匿名裝置、併進帳號的裝置、帶登入的帳號
      const { db, DELAY_DB } = openTestDb(full() + `
        INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-earned',NULL,3,NULL,1);
        INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-merged',NULL,0,'uid-acct-0001',1);
        INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('uid-acct-0001','uid-acct-0001',0,NULL,1);
        INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('device-zero',NULL,0,NULL,1);`);
      const rE = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-earned' }), ENV(DELAY_DB));
      const rM = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-merged' }), ENV(DELAY_DB));
      const saved = globalThis.fetch;
      globalThis.fetch = async () => new Response(JSON.stringify({ users: [{ localId: 'uid-acct-0001' }] }), { status: 200 });
      const rU = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'uid-acct-0001' }, { Authorization: 'Bearer t2' }), ENV(DELAY_DB, FB));
      // 帶著登入、但裝置沒併進任何帳號：樣本記在那台裝置名下，裝置本身還是新身分
      const rB = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-bearer1' }, { Authorization: 'Bearer t2' }), ENV(DELAY_DB, FB));
      const nB = db.prepare("SELECT COUNT(*) c FROM bounty_samples WHERE actor='device-bearer1'").get().c;
      globalThis.fetch = saved;
      ok('L15 額度用完時，拿過點數的裝置、併進帳號的裝置、帶登入的帳號都照收',
        rE.status === 200 && rM.status === 200 && rU.status === 200, JSON.stringify([rE.status, rM.status, rU.status]));
      ok('L15b 他們的上傳不記進新身分的計數', counter(db) === CAP, String(counter(db)));
      ok('L15d 帶登入、但裝置沒併進帳號 → 那台裝置仍算新身分：429 且零寫入', rB.status === 429 && nB === 0,
        JSON.stringify({ s: rB.status, nB }));
      // 有點數列但從沒拿到過點數（判過、0 點）的匿名裝置仍算新身分
      const rZ = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-zero' }), ENV(DELAY_DB));
      ok('L15c 有點數列但 0 點的匿名裝置仍算新身分 → 429', rZ.status === 429, String(rZ.status));
    }
    {
      // 已經收過的那一批（同一個 requestId）在額度用完之後重送：照回成功，不是 429
      const { db, DELAY_DB } = openTestDb();
      const RQ = { ...OK, actor: 'device-new4', requestId: 'rq-budget-0001' };
      const r1 = await bountySubmit(postTo('/api/bounty-submit', RQ), ENV(DELAY_DB));
      db.prepare('UPDATE kv_blobs SET v=? WHERE k=?').run(String(CAP), DAY_KEY);
      const r2 = await bountySubmit(postTo('/api/bounty-submit', RQ), ENV(DELAY_DB));
      const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
      ok('L16 已收過的批次在額度用完後重送 → 仍回 200（不讓客戶端以為沒傳成功而一直重送）',
        r1.status === 200 && r2.status === 200 && n === 1, JSON.stringify([r1.status, r2.status, n]));
    }
    {
      // 額度是一天一份：昨天那一列滿了不影響今天
      const { db, DELAY_DB } = openTestDb(full(CAP, 'day_budget|bounty_new|2026-07-28'));
      const r = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new5' }), ENV(DELAY_DB));
      ok('L17 昨天的計數滿了不影響今天（一天一列）', r.status === 200 && counter(db) === bytes,
        JSON.stringify({ s: r.status, counter: counter(db) }));
    }
    {
      // 計數讀寫失敗 → 放行（保險絲壞了不該把正常使用者擋在外面）
      const { db, DELAY_DB } = openTestDb();
      const broken = {
        prepare: sql => { if (/INSERT INTO kv_blobs/.test(sql)) throw new Error('kv down'); return DELAY_DB.prepare(sql); },
        batch: st => DELAY_DB.batch(st),
      };
      const origErr = console.error; const errs = [];
      console.error = (...a) => { errs.push(a.map(String).join(' ')); };
      let r;
      try { r = await bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new6' }), ENV(broken)); }
      finally { console.error = origErr; }
      const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
      ok('L18 計數讀寫失敗 → 這一批照收', r.status === 200 && n === 1, JSON.stringify({ s: r.status, n }));
      ok('L18b 而且留下一行 error（不是悄悄失效）', errs.some(l => l.includes('day-budget')), JSON.stringify(errs.slice(0, 1)));
    }
    {
      // 併發：兩批同時到、額度只放得下一批 → 剛好收一批（計數與判斷是同一句 SQL，不是先讀再寫）
      const { db, DELAY_DB } = openTestDb(full(CAP - bytes));
      const rs = await Promise.all([
        bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new7' }), ENV(DELAY_DB)),
        bountySubmit(postTo('/api/bounty-submit', { ...OK, actor: 'device-new8' }), ENV(DELAY_DB)),
      ]);
      const n = db.prepare('SELECT COUNT(*) c FROM bounty_samples').get().c;
      ok('L19 兩批同時到、額度只夠一批 → 剛好收一批，計數不超過上限',
        rs.map(r => r.status).sort().join() === '200,429' && n === 1 && counter(db) === CAP,
        JSON.stringify({ s: rs.map(r => r.status), n, counter: counter(db) }));
    }
  }

  globalThis.fetch = realFetch;
  ok('L11 離開區塊後 globalThis.fetch 已還原', globalThis.fetch === realFetch, String(globalThis.fetch === realFetch));
}

const pass = R.filter(r => r.p).length;
console.log(`\n${pass}/${R.length} 通過`);
process.exit(pass === R.length ? 0 : 1);
