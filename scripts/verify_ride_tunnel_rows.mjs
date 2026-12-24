#!/usr/bin/env node
// 列車視角：場景包裡寫死高度的隧道列（tun29local），兩端要跟線形的高度一樣。
// 差超過 0.00001 m 場景包就會丟錯，車開到那個站間時車窗停住。改線（realign_ride_lines.mjs）之後一定要跑。
// 用法：node scripts/verify_ride_tunnel_rows.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCab } from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PACKS = ROOT + '/ride/tra/packs/', cab = loadCab(ROOT);
const rows = new Map();
for (const f of fs.readdirSync(PACKS).filter(f => f.endsWith('.js'))) {
  for (const m of fs.readFileSync(PACKS + f, 'utf8').matchAll(/\{"id":"([a-z0-9-]+)","stop":(\d+),"a":(\[[^\]]+\]),"v":(\[[^\]]+\]),"absolute":true/g)) rows.set(m[1] + '/' + m[2] + '@' + m[3].split(',')[0], { id: m[1], stop: +m[2], a: JSON.parse(m[3]), v: JSON.parse(m[4]) });
}
if (!rows.size) { console.error('❌ 場景包裡找不到隧道列，格式可能改了'); process.exit(1); }
let bad = 0;
for (const { id, stop, a, v } of rows.values()) {
  const L = cab.line(id), A = L.stations[stop], B = L.stations[stop + 1], span = B.s - A.s, h = r => L.at(A.s + r)[2];
  // 跟場景包的 trip.at 同一條式子：前後 6 m 取一點平滑
  const at = r => { const u = h(r); return u + (h(r - 6) + h(r + 6) - 2 * u) * Math.min(1, Math.abs(r) / 10, Math.abs(r - span) / 10) * .25; };
  const off = [at(a[0]) - v[0], at(a.at(-1)) - v.at(-1)];
  if (a.at(-1) > span || off.some(d => !(Math.abs(d) < .00001))) { bad++; console.log(`❌ ${id} ${A.name}→${B.name}：兩端差 ${off.map(d => (d * 1000).toFixed(3) + ' mm').join('、')}`); }
}
console.log(`${bad ? '❌' : '✅'} 隧道列 ${rows.size} 條，${bad} 條跟線形對不上`);
process.exit(bad ? 1 : 0);
