// 開列車的今日任務：先排好每天的題目，寫進 drive/data/daily.json。遊戲與排名的伺服器讀同一份。
// 用法：node scripts/build_drive_daily.mjs           補題：檔裡還合用的題目不動，沒排的、停站不對的那幾天重抽（要整份重排就先把檔刪掉）
//       node scripts/build_drive_daily.mjs --check   只驗現有的檔：站名對得上站序、車能開那條線、停幾站與秒數跟現在算的一樣。有問題離開碼 1
// 每題停 2～4 站、4～9 分鐘（自強號這類不是每站都停的車，一站也算），起訖與中途停的站都照那款車平常的停法，並讓照畫面指示按的玩家（check_drive_trips.mjs 的 ride）開過一遍：
// 開得完、目標都達成、82 分以上、每一站煞車早晚 1 秒內，不合格就換一題。
import fs from 'node:fs';
import { ride } from './check_drive_trips.mjs';
import { byId, lineStatus, VEHICLES } from '../drive/data/vehicles.js';
import { daily, draw } from '../drive/core/daily.js';
import { loadLines } from '../drive/core/lines.js';
import { buildRun } from '../drive/core/services.js';
import { loadHalts, usualHalts } from '../drive/core/halts.js';

const FILE = new URL('../drive/data/daily.json', import.meta.url), FIRST = '2026-12-25', LAST = '2028-12-31';
const APART = 30, LINES = 13;                             // 前面幾題開過的路、出過的線不再出，反方向也算；同一個系統不連兩天
const lines = await loadLines(), halts = await loadHalts(), dirs = new Map(lines.flatMap((l) => l.dirs.map((d) => [d.id, { ...d, line: l }])));
const task = (date, q) => daily(date, { book: { days: { [date]: q } } });
const fits = (q) => q.n >= (q.via ? 1 : 2) && q.n <= 4 && q.sec >= 240 && q.sec <= 540;
const lineOf = (q) => dirs.get(q.dir).line;
// 停的站跟這款車平常的停法一樣嗎。林鐵不管：本線真的有每站都停的班次
const usual = (q) => {
  const st = dirs.get(q.dir).stations, names = byId(q.car).system === 'tra' && usualHalts(halts, byId(q.car), q.dir, st);
  return !names || [q.from, q.to].every(([, name]) => names.includes(name)) && !!q.via && st.slice(q.from[0] + 1, q.to[0]).every((s) => names.includes(s.name) === q.via.includes(s.name));
};
// 經過的每一段站間；兩條線共用的路段算同一段
const parts = (q) => dirs.get(q.dir).stations.slice(q.from[0], q.to[0] + 1).map((s, i, st) => [s.name, st[i + 1]?.name].sort().join('－')).slice(0, -1);
async function timed(date, q) {
  const { legs, dep, arr } = await buildRun(task(date, q).config);
  return { ...q, n: legs.filter((l) => l.stops).length, sec: arr - dep };
}

if (process.argv.includes('--check')) {
  const { days } = JSON.parse(fs.readFileSync(FILE)), all = Object.entries(days);
  let red = 0;
  for (const [date, q] of all) {
    const st = dirs.get(q.dir)?.stations, car = byId(q.car), bad = [];
    if (!st) bad.push(`沒有 ${q.dir} 這個方向`);
    else for (const [i, name] of [q.from, q.to]) if (st[i]?.name !== name) bad.push(`第 ${i} 站是 ${st[i]?.name ?? '空的'}，不是 ${name}`);
    if (!car) bad.push(`沒有 ${q.car} 這款車`);
    else if (!lineStatus(car, q.dir)) bad.push(`${q.car} 不能開 ${q.dir}`);
    if (!bad.length) {
      const now = await timed(date, q);
      if (now.n !== q.n || now.sec !== q.sec) bad.push(`停 ${q.n} 站 ${q.sec} 秒，現在算出來是 ${now.n} 站 ${now.sec} 秒`);
      else if (!fits(q)) bad.push(`停 ${q.n} 站 ${q.sec} 秒，太短或太長`);
    }
    if (bad.length) { red++; console.log(`✗ ${date} ${bad.join('；')}`); }
  }
  console.log(`${all.length} 題，${red} 題有問題，排到 ${all.at(-1)[0]}`);
  process.exitCode = red ? 1 : 0;
} else {
  const old = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE)).days : {}, dates = [];
  for (let at = Date.parse(FIRST); at <= Date.parse(LAST); at += 864e5) dates.push(new Date(at).toISOString().slice(0, 10));
  const book = dates.map((date) => old[date] && usual(old[date]) ? old[date] : null);
  let most = 0, fresh = 0;
  for (const [i, date] of dates.entries()) {
    if (book[i]) continue;
    const around = (n) => book.slice(Math.max(0, i - n), i + n + 1).filter(Boolean), used = new Set(around(APART).flatMap(parts)), near = around(LINES).map(lineOf);
    const beside = [book[i - 1], book[i + 1]].filter(Boolean).map((q) => lineOf(q).system);
    for (let k = 0; ; k++) {
      if (k > 2000) throw new Error(`${date} 抽不到合格的題目`);
      const pick = draw(k ? `${date}#${k}` : date, { lines, vehicles: VEHICLES, status: lineStatus, halts });
      // 高鐵一站就太久；機捷直達車停哪幾站照當天班表，題目會跟著變
      if (byId(pick.car).kind === 'hsr' || pick.car === 'airportexpress') continue;
      if (near.includes(lineOf(pick)) || beside.includes(lineOf(pick).system) || parts(pick).some((x) => used.has(x))) continue;
      const q = await timed(date, pick);
      if (!fits(q) || !usual(q) || (await ride(q.dir, byId(q.car), { mission: task(date, q), assist: 'easy' })).bad.length) continue;
      book[i] = q;
      fresh++;
      most = Math.max(most, k);
      break;
    }
  }
  fs.writeFileSync(FILE, `{"days":{\n${book.map((q, i) => `"${dates[i]}":${JSON.stringify(q)}`).join(',\n')}\n}}\n`);
  console.log(`${book.length} 題，重抽 ${fresh} 題，一天最多換了 ${most} 次`);
}
