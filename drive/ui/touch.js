// 手指的事：兩隻手一起操作（一手按著踏板，另一手轉視角、點按鈕），還有瀏覽器不送 pointerdown 的時候

/** 手機和平板在車窗上鋪一層玻璃，手指都先落在這一頁，再照樣轉給車窗。
 *  iPhone 把一起按著的手指全算給第一根落下的那一頁：先按踏板，車窗就收不到；先摸車窗，踏板就按不到 */
export function glass(frame) {
  if (!matchMedia('(pointer: coarse)').matches) return null;
  const el = document.createElement('div');
  el.className = 'ds-glass';
  el.dataset.scroll = '';                                // 滾輪交給車窗（controls.js 的 wheelTurn 不收）
  const pass = (e) => {
    const win = frame.contentWindow, world = win?.document?.getElementById('world');
    if (!world) return;
    if (e.type === 'pointerdown') {
      try { el.setPointerCapture(e.pointerId); } catch { /* 照觸控補的，本來就跟著手指 */ }
      world.setPointerCapture = () => {};                // 手指在這一頁，車窗那邊抓不到，會丟錯誤；放開時這一層會說
    }
    if (e.type === 'wheel') e.preventDefault();
    world.dispatchEvent(new win[e.type === 'wheel' ? 'WheelEvent' : 'PointerEvent'](e.type, e));
  };
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture', 'wheel']) el.addEventListener(type, pass, { passive: false });
  frame.after(el);
  return el;
}

/** 有手指按著的時候，瀏覽器不把別根手指的點一下算成 click，這裡補上。自己收 pointerdown 的（踏板、把手）會擋下傳遞，不歸這裡管 */
export function taps() {
  const down = new Set(), found = new Map();             // down 按著的手指；found 可能是點一下的：{ el, two 途中有別的手指 }
  let made = null;                                       // 剛補過 click 的：{ id 哪根手指, x, y, at 幾時, own 是不是 presses 補的 }
  const touch = (e) => e.pointerType !== 'mouse';
  addEventListener('pointerdown', (e) => {
    if (!touch(e)) return;
    down.add(e.pointerId);
    if (down.size > 1) for (const it of found.values()) it.two = true;
  }, true);
  addEventListener('pointerdown', (e) => {
    if (touch(e) && !e.defaultPrevented) found.set(e.pointerId, { el: e.target, two: down.size > 1, own: !e.isTrusted, x: e.clientX, y: e.clientY });
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { down.delete(e.pointerId); if (type === 'pointercancel') found.delete(e.pointerId); }, true);
  addEventListener('pointerup', (e) => {
    const it = found.get(e.pointerId), on = it?.el.closest('button, a, summary, label') ?? it?.el;
    found.delete(e.pointerId);
    if (it?.own && Math.hypot(e.clientX - it.x, e.clientY - it.y) > 12) return;   // 在捲選單。瀏覽器自己送的遇到捲動會改送 pointercancel
    if (!it?.two || on.matches(':disabled') || !on.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    made = { id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), own: it.own };
    it.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: e.clientX, clientY: e.clientY }));
  });
  // 切出去的時候手指都不在了，瀏覽器不一定會說
  document.addEventListener('visibilitychange', () => { if (document.hidden) { down.clear(); found.clear(); } });
  // 瀏覽器後來還是給了，就不算第二次。presses 補的手指編號跟瀏覽器的對不起來，改看是不是同一個地方（按完畫面可能已經換了，不能看是哪顆鈕）
  addEventListener('click', (e) => {
    if (!e.isTrusted || !made || !(e.pointerId === made.id || made.own && performance.now() - made.at < 700 && Math.hypot(e.clientX - made.x, e.clientY - made.y) < 20)) return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, true);
}

// 兩根手指按著的時候切出去（接電話、滑回桌面），Android 的瀏覽器會以為第二根一直沒放開，回來之後每次按都不送 pointerdown，
// 踏板和把手全沒反應，只有點一下還有用，要到重新載入或再用兩根手指點一下才會好

/** 只送了 touchstart、沒送 pointerdown 的那根手指，照著觸控補上。平常瀏覽器都先送 pointerdown，這裡不動作 */
export function presses() {
  let sent = [];                                         // 剛送來、還沒配到 touchstart 的 pointerdown 是幾時的
  addEventListener('pointerdown', (e) => { if (e.isTrusted) sent.push(e.timeStamp); }, true);
  addEventListener('touchstart', (e) => {
    sent = sent.filter((at) => e.timeStamp - at < 300);
    for (const touch of e.changedTouches) if (!sent.pop()) follow(touch);
  }, { capture: true, passive: true });
  function follow(first) {
    const { identifier, target } = first, gone = new AbortController(), id = 1e6 + identifier;   // 跟瀏覽器自己編的錯開
    const send = (type, { clientX, clientY, screenX, screenY }) => target.dispatchEvent(new PointerEvent(type, {
      bubbles: true, cancelable: true, composed: true, view: window, pointerId: id, pointerType: 'touch', isPrimary: true,
      button: type === 'pointermove' ? -1 : 0, buttons: /down|move/.test(type) ? 1 : 0, clientX, clientY, screenX, screenY }));
    for (const [type, as] of [['touchmove', 'pointermove'], ['touchend', 'pointerup'], ['touchcancel', 'pointercancel']]) target.addEventListener(type, (e) => {
      const now = [...e.changedTouches].find((x) => x.identifier === identifier);
      if (!now) return;
      if (as !== 'pointermove') gone.abort();
      send(as, now);
    }, { passive: true, signal: gone.signal });
    send('pointerdown', first);
  }
}

/** 瀏覽器偶爾漏說某根手指放開了，那顆鳴笛就一直響、那支把手再也抓不到。畫面上沒有別的手指時叫 lift(還按著的那幾根)，其他的都放掉。win：聽哪一頁 */
export function strays(lift, win = window) {
  const gone = new AbortController(), on = (type, f) => win.addEventListener(type, f, { capture: true, passive: true, signal: gone.signal });
  const born = new Map();                                // 手指 → 第幾個按下的
  let count = 0, before = 0;
  const clear = (n) => { for (const [id, k] of born) if (k <= n) born.delete(id); lift(new Set(born.keys())); };
  on('pointerdown', (e) => { if (e.pointerType !== 'mouse') born.set(e.pointerId, ++count); });
  on('touchstart', (e) => { if (e.touches.length <= e.changedTouches.length) clear(before); before = count; });   // 先收到 pointerdown 才收到 touchstart，剛按下的不算
  for (const type of ['touchend', 'touchcancel']) on(type, (e) => { if (e.touches.length) return; const n = before = count; setTimeout(clear, 60, n); });   // 正常放開的先照原本的走
  return () => gone.abort();
}

/** 連 touchstart 都不送的，只能重新載入：看到沒有按下的點一下就叫 heal()。
 *  載入完還是一次都沒收到按下，就是這台本來就這樣，不再叫 */
export function numb(heal) {
  const KEY = 'railisland.drive.numb', gone = new AbortController(), on = (type, f) => addEventListener(type, f, { capture: true, signal: gone.signal });
  const once = (way, ...rest) => { try { return sessionStorage[way](KEY, ...rest); } catch { return way === 'getItem'; } };   // 記不住就不叫，免得一直重新載入
  let last = performance.now();
  for (const type of ['pointerdown', 'pointerup']) on(type, () => { last = performance.now(); once('removeItem'); });
  for (const type of ['click', 'contextmenu']) on(type, (e) => {
    if (!e.isTrusted || e.pointerType !== 'touch' || performance.now() - last < 3000 || !navigator.onLine || once('getItem')) return;
    once('setItem', '1');
    gone.abort();
    heal();
  });
  return () => gone.abort();
}
