// 真把手的提示：現在該做什麼，一句話，下面一行是為什麼。加減速提示關掉就只講非做不可的。
// 要動的那一顆亮起來。實車：司機自己開。該動手、快出錯了才說：要慢下來就說降到幾公里，不說拉到第幾段、會停在哪。
import { t } from '../i18n/index.js';
import { createSign, coaching, watchSign } from './guide.js';
import { createSlip } from '../core/why.js';
import { SHUT } from '../core/stopping.js';
import { pacing, createEarlyNotice } from '../core/pace.js';

const ROLL = 20;                                         // 該煞車前幾秒之內不再叫他加速，跟指示牌（steps.js）同一個數
const EVEN = 5;                                          // 晚不到幾秒算準時
const GAP = 5;                                           // 開始滑行與再加速，至少隔時速幾公里
const LEAD = 2, CLIMB = 3;                               // 照現在的加速度，幾秒後會到速限就先收電門；上坡只收一點，要早一點說
const STEEP = 8, CRAWL = 20;                            // 上坡幾‰以上，滑行會一直慢下來，收一點就好。速限時速幾公里以下的慢車線也是：放掉兩秒就要再加，收到剛好維持就好
const STAY = 1.5;                                        // 一句話至少留幾秒，急的不等
const CALM = 4;                                          // 上坡說了「照這樣就好」，至少幾秒才又叫他收一點
const MEEK = 4, SWIFT = 12;                              // 電門只開一點、車又慢，幾秒後就叫他再加；照現在的加速，幾秒內就會到速限的不用
const STEAM = 1.5;                                       // 蒸汽機車關了汽門還會再推一下，早幾秒說
const SINK = 0.1;                                        // 放著每秒會快這麼多公尺以上的下坡，不叫他加速
const DRAG = 2;                                          // 單閥煞著車頭又給電門，幾秒後提醒；坡道起步先拉一下再鬆的不算
const AIM = 2;                                           // 叫他拉到第幾段，數字至少留幾秒
const LANDING = 400;                                     // 沒有換算段數的，離停車點幾公尺以內才照「會停在哪」說
const HORN = 5;                                          // 車開到時速幾公里以上才提醒鳴笛，停著的時候先講怎麼出發
const BACK = 4;                                          // 倒車開到時速幾公里就不用再加
const ACT = { open: 'tip.open', release: 'tip.release', close: 'tip.close', call: 'tip.answer', horn: 'tip.answerHorn', time: 'tip.answerTime' };
const near = (snap, m) => snap.leg.stops && snap.toStop < m;
const five = (kmh) => Math.floor((kmh + 0.5) / 5) * 5;
const COAST = [30, 50];                                  // 開到時速幾公里才叫他滑過無電區，太慢會停在裡面；剩幾公尺以內一律先收
const dead = ({ duty, crawl }, kmh) => duty?.kind === 'neutral' && crawl == null && (duty.state === 'now' || duty.dist < (kmh < COAST[0] ? COAST[1] : 400));

// 把手的叫法照螢幕上那一支。沒給就用通用的字
function handsOf(names) {
  const { power, brake, single } = names?.() ?? { power: { name: t('ctl.power'), zero: t('ctl.off'), first: 'P1' }, brake: { name: t('ctl.brake'), zero: t('ctl.release') } };
  const side = (x) => (x.side ? t(`tip.side.${x.side}`) : ''), how = t(`tip.how.${power.down === true ? 'down' : power.down === false ? 'up' : 'turn'}`, { p1: power.first });
  return { single: !!single, vars: { power: power.name, off: power.zero, ps: side(power), brake: brake.name, zero: brake.zero, bs: side(brake), how } };
}

/** 換方向怎麼做：有鈕的按鈕，蒸汽機車轉那一支。names 是 controls.names，need 是 1 往前、-1 倒退 */
export const flip = (names, need) => {
  const turn = names?.().way;
  return turn ? t('tip.flip.turn', { lever: turn.name, way: need < 0 ? turn.rev : turn.fwd }) : t('tip.flip.press', { way: t(need < 0 ? 'ctl.rev' : 'ctl.fwd') });
};

// timing：煞車時機也講。回傳 [鍵, 變數]，沒話說回 null
function advise(snap, { simple, push, names, b, opens }, timing, slipping, dragging) {
  const { phase, toStop, safety, limit, input, leg, red, need, act, guard, reply, hint } = snap, off = Math.abs(toStop), kmh = Math.abs(snap.v) * 3.6;
  const n = off.toFixed(1), set = !need || input.reverser === need;
  const easy = snap.assist === 'easy', braking = input.brake > 0 || input.emergency, wait = Math.ceil((snap.due.dep ?? snap.t) - snap.t);
  const halt = red && ['step.red'], here = leg.stops && (leg.turn ? toStop : off) <= snap.reach;
  const press = (to) => [ACT[to], { key: (names?.().word ?? ((k) => t(`ctl.${k}`)))(`act.${to}`) }];
  if (act) return press(act === 'answer' ? reply : act);
  // 被自動煞停了：沒照這幾步做，車不會再動
  if (safety.penalty && (safety.lamps.ack || kmh < 1)) {
    if (safety.lamps.ack) return ['tip.ack', { ack: t('ctl.ack') }];
    if (input.emergency) return ['tip.ebOff'];
    if (input.power > 0) return ['tip.powerOff', handsOf(names).vars];
  }
  if (safety.warn === 'vigilance') return ['tip.awake', { ack: t('ctl.ack') }];
  if (phase === 'dwell') return wait > 0 ? ['tip.wait', { n: wait }] : red && red.why !== 'junction' ? halt : ['tip.board'];
  if (phase === 'stopped' && here) return leg.turn ? ['tip.turn'] : SHUT.test(leg.to) ? ['step.done'] : ACT[opens] ? press(opens) : ['step.parked'];
  if (phase === 'closing' && !guard) return ['tip.lamp'];
  if (kmh < 1 && red && !(leg.stops && !leg.turn && off > snap.reach && red.dist > toStop)) return halt;   // 紅燈在停車點後面：先把車停進範圍，再等
  if (guard === 'close') return reply === 'time' ? ['tip.wait', { n: Math.max(1, wait) }] : ['tip.guard'];
  const hands = handsOf(names), past = leg.stops && !leg.turn && toStop < -snap.reach;
  // 倒回去：進了開得了門的範圍也先別停，倒到停車點
  const reversing = snap.backing || need && set && past || !easy && leg.stops && !leg.turn && toStop < 0 && snap.v < -0.1 && input.reverser < 0;
  if ((phase === 'stopped' && toStop < 0 && leg.stops || past && kmh < 1 && !set) && (easy || !reversing)) return [easy ? 'tip.overAuto' : 'tip.over', { n, flip: flip(names, need) }];
  if (reversing && /running|stopped/.test(phase)) {
    if (!easy && (braking && off <= snap.reach || snap.v < -0.1 && off < 1.5 * -snap.v + snap.v ** 2)) return [braking ? 'tip.braking' : 'tip.brake', b(0)];
    if (kmh < 1 && (braking || !(input.power > 0)) && !easy) return [hands.single || simple ? 'tip.backOne' : 'tip.back', { ...hands.vars, n }];
    if (snap.assist === 'real' && kmh + Math.max(0, -snap.a) * 3.6 * LEAD > BACK && input.power > 0) return ['tip.backCut', { ...hands.vars, n }];   // 標準的車子自己壓著
    return snap.assist === 'real' && safety.backKmh ? ['tip.backingMax', { n, k: safety.backKmh }] : ['tip.backing', { n }];
  }
  if (phase === 'stopped' && !set) return [need < 0 ? 'tip.reverse' : 'tip.forward', { flip: flip(names, need) }];   // 倒過頭停在停車點前面：先換方向，再說推把手
  if (phase === 'stopped' && near(snap, 150)) return [!braking && input.power > 0 ? 'tip.short' : hands.single || simple ? 'tip.onOne' : 'tip.on', { ...hands.vars, n }];   // 煞車還煞著、沒出力：連把手怎麼動一起說
  if (phase !== 'running' && phase !== 'stopped') return null;
  if (snap.v < -0.3 && !braking) return ['tip.rolling'];
  if (snap.v < -0.05 && braking) return timing ? ['tip.braking'] : null;   // 往後溜的時候，停住之前不叫他放
  if (safety.duty?.kind === 'horn' && safety.duty.state === 'now' && !input.horn && kmh >= HORN) return ['tip.horn'];
  if (dead(safety, kmh) && input.power > 0) return ['tip.cut', hands.vars];
  if (kmh < 1 && !set && !here) return [need < 0 ? 'tip.reverse' : 'tip.forward', { flip: flip(names, need) }];
  if (safety.penalty) return [safety.penalty === 'service' ? 'tip.service' : 'tip.penalty'];
  if (safety.crawl != null) return [input.power > 0 && !braking ? 'tip.aidOn' : 'tip.aid'];
  const sand = slipping ? [input.power > 0 ? 'tip.spin' : 'tip.sand', { ...hands.vars, sand: t('ctl.sand') }] : dragging ? ['tip.indep', { indep: names?.().indep ?? t('ctl.indep') }] : null;
  if (kmh < 1) return sand ?? (input.power > 0 && !braking && !here && timing ? ['tip.power'] : here && timing && phase === 'running' ? braking ? ['tip.braking'] : toStop > snap.tolerance ? ['tip.short', { ...hands.vars, n }] : input.power > 0 ? ['tip.coast', hands.vars] : ['tip.brake', b(0)] : here || input.power > 0 || snap.held === false && braking && (!timing || Math.abs(snap.v) >= 0.1) ? null : [simple ? push ? 'tip.goPush' : 'tip.go' : hands.single ? 'tip.goOne' : 'tip.goNotch', hands.vars]);
  const honk = snap.honk && !input.horn ? ['tip.horn'] : null;   // 任務要的笛聲可以晚一點，先顧車速
  if (!easy && !timing) return honk ?? sand;
  // 超過速限一公里就要說：速度碼、ATC 一超過就切電門，不能等到比建議快三公里
  const fast = Math.min(safety.guideKmh + Math.max(1, Math.min(3, safety.guideKmh * 0.08)), hint ? Math.min(limit.now, safety.legalKmh, safety.allowKmh ?? Infinity) + 1 : Infinity);
  if (kmh > fast && !braking) return ['tip.slow', b(hint?.to)];
  // 陡下坡滑著會一直變快，快超過之前就講
  if (!braking && hint?.hill) return ['tip.brake', b(hint.to)];
  if (!braking && !(input.power > 0) && snap.grade < -STEEP && kmh + Math.max(0, snap.a) * 3.6 * LEAD > fast) return ['tip.brake', b(hint?.to)];
  const soon = braking || hint?.to === 0 ? Infinity : safety.brakeIn ?? Infinity;
  if (soon < 2) return ['tip.brake', b(hint?.to)];
  if (honk) return honk;
  if (sand) return sand;
  // 陡上坡一放電門就慢下來，晚一點再說
  if (soon < (snap.grade >= STEEP && input.power > 0 ? 3 : 8)) return ['tip.ready', { n: Math.ceil(soon) }];
  return null;
}

/** 這一格該說哪一句。full：連加速、滑行也講。task：課程與任務自己有要求，只講非做不可的。names：把手的叫法（controls.names） */
/** opens：停好後誰開車門（trip.js），司機自己開的就直接叫他開 */
export function createAdvice({ simple, push, names, opens, task = false }) {
  const slip = createSlip(3);
  const notice = createEarlyNotice();
  let rolling = false, easing = false, shown = null, phase = '', since = 0, meek = 0, drag = 0, bare = false;
  // 煞車第幾段，跟把手上刻的一樣；單一滑桿寫幾成
  const b = (to, key = 'tip.to') => { const mark = to > 0 && !bare && (simple ? String(to * 5) : `B${to}`); return { b: mark || null, to: mark ? t(key, { b: mark }) : '' }; };
  // 煞著的時候：停這一站看會停在哪，其他時候看慢得夠不夠
  function brakes({ hint, land, safety, limit, leg, toStop, landing, tolerance }, kmh) {
    if (hint?.word) {
      const { word, to } = hint;
      if (word === 'soft') return ['tip.soft', b(to, 'tip.down')];
      if (word === 'good') return ['tip.landing'];
      if (word === 'fine') return ['tip.fine'];
      if (/press|harder/.test(word)) return [`tip.${word}`, b(to)];
      if (/ease|enough/.test(word)) return to ? [`tip.${word}`, b(to, 'tip.down')] : [land ? 'tip.easeOff' : 'tip.free', handsOf(names).vars];
      return ['tip.braking'];
    }
    const top = Math.max(1, Math.min(safety.guideKmh, limit.now));
    if (leg.stops && toStop < LANDING && typeof landing === 'number') return Math.abs(landing) <= tolerance * 0.8 ? ['tip.landing'] : [landing > 0 ? 'tip.press' : 'tip.ease', b()];
    return kmh / top < 0.75 && kmh > 8 ? ['tip.enough', b()] : kmh > top + Math.max(2, top * 0.12) ? ['tip.harder', b()] : ['tip.braking'];
  }
  // 沒有急事的時候：繼續加速、放掉滑行，還是煞車可以鬆了
  function flow(snap) {
    const { safety, limit, input, toStop } = snap, gain = Math.max(0, snap.a) * 3.6, cap = Math.min(limit.now, safety.legalKmh ?? Infinity), guide = Math.max(1, Math.min(safety.guideKmh, cap)), wait = safety.brakeIn ?? Infinity;
    const foot = input.brake > 0 || input.emergency, { kmh, top, share, low, full, paced, k, early, ample, lid } = pacing(snap);
    if (foot) { rolling = true; return brakes(snap, kmh); }
    // 最後幾公尺。上坡滑不到的，叫他再推一點
    if (near(snap, 12)) return snap.a < 0 && snap.v ** 2 / -2 / snap.a < toStop - snap.tolerance ? ['tip.short', { ...handsOf(names).vars, n: toStop.toFixed(1) }] : ['tip.creep', { n: Math.max(0, Math.round(toStop)) }];
    if (dead(safety, kmh)) { rolling = true; return ['tip.neutral']; }
    const hold = input.holdKmh, { vars } = handsOf(names), steep = (snap.grade >= STEEP || cap <= CRAWL) && wait >= ROLL / 2, go = paced ? ['tip.powerTo', { k }] : ['tip.power'], more = paced ? ['tip.moreTo', { k }] : ['tip.more'];
    // 時刻表很鬆：開得到剛好準點的車速以後，快慢都隨他，快到速限了才收
    if (ample && share >= (shown?.[0] === 'tip.roomy' ? low : 1) && lid + gain * LEAD / Math.max(1, guide) < full && wait > ROLL && !(hold > cap + 0.5)) { rolling = false; return ['tip.roomy']; }
    if (hold) {
      if (hold > cap + 0.5) return ['tip.set', { k: five(cap) }];
      if (guide < cap - 2 && kmh + gain * LEAD > guide * 0.9) return safety.targetKmh >= 10 ? ['tip.set', { k: five(safety.targetKmh) }] : ['tip.coast', vars];
      const best = paced ? k : five(cap);
      if (paced && hold > k + 8) return ['tip.set', { k }];
      if (guide > cap - 2 && wait > ROLL && best >= hold + 10) return ['tip.raise', { k: best }];
      return kmh < hold - 3 && !(snap.grade > STEEP && snap.a < 0.03) ? ['tip.rise', { k: Math.round(hold) }] : ['tip.hold'];
    }
    // 下坡自己會變快：電門收掉，讓它滑
    if (snap.hint?.sink > SINK && share > (input.power > 0 ? 0.5 : 0.3)) { rolling = true; return [input.power > 0 ? 'tip.coast' : 'tip.roll', vars]; }
    // 上坡：收一點、補一點。收到不會再往上衝就停
    if (steep) {
      rolling = false;
      const level = snap.grade < STEEP, ahead = CLIMB + (snap.steam ? STEAM : 0) - (easing ? 0 : 0.5);   // 平的收早一點，不然收完還會衝過去
      easing = input.power > 0 && kmh + gain * ahead > (easing ? (level ? 0.93 : 1) : level ? 0.98 : full + 0.05) * top;
      if (!input.power) return share > (level ? low + 0.03 : 0.92) ? ['tip.roll'] : more;
      return easing ? ['tip.less', vars] : share < low && snap.a < 0 && input.power < 0.95 ? more : go;
    }
    easing = false;
    const again = Math.min(full, low + GAP / top);
    const soon = low - 0.08;                               // 加速很猛的，快到了就先講；手還沒放之前不改口
    rolling = rolling ? share > (input.power > 0 ? soon : low) || !input.power && wait < ROLL / 2 && share > 0.5 : share > full || share > soon && kmh + gain * (LEAD + (snap.steam ? STEAM : 0)) > top || wait < ROLL && share > again;
    const warn = early && notice.allow(snap, shown?.[0] === 'tip.early', since);
    return input.power > 0 ? rolling ? [warn ? 'tip.early' : 'tip.coast', vars] : go : rolling ? ['tip.roll'] : more;
  }
  // 實車留給司機的不說。煞車的時候說降到幾公里、還是要停下來，煞到了才收；差很多才說會停太早
  function driver(snap, now, share) {
    const key = now?.[0], { safety, limit, input, landing, toStop } = snap, kmh = Math.abs(snap.v) * 3.6, cap = Math.round(Math.min(limit.now, safety.legalKmh ?? Infinity, safety.system === 'code' ? safety.allowKmh : Infinity));   // 速度碼比線路速限低的時候，跟速限牌寫同一個數
    const over = kmh > cap + 0.5, soon = (k) => kmh + Math.max(0, snap.a) * 3.6 * LEAD > k, halting = Math.min(safety.stopIn ?? Infinity, safety.targetKmh === 0 ? safety.brakeIn ?? Infinity : Infinity) < SOON;
    // 是為了前面那一處煞車，還是現在就太快：兩種要降到的數字不一樣
    const due = /^tip\.(ready|brake)$/.test(key) && (safety.brakeIn ?? Infinity) < 8, next = safety.targetKind !== 'stop' && kmh > safety.targetKmh + 0.5 ? Math.round(safety.targetKmh) : 0, to = due ? next : over ? cap : key === 'tip.brake' ? 0 : next;
    if (to && DOWN[key]) return [DOWN[key], { ...now[1], k: to }];
    // 已經降到前面那裡的速限了：還在加速就叫他收，沒有就不用說
    if (due && safety.targetKind !== 'stop' && safety.targetKmh >= 10 && kmh >= 1 && (input.power > 0 || !soon(safety.targetKmh + 1))) return input.power > 0 ? ['tip.cap', { ...handsOf(names).vars, k: Math.round(safety.targetKmh) }] : null;
    // 又快加到不能再快了：前面要慢下來的地方已經很近，就照那裡的速限
    const slower = safety.targetKmh >= 10 && safety.guideKmh < cap, lid = slower ? Math.max(safety.guideKmh, safety.targetKmh) : cap, k = slower ? Math.round(safety.targetKmh) : cap;
    if (key === 'tip.set') return input.holdKmh > lid + 0.5 && (shown?.[0] === key || soon(lid)) ? [key, { k: five(k) }] : null;   // 定速把手停在高的地方，煞車一放車又自己加回去
    if (/^tip\.(coast|early|less)$/.test(key) && (shown?.[0] === 'tip.cap' || soon(lid))) return ['tip.cap', { ...handsOf(names).vars, k }];
    if (over && /^tip\.ease/.test(key)) return ['tip.slowing', { k: cap }];
    if (/^tip\.ease/.test(key) && halting && -landing > Math.max(FAR[0], FAR[1] * toStop)) return now;
    if (input.brake > 0 && kmh >= 1 && /^tip\.(landing|fine|braking|soft|ease|easeOff)$/.test(key)) return halting ? ['tip.stopping'] : null;   // 下坡踩著守速度，離停車點還遠，不說準備停車
    return MUTE.test(key) && !(key === 'tip.more' && share < SLOW) ? null : now;
  }
  return (snap, full = true) => {
    bare = snap.assist === 'real';
    const { input } = snap, sec = (snap.dt || 0) / Math.max(1, snap.scale || 1);
    drag = input.independent > 0 && input.power > 0 && !(input.brake > 0) ? drag + sec : 0;
    let now = advise(snap, { simple, push, names, b, opens }, full, slip(snap), drag > DRAG) ?? (full && !task && snap.phase === 'running' && Math.abs(snap.v) * 3.6 >= 1 && !snap.safety.penalty ? flow(snap) : null);
    const { share, low, kmh, top } = pacing(snap);
    if (bare) now = driver(snap, now, share);
    since += sec;
    meek = input.power > 0 && input.power < 0.95 && !input.holdKmh && !(input.brake > 0) && share < (snap.late > EVEN ? low - 0.1 : 0.5) && kmh + Math.max(0, snap.a) * 3.6 * SWIFT < top ? meek + sec : 0;
    if (/^tip\.(power|powerTo|short)$/.test(now?.[0]) && meek > MEEK) now = ['tip.fuller', handsOf(names).vars];
    // 剛說拉到第幾段：手還在往那一段拉，先不改數字、不說煞得不夠
    if (/^tip\.(brake|slow)$/.test(shown?.[0]) && (now?.[0] === shown[0] || /^tip\.(harder|press)$/.test(now?.[0])) && since < AIM) return shown;
    // 換得太快來不及看：上一句留滿時間。急的、停站那幾句（trip.js 已經留過）、換了階段都不等
    if (/^tip\.(power|powerTo)$/.test(shown?.[0]) && now?.[0] === 'tip.less' && since < CALM && share < 1) return shown;
    const gone = !(snap.input.brake > 0) && HELD.test(shown?.[0]);
    if (shown && now?.[0] !== shown[0] && since < STAY && phase === snap.phase && !gone && !NOW.test(now?.[0]) && !(LAND.test(shown[0]) && LAND.test(now?.[0]))) return shown;
    if (now?.[0] !== shown?.[0]) since = 0;
    phase = snap.phase;
    if (now?.[0] === 'tip.early') notice.shown(snap);
    return shown = now;
  };
}

// 實車：加速、滑行、鬆煞車、停多準留給司機；慢到建議的幾成以下才叫他加速
const MUTE = /^tip\.(power|powerTo|coast|early|roll|roomy|less|more|moreTo|fuller|set|raise|rise|hold|braking|landing|fine|soft|ease|easeOff|enough|creep)$/, SLOW = 0.6, SOON = 20, FAR = [15, 0.2];   // SOON：離該煞車幾秒以內才算準備停車。FAR：會提早停多少公尺、剩下的幾成以上才說
const DOWN = { 'tip.ready': 'tip.readyTo', 'tip.brake': 'tip.brakeTo', 'tip.slow': 'tip.slowTo', 'tip.braking': 'tip.slowing' };
const LIGHT = { ack: 'ack', awake: 'ack', ebOff: 'eb', powerOff: 'power', go: 'power', goPush: 'power', goNotch: 'power', goOne: 'power', set: 'power', open: 'door', release: 'door', close: 'door', answer: 'door', answerTime: 'door', answerHorn: 'horn', horn: 'horn', over: 'reverser', reverse: 'reverser', forward: 'reverser', slow: 'brake', slowTo: 'brake', brake: 'brake', brakeTo: 'brake', harder: 'brake', press: 'brake', rolling: 'brake', cap: 'power', cut: 'power', sand: 'sand', spin: 'sand', indep: 'indep',
  power: 'power', powerTo: 'power', more: 'power', moreTo: 'power', fuller: 'power', short: 'power', on: 'power', onOne: 'power', back: 'power', backOne: 'power', coast: 'power', early: 'power', less: 'power', backCut: 'power', raise: 'power', ease: 'brake', easeOff: 'brake', enough: 'brake', free: 'brake', soft: 'brake', aid: 'power', aidOn: 'power' };
const NOW = /^tip\.(slow|slowTo|brake|brakeTo|press|harder|rolling|penalty|service|ack|awake|cut|soft|backCut)$|^step\./;
const HELD = /^tip\.(landing|fine|press|harder|ease|enough|soft|braking)$/;   // 煞著才成立的
const LAND = /^tip\.(landing|fine|press|ease|easeOff|soft|braking)$/;
const POINT = { go: 'go', goPush: 'go', goNotch: 'go', goOne: 'go', back: 'go', backOne: 'go', more: 'go', moreTo: 'go', fuller: 'go', power: 'go', powerTo: 'go', rise: 'go', raise: 'go', short: 'go', aid: 'go', aidOn: 'go', on: 'go', onOne: 'go', slow: 'brake', brake: 'brake', braking: 'brake', stopping: 'brake', press: 'brake', rolling: 'brake', harder: 'brake', slowTo: 'brake', brakeTo: 'brake', slowing: 'brake', horn: 'horn', answerHorn: 'horn' };
const TONE = /^tip\.(slow$|slowTo|brake$|brakeTo|press|harder|rolling|penalty|service|ack|awake|ebOff|powerOff|sand|spin|indep|over|cut|backCut)|^step\.red/;
const QUIET = /^tip\.(more|moreTo|fuller|power|powerTo|roll|raise|rise|set|hold|less|enough|free|harder|braking|press|ease|easeOff|landing|fine|soft|creep|sand|spin|indep)$/;   // 前方軌道上的字牌自己看車況，不照這幾句

/** why：理由（core/why.js）；point(名字)：那顆鈕或把手（controls.point） */
export function createPrompt(host, { why, point, ...options }) {
  const root = host.appendChild(document.createElement('div')), sign = createSign(root), advice = createAdvice(options);
  root.className = 'dg';
  // 指示牌排在按鈕列上面，直拿時還要在把手上面：幾排鈕、幾支把手、多高要看車種、語言與螢幕寬，所以量實際高度。時刻表也要看按鈕列多高，記在整頁上
  const page = document.documentElement.style, place = watchSign(root), bar = host.querySelector('.dc-bar'), tall = [bar, ...host.querySelectorAll('.dc-dock')];
  const watch = new ResizeObserver(() => { page.setProperty('--bar', bar.offsetHeight + 'px'); host.style.setProperty('--rise', Math.max(...tall.map((e) => e.offsetHeight)) + 'px'); place.rise(); });
  for (const e of tall) watch.observe(e);
  let lit = null;
  const light = (e) => { if (e === lit) return; lit?.classList.remove('dc-lit'); (lit = e)?.classList.add('dc-lit'); };
  return {
    /** 回傳這一格該說的那一句的鍵，前方軌道上的提示也照它 */
    update(snap) {
      const tip = advice(snap, coaching()), key = tip?.[0], name = key?.replace('tip.', '');
      sign.say(snap, tip && { id: key, words: t(...tip).trim(), point: POINT[name] ?? null, tone: TONE.test(key) ? 'warn' : '', why: why(snap, key) });
      root.hidden = snap.assist === 'real' && innerHeight <= 345;   // 最矮的手機放不下：實車收掉牌子，看亮起來的那一顆
      light(point(/^(go|on|back|aid)/.test(name) && LIGHT[name] && snap.input.brake > 0 ? 'brake' : LIGHT[name]) ?? null);   // 要出發了：先放煞車，再加速
      return QUIET.test(key) ? undefined : key;
    },
    destroy() { watch.disconnect(); place.stop(); page.removeProperty('--bar'); root.remove(); },
  };
}
