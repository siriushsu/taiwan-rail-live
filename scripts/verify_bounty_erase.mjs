// 刪除指定錄程驗收：E＝收到來信用的工具（scripts/erase_rides.mjs），S＝本人在 App 自己刪（/api/bounty-erase）。離線：假 D1（真 SQLite），不碰正式庫。
// 看三件事：① 要刪的那幾趟每張表都找不到了；② 這個人其他的趟、點數餘額，和別的人，一列都沒動；③ 帳號頁照樣打得開。
// 跑法：node scripts/verify_bounty_erase.mjs
import { createHash } from 'node:crypto';
import { _bounty, _crowd } from '../worker.js';
import { openTestDb } from './d1_local.mjs';
import { readFileSync } from 'node:fs';
import { peopleOf, pickRides, eraseRides } from './erase_rides.mjs';
import { ridesOf, KEPT_FROM, KEPT_SQL, keptRows } from './bounty_erase_core.mjs';

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
let account = null;
globalThis.fetch = async u => {
  if (String(u).includes('identitytoolkit.googleapis.com')) return new Response(JSON.stringify({ users: [{ localId: account }] }));
  throw new Error('offline: ' + u);
};
const R = [], ok = (n, p, msg = '') => { R.push(!!p); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const limiter = { limit: async () => ({ success: true }) };
const ASSETS = { fetch: async r => { try { return new Response(readFileSync(new URL('../data/' + new URL(typeof r === 'string' ? r : r.url).pathname.split('/').pop(), import.meta.url), 'utf8')); } catch { return new Response('', { status: 404 }); } } };
const ME = 'uid-erase-a-0123456789abcdef', DEV = 'device-erase-a-0123456789', OTHER = 'uid-erase-b-0123456789abcdef';
const NOW = Date.UTC(2027, 0, 20, 4);   // 離乘車日夠久：已經收不到上傳，不留記號也不留日期（近幾天的在 S 那一組）
const TABLES = ['bounty_samples', 'ride_log', 'chip_ledger', 'kv_blobs', 'tra_crowd_live', 'bounty_seg_contrib', 'bounty_claims', 'bounty_points', 'garage_items'];

function world() {
  const { db, DELAY_DB } = openTestDb(`INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('${ME}','${ME}',0,NULL,1),('${DEV}',NULL,0,'${ME}',1),('${OTHER}','${OTHER}',0,NULL,1);`);
  let n = 0;
  const run = (sql, ...p) => db.prepare(sql).run(...p);
  const chip = (actor, kind, delta, ref, day) => run("INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES (?,?,?,?,?,?,?,'point')", `${kind}|${ref}`, actor, kind, delta, ref, day, 5000);
  const ride = (actor, day, no, segs, at, { sys = 'tra_sched', refWho = actor, verdict = 'ok' } = {}) => {
    for (let i = 0; i < 3; i++) run("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,verdict_at,usable,usable_at) VALUES (?,?,?,'WL',?,0,?,?,?,?,?,?,?,?)",
      `rq.${++n}`, actor, sys, no, day, JSON.stringify([{ t: 30000 + i, d: 100 * i, v: 9, acc: 8 }]), JSON.stringify(segs.map(k => ({ key: k, d0: 0, d1: 1 }))), at, verdict, at, verdict === 'ok' ? 1 : null, at);
    if (verdict !== 'ok') return;
    run('INSERT INTO ride_log (actor,trip_date,train_no,sys,car,created_at,late) VALUES (?,?,?,?,?,?,0)', actor, day, no, sys, '', at);
    for (const k of segs) run('INSERT OR IGNORE INTO bounty_seg_contrib (seg_key,actor,first_ok_at) VALUES (?,?,?)', k, actor, at);
    if (sys === 'tra_sched') chip(actor, 'trip', 100, `${refWho}|${day}|${no}`, day);
  };
  // 本人：12/20 的 123（要刪；另有補差額、誤點加成、兩筆通行證加成、出錯記錄、即時位置），車次很像的 1234 與 12，隔天同車次的 123
  ride(ME, '2026-12-20', '123', ['A', 'B', 'C'], 100, { refWho: DEV });
  chip(ME, 'trip', 20, `${DEV}|2026-12-20|123|topup|120`, '2026-12-20');
  chip(ME, 'adjust', 30, `late|${ME}|2026-12-20|123|30`, '2026-12-20');
  chip(ME, 'adjust', 10, `plus|${DEV}|2026-12-20|123`, '2026-12-20');
  chip(ME, 'adjust', 3, `plus|late|${ME}|2026-12-20|123|30`, '2026-12-20');
  run("INSERT INTO kv_blobs (k,v,updated) VALUES (?,'1','x'),(?,'1','x'),(?,'1','x')", `bounty_verify_strike|${ME}|2026-12-20|123`, `bounty_verify_strike|${ME}|2026-12-20|1234`, `bounty_verify_strike|${OTHER}|2026-12-20|123`);
  for (const a of [ME, OTHER]) run('INSERT INTO tra_crowd_live (trip_date,train_no,rider,ln,d,t,v,acc,still_at,first_at) VALUES (?,?,?,?,1,1,1,8,1,1)', '2026-12-20', '123', createHash('sha256').update(a + '|2026-12-20').digest('hex').slice(0, 16), 'WL');
  ride(ME, '2026-12-20', '1234', ['C', 'D'], 200); ride(ME, '2026-12-20', '12', ['E'], 210); ride(ME, '2026-12-21', '123', ['F'], 300);
  ride(ME, '2026-12-22', '123', ['A'], 400, { verdict: 'suspect' });
  ride(ME, '2026-12-23', '727', ['G'], 500); ride(ME, '2026-12-23', '727', ['H'], 510, { sys: 'thsr_sched' });   // 同一天、同車次、兩個系統
  ride(DEV, '2026-12-19', '55', ['K'], 90);                                                                         // 還掛在裝置名下的一趟
  chip(ME, 'adjust', 900, `thanks|${ME}`, '2026-12-25'); chip(ME, 'trip', 77, `${ME}|2026-11-01|999`, '2026-11-01');   // 謝禮；只剩帳本列的一趟
  run("INSERT INTO garage_items (actor,item,cost,created_at) VALUES (?,'x',0,1)", ME);
  for (const a of [ME, OTHER]) run("INSERT INTO bounty_claims (id,actor,seg_key,train_kind,dir,kind,slot,points_locked,claimed_at,expires_at) VALUES (?,?,'A','x',0,'line','x',1,1,1)", 'c' + a, a);
  ride(OTHER, '2026-12-20', '123', ['A', 'B', 'C'], 150);
  const query = async (sql, params = []) => (await DELAY_DB.prepare(sql).bind(...params).all()).results;
  const all = t => db.prepare(`SELECT * FROM ${t}`).all().map(r => JSON.stringify(r)).sort();
  return { db, query, snap: () => Object.fromEntries(TABLES.map(t => [t, all(t)])), get: (sql, ...p) => db.prepare(sql).get(...p),
    me: async who => { account = who; const r = await _bounty.bountyMe(new Request('https://railisland.tw/api/bounty-me?rides=1', { headers: { 'cf-connecting-ip': '203.0.113.9', Authorization: 'Bearer t' } }), { DELAY_DB, ASSETS, BOUNTY_LIMITER: limiter, AUTH_LIMITER: limiter, FIREBASE_WEB_API_KEY: 'k' }); return { status: r.status, ...(await r.json()) }; } };
}
const minus = (a, b) => { const c = [...b]; return a.filter(x => { const i = c.indexOf(x); if (i < 0) return true; c.splice(i, 1); return false; }); };
const sum = (w, a) => w.get('SELECT SUM(delta) AS n FROM chip_ledger WHERE actor=?', a).n;
const throws = async f => { try { await f(); return ''; } catch (e) { return e.message; } };

{ // 刪一趟
  const w = world(), people = await peopleOf(w.query, ME), rides = await ridesOf(w.query, people), s0 = w.snap(), pts = sum(w, ME), other0 = await w.me(OTHER);
  ok('E1 找得到帳號與併進來的裝置，列得出全部 9 趟（含裝置名下的、只剩帳本列的）', people.length === 2 && rides.length === 9 && rides.some(r => r.train === '55') && rides.some(r => r.train === '999'), String(rides.length));
  ok('E2 給的是併掉的裝置，也會找回帳號', (await peopleOf(w.query, DEV))[0] === ME);
  const pick = pickRides(rides, [['2026-12-20', '123']]), dry = await eraseRides({ query: w.query, people, rides: pick, go: false });
  ok('E3 空跑一列都不動，數字對', JSON.stringify(w.snap()) === JSON.stringify(s0) && JSON.stringify(Object.values(dry.before)) === '[3,1,5,1,1,2]', JSON.stringify(dry.before));
  const r = await eraseRides({ query: w.query, people, rides: pick, go: true, now: NOW }), s1 = w.snap();
  ok('E4 正式刪完，讀回每張表都歸零', r.ok && Object.values(r.after).every(n => n === 0), JSON.stringify(r.after));
  ok('E5 點數餘額不變', sum(w, ME) === pts, String(pts));
  const lost = TABLES.flatMap(t => minus(s0[t], s1[t]).map(x => [t, x])), born = TABLES.flatMap(t => minus(s1[t], s0[t]).map(x => [t, x]));
  const mine = x => x.includes(ME) || x.includes(createHash('sha256').update(ME + '|2026-12-20').digest('hex').slice(0, 16));
  ok('E6 不見的列全是本人那一趟的，別人與別趟一列都沒動', lost.length === 14 && lost.every(([t, x]) => mine(x) && (t === 'bounty_seg_contrib' || (x.includes('2026-12-20') && /"123"|\|123["|]/.test(x)))), `少 ${lost.length} 列`);
  ok('E7 帳本改成不記名的列：找不到日期、車次、原本的入帳時間', born.filter(([t]) => t === 'chip_ledger').length === 5 && born.filter(([t]) => t === 'chip_ledger').every(([, x]) => { const c = JSON.parse(x); return /^erased\|[0-9a-f]{24}$/.test(c.ref) && /^adjust\|erased\|[0-9a-f]{24}$/.test(c.id) && c.day === null && c.created_at === NOW && c.kind === 'adjust'; }));
  const contrib = k => w.get('SELECT first_ok_at AS n FROM bounty_seg_contrib WHERE actor=? AND seg_key=?', ME, k)?.n;
  ok('E8 只有這趟走過的路段不再掛名（判定不合格的趟不算走過）；別趟也走過的留著，時間改成那一趟的', contrib('A') === undefined && contrib('B') === undefined && contrib('C') === 200 && contrib('D') === 200);
  const me = await w.me(ME), has = (d, no) => me.trips.some(x => x.tripDate === d && x.trainNo === no);
  ok('E9 帳號頁打得開：這一趟不見了，同一天很像的車次與隔天同車次都還在', me.status === 200 && !has('2026-12-20', '123') && has('2026-12-20', '1234') && has('2026-12-20', '12') && has('2026-12-21', '123'), `${me.trips?.length} 趟`);
const other1 = await w.me(OTHER), rest = x => JSON.stringify({ ...x, firsts: null });
  ok('E10 別人的帳號頁只有「第一位」會變（本人讓出的三段輪到下一位，同刪帳號），其餘逐字相同', other0.status === 200 && other0.trips.length === 1 && rest(other0) === rest(other1) && other0.firsts.length === 0 && other1.firsts.length === 3, JSON.stringify(other1.firsts).slice(0, 120));
  ok('E11 再跑一次會說找不到這一趟，不會亂刪', /找不到/.test(await throws(async () => pickRides(await ridesOf(w.query, people), [['2026-12-20', '123']]))));
}
{ // 中途斷線再重跑
  let bad = 0;
  for (let k = 1; k <= 8; k++) {
    const w = world(), people = await peopleOf(w.query, ME), pts = sum(w, ME); let n = 0;
    const flaky = async (sql, p) => { if (/^(DELETE|UPDATE|INSERT)/.test(sql) && ++n === k) throw new Error('斷線'); return w.query(sql, p); };
    const go = async q => eraseRides({ query: q, people, rides: pickRides(await ridesOf(w.query, people), [['2026-12-20', '123']]), go: true, now: NOW });
    const cut = await throws(() => go(flaky)), r = await go(w.query);
    if (cut !== '斷線' || !r.ok || sum(w, ME) !== pts || w.get("SELECT COUNT(*) AS n FROM bounty_seg_contrib WHERE actor=? AND seg_key IN ('A','B')", ME).n) bad++;
  }
  ok('E12 八個寫入步驟各斷一次再重跑，都刪得乾淨、點數不變', bad === 0, `${bad} 個不對`);
}
{ // 挑錯的防呆與兩個系統
  const w = world(), people = await peopleOf(w.query, ME), rides = await ridesOf(w.query, people);
  ok('E13 同一天同車次搭過兩個系統，沒寫系統就停手', /兩個系統/.test(await throws(async () => pickRides(rides, [['2026-12-23', '727']]))));
  await eraseRides({ query: w.query, people, rides: pickRides(rides, [['2026-12-23', '727', 'thsr_sched']]), go: true });
  ok('E14 寫了高鐵就只刪高鐵那趟，台鐵同車次還在', w.get("SELECT COUNT(*) AS n FROM bounty_samples WHERE train_no='727' AND sys='tra_sched'").n === 3 && w.get("SELECT COUNT(*) AS n FROM bounty_samples WHERE sys='thsr_sched'").n === 0);
  ok('E15 查無此人、空清單、形狀不對都停手', /沒有這個人/.test(await throws(() => peopleOf(w.query, 'uid-nobody-0123456789abcdef'))) && !!(await throws(async () => pickRides(rides, []))) && !!(await throws(() => peopleOf(w.query, "x' OR 1"))));
}
{ // 全部刪
  const w = world(), people = await peopleOf(w.query, ME), pts = sum(w, ME), o = w.snap(), r = await eraseRides({ query: w.query, people, rides: pickRides(await ridesOf(w.query, people), 'all'), go: true, all: true }), s = w.snap();
  const left = [...s.bounty_samples, ...s.ride_log, ...s.bounty_seg_contrib, ...s.bounty_claims].filter(x => x.includes(ME) || x.includes(DEV)).length;
  ok('E16 全部刪：四張表都沒有這個人，帳本沒有任何乘車日，點數、謝禮與兌換的東西都在', r.ok && left === 0 && !w.get("SELECT 1 AS x FROM chip_ledger WHERE actor=? AND kind='trip'", ME) && sum(w, ME) === pts && w.get('SELECT COUNT(*) AS n FROM chip_ledger WHERE ref=?', `thanks|${ME}`).n === 1 && s.garage_items.length === 1 && (await w.me(ME)).status === 200, `剩 ${left}`);
  ok('E17 全部刪：別人的列一列都沒少', TABLES.every(t => minus(o[t].filter(x => x.includes(OTHER)), s[t]).length === 0));
}

// ═══ S：本人自己刪。上傳、判定、刪除都走真的端點；線、規則與時鐘釘死（台北 2026-07-29 10:00，每日上限讀正式規則檔）═══
const J = JSON.stringify, D27 = '2026-07-27', D28 = '2026-07-28', OLD = '2026-07-10', T29 = Date.parse('2026-07-29T02:00:00Z');
const RULES0 = JSON.parse(readFileSync(new URL('../data/bounty_rules.json', import.meta.url), 'utf8')), RULES = { ...RULES0, chips: { ...RULES0.chips, plusBonusPct: 0, events: [] } }, CAP = RULES.chips.dailyChipCap;
const LINE = { sys: 'tra_sched', lnId: '山線', name: '山線', stations: Array.from({ length: 60 }, (_, i) => ({ name: 'S' + i, d: i * 10 })) };
const app = { platform: 'ios', app: '2.2.3', simulator: false };
function live() {
  const { db, DELAY_DB } = openTestDb(`INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('${ME}','${ME}',0,NULL,1),('${DEV}',NULL,0,'${ME}',1),('${OTHER}','${OTHER}',0,NULL,1);`);
  const assets = { fetch: async r => { const u = String((r && r.url) || r); return new Response(u.includes('bounty_units') ? J({ generatedAt: 1, schedDate: D28, units: [], lines: { 'tra_sched|山線': LINE } }) : u.includes('bounty_rules') ? J(RULES)
    : u.includes('tra_widget_schedule') ? J({ stations: [], trains: [], dates: {} }) : u.includes('tra_station_info') ? '{}' : '', { status: /bounty_(units|rules)|tra_(widget_schedule|station_info)/.test(u) ? 200 : 404 }); } };
  const env = { DELAY_DB, ASSETS: assets, BOUNTY_LIMITER: limiter, AUTH_LIMITER: limiter, FIREBASE_WEB_API_KEY: 'k', BOUNTY_NOW: String(T29) };
  const call = async (fn, path, { uid, body, method = 'POST', env: over = {} }) => {
    account = uid || null; _bounty.bountyResetMemCaches();
    const r = await fn(new Request('https://railisland.tw/api/' + path, { method, headers: { 'cf-connecting-ip': '203.0.113.9', ...(uid && { Authorization: 'Bearer t' }) }, ...(body !== undefined && { body: typeof body === 'string' ? body : J(body) }) }), { ...env, ...over });
    return { status: r.status, ...(await r.json()) };
  };
  const get = (sql, ...p) => db.prepare(sql).get(...p);
  return { db, env, get, n: (sql, ...p) => Number(get(sql, ...p).n),
    // 一趟：每秒 40 公尺、照批次走 /api/bounty-submit
    ride: async (actor, no, { sec = 900, day = D28, t0 = 30000, tag = '' } = {}) => {
      const out = [];
      for (let i = 0, k = 0; i < sec; i += 200, k++) out.push(await call(_bounty.bountySubmit, 'bounty-submit', { uid: actor === OTHER ? OTHER : null, body: { actor, client: app, requestId: `req-${no}-${day}-${tag}${k}`.padEnd(20, '0'), sys: 'tra_sched', lnId: '山線', trainNo: no, tripDate: day, dir: 0,
        samples: Array.from({ length: Math.min(200, sec - i + 1) }, (_, j) => ({ d: (i + j) * 40, t: t0 + i + j, v: 40 + Math.sin((i + j) / 7) * 0.6, acc: 8 })) } }));
      return out;
    },
    cron: async (over = {}) => { _bounty.bountyResetMemCaches(); const r = await _bounty.bountyVerifyCron({ ...env, ...over }); await _bounty.bountyUsableCron(env); return r; },
    kept: () => db.prepare(KEPT_SQL).all(KEPT_FROM),
    erase: (o, body) => call(_bounty.bountyErase, 'bounty-erase', { ...o, body }),
    sum: who => Number(get('SELECT COALESCE(SUM(delta),0) AS n FROM chip_ledger WHERE actor=?', who).n),
    trace: (who, day, no) => ['bounty_samples', 'ride_log'].reduce((n, t) => n + Number(get(`SELECT COUNT(*) AS n FROM ${t} WHERE actor=? AND trip_date=? AND train_no=?`, who, day, no).n), 0) + Number(get('SELECT COUNT(*) AS n FROM chip_ledger WHERE actor=? AND instr(ref, ?) > 0', who, `|${day}|${no}`).n) };
}
const SOLO = 'install-erase-solo-01234567';
{
  const w = live();
  for (const a of [SOLO, OTHER]) { await w.ride(a, '123'); await w.ride(a, '125', { t0: 50000 }); }
  await w.ride(DEV, '123'); await w.ride(DEV, '127', { t0: 60000 });
  await w.cron();
  const pts = { solo: w.sum(SOLO), me: w.sum(ME), other: w.sum(OTHER) };
  ok('S0 [前提] 三個人都判定入帳了，裝置錄的記在帳號底下', pts.solo > 0 && pts.me > 0 && pts.other > 0 && w.trace(SOLO, D28, '123') === 7, J(pts) + ' ' + w.trace(SOLO, D28, '123'));
  const r = await w.erase({}, { actor: SOLO, trips: [[D28, '123', 'tra_sched']] });
  ok('S1 沒登入的裝置刪自己的一趟：軌跡、搭乘章、帳本都沒有這一趟，點數不變，別趟還在', r.status === 200 && r.erased === 1 && w.trace(SOLO, D28, '123') === 0 && w.sum(SOLO) === pts.solo && w.trace(SOLO, D28, '125') > 0, J(r));
  const again = await w.erase({}, { actor: SOLO, trips: [[D28, '123', 'tra_sched']] });
  ok('S2 再按一次一樣回成功，沒有東西被多刪', again.status === 200 && again.erased === 0 && w.trace(SOLO, D28, '125') > 0);
  const deny = [await w.erase({}, { actor: ME, trips: 'all' }), await w.erase({}, { actor: DEV, trips: 'all' })], cross = await w.erase({ uid: OTHER }, { actor: ME, trips: [[D28, '127', 'tra_sched']] });
  ok('S3 只知道別人的帳號或已併掉的裝置，沒有登入憑證刪不了；用別人的憑證只碰得到自己的', deny.every(x => x.status === 401) && cross.status === 200 && cross.erased === 0 && w.trace(ME, D28, '127') > 0 && w.trace(ME, D28, '123') > 0, J(deny.map(x => x.error)));
  const mine = await w.erase({ uid: ME }, { trips: [[D28, '123', 'tra_sched'], [D28, '999', 'tra_sched']] });
  ok('S4 登入後刪自己的一趟（含裝置錄的），清單裡不存在的略過，別人同一班車不受影響', mine.erased === 1 && w.trace(ME, D28, '123') === 0 && w.trace(ME, D28, '127') > 0 && w.trace(OTHER, D28, '123') === 7 && w.sum(ME) === pts.me && w.sum(OTHER) === pts.other, J(mine));

  const before = w.n('SELECT COUNT(*) AS n FROM bounty_samples'), back = [...await w.ride(SOLO, '123'), ...await w.ride(DEV, '123', { tag: 'x' })];
  await w.cron();
  ok('S5 刪掉的趟再傳一次：手機端收到成功（不會一直重送），伺服器不留、也不再給點', back.every(x => x.status === 200 && x.ok) && w.n('SELECT COUNT(*) AS n FROM bounty_samples') === before && w.sum(SOLO) === pts.solo && w.sum(ME) === pts.me);
  const other = await w.ride(SOLO, '123', { day: D27, tag: 'y' });
  ok('S6 [對照] 前一天的同一班車照收', other.every(x => x.status === 200) && w.n('SELECT COUNT(*) AS n FROM bounty_samples WHERE actor=? AND trip_date=?', SOLO, D27) === other.length);

  const mark = () => w.n("SELECT COUNT(*) AS n FROM kv_blobs WHERE k >= 'bounty_erased|' AND k < 'bounty_erased}'"), dated = () => w.n("SELECT COUNT(*) AS n FROM chip_ledger WHERE substr(ref,1,7)='erased|' AND day IS NOT NULL");
  const keys = w.db.prepare("SELECT k, v FROM kv_blobs WHERE k >= 'bounty_erased|' AND k < 'bounty_erased}'").all().map(J).join();
  const m0 = [mark(), dated()], sweep = async day => { await _crowd.crowdPrune(w.env, Date.parse(day + 'T04:23:00+08:00')); return [mark(), dated()]; };
  const m1 = await sweep('2026-08-04'), m2 = await sweep('2026-08-05');
  ok('S7 記號裡看不出是誰、哪一班；還收得到上傳的 7 天內留著，第 8 天的每日清理清掉，點數仍不變', m0[0] === 3 && m0[1] > 0 && !/123|erase-/.test(keys.replaceAll(D28, '')) && J(m1) === J(m0) && J(m2) === '[0,0]' && w.sum(SOLO) === pts.solo, J([m0, m1, m2]));
}
{ // 每日上限：刪掉已領滿的一趟，再錄同一天的別班，不能多領
  const w = live(); await w.ride(SOLO, '201', { sec: 14000, t0: 20000 }); await w.cron();
  const full = w.sum(SOLO); await w.erase({}, { actor: SOLO, trips: 'all' });
  await w.ride(SOLO, '203', { sec: 5000, t0: 40000 }); await w.cron();
  ok('S8 當天已領到上限，刪掉之後再錄同一天的別班也不會超過上限', full === CAP && w.sum(SOLO) === CAP && w.trace(SOLO, D28, '203') > 0 && w.trace(SOLO, D28, '201') === 0, `${full} → ${w.sum(SOLO)}，上限 ${CAP}`);
}
{ // 用上了才刪：還沒判定的先不刪、判定到一半的先不刪
  const w = live(), T = [[D28, '301', 'tra_sched']]; await w.ride(SOLO, '301');
  const early = [await w.erase({}, { actor: SOLO, trips: T }), await w.erase({}, { actor: SOLO, trips: 'all' })], still = w.trace(SOLO, D28, '301');
  await w.cron(); const pts = w.sum(SOLO); await w.ride(SOLO, '305', { t0: 60000 });
  const part = await w.erase({}, { actor: SOLO, trips: 'all' });
  ok('S9 還沒判定的趟先不刪（單趟與全部都一樣），判定入帳後才刪得掉；全部刪時只留下還沒判定的那趟', early.every(x => x.status === 200 && x.erased === 0 && x.waiting === 1) && still > 0 && pts > 0 &&
    part.erased === 1 && part.waiting === 1 && w.trace(SOLO, D28, '301') === 0 && w.trace(SOLO, D28, '305') > 0 && w.sum(SOLO) === pts, J([early, part]));
  w.db.prepare("UPDATE bounty_samples SET trip_date='2026-07-20'").run();
  ok('S9b 判定一直沒成功的趟，過了 7 天照樣刪得掉', (await w.erase({}, { actor: SOLO, trips: 'all' })).erased === 1 && w.n('SELECT COUNT(*) AS n FROM bounty_samples') === 0);
  const c = live(); await c.ride(SOLO, '307'); await c.cron();
  const seg = JSON.parse(c.get('SELECT segs FROM bounty_samples WHERE actor=? LIMIT 1', SOLO).segs)[0], claims = () => c.n('SELECT COUNT(*) AS n FROM bounty_claims WHERE actor=?', SOLO), credit = () => Number(c.get('SELECT points FROM bounty_points WHERE actor=?', SOLO).points), p0 = credit();
  c.db.prepare("INSERT INTO bounty_claims (id,actor,seg_key,train_kind,dir,kind,slot,points_locked,claimed_at,expires_at,status) VALUES ('lock',?,?,'自強',?,?,?,7,?,?,'open')").run(SOLO, seg.key, seg.dir, seg.kind, seg.slot || '', T29, T29 + 864e5);
  await c.ride(SOLO, '309', { t0: 60000 }); const h = await c.erase({}, { actor: SOLO, trips: 'all' }), c1 = claims(); await c.cron(); const p1 = credit(), g = await c.erase({}, { actor: SOLO, trips: 'all' });
  ok('S9c 全部刪時還有一趟沒判定完：接單鎖定的點數先留著，判定照鎖定的給；判完再刪就連認領一起刪掉', h.erased === 1 && h.waiting === 1 && c1 === 1 && p1 - p0 === 7 && g.erased === 1 && g.waiting === 0 && claims() === 0, J([h, c1, p1 - p0, g]));
  let bad = [], cuts = 0;
  for (let at = 1; at <= 12; at++) {
    const v = live(); await v.ride(SOLO, '303'); let n = 0, mid = null;
    const cut = async () => { if (++n === at) mid = await v.erase({}, { actor: SOLO, trips: 'all' }); }, raw = v.env.DELAY_DB;
    const hook = st => ({ st, bind: (...a) => hook(st.bind(...a)), ...Object.fromEntries(['run', 'first', 'all'].map(k => [k, async (...a) => { if (/^(INSERT|UPDATE|DELETE)/.test(st._sql)) await cut(); return st[k](...a); }])) });
    await v.cron({ DELAY_DB: { ...raw, prepare: q => hook(raw.prepare(q)), batch: async list => { await cut(); return raw.batch(list.map(x => x.st)); } } });
    if (mid) cuts++;
    // 第 1 個寫入就是拿鎖：在那之前刪得掉；之後都要請人等一下，判完再刪就刪得乾淨
    const wait = !mid || (at === 1 ? mid.status === 200 && mid.waiting === 1 : mid.status === 409), done = await v.erase({}, { actor: SOLO, trips: 'all' });
    if (!wait || done.status !== 200 || v.trace(SOLO, D28, '303') || v.n('SELECT COUNT(*) AS n FROM bounty_seg_contrib WHERE actor=?', SOLO)) bad.push([at, mid?.status, done.status]);
  }
  ok('S10 判定正在跑時先不刪、請人等一下（每個寫入步驟之前各試一次），跑完再刪就一列都不剩', cuts >= 5 && !bad.length, `試了 ${cuts} 個時點，不對的 ${J(bad)}`);
}
{ // 刪之前留下校正用的部分：不記名、沒有日期與時刻，而且一點不差
  const w = live(), pts = no => w.db.prepare("SELECT payload FROM bounty_samples WHERE actor=? AND train_no=? AND usable=1").all(SOLO, no).flatMap(r => JSON.parse(r.payload)).map(p => [p.t, p.d, p.v]).sort((a, b) => a[0] - b[0]);
  for (const [no, t0] of [['401', 30000], ['403', 40000], ['405', 50000]]) await w.ride(SOLO, no, { t0 });
  await w.ride(OTHER, '401'); await w.cron();
  w.db.prepare("UPDATE bounty_samples SET usable=1 WHERE train_no IN ('401','403')").run();
  w.db.prepare("UPDATE bounty_samples SET usable=0 WHERE train_no='403' AND id=(SELECT MAX(id) FROM bounty_samples WHERE actor=? AND train_no='403')").run(SOLO);
  const want = { 401: pts('401'), 403: pts('403') }, r = await w.erase({}, { actor: SOLO, trips: 'all' }), kept = w.kept(), raw = kept.map(J).join();
  const got = Object.fromEntries(['401', '403'].map(no => [no, keptRows(kept).filter(x => x.train === no).flatMap(x => JSON.parse(x.payload)).map(p => [p.t, p.d, p.v]).sort((a, b) => a[0] - b[0])]));
  const same = no => got[no].length > 100 && got[no].length === want[no].length && got[no][0][0] === 0 && got[no].every(([t, d, v], i) => Math.abs(t - (want[no][i][0] - want[no][0][0])) < 0.01 && d === want[no][i][1] && v === want[no][i][2]);
  ok('S13 刪之前留下校正用的里程、速度與相隔秒數，跟原本一點不差；對不上時刻表的不留', r.erased === 3 && kept.length === 2 && same('401') && same('403'), J([kept.length, got['401'].length, got['403'].length]));
  ok('S14 留下的看不出是誰、哪天、幾點；別人的沒被抽走', !raw.includes(SOLO) && !raw.includes(OTHER) && !raw.includes('2026') && kept.every(k => k.updated === undefined && /^bounty_kept\|[0-9a-f]{24}$/.test(k.k)) &&
    !w.n("SELECT COUNT(*) AS n FROM kv_blobs WHERE k LIKE 'bounty_kept|%' AND updated IS NOT NULL") && w.trace(OTHER, D28, '401') > 0 && new Set(keptRows(kept).map(x => x.rider)).size === 1);
}
{ // 久遠的趟與壞請求
  const w = live(); await w.ride(OTHER, '123'); w.db.prepare("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict) VALUES ('old',?,'tra_sched','山線','5',0,?,'[]','[]',1,'ok')").run(SOLO, OLD);
  w.db.prepare("INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES ('o',?,'trip',9,?,?,1,'point')").run(SOLO, `${SOLO}|${OLD}|5`, OLD);
  const r = await w.erase({}, { actor: SOLO, trips: [[OLD, '5', 'tra_sched']] });
  ok('S11 已經收不到上傳的舊趟：不留記號，點數列也不留日期', r.erased === 1 && w.n("SELECT COUNT(*) AS n FROM kv_blobs WHERE substr(k,1,13)='bounty_erased'") === 0 && w.get('SELECT day FROM chip_ledger WHERE actor=?', SOLO).day === null && w.sum(SOLO) === 9);
  const all = w.n('SELECT COUNT(*) AS n FROM bounty_samples'), T = [D28, '123', 'tra_sched'];
  const bads = ['{', { actor: OTHER }, { actor: OTHER, trips: [] }, { actor: OTHER, trips: 'ALL' }, { actor: OTHER, trips: [[D28, '123']] }, { actor: OTHER, trips: [['2026/07/28', '123', 'tra_sched']] }, { actor: OTHER, trips: [[D28, "1' OR 1", 'tra_sched']] }, { actor: OTHER, trips: Array(101).fill(T) }, { trips: [T] }, null];
  const st = []; for (const b of bads) st.push((await w.erase({}, b)).status);
  const slow = await w.erase({ env: { BOUNTY_LIMITER: { limit: async () => ({ success: false }) } } }, { actor: OTHER, trips: 'all' }), get = await w.erase({ method: 'GET' }, undefined);
  const down = await w.erase({ env: { DELAY_DB: { prepare() { throw new Error('斷線'); } } } }, { actor: SOLO, trips: 'all' });
  ok('S12 形狀不對 400、太頻繁 429、不是 POST 405、資料庫不通 503，都沒有刪到東西', st.every(x => x === 400) && slow.status === 429 && get.status === 405 && down.status === 503 && w.n('SELECT COUNT(*) AS n FROM bounty_samples') === all, J(st));
}
console.log(`總計 ${R.filter(Boolean).length}/${R.length} 通過`);
process.exit(R.every(Boolean) ? 0 : 1);
