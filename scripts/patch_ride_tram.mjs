// node scripts/patch_ride_tram.mjs [--write]
// 高雄輕軌的車包只有打包產物，重打包後需重新套用。ride/all/view.js 在上車時決定車款和客室位置。
// 各站間應優先採用該車款，預載、每格繪製和跳秒都使用相同的客室原點。
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

const write = process.argv[2] === '--write';
const { changed, total } = repack(fileURLToPath(new URL('../', import.meta.url)), [['ride/all/packs', /^krtc-C-/]], src => {
  const selection = /if\((\w+)\.get\("klrtSalon"\)!=="1"\)return \1;/g;
  const camera = /==="salon"\?(Math\.min\(32,\w+\*\.08\)):/g;
  const next = src.replace(selection, 'if($1.get("klrtSalon")!=="1"||$1.get("unit"))return $1;')
    .replace(camera, '==="salon"?(window.rideDoors?.offset??$1):');
  if ((next.match(/\.get\("klrtSalon"\)!=="1"\|\|\w+\.get\("unit"\)/g) || []).length !== 1 ||
      (next.match(/==="salon"\?\(window\.rideDoors\?\.offset\?\?Math\.min\(32,/g) || []).length !== 3)
    throw Error('高雄輕軌的車款或客室位置寫法有變，請先檢查車包');
  return next;
}, write);
if (total !== 1) throw Error('未找到共用的高雄輕軌車包');
console.log(`高雄輕軌${write?'已改':'待改'} ${changed}/${total} 包`);
if (!write && changed) process.exitCode = 1;
