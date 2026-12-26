// 檢查點：兩站之間隔一段立一道門，車頭穿過去就報這時比時刻表快還是慢。時刻表怎麼排進度在 services.js 的 plan。
const EVERY = 1200, MOST = 8;                              // 大約幾公尺一道、一站之間最多幾道
const SHORT = 400;                                         // 兩站比這近就不立
const EVEN = 5;                                            // 差不到幾秒算準時，跟時刻牌同一個數

/** emit('check', { n, of, late, state })：第幾道、共幾道、慢幾秒（快是負的）、fast｜even｜slow。回傳下一道門 { dist, n, of } */
export function createGates({ emit }) {
  let leg = -1, left = [], of = 0;
  return (snap) => {
    const { index, span } = snap.leg, { toStop } = snap;
    if (index !== leg) {
      leg = index;
      of = span < SHORT ? 0 : Math.min(MOST, Math.max(1, Math.round(span / EVERY)));
      left = Array.from({ length: of }, (_, k) => span * (1 - (k + 1) / (of + 1))).filter((d) => d < toStop);   // 每道門離停車點幾公尺；從半路接手的，後面那幾道不算
    }
    if (left.length && toStop <= left[0]) {
      left.shift();
      const late = Math.round(snap.late);
      emit('check', { n: of - left.length, of, late, state: Math.abs(late) < EVEN ? 'even' : late > 0 ? 'slow' : 'fast' });
    }
    return left.length ? { dist: toStop - left[0], n: of - left.length + 1, of } : null;
  };
}
