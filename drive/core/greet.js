// 路邊等著打招呼的人：決定哪些地方有人、什麼時候可以鳴笛、有沒有打到招呼。
import { t } from '../i18n/index.js';

const SHARE = { day: 0.8, night: 0.25 };                    // 有人的地方佔幾成
const APART = 900, CLOSE = 500;                           // 兩個有人的地方至少隔幾公尺；每個點都有人的時候也別太擠
const AFTER = 150;                                         // 起步後幾公尺內不安排；停車點前留多遠照車速與煞車力算，煞車時不必分心
const GAP = 1200;                                          // 空這麼長的一段，補一個在路邊看火車的人
const AHEAD = 1200, PAST = 200, GONE = 400;                // 表裡列前方與後方多遠；機車在後面推的路段鏡頭朝後，過了才看得到，留遠一點
const NEAR = 40;                                           // 再近就在鏡頭旁邊了，看不到揮手
const PEOPLE = /^(tra|afr|krtc-C|ntdlrt|ntalrt)-/;         // 平面上會有人靠近軌道的線：台鐵、林鐵、輕軌
const FRESH = 2;                                           // 按住超過幾秒的笛不算

/** 這個方向沿線會不會有人等著打招呼 */
export const friendly = (dirId) => PEOPLE.test(dirId);

function hash(text) {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  a = Math.imul(a ^ a >>> 15, 2246822507);
  return (a ^ a >>> 13) >>> 0;
}

/**
 * run、lines 同 createTrip。night()：現在是不是夜裡。sure：每個點一定有人。
 * update(snap, dt) 回傳目前範圍內的人；tally() 回傳結算。
 */
export function createGreet({ run, lines, vehicle, date, sure = false, night = () => false, emit = () => {} }) {
  const trip = `${date}|${run.serviceId ?? `${run.legs[0].dirId}|${run.legs[0].dep}`}`;
  const lineOf = (k) => lines.find((x) => k >= x.first && k <= x.last);
  const known = new Map(), list = [];                      // known 裡沒人的是 null
  const slow = 1.1 * vehicle.brake.serviceKmhs / 3.6 * (vehicle.loco ? 0.85 : 1);   // 請玩家煞車的減速度的兩倍
  let line = null, spots = [], odo = 0, lastAt = -Infinity, seen = false, was = false, held = 0, done = 0, total = 0, past = PAST;

  // 這條線上會安排人的範圍：起步後到下一個停車點前
  function spans(of) {
    const out = [];
    let open = true;
    for (let k = of.first; k <= of.last; k++) {
      const { legIndex, stops } = run.legs[k], { stopA, stopB } = of.track.legs[legIndex], m = of.track.stations[legIndex].m;
      const v = Math.min(of.track.limit(m + stopB - 400), vehicle.vmaxKmh) / 3.6;
      if (open) out.push([m + stopA + AFTER, 0]);
      out.at(-1)[1] = m + stopB - (stops ? v * v / slow + 5 * v : 0);
      open = stops;
    }
    return out;
  }

  function enter(next) {
    // 換線之後里程重新算，間隔要接得上
    if (line) { odo += line.track.length; }
    line = next;
    const ok = spans(line);
    spots = line.track.spots.filter((x) => ok.some(([a, b]) => x.m >= a && x.m <= b));
    if (PEOPLE.test(line.track.id)) for (const [a, b] of ok) spots.push(...roadside(line.track, a, b));
    spots.sort((x, y) => x.m - y.m);
  }

  // 沒有平交道也沒有景點的長路段：挑路基上平直的地方，隧道、橋和別的點附近都不要
  function roadside(track, a, b) {
    const out = [], edge = [a - GAP / 2, ...spots.map((x) => x.m).filter((m) => m > a && m < b).sort((x, y) => x - y), b + GAP / 2];
    const clear = (m) => [-60, 0, 60].every((d) => !track.tunnel(m + d) && !track.bridge(m + d)) && Math.abs(track.curvature(m - 60, m + 60)) * track.limit(m) < 0.2   // 開得慢的線，彎一點也看得到人
      && !track.stations.some((x) => Math.abs(x.m - m) < 250) && !track.turnouts.some((x) => Math.abs(x.m - m) < 150);
    for (let i = 1; i < edge.length; i++) {
      const parts = Math.floor((edge[i] - edge[i - 1]) / GAP);
      for (let k = 1; k < parts; k++) {
        const at = edge[i - 1] + (edge[i] - edge[i - 1]) * k / parts, m = [0, 60, -60, 120, -120, 180, -180, 240, -240].map((d) => Math.round(at + d)).find((x) => x >= a && x <= b && clear(x));
        if (m) out.push({ m, kind: 'view', id: `r${track.id}-${m}`, side: hash(`${track.id}${m}`) % 2 ? 1 : -1, name: t('greet.roadside') });
      }
    }
    return out;
  }

  function meet(spot, dist) {
    const key = `${line.track.id}|${spot.id}`;
    if (!known.has(key)) {
      const roll = hash(`${trip}|${spot.id}`), at = odo + spot.m;
      // 第一次看到就已經太近（半路接手），不安排
      const here = !(seen ? dist < NEAR : dist < AFTER) && at - lastAt >= (sure ? CLOSE : APART) && (sure || roll % 1000 < 1000 * SHARE[night() ? 'night' : 'day']);
      if (here) lastAt = at;
      known.set(key, here ? { id: spot.id, kind: spot.kind, name: spot.name, m: spot.m, side: spot.side, seed: roll, dist, state: 'ahead' } : null);
    }
    return known.get(key);
  }

  function update(snap, dt = snap.dt ?? 0) {
    const here = lineOf(snap.leg.index);
    if (here !== line) enter(here);
    past = run.legs[snap.leg.index].reverse ? GONE : PAST;
    const horn = !!snap.input?.horn, v = Math.abs(snap.v || 0);
    held = horn ? (was ? held + dt : 0) : 0;
    was = horn;
    list.length = 0;
    for (const spot of spots) {
      const dist = spot.m - snap.m;
      if (dist > AHEAD || dist < -past) continue;
      const f = meet(spot, dist);
      if (!f) continue;
      f.dist = dist;
      // 照車速留 6 到 9 秒，一旦可以鳴笛就不收回
      if (f.state === 'ahead' && dist >= NEAR && dist <= NEAR + Math.max(30, v * Math.max(6, 9 - v / 10))) f.state = 'now';
      if (f.state === 'now' && horn && held < FRESH) {
        f.state = 'done';
        done++; total++;
        emit('greet', { id: f.id, kind: f.kind, name: f.name, done, total });
      } else if (f.state !== 'done' && f.state !== 'missed' && dist < NEAR) {
        const could = f.state === 'now';
        f.state = 'missed';
        if (could) { total++; emit('greetMiss', { id: f.id }); }
      }
      list.push(f);
    }
    seen = true;
    return list.sort((a, b) => a.dist - b.dist);
  }

  // 範圍內沒有人等著的平交道：車窗頁只搭遮斷機與路面
  const bare = new Map();
  function crossings(snap) {
    const out = [];
    for (const c of line.track.crossings ?? []) {
      const dist = c.m - snap.m;
      if (dist > AHEAD || dist < -past || list.some((f) => f.kind === 'crossing' && Math.abs(f.m - c.m) < 15)) continue;
      const key = `${line.track.id}|${c.m}`;
      if (!bare.has(key)) bare.set(key, { id: line.track.spots.find((x) => x.kind === 'crossing' && x.m === c.m)?.id ?? key, kind: 'crossing', name: c.name, m: c.m, side: 1, seed: hash(key), state: 'none' });
      out.push(Object.assign(bare.get(key), { dist }));
    }
    return out;
  }

  return {
    update, crossings,
    tally: () => ({ done, total, list: [...known.values()].filter((f) => f?.state === 'done').map(({ id, kind, name }) => ({ id, kind, name })) }),
  };
}
