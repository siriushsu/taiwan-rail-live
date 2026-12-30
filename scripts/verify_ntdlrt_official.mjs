// 淡海輕軌班表 vs 新北捷運官網各站時刻表,逐站逐筆。純資料,不需要 server。
// 用法:node scripts/verify_ntdlrt_official.mjs
//
// 官網那邊讀 data/official/ntdlrt_202610.json 的 official(14 站 PDF 逐站原文),不讀串好的 lines;
// 網站這邊讀 data/ntdlrt_times.json 的平日、假日。官網是出發時刻表,終點到站沒有那筆,不比。
// TDX 換成跟官網相同、快照停用之後,這支照樣成立;官網改版時要先重做快照。
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const snap = J('data/official/ntdlrt_202610.json'), times = J('data/ntdlrt_times.json').lines, geo = J('data/ntdlrt.json').lines;
const CODE = {
  紅樹林: 'V01', 竿蓁林: 'V02', 淡金鄧公: 'V03', 淡江大學: 'V04', 淡金北新: 'V05', 新市一路: 'V06', 淡水行政中心: 'V07',
  濱海義山: 'V08', 濱海沙崙: 'V09', 淡海新市鎮: 'V10', 崁頂: 'V11', 淡水漁人碼頭: 'V26', 沙崙: 'V27', 台北海洋大學: 'V28',
};
const hm = s => { const m = Math.floor(s / 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
let fail = 0;
const ok = (c, m) => { if (!c) fail++; console.log(`  ${c ? '✓' : '✗'} ${m}`); };

const site = new Map(), official = new Map();
const put = (map, k, v) => map.set(k, [...(map.get(k) || []), v]);
for (const line of ['V', 'VB']) {
  const codes = geo.find(l => l.id === line).stations.map(s => CODE[s.name]);
  ok(codes.every(Boolean), `${line} 線檔 ${codes.length} 站都對得到站碼`);
  for (const day of ['平日', '假日']) for (const tr of times[line].sets[day]) {
    const dir = tr[tr.length - 2] > tr[0] ? 'down' : 'up';
    for (let i = 0; i < tr.length - 2; i += 2) put(site, `${codes[tr[i]]}/${day}/${dir}/${line}`, hm(tr[i + 1]));
  }
}
for (const [st, rows] of Object.entries(snap.official)) for (const [k, v] of Object.entries(rows)) for (const t of v.split(' ')) put(official, `${st}/${k}`, t);
// 官網自己對不上、沒畫成車的那幾筆:要真的在官網原文裡,而且網站也真的沒有
for (const u of snap.unplaced) {
  const k = `${u.station}/${u.day}/${u.dir}/${u.line}`, at = official.get(k)?.indexOf(u.time) ?? -1;
  ok(at >= 0, `官網原文有、但沒有畫成車:${k} ${u.time}`);
  if (at >= 0) official.get(k).splice(at, 1);
}

const minus = (a, b) => { const r = [...b]; return a.filter(x => { const i = r.indexOf(x); if (i < 0) return true; r.splice(i, 1); return false; }); };
const count = map => [...map.values()].reduce((n, v) => n + v.length, 0);
let diff = 0;
for (const k of [...new Set([...official.keys(), ...site.keys()])].sort()) {
  const a = official.get(k) || [], b = site.get(k) || [], miss = minus(a, b), more = minus(b, a);
  diff += miss.length + more.length;
  if (miss.length || more.length) console.log(`    ${k} 官網 ${a.length}、網站 ${b.length};少 ${miss.join(' ') || '無'};多 ${more.join(' ') || '無'}`);
}
ok(count(official) > 5000 && official.size === site.size, `比對 ${official.size} 組(站×日型×方向×路線),網站 ${site.size} 組`);
ok(diff === 0, `官網 ${count(official)} 筆、網站 ${count(site)} 筆,差異 ${diff} 筆`);
console.log(fail ? `\n✗ ${fail} 項不符` : '\n✓ 全部相同');
process.exit(fail ? 1 : 0);
