// 音樂鈕與控制面板。面板打開的樣子放在暫停選單裡也是同一塊。
import { t } from '../i18n/index.js';
import { h } from './menu.js';
import { now, listen, toggle, next, volume, lists, choose } from '../audio/music.js';
import { account } from '../core/account.js';
import { inApp, onBack, post } from '../core/app.js';

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const NOTE = svg('<path d="M9 17.5V5l11-2v12.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="6.2" cy="17.8" rx="3" ry="2.5" fill="currentColor"/><ellipse cx="17.2" cy="15.8" rx="3" ry="2.5" fill="currentColor"/>');
const PLAY = svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'), PAUSE = svg('<path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/>');
const NEXT = svg('<path d="M5 5v14l10-7z" fill="currentColor"/><path d="M18.5 5.5v13" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>');
const put = (node, words) => { if (node.textContent !== words) node.textContent = words; };

// 歌單那一列：有通行證是選單，沒有的是一顆去看通行證的鈕（el.ask）；開車途中不能離開，沒有通行證就整列不放
let shelf = null;                                          // 有歌的歌單，第一次要用才拿
function picker() {
  const group = (family) => h('optgroup', { label: t(`music.family.${family ?? 'more'}`) },
    shelf.filter((x) => x.family === family).map(({ id }) => h('option', { value: id }, t(`music.list.${id}`))));
  return h('label', null, t('music.list'), h('select', { onchange: (e) => { choose(e.target.value); e.target.blur(); } },
    h('option', { value: '' }, t('music.list.free')), [...new Set(shelf.map((x) => x.family))].map(group)));
}
function paintList(el, list) {
  if (inApp) return;
  if (account.pass && !shelf) lists().then((all) => { shelf = all; repaint(); }).catch(() => {});
  const row = el.querySelector('.mu-list'), kind = now().carols ? null : account.pass ? shelf && 'pick' : el.ask && 'ask';
  if (row.dataset.kind !== String(kind)) {
    row.dataset.kind = String(kind);
    row.hidden = !kind;
    row.replaceChildren(...(kind === 'pick' ? [picker()] : kind ? [h('button', { type: 'button', onclick: el.ask }, t('music.list.ask'))] : []));
  }
  const select = row.querySelector('select');
  if (select && select.value !== list) select.value = list;
}

function paint(el) {
  const { state, on, name, vol, list } = now();
  el.dataset.on = on ? '1' : '';
  if (!el.matches('.mu-box')) return;
  const main = el.querySelector('.mu-play'), slide = el.querySelector('input');
  put(el.querySelector('.mu-name'), state === 'failed' ? t('music.failed') : name || t(on ? 'music.loading' : list ? `music.list.${list}` : 'music.idle'));
  if (main.dataset.on !== el.dataset.on) {
    main.dataset.on = el.dataset.on;
    main.innerHTML = on ? PAUSE : PLAY;
    main.append(h('span', null, t(on ? 'music.pause' : 'music.play')));
  }
  if (slide && vol !== undefined && +slide.value !== Math.round(vol * 100)) slide.value = Math.round(vol * 100);
  paintList(el, list);
}
const repaint = () => document.querySelectorAll('.mu-btn, .mu-box').forEach(paint);
listen(repaint);

/** 曲名、播放、下一首、音量、歌單。ask：沒有通行證的人按「自己選歌單」要去哪 */
export function musicBox(ask) {
  const note = h('i', { class: 'mu-note' }), skip = h('button', { type: 'button', class: 'mu-next', onclick: next });
  note.innerHTML = NOTE;
  skip.innerHTML = NEXT;
  skip.append(h('span', null, t('music.next')));
  const el = h('div', { class: 'mu-box', role: 'group', 'aria-label': t('music.title'), 'data-scroll': true },
    note, h('p', { role: 'status' }, h('b', null, t('music.title')), h('span', { class: 'mu-name' })),
    h('button', { type: 'button', class: 'mu-play', onclick: toggle }), skip,
    // 拉完就放掉焦點，方向鍵才會回去開車。放在 App 裡時調的是 App 的音樂音量，舊版 App 不給就不放；歌單開 App 的音樂頁
    now().vol !== undefined && h('label', null, t('music.volume'), h('input', { type: 'range', min: '0', max: '100', oninput: (e) => volume(e.target.value / 100), onpointerup: (e) => e.target.blur() })),
    inApp ? h('div', { class: 'mu-list' }, h('button', { type: 'button', onclick: () => post({ type: 'music', op: 'open' }) }, t('app.playlist'))) : h('div', { class: 'mu-list', hidden: true }));
  el.ask = ask;
  paint(el);
  return el;
}

function open(el, yes) {
  el.off?.();
  el.off = yes && onBack(() => open(el, false));
  el.toggleAttribute('data-open', yes);
  el.lastChild.hidden = !yes;
  el.firstChild.setAttribute('aria-expanded', String(yes));
}
/** 寫著「音樂」的鈕，按了在下面打開面板 */
export function musicButton(ask) {
  const box = musicBox(ask), button = h('button', { type: 'button', class: 'mu-btn', 'aria-expanded': 'false', onclick: () => open(el, box.hidden) });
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
