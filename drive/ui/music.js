// 音樂鈕與控制面板。面板打開的樣子放在暫停選單裡也是同一塊。
import { t } from '../i18n/index.js';
import { h } from './menu.js';
import { now, listen, toggle, next, volume } from '../audio/music.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const NOTE = svg('<path d="M9 17.5V5l11-2v12.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="6.2" cy="17.8" rx="3" ry="2.5" fill="currentColor"/><ellipse cx="17.2" cy="15.8" rx="3" ry="2.5" fill="currentColor"/>');
const PLAY = svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'), PAUSE = svg('<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>');
const NEXT = svg('<path d="M5 5v14l10-7z" fill="currentColor"/><path d="M18.5 5.5v13" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>');
const put = (node, words) => { if (node.textContent !== words) node.textContent = words; };

function paint(el) {
  const { state, on, name, vol } = now();
  el.dataset.on = on ? '1' : '';
  if (!el.matches('.mu-box')) return;
  const main = el.querySelector('.mu-play'), slide = el.querySelector('input');
  put(el.querySelector('.mu-name'), state === 'failed' ? t('music.failed') : name || t(on ? 'music.loading' : 'music.idle'));
  if (main.dataset.on !== el.dataset.on) {
    main.dataset.on = el.dataset.on;
    main.innerHTML = on ? PAUSE : PLAY;
    main.append(h('span', null, t(on ? 'music.pause' : 'music.play')));
  }
  if (+slide.value !== Math.round(vol * 100)) slide.value = Math.round(vol * 100);
}
listen(() => document.querySelectorAll('.mu-btn, .mu-box').forEach(paint));

/** 曲名、播放、下一首、音量 */
export function musicBox() {
  const note = h('i', { class: 'mu-note' }), skip = h('button', { type: 'button', class: 'mu-next', onclick: next });
  note.innerHTML = NOTE;
  skip.innerHTML = NEXT;
  skip.append(h('span', null, t('music.next')));
  const el = h('div', { class: 'mu-box', role: 'group', 'aria-label': t('music.title'), 'data-scroll': true },
    note, h('p', { role: 'status' }, h('b', null, t('music.title')), h('span', { class: 'mu-name' })),
    h('button', { type: 'button', class: 'mu-play', onclick: toggle }), skip,
    // 拉完就放掉焦點，方向鍵才會回去開車
    h('label', null, t('music.volume'), h('input', { type: 'range', min: '0', max: '100', oninput: (e) => volume(e.target.value / 100), onpointerup: (e) => e.target.blur() })));
  paint(el);
  return el;
}

function open(el, yes) {
  el.toggleAttribute('data-open', yes);
  el.lastChild.hidden = !yes;
  el.firstChild.setAttribute('aria-expanded', String(yes));
}
/** 寫著「音樂」的鈕，按了在下面打開面板 */
export function musicButton() {
  const box = musicBox(), button = h('button', { type: 'button', class: 'mu-btn', 'aria-expanded': 'false', onclick: () => open(el, box.hidden) });
  button.innerHTML = NOTE;
  button.append(h('span', null, t('music.title')));
  const el = h('div', { class: 'mu' }, button, box);
  box.hidden = true;
  paint(button);
  return el;
}
// 點別處、按 Esc 就收起來；點到車窗是跑到另一個視窗去
const shut = (at) => { for (const el of document.querySelectorAll('.mu[data-open]')) if (!el.contains(at)) open(el, false); };
addEventListener('pointerdown', (e) => shut(e.target), true);
// 面板開著時，這一下 Esc 只收面板，不叫出暫停
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.querySelector('.mu[data-open]')) { e.stopImmediatePropagation(); shut(null); } }, true);
addEventListener('blur', () => shut(null));
