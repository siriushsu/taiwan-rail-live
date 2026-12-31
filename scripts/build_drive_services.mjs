// 產生 drive/data/services/ 的兩個小檔。官方班表更新不必重跑，班次是遊戲執行時直接讀 data/ 的。
//
//   joins.json    開到線路盡頭後可以直接接著開的線，自由行駛跨線用
//                 → 改了 ride/tra/joints.js 或 ride/ 的路線目錄（catalog.js）之後重跑
//   sunrise.json  祝山的日出時間表（列＝每月 1、6、11、16、21、26 日起，欄＝月份），觀日列車用
//                 → 改了 index.html 的 AFR_SUNRISE 之後重跑
//   sunrise-days.json  祝山線加開日（元旦）的官方班次 → 改了 index.html 的 AFR_SUNRISE_DAYS 之後重跑
//
//   node scripts/build_drive_services.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const catalog = ['ride/tra/runtime/catalog.js', 'ride/all/runtime/catalog.js'].flatMap(path => {
  const text = read(path);
  return JSON.parse(text.slice(text.indexOf('['), text.lastIndexOf(']') + 1));
});
const lastLeg = id => catalog.find(d => d.id === id).stations.length - 2;

const joins = {};
const add = (from, to) => (joins[from] ??= []).push(to);

// 台鐵：車窗已經備好接點的，就是真的有班次直通的那些
const sandbox = {};
vm.runInNewContext(read('ride/tra/joints.js'), sandbox);
for (const key of Object.keys(sandbox.rideRoutes.joints)) {
  const [from, to] = key.split('>');
  if (from && to) add(from, to);
}
// 林鐵本線在分道折返，車窗拆成四條線
const alishan = ['afr-main-1', 'afr-main-2', 'afr-main-3', 'afr-shenmu'];
alishan.slice(1).forEach((upper, i) => {
  const lower = alishan[i];
  add(`${lower}-a/${lastLeg(`${lower}-a`)}`, `${upper}-a/0`);
  add(`${upper}-b/${lastLeg(`${upper}-b`)}`, `${lower}-b/0`);
});

const ids = new Set(catalog.flatMap(d => d.stations.slice(1).map((_, i) => `${d.id}/${i}`)));
const lost = Object.entries(joins).flatMap(([from, list]) => [from, ...list]).filter(key => !ids.has(key));
if (lost.length) throw new Error(`路線目錄沒有這些站間：${lost.join('、')}`);

const sunrise = vm.runInNewContext(/const AFR_SUNRISE = (\[[\s\S]+?\n {2}\]);/.exec(read('index.html'))[1]);
const sunriseDays = vm.runInNewContext(`(${/const AFR_SUNRISE_DAYS = (\{[\s\S]+?\n\});/.exec(read('index.html'))[1]})`);

const out = join(root, 'drive/data/services');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'joins.json'), `${JSON.stringify(joins)}\n`);
writeFileSync(join(out, 'sunrise.json'), `${JSON.stringify(sunrise)}\n`);
writeFileSync(join(out, 'sunrise-days.json'), `${JSON.stringify(sunriseDays)}\n`);
console.log(`joins.json：${Object.values(joins).flat().length} 個接點；sunrise.json：${sunrise.length} 列 × ${sunrise[0].length} 月`);
