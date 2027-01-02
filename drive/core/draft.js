// 開到一半畫面不見了（手機記憶體不夠、切去別的 App 太久、不小心關掉）：一路把現在的樣子存在這台裝置上，下次打開從原地接著開。
// 一份 { result, meta 停好的站要記的成績, config 這趟的設定, run 現在的樣子, url 那時的網址, at 最後存的時間,
//   how 存的時候 'loading' 選好載入中、'on' 正在開、'hidden' 在背景、'left' 離開網頁、'reload' 程式或 App 重載, tries 接了幾次都沒有往前開, since 開始時是幾點 }。舊版只有前兩項。
const KEY = 'railisland.drive.draft', LOCK = 'railisland.drive', WAIT = 800;
const KEEP = 12 * 36e5, FRESH = 10 * 6e4, EVERY = 2;       // 留多久、多久以內不用問就接、每幾秒存一次

// 同時開兩個分頁，只有一個存，不然會互相蓋掉：先開的先存，另一個真的開起車來就換它存（手機上舊分頁常常留在背景）。
// 瀏覽器在分頁當掉、關掉時自己把鎖放開
let mine = false, free = null, now = null, age = 0, turn = 0, moved = false;
const claim = (steal) => new Promise((done) => {
  if (!navigator.locks) return done(mine = true);
  const at = ++turn;
  navigator.locks.request(LOCK, steal ? { steal } : { signal: AbortSignal.timeout(WAIT) }, () => { done(mine = true); return new Promise((off) => { free = off; }); })
    .catch(() => { if (at === turn) mine = false; done(mine); });   // 等不到，或被別的分頁拿走了
});
// 兩個視窗都看得到的，只有正在用的那個去拿，才不會搶來搶去
const using = () => {
  if (document.hidden) return false;
  try { return matchMedia('(pointer: coarse)').matches || globalThis.top.document.hasFocus(); } catch { return document.hasFocus(); }
};
const store = (it) => { if (mine) try { if (it) localStorage.setItem(KEY, JSON.stringify(it)); else localStorage.removeItem(KEY); } catch { /* 存不了就接不回來，照常開 */ } };

/** 上次留下來的，沒有就是 null。還開在別的分頁的不算。alone：App 裡只有這一頁，上一個還沒收乾淨的不用等它 */
export async function take(alone) {
  if (!await claim(alone)) return null;
  try { return now = JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
/** 開了一陣子的：不問一聲就丟掉很可惜 */
export const long = ({ run, since }) => !!run && run.trip.t - (since ?? -Infinity) > 60;
/** 有沒有留下還沒開完的一趟，不佔鎖 */
export const left = () => { try { return !!localStorage.getItem(KEY); } catch { return false; } };
/** 這一趟最後存的那一份 */
export const last = () => now;
/** 剛剛才不見的 */
export const fresh = ({ at }) => Date.now() - at < FRESH;
/** 能不能從原地接：'go' 直接接、'ask' 先問一聲、null 不行。named：網址指名要開哪一班 */
export function offer({ config, run, url, at, how, tries = 0 }, named) {
  if (!config || !run || !(Date.now() - at < KEEP)) return null;
  // 重新整理與按上一頁都會收到 pagehide。以外框的導覽類型區別，重開同一個網址仍要先問。
  const same = url === location.search;
  const refresh = how === 'left' && same && globalThis.top?.performance?.getEntriesByType?.('navigation')[0]?.type === 'reload';
  return (how !== 'left' || refresh) && fresh({ at }) && tries < 2 && (same || !named) ? 'go' : 'ask';
}

/** 要接了：先記一次，載入到一半又不見的話，下次就會先問 */
export function retry() { now.tries = (now.tries ?? 0) + 1; store(now); return { ...now.config, resume: { ...now.run, tries: now.tries } }; }
/** 開始開。resume 是接回來的那一份，沒有就是從頭開 */
export function begin(config, resume) {
  now = { ...(resume && { result: now?.result, meta: now?.meta }), config, url: location.search, run: resume ? now?.run ?? null : null, tries: resume?.tries ?? 0, from: resume?.trip.t, since: resume ? now?.since : undefined };
  age = 0; moved = false;
}
const put = (part) => { if (now) store(Object.assign(now, part, { at: Date.now() })); };
/** 停好一站：這一趟到現在的成績 */
export const note = (result, meta) => put({ result, meta });
/** 現在的樣子。look() 給得出來才存；接回來又開了一分鐘，就不算沒有往前 */
export function save(look, how = 'on') {
  if (!now) return;
  const here = look(), run = here ?? (moved ? null : now.run);   // 接回來、第一格還沒開始就又離開：上次存的還算數
  moved ||= !!here;
  now.since ??= run?.trip.t;
  put({ run, how, ...(run?.trip.t - now.from > 60 && { tries: 0 }) });
  age = 0;
}
/** 一直開：從頭開的話，從最近的這一站出發 */
export const move = (to) => { if (now) now.config = { ...now.config, ...to }; };
/** 每格一次 */
export function tick(dt, look) {
  if ((age += dt) < EVERY) return;
  age = 0;
  const trip = now;
  if (!mine && using()) claim(true).then(() => { if (trip === now) save(look); });
  else save(look);
}
/** 這一趟好好結束了 */
export function drop() { now = null; store(null); }

// 離開這一頁就把鎖放開，留在瀏覽器的上一頁裡也不佔著。這一頁排在後面的 pagehide 還要存一次，所以回來了才重新認
globalThis.addEventListener?.('pagehide', () => { free?.(); free = null; });
globalThis.addEventListener?.('pageshow', (e) => { if (e.persisted) { mine = false; claim(); } });
