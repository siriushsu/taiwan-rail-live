// 產生 ride/tra/runtime/modules/street/gates.js：場景包漏了標誌、但真的有路跨過去的台鐵平交道。
// 街道模組只把有標誌的地方當平交道，漏掉的馬路到軌道邊就斷；它會照這份補上路面、柵欄與交叉板。
// 平交道位置照開列車的官方里程（drive/data/track），路照街道圖磚。換圖磚或場景包之後重跑。
// node scripts/build_ride_gates.mjs <圖磚快取夾> [list]　list：只列出來，不寫檔
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [CACHE, LIST] = process.argv.slice(2);
if (!CACHE) throw Error('要給圖磚快取夾');
const TILES = 'https://tiles.railisland.tw/' + fs.readFileSync(`${ROOT}/ride/all/assets.js`, 'utf8').match(/street\/1\/roads-\w+\//)[0];
const NEAR = 32, SPAN = 25; // NEAR：標誌多近算有標誌，跟 street.js 的 real 相同；SPAN：路離官方位置多遠之內算同一處

const tiles = new Map();
async function roads(id) { // 一塊街道圖磚的路；沒有圖磚的地方回空的
  if (tiles.has(id)) return tiles.get(id);
  const url = `${TILES}tile/${id}.bin`, file = path.join(CACHE, url.slice(8).replace(/[^\w.-]+/g, '_'));
  if (!fs.existsSync(file)) {
    const r = await fetch(url);
    if (!r.ok && r.status !== 404) throw Error(`${r.status} ${url}`);
    fs.writeFileSync(file, r.ok ? Buffer.from(await r.arrayBuffer()) : '');
  }
  const b = fs.readFileSync(file), list = b[0] === 31 ? JSON.parse(zlib.gunzipSync(b))[3] : [];
  tiles.set(id, list);
  return list;
}

// 場景包裡的平交道標誌（markers129，第一欄是 1 的）
const marks = [];
for (const file of fs.readdirSync(`${ROOT}/ride/tra/packs`)) {
  const s = fs.readFileSync(`${ROOT}/ride/tra/packs/${file}`, 'utf8'), name = /markers129=([\w$]+)\[/.exec(s)?.[1], from = name ? s.indexOf(`${name}={`) : -1;
  if (from < 0) continue;
  const a = s.indexOf('{', from);
  let b = a, deep = 0;
  do deep += s[b] === '{' ? 1 : s[b] === '}' ? -1 : 0; while (deep && ++b);
  for (const [key, list] of Object.entries(vm.runInNewContext(`(${s.slice(a, b + 1)})`))) {
    const [i, j] = key.slice(1).split('_').map(Number);
    for (const [kind, x, y] of list) if (kind === 1) marks.push([302344 + i * 352 + x, 2774152 + j * 352 - y]);
  }
}
if (marks.length < 300) throw Error(`標誌只讀到 ${marks.length} 個，場景包的寫法換了`);

const gates = [];
let all = 0, bare = 0;
for (const file of fs.readdirSync(`${ROOT}/drive/data/track`).filter(f => /^tra-.*-a\.json$/.test(f))) {
  const line = file.slice(0, -5), P = JSON.parse(fs.readFileSync(`${ROOT}/ride/tra/runtime/lines/${line}.js`, 'utf8').replace(/^window\.railPath=/, '').replace(/;\s*$/, ''));
  for (const {m, name} of JSON.parse(fs.readFileSync(`${ROOT}/drive/data/track/${file}`, 'utf8')).crossings ?? []) {
    let i = 0;
    while (i < P.length - 2 && P[i + 1][3] < m) i++;
    const f = (m - P[i][3]) / (P[i + 1][3] - P[i][3]), x = P[i][0] + f * (P[i + 1][0] - P[i][0]), y = P[i][1] + f * (P[i + 1][1] - P[i][1]);
    all++;
    if (marks.some(([a, b]) => Math.hypot(a - x, b - y) < NEAR)) continue;
    bare++;
    const [ax, ay] = P[Math.max(0, i - 1)], [bx, by] = P[Math.min(P.length - 1, i + 2)], l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l;
    let best = Infinity;
    for (const e of [-1, 0, 1]) for (const n of [-1, 0, 1]) {
      const E = Math.floor(x / 1280) + e, N = Math.floor(y / 1280) + n;
      for (const row of await roads(`E${E}_N${N}`)) {
        const c = row[0] < 0 ? 3 : 2;
        if (c === 3 && row.some((v, k) => k && k % 3 === 0 && v >= 12)) continue; // 真的架空的橋
        for (let k = 1 + c; k + 1 < row.length; k += c) {
          const [[p, q], [r, s]] = [k - c, k].map(j => [E * 1280 + row[j] * .25 - x, N * 1280 + row[j + 1] * .25 - y]).map(([a, b]) => [a * ux + b * uy, a * uy - b * ux]);
          if (q * s > 0) continue;
          const at = p + (r - p) * q / (q - s || 1);
          if (Math.abs(at) < SPAN && Math.abs(at) < Math.abs(best)) best = at;
        }
      }
    }
    if (LIST) console.log(line, m, name, best === Infinity ? '沒有路跨過' : `路在 ${best.toFixed(1)} 公尺`);
    if (best === Infinity) continue;
    const g = [+(x + ux * best).toFixed(1), +(y + uy * best).toFixed(1)];
    if (!gates.some(([a, b]) => Math.hypot(a - g[0], b - g[1]) < 12)) gates.push(g); // 兩條線並行的地方同一處會列兩次
  }
}
console.log(`官方平交道 ${all} 處，沒標誌 ${bare} 處，補 ${gates.length} 處`);
if (!LIST) {
  const out = `${ROOT}/ride/tra/runtime/modules/street/gates.js`;
  fs.mkdirSync(path.dirname(out), {recursive: true});
  fs.writeFileSync(out, `// 由 scripts/build_ride_gates.mjs 產生，不要手改。\nwindow.streetGates = ${JSON.stringify(gates)};\n`);
}
