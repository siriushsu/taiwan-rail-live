// 開列車的手指：瀏覽器沒送 pointerdown 的時候（兩根手指按著切出去再回來），踏板照樣踩得到、放得掉；
// 平常不多補一次；點一下只算一次；連觸控都沒有的只重新載入一次。假的事件跑真的 ui/touch.js。
// 用法：node scripts/check_drive_touch.mjs   有一項不對離開碼就是 1。
const errors = [], must = (ok, text) => { if (!ok) errors.push(text); };
const memory = new Map(), page = new EventTarget();
let now = 10000, over = null;
class Base extends Event { constructor(type, init = {}) { super(type, init); for (const [k, v] of Object.entries(init)) if (!(k in Event.prototype)) Object.defineProperty(this, k, { value: v }); } }
const install = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
install('window', globalThis); install('PointerEvent', Base); install('MouseEvent', Base);
install('addEventListener', page.addEventListener.bind(page));
install('performance', { now: () => now });
install('navigator', { onLine: true });
install('sessionStorage', { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) });
const life = [];
install('document', { elementFromPoint: () => over, hidden: false, addEventListener: (type, f) => life.push(f) });

// 送到 target：先經過整頁（capture），再到它自己，再回到整頁（bubble）。整頁兩種都掛在同一個，所以照 capture 分兩次送
const caught = [], bubbled = [];
page.addEventListener = null;
install('addEventListener', (type, f, opt) => { const it = { type, f }; (opt === true || opt?.capture ? caught : bubbled).push(it); opt?.signal?.addEventListener('abort', () => { it.f = () => {}; }); });
function deliver(target, event, trusted) {
  let halted = false;
  const seen = new Proxy(event, { get: (e, k) => k === 'isTrusted' ? trusted : k === 'target' ? target : k === 'timeStamp' ? now : k === 'stopImmediatePropagation' ? () => { halted = true; } : typeof e[k] === 'function' ? e[k].bind(e) : e[k] });
  for (const it of caught) if (!halted && it.type === event.type) it.f(seen);
  if (halted) return;
  target.heard.push(event.type);
  for (const it of [...target.on]) if (it.type === event.type && !it.opt?.signal?.aborted) it.f(seen);
  if (!target.stops) for (const it of bubbled) if (!halted && it.type === event.type) it.f(seen);
}
const node = (stops) => ({ heard: [], on: [], stops, addEventListener(type, f, opt) { this.on.push({ type, f, opt }); }, dispatchEvent(e) { deliver(this, e, false); }, closest() { return this; }, matches: () => false, contains(x) { return x === this; } });
const touch = (type, target, x, y, id = 0) => deliver(target, new Base(type, { changedTouches: [{ identifier: id, target, clientX: x, clientY: y, screenX: x, screenY: y }] }), true);
const pointer = (type, target, id, more) => deliver(target, new Base(type, { pointerId: id, pointerType: 'touch', clientX: 5, clientY: 5, cancelable: true, ...more }), true);
const count = (target, type) => target.heard.filter((t) => t === type).length;

const { presses, taps, numb, strays } = await import('../drive/ui/touch.js');
presses(); taps();

// 平常：瀏覽器先送 pointerdown 再送 touchstart
{ const pedal = node(true);
  pointer('pointerdown', pedal, 7); touch('touchstart', pedal, 5, 5); pointer('pointerup', pedal, 7); touch('touchend', pedal, 5, 5);
  must(count(pedal, 'pointerdown') === 1 && count(pedal, 'pointerup') === 1, '平常不該多補一次按下'); }
// 沒送 pointerdown：按下、滑動、放開都照觸控補，而且只補一次
{ const pedal = node(true); now += 5000;
  touch('touchstart', pedal, 5, 5); touch('touchmove', pedal, 5, 90); touch('touchmove', pedal, 9, 9, 1); touch('touchend', pedal, 5, 90); touch('touchend', pedal, 5, 90);
  must(['pointerdown', 'pointermove', 'pointerup'].every((t) => count(pedal, t) === 1), `沒送按下時要補：${pedal.heard}`); }
{ const pedal = node(true); touch('touchstart', pedal, 5, 5); touch('touchcancel', pedal, 5, 5); must(count(pedal, 'pointercancel') === 1, '系統收走手指也要放開'); }
// 一手按著、另一手點一下：只算一次；瀏覽器自己又給 click 也不算第二次。捲動不算點
{ const pedal = node(true), button = node(), other = node(); over = button;
  touch('touchstart', pedal, 5, 5); touch('touchstart', button, 50, 50, 1); touch('touchend', button, 50, 50, 1);
  must(count(button, 'click') === 1, '按著踏板點按鈕要有反應');
  now += 100; pointer('click', node(), 3, { clientX: 50, clientY: 50 }); pointer('click', button, 3, { clientX: 50, clientY: 50 }); must(count(button, 'click') === 1, '同一下不能算兩次');
  now += 100; pointer('click', other, 4, { clientX: 200, clientY: 50 }); must(count(other, 'click') === 1, '別的地方那顆鈕不受影響');
  touch('touchstart', button, 50, 50, 1); touch('touchmove', button, 50, 10, 1); touch('touchend', button, 50, 10, 1);
  must(count(button, 'click') === 1, '捲動不能算點一下'); touch('touchend', pedal, 5, 5); }
// 切出去時還按著的手指，回來就不算了：單獨點一下交給瀏覽器，不另外補
{ const pedal = node(), button = node(); over = button; now += 5000;
  pointer('pointerdown', pedal, 31); touch('touchstart', pedal, 5, 5); document.hidden = true; life.forEach((f) => f()); document.hidden = false;
  now += 5000; touch('touchstart', button, 50, 50); touch('touchend', button, 50, 50); must(count(button, 'click') === 0, '回來之後單獨點一下不該另外補'); }
// 連觸控都沒有：看到點一下就重新載入，一次為限；收到過按下才會再叫
{ let healed = 0; const button = node(), start = () => numb(() => { healed++; });
  start(); now += 1000; pointer('click', button, 1); must(healed === 0, '剛開始那幾秒不算');
  now += 5000; pointer('click', button, 1, { pointerType: '' }); must(healed === 0, '鍵盤、報讀軟體按的不算');
  navigator.onLine = false; pointer('click', button, 1); must(healed === 0, '斷線時不重新載入'); navigator.onLine = true;
  pointer('click', button, 1); must(healed === 1, '只剩點一下時要重新載入');
  start(); now += 5000; pointer('contextmenu', button, 1); must(healed === 1, '載入完還是這樣就不再重新載入');
  pointer('pointerdown', button, 2); pointer('pointerup', button, 2); now += 5000; pointer('contextmenu', button, 1); must(healed === 2, '好過之後又卡住，要能再救一次');
  start()(); now += 5000; pointer('pointerdown', button, 2); now += 5000; pointer('click', button, 1); must(healed === 2, '這一趟結束就不再管'); }

// 漏說放開的手指：剩下的手指都離開了就放掉；真的還按著的、剛按下的不能放
{ const nap = () => new Promise((r) => setTimeout(r, 90)), kept = [], off = strays((keep) => kept.push([...keep]));
  const held = (type, touches, changed) => deliver(node(true), new Base(type, { touches: Array(touches).fill(0), changedTouches: Array.from({ length: changed }, () => ({ identifier: 99, clientX: 0, clientY: 0 })) }), true);
  pointer('pointerdown', node(true), 41); held('touchstart', 1, 1);
  must(kept.at(-1)?.join() === '41', `剛按下的不能放掉：${JSON.stringify(kept)}`);
  pointer('pointerdown', node(true), 42); held('touchstart', 2, 1); must(kept.length === 1, '兩根手指都還按著，不該放');
  held('touchend', 1, 1); await nap(); must(kept.length === 1, '還有一根按著，不該放');
  held('touchend', 0, 1); pointer('pointerdown', node(true), 43); held('touchstart', 1, 1); await nap();
  must(kept.at(-1)?.join() === '43' && !kept.at(-1).includes(41), `都離開後要放掉舊的、留下剛按的：${JSON.stringify(kept)}`);
  pointer('pointerdown', node(true), 44); held('touchstart', 1, 1); must(kept.at(-1).join() === '44', '沒收到放開的那一根，下一次按下時要放掉');
  held('touchend', 0, 1); await nap(); must(!kept.at(-1).length, '全部離開就全部放掉'); off(); }

for (const e of errors) console.log('✗ ' + e);
console.log(errors.length ? `${errors.length} 項不對` : '開列車的手指：平常、補按下、兩隻手、捲動、重新載入、漏收放開都對');
process.exit(errors.length ? 1 : 0);
