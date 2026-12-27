// 乘客回報誤點車位置（2026-12-10）的離線閘門：/api/bounty-submit 收件後寫即時表、GET /api/tra-crowd、POST /api/crowd-event、每日清理。
// 不起伺服器：直接呼叫 worker.js 的 fetch／導出函式，D1 用 scripts/d1_local.mjs 的真 SQLite 替身（同 verify_bounty_api.mjs）。
// 夾具不寫死車次：從 data/tra_widget_schedule.json 第一個營運日挑縱貫線北段上里程遞增、遞減各一班（兩個方向都要測），
// 時鐘用既有的 BOUNTY_NOW 測試鉤釘在那一天，班表檔換新也不會自己變紅。
// 跑法：node scripts/verify_bounty_crowd.mjs（也掛在 verify_bounty_all.mjs 的總閘門，判準數棘輪 EXPECT.crowd）
import { readFileSync } from 'node:fs';
import worker, { _crowd } from '../worker.js';
import { openTestDb } from './d1_local.mjs';

const R = [];
const ok = (n, p, msg = '') => { R.push({ n, p: !!p }); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const norm = s => String(s || '').replace(/台/g, '臺').replace(/\s*[(（][^)）]*[)）]\s*$/, '').trim();

const S = JSON.parse(readFileSync('data/tra_widget_schedule.json', 'utf8'));
const UNITS = JSON.parse(readFileSync('data/bounty_units.json', 'utf8'));
const INFO = JSON.parse(readFileSync('data/tra_station_info.json', 'utf8'));
const LN = '縱貫線北段';
const M = new Map(UNITS.lines['tra_sched|' + LN].stations.map(s => [norm(s.name), s.d * 1000]));
const idOf = name => Object.values(INFO).find(v => norm(v.name) === name)?.id;
const DAY = Object.keys(S.dates).sort()[0];
const BASE = Date.parse(DAY + 'T00:00:00Z') / 1000 - 8 * 3600;

// 挑一班：中段相鄰兩個停靠站 k、k+1 都在這條線上、相距 > 2 km、跑超過 2 分鐘；k+2 也在線上（官方「已經在後面的站」用）。
function pick(up) {
  for (const i of S.dates[DAY]) {
    const tr = S.trains[i], st = tr[2].map(x => ({ name: norm(S.stations[x[0]][0]), arr: x[1], dep: x[1] + x[2], stop: x[3] !== 0 }));
    for (let k = 1; k + 2 < st.length; k++) {
      const a = st[k], b = st[k + 1], c = st[k + 2];
      if (!a.stop || !b.stop || !c.stop || !M.has(a.name) || !M.has(b.name) || !M.has(c.name)) continue;
      if ([a, b, c, st[k - 1]].some(x => _crowd.CROWD_NO_REPORT.has(x.name))) continue;   // 官方從來不報的站不能當「還沒報到的下一站」
      const ma = M.get(a.name), mb = M.get(b.name);
      if ((mb - ma) * (up ? 1 : -1) < 2000 || b.arr - a.dep < 120 || a.dep < 6 * 3600 || b.arr > 21 * 3600 || a.dep - a.arr < 20) continue;
      if (!idOf(c.name) || !idOf(a.name)) continue;
      return { no: String(tr[0]), st, k, a, b, c, ma, mb, sgn: up ? 1 : -1 };
    }
  }
  throw new Error('挑不到夾具車次（' + (up ? '遞增' : '遞減') + '）');
}
const UP = pick(true), DN = pick(false);
console.log(`夾具：營運日 ${DAY}；遞增 ${UP.no}（${UP.a.name}→${UP.b.name}）、遞減 ${DN.no}（${DN.a.name}→${DN.b.name}）`);

// 中點：表定時刻 τ、里程 d。實際晚 D 秒的車在 τ+D 時位於 d。
const mid = F => ({ tau: (F.a.dep + F.b.arr) / 2, d: (F.ma + F.mb) / 2 });

const ASSETS = { fetch: async r => {
  const u = String(r.url);
  const f = u.includes('bounty_units') ? 'data/bounty_units.json' : u.includes('tra_widget_schedule') ? 'data/tra_widget_schedule.json'
    : u.includes('tra_station_info') ? 'data/tra_station_info.json' : u.includes('bounty_rules') ? 'data/bounty_rules.json' : null;
  return f ? new Response(readFileSync(f, 'utf8'), { status: 200 }) : new Response('nf', { status: 404 });
} };
// 官方誤點替身：/api/tra-live 的邊緣快取命中就直接回（不會打 TDX）。live＝null 時回 502 形狀（TDX 斷線、也沒有舊值）。
let LIVE = null;
globalThis.caches = { default: {
  match: async req => {
    const u = String(req.url);
    if (u.endsWith('/api/tra-live')) return LIVE ? new Response(JSON.stringify(LIVE), { status: 200 }) : undefined;
    return undefined;
  },
  put: async () => {},
} };
const limiter = blocked => ({ limit: async () => ({ success: !blocked }) });
const APP = { platform: 'ios', app: '2.1.3', simulator: false };
let NOW_MS = 0;
const ENV = (DELAY_DB, over = {}) => ({ DELAY_DB, ASSETS, BOUNTY_LIMITER: limiter(false), CROWD_LIMITER: limiter(false), BOUNTY_NOW: String(NOW_MS), ...over });
const req = (path, init) => new Request('https://railisland.tw' + path, init);
async function call(env, path, init) {
  const pend = [];
  const res = await worker.fetch(req(path, init), env, { waitUntil: p => pend.push(p) });
  await Promise.all(pend);
  const text = await res.text();
  let json = null; try { json = JSON.parse(text); } catch (e) {}
  return { status: res.status, text, json };
}
// 一批：結束在營運日秒 tEnd，往前每 5 秒一點共 12 點，沿行進方向 v m/s。
function batch(F, { actor, tEnd, dEnd, v = 15, acc = 8, still = false, requestId, trainNo, ln = LN }) {
  const samples = [];
  for (let i = 11; i >= 0; i--) samples.push({ t: tEnd - i * 5, d: still ? dEnd : dEnd - F.sgn * v * i * 5, v: still ? 0.1 : v, acc });
  return { actor, client: APP, sys: 'tra_sched', lnId: ln, trainNo: trainNo || F.no, tripDate: DAY, dir: 0, samples,
    requestId: requestId || ('rq' + Math.random().toString(36).slice(2, 12)) };
}
// 上車之後的第一批：結束在站外 2 km、行車速度（還沒出現過行車速度、人又在站旁的，收件端當成在月台等車、不寫即時表）。
const boarded = (env, F, actor, tEnd, dStop) => post(env, batch(F, { actor, tEnd, dEnd: dStop - F.sgn * 2000 }));
const post = (env, b) => call(env, '/api/bounty-submit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
const crowd = (env, q = '') => call(env, '/api/tra-crowd' + q);
const liveRows = db => db.prepare('SELECT * FROM tra_crowd_live ORDER BY train_no, rider').all();
const setNow = sec => { NOW_MS = (BASE + sec) * 1000; };
const twIso = ms => new Date(ms + 8 * 3600e3).toISOString().replace('Z', '+08:00').replace(/\.\d+/, '');

// ── A 組：收件寫即時表 ──────────────────────────────────────────────────
for (const F of [UP, DN]) {
  const tag = F === UP ? '遞增' : '遞減';
  const { db, DELAY_DB } = openTestDb();
  const m0 = mid(F), D = 420;                     // 晚 7 分
  const tEnd = Math.round(m0.tau + D);
  setNow(tEnd + 40);
  const r1 = await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-a1', tEnd, dEnd: m0.d }));
  ok(`A1 ${tag} 收件 200、回應形狀照舊（ok/id/verdict/accepted/dropped）`, r1.status === 200 && r1.json && r1.json.ok === true &&
    JSON.stringify(Object.keys(r1.json).sort()) === JSON.stringify(['accepted', 'dropped', 'id', 'ok', 'verdict']), r1.text);
  const bs = db.prepare('SELECT actor, train_no, trip_date, verdict, payload FROM bounty_samples').all();
  ok(`A2 ${tag} 錄程表照舊寫一列、payload 是整批 12 點`, bs.length === 1 && bs[0].verdict === 'pending' && JSON.parse(bs[0].payload).length === 12);
  const rows = liveRows(db);
  ok(`A3 ${tag} 即時表一列：最後一點、t 換成 epoch 秒`, rows.length === 1 && Math.abs(rows[0].d - m0.d) < 0.2 && rows[0].t === BASE + tEnd, JSON.stringify(rows));
  ok(`A4 ${tag} 即時表不存 actor（rider 是 16 字雜湊）`, rows.length === 1 && rows[0].rider !== 'dev-crowd-a1' && /^[0-9a-f]{16}$/.test(rows[0].rider) &&
    !JSON.stringify(rows).includes('dev-crowd-a1'));
  // 晚到的舊批次不蓋新點
  setNow(tEnd + 45);
  await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-a1', tEnd: tEnd - 60, dEnd: m0.d - F.sgn * 900 }));
  const r2 = liveRows(db);
  ok(`A5 ${tag} 晚到的舊批次（定位較早）不覆蓋最新點`, r2.length === 1 && r2[0].t === BASE + tEnd && Math.abs(r2[0].d - m0.d) < 0.2);
  ok(`A6 ${tag} 舊批次照樣進錄程表（給點流程不動）`, db.prepare('SELECT COUNT(*) n FROM bounty_samples').get().n === 2);
  // 新一批：上一點留在 pd／pt
  setNow(tEnd + 100);
  await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-a1', tEnd: tEnd + 60, dEnd: m0.d + F.sgn * 900 }));
  const r3 = liveRows(db);
  ok(`A7 ${tag} 新一批蓋掉、上一點進 pd/pt`, r3.length === 1 && r3[0].t === BASE + tEnd + 60 && Math.abs(r3[0].pd - m0.d) < 0.2 && r3[0].pt === BASE + tEnd);
}
{
  const { db, DELAY_DB } = openTestDb();
  const m0 = mid(UP), tEnd = Math.round(m0.tau + 300);
  setNow(tEnd + 30);
  await post(ENV(DELAY_DB), batch(UP, { actor: 'dev-crowd-acc', tEnd, dEnd: m0.d, acc: 80, still: true }));
  await post(ENV(DELAY_DB), batch(UP, { actor: 'dev-crowd-acc2', tEnd, dEnd: m0.d, acc: 300 }));
  ok('A8 整批精度都 > 50 m：停著的、超過 200 m 的 → 不寫即時表（錄程表照收）', liveRows(db).length === 0 && db.prepare('SELECT COUNT(*) n FROM bounty_samples').get().n === 2);
  const o8 = openTestDb();
  await post(ENV(o8.DELAY_DB), batch(UP, { actor: 'dev-crowd-acc3', tEnd, dEnd: m0.d, acc: 150 }));
  ok('A8b 整批精度 150 m 但有行車速度（地下段、山區）→ 照寫', liveRows(o8.db).length === 1);
  setNow(tEnd + 200);
  await post(ENV(DELAY_DB), batch(UP, { actor: 'dev-crowd-old', tEnd, dEnd: m0.d }));
  ok('A9 最後一點離現在 > 3 分 → 不寫', liveRows(db).length === 0);
  setNow(tEnd + 30);
  const b = batch(UP, { actor: 'dev-crowd-thsr', tEnd, dEnd: m0.d });
  b.sys = 'thsr_sched'; b.lnId = Object.keys(UNITS.lines).find(k => k.startsWith('thsr_sched|')).split('|')[1];
  await post(ENV(DELAY_DB), b);
  ok('A10 高鐵的錄程 → 不寫（只做台鐵）', liveRows(db).length === 0);
  const sim = batch(UP, { actor: 'dev-crowd-sim', tEnd, dEnd: m0.d });
  sim.client = { ...APP, simulator: true };
  const ack = await post(ENV(DELAY_DB), sim);
  ok('A10b 模擬器仍有收件回條，沒有寫入即時表', ack.json?.accepted === 12 && liveRows(db).length === 0);
  // 停住：兩批都在 50 m 內，still_at 沿用第一批的起點
  await post(ENV(DELAY_DB), batch(UP, { actor: 'dev-crowd-still', tEnd, dEnd: m0.d, still: true }));
  setNow(tEnd + 90);
  await post(ENV(DELAY_DB), batch(UP, { actor: 'dev-crowd-still', tEnd: tEnd + 60, dEnd: m0.d + 10, still: true }));
  const r = liveRows(db);
  ok('A11 兩批都沒動 → still_at 留在第一批的第一點', r.length === 1 && r[0].still_at === BASE + tEnd - 55, JSON.stringify(r));
}

// ── B 組：GET /api/tra-crowd ────────────────────────────────────────────
// 每一個情境一個乾淨的庫。官方替身的 at 一律「現在 − 20 秒」（新鮮）；outage＝at 是 30 分鐘前。
function official(F, delayMin, { staName, status = 2, outage = false } = {}) {
  return { at: twIso(NOW_MS - (outage ? 1800e3 : 20e3)), trains: [{ no: F.no, delay: delayMin, sta: idOf(staName || F.a.name), status }] };
}
// 直通車舊線仍有乘客在 10 秒前回報進站。新線兩人在發車後 65、95 秒回報。
// 三人都通過時刻表與誤點檢查，但只有新線兩人可以合成，不能沿用舊線里程方向或站表。
for (const [prev, junction, next, oldLine, newLine] of [
  ['猴硐', '三貂嶺', '大華', '宜蘭線', 'PINGXI'], ['大華', '三貂嶺', '猴硐', 'PINGXI', '宜蘭線'],
  ['追分', '成功', '新烏日', 'chengzhui', '山線'], ['新烏日', '成功', '追分', '山線', 'chengzhui'],
]) {
  const miles = ln => new Map(UNITS.lines['tra_sched|' + ln].stations.map(s => [norm(s.name), s.d * 1000]));
  const m1 = miles(oldLine), m2 = miles(newLine);
  let fixture;
  for (const i of S.dates[DAY]) {
    const tr = S.trains[i], st = tr[2].map(x => ({ name: norm(S.stations[x[0]][0]), arr: x[1], dep: x[1] + x[2] }));
    const k = st.findIndex((s, j) => s.name === junction && st[j - 1]?.name === prev && st[j + 1]?.name === next);
    if (k > 0 && st[k].dep - st[k].arr < 180 && st[k + 1].arr - st[k].dep > 95) {
      fixture = { no: String(tr[0]), a: st[k - 1], b: st[k], c: st[k + 1] };
      break;
    }
  }
  if (!fixture) throw new Error(`找不到 ${prev}→${junction}→${next} 的直通車`);
  const { no, a, b, c } = fixture, { DELAY_DB, db } = openTestDb();
  const v1 = (m1.get(junction) - m1.get(prev)) / (b.arr - a.dep), v2 = (m2.get(next) - m2.get(junction)) / (c.arr - b.dep);
  const end = m2.get(junction) + v2 * 95;
  const samples = [[oldLine, b.arr - 10, m1.get(junction) - 10 * v1, v1],
    [newLine, b.dep + 65, m2.get(junction) + 65 * v2, v2], [newLine, b.dep + 95, end, v2]];
  for (const [i, [ln, t, dEnd, v]] of samples.entries()) {
    setNow(t + 360 + 5);
    await post(ENV(DELAY_DB), batch({ no, sgn: Math.sign(v) }, { actor: 'dev-junction-' + i, ln, tEnd: t + 360, dEnd, v: Math.abs(v) }));
  }
  LIVE = official(fixture, 6, { staName: junction });
  const { json } = await crowd(ENV(DELAY_DB)), tr = json.trains.find(x => x.no === no);
  ok(`B0a ${no} ${oldLine}→${newLine} 僅合成新線兩人，里程與下一站一致`,
    liveRows(db).length === 3 && tr?.n === 2 && tr.ln === newLine && Math.abs(tr.d - end) < 0.2 &&
    json.lines[newLine]?.some(([name, d]) => name === next && Math.abs(d - m2.get(next)) < 0.2), JSON.stringify({ tr, end }));
}
// B0 列表那一句的查詢計畫：沒有統計、一整天 3000 列 ANALYZE 實算之後，都走 idx_crowd_live_t（不掃全表）
{
  const { db } = openTestDb();
  const plan = () => db.prepare('EXPLAIN QUERY PLAN ' + _crowd.CROWD_LIST_SQL).all(BASE + 50000, BASE + 50360).map(x => x.detail).join(' | ');
  const p0 = plan();
  const ins = db.prepare('INSERT INTO tra_crowd_live (trip_date,train_no,rider,ln,d,t,v,acc,still_at,first_at) VALUES (?,?,?,?,?,?,?,?,?,?)');
  for (let i = 0; i < 3000; i++) ins.run(DAY, String(1000 + (i % 400)), 'r' + i, LN, 1000 * (i % 200), BASE + 18000 + i * 22, 10, 8, BASE + i * 22, BASE + i * 22);
  db.exec('ANALYZE');
  const p1 = plan();
  ok('B0 列表那一句沒有統計、ANALYZE 實算下都走 idx_crowd_live_t', /idx_crowd_live_t/.test(p0) && /idx_crowd_live_t/.test(p1) && !/SCAN tra_crowd_live(?! USING)/.test(p0 + p1), `${p0} ／ ${p1}`);
}
for (const F of [UP, DN]) {
  const tag = F === UP ? '遞增' : '遞減';
  const m0 = mid(F), D = 480, tEnd = Math.round(m0.tau + D);
  // B1 正常：晚 8 分、官方也 8 分
  {
    const { DELAY_DB } = openTestDb();
    setNow(tEnd + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b1', tEnd, dEnd: m0.d }));
    LIVE = official(F, 8);
    const r = await crowd(ENV(DELAY_DB));
    const tr = r.json && r.json.trains && r.json.trains.find(x => x.no === F.no);
    ok(`B1 ${tag} 有效回報列出這班車，欄位照草案`, r.status === 200 && tr && tr.sys === 'tra' && tr.date === DAY && tr.ln === LN &&
      Math.abs(tr.d - m0.d) < 0.2 && tr.t === BASE + tEnd && tr.v === 15 && tr.stopped === false && tr.sta === null && tr.n === 1 &&
      tr.watch === 0 && tr.watchSum === 0 && tr.waiting === 0, r.text.slice(0, 400));
    ok(`B2 ${tag} 回應沒有乘客 id（actor、rider 雜湊都不在）`, r.status === 200 && !r.text.includes('dev-crowd-b1') &&
      !r.text.includes(await _crowd.crowdRider('dev-crowd-b1', DAY)) && !/rider|actor/.test(r.text));
    ok(`B3 ${tag} lines 帶這條線的站里程（網頁換算用）`, r.json && Array.isArray(r.json.lines[LN]) && r.json.lines[LN].some(x => x[0] === F.a.name && Math.abs(x[1] - F.ma) < 0.2));
  }
  // B4 選錯車次（跟官方差太多，位置也對不上）：乘客晚 1 分在 a、b 之間，官方晚 20 分、還報前一站
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 60);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b4', tEnd: t1, dEnd: m0.d }));
    LIVE = official(F, 20, { staName: F.st[F.k - 1].name });
    const r = await crowd(ENV(DELAY_DB));
    ok(`B4 ${tag} 跟官方差超過 max(5 分, 官方一半) → 不列`, r.status === 200 && !r.json.trains.some(x => x.no === F.no));
    ok(`B5 ${tag} 判定寫回 bad=mismatch（這一趟不再用）`, liveRows(db)[0].bad === 'mismatch');
    // B6 判過之後：同一點就算官方改口也不列；停著的新點不列；行車速度的新點又對得上才恢復（12-16 的 141 次：誤判一次、整趟沒人看得到）
    LIVE = official(F, 1);
    const r2 = await crowd(ENV(DELAY_DB));
    ok(`B6 ${tag} 判過選錯車次的那一點，官方改口也不列`, !r2.json.trains.some(x => x.no === F.no));
    setNow(t1 + 90);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b4', tEnd: t1 + 60, dEnd: m0.d, still: true }));
    LIVE = official(F, 2);
    const r3 = await crowd(ENV(DELAY_DB));
    ok(`B6b ${tag} 判過之後停著的新點不恢復`, !r3.json.trains.some(x => x.no === F.no) && liveRows(db)[0].bad === 'mismatch');
    setNow(t1 + 150);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b4', tEnd: t1 + 120, dEnd: m0.d + F.sgn * 600 }));
    LIVE = official(F, 20, { staName: F.st[F.k - 1].name });
    const r4 = await crowd(ENV(DELAY_DB));
    ok(`B6c ${tag} 行車中的新點還是對不上 → 照樣不列`, !r4.json.trains.some(x => x.no === F.no) && liveRows(db)[0].bad === 'mismatch');
    LIVE = official(F, 2);
    setNow(t1 + 210);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b4', tEnd: t1 + 180, dEnd: m0.d + F.sgn * 1200 }));
    const r5 = await crowd(ENV(DELAY_DB));
    ok(`B6d ${tag} 行車中的新點對得上 → 恢復列出、bad 清掉`, r5.json.trains.some(x => x.no === F.no) && liveRows(db)[0].bad === null, JSON.stringify(liveRows(db)[0]));
  }
  // B4b 分鐘數差很多、位置對得上：官方晚 5 分還報 a 站，人在 a、b 之間停到晚 25 分 → 照列（12-26 的 154 次：站間停車時官方誤點不加，到下一站才補）
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 1500);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b4b', tEnd: t1, dEnd: m0.d }));
    LIVE = official(F, 5, { staName: F.a.name });
    const r = await crowd(ENV(DELAY_DB));
    ok(`B4b ${tag} 差 20 分但人在官方那一站與下一站之間 → 照列`, r.json.trains.some(x => x.no === F.no) && !liveRows(db)[0].bad, JSON.stringify(liveRows(db)[0]));
  }
  // B7 TDX 斷線：同一個「差很多」的情境，只檢查早/晚 60 分/往前走 → 列出
  {
    const { DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 60);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b7', tEnd: t1, dEnd: m0.d }));
    LIVE = official(F, 20, { outage: true });
    const r = await crowd(ENV(DELAY_DB));
    ok(`B7 ${tag} TDX 斷線（官方資料 30 分前）→ 不比官方，照收`, r.status === 200 && r.json.trains.some(x => x.no === F.no));
    LIVE = null;
    const r2 = await crowd(ENV(DELAY_DB));
    ok(`B8 ${tag} TDX 斷線（tra-live 拿不到）→ 照收`, r2.status === 200 && r2.json.trains.some(x => x.no === F.no), r2.text.slice(0, 200));
  }
}
{
  const F = UP, m0 = mid(F);
  // B9 比表定早 10 分（多半是前一班）→ bad=early
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau - 600);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b9', tEnd: t1, dEnd: m0.d }));
    LIVE = null;
    const r = await crowd(ENV(DELAY_DB));
    ok('B9 比表定早 10 分 → 不列、bad=early', !r.json.trains.length && liveRows(db)[0].bad === 'early');
  }
  // B9b 車真的早 5 分（通過時刻是估的）：官方也報在 a 站 → 照列
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau - 300);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b9b', tEnd: t1, dEnd: m0.d }));
    LIVE = official(F, 0, { staName: F.a.name });
    const r = await crowd(ENV(DELAY_DB));
    ok('B9b 比表定早 5 分、官方也報在這一段 → 照列', r.json.trains.length === 1 && !liveRows(db)[0].bad, JSON.stringify(liveRows(db)[0]));
  }
  // B10b／c 斷線前就晚 100 分的車（官方資料 30 分前）：晚 105 分照收；斷線前只晚 5 分的車晚 105 分不收
  for (const [name, d0, want] of [['晚 100 分', 100, true], ['晚 5 分', 5, false]]) {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 6300);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b10b', tEnd: t1, dEnd: m0.d }));
    LIVE = official(F, d0, { staName: F.a.name, outage: true });
    const r = await crowd(ENV(DELAY_DB));
    ok(`B10b 斷線前官方${name}、乘客晚 105 分 → ${want ? '照列' : '不列、bad=late'}`, want ? r.json.trains.length === 1 && !liveRows(db)[0].bad : !r.json.trains.length && liveRows(db)[0].bad === 'late', JSON.stringify(liveRows(db)[0]));
  }
  // B10 TDX 斷線時晚超過 60 分 → bad=late
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 3900);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b10', tEnd: t1, dEnd: m0.d }));
    LIVE = null;
    const r = await crowd(ENV(DELAY_DB));
    ok('B10 TDX 斷線、晚 65 分 → 不列、bad=late', !r.json.trains.length && liveRows(db)[0].bad === 'late');
  }
  // B11 倒退：上一點在前面 900 m → 這一點丟掉（不 sticky）
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 300);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b11', tEnd: t1, dEnd: m0.d }));
    setNow(t1 + 90);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b11', tEnd: t1 + 60, dEnd: m0.d - F.sgn * 900 }));
    LIVE = official(F, 5);
    const r = await crowd(ENV(DELAY_DB));
    ok('B11 比上一點倒退 900 m → 這一點不用、但不判 bad', !r.json.trains.length && liveRows(db)[0].bad === null);
    setNow(t1 + 150);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b11', tEnd: t1 + 120, dEnd: m0.d - F.sgn * 900 + F.sgn * 800 }));
    const r2 = await crowd(ENV(DELAY_DB));
    ok('B12 下一批往前走了 → 又列出', r2.json.trains.some(x => x.no === F.no));
  }
  // B13 停在站上：v<0.6、在 a 站 400 m 內 → stopped、sta＝站名
  {
    const { DELAY_DB } = openTestDb();
    const t1 = Math.round(F.a.arr + 240);
    setNow(t1 - 130);
    await boarded(ENV(DELAY_DB), F, 'dev-crowd-b13', t1 - 150, F.ma);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b13', tEnd: t1, dEnd: F.ma + 60, still: true }));
    LIVE = official(F, 4, { staName: F.st[F.k - 1].name });
    const r = await crowd(ENV(DELAY_DB));
    const tr = r.json.trains.find(x => x.no === F.no);
    ok('B13 停在本班停靠站 → stopped=true、sta=站名（正規化）', tr && tr.stopped === true && tr.sta === F.a.name, r.text.slice(0, 300));
  }
  // B13b～e 在月台等誤點車就先開錄（12-16 的 141 次）：車還沒來，不判選錯車、也不把車畫到月台；上車開動後的第一批就列出
  for (const G of [UP, DN]) {
    const tag = G === UP ? '遞增' : '遞減', { db, DELAY_DB } = openTestDb(), D = 720;
    LIVE = null;
    for (const [i, w] of [-600, -60, 300, 660].entries()) {       // 表定到站前 10 分、前 1 分、後 5 分、後 11 分（車晚 12 分才到）
      const t1 = Math.round(G.a.arr + w);
      setNow(t1 + 30);
      await post(ENV(DELAY_DB), batch(G, { actor: 'dev-crowd-wait', tEnd: t1, dEnd: G.ma + 40, still: true }));
      LIVE = official(G, i < 3 ? 6 : 12, { staName: G.st[G.k - 1].name });
      const r = await crowd(ENV(DELAY_DB));
      ok(`B13b ${tag} 月台等車（表定到站 ${w} 秒）→ 不列、記成 wait`, !r.json.trains.length && liveRows(db)[0]?.bad === 'wait', JSON.stringify(liveRows(db)));
    }
    const t2 = Math.round(G.a.dep + D + 60);
    setNow(t2 + 30);
    await post(ENV(DELAY_DB), batch(G, { actor: 'dev-crowd-wait', tEnd: t2, dEnd: G.ma + G.sgn * 800 }));
    LIVE = official(G, 12);
    const r = await crowd(ENV(DELAY_DB));
    ok(`B13c ${tag} 車來了、開動後的第一批 → 馬上列出`, r.json.trains.some(x => x.no === G.no), JSON.stringify(liveRows(db)));
    // 車停在站間（離每一站都 > 400 m）時才開錄：照寫，這種時候官方沒有新讀數、乘客位置最有用
    const mile = UNITS.lines['tra_sched|' + LN].stations.map(s => s.d * 1000);
    let dm = mid(G).d; while (mile.some(m => Math.abs(m - dm) <= 450)) dm += 50;
    const o = openTestDb(), t3 = Math.round(mid(G).tau + 480);
    setNow(t3 + 30);
    await post(ENV(o.DELAY_DB), batch(G, { actor: 'dev-crowd-stuck', tEnd: t3, dEnd: dm, still: true }));
    ok(`B13d ${tag} 車卡在站間時開錄 → 照寫`, liveRows(o.db).length === 1 && !liveRows(o.db)[0].bad);
    // B13e 車被扣在站上時才開錄（12-26 有 67 趟）：官方報這班車就在這一站 → 列出
    const h = openTestDb(), t4 = Math.round(G.a.dep + 2400);
    setNow(t4 + 30);
    await post(ENV(h.DELAY_DB), batch(G, { actor: 'dev-crowd-held', tEnd: t4, dEnd: G.ma + 40, still: true }));
    LIVE = official(G, 40, { staName: G.a.name });
    const rh = await crowd(ENV(h.DELAY_DB)), th = rh.json.trains.find(x => x.no === G.no);
    ok(`B13e ${tag} 車扣在站上才開錄、官方報同一站 → 列出`, th && th.stopped && th.sta === G.a.name && !liveRows(h.db)[0].bad, JSON.stringify(liveRows(h.db)));
  }
  // B14 下車忘了停錄：在 a 站停住超過 2 分，官方說這班車已經在 c 站（後面的站），乘客點比官方資料新 → bad=alighted
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(F.c.dep + 300);
    setNow(t1 - 280);
    await boarded(ENV(DELAY_DB), F, 'dev-crowd-b14', t1 - 300, F.ma);
    setNow(t1 + 10);
    // 一批 12 點跨 55 秒；第一批結束在 t1−120，still_at＝t1−175，第二批整批沒動而且跟舊點同位 → 沿用，停住 175 秒 > 120
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b14', tEnd: t1 - 120, dEnd: F.ma + 30, still: true }));
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b14', tEnd: t1, dEnd: F.ma + 30, still: true }));
    LIVE = official(F, 3, { staName: F.c.name, status: 2 });
    LIVE.at = twIso(NOW_MS - 60e3);
    const r = await crowd(ENV(DELAY_DB));
    ok('B14 站上停住 >2 分、官方已在後面的站 → 不列、bad=alighted', !r.json.trains.length && liveRows(db)[0].bad === 'alighted', JSON.stringify(liveRows(db)[0]));
  }
  // B14b 人在兩站之間（不在停靠站旁），車晚 100 分：官方已經報到前方 1 公里以外的站，這一點又比官方新 → 不在車上，不列。
  //      差 0 分也要擋：誤點大時「跟官方差」的容許值跟著放寬到 50 分。停著、在走（下車改搭別的）都算。
  for (const F of [UP, DN]) for (const still of [true, false]) {
    const { db, DELAY_DB } = openTestDb(), m0 = mid(F), tag = F === UP ? '遞增' : '遞減';
    const t1 = Math.round(m0.tau + 6000);
    setNow(t1 + 10);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b14b', tEnd: t1, dEnd: m0.d, still }));
    LIVE = official(F, 100, { staName: F.c.name, status: 2 });
    LIVE.at = twIso(NOW_MS - 60e3);
    const r = await crowd(ENV(DELAY_DB));
    ok(`B14b ${tag} 站間${still ? '停著' : '在走'}、晚 100 分、官方已在前方的站 → 不列、bad=alighted`, !r.json.trains.length && liveRows(db)[0]?.bad === 'alighted', JSON.stringify(liveRows(db)[0]));
  }
  // B14c 對照：官方還在後面的站（車真的卡在站間）→ 照列；官方在前方但資料比這一點新（這一點只是舊了）→ 照列。
  for (const F of [UP, DN]) for (const [name, staName, ageSec] of [['官方還在後面的站', F.a.name, 60], ['這一點比官方舊', F.c.name, -20]]) {
    const { db, DELAY_DB } = openTestDb(), m0 = mid(F), tag = F === UP ? '遞增' : '遞減';
    const t1 = Math.round(m0.tau + 6000);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b14c', tEnd: t1, dEnd: m0.d, still: true }));
    LIVE = official(F, 100, { staName, status: 2 });
    LIVE.at = twIso((BASE + t1 - ageSec) * 1000);
    const r = await crowd(ENV(DELAY_DB));
    ok(`B14c ${tag} ${name} → 照列`, r.json.trains.length === 1 && !liveRows(db)[0]?.bad, JSON.stringify(liveRows(db)[0]));
  }
  // B14f 車晚 127 分還在很後面，人已經在官方下一站再過去 15 公里以外 → 搭的是前面另一班（誤點大時分鐘數的容許有 63 分，擋不掉）
  for (const sgn of [1, -1]) {
    const { db, DELAY_DB } = openTestDb(), tag = sgn > 0 ? '遞增' : '遞減';
    let G = null;
    for (const i of S.dates[DAY]) {
      const st = S.trains[i][2].map(x => ({ name: norm(S.stations[x[0]][0]), arr: x[1], dep: x[1] + x[2] })).filter(x => M.has(x.name)), at = n => M.get(st[n].name);
      const r1 = st.findIndex((x, n) => n > 0 && !_crowd.CROWD_NO_REPORT.has(x.name));
      const j = r1 < 0 ? -1 : st.findIndex((x, n) => n > r1 && n + 1 < st.length && (at(n) - at(r1)) * sgn > 15500 && (at(n + 1) - at(n)) * sgn > 1000);
      if (j > 0 && (at(1) - at(0)) * sgn > 0 && st[0].dep > 6 * 3600 && st[j].dep < 18 * 3600) { G = { no: String(S.trains[i][0]), sgn, st, j, at }; break; }
    }
    if (!G) throw new Error('B14f 挑不到夾具車次');
    const { st, j, at } = G, t1 = Math.round((st[j].dep + st[j + 1].arr) / 2 + 5400);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(G, { actor: 'dev-crowd-b14f', tEnd: t1, dEnd: (at(j) + at(j + 1)) / 2 }));
    LIVE = official(G, 127, { staName: st[0].name });
    const r = await crowd(ENV(DELAY_DB));
    ok(`B14f ${tag} ${G.no} 官方在${st[0].name}晚 127 分、人已過${st[j].name} → 不列、bad=ahead`, !r.json.trains.length && liveRows(db)[0].bad === 'ahead', JSON.stringify(liveRows(db)[0]));
  }
  // B14d 車真的停在站上等：官方一直報同一站（status 恆為 2，不代表已開走）、誤點跟著長 → 停 20 分還是照列，不判下車。
  // B14e 同一班有人留在站上、有人已經跟車往前：用往前的那位，不取兩人中間。
  for (const F of [UP, DN]) {
    const tag = F === UP ? '遞增' : '遞減', t1 = Math.round(F.a.dep + 1500);
    for (const moved of [false, true]) {
      const { db, DELAY_DB } = openTestDb();
      setNow(t1 - 1280);
      await boarded(ENV(DELAY_DB), F, 'dev-crowd-b14d', t1 - 1300, F.ma);
      for (let t = t1 - 1200; t <= t1; t += 120) {
        setNow(t + 10);
        await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b14d', tEnd: t, dEnd: F.ma + 30, still: true }));
      }
      const ahead = F.ma + F.sgn * 1500;
      if (moved) await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b14e', tEnd: t1 - 5, dEnd: ahead }));
      setNow(t1 + 30);
      LIVE = official(F, 25, { staName: F.a.name, status: 2 });
      LIVE.at = twIso(NOW_MS - 60e3);
      const r = await crowd(ENV(DELAY_DB)), tr = r.json.trains.find(x => x.no === F.no), row = JSON.stringify({ tr, bad: liveRows(db).map(x => x.bad) });
      if (!moved) ok(`B14d ${tag} 停在站上 20 分、官方還報同一站 → 照列、不判下車`, tr && tr.stopped && tr.sta === F.a.name && !liveRows(db)[0].bad, row);
      else ok(`B14e ${tag} 一人留在站上、一人往前 1.5 公里 → 用往前的那位`, tr && tr.n === 1 && !tr.stopped && Math.abs(tr.d - ahead) < 0.2, row);
    }
  }
  // B15 同線四位回報，兩位可合成。取最新一點，另一位用 v×Δt 推過去取中位數。
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 300);
    setNow(t1 + 40);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-p1', tEnd: t1, dEnd: m0.d }));
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-p2', tEnd: t1 - 20, dEnd: m0.d - F.sgn * 200, v: 15 }));
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-p3', tEnd: t1 - 91, dEnd: m0.d, v: 15 }));
    const fourth = batch(F, { actor: 'dev-crowd-p4', tEnd: t1 - 11, dEnd: m0.d });
    for (const p of fourth.samples) delete p.v;
    await post(ENV(DELAY_DB), fourth);
    LIVE = official(F, 5);
    const r = await crowd(ENV(DELAY_DB));
    const tr = r.json.trains.find(x => x.no === F.no);
    // p2 推到 t1：d − 200 + 15×20 = d + 100；中位數＝(d, d+100) 的平均＝d+50
    const four = liveRows(db);
    ok('B15 同線排除超過 90 秒與缺速超過 10 秒的點，n=2、d＝推到同一時刻後的中位數',
      four.length === 4 && four.every(x => !x.bad) && four.some(x => x.v == null) &&
      tr && tr.n === 2 && tr.t === BASE + t1 && Math.abs(tr.d - (m0.d + F.sgn * 50)) < 0.2, JSON.stringify({ tr, four }));
  }
  // B16 最新點超過 300 秒 → 不列
  {
    const { DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 300);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b16', tEnd: t1, dEnd: m0.d }));
    setNow(t1 + 301);
    LIVE = official(F, 5);
    const r = await crowd(ENV(DELAY_DB));
    ok('B16 最新點 301 秒前 → 不列', r.status === 200 && !r.json.trains.length);
  }
  // B17 正在看＋等站卡
  {
    const { db, DELAY_DB } = openTestDb();
    const t1 = Math.round(m0.tau + 300);
    setNow(t1 + 30);
    await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b17', tEnd: t1, dEnd: m0.d }));
    const nowSec = Math.floor(NOW_MS / 1000);
    db.exec(`INSERT INTO tra_wait_bindings (token,station,train_no,sched_sec,end_at,fail_streak,bound_at,expire_at) VALUES
      ('tk1','台北','${F.no}',${nowSec + 600},${nowSec + 900},0,${nowSec},${nowSec + 1200}),
      ('tk1b','臺北','${F.no}',${nowSec + 600},${nowSec + 900},0,${nowSec},${nowSec + 1200}),
      ('tk2','x','${F.no}',${nowSec + 600},${nowSec + 900},0,${nowSec},${nowSec + 1200}),
      ('tk3','y','${F.no}',${nowSec - 900},${nowSec - 60},0,${nowSec - 2000},${nowSec + 240}),
      ('tk4','x','9999',${nowSec + 600},${nowSec + 900},0,${nowSec},${nowSec + 1200})`);
    LIVE = official(F, 5);
    await crowd(ENV(DELAY_DB), `?watch=${F.no}&wf=1`);
    await crowd(ENV(DELAY_DB), `?watch=${F.no}`);
    await crowd(ENV(DELAY_DB), `?watch=${F.no}`);
    await crowd(ENV(DELAY_DB), '?watch=9999&wf=1');       // 沒有回報的車：不記
    await _crowd.crowdWatchFlush(ENV(DELAY_DB));
    const w = db.prepare('SELECT train_no, SUM(cnt) c, SUM(firsts) f FROM tra_crowd_watch GROUP BY train_no').all();
    ok('B17 watch 只記有回報的車；cnt 3、firsts 1', w.length === 1 && w[0].train_no === F.no && w[0].c === 3 && w[0].f === 1, JSON.stringify(w));
    const r = await crowd(ENV(DELAY_DB));
    const tr = r.json.trains.find(x => x.no === F.no);
    ok('B18 回應 watch=3、watchSum=1、waiting=2（三人等兩站，台／臺同站，過期與別班不算）', tr && tr.watch === 3 && tr.watchSum === 1 && tr.waiting === 2, tr && JSON.stringify(tr));
    // 3 分鐘前的桶不算進 watch，但 watchSum 照算
    setNow(t1 + 30 + 240);
    db.prepare('UPDATE tra_crowd_live SET t = t + 240').run();
    const r2 = await crowd(ENV(DELAY_DB));
    const tr2 = r2.json.trains.find(x => x.no === F.no);
    ok('B19 4 分鐘後：watch 歸 0、watchSum 仍是 1', tr2 && tr2.watch === 0 && tr2.watchSum === 1, tr2 && JSON.stringify(tr2));
  }
  // B20 錯誤路徑：表不存在 → 503（不回半套）
  {
    const { db, DELAY_DB } = openTestDb();
    db.exec('DROP TABLE tra_crowd_live');
    const r = await crowd(ENV(DELAY_DB));
    ok('B20 即時表沒套 → 503 not_ready', r.status === 503 && r.json && r.json.error === 'not_ready');
    setNow(Math.round(m0.tau + 300) + 30);
    const s = await post(ENV(DELAY_DB), batch(F, { actor: 'dev-crowd-b20', tEnd: Math.round(m0.tau + 300), dEnd: m0.d }));
    ok('B21 即時表沒套 → bounty-submit 照常 200（錄程照收）', s.status === 200 && db.prepare('SELECT COUNT(*) n FROM bounty_samples').get().n === 1);
  }
}

// ── C 組：POST /api/crowd-event ─────────────────────────────────────────
{
  const { db, DELAY_DB } = openTestDb();
  setNow(12 * 3600);
  const ev = (b, env = ENV(DELAY_DB)) => call(env, '/api/crowd-event', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) });
  const a = await ev({ kind: 'card_tap', src: 'card', sys: 'tra' });
  await ev({ kind: 'card_tap', src: 'card', sys: 'tra' });
  await ev({ kind: 'prompt_shown', src: 'auto' });
  const rows = db.prepare('SELECT * FROM crowd_event_daily ORDER BY kind').all();
  ok('C1 計數：card_tap/card 兩次、prompt_shown/auto 一次（sys 預設 tra），日期是台北日', a.status === 200 &&
    rows.length === 2 && rows.find(r => r.kind === 'card_tap').n === 2 && rows.find(r => r.kind === 'prompt_shown').n === 1 && rows.every(r => r.day === DAY && r.sys === 'tra'), JSON.stringify(rows));
  ok('C2 kind 不在白名單 → 400', (await ev({ kind: 'x', src: 'card' })).status === 400);
  ok('C3 src 不在白名單 → 400', (await ev({ kind: 'card_tap', src: 'web' })).status === 400);
  ok('C4 sys 不在白名單 → 400', (await ev({ kind: 'card_tap', src: 'card', sys: 'thsr' })).status === 400);
  ok('C5 節流用完 → 429', (await ev({ kind: 'card_tap', src: 'card' }, ENV(DELAY_DB, { CROWD_LIMITER: limiter(true) }))).status === 429);
  ok('C6 GET → 405', (await call(ENV(DELAY_DB), '/api/crowd-event')).status === 405);
  ok('C7 表不記任何身分欄', JSON.stringify(db.prepare("SELECT name FROM pragma_table_info('crowd_event_daily')").all().map(x => x.name)) === JSON.stringify(['day', 'kind', 'src', 'sys', 'n']));
}

// ── D 組：每日清理 ─────────────────────────────────────────────────────
{
  const { db, DELAY_DB } = openTestDb();
  const y = new Date(Date.parse(DAY + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  db.exec(`INSERT INTO tra_crowd_live (trip_date,train_no,rider,ln,d,t,still_at,first_at) VALUES ('${y}','1','a','x',1,1,1,1),('${DAY}','1','a','x',1,1,1,1);
    INSERT INTO tra_crowd_watch (trip_date,train_no,minute,cnt,firsts) VALUES ('${y}','1',1,1,1),('${DAY}','1',1,1,1);`);
  const env = { DELAY_DB };
  const r0 = await _crowd.crowdPrune(env, (BASE + 3 * 3600 + 23 * 60) * 1000);
  ok('D1 台北 03:23 不清（跨午夜的車還在用昨天的營運日）', r0 === null && db.prepare('SELECT COUNT(*) n FROM tra_crowd_live').get().n === 2);
  const r1 = await _crowd.crowdPrune(env, (BASE + 4 * 3600 + 22 * 60) * 1000);
  ok('D2 台北 04:22（不是第 23 分）不清', r1 === null);
  const r2 = await _crowd.crowdPrune(env, (BASE + 4 * 3600 + 23 * 60) * 1000);
  ok('D3 台北 04:23 清掉昨天的即時點與計數、今天的留著', r2 && r2.live === 1 && r2.watch === 1 &&
    db.prepare('SELECT trip_date FROM tra_crowd_live').all().map(x => x.trip_date).join() === DAY);
}

const bad = R.filter(r => !r.p);
console.log(`\n${R.length - bad.length}/${R.length} passed`);
if (bad.length) process.exitCode = 1;
