// node scripts/verify_tra_live_observations.mjs，完全離線。
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { collect, departureReports, normalizeFrame, readFrames } from './tra_live_observations.mjs';

const cache = fileURLToPath(new URL('../.cache/', import.meta.url));
mkdirSync(cache, { recursive: true });
const tmp = mkdtempSync(join(cache, 'verify-tra-live-'));
try {
  const epoch = Date.parse('2026-12-10T23:59:30+08:00');
  const iso = sec => new Date(epoch + 1000 * sec).toISOString();
  const row = (no, sta, status = 2, delay = 3) => ({ no, sta, status, delay, actor: 'DROP_ME' });
  const frame = (s, trains, r = s + 15) => ({
    at: iso(s), srv: epoch + 1000 * (s + 10), receivedAt: iso(r), trains, payload: 'DROP_ME'
  });
  const reports = items => Array.fromAsync(departureReports(items.map(x => normalizeFrame(x))));
  // 同向及反向換站、同站在站變離站、同號兩筆不同站、未知狀態，還有完全重複的一列。
  const a = [row(11,'100'), row(12,'200'), row(13,'100',1), row(14,'100',null), row(15,'100')];
  const b = [row(11,'200'), row(12,'100'), row(13,'100','2'), row(14,'200'), row(15,'200'), row(15,'300')];
  const frames = [frame(0,a), frame(0,a), frame(0,[...a].reverse(),40),
    frame(60,[...b,b[0]]), frame(120,b.map(r => ({ ...r, delay: 7 })))];
  const { path, count, repeats } = await collect(frames, tmp);
  assert.deepEqual([count, repeats], [4, 1]);
  const raw = readFileSync(path, 'utf8');
  assert(!raw.includes('DROP_ME'));
  assert.equal(raw.match(/"trains"/g).length, 3);
  const expanded = await Array.fromAsync(readFrames([path]));
  assert.deepEqual(expanded[1].trains, expanded[0].trains);
  assert.equal(expanded[1].receivedAt, iso(40));
  assert.equal(expanded[2].trains.length, b.length);
  assert.equal(expanded[3].trains[0].delay, 7);
  const obs = await Array.fromAsync(departureReports(readFrames([path])));
  assert.deepEqual(obs.map(x => [x.no,x.sta,x.kind]), [
    ['11','200','stationChanged'], ['12','100','stationChanged'], ['13','100','stoppedToDeparted']
  ]);
  assert(obs.every(x => x.previousAt === iso(0) && x.at === iso(60) && x.receivedAt === iso(75)));
  // 不能拿換誤點、漏一輪、舊資料、接收相隔過久、來源倒退、同時間衝突當成剛離站。
  for (const items of [
    [frame(0,a)], [frame(0,a), frame(60,[]) ,frame(120,b)],
    [frame(0,a), frame(60,b,400)], [frame(0,a), frame(60,b,59)],
    [frame(0,a), frame(121,b)], [frame(0,a), frame(60,b,150)],
    [frame(0,a), frame(-10,b,30), frame(60,b)],
    [frame(0,a), frame(0,b,30), frame(60,b)]
  ]) assert.deepEqual(await reports(items), []);
  assert.throws(() => normalizeFrame({ at: iso(0), trains: [] }), /接收/);
  assert.throws(() => normalizeFrame(frame(0,[row('3','400',false)])), /狀態/);
  assert.throws(() => normalizeFrame(frame(0,[row('3','400',2,null)])), /誤點/);
  await assert.rejects(collect(frames,tmp), /EEXIST/);
  assert.equal(raw, readFileSync(path,'utf8'));
  const broken = join(tmp,'bad.jsonl');
  writeFileSync(broken, JSON.stringify({ at: iso(60), receivedAt: iso(70), repeat: true }));
  await assert.rejects(Array.fromAsync(readFrames([broken])), /前一輪/);
  writeFileSync(broken, [frame(20,a), frame(0,b)].map(x => JSON.stringify(x)).join('\n'));
  await assert.rejects(Array.fromAsync(readFrames([broken])), /倒退/);
  const fixture = fileURLToPath(new URL('./fixtures/tra_live_fixture.json', import.meta.url));
  if (existsSync(fixture)) {
    const old = JSON.parse(readFileSync(fixture, 'utf8'));
    const [f] = await Array.fromAsync(readFrames([fixture]));
    assert.equal(f.receivedAt, new Date(old._capturedAt).toISOString());
    assert(f.trains.length > 0);
    assert.deepEqual(await reports([f]), []);
  }
  console.log('台鐵快照去重、反向站序、跨午夜、漏列、時效、重播與欄位過濾檢查通過。');
} finally { rmSync(tmp, { force: true, recursive: true }); }
