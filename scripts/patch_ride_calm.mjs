// 背後備車時不讓地圖停頓的接點，直接改 ride/ 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
//   一、建車廂頁時，跟預備下一站一樣分段做。
//   二、蓋一塊沿線地景時，跟行進中蓋下一塊一樣讓格；正在蓋的那一塊記在 pave90，露面前要等它。讓多久由 calm90.turn 決定。
//   三、第一次畫以前，先把著色器與貼圖分批備好。
// 模組是 ride/runtime/modules/motion/calm.js；沒載入、或車窗已經有人在看時，照原本的做。
// 用法：node scripts/patch_ride_calm.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { patch } from './patch_ride_street.mjs';

const I = '[A-Za-z_$][\\w$]*';
const STEPS = new RegExp(`(${I}=${I}\\?!0:)(${I}&&!${I},${I}=performance\\.now\\(\\);async function ${I}\\(\\)\\{)`, 'g');
const TILE = new RegExp(`(${I}=)(Promise\\.all\\(\\[\\$?${I}\\((?:${I},){5})(${I}&&(${I})<0\\|\\|${I}&&\\4>=0&&Math\\.abs\\(\\4-${I}\\)===1,)`, 'g');
const TURN = new RegExp(`await new Promise\\(requestAnimationFrame\\)(,${I}=performance\\.now\\(\\)\\})`, 'g');
const FIRST = new RegExp(`(${I}\\(${I}\\),)(/\\[\\?&\\]\\(hitch90\\|lean90\\|step90\\)=1\\(&\\|\\$\\)/\\.test\\(location\\.search\\)&&\\(window\\.smooth90\\?window\\.smooth90\\.mount\\(\\{renderer:(${I}),scene:(${I}),camera:(${I}),(draw:[^{}]*),Target:(${I})\\}\\))`, 'g');
const ROOM = new RegExp(`\\{renderer:(${I}),inside:(${I}),camera:(${I}),eye:(${I}),trip:(${I}),st:`, 'g');
const one = (src, re, to, what, least = 1) => {
  const n = [...src.matchAll(re)].length;
  if (n > 1 || n < least) throw Error(`${what}找到 ${n} 處，應該是 1 處`);
  return src.replace(re, to);
};
export function fix(src) {
  if (src.includes('calm90?.')) return src;
  const early = /of\$90=!!P\$90\|\|!a/.test(src); // 板南線、松山新店線的包第一次載入本來就分段做
  src = one(src, STEPS, (_, a, b) => `${a}globalThis.calm90?.on||${b}`, '分段做的開關', early ? 0 : 1);
  src = one(src, TILE, (_, z, all, when) => `${z}globalThis.pave90=${all}globalThis.calm90?.on||${when}`, '蓋地景');
  const turns = [...src.matchAll(TURN)].length;
  if (turns !== 2 && turns !== 3) throw Error(`讓格的地方找到 ${turns} 處，應該是 2 或 3 處`); // 地下路段的包多一支蓋地景的函式
  src = src.replace(TURN, (_, rest) => `await(globalThis.calm90?.turn()??new Promise(requestAnimationFrame))${rest}`);
  return one(src, FIRST, (_, first, rest, renderer, scene, camera, draw, Target) => {
    // 別的函式也有長得一樣的一組，變數不同；要跟這裡用同一個 renderer 與鏡頭的那一組
    const room = [...src.matchAll(ROOM)].filter(m => m[1] === renderer && m[3] === camera);
    if (room.length !== 1) throw Error(`車廂場景找到 ${room.length} 處，應該是 1 處`);
    const [, , inside, , eye, trip] = room[0];
    return `P$90||await globalThis.calm90?.draw({renderer:${renderer},scene:${scene},camera:${camera},inside:${inside},eye:${eye},trip:${trip},${draw},Target:${Target}},()=>import("../runtime/modules/motion/hitch.js")),${first}${rest}`;
  }, '第一次畫');
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_calm.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write, fix);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
