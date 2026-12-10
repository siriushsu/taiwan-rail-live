// 懸賞兌換品加強驗收（2026-12-08 定案；契約 docs/bounty/contract-v3.md 第 9 節）：
//   7 天島民證（POST /api/pass-redeem）、島民許願（POST /api/wish-vote＋錢包 wish）、開賣期間（chips.sale）、
//   路線章與「蓋滿送 CK101」（stamps.lines、reward 'give'）、判定寫 ride_log.lines、舊趟次回補（scripts/ride_lines_backfill.sql）。
// 離線：假 D1（scripts/d1_local.mjs，真 SQLite）＋ stub ASSETS ＋ RevenueCat／Firebase 替身 ＋ BOUNTY_NOW 釘死；不起伺服器、不碰網路。
// 跑法：node scripts/verify_bounty_redeem2.mjs
//
// 期望值一律手算、寫成字面（不呼叫實作去產生期望）：
//   ・時間：2027-01-05T02:00Z＝台北 2027-01-05 10:00（許願第 1 期 12-31 起開著；春節場景 1/20～2/14 還沒開賣）。
//   ・島民證 200 點、7 天（604800000 毫秒）、每月 1 次（PASS_ITEMS，測試自己帶：正式規則檔第一發出貨不帶 chips.passItems，
//     等 RevenueCat 探針過了才加同一段，見交接第 4 節）；許願一票 50 點、一次最多 100 票（WISH1：fixtures/bounty-wish-round1-20261208.json，
//     正式規則檔這一發不帶 chips.wish，許願先藏起來）。
//   ・RevenueCat 訂閱的形狀照 verify_bounty_monthly.mjs（官方 OpenAPI v2 Subscription）；島民證＝store 'promotional' 的那一筆。
//   ・測試用的車款價目表寫在這裡（ITEMS），不讀正式規則檔的 chips.items。
// 分組：A 島民證　B 許願　C 開賣期間　D 路線章、送指定款、判定寫線、回補
import { readFileSync } from 'node:fs';
import { _bounty } from '../worker.js';
import { openTestDb } from './d1_local.mjs';
import { wishRule } from './bounty_chips_core.mjs';

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };

// ── 對外替身 ───────────────────────────────────────────────────────────────
// Firebase：token 'tok-<uid>' 驗出 <uid>。
// RevenueCat：rc[uid] ＝ { subs: [訂閱…] | 'error', purchases: [購買…], grant: [狀態碼或 {status, delay}…]（依序用完後 201；delay 毫秒後才回、才送到）, lands: false（2xx 也沒真的送到）,
//   landsOnFail: true（非 2xx 其實送到了）, failReadAfterGrant: true（送過之後讀 /subscriptions 回 500）, missing: true（customer 不存在：grant 回 404，建了才在），
//   readDelay: 毫秒（送之前讀清單要這麼久）, grant 的 {hang:true}（一直不回，直到請求的 AbortSignal 切掉）, hangReadAfterGrant: true（送過之後讀清單一直不回，同上）,
//   onGrant: 函式（送資格那一發進來的當下呼叫，測試拿來看當時的紀錄） }。
// 送到＝subs 多一筆 store 'promotional'、ends_at＝送的 expires_at（＋skew）。每一發記在 rcLog，有沒有帶 AbortSignal 記在 rcSig。其餘對外連線一律丟例外。
let rc = {}, rcLog = [], rcSig = [];
// 一直不回，直到 signal 切掉才丟出它的 reason；沒帶 signal 就永遠不回（舊寫法沒有逾時的樣子）。
const hangUntilAbort = signal => new Promise((_, rej) => {
  if (!signal) return;
  if (signal.aborted) return rej(signal.reason);
  signal.addEventListener('abort', () => rej(signal.reason || new Error('aborted')), { once: true });
});
const ENT = { items: [{ id: 'entl_1', lookup_key: 'plus', display_name: 'Plus', state: 'active' }] };
const sub = (tx, over = {}) => ({
  object: 'subscription', id: 'sub_' + tx, gives_access: true, status: 'active', environment: 'production', store: 'app_store', store_subscription_identifier: tx,
  ends_at: Date.parse('2027-03-01T00:00:00Z'), current_period_ends_at: Date.parse('2027-03-01T00:00:00Z'), entitlements: ENT, ...over,
});
const promo = (end, over = {}) => sub('promo', { store: 'promotional', store_subscription_identifier: undefined, ends_at: end, current_period_ends_at: end, ...over });
const LIFETIME_PROD = 'prod_lifetime_test';
globalThis.fetch = async (u, init = {}) => {
  const url = String(u);
  if (url.includes('identitytoolkit.googleapis.com')) {
    let tok = '';
    try { tok = JSON.parse(init.body).idToken; } catch (e) {}
    return /^tok-[A-Za-z0-9_-]{8,64}$/.test(tok)
      ? new Response(JSON.stringify({ users: [{ localId: tok.slice(4) }] }), { status: 200 }) : new Response('{}', { status: 400 });
  }
  const list = url.match(/^https:\/\/api\.revenuecat\.com\/v2\/projects\/[^/]+\/customers\/([^/]+)\/(subscriptions|purchases)\?environment=(\w+)/);
  if (list) {
    const uid = decodeURIComponent(list[1]), c = rc[uid] || {};
    rcLog.push(`${list[2]} ${uid} ${list[3]}`); rcSig.push(!!init.signal);
    if (c.readDelay && !c.granted) await new Promise(r => setTimeout(r, c.readDelay));
    if (c.hangReadAfterGrant && c.granted) await hangUntilAbort(init.signal);
    if (c.subs === 'error' || (c.failReadAfterGrant && c.granted)) return new Response('{"type":"server_error"}', { status: 500 });
    const src = list[2] === 'purchases' ? (c.purchases || []) : (c.subs || []);
    const items = list[3] === 'production' ? src.map(s => ({ ...s, customer_id: uid })) : [];
    return new Response(JSON.stringify({ object: 'list', items, next_page: null, url }), { status: 200 });
  }
  const grant = url.match(/^https:\/\/api\.revenuecat\.com\/v2\/projects\/[^/]+\/customers\/([^/]+)\/actions\/grant_entitlement$/);
  if (grant && init.method === 'POST') {
    const uid = decodeURIComponent(grant[1]), body = JSON.parse(init.body);
    const c = rc[uid] = rc[uid] || {};
    rcLog.push(`grant ${uid} ${body.entitlement_id} ${body.expires_at}`); rcSig.push(!!init.signal);
    if (c.onGrant) c.onGrant();
    c.granted = true;
    let g = (c.grant || []).shift();
    if (g && g.hang) await hangUntilAbort(init.signal);
    if (g && typeof g === 'object') { await new Promise(r => setTimeout(r, g.delay || 0)); g = g.status; }
    const status = c.missing ? 404 : (g || 201);
    const ok = status >= 200 && status < 300;
    if ((ok && c.lands !== false) || (!ok && c.landsOnFail)) {
      if (!Array.isArray(c.subs)) c.subs = [];
      c.subs.push(promo(body.expires_at + (c.skew || 0)));
    }
    return new Response(ok ? '{"object":"customer"}' : '{"type":"server_error"}', { status });
  }
  if (/^https:\/\/api\.revenuecat\.com\/v2\/projects\/[^/]+\/customers$/.test(url) && init.method === 'POST') {
    const uid = JSON.parse(init.body).id;
    rcLog.push(`create ${uid}`); rcSig.push(!!init.signal);
    if (rc[uid]) rc[uid].missing = false;
    return new Response('{"object":"customer"}', { status: 201 });
  }
  throw new Error('offline: ' + url);
};

const R = [];
const ok = (n, p, msg = '') => { R.push({ n, p }); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const attempt = async (name, fn) => {
  try { await fn(); }
  catch (e) { ok(`${name}（流程丟例外）`, false, String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')); }
};
const J = JSON.stringify;
const canon = v => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x))
  ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x);
const same = (a, b) => canon(a) === canon(b);

const RULES0 = JSON.parse(readFileSync('data/bounty_rules.json', 'utf8'));
const ITEMS = { 'train:dr3000': 150, 'train:ct250': 150 };
const PASS_ITEMS = { 'pass:7d': { points: 200, days: 7, perMonth: 1 } };
const WISH1 = JSON.parse(readFileSync('fixtures/bounty-wish-round1-20261208.json', 'utf8')).wish;
const RULES = { ...RULES0, chips: { ...RULES0.chips, items: ITEMS, plusBonusPct: 0, passItems: PASS_ITEMS, wish: WISH1 } };       // 加成關掉：判定不打 RevenueCat
const withChips = over => ({ ...RULES, chips: { ...RULES.chips, ...over } });
const without = (...keys) => ({ ...RULES, chips: Object.fromEntries(Object.entries(RULES.chips).filter(([k]) => !keys.includes(k))) });

// ── 固定的世界 ─────────────────────────────────────────────────────────────
const tpe = (day, h = 10) => Date.parse(`${day}T${String(h - 8).padStart(2, '0')}:00:00Z`);   // 台北 day h 點（h ≥ 8）
const NOW = tpe('2027-01-05');
const DAY7 = 7 * 86400e3;
const limiter = { limit: async () => ({ success: true }) };
const mkLine = (sys, lnId) => ({ sys, lnId, name: lnId, stations: Array.from({ length: 11 }, (_, i) => ({ name: 'S' + i, d: i * 2 })) });
const D4 = '2027-01-04';
const UNITS = { generatedAt: 1, schedDate: D4, units: [], lines: { 'tra_sched|山線': mkLine('tra_sched', '山線'), 'tra_sched|PINGXI': mkLine('tra_sched', 'PINGXI') } };
const APP = { platform: 'ios', app: '2.1.0', simulator: false };

// 規則檔替身：某一發要換一份規則（例如開票前投票、開票後讀錢包）就在那一發的 env 帶 ASSETS: assetsOf(那份規則)。
const assetsOf = rules => { const t = J(rules); return { fetch: async r => new Response(String((r && r.url) || r).includes('bounty_units') ? J(UNITS) : t, { status: 200 }) }; };
function world(over = {}) {
  rc = over.rc || {}; rcLog = []; rcSig = [];
  const { db, DELAY_DB } = openTestDb(over.seed || '');
  const ASSETS = assetsOf(over.rules || RULES);
  const env = { DELAY_DB, ASSETS, BOUNTY_LIMITER: limiter, AUTH_LIMITER: limiter, FIREBASE_WEB_API_KEY: 'k', BOUNTY_NOW: String(NOW),
    REVENUECAT_PROJECT_ID: 'proj_test', REVENUECAT_V2_SECRET_KEY: 'sk_test', REVENUECAT_PLUS_ENTITLEMENT_ID: 'entl_test', ...(over.env || {}) };
  const call = async (fn, path, init, envOver) => {
    _bounty.bountyResetMemCaches();
    const res = await fn(new Request('https://railisland.tw' + path, init), { ...env, ...(envOver || {}) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: res.status, json };
  };
  const postJ = (fn, path) => (body, hdr = {}, envOver) => call(fn, path, { method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...hdr }, body: typeof body === 'string' ? body : J(body) }, envOver);
  return {
    db, env,
    pass: postJ(_bounty.passRedeem, '/api/pass-redeem'),
    vote: postJ(_bounty.wishVote, '/api/wish-vote'),
    redeem: postJ(_bounty.garageRedeem, '/api/garage-redeem'),
    collect: postJ(_bounty.garageCollect, '/api/garage-collect'),
    claim: postJ(_bounty.stampClaim, '/api/stamp-claim'),
    me: (uid, envOver) => call(_bounty.chipsMe, '/api/chips-me', { headers: { ...bearer(uid), 'cf-connecting-ip': '203.0.113.9' } }, envOver),
    meDev: (actor, envOver) => call(_bounty.chipsMe, '/api/chips-me?actor=' + actor, { headers: { 'cf-connecting-ip': '203.0.113.9' } }, envOver),
    cron: async () => { _bounty.bountyResetMemCaches(); return _bounty.bountyVerifyCron(env); },
  };
}
const bearer = uid => ({ Authorization: 'Bearer tok-' + uid });
const account = uid => `INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('${uid}','${uid}',0,NULL,1);`;
const points = (actor, n) => `INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES ('adjust|seed-${actor}','${actor}','adjust',${n},'seed-${actor}',NULL,1,'point');`;
const rides = (actor, list) => list.map(([d, n, sys, car, lines]) =>
  `INSERT INTO ride_log (actor,trip_date,train_no,sys,car,created_at,lines) VALUES ('${actor}','${d}','${n}','${sys}','${car}',1,'${lines}');`).join('');
let reqN = 0;
const rid = () => 'r2req' + String(++reqN).padStart(6, '0');

// ── 讀庫（自己寫 SQL）─────────────────────────────────────────────────────────
const ledger = (w, actor) => w.db.prepare('SELECT id,kind,delta,ref,day,unit FROM chip_ledger WHERE actor=? ORDER BY created_at, id').all(actor).map(r => ({ ...r }));
const balance = (w, actor) => ledger(w, actor).reduce((s, r) => s + r.delta, 0);
const passRows = (w, actor) => w.db.prepare('SELECT ref,item,month,cost,expires_at,state FROM pass_redeems WHERE actor=? ORDER BY created_at, ref').all(actor).map(r => ({ ...r }));
const votes = (w, actor) => w.db.prepare('SELECT ref,round,cand,n FROM wish_votes WHERE actor=? ORDER BY created_at, ref').all(actor).map(r => ({ ...r }));
const items = (w, actor) => w.db.prepare('SELECT item,cost FROM garage_items WHERE actor=? ORDER BY item').all(actor).map(r => ({ ...r }));
const grants = () => rcLog.filter(x => x.startsWith('grant '));

// ═══ A：7 天島民證 ═══════════════════════════════════════════════════════════
await attempt('A1', async () => {
  const U = 'uid-a1-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [] } } });
  const q = rid();
  const r = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A1a 500 點、沒有通行證：200 { ok, item pass:7d, cost 200, balance 300, until＝現在＋7 天, month 2027-01, grantedNow true }，欄位一個不多',
    r.status === 200 && same(r.json, { ok: true, item: 'pass:7d', cost: 200, balance: 300, until: NOW + DAY7, month: '2027-01', grantedNow: true }), J(r));
  const l = ledger(w, U).filter(x => x.kind === 'redeem');
  ok('A1b 帳本一列：id pass|pass:7d|<uid>.<requestId>、kind redeem、delta -200、ref <uid>.<requestId>、day 2027-01-05、unit point',
    same(l, [{ id: `pass|pass:7d|${U}.${q}`, kind: 'redeem', delta: -200, ref: `${U}.${q}`, day: '2027-01-05', unit: 'point' }]), J(l));
  ok('A1c 兌換紀錄一列 granted、expires_at＝現在＋7 天；RevenueCat 送一次：entitlement_id＝secret 的 entl_test、expires_at 同一個值',
    same(passRows(w, U), [{ ref: `${U}.${q}`, item: 'pass:7d', month: '2027-01', cost: 200, expires_at: NOW + DAY7, state: 'granted' }]) &&
      J(grants()) === J([`grant ${U} entl_test ${NOW + DAY7}`]), J({ rows: passRows(w, U), rcLog }));
  const again = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U), { BOUNTY_NOW: String(NOW + 60e3) });
  ok('A2 同一個 requestId 重送：200、grantedNow false、其餘同一份（until、month 不變）、沒再扣點、沒再送 RevenueCat',
    again.status === 200 && same(again.json, { ok: true, item: 'pass:7d', cost: 200, balance: 300, until: NOW + DAY7, month: '2027-01', grantedNow: false }) &&
      balance(w, U) === 300 && grants().length === 1, J({ again, rcLog }));
  rcLog = [];
  const r3 = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U), { BOUNTY_NOW: String(tpe('2027-01-28')) });
  ok('A3 同一個月換第二次（新的 requestId，上一張已到期）：409 monthly_used { month 2027-01, perMonth 1 }；沒扣點、沒問 RevenueCat',
    r3.status === 409 && same(r3.json, { error: 'monthly_used', month: '2027-01', perMonth: 1 }) && balance(w, U) === 300 && rcLog.length === 0, J({ r3, rcLog }));
  const me = await w.me(U);
  ok('A4 錢包 passItems：{ points 200, days 7, perMonth 1, month 2027-01, used 1, last { at, until, state granted } }',
    me.status === 200 && same(me.json.passItems, { 'pass:7d': { points: 200, days: 7, perMonth: 1, month: '2027-01', used: 1,
      last: { at: NOW, until: NOW + DAY7, state: 'granted' } } }), J(me.json && me.json.passItems));
  const feb = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U), { BOUNTY_NOW: String(tpe('2027-02-02')) });
  ok('A5 下個月（2/2，上一張 1/12 已到期、RevenueCat 那一筆也過了）：200、month 2027-02、balance 100',
    feb.status === 200 && feb.json.month === '2027-02' && feb.json.balance === 100 && feb.json.until === tpe('2027-02-02') + DAY7, J(feb));
});
await attempt('A6', async () => {
  const U = 'uid-a6-redeem', V = 'uid-a6-backoff', L = 'uid-a6-lifetim';
  const w = world({ env: { REVENUECAT_LIFETIME_PRODUCT_IDS: LIFETIME_PROD },
    seed: account(U) + points(U, 500) + account(V) + points(V, 500) + account(L) + points(L, 500),
    rc: { [U]: { subs: [sub('tx-a6')] }, [V]: { subs: [promo(NOW + 3 * 86400e3)] },
      [L]: { subs: [], purchases: [{ object: 'purchase', id: 'otp_l', product_id: LIFETIME_PROD, status: 'owned', environment: 'production', store: 'app_store', entitlements: ENT }] } } });
  const a = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  const b = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(V));
  const c = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(L));
  ok('A6a 有付費訂閱：409 pass_active；終身仍 owned：409 pass_active；都沒扣點、沒送',
    a.status === 409 && a.json.error === 'pass_active' && c.status === 409 && c.json.error === 'pass_active' &&
      balance(w, U) === 500 && balance(w, L) === 500 && grants().length === 0, J({ a, c }));
  ok('A6b RevenueCat 上已有一張還沒到期的島民證（例如後台送的）：409 promo_active { until＝那一筆的 ends_at }；沒扣點',
    b.status === 409 && same(b.json, { error: 'promo_active', until: NOW + 3 * 86400e3 }) && balance(w, V) === 500 && passRows(w, V).length === 0, J(b));
});
await attempt('A7', async () => {
  const U = 'uid-a7-redeem';
  const two = withChips({ passItems: { 'pass:7d': { points: 200, days: 7, perMonth: 2 } } });
  const w = world({ rules: two, seed: account(U) + points(U, 500), rc: { [U]: { subs: [] } } });
  await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  rc[U].subs = [];                                    // RevenueCat 那一筆還沒出現（快取）：本機紀錄照樣擋
  rcLog = [];
  const r = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U), { BOUNTY_NOW: String(NOW + 3600e3) });
  ok('A7 每月 2 次的規則、上一張還沒到期（RevenueCat 讀不到那一筆也一樣）：409 promo_active { until＝上一張的到期 }；沒問 RevenueCat、沒扣第二次',
    r.status === 409 && same(r.json, { error: 'promo_active', until: NOW + DAY7 }) && rcLog.length === 0 && balance(w, U) === 300, J({ r, rcLog }));
});
await attempt('A8', async () => {
  const U = 'uid-a8-redeem', P = 'uid-a8-poorone';
  const w = world({ seed: account(U) + points(U, 500) + account(P) + points(P, 150), rc: { [U]: { subs: [] }, [P]: { subs: [] } } });
  const R8 = {
    noAuth: await w.pass({ item: 'pass:7d', requestId: rid() }),
    badTok: await w.pass({ item: 'pass:7d', requestId: rid() }, { Authorization: 'Bearer nope' }),
    badJson: await w.pass('{', bearer(U)),
    badReq: await w.pass({ item: 'pass:7d', requestId: 'x' }, bearer(U)),
    unknown: await w.pass({ item: 'pass:30d', requestId: rid() }, bearer(U)),
    geo: await w.pass({ item: 'pass:7d', requestId: rid(), lat: 25 }, bearer(U)),
    noEnt: await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U), { REVENUECAT_PLUS_ENTITLEMENT_ID: '' }),
    paused: await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U), { BOUNTY_WRITES: 'off' }),
    poor: await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(P)),
  };
  const st = Object.fromEntries(Object.entries(R8).map(([k, v]) => [k, `${v.status} ${v.json && v.json.error}`]));
  ok('A8a 錯誤碼：沒帶 Bearer 401 auth_required、驗不過 401 unauthorized、壞 JSON 400 bad_json、壞 requestId 400 bad_request_id、' +
    '不認得的品項 400 unknown_item、帶座標 400 coordinates_not_accepted、伺服器沒設資格 id 503 not_ready、寫入總閘關 503 bounty_paused',
    same(st, { noAuth: '401 auth_required', badTok: '401 unauthorized', badJson: '400 bad_json', badReq: '400 bad_request_id', unknown: '400 unknown_item',
      geo: '400 coordinates_not_accepted', noEnt: '503 not_ready', paused: '503 bounty_paused', poor: '409 not_enough' }), J(st));
  ok('A8b 點數不夠：409 not_enough { cost 200, balance 150 }；以上每一種都沒扣點、沒送 RevenueCat',
    same(R8.poor.json, { error: 'not_enough', cost: 200, balance: 150 }) && balance(w, U) === 500 && balance(w, P) === 150 && grants().length === 0, J(R8.poor));
  _bounty.bountyResetMemCaches();
  const gr = await _bounty.passRedeem(new Request('https://railisland.tw/api/pass-redeem', { headers: bearer(U) }), w.env);
  const m = `${gr.status} ${(await gr.json()).error}`;
  const w2 = world({ rules: without('passItems'), seed: account(U) + points(U, 500), rc: { [U]: { subs: [] } } });
  const off = await w2.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  ok('A8c GET 405 method；規則檔沒有 passItems：400 unknown_item', m === '405 method' && off.status === 400 && off.json.error === 'unknown_item', J({ m, off }));
});
await attempt('A9', async () => {
  const U = 'uid-a9-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: 'error' } } });
  const r = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  ok('A9 RevenueCat 讀不到（500）：503 entitlement_unavailable、沒扣點、沒紀錄、沒送（查不到不能當成沒有）',
    r.status === 503 && r.json.error === 'entitlement_unavailable' && balance(w, U) === 500 && passRows(w, U).length === 0 && grants().length === 0, J(r));
});
await attempt('A10', async () => {
  const U = 'uid-a10-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], grant: [500], lands: false } } });
  const q = rid();
  const r = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A10a 送資格回 500、再讀一次確認沒送到：409 grant_failed { refunded true }；帳本那一列刪掉（餘額回 500）、紀錄標 failed',
    r.status === 409 && same(r.json, { error: 'grant_failed', refunded: true }) && balance(w, U) === 500 &&
      ledger(w, U).every(x => x.kind !== 'redeem') && J(passRows(w, U).map(x => x.state)) === '["failed"]', J({ r, rows: passRows(w, U) }));
  const again = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A10b 同一個 requestId 重送：409 grant_failed（這個 requestId 結束了）、沒再送', again.status === 409 && again.json.error === 'grant_failed' && grants().length === 1, J(again));
  const me = await w.me(U);
  ok('A10c 錢包：used 0（失敗退點的不算）、last.state failed', me.json.passItems['pass:7d'].used === 0 && me.json.passItems['pass:7d'].last.state === 'failed', J(me.json.passItems));
  const fresh = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  ok('A10d 新的 requestId 再換一次（RevenueCat 恢復）：200、balance 300（失敗那次不佔每月次數）', fresh.status === 200 && fresh.json.balance === 300, J(fresh));
});
await attempt('A11', async () => {
  const U = 'uid-a11-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], grant: [503], lands: false, failReadAfterGrant: true } } });
  const q = rid();
  const r = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A11a 送資格回 503、確認那一讀也失敗：503 grant_pending；點數已扣（餘額 300）、紀錄 pending',
    r.status === 503 && r.json.error === 'grant_pending' && balance(w, U) === 300 && J(passRows(w, U).map(x => x.state)) === '["pending"]', J(r));
  const me = await w.me(U);
  ok('A11b 錢包：used 1、last.state pending', me.json.passItems['pass:7d'].used === 1 && me.json.passItems['pass:7d'].last.state === 'pending', J(me.json.passItems));
  rc[U] = { subs: [] };
  const again = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U), { BOUNTY_NOW: String(NOW + 600e3) });
  ok('A11c RevenueCat 恢復後同一個 requestId 重送：200、grantedNow true、until 沿用第一次的（現在＋7 天，不是重送那一刻）、沒重扣（balance 300）',
    again.status === 200 && again.json.grantedNow === true && again.json.until === NOW + DAY7 && again.json.balance === 300 &&
      J(passRows(w, U).map(x => x.state)) === '["granted"]' && grants().length === 2 && grants()[1].endsWith(String(NOW + DAY7)), J({ again, rcLog }));
});
await attempt('A12', async () => {
  const U = 'uid-a12-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], grant: [500], landsOnFail: true, skew: 1800e3 } } });
  const r = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  ok('A12 送資格回 500、但確認讀到一筆島民證、到期差 30 分鐘（兩小時內＝就是這一筆）：200 grantedNow true、紀錄 granted、點數照扣',
    r.status === 200 && r.json.grantedNow === true && balance(w, U) === 300 && J(passRows(w, U).map(x => x.state)) === '["granted"]', J(r));
});
await attempt('A13', async () => {
  const U = 'uid-a13-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], missing: true } } });
  const r = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U));
  ok('A13 RevenueCat 還沒有這個 customer（送資格回 404）：先建 customer 再送一次 → 200；呼叫順序 grant → create → grant',
    r.status === 200 && J(rcLog.filter(x => !x.startsWith('subscriptions')).map(x => x.split(' ')[0])) === J(['grant', 'create', 'grant']), J({ r, rcLog }));
});
await attempt('A14', async () => {
  const U = 'uid-a14-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [] } } });
  const q = rid();
  const v = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: q }, bearer(U));
  const r = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A14 requestId 先拿去投票、再拿來換島民證：409 conflict、沒再扣（餘額 450）、沒紀錄、沒送',
    v.status === 200 && r.status === 409 && r.json.error === 'conflict' && balance(w, U) === 450 && passRows(w, U).length === 0 && grants().length === 0, J({ v, r }));
  await _bounty.bountyPurgeUid(w.env, U);
  ok('A15 刪帳號：兌換紀錄與許願票一起刪', passRows(w, U).length === 0 && votes(w, U).length === 0 &&
    w.db.prepare('SELECT COUNT(*) c FROM wish_votes').get().c === 0);
});

// A16～A20：主線伺服器複審（12-08 晚）的 A、D 兩項。
await attempt('A16', async () => {
  // 同一個 requestId 並發兩發：先到的送資格要 50 毫秒才回（其實送到了），後到的送資格立刻回 500。
  // 沒有租約時，後到的那一發確認讀不到（前一發還沒送到）就退點標 failed，前一發其實已經開通＝白送 7 天、這個月還能再換。
  const U = 'uid-a16-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], grant: [{ status: 201, delay: 50 }, 500] } } });
  const q = rid();
  const both = await Promise.all([w.pass({ item: 'pass:7d', requestId: q }, bearer(U)), w.pass({ item: 'pass:7d', requestId: q }, bearer(U))]);
  const st = both.map(r => `${r.status} ${r.json && (r.json.ok ? 'ok' : r.json.error)}`).sort();
  ok('A16a 同一個 requestId 並發兩發：只有拿到租約的那一發送 RevenueCat（一共送一次）→ 200；另一發 503 grant_pending；點數扣一次（餘額 300）、紀錄 granted',
    J(st) === J(['200 ok', '503 grant_pending']) && grants().length === 1 && balance(w, U) === 300 && J(passRows(w, U).map(x => x.state)) === '["granted"]',
    J({ st, rcLog, rows: passRows(w, U) }));
  const again = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A16b 拿到 grant_pending 的那一發照契約用同一個 requestId 重送：200 grantedNow false、沒再送',
    again.status === 200 && again.json.grantedNow === false && grants().length === 1, J(again));
});
await attempt('A17', async () => {
  // 卡在 pending（送出後、標 granted 前斷線；這裡用「送回 503、確認也讀不到」造出來），其實 RevenueCat 收到了。
  // 8 天後才用同一個 requestId 重送：那一筆已過期（gives_access false），再送 RevenueCat 回 400。
  const U = 'uid-a17-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], grant: [503], lands: false, failReadAfterGrant: true } } });
  const q = rid();
  const r = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  rc[U] = { subs: [promo(NOW + DAY7, { gives_access: false, status: 'expired' })], grant: [400], lands: false };
  const late = { BOUNTY_NOW: String(NOW + 8 * 86400e3) };
  const again = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U), late);
  ok('A17a 卡在 pending、過了 expires_at 才重送：不再送 RevenueCat、不退點 → 200 grantedNow false、until 沿用原本的、紀錄 granted、餘額 300',
    r.status === 503 && r.json.error === 'grant_pending' && again.status === 200 && again.json.grantedNow === false && again.json.until === NOW + DAY7 &&
      balance(w, U) === 300 && J(passRows(w, U).map(x => x.state)) === '["granted"]' && grants().length === 1, J({ r, again, rcLog }));
  const fresh = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(U), late);
  ok('A17b 同一個月（1/13）換新的：409 monthly_used（那一次沒退點，照樣算本月次數）', fresh.status === 409 && fresh.json.error === 'monthly_used', J(fresh));
});
await attempt('A18', async () => {
  // 處理者掛了（例如 Worker 被砍）留下 granting：租約 2 分鐘內別人拿不到，過了就能接手。
  const U = 'uid-a18-redeem', q = rid(), ref = `${U}.${q}`;
  const seed = account(U) + points(U, 500) +
    `INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES ('pass|pass:7d|${ref}','${U}','redeem',-200,'${ref}','2027-01-05',${NOW - 10e3},'point');` +
    `INSERT INTO pass_redeems (ref,actor,item,month,cost,expires_at,state,created_at,updated_at) VALUES ('${ref}','${U}','pass:7d','2027-01',200,${NOW - 10e3 + DAY7},'granting',${NOW - 10e3},${NOW - 10e3});`;
  const w = world({ seed, rc: { [U]: { subs: [] } } });
  const held = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  const me = await w.me(U);
  ok('A18a 別人拿著租約（10 秒前）：同一個 requestId 重送 503 grant_pending、沒送 RevenueCat；錢包 last.state 照契約只給 pending（不露出 granting）',
    held.status === 503 && held.json.error === 'grant_pending' && grants().length === 0 && me.json.passItems['pass:7d'].last.state === 'pending', J({ held, last: me.json.passItems }));
  const took = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U), { BOUNTY_NOW: String(NOW + 300e3) });
  ok('A18b 租約過期（5 分鐘後）重送：接手送出 → 200 grantedNow true、until 沿用紀錄的、紀錄 granted、沒重扣（餘額 300）',
    took.status === 200 && took.json.grantedNow === true && took.json.until === NOW - 10e3 + DAY7 && balance(w, U) === 300 &&
      J(passRows(w, U).map(x => x.state)) === '["granted"]' && grants().length === 1, J({ took, rcLog }));
});
await attempt('A19', async () => {
  const U = 'uid-a19-redeem';
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [] } } });
  const waits = [];
  _bounty.bountyResetMemCaches();
  const res = await _bounty.passRedeem(new Request('https://railisland.tw/api/pass-redeem', { method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', ...bearer(U) }, body: J({ item: 'pass:7d', requestId: rid() }) }),
  w.env, { waitUntil: p => { waits.push(p); } });
  await Promise.all(waits);
  ok('A19 送資格到標 granted 這段交給 ctx.waitUntil（客戶端中途斷線也會做完）：waitUntil 收到 1 個 promise、200、紀錄 granted',
    res.status === 200 && waits.length === 1 && J(passRows(w, U).map(x => x.state)) === '["granted"]', J({ status: res.status, waits: waits.length }));
});
await attempt('A20', async () => {
  const P = 'uid-a20-poorone';
  const w = world({ seed: account(P) + points(P, 150), rc: { [P]: { subs: [] } } });
  const r = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(P));
  ok('A20 點數不夠（150）：409 not_enough，而且完全沒打 RevenueCat（先在本機判餘額，0 點帳號連按不會吃 RevenueCat 額度）',
    r.status === 409 && same(r.json, { error: 'not_enough', cost: 200, balance: 150 }) && rcLog.length === 0, J({ r, rcLog }));
});
await attempt('A21', async () => {
  // 付費商店白名單（主線複審 B）：RevenueCat 那一筆沒帶 store、或是文件外的值 → 不算付費（不擋兌換，當成島民證看到期）；stripe／rc_billing 算付費。
  const N = 'uid-a21-nostore', X = 'uid-a21-oddstor', S = 'uid-a21-stripes', B = 'uid-a21-webbill';
  const w = world({ seed: [N, X, S, B].map(u => account(u) + points(u, 500)).join(''),
    rc: { [N]: { subs: [sub('n', { store: undefined, ends_at: NOW + 86400e3, current_period_ends_at: NOW + 86400e3 })] },
      [X]: { subs: [sub('x', { store: 'promo_grant', ends_at: NOW + 86400e3, current_period_ends_at: NOW + 86400e3 })] },
      [S]: { subs: [sub('s', { store: 'stripe' })] }, [B]: { subs: [sub('b', { store: 'rc_billing' })] } } });
  const st = {};
  for (const u of [N, X, S, B]) { const r = await w.pass({ item: 'pass:7d', requestId: rid() }, bearer(u)); st[u.slice(8)] = `${r.status} ${r.json.error} ${r.json.until || ''}`.trim(); }
  ok('A21 store 缺值、store 不在白名單：409 promo_active（附那一筆的到期）而不是 pass_active；[對照] stripe、rc_billing：409 pass_active；都沒扣點',
    same(st, { nostore: `409 promo_active ${NOW + 86400e3}`, oddstor: `409 promo_active ${NOW + 86400e3}`, stripes: '409 pass_active', webbill: '409 pass_active' }) &&
      [N, X, S, B].every(u => balance(w, u) === 500), J(st));
});
// A22～A23：主線複審 N1（12-08 晚）：租約記號用拿租約當下的時間；拿著租約之後對 RevenueCat 的每一發都有逾時、加起來小於租約。
await attempt('A22', async () => {
  // 拿租約前慢了 300 毫秒（兌換前讀 RevenueCat 那一次）。舊寫法租約記號是請求開始的時間：拿租約前慢多久，租約就短多久，
  // 慢超過 2 分鐘時，同一個 requestId 的重送會在這一發還在送的時候接手（兩發一起送、接手那發送失敗就退點＝白拿 7 天、同月還能再換）。
  const U = 'uid-a22-redeem', q = rid();
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], readDelay: 300 } } });
  let seen = null;
  rc[U].onGrant = () => { seen = { ...w.db.prepare('SELECT state, created_at, updated_at FROM pass_redeems WHERE ref=?').get(`${U}.${q}`) }; };
  const r = await w.pass({ item: 'pass:7d', requestId: q }, bearer(U));
  ok('A22 拿租約前慢了 300 毫秒：送資格那一刻紀錄是 granting、租約記號 ≥ 請求開始＋300 毫秒（不是請求開始的時間）；照樣 200、紀錄 granted',
    r.status === 200 && !!seen && seen.state === 'granting' && seen.created_at === NOW && seen.updated_at - NOW >= 300 &&
      J(passRows(w, U).map(x => x.state)) === '["granted"]', J({ r: r.status, seen }));
});
await attempt('A23', async () => {
  // 送資格一直不回、送失敗之後的確認也一直不回：要被逾時切掉 → 503 grant_pending、紀錄放回 pending（點數已扣，等同一個 requestId 重送）。
  // 舊寫法沒有逾時：這一發一直掛著，租約過了別人接手時它還在送。
  // AbortSignal.timeout 換成「記下要的毫秒數、50 毫秒就切」的版本，不必真的等 30 秒。
  const U = 'uid-a23-redeem', q = rid();
  const w = world({ seed: account(U) + points(U, 500), rc: { [U]: { subs: [], grant: [{ hang: true }], hangReadAfterGrant: true } } });
  const real = AbortSignal.timeout, asked = [];
  AbortSignal.timeout = ms => { asked.push(ms); const c = new AbortController(); setTimeout(() => c.abort(new DOMException('timeout', 'TimeoutError')), 50); return c.signal; };
  let r;
  try {
    r = await Promise.race([w.pass({ item: 'pass:7d', requestId: q }, bearer(U)), new Promise(res => setTimeout(() => res('hung'), 3000))]);
  } finally { AbortSignal.timeout = real; }
  ok('A23a 送資格與確認都不回：3 秒內結束 → 503 grant_pending、紀錄放回 pending、點數扣一次（餘額 300）、沒退點',
    r !== 'hung' && r.status === 503 && r.json.error === 'grant_pending' && J(passRows(w, U).map(x => x.state)) === '["pending"]' && balance(w, U) === 300,
    J({ r, rcLog, rows: passRows(w, U) }));
  ok('A23b 這一發對 RevenueCat 的每一發（讀、送）都帶 AbortSignal；要的逾時每段 ≤ 30 秒、全部加起來（含拿租約前那次讀）< 租約 120 秒',
    rcSig.length >= 3 && rcSig.every(Boolean) && asked.length >= 2 && asked.every(ms => ms > 0 && ms <= 30e3) && asked.reduce((a, b) => a + b, 0) < 120e3,
    J({ rcSig, asked }));
});

// ═══ B：島民許願 ═════════════════════════════════════════════════════════════
const W1 = ['scene:tainan-line', 'scene:neiwan', 'scene:badouzi', 'scene:qingshui'];
await attempt('B1', async () => {
  const U = 'uid-b1-wisher', V = 'uid-b1-second';
  const w = world({ seed: account(U) + points(U, 500) + account(V) + points(V, 500) });
  const q = rid();
  const r = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 3, requestId: q }, bearer(U));
  const expWish = (nw, mineNw) => ({ round: 'wish-1', from: '2026-12-31', to: null, open: true, votePoints: 50, maxVotes: 100,
    cands: W1.map(id => ({ id, votes: id === 'scene:neiwan' ? nw : 0, mine: id === 'scene:neiwan' ? mineNw : 0 })), mine: mineNw, winner: null, launch: null });
  ok('B1a 投 3 票給內灣：200 { ok, round wish-1, cand, votes 3, cost 150, balance 350, wish：四個候選、內灣 3 票、自己 3 票、開著、沒有截止日 }',
    r.status === 200 && same(r.json, { ok: true, round: 'wish-1', cand: 'scene:neiwan', votes: 3, cost: 150, balance: 350, wish: expWish(3, 3) }), J(r));
  const l = ledger(w, U).filter(x => x.kind === 'redeem');
  ok('B1b 帳本一列：id wish|wish-1|scene:neiwan|<uid>.<requestId>、delta -150、day 2027-01-05；票一列 n 3',
    same(l, [{ id: `wish|wish-1|scene:neiwan|${U}.${q}`, kind: 'redeem', delta: -150, ref: `${U}.${q}`, day: '2027-01-05', unit: 'point' }]) &&
      same(votes(w, U), [{ ref: `${U}.${q}`, round: 'wish-1', cand: 'scene:neiwan', n: 3 }]), J({ l, v: votes(w, U) }));
  const again = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 3, requestId: q }, bearer(U));
  const diffN = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 4, requestId: q }, bearer(U));
  const diffC = await w.vote({ round: 'wish-1', cand: 'scene:badouzi', votes: 3, requestId: q }, bearer(U));
  ok('B2 同一個 requestId 重送同一份：200 同一份（不重扣）；拿去投別的票數、別的候選：409 conflict；帳本仍一列',
    again.status === 200 && again.json.balance === 350 && again.json.cost === 150 && diffN.status === 409 && diffN.json.error === 'conflict' &&
      diffC.status === 409 && diffC.json.error === 'conflict' && ledger(w, U).filter(x => x.kind === 'redeem').length === 1, J({ again, diffN, diffC }));
  await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 2, requestId: rid() }, bearer(V));
  await w.vote({ round: 'wish-1', cand: 'scene:badouzi', votes: 1, requestId: rid() }, bearer(V));
  await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid() }, bearer(U));
  const me = await w.me(U), dev = await w.meDev('dev-b1-0000001');
  const c = me.json.wish.cands;
  ok('B3 兩個人投完：U 的錢包 內灣 6 票（3＋2＋1）、自己 4、八斗子 1 票、自己 0、mine 合計 4；沒登入的裝置看得到票數、自己一律 0',
    me.status === 200 && c.find(x => x.id === 'scene:neiwan').votes === 6 && c.find(x => x.id === 'scene:neiwan').mine === 4 &&
      c.find(x => x.id === 'scene:badouzi').votes === 1 && c.find(x => x.id === 'scene:badouzi').mine === 0 && me.json.wish.mine === 4 &&
      dev.json.wish.cands.find(x => x.id === 'scene:neiwan').votes === 6 && dev.json.wish.mine === 0, J({ me: me.json.wish, dev: dev.json.wish }));
});
await attempt('B4', async () => {
  const U = 'uid-b4-wisher';
  const w = world({ seed: account(U) + points(U, 500) });
  const v = (body, env) => w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid(), ...body }, bearer(U), env);
  const st = {
    noAuth: await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid() }),
    cand: await v({ cand: 'scene:shifen' }), round: await v({ round: 'wish-9' }), v0: await v({ votes: 0 }), v101: await v({ votes: 101 }),
    vFrac: await v({ votes: 1.5 }), vStr: await v({ votes: '3' }), poor: await v({ votes: 11 }), before: await v({}, { BOUNTY_NOW: String(tpe('2026-12-30')) }),
    paused: await v({}, { BOUNTY_WRITES: 'off' }), badReq: await v({ requestId: 'x' }),
  };
  const s = Object.fromEntries(Object.entries(st).map(([k, x]) => [k, `${x.status} ${x.json && x.json.error}`]));
  ok('B4a 錯誤碼：沒帶 Bearer 401 auth_required；不是這一期的候選、不存在的期 400 unknown_cand；票數 0／101／1.5／字串 400 bad_votes；' +
    '11 票（550 點）409 not_enough；開跑前一天 409 wish_closed；寫入總閘關 503 bounty_paused；壞 requestId 400 bad_request_id',
    same(s, { noAuth: '401 auth_required', cand: '400 unknown_cand', round: '400 unknown_cand', v0: '400 bad_votes', v101: '400 bad_votes', vFrac: '400 bad_votes',
      vStr: '400 bad_votes', poor: '409 not_enough', before: '409 wish_closed', paused: '503 bounty_paused', badReq: '400 bad_request_id' }), J(s));
  ok('B4b not_enough 帶 { cost 550, balance 500 }、wish_closed 帶 { from 2026-12-31, to null }；以上都沒扣點、沒有票',
    same(st.poor.json, { error: 'not_enough', cost: 550, balance: 500 }) && same(st.before.json, { error: 'wish_closed', from: '2026-12-31', to: null }) &&
      balance(w, U) === 500 && votes(w, U).length === 0, J({ poor: st.poor.json, before: st.before.json }));
  const w2 = world({ rules: without('wish'), seed: account(U) + points(U, 500) });
  const off = await w2.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid() }, bearer(U));
  const me = await w2.me(U);
  ok('B4c 規則檔沒有 wish：投票 409 wish_closed、錢包沒有 wish 欄', off.status === 409 && off.json.error === 'wish_closed' && me.status === 200 && !('wish' in me.json), J({ off, keys: Object.keys(me.json) }));
});
await attempt('B5', async () => {
  // 兩期：第 1 期 12/31～1/10；第 2 期 1/11 起，候選台南沿線、八斗子、內灣（再一次）。
  // 1/5 投票時規則檔還沒開票（rulesOpen）；1/11 之後主線補上「內灣選上、1/20 上架」（rulesDone，1/15 起的每一發都帶這份）。
  const U = 'uid-b5-wisher', V = 'uid-b5-nonvote';
  const rounds = [{ id: 'wish-1', from: '2026-12-31', to: '2027-01-10', cands: W1 },
    { id: 'wish-2', from: '2027-01-11', cands: ['scene:tainan-line', 'scene:badouzi', 'scene:neiwan'] }];
  const rulesOpen = withChips({ wish: { ...RULES.chips.wish, rounds } });
  const done = assetsOf(withChips({ wish: { ...RULES.chips.wish, rounds: [{ ...rounds[0], winner: 'scene:neiwan', launch: '2027-01-20' }, rounds[1]] } }));
  const w = world({ rules: rulesOpen, seed: account(U) + points(U, 1000) + account(V) + points(V, 1000) });
  await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 5, requestId: rid() }, bearer(U));
  await w.vote({ round: 'wish-1', cand: 'scene:tainan-line', votes: 4, requestId: rid() }, bearer(U));
  await w.vote({ round: 'wish-1', cand: 'scene:badouzi', votes: 1, requestId: rid() }, bearer(V));
  const j15 = { BOUNTY_NOW: String(tpe('2027-01-15')), ASSETS: done };
  const late = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid() }, bearer(U), j15);
  ok('B5a 第 1 期截止後投第 1 期：409 wish_closed { from 2026-12-31, to 2027-01-10 }',
    late.status === 409 && same(late.json, { error: 'wish_closed', from: '2026-12-31', to: '2027-01-10' }), J(late));
  const me = await w.me(U, j15);
  const c = Object.fromEntries(me.json.wish.cands.map(x => [x.id, [x.votes, x.mine]]));
  ok('B5b 1/15 錢包是第 2 期、開著：台南沿線 4 票（第 1 期沒選上、留下來）、八斗子 1 票、內灣 0 票（第 1 期選上了、重算）',
    me.json.wish.round === 'wish-2' && me.json.wish.open === true && same(c, { 'scene:tainan-line': [4, 4], 'scene:badouzi': [1, 0], 'scene:neiwan': [0, 0] }), J(me.json.wish));
  ok('B5c 上架日（1/20）以前：投給內灣的人還沒拿到', !items(w, U).some(x => x.item === 'scene:neiwan'), J(items(w, U)));
  const nv = await w.vote({ round: 'wish-2', cand: 'scene:tainan-line', votes: 1, requestId: rid() }, bearer(U), j15);
  ok('B5d 第 2 期投台南沿線 1 票：回應的票數 5（4＋1）', nv.status === 200 && nv.json.wish.cands.find(x => x.id === 'scene:tainan-line').votes === 5, J(nv.json && nv.json.wish));
  const j20 = { BOUNTY_NOW: String(tpe('2027-01-20')), ASSETS: done };
  const m1 = await w.me(U, j20), m2 = await w.me(V, j20), m3 = await w.me(U, { BOUNTY_NOW: String(tpe('2027-01-21')), ASSETS: done });
  ok('B5e 1/20 上架：投過內灣的人讀錢包就拿到（items 有 scene:neiwan、garage_items cost 0）；沒投的人沒有；再讀一次仍一列',
    m1.json.items.some(x => x.item === 'scene:neiwan') && same(items(w, U), [{ item: 'scene:neiwan', cost: 0 }]) &&
      !m2.json.items.some(x => x.item === 'scene:neiwan') && items(w, V).length === 0 && m3.json.items.filter(x => x.item === 'scene:neiwan').length === 1,
    J({ u: m1.json.items, v: m2.json.items, rows: items(w, U) }));
});

// B6、B7：主線伺服器複審（12-08 晚）的 C 項——開票之後那一期一律截止。
await attempt('B6', async () => {
  const U = 'uid-b6-wisher', V = 'uid-b6-voted01';
  const rules = withChips({ wish: { ...RULES.chips.wish, rounds: [
    { id: 'wish-1', from: '2026-12-31', to: '2027-01-31', cands: W1, winner: 'scene:neiwan', launch: '2027-02-10' }] } });
  const w = world({ rules, seed: account(U) + points(U, 500) + account(V) + points(V, 500) });
  const r = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid() }, bearer(U));
  const me = await w.me(U);
  ok('B6a 那一期已補 winner（to 1/31 還沒到）：投票 409 wish_closed { from, to }、沒扣點、沒有票；錢包 open false',
    r.status === 409 && same(r.json, { error: 'wish_closed', from: '2026-12-31', to: '2027-01-31' }) && balance(w, U) === 500 && votes(w, U).length === 0 &&
      me.json.wish.open === false, J({ r, wish: me.json && me.json.wish }));
  const launched = await w.me(U, { BOUNTY_NOW: String(tpe('2027-02-10')) });
  ok('B6b 上架日：開票後想補投 1 票（50 點）換場景的人拿不到', launched.status === 200 && !launched.json.items.some(x => x.item === 'scene:neiwan'), J(launched.json && launched.json.items));
});
await attempt('B7', async () => {
  const U = 'uid-b7-wisher';
  const base = WISH1, r0 = base.rounds[0];
  const noTo = { ...base, rounds: [{ ...r0, winner: 'scene:neiwan', launch: '2027-02-10' }] };
  const openThenNext = { ...base, rounds: [{ ...r0 }, { id: 'wish-2', from: '2027-03-01', cands: ['scene:badouzi'] }] };
  const overlap = { ...base, rounds: [{ ...r0, to: '2027-03-05' }, { id: 'wish-2', from: '2027-03-01', cands: ['scene:badouzi'] }] };
  const fine = { ...base, rounds: [{ ...r0, to: '2027-02-28', winner: 'scene:neiwan', launch: '2027-03-10' }, { id: 'wish-2', from: '2027-03-01', cands: ['scene:badouzi'] }] };
  ok('B7a 規則檔格式（wishRule）：有 winner 沒有 to → null；前一期沒寫 to 又接了下一期 → null；前一期 to 壓到下一期 from → null；' +
    '[對照] 前一期有 to、winner、下一期接在後面 → 合格；第 1 期定案的規則（fixtures）→ 合格；正式規則檔有 chips.wish 時它也要合格（這一發沒帶＝許願藏起來）',
    wishRule({ wish: noTo }) === null && wishRule({ wish: openThenNext }) === null && wishRule({ wish: overlap }) === null &&
      wishRule({ wish: fine }) !== null && wishRule({ wish: WISH1 }) !== null && (!('wish' in RULES0.chips) || wishRule(RULES0.chips) !== null));
  const w = world({ rules: withChips({ wish: noTo }), seed: account(U) + points(U, 500) });
  const r = await w.vote({ round: 'wish-1', cand: 'scene:neiwan', votes: 1, requestId: rid() }, bearer(U));
  ok('B7b 用「有 winner 沒有 to」那份規則：投票 409 wish_closed、沒扣點（整個許願當成關著）', r.status === 409 && r.json.error === 'wish_closed' && balance(w, U) === 500, J(r));
});

// ═══ C：開賣期間 ═════════════════════════════════════════════════════════════
await attempt('C1', async () => {
  const A = 'dev-c1-0000001', B = 'dev-c1-0000002';
  // 正式規則檔這一發已列 spring-2027；沒列也照樣測。sale 只留春節這一項（正式規則檔的其他限定品會變，C1b 比的是整個 sale 欄）
  const rules = withChips({ scenes: [...new Set([...RULES.chips.scenes, 'spring-2027'])], sale: { 'spring-2027': RULES.chips.sale['spring-2027'] } });
  const w = world({ rules, seed: points(A, 1000) + points(B, 1000) });
  const before = await w.redeem({ actor: A, scene: 'spring-2027', requestId: rid() });
  ok('C1a 1/5 換春節場景（1/20 開賣）：409 not_on_sale { from 2027-01-20, to 2027-02-14 }、沒扣點',
    before.status === 409 && same(before.json, { error: 'not_on_sale', from: '2027-01-20', to: '2027-02-14' }) && balance(w, A) === 1000, J(before));
  const me = await w.meDev(A);
  ok('C1b 錢包 sale：{ spring-2027: { from, to, needStamps [], open false, stampsOk true } }',
    same(me.json.sale, { 'spring-2027': { from: '2027-01-20', to: '2027-02-14', needStamps: [], open: false, stampsOk: true } }), J(me.json.sale));
  const inWin = await w.redeem({ actor: A, scene: 'spring-2027', requestId: rid() }, {}, { BOUNTY_NOW: String(tpe('2027-02-14', 23)) });
  ok('C1c 2/14 23:00（最後一天，含尾）：200 解鎖', inWin.status === 200 && inWin.json.unlocked.some(x => x.scene === 'spring-2027'), J(inWin));
  const after = await w.redeem({ actor: B, scene: 'spring-2027', requestId: rid() }, {}, { BOUNTY_NOW: String(tpe('2027-02-15', 8)) });
  const keep = await w.redeem({ actor: A, scene: 'spring-2027', requestId: rid() }, {}, { BOUNTY_NOW: String(tpe('2027-02-15', 8)) });
  const meA = await w.meDev(A, { BOUNTY_NOW: String(tpe('2027-02-15', 8)) });
  ok('C1d 2/15 08:00：沒換過的人 409 not_on_sale；已經換到的人再換 409 already（already 優先）、錢包 unlocked 照列（期間外永遠保留）',
    after.status === 409 && after.json.error === 'not_on_sale' && keep.status === 409 && keep.json.error === 'already' &&
      meA.json.unlocked.some(x => x.scene === 'spring-2027') && meA.json.sale['spring-2027'].open === false, J({ after, keep }));
});
await attempt('C2', async () => {
  const A = 'dev-c2-0000001';
  const rules = withChips({ sale: { 'train:ct250': { from: '2027-01-01', needStamps: ['line-pingxi'] }, 'train:dr3000': { to: '2026-12-31' } } });
  const w = world({ rules, seed: points(A, 1000) });
  const r1 = await w.collect({ actor: A, item: 'train:ct250', requestId: rid() });
  const r2 = await w.collect({ actor: A, item: 'train:dr3000', requestId: rid() });
  ok('C2a 換車款：章不夠 409 stamp_required { stamps [line-pingxi] }；只寫 to 而且過了 409 not_on_sale { from null, to 2026-12-31 }；都沒扣點',
    r1.status === 409 && same(r1.json, { error: 'stamp_required', stamps: ['line-pingxi'] }) &&
      r2.status === 409 && same(r2.json, { error: 'not_on_sale', from: null, to: '2026-12-31' }) && balance(w, A) === 1000, J({ r1, r2 }));
  w.db.exec(rides(A, [['2027-01-02', '4101', 'tra_sched', '-', 'PINGXI']]));
  const me = await w.meDev(A);
  const r3 = await w.collect({ actor: A, item: 'train:ct250', requestId: rid() });
  ok('C2b 蓋到平溪線章之後：錢包 stampsOk true、換得到（200、balance 850）',
    me.json.sale['train:ct250'].stampsOk === true && me.json.sale['train:ct250'].open === true && r3.status === 200 && balance(w, A) === 850, J({ sale: me.json.sale, r3 }));
});
await attempt('C3', async () => {
  const A = 'dev-c3-0000001';
  const rules = withChips({ sale: { 'train:dr3000': { from: '2027-02-01' } } });
  const tc4 = [['2027-01-01', '1', 'tra_sched', '自強(3000障)', ''], ['2027-01-02', '2', 'tra_sched', '自強(普,障)', ''],
    ['2027-01-03', '3', 'tra_sched', '自強(PP障)', ''], ['2027-01-04', '4', 'tra_sched', '自強(太,障)', '']];
  const w = world({ rules, seed: rides(A, tc4) });
  const r = await w.claim({ actor: A, set: 'tc4', item: 'train:dr3000', requestId: rid() });
  const r2 = await w.claim({ actor: A, set: 'tc4', item: 'train:ct250', requestId: rid() });
  ok('C3 自強四款蓋滿、挑還沒開賣的那一款：409 not_on_sale { from 2027-02-01, to null }；[對照] 挑另一款 200',
    r.status === 409 && same(r.json, { error: 'not_on_sale', from: '2027-02-01', to: null }) && r2.status === 200, J({ r, r2 }));
});

// ═══ D：路線章、送指定款、判定寫線、回補 ═════════════════════════════════════
await attempt('D1', async () => {
  const A = 'dev-d1-0000001';
  const w = world({ seed: rides(A, [['2027-01-01', '1', 'tra_sched', '-', 'PINGXI'], ['2027-01-02', '2', 'tra_sched', '-', 'SHENAO,宜蘭線,PINGXI'],
    ['2027-01-03', '3', 'tra_sched', '-', '-'], ['2027-01-03', '4', 'tra_sched', '-', ''], ['2027-01-04', '5', 'thsr_sched', '700T', 'PINGXI']]) });
  const me = await w.meDev(A);
  ok('D1 錢包 stamps.cars：車種章在前（700T）、路線章照規則檔順序接在後面——平溪 2 次（first 1/1 車次 1）、深澳 1 次；直通車兩條線都算；' +
    "lines 是 '-'／空字串的不蓋；高鐵那一趟的 PINGXI 不算（系統不同）",
    same(me.json.stamps.cars, [{ id: '700t', n: 1, first: { day: '2027-01-04', train: '5' } }, { id: 'line-pingxi', n: 2, first: { day: '2027-01-01', train: '1' } },
      { id: 'line-shenao', n: 1, first: { day: '2027-01-02', train: '2' } }]), J(me.json.stamps));
});
await attempt('D2', async () => {
  const A = 'dev-d2-0000001', B = 'dev-d2-0000002';
  const five = ['PINGXI', 'SHENAO', 'NEIWAN', 'LIUJIA', 'JIJI'].map((ln, i) => [`2027-01-0${i + 1}`, String(i + 1), 'tra_sched', '-', ln]);
  const w = world({ seed: rides(A, five) + rides(B, five.slice(0, 4)) + points(A, 1000) });
  const bad = await w.claim({ actor: A, set: 'branch5', item: 'train:dr3000', requestId: rid() });
  const short = await w.claim({ actor: B, set: 'branch5', requestId: rid() });
  ok('D2a 帶別款 400 unknown_item；只蓋四章 409 incomplete',
    bad.status === 400 && bad.json.error === 'unknown_item' && short.status === 409 && short.json.error === 'incomplete', J({ bad, short }));
  const q = rid();
  const r = await w.claim({ actor: A, set: 'branch5', requestId: q });
  ok('D2b 五章蓋滿、不帶 item：200 { ok, set branch5, item train:ck101 }、items 有 CK101、garage_items cost 0、帳本一列 delta 0（不扣點，餘額 1000）',
    r.status === 200 && r.json.set === 'branch5' && r.json.item === 'train:ck101' && r.json.items.some(x => x.item === 'train:ck101') &&
      same(items(w, A), [{ item: 'train:ck101', cost: 0 }]) && balance(w, A) === 1000 &&
      same(ledger(w, A).filter(x => x.kind === 'redeem').map(x => [x.id, x.delta]), [[`stampset|branch5|train:ck101|${A}.${q}`, 0]]), J({ r, items: items(w, A) }));
  const twice = await w.claim({ actor: A, set: 'branch5', item: 'train:ck101', requestId: rid() });
  const buy = await w.collect({ actor: A, item: 'train:ck101', requestId: rid() });
  const me = await w.meDev(A);
  ok('D2c 再領一次 409 claimed；CK101 拿點數換 400 unknown_item（不在價目表）；錢包 claimed 有 branch5',
    twice.status === 409 && twice.json.error === 'claimed' && buy.status === 400 && buy.json.error === 'unknown_item' && me.json.stamps.claimed.includes('branch5'), J({ twice, buy }));
});
await attempt('D3', async () => {
  const U = 'uid-d3-rider01';
  const w = world({ seed: account(U) });
  const put = (ln, trainNo, t0, d0) => {
    const pts = []; for (let i = 0; i <= 700; i++) pts.push({ d: d0 + i * 20, t: t0 + i, v: 20 + Math.sin(i / 7) * 0.6, acc: 8 });
    for (let k = 0; k * 200 < pts.length; k++) w.db.prepare("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client) VALUES (?,?,?,?,?,0,?,?,NULL,?,'pending',?)")
      .run(`${U}.${trainNo}.${D4}.${ln}.${k}`, U, 'tra_sched', ln, trainNo, D4, J(pts.slice(k * 200, k * 200 + 200)), NOW - 3600e3 + k, J(APP));
  };
  put('PINGXI', '4711', 30000, 0);
  put('山線', '125', 40000, 0);
  await w.cron();
  const rows = w.db.prepare('SELECT train_no, lines FROM ride_log WHERE actor=? ORDER BY train_no').all(U).map(r => ({ ...r }));
  ok("D3 判定合格的兩班：ride_log.lines 寫這一趟 ok 的線——平溪線那班 'PINGXI'、山線那班 '山線'",
    same(rows, [{ train_no: '125', lines: '山線' }, { train_no: '4711', lines: 'PINGXI' }]), J(rows));
});
await attempt('D4', async () => {
  const U = 'uid-d4-backfil', DEV = 'dev-d4-merged01';
  const sample = (id, actor, ln, no, verdict, k0, k1) =>
    `INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client,kept_d0,kept_d1) VALUES ('${id}','${actor}','tra_sched','${ln}','${no}',0,'2026-11-20','[]',NULL,1,'${verdict}','{}',${k0},${k1});`;
  const seed = account(U) + `INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('${DEV}',NULL,0,'${U}',1);` +
    rides(U, [['2026-11-20', '1', 'tra_sched', '-', ''], ['2026-11-20', '2', 'tra_sched', '-', ''], ['2026-11-20', '3', 'tra_sched', '-', ''], ['2026-11-20', '4', 'tra_sched', '-', 'NEIWAN']]) +
    sample('s1a', U, '宜蘭線', '1', 'ok', 0, 5000) + sample('s1b', U, 'PINGXI', '1', 'ok', 0, 3000) + sample('s1c', U, 'SHENAO', '1', 'unusable', 0, 3000) +
    sample('s2a', DEV, 'JIJI', '2', 'ok', 100, 900) + sample('s3a', U, 'LIUJIA', '3', 'ok', 500, 500) + sample('s4a', U, 'PINGXI', '4', 'ok', 0, 100);
  const w = world({ seed });
  const sql = readFileSync('scripts/ride_lines_backfill.sql', 'utf8');
  w.db.exec(sql);
  const got = () => Object.fromEntries(w.db.prepare('SELECT train_no, lines FROM ride_log WHERE actor=?').all(U).map(r => [r.train_no, String(r.lines).split(',').sort().join(',')]));
  ok("D4a 回補：車次 1＝ok 的兩條線（PINGXI、宜蘭線；unusable 的 SHENAO 不算）、車次 2＝併進帳號的裝置的樣本（JIJI）、車次 3 收下範圍 0 公尺→'-'、車次 4 已經有值不動",
    same(got(), { 1: 'PINGXI,宜蘭線', 2: 'JIJI', 3: '-', 4: 'NEIWAN' }), J(got()));
  w.db.exec(sql);
  ok('D4b 重跑一次：結果不變', same(got(), { 1: 'PINGXI,宜蘭線', 2: 'JIJI', 3: '-', 4: 'NEIWAN' }), J(got()));
  const me = await w.me(U);
  ok('D4c 回補後的錢包：平溪 1、內灣 1、集集 1（路線章照補上的線蓋）',
    same(me.json.stamps.cars.map(x => [x.id, x.n]), [['line-pingxi', 1], ['line-neiwan', 1], ['line-jiji', 1]]), J(me.json.stamps.cars));
});

// ── 總結 ─────────────────────────────────────────────────────────────────
const pass = R.filter(r => r.p).length;
console.log(`\n${pass}/${R.length} 通過`);
process.exit(pass === R.length && R.length > 0 ? 0 : 1);
