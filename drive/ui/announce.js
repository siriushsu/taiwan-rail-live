// 暫停選單裡的車廂環境音大小，與車內廣播：六種語言各一顆鈕，全部關掉就不報。
import { LANGS } from '../audio/announce.js';
import { t, lang } from '../i18n/index.js';
import { h } from './menu.js';
import { store } from './controls.js';

const KEY = 'railisland.drive.announce';                 // 開著的語言，逗號隔開；沒存過就照預設
const USUAL = LANGS.filter((x) => /^(zh|nan|hak|en)$/.test(x) || x === lang);

const AROUND = 'railisland.drive.around';                // 百分比，0～200
/** 車廂環境音調多大，1 是原本的 */
export const aroundLevel = () => { const kept = store(AROUND); return /^\d{1,3}$/.test(kept) && kept <= 200 ? kept / 100 : 1; };
/** change：拉動時拿到新的大小 */
export function aroundSlider(change) {
  const read = h('output'), slide = h('input', { type: 'range', min: '0', max: '200', step: '5', oninput() { store(AROUND, slide.value); paint(); change(slide.value / 100); }, onpointerup: () => slide.blur() });
  const paint = () => { read.textContent = slide.value + '%'; slide.setAttribute('aria-valuetext', read.textContent); };
  slide.value = Math.round(aroundLevel() * 100);
  paint();
  return h('label', { class: 'ds-around' }, h('span', null, t('around.title')), slide, read);
}

/** 玩家開著的語言，照播的順序 */
export function announceLangs() {
  const kept = store(KEY);
  return typeof kept === 'string' ? LANGS.filter((x) => kept.split(',').includes(x)) : USUAL;
}

export function announcePanel() {
  const on = new Set(announceLangs()), note = h('span', { role: 'status' });
  const paint = () => { note.textContent = on.size ? '' : t('announce.off'); };
  paint();
  return h('div', { class: 'ds-voice' }, h('div', { class: 'rx-level-head' }, h('b', null, t('announce.title')), note),
    h('div', { class: 'rx-music', role: 'group', 'aria-label': t('announce.title') }, LANGS.map((id) => h('button', {
      type: 'button', 'aria-pressed': String(on.has(id)), 'data-lang': id,
      onclick(e) { on.delete(id) || on.add(id); store(KEY, [...on].join()); e.currentTarget.setAttribute('aria-pressed', String(on.has(id))); paint(); },
    }, t(`announce.${id}`)))));
}
