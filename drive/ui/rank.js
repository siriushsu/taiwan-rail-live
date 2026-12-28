// 兩個排行榜（今日任務、本週挑戰）的名次、榜單、代號，還有跟朋友比：選單、開場頁與成績頁插進去的幾塊。網路與本機紀錄在 core/rank.js。
import { t, pickText, stationName } from '../i18n/index.js';
import { h, bits, seconds, dateText, inside } from './menu.js';
import { agree, alone, choose, claim, draw, held, onLook, open, owed, ownOn, parcel, placeOn, rename, settled, table, tag, visible, winning } from '../core/rank.js';
import { account, listen, ready, token } from '../core/account.js';
import { signHere } from './account.js';
import { inApp, onIOS } from '../core/app.js';
import { CREW, HARD, PRIZES, boardsOf, dateOf, endOf, isWeek, later, monday, prize, topic, worth } from '../core/weekly.js';
import CREWS from '../data/crews.js';

// 先放好藏起來的元件，問到開放了再補上，不必整頁重畫
const slots = new Map();
function slot(el, draw) { slots.set(el, draw); draw(el); return el; }
onLook(() => { for (const [el, draw] of slots) if (el.isConnected) draw(el); else slots.delete(el); });
// 登入的進度變了也要重畫的
const doors = new Map();
const door = (el, draw) => { doors.set(el, draw); return slot(el, draw); };
listen(() => { for (const [el, draw] of doors) if (el.isConnected) draw(el); else doors.delete(el); });
function line(props, words) {
  return slot(h('p', { hidden: true, ...props }), (el) => { const kids = words(); el.hidden = !kids; el.replaceChildren(...(kids || []).filter(Boolean)); });
}
/** 只有開放了才看得到 */
export const whenOpen = (el) => slot(el, () => { el.hidden = !open(); });

const crew = (n) => t('board.crew', { w: pickText(CREWS[Math.floor(n / 1000)] ?? CREWS[0]), n: n % 1000 });
const metres = (m) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(2)} km`);
/** 拉把手的比法：停準寫公分，準點寫秒，比快寫幾分幾秒 */
export function amount(kind, n, live) {
  if (kind === 'stop') return n < 100 ? t('board.cm', { n }) : t('board.m', { n: (n / 100).toFixed(2) });
  if (kind === 'time') return t('board.sec', { s: (n / 10).toFixed(1) });
  return `${Math.floor(n / 600)}:${live ? String(Math.floor(n % 600 / 10)).padStart(2, '0') : (n % 600 / 10).toFixed(1).padStart(4, '0')}`;
}
/** 差多少：比快的也寫秒 */
const less = (kind, n) => amount(kind === 'stop' ? 'stop' : 'time', n);
/** 成績怎麼寫：0.35 秒、35 公分、4:12.3、12.34 km、3 班・12.34 km */
export function scoreText(kind, score) {
  if (HARD.test(kind)) return amount(kind, score);
  const { gap, far, pass } = worth(kind, score);
  return kind === 'gap' ? t('board.sec', { s: seconds(gap) }) : kind === 'far' ? metres(far) : t('board.let', { k: pass, d: metres(far) });
}
// 從 from 進步到 to 差在哪：[文字鍵的尾巴, 填進去的]
function step(kind, from, to) {
  if (HARD.test(kind)) return ['.d', { d: less(kind, from - to) }];
  const a = worth(kind, from), b = worth(kind, to);
  return kind === 'gap' ? ['', { s: seconds(from - to) }] : b.pass > a.pass ? ['.pass', { k: b.pass }] : ['.far', { d: metres(b.far - a.far) }];
}
const top = (kind) => (kind === 'gap' ? 'rank.first' : HARD.test(kind) ? 'rank.first.d' : `rank.first.${kind}`);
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
/** 昨天的榜，或 n 週之後的同一題；那週沒有就是 undefined */
export const before = (date) => new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);
export function shift(board, n) { const to = boardsOf(later(dateOf(board), n)); return to[boardsOf(dateOf(board)).indexOf(board)] ?? to[0]; }
export const yesterdayLine = (task) => line({ class: 'dm-best' }, () => {
  const board = isWeek(task.board) ? null : before(task.board), d = board && visible(task) && placeOn(board);
  return d && d.of >= CREW && bits(t(`rank.yesterday${settled(board) ? '' : '.now'}`, { n: d.rank, of: d.of }));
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
function result({ rank, of, best, mine, next, top: part, nth, better }, gap, { kind, board }) {
  const few = of < CREW, tenth = Math.ceil(part * 10 - 1e-9), first = top(kind);
  const ahead = () => { const [tail, vars] = step(kind, best, best - next.gap); return say(`rank.next${tail}`, { ...vars, n: next.n }); };
  const gain = () => { const [tail, vars] = step(kind, mine + better, mine); return say(`rank.better${tail}`, tail === '.pass' ? { k: vars.k - worth(kind, mine + better).pass } : vars); };
  const more = [
    !few && best > 0 && prize(board, rank) > 0 && say('week.win', { n: prize(board, rank) }),
    !few && (rank === 1 ? say(first) : next && ahead()),
    !few && Number.isFinite(gap) && gap < best ? say('rank.sent', { s: seconds(best) }) : best < mine ? !few && say('rank.best', { s: scoreText(kind, best) }) : better > 0 && gain(),
  ].filter(Boolean);
  return [few ? nth ? big(per('rank.nth', board), nth) : big(per('rank.some', board), of) : big('rank.place', rank), !few && say(rank === 1 || tenth > 5 ? 'rank.of' : 'rank.of.top', { of, top: t(`rank.top.${tenth}`) }),
    more.length > 0 && h('div', null, more)].filter(Boolean);
}
// 進前十名：獎牌、恭喜、撒紙花。這趟沒有比之前好的不再恭喜一次
const cheers = ({ rank, of, best, mine }) => (rank <= 10 && of > 1 && mine <= best ? (rank === 1 ? 1 : rank <= 3 ? 3 : 10) : 0);
const METAL = ['', 'gold', 'silver', 'bronze'];
function medal(rank) {
  const el = h('span', { class: 'rk-medal', 'data-metal': METAL[rank] ?? 'plain', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 64 76"><path d="M17 2h12l7 22H24zM47 2H35l-7 22h12z"/><circle cx="32" cy="47" r="25"/><circle cx="32" cy="47" r="19"/><text x="32" y="47">${rank}</text></svg>`;
  return el;
}
function paper() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const el = document.body.appendChild(h('div', { class: 'rk-paper', 'aria-hidden': 'true' }, Array.from({ length: 44 }, (_, i) => h('i', { style: `--x:${Math.round(Math.random() * 100)}vw;--d:${(Math.random() * 0.7).toFixed(2)}s;--t:${(1.8 + Math.random() * 1.4).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg;--s:${Math.round(Math.random() * 120 - 60)}px`, 'data-c': String(i % 4) }))));
  setTimeout(() => el.remove(), 4200);
}
const failed = (error) => [say(/^(late|odd)$/.test(error) ? `rank.${error}` : matchMedia('(pointer: coarse)').matches ? 'rank.net' : 'rank.net.pc')];
/** 成績頁的名次硬票。answer 是 core/rank.js 的 finish()，gap 是這支手機最好的一次，see 是按了「看榜單」。底下墊一份看不見的、字最多的，算好換上時下面的內容不會跳 */
export function ticket(answer, gap, task, see) {
  const least = task.kind === 'gap' ? 888 : HARD.test(task.kind) ? 8888 : 5e8, room = result({ rank: 888, of: 888, best: least, mine: least + 1, next: { gap: 888, n: 888 }, top: 0.2 }, 0, task), live = h('div', { role: 'status', 'aria-atomic': 'true' }, say('rank.wait'));
  const go = () => h('button', { type: 'button', class: 'dm-back', 'data-result': 'board', onclick: see }, t('board.see'));
  const el = h('section', { class: 'dm-hard dm-rank' }, h('div', { 'aria-hidden': 'true', inert: true }, room, go()), live);
  answer.catch(() => ({ error: 'net' })).then((r) => {
    if (r.error === 'alone') return el.remove();
    const joy = r.error ? 0 : cheers(r);
    if (joy) el.dataset.cheer = String(joy);
    live.replaceChildren(...(joy ? [medal(r.rank), h('p', { class: 'rk-cheer' }, t(`rank.cheer.${joy}`))] : []), ...(r.error ? failed(r.error) : result(r, gap, task)), ...(r.error ? [] : [holdBox(task.board)]), ...(r.error && r.error !== 'late' ? [] : [go()]));
    if (joy) paper();
  });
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
      ...(me && !settled(board) ? [h('p', { class: 'rk-next' }, bits(prev ? t(`rank.next${tail}`, { ...vars, n: me.rank - prev.rank }) : t(top(kind))))] : []));
  });
  return el;
}
// ── 前十名先登入 ──
let asking = null;                                         // 按了登入的是哪一塊：榜的名字，或 'back'
// 先載好登入的程式再換上 Google、Apple 兩顆鈕：登入視窗要在按下去的那一刻打開
const enter = (key, word, look = 'dm-go') => h('button', { type: 'button', class: look, onclick: async (e) => { e.currentTarget.disabled = true; asking = key; await ready(); for (const [el, draw] of doors) if (el.isConnected) draw(el); } }, t(word));
/** 網址帶著成績，換到 Safari 或 Chrome。LINE 與 Android 有辦法直接跳過去，其他只能自己貼 */
function out(board, app) {
  const url = new URL('/drive/', location.origin), note = h('p', { class: 'dm-note', role: 'status' });
  url.searchParams.set('keep', parcel(board));
  const copy = (look) => h('button', { type: 'button', class: look, onclick: () => navigator.clipboard.writeText(url.href).then(() => { note.textContent = t('hold.copied'); }, () => { note.textContent = url.href; }) }, t('hold.copy'));
  const away = app === 'LINE' ? `${url.href}&openExternalBrowser=1` : /Android/i.test(navigator.userAgent) ? `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=https;action=android.intent.action.VIEW;end` : null;
  return [away && h('button', { type: 'button', class: 'dm-go', onclick: () => { top.location.href = away; } }, t('hold.open')), copy(away ? 'dm-back' : 'dm-go'), note];
}
/** 前十名、還沒到領的時候：請他登入，把成績記在帳號底下 */
export const holdBox = (board) => door(h('div', { class: 'rk-hold', role: 'status' }), (el) => {
  const app = inside(), at = held(board);
  el.hidden = !winning(board);
  if (el.hidden) return el.replaceChildren();
  const why = () => h('p', null, bits(t('hold.why', { d: endOf(board).slice(5).split('-').map(Number).join('/') })));
  el.replaceChildren(...(at ? [h('p', null, bits(t(`hold.${at}`)))]
    : app !== null ? [why(), h('p', { class: 'dm-note' }, bits(t('hold.out'))), ...out(board, app)]
    : inApp || asking === board && account.loaded ? signHere(app, bits(t('hold.why', { d: endOf(board).slice(5).split('-').map(Number).join('/') })))
    : [why(), asking === board && account.down && h('p', { class: 'dm-oops', role: 'alert' }, bits(t('account.down'))), enter(board, 'hold.go')]).filter(Boolean));
});
/** 換了裝置的人從這裡登入，領之前記在帳號底下的。app 同 dues */
export const comeBack = (app, today) => door(h('section', { class: 'rk-back' }), (el) => {
  el.hidden = !!account.user || app !== null && !inApp || !open() || owed().length > 0 || !prize(boardsOf(later(monday(today), -1))[0] ?? '', 1);
  if (el.hidden) return el.replaceChildren();
  const now = asking === 'back' && account.loaded;         // 還沒按之前只是一行小字加一顆小鈕，不跟「開這一題」搶
  el.dataset.small = String(!now);
  el.replaceChildren(...(now || inApp ? signHere(app, bits(t('hold.back'))) : [h('p', { class: 'dm-note' }, bits(t('hold.back'))), enter('back', 'hold.in', 'dm-back')]));
});
/** 前十名送幾點 */
export const prizes = () => h('p', { class: 'dm-note rk-prize' }, bits(t('week.prize', { a: PRIZES[0], b: PRIZES[1], c: PRIZES[3] })), onIOS && h('span', { class: 'rk-host' }, bits(t('week.host'))));
/** 還沒領的點數，一個榜一張。app：在別的 App 裡打開時是那個 App 的名字，不是就 null */
let got = { n: 0, at: 0 };                                  // 剛領到幾點：登入會讓整頁重畫，記在外面才留得住
export const dues = (app) => slot(h('section', { class: 'rk-dues' }), (el) => {
  const list = owed(), fresh = Date.now() - got.at < 6e4;
  el.hidden = !list.length && !fresh;
  el.replaceChildren(...[fresh && h('p', { class: 'dm-line rk-got', role: 'status' }, t('week.got', { n: got.n })), ...list.map(({ board, rank, points }) => {
    const note = h('div', { class: 'dm-note', role: 'status' }), button = h('button', { type: 'button', class: 'dm-go', onclick: take }, t('week.claim', { n: points }));
    async function take() {
      button.disabled = true;
      try {
        if (!inApp && !account.loaded) await ready();
        if (!account.user) { button.disabled = false; return note.replaceChildren(...signHere(app, t('week.sign'), take)); }
        const r = await claim(board, await token(), (n) => { got = { n: n + (Date.now() - got.at < 6e4 ? got.n : 0), at: Date.now() }; });
        if (r.error) throw new Error(r.error);
      } catch (e) { note.textContent = t(`week.no.${/^(app|taken|none|login)$/.test(e.message) ? e.message : 'net'}`); button.disabled = false; }
    }
    return h('div', { class: 'dm-line rk-due' }, h('p', null, bits(t('week.due', { d: dateOf(board).slice(5).split('-').map(Number).join('/'), t: t(`week.t.${topic(board).kind}`), n: rank }))), button, note);
  })].filter(Boolean));
});
/** 首頁排行榜那顆鈕下面的小字：有點數可領就說 */
export const homeNote = () => slot(h('small'), (el) => { el.textContent = t(owed().length ? 'board.home.due' : 'board.home'); });
/** 我的代號：挑一個詞、填號碼，或隨機抽。不收別的字，榜上就不會有不雅的名字 */
export function crewCard() {
  const name = h('strong'), note = h('p', { class: 'dm-note' }, t('board.alone')), save = h('button', { class: 'dm-go' }, t('board.use'));
  const word = h('select', { onchange: () => show() }, CREWS.map((w, i) => h('option', { value: String(i) }, pickText(w))));
  const tidy = () => { num.value = num.value.normalize('NFKC').replace(/\D|^0+/g, ''); show(); };
  const num = h('input', { type: 'text', inputmode: 'numeric', maxlength: '3', autocomplete: 'off', oninput: (e) => { if (!e.isComposing) tidy(); }, oncompositionend: tidy });
  const form = h('form', { hidden: true, onsubmit: (e) => { e.preventDefault(); if (num.value) { open(false); rename(word.value * 1000 + +num.value); } } },
    h('label', null, h('span', null, t('board.word')), word), h('label', null, h('span', null, t('board.num')), num),
    h('div', null, h('button', { type: 'button', class: 'dm-back', onclick: () => fill(draw()) }, t('board.draw')), save));
  const change = h('button', { type: 'button', class: 'dm-back', 'aria-expanded': 'false', onclick: () => { open(form.hidden); show(); } });
  // 開著的時候上面的名字就是預覽
  const show = () => { name.textContent = form.hidden ? crew(tag()) : t('board.crew', { w: pickText(CREWS[word.value]), n: num.value }); save.disabled = !num.value; };
  const fill = (n) => { word.value = String(Math.floor(n / 1000)); num.value = String(n % 1000); show(); };
  const open = (yes) => { form.hidden = !yes; change.ariaExpanded = String(yes); change.textContent = t(yes ? 'board.keep' : 'board.rename'); if (yes) fill(tag()); else change.focus({ preventScroll: true }); };
  const el = h('section', { class: 'rk-name' }, h('p', null, h('small', null, t('board.name')), name), change, form, note);
  change.textContent = t('board.rename');
  return slot(el, () => { show(); note.hidden = !alone(); });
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
