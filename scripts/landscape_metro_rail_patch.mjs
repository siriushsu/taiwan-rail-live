// 捷運站內後來補畫的股道（同方向第二股、直達車通過線、折返渡線）也寫進地景鐵軌修正檔：圖磚是先烘的，沒有這幾條。
// 用法：node scripts/landscape_metro_rail_patch.mjs <圖磚快取資料夾>；build_landscape_rail_patch.mjs 重產整份時也會叫。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { toTM2 } from '../landscape-web/engine/proj/tm2.mjs';
import { railsKey } from '../landscape-web/rail-patch.mjs';

const read = f => JSON.parse(readFileSync(new URL('../' + f, import.meta.url), 'utf8')), T = 1280, STEP = 10, SPAN = 1.5, r2 = v => +v.toFixed(2);
// 只有車種（services）或月台股道（berths）用到、原本的路線沒走的股道
export function stationTracks() {
  const net = read('rail-3d/physical/metro-network.json'), used = new Set(), extra = new Set(), ways = (set, id) => { for (const [i] of net.paths[id].walk) set.add(String(net.ways[i].id)); };
  for (const r of Object.values(net.routes)) {
    for (const id of r.pathIds) ways(used, id);
    for (const s of Object.values(r.services || {})) for (const id of Object.values(s)) ways(extra, id);
    for (const b of r.berths || []) for (const t of b.tracks) for (const id of [t.in, t.out]) if (id != null) ways(extra, id);
  }
  return net.ways.filter(w => extra.has(String(w.id)) && !used.has(String(w.id)));
}
export const metroDigest = () => createHash('sha256').update(JSON.stringify(stationTracks().map(w => [String(w.id), w.coordinates]).sort((a, b) => a[0] < b[0] ? -1 : 1))).digest('hex').slice(0, 16);

function hit([x, y], p) {
  let d = Infinity, z = NaN, at = null;
  for (let i = 1; i < p.length; i++) {
    const [ax, ay, az] = p[i - 1], dx = p[i][0] - ax, dy = p[i][1] - ay, L = dx * dx + dy * dy, f = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0, e = Math.hypot(ax + f * dx - x, ay + f * dy - y);
    if (e < d) { d = e; z = az + f * (p[i][2] - az); at = [ax + f * dx, ay + f * dy, Math.atan2(dy, dx)]; }
  }
  return { d, z, at };
}

// 圖磚的車站是照缺了股道的鐵軌推的：長庚的第二座島式月台夾在兩條正線中間、林口的月台壓在側線上、新北產業園區的側線被月台地坪蓋住。
// 照實際的股道換位置：ref＝量橫斷面用的股道；from → to 一一對應，中間照比例、外面平移。數字＝離 ref 幾公尺，lo／hi＝platform 那座月台原本的兩側，[股道或 lo／hi, 公尺]＝離它多遠。
const EDGE = 1.77, STATIONS = [
  { tile: 'E224_N2166', site: 'island-tymc-a07', platform: 'platform-1', ref: '111203717', parts: { 'platform-1': [['lo', 'hi'], [['447950984', EDGE], ['447950992', -EDGE]]], roof: [[1, ['hi', -1.2]], [1, ['447950992', 1.9]]] } },
  { tile: 'E223_N2166', site: 'island-tymc-a08', platform: 'platform-0', ref: '111203717', parts: { 'platform-0': [['hi', 0], [['447950990', -EDGE], 0]], roof: [['hi', 0], [['447950990', -EDGE], 0]] } },
  { tile: 'E231_N2166', site: 'island-tymc-a02', platform: 'platform-0', ref: '482263710', parts: { 'platform-0': [['lo', 'hi'], [['225078892', EDGE], 'hi']], 'roof/platformSide': [[-17, 'lo', 0], [-17, ['225078892', -EDGE], 0]] } },
  { tile: 'E231_N2166', site: 'island-tymc-a02', platform: 'platform-1', ref: '482263710', parts: { 'platform-1': [['lo', 'hi'], ['lo', ['225078890', -EDGE]]], 'roof/platformSide': [[0, 'hi', 30], [0, ['225078890', EDGE], 30]] } },
];
// 沿月台每 8 公尺一列：from 各點的 x, y，接著 to 各點的 x, y；rail-patch.mjs 照著搬頂點
function crossRows({ platform, ref }, [from, to], line, site) {
  const main = line(ref), ring = site.footprint.find(f => f.component === platform).ring, rows = [];
  const at = ring.map(v => { let best = [Infinity, 0], s = 0; for (let i = 1; i < main.length; i++) { const dx = main[i][0] - main[i - 1][0], dy = main[i][1] - main[i - 1][1], L = Math.hypot(dx, dy) || 1, f = Math.max(0, Math.min(1, ((v[0] - main[i - 1][0]) * dx + (v[1] - main[i - 1][1]) * dy) / L / L)), d = Math.hypot(main[i - 1][0] + f * dx - v[0], main[i - 1][1] + f * dy - v[1]); if (d < best[0]) best = [d, s + f * L]; s += L; } return best[1]; });
  const lo = Math.min(...at) + .5, hi = Math.max(...at) - .5, n = Math.ceil((hi - lo) / 8);
  for (let k = 0; k <= n; k++) {
    let s = lo + (hi - lo) * k / n, i = 1; while (i < main.length - 1 && s > Math.hypot(main[i][0] - main[i - 1][0], main[i][1] - main[i - 1][1])) { s -= Math.hypot(main[i][0] - main[i - 1][0], main[i][1] - main[i - 1][1]); i++; }
    const L = Math.hypot(main[i][0] - main[i - 1][0], main[i][1] - main[i - 1][1]), u = [(main[i][0] - main[i - 1][0]) / L, (main[i][1] - main[i - 1][1]) / L], o = [main[i - 1][0] + u[0] * s, main[i - 1][1] + u[1] * s];
    const cut = q => { const hits = []; for (let j = 1; j < q.length; j++) { const sa = (q[j - 1][0] - o[0]) * u[0] + (q[j - 1][1] - o[1]) * u[1], sb = (q[j][0] - o[0]) * u[0] + (q[j][1] - o[1]) * u[1]; if (sa < 0 !== sb < 0) { const f = sa / (sa - sb); hits.push((q[j - 1][0] + (q[j][0] - q[j - 1][0]) * f - o[0]) * -u[1] + (q[j - 1][1] + (q[j][1] - q[j - 1][1]) * f - o[1]) * u[0]); } } return hits.filter(h => Math.abs(h) < 32).sort((x, y) => x - y); };
    const own = cut([...ring, ring[0]]); if (own.length < 2) continue;
    const off = v => v === 'lo' ? own[0] : v === 'hi' ? own.at(-1) : !Array.isArray(v) ? v : v[1] + (/^(lo|hi)$/.test(v[0]) ? off(v[0]) : cut(line(v[0])).sort((x, y) => Math.abs(x) - Math.abs(y))[0]);
    const a = from.map(off), b = to.map(off);
    for (const d of [a, b]) if (!d.every((v, i) => Number.isFinite(v) && (!i || v > d[i - 1]))) throw Error(`${site.id} ${platform} 橫斷面不對：${a} → ${b}`);
    rows.push([...a, ...b].flatMap(d => [r2(o[0] - u[1] * d), r2(o[1] + u[0] * d)]));
  }
  return rows;
}

// tiles＝修正檔的 tiles（就地改）；get(檔名, 版本) 回圖磚檔內容
export async function addMetroTracks(tiles, get) {
  for (const [id, t] of Object.entries(tiles)) {
    const mine = new Set(t.add.filter(a => a.system).map(a => a.way)); if (!mine.size) continue;
    t.add = t.add.filter(a => !mine.has(a.way)); t.piers = t.piers?.filter(p => !mine.has(String(p.way))); if (!t.piers?.length) delete t.piers;
    delete t.plat;
    if (!t.add.length && !t.drop.length && !t.piers && !t.lx && !t.near) delete tiles[id];
  }
  const store = JSON.parse(await get('store.json')), rails = new Map(), cell = (x, y) => [Math.floor(x / T), Math.floor(y / T)];
  const load = async (i, j) => { const id = `E${i}_N${j}`; if (!rails.has(id)) rails.set(id, store.tiles[id] ? JSON.parse(await get(id + '/rails.json', store.tiles[id][0])) : null); return rails.get(id); };
  const out = [];
  for (const w of stationTracks()) {
    const q = w.coordinates.map(([x, y]) => toTM2(x, y)), old = [], piers = [], seen = new Set();
    for (const p of q) for (const di of [-1, 0, 1]) for (const dj of [-1, 0, 1]) {
      const [i, j] = cell(...p), id = `E${i + di}_N${j + dj}`; if (seen.has(id)) continue; seen.add(id);
      const r = await load(i + di, j + dj), e0 = (i + di) * T, n0 = (j + dj) * T; if (!r) continue;
      for (const t of r.tracks) if (t.system === w.system) old.push({ way: String(t.way), kind: t.kind, t, p: Array.from({ length: t.p.length / 4 }, (_, k) => [t.p[k * 4] + e0, t.p[k * 4 + 1] + n0, t.p[k * 4 + 2]]) });
      for (const s of r.piers || []) piers.push({ ...s, way: String(s.way), p: [s.p[0] + e0, s.p[1] + n0, s.p[2]] });
    }
    if (old.some(o => o.way === String(w.id))) continue; // 圖磚已經有了
    const beside = p => { const best = new Map(); for (const o of old) { const h = hit(p, o.p); if (h.d < 45 && !(best.get(o.way)?.d <= h.d)) best.set(o.way, { ...h, kind: o.kind, t: o.t }); } return [...best.values()].sort((a, b) => a.d - b.d); };
    // 兩端接上圖磚畫的那一條（差的平面位移往中間漸漸收掉）；中間的高度照旁邊的股道，立體交叉的另一層不算
    const line = []; let s = 0;
    for (const [i, p] of q.entries()) { if (!i) { line.push([...p, 0]); continue; } const a = q[i - 1], L = Math.hypot(p[0] - a[0], p[1] - a[1]), n = Math.max(1, Math.ceil(L / STEP)); for (let k = 1; k <= n; k++) line.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n, s + L * k / n]); s += L; }
    const ends = [line[0], line.at(-1)].map(p => beside(p)[0]), shift = ends.map((h, k) => { const p = k ? line.at(-1) : line[0]; return h.d < SPAN * 2 ? [h.at[0] - p[0], h.at[1] - p[1]] : [0, 0]; });
    const pts = line.map(([x, y, at]) => {
      const f = s ? at / s : 0, p = [x + shift[0][0] * (1 - f) + shift[1][0] * f, y + shift[0][1] * (1 - f) + shift[1][1] * f], z = ends[0].z + (ends[1].z - ends[0].z) * f;
      const two = beside(p).filter(h => Math.abs(h.z - z) < 2).slice(0, 2), k = two.map(h => 1 / (h.d + .2) ** 2), sum = k.reduce((a, b) => a + b, 0);
      return [...p, sum ? two.reduce((a, h, i) => a + h.z * k[i] / sum, 0) : z, at];
    });
    pts[0][2] = ends[0].z; pts.at(-1)[2] = ends[1].z;
    const like = ends[0].t, kind = w.tags.tunnel ? 2 : ends[0].kind || ends[1].kind, flat = pts.map(p => p.slice(0, 3));
    // 橋墩：旁邊那一股的橋墩橫移到這一股底下
    const mine = kind === 1 ? piers.map(s => ({ s, h: hit(s.p, flat) })).filter(({ s, h }) => h.d > 2 && h.d < 15 && Math.abs(h.z - s.p[2]) < 2 && Math.hypot(h.at[0] - flat[0][0], h.at[1] - flat[0][1]) > 6 && Math.hypot(h.at[0] - flat.at(-1)[0], h.at[1] - flat.at(-1)[1]) > 6).sort((a, b) => a.h.d - b.h.d)
      .filter(({ h }, i, all) => all.slice(0, i).every(o => Math.hypot(o.h.at[0] - h.at[0], o.h.at[1] - h.at[1]) > 15)) : [];
    const put = (x, y) => { const [i, j] = cell(x, y), id = `E${i}_N${j}`; return [id, i * T, j * T]; };
    for (const { s, h } of mine) { const [id, e0, n0] = put(...h.at); ((tiles[id] ??= { key: railsKey(rails.get(id)), drop: [], add: [] }).piers ??= []).push({ p: [r2(h.at[0] - e0), r2(h.at[1] - n0), r2(h.z)], ground: s.ground, angle: +h.at[2].toFixed(4), way: String(w.id) }); }
    // 切到各格：格邊上插一點，兩格都有
    const cut = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], f = []; for (const k of [0, 1]) { const u = Math.floor(Math.min(a[k], b[k]) / T) + 1; if (u * T < Math.max(a[k], b[k])) f.push((u * T - a[k]) / (b[k] - a[k])); }
      for (const t of f.sort((x, y) => x - y)) cut.push(a.map((v, k) => v + (b[k] - v) * t)); cut.push(b);
    }
    const runs = []; for (let i = 1; i < cut.length; i++) { const a = cut[i - 1], b = cut[i], [id, e0, n0] = put((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); if (runs.at(-1)?.id !== id) runs.push({ id, e0, n0, from: i - 1, p: [a] }); runs.at(-1).p.push(b); }
    for (const run of runs) {
      if (!store.tiles[run.id]) continue;
      const at = p => p ? [r2(p[0] - run.e0), r2(p[1] - run.n0)] : null, end = run.from + run.p.length;
      (tiles[run.id] ??= { key: railsKey(await load(...run.id.slice(1).split('_N').map(Number))), drop: [], add: [] }).add.push({ system: w.system, gauge: like.gauge, way: String(w.id), name: w.tags.name || like.name || '', kind, electrified: true, service: w.tags.service || '',
        pre: at(cut[run.from - 1]), post: at(cut[end]), s: r2(run.p[0][3]), p: run.p.flatMap(p => [...at(p), r2(p[2])]) });
    }
    out.push(`${w.id} ${w.system} ${runs.map(r => r.id).join('、')} 長 ${s.toFixed(0)} m kind ${kind} 端點位移 ${shift.map(v => Math.hypot(...v).toFixed(2)).join('／')} 軌頂 ${pts[0][2].toFixed(2)}→${pts.at(-1)[2].toFixed(2)} 橋墩 ${mine.length}`);
  }
  for (const p of STATIONS) {
    const t = tiles[p.tile], site = JSON.parse(await get(p.tile + '/stations.json', store.tiles[p.tile][0])).find(s => s.id === p.site); if (!t?.add.some(a => a.system) || !site) continue;
    const [ti, tj] = p.tile.slice(1).split('_N').map(Number), line = way => { // 月台會伸到隔壁格：把股道在鄰格的段照里程接起來
      const q = []; for (const di of [-1, 0, 1]) for (const dj of [-1, 0, 1]) for (const [k, list] of [[4, rails.get(`E${ti + di}_N${tj + dj}`)?.tracks], [3, tiles[`E${ti + di}_N${tj + dj}`]?.add]]) for (const o of list || []) if (String(o.way) === way) q.push([k === 4 ? o.p[3] : o.s, Array.from({ length: o.p.length / k }, (_, i) => [o.p[i * k] + di * T, o.p[i * k + 1] + dj * T])]);
      return q.sort((x, y) => x[0] - y[0]).flatMap(o => o[1]).filter((v, i, all) => !i || Math.hypot(v[0] - all[i - 1][0], v[1] - all[i - 1][1]) > .05);
    };
    for (const [part, map] of Object.entries(p.parts)) ((t.plat ??= {})[p.site] ??= []).push([part, crossRows(p, map, line, site)]);
    out.push(`${p.site} 照股道換位置：${Object.keys(p.parts).join('、')}`);
  }
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cache = process.argv[2]; if (!cache) { console.error('用法：node scripts/landscape_metro_rail_patch.mjs <圖磚快取資料夾>'); process.exit(2); }
  mkdirSync(cache, { recursive: true });
  const base = process.env.LANDSCAPE_TILES || 'https://tiles.railisland.tw/', file = new URL('../landscape-web/rail-patch.json', import.meta.url), patch = read('landscape-web/rail-patch.json');
  const get = async (name, v) => {
    const f = path.join(cache, name.replaceAll('/', '_') + (v ? '@' + v : ''));
    if (!v || !existsSync(f)) { const r = await fetch(base + name + (v ? '?v=' + v : ''), { headers: { Origin: 'https://railisland.tw', Referer: 'https://railisland.tw/' } }); if (!r.ok) throw Error(`${name} ${r.status}`); writeFileSync(f, Buffer.from(await r.arrayBuffer())); }
    return readFileSync(f);
  };
  console.log((await addMetroTracks(patch.tiles, get)).join('\n'));
  writeFileSync(file, JSON.stringify({ network: patch.network, metro: metroDigest(), tiles: patch.tiles }) + '\n');
}
