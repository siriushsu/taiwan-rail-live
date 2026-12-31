// 把全台地景工作區（外接碟 T7，本機 git）的網頁圖層程式複製進 landscape-web/，給網站的「地景地圖」用。
//   node scripts/sync_landscape_web.mjs <工作區路徑> <rev>
// 來源一律讀工作區 git 的某一個提交，不讀工作樹：別條線還沒提交的改動不會被帶進來，也記得住是哪一版。
// rev 必填，用地景主線換版通知寫的「網站 engine 可以同步到哪一顆」：engine 比 R2 上的圖磚新會讀到還沒上傳的檔。
// 做三件事：
//   1. 只帶網頁圖層要的檔（main.js、兩支 worker、外觀、shared／integration、three.js、TM2 投影），車窗視角與原型的列車不帶。
//   2. main.js 套幾處嵌進網站要的改動（PATCHES，每一處都必須剛好對到一次，對不到就整支失敗，不會默默跳過）。
//   3. 去掉註解（esbuild 重印，不壓縮）：landscape-web/ 會跟著網站出貨並進公開快照，原始碼的註解留在工作區。
// 對工作區只讀：不寫檔、不改 git 狀態。
// 環境變數 LANDSCAPE_WEB_DIR＝<資料夾>（選用）：landscape/web 底下的檔改讀這個資料夾（例：工作區 cache/combo1203/snap，幾條線的 patch 合成、還沒提交的試併快照），
//   其餘（landscape/proj/tm2.mjs）照舊讀 <rev>。沒設＝原本的行為。有設時 SOURCE.json 多記 webDir 與這批檔的雜湊（webSha256），記得住是哪一份快照。
import { mkdirSync, writeFileSync, rmSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';
import { patchLandscapeCoast } from './patch_landscape_coast.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'landscape-web', 'engine');
const [W, REV] = process.argv.slice(2);
if (!W || !REV) { console.error('用法：node scripts/sync_landscape_web.mjs <工作區路徑> <rev>（rev 照地景主線換版通知）'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-C', W, ...a], { maxBuffer: 1 << 28 });
const sha = git('rev-parse', REV).toString().trim();
const WEB = 'landscape/web', WEB_DIR = process.env.LANDSCAPE_WEB_DIR ? path.resolve(process.env.LANDSCAPE_WEB_DIR) : null;
if (WEB_DIR && !existsSync(path.join(WEB_DIR, 'main.js'))) { console.error(`LANDSCAPE_WEB_DIR 底下沒有 main.js：${WEB_DIR}`); process.exit(2); }
const inWeb = p => WEB_DIR && (p === WEB || p.startsWith(WEB + '/'));
const ls = dir => inWeb(dir) ? readdirSync(path.join(WEB_DIR, dir.slice(WEB.length + 1)), { withFileTypes: true }).filter(d => d.isFile()).map(d => `${dir}/${d.name}`).sort()
  : git('ls-tree', '--name-only', sha, dir + '/').toString().split('\n').filter(Boolean);
const show = p => inWeb(p) ? readFileSync(path.join(WEB_DIR, p.slice(WEB.length + 1))) : git('show', `${sha}:${p}`);

const FILES = [
  ...['main.js', 'tile.worker.js', 'buildings.worker.js', 'tw-facade.js', 'kit-building-appearance.js', 'kit-city-atlas.js'].map(f => [`${WEB}/${f}`, f]),
  ...ls(`${WEB}/shared`).filter(p => p.endsWith('.mjs')).map(p => [p, p.slice(WEB.length + 1)]),
  ...ls(`${WEB}/integration`).filter(p => p.endsWith('.js')).map(p => [p, p.slice(WEB.length + 1)]),
  [`${WEB}/vendor/three.module.js`, 'vendor/three.module.js'],
  [`${WEB}/vendor/three-LICENSE.txt`, 'vendor/three-LICENSE.txt'],
  ['landscape/proj/tm2.mjs', 'proj/tm2.mjs'],
];

// main.js 嵌進網站的改動。H＝landscape-web/host.js 掛在 globalThis 的那一份（網址參數、DOM、畫布大小、鏡頭、每格由網站驅動）。
const ENV_KEEP = show(`${WEB}/main.js`).toString('utf8').includes('const envKeep = ');   // 來源自己就有跟車不重編的常駐 material
const PATCHES = [
  // 無需夜燈覆寫的地表遮罩保留有值的 8 位元通道。
  ["const loader = new THREE.TextureLoader(), tex = (u, srgb, mip = true, spec, n = 0) => bin(u, spec, n).then(b => new Promise((ok, no) => {", "const tex = async (u, srgb, mip = true, spec, n = 0) => {\n  const b = await bin(u, spec, n);\n  if (!mip && !srgb && u.endsWith('/mask.png') && !await mayPatchNightMask(u)) {\n    const mask = await job('mask', { url: u, buffer: b }).catch(() => null);\n    if (mask?.data) {\n      const format = mask.channels === 1 ? THREE.RedFormat : mask.channels === 2 ? THREE.RGFormat : THREE.RGBAFormat;\n      const texture = new THREE.DataTexture(mask.data, mask.width, mask.height, format);\n      texture.minFilter = texture.magFilter = THREE.LinearFilter;\n      texture.needsUpdate = true;\n      return texture;\n    }\n  }\n  return loadTexture(u, srgb, mip, b);\n};\nconst loader = new THREE.TextureLoader(), loadTexture = (u, srgb, mip, b) => new Promise((ok, no) => {"],
  ["no(Error('讀不到 ' + u)); }); }));", "no(Error('讀不到 ' + u)); }); });"],
  // 首訪圖磚工作完成後，下一幀即可補上空出的工作槽。
  ['let loading = 0, movingUntil = 0, wantMissing = 0;', `let loading = 0, movingUntil = 0, wantMissing = 0;
function tileLoadFinished() {
  loading--;
  if (workerPool.opening) lastSched = -Infinity;
}`],
  // 影片完全遮住地景時先準備首頁著色器，揭幕使用完整畫質。
  ['function frame(now, still = false) {',
    `let openingWarmNear = 0, openingWarmAt = -Infinity;
function frame(now, still = false, movieCoversMap = false, warmReady = false) {`],
  ['if (RHL) RHL.update(renderer, camera, view, night);',
    `if (RHL) RHL.update(renderer, camera, view, night);
    const warmBloom = warmReady && bloom?.warm && !pending();
    if ((movieCoversMap || warmBloom) && !coarse && bloom && (FX2.bloom || night > 0.02) && !stageOn() && !ride.on && !RHL && !adapt.on && !sample) {
      if (warmBloom) {
        tm("render", () => bloom.warm(() => H.drawWeather(drawFrame)));
        frames = 0;
        acc = 0;
        return "warmBloom";
      }
      let near = 0;
      for (const t of tiles.values()) if (t.lod === 0 && t.near?.group) near++;
      if (near > openingWarmNear && now - openingWarmAt >= 250 && pending() > 0) {
        const target = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false });
        const previous = renderer.getRenderTarget(), face = renderer.getActiveCubeFace(), level = renderer.getActiveMipmapLevel();
        try {
          renderer.setRenderTarget(target);
          H.drawWeather(() => renderer.render(scene, camera));
        } finally {
          renderer.setRenderTarget(previous, face, level);
          target.dispose();
        }
        openingWarmNear = near;
        openingWarmAt = now;
      }
      frames = 0;
      acc = 0;
      return false;
    }`],
  // 首訪影片與遠景共用載入時段，不讓整個鏡位一次解碼數十組地形及貼圖。
  ['function farGo(id, i, j, lv = 1) { if (fars.has(id) || BO.wait(id)) return; loadFar(',
    `let openingFar = createOpeningFarLoads(H.opening, startFar);
let warmOpeningFar = !!(openingFar && H.opening.fresh && FS.on);
if (warmOpeningFar) H.onFirstCameraMove(() => {
  if (!warmOpeningFar) return;
  warmOpeningFar = false;
  openingFar?.waiting.clear();
});
function farGo(id, i, j, lv = 1) {
  if (fars.has(id) || BO.wait(id)) return;
  if (openingFar) openingFar.waiting.set(id, [id, i, j, lv]);
  else startFar(id, i, j, lv);
}
function startFar(id, i, j, lv) { return loadFar(`],
  // 首訪在已定位的近景保留舊底圖切入時的外圈，所有圖磚仍由同一佇列分批送出。
  ["function fsNear(keep1) {", "function fsNear(keep1, warm1) {"],
  ["if (d <= reach && !keep1.has(c)) w = true;", "if ((d <= reach && !keep1.has(c)) || (warm1 && d <= R && !warm1.has(c))) w = true;"],
  ["FR = Math.ceil(LIMIT.far / FAR_M), keepFar = new Set();", "farRadius = warmOpeningFar ? LIMIT.far * 1.3 : LIMIT.far, FR = Math.ceil(farRadius / FAR_M), keepFar = new Set(), warmFar = warmOpeningFar ? new Set() : null;"],
  ["if (!index.far?.[id] || rectDist(e, n, i * FAR_M, j * FAR_M, FAR_M) > LIMIT.far) continue; keepFar.add(id);", "if (!index.far?.[id]) continue; const d = rectDist(e, n, i * FAR_M, j * FAR_M, FAR_M); if (d > farRadius) continue; if (d <= LIMIT.far) keepFar.add(id); warmFar?.add(id);"],
  ["fsNear(keepFar);", "fsNear(keepFar, warmFar);"],
  ['function schedule() {', 'function schedule() {\n  openingFar?.waiting.clear();'],
  ['wantMissing = missing;', 'if (openingFar) { openingFar.drain(); if (openingFar.idle) warmOpeningFar = false; if (openingFar.finished) openingFar = null; }\n  wantMissing = missing;'],
  ['const pending = () => (RHL', 'const pending = () => (openingFar?.waiting.size || 0) + (RHL'],
  ["async function loadTile(id, ti, tj, n = 0)", "async function loadTile(id, ti, tj, n = 0, retainForNear = true)"],
  // 只有網站先用的圖磚：那幾格改讀另一個資料夾（web-tiles.mjs）
  ["const store = await jget(DATA + 'store.json').then(r => r.ok ? r.json() : null).catch(() => null);", "const WEBT = webTiles(DATA, jget), store = await jget(DATA + 'store.json').then(r => r.ok ? r.json() : null).catch(() => null).then(WEBT.store);"],
  ["index = await json(DATA + 'index.json', ixRaw, SV.root('index.json'));", "index = await json(DATA + 'index.json', ixRaw, SV.root('index.json')).then(WEBT.index);"],
  ["const url = DATA + id + '/', e0 = ti * TILE_M", "const url = WEBT.url(id), e0 = ti * TILE_M"],
  ["const url = DATA + t.id + '/', V = name", "const url = WEBT.url(t.id), V = name"],
  ["job('extras', { url: DATA + t.id + '/', cx", "job('extras', { url: WEBT.url(t.id), cx"],
  ["createRailHl({ params, DATA, index,", "createRailHl({ params, tileUrl: WEBT.url, index,"],
  // 網站新加的格不在共用索引裡，補進去
  ["return j?.tiles ? new Set(j.tiles) : null; })", "return j?.tiles ? WEBT.shared(new Set(j.tiles)) : null; })"],
  ["jget(DATA + 'infra-index.json', SV.root('infra-index.json')).then(r => r.ok ? r.json() : null)", "jget(DATA + 'infra-index.json', SV.root('infra-index.json')).then(r => r.ok ? r.json() : null).then(ix => WEBT.shared(ix, 'infra'))"],
  ["jget(DATA + 'bridges-index.json', SV.root('bridges-index.json')).then(r => r.ok ? r.json() : null)", "jget(DATA + 'bridges-index.json', SV.root('bridges-index.json')).then(r => r.ok ? r.json() : null).then(ix => WEBT.shared(ix, 'br'))"],
  // 圖磚的鐵軌套上網站的修正檔（rail-patch.mjs）
  ["json(url + 'rails.json', null, jv)", "patchRails(id, json(url + 'rails.json', null, jv))"],
  // 股道搬了位置的車站，月台跟著搬
  ['for (const [k, s] of (P24.stn ? stations : []).entries()) {', 'for (const [k, s] of (P24.stn ? stations : []).entries()) { s.platformShift = rails.platformShift;'],
  ['t.stations.push({ id: s.id,', 't.stations.push({ id: s.id, platformShift: s.platformShift,'],
  ["job('base', { url, lo:", "job('base', { url, compactHeight: true, retainForNear, lo:"],
  ["loadTile(w.id, w.i, w.j, BO.go(w.id))", "loadTile(w.id, w.i, w.j, BO.go(w.id), !openingFar || near)"],
  ["workers = Array.from({ length: WK }, mkWorker), ", ""],
  ["workerOf = ", "tileHash = "],
  ["return workers[(h >>> 0) % WK];", "return h >>> 0;"],
  ["for (const w of workers) { w.onmessage = onWorkerMsg; w.onerror = e => status('worker 失敗：' + (e.message || e)); }", "const openingWorkers = !!(H.opening?.fresh && H.opening.run && !H.opening.done && !coarse && !params.has(\"wk\"));\nconst workerPool = tileWorkerPool(WK, mkWorker, openingWorkers, waiting, onWorkerMsg, (error) => status(\"worker 失敗：\" + error.message), 2);\nif (openingWorkers) H.onFirstCameraMove(workerPool.retire);"],
  ["waiting.set(id, { ok, no, type, post: wNow() }); workerOf(args.url || '').postMessage({ id, type, vsha: VSHA.on, ...args });", "workerPool.post(tileHash(args.url || ''), { id, type, vsha: VSHA.on, ...args }, { ok, no, type, post: wNow() });"],
  ["updateExtras();\n  if (street", "updateExtras();\n  if (workerPool.opening && tiles.size && !pending()) workerPool.retire();\n  if (street"],
  ['params = new URLSearchParams(location.search);', 'params = H.params;'],
  // 全日泛光已在離屏目標做 4 倍多重取樣及深度測試，網站主畫布只接收合成後的全螢幕平面。
  ["new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })",
    "new THREE.WebGLRenderer({ canvas, antialias: !FX2.bloom, depth: !FX2.bloom, powerPreference: 'high-performance' })"],
  ['const coarse = matchMedia', 'const H = globalThis.__LANDSCAPE_HOST__, coarse = matchMedia'],
  ["const $ = id => document.getElementById(id), status = t => { $('status').textContent = t; };", "const $ = id => H.el(id), status = t => { $('status').textContent = t; H.status(t); };"],
  ["import { createRideUg } from './ride/ride-ug.js';", "import { createRideUg } from '../host-stubs.js';"],
  ["import { createTrainsLayer } from './trains/trains-layer.js';", "import { createTrainsLayer } from '../host-stubs.js';"],
  ["import { createRideStn } from './ride/ride-stn.js';", "import { createRideStn } from '../host-stubs.js';"],
  ["import { createRideCab } from './ride/ride-cab.js';", "import { createRideCab } from '../host-stubs.js';"],
  ["import { planMotion } from './trains/run-motion.mjs';", "import { planMotion } from '../host-stubs.js';"],
  // worker 從自己的網址讀 tw2 開關（shared/tw2.mjs）。網站開機會把網址參數抹掉，所以改帶網站交給 engine 的 H.params（?ls.tw2=… → tw2）裡 tw2 與 x2* 那幾個；路徑改成相對 engine/
  ["new Worker('./tile.worker.js' + location.search, { type: 'module' })", "new Worker(new URL('./tile.worker.js?' + new URLSearchParams([...params].filter(([k]) => k === 'tw2' || k.startsWith('x2'))), import.meta.url), { type: 'module' })"],
  ['camera.far = fsF ? Math.max(120000, fsReach() * 1.3) : 120000; camera.updateProjectionMatrix();', 'camera.far = fsF ? Math.max(120000, fsReach() * 1.3) : 120000; camera.updateProjectionMatrix(); H.camera(camera, origin);'],
  ["addEventListener('resize', () => {", 'H.onResize(() => {'],
  ['  requestAnimationFrame(frame);\n}\nrequestAnimationFrame(frame);',
    '}\nH.ready({ weatherBudget: weatherBudget(LIMIT), get night() { return night; }, frame, view, applyView, schedule, setTime, groundAt, origin, camera, renderer, scene, pending, tiles, fars, index, tileUrl: WEBT.url, TILE_M, hsCasters, hsKey, get pixelRatio() { return pixelRatio; } });'],
  ...(ENV_KEEP ? [] : [
    // 跟工作區 cache/shaderchurn1203/shader-churn.patch 同一份改動（上游還沒採用）：three 的 pmrem.fromScene 每次新建一個 'PMREM.Background' 畫完就 dispose，
    // 它的 program 每次 updateEnv 都被刪掉重編（跟車遇到霧時網站每 350 ms 叫一次 setTime）。envScene 放一個同設定、不畫三角形的常駐 material 讓 program 留著，環境貼圖逐位元不變。
    // 來源已經有 envKeep（上游採用了、或 LANDSCAPE_WEB_DIR 指的快照已含 shader-churn.patch，例 combo1203）就不套這條（ENV_KEEP 那行判斷），不然重複宣告、esbuild 整支失敗。
    ['const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;',
      "const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;\nconst envKeep = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ name: 'PMREM.Background', side: THREE.BackSide, depthWrite: false, depthTest: false }));\nenvKeep.geometry.setDrawRange(0, 0); envKeep.frustumCulled = false; envScene.add(envKeep);"],
  ]),
];
// 全檔取代：視窗大小改成畫布大小（原型的畫布佔滿視窗；嵌進網站後是地圖容器的大小）
const REPLACE_ALL = [[/\binnerWidth\b/g, 'H.w()', 6], [/\binnerHeight\b/g, 'H.h()', 7]];

function patchMain(src) {
  for (const [a, b] of PATCHES) {
    const n = src.split(a).length - 1;
    if (n !== 1) throw Error(`main.js 改動對不到（${n} 處，應為 1）：${a.slice(0, 80)}`);
    src = src.replace(a, () => b);
  }
  const finished = '}).finally(() => loading--);';
  if (src.split(finished).length !== 3) throw Error('一般與近景圖磚完成的入口對不到');
  src = src.replaceAll(finished, '}).finally(tileLoadFinished);');
  for (const [re, b, want] of REPLACE_ALL) {
    const n = (src.match(re) || []).length;
    if (n !== want) throw Error(`main.js 的 ${re} 有 ${n} 處，應為 ${want}（原型改了，先看一下新的用法）`);
    src = src.replace(re, b);
  }
  return src;
}

// 網站道路使用 road-ribbons.mjs。上游修改道路時先比對兩邊，避免同步時覆寫新的畫法。
// 雜湊鎖的是 T7 d1c7e015 的 roadRibbons（到 streetObjects 之前）；這一版的標線、T 型墩、護欄兩段、跨水的橋（rbrg）、徒步街的鋪面色（tone／toneF 的 pedestrian）已經搬進 road-ribbons.mjs。
function patchRoads(src) {
  const at = src.indexOf('function roadRibbons('), to = src.indexOf('async function streetObjects(', at);
  if (at < 0 || to < at || createHash('sha256').update(src.slice(at, to)).digest('hex') !==
      '8d41cb2ffe348afe54d1a4060974f82886af27367b858c1d34363762a95b4639') {
    throw Error('上游道路網格已變動，請比對網站的 road-ribbons.mjs');
  }
  // T7 f9b3907 起 roadRibbons 前面多 export（給烘焙工具 import）：連同 export 一起切掉，網站照舊從 road-ribbons.mjs 匯入
  const from = src.slice(at - 7, at) === 'export ' ? at - 7 : at;
  const withoutRibbons = src.slice(0, from) + src.slice(to);
  const replacements = [
    ["import { edgeRuns, edgeKeep, keepSpans } from './shared/deck-lines.mjs';", "import { roadRibbons } from '../road-ribbons.mjs';"],
    ['deck, pier, side)), flat:', 'deck, pier, side, 0, roads.roads)), flat:'],
    // 人行道要看附近有沒有房子：bNearOf 留在 worker，連同建物一起傳進網站的道路網格
    ['0, 0, rdMode, TW2.walk ? t.buildings : null))', '0, 0, rdMode, roads.roads, TW2.walk ? t.buildings : null, bNearOf))'],
  ];
  return replacements.reduce((text, [old, replacement]) => {
    if (text.split(old).length !== 2) throw Error('tile.worker.js 道路入口對不到：' + old);
    return text.replace(old, replacement);
  }, withoutRibbons);
}

// 近景場地與校舍外觀在網站的 places.mjs，之後重新同步 engine 仍走同一條路。
function patchPlaces(src, pairs) {
  for (const [a, b] of pairs) {
    if (src.split(a).length !== 2) throw Error('地景場館入口對不到：' + a);
    src = src.replace(a, () => b);
  }
  return src;
}
const placesMain = [
  ["return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b;", "if (h.coarse) return compactHeightAt(h, i, j, a, b);\n  return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + n] * (1 - a) + h[k + n + 1] * a) * b;"],
  ["tiles.delete(t.id); if (t.state !== 'ready') return;", "if (tiles.get(t.id) === t) { tiles.delete(t.id); BO.ok('n:' + t.id); } if (t.state !== 'ready') return;"],
  ["if (!tiles.has(t.id) || t.near !== 'loading') return;", "if (tiles.get(t.id) !== t || t.near !== 'loading') return;"],
  ["if (!tiles.has(t.id) || t.near !== 'loading') {", "if (tiles.get(t.id) !== t || t.near !== 'loading') {"],
  ["if (t.tw2Tracks) bytes += tw2OcsBuild(t, g);", "if (t.tw2Tracks) bytes += tw2OcsBuild(t, g);\n  const stationGroups = [];"],
  ["g.add(sg); st.nearG = sg;", "g.add(sg); stationGroups.push([st, sg]);"],
  ["t.group.add(g); t.near = { group: g, bytes,", "t.group.add(g); for (const [st, sg] of stationGroups) st.nearG = sg; t.near = { group: g, bytes,"],
  ["loadNear(t, BO.go('n:' + w.id)).then(() => BO.ok('n:' + w.id), err => {", "loadNear(t, BO.go('n:' + w.id)).then(() => { if (tiles.get(w.id) === t) BO.ok('n:' + w.id); }, err => { if (tiles.get(w.id) !== t) return;"],
  ["if (o.col) g.setAttribute('color', new THREE.BufferAttribute(o.col, 4, true));", "if (o.col) g.setAttribute('color', extra.aCol?.array === o.col ? extra.aCol : new THREE.BufferAttribute(o.col, 4, true));"],
  ["function dropNear(t) {", "function releaseTileMesh(o) {\n  roadMeshes.delete(o);\n  facadeMeshes.delete(o);\n  fsHideMeshes.delete(o);\n  if (o.geometry && !sharedGeo.has(o.geometry)) o.geometry.dispose();\n  if (o.isInstancedMesh) o.dispose();\n}\nfunction dropNear(t) {"],
  ["g.traverse(o => { roadMeshes.delete(o); facadeMeshes.delete(o); if (o.geometry && !sharedGeo.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); for (const st of t.stations) st.nearG = null; throw e;", "g.traverse(releaseTileMesh); throw e;"],
  ["g.traverse(o => { if (o.geometry && !sharedGeo.has(o.geometry)) o.geometry.dispose(); }); return;", "g.traverse(releaseTileMesh); return;"],
  ["t.near.group.traverse(o => { roadMeshes.delete(o); facadeMeshes.delete(o); if (o.geometry && !sharedGeo.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });", "t.near.group.traverse(releaseTileMesh); for (const st of t.stations) if (st.nearG?.parent === t.near.group) st.nearG = null;"],
  ["t.group.traverse(o => { if (o.geometry && !sharedGeo.has(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); t.structures", "t.group.traverse(releaseTileMesh); t.structures"],
  ["t.group.traverse(o => { if (o.geometry && !sharedGeo.has(o.geometry)) o.geometry.dispose(); }); t.structures", "t.group.traverse(releaseTileMesh); t.structures"],
  ["function fsTrack(t) {", "function forgetFadeMaterial({ target }) { fsMats.delete(target); target.removeEventListener('dispose', forgetFadeMaterial); }\nfunction fsTrack(t) {"],
  ["fsMats.set(m, base);", "fsMats.set(m, base); m.addEventListener('dispose', forgetFadeMaterial);"],
  ['const stationLit = new Map()', 'const modelLights = createModelLights();\nconst stationLit = new Map()'],
  ['if (NC.win &&', 'modelLights.setTime(h, twDate(), stationLitOn.v);\n  if (NC.win &&'],
  // T7 5090b0d 起 stationGroup 多第三個參數 lm（地標改用 stationSolidLm）：網站的 site、parts 接在它後面，交給 modelLights 的實心材質也照 lm 挑
  ['function stationGroup(buf, lod, lm = false) {', 'function stationGroup(buf, lod, lm, site, parts) { const siteId=site.id;'],
  ['for (const part of lod.drawGroups) {', 'liftPodiumGlass(siteId, parts, pos, nor, index); movePlatforms(site, parts, pos, index); for (const raw of parts) { const part = siteId === "taipei101-landmark-v1" && isWeekly(raw) ? {...raw, nightWeeklyHours:[12,23]} : raw;'],
  ["() => stationGroup(buf, lod, s.set === 'landmarks')", "() => modelLights.group(s, lod, parts => stationGroup(buf, lod, s.set === 'landmarks', s, parts), s.set === 'landmarks' ? stationSolidLm : stationSolid, stationGlass)"],
  ['() => stationGroup(sb, st.near, st.lm)', '() => modelLights.group(st, st.near, parts => stationGroup(sb, st.near, st.lm, st, parts), st.lm ? stationSolidLm : stationSolid, stationGlass)'],
  ['g.userData.bytes = pos.byteLength', 'let detailBytes = 0; if (siteId === "presidential-office") { const geometry=presidentialFacade(THREE,site.at[0]%TILE_M,site.at[1]%TILE_M,lod.origin[2],lod.file.endsWith(".near.bin")); addMesh(g,geometry,stationSolid).name="presidential-facade"; detailBytes=geomBytes(geometry); } g.userData.bytes = detailBytes + pos.byteLength'],
  ['mats.has(o.material)', 'mats.has(modelLights.original(o.material))'],
  // 手機的跟車鏡頭會一直移動。即使每格都超時，也要持續上傳，並先顯示列車所在的地形。
  ['function drainStage() {', 'let lastUploadStep = -Infinity;\nfunction drainStage() {'],
  ['LIMIT.late > 0 && lastDt > 20)', 'LIMIT.late > 0 && lastDt > 20 && performance.now() - lastUploadStep < 50)'],
  ['let kb = 0; while (stageQ.length)', 'lastUploadStep = performance.now(); let kb = 0; while (stageQ.length)'],
  ['hold(t.group); const alive', 'hold(t.group); if (rectDist(view.e, view.n, e0, n0, TILE_M) === 0) t.terrain[1].layers.set(0); const alive'],
  ['const skyDayFS =', 'shadeRainSky(skyMat);\nconst skyDayFS ='],
  ['aeroGroundPatch(sh);', 'aeroGroundPatch(sh); shadeRainGround(sh);'],
  ['};\nconst RHL = createRailHl', '  shadeRainRail(sh);\n};\nconst RHL = createRailHl'],
  ["tm('render', drawFrame);", "tm('render', () => H.drawWeather(drawFrame));"],
  ["loader.load(src, t => {","loader.load(src, async t => { await patchNightTexture(t,u,b);"],
  ['new DataView(treeBuf), n = Math.floor(treeBuf.byteLength / 10 * LIMIT.trees)', 'withTunnelTrees(treeBuf, r.trees, LIMIT.trees), n = T.byteLength / 10'],
  // 路燈不立在隧道裡：T7 f222a01 起路燈在 worker 的 base 工作算（placesWorker 那邊同一套），這兩條是 lampw=0 照舊在主執行緒算的那條路
  ["const rd = base.lamp ? null : await lampRoads;", "const [rd, tunnels] = base.lamp ? [null, null] : await Promise.all([lampRoads, tunnelDetail(url)]);"],
  ["tileLamps(rd.roads, railP(rails), local, lampOpt)", "tileLamps(surfaceRoads(rd.roads, tunnels), railP(rails), local, lampOpt)"],
  ['if (r.roads.n && P28.rd)', "for (const hall of r.heritage||[]) { const mesh=addMesh(g,geom(hall),fieldMaterial,{cast:true});modelLights.bind(mesh,modelHours(hall.id));mesh.name='heritage-'+hall.id;bytes+=geomBytes(mesh.geometry); }\n  if (r.temples?.n) { const m = addMesh(g,geom(r.temples),fieldMaterial,{cast:true}); modelLights.bind(m, []); m.name='temple-halls';bytes+=geomBytes(m.geometry); }\n  if (r.fields?.flat?.n) { const m = addMesh(g, geom(r.fields.flat), fieldFlatMaterial, { cast: false }); m.name = 'campus-fields'; bytes += geomBytes(m.geometry); }\n  if (r.fields?.n) { const m = addMesh(g, geom(r.fields), fieldMaterial, { cast: false }); m.name = 'campus-sports'; bytes += geomBytes(m.geometry); }\n  if (r.roads.n && P28.rd)"],
  ['const roadMat =', 'const fieldMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });\n// 場地面（places.mjs fieldMesh 的 flat）：不寫深度，照網格裡的先後畫，疊著的兩塊面不比深度、不閃（跟平面道路 roadFlatMat 同一套）\nconst fieldFlatMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });\nconst roadMat ='],
];
const placesWorker = [
  ["import { roadRibbons }", "import { placeDetail, tunnelDetail, applyPlaceBuildings, fieldMesh, templeMesh, reviewedTempleMeshes } from '../places.mjs';\nimport { surfaceRoads } from '../tunnel-roads.mjs';\nimport { roadRibbons }"],
  // worker 算路燈（base 工作）：跟主執行緒原本一樣扣掉隧道段
  ["const lampRoads = lamp ? jget(url + 'roads.json', vf?.j).then(r => r.ok ? r.json() : null).catch(() => null) : null;", "const lampRoads = lamp ? jget(url + 'roads.json', vf?.j).then(r => r.ok ? r.json() : null).catch(() => null) : null, lampTunnels = lamp ? tunnelDetail(url) : null;"],
  ["if (rd?.roads) lamps = T('lamps', () => tileLamps(rd.roads, lamp.tracks", "const tunnels = await lampTunnels; if (rd?.roads) lamps = T('lamps', () => tileLamps(surfaceRoads(rd.roads, tunnels), lamp.tracks"],
  ['[tb, bj, sf] =', '[tb, bj, sf, detail] ='],
  ['t.roads = roads.context;', 'roads.roads = surfaceRoads(roads.roads,t.detail?.tunnels); t.roads = roads.context;'],
  ['t = { terrain: new Uint8Array(tb)', 't = { detail, terrain: new Uint8Array(tb)'],
  ['fixLandmarks(bj); await aeroDropBuildings', 'applyPlaceBuildings(bj, detail); fixLandmarks(bj); await aeroDropBuildings'],
  ["const built = T('build'", "const fields = fieldMesh(t.detail, groundAt), temples=templeMesh(t.detail,groundAt),heritage=reviewedTempleMeshes(t.detail,groundAt); const built = T('build'"],
];
// near 的兩種路面模式都要帶回運動場。
// T7 f222a01 起平面路那個出口前面多了 street（tw2 道路線第二包），f9b3907 起改成 streetData（多帶街景四項的 furniture、decks），兩個出口各對一次。
const NEAR_OUT = ['return { buildings: built, roads:', 'return { ...(streetData ? { street: streetData } : {}), buildings: built, roads:'];
const placeJob = src => {
  if (NEAR_OUT.some(o => src.split(o).length !== 2)) throw Error('近景建物出口變更');
  const shop = src.includes('shopfrontsOf(url, vf)])') ? 'shopfrontsOf(url, vf)' : 'shopfrontsOf(url)';
  src = patchPlaces(src, [[shop+'])',shop+', placeDetail(url)])']]);
  return patchPlaces(patchPlaces(src, placesWorker), NEAR_OUT.map(o => [o, o.replace('buildings: built, roads:', 'buildings: built, fields, temples, heritage, trees:t.detail?.tunnels?.trees, roads:')]));
};
const placesFacades = [
  ['color = rgb(isMetal ? (b.style.roofMetal','color = rgb(b.sceneRoof || (isMetal ? (b.style.roofMetal'],
  ["pick(b.style.roofTile || ROOF_TILE, hash(b.key, 'roof'))), part =", "pick(b.style.roofTile || ROOF_TILE, hash(b.key, 'roof')))), part ="],
  ["if (b.type === 'school') return", "if (b.mark === 'mall') return { color: b.color, win: 11, win2: 10, finish: 0, frame: '#78898a', cage: null, bands: true, ac: false, parapet: 0, deck: b.sceneRoof || '#b4b6b0' };\n    if (b.type === 'school') return"],
  ['markName: src.markName, rings:', 'markName: src.markName, sceneRoof: src.sceneRoof, rings:'],
  [': H(0).deck);', ': b.sceneRoof || H(0).deck);'],
];

function patchLand(src) {
  const start = src.indexOf('  if (c > ${LC.cemetery}'), end = src.indexOf(' }',src.indexOf('    return ',start));
  if (start<0 || end<start || !src.slice(start,end).includes('float tomb =')) throw Error('墓地地表著色器已變更');
  return src.slice(0,start) + '  if (c > ${LC.cemetery} - .5 && c < ${LC.cemetery} + .5) return land;' + src.slice(end+2);
}
// 地標輪廓修正（landmark-fix.mjs）：tileData 讀完建物先改型別，buildOne 遇到這些型別交給網站畫
function hook(src, file, pairs) {
  return pairs.reduce((text, [old, replacement]) => {
    if (text.split(old).length !== 2) throw Error(`${file} 地標入口對不到：${old}`);
    return text.replace(old, () => replacement);
  }, src);
}
const packSimpleBuildings = src => "import { simpleBuildingBuffers } from '../simple-building-buffers.mjs';\n" + hook(src, 'tile.worker.js', [
  ["  const pos = [], nor = [], col = [], idx = []; let n = 0;\n  const put = (x, y, z, nx, ny, nz, c, k) => { pos.push(x, z, -y); nor.push(i8(nx), i8(nz), i8(-ny), 0); col.push(Math.round(Math.min(1, c[0] * k) * 255), Math.round(Math.min(1, c[1] * k) * 255), Math.round(Math.min(1, c[2] * k) * 255), 255); return n++; };\n", "  const buffers = simpleBuildingBuffers(list, i8), { nor, col, idx } = buffers;\n  let n = 0;\n  const put = (x, y, z, nx, ny, nz, c, k) => buffers.put(n++, x, y, z, nx, ny, nz, c, k);\n"],
  ["  return { pos: new Float32Array(pos), nor: new Int8Array(nor), col: new Uint8Array(col), idx: n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx), n, count: list.length };", "  return buffers.finish(n);"],
]);
function removeNearHeight(src) {
  const old = ", h: grid.h, ms: performance.now() - t0, ph }";
  if (src.split(old).length !== 3) throw Error('近景兩種道路輸出的高度格對不到');
  return src.replaceAll(old, ", ms: performance.now() - t0, ph }");
}
const patchLandmarksTile = src => hook(src, 'tile.worker.js', [
  ["const grid = T('grid', () => buildGrid(decodeTerrain(t.terrain))), err = rtin", "const { grid, height } = T('grid', () => {\n      const terrain = decodeTerrain(t.terrain), grid = buildGrid(terrain);\n      return { grid, height: compactHeight ? packHeightGrid(terrain, grid.h) : grid.h };\n    }), err = rtin"],
  ["return { lods, simple, simpleLo, h: grid.h,", "return { lods, simple, simpleLo, h: height,"],
  ["async function tileData(url, ph = null, vf = {}, rn = 0)", "async function tileData(url, ph = null, vf = {}, rn = 0, retainForNear = true)"],
  ["await aeroDropBuildings(url, bj, vf); cache.set(key, t);", "await aeroDropBuildings(url, bj, vf); if (!retainForNear) return t; cache.set(key, t);"],
  ["const jobs = {", "const jobs = {\n  mask: ({ buffer }) => decodeMask(buffer),"],
  ["async base({ url, lo = 0,", "async base({ url, compactHeight = false, retainForNear = true, lo = 0,"],
  ["const t0 = performance.now(), t = await tileData(url, ph, vf, rn);", "const t0 = performance.now(), t = await tileData(url, ph, vf, rn, retainForNear);"],
  ["import { roadRibbons } from '../road-ribbons.mjs';", "import { roadRibbons } from '../road-ribbons.mjs';\nimport { fixLandmarks } from '../landmark-fix.mjs';"],
  ['await aeroDropBuildings(url, bj', 'fixLandmarks(bj); await aeroDropBuildings(url, bj'],
]);
// 街景四項的站牌、候車亭、郵筒有來源，網站多畫的推估路邊機車（App 沒有）跟它們重疊時拿掉機車（street-clear.mjs）
const patchStreetClear = src => hook(src, 'tile.worker.js', [
  ["import { fixLandmarks } from '../landmark-fix.mjs';", "import { fixLandmarks } from '../landmark-fix.mjs';\nimport { clearMoto } from '../street-clear.mjs';"],
  ['const streetData = furniture?.length || decks?.length ? { ...street, furniture, decks } : street;',
    'const streetData = furniture?.length || decks?.length ? { ...street, ...(street?.moto && furniture?.length ? { moto: clearMoto(street.moto, furniture, TW2) } : {}), furniture, decks } : street;'],
]);
const pageBuildingVertices = src => "import { appendBuildingVertex, finishBuildingChunk } from '../building-vertex-pages.mjs';\n" + hook(src, 'buildings.worker.js', [
  ['const d = out.data, n0 = out.n; for (let q = n0 - 1; q >= n0 - 6 && q >= 0; q--) { const o = q * STRIDE; let k = 0; while (k < STRIDE && d[o + k] === V[k]) k++; if (k === STRIDE) { out.index.push(q); return; } }\n    for (let k = 0; k < STRIDE; k++) d.push(V[k]); out.index.push(n0); out.n++;', 'appendBuildingVertex(out, V, packChunk);'],
  ['{ data: [], index: [], n: 0, count: 0 }', '{ data: null, used: 0, pages: [], index: [], n: 0, count: 0 }'],
  ['const packed = packChunk(c);', 'const packed = finishBuildingChunk(c, packChunk);'],
]);
const patchLandmarksBuildings = src => hook(src, 'buildings.worker.js', [
  ["import { cvsCode } from './shared/cvs-look.mjs';", "import { cvsCode } from './shared/cvs-look.mjs';\nimport { LANDMARK_TYPES, buildLandmark } from '../landmark-fix.mjs';"],
  ['function buildOne(b) {', 'function buildOne(b) {\n    if (LANDMARK_TYPES.has(b.type)) return buildLandmark(b, { quad, tri, box, vert, rgb, shade, THREE, Z4, WHITE, P_DECK, P_TILE, P_PLAIN });'],
]);

// tw2 開關：主執行緒讀網站交給 engine 的參數（H.params，網址 ?ls.tw2=…），worker 沒有 host、照讀自己的網址（上面 Worker 那條帶過去）
// 物件裡的註解 esbuild 會留著，而 engine/ 會進公開快照：「// 第 N 輪（…）」括號裡上游記的採用紀錄整段拿掉
const dropRoundNotes = src => {
  const re = /(\/\/ 第 \d+ 輪)（[^）\n]*）/g, n = src.match(re)?.length ?? 0;
  if (n < 1) throw Error('shared/tw2.mjs 對不到「// 第 N 輪（…）」註解，上游改寫法了要重看');
  return src.replace(re, '$1');
};
// 街景試作項（street-furniture10.mjs 的 trialNames）上游預設不開；網站只把已烘進 R2 圖磚、App 也在畫的這四項加進預設，
// 之後 trialNames 再多的試作項照上游預設關著。要再加一項就改這份清單。
const STREET_ADOPTED = ['railpanel', 'busflag', 'stoproof', 'postbox'];
const adoptStreet = src => {
  const names = show(WEB + '/shared/street-furniture10.mjs').toString('utf8');
  for (const k of STREET_ADOPTED) if (!new RegExp(`\\b${k}:`).test(names)) throw Error(`street-furniture10.mjs 的 trialNames 沒有 ${k}，上游改名了要重看`);
  return hook(src, 'shared/tw2.mjs', [
    ["export const TW2_ADOPTED = TW2_ALL.filter(k => k !== 'mtree' && !Object.hasOwn(trialNames, k));",
      `export const TW2_ADOPTED = TW2_ALL.filter(k => k !== 'mtree' && (!Object.hasOwn(trialNames, k) || ${JSON.stringify(STREET_ADOPTED)}.includes(k)));`],
  ]);
};
// 河床接縫甲方案（T7 combo1203 起 fx3.mjs 的 RBT，網址 rbt=1 才開）：跟 tw2 一樣改讀網站交給 engine 的參數（?ls.rbt=1）。來源沒有 rbt 開關（T7 landscape/web 還沒採用）就原樣不動
const patchFx3Rbt = src => !src.includes("get('rbt')") ? src : hook(src, 'shared/fx3.mjs', [
  ["const RBT = new URLSearchParams(globalThis.location?.search || '').get('rbt') === '1';",
    "const RBT = new URLSearchParams(globalThis.__LANDSCAPE_HOST__ ? '?' + globalThis.__LANDSCAPE_HOST__.params : globalThis.location?.search || '').get('rbt') === '1';"],
]);
const patchTw2 = src => dropRoundNotes(adoptStreet(hook(src, 'shared/tw2.mjs', [
  ["export const TW2 = parseTw2(globalThis.location?.search || '');", "export const TW2 = parseTw2(globalThis.__LANDSCAPE_HOST__ ? '?' + globalThis.__LANDSCAPE_HOST__.params : globalThis.location?.search || '');"],
])));
const patchTileBody = src => "import { readTileResponse, readTileBuffer } from '../../tile-body.mjs';\n" + hook(src, 'shared/fetch-v.mjs', [
  ["const NULL_BODY = new Set([101, 204, 205, 304]);\nexport async function fetchI(u, init) {\n  const ac = new AbortController(); let tm = 0; const arm = () => { clearTimeout(tm); tm = setTimeout(() => ac.abort(Error(`${u} ${STALL.ms / 1e3} 秒沒有進度`)), STALL.ms); }; arm();\n  try { const r = await fetch(u, { ...init, signal: ac.signal }), rd = r.body?.getReader(), parts = []; let n = 0;\n    if (rd) for (;;) { arm(); const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.byteLength; }\n    const buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.byteLength; }\n    return new Response(NULL_BODY.has(r.status) ? null : buf, { status: r.status, statusText: r.statusText, headers: r.headers });\n  } finally { clearTimeout(tm); } }\n", "export function fetchI(u, init) { return readTileResponse(u, init, STALL.ms); }\n"],
  ["export async function fetchV(u, spec, n = 0, st = null) { const r = await fetchI(vurl(u, spec, n)); if (!r.ok) throw Error(u + ' ' + r.status); return checkBuf(u, await r.arrayBuffer(), spec, st); }", "export async function fetchV(u, spec, n = 0, st = null) {\n  const { response, length, buffer } = await readTileBuffer(vurl(u, spec, n), spec.bytes, STALL.ms);\n  if (!response.ok) throw Error(u + \" \" + response.status);\n  if (spec.bytes != null && length !== spec.bytes) throw Error(`${u} 長度 ${length}，應為 ${spec.bytes}`);\n  return checkBuf(u, buffer, spec, st);\n}"],
]);
// 只有網站先用的圖磚多一層資料夾（web-tiles.mjs），共用索引要從上兩層找
const patchTileRoot = (src, file, want) => {
  const old = "url.replace(/[^/]+\\/$/, '')", n = src.split(old).length - 1;
  if (n !== want) throw Error(`${file} 找共用索引的地方有 ${n} 處，應為 ${want}`);
  // 店面表每一格都有，網站專用資料夾裡的格不用查總表
  return src.replaceAll(old, "url.replace(/(?:web-[^/]+\\/)?[^/]+\\/$/, '')").replace("if (!idx || !idx.has(id)) return null;", "if (!idx || !(idx.has(id) || url.includes('/web-'))) return null;");
};
const patchBloom = src => hook(src, 'shared/night-bloom.mjs', [
  ["  return {\n", "  let warming = false;\n  return {\n    warm(draw) {\n      warming = true;\n      try { draw(); } finally { warming = false; }\n    },\n"],
  ["renderer.getDrawingBufferSize(size);", "if (warming) size.set(16, 16); else renderer.getDrawingBufferSize(size);"],
  ["pass(comp, null);", "if (warming) {\n        const scissor = renderer.getScissor(new THREE.Vector4()), test = renderer.getScissorTest();\n        try {\n          renderer.setScissor(0, 0, 0, 0);\n          renderer.setScissorTest(true);\n          pass(comp, null);\n        } finally {\n          renderer.setScissor(scissor);\n          renderer.setScissorTest(test);\n        }\n      } else pass(comp, null);"],
  ["  const quad = new THREE.Mesh(", "  main.landscapeColorResolveOnly = true;\n  const quad = new THREE.Mesh("],
  ["type: THREE.HalfFloatType, samples: 4", "type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false"],
]);
// 樹的分格與陰影的對齊都在網站主線維護。比對 esbuild 重印後的入口，保留來源版本原有的手機樹形。
const patchTreeShadows = src => {
  const shadowStart = src.includes('const RIDE_SHD = ') ? 'const RIDE_SHD = ' : 'function updateShadow(now) {';
  return hook(src, 'main.js', [
    ['      const m = t.near.treeMesh, here = w.d === 0;\n      m.geometry = here ? ', `      // 電腦：每一格近景都畫全部的樹、一律用同一款樹形。以前只有畫面中心那格是「全部＋精細樹形」、其他格只畫一半，
      // 跟車一跨過圖磚邊界，整格的樹就突然少一半或多一倍、樹形也換掉，跟車時看起來像樹一直重畫（12-10）。
      // 總頂點數差不多（中心 240 頂點×全部＋其餘 60×一半 → 全部 60×全部）；離鏡頭 180 m 內另有近樹那套接手細節。
      // 手機原樣：本來就只有一款樹形，棵數要不要跟著改等 A54 量過再說。
      const m = t.near.treeMesh, here = w.d === 0 || !coarse, fine = w.d === 0 && coarse;
      m.geometry = fine ? `],
    [shadowStart, `const shdM = new THREE.Matrix4(), shdO = new THREE.Vector3(), shdX = new THREE.Vector3(), shdY = new THREE.Vector3(), shdZ = new THREE.Vector3(), shdP = new THREE.Vector3();
` + shadowStart],
    ['  sun.target.position.set(tx, ty, tz);\n  sun.position.set(tx, ty, tz).addScaledVector(lightDir, 4e3);', `  // 陰影範圍跟著鏡頭挪時，中心在光線座標系對齊貼圖的一格（2R／貼圖邊長）：不動的樹與房屋每次重畫都落在同一格，
  // 陰影邊緣不會每挪一次就換一種鋸齒（跟車時約每 0.8 秒挪一次、每次 10～24 m，一格只有 0.29 m）。
  // 基底跟 three 的陰影相機 lookAt 同一套算法；沿光線那一軸不必對齊（只改深度、不改貼圖格）。
  shdM.lookAt(lightDir, shdO, c.up).extractBasis(shdX, shdY, shdZ);
  const cell = 2 * R / sun.shadow.mapSize.x, at = shdP.set(tx, ty, tz), ax = Math.round(at.dot(shdX) / cell) * cell, ay = Math.round(at.dot(shdY) / cell) * cell, az = at.dot(shdZ);
  at.copy(shdX).multiplyScalar(ax).addScaledVector(shdY, ay).addScaledVector(shdZ, az);
  sun.target.position.copy(at);
  sun.position.copy(at).addScaledVector(lightDir, 4e3);`],
  ]);
};
const patched = new Map([
  // 夜樹使用遮罩圖片頂列起算的 R 值，還原 DataTexture 由底列開始的儲存順序。
  ...(FILES.some(([, to]) => to === 'shared/nighttree.mjs') ? [['shared/nighttree.mjs', hook(show(WEB + '/shared/nighttree.mjs').toString('utf8'), 'shared/nighttree.mjs', [
    ["const w = img.width, h = img.height;", "const w = img.width, h = img.height;\n  if (img.data instanceof Uint8Array) {\n    const channels = img.data.length / (w * h), r = new Uint8Array(w * h);\n    for (let y = 0; y < h; y++) {\n      const row = (h - 1 - y) * w * channels;\n      for (let x = 0; x < w; x++) r[y * w + x] = img.data[row + x * channels];\n    }\n    return { r, w, h };\n  }"],
  ])]] : []),
  // 外牆圖集的中繼畫布複製後即可釋放；接觸陰影只取純白遮罩的紅色通道。
  ['tw-facade.js', hook(show(WEB + '/tw-facade.js').toString('utf8'), 'tw-facade.js', [
    ["  const t = new THREE.DataArrayTexture(out, cw, ch, n);", "  canvas.width = 0;\n  const t = new THREE.DataArrayTexture(out, cw, ch, n);"],
    ["fin.forEach((f, i) => c.drawImage(f, i * fs, 0));", "fin.forEach((f, i) => { c.drawImage(f, i * fs, 0); f.width = 0; });"],
  ])],
  ['shared/fx2.mjs', hook(show(WEB + '/shared/fx2.mjs').toString('utf8'), 'shared/fx2.mjs', [
    ["const LAYER = 7, mk = () => new THREE.WebGLRenderTarget(size, size, { depthBuffer: true,", "const LAYER = 7, mk = () => new THREE.WebGLRenderTarget(size, size, { format: THREE.RedFormat, depthBuffer: false,"],
  ])],
  ['shared/rail-hl.mjs', hook(show(WEB + '/shared/rail-hl.mjs').toString('utf8'), 'shared/rail-hl.mjs', [
    ["createRailHl({ params, DATA, index,", "createRailHl({ params, tileUrl, index,"],
    ["jget(DATA + id + '/rails.json', jv?.(id))", "jget(tileUrl(id) + 'rails.json', jv?.(id))"],
    ["['afr_sched', '', '#B03A2E'],", "['afr_sched', '', '#B03A2E'], ['tsc_sched', '', '#B07A2E'],"],
  ])],
  ['integration/airports-worker.js', patchTileRoot(show(WEB + '/integration/airports-worker.js').toString('utf8'), 'integration/airports-worker.js', 1)],
  ['shared/fetch-v.mjs', patchTileBody(show(WEB + '/shared/fetch-v.mjs').toString('utf8'))],
  ['shared/night-bloom.mjs', patchBloom(show(WEB + '/shared/night-bloom.mjs').toString('utf8'))],
  ['shared/fx3.mjs', patchFx3Rbt(patchLand(show(WEB + '/shared/fx3.mjs').toString('utf8')))],
  ['shared/tw2.mjs', patchTw2(show(WEB + '/shared/tw2.mjs').toString('utf8'))],
  ['buildings.worker.js', pageBuildingVertices(patchLandmarksBuildings(patchPlaces(show(WEB + '/buildings.worker.js').toString('utf8'), placesFacades)))],
  ['main.js', "import { compactHeightAt } from \"../height-grid.mjs\";\n" + "import { tileWorkerPool } from '../opening-tile-workers.mjs';\nimport { webTiles } from '../web-tiles.mjs';\nimport { createOpeningFarLoads } from '../opening-far-loads.mjs';\nimport { presidentialFacade } from '../presidential-facade.mjs';\nimport { liftPodiumGlass } from '../landmark-fix.mjs';\nimport { createModelLights } from '../model-lights.mjs';\nimport { modelHours } from '../../rail-3d/environment/model-hours.js';\nimport { shadeRainGround, shadeRainRail, shadeRainSky, weatherBudget } from '../follow-rain.mjs';\nimport { mayPatchNightMask, patchNightTexture } from '../night-tunnels.mjs';\nimport { tunnelDetail } from '../places.mjs';\nimport { surfaceRoads, withTunnelTrees } from '../tunnel-roads.mjs';\nimport { movePlatforms, patchRails } from '../rail-patch.mjs';\n" + patchPlaces(patchMain(show(WEB + '/main.js').toString('utf8')), placesMain)],
  ['tile.worker.js', "import { decodeMask } from '../mask-texture.mjs';\nimport { packHeightGrid } from '../height-grid.mjs';\n" + packSimpleBuildings(placeJob(patchStreetClear(patchLandmarksTile(removeNearHeight(patchRoads(patchTileRoot(show(WEB + '/tile.worker.js').toString('utf8'), 'tile.worker.js', 2)))))))],
]);
if (existsSync(OUT)) rmSync(OUT, { recursive: true });
let bytesIn = 0;
for (const [from, to] of FILES) {
  let buf = show(from); bytesIn += buf.length;
  const dest = path.join(OUT, to); mkdirSync(path.dirname(dest), { recursive: true });
  if (to === 'vendor/three.module.js') buf = Buffer.from(hook(buf.toString('utf8'), to, [
    ["\t\tif ( renderTarget.depthTexture && ! renderTargetProperties.__autoAllocateDepthBuffer ) {", "\t\tif ( renderTarget.landscapeColorResolveOnly === true && renderTarget.samples > 0 && ! renderTarget.resolveDepthBuffer && ! renderTarget.depthTexture &&\n\t\t\t! renderTarget.stencilBuffer && ! isCube && ! useMultisampledRTT( renderTarget ) ) {\n\n\t\t\tstate.bindFramebuffer( _gl.FRAMEBUFFER, null );\n\t\t\treturn;\n\n\t\t}\n\n\t\tif ( renderTarget.depthTexture && ! renderTargetProperties.__autoAllocateDepthBuffer ) {"],
  ]));
  if (/\.(m?js)$/.test(to) && !to.startsWith('vendor/')) {
    const src = patched.get(to) ?? buf.toString('utf8');
    const r = await transform(src, { loader: 'js', format: undefined, target: 'esnext', legalComments: 'none', charset: 'utf8' });
    buf = Buffer.from(patchLandscapeCoast(to, to === 'main.js' ? patchTreeShadows(r.code) : r.code), 'utf8');
  }
  writeFileSync(dest, buf);
}
// 在海岸、樹影補丁之後重套山坡植被、道路邊坡和天際線。早期的來源沒有近景樹冠模組。
// 僅套用到剛產生的 engine/，不動暫存區。來源變動對不到時讓同步失敗。
const scenery = path.join(ROOT, 'scripts', 'landscape_scenery.patch');
const skipTree2 = existsSync(path.join(OUT, 'shared/tree2.mjs')) ? [] : ['--exclude=landscape-web/engine/shared/tree2.mjs'];
execFileSync('git', ['apply', '--no-index', '--whitespace=error-all', ...skipTree2, scenery], {cwd: ROOT});
// 晨昏與近景樹木沿用前一步的天際線及樹冠篩選，套完再檢查所有相對 import。
const twilight = path.join(ROOT, 'scripts', 'landscape_twilight.patch');
execFileSync('git', ['apply', '--no-index', '--whitespace=error-all', twilight], {cwd: ROOT});
// 房子、地形、遠景只畫看得到的那幾段（chunk-cull.mjs），要在前面的改動都套完之後套。
execFileSync('git', ['apply', '--no-index', '--whitespace=error-all', path.join(ROOT, 'scripts', 'landscape_cull.patch')], {cwd: ROOT});
const bytesOut = FILES.reduce((sum, [, to]) => sum + readFileSync(path.join(OUT, to)).length, 0);
// 上游新 import 一支沒同步的模組（例如 ride/、trains/）時，上面的補丁照樣全對到，網站卻整個引擎載不起來：每條相對 import 都要找得到檔
const missing = [];
for (const [, to] of FILES) {
  if (!/\.(m?js)$/.test(to) || to.startsWith('vendor/')) continue;
  const file = path.join(OUT, to), src = readFileSync(file, 'utf8');
  for (const [, spec] of src.matchAll(/(?:\bfrom|\bimport\s*\(?)\s*["'](\.{1,2}\/[^"'?]+)["']/g))
    if (!existsSync(path.resolve(path.dirname(file), spec))) missing.push(`${to} → ${spec}`);
}
if (missing.length) throw Error('engine 有 import 指到沒同步的檔（加進 FILES，或在 PATCHES 換成 host-stubs.js 的替身）：\n' + missing.join('\n'));
const webHash = WEB_DIR ? FILES.filter(([from]) => inWeb(from)).reduce((h, [from]) => h.update(from + '\0').update(show(from)), createHash('sha256')).digest('hex') : null;
const stamp = { source: 'landscape/web（全台地景工作區）', commit: sha, ...(WEB_DIR ? { webDir: path.relative(W, WEB_DIR), webSha256: webHash } : {}), files: FILES.length, syncedAt: new Date().toISOString() };
writeFileSync(path.join(OUT, 'SOURCE.json'), JSON.stringify(stamp, null, 2) + '\n');
console.log(`landscape-web/engine：${FILES.length} 個檔，來源 ${WEB_DIR ? WEB_DIR + `（${webHash.slice(0, 12)}）＋ ` : ''}${sha.slice(0, 7)}，${(bytesIn / 1024).toFixed(0)} KB → ${(bytesOut / 1024).toFixed(0)} KB`);
