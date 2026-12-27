#!/usr/bin/env node
// 列車視角的「車外」：每一條線、每一款車坐進去之後都要有車外可看（整條都在地下的線除外）。
// 車款名單寫在 outside.js，漏了哪一款，那款車就安靜地少一顆按鈕，不會有錯誤訊息。
// 用法：node scripts/verify_ride_outside_cars.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), RUN = ROOT + '/ride/tra/runtime/', read = f => fs.readFileSync(f, 'utf8');
const stop = m => { console.error('❌ ' + m); process.exit(1); };
const outside = read(RUN + 'modules/outside/outside.js'), named = outside.match(/CARS = new Set\('([^']+)'/), deep = outside.match(/DEEP = \/(.+?)\/;/);
if (!named || !deep) stop('outside.js 的車款名單找不到，寫法可能改了');
const CARS = new Set(named[1].split(' ')), DEEP = new RegExp(deep[1]);
// 場景包裡「路線 → 代表車款」的表；台鐵依車種另外指定的在 stock.mjs
const lines = new Map();
for (const dir of ['tra', 'all']) for (const f of fs.readdirSync(`${ROOT}/ride/${dir}/packs`).filter(f => f.endsWith('.js'))) {
  for (const m of read(`${ROOT}/ride/${dir}/packs/${f}`).matchAll(/\{"mrt-BR":"[^{}]+"afr-zhaoping":"[^{}]+\}/g)) for (const [line, car] of Object.entries(JSON.parse(m[0]))) if (!DEEP.test(line)) lines.set(line + ' ' + car, [line, car]);
}
if (lines.size < 20) stop(`場景包裡的車款表只找到 ${lines.size} 條線，格式可能改了`);
const stock = [...read(RUN + 'trip/stock.mjs').matchAll(/^ \w+:\['([\w-]+)','[\w-]+'(?:,'([\w-]+)')?\]/gm)].map(m => ['台鐵', m[2] || m[1]]);
if (stock.length < 7) stop('stock.mjs 的車種表找不到，寫法可能改了');
const { CARS: kits } = await import(RUN + 'modules/outside/cars.mjs'), { SEATS } = await import(RUN + 'modules/outside/seats.mjs');
// 高雄輕軌在場景包的表裡是 klrt-urbos3，進站時換成 klrt-citadis
const real = car => car === 'klrt-urbos3' ? 'klrt-citadis' : car, bad = [];
for (const [line, car] of [...lines.values(), ...stock]) { const c = real(car); if (!CARS.has(c)) bad.push(`${line} 的 ${c} 不在 outside.js 的名單`); else if (c !== 'emu3000' && (!kits[c] || !SEATS[c])) bad.push(`${line} 的 ${c} 缺 ${kits[c] ? 'seats.mjs' : 'cars.mjs'} 的資料`); }
// 車外看得到駕駛室：每一款都要有自己的駕駛室檔，內容跟開列車的駕駛室同步
const { CAB_OF } = await import(RUN + 'modules/outside/cab-kit.mjs');
for (const c of CARS) if (!CAB_OF[c] || !fs.existsSync(`${RUN}modules/outside/cabs/${CAB_OF[c]}.bin`)) bad.push(`${c} 沒有駕駛室（cab-kit.mjs 的 CAB_OF，補完跑 scripts/build_outside_cabs.mjs）`);
try { execFileSync(process.execPath, ['--no-warnings', ROOT + '/scripts/build_outside_cabs.mjs', '--check'], { stdio: 'pipe' }); } catch (e) { bad.push(String(e.stderr || e).trim().split('\n').pop()); }
for (const b of new Set(bad)) console.log('❌ ' + b);
console.log(`${bad.length ? '❌' : '✅'} 車外視角：${new Set([...lines.values()].map(l => l[0])).size} 條地面上的線、${stock.length} 種台鐵對號車，${new Set(bad).size} 項沒有車外`);
process.exit(bad.length ? 1 : 0);
