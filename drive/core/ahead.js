// 接下來會遇到的事，由近到遠：速限、號誌、車站、上下坡、隧道、平交道、無電區。畫在儀表的「前方」（ui/hud.js）。
import { stationName } from '../i18n/index.js';

const STEP = 10, LOOK = 60;                               // 每幾公尺看一次；往前看幾秒的路
const NEAR = 2000, FAR = 6000;                            // 至少、最多看幾公尺
const HILL = { g: 10, m: 300, gap: 300 };                 // 幾‰以上、連續幾公尺才算一段坡；中間平不到幾公尺算同一段
const RISE = { kmh: 10, m: 300 };                         // 速限提高多少、維持幾公尺才值得說
const SIGHT = 300;                                        // 輕軌的路口號誌一下就換，幾公尺內才說
const GAP = 60;                                           // 兩個隧道隔不到幾公尺算同一個

/** whistle：平交道要不要玩家鳴笛。neutral：無電區 [{ m }]。notices：這條線上的官方公告（notices.js）。回傳 list(snap, n)：最近的 n 件，下一站一定在裡面 */
export function createAhead({ track, vehicle, whistle, neutral = [], notices = [] }) {
  const { lengthM = 0, vmaxKmh = Infinity } = vehicle, limit = (m) => Math.min(track.limit(m), vmaxKmh);
  let from = Infinity, to = -Infinity, found = [], shown = [];

  // 線路上不會動的，走一段才重找一次。從車尾找起，車尾還沒離開的速限才不會不見
  function scan(m, range) {
    from = Math.floor((m - lengthM) / STEP) * STEP - STEP; to = m + range;
    found = [];
    const slope = (x) => { const g = track.grade(x, x + 5 * STEP); return Math.abs(g) >= HILL.g ? Math.sign(g) : 0; };
    let kmh = limit(from), hill = slope(from), start = from, was = { hill: 0, end: -Infinity };
    for (let x = from + STEP; x <= to; x += STEP) {
      const next = limit(x);
      if (next !== kmh) {
        let a = x - STEP, b = x;
        while (b - a > 1) { const mid = (a + b) / 2; if (limit(mid) === kmh) a = mid; else b = mid; }
        const sign = track.limits.findLast((s) => s.m <= b + 1);
        if (next < kmh) found.push({ id: `limit${Math.round(b)}`, kind: 'slower', m: b, kmh: next, bend: !!sign?.radius && b - sign.m < 15 });
        else if (next - kmh >= RISE.kmh && limit(b + lengthM + RISE.m) >= next) found.push({ id: `limit${Math.round(b)}`, kind: 'faster', m: b + lengthM, kmh: next });   // 車尾離開才算
        kmh = next;
      }
      const s = slope(x);
      if (s !== hill) { if (hill && x - start >= HILL.m) was = { hill, end: x }; hill = s; start = x; }
      if (hill && x - start === HILL.m && start > from && (hill !== was.hill || start - was.end > HILL.gap)) found.push({ id: `hill${start}`, kind: hill > 0 ? 'up' : 'down', m: start });
    }
    let last = -Infinity;
    for (const [a, b] of track.tunnels ?? []) { if (a > from && a < to && a - last > GAP) found.push({ id: `tunnel${Math.round(a)}`, kind: 'tunnel', m: a, long: b - a }); last = b; }
    for (const c of track.crossings ?? []) if (c.m > from && c.m < to) found.push({ id: `cross${Math.round(c.m)}`, kind: 'crossing', m: c.m, whistle });
    for (const q of neutral) if (q.m > from && q.m < to) found.push({ id: `neutral${Math.round(q.m)}`, kind: 'neutral', m: q.m });
  }

  return (snap, n = 4) => {
    const { m, leg, toStop, safety } = snap, range = Math.max(NEAR, Math.min(FAR, Math.abs(snap.v) * LOOK));
    if (m < from || m + range > to) scan(m, range + 20 * STEP);
    // 列出來了就留著，車慢下來、看得比較近也不收回
    const list = found.filter((x) => x.m > m && (x.m - m < range || shown.includes(x.id)) && !(x.kind === 'crossing' && safety.system === 'sight')).map((x) => ({ ...x, dist: x.m - m }));
    const sig = snap.signals?.find((x) => x.m > m && x.wayside), red = sig?.kmh === 0;
    if (sig && sig.why !== 'end' && sig.m - m < (safety.system === 'sight' ? SIGHT : range) && (red || sig.kmh > 0 && sig.kmh < 100 && /yellow|double/.test(sig.aspect))) list.push({ id: `signal${Math.round(sig.m)}`, kind: red ? 'red' : 'yellow', m: sig.m, dist: sig.m - m, kmh: sig.kmh });
    if (safety.targetKind === 'train' && safety.targetDist < range) list.push({ id: 'train', kind: 'train', dist: safety.targetDist });
    const stop = toStop > 0 && { id: `stop${leg.index}`, kind: leg.turn ? 'turn' : leg.stops ? 'stop' : 'pass', dist: toStop, name: stationName(leg.to) };
    if (stop) list.push(stop);
    // 官方公告：還沒到的照遠近排；已經在那一段裡，就一直留在最下面
    const note = notices.find((x) => m < x.to - 1 && x.from - m < range), here = note && m >= note.from, told = note && { id: note.id, kind: 'notice', notice: note, m: Math.max(m, note.from), dist: Math.max(0, note.from - m) };
    if (told && !here) list.push(told);
    shown = list.map((x) => x.id);
    const most = here && n > 1 ? n - 1 : n, top = list.sort((a, b) => a.dist - b.dist).slice(0, most);
    if (stop && !top.includes(stop)) top[most - 1] = stop;
    return here && n > 1 ? [...top, told] : top;
  };
}
