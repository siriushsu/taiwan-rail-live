// 臺南段兩個版本（地下線、切換前的地面線）在場景包裡的接點，直接改 ride/tra/packs（場景包是打包產物，沒有原始碼可重建）。
//   一、直通車跨線時沿用起站那條線的場景包，臺南隧道的洞口原本只有縱貫線南段兩包有；補進其他有洞口功能的包。
//   二、看地面線時（window.tainanGround，見 ride/tra/runtime/ground/tainan.js）不開洞口，臺南站當一般地面站。
//   三、引道擋土牆外的草地接到旁邊實際的地形。原本整條照洞口表的深度鋪，那是從軌面算的，平地的地形比軌面低，草地會像板子浮著。
//       有 approach 的洞口只有臺南四個與高雄四個（高雄見 patch_ride_khh.mjs），別處不受影響。
// 用法：node scripts/patch_ride_tainan.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

export const LEGS = ['tra-west-south-a/29', 'tra-west-south-a/30', 'tra-west-south-b/14', 'tra-west-south-b/15'];
const TABLE = 'const schedules134={', READ = 'const sched134=t=>{const k=t.id+"/"+t.i;', OFF = 'if(globalThis.tainanGround?.legs.has(k))return;';
const NAME = '["4220",0,"\\u81FA\\u5357","Tainan",', TYPE = 'globalThis.tainanGround?"surface":';

// 引道：[原本, 改成]。dep 是牆外地面高出軌面多少：靠洞口照洞口表，最後 120 公尺漸降到旁邊實際的地形；草地外半邊順坡接到地形
export const BANK = [
  ['const want=ap?Math.max(.9,depthAt(ap,d)+.9):max(.9,g+.9)',
    'const deep=ap?depthAt(ap,d):0,w=2*deep+6,low=ap?cross(q,xo+side*w):0,k=min(1,(len-d)/120),dep=low+max(0,deep-low)*k*k*(3-2*k),want=ap?max(.9,dep+.9):max(.9,g+.9)'],
  ['const dep=depthAt(ap,d),w=2*dep+6,xs', 'const xs'],
  ['const ys=xs.map(x=>Math.max(dep,cross(q,x))+.04)', 'const ys=xs.map((x,i)=>(i<2?max(dep,cross(q,x)):cross(q,x))+.04)'],
];

// 從表的開頭往後數括號，取出整張表的文字（資料裡沒有字串帶大括號）
function table(src) {
  const at = src.indexOf(TABLE);
  if (at < 0) return null;
  let i = at + TABLE.length, depth = 1;
  while (depth) { const c = src[i++]; if (c === '{') depth++; else if (c === '}') depth--; }
  return JSON.parse(src.slice(at + TABLE.length - 1, i));
}
export function portals(root) {
  const base = path.join(root, 'ride/tra/packs');
  for (const f of fs.readdirSync(base)) {
    const rows = table(fs.readFileSync(path.join(base, f), 'utf8'));
    if (rows && LEGS.every(k => rows[k])) return Object.fromEntries(LEGS.map(k => [k, rows[k]]));
  }
  throw Error('沒有一包有臺南隧道的洞口表');
}
const count = (src, x) => src.split(x).length - 1;
export const fix = rows => src => {
  const has = table(src);
  if (has && count(src, READ)) {
    if (count(src, TABLE) !== 1 || count(src, READ) !== 1) throw Error('洞口表或讀取函式不是剛好一處，先看過再改');
    const add = LEGS.filter(k => !has[k]).map(k => `${JSON.stringify(k)}:${JSON.stringify(rows[k])},`).join('');
    src = src.replace(TABLE, () => TABLE + add);
    if (!src.includes(READ + OFF)) src = src.replace(READ, () => READ + OFF);
  }
  for (const [from, to] of BANK) {
    if (count(src, from) + count(src, to) !== (count(src, 'function flat134(') ? 1 : 0)) throw Error('引道護坡的程式跟預期不同，先看過再改');
    src = src.replace(from, () => to);
  }
  if (count(src, NAME) !== 2) throw Error('站表裡的臺南站不是兩處，先看過再改');
  return src.replaceAll(NAME + '"underground"', () => NAME + TYPE + '"underground"');
};
export const patch = (root, write) => repack(root, [['ride/tra/packs', /./]], fix(portals(root)), write);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_tainan.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exitCode = 1;
}
