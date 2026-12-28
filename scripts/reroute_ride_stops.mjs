#!/usr/bin/env node
// 列車視角（車窗 3D）的本線改走真的有月台的那一股。
// 車窗線形當初照地圖上最直的路徑打包，有幾站因此走進沒有月台的側線或通過線。這裡把站前道岔到站後道岔之間換成 TO 那一股：
//   本線：照地圖股道放，前後 REACH 公尺一起重新磨順；里程、高度不變。
//   鄰股：原本的 TO（已經變成本線）改放原本的本線，條數與序號不變；沒有這條的，由 build_ride_map_yards.mjs 補畫。
// 改寫 ride/tra/runtime 的 lines、physical、modules/curves/data/js。已經換過的不會再動，可以重跑。
// 改完依序重跑 build_ride_joints.mjs、spread_ride_parallels.mjs、build_ride_platforms.mjs、build_ride_map_yards.mjs、build_ride_platforms.mjs --trim、build_drive_track.mjs、build_ride_marks.mjs。
//
//   node scripts/reroute_ride_stops.mjs            改寫
//   node scripts/reroute_ride_stops.mjs --check    只列出還沒換的（有的話離開碼 1）
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCab, loadNetwork, section, find, smooth, keepCentre} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), BASE = ROOT + '/ride/tra/runtime/', CHECK = process.argv.includes('--check');
// [線路, 站, 從哪幾股, 換到哪一股（要經過橫渡線的照順序寫成一串）, 空照量的位置：[離站, 在原本的線右邊幾公尺]…]。月台夾在哪兩股之間看國土測繪正射影像，哪一股停車看各站公開的月台配置。
const STOPS = [
  ['tra-taitung-a', '瑞源', ['345646561', '345646560'], '1539671207'],   // 島式月台在正線右側（正線對 1A）；左邊那股是工務用
  ['tra-taitung-b', '海端', ['344755502'], '344755501'],                 // 只有待避線旁邊有月台，兩個方向都停這裡
  ['tra-taitung-a', '池上', ['1175155647'], '1534510168'],               // 正線對 2B，兩個方向都停這裡
  ['tra-taitung-b', '東竹', ['1175159469'], '966427317'],                // 島式月台的東側那一面
  ['tra-taitung-a', '光復', ['963147082'], '846679118'],                 // 島式月台的西側那一面（2B）
  ['tra-south-link-a', '加祿', ['574743824', '564743112'], '818522505'], // 原本走進貨場的股道
  ['tra-mountain-a', '銅鑼', ['808484291'], '626756760'],                // 第一月台；原本走中間的通過線
  ['tra-mountain-a', '苗栗', ['523680768'], '323454255', [[-200, -4.1], [0, -4.1], [70, -4.05]]],   // 第一月台；原本走中間沒有月台的通過線。地圖在站中央畫遠了將近一公尺，照空照的間距放
  ['tra-west-north-a', '七堵', ['395582860', '194095489', '395582858'], ['395582840', '194095474', '395582853']],   // 1B；原本走 2A 那一股，卻在沒有月台的那一側開門
  ['tra-west-north-b', '七堵', ['395582846', '395582822', '395582857'], '194095468'],   // 2B；原本走 3A
  ['tra-west-north-b', '鶯歌', ['300628438', '333752652'], '1339017219'],   // 2A
  ['tra-coast-a', '大甲', ['23530336', '211870609', '211870602'], ['211870533', '211870583']],   // 第一月台，兩個方向都停這裡；出站後經橫渡線回東側
  ['tra-coast-a', '追分', ['773909570', '337350417', '337350416', '841983987'], '337350414'],   // 2A；原本走成追線的 1B
  ['tra-coast-b', '臺中港', ['106915429', '1214414569', '1214414570'], '211870530'],   // 島式月台的東側那一面
  ['tra-west-south-a', '二水', ['1466923984', '628285543', '628285542', '628285541', '1228832683'], '628285544'],   // 2A
  ['tra-jiji-a', '二水', ['628285542', '628285541'], '1466923984'],   // 2B，線路起點
  ['tra-chengzhui-b', '追分', ['337350416'], '337350417'],   // 1B，線路終點
  ['tra-west-south-b', '楠梓', ['217140255', '1228836683', '1228836688'], '1228836685'],   // 2A
  ['tra-west-south-b', '永康', ['161507828', '1061049286', '161507827', '1061049290', '161507832', '1061049289'], '1105665215'],   // 2A
  ['tra-north-link-b', '永樂', ['197175332'], '1263202680'],   // 第一月台；中間那股是通過線
  ['tra-yilan-b', '羅東', ['694420234', '694420235', '694420238'], '197196105'],   // 2A
  ['tra-west-south-a', '大湖', ['213099737', '1168322976'], '323964132', [[-200, 4.5], [-150, 4.9], [-100, 4.8], [-80, 4.55], [-60, 4.3], [-40, 4.15], [0, 4.05], [40, 4.15], [85, 4.4], [120, 4.6], [160, 4.7], [200, 4.4]]], // 2B；原本走西側的貨物線。地圖把這裡的彎畫成折線，差到一公尺多，照空照上的月台邊放
];
const STEP = 5, REACH = 260;              // 新的點多密；道岔外多遠一起磨順（最外面 HOLD 公尺釘在原本的線上）
const HOLD = 30, FAR = 120;               // 道岔外 FAR 公尺以外照原本已經磨順的線，以內照地圖（原本的線在這裡已經往舊的那股偏）
const LIMIT = .9, STILL = .35, PLAT = 110; // 磨順後離地圖最多這麼遠；停車點前後 PLAT 公尺是月台，最多 STILL
const TIP = 1.6, TAPER = 60;              // 鄰股接回本線
const SPAN = 1500;                        // 只看站前後這麼遠
const OUT = 1300;                         // 線路端點外畫到這麼遠

const round = (v, k) => Math.round(v * k) / k, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const parse = (f, head) => { const t = fs.readFileSync(BASE + f, 'utf8'), i = t.indexOf(head) + head.length; return {f, head: t.slice(0, i), v: JSON.parse(t.slice(i).trim().replace(/;$/, ''))}; };
const save = o => fs.writeFileSync(BASE + o.f, o.head + JSON.stringify(o.v) + ';\n');
const foot = (line, p) => { let best = {d: Infinity}; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))), q = [a[0] + x * t, a[1] + y * t], d = dist(p, q); if (d < best.d) best = {d, q, end: i === 1 && t === 0 || i === line.length - 1 && t === 1}; } return best; };

// 解 Σ w(x−p)² ＋ force·Σ(三階差)²。帶狀對稱，直接消去。
function ease(P, W, force) {
  const n = P.length, B = 3, A = Array.from({length: n}, () => new Float64Array(B + 1)), k = [-1, 3, -3, 1], X = P.map((p, i) => [p[0] * W[i], p[1] * W[i]]), O = P[0];
  P.forEach((p, i) => { X[i] = [(p[0] - O[0]) * W[i], (p[1] - O[1]) * W[i]]; A[i][0] += W[i]; });
  for (let i = 0; i + 3 < n; i++) for (let u = 0; u < 4; u++) for (let v = u; v < 4; v++) A[i + u][v - u] += force * k[u] * k[v];
  for (let i = 0; i < n; i++) for (let j = 1; j <= B && i + j < n; j++) { const f = A[i][j] / A[i][0]; for (let v = j; v <= B; v++) A[i + j][v - j] -= f * A[i][v]; X[i + j][0] -= f * X[i][0]; X[i + j][1] -= f * X[i][1]; }
  for (let i = n - 1; i >= 0; i--) { for (let j = 1; j <= B && i + j < n; j++) { X[i][0] -= A[i][j] * X[i + j][0]; X[i][1] -= A[i][j] * X[i + j][1]; } X[i][0] /= A[i][0]; X[i][1] /= A[i][0]; }
  return X.map(x => [x[0] + O[0], x[1] + O[1]]);
}

// 一串股道在共用的節點接成一條；頭尾兩股留長的那一邊
function chain(net, ids) {
  const W = ids.map(k => net.ways.get(k)), cut = W.slice(1).map((w, i) => w.nodes.find(k => W[i].nodes.includes(k))), nodes = [], xy = [];
  W.forEach((w, i) => { const at = k => w.nodes.indexOf(k), far = k => w.d[at(k)] > w.d.at(-1) / 2 ? 0 : w.nodes.length - 1, u = i ? at(cut[i - 1]) : far(cut[0]), v = i < W.length - 1 ? at(cut[i]) : far(cut[i - 1]); for (let j = u; ; j += Math.sign(v - u)) { if (w.nodes[j] !== nodes.at(-1)) { nodes.push(w.nodes[j]); xy.push(w.xy[j]); } if (j === v) break; } });
  return {...W.reduce((p, q) => p.d.at(-1) > q.d.at(-1) ? p : q), nodes, xy};
}

let left = 0;
for (const [id, name, from, goal, seen] of STOPS) {
  const cab = loadCab(ROOT), net = await loadNetwork(ROOT), L = cab.line(id), stop = L.stations.find(s => s.name === name).s, way = Array.isArray(goal) ? chain(net, goal) : net.ways.get(goal), to = way.id, body = parse(`physical/${id}.js`, 'window.railPhysical='), T = body.v.types;
  const near = body.v.runs.filter(r => r[1] > stop - SPAN && r[0] < stop + SPAN), old = near.filter(r => from.includes(String(T[r[2]].way)));
  if (!from.includes(String(T[near.findLast(r => r[0] <= stop)[2]].way))) continue;
  left++; if (CHECK) { console.log(id, name, '還沒換到', to); continue; }
  // 站前、站後兩個道岔：TO 的兩端都落在本線上；原本就只走一段的，到那一段為止
  let a = Math.max(old[0][0], stop - SPAN), b = Math.min(old.at(-1)[1], stop + SPAN);
  while (a < stop && foot(way.xy, L.at(a)).end) a++; while (b > stop && foot(way.xy, L.at(b)).end) b--;
  // 地圖上的走法：道岔外照原本的股道，道岔內照 TO
  // 站在線路端點的，那一頭沒有原本的線要接，位置放開
  const head = a - REACH < 0, tail = b + REACH > L.length, n = Math.ceil(((tail ? L.length : b + REACH) - (head ? 0 : a - REACH)) / STEP), lo = tail ? L.length - n * STEP : head ? 0 : a - REACH, hi = lo + n * STEP, P = [], W = [];
  // 道岔外接的是哪一股：跟 TO 那一端共用節點、本線又走過的；TO 自己一路通過的就是 TO
  const wayAt = s => String(T[(body.v.runs.findLast(r => r[0] <= s) || body.v.runs[0])[2]].way), mine = new Set(near.map(r => String(T[r[2]].way)));
  const next = s => { const f = foot(way.xy, L.at(s)); if (!f.end && f.d < 3) return way; const k = [way.nodes[0], way.nodes.at(-1)].sort((u, v) => { const at = k => way.xy[way.nodes.indexOf(k)], p = L.at(s); return dist(at(u), p) - dist(at(v), p); })[0]; for (const [w] of net.nodes.get(k)) if (w !== to && mine.has(w)) { const g = foot(net.ways.get(w).xy, L.at(s)); if (!g.end && g.d < 3) return net.ways.get(w); } return net.ways.get(wayAt(s)); };
  for (let i = 0; i <= n; i++) {
    const s = lo + i * STEP, p = L.at(Math.max(0, s)), out = Math.max(a - s, s - b), w = out <= 0 ? way : out < FAR ? next(s) : null, f = w && foot(w.xy, p);
    const k = seen ? seen.findIndex(v => v[0] > s - stop) : -1;
    if (k > 0) { const [u, v] = [seen[k - 1], seen[k]], x = u[1] + (v[1] - u[1]) * (s - stop - u[0]) / (v[0] - u[0]), c = section(L, s); P.push([c.E + c.cs * x, c.N + c.sn * x]); }
    else P.push(f && (f.d < 3 || w === way) ? f.q : [p[0], p[1]]);
    W.push(out > REACH - HOLD ? 1e6 : Math.abs(s - stop) < PLAT ? 4 : 1);
  }
  // 磨的是彎度的變化：離地圖的距離與彎度變化一起最小，越用力越順，用力到剛好不超過 LIMIT、STILL
  let Q = P, force = 0; for (let k = 0, x = 3, step = 1.5; k < 12; k++, step /= 1.6) { const q = ease(P, W, 10 ** x), ok = q.every((v, i) => dist(v, P[i]) <= (Math.abs(lo + i * STEP - stop) < PLAT ? STILL : LIMIT)); if (ok && x > force) { Q = q; force = x; } x += ok ? step : -step; }
  const at = s => { const x = Math.max(0, Math.min(n - 1e-6, (s - lo) / STEP)), i = Math.floor(x), u = x - i; return [Q[i][0] + (Q[i + 1][0] - Q[i][0]) * u, Q[i][1] + (Q[i + 1][1] - Q[i][1]) * u]; };
  const own = s => inside(s) ? at(s) : L.at(s), cut = s => { const p = own(s), f = own(s + 5), g = own(s - 5), x = f[0] - g[0], y = f[1] - g[1], r = Math.hypot(x, y); return {E: p[0], N: p[1], tx: x / r, ty: y / r}; };

  const knots = []; for (let i = head ? 0 : 1; i < n + (tail ? 1 : 0); i++) knots.push(lo + i * STEP); const inside = s => (head ? s >= lo : s > lo) && (tail ? s <= hi : s < hi);
  const replace = (list, digits) => { const lerp = s => { const i = Math.min(list.length - 2, find(list, s, 3)), p = list[i], q = list[i + 1]; return [p[2] + (q[2] - p[2]) * (s - p[3]) / (q[3] - p[3] || 1), p[4]]; }; return [...list.filter(p => !head && p[3] <= lo || !tail && p[3] >= hi - 1), ...knots.map(s => { const q = at(s), [h, k] = lerp(s); return [round(q[0], digits), round(q[1], digits), round(h, 1000), round(s, 1000), k]; })].sort((p, q) => p[3] - q[3]); };
  // 改之前先把原本的本線留下來，等一下放進鄰股
  const was = s => L.at(s), deck = s => L.at(s)[2];

  // 道岔接在本線上的那一頭：本線重新磨順後跟它差一點。差在 TIP 以內的在 TAPER 公尺內靠回本線；已經跨到本線另一邊的，從跨過去的地方開始
  const side = p => { const c = cut(p[3]); return (p[0] - c.E) * c.ty - (p[1] - c.N) * c.tx; };
  const tips = u => { for (const head of [true, false]) { const v = head ? u : u.toReversed(), e = v[0], x = side(e); if (e[3] < lo || e[3] > hi || Math.abs(x) > TIP) continue;
    const i = v.findIndex(p => Math.abs(p[3] - e[3]) < 2 * TAPER && side(p) * x < 0); if (i > 0) { const p = v[i - 1], q = v[i], f = side(p) / (side(p) - side(q)); u = [[0, 1, 2, 3].map(j => round(p[j] + (q[j] - p[j]) * f, 1000)).concat(q[4]), ...v.slice(i)]; if (!head) u.reverse(); continue; }
    u = u.map(p => { const w = 1 - smooth(Math.abs(p[3] - e[3]) / TAPER); if (!w) return p; const c = own(p[3]); return [round(p[0] + (c[0] - p[0]) * w, 1000), round(p[1] + (c[1] - p[1]) * w, 1000), ...p.slice(2)]; }); } return u; };

  // 縱貫線南段另有一份臺南地下化以前的地面線（ground/），臺南以外完全一樣，一起改
  let swapped = 0, turned = 0;
  for (const dir of ['', 'ground/']) {
  if (dir && !fs.existsSync(`${BASE}${dir}lines/${id}.js`)) continue;
  const line = parse(`${dir}lines/${id}.js`, 'window.railPath='), bend = parse(`${dir || 'modules/'}curves/${dir ? '' : 'data/js/'}${id}.js`, `["${id}"]=`), D = bend.v, body = parse(`${dir}physical/${id}.js`, 'window.railPhysical='), T = body.v.types, before = body.v.runs.findLast(r => r[0] <= stop)[2];
  // 結構種類：TO 沒出現過的，照原本那一股的樣子、換成 TO 的標示
  const kindOf = () => { const i = T.findIndex(t => String(t.way) === to); if (i >= 0) return i; const g = way.tags; return T.push({...T[before], way: to, gauge: 1067, power: g.electrified === 'no' ? null : 'contact_line', voltage: 25000, kind: way.kind, layer: way.layer ?? null, service: g.service ?? null, usage: g.usage ?? null}) - 1; }, type = kindOf();
  const runs = []; for (const r of body.v.runs) { if (r[1] <= a || r[0] >= b) { runs.push(r); continue; } if (r[0] < a) runs.push([r[0], round(a, 100), ...r.slice(2)]); if (!runs.some(v => v[2] === type && v[0] === round(a, 100))) runs.push([round(a, 100), round(b, 100), type, ...r.slice(3)]); if (r[1] > b) runs.push([round(b, 100), r[1], ...r.slice(2)]); } body.v.runs = runs;

  // 鄰股
  D.parallel.forEach((u, k) => {
    if (u.length < 2 || u.at(-1)[3] < lo || u[0][3] > hi) return;
    const src = body.v.parallel[k], pos = (v, s) => { const i = Math.min(v.length - 2, find(v, s, 3)), p = v[i], q = v[i + 1], f = (s - p[3]) / (q[3] - p[3] || 1); return [0, 1, 2].map(j => p[j] + (q[j] - p[j]) * f); };
    const mid = Math.max(u[0][3], Math.min(u.at(-1)[3], (a + b) / 2)), same = u.filter(p => String(T[p[4]].way) === to && p[3] >= a - 5 && p[3] <= b + 5).length, m = pos(u, mid);
    if (same && dist(m, at(mid)) < 1.2) {   // 這一條現在就是本線：換成原本的本線
      for (const v of [u, src]) for (const p of v) if (p[3] >= lo && p[3] <= hi) { const q = was(p[3]); p[0] = round(q[0], 1000); p[1] = round(q[1], 1000); p[2] = round(deck(p[3]), 1000); if (String(T[p[4]].way) === to) p[4] = before; }
      const add = []; for (let s = Math.ceil(Math.max(u[0][3], lo) / STEP) * STEP; s < Math.min(u.at(-1)[3], hi); s += STEP) if (!u.some(p => Math.abs(p[3] - s) < 1)) { const q = was(s); add.push([round(q[0], 1000), round(q[1], 1000), round(q[2], 1000), s, u[Math.min(u.length - 1, find(u, s, 3))][4]]); }
      D.parallel[k] = tips([...u, ...add].sort((p, q) => p[3] - q[3])); swapped++; return;
    }
    // 其他的留在原地，只是同一個里程的橫斷面方向變了：沿它自己滑到新的橫斷面上
    const ref = u.map(p => p.slice()), slide = p => { let s = p[3], q = pos(ref, s); const c = cut(p[3]); for (let i = 0; i < 6; i++) { const e = (q[0] - c.E) * c.tx + (q[1] - c.N) * c.ty; if (Math.abs(e) < .005) break; s = Math.max(ref[0][3], Math.min(ref.at(-1)[3], s - e)); q = pos(ref, s); } return q; };
    for (const p of u) if (p[3] > lo && p[3] < hi) { const q = slide(p); p[0] = round(q[0], 1000); p[1] = round(q[1], 1000); } D.parallel[k] = tips(u); turned++;
  });

  for (const p of line.v) if (inside(p[3])) { const q = at(p[3]); p[0] = round(q[0], 100); p[1] = round(q[1], 100); }
  D.p = replace(D.p, 10000); if (D.c) D.c = replace(D.c, 10000); D.source.sum = round(line.v.reduce((t, v) => t + v[0] + v[1] + (v[2] || 0) + v[3], 0), 100);
  (D.notes ??= []).push({kind: 'reroute', groups: [[round(lo, 10), round(hi, 10)]]});
  save(line); save(body); save(bend);
  }
  keepCentre(ROOT, id, head ? -OUT : lo, tail ? hi + OUT : hi, L.at);   // 端點外的側線也照原本的線換算
  const L2 = loadCab(ROOT).line(id), c0 = section(L, stop), c1 = section(L2, stop); let sharp = 0, where = 0; for (let s = lo; s < hi; s += 5) { const f = section(L2, s), g = section(L2, s + 10), r = Math.abs(Math.atan2(f.tx * g.ty - f.ty * g.tx, f.tx * g.tx + f.ty * g.ty)) / 10; if (r > sharp) { sharp = r; where = s - stop; } }
  console.log(id, name, `站前 ${(stop - a).toFixed(0)}、站後 ${(b - stop).toFixed(0)} 公尺換到 ${to}，站上橫移 ${((c1.E - c0.E) * c0.cs + (c1.N - c0.N) * c0.sn).toFixed(2)} 公尺，力道 ${force.toFixed(1)}，最小半徑 ${(1 / sharp).toFixed(0)}@${where.toFixed(0)}；鄰股對調 ${swapped}、轉向 ${turned}${fs.existsSync(`${BASE}ground/lines/${id}.js`) ? '（含地面線版本）' : ''}`);
}
if (CHECK) console.log(left ? `還有 ${left} 站` : '都換好了'); process.exitCode = CHECK && left ? 1 : 0;
