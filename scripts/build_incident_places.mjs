// 產生 data/incident_places.json：旅客事故回報用的車站與路線（網頁選車站、Worker 驗「人在鐵道附近」共用同一份）。
// 用法：node scripts/build_incident_places.mjs [--check]。改了路線、車站或 i18n/stations.json 之後要重跑。
// path 是把軌道線簡化到誤差 60 公尺以內的折線，只拿來量距離，不拿來畫圖。
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'data/incident_places.json');
const read = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const TOLERANCE_M = 60;

// sys 是營運整理頁與推播用的九個系統代號（rail_ai_status.mjs）；i18n 是 i18n/stations.json 的系統鍵。
const FILES = [
  { file: 'data/tra.json', i18n: 'tra_sched', sys: () => 'tra' },
  { file: 'data/thsr_track.json', i18n: 'thsr_sched', sys: () => 'thsr' },
  { file: 'data/afr.json', i18n: 'afr_sched', sys: () => 'afr' },
  { file: 'data/trtc.json', i18n: 'mrt', sys: l => l.id === 'Y' ? 'ntmetro' : 'trtc' },
  { file: 'data/ntdlrt.json', i18n: 'ntdlrt', sys: () => 'ntmetro' },
  { file: 'data/ntalrt.json', i18n: 'ntalrt', sys: () => 'ntmetro' },
  { file: 'data/sanying.json', i18n: 'sanying', sys: () => 'ntmetro' },
  { file: 'data/tymc.json', i18n: 'tymc', sys: () => 'tymc' },
  { file: 'data/tmrt.json', i18n: 'tmrt', sys: () => 'tmrt' },
  { file: 'data/krtc.json', i18n: 'krtc', sys: l => l.id === 'C' ? 'klrt' : 'krtc' },
];

// Douglas–Peucker（公尺，等距投影）
function simplify(pts) {
  if (pts.length < 3) return pts;
  const k = Math.cos(pts[0][0] * Math.PI / 180), P = pts.map(p => [p[1] * 111320 * k, p[0] * 110540]);
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
  const stack = [[0, P.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) {
      const [ax, ay] = P[a], dx = P[b][0] - ax, dy = P[b][1] - ay, L = dx * dx + dy * dy;
      const u = L ? Math.max(0, Math.min(1, ((P[i][0] - ax) * dx + (P[i][1] - ay) * dy) / L)) : 0;
      const d = Math.hypot(P[i][0] - ax - u * dx, P[i][1] - ay - u * dy);
      if (d > far) { far = d; at = i; }
    }
    if (far > TOLERANCE_M) { keep[at] = 1; stack.push([a, at], [at, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

export function buildPlaces() {
  const dict = read('i18n/stations.json').systems, counties = read('data/station_counties.json'), lines = [], missing = [];
  const all = Object.values(dict);
  const names = (sysKey, name) => {
    const bare = name.replace(/\s*[(（].*$/, ''); // 「新城 (太魯閣)」這種帶別名的，譯名表用本名
    const hit = [name, bare].flatMap(n => [dict[sysKey] && dict[sysKey][n], ...all.map(d => d[n])]).find(Boolean);
    if (!hit) missing.push(sysKey + '/' + name);
    return hit || {};
  };
  // 車站在哪個縣市（簡訊報警用）。沒有地址的站（林鐵的分道）照前一站
  const county = (sys, name) => { const c = counties[sys] || {}, n = name.replaceAll('台', '臺'); return c[n] || c[n.replace(/\s*[(（].*$/, '')]; };
  for (const f of FILES) for (const l of read(f.file).lines) {
    if (!l.stations || !l.stations.length) continue; // 阿里山的站內股道沒有車站
    let last = '';
    lines.push({
      id: l.id, sys: f.sys(l), name: l.name, color: l.color,
      stations: l.stations.map(s => { const n = names(f.i18n, s.name); return [s.name, +(+s.lat).toFixed(5), +(+s.lon).toFixed(5), n.en || s.name, n.ja || s.name, last = county(f.sys(l), s.name) || last]; }),
      path: simplify(l.shape).map(p => [+(+p[0]).toFixed(4), +(+p[1]).toFixed(4)]),
    });
  }
  return { json: JSON.stringify({ lines }) + '\n', lines, missing };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { json, lines, missing } = buildPlaces();
  if (process.argv.includes('--check')) {
    if (readFileSync(OUT, 'utf8') !== json) { console.error('data/incident_places.json 過期，重跑 node scripts/build_incident_places.mjs'); process.exit(1); }
    console.log('data/incident_places.json 是最新的');
  } else {
    writeFileSync(OUT, json);
    console.log(`${lines.length} 條路線、${lines.reduce((n, l) => n + l.stations.length, 0)} 站次、${lines.reduce((n, l) => n + l.path.length, 0)} 個折點、${(json.length / 1024).toFixed(0)} KB；沒有譯名：${missing.join('、') || '無'}`);
  }
}
