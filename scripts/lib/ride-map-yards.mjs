// 列車視角補畫股道的離線幾何。車窗的線路、曲線平滑與補畫側線直接執行 ride/tra 的原始檔，
// 地圖路網直接用 rail-3d/physical，兩邊都換到「全線里程 s、橫距（行進方向右側為正）」。
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {around, lay, dress} from '../../ride/tra/runtime/trip/joint.mjs';

export const STEP = 2;          // 主程式每 2 m 畫一格軌道，資料也對齊同一格
export const LATERAL = 60;      // 只補本線兩側 60 m 內（鄰車離走廊 60 m 內都會畫，見 trip/track.mjs 的 laneOn）
export const BACK = 1160, AHEAD = 1024;   // 資料範圍：起點站後（車尾視角往後看）到終點站前方，都是鄰車會畫到的最遠處
const LATE = {'tra-west-north-a': {汐科: 290}, 'tra-west-north-b': {平鎮: 130}};   // 地圖停車的地方在車窗站點前方這麼遠，場景也跟著畫遠（joint.mjs 的 dress）
export const ahead = t => AHEAD + (LATE[t.id]?.[t.b.name] || 0);
export const smooth = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export function find(list, value, key) { let a = 0, b = list.length; while (a + 1 < b) { const m = a + b >> 1; if ((key == null ? list[m] : list[m][key]) <= value) a = m; else b = m; } return a; }

// ---- 經緯度→TWD97 TM2（中央經線 121°）。Krüger 級數，台灣範圍誤差小於 1 mm。
const F = 1 / 298.257222101, A = 6378137, n = F / (2 - F), A0 = A / (1 + n) * (1 + n ** 2 / 4 + n ** 4 / 64), K0 = .9999;
const AL = [n / 2 - 2 * n ** 2 / 3 + 5 * n ** 3 / 16, 13 * n ** 2 / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240], Q0 = 2 * Math.sqrt(n) / (1 + n);
export function tm2(lon, lat) {
  const p = lat * Math.PI / 180, l = (lon - 121) * Math.PI / 180, t = Math.sinh(Math.atanh(Math.sin(p)) - Q0 * Math.atanh(Q0 * Math.sin(p)));
  const x = Math.atan2(t, Math.cos(l)), y = Math.atanh(Math.sin(l) / Math.sqrt(1 + t * t)); let E = y, N = x;
  AL.forEach((c, i) => { const j = 2 * (i + 1); E += c * Math.cos(j * x) * Math.sinh(j * y); N += c * Math.sin(j * x) * Math.cosh(j * y); });
  return [250000 + K0 * A0 * E, K0 * A0 * N];
}

// ---- 車窗線路 ----
export function loadCab(root) {
  const base = root + '/ride/tra/runtime/', read = f => fs.readFileSync(base + f, 'utf8');
  const win = {console, URL, URLSearchParams, Float64Array, WeakMap, Set, Map, Math, Number, Object, Array, isFinite};
  win.window = win; win.globalThis = win; win.location = {search: '', href: 'http://x/ride/tra/view/'};
  win.document = {baseURI: 'http://x/ride/tra/runtime/', currentScript: null};
  vm.createContext(win);
  const run = f => vm.runInContext(read(f), win, {filename: f});
  run('catalog.js'); run('modules/curves/data/js/index.js'); run('modules/curves/curve90.js');
  const lines = new Map(win.catalog.map(l => [l.id, l])), cache = new Map();
  const linear = (p, s) => { const a = Math.min(p.length - 2, find(p, s, 3)), q = p[a], w = p[a + 1], x = (s - q[3]) / (w[3] - q[3] || 1); return [q[0] + x * (w[0] - q[0]), q[1] + x * (w[1] - q[1]), q[2] + Math.max(0, Math.min(1, x)) * (w[2] - q[2]), s, q[4]]; };
  function line(id) {
    if (cache.has(id)) return cache.get(id);
    const row = {...lines.get(id)}; if (!row.id) throw Error('沒有線路 ' + id);
    run('lines/' + id + '.js'); row.p = win.railPath; run('physical/' + id + '.js'); const physical = win.railPhysical;
    try { run('modules/curves/data/js/' + id + '.js'); } catch {}
    const pts = win.curve90.path(row.p, row), at = win.curve90.position(pts, row, {s: 0}, s => linear(pts, s)), t = win.curve90.physical(physical, row);
    const L = {id, stations: row.stations, pts, at, types: t.types, parallel: t.parallel, runs: t.runs, length: pts.at(-1)[3]};
    cache.set(id, L); return L;
  }
  return {line, ids: [...lines.keys()].filter(id => id.startsWith('tra-')), lines};
}
// 換線車站與線路端點（ride/tra/joints.js）：站外照共用路徑走，等於換了一條中心線。ends 是 joint.mjs around() 的回傳值。
export function readJoints(root) {
  const file = root + '/ride/tra/joints.js', win = {}; if (!fs.existsSync(file)) return {};
  win.globalThis = win; vm.createContext(win); vm.runInContext(fs.readFileSync(file, 'utf8'), win); return win.rideRoutes.joints;
}
export function joined(L, i, ends) {
  if (!ends?.head && !ends?.tail) return L;
  const a = L.stations[i], b = L.stations[i + 1], n = {a, b, id:L.id, i, length: b.s - a.s, position: r => { const p = L.at(a.s + r); return [p[0], p[1], p[2], r, p[4]]; }, points: () => []}; lay(n, ends); n.physical = {runs: L.runs, types: L.types, parallel:L.parallel};
  return {...L, at: s => n.position(s - a.s), ...n.physical, ends, axis: null, span: [a.s - 1400, b.s + 1400]};
}
// 這個里程在共用路徑上（不是自己的中心線）
export const onJoint = (L, a, r, length) => L.ends && (L.ends.head && r < L.ends.head.to || L.ends.tail && r - length > L.ends.tail.from);
// 每個站間會遇到的接法：[{line, i, ends}…]，頭尾都沒有接合的不列。
export function variants(cab, table) {
  const heads = new Map(), tails = new Map(), out = []; for (const key of Object.keys(table)) { if (table[key].as) continue; const [a, b] = key.split('>'); if (a) tails.set(a, [...tails.get(a) || [], key]); if (b) heads.set(b, [...heads.get(b) || [], key]); }
  for (const id of cab.ids) { const last = cab.lines.get(id).stations.length - 2; for (let i = 0; i <= last; i++) for (const h of [...i || !table['>' + id + '/0'] ? [null] : [], ...heads.get(id + '/' + i) || []]) for (const t of [...i < last || !table[id + '/' + last + '>'] ? [null] : [], ...tails.get(id + '/' + i) || []]) if (h || t) { const leg = v => { const [line, leg] = v.split('/'); return {line, leg}; }, legs = [h?.split('>')[0], id + '/' + i, t?.split('>')[1]].filter(Boolean).map(leg); out.push({line: id, i, ends: around(table, legs, h?.split('>')[0] ? 1 : 0)}); } }
  return out;
}
// 全線里程 s 的橫斷面：中心（東、北、高）與指向右側的單位向量。
export function section(L, s) {
  const p = L.at(s), f = L.at(s + 5), b = L.at(s - 5), dx = f[0] - b[0], dy = f[1] - b[1], r = Math.hypot(dx, dy) || 1;
  return {s, E: p[0], N: p[1], h: p[2], cs: dy / r, sn: -dx / r, tx: dx / r, ty: dy / r};
}
// 本線往旁邊搬過的地方（realign_ride_lines.mjs、reroute_ride_stops.mjs），搬之前的中心線：{線路: [[起點里程, [[東, 北]…]]…]}，每 CENTRE 公尺一點。
// 車包裡的側線、月台記的是「離本線幾公尺」，本線搬了要用搬之前的中心線才換算得回來。
const CENTRE = 10, centresFile = root => root + '/scripts/fixtures/ride-moved-centres.json';
const readCentres = root => fs.existsSync(centresFile(root)) ? JSON.parse(fs.readFileSync(centresFile(root), 'utf8')) : {};
export function keepCentre(root, id, a, b, at) {
  const all = readCentres(root), n = Math.ceil((b - a) / CENTRE), pts = Array.from({length: n + 1}, (_, i) => at(a + i * CENTRE).slice(0, 2).map(v => Math.round(v * 100) / 100));
  all[id] = [...(all[id] || []).filter(([s, p]) => s + (p.length - 1) * CENTRE < a || s > b), [Math.round(a * 100) / 100, pts]].sort((p, q) => p[0] - q[0]);
  fs.writeFileSync(centresFile(root), '{\n' + Object.keys(all).sort().map(k => JSON.stringify(k) + ':' + JSON.stringify(all[k])).join(',\n') + '\n}\n');
}
// 回傳搬之前的那條線（moved 是搬過的各段里程）；沿線 from～to 沒有搬過就是 null
export function beforeMove(root, L, from, to) {
  const list = (L.centres ??= readCentres(root)[L.id] || []).filter(([s, p]) => s < to && s + (p.length - 1) * CENTRE > from); if (!list.length) return null;
  return {...L, axis: null, moved: list.map(([s, p]) => [s, s + (p.length - 1) * CENTRE]), at: s => { const v = list.find(([a, p]) => s >= a && s <= a + (p.length - 1) * CENTRE); if (!v) return L.at(s); const x = (s - v[0]) / CENTRE, i = Math.min(v[1].length - 2, Math.floor(x)), [p, q] = [v[1][i], v[1][i + 1]]; return [p[0] + (q[0] - p[0]) * (x - i), p[1] + (q[1] - p[1]) * (x - i), ...L.at(s).slice(2)]; }};
}
export const typeAt = (L, s) => L.types[L.runs[find(L.runs, s, 0)][2]];
// 主程式的 neighbors()。這是候選清單，真正會不會畫另由 drawable() 判斷。
// 高度照主程式畫出來的樣子：同一種結構、同一層的鄰股，離本線 7.2 m 內跟本線同高，到 12.2 m 平滑回到自己的高度。
export function neighbors(L, s, c = section(L, s)) {
  const out = [], own = typeAt(L, s);
  L.parallel.forEach((u, path) => {
    if (u.length < 2 || s < u[0][3] || s > u.at(-1)[3]) return;
    const a = Math.min(u.length - 2, find(u, s, 3)), p = u[a], q = u[a + 1], dx = q[0] - p[0], dy = q[1] - p[1];
    if (Math.hypot(dx, dy) < .01 || q[3] <= p[3]) return;
    const x = (s - p[3]) / (q[3] - p[3]), E = p[0] + x * dx, N = p[1] + x * dy, h = p[2] + (q[2] - p[2]) * x, delta = (E - c.E) * c.cs + (N - c.N) * c.sn;
    if (Math.abs(delta) < .06) return;
    const type = L.types[p[4]], other = type.layer != null && own.layer != null && type.layer !== own.layer;
    if (Math.abs(h - c.h) > 4.5 || other && Math.abs(delta) < 8 && Math.abs(h - c.h) > 1.35) return;
    const flat = type.kind === own.kind && !other ? smooth((12.2 - Math.abs(delta)) / 5) : 0;
    out.push({path, delta, h: h + (c.h - h) * flat, E, N, way: String(type.way), type});
  });
  return out.sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta));
}
export function project(L, E, N, hint = null, span = 1500) {
  const P = L.pts; let best = Infinity, bs = 0, a = 0, b = P.length - 2;
  if (hint != null) { a = Math.max(0, find(P, hint - span, 3)); b = Math.min(P.length - 2, find(P, hint + span, 3)); }
  for (let i = a; i <= b; i++) { const p = P[i], q = P[i + 1], x = q[0] - p[0], y = q[1] - p[1], l = x * x + y * y || 1, t = Math.max(0, Math.min(1, ((E - p[0]) * x + (N - p[1]) * y) / l)), d = Math.hypot(p[0] + x * t - E, p[1] + y * t - N); if (d < best) { best = d; bs = p[3] + (q[3] - p[3]) * t; } }
  for (let k = 0; k < 4; k++) { const c = section(L, bs), ds = (E - c.E) * c.tx + (N - c.N) * c.ty; bs += ds; if (Math.abs(ds) < 1e-3) break; }
  const c = section(L, bs); return {s: bs, x: (E - c.E) * c.cs + (N - c.N) * c.sn, d: best};
}

// ---- 站間場景 ----
// 主程式包開頭的既有補畫側線。同一站間只會出現在它自己線路的包裡，順序不影響結果。
export function readYards(root) {
  const dir = root + '/ride/tra/packs/', out = {};
  for (const f of fs.readdirSync(dir).sort()) {
    const fd = fs.openSync(dir + f), b = Buffer.alloc(600000), text = b.toString('utf8', 0, fs.readSync(fd, b, 0, b.length, 0)); fs.closeSync(fd);
    const a = text.indexOf('??={},{'); if (a < 0 || a > 200) continue;
    let i = a + 6, d = 0, j = i; for (; j < text.length; j++) { if (text[j] === '{') d++; else if (text[j] === '}' && !--d) break; }
    Object.assign(out, JSON.parse(text.slice(i, j + 1)));
  }
  return out;
}
export function readMapYards(file) {
  if (!fs.existsSync(file)) return {};
  const win = {}; win.window = win; win.globalThis = win; vm.createContext(win); vm.runInContext(fs.readFileSync(file, 'utf8'), win); return win.rideRoutes?.yardsMap || {};
}
export function sceneFactory(root, cab, {yards = readYards(root), extra = {}} = {}) {
  const read = f => fs.readFileSync(root + '/ride/tra/' + f, 'utf8'), cache = new Map(); let keep;
  function hook() {
    if (keep) return keep;
    const win = {URL, URLSearchParams, WeakMap, Map, Set, Math, Number, Object, console, history: {replaceState() {}}, location: {search: '?line=tra-west-north-a&stop=0', pathname: '/ride/tra/view/', replace() {}}, document: {baseURI: 'http://x/ride/tra/runtime/', documentElement: {classList: {add() {}}}}, addEventListener() {}};
    win.window = win; win.globalThis = win; vm.createContext(win); vm.runInContext(read('routes.js'), win);
    win.rideRoutes.yards1221 = yards; win.rideRoutes.yardsMap = extra; vm.runInContext(read('view.js'), win);
    return keep = win.rideRoutes.rail1221;
  }
  return function scene(line, i, ends) {
    const key = ends?.id || line + '/' + i; if (cache.has(key)) return cache.get(key);
    const L = joined(cab.line(line), i, ends), a = L.stations[i], b = L.stations[i + 1], [E0, N0] = L.at(a.s);
    const under = ['南港', '松山', '臺北', '台北', '萬華', '板橋', '浮洲'], box = under.includes(a.name) && under.includes(b.name), late = LATE[line]?.[b.name] || 0;
    const at = r => { const o = L.at(a.s + r), p = L.at(a.s + r - 6), q = L.at(a.s + r + 6); return {x: o[0] - E0, y: o[2] + (p[2] + q[2] - 2 * o[2]) * .25, z: N0 - o[1]}; };
    const style = {
      trackEnd: Math.floor((b.s - a.s + late + 1024) / 128) * 128,
      crossSection: r => { const p = at(r), c = section(L, a.s + r); return {...p, cs: c.cs, sn: c.sn, s: r}; },
      neighbors: (r, h = style.crossSection(r)) => neighbors(L, a.s + r, {E: E0 + h.x, N: N0 - h.z, h: h.y, cs: h.cs, sn: h.sn}).map(v => ({...v, index: v.path, path: L.parallel[v.path], x: v.E - E0, y: v.h, z: N0 - v.N, s: r, cs: h.cs, sn: h.sn})),
      at: r => ({...typeAt(L, a.s + r)}), same: () => false, from: {cap: 0}, to: {cap: 0},
      // 雙線隧道同一孔裡的另一股，與主程式相同
      boreOffset: r => { if (typeAt(L, a.s + r).kind !== 2) return 0; const h = style.crossSection(r); return style.neighbors(r, h).filter(v => v.type.kind === 2 && Math.abs(v.delta) > 2.15 && Math.abs(v.delta) < (v.type.bore ? 8.5 : box ? 6.25 : 5.85) && Math.abs(v.y - h.y) < .8).sort((p, q) => Math.abs(p.delta) - Math.abs(q.delta))[0]?.delta || 0; }
    };
    const t = {id: line, i, key, scene23: key, a, b, L, length: b.s - a.s, kind: r => typeAt(L, a.s + r).kind, style, physical: {parallel: L.parallel, types: L.types}};
    const r = hook()(t); if (r?.style) Object.assign(style, r.style);
    cache.set(key, t); return t;
  };
}
// 主程式畫某一格（r 到 r+2）鄰股的條件：兩端同一條資料、都離本線 1.45 m 以上，隧道另由專用斷面處理。
function cell(t, a, b) {
  if (t.kind(a.r + 1) === 2) return [];
  return a.next.filter(v => { const w = b.next.find(u => u.index === v.index); return w && v.type.kind !== 2 && Math.abs(v.delta) >= 1.45 && Math.abs(w.delta) >= 1.45 && Math.hypot(v.x - w.x, v.z - w.z) <= 7; }).map(v => v.index);
}
// 折線在里程 r 的橫距（k=1）或與本線的高度差（k=2，資料省略時為 0）；超出兩端回傳 null。
export function valueAt(p, r, k = 1) {
  if (r < p[0][0] - 1e-7 || r > p.at(-1)[0] + 1e-7) return null; let i = 1; while (i < p.length - 1 && r > p[i][0]) i++;
  const u = p[i - 1], v = p[i], b = u[k] ?? 0; return b + ((v[k] ?? 0) - b) * Math.max(0, Math.min(1, (r - u[0]) / (v[0] - u[0] || 1)));
}
// 每 2 m 列出車窗真正畫出來的股道：[{x 橫距, id 來源, way, y 鄰股與本線的高度差}]，本線恆在 0。
export function drawnRows(t, from, to, old = []) {
  const rows = [], raw = r => { const h = t.style.crossSection(r); return {r, h, next: t.style.neighbors(r, h).filter(v => v.type.gauge === 1067 || v.type.gauge == null)}; };
  const start = Math.ceil(from / STEP) * STEP, end = Math.floor(to / STEP) * STEP;
  let prev = raw(start - STEP), here = raw(start), left = cell(t, prev, here);
  for (let r = start; r <= end; r += STEP) {
    const after = raw(r + STEP), right = cell(t, here, after), list = [{x: 0, id: 'own', way: String(t.style.at(r).way)}];
    for (const v of here.next) if (left.includes(v.index) || right.includes(v.index)) list.push({x: v.delta, id: 'p' + v.index, way: v.way, y: v.y - here.h.y});
    for (const x of t.yardSpans1221?.(r, here.h) || []) list.push({x, id: 'yard', way: ''});
    old.forEach((p, k) => { const x = valueAt(p, r); if (x != null) list.push({x, id: 'y' + k, way: ''}); });
    rows.push({r, y: here.h.y, kind: t.kind(r), list, next: here.next.map(v => ({x: v.delta, id: 'p' + v.index, way: v.way, kind: v.type.kind}))});
    prev = here; here = after; left = right;
  }
  return rows;
}

// ---- 地面（可省略）----
// dir 是車窗地形磚的資料夾：每格 20 m，數值單位 0.1 m。沒有給就回傳 null，高度不看地面。
export function loadGround(dir) {
  if (!dir) return null; const tiles = new Map();
  return (x, y) => {
    const E = Math.floor(x / 64), N = Math.floor(y / 64), id = `E${E}_N${N}`;
    if (!tiles.has(id)) { const file = `${dir}/${id}.js`; let v = null; if (fs.existsSync(file)) { const [m, land] = JSON.parse(zlib.gunzipSync(Buffer.from(fs.readFileSync(file, 'utf8').match(/["'`]([A-Za-z0-9+/=]{100,})["'`]/)[1], 'base64'))); v = m.map((z, i) => !land[i] && z < 95 ? -1.2 : Math.max(.67, z * .1)); } tiles.set(id, v); }
    return tiles.get(id)?.[x - E * 64 + 65 * (y - N * 64)] ?? null;
  };
}
// 第 i 列、橫距 d 處的地面比本線軌面高多少。主程式把本線附近的格點壓到軌面下 0.64 m，這裡照做。
export function groundBeside(ground, t, rows) {
  if (!ground) return () => null; const cut = new Map(), at = rows.map(q => section(t.L, t.a.s + q.r));
  rows.forEach((q, i) => { if (q.kind === 2) return; const x = at[i].E / 20, y = at[i].N / 20; for (let a = Math.floor(x - .46); a <= Math.ceil(x + .46); a++) for (let b = Math.floor(y - .46); b <= Math.ceil(y + .46); b++) { const k = a + ',' + b; cut.set(k, Math.min(cut.get(k) ?? Infinity, q.y - .64)); } });
  const node = (a, b) => { const v = ground(a, b); return v == null ? NaN : Math.min(v, cut.get(a + ',' + b) ?? Infinity); };
  return (i, d) => { const c = at[i], x = (c.E + c.cs * d) / 20, y = (c.N + c.sn * d) / 20, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, h = u + v <= 1 ? node(a, b) * (1 - u - v) + node(a + 1, b) * u + node(a, b + 1) * v : node(a + 1, b + 1) * (u + v - 1) + node(a, b + 1) * (1 - u) + node(a + 1, b) * (1 - v); return Number.isNaN(h) ? null : h - rows[i].y; };
}

// ---- 地圖路網 ----
export async function loadNetwork(root) {
  const {withDirectionalTracks} = await import(root + '/rail-3d/physical/directional-tracks.js'), {withVerifiedSidings} = await import(root + '/rail-3d/physical/verified-sidings.js'), {classifyRailStructure} = await import(root + '/rail-3d/physical/structure-kind.js');
  const read = f => JSON.parse(fs.readFileSync(root + '/rail-3d/physical/' + f, 'utf8')), pack = withVerifiedSidings(withDirectionalTracks(read('network.json')));
  const more = root + '/scripts/fixtures/ride-parked-network.json'; if (fs.existsSync(more)) pack.ways = [...pack.ways, ...JSON.parse(fs.readFileSync(more, 'utf8')).ways];   // 只有停著車的基地用得到的股道
  const profiles = read('level-profiles.json').entries, ways = new Map(), nodes = new Map();
  for (const w of pack.ways) {
    if (w.system !== 'tra_sched' || w.tags?.gauge && w.tags.gauge !== '1067') continue;
    const id = String(w.id), xy = w.coordinates.map(c => tm2(...c)), d = [0], s = classifyRailStructure(w.tags || {}), e = profiles[id];
    for (let i = 1; i < xy.length; i++) d.push(d[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
    const kind = e?.kind || s.kind;
    ways.set(id, {id, xy, d, nodes: w.nodes.map(String), tags: w.tags || {}, kind: {surface: 0, bridge: 1, tunnel: 2}[kind] ?? 0, layer: s.layer, level: e?.offsets ? {d: e.distances, v: e.offsets, k: e.distances.at(-1) / (d.at(-1) || 1)} : null});
    w.nodes.forEach((k, i) => { k = String(k); if (!nodes.has(k)) nodes.set(k, []); nodes.get(k).push([id, i]); });
  }
  return {ways, nodes};
}
// 某條 way 在起算 d 公尺處離地幾公尺（地圖的層位剖面）。
export function heightAt(way, d) {
  if (!way.level) return way.kind === 1 ? 6 : way.kind === 2 ? -8 : 0;
  const {d: D, v, k} = way.level; d *= k; const i = Math.min(D.length - 2, find(D, d)); if (i < 0) return v[0];
  return v[i] + (v[i + 1] - v[i]) * Math.max(0, Math.min(1, (d - D[i]) / (D[i + 1] - D[i] || 1)));
}
// 七天使用清單：{wayId: [[起段, 迄段], …]}（含頭含尾），段號是 way 節點間的序號。
export function usedSet(...files) {
  const out = new Map(); for (const [id, ranges] of files.flatMap(file => Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).ways))) { const s = new Set(); for (const [a, b = a] of ranges) for (let i = a; i <= b; i++) s.add(i); out.set(id, s); }
  return out;
}

// 站中心前後 40 m 內，左右最近的股道離本線多遠
export function gaps(net, at) {
  const out = {'-1': 99, 1: 99};
  for (const x of [-40, -20, 0, 20, 40]) {
    const c = at(x), f = at(x + 5), b = at(x - 5), l = Math.hypot(f[0] - b[0], f[1] - b[1]), tx = (f[0] - b[0]) / l, ty = (f[1] - b[1]) / l;
    for (const w of net.ways.values()) for (let i = 1; i < w.xy.length; i++) {
      const p = w.xy[i - 1], q = w.xy[i]; if (Math.min(p[0], q[0]) > c[0] + 60 || Math.max(p[0], q[0]) < c[0] - 60 || Math.min(p[1], q[1]) > c[1] + 60 || Math.max(p[1], q[1]) < c[1] - 60) continue;
      const u = (p[0] - c[0]) * tx + (p[1] - c[1]) * ty, v = (q[0] - c[0]) * tx + (q[1] - c[1]) * ty; if (u * v > 0 || u === v) continue;
      const k = u / (u - v), d = (p[0] + (q[0] - p[0]) * k - c[0]) * ty - (p[1] + (q[1] - p[1]) * k - c[1]) * tx; if (Math.abs(d) > 1.2) out[Math.sign(d)] = Math.min(out[Math.sign(d)], Math.abs(d));
    }
  }
  return out;
}

// ---- 投影：把路網股道換成（全線里程, 橫距）----
// 本線中心每 2 m 一點的查表，前後各多留 1300 m（線路端點外沿切線直伸，與主程式相同）。
export function axis(L, pad = 1300) {
  if (L.axis) return L.axis;
  if (L.span) pad = -L.span[0];
  const count = Math.ceil(((L.span?.[1] ?? L.length + pad) + pad) / STEP) + 1, E = new Float64Array(count), N = new Float64Array(count), cs = new Float64Array(count), sn = new Float64Array(count), grid = new Map();
  for (let i = 0; i < count; i++) { const c = section(L, i * STEP - pad); E[i] = c.E; N[i] = c.N; cs[i] = c.cs; sn[i] = c.sn; if (i % 20 === 0) { const x = Math.floor(c.E / 100), y = Math.floor(c.N / 100); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const k = (x + a) + ',' + (y + b); if (!grid.has(k)) grid.set(k, i); } } }
  return L.axis = {pad, count, E, N, cs, sn, near: (x, y) => grid.get(Math.floor(x / 100) + ',' + Math.floor(y / 100))};
}
// 回傳 [s, x]；離本線太遠或走到查表外回傳 null。
export function onAxis(ax, E, N, hint) {
  let i = hint; const last = ax.count - 1;
  for (let k = 0; k < 60; k++) {
    const ds = (E - ax.E[i]) * -ax.sn[i] + (N - ax.N[i]) * ax.cs[i];
    if (Math.abs(ds) <= STEP * .51) break;
    const j = Math.max(0, Math.min(last, i + Math.max(-40, Math.min(40, Math.round(ds / STEP))))); if (j === i) return null; i = j;
  }
  let f = ((E - ax.E[i]) * -ax.sn[i] + (N - ax.N[i]) * ax.cs[i]) / STEP;
  for (let k = 0; k < 3; k++) {
    const a = Math.max(0, Math.min(last - 1, Math.floor(i + f))), u = i + f - a, mix = v => v[a] + (v[a + 1] - v[a]) * u, cs = mix(ax.cs), sn = mix(ax.sn), dE = E - mix(ax.E), dN = N - mix(ax.N), ds = (dE * -sn + dN * cs) / STEP;
    f += ds; if (Math.abs(ds) < 1e-4) return {s: (i + f) * STEP - ax.pad, x: dE * cs + dN * sn, i: Math.max(0, Math.min(last, Math.round(i + f)))};
  }
  const a = Math.max(0, Math.min(last - 1, Math.floor(i + f))), u = i + f - a, mix = v => v[a] + (v[a + 1] - v[a]) * u;
  return {s: (i + f) * STEP - ax.pad, x: (E - mix(ax.E)) * mix(ax.cs) + (N - mix(ax.N)) * mix(ax.sn), i: Math.max(0, Math.min(last, Math.round(i + f)))};
}
// 線路附近所有股道：每段（兩節點間）取樣，節點一定在內。edges[i]＝[{s, x, d}…]，離本線超過 reach 的段略過。
export function projectWays(L, net, reach = 80) {
  const ax = axis(L), out = new Map();
  for (const w of net.ways.values()) {
    let hint = null, edges = null;
    for (let i = 0; i + 1 < w.xy.length; i++) {
      const p = w.xy[i], q = w.xy[i + 1], len = w.d[i + 1] - w.d[i], m = Math.max(1, Math.ceil(len / 4)), list = [];
      for (let j = 0; j <= m; j++) {
        const f = j / m, E = p[0] + (q[0] - p[0]) * f, N = p[1] + (q[1] - p[1]) * f; hint ??= ax.near(E, N); if (hint == null) { list.push(null); continue; }
        const v = onAxis(ax, E, N, hint); if (!v || Math.abs(v.x) > reach) { hint = null; list.push(null); continue; }
        hint = v.i; list.push({s: v.s, x: v.x, d: w.d[i] + len * f});
      }
      if (list.some(Boolean)) (edges ??= new Map()).set(i, list);
    }
    if (edges) out.set(w.id, edges);
  }
  return out;
}

// ---- 把走過的股道段串成線 ----
// 節點上夾角最接近 180° 的兩段視為同一股直通，其餘在節點收尾（道岔的岔出側）。
export function buildChains(net, P, edges) {
  const at = new Map(), key = (id, i) => id + ':' + i, add = (node, v) => { if (!at.has(node)) at.set(node, []); at.get(node).push(v); };
  for (const [id, set] of edges) { const e = P.get(id), w = net.ways.get(id); if (!e) continue; for (const i of set) { if (!e.has(i)) continue; add(w.nodes[i], {id, i, end: 0}); add(w.nodes[i + 1], {id, i, end: 1}); } }
  const away = v => { const w = net.ways.get(v.id), a = w.xy[v.i + v.end], b = w.xy[v.i + 1 - v.end], r = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / r, (b[1] - a[1]) / r]; };
  const mate = new Map();
  for (const list of at.values()) {
    const pairs = []; for (let a = 0; a < list.length; a++) for (let b = a + 1; b < list.length; b++) { const u = away(list[a]), v = away(list[b]); pairs.push([u[0] * v[0] + u[1] * v[1], a, b]); }
    const done = new Set(); for (const [dot, a, b] of pairs.sort((x, y) => x[0] - y[0])) { if (dot > -.8 || done.has(a) || done.has(b)) continue; done.add(a).add(b); mate.set(key(list[a].id, list[a].i) + list[a].end, list[b]); mate.set(key(list[b].id, list[b].i) + list[b].end, list[a]); }
  }
  const seen = new Set(), chains = [];
  const walk = (v) => { // v：從節點走進這一段
    const parts = [], first = v; let last;
    for (;;) { const k = key(v.id, v.i); if (seen.has(k)) break; seen.add(k); parts.push(v); last = v; const next = mate.get(k + (1 - v.end)); if (!next) break; v = next; }
    const pts = []; let run = [];
    const cut = () => { if (run.length > 1) pts.push(run); run = []; };
    for (const v of parts) { const l = P.get(v.id).get(v.i), w = net.ways.get(v.id), list = v.end ? [...l].reverse() : l; list.forEach((q, j) => { if (!q) return cut(); const node = j === 0 ? w.nodes[v.i + v.end] : j === list.length - 1 ? w.nodes[v.i + 1 - v.end] : null; if (j === 0 && run.length && run.at(-1).node === node) return; run.push({s: q.s, x: q.x, d: q.d, way: v.id, edge: v.i, node}); }); }
    cut();
    // 依里程方向切開（折返、三角線），再一律改成里程遞增
    for (const r of pts) { let a = 0, sign = 0; for (let j = 1; j <= r.length; j++) { const e = j < r.length ? r[j].s - r[j - 1].s : 0, g = j === r.length ? -sign || 1 : Math.abs(e) < .02 ? sign : Math.sign(e); if (sign && g !== sign || j === r.length) { const piece = r.slice(a, j); if (piece.length > 1) chains.push(sign < 0 ? piece.reverse() : piece); a = j - 1; sign = g; } else sign = g || sign; } }
  };
  for (const list of at.values()) for (const v of list) if (!seen.has(key(v.id, v.i)) && !mate.has(key(v.id, v.i) + v.end)) walk(v);
  for (const list of at.values()) for (const v of list) if (!seen.has(key(v.id, v.i))) walk(v);
  return chains.filter(c => c.at(-1).s - c[0].s > .5).map((pts, index) => ({index, pts, from: pts[0].s, to: pts.at(-1).s}));
}
// 線上里程 s 處的內插值。
export function chainAt(c, s) {
  if (s < c.from || s > c.to) return null; const p = c.pts, i = Math.min(p.length - 2, find(p, s, 's')), a = p[i], b = p[i + 1], f = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1)));
  const same = a.way === b.way; return {x: a.x + (b.x - a.x) * f, way: f < 1 || same ? (same ? a.way : f > .5 ? b.way : a.way) : b.way, d: same ? a.d + (b.d - a.d) * f : f > .5 ? b.d : a.d};
}

// ---- 逐場景比對 ----
// 每條 way 依里程排好的投影，用來查「已畫股道對應的那條 way 原本投影在哪裡」。
export function wayTable(P) {
  const cache = new Map();
  return (id, s) => {
    let t = cache.get(id);
    if (t === undefined) { const e = P.get(id); if (!e) t = null; else { t = [...e.values()].flat().filter(Boolean).sort((a, b) => a.s - b.s); if (t.length < 2) t = null; } cache.set(id, t); }
    if (!t || s < t[0].s - 3 || s > t.at(-1).s + 3) return null;
    const i = Math.min(t.length - 2, find(t, s, 's')), a = t[i], b = t[i + 1]; if (b.s - a.s > 260) return null;
    const f = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s || 1))); return {x: a.x + (b.x - a.x) * f, d: a.d + (b.d - a.d) * f};
  };
}
// 同一高程層：同種結構且層位相同、離地高度相近，或種類不同但離地幾乎一樣（短橋、涵洞）。
export function sameLevel(own, other) {
  if (own.kind === 2 || other.kind === 2) return false; const dh = Math.abs(own.h - other.h);
  return own.kind === other.kind && own.layer === other.layer ? dh <= 3 : dh <= 1.8;
}
const FALL = 6;   // 校正量離錨點 6 m 後歸零，遠處維持原始投影
// 把一條股道的原始投影換成畫面橫距：本線與鄰股在畫面上做過曲線平滑，同一條 way 直接取畫面位置，
// 其他股道依離各錨點的橫向距離加權取得偏移，讓共節點處剛好落在已畫股道上。
export function place(anchors, raw, way) {
  let sum = 0, all = 0;
  for (const k of anchors) { const d = Math.abs(raw - k.raw); if (k.way === way && d < 3.5) return {x: k.x, id: k.id}; }
  for (const k of anchors) { const d = Math.abs(raw - k.raw); if (d < .02) return {x: k.x + raw - k.raw, id: ''}; const m = 1 / (d * d); sum += m * (k.x - k.raw) * (1 - smooth(d / FALL)); all += m; }
  return {x: raw + (all ? sum / all : 0), id: ''};
}
// 校正量沿線要平順：同一股（exact）的位置不動，其餘先做 40 m 移動平均，再限制離最近的 exact 點每 2 m 最多變 6 cm。
function settle(raw, x, exact) {
  const n = x.length, W = 10, sum = new Float64Array(n + 1); for (let j = 0; j < n; j++) sum[j + 1] = sum[j] + x[j] - raw[j];
  const lo = new Float64Array(n).fill(-Infinity), hi = new Float64Array(n).fill(Infinity), free = j => !exact[j];
  for (let j = 0, l = -Infinity, h = Infinity; j < n; j++) { if (!free(j)) l = h = x[j] - raw[j]; else { l -= .06; h += .06; } lo[j] = Math.max(lo[j], l); hi[j] = Math.min(hi[j], h); }
  for (let j = n - 1, l = -Infinity, h = Infinity; j >= 0; j--) { if (!free(j)) l = h = x[j] - raw[j]; else { l -= .06; h += .06; } lo[j] = Math.max(lo[j], l); hi[j] = Math.min(hi[j], h); }
  for (let j = 0; j < n; j++) if (free(j)) { const k = Math.min(W, j, n - 1 - j), m = (sum[j + k + 1] - sum[j - k]) / (2 * k + 1); x[j] = raw[j] + (lo[j] > hi[j] ? (lo[j] + hi[j]) / 2 : Math.max(lo[j], Math.min(hi[j], m))); }
}
// 路網的橋、地面標記常比實際多或少一截。夾在同層路段之間、離本線不遠的短段照同一層處理。
function bridge(ok, why, x) {
  for (let j = 0; j < ok.length; j++) if (why[j] === 'level') {
    let e = j; while (e + 1 < ok.length && why[e + 1] === 'level') e++;
    let far = 0; for (let k = j; k <= e; k++) far = Math.max(far, Math.abs(x[k])); const len = (e - j + 1) * STEP, left = j > 0 && ok[j - 1], right = e + 1 < ok.length && ok[e + 1];
    if (left && right && len <= 500 && far <= 15 || (left || right) && len <= 150 && far <= 6) for (let k = j; k <= e; k++) { ok[k] = 1; why[k] = ''; }
    j = e;
  }
}
// 線路兩端以外，主程式把本線沿切線直伸，真實股道卻會轉彎。月台範圍內讓所有股道跟著本線取直，
// 再於 60 m 內回到真實位置。reach＝[起點外, 終點外] 要取直的公尺數。
function straighten(t, rows, chains, reach) {
  const bend = new Float64Array(rows.length);
  [-1, 1].forEach((dir, k) => {
    if (t.L.ends?.[k ? 'tail' : 'head']) return;   // 站外已經照真實股道走
    const edge = k ? t.L.length : 0, keep = reach?.[k] ?? 0, out = rows.map((q, i) => ({i, s: t.a.s + q.r, e: (t.a.s + q.r - edge) * dir})).filter(q => q.e > 0 && q.e < keep + 60).sort((a, b) => a.e - b.e); let x = 0, step = 0;
    for (const {i, s, e} of out) {
      let best = null; for (const c of chains) { const q = chainAt(c, s); if (q && Math.abs(q.x - x - step) < (best == null ? .6 : Math.abs(best - x - step))) best = q.x; }
      if (best != null) { step = best - x; x = best; } bend[i] = -x * (1 - smooth((e - keep) / 60));
    }
  });
  return bend;
}
// 起訖站月台伸出線路端點外多遠。
export const overrun = (t, platforms) => [t.a.s < 1 ? Math.max(0, platforms[0].back - platforms[0].s) + 6 : 0, t.L.length - t.b.s < 1 ? Math.max(0, platforms[1].s + platforms[1].front - t.length) + 6 : 0];
// 場景內每條走過的股道，每 2 m 一筆：raw 原始投影、x 校正後橫距、h 離地高度（層位剖面）、ok 是否要畫、gap 離最近已畫股道多遠。
export function sceneTracks(t, net, chains, table, {from = -BACK, to = t.length + ahead(t), old = [], reach = null} = {}) {
  const rows = drawnRows(t, from, to, old), base = t.a.s, first = rows[0].r, out = [];
  const own = rows.map(q => { const s = base + q.r;
    // 共用路徑就是地圖股道本身：高度取最近那一股，橫距不必校正
    if (onJoint(t.L, t.a, q.r, t.length)) { let best = null, d = 3; for (const c of chains) { const v = chainAt(c, s); if (v && Math.abs(v.x) < d) { d = Math.abs(v.x); best = v; } } const w = best && net.ways.get(best.way); return {kind: q.kind, layer: w?.layer ?? null, h: w ? heightAt(w, best.d) : q.kind === 1 ? 6 : q.kind === 2 ? -8 : 0, x: 0, way: null}; }
    const w = net.ways.get(q.list[0].way), p = w && table(w.id, s), type = t.style.at(q.r); return {kind: q.kind, layer: type.layer ?? null, h: w && p ? heightAt(w, p.d) : q.kind === 1 ? 6 : q.kind === 2 ? -8 : 0, x: p && Math.abs(p.x) < 4 && s >= -STEP && s <= t.L.length + STEP ? p.x : null, way: q.list[0].way}; });
  // 每一列的錨點：已知股道的原始投影 raw 與畫面上的橫距 x
  const anchors = rows.map((q, i) => { const s = base + q.r, list = []; if (own[i].x != null) list.push({raw: own[i].x, x: 0, way: own[i].way, id: 'own'}); for (const v of q.next) { const p = table(v.way, s); if (p && Math.abs(p.x - v.x) < 4) list.push({raw: p.x, x: v.x, way: v.way, id: v.id}); } return list; });
  const bend = straighten(t, rows, chains, reach);
  for (const c of chains) {
    if (c.to < base + from || c.from > base + to) continue;
    const a = Math.max(0, Math.ceil((c.from - base - first) / STEP - 1e-9)), b = Math.min(rows.length - 1, Math.floor((c.to - base - first) / STEP + 1e-9)); if (b < a) continue;
    const n = b - a + 1, raw = new Float64Array(n), x = new Float64Array(n), ok = new Uint8Array(n), gap = new Float64Array(n), gapRaw = new Float64Array(n), way = Array(n), why = Array(n), exact = Array(n), near = Array(n), h = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      const q = rows[a + j], v = chainAt(c, base + q.r), w = net.ways.get(v.way), o = own[a + j]; raw[j] = v.x; way[j] = v.way;
      const p = place(anchors[a + j], v.x, v.way); x[j] = p.x; exact[j] = p.id;
      const other = {kind: w.kind, layer: w.layer, h: h[j] = heightAt(w, v.d)};
      why[j] = o.kind === 2 ? 'own-tunnel' : other.kind === 2 ? 'tunnel' : Math.abs(v.x) > LATERAL ? 'far' : sameLevel(o, other) || o.way === v.way ? '' : 'level'; ok[j] = why[j] ? 0 : 1;
      gap[j] = Infinity; gapRaw[j] = Infinity;
    }
    settle(raw, x, exact); for (let j = 0; j < n; j++) x[j] += bend[a + j]; bridge(ok, why, x);
    for (let j = 0; j < n; j++) for (const k of rows[a + j].list) { if (Math.abs(k.x - x[j]) < gap[j]) { gap[j] = Math.abs(k.x - x[j]); near[j] = k; } gapRaw[j] = Math.min(gapRaw[j], Math.abs(k.x - raw[j])); }
    out.push({chain: c, a, b, raw, x, h, ok, gap, gapRaw, way, why, exact, near});
  }
  return {rows, own, anchors, bend, tracks: out};
}

// 地圖停車的地方離車窗站點超過 60 m，月台就搬過去（trip/feed.mjs 的 FAR）。points＝停車點（TM2），回傳第 k 站的月台要搬多遠；不是停這一站的略過
export function seats(L, k, points, snap = 60) {
  const {s} = L.stations[k], c = L.at(s), out = [];
  for (const [E, N] of points) {
    if (Math.hypot(E - c[0], N - c[1]) > 500) continue; const q = project(L, E, N, s, 800), d = q.s - s;
    if (q.d <= 60 && Math.abs(d) <= 500 && !L.stations.some(o => Math.abs(q.s - o.s) < Math.abs(d) - 1)) out.push(Math.abs(d) > snap ? d : 0);
  }
  return out;
}
// ---- 車站月台 ----
// 直接執行主程式包內決定月台側別與尺寸的函式，回傳 plan(line, i, yards)：
// 起訖站的 {code, name, side, d, w, front, back, s, limit(s)…}。limit 用來重算月台會被股道擠到多窄。
// move＝兩站月台沿線挪多少公尺（trip/feed.mjs 的 seat，地圖停車的地方離車窗站點很遠時）
// bare 只用車包自己的站模，不套停點表的月台範圍（重算那份表時用）。
export function loadPlatforms(root, {bare, scene} = {}) {
  const base = root + '/ride/tra/', read = f => fs.readFileSync(base + f, 'utf8'), {routes, shared, settings} = JSON.parse(read('routes.js').split(' = ')[1].replace(/;\s*$/, ''));
  const catalog = JSON.parse(read('runtime/catalog.js').split('=')[1].replace(/;\s*$/, '')), pack = read('packs/' + routes['tra-west-north-a'].pack + '.js'), view = read('view.js');
  const between = (a, b) => { const i = pack.indexOf(a), j = pack.indexOf(b, i); if (i < 0 || j < 0) throw Error('主程式包結構改變：找不到 ' + a.slice(0, 30)); return pack.slice(i, j); };
  const fn = (s, name) => { const i = s.indexOf('function ' + name + '('); if (i < 0) throw Error('找不到函式 ' + name); let e = s.indexOf('{', i) + 1, d = 1; while (d && e < s.length) { const c = s[e++]; if (c === '{') d++; else if (c === '}') d--; } return s.slice(i, e); };
  // 補線與地下站佈局共用同一個作用域。只抽 yard1221 會讓地下站和臺南的分支缺少依賴。
  const yardStart = view.indexOf('function tainanTracks('), yardEnd = view.indexOf('function yard1221(');
  if (yardStart < 0 || yardEnd <= yardStart) throw Error('找不到臺鐵站場線形輔助函式');
  const helpers = view.slice(yardStart, yardEnd);
  const core = new vm.Script(['globalThis.window=globalThis', ...['curves/data/js/index', 'curves/curve90', 'stopping/stops90-data', 'stopping/stop90'].map(f => read('runtime/modules/' + f + '.js')),
    between('var iA={"tra-west-north-a/0"', 'var KM="#24527f"'), between('var Sp={"mrt-BR-a"', ';function Tp(n,t,e)'),
    'var Dp={};class N1{constructor(x,y,z){Object.assign(this,{x,y,z})}sub(p){this.x-=p.x;this.y-=p.y;this.z-=p.z;return this}}', ...['tt', 'Lp', 'Up', 'tw', 'Tp', 'NC', 'Pp', 'vC', 'gc'].map(n => fn(pack, n)),
    'var ie=(n,t,e)=>{let a=Math.min(1,Math.max(0,(e-n)/(t-n)));return a*a*(3-2*a)}'].join(';\n')), contexts = new Map();
  function context(id) {
    if (contexts.has(id)) return contexts.get(id); const src = read('packs/' + routes[id].pack + '.js'), q = new URLSearchParams({...shared, ...settings[id], line: id}), line = structuredClone(catalog.find(l => l.id === id));
    const c = vm.createContext({URL, URLSearchParams, location: {search: '?' + q}, document: {currentScript: {src: 'file:///curve90.js'}}, console}), run = s => vm.runInContext(s, c);
    core.runInContext(c); for (const f of ['modules/curves/data/js/' + id, 'lines/' + id, 'physical/' + id]) if (fs.existsSync(base + 'runtime/' + f + '.js')) run(read('runtime/' + f + '.js'));
    line.p = c.railPath; run('const open134Table=' + (src.match(/const open134Table=(\{.*?\});/)?.[1] || '{}') + ';\n' + fn(pack, 'open134') + ';\n' + helpers + fn(view, 'yard1221') + ';\n' + fn(view, 'keepTra1221'));
    contexts.set(id, {c, line}); return contexts.get(id);
  }
  return (id, i, rideRoutes, ends = {}, move) => {
    const {c, line} = context(id); c.rideRoutes = rideRoutes; const t = c.Lp(line, i); t.scene23 = ends.id || id + '/' + i; lay(t, ends);
    const st = c.Pp(t, {...c.railPhysical}); c.tw(t); dress(t, ends, move, bare ? null : c.stop90); c.Up(t, ...t.position(0)); c.keepTra1221(t);
    if (scene) return {trip: t, stops: c.stop90}; // 沿線淨空檢查使用同一組車包線形、月台與補畫股道
    return [st.from, st.to].map((e, k) => ({code: e.spec?.code, name: e.spec?.name, type: e.spec?.stationType, fill: e.spec?.fill, side: e.side, d: e.d, w: e.w, front: e.front, back: e.back, cap: e.cap, s: e.s ?? (k ? t.length : 0), widths: as => platformWidths(t, as ? {...e, ...as} : e)}));
  };
}
// 與主程式 ZM() 相同：沿月台每 1 m 取被股道擠出的寬度，回傳站中心寬度與最窄處。
function platformWidths(n, t) {
  const {s: e, d: a, back: i, front: o, side: r} = t, s = i + o, d = Math.ceil(s), c = s / d, list = [], f = n.style, l = n.kind(e) === 2;
  for (let h = 0; h <= d; h++) { const m = e - i + c * h, E = f.crossSection(m); let y = Math.min(t.w, 10); if (n.yardLimit1221) { const q = n.yardLimit1221(m, t.side, E); if (Number.isFinite(q)) y = Math.min(y, q - t.d - 1.97); } for (const x of f.neighbors(m, E)) { const I = x.delta * r; if (I < 1.2 || Math.abs(x.y - E.y) > 4.5) continue; y = Math.min(y, I - a - 1.97); } if ((E.kind === 2) !== l) y = 0; list.push({s: m, w: y}); }
  const u = Math.round(i / c); for (let h = 0; h <= d; h++) list[h].width = Math.min(...list.slice(Math.max(0, h - 2), h + 3).map(E => E.w));
  for (let h = 1; h <= d; h++) list[h].width = Math.min(list[h].width, list[h - 1].width + .24); for (let h = d - 1; h >= 0; h--) list[h].width = Math.min(list[h].width, list[h + 1].width + .24);
  let A = u, p = u; for (; A > 0 && list[A - 1].width >= 1;) A--; for (; p < d && list[p + 1].width >= 1;) p++;
  const kept = list[u].width < 1 ? [] : list.slice(A, p + 1); return {center: list[u].width, count: kept.length, from: kept[0]?.s, to: kept.at(-1)?.s, narrow: Math.min(...kept.map(v => v.width)), mean: kept.reduce((q, v) => q + v.width, 0) / (kept.length || 1)};
}
