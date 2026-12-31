#!/usr/bin/env node
// 補列車視角與開列車漏畫的站外場線。逐站間把圖資每一股跟場景實際畫出的鋼軌比對，
// 沒有畫的段落化成折線，輸出成 surfaceRails 用的資料（里程, 橫距；橫距是原車包的橫距）。
//   GROUND=<地形磚快取資料夾> node scripts/build_tra_yard_fill.mjs <圖資 json> <輸出資料夾> 方向…
// 第三欄是與本線的高度差：接既有股的地方同高，場內照場景的地形抬到地面以上，相鄰的股一起抬平。
// 圖資：© OpenStreetMap contributors（ODbL）。
import fs from 'node:fs';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {open, journey, trio, data, slice, REACH} from './check_drive_platforms.mjs';
const [osmFile, outDir, ...ids] = process.argv.slice(2), AHEAD = 1000, WIDE = +(process.env.WIDE || 125), NEAR = 1.2, JOIN = 1.6, EPS = .12;
// 對過空照不補的：嘉義施工便線、新富屋頂下的庫線、鶯歌軍用支線、南平正線位置差、苗栗鐵道館園區、蘇澳站底幾乎重疊的兩股、宜蘭手工補過的一股
const SKIP = new Set([809638532,1061049120,1061049393,1061049358,1061049359,870559287,300628440,1021846206,1061049248,1061049195,1061049197,1061049226,1481704949,1175165232,1175165233,593001241]);
function tm(lon,lat){const a=6378137,f=1/298.257222101,k0=.9999,e2=f*(2-f),r=Math.PI/180,p=lat*r,l=(lon-121)*r,ep=e2/(1-e2),N=a/Math.sqrt(1-e2*Math.sin(p)**2),T=Math.tan(p)**2,C=ep*Math.cos(p)**2,A=l*Math.cos(p);
 const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p));
 return [250000+k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120),k0*(M+N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24))];}

const grid = new Map(), key = (E, N) => Math.floor(E / 200) + ',' + Math.floor(N / 200), ways = [];
for (const e of JSON.parse(fs.readFileSync(osmFile)).elements) {
  const g = e.tags;
  if (g.highspeed === 'yes' || g.gauge === '1435' || /高鐵|高速/.test((g.operator || '') + (g.name || ''))) continue;
  const p = e.geometry.map(v => tm(v.lon, v.lat)), w = ways.length, fill = !SKIP.has(e.id) && g.tunnel !== 'yes' && !!g.service; let n = 0;
  ways.push({id: e.id, fill});
  for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)); for (let k = i > 1 ? 1 : 0; k <= m; k++) { const E = a[0] + (b[0] - a[0]) * k / m, N = a[1] + (b[1] - a[1]) * k / m, c = key(E, N); if (!grid.has(c)) grid.set(c, []); grid.get(c).push([E, N, w, n++, i === p.length - 1 && k === m]); } }
}
// 場景的地形高，每格 20 公尺，跟 ride/tra/assets.js 用同一份圖磚
const TILE = /'(https:[^']*roads-[0-9a-f]+\/)'/.exec(fs.readFileSync(new URL('../ride/tra/assets.js', import.meta.url), 'utf8'))[1] + 'tile/', tiles = new Map();
function node(x, y) {
  const E = Math.floor(x / 64), N = Math.floor(y / 64), id = `E${E}_N${N}`;
  if (!tiles.has(id)) {
    const file = `${process.env.GROUND}/${id}.bin`; let v = null;
    if (!fs.existsSync(file)) try { execFileSync('curl', ['-sf', '-m', '60', TILE + id + '.bin', '-o', file]); } catch { fs.writeFileSync(file, ''); }
    const raw = fs.readFileSync(file); if (raw.length) { const [m, land] = JSON.parse(raw[0] === 31 ? zlib.gunzipSync(raw) : raw); v = m.map((z, i) => !land[i] && z < 95 ? -1.2 : Math.max(.67, z * .1)); }
    tiles.set(id, v);
  }
  return tiles.get(id)?.[x - E * 64 + 65 * (y - N * 64)] ?? NaN;
}
const groundAt = (E, N) => { const x = E / 20, y = N / 20, a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; return u + v <= 1 ? node(a, b) * (1 - u - v) + node(a + 1, b) * u + node(a, b + 1) * v : node(a + 1, b + 1) * (u + v - 1) + node(a, b + 1) * (1 - u) + node(a + 1, b) * (1 - v); };
// 橫距與高度誤差 EPS 內的折線化簡
function thin(p) {
  if (p.length < 3) return p; const [a, b, g] = p[0], [c, d, h] = p.at(-1); let worst = 0, at = 0;
  for (let i = 1; i < p.length - 1; i++) { const w = (p[i][0] - a) / (c - a), e = Math.max(Math.abs(p[i][1] - b - (d - b) * w), 1.5 * Math.abs(p[i][2] - g - (h - g) * w)); if (e > worst) { worst = e; at = i; } }
  return worst <= EPS ? [p[0], p.at(-1)] : [...thin(p.slice(0, at + 1)).slice(0, -1), ...thin(p.slice(at))];
}
const valueAt = (p, s) => { if (s < p[0][0] || s > p.at(-1)[0]) return null; let i = 1; while (p[i][0] < s) i++; const [a, b] = p[i - 1], [c, d] = p[i]; return b + (d - b) * (s - a) / (c - a); };
for (const id of ids) {
  const T0 = Date.now(), last = data(id).legs.length - 1, {url, plan} = await journey([{dirId: id, first: 0, last}], trio(id)[0].v), page = open(url, plan, {lineEnds: true}), result = {}, dropped = [], hugs = [];
  for (let i = 0; i <= last; i++) {
    const t = page.trip(i), {list, draw} = await page.build(t, {rails: true}), L = t.length, F = [], cells = new Set(), fg = new Map(), cuts = new Map();
    for (let s = -AHEAD - 40; s <= L + AHEAD + 40; s += 2) { let P; try { P = t.position(s); } catch { continue; } if (P && Number.isFinite(P[0])) { const c = Math.floor(P[0] / 50) + ',' + Math.floor(P[1] / 50); if (!fg.has(c)) fg.set(c, []); fg.get(c).push(F.length); F.push([s, P[0], P[1]]); if (!(F.length % 20)) for (const x of [-200, 0, 200]) for (const y of [-200, 0, 200]) cells.add(key(P[0] + x, P[1] + y)); } }
    for (let c = -AHEAD + 200; c - 200 <= L + AHEAD; c += 400) {
      draw(c); const rails = []; for (const o of list) if (o.name === 'section') o.traverseVisible(m => { if (m.isMesh && m.name === 'rail') rails.push(m); });
      const got = slice(rails, t, c, 420, 2, -15, 15).cuts;
      for (let x = -200; x <= 200; x += 2) { const b = got[(REACH + x) / 2]; if (b.length > (cuts.get(c + x)?.length || 0)) cuts.set(c + x, b); }
    }
    // 每個斷面已有的股心
    const mids = new Map(); for (const [k, b] of cuts) { const c = b.map(([l, h]) => (l + h) / 2).sort((x, y) => x - y), m = []; for (let x = 0; x < c.length; x++) for (let y = x + 1; y < c.length && c[y] - c[x] < 1.25; y++) if (Math.abs(c[y] - c[x] - 1.135) < .09) m.push((c[x] + c[y]) / 2); mids.set(k, m); }
    // 手工補過的同一股：比對時照編號認，不靠位置
    const done = new Map(); for (const q of t.surfaceRails || []) if (q.way) { if (!done.has(+q.way)) done.set(+q.way, []); done.get(+q.way).push(q); }
    const already = (way, s) => { for (const q of done.get(way) || []) if (s > q[0][0] - 1 && s < q.at(-1)[0] + 1) return valueAt(q, Math.max(q[0][0], Math.min(q.at(-1)[0], s))) - (t.stationOffset?.(s) ?? 0); return null; };
    const near = (E, N) => { const x = Math.floor(E / 50), y = Math.floor(N / 50); let bd = 220 ** 2, bi = -1; for (let r = 0; r <= 4; r++) { for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r) continue; for (const j of fg.get((x + u) + ',' + (y + v)) || []) { const d = (F[j][1] - E) ** 2 + (F[j][2] - N) ** 2; if (d < bd) { bd = d; bi = j; } } } if (bi >= 0 && bd < (r * 50) ** 2) break; } return bi; };
    const by = new Map(), claims = new Map(), lost = new Map(), drift = new Map(), push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    for (const c of cells) for (const q of grid.get(c) || []) {
      const j = near(q[0], q[1]); if (j < 1 || j >= F.length - 1) continue;
      const a = F[j - 1], b = F[j + 1], l = Math.hypot(b[1] - a[1], b[2] - a[2]), ux = (b[1] - a[1]) / l, uy = (b[2] - a[2]) / l, dx = q[0] - F[j][1], dy = q[1] - F[j][2], s = F[j][0] + dx * ux + dy * uy, d = dx * uy - dy * ux, k = 2 * Math.round(s / 2);
      if (Math.abs(d) > WIDE || s < -AHEAD || s > L + AHEAD || !cuts.get(k)?.length || t.kind(k) === 2) continue;
      const bands = cuts.get(k), off = Math.max(...[-.57, .57].map(r => Math.min(99, ...bands.map(([l, h]) => Math.max(0, l - d - r, d + r - h))))), same = already(ways[q[2]].id, s), mid = same ?? mids.get(k).reduce((b, m) => Math.abs(m - d) < Math.abs(b - d) ? m : b, 1e9), gap = same != null ? 0 : Math.min(off, Math.abs(mid - d)), rec = {n: q[3], s, d, gap, end: q[3] === 0 || q[4]};
      if (gap < 2) { push(claims, k, d); if (Math.abs(mid - d) < 9) push(drift, 20 * Math.round(k / 20), [d, mid - d, same != null]); } else push(lost, k, rec);
      push(by, q[2], rec);
    }
    // 畫了但位置差幾公尺、沒有別股認領的，算同一股
    for (const [k, recs] of lost) {
      // 已畫的股一對一配給最近的圖資，剩下沒人認領的才是「畫了但位置差」
      const free = mids.get(k).filter((m, x, all) => all.findIndex(o => Math.abs(o - m) < .5) === x), pairs = [], used = [], own = [...new Set((claims.get(k) || []).map(d => Math.round(d * 2) / 2))].flatMap(d => free.map(m => [Math.abs(m - d), d, m])).filter(v => v[0] < 2.2).sort((x, y) => x[0] - y[0]), taken = new Set();
      for (const [, d, m] of own) if (!taken.has(d) && free.includes(m)) { taken.add(d); free.splice(free.indexOf(m), 1); }
      for (const r of recs) for (const m of free) if (Math.abs(r.d - m) < 9) pairs.push([Math.abs(r.d - m), r, m]);
      pairs.sort((x, y) => x[0] - y[0]); for (const [, r, m] of pairs) if (!r.moved && !used.includes(m)) { r.moved = true; used.push(m); push(drift, 20 * Math.round(k / 20), [r.d, m - r.d, false]); }
    }
    const shiftAt = (s, d) => {
      const near = []; for (let k = 20 * Math.round(s / 20) - 40; k <= s + 50; k += 20) for (const [x, v, same] of drift.get(k) || []) near.push([v, Math.exp(-Math.abs(x - d) / 12) * (same ? 4 : 1)]);
      if (!near.length) return 0; near.sort((a, b) => a[0] - b[0]); let half = near.reduce((n, v) => n + v[1], 0) / 2; for (const [v, w] of near) if ((half -= w) <= 0) return v; return 0;
    };
    const made = [];
    for (const [w, pts] of by) {
      if (!ways[w].fill) continue; pts.sort((x, y) => x.n - y.n);
      let run = []; const shut = (before, after) => {
        const r = run; run = []; if (r.length < 8) return;
        // 整段都貼著既有的股，是道岔位置差，補了會疊在一起
        if (Math.max(...r.map(q => q.gap)) < 3) return;
        // 站心前後一百多公尺的股數先前逐站核過，這裡還對不上的是位置差，硬補會壓到月台
        const inside = r.filter(q => Math.abs(q.d) < 25 && Math.min(Math.abs(q.s), Math.abs(q.s - L)) < 110);
        if (inside.length > 8) { dropped.push([id + '/' + i, t.a.name, t.b.name, ways[w].id, Math.round(r[0].s), Math.round(r.at(-1).s), Math.round(L), +r[0].d.toFixed(1), +r.at(-1).d.toFixed(1)]); return; }
        // 里程要單調；轉過頭的庫線從折返處切開
        const up = r.at(-1).s > r[0].s, line = up ? r : [...r].reverse(), [B, A] = up ? [before, after] : [after, before], p = [];
        for (const q of line) if (!p.length || q.s > p.at(-1)[0] + .2) p.push([q.s, q.d]);
        if (p.length < 6 || p.at(-1)[0] - p[0][0] < 16) return;
        made.push({way: ways[w].id, p, open: [line[0].end && !B, line.at(-1).end && !A]});
      };
      for (let x = 0; x < pts.length; x++) if (pts[x].gap >= NEAR && !pts[x].moved) for (let y = x + 2; y < pts.length && y <= x + 6; y++) if (pts[y].n - pts[x].n === y - x && pts[y].gap >= NEAR && !pts[y].moved) { for (let z = x + 1; z < y; z++) { pts[z].moved = false; pts[z].gap = Math.max(NEAR, pts[z].gap); } break; }
      // 長段漏畫的盡頭常有橫渡線，會被誤認成同一股：緊接 100 m 以上漏畫的那 44 m 照樣算缺，一路補到接點
      const lack = q => q && q.gap >= NEAR && !q.moved, count = (x, dir) => { let n = 0; while (lack(pts[x]) && (!n || Math.abs(pts[x].n - pts[x - dir].n) === 1)) { n++; x += dir; } return n; };
      for (let x = 1; x < pts.length; x++) if (pts[x].moved && !pts[x - 1].moved && pts[x].n - pts[x - 1].n === 1) { let y = x; while (y < pts.length && pts[y].moved && pts[y].n - pts[x].n === y - x) y++; if (y < pts.length && y - x <= 22 && pts[y].n - pts[x].n === y - x && Math.max(count(x - 1, -1), count(y, 1)) >= 50) for (let z = x; z < y; z++) pts[z].moved = false; }
      let prev = null; for (const q of pts) { const ok = q.gap >= NEAR && !q.moved, next = prev && q.n - prev.n === 1; if (!next) shut(null, null); if (ok) { if (!run.length) run.from = next ? prev : null; run.push(q); } else if (run.length) shut(run.from, q); prev = q; } shut(run.from, null);
    }
    // 兩端落在 2 m 斷面，接到既有股心或同批另一股；都沒有就是車擋
    const lines = [];
    for (const m of made) {
      const a = 2 * Math.ceil((m.p[0][0] - .5) / 2), b = 2 * Math.floor((m.p.at(-1)[0] + .5) / 2); if (b - a < 14) continue;
      const q = []; for (let s = a; s <= b; s += 2) q.push([s, valueAt(m.p, Math.max(m.p[0][0], Math.min(m.p.at(-1)[0], s)))]);
      const raw = q.map(([s, d]) => shiftAt(s, d)); m.q = q.map(([s, d], x) => { const w = raw.slice(Math.max(0, x - 15), x + 16); return [s, d + w.reduce((n, v) => n + v, 0) / w.length]; });
    }
    const live = made.filter(m => m.q);
    for (const m of live) { let stop = 0;
      for (const e of [0, 1]) {
        const tip = m.q.at(-e), dir = e ? 1 : -1; let best = null;
        for (const step of [0, 1, 2, 3, 4]) { const s = tip[0] + dir * 2 * step, slope = (tip[1] - m.q.at(e ? -4 : 3)[1]) / 6, d = tip[1] + slope * 2 * step;
          for (const c of [...(mids.get(s) || []), ...live.filter(o => o !== m && o.q[0][0] <= s && o.q.at(-1)[0] >= s).map(o => valueAt(o.q, s))]) { const g = Math.abs(c - d); if (g < JOIN && (!best || g + step * .4 < best.g)) best = {g: g + step * .4, s, d: c}; } }
        if (best) { m[e ? 'z' : 'a'] = [best.s, best.d]; } else if (m.open[e]) stop |= e ? 2 : 1;
      }
      m.stop = stop;
    }
    for (const m of live) {
      const ease = (end, dir) => { if (!end) return; const near = m.q.at(dir > 0 ? 0 : -1), gap = end[1] - near[1]; m.q = m.q.map(([s, d]) => [s, d + (Math.abs(end[0] - near[0]) > 4 ? 0 : gap * Math.max(0, 1 - Math.abs(s - near[0]) / 40))]); };
      ease(m.a, 1); ease(m.z, -1);
      let q = m.q; if (m.a) q = [m.a, ...q.filter(v => v[0] > m.a[0] + 1)]; if (m.z) q = [...q.filter(v => v[0] < m.z[0] - 1), m.z];
      if (q.length < 6) continue;
      // 兩端跟既有股幾乎重合的一段只留最後一格，道岔才不會疊出四條軌
      const lap = ([s, d]) => mids.get(s)?.find(c => Math.abs(c - d) < .7);
      while (q.length > 6 && lap(q[0]) != null && lap(q[4]) != null) { q = q.slice(1); q[0] = [q[0][0], lap(q[0])]; }
      while (q.length > 6 && lap(q.at(-1)) != null && lap(q.at(-5)) != null) { q = q.slice(0, -1); q[q.length - 1] = [q.at(-1)[0], lap(q.at(-1))]; }
      let hug = 0; for (const [s, d] of q) if (s > q[0][0] + 30 && s < q.at(-1)[0] - 30 && mids.get(s)?.some(c => Math.abs(c - d) < 1.6)) hug += 2;
      const len = q.at(-1)[0] - q[0][0], laps = q.filter(v => lap(v) != null).length * 2, yilan = [[t.a, q[0][0]], [t.b, L - q.at(-1)[0]]].some(([z, x]) => z.code === '7190' && x < 400), mid = (q[0][0] + q.at(-1)[0]) / 2, throat = yilan && (mid < -240 || mid > L + 240);
      if (q.length < 6 || hug > 24 || laps > Math.max(12, len * .3) || yilan && !throat && len < 80) { hugs.push([id + '/' + i, t.a.name, t.b.name, m.way, q[0][0], q.at(-1)[0], hug, laps]); continue; }
      // 四十公尺以下、兩端都沒有車擋的多半是道岔位置差，不當成漏畫。宜蘭南端站內手工畫過，只補站外 240 m 以後的喉部短接線
      if (!throat && len < (m.stop ? 24 : 40)) continue;
      m.out = q;
    }
    // 高度。rise 是既有的股與本線的高度差
    const rises = new Map(), riseAt = s => { if (!rises.has(s)) { const h = t.style.crossSection(s), r = [[0, 0]]; for (const n of t.style.neighbors(s, h)) if (n.type?.gauge === 1067 && Number.isFinite(n.y)) r.push([n.delta, n.y - h.y]); for (const n of t.yardRails1221?.(s, h) || []) r.push([n.delta, n.rise || 0]); rises.set(s, {y: h.y, r}); } return rises.get(s); };
    const ready = live.filter(m => m.out);
    for (const m of ready) {
      const n = m.out.length, line = []; for (let k = 1; k < n; k++) for (let s = m.out[k - 1][0]; s < m.out[k][0]; s += 2) line.push([s, valueAt(m.out, s)]); line.push(m.out.at(-1)); m.line = line;
      const ground = line.map(([s, d]) => { const P = t.position(s), A = t.position(s - 1), B = t.position(s + 1), l = Math.hypot(B[0] - A[0], B[1] - A[1]), ux = (B[0] - A[0]) / l, uy = (B[1] - A[1]) / l, y = riseAt(s).y; return Math.max(...[-1.8, 0, 1.8].map(w => groundAt(P[0] + uy * (d + w), P[1] - ux * (d + w)))) - y; });
      m.h = line.map(([s, d], k) => {
        const near = riseAt(s).r.map(([x, h]) => [Math.abs(x - d), h]).sort((a, b) => a[0] - b[0])[0], hold = Math.max(0, Math.min(1, (16 - near[0]) / 10)), w = ground.slice(Math.max(0, k - 5), k + 6).filter(Number.isFinite), g = w.length && t.kind(s) === 0 ? Math.max(...w) + .5 : -99, base = near[1] * hold + (1 - hold) * (g > -99 ? Math.max(-2.5, Math.min(0, g)) : 0);
        // 本線旁兩股距離內不抬；山坡（高出三公尺以上）不跟；離既有股遠的場線跟著地面降下去，才不會露出大片邊坡
        return near[0] < 2.6 ? near[1] : g > base && g < base + 3 ? base + (g - base) * Math.min(1, (near[0] - 2.6) / 3) : base;
      });
    }
    for (let round = 0; round < 4; round++) {
      const at = new Map(); for (const m of ready) m.line.forEach(([s, d], k) => { if (!at.has(s)) at.set(s, []); at.get(s).push([m, k, d]); });
      for (const list of at.values()) { list.sort((a, b) => a[2] - b[2]); for (const seq of [list, [...list].reverse()]) for (let x = 1; x < seq.length; x++) { const [a, i] = seq[x - 1], [b, k] = seq[x], gap = Math.abs(seq[x][2] - seq[x - 1][2]); if (gap < 9) b.h[k] = Math.max(b.h[k], a.h[i] - (gap < 2.6 ? 0 : .04 * (gap - 2.6))); } }
      // 坡度 2.5% 以內，貼著既有股的格子固定
      for (const m of ready) { const pin = m.line.map(([s, d]) => riseAt(s).r.map(([x, h]) => [Math.abs(x - d), h]).sort((a, b) => a[0] - b[0])[0]).map(([g, h]) => g < 2.6 ? h : null), h = m.h.map((v, k) => pin[k] ?? v);
        for (let k = 1; k < h.length; k++) if (pin[k] == null) h[k] = Math.max(h[k], h[k - 1] - .05); for (let k = h.length - 2; k >= 0; k--) if (pin[k] == null) h[k] = Math.max(h[k], h[k + 1] - .05);
        for (let k = 1; k < h.length; k++) if (pin[k] == null) h[k] = Math.min(h[k], h[k - 1] + .05); for (let k = h.length - 2; k >= 0; k--) if (pin[k] == null) h[k] = Math.min(h[k], h[k + 1] + .05);
        m.h = h; }
    }
    for (const m of ready) lines.push([m.way, m.stop, thin(m.line.map(([s, d], k) => [s, d, m.h[k]])).map(([s, d, h]) => [s, +(d + (t.stationOffset?.(s) ?? 0)).toFixed(2), ...(Math.abs(h) < .02 ? [] : [+h.toFixed(2)])])]);
    if (lines.length) result[id + '/' + i] = lines;
  }
  fs.writeFileSync(`${outDir}/${id}.json`, JSON.stringify(result)); fs.writeFileSync(`${outDir}/${id}.drop`, JSON.stringify({dropped, hugs}));
  const all = Object.values(result).flat(); console.log(id, all.length, '股', Math.round(all.reduce((n, v) => n + v[2].at(-1)[0] - v[2][0][0], 0)), 'm', JSON.stringify(result).length, 'B', ((Date.now() - T0) / 1000).toFixed(0) + 's');
}
