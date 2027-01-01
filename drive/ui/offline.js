// 選單路線卡上的「下載這條線」。
import { t, pickText } from '../i18n/index.js';
import { inApp } from '../core/app.js';
import { byId } from '../data/vehicles.js';
import { able, stateOf, download, halt, remove, watch, offline } from '../core/offline.js';

const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? '' });
const button = (text, onclick, cls = '') => Object.assign(el('button', cls, text), { type: 'button', onclick });
const mb = (n) => Math.max(1, Math.round(n / 1e6));

/** 這條線能不能下載，要等清單抓回來才知道，先藏著 */
export function offlineRow(dirId) {
  if (!able) return null;
  const box = el('div', 'dm-offline'), words = el('p', ''), bar = el('i', 'dm-offline-bar'), side = el('span', '');
  words.setAttribute('role', 'status');
  let was = '';
  const paint = () => {
    const s = stateOf(dirId);
    box.hidden = !s;
    if (!s) return;
    bar.style.setProperty('--share', s.share);
    bar.hidden = s.how !== 'busy';
    const car = pickText(byId(s.cars[0])?.name);
    words.textContent = s.error ? t(`offline.${s.error}`, { n: mb(s.bytes * 2) }) : s.half && s.how === 'get' ? t('offline.fail') : t(`offline.${s.how}.d`, { n: Math.floor(s.share * 100), car });
    if (s.how === 'done' && !s.error && !inApp && !offline() && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches)
      words.textContent += t('offline.bookmark');
    const now = s.how + s.error + s.half, drop = button(t('offline.drop'), () => remove(dirId));
    if (now === was) return;                               // 進度跳動時不重做按鈕，正要按的那顆才不會不見
    was = now;
    side.replaceChildren(...{
      get: [button(t(s.error || s.half ? 'offline.again' : 'offline.get', { n: mb(s.bytes) }), () => download(dirId), 'dm-offline-get'), ...(s.half ? [drop] : [])],
      busy: [button(t('offline.stop'), () => halt(dirId))],
      old: offline() ? [] : [button(t('offline.old'), () => download(dirId), 'dm-offline-get'), drop],
      done: [drop],
    }[s.how]);
  };
  paint();
  watch(() => { if (!box.isConnected) return false; paint(); });   // 換頁以後就不再更新
  box.append(words, side, bar);
  return box;
}

/** 連不上、只列出下載過的路線時，選單最上面那一塊 */
export function offlineNote() {
  const box = el('div', 'dm-offline dm-offline-note');
  box.append(el('p', '', t('offline.now')), button(t('offline.retry'), () => location.reload()));
  return box;
}
