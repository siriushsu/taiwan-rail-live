// 開場「換你開！」：沿線還在載入時看的說明頁，載好了才能出發。
import { t, lang, stationName } from '../i18n/index.js';
import { h, bits } from './menu.js';
import { SIGNS } from './controls.js';
import { commit, looked } from '../core/rank.js';
import { friendLines, raceChoice, sends } from './rank.js';
import { sidewaysTip } from './sideways.js';

// 踏板上的圖示跟開車時的一樣
const key = (id, x, y) => `<g class="di-key"><rect x="${x}" y="${y}" width="36" height="27" rx="7"/>${SIGNS[id].replace('<svg', `<svg x="${x + 7}" y="${y + 2.5}" width="22" height="22"`)}</g>`;
// 圖示會跟著車換（ui/sleigh.js），打開這一頁的時候才畫
const TRAIN = '<path d="M4 7h16q9 0 12 15H4z"/><path d="M9 14h4M17 14h4"/>';
const arts = () => ({
  go: `<g class="di-train">${SIGNS.car ?? TRAIN}</g><path d="M3 27h58"/>${key('go', 14, 34)}`,
  horn: `${key('horn', 0, 20)}<path class="di-wave" d="M41 27q4 6.5 0 13"/><circle cx="54" cy="18" r="5"/><path d="M54 25v16M54 41l-5 12M54 41l5 12M54 29l-6 8"/><path class="di-arm" d="M54 29l7-10"/>`,
  brake: `<rect class="di-ring" x="9" y="13" width="46" height="37" rx="12"/>${key('brake', 14, 18)}`,
});
// 上手：[文字的代號, 圖, 按哪一顆]
const EASE = `<path class="di-mark" d="M53 4v19M53 5h9v8h-9"/><path d="M3 27h58"/><g class="di-short"><path d="M2 9h15q9 0 11 13H2z"/><path d="M7 15h4M15 15h4"/></g>${key('brake', 14, 34)}`;
const owned = ({ go, brake }) => [['limit', go, 'go'], ['hold', brake, 'brake'], ['ease', EASE, 'brake']];
// 真把手：一支調速、一支煞車，再來是停站時輪到自己按的那一顆。單把手的車是同一支往上往下；兩支的，推哪邊要等駕駛室載好才知道，這裡不說
const small = (sign) => SIGNS[sign].replace('<svg', '<svg x="0" y="20" width="24" height="24"');
const slot = (sign, far) => `<path d="M44 6v52M39 6h10M39 32h10M39 58h10"/><g class="di-key" style="--far:${far}px"><rect x="32" y="25" width="24" height="14" rx="6"/></g>${small(sign)}`;
const stick = (sign) => `<path d="M30 57h28"/><g class="di-key"><path d="M44 56V26"/><rect x="33" y="12" width="22" height="14" rx="6"/></g>${small(sign)}`;
function real({ power, brake, single, word: said }, { kind, system, control }) {
  const one = single && power.down !== null, way = ({ down }) => (one ? down ? '.down' : '.up' : ''), word = (act) => said(`act.${act}`);
  const hand = (l, id, note, color) => ({ id: id + way(l), note, art: one ? slot(color, l.down ? 18 : -18) : stick(color), look: one ? 'move' : 'tilt', color, words: { key: l.name, zero: l.zero } });
  const local = /^(metro|agt|tram)$/.test(kind), reply = kind === 'hsr' ? 'time' : kind === 'steam' || /^(afr|tsc)$/.test(system) ? 'horn' : 'call';
  return [
    hand(power, 'power', single ? 'middle' : control === 'speedset' ? 'speedset' : 'power', 'go'), hand(brake, 'slow', 'slow', 'brake'),
    { id: local ? 'doors' : 'answer', note: 'answer', art: `<path class="di-wave" d="M32 5v8M17 10l4 7M47 10l-4 7"/>${key('good', 14, 24)}`, look: 'tap', color: 'call', words: local ? { open: word(kind === 'tram' ? 'release' : 'open'), close: word('close') } : { key: word(reply) } },
  ];
}
// 實車與挑戰：把手已經會了，教這台車的叫法、怎麼看提示、被自動煞車之後怎麼辦
const LAMP = '<rect x="21" y="3" width="22" height="41" rx="11"/><circle cx="32" cy="14" r="5"/><circle cx="32" cy="32" r="6.5" style="fill:var(--key);stroke:none"/><path d="M32 44v16M21 60h22"/>';
const judged = ({ id, tips, control, names: { power, brake, single } }, taught) => [
  !taught && { id: single ? 'one' : brake.gloss ? 'called' : 'plain', note: single ? 'one' : control === 'speedset' ? 'called.set' : 'called', art: stick(single ? 'go' : 'brake'), look: 'tilt', color: single ? 'go' : 'brake', words: { power: power.name, off: power.zero, brake: brake.name, zero: brake.zero } },
  id === 'duty' ? { id: 'block', art: LAMP, color: 'brake', words: {} } : { id: 'watch', art: key('warn', 14, 18), color: 'call', words: {} },
  { id: 'down', art: stick('brake'), look: 'tilt', color: 'brake', words: { key: brake.name } },
  { id: 'ack', art: key('good', 14, 18), look: 'tap', color: 'call', words: { key: t('ctl.ack'), power: power.name, zero: power.zero } },
].filter((x) => x && (tips || !/^(watch|down)$/.test(x.id)) && !(id === 'duty' && x.id === 'down')).map((x) => ({ note: x.id, ...x }));   // 提示關著的，不教他看提示

/**
 * spot：從地圖半路接手，車在哪、多快（core/takeover.js）；jump：接不起來的理由，'skip'、'next'、'last'。
 * own：上手，教自己停車。lever：第一次用這種把手，{ names 把手的名字（controls.names()）, vehicle, keys 鍵盤（controls.letters()），實車給 null }。judge：第一次開實車或挑戰，{ id: 'real' 或 'duty', names, control 哪種把手, tips 提示開著嗎, tol 停準的範圍, system 號誌哪一種 }；兩個都有就分兩頁，先看把手。strict：實車的操作；bare：駕駛台上看不到速限的車。people：沿線會不會有人，沒有就不教鳴笛。train 是寫好的車次；from、to 是站名，這裡會照語言換；minutes、stops 是數字；frame 是剛才的畫面（圖片網址），沒有就用底色；back 有值才放「回列車視角」。朋友傳來的題目多 friend（朋友的成績）與 task（那一題）。
 * resume：開到一半中斷、從原地接著開，{ rolls 車在路上（不然是停在 from 這一站）, lite 畫質調低了 }；只說車停在哪，不再教怎麼開。
 * choice：'go'（按下的當下先呼叫 onGo）、'menu'、'back'，載入失敗之後按「再試一次」是 'retry'。
 */
export function openIntro({ own = false, lever = null, judge = null, strict = false, bare = false, train, from, spot, jump, to, minutes, stops, people = true, frame, back, friend, task, goal, aim, resume, onGo }) {
  document.documentElement.lang = lang;
  let pick, failed = false;
  const choice = new Promise((resolve) => { pick = resolve; });
  let turned = -1e9;                                       // 剛翻頁：連點兩下、按住 Enter 不會跳過第二頁
  const press = () => { if (performance.now() - turned < 400) return; if (more()) { turned = performance.now(); return turn(); } if (!failed) { onGo?.(); if (task) commit(task.board); } pick(failed ? 'retry' : 'go'); };
  const main = h('button', { type: 'button', class: 'dm-go', disabled: true, onclick: press, onkeydown: (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); } }, t('intro.wait'));
  const line = h('p', { class: 'di-line', role: 'status' });
  const pedal = ([id, art, on]) => ({ id, note: id, art, look: id === 'ease' ? id : on, color: on, words: { key: t(`pedal.${on}`) } });
  const wide = matchMedia('(min-width: 600px) and (min-height: 541px)').matches, keys = matchMedia('(hover: hover) and (pointer: fine)').matches;   // 跟 hud.css 收掉實車車速的條件一樣；有滑鼠的多半有鍵盤
  // 哪個鍵變快、哪個鍵變慢；實車照那支把手的方向，請他看按鍵說明
  const typed = ({ keys: k, names: { power, brake, single } }) => (k ? [single ? 'intro.keysOne' : 'intro.keysTwo', { w: k.power[0], s: k.power[1], up: k.brake[0], down: k.brake[1], power: power.name, brake: brake.name }] : ['intro.note.keys', { more: t('main.pause'), help: t('ctl.help') }]);
  const dial = wide && [bare ? 'intro.note.dial.bare' : 'intro.note.dial'], space = keys && ['intro.note.space'];
  // 每一頁：標題、步驟、下面幾句補充
  const pages = resume ? [{ title: 'intro.on', list: [], notes: [['intro.on.note'], resume.lite && ['intro.on.lite']] }] : [
    lever && { title: 'intro.lever', list: real(lever.names, lever.vehicle), notes: [strict ? !lever.names.single && ['intro.note.free', { zero: lever.names.brake.zero }] : ['intro.note.screen'], strict && !judge && dial, lever.names.way && ['intro.note.steam', { key: lever.names.way.name }], !lever.names.way && lever.names.indep && ['intro.note.loco', { key: lever.names.indep }], keys && typed(lever)] },
    judge && { title: `intro.${judge.id}`, list: judged(judge, lever), notes: judge.id === 'duty' ? [['intro.note.duty'], dial, space, ['intro.note.late']] : [['intro.note.stop', { d: judge.tol }], dial, space, judge.system !== 'none' && [/^(atp|sight)$/.test(judge.system) ? 'intro.note.green' : 'intro.note.code']] },
    !lever && !judge && { title: own ? 'intro.own' : 'intro.title', list: (own ? owned(arts()) : Object.entries(arts()).filter(([id]) => people || id !== 'horn').map(([id, art]) => [id, art, id])).map(pedal), notes: [['intro.note.sign'], own && ['intro.note.own'], keys && ['intro.note.rate']] },
  ].filter(Boolean);
  let page = 0;
  const more = () => page < pages.length - 1, title = t(pages[0].title);
  const step = ({ id, note, art, look, color, words }) => {
    const icon = h('span', { class: 'di-icon', 'data-step': look, 'data-color': color });
    icon.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${art}</svg>`;
    const text = (key) => t(key, words).match(/.+?(?:，|$)/g).map((s) => h('i', null, s.split(/([「“‘][^」”’]{1,12}[」”’])/).map((x, k) => (k % 2 ? h('em', null, x) : x))));   // 中文在逗號後面換行；引號裡是把手的名字，不拆開
    return h('li', null, icon, h('p', null, h('b', null, text(`intro.${id}`)), h('span', null, text(`intro.${note}.d`))));
  };
  // 朋友的題目：問到排名開放了沒才能出發。兩格一出現會把鈕往下推，再等一下，免得要按「回選單」的手指按到出發
  const race = friend && !friend.old && !resume && raceChoice(task), asked = race && looked().then(() => new Promise((done) => setTimeout(done, 400)));
  // 看說明的時候車在原地等：講清楚在哪、按下去用多快接著跑，很遠的話路上怎麼辦
  const far = (m) => (m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);
  const where = [
    resume && !resume.rolls && t('intro.on.left', { station: stationName(from) }),
    spot && t('intro.left', { station: stationName(spot.to), d: far(spot.left) }),
    spot && t(spot.kmh >= 10 ? 'intro.runs' : 'intro.starts', { v: Math.round(spot.kmh), go: t('menu.ready') }),
    spot?.far && t('intro.far', { fast: t('main.fast') }),
    jump && t(`intro.${jump}`, { station: stationName(to), d: 5 }),
  ].filter(Boolean);
  const h1 = h('h1'), steps = h('ol', { 'aria-label': t('intro.how') }), notes = h('div', { class: 'di-notes' });
  function fill() {
    const { title: id, list, notes: words } = pages[page];
    h1.textContent = t(id);
    steps.replaceChildren(...list.map(step));
    notes.replaceChildren(...words.filter(Boolean).map((x) => h('p', null, t(...x))));
  }
  const link = (value) => h('button', { type: 'button', onclick: () => pick(value) }, t(value === 'menu' && friend ? 'main.menu' : `intro.${value}`));
  const el = document.body.appendChild(h('div', { class: 'di', 'data-state': 'wait' },
    frame && h('div', { class: 'di-bg', style: `background-image:url("${frame}")` }),
    h('section', { role: 'dialog', 'aria-modal': 'true', 'aria-label': title, tabindex: '-1' },
      h('header', null, h1,
        h('p', { class: 'di-train-no' }, train),
        h('p', { class: 'di-route' }, h('b', null, spot ? t('intro.between', { a: stationName(spot.a), b: stationName(spot.b) }) : stationName(from)), h('span', null, h('i'), h('b', null, stationName(to)))),
        goal ? h('p', { class: 'di-about' }, h('b', null, goal[0]), h('br'), goal[1]) : h('p', { class: 'di-about' }, `${t('intro.about', { n: minutes })}・${t(stops === 1 ? 'intro.stop' : 'intro.stops', { n: stops })}`.replaceAll(' ', '\u00a0')), aim && h('p', { class: 'di-where' }, bits(aim)), where.map((words) => h('p', { class: 'di-where' }, words)), friend && friendLines(friend), race && sends(task)),
      !resume && sidewaysTip(), !resume && steps, notes,
      h('footer', null, race, line, main, h('div', { class: 'di-links' }, link('menu'), back && link('back'))))));
  el.querySelector('section').focus({ preventScroll: true });

  // 還有下一頁的時候，鈕就是「下一頁」，不用等沿線載好
  let label = null;
  const paint = () => { main.textContent = more() ? t('intro.more') : label ?? t('intro.wait'); main.disabled = !more() && !label; };
  function turn() { page++; fill(); paint(); el.querySelector('section').scrollTop = el.scrollTop = 0; }
  fill();
  paint();
  const set = (state, words, note) => {
    el.dataset.state = state;
    failed = state === 'fail';
    if (failed) page = pages.length - 1;
    label = words;
    paint();
    line.textContent = note;
    main.focus({ preventScroll: true });
  };
  return {
    choice, pick,
    text(words) { line.textContent = words; },
    async ready() { await asked; set('ready', t('menu.ready'), ''); },
    fail(words) { set('fail', t('main.retry'), words); },
    done() { el.classList.add('out'); setTimeout(() => el.remove(), 400); },
  };
}
