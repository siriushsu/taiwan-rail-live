// 真把手的提示：現在該做什麼，一句話，下面一行是為什麼。加減速提示關掉就只講非做不可的；實車模式不說。
import { t } from '../i18n/index.js';
import { createSign, coaching, watchSign } from './guide.js';
import { createSlip } from '../core/why.js';
import { SHUT } from '../core/stopping.js';
import { pacing } from '../core/pace.js';

const ROLL = 20;                                         // 該煞車前幾秒之內不再叫他加速，跟指示牌（steps.js）同一個數
const EVEN = 5;                                          // 晚不到幾秒算準時
const GAP = 5;                                           // 開始滑行與再加速，至少隔時速幾公里
const LEAD = 2, CLIMB = 3;                               // 照現在的加速度，幾秒後會到速限就先收電門；上坡只收一點，要早一點說
const STEEP = 8;                                         // 上坡幾‰以上，滑行會一直慢下來，收一點就好
const STAY = 1.5;                                        // 一句話至少留幾秒，急的不等
const CALM = 4;                                          // 上坡說了「照這樣就好」，至少幾秒才又叫他收一點
const MEEK = 4;                                          // 電門只開一點、車又慢，幾秒後就叫他再加
const AIM = 2;                                           // 叫他拉到第幾段，數字至少留幾秒
const LANDING = 400;                                     // 沒有換算段數的，離停車點幾公尺以內才照「會停在哪」說
const HORN = 5;                                          // 車開到時速幾公里以上才提醒鳴笛，停著的時候先講怎麼出發
const BACK = 4;                                          // 倒車開到時速幾公里就不用再加
const ACT = { open: 'tip.open', release: 'tip.release', close: 'tip.close', call: 'tip.answer', horn: 'tip.answerHorn', time: 'tip.answerTime' };
const near = (snap, m) => snap.leg.stops && snap.toStop < m;
const five = (kmh) => Math.floor((kmh + 0.5) / 5) * 5;
const dead = ({ duty }) => duty?.kind === 'neutral' && (duty.state === 'now' || duty.dist < 400);

// 把手的叫法照螢幕上那一支。沒給就用通用的字
function handsOf(names) {
  const { power, brake, single } = names?.() ?? { power: { name: t('ctl.power'), zero: t('ctl.off') }, brake: { name: t('ctl.brake'), zero: t('ctl.release') } };
  const side = (x) => (x.side ? t(`tip.side.${x.side}`) : ''), how = t(`tip.how.${power.down === true ? 'down' : power.down === false ? 'up' : 'turn'}`);
  return { single: !!single, vars: { power: power.name, off: power.zero, ps: side(power), brake: brake.name, zero: brake.zero, bs: side(brake), how } };
}

// timing：煞車時機也講。回傳 [鍵, 變數]，沒話說回 null
function advise(snap, { simple, push, names, b, opens }, timing, slipping) {
  const { phase, toStop, safety, limit, input, leg, red, need, act, guard, reply, hint } = snap, off = Math.abs(toStop), kmh = Math.abs(snap.v) * 3.6;
  const n = off.toFixed(1), set = !need || input.reverser === need, way = t(need < 0 ? 'ctl.rev' : 'ctl.fwd');
  const easy = snap.assist === 'easy', braking = input.brake > 0 || input.emergency, wait = Math.ceil((snap.due.dep ?? snap.t) - snap.t);
  const halt = red && ['step.red'], here = leg.stops && (leg.turn ? toStop : off) <= snap.reach;
  if (act) return [ACT[act === 'answer' ? reply : act]];
  if (phase === 'dwell') return wait > 0 ? ['tip.wait', { n: wait }] : red && red.why !== 'junction' ? halt : ['tip.board'];
  if (phase === 'stopped' && here) return [leg.turn ? 'tip.turn' : SHUT.test(leg.to) ? 'step.done' : ACT[opens] ?? 'step.parked'];
  if (phase === 'closing' && !guard) return ['tip.lamp'];
  if (kmh < 1 && red) return halt;
  if (guard === 'close') return reply === 'time' ? ['tip.wait', { n: Math.max(1, wait) }] : ['tip.guard'];
  const hands = handsOf(names), past = leg.stops && !leg.turn && toStop < -snap.reach;
  // 倒回去：進了開得了門的範圍也先別停，倒到停車點
  const reversing = snap.backing || need && set && past || !easy && leg.stops && !leg.turn && toStop < 0 && snap.v < -0.1 && input.reverser < 0;
  if ((phase === 'stopped' && toStop < 0 && leg.stops || past && kmh < 1 && !set) && (easy || !reversing)) return [easy ? 'tip.overAuto' : 'tip.over', { n, way }];
  if (reversing && /running|stopped/.test(phase)) {
    if (!easy && (braking && off <= snap.reach || snap.v < -0.1 && off < 1.5 * -snap.v + snap.v ** 2)) return [braking ? 'tip.braking' : 'tip.brake', b(0)];
    if (kmh < 1 && (braking || !(input.power > 0)) && !easy) return [hands.single || simple ? 'tip.backOne' : 'tip.back', { ...hands.vars, n }];
    return kmh > BACK && input.power > 0 && !easy ? ['tip.backCut', { ...hands.vars, n }] : ['tip.backing', { n }];
  }
  if (phase === 'stopped' && near(snap, 150)) return [!braking && input.power > 0 ? 'tip.short' : hands.single || simple ? 'tip.onOne' : 'tip.on', { ...hands.vars, n }];   // 煞車還煞著、沒出力：連把手怎麼動一起說
  if (phase !== 'running' && phase !== 'stopped') return null;
  if (snap.v < -0.3 && !braking) return ['tip.rolling'];
  if (snap.v < -0.05 && braking) return timing ? ['tip.braking'] : null;   // 往後溜的時候，停住之前不叫他放
  if (safety.duty?.kind === 'horn' && safety.duty.state === 'now' && !input.horn && kmh >= HORN) return ['tip.horn'];
  if (dead(safety) && input.power > 0) return ['tip.cut', hands.vars];
  if (kmh < 1 && !set && !here) return [need < 0 ? 'tip.reverse' : 'tip.forward', { way }];
  if (safety.penalty) return ['tip.penalty'];
  const sand = slipping ? ['tip.sand', { sand: t('ctl.sand') }] : null;
  if (kmh < 1) return sand ?? (input.power > 0 && !braking && !here && timing ? ['tip.power'] : here && timing && phase === 'running' ? braking ? ['tip.braking'] : toStop > snap.tolerance ? ['tip.short', { ...hands.vars, n }] : input.power > 0 ? ['tip.coast', hands.vars] : ['tip.brake', b(0)] : here || input.power > 0 || snap.held === false && braking ? null : [simple ? push ? 'tip.goPush' : 'tip.go' : hands.single ? 'tip.goOne' : 'tip.goNotch', hands.vars]);
  if (!easy && !timing) return sand;
  // 超過速限一公里就要說：速度碼、ATC 一超過就切電門，不能等到比建議快三公里
  const fast = Math.min(safety.guideKmh + Math.max(1, Math.min(3, safety.guideKmh * 0.08)), hint ? Math.min(limit.now, safety.legalKmh, safety.allowKmh ?? Infinity) + 1 : Infinity);
  if (kmh > fast && !braking) return ['tip.slow', b(hint?.to)];
  // 陡下坡滑著會一直變快，快超過之前就講
  if (!braking && !(input.power > 0) && snap.grade < -STEEP && kmh + Math.max(0, snap.a) * 3.6 * LEAD > fast) return ['tip.brake', b(hint?.to)];
  const soon = braking || hint?.to === 0 ? Infinity : safety.brakeIn ?? Infinity;
  if (soon < 2) return ['tip.brake', b(hint?.to)];
  if (sand) return sand;
  // 陡上坡一放電門就慢下來，晚一點再說
  if (soon < (snap.grade >= STEEP && input.power > 0 ? 3 : 8)) return ['tip.ready', { n: Math.ceil(soon) }];
  return null;
}

/** 這一格該說哪一句。full：連加速、滑行也講。task：課程與任務自己有要求，只講非做不可的。names：把手的叫法（controls.names） */
/** opens：停好後誰開車門（trip.js），司機自己開的就直接叫他開 */
export function createAdvice({ simple, push, names, opens, task = false }) {
  const slip = createSlip(3);
  let rolling = false, easing = false, trimming = false, shown = null, phase = '', since = 0, meek = 0;
  // 煞車第幾段，跟把手上刻的一樣；單一滑桿寫幾成
  const b = (to, key = 'tip.to') => { const mark = to > 0 && (simple ? String(to * 5) : `B${to}`); return { b: mark || null, to: mark ? t(key, { b: mark }) : '' }; };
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
    const foot = input.brake > 0 || input.emergency, { kmh, top, share, low, full, paced, k, early, trim } = pacing(snap, foot && trimming);
    if (trimming = trim) { rolling = true; return input.holdKmh ? ['tip.set', { k }] : ['tip.trim', { k }]; }
    if (foot) { rolling = true; return brakes(snap, kmh); }
    // 最後幾公尺。上坡滑不到的，叫他再推一點
    if (near(snap, 12)) return snap.a < 0 && snap.v ** 2 / -2 / snap.a < toStop - snap.tolerance ? ['tip.short', { ...handsOf(names).vars, n: toStop.toFixed(1) }] : ['tip.creep', { n: Math.max(0, Math.round(toStop)) }];
    if (dead(safety)) { rolling = true; return ['tip.neutral']; }
    const hold = input.holdKmh, { vars } = handsOf(names), steep = snap.grade >= STEEP && wait >= ROLL / 2, go = paced ? ['tip.powerTo', { k }] : ['tip.power'], more = paced ? ['tip.moreTo', { k }] : ['tip.more'];
    if (hold) {
      if (hold > cap + 0.5) return ['tip.set', { k: five(cap) }];
      if (guide < cap - 2 && kmh + gain * LEAD > guide * 0.9) return safety.targetKmh >= 10 ? ['tip.set', { k: five(safety.targetKmh) }] : ['tip.coast', vars];
      const best = paced ? k : five(cap);
      if (paced && hold > k + 8) return ['tip.set', { k }];
      if (guide > cap - 2 && wait > ROLL && best >= hold + 10) return ['tip.raise', { k: best }];
      return kmh < hold - 3 && !(snap.grade > STEEP && snap.a < 0.03) ? ['tip.rise', { k: Math.round(hold) }] : ['tip.hold'];
    }
    // 上坡：收一點、補一點。收到不會再往上衝就停
    if (steep) {
      rolling = false;
      easing = input.power > 0 && kmh + gain * (easing ? CLIMB : CLIMB - 0.5) > (easing ? 1 : full + 0.05) * top;
      if (!input.power) return share > 0.92 ? ['tip.roll'] : more;
      return easing ? ['tip.less', vars] : share < low && snap.a < 0 && input.power < 0.95 ? more : go;
    }
    easing = false;
    const again = Math.min(full, low + GAP / top);
    const soon = low - 0.08;                               // 加速很猛的，快到了就先講；手還沒放之前不改口
    rolling = rolling ? share > (input.power > 0 ? soon : low) || !input.power && wait < ROLL / 2 && share > 0.5 : share > full || share > soon && kmh + gain * LEAD > top || wait < ROLL && share > again;
    return input.power > 0 ? rolling ? [early ? 'tip.early' : 'tip.coast', vars] : go : rolling ? ['tip.roll'] : more;
  }
  return (snap, full = true) => {
    if (snap.assist === 'real') return null;
    let now = advise(snap, { simple, push, names, b, opens }, full, slip(snap)) ?? (full && !task && snap.phase === 'running' && Math.abs(snap.v) * 3.6 >= 1 && !snap.safety.penalty ? flow(snap) : null);
    const { input } = snap, { share, low } = pacing(snap), sec = (snap.dt || 0) / Math.max(1, snap.scale || 1);
    since += sec;
    meek = input.power > 0 && input.power < 0.95 && !input.holdKmh && !(input.brake > 0) && share < (snap.late > EVEN ? low - 0.1 : 0.5) ? meek + sec : 0;
    if (/^tip\.(power|powerTo|short)$/.test(now?.[0]) && meek > MEEK) now = ['tip.fuller', handsOf(names).vars];
    // 剛說拉到第幾段：手還在往那一段拉，先不改數字、不說煞得不夠
    if (/^tip\.(brake|slow)$/.test(shown?.[0]) && (now?.[0] === shown[0] || /^tip\.(harder|press)$/.test(now?.[0])) && since < AIM) return shown;
    // 換得太快來不及看：上一句留滿時間。急的、停站那幾句（trip.js 已經留過）、換了階段都不等
    if (/^tip\.(power|powerTo)$/.test(shown?.[0]) && now?.[0] === 'tip.less' && since < CALM && share < 1) return shown;
    const gone = !(snap.input.brake > 0) && HELD.test(shown?.[0]);
    if (shown && now?.[0] !== shown[0] && since < STAY && phase === snap.phase && !gone && !NOW.test(now?.[0]) && !(LAND.test(shown[0]) && LAND.test(now?.[0]))) return shown;
    if (now?.[0] !== shown?.[0]) since = 0;
    phase = snap.phase;
    return shown = now;
  };
}

const NOW = /^tip\.(slow|brake|press|harder|rolling|penalty|cut|soft|backCut)$|^step\./;
const HELD = /^tip\.(landing|fine|press|harder|ease|enough|soft|braking)$/;   // 煞著才成立的
const LAND = /^tip\.(landing|fine|press|ease|easeOff|soft|braking)$/;
const POINT = { go: 'go', goPush: 'go', goNotch: 'go', goOne: 'go', back: 'go', backOne: 'go', more: 'go', moreTo: 'go', fuller: 'go', power: 'go', powerTo: 'go', rise: 'go', raise: 'go', short: 'go', on: 'go', onOne: 'go', slow: 'brake', trim: 'brake', brake: 'brake', braking: 'brake', press: 'brake', rolling: 'brake', harder: 'brake', horn: 'horn', answerHorn: 'horn' };
const TONE = /^tip\.(slow|brake$|press|harder|rolling|penalty|sand|over|cut|backCut)|^step\.red/;
const QUIET = /^tip\.(more|moreTo|fuller|power|powerTo|roll|raise|rise|set|hold|less|enough|free|harder|braking|press|ease|easeOff|landing|fine|soft|creep|sand)$/;   // 前方軌道上的字牌自己看車況，不照這幾句

/** why：理由（core/why.js） */
export function createPrompt(host, { why, ...options }) {
  const root = host.appendChild(document.createElement('div')), sign = createSign(root), advice = createAdvice(options);
  root.className = 'dg';
  // 指示牌排在按鈕列上面，直拿時還要在把手上面：幾排鈕、幾支把手、多高要看車種、語言與螢幕寬，所以量實際高度。時刻表也要看按鈕列多高，記在整頁上
  const page = document.documentElement.style, place = watchSign(root), bar = host.querySelector('.dc-bar'), tall = [bar, ...host.querySelectorAll('.dc-dock')];
  const watch = new ResizeObserver(() => { page.setProperty('--bar', bar.offsetHeight + 'px'); host.style.setProperty('--rise', Math.max(...tall.map((e) => e.offsetHeight)) + 'px'); place.rise(); });
  for (const e of tall) watch.observe(e);
  return {
    /** 回傳這一格該說的那一句的鍵，前方軌道上的提示也照它 */
    update(snap) {
      if (snap.assist === 'real') { root.hidden = true; return null; }
      const tip = advice(snap, coaching()), key = tip?.[0], name = key?.replace('tip.', '');
      sign.say(snap, tip && { id: key, words: t(...tip).trim(), point: POINT[name] ?? null, tone: TONE.test(key) ? 'warn' : '', why: why(snap, key) });
      return QUIET.test(key) ? undefined : key;
    },
    destroy() { watch.disconnect(); place.stop(); page.removeProperty('--bar'); root.remove(); },
  };
}
