// 產生 ride/runtime/modules/ground/slopes.js：把圖磚裡沿軌挖平之後留下的直壁，改成從路基往外慢慢升上去的山坡；
// 軌道比地面高很多的平面段，也把地面墊成山坡，不再是一道高牆。
// 地形圖磚出圖時，軌道左右各約 45 公尺壓到軌面高，外緣一格 20 公尺就跳回原本的山高，山區會變成幾十公尺的直壁。
// 這裡只算「直壁附近、路基以外」的格點：路基與 130 公尺外的山不動，中間重新接順。
// node scripts/build_ride_slopes.mjs <圖磚快取夾>　快取裡沒有的會去素材站抓。
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), CACHE = process.argv[2];
if (!CACHE) throw Error('要給圖磚快取夾');
const TILES = 'https://tiles.railisland.tw/' + fs.readFileSync(`${ROOT}/ride/all/assets.js`, 'utf8').match(/street\/1\/roads-\w+\//)[0];
// 直壁門檻（每 20 公尺）、車站兩側不動的寬度（月台與側線不能埋）、往外與沿線各接多遠
const WALL = 26, YARD = 42, OUT = 132, ALONG = 100, CUT = .8; // CUT：切坡每公尺最多升這麼多，再往外原本的山照舊
const DROP = 8, LIFT = 80; // 軌面比地面高過這麼多就墊高；墊高的沿線接這麼遠
const BIG = 1e6, key = (i, j) => i + j * BIG, split = k => { const j = Math.round(k / BIG); return [k - j * BIG, j]; };

const read = (file, name) => JSON.parse(fs.readFileSync(file, 'utf8').replace(RegExp(`^window\\.${name}=`), '').replace(/;\s*$/, ''));
const tiles = new Map();
async function tile(id) {
  if (tiles.has(id)) return tiles.get(id);
  const url = `${TILES}tile/${id}.bin`, file = path.join(CACHE, url.slice(8).replace(/[^\w.-]+/g, '_'));
  let data = null;
  if (!fs.existsSync(file)) {
    const r = await fetch(url);
    if (r.ok) fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    else if (r.status === 404) fs.writeFileSync(file, '404');
    else throw Error(url + ' ' + r.status);
  }
  const b = fs.readFileSync(file);
  if (b[0] === 31) data = JSON.parse(zlib.gunzipSync(b));
  tiles.set(id, data);
  return data;
}

// 林鐵的軌面高寫在車包裡（官方里程換算），其他路線直接在路線檔
const pack = fs.readdirSync(`${ROOT}/ride/all/packs`).map(f => fs.readFileSync(`${ROOT}/ride/all/packs/${f}`, 'utf8')).find(s => s.includes('{"afr-main-1-a":[3'));
const open = pack.indexOf('{"afr-main-1-a":[3'), rise = JSON.parse(pack.slice(open, pack.indexOf('}', open) + 1));

const near = new Map(), bed = new Map(), beside = new Map(), roof = new Map(); // bed：車包畫地面時會壓到軌面下的格；roof：隧道上方的土至少要留到多高
for (const dir of ['all', 'tra']) {
 const catalog = Object.fromEntries(read(`${ROOT}/ride/${dir}/runtime/catalog.js`, 'catalog').map(l => [l.id, l.stations.map(q => q.s)]));
 for (const file of fs.readdirSync(`${ROOT}/ride/${dir}/runtime/lines`)) {
  const line = file.replace(/\.js$/, '');
  if (!/-[ab]$/.test(line)) continue;
  const stops = catalog[line] ?? [], mine = new Set();
  beside.set(line, mine);
  let P, H;
  try {
    P = read(`${ROOT}/ride/${dir}/runtime/lines/${file}`, 'railPath');
    H = read(`${ROOT}/ride/${dir}/runtime/physical/${file}`, 'railPhysical');
  } catch { continue; }
  let run = 0, i = 0;
  for (let s = 0; s < P.at(-1)[3]; s += 4) {
    while (run < H.runs.length - 1 && H.runs[run + 1][0] <= s) run++;
    while (i < P.length - 2 && P[i + 1][3] <= s) i++;
    const a = P[i], b = P[i + 1], f = (s - a[3]) / (b[3] - a[3] || 1), h = n => rise[line] ? rise[line][n] * .01 : P[n][2];
    const x = a[0] + f * (b[0] - a[0]), y = a[1] + f * (b[1] - a[1]), z = h(i) + f * (h(i + 1) - h(i)), I = Math.round(x / 20), J = Math.round(y / 20), keep = stops.some(q => Math.abs(q - s) < 150) ? YARD : 0;
    if (H.types[H.runs[run][2]].kind === 2) {
      for (let p = I - 1; p <= I + 1; p++) for (let q = J - 1; q <= J + 1; q++) if (Math.hypot(p * 20 - x, q * 20 - y) < 26) roof.set(key(p, q), Math.max(roof.get(key(p, q)) ?? 0, z + 15));
      continue;
    }
    // 跟車包建地形磚的壓低範圍同一個算法
    for (let p = Math.floor(x / 20 - .46); p <= Math.ceil(x / 20 + .46); p++) for (let q = Math.floor(y / 20 - .46); q <= Math.ceil(y / 20 + .46); q++) bed.set(key(p, q), Math.min(bed.get(key(p, q)) ?? 9e9, z - .64));
    for (let p = I - 7; p <= I + 7; p++) for (let q = J - 7; q <= J + 7; q++) {
      const d = Math.hypot(p * 20 - x, q * 20 - y), k = key(p, q), o = near.get(k);
      if (d > OUT) continue;
      mine.add(k);
      if (!o || d < o.d) near.set(k, {d, z, line, s, kind: H.types[H.runs[run][2]].kind, keep: Math.max(keep, o?.keep ?? 0)});
      else if (keep > o.keep) o.keep = keep;
    }
  }
 }
}

const H = new Map(), land = new Map(), wet = new Set(); // wet：路或水旁邊，那裡的高差多半是橋，不墊
await (async () => {
  const ids = new Set();
  for (const k of near.keys()) { const [i, j] = split(k); for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) ids.add(`E${Math.floor((i + a) / 64)}_N${Math.floor((j + b) / 64)}`); }
  for (const id of ids) {
    const t = await tile(id);
    if (!t) continue;
    const [e, n] = id.slice(1).split('_N').map(Number);
    for (let k = 0; k < 4225; k++) { const g = key(e * 64 + k % 65, n * 64 + (k / 65 | 0)); H.set(g, t[0][k] * .1); land.set(g, t[1][k]); if (t[1][k] === 0) for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) wet.add(g + a + b * BIG); }
    for (const row of [...t[3], ...t[5] || []]) {
      const c = row[0] < 0 ? 3 : 2;
      for (let q = 1; q + c < row.length; q += c) {
        const x = row[q] / 80, y = row[q + 1] / 80, X = row[q + c] / 80, Y = row[q + c + 1] / 80, m = Math.ceil(Math.hypot(X - x, Y - y) * 2) || 1;
        for (let u = 0; u <= m; u++) wet.add(key(e * 64 + Math.round(x + (X - x) * u / m), n * 64 + Math.round(y + (Y - y) * u / m)));
      }
    }
  }
})();
const side = [[1, 0], [-1, 0], [0, 1], [0, -1]], base = k => bed.has(k) ? Math.min(H.get(k), bed.get(k)) : H.get(k);
const free = k => { const o = near.get(k); return o && !bed.has(k) && o.d > o.keep && H.has(k) && land.get(k) !== 0; };

// 直壁的腳跟軌面差不多高、離軌 75 公尺內，才是挖平留下的；天然的崖不動
const zone = new Map();
let walls = 0, queue = [];
for (const [k, o] of near) {
  if (!H.has(k) || Math.abs(base(k) - o.z) > 14 || o.d > 75) continue;
  const [i, j] = split(k);
  for (const [a, b] of side) {
    const m = key(i + a, j + b);
    if (!H.has(m) || base(m) - base(k) < WALL) continue;
    walls++;
    for (const q of [k, m]) if (free(q) && !zone.has(q)) { zone.set(q, 0); queue.push(q); }
  }
}
const low = k => free(k) || bed.has(k) && !near.get(k)?.keep && H.get(k) < bed.get(k) - 2 && land.get(k) !== 0 && !roof.has(k);
function spread(list, far, mark) {
  while (list.length) {
    const next = [];
    for (const k of list) {
      const [i, j] = split(k), d = zone.get(k) + 20;
      if (d <= far) for (const [a, b] of side) { const m = key(i + a, j + b); if (!zone.has(m) && (mark ? low(m) && !wet.has(m) : free(m))) { zone.set(m, d); mark?.add(m); next.push(m); } }
    }
    list = next;
  }
}
spread(queue, ALONG);
const lift = new Set(), high = [], pin = new Set();
for (const [k, z] of bed) if (near.get(k)?.kind === 0 && near.get(k).d <= 14 && !near.get(k).keep && H.get(k) < z - DROP && land.get(k) !== 0 && !wet.has(k) && !roof.has(k)) { zone.set(k, 0); lift.add(k); pin.add(k); high.push(k); }
spread(high, LIFT, lift);
// 中間像繃一張膜：每格取四鄰平均，兩邊固定
const keep = new Map([...zone.keys()].map(k => [k, Math.min(H.get(k), near.get(k).z + CUT * Math.max(0, near.get(k).d - 26))])); // 不會壓到比這更低
const fresh = new Map([...zone.keys()].map(k => [k, H.get(k)])), get = k => fresh.get(k) ?? base(k);
const links = [...zone.keys()].map(k => { const [i, j] = split(k); return [k, side.map(([a, b]) => key(i + a, j + b)).filter(m => H.has(m))]; });
for (let round = 0, most = 9; round < 4000 && most > .004; round++) {
  most = 0;
  for (const [k, list] of links) {
    let sum = 0;
    for (const m of list) sum += get(m);
    const h = fresh.get(k), least = lift.has(k) ? H.get(k) : Math.max(keep.get(k), roof.has(k) ? Math.min(H.get(k), roof.get(k)) : -99);
    const now = pin.has(k) ? bed.get(k) - 2 : Math.min(bed.has(k) ? bed.get(k) - 1 : 9e9, Math.max(least, h + 1.6 * (sum / list.length - h)));
    fresh.set(k, now);
    most = Math.max(most, Math.abs(now - h));
  }
}

const steep = f => { const n = new Map(); for (const k of zone.keys()) { const [i, j] = split(k); for (const [a, b] of side) { const m = key(i + a, j + b); if (H.has(m) && Math.abs(f(m) - f(k)) >= WALL) { const l = near.get(k).line; n.set(l, (n.get(l) || 0) + 1); } } } return n; };
const before = steep(base), after = steep(get), total = m => [...m.values()].reduce((a, b) => a + b, 0);
console.log('直壁', walls, '墊高', lift.size, '範圍格', zone.size, '範圍內陡的邊', total(before), '→', total(after), JSON.stringify(Object.fromEntries(after)));

// 每格兩個位元組：跟前一格差幾格、改了幾公尺；前面三個位元組是原本高度的檢查碼，圖磚換版對不上就不改
const out = {}, moved = new Map();
for (const k of zone.keys()) { const d = Math.round(fresh.get(k) - H.get(k)); if (d) moved.set(k, Math.max(-127, Math.min(127, d))); }
for (const [k, d] of moved) {
  const [i, j] = split(k);
  for (const e of new Set([Math.floor(i / 64), Math.ceil(i / 64) - 1])) for (const n of new Set([Math.floor(j / 64), Math.ceil(j / 64) - 1]))
    if (tiles.get(`E${e}_N${n}`)) (out[`E${e}_N${n}`] ??= []).push([i - e * 64 + 65 * (j - n * 64), d]);
}
for (const id in out) {
  const sum = tiles.get(id)[0].reduce((a, b) => a * 31 + b & 0xffffff, 0), bytes = [sum >> 16, sum >> 8 & 255, sum & 255];
  let last = 0;
  for (const [k, d] of out[id].sort((a, b) => a[0] - b[0])) {
    while (k - last > 255) { bytes.push(255, 0); last += 255; }
    bytes.push(k - last, d & 255);
    last = k;
  }
  out[id] = Buffer.from(bytes).toString('base64');
}
const lines = [...beside].map(([line, set]) => [line, [...set].filter(k => Math.abs(moved.get(k)) > 3).length]).filter(q => q[1] > 12);
console.log('改到的格', moved.size, '圖磚', Object.keys(out).length, '最多', Math.max(...moved.values()), Math.min(...moved.values()));
console.log('要掛的路線', lines.map(q => q.join(' ')).join('、'));

const file = `${ROOT}/ride/runtime/modules/ground/slopes.js`, code = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
const text = JSON.stringify(out).replace(/","/g, '",\n"');
fs.writeFileSync(file, code.replace(/const DATA = \{[^}]*\};/, `const DATA = ${text};`).replace(/roads-\w+/, TILES.match(/roads-\w+/)[0]));
console.log('寫入', path.relative(ROOT, file), text.length);
