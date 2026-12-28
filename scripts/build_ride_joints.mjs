#!/usr/bin/env node
// 列車視角（車窗 3D）在換線車站與線路端點的行車路徑。
// 一趟車換到另一條線時，兩條線的中心線在車站往往是不同股道。這裡照地圖上多數班次真正走的股道接起來，
// 前後兩個場景共用同一條路徑，換景時本車、月台與鄰股才不會移位。
//
//   node scripts/build_ride_joints.mjs            產生 ride/tra/joints.js 並列出每一處的檢查結果
//   node scripts/build_ride_joints.mjs --check    只檢查，不寫檔
//
// 輸入 scripts/fixtures/ride-joint-tracks.json：各站多數班次的股道（export_ride_joint_tracks.mjs 從整日匯出取得，TWD97，每 5 m 一點，中央為站點）。
// 輸出 rideRoutes.joints["前線/站間>後線/站間"]，少一邊表示行程在線路端點起訖：
//   o     原點 [東, 北]（公尺）
//   path  [x, 東, 北, 高, …]，x 為離站公尺（行進方向為正，單位 0.1 m），其餘單位 1 cm、相對原點
//   from  前一條線走到離站多遠為止還是自己的中心線；to  後一條線從離站多遠起才是自己的中心線
//   seat  停靠月台 [側別（右 1、左 −1）, 邊緣離股道, 寬, 站中心前方長, 後方長]
//   site  該月台的車站資料（名稱、站碼、型式）
//   kind  [x 起, x 迄, 種類]：路徑上的地面、橋、隧道
//   as    與另一處完全相同
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadCab, loadNetwork, gaps, project, smooth} from './lib/ride-map-yards.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), REACH = 1300, STEP = 5;
const cab = loadCab(ROOT), net = await loadNetwork(ROOT), tracks = JSON.parse(fs.readFileSync(ROOT + '/scripts/fixtures/ride-joint-tracks.json', 'utf8'));

// 主程式包裡的月台規格：sA 線路 → 各站 [站碼, 側別, 離股道, 寬, 前, 後]，oA 站碼 → 站名與型式，iA 是沒有規格時的補值
function platforms() {
  const {routes} = JSON.parse(fs.readFileSync(ROOT + '/ride/tra/routes.js', 'utf8').split(' = ')[1].replace(/;\s*$/, '')), text = fs.readFileSync(ROOT + '/ride/tra/packs/' + routes['tra-west-north-a'].pack + '.js', 'utf8'), i = text.indexOf('var iA={"tra-west-north-a/0"'), j = text.indexOf('var KM="#24527f"', i);
  if (i < 0 || j < 0) throw Error('主程式包結構改變：找不到月台規格');
  return new Function(text.slice(i, j) + ';return {sA, oA, iA}')();
}
const {sA, oA, iA} = platforms(), seat = (end, k) => end && sA[end.L.id]?.[end.leg + k], fill = (end, k) => end && iA[end.L.id + '/' + (end.leg + k)];
const WIDE = 5.4;     // 月台要放得下，隔壁股道至少離這麼遠

const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]), mix = (a, b, u) => a + (b - a) * u, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const end = (text, k) => { if (!text) return null; const [id, leg] = text.split('/'), L = cab.line(id); return {L, leg: +leg, s: L.stations[+leg + k].s}; };

// 地圖股道一路都沒有併進另一條線的地方，指定在哪裡換過去（離站公尺，挑另一站的道岔區）。
const CROSS = {'tra-west-north-b/4>tra-neiwan-a/0': 1060};   // 內灣線從新竹站起就是自己的一股
// 地圖上那班車停在沒有月台的股道：站內改走這一股（兩端都接在原本的路上）
const VIA = {'tra-west-south-a/6>tra-jiji-a/0': '1466923984', '>tra-jiji-a/0': '1466923984'};   // 二水 2B，集集線的月台
for (const [key, way] of Object.entries(VIA)) { const line = net.ways.get(way).xy; tracks[key].track = tracks[key].track.map(p => { if (!p) return p; let best = {d: 6}; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], x = b[0] - a[0], y = b[1] - a[1], u = ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1); if (u < 0 || u > 1) continue; const q = [a[0] + x * u, a[1] + y * u], d = dist(p, q); if (d < best.d) best = {d, q}; } return best.q || p; }); }
// far 那個站間的另一端是不是也要接別條線
const busy = (e, dir) => Object.keys(tracks).some(k => { const [a, b] = k.split('>'); return a && b && (dir > 0 ? a : b) === e.L.id + '/' + e.leg; });

// 地圖股道離站 x 公尺的位置；離某一點最近的地方
const along = (track, x) => { const u = (x - track.from) / track.step, i = Math.floor(u), p = track.track[i], q = track.track[i + 1]; return p && q ? [mix(p[0], q[0], u - i), mix(p[1], q[1], u - i)] : null; };
const closest = (track, here) => { let best = {x: 0, d: Infinity}; for (let x = -60; x <= 60; x += .5) { const p = along(track, x), d = p ? dist(p, here) : Infinity; if (d < best.d) best = {x, d}; } return best; };
// 從站中心 here 出發，沿地圖股道走到 far 這條線的中心線。dir 為 1 往前、−1 往後。
// 回傳 [[x, 東, 北], …]，x 已換成 far 那條線上離站的公尺數。
function leave(here, far, track, dir, cross) {
  const at = x => along(track, x * dir), c = closest(track, here).x * dir;
  const on = x => { const p = at(c + x); return p && project(far.L, p[0], p[1], far.s + x * dir, 300); }, HOLD = 150, other = far.L.stations[far.leg + (dir > 0 ? 1 : 0)], room = Math.abs(other.s - far.s), limit = Math.min(1100, busy(far, dir) ? room * .45 : room - 160);
  let reach = null; for (let x = 60; x <= limit && reach == null; x += 5) if ([0, 20, 40, 60].every(e => Math.abs(on(x + e)?.x ?? 9) < (e ? .6 : .35))) reach = x;
  // 地圖股道一直沒有併進來：在站外、兩股最近的地方換過去
  if (reach == null && cross) reach = cross;
  if (reach == null) { let low = Infinity; for (let x = HOLD + 100; x <= limit; x += 5) { const v = Math.abs(on(x)?.x ?? 99) + x / 400; if (v < low) { low = v; reach = x; } } }
  const p0 = at(c), a = [here[0] - p0[0], here[1] - p0[1]], hit = on(reach), q = far.L.at(hit.s), pe = at(c + reach), b = [q[0] - pe[0], q[1] - pe[1]], X = (hit.s - far.s) * dir, hold = Math.min(HOLD, reach / 2);
  const la = clamp(20 * Math.hypot(...a), 40, reach - hold), lb = clamp(25 * Math.hypot(...b), 40, reach - hold), out = [];
  for (let x = 0; x <= reach; x += 2.5) { const p = at(c + x), u = 1 - smooth((x - hold) / la), v = smooth((x - reach + lb) / lb); out.push([x * X / reach * dir, p[0] + a[0] * u + b[0] * v, p[1] + a[1] * u + b[1] * v]); }
  return {line: out, X: X * dir, off: Math.hypot(...a), side: Math.hypot(...b), joined: Math.hypot(...b) < .6};
}
// 線路端點外：沿地圖股道走到它的盡頭，再直直延伸
function beyond(near, track, dir) {
  const here = near.L.at(near.s), list = []; let shift = null;
  for (let i = Math.round(-track.from / track.step); track.track[i]; i += dir) { const p = track.track[i]; shift ??= [here[0] - p[0], here[1] - p[1]]; list.push([p[0] + shift[0], p[1] + shift[1]]); }
  const out = [[0, here[0], here[1]]]; let x = 0; for (let i = 1; i < list.length; i++) { x += dist(list[i], list[i - 1]); out.push([x * dir, ...list[i]]); }
  const [, e, n] = out.at(-1), f = out.length > 4 ? out.at(-5).slice(1) : near.L.at(near.s - 20 * dir), r = Math.hypot(e - f[0], n - f[1]), more = [(e - f[0]) / r, (n - f[1]) / r];
  for (let k = STEP; x + k <= REACH; k += STEP) out.push([(x + k) * dir, e + more[0] * k, n + more[1] * k]);
  return out;
}
function build(key, track) {
  const [a, b] = key.split('>').map((t, i) => end(t, i ? 0 : 1)), A = a && a.L.at(a.s), B = b && b.L.at(b.s), rows = [], near = a && b && dist(A, B);
  let from = 0, to = 0, note = '', keep = b && !a ? 'b' : 'a';
  const own = (e, x) => { const p = e.L.at(e.s + x); return [x, p[0], p[1], p[2]]; };
  const list = (e, lo, hi) => { const r = []; for (let x = Math.ceil(lo / STEP) * STEP; x <= hi; x += STEP) if (e.s + x >= 0 && e.s + x <= e.L.length) r.push(own(e, x)); return r; };
  if (a && b) {
    const mid = track.track[Math.round(-track.from / track.step)], da = closest(track, A).d, db = closest(track, B).d; keep = near < 1 || da <= db ? 'a' : 'b';
    if (near < 1) {
      // 兩條線在站上是同一股，站外 100 m 內把小誤差攤平
      to = 100; note = '同一股'; rows.push(...list(a, -REACH, 0)); for (let x = STEP; x < to; x += STEP) { const p = own(b, x), u = 1 - smooth(x / to); rows.push([x, p[1] + (A[0] - B[0]) * u, p[2] + (A[1] - B[1]) * u, p[3] + (A[2] - B[2]) * u]); } rows.push(...list(b, to, REACH));
    } else {
      // 停的股道不是任何一條線的中心線時，兩頭都照地圖股道接
      const third = Math.min(da, db) > 1.5, here = third ? [...mid, (A[2] + B[2]) / 2] : keep === 'a' ? A : B; if (third) keep = '';
      const zone = (e, dir) => {
        const g = leave(here, e, track, dir, CROSS[key]), dh = here[2] - e.L.at(e.s)[2], span = Math.max(Math.abs(g.X), 60 * Math.abs(dh));
        note += `${note && '；'}${dir > 0 ? '離站後' : '進站前'} ${Math.abs(g.X).toFixed(0)} m ${g.joined ? '併入' : `橫移 ${g.side.toFixed(1)} m`}${g.off > .3 ? `，站上差 ${g.off.toFixed(1)} m` : ''}${Math.abs(dh) > .3 ? `，高差 ${dh.toFixed(1)}` : ''}`;
        if (dir > 0) to = g.X; else from = g.X; return g.line.map(([x, e1, n1]) => [x, e1, n1, e.L.at(e.s + x)[2] + dh * (1 - smooth(Math.abs(x) / span))]);
      };
      const back = keep !== 'a' ? zone(a, -1).reverse() : [], ahead = keep !== 'b' ? zone(b, 1) : []; note = {a: '前線', b: '後線', '': '另一股'}[keep] + '股道，' + note;
      rows.push(...list(a, -REACH, from - .1), ...back.slice(0, ahead.length ? -1 : undefined), ...ahead, ...list(b, to + .1, REACH));
    }
  } else { const e = a || b, dir = a ? 1 : -1, out = beyond(e, track, dir).map(p => [...p, (a ? A : B)[2]]).sort((p, q) => p[0] - q[0]); if (a) rows.push(...list(a, -REACH, -.1), ...out); else rows.push(...out, ...list(b, .1, REACH)); note = `端點外 ${Math.abs(out.at(a ? -1 : 0)[0]).toFixed(0)} m`; }
  // 地圖節點之間是直線，接起來的那一段前後 20 m 平均一下；自己的中心線不動
  const zone = [Math.min(from, a ? 0 : -REACH), Math.max(to, b ? 0 : REACH)], soft = x => clamp(Math.min(x - zone[0] + 40, zone[1] + 40 - x) / 40, 0, 1), P = resample(rows), S = P.map((p, i) => { const w = soft(p[0]); if (!w) return p; let e = 0, n = 0, g = 0; for (let k = -8; k <= 8; k++) { const q = P[i + k], o = P[i - k]; if (!q || !o) continue; const f = Math.exp(-((k * STEP / 14) ** 2)); e += q[1] * f; n += q[2] * f; g += f; } return [p[0], mix(p[1], e / g, w), mix(p[2], n / g, w), p[3]]; });
  // 月台照停靠的那一股。線路端點的規格只有半截，另外半截用另一條線的或對稱補上；沒有規格的照補值，側別挑放得下的那邊。
  const stay = keep === 'a' ? a : b, k = keep === 'a' ? 1 : 0, main = keep && seat(stay, k), rest = keep === 'a' ? b : a, other = seat(rest, 1 - k), plan = seat(stay, k) || other, spare = fill(stay, k) || fill(rest, 1 - k) || plan && [plan[0], plan[1], ...oA[plan[0]]], gap = gaps(net, x => S[Math.round((x - S[0][0]) / STEP)].slice(1));
  const full = (i, m) => main[i] >= 1 ? main[i] : other?.[i] >= 1 ? other[i] : main[m], size = spare?.[4] === 'halt' ? 32 : 58;
  let place = main ? [main[1], main[2], main[3], full(4, 5), full(5, 4)] : [spare[1] || -1, 1.79, 4.6, Math.max(size, other?.[4] ?? 0), Math.max(size, other?.[5] ?? 0)];
  if (!main && gap[place[0]] < WIDE && gap[-place[0]] >= WIDE) place[0] *= -1;
  const [code, title, en, stationType, layout, version] = main ? [main[0], ...oA[main[0]]] : [spare[0], ...spare.slice(2)], site = {name: title, en, code, layout, stationType, version, ...(main ? {} : {fill: spare[1] ? 1 : 2})};
  const kind = []; for (const [e, lo, hi] of [[a, -REACH, 0], [b, 0, REACH]]) if (e) for (const [s0, s1, t] of e.L.runs) { const u = Math.max(lo, s0 - e.s), v = Math.min(hi, s1 - e.s); if (v <= u) continue; const {way, gauge, power, kind: k, layer} = e.L.types[t], last = kind.at(-1), same = last && last[1] === +u.toFixed(1) && last[2].kind === k && last[2].layer === layer && last[2].power === power && last[2].gauge === gauge; if (same) last[1] = +v.toFixed(1); else kind.push([+u.toFixed(1), +v.toFixed(1), {way, gauge, power, kind: k, layer}]); }
  return {key, name: track.name, a, b, keep, from, to, rows: S, seat: place, site, gap: gap[place[0]], kind, note};
}
// 等距重取樣：每 STEP 公尺一點
function resample(rows) { const out = []; let i = 0; for (let x = Math.ceil(rows[0][0] / STEP) * STEP; x <= rows.at(-1)[0]; x += STEP) { while (i < rows.length - 2 && rows[i + 1][0] < x) i++; const p = rows[i], q = rows[i + 1], u = (x - p[0]) / (q[0] - p[0] || 1); out.push([x, mix(p[1], q[1], u), mix(p[2], q[2], u), mix(p[3], q[3], u)]); } return out; }
// 誤差 tol 公尺內的折線化簡
function thin(P, tol) { const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1; const stack = [[0, P.length - 1]]; while (stack.length) { const [a, b] = stack.pop(); let w = tol, at = -1; for (let i = a + 1; i < b; i++) { const u = (P[i][0] - P[a][0]) / (P[b][0] - P[a][0]), d = Math.max(Math.hypot(P[i][1] - mix(P[a][1], P[b][1], u), P[i][2] - mix(P[a][2], P[b][2], u)), Math.abs(P[i][3] - mix(P[a][3], P[b][3], u)) / 2); if (d > w) { w = d; at = i; } } if (at > 0) { keep[at] = 1; stack.push([a, at], [at, b]); } } return P.filter((_, i) => keep[i]); }

const all = Object.entries(tracks).map(([k, t]) => build(k, t));
// 行程在端點起訖、而那一端也有車直通另一條線：端點外照直通車的路徑（真實股道比較長）
for (const j of all) if (!j.a !== !j.b) { const through = all.find(o => o.a && o.b && (j.a ? o.key.startsWith(j.key) && o.from === 0 && o.keep === 'a' : o.key.endsWith(j.key) && o.to === 0 && o.keep === 'b' || o.key.endsWith(j.key) && o.note === '同一股')); if (through) { const at = through.rows, side = p => j.a ? p[0] > 0 : p[0] < 0; j.rows = [...j.rows.filter(p => !side(p)), ...at.filter(side)].sort((p, q) => p[0] - q[0]); j.kind = through.kind; j.as = through.key; j.note += '（照 ' + through.key + '）'; } }
const result = {}; let bad = 0;
for (const j of all) {
  const P = j.rows, turn = (i, k) => { const u = P[i - k], v = P[i], w = P[i + k]; if (!u || !w) return 0; const d = Math.atan2(w[1] - v[1], w[2] - v[2]) - Math.atan2(v[1] - u[1], v[2] - u[2]); return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / (k * STEP); };
  let sharp = 0, where = 0, gap = 0; for (let i = 0; i < P.length; i++) { const c = turn(i, 4); if (c > sharp) { sharp = c; where = P[i][0]; } if (i) gap = Math.max(gap, Math.abs(dist([P[i][1], P[i][2]], [P[i - 1][1], P[i - 1][2]]) / STEP - 1)); }
  const steep = Math.max(...P.map((p, i) => i ? Math.abs(p[3] - P[i - 1][3]) / STEP : 0)), wrong = 1 / sharp < 150 || gap > .12 || steep > .04; if (wrong) bad++;
  const o = P.find(p => p[0] >= 0) || P.at(-1), O = [Math.round(o[1]), Math.round(o[2])], T = thin(P, .03);
  result[j.key] = j.as ? {as: j.as} : {o: O, from: Math.round(j.from), to: Math.round(j.to), seat: j.seat, site: j.site, path: T.flatMap(p => [Math.round(p[0] * 10), Math.round((p[1] - O[0]) * 100), Math.round((p[2] - O[1]) * 100), Math.round(p[3] * 100)]), kind: j.kind};
  console.log(wrong ? '✗' : '・', j.key, j.name, j.note, `｜最小半徑 ${(1 / sharp).toFixed(0)}@${where} 伸縮 ${(gap * 100).toFixed(1)}% 坡 ${(steep * 1000).toFixed(0)}‰ 點 ${T.length}`, `月台 ${j.seat[0] > 0 ? '右' : '左'} 前${j.seat[3]} 後${j.seat[4]}，隔壁股道 ${j.gap.toFixed(1)}${j.gap < WIDE ? ' ⚠️' : ''}${j.site.fill ? '（補值）' : ''}`);
}
const text = '// 由 scripts/build_ride_joints.mjs 產生，請勿手改。股道資料 © OpenStreetMap contributors（ODbL）。\n(globalThis.rideRoutes ??= {}).joints = ' + JSON.stringify(result) + ';\n';
console.log(all.length, '處，需要看的', bad, '，', (text.length / 1024).toFixed(0), 'KB');
if (!process.argv.includes('--check')) fs.writeFileSync(ROOT + '/ride/tra/joints.js', text);
