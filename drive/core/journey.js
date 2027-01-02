// 一趟車要走的路線：載入軌道、班次與號誌，換線的地方前後接起來，並準備車窗頁的網址與行程。
import { loadTrack, tainan, underground, forestHead } from './track.js';
import { buildRun, listServices } from './services.js';
import { createBlocks } from './signals.js';
import { LEAD } from './trip.js';
import { span } from './notices.js';
import { actual, dayOf, rehearse, timesOf } from './duty.js';
import { lineStatus } from '../data/vehicles.js';
import { YARDS } from './chase.js';
import { tracksOf } from './passing.js';
import { assignedSide, passingTrack } from '../../ride/tra/runtime/trip/station-tracks.mjs';
import { lineup, unpack } from '../../rail-3d/train-spec.js';

const other = (dirId) => dirId.replace(/-(a|b)$/, (_, d) => (d === 'a' ? '-b' : '-a'));
const two = (n) => String(Math.floor(n)).padStart(2, '0');
const hhmm = (sec) => `${two(sec / 3600 % 24)}:${two(sec / 60 % 60)}`;

// 里程超出這條線時改問隔壁那條，速限、坡度在換線前後才接得上
function join(track, from, to, before, after) {
  const pick = (m) => (after && m > to ? [after.track, m - to + after.from] : before && m < from ? [before.track, m - from + before.to] : [track, m]);
  const at = (name) => (m) => { const [x, k] = pick(m); return x[name](k); };
  const span = (name) => (m0, m1) => { const [x, k] = pick((m0 + m1) / 2); return x[name](k - (m1 - m0) / 2, k + (m1 - m0) / 2); };
  return Object.assign(Object.create(track), { limit: at('limit'), tunnel: at('tunnel'), bridge: at('bridge'), grade: span('grade'), curvature: span('curvature') });
}

// 自由行駛：捷運與輕軌不能超車，跟在前車後面會一路晚點。前面的車提早開，全程離本車至少 AHEAD 秒
const AHEAD = 100, REPLACED = 90;   // 同站前後 90 秒內開的那班由本車頂替，不必挪
function cleared(services, dirId, legs) {
  const mine = legs.filter((l) => l.dirId === dirId), limit = new Map(mine.map((l, i) => [l.legIndex, i ? mine[i - 1].arr : l.dep]));
  const common = (s) => s.legs.filter((l) => l.dirId === dirId && limit.has(l.legIndex));
  const front = services.map((s) => ({ s, on: common(s) })).filter(({ on }) => on.length && on[0].dep < limit.get(on[0].legIndex)
    && !on.some((l) => l.legIndex === mine[0].legIndex && Math.abs(l.dep - mine[0].dep) < REPLACED));
  front.sort((a, b) => (limit.get(a.on[0].legIndex) - a.on[0].dep) - (limit.get(b.on[0].legIndex) - b.on[0].dep));
  const moved = new Map();
  for (const { s, on } of front) {
    const early = Math.max(0, ...on.map((l) => l.dep + AHEAD - limit.get(l.legIndex)));
    for (const l of on) limit.set(l.legIndex, l.dep - early);
    if (early) moved.set(s, { ...s, legs: s.legs.map((l) => ({ ...l, dep: l.dep - early, arr: l.arr - early })) });
  }
  return services.map((s) => moved.get(s) ?? s);
}

// 沒有號誌管的雪橇：單線上不排對向來車，才不會迎面穿過去
const aside = (services, dirId, legs) => services.map((s) => ({ ...s, legs: s.legs.filter((l) => l.dirId !== other(dirId) || legs[legs.length - 1 - l.legIndex]?.tracks !== 1) })).filter((s) => s.legs.length);

/** 這趟的日期每個方向開哪些班次；重播某一天就照那天實際的時刻 */
export async function roster(run) {
  const day = run.duty && await dayOf(run.duty);
  return (dirId) => listServices({ dirId, date: run.date }).then((x) => (day ? actual(day, x, dirId) : x)).catch(() => []);
}

// 即時誤點套進號誌之後，先照班表試開一次：哪班車會讓本車在紅燈前多等很久，那班就照班表開。
// 真的鐵路有調度員改順序，這裡沒有，照套會停在路上好幾分鐘。只試前面一段，更後面的誤點到時候又不一樣了
const MOST = 60, TRIES = 6, AHEAD_OF = 5400;   // 一次最多等幾秒、試幾次、試開車後多久以內
function punctual(track, legs, make) {
  const near = legs.filter((l) => l.dep < legs[0].dep + AHEAD_OF), spare = new Set();
  for (let n = 0; n < TRIES; n++) {
    const walk = rehearse(track, make(spare), near, legs[0].dep), bad = walk?.waits.filter((w) => w.sec > MOST && w.who && !spare.has(w.who));
    if (!walk) return null;
    if (!bad.length) break;
    for (const w of bad) spare.add(w.who);
  }
  return spare;
}

const FOREST = 70;   // 車窗頁裡林鐵的編組長，跟 afr-berth.js 一樣。糖鐵沒有推著走的

// 北投南下始發靠 3 月台。讀檔續玩仍取整趟起點，不能只看玩家現在在哪一站。
const beitouStart = run => run.legs[0].dirId === 'mrt-R-b' && run.legs[0].legIndex === 6;
// 北上開到北投為止的也進 3 月台，島式月台在左，跟全程車同一側
const beitouEnd = run => run.legs.at(-1).dirId === 'mrt-R-a' && run.legs.at(-1).legIndex === 20;

/** 依序排好的 [{ dirId, first, last, track, blocks }]；first、last 是這趟的第幾段站間。news：官方公告（notices.js）。chased：後面有遊戲自己開的快車（chase.js）。late：台鐵的即時誤點（live.js），套了的那條線回傳的 live 是 true */
export async function openLines(run, vehicle, { hold = null, news = [], chased = false, late = null } = {}) {
  const parts = [];
  run.legs.forEach((leg, i) => {
    const part = parts.at(-1);
    if (part?.dirId === leg.dirId && run.legs[i - 1].legIndex + 1 === leg.legIndex) part.last = i;
    else parts.push({ dirId: leg.dirId, first: i, last: i });
  });
  const list = await roster(run);
  await Promise.all(parts.map(async (p) => {
    [p.track, p.services, p.opposite] = await Promise.all([loadTrack(p.dirId, { vehicle }), list(p.dirId), list(other(p.dirId))]);
    // 與車窗共用同一份靠站規則。只覆寫這趟停靠的站，不改共用的 track 快取。
    if (p.dirId.startsWith('tra-')) {
      const stations = p.track.stations.slice(), mine = run.legs.slice(p.first, p.last + 1), yards = (YARDS[p.dirId] ?? '').split(' ');
      // 讓車遊戲不知道快車會在哪一站追上來，能讓的站都先靠邊
      p.tracks = vehicle.free ? new Map() : chased ? new Map(mine.slice(0, -1).map((l) => [l.legIndex + 1, l.stops && yards.includes(stations[l.legIndex + 1].name) ? 'wait' : null])) : tracksOf(mine, p.services, run.no);
      for (let i = p.first; i <= p.last + 1; i++) {
        const k = i <= p.last ? run.legs[i].legIndex : run.legs[p.last].legIndex + 1;
        const before = run.legs[i - 1], after = run.legs[i];
        const track = i > p.first && i <= p.last ? p.tracks.get(k) : null;
        const side = track && passingTrack(`${p.dirId}/${k}`, track, before.stops)?.side || assignedSide(p.dirId, k, run.no, before?.arr, after?.dep, tainan.ground);
        if (side && (!before || before.stops)) stations[k] = { ...stations[k], side: side > 0 ? 'right' : 'left' };
        else if (!before && stations[k].start) stations[k] = { ...stations[k], side: stations[k].start };
      }
      p.track.stations = stations;
    }
    // 靜態表採北投全程班、機捷普通車。換靠同一座島台另一面時同步車窗的進路。
    const alternate = p.dirId === 'mrt-R-b' && beitouStart(run) ? 'R22'
      : /^tymc-A-[ab]$/.test(p.dirId) && vehicle?.rideUnit === 'tymc-express' ? 'A8' : null;
    if (alternate) p.track.stations = p.track.stations.map(s => s.code === alternate ? { ...s, side: 'right' } : s);
    if (alternate === 'A8' && p.track.expressTurnouts) p.track.turnouts = p.track.expressTurnouts;
    if ((alternate === 'R22' || p.dirId === 'mrt-R-a' && beitouEnd(run)) && p.track.beitouTurnouts) p.track.turnouts = p.track.beitouTurnouts;
    if (!run.serviceId && !/^(tra|thsr|afr|tsc|tymc)-/.test(p.dirId)) { p.services = cleared(p.services, p.dirId, run.legs); p.apart = AHEAD; }
    // 直通的神木線由機車在後面推，里程算在車尾：停車點整組往後移一列車長
    if (run.legs[p.first].reverse && !p.track.reverse) for (const l of p.track.legs) { l.stopA -= FOREST; l.stopB -= FOREST; }
    // 接點取停車點：換線的站，兩條線的站界不一定在同一個地方
    const [a, b] = [p.first, p.last].map((k) => run.legs[k].legIndex);
    p.ends = [p.track.legs[a], p.track.legs[b]];
  }));
  parts.forEach((p, i) => {
    const [first, final] = p.ends, came = parts[i - 1]?.ends[1];
    if (came && /^tra-/.test(p.dirId)) {   // 換線的站是同一座月台：停點照來的那條線，側別看接的是哪條
      const { track } = parts[i - 1], at = run.legs[p.first - 1].legIndex + 1, side = track.stations[at].via?.[p.dirId] ?? track.stations[at].side;
      first.stopA = came.stopB - came.length;
      for (const [t, k] of [[track, at], [p.track, run.legs[p.first].legIndex]]) t.stations = t.stations.map((s, n) => (n === k ? { ...s, side } : s));
    }
    p.from = p.track.at(run.legs[p.first].legIndex, first.stopA);
    p.to = p.track.at(run.legs[p.last].legIndex, final.stopB);
  });
  // 換向的地方前後不是同一個方向，不接
  const linked = (a, b) => a && b && !!run.legs[a.last].reverse === !!run.legs[b.first].reverse;
  let gone = 0;   // 開到這條線之前已經走的距離
  const lines = parts.map((p, i) => {
    const [before, after] = [parts[i - 1], parts[i + 1]];
    const track = join(p.track, p.from, p.to, linked(before, p) ? before : null, linked(p, after) ? after : null);
    track.signals = p.track.signalsFrom(p.from - gone);   // 跟畫面上立的位置一樣
    track.posted = track.limit;                             // 線路自己的速限：臨時慢行、一直開都不改它
    if (vehicle.free) Object.assign(track, { limit: () => vehicle.vmaxKmh, limits: [] });
    gone += p.to - p.from;
    const single = new Set(news.filter((n) => n.kind === 'single').flatMap((n) => { const [a, b] = span(n, p.dirId, track.stations.map((s) => s.name)) ?? [0, 0]; return Array.from({ length: b - a }, (_, j) => a + j); }));
    const guest = chased && !i ? { head: null, lock: null, left: 0 } : null;
    const make = (more) => createBlocks(track, vehicle.free ? [] : p.services, { opposite: vehicle.free ? aside(p.opposite, p.dirId, p.track.legs) : p.opposite, run, lengthM: vehicle.lengthM, hold: i ? null : hold, single, guest, apart: p.apart, resting: !vehicle.free, ...more });
    const told = late && !vehicle.free && p.dirId.startsWith('tra-'), spare = told && punctual(track, run.legs.slice(p.first, p.last + 1), (x) => make({ late, spare: x }));
    return { dirId: p.dirId, first: p.first, last: p.last, track, tracks: p.tracks, guest, live: !!spare, blocks: make(spare ? { late, spare } : {}) };
  });
  // 直通別條線：換線之前就看得到那條線的號誌
  parts.forEach((p, i) => { if (linked(p, parts[i + 1])) lines[i].blocks.follow(lines[i + 1].blocks, p.to, parts[i + 1].from); });
  return lines;
}

/** 自由行駛沒有表定時刻：起站前面有車擋著，就改成它走遠了再坐上車，不在月台上乾等 */
export async function clearStart(config, vehicle) {
  let run = await buildRun(config), sec = config.startSec;
  if (config.mode !== 'free' || config.service || vehicle.roam) return run;
  for (let n = 0; n < 5; n++) {
    const [{ track, blocks }] = await openLines(run, vehicle, { chased: config.free === 'chase' }), k = run.legs[0].legIndex, m = track.at(k, track.legs[k].stopA);
    const shut = (t) => blocks.update(t, m).some((p) => p.kmh === 0 && p.m > m && p.m - m < 400 && !/end|junction/.test(p.why));
    let late = 0;
    while (late < 1800 && shut(run.dep - LEAD + late)) late += 5;   // 一坐上車就要通，車長才會準時關門
    if (!late || late >= 1800) break;
    run = await buildRun({ ...config, startSec: sec += late });
  }
  return run;
}

// 車窗頁認不認得這款車：它的客室與登記的路線跟著車走，跨系統的（捷運車上台鐵）用這條線自己的
const group = (dirId) => /^[a-z]+/.exec(dirId)[0];
export const native = (vehicle, dirId) => !!lineStatus(vehicle, dirId) || /^(tra|afr|tsc)$/.test(vehicle.system) && group(dirId) === vehicle.system;

// 從第幾段開始：平常是 0，中斷後接著開的（config.resume）從中斷的那一段
const startOf = (resume) => resume?.trip.k ?? 0;

// 借同系列的車窗頁、但客室與外觀另外做的車
const OWN_SALON = ['blue', 'haifeng', 'shanlan', 'emu100', 'emu200', 'emu300', 'emu1200', 'dr2700', 'mingri'];
const ROOMY = ['seat', 'dbl', 'view', 'tail', 'diner', 'dome'];   // 坐得到人的車廂，貨物行李、臥鋪、敞車不算
/** 車廂內視角用哪一間客室。自製列車挑排法最接近的一間：動車組坐頭車，機車頭列車坐第一節客車；cloth 是座椅布的顏色，upper 是坐在雙層車的上層 */
export function roomOf(vehicle, mine) {
  const unit = vehicle.rideUnit;
  if (!vehicle.own || !mine) return { unit, salon: OWN_SALON.includes(vehicle.id) ? vehicle.id : unit };
  const d = unpack(mine.design), type = d.kind === 'loco' ? lineup(d).find((c) => ROOMY.includes(c.type))?.type : +d.deck === 2 ? 'dbl' : 'seat', own = { cloth: d.paint.seat.slice(1), upper: type === 'dbl' };
  if (d.rail === 'hsr') return { ...own, unit, salon: unit };
  const [u, salon = u] = type === 'view' || type === 'tail' ? ['emu500', 'haifeng']   // 沙發與面窗的座位
    : d.doors >= 3 && d.leaves === 2 && type !== 'diner' && type !== 'dome' ? ['emu900']   // 長椅，跟 rail-3d/train-room.js 的 bench 同一個條件
      : ['flat', 'round', 'knee'].includes(d.nose) && (d.mask === 'none' || d.section === 'round') ? ['e200-chukuang'] : ['emu3000'];
  return { ...own, unit: u, salon };
}

/** 車窗頁的網址 */
export function rideUrl(run, lines, vehicle, { weather, midway = 0, mine, resume } = {}) {
  const { legs } = run, k = startOf(resume), first = legs[k], line = first.dirId;
  const planned = /^(tra|afr|tsc)-/.test(line), page = line.startsWith('tra-') ? 'tra/view' : line.startsWith('mrt-') ? 'view' : 'all/view';
  const q = new URLSearchParams({ line, stop: first.legIndex, drive: 1, tw1at: `${run.date}T${hhmm(k ? first.dep : run.begin ?? run.dep)}` });
  const guest = lines?.find(x => x.dirId === line)?.track?.guestStops;
  if (guest) q.set('guestStops', guest.join(','));
  if (line.startsWith('afr-') && forestHead(vehicle)) {
    q.set('forestCars', vehicle.cars);
    q.set('forestHead', forestHead(vehicle));
  }
  if (/^tymc-A-[ab]$/.test(line) && legs.some(l => l.dirId === line && l.legIndex === (line.endsWith('-a')?7:12) && l.stops === false)) q.set('a9Through','1');
  if (beitouStart(run)) q.set('beitouStart', '1');
  if (beitouEnd(run)) q.set('beitouEnd', '1');
  if (midway) q.set('at', Math.round(midway * lines.find((x) => k <= x.last).track.legs[first.legIndex].duration));   // 自走的車包照自己的秒數跑，不是班表的
  const room = roomOf(vehicle, mine);
  if (room.unit && (!vehicle.roam || native(vehicle, line))) q.set('unit', room.unit);
  if (room.cloth) q.set('cloth', room.cloth);   // 椅布的顏色（runtime/modules/salon/ride-in6.js）
  if (room.upper) q.set('upper', 1);   // 坐在上層（runtime/modules/salon/window.js）
  q.set('body', { emu500: 'emu500-blue', citadis: 'klrt-citadis' }[vehicle.id] || vehicle.id);   // 車外的車身。同系列換色的車、同一條線的兩款輕軌借同一個車窗頁，只有這裡分得出來
  if (vehicle.freight) q.set('freight', vehicle.consistId.replace(/^own-/, ''));   // 車外的貨車：種類-節數（runtime/modules/outside/freight.mjs）
  const set = !mine && !vehicle.freight && vehicle.system === 'tra' && (vehicle.consist?.find((c) => c.id === vehicle.consistId) ?? vehicle.consist?.[0]);
  if (set) q.set('coach', `${set.coach === vehicle.consist[0].coach ? '' : set.coach}-${set.count}`);   // 機車頭後面掛的客車：種類-節數，種類空著是這款車頭平常掛的那一種（runtime/modules/outside/outside.js）
  if (mine) q.set('wear', 1);   // 自製列車：車外照它的塗裝與編組畫（runtime/modules/outside/wear.mjs）
  const no = /^dl(\d\d)$/.exec(vehicle.id)?.[1]; if (no) q.set('loco', `DL-${no}`);   // 林鐵柴油機車共用一份車身，號牌跟著選的車
  if (underground(line)) weather = { cloud: 0 };
  if (weather?.cloud !== undefined) q.set('tw1wx', `rain:${weather.rain || 0},fog:${weather.fog || 0},cloud:${weather.cloud || 0}`);
  if (tainan.ground) q.set('tainan', 'ground');
  if (planned) q.set('externalPlan', 1);
  else if (page === 'all/view') {
    const skip = legs.slice(k).filter((l) => !l.stops).map((l) => l.legIndex);
    q.set('s21from', first.legIndex);
    q.set('s21term', legs.at(-1).legIndex + 1);
    if (skip.length) q.set('s21skip', skip.join(','));
    if (line.startsWith('thsr-') && run.no) q.set('train90', run.no);   // 車窗頁靠車次認出本車，旁邊的車才排得對
  }
  return { url: `/ride/${page}/?${q}`, planned };
}

/** 挑戰：車窗頁排其他列車用的那天時刻。no 是本車，times 問別班車，legs 是本車每段兩頭的 [到, 開] */
export async function rideReplay({ duty, date, no, legs }) {
  const day = await dayOf(duty), ids = [...new Set(legs.map((l) => l.dirId))];
  const lists = await Promise.all(ids.flatMap((id) => [id, other(id)]).map((id) => listServices({ dirId: id, date }).then((x) => actual(day, x, id), () => [])));
  return { no, times: timesOf(day, lists.flat()), legs: legs.map((l, i) => [[legs[i - 1]?.real[1] ?? l.real[0] - 30, l.real[0]], [l.real[1], legs[i + 1]?.real[0] ?? l.real[1] + 30]]) };
}

/** 台鐵與林鐵的行程，交給車窗頁的 trip23.load() */
export function ridePlan(run, lines, vehicle, { midway = 0, mine, resume } = {}) {
  const { legs } = run, k = startOf(resume), leg = legs[k], before = legs[k - 1];
  return {
    train: 'drive', ...(leg.dirId.startsWith('tra-') && run.no && { serviceNo: run.no }), len: vehicle.lengthM, salon: vehicle.roam && !native(vehicle, legs[0].dirId) ? null : roomOf(vehicle, mine).salon, start: { part: lines.findIndex((x) => k <= x.last), leg: leg.legIndex, t: midway ? Math.round(midway * (leg.arr - leg.dep)) : before ? before.turn ? 0 : -Math.min(4, (leg.dep - before.arr) / 2) : -4 },
    stops: [{ name: legs[0].from, arrSec: legs[0].dep - 30, depSec: legs[0].dep, stop: true },
      // track：這一站走哪一股（core/passing.js），換線的站照接點走，不換
      ...legs.map((l, i) => ({ name: l.to, arrSec: l.arr, depSec: legs[i + 1]?.dep ?? l.arr + 30, stop: l.stops, ...(l.dirId.startsWith('tra-') && { track: (legs[i + 1]?.dirId === l.dirId && lines.find((x) => i <= x.last).tracks?.get(l.legIndex + 1)) || null }) }))],
    parts: lines.map(({ dirId, first, last }) => ({
      line: dirId, first: legs[first].legIndex, last: legs[last].legIndex, from: legs[first].from, to: legs[last].to, stop: legs[last].stops,
    })),
  };
}
