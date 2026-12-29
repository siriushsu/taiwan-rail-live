// 產生 ride/all/runtime/modules/ground/hill-data.js：把林鐵六條線兩側被壓平的地面接回原本的山坡。
// 地形圖磚出圖時，軌道左右各約 45 公尺壓到這一帶最低的軌面高。林鐵是沿著山腰走的坡道，壓平之後兩側都比路基低，
// 看起來像走在一道長堤上，跨過軌道的路也跟著掉到軌面下、再硬爬回來。
// 這裡用出圖前的同一份地形算回來，再依軌面整片微調（通常 4 公尺內），讓軌道剛好落在山坡上；
// 靠近軌道的細部（切坡、路肩）由 hill.js 在鋪地面時補 2 公尺細格。
// 不動：水面與河岸、隧道口一帶、台鐵與高鐵旁邊。車站兩側留平地給月台與站房。
// node scripts/build_ride_hills.mjs <圖磚快取夾> [list 列出每一處跨軌的路]　快取裡沒有的會去素材站抓；slopes.js 重產之後要跟著重跑。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {openRailDem} from './lib/local_rail_dem.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), CACHE = process.argv[2];
if (!CACHE) throw Error('要給圖磚快取夾');
const TILES = 'https://tiles.railisland.tw/' + fs.readFileSync(`${ROOT}/ride/all/assets.js`, 'utf8').match(/street\/1\/roads-\w+\//)[0];
const OUT = 100, BED = .72, KEEP = 6; // OUT：離軌多遠之內要算；BED：路基面在軌面下多少；KEEP：依軌面微調最多幾公尺
const read = (file, name) => JSON.parse(fs.readFileSync(file, 'utf8').replace(RegExp(`^window\\.${name}=`), '').replace(/;\s*$/, ''));
const ease = t => (t = Math.max(0, Math.min(1, t)), t * t * (3 - 2 * t)), BIG = 1e6, key = (i, j) => i + j * BIG;

// TWD97 → 經緯度
function geo(E, N) {
  const a = 6378137, f = 1 / 298.257222101, k0 = .9999, e2 = 2 * f - f * f, x = (E - 250000) / k0, M = N / k0, e4 = e2 * e2, e6 = e4 * e2;
  const mu = M / (a * (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const ep = e2 / (1 - e2), C = ep * Math.cos(p) ** 2, T = Math.tan(p) ** 2, n = a / Math.sqrt(1 - e2 * Math.sin(p) ** 2), R = a * (1 - e2) / (1 - e2 * Math.sin(p) ** 2) ** 1.5, D = x / n;
  const lat = p - n * Math.tan(p) / R * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * ep - 3 * C * C) * D ** 6 / 720);
  const lon = 121 * Math.PI / 180 + (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * ep + 24 * T * T) * D ** 5 / 120) / Math.cos(p);
  return [lon * 180 / Math.PI, lat * 180 / Math.PI];
}
const dem = openRailDem(pathToFileURL(`${ROOT}/`));
// 圖磚原本的高程把像素值當成在像素左上角，整片偏了半格（約 9 公尺）。真的位置要往西、北各退半格。
const HALF = 360 / (4096 * 512) / 2;
const drawn = (x, y) => dem.ground(geo(x, y)), real = (x, y) => { const [lon, lat] = geo(x, y); return dem.ground([lon - HALF, lat + HALF * Math.cos(lat * Math.PI / 180)]); };

const wait = [], tiles = new Map();
let busy = 0;
async function get(url) {
  while (busy >= 6) await new Promise(r => wait.push(r));
  busy++;
  try { for (let n = 0; ; n++) try { return await fetch(url); } catch (e) { if (n > 4) throw e; await new Promise(r => setTimeout(r, 500 * (n + 1))); } }
  finally { busy--; wait.shift()?.(); }
}
// 河水模組（river93.js）會挖河床、修河岸，那些格子不能再動。回傳每格的代碼，0 是它沒碰的
const bands = new Map();
function river(id, land) {
  const n = +id.split('_N')[1] >> 4, file = `${ROOT}/ride/runtime/modules/rivers/river93/${n}.json`, code = new Uint8Array(4225);
  if (!bands.has(n)) bands.set(n, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});
  const packed = bands.get(n)[id];
  if (!packed) return code;
  const b = zlib.inflateRawSync(Buffer.from(packed, 'base64'));
  if (land.reduce((a, v) => Math.imul(a ^ v, 16777619), 2166136261) >>> 0 !== b.readUInt32BE(0)) return code;
  let p = 4;
  const next = () => { let x = 0, s = 0, c; do { c = b[p++]; x |= (c & 127) << s; s += 7; } while (c & 128); return x & 1 ? -(x + 1) / 2 : x / 2; };
  for (let k = 0; k < 4225;) { const m = next(), c = b[p++]; code.fill(c, k, k + m); k += m; }
  return code;
}
const slopes = JSON.parse(fs.readFileSync(`${ROOT}/ride/runtime/modules/ground/slopes.js`, 'utf8').match(/const DATA = (\{[^}]*\})/)[1]);
const tile = id => tiles.get(id) ?? tiles.set(id, (async () => {
  const url = `${TILES}tile/${id}.bin`, file = path.join(CACHE, url.slice(8).replace(/[^\w.-]+/g, '_'));
  if (!fs.existsSync(file)) {
    const r = await get(url);
    if (!r.ok && r.status !== 404) throw Error(url + ' ' + r.status);
    fs.writeFileSync(file, r.ok ? Buffer.from(await r.arrayBuffer()) : '404');
  }
  const b = fs.readFileSync(file);
  if (b[0] !== 31) return null;
  const t = JSON.parse(zlib.gunzipSync(b)), high = t[0];
  if (slopes[id]) { const row = Buffer.from(slopes[id], 'base64'); for (let i = 3, k = 0; i < row.length; i += 2) high[k += row[i]] += (row[i + 1] << 24 >> 24) * 10; }
  // 車包讀進來時的處理：水面 −1.2、陸地至少 0.67 公尺
  return {roads: t[3], land: t[1], river: river(id, t[1]), high: high.map((h, k) => Math.round((!t[1][k] && h < 95 ? -1.2 : Math.max(.67, h * .1)) * 10))};
})()).get(id);

// 林鐵的軌面高寫在車包裡（官方里程換算）
const pack = fs.readdirSync(`${ROOT}/ride/all/packs`).map(f => fs.readFileSync(`${ROOT}/ride/all/packs/${f}`, 'utf8')).find(s => s.includes('{"afr-main-1-a":[3'));
const open = pack.indexOf('{"afr-main-1-a":[3'), rise = JSON.parse(pack.slice(open, pack.indexOf('}', open) + 1));

const warm = new Set(); // 先把用得到的高程磚各讀一次，免得同一塊同時解好幾百遍
async function heat(rows) { for (const [x, y] of rows) { const k = key(Math.floor(x / 1500), Math.floor(y / 1500)); if (warm.has(k)) continue; warm.add(k); for (const a of [-1500, 0, 1500]) for (const b of [-1500, 0, 1500]) await drawn(x + a, y + b); } }

const rails = new Map(), bin = (map, x, y) => { const k = key(Math.floor(x / 50), Math.floor(y / 50)); return map.get(k) ?? map.set(k, []).get(k); };
const others = new Map();
for (const dir of ['all', 'tra']) {
  const stops = Object.fromEntries(read(`${ROOT}/ride/${dir}/runtime/catalog.js`, 'catalog').map(l => [l.id, l.stations.map(q => q.s)]));
  for (const file of fs.readdirSync(`${ROOT}/ride/${dir}/runtime/lines`)) {
    const line = file.slice(0, -3), P = /-[ab]$/.test(line) && read(`${ROOT}/ride/${dir}/runtime/lines/${file}`, 'railPath');
    if (!P) continue;
    if (!rise[line]) { for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20) || 1; for (let u = 0; u < n; u++) { const x = a[0] + (b[0] - a[0]) * u / n, y = a[1] + (b[1] - a[1]) * u / n; bin(others, x, y).push([x, y]); } } continue; }
    await heat(P);
    const H = read(`${ROOT}/ride/${dir}/runtime/physical/${file}`, 'railPhysical'), rows = [];
    for (let s = P[0][3], run = 0, i = 0; s < P.at(-1)[3]; s += 5) {
      while (run < H.runs.length - 1 && H.runs[run + 1][0] <= s) run++;
      while (i < P.length - 2 && P[i + 1][3] <= s) i++;
      const a = P[i], b = P[i + 1], f = (s - a[3]) / (b[3] - a[3] || 1), h = rise[line];
      rows.push({x: a[0] + f * (b[0] - a[0]), y: a[1] + f * (b[1] - a[1]), z: (h[i] + f * (h[i + 1] - h[i])) * .01, kind: H.types[H.runs[run][2]].kind, yard: 1 - ease((Math.min(...stops[line].map(q => Math.abs(q - s))) - 110) / 60)});
    }
    const gap = await Promise.all(rows.map(async r => r.kind === 0 ? Math.max(-KEEP, Math.min(KEEP, r.z - BED - await real(r.x, r.y))) : 0));
    rows.forEach((r, k) => {
      let sum = 0, all = 0;
      for (let q = Math.max(0, k - 8); q <= k + 8 && q < rows.length; q++) { const w = 9 - Math.abs(q - k); sum += w * gap[q]; all += w; }
      r.gap = sum / all;
      r.next = rows[k + 1];
      bin(rails, r.x, r.y).push(r);
    });
  }
}
const around = (map, x, y, far) => { const out = [], n = Math.ceil(far / 50), I = Math.floor(x / 50), J = Math.floor(y / 50); for (let p = I - n; p <= I + n; p++) for (let q = J - n; q <= J + n; q++) for (const r of map.get(key(p, q)) ?? []) out.push(r); return out; };

const nodes = new Set();
for (const list of rails.values()) for (const r of list) { const I = Math.round(r.x / 20), J = Math.round(r.y / 20); for (let p = I - 5; p <= I + 5; p++) for (let q = J - 5; q <= J + 5; q++) if (Math.hypot(p * 20 - r.x, q * 20 - r.y) < OUT) nodes.add(key(p, q)); }
const moved = {}, sizes = [];
await Promise.all([...nodes].map(async k => {
  const j = Math.round(k / BIG), i = k - j * BIG, x = i * 20, y = j * 20, id = `E${Math.floor(i / 64)}_N${Math.floor(j / 64)}`, t = await tile(id);
  if (!t) return;
  const at = i - 64 * Math.floor(i / 64) + 65 * (j - 64 * Math.floor(j / 64)), was = t.high[at] * .1;
  if (t.land[at] === 0) return;
  let bank = 9;
  for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const u = i + p, v = j + q, o = await tile(`E${Math.floor(u / 64)}_N${Math.floor(v / 64)}`); if (o?.river[u - 64 * Math.floor(u / 64) + 65 * (v - 64 * Math.floor(v / 64))]) bank = Math.min(bank, Math.max(Math.abs(p), Math.abs(q))); }
  if (bank < 2) return;
  let best, d = 1e9, bore = 1e9, sum = 0, all = 0;
  for (const r of around(rails, x, y, OUT)) {
    const l = Math.hypot(r.x - x, r.y - y);
    if (r.kind === 2) { bore = Math.min(bore, l); continue; }
    if (l > OUT) continue;
    const w = 1 / (l * l + 25);
    sum += w * r.gap; all += w;
    if (l < d) { d = l; best = r; }
  }
  if (!best) return;
  let other = 1e9;
  for (const [X, Y] of around(others, x, y, 70)) other = Math.min(other, Math.hypot(X - x, Y - y));
  const far = ease((d - 40) / 45), near = far < 1 ? await real(x, y) + sum / all * (1 - ease((d - 8) / 62)) : 0;
  let now = near * (1 - far) + (far > 0 ? await drawn(x, y) * far : 0);
  const flat = best.yard * (1 - ease((d - 22) / 24));
  if (best.kind === 0) now += flat * (best.z - BED - now);
  now = was + (now - was) * ease((bore - 26) / 24) * ease((other - 40) / 30) * (bank < 3 ? .5 : 1);
  const change = Math.round(now * 10) - t.high[at];
  if (!change || now < .67) return;
  sizes.push(change);
  for (const e of new Set([Math.floor(i / 64), Math.ceil(i / 64) - 1])) for (const n of new Set([Math.floor(j / 64), Math.ceil(j / 64) - 1]))
    if (await tile(`E${e}_N${n}`)) (moved[`E${e}_N${n}`] ??= []).push([i - e * 64 + 65 * (j - n * 64), change]);
}));
dem.close();

// 跨過軌道的路。路面從軌頂往兩邊接回山坡，算出每一點該有的高度，hill.js 再把路基修到這個高度。
// 沿路網往外走，岔路也一起算；走到跟山坡一樣高就停。
const SPAN = 90, FLUSH = 3.6, drop = d => .12 * d + .15 * Math.max(0, d - 25); // SPAN：最遠修到離軌幾公尺；FLUSH：離軌中心多近之內跟軌頂齊平；drop：走 d 公尺最多升降多少
const after = new Map();
for (const [id, wait] of tiles) { const t = await wait; if (!t) continue; const h = t.high.map(v => v * .1); for (const [k, c] of moved[id] ?? []) h[k] += c * .1; after.set(id, h); }
const height = (x, y, from = after) => {
  const E = Math.floor(x / 1280), N = Math.floor(y / 1280), h = from.get(`E${E}_N${N}`); if (!h) return null;
  const u = x / 20 - E * 64, v = y / 20 - N * 64, k = (u | 0) + (v | 0) * 65, s = u % 1, t = v % 1;
  return s + t <= 1 ? h[k] * (1 - s - t) + h[k + 1] * s + h[k + 65] * t : h[k + 66] * (s + t - 1) + h[k + 65] * (1 - s) + h[k + 1] * (1 - t);
};
const touch = (x, y, far) => { // 最近的林鐵軌道：距離、軌面高、種類
  let best = null;
  for (const r of around(rails, x, y, far)) { const q = r.next; if (!q) continue; const dx = q.x - r.x, dy = q.y - r.y, f = Math.max(0, Math.min(1, ((x - r.x) * dx + (y - r.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - r.x - dx * f, y - r.y - dy * f); if (d < far && d < (best?.d ?? 1e9)) best = {d, z: r.z + (q.z - r.z) * f, kind: r.kind, r}; }
  return best;
};
const high = row => row[0] < 0 && row.some((v, k) => k && k % 3 === 0 && v >= 12); // 車包當成架空的橋；其餘用橋格式記的是平面的路
const dots = new Map(), dot = (x, y) => { for (const a of [0, -1, 1]) for (const b of [0, -1, 1]) { const o = dots.get(key(Math.round(x) + a, Math.round(y) + b)); if (o && Math.hypot(o.x - x, o.y - y) < .6) return o; } const o = {x, y, to: [], d: 1e9, w: 0}; dots.set(key(Math.round(x), Math.round(y)), o); return o; };
const gates = [];
for (const [id, wait] of tiles) {
  const t = await wait, [E, N] = id.slice(1).split('_N').map(Number);
  for (const row of t?.roads ?? []) {
    if (high(row)) continue;
    const c = row[0] < 0 ? 3 : 2;
    for (let i = 1 + c; i + 1 < row.length; i += c) {
      const ax = E * 1280 + row[i - c] * .25, ay = N * 1280 + row[i + 1 - c] * .25, bx = E * 1280 + row[i] * .25, by = N * 1280 + row[i + 1] * .25, l = Math.hypot(bx - ax, by - ay);
      if (!l || !touch((ax + bx) / 2, (ay + by) / 2, 90 + l / 2)) continue;
      const n = Math.ceil(l / 3);
      for (let u = 0, a = dot(ax, ay); u < n; u++) {
        const b = u === n - 1 ? dot(bx, by) : dot(ax + (bx - ax) * (u + 1) / n, ay + (by - ay) * (u + 1) / n), w = Math.abs(row[0]) * .05;
        if (a !== b) { a.to.push(b); b.to.push(a); a.w = Math.max(a.w, w); b.w = Math.max(b.w, w); }
        a = b;
      }
    }
  }
}
for (const o of new Set(dots.values())) {
  const q = o.at = touch(o.x, o.y, 40);
  if (!q || q.kind !== 0 || q.d > 1.1 || o.to.some(p => (p.at ?? touch(p.x, p.y, 40))?.d < q.d)) continue;
  const side = p => Math.sign((q.r.next.x - q.r.x) * (p.y - q.r.y) - (q.r.next.y - q.r.y) * (p.x - q.r.x));
  const reach = (p, from, n) => { while (n-- && p.to.length === 2) [p, from] = [p.to.find(k => k !== from) ?? p, p]; return p; };
  if (new Set(o.to.map(p => side(reach(p, o, 2)))).size < 2) continue; // 只碰到、沒有跨過去
  gates.push(Object.assign(o, {top: q.z}));
}
const ground = o => { // 山坡切到軌道邊之後的高度，跟 hill.js 同一套
  const h = height(o.x, o.y), q = o.at;
  return h === null ? null : !q || q.kind !== 0 ? h : Math.max(q.z - BED - .75 * Math.max(0, q.d - 3.2), Math.min(h, q.z - BED + 1.2 * Math.max(0, q.d - 4.2)));
};
for (const g of gates) {
  const run = new Map([[g, 0]]), open = [g];
  while (open.length) {
    open.sort((a, b) => run.get(b) - run.get(a));
    const o = open.pop(), d = run.get(o), free = ground(o);
    if (free === null) continue;
    if (d < o.d) Object.assign(o, {d, gate: g, free, high: Math.min(o.at ? o.at.z - .05 + .6 * Math.max(0, o.at.d - o.w - 5.5) : 1e9, Math.max(g.top - .05 - drop(d), Math.min(g.top - .05 + drop(d), free)))});
    if (d >= SPAN || d > 8 && Math.abs(o.high - free) < .02) continue;
    for (const p of o.to) { const e = d + ((p.at?.d ?? 99) < FLUSH ? 0 : Math.hypot(p.x - o.x, p.y - o.y)); if (e < (run.get(p) ?? 1e9)) { run.set(p, e); if (!open.includes(p)) open.push(p); } }
  }
}
// 街道資料接不成平交道的地方，開列車頁（drive/crossing.js）自己鋪一條直路跨過去，坡度最多一成。山上這三處也要有路基。
// 東、北、軌道的轉角、路斜幾度，都是那一頁算出來的位置；最前面是平交道編號
const OWN = [['x2057-26042', 205671.7, 2604247.9, -113.1, -47.8], ['x2160-26000', 215970.4, 2600016, -86, 49], ['x2311-26014', 231063.2, 2601401.7, -28.2, 51.5]];
for (const [id, x, y, turn, lean] of OWN) {
  const C = Math.cos(turn * Math.PI / 180), S = Math.sin(turn * Math.PI / 180), k = Math.tan(lean * Math.PI / 180), l = Math.hypot(1, k), way = [(C - k * S) / l, (S + k * C) / l], rail = touch(x, y, 40);
  if (!rail) throw Error('附近沒有軌道：' + id);
  const add = d => { const o = {x: x + way[0] * d, y: y + way[1] * d, to: [], w: 3.5}, far = Math.abs(d), most = .055 * Math.max(0, far - 8) + .4 * Math.max(0, far - 19); o.at = touch(o.x, o.y, 40); o.free = ground(o); return Object.assign(o, {d: far, top: rail.z, high: Math.min(o.at ? o.at.z - .05 + .6 * Math.max(0, o.at.d - o.w - 5.5) : 1e9, Math.max(rail.z - .2 - most, Math.min(rail.z - .2 + most, o.free)))}); };
  const g = add(0), mine = [g];
  gates.push(Object.assign(g, {gate: g}));
  dots.set(id, g);
  for (const side of [-1, 1]) for (let d = 3, last = g; d <= 45; d += 3) {
    const o = Object.assign(add(side * d), {gate: g});
    if (o.free === null) break;
    last.to.push(o); o.to.push(last); dots.set(id + side + d, o); mine.push(o); last = o;
    if (d > 21 && Math.abs(o.high - o.free) < .02) break;
  }
  // 旁邊的路跟這條路接近同高，填土才不會蓋上來，也不會把路邊挖空
  for (const o of new Set(dots.values())) {
    if (mine.includes(o)) continue;
    const far = q => Math.hypot(o.x - q.x, o.y - q.y), q = mine.reduce((p, q) => far(q) < far(p) ? q : p), more = .25 * Math.max(0, far(q) - o.w - 7);
    if (far(q) < 30) { o.low = q.high + more; o.lift = q.high - more; }
  }
}
// 貼著軌道走的路會壓在切坡或路肩上，路面跟著歪。軌道附近的路也沿路修順、整平，離開軌道 22～30 公尺淡回山坡
const all = [...new Set(dots.values())].filter(o => (o.free ??= ground(o)) !== null);
for (const o of all) { o.high ??= o.free; o.keep = o.gate ? 1 : o.at ? 1 - ease((o.at.d - 22) / 8) : 0; o.cap = Math.min(o.low ?? 1e9, o.at ? o.at.z - .05 + .6 * Math.max(0, o.at.d - o.w - 5.5) : 1e9); o.high = Math.min(o.cap, Math.max(o.lift ?? -1e9, o.high)); }
for (let n = 0; n < 12; n++) {
  const next = all.map(o => { const near = o.to.filter(p => p.keep !== undefined); return o.gate || !near.length ? null : ['high', 'keep'].map(k => (o[k] + near.reduce((a, p) => a + p[k], 0) / near.length) / 2); });
  all.forEach((o, i) => { if (next[i]) { o.high = Math.min(o.cap, Math.max(o.lift ?? -1e9, next[i][0])); o.keep = Math.max(o.keep, next[i][1]); } });
}
const tilt = o => { // 路面兩側差多少
  let most = 0;
  for (const p of o.to) { const l = Math.hypot(p.x - o.x, p.y - o.y) || 1, [a, b] = [1, -1].map(k => { const x = o.x - (p.y - o.y) / l * o.w * k, y = o.y + (p.x - o.x) / l * o.w * k; return ground({x, y, at: touch(x, y, 40)}) ?? o.free; }); most = Math.max(most, Math.abs(a - o.high), Math.abs(b - o.high)); }
  return most;
};
for (const o of all) o.off = o.keep > .02 ? Math.max(Math.abs(o.high - o.free), tilt(o)) : 0;
// 每一小段路存十個整數：兩端的東、北、高（公尺的十分之一、百分之一），半寬、影響到離路中心多遠、兩端修到幾成
const paths = {};
for (const o of all) for (const p of o.to) {
  if (p.keep === undefined || o.x > p.x || o.x === p.x && o.y >= p.y) continue;
  const far = Math.max(o.off, p.off), w = Math.max(o.w, p.w), wide = w + 4 + far / .75;
  if (far < .12) continue;
  for (const id of after.keys()) {
    const [E, N] = id.slice(1).split('_N').map(n => n * 1280);
    if (p.x + wide < E || o.x - wide > E + 1280 || Math.max(o.y, p.y) + wide < N || Math.min(o.y, p.y) - wide > N + 1280) continue;
    (paths[id] ??= []).push([o.x - E, o.y - N, o.high, p.x - E, p.y - N, p.high, w, wide, o.keep * 10, p.keep * 10]);
  }
}
const ways = {};
for (const id of Object.keys(paths).sort()) {
  const base = Math.floor(Math.min(...paths[id].flatMap(q => [q[2], q[5]]))), out = Buffer.alloc(2 + paths[id].length * 20);
  out.writeUInt16LE(base);
  paths[id].forEach((q, i) => q.forEach((v, k) => { const p = 2 + i * 20 + k * 2; if (k === 2 || k === 5) out.writeUInt16LE(Math.round((v - base) * 100), p); else out.writeInt16LE(Math.round(v * 10), p); }));
  ways[id] = out.toString('base64');
}
if (process.argv[3]) for (const g of gates) { const own = [...new Set(dots.values())].filter(o => o.gate === g); console.log('平交道', g.x.toFixed(0), g.y.toFixed(0), '寬', (g.w * 2).toFixed(1), '修', own.length, '點、最遠', Math.max(...own.map(o => o.d)).toFixed(0), 'm、填最多', Math.max(...own.map(o => o.high - o.free)).toFixed(1), '切最多', Math.max(...own.map(o => o.free - o.high)).toFixed(1), '遠端還差', Math.max(0, ...own.filter(o => o.d > SPAN - 3).map(o => Math.abs(o.high - o.free))).toFixed(1)); }

// 車包畫公路橋：橋面比軌面低 1.4 公尺以上當作從底下穿過，否則抬高 7.5 公尺跨過去。地面接回來之後，貼著路面的短橋（跟平面的路重複收錄）
// 會從「底下穿過」變成憑空冒出高架橋。這幾段拿掉，底下平面的路還在。每塊記要拿掉第幾條路
const before = new Map(), gone = {};
for (const [id, wait] of tiles) { const t = await wait; if (t) before.set(id, t.high.map(v => v * .1)); }
for (const [id, wait] of tiles) {
  const t = await wait, [E, N] = id.slice(1).split('_N').map(Number);
  for (const [n, row] of (t?.roads ?? []).entries()) {
    if (!high(row)) continue;
    const most = [-1e9, -1e9];
    for (let i = 4; i + 2 < row.length; i += 3) {
      const a = [row[i - 3] * .25, row[i - 2] * .25, row[i - 1] * .1], b = [row[i] * .25, row[i + 1] * .25, row[i + 2] * .1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 10));
      for (let k = 1; k <= m; k++) {
        const [p, q] = [k - 1, k].map(u => a.map((v, c) => v + (b[c] - v) * u / m + [E, N, 0][c] * 1280)), rail = touch((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 7 - row[0] * .05 + l / m / 2);
        if (rail && rail.kind !== 1) [before, after].forEach((from, c) => { for (const z of [p, q]) most[c] = Math.max(most[c], height(z[0], z[1], from) + z[2] + .22 - rail.z); });
      }
    }
    if (most[0] >= -1.4 || most[1] < -1.4) continue;
    const on = (o, x, y) => { const c = o[0] < 0 ? 3 : 2; for (let j = 1 + c; j + 1 < o.length; j += c) { const u = o[j] - o[j - c], v = o[j + 1] - o[j + 1 - c], f = Math.max(0, Math.min(1, ((x - o[j - c]) * u + (y - o[j + 1 - c]) * v) / (u * u + v * v || 1))); if (Math.hypot(x - o[j - c] - u * f, y - o[j + 1 - c] - v * f) < 4) return true; } }; // 單位 0.25 公尺
    const flat = t.roads.some(o => !high(o) && row.every((x, k) => k % 3 !== 1 || on(o, x, row[k + 1])));
    if (!flat) console.log('要看一下：會冒出高架橋，底下也沒有平面的路', id, n);
    else (gone[id] ??= []).push(n);
  }
}
// 每格三個位元組：跟前一格差幾格、改了幾公寸（兩個位元組）；最前面三個位元組是這些格原高度的檢查碼，圖磚或 slopes.js 換版對不上就不改
const out = {};
for (const id of Object.keys(moved).sort()) {
  const high = (await tile(id)).high, list = moved[id].sort((a, b) => a[0] - b[0]);
  const sum = list.reduce((a, [k]) => a * 31 + high[k] & 0xffffff, 0), bytes = [sum >> 16, sum >> 8 & 255, sum & 255];
  let last = 0;
  for (const [k, d] of list) {
    while (k - last > 255) { bytes.push(255, 0, 0); last += 255; }
    bytes.push(k - last, d >> 8 & 255, d & 255);
    last = k;
  }
  out[id] = Buffer.from(bytes).toString('base64');
}
sizes.sort((a, b) => a - b);
// 官方平交道在哪裡過軌道。車包的標誌表漏了一些，街道模組靠這份補認；只收真的有路跨過去的
const official = [];
for (const file of fs.readdirSync(`${ROOT}/drive/data/track`)) {
  const line = file.replace('.json', '');
  if (!rise[line]) continue;
  const P = read(`${ROOT}/ride/all/runtime/lines/${line}.js`, 'railPath');
  for (const {m} of JSON.parse(fs.readFileSync(`${ROOT}/drive/data/track/${file}`, 'utf8')).crossings ?? []) {
    let i = 0;
    while (i < P.length - 2 && P[i + 1][3] < m) i++;
    const f = (m - P[i][3]) / (P[i + 1][3] - P[i][3]), far = g => Math.hypot(P[i][0] + f * (P[i + 1][0] - P[i][0]) - g.x, P[i][1] + f * (P[i + 1][1] - P[i][1]) - g.y), g = gates.reduce((a, b) => far(b) < far(a) ? b : a);
    if (far(g) < 12 && !official.some(([x, y]) => Math.hypot(x - g.x, y - g.y) < 6)) official.push([+g.x.toFixed(1), +g.y.toFixed(1)]);
  }
}
const text = `// 由 scripts/build_ride_hills.mjs 產生，不要手改。用法見 hill.js。\nwindow.hillTiles = "${TILES.match(/roads-\w+/)[0]}";\nwindow.hillData = ${JSON.stringify(out).replace(/","/g, '",\n"')};\nwindow.hillRoads = ${JSON.stringify(ways).replace(/","/g, '",\n"')};\nwindow.hillGone = ${JSON.stringify(gone)};\nwindow.hillGates = ${JSON.stringify(official)};\n`, file = `${ROOT}/ride/all/runtime/modules/ground/hill-data.js`;
fs.writeFileSync(file, text);
console.log('改到的格', sizes.length, '圖磚', Object.keys(out).length, '改幾公尺 1/25/50/75/99%', [.01, .25, .5, .75, .99].map(q => (sizes[Math.floor(q * (sizes.length - 1))] / 10).toFixed(1)).join(' '), '跨軌的路', gates.length, '官方平交道', official.length, '拿掉短橋', JSON.stringify(gone), '小段', Object.values(paths).reduce((a, q) => a + q.length, 0), '檔案', text.length);
