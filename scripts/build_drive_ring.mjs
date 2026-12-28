// 開列車「環島接力」的地圖輪廓：八段路線照順序接起來，縮成 SVG 用的座標。
// 用法：node scripts/build_drive_ring.mjs   （寫 drive/data/ring.js；車窗的線形改了才要重跑）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (url) => { const body = fs.readFileSync(fileURLToPath(String(url).split('?')[0])); return { ok: true, status: 200, text: async () => body.toString(), json: async () => JSON.parse(body) }; };
const { network, pathOf } = await import('../drive/core/services.js'), { dirs } = await network();
// 逆時針：西部往南、東部往北，剛好每段都是 -a。大站照對號列車常停的
const SECTIONS = [
  ['tra-west-north', '八堵', '竹南', '松山 臺北 板橋 桃園 中壢 新竹'], ['tra-mountain', '竹南', '彰化', '苗栗 豐原 臺中'], ['tra-west-south', '彰化', '高雄', '員林 斗六 嘉義 新營 臺南 新左營'],
  ['tra-pingtung', '高雄', '枋寮', '鳳山 屏東 潮州'], ['tra-south-link', '枋寮', '臺東', '大武 太麻里 知本'], ['tra-taitung', '臺東', '花蓮', '關山 池上 玉里 瑞穗 光復'],
  ['tra-north-link', '花蓮', '蘇澳新', '新城 (太魯閣)|和平|南澳'], ['tra-yilan', '蘇澳新', '八堵', '羅東 宜蘭 礁溪 頭城 福隆 瑞芳'],
];
const EACH = 26, TALL = 300;
const raw = [];
for (const [line, from, to, big] of SECTIONS) {
  const st = dirs.get(line + '-a').stations, a = st.find((s) => s.name === from).s, b = st.find((s) => s.name === to).s, pts = await pathOf(line + '-a');
  const at = (s) => { let i = pts.findIndex((p) => p[3] >= s); if (i < 1) i = i < 0 ? pts.length - 1 : 1; const p = pts[i - 1], q = pts[i], f = Math.min(1, Math.max(0, (s - p[3]) / (q[3] - p[3] || 1))); return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]; };
  const stops = big.split(big.includes('|') ? '|' : ' ');
  for (const n of stops) if (!st.some((s) => s.name === n)) throw new Error(`${line} 沒有 ${n}`);
  raw.push({ line, from, to, stops, m: Math.round(b - a), pts: Array.from({ length: EACH + 1 }, (_, i) => at(a + (b - a) * i / EACH)) });
}
const all = raw.flatMap((r) => r.pts), [x0, x1, y0, y1] = [Math.min(...all.map((p) => p[0])), Math.max(...all.map((p) => p[0])), Math.min(...all.map((p) => p[1])), Math.max(...all.map((p) => p[1]))], k = TALL / (y1 - y0);
raw.forEach((r, i) => { const [p, q] = [r.pts.at(-1), raw[(i + 1) % raw.length].pts[0]]; console.log(r.line, r.from, '→', r.to, (r.m / 1000).toFixed(1), 'km，跟下一段差', Math.round(Math.hypot(p[0] - q[0], p[1] - q[1])), 'm'); });
const out = raw.map(({ pts, ...r }) => ({ ...r, path: pts.map(([x, y]) => [+((x - x0) * k).toFixed(1), +((y1 - y) * k).toFixed(1)]).flat() }));
fs.writeFileSync(path.join(ROOT, 'drive/data/ring.js'), `// 環島接力：八段路線與地圖輪廓（scripts/build_drive_ring.mjs 產的）。逆時針每段是 -a，順時針倒過來走 -b\nexport const WIDE = ${Math.ceil((x1 - x0) * k)}, TALL = ${TALL};\nexport const SECTIONS = [\n${out.map((r) => '  ' + JSON.stringify(r)).join(',\n')},\n];\n`);
console.log('總長', (raw.reduce((a, r) => a + r.m, 0) / 1000).toFixed(1), 'km', fs.statSync(path.join(ROOT, 'drive/data/ring.js')).size, '位元組');
