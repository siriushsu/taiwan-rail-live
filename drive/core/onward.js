// 開完一趟之後往哪走。「繼續往下開」從哪裡接：提早結束的，從真的停好的最後一站接，不是原本要開到的那一站。
import { onwards } from './duty.js';
import { MISSIONS } from './missions.js';
import { lastDrive } from './recommend.js';
import { loadTrack } from './track.js';
import { endsAt } from './halts.js';

/** 開到哪了：run.legs 的第幾段。整趟開完就是最後一段；提早結束的是停好的最後一站，一站都沒停過回 -1 */
export const reached = (run, result, finished) => (finished ? run.legs.length - 1 : result.stops.findLast((s) => s.stops && s.complete && s.error !== null)?.index ?? -1);

/** 往下開：同一條線接著開一樣多站，停在這款車會停的站；選了班次就開到那班車的終點。done 是 reached()，lines 是這趟用到的線。沒得開回 null */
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
  // 自己挑的停站只到這一段，再往下照平常的停法
  const { stops, ...rest } = config, next = { ...rest, ...(typeof stops === 'string' && { stops }), dirId, fromStop: from, startSec: last.arr + 40 };
  const usual = run.usual?.[dirId], { stations } = lines.find((l) => l.dirId === dirId).track, far = Math.min(end, from + run.legs.length);
  if (!usual || stops === 'all') return { ...next, toStop: far };
  const ends = endsAt(stations, usual, from), n = run.legs.filter((l) => l.stops).length;
  return { ...next, toStop: stops === 'none' ? ends.find((i) => i >= far) ?? ends.at(-1) : ends[Math.min(n, ends.length) - 1] };
}

/** 往回開：同一條線掉頭，開回這趟的起點（換過線的只開回進這條線的那一站）。開不了回 null */
export async function homeward(config, run, done) {
  const last = run.legs[done];
  if (!last || !/^(free|service)$/.test(config.mode) || config.trial || config.service?.special) return null;
  const first = run.legs[run.legs.findLastIndex((l, k) => k <= done && l.dirId !== last.dirId) + 1];
  const dirId = last.dirId.replace(/[ab]$/, (x) => (x === 'a' ? 'b' : 'a')), { stations } = await loadTrack(dirId), end = stations.length - 1;
  const fromStop = end - 1 - last.legIndex, toStop = end - first.legIndex;
  if (stations[fromStop]?.name !== last.to || stations[toStop]?.name !== first.from) return null;
  return { ...config, mode: 'free', service: null, duty: null, span: null, challenge: false, spot: null, jump: null, midway: 0, at: null, dirId, fromStop, toStop, startSec: last.arr + 300, intro: null };
}

/** 任務清單上，這題後面第一個還沒過關的；到底了從頭找，都過關了回 null。三顆鈕的排前面、拉把手的排後面，跟清單一樣 */
export function nextMission(id, won) {
  const list = ['easy', 'standard'].flatMap((a) => [...MISSIONS.filter((m) => m.fun), ...MISSIONS.filter((m) => !m.fun)].filter((m) => m.config.assist === a)), k = list.findIndex((m) => m.id === id) + 1;
  return [...list.slice(k), ...list.slice(0, k)].find((m) => m.id !== id && !won(m.id)) ?? null;
}

/** 開得夠好，可以往前走：開完、評等甲以上，最後一站是自己停準的 */
export const fine = (result, vehicleId) => result.complete && !result.failed && /^(you|jia)$/.test(result.grade) && lastDrive(result, vehicleId)?.retry === false;

/**
 * 成績頁的鈕怎麼排：main 最大的那顆，side 在它旁邊，more 放在成績下面。
 * task：任務過了沒（'won' 或其他），不是任務就是 null；quest：還有下一題。next：還能往下開。up：下一個難度的代號。car：有新拿到的車。turn：能往回開。good：fine()
 */
export function moves({ task = null, quest, next, up, car, turn, good }) {
  if (task) return task === 'won' ? { main: quest ? 'quest' : 'tasks', side: quest ? 'tasks' : 'again', more: quest ? ['again'] : [] } : { main: 'again', side: 'tasks', more: [] };
  if (next) return up ? { main: 'next', side: up, more: ['again'] } : { main: 'next', side: 'again', more: [] };
  const [main, side, ...more] = good ? [up, car && 'car', turn && 'turn'].filter(Boolean) : [];
  if (!main) return { main: 'again', side: up || null, more: [] };
  return side ? { main, side, more: [...more, 'again'] } : { main, side: 'again', more: [] };
}
