#!/usr/bin/env node
// 台糖觀光五分車：產 data/tsc.json（軌道、車站）與 data/tsc_schedule_dense.json（假日班表）。
// 台糖沒有開放資料介接：時刻逐字抄自官網各園區頁與官方時刻表圖（下方 LINES 的 source），線形見 lib/tsc_tracks.mjs。
// 哪天開車寫成 dates（日期 → 車次索引），與台鐵班表同一個格式，前端不必另寫假日規則；假日取 data/tw_daytype.json，
// 所以涵蓋到那份日曆的最後一天，每年日曆更新後要重跑。
// 用法：node scripts/build_tsc.mjs && npm run build-track-geojson && npm run build-manifest
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { tscTracks, metres } from './lib/tsc_tracks.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const osm = tscTracks(), holidays = read('data/tw_daytype.json');
const CHECKED = '2026-12-30', AMBER = '#B07A2E', REST = '#9A9386';
const site = q => `https://www.taisugar.com.tw/chinese/Attractions_detail.aspx?n=10048&${q}`;

// 車站座標取 OSM 的車站／停車點。days：weekend＝只有週六日，holiday＝週六日加國定假日（照各園區官網用詞）。
// 捷運橋頭糖廠的停車點取月台中段：OSM 把站點放在軌道盡頭，停在那裡車頭會超出股道。
// 每個方向：[起站, 迄站, 單程分鐘, 起站發車時刻]；est＝官網只給來回總時間，發車時刻是我們推估的。
const LINES = [
  { id: 'TSC_XIHU', name: '溪湖線', park: '溪湖糖廠', line: '溪湖', type: '五分車', days: 'holiday', source: site('s=140&p=126'),
    stations: [['溪湖', 23.95205, 120.481765, 'XH'], ['草埔', 23.938958, 120.472076, 'CP']],
    // 來回 35 分（台糖 CSR 五分車頁）：單程 15 分、草埔停 5 分是推估
    runs: [['溪湖', '草埔', 15, '10:00 11:00 13:00 14:00 15:00 16:00'], ['草埔', '溪湖', 15, '10:20 11:20 13:20 14:20 15:20 16:20', 'est']] },
  { id: 'TSC_SUANTOU', name: '蒜頭－故宮南院', park: '蒜頭糖廠', line: '蒜頭', type: '五分車', days: 'holiday', source: site('s=89&p=77'),
    stations: [['蒜頭', 23.479557, 120.300958, 'ST'], ['故宮南院', 23.476604, 120.292253, 'GG']],
    // 10:30／10:55 是「機動加開」，不排
    runs: [['蒜頭', '故宮南院', 15, '09:40 11:20 13:20 14:20 15:20 16:20'], ['故宮南院', '蒜頭', 15, '10:05 11:45 13:50 14:50 15:50 16:40']] },
  { id: 'TSC_SUANTOU_HSR', name: '蒜頭高鐵線（暫停行駛）', park: '蒜頭糖廠', color: REST, suspended: '2026-10-15', source: site('s=89&p=77'),
    stations: [['蒜頭', 23.479557, 120.300958, 'ST'], ['五分車高鐵站', 23.460579, 120.32269, 'HR']], runs: [] },
  { id: 'TSC_WUSHULIN', name: '烏樹林線', park: '烏樹林', line: '烏樹林', type: '五分車', days: 'weekend', source: site('s=192&p=0'),
    stations: [['烏樹林', 23.32866, 120.373745, 'WS'], ['新頂埤', 23.341374, 120.36256, 'XD']],
    // 來回約 50 分、中途休息 10 分（台糖旅遊問答）：單程 20 分是推估
    runs: [['烏樹林', '新頂埤', 20, '09:00 10:00 11:00 13:00 14:00 15:00 16:00'], ['新頂埤', '烏樹林', 20, '09:30 10:30 11:30 13:30 14:30 15:30 16:30', 'est']] },
  { id: 'TSC_XINYING', name: '新營線', park: '新營糖廠', line: '新營', type: '勝利號', days: 'holiday', source: site('s=46&p=45'),
    stations: [['新營', 23.305237, 120.321887, 'XY'], ['中興', 23.300084, 120.315781, 'ZX'], ['火燒店', 23.283913, 120.302155, 'HS']],
    runs: [['中興', '火燒店', 18, '09:00 10:00 11:00 13:00 14:00 15:00 16:00'], ['火燒店', '中興', 18, '09:20 10:20 11:20 13:20 14:20 15:20 16:20'],
      ['中興', '新營', 10, '11:40 13:40'], ['新營', '中興', 10, '11:50 13:50']] },
  { id: 'TSC_QIAOTOU', name: '橋頭線', park: '橋頭糖廠', line: '橋頭', type: '五分車', days: 'holiday', source: site('s=31&p=27'),
    stations: [['花卉中心', 22.743041, 120.324285, 'HH'], ['捷運橋頭糖廠', 22.752854, 120.31478, 'QT']],
    runs: [['花卉中心', '捷運橋頭糖廠', 10, '11:00 13:00 15:00'], ['捷運橋頭糖廠', '花卉中心', 10, '11:30 14:00 16:00']] },
];

const RAD = Math.PI / 180;
const at = new Map(), edges = new Map(), segments = [];
const join = (a, b, cost) => { for (const [x, y] of [[a, b], [b, a]]) { if (!edges.has(x)) edges.set(x, []); edges.get(x).push([y, cost]); } };
for (const w of osm.ways) {
  w.nodes.forEach((n, i) => at.set(n, w.at[i]));
  // 場站側線走得通但不是營運路徑，加權讓主線優先
  for (let i = 1; i < w.nodes.length; i++) { const a = w.nodes[i - 1], b = w.nodes[i], k = w.service ? 1.5 : 1; segments.push([a, b, k]); join(a, b, metres(at.get(a), at.get(b)) * k); }
}
// 車站落在軌道段中間時，把該點插成一個節點
function snap(name, lat, lon) {
  let best = null;
  for (const [a, b, k] of segments) {
    const p = at.get(a), q = at.get(b), c = Math.cos(lat * RAD), dx = (q[1] - p[1]) * c, dy = q[0] - p[0], L = dx * dx + dy * dy;
    const f = L ? Math.max(0, Math.min(1, ((lon - p[1]) * c * dx + (lat - p[0]) * dy) / L)) : 0, m = [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f], d = metres(m, [lat, lon]);
    if (!best || d < best.d) best = { d, m, a, b, k };
  }
  if (best.d > 25) throw new Error(`${name} 離軌道 ${best.d.toFixed(0)} m`);
  const id = `S:${name}`; at.set(id, best.m);
  for (const n of [best.a, best.b]) join(id, n, metres(best.m, at.get(n)) * best.k);
  return id;
}
function route(from, to) {
  const dist = new Map([[from, 0]]), prev = new Map(), open = new Set([from]);
  while (open.size) {
    let n = null; for (const x of open) if (n === null || dist.get(x) < dist.get(n)) n = x;
    open.delete(n); if (n === to) break;
    for (const [m, c] of edges.get(n) || []) if (dist.get(n) + c < (dist.get(m) ?? Infinity)) { dist.set(m, dist.get(n) + c); prev.set(m, n); open.add(m); }
  }
  if (!dist.has(to)) throw new Error(`${from} → ${to} 沒有相連的軌道`);
  const path = [to]; while (path[0] !== from) path.unshift(prev.get(path[0]));
  return path;
}
const points = ids => ids.map(n => at.get(n)).filter((p, i, a) => !i || metres(p, a[i - 1]) > .3);
// 終點站的車身中心停在站點上，線只畫到站點的話車頭會超出線尾：沿實際股道再走 TAIL 公尺，股道先到底就停在那裡。
const TAIL = 20;
function tail(prev, from) {
  const out = [at.get(from)], seen = new Set([prev, from]);
  for (let a = prev, b = from, left = TAIL; left > .01;) {
    const p = at.get(a), q = at.get(b), k = Math.cos(q[0] * RAD), ang = Math.atan2(q[0] - p[0], (q[1] - p[1]) * k);
    // 車站剛好落在來源節點上時，插入的站點跟它同一處，先換過去
    const same = edges.get(b).find(([n]) => !seen.has(n) && metres(q, at.get(n)) < .01)?.[0];
    if (same !== undefined) { seen.add(same); b = same; continue; }
    const next = edges.get(b).filter(([n]) => !seen.has(n))
      .map(([n]) => { const c = at.get(n); return { n, turn: Math.abs(Math.atan2(Math.sin(Math.atan2(c[0] - q[0], (c[1] - q[1]) * k) - ang), Math.cos(Math.atan2(c[0] - q[0], (c[1] - q[1]) * k) - ang))) }; })
      .sort((x, y) => x.turn - y.turn)[0];
    if (!next || next.turn > 20 * RAD) break;
    const c = at.get(next.n), d = metres(q, c), f = Math.min(1, left / d);
    out.push([q[0] + (c[0] - q[0]) * f, q[1] + (c[1] - q[1]) * f]); left -= d; seen.add(next.n); a = b; b = next.n;
  }
  return out;
}
const r6 = v => Math.round(v * 1e6) / 1e6, r7 = v => Math.round(v * 1e7) / 1e7, sec = s => { const [h, m] = s.split(':').map(Number); return (h * 60 + m) * 60; };

const lines = [], trains = [], stations = [], runDays = [];
for (const L of LINES) {
  const ids = L.stations.map(([n, lat, lon]) => snap(`${L.id}:${n}`, lat, lon)), shape = [], out = [], legs = ids.slice(1).map((id, i) => route(ids[i], id));
  const other = (path, end) => path.find(n => metres(at.get(n), at.get(end)) > .3), head = tail(other(legs[0], ids[0]), ids[0]).reverse(), foot = tail(other([...legs.at(-1)].reverse(), ids.at(-1)), ids.at(-1));
  let d = 0;
  const add = ps => { for (const p of ps) { const gap = shape.length ? metres(shape.at(-1), p) : 1; if (gap < .05) continue; if (shape.length) d += gap; shape.push(p); } };
  add(head);
  ids.forEach((id, i) => {
    if (i) add(points(legs[i - 1]));
    out.push({ name: L.stations[i][0], lat: r6(at.get(id)[0]), lon: r6(at.get(id)[1]), d: Math.round(d) / 1000 });
  });
  add(foot);
  console.log(L.id, '線尾延長', ...[head, foot].map(p => Math.round(p.reduce((a, x, i) => i ? a + metres(p[i - 1], x) : 0, 0)) + ' m'));
  lines.push({ id: L.id, name: L.name, park: L.park, color: L.color || AMBER, ...(L.suspended && { suspended: L.suspended }), stations: out, shape: shape.map(p => p.map(r7)), shapeLen: Math.round(d) / 1000 });
  for (const s of out) if (!stations.some(x => x.name === s.name)) stations.push({ name: s.name, lat: s.lat, lon: s.lon, park: L.park, ...(L.suspended && { suspended: L.suspended }) });
  for (const [from, to, minutes, times, est] of L.runs) for (const t of times.split(' ')) {
    const a = out.find(s => s.name === from), b = out.find(s => s.name === to), dep = sec(t), arr = dep + minutes * 60;
    trains.push({ train: `${L.stations.find(s => s[0] === from)[3]}${t.replace(':', '')}`, line: L.line, park: L.park, typeName: L.type, carName: L.type, color: AMBER, ...(est && { est: true }), stops: [
      { name: a.name, lat: a.lat, lon: a.lon, order: 1, arrSec: dep, depSec: dep, stop: true }, { name: b.name, lat: b.lat, lon: b.lon, order: 2, arrSec: arr, depSec: arr, stop: true }] });
    runDays.push(L.days);
  }
}
if (new Set(trains.map(t => t.train)).size !== trains.length) throw new Error('車次代號重複');
const dates = {}, last = Object.keys(holidays).sort().at(-1);
for (let d = new Date(`${CHECKED}T00:00:00Z`); ; d = new Date(+d + 864e5)) {
  const key = d.toISOString().slice(0, 10); if (key.slice(0, 4) > last.slice(0, 4)) break;
  const weekend = [0, 6].includes(d.getUTCDay()), holiday = weekend || !!holidays[key];
  dates[key] = trains.flatMap((_, i) => (runDays[i] === 'weekend' ? weekend : holiday) ? [i] : []);
}
const note = `時刻：台糖官網各園區頁與官方時刻表（${CHECKED} 查證），只收固定假日班次；平日團體預約、機動加開與蒸汽火車出勤不收。`;
const write = (f, v) => { fs.writeFileSync(path.join(ROOT, f), JSON.stringify(v) + '\n'); console.log(f, fs.statSync(path.join(ROOT, f)).size); };
write('data/tsc.json', { system: 'TSC', source_notes: `線形：${osm.source}（${osm.osmBase.slice(0, 10)}）；車站位置：OpenStreetMap。`, lines });
write('data/tsc_schedule_dense.json', { system: '台糖五分車時刻表', date: CHECKED.replaceAll('-', ''), source_notes: note, sources: [...new Set(LINES.map(l => l.source))],
  types: [...new Set(LINES.flatMap(l => l.type || []))].map(key => ({ key, color: AMBER })), stations, trains, dates });
for (const l of lines) console.log(l.id, l.shapeLen, 'km', l.shape.length, '點', l.stations.map(s => `${s.name}@${s.d}`).join(' '));
console.log('班次', trains.length, '；有車的日子', Object.values(dates).filter(x => x.length).length, '/', Object.keys(dates).length);
