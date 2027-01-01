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
// 高雄輕軌依上車區段選一期或二期，兩款都要有車外。
const bad = [];
for (const [line, c] of [...lines.values(), ...stock, ['krtc-C', 'klrt-citadis']]) { if (!CARS.has(c)) bad.push(`${line} 的 ${c} 不在 outside.js 的名單`); else if (!kits[c] || !SEATS[c]) bad.push(`${line} 的 ${c} 缺 ${kits[c] ? 'seats.mjs' : 'cars.mjs'} 的資料`); }
// Blender 車身：檔案要在，而且每款一份；車款的資料常從別款抄來改，連車身一起抄到就會畫成別款。塗裝烤在車身檔裡，tint 換不到，
// 所以只有塗裝跟車身檔一樣的才可以共用，寫在 TWIN（emu500 的車身檔做的就是藍面，emu500-blue 照用）
const TWIN = { 'emu500-blue': 'emu500', shanhai: 'mingri', pingyuan: 'mingri' }, owner = new Map();
for (const [c, { form }] of Object.entries(kits)) if (form && !TWIN[c]) owner.set(form, [...(owner.get(form) || []), c]);
for (const [form, who] of owner) { if (who.length > 1) bad.push(`${who.join('、')} 共用同一個車身 ${form}`); if (!fs.existsSync(`${RUN}modules/outside/forms/${form}.bin`)) bad.push(`${who[0]} 的車身檔 forms/${form}.bin 不在`); }
for (const [c, same] of Object.entries(TWIN)) if (kits[c].form !== kits[same].form) bad.push(`${c} 的車身應該跟 ${same} 一樣`);
// 自製列車的塗裝：每一節的車身都要換得到色。哪個原色算車身寫在 wear.mjs，車身檔重做、顏色一改就會安靜地漏掉
const read9 = globalThis.fetch; globalThis.fetch = async u => { const b = fs.readFileSync(fileURLToPath(u)); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const { loadForm } = await import(RUN + 'modules/outside/form-data.mjs'), { createWear } = await import(RUN + 'modules/outside/wear.mjs'), { PARTS } = await import(ROOT + '/rail-3d/livery-paint.js');
const KIT = { e200: 'e200-chukuang', e300: 'e200-chukuang', e400: 'e200-chukuang', e1000: 'pp-e1000', '700t': 'thsr-700t' }, LOCO = ['e200', 'e300', 'e400', 'e1000', 'blue', 'mingri'];
for (const model of Object.keys(PARTS)) for (const coach of LOCO.includes(model) ? [null, 'juguang', 'fuxing', 'ppcoach', 'bluecoach', 'mingricoach'] : [null]) {
  const kit = kits[KIT[model] || model]; if (!kit?.form) continue;
  const { kinds, step } = await createWear({ model, paint: { body: '#112233' }, pattern: 0, coach, count: 5 }, kit, kits).form(await loadForm(kit.form));
  for (const [kind, { lods: [{ P, C, F }] }] of Object.entries(kinds)) {
    let area = 0; // 換到指定顏色的面積（平方公尺）
    for (let i = 0; i < F.length; i += 3) { const [a, b, c] = [F[i] * 4, F[i + 1] * 4, F[i + 2] * 4]; if (C[a] !== 0x11 || C[a + 1] !== 0x22 || C[a + 2] !== 0x33) continue; const e = [0, 1, 2].map(k => (P[b + k] - P[a + k]) * step), f = [0, 1, 2].map(k => (P[c + k] - P[a + k]) * step); area += Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2; }
    if (area < 20) bad.push(`自製列車 ${model}${coach ? ' 掛 ' + coach : ''} 的 ${kind} 只換到 ${area.toFixed(0)} 平方公尺的車身色（wear.mjs 的 FORMS、HAUL）`);
  }
}
globalThis.fetch = read9;
// 蒸汽機車都要冒煙：outside.js 的 STEAM 要跟有煙囪資料的車款一致，每一款都要寫煙囪口在哪裡
const steam = outside.match(/STEAM = \/\^\(([\w|]+)\)\$\//)?.[1].split('|'), { isSteam } = await import(RUN + 'modules/outside/smoke.mjs');
if (!steam) stop('outside.js 的蒸汽機車名單找不到，寫法可能改了');
for (const c of new Set([...steam, ...CARS].filter(c => steam.includes(c) !== isSteam(c)))) bad.push(`${c} 的煙對不上（outside.js 的 STEAM、shed-steam.mjs、shed-small.mjs）`);
const { steams } = await import(RUN + 'modules/outside/shed-steam.mjs'), { smalls } = await import(RUN + 'modules/outside/shed-small.mjs');
for (const [c, make] of Object.entries({ ...steams, ...smalls })) if (make({ i: 0 }).chimney?.length !== 4) bad.push(`${c} 沒寫煙囪口的位置（chimney）`);
// 車外看得到駕駛室：每一款都要有自己的駕駛室檔，內容跟開列車的駕駛室同步
const { CAB_OF } = await import(RUN + 'modules/outside/cab-kit.mjs');
for (const c of CARS) if (!CAB_OF[c] || !fs.existsSync(`${RUN}modules/outside/cabs/${CAB_OF[c]}.bin`)) bad.push(`${c} 沒有駕駛室（cab-kit.mjs 的 CAB_OF，補完跑 scripts/build_outside_cabs.mjs）`);
try { execFileSync(process.execPath, ['--no-warnings', ROOT + '/scripts/build_outside_cabs.mjs', '--check'], { stdio: 'pipe' }); } catch (e) { bad.push(String(e.stderr || e).trim().split('\n').pop()); }
for (const b of new Set(bad)) console.log('❌ ' + b);
console.log(`${bad.length ? '❌' : '✅'} 車外視角：${new Set([...lines.values()].map(l => l[0])).size} 條地面上的線、${stock.length} 種台鐵對號車，${new Set(bad).size} 項沒有車外`);
process.exit(bad.length ? 1 : 0);
