// 列車視角「離軌道多遠」的接點，直接改 ride/ 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
// 場景包蓋房子、鋪路、種樹都在問這個函式，原本每次都比對整條軌道；改成先問 globalThis.near90（ride/runtime/modules/motion/near.js），
// 答案一個位元都不差，只是少算。沒載入時照原本的算。
// 用法：node scripts/patch_ride_near.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patch } from './patch_ride_street.mjs';

const I = '[A-Za-z_$][\\w$]*';
const NEAR = new RegExp(`(function ${I}\\((${I}),(${I})\\)\\{)(let (${I})=1/0;for\\(let (${I})=0;\\6<(${I})\\.length;\\6\\+\\+\\)\\{let (${I})=\\7\\[\\6\\],(${I})=\\7\\[\\6\\+1\\]\\|\\|\\8,[^{}]*,(${I})=(${I})<\\.5\\?\\8:\\9\\)\\}return Math\\.sqrt\\(\\5\\)\\})`, 'g');
export const fix = src => src.replace(NEAR, (_, open, x, y, body, D, i, line, p, q, at) => `${open}if(globalThis.near90)return ${at}=near90(${line},${x},${y})||${at},near90.d;${body}`);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_near.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write, fix);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
