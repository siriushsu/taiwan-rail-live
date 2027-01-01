// 開列車「下載整條線」的離線轉手。只有下載過路線的人才會裝上（drive/core/offline.js），全部刪掉後只轉手、不做事。
// 放在網站根目錄是因為要同時管 /drive/ 和它車窗的 /ride/tra/view/；管的範圍在註冊時寫死，其他頁面不經過這裡。
importScripts('/drive/core/line-store.js');
const TILES = 'https://tiles.railisland.tw', LIST = '/__lines/list', STATE = '/__lines/state', FILE = '/__lines/file/';
const PATIENCE = 2500, AGAIN = 10000;                        // 等網路幾毫秒；同一次開頁會連跳幾頁，隔這麼久才再問一次
let book = null, state = null, asked = 0;                    // book：檔案代號 → 內容雜湊

// 新版 Chrome 會趁這裡還沒起來先偷跑一次連網；沒網路時那次一定失敗，Android 的 App 就當成整頁打不開而關掉。登記成一律等這裡回答就不會偷跑
self.addEventListener('install', (e) => { self.skipWaiting(); e.addRoutes?.({ condition: { urlPattern: new URLPattern({}) }, source: 'fetch-event' }); });
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('message', (e) => { if (e.data === 'lines') { book = state = null; asked = 0; lineStore.forget(); } });

/** 清單裡的代號：圖磚是 T 加路徑，本站的檔案就是路徑。不歸這裡管的回 null */
function keyOf(url) {
  const u = new URL(url);
  if (u.origin === TILES) return `T${u.pathname}${u.search}`;
  if (u.origin !== location.origin) return null;
  if (u.pathname.startsWith('/__landscape_tiles/')) return `T${u.pathname.slice(18)}${u.search}`;
  return /^\/(api|__lines|drive\/data\/offline)\//.test(u.pathname) ? null : decodeURIComponent(u.pathname).replace(/\/index\.html$/, '/').replace(/\/[^/.]+$/, '$&.html');   // 正式站的 .html 會轉到沒有副檔名的網址
}
const kept = async (key) => (await lineStore.open()).match(key);
const look = () => book ??= read().catch((e) => { book = null; throw e; });
async function read() {
  const list = await lineStore.has() && await (await kept(LIST))?.json() || {};
  return { list, any: Object.keys(list).length > 0, files: Object.assign({}, ...Object.values(list).map((l) => l.files)) };
}
// 'pack' 整頁都用下載的：沒網路，或下載的就是現在這一版。'net' 照常走網路，斷了才用下載的。
// 開列車這一頁決定，車窗那一頁照抄，兩邊才會是同一版。
async function decide() {
  const { list } = await look();
  let now = null;
  try { now = await (await fetch('/drive/data/offline/index.json', { cache: 'no-store', signal: AbortSignal.timeout(PATIENCE) })).json(); } catch {}
  const how = !now || Object.entries(list).every(([id, l]) => now[id]?.v === l.v) ? 'pack' : 'net';
  await (await lineStore.open()).put(STATE, new Response(how));
  return how;
}
const copied = async () => (await kept(STATE))?.text() ?? decide();

async function answer(request, key, page) {
  const { any, files } = await look();
  if (!any) return fetch(request);
  if (page && key.startsWith('/drive/') && Date.now() - asked > AGAIN) { asked = Date.now(); state = decide(); }
  else if (page && !key.startsWith('/drive/')) state = copied();
  const sha = files[key] ?? files[twin(key)];
  if (!sha) return fetch(request);
  // 圖磚的網址帶版本，有就不必再抓
  if (key[0] !== 'T' && await (state ??= copied()) === 'net') try { return await fetch(request); } catch {}
  const hit = await kept(FILE + sha);
  return !hit ? fetch(request) : files[key] ? part(request, hit) : resized(hit);
}
// 沿線的圖有兩種大小，手機和平板帶 -L。平板下載後接上滑鼠，車窗會改要另一種，邊長不對它不收，拿手上的縮放成那一種
const twin = (key) => key.endsWith('-L.webp') ? key.replace('-L.webp', '.webp') : key.replace(/\.webp$/, '-L.webp'), SIDE = { 512: 896, 768: 1280, 896: 512, 1280: 768 };
async function resized(hit) {
  const pic = await createImageBitmap(await hit.blob()), side = SIDE[pic.width], paper = new OffscreenCanvas(side, side);
  paper.getContext('2d').drawImage(pic, 0, 0, side, side);
  pic.close();
  return new Response(await paper.convertToBlob({ type: 'image/jpeg', quality: 0.9 }));
}
// <audio> 會只要其中一段
async function part(request, hit) {
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (!range) return hit;
  const body = await hit.blob(), from = +range[1], to = Math.min(range[2] ? +range[2] : Infinity, body.size - 1);
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${body.size}` } });
  return new Response(body.slice(from, to + 1), { status: 206, headers: { 'content-type': hit.headers.get('content-type') ?? '', 'content-length': String(to - from + 1), 'content-range': `bytes ${from}-${to}/${body.size}`, 'accept-ranges': 'bytes' } });
}
self.addEventListener('fetch', (e) => {
  const key = e.request.method === 'GET' && e.request.cache !== 'reload' && keyOf(e.request.url);   // reload：正在下載，一定要拿網站上的
  if (key) e.respondWith(answer(e.request, key, e.request.mode === 'navigate').catch(() => fetch(e.request)));
});
