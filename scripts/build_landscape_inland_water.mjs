// 產生 landscape-web/inland-water.png：全台每 640 公尺一點，離闊海多遠。0＝海，255＝離闊海 2.2 公里以上。
// 圖磚的海岸線會沿河道往內陸畫（淡水河到關渡、蘭陽溪到噶瑪蘭大橋），河口段因此被當成海；river-water.mjs 靠這張圖把那幾段改畫成河。
// 用法：node scripts/build_landscape_inland_water.mjs [圖磚網址]
import { deflateSync, inflateSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const BASE = process.argv[2] || 'https://tiles.railisland.tw/';
const BOX = [138240, 2414080, 358400, 2803200], CELL = 640;   // TM2：西、南、東、北
const OPEN = 900, FROM = 400, TO = 2200;                      // 離岸超過 OPEN 才算闊海；離闊海的岸線 FROM～TO 公尺之間由海漸變成河
// 商港有自己的水色，不當成河
const PORTS = [[323500, 2780000, 327500, 2785000], [283500, 2780500, 289800, 2786500], [196500, 2678500, 206000, 2690500], [162000, 2626500, 169500, 2637500], [173000, 2492500, 182600, 2502600], [334500, 2718500, 339500, 2723000]];

const get = async p => { const r = await fetch(BASE + p); if (!r.ok) throw Error(p + ' ' + r.status); return Buffer.from(await r.arrayBuffer()); };
function pixels(png) {   // 8 位元 RGB、不交錯
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), idat = [];
  if (png[24] !== 8 || png[25] !== 2 || png[28]) throw Error('遮罩格式不是 8 位元 RGB');
  for (let p = 33; p < png.length;) { const n = png.readUInt32BE(p); if (png.toString('latin1', p + 4, p + 8) === 'IDAT') idat.push(png.subarray(p + 8, p + 8 + n)); p += n + 12; }
  const raw = inflateSync(Buffer.concat(idat)), s = w * 3, out = Buffer.alloc(s * h);
  for (let y = 0; y < h; y++) for (let x = 0, f = raw[y * (s + 1)]; x < s; x++) {
    const a = x > 2 ? out[y * s + x - 3] : 0, b = y ? out[(y - 1) * s + x] : 0, c = x > 2 && y ? out[(y - 1) * s + x - 3] : 0, p = a + b - c;
    const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
    out[y * s + x] = raw[y * (s + 1) + 1 + x] + [0, a, b, a + b >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
  }
  return { w, h, out };
}
const level = JSON.parse(await get('index.json')).farLod.levels['2'], M = level.blockM, mpp = level.maskMpp;
const x0 = Math.floor(BOX[0] / M) * M, y0 = Math.floor(BOX[1] / M) * M, W = Math.ceil((BOX[2] - x0) / M) * M / mpp, H = Math.ceil((BOX[3] - y0) / M) * M / mpp;
const land = new Uint8Array(W * H), ids = Object.keys(level.blocks);
for (let i = 0; i < ids.length; i += 8) await Promise.all(ids.slice(i, i + 8).map(async id => {
  const [bx, by] = id.slice(1).split('_').map(v => v * M), ox = (bx - x0) / mpp, oy = (by - y0) / mpp;
  if (ox < 0 || oy < 0 || ox >= W || oy >= H) return;
  const { w, h, out } = pixels(await get(`${level.dir}/${id}/mask.png`));
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) land[(oy + h - 1 - r) * W + ox + c] = out[(r * w + c) * 3 + 2] <= 128;
}));
function distance(seed) {
  const d = new Float32Array(W * H), a = mpp, g = mpp * Math.SQRT2;
  for (let i = 0; i < d.length; i++) d[i] = seed(i) ? 0 : 1e9;
  for (const s of [1, -1]) for (let k = 0; k < d.length; k++) {
    const i = s > 0 ? k : d.length - 1 - k, x = i % W, back = s > 0 ? x > 0 : x < W - 1, front = s > 0 ? x < W - 1 : x > 0, up = i - s * W;
    if (back) d[i] = Math.min(d[i], d[i - s] + a);
    if (up >= 0 && up < d.length) d[i] = Math.min(d[i], d[up] + a, back ? d[up - s] + g : 1e9, front ? d[up + s] + g : 1e9);
  }
  return d;
}
const shore = distance(i => land[i]), sea = distance(i => shore[i] > OPEN);
const w = (BOX[2] - BOX[0]) / CELL, h = (BOX[3] - BOX[1]) / CELL, rows = Buffer.alloc((w + 1) * h);
for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
  const e = BOX[0] + (c + .5) * CELL, n = BOX[3] - (r + .5) * CELL, t = Math.min(1, Math.max(0, (sea[Math.floor((n - y0) / mpp) * W + Math.floor((e - x0) / mpp)] - OPEN - FROM) / (TO - FROM)));
  if (!PORTS.some(p => e > p[0] && n > p[1] && e < p[2] && n < p[3])) rows[r * (w + 1) + 1 + c] = Math.round(255 * t * t * (3 - 2 * t));
}
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
const chunk = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, -4)), data.length + 8); return b; };
const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
writeFileSync(new URL('../landscape-web/inland-water.png', import.meta.url), png);
console.log(`${w}×${h} 點，${png.length} bytes`);
