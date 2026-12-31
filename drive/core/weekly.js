// 本週挑戰與排行榜共用的規則：這週是哪幾題、成績怎麼換算。遊戲與伺服器（scripts/drive_rank.mjs）都讀這一份。
// 榜的名字 board：每日榜是日期 2027-01-04；每週榜是 w 加日期，那週的星期一、二、三各代表第一、二、三題（w2027-01-04、w2027-01-05、w2027-01-06），
// 三題都是整週開放。2026-12-28 那週只有一題。
import WEEKS, { FIRST } from '../data/weekly.js';

const DAY = 864e5, ALONE = '2026-12-28', START = '2027-01-04';   // 只有一題的那週、一週三題從哪週開始
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

/** 那一天所在那週的星期一 */
export const monday = (date) => iso(Date.parse(date) - (Date.parse(date) / DAY + 3) % 7 * DAY);
/** 往後 n 週的星期一 */
export const later = (week, n = 1) => iso(Date.parse(week) + 7 * n * DAY);
export const isWeek = (board) => board[0] === 'w';
const day = (date, n) => iso(Date.parse(date) + n * DAY);
/** 這個榜從哪天開始；每週榜是那週的星期一 */
export const dateOf = (board) => (isWeek(board) ? monday(board.slice(1)) : board);
/** 這個榜哪一天凌晨零點截止 */
export const endOf = (board) => day(dateOf(board), isWeek(board) ? 7 : 1);
/** 這一週有哪幾個榜 */
export function boardsOf(week) {
  if (week < START) return week === ALONE ? [`w${week}`] : [];
  return round(week).map((_, i) => `w${day(week, i)}`);
}
const round = (week) => WEEKS[Math.round((Date.parse(week) - Date.parse(START)) / DAY / 7) % WEEKS.length];
/** 每週榜的題目；沒有這個榜是 null */
export function topic(board) {
  const week = dateOf(board), i = boardsOf(week).indexOf(board);
  return i < 0 ? null : week === ALONE ? FIRST : round(week)[i];
}

/** 要拉把手、照成績給點數的比法 */
export const HARD = /^(stop|time|fast|water)$/;
/** 欄位跟 daily() 回的一樣，選單與成績頁照用。goals 只有放水杯的那種才有條件 */
export function weekly(board) {
  const { kind, free, dir, from, to, car, at, sky: [cloud, rain, fog], goals = kind === 'water' ? [{ k: 'cup', left: 0, n: 0 }] : [], via = 'all', n, sec } = topic(board), hard = HARD.test(kind);
  return {
    id: 'weekly', key: `weekly ${board.slice(1)}`, board, kind, goals, n, sec, ranked: true,
    config: { mode: free ? 'free' : 'mission', ...(free && { free }), dirId: dir, fromStop: from[0], toStop: to[0], stops: via, vehicleId: car, service: null, date: dateOf(board), startSec: at, weather: { cloud, rain, fog }, assist: hard ? 'standard' : board === `w${ALONE}` ? 'easy' : 'own', simple: !hard, events: false },
  };
}
export const weeklies = (week) => boardsOf(week).map(weekly);

/** 每題前十名送幾點，第一名排最前。從一週三題開始 */
export const PRIZES = [300, 200, 200, 100, 100, 100, 100, 100, 100, 100];
/** 這個榜第 rank 名有幾點 */
export const prize = (board, rank) => (isWeek(board) && dateOf(board) >= START && PRIZES[rank - 1]) || 0;
/** 什麼時候開始可以領：截止那天中午 */
export const payday = (board) => Date.parse(`${endOf(board)}T12:00:00+08:00`);

// 榜上一律存「越小越前面」的整數。gap 是 0.01 秒合計；far、pass 用一個大數字去減，讓過的班數先比，一樣多再比開多遠。
// 拉把手的四種：stop 是公分，其他是 0.1 秒。停偏 1 公分加 0.1 秒，犯規一次加 30 秒（比停準的加 1 公尺），水灑掉 1% 加 1 秒
const TOP = 1e9, EACH = 1e6;
export const CREW = 2;                                     // 不到幾人開過就不說第幾名
export const MOST = 500;                                   // 停偏一站最多算幾公分
export const FAULT = { stop: 100, time: 300, fast: 300, water: 300 };
const sum = (list) => list.reduce((a, b) => a + b, 0);
/** marks 每站 [停偏幾公分, 幾個 0.1 秒]；faults 犯規幾次；spill 水灑掉千分之幾 */
export function cost(kind, { gap = 0, far = 0, pass = 0, marks = [], faults = 0, spill = 0 }) {
  if (kind === 'gap') return gap;
  if (HARD.test(kind)) return sum(marks.map(([cm, ds]) => cm + (kind === 'stop' ? 0 : ds))) + faults * FAULT[kind] + (kind === 'water' ? spill : 0);
  return TOP - pass * EACH - far;
}
export const worth = (kind, score) => (kind === 'gap' ? { gap: score } : HARD.test(kind) ? { v: score } : { pass: Math.floor((TOP - score) / EACH), far: (TOP - score) % EACH });
/** 從成績頁的每一站整理出要比的東西；有站沒停就不算，回 null */
export function measure(kind, { stops, failed }, water = 1) {
  const halts = stops.filter((s) => s.stops);
  if (failed || !halts.length || halts.some((s) => s.error === null || !s.complete)) return null;
  // 比停準的，第一次停住的位置就算，之後再挪不算
  return {
    marks: halts.map((s) => [Math.min(MOST, Math.round(Math.abs(kind === 'stop' ? s.first ?? s.error : s.error) * 100)), kind === 'stop' ? 0 : Math.round(Math.abs(kind === 'time' ? s.off ?? 0 : s.secs) * 10)]),
    faults: sum(stops.map((s) => s.faults)), ...(kind === 'water' && { spill: Math.round((1 - water) * 1000) }),
  };
}

/** 開到一半時的成績 */
export function sofar(kind, { stops, secs }, water = 1) {
  const run = measure(kind, { stops }, water) ?? { marks: [], faults: 0, spill: Math.round((1 - water) * 1000) };
  return cost(kind, run) + (/^(fast|water)$/.test(kind) ? Math.round(secs * 10) : 0);
}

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
