// node scripts/verify_tra_live_recent.mjs。只跑 Worker 本體與記憶體替身，沒有外部網路或資料庫。
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';

const url = 'https://example.invalid/api/tra-live', trail = url + '__recent_v2';
const clock = Date.parse('2026-12-19T08:15:30+08:00');
const stamp = t => new Date(t + 8 * 3600e3).toISOString().slice(0, -1) + '+08:00';
const rows = delay => [
  { TrainNo: '6629', StationID: '1210', TrainStationStatus: 1, DelayTime: delay },
  { TrainNo: '2007', StationID: '1210', TrainStationStatus: 0, DelayTime: -1 },
  { TrainNo: '2007', StationID: '1210', TrainStationStatus: 2, DelayTime: 3 },
  { TrainNo: '0999', StationID: '0990', TrainStationStatus: 2 },
];
let now = clock, count, cache, api, jobs, failure, upstream, pendingPut, instance = 0;
Date.now = () => now;
const query = { bind() { return this; }, async first() { return null; }, async run() {} };
const env = {
  DELAY_DB: { prepare() { count.sql++; return query; }, async batch() { count.batches++; } },
  USAGE: { writeDataPoint() { count.stats++; } },
};
globalThis.fetch = async input => {
  if (String(input).includes('openid-connect/token')) {
    count.token++;
    return Response.json({ access_token: 'mock', expires_in: 86400 });
  }
  assert.ok(String(input).includes('TrainLiveBoard'));
  count.tdx++;
  if (upstream === 'bad') return new Response('down', { status: 503 });
  return Response.json(upstream || { UpdateTime: stamp(now - 30e3), TrainLiveBoards: rows(count.tdx) });
};
globalThis.caches = { default: {
  async match(key) {
    if (key.url === trail) {
      count.gets++;
      if (failure === 'read') throw Error('no cache');
      if (failure === 'hang') return new Promise(() => {});
    }
    const entry = cache.get(key.url);
    if (entry && entry.expire > now) return new Response(entry.text, { headers: entry.headers });
  },
  async put(key, res) {
    if (key.url === trail) {
      count.puts++;
      if (pendingPut) await pendingPut;
      if (failure === 'put') throw Error('no cache');
    }
    const ttl = Number(/s-maxage=(\d+)/.exec(res.headers.get('cache-control'))?.[1]);
    cache.set(key.url, { text: await res.text(), headers: res.headers, expire: now + ttl * 1000 });
  },
} };
async function reset(keepEdge = false) {
  if (!keepEdge) { now = clock; cache = new Map(); }
  count = { tdx: 0, token: 0, sql: 0, batches: 0, puts: 0, gets: 0, stats: 0 };
  jobs = []; failure = null; upstream = null; pendingPut = null;
  api = (await import('../worker.js?recent-test=' + (++instance)))._la;
}
async function call(q = '?recent=1', base = url) {
  const r = await api.traLive(new Request(base + q), env, { waitUntil(p) { jobs.push(p); } });
  assert.equal(r.status, 200);
  return r.json();
}
async function flush() { await Promise.all(jobs); jobs = []; }

// 讓普通輪詢、推播或首開交替成為第一個請求，再從同一顆主快取開頁。
await reset();
for (let i = 0; i < 10; i++) {
  now = clock + i * 60e3;
  const query = ['?recent=1', '', '?_src=cron'][i % 3];
  const first = await call(query);
  await flush();
  assert.equal(first.at, stamp(now - 30e3));
  assert.equal(first.srv, now);
  const { sql, gets } = count;
  for (const q of ['', '?cam=idle&z=9', '?_src=cron&recent=1']) assert.equal((await call(q)).recent, undefined);
  assert.equal(count.gets, gets);
  const { recent, receivedMs, ...active } = await call();
  assert.equal(receivedMs, now);
  assert.equal(count.sql, sql);
  assert.deepEqual(Object.keys(active).sort(), ['at', 'srv', 'trains']);
  assert.deepEqual(active, JSON.parse(cache.get(url).text));
  assert.deepEqual(Object.keys(JSON.parse(cache.get(url + '__lastgood').text)).sort(), ['at', 'trains']);
  if (query === '?recent=1') assert.deepEqual(first.recent, recent);
  else {
    assert.equal(first.recent, undefined);
    assert.equal(first.receivedMs, undefined);
  }
  assert.equal(recent.length, i < 5 ? 0 : i);
  const short = await call('?recent=1&brief=1');
  assert.deepEqual(short.trains,active.trains);
  assert.equal(short.recent.length,i);
  assert.equal(short.brief,i > 0 && i < 5 ? true : undefined);
  assert.equal((await call('?brief=1')).recent,undefined);
  assert.equal((await call('?_src=cron&brief=1&recent=1')).recent,undefined);
  if (i >= 5) assert.deepEqual(short.recent,recent);
  if (i > 0) assert.equal(short.recent.at(-1).receivedMs,now-60000);
  for (const [k, f] of recent.entries()) {
    const received = now - 60e3 * (recent.length - k);
    assert.equal(f.at, stamp(received - 30e3));
    assert.equal(f.receivedMs, received);
    assert.deepEqual(f.trains.map(t => t.status), [1, 0, 2, 2]);
    assert.deepEqual(f.trains.map(t => t.delay), [i - recent.length + k + 1, -1, 3, null]);
    assert.equal(f.srv, undefined);
  }
}
assert.equal(count.tdx, 10);
assert.equal(count.token, 1);
assert.equal(count.batches, 9);
assert.equal(count.sql, 11); // 權杖讀寫各一次，首輪播種後九輪逐站變更。
assert.equal(count.stats, 57);
assert.equal(count.puts, 10);
console.log('PASS 80 次請求只刷新 10 次，首開共用原快取，不加查 D1 或影響推播。');

await reset(true);
assert.equal((await call()).recent.length, 9);
assert.equal(count.tdx, 0);
assert.equal(count.sql, 0);
now += 1;
assert.equal((await call()).recent.length, 9);
cache.delete(trail);
const empty = await call();
assert.deepEqual(empty.recent, []);
assert.equal(empty.receivedMs, undefined);
console.log('PASS 換 isolate 可讀同站點快取，無歷史只用當下。');

await reset();
for (let i = 0; i <= 5; i++) {
  now = clock + i * 61e3;
  await call('');
  await flush();
}
now += 40e3;
const hit = await call();
assert.equal(count.tdx, 6);
assert.equal(hit.srv, now - 40e3);
assert.equal(hit.receivedMs, clock + 305e3);
assert.deepEqual(hit.recent.map(f => f.receivedMs), [0, 1, 2, 3, 4].map(i => clock + i * 61e3));
// 模擬邊緣仍回舊回應。最新來源太舊時，不可因首見時刻相符就回推。
now = Date.parse(hit.at) + 151e3;
cache.get(url).expire = now + 10e3;
const stale = await call();
assert.equal(stale.at, hit.at);
assert.deepEqual(stale.recent, []);
assert.equal(stale.receivedMs, undefined);
console.log('PASS 5 輪各 61 秒再等 40 秒命中快取，仍可取用完整 5 輪，最新來源過期即停用。');

await reset();
for (let i = 0; i <= 64; i++) {
  now = clock + i * 60e3;
  await call('');
  await flush();
}
const full = await call();
assert.deepEqual(full.recent.map(f => f.receivedMs), Array.from({ length: 60 }, (_, i) => clock + (i + 4) * 60e3));
const stored = JSON.parse(cache.get(trail).text);
assert.equal(stored.length, 61);
assert.deepEqual(stored[0].trains[0], ['6629', 5, '1210', 1]);
assert.deepEqual(full.recent[0].trains[0], { no: '6629', delay: 5, sta: '1210', status: 1 });
assert.equal(count.puts, 65);
assert.equal(count.tdx, 65);
now += 120e3;
for (let n = 0; n <= 5; n++) {
  const restart = await call();
  await flush();
  assert.equal(restart.recent.length, n < 5 ? 0 : 5);
  if (n === 5) assert.equal(restart.recent[0].receivedMs, now - 300e3);
  now += 60e3;
}
console.log('PASS 快取壓成陣列、對外保留原物件，只附最近連續 5–60 輪，斷鏈後未滿五輪只用當下。');

// 舊版邊緣快取仍在、來源列沒有狀態，均不能把缺欄補成「進站中」。
await reset();
cache.set(url + '__recent_v1', { text: JSON.stringify(stored), expire: now + 360e3 });
for (let i = 0; i <= 5; i++) {
  now = clock + i * 60e3;
  upstream = { UpdateTime: stamp(now - 30e3), TrainLiveBoards: [
    { TrainNo: '1001', DelayTime: 2, StationID: '0900' },
    { TrainNo: '1002', DelayTime: 0, StationID: '0930', TrainStationStatus: 0 },
  ] };
  const result = await call();
  await flush();
  if (i < 5) assert.deepEqual(result.recent, []);
  else {
    assert.equal(result.recent.length, 5);
    for (const f of result.recent) assert.deepEqual(f.trains, result.trains);
  }
}
console.log('PASS 舊版鍵不混用，缺少狀態與狀態零保留原有差別。');

for (const bad of ['read', 'put', 'hang']) {
  await reset(); await call(); await flush(); now += 60e3;
  failure = bad;
  const result = await call();
  assert.deepEqual(result.recent, []);
  assert.equal(result.at, stamp(now - 30e3));
}
console.log('PASS 歷史快取讀寫失敗或無回應，仍取得當下資料。');

// 普通輪詢或推播先拿到當下值，歷史快取尚未寫完時，涵蓋搭同一發和命中主快取的讀者。
async function slowHistory() {
  await reset();
  for (let i = 0; i < 5; i++) { await call(''); await flush(); now += 60e3; }
  const previous = cache.get(url);
  let release;
  pendingPut = new Promise(resolve => { release = resolve; });
  const cron = call('?_src=cron');
  const rider = call();
  const live = await cron;
  assert.equal(live.recent, undefined);
  assert.equal(count.tdx, 6);
  assert.equal(count.puts, 6);
  return { live, rider, release, previous };
}
{
  const { live, rider, release } = await slowHistory();
  const hit = call();
  await new Promise(resolve => setTimeout(resolve, 0));
  const { sql, gets } = count;
  release(); await flush();
  const [a, b] = await Promise.all([rider, hit]);
  assert.equal(a.recent.length, 5);
  assert.equal(a.receivedMs, now);
  assert.equal(a.at, live.at);
  assert.deepEqual(a.trains, live.trains);
  assert.deepEqual(a, b);
  assert.equal(gets, 6);
  assert.equal(count.gets, gets);
  assert.deepEqual(await call(), a);
  assert.equal(count.gets, gets + 1);
  assert.equal(count.tdx, 6);
  assert.equal(count.sql, sql);
}
console.log('PASS 背景寫入尚未完成，首開搭便車與命中主快取都接續同一輪，寫完後釋放。');

{
  const { live, rider, release, previous } = await slowHistory();
  const other = 'https://other.invalid/api/tra-live';
  const current = cache.get(url);
  cache.set(other, current);
  assert.deepEqual((await call('?recent=1', other)).recent, []);
  cache.set(url, { ...current, text: previous.text });
  const prior = await call();
  assert.equal(prior.receivedMs, now - 60e3);
  assert.deepEqual(prior.recent, []);
  const changed = structuredClone(live);
  changed.trains[0].delay++;
  cache.set(url, { ...current, text: JSON.stringify(changed) });
  const mismatch = call();
  await new Promise(resolve => setTimeout(resolve, 0));
  release(); await flush();
  assert.equal((await rider).recent.length, 5);
  const bad = await mismatch;
  assert.equal(bad.receivedMs, undefined);
  assert.deepEqual(bad.recent, []);
  assert.deepEqual(bad.trains, changed.trains);
}
console.log('PASS 不同快取來源與時間分開處理，同時間內容不符也不混用。');

{
  const { live, rider, release } = await slowHistory();
  failure = 'put';
  release(); await flush();
  const lost = await rider;
  assert.deepEqual(lost.recent, []);
  assert.deepEqual(lost.trains, live.trains);
  assert.equal(lost.receivedMs, undefined);
  assert.deepEqual((await call()).recent, []);
}
{
  const { live, rider, release } = await slowHistory();
  const schedule = globalThis.setTimeout, timers = [];
  globalThis.setTimeout = (fn, ms, ...rest) => {
    timers.push(ms);
    return schedule(fn, ms, ...rest);
  };
  let lost;
  try { lost = await call(); }
  finally { globalThis.setTimeout = schedule; }
  assert.deepEqual(timers, [180]);
  assert.deepEqual(lost.recent, []);
  assert.deepEqual(lost.trains, live.trains);
  assert.deepEqual((await rider).recent, []);
  now += 200;
  const { gets } = count;
  assert.deepEqual((await call()).recent, []);
  assert.equal(count.gets, gets + 1);
  now += 121e3;
  cache.get(url).expire = now + 1000;
  release(); await flush();
  const stale = await call();
  assert.deepEqual(stale.recent, []);
  assert.equal(stale.receivedMs, undefined);
  assert.equal(count.tdx, 6);
}
console.log('PASS 寫入失敗或逾時只回當下，歷史只等一次 180 毫秒，過期工作和來源不可重用。');

await reset(); await call(); await flush(); now += 60e3;
const shared = await Promise.all([call(), call(), call('?_src=cron'), call('')]);
await flush();
assert.equal(count.tdx, 2);
assert.deepEqual(shared[0].recent, []);
assert.equal(shared[0].at, shared[1].at);
const before = cache.get(trail).text;
now += 60e3; upstream = 'bad';
const fallback = await call(); await flush();
assert.equal(fallback.recent, undefined);
assert.equal(fallback.at, shared[0].at);
await reset(true); upstream = 'bad';
const cold = await call();
assert.equal(cold.at, shared[0].at);
assert.equal(cold.recent, undefined);
assert.equal(cache.get(trail).text, before);
console.log('PASS 併發只刷新一次，記憶體與最後成功值退路均不附或寫入歷史。');

await reset(); await call(); await flush(); now += 60e3;
const latest = await call(); await flush();
const saved = cache.get(trail).text;
now += 60e3; upstream = { UpdateTime: latest.at, TrainLiveBoards: rows(2) };
const repeated = await call();
assert.deepEqual(repeated.recent, latest.recent);
assert.equal(repeated.receivedMs, latest.receivedMs);
assert.equal(repeated.srv, now);
assert.equal(cache.get(trail).text, saved);
for (const data of [
  { UpdateTime: latest.at, TrainLiveBoards: rows(99) },
  { UpdateTime: stamp(clock - 30e3), TrainLiveBoards: rows(1) },
  { TrainLiveBoards: rows(2) }, { UpdateTime: 'bad', TrainLiveBoards: rows(2) },
  { UpdateTime: stamp(now - 360e3), TrainLiveBoards: rows(2) },
  { UpdateTime: stamp(now + 900e3), TrainLiveBoards: rows(2) },
  { UpdateTime: stamp(now), TrainLiveBoards: [] }, rows(2),
]) {
  now += 60e3; upstream = data;
  assert.deepEqual((await call()).recent, []);
  await flush();
  assert.equal(cache.get(trail).text, saved);
}
upstream = null; now += 60e3;
assert.deepEqual((await call()).recent, []);
console.log('PASS 重送不更新首見時刻，同時刻異值、過期、缺時刻、未來、空列皆不補歷史。');

await reset(); await call(); await flush();
now += 120e3;
upstream = { UpdateTime: stamp(clock - 30e3), TrainLiveBoards: rows(1) };
assert.deepEqual((await call()).recent, []);
now += 60e3; upstream = null;
assert.deepEqual((await call()).recent, []);
await reset(); await call(); await flush();
now += 60e3;
upstream = { UpdateTime: stamp(clock - 45e3), TrainLiveBoards: rows(3) };
assert.deepEqual((await call()).recent, []);
now += 60e3; upstream = null;
const resumed = await call();
assert.deepEqual(resumed.recent, []);
await reset(); now = Date.parse('2026-12-19T23:59:40+08:00');
await call(); await flush(); now += 60e3;
assert.deepEqual((await call()).recent, []);
await flush(); now += 60e3;
assert.deepEqual((await call()).recent, []);
console.log('PASS 來源倒序、長空窗和台北日界均切斷，重新累積。');

// 可選。只對指定的開頁分鐘向同站點快取要求 recent，其餘沿用原始輸入。
// 輸出交給 TRA_HOURLY_START=1 的瀏覽器回放，兩次測試都須保留原始資料。
if (process.env.TRA_DAY_REPLAY) {
  const minute=Number(process.env.TRA_START_MINUTE || 0);
  assert.ok(Number.isInteger(minute) && minute>=0 && minute<=57);
  const day=readFileSync(process.env.TRA_DAY_REPLAY,'utf8').trim().split(/\r?\n/).map(JSON.parse);
  assert.equal(day.length,1440);
  const sizes=[];
  await reset();
  for (const [i,row] of day.entries()) {
    now=row.t*1000;
    assert.equal(now,day[0].t*1000+i*60000);
    const {at,trains}=row.body;
    upstream={UpdateTime:at,TrainLiveBoards:trains.map(t=>({
      TrainNo:t.no,StationID:t.sta,TrainStationStatus:t.status,DelayTime:t.delay
    }))};
    const poll=await call('?_src=cron');
    await flush();
    assert.equal(poll.at,at);
    assert.deepEqual(poll.trains,trains);
    if (i%60!==minute) continue;
    const {tdx,sql}=count;
    row.body=await call(process.env.TRA_RECENT_BRIEF==='1'?'?recent=1&brief=1':'?recent=1');
    assert.equal(count.tdx,tdx); assert.equal(count.sql,sql);
    assert.equal(row.body.at,at);
    assert.deepEqual(row.body.trains,trains);
    sizes.push(row.body.recent?.length || 0);
  }
  assert.equal(count.tdx,1440);
  console.log('每日 24 次可用歷史筆數',sizes.join(','));
  writeFileSync(process.env.TRA_RECENT_OUTPUT,day.map(r=>JSON.stringify(r)).join('\n')+'\n',{flag:'wx'});
}
