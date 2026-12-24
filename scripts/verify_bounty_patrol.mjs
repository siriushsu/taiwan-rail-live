// 「巡軌島民」稱號驗收（伺服器，/api/bounty-me 的 patrol 欄）。
// 達標＝判定合格的錄程滿 5 趟，或在誤點車上錄到滿 2 趟；或帳本有手動給的一列（回報問題的人，ref 'title|patrol|<uid>'、delta 0）。
// 離線：假 D1（scripts/d1_local.mjs，真 SQLite）。跑法：node scripts/verify_bounty_patrol.mjs
import { readFileSync } from 'node:fs';
import { _bounty } from '../worker.js';
import { openTestDb } from './d1_local.mjs';

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
let firebaseUid = null;
globalThis.fetch = async u => {
  if (String(u).includes('identitytoolkit.googleapis.com')) {
    return firebaseUid ? new Response(JSON.stringify({ users: [{ localId: firebaseUid }] })) : new Response('{}', { status: 400 });
  }
  throw new Error('offline: ' + u);
};
const R = [];
const ok = (n, p, msg = '') => { R.push(p); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const limiter = { limit: async () => ({ success: true }) };
const RULES = readFileSync(new URL('../data/bounty_rules.json', import.meta.url), 'utf8');
const ASSETS = { fetch: async () => new Response(RULES) };
const UID = 'uid-patrol-a', DEV = 'device-patrol-a';
const APP = JSON.stringify({ platform: 'ios', app: '2.2.1', simulator: false });
const SIM = JSON.stringify({ platform: 'ios', app: '2.2.1', simulator: true });

function world() {
  const { db, DELAY_DB } = openTestDb(`INSERT INTO bounty_points (actor,uid,points,merged_into,updated_at) VALUES ('${UID}','${UID}',0,NULL,1);`);
  const env = { DELAY_DB, ASSETS, BOUNTY_LIMITER: limiter, AUTH_LIMITER: limiter, FIREBASE_WEB_API_KEY: 'k' };
  let n = 0;
  return {
    db, env,
    trip: (no, { actor = UID, date = '2026-12-01', verdict = 'ok', batches = 2, client = APP } = {}) => {
      for (let i = 0; i < batches; i++) {
        db.prepare("INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,segs,submitted_at,verdict,client) VALUES (?,?,'tra_sched','山線',?,0,?,'[]','[]',?,?,?)")
          .run('s' + ++n, actor, no, date, n, verdict, client);
      }
    },
    late: (no, min, { actor = UID, date = '2026-12-15' } = {}) =>
      db.prepare("INSERT INTO ride_log (actor,trip_date,train_no,sys,car,created_at,late) VALUES (?,?,?,'tra_sched','',1,?)").run(actor, date, no, min),
    given: (actor = UID, ref = 'title|patrol|' + actor) =>
      db.prepare("INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES (?,?,'adjust',0,?,NULL,1,'point')").run('adjust|' + ref, actor, ref),
    me: async (actor = null) => {
      firebaseUid = actor ? null : UID;
      const res = await _bounty.bountyMe(new Request('https://railisland.tw/api/bounty-me' + (actor ? '?actor=' + actor : ''),
        { headers: { 'cf-connecting-ip': '203.0.113.9', ...(actor ? {} : { Authorization: 'Bearer t' }) } }), env);
      return { status: res.status, ...(await res.json()) };
    },
  };
}
const got = async (name, setup, want, actor = null) => {
  const w = world(); setup(w);
  const r = await w.me(actor);
  ok(name, r.status === 200 && r.patrol === want, `status ${r.status} patrol ${JSON.stringify(r.patrol)}`);
};
const trips = (w, k, o) => { for (let i = 0; i < k; i++) w.trip(String(2100 + i), o); };

await got('T1 沒有任何紀錄：沒有稱號', () => {}, null);
await got('T2 合格 4 趟（每趟 2 批）：還沒有', w => trips(w, 4), null);
await got('T3 合格 5 趟：有，來源 rides', w => trips(w, 5), 'rides');
await got('T4 同一班車不同天各算一趟', w => ['01', '02', '03', '04', '05'].forEach(d => w.trip('2100', { date: '2026-12-' + d })), 'rides');
await got('T5 4 趟合格＋3 趟不能用、可疑、還沒判：不算進去', w => { trips(w, 4); w.trip('9001', { verdict: 'unusable' }); w.trip('9002', { verdict: 'suspect' }); w.trip('9003', { verdict: 'pending' }); }, null);
await got('T6 模擬器的趟不算', w => { trips(w, 4); w.trip('9001', { client: SIM }); }, null);
await got('T7 誤點車 1 趟：還沒有', w => { w.late('110', 12); w.late('111', 0); }, null);
await got('T8 誤點車 2 趟：有', w => { w.late('110', 12); w.late('111', 7); }, 'rides');
await got('T9 手動給的人（一趟都沒錄）：有，來源 report', w => w.given(), 'report');
await got('T10 手動給又錄滿 5 趟：寫錄程的謝詞', w => { w.given(); trips(w, 5); }, 'rides');
await got('T11 別人的手動列、別人的錄程都不算我的', w => { w.given('uid-patrol-b'); trips(w, 6, { actor: 'uid-patrol-b' }); w.late('110', 9, { actor: 'uid-patrol-b' }); w.late('111', 9, { actor: 'uid-patrol-b' }); }, null);
await got('T12 沒登入的裝置錄滿 5 趟也有', w => trips(w, 5, { actor: DEV }), 'rides', DEV);
{
  // 給一列 delta 0 的帳本不能動到點數
  const w = world(); w.given();
  const s = w.db.prepare("SELECT COALESCE(SUM(delta),0) n FROM chip_ledger WHERE actor=?").get(UID);
  ok('T13 手動給的那一列不改點數餘額', s.n === 0, JSON.stringify(s));
}

const pass = R.filter(Boolean).length;
console.log(`${pass}/${R.length} 通過`);
process.exitCode = pass === R.length ? 0 : 1;
