// 下載整條線：檔案存在瀏覽器裡，由 /drive-offline-sw.js 轉手，沒網路也能從頭開到尾。
// 哪條線要哪些檔由 scripts/build_line_offline.mjs 產生：data/offline/index.json 是版本與大小，data/offline/<線>.json 是檔案清單。
// 檔案照內容雜湊存，兩條線共用的、改版沒動到的都只抓一次。清單最後才換上去，中途斷掉不影響原本能開的那一版。
import './line-store.js';
const { has: hasLines, open, clear: clearLines } = globalThis.lineStore;
const TILES = 'https://tiles.railisland.tw', LIST = '/__lines/list', FILE = '/__lines/file/', PART = '/__lines/part/', SW = '/drive-offline-sw.js';
const AT_ONCE = 8, PATIENCE = 2500, DATA = new URL('../data/offline/', import.meta.url);

/** iPhone 的 App 要列好網域（WKAppBoundDomains）內嵌網頁才有 service worker，舊版沒有就不出現下載鈕 */
export const able = !!(globalThis.isSecureContext && globalThis.navigator?.serviceWorker && globalThis.caches && globalThis.crypto?.subtle);
// 車窗的圖有兩種，判斷要跟車包一樣（車包裡的 $p137）
const small = () => !matchMedia('(pointer:fine)').matches, scopes = (id) => ['/drive/', `/ride/tra/view/?line=${id}-`];
const get = async (name) => { const r = await fetch(new URL(name, DATA), { cache: 'no-store', signal: AbortSignal.timeout(name === 'index.json' ? PATIENCE : 30000) }); if (!r.ok) throw new Error(`${name} ${r.status}`); return r.json(); };
const mine = async () => (able && await hasLines() ? await (await (await open()).match(LIST))?.json() : null) ?? {};
const lineId = (dirId) => dirId.replace(/-[ab]$/, '');

let index = null, have = {}, half = new Set(), cut = false;  // half：抓到一半的線；cut：有下載過、但現在連不上
const jobs = new Map(), ears = new Set();                    // jobs：線 → { share 0～1, stop, error }
const tell = () => { for (const f of [...ears]) if (f() === false) ears.delete(f); };
/** f 在下載進度或狀態有變時叫，回 false 就不再叫 */
export const watch = (f) => { ears.add(f); };

/** 開選單前問一次。沒下載過的人不必等 */
export async function look() {
  if (!able) return;
  have = await mine().catch(() => ({}));
  half = new Set(await hasLines() ? (await parts(await open())).map((r) => new URL(r.url).pathname.slice(PART.length)) : []);
  const ask = get('index.json').then((x) => { index = x; cut = false; tell(); }, () => { index = null; cut = Object.keys(have).length > 0; });
  if (Object.keys(have).length) await ask;
}
export const offline = () => cut;
/** 現在出不去：這時候不能離開這一頁，別的頁沒有下載 */
export const adrift = () => cut || !navigator.onLine;
/** 沒網路時能開的車；沒下載過這條線回 null */
export const carsOf = (dirId) => have[lineId(dirId)]?.cars ?? null;
/** null 不能下載；how：get 還沒下載、busy、done、old 有新版 */
export function stateOf(dirId) {
  const id = lineId(dirId), got = have[id], job = jobs.get(id), now = index?.[id];
  if (!able || !got && !now) return null;
  return { how: job && !job.error ? 'busy' : !got ? 'get' : now && now.v !== got.v ? 'old' : 'done', share: job?.share ?? 0, error: job?.error, half: half.has(id), bytes: now?.[small() ? 'small' : 'full'] ?? 0, cars: (got ?? now).cars };
}

const hex = async (buffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].slice(0, 8).map((n) => n.toString(16).padStart(2, '0')).join('');
async function fetchOne(box, [key, sha], signal) {
  if (await box.match(FILE + sha)) return;
  const url = key[0] === 'T' ? TILES + key.slice(1) : key;
  for (let wait = 500; ; wait *= 3) {
    try {
      const res = await fetch(url, { cache: 'reload', signal });
      if (!res.ok) throw new Error(`${key} ${res.status}`);
      // 頁面送出時會被加上流量統計那一行，雜湊對不上；其他檔都要對，才不會把別版的檔存進來
      if (!key.endsWith('/') && !key.endsWith('.html') && await hex(await res.clone().arrayBuffer()) !== sha) throw new Error(`${key} 跟清單不是同一版`);
      // 正式站把 wide.html 轉到 wide：轉過的回應不能拿來開頁，重包一次
      return await box.put(FILE + sha, res.redirected ? new Response(res.body, { headers: res.headers }) : res);
    } catch (e) {
      if (signal.aborted || wait > 5000 || e.name === 'QuotaExceededError') throw e;
      await new Promise((done) => setTimeout(done, wait));
    }
  }
}
// 抓到一半的線各記一份要哪些檔，才認得出來、也才刪得掉
const parts = async (box) => (await box.keys()).filter((r) => new URL(r.url).pathname.startsWith(PART));
async function sweep(box, list) {
  const going = await Promise.all((await parts(box)).map(async (r) => (await box.match(r)).json()));
  const keep = new Set([...Object.values(list).flatMap((l) => Object.values(l.files)), ...going.flat()].map((sha) => FILE + sha));
  for (const r of await box.keys()) { const path = new URL(r.url).pathname; if (path.startsWith(FILE) && !keep.has(path)) await box.delete(r); }
}
async function swap(box, list) {
  const json = JSON.stringify(list);
  await box.put(LIST, new Response(json, { headers: { 'content-type': 'application/json' } }));
  if (await (await box.match(LIST))?.text() !== json) throw new Error('無法讀回下載清單');
  have = list;
  await notify();
}
const notify = async () => { for (const r of await navigator.serviceWorker.getRegistrations()) r.active?.postMessage('lines'); };

export async function download(dirId) {
  const id = lineId(dirId), stop = new AbortController(), job = { share: 0, stop, error: null };
  if (jobs.has(id) && !jobs.get(id).error) return;
  jobs.set(id, job);
  tell();
  try {
    index = await get('index.json');
    const { v, cars, files } = await get(`${id}.json`), skip = small() ? 'd' : 'p', want = files.filter(([, , , only]) => only !== skip);
    if (v !== index[id].v) throw new Error('網站正在換版');
    const box = await open(), total = want.reduce((sum, f) => sum + f[2], 0), { quota = Infinity, usage = 0 } = await navigator.storage?.estimate?.() ?? {};
    if (quota - usage < total * 2) throw Object.assign(new Error('空間不夠'), { name: 'QuotaExceededError' });
    navigator.storage?.persist?.();                          // 盡量別讓瀏覽器自己清掉，不給也照樣能用
    await box.put(PART + id, new Response(JSON.stringify(want.map(([, sha]) => sha))));
    half.add(id);
    let done = 0;
    const left = [...want];
    await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let f; (f = left.shift());) { await fetchOne(box, f, stop.signal); job.share = (done += f[2]) / total; tell(); } })).catch((e) => { stop.abort(); throw e; });
    if ((await get('index.json'))[id]?.v !== v) throw new Error('下載時網站換版了');
    const saved = new Set((await box.keys()).map(r => new URL(r.url).pathname));
    if (want.some(([, sha]) => !saved.has(FILE + sha))) throw new Error('下載檔案未存齊');
    for (const scope of scopes(id)) await navigator.serviceWorker.register(SW, { scope, updateViaCache: 'none' });
    const list = { ...await mine(), [id]: { v, cars, files: Object.fromEntries(want.map(([key, sha]) => [key, sha])) } };
    await swap(box, list);
    await box.delete(PART + id);
    half.delete(id);
    await sweep(box, list);
    jobs.delete(id);
  } catch (e) {
    console.warn('下載整條線', e);
    if (job.halted) jobs.delete(id); else job.error = e.name === 'QuotaExceededError' ? 'full' : 'fail';
  }
  tell();
}
export function halt(dirId) { const job = jobs.get(lineId(dirId)); if (job) { job.halted = true; job.stop.abort(); } }
/** 整條刪掉，抓到一半的也是 */
export async function remove(dirId) {
  const id = lineId(dirId), { [id]: gone, ...list } = await mine();
  await (await open()).delete(PART + id);
  half.delete(id);
  jobs.delete(id);
  const over = !Object.keys(list).length && !half.size;
  // 管 /drive/ 的 worker 留著：這一頁還開著就取消登記，WebKit 會等這一頁關掉才清，連之後重新下載時登記的那一份也清掉。沒有下載的線時它只轉手，不做事
  for (const r of await navigator.serviceWorker.getRegistrations()) if (r.scope === new URL(scopes(id)[1], location.origin).href) await r.unregister();
  if (over) { await clearLines(); have = {}; await notify(); } else { const box = await open(); await swap(box, list); await sweep(box, list); }
  tell();
}
