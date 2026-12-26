// 平面線（data/tra.json 的 shape）跟著 rail-3d/physical/realigned-tracks.js 搬到現在的位置。
// 平面線的點就是實體股道的節點，所以逐點換成同一個節點的新座標，兩點之間補上改線新增的折點；沒有改線的地方一個點都不動，可以重跑。
// 站距：沒改線的站加上前面累積的長度差，改線範圍內的站重新投影到新線。平交道的道路位置沒動，照官方座標重貼。
// 路段懸賞抄的站距與分段里程一起換。
// 跑法：node scripts/realign_tra_2d.mjs [--dry]
// 已經搬過一次、軌道又改了：FROM=<上一次搬線那一版的樹> node scripts/realign_tra_2d.mjs，從那一版的位置搬到現在的位置。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';
import {centred} from '../rail-3d/physical/realigned-tracks.js';

const DRY = process.argv.includes('--dry');
const load = f => { const raw = fs.readFileSync(f, 'utf8'), v = JSON.parse(raw); assert.equal(JSON.stringify(v), raw, `${f} 序列化方式跟 JSON.stringify 不同`); return v; };
const net = JSON.parse(fs.readFileSync('rail-3d/physical/network.json', 'utf8')), pack = withVerifiedSidings(withDirectionalTracks(net));
assert(pack.stretched, '改線沒有套用');
const FROM = process.env.FROM, mod = f => import(pathToFileURL(path.join(FROM, 'rail-3d/physical', f)).href);
const old = FROM ? (await mod('verified-sidings.js')).withVerifiedSidings((await mod('directional-tracks.js')).withDirectionalTracks(JSON.parse(fs.readFileSync(path.join(FROM, 'rail-3d/physical/network.json'), 'utf8')))) : net;
const now = new Map(pack.ways.map(w => [w.id, w])), ll = c => [+c[1].toFixed(6), +c[0].toFixed(6)], key = p => p[0] + ',' + p[1], same = (p, q) => p[0] === q[0] && p[1] === q[1];
const R = 6371, rad = Math.PI / 180, distKm = (p, q) => Math.hypot((q[1] - p[1]) * Math.cos((p[0] + q[0]) / 2 * rad) * rad * R, (q[0] - p[0]) * rad * R);
const cumOf = s => s.reduce((c, p, i) => (c.push(i ? c[i - 1] + distKm(s[i - 1], p) : 0), c), []);
const foot = (pt, s, cum, lo = -Infinity, hi = Infinity) => { let best = {dist: Infinity};
  for (let i = 0; i < s.length - 1; i++) { if (cum[i + 1] < lo || cum[i] > hi) continue;
    const p = s[i], q = s[i + 1], k = Math.cos(p[0] * rad), vx = (q[1] - p[1]) * k, vy = q[0] - p[0], px = (pt[1] - p[1]) * k, py = pt[0] - p[0], L2 = vx * vx + vy * vy, t = L2 ? Math.max(0, Math.min(1, (px * vx + py * vy) / L2)) : 0;
    const r = [p[0] + vy * t, p[1] + (q[1] - p[1]) * t], dist = distKm(pt, r); if (dist < best.dist) best = {dist, d: cum[i] + distKm(p, r), foot: r}; }
  return best; };

// 舊座標 → 是哪些股道的第幾個節點；只收改線動到的股道。上一次補的折點、挪到月台中央的停車點（gone）不是線形節點，由這一版的折點接手。
const at = new Map(), lines = new Map(), gone = new Set(), slid = new Set(centred.map(([, stop]) => stop)), metres = c => c.reduce((o, p, i) => (o.push(i ? o[i - 1] + distKm(ll(c[i - 1]), ll(p)) * 1000 : 0), o), []);
const touched = w => FROM ? now.has(w.id) && JSON.stringify(now.get(w.id).coordinates) !== JSON.stringify(w.coordinates) : !!pack.stretched[w.id];
const stretch = id => { if (!FROM) return pack.stretched[id]; const a = lines.get(id), b = now.get(id), x = metres(a.coordinates), y = metres(b.coordinates), both = a.nodes.filter(n => !/:r\d+$/.test(n) && !slid.has(n) && b.nodes.includes(n)); return [both.map(n => x[a.nodes.indexOf(n)]), both.map(n => y[b.nodes.indexOf(n)])]; };
for (const w of old.ways) { if (!touched(w)) continue; w.coordinates.forEach((c, i) => { const k = key(ll(c)); if (FROM && (/:r\d+$/.test(w.nodes[i]) || slid.has(w.nodes[i]))) return void gone.add(k); (at.get(k) || at.set(k, []).get(k)).push([w.id, i]); }); lines.set(w.id, w); }
const fresh = new Set(pack.ways.flatMap(w => FROM || lines.has(w.id) ? w.coordinates.map(c => key(ll(c))) : [])); // 已經在新位置的點不再搬
const place = (id, node) => { const w = now.get(id), i = w.nodes.indexOf(node); return i < 0 ? null : ll(w.coordinates[i]); };
const between = (id, a, b) => { // 改線在這兩個舊節點之間新增的折點
  const w = now.get(id), i = w.nodes.indexOf(a), j = w.nodes.indexOf(b), out = []; if (i < 0 || j < 0) return out;
  for (let k = i + Math.sign(j - i); k !== j && i !== j; k += Math.sign(j - i)) if (/:r\d+$/.test(w.nodes[k])) out.push(ll(w.coordinates[k]));
  return out; };
const tra = load('data/tra.json'), cross = load('data/crossings.json'), bounty = load('data/bounty_units.json'), sections = load('data/bounty_sections.json');
let changedLines = 0;
for (const ln of tra.lines) {
  const S = ln.shape, hit = S.map(p => at.get(key(p)) || []), keep = S.map((p, i) => hit[i].length > 0 || !gone.has(key(p))), shape = [], from = []; // from[k]＝新點 k 對應的舊點（補的折點是 -1）
  let moved = 0, added = 0, loose = 0, far = 0;
  const push = (p, i) => { if (shape.length && same(shape.at(-1), p)) return; shape.push(p); from.push(i); };
  S.forEach((p, i) => {
    if (!keep[i]) { moved++; return; }
    let q = p, h = i - 1; while (h > 0 && !keep[h]) h--;
    for (const [id, k] of hit[i]) { const c = place(id, lines.get(id).nodes[k]); if (c) { q = c; break; } }
    if (!hit[i].length && !fresh.has(key(p))) { // 不是節點的點（早期平滑過的幾段）：夾在兩個搬過的點中間才跟著搬，照離它最近那一股的位移
      const prev = hit.slice(0, i).findLast(h => h.length), next = hit.slice(i + 1).find(h => h.length); let best = null;
      for (const [id] of [...prev || [], ...next || []]) { const w = lines.get(id), o = w.coordinates.map(ll), f = foot(p, o, cumOf(o)); if (!best || f.dist < best.f.dist) best = {f, id, o}; }
      if (best && best.f.dist < .003) { const [was, is] = stretch(best.id), s = best.f.d * 1000, k = Math.max(1, was.findIndex(x => x >= s)), t = was[k] ? is[k - 1] + (s - was[k - 1]) * (is[k] - is[k - 1]) / (was[k] - was[k - 1]) : null;
        if (t != null) { const n = now.get(best.id).coordinates.map(ll), c = cumOf(n); let j = 1; while (j < c.length - 1 && c[j] * 1000 < t) j++; const g = Math.max(0, Math.min(1, (t / 1000 - c[j - 1]) / (c[j] - c[j - 1] || 1))); q = [0, 1].map(a => +(n[j - 1][a] + (n[j][a] - n[j - 1][a]) * g).toFixed(6)); loose++; } }
    }
    if (i) for (const [id, k] of hit[i]) { const m = hit[h].find(([v]) => v === id); if (!m) continue; const w = lines.get(id), mid = between(id, w.nodes[m[1]], w.nodes[k]); mid.forEach(c => push(c, -1)); added += mid.length; break; }
    if (i && S[i + 1] && same(S[i - 1], S[i + 1]) && same(p, q) && !same(S[i - 1], shape.at(-1))) return; // 出去又原路回來的站點，軌道搬走就不留
    if (!same(p, q)) { const d = distKm(p, q); if (d > 5e-5) moved++; far = Math.max(far, d * 1000); }
    push(q, i);
  });
  if (!moved && !added) continue;
  changedLines++;
  const was = cumOf(S), cum = cumOf(shape), back = new Map(from.map((i, k) => [i, k])), stay = i => back.has(i) && same(S[i], shape[back.get(i)]);
  // 舊里程 → 新里程；exact＝落在完全沒動的一小段上
  const map = d => { let i = 0; while (i < S.length - 2 && was[i + 1] <= d) i++; let a = i, b = i + 1; while (a > 0 && !back.has(a)) a--; while (b < S.length - 1 && !back.has(b)) b++;
    const x = back.get(a) ?? 0, y = back.get(b) ?? shape.length - 1, exact = stay(i) && stay(i + 1) && back.get(i + 1) === back.get(i) + 1, delta = cum[x] - was[a];
    return exact ? {exact, d: Math.abs(delta) < 1e-7 ? d : d + delta} : {exact, d: cum[x] + (d - was[a]) * (cum[y] - cum[x]) / (was[b] - was[a] || 1)}; };
  const before = ln.stations.map(s => s.d), moves = [];
  for (const st of ln.stations) { const m = map(st.d); if (m.exact) { st.d = m.d; continue; } const pr = foot([st.lat, st.lon], shape, cum, m.d - .3, m.d + .3); assert(pr.dist < .1, `${st.name} 離新線 ${pr.dist} km`); moves.push(`${st.name} ${((pr.d - st.d) * 1000).toFixed(1)}`); st.d = pr.d; }
  ln.stations.forEach((s, i) => assert(!i || s.d > ln.stations[i - 1].d, `${ln.name} ${s.name} 站距沒有遞增`));
  let xn = 0, xmax = 0; const xf = [];
  for (const x of cross.crossings) { if (x.lnId !== ln.id) continue; const m = map(x.d); if (m.exact) { if (m.d !== x.d) x.d = +m.d.toFixed(4); continue; }
    // 有些平交道的位置人工校正過，不在官方座標旁邊：改用校正後的位置去貼
    const o = foot([x.rawLat, x.rawLon], S, was, x.d - .3, x.d + .3), fixed = Math.abs(o.d - x.d) > .005, pr = foot(fixed ? [x.lat, x.lon] : [x.rawLat, x.rawLon], shape, cum, m.d - .3, m.d + .3), snap = fixed ? x.snapDistM : +(pr.dist * 1000).toFixed(1); xn++; if (fixed) xf.push(x.name); else xmax = Math.max(xmax, snap);
    Object.assign(x, {d: +pr.d.toFixed(4), lat: +pr.foot[0].toFixed(6), lon: +pr.foot[1].toFixed(6), snapDistM: snap}); }
  ln.shape = shape; const len = ln.shapeLen; ln.shapeLen = +cum.at(-1).toFixed(4);
  // 路段懸賞的計價單位與分段各抄了一份站距
  const bl = bounty.lines[`tra_sched|${ln.id}`], km = []; assert.equal(bl.stations.length, ln.stations.length, '懸賞單位的站數跟 tra.json 不同');
  bl.stations.forEach((s, i) => { assert.equal(s.name, ln.stations[i].name); assert.equal(s.d, before[i], `懸賞單位 ${s.name} 站距跟 tra.json 不同`); s.d = ln.stations[i].d; });
  for (const sec of sections.lines[`tra_sched|${ln.id}`]) { for (const [k, e] of [['a', 'dA'], ['b', 'dB']]) { const i = ln.stations.findIndex(s => s.name === sec[k]); assert.equal(sec[e], before[i], `懸賞分段 ${sec.a}–${sec.b} 的里程跟 tra.json 不同`); sec[e] = ln.stations[i].d; }
    const v = +(sec.dB - sec.dA).toFixed(1); if (v !== sec.km) { km.push(`${sec.a}–${sec.b} ${sec.km}→${v}`); sec.km = v; } }
  console.log(`${ln.name}：搬 ${moved} 點（最多 ${far.toFixed(1)} m）、補 ${added} 個折點、照鄰點搬 ${loose} 點；全長 ${len}→${ln.shapeLen} km；重新投影的站 ${moves.length} 個${moves.length ? '（公尺：' + moves.join('、') + '）' : ''}；重貼平交道 ${xn} 個（離線最多 ${xmax} m${xf.length ? '；人工校正過的：' + xf.join('、') : ''}）${km.length ? '；懸賞分段公里數 ' + km.join('、') : ''}`);
}
console.log(`共 ${changedLines} 條線有變`);
if (!DRY && changedLines) for (const [f, v] of [['data/tra.json', tra], ['data/crossings.json', cross], ['data/bounty_units.json', bounty], ['data/bounty_sections.json', sections]]) fs.writeFileSync(f, JSON.stringify(v));
