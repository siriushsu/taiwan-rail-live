// 成績頁的「繼續往下開」從哪裡接。提早結束的，從真的停好的最後一站接，不是原本要開到的那一站。
import { onwards } from './duty.js';

/** 開到哪了：run.legs 的第幾段。整趟開完就是最後一段；提早結束的是停好的最後一站，一站都沒停過回 -1 */
export const reached = (run, result, finished) => (finished ? run.legs.length - 1 : result.stops.findLast((s) => s.stops && s.complete && s.error !== null)?.index ?? -1);

/** 往下開：同一條線接著開一樣多站；選了班次就開到那班車的終點。done 是 reached()，lines 是這趟用到的線。沒得開回 null */
export function onward(config, run, lines, done) {
  if (config.trial || (config.mode !== 'free' && config.mode !== 'service')) return null;
  const last = run.legs[done], after = run.legs[done + 1];
  if (!last) return null;
  const { dirId, legIndex: from } = after ?? { dirId: last.dirId, legIndex: last.legIndex + 1 }, end = lines.find((l) => l.dirId === dirId).track.legs.length, { service } = config;
  if (from >= end) return null;
  if (config.duty) { const part = onwards(service, dirId, from); return part && { ...config, ...part, dirId, intro: null, duty: { ...config.duty, sec: undefined } }; }
  if (service) {
    if (dirId === service.dirId) return from < service.toStop ? { ...config, dirId, fromStop: from, toStop: service.toStop, span: null } : null;
    return after ? { ...config, dirId, fromStop: from, toStop: run.legs.findLast((l) => l.dirId === dirId).legIndex + 1, span: run.legs.length - done - 1 } : null;   // 已經開進下一條線：開完剩下的
  }
  return { ...config, dirId, fromStop: from, toStop: Math.min(end, from + run.legs.length), startSec: last.arr + 40 };
}
