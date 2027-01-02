// 開列車：車停妥時有沒有對到月台。不開瀏覽器，直接執行車窗頁自己的程式，把每一站的月台真的蓋出來再量。
// 用法：node scripts/check_drive_platforms.mjs                 94 個方向每一站，長、短、一般三種車長各停一次
//       node scripts/check_drive_platforms.mjs tra-yilan mrt-R  只量線別代號開頭是這些字的方向
//       全部跑一次約 8 分鐘。加 --part 1/2 只跑其中一份；加 --csv 檔名 把每一站每種車長的數字寫成表；加 --list 把沒過的每一站都印出來
// 量四件事：前後（整列車在不在月台範圍裡）、左右（車門口到月台邊的縫）、高低（月台面與車門檻）、側別（開門那側有沒有月台）。
// 月台取自畫出來的網格：每 0.5 公尺切一刀，找朝上的面，不看停車點表也不看月台資料寫的長度。
// 停車點取自遊戲實際用的那一個：照 drive/core/journey.js 組網址與行程，交給車窗頁自己的時鐘算停在哪。
// 列車照車外視角的車身：每節長寬、門的位置、門檻高，擺法同 outside/own.mjs。
// 有一項沒過，離開碼就是 1。門檻與理由寫在 LIMIT。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), require = createRequire(import.meta.url);
const { transformSync } = require('esbuild');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8'), load = (f) => import(pathToFileURL(path.join(ROOT, f)).href);

const LIMIT = {
  // 車頭或車尾探出月台：放得下的時候就不該探出去。車鉤與連結面各約半公尺，加上每 0.5 公尺切一刀的誤差
  out: 1.5,
  // 車門口的縫：負的就是月台切進車身。直線上捷運多半 0.07～0.25、台鐵 0.33，再留 0.1 給彎道；超過 0.45 一步跨不過去
  gap: [0, 0.45],
  // 月台面比門檻高會擋到門，留 5 公分；多數站低 5～10 公分，低超過 20 公分就看得出要往下踩一階
  step: [-0.2, 0.05],
  // 車比月台長的時候不可能整列在裡面，月台就要整段用上。停點表在前端留 3 公尺，再加切刀的誤差
  idle: 5,
  // 遊戲量「停準」的那一點，跟車窗頁真的停的地方
  game: 0.5,
  // 同一站進站與開出去兩個場景差多少：側別、前後（公尺）、縫、高低。月台鋪面一格 2.5 公尺，兩個場景的格子起點不同，兩端本來就會差不到一格
  jump: [0, 2.5, 0.1, 0.05],
};

// 真的月台本來就比車短的站，月台整段用上就算對。長度是 OpenStreetMap 上的月台多邊形（2026-12-21 的檔）沿軌道量的
const SHORT = { 'tra-shalun/長榮大學': 94, 'tra-shalun/沙崙': 115, 'tra-shalun/中洲': 133 };

// ---- 車窗頁 ----
const folder = (id) => (id.startsWith('tra-') ? 'tra/' : id.startsWith('mrt-') ? '' : 'all/'), HOST = 'http://ride.test/ride/';
class Picture { width = 4; height = 4; naturalWidth = 4; naturalHeight = 4; set src(v) { this.url = v; queueMicrotask(() => this.onload?.()); } get src() { return this.url; } async decode() {} addEventListener(k, f) { if (k === 'load') this.onload = f; } }
// 畫布只要能呼叫就好，月台的形狀跟貼圖無關
const flat = () => ({ addColorStop() {} }), pixels = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(4) });   // 只給一個像素，灑雜點的迴圈才不會空轉
const brush = () => ({ canvas: {}, ...Object.fromEntries('save restore scale rotate translate transform setTransform resetTransform clearRect fillRect strokeRect beginPath fill stroke clip fillText strokeText drawImage putImageData setLineDash closePath moveTo lineTo quadraticCurveTo bezierCurveTo arcTo rect roundRect arc ellipse drawFocusIfNeeded reset'.split(' ').map((k) => [k, () => {}])),
  getTransform: () => ({ a: 1, d: 1, e: 0, f: 0, b: 0, c: 0, translate() { return this; } }), measureText: () => ({ width: 10 }), getLineDash: () => [], isPointInPath: () => false, createLinearGradient: flat, createRadialGradient: flat, createConicGradient: flat, createPattern: flat,
  createImageData: (w, h) => pixels(w, h ?? w), getImageData: (x, y, w, h) => pixels(w, h) });
const element = () => { const c = { style: {}, width: 1, height: 1, append() {}, appendChild() {}, setAttribute() {}, classList: { add() {}, remove() {} }, addEventListener() {} }, g = brush(); c.getContext = () => g; return c; };
function sandbox(search) {
  const nothing = () => {}, w = { URL, URLSearchParams, performance, TextDecoder, TextEncoder, queueMicrotask, Image: Picture, navigator: {}, Event: class {}, innerWidth: 1440, innerHeight: 900, devicePixelRatio: 1,
    console: { ...console, log: nothing, warn: nothing }, history: { replaceState: nothing }, setTimeout: nothing, clearTimeout: nothing, setInterval: nothing, clearInterval: nothing, requestAnimationFrame: nothing, addEventListener: nothing,
    fetch: () => new Promise(nothing), matchMedia: () => ({ matches: false, addEventListener: nothing }), trip23: { legs: [], scale23: 0 },
    location: { search, pathname: '/ride/', href: `${HOST}view/${search}`, replace: nothing },
    document: { baseURI: `${HOST}runtime/`, currentScript: null, scripts: [], documentElement: { classList: { add: nothing }, style: { setProperty: nothing } }, body: element(), head: element(),
      createElement: element, getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: nothing } };
  w.window = w.self = w.globalThis = w;
  w.import90 = (url) => load(String(url).replace(new URL(HOST).origin, '').slice(1));
  return vm.createContext(w);
}
// 車窗頁分出去的模組（線形、行程、站體）跑在外面，讓它們讀到現在這一頁
let page = null;
for (const k of ['document', 'location', 'Image', 'stop90', 'rideRoutes', 'tainanGround', 'catalog', 'rideDoors', 'st92doors', 'RailCrowd135', 'devicePixelRatio']) Object.defineProperty(globalThis, k, { configurable: true, get: () => page?.w[k], set: (v) => { if (page) page.w[k] = v; } });
Object.defineProperty(globalThis, 'window', { configurable: true, get: () => page?.w });

// 車包整份執行到開機前一行，留下排站間、放軌道、放月台、蓋月台的函式。函式名是壓過的，靠前後文認
const packs = new Map();
function pack(file) {
  if (packs.has(file)) return packs.get(file);
  // 環狀線的車包在呼叫線形函式時另外套用了疊式高架剖面，測試須走完整呼叫。
  const source = read(file);
  const stacked = source.match(/(\(function stackedY\([\s\S]*?\}\)\()n,([\w$]+)\(n,f,h\),f,h,(\[\[.*?\]\],\[\[.*?\]\])\)/);
  const lines = transformSync(source, { charset: 'utf8', legalComments: 'none' }).code.split('\n');
  const line = (re, from = 0) => { const i = lines.findIndex((l, k) => k >= from && re.test(l)); if (i < 0) throw Error(`車包 ${file} 的結構改變，找不到 ${re}`); return i; };
  const owner = (i) => { while (!/^\s*(?:async )?function [\w$]+\(/.test(lines[i])) i--; return lines[i].match(/function ([\w$]+)/)[1]; };
  const boot = line(/(?:let|,) n = .*L\$90\)/), phys = line(/\.railPhysical\)|part\$23\.physical\)/, boot);
  const names = {
    make: lines[boot].match(/([\w$]+)\((?:part\$23\.route|[\w$]+), L\$90\)/)[1], rail: lines[phys].match(/= ([\w$]+)\(/)[1],
    station: lines[line(/layerFix = /, phys)].match(/, ([\w$]+)\([\w$]+\);\s*$/)[1], place: owner(line(/\.nearLowPortal = /)), site: owner(line(/^\s*globalThis\.b90\?\.begin\?\.\(/)),
  };
  // 地面與街道（scripts/check_ride_gate_clearance.mjs 用）：有街廓的線別表、只鋪地面與馬路的函式、平交道標誌表。不是每個車包都有
  const pick = (re) => { for (const l of lines) { const m = l.match(re); if (m) return m.slice(1); } return []; }, [town, land] = pick(/if \(!([\w$]+)\[globalThis\.summary45\.id\]\) return ([\w$]+)\(/), [marks] = pick(/\.markers129 = ([\w$]+)\[/);
  if (land && marks) Object.assign(names, { town, land, marks });
  const start = line(/^\s*var [\w$]+ = \(\w+\) => document\.getElementById\(\w+\), [\w$]+ = window\.catalog, /);
  if (stacked) {
    if (names.place !== stacked[2]) throw Error('環狀線線形函式不符');
    names.place = `(t,x,y) => ${stacked[1]}t,${names.place}(t,x,y),x,y,${stacked[3]})`;
  }
  lines[start] = `globalThis.pack90 = { ${Object.entries(names).map((e) => e.join(': ')).join(', ')} }; return;\n${lines[start]}`;
  packs.set(file, lines.join('\n'));
  return packs.get(file);
}

const { around, dress, lay } = await load('ride/tra/runtime/trip/joint.mjs');
const compilers = { 'tra/': (await load('ride/tra/runtime/trip/c15m-model.mjs')).compile, 'all/': (await load('ride/all/runtime/trip/c15m-model.mjs')).compile };
/** 開一頁車窗。url 是遊戲組好的網址，plan 是交給 trip23 的行程（台鐵與林鐵才有） */
function open(url, plan, { lineEnds = false } = {}) {
  const input = new URL(url, HOST).searchParams, id = input.get('line'), dir = folder(id), base = `ride/${dir}runtime/`, w = sandbox(`?line=${id}&stop=0`);
  const run = (code, filename) => vm.runInContext(code, w, { filename });
  const script = (f) => { const src = `${HOST}${dir}runtime/${f}`; w.document.currentScript = { src }; w.document.scripts.push({ src }); run(read(base + f).replace(/\bimport\(/g, 'import90('), f); };
  run(read(`ride/${dir}routes.js`), 'routes.js');
  const { shared, settings, routes } = w.rideRoutes, group = id.slice(0, -2), key = dir ? [`${id}-${input.get('unit')}`, id].find((k) => routes[k]) : group;
  w.location.search = `?${new URLSearchParams({ ...shared, ...settings[key], ...Object.fromEntries(input) })}`;
  page = { w };
  if (dir === 'tra/') for (const f of ['joints', 'yards-map', 'view']) run(read(`ride/tra/${f}.js`), f);
  for (const f of ['catalog', 'speed59', 'modules/running-time/run90', ...(dir === 'all/' ? ['modules/running-time/run92'] : []), 'modules/dwell/dwell93', 'modules/intervals/dwell94']) script(`${f}.js`);
  for (const f of routes[key].preload) if (!/modules\/(houses|ground|rivers)\//.test(f)) script(f.replace('{line}', id));   // 房屋、地面與河不影響月台，檔案又大
  if (/^(afr|tsc)-/.test(id)) script('modules/stopping/afr-berth.js');
  if (id.startsWith('tsc-')) script('modules/stations/sugar.js');
  // 同 ride/tra/view.js。地面站的線形、鄰股和月台各有自己的覆寫。
  const surface = dir === 'tra/' && input.get('tainan') === 'ground';
  if (surface) { w.document.baseURI = HOST + 'tra/runtime/'; script('ground/tainan.js'); }
  if (lineEnds) {
    // 測試環境只省略大型地景。不可替實際車包補載它沒有宣告的止衝擋。
    const mod = '../../runtime/modules/ground/line-ends.js';
    if (dir === 'tra/' && !routes[key].preload.includes(mod)) throw Error(id + ' 未預載站端軌道與止衝擋');
    script(mod);
  }
  const lines = new Map(), line = (x) => {   // 每條線的線形與股道；跨線的行程要載兩條
    if (!lines.has(x)) { for (const f of ['modules/curves/data/js/', 'lines/', 'physical/']) script((surface && /^tra-west-south-[ab]$/.test(x) ? 'ground/' + (f.startsWith('modules/') ? 'curves/' : f) : f) + x + '.js'); const row = w.catalog.find((r) => r.id === x); row.p = w.railPath; lines.set(x, { row, rails: w.railPhysical }); }
    return lines.get(x);
  };
  const { row } = line(id);
  run(read('ride/runtime/modules/signals/crossovers.js'), 'crossovers');
  if (/^(mrt|krtc-K|tymc)/.test(id)) run(read('ride/runtime/modules/tunnel/metro.js'), 'metro-tunnel');
  run(pack(`ride/${dir}packs/${routes[key].pack}.js`), 'pack');
  if (w.stop90 && 'own' in w.stop90) w.stop90.own = plan?.len;   // 同 c15m-ride.mjs 的 install()
  const K = w.pack90, legs = plan ? compilers[dir](plan, w.catalog, new URLSearchParams(w.location.search)).legs : row.stations.slice(1).map((_, leg) => ({ line: id, leg }));
  let three = null; const wrap = w.stn91;
  if (wrap) run(read('ride/runtime/modules/people/cast.js'), 'cast.js');   // 另外做的站體要用候車的人
  if (wrap) w.stn91 = (T, ...a) => { three = T; return wrap(T, ...a); };
  /** 第 i 段站間：線形、月台資料與停車點 */
  function trip(i) {
    const { row, rails } = line(legs[i].line), t = K.make(row, legs[i].leg), tra = dir === 'tra/', ends = tra ? around(w.rideRoutes.joints, legs, i) : {};   // 順序同 c15m-ride.mjs 的 bind()
    t.scene23 = ends.id || `${legs[i].line}/${legs[i].leg}`;
    if (tra) lay(t, ends);
    K.rail(t, { ...rails }); K.station(t);
    if (tra) dress(t, ends, legs[i].seat);
    K.place(t, ...t.position(0));
    const l = plan && legs[i];
    if (l) Object.assign(t, { clock: l.clock, duration: l.run, s90a: l.A, s90b: l.B, reverse23: l.reverse, stopA: l.A, stopB: l.B }); else Object.assign(t, { stopA: t.clock(0).s, stopB: t.clock(t.duration).s });
    return t;
  }
  /** 把這一段兩頭的月台蓋出來，回傳 [起站, 到站] 看得見的物件 */
  async function build(t, { detail = false, rails = false } = {}) {
    if (detail && !w.deckProbe) {
      w.THREE6 = await load('ride/runtime/three.js');
      run(read('ride/runtime/modules/station/branch.js'), 'branch');
      const before = read('ride/runtime/modules/station/ride-st6.js').split('  const ready = import(');
      if (before.length !== 2) throw Error('無法取得車站細節程式');
      run(before[0] + '  T = window.THREE6; window.deckProbe = { build, jobs, leave }; })();', 'st6');
    }
    const T = w.THREE6 ?? await load('ride/runtime/three.js');
    const scene = new T.Scene(), list = scene.children;
    if (detail) { w.deckProbe.leave(); w.core90 = { trip: t }; w.lean90 = { scene }; }
    const draw = K.site(scene, t);
    if (rails) return { list, draw };
    const halves = [[], []], near = (o) => end(o, t), plain = list.slice();
    if (three) {   // 捷運有些站另外做了整座站體，走近才載，載好換掉原來的月台
      const cam = new three.PerspectiveCamera(); w.core90 = { trip: t };
      t.stops25?.forEach((step, k) => { try { step?.({ s: k ? t.stopB : t.stopA, t: k ? t.duration : 0, v: 0, door: 0, night: 0, cover47: 1 }, cam); } catch {} });
      for (let n = 0; w.stnReady141 && !w.stnReady141(); n++) { if (n > 4000) throw Error(`${t.id} ${t.a.name}－${t.b.name}：站體一直沒蓋好`); await new Promise((ok) => setTimeout(ok, 5)); }
      if (w.station91?.failed?.length) throw Error(`${t.id}：站體蓋不起來 ${w.station91.failed}`);
    }
    if (detail) {
      w.deckProbe.build(scene, t);
      for (const job of w.deckProbe.jobs.values()) for (let i = 0; i < 500; i++) job.late?.();
    }
    for (const o of plain) { const k = near(o); if (k !== null) halves[k].push(o); }
    const models = [[], []]; for (const o of list) if (!plain.includes(o) && o.name !== 'platform-st6-next') { o.visible = true; const k = near(o); if (k !== null) models[k].push(o); }
    const extra = list.filter(o => o.name === 'platform-st6-next');
    return halves.map((v, k) => [...(models[k].length ? models[k] : v), ...extra.filter(o => near(o) === k)]);
  }
  return { id, w, legs, trip, build };
}

// ---- 從網格量月台 ----
const CUT = 0.5, REACH = 230, WIDE = 6;   // 每幾公尺切一刀、站點前後量多遠、離軌道多遠以內才看
const meshes = (o, f) => { o.updateMatrixWorld?.(true); (function walk(x) { if (x.visible === false) return; if (x.isMesh && x.geometry?.attributes?.position) f(x); x.children?.forEach(walk); })(o); };
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; };
const put = (m, x, y, z) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];
/** 這個物件屬於起站（0）還是到站（1） */
function end(o, t) {
  let hit = null;
  meshes(o, (x) => { if (hit !== null) return; const e = x.matrixWorld.elements, m = x.isInstancedMesh ? (x.count ? mul(e, x.instanceMatrix.array) : null) : e; if (!m) return;
    const g = x.geometry.attributes.position, p = put(m, g.getX(0), g.getY(0), g.getZ(0)), [a, b] = [0, t.length].map((s) => { const q = t.at(s); return Math.hypot(q.x - p[0], q.z - p[2]); }); hit = a <= b ? 0 : 1; });
  return hit;
}
/** 站點前後的軌道座標：把畫面上的點換成 [沿線公尺（站點為 0）, 右邊幾公尺（左邊為負）, 比軌面高多少] */
function ruler(t, at) {
  const F = []; for (let s = -REACH - 10; s <= REACH + 10; s++) { const p = t.at(at + s), a = t.at(at + s - 0.5), b = t.at(at + s + 0.5), n = Math.hypot(b.x - a.x, b.z - a.z); F.push([p.x, p.y, p.z, (b.x - a.x) / n, (b.z - a.z) / n]); }
  const find = (x, z) => { let k = 0, best = Infinity; for (let i = 0; i < F.length; i += 6) { const d = (F[i][0] - x) ** 2 + (F[i][2] - z) ** 2; if (d < best) { best = d; k = i; } } return k; };
  const to = ([x, y, z], k = find(x, z)) => {
    let f = F[k], d = 0;
    for (let n = 0; n < 4; n++) { d = (x - f[0]) * f[3] + (z - f[2]) * f[4]; const next = Math.max(0, Math.min(F.length - 1, k + Math.round(d))); if (next === k) break; k = next; f = F[k]; }
    d = (x - f[0]) * f[3] + (z - f[2]) * f[4];
    const q = F[Math.max(0, Math.min(F.length - 1, k + Math.sign(d)))], u = Math.abs(d);
    return [k - REACH - 10 + d, (z - f[2]) * f[3] - (x - f[0]) * f[4], y - (f[1] + (q[1] - f[1]) * Math.min(1, u))];
  };
  return { to, find };
}
/** 朝上的面切成一刀一刀：每一刀是一串 [內緣, 外緣, 高]（離軌道中心幾公尺，右正左負） */
function slice(objects, t, at, width = WIDE, pitch = CUT, low = .1, high = 1.7) {
  const R = ruler(t, at), n = 2 * REACH / pitch + 1, cuts = Array.from({ length: n }, () => []);
  const tri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (!(Math.abs(ny) > 0.8 * Math.hypot(nx, ny, nz))) return;   // 左側的月台是鏡射來的，面的正反會顛倒，兩面都收
    const k = R.find(a[0], a[2]), P = [R.to(a, k), R.to(b, k), R.to(c, k)];
    if (P.every((p) => Math.abs(p[1]) > width) || P.some((p) => p[2] < low || p[2] > high)) return;
    const lo = Math.min(P[0][0], P[1][0], P[2][0]), hi = Math.max(P[0][0], P[1][0], P[2][0]);
    for (let i = Math.max(0, Math.ceil((lo + REACH) / pitch)); i < n && i * pitch - REACH <= hi; i++) {
      const s = i * pitch - REACH, X = [];
      for (let e = 0; e < 3; e++) { const p = P[e], q = P[(e + 1) % 3]; if ((p[0] <= s) !== (q[0] <= s)) { const u = (s - p[0]) / (q[0] - p[0]); X.push([p[1] + u * (q[1] - p[1]), p[2] + u * (q[2] - p[2])]); } }
      if (X.length === 2 && Math.abs(X[0][0] - X[1][0]) > 1e-4) cuts[i].push([Math.min(X[0][0], X[1][0]), Math.max(X[0][0], X[1][0]), (X[0][1] + X[1][1]) / 2]);
    }
  };
  for (const o of objects) meshes(o, (x) => {
    const g = x.geometry, V = g.attributes.position, I = g.index, count = I ? I.count : V.count, each = x.isInstancedMesh ? x.count : 1, e = x.matrixWorld.elements;
    for (let k = 0; k < each; k++) {
      const m = x.isInstancedMesh ? mul(e, x.instanceMatrix.array.subarray(k * 16, k * 16 + 16)) : e;
      if (each > 1) { const f = R.to([m[12], m[13], m[14]]); if (Math.abs(f[1]) > Math.max(40, width) || Math.abs(f[0]) > REACH + 40) continue; }
      const W = new Array(V.count), v = (i) => (W[i] ??= put(m, V.getX(i), V.getY(i), V.getZ(i)));
      for (let i = 0; i + 2 < count; i += 3) { const [a, b, c] = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2]; tri(v(a), v(b), v(c)); }
    }
  });
  return { cuts, R };
}
/** 一側（右 1、左 -1）的月台：面高，以及每一刀的邊緣離軌道多遠（沒有月台是 null）、前後到哪裡 */
function deck(cuts, side) {
  const mine = cuts.map((c) => c.map(([a, b, h]) => (side > 0 ? [a, b, h] : [-b, -a, h])).filter(([a, b]) => b > 0.9 && a < 3.6));
  // 每一種高度（3 公分以內算同一層）總共鋪了多寬，取鋪得夠多的裡面最高的那層；底下是月台的底面，上面是椅子
  const wide = (c, h) => { let sum = 0, end = 0.9; for (const [a, b] of c.filter((x) => Math.abs(x[2] - h) < 0.03).sort((x, y) => x[0] - y[0])) { sum += Math.max(0, Math.min(b, 3.6) - Math.max(a, end)); end = Math.max(end, b); } return sum; };
  const few = mine.filter((c, i) => i % 5 === 0 && c.length), tall = [...new Set(few.flat().filter(([a, b]) => b - a > 0.2).map((x) => Math.round(x[2] * 50) / 50))].map((h) => [h, few.reduce((v, c) => v + wide(c, h), 0)]);
  if (!tall.length) return null;
  const most = Math.max(...tall.map((x) => x[1])), top = Math.max(...tall.filter((x) => x[1] > 0.6 * most).map((x) => x[0])), all = mine.flat().filter(([a, b, h]) => b - a > 0.2 && h > top - 0.03 && h < top + 0.02), h = all.reduce((v, x) => v + x[2] * (x[1] - x[0]), 0) / all.reduce((v, x) => v + x[1] - x[0], 0);
  const edge = mine.map((c) => {
    const f = c.filter((x) => Math.abs(x[2] - h) < 0.06).sort((a, b) => a[0] - b[0]); if (!f.length) return null;
    let [from, to] = f[0], best = null;
    for (const [a, b] of [...f.slice(1), [Infinity, Infinity]]) { if (a <= to + 0.12) to = Math.max(to, b); else { if (!best && to - from >= 0.5) best = from; [from, to] = [a, b]; } }
    return best;
  });
  // 站點附近那一整段。中間缺 2 公尺以內算連著
  const ok = edge.map((e) => e !== null), mid = Math.round(REACH / CUT), start = [...ok.keys()].filter((i) => ok[i]).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
  if (start === undefined) return null;
  const walk = (d) => { let i = start, last = start; while ((i += d) >= 0 && i < ok.length && Math.abs(i - last) * CUT <= 2) if (ok[i]) last = i; return last * CUT - REACH; };
  return { side, h, edge, back: walk(-1) - CUT / 2, front: walk(1) + CUT / 2 };
}

// ---- 列車 ----
const { CARS, bogiesOf } = await load('ride/tra/runtime/modules/outside/cars.mjs'), { cars136, layout } = await load('ride/tra/runtime/fleet/c137/sizes.mjs'), { openings } = await load('ride/tra/runtime/fleet/c137/fleet.mjs');
const { VEHICLES, OUTSIDE, vehiclesForLine, lineStatus, consistsFor, withConsist } = await load('drive/data/vehicles.js');
const spread = (p) => { const { z } = bogiesOf(p); return Math.max(2, Math.abs(z[0] - z.at(-1)) / 2); };   // 前後轉向架中心距的一半
// 沒有自己車身資料的車，拿同型的來量
const KIN = { 'klrt-urbos3': 'klrt-citadis', val256: 'bt370', emu700: 'emu500', c301: 'c321', c341: 'c321' };
/** 車外畫出來的車身。沒有自己車身的車借同一頁的那一款量左右與高低，前後照自己的長度 */
function body(v, id) {
  if (v.id === 'c371' && /_XBT-/.test(id)) page.w.ride = { trip: { id } };
  const key = CARS[v.id] ? v.id : KIN[v.rideUnit] ?? v.rideUnit, kit = CARS[key] ?? { model: 'emu3000', n: 12 }, own = (OUTSIDE.has(v.id) && !v.consistId) || (v.id === 'c371' && /_XBT-/.test(id));   // 新北投、小碧潭支線是三節
  const forest = kit.model === 'dl' && id.startsWith('afr-') && !v.freight;
  const parts = cars136(kit.model, forest ? v.cars : v.system === 'trtc' && kit.model !== 'br' && !/_XBT-/.test(id) ? v.cars : kit.n); let from = 0;
  if (forest) for (const p of parts) Object.assign(p, kit.tint(p));
  const cars = parts.map((p) => { const mid = from + p.lengthM / 2; from += p.lengthM; const doors = p.power ? [] : (p.ext ? openings(p) : layout(p)).doors; return { mid, half: p.bodyLengthM / 2, w: p.width / 2, base: p.base, chord: p.tram ? p.bodyLengthM * 0.4 : spread(p), doors: doors.map((z) => (p.flip ? -z : z)) }; });
  return { cars, length: forest || own ? from : v.lengthM, own: forest || own };
}
/** 長、短、一般三種車長。一般是現在這條線上真的在跑的車裡，長度排中間的那一款 */
function trio(id) {
  const all = vehiclesForLine(id).flatMap((v) => (consistsFor(v, id) ?? [null]).map((c) => (c ? withConsist(v, c.id) : v))).sort((a, b) => a.lengthM - b.lengthM);
  const real = VEHICLES.filter((v) => v.active && lineStatus(v, id) === 'real').sort((a, b) => a.lengthM - b.lengthM), pick = { 一般: real[real.length >> 1] ?? all[all.length >> 1], 長: all.at(-1), 短: all[0] };
  const seen = new Set(); return Object.entries(pick).filter(([, v]) => v && !seen.has(v.lengthM) && seen.add(v.lengthM)).map(([kind, v]) => ({ kind, v }));
}
/** 車停在 head（站點為 0）時量四件事。way：1 車頭朝前、-1 倒著走（車頭在後面那一端） */
function measure({ t, at, cut, R, head, way, car, door }) {
  const [D, other] = [door, -door].map((x) => { const k = x > 0 ? 'right' : 'left'; return cut[k] === undefined ? cut[k] = deck(cut, x) : cut[k]; }), L = car.length, front = way > 0 ? head : head + L, rear = front - L, out = { head: front, rear, length: L, door, other: !!other && !D };
  if (!D) return out;
  Object.assign(out, { from: D.back, to: D.front, h: D.h, ahead: front - D.front, behind: D.back - rear, cover: Math.max(0, Math.min(front, D.front) - Math.max(rear, D.back)) / L });
  const gaps = [], steps = [], cuts = [];
  for (const c of car.cars) {
    const s = head - way * c.mid; if (s - c.half < rear - 3 || s + c.half > front + 3) continue;   // 借來的車身比自己長，多出來的不量
    const a = t.at(at + s + c.chord), b = t.at(at + s - c.chord), n = Math.hypot(a.x - b.x, a.z - b.z), fx = (a.x - b.x) / n, fz = (a.z - b.z) / n, y = (a.y + b.y) / 2, up = (a.y - b.y) / n;
    const side = (z) => { const p = R.to([(a.x + b.x) / 2 + fx * z - fz * c.w * door, y + up * z, (a.z + b.z) / 2 + fz * z + fx * c.w * door]), e = D.edge[Math.round((p[0] + REACH) / CUT)]; return e == null ? null : { gap: e - p[1] * door, rail: p[2] }; };
    for (const z of c.doors) { const g = side(way * z); if (g) { gaps.push(g.gap); steps.push(D.h - g.rail - c.base); } else out.bare = (out.bare ?? 0) + 1; out.doors = (out.doors ?? 0) + 1; }
    for (const z of [-c.half, -c.half / 2, 0, c.half / 2, c.half]) { const g = side(z); if (g) cuts.push(g.gap); }
  }
  const lo = (x) => (x.length ? Math.min(...x) : null), hi = (x) => (x.length ? Math.max(...x) : null);
  return Object.assign(out, { gapLo: lo(gaps), gapHi: hi(gaps), scrape: lo(cuts), stepLo: lo(steps), stepHi: hi(steps) });
}

// ---- 每個方向每一站 ----
const args = process.argv.slice(2), has = (x) => args.includes(x), value = (x) => (has(x) ? args[args.indexOf(x) + 1] : null);
const wanted = args.filter((x, i) => !x.startsWith('--') && !/^--(part|csv|json|out|oblique)$/.test(args[i - 1])), [part, parts] = (value('--part') ?? '1/1').split('/').map(Number);
const data = (id) => JSON.parse(read(`drive/data/track/${id}.json`));
const dirIds = fs.readdirSync(path.join(ROOT, 'drive/data/track')).filter((f) => f !== 'index.json').map((f) => f.slice(0, -5)).filter((id) => (wanted.length ? wanted.some((x) => id.startsWith(x)) : !id.startsWith('tsc-')))   // 糖鐵兩站是跟地面同高的水泥地，沒有高起的月台可量
  .filter((_, i) => i % parts === part - 1);
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);   // 站體分段蓋，每做幾毫秒就等下一格（ride/runtime/modules/motion/pace.js）
globalThis.fetch = async (url) => {   // 遊戲自己讀路線資料；沿途景物的名字用不到，班次給空的
  if (!String(url).startsWith('file:') || !fs.existsSync(new URL(url))) return { ok: false, status: 404, json: async () => null, text: async () => '' };
  const { spots, ...json } = JSON.parse(fs.readFileSync(new URL(url), 'utf8')); return { ok: true, status: 200, json: async () => json };
};
const { openLines, rideUrl, ridePlan } = await load('drive/core/journey.js');
const { SHUT: HALT } = await load('drive/core/stopping.js');

/** 站站都停的一趟，照遊戲的寫法載入路線、組網址與行程。pieces 是 [{ dirId, first, last }]，回傳車窗頁與遊戲自己的各段 */
async function journey(pieces, v) {
  let sec = 36000; const legs = [];
  for (const { dirId, first, last } of pieces) { const track = data(dirId); for (let i = first; i <= last; i++) { const dep = sec + 60, arr = dep + Math.max(60, Math.round(track.legs[i].duration)); legs.push({ dirId, legIndex: i, from: track.stations[i].name, to: track.stations[i + 1].name, dep, arr, stops: true }); sec = arr; } }
  const run = { date: '2026-12-24', dep: 36000, legs }, lines = await openLines(run, v), { url, planned } = rideUrl(run, lines, v);
  const plan = planned ? ridePlan(run, lines, v) : null;
  return { page: open(url, plan), url, plan, game: lines.flatMap(({ first, last, track }) => legs.slice(first, last + 1).map((l) => ({ ...track.legs[l.legIndex], stations: [0, 1].map((h) => track.stations[l.legIndex + h]) }))) };
}
const rows = [], shape = (t) => JSON.stringify([t.style.from, t.style.to].map((x) => ['side', 'd', 'h', 'cap', 'front', 'back'].map((k) => x[k] ?? null)));
/** which 是要量第幾段的哪一頭：[[第幾段, 0 發車／1 到站]] */
async function survey(id, pieces, which) {
  const built = new Map(), joined = pieces.map((x) => x.dirId).join('>');
  for (const { kind, v } of trio(id)) {
    const { page: p, game } = await journey(pieces, v), car = body(v, id), trips = new Map(), here = [];
    for (const [i, half] of which) {
      const g = game[i], st = g.stations[half]; if (HALT.test(st.name)) continue;
      if (!trips.has(i)) trips.set(i, p.trip(i));
      const t = trips.get(i), key = shape(t); let b = built.get(i);   // 蓋的時候會改到側別，先記下來再蓋
      if (b?.key !== key) { b = { key, t, ends: await p.build(t), cuts: [] }; built.set(i, b); }
      const at = half * t.length, style = half ? b.t.style.to : b.t.style.from, stop = (half ? t.stopB : t.stopA) - at, { cuts, R } = (b.cuts[half] ??= slice(b.ends[half], b.t, at));
      here.push({ id: joined, line: (i ? pieces[0].dirId : t.id).replace(/-[ab]$/, ''), real: lineStatus(v, t.id) === 'real', k: legs(pieces)[i] + half, name: st.name, leg: i, half, kind, car: v.id, hud: { left: -1, right: 1 }[st.side] ?? 0, stop, game: (half ? g.stopB - g.length : g.stopA) - stop, source: style.source ?? '',
        ...measure({ t: b.t, at, cut: cuts, R, head: stop, way: t.reverse23 ? -1 : 1, car, door: style.side }) });
    }
    // 進站跟開出去是前後兩個場景，同一站的月台要在同一個地方
    for (const r of here) { const next = r.half && here.find((x) => x.leg === r.leg + 1 && !x.half); if (next && r.from !== undefined && next.from !== undefined) r.jump = [r.door === next.door ? 0 : 1, Math.max(Math.abs(r.ahead - next.ahead), Math.abs(r.behind - next.behind)), Math.abs(r.gapLo - next.gapLo), Math.abs(r.h - next.h)]; }
    rows.push(...here);
  }
}
const legs = (pieces) => pieces.flatMap(({ first, last }) => Array.from({ length: last - first + 1 }, (_, i) => first + i));

/** 一筆量測有哪幾件沒過 */
function faults(r) {
  if (r.from === undefined) return ['沒月台'];
  const bad = [], deckM = r.to - r.from, idle = deckM - r.cover * r.length;
  if (deckM >= r.length - LIMIT.out) { if (Math.max(r.ahead, r.behind) > LIMIT.out) bad.push('前後'); }
  else { if (idle > LIMIT.idle) bad.push('前後'); if (r.kind === '一般' && !(deckM > SHORT[`${r.line}/${r.name}`] - LIMIT.idle)) bad.push('月台短'); }
  if (r.scrape < LIMIT.gap[0]) bad.push('擦撞');
  if (r.gapHi > LIMIT.gap[1]) bad.push('縫太大');
  if (r.stepHi > LIMIT.step[1]) bad.push('月台高');
  if (r.stepLo < LIMIT.step[0]) bad.push('月台低');
  if (r.hud !== r.door) bad.push('開錯邊');
  if (Math.abs(r.game) > LIMIT.game) bad.push('停點不一');
  if (r.jump?.some((x, i) => x > LIMIT.jump[i])) bad.push('月台跳');
  return bad;
}

const began = Date.now(), log = (x) => has('--log') && console.error(`${x} ${((Date.now() - began) / 1000).toFixed(0)} 秒`);
if (path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
async function main() {
for (const id of dirIds) {
  const last = data(id).legs.length - 1;
  await survey(id, [{ dirId: id, first: 0, last }], Array.from({ length: last + 1 }, (_, i) => [[i, 0], [i, 1]]).flat());
  // 直通別條線：換線的那一站，前後兩段各算一次
  for (const key of Object.keys(id.startsWith('tra-') ? page.w.rideRoutes.joints : {})) {
    const [a, b] = key.split('>').map((x) => x.split('/')); if (a[0] !== id || !b[0]) continue;
    await survey(id, [{ dirId: id, first: +a[1], last: +a[1] }, { dirId: b[0], first: +b[1], last: +b[1] }], [[0, 1], [1, 0]]);
  }
  log(id);
}
for (const r of rows) r.bad = faults(r);
if (value('--json')) fs.writeFileSync(value('--json'), JSON.stringify(rows));

// ---- 結果 ----
const KINDS = { 前後: '車頭或車尾在月台外面', 月台短: '一般的車整列放不下，真的月台放得下', 沒月台: '車門那一側沒有月台', 擦撞: '月台切進車身', 縫太大: '車門跟月台隔太開', 月台高: '月台比車門檻高', 月台低: '月台比車門檻低', 開錯邊: '畫面顯示開門的那一側不是月台那一側', 停點不一: '遊戲量停準的地方跟車停的地方不同', 月台跳: '進站跟開出去的月台不在同一個地方' };
const SYSTEM = { tra: '台鐵', thsr: '高鐵', afr: '林鐵', mrt: '北捷', tymc: '機捷', krtc: '高捷', tmrt: '中捷', ntdlrt: '淡海輕軌', ntalrt: '安坑輕軌', sanying: '三鶯線', tsc: '糖鐵' };
const system = (r) => (r.id.includes('>') ? '台鐵換線' : /^krtc-C-/.test(r.id) ? '高雄輕軌' : SYSTEM[r.id.split('-')[0]]), count = (list) => new Set(list.map((r) => (r.id.includes('>') ? `${r.id}/${r.name}` : `${r.id}/${r.k}`))).size;
const m = (x, n = 1) => (typeof x === 'number' ? x.toFixed(n).replace(/^-(0\.?0*)$/, '$1') : ''), SIDE = { 1: '右', '-1': '左', 0: '' }, when = (r) => (r.half ? '進站' : '開出');
// 整列有幾公尺旁邊沒有月台
const off = (r) => r.length * (1 - (r.cover ?? 0));
if (value('--csv')) {
  const head = ['系統', '方向', '站序', '站名', '進站或開出', '車長別', '車種', '這條線真的有這款車', '車長', '車頭位置', '車尾位置', '月台後端', '月台前端', '車頭超出月台', '車尾超出月台', '整列在月台內的比例', '車門數', '沒對到月台的車門', '縫最小', '縫最大', '車身離月台最近', '月台面減門檻最低', '月台面減門檻最高', '月台面高', '月台在哪側', '畫面顯示開哪側', '遊戲停點減車窗停點', '沒過的項目', '月台資料來源'];
  const line = (r) => [system(r), r.id, r.k, r.name, when(r), r.kind, r.car, r.real ? '是' : '否', m(r.length), m(r.head), m(r.rear), m(r.from, 2), m(r.to, 2), m(r.ahead), m(r.behind), m(r.cover, 3), r.doors ?? '', r.doors ? r.bare ?? 0 : '', m(r.gapLo, 2), m(r.gapHi, 2), m(r.scrape, 2), m(r.stepLo, 2), m(r.stepHi, 2), m(r.h, 2), SIDE[r.door], SIDE[r.hud], m(r.game, 2), r.bad.join('、'), r.source];
  fs.writeFileSync(value('--csv'), `\ufeff${[head, ...rows.map(line)].map((l) => l.map((x) => (/[",\n]/.test(x) ? `"${String(x).replaceAll('"', '""')}"` : x)).join(',')).join('\n')}\n`);
}
const say = (r) => `${r.id} ${r.name}（${when(r)}，${r.kind}車 ${r.car} ${m(r.length, 0)} 公尺）` + (r.from === undefined ? `：${SIDE[r.door]}側沒有月台` : `：車在 ${m(r.rear)}～${m(r.head)}，月台 ${m(r.from)}～${m(r.to)}，${m(off(r), 0)} 公尺在月台外；縫 ${m(r.gapLo, 2)}～${m(r.gapHi, 2)}、車身最近 ${m(r.scrape, 2)}；月台面差 ${m(r.stepLo, 2)}～${m(r.stepHi, 2)}；月台在${SIDE[r.door]}、開${SIDE[r.hud]}門；停點差 ${m(r.game, 2)}`) + `［${r.bad.join('、')}］`;
const red = rows.filter((r) => r.bad.length);
console.log(`量了 ${dirIds.length} 個方向、${count(rows)} 個停靠的月台（同一站兩個方向分開算，換線的站另外算）、${rows.length} 次停車`);
for (const [kind, what] of Object.entries(KINDS)) {
  const hit = rows.filter((r) => r.bad.includes(kind)); if (!hit.length) continue;
  const by = {}; for (const r of hit) (by[system(r)] ??= []).push(r);
  // 選單裡也能把別條線的車開來，那種車常常比月台長
  const guest = count(hit) - count(hit.filter((r) => r.real));
  console.log(`${kind}（${what}）：${count(hit)} 站　${Object.entries(by).map(([k, v]) => `${k} ${count(v)}`).join('、')}${guest ? `；其中 ${guest} 站只有借別條線的車來開才會` : ''}`);
}
if (red.length) {
  const worst = new Map(); for (const r of red.filter((x) => x.kind === '一般').sort((a, b) => off(b) - off(a))) { const k = `${r.id}/${r.name}`; if (!worst.has(k)) worst.set(k, r); }
  console.log('\n一般的車，停妥時最多公尺在月台外的二十站：'); for (const r of [...worst.values()].slice(0, 20)) console.log(`  ${say(r)}`);
  if (has('--list')) { console.log('\n沒過的每一次停車：'); for (const r of red) console.log(`  ${say(r)}`); } else console.log('\n加 --list 看全部，加 --csv 檔名 存成表');
}
console.log(red.length ? `\n沒過：${count(red)} 站` : '\n每一站都對到月台');
process.exit(red.length ? 1 : 0);
}

export { open, journey, body, trio, data, dirIds, vehiclesForLine, measure, faults, slice, CUT, REACH, put, value };
