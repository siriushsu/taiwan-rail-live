// 臺鐵高雄地下段兩端引道、蘇澳路口底下那一段的洞口與擋土牆，直接改 ride/tra/packs 的洞口表（場景包是打包產物，沒有原始碼可重建）。
// 一、洞口列補上 approach（離洞口幾公尺、地面高出軌面多少），畫法沿用臺南引道；數字由 scripts/fixtures/ride-khh-grade.json 算。
// 二、洞口列補上 foot（牆腳再往下幾公尺）。原本牆腳只到軌面下 0.6 公尺，比洞口旁的地面還高，中間有一條縫看得穿；沒寫 foot 的洞口不變。
// 三、蘇澳到蘇澳新在台 9、台 2 戊路口底下的那一小段隧道，原本列在「誤標成隧道的明線」（open134Table）：舊軌面跟路面一樣高，看起來上面沒有路。
//     軌面改到路面下以後還原成隧道，補上洞口列與兩邊路塹的擋土牆；數字在 scripts/fixtures/ride-suao-grade.json。
//     路只比軌面高 7 m，洞襯頂就 7 m，箱頂會凸出路面 1～2 m 變成一道牆：洞口列的 apron（公尺）把兩側改成緩坡接到路面，skin 是坡面與箱頂的顏色。沒寫的洞口不變。
// 用法：node scripts/patch_ride_khh.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 接著要跑 patch_ride_ports.mjs --write（別條線直通進來用的那一份）。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN, SUAO, approach, height } from './lib/khh-grade.mjs';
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
const BANK = 'const ys=xs.map((x,i)=>(i<2?max(dep,cross(q,x)):cross(q,x))+.04)'; // patch_ride_tainan.mjs 也比對這一行，只能在後面加
const ROAD = [
  [/LID=(?!job)([^,]+),/, (_, color) => `LID=job.skin??(${color}),`, 'LID=job.skin??('],
  ['ir:or+.33,H,lid,top:lid+.34}', 'ir:or+.33,H,lid,top:lid+(job.apron?0:.34)}'],
  [' const strips=(q,m)=>{', ' const shoulder=(q,x,d,top)=>{const w=d*job.apron,low=cross(q,x+w)+.04;return [[x+w,low,LID,1],[x+w/2,max((top+low)/2,cross(q,x+w/2)+.04),LID,1],[x,top,LID,1]]}\n const strips=(q,m)=>{'],
  ['  return [L,C1,I1,lidRow,I2,C2,R].map(', '  if(job.apron){L.splice(0,2,...shoulder(q,xl,-1,top));R.splice(0,2,...shoulder(q,xr,1,top).reverse())}\n  return [L,C1,I1,lidRow,I2,C2,R].map('],
  ['if(k===1||k===3||k===5)topQuad(', 'if(k===1||k===3||k===5||job.apron&&k%6===0)topQuad('],
  // 洞口外 12 公尺，牆外地面跟著牆頂一起降下來
  [BANK, BANK + '\n     if(job.apron)ys.forEach((_,i)=>ys[i]+=max(0,m0.top-dep)*(1-f)*(1-i/2))'],
];
const OPEN = 'const open134Table=', { pvi, under: UNDER } = SUAO.yilan, even = (x) => Math.round(x / 2) * 2, near = (x) => Math.round(x * 100) / 100;
// 路塹的擋土牆：[離洞口幾公尺, 地面高出軌面多少]，每 5 m 一筆
const walls = ({ s, top, ground }) => Array.from({ length: Math.round(Math.abs(top - s) / 5) + 1 }, (_, k) => {
  const at = s + Math.sign(top - s) * k * 5, i = Math.max(1, ground.findLastIndex((g) => g[0] < at) + 1), [a, b] = ground.slice(Math.min(i, ground.length - 1) - 1);
  return [k * 5, near(a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, (at - a[0]) / (b[0] - a[0]))) - height(pvi, at))];
});
const ROWS = Object.entries(UNDER.legs).map(([leg, { from, to, stationM, len, nums }]) => {
  const [id, i] = leg.split('/'), raw = [from, to].map((m) => near(m - stationM)), [start, end] = raw.map(even);
  const ports = nums.map((num, k) => ({ num, s: [start, end][k], sign: k ? -1 : 1, dist: end - start, pre: end - start, raw: raw[k], bridge: false, span: 0, apart: 0, method: 'E', lid: 'road', approach: walls(UNDER.walls[num]) }));
  return [leg, [{ id, dir: id.at(-1), i: +i, ...UNDER.row, start, end, stationM, len, ports, from, to }]];
});
const LEGS = [PLAN.north, PLAN.south].flatMap((zone) => { const list = JSON.stringify(approach(zone)); return Object.entries(zone.portal.legs).map(([leg, sign]) => ({ leg, sign, list })); });

// 從 at 的左括號往後數到對應的右括號
const close = (src, at) => { let i = at + 1, depth = 1; while (depth) { const c = src[i++]; if (c === '{' || c === '[') depth++; else if (c === '}' || c === ']') depth--; } return i; };
const edit = (src, name, change) => { const a = src.indexOf(name) + name.length, b = close(src, a), v = JSON.parse(src.slice(a, b)); change(v); return src.slice(0, a) + JSON.stringify(v) + src.slice(b); };
// 洞口列只在宜蘭線自己的兩包，別的包查共用表（patch_ride_ports.mjs）；箱頂的畫法另外改西部幹線北段兩包，直通蘇澳的車從那裡開來
const under = (src) => {
  const mine = src.includes(OPEN + '{"tra-yilan-a":'), from = src.indexOf(TABLE);
  if (!mine && (from < 0 || !src.slice(from, close(src, from + TABLE.length)).includes('"tra-west-north-'))) return src;
  for (const [was, now, done = now] of ROAD) {
    if (src.includes(done)) continue;
    if (src.split(was).length !== (was.exec ? 3 : 2)) throw Error('箱頂的寫法不是剛好一處，先看過再改：' + was);
    src = src.replace(was, now.call ? now : () => now);
  }
  if (!mine) return src;
  src = edit(src, OPEN, (v) => { for (const [, [{ id, from: at }]] of ROWS) v[id] = v[id].filter((x) => x[0] !== at); });
  return edit(src, TABLE, (v) => Object.assign(v, Object.fromEntries(ROWS)));
};
export const fix = (src) => {
  src = under(src);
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
