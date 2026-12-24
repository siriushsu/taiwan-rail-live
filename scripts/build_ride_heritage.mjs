// 老站房的高畫質模型（App「歷史車站」那批）轉成列車與月台視角用的單一檔案。
// 用法：node scripts/build_ride_heritage.mjs <App 的 shared/ar-history> [站房代號…]
// 檔案：4 位元組標頭長度＋JSON 標頭＋頂點、索引、貼圖（WebP）依序接在後面。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ride/runtime/modules/heritage/models');
const [from, ...only] = process.argv.slice(2);
if (!from || !fs.existsSync(from)) throw Error('要給 App 的 shared/ar-history 資料夾');
const IDS = ['guanshan-old', 'shanjia-old', 'beimen-old', 'takao-old'];
const unknown = only.filter(id => !IDS.includes(id));
if (unknown.length) throw Error('沒有這些站房：' + unknown.join('、'));
// 深色漆在 App 是單獨打光看的，放進戶外場景背陽時會全黑：暗部提亮，亮色不動。顏色改存 sRGB，暗部才有足夠的階數
const srgb = x => x <= .0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - .055;
const paint = c => { const L = Math.max(.01, c[0] * .21 + c[1] * .72 + c[2] * .07), k = Math.max(1, (.35 / L) ** .42); return c.map(x => Math.round(srgb(Math.min(1, x * k)) * 255)); };
const SIZE = { c: 1024, n: 512, r: 256 }, QUALITY = { c: 80, n: 84, r: 70 };

for (const id of only.length ? only : IDS) {
  const dir = path.join(from, id, 'hd'), mesh = JSON.parse(fs.readFileSync(path.join(dir, 'mesh.json')));
  const raw = fs.readFileSync(path.join(dir, 'vertices.bin')), v = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  if (v.length !== mesh.vertexCount * 16) throw Error(id + ' 頂點數不符');
  const groups = mesh.groups.filter(g => g.part === 'building'), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const g of groups) for (let i = g.start; i < g.start + g.count; i++) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], v[i * 16 + a]); hi[a] = Math.max(hi[a], v[i * 16 + a]); }
  // 位置 16 位元、法線 8 位元、貼圖座標 32 位元、頂點色 8 位元；一模一樣的頂點只留一份
  const seen = new Map(), P = [], N = [], U = [], C = [], I = [], out = [], files = [];
  const pic = name => { if (!name) return -1; let i = files.indexOf(name); if (i < 0) i = files.push(name) - 1; return i; };
  for (const g of groups) {
    const start = I.length;
    for (let i = g.start; i < g.start + g.count; i++) {
      const o = i * 16, p = [0, 1, 2].map(a => Math.round((v[o + a] - lo[a]) / (hi[a] - lo[a]) * 65535)), n = [3, 4, 5].map(a => Math.round(v[o + a] * 127)), u = [v[o + 6], v[o + 7]], c = paint([v[o + 12], v[o + 13], v[o + 14]]);
      const key = [...p, ...n, u[0].toFixed(4), u[1].toFixed(4), ...c].join();
      let k = seen.get(key);
      if (k === undefined) { k = seen.size; seen.set(key, k); P.push(...p, 0); N.push(...n, 0); U.push(...u); C.push(...c, 255); }
      I.push(k);
    }
    out.push({ surface: g.surface, start, count: I.length - start, base: pic(g.base), normal: pic(g.normal), rough: pic(g.rough), roughness: g.roughness, metal: g.metal, strength: g.strength });
  }
  const wide = seen.size > 65535, blobs = [Buffer.from(new Uint16Array(P).buffer), Buffer.from(new Int8Array(N).buffer), Buffer.from(new Float32Array(U).buffer), Buffer.from(new Uint8Array(C).buffer), Buffer.from((wide ? new Uint32Array(I) : new Uint16Array(I)).buffer)];
  for (const f of files) blobs.push(await sharp(path.join(dir, f)).resize({ width: SIZE[f[0]], height: SIZE[f[0]], fit: 'inside', withoutEnlargement: true }).webp({ quality: QUALITY[f[0]] }).toBuffer());
  let at = 0; const parts = blobs.map(b => { const p = [at, b.length]; at += b.length + (4 - b.length % 4) % 4; return p; });
  const head = Buffer.from(JSON.stringify({ id, vertices: seen.size, indices: I.length, wide, lo, hi, groups: out, parts }));
  const pad = Buffer.alloc((4 - (head.length + 4) % 4) % 4, 32), size = Buffer.alloc(4); size.writeUInt32LE(head.length + pad.length);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, id + '.bin'), Buffer.concat([size, head, pad, ...blobs.flatMap(b => [b, Buffer.alloc((4 - b.length % 4) % 4)])]));
  console.log(id, '頂點', seen.size, '三角形', I.length / 3, '貼圖', files.length, (fs.statSync(path.join(OUT, id + '.bin')).size / 1e6).toFixed(2), 'MB（貼圖', (blobs.slice(5).reduce((s, b) => s + b.length, 0) / 1e6).toFixed(2), 'MB）');
}
