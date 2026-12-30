// 列車視角第一次開啟時，搭場景要分段做，中間讓地圖更新畫面；一口氣做完，地圖會停住將近一秒。
// 分段的寫法場景包本來就有，但第一次開啟只有列在建物清單裡的站間才用。這裡把清單的條件拿掉，一律分段。
// 換到下一站不受影響（那邊一直都分段）；重新載入有等待畫面，照舊一次做完。
// 場景包是打包產物，沒有原始碼可重建，直接改 ride/ 底下的包。
// 板南線與松山新店線的包寫法不同（只在準備下一站時分段，第一塊地景還是一口氣做完），兩處都要改，規則寫在 SOLO。
// 用法：node scripts/patch_ride_first_open.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
// 跟背後先備車的補丁（patch_ride_calm，月台視角那條線）改到同一處：先跑它、再跑本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

const I = '[A-Za-z_$][\\w$]*', BACK = '(?:\\|\\|window\\.frameElement\\?\\.inert)?', CALM = '(?:globalThis\\.calm90\\?\\.on\\|\\|)?'; // BACK、CALM：背後先備車的補丁（patch_ride_calm）加的，有沒有都認得
const HEAD = `=P\\$90${BACK}\\?!0:${CALM}${I}&&!${I}`;
const LISTED = new RegExp(`(${HEAD})&&!!${I}\\[n\\.id\\+"/"\\+n\\.i\\]\\?\\.length(?=,)`, 'g'), DONE = new RegExp(`${HEAD}(?=,)`, 'g');
// 這兩包用 of$90 記要不要分段；主函式第一個參數為真代表重新載入。-1 代表還沒有任何一塊地景。
const SOLO = new RegExp(`(let of\\$90=!!(?:P\\$90|\\(P\\$90${BACK}\\)))(\\|\\|!${I})?(?=,)`, 'g');
const MAIN = new RegExp(`async function ${I}\\((${I})=!1,${I}=null,P\\$90=null\\)`, 'g');
const TILE = new RegExp(`(?<=,${CALM})(of\\$90&&${I}<0\\|\\|)?(${I}&&(${I})>=0&&Math\\.abs\\(\\3-${I}\\)===1)(?=,)`, 'g');
function fixSolo(src) {
  const main = [...src.matchAll(MAIN)], tile = [...src.matchAll(TILE)], flag = [...src.matchAll(SOLO)];
  if (main.length !== 1 || tile.length !== 1 || flag.length !== 1) throw Error(`分段的寫法跟預期不同（主函式 ${main.length}、地景 ${tile.length}、旗標 ${flag.length} 處），先看過再改`);
  return src.replace(SOLO, (_, was) => `${was}||!${main[0][1]}`).replace(TILE, (_, done, was, at) => `of$90&&${at}<0||${was}`);
}
export function fix(src) {
  if (src.includes('let of$90=')) return fixSolo(src);
  const old = src.match(LISTED)?.length || 0, done = src.match(DONE)?.length || 0;
  if (old + done !== 1) throw Error(`第一次開啟的分段條件找到 ${old + done} 處，應該是 1 處`);
  return src.replace(LISTED, '$1');
}
export const patch = (root, write) => repack(root, [['ride/packs', /./], ['ride/tra/packs', /./], ['ride/all/packs', /./]], fix, write);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_first_open.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exitCode = 1;
}
