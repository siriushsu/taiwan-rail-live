// 地景圖磚轉成列車視角的地形磚：1280 公尺一格，東向 x、北向 y，建物、道路、樹都在同一個檔。
// 用法：node scripts/ride-sugar/tiles.mjs <地景圖磚夾> <輸出夾> <圖磚 id…>。格式見 scripts/ride-roads/README.md。
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import sharp from 'sharp';
const [from, to, ...ids] = process.argv.slice(2);
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));
fs.mkdirSync(to, { recursive:true });
// 場景自己蓋的站房，圖資那一棟不放：[圖磚, 格內東, 格內北]
const OWN = [['E150_N2048', 521.8, 937.1]]; // 虎尾驛
const inside = (r, x, y) => r.reduce((t, p, i) => { const q = r[(i+1)%r.length]; return (p[1] > y) !== (q[1] > y) && x < p[0]+(y-p[1])/(q[1]-p[1])*(q[0]-p[0]) ? !t : t; }, false);
for (const id of ids) {
  const at = path.join(from, id), terrain = fs.readFileSync(path.join(at, 'terrain.bin'));
  if (terrain.toString('ascii', 0, 4) !== 'RTT1') throw Error(id + ' 地形格式不對');
  const pixels = async name => sharp(path.join(at, name)).removeAlpha().raw().toBuffer();
  const mask = await pixels('mask.png'), land = await pixels('land.png'), H = [], L = [], B = [], R = [], V = [];
  for (let j = 0; j < 65; j++) for (let i = 0; i < 65; i++) {
    const k = 3*((511-Math.min(511, j*8))*512+Math.min(511, i*8));
    H.push(Math.round(terrain.readFloatLE(8+4*(i+65*j))*10));
    L.push(mask[k+1] > 110 ? 0 : land[k] || 1);
  }
  for (const b of read(path.join(at, 'buildings.json'))) {
    const p = b.rings[0];
    if (!p || p.length < 3 || b.h < 2.7 || b.type === 'roof' || OWN.some(o => o[0] === id && inside(p, o[1], o[2]))) continue;
    const row = [Math.round((b.h || 8)*10), parseInt((b.wall || '#d1c9ba').slice(1), 16) || 0xc7bcaf];
    for (let i = 0; i < p.length; i += Math.ceil(p.length/36)) {
      const [x, y] = p[i].map(v => Math.round(v*4));
      if (row.length === 2 || x !== row.at(-2) || y !== row.at(-1)) row.push(x, y);
    }
    if (row[2] === row.at(-2) && row[3] === row.at(-1)) row.length -= 2;
    if (row.length >= 8) B.push(row);
  }
  for (const r of read(path.join(at, 'roads.json')).roads) {
    if (!r.pts || r.pts.length < 2 || r.w < (r.bridge ? 3 : 4)) continue;
    const row = [Math.round((r.w || 5)*10)*(r.bridge ? -1 : 1)];
    for (const [x, y, k] of r.pts) { row.push(Math.round(x*4), Math.round(y*4)); if (r.bridge) row.push(Math.round((k || 0)*10)); }
    R.push(row);
  }
  const trees = fs.readFileSync(path.join(at, 'trees.bin')), stride = 10*Math.max(1, Math.ceil(trees.length/10500));
  for (let k = 0; k+9 < trees.length; k += stride) V.push(Math.round(trees.readUInt16LE(k)/25), Math.round(trees.readUInt16LE(k+2)/25), trees[k+4], trees[k+5]);
  fs.writeFileSync(path.join(to, id+'.bin'), gzipSync(JSON.stringify([H, L, B, R, V]), { level:9 }));
  console.log(id, `高 ${Math.min(...H)/10}～${Math.max(...H)/10}`, `房 ${B.length}`, `路 ${R.length}`, `樹 ${V.length/4}`, `水 ${L.filter(v => !v).length}`);
}
