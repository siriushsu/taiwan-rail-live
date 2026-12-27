// 從列車視角接過來：剛才的畫面留著，踏板從下面滑上來。沿線載好就對準、淡到真的駕駛室，車照原來的速度繼續跑，按下踏板才換人開。
import { t, lang, stationName } from '../i18n/index.js';
import { h } from './menu.js';
import { SIGNS } from './controls.js';

const SMOOTH = 34, RUN = 6, MOST = 1600;                   // 連續 RUN 格都在 SMOOTH 毫秒內才算畫順了，最多等 MOST 毫秒
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// 駕駛台那台相機的俯角、左右角與半視角（正切）
function gaze(win) {
  const cab = win.DriveCab?.now;
  if (!cab) return null;
  let x = 0, y = 0;
  const eye = { aspect: innerWidth / innerHeight, fov: 50, position: { set() {} }, rotation: { set(a, b) { x = a; y = b; } }, updateProjectionMatrix() {} };
  win.DriveCab.gaze(cab, eye, 0);
  return { dip: -x, yaw: y, half: Math.tan(eye.fov * Math.PI / 360) };
}
// 把剛才的畫面搬到跟現在的鏡頭同一個方向、同樣大小
function align(from, to) {
  const k = from.half / to.half, high = innerHeight / 2, at = (a, eye) => Math.tan(a) / eye.half * high;
  return `translate(${(at(to.yaw, to) - k * at(from.yaw, from)).toFixed(1)}px, ${(k * at(from.dip, from) - at(to.dip, to)).toFixed(1)}px) scale(${k.toFixed(4)})`;
}

/**
 * host：踏板所在的那一層。sight 是剛才那台相機 { dip, yaw, half }；jump：'skip'、'next'、'last'，不是同一個地方，用拉近帶過。
 * choice：'go' 載好了、'menu'、'back'，載入失敗之後按「再試一次」是 'retry'。
 */
export function openHandoff(host, { to, minutes, stops, sight, jump, back, onGo }) {
  document.documentElement.lang = lang;
  let pick;
  const choice = new Promise((resolve) => { pick = resolve; });
  const pic = document.getElementById('held'), body = document.body, link = (value, key = `intro.${value}`) => h('button', { type: 'button', onclick: () => pick(value) }, t(key));
  const line = h('p', { class: 'dt-line' }, jump ? t(`intro.${jump}`, { station: stationName(to), d: 5 })
    : `${t('intro.about', { n: minutes })}・${t(stops === 1 ? 'intro.stop' : 'intro.stops', { n: stops })}`);
  const icon = h('span', { class: 'dg-icon', 'aria-hidden': 'true' }), links = h('div', { class: 'dt-links' }, link('menu'), back && link('back'));
  icon.innerHTML = SIGNS.go;
  const el = host.appendChild(h('div', { class: 'dg dt', lang }, links, h('section', { class: 'dg-sign', 'data-point': 'go', role: 'status' }, icon, h('div', null, h('p', { class: 'dg-text' }, t('intro.title')), line), h('span', { class: 'dt-bar', 'aria-hidden': 'true' }))));
  body.classList.add('taking');
  addEventListener('pointerdown', onGo, { once: true, capture: true });

  // 畫面真的動順了才掀開，不然會看到剛載好那幾格在頓
  const steady = () => new Promise((resolve) => {
    const start = performance.now();
    let last = start, run = 0;
    requestAnimationFrame(function look(now) {
      run = now - last < SMOOTH ? run + 1 : 0; last = now;
      if (run >= RUN || now - start > MOST) resolve(); else requestAnimationFrame(look);
    });
  });
  return {
    choice, pick,
    text() {},
    ready() { pick('go'); },
    fail(words) { el.classList.add('fail'); line.textContent = words; links.replaceChildren(link('retry', 'main.retry'), link('menu'), ...(back ? [link('back')] : [])); },
    async done(win) {
      removeEventListener('pointerdown', onGo, { capture: true });
      if (win) await steady();
      el.remove();
      body.classList.remove('taking');
      if (!pic || !win) return pic?.remove();
      const here = gaze(win), still = calm.matches, move = still ? 'none' : jump ? 'scale(1.5)' : sight && here ? align(sight, here) : 'none', ms = still ? 200 : jump ? 900 : 700;
      pic.animate([{ transform: getComputedStyle(pic).transform, opacity: 1, filter: 'none' }, ...(jump ? [] : [{ opacity: 1, offset: 0.45 }]), { transform: move, opacity: 0, filter: jump && !still ? 'blur(10px)' : 'none' }], { duration: ms, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'forwards' }).finished.finally(() => pic.remove());
    },
  };
}
