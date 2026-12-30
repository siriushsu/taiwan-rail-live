// 產生 ride/runtime/modules/rivers/shore/*.json：沿線細地面圖上畫成水、車包卻還會種樹的地方。
// 小河只有十幾公尺寬，車包種樹只看圖磚 20 公尺一格的地類，河從格點中間穿過去就會種進水裡。
// 這裡把細地面圖的水讀成 2 公尺一格，只留車包擋不到的格子，river93.js 種樹時照這份略過。
// 細地面圖換版才要重跑；圖磚、河水換版不用。輸入相同，輸出就逐位元組相同。
// node scripts/build_ride_shores.mjs <圖磚夾> <素材夾…>　圖磚夾放 E###_N####.bin；素材夾是三個系統的 street/1/<版本>/，要有 cell/ 與 img/
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../ride/runtime/modules/rivers/shore'), [TILES, ...SETS] = process.argv.slice(2);
if (!TILES || !SETS.length) throw Error('要給圖磚夾與素材夾');
const N = 640, SIZE = 424, EDGE = 36; // 一塊圖磚 640 格；一張細地面圖 424 公尺見方，外圈 36 公尺跟隔壁重疊
const GREEN = new Set([2, 3, 4, 5, 6, 13, 14, 27]); // 車包會隨機種草木的地類。其他地類只有圖磚與站間資料點名的那幾棵，逐棵查
const water = (r, g, b) => b > r + 32 && g > r + 28 && b > g - 6 && b < g + 26;
const tiles = new Map();
const at = (X, Y) => {
  const e = Math.floor(X / 1280), n = Math.floor(Y / 1280), id = `E${e}_N${n}`;
  if (!tiles.has(id)) {
    const f = path.join(TILES, id + '.bin');
    const d = fs.existsSync(f) && JSON.parse(zlib.gunzipSync(fs.readFileSync(f)));
    tiles.set(id, d ? { L: d[1], trees: d[4], wet: new Uint8Array(N * N), bits: new Uint8Array(N * N) } : null);
  }
  const t = tiles.get(id), x = X - e * 1280, y = Y - n * 1280;
  return t && { t, k: (x >> 1) + (y >> 1) * N, green: GREEN.has(t.L[Math.round(x / 20) + 65 * Math.round(y / 20)] & 63) };
};

const jobs = SETS.flatMap(d => fs.readdirSync(d + '/cell').filter(f => f.endsWith('.json')).map(f => [d, f.slice(0, -5)]));
sharp.concurrency(1);
let wet = 0, kept = 0, loose = 0;
const total = jobs.length;
await Promise.all(Array.from({ length: 6 }, async () => {
  while (jobs.length) {
    const [dir, id] = jobs.pop(), cell = JSON.parse(fs.readFileSync(`${dir}/cell/${id}.json`));
    if (cell.size !== SIZE) throw Error('細地面圖的尺寸變了 ' + id);
    const { data, info } = await sharp(`${dir}/img/${id}.webp`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const q = info.width / SIZE, wetAt = (x, y) => water(...data.subarray(((y * q | 0) * info.width + (x * q | 0)) * 3, ((y * q | 0) * info.width + (x * q | 0)) * 3 + 3));
    const X0 = Math.floor((cell.X + EDGE) / 2) * 2 + 1, Y0 = Math.floor((cell.Y - SIZE + EDGE) / 2) * 2 + 1; // 往下取，兩張的接縫落在奇數公尺才不會漏一排
    for (let Y = Y0; Y < cell.Y - EDGE; Y += 2) for (let X = X0; X < cell.X + SIZE - EDGE; X += 2) {
      if (!wetAt(X - cell.X, cell.Y - Y)) continue;
      wet++;
      const p = at(X, Y);
      if (p) p.t.wet[p.k] = 1;
      if (p?.green) kept++, p.t.bits[p.k] = 1;
    }
    for (const [x, y] of [...cell.grove ?? [], ...(cell.rural129 ?? []).filter(r => r[2] === 1 || r[2] === 2)]) {
      if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || !wetAt(x, y)) continue;
      const p = at(cell.X + x, cell.Y - y);
      if (p && !p.t.bits[p.k]) loose++, p.t.bits[p.k] = 1;
    }
  }
}));
for (const t of tiles.values()) for (let i = 0; i < (t?.trees.length ?? 0); i += 4) {
  const k = (t.trees[i] * .5 >> 1) + (t.trees[i + 1] * .5 >> 1) * N;
  if (t.wet[k] && !t.bits[k]) loose++, t.bits[k] = 1;
}

// 一塊存成交替的長度：乾、濕、乾、濕……，由西往東、由南往北
const bands = new Map();
for (const [id, t] of [...tiles].sort(([a], [b]) => a < b ? -1 : 1)) {
  if (!t?.bits.includes(1)) continue;
  const runs = [];
  let from = 0;
  for (let k = 1; k <= t.bits.length; k++) if (t.bits[k] !== (runs.length & 1)) { if (k === t.bits.length && !(runs.length & 1)) break; runs.push(k - from); from = k; }
  const n = +id.split('_N')[1] >> 4;
  if (!bands.has(n)) bands.set(n, {});
  bands.get(n)[id] = runs;
}
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/^\d+\.json$/.test(f)) fs.unlinkSync(path.join(OUT, f));
let bytes = 0;
for (const [n, o] of [...bands].sort((a, b) => a[0] - b[0])) { const s = JSON.stringify(o); bytes += s.length; fs.writeFileSync(path.join(OUT, n + '.json'), s); }
console.log(`細地面圖 ${total} 張，水 ${(wet * 4 / 1e6).toFixed(1)} 平方公里，會被種樹的 ${(kept * 4 / 1e6).toFixed(2)} 平方公里、另外點名的植栽 ${loose} 棵；${[...bands.values()].reduce((s, o) => s + Object.keys(o).length, 0)} 塊、${bands.size} 檔、${(bytes / 1024).toFixed(0)} KB`);
