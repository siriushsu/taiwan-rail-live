// 自由模式的畫面：開車時左上（手機在上面中間）那張小卡，與開完的結算。規則在 core/spark.js 這些檔。
import { register, t, pickText, stationName } from '../i18n/index.js';
import dict from '../i18n/free.js';
import intro from '../i18n/intro.js';
import tour from '../i18n/tour.js';
import { h, picture, ends } from './menu.js';
import { cardBox } from './card.js';
import { onBack } from '../core/app.js';
import { hide, write } from './dom.js';
import { store } from './controls.js';
import { createSpark } from '../core/spark.js';
import { createBook } from '../core/free.js';
import { keep as keepInAccount } from '../core/account.js';
import { ticket } from './rank.js';
import { PLACES, WIDE_BOX, createRing, ahead, outline, share as sharedOf, stint, trail } from '../core/ring.js';

let book;
const far = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(1)} km`);
const kmText = (m) => (m / 1000).toFixed(1);
const put = (el, name, value) => { if (el.dataset[name] !== value) el.dataset[name] = value; };
const card = (id, ...kids) => h('section', { class: 'coach fm', 'data-scene': id }, h('p', { class: 'fm-name' }, h('b', null, t(`${id}.t`)), h('small', null, t('free.tag'))), ...kids);

// ── 環島的地圖 ──
export function ringMap(state) {
  const svg = (tag, attrs) => { const el = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) el.setAttribute(k, attrs[k]); return el; };
  const line = (xs) => xs.reduce((s, x, i) => s + (i % 2 ? `,${x}` : ` ${x}`), '').trim(), gone = state ? trail(state) : [];
  const el = svg('svg', { class: 'fm-map', viewBox: `-14 -10 ${WIDE_BOX[0] + 28} ${WIDE_BOX[1] + 20}`, role: 'img', 'aria-label': `${t('ring.went')} ${Math.round(100 * (state ? sharedOf(state) : 0))}%` });
  el.append(svg('polygon', { points: line(outline), class: 'all' }));
  if (gone.length > 4) el.append(svg('polyline', { points: line(gone), class: 'gone' }));
  if (state) el.append(svg('circle', { cx: gone[0], cy: gone[1], r: 5, class: 'from' }), svg('circle', { cx: gone.at(-2), cy: gone.at(-1), r: 8, class: 'at' }));
  return el;
}
const hours = (sec) => t('ring.hours', { h: Math.floor(sec / 3600), m: Math.floor(sec / 60 % 60) });

// ── 環島接力 ──
function ring({ run, lines, card: host, emit, say, config, vehicle }) {
  const game = createRing({ run, lines, emit, state: config.ring, save: (state) => {
    book.set('ring', 'now', ahead(book.get('ring', 'now'), state));   // 開到一半，別台走得更遠的可能剛進來
    if (state.done) book.set('ring', 'laps', { n: (book.get('ring', 'laps')?.n ?? 0) + 1 });
    keepInAccount();
  } });
  const from = game.state.at, end = stint(game.state).end, number = h('strong'), bar = h('i'), line = h('p', { class: 'fm-say' }), root = host.appendChild(card('ring', h('p', { class: 'fm-far' }, h('small', null, t('ring.went')), number), h('div', { class: 'fm-roll', 'aria-hidden': 'true' }, bar), line));
  let age = 1;
  return {
    update(snap, dt) {
      const now = game.update(snap, dt);
      if ((age += dt) < 0.5) return;
      age = 0;
      write(number, `${(100 * now.share).toFixed(1)}%`);
      bar.parentNode.style.setProperty('--at', now.share.toFixed(4));
      write(line, t('ring.left', { s: stationName(end), d: far(now.left) }));
    },
    event(type, data) {
      if (type === 'arrive') game.arrive(data.station);
      else if (type === 'stamp') say(t('ring.stamp', { ...data, station: stationName(data.station) }), 'good');
    },
    result() {
      const { state } = game, p = Math.round(100 * sharedOf(state)), moved = state.at !== from, over = state.at === end;
      return {
        big: `${p}%`, sub: `${kmText(game.metres)} km`, map: ringMap(state), from, to: moved ? state.at : null,
        why: state.done ? t('ring.done', { s: stationName(state.at) }) : over ? t('ring.section', { a: stationName(from), b: stationName(end) }) : moved ? t('ring.saved', { s: stationName(state.at) }) : t('ring.none', { s: stationName(from) }),
        rows: [t('ring.sum'), [[t('ring.stamps'), t('ring.of', { n: state.stamps.length, all: PLACES.length })], [t('free.km'), `${kmText(state.m)} km`], [t('free.min'), hours(state.sec)]]],
        again: t(state.done ? 'ring.new' : over ? 'ring.on' : 'ring.go'), alone: true,
        share: { text: t('ring.share', { p, n: state.stamps.length }), url: 'https://railisland.tw/drive/?free=ring' },
      };
    },
    destroy() { root.remove(); },
  };
}

// ── 一格電 ──
const CELLS = 4;
function sparkCard(host, game, { arrive, brake }) {
  const cells = Array.from({ length: CELLS }, () => h('i')), number = h('b'), gain = h('em', { hidden: true }), line = h('p', { class: 'fm-say', role: 'status' }), bar = h('div', { class: 'fm-roll', 'aria-hidden': 'true' }, h('i'), h('s'));
  const root = host.appendChild(card('spark', h('div', { class: 'fm-level', role: 'img', 'aria-label': t(`spark.${game.fuel}`) }, h('span', { class: 'fm-cells' }, cells), h('strong', null, number, h('small', null, '%')), gain), bar, line));
  let timer = 0, held = '', since = 0;
  const say = (words, now) => { if (words === held || now - since < 0.6) return; held = words; since = now; write(line, words); };
  return {
    update(snap, state, real) {
      const n = Math.round(state.level * 100), rolling = snap.phase === 'running' && snap.leg.stops && snap.toStop > 0;
      write(number, String(state.level > 0 ? Math.max(1, n) : 0));
      cells.forEach((c, k) => c.style.setProperty('--n', Math.min(1, Math.max(0, state.level * CELLS - k)).toFixed(2)));
      put(root, 'state', state.dry ? 'dry' : state.thin ? 'thin' : state.reach ? 'reach' : '');
      hide(bar, !rolling);
      if (rolling) { bar.style.setProperty('--at', Math.min(1, state.glide / snap.toStop).toFixed(3)); }
      const words = state.dry ? t('spark.dry') : !rolling || Math.abs(snap.v) < 1 ? t(snap.phase === 'running' || snap.phase === 'stopped' ? 'spark.go' : 'spark.stop')
        : snap.input.brake > 0 || snap.toStop < 60 ? t('spark.stop') : state.reach ? t('spark.reach') : state.thin ? t('spark.thin') : t('spark.short', { d: far(snap.toStop - state.glide) });
      say(words, real);
    },
    charged({ gain: more, good }) {
      const n = `+${Math.max(1, Math.round(more * 100))}%`;
      gain.textContent = n; gain.dataset.good = good; gain.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { gain.hidden = true; }, 3200);
      arrive.add(t('spark.charge'), n);
    },
    destroy() { clearTimeout(timer); root.remove(); },
  };
}

function spark({ vehicle, run, lines, card: host, trip, score, emit, arrive, end, config }) {
  const game = createSpark({ vehicle, run, lines, emit }), view = sparkCard(host, game, { arrive });
  let halts = 0, poor = 0, real = 0;
  return {
    quiet: true,
    update(snap, dt) { real += dt; view.update(snap, game.update(snap, score.stopResult()), real); },
    event(type, data) {
      if (type === 'arrive') halts++;
      else if (type === 'charge') { trip.drain(false); view.charged(data); if (data.good === 'poor') poor++; }
      else if (type === 'dry') trip.drain(true);
      else if (type === 'spent') setTimeout(() => end('free'), 1400);
    },
    result(how) {
      const { pull, house, back, heat } = game.spent, all = pull + house || 1, { index, from, to } = trip.snap.leg, whole = how === 'finish';
      const now = { n: halts, m: Math.round(game.metres), car: vehicle.id }, key = run.legs[0].dirId, { old, fresh } = halts ? book.beat('spark', key, now, (a, b) => a.n > b.n || (a.n === b.n && a.m > b.m)) : { old: book.get('spark', key), fresh: false };
      const tip = poor * 2 > halts ? 'stop' : house / all > 0.55 ? 'slow' : heat / all > 0.35 || pull / all > 0.72 ? 'heat' : 'good';
      const share = (x) => `${Math.round(100 * x / all)}%`;
      return {
        mark: { far: now.m },
        big: t('free.stops', { n: halts }), sub: `${kmText(now.m)} km`, fresh: fresh && !!old,
        why: whole ? t('spark.whole') : how === 'free' ? t('spark.out', { a: stationName(from), b: stationName(to) }) : t('spark.quit', { a: stationName(halts ? run.legs[Math.max(0, index - 1)].to : from) }),
        best: old && t('spark.best', { n: (fresh ? now : old).n, km: kmText((fresh ? now : old).m) }),
        tip: t(`spark.tip.${tip}`),
        rows: [t('spark.use'), [[t('spark.pull'), share(pull)], [t('spark.house'), share(house)], ...(game.regen ? [[t('spark.back'), `+${share(back)}`]] : [])]],
        share: halts > 0 && { text: t('spark.share', { train: pickText(vehicle.name), from: stationName(run.legs[0].from), n: halts, km: kmText(now.m) }), url: `https://railisland.tw/drive/?${new URLSearchParams({ free: 'spark', line: key, from: config.fromStop, car: vehicle.id })}` },
      };
    },
    destroy() { view.destroy(); },
  };
}

// ── 後面有自強號 ──
function chase({ vehicle, run, card: host, trip, scene, say, end, config, rules }) {
  const number = h('strong'), line = h('p', { class: 'fm-say', role: 'status' }), me = h('i', { class: 'me' }), track = h('div', { class: 'fm-run', 'aria-hidden': 'true' }, h('i', { class: 'fast' }), me, h('s'));
  const root = host.appendChild(card('chase', h('p', { class: 'fm-far' }, h('small', null, t('chase.behind')), number), track, line));
  let halts = 0, now = null, age = 1, held = '';
  const words = ({ gap, yard, dist, aside, passing }, snap) => {
    if (aside || passing) return t(passing ? 'chase.passing' : 'chase.aside');
    if (gap === null) return t(yard ? 'chase.none' : 'chase.last');
    if (!yard) return t('chase.last');
    if (dist < 350 && snap.v > 0) return t('chase.enter');
    return t(gap < 1500 ? 'chase.near' : 'chase.next', { s: stationName(yard.name), d: far(dist) });
  };
  return {
    update(snap, dt, ahead) {
      now = rules.update(snap);
      trip.calm(now.passing);
      scene?.guest?.(rules.lag(snap.t + ahead));
      if ((age += dt) < 0.25) return;
      age = 0;
      const { gap, dist, aside, passing } = now, text = words(now, snap);
      hide(number.parentNode, gap === null && !passing);
      write(number, gap === null ? '0 m' : far(gap));
      hide(track, gap === null || !now.yard);
      track.style.setProperty('--at', (gap === null ? 0 : 0.06 + 0.86 * gap / Math.max(1, gap + dist)).toFixed(3));
      put(root, 'state', aside || passing ? 'reach' : gap !== null && gap < 1500 ? 'thin' : '');
      if (text !== held) write(line, held = text);
    },
    event(type, data) {
      if (type === 'arrive') halts++;
      else if (type === 'passed') say(t('chase.passed', data), 'good');
      else if (type === 'caught') { say(t('chase.caught'), 'bad'); setTimeout(() => end('free'), 1900); }
    },
    /** 正從旁邊過的車，給聲音用：車頭還有幾公尺到本車車頭，負的是正在過 */
    get meet() { return now?.passing ? trip.snap.m - rules.head : null; },
    result(how) {
      const { index, from, to } = trip.snap.leg, n = rules.passed, mine = { n, m: Math.round(rules.metres), car: vehicle.id }, key = run.legs[0].dirId, { old, fresh } = n ? book.beat('chase', key, mine, (a, b) => a.n > b.n || (a.n === b.n && a.m > b.m)) : { old: book.get('chase', key), fresh: false }, best = fresh ? mine : old;
      return {
        mark: { far: mine.m, pass: n },
        big: t('chase.count', { n }), sub: `${kmText(mine.m)} km`, fresh: fresh && !!old,
        why: how === 'finish' ? t('chase.whole') : how === 'free' ? t('chase.out', { a: stationName(from), b: stationName(to) }) : t('chase.quit', { a: stationName(halts ? run.legs[Math.max(0, index - 1)].to : from) }),
        best: old && t('chase.best', { n: best.n, km: kmText(best.m) }),
        tip: how === 'free' && t(config.assist === 'own' && halts > 1 ? 'chase.tip.brake' : 'chase.tip.go'),
        rows: [t('chase.more'), [[t('chase.halts'), t('free.stops', { n: halts })], ...(Number.isFinite(rules.tight) ? [[t('chase.tight'), far(rules.tight)]] : [])]],
        share: n > 0 && { text: t('chase.share', { train: pickText(vehicle.name), from: stationName(run.legs[0].from), n, km: kmText(mine.m) }), url: `https://railisland.tw/drive/?${new URLSearchParams({ free: 'chase', line: key, from: config.fromStop, car: vehicle.id })}` },
      };
    },
    destroy() { root.remove(); },
  };
}

// ── 兜風 ──
const HOURS = { dawn: 5.6 * 3600, day: 11 * 3600, dusk: 17.6 * 3600, night: 20.5 * 3600 };
const SKY = { clear: { cloud: 0.15, rain: 0, fog: 0 }, overcast: { cloud: 1, rain: 0, fog: 0 }, rain: { cloud: 1, rain: 0.6, fog: 0 }, fog: { cloud: 0.7, rain: 0, fog: 0.9 } };
const TURN = 3;                                          // 換時間時，天色幾秒轉過去

const key = (id, act) => h('button', { type: 'button', 'data-key': id, onclick: act }, h('small', null, t(`cruise.${id}`)), h('b'));
/** 換時間、換天氣的兩顆鈕 */
function skies({ run, trip, ride, win }) {
  let hour = null, sky = null, timer = 0;
  const names = Object.keys(HOURS), kinds = Object.keys(SKY);
  const near = () => { const now = (hour ?? trip.time) % 86400; return now < 4.5 * 3600 || now >= 18.5 * 3600 ? 'night' : now < 7 * 3600 ? 'dawn' : now < 16.5 * 3600 ? 'day' : 'dusk'; };
  // 天色一路轉過去，不是一下子跳成晚上
  const paint = (sec, rate) => win.RideEnv?.set({ clock: { sec: sec % 86400, date: run.date, jump: true }, rate });
  const time = key('time', () => {
    const next = names[(names.indexOf(near()) + 1) % names.length], now = (hour ?? trip.time) % 86400, gone = (HOURS[next] - now + 86400) % 86400;
    clearTimeout(timer);
    paint(now, gone / TURN);
    hour = HOURS[next];
    timer = setTimeout(() => paint(hour, 1), TURN * 1000);
    write(time.lastChild, t(`menu.${next}`));
  });
  const weather = key('sky', () => { sky = kinds[(kinds.indexOf(sky) + 1) % kinds.length]; ride.weather({ ...SKY[sky], snap: false }); write(weather.lastChild, t(`weather.${sky}`)); });
  write(time.lastChild, t(`menu.${near()}`)); write(weather.lastChild, t('weather.auto'));
  return {
    keys: [time, weather],
    get sky() { return sky; },
    /** 外殼剛把時鐘對回行程的時刻：換過時間的再擺回去 */
    paint() { if (hour !== null) paint(hour, 1); },
    destroy() { clearTimeout(timer); },
  };
}
// 開關鈕：按一下換一邊，set 收到新的狀態
function toggle(id, on, set) {
  const show = () => { write(el.lastChild, t(on ? 'cruise.on' : 'cruise.off')); el.setAttribute('aria-pressed', String(on)); }, el = key(id, () => { on = !on; set(on); show(); });
  set(on);
  show();
  return el;
}

function cruise({ vehicle, run, card: host, trip, ride, win, score }) {
  let auto = true, seen = 0, real = 0, m = 0, own = 0, was = null;
  const look = skies({ run, trip, ride, win }), root = host.appendChild(card('cruise', h('div', { class: 'fm-row' }, toggle('auto', auto, (on) => trip.hold(auto = on)), look.keys)));
  return {
    quiet: true,
    get mute() { return auto; },                         // 自動開的時候不用指示牌
    get sky() { return look.sky; },
    paint: look.paint,
    update(snap, dt) {
      real += dt;
      if (was !== null && snap.m > was && snap.m - was < 100) { m += snap.m - was; if (!auto) own += snap.m - was; }
      was = snap.m;
    },
    event(type) { if (type === 'leg' || type === 'finish') seen++; },
    /** 自動開的不算進里程與解鎖 */
    kept: () => ({ ...score.result(), stops: [], distance: Math.round(own) }),
    result() {
      return {
        big: `${kmText(m)} km`, sub: t('free.minutes', { n: Math.max(1, Math.round(real / 60)) }), title: t('cruise.done'),
        why: t('cruise.from', { a: stationName(run.legs[0].from), b: stationName(seen ? run.legs[Math.min(run.legs.length, seen) - 1].to : run.legs[0].from) }),
        rows: [null, [[t('cruise.seen'), t('free.stops', { n: seen })]]],
      };
    },
    destroy() { look.destroy(); root.remove(); },
  };
}

// ── 一直開 ──
// 放開「前進」不是滑行，車站也不必停：說明頁與「這是什麼」換成這裡的說法。回傳的那一支把字換回來
const SAID = { 'intro.go.d': 'roam.go', 'tour.pedal.go': 'roam.pedal', 'intro.brake': 'roam.brake', 'intro.brake.d': 'roam.brake.d' };
export function reword() {
  register(Object.fromEntries(Object.entries(SAID).map(([k, own]) => [k, dict[own]])));
  return () => register(Object.fromEntries(Object.keys(SAID).map((k) => [k, { ...intro, ...tour }[k]])));
}
const AWAY = 120;                                        // 放著不碰超過幾秒，後面的里程就不算進解鎖

function roam({ vehicle, run, card: host, trip, ride, win, score, say, config }) {
  // tally：換頭、繞完一圈都會重新載入，開了多遠要接著算
  const sum = config.tally ?? { m: 0, sec: 0, seen: 0, halts: 0, top: 0, laps: 0, from: run.legs[0].from };
  let was = null, own = 0, idle = 0, age = 1, at = run.legs[0];
  const look = skies({ run, trip, ride, win }), number = h('strong');
  const root = host.appendChild(card('roam', h('p', { class: 'fm-far' }, h('small', null, run.lap ? t('roam.lap', { n: sum.laps + 1 }) : t('free.km')), number), h('div', { class: 'fm-row' }, toggle('keep', store('drive.keep') !== '0', (on) => { trip.keep(on); store('drive.keep', on ? '1' : '0'); }), look.keys)));
  const save = () => book.set('roam', 'now', { dirId: at.dirId, stop: at.legIndex, car: vehicle.id, at: Date.now(), ...(config.mine && { own: config.mine.id }) });
  save();
  if (config.tally) say(run.lap && sum.laps ? t('roam.lapped', { n: sum.laps }) : t('roam.turned', { s: stationName(run.legs.at(-1).to) }), 'good');
  return {
    quiet: true,
    get sky() { return look.sky; },
    paint: look.paint,
    update(snap, dt) {
      const { input, v } = snap;
      sum.sec += dt;
      idle = input.power || input.brake || input.horn ? 0 : idle + dt;
      if (was !== null && snap.m > was && snap.m - was < 100) { sum.m += snap.m - was; if (idle < AWAY) own += snap.m - was; }
      was = snap.m;
      sum.top = Math.max(sum.top, Math.abs(v) * 3.6);
      if ((age += dt) < 0.25) return;
      age = 0;
      write(number, `${kmText(sum.m)} km`);
    },
    event(type, data) {
      if (type === 'leg') { sum.seen++; at = run.legs[data.index]; save(); }
      else if (type === 'arrive') sum.halts++;
    },
    kept: () => ({ ...score.result(), distance: Math.round(own) }),
    /** 現在開到哪一站：停下來或畫面不見了，下次從這裡出發 */
    place: () => ({ dirId: at.dirId, fromStop: at.legIndex, startSec: Math.round(trip.time) % 86400 }),
    /** 到底或繞完一圈：下一趟從哪個時刻、多快接著開 */
    onward(v) {
      sum.seen++;
      if (run.lap) sum.laps++;
      return { v, startSec: Math.round(trip.time) % 86400, tally: sum };
    },
    result() {
      const { index, from, to } = trip.snap.leg, here = trip.snap.phase === 'dwell' ? to : index || !config.tally ? from : at.from;
      return {
        big: `${kmText(sum.m)} km`, sub: t('free.minutes', { n: Math.max(1, Math.round(sum.sec / 60)) }), title: t('roam.done'),
        from: sum.from, to: here, again: t('roam.again'),
        rows: [null, [...(sum.laps ? [[t('roam.laps'), t('roam.count', { n: sum.laps })]] : []), [t('cruise.seen'), t('free.stops', { n: sum.seen })], [t('chase.halts'), t('free.stops', { n: sum.halts })], [t('roam.top'), `${Math.round(sum.top)} km/h`]]],
        at: this.place(),
        share: sum.m > 1000 && { text: t('roam.share', { train: pickText(vehicle.name), from: stationName(sum.from), km: kmText(sum.m) }), url: `https://railisland.tw/drive/?${new URLSearchParams({ free: 'roam', line: at.dirId, from: at.legIndex, car: vehicle.id })}` },
      };
    },
    destroy() { look.destroy(); root.remove(); },
  };
}

const MAKE = { roam, spark, chase, cruise, ring };
export const openScene = (it) => { book = createBook(it.progress); return MAKE[it.config.free](it); };

/** 開完的結算。回傳 again、other、menu；it.leave（已經交班）時主要的鈕是 relief */
export function showScene(id, it, { vehicle, from, to }, root = document.getElementById('resultRoot') ?? document.body.appendChild(h('div', { id: 'resultRoot' }))) {
  root.hidden = false;
  root.classList.add('dm', 'dm-result');
  return new Promise((resolve) => {
    const done = (value) => () => { off(); root.hidden = true; root.replaceChildren(); resolve(value); }, off = onBack(done('menu'));
    const title = it.title ?? t(`${id}.t`), [head, rows] = it.rows ?? [];
    root.replaceChildren(h('main', { class: 'dm-wrap', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', { class: 'dm-head' }, h('button', { type: 'button', class: 'dm-back', 'data-result': 'menu', onclick: done('menu') }, t('result.menu')), h('div', { class: 'dm-plate' }, h('h1', null, title), h('p', null, t('free.tag')))),
      h('section', { class: 'fm-sum' }, it.map ?? picture(vehicle), it.map ? it.to && ends(it.from, it.to) : ends(it.from ?? from, it.to ?? to),
        h('p', { class: 'fm-big' }, h('strong', null, it.big), h('span', null, it.sub)),
        it.fresh && h('p', { class: 'fm-fresh' }, t('free.fresh')),
        it.why && h('p', { class: 'fm-why' }, it.why), it.best && h('p', { class: 'dm-note' }, it.best)),
      it.share && cardBox(it.share),
      it.race && ticket(it.race, undefined, it.week, done('board')),
      it.tip && h('p', { class: 'dm-tip' }, h('b', null, t('free.tip')), it.tip),
      rows && h('section', null, head && h('h2', null, head), h('dl', { class: 'fm-rows' }, rows.map(([a, b]) => h('div', null, h('dt', null, a), h('dd', null, b))))),
      h('div', { class: 'dm-bar' }, it.leave && h('button', { type: 'button', class: 'dm-go', 'data-result': 'relief', onclick: done('relief') }, t('result.relief')), h('button', { type: 'button', class: it.leave ? 'dm-back' : 'dm-go', 'data-result': 'again', onclick: done(it.alone ? 'other' : 'again') }, it.again ?? t('free.again')), !it.alone && !it.week && !it.leave && h('button', { type: 'button', class: 'dm-back', 'data-result': 'other', onclick: done('other') }, t('free.other')))));
    root.scrollTop = 0;
    window.scrollTo(0, 0);
    root.querySelector('.dm-go').focus({ preventScroll: true });
  });
}
