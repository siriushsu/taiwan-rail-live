// 列車視角的街道圖層接點，直接改 ride/ 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
//   一、每建一條路，把路面取樣點交給 window.street90.road()。
//   二、整塊場景建好、要擺原本的 street48 車輛時，先問 window.street90.layer()；它接手就不畫舊的。
//   三、共用的外牆材質只在第一次建立時掛著色器。原本每換一塊場景都重掛一次，
//       把夜景與陽光模組後來加上去的部分蓋掉，材質一重新編譯，窗燈、招牌與側光就消失。
// 模組在 ride/runtime/modules/street/；沒載入或停用時，場景包照原樣畫。
// 用法：node scripts/patch_ride_street.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const I = '[A-Za-z_$][\\w$]*';
// 圖磚建立函式的開頭：從這裡認出群組、位移與離軌距離的變數名
const HEAD = new RegExp(`function ${I}\\((${I}(?:,${I}){7})\\)\\{let\\{east:(${I}),north:(${I}),data:\\[[^\\]]*\\]\\}=(${I}),(${I})=\\2-(${I}),(${I})=(${I})-\\3,`, 'g');
const ROAD = new RegExp(`(${I})&&${I}\\.push\\(\\{path:(${I}),w(?::(${I}))?\\}\\);`, 'g');
const CARS = new RegExp(`(function ${I}\\((${I}),(${I}),(${I}),(${I}),(${I}),(${I})\\)\\{)(if\\(!\\3\\?\\.plots\\?\\.some\\((${I})=>\\9\\.street48\\)\\)return;)`, 'g');

const HOOK = new RegExp(`(let (${I})=${I}\\?\\?=new ${I}\\(\\{\\.\\.\\.${I},map:${I}\\}\\);(?:return )?)\\2\\.userData\\.persist=!0,\\2\\.onBeforeCompile=(${I})=>\\{`, 'g');

export const fix = src => once(street(src));
function once(src) {
  const all = [...src.matchAll(HOOK)];
  if (all.length > 1) throw Error(`共用外牆材質找到 ${all.length} 處，最多 1 處`);
  return src.replace(HOOK, (_, head, m, d) => `${head}${m}.userData.persist=(${m}.userData.persist||0)+1,${m}.onBeforeCompile=${m}.userData.persist>1?${m}.onBeforeCompile:${d}=>{`);
}
function street(src) {
  if (src.includes('street90?.')) return src;
  const cars = [...src.matchAll(CARS)];
  if (!cars.length) return src; // 板南線、松山新店線的包沒有街道圖層
  if (cars.length !== 1) throw Error(`車輛圖層找到 ${cars.length} 處，應該是 1 處`);
  const heads = [...src.matchAll(HEAD)];
  let n = 0;
  src = src.replace(ROAD, (all, bridge, path_, half, at) => {
    const h = heads.filter(h => h.index < at).at(-1);
    if (!h || at - h.index > 4000) throw Error('道路不在圖磚建立函式裡');
    const args = h[1].split(','), [, , , , tile, p, e, m, north] = h;
    if (args[1] !== e || args[2] !== north || args[3] !== tile) throw Error('圖磚建立函式的參數順序不同');
    n++;
    return `${all.slice(0, -1)},globalThis.street90?.road?.(${args[0]},${p},${m},${path_},${half || 'w'},${bridge},${args[5]},${tile});`;
  });
  if (n !== heads.length || !n) throw Error(`道路 ${n} 處、圖磚建立函式 ${heads.length} 處，應該相同`);
  return src.replace(CARS, (_, open, a, b, c, d, e, f, rest) => `${open}if(globalThis.street90?.layer?.(${[a, b, c, d, e, f].join(',')}))return;${rest}`);
}

const sha = s => createHash('sha256').update(s).digest('hex');
export function patch(root, write, fix_ = fix) {
  let changed = 0, total = 0;
  for (const dir of ['ride/packs', 'ride/tra/packs', 'ride/all/packs']) {
    const base = path.join(root, dir), renamed = [];
    for (const f of fs.readdirSync(base).filter(f => f.endsWith('.js')).sort()) {
      total++;
      const file = path.join(base, f), src = fs.readFileSync(file, 'utf8'), hashed = /^[0-9a-f]{64}\.js$/.test(f);
      let out; try { out = fix_(src); } catch (e) { throw Error(`${dir}/${f}：${e.message}`); }
      if (hashed && sha(src) + '.js' !== f) throw Error(`${dir}/${f} 檔名跟內容對不上，先不要改`);
      if (out === src) continue;
      changed++;
      const g = hashed ? sha(out) + '.js' : f;
      if (hashed) renamed.push([f.slice(0, -3), g.slice(0, -3)]);
      if (write) { fs.writeFileSync(path.join(base, g), out); if (g !== f) fs.unlinkSync(file); }
    }
    if (!renamed.length) continue;
    const routes = path.join(base, '../routes.js');
    let text = fs.readFileSync(routes, 'utf8');
    for (const [a, b] of renamed) { if (!text.includes(a)) throw Error(`${dir} 的 routes.js 找不到 ${a}`); text = text.replaceAll(a, b); }
    if (write) fs.writeFileSync(routes, text);
  }
  return { changed, total };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), write = args[0] === '--write';
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_street.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
