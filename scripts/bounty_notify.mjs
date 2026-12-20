// 錄程判定通知。只用獨立訂閱，不從營運提醒、跟車卡或等車卡借 token。
// 排程以台北日去重，點開後由 App 重新驗證身分取得自己的錄程，不把車號、站名或身分放進通知。
import { railPushTokenOK, railPushTopicOK, apnsSend } from './rail_push.mjs';
import { laJwt, laJwtReset } from './la_push_core.mjs';
import { fcmConfigured, fcmAuth, fcmReset, fcmSend } from './fcm_core.mjs';
import { taipeiDay, lateStampRule } from './bounty_chips_core.mjs';

const DAY = 86400e3, MINUTE = 60e3, BATCH = 60, PARALLEL = 8;
const morning = now => Math.floor(now / DAY) * DAY; // UTC 零時即台北 08:00
const hashOf = async token => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))),
  x => x.toString(16).padStart(2, '0')).join('');
export const notifySchema = async db => !!await db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type='table' AND name=?").bind('bounty_notify_devices').first();
export function validNotifyDevice(b) {
  if (b?.enabled === false) return railPushTokenOK(b.token, 'ios') || railPushTokenOK(b.token, 'android');
  return b?.enabled === true && railPushTokenOK(b.token, b.platform) && railPushTopicOK(b.topic) && ['zh', 'en', 'ja', 'ko'].includes(b.lang);
}

// 檢查與寫入在同一句完成，避免匿名訂閱在查身分後才被併入別人的帳號。
// 同一個身分更新語言、重送註冊不改起算時間。換人或關閉再開一律重新起算。
export async function setNotify(db, b, actor, account, now) {
  if (!b.enabled) {
    await db.prepare('DELETE FROM bounty_notify_devices WHERE token=?').bind(b.token).run();
    return true;
  }
  const same = 'bounty_notify_devices.actor=excluded.actor AND bounty_notify_devices.account=excluded.account';
  const r = await db.prepare(`INSERT INTO bounty_notify_devices (token,actor,account,platform,topic,lang,revision,since_ms,due_ms)
    SELECT ?,?,?,?,?,?,?,?,? WHERE ${account
      ? 'EXISTS (SELECT 1 FROM bounty_points WHERE actor=? AND uid=actor AND merged_into IS NULL)'
      : 'NOT EXISTS (SELECT 1 FROM bounty_points WHERE actor=? AND (uid IS NOT NULL OR merged_into IS NOT NULL))'}
    ON CONFLICT(token) DO UPDATE SET actor=excluded.actor, account=excluded.account, platform=excluded.platform,
      topic=excluded.topic, lang=excluded.lang, revision=excluded.revision,
      apns_env=CASE WHEN bounty_notify_devices.topic=excluded.topic THEN bounty_notify_devices.apns_env END,
      since_ms=CASE WHEN ${same} THEN bounty_notify_devices.since_ms ELSE excluded.since_ms END,
      due_ms=CASE WHEN ${same} THEN bounty_notify_devices.due_ms ELSE excluded.due_ms END,
      attempts=CASE WHEN ${same} THEN bounty_notify_devices.attempts ELSE 0 END`)
    .bind(b.token, actor, account ? 1 : 0, b.platform, b.topic, b.lang, crypto.randomUUID(), now, morning(now) + DAY, actor).run();
  return r.meta.changes === 1;
}

// 只看啟用之後判完的趟。補傳晚到的舊營運日也能命中。找到新判定後，回頭讀整趟所有批次，
// 決不能只看有 verdict_at 的列就把還在等判定的趟當作完成。帳本未存系統，撞號時省略點數。
const CHANGED = `WITH changed AS (
  SELECT a.key AS i, s.actor, s.trip_date, s.train_no, s.sys
  FROM json_each(?) a CROSS JOIN bounty_samples s INDEXED BY idx_bounty_notify_results
  WHERE s.actor=json_extract(a.value,'$[0]') AND s.verdict_at>json_extract(a.value,'$[1]') AND s.verdict_at<=?
  GROUP BY a.key,s.actor,s.trip_date,s.train_no,s.sys)
  SELECT c.i,c.actor,c.trip_date,c.train_no,c.sys,MAX(s.verdict='ok' AND s.sys=c.sys) AS adopted,
    COUNT(DISTINCT s.sys) AS systems, MAX(CASE WHEN s.sys=c.sys THEN s.verdict_at END) AS finished
  FROM changed c CROSS JOIN bounty_samples s INDEXED BY idx_samples_trip
  WHERE s.actor=c.actor AND s.trip_date=c.trip_date AND s.train_no=c.train_no
  GROUP BY c.i,c.actor,c.trip_date,c.train_no,c.sys
  HAVING MAX(s.sys=c.sys AND (s.verdict='pending' OR s.verdict_at IS NULL))=0 AND finished<=?
    AND MAX(CASE WHEN s.sys=c.sys AND json_valid(s.client) THEN json_type(s.client,'$.simulator') IS 'true' ELSE 0 END)=0`;

// 已入帳的基本點（含重判、補差額）與誤點加成。合併帳號不改 ref，從尾端取營運日和車次。
async function enrich(db, rows, chips) {
  const days = JSON.stringify([...new Map(rows.map(r => [r.actor + '|' + r.trip_date, [r.actor, r.trip_date]])).values()]);
  const [ledger, log] = await db.batch([
    db.prepare(`SELECT l.actor,l.ref,l.kind,CASE WHEN l.unit='chip' THEN l.delta*? ELSE l.delta END AS points
      FROM json_each(?) a CROSS JOIN chip_ledger l INDEXED BY idx_chip_ledger_actor_day
      WHERE l.actor=json_extract(a.value,'$[0]') AND l.day=json_extract(a.value,'$[1]')
        AND (l.kind='trip' OR (l.kind='adjust' AND (substr(l.ref,1,8)='rejudge|' OR substr(l.ref,1,5)='late|')))`)
      .bind(chips.chipToPoints, days),
    db.prepare(`SELECT r.actor,r.trip_date,r.train_no,r.sys,r.late FROM json_each(?) a CROSS JOIN ride_log r INDEXED BY sqlite_autoindex_ride_log_1
      WHERE r.actor=json_extract(a.value,'$[0]') AND r.trip_date=json_extract(a.value,'$[1]') AND r.late>0`).bind(days),
  ]);
  const base = new Map(), bonus = new Map(), rescue = new Set(), stamp = lateStampRule(chips);
  for (const r of ledger.results) {
    const parts = String(r.ref).split('|'), late = r.kind === 'adjust' && parts[0] === 'late';
    if (late) parts.pop();
    else if (parts.at(-2) === 'topup') parts.splice(-2);
    const map = late ? bonus : base, key = r.actor + '|' + parts.slice(-2).join('|');
    map.set(key, (map.get(key) || 0) + r.points);
  }
  for (const r of log.results) if (stamp && r.sys === stamp.sys && r.late >= stamp.minLate)
    rescue.add(`${r.actor}|${r.trip_date}|${r.train_no}|${r.sys}`);
  for (const r of rows) {
    const key = `${r.actor}|${r.trip_date}|${r.train_no}`;
    r.points = r.systems === 1 ? (base.get(key) || 0) + (r.sys === 'tra_sched' ? bonus.get(key) || 0 : 0) : null;
    r.rescue = rescue.has(key + '|' + r.sys);
  }
}

export function notifyPayload(rows, lang) {
  const n = rows.length, a = rows.filter(r => r.adopted).length, k = rows.filter(r => r.rescue).length;
  const p = rows.every(r => Number.isFinite(r.points)) ? rows.reduce((s, r) => s + r.points, 0) : null;
  const day = rows.map(r => r.trip_date).sort().at(-1);
  const [title, adopted, points, rescue, more] = ({
    zh: ['錄程判定完成', `${n} 趟中有 ${a} 趟資料獲採用`, `錄程與誤點加成共 ${p} 點`, `誤點救援 ${k} 趟`, '點開查看詳情'],
    en: ['Recording results ready', `Data used from ${a} of ${n} trips`, `${p} trip and delay points earned`, `${k} delay rescues`, 'Tap for details'],
    ja: ['乗車記録の判定が完了しました', `${n} 回中 ${a} 回のデータを採用`, `記録と遅延ボーナスの合計 ${p} ポイント`, `遅延レスキュー ${k} 回`, 'タップして詳細を確認'],
    ko: ['승차 기록 판정 완료', `${n}건 중 ${a}건의 데이터 채택`, `기록 및 지연 보너스 총 ${p}포인트`, `지연 구조 ${k}건`, '눌러서 자세히 보기'],
  })[lang];
  const body = [adopted, p == null ? null : points, k ? rescue : null, more].filter(Boolean).join(' · ');
  return { kind: 'bounty_result', day, title, body };
}

// 出網前先佔住該裝置今天的名額，並在同一筆交易前移判定時間。中斷、回應不明都不重送。
// 最後再比對訂閱、帳號狀態與整趟判定，避免排隊時登出、併入帳號或又上傳新的一批。
async function reserve(db, d, rows, now, tomorrow) {
  const day = taipeiDay(now), hash = await hashOf(d.token), claim = crypto.randomUUID();
  const keys = JSON.stringify(rows.map(r => [r.trip_date, r.train_no, r.sys, r.finished, r.systems]));
  const [result] = await db.batch([
    db.prepare(`INSERT INTO bounty_notify_days (device_hash,day,claim)
      SELECT ?,?,? FROM bounty_notify_devices d LEFT JOIN bounty_points p ON p.actor=d.actor
      WHERE d.token=? AND d.revision=? AND d.due_ms<=? AND d.since_ms=? AND p.merged_into IS NULL
        AND ((d.account=1 AND p.uid=d.actor) OR (d.account=0 AND p.uid IS NULL))
        AND NOT EXISTS (SELECT 1 FROM json_each(?) k CROSS JOIN bounty_samples s INDEXED BY idx_samples_trip
          WHERE s.actor=d.actor AND s.trip_date=json_extract(k.value,'$[0]') AND s.train_no=json_extract(k.value,'$[1]')
            AND ((s.sys=json_extract(k.value,'$[2]') AND (s.verdict='pending' OR s.verdict_at IS NULL OR s.verdict_at>json_extract(k.value,'$[3]')))
              OR (s.sys<>json_extract(k.value,'$[2]') AND json_extract(k.value,'$[4]')=1)))
      ON CONFLICT(device_hash) DO UPDATE SET day=excluded.day,claim=excluded.claim WHERE bounty_notify_days.day<excluded.day`)
      .bind(hash, day, claim, d.token, d.revision, now, d.since_ms, keys),
    db.prepare(`UPDATE bounty_notify_devices SET due_ms=?,since_ms=?,attempts=0
      WHERE token=? AND revision=? AND EXISTS (SELECT 1 FROM bounty_notify_days WHERE device_hash=? AND claim=?)`)
      .bind(tomorrow, now, d.token, d.revision, hash, claim),
  ]);
  return result.meta.changes === 1 ? { hash, claim } : null;
}

async function deliver(env, db, d, rows, now, auth, fetchImpl) {
  const tomorrow = morning(now) + DAY;
  const defer = () => db.prepare('UPDATE bounty_notify_devices SET due_ms=? WHERE token=? AND revision=? AND due_ms<=?')
    .bind(tomorrow, d.token, d.revision, now).run();
  const ios = d.platform === 'ios', info = notifyPayload(rows, d.lang);
  const reserved = auth ? await reserve(db, d, rows, now, tomorrow) : null;
  if (auth && !reserved) { await defer(); return 'skipped'; }
  const collapseId = 'bounty-' + taipeiDay(now), ttlSec = 3 * 3600;
  const response = !auth ? null : ios
    ? await apnsSend(env, auth, d, { ...info, aps: { alert: { title: info.title, body: info.body }, sound: 'default', 'thread-id': 'bounty-result' } },
      { collapseId, ttlSec }, fetchImpl)
    : await fcmSend(auth, { token: d.token, data: info, android: { priority: 'HIGH', ttl: ttlSec + 's', collapse_key: collapseId } }, fetchImpl);
  if (response?.ok) {
    if (ios && response.env !== d.apns_env) await db.prepare('UPDATE bounty_notify_devices SET apns_env=? WHERE token=? AND revision=?')
      .bind(response.env, d.token, d.revision).run();
    return 'sent';
  }
  if (response?.status === 0) return 'unknown'; // 連線中斷，無法確認是否已投遞
  if (ios ? response?.status === 410 || ['BadDeviceToken', 'DeviceTokenNotForTopic'].includes(response?.reason)
    : ['UNREGISTERED', 'SENDER_ID_MISMATCH'].includes(response?.code) || (response?.code === 'INVALID_ARGUMENT' && d.attempts >= 2)) {
    await db.prepare('DELETE FROM bounty_notify_devices WHERE token=? AND revision=?').bind(d.token, d.revision).run();
    return 'expired';
  }
  if (response?.status === 401 || response?.status === 403) { if (ios) laJwtReset(); else fcmReset(); }
  // 明確被拒或尚未出網才可解除名額，當天最多重試兩次。舊工作不能覆寫新訂閱。
  const again = d.attempts < 2;
  const retry = db.prepare('UPDATE bounty_notify_devices SET since_ms=?,due_ms=?,attempts=? WHERE token=? AND revision=? AND since_ms=?')
    .bind(d.since_ms, again ? now + (d.attempts + 1) * 15 * MINUTE : tomorrow, again ? d.attempts + 1 : 0, d.token, d.revision, reserved ? now : d.since_ms);
  if (reserved) await db.batch([retry, db.prepare('DELETE FROM bounty_notify_days WHERE device_hash=? AND claim=?').bind(reserved.hash, reserved.claim)]);
  else await retry.run();
  return 'failed';
}

// 每五分鐘借用天氣排程一批，每裝置每天查一次。未判完時若往後補判，其 verdict_at 會再次命中。
// 沒有到期訂閱時只查到期索引，沒有新判定時不讀規則、不換推播憑證。
export async function notifyScheduled(env, now, rulesOf, fetchImpl = fetch) {
  const db = env.DELAY_DB;
  if (!db || now - morning(now) >= 12 * 3600e3 || String(env.BOUNTY_WRITES).toLowerCase() === 'off') return null;
  const day = taipeiDay(now), tomorrow = morning(now) + DAY;
  let devices;
  try {
    devices = (await db.prepare(`SELECT * FROM bounty_notify_devices WHERE due_ms<=? ORDER BY due_ms,token LIMIT ?`).bind(now, BATCH).all()).results;
  } catch (e) {
    if (/no such table: (?:main\.)?bounty_notify_devices/i.test(String(e))) return null;
    throw e;
  }
  if (now - morning(now) < 5 * MINUTE) await db.prepare('DELETE FROM bounty_notify_days WHERE day<?').bind(day).run();
  if (!devices.length) return null;
  const keys = JSON.stringify(devices.map(d => [d.actor, d.since_ms]));
  const changed = (await db.prepare(CHANGED).bind(keys, now, now).all()).results;
  const jobs = [], idle = [], stat = { checked: devices.length, sent: 0, failed: 0, unknown: 0, expired: 0, skipped: 0 };
  for (const [i, d] of devices.entries()) {
    const rows = changed.filter(r => r.i === i);
    if (rows.length) jobs.push({ d, rows });
    else idle.push(db.prepare('UPDATE bounty_notify_devices SET due_ms=?,since_ms=?,attempts=0 WHERE token=? AND revision=? AND due_ms<=?')
      .bind(tomorrow, now, d.token, d.revision, now));
  }
  if (idle.length) await db.batch(idle);
  if (!jobs.length) return stat;
  const rules = await rulesOf(env);
  await enrich(db, changed, rules.chips);
  const auth = {};
  if (jobs.some(j => j.d.platform === 'ios') && env.APNS_KEY_P8 && env.APNS_KEY_ID && env.APNS_TEAM_ID)
    auth.ios = await laJwt(env).catch(() => null);
  if (jobs.some(j => j.d.platform === 'android') && fcmConfigured(env))
    auth.android = await fcmAuth(env, fetchImpl, now).catch(() => null);
  for (let i = 0; i < jobs.length; i += PARALLEL) {
    await Promise.all(jobs.slice(i, i + PARALLEL).map(async ({ d, rows }) => {
      try { stat[await deliver(env, db, d, rows, now, auth[d.platform], fetchImpl)]++; }
      catch { stat.failed++; } // token 與憑證不進 log。交易若已保留名額，下次不會再送。
    }));
  }
  return stat;
}
