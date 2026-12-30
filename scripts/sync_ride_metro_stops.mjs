#!/usr/bin/env node
// 列車視角的捷運／輕軌停車點，對到地圖同一方向的停車點。第一批＝lib/metro_stop_positions.mjs 原本 29 站加三鶯線鶯桃福德；
// 第二批（12-25）＝官方站間距離不支持 OSM 月台、地圖留在官方座標的 13 個北捷站，加上機捷老街溪、淡水。
// 第三批（12-25）＝地圖也停在官方座標、改到月台中點的各系統車站，加上台北車站板南線與南港展覽館文湖線。
// 第四批（12-25）＝環狀線中和（沒有月台圖資，用空照圖量站體）、新埔民生。
// 第五批（12-30）＝高雄輕軌 C24–C31 依方向分置的中央側式月台。
// 車窗的站體、月台、看板都跟著站點里程畫，所以搬的是站點里程；到站時間由地圖餵入，這裡不動任何秒數。
//   一、catalog.js：站點里程。
//   二、線形不夠長的端點站，照地圖同一股往外接；環線把線尾接到起點前面。起點往外用負里程，其他里程都不變。
//   三、場景包裡以「站間」為原點的資料：會車區間、隧道口、月台障礙物、街景圖塊清單。
//   四、高雄輕軌、淡海、安坑、三鶯原本是車頭停在站點，後半列車在月台外；改成跟地圖、其他捷運一樣，車身中央停在站點。
//
//   node scripts/sync_ride_metro_stops.mjs [--write]    不加 --write 只檢查：有沒搬到的就回 1。可以重複跑。
// 別的分支也會改場景包、換檔名：合併時場景包與 routes.js 一律取對方的，再跑一次本程式。
// 街景圖塊新增時會先向素材主機確認檔案在，不在就停下來。
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createMetroPhysicalMotion} from '../rail-3d/physical/metro-motion.js';
import {STOP_TARGETS} from './lib/metro_stop_positions.mjs';
import {tm2} from './lib/ride-map-yards.mjs';
import {loadLines} from './report_metro_stop_platforms.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MARKS = ['//ride-metro-stops', '//ride-metro-stops-2', '//ride-metro-stops-3', '//ride-metro-stops-4', '//ride-metro-stops-5']; // 場景包搬過哪幾批，寫在檔尾
const NEAR = .5;      // 差在這以內就算已經同一處
const KNOT = 7.5;     // 接出去的線形幾公尺一點，跟原本的疏密相同
const EASE = 40;      // 接點原本差的那幾公分，在這段裡漸漸收掉
const LOOP = 200;     // 環線起點往前接多長
// 搬之前的里程。場景包裡的資料以起站為原點，換回舊包重跑時要靠這份算位移。
const BATCHES = [{
  'mrt-R-a': {'廣慈/奉天宮': 70.8}, 'mrt-R-b': {'廣慈/奉天宮': 29638.8},
  'mrt-O_LUZHOU-a': {'蘆洲': 18337.8}, 'mrt-O_LUZHOU-b': {'蘆洲': 0}, 'mrt-Y-a': {'十四張': 1601.77},
  'tymc-A-a': {'三重站': 4228, '領航站': 42875.7}, 'tymc-A-b': {'山鼻站': 22237.8, '三重站': 47535},
  'krtc-C-a': {'光榮碼頭': 5741.3, '哈瑪星': 8211.67, '鼓山區公所站': 9915.13, '聯合醫院': 13078.83, '科工館': 18021.99},
  'krtc-C-b': {'籬仔內': [0, 22059.78], '凱旋二聖站': 789.26, '科工館': 3846.91, '愛河之心': 7823.49, '臺鐵美術館': 10139.3, '駁二大義': 14878.71, '光榮碼頭': 16239.95},
  'ntdlrt-V-a': {'紅樹林': 0}, 'ntdlrt-V-b': {'崁頂': 0, '紅樹林': 7160.94},
  'ntdlrt-VB-a': {'紅樹林': 0, '淡水漁人碼頭': 8288.27}, 'ntdlrt-VB-b': {'紅樹林': 8305.02},
  'ntalrt-K-a': {'耕莘安康院區': 1775, '安康': 3806.77}, 'ntalrt-K-b': {'十四張': 0, '安康': 3153.07, '耕莘安康院區': 5190.09},
  'sanying-LB-a': {'橫溪': 3785.23, '鶯歌車站': 9895.52, '鶯桃福德': 13765.67}, 'sanying-LB-b': {'鶯桃福德': 0, '橫溪': 9984.87},
}, {
  'mrt-BR-a': {'大直': 14689.74}, 'mrt-BR-b': {'大直': 10563.33},
  'mrt-R-a': {'中山': 9419.8, '淡水': 29645.8}, 'mrt-R-b': {'淡水': 27.7, '中山': 20256.7},
  'mrt-O_XINZHUANG-a': {'忠孝新生': 8036.3, '菜寮': 14630.8, '三重': 15494.3, '新莊': 19681.4, '輔大': 21410.6},
  'mrt-O_XINZHUANG-b': {'輔大': 2698.2, '新莊': 4429.9, '三重': 8622.4, '菜寮': 9491.2, '忠孝新生': 16016},
  'mrt-O_LUZHOU-a': {'忠孝新生': 8036.3, '三重國小': 14189.5, '三和國中': 15550.1, '三民高中': 17253},
  'mrt-O_LUZHOU-b': {'三民高中': 1000.7, '三和國中': 2700.1, '三重國小': 4060.8, '忠孝新生': 10146.6},
  'mrt-BL-a': {'亞東醫院': 6084.5, '板橋': 8251, '江子翠': 10242.7}, 'mrt-BL-b': {'江子翠': 16585.67, '板橋': 18578.47, '亞東醫院': 20750.87},
  'tymc-A-a': {'老街溪站': 51787.16}, 'tymc-A-b': {'老街溪站': 0},
}, {
  'mrt-BR-a': {'南港展覽館': 25214.74},
  'mrt-BR-b': {'南港展覽館': 47.63},
  'mrt-R-a': {'紅樹林': 27542.6},
  'mrt-R-b': {'紅樹林': 2126.3},
  'mrt-G-a': {'公館': 6607.4},
  'mrt-G-b': {'公館': 12244.2},
  'mrt-G_XBT-a': {'小碧潭': 1884.1},
  'mrt-G_XBT-b': {'小碧潭': 0},
  'mrt-O_XINZHUANG-a': {'景安': 674.7, '永安市場': 1863.9},
  'mrt-O_XINZHUANG-b': {'永安市場': 22200.7, '景安': 23391.2},
  'mrt-O_LUZHOU-a': {'景安': 674.7, '永安市場': 1863.9},
  'mrt-O_LUZHOU-b': {'永安市場': 16331.3, '景安': 17521.8},
  'mrt-BL-a': {'台北車站': 16029.9},
  'mrt-BL-b': {'台北車站': 10817.87},
  'mrt-Y-a': {'橋和': 6685.27, '中原': 7419.07, '頭前庄': 12785.87},
  'mrt-Y-b': {'頭前庄': 2371.9, '中原': 7745.4, '橋和': 8478.8, '十四張': 13531},
  'tymc-A-a': {'新北產業園區站': 7617.8, '新莊副都心站': 9025.7, '林口站': 21249.7, '機場旅館站': 37085.6, '桃園體育園區站': 46273.4},
  'tymc-A-b': {'桃園體育園區站': 5519.5, '領航站': 8861.6, '機場旅館站': 14705.8, '林口站': 30536.5, '新莊副都心站': 42765.1, '新北產業園區站': 44171.1},
  'krtc-KR-a': {'橋頭糖廠': 25101.4, '岡山車站': 29775},
  'krtc-KR-b': {'岡山車站': 0, '橋頭糖廠': 4673.9},
  'krtc-KO-a': {'鳳山國中': 10772.3},
  'krtc-KO-b': {'鳳山國中': 2366.7},
  'krtc-C-a': {'真愛碼頭': 6425.1, '美術館': 12623.5, '聖功醫院': 18601.25},
  'krtc-C-b': {'聖功醫院': 3351.53, '美術館': 9337.91, '真愛碼頭': 15551.49},
  'ntdlrt-V-a': {'淡江大學': 2664.44},
  'ntdlrt-V-b': {'淡江大學': 4497.57},
  'ntdlrt-VB-a': {'淡江大學': 2664.44},
  'ntdlrt-VB-b': {'淡江大學': 5641.65},
  'ntalrt-K-a': {'新和國小': 6065.62},
  'ntalrt-K-b': {'新和國小': 990.08},
  'sanying-LB-a': {'陶瓷老街': 10607.7, '永吉公園': 12822.67, '鶯桃福德': 13746.3},
  'sanying-LB-b': {'鶯桃福德': 19.14, '永吉公園': 938.93, '陶瓷老街': 3159.09},
}, {
  'mrt-Y-a': {'中和': 5968.67, '新埔民生': 11133.47},
  'mrt-Y-b': {'新埔民生': 4026.8, '中和': 9195.9},
}, {
  'krtc-C-a': {'愛河之心': 14231.3, '新上國小': 14808.72, '大順民族': 15497.85, '灣仔內(大順鼎山)': 15922.21, '高雄高工': 16617.47, '樹德家商': 17323.46},
  'krtc-C-b': {'聖功醫院': 3340.79, '樹德家商': 4631.28, '高雄高工': 5340.64, '灣仔內(大順鼎山)': 6035.87, '大順民族': 6462.59, '新上國小': 7151.95},
}];
// 不在停車點清單、但列車視角跟地圖不同處的。鶯桃福德、老街溪：地圖停在線端往內半列車，列車視角原本停在線端。
// 南港展覽館文湖線：地圖停在 OSM 的停車節點，兩方向月台只差 3 m。
// 其餘 14 站：列車視角停在 OSM 月台，但官方站間距離與出入口都對不上那個位置，地圖與站點標記留在官方座標。
const FOLLOW = new Set(['sanying:LB|鶯桃福德', 'tymc:A|老街溪站', 'mrt:BR|大直', 'mrt:R|中山', 'mrt:O_XINZHUANG|忠孝新生', 'mrt:O_XINZHUANG|菜寮', 'mrt:O_XINZHUANG|三重', 'mrt:O_XINZHUANG|新莊', 'mrt:O_XINZHUANG|輔大',
  'mrt:O_LUZHOU|忠孝新生', 'mrt:O_LUZHOU|三重國小', 'mrt:O_LUZHOU|三和國中', 'mrt:O_LUZHOU|三民高中', 'mrt:BL|亞東醫院', 'mrt:BL|板橋', 'mrt:BL|江子翠', 'mrt:BL|台北車站', 'mrt:BR|南港展覽館']);

const round = (v, n) => Math.round(v * 10 ** n) / 10 ** n;
const file = p => path.join(ROOT, p), text = p => fs.readFileSync(file(p), 'utf8');
const sha = s => createHash('sha256').update(s).digest('hex');
const lerp = (a, b, f) => a + (b - a) * f;
const foot = (P, E, N, hint) => {
  let best = {d: Infinity};
  for (let i = 1; i < P.length; i++) {
    const p = P[i - 1], q = P[i];
    if (hint != null && Math.abs(p[3] - hint) > 900) continue;
    const x = q[0] - p[0], y = q[1] - p[1], t = Math.max(0, Math.min(1, ((E - p[0]) * x + (N - p[1]) * y) / (x * x + y * y || 1)));
    const d = Math.hypot(p[0] + x * t - E, p[1] + y * t - N);
    if (d < best.d) best = {d, s: lerp(p[3], q[3], t)};
  }
  return best;
};
// `前綴 JSON;` 的資料檔。結尾的樣子照原檔。
const load = (p, head) => { const t = text(p), i = t.indexOf(head) + head.length; if (i < head.length) throw Error(p + ' 找不到 ' + head); const m = t.slice(i).match(/^([\s\S]*?)(;?\s*)$/); return {p, before: t.slice(0, i), after: m[2], v: JSON.parse(m[1])}; };
const dump = o => o.before + JSON.stringify(o.v) + o.after;

const world = {};
const run = p => { const w = {}; new Function('window', 'globalThis', text(p))(w, w); return w; };
const motion = createMetroPhysicalMotion(JSON.parse(text('rail-3d/physical/metro-network.json'))), lines = loadLines();
const parts = id => id.match(/^(\w+?)-(.+)-([ab])$/).slice(1);
const base = id => id.startsWith('mrt-') ? 'ride/runtime' : 'ride/all/runtime';
const catalogOf = id => (world[base(id)] ??= run(base(id) + '/catalog.js').catalog).find(c => c.id === id);
// 列車視角一個方向 ↔ 地圖同一方向的股道
function mapRoute(id) {
  const [sys, line] = parts(id), ln = lines.find(l => l._sys === sys && l.id === line), S = catalogOf(id).stations;
  for (const dir of [1, -1]) {
    const r = motion.routeFor(ln, dir), names = r.record.stationNames;
    if (r.record.loop ? names[names.indexOf(S[0].name) + 1] === S[1].name : names.indexOf(S[1].name) > names.indexOf(S[0].name)) return {dir, sys, line, names, offsets: r.offsets, path: r.route.path, other: motion.routeFor(ln, -dir).route.path};
  }
  throw Error('地圖上沒有這個方向 ' + id);
}
const lengthOf = p => p.d.at(-1);
const at = (p, s) => tm2(...p.at(Math.max(0, Math.min(lengthOf(p), s))).coordinate); // 夾住端點的浮點誤差
// 地圖股道上離一點最近的里程：先每 5 m 找，再細找
function near(p, E, N) {
  let best = [Infinity, 0]; const n = lengthOf(p), look = s => { const q = at(p, Math.max(0, Math.min(n, s))), d = Math.hypot(q[0] - E, q[1] - N); if (d < best[0]) best = [d, Math.max(0, Math.min(n, s))]; };
  for (let s = 0; s < n + 5; s += 5) look(s);
  for (const step of [1, .1, .01]) { const c = best[1]; for (let k = -6; k <= 6; k++) look(c + k * step); }
  return best[1];
}

// 端點往外接：side -1 起點、1 終點。回傳由接點往外、里程連續的點 [E,N,里程]
function extend(P, map, side) {
  const o = side < 0 ? P[0] : P.at(-1), m0 = near(map, o[0], o[1]), room = side < 0 ? m0 : lengthOf(map) - m0, q0 = at(map, m0), off = [o[0] - q0[0], o[1] - q0[1]], out = [];
  let last = [o[0], o[1], o[3]];
  for (let k = 1, n = Math.max(1, Math.round(room / KNOT)); k <= n; k++) {
    const u = room * k / n, q = at(map, m0 + side * u), f = Math.max(0, 1 - u / EASE), w = f * f * (3 - 2 * f), E = q[0] + off[0] * w, N = q[1] + off[1] * w;
    last = [E, N, last[2] + side * Math.hypot(E - last[0], N - last[1])]; out.push(last);
  }
  return out;
}
// 鄰股往外接：在本線每一點的橫斷面上，取另一方向股道的位置
function extendSide(unit, own, other, side) {
  const o = side < 0 ? unit[0] : unit.at(-1), m0 = near(other, o[0], o[1]), q0 = at(other, m0), off = [o[0] - q0[0], o[1] - q0[1]], out = [];
  if (Math.hypot(...off) > 1.5) return null;
  for (let i = 0; i < own.length; i++) {
    const p = own[i], a = own[Math.max(0, i - 1)], b = own[Math.min(own.length - 1, i + 1)], r = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / r, ty = (b[1] - a[1]) / r;
    if (side < 0 ? p[2] >= o[3] - .5 : p[2] <= o[3] + .5) continue;
    let m = near(other, p[0], p[1]);
    for (let n = 0; n < 6; n++) { const q = at(other, m), h = at(other, Math.min(lengthOf(other), m + 1)), l = at(other, Math.max(0, m - 1)), e = (q[0] - p[0]) * tx + (q[1] - p[1]) * ty, g = Math.sign((h[0] - l[0]) * tx + (h[1] - l[1]) * ty) || 1; if (Math.abs(e) < .01) break; m = Math.max(0, Math.min(lengthOf(other), m - e * g)); }
    const q = at(other, m); if (Math.abs((q[0] - p[0]) * tx + (q[1] - p[1]) * ty) > .5) break;
    const f = Math.max(0, 1 - Math.abs(p[2] - o[3]) / EASE), w = f * f * (3 - 2 * f); out.push([q[0] + off[0] * w, q[1] + off[1] * w, p[2]]);
  }
  return out;
}

const routesText = {'ride': text('ride/routes.js'), 'ride/all': text('ride/all/routes.js')};
const packOf = id => { const dir = id.startsWith('mrt-') ? 'ride' : 'ride/all', w = {location: {search: '?line=' + id}}, r = Function('window', 'location', 'URLSearchParams', routesText[dir] + ';return window.rideRoutes')(w, w.location, URLSearchParams).routes, key = Object.hasOwn(r, id) ? id : id.replace(/-[ab]$/, ''); return `${dir}/packs/${r[key].pack}.js`; };
// 這個場景包搬過第 n 批了沒
const applied = (src, n) => src.split('\n').includes(MARKS[n]);

const plan = {}, writes = new Map(), notes = [];
for (const id of new Set(BATCHES.flatMap(b => Object.keys(b)))) {
  const pack = text(packOf(id)), left = BATCHES.filter((b, n) => b[id] && !applied(pack, n)).map(b => b[id]), was = Object.assign({}, ...BATCHES.map(b => b[id]), ...left.toReversed()), last = Object.assign({}, ...BATCHES.map(b => b[id])), settled = new Set(Object.keys(was).filter(name => !left.some(b => name in b))); // 同一站搬過兩次時，場景包從還沒套的最早一批算起
  const [sys, line] = parts(id), map = mapRoute(id), S = catalogOf(id).stations, dir = base(id), f = `${dir}/lines/${id}.js`, L = load(f, text(f).includes('window.railPath=') ? 'window.railPath=' : 'window.railPath = ');
  const moved = {};
  for (const name of Object.keys(was)) {
    const ks = S.flatMap((s, k) => s.name === name ? [k] : []), i = map.names.indexOf(name), from = [was[name]].flat(); // 環線的起站在頭尾各一次
    if (ks.length !== from.length || i < 0 || !FOLLOW.has(`${sys}:${line}|${name}`) && !STOP_TARGETS.some(([key, station, dirs]) => key === sys + ':' + line && station === name && dirs[map.dir])) throw Error('不在停車點清單 ' + id + ' ' + name);
    ks.forEach((k, n) => { moved[k] = {k, name, was: from[n], last: [last[name]].flat()[n], now: S[k].s, E: at(map.path, map.offsets[i])}; });
  }
  // 站在線外：先把線接過去
  for (const side of [-1, 1]) {
    const k = side < 0 ? 0 : S.length - 1, m = moved[k]; if (!m) continue;
    const o = side < 0 ? L.v[0] : L.v.at(-1), n = side < 0 ? L.v[1] : L.v.at(-2), r = Math.hypot(o[0] - n[0], o[1] - n[1]);
    const out = ((m.E[0] - o[0]) * (o[0] - n[0]) + (m.E[1] - o[1]) * (o[1] - n[1])) / r;
    if (out < NEAR) continue;
    const total = L.v.at(-1)[3], loop = S[0].name === S.at(-1).name, tail = list => list.filter(p => p[3] >= total - LOOP && p[3] < total - .01).map(p => p.with(3, round(p[3] - total, 3)));
    if (loop && (side > 0 || Math.hypot(L.v[0][0] - L.v.at(-1)[0], L.v[0][1] - L.v.at(-1)[1]) > .01)) throw Error(id + ' 環線首尾沒有接上');
    const add = loop ? tail(L.v).reverse().map(p => [p[0], p[1], p[3]]) : extend(L.v, map.path, side), order = v => side < 0 ? v.reverse() : v, join = (list, v) => side < 0 ? list.unshift(...order(v)) : list.push(...v);
    const wrap = (name, head) => { const t = text(`${dir}/${name}`); return load(`${dir}/${name}`, t.includes(head) ? head : head.replace(/=$/, ' = ')); };
    const body = wrap(`physical/${id}.js`, 'window.railPhysical='), curve = wrap(`modules/curves/data/js/${id}.js`, `["${id}"]=`), D = curve.v, end = add.at(-1)[2];
    if (loop) for (const list of [L.v, D.p, D.c].filter(Boolean)) list.unshift(...tail(list));
    else join(L.v, add.map(p => [round(p[0], 2), round(p[1], 2), o[2], round(p[2], 2), o[4]]));
    if (!loop) for (const list of [D.p, D.c].filter(Boolean)) { const e = side < 0 ? list[0] : list.at(-1); join(list, add.map(p => [round(p[0], 4), round(p[1], 4), e[2], round(p[2], 3), e[4]])); }
    const a = add.at(-2) ?? [o[0], o[1], o[3]], b = add.at(-1), h = Math.hypot(b[0] - a[0], b[1] - a[1]); D.ends[side < 0 ? 0 : 1] = [round(side * (b[0] - a[0]) / h, 6), round(side * (b[1] - a[1]) / h, 6)];
    if (side < 0) body.v.runs[0][0] = round(end, 2); else body.v.runs.at(-1)[1] = round(end, 2);
    // 緊鄰接點、走另一方向股道的那條鄰股一起接出去
    let sides = 0;
    if (loop) for (const set of [body.v.parallel, D.parallel]) { // 鄰股同樣把線尾那幾段接到第一段前面，兩段重疊處只留一次
      const more = []; for (const u of set) for (const p of tail(u)) if (p[3] < set[0][0][3] - .5 && (!more.length || p[3] > more.at(-1)[3] + .5)) more.push(p);
      const gap = Math.max(...[...more, set[0][0]].slice(1).map((p, i) => Math.hypot(p[0] - more[i][0], p[1] - more[i][1]) / (p[3] - more[i][3]))); if (!more.length || gap > 1.3) throw Error(`${id} 鄰股接不起來 ${gap}`);
      set[0].unshift(...more); if (set === D.parallel) D.parallelSource[0] = body.v.parallel[0].length; else sides++;
    }
    else body.v.parallel.forEach((u, j) => {
      const e = side < 0 ? u[0] : u.at(-1); if (u.length < 2 || Math.abs(e[3] - o[3]) > 30) return;
      const v = extendSide(u, add, map.other, side); if (!v?.length) return; sides++;
      const e2 = side < 0 ? D.parallel[j][0] : D.parallel[j].at(-1);
      join(D.parallel[j], v.map(p => [round(p[0], 3), round(p[1], 3), e2[2], round(p[2], 2), e2[4]]));
      join(u, v.map(p => [round(p[0], 2), round(p[1], 2), e[2], round(p[2], 2), e[4]])); D.parallelSource[j] = u.length;
    });
    D.source.n = L.v.length; D.source.sum = round(L.v.reduce((t, v) => t + v[0] + v[1] + (v[2] || 0) + v[3], 0), 2); delete D.source.sha;
    (D.notes ??= []).push({kind: 'metro-stop', s: [round(o[3], 2), round(end, 2)]});
    const ip = `${dir}/modules/curves/data/js/index.js`, it = writes.get(ip) ?? text(ip), re = new RegExp(`("${id}":\\s*)\\{[^}]*\\}`);
    if (!re.test(it)) throw Error('curve90 索引沒有 ' + id);
    writes.set(ip, it.replace(re, (_, h) => h + JSON.stringify({n: D.source.n, sum: D.source.sum, points: (D.c || D.p).length})));
    for (const o of [L, body, curve]) writes.set(o.p, dump(o));
    notes.push(`${id} ${m.name} 線形往外接 ${Math.abs(end - o[3]).toFixed(1)} m、鄰股 ${sides} 條`);
  }
  for (const m of Object.values(moved)) {
    // 領航和安康的載客股與地圖預設股不同。用原股的沿線里程同步到平行的載客股。
    const mapWay = { 'tymc-A-a/領航站': '497402819', 'ntalrt-K-a/安康': '1527799399' }[id + '/' + m.name];
    let track = L.v;
    if (mapWay) {
      const f = dir + '/physical/' + id + '.js', { v } = load(f, text(f).match(/window\.railPhysical ?= ?/)[0]);
      const old = v.parallel.find(row => row.some(p => Math.abs(p[3] - m.now) < 5 && v.types[p[4]].way === mapWay));
      if (old) track = old;
    }
    const hit = foot(track, ...m.E, m.was); if (hit.d > 1.2) throw Error(`${id} ${m.name} 停車點離本線 ${hit.d.toFixed(2)} m`);
    m.to = round(hit.s, 2); m.done = Math.abs(m.to - m.now) <= NEAR; if (m.done) m.to = m.now;
    if (!m.done) {
      if (Math.abs(m.now - m.was) > .01 && Math.abs(m.now - m.last) > .01) throw Error(`${id} ${m.name} 目前里程 ${m.now} 不是預期的 ${m.was}`);
      const cp = `${dir}/catalog.js`, ct = writes.get(cp) ?? text(cp), from = ct.indexOf(`"${id}"`), nth = S.slice(0, m.k).filter(s => s.name === m.name).length, next = [...ct.slice(from).matchAll(new RegExp(`"name":\\s*"${m.name.replace(/[()]/g, '\\$&')}"`, 'g'))][nth]?.index ?? -1, tail = ct.slice(from + next), re = /("s":\s*)-?[\d.]+/;
      if (next < 0) throw Error('catalog 找不到 ' + m.name);
      writes.set(cp, ct.slice(0, from + next) + tail.replace(re, (_, h) => h + m.to)); notes.push(`${id} ${m.name} 站點 ${m.was} → ${m.to}（${m.to > m.was ? '+' : ''}${(m.to - m.was).toFixed(1)} m）`);
    }
  }
  const Sold = S.map((s, k) => !moved[k] ? s.s : settled.has(s.name) ? moved[k].to : moved[k].was), Snew = S.map((s, k) => moved[k]?.to ?? s.s);
  const side = writes.get(`${dir}/physical/${id}.js`) ?? text(`${dir}/physical/${id}.js`);
  plan[id] = {moved, Sold, Snew, L: L.v, sides: load(`${dir}/physical/${id}.js`, side.match(/window\.railPhysical ?= ?/)[0]).v.parallel, legs: [...new Set(Object.keys(moved).filter(k => !settled.has(moved[k].name)).flatMap(k => [+k - 1, +k]))].filter(i => i >= 0 && i < S.length - 1).sort((a, b) => a - b)};
}

// ── 場景包 ──
const jsArray = s => JSON.parse(s.replace(/(^|[[,:-])\.(\d)/g, '$10.$2'));
const closing = (t, i) => { let d = 0, q = false; for (let k = i; ; k++) { const c = t[k]; if (c === '"' && t[k - 1] !== '\\') q = !q; else if (!q) { if ('[{'.includes(c)) d++; else if (']}'.includes(c) && !--d) return k + 1; } } };
const even = v => 2 * Math.round(v / 2);
// 圖塊：中心在 (302346+352i+212, 2774159+352j-212)，離這一段 352 m 內的都要載
const tile = (i, j) => `d${i}_${j}`, middle = k => { const [i, j] = k.slice(1).split('_').map(Number); return [302346 + 352 * i + 212, 2774159 + 352 * j - 212]; };
function tilesNear(L, a, b) {
  const out = new Set();
  for (let i = 1; i < L.length; i++) { const p = L[i - 1], q = L[i], lo = Math.max(a, p[3]), hi = Math.min(b, q[3]); if (hi < lo) continue;
    for (let n = Math.max(1, Math.ceil((hi - lo) / 10)), k = 0; k <= n; k++) { const f = (lerp(lo, hi, k / n) - p[3]) / (q[3] - p[3] || 1), E = lerp(p[0], q[0], f), N = lerp(p[1], q[1], f), I = Math.floor((E - 302346) / 352), J = Math.ceil((N - 2774159) / 352);
      for (let x = -2; x <= 2; x++) for (let y = -2; y <= 2; y++) { const c = middle(tile(I + x, J + y)); if (Math.max(Math.abs(c[0] - E), Math.abs(c[1] - N)) <= 351) out.add(tile(I + x, J + y)); } } }
  return out;
}
// 車身中央停在站點：車長一半的位移寫在 stops-st3-data.js，這裡讓場景包的走行、剩餘距離與地面範圍讀得到它（寫法同其他捷運的場景包）
const CENTRED = {'krtc-C': 34, 'ntdlrt-V': 34.45, 'ntdlrt-VB': 34.45, 'ntalrt-K': 34.45, 'sanying-LB': 35}, centred = id => CENTRED[id.slice(0, -2)];
function centre(src) {
  const swap = (rx, to, n) => { const hits = src.match(rx)?.length ?? 0; if (hits !== n) throw Error(`場景包的走行程式改版了：${rx} 找到 ${hits} 處，應為 ${n}`); src = src.replace(rx, to); };
  const v = '([\\w$]+)', R = (...x) => new RegExp(x.map((s, i) => i % 2 ? s : s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(''), 'g');
  swap(R('function ', v, '(', v, ',', v, '){let ', v, '=', v, '.stations[', v, '],', v, '=', v, '.stations[', v, '+1],', v, '=', v, '.s-', v, '.s,', '([^;]{0,240}?)', ',', v, '=(', v, '-Math.sqrt(', v, '*', v, '-4*', v, '/', v, '))/2,', v, '=', v, '/(', v, '-', v, '),'),
    (all, _f, n, i, _a, _1, _2, _b, _3, _4, len, _5, _6, _mid, _s, r, _7, _8, _9, k) => all + `S$90=window.stop90?.leg(${n}.id,${i})||{a:0,b:0},Q$90=+S$90.a||0,A$90=${len}+(+S$90.b||0)-Q$90,K$90=Math.max(${k},4*A$90/(${r}*${r})),D$90=(${r}-Math.sqrt(Math.max(0,${r}*${r}-4*A$90/K$90)))/2,O$90=A$90/(${r}-D$90),`, 1);
  swap(R('Math.min(1,', v, '/', v, ')),', v, '=', v, '<', v, '?', v, '*', v, '*', v, '*', v, '/2:', v, '*(', v, '-', v, '/2);return{s:', v, '>', v, '/2?', v, '-', v, ':', v, ',v:', v, '*', v, '*3.6'),
    (all, g, _s, m, _g, _s2, _l, _s3, e, _e, _l2, _g2, _s4, t, r) => `Math.min(1,${g}/D$90)),${m}=${g}<D$90?O$90*D$90*${e}*${e}/2:O$90*(${g}-D$90/2);return{s:Q$90+(${t}>${r}/2?A$90-${m}:${m}),v:O$90*${e}*3.6`, 1);
  swap(R(',i:', v, ',id:', v, '.id,color:'), (all, i, n) => `,i:${i},id:${n}.id,s90a:Q$90,s90b:Q$90+A$90,color:`, 1);
  swap(R('Math.round((', v, '.length-', v, '.s)/10)'), (all, e, b) => `Math.round(((${e}.s90b??${e}.length)-${b}.s)/10)`, 3);
  swap(/Math\.min\(r\+230,/g, 'Math.min(Math.max(r,n.s90b??r)+230,', 2);
  swap(R('\\u5DF2\\u62B5\\u9054":Math.round(r-', v, ')'), (all, z) => all.replace(`(r-${z})`, `((n.s90b??r)-${z})`), 1);
  return src;
}
const wantTiles = [], NO_TILE = new Set(['d-17_25', 'd-18_25', 'd7_2', 'd7_3', 'd8_2']); // 素材主機沒有的：紅樹林站南邊 115 m 外兩塊、大直站地下段三塊
function patchPack(src, ids, todo) {
  const edits = [];
  for (const id of ids) for (const i of plan[id].legs) {
    const {Sold, Snew, L} = plan[id], d = Snew[i] - Sold[i], len = Snew[i + 1] - Snew[i];
    for (const m of src.matchAll(new RegExp(`"${id}/${i}(/[01])?":(?=\\[)`, 'g'))) {
      const a = m.index + m[0].length, b = closing(src, a), old = src.slice(a, b), v = jsArray(old); let now = v;
      if (m[1]) { // 月台障礙物：電桿從起站每隔固定距離一根，到站端的位置跟著段長變
        if (m[1] === '/1' && v.length) { // 高雄輕軌每 8 m 一根、只留站點前後兩根；安坑每 40 m 一根。太靠近停車點的會挪到 1.12 m
          const [pitch, lo, hi] = id.startsWith('krtc-') ? [8, -9, 7] : [40, -20, 20], xs = [];
          for (let x = Math.ceil((len + lo) / pitch) * pitch - len; x < hi; x += pitch) xs.push(Math.abs(x) < .81 ? 1.12 : round(x, 2));
          const was = [...new Set(v.map(p => p[0]))], sample = v.filter(p => p[0] === was[0]); now = xs.flatMap(x => sample.map(p => [x, ...p.slice(1)])); }
      } else if (typeof v[0] === 'string') { // 只補站間變長的那一段；原本就沒有街景的隧道段照舊
        const need = new Set(); if (Snew[i] < Sold[i]) for (const k of tilesNear(L, Snew[i], Sold[i])) need.add(k); if (Snew[i + 1] > Sold[i + 1]) for (const k of tilesNear(L, Sold[i + 1], Snew[i + 1])) need.add(k);
        const more = [...need].filter(k => !v.includes(k) && !NO_TILE.has(k)); now = [...v, ...more]; for (const k of more) wantTiles.push([id, k]); }
      else if (typeof v[3] === 'string') { // 會車留在原地；太靠近起站（留 54 m）或到站（原表最近 45 m）就整段挪開，挪完仍要在同一條鄰股上
        const slide = Math.max(0, 54 - (v[0] - d)) || Math.min(0, len - 45 - (v[1] - d)), a = v[0] - d + slide, b = v[1] - d + slide, u = plan[id].sides[v[2]];
        if (a < 44 || b > len - 44.9 || u[0][3] > Snew[i] + a || u.at(-1)[3] < Snew[i] + b) throw Error(`${id}/${i} 會車區間放不進站間 ${a}～${b}／${len}`);
        now = [round(a, 2), round(b, 2), v[2], v[3]]; }
      else if (v[0]?.ports) now = v.map(j => ({...j, start: even(j.from - Snew[i]), end: even(j.to - Snew[i]), stationM: Snew[i], len: round(len, 2), ports: j.ports.map(p => ({...p, s: even(p.raw - d), raw: p.raw - d}))}));
      else if (Math.abs(v[1]) === 1 && v.length === 7) { const e = src.match(new RegExp(`"${id}/${i}":(\\[\\{"id")`)), job = jsArray(src.slice(e.index + e[0].length - e[1].length, closing(src, e.index + e[0].length - e[1].length)))[0], port = job.ports.find(p => p.s === v[0]); if (!port) throw Error(`${id}/${i} 引道找不到隧道口`); const s = even(port.raw - d); now = v.map((x, k) => k === 0 || k === 6 && x === v[0] ? s : x); }
      else throw Error(`${id}/${i} 有沒看過的資料 ${old.slice(0, 80)}`);
      if (JSON.stringify(now) !== JSON.stringify(v)) edits.push([a, b, JSON.stringify(now), `${id}/${i}${m[1] ?? ''}`]);
    }
  }
  edits.sort((x, y) => y[0] - x[0]); let out = src; for (const [a, b, s] of edits) out = out.slice(0, a) + s + out.slice(b);
  return {out: (todo.includes(0) && ids.some(centred) ? centre(out) : out).replace(/\n*$/, '\n' + todo.map(n => MARKS[n] + '\n').join('')), edits};
}
const byPack = Map.groupBy(Object.keys(plan), packOf); let packs = 0, renamed = [];
for (const [p, ids] of byPack) {
  const src = text(p), todo = BATCHES.flatMap((b, n) => ids.some(id => b[id]) && !applied(src, n) ? [n] : []); if (!todo.length) continue;
  const name = path.basename(p, '.js'), hashed = /^[0-9a-f]{64}$/.test(name); if (hashed && sha(src) !== name) throw Error(p + ' 檔名跟內容對不上，先不要改');
  const {out, edits} = patchPack(src, ids, todo); if (!edits.length && !(todo.includes(0) && ids.some(centred))) continue; packs++; // 整條在地下的沒有站間資料要搬 notes.push(`${p.slice(0, 32)} 改 ${edits.length} 筆（${ids.join('、')}）`);
  if (hashed) { renamed.push([name, sha(out), p]); writes.set(`ride/all/packs/${sha(out)}.js`, out); } else writes.set(p, out);
}
{
  let t = routesText['ride/all']; for (const [a, b] of renamed) t = t.replaceAll(a, b);
  const need = ['modules/stopping/stops90-data.js', 'modules/stations/stops-st3-data.js', 'modules/stations/stop92.js'].map(f => JSON.stringify(f)).join(','), dp = 'ride/all/runtime/modules/stations/stops-st3-data.js', rows = [];
  for (const c of world['ride/all/runtime']) {
    const len = centred(c.id); if (!len) continue;
    const span = (from, key) => { const i = t.indexOf(`"${c.id}":{`, t.indexOf(from)); if (i < 0) throw Error('routes.js 沒有 ' + c.id); return [i, closing(t, i + c.id.length + 3), key]; };
    for (const [from, rx, to] of [['"settings":', /"st2":"0"/, '"st2":"1"'], ['"routes":', /("modules\/rivers\/bed92\.js",)(?!"modules\/stopping)/, `$1${need},`], ['"routes":', /("bed92",)(?!"stop92")/, '$1"stop92",']]) { const [a, b] = span(from); t = t.slice(0, a) + t.slice(a, b).replace(rx, to) + t.slice(b); }
    const n = c.stations.length, h = len / 2; rows.push([c.id, JSON.stringify({len, m: 2, off: Array(n).fill(h), ext: Array(n).fill(0), pf: Array(n).fill([h + 2, h + 2])})]);
  }
  if (t !== routesText['ride/all']) { writes.set('ride/all/routes.js', t); notes.push('routes.js 換場景包檔名或停車方式'); }
  const d = text(dp), key = '  const base = window.stops91data'; if (d.split(key).length !== 2) throw Error(dp + ' 改版了');
  const block = '  Object.assign(M, {' + rows.map(([id, v]) => `\n    "${id}": ${v}`).join(',') + '\n  });\n', now = d.replace(/  Object\.assign\(M, \{\n    "krtc-C-a"[\s\S]*?\n  \}\);\n/, '').replace(key, () => block + key);
  if (now !== d) { writes.set(dp, now); notes.push(`停點表加上 ${rows.length} 個方向`); }
}

const write = process.argv[2] === '--write';
if (process.argv.length > 3 || process.argv[2] && !write) { console.error('用法：node scripts/sync_ride_metro_stops.mjs [--write]'); process.exit(2); }
for (const n of notes) console.log(n);
if (wantTiles.length) { // 素材主機上要真的有
  net.setDefaultAutoSelectFamilyAttemptTimeout(5000);
  const missing = [], urls = [...new Set(wantTiles.map(([id, k]) => assetUrl(text((id.startsWith('mrt-') ? 'ride' : 'ride/all') + '/assets.js'), k)))];
  await Promise.all([0, 1, 2, 3].map(async w => { for (let i = w; i < urls.length; i += 4) { const r = await fetch(urls[i], {method: 'HEAD'}); if (!r.ok) missing.push(urls[i] + ' ' + r.status); } }));
  console.log(`街景圖塊新增 ${wantTiles.length} 筆、${urls.length} 塊，素材主機缺 ${missing.length} 塊`); if (missing.length) throw Error(missing.join('；'));
}
function assetUrl(src, k) { const root = src.match(/const root = '([^']+)'/)[1], cur = src.match(/const current = '([^']+)'/)?.[1] ?? '', key = `cell/${k}.json`; for (const m of src.matchAll(/"([^"]+\/)":\[([^\]]*)\]/g)) if (m[2].includes(`"${key}"`)) return root + m[1] + key; return root + cur + key; }
if (write) { for (const [p, s] of writes) fs.writeFileSync(file(p), s); for (const [, , p] of renamed) fs.unlinkSync(file(p)); }
console.log(`${write ? '已改' : '還沒改'} ${writes.size} 個檔（場景包 ${packs}）`);
if (!write && writes.size) process.exit(1);
