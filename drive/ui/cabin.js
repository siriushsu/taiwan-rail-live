// 車廂小畫面：開太快、過彎太猛的時候跳出來，看乘客被甩成什麼樣子（core/comfort.js 算的 snap.ride）。點一下放大，再點縮回；車子穩了自己收。
// 畫面由車窗頁畫（ride/runtime/modules/drive/cabin.js），這裡管版面。位置與樣式沿用後照鏡，兩個同時要出來時讓後照鏡先。
import { t } from '../i18n/index.js';
import { h } from './menu.js';
import { hide, write } from './dom.js';

const SMALL = [320, 180], LARGE = [480, 270];
const LINGER = 2500, AGAIN = 6000;                       // 車子穩了再留幾毫秒；使用者自己收起來之後，隔幾毫秒才會再跳出來
const FACING = /^(hsr|pushpull|loco-electric|steam)$/, EXPRESS = /^(emu(100|200|300|1200|3000)|temu\d+|dr(2700|3100)|airportexpress)$/;   // 座位朝前的車，其餘畫長條椅

/** scene：車窗頁的 DriveScene；room：自製列車的客室（core/journey.js 的 roomOf），椅子的排法與布色跟著它。貨車沒有乘客、雪橇沒有 snap.ride，都不會出來 */
export function createCabin(host, { vehicle, scene, room = {} }) {
  const canvas = h('canvas'), state = h('b', { class: 'mr-left' }), rows = vehicle.own ? room.salon !== 'emu900' : FACING.test(vehicle.kind) || EXPRESS.test(vehicle.id), { cloth } = room;
  const pic = h('button', { type: 'button', class: 'mr-pic', onclick: () => size(!big) }, canvas, h('span', { class: 'mr-title' }, t('cabin.title')), state);
  const fold = h('button', { type: 'button', class: 'mr-fold', onclick: () => { size(false); quiet = performance.now() + AGAIN; } }, h('span', null, t('mirror.fold')));
  const card = h('section', { class: 'mr cb', 'aria-label': t('cabin.title') }, pic, fold);
  card.hidden = true;
  host.append(card);
  let big = false, seen = -1e9, quiet = 0;

  function size(now) {
    big = now;
    card.dataset.big = big ? '1' : '';
    [canvas.width, canvas.height] = big ? LARGE : SMALL;
    pic.setAttribute('aria-label', t(big ? 'cabin.shrink' : 'cabin.grow'));
    pic.setAttribute('aria-expanded', String(big));
  }
  size(false);

  return {
    /** busy：後照鏡正開著 */
    update(snap, busy) {
      const now = performance.now(), { level = 0, kind = null, lean = 0 } = (!vehicle.freight && snap.ride) || {};
      if (level) seen = now;
      if (level > 2) quiet = 0;                          // 有人摔倒一定要看得到
      const on = now - seen < LINGER && now > quiet && !busy && !document.documentElement.dataset.arrive;
      const drawn = scene?.cabin?.(level || on || snap.safety?.loose && !vehicle.freight ? { canvas: on ? canvas : null, level, kind, lean, v: Math.abs(snap.v), rows, cloth, dark: !!snap.roof } : null);
      hide(card, !on || !drawn);
      write(state, level ? t(`cabin.${level}`) : t('cabin.0'));
      if (card.dataset.level !== String(level)) card.dataset.level = level;
      if (!on && big) size(false);
    },
    destroy() {
      scene?.cabin?.(null);
      card.remove();
      canvas.width = canvas.height = 0;
    },
  };
}
