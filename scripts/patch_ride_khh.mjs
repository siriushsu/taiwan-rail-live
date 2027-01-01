// 臺鐵高雄地下段兩端引道的擋土牆，直接改 ride/tra/packs 的洞口表（場景包是打包產物，沒有原始碼可重建）。
// 一、洞口列補上 approach（離洞口幾公尺、地面高出軌面多少），畫法沿用臺南引道；數字由 scripts/fixtures/ride-khh-grade.json 算。
// 二、洞口列補上 foot（牆腳再往下幾公尺）。原本牆腳只到軌面下 0.6 公尺，比洞口旁的地面還高，中間有一條縫看得穿；沒寫 foot 的洞口不變。
// 用法：node scripts/patch_ride_khh.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 接著要跑 patch_ride_ports.mjs --write（別條線直通進來用的那一份）。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN, approach } from './lib/khh-grade.mjs';
import { repack } from './patch_ride_third_rail.mjs';

const TABLE = 'const schedules134=', FOOT = 1.5;
const DOWN = (sign) => `-(job.ports.find(p=>p.sign===${sign})?.foot??0)`;
const EDITS = [
  ['foot=min(-.6,g-.6)', DOWN('sign')],
  ['const g=min(-.6,cross(q,x1)-.6)', DOWN('sign')],
  ['out=sign>0?neg(fwdOf(sp)):fwdOf(sp),g=-.6', DOWN('sign')],
  // 洞口裡面頭幾公尺，洞襯的腳也在地面以上：洞襯外側再立一片，往洞內 6 公尺
  ['oq(A(m0.or,g),A(m0.or,m0.H),B(mp.or,g),B(mp.or,mp.H),neg(rightOf(q0)))',
    ';if(g<-.6)for(const [x,n] of [[mp.ol,rightOf(qp)],[mp.or,neg(rightOf(qp))]]){const F=(y,u)=>vertex(point(qp,x,y,sign*u),WALL,.74,2);oq(F(g,0),F(1,0),F(g,6),F(1,6),n)}'],
];
const LEGS = [PLAN.north, PLAN.south].flatMap((zone) => { const list = JSON.stringify(approach(zone)); return Object.entries(zone.portal.legs).map(([leg, sign]) => ({ leg, sign, list })); });

// 從 at 的左括號往後數到對應的右括號
const close = (src, at) => { let i = at + 1, depth = 1; while (depth) { const c = src[i++]; if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') depth--; } return i; };
export const fix = (src) => {
  const from = src.indexOf(TABLE);
  if (from < 0) return src;
  let mine = 0;
  for (const { leg, sign, list } of LEGS) {
    const key = JSON.stringify(leg) + ':', at = src.indexOf(key, from);
    if (at < 0 || at > close(src, from + TABLE.length)) continue;
    const a = at + key.length, b = close(src, a), rows = JSON.parse(src.slice(a, b)), port = rows.flatMap((r) => r.ports).filter((p) => p.sign === sign);
    if (port.length !== 1) throw Error(leg + ' 的洞口不是剛好一個，先看過再改');
    Object.assign(port[0], { approach: JSON.parse(list), foot: FOOT });
    mine++;
    src = src.slice(0, a) + JSON.stringify(rows) + src.slice(b);
  }
  if (mine) for (const [spot, add] of EDITS) {
    if (src.split(spot).length !== 2) throw Error('牆腳的寫法不是剛好一處，先看過再改：' + spot);
    if (!src.includes(spot + add)) src = src.replace(spot, () => spot + add);
  }
  return src;
};
export const patch = (root, write) => repack(root, [['ride/tra/packs', /./]], fix, write);

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_khh.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exitCode = 1;
}
