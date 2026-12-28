// 本週挑戰與兩個榜共用的規則：這週是哪一題、成績怎麼換算。遊戲與伺服器（scripts/drive_rank.mjs）都讀這一份。
// 榜的名字 board：每日榜是日期 2026-12-28，每週榜是 w 加那週的星期一 w2026-12-28。
import POOL from '../data/weekly.js';

const DAY = 864e5, FIRST = Date.parse('2026-12-28');       // 題庫第一題是這一週
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/** 那一天所在那週的星期一 */
export const monday = (date) => iso(Date.parse(date) - (Date.parse(date) / DAY + 3) % 7 * DAY);
/** 往後 n 週的星期一 */
export const later = (week, n = 1) => iso(Date.parse(week) + 7 * n * DAY);
export const isWeek = (board) => board[0] === 'w';
export const boardOf = (date) => `w${monday(date)}`;
/** 這一週的題目 */
export function topic(week) {
  const i = (Date.parse(week) - FIRST) / DAY / 7 % POOL.length;
  return POOL[(i + POOL.length) % POOL.length];
}

/** 欄位跟 daily() 回的一樣，選單與成績頁照用 */
export function weekly(week) {
  const { kind, free, dir, from, to, car, at, sky: [cloud, rain, fog], goals = [], n, sec } = topic(week);
  return {
    id: 'weekly', key: `weekly ${week}`, board: `w${week}`, kind, goals, n, sec, ranked: true,
    config: { mode: free ? 'free' : 'mission', ...(free && { free }), dirId: dir, fromStop: from[0], toStop: to[0], vehicleId: car, service: null, date: week, startSec: at, weather: { cloud, rain, fog }, assist: 'easy', simple: true, events: false },
  };
}

// 榜上一律存「越小越前面」的整數。gap 是 0.01 秒合計；far、pass 用一個大數字去減，讓過的班數先比，一樣多再比開多遠
const TOP = 1e9, EACH = 1e6;
export const cost = (kind, { gap = 0, far = 0, pass = 0 }) => (kind === 'gap' ? gap : TOP - pass * EACH - far);
export const worth = (kind, score) => (kind === 'gap' ? { gap: score } : { pass: Math.floor((TOP - score) / EACH), far: (TOP - score) % EACH });

/** 照文字固定下來的亂數，0 到 1：同一週每個人遇到的一樣 */
export function seeded(text) {
  let a = 2166136261;
  for (const c of text) a = Math.imul(a ^ c.charCodeAt(0), 16777619);
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let x = Math.imul(a ^ a >>> 15, 1 | a);
    x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 2 ** 32;
  };
}
