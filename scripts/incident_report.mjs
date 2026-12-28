// 旅客事故回報：回報、現場確認、檢舉、撤下（/api/incident），以及每分鐘的過期、查證與通知。
// schema：schema/0036_incident_reports.sql。查公告與新聞在 incident_check.mjs，推播在 incident_notify.mjs。
//
// 不等人核可，靠幾個人說來決定通知多大聲：
//   1 個帳號回報        → 立刻上地圖與狀況頁，同一條線的人收到靜音通知（帳號建立不到一天的只上地圖，等第二個人或新聞）
//   2 個帳號（10 分內）  → 有聲通知。查到新聞報導，也當成多一份佐證
//   查到官方公告         → 標「官方已公告」；要不要推由既有的公告推播（rail_push.mjs）決定，這裡不另外推
//   結束                → 最先回報的人、或另外兩位說已結束；沒有新回報滿 30 分；兩位以上說沒看到；管理者撤下（結束之後也能判定沒有這回事）
// 每一則都標明是旅客回報。不收文字與照片，不存座標，也不回傳是誰回報的。
import places from '../data/incident_places.json' with { type: 'json' };
import { ACC_MAX_M, stationsForReport, nearForVote } from '../incident-near.mjs';
import { incidentChecks, FIRST_CHECK_MS } from './incident_check.mjs';
import { incidentNotify, noticeText } from './incident_notify.mjs';

export const KINDS = new Set(['accident', 'person', 'injury', 'conflict', 'smoke', 'suspicious', 'obstacle', 'equipment']);
const TTL_MS = 30 * 60e3;        // 沒有新回報多久就撤下
const PAIR_MS = 10 * 60e3;       // 多近的兩個回報才算同時有兩個人看到
const COOLDOWN_MS = 30 * 60e3;   // 同一個帳號多久才能再報另一件
const FRESH_MS = 24 * 3600e3;    // 帳號建立多久以內算新帳號：全部都是新帳號時不發有聲通知
const MISS_KEEP_MS = 90 * 86400e3;
const MISS_SUSPEND = 3;          // 90 天內幾次被判定沒有這回事就停用回報
const EVENT_KEEP_MS = 30 * 86400e3;
const DAILY_EVENTS = 300;        // 全站一天最多開幾件

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const actorOf = async uid => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('incident|' + uid)))].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');

// ── 位置（距離規則在 incident-near.mjs，跟網頁共用）──────────────────────────────────────
const lineOf = (sys, id) => places.lines.find(l => l.sys === sys && l.id === id) || null;
function readPos(b) {
  const lat = Number(b.lat), lon = Number(b.lon), acc = Math.max(0, Number(b.acc) || 0);
  if (!(lat > 21.5 && lat < 25.7 && lon > 119 && lon < 122.6)) return null;
  return { lat, lon, acc };
}

// ── 規則（純函式）─────────────────────────────────────────────────────────────────────────
// votes：每個帳號最新的說法，muted＝這個帳號之前的回報被判定沒有這回事。回 { state, over, reports, stage }，stage 是現在該通知到哪一級。
export function decide(ev, votes) {
  const yes = votes.filter(v => v.vote === 'yes'), no = votes.filter(v => v.vote === 'no');
  const reports = votes.filter(v => v.vote === 'yes' || v.reporter).length;
  const over = yes.length ? 0 : ev.over;
  if (no.length >= 2 && no.length > yes.length) return { state: 'removed', over, reports, stage: 0 };
  if (!over) {
    const lastYes = Math.max(0, ...yes.map(v => v.at_ms)), done = votes.filter(v => v.vote === 'done' && v.at_ms >= lastYes);
    if (done.some(v => v.first) || done.length >= 2) return { state: 'ended', over, reports, stage: 0 };
  }
  let stage = 0;
  if (yes.length) {
    const last = Math.max(...yes.map(v => v.at_ms)), near = yes.filter(v => last - v.at_ms <= PAIR_MS);
    const good = near.filter(v => !v.muted);
    if (good.some(v => !v.fresh) || (good.length && good.length + (ev.news ? 1 : 0) >= 2)) stage = 1;
    if (stage && (ev.news || near.length >= 2) && near.some(v => !v.fresh && !v.muted)) stage = 2;
  }
  return { state: 'open', over, reports, stage };
}

// 依最新的回覆改這件事的狀態，該通知就排進推播工作。每一步都用「舊值還在才改」，兩個請求同時算也只會排一次。
export async function settle(db, id, now) {
  const ev = await db.prepare(`SELECT * FROM incident_events WHERE id = ? AND state = 'open'`).bind(id).first();
  if (!ev) return null;
  const votes = (await db.prepare(`SELECT v.*, COALESCE(a.misses > 0 AND a.miss_ms > ?, 0) AS muted FROM incident_votes v
    LEFT JOIN incident_actors a ON a.actor = v.actor WHERE v.event_id = ? AND v.vote IS NOT NULL`).bind(now - MISS_KEEP_MS, id).all()).results;
  const r = decide(ev, votes);
  if (r.state !== 'open') return close(db, ev, r.state, now);
  await db.prepare(`UPDATE incident_events SET reports = ?, over = ? WHERE id = ? AND state = 'open'`).bind(r.reports, r.over, id).run();
  if (r.stage > ev.notified) {
    const up = await db.prepare(`UPDATE incident_events SET notified = ?, admin_due = 1 WHERE id = ? AND state = 'open' AND notified < ?`).bind(r.stage, id, r.stage).run();
    if (up.meta.changes === 1) await queue(db, { ...ev, reports: r.reports }, r.stage === 2 ? 'loud' : 'quiet', now);
  }
  return { ...ev, ...r };
}
export async function close(db, ev, state, now, byAdmin = false) {
  const up = await db.prepare(`UPDATE incident_events SET state = ?, closed_ms = ?, check_due_ms = NULL WHERE id = ? AND state = 'open'`).bind(state, now, ev.id).run();
  if (up.meta.changes !== 1) return null;
  if (state === 'removed') await strike(db, ev.id, now, byAdmin);
  if (ev.notified) await queue(db, ev, 'ended', now, byAdmin ? 'admin' : state);
  return { ...ev, state };
}
// 記回報者一次。現場的人說沒看到時，只記還堅持在發生的；管理者判定時，報完自己按「已結束」的也算
const strike = (db, id, now, byAdmin) => db.prepare(`UPDATE incident_actors SET misses = CASE WHEN miss_ms > ? THEN misses + 1 ELSE 1 END, miss_ms = ?
    WHERE actor IN (SELECT actor FROM incident_votes WHERE event_id = ? AND reporter = 1${byAdmin ? '' : ` AND vote = 'yes'`})`).bind(now - MISS_KEEP_MS, now, id).run();
// 管理者判定沒有這回事：進行中的撤下，已經結束或過期的補記；ban 直接停用回報的帳號（停多久跟記滿次數一樣）
async function judge(db, ev, ban, now) {
  if (ev.state === 'open') await close(db, ev, 'removed', now, true);
  else if ((await db.prepare(`UPDATE incident_events SET state = 'removed' WHERE id = ? AND state IN ('ended','expired')`).bind(ev.id).run()).meta.changes === 1) await strike(db, ev.id, now, true);
  if (ban) await db.prepare(`UPDATE incident_actors SET misses = MAX(misses, ?), miss_ms = ? WHERE admin = 0 AND actor IN (SELECT actor FROM incident_votes WHERE event_id = ? AND reporter = 1)`).bind(MISS_SUSPEND, now, ev.id).run();
}
async function queue(db, ev, stage, now, why) {
  const { title, body } = noticeText(ev, stage, why);
  await db.batch([
    // 同一件事前一則還沒送完就不送了：後面的人只需要最新的那則
    db.prepare('UPDATE incident_push SET done_ms = ? WHERE event_id = ? AND done_ms IS NULL').bind(now, ev.id),
    db.prepare('INSERT INTO incident_push (event_id, stage, title, body, created_ms) VALUES (?, ?, ?, ?, ?)').bind(ev.id, stage, JSON.stringify(title), JSON.stringify(body), now),
  ]);
}

// ── 端點 ─────────────────────────────────────────────────────────────────────────────────
const view = e => ({
  id: e.id, sys: e.sys, line: e.line, station: e.station, lat: e.lat, lon: e.lon, kind: e.kind, trainNo: e.train_no, toward: e.toward, over: !!e.over,
  reports: e.reports, at: e.created_ms, updatedAt: e.updated_ms, checkedAt: e.checked_ms,
  official: e.official ? JSON.parse(e.official) : null, news: e.news ? JSON.parse(e.news) : null,
});
export async function incidentList(env, now = Date.now()) {
  const rows = (await env.DELAY_DB.prepare(`SELECT * FROM incident_events WHERE state = 'open' AND updated_ms > ? ORDER BY updated_ms DESC LIMIT 100`).bind(now - TTL_MS).all()).results;
  return { at: now, items: rows.map(view) };
}
// notified：0 只在地圖上／1 送靜音通知／2 送有聲通知，給送出的人看
const one = async (db, id) => { const e = await db.prepare('SELECT * FROM incident_events WHERE id = ?').bind(id).first(); return e && e.state === 'open' ? { ...view(e), notified: e.notified } : null; };
// 管理者看的清單：進行中的加最近 7 天結束的。不給帳號代號，只給以前報得準不準
async function adminList(db, now) {
  const evs = (await db.prepare(`SELECT * FROM incident_events WHERE state = 'open' OR created_ms > ? ORDER BY state = 'open' DESC, id DESC LIMIT 50`).bind(now - 7 * 86400e3).all()).results;
  const votes = (await db.prepare(`SELECT v.*, COALESCE(CASE WHEN a.miss_ms > ? THEN a.misses END, 0) AS misses, a.admin AS boss,
      (SELECT COUNT(*) FROM incident_votes o WHERE o.actor = v.actor AND o.reporter = 1) AS sent
    FROM incident_votes v LEFT JOIN incident_actors a ON a.actor = v.actor WHERE v.event_id IN (SELECT value FROM json_each(?))`).bind(now - MISS_KEEP_MS, JSON.stringify(evs.map(e => e.id))).all()).results;
  return evs.map(e => {
    const mine = votes.filter(v => v.event_id === e.id), said = x => mine.filter(v => !v.reporter && v.vote === x).length;
    return { ...view(e), state: e.state, closedAt: e.closed_ms, notified: e.notified, flags: mine.filter(v => v.flag).length, yes: said('yes'), done: said('done'), no: said('no'),
      reporters: mine.filter(v => v.reporter).map(v => ({ fresh: !!v.fresh, sent: v.sent, misses: v.misses, suspended: v.misses >= MISS_SUSPEND, done: v.vote === 'done', admin: !!v.boss })) };
  });
}

// account＝{ uid, createdMs }（worker.js 驗過 Firebase token）；budget(名稱, 上限) 是全站每日總量
export async function incidentPost(b, env, account, budget, now = Date.now()) {
  const db = env.DELAY_DB, actor = await actorOf(account.uid);
  const me = await db.prepare('SELECT * FROM incident_actors WHERE actor = ?').bind(actor).first();
  if (b.act === 'me') return json({ ok: true, admin: !!(me && me.admin), until: suspended(me, now) ? me.miss_ms + MISS_KEEP_MS : null });
  if (b.act === 'admin' || b.act === 'remove') {
    if (!me || !me.admin) return json({ error: 'forbidden' }, 403);
    if (b.act === 'admin') return json({ ok: true, items: await adminList(db, now) });
    const ev = await db.prepare('SELECT * FROM incident_events WHERE id = ?').bind(Number(b.id) || 0).first();
    if (!ev) return json({ error: 'gone' }, 404);
    await judge(db, ev, b.ban === true, now);
    return json({ ok: true, item: null });
  }
  if (b.act === 'report') return report(b, db, account, actor, me, budget, now);
  const id = Number(b.id);
  const ev = Number.isInteger(id) ? await db.prepare(`SELECT * FROM incident_events WHERE id = ? AND state = 'open'`).bind(id).first() : null;
  if (!ev) return json({ error: 'gone' }, 404);
  if (suspended(me, now)) return stopped(me);
  if (b.act === 'flag') {
    // 檢舉只送到管理者手機，不算「沒看到」：檢舉不看位置，算票的話不在場的人就能把真的事情弄掉
    await db.batch([
      db.prepare(`INSERT INTO incident_votes (event_id, actor, flag, at_ms) VALUES (?, ?, 1, ?) ON CONFLICT(event_id, actor) DO UPDATE SET flag = 1`).bind(id, actor, now),
      db.prepare('UPDATE incident_events SET admin_due = 1 WHERE id = ?').bind(id),
    ]);
    return json({ ok: true, item: view(ev) });
  }
  if (b.act !== 'vote' || !['yes', 'done', 'no'].includes(b.vote)) return json({ error: 'bad_act' }, 400);
  const pos = readPos(b);
  if (!pos) return json({ error: 'bad_position' }, 400);
  if (pos.acc > ACC_MAX_M) return json({ error: 'low_accuracy' }, 422);
  if (!nearForVote(pos, ev, places.lines)) return json({ error: 'too_far' }, 422);
  await vote(db, id, actor, b.vote, { fresh: isFresh(account, now) }, now);
  await settle(db, id, now);
  return json({ ok: true, item: await one(db, id) });
}
const suspended = (me, now) => !!me && me.misses >= MISS_SUSPEND && me.miss_ms > now - MISS_KEEP_MS;
const stopped = me => json({ error: 'suspended', until: me.miss_ms + MISS_KEEP_MS }, 403);
const isFresh = (a, now) => !(a.createdMs > 0 && now - a.createdMs >= FRESH_MS);

async function vote(db, id, actor, v, { reporter = 0, first = 0, fresh = false }, now) {
  const writes = [db.prepare(`INSERT INTO incident_votes (event_id, actor, vote, reporter, first, fresh, at_ms) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(event_id, actor) DO UPDATE SET vote = excluded.vote, reporter = MAX(reporter, excluded.reporter), fresh = excluded.fresh, at_ms = excluded.at_ms`)
    .bind(id, actor, v, reporter, first, fresh ? 1 : 0, now)];
  if (v === 'yes') writes.push(db.prepare(`UPDATE incident_events SET updated_ms = ? WHERE id = ? AND state = 'open'`).bind(now, id));
  await db.batch(writes);
}

async function report(b, db, account, actor, me, budget, now) {
  const line = lineOf(b.sys, b.line), station = line && line.stations.find(s => s[0] === b.station);
  if (!KINDS.has(b.kind) || !station) return json({ error: 'bad_report' }, 400);
  if (suspended(me, now)) return stopped(me);
  const pos = readPos(b);
  if (!pos) return json({ error: 'bad_position' }, 400);
  if (pos.acc > ACC_MAX_M) return json({ error: 'low_accuracy' }, 422);
  if (!stationsForReport(pos, line).some(x => x.s === station)) return json({ error: 'too_far' }, 422);
  const trainNo = /^[0-9A-Za-z]{1,8}$/.test(String(b.trainNo || '')) ? String(b.trainNo) : null, over = b.over === true ? 1 : 0;
  const toward = trainNo ? null : (line.stations.find(s => s[0] === b.toward) || [null])[0];
  // 同一件事：同一站，或同一班車（車會跑，所以站可能不同），而且同一種狀況
  const find = () => db.prepare(`SELECT id, updated_ms FROM incident_events WHERE state = 'open' AND sys = ? AND kind = ? AND (station = ? OR (train_no IS NOT NULL AND train_no = ?)) ORDER BY updated_ms DESC LIMIT 1`)
    .bind(line.sys, b.kind, station[0], trainNo || '').first();
  let ev = await find();
  if (ev && ev.updated_ms <= now - TTL_MS) { // 該過期了、排程還沒輪到：先收掉，這一則另開一件
    await close(db, await db.prepare('SELECT * FROM incident_events WHERE id = ?').bind(ev.id).first(), 'expired', now);
    ev = null;
  }
  const mine = ev && await db.prepare('SELECT 1 FROM incident_votes WHERE event_id = ? AND actor = ?').bind(ev.id, actor).first();
  const wait = me ? me.last_report_ms + COOLDOWN_MS - now : 0;
  if (!mine && wait > 0) return json({ error: 'cooldown', waitSec: Math.ceil(wait / 1000) }, 429);
  let first = 0;
  if (!ev) {
    if (!await budget('incident_new', DAILY_EVENTS)) return json({ error: 'busy' }, 503);
    ev = await db.prepare(`INSERT INTO incident_events (sys, line, station, lat, lon, kind, train_no, toward, over, created_ms, updated_ms, check_due_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT DO NOTHING RETURNING id`).bind(line.sys, line.id, station[0], station[1], station[2], b.kind, trainNo, toward, over, now, now, now + FIRST_CHECK_MS).first();
    first = ev ? 1 : 0;
    ev = ev || await find(); // 別人同一刻開了同一件
    if (!ev) return json({ error: 'not_ready' }, 503);
  }
  await vote(db, ev.id, actor, over ? 'done' : 'yes', { reporter: 1, first, fresh: isFresh(account, now) }, now);
  await db.prepare(`INSERT INTO incident_actors (actor, last_report_ms) VALUES (?, ?) ON CONFLICT(actor) DO UPDATE SET last_report_ms = excluded.last_report_ms`).bind(actor, now).run();
  await settle(db, ev.id, now);
  return json({ ok: true, item: await one(db, ev.id) });
}

// 刪帳號時一起刪掉這個帳號的回覆與信用紀錄；表還沒建當作沒有資料
export async function incidentPurge(env, uid) {
  const actor = await actorOf(uid), db = env.DELAY_DB;
  try { await db.batch(['incident_votes', 'incident_actors'].map(t => db.prepare(`DELETE FROM ${t} WHERE actor = ?`).bind(actor))); }
  catch (e) { if (!/no such table/i.test(String(e && e.message))) throw e; }
}

// ── 每分鐘 ────────────────────────────────────────────────────────────────────────────────
// 查證跟通知並行：查證一次要幾十秒，第一則通知不等它。
export async function incidentScheduled(event, env, { loadAlerts, fetch: fetchImpl = fetch } = {}) {
  const db = env.DELAY_DB, now = event && event.scheduledTime ? event.scheduledTime : Date.now();
  for (const ev of (await db.prepare(`SELECT * FROM incident_events WHERE state = 'open' AND updated_ms <= ?`).bind(now - TTL_MS).all()).results) await close(db, ev, 'expired', now);
  const checks = incidentChecks(env, now, { loadAlerts, fetch: fetchImpl, onNews: id => settle(db, id, now) })
    .catch(e => { console.error('[cron incident] 查證失敗:', (e && e.message) || String(e)); return { error: true }; });
  const push = await incidentNotify(env, now, { fetch: fetchImpl });
  if (new Date(now + 8 * 3600e3).toISOString().slice(11, 16) === '03:06') await db.batch([
    db.prepare('DELETE FROM incident_votes WHERE at_ms < ?').bind(now - EVENT_KEEP_MS),
    db.prepare('DELETE FROM incident_push WHERE created_ms < ?').bind(now - EVENT_KEEP_MS),
    db.prepare(`DELETE FROM incident_events WHERE state != 'open' AND created_ms < ?`).bind(now - EVENT_KEEP_MS),
    db.prepare('DELETE FROM incident_actors WHERE admin = 0 AND last_report_ms < ? AND miss_ms < ?').bind(now - MISS_KEEP_MS, now - MISS_KEEP_MS),
  ]);
  return { push, checks: await checks };
}
