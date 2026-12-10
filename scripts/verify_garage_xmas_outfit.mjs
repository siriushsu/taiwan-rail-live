// 聖誕換裝（兌換品 outfit:xmas-{train,station}-{tra,metro,thsr,forest}）驗收：季節、開關、車庫兌換入口、帽子不穿過電車線。
// ——Playwright 真引擎（無視窗）＋ node 靜態伺服器 ＋ 打樁的 Firebase 與 /api（打樁寫法同 verify_bounty_redeem2_web.mjs）。
// 時鐘一律釘住（台北 2026-12-09 12:00；季節外那一條釘 2027-01-07）：只平移 Date，計時器與 rAF 照常跑。
//
//   OX1 （node）季節：台北 11/30 23:59:59 不穿、12/1 00:00 穿、1/6 23:59:59 穿、1/7 00:00 不穿；開關關掉不穿；錢包沒有清單（null）不穿
//   OX2 （node）聖誕燈光列車（xmas-emu3000）本身就是聖誕彩繪，不再戴一套；emu3000 照常歸台鐵；台糖收藏車跟著林鐵
//   OX3 （node）每款車掛上換裝後，裝飾最高 ≤ 4.50（車模座標；車庫電車線在 4.73，光暈不算）
//   OX4 已登入、季節內、還沒換：車庫有「聖誕換裝」區，列車 4 張、車站 4 張，名字照「台鐵、捷運、高鐵、林鐵」（不出現「糖鐵」），每張「用 100 點兌換」；沒有開關
//   OX5 點列車「台鐵」→ 視窗「兌換「台鐵・全部列車」」、主鈕「用 100 點兌換」→ POST /api/garage-collect（Bearer、item、requestId）
//       → 200「換到了！…」；關掉後焦點回到那張、那張「已擁有」；錢包 outfits 有它、items 沒有；開關出現而且是開著
//   OX6 再買台鐵車站；共用判斷：頁面裡 wornOutfits(railIslandOutfitItems()) 是台鐵列車與車站（地圖拿的就是這一份）
//   OX7 開關：按一下變關、本機記下 'off'、wornOutfits 回 null；重整頁面再開車庫還是關；再按回開
//   OX8 409 already（伺服器說已經有了）→「這套換裝之前就換過了，這次沒有扣除。」、錢包 outfits 補上
//   OX9 點數不夠：卡片「還差 N 點」、視窗主鈕停用
//   OX10 季節外（2027-01-07）：錢包有換裝也不出這一區，wornOutfits 回 null
//   OX11 沒登入：不出這一區
//   OX12 英文介面：這一區沒有中文字；林鐵那張叫 Forest Railway、不提 sugar
//   OX13 手機 375 × Chromium／WebKit：這一區沒有水平捲動、卡片不超出
//   OX14 印章簿自選清單不列換裝（伺服器 3.0.1 只收 train:）
// XMAS_SHOT_DIR 設了就存截圖：換裝區買前買後、展示台近看與田園小站日夜（沒買／買了，車款用兌換車 emu200）、英文、手機 375。
// 跑法：node scripts/verify_garage_xmas_outfit.mjs
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createReadStream, readFileSync, statSync, mkdirSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
console.log(`[G0] ROOT=${ROOT}`);
const R = [];
const ok = (n, p, msg = '') => { R.push({ n, p }); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const attempt = async (name, fn) => { try { await fn(); } catch (e) { ok(`${name}（流程丟例外）`, false, String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, timeout = 15000, step = 100) {
  const t0 = Date.now();
  for (;;) { try { const v = await fn(); if (v) return v; } catch (e) {} if (Date.now() - t0 > timeout) return false; await sleep(step); }
}
const SHOT_DIR = process.env.XMAS_SHOT_DIR || '';
if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });
const TPE = s => Date.parse(s + '+08:00');
const NOW = TPE('2026-12-09T12:00:00'), AFTER = TPE('2027-01-07T12:00:00');

// ── node 這半：直接 import 正式碼（three.js 也是 ESM），不經頁面。 ──
const realFetch = globalThis.fetch;
globalThis.fetch = async (u, o) => { u = new URL(String(u), pathToFileURL(ROOT + '/')); if (u.protocol !== 'file:') return realFetch(u, o); try { return new Response(readFileSync(fileURLToPath(u))); } catch { return new Response('x', { status: 404 }); } };
const CATALOG = (() => { const sb = { window: {} }; vm.runInNewContext(readFileSync(path.join(ROOT, 'train-garage-catalog.js'), 'utf8'), sb); return sb.window.RailGarageCatalog; })();
globalThis.RailGarageCatalog = CATALOG;
const store = new Map();
globalThis.localStorage = { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
const OUTFIT = await import(pathToFileURL(path.join(ROOT, 'rail-3d/xmas-outfit.js')).href);
const RULES = JSON.parse(readFileSync(path.join(ROOT, 'data/bounty_rules.json'), 'utf8'));
const ITEMS = Object.keys(RULES.chips.items).filter(k => k.startsWith('outfit:'));
const PRICE = RULES.chips.items['outfit:xmas-train-tra'];
const SYS = ['台鐵', '捷運', '高鐵', '林鐵'];

{
  const owned = [{ item: 'outfit:xmas-train-tra' }];
  const at = s => !!OUTFIT.wornOutfits(owned, TPE(s))?.train.has('tra');
  const cases = { '2026-11-30T23:59:59': false, '2026-12-01T00:00:00': true, '2026-12-25T12:00:00': true, '2027-01-06T23:59:59': true, '2027-01-07T00:00:00': false, '2027-07-01T12:00:00': false };
  const got = Object.fromEntries(Object.keys(cases).map(s => [s, at(s)]));
  store.set(OUTFIT.OUTFIT_SWITCH_KEY, 'off'); const off = OUTFIT.wornOutfits(owned, NOW); store.delete(OUTFIT.OUTFIT_SWITCH_KEY);
  const none = OUTFIT.wornOutfits(null, NOW);
  ok('OX1 季節 12/1～1/6（台北）才穿、開關關掉不穿、沒有清單不穿', Object.entries(cases).every(([s, v]) => got[s] === v) && off === null && none === null, JSON.stringify({ got, off, none }));
  const sys = { xmas: OUTFIT.modelOutfitSystem('xmas-emu3000', CATALOG['xmas-emu3000']?.system), emu3000: OUTFIT.modelOutfitSystem('emu3000', CATALOG.emu3000.system), tsc346: OUTFIT.modelOutfitSystem('tsc346', CATALOG.tsc346.system),
    mapXmas: OUTFIT.vehicleOutfitSystem({ modelId: 'xmas-emu3000' }), mapEmu: OUTFIT.vehicleOutfitSystem({ modelId: 'emu3000' }) };
  ok('OX2 聖誕燈光列車不再戴換裝（車庫與地圖）；emu3000 歸台鐵、台糖收藏車跟著林鐵', sys.xmas === null && sys.mapXmas === null && sys.emu3000 === 'tra' && sys.mapEmu === 'tra' && sys.tsc346 === 'forest', JSON.stringify(sys));
}
await attempt('OX3', async () => {
  const THREE = await import(pathToFileURL(path.join(ROOT, 'rail-3d/vendor/three.module.js')).href);
  const { loadGarageModel, createConsist, COACH_LEAD } = await import(pathToFileURL(path.join(ROOT, 'rail-3d/garage-model.js')).href);
  const over = [], v = new THREE.Vector3();
  for (const [id, m] of Object.entries(CATALOG)) {
    if (OUTFIT.modelOutfitSystem(id, m.system) === null) continue;
    const primary = await loadGarageModel(id), c = await createConsist(id, primary), o = OUTFIT.dressConsist(c, m.family, { leadFamily: COACH_LEAD[id]?.family });
    let top = -Infinity;
    for (const k of c.cars) {
      k.car.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(k.car.matrixWorld).invert();
      k.car.children.find(x => x.name === 'xmas-outfit')?.traverse(x => {
        if (!x.isMesh || x.material.userData.halo) return; const p = x.geometry.getAttribute('position'), mm = new THREE.Matrix4().multiplyMatrices(inv, x.matrixWorld);
        for (let i = 0; i < p.count; i++) top = Math.max(top, v.fromBufferAttribute(p, i).applyMatrix4(mm).z);
      });
    }
    if (!(top <= OUTFIT.WIRE_CLEAR + 1e-6)) over.push(`${id}:${top.toFixed(3)}`);
    o.dispose(); c.dispose?.(); primary.dispose?.();
  }
  ok(`OX3 每款車的換裝最高 ≤ ${OUTFIT.WIRE_CLEAR}（車庫電車線 4.73）`, over.length === 0, over.join(' ') || 'all under');
});

// ── 頁面這半 ──
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.geojson': 'application/geo+json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json', '.gz': 'application/gzip', '.bin': 'application/octet-stream' };
const MAIN = path.resolve(ROOT, '../../..');
const server = createServer((req, res) => {
  let f = null;
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); f = path.join(ROOT, p === '/' ? 'index.html' : p);
    // data/tdx 不在版控裡，worktree 沒有：唯讀借主樹那份（同 tmp 截圖腳本）。
    if (p.startsWith('/data/tdx/')) { try { statSync(f); } catch { f = path.join(MAIN, p); } }
    if (!(f.startsWith(ROOT + path.sep) || f.startsWith(path.join(MAIN, 'data/tdx') + path.sep)) || !statSync(f).isFile()) f = null;
  } catch (e) { f = null; }
  if (!f) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', MIME[path.extname(f).toLowerCase()] || 'application/octet-stream');
  createReadStream(f).on('error', () => res.destroy()).pipe(res);
});
const port = await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res(server.address().port)); });
const BASE = `http://127.0.0.1:${port}`;
const UID = 'uid-xmas-outfit-0001';
const SALE = Object.fromEntries(ITEMS.map(id => [id, { from: null, to: RULES.chips.sale?.[id]?.to || '2026-12-31', open: true, stampsOk: true }]));
const CHIPS = (over = {}) => ({ unit: 'point', balance: 1000, unlocked: [], nextCost: 150, items: [{ item: 'train:emu200' }], outfits: [], sale: SALE, ...over });

const STUB = (arg) => {
  // 只平移 Date（計時器、rAF、performance 照常）：季節判斷看的是台北日期。
  const D = Date, shift = arg.now - D.now();
  class FD extends D { constructor(...a) { super(...(a.length ? a : [D.now() + shift])); } static now() { return D.now() + shift; } }
  globalThis.Date = FD;
  try { localStorage.setItem('trainmap-howto-seen', '1'); localStorage.setItem('trainmap-appearance', 'light'); } catch (e) {}
  window.RAIL_FIREBASE_CONFIG = { apiKey: 'x', authDomain: 'x', projectId: 'x' };
  const user = { uid: arg.uid, email: 't@example.com', getIdToken: async () => 'fake-id-token' };
  window.RAIL_FIREBASE_TEST_MODULES = {
    initializeApp: () => ({}), getAuth: () => ({}), getFirestore: () => ({}), getIdToken: async () => 'fake-id-token',
    onAuthStateChanged: (auth, cb) => { setTimeout(() => cb(arg.noUser ? null : user), 50); }, signOut: async () => {},
  };
  try { if (!arg.noUser) localStorage.setItem('trainmap-account-uid', arg.uid); } catch (e) {}
  document.addEventListener('DOMContentLoaded', () => { try { ofmNoticeShown = true; } catch (e) {} });
};
const STYLE = { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#e9ede5' } }] };

let chromiumBr = null, webkitBr = null;
async function newSession(br, arg = {}, ctxOpts = {}) {
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-TW', ...ctxOpts });
  await ctx.addInitScript(STUB, { uid: UID, now: NOW, ...arg });
  const s = { ctx, chipsBody: CHIPS(arg.chips || {}), posts: [], collectMode: 'ok', errors: [] };
  const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await ctx.route('**/*', async route => {
    const rq = route.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1') { if (u.pathname.includes('style') || u.pathname.endsWith('/liberty') || u.pathname.endsWith('/dark')) return json(route, 200, STYLE); return route.abort(); }
    if (u.pathname === '/api/chips-me') return json(route, 200, s.chipsBody);
    if (u.pathname === '/api/garage-collect') {
      let body = null; try { body = JSON.parse(rq.postData()); } catch (e) {}
      s.posts.push({ path: u.pathname, body, auth: rq.headers()['authorization'] || null });
      const cost = RULES.chips.items[body.item];
      if (s.collectMode === 'already') { s.chipsBody = { ...s.chipsBody, outfits: [...s.chipsBody.outfits, { item: body.item }] }; return json(route, 409, { error: 'already' }); }
      if (s.chipsBody.balance < cost) return json(route, 409, { error: 'not_enough', cost, balance: s.chipsBody.balance });
      s.chipsBody = { ...s.chipsBody, balance: s.chipsBody.balance - cost, outfits: [...s.chipsBody.outfits, { item: body.item }] };
      return json(route, 200, { ok: true, item: body.item, cost, balance: s.chipsBody.balance, items: s.chipsBody.items, outfits: s.chipsBody.outfits });
    }
    if (u.pathname.startsWith('/api/')) return json(route, 200, {});
    return route.continue();
  });
  s.page = await ctx.newPage();
  s.page.on('pageerror', e => s.errors.push(String(e && e.message || e)));
  return s;
}
const boot = async (s, q = 'lang=zh-TW') => {
  await s.page.goto(`${BASE}/?${q}`);
  await s.page.waitForFunction(() => { try { return state.ready === true; } catch (e) { return false; } }, null, { timeout: 60000 });
};
const openGarage = async (s, logged = true) => {
  if (logged) await s.page.waitForFunction(() => { try { return !!state.account?.user?.uid && !!garageWallet.ledger(); } catch (e) { return false; } }, null, { timeout: 30000 });
  await s.page.evaluate(() => openTrainGarage());
  await s.page.waitForFunction(() => !!document.querySelector('#trainGarage .g-outfits'), null, { timeout: 30000 });
};
// 換裝區要等車庫的 3D 模組載完（季節判斷在模組裡）。
const outfits = (page, wait = true) => (wait ? until(() => page.evaluate(() => { const b = document.querySelector('#trainGarage .g-outfits'); return b && !b.hidden; }), 20000) : Promise.resolve()).then(() => page.evaluate(() => {
  const box = document.querySelector('#trainGarage .g-outfits');
  if (!box || box.hidden) return null;
  const sw = box.querySelector('.g-of-switch');
  return { title: box.querySelector('h2').textContent, note: box.querySelector('.g-of-note')?.textContent || '', switch: sw && !sw.hidden ? sw.getAttribute('aria-pressed') : null, switchText: sw && !sw.hidden ? sw.textContent : null,
    kinds: [...box.querySelectorAll('.g-of-list')].map(l => ({ kind: l.dataset.kind, cards: [...l.querySelectorAll('[data-outfit]')].map(b => ({ id: b.dataset.outfit, name: b.querySelector('b').textContent, status: b.querySelector('small').textContent, on: b.classList.contains('on') })) })) };
}));
const dialog = page => page.evaluate(() => { const d = document.querySelector('#trainGarage .g-redeem'); if (!d || d.hidden) return null; const go = d.querySelector('.g-redeem-go');
  return { title: d.querySelector('h2').textContent, desc: d.querySelector('.g-redeem-desc').textContent, msg: d.querySelector('.g-redeem-msg').hidden ? '' : d.querySelector('.g-redeem-msg').textContent, go: go.hidden ? null : go.textContent, enabled: !go.disabled }; });
const worn = page => page.evaluate(async () => { const m = await import('/rail-3d/xmas-outfit.js'); const w = m.wornOutfits(globalThis.railIslandOutfitItems?.()); return w && { train: [...w.train], station: [...w.station] }; });
const shotBox = async (page, name) => { if (!SHOT_DIR) return; await page.locator('#trainGarage .g-outfits').screenshot({ path: path.join(SHOT_DIR, name) }); };
// 展示台近看＋田園小站日夜；車停著（減少動態效果），換裝改了要等幾格畫好。
async function sceneShots(page, tag) {
  if (!SHOT_DIR) return;
  await page.selectOption('#trainGarage .g-model-select', 'emu200');
  await rendered(page, 'emu200');
  await page.waitForTimeout(1500);
  await page.locator('#trainGarage .g-view').screenshot({ path: path.join(SHOT_DIR, `model-emu200-${tag}.png`) });
  await page.click('#trainGarage [data-view="scene"]');
  await page.waitForFunction(() => document.querySelector('#trainGarage .g-sf-view')?.dataset.rendered && !document.querySelector('#trainGarage .g-sf-loading')?.offsetHeight, null, { timeout: 90000 });
  for (const period of ['day', 'night']) {
    await page.locator(`#trainGarage .g-sf [data-sf-period="${period}"]`).first().click();
    await page.waitForTimeout(2500);
    await page.locator('#trainGarage .g-sf-stage').screenshot({ path: path.join(SHOT_DIR, `paddy-${period}-${tag}.png`) });
  }
  await page.click('#trainGarage .g-sf-leave');
  await page.waitForFunction(() => document.querySelector('#trainGarage .g-sf')?.hidden, null, { timeout: 10000 });
}
const zh = /\p{Script=Han}/u;
// 展示台要在畫面裡才會畫（車庫用 IntersectionObserver 省電）：已登入時上面有場景、換裝、印章簿，先捲過去再等出圖。
async function rendered(page, id) {
  await page.locator('#trainGarage .g-view').scrollIntoViewIfNeeded();
  await page.waitForFunction(id => { const r = document.querySelector('#trainGarage .g-view')?.dataset.rendered; return id ? r === id : !!r; }, id, { timeout: 90000 });
}

try {
  chromiumBr = await chromium.launch({ channel: 'chrome', headless: true });

  await attempt('OX4–OX7', async () => {
    const s = await newSession(chromiumBr, {}, { reducedMotion: 'reduce' });
    await boot(s); await openGarage(s);
    const v0 = await outfits(s.page);
    const flat = v0 ? v0.kinds.flatMap(k => k.cards) : [];
    ok('OX4 季節內還沒換：列車 4 張、車站 4 張，名字照順序，每張「用 100 點兌換」，沒有開關',
      !!v0 && v0.title === '聖誕換裝' && v0.kinds.map(k => k.kind).join() === 'train,station' && v0.kinds.every(k => k.cards.map(c => c.name).join() === SYS.join())
      && flat.length === 8 && flat.every(c => c.status === `用 ${PRICE} 點兌換` && !c.on) && new Set(flat.map(c => c.id)).size === 8 && flat.every(c => ITEMS.includes(c.id)) && v0.switch === null,
      JSON.stringify(v0));
    await shotBox(s.page, 'outfits-before.png');
    await sceneShots(s.page, 'bare');

    await s.page.click('#trainGarage .g-of-list[data-kind="train"] [data-outfit="outfit:xmas-train-tra"]');
    const d0 = await until(() => dialog(s.page));
    const goText = d0 && d0.go;
    await s.page.click('#trainGarage .g-redeem-go');
    const d1 = await until(async () => { const d = await dialog(s.page); return d && d.msg.includes('換到了') ? d : null; });
    const post = s.posts.find(p => p.path === '/api/garage-collect');
    await s.page.click('#trainGarage .g-redeem-close');
    const focusBack = await s.page.evaluate(() => document.activeElement?.dataset?.outfit || document.activeElement?.className || null);
    const v1 = await outfits(s.page);
    const card = v1?.kinds[0].cards.find(c => c.id === 'outfit:xmas-train-tra');
    const led = await s.page.evaluate(() => { const c = garageWallet.ledger(); return { items: (c.items || []).map(x => x.item), outfits: (c.outfits || []).map(x => x.item) }; });
    ok('OX5 兌換：視窗標題與主鈕、POST garage-collect、成功訊息、卡片已擁有、錢包 outfits 有它 items 沒有、開關出現且開著、關視窗焦點回到那張卡',
      d0?.title === '兌換「台鐵・全部列車」' && goText === `用 ${PRICE} 點兌換` && !!post && post.auth === 'Bearer fake-id-token' && post.body?.item === 'outfit:xmas-train-tra' && typeof post.body?.requestId === 'string'
      && !!d1 && card?.status === '已擁有' && card?.on && led.outfits.includes('outfit:xmas-train-tra') && !led.items.includes('outfit:xmas-train-tra') && v1.switch === 'true' && focusBack === 'outfit:xmas-train-tra',
      JSON.stringify({ d0, goText, post, d1, card, led, sw: v1?.switch, focusBack }));

    // 車站也買一套（田園小站跟著車款的系統：台鐵）再拍
    await s.page.click('#trainGarage .g-of-list[data-kind="station"] [data-outfit="outfit:xmas-station-tra"]');
    await until(() => dialog(s.page)); await s.page.click('#trainGarage .g-redeem-go');
    await until(async () => { const d = await dialog(s.page); return d && d.msg.includes('換到了'); });
    await s.page.click('#trainGarage .g-redeem-close');
    const w1 = await worn(s.page);
    ok('OX6 共用判斷：wornOutfits(railIslandOutfitItems()) 換了台鐵列車與車站', !!w1 && w1.train.join() === 'tra' && w1.station.join() === 'tra', JSON.stringify(w1));
    await shotBox(s.page, 'outfits-after.png');
    await sceneShots(s.page, 'worn');

    await s.page.click('#trainGarage .g-of-switch');
    const off = await outfits(s.page), saved = await s.page.evaluate(k => localStorage.getItem(k), OUTFIT.OUTFIT_SWITCH_KEY), wOff = await worn(s.page);
    await boot(s); await openGarage(s);
    const off2 = await outfits(s.page);
    await s.page.click('#trainGarage .g-of-switch');
    const on2 = await outfits(s.page), wOn = await worn(s.page);
    ok('OX7 開關：關掉記在本機、不穿；重整後還是關；再按回開', off?.switch === 'false' && saved === 'off' && wOff === null && off2?.switch === 'false' && on2?.switch === 'true' && wOn?.train.join() === 'tra',
      JSON.stringify({ off: off?.switch, saved, wOff, off2: off2?.switch, on2: on2?.switch, wOn }));
    ok('OX4–OX7 頁面沒有丟例外', s.errors.length === 0, JSON.stringify(s.errors.slice(0, 3)));
    await s.ctx.close();
  });

  await attempt('OX8', async () => {
    const s = await newSession(chromiumBr);
    s.collectMode = 'already';
    await boot(s); await openGarage(s); await outfits(s.page);
    await s.page.click('#trainGarage [data-outfit="outfit:xmas-train-metro"]');
    await until(() => dialog(s.page)); await s.page.click('#trainGarage .g-redeem-go');
    const d = await until(async () => { const x = await dialog(s.page); return x && x.msg.includes('之前就換過') ? x : null; });
    const led = await s.page.evaluate(() => (garageWallet.ledger().outfits || []).map(x => x.item));
    ok('OX8 409 already：說之前就換過、沒有扣除，錢包 outfits 補上', d?.msg === '這套換裝之前就換過了，這次沒有扣除。' && led.includes('outfit:xmas-train-metro'), JSON.stringify({ d, led }));
    await s.ctx.close();
  });

  await attempt('OX9', async () => {
    const s = await newSession(chromiumBr, { chips: { balance: 40 } });
    await boot(s); await openGarage(s);
    const v = await outfits(s.page), c = v?.kinds[0].cards[0];
    await s.page.click('#trainGarage [data-outfit="outfit:xmas-train-tra"]');
    const d = await until(() => dialog(s.page));
    ok('OX9 點數不夠：卡片「還差 60 點」、視窗主鈕停用', c?.status === `還差 ${PRICE - 40} 點` && !!d && d.enabled === false, JSON.stringify({ c, d }));
    await s.ctx.close();
  });

  await attempt('OX10', async () => {
    const s = await newSession(chromiumBr, { now: AFTER, chips: { outfits: [{ item: 'outfit:xmas-train-tra' }], sale: Object.fromEntries(ITEMS.map(id => [id, { from: null, to: '2026-12-31', open: false, stampsOk: true }])) } });
    await boot(s); await openGarage(s);
    await rendered(s.page);
    const v = await outfits(s.page, false), w = await worn(s.page), today = await s.page.evaluate(() => new Date().toISOString());
    ok('OX10 季節外（1/7）：有換裝也不出這一區、不穿', v === null && w === null && today.startsWith('2027-01-07'), JSON.stringify({ v, w, today }));
    await s.ctx.close();
  });

  await attempt('OX11', async () => {
    const s = await newSession(chromiumBr, { noUser: true });
    await boot(s); await openGarage(s, false);
    await rendered(s.page);
    const v = await outfits(s.page, false);
    ok('OX11 沒登入：不出這一區', v === null, JSON.stringify(v));
    await s.ctx.close();
  });

  await attempt('OX12', async () => {
    const s = await newSession(chromiumBr, { chips: { outfits: [{ item: 'outfit:xmas-station-thsr' }] } }, { locale: 'en-US' });
    await boot(s, 'lang=en'); await openGarage(s);
    const v = await outfits(s.page);
    const text = await s.page.evaluate(() => document.querySelector('#trainGarage .g-outfits')?.innerText || '');
    ok('OX12 英文介面：這一區沒有中文字，林鐵那張叫 Forest Railway、不提 sugar', !!v && !zh.test(text) && text.includes('Forest Railway') && !/sugar/i.test(text), JSON.stringify(text.slice(0, 400)));
    if (SHOT_DIR) await s.page.locator('#trainGarage .g-outfits').screenshot({ path: path.join(SHOT_DIR, 'outfits-en.png') });
    await s.ctx.close();
  });

  webkitBr = await webkit.launch({ headless: true });
  for (const [name, br] of [['Chromium', chromiumBr], ['WebKit', webkitBr]]) {
    await attempt(`OX13 ${name}`, async () => {
      const s = await newSession(br, { chips: { outfits: [{ item: 'outfit:xmas-train-forest' }] } }, { viewport: { width: 375, height: 812 }, isMobile: name === 'Chromium', hasTouch: true });
      await boot(s); await openGarage(s);
      await outfits(s.page);
      const m = await s.page.evaluate(() => {
        const box = document.querySelector('#trainGarage .g-outfits'), r = box.getBoundingClientRect(), main = document.querySelector('#trainGarage .g-main');
        const out = [...box.querySelectorAll('[data-outfit], .g-of-switch')].filter(b => !b.hidden).map(b => b.getBoundingClientRect()).filter(b => b.left < r.left - 1 || b.right > r.right + 1).length;
        return { sw: main.scrollWidth, cw: main.clientWidth, out, w: r.width };
      });
      ok(`OX13 手機 375 ${name}：沒有水平捲動、卡片不超出`, m.sw <= m.cw && m.out === 0 && m.w > 0, JSON.stringify(m));
      if (SHOT_DIR) await s.page.locator('#trainGarage .g-outfits').screenshot({ path: path.join(SHOT_DIR, `outfits-375-${name}.png`) });
      await s.ctx.close();
    });
  }

  await attempt('OX14', async () => {
    const s = await newSession(chromiumBr);
    await boot(s); await openGarage(s); await outfits(s.page);
    // 印章簿自選清單（stampChoices）走 itemPrice：換裝有價格之後不能混進去。直接看頁面的錢包規則：itemIds 有換裝、自選清單沒有。
    const r = await s.page.evaluate(() => ({ ids: garageWallet.itemIds().filter(x => x.startsWith('outfit:')).length }));
    const src = readFileSync(path.join(ROOT, 'train-garage.js'), 'utf8');
    const m = /function stampChoices[\s\S]*?\n  \}/.exec(src)?.[0] || '';
    ok('OX14 印章簿自選清單只列 train:（規則檔有換裝價格也不混進去）', r.ids === ITEMS.length && /startsWith\('train:'\)|TRAIN_ITEM/.test(m), JSON.stringify({ ...r, stampChoices: m.slice(0, 300) }));
    await s.ctx.close();
  });
} finally {
  await chromiumBr?.close(); await webkitBr?.close(); server.close();
}
const pass = R.filter(r => r.p).length;
console.log(`\n${pass}/${R.length} passed`);
process.exitCode = pass === R.length && R.length > 0 ? 0 : 1;
