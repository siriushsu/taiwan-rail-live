// 行車時刻表：點左上角的站名牌展開，列出每一站的到、開、通過時刻，開過的站補上實際早晚。
import { t, pickText, stationName } from '../i18n/index.js';
import { h } from './menu.js';

const two = (n) => String(Math.floor(n)).padStart(2, '0');
function clock(sec) {
  if (!Number.isFinite(sec)) return '';
  const s = ((Math.round(sec) % 86400) + 86400) % 86400;
  return [`${two(s / 3600)}:${two((s / 60) % 60)}`, h('small', null, two(s % 60))];
}
function gap(late) {
  const s = Math.abs(Math.round(late));
  return s < 5 ? '0' : `${late > 0 ? '+' : '−'}${s < 60 ? s : `${Math.floor(s / 60)}:${two(s % 60)}`}`;
}

/** run 是整趟行程。go(k)：現在開的是第 k 段；mark(k, 秒)：第 k 段的到站早晚 */
export function createTimetable(run) {
  const plain = run.untimed, legs = plain ? run.legs.map((l) => ({ ...l, dep: NaN, arr: NaN })) : run.legs, title = run.no ? `${run.no} ${pickText(run.type)}` : t(plain ? 'main.stations' : 'main.table');
  const row = (name, arr, dep, stops) => plain ? h('tr', { class: stops ? '' : 'pass' }, h('th', { scope: 'row' }, stationName(name))) : h('tr', { class: stops ? '' : 'pass' }, h('th', { scope: 'row' }, stationName(name)),
    stops ? [h('td', null, clock(arr)), h('td', null, clock(dep))] : h('td', { colspan: '2' }, h('i', null, t('table.pass')), clock(arr)), h('td'));
  const rows = [row(legs[0].from, NaN, legs[0].dep, true), ...legs.map((l, i) => row(l.to, l.arr, legs[i + 1]?.dep, l.stops))];
  const list = h('div', { class: 'ds-rows' }, h('table', null,
    h('thead', null, h('tr', null, (plain ? ['table.station'] : ['table.station', 'table.arr', 'table.dep', 'table.diff']).map((k) => t(k)).map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, rows)), plain && h('p', null, t('menu.untimed')));
  const el = h('section', { class: 'ds-table', 'aria-label': t('main.table'), hidden: true },
    h('header', null, h('b', null, title), h('button', { type: 'button', 'aria-label': t('table.close'), onclick: () => { el.hidden = true; } })), list);
  el.querySelector('header button').innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  document.body.append(el);
  let now = 0, plate = null;
  const show = () => rows.forEach((r, i) => { r.classList.toggle('done', i <= now); r.classList.toggle('next', i === now + 1); });
  const centre = () => { const r = rows[now + 1]; if (r) list.scrollTop = r.offsetTop - list.clientHeight / 2; };
  // 接在站名牌下面；開著的時候轉手機、折疊機開合，跟著重排
  const place = () => {
    if (el.hidden) return;
    const { left, bottom } = plate.getBoundingClientRect();
    el.style.setProperty('--at-x', `${left}px`); el.style.setProperty('--at-y', `${bottom + 8}px`);
  };
  addEventListener('resize', place);
  show();
  return {
    toggle(at) {
      el.hidden = !el.hidden;
      if (el.hidden) return;
      plate = at;
      place();
      centre();
    },
    go(k) { now = k; show(); if (!el.hidden) centre(); },
    mark(k, late) {
      const cell = rows[k + 1]?.lastChild;
      if (!cell || !Number.isFinite(late)) return;
      cell.textContent = gap(late);
      cell.dataset.tone = Math.abs(late) < 5 ? 'ok' : late > 0 ? 'late' : 'early';
    },
    destroy() { removeEventListener('resize', place); el.remove(); },
  };
}
