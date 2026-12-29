// 挑戰的畫面：挑班次、行控無線電、成績頁的真車對照。
import { t, pickText, stationName } from '../i18n/index.js';
import { h, picture, nameBits, dateText } from './menu.js';
import { fmtSpan } from './hud.js';
import { BACK, ON_TIME, createLog, dayBefore, lately, latest, listDuties, usual } from '../core/duty.js';
import { today } from '../core/services.js';

const KINDS = ['meet', 'overtake', 'train', 'hold'];
const minutes = (sec) => Math.round(sec / 60), about = (sec) => Math.max(1, minutes(sec));
const clock = (sec) => [sec / 3600 % 24, sec / 60 % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
const leaves = (late) => (minutes(late) > 0 ? t('duty.late', { n: minutes(late) }) : t('duty.punctual'));
const howLate = (sec) => (Math.abs(sec) < 30 ? t('result.ontime') : t(sec > 0 ? 'hud.late' : 'hud.early', { d: fmtSpan(Math.round(Math.abs(sec))) }));
// 推算的只寫到分鐘，前面加「約」
const roughly = (sec, guess) => { const x = guess ? 60 * Math.round(sec / 60) : sec; return guess && x ? t('duty.around', { x: howLate(x) }) : howLate(x); };

/** 會遇到什麼：同一種寫一次，兩次以上寫幾次。只說有什麼，不說在哪裡 */
export function tags(waits) {
  const some = KINDS.map((k) => [k, waits.filter((w) => w.why === k).length]).filter(([, n]) => n);
  return h('span', { class: 'dm-tags' }, some.length ? some.map(([k, n]) => h('span', null, `${t(`duty.kind.${k}`)}${n > 1 ? ` ×${n}` : ''}`)) : h('span', null, t('duty.clear')));
}
/** 出發頁上那一塊：重演哪一天、幾分開、會遇到什麼 */
export const dutyBrief = ({ date, late, waits }, again) => h('div', { class: 'dm-replay' }, h('p', null, h('b', null, t('duty.replay', { d: dateText(date) })), h('span', null, leaves(late))), tags(waits),
  h('button', { type: 'button', class: 'dm-back', onclick: again }, t('duty.again')));

/** 挑日期、挑班次。byId(代號) 是車款，open(代號) 手上有沒有，need(車) 還差什麼才拿得到；pick、lock 是選了、點到還沒拿到的車；onDate 換日期 */
export function dutyPicker({ dirId, date, byId, open, need, pick, lock, onDate }) {
  const now = today(), day = h('p', { class: 'dm-note' }), list = h('div', { class: 'dm-list' }, h('p', { class: 'dm-status', role: 'status' }, t('menu.loading')));
  const input = h('input', { type: 'date', min: dayBefore(now, BACK), max: dayBefore(now), value: date ?? '', onchange: (e) => { if (e.target.value) onDate(e.target.value); } });
  const row = (at) => (d) => {
    const { service: s } = d, v = byId(s.vehicleId), mine = open(v.id);
    return h('button', { type: 'button', class: 'dm-row', 'data-duty': s.no, onclick: () => (mine ? pick(d, at) : lock(v)) }, picture(v),
      h('strong', null, `${clock(d.begin)} ${pickText(s.type)} ${s.no}`),
      h('span', null, d.ends.map(stationName).join(' － ')),
      h('span', { class: 'dm-meta' }, `${t('intro.about', { n: about(d.sec) })}・${leaves(d.late)}`),
      tags(d.waits), !mine && h('span', { class: 'dm-meta' }, nameBits(v)), !mine && need(v));
  };
  (async () => {
    const at = date ?? (await latest(now)).date;
    input.value = at;
    let found = await listDuties({ dirId, date: at, open });
    if (!found.list.length) found = await listDuties({ dirId, date: at });   // 這條線的車一款都還沒拿到，先看看有哪些
    day.textContent = t('duty.day', { d: dateText(at), n: found.day.count, p: Math.round(100 * found.day.onTime) });
    list.replaceChildren(...(found.list.length ? found.list.map(row(at)) : [h('p', { class: 'dm-status' }, t('duty.none'))]));
  })().catch((e) => { console.warn(e); list.replaceChildren(h('p', { class: 'dm-status' }, t('duty.failed'))); });
  return [h('p', { class: 'dm-brief' }, t('duty.intro')), h('label', { class: 'dm-date' }, h('span', null, t('menu.date')), input), day, list];
}

/** 行控：停在紅燈前說等誰、要多久，開通了再說一聲。say(字, 樣子) 顯示、ring() 是無線電的聲音。list 是這趟等過的每一次 */
export function createRadio({ run, say, ring, busy, waits }) {
  const log = createLog(waits), tell = (text, tone) => { ring(); say(text, tone, 110); };   // 句子長，又常在忙，留久一點
  let owed = false;                                         // 停車的成績牌還在，先記著，收了再說
  return {
    list: log.list,
    start: () => tell(t('duty.start', { d: dateText(run.duty), no: run.no, late: leaves(run.begin - run.dep) }), 'warn'),
    update(snap, trains) {
      const news = log.update(snap);
      if (news === 'clear' && !owed && log.list.at(-1).sec > 20) tell(t('duty.open'), 'good');
      if (news === 'wait') owed = true;
      if (!snap.red || Math.abs(snap.v) > 0.1) owed = false;
      const landing = snap.leg.stops && Math.abs(snap.toStop) <= snap.reach && !/dwell|closing/.test(snap.phase);   // 剛停好，牌子還沒出來
      if (!owed || landing || busy()) return;
      owed = false;
      const { why, who, left } = snap.red, lag = minutes(trains.find((x) => x.no === who)?.lag ?? 0);
      if (!KINDS.includes(why)) return;
      tell(t(`duty.radio.${why}`, { no: who, lag: lag > 0 ? t('duty.lag', { n: lag }) : '' }) + (left > 40 ? t('duty.about', { n: about(left) }) : '') + (left > 60 ? t('duty.fast', { fast: t('main.fast') }) : ''), 'warn');
    },
  };
}

/** 成績頁：等過哪些，在哪、等誰、多久 */
export function heldList(waits) {
  const met = waits.filter((w) => w.sec >= 10), total = met.reduce((sum, w) => sum + w.sec, 0);
  return met.length > 0 && h('section', null, h('h2', null, t('duty.waits', { n: met.length, d: fmtSpan(Math.round(total)) })), h('ul', { class: 'dm-lost dm-held' }, met.map((w) => h('li', null,
    h('span', null, h('b', null, w.short ? t('duty.short', { name: stationName(w.at) }) : stationName(w.at)), ' ', t(`duty.kind.${w.why}`), w.who && w.why !== 'hold' ? ` ${t('greet.trainNo', { n: w.who })}` : ''), h('em', null, fmtSpan(Math.round(w.sec)))))));
}

/** 成績頁：end 是開到的那一段，real(站) 是表格裡真車那一格，sections 是等過哪些、平常準不準 */
export function dutyReport({ run, waits, result, end }) {
  const legOf = ({ index }) => run.legs[index], { no } = run;
  // 停車時刻調整過的站，換回跟班表比
  const mine = (s) => (s.late === null ? null : s.late + legOf(s).arr - (legOf(s).official?.arr ?? legOf(s).arr));
  const last = result.stops.findLast((s) => s.stops && s.complete && s.late !== null), ahead = last && legOf(last).seen - mine(last);
  // 差不到一分鐘的寫秒；那一站的時刻是推算的就只說差不多
  const gap = Math.round(Math.abs(ahead)), side = ahead > 0 ? 'better' : 'worse', word = last && (gap >= 60 ? `${side}${legOf(last).guess ? '.about' : ''}` : gap && !legOf(last).guess ? `${side}.sec` : 'equal');
  const tiles = h('dl', { class: 'dm-totals' }), note = h('p', { class: 'dm-note' }, t('menu.loading')), week = h('section', { hidden: true });
  usual(no).then((x) => {
    if (!x) { tiles.remove(); note.textContent = t('duty.blank'); return; }
    tiles.append(...[['rate', `${Math.round(x.p)}%`], ['mean', t('duty.min', { n: Math.max(0, x.a) })], ['worst', t('duty.min', { n: Math.max(0, x.m) })]].map(([k, v]) => h('div', null, h('dt', null, t(`duty.${k}`)), h('dd', null, v))));
    note.textContent = t('duty.note', { n: x.d });
  }).catch(() => { tiles.remove(); note.textContent = t('duty.offline'); });
  lately({ no, dirId: end.dirId, date: run.date }, end.to).then((days) => {
    if (!days.some((d) => d.late !== null)) return;
    week.append(h('h2', null, t('duty.week', { name: stationName(end.to) })), h('ul', { class: 'dm-days' }, days.map((x) => (x.date === run.duty ? { date: x.date, late: end.seen, guess: end.guess } : x)).map(({ date, late, guess }) => h('li', { 'data-late': late > ON_TIME || null }, h('b', null, dateText(date)), h('span', null, date === run.duty && t('duty.this')), h('em', null, late === null ? t('duty.blank') : roughly(late, guess))))));
    week.hidden = false;
  }).catch(() => {});
  return {
    /** 分享圖上那一句。真車只記到分，差不到一分鐘的不寫秒 */
    versus: last === result.stops.at(-1) && last && (gap >= 60 ? { word, n: minutes(gap) } : { word: 'equal' }),
    columns: { mine: (s) => { const x = mine(s); return x === null ? '－' : howLate(x); }, real: (s) => roughly(legOf(s).seen, legOf(s).guess) },
    head: last && h('p', { class: 'dm-near dm-praise' }, t(`duty.${word}`, { name: stationName(last.to), n: gap < 60 ? gap : minutes(gap) })),
    sections: [
      result.stops.some((s) => s.stops && legOf(s).guess) && h('p', { class: 'dm-note' }, t('duty.guess')),
      heldList(waits),
      h('section', null, h('h2', null, t('duty.usual', { no })), tiles, note), week,
    ],
  };
}
