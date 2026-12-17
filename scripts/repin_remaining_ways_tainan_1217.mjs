// 臺南南端兩股分開（2026-12-17）之後，重釘 scripts/fixtures/remaining-routes-0913.json 的 waysSha256。
//
// 為什麼：verify_remaining_station_routes.mjs 第一條斷言釘住整份 net.ways 的雜湊（本批不得橫移或新造來源股道）。
//   separate_tainan_south_links_1217.mjs 把推估銜接段 tainan-ug-link-w 往西推開（端點不動），這條斷言照設計會紅。
//   比照 2026-10-17 臺南地下化那次：先證明只有這一條推估段變了，再重釘。
// 做法：拿 git 的修前 network.json（預設 HEAD，REF=<rev> 可改）逐條比 ways。
//   ・條數、順序、每條 id 都要相同。
//   ・不同的只准是 tainan-ug-link-w，而且只准座標不同：節點序列與其他欄位相同，頭尾座標不動。
//   ・修前 ways 的雜湊必須等於 fixture 現在釘的值，不然就是別人動過，停。
//   通過後把 waysSha256 換成修後的值，refreshed 接一句說明；其他欄位逐 byte 不動。
//   用到這段的 afterPlans 照舊由閘門的動態判準對新線形驗（道岔不倒車、進出站不跳、每秒位移）。
//   已經是修後的值就不動。
// 用法：在 repo 根目錄 node scripts/repin_remaining_ways_tainan_1217.mjs
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = path.join(ROOT, 'scripts/fixtures/remaining-routes-0913.json');
const LINK = 'tainan-ug-link-w';
const sha = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');

const raw = fs.readFileSync(FIXTURE, 'utf8'), proof = JSON.parse(raw);
assert.equal(JSON.stringify(proof), raw, 'fixture 不是 JSON.stringify 的原樣輸出，改寫會動到格式');
const now = JSON.parse(fs.readFileSync(path.join(ROOT, 'rail-3d/physical/network.json'), 'utf8')).ways;
const after = sha(now), pinned = proof.waysSha256;
if (pinned === after) { console.log('waysSha256 已經是修後的值，不動'); process.exit(0); }

const ref = process.env.REF || 'HEAD';
const before = JSON.parse(execFileSync('git', ['-C', ROOT, 'show', `${ref}:rail-3d/physical/network.json`], { encoding: 'utf8', maxBuffer: 1 << 30 })).ways;
assert.equal(sha(before), pinned, `${ref} 的 ways 雜湊不是 fixture 釘的值，先查是誰動過`);
assert.equal(now.length, before.length, 'way 條數不同');
const changed = [];
now.forEach((w, i) => {
  const o = before[i];
  assert.equal(w.id, o.id, `第 ${i} 條 way 的 id 變了`);
  if (JSON.stringify(w) === JSON.stringify(o)) return;
  changed.push(w.id);
  assert.equal(w.id, LINK, `只准 ${LINK} 變，${w.id} 也變了`);
  assert.deepEqual({ ...w, coordinates: null }, { ...o, coordinates: null }, `${LINK} 除了座標還改了別的欄位`);
  assert.equal(w.coordinates.length, o.coordinates.length, `${LINK} 座標點數變了`);
  assert.deepEqual([w.coordinates[0], w.coordinates.at(-1)], [o.coordinates[0], o.coordinates.at(-1)], `${LINK} 頭尾座標動了`);
});
assert.deepEqual(changed, [LINK], `應該剛好 ${LINK} 一條不同，實際：${changed.join('、') || '沒有'}`);

proof.waysSha256 = after;
proof.refreshed += ` 2026-12-17 臺南南端兩股分開（separate_tainan_south_links_1217.mjs）：推估銜接段 ${LINK} 離東側不到 4 m 的地方往西推，`
  + `端點與節點序列不變。waysSha256 ${pinned}→${after}；其餘 ${now.length - 1} 條 way 逐 byte 相同、陣列位置不變。`
  + 'afterPlans、beforePlans、newPaths、changes、sourceStops、protectedTemplates 逐 byte 不動，用到這段的 afterPlans 照舊由動態判準對新線形驗。';
fs.writeFileSync(FIXTURE, JSON.stringify(proof));
console.log(`waysSha256 ${pinned.slice(0, 8)}…→${after.slice(0, 8)}…（只有 ${LINK} 的座標不同）`);
