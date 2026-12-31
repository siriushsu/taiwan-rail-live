// 今日任務：題目先排好存在 data/daily.json（scripts/build_drive_daily.mjs 產生），同一天大家開的都一樣。檔裡沒有的日子照日期當場抽，不排名。
import { underground } from './track.js';
import { usualHalts } from './halts.js';
import SPOTS from '../data/spot_legs.js';

const STOP = { metro: 1, agt: 1, tram: 3, forest: 3, steam: 3 };
const LENGTH = { hsr: 1, metro: 2500, agt: 2500, tram: 1500, forest: 2500 };   // 開多遠（公尺）才換下一站收尾
const SKY = [[0, 0, 0], [0, 0, 0], [0.5, 0, 0], [1, 0, 0], [1, 0.6, 0], [1, 1, 0.2], [0.7, 0, 0.9]];
const HOURS = [6.2, 8, 10, 13.5, 17.3, 19.5, 22];

function dice(text) {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return (n) => {
    a = a + 0x6D2B79F5 | 0;
    let x = Math.imul(a ^ a >>> 15, 1 | a);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) % n;
  };
}

/** 抽一題，欄位跟題目檔一樣：dir 方向、from／to [站序, 站名]、car 車款、at 幾點開（秒）、sky [雲, 雨, 霧]、goals 目標、n 停幾站、sec 表定幾秒（當場抽的不知道）。
 * 有的車不是每站都停：起訖都挑它平常會停的站，中途停哪幾站寫在 via，沒寫就是每站都停。halts 是 loadHalts() 的結果 */
export function draw(seed, { lines, vehicles, status, halts }) {
  const roll = dice(seed), pick = (list) => list[roll(list.length)];
  const dir = pick(pick(lines).dirs), { stations } = dir;
  const namesOf = (v) => usualHalts(halts, v, dir.id, stations), fits = vehicles.filter((v) => status(v, dir.id) && !(namesOf(v)?.length < 2));
  const here = fits.filter((v) => status(v, dir.id) === 'real' && !v.fictional), v = pick(here.length ? here : fits), names = namesOf(v);
  const calls = stations.map((_, i) => i).filter((i) => !names || names.includes(stations[i].name)), far = LENGTH[v.kind] ?? 6000, last = calls.length - 1;
  const a = roll(last), from = calls[a];
  let b = a + 1;
  while (b < last && b < a + 4 && Math.abs(stations[calls[b]].s - stations[from].s) < far) b++;
  const to = calls[b];
  // 輕鬆模式的平穩看那杯水；蒸汽與林鐵跟著指示開也常晚一點，不考準點
  let more = pick([{ k: 'onTime', sec: 30 }, { k: 'cup', left: 8, n: 8 }, { k: 'limit' }, { k: 'noPenalty' }]);
  if (more.k === 'onTime' && /steam|forest/.test(v.kind)) more = { k: 'limit' };
  const sky = pick(SKY);
  const spots = (SPOTS[dir.id]?.[v.loco ? 1 : 0] ?? []).slice(from, to).reduce((a, b) => a + b, 0), n = Math.min(3, Math.max(1, spots - 1));   // 留一次沒打到的餘地
  return {
    dir: dir.id, from: [from, stations[from].name], to: [to, stations[to].name], car: v.id, at: Math.round(pick(HOURS) * 3600), sky: underground(dir.id) ? SKY[0] : sky,
    goals: [{ k: 'stop', m: STOP[v.kind] ?? 2 }, more, { k: 'noEmergency' }, ...(spots ? [{ k: 'greet', n }] : [])], ...(names && { via: calls.slice(a + 1, b).map((i) => stations[i].name) }), n: b - a, sec: null,
  };
}

/** 題目檔；讀不到回 null */
export const loadBook = () => fetch(new URL('../data/daily.json', import.meta.url)).then((r) => (r.ok ? r.json() : null)).catch(() => null);

/** lines 是路線目錄；status(車種, 方向) 回 'real' 的是那條線真的有跑的車；book 是 loadBook() 的結果。ranked：這一題排好在檔裡，可以排名 */
export function daily(date, { book, ...pool }) {
  const ready = book?.days[date], { dir, from, to, car, at, sky: [cloud, rain, fog], goals, via = 'all', n, sec } = ready ?? draw(date, pool);
  return {
    id: 'daily', key: `daily ${date}`, board: date, kind: 'gap', goals, n, sec, ranked: !!ready,
    config: { mode: 'mission', dirId: dir, fromStop: from[0], toStop: to[0], stops: via, vehicleId: car, service: null, date, startSec: at,
      weather: { cloud, rain, fog }, assist: 'easy', simple: true, timed: goals.some((g) => g.k === 'onTime') },
  };
}
