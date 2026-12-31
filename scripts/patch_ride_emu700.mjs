// EMU700 的車廂原本蓋了五個固定不動的假人，沒有接上會動的旅客。改成跟其他車款一樣先問乘客程式，直接改 ride/tra 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
// 座位表用哪一張在 ride/tra/runtime/trip/c15m-ride.mjs 的 seatsOf。
// 用法：node scripts/patch_ride_emu700.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patch } from './patch_ride_street.mjs';

const I = '[A-Za-z_$][\\w$]*', DONE = '.id==="emu700"?RailCrowd135.seats135(';
const PEOPLE = new RegExp(`(${I})\\.people=(${I})\\.length,(?=${I}\\(${I},${I},\\2\\),${I}\\(${I}\\),\\1[;}])`, 'g');
export function fix(src) {
  if (src.includes(DONE)) return src;
  const n = [...src.matchAll(PEOPLE)].length; // 車頂樣式特別的那一種客室自己有一段收尾，所以是一或兩處
  if (n !== 1 && n !== 2) throw Error(`擺假人的地方找到 ${n} 處，應該是 1 或 2 處`);
  return src.replace(PEOPLE, (_, room, list) => `${room}.people=${room}${DONE}${list}):${list}.length,`);
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_emu700.mjs [--write]'); process.exit(2); }
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), tra = new Set(fs.readdirSync(path.join(root, 'ride/tra/packs')));
  const { changed, total } = patch(root, write, src => tra.has(crypto.createHash('sha256').update(src).digest('hex') + '.js') ? fix(src) : src); // 只有台鐵會開這款車
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
