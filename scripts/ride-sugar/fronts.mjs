// 沿線建物的用途、屋頂與臨街店面：地景圖磚的建物屬性轉成列車視角的外牆檔，一塊地景格一檔。
// 用法：node scripts/ride-sugar/fronts.mjs <地景圖磚夾> <列車視角地形磚夾> <路線檔.js> <輸出夾> <圖磚 id…>
// 每棟一列，順序跟地形磚的建物相同：[樓層是否推估, 用途, 屋頂, 屋頂色, 地標, 臨街的牆, 各牆店面款式]。只寫離軌道 320 公尺內的。
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import sharp from 'sharp';

const [land, tiles, line, out, ...ids] = process.argv.slice(2), S = 1280, NEAR = 320;
const read = f => JSON.parse(fs.readFileSync(f, 'utf8')), w = {};
new Function('window', fs.readFileSync(line, 'utf8'))(w);
const rail = Object.values(w)[0], classes = read(path.join(land, 'land-index.json')).classes;
fs.mkdirSync(out, { recursive:true });
// 跟場景包挑外牆樣式同一個算法，兩邊要選到同一批牆
const seed = (a, b, i) => {
  let n = Math.imul(a*4|0, 73856093)^Math.imul(b*4|0, 19349663)^Math.imul(i, 3432918353);
  n = Math.imul(n^n>>>15, 2246822519);
  return (n^n>>>13)>>>0;
};
const area = r => r.reduce((s, p, k) => { const q = r[(k+1)%r.length]; return s+p[0]*q[1]-q[0]*p[1]; }, 0)/2;

const all = [], edges = new Map();
const edge = (a, b, r, wall) => {
  if (a[0] === b[0] && a[1] === b[1]) return;
  for (let i = Math.floor(Math.min(a[0], b[0])/32); i <= Math.floor(Math.max(a[0], b[0])/32); i++) for (let j = Math.floor(Math.min(a[1], b[1])/32); j <= Math.floor(Math.max(a[1], b[1])/32); j++) {
    const k = i*1e6+j; if (!edges.has(k)) edges.set(k, []);
    edges.get(k).push({ a, b, r, wall });
  }
};
for (const id of ids) {
  const at = path.join(land, id), [E, N] = id.match(/\d+/g).map(v => +v*S), rows = JSON.parse(gunzipSync(fs.readFileSync(path.join(tiles, id+'.bin'))))[2];
  const kept = read(path.join(at, 'buildings.json')).filter(b => b.rings[0]?.length >= 3 && b.h >= 2.7 && b.type !== 'roof');
  const cls = await sharp(path.join(at, 'land.png')).removeAlpha().raw().toBuffer(), list = [];
  let k = 0;
  for (const row of rows) {
    const ring = []; for (let i = 2; i < row.length; i += 2) ring.push([E+row[i]/4, N+row[i+1]/4]);
    // 頂點太少的房子沒寫進地形磚，往後找到對得上的那一棟
    while (k < kept.length && !(Math.abs(Math.round(kept[k].rings[0][0][0]*4)-row[2]) < 1 && Math.abs(Math.round(kept[k].rings[0][0][1]*4)-row[3]) < 1)) k++;
    if (k === kept.length) throw Error(`${id} 第 ${list.length} 棟對不上`);
    list.push({ row, ring, b:kept[k++] });
    ring.forEach((p, i) => edge(p, ring[(i+1)%ring.length], 0, true));
  }
  for (const r of read(path.join(at, 'roads.json')).roads) if (r.pts && !r.bridge && r.cls && !['unknown', 'motorway', 'trunk', 'steps', 'cycleway'].includes(r.cls))
    for (let i = 1; i < r.pts.length; i++) edge([E+r.pts[i-1][0], N+r.pts[i-1][1]], [E+r.pts[i][0], N+r.pts[i][1]], Math.min(9, r.w*.5), false);
  all.push({ id, E, N, list, cls });
}
// 牆心往外 16 公尺內先碰到路、中間沒有別棟擋住，才算臨街
function street(a, b) {
  const len = Math.hypot(b[0]-a[0], b[1]-a[1]); if (len < 4.8 || len > 34) return false;
  const x = (a[0]+b[0])/2, y = (a[1]+b[1])/2, X = (b[1]-a[1])/len, Y = (a[0]-b[0])/len;
  let road = 1/0, wall = 1/0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of edges.get((Math.floor(x/32)+i)*1e6+Math.floor(y/32)+j) || []) {
    const dx = s.b[0]-s.a[0], dy = s.b[1]-s.a[1], D = X*dy-Y*dx; if (Math.abs(D) < 1e-8) continue;
    const u = s.a[0]-x, v = s.a[1]-y, f = (u*Y-v*X)/D; if (f < 0 || f > 1) continue;
    const d = (u*dy-v*dx)/D; if (d < .13) continue;
    if (s.wall) wall = Math.min(wall, d); else road = Math.min(road, d-s.r);
  }
  return road < wall && road <= 16;
}
const signs = [], sizes = {}, kinds = {};
for (const { id, E, N, list, cls } of all) {
  const rows = { n:list.length };
  list.forEach(({ row, ring, b }, j) => {
    if (!ring.some(([x, y]) => rail.some(p => Math.hypot(p[0]-x, p[1]-y) <= NEAR))) return;
    const cx = ring.reduce((s, p) => s+p[0], 0)/ring.length-E, cy = ring.reduce((s, p) => s+p[1], 0)/ring.length-N, px = v => Math.min(511, Math.max(0, Math.floor(v*.4)));
    const use = classes[cls[3*((511-px(cy))*512+px(cx))]&63], m2 = Math.abs(area(ring));
    // 圖資沒寫用途的大房子：工業用地 150、農地 300 平方公尺以上當鐵皮廠房
    const shed = ['townhouse', 'apartment'].includes(b.type) && (use === 'industrial' && m2 >= 150 || use === 'farmland' && m2 >= 300);
    const type = shed ? 'factory' : b.type ?? 'unknown', meta = rows[j] = [b.floorsFrom === 'estimate', type, shed ? 'metal' : b.roof ?? 'flat', /^#[0-9a-f]{6}$/i.test(b.rc || '') && !shed ? parseInt(b.rc.slice(1), 16) : null, !!b.mark];
    kinds[type] = (kinds[type] || 0)+1;
    if (!['townhouse', 'apartment'].includes(type) || meta[4]) return;
    // 場景包裡的牆序：外環在（東, 南）座標走逆時針
    const loop = ring.map(p => p); if (area(loop) > 0) loop.reverse();
    const faces = loop.map((_, i) => i).filter(i => street(loop[(i+1)%loop.length], loop[i])); if (!faces.length) return;
    const n0 = seed(E+row[2]/4, N+row[3]/4, row.length); let shops = 0;
    meta.push(faces, faces.map(i => {
      if (((n0>>>4)+3*i)%10 >= 7 || shops >= 2) return '';
      const a = loop[i], o = loop[(i+1)%loop.length], len = Math.hypot(a[0]-o[0], a[1]-o[1]), n = Math.min(4, Math.max(1, Math.round(len/7)));
      shops++;
      return Array.from({ length:n }, (_, q) => {
        const x = o[0]+(a[0]-o[0])*(q+.5)/n, y = o[1]+(a[1]-o[1])*(q+.5)/n, near = new Set(signs.filter(s => Math.hypot(s.x-x, s.y-y) < 40).map(s => s.slot));
        let slot = seed(x, y, q)%24; for (let g = 0; g < 24 && near.has(slot); g++) slot = (slot+7)%24;
        signs.push({ x, y, slot }); return slot.toString(36);
      }).join('');
    }));
  });
  if (Object.keys(rows).length < 2) continue;
  const bytes = gzipSync(JSON.stringify(rows), { level:9 });
  fs.writeFileSync(path.join(out, id+'.bin'), bytes); sizes[id] = bytes.length;
}
console.log(kinds, `店面 ${signs.length}`); console.log(JSON.stringify(sizes));
