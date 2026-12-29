// 後照鏡：車子往背後開的時候（機車在後面推、停過頭倒回去），角落一塊小畫面看列車最前面。點一下放大，再點縮回；可以收起來，會記住。
// 畫面由車窗頁畫（ride/runtime/modules/drive/mirror.js），這裡管版面，還有車長的無線電通報（core/pushing.js）。
// 畫面不左右相反：小畫面的左邊就是車子前進方向的左邊，彎道往哪邊彎、停車牌在哪邊都直接照著看。
import { t } from '../i18n/index.js';
import { h } from './menu.js';
import { store } from './controls.js';
import { hush } from './shell.js';
import { hide } from './dom.js';
import { createPushing } from '../core/pushing.js';

const KEY = 'drive.mirror';                              // 收起來記在這支手機
const SMALL = [320, 180], LARGE = [480, 270];
const LINGER = 1500, PARKED = 400;                       // 倒車一停一走之間多留幾毫秒；停好之後留幾毫秒就讓出窗外的停車牌
const EYE = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M4 6h16v10H4zM9 20h6M12 16v4M8 13l4-4 4 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** scene：車窗頁的 DriveScene；radio(字, 是不是叫停)：把通報說出來 */
export function createMirror(host, { vehicle, scene, radio }) {
  const canvas = h('canvas'), left = h('b', { class: 'mr-left' }), report = createPushing(vehicle.lengthM);
  const pic = h('button', { type: 'button', class: 'mr-pic', onclick: () => size(!big) }, canvas, h('span', { class: 'mr-title' }, t('mirror.title')), left);
  const fold = h('button', { type: 'button', class: 'mr-fold', onclick: () => keep(true) }, h('span', null, t('mirror.fold')));
  const card = h('section', { class: 'mr', 'aria-label': t('mirror.title') }, pic, fold);
  const open = h('button', { type: 'button', class: 'mr-open', onclick: () => keep(false) });
  open.innerHTML = EYE;
  open.append(h('span', null, t('mirror.open')));
  card.hidden = open.hidden = true;
  host.append(card, open);
  let big = false, folded = store(KEY) === '0', on = false, back = -1e9, moving = 0, words = '', said = false;

  function size(now) {
    big = now;
    card.dataset.big = big ? '1' : '';
    [canvas.width, canvas.height] = big ? LARGE : SMALL;
    pic.setAttribute('aria-label', t(big ? 'mirror.shrink' : 'mirror.grow'));
    pic.setAttribute('aria-expanded', String(big));
  }
  function keep(now) {
    folded = now;
    store(KEY, folded ? '0' : '1');
    if (folded) size(false);
  }
  size(false);

  return {
    update(snap) {
      const now = performance.now(), { reverse, stops } = snap.leg, { toStop } = snap;
      const call = report(snap);
      if (call) { radio(t(call.key, call), !!call.stop); said = true; }
      if (!reverse && (snap.backing || snap.v < -0.2)) back = now;
      const way = reverse ? 1 : -1, parked = snap.phase === 'stopped' && Math.abs(toStop) <= snap.reach;
      if (!parked) moving = now;
      const there = now - moving > PARKED || /opening|finished|failed/.test(snap.phase) || !/running|stopped/.test(snap.phase) && toStop * way < 20;   // 停好了就收，讓出窗外的停車牌
      if (there && said) { hush(); said = false; }         // 小畫面收了，車長的話也收，不壓到成績牌
      on = !there && !document.documentElement.dataset.arrive && (reverse ? !snap.backing : now - back < LINGER);
      const drawn = scene?.mirror?.(on && !folded ? { canvas, length: vehicle.lengthM, way, stop: stops ? toStop * way : null, text: t('mirror.stop') } : null);
      hide(card, !on || folded || !drawn);
      hide(open, !on || !folded || !scene?.mirror);
      const far = on && stops && toStop * way > 0 && toStop * way < 1000 ? `${Math.round(toStop * way)} m` : '';
      if (far !== words) left.textContent = words = far;
      hide(left, !far);
      return on && !folded;                              // 位置讓給它（ui/cabin.js）
    },
    destroy() {
      scene?.mirror?.(null);
      card.remove();
      open.remove();
      canvas.width = canvas.height = 0;
    },
  };
}
