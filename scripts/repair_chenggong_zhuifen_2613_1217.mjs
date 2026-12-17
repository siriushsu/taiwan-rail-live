// 成功—追分 2608×2613 對向同股（2026-12-17）：2613（追分→成功）改走成追線往成功那一股。
//
// 為什麼：派車表把 2608（成功→追分）與 2613（追分→成功）派在成追線同一股（760574749、870476157、773909568…），
//   兩車平日、假日都在 11:40 前後於站間對向相遇，立體地圖上整列車身疊在一起十幾秒。
//   成追線是雙線，路網兩股都有；台鐵靠左行駛，往成功（向東）的是 773909570、870476156、103544880 那一股，
//   2601、2611、2623 三班本來就這樣走。
// 做法：只換 2613 的兩段路徑，換成路網已經打包、上面三班在走的同一組：
//   追分→成功 20904 → 14232（停成功 1199976112），成功→新烏日 4829 → 4847（從 1199976112 接回新烏日 263336024）。
//   不新增路徑、network.json 逐 byte 不變；不改時刻、holds、stopSignature。已經換過就不動（no-op）。
// 用法：在 repo 根目錄 `node scripts/repair_chenggong_zhuifen_2613_1217.mjs`（DRY=1 只印不寫）。
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRouteRuntime } from '../rail-3d/physical/route-runtime.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DISPATCH = path.join(ROOT, 'rail-3d/physical/dispatch.json'), NETWORK = path.join(ROOT, 'rail-3d/physical/network.json');
const KEY = 'tra_sched:2613:38340:45000';
// [段序, 起站, 迄站, 舊路徑, 新路徑]
const EDITS = [[9, '追分', '成功', 20904, 14232], [10, '成功', '新烏日', 4829, 4847]];

const raw = fs.readFileSync(DISPATCH, 'utf8'), dispatch = JSON.parse(raw);
assert.equal(JSON.stringify(dispatch), raw, 'dispatch.json 不是 JSON.stringify 的原樣輸出，改寫會動到格式');
const net = JSON.parse(fs.readFileSync(NETWORK, 'utf8')), geo = createRouteRuntime(net, null);
const plan = dispatch.plans[KEY];
assert.ok(plan, `派車表沒有 ${KEY}`);
const stops = JSON.parse(plan.stopSignature).map(s => s[0]);
assert.equal(plan.pathIds.length, stops.length - 1);

const state = EDITS.map(([i, a, b, from, to]) => {
  assert.equal(stops[i], 'tra_sched:' + a, `第 ${i} 段起站不是${a}`);
  assert.equal(stops[i + 1], 'tra_sched:' + b, `第 ${i} 段迄站不是${b}`);
  assert.ok(net.paths[to], `路網沒有路徑 ${to}`);
  if (plan.pathIds[i] === to) return 'done';
  assert.equal(plan.pathIds[i], from, `第 ${i} 段現在是 ${plan.pathIds[i]}，不是預期的 ${from}`);
  return 'todo';
});
if (state.every(s => s === 'done')) { console.log(`${KEY} 已經是新走法，不動`); process.exit(0); }
assert.ok(state.every(s => s === 'todo'), '只換了一半，先查是誰動過');

const ids = [...plan.pathIds];
for (const [i, , , , to] of EDITS) ids[i] = to;
// 前後段要在同一節點接上、道岔不倒車（與畫車用的 route-runtime.joinable 同一條判準）
const first = EDITS[0][0], last = EDITS.at(-1)[0];
for (let i = Math.max(1, first); i <= Math.min(ids.length - 1, last + 1); i++) {
  assert.ok(geo.joinable(ids[i - 1], ids[i]), `第 ${i - 1}→${i} 段接不上：${ids[i - 1]}→${ids[i]}`);
}
geo.route(ids.slice(Math.max(0, first - 1), last + 2), 'tra_sched', '#000'); // 連續性：股道不連續會丟例外

console.log(`${KEY}：` + EDITS.map(([i, a, b, from, to]) => `${a}→${b} ${from}→${to}`).join('，'));
if (process.env.DRY) process.exit(0);
plan.pathIds = ids;
fs.writeFileSync(DISPATCH, JSON.stringify(dispatch));
