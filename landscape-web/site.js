// 地景地圖（新）：全台地景圖磚（engine/，從地景工作區同步來的 three.js 場景）接到網站的 MapLibre 地圖底下。
//
// 做法：地景畫在自己的畫布，放在 MapLibre 畫布正下方；MapLibre 這邊把底圖圖層藏起來（畫布透明），列車、路線、站名照舊由 MapLibre 畫在上面。
//   鏡頭每一格從 MapLibre 拿：在 MapLibre 裡掛一個什麼都不畫的 custom layer，render 時拿到這一格的投影矩陣（墨卡托 → 裁切空間），
//   換成地景場景座標（TM2 公尺，x＝東、y＝上、z＝−北，原點在鏡頭附近的圖磚角）的鏡頭，同一格接著把地景畫出來——兩張畫布同一格更新，不會一前一後。
//   場景座標 → 墨卡托在畫面中心那一點線性化（TM2 與墨卡托都是保角投影，差一個尺度與收斂角；離中心 5 km 誤差約 2 m，遠景本來就在霧裡）。
//   深度：鏡頭的 x、y、w 三列跟 MapLibre 逐位相同（畫面位置一致），z 那一列換成地景自己的近遠平面（遠景塊要畫到幾十公里外）。
//
// 兩張畫布不共用深度。建物與樹的遮擋由網站畫布的 drawOccluder 處理。
import { createFollowRain } from './follow-rain.mjs';
import { createNear } from './near.mjs';
import { geometryRuns, visibleSpans } from './chunk-cull.mjs';
import { sampleTrainSun } from '../rail-3d/integration/train-lighting.js';
import { createRegionalPlaces } from './regional-places.mjs';
import { createLandscapeXmas } from './xmas-stations.mjs';
import { toTM2, fromTM2 } from './engine/proj/tm2.mjs';

const LAYER_ID = 'landscape-web', OCC_ID = 'landscape-web-occluder', OCC_AFTER = 'live-vehicles-3d';
const EARTH_C = 2 * Math.PI * 6371008.8;   // MapLibre 的地球周長（MercatorCoordinate 的公尺換算用同一個值）
const mercX = lng => (180 + lng) / 360;
const mercY = lat => (180 - (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360))) / 360;
// 底圖：這些來源的圖層在新地景底下全部藏起來（OFM 地景樣式、離線陸地、舊地景的山影與 3D 建物）
const BASEMAP_SOURCES = new Set(['openmaptiles', 'ne2_shaded', 'taiwan-worldcover', 'offline-land', 'terrain']);
// 網站自己加的 3D 圖層裡，新地景已經有的東西（站房與車站周邊建物、隧道口、樹）：藏起來，不然會疊兩份
const HIDE_CUSTOM = new Set(['station-building-context', 'island-stations', 'live-tunnel-apertures', 'landscape-trees', 'place-fields-detail', 'place-lines-detail', 'place-buildings-detail', 'place-architecture-detail', 'place-temple-detail']);
// 遠處淡出：傾斜看出去時，MapLibre 會把遠平面以前的路線都畫出來，遠處的線全擠在地平線底下那一排、疊在遠山與天空交界。
// 距離一律用「鏡頭沿視線到畫面中心（再到海平面）的距離 s」的倍數（跟 MapLibre 算霧同一式），跟縮放、畫面大小無關；
// 鏡頭深度 from·s 開始淡、to·s 淡完：
//   1. 路線（rail-3d/integration/profile-lines.js 畫的立體線，網站看到的路線主要是它）：著色器照鏡頭深度淡成透明，強度跟 MapLibre 的霧
//      一樣隨俯角 60°→70° 漸強，60° 以下不淡（俯視、看全台時路線照舊）。
//   2. 貼在地形上的 MapLibre 圖層：地形的霧（sky 的 fog-*，霧色全透明＝只淡出、不上色），起點換算成同一個 from。
//   3. 俯角 70° 以上把 MapLibre 的遠平面拉近到 to·s（比 MapLibre 自己算的近才拉）：再遠就不畫，立體列車、站點也一樣；
//      70°→73° 從 MapLibre 自己的遠平面漸進過去，俯仰時不會跳。
//   站名、平面列車畫在網站自己的畫布，另有視距上限（index.html 的 detailOpacity）。
const FADE = { conservative: { from: 2, to: 5 }, aggressive: { from: 1.5, to: 3 }, off: null }, FADE_DEFAULT = 'conservative', CLEAR = 'rgba(0,0,0,0)';
const fogStart = f => (1 - 1 / f.from) / (1 - 1 / f.to);   // MapLibre 霧的深度＝(1/s − 1/z)／(1/s − 1/遠平面)：z＝from·s 的那一點
const fadeSky = g => ({ 'sky-color': CLEAR, 'horizon-color': CLEAR, 'fog-color': CLEAR, 'fog-ground-blend': g, 'horizon-fog-blend': 1, 'sky-horizon-blend': 0, 'atmosphere-blend': 0 });

// 4×4（行優先，跟 WebGL／three 一樣）相乘：out = a·b。o 可以傳進來重用（不能是 a 或 b 本身）。
function mul(a, b, o = new Float64Array(16)) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
const row = (m, r) => [m[r], m[4 + r], m[8 + r], m[12 + r]];

// 首張全尺寸地景後以零等待 fence 查詢進度；第三次 rAF 前已給過光圈兩個呈現機會。
// 沒有 fence 仍讓光圈先呈現。若圖形驅動或背景分頁停住，250ms 後釋放並交回既有探測。
function openingProbeFence(gl, resume) {
  let fence = null, raf = 0, timer = 0, frames = 0, finished = false;
  function releaseFence() {
    if (!fence) return;
    try { gl.deleteSync(fence); } catch {}
    fence = null;
  }
  function finish(repaint) {
    if (finished) return;
    finished = true;
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    gl?.canvas?.removeEventListener('webglcontextlost', releaseFence);
    releaseFence();
    resume(repaint);
  }
  function tick() {
    frames++;
    if (fence) {
      try {
        if (gl.isContextLost() || gl.clientWaitSync(fence, 0, 0) !== gl.TIMEOUT_EXPIRED) releaseFence();
      } catch { releaseFence(); }
    }
    if (frames >= 3 && !fence) finish(true);
    else raf = requestAnimationFrame(tick);
  }
  return {
    afterDraw() {
      if (finished) return;
      try {
        if (gl?.fenceSync && gl.clientWaitSync && gl.deleteSync && !gl.isContextLost()) {
          fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (fence) gl.flush();
        }
      } catch { releaseFence(); }
      gl?.canvas?.addEventListener('webglcontextlost', releaseFence);
      raf = requestAnimationFrame(tick);
      timer = setTimeout(() => finish(true), 250);
    },
    cancel() { finish(false); }
  };
}

// 光圈遮罩的透明端點比外圈小 9%。等透明端點越過最遠的畫面角落，才接手晚到的畫布。
function afterOpeningIris(movie, resume) {
  let raf = 0, timer = 0, done = false;
  function finish(repaint) {
    if (done) return;
    done = true; cancelAnimationFrame(raf); clearTimeout(timer); resume(repaint);
  }
  function check() {
    const stage = movie.root?.querySelector('.hop-st');
    if (!stage?.isConnected || parseFloat(getComputedStyle(stage).getPropertyValue('--hop-r')) >= 109) {
      // 讓合成器先呈現這個已透明的遮罩。
      raf = requestAnimationFrame(() => finish(true));
    } else raf = requestAnimationFrame(check);
  }
  // 目前 1.5 秒光圈在 1.17 秒左右全透明。實際半徑仍是交接依據，時鐘只減少前段讀取樣式的次數。
  timer = setTimeout(check, 1050);
  movie.after(() => finish(true));
  return { cancel() { finish(false); } };
}

export function attach(map, { opening, tilesBase, hour, date, sunlightOn = () => false, weather, params: extra = {}, onFail, onSlow, onState, buildings3d = () => false, follow = () => false, quiet = () => false } = {}) {
  const container = map.getContainer();
  const canvas = document.createElement('canvas');
  canvas.className = 'landscape-web-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none';
  container.insertBefore(canvas, container.firstChild);

  const size = { w: container.clientWidth || 1, h: container.clientHeight || 1 }, resizeFns = [];
  new ResizeObserver(() => { const w = container.clientWidth, h = container.clientHeight; if (!w || !h || (w === size.w && h === size.h)) return; size.w = w; size.h = h; for (const f of resizeFns) f(); }).observe(container);

  let mainMatrix = null, api = null, active = false, failed = false, lastMinute = -1, lastStatus = '';
  // 第一次切進來時，舊底圖先留著蓋在上面，等新地景這個視角的圖磚到齊（或等太久）才藏掉舊底圖：載入那十幾秒畫面不會只剩路線。
  let revealed = false, activeSince = 0, settledSince = 0, settledCount = -1;
  const REVEAL_MAX_MS = 25000, REVEAL_SETTLE_MS = 800;
  // 畫面要的近景、遠景圖磚都到齊，而且 0.8 秒內沒有再多排新的就接手。不等 engine 的總 pending 歸零：載入失敗的圖磚會被 engine
  // 每次排程（約 0.25 秒）重排，pending 永遠剩 1，會白等到上限——同一格換了兩次以上新物件的就當載入失敗，不擋接手
  const tileSeen = new Map(), tileReloads = new Map();
  function clearRevealTracking() {
    tileSeen.clear(); tileReloads.clear();
    settledSince = 0; settledCount = -1;
  }
  function tilesSettled(now) {
    let n = 0, ok = true;
    for (const [id, x] of api.tiles) {
      if (tileSeen.has(id) && tileSeen.get(id) !== x) tileReloads.set(id, (tileReloads.get(id) || 0) + 1);
      tileSeen.set(id, x);
      if ((tileReloads.get(id) || 0) >= 2) continue;
      n++; if (!(x.state === 'ready' && x.near !== 'loading' && !(x.wantLod === 0 && !x.near))) ok = false;
    }
    for (const f of api.fars.values()) { n++; if (f.state !== 'ready') ok = false; }
    if (!ok || !api.tiles.size) { settledSince = 0; return false; }
    if (n !== settledCount || !settledSince) { settledCount = n; settledSince = now; return false; }
    return now - settledSince >= REVEAL_SETTLE_MS;
  }
  const state = { loaded: false, error: null, frames: 0, get revealed() { return revealed; }, get status() { return lastStatus; }, get pending() { return api ? api.pending() : -1; } };

  // 這一格的鏡頭：MapLibre 投影矩陣 × 場景座標→墨卡托 ＝ 場景座標→裁切空間，拆成 three 的鏡頭（位置、朝向、投影）
  // 地景、站體遮擋與地下段共用同一座標轉換，中心或地景原點移動才重算。
  let mercatorTransform = null, cameraSolution = null;
  const solvedMatrix = new Float64Array(16);
  function sceneToMerc(origin) {
    const c = map.getCenter();
    if (mercatorTransform && c.lng === mercatorTransform.lng && c.lat === mercatorTransform.lat &&
        origin.e === mercatorTransform.e && origin.n === mercatorTransform.n) return mercatorTransform;
    const [Er, Nr] = toTM2(c.lng, c.lat), D = 50;
    const a = fromTM2(Er + D, Nr), b = fromTM2(Er - D, Nr), p = fromTM2(Er, Nr + D), q = fromTM2(Er, Nr - D);
    const JEx = (mercX(a[0]) - mercX(b[0])) / (2 * D), JEy = (mercY(a[1]) - mercY(b[1])) / (2 * D);
    const JNx = (mercX(p[0]) - mercX(q[0])) / (2 * D), JNy = (mercY(p[1]) - mercY(q[1])) / (2 * D);
    const sz = 1 / (EARTH_C * Math.cos(c.lat * Math.PI / 180)), dE = origin.e - Er, dN = origin.n - Nr;
    mercatorTransform = { lng: c.lng, lat: c.lat, e: origin.e, n: origin.n, M: new Float64Array([JEx, JEy, 0, 0, 0, 0, sz, 0, -JNx, -JNy, 0, 0, mercX(c.lng) + JEx * dE + JNx * dN, mercY(c.lat) + JEy * dE + JNy * dN, 0, 1]), Er, Nr };
    return mercatorTransform;
  }
  function solve(origin) {
    const { M, Er, Nr } = sceneToMerc(origin);
    if (cameraSolution?.transform === M && mainMatrix.every((v, i) => v === solvedMatrix[i])) return cameraSolution;
    const PV = mul(mainMatrix, M), r0 = row(PV, 0), r1 = row(PV, 1), r3 = row(PV, 3);
    // 鏡頭位置：x、y、w 三列同時為 0 的那一點
    const A = [r0, r1, r3], det = (m) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const d0 = det(A), cam = [0, 1, 2].map(k => det(A.map(r => { const x = r.slice(0, 3); x[k] = -r[3]; return x; })) / d0);
    const k = Math.hypot(r3[0], r3[1], r3[2]), f = [r3[0] / k, r3[1] / k, r3[2] / k];
    let u = [r1[0], r1[1], r1[2]]; const uf = u[0] * f[0] + u[1] * f[1] + u[2] * f[2]; u = [u[0] - uf * f[0], u[1] - uf * f[1], u[2] - uf * f[2]];
    const ul = Math.hypot(...u); u = u.map(v => v / ul);
    const back = [-f[0], -f[1], -f[2]], right = [u[1] * back[2] - u[2] * back[1], u[2] * back[0] - u[0] * back[2], u[0] * back[1] - u[1] * back[0]];
    const W = new Float64Array([...right, 0, ...u, 0, ...back, 0, ...cam, 1]);
    const P = mul(PV, W); for (let i = 0; i < 16; i++) P[i] /= k;
    solvedMatrix.set(mainMatrix);
    cameraSolution = { transform: M, W, P, cam, Er, Nr };
    return cameraSolution;
  }
  function setCamera(camera, origin) {
    if (!mainMatrix) return;
    const { W, P } = solve(origin), n = camera.near, f = camera.far;
    camera.matrixWorld.fromArray(W); camera.matrixWorld.decompose(camera.position, camera.quaternion, camera.scale);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    const projection = camera.projectionMatrix.fromArray(P).elements;
    projection[2] = 0; projection[6] = 0; projection[10] = -(f + n) / (f - n); projection[14] = -2 * f * n / (f - n);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }

  let rain, regional, xmas, near;
  const els = new Map();
  const params = new URLSearchParams({ fixed: '1', adapt: '0', ...extra });
  const localSun = params.get('twilight') !== '0';
  const lightCenter = () => localSun && sunlightOn() ? map.getCenter() : null;
  let sunCenter = lightCenter();
  if (params.has("rim131")) globalThis.RAIL_ISLAND_RIM_131 = params.get("rim131") === "1";
  globalThis.__LANDSCAPE_HOST__ = {
    opening, params,
    sunCenter: () => sunCenter,
    el: id => { if (id === 'view') return canvas; let e = els.get(id); if (!e) els.set(id, e = document.createElement(id === 'time' || id === 'detail' ? 'input' : 'div')); return e; },
    status: t => { lastStatus = t; onState?.(state); },
    w: () => size.w, h: () => size.h,
    onResize: fn => { resizeFns.push(fn); fn(); }, // engine 讀尺寸到掛上這個之間要等網路，那段時間容器變過大小（例如切全畫面）也要跟上
    camera: setCamera,
    onFirstCameraMove: fn => map.once('movestart', fn),
    ready: a => {
      api = a;
      sun = a.scene.children.find(o => o.isDirectionalLight);
      sunCast = !!sun?.castShadow;
      const adaptive=matchMedia('(pointer: coarse)').matches && !extra.pr && extra.adapt !== '1';
      rain=createFollowRain(a,weather,adaptive,()=>queueMicrotask(()=>{
        if(active && revealed && extra.auto!=='0')onSlow?.();
      }),()=>{ lastMinute = -1; }); // 雨雲變了：下一格照分鐘換了一樣重跑 setTime，engine 會照當下天空重產環境貼圖
      if (extra.near !== '0') { near = createNear(a, { coarse: matchMedia('(pointer: coarse)').matches, data: params.get('data'), poses: () => map.railIslandTrainPoses, onChange: () => { drawnMatrix = null; invalidateOpeningFrame(); } }); window.__landNear = () => near.stat; if (tierFixed) setTier(+extra.tier, 'fixed'); }
      // 地景圖磚外的廟、校舍、場館改畫進地景場景（吃得到霧與日夜光），蓋好了就請 engine 重畫一格
      regional = createRegionalPlaces(map, { api: a, groundLL, onChange: () => { drawnMatrix = null; invalidateOpeningFrame(); }, context: () => regionalContext && !regionalLand, buildings3d });
      xmas = createLandscapeXmas(a, { data: params.get('data') });   // 聖誕換裝車站（兌換品）：站前的樹與正面花圈（data＝圖磚網址，樹要避開圖磚裡的建物）
    },
    // 在雨霧調整直射光之後、復原之前，留給另一張畫布上的列車。地景靜止時沿用最後畫出的光。
    drawWeather: fn => rain.draw(() => (near ? near.draw : f => f())(() => {
      if (sun && mercatorTransform) {
        sampleTrainSun(ground.sun, sun, mercatorTransform.M);
        ground.sun.twilight = sun.userData.twilight || 0;
      }
      return fn();
    })),
  };

  // 開頁那一刻的視角先給 engine（它一載入就照這個排圖磚，不會先去載預設的八斗子）
  function viewFromMap() {
    const c = map.getCenter(), [e, n] = toTM2(c.lng, c.lat), zoom = map.getZoom(), pitch = map.getPitch() * Math.PI / 180;
    const mpp = EARTH_C * Math.cos(c.lat * Math.PI / 180) / (512 * 2 ** zoom), dist = mpp * map.transform.cameraToCenterDistance;
    return { e, n, dist, az: map.getBearing() * Math.PI / 180, pitch: Math.PI / 2 - pitch };
  }
  const v0 = viewFromMap(); for (const k of ['e', 'n', 'dist', 'az', 'pitch']) params.set(k, String(v0[k]));
  params.set('data', new URL(tilesBase, location.href).href);
  params.set('t', String(hour()));
  if (date?.()) params.set('date', date());

  const loaded = import('./engine/main.js').then(() => {
    if (!api) throw Error('地景 engine 沒有回報 ready');
    state.loaded = true; onState?.(state); return api;
  }).catch(err => { failed = true; state.error = err; console.warn('[地景] 新地景載入失敗，退回舊地景', err); onFail?.(err); throw err; });
  loaded.catch(() => {});

  // 地面高度給網站的立體列車與軌道（rail-3d/integration/map3d.js 的 terrainSample 讀 map.railIslandGround）：新地景接手後，
  // 列車、軌道、橋墩、隧道口貼的是畫面上看到的這一份地形，不是 MapLibre 的 DEM（兩份來源不同、取樣也不同，差幾公尺就浮空或陷下去）。
  // 經緯度 → TM2 每 0.01 度一格用線性近似（格內誤差約 2 公分；toTM2 一次約一微秒，重建一次要問上萬點）；這一點的近景圖磚與遠景塊都還沒到就回 NaN（等於「還沒載到」）。
  // rev 在圖磚到貨、換掉時加一，rail-3d 看到就重建（跟 MapLibre DEM 到貨重建同一條路）。
  const tmCells = new Map(), tmOut = [0, 0];
  function tmLL(lng, lat) {
    const i = Math.floor(lng * 100), j = Math.floor(lat * 100), key = i * 1e5 + j;
    let c = tmCells.get(key);
    if (!c) {
      const lo = (i + .5) / 100, la = (j + .5) / 100, d = .001, [e0, n0] = toTM2(lo, la), [e1, n1] = toTM2(lo + d, la), [e2, n2] = toTM2(lo, la + d);
      tmCells.set(key, c = [lo, la, e0, n0, (e1 - e0) / d, (n1 - n0) / d, (e2 - e0) / d, (n2 - n0) / d]);
    }
    const dl = lng - c[0], dp = lat - c[1];
    tmOut[0] = c[2] + c[4] * dl + c[6] * dp; tmOut[1] = c[3] + c[5] * dl + c[7] * dp;
    return tmOut;
  }
  function groundLL(lng, lat) {
    if (!api) return NaN;
    const [e, n] = tmLL(lng, lat), T = api.TILE_M;
    if (api.tiles.get(`E${Math.floor(e / T)}_N${Math.floor(n / T)}`)?.h || api.fars.get(`F${Math.floor(e / (T * 4))}_${Math.floor(n / (T * 4))}`)?.h) return api.groundAt(e, n);
    // 拉遠時近景與第一層遠景只載鏡頭附近，畫面上的地面是上層遠景塊（L2、L3…，engine groundAt 也查這幾層）：到了就算載到
    for (const [k, M] of farLevels()) if (api.fars.get(`L${k}:F${Math.floor(e / M)}_${Math.floor(n / M)}`)?.h) return api.groundAt(e, n);
    return NaN;
  }
  let farLv = null;
  const farLevels = () => farLv ||= Object.entries(api.index?.farLod?.levels || {}).filter(([k]) => +k >= 2).map(([k, L]) => [k, L.blockM]).sort((a, b) => a[0] - b[0]);
  // 鏡頭不鑽進地面（跟 App 742d063b3 同一套：iOS R3DLandTiles.swift eyeGuard、Android R3dLandTiles.kt syncEyeCap）。網站的鏡頭是 MapLibre 的
  // （setCamera 蓋掉 engine applyView 的「正下方地面＋4 m」），MapLibre 的高程又比新地景粗：拉近、壓低俯角或開在峽谷時，眼睛會落進山坡或谷壁裡
  // （畫面上下顛倒、房子懸空、整片深色剪影）。眼睛沿「看向點→眼睛」往後退，查它底下的地面（周圍 3×3、每隔 20 m 取最高），
  // 算出離地剛好 8 m 的鏡頭距離，換成 zoom 上限交給 map.setMaxZoom（手勢與跟車都被夾住；現在超過時 MapLibre 自己退回）；附近沒有圖磚時放回原本的上限。
  // 比 App 多兩件：換地方先放開上限（下面 jumpTo／easeTo／flyTo）、被推遠的 zoom 等地面讓開再放回去（eyeWant）。
  // 取樣範圍：App 用周圍 3×3 個 80 m 格的平均高；網站查的是細網格，±80 m 在峭壁旁會取到高出很多的山壁，跟車經過清水斷崖時
  // 鏡頭離地還有 150 m 就被夾（網站跟車不會每格重設 zoom，夾下去就回不來）。±20 m 只防鏡頭貼著坡面，鑽山的情形照樣擋得住（第 52 項驗證）。
  const EYE_CLEAR_M = 8, EYE_NEAR_M = 20;
  let eyeBase = null, eyeCap = null, eyeWant = null, eyeForced = null, eyeSelf = false;
  // 自己發出的 setZoom／setMaxZoom（MapLibre 內部走 jumpTo）不經過下面「明確指定新 zoom」那段，不然放回 zoom 的那一下會把記住的值清掉（12-05 mtn17）
  const eyeDo = f => queueMicrotask(() => { eyeSelf = true; try { f(); } finally { eyeSelf = false; } });   // 不在 MapLibre 畫這一格的途中改鏡頭
  function groundEN(e, n) {
    const T = api.TILE_M;
    if (api.tiles.get(`E${Math.floor(e / T)}_N${Math.floor(n / T)}`)?.h || api.fars.get(`F${Math.floor(e / (T * 4))}_${Math.floor(n / (T * 4))}`)?.h) return api.groundAt(e, n);
    for (const [k, M] of farLevels()) if (api.fars.get(`L${k}:F${Math.floor(e / M)}_${Math.floor(n / M)}`)?.h) return api.groundAt(e, n);
    return NaN;
  }
  function groundMax(e, n) {
    let best = NaN;
    for (const de of [-EYE_NEAR_M, 0, EYE_NEAR_M]) for (const dn of [-EYE_NEAR_M, 0, EYE_NEAR_M]) { const g = groundEN(e + de, n + dn); if (Number.isFinite(g) && !(g <= best)) best = g; }
    return best;
  }
  function eyeGuard(cam, origin, dist) {
    const p = map.getPitch() * Math.PI / 180, b = map.getBearing() * Math.PI / 180, cp = Math.max(Math.cos(p), .2), sp = Math.sin(p);
    const e0 = origin.e + cam[0], n0 = origin.n - cam[2];
    let d = dist, found = false;
    for (let i = 0; i < 6 && dist > 0; i++) {
      const s = d - dist, g = groundMax(e0 - s * sp * Math.sin(b), n0 - s * sp * Math.cos(b));
      if (!Number.isFinite(g)) break;
      found = true;
      const step = (g + EYE_CLEAR_M - (cam[1] + s * cp)) / cp;
      d = Math.max(1, d + step);
      if (Math.abs(step) < .5) break;
    }
    // 上限一直掛著（不等快碰到地面才設）：MapLibre 5.9 的滾輪、捏合在手勢開始時複製一份鏡頭狀態，手勢中途才改的上限擋不住（12-05 mtn16 實測滾到 21 級）
    const z = map.getZoom(), cap = found ? z - Math.log2(d / dist) : null;
    // 被夾退的 zoom 等地面讓開再放回去：跟車只改中心不改 zoom，不放回去的話經過一段峭壁就一路變遠。使用者或別的程式改過 zoom 就不管。
    if (eyeWant != null) {
      if (Math.abs(z - eyeForced) > .02) eyeWant = null;
      else {
        const to = Math.min(eyeWant, cap ?? Infinity);
        // 每次至少放回 0.05 級，免得每格微動；最後一段不到 0.05 就直接補齊（12-05 跟車停在 16.965、差 0.035 補不上）
        if (to > z + .05 || (to > z + .005 && to >= eyeWant - .01)) { setEyeCap(cap); eyeForced = to; if (to >= eyeWant - .01) eyeWant = null; eyeDo(() => map.setZoom(to)); return; }
      }
    }
    setEyeCap(cap);
  }
  function setEyeCap(cap) {
    if (eyeBase == null) eyeBase = map.getMaxZoom();
    const target = cap == null ? eyeBase : Math.max(map.getMinZoom(), Math.min(eyeBase, cap));
    if (eyeCap == null && target >= eyeBase) return;
    if (eyeCap != null && Math.abs(eyeCap - target) < .02) return;
    eyeCap = target >= eyeBase ? null : target;
    if (cap == null) eyeWant = null;
    else { const z = map.getZoom(); if (target < z - .01) { eyeWant = Math.max(eyeWant ?? z, z); eyeForced = target; } }   // 這一次會把鏡頭往後推：記下原本的 zoom
    eyeDo(() => map.setMaxZoom(target));
  }
  // 換地方（中心一次移動超過 2 km：搜尋、分享連結、換跟的車）先放開上限再動：jumpTo／easeTo／flyTo（fitBounds 也走這兩支）一開始就照當下上限
  // 截目標 zoom，不放開的話從山邊跳到平地會停在山邊夾出來的 zoom。到了之後下一格照新地方重算。跟車每格只移動幾公尺，不會放開。
  if (!map.__eyeCapWrapped) {
    map.__eyeCapWrapped = true;
    for (const fn of ['jumpTo', 'easeTo', 'flyTo']) {
      const orig = map[fn].bind(map);
      map[fn] = (opts, ...rest) => {
        if (eyeCap != null && opts?.center) {
          const c = map.getCenter();
          if (c.distanceTo(c.constructor.convert(opts.center)) > 2000) { eyeCap = null; eyeWant = null; map.setMaxZoom(eyeBase); }
        }
        // 明確指定新的 zoom 時以新的為準：超過上限就記成「等地面讓開再放回」的值，不然放回的會是更早的舊 zoom（12-05 九份 17 跑成 18）。
        // 跟車每幀帶「目前的 zoom」平移（index.html M.setView(t, M.getZoom(), …)），那不算新要求，不清掉記住的值。
        if (!eyeSelf && Number.isFinite(opts?.zoom) && Math.abs(opts.zoom - map.getZoom()) > .02) { eyeWant = eyeCap != null && opts.zoom > eyeCap + .01 ? opts.zoom : null; eyeForced = eyeCap; }
        return orig(opts, ...rest);
      };
    }
  }
  // 軌頂高度也給網站（map3d.js railHeight 讀 railTop）：新地景圖磚 rails.json 每條股道帶自己的軌頂（p＝[x, y, 軌頂, 里程]，
  // 跟它畫的道床、橋、隧道口同一份，平原上平順）。網站原本的建置期剖面（level-profiles）照舊 DEM 求解：小橋一律離地 6 公尺、
  // 月台處 DEM 的突起也墊上去，新地景地面沒有那些起伏，列車就在頂埔這類地方拱起來又落下。App 的新擺位也是用這一份軌頂。
  // 隧道（kind 2）也一起取：建置剖面的洞口高度是舊 DEM 在山坡上的估計，比新地景的洞口高好幾公尺（11-23 抽量 14 個洞口高 4～15 公尺），
  // 只換露天段的話列車進洞會往下掉一截；新地景自己洞口內外是連續的。
  // 同一條 OSM way 用 way 編號對上，再把點投影到那條股道上取高度（不靠里程，兩邊的量距方式差千分之幾）。
  // 股道表只在引擎開著電車線（ocs，預設開）或輕軌時留在 t.tw2Tracks；
  // 沒有、這一格還沒到、或 8 公尺內找不到同一條 way 就回 NaN，呼叫端退回原本的剖面。
  const trackIx = new WeakMap();
  function tileTracks(t) {
    if (!t?.tw2Tracks) return null;
    let ix = trackIx.get(t);
    if (!ix) {
      ix = new Map();
      for (const tk of t.tw2Tracks) {
        if (!(tk.p?.length >= 8)) continue;
        const k = String(tk.way); if (!ix.has(k)) ix.set(k, []); ix.get(k).push(tk.p);
      }
      trackIx.set(t, ix);
    }
    return ix;
  }
  const RAIL_SNAP_M = 8, CELLS9 = [[0, 0], [-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  function railTopLL(wayId, lng, lat) {
    if (!api) return NaN;
    const [e, n] = tmLL(lng, lat), T = api.TILE_M, ti = Math.floor(e / T), tj = Math.floor(n / T), id = String(wayId);
    let best = RAIL_SNAP_M * RAIL_SNAP_M, z = NaN;
    for (let k = 0; k < 9; k++) { // 先找本格；軌道剛好壓在格邊時本格可能沒有那一段，再看八鄰格
      const [di, dj] = CELLS9[k];
      const pieces = tileTracks(api.tiles.get(`E${ti + di}_N${tj + dj}`))?.get(id);
      if (!pieces) continue;
      const x = e - (ti + di) * T, y = n - (tj + dj) * T;
      for (const p of pieces) for (let i = 4; i < p.length; i += 4) {
        const ax = p[i - 4], ay = p[i - 3], dx = p[i] - ax, dy = p[i + 1] - ay, q = dx * dx + dy * dy;
        const f = q ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / q)) : 0, ex = x - ax - f * dx, ey = y - ay - f * dy, d2 = ex * ex + ey * ey;
        if (d2 < best) { best = d2; z = p[i - 2] + f * (p[i + 2] - p[i - 2]); }
      }
      if (!k && Number.isFinite(z)) break;
    }
    return z;
  }
  // 平交道鋪板（roads.json streetDecks，引擎在 t.near.street.decks 畫成 railpanel）：網站自己的立體列車道床（rail-structures.js）
  // 頂面就在新地景軌頂，路面與鋪板整條被它蓋住。這裡回答「一小段軌道有沒有穿過鋪板」：外廓取鋪板全部頂點的凸包（平面、公尺），
  // 軌道線段的中心線與左右各半個道床頂寬三條線各跟凸包求交，取最外緣；立體列車那幾段道床讓開（鋼軌留著），鋪板就看得到。
  // 回傳線段參數的區間清單 [[t0, t1], …]（0＝起點、1＝終點，由小到大、互不重疊）；沒穿過、或這一格鋪板還沒到就回 null。只有新地景接手時 map.railIslandGround 才在，舊地景與衛星底圖不受影響。
  const DECK_MARGIN_M = 0.1, BED_HALF_M = 1.5, deckHulls = new WeakMap();
  function hullOf(d) {
    let h = deckHulls.get(d);
    if (h) return h;
    const v = d[3], pts = [];
    for (let i = 0; i + 1 < v.length; i += 3) pts.push([d[0] + v[i] / 100, d[1] + v[i + 1] / 100]);
    pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const p of pts) { while (lo.length > 1 && cross(lo.at(-2), lo.at(-1), p) <= 0) lo.pop(); lo.push(p); }
    for (const p of pts.slice().reverse()) { while (up.length > 1 && cross(up.at(-2), up.at(-1), p) <= 0) up.pop(); up.push(p); }
    const poly = lo.slice(0, -1).concat(up.slice(0, -1)), edges = [];
    for (let i = 0; i < poly.length; i++) { // 逆時針，外法向＝(dy, -dx)
      const a = poly[i], b = poly[(i + 1) % poly.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L > 1e-6) edges.push([dy / L, -dx / L, (dy * a[0] - dx * a[1]) / L + DECK_MARGIN_M]);
    }
    deckHulls.set(d, h = { cx: d[0], cy: d[1], r: Math.max(...pts.map(p => Math.hypot(p[0] - d[0], p[1] - d[1]))) + BED_HALF_M + 1, edges });
    return h;
  }
  const clipHull = (h, x0, y0, dx, dy) => { // Cyrus–Beck：x0 + t*dx 落在凸包內的 [t0, t1]
    let t0 = 0, t1 = 1;
    for (const [nx, ny, c] of h.edges) {
      const num = c - (nx * x0 + ny * y0), den = nx * dx + ny * dy;
      if (Math.abs(den) < 1e-9) { if (num < 0) return null; continue; }
      const t = num / den;
      if (den > 0) t1 = Math.min(t1, t); else t0 = Math.max(t0, t);
      if (t0 >= t1) return null;
    }
    return [t0, t1];
  };
  let deckTiles = 0;
  function deckSpanLL(a, b) {
    if (!api || !deckTiles) return null;
    const [e0, n0] = tmLL(a[0], a[1]), ax = e0, ay = n0, [e1, n1] = tmLL(b[0], b[1]), dx = e1 - ax, dy = n1 - ay, L = Math.hypot(dx, dy);
    if (L < 1e-6) return null;
    const T = api.TILE_M, mx = (ax + e1) / 2, my = (ay + n1) / 2, ti = Math.floor(mx / T), tj = Math.floor(my / T), px = -dy / L * BED_HALF_M, py = dx / L * BED_HALF_M;
    let out = null;
    for (let k = 0; k < 9; k++) {
      const [di, dj] = CELLS9[k], decks = api.tiles.get(`E${ti + di}_N${tj + dj}`)?.near?.street?.decks;
      if (!decks?.length) continue;
      const ox = (ti + di) * T, oy = (tj + dj) * T;
      for (const d of decks) {
        const h = hullOf(d);
        if (Math.hypot(mx - ox - h.cx, my - oy - h.cy) > h.r + L / 2) continue;
        for (const s of [-1, 0, 1]) {
          const r = clipHull(h, ax - ox + px * s, ay - oy + py * s, dx, dy);
          if (r) (out ||= []).push(r);
        }
      }
    }
    if (!out) return null;
    out.sort((p, q) => p[0] - q[0]); // 重疊的併成一段；中央分隔島那種分開的鋪板留成兩段，中間的道床照畫
    const merged = [out[0]];
    for (const r of out.slice(1)) { const m = merged.at(-1); if (r[0] <= m[1]) m[1] = Math.max(m[1], r[1]); else merged.push(r); }
    return merged;
  }
  const ground = { at: groundLL, railTop: railTopLL, deckSpan: deckSpanLL, sun: { strength: -1 }, rev: 0 }; let groundSig = '', groundAt = 0;
  function syncGround(now) {
    const on = active && revealed && !!api;
    if (!on) { if (map.railIslandGround === ground) { delete map.railIslandGround; ground.rev++; groundSig = ''; } return; }
    if (map.railIslandGround !== ground) { map.railIslandGround = ground; ground.rev++; groundSig = ''; }
    if (now - groundAt < 200) return; groundAt = now;
    let a = 0, b = 0, r = 0, dk = 0; for (const t of api.tiles.values()) { if (t.h) a++; if (t.tw2Tracks) r++; if (t.near?.street?.decks?.length) dk++; } for (const f of api.fars.values()) if (f.h) b++;
    deckTiles = dk;
    const sig = a + ':' + b + ':' + r + ':' + dk + ':' + api.tiles.size + ':' + api.fars.size; // r：股道表到貨也要重建（軌頂從建置剖面換成新地景的）
    if (sig !== groundSig) { groundSig = sig; ground.rev++; }
  }

  // 保底（?ls.auto=1 才開；網站在電腦與開場那一趟替它打開）：這個視角的圖磚到齊、靜下來 1 秒後，用原本的像素比量 8 格 engine 的每格時間
  // （畫完讀回一個像素，等 GPU 真的畫完才算）。中位數超過 66 ms 先不判，等 3 秒、再靜下來 1 秒重量一次，兩次都超過 → onSlow（網站這次退回舊地景並告訴使用者）；
  // 不降像素比、不降解析度。重量一次（12-05）：A54 開 11 次有 2 次被判成太慢、整頁換回舊地景（溫度級 0～1），同一支手機五次有一次看到舊地景；
  // 真的跑不動的裝置兩次都會超過，照樣退回，只晚約 5 秒（12-05 Mac 無視窗人為讓讀回卡 100 ms：2.1 → 7.1 秒）。
  // 門檻只看每格時間，不看顯卡型號；?ls.autoMs=<退回> 可改（驗收用）。要降像素比的手動對照用 engine 自己的 ?ls.adapt=1 或 ?ls.pr=。
  // 門檻 11-29 從 33 放寬到 66（A54 這級也用新地景）：A54 量到 38 ms，但它卡的是主執行緒，退回舊地景格數一樣、只換掉畫面。
  const PROBE_GIVEUP_MS = Number(String(extra.autoMs || '66').split(',').pop());
  const PROBE_TRIES = 2, PROBE_RETRY_MS = 3000, PACE_GIVE_MS = 33;
  const probe = extra.auto === '1' ? { state: 'wait', quietAt: 0, retryAt: 0, ms: [], t: [], log: [], runs: [], px: new Uint8Array(4) } : null;
  const lastProgramId = () => { let m = -1; for (const p of api.renderer.info.programs || []) if (p.id > m) m = p.id; return m; };   // three 的 program 流水號：前後相減＝這段時間新編了幾個
  let openingProbeGate = null, probeWake = 0;
  function wakeProbeIn(ms) {
    if (probeWake) return;
    probeWake = setTimeout(() => { probeWake = 0; if (active && probe?.state === 'wait') map.triggerRepaint(); }, Math.ceil(ms));
  }
  function probeFrame(t0, now) {
    if (probe.state === 'wait') {
      if (!revealed || api.pending() > 0 || map.isMoving()) probe.quietAt = 0;
      else if (now < probe.retryAt) { probe.quietAt = 0; wakeProbeIn(probe.retryAt - now); }
      else {
        if (!probe.quietAt) probe.quietAt = now;
        if (!movieCoversMap && !openingProbeGate) {
          const left = 1000 - (now - probe.quietAt);
          if (left > 0) wakeProbeIn(left);   // 靜止地圖不一定再畫，靜候時間到時只喚醒一格
          else { probe.state = 'run'; probe.ms = []; probe.t = []; probe.p0 = lastProgramId(); map.triggerRepaint(); }
        }
      }
      return;
    }
    const gl = api.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, probe.px);
    probe.ms.push(performance.now() - t0); probe.t.push(t0);
    if (probe.ms.length < 9) { map.triggerRepaint(); return; }
    const ms = probe.ms.slice(1).sort((a, b) => a - b)[4], pr = api.renderer.getPixelRatio();   // 第一格可能帶陰影重畫與上傳，不算
    probe.log.push([pr, +ms.toFixed(1)]);
    // 判定用的原始數字留一份（probeRecord 讀）：九格各自的毫秒、格與格的間隔（主執行緒忙不忙）、開頁後第幾毫秒、這九格中途新編了幾個 program
    probe.runs.push({ atMs: Math.round(now - activeSince), pr, medianMs: +ms.toFixed(1), giveUpMs: PROBE_GIVEUP_MS, framesMs: probe.ms.map(x => +x.toFixed(1)),
      gapsMs: probe.t.slice(1).map((x, i) => +(x - probe.t[i]).toFixed(1)), newPrograms: lastProgramId() - probe.p0 });
    if (ms <= PROBE_GIVEUP_MS) { probe.state = 'done'; if (ms > PACE_GIVE_MS && !tierFixed) setTier(Math.max(pace.tier, 1), 'probe ' + ms.toFixed(0)); }
    else if (probe.runs.length < PROBE_TRIES) { probe.state = 'wait'; probe.quietAt = 0; probe.retryAt = now + PROBE_RETRY_MS;   // 第一次超過：等一下再量
      wakeProbeIn(PROBE_RETRY_MS); }
    else if (!tierFixed && pace.tier < 2) { setTier(2, 'probe ' + ms.toFixed(0)); probe.state = 'wait'; probe.quietAt = 0; probe.retryAt = now; wakeProbeIn(1000); }   // 兩次都超過：先減量再量一次，還是超過才退回舊地景
    else { probe.state = 'slow'; queueMicrotask(() => onSlow?.({ ms, log: probe.log })); }
  }
  // 跟車減負（11-29）：觸控裝置保底量完、留在新地景的，跟車與放空時（網站的 follow()）關地景陰影、像素比降到 1；
  // 停下來看地圖時照舊。保底還沒量完、沒開保底（?ls.auto=0）、電腦都不動。iPhone 17 Pro 跟車省電開 21.5→50 格、A54 12.3→16.5 格。
  // ?ls.lite=0 關、=1 不看保底（還是只在跟車與放空時）；setLite('auto'|'on'|'off') 同一頁切換，前後對照用。
  const coarse = matchMedia('(pointer: coarse)').matches;
  let lite = false, liteMode = extra.lite === '1' ? 'on' : extra.lite === '0' ? 'off' : 'auto', sun = null, sunCast = false;
  const liteTier = () => liteMode === 'on' || (liteMode === 'auto' && coarse && probe?.state === 'done');
  function setLite(on) {
    if (on === lite || !api) return;
    lite = on; applyLoad();
  }
  // 中間級（地景加強 1223）：原本只有「全開」和「整個退回舊地景」，33～66 ms 的裝置沒有人管。畫面在動而跟不上時一級一級減：
  // 1＝近景的草、灌木和枕木減半；2＝再少一些、關陰影，觸控裝置像素比壓到 1.125（電腦不降解析度）；3＝近景只留地面和軌道的著色。
  // 只看畫面在動、圖磚都到齊那段的格距；降了沒有比較快就再試下一級，都沒用（卡在主執行緒）才回到原本那級、這次不再試。?ls.tier=0~3 固定在某一級，驗收用。
  const TIER_NEAR = [1, .5, .3, 0], TIER_RATIO = coarse ? [Infinity, Infinity, 1.125, 1.125] : [Infinity, Infinity, Infinity, Infinity];
  const PACE_SLOW_MS = 45, PACE_GOOD_MS = 22, PACE_FRAMES = 40, tierFixed = extra.tier != null;
  const pace = { tier: 0, last: 0, gaps: [], bad: 0, good: 0, from: 0, back: 0, stop: false, upWait: 6, log: [] };
  function applyLoad() {
    const shade = !(lite || pace.tier >= 2);
    if (sun && sunCast && sun.castShadow !== shade) { sun.castShadow = shade; if (shade) api.renderer.shadowMap.needsUpdate = true; }   // 打開時重畫一次陰影（engine 跟車途中排的重畫 three 會留著，這裡是鏡頭沒動過也保證畫）
    rain?.setRatioCap(Math.min(lite ? 1 : Infinity, TIER_RATIO[pace.tier]));
    near?.setLevel(TIER_NEAR[pace.tier]);
    drawnMatrix = null; invalidateOpeningFrame(); map.triggerRepaint();
  }
  function setTier(n, why) {
    n = Math.max(0, Math.min(3, n | 0)); if (n === pace.tier || !api) return;
    pace.log.push([pace.tier, n, why]); pace.tier = n; pace.gaps.length = 0; pace.bad = pace.good = 0; applyLoad();
  }
  // 下一個真的會省到的級：近景沒開時（中、遠距離）1 和 3 等於沒減，跟車減負已經關陰影時 2 只剩近景那一份
  const nextTier = () => { const n = near?.k > .02; for (let t = pace.tier + 1; t <= 3; t++) if (t === 2 ? n || !lite : n) return t; return 0; };
  function paceFrame(now, busy) {
    const gap = now - pace.last; pace.last = now;
    if (tierFixed || !revealed || busy || document.hidden || gap > 400 || !(map.isMoving() || follow())) { pace.gaps.length = 0; return; }
    pace.gaps.push(gap); if (pace.gaps.length < PACE_FRAMES) return;
    const g = pace.gaps.slice().sort((a, b) => a - b), ms = g[PACE_FRAMES >> 1], p90 = g[PACE_FRAMES * .9 | 0]; pace.gaps.length = 0;
    if (pace.from) {   // 剛降一級：沒有快一成就再試下一級，試完都一樣（卡在主執行緒）就回到原本那級、不再試
      const was = pace.from, why = was.toFixed(0) + '>' + ms.toFixed(0); pace.from = 0;
      if (ms > was * .92) { const n = nextTier(); if (n) { setTier(n, 'same ' + why); pace.from = was; } else { pace.stop = true; setTier(pace.back, 'back ' + why); } return; }
      pace.back = pace.tier;
    }
    if (ms > PACE_SLOW_MS) { pace.good = 0; const n = !pace.stop && ++pace.bad >= 2 && nextTier(); if (n) { pace.back = pace.tier; setTier(n, 'slow ' + ms.toFixed(0)); pace.from = ms; } return; }
    pace.bad = 0;
    // 手機省電模式鎖 30 格：穩穩停在 33 毫秒也算順。加回去又變慢的話，下一次要等兩倍久
    if (pace.tier && (ms < PACE_GOOD_MS || (ms < 34.5 && p90 < 37))) { if (++pace.good >= pace.upWait) { pace.upWait *= 2; setTier(pace.tier - 1, 'good ' + ms.toFixed(0)); } } else pace.good = 0;
  }
  const movie = window.RI_HOME_OPENING;
  let needsOpeningFrame = false, retainedMovieFrame = null, movieFrameRequested = false;
  let holdLateScene = false, lateQuietAt = 0, primedLandscape = false;
  const webkitOpening = navigator.vendor === 'Apple Computer, Inc.';
  let swapped = false, waitForInput = false, irisPresented = false, openingViewChanged = false;
  function waitForOpeningIris() {
    if (irisPresented || openingProbeGate) return;
    holdLateScene = waitForInput = true;
    openingProbeGate = afterOpeningIris(movie, repaint => {
      openingProbeGate = null;
      if (repaint) { irisPresented = true; map.triggerRepaint(); }
    });
  }
  function observeLateGeometry(now, count = api.pending()) {
    if (!api.tiles.size || count || map.isMoving()) lateQuietAt = 0;
    else if (!lateQuietAt) lateQuietAt = now;
  }
  function invalidateOpeningFrame() {
    if (!retainedMovieFrame) return;
    retainedMovieFrame = null;
    needsOpeningFrame = true;
    if (webkitOpening && active && movieCoversMap && revealed) {
      // 時刻、雨雲、畫布或場景異動。先恢復完整底圖，等新的全尺寸畫面，按鍵前不做冷繪。
      revealed = false; holdLateScene = waitForInput = true; lateQuietAt = 0;
      clearRevealTracking();
      queueMicrotask(() => {
        if (active && !revealed) { restore(); syncGround(performance.now()); map.triggerRepaint(); }
      });
    }
  }
  canvas.addEventListener('webglcontextrestored', invalidateOpeningFrame);
  map.on('movestart', () => {
    if (webkitOpening && movie?.run && !movie.done && (primedLandscape || holdLateScene || retainedMovieFrame)) {
      // 新鏡位要先完成一次圖磚排程。舊鏡位的 pending=0 不能代表新鏡位也沒有缺塊。
      openingViewChanged = true; holdLateScene = true; lateQuietAt = 0;
      if (revealed) {
        revealed = false; clearRevealTracking();
        restore(); syncGround(performance.now());
      }
    }
    invalidateOpeningFrame();
  });
  map.on('moveend', () => { if (openingViewChanged) map.triggerRepaint(); });
  // 把近裁面四角的視線投到地面。四條視線全朝同一側時，另一側的遠景即使有高山也不可能出現在畫面中。
  let farView = null;
  function openingFarView() {
    const { camera, origin } = api, { x, z } = camera.position;
    const world = camera.matrixWorld.elements, projection = camera.projectionMatrixInverse.elements;
    const e = origin.e + x, n = origin.n - z;
    if (farView && e === farView.e && n === farView.n && x === farView.x && z === farView.z &&
        world.every((v, i) => v === farView.world[i]) && projection.every((v, i) => v === farView.projection[i])) return farView;
    const rays = mul(world, projection);
    let east = true, west = true, north = true, south = true;
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const w = i * rays[3] + j * rays[7] - rays[11] + rays[15];
      if (!(w > 0)) { east = west = north = south = false; break; }
      const dx = (i * rays[0] + j * rays[4] - rays[8] + rays[12]) / w - x;
      const dz = (i * rays[2] + j * rays[6] - rays[10] + rays[14]) / w - z;
      east &&= dx > 1e-5; west &&= dx < -1e-5; north &&= dz < -1e-5; south &&= dz > 1e-5;
    }
    return farView = { e, n, x, z, east, west, north, south, world: world.slice(), projection: projection.slice() };
  }
  function farBehindView(f, view) {
    return (view.east && f.e0 + f.M < view.e - 1) || (view.west && f.e0 > view.e + 1) ||
      (view.north && f.n0 + f.M < view.n - 1) || (view.south && f.n0 > view.n + 1);
  }
  function openingFarState(count) {
    if (!count || !api.tiles.size || map.isMoving()) return null;
    let missing = 0;
    for (const f of api.fars.values()) if (f.state !== 'ready') missing++;
    if (count !== missing) return null;
    // 近景、上傳及夜圖全備妥。所有遠景共用同一組視線；可見遠景仍缺時只能在完整底圖後面預熱。
    const view = openingFarView();
    for (const f of api.fars.values()) {
      if (f.state !== 'ready' && !farBehindView(f, view)) return missing < api.fars.size - missing ? 'prime' : null;
    }
    return 'hidden';
  }
  function retainedFrameMatches(canvas, count) {
    const frame = retainedMovieFrame;
    if (!frame || frame.width !== canvas.width || frame.height !== canvas.height ||
        frame.minute !== lastMinute || frame.date !== params.get('date') || map.isMoving() ||
        !mainMatrix.every((v, i) => v === frame.matrix[i])) return false;
    count ??= api.pending();
    return !count || (frame.hiddenFar && openingFarState(count) === 'hidden');
  }
  let movieCoversMap = !!(movie?.run && !movie.done && movie.root?.isConnected && !movie.root.classList.contains('leaving'));
  let drawnMatrix = null, drawnW = 0, drawnH = 0;
  function draw() {
    if (!api || !active || !mainMatrix) return;
    // 網站時刻／日期 → engine 的太陽、月亮與夜景（engine 每次 setTime 都重讀 params 的 date）
    const d = date?.(); if (d && d !== params.get('date')) { params.set('date', d); lastMinute = -1; }
    const h = hour(), minute = Math.floor(h * 60);
    // setTime 會重建反射貼圖。除了時間與開關變更，只在跨區移動時多算一次。
    const center = lightCenter();
    const moved = !!center !== !!sunCenter || (center && Math.max(Math.abs(center.lng - sunCenter.lng), Math.abs(center.lat - sunCenter.lat)) >= .05);
    if (minute !== lastMinute || moved) {
      invalidateOpeningFrame(); lastMinute = minute; sunCenter = center;
      api.setTime(h);
    }
    // 這一格要的圖磚範圍與層級（schedule 每 250 ms 看一次 view）：畫面中心＋鏡頭到中心的距離、方位、俯角，都從真的鏡頭算
    const { view, origin, camera } = api, { cam, Er, Nr } = solve(origin);
    const ty = api.groundAt(Er, Nr), dx = cam[0] - (Er - origin.e), dy = cam[1] - ty, dz = cam[2] + (Nr - origin.n), dist = Math.hypot(dx, dy, dz);
    view.e = Er; view.n = Nr; view.dist = dist; view.az = Math.atan2(-dx, dz); view.pitch = Math.asin(Math.max(-1, Math.min(1, dy / dist)));
    api.applyView();
    if (openingViewChanged && !map.isMoving()) { openingViewChanged = false; api.schedule(); }
    setLite(liteTier() && !!follow());   // 在判斷「跟上一格一樣」之前切：換像素比會清掉畫布，這一格一定要重畫
    // 鏡頭與畫布大小都跟上一格一樣，engine 就可以不重畫（要不要畫由 engine 判斷：還在載入、重建、水面該補格時照畫）
    const cv = api.renderer.domElement;
    const pendingBefore = api.pending();
    if (retainedMovieFrame && !retainedFrameMatches(cv, pendingBefore)) invalidateOpeningFrame();
    if (!movieCoversMap && retainedMovieFrame && openingProbeGate) return;
    let still = revealed && !needsOpeningFrame && !!drawnMatrix && cv.width === drawnW && cv.height === drawnH;
    for (let i = 0; still && i < 16; i++) still = mainMatrix[i] === drawnMatrix[i];
    if (!still && revealed) eyeGuard(cam, origin, dist);
    drawnMatrix = mainMatrix; drawnW = cv.width; drawnH = cv.height;
    const t0 = performance.now(), probing = probe?.state === 'run';
    rain.update(t0, api.night);
    if (revealed) near?.update(view.e, view.n, view.dist);
    if (movieCoversMap && (!movie.root?.isConnected || movie.done || movie.root.classList.contains('leaving'))) movieCoversMap = false;
    // 地景備妥後在影片後方接手底圖，開始計算靜止時間。揭幕時才量完整畫面的繪製速度。
    // 近景齊備可在底圖後面預熱全尺寸畫面。最後可見的圖磚也到齊才交接畫布。
    if (holdLateScene) observeLateGeometry(t0, pendingBefore);
    const openingActive = !!(movie?.run && !movie.done && movie.root?.isConnected);
    // 進站後才載入整個地景模組時，它會錯過按鍵回呼。第一格沿用同一個光圈交接點。
    if (openingActive && webkitOpening && !revealed && !movieCoversMap && !waitForInput && movie.root.classList.contains('leaving')) waitForOpeningIris();
    const farState = openingActive && webkitOpening && !revealed ? openingFarState(pendingBefore) : null;
    const hiddenFar = farState === 'hidden';
    const prime = farState === 'prime' && movieCoversMap && !coarse && !swapped && !primedLandscape && !waitForInput;
    const maySubmit = !openingViewChanged && (!waitForInput || irisPresented || movieFrameRequested || !openingActive);
    const finishPrime = (primedLandscape || (holdLateScene && irisPresented)) && maySubmit && !revealed &&
      api.tiles.size && !map.isMoving() && (!pendingBefore || hiddenFar);
    const prepaint = finishPrime || (hiddenFar && maySubmit) || (movieFrameRequested && movieCoversMap && (holdLateScene || (revealed && needsOpeningFrame)) &&
      api.tiles.size && !pendingBefore && !map.isMoving());
    movieFrameRequested = false;
    const keepBasemap = (holdLateScene || primedLandscape) && !prepaint && !prime && !revealed && openingActive;
    // 保留既有底圖，讓 WebKit 能先呈現光圈，再提交晚到的完整地景。
    if (keepBasemap && api.tiles.size && !pendingBefore) return;
    const warming = keepBasemap || (movieCoversMap && !prepaint && !prime && (revealed || pendingBefore > 0 || !api.tiles.size));
    // 地景尚未接手時，下方仍是舊底圖；現有的就緒、逾時與失敗交接條件都要能再取得一格。
    const behindBasemap = !prepaint && !movieCoversMap && !revealed && movie?.run && !movie.done &&
      pendingBefore > 0 && !tilesSettled(t0) && t0 - activeSince < REVEAL_MAX_MS;
    // 真正交接的第一格就把原來由地景畫的區域站體與建物畫在完整場景內。
    regional.frame((revealed || prepaint || prime || (holdLateScene && !keepBasemap && !behindBasemap)) && !regionalLand);
    if (xmas.frame(revealed)) { drawnMatrix = null; map.triggerRepaint(); }
    const prepared = api.frame(t0, still && !probing && !prepaint && !prime, warming || behindBasemap, movieCoversMap && !warming && !prepaint && !prime);
    if (prime && prepared !== false && prepared !== 'warmBloom') {
      primedLandscape = true;
      needsOpeningFrame = true;
      map.triggerRepaint();
      return;
    }
    const pendingAfter = api.pending();
    if (prepared === false) {
      if (holdLateScene) observeLateGeometry(performance.now(), pendingAfter);
      if (!revealed) tilesSettled(t0);
      else if (probe?.state === 'wait') probeFrame(t0, performance.now());
      if (pendingAfter > 0 || (!revealed && (primedLandscape || !keepBasemap || !api.tiles.size))) map.triggerRepaint();
      return;
    }
    if (prepared === 'warmBloom' && webkitOpening && !revealed && movieCoversMap) {
      // 16px 暖機不改動預設畫布。完整底圖繼續留著，按鍵時無須同步切換 MapLibre 圖層。
      needsOpeningFrame = true; holdLateScene = true;
      observeLateGeometry(performance.now(), pendingAfter);
      return;
    }
    const fullVisibleScene = prepaint && (!pendingAfter || (hiddenFar && openingFarState(pendingAfter) === 'hidden'));
    needsOpeningFrame = prepared === 'warmBloom' || (prepaint && !fullVisibleScene);
    if (fullVisibleScene && (movieCoversMap || (finishPrime && openingActive))) {
      retainedMovieFrame = { hiddenFar, matrix: mainMatrix, width: cv.width, height: cv.height, minute: lastMinute, date: params.get('date') };
    }
    if (finishPrime && fullVisibleScene && !movieCoversMap && openingActive && !openingProbeGate) {
      const gate = openingProbeGate = openingProbeFence(api.renderer.getContext(), repaint => {
        openingProbeGate = null; retainedMovieFrame = null;
        if (repaint) map.triggerRepaint();
      });
      gate.afterDraw();
    }
    state.frames++;
    const now = performance.now();
    paceFrame(t0, pendingAfter > 0 || probing);
    if (!holdLateScene && probe && (probing || probe.state === 'wait')) probeFrame(t0, now);
    if (!revealed && !keepBasemap && (!finishPrime || fullVisibleScene) && (fullVisibleScene || (pendingAfter === 0 && [...api.tiles.values()].some(t => t.state === 'ready')) || tilesSettled(now) || now - activeSince > REVEAL_MAX_MS)) {
      revealed = true;
      if (holdLateScene && probe?.state === 'wait') {
        // 幾何早已靜止；真正的全尺寸首幀提交後才允許啟動九幀讀回。
        probe.quietAt = lateQuietAt;
        probeFrame(t0, now);
      }
      holdLateScene = primedLandscape = false; lateQuietAt = 0; clearRevealTracking();
      if (probe?.state === 'wait') map.triggerRepaint();
      queueMicrotask(() => { enforce(); onState?.(state); });   // 不在 MapLibre 畫這一格的途中改樣式
    }
    syncGround(now);
    if (pendingAfter > 0 || !revealed) map.triggerRepaint();
  }

  const layer = {
    id: LAYER_ID, type: 'custom', renderingMode: '3d',
    render(gl, args) { mainMatrix = Float64Array.from(args.defaultProjectionData.mainMatrix); draw(); },
  };

  // 遮擋：網站的列車、高架、路線畫完之後（緊接在 live-vehicles-3d 後面），在「新地景的建物／站體比網站畫面更近」的像素
  // 把 MapLibre 畫布淡化成 42%——兩張畫布疊起來，被大樓擋住的部分就跟台北地下段一樣半透明透出來，沒被擋的照舊。
  // 幾何是 engine 畫陰影用的那一份（不含 engine 自己的高架：跟網站的高架幾乎重合，會一格一格閃）；兩張畫布不同 GL context，位置與索引另上傳一份。
  // 樹（12-10）：engine 的樹是每格一個 InstancedMesh，不在陰影那份清單裡，列車開過樹林時整列蓋在樹前面。
  //   另用一支「每棵帶自己矩陣」的程式畫同一份樹形，樹比網站畫面更近的像素一樣淡化（跟大樓同一個模板，重疊只淡一次）。
  //   樹只在列車車廂的螢幕外框裡淡化：地名是立在錨點上的看板、不寫深度，那幾個像素背後是遠處的山坡，
  //   山上樹林一定比它近——不限範圍的話，山區的宮廟、學校名會整片被樹淡掉（大樓也會淡地名，但只在大樓上、原本就這樣）。
  //   只在電腦：樹林常常鋪滿半個畫面，手機多一趟大面積混色要先在 A54 量過（中階手機負擔優先）。
  // 站前聖誕樹（xmas-stations.mjs，自己一種材質，也不在陰影那份清單裡）：同樣只在車廂外框裡，手機也畫（一座站一個網格）；
  //   樹後面的列車整段藏起來，不留 42%：樹比列車窄得多，透出來反而像列車從樹中間開過去。
  const occ = { on: true, gl: null, prog: null, uM: null, entries: new Map(), key: '', casters: [], drawn: 0, maskDrawn: 0,
    trees: !coarse, treeProg: null, treeUM: null, treeCut: null, treeGeos: new Map(), treeMeshes: new Map(), treesDrawn: 0,
    leafPass: null, leafDraws: 0, xmasDrawn: 0 };
  const GHOST_KEEP = .42; // 跟 rail-3d 地下段列車的不透明度一致
  function occProgram(gl, perTree, leaves = false) {
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    const prog = gl.createProgram();
    const cut = perTree && api.forest;
    const vertex = sh(gl.VERTEX_SHADER, leaves
      ? `#version 300 es
in vec3 p, bud; in mat4 im; in vec2 uv; in float flex, grow; out highp vec2 vUv;
uniform mat4 m; uniform float seconds;
${api.forest.bend}
void main(){ vUv=uv; gl_Position=m*im*vec4(branchPosition(p,bud,grow,im,flex,seconds),1.); }`
      : perTree
      ? `#version 300 es
in vec3 p; in mat4 im; uniform mat4 m;
${cut ? 'uniform vec4 nearCut;\n' + cut.far : ''}
void main(){
  gl_Position=m*im*vec4(${cut ? 'nearCut.w>0.?t2Far(p,im[3].xyz,nearCut.xyz,nearCut.w):' : ''}p,1.);
}`
      : '#version 300 es\nin vec3 p;uniform mat4 m;void main(){gl_Position=m*vec4(p,1.0);}');
    const fragment = sh(gl.FRAGMENT_SHADER, `#version 300 es
precision mediump float;
${leaves ? 'in highp vec2 vUv; uniform sampler2D atlas; uniform float alphaCut;' : ''}
out vec4 o;
void main(){
  ${leaves ? 'if(texture(atlas,vUv).a<alphaCut)discard;' : ''}
  o=vec4(0.,0.,0.,${(1-GHOST_KEEP).toFixed(2)});
}`);
    gl.attachShader(prog, vertex); gl.attachShader(prog, fragment);
    gl.deleteShader(vertex); gl.deleteShader(fragment);
    gl.bindAttribLocation(prog, 0, 'p');
    if (perTree) gl.bindAttribLocation(prog, 1, 'im');
    if (leaves) { gl.bindAttribLocation(prog, 5, 'uv'); gl.bindAttribLocation(prog, 6, 'flex'); gl.bindAttribLocation(prog, 7, 'bud'); gl.bindAttribLocation(prog, 8, 'grow'); }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
    return prog;
  }
  const GL_TYPE = gl => new Map([[Float32Array, gl.FLOAT], [Int16Array, gl.SHORT], [Uint16Array, gl.UNSIGNED_SHORT], [Int32Array, gl.INT], [Uint32Array, gl.UNSIGNED_INT], [Int8Array, gl.BYTE], [Uint8Array, gl.UNSIGNED_BYTE]]);
  function occEntry(gl, g) {
    let e = occ.entries.get(g); if (e) return e;
    const pos = g.attributes.position, idx = g.index, types = GL_TYPE(gl);
    if (!pos || !pos.array?.length || pos.itemSize !== 3) return null;
    const vao = gl.createVertexArray(), vbo = gl.createBuffer(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, pos.array, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, types.get(pos.array.constructor), !!pos.normalized, 0, 0);
    let ibo = null; if (idx) { ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx.array, gl.STATIC_DRAW); }
    gl.bindVertexArray(null);
    e = { vao, vbo, ibo, count: idx ? idx.count : pos.count, itype: idx ? types.get(idx.array.constructor) : 0 };
    occ.entries.set(g, e); return e;
  }
  function releaseEntry(gl, entry) {
    gl.deleteVertexArray(entry.vao); gl.deleteBuffer(entry.vbo);
    if (entry.ibo) gl.deleteBuffer(entry.ibo);
  }
  // 樹形：engine 的樹是非索引多面體（每面三個獨立頂點、為了一面一色），遮擋只要輪廓 ⇒ 位置相同的頂點併成一個，頂點少五倍。
  // engine 的變形只看頂點位置，併起來的形狀跟畫面上那棵一模一樣。
  function treeGeoEntry(gl, g) {
    let e = occ.treeGeos.get(g); if (e) return e;
    const pos = g.attributes.position;
    if (!pos || !pos.array || pos.itemSize !== 3) return null;
    let verts, idx;
    if (g.index) { verts = pos.array; idx = g.index.array; }
    else {
      const seen = new Map(), out = [], ii = new Uint16Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), k = x.toFixed(4) + ',' + y.toFixed(4) + ',' + z.toFixed(4);
        let j = seen.get(k); if (j === undefined) { j = out.length / 3; seen.set(k, j); out.push(x, y, z); }
        ii[i] = j;
      }
      verts = new Float32Array(out); idx = ii;
    }
    gl.bindVertexArray(null); // 綁索引緩衝會寫進「當下綁著的 VAO」：先解開，免得改到上一格樹的 VAO
    const vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
    const ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    e = { vbo, ibo, count: idx.length, itype: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT };
    if (g.attributes.leafFlex) {
      e.uv = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, e.uv);
      gl.bufferData(gl.ARRAY_BUFFER, g.attributes.uv.array, gl.STATIC_DRAW);
      e.flex = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, e.flex);
      gl.bufferData(gl.ARRAY_BUFFER, g.attributes.leafFlex.array, gl.STATIC_DRAW);
      e.bud = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, e.bud);
      gl.bufferData(gl.ARRAY_BUFFER, g.attributes.bud.array, gl.STATIC_DRAW);
    }
    occ.treeGeos.set(g, e); return e;
  }
  // 每格一份：每棵的矩陣上傳一次（樹不會動；engine 改了矩陣 version 會變就重傳），樹形換了（手機中心格）只重綁頂點。
  function treeMeshEntry(gl, m) {
    const ge = treeGeoEntry(gl, m.geometry); if (!ge) return null;
    let e = occ.treeMeshes.get(m);
    const ver = m.instanceMatrix.version;
    if (!e) { e = { vao: gl.createVertexArray(), inst: gl.createBuffer(), ver: -1, geo: null, n: -1, sphere: null }; occ.treeMeshes.set(m, e); }
    if (e.ver !== ver || e.geo !== ge) {
      gl.bindVertexArray(e.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, ge.vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ge.ibo);
      if (ge.uv) {
        gl.bindBuffer(gl.ARRAY_BUFFER, ge.uv); gl.enableVertexAttribArray(5); gl.vertexAttribPointer(5, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, ge.flex); gl.enableVertexAttribArray(6); gl.vertexAttribPointer(6, 1, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, ge.bud); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, e.grow ||= gl.createBuffer());
        if (e.ver !== ver) gl.bufferData(gl.ARRAY_BUFFER, m.geometry.attributes.aGrow.array, gl.DYNAMIC_DRAW, 0, m.count);
        gl.enableVertexAttribArray(8); gl.vertexAttribPointer(8, 1, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(8, 1);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, e.inst);
      if (e.ver !== ver) {
        if (ge.uv) gl.bufferData(gl.ARRAY_BUFFER, m.instanceMatrix.array, gl.DYNAMIC_DRAW, 0, m.count * 16);
        else gl.bufferData(gl.ARRAY_BUFFER, m.instanceMatrix.array, gl.STATIC_DRAW);
        e.n = -1;
      }
      for (let c = 0; c < 4; c++) { gl.enableVertexAttribArray(1 + c); gl.vertexAttribPointer(1 + c, 4, gl.FLOAT, false, 64, c * 16); gl.vertexAttribDivisor(1 + c, 1); }
      gl.bindVertexArray(null);
      e.ver = ver; e.geo = ge;
    }
    // 視錐剔除用的包圍球：每棵的落點框起來再放寬 25 m（最高的樹不到 20 m）。棵數變了才重算。
    if (e.n !== m.count) {
      const A = m.instanceMatrix.array; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
      for (let i = 0; i < m.count; i++) { const o = i * 16, x = A[o + 12], y = A[o + 13], z = A[o + 14]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      e.sphere = m.count ? { boundingSphere: { center: { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2 }, radius: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2 + 25 } } : null;
      e.n = m.count;
    }
    return e;
  }
  function releaseTrees(gl, keep) {
    for (const [m, e] of occ.treeMeshes) if (!keep?.has(m)) { if (gl) { gl.deleteVertexArray(e.vao); gl.deleteBuffer(e.inst); if (e.grow) gl.deleteBuffer(e.grow); } occ.treeMeshes.delete(m); }
    const geos = new Set(keep ? [...keep].map(m => m.geometry) : []);
    for (const [g, e] of occ.treeGeos) if (!geos.has(g)) {
      if (gl) {
        gl.deleteBuffer(e.vbo); gl.deleteBuffer(e.ibo);
        if (e.uv) { gl.deleteBuffer(e.uv); gl.deleteBuffer(e.flex); gl.deleteBuffer(e.bud); }
      }
      occ.treeGeos.delete(g);
    }
  }
  // 只取浮洲這格目前正在顯示的高架道路。切離、卸載或關閉時歸還第二張畫布的緩衝。
  const road128 = [];
  function syncRoad128(gl, group) {
    const live = group ? group.children.filter(m => m.isMesh && m.visible && m.layers.isEnabled(0) &&
      m.userData.nMain && m.geometry.index && m.material.depthWrite && !m.material.transparent) : [];
    for (const m of road128) if (!live.includes(m)) {
      const e = occ.entries.get(m.geometry);
      if (e) { releaseEntry(gl, e); occ.entries.delete(m.geometry); }
    }
    road128.length = 0;
    for (const m of live) road128.push(m);
  }
  function releaseOcclusion() {
    road128.length = 0;
    const live = occ.gl && !occ.gl.isContextLost();
    if (live) {
      for (const entry of occ.entries.values()) releaseEntry(occ.gl, entry);
      occ.gl.deleteProgram(occ.prog);
      if (occ.treeProg) occ.gl.deleteProgram(occ.treeProg);
      if (occ.leafPass) { occ.gl.deleteTexture(occ.leafPass.texture); occ.gl.deleteProgram(occ.leafPass.prog); }
    }
    releaseTrees(live ? occ.gl : null, null);
    occ.entries.clear(); occ.casters = []; occ.key = '';
    occ.gl = null; occ.prog = null; occ.uM = null; occ.drawn = 0; occ.maskDrawn = 0;
    occ.treeProg = null; occ.treeUM = null; occ.treeCut = null; occ.treesDrawn = 0;
    occ.leafPass = null; occ.leafDraws = 0;
  }
  map.on('webglcontextlost', releaseOcclusion);
  map.once('remove', () => { releaseOcclusion(); api?.forest?.dispose(); });
  // 遮擋用的大樓網格準備好（換了 GL、換了圖磚就重抓）；不能畫（沒開、沒接手、不是 WebGL2）回 false
  function occReady(gl) {
    if (!occ.on || !api || !active || !revealed || typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) return false;
    if (occ.gl !== gl) {
      releaseOcclusion(); occ.gl = gl; occ.prog = occProgram(gl, false); occ.uM = gl.getUniformLocation(occ.prog, 'm');
      if (occ.trees) {
        occ.treeProg = occProgram(gl, true);
        occ.treeUM = gl.getUniformLocation(occ.treeProg, 'm');
        if (api.forest) occ.treeCut = gl.getUniformLocation(occ.treeProg, 'nearCut');
      }
    }
    const key = api.hsKey();
    if (key !== occ.key) {
      occ.key = key;
      const own = new Set([...api.tiles.values()].map(t => t.structMesh).filter(Boolean));
      occ.casters = api.hsCasters().filter(m => !own.has(m));
      const live = new Set(occ.casters.map(m => m.geometry));
      for (const [g, e] of occ.entries) if (!live.has(g)) { releaseEntry(gl, e); occ.entries.delete(g); }
    }
    return true;
  }
  // u（網格局部座標 → 裁切空間）的六個視錐平面（Gribb–Hartmann）在局部空間，跟網格包圍球比；整顆在任一平面外側就不必畫。
  // 局部空間做，非等比縮放也對；近平面只用 z >= -w（GL 慣例），裁切 z 若是 0..w 這樣只會少剔、不會多剔。
  function outsideFrustum(u, geo) {
    const bs = geo.boundingSphere || (geo.computeBoundingSphere(), geo.boundingSphere);
    if (!bs || !(bs.radius >= 0)) return false;
    const c = bs.center, r = bs.radius;
    for (let k = 0; k < 6; k++) {
      const i = k >> 1, sg = (k & 1) ? -1 : 1;
      const a = u[3] + sg * u[i], b = u[7] + sg * u[4 + i], cc = u[11] + sg * u[8 + i], d = u[15] + sg * u[12 + i];
      const len = Math.hypot(a, b, cc);
      if (len > 0 && a * c.x + b * c.y + cc * c.z + d < -r * len * 1.001 - 1e-6 * len) return true;
    }
    return false;
  }
  // 用 matrix（墨卡托 → 裁切空間）畫遮擋網格（大樓，或另給一份清單），GL 狀態由呼叫端設好。回傳畫了幾個網格。
  function drawCasters(gl, matrix, meshes = occ.casters) {
    const base = mul(matrix, sceneToMerc(api.origin).M), u = new Float32Array(16), spans = [];
    gl.useProgram(occ.prog); gl.disable(gl.CULL_FACE);
    let n = 0;
    for (const m of meshes) {
      if (!m.visible || m.parent?.visible === false) continue;
      // 直接寫進 Float32 的 u：每一格都是同一個雙精度算式只捨入一次，跟先存 Float64 再抄過去的值逐位元相同，不必每個網格新配陣列
      mul(base, m.matrixWorld.elements, u);
      if (outsideFrustum(u, m.geometry)) continue;
      // MapLibre 與地景各有自己的 WebGL context，入鏡才需要上傳遮擋用的第二份緩衝。
      const e = occEntry(gl, m.geometry); if (!e) continue;
      gl.uniformMatrix4fv(occ.uM, false, u); gl.bindVertexArray(e.vao);
      if (meshes === road128) {
        const { start, count } = m.geometry.drawRange;
        const size = Math.min(count, e.count - start);
        if (!(size > 0)) continue;
        gl.drawElements(gl.TRIANGLES, size, e.itype, start * m.geometry.index.array.BYTES_PER_ELEMENT);
      } else if (e.ibo) {
        const s = visibleSpans(geometryRuns(m.geometry), u, spans), size = m.geometry.index.array.BYTES_PER_ELEMENT;
        for (let i = 0; i < s.length; i += 2) gl.drawElements(gl.TRIANGLES, s[i + 1], e.itype, s[i] * size);
      } else gl.drawArrays(gl.TRIANGLES, 0, e.count);
      n++;
    }
    gl.bindVertexArray(null);
    return n;
  }
  // 只有車廂和近樹同時入鏡才在 MapLibre 這邊建立葉片圖集。重用地景的葉片透明度、
  // 擺動和實例矩陣，避免列車經過枝葉空隙時也被大片遮住。
  function drawCanopy(gl, base, forest) {
    if (!forest?.stats.trees) return 0;
    const u = new Float32Array(16);
    let n = 0, original;
    try {
      for (const m of forest.groups) {
        if (!m.visible || !m.count) continue;
        mul(base, m.matrixWorld.elements, u);
        const e = treeMeshEntry(gl, m);
        if (!e?.sphere || outsideFrustum(u, e.sphere)) continue;
        if (!n) {
          // 用目前的貼圖單元，不改動地圖的 activeTexture。
          const unit = gl.getParameter(gl.ACTIVE_TEXTURE) - gl.TEXTURE0;
          original = gl.getParameter(gl.TEXTURE_BINDING_2D);
          if (!occ.leafPass) {
            const prog = occProgram(gl, true, true), texture = gl.createTexture();
            const location = name => gl.getUniformLocation(prog, name);
            occ.leafPass = { prog, texture, matrix: location('m'), seconds: location('seconds'),
              atlas: location('atlas'), alphaCut: location('alphaCut') };
            gl.bindTexture(gl.TEXTURE_2D, texture);
            const flip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);
            try {
              gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, m.material.map.flipY);
              gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, m.material.map.image);
            } finally { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip); }
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
            gl.generateMipmap(gl.TEXTURE_2D);
          }
          const pass = occ.leafPass;
          gl.bindTexture(gl.TEXTURE_2D, pass.texture);
          gl.useProgram(pass.prog);
          gl.uniform1i(pass.atlas, unit);
          gl.uniform1f(pass.alphaCut, m.material.alphaTest);
          gl.uniform1f(pass.seconds, forest.time.value);
        }
        gl.uniformMatrix4fv(occ.leafPass.matrix, false, u);
        gl.bindVertexArray(e.vao);
        gl.drawElementsInstanced(gl.TRIANGLES, e.geo.count, e.geo.itype, 0, m.count);
        n++;
      }
    } finally {
      if (original !== undefined) gl.bindTexture(gl.TEXTURE_2D, original);
      gl.bindVertexArray(null);
    }
    return n;
  }
  // 近景各格的樹（engine 顯示中的那幾格、現在的棵數與樹形）。回傳畫了幾格。GL 狀態由呼叫端設好。
  function drawTrees(gl, matrix) {
    if (!occ.treeProg) return 0;
    const live = new Set(), forest = api.forest;
    for (const t of api.tiles.values()) { const m = t.near && t.near !== 'loading' ? t.near.treeMesh : null; if (m) live.add(m); }
    if (forest) for (const m of forest.groups) live.add(m);
    releaseTrees(gl, live);
    const base = mul(matrix, sceneToMerc(api.origin).M), u = new Float32Array(16);
    gl.useProgram(occ.treeProg);
    let n = 0;
    for (const m of live) {
      if (!m.visible || m.parent?.visible === false || !m.count || m.geometry.attributes.leafFlex) continue;
      mul(base, m.matrixWorld.elements, u);
      const e = treeMeshEntry(gl, m); if (!e || !e.sphere || outsideFrustum(u, e.sphere)) continue;
      if (occ.treeCut) {
        const w = m.matrixWorld.elements, c = forest.range.c.value;
        gl.uniform4f(occ.treeCut, c.x-w[12], c.y-w[13], c.z-w[14], forest.range.r.value);
      }
      gl.uniformMatrix4fv(occ.treeUM, false, u); gl.bindVertexArray(e.vao);
      gl.drawElementsInstanced(gl.TRIANGLES, e.geo.count, e.geo.itype, 0, m.count);
      n++;
    }
    gl.bindVertexArray(null);
    if (forest) occ.leafDraws = drawCanopy(gl, base, forest);
    return n;
  }
  // 地上車廂的螢幕外框（rail-3d 這一格剛投影過的）在模板標上 TRAIN_BIT：剪裁範圍內清模板只動這一位元，
  // 大樓那一趟淡過的像素（低位元已是 1）照樣記著、不會被樹再淡一次。回傳標了幾節。
  const TRAIN_BIT = 0x80, BOX_PAD = 2;
  // 保留低位的已淡化標記，0x40 只寫入指定股道且確實入鏡的車廂外框。
  const ROAD_BIT128 = 0x40;
  function markTrainBoxes(gl, local) {
    const cars = window.railIslandIntegration?.renderer?.projectedCars?.() || [], css = map.getCanvas().clientWidth;
    if (!cars.length || !css) return 0;
    const k = gl.drawingBufferWidth / css, H = gl.drawingBufferHeight;
    gl.enable(gl.SCISSOR_TEST); gl.stencilMask(TRAIN_BIT); gl.clearStencil(local ? TRAIN_BIT | ROAD_BIT128 : TRAIN_BIT);
    let n = 0;
    for (const c of cars) {
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (const p of c.corners) if (p.z >= -1 && p.z <= 1) { l = Math.min(l, p.x); r = Math.max(r, p.x); t = Math.min(t, p.y); b = Math.max(b, p.y); }
      if (!(r > l && b > t)) continue;
      const x0 = Math.max(0, Math.floor((l - BOX_PAD) * k)), x1 = Math.min(gl.drawingBufferWidth, Math.ceil((r + BOX_PAD) * k));
      const y0 = Math.max(0, Math.floor(H - (b + BOX_PAD) * k)), y1 = Math.min(H, Math.ceil(H - (t - BOX_PAD) * k));
      if (x1 <= x0 || y1 <= y0) continue;
      const target = local && c.fuzhou128;
      if (target) { gl.stencilMask(TRAIN_BIT | ROAD_BIT128); local.hit = true; }
      gl.scissor(x0, y0, x1 - x0, y1 - y0); gl.clear(gl.STENCIL_BUFFER_BIT); n++;
      if (target) gl.stencilMask(TRAIN_BIT);
    }
    gl.disable(gl.SCISSOR_TEST); gl.stencilMask(0xff);
    return n;
  }
  // 在目前綁著的畫布（MapLibre 的 GL、這一格的 mainMatrix）淡化被大樓擋住的像素。回傳畫了幾個網格。
  function drawOccluder(gl, matrix) {
    if (!matrix || !occReady(gl)) return 0;
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(false);
    // 同一像素前後好幾面牆只淡化一次：模板先清 0，畫過的設 1。畫完清掉、請 MapLibre 下一個要裁切的圖層重畫遮罩。
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilFunc(gl.EQUAL, 0, 0xff); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    // 一般查車保留 42% 透視。極簡和閒置放空讓地面車自然隱入建物或樹後，地下另畫的定位提示照舊。
    gl.colorMask(true, true, true, true); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
    gl.blendFunc(gl.ZERO, quiet() ? gl.ZERO : gl.ONE_MINUS_SRC_ALPHA);
    const n = drawCasters(gl, matrix);
    const tile = globalThis.RAIL_ISLAND_PORTAL_128 !== false && api.tiles.get('E230_N2161');
    const group = tile && tile.group?.visible !== false && tile.near?.group;
    const local = group?.visible ? { hit:false } : null;
    const boxes = (occ.treeProg || xmas.shown.length || local) && markTrainBoxes(gl, local);
    if (local?.hit || road128.length) syncRoad128(gl, local?.hit ? group : null);
    if (road128.length) {
      gl.stencilFunc(gl.EQUAL, TRAIN_BIT | ROAD_BIT128, 0xff);
      drawCasters(gl, matrix, road128);
    }
    if (boxes) gl.stencilFunc(gl.EQUAL, TRAIN_BIT, local?.hit ? 0xff ^ ROAD_BIT128 : 0xff);
    occ.xmasDrawn = boxes && xmas.shown.length ? (gl.blendFunc(gl.ZERO, gl.ZERO), drawCasters(gl, matrix, xmas.shown)) : 0;
    if (!quiet()) gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    occ.leafDraws = 0;
    occ.treesDrawn = boxes && occ.treeProg ? drawTrees(gl, matrix) : 0;
    gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT); gl.disable(gl.STENCIL_TEST);
    if (map.painter) map.painter.currentStencilSource = undefined;
    occ.drawn = n; return n;
  }
  // 地下透視那一趟（rail-3d/integration/map3d.js 的 live-underground-3d）借這份大樓網格，只寫深度、不上色。matrix 是那一趟往下延伸遠裁切面的投影。
  //   'depth'  ：照實際深度寫：之後畫的地下列車被大樓擋住的部分畫不出來（路面、空地上方照舊透出來）；
  //              同時把大樓蓋到的像素（不論在車前車後）在模板記成 1：被擋住的那一遍淡淡畫用模板＝1 測試，只落在大樓擋住的地方，不必再畫一遍大樓。
  //   'release'：清掉模板、請 MapLibre 下一個要裁切的圖層重畫遮罩；'depth' 回 true 之後一定要呼叫。
  // 沒接手新地景時 'depth' 回 false，那一趟照舊。
  function undergroundMask(gl, matrix, mode) {
    if (mode === 'release') {
      gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
      if (map.painter) map.painter.currentStencilSource = undefined;
      return true;
    }
    if (!matrix || !occReady(gl)) return false;
    gl.disable(gl.BLEND); gl.colorMask(false, false, false, false);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LESS);
    gl.enable(gl.STENCIL_TEST); gl.stencilMask(0xff); gl.clearStencil(0); gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff); gl.stencilOp(gl.KEEP, gl.REPLACE, gl.REPLACE);
    occ.maskDrawn = drawCasters(gl, matrix);
    gl.disable(gl.STENCIL_TEST); gl.colorMask(true, true, true, true);
    return true;
  }
  map.railIslandUndergroundMask = undergroundMask;
  const occLayer = { id: OCC_ID, type: 'custom', renderingMode: '3d', render(gl, args) { drawOccluder(gl, Float64Array.from(args.defaultProjectionData.mainMatrix)); } };

  // 遠處淡出只在新地景接手時開；切回舊地景放回原本的 sky 與 MapLibre 自己算的遠平面。style 整個換掉時 sky 會被清掉，enforce 每次都對一遍。
  // 接手期間天空也歸這裡管：天空與遠景的霧地景自己會畫，MapLibre 的 sky-color 會蓋在地景的天空與遠山上（畫在地平線以上），
  // 網站日夜光影（rail-3d/environment/sun.mjs）每 30 秒塗一次有色的霧，會把遠景整片塗成地平線色。別人這段期間的 setSky 先記著，切回舊地景再放回去。
  let fade = FADE[FADE_DEFAULT], fadeSaved = null, farElev = NaN;
  const setSkyRaw = map.setSky.bind(map), isFadeSky = s => !!s && s['sky-color'] === CLEAR && s['fog-color'] === CLEAR;
  // 別人在接手期間記下的「原本 sky」可能就是這裡的透明 sky（例如換底圖時），舊地景時收到它就當成沒有 sky
  map.setSky = (sky, opts) => { if (fadeSaved) { fadeSaved.sky = sky; return map; } return setSkyRaw(isFadeSky(sky) ? undefined : sky, opts); };
  // style 換到一半時 setSky 會丟錯：離開新地景就不放回（新 style 帶自己的 sky），接手中就等 styledata／render 再對一次
  function applyFade() {
    const want = active && revealed ? fade : null, ready = !!map.style?._loaded;
    applyFar();
    if (!want) { if (fadeSaved) { const prev = fadeSaved.sky; fadeSaved = null; if (ready) setSkyRaw(isFadeSky(prev) ? undefined : prev); } return; }
    if (!ready) return;
    if (!fadeSaved) fadeSaved = { sky: map.getSky() };
    if (map.getSky?.()?.['fog-ground-blend'] !== fogStart(want)) setSkyRaw(fadeSky(fogStart(want)));
  }
  // 每次鏡頭動：交給立體線的淡出距離（map.railIslandDistanceFade，rail-3d/integration/map3d.js 讀）與遠平面
  function applyFar() {
    const tr = map.transform, want = active && revealed ? fade : null, c = tr.cameraToCenterDistance;
    farElev = tr.elevation;
    if (!tr.autoCalculateNearFarZ) tr.clearNearFarZOverride();
    if (!want) { delete map.railIslandDistanceFade; return; }
    const s = Math.max(c / 2, c + tr.elevation * tr.pixelsPerMeter / Math.cos(tr.pitchInRadians)), ramp = (a, b) => Math.max(0, Math.min(1, (tr.pitch - a) / (b - a)));
    map.railIslandDistanceFade = { from: want.from * s, to: want.to * s, strength: ramp(60, 70) };
    const w = ramp(70, 73), auto = tr.farZ, far = Math.min(auto, auto + (want.to * s - auto) * w);
    if (w > 0 && far < auto) tr.overrideNearFarZ(tr.nearZ, far);
  }
  map.on('move', applyFar);
  map.on('resize', applyFar);
  // 地形把畫面中心的高程換掉時（MapLibre 在畫這一格時才更新），下一格照新的高程重算
  map.on('render', () => { if (active && revealed && map.transform.elevation !== farElev) { applyFar(); map.triggerRepaint(); } });

  // 底圖圖層藏起來／放回來（記住原本的 visibility，放回時照原樣）
  const hidden = new Map(); let sig = '';
  const signLayer = 'landscape-road-signs', plateImage = 'landscape-road-plate';
  function syncSigns() {
    if (!map.getLayer(signLayer)) return;
    // 俯角很低時遠處的牌子會浮在山脊上，只在能看清路面的近景顯示。
    const show = active && revealed && map.getZoom() >= 17 && map.getPitch() < 68;
    if (show && !map.hasImage(plateImage)) {
      const stamp = document.createElement('canvas'); stamp.width = stamp.height = 32;
      const ctx = stamp.getContext('2d');
      ctx.fillStyle = '#275349'; ctx.strokeStyle = '#d5e3d7'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(1, 1, 30, 30, 6); ctx.fill(); ctx.stroke();
      map.addImage(plateImage, ctx.getImageData(0, 0, 32, 32), {
        pixelRatio: 2, stretchX: [[8, 24]], stretchY: [[8, 24]], content: [5, 5, 27, 27],
      });
    }
    const wanted = show ? 'visible' : 'none';
    if (map.getLayoutProperty(signLayer, 'visibility') !== wanted) map.setLayoutProperty(signLayer, 'visibility', wanted);
  }
  let regionalContext = false, regionalLand = false, previousCell = '', ctx3d = false;
  function syncRegion() {
    if (!api?.index?.tiles) return;
    const c = map.getCenter(), key = c.lng + ',' + c.lat + ',' + (map.getZoom() >= 14);
    if (key === previousCell) return;
    previousCell = key;
    const [e,n] = toTM2(c.lng,c.lat), t = api.TILE_M;
    const block=api.index.farM;
    // 第一層遠景（5.12 km 一塊）只烘到海岸外一點；鏡頭中心移到離岸 1～5 km 的海上時，第二層遠景（20.48 km 一塊，含近海）仍在畫，
    // 不要整個畫面切回平面地圖（淺藍海、淺綠陸地）。兩層都沒有才算地景範圍外。
    const L2 = api.index.farLod?.levels?.['2'];
    regionalLand=map.getZoom()>=14 && !api.index.far?.['F'+Math.floor(e/block)+'_'+Math.floor(n/block)] &&
      !(L2?.blocks?.['F'+Math.floor(e/L2.blockM)+'_'+Math.floor(n/L2.blockM)]);
    regionalContext = map.getZoom() >= 14 && !api.index.tiles['E'+Math.floor(e/t)+'_N'+Math.floor(n/t)];
  }
  const FAR_WATER = (() => { const v = params.get('fw'); return v == null ? 1 : +v || 0; })();   // 網址 ?ls.fw=<0|1|2>（index.html 把 ls.* 原樣交進 params）
  // ls.fw=2：近景範圍外的路線（白色線）淡化成約四成，免得蓋住衛星影像；進近景圖磚範圍或離開地景就放回原值。
  // 晚上近景範圍外的平面路線（12-05 對照頁第 56 項 C：白天顏色的米白路網在黑底上像發光的地圖）：顏色交給日照模組
  // （rail-3d/environment/sun.mjs）跟著天色連續往暖黃混，這裡只設 map.railIslandPavedInk、不自己寫 line-color——自己寫會被
  // 日照黃昏那段的重寫蓋掉（12-05 dusk60 照 60 倍速實拍：17:03 變暖、17:04 起整晚退回灰白）。天黑程度 ≥ .5 再把線調到五成五、
  // 跑道球場與碼頭調到三成，4 秒淡入淡出。ls.nr=0 關；ls.nr=dim 不換色、晚上只淡到四成。只換顏色與透明度，每像素運算不變。
  const NIGHT_ROAD = params.get('nr') ?? 'warm';
  const NIGHT_INK_WARM = [202, 127, 33];   // 白色路線入夜（日照混 .72）後約 #d9a35f
  const NIGHT_FILLS = new Set(['place-fields-regional', 'road_area_pier']);
  const roadFaded = new Map(); let fadedKey = '';
  const easeRoad = (id, prop, ms) => map.setPaintProperty(id, prop + '-opacity-transition', { duration: ms, delay: 0 });
  function fadeContext(off) {
    const ctx = !off && active && revealed && regionalContext && !regionalLand;
    const ink = ctx && NIGHT_ROAD === 'warm' ? NIGHT_INK_WARM : null;
    if (map.railIslandPavedInk !== ink) map.railIslandPavedInk = ink;
    const nk = ctx && NIGHT_ROAD !== '0' && api.night >= .5 ? NIGHT_ROAD : '';
    const key = nk ? 'n' + nk : ctx && FAR_WATER >= 2 ? 'd' : '';
    const ms = key[0] === 'n' || fadedKey[0] === 'n' ? 4000 : 300;
    if (key !== fadedKey) {
      for (const [id, [prop, o]] of roadFaded) if (map.getLayer(id)) { easeRoad(id, prop, ms); map.setPaintProperty(id, prop + '-opacity', o); }
      roadFaded.clear(); fadedKey = key;
    }
    if (!key) return;
    const warm = key === 'nwarm', lineOp = warm ? .55 : .4, fillOp = warm ? .3 : .4;
    for (const id of map.getLayersOrder()) {
      const l = map.getLayer(id);
      if (!l || roadFaded.has(id)) continue;
      const road = l.type === 'line' && l.source === 'openmaptiles' && l.sourceLayer === 'transportation';
      const fill = key !== 'd' && l.type === 'fill' && NIGHT_FILLS.has(id);
      if (!road && !fill) continue;
      const prop = road ? 'line' : 'fill', o = map.getPaintProperty(id, prop + '-opacity'), k = road ? lineOp : fillOp;
      roadFaded.set(id, [prop, o]); easeRoad(id, prop, ms);
      map.setPaintProperty(id, prop + '-opacity', o == null ? k : typeof o === 'number' ? k * o : ['*', k, o]);
    }
  }
  const contextLayers = new Set(['building','park','water','waterway','transportation','aeroway']);
  const shouldHide = id => {
    const l = map.getLayer(id);
    if (!l || id === LAYER_ID || id === signLayer) return false;
    if(regionalLand && (l.source==='offline-land' || l.source==='taiwan-worldcover' || l.type==='background' ||
       l.source==='openmaptiles' && ['landcover','landuse'].includes(l.sourceLayer)))return false;
    if (!regionalLand && regional?.handles(id)) return true;   // 改由地景場景畫（regional-places.mjs）：廟、校舍、場館，開著 3D 建物時連 OSM 建物
    // 沒有近景圖磚的地方：OSM 的水面（平塗淺藍、硬邊）與公園面（平塗淺綠，海邊的公園多邊形會整片蓋住海）蓋在地景引擎自己的海與衛星影像上；
    // 兩種面都藏，讓引擎的水（深色、浪、衛星色）與影像露出來。?ls.fw=0 回到舊畫法；=2 另把路線淡化（見 fadeContext）。
    if (FAR_WATER >= 1 && regionalContext && !regionalLand && l.source === 'openmaptiles' && ['water', 'waterway', 'park'].includes(l.sourceLayer)) return true;
    if (regionalContext && l.source === 'openmaptiles' && l.type !== 'symbol' && contextLayers.has(l.sourceLayer)) return false;
    if (HIDE_CUSTOM.has(id) || l.type === 'background') return true;
    return l.type !== 'custom' && BASEMAP_SOURCES.has(l.source);
  };
  // MapLibre 的地形網格每一格外圍有一圈往下垂的裙邊（terrain.getMeshFrameDelta，約地球周長／2^zoom／5 公尺，補相鄰圖磚的接縫），
  // 貼的是那一格貼圖邊緣的顏色。底圖不透明時裙邊被鄰格的地面蓋住；新地景把底圖藏掉後地形貼圖整片透明，貼在地形上的線
  // （跟車路線、GL 路線）跨過圖磚邊界的那一點就被裙邊往下拉成一條直條，沿著邊界走的線會拉成一整片。接手期間裙邊高度設 0
  // （透明的底圖沒有接縫要補）；setTerrain 會換一個新的 terrain 物件，所以每格對一遍，切回舊地景放回去。
  const noSkirt = () => 0;
  function enforce() {
    if (!active || !revealed) return;
    syncSigns();
    const wasRegional = regionalContext,wasLand=regionalLand,wasCtx3d=ctx3d;
    syncRegion();
    ctx3d = !!regional?.handles('building-3d');
    // OSM 建物改由地景畫的狀態變了（開關 3D 建物、進出細節圖磚範圍）也要放回；building-3d 照使用者現在的 3D 建物開關放，藏著時他可能切過
    if ((!wasRegional && regionalContext)||(!wasLand && regionalLand)||wasCtx3d!==ctx3d) for (const [id,visibility] of hidden) {
      if (map.getLayer(id) && !shouldHide(id)) { hidden.delete(id); map.setLayoutProperty(id,'visibility',id==='building-3d'?(buildings3d()?'visible':'none'):visibility); }
    }
    for (const id of map.getLayersOrder()) {
      if (!shouldHide(id)) continue;
      const v = map.getLayoutProperty(id, 'visibility') ?? 'visible';
      if (v !== 'none') { hidden.set(id, v); map.setLayoutProperty(id, 'visibility', 'none'); }
    }
    const tr = map.terrain; if (tr && tr.getMeshFrameDelta !== noSkirt) { tr.getMeshFrameDelta = noSkirt; map.triggerRepaint(); }
    fadeContext();
    applyFade();
  }
  function restore() {
    syncSigns();
    for (const [id, v] of hidden) if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', v); hidden.clear();
    if (map.terrain?.getMeshFrameDelta === noSkirt) delete map.terrain.getMeshFrameDelta;
    fadeContext(true);
    applyFade();
  }
  function ensureLayer() {
    if (!active || map.isStyleLoaded?.() === undefined) return;
    try {
      if (!map.getLayer(LAYER_ID)) map.addLayer(layer, map.getLayersOrder()[0]);
      // 遮擋緊接在網站列車圖層後面（地下段那一趟之前）；列車圖層還沒建好時先放最上面，等 styledata 再排
      const order = map.getLayersOrder().filter(id => id !== OCC_ID), vi = order.indexOf(OCC_AFTER), next = vi >= 0 ? order[vi + 1] : undefined;
      const now = map.getLayersOrder(), at = now.indexOf(OCC_ID);
      if (at < 0 || now[at + 1] !== next || (vi >= 0 && now[at - 1] !== OCC_AFTER)) { if (at >= 0) map.moveLayer(OCC_ID, next); else map.addLayer(occLayer, next); }
    } catch (e) { /* style 換到一半：styledata 會再叫 */ }
  }
  map.on('styledata', () => { if (!active) return; const s = map.getLayersOrder().join(); if (s !== sig) { sig = s; ensureLayer(); enforce(); } });
  // 網站自己會在別的時機把圖層打開（例如傾斜時自動開「3D 建築」）：每畫完一格檢查一次，有被打開的就再藏回去
  map.on('render', () => { if (active && revealed) enforce(); });

  return {
    state, canvas,
    get active() { return active; },
    get weather() { return rain?.info; },
    get revealed() { return revealed; },
    get mainMatrix() { return mainMatrix; },
    get occluding() { return occ.on && active && revealed && !!map.getLayer(OCC_ID); },
    setOcclusion(on) { occ.on = !!on; if (!occ.on) releaseOcclusion(); map.triggerRepaint(); }, // 前後對照與閘門用
    get occluderMeshes() { return occ.drawn; },
    get occluderTreeTiles() { return occ.treesDrawn; },   // 最近一格畫了幾格的樹當遮擋（電腦）
    get occluderTreeBatches() { return occ.leafDraws; },
    get occluderXmasMeshes() { return occ.xmasDrawn; },   // 最近一格畫了幾座站前聖誕樹當遮擋
    setTreeOcclusion(on) { occ.trees = !!on && !coarse; releaseOcclusion(); map.triggerRepaint(); }, // 前後對照用
    get undergroundMaskMeshes() { return occ.maskDrawn; },   // 地下透視那一趟最近一次借了幾個大樓網格
    get probe() { return probe; },     // 保底開頁量測的狀態（沒開是 null）
    get probeRecord() { return probe ? JSON.parse(JSON.stringify({ state: probe.state, runs: probe.runs })) : null; },   // 同上的唯讀副本：每一趟的逐格數字（實機查隨機退回用）
    get lite() { return lite; },       // 跟車減負這一格有沒有套
    get tier() { return { tier: pace.tier, log: pace.log.slice() }; }, setTier: n => setTier(n, 'manual'),   // 裝置分級（驗收用）
    setLite(mode) { liteMode = ['on', 'off'].includes(mode) ? mode : 'auto'; map.triggerRepaint(); }, // 前後對照與閘門用
    get fade() { return fade; },
    setFade(level) { fade = level in FADE ? FADE[level] : FADE[FADE_DEFAULT]; applyFade(); map.triggerRepaint(); }, // 前後對照與閘門用：'conservative'／'aggressive'／'off'
    get engineDate() { return params.get('date'); },   // 這一格 MapLibre 給 custom layer 的投影矩陣（閘門比對鏡頭用）
    get failed() { return failed; },
    loaded,
    setActive(on) {
      on = !!on && !failed;
      if (on === active) { if (on) { ensureLayer(); enforce(); } return; }
      active = on; drawnMatrix = null;
      canvas.style.display = on ? 'block' : 'none';
      if (on) { if (!revealed) activeSince = performance.now(); ensureLayer(); enforce(); sig = map.getLayersOrder().join(); loaded.then(() => map.triggerRepaint(), () => {}); }
      else {
        movieFrameRequested = false;
        holdLateScene = primedLandscape = waitForInput = irisPresented = openingViewChanged = false; lateQuietAt = 0; invalidateOpeningFrame();
        openingProbeGate?.cancel();
        clearTimeout(probeWake); probeWake = 0;
        if (probe?.state === 'wait') probe.quietAt = 0;
        clearRevealTracking(); releaseOcclusion();
        setLite(false); setEyeCap(null); rain?.reset();
        if (map.getLayer(LAYER_ID)) map.removeLayer(LAYER_ID);
        if (map.getLayer(OCC_ID)) map.removeLayer(OCC_ID);
        restore(); syncGround(performance.now());
      }
      map.triggerRepaint();
    },
    prepareOpeningMovieFrame(movieTime) {
      // 舊片準時釋放、完整圖磚已靜止時，可以利用下一片開頭預畫。
      // 圖磚晚到或換片工作延遲時，保留原先一秒的靜候門檻。
      if (!movieCoversMap || !active || !api) return;
      swapped = true;
      if (retainedMovieFrame && retainedFrameMatches(api.renderer.domElement)) return;
      const now = performance.now();
      if (holdLateScene) observeLateGeometry(now);
      const quietAt = holdLateScene ? lateQuietAt : probe?.quietAt;
      const quietMs = needsOpeningFrame && movieTime <= 1.4 ? 250 : 1000;
      if ((!revealed && !holdLateScene) || api.pending() || map.isMoving() || !quietAt || now - quietAt < quietMs) {
        // 下一片已開始，利用真正的按鍵訊號決定交接，不在使用者可隨時進站時排一個冷繪。
        waitForInput = true;
        if (!revealed || needsOpeningFrame) {
          if (!holdLateScene) { holdLateScene = true; lateQuietAt = probe?.quietAt || 0; }
          observeLateGeometry(now);
          if (revealed) {
            revealed = false; clearRevealTracking();
            restore(); syncGround(performance.now());
          }
        }
        return;
      }
      waitForInput = false; invalidateOpeningFrame();
      movieFrameRequested = true;
      map.triggerRepaint();
    },
    prepareOpeningReveal() {
      const retained = active && revealed && api && mainMatrix && retainedFrameMatches(api.renderer.domElement) &&
        retainedMovieFrame.minute === Math.floor(hour() * 60) && (!date || retainedMovieFrame.date === date());
      if (!retained) invalidateOpeningFrame();
      movieCoversMap = false;
      if (webkitOpening && active && !revealed) waitForOpeningIris();
      if (!webkitOpening && active && !revealed && holdLateScene && api) movie.after(() => { if (active) map.triggerRepaint(); });
      if (active && revealed && api && mainMatrix) {
        if (!retained && !needsOpeningFrame) { map.triggerRepaint(); return; }
        if (probe?.state !== 'wait') { retainedMovieFrame = null; if (!retained) draw(); }
        else {
          // 先關住探測入口，避免 draw() 結尾把九幀同步讀回排進下一個光圈畫面。
          const gate = openingProbeGate = openingProbeFence(api.renderer.getContext(), repaint => {
            openingProbeGate = null;
            retainedMovieFrame = null;
            if (repaint) map.triggerRepaint();
          });
          try { if (!retained) draw(); gate.afterDraw(); }
          catch (error) { gate.cancel(); throw error; }
        }
      }
      map.triggerRepaint();
    },
    api: () => api,
  };
}
