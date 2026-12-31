#!/usr/bin/env node
// 開列車的機車頭可以選掛哪種客車、幾節；車外畫的要跟選的一樣。不開瀏覽器，走真的網址與換編組程式。
// 用法：node --no-warnings scripts/check_drive_coaches.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = ROOT + '/ride/tra/runtime/modules/outside/';
globalThis.location ??= new URL('http://127.0.0.1/drive/'); globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.sessionStorage ??= globalThis.localStorage;
const { VEHICLES, withConsist } = await import(ROOT + '/drive/data/vehicles.js'), { rideUrl } = await import(ROOT + '/drive/core/journey.js');
const { CARS } = await import(OUT + 'cars.mjs'), { createWear } = await import(OUT + 'wear.mjs');
// 取 outside.js 裡決定編組的那幾行來跑，改了寫法這裡會直接紅
const src = fs.readFileSync(OUT + 'outside.js', 'utf8'), grab = (re, what) => src.match(re)?.[1] ?? (() => { throw Error('outside.js 找不到' + what); })();
const hauled = new Function('asked', 'return (' + grab(/const hauled = (\(\) => \{.+?\});\n/, '讀客車編組') + ')()');
const count = new Function('kit', 'set', 'paint', 'return ' + grab(/: (kit && set \? .+? : kit);/, '改節數'));
const PLAIN = new Set(['pc32701', 'sa32820', 'wufen']);   // 還沒有自己的外觀，照這款車頭平常掛的畫，節數要對
const bad = [], line = { id: 'tra-west-south-a' }, run = { date: '2027-01-02', dep: 36000, legs: [{ dirId: line.id, legIndex: 0, dep: 36000, arr: 36300 }] };
let n = 0;
for (const v of VEHICLES) if (v.system === 'tra' && v.consist) for (const c of v.consist) {
  const it = withConsist(v, c.id), q = new URL(rideUrl(run, [{ track: { id: line.id }, dirId: line.id }], it).url, 'http://127.0.0.1/').searchParams, name = `${v.id} ${c.id}`; n++;
  if (it.freight) { if (q.has('coach') || !q.get('freight')) bad.push(name + ' 貨車的網址不對'); continue; }
  const kit = CARS[v.id] ?? CARS[v.rideUnit], set = hauled(q); if (!set) { bad.push(name + ' 沒有帶客車'); continue; }
  const long = count(kit, set, v.id), wear = set.coach ? createWear({ model: v.id, ...set }, long, CARS) : null, now = wear?.kit ?? long, want = it.cars + (kit.tender ? 1 : 0);   // 煤水車另外算一節
  if (now.n !== want) bad.push(`${name} 要 ${want} 節，車外畫 ${now.n} 節`);
  // 車身檔不一樣，或第一節客車的顏色不一樣，才算真的換了
  const hue = t => { const car = { i: kit.tender ? 2 : 1, id: 'chu', bodyLengthM: 20 }, q = typeof t === 'function' ? t(car) : t; return [q?.skin, q?.band].join(); };
  if (set.coach && !PLAIN.has(set.coach) && now.seats === kit.seats && hue(wear.tint) === hue(kit.tint)) bad.push(`${name} 車外還是原本的客車`);
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`機車頭的客車編組：${n} 種都對`);
