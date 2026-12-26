// 今日任務的名次、跟朋友比：選單、開場頁與成績頁插進去的幾塊。網路與本機紀錄在 core/rank.js。
import { t, pickText, stationName } from '../i18n/index.js';
import { h, bits, seconds, dateText } from './menu.js';
import { CREW, agree, alone, choose, onLook, placeOn, settled, visible } from '../core/rank.js';

// 先放好藏起來的元件，問到開放了再補上，不必整頁重畫
const slots = new Map();
function slot(el, draw) { slots.set(el, draw); draw(el); return el; }
onLook(() => { for (const [el, draw] of slots) if (el.isConnected) draw(el); else slots.delete(el); });
function line(props, words) {
  return slot(h('p', { hidden: true, ...props }), (el) => { const kids = words(); el.hidden = !kids; el.replaceChildren(...(kids || []).filter(Boolean)); });
}
// 手機記的最好一次（gap）比送出去的還好，就說清楚名次用哪個算
const sent = (key, { of, best }, gap) => of >= CREW && gap < best && h('small', null, t(key, { s: seconds(best) }));

/** 出發頁那段說明：看得到名次時多一句怎麼排 */
export const explain = (task) => slot(h('p', { class: 'dm-brief' }), (el) => { el.textContent = t(visible(task) ? 'rank.same' : 'today.same'); });
/** 今天第幾名；還沒開過就沒有 */
export const todayLine = (task, gap) => line({ class: 'dm-best' }, () => {
  const d = visible(task) && placeOn(task.config.date);
  return d && [...bits(d.of >= CREW ? t('rank.line', { n: d.rank, of: d.of }) : d.nth ? t('rank.nth', { n: d.nth }) : t('rank.some', { n: d.of })), sent('rank.sent', d, gap)];
});
export const yesterdayLine = (task) => line({ class: 'dm-best' }, () => {
  const date = new Date(Date.parse(task.config.date) - 864e5).toISOString().slice(0, 10), d = visible(task) && placeOn(date);
  return d && d.of >= CREW && bits(t(settled(date) ? 'rank.yesterday' : 'rank.yesterday.now', { n: d.rank, of: d.of }));
});
/** 我的紀錄，某一天的名次 */
export const dayPlace = (date, gap) => line({}, () => {
  const d = placeOn(date);
  return d && [...bits(d.of >= CREW ? t('rank.place', { n: d.rank }) : d.nth ? t('rank.nth.day', { n: d.nth }) : t('rank.some.day', { n: d.of })), sent('rank.sent.day', d, gap)];
});

/** 算名次會送出什麼：橫拿的手機寫在捲動的內容裡，其他寫在兩格下面 */
export const sends = (task) => slot(h('p', { class: 'dm-note dm-sends' }, t('rank.sends')), (el) => { el.hidden = !visible(task); });
/** 「算名次」「只自己看」兩格選一，下面寫會送出什麼 */
export function raceChoice(task) {
  const { date } = task.config;
  let mine = alone();
  const buttons = [false, true].map((only) => h('button', { type: 'button', 'aria-pressed': String(mine === only), 'data-alone': String(only), onclick: () => {
    mine = only;
    for (const b of buttons) b.ariaPressed = String(b.dataset.alone === String(only));
    choose(date, only);
  } }, t(only ? 'rank.alone' : 'rank.join')));
  return slot(h('fieldset', { class: 'dm-race', 'aria-label': t('rank.ask') }, h('div', { class: 'dm-seg' }, buttons), h('p', { class: 'dm-note' }, t('rank.sends'))),
    (el) => { el.hidden = !visible(task); if (!el.hidden) agree(date, mine); });
}

// 句子裡的數字放大
function big(key, n) {
  const [before, after] = t(key, { n: '\n' }).split('\n');
  return h('h2', null, before, h('b', null, String(n)), after);
}
const say = (key, vars) => h('p', null, bits(t(key, vars)));
function result({ rank, of, best, mine, next, top, nth, better }, gap) {
  const few = of < CREW, tenth = Math.ceil(top * 10 - 1e-9);
  const more = [
    !few && (rank === 1 ? say('rank.first') : next && say('rank.next', { s: seconds(next.gap), n: next.n })),
    !few && gap < best ? say('rank.sent', { s: seconds(best) }) : best < mine ? !few && say('rank.best', { s: seconds(best) }) : better > 0 && say('rank.better', { s: seconds(better) }),
  ].filter(Boolean);
  return [few ? nth ? big('rank.nth', nth) : big('rank.some', of) : big('rank.place', rank), !few && say(rank === 1 || tenth > 5 ? 'rank.of' : 'rank.of.top', { of, top: t(`rank.top.${tenth}`) }),
    more.length > 0 && h('div', null, more)].filter(Boolean);
}
const failed = (error) => [say(error === 'late' ? 'rank.late' : matchMedia('(pointer: coarse)').matches ? 'rank.net' : 'rank.net.pc')];
/** 成績頁的名次硬票。answer 是 core/rank.js 的 finish()，gap 是這支手機今天最好的一次。底下墊一份看不見的、字最多的，算好換上時下面的內容不會跳 */
export function ticket(answer, gap) {
  const room = result({ rank: 888, of: 888, best: 888, mine: 889, next: { gap: 888, n: 888 }, top: 0.2 }, 0), live = h('div', { role: 'status', 'aria-atomic': 'true' }, say('rank.wait'));
  const el = h('section', { class: 'dm-hard dm-rank' }, h('div', { 'aria-hidden': 'true' }, room), live);
  answer.catch(() => ({ error: 'net' })).then((r) => (r.error === 'alone' ? el.remove() : live.replaceChildren(...(r.error ? failed(r.error) : result(r, gap)))));
  return el;
}

/** 朋友的成績：開場頁一行，隔天才打開的多一行小字 */
export const friendLines = ({ gap, n, old, date }) => [h('p', { class: 'dm-foe' }, t('friend.gap', { n, s: seconds(gap) })), old && h('p', { class: 'dm-note' }, bits(t('friend.old', { date: dateText(date) })))];
/** 開完跟朋友比 */
export const versus = (gap, friend) => h('p', { class: 'dm-foe' }, bits(t(gap < friend.gap ? 'friend.won' : gap > friend.gap ? 'friend.lost' : 'friend.tie', { s: seconds(gap), d: seconds(Math.abs(gap - friend.gap)) })));
/** 傳給朋友比：連結帶這一題的日期與我差幾秒 */
export const duel = (gap, { date, n, train, from, to }) => ({
  label: 'friend.send', url: `https://railisland.tw/drive/?daily=${date}&gap=${gap}`,
  text: t('friend.text', { train: pickText(train), from: stationName(from), to: stationName(to), n, s: seconds(gap) }),
});
