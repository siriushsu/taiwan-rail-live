// 環狀線上下兩層各一座月台的三站，官方站體圖上月台在軌道的哪一側（順著行車方向看）：
//   中原 Y14、橋和 Y13：往新北產業園區在右、往大坪林在左；中和 Y12：往新北產業園區在左、往大坪林在右。
// 場景包原本六筆都寫右側（推測值），這裡改掉寫反的三筆。場景包是打包產物，沒有原始碼可重建，所以直接改。
// 用法：node scripts/patch_ride_y_sides.mjs [--write]   不加 --write 只檢查：還沒改就回 1。可以重複跑；場景包換新版之後再跑一次。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LEFT = [['mrt-Y-a', 'Y12'], ['mrt-Y-b', 'Y13'], ['mrt-Y-b', 'Y14']];
export function fix(src) {
  let changed = 0;
  for (const [line, code] of LEFT) {
    const head = src.indexOf(`"${line}":[{code:`);
    if (head < 0 || src.indexOf(`"${line}":[{code:`, head + 1) >= 0) throw Error(`${line} 的車站表應該剛好一份`);
    const at = src.indexOf(`{code:"${code}",`, head), end = src.indexOf(',{code:', at + 1);
    if (at < 0 || end < 0 || src.slice(head, at).includes('],"mrt-')) throw Error(`${line} 找不到 ${code}`);
    const one = src.slice(at, end), sides = one.match(/,side:-?1,/g);
    if (sides?.length !== 1) throw Error(`${line} ${code} 的側別應該剛好一個`);
    if (sides[0] === ',side:-1,') continue;
    src = src.slice(0, at) + one.replace(',side:1,', ',side:-1,') + src.slice(end);
    changed++;
  }
  return { src, changed };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ride/packs/mrt-Y.js'), write = process.argv.includes('--write');
  const { src, changed } = fix(fs.readFileSync(file, 'utf8'));
  if (write && changed) fs.writeFileSync(file, src);
  console.log(changed ? `環狀線月台側別：${changed} 筆${write ? '已改' : '還沒改'}` : '環狀線月台側別：都對');
  if (changed && !write) process.exit(1);
}
