// node scripts/patch_ride_tra_terminal.mjs [--write]
// 這幾份車包的車擋位置寫死在軌道繪製迴圈內。改讀 view.js 依實際月台與停點計算的界線。
// 不提供界線時沿用原值。合併或重建車包後可以重跑，repack 同步改檔名及 routes.js。
import {fileURLToPath} from 'node:url';
import {repack} from './patch_ride_third_rail.mjs';

const write = process.argv[2] === '--write';
const line = /^tra-(yilan-b|liujia-[ab]|shalun-[ab])$/;
const {total, changed} = repack(fileURLToPath(new URL('../', import.meta.url)), [['ride/tra/packs', line]], src => {
  const expr = /const terminalEnd1221=([^,;]+), terminalStart1221=([^;]+);/g;
  const matches = [...src.matchAll(expr)];
  if (matches.length !== 1 || !/t\.[ab]\.code==="(7120|1194|4272)"/.test(matches[0][0])) throw Error('台鐵車擋的寫法有變，請先檢查車包');
  if (matches[0][1].startsWith('t.terminalEnd1221??') && matches[0][2].startsWith('t.terminalStart1221??')) return src;
  return src.replace(expr, 'const terminalEnd1221=t.terminalEnd1221??($1), terminalStart1221=t.terminalStart1221??($2);');
}, write);
if (total !== 4) throw Error('台鐵終點車包數量改變，請檢查共用車包');
console.log(`台鐵車擋${write ? '已改' : '待改'} ${changed}/${total} 包`);
if (!write && changed) process.exitCode = 1;
