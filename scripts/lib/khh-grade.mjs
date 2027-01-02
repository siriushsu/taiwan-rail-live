// 臺鐵兩段照縱斷面表的軌面高：高雄地下段 scripts/fixtures/ride-khh-grade.json、蘇澳到蘇澳新 scripts/fixtures/ride-suao-grade.json。
// 變坡點接直線坡，變坡處用豎曲線磨圓（兩份都用高雄那份的半徑）。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const read = name => JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), `../fixtures/ride-${name}-grade.json`), 'utf8'));
export const PLAN = read('khh'), SUAO = read('suao');
// 變坡點之間的坡、豎曲線的半長
export function curves(pvi) {
  const g = pvi.slice(1).map((p, i) => (p[1] - pvi[i][1]) / (p[0] - pvi[i][0]));
  return pvi.map(([s], i) => ({s, in: g[i - 1] ?? g[0], out: g[i] ?? g.at(-1), half: i && i < g.length ? PLAN.radius * Math.abs(g[i] - g[i - 1]) / 2 : 0}));
}
export function height(pvi, s) {
  const c = curves(pvi), x = Math.max(pvi[0][0], Math.min(pvi.at(-1)[0], s)), i = Math.max(0, Math.min(pvi.length - 2, pvi.findLastIndex(p => p[0] <= x)));
  const k = [i, i + 1].find(k => Math.abs(x - c[k].s) < c[k].half);
  if (k === undefined) return pvi[i][1] + c[i].out * (x - pvi[i][0]);
  const d = x - c[k].s;
  return pvi[k][1] + c[k].in * d + (c[k].out - c[k].in) * (d + c[k].half) ** 2 / (4 * c[k].half);
}
// 引道擋土牆：[離洞口幾公尺, 開挖前的地面高出軌面多少]，每 5 m 一筆，到高出不到 0.3 m 為止（場景包的洞口表用）
export function approach({pvi, portal: {s, top, ground: [g1, g0]}}) {
  const list = [], dir = Math.sign(top - s), far = Math.abs(top - s);
  for (let d = 0; ; d += 5) { const deep = g0 + (g1 - g0) * Math.min(1, d / far) - height(pvi, s + dir * d); list.push([d, Math.round(deep * 100) / 100]); if (deep < .3 || d > far + 60) return list; }
}
