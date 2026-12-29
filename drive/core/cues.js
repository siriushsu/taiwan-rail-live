// 鋪在前方軌道上的提示：加速、惰行、減速、鳴笛。跟指示牌（steps.js）、一句話提示（prompt.js）講同一件事，不另外判斷。
import { t } from '../i18n/index.js';
import { pacing } from './pace.js';

const DONE = 3;                                            // 照做幾秒後，字牌收起來。減速的留到不用煞為止，不然會以為可以放手
const LAZY = 0.6;                                          // 輕鬆：車速不到建議的幾成又沒在加速，就叫他加速
const AHEAD = 10;                                          // 該煞車前幾秒，開始標出要煞的那一段
const SIGHT = 200;                                         // 煞車途中，離終點幾公尺以內再標一次
const CREEP = 12;                                          // 離停車點幾公尺以內慢慢靠過去，不再叫他加減速
const STEADY = 0.4;                                        // 要說的話換了，穩定幾秒才換字牌，不然會閃來閃去
const URGE = {
  'tip.go': 'go', 'tip.goNotch': 'go', 'tip.goOne': 'go', 'tip.goPush': 'go', 'tip.aid': 'go', 'tip.aidOn': 'go', 'tip.short': 'go', 'tip.on': 'go', 'tip.onOne': 'go', 'tip.back': 'go', 'tip.backOne': 'go',
  'tip.coast': 'coast', 'tip.early': 'coast', 'tip.cut': 'coast', 'tip.neutral': 'coast', 'tip.backCut': 'coast', 'tip.slow': 'slow', 'tip.trim': 'slow', 'tip.brake': 'slow', 'tip.rolling': 'slow', 'tip.horn': 'horn',
};

// 回傳 [要說什麼, 是不是還沒照做]，沒話說回 null
function pick(snap, tip) {
  const { step, input, safety, phase } = snap, power = input.power > 0 || input.holdKmh > 0, kmh = Math.abs(snap.v) * 3.6;
  if (snap.assist === 'real' || !/running|stopped/.test(phase)) return null;
  if (step) {
    if (step.point === 'horn') return ['horn', true];
    if (step.id === 'ready' && step.point === 'go') return power ? null : ['go', true];   // 陡的上坡，圈圈縮到底才放開前進
    if (/^(ready|coast|early|held$|ease|takeRoll)/.test(step.id)) return ['coast', power || step.id === 'ease' && input.brake > 0];   // 速度夠了，或圈圈還在縮：放開前進
    if (step.id === 'slowing') return ['slow', false];     // 前面要慢，車子自己先慢下來
    if (step.point === 'brake') return ['slow', !(input.park || input.brake > 0 && snap.assist === 'own')];
    return step.point === 'go' ? ['go', !power] : null;
  }
  if (snap.v > 0 && snap.leg.stops && Math.abs(snap.toStop) < CREEP && tip !== 'tip.horn') return null;
  if (URGE[tip]) return [URGE[tip], true];
  if (tip === 'tip.ready') return ['coast', power];
  if (tip) return null;
  if (input.brake > 0) return snap.v > 0.5 ? ['slow', false] : null;
  if (/overspeed|curve|limit|signal|train|code/.test(safety.warn)) return ['slow', true];
  if (snap.assist !== 'easy' || phase !== 'running') return null;
  if (power) return ['go', false];
  return kmh < pacing(snap).top * LAZY && (safety.brakeIn ?? 99) > 2 * AHEAD ? ['go', true] : null;
}

// 要煞車的那一段：[離車頭幾公尺開始, 到幾公尺]
function stretch(snap) {
  const { safety, leg, toStop } = snap, v = Math.abs(snap.v), bend = snap.assist === 'own' && safety.targetKind === 'curve' && safety.brakeIn !== null;   // 上手：前面的速限要自己煞
  const park = leg.stops && safety.park && !(bend && safety.brakeIn < safety.park.brakeIn) && safety.park;
  if (v < 0.5 || snap.backing || snap.assist === 'real') return null;
  const [wait, end] = park ? [park.brakeIn, toStop] : [safety.brakeIn, safety.targetKind === 'stop' ? toStop : safety.targetDist];
  return wait !== null && wait < AHEAD && end > 0 ? [Math.max(0, v * wait), end] : null;
}

export function createCues() {
  let id = null, since = 0, urge = false, next = null, asked = 0;
  /** tip：prompt.js 這一格選的那一句的鍵 */
  return (snap, tip) => {
    if (snap.free) return snap.step?.point === 'horn' ? { id: 'horn', text: t('cue.horn'), urge: true, zone: null } : null;
    const [want, now] = pick(snap, tip) ?? [null, false];
    if (want !== next) { next = want; asked = snap.t; }
    if (next !== id && (tip === 'tip.rolling' || snap.t - asked >= STEADY)) { id = next; since = snap.t; }
    if (next === id) { urge = now; if (urge) since = snap.t; }
    const fresh = snap.t - since < DONE, part = id === 'go' || id === 'horn' ? null : stretch(snap);
    const zone = part && (part[0] > 0 || fresh || part[1] < SIGHT) ? part : null;   // 煞車要煞一兩公里的，中間那段不一直塗著
    if (id && (fresh || id === 'slow')) return { id, text: t(`cue.${id}`), urge, zone };
    return zone && { id: 'slow', text: null, urge: false, zone };
  };
}
