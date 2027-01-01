// 成績頁。showResult(score.result()) 回傳按了哪一顆：底下那一列的（core/onward.js 的 moves()）、'menu' | 'back' | 'relief' | 'drill' | 'easier' | 'board' | { drive: 車款代號 }。
import { t, stationName } from '../i18n/index.js';
import { EASY } from '../core/score.js';
import { JUST } from '../core/pedals.js';
import { fmtOff } from './hud.js';
import { h, bits, nameBits, picture, ends, praise, prize, dateText, seconds, relayout } from './menu.js';
import { goalText, goalNow } from './coach.js';
import { FAULT } from '../core/weekly.js';
import { amount, ticket, versus } from './rank.js';
import { ownOn } from '../core/rank.js';
import { musicButton } from './music.js';
import { cardBox, shareButtons } from './card.js';
import { onBack } from '../core/app.js';

const MOST = 11;                                           // 對向列車最多列幾班，其他的只說還有幾班
const ADVICE = { helped: 'helped', missed: 'helped', short: 'early', over: 'late', late: 'slow', accel: 'smooth', jerk: 'smooth', jolt: 'smooth', greet: 'greet', stagger: 'bend', tumble: 'bend' };
const OWN = { ...ADVICE, short: 'loose', over: 'press', again: 'loose', overspeed: 'limit', jerk: 'gentle', jolt: 'gentle' };   // 上手看停在哪，不看按下去的早晚
// 標準：拉把手的
const LEVERS = { short: 'short', again: 'short', over: 'over', missed: 'over', late: 'late', accel: 'smooth', jerk: 'smooth', jolt: 'smooth', overspeed: 'limit', penaltyService: 'limit', penaltyEmergency: 'limit',
  rollback: 'back', early: 'wait', guard: 'wait', doors: 'wait', spad: 'red', emergency: 'soon', hardstop: 'soon', horn: 'horn', neutral: 'dead', ahead: 'ahead', stagger: 'bend', tumble: 'bend' };
const PEDALS = { go: t('pedal.go'), brake: t('pedal.brake'), horn: t('pedal.horn') };
const whole = x => x === null || x === undefined ? '－' : String(Math.round(x));
const exact = x => String(Math.round(x * 10) / 10);       // 總分留一位小數，91.9 和 92.1 等第不同，不能都寫 92

const off = (error) => { const size = Math.abs(error); return size < 0.005 ? fmtOff(0) : t(error > 0 ? 'result.over' : 'result.short', { m: fmtOff(size) }); };
// 停好又挪過的，另外寫第一次停差多少、挪了幾次
function stopError({ stops, error, first, moves }) {
  if (stops === false || error === null || error === undefined) return '－';
  return moves ? [off(error), h('small', null, t('result.first', { m: off(first), n: moves }))] : off(error);
}
function timing({ late }) {
  if (late === null || late === undefined) return '－';
  if (Math.abs(late) <= 10) return t('result.ontime');
  return t(late > 0 ? 'result.lateBy' : 'result.earlyBy', { s: Math.round(Math.abs(late)) });
}
function braking({ cue, error }) {
  if (error === null) return t('result.missed');
  if (cue === null || cue === undefined) return t('result.cue.helped');
  return Math.abs(cue) <= JUST ? t('result.cue.good') : t(cue > 0 ? 'result.cue.late' : 'result.cue.early', { s: Math.abs(cue).toFixed(1) });
}
// 今日任務每一站差幾秒；算 3 秒的說為什麼。沒停的站，這趟就不算秒數
function gapText({ cue, error, gap }) {
  if (error === null) return t('result.missed');
  if (cue === null) return t('today.three', { why: t('today.helped') });
  const off = Math.round(Math.abs(cue) * 100), text = off ? t(cue > 0 ? 'today.late' : 'today.early', { s: seconds(off) }) : t('result.cue.good');
  return off === gap ? text : t('today.three', { why: off < gap ? t('today.paused') : text });
}
// 今日任務的評語：挑最值得說的一件。gap 是 0.01 秒，沒按煞車的那站算 300
function remark(stops) {
  const all = stops.filter((s) => s.gap !== null && s.gap !== undefined), worst = all.reduce((a, b) => (b.gap > a.gap ? b : a), all[0]), best = all.reduce((a, b) => (b.gap < a.gap ? b : a), all[0]), at = (s) => stationName(s.to), rest = all.filter((s) => s !== worst);
  if (!worst) return null;
  if (worst.cue === null) return t('today.say.helped', { at: at(worst) });
  if (worst.gap <= 6) return t('today.say.spot');
  const way = worst.cue > 0 ? 'late' : 'early';
  if (rest.length && worst.gap >= 15 && rest.every((s) => s.gap <= worst.gap / 3)) return t(`today.say.one.${way}`, { at: at(worst), s: seconds(worst.gap) });
  if (all.every((s) => s.cue !== null && s.cue > 0 === worst.cue > 0 && s.gap > 3)) return t(`today.say.${way}`);
  return t('today.say.even', { s: seconds(Math.round(all.reduce((n, s) => n + s.gap, 0) / all.length)), at: at(best) });
}
// 本週挑戰拉把手的：成績、加了哪些、最值得說的一件
function tallySum({ task: { kind, board }, tallied }, stops) {
  if (!tallied) return h('p', null, t('week.none'));
  const { marks, faults, spill = 0, score } = tallied, own = ownOn(board), off = marks.reduce((n, [cm]) => n + cm, 0), quick = /^(fast|water)$/.test(kind), sec = (n) => t('board.sec', { s: (n / 10).toFixed(1) });
  const extra = kind === 'stop' ? [faults && ['fault', t('board.m', { n: faults * FAULT.stop / 100 })]] : [['off', sec(off)], spill && ['spill', sec(spill)], faults && ['fault', sec(faults * FAULT[kind])]];
  const at = marks.reduce((a, m, i) => ((kind === 'time' ? m[1] : m[0]) > (kind === 'time' ? marks[a][1] : marks[a][0]) ? i : a), 0), worst = stops.filter((s) => s.stops)[at], name = stationName(worst.to);
  const say = faults ? t('week.say.fault', { n: faults }) : spill > Math.max(20, off) ? t('week.say.spill', { n: Math.round(spill / 10) })
    : kind === 'time' ? marks[at][1] < 20 ? t('week.say.sharp') : t(`week.say.${worst.off > 0 ? 'late' : 'early'}`, { at: name, s: (marks[at][1] / 10).toFixed(1) })
    : quick && off < 60 ? t('week.say.quick') : kind === 'stop' && marks[at][0] < 15 ? t('week.say.close') : t(`week.say.${(kind === 'stop' ? worst.first ?? worst.error : worst.error) > 0 ? 'over' : 'short'}`, { at: name, d: amount('stop', marks[at][0]) });
  return [h('p', null, t(quick ? 'week.sum.quick' : `week.sum.${kind}`, { n: marks.length })), h('strong', null, amount(kind, score)),
    h('p', { class: 'dm-parts' }, bits([quick && t('week.part.run', { s: amount(kind, score - off - spill - faults * FAULT[kind]) }), ...extra.filter(Boolean).map(([k, s]) => t(`week.part.${k}`, { s }))].filter(Boolean).join('・\u200b'))),
    h('p', { class: 'dm-say' }, say),
    h('p', null, own === null || own >= score ? t('week.top') : bits(t('week.mine', { s: amount(kind, own) })))];
}
// 比準點的題目：早晚寫到 0.1 秒
const exactly = (s) => (!Number.isFinite(s.off) ? timing(s) : Math.abs(s.off) < 0.05 ? t('result.cue.good') : t(s.off > 0 ? 'result.cue.late' : 'result.cue.early', { s: Math.abs(s.off).toFixed(1) }));
// 等第，拿到優的標出來
const gradeText = ({ mark }) => mark === 'you' ? h('b', { class: 'dm-you' }, t('score.grade.you')) : t(`score.grade.${mark}`);
// 最值得改的一件事：車子幫忙停的先請他自己停一次，再來是扣掉最多總分的那一項
function advice(result, missed) {
  if (missed) return /^(easy|own)$/.test(result.assist) ? t('result.tip.press', PEDALS) : t(`result.tip.${result.assist === 'standard' ? 'lv' : 'real'}.over`);   // 沒停進站的，先說停車
  const back = result.deductions.some((d) => d.code === 'rollback');   // 倒太快被擋下來，急停與那一晃都是它帶出來的
  const [worst] = result.deductions.filter((d) => !(back && /^(hardstop|jolt)$/.test(d.code))).sort((a, b) => b.points * EASY.weights[b.item] - a.points * EASY.weights[a.item]);
  if (!worst && !result.complete) return t('result.tip.finish');
  const halts = result.stops.filter(s => s.stops && s.complete), jolted = worst?.code === 'jolt' && halts.every(s => s.scores.stop >= 70);   // 停得準，只是最後頓了一下
  if (halts.some(s => s.helped)) return t('result.tip.helped', PEDALS);
  if (/^(standard|real|duty)$/.test(result.assist)) {
    const tip = !worst || result.total >= 97 ? 'none' : jolted ? 'notch' : LEVERS[worst.code];
    if (tip) return t(`result.tip.${result.assist !== 'standard' && /^(none|over|limit)$/.test(tip) ? 'real' : 'lv'}.${tip}`);
  }
  if (!worst || result.total >= 97) return t(result.assist === 'own' ? 'result.tip.lever' : 'result.tip.none');
  if (jolted && result.assist === 'own') return t('result.tip.easeEnd', PEDALS);
  const tip = (result.assist === 'own' ? OWN : ADVICE)[worst.code];
  if (tip) return t(`result.tip.${tip}`, PEDALS);
  return t(`score.${worst.code}`, result.stops.flatMap(s => s.deductions).find(d => d.code === worst.code)?.vars);
}

/** go：底下那一列怎麼排，core/onward.js 的 moves()；quest：下一題 { id, level 難度不一樣才有 }；astray：沒停進站、停車那一條是紅的，{ missed 沒停進站, drill 可以先練停車, easier 簡單一級的代號 }；cars：剛拿到的車；reached：這趟達成、但本來就能開的車；near：「再開 2 趟就能開 EMU300」；daily：今日任務才有，{ date, best 當天差最少的一次（0.01 秒）, race 正在算的名次, friend 跟朋友比 }；reason：中止的原因（trip 的 fail 事件：overrun、back）；lines：路線目錄，有新車才用到；aside：從別的結算頁進來看評分，只有返回 */
export function showResult(result, { root = document.getElementById('resultRoot'), go = { main: 'again' }, quest = null, astray = null, share = null, duel = null, back = false, off: leave = false, handed = false, trip = null, cars = [], reached = [], near = '', daily = null, duty = null, reason = null, lines = null, aside = false } = {}) {
  if (!root) root = document.body.appendChild(h('div', { id: 'resultRoot' }));
  root.hidden = false;
  root.classList.add('dm', 'dm-result');
  if (handed) go = { main: 'relief', side: go.main === 'next' ? go.side : go.main, more: [go.main !== 'next' && go.side, ...(go.more ?? [])].filter(Boolean) };   // 車已經交給接班的人，不往下開了
  const easy = result.assist === 'easy', pedals = easy || result.assist === 'own', stops = (result.stops ?? []).filter(s => !pedals || (s.stops && s.complete));
  const blank = !result.failed && !result.stops?.length;   // 一站都沒停過就結束，還沒有成績
  const free = result.loose && t('result.loose');
  const untimed = trip?.untimed, items = blank && pedals ? [] : ['stop', 'time', 'smooth', 'greet', 'rules'].filter(k => (pedals ? Number.isFinite(result.items?.[k]) : k !== 'greet' && !(untimed && k === 'time')));
  const columns = daily?.hard ? { error: stopError, late: daily.task.kind === 'time' ? exactly : timing, grade: gradeText } : daily ? { cue: gapText, error: stopError, grade: gradeText } : easy ? { grade: gradeText, cue: braking, error: stopError } : pedals ? { grade: gradeText, error: stopError, late: timing } : duty ? { error: stopError, ...duty.columns } : { error: stopError, late: timing };
  if (untimed) delete columns.late;
  const extra = [result.multiplier > 1 && `${t(`assist.${result.assist}`)} ×${result.multiplier}`, result.calls > 0 && t('result.calls', { n: result.calls, p: result.bonus })].filter(Boolean);
  const lost = stops.flatMap(s => (s.deductions ?? []).map(d => ({ ...d, station: s.to })));
  const met = new Map();
  for (const { name } of result.greet?.list ?? []) met.set(name, (met.get(name) ?? 0) + 1);
  const trains = result.greet?.trains ?? [], known = [...new Set(trains.map(x => x.no).filter(Boolean))];   // 捷運沒有車次，只寫幾班

  return new Promise(resolve => {
    const still = relayout(root);
    const done = value => () => {
      off();
      still();
      root.hidden = true;
      root.replaceChildren();
      resolve(value);
    };
    const off = onBack(done(aside ? 'aside' : back ? 'back' : 'menu'));
    const button = (value, main, vars) => h('button', { type: 'button', class: main ? 'dm-go' : 'dm-back', 'data-result': value, onclick: done(value) }, t(`result.${value}`, vars));
    const title = t(daily ? daily.task.id === 'weekly' ? `week.t.${daily.task.kind}` : `mission.${daily.task.id}.t` : result.failed ? 'result.failed' : 'result.title');
    const sharing = share && !blank && !daily && h('div', { class: 'dm-pair' }, shareButtons(share));
    const table = (head, rows) => h('table', null, h('thead', null, h('tr', null, head.map(k => h('th', { scope: 'col' }, t(`result.${k}`))))),
      h('tbody', null, rows.map(([name, ...cells]) => h('tr', null, h('th', { scope: 'row' }, stationName(name)), cells.map(x => h('td', null, x))))));
    const soon = [praise(reached), !cars.length && near && h('p', { class: 'dm-near' }, bits(near))].flat();
    const did = trip && h('section', { class: 'dm-did' }, !cars.includes(trip.vehicle.id) && picture(trip.vehicle, trip.line), h('div', null, h('p', null, nameBits(trip.vehicle)), ends(trip.from, trip.to), trip.part && h('p', { class: 'dm-part' }, t('result.part', trip.part))));
    const more = [...(go.more ?? []), back && 'menu', leave && 'relief'].filter(Boolean), acts = more.length > 0 && h('div', { class: 'dm-acts' }, more.map((x) => button(x)));
    const ways = astray && (astray.drill || astray.easier) && h('div', { class: 'dm-acts' }, astray.drill && button('drill'), astray.easier && button('easier', false, { level: t(`assist.${astray.easier}`) }));
    // 今日任務：先看差幾秒，任務過了沒與評等放下面
    const today = daily && h('section', { class: 'dm-gap' }, daily.hard ? tallySum(daily, stops) : result.gap === null ? h('p', null, t(result.failed ? 'result.failed' : 'today.none')) : [
      h('p', null, t('today.sum', { n: stops.length })), h('strong', null, seconds(result.gap), h('small', null, t('today.unit')))],
      !daily.hard && h('p', { class: 'dm-say' }, remark(stops)),
      !daily.hard && daily.best !== null && h('p', null, daily.best === result.gap ? t(daily.task.id === 'weekly' ? 'week.top' : 'today.top') : daily.task.id === 'weekly' ? t('week.mine', { s: t('board.sec', { s: seconds(daily.best) }) }) : t('today.mine', { s: seconds(daily.best) })),
      daily.friend && result.gap !== null && versus(result.gap, daily.friend));
    const mission = result.mission && h('section', { class: 'dm-done', 'data-state': result.mission.state }, h('h2', null, t(result.mission.state === 'won' ? 'coach.won' : 'coach.failed')),
      h('ul', { class: 'dm-goals' }, result.mission.goals.map(g => h('li', { 'data-state': g.state }, goalText(g), h('small', null, goalNow(g))))),
      result.mission.state === 'won' && !/^weekly$/.test(daily?.task.id) && h('p', null, quest ? bits(`${t('result.quest.to', { name: t(`mission.${quest.id}.t`) })}${quest.level ? `・\u200b${t(`assist.${quest.level}`)}` : ''}`) : t('result.quest.none')));
    const halts = stops.length > 0 && h('section', null, h('h2', null, t(daily ? 'today.stops' : 'result.stops')),
      table(['station', ...Object.keys(columns)], stops.filter(s => !duty || s.stops).map(s => [s.to, ...Object.values(columns).map(f => f(s))])));
    root.replaceChildren(h('main', { class: 'dm-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', { class: 'dm-head' }, aside ? h('button', { type: 'button', class: 'dm-back', 'data-result': 'aside', onclick: done('aside') }, t('menu.back')) : button(back ? 'back' : 'menu'), h('div', { class: 'dm-plate' }, h('h1', null, title), daily && h('p', null, daily.task.id === 'daily' ? dateText(daily.date) : t('mission.weekly.t'))), musicButton()),
      result.failed && reason && h('p', { class: 'dm-over' }, t(`result.fail.${reason}`).match(/.+?(?:。|$)/g).map((s) => h('span', null, s))),
      !daily && prize(cars, id => done({ drive: id })(), lines),
      !daily && [mission, soon, did],
      today,
      daily && share && !blank && cardBox(share, duel),
      daily?.race && ticket(daily.race, daily.best, daily.task, done('board')),
      daily && [prize(cars, id => done({ drive: id })(), lines), mission, soon, did, halts],
      h('section', { class: 'dm-sum' },
        h('div', { class: 'dm-grade' },
          h('span', null, t('result.grade')),
          h('strong', null, blank ? '－' : t(`score.grade.${result.mark}`)),
          share?.say && !blank && h('p', { class: 'dm-said' }, share.say),
          h('p', null, t('result.total', { n: blank ? '－' : exact(result.total) }),
            !easy && extra.length ? `・${extra.join('・')} = ${result.points}` : ''),
          free && h('p', null, free),
          sharing),
        h('div', { class: 'dm-marks' },
          h('p', { class: 'dm-tip' }, h('b', null, t('result.tip')), advice(result, astray?.missed)),
          ways,
          h('dl', { class: 'dm-scores' }, items.map(k => {
            const n = blank ? null : result.items?.[k] ?? null;
            return h('div', { style: `--n:${n ?? 0}%`, 'data-tone': n >= 82 ? 'good' : n >= 55 ? 'fair' : 'poor' }, h('dt', null, t(`result.${k}`)), h('dd', null, whole(n)));
          })))),
      acts,
      duty?.head,
      !daily && halts,
      duty?.sections,
      met.size > 0 && h('section', null, h('h2', null, t('result.greeted', { n: result.greet.done, total: result.greet.total })),
        h('ul', { class: 'dm-met' }, [...met].map(([name, n]) => h('li', null, n > 1 ? `${name} ×${n}` : name)))),
      trains.length > 0 && h('section', null, h('h2', null, t('result.hailed', { n: trains.length })),
        known.length > 0 && h('ul', { class: 'dm-met' }, known.slice(0, MOST).map(n => h('li', null, t('greet.trainNo', { n }))),
          known.length > MOST && h('li', null, t('result.others', { n: known.length - MOST })))),
      !easy && !blank && (lost.length > 0 || !result.failed) && h('section', null, h('h2', null, t('result.deductions')),
        lost.length ? h('ul', { class: 'dm-lost' }, lost.map(d => h('li', null,
          h('span', null, h('b', null, stationName(d.station)), ' ', t(`score.${d.code}`, d.vars)),
          h('em', null, `−${Math.round(d.points)}`))))
          : h('p', { class: 'dm-note' }, t('result.clean'))),
      !aside && h('div', { class: 'dm-bar' }, button(go.main, true), go.side && button(go.side))));
    root.scrollTop = 0;
    window.scrollTo(0, 0);
    root.querySelector('.dm-go')?.focus({ preventScroll: true });
  });
}
