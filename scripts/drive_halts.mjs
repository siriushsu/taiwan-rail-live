// 數官方班表：每條線、每款車經過每一站幾班、停幾班。build_drive_services.mjs 用它產生 halts.json，check_drive_halts.mjs 用它核對。
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

globalThis.fetch = async (url) => {
  const file = String(url).startsWith('file:') ? fileURLToPath(String(url).split('?')[0]) : null;
  return file && fs.existsSync(file) ? new Response(fs.readFileSync(file)) : new Response(null, { status: 404 });
};
const { loadLines } = await import('../drive/core/lines.js'), { listServices } = await import('../drive/core/services.js');
const days = (name) => Object.keys(JSON.parse(fs.readFileSync(new URL(`../data/${name}_schedule_dense.json`, import.meta.url))).dates ?? {});
// 莒光號與環島之星在班次裡用的是車頭的代號，分開數
const NAMED = { 莒光: 'juguang', 環島之星: null };

/** { 路線: { 車款: { 站名: [停幾班, 經過幾班] } } }，照車窗的站序排 */
export async function tally() {
  const tra = days('tra'), week = tra.slice(0, 7), on = { tra, thsr: days('thsr'), afr: week, tymc: week }, out = {};
  for (const { dirs } of await loadLines()) {
    const line = dirs[0].id.replace(/-[ab]$/, ''), cars = {};
    for (const dir of dirs) for (const date of on[line.split('-')[0]] ?? []) for (const s of await listServices({ dirId: dir.id, date })) {
      const type = Array.isArray(s.type) ? s.type[0] : s.type, car = type in NAMED ? NAMED[type] : s.vehicleId;
      if (!car || line === 'afr-zhushan') continue;   // 對高岳官方停不停沒查到，祝山線不算
      const mine = s.legs.filter((l) => l.dirId === dir.id), before = s.legs[s.legs.indexOf(mine[0]) - 1], row = cars[car] ??= Object.fromEntries(dirs[0].stations.map((x) => [x.name, [0, 0]]));
      const pass = (name, stop) => { row[name][1]++; if (stop) row[name][0]++; };
      pass(mine[0].from, !before || before.stops);
      for (const l of mine) pass(l.to, l.stops);
    }
    for (const row of Object.values(cars)) for (const name of Object.keys(row)) if (!row[name][1]) delete row[name];
    if (Object.keys(cars).length) out[line] = cars;
  }
  return out;
}
