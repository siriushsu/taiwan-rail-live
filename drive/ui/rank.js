// 兩個排行榜（今日任務、本週挑戰）的名次、榜單、代號，還有跟朋友比：選單、開場頁與成績頁插進去的幾塊。網路與本機紀錄在 core/rank.js。
import { t, pickText, stationName } from '../i18n/index.js';
import { h, bits, seconds, dateText } from './menu.js';
import { CREW, agree, alone, choose, onLook, open, ownOn, placeOn, reroll, settled, table, tag, visible } from '../core/rank.js';
import { isWeek, later, worth } from '../core/weekly.js';
import CREWS from '../data/crews.js';

// 先放好藏起來的元件，問到開放了再補上，不必整頁重畫
const slots = new Map();
function slot(el, draw) { slots.set(el, draw); draw(el); return el; }
onLook(() => { for (const [el, draw] of slots) if (el.isConnected) draw(el); else slots.delete(el); });
function line(props, words) {
  return slot(h('p', { hidden: true, ...props }), (el) => { const kids = words(); el.hidden = !kids; el.replaceChildren(...(kids || []).filter(Boolean)); });
}
/** 只有開放了才看得到 */
export const whenOpen = (el) => slot(el, () => { el.hidden = !open(); });

const crew = (n) => t('board.crew', { w: pickText(CREWS[Math.floor(n / 1000)] ?? CREWS[0]), n: n % 1000 });
const metres = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(2)} km`);
/** 成績怎麼寫：0.35 秒、12.34 km、3 班・12.34 km */
export function scoreText(kind, score) {
  const { gap, far, pass } = worth(kind, score);
  return kind === 'gap' ? t('board.sec', { s: seconds(gap) }) : kind === 'far' ? metres(far) : t('board.let', { k: pass, d: metres(far) });
}
// 從 from 進步到 to 差在哪：[文字鍵的尾巴, 填進去的]
function step(kind, from, to) {
  const a = worth(kind, from), b = worth(kind, to);
  return kind === 'gap' ? ['', { s: seconds(from - to) }] : b.pass > a.pass ? ['.pass', { k: b.pass }] : ['.far', { d: metres(b.far - a.far) }];
}
const per = (key, board) => (isWeek(board) ? `${key}.week` : key);

// 手機記的最好一次（gap）比送出去的還好，就說清楚名次用哪個算
const sent = (key, { of, best }, gap) => of >= CREW && gap < best && h('small', null, t(key, { s: seconds(best) }));

/** 出發頁那段說明：看得到名次時多一句怎麼排 */
export const explain = (task) => slot(h('p', { class: 'dm-brief' }), (el) => { el.textContent = t(isWeek(task.board) ? `week.same.${task.kind}` : visible(task) ? 'rank.same' : 'today.same'); });
/** 這個榜現在第幾名；還沒開過就沒有 */
export const todayLine = (task, gap) => line({ class: 'dm-best' }, () => {
  const d = visible(task) && placeOn(task.board);
  return d && [...bits(d.of >= CREW ? t('rank.line', { n: d.rank, of: d.of }) : d.nth ? t(per('rank.nth', task.board), { n: d.nth }) : t(per('rank.some', task.board), { n: d.of })), sent('rank.sent', d, gap)];
});
/** 上一期（昨天、上週）的榜 */
export const before = (board) => (isWeek(board) ? `w${later(board.slice(1), -1)}` : new Date(Date.parse(board) - 864e5).toISOString().slice(0, 10));
export const yesterdayLine = (task) => line({ class: 'dm-best' }, () => {
  const board = before(task.board), d = visible(task) && placeOn(board);
  return d && d.of >= CREW && bits(t(`${isWeek(board) ? 'rank.lastweek' : 'rank.yesterday'}${settled(board) ? '' : '.now'}`, { n: d.rank, of: d.of }));
});
/** 本週挑戰：這台裝置最好的一次 */
export const weekBest = (task) => { const own = ownOn(task.board); return own !== null && h('p', { class: 'dm-best' }, bits(t('week.mine', { s: scoreText(task.kind, own) }))); };
/** 我的紀錄，某一天的名次 */
export const dayPlace = (date, gap) => line({}, () => {
  const d = placeOn(date);
  return d && [...bits(d.of >= CREW ? t('rank.place', { n: d.rank }) : d.nth ? t('rank.nth.day', { n: d.nth }) : t('rank.some.day', { n: d.of })), sent('rank.sent.day', d, gap)];
});

const sending = (task) => bits(t(per('rank.sends', task.board), { name: crew(tag()) })).filter(Boolean);
/** 算名次會送出什麼：橫拿的手機寫在捲動的內容裡，其他寫在兩格下面 */
export const sends = (task) => slot(h('p', { class: 'dm-note dm-sends' }), (el) => { el.hidden = !visible(task); if (!el.hidden) el.replaceChildren(...sending(task)); });
/** 「算名次」「只自己看」兩格選一，下面寫會送出什麼 */
export function raceChoice(task) {
  const { board } = task, note = h('p', { class: 'dm-note' });
  let mine = alone();
  const buttons = [false, true].map((only) => h('button', { type: 'button', 'aria-pressed': String(mine === only), 'data-alone': String(only), onclick: () => {
    mine = only;
    for (const b of buttons) b.ariaPressed = String(b.dataset.alone === String(only));
    choose(board, only);
  } }, t(only ? 'rank.alone' : 'rank.join')));
  return slot(h('fieldset', { class: 'dm-race', 'aria-label': t('rank.ask') }, h('div', { class: 'dm-seg' }, buttons), note),
    (el) => { el.hidden = !visible(task); if (!el.hidden) { agree(board, mine); note.replaceChildren(...(mine ? [t('rank.unlisted')] : sending(task))); } });
}

// 句子裡的數字放大
function big(key, n) {
  const [before, after] = t(key, { n: '\n' }).split('\n');
  return h('h2', null, before, h('b', null, String(n)), after);
}
const say = (key, vars) => h('p', null, bits(t(key, vars)));
function result({ rank, of, best, mine, next, top, nth, better }, gap, { kind, board }) {
  const few = of < CREW, tenth = Math.ceil(top * 10 - 1e-9), first = kind === 'gap' ? 'rank.first' : `rank.first.${kind}`;
  const ahead = () => { const [tail, vars] = step(kind, best, best - next.gap); return say(`rank.next${tail}`, { ...vars, n: next.n }); };
  const gain = () => { const [tail, vars] = step(kind, mine + better, mine); return say(`rank.better${tail}`, tail === '.pass' ? { k: vars.k - worth(kind, mine + better).pass } : vars); };
  const more = [
    !few && (rank === 1 ? say(first) : next && ahead()),
    !few && gap < best ? say('rank.sent', { s: seconds(best) }) : best < mine ? !few && say('rank.best', { s: scoreText(kind, best) }) : better > 0 && gain(),
  ].filter(Boolean);
  return [few ? nth ? big(per('rank.nth', board), nth) : big(per('rank.some', board), of) : big('rank.place', rank), !few && say(rank === 1 || tenth > 5 ? 'rank.of' : 'rank.of.top', { of, top: t(`rank.top.${tenth}`) }),
    more.length > 0 && h('div', null, more)].filter(Boolean);
}
const failed = (error) => [say(/^(late|odd)$/.test(error) ? `rank.${error}` : matchMedia('(pointer: coarse)').matches ? 'rank.net' : 'rank.net.pc')];
/** 成績頁的名次硬票。answer 是 core/rank.js 的 finish()，gap 是這支手機最好的一次，see 是按了「看榜單」。底下墊一份看不見的、字最多的，算好換上時下面的內容不會跳 */
export function ticket(answer, gap, task, see) {
  const least = task.kind === 'gap' ? 888 : 5e8, room = result({ rank: 888, of: 888, best: least, mine: least + 1, next: { gap: 888, n: 888 }, top: 0.2 }, 0, task), live = h('div', { role: 'status', 'aria-atomic': 'true' }, say('rank.wait'));
  const go = () => h('button', { type: 'button', class: 'dm-back', 'data-result': 'board', onclick: see }, t('board.see'));
  const el = h('section', { class: 'dm-hard dm-rank' }, h('div', { 'aria-hidden': 'true', inert: true }, room, go()), live);
  answer.catch(() => ({ error: 'net' })).then((r) => (r.error === 'alone' ? el.remove() : live.replaceChildren(...(r.error ? failed(r.error) : result(r, gap, task)), ...(r.error && r.error !== 'late' ? [] : [go()]))));
  return el;
}

/** 榜單：前 20 名，自己在後面就接著列前一名、自己、後一名，最後說再進步多少能往前 */
export function boardList({ board, kind }) {
  const el = h('section', { class: 'rk-list' }, h('p', { class: 'dm-status', role: 'status' }, t('menu.loading')));
  table(board).then(({ error, rows, of }) => {
    if (error || !rows) return el.replaceChildren(h('p', { class: 'dm-status' }, t('board.lost')));
    if (!rows.length) return el.replaceChildren(h('p', { class: 'dm-status' }, t('board.empty')));
    const at = rows.findIndex((r) => r.me), me = rows[at], prev = me && rows.findLast((r, i) => i < at && r.rank < me.rank);
    const [tail, vars] = prev ? step(kind, me.score, prev.score - (kind === 'gap' || worth(kind, prev.score).pass === worth(kind, me.score).pass ? 1 : 0)) : [];
    el.replaceChildren(h('h2', null, t('board.top', { n: 20 }), h('small', null, t('board.of', { n: of }))),
      h('ol', null, rows.map((r, i) => h('li', { ...(r.me && { class: 'me', 'aria-current': 'true' }), ...(i === 20 && { 'data-far': '' }) }, h('b', null, String(r.rank)), h('span', null, crew(r.tag), r.me && t('board.you')), h('em', null, scoreText(kind, r.score))))),
      ...(me && !settled(board) ? [h('p', { class: 'rk-next' }, bits(prev ? t(`rank.next${tail}`, { ...vars, n: me.rank - prev.rank }) : t(kind === 'gap' ? 'rank.first' : `rank.first.${kind}`)))] : []));
  });
  return el;
}
/** 我的代號，可以重抽 */
export function crewCard() {
  const name = h('strong'), note = h('p', { class: 'dm-note' }, t('board.alone')), el = h('section', { class: 'rk-name' }, h('p', null, h('small', null, t('board.name')), name), h('button', { type: 'button', class: 'dm-back', onclick: reroll }, t('board.redraw')), note);
  return slot(el, () => { name.textContent = crew(tag()); note.hidden = !alone(); });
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
