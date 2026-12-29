// 兩隻手一起操作：一手按著踏板，另一手轉視角、點按鈕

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
      el.setPointerCapture(e.pointerId);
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
  let made = null;                                       // 剛補過 click 的那根手指
  const touch = (e) => e.pointerType !== 'mouse';
  addEventListener('pointerdown', (e) => {
    if (!touch(e)) return;
    down.add(e.pointerId);
    if (down.size > 1) for (const it of found.values()) it.two = true;
  }, true);
  addEventListener('pointerdown', (e) => {
    if (touch(e) && !e.defaultPrevented) found.set(e.pointerId, { el: e.target, two: down.size > 1 });
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => { down.delete(e.pointerId); if (type === 'pointercancel') found.delete(e.pointerId); }, true);
  addEventListener('pointerup', (e) => {
    const it = found.get(e.pointerId), on = it?.el.closest('button, a, summary, label') ?? it?.el;
    found.delete(e.pointerId);
    if (!it?.two || on.matches(':disabled') || !on.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
    made = e.pointerId;
    it.el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: e.clientX, clientY: e.clientY }));
  });
  // 瀏覽器後來還是給了，就不算第二次
  addEventListener('click', (e) => { if (e.isTrusted && made !== null && e.pointerId === made) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
