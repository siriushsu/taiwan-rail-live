#!/usr/bin/env node
// 停放車的位置檢查：每一處在兩個方向的車窗裡，車輪下都要有畫出來的股道、離行車的股道夠遠、模型檔都在。
//   node scripts/verify_ride_parked.mjs [--list]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {plain} from './lib/parked-cars.mjs';
import {loadCab, loadPlatforms, readYards, readMapYards} from './lib/ride-map-yards.mjs';
const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..'), DIR = ROOT + '/ride/runtime/modules/parked/', args = process.argv.slice(2);
const box = vm.createContext({}); vm.runInContext(fs.readFileSync(DIR + 'sites.js', 'utf8'), box); const {sites, pool, forms} = box.rideParked;
async function check(ids) {
  const cab = loadCab(ROOT), scene = loadPlatforms(ROOT, {scene: true}), yards = {yards1221: readYards(ROOT), yardsMap: readMapYards(ROOT + '/ride/tra/yards-map.js')}, out = [];
  for (const id of ids) { const n = cab.line(id).stations.length; for (let i = 0; i < n - 1; i++) {
    const {trip} = scene(id, i, yards), o = trip.position(0), P = []; for (let s = -260; s <= trip.length + 260; s += 10) { const p = trip.position(s); if (p) P.push([s, p[0], p[1]]); }
    for (const q of sites) {
      const pts = []; for (let k = 1; k < q.line.length; k++) { const [a, b] = q.line[k - 1], [c, d] = q.line[k], l = Math.hypot(c - a, d - b), m = Math.max(1, Math.ceil(l / 6)); for (let j = k > 1 ? 1 : 0; j <= m; j++) pts.push([a + (c - a) * j / m, b + (d - b) * j / m]); }
      let seen = 0, off = 0, tight = 99; for (const e of pts) {
        let best = null, dd = 1e9; for (const p of P) { const v = Math.hypot(p[1] - e[0], p[2] - e[1]); if (v < dd) { dd = v; best = p[0]; } } if (dd > 85 || best <= -260 || best >= trip.length + 260) continue;
        let s = best; for (let h = 5; h > .2; h /= 2) for (const t of [s - h, s + h]) { const p = trip.position(t), v = p ? Math.hypot(p[0] - e[0], p[1] - e[1]) : 1e9; if (v < dd) { dd = v; s = t; } }
        const c = trip.style.crossSection(s), x = e[0] - o[0], z = o[1] - e[1], rails = [...(trip.style.neighbors(s, c) || []).filter(r => r.type.gauge === 1067 || r.type.gauge == null).map(r => [r.x, r.z]), ...(trip.yardRails1221?.(s, c) || []).map(r => [c.x + r.delta * c.cs, c.z - r.delta * c.sn])]; seen++; off = Math.max(off, Math.min(99, ...rails.map(r => Math.hypot(r[0] - x, r[1] - z)))); tight = Math.min(tight, dd);
      }
      if (seen > 2) out.push([q.id, id + '/' + i, +(seen / pts.length).toFixed(2), +off.toFixed(2), +tight.toFixed(2)]);
    } } }
  return out;
}
const at = args.indexOf('--part'); if (at >= 0) { const s = JSON.stringify(await check(args[at + 1].split(','))); await new Promise(ok => process.stdout.write(s, ok)); process.exit(0); }
let bad = 0; const red = s => { bad++; console.log('紅 ' + s); };
for (const c of new Set([...pool.flatMap(p => [...p.cars.filter(c => c !== '+'), ...p.fill || []]), ...sites.flatMap(s => s.cars || [])].map(plain))) if (!fs.existsSync(forms[c] ? `${ROOT}/ride/tra/runtime/modules/outside/forms/${forms[c][0]}.bin` : DIR + c + '.bin')) red('沒有模型 ' + c);
const ids = loadCab(ROOT).ids.filter(i => i.startsWith('tra-')), N = 6, groups = Array.from({length: N}, (_, k) => ids.filter((_, i) => i % N === k));
const rows = (await Promise.all(groups.map(g => new Promise((ok, no) => execFile(process.execPath, ['--no-warnings', FILE, '--part', g.join()], {maxBuffer: 1 << 28}, (e, s) => e ? no(e) : ok(JSON.parse(s))))))).flat();
const by = new Map(sites.map(s => [s.id, []])); for (const r of rows) by.get(r[0]).push(r);
let views = 0, hidden = 0; for (const [id, list] of by) {
  const whole = list.filter(r => r[2] > .95); for (const r of whole) { views++; if (r[3] > 2) { hidden++; if (args.includes('--list')) console.log('不出現', ...r); } if (r[4] < 3.5) red(`${id} 在 ${r[1]} 離本線只有 ${r[4]} 公尺`); }
  for (const way of ['a', 'b']) if (!whole.some(r => r[1].split('/')[0].endsWith('-' + way) && r[3] <= 2)) (sites.find(s => s.id === id).cars ? red : s => console.log('提醒 ' + s))(`${id} 在 ${way} 方向都不會出現 ${JSON.stringify(list.filter(r => r[1].includes('-' + way + '/')).slice(0, 3))}`);
}
console.log(`${sites.length} 處，${views} 個站間看得到，其中 ${hidden} 個那一段沒畫股道、車不出現`); if (bad) { console.log(bad + ' 項不合'); process.exit(1); } console.log('通過');
