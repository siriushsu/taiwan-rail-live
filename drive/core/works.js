// 施工慢行：官方公布、寫明地點、公里數與起訖日期的慢行（data/slow.json，由 scripts/build_drive_slow.mjs 產生）。
// 照這班車開的日期、方向、車次挑，所以選那幾天的班次也遇得到。今日任務、每週挑戰、任務與教學大家條件要一樣，不套。
import { toll } from './incidents.js';

const FILE = new URL('../data/slow.json', import.meta.url);
let book = null;
const clock = (sec) => [sec / 3600, sec % 3600 / 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');

/** 這班車那一天有效的慢行。讀不到就當沒有 */
export async function planned({ config, run }) {
  if (config.daily || config.week || config.missionId || config.lessonId || config.trial) return [];
  const list = await (book ??= fetch(FILE).then((r) => r.json()).catch(() => (book = null, []))), now = `${run.date}T${clock(Math.min(run.dep, 86399))}`;
  return list.filter((w) => !w.except?.includes(String(config.service?.no))).flatMap(({ steps, ...w }) => steps.filter(([a, b]) => a <= now && now <= `${b}T24`).map(([first, last, kmh]) => ({ ...w, kmh, days: [first.slice(0, 10), last] })));
}

/** 落在這一趟的哪裡：跟官方公告（notices.js 的 locate）同一種格式，多帶 slow＝要疊到速限上的每一段 */
export function locateWorks(list, { run, lines, vehicle }) {
  const found = [];
  for (const w of list) for (const line of lines) {
    const { track } = line, { stations } = track, pair = (p) => [p[0], p[1]].map((n) => stations.findIndex((s) => s.name === n)), [i, j] = pair(w.a), ends = [w.a, w.b].map((p) => { const [x, y] = pair(p); return stations[x]?.m + (stations[y]?.m - stations[x]?.m) * p[2]; });
    if (i < 0 || j < 0 || ends.some(Number.isNaN) || Math.sign(j - i) !== w.way) continue;
    const [from, to] = w.at ? stations.find((s) => s.name === w.at).platform : ends.sort((a, b) => a - b), slow = [];
    if (w.stops && !run.legs.some((l, k) => k >= line.first && k <= line.last && (l.to === w.at && l.stops || !k && l.from === w.at))) continue;
    for (let k = line.first; k <= line.last; k++) {
      const { legIndex } = run.legs[k], leg = track.legs[legIndex], a = Math.max(from, track.at(legIndex, leg.stopA)), b = Math.min(to, track.at(legIndex, leg.stopB)), usual = Math.min(track.limit(a), track.limit((a + b) / 2), track.limit(b), vehicle.vmaxKmh);
      if (b - a > 1) slow.push({ leg: k, a, b, kmh: w.kmh, why: 'official', cost: usual > w.kmh ? toll({ m: b - a + vehicle.lengthM, usual, kmh: w.kmh }) : 0 });
    }
    if (!slow.length) continue;
    const a = w.at ?? stations.findLast((s) => s.m <= from + 1).name, b = w.at ?? stations.find((s) => s.m >= to - 1).name;
    found.push({ ...w, id: `works${found.length}`, kind: 'slow', a, b, line, leg: slow[0].leg, last: slow.at(-1).leg, from, to, slow });
  }
  return found;
}
