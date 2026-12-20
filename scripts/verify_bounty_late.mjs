// 乘客回報誤點車的誘因驗收（2026-12-10 使用者定；契約 docs/bounty/contract-v3.md 第 10 節）：
// 誤點 ≥ 5 分的台鐵車，回報那段點數 ×2（多出來的另記一列 ref 'late|…'，仍吃每日 500 上限）；誤點車的第 k 班蓋誤點救援章 rescue-k，滿 5 格換限定塗裝。
// 離線：假 D1（scripts/d1_local.mjs，真 SQLite）＋ stub ASSETS ＋ Firebase 替身 ＋ BOUNTY_NOW 釘死；官方誤點直接寫進 tra_station_events。
// 跑法：node scripts/verify_bounty_late.mjs
//
// 期望值一律手算、寫成字面（不呼叫實作去產生期望）：
//   ・700 秒 @20 m/s 的一段（同 verify_bounty_plus.mjs 的 leg）：收下 40–14000 m＝13.96 km → 錄程 13 點；整段都晚 → 加成 13（×2 多一倍）。
//   ・從第 350 秒起才晚：收下的那一段是 t 30002–30700（40–14000 m，等速 20 m/s），晚的是 30350–30700 共 350 秒 × 20 m/s＝7.0 km → 加成 7。
//   ・時刻：t0＝30000 秒＝台北 08:20:00；官方讀數 obs 寫成 '+08:00' 字串（逐站事件的真實格式）。
// 分組：P 純函式（規則、當下誤點、加成點數、救援章）　W 判定（×2、晚 4 分不加、只晚一半、舊讀數不算、500 上限、重跑、通行證、規則關著）
//       S 救援章計數（5 班、第 6 班、晚 4 分不算、領獎）　A API（chips-me today、points-summary、bounty-me）
import { readFileSync } from 'node:fs';
import { _bounty } from '../worker.js';
import { openTestDb } from './d1_local.mjs';
// 純函式用動態 import：拿掉修法（舊版 bounty_chips_core.mjs 沒有這幾個匯出）時這支照樣跑完、逐條紅，不是一開頭就整支崩掉。
const core = await import('./bounty_chips_core.mjs');

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
let firebaseUid = null;
globalThis.fetch = async (u) => {
  const url = String(u);
  if (url.includes('identitytoolkit.googleapis.com')) {
    return firebaseUid ? new Response(JSON.stringify({ users: [{ localId: firebaseUid }] }), { status: 200 }) : new Response('{}', { status: 400 });
  }
  const m = url.match(/^https:\/\/api\.revenuecat\.com\/v2\/projects\/[^/]+\/customers\/([^/]+)\/(subscriptions|purchases)\?environment=(\w+)/);
  if (m) {
    const items = m[2] === 'subscriptions' && m[3] === 'production' ? rcItems.map(x => ({ ...x, customer_id: decodeURIComponent(m[1]) })) : [];
    return new Response(JSON.stringify({ object: 'list', items, next_page: null, url }), { status: 200 });
  }
  throw new Error('offline: ' + url);
};
let rcItems = [];

const RULES0 = JSON.parse(readFileSync('data/bounty_rules.json', 'utf8'));
// 預設把通行證加成關掉（判定不打 RevenueCat）、期間活動拿掉（2026-07 的乘車日本來就不在活動期間，明寫比較清楚）
const RULES = { ...RULES0, chips: { ...RULES0.chips, plusBonusPct: 0, events: [] } };
const withChips = over => ({ ...RULES, chips: { ...RULES.chips, ...over } });
const without = key => ({ ...RULES, chips: Object.fromEntries(Object.entries(RULES.chips).filter(([k]) => k !== key)) });
const R = [];
const ok = (n, p, msg = '') => { R.push({ n, p }); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const attempt = async (name, fn) => {
  try { await fn(); }
  catch (e) { ok(`${name}（流程丟例外）`, false, String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')); }
};
const J = JSON.stringify;
const fn = name => typeof core[name] === 'function' ? core[name] : () => { throw new Error(`bounty_chips_core.mjs 沒有匯出 ${name}`); };

// ── 固定的世界（同 verify_bounty_plus.mjs）──────────────────────────────────────
const NOW_MS = Date.parse('2026-07-29T02:00:00Z');          // 台北 2026-07-29 10:00
const D28 = '2026-07-28', D29 = '2026-07-29';
const D28_NOON = Date.parse('2026-07-28T04:00:00Z');        // 台北 2026-07-28 12:00：讀錢包時「今天」＝乘車日
const APP = { platform: 'ios', app: '2.1.4', simulator: false };
const limiter = { limit: async () => ({ success: true }) };
const mkLine = (sys, lnId) => ({ sys, lnId, name: lnId, stations: Array.from({ length: 11 }, (_, i) => ({ name: 'S' + i, d: i * 2 })) });
const LINES = {};
for (const ln of ['山線', '南迴線']) LINES[`tra_sched|${ln}`] = mkLine('tra_sched', ln);
const UNITS = { generatedAt: 1, schedDate: D28, units: [], lines: LINES };
const T0 = 30000;                                            // 台北 08:20:00

function leg({ sec, speed = 20, t0 = T0, d0 = 0 }) {
  const pts = [];
  for (let i = 0; i <= sec; i++) pts.push({ d: d0 + i * speed, t: t0 + i, v: speed + Math.sin(i / 7) * 0.6, acc: 8 });
  return pts;
}
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };

function world(over = {}) {
  rcItems = over.rcItems || [];
  const { db, DELAY_DB } = openTestDb(over.seed || '');
  const rules = over.rules || RULES;
  const ASSETS = { fetch: async r => new Response(String((r && r.url) || r).includes('bounty_units') ? J(UNITS) : J(rules), { status: 200 }) };
  const env = { DELAY_DB, ASSETS, BOUNTY_LIMITER: limiter, AUTH_LIMITER: limiter, FIREBASE_WEB_API_KEY: 'k', BOUNTY_NOW: String(NOW_MS),
    REVENUECAT_PROJECT_ID: 'proj_test', REVENUECAT_V2_SECRET_KEY: 'sk_test', ...(over.env || {}) };
  const get = async (f, path, uid) => {
    _bounty.bountyResetMemCaches(); firebaseUid = uid;
    const res = await f(new Request('https://railisland.tw' + path, { headers: { Authorization: 'Bearer t', 'cf-connecting-ip': '203.0.113.9' } }),
      { ...env, BOUNTY_NOW: String(D28_NOON) });
    const text = await res.text();
    let json = null; try { json = JSON.parse(text); } catch (e) {}
    return { status: res.status, json };
  };
  return {
    db, env,
    cron: async () => { _bounty.bountyResetMemCaches(); return _bounty.bountyVerifyCron(env); },
    me: uid => get(_bounty.chipsMe, '/api/chips-me', uid),
    summary: uid => get(_bounty.pointsSummary, '/api/points-summary?period=2026-07', uid),
    bme: uid => get(_bounty.bountyMe, '/api/bounty-me', uid),
    claim: async (uid, body) => {
      _bounty.bountyResetMemCaches(); firebaseUid = uid;
      const res = await _bounty.stampClaim(new Request('https://railisland.tw/api/stamp-claim', { method: 'POST',
        headers: { Authorization: 'Bearer t', 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' }, body: J({ actor: uid, ...body }) }), env);
      return { status: res.status, json: JSON.parse(await res.text()) };
    },
    collect: async ({ actor, ...body }) => {
      _bounty.bountyResetMemCaches(); firebaseUid = actor;
      const res = await _bounty.garageCollect(new Request('https://railisland.tw/api/garage-collect', { method: 'POST',
        headers: { Authorization: 'Bearer t', 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9' }, body: J({ actor, ...body }) }), env);
      return { status: res.status, json: JSON.parse(await res.text()) };
    },
  };
}
const account = uid => `INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('${uid}','${uid}',0,NULL,1);`;
function putTrain(db, { actor, trainNo, lnId = '山線', sec = 700, t0 = T0, day = D28 }) {
  chunk(leg({ sec, t0 }), 200).forEach((part, k) => {
    db.prepare("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client)" +
      " VALUES (?,?,?,?,?,0,?,?,NULL,?,'pending',?)")
      .run(`${actor}.${trainNo}.${day}.${lnId}.${k}`, actor, 'tra_sched', lnId, trainNo, day, J(part), NOW_MS - 3600e3 + k, J(APP));
  });
}
// 官方逐站讀數：乘車日台北零點起算第 sec 秒 → '+08:00' 字串（逐站事件的真實格式）；sec ≥ 86400 是隔天。
const at = (day, sec) => new Date(Date.parse(`${day}T00:00:00+08:00`) + sec * 1000 + 8 * 3600e3).toISOString().slice(0, 19) + '+08:00';
// 一站一列：{ sta, sec, delay, lastSec?, lastDelay? }（沒給 last 就跟首見同一筆）。service_date 照觀測的台北日。
function putObs(db, trainNo, list, day = D28) {
  for (const o of list) {
    const lastSec = o.lastSec == null ? o.sec : o.lastSec, lastDelay = o.lastDelay == null ? o.delay : o.lastDelay;
    db.prepare('INSERT INTO tra_station_events (service_date,train_no,sta,status,delay,delay_max,obs_at,delay_last,obs_last) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(o.day || day, trainNo, o.sta, o.status || '1', o.delay, Math.max(o.delay, lastDelay), at(day, o.sec), lastDelay, at(day, lastSec));
  }
}

// ── 讀庫（自己寫 SQL）─────────────────────────────────────────────────────────
const rows = (db, actor) => db.prepare('SELECT id,actor,kind,delta,ref,day,unit FROM chip_ledger WHERE actor=? ORDER BY kind, ref').all(actor).map(r => ({ ...r }));
const trips = (db, actor) => rows(db, actor).filter(r => r.kind === 'trip');
const lates = (db, actor) => rows(db, actor).filter(r => r.kind === 'adjust' && r.ref.startsWith('late|'));
const pluses = (db, actor) => rows(db, actor).filter(r => r.kind === 'adjust' && r.ref.startsWith('plus|'));
const rideLate = (db, actor, no) => { const r = db.prepare('SELECT late FROM ride_log WHERE actor=? AND train_no=?').get(actor, no); return r ? r.late : null; };
const sum = a => a.reduce((s, r) => s + r.delta, 0);
const rescue = json => ((json && json.stamps && json.stamps.cars) || []).filter(x => String(x.id).startsWith('rescue-')).map(x => `${x.id}:${x.n}`);

// ═══ P：純函式 ═══════════════════════════════════════════════════════════════
await attempt('P1', async () => {
  const rule = fn('crowdBoostRule');
  const base = { sys: 'tra_sched', minLateMin: 5, minLateM: 1000, multiplier: 2 };
  ok('P1a 正式規則檔的 crowdBoost：{ sys tra_sched, minLateMin 5, minLateM 1000, multiplier 2 }（使用者 12-10 定：晚 5 分以上 ×2）',
    J(rule(RULES0.chips)) === J(base), J(rule(RULES0.chips)));
  const bad = [{}, { ...base, sys: '' }, { ...base, minLateMin: 0 }, { ...base, minLateMin: 4.5 }, { ...base, minLateM: -1 }, { ...base, minLateM: '1000' },
    { ...base, multiplier: 0 }, { ...base, multiplier: 1.5 }, [base]];
  ok('P1b 寫壞的規則一律當成關著（null）：缺 sys、minLateMin 0 或小數、minLateM 負數或字串、multiplier 0 或小數、陣列；沒有 crowdBoost 也是 null',
    bad.every(c => rule({ crowdBoost: c }) === null) && rule({}) === null && rule(null) === null);
});
await attempt('P2', async () => {
  const share = fn('lateShare');
  const seg = { lo: 0, hi: 1000, t0: 1000, t1: 2000 };
  const r1 = share([seg], [{ t: 900, delay: 6 }], 5);
  ok('P2a 段開始前一刻就晚 6 分、段內沒有新讀數：整段算晚 frac 1、maxMin 6', r1.frac === 1 && r1.maxMin === 6, J(r1));
  const r2 = share([seg], [{ t: 900, delay: 2 }, { t: 1500, delay: 7 }], 5);
  ok('P2b 段內第 500 秒起才晚：frac 0.5（段內等速）、maxMin 7', Math.abs(r2.frac - 0.5) < 1e-9 && r2.maxMin === 7, J(r2));
  const r3 = share([seg], [{ t: 900, delay: 4 }], 5);
  ok('P2c [對照 P2a] 晚 4 分（< 5）：frac 0、maxMin 0', r3.frac === 0 && r3.maxMin === 0, J(r3));
  const r4 = share([seg], [{ t: 1200, delay: 9 }], 5);
  ok('P2d 最早一筆讀數之前沒有誤點：第 200 秒才有第一筆 → frac 0.8', Math.abs(r4.frac - 0.8) < 1e-9 && r4.maxMin === 9, J(r4));
  const r5 = share([seg], [{ t: 1000 - 3 * 3600 - 1, delay: 30 }], 5);
  ok('P2e 讀數已經是 3 小時又 1 秒以前的（前一天同車次跨午夜的舊讀數）＝不算：frac 0', r5.frac === 0 && r5.maxMin === 0, J(r5));
  const r6 = share([{ lo: 0, hi: 500, t0: 1000, t1: 1000 }, { lo: 500, hi: 1000, t0: 3000, t1: 3000 }], [{ t: 900, delay: 6 }, { t: 2500, delay: 1 }], 5);
  ok('P2f 時刻相同（t0＝t1）的段看那一刻：前一段晚、後一段不晚 → frac 0.5', Math.abs(r6.frac - 0.5) < 1e-9 && r6.maxMin === 6, J(r6));
  const r7 = share([seg], [], 5);
  ok('P2g 沒有任何讀數：frac 0', r7.frac === 0 && r7.maxMin === 0, J(r7));
  for (const reverse of [false, true]) {
    // 先走 1 km、停 1 分鐘（含一次回跳）、再走 1 km。誤點讀數從第一段走到一半開始，停車時才達 18 分。
    const pts = [0, 1000, 980, 1000, 2000].map((d, i) => ({ t: 1000 + i * 30, d: reverse ? 2000 - d : d }));
    const r = share([{ lo: 0, hi: 2000, t0: 1000, t1: 1120, pts }],
      [{ t: 1015, delay: 5 }, { t: 1030, delay: 18 }, { t: 1090, delay: 4 }], 5);
    ok(`P2h ${reverse ? '遞減' : '遞增'} 兩點間內插，停車時回跳不重算里程、最高分鐘不灌水`,
      r.lateM === 500 && r.frac === 0.25 && r.maxMin === 5, J(r));
  }
  const expiring = share([seg], [{ t: 1500 - 3 * 3600, delay: 6 }], 5);
  ok('P2i 三小時舊讀數在段中失效，之後的里程不算', expiring.frac === 0.5, J(expiring));
});
await attempt('P3', async () => {
  const pts = fn('lateBonusPoints'), rule = { sys: 'tra_sched', minLateMin: 5, minLateM: 1000, multiplier: 2 };
  const ch = RULES.chips;
  ok('P3a 山線晚 13.96 km、整趟 13 點、×2：加成 13', pts(D28, [{ key: 'tra_sched|山線', lateM: 13960 }], 13, ch, rule) === 13);
  ok('P3b 南迴線（偏遠 ×2）晚 13.96 km、整趟 27 點：加成 27（照同一套線倍率）', pts(D28, [{ key: 'tra_sched|南迴線', lateM: 13960 }], 27, ch, rule) === 27);
  ok('P3c 晚的那部分不超過整趟：晚 20 km 但整趟只有 13 點 → 加成 13', pts(D28, [{ key: 'tra_sched|山線', lateM: 20000 }], 13, ch, rule) === 13);
  ok('P3d multiplier 3：加成是兩倍（13 × 2＝26）；multiplier 1：0（只認誤點車、不加點）',
    pts(D28, [{ key: 'tra_sched|山線', lateM: 13960 }], 13, ch, { ...rule, multiplier: 3 }) === 26 &&
    pts(D28, [{ key: 'tra_sched|山線', lateM: 13960 }], 13, ch, { ...rule, multiplier: 1 }) === 0);
  const ev = { ...ch, events: [{ id: 'x', from: D28, to: D28, multiplier: 2, lines: ['tra_sched|山線'] }] };
  ok('P3e 期間活動也乘：山線活動 ×2 那天晚 13.96 km、整趟 27 點 → 加成 27', pts(D28, [{ key: 'tra_sched|山線', lateM: 13960 }], 27, ev, rule) === 27);
});
await attempt('P4', async () => {
  const view = fn('stampsView'), lr = fn('lateStampRule');
  ok('P4a 正式規則檔的 stamps.late：sys tra_sched、minLate 5、ids rescue-1～rescue-5；組 rescue5 的格子就是這五個、蓋滿送 train:emu900-rescue（使用者 12-10 選的「救援綠」塗裝）',
    J(lr(RULES0.chips)) === J({ sys: 'tra_sched', minLate: 5, ids: ['rescue-1', 'rescue-2', 'rescue-3', 'rescue-4', 'rescue-5'] }) &&
    J(RULES0.chips.stamps.sets.find(s => s.id === 'rescue5')) === J({ id: 'rescue5', cars: ['rescue-1', 'rescue-2', 'rescue-3', 'rescue-4', 'rescue-5'], reward: 'give', item: 'train:emu900-rescue' }),
    J(lr(RULES0.chips)));
  const ride = (n, late, sys = 'tra_sched') => ({ trip_date: D28, train_no: n, sys, car: '', late });
  const v = view([ride('1', 6), ride('2', 4), ride('3', 5), ride('4', 30, 'thsr_sched'), ride('5', 12)], RULES0.chips).filter(x => x.id.startsWith('rescue-'));
  ok('P4b 晚 6、4、5、（高鐵 30）、12：蓋 rescue-1（第 1 班）、rescue-2（晚 5 分剛好算）、rescue-3；晚 4 分與高鐵不算',
    J(v.map(x => [x.id, x.n, x.first.train])) === J([['rescue-1', 1, '1'], ['rescue-2', 1, '3'], ['rescue-3', 1, '5']]), J(v));
  const seven = view(Array.from({ length: 7 }, (_, i) => ride(String(i + 1), 8)), RULES0.chips).filter(x => x.id.startsWith('rescue-'));
  ok('P4c 7 班誤點車：rescue-1～4 各 1、rescue-5 是 3（第 5 班之後都蓋最後一格）',
    J(seven.map(x => `${x.id}:${x.n}`)) === J(['rescue-1:1', 'rescue-2:1', 'rescue-3:1', 'rescue-4:1', 'rescue-5:3']), J(seven));
  const broken = { ...RULES0.chips, stamps: { ...RULES0.chips.stamps, late: { sys: 'tra_sched', minLate: 5, ids: ['rescue-1', 'rescue-1'] } } };
  ok('P4d 寫壞的 stamps.late（ids 重複）當成沒列：不蓋任何救援章',
    lr(broken) === null && view([ride('1', 9)], broken).every(x => !x.id.startsWith('rescue-')));
});

// ═══ W：判定 ══════════════════════════════════════════════════════════════════
await attempt('W1', async () => {
  const U = 'uid-late-w1';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '101' });
  putObs(w.db, '101', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  const st = await w.cron();
  const t = trips(w.db, U), l = lates(w.db, U);
  ok('W1a 晚 6 分的台鐵車、整趟都在晚的時間裡：錄程 13＋誤點加成一列 13（×2＝多一倍）',
    t.length === 1 && t[0].delta === 13 && l.length === 1 && l[0].delta === 13, J({ t, l }));
  ok('W1b 加成列的形狀：kind adjust、ref late|uid|2026-07-28|101|13、id adjust|＋ref、day＝乘車日、unit point',
    l.length === 1 && l[0].ref === `late|${U}|${D28}|101|13` && l[0].id === `adjust|late|${U}|${D28}|101|13` && l[0].day === D28 && l[0].unit === 'point', J(l));
  ok('W1c 搭乘紀錄 late＝6（看到的官方誤點）；統計 late＝13、chips 仍＝13（加成不混進錄程點數）',
    rideLate(w.db, U, '101') === 6 && st.late === 13 && st.chips === 13, J({ late: rideLate(w.db, U, '101'), st: { late: st.late, chips: st.chips } }));
});
await attempt('W2', async () => {
  const U = 'uid-late-w2';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '102' });
  putObs(w.db, '102', [{ sta: '1000', sec: T0 - 600, delay: 4 }, { sta: '1010', sec: T0 + 300, delay: 4 }]);
  await w.cron();
  ok('W2 [對照 W1] 晚 4 分（< 5）：錄程 13、沒有加成列、搭乘紀錄 late＝0',
    sum(trips(w.db, U)) === 13 && lates(w.db, U).length === 0 && rideLate(w.db, U, '102') === 0, J({ l: rows(w.db, U), late: rideLate(w.db, U, '102') }));
});
await attempt('W3', async () => {
  const U = 'uid-late-w3';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '103' });
  // 開出時晚 2 分（首見）、第 350 秒那一站晚 7 分：後半段才是誤點車
  putObs(w.db, '103', [{ sta: '1000', sec: T0 - 60, delay: 2 }, { sta: '1010', sec: T0 + 350, delay: 7 }]);
  await w.cron();
  const l = lates(w.db, U);
  ok('W3 只有後半段晚（第 350 秒起晚 7 分）：晚的是 350 秒 × 20 m/s＝7.0 km → 加成 7；搭乘紀錄 late＝7',
    sum(trips(w.db, U)) === 13 && l.length === 1 && l[0].delta === 7 && rideLate(w.db, U, '103') === 7, J({ l, late: rideLate(w.db, U, '103') }));
});
await attempt('W4', async () => {
  const U = 'uid-late-w4';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '104' });
  // 同車次的讀數是 4 小時前的（前一天的車跨過午夜，逐站事件記在今天）
  putObs(w.db, '104', [{ sta: '1000', sec: T0 - 4 * 3600, delay: 40 }]);
  await w.cron();
  ok('W4 只有 4 小時前的舊讀數（超過 3 小時）：不算誤點車，沒有加成、late＝0',
    sum(trips(w.db, U)) === 13 && lates(w.db, U).length === 0 && rideLate(w.db, U, '104') === 0, J(rows(w.db, U)));
});
await attempt('W5', async () => {
  const U = 'uid-late-w5';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '105', sec: 60 });       // 60 秒 × 20 m/s＝1.2 km，不到 minTripSec（600 秒）→ 錄程 0 點
  putObs(w.db, '105', [{ sta: '1000', sec: T0 - 60, delay: 9 }]);
  await w.cron();
  ok('W5 錄程本身不合格（太短、0 點）：誤點車也沒有加成、不記 late',
    rows(w.db, U).length === 0 && (rideLate(w.db, U, '105') || 0) === 0, J({ l: rows(w.db, U), late: rideLate(w.db, U, '105') }));
});
await attempt('W6', async () => {
  // 每日上限：當天已有 480 點（別班車的錄程）→ 這班錄程 13（480＋13＝493）、加成只剩 7
  const U = 'uid-late-w6';
  const seed = account(U) + `INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES ('trip|${U}|${D28}|X1','${U}','trip',480,'${U}|${D28}|X1','${D28}',1,'point');`;
  const w = world({ seed });
  putTrain(w.db, { actor: U, trainNo: '106' });
  putObs(w.db, '106', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  await w.cron();
  const t = trips(w.db, U).filter(r => r.ref.endsWith('|106')), l = lates(w.db, U);
  ok('W6a 已有 480 點：這班錄程 13、加成只剩 7（480＋13＋7＝500，加成吃同一個上限）',
    t.length === 1 && t[0].delta === 13 && l.length === 1 && l[0].delta === 7 && sum(rows(w.db, U)) === 500, J({ t, l }));
  const U2 = 'uid-late-w6b';
  const seed2 = account(U2) + `INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES ('trip|${U2}|${D28}|X1','${U2}','trip',490,'${U2}|${D28}|X1','${D28}',1,'point');`;
  const w2 = world({ seed: seed2 });
  putTrain(w2.db, { actor: U2, trainNo: '106' });
  putObs(w2.db, '106', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  await w2.cron();
  ok('W6b 已有 490 點：錄程先拿剩下的 10、加成 0（沒有加成列）；救援章照記（late＝6）',
    sum(trips(w2.db, U2).filter(r => r.ref.endsWith('|106'))) === 10 && lates(w2.db, U2).length === 0 && sum(rows(w2.db, U2)) === 500 &&
    rideLate(w2.db, U2, '106') === 6, J({ l: rows(w2.db, U2), late: rideLate(w2.db, U2, '106') }));
  const { json } = await w2.bme(U2);
  ok('W6c 已領滿，bounty-me 仍可看到救援章，基本點是實領的 10 點，加成紀錄空白',
    json.trips[0].rescue && json.trips[0].basePoints === 10 && json.lateBonus.length === 0, J(json.trips[0]));
});
await attempt('W6d', async () => {
  const actor = 'uid-late-cap', w = world({ seed: account(actor) });
  const add = w.db.prepare("INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES (?,?,?,?,?,?,?,'point')");
  add.run('base', actor, 'trip', 480, `${actor}|${D28}|X1`, D28, 1);
  add.run('late', actor, 'adjust', 20, `late|${actor}|${D28}|X1|20`, D28, 2);
  putTrain(w.db, { actor, trainNo: '106' });
  putObs(w.db, '106', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  putTrain(w.db, { actor, trainNo: '107', sec: 350 });
  await w.cron();
  const b = (await w.bme(actor)).json, full = b.trips.find(t => t.trainNo === '106'), short = b.trips.find(t => t.trainNo === '107');
  ok('W6d 基本點加誤點加成已滿 500，合格趟為額滿、救援照記，時間不足的另一趟不能誤稱額滿',
    full.basePoints === 0 && full.rescue === true && full.pointReason === 'daily_cap' && short.pointReason === 'too_short', J(b.trips));
  w.db.prepare("UPDATE chip_ledger SET created_at=? WHERE id='late'").run(NOW_MS + 1000);
  add.run('plus', actor, 'adjust', 20, `plus|${actor}|${D28}|X1`, D28, 1);
  const changed = (await w.bme(actor)).json.trips.find(t => t.trainNo === '106');
  ok('W6e 其他趟之後才入帳的加成與通行證加成不構成當時額滿的證據', changed.pointReason === null, J(changed));
});
await attempt('W7', async () => {
  const U = 'uid-late-w7';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '107' });
  putObs(w.db, '107', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  await w.cron();
  const before = J(rows(w.db, U));
  // 人為把樣本改回 pending 再判一次（等同同一班車重判）：加成不會多一列
  w.db.prepare("UPDATE bounty_samples SET verdict='pending' WHERE actor=?").run(U);
  await w.cron();
  ok('W7 同一班車重判一次：帳本不變（錄程 13、加成 13 各一列）', J(rows(w.db, U)) === before && sum(lates(w.db, U)) === 13, J(rows(w.db, U)));
});
await attempt('W8', async () => {
  const U = 'uid-late-w8';
  const PASS = [{ id: 'sub_1', gives_access: true, status: 'active', environment: 'production', store: 'app_store',
    ends_at: Date.parse('2026-08-28T00:00:00Z'), current_period_ends_at: Date.parse('2026-08-28T00:00:00Z'),
    entitlements: { items: [{ id: 'entl_1', lookup_key: 'plus', display_name: 'Plus', state: 'active' }] } }];
  const w = world({ seed: account(U), rules: withChips({ plusBonusPct: 50 }), rcItems: PASS });
  putTrain(w.db, { actor: U, trainNo: '108' });
  putObs(w.db, '108', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  await w.cron();
  const p = pluses(w.db, U);
  ok('W8a 有通行證（加成 50%）：錄程 13、誤點加成 13，兩列各自再乘通行證加成 6（13 × 50 ÷ 100＝6.5 → 6）',
    sum(trips(w.db, U)) === 13 && sum(lates(w.db, U)) === 13 && p.length === 2 && p.every(r => r.delta === 6) &&
    J(p.map(r => r.ref)) === J([`plus|late|${U}|2026-07-28|108|13`, `plus|${U}|2026-07-28|108`]), J(rows(w.db, U)));
  // 通行證帳號長途日：誤點加成先佔掉 500 額度，總點數不准比沒有誤點加成時少。當天已有 474 點錄程（通行證加成 237 已入帳）：
  // 這班錄程 13、誤點加成只剩 13（474＋13＋13＝500）→ 通行證加成 6＋6；隔一班準點車 109 一點都拿不到。合計 500＋237＋12＝749。
  // 沒有誤點加成時：474＋13＋13（109）＝500、通行證 237＋6＋6，同樣 749。
  const both = async crowd => {
    const V = 'uid-late-w8b';
    const seed = account(V) + `INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES` +
      ` ('trip|${V}|${D28}|X1','${V}','trip',474,'${V}|${D28}|X1','${D28}',1,'point'),` +
      ` ('adjust|plus|${V}|${D28}|X1','${V}','adjust',237,'plus|${V}|${D28}|X1','${D28}',1,'point');`;
    const rules = withChips({ plusBonusPct: 50 });
    if (!crowd) delete rules.chips.crowdBoost;
    const x = world({ seed, rules, rcItems: PASS });
    putTrain(x.db, { actor: V, trainNo: '108' });
    putTrain(x.db, { actor: V, trainNo: '109', t0: T0 + 7200 });
    putObs(x.db, '108', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
    await x.cron();
    return { total: sum(rows(x.db, V)), late: sum(lates(x.db, V)), rows: rows(x.db, V) };
  };
  const on = await both(true), off = await both(false);
  ok('W8b 通行證帳號當天領滿 500：開誤點加成合計 749、關掉也是 749（誤點加成佔掉的額度照樣有通行證加成，不會少拿）',
    on.total === 749 && on.late === 13 && off.total === 749 && off.late === 0, J({ on, off }));
});
await attempt('W9', async () => {
  const U = 'uid-late-w9';
  const w = world({ seed: account(U), rules: without('crowdBoost') });
  putTrain(w.db, { actor: U, trainNo: '109' });
  putObs(w.db, '109', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  await w.cron();
  ok('W9 規則檔拿掉 crowdBoost（關著）：錄程 13、沒有加成、late＝0（救援章也不記）',
    sum(trips(w.db, U)) === 13 && lates(w.db, U).length === 0 && rideLate(w.db, U, '109') === 0, J(rows(w.db, U)));
});
await attempt('W10', async () => {
  // 跨午夜的車：乘車日 7/28 23:55 開、錄到 00:06（t 繼續往上加）；隔天那一站的讀數記在 service_date 7/29
  const U = 'uid-late-w10';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '110', t0: 86100 });
  putObs(w.db, '110', [{ sta: '1000', sec: 85800, delay: 2 }, { sta: '1010', sec: 86400 + 50, delay: 8, day: D29 }]);
  await w.cron();
  const l = lates(w.db, U);
  // 晚的時間：00:00:50（t＝86450）起到 86800，共 350 秒 × 20 m/s＝7.0 km → 7
  ok('W10 跨午夜：隔天（service_date 7/29）那筆晚 8 分的讀數也讀得到，後半段 350 秒算晚 → 加成 7、late＝8',
    sum(trips(w.db, U)) === 13 && l.length === 1 && l[0].delta === 7 && rideLate(w.db, U, '110') === 8, J({ l, late: rideLate(w.db, U, '110') }));
});

// 前 520 秒加速、行駛、減速共 10 km，最後 200 秒停住。前兩點過濾後基本點 9。
// 停車時才晚，時間比例法會多算 2 km。再補傳一批停車點也不能在重算時冒出這 2 km。
for (const dir of [0, 1]) for (const parked of [true, false]) await attempt('W11', async () => {
  const actor = 'uid-late-stop', no = '121', w = world({ seed: account(actor) });
  let d = dir ? 20000 : 0;
  const pts = Array.from({ length: 721 }, (_, i) => {
    const v = Math.max(0, Math.min(20, i, 520 - i));
    d += dir ? -v : v;
    return { d, t: T0 + i, v: Math.max(0, v + Math.sin(i / 7) * 0.6), acc: 8 };
  });
  const put = (part, k) => w.db.prepare("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client)" +
    " VALUES (?,?,'tra_sched','山線',?,?,?,?,NULL,?,'pending',?)").run('p' + k, actor, no, dir, D28, J(part), NOW_MS - 3600e3 + k, J(APP));
  chunk(pts, 60).forEach(put);
  putObs(w.db, no, [{ sta: '1000', sec: T0 - 60, delay: parked ? 4 : 5 }, { sta: '1010', sec: T0 + 520, delay: parked ? 5 : 4 }]);
  await w.cron();
  const correct = () => sum(trips(w.db, actor)) === 9 && sum(lates(w.db, actor)) === (parked ? 0 : 9) && rideLate(w.db, actor, no) === (parked ? 0 : 5);
  const before = correct();
  put([{ ...pts.at(-1), t: T0 + 730 }], 99);
  const result = await w.cron();
  ok(`W11 ${dir ? '遞減' : '遞增'} 僅${parked ? '停車' : '行駛'}時晚，前後兩次判定都加 ${parked ? 0 : 9} 點`,
    before && result.trains === 1 && correct(), J({ before, result, rows: rows(w.db, actor) }));
});
await attempt('W12', async () => {
  const actor = 'uid-late-old-db', w = world({ seed: account(actor) });
  w.db.exec('ALTER TABLE bounty_samples DROP COLUMN kept_late_min; ALTER TABLE bounty_samples DROP COLUMN kept_late_m;');
  putTrain(w.db, { actor, trainNo: '122' });
  putObs(w.db, '122', [{ sta: '1000', sec: T0 - 60, delay: 6 }]);
  await w.cron();
  ok('W12 尚未遷移的舊庫仍可判定及入帳', sum(trips(w.db, actor)) === 13 && sum(lates(w.db, actor)) === 13);
});
await attempt('W13', async () => {
  const actor = 'uid-late-limit', w = world({ seed: account(actor) });
  for (const no of ['130', '131']) {
    putTrain(w.db, { actor, trainNo: no });
    putObs(w.db, no, [{ sta: '1000', sec: T0 + (no === '130' ? 650 : 651), delay: 5 }]);
  }
  await w.cron();
  ok('W13 誤點五分的里程剛好 1000 m 加 1 點並算救援，980 m 不加也不蓋章',
    sum(lates(w.db, actor)) === 1 && rideLate(w.db, actor, '130') === 5 && rideLate(w.db, actor, '131') === 0, J(lates(w.db, actor)));
});

await attempt('W14', async () => {
  const actor = 'uid-late-parts', trainNo = '132', w = world({ seed: account(actor) });
  putTrain(w.db, { actor, trainNo, sec: 350 });
  putObs(w.db, trainNo, [{ sta: '1000', sec: T0 - 60, delay: 7 }, { sta: '1010', sec: T0 + 350, delay: 4 }]);
  await w.cron();
  const first = (await w.bme(actor)).json.trips[0];
  putTrain(w.db, { actor, trainNo, lnId: '南迴線', sec: 350, t0: T0 + 351 });
  const partial = (await w.bme(actor)).json.trips[0];
  await w.cron();
  const final = (await w.bme(actor)).json, t = final.trips[0];
  ok('W14 遲傳跨線後依序顯示時間不足、待判、入帳，保留前半 6.96 km 的誤點加成及救援',
    first.basePoints === 0 && first.pointReason === 'too_short' && partial.basePoints === null && partial.pointReason === null &&
    partial.mixed && partial.pendingBatches > 0 && final.trips.length === 1 && t.basePoints === 20 && t.pointReason === null &&
    t.rescue && final.lateBonus[0]?.points === 6 && final.lateBonus[0]?.late === 7, J({ first, partial, final }));
});

// ═══ S：救援章計數與領獎 ═══════════════════════════════════════════════════════
await attempt('S1', async () => {
  const U = 'uid-late-s1';
  const w = world({ seed: account(U) });
  // 6 班誤點車（S1～S6，晚 6 分）＋ 1 班晚 4 分（S0）
  for (const no of ['S0', 'S1', 'S2', 'S3', 'S4', 'S5', 'S6']) {
    putTrain(w.db, { actor: U, trainNo: no });
    putObs(w.db, no, [{ sta: '1000', sec: T0 - 600, delay: no === 'S0' ? 4 : 6 }]);
  }
  await w.cron();
  const r = await w.me(U);
  ok('S1a 6 班晚 6 分＋1 班晚 4 分：錢包 rescue-1～4 各 1、rescue-5 是 2；晚 4 分那班不算',
    r.status === 200 && J(rescue(r.json)) === J(['rescue-1:1', 'rescue-2:1', 'rescue-3:1', 'rescue-4:1', 'rescue-5:2']), J(rescue(r.json)));
  const set = r.json && r.json.stamps ? (RULES.chips.stamps.sets.find(s => s.id === 'rescue5') || {}).cars : null;
  const have = new Set(((r.json && r.json.stamps && r.json.stamps.cars) || []).map(x => x.id));
  ok('S1b 組 rescue5 每一格都蓋到（舊客戶端照「每格都蓋到」顯示 5/5）', Array.isArray(set) && set.every(id => have.has(id)), J(set));
  const c = await w.claim(U, { set: 'rescue5', item: '', requestId: 'lateclaim0001' });
  const owned = w.db.prepare('SELECT item, cost FROM garage_items WHERE actor=?').all(U);
  const again = await w.claim(U, { set: 'rescue5', item: '', requestId: 'lateclaim0004' });
  const buy = await w.collect({ actor: U, item: 'train:emu900-rescue', requestId: 'latebuy0001' });
  ok('S1c 正式規則檔：蓋滿領獎 200、送 train:emu900-rescue（cost 0、不扣點）；再領 409 claimed；拿點數換 400 unknown_item（點數買不到）',
    c.status === 200 && J(owned) === J([{ item: 'train:emu900-rescue', cost: 0 }]) && sum(rows(w.db, U).filter(x => x.kind === 'redeem')) === 0 &&
      again.status === 409 && again.json.error === 'claimed' && buy.status === 400 && buy.json.error === 'unknown_item', J({ c, owned, again, buy }));
});
await attempt('S2', async () => {
  const U = 'uid-late-s2';
  const w = world({ seed: account(U) });
  for (const no of ['S1', 'S2', 'S3', 'S4']) {
    putTrain(w.db, { actor: U, trainNo: no });
    putObs(w.db, no, [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  }
  await w.cron();
  const r4 = await w.me(U);
  const c4 = await w.claim(U, { set: 'rescue5', item: '', requestId: 'lateclaim0002' });
  ok('S2a 只有 4 班時 4/5，領獎回 409 incomplete',
    J(rescue(r4.json)) === J(['rescue-1:1', 'rescue-2:1', 'rescue-3:1', 'rescue-4:1']) && c4.status === 409 && c4.json.error === 'incomplete', J({ s: rescue(r4.json), c4 }));
  putTrain(w.db, { actor: U, trainNo: 'S5' });
  putObs(w.db, 'S5', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  await w.cron();
  const c5 = await w.claim(U, { set: 'rescue5', item: '', requestId: 'lateclaim0003' });
  const owned = w.db.prepare('SELECT item FROM garage_items WHERE actor=?').all(U).map(x => x.item);
  ok('S2b 第 5 班判完：領獎 200、送 train:emu900-rescue、不扣點',
    c5.status === 200 && J(owned) === J(['train:emu900-rescue']) && sum(rows(w.db, U).filter(x => x.kind === 'redeem')) === 0, J({ c5, owned }));
});

// ═══ A：API ══════════════════════════════════════════════════════════════════
await attempt('A1', async () => {
  const U = 'uid-late-a1';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '201' });
  putObs(w.db, '201', [{ sta: '1000', sec: T0 - 600, delay: 6 }]);
  putTrain(w.db, { actor: U, trainNo: '202', lnId: '南迴線' });
  putObs(w.db, '202', [{ sta: '1000', sec: T0 - 60, delay: 3 }, { sta: '1010', sec: T0 + 350, delay: 12 }]);
  await w.cron();
  const me = await w.me(U);
  // 202 南迴線（偏遠 ×2）：錄程 27；第 350 秒起晚 → 7.0 km × 2＝14
  ok('A1a chips-me：餘額 13＋13＋27＋14＝67；today.chips 也是 67（加成吃同一個上限，所以也數）',
    me.status === 200 && me.json.balance === 67 && me.json.today.chips === 67 && me.json.today.cap === 500, J({ b: me.json && me.json.balance, today: me.json && me.json.today }));
  const s = await w.summary(U);
  ok('A1b points-summary 2026-07：earned.trip 67（含加成）、lateBonus 27（13＋14）、trips 2、other 0',
    s.status === 200 && s.json.earned.trip === 67 && s.json.lateBonus === 27 && s.json.trips === 2 && s.json.earned.other === 0, J(s));
  const b = await w.bme(U);
  const lb = (b.json && b.json.lateBonus) || [];
  ok('A1d bounty-me 每趟一筆基本點與救援狀態，與誤點加成分開',
    b.json.trips.length === 2 && b.json.trips.every(t => t.rescue && t.basePoints === (t.trainNo === '201' ? 13 : 27)), J(b.json.trips));
  ok('A1c bounty-me 的 lateBonus：兩班 [{ tripDate, trainNo, points, late }]：201 → 13 點晚 6 分、202 → 14 點晚 12 分',
    b.status === 200 && lb.length === 2 &&
    J(lb.slice().sort((x, y) => x.trainNo.localeCompare(y.trainNo))) === J([{ tripDate: D28, trainNo: '201', points: 13, late: 6 }, { tripDate: D28, trainNo: '202', points: 14, late: 12 }]),
    J(lb));
});
await attempt('A2', async () => {
  const U = 'uid-late-a2';
  const w = world({ seed: account(U) });
  putTrain(w.db, { actor: U, trainNo: '203' });
  await w.cron();
  const b = await w.bme(U), s = await w.summary(U);
  ok('A2 [對照 A1] 沒有誤點車：bounty-me lateBonus 是空陣列、points-summary lateBonus 0',
    b.status === 200 && J(b.json.lateBonus) === '[]' && s.json.lateBonus === 0 && s.json.earned.trip === 13, J({ b: b.json && b.json.lateBonus, s: s.json }));
});

const pass = R.filter(r => r.p).length;
console.log(`\n${pass}/${R.length} 通過`);
process.exit(pass === R.length ? 0 : 1);
