// 糖鐵股道的唯一來源：OSM 快照＋正射影像補的股道，折角先接成圓角。
// 列車路徑（build_tsc.mjs）、立體地圖股道（build_tsc_network.mjs）與地景圖磚的鋼軌都用這一份，車才會壓在鋼軌上。
import fs from 'node:fs';
const RAD = Math.PI / 180, R = 6371008.8;
export const metres = (a, b) => Math.hypot((b[0] - a[0]) * RAD, (b[1] - a[1]) * RAD * Math.cos((a[0] + b[0]) / 2 * RAD)) * R;
const key = (a, b) => a + '>' + b, read = f => JSON.parse(fs.readFileSync(new URL('../../data/official/' + f, import.meta.url), 'utf8'));
// 烏樹林往新頂埤的岔道：直的那一股不是五分車走的，指定走彎的這一對當直通
const MAIN = { 1638543883: [1638543873, 11803508075] };
export function tscTracks() {
  const osm = read('tsc_osm_20261230.json'), ortho = read('tsc_ortho_20261230.json');
  // 同編號的換掉、沒有的加上
  const ways = [...osm.ways.filter(w => !ortho.ways.some(o => o.id === w.id)), ...ortho.ways], near = new Map(), at = new Map(), yard = new Set();
  for (const w of ways) w.nodes.forEach((n, i) => { at.set(n, w.at[i]); if (!near.has(n)) near.set(n, new Set()); for (const j of [i - 1, i + 1]) if (w.nodes[j] !== undefined) { near.get(n).add(w.nodes[j]); if (w.service) yard.add(key(n, w.nodes[j])); } });
  // OSM 有些彎只有一個折點（橋頭折 16 度），列車會頓一下：折角 3 度以上的用半徑 120 m 的圓角接起來，偏離原線不到 2 m
  const mix = (x, y, f) => [x[0] + (y[0] - x[0]) * f, x[1] + (y[1] - x[1]) * f], extra = new Map(), moved = new Map();
  const bend = (a, b, c, k = Math.cos(b[0] * RAD)) => Math.abs(Math.atan2((b[1] - a[1]) * k * (c[0] - b[0]) - (b[0] - a[0]) * (c[1] - b[1]) * k, (b[1] - a[1]) * k * (c[1] - b[1]) * k + (b[0] - a[0]) * (c[0] - b[0])));
  const sidings = (n, pair) => yard.has(key(n, pair[0])) + yard.has(key(n, pair[1]));
  for (const [n, set] of near) {
    if (set.size < 2 || set.size > 3) continue;
    // 岔道節點接三段：正線那一對當作直通（先挑都不是側線的，再比誰直；MAIN 列的例外），第三段跟著節點走
    const l = [...set], pairs = l.flatMap((x, i) => l.slice(i + 1).map(y => [x, y, bend(at.get(x), at.get(n), at.get(y))])).sort((x, y) => sidings(n, x) - sidings(n, y) || x[2] - y[2]);
    const main = MAIN[n] && pairs.find(x => MAIN[n].every(m => x.includes(m)));
    const [pn, qn, turn] = main || pairs[0], a = at.get(pn), b = at.get(n), c = at.get(qn), p = metres(a, b), q = metres(b, c);
    if (turn < 3 * RAD) continue;
    const cut = Math.min(120 * Math.tan(turn / 2), p * .45, q * .45), A = mix(b, a, cut / p), C = mix(b, c, cut / q), bez = f => mix(mix(A, b, f), mix(b, C, f), f);
    moved.set(n, bez(.5)); extra.set(key(n, pn), [bez(.25), A]); extra.set(key(n, qn), [bez(.75), C]); // 由節點往外排
  }
  const r7 = v => Math.round(v * 1e7) / 1e7; // 圓角的點相距不到 1 公尺，取到小數六位（11 公分）折角會跳
  return { source: osm.source, osmBase: osm.osmBase, ortho: ortho.source, ways: ways.map(w => {
    const nodes = [], pts = [], put = (id, p) => { nodes.push(id); pts.push(p.map(r7)); };
    w.nodes.forEach((n, i) => {
      const next = w.nodes[i + 1]; put(n, moved.get(n) || w.at[i]); if (next === undefined) return;
      (extra.get(key(n, next)) || []).forEach((p, j) => put(`${n}:${next}:${j}`, p)); (extra.get(key(next, n)) || []).map((p, j) => [p, j]).reverse().forEach(([p, j]) => put(`${next}:${n}:${j}`, p));
    });
    return { ...w, nodes, at: pts };
  }) };
}
