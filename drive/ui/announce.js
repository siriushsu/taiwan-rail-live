// 暫停選單裡的車內廣播：六種語言各一顆鈕，全部關掉就不報。
import { LANGS } from '../audio/announce.js';
import { t, lang } from '../i18n/index.js';
import { h } from './menu.js';
import { store } from './controls.js';

const KEY = 'railisland.drive.announce';                 // 開著的語言，逗號隔開；沒存過就照預設
const USUAL = LANGS.filter((x) => /^(zh|nan|hak|en)$/.test(x) || x === lang);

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
