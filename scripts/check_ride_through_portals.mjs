// 直通車開進別條線，隧道口與洞頂山體還在不在。車包只帶自己那條線的表，別條線的要從共用的那一份拿到。
// 做法：把每一包裡讀表的那幾行真的跑起來，逐一問全臺所有洞口段；再把共用表當直通時那樣載入，看拿到的是不是那條線自己包裡的同一份。
// 用法：node scripts/check_ride_through_portals.mjs   約 1 秒
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const w = {}; new Function('window', 'globalThis', read('ride/tra/routes.js'))(w, w);
const routes = Object.entries(w.rideRoutes.routes), bad = [], HEAD = 'globalThis.ports134=';
const file = 'ride/tra/runtime/modules/tunnel/ports.js', shared = fs.existsSync(path.join(ROOT, file)) ? JSON.parse(read(file).slice(HEAD.length).replace(/;\s*$/, '')) : { rows: {}, twins: {}, open: {} };
// 從 at 開始取一段大括號配對完整的文字
const block = (s, at) => { let i = s.indexOf('{', at) + 1, n = 1; while (n) { const c = s[i++]; if (c === '{') n++; else if (c === '}') n--; } return s.slice(at, i); };
const packs = new Map();
for (const [id, { pack }] of routes) {
  if (packs.has(pack)) { packs.get(pack).lines.push(id); continue; }
  const src = read(`ride/tra/packs/${pack}.js`), at = src.indexOf('const schedules134={');
  if (at < 0) { packs.set(pack, { lines: [id], none: true }); continue; }
  const get = src.indexOf('const sched134=t=>{'), own = block(src, at);
  // 平溪線那包沒有 sched134，三處各自查表
  const query = get > 0 ? block(src, get) + ';return sched134' : 'return trip=>' + (src.match(/const sites=(.*?)\n/)?.[1] ?? 'null');
  packs.set(pack, { lines: [id], own: new Function(own + ';return schedules134')(), ask: new Function('globalThis', own + ';' + query), rails: src.includes('globalThis.ports134?.open(n,t)') });
}
const legs = {};
for (const p of packs.values()) for (const [k, rows] of Object.entries(p.own ?? {})) if (p.lines.includes(k.split('/')[0])) legs[k] = rows;
let asked = 0;
for (const p of packs.values()) {
  if (p.none) continue;
  const plain = k => shared.rows[k], tell = p.ask({ ports134: { rows: shared.rows, twins: shared.twins, plain } });
  const miss = Object.keys(legs).filter(k => { asked++; const i = k.lastIndexOf('/'), rows = tell({ id: k.slice(0, i), i: +k.slice(i + 1) }); return !rows?.length || rows.some(j => !(j.end > j.start) || !j.profile); });
  if (miss.length) bad.push(`${p.lines.join('、')} 的車包查不到 ${miss.length} 段的隧道口，例如 ${miss.slice(0, 4).join('、')}`);
  if (!p.rails) bad.push(`${p.lines.join('、')} 的車包沒有把別條線標錯的明線改回來`);
}
// 直通時載入的那支程式：資料要照原樣交出來，起站那條線自己的不重複改
const mod = path.join(ROOT, 'ride/tra/runtime/trip/ports.mjs');
if (!fs.existsSync(mod)) bad.push('直通時沒有去拿別條線的隧道口');
else {
  await (await import(pathToFileURL(mod))).ports('tra-yilan-b', async () => structuredClone(shared));
  const g = globalThis.ports134, rails = id => ({ id, types: [{ kind: 2 }, { kind: 0 }], runs: shared.open[id].map(([a, b]) => [a, b, 0]), parallel: [] });
  if (!g || Object.keys(g.rows).length !== Object.keys(legs).length) bad.push('共用表的段數跟車包不一樣');
  for (const id of Object.keys(shared.open)) {
    const flipped = g.open({ id }, rails(id)).runs.every(r => r[2] !== 0), home = id.startsWith('tra-yilan-');
    if (flipped === home) bad.push(`${id} 標成隧道的明線${home ? '改了兩次' : '沒改回來'}`);
  }
  if (!read('ride/tra/runtime/trip/c15m-ride.mjs').includes('ports(entry.line,local)')) bad.push('換線時沒有載入共用的隧道口');
}
for (const b of bad) console.error('✗ ' + b);
const skip = [...packs.values()].filter(p => p.none).flatMap(p => p.lines);
console.log(`${bad.length ? '✗' : '✅'} 直通車的隧道口：${Object.keys(legs).length} 段 × ${packs.size - [...packs.values()].filter(p => p.none).length} 包，問了 ${asked} 次，${bad.length} 項不對（${skip.join('、')} 的車包沒有畫隧道口的程式，不在範圍內）`);
process.exitCode = bad.length ? 1 : 0;
