// 林鐵的山坡：讓場景包鋪地面時先問 window.hill90（ride/all/runtime/modules/ground/hill.js）。
//   一、地形讀進來、還沒壓低軌道附近之前，先把壓平的地面換回山坡（land）。
//   二、壓低之後、畫出來之前，在軌道兩側補細格（fit）。
// 沒載入 hill.js 時照原本的畫。場景包是打包產物，沒有原始碼可重建，直接改 ride/all/packs 裡林鐵那幾包，並在 routes.js 掛上模組。
// 用法：node scripts/patch_ride_hills.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {patch} from './patch_ride_street.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ROUTES = path.join(ROOT, 'ride/all/routes.js');
const I = '[A-Za-z_$][\\w$]*', LOAD = ['modules/ground/hill-data.js', 'modules/ground/hill.js'], AFTER = '../../runtime/modules/ground/slopes.js';
// 本線取樣點的陣列：從「軌道附近哪些格要壓低」那個迴圈認
const ROWS = new RegExp(`for\\(let (${I})=0;\\1<(${I})\\.length;\\1\\+\\+\\)\\{let\\[${I},${I},${I},${I}\\]=\\2\\[\\1\\],${I}=\\2\\[\\1\\+1\\]\\|\\|\\2\\[\\1\\];if\\(`, 'g');
const DIG = new RegExp(`(let (${I})=(${I})\\.data\\[0\\];)(\\3\\.uncut=\\2\\.slice\\(\\);for\\(let (${I})=0;\\5<\\2\\.length;\\5\\+\\+\\)\\{let (${I})=(${I})\\.get\\([^{}]*\\);\\6!=null&&\\(\\2\\[\\5\\]=Math\\.min\\(\\2\\[\\5\\],\\6\\)\\)\\}${I}\\(\\3,${I},${I}\\),)(${I}\\(${I},(${I}),(${I}),\\3,${I},${I},(${I}),(${I})\\.low\\))`, 'g');

function read(text = fs.readFileSync(ROUTES, 'utf8')) { return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1)); }
export function fix(src) {
  if (src.includes('hill90?.')) return src;
  let n = 0;
  const out = src.replace(DIG, (_, take, high, tile, dig, _k, _v, bed, draw, east, north, cuts, style, at) => {
    const rows = [...src.slice(0, at).matchAll(ROWS)].at(-1);
    if (!rows || at - rows.index > 4000) throw Error('找不到本線取樣點');
    n++;
    return `${take}globalThis.hill90?.land(${tile});${dig}globalThis.hill90?.fit(${tile},${rows[2]},${east},${north},${style},${bed},${cuts}),${draw}`;
  });
  if (n !== 2) throw Error(`鋪地面找到 ${n} 處，應該是 2 處`);
  return out;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_hills.mjs [--write]'); process.exit(2); }
  const forest = new Set(Object.entries(read().routes).filter(([line]) => line.startsWith('afr-')).map(([, r]) => r.pack));
  const {changed} = patch(ROOT, write, src => forest.has(createHash('sha256').update(src).digest('hex')) ? fix(src) : src);
  const text = fs.readFileSync(ROUTES, 'utf8'), all = read(text), whole = () => 'window.rideRoutes = ' + JSON.stringify(all) + ';\n';
  if (whole() !== text) throw Error('routes.js 的寫法變了，先看過再改');
  let left = 0;
  for (const [line, route] of Object.entries(all.routes)) {
    if (!line.startsWith('afr-') || LOAD.every(f => route.preload.includes(f))) continue;
    const at = route.preload.indexOf(AFTER);
    if (at < 0) throw Error(`${line} 沒有掛 slopes.js，不知道要接在哪裡`);
    left++;
    route.preload.splice(at + 1, 0, ...LOAD);
  }
  if (write && left) fs.writeFileSync(ROUTES, whole());
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包（林鐵共 ${forest.size} 包）、掛模組 ${left} 條線`);
  if (!write && (changed || left)) process.exit(1);
}
