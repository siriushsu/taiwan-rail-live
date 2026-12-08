#!/usr/bin/env node
// 守門人：公車這一族端點對 TDX 的請求有全站每日總量（worker.js 的 BUS_TDX_DAILY_CALLS）。
// 額度內每打一次 TDX 計數加一；用完之後當天不再打 TDX——還在快取裡的照回，其餘走「上游拿不到」的既有路徑。
// 計數在 D1 的 kv_blobs（一天一列）。沒有 D1、或計數讀寫失敗時照打（保險絲壞了不擋正常查詢）。
// 假上游、假 D1（scripts/d1_local.mjs），不打真網路。
// 用法：node scripts/verify_bus_tdx_budget.mjs [--worker=<worker.js 路徑>]（給舊版路徑可看控制組變紅）
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { openTestDb } from './d1_local.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const workerArg = (process.argv.find(a => a.startsWith('--worker=')) || '').slice(9);
const workerPath = workerArg ? path.resolve(workerArg) : path.join(ROOT, 'worker.js');
const { default: worker, _busTransfer, _busStop } = await import(pathToFileURL(workerPath).href);

let failures = 0, total = 0;
const check = async (name, fn) => {
  total += 1;
  try { await fn(); console.log(`PASS ${name}`); }
  catch (error) { failures += 1; console.error(`FAIL ${name} — ${error.message}`); }
};

const CAP = _busTransfer.BUS_TDX_DAILY_CALLS;
const taipeiDay = (ms = Date.now()) => new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
const KEY = day => `day_budget|bus_tdx|${day}`;

// ── 假 TDX：數每一發打到上游的請求；next429 > 0 時先回那麼多次 429 ──
let upstream = 0, next429 = 0;
const manifest = readFileSync(path.join(ROOT, 'data', 'bus_transfer_stations.json'));
const station = id => JSON.parse(readFileSync(path.join(ROOT, 'data', 'bus-transfer', id.replace(':', '-') + '.json'), 'utf8')).station;
const realFetch = globalThis.fetch;
const edge = new Map();
globalThis.caches = { default: {
  async match(request) { return edge.has(request.url) ? edge.get(request.url).clone() : undefined; },
  async put(request, response) { edge.set(request.url, response.clone()); },
} };
globalThis.fetch = async (requestLike) => {
  const url = new URL(requestLike instanceof URL ? requestLike.href : (typeof requestLike === 'string' ? requestLike : requestLike.url));
  if (url.hostname === 'auth.test') return Response.json({ access_token: 'fixture-token', expires_in: 86400 });
  if (url.hostname !== 'bus.test') throw new Error(`未預期 outbound fetch：${url}`);
  upstream += 1;
  if (next429 > 0) { next429 -= 1; return Response.json({ message: 'API rate limit exceeded' }, { status: 429, headers: { 'retry-after': '0.01' } }); }
  if (url.pathname.startsWith('/n1/')) {
    const scope = url.pathname.slice('/n1/'.length);
    const uids = new Set([...(url.searchParams.get('$filter') || '').matchAll(/StopUID eq '([^']+)'/g)].map(m => m[1]));
    const rows = [];
    for (const st of ['TRA:1000', 'TRA:1010'].map(station)) for (const sc of st.scopes) if (sc.scope === scope) for (const stop of sc.stops) {
      if (!uids.has(stop.stopUid)) continue;
      for (const rs of stop.routeStops) {
        const [, routeUid, subRouteUid, dir] = rs.routeKey.split('|');
        rows.push({ RouteUID: routeUid, RouteName: { Zh_tw: routeUid }, SubRouteUID: subRouteUid, Direction: Number(dir),
          StopUID: stop.stopUid, EstimateTime: 300, StopStatus: 0, SrcUpdateTime: new Date(Date.now() - 5000).toISOString() });
      }
    }
    return Response.json(rows);
  }
  return Response.json([]);
};

const mkEnv = (DELAY_DB) => ({
  TDX_CLIENT_ID: 'fixture-id', TDX_CLIENT_SECRET: 'fixture-secret',
  TDX_AUTH_URL_OVERRIDE: 'https://auth.test/token',
  BUS_N1_BASE_URL_OVERRIDE: 'https://bus.test/n1',
  BUS_API_BASE_URL_OVERRIDE: 'https://bus.test/live',
  BUS_TRANSFER_DEBUG: true,
  ...(DELAY_DB ? { DELAY_DB } : {}),
  ASSETS: { async fetch(request) {
    const p = new URL(request.url).pathname;
    if (p === '/data/bus_transfer_stations.json') return new Response(manifest, { headers: { 'content-type': 'application/json' } });
    try { return new Response(readFileSync(path.join(ROOT, p)), { headers: { 'content-type': 'application/json' } }); }
    catch (e) { return new Response('not found', { status: 404 }); }
  } },
});
const call = async (env, u) => {
  const res = await worker.fetch(new Request('https://railisland.tw' + u), env, { waitUntil() {} });
  return { status: res.status, body: await res.json() };
};
const quiet = async fn => {
  const orig = console.error; const lines = [];
  console.error = (...a) => { lines.push(a.map(String).join(' ')); };
  try { return { out: await fn(), lines }; } finally { console.error = orig; }
};

const { db, DELAY_DB } = openTestDb();
const env = mkEnv(DELAY_DB);
const counter = (day = taipeiDay()) => { const r = db.prepare('SELECT v FROM kv_blobs WHERE k=?').get(KEY(day)); return r ? Number(r.v) : 0; };
const setCounter = (v, day = taipeiDay()) => db.prepare(
  "INSERT INTO kv_blobs (k, v, updated) VALUES (?, ?, 'x') ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(KEY(day), String(v));
const ARR = { scope: 'Taipei', routeUid: 'TPE10001', subRouteUid: 'TPE10001', direction: 0 };
const ENTRY = { tdxScope: 'City/YilanCounty' };
const REQ = new Request('https://railisland.tw/api/bus-stop-live');

console.log('worker:', path.relative(process.cwd(), workerPath) || workerPath);

await check('（前提）上限是正整數', () => assert(Number.isInteger(CAP) && CAP > 0, String(CAP)));

await check('額度內：轉乘查詢照常回 200，而且每打一次 TDX 計數加一', async () => {
  const before = upstream;
  const r = await call(env, '/api/bus-transfer?station=' + encodeURIComponent('TRA:1000'));
  assert.equal(r.status, 200);
  assert.equal(r.body.live && r.body.live.state, 'live');
  assert(upstream - before > 0, '這一發沒打到上游，量不到東西');
  assert.equal(counter(), upstream - before);
});

await check('429 之後的重打也各算一次', async () => {
  setCounter(0); next429 = 1;
  const before = upstream;
  const res = await _busTransfer.fetchBusDynamic(env, 'RealTimeNearStop', ARR, 'fixture-token', undefined).catch(e => e);
  // fetchBusDynamic 自己不重打：429 那一發算一次
  assert(res instanceof Error, '429 應該照既有路徑丟錯');
  assert.equal(upstream - before, 1);
  assert.equal(counter(), 1);
  setCounter(0); next429 = 1;
  const b2 = upstream;
  const st = station('TRA:1010').scopes[0];
  await _busTransfer.fetchBusN1(env, st, 'fixture-token', undefined);
  assert.equal(upstream - b2, 2, 'N1 遇 429 應該重打一次');
  assert.equal(counter(), 2);
});

await check('額度用完：沒在快取裡的查詢一發都不打 TDX，照「上游拿不到」的既有路徑回應（不是 500）', async () => {
  setCounter(CAP);
  const before = upstream;
  const { out: r, lines } = await quiet(() => call(env, '/api/bus-transfer?station=' + encodeURIComponent('TRA:1010')));
  assert.equal(upstream - before, 0, `還是打了 ${upstream - before} 發`);
  assert(r.status === 502 || (r.status === 200 && r.body.live && r.body.live.state !== 'live'), `status=${r.status} state=${r.body.live && r.body.live.state}`);
  assert.equal(counter(), CAP, '被擋的那一發不該記進計數');
  assert(lines.some(l => l.includes('bus tdx')), '用完時要留一行 error');
});

await check('額度用完：已經在快取裡的照回', async () => {
  const before = upstream;
  const r = await call(env, '/api/bus-transfer?station=' + encodeURIComponent('TRA:1000'));
  assert.equal(r.status, 200);
  assert.equal(upstream - before, 0);
  assert(Array.isArray(r.body.arrivals) && r.body.arrivals.length > 0, '快取裡的到站列不見了');
});

await check('額度用完：車輛位置、路線站序、站牌到站三條路也都不打 TDX', async () => {
  const before = upstream;
  const errs = await quiet(async () => [
    await _busTransfer.fetchBusDynamic(env, 'RealTimeByFrequency', ARR, 'fixture-token', undefined).catch(e => e),
    await _busTransfer.fetchBusRouteStops(env, ARR, 'fixture-token', undefined).catch(e => e),
    await _busStop.tdxStopSnapshot(REQ, env, ENTRY, ['ILA299137']).catch(e => e),
  ]);
  assert.equal(upstream - before, 0, `還是打了 ${upstream - before} 發`);
  for (const e of errs.out) assert(e instanceof Error, '應該丟錯讓呼叫端走既有的失敗路徑');
});

await check('剛好剩一次：收，計數到頂；下一發不打', async () => {
  setCounter(CAP - 1);
  const before = upstream;
  const snap = await _busStop.tdxStopSnapshot(REQ, env, ENTRY, ['ILA299138']);
  assert.equal(snap.cacheState, 'miss');
  assert.equal(upstream - before, 1);
  assert.equal(counter(), CAP);
  const e = await quiet(() => _busStop.tdxStopSnapshot(REQ, env, ENTRY, ['ILA299139']).catch(x => x));
  assert(e.out instanceof Error);
  assert.equal(upstream - before, 1);
});

await check('額度是一天一份：昨天那一列滿了不影響今天', async () => {
  db.prepare('DELETE FROM kv_blobs WHERE k=?').run(KEY(taipeiDay()));
  setCounter(CAP, taipeiDay(Date.now() - 86400e3));
  const before = upstream;
  await _busStop.tdxStopSnapshot(REQ, env, ENTRY, ['ILA299140']);
  assert.equal(upstream - before, 1);
  assert.equal(counter(), 1);
});

await check('沒有 D1：照打（既有的驗收與本機開發不受影響）', async () => {
  const before = upstream;
  await _busStop.tdxStopSnapshot(REQ, mkEnv(null), ENTRY, ['ILA299141']);
  assert.equal(upstream - before, 1);
});

await check('計數讀寫失敗：照打，並留一行 error', async () => {
  const broken = { prepare: sql => { if (/INSERT INTO kv_blobs \(k, v, updated\) VALUES \(\?1/.test(sql)) throw new Error('kv down'); return DELAY_DB.prepare(sql); },
    batch: st => DELAY_DB.batch(st) };
  const before = upstream;
  const { lines } = await quiet(() => _busStop.tdxStopSnapshot(REQ, mkEnv(broken), ENTRY, ['ILA299142']));
  assert.equal(upstream - before, 1);
  assert(lines.some(l => l.includes('day-budget')), JSON.stringify(lines.slice(0, 2)));
});

globalThis.fetch = realFetch;
console.log(`\n${total - failures}/${total} 通過`);
process.exit(failures ? 1 : 0);
