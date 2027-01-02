#!/usr/bin/env node
// 停在側線上的車擺在哪裡：每站旁邊找出場景裡有畫、一週內沒有列車走過、離別的股道夠遠的側線段。
// 輸出 ride/runtime/modules/parked/sites.js，由同一個資料夾的 parked.js 擺車。側線有變（重產 yards-map.js）就要重跑。
//   node scripts/build_ride_parked.mjs [--jobs 5] [--list]
// 股道資料：© OpenStreetMap contributors（ODbL）。
import fs from 'node:fs';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {FORM, lengths, plain} from './lib/parked-cars.mjs';
import {loadCab, loadNetwork, loadPlatforms, usedSet, readYards, readMapYards, tm2} from './lib/ride-map-yards.mjs';
const FILE = fileURLToPath(import.meta.url), ROOT = path.resolve(path.dirname(FILE), '..'), args = process.argv.slice(2), option = n => { const i = args.indexOf(n); return i < 0 ? null : args[i + 1]; };
const APART = 3.55;   // 跟隔壁股道中心至少隔這麼遠，兩邊的車才不會碰到
const NEAR = 480;     // 只看站中心前後這麼遠
const WIDE = 75;      // 離本線最多這麼遠
const DEPOT = new Set(JSON.parse(fs.readFileSync(ROOT + '/scripts/fixtures/ride-parked-network.json')).ways.map(w => String(w.id)));   // 潮州基地：不在站旁，另外掃、只放查得到的車
const EAST = /^tra-(yilan|north-link|su-ao|suao|taitung|keelung)/;   // 水泥、石灰石走的路線：抽到貨列的機會加倍
const PLAIN = ['tra-neiwan-a', 'tra-pingxi-a', 'tra-shenao-a', 'tra-jiji-a'];   // 沒有電車線的支線

// 查得到停用車輛停在旁邊的站。車款後面的 * 是停用很久、褪色生鏽；< 是車頭朝後；# 後面是車號。at 是要用哪一段（離站中心多遠、離本線多遠）
// 出處：臺灣鐵道維基館各型機車附件頁的「目前放置於…」（2026-02 到 2026-12），彰化側線另見中文維基 R20 型條目。車在哪一股沒有資料，股道是挑的。
const KNOWN = [
  {st: '彰化', at: [-261, 25], cars: ['r20*#R21', 'r20*#R23', 'r20*<#R48', 'r20*#R71']},
  {st: '彰化', at: [225, 26], cars: ['e200*', 'e200*<', 'e200*', 'r100*#R116', 'r150*#R159', 'r150*<#R161']},   // 電力機車是 E326、E334、E339
  {st: '新富', at: [355, 44], cars: ['e200*', 'e200*', 'e200*<', 'e1000*', 'e200*', 'e1000*<', 'e200*', 'e1000*']},   // 富岡基地：E204、E218、E220、E229、E233、E1007、E1040、E1047
  {st: '新富', at: [395, 45], cars: ['r150*#R152', 'r150*<#R154', 'r150*#R156', 'r100*#R124', 'r150*#R157', 'r20*#R28', 'r20*<#R32']},
  {st: '臺東', at: [325, -30], cars: ['r100*#R101', 'r100*#R121', 'r100*<#R123', 'r100*#R127', 'r100*<#R130', 'r100*#R137', 'r100*#R138']},
  {st: '花蓮', at: [95, -29], cars: ['r150*#R172', 'r150*<#R173']},
  {st: '七堵', at: [-174, 23], cars: ['e200*', 'e200*<', 'e1000*', 'e1000*']},   // E231、E234、E1035、E1036
  {st: '七堵', at: [-349, 47], cars: ['e200*', 'e1000*', 'e1000*<', 'e200*', 'e1000*', 'e1000*', 'e200*<', 'e1000*']},   // E301、E303、E1038、E1039、E1042、E1043、E1045
  {st: '潮州基地', at: [2105, -31.6], cars: ['e200*', 'e200*<', 'r20*#R37', 'r20*<#R47', 'r100*#R106']},   // E209、E212、E214 到 E217、E228 等
  {st: '潮州基地', at: [-2231, -41], cars: ['e200*', 'e200*', 'e200*<', 'e200*', 'e1000*', 'e1000*<']},
  {st: '潮州基地', at: [-1986, -46], till: -1932, cars: ['e1000*', 'e1000*', 'e200*<', 'e200*', 'e200*']},   // till：再過去有一棟跨在股道上的廠房
  {st: '大肚', at: [71, -9], cars: ['emu400', 'emu400-p', 'emu400-m', 'emu400<']},   // EMU405，等修復
  {st: '瑞芳', way: '1316259141', apart: 3.4, at: [70, -12], cars: ['f35', 'f35', 'f35', 'f35<', 'f35']},   // 第一月台外側 1A（機迴線），平常停著平車。way：指定股道，有好幾截時取離 at 最近的；apart：這一股改用的 APART
];
// 其他站隨機停的車。odds 是抽到的機會，wire 是要有電車線；fill 是貨車，在 '+' 的位置重複到股道停滿，最多 most 節
const LENGTH = lengths(ROOT), CLOSER = new Map(KNOWN.filter(k => k.apart).map(k => [k.way, k.apart]));
const POOL = [
  {odds: 8, cars: ['r200']}, {odds: 5, cars: ['r200', 'r200<']}, {odds: 6, cars: ['e500'], wire: true}, {odds: 3, cars: ['e500', 'e500<'], wire: true}, {odds: 5, cars: ['e200'], wire: true}, {odds: 3, cars: ['e200', 'e200'], wire: true}, {odds: 3, cars: ['e1000'], wire: true},
  {odds: 4, cars: ['r180']}, {odds: 4, cars: ['r100']}, {odds: 3, cars: ['r150', 'r100<']}, {odds: 4, cars: ['r20']}, {odds: 4, cars: ['dhl100']}, {odds: 2, cars: ['dhl100', 'r20<']},
  {odds: 4, cars: ['dr1000']}, {odds: 3, cars: ['dr1000', 'dr1000<']}, {odds: 3, cars: ['dr3100', 'dr3100-m', 'dr3100<']}, {odds: 4, cars: ['emu500', 'emu500-p', 'emu500-m', 'emu500<'], wire: true}, {odds: 4, cars: ['emu800', 'emu800-p', 'emu800-m', 'emu800<'], wire: true}, {odds: 5, cars: ['emu900', 'emu900-p', 'emu900-m', 'emu900<'], wire: true},
  // 貨列：水泥斗車、石斗車、篷車、平車。有的已經掛好機車，有的只有貨車停著等
  {odds: 9, cars: ['+', 'ck3<'], fill: ['ch35'], most: 8}, {odds: 6, cars: ['r200', '+'], fill: ['ch35'], most: 7}, {odds: 3, cars: ['e500', '+', 'ck3<'], fill: ['ch35'], most: 6, wire: true}, {odds: 4, cars: ['dhl100', '+'], fill: ['ch35'], most: 5},
  {odds: 7, cars: ['+'], fill: ['bh35'], most: 8}, {odds: 4, cars: ['r100', '+', 'ck3<'], fill: ['bh35'], most: 6},
  {odds: 4, cars: ['+', 'ck3<'], fill: ['c35'], most: 5}, {odds: 4, cars: ['+'], fill: ['f35'], most: 4}, {odds: 5, cars: ['+', 'ck3<'], fill: ['c35', 'f35', 'ch35', 'c35'], most: 7},
];

const seg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };

// 沿每一段路，每 5 公尺記下閒置股道在場景裡的位置，連成一段一段
async function scan(lines) {
  const cab = loadCab(ROOT), net = await loadNetwork(ROOT), used = usedSet(ROOT + '/scripts/fixtures/ride-map-used-tracks-1214-1220.json'), scene = loadPlatforms(ROOT, {scene: true}), yards = {yards1221: readYards(ROOT), yardsMap: readMapYards(ROOT + '/ride/tra/yards-map.js')}, out = [], own = new Set();   // own：車窗的本線自己走的股道，不能停車
  const idle = [...net.ways.values()].filter(w => w.tags.service && w.tags.service !== 'crossover' && w.kind === 0 && w.d.at(-1) >= 30 && !used.get(w.id)?.size);
  const depot = idle.filter(w => DEPOT.has(w.id)).map(w => w.xy[w.xy.length >> 1]), beside = p => depot.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 260);
  const roads = JSON.parse(fs.readFileSync(ROOT + '/data/crossings.json')), cross = (roads.crossings || roads.items || roads).map(c => tm2(...Array.isArray(c) ? [c[1], c[0]] : [c.lng ?? c.lon, c.lat]));
  for (const id of lines) {
    const L = cab.line(id);
    for (let i = 0; i < L.stations.length - 1; i++) {
      const A = L.stations[i], B = L.stations[i + 1], {trip} = scene(id, i, yards), o = trip.position(0), ways = new Map(), road = cross.filter(c => Math.min(Math.hypot(c[0] - o[0], c[1] - o[1])) < trip.length + 900);
      for (let s = -280; s <= trip.length + 280; s += 5) {
        if (s > NEAR && s < trip.length - NEAR && !beside(trip.position(s)) || trip.kind(s) === 2) continue; const c = trip.style.crossSection(s);
        { const p = trip.position(s); for (const w of idle) if (!own.has(w.id)) for (let k = 1; k < w.xy.length; k++) if (Math.abs(w.xy[k][0] - p[0]) < 400 && seg(p, w.xy[k - 1], w.xy[k]) < 1.6) { own.add(w.id); break; } }
        const rails = [...(trip.style.neighbors(s, c) || []).filter(n => n.type.gauge === 1067 || n.type.gauge == null).map(n => (n.x - c.x) * c.cs - (n.z - c.z) * c.sn), ...(trip.yardRails1221?.(s, c) || []).map(n => n.delta)];
        for (const d of rails) {
          if (Math.abs(d) < 4.4 || Math.abs(d) > WIDE) continue; const at = [o[0] + c.x + d * c.cs, o[1] - (c.z - d * c.sn)]; let best = null, near = 1.6;
          for (const w of idle) { const m = w.xy[w.xy.length >> 1]; if (Math.hypot(m[0] - at[0], m[1] - at[1]) > w.d.at(-1) / 2 + 60) continue; for (let k = 1; k < w.xy.length; k++) { const v = seg(at, w.xy[k - 1], w.xy[k]); if (v < near) { near = v; best = w.id; } } }
          if (!best) continue; const clear = Math.min(Math.abs(d), ...rails.map(r => Math.abs(r - d)).filter(v => v > .35)) >= (CLOSER.get(best) ?? APART) && !road.some(q => Math.hypot(q[0] - at[0], q[1] - at[1]) < 14);
          if (!ways.has(best)) ways.set(best, []); if (ways.get(best).at(-1)?.s !== s) ways.get(best).push({s, d, at, clear});   // 兩段側線首尾相疊的里程只取一點
        }
      }
      for (const [way, list] of ways) {
        let run = []; const flush = () => { if (run.length > 3) { const m = run[run.length >> 1], first = Math.abs(m.s) < Math.abs(trip.length - m.s), t = first ? 0 : trip.length; out.push({way, line: id, st: DEPOT.has(way) ? '潮州基地' : (first ? A : B).name, rows: run.map(p => [p.s - t, +p.d.toFixed(2), +p.at[0].toFixed(2), +p.at[1].toFixed(2)])}); } run = []; };
        for (const p of list) { if (!p.clear) { flush(); continue; } const q = run.at(-1); if (q && (p.s - q.s > 5.1 || Math.abs(p.d - q.d) > 1.2)) flush(); run.push(p); } flush();
      }
    }
  }
  return [...out, ...[...own].map(way => ({way, own: true}))];
}

if (option('--part')) { const s = JSON.stringify(await scan(option('--part').split(','))); await new Promise(ok => process.stdout.write(s, ok)); process.exit(0); }

const all = loadCab(ROOT).ids.filter(i => i.startsWith('tra-')), jobs = +(option('--jobs') || 6), groups = Array.from({length: jobs}, () => []); for (const [i, id] of all.entries()) groups[i % jobs].push(id);
const scanned = (await Promise.all(groups.filter(g => g.length).map(g => new Promise((ok, no) => execFile(process.execPath, ['--no-warnings', FILE, '--part', g.join()], {maxBuffer: 1 << 28}, (e, s) => e ? no(e) : ok(JSON.parse(s))))))).flat();
const own = new Set(scanned.filter(r => r.own).map(r => r.way)), found = scanned.filter(r => !r.own && !own.has(r.way));
const total = cars => { const n = cars.map(c => LENGTH[plain(c)]); if (n.some(v => !v)) throw Error('沒有這款模型：' + cars); return n.reduce((a, v) => a + v + 1.1, 0); };
// 兩個方向的車窗各畫各的側線：只留兩邊都有畫、位置差不到 SAME 公尺的那一截。只有一邊有畫的（both 是 false）排到最後
const SAME = 1.5, back = new Map(); for (const r of found) if (/-b$/.test(r.line)) (back.get(r.way) || back.set(r.way, []).get(r.way)).push(r.rows.map(p => [p[2], p[3]]));
function shared(r) {
  const lines = back.get(r.way) || [], runs = [[]]; for (const p of r.rows) { if (lines.some(l => l.some((q, i) => i && seg([p[2], p[3]], l[i - 1], q) < SAME))) runs.at(-1).push(p); else if (runs.at(-1).length) runs.push([]); }
  const best = runs.sort((a, b) => b.length - a.length)[0]; return best.length >= 6 ? {...r, rows: best, both: true, full: r.rows} : {...r, both: false, full: r.rows};
}
const by = new Map(); for (const r of found.filter(r => /-a$/.test(r.line)).map(shared)) { if (Math.abs(r.rows[r.rows.length >> 1][0]) > NEAR && !DEPOT.has(r.way)) continue; const list = by.get(r.st) || by.set(r.st, new Map()).get(r.st), old = list.get(r.way); if (!old || r.both > old.both || r.both === old.both && old.rows.length < r.rows.length) list.set(r.way, r); }
// 取靠近站中心、剛好夠長的那一截，折線化簡到 5 公分
function cut(rows, long) {
  const n = Math.min(rows.length - 1, Math.ceil(long / 5)), at = Array.from({length: rows.length - n}, (_, i) => [Math.abs(rows[i][0] + rows[i + n][0]) / 2, i]).sort((a, b) => a[0] - b[0])[0][1], p = rows.slice(at, at + n + 1).map(r => [r[2], r[3]]);
  const thin = q => { if (q.length < 3) return q; let k = 0, w = 0; for (let i = 1; i < q.length - 1; i++) { const v = seg(q[i], q[0], q.at(-1)); if (v > w) { w = v; k = i; } } return w < .05 ? [q[0], q.at(-1)] : [...thin(q.slice(0, k + 1)).slice(0, -1), ...thin(q.slice(k))]; };
  const line = thin(p); return {line, long: +line.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - line[i][0], q[1] - line[i][1]), 0).toFixed(1), d: rows[at + (n >> 1)][1]};
}
const sites = [], taken = new Set(), short = [];
for (const k of KNOWN) {
  const need = total(k.cars), r = (k.way ? found.filter(r => r.way === k.way && r.st === k.st && /-a$/.test(r.line)).map(shared) : [...(by.get(k.st) || new Map()).values()]).filter(r => !taken.has(r.way)).map(r => ({r, off: Math.abs(r.rows[r.rows.length >> 1][0] - k.at[0]) / 4 + Math.abs(r.rows[r.rows.length >> 1][1] - k.at[1]) + Math.max(0, need - r.full.length * 5 + 5) * 3 + (r.both ? 0 : 40)})).sort((a, b) => a.off - b.off)[0]?.r;
  if (!r) { short.push(k.st); continue; } taken.add(r.way); const free = l => l.filter(p => !k.till || p[0] <= k.till), c = cut(free(r.rows).length * 5 - 5 >= need ? free(r.rows) : free(r.full), need + 4); while (total(k.cars) > c.long) k.cars.pop(); sites.push({id: k.st + r.way, st: k.st, ...c, cars: k.cars});
}
for (const [st, ways] of by) {
  const list = [...ways.values()].filter(r => r.both && !taken.has(r.way) && r.rows.length >= 6 && Math.abs(r.rows[r.rows.length >> 1][1]) < 40 && r.rows.every(p => Math.abs(p[1]) >= 7)), n = ways.size, known = sites.some(s => s.st === st), few = n < 3; if (st === '潮州基地') continue;
  const rank = list.map(r => ({r, v: Math.abs(r.rows[r.rows.length >> 1][0]) / 60 + Math.abs(Math.abs(r.rows[r.rows.length >> 1][1]) - 15) / 5 - Math.min(18, r.rows.length) / 6})).sort((a, b) => a.v - b.v), most = known ? 1 : n > 11 ? 4 : n > 7 ? 3 : n > 4 ? 2 : 1;
  for (const {r} of rank.slice(0, most)) { const c = cut(r.rows, few ? 105 : 130); if (c.long >= (few ? 45 : 16)) sites.push({id: st + r.way, st, ...c, wire: !PLAIN.includes(r.line), ...EAST.test(r.line) && {freight: 2}, ...few && {idle: .45}}); }
}
const pool = POOL.map(p => { const set = p.fill || [], each = set.length ? +(total(set) / set.length).toFixed(2) : 0; return {...p, need: +(total(p.cars.filter(c => c !== '+')) + total(set)).toFixed(1), ...each && {each}}; });
fs.writeFileSync(ROOT + '/ride/runtime/modules/parked/sites.js', `// 由 scripts/build_ride_parked.mjs 產生，請勿手改。line 是側線中心（TM2 公尺），cars 是固定停的車，沒有 cars 的每天從 pool 抽。forms 是直接用列車視角車身檔的車款。\n// 股道來源：© OpenStreetMap contributors（ODbL）。\nglobalThis.rideParked={forms:${JSON.stringify(FORM)},pool:${JSON.stringify(pool)},sites:[\n${sites.map(({st, d, ...s}) => JSON.stringify(s)).join(',\n')}\n]};\n`);
console.log(`${new Set(sites.map(s => s.st)).size} 站 ${sites.length} 處，固定 ${sites.filter(s => s.cars).length} 處`, short.length ? '找不到股道：' + short : ''); if (args.includes('--list')) for (const s of sites) console.log(s.st, s.long + 'm', '離本線', s.d, s.cars?.join(' ') || '');
