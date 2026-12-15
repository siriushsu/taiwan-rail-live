// 聖誕換裝的站前大樹 × 列車實際行駛路徑：全部會佈置的站房掃一遍（無視窗 Chrome，一次一支，約 33 分鐘）。
// 用法：node scripts/scan_xmas_tree_train_paths.mjs [--out=<資料夾>] [--tree=<要起站的工作樹>] [--only=id,id]
//   站房清單：線上圖磚 index.json 每格的 stations，stationSystems() 認得的都算（地下出入口、附屬建物本來就不佈置）。
//   樹：新地景的 landscape-web/xmas-stations.mjs 蓋出來的網格本身（不讀它的 report）：貼地那圈花台的中心＝樹心，離樹心最遠的頂點＝樹冠半徑。
//   列車路徑：近景列車真正跑的線——台鐵／高鐵／林鐵是 rail-3d/physical 的實體股道，捷運是兩個方向的實體股道，實體股道沒涵蓋的區間照原線形。
//   判準：樹心到路徑中心線的距離 ≥ 樹冠半徑＋車身寬（近景 17 級以下車身最多加寬兩倍，所以半寬用整個車寬 3.5 公尺算）；
//         地下段不算（車在地底，不會跟樹碰到），另外列出來。
// 邊跑邊存 <out>/progress.jsonl（每看完一個鏡頭一行），中斷後同一條指令再跑會接著看；樹位程式或線上圖磚換了就從頭掃。
// 輸出 <out>/tree-paths.json；離開碼：有相交或有站沒掃到＝1，都沒有＝0。
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stationSystems } from '../rail-3d/xmas-stations.js';
import { toTM2, fromTM2 } from '../landscape-web/engine/proj/tm2.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = k => process.argv.find(a => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const OUT = path.resolve(arg('out') || path.join(ROOT, 'output/xmas-tree-paths')), TREE = path.resolve(arg('tree') || ROOT), ONLY = arg('only')?.split(',');
const CAR_M = 3.5, TILES = 'https://tiles.railisland.tw/';
mkdirSync(OUT, { recursive: true });
const ITEMS = ['tra', 'metro', 'thsr', 'forest'].flatMap(s => [`xmas-train-${s}`, `xmas-station-${s}`]);
const indexText = await (await fetch(TILES + 'index.json')).text(), index = JSON.parse(indexText);
const want = new Map(); // 站房 id → 圖磚
for (const [tile, v] of Object.entries(index.tiles)) for (const id of v.stations || []) if (stationSystems(id) && (!ONLY || ONLY.includes(id))) want.set(id, { tile, v: v.version });
for (const tile of new Set([...want.values()].map(w => w.tile))) {
  const list = await (await fetch(`${TILES}${tile}/stations.json?v=${index.tiles[tile].version}`)).json();
  for (const s of list) if (want.has(s.id)) { const w = want.get(s.id); w.at = s.at || toTM2(...s.anchor); w.name = s.name; }
}
console.log('會佈置的站房', want.size, '座');
const LOG = path.join(OUT, 'progress.jsonl'), KEY = createHash('sha1').update(indexText).update(readFileSync(path.join(TREE, 'landscape-web/xmas-stations.mjs'))).update(readFileSync(path.join(TREE, 'rail-3d/xmas-stations.js'))).digest('hex');
const seen = new Map(), looked = new Map(); // looked：站房 id → 看過幾輪
const saved = existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)) : [];
if (saved[0]?.key === KEY) { for (const l of saved.slice(1)) { looked.set(l.id, l.round); for (const g of l.got) if (want.has(g.id)) seen.set(g.id, g); } console.log(`接續：已看 ${looked.size} 個鏡頭、收到 ${seen.size} 座`); }
else writeFileSync(LOG, JSON.stringify({ key: KEY }) + '\n');

const server = spawn(process.execPath, [path.join(TREE, 'scripts/dev_server.mjs')], { cwd: TREE, env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'ignore'] });
process.on('exit', () => server.kill()); for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => process.exit(143)); // 中途停掉也要收掉 dev server
const base = await new Promise((ok, no) => { let b = ''; server.stdout.on('data', d => { b += d; const m = /dev server (http:\/\/127\.0\.0\.1:\d+)/.exec(b); if (m) ok(m[1] + '/'); }); server.on('exit', c => no(Error('dev_server ' + c))); });
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = []; let paths = [];
// 頁面裡跑：已載入圖磚裡每一座聖誕裝飾網格，量樹心、樹冠半徑、樹高（TWD97 公尺）
function measure() {
  const api = window.railIslandLandscapeWeb.api(), O = api.origin, out = [];
  for (const t of api.tiles.values()) for (const m of t.group?.children || []) if (m.name === 'xmas-station') {
    const pos = m.geometry.getAttribute('position'); m.updateMatrixWorld(true); const e = m.matrixWorld.elements;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pos.count; i++) if (pos.getZ(i) < .05) { const x = pos.getX(i), y = pos.getY(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const id = m.userData.report?.id, row = { id, tile: t.id, tree: x1 >= x0 };
    if (row.tree) {
      const px = (x0 + x1) / 2, py = (y0 + y1) / 2; let r = 0, h = 0;
      for (let i = 0; i < pos.count; i++) { const d = Math.hypot(pos.getX(i) - px, pos.getY(i) - py); if (d < 15) { r = Math.max(r, d); h = Math.max(h, pos.getZ(i)); } }
      Object.assign(row, { E: e[0] * px + e[4] * py + e[12] + O.e, N: -(e[2] * px + e[6] * py + e[14]) + O.n, r, h });
    }
    out.push(row);
  }
  return out;
}
// 頁面裡跑：近景列車跑的線，每個頂點帶地下旗標（判準同 rail-3d/integration/map3d.js 的 isUnderground）
async function trainPaths() {
  const P = window.railIslandPhysical; await P.ensureProfiles();
  const under = l => l?.kind === 'tunnel' || (l?.kind !== 'bridge' && (l?.offsetM ?? 0) < -3), out = [];
  const len = (a, b) => Math.hypot((b[0] - a[0]) * 111320 * Math.cos(a[1] * Math.PI / 180), (b[1] - a[1]) * 110540);
  const push = (sys, id, c, level) => { let s = 0; const u = c.map((p, i) => { if (i) s += len(c[i - 1], p); return level && under(level(s)) ? 1 : 0; }); out.push({ sys, id, c, u }); };
  for (const sys of P.systems) for (const w of P.geometry.drawingWays(sys, '#000')) push(sys, w.routeId, w.coordinates, w.level);
  const done = new Set();
  for (const ln of [...(state.lines || []), ...(state.decoLines || [])]) {
    const key = (ln._sys || ln.sys) + ':' + ln.id; if (done.has(key)) continue; done.add(key);
    const pair = [P.metro.routeFor(ln, 1), P.metro.routeFor(ln, -1)].filter(Boolean), shape = (ln.shape || ln.stations.map(s => [s.lat, s.lon])).map(p => [p[1], p[0]]);
    for (const p of pair) push(ln._sys || ln.sys, ln.id + ':' + p.record.direction, p.route.coordinates, p.route.level);
    if (pair.length < 2) { push(ln._sys || ln.sys, ln.id + ':shape', shape); continue; }
    const start = Math.max(...pair.map(p => p.record.startIndex)), end = Math.min(...pair.map(p => p.record.endIndex)), a = ln.stations[start].d * 1000, b = ln.stations[end].d * 1000; let s = 0, run = [];
    const flush = () => { if (run.length > 1) push(ln._sys || ln.sys, ln.id + ':shape', run); run = []; };
    if (start > 0 || end < ln.stations.length - 1 || ln.loop) { shape.forEach((p, i) => { if (i) s += len(shape[i - 1], p); if ((start > 0 && s < a) || s > b) run.push(p); else flush(); }); flush(); }
  }
  return out;
}
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem('trainmap-howto-seen', '1'));
  await page.route('**/api/**', r => r.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
  const first = fromTM2(...want.values().next().value.at);
  await page.goto(`${base}?map=landscape&landscape=new&g=all&lang=zh-TW&ls.auto=0&t=12:00&at=${first[1]},${first[0]}&z=17`);
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && !!M?.raw && !!window.railIslandPhysical, null, { timeout: 90000 });
  await page.waitForFunction(() => window.railIslandLandscapeWeb?.revealed, null, { timeout: 120000 });
  await page.evaluate(items => { state.playing = false; globalThis.railIslandOutfitItems = () => items; }, ITEMS);
  paths = await page.evaluate(trainPaths);
  writeFileSync(path.join(OUT, 'paths.json'), JSON.stringify(paths));
  console.log('列車路徑', paths.length, '條');
  const visit = async (id, quiet, round) => {
    const c = fromTM2(...want.get(id).at);
    await page.evaluate(c => M.raw.jumpTo({ center: c, zoom: 17, pitch: 45, bearing: 0 }), c);
    await page.waitForTimeout(400);
    await page.waitForFunction(() => window.railIslandLandscapeWeb?.state?.pending === 0, null, { timeout: 60000 }).catch(() => errors.push(id + '：圖磚等不完'));
    // 裝飾一格最多算 6 毫秒、要避開的東西另外抓：請地圖一直重畫，數到連續 quiet 次（每次 0.25 秒）沒有變多才算蓋完
    let last = -1, same = 0, rows = [];
    for (let i = 0; i < 160 && same < quiet; i++) { rows = await page.evaluate(() => { M.raw.triggerRepaint(); let n = 0; for (const t of window.railIslandLandscapeWeb.api().tiles.values()) for (const m of t.group?.children || []) if (m.name === 'xmas-station') n++; return n; }); same = rows === last ? same + 1 : 0; last = rows; await page.waitForTimeout(250); }
    const got = (await page.evaluate(measure)).filter(g => want.has(g.id) && !seen.has(g.id));
    for (const g of got) seen.set(g.id, g);
    looked.set(id, round); appendFileSync(LOG, JSON.stringify({ id, round, got }) + '\n');
  };
  const t0 = Date.now(); let k = 0;
  for (const id of want.keys()) { if (seen.has(id) || looked.has(id)) continue; await visit(id, 5, 1); if (++k % 20 === 0) console.log(`  看過 ${k} 個鏡頭，收到 ${seen.size}／${want.size} 座，${Math.round((Date.now() - t0) / 1000)} 秒`); }
  for (const id of want.keys()) if (!seen.has(id) && looked.get(id) !== 2) await visit(id, 24, 2); // 第一輪沒收到的再等久一點；還是沒有＝產品決定不佈置（看不出正面的單月台小站）
} finally { await browser.close(); server.kill(); }

const segs = []; // TWD97 線段
for (const p of paths) { const q = p.c.map(c => toTM2(c[0], c[1])); for (let i = 1; i < q.length; i++) segs.push({ sys: p.sys, id: p.id, a: q[i - 1], b: q[i], under: !!(p.u[i - 1] && p.u[i]) }); }
const dist = (E, N, { a, b }) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((E - a[0]) * dx + (N - a[1]) * dy) / L)) : 0; return Math.hypot(a[0] + dx * t - E, a[1] + dy * t - N); };
const rows = [...want].map(([id, w]) => {
  const g = seen.get(id); if (!g) return { id, name: w.name, dressed: false, tree: false };
  if (!g.tree) return { id, name: w.name, dressed: true, tree: false };
  let best = null, below = null;
  for (const s of segs) { if (Math.min(s.a[0], s.b[0]) > g.E + 200 || Math.max(s.a[0], s.b[0]) < g.E - 200 || Math.min(s.a[1], s.b[1]) > g.N + 200 || Math.max(s.a[1], s.b[1]) < g.N - 200) continue;
    const d = dist(g.E, g.N, s); if (s.under) { if (!below || d < below.d) below = { d, sys: s.sys, id: s.id }; } else if (!best || d < best.d) best = { d, sys: s.sys, id: s.id }; }
  const gap = best ? best.d - g.r - CAR_M : null;
  return { id, name: w.name, dressed: true, tree: true, E: +g.E.toFixed(2), N: +g.N.toFixed(2), lngLat: fromTM2(g.E, g.N).map(v => +v.toFixed(6)), treeH: +g.h.toFixed(1), crownR: +g.r.toFixed(2), path: best && { ...best, d: +best.d.toFixed(2) }, gapM: gap === null ? null : +gap.toFixed(2), underground: below && below.d < g.r + CAR_M ? { ...below, d: +below.d.toFixed(2) } : undefined };
});
const trees = rows.filter(r => r.tree), hits = trees.filter(r => r.gapM !== null && r.gapM < 0).sort((a, b) => a.gapM - b.gapM);
const res = { at: new Date().toISOString(), worktree: TREE, stations: rows.length, dressed: rows.filter(r => r.dressed).length, trees: trees.length, clear: rows.length - hits.length, hits: hits.length, carWidthM: CAR_M, errors, rows };
writeFileSync(path.join(OUT, 'tree-paths.json'), JSON.stringify(res, null, 1));
console.log(`站房 ${res.stations}：有佈置 ${res.dressed}、有樹 ${res.trees}；樹跟列車路徑不相交 ${res.clear}／${res.stations}，相交 ${res.hits}；頁面錯誤 ${errors.length}`);
for (const h of hits) console.log(`  相交 ${h.id}（${h.name}）樹高 ${h.treeH}、樹冠半徑 ${h.crownR}、離 ${h.path.sys} ${h.path.id} 中心線 ${h.path.d} → 差 ${h.gapM}`);
const near = trees.filter(r => r.gapM !== null && r.gapM >= 0 && r.gapM < 3).sort((a, b) => a.gapM - b.gapM); console.log('餘裕不到 3 公尺', near.length, near.slice(0, 8).map(r => r.id + ' ' + r.gapM).join('、'));
process.exit(hits.length || errors.length ? 1 : 0);
