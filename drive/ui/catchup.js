// 追回誤點的畫面：挑一班誤點中的車、出發前、開車中的那一條、對答案。
import { t, pickText, stationName } from '../i18n/index.js';
import { h, bits, dateText, ends, nameBits, picture, prize, praise } from './menu.js';
import { fmtSpan } from './hud.js';
import { cardBox } from './card.js';
import { createRadio, heldList } from './duty.js';
import { musicButton } from './music.js';
import { onBack } from '../core/app.js';
import { EVEN, createTally, listCatchups, outcome } from '../core/catchup.js';

const minutes = (sec) => Math.max(1, Math.round(sec / 60));
const pad = (x) => String(Math.floor(x)).padStart(2, '0');
const clock = (sec, secs) => [sec / 3600 % 24, sec / 60 % 60, ...(secs ? [sec % 60] : [])].map(pad).join(':');
const span = (sec) => fmtSpan(Math.max(0, Math.round(sec)));
const howLate = (sec) => (sec < 30 ? t('catchup.late.on') : t('catchup.late.d', { d: span(sec) }));
const around = (sec) => (sec < 60 ? t('catchup.moment') : t('catchup.around', { n: Math.round(sec / 60) })).replaceAll(' ', '\u00a0');

const fromOf = (c) => c.service.legs.find((l) => l.dirId === c.dirId && l.legIndex === c.fromStop).from;
const goalOf = ({ goal }) => (goal.even ? t('catchup.can') : t('catchup.part', { d: span(goal.sec) }));
/** 到終點站最晚幾點才算達成 */
const limit = ({ goal, due, late }) => due + late - goal.sec;
const lasts = (c) => t('intro.about', { n: minutes(limit(c) - c.begin) });
const waitOf = (w) => t(`catchup.wait.${w.why}`, { no: w.who ?? '' });
const placeOf = (w) => t(w.near ? 'catchup.near' : 'catchup.before', { name: stationName(w.at) });
const holdOf = (w) => t('catchup.hold', { at: placeOf(w), what: waitOf(w).replace(/^[A-Z]/, (x) => x.toLowerCase()), d: around(w.stay) });
const aimOf = ({ goal }) => (goal.even ? t('catchup.brief.even', { to: stationName(goal.to) }) : t('catchup.brief.part', { to: stationName(goal.to), d: span(goal.sec) }));

// ── 挑一班 ──────────────────────────────────────────────
const KEEP = 180e3;                                        // 找過的清單留多久，從出發前那一頁返回不必再找
let found = null;                                          // { at, snap, list }
/** byId(代號) 是車款，open(代號) 手上有沒有，need(車) 還差什麼；pick(題目) 選了、lock(車) 點到還沒拿到的、recall() 看上一趟的真車。book 是累計 */
export function catchupList({ byId, open, need, lock, pick, recall, book }) {
  const list = h('div', { class: 'cu-list' }), say = h('b'), when = h('span'), again = h('button', { type: 'button', class: 'dm-back', onclick: () => search() }, t('catchup.refresh'));
  const bar = h('div', { class: 'cu-now' }, h('p', null, say, when), again), { runs, sec, even, last } = book;
  const row = (c) => {
    const { service: s, catchup: q } = c, v = byId(c.vehicleId), mine = open(v.id);
    return h('button', { type: 'button', class: 'cu-row', 'data-no': s.no, onclick: () => (mine ? pick(c) : lock(v)) }, picture(v),
      h('div', null, h('p', { class: 'cu-no' }, `${pickText(s.type)} ${t('catchup.no', { no: s.no })}`), ends(fromOf(c), q.goal.to),
        h('p', { class: 'cu-goal', 'data-even': q.goal.even || null }, `${goalOf(q)}・${lasts(q)}`),
        q.waits.length > 0 && h('p', { class: 'dm-tags' }, q.waits.map((w) => h('span', null, waitOf(w)))),
        !mine && h('p', { class: 'dm-meta' }, nameBits(v), ' ', need(v))),
      h('p', { class: 'cu-late' }, h('span', null, t('catchup.late')), h('b', null, minutes(q.late)), h('span', null, t('catchup.min'))));
  };
  function show({ snap, list: all }) {
    const day = `${dateText(snap.date)} ${clock(snap.sec)}`;
    say.textContent = t(snap.old ? 'catchup.old' : 'catchup.now', { d: day });
    when.textContent = snap.old ? '' : t('catchup.at', { c: clock(snap.sec) });
    again.disabled = false;
    list.replaceChildren(...(all.length ? all.map(row) : [h('p', { class: 'dm-status' }, t('catchup.none'))]));
  }
  function search() {
    found = null;
    again.disabled = true;
    say.textContent = when.textContent = '';
    const wait = h('p', { class: 'dm-status', role: 'status' }, t('catchup.search'));
    list.replaceChildren(wait);
    listCatchups({ open, each: (n) => { if (n) wait.textContent = t('catchup.found', { n }); } }).then((x) => { found = { at: Date.now(), ...x }; show(x); })
      .catch((e) => { console.warn(e); again.disabled = false; list.replaceChildren(h('p', { class: 'dm-status' }, t('catchup.failed'))); });
  }
  if (found && Date.now() - found.at < KEEP) show(found); else search();
  return [h('p', { class: 'dm-brief cu-intro' }, t('catchup.intro')), bar, list,
    runs > 0 && h('div', { class: 'cu-sum' }, h('p', null, t('catchup.sum', { n: Math.round(sec / 60), k: even })),
      last && h('p', null, h('span', null, t('catchup.last', { no: last.no, to: stationName(last.to) })), h('button', { type: 'button', class: 'dm-back', onclick: recall }, t('catchup.check'))))];
}

// ── 出發前 ──────────────────────────────────────────────
/** level 現在選的難度，choose(難度)、go() */
export function catchupBrief({ config: c, vehicle, level, choose, go }) {
  const q = c.catchup, tile = (k, v, vars, red) => h('div', { 'data-red': red || null }, h('dt', null, t(`catchup.${k}`, vars)), h('dd', null, v)), rule = (k) => h('li', null, h('b', null, t(`catchup.rule.${k}`)), h('span', null, t(`catchup.rule.${k}.d`)));
  const legs = c.service.legs, at = legs.findIndex((l) => l.dirId === c.dirId && l.legIndex === c.fromStop), stops = legs.slice(at, at + c.span).filter((l) => l.stops).length;
  return [
    h('div', { class: 'cu-ticket' }, picture(vehicle), h('div', null, ends(fromOf(c), q.goal.to), h('p', null, `${t(stops === 1 ? 'intro.stop' : 'intro.stops', { n: stops })}・${lasts(q)}`))),
    h('dl', { class: 'cu-tiles' }, tile(q.old ? 'was' : 'is', t('duty.min', { n: minutes(q.late) }), null, true), tile('goal', q.goal.even ? t('catchup.even') : t('catchup.part', { d: span(q.goal.sec) })), tile('by', clock(limit(q), true), { to: stationName(q.goal.to) })),
    h('section', { class: 'cu-waits' }, h('h2', null, t('catchup.waits')), q.waits.length > 0 ? [h('ul', null, q.waits.map((w) => h('li', null, h('span', null, h('b', null, placeOf(w)), ' ', waitOf(w)), h('em', null, around(w.stay))))), h('p', { class: 'dm-note' }, t('catchup.waits.note'))] : h('p', { class: 'dm-note' }, t('catchup.waits.none'))),
    h('section', { class: 'cu-rules' }, h('h2', null, t('catchup.rules')), h('ul', null, rule('speed'), rule('early'))),
    h('section', { class: 'cu-how' }, h('fieldset', { class: 'dm-levels' }, h('legend', null, t('menu.assist')), ['easy', 'own', 'standard', 'real'].map((k) => h('button', { type: 'button', 'data-level': k, 'aria-pressed': String(level === k), onclick: () => choose(k) }, h('b', null, t(`assist.${k}`)), h('span', null, t(`assist.${k}.note`)))))),
    h('div', { class: 'dm-bar' }, h('button', { type: 'button', class: 'dm-go', id: 'menuGo', onclick: go }, t('catchup.go'))),
  ];
}
/** 開場頁上寫的：[標題, 目標]，還有會等誰 */
export const opening = (q, left) => ({
  goal: [`${t('catchup.t')}・${t('intro.about', { n: left })}`, t('catchup.brief', { n: minutes(q.late), goal: aimOf(q) })],
  aim: q.waits.length ? t('catchup.brief.wait', { list: q.waits.map(holdOf).join(t('intro.and')) }) : null,
});

// ── 開車中：追回了多少那一條，和行控的無線電 ─────────────────────────
/** seat() 是站名牌，這一條排在它後面；換線會重開儀表，所以每格看還在不在。from 是中斷前存的，其他的給無線電用 */
export function createChase({ run, from, seat, say, ring, busy, waits }) {
  const { goal, late, no, waits: ahead } = run.catchup, tally = createTally({ run, from }), radio = createRadio({ run, say, ring, busy, waits }), whole = goal.even ? late : goal.sec, page = document.documentElement;
  const text = h('b'), need = h('span', null, t('catchup.bar.goal', { d: span(whole) })), fill = h('i'), el = h('div', { class: 'dh-card cu-bar', role: 'status', 'aria-live': 'off' }, text, h('u', { 'aria-hidden': 'true' }, fill), need);
  const stood = from?.stood ?? [];                         // 在紅燈前停過的：從停下來算到變燈，跟出發前說的同一種算法
  let news = null, done = null, wrote = '';
  page.toggleAttribute('data-catchup', true);
  const tell = (words, tone) => { ring(); say(words, tone, 110); };
  function speak({ name, late: now, gain, foul }) {
    const vars = { no, name: stationName(name), d: span(Math.abs(gain)) };
    if (foul) return tell(t('catchup.radio.foul', vars), 'bad');
    if (now <= EVEN && gain > 0) return tell(t('catchup.radio.even', vars), 'good');
    if (gain >= 5) return tell(t('catchup.radio.got', vars), 'good');
    if (now >= 30) tell(t(gain <= -5 ? 'catchup.radio.lost' : 'catchup.radio.same', { ...vars, d: span(now) }), 'warn');
  }
  return {
    list: radio.list, stood, rows: tally.rows, save: () => ({ ...tally.save(), stood }),
    start() { const w = ahead[0]; tell(t('catchup.radio.start', { no, n: minutes(late), goal: aimOf(run.catchup) }) + (w ? t('catchup.radio.wait', { what: holdOf(w) }) : ''), 'warn'); },
    event(type, data) {
      if (type === 'depart' && data.early > 5) tally.update(['early']);
      if (type !== 'arrive') return;
      const row = tally.arrive(data);
      if (!data.last) news = row;
    },
    /** 每格一次，要排在計分後面；bad 是這一段到現在犯了哪些規 */
    update(snap, trains, bad) {
      if (!el.isConnected) seat()?.after(el);
      if (/opening|dwell/.test(snap.phase) && tally.rows.length > 1) done = snap.leg.index;
      if (snap.leg.index !== done) tally.update(bad);         // 停好之後，上一段犯的規還掛在那裡
      radio.update(snap, trains);
      if (news && !busy() && done === snap.leg.index) { speak(news); news = null; }
      const got = Math.round(tally.now(tally.rows.length > 1 || snap.phase === 'running' ? snap.late : Math.max(late, snap.late))), held = snap.red && snap.red.why !== 'end' && Math.abs(snap.v) < 0.1 && snap.red.why, met = got >= whole - (goal.even ? EVEN : 0);
      if (held) {
        const { leg, toStop } = snap, still = leg.span - toStop < 100, at = still ? leg.from : leg.to;
        let w = stood.findLast((x) => x.who === snap.red.who && x.at === at);
        if (!w) stood.push(w = { why: held, who: snap.red.who, sec: 0, at, short: !still && toStop > 20 });
        w.sec += snap.dt ?? 0;
      }
      const state = tally.foul ? 'foul' : held ? 'wait' : got < 0 ? 'more' : met ? 'met' : 'run';
      const words = state === 'foul' ? t('catchup.bar.foul') : state === 'wait' ? t(`catchup.bar.${/^(meet|overtake|train)$/.test(held) ? held : 'hold'}`, { no: snap.red.who ?? '' }) + (snap.red.left > 5 ? t('catchup.bar.left', { d: span(snap.red.left > 60 ? 10 * Math.round(snap.red.left / 10) : snap.red.left) }) : '') : t(got < 0 ? 'catchup.bar.more' : 'catchup.bar', { d: span(Math.abs(got)) });
      const now = `${state}|${words}|${met}`;
      if (now === wrote) return;
      wrote = now;
      el.dataset.state = state;
      text.textContent = words.replace(/(\d) /g, '$1\u00a0');   // 數字跟單位不拆成兩行
      need.textContent = met ? t('catchup.bar.met') : t('catchup.bar.goal', { d: span(whole) });
      fill.style.width = `${100 * Math.min(1, Math.max(0, got / whole))}%`;
    },
    result: () => tally.result(radio.list.reduce((sum, w) => sum + w.sec, 0)),
    destroy() { el.remove(); page.removeAttribute('data-catchup'); },
  };
}

// ── 對答案 ──────────────────────────────────────────────
const NS = 'http://www.w3.org/2000/svg';
const s = (tag, props, ...kids) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) el.setAttribute(k, v); el.append(...kids); return el; };
/** 每一站晚多久的折線。names 站名，mine、real 每站晚幾秒，沒有的是 null */
function lateChart({ names, mine, real }) {
  const box = h('div', { class: 'cu-chart' }), tip = h('p', { class: 'cu-tip', hidden: true });
  const all = [...mine, ...real].filter((x) => x !== null).map((x) => x / 60), top = Math.max(1, ...all), low = Math.min(...all);
  const base = low > 0.4 * top ? Math.floor(low - 0.15 * (top - low)) : 0, step = [1, 2, 5, 10, 20, 50].find((k) => (top - base) / k <= 4) ?? 100, high = base + Math.max(step, step * Math.ceil((top - base) / step - 0.01));
  let wide = 0;
  function draw() {
    const W = Math.round(box.clientWidth), H = 190;
    if (!W || W === wide) return;
    wide = W;
    const L = 34, R = 16, T = 12, B = 30, n = names.length - 1, x = (i) => (n ? L + 8 + (W - L - R - 8) * i / n : (L + W - R) / 2), y = (m) => T + (H - T - B) * (high - Math.max(base, m)) / (high - base);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': t('catchup.chart') });
    for (let m = base; m <= high; m += step) svg.append(s('line', { class: m ? 'cu-grid' : 'cu-even', x1: L, x2: W - R, y1: y(m), y2: y(m) }), s('text', { x: L - 6, y: y(m) + 4, 'text-anchor': 'end' }, String(m)));
    if (!base) svg.append(s('text', { class: 'cu-word', x: L + 2, y: y(0) - 5 }, t('catchup.even.line')));
    // 站名擠得下才寫，頭尾一定寫
    const size = (i) => [...stationName(names[i])].reduce((sum, c) => sum + (c.charCodeAt(0) > 255 ? 13 : 7), 0), left = (i) => Math.min(W - 2 - size(i), Math.max(2, x(i) - size(i) / 2));
    let edge = -1e9;
    names.forEach((name, i) => {
      if (i < n && (left(i) < edge + 8 || i && left(i) + size(i) + 8 > left(n))) return;
      edge = left(i) + size(i);
      svg.append(s('text', { x: left(i), y: H - 8 }, stationName(name)));
    });
    for (const [kind, line] of [['real', real], ['you', mine]]) {
      const dots = line.flatMap((v, i) => (v === null ? [] : [[x(i), y(v / 60)]]));
      if (dots.length > 1) svg.append(s('polyline', { class: `cu-l ${kind}`, points: dots.map((p) => p.join()).join(' ') }));
      for (const [cx, cy] of dots) svg.append(s('circle', { class: `cu-d ${kind}`, cx, cy, r: 4.5 }));
    }
    const hair = s('line', { class: 'cu-hair', y1: T, y2: H - B, x1: 0, x2: 0, visibility: 'hidden' });
    svg.append(hair);
    const point = (e) => {
      const i = Math.max(0, Math.min(n, Math.round((e.clientX - svg.getBoundingClientRect().left - x(0)) / ((x(n) - x(0)) / n || 1))));
      hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
      tip.hidden = false;
      tip.replaceChildren(h('b', null, stationName(names[i])), ...[['you', mine[i]], ['real', real[i]]].filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => h('span', { 'data-who': k }, `${t(`catchup.${k}`)} ${howLate(v)}`)));
      tip.style.left = `${Math.min(W - tip.offsetWidth - 2, Math.max(2, x(i) - tip.offsetWidth / 2))}px`;
    };
    const leave = () => { tip.hidden = true; hair.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointerdown', point);
    svg.addEventListener('pointermove', point);
    svg.addEventListener('pointerleave', leave);
    box.replaceChildren(svg, tip);
  }
  new ResizeObserver(draw).observe(box);
  return box;
}
/** 圖、圖例、真的那班後來怎樣，和每一站的表。last 是 { no, date, old, to, due, late, names, mine }；seen(真車每站晚幾秒) 查到了叫一次 */
export function answer(last, seen) {
  const { no, to, due, names, mine } = last, at = { no, to: stationName(to) }, chart = h('div'), words = h('p', { class: 'cu-real', role: 'status' }, t('catchup.real.wait', at)), table = h('div');
  const draw = (real) => {
    chart.replaceChildren(lateChart({ names, mine, real }));
    table.replaceChildren(h('table', null, h('thead', null, h('tr', null, [t('result.station'), t('catchup.you'), t('catchup.real')].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, names.map((name, i) => h('tr', null, h('th', { scope: 'row' }, stationName(name)), [mine[i], real[i]].map((x) => h('td', null, x === null ? '－' : howLate(x))))))));
  };
  const none = names.map(() => null);
  draw(none);
  outcome(last, names).then((real) => {
    draw(real);
    const k = real.findLastIndex((x) => x !== null), c = clock(due + Math.max(0, real[k] ?? last.late) + 60);
    words.textContent = k === names.length - 1 ? t('catchup.real.done', { ...at, late: howLate(real[k]) }) : last.old ? t('catchup.real.none', at) : k >= 0 ? t('catchup.real.on', { ...at, at: stationName(names[k]), late: howLate(real[k]), c }) : t('catchup.real.soon', { ...at, c });
    seen?.(k === names.length - 1 ? real[k] : null);
  }).catch((e) => { console.warn(e); words.textContent = t('catchup.real.fail', at); seen?.(null); });
  return h('section', { class: 'cu-answer' }, h('h2', null, t('catchup.chart')), h('p', { class: 'cu-key' }, h('span', { 'data-who': 'you' }, t('catchup.you')), h('span', { 'data-who': 'real' }, t('catchup.real'))), chart, words, h('details', null, h('summary', null, t('result.stops')), table), h('p', { class: 'dm-note' }, t('catchup.source')));
}

/** 「5 分 48 秒」拆成大字：[數字, 單位, 數字, 單位] */
const parts = (sec) => { const m = Math.floor(sec / 60), rest = sec % 60; return [...(m ? [m, t('catchup.min')] : []), ...(rest || !m ? [rest, t('hud.sec', { s: '' }).trim()] : [])]; };
/**
 * 結算。sum 是 createTally 的 result()，last 存起來給 answer() 的那一份，waits 等過的。
 * 回傳 'next' 再接一班、'again'、'on' 繼續往下開、'score' 看評分、'menu'、'back'、{ drive: 車款代號 }。
 */
export function showCatchup({ sum, run, last, vehicle, waits, reason, share, on, back, cars, lines, reached, root = document.getElementById('resultRoot') ?? document.body.appendChild(h('div', { id: 'resultRoot' })) }) {
  const { goal, no } = run.catchup, got = Math.max(0, sum.got), to = last.names.at(-1), rows = last.names.length > 1;
  root.hidden = false;
  root.classList.add('dm', 'dm-result');
  return new Promise((resolve) => {
    const done = (value) => () => { off(); root.hidden = true; root.replaceChildren(); resolve(value); }, off = onBack(done(back ? 'back' : 'menu'));
    const button = (value, words, main) => h('button', { type: 'button', class: main ? 'dm-go' : 'dm-back', 'data-result': value, onclick: done(value) }, words);
    const mark = sum.even ? ['even', t('catchup.mark.even')] : sum.met ? ['met', t('catchup.mark.met')] : sum.done ? ['miss', t('catchup.mark.miss', { d: span(goal.sec - sum.got - sum.more) })] : ['miss', t('catchup.mark.stop', { to: stationName(to) })];
    root.replaceChildren(h('main', { class: 'dm-wrap cu-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('catchup.t') },
      h('header', { class: 'dm-head' }, button(back ? 'back' : 'menu', t(back ? 'result.back' : 'result.menu')), h('div', { class: 'dm-plate' }, h('h1', null, t('catchup.t')), h('p', null, t('catchup.route', { no, a: stationName(run.legs[0].from), b: stationName(goal.to) }))), musicButton()),
      reason && h('p', { class: 'dm-over' }, t(`result.fail.${reason}`)),
      h('section', { class: 'cu-big' }, h('p', null, t(got ? 'catchup.got' : 'catchup.got.none')), got > 0 && h('strong', null, parts(got).map((x, i) => (i % 2 ? h('small', null, x) : String(x)))), h('em', { 'data-mark': mark[0] }, mark[1]),
        sum.void > 0 && h('p', { class: 'cu-side' }, t('catchup.void', { d: span(sum.void) })), sum.more >= 10 && h('p', { class: 'cu-side' }, t('catchup.excused', { d: span(sum.more) }))),
      rows && answer(last, share?.seen),
      prize(cars, (id) => done({ drive: id })(), lines),
      waits.length > 0 && heldList(waits),
      praise(reached),
      share && cardBox(share),
      h('div', { class: 'cu-pair' }, button('again', t('catchup.again')), rows && button('score', t('catchup.score')), on && button('on', t('catchup.on'))),
      h('div', { class: 'dm-bar' }, button('next', t('catchup.next'), true))));
    root.scrollTop = 0;
    window.scrollTo(0, 0);
    root.querySelector('.dm-go').focus({ preventScroll: true });
  });
}
/** 分享的字與圖。real 是真的那班到終點晚幾秒，還不知道就不寫 */
export function shareOf({ sum, run, last, vehicle }) {
  const { no, late, date, goal } = run.catchup, got = Math.max(0, sum.got), to = last.names.at(-1), m = Math.floor(got / 60);
  const say = t(`catchup.say.${sum.even ? 'even' : got ? 'got' : 'none'}`, { no });
  return {
    text: t('catchup.share', { date: dateText(date), no, n: minutes(late), to: stationName(to), d: span(got) }), say, url: 'https://railisland.tw/drive/?catchup=1',
    card: (real) => ({ station: to, from: run.legs[0].from, vehicle, date, no, say, title: t('catchup.t'), told: t('catchup.route', { no, a: stationName(run.legs[0].from), b: stationName(goal.to) }),
      big: m ? `${m} ${got % 60 ? t('catchup.m', { s: got % 60 }) : t('duty.min', { n: '' }).trim()}` : `${got} ${t('hud.sec', { s: '' }).trim()}`,
      rows: [[t('catchup.was'), t('duty.min', { n: minutes(late) })], [stationName(to), howLate(last.mine.at(-1))], ...(real === null ? [] : [[t('catchup.real'), howLate(real)]])],
      medal: sum.even ? t('catchup.mark.even') : sum.met ? t('catchup.mark.met') : null }),
  };
}
