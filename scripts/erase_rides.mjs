#!/usr/bin/env node
/**
 * 收到刪除申請後，刪掉一個人的指定錄程（或全部錄程），帳號、點數與兌換過的東西都留著。
 * 本人在 App 護照的「搭乘紀錄」也能自己刪（/api/bounty-erase），這支給寄信來的人用；刪的範圍兩邊共用 bounty_erase_core.mjs。
 * 整個帳號要刪，請本人在 App 或網站刪（worker.js 的 bountyPurgeUid），不用這支。
 *
 * 申請檔（放 output/ 底下，不進版控；畫面與指令列都不出現識別碼）：
 *   {"actor":"<帳號識別碼>", "trips":[["2026-12-20","123"],["2026-12-21","0145","thsr_sched"]]}     全部就寫 "trips":"all"
 *   第三格是系統，只有同一天、同車次、兩個系統都搭過才需要寫。
 *
 *   node scripts/erase_rides.mjs list  --request <申請檔>          列出這個人的每一趟，寫到 <申請檔>.rides.txt，用來對信裡說的是哪一趟
 *   node scripts/erase_rides.mjs erase --request <申請檔>          空跑：只讀，印會刪幾列
 *   node scripts/erase_rides.mjs erase --request <申請檔> --go     正式刪。刪完讀回確認歸零，再把申請檔裡的識別碼與車次清掉
 *   node scripts/erase_rides.mjs local --request <申請檔> --dir <資料夾> [--dir …]   找本機副本裡有沒有這個人（只列檔名）。要在 --go 之前跑
 *
 * 不會刪的：公開的站間曲線與每段累計人數（都沒有身分）、刪之前抽出來給校正用的里程與速度（沒有身分與日期）、資料庫自動備份（30 天後自己消失）、本人手機裡的紀錄（本人在 App 裡刪）。
 * 每一步都可以重跑：中斷了就原指令再跑一次。
 */
import { readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { erasePlan, isJudging, ridesOf, waitingOf } from './bounty_erase_core.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// 帳號＋併進這個帳號的裝置。給的是已經併掉的裝置就換成它的帳號；兩邊都找不到就停手，不猜。
export async function peopleOf(query, actor) {
  if (typeof actor !== 'string' || !/^[\w.-]{16,128}$/.test(actor)) throw new Error('申請檔的 actor 形狀不對');
  const row = (await query('SELECT actor, uid, merged_into FROM bounty_points WHERE actor=?1', [actor]))[0];
  const who = (row && !row.uid && row.merged_into) || actor;
  const devs = await query('SELECT actor FROM bounty_points WHERE merged_into=?1 AND uid IS NULL', [who]);
  const people = [...new Set([who, ...devs.map(r => r.actor)])];
  if (!row && !(await query('SELECT 1 AS x FROM bounty_samples WHERE actor IN (SELECT value FROM json_each(?1)) LIMIT 1', [JSON.stringify(people)])).length) throw new Error('資料庫裡沒有這個人');
  return people;
}
export function pickRides(rides, trips) {
  if (trips === 'all') return rides;
  if (!Array.isArray(trips) || !trips.length) throw new Error('申請檔的 trips 要是清單或 "all"');
  return trips.map(([date, train, sys], i) => {
    const hit = rides.filter(r => r.date === date && r.train === String(train) && (sys == null || r.sys === sys));
    if (hit.length !== 1) throw new Error(`申請檔第 ${i + 1} 趟${hit.length ? '有兩個系統，第三格要寫是哪一個' : '在這個人底下找不到'}`);
    return hit[0];
  });
}
const UPLOAD_DAYS = 7;   // 同 worker.js 的 BOUNTY_TRIP_DATE_BACK_DAYS
export async function eraseRides({ query, people, rides, go, all = false, now = Date.now() }) {
  const since = new Date(now + (8 - 24 * UPLOAD_DAYS) * 3600e3).toISOString().slice(0, 10), { steps, counts } = await erasePlan({ people, rides, all, now, since });
  const hold = await waitingOf(query, people, since), late = rides.filter(r => hold.has(`${r.date}|${r.train}|${r.sys}`)).length;
  if (late) throw new Error(`有 ${late} 趟還沒判定完，隔天早上再刪`);
  const count = async () => { const c = {}; for (const [k, [from, p]] of Object.entries(counts)) c[k] = Number((await query(`SELECT COUNT(*) AS n FROM ${from}`, p))[0].n); return c; };
  const points = async () => JSON.stringify(await query('SELECT unit, SUM(delta) AS n FROM chip_ledger WHERE actor IN (SELECT value FROM json_each(?1)) GROUP BY unit ORDER BY unit', [JSON.stringify(people)]));
  const before = await count();
  if (!go || !rides.length) return { before };
  const had = await points();
  for (const s of steps) await query(s.sql, s.params);
  const after = await count(), ok = Object.values(after).every(n => n === 0) && had === await points();
  return { before, after, ok };
}
async function d1Client() {
  const auth = spawnSync(process.execPath, [join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'auth', 'token', '--json'], { cwd: ROOT, encoding: 'utf8' });
  if (auth.status !== 0) throw new Error('wrangler 沒登入');
  const headers = { authorization: 'Bearer ' + JSON.parse(auth.stdout).token, 'content-type': 'application/json' };
  const db = /"binding": "DELAY_DB"[^}]*"database_id": "([^"]+)"/.exec(readFileSync(join(ROOT, 'wrangler.jsonc'), 'utf8'))[1];
  const call = async (p, body) => {
    const j = await (await fetch('https://api.cloudflare.com/client/v4' + p, { headers, ...(body && { method: 'POST', body: JSON.stringify(body) }) })).json();
    if (!j.success) throw new Error('D1 ' + JSON.stringify(j.errors).slice(0, 200));
    return j.result;
  };
  const acc = (await call('/accounts'))[0].id;
  return async (sql, params = []) => (await call(`/accounts/${acc}/d1/database/${db}/query`, { sql, params }))[0].results || [];
}
async function main([cmd, ...rest]) {
  const opt = { dir: [] };
  for (let i = 0; i < rest.length; i++) {
    if (rest[i] === '--go') opt.go = true;
    else if (rest[i] === '--request' && rest[i + 1]) opt.request = rest[++i];
    else if (rest[i] === '--dir' && rest[i + 1]) opt.dir.push(rest[++i]);
    else throw new Error('不認得的參數 ' + rest[i]);
  }
  if (!['list', 'erase', 'local'].includes(cmd) || !opt.request || (opt.go && cmd !== 'erase') || (cmd === 'local') !== opt.dir.length > 0) throw new Error('用法見檔頭');
  const req = JSON.parse(readFileSync(opt.request, 'utf8')), query = await d1Client(), people = await peopleOf(query, req.actor), listFile = opt.request + '.rides.txt';
  if (cmd === 'local') {
    const r = spawnSync('grep', ['-rlaF', '-f', '-', '--exclude-dir=node_modules', '--exclude-dir=.git', ...opt.dir], { input: people.join('\n') + '\n', encoding: 'utf8', maxBuffer: 1 << 28 });
    if (r.status > 1 && !r.stdout) throw new Error('搜尋失敗 ' + r.stderr.slice(0, 200));
    const hit = r.stdout.split('\n').filter(f => f && !f.endsWith(opt.request.split('/').pop()));
    return console.log(hit.length ? `有 ${hit.length} 個檔案含這個人的識別碼，要自己處理：\n${hit.join('\n')}` : '沒有本機檔案含這個人的識別碼');
  }
  const rides = await ridesOf(query, people);
  if (cmd === 'list') {
    writeFileSync(listFile, rides.map(r => [r.date, r.train, r.sys, r.lines, r.batches].join('\t')).join('\n') + '\n', { mode: 0o600 });
    return console.log(`共 ${rides.length} 趟，寫在 ${listFile}`);
  }
  const picked = pickRides(rides, req.trips);
  if (opt.go && await isJudging(query, Date.now())) throw new Error('正在判定錄程，過幾分鐘再跑');
  const r = await eraseRides({ query, people, rides: picked, go: opt.go, all: req.trips === 'all' });
  console.log(`${opt.go ? '正式刪除' : '空跑，什麼都沒刪'}：這個人共 ${rides.length} 趟，要刪 ${picked.length} 趟`, r.before);
  if (!opt.go) return;
  if (!r.ok) throw new Error('刪完讀回沒有歸零或點數有變，申請檔先留著：' + JSON.stringify(r.after));
  writeFileSync(opt.request, JSON.stringify({ done: new Date().toISOString(), trips: picked.length }) + '\n');
  if (existsSync(listFile)) rmSync(listFile);
  console.log('讀回確認：這幾趟都不在了，點數餘額沒變。申請檔裡的識別碼與車次已清掉。');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2)).catch(e => { console.error('停手：' + e.message); process.exit(1); });
