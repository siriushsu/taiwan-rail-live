// 輕鬆與上手的一步一步指示：看現在的狀況，說該按哪一顆、怎麼按。
import { stationName } from '../i18n/index.js';
import { SHUT } from './stopping.js';
import { pacing, createEarlyNotice } from './pace.js';

const READY = 6;                                           // 該煞車前幾秒開始縮圈
const CLOSE = 150;                                         // 離停車點幾公尺以內停下來算沒停到位
const ROLL = 20;                                           // 該煞車前幾秒之內不再叫他加速，直接滑進站
const GAP = 4;                                              // 快到站時再加速，至少加幾公里才又叫他放開，不要一按一放
const STEEP = 15;                                          // 上坡幾‰以上，圈圈縮到底之前都按著前進：太早放開，車會自己停在半路。下坡這麼陡，為速限煞的多煞一點，不然一放又太快
const EASED = 0.5;                                         // 車子自己減速幾秒以上才說：貼著速限開時輕輕帶一下的不算
const STAY = 0.6;                                          // 上手：一句話至少留幾秒，手才跟得上
const SLOWER = 12;                                         // 前面要降速，幾秒以內就不再叫他加速
const SAME = 5;                                            // 要按的沒變、只是換個說法（到幾公里就好、比時刻表早），至少隔幾秒

// 一直按著煞車的那一句：快停好、過了停車點就不報還有幾公尺
const holding = (id, toStop) => (toStop <= -0.5 ? 'passed' : toStop < 0.5 ? 'almost' : id);
const far = (m) => (m >= 950 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`);

export function createSteps() {
  const notice = createEarlyNotice();
  let rolling = false, climb = false, easing = false, slowing = false, eased = 0, stop = null, shown = null, since = 0, soft = false, kept = SAME;   // 正在滑行；這一站停在陡的上坡；正在為速限煞車；車子自己在減速、減了幾秒；正在停哪一站；講的是「夠了就好、早了」那種說法，講了幾秒
  // 回傳 { id, stage, key, vars, point, how, ring, tone }
  const say = (stage, id, vars, point = null, how = null, more) => ({ id, stage, key: `step.${id}`, vars, point, how, ring: null, tone: '', ...more });

  // 上手，開始煞這一站之後：會停短就鬆一下。要不要鬆看 snap.land（trip.js），跟理由、對位尺同一個判斷
  function land({ landing, land: spot, input, safety, v, toStop }, left, station) {
    const wait = -landing / v, hold = (id, more) => say('brake', id, left, 'brake', 'hold', more);
    if (safety.helper === 'stop') return hold('helped', { tone: 'warn' });
    if (!(input.brake > 0) && wait > READY / 2) return say('brake', 'ready', { station }, 'brake', 'hold', { ring: Math.min(1, wait / READY) });
    return spot === 'ease' ? say('brake', 'ease', left) : input.brake > 0 ? hold(holding('press', toStop)) : hold('again', { tone: 'warn' });
  }

  function next(snap) {
    const { phase, leg, toStop, safety, input, reach } = snap, off = Math.abs(toStop), station = stationName(leg.to), park = safety.park, own = snap.assist === 'own';
    const n = off < 10 ? off.toFixed(1) : Math.round(off), left = { n, d: off < 950 ? `${n} m` : far(off) }, hold = (stage, id, vars, point, more) => say(stage, id, vars, point, 'hold', more);
    if (phase === 'finished') return say('stop', 'done', {}, null, null, { tone: 'good' });
    const hut = SHUT.test(phase === 'closing' || (phase === 'dwell' && off > CLOSE) ? leg.from : leg.to);
    if (phase === 'opening') return say('stop', hut ? 'done' : 'open', {}, null, null, { tone: 'good' });
    if (hut && (phase === 'dwell' || phase === 'closing')) return say('board', 'turn', {});
    if (/^(dwell|closing)$/.test(phase) && input.power > 0) return say('board', 'soon', {}, null, null, { tone: 'warn' });
    if (phase === 'dwell') {
      const wait = Math.ceil((snap.due.dep ?? snap.t) - snap.t);
      if (wait > 0 && !snap.brief) return say('board', 'board', { n: wait });
      return snap.red && snap.red.why !== 'junction' ? say('board', 'red', {}, null, null, { tone: 'warn' }) : say('board', 'boarding', {});
    }
    if (phase === 'closing') return say('board', 'closing', {});
    if (phase === 'stopped') {
      if (leg.turn && toStop <= reach) return say('stop', 'turn', {});
      if (leg.stops && off <= reach) return say('stop', hut ? 'done' : 'parked', {}, null, null, { tone: 'good' });
      if (snap.red) return say('run', 'red', {}, null, null, { tone: 'warn' });
      if (input.emergency) return hold('stop', 'unlock', {}, 'go');
      if (leg.stops && toStop < 0) return hold('stop', 'over', left, 'go', { tone: 'warn' });
      if (leg.stops && toStop < CLOSE) return hold('stop', own ? 'nudge' : 'short', left, 'go');
      return safety.crawl != null ? hold('go', 'aid', {}, 'go') : hold('go', 'go', { station }, 'go');
    }
    if (phase !== 'running') return say('board', 'boarding', {});
    if (input.emergency) return say('brake', 'emergency', {}, null, null, { tone: 'warn' });
    if (snap.backing) return hold('stop', 'back', left, 'go');
    if (Math.abs(snap.v) < 0.1 && snap.red && !(leg.stops && off <= reach)) return say('run', 'red', {}, null, null, { tone: 'warn' });
    if (snap.creeping) return hold('stop', 'nudge', left, 'go');
    if (snap.landing != null) { stop = leg.index; return land(snap, left, station); }
    // 上手：停住那一瞬間還沒算停妥，先說停好了或還差多少，不要叫他出發
    if (own && stop === leg.index && Math.abs(snap.v) < 0.3 && toStop < CLOSE) return off <= reach ? say('stop', 'parked', {}, null, null, { tone: 'good' }) : hold('stop', toStop > 0 ? 'nudge' : 'over', left, 'go', { tone: toStop > 0 ? '' : 'warn' });
    const cue = leg.stops && park ? park.brakeIn : Infinity, friend = snap.friends?.find((f) => f.state === 'now');
    if (cue >= READY) climb = snap.grade > STEEP;
    if (input.park) return hold('brake', holding('keep', toStop), left, 'brake');
    // 上手、還有把速限關掉的，速限自己顧：真的超過，或前面比較慢、再不煞就來不及。煞了就煞到夠慢，不要一放又得按
    const mind = own || safety.loose, slow = mind && safety.targetKind === 'curve' && safety.brakeIn !== null ? safety.brakeIn : Infinity, foot = input.brake > 0;
    if (snap.ride?.level && snap.ride.kind === 'curve') { easing = rolling = true; return hold('run', 'bend', {}, 'brake', { tone: 'warn' }); }
    if (mind && Math.abs(snap.v) * 3.6 > safety.legalKmh + (foot && easing ? 0.5 : 2)) { easing = rolling = true; return hold('run', 'fast', { k: Math.round(safety.legalKmh) }, 'brake', { tone: 'warn' }); }
    if (slow < (foot && easing ? READY * (snap.grade < -STEEP ? 2 : 1) : 1)) { easing = rolling = true; return hold('run', 'limit', { k: Math.round(safety.targetKmh) }, 'brake', { tone: 'warn' }); }
    // 陡下坡放著會一直變快：快到速限就先煞，煞到低一截再放
    const now = Math.abs(snap.v) * 3.6;
    if (mind && snap.grade < -STEEP && (foot && easing ? now > safety.legalKmh - GAP : now + Math.max(0, snap.a) * 3.6 * 1.5 > safety.legalKmh + 1)) { easing = rolling = true; return hold('run', 'hill', { k: Math.round(safety.legalKmh) }, 'brake'); }
    easing = false;
    if (safety.crawl != null) { rolling = false; return hold('go', 'aid', {}, 'go'); }   // 停在無電區裡過
    if (friend && (snap.free || cue > 2)) return say('run', friend.kind === 'train' ? 'hail' : 'horn', { name: friend.name }, 'horn', 'tap');
    if (snap.honk && cue > 2) return say('run', 'honk', {}, 'horn', 'tap');
    // 雪橇：愛開多快就多快，要不要停也隨他，只在沒動的時候說怎麼走；最後一站自己停
    if (snap.free && !input.braked) return safety.helper === 'stop' ? say('brake', 'helped', left) : Math.abs(snap.v) < 4 && !(input.power > 0) ? hold('go', 'go', { station }, 'go') : null;
    if (leg.stops && input.braked && !(climb && cue > 0)) return say('brake', toStop <= -0.05 ? 'past' : 'coming', left);   // 按過就放開了，車子會自己停好
    if (leg.stops && safety.helper === 'stop') return hold('brake', 'helped', left, 'brake', { tone: 'warn' });
    if (cue <= 0) return hold('brake', 'brake', left, 'brake', { ring: 0, tone: 'warn' });
    if (cue < READY) return hold('brake', 'ready', { station }, climb ? 'go' : 'brake', { ring: cue / READY, ...(climb && { key: 'step.readyGo' }) });
    // 加速、滑行輪流：開到速度就放手，慢下來再補。上坡滑不動，就一直加速
    const { kmh, top, share, low, full, paced, k, early, ample, lid, free } = pacing(snap), d = far(Math.max(0, toStop)), at = { station, d, k }, sec = (snap.dt || 0) / Math.max(1, snap.scale || 1);
    if (Math.abs(snap.v) < 4 && share < low) { rolling = false; return hold('go', 'go', { station }, 'go'); }   // 剛起步。本來就該開這麼慢的（林鐵）不算
    // 上手早一點就放：放開之後還會再快一點。快到站了就一路滑進去；上坡滑不久，太快才放，慢下來一截再按
    const ripe = own ? Math.max(low + 0.03, Math.min(full, 1 - (2 + 2 * Math.max(0, snap.a)) / top)) : full, home = cue < ROLL && snap.grade < STEEP, lower = /curve|signal|code/.test(safety.targetKind) && (safety.brakeIn ?? Infinity) < SLOWER && kmh > safety.targetKmh + (rolling ? -3 : own ? 0 : 2);
    rolling = lower || (rolling ? share > low && (paced || free) || home && share > 0.75 || !paced && kmh > top - (own ? GAP + 2 : 0)
      : free && share > ripe || home && share > Math.min(full, low + GAP / top) || !paced && kmh > top + (own ? 0 : 3));
    // 輕鬆：前面要慢，車子已經自己在減速，這時候不叫他按前進
    eased = !own && safety.helper && safety.helper !== 'overspeed' && snap.a < (slowing ? -0.05 : -0.2) ? eased + sec : 0;
    if (slowing = eased > EASED) { rolling = true; return say('run', 'slowing', {}); }
    if (snap.taking) return rolling ? say('run', 'takeRoll', {}) : hold('go', 'take', {}, 'go');   // 剛換手，車子還照原來的速度跑
    const held = safety.heldKmh;
    if (held > 0 && held < snap.limit.now - 5 && share > low && !paced) return rolling ? say('run', 'held', { k: Math.round(held / 5) * 5 }) : hold('run', 'heldGo', { k: Math.round(held / 5) * 5 }, 'go');
    const pass = leg.stops ? '' : 'Pass', easy = /^roomy/.test(shown?.id);
    if (ample && !lower && !home && share >= (easy ? low : 1) && lid < (easy ? full : full - 0.04)) return say('run', `roomy${pass}`, at);   // 時刻表很鬆：開得到剛好準點的車速以後，快慢都隨他
    const rest = rolling || slow < READY, mild = rest ? early : paced && kmh < k + 1;
    kept += sec;
    if (mild !== soft && (kept > SAME || rest !== /^(coast|early)/.test(shown?.id))) { soft = mild; kept = 0; }
    const warn = soft && notice.allow(snap, shown?.id === 'early' + pass, since);
    return rest ? say('run', (warn ? 'early' : 'coast') + pass, at) : hold('run', soft ? `pace${pass}` : leg.stops ? 'cruise' : 'pass', at, 'go');
  }
  // 上手：換句至少隔 STAY 秒。停好、換階段、超速與車子出手幫忙不等
  function calm(snap) {
    const step = next(snap);
    if (!step) return shown = null;
    since += (snap.dt || 0) / Math.max(1, snap.scale || 1);
    if (snap.assist === 'own' && shown && step.id !== shown.id && since < STAY && snap.phase === 'running' && shown.phase === 'running' && !/^(parked|nudge|over|bend|fast|limit|helped|brake)$/.test(step.id)) return shown.step;
    if (step.id !== shown?.id) since = 0;
    if (step.id === 'early' || step.id === 'earlyPass') notice.shown(snap);
    shown = { id: step.id, phase: snap.phase, step };
    return step;
  }
  return { next: calm };
}
