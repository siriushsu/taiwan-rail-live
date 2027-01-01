import {mainTracks} from './main-tracks.mjs';
// 線路檔跟多數班次走的不是同一股的路段，本車改走 main-tracks.mjs 的那條中心線。
// 場線、側線、平交道等資料都記「離線路檔那條線幾公尺」，所以原來的線也留著：n.stationOffset 是改了多少，n.restation 把分開很遠的地方重新投影。
// joint 是 joint.mjs 的曲線函式。
const SOFT = 40, GAP = 3.8, ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// 這班車要不要換過去：calls 那幾站都不停，或從 start 開出的，照線路檔走。legs 沒寫停不停的當作停
export function mainRoutes(legs, i) {
  const {line} = legs[i], own = legs.filter(l => l.line === line);
  return mainTracks[line]?.map(({calls, start}) => {
    if (legs[0].line === line && legs[0].leg === start && legs[0].a) return false;
    const at = calls && own.flatMap(l => [[l.leg, l.a], [l.leg + 1, l.b]]).filter(([k]) => calls.includes(k));
    return !at?.length || at.some(([, x]) => x?.stop !== false);
  });
}
export function mainLine(n, joint, routes) {
  const all = mainTracks[n.id], start = n.a.s, list = all?.flatMap((v, k) => routes?.[k] === false ? [] : [{...joint(all, k), o: v.o, beside: v.beside, docks: v.docks, a: v.from - start, b: v.to - start, apart: v.apart.map(r => r.map(x => x + v.from - start))}]).filter(c => c.a < n.length + 2500 && c.b > -2500);
  if (!list?.length) return;
  n.docks = Object.assign({}, ...list.map(c => c.docks));
  const base = n.position, points = n.points, on = r => list.find(c => r > c.a && r < c.b);
  const put = p => {
    const c = on(p[3]); if (!c) return p;
    const q = c.at(p[3] - c.a), w = ease(Math.min(p[3] - c.a, c.b - p[3]) / SOFT); return [0, 1, 2].map(k => p[k] + (q[k] - p[k]) * w).concat(p.slice(3));
  };
  n.position = r => put(base(r));
  n.points = (a, b) => [...points(a, b).filter(p => p[3] <= a || p[3] >= b || !on(p[3])), ...list.flatMap(c => c.points.map(p => p[3] + c.a)).filter(r => r > a && r < b && on(r)).map(base)].map(put).sort((p, q) => p[3] - q[3]);
  // 原來那條線在 r 的右手方向；改了多少是沿這個方向量的
  const right = (at, r) => { const a = at(r - 1), b = at(r + 1), x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [y / l, -x / l]; };
  n.stationOffset = r => { if (!on(r)) return 0; const p = base(r), q = put(p), [x, y] = right(base, r); return (q[0] - p[0]) * x + (q[1] - p[1]) * y; };
  const apart = list.flatMap(c => c.apart), far = r => apart.some(([a, b]) => r > a && r < b);
  if (apart.length) n.restation = line => {
    if (!line.some((p, i) => far(p[0]) || i && apart.some(([a, b]) => line[i - 1][0] < a && p[0] > b))) return line;
    const out = []; let near = null;
    const add = ([s, d, h = 0, ...more]) => {
      if (!far(s)) { near = s; out.push([s, d, h, ...more]); return; }
      const p = base(s), [x, y] = right(base, s), E = p[0] + d * x, N = p[1] + d * y; let r = near ?? s;
      for (let k = 0; k < 8; k++) { const q = n.position(r), [u, v] = right(n.position, r), dr = (E - q[0]) * -v + (N - q[1]) * u; r += dr; if (Math.abs(dr) < .01) break; }
      const q = n.position(r), [u, v] = right(n.position, r), e = (E - q[0]) * u + (N - q[1]) * v; near = r;
      if (Math.abs(e) < 70) out.push([r, e + n.stationOffset(r), h + p[2] - q[2], ...more]);
    };
    line.forEach((p, i) => {
      const o = line[i - 1]; if (o && p[0] - o[0] > 6) { const m = Math.ceil((p[0] - o[0]) / 6); for (let k = 1; k < m; k++) { const s = o[0] + (p[0] - o[0]) * k / m; if (far(s)) add([0, 1, 2].map(j => (o[j] ?? 0) + ((p[j] ?? 0) - (o[j] ?? 0)) * k / m)); } }
      add(p);
    });
    const sorted = out.sort((p, q) => p[0] - q[0]).filter((p, i, v) => !i || p[0] - v[i - 1][0] > .05);
    return sorted.length > 1 ? Object.assign(sorted, Object.fromEntries(Object.entries(line).filter(([k]) => isNaN(k)))) : null;
  };
  const old = Object.getOwnPropertyDescriptor(n, 'physical'); let physical;
  Object.defineProperty(n, 'physical', {configurable: true, enumerable: true, get: () => physical, set(t) {
    old?.set?.(t); const types = t.types.slice(), parallel = t.parallel.slice(), runs = [], type = r => t.runs.findLast(v => v[0] <= r + start)?.[2] ?? 0;
    for (const c of list) {
      // 原來的線變成鄰股；離得太近的往外讓，兩列車會車才不會擦到
      const path = []; for (let r = c.a; ; r = Math.min(c.b, r + 4)) { const p = base(r), d = -n.stationOffset(r), w = ease((Math.min(r - c.a, c.b - r) - 150) / 100), more = Math.abs(d) < GAP ? Math.sign(d) * (GAP - Math.abs(d)) * w : 0, [x, y] = right(base, r); path.push([p[0] + x * more, p[1] + y * more, p[2], r + start, type(r)]); if (r >= c.b) break; }
      parallel.push(path);
      for (const {type: kinds, path: p} of c.beside) {
        const id = kinds.map(([, way, kind, layer]) => types.push({...t.types[type(c.a)], way, kind, layer, service: null, usage: 'main'}) - 1), line = [];
        for (let i = 0; i < p.length; i += 4) { const s = p[i] / 10; line.push([c.o[0] + p[i + 1] / 100, c.o[1] + p[i + 2] / 100, p[i + 3] / 100, s + c.a + start, id[kinds.findLastIndex(k => k[0] <= s + .01)]]); }
        parallel.push(line);
      }
    }
    for (const r of t.runs) { let from = r[0]; for (const c of list) { const a = c.a + start, b = c.b + start; if (b <= from || a >= r[1]) continue; if (a > from) runs.push([from, a, ...r.slice(2)]); from = Math.max(from, b); } if (from < r[1]) runs.push([from, ...r.slice(1)]); }
    for (const c of list) for (const [a, b, k] of c.kind) runs.push([a + c.a + start, b + c.a + start, types.push({...t.types[type((a + b) / 2 + c.a)], ...k}) - 1, 0]);
    physical = Object.assign(t, {types, parallel, runs: runs.sort((p, q) => p[0] - q[0])});
  }});
}
