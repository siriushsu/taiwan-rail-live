// 開場「換你開！」：沿線還在載入時看的說明頁，載好了才能出發。
import { t, lang, stationName } from '../i18n/index.js';
import { h } from './menu.js';
import { SIGNS } from './controls.js';
import { commit, looked } from '../core/rank.js';
import { friendLines, raceChoice, sends } from './rank.js';

// 踏板上的圖示跟開車時的一樣
const key = (id, x, y) => `<g class="di-key"><rect x="${x}" y="${y}" width="36" height="27" rx="7"/>${SIGNS[id].replace('<svg', `<svg x="${x + 7}" y="${y + 2.5}" width="22" height="22"`)}</g>`;
const STEPS = {
  go: `<g class="di-train"><path d="M4 7h16q9 0 12 15H4z"/><path d="M9 14h4M17 14h4"/></g><path d="M3 27h58"/>${key('go', 14, 34)}`,
  horn: `${key('horn', 0, 20)}<path class="di-wave" d="M41 27q4 6.5 0 13"/><circle cx="54" cy="18" r="5"/><path d="M54 25v16M54 41l-5 12M54 41l5 12M54 29l-6 8"/><path class="di-arm" d="M54 29l7-10"/>`,
  brake: `<rect class="di-ring" x="9" y="13" width="46" height="37" rx="12"/>${key('brake', 14, 18)}`,
};
// 上手：[文字的代號, 圖, 按哪一顆]
const EASE = `<path class="di-mark" d="M53 4v19M53 5h9v8h-9"/><path d="M3 27h58"/><g class="di-short"><path d="M2 9h15q9 0 11 13H2z"/><path d="M7 15h4M15 15h4"/></g>${key('brake', 14, 34)}`;
const OWN = [['limit', STEPS.go, 'go'], ['hold', STEPS.brake, 'brake'], ['ease', EASE, 'brake']];
// 真把手：一支調速、一支煞車，再來是停站時輪到自己按的那一顆。單把手的車是同一支往上往下；兩支的，推哪邊要等駕駛室載好才知道，這裡不說
const small = (sign) => SIGNS[sign].replace('<svg', '<svg x="0" y="20" width="24" height="24"');
const slot = (sign, far) => `<path d="M44 6v52M39 6h10M39 32h10M39 58h10"/><g class="di-key" style="--far:${far}px"><rect x="32" y="25" width="24" height="14" rx="6"/></g>${small(sign)}`;
const stick = (sign) => `<path d="M30 57h28"/><g class="di-key"><path d="M44 56V26"/><rect x="33" y="12" width="22" height="14" rx="6"/></g>${small(sign)}`;
function real({ power, brake, single }, { kind, system, control }) {
  const one = single && power.down !== null, way = ({ down }) => (one ? down ? '.down' : '.up' : ''), word = (act) => t(`ctl.act.${act}`);
  const hand = (l, id, note, color) => ({ id: id + way(l), note, art: one ? slot(color, l.down ? 18 : -18) : stick(color), look: one ? 'move' : 'tilt', color, words: { key: l.name, zero: l.zero } });
  const local = /^(metro|agt|tram)$/.test(kind), reply = kind === 'hsr' ? 'time' : kind === 'steam' || /^(afr|tsc)$/.test(system) ? 'horn' : 'call';
  return [
    hand(power, 'power', single ? 'middle' : control === 'speedset' ? 'speedset' : 'power', 'go'), hand(brake, 'slow', 'slow', 'brake'),
    { id: local ? 'doors' : 'answer', note: 'answer', art: `<path class="di-wave" d="M32 5v8M17 10l4 7M47 10l-4 7"/>${key('good', 14, 24)}`, look: 'tap', color: 'call', words: local ? { open: word(kind === 'tram' ? 'release' : 'open'), close: word('close') } : { key: word(reply) } },
  ];
}

/**
 * spot：從地圖半路接手，車在哪、多快（core/takeover.js）；jump：接不起來的理由，'skip'、'next'、'last'。
 * own：上手，教自己停車。lever：第一次用真的把手，{ names 把手的名字（controls.names()）, vehicle }。people：沿線會不會有人，沒有就不教鳴笛。train 是寫好的車次；from、to 是站名，這裡會照語言換；minutes、stops 是數字；frame 是剛才的畫面（圖片網址），沒有就用底色；back 有值才放「回列車視角」。朋友傳來的題目多 friend（朋友的成績）與 task（那一題）。
 * choice：'go'（按下的當下先呼叫 onGo）、'menu'、'back'，載入失敗之後按「再試一次」是 'retry'。
 */
export function openIntro({ own = false, lever = null, train, from, spot, jump, to, minutes, stops, people = true, frame, back, friend, task, onGo }) {
  document.documentElement.lang = lang;
  let pick, failed = false;
  const choice = new Promise((resolve) => { pick = resolve; });
  const press = () => { if (!failed) { onGo?.(); if (task) commit(task.config.date); } pick(failed ? 'retry' : 'go'); };
  const main = h('button', { type: 'button', class: 'dm-go', disabled: true, onclick: press }, t('intro.wait'));
  const line = h('p', { class: 'di-line', role: 'status' });
  const pedal = ([id, art, on]) => ({ id, note: id, art, look: id === 'ease' ? id : on, color: on, words: { key: t(`pedal.${on}`) } });
  const list = lever ? real(lever.names, lever.vehicle) : (own ? OWN : Object.keys(STEPS).filter((id) => people || id !== 'horn').map((id) => [id, STEPS[id], id])).map(pedal), title = t(lever ? 'intro.lever' : own ? 'intro.own' : 'intro.title');
  const step = ({ id, note, art, look, color, words }) => {
    const icon = h('span', { class: 'di-icon', 'data-step': look, 'data-color': color });
    icon.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${art}</svg>`;
    const text = (key) => t(key, words).match(/.+?(?:，|$)/g).map((s) => h('i', null, s));   // 中文在逗號後面換行，不拆開把手的名字
    return h('li', null, icon, h('p', null, h('b', null, text(`intro.${id}`)), h('span', null, text(`intro.${note}.d`))));
  };
  // 朋友的題目：問到排名開放了沒才能出發。兩格一出現會把鈕往下推，再等一下，免得要按「回選單」的手指按到出發
  const race = friend && !friend.old && raceChoice(task), asked = race && looked().then(() => new Promise((done) => setTimeout(done, 400)));
  // 看說明的時候車在原地等：講清楚在哪、按下去用多快接著跑，很遠的話路上怎麼辦
  const far = (m) => (m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);
  const where = [
    spot && t('intro.left', { station: stationName(spot.to), d: far(spot.left) }),
    spot && t(spot.kmh >= 10 ? 'intro.runs' : 'intro.starts', { v: Math.round(spot.kmh), go: t('menu.ready') }),
    spot?.far && t('intro.far', { fast: t('main.fast') }),
    jump && t(`intro.${jump}`, { station: stationName(to), d: 5 }),
  ].filter(Boolean);
  const link = (value) => h('button', { type: 'button', onclick: () => pick(value) }, t(value === 'menu' && friend ? 'main.menu' : `intro.${value}`));
  const el = document.body.appendChild(h('div', { class: 'di', 'data-state': 'wait' },
    frame && h('div', { class: 'di-bg', style: `background-image:url("${frame}")` }),
    h('section', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
      h('header', null, h('h1', null, title),
        h('p', { class: 'di-train-no' }, train),
        h('p', { class: 'di-route' }, h('b', null, spot ? t('intro.between', { a: stationName(spot.a), b: stationName(spot.b) }) : stationName(from)), h('span', null, h('i', { 'aria-hidden': 'true' }, '▶'), h('b', null, stationName(to)))),
        h('p', { class: 'di-about' }, `${t('intro.about', { n: minutes })}・${t(stops === 1 ? 'intro.stop' : 'intro.stops', { n: stops })}`), where.map((words) => h('p', { class: 'di-where' }, words)), friend && friendLines(friend), race && sends(task)),
      h('ol', { 'aria-label': t('intro.how') }, list.map(step)),
      h('footer', null, race, line, main, h('div', { class: 'di-links' }, link('menu'), back && link('back'))))));
  el.querySelector('section').focus({ preventScroll: true });

  const set = (state, label, words) => {
    el.dataset.state = state;
    failed = state === 'fail';
    main.textContent = label;
    main.disabled = false;
    line.textContent = words;
    main.focus({ preventScroll: true });
  };
  return {
    choice,
    text(words) { line.textContent = words; },
    async ready() { await asked; set('ready', t('menu.ready'), ''); },
    fail(words) { set('fail', t('main.retry'), words); },
    done() { el.classList.add('out'); setTimeout(() => el.remove(), 400); },
  };
}
