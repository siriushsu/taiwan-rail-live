// 現在為什麼要這樣做。每一句都從這一格的數字算出來，對不上就不說。文字在 i18n/why.js。
import { t, stationName } from '../i18n/index.js';
import { pacing } from './pace.js';

const STAY = 4;                                            // 要做的事沒變，理由至少留幾秒
const TICK = 1;                                            // 同一句裡的數字幾秒更新一次
const EVEN = 5;                                            // 差不到幾秒算準時，跟指示用同一個數
const SOON = 20;                                           // 離該煞車幾秒以內，就不必再加速
const HELP = { on: 0.3, off: 2 };                          // 車子自己減速：連續幾秒才說、停了幾秒才不說
const LEFT = 15;                                           // 開出去幾秒以後，就不再說車門關好了
const GRIP = 6;                                            // 車輪打滑停了之後，撒砂還留幾秒

// 現在要做的事：指示牌（steps.js）與一句話提示（prompt.js）的代號，各算哪一種
const ACT = {
  board: 'board', boarding: 'board', red: 'wait', aid: 'aid', go: 'go', take: 'go', takeRoll: 'coast', cruise: 'go', pass: 'go', heldGo: 'under', held: 'coast', coast: 'coast', coastPass: 'coast', early: 'coast', earlyPass: 'coast', roomy: 'any', roomyPass: 'any', pace: 'go', pacePass: 'go', slowing: 'coast',
  honk: 'whistle', horn: 'greet', hail: 'greet', ready: 'stop', brake: 'stop', keep: 'keep', almost: 'keep', passed: 'keep', coming: 'coming', helped: 'helped', press: 'land', ease: 'land', again: 'land', limit: 'slow', fast: 'slow', bend: 'slow', hill: 'slow', short: 'off', nudge: 'off', over: 'off', back: 'off', turn: 'turn',
  'tip.wait': 'board', 'tip.board': 'board', 'step.red': 'wait', 'tip.close': 'close', 'tip.lamp': 'lamp', 'tip.guard': 'guard', 'tip.answer': 'answer', 'tip.answerHorn': 'answer', 'tip.answerTime': 'answer',
  'tip.open': 'open', 'tip.release': 'open', 'tip.short': 'off', 'tip.on': 'off', 'tip.onOne': 'off', 'tip.over': 'off', 'tip.overAuto': 'off', 'tip.backing': 'off', 'tip.backingMax': 'off', 'tip.turn': 'turn', 'tip.reverse': 'reverse', 'tip.rolling': 'rolling',
  'tip.back': 'off', 'tip.backOne': 'off', 'tip.backCut': 'off', 'tip.horn': 'whistle', 'tip.cut': 'neutral', 'tip.neutral': 'neutral', 'tip.aid': 'aid', 'tip.aidOn': 'aid', 'tip.penalty': 'penalty', 'tip.service': 'penalty', 'tip.ack': 'penalty', 'tip.awake': 'awake', 'tip.ebOff': 'penalty', 'tip.powerOff': 'penalty', 'tip.sand': 'slip', 'tip.spin': 'slip', 'tip.go': 'go', 'tip.goPush': 'go', 'tip.goNotch': 'go', 'tip.goOne': 'go', 'tip.rise': 'go', 'tip.more': 'go', 'tip.moreTo': 'go', 'tip.fuller': 'go', 'tip.power': 'go', 'tip.powerTo': 'go',
  'tip.raise': 'go', 'tip.coast': 'coast', 'tip.early': 'coast', 'tip.roomy': 'any', 'tip.roll': 'coast', 'tip.less': 'less', 'tip.set': 'set', 'tip.hold': 'hold', 'tip.pass': 'coast', 'tip.slow': 'slow', 'tip.slowTo': 'slow', 'tip.brakeTo': 'slow', 'tip.readyTo': 'slow', 'tip.slowing': 'slow', 'tip.stopping': 'stop', 'tip.cap': 'limit', 'tip.brake': 'slow', 'tip.ready': 'slow', 'tip.braking': 'slow', 'tip.harder': 'slow', 'tip.enough': 'enough', 'tip.free': 'enough', 'tip.creep': 'creep',
  'tip.ease': 'land', 'tip.easeOff': 'land', 'tip.press': 'land', 'tip.landing': 'land', 'tip.fine': 'land', 'tip.soft': 'soft',
};
// 每一種依序找哪些理由，前面的優先
const ORDER = {
  board: ['clock', 'overdue'], wait: ['blocked'], close: ['clock', 'overdue'], lamp: ['lamp'], guard: ['guard'], answer: ['answer'], open: ['platform'], off: ['reverse', 'off'], turn: ['zigzag'], reverse: ['zigzag'],
  rolling: ['rolling'], whistle: ['honk', 'crossing'], greet: ['greet'], neutral: ['dead'], aid: ['aid'], penalty: ['penalty'], awake: ['awake'], slip: ['slip'], land: ['land', 'stopping'], soft: ['soft'], creep: ['close'], keep: ['land', 'keep'], coming: ['coming'], helped: ['helped'],
  stop: ['climb', 'stopping'], slow: ['over', 'land', 'ahead', 'stopping', 'route', 'hill'], enough: ['gentle', 'spare'], any: ['roomy'],
  under: ['ahead', 'route', 'room'],
  go: ['depart', 'route', 'up', 'capped', 'behind', 'gentle', 'near', 'room', 'pass'],
  coast: ['dead', 'over', 'route', 'ahead', 'tail', 'gentle', 'full', 'down', 'pass', 'soon', 'early', 'even'],
  set: ['route', 'cap', 'front', 'gentle', 'early'],
  less: ['route', 'ahead', 'tail', 'gentle', 'full', 'near'],
  limit: ['over', 'route', 'ahead', 'tail', 'full', 'near'],
  hold: ['over', 'route', 'ahead', 'tail', 'gentle', 'pass', 'soon', 'early', 'steady'],
};

// 這幾句本來就長，後面再接「車子自己先慢下來」要另外寫短
const SELF = { red: 'why.autoRed', yellow: 'why.autoYellow', train: 'why.autoTrain', route: 'why.autoRoute' };

const span = (s) => (s < 60 ? t('why.sec', { n: s }) : t(s % 60 ? 'why.min' : 'why.mins', { m: Math.floor(s / 60), s: s % 60 }));
const far = (m) => (m >= 950 ? t('why.km', { n: (m / 1000).toFixed(1) }) : t('why.m', { n: m >= 300 ? Math.round(m / 50) * 50 : m >= 10 ? Math.round(m / 10) * 10 : Math.max(1, Math.round(m)) }));
const near = (m) => t('why.m', { n: Math.abs(m) < 10 ? Math.abs(m).toFixed(1) : Math.round(Math.abs(m)) });
const clock = (sec) => [sec / 3600 % 24, sec / 60 % 60, sec % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
const train = (who) => (who ? t('why.no', { no: who }) : '');

/** 車輪正在打滑，或剛滑完幾秒。剛滑完也算，撒砂鈕才不會手還沒按到就不見 */
export function createSlip(stay = GRIP) {
  let until = -Infinity;
  return (snap) => {
    if (snap.slip > 0.3 || snap.slide > 0.3) until = snap.t + stay;
    return snap.t < until && until - snap.t <= stay;
  };
}

/** track()：現在這條線的線路資料。回傳 why(snap, tip)：tip 是一句話提示的代號，沒給就看 snap.step。算不出理由回 null */
export function createWhy({ track, vmaxKmh = Infinity }) {
  const kmhOf = (snap) => Math.abs(snap.v) * 3.6;
  const capOf = ({ limit, safety }) => Math.min(limit.now, routeOf({ limit, safety }) ?? Infinity);
  // 速度碼比線路速限低的時候，跟速限牌寫同一個數
  const topOf = ({ limit, safety }) => (safety.system === 'code' ? Math.min(limit.now, safety.allowKmh) : limit.now);
  // 剛過黃燈：到下一架號誌機之前都要守的速度
  const routeOf = ({ limit, safety }) => (safety.heldKmh && !/signal|train/.test(safety.targetKind) && safety.heldKmh < limit.now ? safety.heldKmh : null);

  // 前方號誌機為什麼不讓過
  function signal(snap, p, d) {
    if (p.kmh > 0) return ['why.yellow', { d, k: p.kmh }];
    return [`why.red.${p.why}`, { d, no: train(p.who), n: p.wait }];
  }
  // 還沒到那裡就先停站了
  const before = ({ leg, toStop }, d) => leg.stops && toStop > 0 && toStop < d;
  // 前面要先慢下來的那一件。停車點不在這裡講
  function ahead(snap) {
    const { safety, limit, m } = snap, { targetKind: kind, targetDist: d, targetKmh: k } = safety;
    if (kind === 'train') return ['why.train', { d: far(d) }];
    if (kind === 'end') return ['why.end', { d: far(d) }];
    if (safety.stale) return ['why.stale'];
    if (kind === 'signal') {
      const p = snap.signals.find((x) => x.m > m && x.wayside && x.kmh === k);
      if (!snap.step && before(snap, p?.m - m)) return null;
      return p ? signal(snap, p, far(p.m - m)) : null;
    }
    if (kind !== 'curve' || before(snap, d)) return null;
    // 速度碼是一階一階降，有真的速限就講真的那一個
    const next = safety.system !== 'code' ? { kmh: k, dist: d } : limit.next?.kmh < limit.now ? limit.next : null;
    if (next?.dist < 5) return null;                       // 車頭已經到了
    if (!next || !snap.step && kmhOf(snap) <= next.kmh + 1) return ['why.code', { d: far(d), k: Math.round(k) }];
    const at = m + next.dist, line = track(), sign = line.limits.findLast((x) => x.m <= at + 1), vars = { d: far(next.dist), k: Math.round(next.kmh) };
    if (sign && next.kmh < Math.min(sign.kmh, vmaxKmh)) return ['why.works', vars];
    return [sign?.radius && at - sign.m < 15 ? 'why.bend' : 'why.limit', vars];
  }
  // 前面的速限後面接一句現在多快
  const versus = (why, v) => (/bend|limit|works/.test(why?.[0]) && v > why[1].k + 2 ? ['why.now', { why: t(...why), of: why, k: why[1].k, v: Math.round(v) }] : why);
  // 從現在的車速停下來要多遠：離停車點的距離，減掉還可以滑幾公尺
  function room(snap) {
    const { safety, toStop, leg } = snap, wait = !leg.stops ? null : safety.park ? safety.park.brakeIn : safety.targetKind === 'stop' ? safety.brakeIn : null;
    return wait === null ? null : toStop - Math.abs(snap.v) * wait;
  }

  // held：這個理由已經在畫面上，門檻放寬一點，才不會在邊緣換來換去
  const REASON = {
    clock({ due, t: now, untimed }) { return due.dep > now && !untimed ? ['why.clock', { clock: clock(due.dep) }] : null; },
    overdue({ due, t: now, untimed }) { return now - due.dep >= 1 && !untimed ? ['why.overdue', { n: span(Math.round(now - due.dep)) }] : null; },
    blocked({ red, signals, m }) { return red && red.why !== 'end' ? red.left > 30 ? [`why.left.${/^(train|meet|overtake)$/.test(red.why) ? red.why : 'hold'}`, { no: train(red.who), n: span(Math.round(red.left / 10) * 10) }] : [`why.wait.${red.why}`, { no: train(red.who), n: signals.find((x) => x.m > m && x.kmh === 0)?.wait }] : null; },
    lamp: ({ doors }) => (doors !== 'closed' ? ['why.lamp'] : null),
    guard: ({ guard }) => (guard === 'close' ? ['why.guard'] : null),
    answer: ({ reply }) => [reply === 'time' ? 'why.time' : 'why.answer'],
    platform: ({ doorSide }) => (/^[lr]/i.test(doorSide) ? [`why.platform.${doorSide[0].toLowerCase()}`] : null),
    reverse: ({ toStop, assist, input, safety }) => (assist === 'real' && toStop < 0 && input.reverser < 0 && safety.backKmh ? ['why.backMax', { k: safety.backKmh }] : null),
    off: ({ toStop, tolerance, reach = tolerance }) => (Math.abs(toStop) > reach ? [toStop < 0 ? 'why.past' : 'why.off', { d: near(toStop) }] : null),
    zigzag: ({ leg }) => (leg.turn || leg.reverse ? ['why.zigzag'] : null),
    rolling: ({ grade }) => (grade > 0 ? ['why.rolling'] : null),
    honk: (snap) => (snap.honk ? ['why.honk'] : null),
    crossing(snap) { const c = track().crossings?.find((x) => x.m > snap.m - 5); return c && c.m - snap.m < 900 ? ['why.crossing', { d: far(Math.max(1, c.m - snap.m)) }] : null; },
    greet: ({ friends }) => { const f = friends?.find((x) => x.state === 'now'); return f ? [f.kind === 'train' ? 'why.hail' : 'why.greet'] : null; },
    dead({ safety: { duty, powered }, assist }) {
      if (duty?.kind !== 'neutral') return null;
      return duty.state === 'now' ? !powered && ['why.dead'] : duty.dist < 400 ? [/^(standard|real)$/.test(assist) ? 'why.neutral' : 'why.neutralAuto', { d: far(duty.dist) }] : null;
    },
    aid: () => ['why.aid'],
    penalty: ({ safety }) => (safety.penalty && safety.reason ? ['why.penalty', { why: t(safety.reason) }] : null),
    awake: () => ['why.awake'],
    slip: ({ slide, wet }) => [slide > 0.3 ? 'why.slide' : wet ? 'why.wet' : 'why.spin'],
    // 輕鬆：不是停站，車子自己先慢下來
    auto(snap) {
      const why = snap.safety.helper === 'overspeed' ? REASON.route(snap) ?? ['why.cap', { k: Math.round(snap.limit.now) }] : ahead(snap);
      return why && (SELF[why[0].split('.')[1]] ? [SELF[why[0].split('.')[1]], { d: why[1].d }] : ['why.auto', { why: t(...why), of: why }]);
    },
    // 怎麼說照 snap.land（trip.js），跟指示牌、對位尺同一個判斷
    land({ landing, land, toStop }) {
      if (typeof landing !== 'number' || !land) return null;
      // 手已經照做、那一句還留著的時候，理由也先不換
      if (land === 'ease' ? landing > 0 : land === 'press' && landing < 0) return /land/.test(said?.[0]) ? said : null;
      const side = landing > 0 ? 'past' : 'short', on = land === 'good' && toStop < 0 ? 'fine' : land;
      return [`why.land.${{ good: 'good', later: toStop > 0 && 'near', fine: side === 'past' ? 'inPast' : 'inShort' }[on] || (landing >= 300 ? 'far' : side)}`, { d: near(landing) }];
    },
    soft: () => ['why.soft'],
    close: ({ tolerance }) => ['why.close', { d: near(tolerance) }],
    keep: ({ assist, input }) => (assist === 'easy' && input.park ? ['why.keep'] : null),
    coming: ({ assist, input }) => (assist === 'easy' && input.braked ? ['why.coming'] : null),
    helped: ({ safety, input }) => (safety.helper === 'stop' && !input.park ? ['why.helped'] : null),
    climb: ({ step, grade }) => (step?.point === 'go' && grade > 0 ? ['why.climb'] : null),
    // 還沒到該煞的時候，才算得出要多遠；已經在煞了就說還剩多少
    stopping(snap, held) {
      const d = room(snap), v = Math.round(kmhOf(snap)), spare = held && said[0] === 'why.nearing' ? v : 1;
      if (!snap.leg.stops || snap.toStop <= 0 || d === null && !(snap.toStop < snap.safety.targetDist)) return null;
      return d !== null && snap.toStop - d > spare && v > 5 ? ['why.stopping', { v, d: far(d) }] : ['why.nearing', { d: far(snap.toStop) }];
    },
    spare(snap) { const v = Math.round(kmhOf(snap)), k = Math.round(snap.safety.guideKmh); return k > v ? ['why.spare', { v, k }] : null; },
    hill(snap, held) { return snap.grade < (held ? -3 : -5) && kmhOf(snap) > capOf(snap) * (held ? 0.7 : 0.8) ? ['why.hill', { k: Math.round(capOf(snap)) }] : null; },
    over(snap, held) { const v = kmhOf(snap), route = routeOf(snap), hold = snap.input.holdKmh, more = hold && hold <= capOf(snap) ? 1.5 : 0; return v > snap.limit.now + more + (held ? 0.5 : 1) ? ['why.over', { k: Math.round(snap.limit.now), v: Math.round(v) }] : route && v > route + more + 1 ? ['why.route', { k: Math.round(route) }] : null; },
    route(snap) { const k = routeOf(snap); return k ? ['why.route', { k: Math.round(k) }] : null; },
    ahead(snap, held) {
      const { safety, limit } = snap, v = kmhOf(snap);
      if (!safety.targetKind || !snap.step && v < safety.targetKmh + (safety.system === 'code' ? 0 : 1)) return null;   // 已經比前面慢了，煞車是為了別的
      // 建議速度已經因為它比速限低，或已經在為它煞車
      return safety.guideKmh < limit.now - (held ? 0 : 2) && v > safety.guideKmh * (held ? 0.75 : 0.85) || safety.brakeIn !== null && safety.brakeIn < 8 ? versus(ahead(snap), v) : null;
    },
    // 定速要調低：設得比這裡的速限高，或前面要先慢下來
    cap: ({ input, limit, assist }, held) => (input.holdKmh > limit.now + 0.5 || held && assist === 'real' && input.holdKmh ? ['why.cap', { k: Math.round(limit.now) }] : null),
    front: (snap) => ahead(snap),
    tail(snap) { const { m, limit } = snap, front = Math.min(track().limit(m), vmaxKmh); return front > limit.now + 4 && kmhOf(snap) > limit.now * 0.85 ? ['why.tail', { k: Math.round(limit.now) }] : null; },
    full(snap, held) { const cap = topOf(snap), { low } = pacing(snap); return kmhOf(snap) > cap * (held ? Math.min(0.88, low) : Math.min(0.92, low + 0.02)) ? [cap >= vmaxKmh ? 'why.top' : 'why.full', { k: Math.round(cap) }] : null; },
    down: ({ grade, a, input }, held) => (grade < (held ? -3 : -6) && a > (held ? -0.03 : 0.02) && !(input.power > 0) ? ['why.down'] : null),
    pass: ({ leg, toStop }) => (!leg.stops && toStop > 0 && toStop < 1500 ? ['why.pass', { station: stationName(leg.to) }] : null),
    soon({ leg, safety }) { const s = !leg.stops ? null : safety.park ? safety.park.brakeIn : safety.targetKind === 'stop' ? safety.brakeIn : null; return s !== null && s > 1 && s < SOON ? ['why.soon', { n: Math.ceil(s) }] : null; },
    // 時刻表寬鬆：開多快就準點。跟指示牌、一句話提示唸同一個數字。滑到比它慢了，就不唸數字，不然會以為該加速
    gentle(snap) {
      if (act === 'set' && snap.assist === 'real') return null;   // 實車只叫他調到速限，不說開多慢就準點
      const { paced, k, ample } = pacing(snap), early = earlyNotice, v = kmhOf(snap);
      if (!paced || ample && act !== 'go' || act === 'go' && v > k + 1) return null;
      return [`why.${act === 'coast' && v < k - 2 ? early ? 'glideEarly' : 'glide' : early ? 'ample' : 'gentle'}`, { n: span(Math.round(-snap.late)), k }];
    },
    roomy: ({ aim }) => (aim?.room?.ample ? ['why.roomy', { station: stationName(aim.room.to) }] : null),
    early: ({ late }, held) => (earlyNotice && late < (held ? -2 : -EVEN) ? ['why.early', { n: span(Math.round(-late)) }] : null),
    even: ({ late, untimed }, held) => (!untimed && Math.abs(late) <= EVEN + (held ? 2 : 0) ? ['why.even'] : null),
    depart: (snap, held) => (kmhOf(snap) < (held ? 20 : 3) && !(held && real - since > LEFT) && (held || snap.due.dep !== null) && snap.doors === 'closed' && !snap.red ? [snap.signal?.kmh !== 0 && snap.signal ? 'why.clear' : 'why.shut'] : null),
    // 輕鬆：按著也不會超過速限，車子自己守著
    capped: (snap, held) => (snap.assist === 'easy' && kmhOf(snap) > capOf(snap) * (held ? 0.94 : 0.98) ? ['why.capped', { k: Math.round(capOf(snap)) }] : null),
    up: (snap, held) => (snap.grade > (held ? 6 : 8) && (snap.step || kmhOf(snap) < capOf(snap) - 5) ? ['why.up'] : null),   // 真把手：快到速限時要講的是速限
    steady(snap) { const k = snap.input.holdKmh; return k ? ['why.steady', { k: Math.round(k) }] : null; },
    behind: (snap, held) => (snap.late > (held ? 2 : EVEN) && kmhOf(snap) < capOf(snap) - 3 ? ['why.behind', { n: span(Math.round(snap.late)) }] : null),
    near(snap, held) { const cap = snap.limit.now, v = kmhOf(snap); return v > cap - (held ? 14 : 10) && v < cap ? ['why.near', { k: Math.round(cap) }] : null; },
    room: (snap) => (kmhOf(snap) < snap.limit.now - 3 ? ['why.room', { k: Math.round(snap.limit.now) }] : null),
  };

  let earlyNotice = false;
  let act = null, id = null, said = null, since = 0, wrote = 0, real = 0, eased = 0, idle = Infinity;
  const start = (next) => { act = next; id = said = null; since = wrote = real; };
  const fresh = (next) => { if (real - wrote >= TICK || next[0] !== said?.[0] || next[1]?.k !== said[1]?.k) { said = next; wrote = real; } return said; };
  return (snap, tip = snap.step?.id) => {
    // 原因只跟著早到那句出現，換回一般滑行後不再另外提醒。
    earlyNotice = tip === 'early' || tip === 'earlyPass' || tip === 'tip.early';
    if (!tip) { start(null); return null; }
    const { helper } = snap.safety, step = (snap.dt || 0) / Math.max(1, snap.scale || 1), mine = snap.input.park || typeof snap.landing === 'number', eases = helper && helper !== 'stop' && !mine && snap.a < -0.1 && (helper !== 'overspeed' || kmhOf(snap) > capOf(snap) + 2);
    real += step;
    if (eases) { eased += step; idle = 0; } else if ((idle += step) > HELP.off || mine) eased = 0;
    if (eased > HELP.on && snap.phase === 'running' && !/horn/.test(tip) && !/^(go|under)$/.test(ACT[tip])) {   // 叫他按前進的時候，不說車子自己在慢下來
      const why = eases && REASON.auto(snap);
      if (why && act !== 'auto') start('auto');
      if (why || act === 'auto' && said) return why ? fresh(why) : said;
    }
    const next = ACT[tip] ?? null, order = ORDER[next] ?? [], old = next === act && id ? REASON[id](snap, true) : null;
    if (old && (real - since < STAY || order.find((x) => (x === id ? old : REASON[x](snap, false))) === id)) return fresh(old);
    start(next);
    for (const x of order) if ((said = REASON[x](snap, false) || null)) { id = x; break; }
    return said;
  };
}
