// 同一張票換難度、換站間。只在需要挑戰時載入行車紀錄。
import { LEVELS, recommendedLevel, routesFor } from '../core/recommend.js';
import { hasDuty, latest, listDuties } from '../core/duty.js';
import { usualHalts } from '../core/halts.js';
import { byId, consistsFor } from '../data/vehicles.js';
import { t, lineName } from '../i18n/index.js';
import { h, picture, ends, nameBits, dateText } from './menu.js';

async function challenges(lines, open, last, date) {
  const day = await latest(date);
  const ids = new Set([last?.dirId, 'tra-west-north-a', 'tra-west-north-b']);
  for (const id of ids) {
    if (!hasDuty(id)) continue;
    const line = lines.find(l => l.dirs.some(d => d.id === id)), dir = line?.dirs.find(d => d.id === id);
    if (!dir) continue;
    const { list } = await listDuties({ dirId: id, date: day.date, open });
    const picks = list.map(({ service, from, to, sec, late, waits, span }) => {
      const vehicle = byId(service.vehicleId), sets = consistsFor(vehicle, id);
      return { line, dir, vehicle, fromStop: from, toStop: to, sec, reason: 'duty', service,
        consistId: (sets?.find(c => c.default) ?? sets?.[0])?.id ?? null,
        duty: { date: day.date, sec, late, waits, span } };
    });
    if (picks.length) return picks;
  }
  return [];
}

export function recommendation({ data, progress, all, preference, page, date, choose, quick }) {
  const history = progress.data(), last = history.lastDrive;
  const calls = (v, dir) => usualHalts(data.halts, v, dir.id, dir.stations);
  let level = page.level ?? recommendedLevel(history, preference), picks = [], current, pending;
  const title = h('strong', null, t('rec.title'));
  const select = h('select', { class: 'dm-rec-level', 'aria-label': t('rec.level'), onchange: () => {
    page.pick = 0;
    show(select.value);
  } }, LEVELS.map(k => h('option', { value: k }, t('assist.' + k))));
  const body = h('div', { class: 'dm-rec-body', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const swap = h('button', { type: 'button', class: 'dm-back dm-rec-swap', onclick: () => {
    page.pick = (page.pick + 1) % picks.length;
    draw();
  } }, t('rec.swap'));
  const start = h('button', { type: 'button', class: 'dm-rec-go', onclick: () => {
    if (current) choose(current, level);
  } }, t('rec.start'));
  const notice = h('p', { class: 'dm-rec-note', role: 'status' });
  const card = h('section', { class: 'dm-recommend', 'aria-label': t('rec.title') },
    h('div', { class: 'dm-rec-top' }, title, select), body, notice,
    h('div', { class: 'dm-rec-actions' }, start, swap, h('button', { type: 'button', class: 'dm-quick', title: t('menu.quick.d'), onclick: quick },
      h('span', { role: 'status' }, t('rec.random')))));

  function draw() {
    if (!picks[page.pick]) page.pick = 0;
    const pick = current = picks[page.pick];
    swap.disabled = picks.length < 2;
    start.disabled = !pick;
    if (!pick) { body.replaceChildren(t('menu.noMatch')); return; }
    const { line, dir, vehicle, fromStop, toStop, reason, duty, service } = pick;
    const stops = duty ? service.legs.filter(l => l.dirId === dir.id && l.legIndex >= fromStop && l.legIndex < toStop && l.stops).length : 1;
    const time = h('span');
    const duration = sec => { time.textContent = '・' + t('intro.about', { n: Math.max(1, Math.round(sec / 60)) }); };
    if (pick.sec) duration(pick.sec);
    else {
      // 自選路段再練時，才需為這一段估時。換卡後舊的節點不會再被顯示。
      data.services?.buildRun({ mode: 'free', dirId: dir.id, vehicleId: vehicle.id, consistId: pick.consistId,
        fromStop, toStop, date, startSec: 36000 }).then(run => duration(run.arr - run.dep)).catch(() => {});
    }
    card.style.setProperty('--line-color', line.color);
    const label = duty ? dateText(duty.date) + '・' + t('greet.trainNo', { n: service.no }) : lineName(line.name);
    body.replaceChildren(h('div', { class: 'dm-rec-trip' },
      ends(dir.stations[fromStop].name, dir.stations[toStop].name),
      h('p', { class: 'dm-rec-meta' }, label, '・', t('menu.stops', { n: stops }), time)),
      h('div', { class: 'dm-rec-car' }, picture(vehicle, dir.id), h('span', null, nameBits(vehicle))),
      h('p', { class: 'dm-rec-why' }, t('rec.' + reason)));
  }

  async function show(next) {
    page.level = level = select.value = next;
    notice.textContent = '';
    if (next === 'duty') {
      current = null;
      start.disabled = swap.disabled = true;
      body.replaceChildren(t('menu.loading'));
      pending ??= challenges(data.lines, all.open, last, date).catch(() => []);
      const trips = await pending;
      if (level !== 'duty' || !card.isConnected) return;
      if (trips.length) { picks = trips; draw(); return; }
      pending = null;
      page.level = level = select.value = 'real';
      notice.textContent = t('rec.noDuty');
    }
    picks = routesFor(data.lines, all.open, level, last, calls);
    draw();
  }
  show(level);
  return card;
}
