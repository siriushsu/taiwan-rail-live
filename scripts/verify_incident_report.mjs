// 旅客事故回報：端點、分級、查證、推播、過期。記憶體 SQLite、臨時金鑰、假的上游；不連網、不花錢、不推任何東西。
// 跑法 node --no-warnings scripts/verify_incident_report.mjs
import { generateKeyPairSync } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { openTestDb } from './d1_local.mjs';
import { incidentScheduled, incidentPost, incidentList, incidentPurge, decide } from './incident_report.mjs';
import { stationsForReport, nearLines, lineOf, placeOptions, metres, bearing, helpFor, urgentCall } from '../incident-near.mjs';
import { mediaOf } from './incident_check.mjs';
import { railPushRegister } from './rail_push.mjs';
import { fcmReset } from './fcm_core.mjs';
import { buildPlaces } from './build_incident_places.mjs';
import places from '../data/incident_places.json' with { type: 'json' };
import help from '../data/incident_help.json' with { type: 'json' };
import worker from '../worker.js';

const counts = [];
const ok = (msg, pass, detail) => { counts.push(!!pass); console.log((pass ? '  ok ' : 'FAIL ') + msg + (pass || detail === undefined ? '' : ' ' + JSON.stringify(detail))); };
const pem = k => k.privateKey.export({ type: 'pkcs8', format: 'pem' });
const KEYS = {
  APNS_KEY_ID: 'test', APNS_TEAM_ID: 'test', APNS_KEY_P8: pem(generateKeyPairSync('ec', { namedCurve: 'P-256' })), ANTHROPIC_API_KEY: 'test',
  FIRESTORE_PROJECT_ID: 'test', FIRESTORE_SERVICE_ACCOUNT_EMAIL: 'local@example.invalid', FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY: pem(generateKeyPairSync('rsa', { modulusLength: 2048 })),
};
const MIN = 60e3, T0 = Date.parse('2026-12-23T18:42:00+08:00'), OLD = T0 - 30 * 86400e3;
const nearForReport = (pos, line, name) => stationsForReport(pos, line).some(x => x.s[0] === name);
const at = (sys, line, name) => { const s = places.lines.find(l => l.sys === sys && l.id === line).stations.find(x => x[0] === name); return { lat: s[1], lon: s[2], acc: 30 }; };
const TAIPEI = at('trtc', 'BL', '台北車站'), ZHONGXIAO = at('trtc', 'BL', '忠孝復興'), TAINAN = at('tra', '縱貫線南段', '臺南');

let push = [], claude = [], answer, pbs, pushReply;
const fakeFetch = async (url, init = {}) => {
  const u = new URL(String(url));
  if (/push\.apple\.com$/.test(u.hostname)) { push.push({ os: 'ios', token: u.pathname.split('/').pop(), ...JSON.parse(init.body), headers: init.headers }); return pushReply ? pushReply(u) : Response.json({}); }
  if (u.hostname === 'fcm.googleapis.com') { push.push({ os: 'android', ...JSON.parse(init.body).message }); return Response.json({}); }
  if (u.hostname === 'oauth2.googleapis.com') return Response.json({ access_token: 'fake', expires_in: 3600 });
  if (u.hostname === 'rtr.pbs.gov.tw') return pbs ? Response.json({ formData: pbs }) : new Response('', { status: 503 });
  if (u.hostname === 'api.anthropic.com') { const b = JSON.parse(init.body); claude.push(b); return answer(b); }
  throw new Error('本機驗證不允許連網：' + u.hostname);
};
const reply = (out, hits = [], over = {}) => Response.json({
  model: 'claude-opus-5-6', stop_reason: 'end_turn', usage: { input_tokens: 10000, output_tokens: 500, server_tool_use: { web_search_requests: 1 } },
  content: [{ type: 'web_search_tool_result', content: hits.map(h => ({ type: 'web_search_result', page_age: 'December 23, 2026', title: '新聞標題', ...h })) }, { type: 'text', text: JSON.stringify({ official: '', news: '', reason: '', ...out }) }], ...over,
});
const world = () => {
  push = []; claude = []; answer = () => reply({}); pbs = null; pushReply = null; fcmReset();
  const { db, DELAY_DB } = openTestDb(), env = { ...KEYS, DELAY_DB };
  let today = 0;
  const w = {
    db, env,
    post: async (uid, b, now = T0, createdMs = OLD) => { const r = await incidentPost(b, env, { uid, createdMs }, async (n, cap) => ++today <= cap, now); return { status: r.status, ...await r.json() }; },
    report: (uid, b = {}, now = T0, createdMs = OLD) => w.post(uid, { act: 'report', kind: 'conflict', sys: 'trtc', line: 'BL', station: '台北車站', ...TAIPEI, ...b }, now, createdMs),
    vote: (uid, id, v, now = T0, b = {}) => w.post(uid, { act: 'vote', id, vote: v, ...TAIPEI, ...b }, now),
    list: async (now = T0) => (await incidentList(env, now)).items,
    cron: (now = T0, alerts = null) => { push = []; return incidentScheduled({ scheduledTime: now }, env, { loadAlerts: async () => alerts, fetch: fakeFetch }); },
    phone: (token, o = {}) => db.prepare(`INSERT INTO rail_push_devices (token, platform, topic, apns_env, lang, off, watching, watching_until, lines, admin, created_ms, updated_ms) VALUES (?, ?, 'tw.railisland.app', ?, ?, ?, ?, ?, ?, ?, 0, 0)`)
      .run(token, o.platform || 'ios', o.platform ? null : 'prod', o.lang || 'zh', JSON.stringify(o.off || []), JSON.stringify(o.watching || []), o.until ?? T0 + 60 * MIN, o.lines ? JSON.stringify(o.lines) : null, o.admin || 0),
    event: id => db.prepare('SELECT * FROM incident_events WHERE id = ?').get(id),
    misses: () => db.prepare('SELECT misses FROM incident_actors ORDER BY misses DESC').all().map(r => r.misses),
  };
  return w;
};
const to = () => push.filter(p => p.rp?.stage !== 'admin').map(p => p.token).sort().join(',');

console.log('車站資料與位置');
ok('A1 車站資料跟來源一致', buildPlaces().json === JSON.stringify(places) + '\n');
{
  const BL = places.lines.find(l => l.id === 'BL'), tra = places.lines.find(l => l.id === '縱貫線南段');
  ok('A2 在月台可以回報這一站', nearForReport(TAIPEI, BL, '台北車站'));
  const mid = { lat: (BL.stations[5][1] + BL.stations[6][1]) / 2, lon: (BL.stations[5][2] + BL.stations[6][2]) / 2, acc: 50 };
  ok('A3 在兩站之間，兩邊的站都可以選', nearForReport(mid, BL, BL.stations[5][0]) && nearForReport(mid, BL, BL.stations[6][0]));
  ok('A4 同一條線、很遠的站不能選', !nearForReport(TAIPEI, BL, '南港展覽館') && !nearForReport(TAINAN, tra, '高雄'));
  ok('A5 離鐵道很遠不能回報', !nearForReport({ lat: 25.17, lon: 121.56, acc: 20 }, BL, '台北車站'));
}

console.log('回報');
{
  const w = world(), r = await w.report('u1');
  ok('B1 一個人回報立刻出現', r.status === 200 && r.item.station === '台北車站' && r.item.reports === 1 && (await w.list()).length === 1, r);
  ok('B2 公開清單不含身分與回報者座標', !/actor|u1|acc/.test(JSON.stringify(await w.list())) && (await w.list())[0].lat === TAIPEI.lat);
  ok('B3 同一人 30 分鐘內不能報另一件', (await w.report('u1', { kind: 'smoke' }, T0 + 5 * MIN)).error === 'cooldown');
  ok('B4 同一人再報同一件＝更新，不是第二個人', (await w.report('u1', {}, T0 + 5 * MIN)).item.reports === 1);
  const two = await w.report('u2', {}, T0 + 6 * MIN);
  ok('B5 第二個人報同一件會併進去', two.item.id === r.item.id && two.item.reports === 2);
  ok('B6 同一站不同狀況是另一件', (await w.report('u3', { kind: 'smoke' }, T0 + 6 * MIN)).item.id !== r.item.id);
  ok('B7 不認得的狀況、路線、車站都擋', (await w.report('u4', { kind: 'x' })).status === 400 && (await w.report('u4', { line: 'X' })).status === 400 && (await w.report('u4', { station: '左營' })).status === 400);
  ok('B8 沒有定位、誤差太大、離太遠分開說', (await w.report('u4', { lat: null })).error === 'bad_position' && (await w.report('u4', { acc: 5000 })).error === 'low_accuracy' && (await w.report('u4', TAINAN)).error === 'too_far');
  const both = await Promise.all([w.report('c1', { station: '忠孝復興', ...ZHONGXIAO }), w.report('c2', { station: '忠孝復興', ...ZHONGXIAO })]);
  ok('B9 兩個人同時送出只開一件', both[0].item.id === both[1].item.id && (await w.list()).filter(e => e.station === '忠孝復興')[0].reports === 2);
}
{
  const w = world(), TN = { sys: 'tra', line: '縱貫線南段', kind: 'accident', trainNo: '123' }, S2 = places.lines.find(l => l.id === '縱貫線南段').stations;
  const i = S2.findIndex(s => s[0] === '臺南'), next = S2[i + 1];
  const a = await w.report('u1', { ...TN, station: '臺南', ...TAINAN }), b = await w.report('u2', { ...TN, station: next[0], lat: next[1], lon: next[2] }, T0 + 4 * MIN);
  ok('B10 同一班車開到下一站，第二個人的回報仍算同一件', a.item.id === b.item.id && b.item.reports === 2);
  ok('B11 每日總量用完就不收新的', (await (async () => { const r = await incidentPost({ act: 'report', kind: 'smoke', sys: 'trtc', line: 'BL', station: '台北車站', ...TAIPEI }, w.env, { uid: 'z', createdMs: OLD }, async () => false, T0); return r.status; })()) === 503);
}

console.log('現場回覆');
{
  let w = world(), id = (await w.report('u1')).item.id;
  ok('C1 回報者說結束就撤下', (await w.vote('u1', id, 'done', T0 + MIN)).item === null && w.event(id).state === 'ended');
  w = world(); id = (await w.report('u1')).item.id;
  ok('C2 別人一位說結束還不撤，兩位才撤', (await w.vote('a', id, 'done', T0 + MIN)).item && !(await w.vote('b', id, 'done', T0 + 2 * MIN)).item);
  w = world(); id = (await w.report('u1')).item.id; await w.vote('a', id, 'done', T0 + MIN); await w.vote('c', id, 'yes', T0 + 2 * MIN);
  ok('C3 中間有人說還在發生，之前說結束的不算', !!(await w.vote('b', id, 'done', T0 + 3 * MIN)).item);
  w = world(); id = (await w.report('u1')).item.id; await w.vote('a', id, 'no', T0 + MIN);
  ok('C4 一位沒看到不撤，兩位就撤，回報者記一次', w.event(id).state === 'open' && !(await w.vote('b', id, 'no', T0 + 2 * MIN)).item && w.event(id).state === 'removed' && w.misses()[0] === 1);
  w = world(); id = (await w.report('u1')).item.id; await w.report('u2'); await w.vote('u3', id, 'yes'); await w.vote('a', id, 'no');
  ok('C5 看到的人比較多就不撤', !!(await w.vote('b', id, 'no')).item);
  ok('C6 離太遠不能回覆', (await w.vote('far', id, 'no', T0, TAINAN)).error === 'too_far');
  ok('C7 不存在的回報', (await w.vote('a', 999, 'yes')).status === 404);
  w = world(); id = (await w.report('u1')).item.id;
  for (const u of ['x', 'y', 'z']) await w.post(u, { act: 'flag', id }, T0 + MIN);
  ok('C8 檢舉不會把回報弄掉，只通知管理者', w.event(id).state === 'open' && w.event(id).admin_due === 1);
  ok('C9 一般人不能撤下', (await w.post('x', { act: 'remove', id })).status === 403);
  await w.report('boss', { station: '忠孝復興', ...ZHONGXIAO }); w.db.prepare('UPDATE incident_actors SET admin = 1 WHERE last_report_ms = ? AND actor = (SELECT actor FROM incident_votes WHERE event_id = (SELECT MAX(id) FROM incident_events))').run(T0);
  ok('C10 管理者查得到身分、可以撤下', (await w.post('boss', { act: 'me' })).admin === true && (await w.post('boss', { act: 'remove', id })).status === 200 && w.event(id).state === 'removed');
}
{
  const w = world();
  for (let i = 0; i < 3; i++) { const t = T0 + i * 40 * MIN, id = (await w.report('liar', {}, t)).item.id; await w.vote('a', id, 'no', t); await w.vote('b', id, 'no', t); }
  ok('C11 三次被判定沒有這回事就停用回報', (await w.report('liar', {}, T0 + 200 * MIN)).error === 'suspended');
  ok('C12 90 天後恢復', (await w.report('liar', {}, T0 + 91 * 86400e3)).status === 200);
}

console.log('亂報的處理');
{
  const boss = async w => { await w.report('boss', { kind: 'equipment', station: '忠孝復興', ...ZHONGXIAO }); w.db.prepare('UPDATE incident_actors SET admin = 1').run(); await w.cron(); return u => w.post('boss', { act: 'remove', ...u }, T0 + 3 * MIN); };
  let w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] }); w.phone('boss', { admin: 1, until: 0 }); let judge = await boss(w);
  const r = await w.report('new', {}, T0, T0 - MIN); await w.cron();
  ok('J1 新帳號第一位回報：只上地圖，不通知旅客，管理者照樣收到', r.item.notified === 0 && !to() && push.length === 1 && push[0].rp.stage === 'admin' && /沒有發通知/.test(push[0].aps.alert.body), push);
  await w.report('new2', {}, T0 + MIN, T0 - MIN); await w.cron(T0 + MIN);
  ok('J2 第二位也回報才送靜音通知', to() === 'p' && !push.find(x => x.token === 'p').aps.sound, to());
  w = world(); w.phone('boss', { admin: 1, until: 0 }); judge = await boss(w);
  let id = (await w.report('liar')).item.id; await w.vote('liar', id, 'done', T0 + 55e3); await w.cron(T0 + MIN);
  ok('J3 報完 55 秒就按已結束：管理者還是收到，寫明已結束', push.filter(x => x.token === 'boss').length === 1 && push[0].aps.alert.title.startsWith('［已結束］'), push);
  const seen = (await w.post('boss', { act: 'admin' }, T0 + 2 * MIN)).items.find(e => e.id === id);
  ok('J4 管理者清單看得到已結束的，不含帳號代號', seen.state === 'ended' && seen.reporters.length === 1 && seen.reporters[0].done && seen.reporters[0].sent === 1 && seen.reporters[0].misses === 0 && !/actor|liar/.test(JSON.stringify(seen)), seen);
  await judge({ id }); await judge({ id });
  ok('J5 結束之後也能判定亂報，只記一次', w.event(id).state === 'removed' && w.misses()[0] === 1, w.misses());
  ok('J6 記一次還能回報', (await w.report('liar', {}, T0 + 40 * MIN)).status === 200);
  id = (await w.report('liar2', { kind: 'smoke' })).item.id; await judge({ id, ban: true });
  const no = await w.report('liar2', {}, T0 + 60 * MIN);
  ok('J7 撤下並停用：馬上不能再報，給得出恢復日期', w.event(id).state === 'removed' && no.error === 'suspended' && no.until === T0 + 3 * MIN + 90 * 86400e3 && (await w.post('liar2', { act: 'me' })).until === no.until, no);
  ok('J8 90 天後恢復', (await w.report('liar2', {}, T0 + 91 * 86400e3)).status === 200);
  ok('J9 一般人看不到管理清單、不能停用別人', (await w.post('x', { act: 'admin' })).status === 403 && (await w.post('x', { act: 'remove', id, ban: true })).status === 403);
}

console.log('過期');
{
  const w = world(), id = (await w.report('u1')).item.id;
  await w.vote('a', id, 'yes', T0 + 20 * MIN); await w.cron(T0 + 31 * MIN);
  ok('D1 有人說還在發生就往後延', w.event(id).state === 'open');
  ok('D2 滿 30 分鐘沒有新回報，清單先不給', (await w.list(T0 + 50 * MIN)).length === 0);
  await w.cron(T0 + 50 * MIN);
  ok('D3 排程標成過期', w.event(id).state === 'expired');
  const w2 = world(), a = (await w2.report('u1')).item.id, b = (await w2.report('u2', {}, T0 + 40 * MIN)).item.id;
  ok('D4 過期後再報是新的一件', a !== b && w2.event(a).state === 'expired');
}

console.log('分級通知');
{
  const w = world();
  w.phone('line', { watching: ['trtc'], lines: ['trtc|BL'] }); w.phone('other', { watching: ['trtc'], lines: ['trtc|BR'] }); w.phone('transfer', { watching: ['trtc'], lines: ['trtc|R'] });
  w.phone('legacy', { watching: ['trtc'] }); w.phone('off', { watching: ['trtc'], lines: ['trtc|BL'], off: ['trtc'] }); w.phone('idle', { watching: ['trtc'], lines: ['trtc|BL'], until: T0 - 1 });
  w.phone('droid', { platform: 'android', watching: ['trtc'], lines: ['trtc|BL'], lang: 'en' }); w.phone('olddroid', { platform: 'android', watching: ['trtc'] });
  w.phone('boss', { admin: 1, until: 0 });
  const id = (await w.report('u1')).item.id; await w.cron(T0 + 10e3);
  ok('E1 一個人回報：同線（含轉乘線）與舊版 iPhone 收到', to() === 'droid,legacy,line,transfer', to());
  const p = push.find(x => x.token === 'line'), g = push.find(x => x.token === 'droid');
  ok('E2 靜音、寫明旅客回報與尚未證實', !p.aps.sound && p.aps['interruption-level'] === 'passive' && p.aps.alert.title === '旅客回報：台北車站有旅客衝突' && p.aps.alert.body === '1 位旅客在 18:42 回報，尚未證實。請留意現場與站方廣播。', p.aps);
  ok('E3 Android 新格式、英文', g.data.kind === 'incident' && g.data.stage === 'quiet' && /^Passenger report: Conflict between passengers at /.test(g.data.title), g.data);
  ok('E4 管理者另外收到一份', push.filter(x => x.token === 'boss' && x.rp.stage === 'admin').length === 1);
  await w.cron(T0 + MIN); ok('E5 沒有新情況就不再送', !push.length);
  await w.report('u2', {}, T0 + 3 * MIN); await w.cron(T0 + 3 * MIN + 5e3);
  const q = push.find(x => x.token === 'line');
  ok('E6 第二個人回報：有聲、同一則取代', q.aps.sound === 'default' && q.headers['apns-collapse-id'] === p.headers['apns-collapse-id'] && q.aps.alert.body.startsWith('2 位旅客回報（最早 18:42），尚未證實。'), q.aps);
  w.phone('late', { watching: ['trtc'], lines: ['trtc|BL'], until: T0 + 90 * MIN });
  await w.vote('u1', id, 'done', T0 + 5 * MIN); await w.cron(T0 + 5 * MIN + 5e3);
  ok('E7 結束只通知收過的人，靜音', to() === 'droid,legacy,line,transfer' && !push.find(x => x.token === 'line').aps.sound && push.find(x => x.token === 'line').aps.alert.title === '台北車站的旅客回報已結束', to());
}
{
  let w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] });
  await w.report('new1', {}, T0, T0 - MIN); await w.report('new2', {}, T0 + MIN, T0 - MIN); await w.cron(T0 + MIN);
  ok('E8 兩個都是新帳號：只送靜音', push.length === 1 && !push[0].aps.sound);
  await w.report('old', {}, T0 + 2 * MIN); await w.cron(T0 + 2 * MIN);
  ok('E9 有一個舊帳號加入才有聲', push.length === 1 && push[0].aps.sound === 'default');
  w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] });
  await w.report('u1'); await w.report('u2', {}, T0 + 15 * MIN); await w.cron(T0 + 15 * MIN);
  ok('E10 兩個人隔超過 10 分鐘：不升成有聲', push.length === 1 && !push[0].aps.sound);
  w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] });
  const o = (await w.report('u1', { over: true })).item; await w.cron();
  ok('E11 選剛結束：上地圖、不通知', o.over === true && !to());
  w = world(); w.phone('t', { watching: ['tra'] }); w.phone('tl', { watching: ['tra'], lines: ['tra|縱貫線南段'] });
  await w.report('u1', { sys: 'tra', line: '縱貫線南段', station: '臺南', kind: 'accident', ...TAINAN }); await w.cron();
  ok('E12 台鐵：舊版 App 不送，報了路線的才送', to() === 'tl', to());
  w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] });
  const m = (await w.report('u1')).item.id; await w.vote('a', m, 'no'); await w.vote('b', m, 'no'); await w.cron(); 
  const n = await w.report('u1', {}, T0 + 31 * MIN); await w.cron(T0 + 31 * MIN);
  ok('E13 被說沒看到過的帳號，之後單獨回報只上地圖', n.status === 200 && !to(), push);
  w = world(); for (let i = 0; i < 230; i++) w.phone('t' + String(i).padStart(3, '0'), { watching: ['trtc'], lines: ['trtc|BL'] });
  await w.report('u1'); await w.cron(); const one = push.length; await w.cron(T0 + MIN);
  ok('E14 一分鐘一批 200 支，下一分鐘送完剩下的、不重複', one === 200 && push.length === 30, [one, push.length]);
  w = world(); w.phone('gone', { watching: ['trtc'], lines: ['trtc|BL'] }); pushReply = () => Response.json({ reason: 'Unregistered' }, { status: 410 });
  await w.report('u1'); await w.cron();
  ok('E15 失效的手機刪掉', w.db.prepare('SELECT COUNT(*) n FROM rail_push_devices').get().n === 0);
}

console.log('查公告與新聞');
{
  let w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] });
  const U = 'https://www.cna.com.tw/news/asoc/202612230001.aspx', id = (await w.report('u1')).item.id;
  answer = () => reply({ news: U }, [{ url: U, title: '北捷台北車站旅客衝突' }]); await w.cron();
  ok('F1 收到回報的下一輪就開始查', claude.length === 1 && claude[0].tools[0].name === 'web_search' && /台北車站/.test(claude[0].messages[0].content));
  ok('F2 查到新聞：掛上標題、來源與連結', w.event(id).news && JSON.parse(w.event(id).news).source === '中央社' && (await w.list())[0].news.url === U);
  await w.cron(T0 + MIN);
  ok('F3 一位旅客加新聞報導：升成有聲，文案寫已有新聞', push.length === 1 && push[0].aps.sound === 'default' && /已有新聞報導/.test(push[0].aps.alert.body), push);
  ok('F4 花費記進本月總額', (() => { const v = JSON.parse(w.db.prepare(`SELECT v FROM rail_ai_kv WHERE k LIKE 'spend%' OR k LIKE '%2026-12%'`).get().v); return v > 0.05 && v < 0.07; })());
  claude = []; for (let i = 2; i <= 40; i++) { if (i === 25) await w.vote('u1', id, 'yes', T0 + 25 * MIN); await w.cron(T0 + i * MIN); }
  ok('F5 之後約第 4、12、25 分各再查一次', claude.length === 3, claude.length);
}
{
  const w = world(), A = 'https://www.metro.taipei/News_Content.aspx?n=1';
  w.db.prepare(`INSERT INTO rail_ai_events (at_ms, source, system, type, item_key, value) VALUES (?, 'trtc-news', 'trtc', 'new', ?, '台北車站旅客糾紛處理說明')`).run(T0 + MIN, A);
  const src = (await import('./rail_ai_status.mjs')).RAIL_AI_SOURCES.find(s => s.system === 'trtc' && s.kind === 'list'); w.db.prepare('UPDATE rail_ai_events SET source = ?').run(src.id);
  const id = (await w.report('u1')).item.id; answer = b => reply({ official: /id="(o\d+)"[^>]*>台北車站旅客糾紛/.exec(b.messages[0].content)?.[1] || '' }); await w.cron(T0 + 2 * MIN);
  ok('F6 官網新公告對上：標官方已公告並附原文', JSON.parse(w.event(id).official || '{}').url === A, w.event(id));
  claude = []; for (let i = 3; i < 28; i++) await w.cron(T0 + i * MIN);
  ok('F7 有官方公告後不再查', !claude.length);
}
{
  const w = world(), id = (await w.report('u1')).item.id, alerts = { metro: [{ sys: 'mrt', sysLabel: '台北捷運', title: '板南線異常', status: 0, desc: '台北車站因旅客事件延誤' }] };
  answer = b => reply({ official: /id="(o\d+)"/.exec(b.messages[0].content)?.[1] || '' }); await w.cron(T0, alerts);
  ok('F8 TDX 公告也算官方，連到營運單位首頁', JSON.parse(w.event(id).official || '{}').url === 'https://www.metro.taipei/', claude[0]?.messages[0].content);
}
{
  const cases = {
    '搜尋結果裡沒有的網址': [{ news: 'https://www.cna.com.tw/fake' }, [{ url: 'https://www.cna.com.tw/real' }]],
    '不在媒體名單的網站': [{ news: 'https://cna.com.tw.evil.example/a' }, [{ url: 'https://cna.com.tw.evil.example/a' }]],
    '回報前一天以前的舊新聞': [{ news: 'https://udn.com/a' }, [{ url: 'https://udn.com/a', page_age: 'December 10, 2026' }]],
    '不存在的官方編號': [{ official: 'o99' }, []],
  };
  for (const [name, [out, hits]] of Object.entries(cases)) { const w = world(), id = (await w.report('u1')).item.id; answer = () => reply(out, hits); await w.cron(); ok('F9 不採用' + name, !w.event(id).news && !w.event(id).official && w.event(id).checked_ms === T0); }
  ok('F10 媒體網域比對', mediaOf('https://news.ltn.com.tw/x') === '自由時報' && !mediaOf('http://udn.com/x') && !mediaOf('https://notudn.com/x') && !mediaOf('javascript:alert(1)'));
}
{
  let w = world(), id = (await w.report('u1', { sys: 'tra', line: '縱貫線南段', station: '臺南', kind: 'accident', ...TAINAN })).item.id;
  const row = (comment, o = {}) => ({ happendate: '2026-12-23', happentime: '18:40', roadtype: '事故', name: '', comment, ...o });
  pbs = [row('臺南市東區平交道火車與汽車事故'), row('國道一號車禍'), row('平交道施工', { roadtype: '道路施工' }), row('平交道事故', { happendate: '2026-12-22' })];
  answer = b => reply({ news: /id="(r\d+)"/.exec(b.messages[0].content)?.[1] || '' }); await w.cron();
  ok('F11 警廣路況：只給當時、跟鐵道有關的，對上就掛', JSON.parse(w.event(id).news || '{}').source === '警廣即時路況' && (claude[0].messages[0].content.match(/<road /g) || []).length === 1, claude[0].messages[0].content);
  w = world(); id = (await w.report('u1')).item.id; let n = 0;
  answer = b => ++n === 1 ? reply({}, [{ url: 'https://udn.com/a' }], { stop_reason: 'pause_turn' }) : reply({ news: 'https://udn.com/a' }); await w.cron();
  ok('F12 搜尋暫停要接著問，前一段的結果仍算數', n === 2 && claude[1].messages.length === 2 && !!w.event(id).news);
  w = world(); w.phone('p', { watching: ['trtc'], lines: ['trtc|BL'] }); id = (await w.report('u1')).item.id;
  const err = console.error; console.error = () => {};
  answer = () => Response.json({ error: 'x' }, { status: 529 }); await w.cron();
  ok('F13 查證失敗：通知照送、下次再查', push.length === 1 && w.event(id).state === 'open' && w.event(id).checked_ms === null && w.event(id).check_due_ms === T0 + 4 * MIN);
  answer = () => reply({ news: 'https://udn.com/a' }, [{ url: 'https://udn.com/a' }], { stop_reason: 'refusal' }); await w.cron(T0 + 4 * MIN);
  ok('F14 模型拒答不採用', !w.event(id).news && claude.length === 2);
  console.error = err;
  w = world(); await w.report('u1'); w.db.prepare(`INSERT INTO rail_ai_kv (k, v, updated_ms) SELECT ?, '999', 0`).run((await import('./rail_ai_status.mjs')).monthKey(T0)); await w.cron();
  ok('F15 本月額度用完就不查', !claude.length);
}

console.log('伺服器接線');
{
  const w = world(), real = globalThis.fetch, users = { good: { localId: 'fb-user', createdAt: String(OLD) } };
  globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
  globalThis.fetch = async (url, init) => /identitytoolkit/.test(String(url)) ? (users[JSON.parse(init.body).idToken] ? Response.json({ users: [users[JSON.parse(init.body).idToken]] }) : Response.json({}, { status: 400 })) : fakeFetch(url, init);
  const env = { ...w.env, FIREBASE_WEB_API_KEY: 'fake', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  const call = async (method, body, token, over = {}) => { const r = await worker.fetch(new Request('https://railisland.tw/api/incident', { method, headers: { 'content-type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) }), { ...env, ...over }, { waitUntil() {} }); return { status: r.status, cache: r.headers.get('cache-control'), ...await r.json() }; };
  const R = { act: 'report', kind: 'smoke', sys: 'trtc', line: 'BL', station: '台北車站', ...TAIPEI };
  ok('G1 沒登入、壞的登入都是 401', (await call('POST', R)).status === 401 && (await call('POST', R, 'bad')).status === 401);
  ok('G2 登入後可以回報，GET 看得到', (await call('POST', R, 'good')).status === 200 && (await call('GET')).items.length === 1);
  ok('G3 其他方法擋下、壞 JSON 擋下', (await call('DELETE', null, 'good')).status === 405 && (await call('POST', 5, 'good')).status === 400);
  ok('G4 節流用完是 429', (await call('POST', R, 'good', { INCIDENT_LIMITER: { limit: async () => ({ success: false }) } })).status === 429);
  await incidentPurge(env, 'fb-user');
  ok('G5 刪帳號清掉回覆與信用紀錄', w.db.prepare('SELECT (SELECT COUNT(*) FROM incident_votes) + (SELECT COUNT(*) FROM incident_actors) n').get().n === 0);
  const T = 'ab'.repeat(32), reg = b => railPushRegister(new Request('https://railisland.tw/api/rail-push-register', { method: 'POST', body: JSON.stringify({ token: T, platform: 'ios', topic: 'tw.railisland.app', lang: 'zh', off: [], watching: ['trtc'], watchingUntil: T0 + MIN, ...b }) }), env, T0);
  await reg({ lines: ['trtc|BL', 5] }); const a = w.db.prepare('SELECT lines FROM rail_push_devices').get().lines; await reg({});
  ok('G6 App 報到可以帶路線，舊版不帶是 NULL', a === '["trtc|BL"]' && w.db.prepare('SELECT lines FROM rail_push_devices').get().lines === null, a);
  globalThis.fetch = real;
}
ok('H1 規則：沒有人說還在發生就不通知', decide({ over: 0, news: null }, [{ vote: 'no', at_ms: 1 }]).stage === 0);

console.log('認出人在哪班車、哪一站');
{
  const lines = places.lines.map(l => ({ ...l, cat: l.sys }));
  const look = (pos, trains = []) => placeOptions(pos, nearLines(pos, lines), trains);
  const S = lines.find(l => l.id === '縱貫線南段').stations, i = S.findIndex(s => s[0] === '臺南'), A = S[i], B = S[i + 1];
  const spot = f => ({ lat: A[1] + (B[1] - A[1]) * f, lon: A[2] + (B[2] - A[2]) * f }), south = bearing(spot(0), spot(1)), north = (south + 180) % 360;
  const car = (no, f, head, o = {}) => ({ cat: 'tra', no, to: '屏東', ...spot(f), head, ...o }), me = (f, speed, head, acc = 30) => ({ ...spot(f), acc, speed, head });
  const top = r => r[0].train ? r[0].train.no : r[0].s[0], both = [car('南下', .52, south), car('北上', .5, north)];
  ok('I1 往南開的車上：先選南下那班，對向的不列', top(look(me(.5, 20, south), both)) === '南下' && !look(me(.5, 20, south), both).some(x => x.train?.no === '北上'));
  ok('I2 往北開的車上：先選北上那班', top(look(me(.5, 20, north), both)) === '北上');
  ok('I3 站在月台：先選車站，停在站裡的車列在下面', (r => top(r) === '臺南' && r.some(x => x.train?.no === '南下'))(look(me(0, 0, null), [car('南下', 0, south)])));
  ok('I4 站在平交道旁沒有移動：不會先選經過的車', !look(me(.5, 0, null), both)[0].train && !look(me(.5, null, null), both)[0].train);
  ok('I5 列車停在站間、正在跟這班車：先選這班', top(look(me(.5, 0, null), [both[1], car('跟車', .53, south, { mine: true })])) === '跟車');
  ok('I6 在移動但附近沒有車：退回車站', !look(me(.5, 20, south), [car('遠', 40, south)])[0].train);
  const far = car('跟車', 40, south, { mine: true }), listed = (pos, trains) => look(pos, trains).some(x => x.train?.no === '跟車');
  ok('I10 正在跟的車在地圖上離得很遠、人在移動：先選這班（彎道上差 100 度也算同方向）', [0, 100].every(bend => top(look(me(.5, 20, (south + bend) % 360), [far])) === '跟車'));
  ok('I11 正在跟的車離得很遠：停著、在站裡、方向相反、旁邊有兩班車，都列得出來但不先選', [[me(.5, 0, null), [far]], [me(0, 0, null), [far]], [me(.5, 20, north), [far]], [me(.5, 0, null), [...both, far]], [me(.5, 20, south), [both[0], far]]]
    .every(([pos, trains]) => listed(pos, trains) && top(look(pos, trains)) !== '跟車'));
  ok('I12 沒在跟的車，離得遠還是不列', !look(me(.5, 0, null), [car('遠', 40, south)]).some(x => x.train));
  const yama = lines.find(l => l.id === '山線'), Z = yama.stations.find(s => s[0] === '竹南'), at = ([lat, lon]) => ({ lat, lon, acc: 20 });
  const past = yama.path.map(at).find(p => { const d = metres(p.lat, p.lon, Z[1], Z[2]); return d > 1300 && d < 3000; }), seen = lineOf(nearLines(past, lines), { cat: 'tra' });
  const J = world(), send = line => J.report('u1', { sys: 'tra', line, station: seen.near[0].s[0], trainNo: '121', ...past });
  ok('I13 開過竹南之後，這班車改算山線；照舊的線送會被當成離太遠', seen.line.id === '山線' && (await send('縱貫線北段')).error === 'too_far' && !(await send(seen.line.id)).error);
  ok('I7 捷運只認同一條線的車', (r => r[0].train?.id === 'x' && r[0].line.id === 'BL')(look({ ...TAIPEI, speed: 15, head: null }, [{ cat: 'trtc', line: 'BL', id: 'x', to: '頂埔', lat: TAIPEI.lat, lon: TAIPEI.lon, head: null }, { cat: 'trtc', line: 'Y', id: 'y', to: '大坪林', lat: TAIPEI.lat, lon: TAIPEI.lon, head: null }])));
  const w = world(), id = (await w.report('u1', { toward: '頂埔' })).item.id;
  ok('I8 捷運記往哪一站的車，推播寫得出來', w.event(id).toward === '頂埔' && (w.phone('t1', { watching: ['trtc'], lines: ['trtc|BL'] }), await w.cron(), /在往頂埔的車上/.test(push[0]?.aps.alert.body)), push[0]?.aps);
  const x = world();
  ok('I9 不是這條線的站名不收，有車次時不記方向', (await x.report('u1', { toward: '<b>' })).item.toward === null && (await x.report('u2', { kind: 'accident', sys: 'tra', line: '縱貫線南段', station: '臺南', trainNo: '123', toward: '屏東', ...TAINAN })).item.toward === null);
}
console.log('該找誰');
{
  const card = (sys, line, at, o = {}) => (helpFor(help, { sys, line, at, ...o }) || {}).id;
  ok('K1 每條線的車上與車站都有一張', places.lines.every(l => card(l.sys, l.id, 'car') && card(l.sys, l.id, 'station')));
  ok('K2 台鐵只有兩種車寫對講機接列車長，其他車型不亂寫', card('tra', '山線', 'car', { stock: 'EMU3000' }) === 'tra-intercom' && card('tra', '山線', 'car', { stock: 'EMU900' }) === 'tra-intercom'
    && card('tra', '山線', 'car', { stock: 'EMU500／800' }) === 'tra-car' && card('tra', '山線', 'car', { stock: null }) === 'tra-car');
  ok('K3 沒有司機員的線接行控中心', card('trtc', 'BR', 'car') === 'trtc-br' && card('trtc', 'BL', 'car') === 'trtc-car' && card('ntmetro', 'Y', 'car') === 'ntmetro-y' && card('ntmetro', 'LB', 'car') === 'ntmetro-car');
  ok('K4 台鐵軌道有異物改打 1933，其他系統不會', card('tra', '山線', 'car', { kind: 'obstacle' }) === 'tra-1933' && card('thsr', 'THSR', 'car', { kind: 'obstacle' }) === 'thsr-car');
  ok('K5 受傷、火警先打 119，衝突、可疑物品先打 110', urgentCall('injury') === '119' && urgentCall('smoke') === '119' && urgentCall('conflict') === '110' && urgentCall('suspicious') === '110' && urgentCall('equipment') === null);
  ok('K6 每一站都找得到所在縣市的簡訊報警號碼，四語都有字', places.lines.every(l => l.stations.every(s => /^09\d{8}$/.test(help.sms[s[5]] || ''))) && help.cards.every(c => [c.head, ...c.steps.flat()].every(t => t.length === 4 && t.every(Boolean))));
}
console.log('看板與跟車卡上的提示');
{
  // 前端檔照原樣跑：畫面元件全用空殼，只看 aheadNote／hereNote 回的字
  const shell = new Proxy(function () {}, { get: (o, k) => k === Symbol.toPrimitive ? () => '' : k === 'hidden' ? false : shell, set: () => true, apply: () => shell });
  const report = async items => {
    const window = {}, fetch = async () => Response.json({ items });
    new Function('window', 'document', 'fetch', 'setInterval', 'MutationObserver', readFileSync(new URL('../incident-report.js', import.meta.url), 'utf8'))(window, shell, fetch, () => 0, class { observe() {} });
    window.RailIncident.setup({ t: (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m), esc: String, lang: () => 'zh-TW', url: x => x, stationName: n => n, changed() {}, map: () => shell });
    await new Promise(r => setTimeout(r)); return window.RailIncident;
  };
  const item = (id, o = {}) => ({ id, sys: 'tra', line: '縱貫線北段', station: '竹南', kind: 'obstacle', trainNo: null, toward: null, over: false, reports: 1, at: Date.parse('2026-12-29T15:41:00+08:00'), updatedAt: id, official: false, news: null, ...o });
  const run = (o = {}) => ({ cat: 'tra_sched', no: '133', stops: [['北新竹', 300], ['竹南', 1200], ['苗栗', 2400]], ...o }), text = h => h.replace(/<[^>]*>/g, '|').replace(/\|+/g, '|');
  let R = await report([item(1)]);
  const one = R.aheadNote([run()], { late: () => [{ no: '2213', min: 14 }, { no: '133', min: 0 }] });
  ok('L1 會開到那一站的車標出來，寫幾點回報、尚未證實與附近兩班的誤點', /data-incident="1"/.test(one) && text(one) === '|前方竹南站軌道有異物|1 位旅客在 15:41 回報，尚未證實。|台鐵即時：2213 次晚 14 分、133 次準點|›|', text(one));
  ok('L2 不會開到的、一小時以後才到的都不標', !R.aheadNote([run({ stops: [['新豐', 300], ['湖口', 600]] }), run({ stops: [['竹南', 3700]] })]) && !R.aheadNote([]));
  ok('L3 別的系統同名站不標', !R.aheadNote([run({ cat: 'thsr_sched' })]));
  ok('L4 附近都準點只寫一句；沒有即時資料就不寫', /附近的車目前都準點/.test(R.aheadNote([run()], { late: () => [{ no: '1', min: 0 }, { no: '2', min: 0 }] })) && !/台鐵即時/.test(R.aheadNote([run()], { late: () => [] }) + R.aheadNote([run()])));
  R = await report([item(2, { station: '臺中', line: '山線' }), item(3, { station: '苗栗', line: '山線', over: true }), item(4)]);
  const two = R.aheadNote([run({ stops: [['竹南', 600], ['苗栗', 1500], ['台中', 3000]] })]);
  ok('L5 兩件只寫最近的，已經結束的不算；臺中與台中是同一站', /data-incident="4"/.test(two) && /另有 1 件/.test(two), text(two));
  const shown = new Set(), south = R.aheadNote([run()], { shown }), again = R.aheadNote([run()], { shown });
  ok('L6 同一張看板標過的不再標第二次', !!south && !again);
  ok('L7 看板自己這一站另外標在上面，不寫前方', !R.aheadNote([run()], { at: '竹南' }) && /^\|竹南站軌道有異物/.test(text(R.hereNote([{ cat: 'tra_sched' }], '竹南'))) && !R.hereNote([{ cat: 'tra_sched' }], '苗栗'));
  R = await report([item(5, { trainNo: '133', station: '新竹', reports: 3, official: true })]);
  const own = R.aheadNote([run()]);
  ok('L8 回報就在這班車上：開過那一站也標；多人與官方公告換字', text(own) === '|新竹站軌道有異物|3 位旅客回報，最早 15:41。官方已公告。在 133 次車上。|›|', text(own));
  R = await report([item(6, { sys: 'trtc', line: 'O_XINZHUANG', station: '古亭' }), item(7, { sys: 'ntmetro', line: 'V', station: '淡金鄧公' })]);
  const metro = (cat, line, station) => /data-incident/.test(R.aheadNote([{ cat, line, stops: [[station, 300]] }]));
  ok('L9 捷運只認同一條線；共用軌道的兩支算同一條', metro('mrt', 'O_LUZHOU', '古亭') && metro('ntdlrt', 'VB', '淡金鄧公') && !metro('mrt', 'G', '古亭') && !metro('ntalrt', 'K', '淡金鄧公'));
  R = await report([item(8, { sys: 'trtc', line: 'BL', station: '西門' })]);
  const to = (name, ...stops) => ({ name, run: { cat: 'mrt', line: 'BL', stops: stops.map(s => [s, 300]) } }), east = to('南港展覽館', '忠孝敦化'), near = to('亞東醫院', '台北車站', '西門'), far = to('頂埔', '台北車站', '西門');
  const board = (...toward) => text(R.aheadNote([near.run], { toward }));
  ok('L10 捷運同一個標題下兩個方向都有：寫明往哪裡的車會經過；都會經過就不寫', board(east, near, far) === '|前方西門站軌道有異物|1 位旅客在 15:41 回報，尚未證實。往亞東醫院、頂埔的車會經過。|›|' && !/會經過/.test(board(near, far)), board(east, near, far));
}
console.log(`${counts.filter(Boolean).length}/${counts.length} 通過`);
process.exit(counts.every(Boolean) ? 0 : 1);
