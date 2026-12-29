// 一直開：任何車、任何路線都能上路。沒有速限、號誌與時刻表，車子不自己煞車。
// 台鐵從哪裡出發都會接進環島，一圈一圈繞；其他路線開到底就換到另一頭往回開，環狀線接著繞。
import { SECTIONS } from '../data/ring.js';

const other = (dirId) => dirId.replace(/-(a|b)$/, (_, d) => (d === 'a' ? '-b' : '-a'));
const LOOPS = { ccw: new Set(SECTIONS.map((x) => `${x.line}-a`)), cw: new Set(SECTIONS.map((x) => `${x.line}-b`)) };
/** 這個方向在環島的哪一圈：ccw 逆時針、cw 順時針、null 不在圈上 */
export const wayOf = (dirId) => Object.keys(LOOPS).find((way) => LOOPS[way].has(dirId)) ?? null;
/** 沒選過路線的人從這裡出發 */
export const HOME = { dirId: 'tra-west-north-a', from: '臺北' };

const MOST = 600;                                          // 一趟最多排幾段站間，接點資料有錯也不會排不完
/**
 * 從這一站一直往下開會經過哪些站間。dirs：每個方向的 { stations }；joins：直通別條線的接點（data/services/joins.json）。
 * 環島排到又要開上走過的那一段為止，next 就是下一圈的起點；其他路線排到底，next 是往回開的起點。lap：這一趟是不是繞圈
 */
export function route(dirId, fromStop, { dirs, joins }) {
  const path = [], leg = (id, i) => { const st = dirs.get(id).stations; return { dirId: id, legIndex: i, from: st[i].name, to: st[i + 1].name, m: st[i + 1].s - st[i].s }; };
  const seen = new Set();                                  // 環島開過的站間。基隆、蘇澳在圈外，從那裡出發的不會再回到第一段
  let at = { dirId, legIndex: fromStop };
  while (path.length < MOST) {
    const way = wayOf(at.dirId), st = dirs.get(at.dirId).stations;
    if (way) {
      const here = `${at.dirId}/${at.legIndex}`;
      if (seen.has(here)) return { legs: path, next: { dirId: at.dirId, fromStop: at.legIndex }, lap: true };
      seen.add(here);
    }
    path.push(leg(at.dirId, at.legIndex));
    const doors = (joins[`${at.dirId}/${at.legIndex}`] ?? []).map((x) => { const [id, i] = x.split('/'); return { dirId: id, legIndex: +i }; }), end = at.legIndex + 2 === st.length;
    const on = doors.find((x) => wayOf(x.dirId) && (!way || wayOf(x.dirId) === way)) ?? (end ? doors[0] : null);   // 開得進環島就進去；支線的岔口不轉，開到底才換線
    if (on) at = on;
    else if (!end) at = { dirId: at.dirId, legIndex: at.legIndex + 1 };
    else return { legs: path, next: { dirId: st[0].name === st.at(-1).name ? at.dirId : other(at.dirId), fromStop: 0 }, lap: false };
  }
  return { legs: path, next: { dirId, fromStop }, lap: false };
}

// ── 時刻 ──
// 沒有時刻表，但車窗頁排天色與會車、快轉算時間都要有個順序：照這款車開得到的速度估，開起來再照實際的改
const GRAB = 0.7, STAND = 30;
export function pace(legs, vehicle, start) {
  const v = vehicle.vmaxKmh / 3.6 * GRAB;
  let t = start;
  return legs.map((l) => {
    const sec = Math.max(20, Math.round(l.m / v) + 15), leg = { ...l, stops: true, dep: t, arr: t + sec, fast: [0, sec], plan: [0, 1] };
    t += sec + STAND;
    return leg;
  });
}

/** 掉頭或繞完一圈，下一趟的設定。v：車速（公尺每秒），停著就從月台重新出發 */
export const onward = (config, run, { v, startSec, tally }) => ({
  ...config, dirId: run.next.dirId, fromStop: run.next.fromStop, toStop: null, startSec, tally, intro: null,
  ...(v > 1 ? { midway: 0.01, at: { f: 0, v } } : { midway: 0, at: null }),
});
