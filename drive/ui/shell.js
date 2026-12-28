// 遊戲外框：載入畫面、對話框、短訊息、暫停與視角鈕。
import { t } from '../i18n/index.js';
import { h } from './menu.js';
import { onBack } from '../core/app.js';

const box = (cls, ...kids) => document.body.appendChild(h('div', { class: cls }, ...kids));

let note, timer;
/** 短訊息，幾秒後自己收。each：每個字留多久（毫秒） */
export function say(text, tone = '', each = 60) {
  note ??= box('ds-note');
  note.setAttribute('role', 'status');
  note.textContent = text;
  note.dataset.tone = tone;
  note.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { note.hidden = true; }, 1800 + text.length * each);
}

/** 收掉還在畫面上的短訊息 */
export function hush() { clearTimeout(timer); if (note) note.hidden = true; }

/** 載入畫面。text(字) 換說明，done() 淡出 */
export function openLoading(title) {
  const line = h('p', { role: 'status' }, t('main.loading'));
  const el = box('ds-loading', h('h1', null, title), h('div', { class: 'ds-rail', 'aria-hidden': 'true' }, h('i')), line);
  return {
    text(words) { line.textContent = words; },
    done() { el.classList.add('out'); setTimeout(() => el.remove(), 500); },
  };
}

/** 對話框。choices：[值, 字, 主要]，沒有主要的，焦點放最後一顆。回傳按下的值；extra 是放在按鈕上方的元素，esc 是按 Esc 等於哪個值 */
export function ask(title, choices, { text, extra, esc } = {}) {
  return new Promise((resolve) => {
    const pick = (value) => { off(); el.remove(); resolve(value); }, off = onBack(() => { if (esc !== undefined) pick(esc); });
    const row = (name, list) => h('div', { class: name }, list.map(([value, label, main]) => h('button', { type: 'button', class: main === true ? 'dm-go' : 'dm-back', 'data-value': String(value), onclick: () => pick(value) }, label)));
    const el = box('ds-ask', h('section', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('h2', null, title), text && h('p', null, text), extra && row('ds-choices ds-first', choices.filter((c) => c[2])), extra, row('ds-choices', extra ? choices.filter((c) => !c[2]) : choices)));
    if (esc !== undefined) el.addEventListener('keydown', (e) => { if (e.key === 'Escape') pick(esc); });
    (el.querySelector('.dm-go') ?? el.querySelector('.ds-choices button:last-child')).focus({ preventScroll: true });
  });
}

/** 把手上方的小鈕：[名稱, 圖, 動作, 鍵盤是哪個鍵, 鈕上要不要寫字]。回傳各顆鈕 */
export function createButtons(host, list) {
  const el = host.appendChild(h('div', { class: 'ds-buttons' }));
  return Object.fromEntries(list.map(([name, icon, act, key, worded]) => {
    const b = h('button', { type: 'button', 'aria-label': t(`main.${name}`), title: t(`main.${name}`), 'data-act': name });
    b.innerHTML = icon;
    if (worded) b.append(h('span', null, t(`main.${name}`)));
    if (key) b.append(h('kbd', null, key));
    b.addEventListener('click', act);
    el.append(b);
    return [name, b];
  }));
}

const svg = (d) => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const ICONS = {
  pause: svg('M8 5v14M16 5v14'),
  view: svg('M8 3h8a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3zM5 11h14M8.6 14.6h.01M15.4 14.6h.01M8 18l-2.5 3M16 18l2.5 3'),
  fast: svg('M4 6l7 6-7 6zM13 6l7 6-7 6z'),
  tour: svg('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.4 9.4a2.7 2.7 0 1 1 3.9 2.4c-.9.5-1.3 1-1.3 2M12 16.8h.01'),
};
