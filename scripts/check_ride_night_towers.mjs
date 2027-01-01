// 列車視角、開列車的夜景：只有店面整面發亮，廠房與高樓只亮一扇扇窗。
// 外牆編號：12～35 店面、36～43 廠房與老街樓上、44～63 老街店面、64 起高樓（houses/ride-hs6.js）。
// 夜景那支檔有三份，改了一份要三份一起改。
// 用法：node scripts/check_ride_night_towers.mjs   有一項不對離開碼就是 1。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (file) => fs.readFileSync(fileURLToPath(new URL('../ride/' + file, import.meta.url)), 'utf8');
for (const dir of ['', 'tra/', 'all/']) {
  const file = `${dir}runtime/modules/night/ride-tw3-tw29.js`, rule = /const SHOP = `\s*if\(([^{]+)\)\{/.exec(read(file))?.[1];
  assert(rule, `${file} 找不到店面發亮的條件`);
  const lit = new Function('slot44', 'tw3s', `return ${rule}`), wrong = [...Array(80).keys()].filter((slot) => lit(slot, 1) !== (slot >= 12 && slot < 36 || slot >= 44 && slot < 64));
  assert.deepEqual(wrong, [], `${file}：這些外牆編號該不該整面發亮判錯了：${wrong.join('、')}`);
}
const wall = read('runtime/modules/houses/ride-hs6.js');
assert(/slot44>=64\.\)\{[^}]*outgoingLight\+=\(rtG-glassRatio\)\*riNight\*paneLight/.test(wall), '高樓夜裡亮著的窗要照整片玻璃算，不然整棟是暗的');
assert(/rtN=fwidth\(vMapUv\);\s*if\(slot44>=64\.\)\{[^}]*paneLight=mix\(paneLight,\.35,/.test(wall), '遠處的高樓沒有把窗光取平均，車一動就會閃');
console.log('夜裡的高樓通過');
