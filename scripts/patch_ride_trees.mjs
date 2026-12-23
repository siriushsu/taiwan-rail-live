// 列車視角兩處樹木修正，直接改 ride/ 底下的場景包（場景包是打包產物，沒有原始碼可重建）。
//   一、軌道在隧道裡、山坡高出軌面 12 公尺以上：照常種樹，不再沿軌道空出兩條草皮帶。
//   二、山洞周圍的樹不再依「整塊 2 公里」的預算抽稀：換塊前後同一個山洞一樣密，樹不會突然變多。
//       每個山洞本來就有棵數上限（layer134 的 limit），看不到的山洞也不畫（batch134 逐洞剔除），所以不需要整塊的預算。
// 用法：node scripts/patch_ride_trees.mjs [--write]   不加 --write 只檢查：有包還沒改就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const I = '[A-Za-z_$][\\w$]*';
const NEAR = new RegExp(`(let (${I})=${I}\\(${I},${I},${I}\\);if\\(\\2<\\.66\\|\\|(${I})<54&&\\(\\3=(${I})\\.pier\\([^()]*,!0\\),\\3<\\(${I}\\?4\\.85:7\\.65\\)\\+${I}\\*1\\.28)\\)\\)return;`, 'g');
const NEAR_DONE = /&&!\(\(q\)=>q&&q\[3\]===2&&q\[2\]!=null&&/;
// 抽稀整段換掉。舊版那段在每個包裡逐字相同，所以前後都用固定句子切。
const THIN = '// 沒超過預算時一棵不少、種的順序與種子都跟原本相同（畫面與原版一致）。', NEXT = 'function layer134(';
const PLANT = `// 山洞周圍的樹一律種滿。棵數上限由各山洞自己管（layer134 的 limit），看不到的山洞不畫（batch134）。
// 不可以再依整塊 2 公里的總量抽稀：換塊時同一個山洞的疏密會變，樹就突然冒出來。
function plant134(trip,land,layers,summary){
 const {Grove}=trip.kit134,low=trip.style.low
 let canopy=0,kept=0
 for(const t of layers){
  for(const m of t.forest){land.remove(m);m.geometry.dispose()}
  t.forest=[]
  if(!t.calls?.length)continue
  const g=new Grove(low),old=land.children.length
  for(const [k,a] of t.calls)k===0?g.plant(...a):g.herb(...a)
  kept+=t.calls.length
  g.add(land)
  t.forest=land.children.slice(old)
  for(const m of t.forest){m.name='grove134';m.layers.set(28)}
  t.summary.canopy=t.forest.reduce((n,o)=>n+o.geometry.index.count/3,0);canopy+=t.summary.canopy
 }
 summary.canopy=canopy;summary.trees=kept
}
`;

export function fix(src) {
  if (!NEAR_DONE.test(src)) {
    let n = 0;
    src = src.replace(NEAR, (_, head, ground, dist, near) => {
      n++;
      return `${head}&&!((q)=>q&&q[3]===2&&q[2]!=null&&${ground}>q[2]+12&&(${dist}=80))(${near}.p90())))return;`;
    });
    if (n !== 1) throw Error(`種樹避開軌道的規則找到 ${n} 處，應該是 1 處`);
  }
  if (src.includes('function plant134(') && !src.includes(PLANT)) {
    const from = src.indexOf(THIN), to = src.indexOf(NEXT, from);
    if (from < 0 || to < 0 || src.indexOf(THIN, from + 1) >= 0 || src.slice(from, to).split('\nfunction ').length !== 2) throw Error('抽稀規則跟預期不同，先看過再改');
    src = src.slice(0, from) + PLANT + src.slice(to);
  }
  return src;
}

const sha = s => createHash('sha256').update(s).digest('hex');
export function patch(root, write) {
  let changed = 0, total = 0;
  for (const dir of ['ride/packs', 'ride/tra/packs', 'ride/all/packs']) {
    const base = path.join(root, dir), renamed = [];
    for (const f of fs.readdirSync(base).filter(f => f.endsWith('.js')).sort()) {
      total++;
      const file = path.join(base, f), src = fs.readFileSync(file, 'utf8'), out = fix(src), hashed = /^[0-9a-f]{64}\.js$/.test(f);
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
  if (args.length > 1 || (args.length && !write)) { console.error('用法：node scripts/patch_ride_trees.mjs [--write]'); process.exit(2); }
  const { changed, total } = patch(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), write);
  console.log(`${write ? '已改' : '還沒改'} ${changed} 包，共 ${total} 包`);
  if (!write && changed) process.exit(1);
}
