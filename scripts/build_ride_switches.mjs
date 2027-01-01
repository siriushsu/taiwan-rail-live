// 列車視角：把 OpenStreetMap 的捷運道岔投影到北捷各線的里程上，寫成 ride/runtime/modules/signals/switches.js。
// 用法：node scripts/build_ride_switches.mjs <overpass.json>
// 高捷紅線與中捷綠線：node scripts/build_ride_switches.mjs --all <高雄.json> <台中.json>，寫成 ride/all/switches.js。
// 查詢：[out:json];way["railway"~"^(subway|monorail)$"](24.92,121.38,25.20,121.65)->.w;.w out body geom;node(w.w)["railway"];out body;
// 已有 OSM 投影，只需重套渡線圖與本車進路：node scripts/build_ride_switches.mjs [--all] --refresh
import fs from 'node:fs';
import { switches } from './lib/metro_station_fix_switches.mjs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), ALL = process.argv[2] === '--all', ride = path.join(root, ALL ? 'ride/all/runtime' : 'ride/runtime');
const file = ALL ? path.join(root, 'ride/all/switches.js') : path.join(ride, 'modules/signals/switches.js');
const refresh = process.argv.includes('--refresh');
const sources = refresh ? [] : process.argv.slice(ALL ? 3 : 2).map(f => JSON.parse(fs.readFileSync(f, 'utf8')));
const source = { osm3s: sources[0]?.osm3s, elements: sources.flatMap(x => x.elements) };
const prior = fs.existsSync(file) && refresh ? fs.readFileSync(file,'utf8') : '';
const old = {};
if (refresh) vm.runInNewContext(prior,{window:old});
const load = file => { const w = {}; w.window = w; vm.runInContext(fs.readFileSync(path.join(ride, file), 'utf8'), vm.createContext(w)); return w; };

// 經緯度轉 TWD97 二度分帶（車窗的軌道用這個座標）
function project({ lon, lat }) {
  const a = 6378137, f = 1 / 298.257222101, e = f * (2 - f), k = .9999, ep = e / (1 - e), p = lat * Math.PI / 180, l = (lon - 121) * Math.PI / 180;
  const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), N = a / Math.sqrt(1 - e * s * s), T = t * t, C = ep * c * c, A = l * c;
  const M = a * ((1 - e / 4 - 3 * e ** 2 / 64 - 5 * e ** 3 / 256) * p - (3 * e / 8 + 3 * e ** 2 / 32 + 45 * e ** 3 / 1024) * Math.sin(2 * p) + (15 * e ** 2 / 256 + 45 * e ** 3 / 1024) * Math.sin(4 * p) - 35 * e ** 3 / 3072 * Math.sin(6 * p));
  return [250000 + k * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120), k * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))];
}
const at = new Map(), next = new Map(), isSwitch = new Set(source.elements.filter(e => e.type === 'node' && e.tags?.railway === 'switch').map(e => e.id));
for (const w of source.elements) if (w.type === 'way' && w.geometry) w.nodes.forEach((n, i) => {
  if (!at.has(n)) at.set(n, project(w.geometry[i]));
  if (!next.has(n)) next.set(n, new Set());
  for (const j of [i - 1, i + 1]) if (w.nodes[j] !== undefined) next.get(n).add(w.nodes[j]);
});
// 從道岔沿著某一股走 45 公尺，遇到別的道岔就走最直的那一股
function follow(from, first) {
  let a = from, b = first, len = Math.hypot(at.get(b)[0] - at.get(a)[0], at.get(b)[1] - at.get(a)[1]);
  while (len < 45) {
    const [ax, ay] = at.get(a), [bx, by] = at.get(b), h = Math.atan2(by - ay, bx - ax), turn = n => Math.abs(Math.atan2(Math.sin(Math.atan2(at.get(n)[1] - by, at.get(n)[0] - bx) - h), Math.cos(Math.atan2(at.get(n)[1] - by, at.get(n)[0] - bx) - h)));
    const n = [...next.get(b)].filter(n => n !== a).sort((x, y) => turn(x) - turn(y))[0]; if (n === undefined || turn(n) > 1) break;
    len += Math.hypot(at.get(n)[0] - bx, at.get(n)[1] - by); a = b; b = n;
  }
  return at.get(b);
}

const out = {};
for (const { id, stations } of load('catalog.js').catalog) {
  if (ALL ? !/^(krtc-KR|tmrt-TG)-/.test(id) : !id.startsWith('mrt-') || id.startsWith('mrt-Y')) continue;   // 環狀線的道岔燈沒有查到實物，不收
  if (refresh) {
    out[id] = switches(id, old.rideSwitches[id]);
    continue;
  }
  const line = load(`lines/${id}.js`).railPath, list = [];
  const onto = ([x, y]) => { let best = { d: Infinity }; for (let i = 1; i < line.length; i++) { const p = line[i - 1], q = line[i], dx = q[0] - p[0], dy = q[1] - p[1], L = dx * dx + dy * dy; if (!L) continue; const k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / L)), d = Math.hypot(x - p[0] - dx * k, y - p[1] - dy * k); if (d < best.d) best = { d, s: p[3] + (q[3] - p[3]) * k }; } return best; };
  const along = s => { let i = 1; while (i < line.length - 1 && line[i][3] < s) i++; const p = line[i - 1], q = line[i], k = (s - p[3]) / (q[3] - p[3]); return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
  for (const n of isSwitch) {
    const p = at.get(n); if (!p || !line.some((q, i) => i % 6 === 0 && Math.abs(q[0] - p[0]) < 400 && Math.abs(q[1] - p[1]) < 400)) continue;
    const here = onto(p); if (here.d > 1.2) continue;
    for (const first of next.get(n)) {
      const far = follow(n, first), end = onto(far); if (end.d < 2.5 || end.d > 40) continue;
      // 分岔在前方是 1，在後方（併進來）是 -1；side 右正左負
      const a = along(here.s - 8), b = along(here.s + 8), l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], way = Math.sign((far[0] - p[0]) * u[0] + (far[1] - p[1]) * u[1]), side = Math.sign((far[0] - p[0]) * u[1] - (far[1] - p[1]) * u[0]);
      // 以道岔另一頭的切線往前延伸，離得遠的那一股是側線。本線是側線時，道岔為反位
      const c = along(here.s - way * 20), v = [(p[0] - c[0]) / 20, (p[1] - c[1]) / 20], off = q => Math.abs((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]);
      list.push([Math.round(here.s * 10) / 10, way, side, off(along(here.s + way * 45)) > off(far) ? 1 : 0]);
    }
  }
  out[id] = switches(id, list.sort((a, b) => a[0] - b[0]));
  const near = s => { const x = stations.reduce((a, b) => Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a); return x.name + (s < x.s ? '' : '+') + Math.round(s - x.s); };
  console.log(id, out[id].map(x => near(x[0]) + (x[1] > 0 ? '分' : '併') + (x[2] > 0 ? '右' : '左') + (x[3] ? '反' : '')).join(' '));
}
const stamp = refresh ? prior.match(/\d{4}-\d{2}-\d{2}/)[0] : source.osm3s.timestamp_osm_base.slice(0, 10);
const extra = ALL ? '' : `if (typeof location !== "undefined") {\n  const q = new URLSearchParams(location.search);\n${[['beitouStart','mrt-R-b'],['beitouEnd','mrt-R-a']].map(([key,id]) => `  if (q.get("${key}") === "1") window.rideSwitches["${id}"] = ${JSON.stringify(switches(id,out[id],true))};`).join('\n')}\n}\n`;
fs.writeFileSync(file, `// ${ALL ? '高捷紅線與中捷綠線' : '北捷各線'}正線上的道岔：[里程（公尺）, 分岔在前方 1／併入 -1, 側線在右 1／左 -1, 本線走側線 1／走直股 0]\n// © OpenStreetMap contributors（ODbL 1.0），${stamp}。套用 crossovers.js，由 scripts/build_ride_switches.mjs 產生，不要手改。\nwindow.rideSwitches = {\n${Object.entries(out).map(([id, v]) => `  ${JSON.stringify(id)}: ${JSON.stringify(v)}`).join(',\n')}\n};\n${extra}`);
