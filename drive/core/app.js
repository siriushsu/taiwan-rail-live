// 放在軌島 App 裡時跟 App 傳話。不在 App 裡時 inApp 是 false，其他都沒有作用。
// App 開頁時給：{ account: { uid, pass }, progress 上次存的紀錄, music: { playing, title, vol }, safe: [上, 右, 下, 左], turn 能不能轉螢幕, photo 開車時收不收圖片、save 能不能直接存進相簿，舊版 App 沒有, trains 機務段的自製列車、每列一張票（core/mine.js），garage 車庫已入庫的車款代號，舊版 App 沒有這兩樣 }（iPhone 放在最外層的 RAIL_DRIVE，Android 向 RailRideHost.drive() 要）
// App → 這裡：RailDrive(名稱, 內容)。back 按了返回；pause App 自己的頁面蓋上來了；account、music、safe 同上；reply 回答 call()
// 這裡 → App：post({ type, ... })。loaded 程式跑起來了；ready 第一個畫面好了；back 離開；pass 看通行證；login 登入；
//   music { op: 'toggle' | 'next' | 'open' | 'duck' | 'mute' | 'volume' }；keep { value } 紀錄；share { text, url }；photo { name, data } 成績圖，base64，多一個 save: true 是存進相簿、存完要回答；cloud { op: 'get' | 'put' } 帳號裡的紀錄
const ios = globalThis.webkit?.messageHandlers?.railRide, android = globalThis.RailRideHost;
const q = new URLSearchParams(globalThis.location?.search);

export const inApp = !!(ios || android), onIOS = !!ios;
/** 從哪裡進來、離開要回哪裡：map 地圖、ride 列車視角、more 選單 */
export const home = inApp ? q.get('home') || 'more' : null;
export const boot = inApp && (globalThis.top?.RAIL_DRIVE ?? globalThis.top?.sideways?.boot ?? parse(android?.drive?.())) || {};
function parse(raw) { try { return JSON.parse(raw); } catch { return null; } }

// App 重建頁面時仍給第一次開頁的網址。回選單以後，同一個入口不再指定班次。
// 自製列車從機務段開的網址每次都一樣，連票一起記；一開頁就要讀，之後在選單挑別的自製列車會換掉那張票。
const own = q.has('mine'), entry = (globalThis.location?.search ?? '') + (own ? ownTicket() : ''), USED = 'railisland.drive.used';
function ownTicket() { try { return sessionStorage.getItem('railisland.drive.mine') ?? ''; } catch { return ''; } }
/** unfinished：有沒有還沒開完的一趟。同一列車又從機務段開一次時票也一樣，沒有要接的就照網址開 */
export function usedEntry(unfinished) {
  if (inApp) try {
    if (entry && localStorage.getItem(USED) === entry && (!own || unfinished)) return true;
    localStorage.removeItem(USED);
  } catch {}
  return false;
}
export function consumeEntry() {
  if (inApp && entry) try { localStorage.setItem(USED, entry); } catch {}
}

export function post(message) {
  if (message.type === 'back') {
    if (boot.turn === true) {
      globalThis.top?.sideways?.leave?.();
      post({ type: 'turn', on: false });
    }
    try { localStorage.removeItem(USED); } catch {}
  }
  if (ios) ios.postMessage(message); else android?.post(JSON.stringify(message));
}
let told = false;
export function ready() { if (!told) { told = true; post({ type: 'ready' }); } }

const ears = {}, early = {};                              // early：模組還沒載完 App 就說了的，等有人聽再給
/** 回傳拿掉它的函式 */
export function hear(name, f) {
  const all = ears[name] ??= [];
  all.push(f);
  if (name in early) { f(early[name]); delete early[name]; }
  return () => { const i = all.indexOf(f); if (i >= 0) all.splice(i, 1); };
}

// 返回鍵：最後打開的先收。都沒有人接就是離開
const backs = [];
/** f 在按返回時叫。回傳拿掉它的函式 */
export function onBack(f) {
  backs.push(f);
  return () => { const i = backs.indexOf(f); if (i >= 0) backs.splice(i, 1); };
}
hear('back', () => { const f = backs.at(-1); if (f) f(); else post({ type: 'back' }); });

const waits = new Map();
let last = 0;
/** 問 App 一件事，等它回答。回答裡有 error 就當作失敗 */
export const call = (type, body) => new Promise((done, fail) => {
  const id = ++last, timer = setTimeout(() => { waits.delete(id); fail(new Error('app timeout')); }, 20000);
  waits.set(id, (answer) => { clearTimeout(timer); waits.delete(id); if (answer.error) fail(new Error(answer.error)); else done(answer); });
  post({ type, call: id, ...body });
});
hear('reply', (answer) => waits.get(answer.call)?.(answer));

/** 紀錄多放一份在 App：網頁自己的儲存空間會被系統清掉 */
export const storage = (key) => {
  const own = globalThis.localStorage;
  try { if (boot.progress && !own.getItem(key)) own.setItem(key, boot.progress); } catch { /* 存不了就用這次的 */ }
  return {
    getItem: (k) => own.getItem(k),
    setItem(k, value) { own.setItem(k, value); if (k === key) post({ type: 'keep', value }); },
    removeItem: (k) => own.removeItem(k),
  };
};

if (inApp) {
  const shell = top === self ? globalThis : top;           // 橫著開時這一頁在框裡，App 只叫得到最外層
  shell.RailDrive = (name, value) => { if (ears[name]) for (const f of [...ears[name]]) f(value); else if (name !== 'pause') early[name] = value; };
  hear('safe', (edges) => shell.edges?.(edges));
  if (boot.safe) shell.edges?.(boot.safe);
  post({ type: 'loaded', page: 'drive' });
  if (boot.turn === true) shell.sideways?.connect(on => post({ type: 'turn', on }));
}
