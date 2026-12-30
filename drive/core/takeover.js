// 從地圖或列車視角接手一班車：現在開到哪就從哪開始，開幾分鐘就收尾，不必選路線、班次與車種。
import { listServices, network, pathOf, today } from './services.js';
import { brakeRate } from './physics.js';
import { loadTrack } from './track.js';
import { clock } from './notices.js';
import { createLine, tm2 } from '../../ride/tra/runtime/trip/track.mjs';
import { VEHICLES, byId } from '../data/vehicles.js';

const SOON = 35;                                           // 離下一站不到幾秒，就從下一站開始
const LEAD = 300;                                          // 離下一站超過 MOST 秒，就從還有 LEAD 秒的地方開始
const LEAST = 240, MOST = 540;                             // 一趟開滿 LEAST 秒就在下一站收尾；再多一站會超過 MOST 秒就不加
const REACT = 3, FIRM = 0.65;                              // 從地圖過來：看到該煞車到踩下去幾秒、用幾成的煞車。這樣還停不到下一站，才改從下一站開始
const NEAR = 400, WIDE = 6000, OFF = 200;                  // 地圖的位置先在站間比例附近幾公尺找，再往外找多遠；離軌道這麼遠就不採用
const LATE = 7200;                                         // 晚超過這麼多秒的不當誤點：地圖調過時間
const CREEP = 5;                                           // 半路停著等的車，用時速幾公里慢慢接起來

// 班表的車種和列車視角畫的不一定同一款：照正坐著的那一款，兩邊的駕駛台才一樣
function seated(unit, own) {
  if (!unit || byId(own)?.rideUnit === unit && !byId(unit)) return own;
  return (byId(unit) ?? VEHICLES.find((v) => v.rideUnit === unit && v.active))?.id ?? own;
}

// 經緯度落在這條線的第幾公尺。林鐵會繞圈疊過自己、環狀線頭尾相接，所以離 guess 近的優先
async function locate(dirId, lon, lat, guess) {
  const line = createLine(await pathOf(dirId)), [near, wide] = [NEAR, WIDE].map((span) => line.project(...tm2(lon, lat), guess, span));
  const at = Math.abs(near.s - guess) < NEAR && near.d < wide.d + 20 ? near : wide;   // 夾在範圍邊上的不算找到
  return at.d < OFF ? at.s : null;
}

/** 地圖正把它畫在哪：第 k 段、離這段的起站 mid 公尺（整列車的中間）、時速、是不是停在站上。經緯度用不了就照站間比例，都沒有就回 null */
async function mapped(q, legs, here) {
  const { dirs } = await network(), at = (l, end = 0) => dirs.get(l.dirId).stations[l.legIndex + end].s, size = (l) => at(l, 1) - at(l);
  const [lon, lat] = (q.get('at') ?? '').split(',').map(Number), part = parseFloat(q.get('f')), guess = at(legs[here]) + (part >= 0 ? Math.min(1, part) : 0.5) * size(legs[here]);
  const s = (lon && lat ? await locate(legs[here].dirId, lon, lat, guess).catch(() => null) : null) ?? (part >= 0 ? guess : null);
  if (s === null) return null;
  // 誤點的車，畫的位置可能跟時刻表差一兩站
  const beside = (k, n) => legs[k + n]?.dirId === legs[k].dirId && legs[k + n].legIndex === legs[k].legIndex + n;
  let k = here;
  while (s >= at(legs[k], 1) && beside(k, 1)) k++;
  while (s < at(legs[k]) && beside(k, -1)) k--;
  let mid = Math.min(size(legs[k]), Math.max(0, s - at(legs[k])));
  const halt = q.has('halt'), kmh = q.has('kmh') ? Math.max(0, parseFloat(q.get('kmh')) || 0) : null, over = halt && mid > size(legs[k]) / 2 && k === legs.length - 1;
  if (halt && !over) { if (mid > size(legs[k]) / 2) k++; mid = 0; }
  return { k, mid, halt, over, kmh, size };
}

// 地圖上的時速可能比開車頁那裡的速限高，接手只能照速限；說明頁也要寫接手之後真的那個時速
async function legal(kmh, { dirId, legIndex }, part, vehicle) {
  const track = await loadTrack(dirId, { vehicle }), { stopA, stopB } = track.legs[legIndex];
  return Math.min(Math.max(CREEP, kmh), 0.98 * track.limit(track.at(legIndex, stopA + part * (stopB - stopA))));
}

// 時速越低煞得越有力（高鐵差一倍），所以從現在的速度一路累加到停，才是真的要多長才停得下來
function reach(v, rate) {
  let far = v * REACT;
  for (let u = v; u > 0; u -= 0.5) far += Math.min(0.5, u) * u / (FIRM * rate(u));
  return far;
}

// 停站就有加減速（每秒 0.8 公尺），走到 x 公尺時用掉這段時間的幾成。車窗頁先開到這附近，按出發才不會跳一下
export function share(x, M, T, starts, stops) {
  const k = 0.8, n = starts + stops, left = T * T - 2 * n * M / k, v = !n ? M / T : left > 0 ? k * (T - Math.sqrt(left)) / n : 2 * M / T;
  const up = v / 2 * v / k, t = starts && x < up ? Math.sqrt(2 * x / k) : stops && M - x < up ? T - Math.sqrt(2 * (M - x) / k) : (starts ? v / k : 0) + (x - (starts ? up : 0)) / v;
  return Math.min(1, Math.max(0, t / T));
}

/**
 * q：{ line 方向, stop 第幾段站間, sec 當天第幾秒, no 車次, car 列車視角畫的是哪一款（它的代號） }。service：不在官方班表裡的車（自製列車、core/special.js 的），直接給它的站間。seen：列車視角裡它真的在哪 { s 這一段第幾公尺, v 時速 }，沒有就照時刻表算。找不到班次回 null。
 * 從地圖來的（from=map）多了 { at 經緯度, f 站間走了幾成, kmh 時速, halt 停在站上 }：就從那個地方、那個速度開始，下一站再遠也不跳。
 * 回傳的 at 是同一個地方、同樣的速度：s 是車頭在這一段第幾公尺，f 是整列車的中間走了幾成；lead 是停在月台時還有幾秒開車；jump 是接不起來的理由：'skip' 往前快轉到離下一站 LEAD 秒、'next' 改從下一站、'last' 到終點了退回一點。
 * behind 是這班車真的晚了幾秒（現在幾點減掉遊戲開始的時刻），其他列車要跟著算（core/live.js）；快轉過的是 0。
 * spot 是從地圖半路接手時，說明頁要講的位置 { a, b 在哪兩站之間, to 下一個停靠站, left 還有幾公尺, kmh, far 很遠 }。
 */
export async function takeover(q, { date = today(), seen = null, service: own = null } = {}) {
  const dirId = q.get('line'), index = Number(q.get('stop')), sec = Number(q.get('sec')), no = q.get('no');
  const list = own ? [own] : dirId ? await listServices({ dirId, date }).catch(() => []) : [];
  const apart = (x) => ((x - sec) % 86400 + 129600) % 86400 - 43200;       // 跨午夜也比得對
  const on = (svc) => svc.legs.findIndex((l) => l.dirId === dirId && l.legIndex === index);
  const off = (svc) => { const l = svc.legs[on(svc)]; return l ? Math.abs(apart((l.dep + l.arr) / 2)) : Infinity; };
  const service = no ? list.find((x) => Number(x.no) === Number(no) && on(x) >= 0) : list.reduce((a, b) => (a && off(a) <= off(b) ? a : b), null);
  if (!service || on(service) < 0) return null;
  const most = service.loose ? Infinity : MOST;             // 雪橇一路飛到底，不快轉
  const vehicleId = seated(q.get('car'), service.vehicleId), map = q.get('from') === 'map' ? await mapped(q, service.legs, on(service)).catch(() => null) : null;
  // 從地圖來的、不在班表裡的整趟車都算，換線照樣接著開；其他的只開車窗正在走的這條線
  const legs = map || service.special ? service.legs : service.legs.filter((l) => l.dirId === dirId), here = legs.findIndex((l) => l.dirId === dirId && l.legIndex === index);
  const now = (legs[here].dep + legs[here].arr) / 2 - apart((legs[here].dep + legs[here].arr) / 2), last = legs.length - 1;
  const halt = (k) => { const i = legs.findIndex((l, n) => n >= k && l.stops); return i < 0 ? last : i; };
  const real = Number.isFinite(seen?.s) && Number.isFinite(seen?.v) ? seen : null;   // 少一樣就照時刻表算
  const moving = map ? !map.halt : real ? real.v > 3 : now > legs[here].dep + 3;
  let first = here, start = moving ? Math.max(now, legs[here].dep + 4) : now, jump = null, spot = null;
  if (map) {
    const { k, mid, size, over } = map, { dep, arr } = legs[k], stop = halt(k), v = (map.kmh ?? size(legs[k]) / (arr - dep) * 3.6) / 3.6;
    const left = legs.slice(k, stop + 1).reduce((sum, l) => sum + size(l), -mid), ends = () => { jump = 'last'; return Math.max(dep + 4, legs[stop].arr - 90); };
    first = k; start = dep;
    if (over) start = ends();
    else if (moving && left < reach(v, brakeRate(byId(vehicleId)))) {
      if (stop < last) { first = stop + 1; start = legs[first].dep; jump = 'next'; } else start = ends();
    } else if (moving || k && !legs[k - 1].stops) {
      start = Math.max(dep + 4, dep + (arr - dep) * Math.min(0.99, share(mid, size(legs[k]), arr - dep, !k || legs[k - 1].stops, legs[k].stops)));
      spot = { a: legs[k].from, b: legs[k].to, to: legs[stop].to, left, kmh: map.kmh === null ? null : await legal(map.kmh, legs[k], mid / size(legs[k]), byId(vehicleId)), far: legs[stop].arr - start > MOST };
    }
  } else if (moving || now > legs[here].dep + 30) {
    const stop = halt(here), rest = legs[stop].arr - start;
    if (rest < SOON && stop < last) { first = stop + 1; start = legs[first].dep; if (moving) jump = 'next'; }
    else if (rest < SOON) { start = Math.max(legs[here].dep + 4, legs[stop].arr - 90); jump = 'last'; }
    else if (rest > most) { start = legs[stop].arr - LEAD; jump = 'skip'; }
  } else start = Math.min(now, legs[here].dep);
  const due = legs[halt(first)].arr;
  if (!map && start <= legs[first].dep && due - legs[first].dep > most) { start = due - LEAD; jump = 'skip'; }
  while (first < last && start >= legs[first].arr) first++;
  while (first > 0 && start < legs[first].dep) { if (legs[first - 1].stops) { start = legs[first].dep; break; } first--; }
  if (first > 0 && !legs[first - 1].stops) start = Math.max(start, legs[first].dep + 4);   // 這班車不停這一站，不能從月台等開車
  const { dep, arr } = legs[first], midway = start > dep + 3 ? (start - dep) / (arr - dep) : 0;

  let end = halt(first);
  while (end < last && legs[end].arr - start < LEAST) {
    const next = halt(end + 1);
    if (legs[next].arr - start > MOST) break;
    end = next;
  }
  let edge = first;                                        // 分享的連結只認得一條線
  while (edge < end && legs[edge + 1].dirId === legs[edge].dirId) edge++;
  const at = !midway || jump ? null : spot ? { f: map.mid / map.size(legs[first]), v: spot.kmh === null ? undefined : spot.kmh / 3.6 } : moving && real ? { s: real.s, v: real.v / 3.6 } : null;
  const lead = midway ? null : Math.max(0, dep - now), gap = ((clock() - (midway ? start : dep - lead)) % 86400 + 129600) % 86400 - 43200;
  return {
    mode: 'service', challenge: true, dirId: legs[first].dirId, fromStop: legs[first].legIndex, toStop: legs[edge].legIndex + 1, span: map ? end - first + 1 : null, through: false, midway, jump,
    at, spot, map: !!map, lead, behind: !jump && gap > 0 && gap < LATE ? gap : 0,
    service, vehicleId, date, startSec: dep, weather: 'auto', assist: 'easy', simple: true, events: false,
  };
}
