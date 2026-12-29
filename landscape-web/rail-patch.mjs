// 地景圖磚的鐵軌（rails.json）是用較早的路網烘的，之後補畫、改線的股道由 rail-patch.json 換上，列車才會開在鐵軌上。
// 產生：scripts/build_landscape_rail_patch.mjs；檢查：scripts/verify_landscape_rail_patch.mjs。
let patch;
export async function patchRails(id, loading) {
  patch ??= fetch(new URL('./rail-patch.json', import.meta.url)).then(r => r.ok ? r.json() : null).catch(() => null);
  const [all, rails] = await Promise.all([patch, loading]);
  return applyRailPatch(all?.tiles[id], rails);
}

// 這一格台鐵股道的平面位置。修正檔是跟這一份比出來的；圖磚換過線形就對不上，改用圖磚自己的。
export function railsKey(rails) {
  let sum = 0;
  for (const t of rails.tracks) if (t.system === 'tra_sched') for (let i = 0; i < t.p.length; i += 4) sum += t.p[i] + t.p[i + 1];
  return +sum.toFixed(1);
}

export function applyRailPatch(p, rails) {
  if (!p || p.key !== railsKey(rails)) return rails;
  const drop = new Set(p.drop), moved = new Set((p.piers || []).map(q => String(q.way))), before = rails.tracks, has = new Set(before.map(t => t.system + '|' + t.way));
  rails.tracks = rails.tracks.filter(t => t.system !== 'tra_sched' || !drop.has(String(t.way))).concat(p.add.filter(t => !t.system || !has.has(t.system + '|' + t.way)).map(({ s, p: at, ...t }) => { // 帶 system 的是捷運新補的股道，圖磚重烘後自己有了就不加
    const full = []; // [x, y, 軌頂, 里程]
    for (let i = 0; i < at.length; i += 3) { // 直線上省掉的點補回來，每 10 公尺一點，跟圖磚一樣
      const from = at.slice(i - 3, i), L = i ? Math.hypot(at[i] - from[0], at[i + 1] - from[1]) : 0, n = Math.max(1, Math.ceil(L / 10 - .01));
      for (let k = i ? 1 : n; k < n; k++) full.push(...from.map((v, j) => +(v + (at[i + j] - v) * k / n).toFixed(2)), s + L * k / n);
      full.push(at[i], at[i + 1], at[i + 2], s += L);
    }
    return { system: 'tra_sched', gauge: 1067, elevated: false, ...t, p: full };
  }));
  rails.platformShift = platformShift(before, rails.tracks, p.near);
  if (p.plat) rails.platformShift = Object.assign(rails.platformShift || (() => null), { plat: p.plat });
  if (moved.size) rails.piers = rails.piers.filter(q => !moved.has(String(q.way))).concat(p.piers);
  for (const [x, y, row] of p.lx || []) {
    const i = rails.levelCrossings.findIndex(c => Math.abs(c[0] - x) < .1 && Math.abs(c[1] - y) < .1);
    if (i >= 0) rails.levelCrossings[i] = row;
  }
  return rails;
}

// 車站模型的月台是貼著圖磚原本的股道做的，股道搬了月台也要搬：月台兩側各照自己旁邊那一股的位移走，中間（雨棚、柱子）漸變，邊緣到軌道的距離不變。
// 原本的股道與月台之間補了一股新的，月台就讓到新的那一股外面。
const EDGE = 2.2;     // 離股道中心這麼近的算月台邊緣，完全跟著那一股
const KEEP = 1.77;    // 月台邊緣離股道中心，跟圖磚的車站模型一樣
const BETWEEN = 6;    // 新股道離原本那一股不到這麼遠，中間放不下月台，一定是在月台的這一側
function foot(x, y, segs) {
  let best = { d: Infinity };
  for (const [ax, ay, dx, dy, L, way] of segs) {
    const f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)), px = ax + f * dx, py = ay + f * dy, d = Math.hypot(px - x, py - y);
    if (d < best.d) best = { d, x: px, y: py, dx, dy, way };
  }
  return best;
}
export function platformShift(before, after, near) {
  const out = list => (list || []).map(([way, ...p]) => ({ system: way && 'tra_sched', way, p: p.flatMap((v, i) => i % 2 ? [v, 0, 0] : [v]) }));
  const old = before.filter(t => t.kind !== 2).concat(out(near?.old)), had = new Set(old.map(t => String(t.way))), fresh = after.filter(t => t.system === 'tra_sched' && !before.includes(t)).concat(out(near?.now));
  if (!fresh.length) return null;
  return ([x0, y0, x1, y1]) => { // 這一站的範圍；只留附近的線段
    const cut = list => list.flatMap(t => {
      const out = [], way = t.system === 'tra_sched' ? String(t.way) : '', p = t.p, n = p.length, add = (ax, ay, dx, dy) => { if (Math.max(ax, ax + dx) > x0 && Math.min(ax, ax + dx) < x1 && Math.max(ay, ay + dy) > y0 && Math.min(ay, ay + dy) < y1) out.push([ax, ay, dx, dy, dx * dx + dy * dy || 1, way]); };
      for (let i = 4; i < n; i += 4) add(p[i - 4], p[i - 3], p[i] - p[i - 4], p[i + 1] - p[i - 3]);
      if (!near) for (const [a, b] of [[0, 4], [n - 4, n - 8]]) if ([p[a], p[a + 1]].some(v => v < .5 || v > 1279.5)) { // 股道在格邊被切斷，月台會伸到隔壁格：順著延長
        const dx = p[a] - p[b], dy = p[a + 1] - p[b + 1], k = 60 / (Math.hypot(dx, dy) || 1); add(p[a], p[a + 1], dx * k, dy * k);
      }
      return out;
    });
    const was = Map.groupBy(cut(old), s => s[5]), now = Map.groupBy(cut(fresh), s => s[5]), added = [...now].filter(([w]) => !had.has(w)).map(([, s]) => s);
    if (!now.size) return null;
    const mid = [x0 + 45, y0 + 45, x1 - 45, y1 - 45], hugs = new Map(), hug = (f, s) => { // 新股道是不是整段貼著這一股：看月台那一段（外擴 15 公尺，才取得到月台外側的股道）的中位數，兩股在月台端點才收攏的不算
      const key = f.way + '|' + added.indexOf(s); if (hugs.has(key)) return hugs.get(key);
      const d = []; for (const [ax, ay, dx, dy] of now.get(f.way) || was.get(f.way)) for (const k of [.25, .75]) { const x = ax + dx * k, y = ay + dy * k; if (x > mid[0] && y > mid[1] && x < mid[2] && y < mid[3]) d.push(foot(x, y, s).d); }
      const is = d.length > 0 && d.sort((a, b) => a - b)[d.length >> 1] < BETWEEN; hugs.set(key, is); return is;
    };
    const move = (f, x, y) => { // 這一股從 f 搬到哪裡
      let to = now.has(f.way) ? foot(f.x, f.y, now.get(f.way)) : f; if (to.d > 15) to = f;
      for (const s of added) { const a = foot(to.x, to.y, s), ex = a.x - to.x, ey = a.y - to.y; if (a.d > .3 && a.d < 2 * BETWEEN && hug(f, s) && ex * (x - f.x) + ey * (y - f.y) > 0 && Math.abs(ex * f.dx + ey * f.dy) < .3 * a.d * Math.hypot(f.dx, f.dy)) to = a; }
      let dx = to.x - f.x, dy = to.y - f.y;
      for (const s of added) { // 月台另一側的新股道往這邊收：月台這一側縮到它外面
        const a = foot(to.x, to.y, s), nx = (to.x - a.x) / a.d, ny = (to.y - a.y) / a.d; if (!(a.d > .3 && a.d < 2 * BETWEEN) || nx * (x - f.x) + ny * (y - f.y) > 0 || hug(f, s)) continue;
        const short = Math.min(KEEP, a.d / 2) - ((x + dx - a.x) * nx + (y + dy - a.y) * ny); if (short > 0) { dx += nx * short; dy += ny * short; }
      }
      return [dx, dy];
    };
    return (x, y) => {
      const near = [...was.values()].map(s => foot(x, y, s)).filter(f => f.d < 60).sort((a, b) => a.d - b.d), a = near[0]; if (!a) return null;
      const u = move(a, x, y), b = near.find(f => (f.x - x) * (a.x - x) + (f.y - y) * (a.y - y) < 0 && f.d < 14); if (!b) return [...u, a.d];
      const v = move(b, x, y), k = Math.max(0, Math.min(1, (a.d - EDGE) / Math.max(.1, a.d + b.d - 2 * EDGE)));
      return [u[0] + (v[0] - u[0]) * k, u[1] + (v[1] - u[1]) * k, a.d];
    };
  };
}
// 壓到改線股道的站房：整棟照最靠近軌道那一點的位移搬，不變形
const WHOLE = { 'tra-xinying': /^rear/, 'tra-nanping': /^main/, 'tra-wanrong': /^main/, 'tra-luye': /^main/, 'tra-xinshi': /^main-over/, 'tra-dacun': /^main/ };
// 天橋的這一端接站房電梯或街道、或底下沒有橋腳（新埔、龜山）：這個點（格內座標）幾公尺內留在原地，只把橋面拉長或縮短；內壢的橋又長又斜、橋腳沒壓到軌道，整座留在原地
const STAY = { 'tra-xinying': [284.8, 472.3, 8], 'tra-sicheng': [735.3, 638, 5], 'tra-xinpu': [280.2, 5.9, 3], 'tra-tongxiao': [1071.7, 1009.8, 4],
  'tra-yuanli': [876.3, 784.6, 5], 'tra-neili': [850, 512, 60], 'tra-guishan': [1082.6, 969.6, 1.7] };
// 月台與跨在月台上的天橋（platform-*、bridge-*）照股道搬，WHOLE 的站房整棟搬；別的部件也用到的頂點不動
// 捷運站的月台、雨棚照修正檔給的橫斷面換位置。part＝部件，或「部件/名稱」；一列＝原本幾個點接著新的幾個點，中間照比例，最外側以外平移
function setCross(part, rows, parts, pos, index) {
  const seen = new Set(), m = rows[0].length / 4;
  for (const g of parts) if (g.component === part || g.component + '/' + g.name === part) for (let i = g.start; i < g.start + g.count; i++) seen.add(index[i]);
  for (const v of seen) {
    const x = pos[v * 3], y = pos[v * 3 + 1], mid = r => [(r[0] + r[m * 2 - 2]) / 2, (r[1] + r[m * 2 - 1]) / 2]; let best = Infinity, r = null;
    for (let i = 1; i < rows.length; i++) {
      const p = rows[i - 1], q = rows[i], [ax, ay] = mid(p), [bx, by] = mid(q), dx = bx - ax, dy = by - ay, f = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + f * dx - x, ay + f * dy - y);
      if (d < best) { best = d; r = p.map((n, j) => n + (q[j] - n) * f); }
    }
    let k = 0, t = 0;
    for (; k < m - 1; k++) { const dx = r[k * 2 + 2] - r[k * 2], dy = r[k * 2 + 3] - r[k * 2 + 1]; t = ((x - r[k * 2]) * dx + (y - r[k * 2 + 1]) * dy) / (dx * dx + dy * dy || 1); if (t <= 1 || k === m - 2) break; }
    t = Math.max(0, Math.min(1, t));
    for (const i of [0, 1]) pos[v * 3 + i] += [0, m].map(o => r[(k + o) * 2 + i] + (r[(k + o) * 2 + 2 + i] - r[(k + o) * 2 + i]) * t).reduce((a, b) => b - a);
  }
}
export function movePlatforms(site, parts, pos, index) {
  for (const [part, rows] of site.platformShift?.plat?.[site.id] || []) setCross(part, rows, parts, pos, index);
  if (!site.platformShift || !/^tra-/.test(site.id)) return;
  const mine = new Set(), whole = new Set(), others = new Set(), box = [Infinity, Infinity, -Infinity, -Infinity], [sx, sy, sr] = STAY[site.id] || [0, 0, 0];
  for (const g of parts) for (let i = g.start; i < g.start + g.count; i++) {
    const v = index[i], c = g.component, stay = sr && /^bridge/.test(c) && Math.hypot(pos[v * 3] - sx, pos[v * 3 + 1] - sy) < sr;
    (stay ? others : /^(platform|bridge)/.test(c) ? mine : WHOLE[site.id]?.test(c) ? whole : others).add(v);
  }
  for (const v of mine) { box[0] = Math.min(box[0], pos[v * 3] - 60); box[1] = Math.min(box[1], pos[v * 3 + 1] - 60); box[2] = Math.max(box[2], pos[v * 3] + 60); box[3] = Math.max(box[3], pos[v * 3 + 1] + 60); }
  const shift = mine.size ? site.platformShift(box) : null; if (!shift) return;
  const seen = new Map(), at = v => { // 上下疊著的頂點只算一次
    const x = pos[v * 3], y = pos[v * 3 + 1], key = Math.round(x * 10) * 1e6 + Math.round(y * 10); let d = seen.get(key); if (d === undefined) seen.set(key, d = shift(x, y)); return d;
  }, move = (v, d) => { pos[v * 3] += d[0]; pos[v * 3 + 1] += d[1]; };
  let one = null; for (const v of whole) { const d = at(v); if (d && !(one?.[2] <= d[2])) one = d; }
  const to = [...mine].filter(v => !others.has(v) && !whole.has(v)).map(v => [v, at(v)]);
  for (const [v, d] of to) if (d) move(v, d);
  if (one) for (const v of whole) if (!others.has(v)) move(v, one);
}
