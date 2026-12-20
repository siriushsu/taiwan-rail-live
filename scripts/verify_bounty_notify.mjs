// 隔日錄程通知。只用記憶體 SQLite、臨時本機金鑰與假推播服務，攔截所有 fetch。
// 跑法 node --no-warnings scripts/verify_bounty_notify.mjs
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openTestDb } from './d1_local.mjs';
import worker, { _bounty } from '../worker.js';
import { notifyScheduled } from './bounty_notify.mjs';
import { WEATHER_CRON } from './weather_frames.mjs';
import { fcmReset } from './fcm_core.mjs';

const rules = JSON.parse(readFileSync(new URL('../data/bounty_rules.json', import.meta.url)));
const counts = [];
const ok = (msg, pass, detail) => {
  counts.push(!!pass);
  console.log((pass ? '  ok ' : 'FAIL ') + msg + (pass || !detail ? '' : ' ' + JSON.stringify(detail)));
};
const day = '2026-12-20', start = Date.parse(day + 'T17:00:00+08:00');
const judged = Date.parse('2026-12-21T03:30:00+08:00'), morning = Date.parse('2026-12-21T08:02:00+08:00');
const tomorrow = morning + 86400e3, uid = 'uid-user-private', actor = 'device-private';
const ios = 'ab'.repeat(32), fcm = 'dev-test:' + 'z'.repeat(100), topic = 'tw.railisland.app';
const apple = { enabled: true, token: ios, platform: 'ios', topic, lang: 'zh', actor };
const android = { enabled: true, token: fcm, platform: 'android', topic, lang: 'en', actor };
const off = { enabled: false, token: ios };
const pem = key => key.privateKey.export({ type: 'pkcs8', format: 'pem' });
const auth = {
  APNS_KEY_ID: 'test', APNS_TEAM_ID: 'test', APNS_KEY_P8: pem(generateKeyPairSync('ec', { namedCurve: 'P-256' })),
  FIRESTORE_PROJECT_ID: 'test', FIRESTORE_SERVICE_ACCOUNT_EMAIL: 'local@example.invalid',
  FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY: pem(generateKeyPairSync('rsa', { modulusLength: 2048 })),
};
let calls = [], unexpected = [], respond, background;
const fakeFetch = async (url, init = {}) => {
  const u = new URL(String(url));
  if (u.hostname === 'identitytoolkit.googleapis.com')
    return JSON.parse(init.body).idToken === 'good' ? Response.json({ users: [{ localId: uid }] }) : Response.json({}, { status: 401 });
  if (u.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'fake', expires_in: 3600 });
  const apns = ['api.push.apple.com', 'api.sandbox.push.apple.com'].includes(u.hostname);
  if (apns || u.hostname === 'fcm.googleapis.com') {
    const body = JSON.parse(init.body);
    const req = { host: u.hostname, headers: init.headers, data: apns ? body : body.message.data, android: body.message?.android };
    calls.push(req);
    return respond ? respond(req) : Response.json({});
  }
  if (background) return Response.json({}, { status: 503 }); // 排程測試的天氣與公告回應
  unexpected.push(u.hostname);
  throw new Error('本機驗證不允許連網');
};
globalThis.fetch = fakeFetch;
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
function world() {
  calls = []; respond = null; background = false;
  _bounty.bountyResetMemCaches(); fcmReset();
  const { db, DELAY_DB } = openTestDb();
  const env = { ...auth, DELAY_DB, FIREBASE_WEB_API_KEY: 'fake', BOUNTY_NOW: String(start),
    ASSETS: { fetch: async () => Response.json(rules) } };
  const api = async (b, { method = 'POST', header, path = 'bounty-notify', now = start } = {}) => {
    const headers = { 'content-type': 'application/json', ...(header ? { Authorization: header } : {}) };
    const req = new Request('https://offline.invalid/api/' + path, { method, headers, ...(method === 'GET' ? {} : { body: JSON.stringify(b) }) });
    const r = await worker.fetch(req, { ...env, BOUNTY_NOW: String(now) }, { waitUntil: () => {} });
    return { status: r.status, ...await r.json() };
  };
  const run = (now = morning) => notifyScheduled(env, now, async () => rules, fakeFetch);
  const devices = () => db.prepare('SELECT * FROM bounty_notify_devices ORDER BY token').all();
  const receipts = () => db.prepare('SELECT * FROM bounty_notify_days').all();
  let id = 0;
  const put = (no, verdict = 'ok', time = judged, who = actor, sys = 'tra_sched', sim = false) => {
    db.prepare(`INSERT INTO bounty_samples (id,actor,sys,ln_id,train_no,dir,trip_date,payload,submitted_at,verdict,verdict_at,client)
      VALUES (?,?,?,'private-line',?,0,?,'[]',?,?,?,?)`)
      .run('s' + ++id, who, sys, no, day, start, verdict, verdict === 'pending' ? null : time, JSON.stringify({ simulator: sim }));
  };
  const credit = (ref, delta, kind = 'trip') => db.prepare("INSERT INTO chip_ledger (id,actor,kind,delta,ref,day,created_at,unit) VALUES (?,?,?,?,?,?,?,'point')")
    .run('l' + ++id, actor, kind, delta, ref, day, judged);
  return { db, env, api, put, credit, run, devices, receipts };
}

{
  const w = world();
  ok('N1 預設無訂閱，沒有任何通知', !await w.run() && !calls.length);
  ok('N2 僅接受 POST 與明確的布林開關', (await w.api(null, { method: 'GET' })).status === 405 &&
    (await w.api({ ...apple, enabled: 1 })).status === 400 && (await w.api({ ...apple, enabled: undefined })).status === 400);
  ok('N3 拒絕錯誤平台、topic、語言和 token', (await w.api({ ...apple, platform: 'x' })).status === 400 &&
    (await w.api({ ...apple, topic: 'other' })).status === 400 && (await w.api({ ...apple, lang: 'x' })).status === 400 &&
    (await w.api({ ...apple, token: 'bad' })).status === 400);
  ok('N4 啟用須有身分，壞掉的 Bearer 不退回匿名', (await w.api({ ...apple, actor: undefined })).status === 400 &&
    (await w.api(apple, { header: 'Bearer bad' })).status === 401 && !w.devices().length);
  w.env.BOUNTY_LIMITER = { limit: async () => ({ success: false }) };
  ok('N5 限流先於寫入', (await w.api(apple)).status === 429 && !w.devices().length);
  delete w.env.BOUNTY_LIMITER;
  const added = await w.api(apple);
  ok('N6 匿名綁定成功，獨立於營運通知', added.status === 200 && added.ok && w.devices()[0].actor === actor &&
    w.db.prepare('SELECT COUNT(*) n FROM rail_push_devices').get().n === 0);
  await w.api({ ...apple, lang: 'ko' }, { now: judged + 10 });
  ok('N7 語言更新、重試註冊保留首次啟用時間', w.devices().length === 1 && w.devices()[0].since_ms === start && w.devices()[0].lang === 'ko');
  w.env.BOUNTY_WRITES = 'off';
  ok('N8 暫停時不接受啟用或推播，仍可不登入關閉，重送冪等', (await w.api(apple)).status === 503 && !await w.run() &&
    (await w.api(off)).ok && (await w.api(off)).ok && !w.devices().length);
}
{
  const w = world();
  await w.api(apple); await w.api(android);
  w.put('priv100', 'ok', start - 10); // 訂閱前
  w.put('priv101'); w.put('priv101'); w.put('priv101', 'unusable'); // 混合三批一趟
  w.put('priv102', 'unusable'); w.put('priv103'); w.put('priv103', 'pending');
  w.put('priv104', 'ok', judged, actor, 'tra_sched', true);
  w.put('priv105', 'ok', judged, 'another-device');
  const ref = 'device-before-merge|' + day + '|priv101';
  w.credit(ref, 10); w.credit(ref + '|topup|12', 2); w.credit('late|' + ref + '|5', 5, 'adjust');
  w.credit('plus|' + ref, 6, 'adjust'); w.credit('rejudge|' + ref, 1, 'adjust');
  w.db.prepare("INSERT INTO ride_log (actor,trip_date,train_no,sys,created_at,late) VALUES (?,?,?,'tra_sched',?,7)").run(actor, day, 'priv101', judged);
  ok('N9 08:00 以前不發', !await w.run(morning - 3 * 60e3) && !calls.length);
  const sent = await w.run();
  ok('N10 每裝置一則，合併多批，略過舊結果、未判完、模擬器與其他身分', calls.length === 2 && sent?.sent === 2 &&
    calls.every(x => x.data.kind === 'bounty_result' && x.data.day === day), { calls, sent });
  const a = calls.find(c => c.data.aps), g = calls.find(c => c.android);
  ok('N11 APNs 頂層與 aps.alert 一致，錄程 13 加誤點 5，含救援，不計通行證', a?.data.body.includes('2 趟中有 1 趟') &&
    a.data.body.includes('18 點') && a.data.body.includes('救援 1 趟') && a.data.aps.alert.body === a.data.body &&
    a.data.aps.alert.title === a.data.title && a.headers['apns-topic'] === topic && a.headers['apns-push-type'] === 'alert', a);
  ok('N12 FCM data-only 只送字串，有英語、時效和當日合併鍵', g?.data.body.includes('18') && g.data.title === 'Recording results ready' &&
    Object.keys(g.data).sort().join() === 'body,day,kind,title' && g.android.ttl === '10800s' && g.android.collapse_key === a?.headers['apns-collapse-id'], g);
  ok('N13 鎖屏沒有車次、路線、裝置或帳號欄位，去重表只存摘要', !/priv|actor|token|uid|train|lnId/.test(JSON.stringify(calls.map(x => x.data))) &&
    w.receipts().length === 2 && !JSON.stringify(w.receipts()).includes(ios));
  await w.run(morning + 5 * 60e3);
  ok('N14 同日重跑不重送', calls.length === 2);
  w.db.prepare("UPDATE bounty_samples SET verdict='unusable',verdict_at=? WHERE verdict='pending'").run(tomorrow - 3 * 3600e3);
  await w.run(tomorrow);
  ok('N15 隔日補判舊營運日，前次未完成的一趟獨立通知，零點也可查看', calls.length === 4 &&
    calls.some(c => c.data.body.includes('1 趟中有 1 趟') && c.data.body.includes('共 0 點')), calls);
}
{
  const w = world();
  await w.api(apple);
  w.put('100', 'ok', start - 1); w.put('200', 'pending');
  ok('N16 只含歷史與 pending 時不通知', (await w.run())?.sent === 0 && !calls.length);
  w.db.prepare("UPDATE bounty_samples SET verdict='unusable',verdict_at=? WHERE verdict='pending'").run(tomorrow - 1000);
  await w.run(tomorrow);
  ok('N17 沒有採用也能查結果，未判定不能先報零', calls.length === 1 && calls[0].data.body.includes('0 趟資料獲採用') && calls[0].data.body.includes('0 點'));
}
{
  const w = world();
  const login = { header: 'Bearer good' };
  await w.api(apple);
  const merged = await w.api({ actor }, { ...login, path: 'bounty-merge' });
  ok('N18 合併移除原匿名訂閱，不自動升格成登入訂閱', merged.status === 200 && !w.devices().length && (await w.api(apple)).status === 401, merged);
  const r = await w.api({ ...apple, actor: undefined }, login);
  ok('N19 登入只認 Bearer，帳號不得以匿名身分綁定', r.ok && w.devices()[0].account === 1 && w.devices()[0].actor === uid &&
    (await w.api({ ...android, actor: uid })).status === 401);
  await w.api({ ...android, actor: 'unrelated-device' });
  await _bounty.bountyPurgeUid(w.env, uid, actor);
  ok('N20 刪帳清除本人訂閱，保留其他人', w.devices().length === 1 && w.devices()[0].actor === 'unrelated-device');
}
{
  const w = world();
  await w.api(apple); w.put('111');
  await w.api({ ...apple, actor: 'new-device-user', lang: 'ja' }, { now: judged + 30 });
  w.put('111', 'ok', judged, 'new-device-user');
  await w.run();
  ok('N21 裝置換人不送前帳結果，也不回溯新帳舊資料', !calls.length);
}
{
  const w = world();
  await w.api(apple); w.put('111');
  await Promise.all([w.run(), w.run()]);
  ok('N22 兩發重疊只送一次', calls.length === 1 && w.receipts().length === 1);
  await w.api(off); await w.api(apple, { now: morning + 1 });
  w.put('112', 'ok', morning + 2);
  w.db.prepare('UPDATE bounty_notify_devices SET due_ms=?').run(morning + 3);
  await w.run(morning + 4);
  ok('N23 關閉重開、重新排隊也不會在同天送第二則', calls.length === 1);
}
{
  const w = world();
  await w.api(apple); w.put('111');
  respond = () => Response.json({}, { status: 503 });
  const first = await w.run();
  respond = null;
  await w.run(morning + 5 * 60e3);
  ok('N24 明確拒送先退避', first.failed === 1 && calls.length === 1 && !w.receipts().length);
  await w.run(morning + 15 * 60e3);
  ok('N25 明確拒送重試後成功，保留一個當日名額', calls.length === 2 && w.receipts().length === 1);
}
{
  const w = world();
  await w.api(android); w.put('111');
  respond = () => { throw new Error('測試逾時'); };
  const failed = await w.run();
  await w.run(morning + 15 * 60e3); await w.run(tomorrow);
  ok('N26 逾時結果不明不重送', failed.unknown === 1 && calls.length === 1);
}
{
  const w = world();
  await w.api(apple); await w.api(android); w.put('111');
  respond = req => req.android ? Response.json({ error: { status: 'UNREGISTERED' } }, { status: 404 }) : Response.json({}, { status: 410 });
  ok('N27 APNs 與 FCM 失效 token 均移除', (await w.run()).expired === 2 && w.devices().length === 0);
}
{
  const w = world();
  await w.api(apple); w.put('111');
  const batch = w.env.DELAY_DB.batch;
  w.env.DELAY_DB.batch = async st => {
    if (st[0]._sql.includes('INSERT INTO bounty_notify_days')) await w.api(off);
    return batch(st);
  };
  await w.run();
  ok('N28 送出前若已停用，最後一道交易會攔下', !calls.length && !w.receipts().length);
}
{
  const w = world();
  w.db.exec('DROP TABLE bounty_notify_devices; DROP TABLE bounty_notify_days; DROP INDEX idx_bounty_notify_results;');
  const merged = await w.api({ actor }, { header: 'Bearer good', path: 'bounty-merge' });
  await _bounty.bountyPurgeUid(w.env, uid, actor);
  ok('N29 缺少 0035 時註冊回 503，排程、舊帳合併與刪帳不受影響',
    merged.status === 200 && !await w.run() && (await w.api({ ...apple, actor: 'brand-new-device' })).status === 503);
}
{
  const w = world();
  await w.api({ ...apple, lang: 'ja' }); await w.api({ ...android, lang: 'ko' });
  w.put('111'); w.put('111', 'ok', judged, actor, 'thsr_sched');
  background = true;
  const save = [console.log, console.error];
  try {
    console.log = console.error = () => {};
    await worker.scheduled({ cron: WEATHER_CRON, scheduledTime: morning }, w.env, { waitUntil: () => {} });
  } finally { [console.log, console.error] = save; background = false; }
  ok('N30 既有天氣排程即使上游失敗仍處理通知，日韓文可用，跨系統撞號省略點數',
    calls.length === 2 && calls.some(c => c.data.title.includes('判定')) && calls.some(c => c.data.title.includes('판정')) &&
    calls.every(c => !/ポイント|포인트/.test(c.data.body)), calls);
}
{
  const w = world();
  for (let i = 1; i <= 65; i++) await w.api({ ...apple, token: i.toString(16).padStart(64, '0') });
  w.put('900');
  const sql = [], prepare = w.env.DELAY_DB.prepare;
  w.env.DELAY_DB.prepare = s => { sql.push(s); return prepare(s); };
  const one = await w.run(), two = await w.run(morning + 5 * 60e3);
  ok('N31 每發最多 60 台，下一發接著送，沒有重複', one?.sent === 60 && two?.sent === 5 && calls.length === 65 &&
    w.receipts().length === 65, { one, two });
  const plan = match => w.db.prepare('EXPLAIN QUERY PLAN ' + sql.find(s => match.test(s))).all().map(x => x.detail).join(' ');
  const due = plan(/SELECT \* FROM bounty_notify_devices/), judged = plan(/WITH changed/);
  ok('N32 查訂閱走到期索引、查結果走判定與車次索引，不逐裝置掃歷史', due.includes('idx_bounty_notify_due') &&
    /SEARCH s .*idx_bounty_notify_results/.test(judged) && /SEARCH s .*idx_samples_trip/.test(judged), { due, judged });
}
{
  const w = world();
  await w.api(apple); w.put('901');
  const batch = w.env.DELAY_DB.batch;
  w.env.DELAY_DB.batch = async st => {
    if (st[0]._sql.includes('INSERT INTO bounty_notify_days')) w.put('901', 'pending');
    return batch(st);
  };
  await w.run();
  ok('N33 查詢後至實際發送前又補傳同班，暫停推播', !calls.length && !w.receipts().length);
}
{
  const w = world();
  await w.api(apple); w.put('902');
  respond = r => r.host === 'api.push.apple.com' ? Response.json({ reason: 'BadDeviceToken' }, { status: 400 }) : Response.json({});
  const res = await w.run();
  ok('N34 APNs 正式環境明確拒絕後改送沙盒並記住適用環境', res.sent === 1 && calls.length === 2 &&
    w.devices()[0].apns_env === 'sandbox' && calls[1].host === 'api.sandbox.push.apple.com');
}
{
  const w = world();
  await w.api({ ...apple, actor: undefined }, { header: 'Bearer good' });
  w.put('903', 'ok', judged, uid);
  w.db.prepare("INSERT INTO ride_log (actor,trip_date,train_no,sys,created_at,late) VALUES (?,?,?,'tra_sched',?,5)").run(uid, day, '903', judged);
  await w.run();
  ok('N35 已登入收件人即使領滿 0 點仍有可證明的救援', calls.length === 1 && calls[0].data.body.includes('0 點') &&
    calls[0].data.body.includes('救援 1 趟') && !JSON.stringify(calls[0].data).includes(uid));
}
{
  const w = world();
  await w.api(apple); w.put('904');
  delete w.env.APNS_KEY_P8;
  const first = await w.run();
  w.env.APNS_KEY_P8 = auth.APNS_KEY_P8;
  const second = await w.run(morning + 15 * 60e3);
  ok('N36 缺憑證不佔名額，補上後才真正發送', first.failed === 1 && second.sent === 1 && calls.length === 1);
}
{
  const w = world();
  await w.api({ ...apple, actor: uid }); // 當時尚未出現的 uid
  await w.api(android, { header: 'Bearer good' });
  w.put('905', 'ok', judged, uid);
  await w.run();
  ok('N37 帳號第一次登入後，先前以同名字串註冊的匿名裝置收不到通知', calls.length === 1 && calls[0].android);
}
ok('N38 全程沒有未預期的外連嘗試', !unexpected.length, unexpected);
const pass = counts.filter(Boolean).length;
console.log(`\n${pass}/${counts.length} 通過`);
if (pass !== counts.length) process.exitCode = 1;
