// 旅客事故回報的推播文字與發送（規則在 incident_report.mjs）。
// 送給誰：正在跟車或等車、而且看的是同一條線的人。不推全體；使用者關掉那個系統的通知就不送。
//   新版 App 報到時帶 lines（系統|路線），照路線比對。
//   舊版 App 只報系統：捷運、輕軌、高鐵、林鐵照系統送，台鐵太大不送。舊版只送 iOS（舊版 Android 分不出靜音與有聲）。
// 推播只在結束時送給收過的人（rail_push_recipients，incident＝'inc-<編號>'）。
import { laJwt, laJwtReset } from './la_push_core.mjs';
import { fcmConfigured, fcmAuth, fcmReset, fcmSend } from './fcm_core.mjs';
import { apnsSend } from './rail_push.mjs';
import places from '../data/incident_places.json' with { type: 'json' };

const BATCH = 200, PARALLEL = 20, FAIL_MAX = 3, LOCK_MS = 2 * 60e3;
const TTL_SEC = 20 * 60; // 手機沒網路超過這麼久才收到就沒用了
const LANGS = ['zh', 'en', 'ja'];
const URL_STATUS = 'railisland://open/rail-status?sys=';
// 環狀線由新北捷運營運，跟車卡報的系統可能是北捷
const SYS_ALIAS = { ntmetro: ['ntmetro', 'trtc'] };

export const KIND_TEXT = {
  accident: { zh: '有列車或平交道事故', en: 'Train or level crossing accident', ja: '列車または踏切の事故' },
  person: { zh: '軌道上有人', en: 'Person on the tracks', ja: '線路内に人' },
  injury: { zh: '有人受傷或身體不適', en: 'Someone injured or unwell', ja: 'けが人または急病人' },
  conflict: { zh: '有旅客衝突', en: 'Conflict between passengers', ja: '乗客同士のトラブル' },
  smoke: { zh: '有煙霧或火警', en: 'Smoke or fire', ja: '煙または火災' },
  suspicious: { zh: '有可疑物品', en: 'Suspicious item', ja: '不審物' },
  obstacle: { zh: '軌道有異物', en: 'Object on the tracks', ja: '線路内に障害物' },
  equipment: { zh: '有車門或設備故障', en: 'Door or equipment failure', ja: 'ドアまたは設備の故障' },
};
// 這一站有哪些路線（同一個系統）：通知同線的人時，轉乘站的每一條線都算
export const linesAt = (sys, station) => places.lines.filter(l => l.sys === sys && l.stations.some(s => s[0] === station)).map(l => sys + '|' + l.id);
export const stationNames = (sys, station) => {
  for (const l of places.lines) if (l.sys === sys) for (const s of l.stations) if (s[0] === station) return { zh: s[0], en: s[3], ja: s[4] };
  return { zh: station, en: station, ja: station };
};
const hm = ms => new Date(ms + 8 * 3600e3).toISOString().slice(11, 16);
const stop = z => /站$/.test(z) ? z : z + '站';

export function noticeText(ev, stage, why) {
  const n = stationNames(ev.sys, ev.station), k = KIND_TEXT[ev.kind], at = hm(ev.created_ms), c = ev.reports;
  const care = { zh: '請留意現場與站方廣播。', en: 'Please follow staff instructions and announcements.', ja: '現地の状況と駅の放送にご注意ください。' };
  if (stage === 'ended') {
    const body = {
      ended: { zh: '現場旅客表示狀況已結束。', en: 'Passengers on site say it is over.', ja: '現地の乗客によると、状況は収まりました。' },
      expired: { zh: '30 分鐘沒有新的回報，標記已撤下。', en: 'No new reports for 30 minutes, so the marker was removed.', ja: '30分間新しい報告がないため、表示を取り下げました。' },
      removed: { zh: '現場有多位旅客表示沒有看到，標記已撤下。', en: 'Several passengers on site did not see it, so the marker was removed.', ja: '現地の複数の乗客が確認できなかったため、表示を取り下げました。' },
      admin: { zh: '這則旅客回報已撤下。', en: 'This passenger report was removed.', ja: 'この乗客からの報告は取り下げました。' },
    }[why];
    return { title: { zh: `${stop(n.zh)}的旅客回報已結束`, en: `Passenger report closed: ${n.en}`, ja: `${n.ja}の乗客からの報告は終了しました` }, body };
  }
  const title = { zh: `旅客回報：${stop(n.zh)}${k.zh}`, en: `Passenger report: ${k.en} at ${n.en}`, ja: `乗客からの報告：${n.ja} ${k.ja}` };
  const news = ev.news ? { zh: '已有新聞報導。', en: 'There is news coverage.', ja: 'ニュースでも報じられています。' } : { zh: '尚未證實。', en: 'Not confirmed.', ja: '未確認です。' };
  const people = c > 1 ? { zh: `${c} 位旅客回報（最早 ${at}），`, en: `${c} passengers reported this (first at ${at}). `, ja: `${c}人の乗客が報告（最初は${at}）。` }
    : { zh: `1 位旅客在 ${at} 回報，`, en: `One passenger reported this at ${at}. `, ja: `1人の乗客が${at}に報告。` };
  const to = ev.toward && stationNames(ev.sys, ev.toward);
  const aboard = ev.train_no ? { zh: `在 ${ev.train_no} 次車上。`, en: `On train ${ev.train_no}. `, ja: `${ev.train_no}列車の車内。` }
    : to ? { zh: `在往${to.zh}的車上。`, en: `On a train toward ${to.en}. `, ja: `${to.ja}行きの車内。` } : { zh: '', en: '', ja: '' };
  return { title, body: Object.fromEntries(LANGS.map(l => [l, aboard[l] + people[l] + news[l] + (l === 'en' ? ' ' : '') + care[l]])) };
}

export function iosPayload(job, ev, lang) {
  const title = JSON.parse(job.title), body = JSON.parse(job.body), loud = job.stage === 'loud';
  return {
    aps: { alert: { title: title[lang], body: body[lang] }, 'thread-id': 'incident-' + ev.id, 'interruption-level': loud ? 'active' : 'passive', ...(loud ? { sound: 'default' } : {}) },
    rp: { kind: 'notice', id: job.id, sys: ev.sys, incident: ev.id, stage: job.stage }, // kind notice：現行 App 點了會開公告頁
    url: URL_STATUS + ev.sys,
  };
}
export function androidMessage(job, ev, lang, token) {
  const title = JSON.parse(job.title), body = JSON.parse(job.body);
  return {
    token,
    data: { kind: 'incident', id: String(ev.id), sys: ev.sys, stage: job.stage, title: title[lang], body: body[lang], url: URL_STATUS + ev.sys },
    android: { priority: 'HIGH', ttl: TTL_SEC + 's', collapse_key: 'ri-' + ev.id },
  };
}

export function audience(job, ev, now) {
  const got = `EXISTS (SELECT 1 FROM rail_push_recipients r WHERE r.incident = ? AND r.token = d.token)`, inc = 'inc-' + ev.id;
  const canGet = `(d.platform = 'ios' OR d.lines IS NOT NULL)`, sys = JSON.stringify(SYS_ALIAS[ev.sys] || [ev.sys]);
  const notOff = `NOT EXISTS (SELECT 1 FROM json_each(d.off) WHERE value = ?)`;
  if (job.stage === 'ended') return [`${canGet} AND ${notOff} AND ${got}`, [ev.sys, inc]];
  return [`${canGet} AND ${notOff} AND ((d.watching_until > ? AND CASE WHEN d.lines IS NOT NULL
      THEN EXISTS (SELECT 1 FROM json_each(d.lines) WHERE value IN (SELECT value FROM json_each(?)))
      ELSE ? != 'tra' AND EXISTS (SELECT 1 FROM json_each(d.watching) WHERE value IN (SELECT value FROM json_each(?))) END) OR ${got})`,
    [ev.sys, now, JSON.stringify(linesAt(ev.sys, ev.station)), ev.sys, sys, inc]];
}

// 管理者的手機：有新的一件、升級成有聲、或被檢舉時收一份。報完馬上自己按已結束的也要送，不然看不到這一件
async function tellAdmin(env, db, jwt, fetchImpl) {
  const due = (await db.prepare(`SELECT e.*, (SELECT COUNT(*) FROM incident_votes v WHERE v.event_id = e.id AND v.flag = 1) AS flags FROM incident_events e WHERE e.admin_due = 1 ORDER BY e.id LIMIT 20`).all()).results;
  if (!due.length) return 0;
  const admins = (await db.prepare(`SELECT token, topic, apns_env FROM rail_push_devices WHERE admin = 1 AND platform = 'ios'`).all()).results;
  for (const ev of due) {
    if (ev.state !== 'removed') {
      const live = ev.state === 'open';
      const { title, body } = noticeText(ev, 'quiet');
      const payload = {
        aps: { alert: { title: `${live ? '' : '［已結束］'}${ev.flags ? `［被檢舉 ${ev.flags} 次］` : ''}${title.zh}`, body: `${body.zh}\n${['沒有發通知', '同線的人已收到靜音通知', '同線的人已收到有聲通知'][ev.notified]}。要處理，新版 App 點這裡${live ? '，或到網站地圖點這個標記' : ''}。` }, sound: 'default', 'thread-id': 'incident-admin' },
        rp: { kind: 'notice', id: ev.id, sys: ev.sys, incident: ev.id, stage: 'admin' }, url: URL_STATUS + ev.sys,
      };
      for (const d of admins) await apnsSend(env, jwt, d, payload, { collapseId: 'ri-admin-' + ev.id, ttlSec: 3600 }, fetchImpl);
    }
    await db.prepare('UPDATE incident_events SET admin_due = 0 WHERE id = ?').bind(ev.id).run();
  }
  return due.length;
}

export async function incidentNotify(env, now, { fetch: fetchImpl }) {
  const db = env.DELAY_DB;
  if (!env.APNS_KEY_P8) return { skipped: 'no push keys' };
  const todo = await db.prepare(`SELECT (SELECT COUNT(*) FROM incident_push WHERE done_ms IS NULL) + (SELECT COUNT(*) FROM incident_events WHERE admin_due = 1) AS n`).first();
  if (!todo.n) return null;
  const got = await db.prepare(`INSERT INTO rail_ai_kv (k, v, updated_ms) VALUES ('incident_push_lock', ?, ?)
    ON CONFLICT(k) DO UPDATE SET v = excluded.v, updated_ms = excluded.updated_ms WHERE CAST(rail_ai_kv.v AS INTEGER) < ?`).bind(String(now + LOCK_MS), now, now).run();
  if (got.meta.changes !== 1) return { skipped: 'locked by another run' };
  try {
    const jwt = await laJwt(env), out = { admin: await tellAdmin(env, db, jwt, fetchImpl), sent: 0, failed: 0 };
    let room = BATCH, fcm = null;
    for (const job of (await db.prepare('SELECT * FROM incident_push WHERE done_ms IS NULL ORDER BY id LIMIT 20').all()).results) {
      if (room <= 0) break;
      const ev = await db.prepare('SELECT * FROM incident_events WHERE id = ?').bind(job.event_id).first();
      const [where, binds] = audience(job, ev, now);
      const rows = (await db.prepare(`SELECT d.token, d.platform, d.topic, d.apns_env, d.lang, d.fail_streak FROM rail_push_devices d WHERE d.token > ? AND ${where} ORDER BY d.token LIMIT ?`)
        .bind(job.cursor, ...binds, room).all()).results;
      if (!fcm && fcmConfigured(env) && rows.some(d => d.platform === 'android')) {
        try { fcm = await fcmAuth(env, fetchImpl); } catch (e) { console.error('[cron incident] FCM access token 拿不到:', String((e && e.message) || e)); }
      }
      const writes = []; let sent = 0, failed = 0;
      const drop = d => writes.push(db.prepare('DELETE FROM rail_push_devices WHERE token = ?').bind(d.token));
      const strike = d => d.fail_streak + 1 >= FAIL_MAX ? drop(d) : writes.push(db.prepare('UPDATE rail_push_devices SET fail_streak = fail_streak + 1 WHERE token = ?').bind(d.token));
      for (let i = 0; i < rows.length; i += PARALLEL) await Promise.all(rows.slice(i, i + PARALLEL).map(async d => {
        const lang = LANGS.includes(d.lang) ? d.lang : 'zh';
        let r;
        if (d.platform === 'android') {
          if (!fcm) { failed++; return; }
          r = await fcmSend(fcm, androidMessage(job, ev, lang, d.token), fetchImpl);
          if (!r.ok) {
            if (r.code === 'UNREGISTERED') drop(d);
            else if (r.code === 'INVALID_ARGUMENT' || r.code === 'SENDER_ID_MISMATCH') strike(d);
            else if (r.status === 401 || r.status === 403) fcmReset();
          }
        } else {
          r = await apnsSend(env, jwt, d, iosPayload(job, ev, lang), { collapseId: 'ri-' + ev.id, ttlSec: TTL_SEC }, fetchImpl);
          if (!r.ok) {
            if (r.status === 410) drop(d);
            else if (r.status === 400 && (r.reason === 'BadDeviceToken' || r.reason === 'DeviceTokenNotForTopic')) strike(d);
            else if (r.status === 403) laJwtReset();
          }
        }
        if (!r.ok) { failed++; return; }
        sent++;
        writes.push(db.prepare('UPDATE rail_push_devices SET apns_env = COALESCE(?, apns_env), fail_streak = 0 WHERE token = ?').bind(d.platform === 'ios' ? r.env : null, d.token));
        if (job.stage !== 'ended') writes.push(db.prepare('INSERT OR IGNORE INTO rail_push_recipients (incident, token, at_ms) VALUES (?, ?, ?)').bind('inc-' + ev.id, d.token, now));
      }));
      writes.push(db.prepare('UPDATE incident_push SET cursor = ?, sent = sent + ?, failed = failed + ?, done_ms = COALESCE(done_ms, ?) WHERE id = ?')
        .bind(rows.length ? rows[rows.length - 1].token : job.cursor, sent, failed, rows.length < room ? now : null, job.id));
      await db.batch(writes);
      out.sent += sent; out.failed += failed; room -= rows.length;
    }
    return out;
  } finally {
    await db.prepare(`UPDATE rail_ai_kv SET v = '0', updated_ms = ? WHERE k = 'incident_push_lock'`).bind(Date.now()).run();
  }
}
