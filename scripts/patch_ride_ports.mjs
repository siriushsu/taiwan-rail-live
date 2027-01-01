// 直通車跨線時沿用起站那條線的場景包，包裡只有自己那條線的隧道洞口、洞頂山體；開進別條線，隧道就變成一根浮著的管子。
//   一、把各包的表集合成一份 ride/tra/runtime/modules/tunnel/ports.js（進別條線時才下載，見 ride/tra/runtime/trip/ports.mjs）。
//   二、場景包查不到自己的表時改查那一份（場景包是打包產物，沒有原始碼可重建，直接改 ride/tra/packs）。
// 六家、成追、沙崙三包沒有畫洞口的程式，不在範圍內。
// 用法：node scripts/patch_ride_ports.mjs [--write]   不加 --write 只檢查：表不齊、或有包還沒接就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { repack } from './patch_ride_third_rail.mjs';

const OUT = 'ride/tra/runtime/modules/tunnel/ports.js', HEAD = 'globalThis.ports134=';
const GET = '(!(globalThis.b7?.applied?.length>0))return schedules134[k];const m=t.sched134g90??={};return m[k]??=schedules134[k]?.map(';
const SHARED = '(schedules134[k]??globalThis.ports134?.rows[k])';
const EDITS = [
  [GET, GET.replaceAll('schedules134[k]', SHARED)],
  ['new Map(twin134[key]||[])', 'new Map(twin134[key]||globalThis.ports134?.twins[key]||[])'],
  ["schedules134[trip.id+'/'+trip.i]", "(schedules134[trip.id+'/'+trip.i]??globalThis.ports134?.plain(trip.id+'/'+trip.i))"],
];
const RAILS = 'globalThis.curve90.physical(t,n):t;', OPEN = 't=globalThis.ports134?.open(n,t)??t;';
const count = (s, x) => s.split(x).length - 1;

function table(src, name) {
  const at = src.indexOf(name + '={');
  if (at < 0) return {};
  const from = at + name.length + 1; let i = from + 1, depth = 1;
  while (depth) { const c = src[i++]; if (c === '{') depth++; else if (c === '}') depth--; }
  return JSON.parse(src.slice(from, i));
}
// 同一段在上下行兩包裡偶爾不同，取跑那個方向的那一包
export function collect(root) {
  const w = {}; new Function('window', 'globalThis', fs.readFileSync(path.join(root, 'ride/tra/routes.js'), 'utf8'))(w, w);
  const rows = {}, twins = {}, open = {};
  for (const [id, { pack }] of Object.entries(w.rideRoutes.routes).sort(([a], [b]) => a < b ? -1 : 1)) {
    const src = fs.readFileSync(path.join(root, 'ride/tra/packs', pack + '.js'), 'utf8'), mine = ([k]) => k.split('/')[0] === id;
    for (const [k, list] of Object.entries(table(src, 'const schedules134')).filter(mine)) rows[k] = list.map(j => j.ports ? j : portals(j));
    Object.assign(twins, Object.fromEntries(Object.entries(table(src, 'twin134')).filter(mine)));
    Object.assign(open, Object.fromEntries(Object.entries(table(src, 'open134Table')).filter(mine).map(([k, v]) => [k, v.map(x => x.slice(0, 2))])));
  }
  return { rows, twins, open };
}
// 平溪線的表只有起迄，補成跟別條線一樣有兩個洞口的寫法
const portals = j => ({ ...j, n: j.n + 9000, tunnel: j.n + 9000, flat: null, full: true,
  ports: [[1, j.start], [-1, j.end]].map(([sign, s], k) => ({ num: 18000 + j.n * 2 + k, s, sign, dist: j.end - j.start, span: 0, method: 'D', lid: 'green' })) });

export const fix = src => {
  if (!src.includes('const schedules134={')) return src;
  let n = 0;
  for (const [from, to] of EDITS) { src = src.replaceAll(to, () => from); n += count(src, from); src = src.replaceAll(from, () => to); }
  if (!n) throw Error('找不到讀洞口表的地方，先看過再改');
  if (count(src, RAILS) !== 1) throw Error('股道資料的接點不是剛好一處，先看過再改');
  return src.includes(RAILS + OPEN) ? src : src.replace(RAILS, () => RAILS + OPEN);
};

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_ports.mjs [--write]'); process.exit(2); }
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), file = path.join(root, OUT);
  const data = collect(root), text = HEAD + JSON.stringify(data) + ';\n', stale = !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text;
  if (write && stale) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
  const { changed, total } = repack(root, [['ride/tra/packs', /./]], fix, write);
  console.log(`洞口表 ${Object.keys(data.rows).length} 段${stale ? (write ? '（已重寫）' : '（跟場景包不一致）') : ''}；${write ? '已改' : '還沒接'} ${changed} 包，共 ${total} 包`);
  if (!write && (changed || stale)) process.exitCode = 1;
}
