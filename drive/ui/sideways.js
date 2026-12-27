// 直拿手機時，畫面要直的還是橫的。真的去轉的是外框 wide.html；電腦沒有外框，這裡什麼都不出現。
import { t } from '../i18n/index.js';

const shell = globalThis.top !== globalThis.self ? parent.sideways : null;
const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text ?? '' });
const button = (cls, text, onclick) => Object.assign(el('button', cls, text), { type: 'button', onclick });

/** 直拿、還沒選過的人：推薦橫著玩。選了哪一個都不再出現；手機自己轉橫了，樣式會把它收起來。不用提示時回 null */
export function sidewaysTip() {
  if (!shell?.held || shell.value !== null) return null;
  const box = el('div', 'dr-tip'), row = el('div', 'dr-tip-row');
  const choose = (on) => { for (const x of document.querySelectorAll('.dr-tip')) x.remove(); shell.set(on); };
  row.append(button('dr-tip-go', t('sideways.go'), () => choose(true)), button('dr-tip-no', t('sideways.no'), () => choose(false)));
  box.append(el('b', '', t('sideways.tip')), el('span', '', t('sideways.tip.d')), row);
  return box;
}

/** 設定：直拿時的畫面。look：外面那一塊的樣式 */
export function sidewaysSwitch(look) {
  if (!shell) return null;
  const box = el('div', look), pair = el('div', 'rx-music'), head = el('div', 'rx-level-head');
  const sides = [false, true].map((on) => button('', t(on ? 'sideways.on' : 'sideways.off'), () => { shell.set(on); mark(); }));
  const mark = () => sides.forEach((b, k) => b.setAttribute('aria-pressed', String(!!k === (shell.value === '1'))));
  mark();
  pair.setAttribute('role', 'group');
  pair.setAttribute('aria-label', t('sideways.set'));
  head.append(el('b', '', t('sideways.set')));
  pair.append(...sides);
  box.append(head, pair);
  return box;
}
