// 評分：停車、準點、平穩、規章。所有門檻與配分都是遊戲設定。
export const ITEMS = ['stop', 'time', 'smooth', 'rules'];
export const WEIGHTS = { stop: 35, time: 25, smooth: 20, rules: 20 };
export const EASY = { items: ['stop', 'time', 'smooth', 'greet'], weights: { stop: 40, time: 20, smooth: 20, greet: 20, rules: 20 } };
const HELPED = 60;           // 三顆鈕：這一站是車子幫忙停的，停車最多幾分
const WORST = 300, FREEZE = 10;   // 一站最多算差 3 秒（單位 0.01 秒）；該煞車前幾秒內按暫停也算差這麼多
export const GRADES = [['you', 92], ['jia', 82], ['yi', 70], ['bing', 55], ['ding', 0]];
// 給人看的細等第。優、甲下、乙下、丙下的門檻跟上面一樣，解鎖與紀錄照舊看五等；要減一等就拿掉一行，再把門檻分過
export const MARKS = [['you', 92], ['jiaTop', 90], ['jiaUp', 87], ['jia', 84], ['jiaLow', 82], ['yiTop', 78], ['yi', 74], ['yiLow', 70], ['bingTop', 65], ['bing', 60], ['bingLow', 55], ['ding', 0]];
const AGAIN = 30;            // 上手：停下來又往前挪或倒回去，停車扣幾分
const SAVED = 0.6;           // 上手：車子替他煞了這麼多秒，才算幫忙停的；手慢一拍不算
export const MULTIPLIERS = { easy: 1, own: 1.08, standard: 1.15, real: 1.3, duty: 1.5 };
const TOLERANCE = { metro: 0.5, agt: 0.5, tra: 2, hsr: 2, tram: 3, forest: 3 };

// 規章扣分；cap 是全程總分上限
const RULES = {
  spad: { points: 60, cap: 54 },
  doors: { points: 40, cap: 69 },
  doorside: { points: 30 },
  missed: { points: 50, cap: 69 },
  overspeed: { points: 12 },
  emergency: { points: 15 },
  penaltyEmergency: { points: 30 },
  penaltyService: { points: 15 },
  horn: { points: 8 },
  neutral: { points: 15 },
  vigilance: { points: 15 },
  rollback: { points: 20 },
  early: { points: 20 },
  guard: { points: 20 },
};
const OWNED = /^(rollback|vigilance)$/;   // 這兩種介入自己就有一條，不再記一次「太快」
const COOLDOWN = 8;          // 同一件事在這幾秒內只記一次
const OVER_KMH = 3, OVER_S = 2;
const COMFORT_A = 1.2, COMFORT_J = 0.9, COMFORT_STOP = 0.45;
const REST = 0.02;
const UNREST = { stagger: [8, 24], tumble: [25, 60] };   // 速限關掉的不算超速，改看乘客：站不穩、摔倒一次各扣平穩幾分，最多幾分
const NEAR = 150;            // 離停車點這麼近停下來又動，才算挪
const SPAN = 240;            // 站間開得比這久，晃動照時間攤：路長加減速的次數本來就多
const CALLS = 10;            // 確認呼喚、回應號訊一次積分加 1%，最多加這麼多

export const gradeOf = (score) => GRADES.find(([, min]) => score >= min)[0];
export const markOf = (score) => MARKS.find(([, min]) => score >= min)[0];

const num = (x) => typeof x === 'number' && Number.isFinite(x);
const clamp = (x) => Math.max(0, Math.min(100, x));
const round = (x) => Math.round(x * 10) / 10;
const nameOf = (x) => String(x?.id ?? x?.name ?? x);

export function stopScore(error, tol) {
  const e = Math.abs(error), zero = Math.max(tol * 5, 5);
  if (e <= tol * 0.25) return 100;
  if (e <= tol) return 100 - 30 * (e - tol * 0.25) / (tol * 0.75);
  return clamp(70 * (zero - e) / (zero - tol));
}

export function timeScore(late) {
  const over = late >= 0 ? late - 10 : -late - 20;
  return clamp(100 - Math.max(0, over) * 100 / 90);
}

const isStopSignal = (g) => !!g && (g.kmh === 0 || /^(r|red|stop)$/i.test(g.aspect));

/** free：雪橇，只看停得準不準、有沒有打到招呼。from：中斷前 save() 存下來的 */
export function createScore({ run = {}, assist = 'standard', loco = false, free = false, from = null } = {}) {
  const level = assist in MULTIPLIERS ? assist : 'standard';
  const multiplier = MULTIPLIERS[level];
  const standard = run.tolerance ?? TOLERANCE[run.system] ?? 2;
  const easy = level === 'easy', own = level === 'own', pedals = easy || own;   // 輕鬆看按煞車的早晚，上手看停在哪；配分一樣
  const order = pedals ? [...EASY.items, 'rules'] : ITEMS, weights = pedals ? EASY.weights : WEIGHTS;
  const stops = from?.stops ?? [], met = from?.met ?? { done: 0, total: 0, list: [], trains: [] };
  let cur = from?.cur ? { ...from.cur, rules: new Map(from.cur.rules) } : null, prev = null, last = null, failed = false, ended = false;
  let { cap = 100, distance = 0, t = 0, calls = 0 } = from ?? {};
  const lastHit = new Map(from?.hits);
  const excused = () => last?.excused ?? from?.excused ?? 0;   // 剛接回來還沒走到第一格，用存下來的
  let overFor = 0, loose = !!from?.loose;                  // loose：這趟有一段是關掉速限開的

  const near = (rest) => !!rest && !rest.red && Math.abs(rest.toStop) < NEAR;   // 在停車點附近停下來，不是等紅燈
  const newLeg = (snap) => ({
    index: snap.leg.index, leg: snap.leg, tol: snap.tolerance ?? standard, moved: 0, done: false, rest: null, late: null,
    rules: new Map(), sec: 0, accel: 0, jerk: 0, jolt: 0, emergency: 0, stagger: 0, tumble: 0, first: null, moves: 0, saved: 0, cue: null, froze: false, greet: 0, missed: 0, t0: null, t1: 0, due: null,
  });

  function violate(code) {
    const rule = RULES[code];
    if (!rule || !cur) return;
    const at = lastHit.get(code);
    lastHit.set(code, t);
    if (at !== undefined && t - at < COOLDOWN) return;
    const n = (cur.rules.get(code) || 0) + 1;
    cur.rules.set(code, n);
    if (rule.cap) cap = Math.min(cap, rule.cap);
    if (/^(emergency|penaltyEmergency|rollback)$/.test(code)) cur.emergency++;
  }

  function close(kind) {
    if (!cur || cur.done) return null;
    cur.done = true;
    if (cur.leg.last && kind !== 'partial') ended = true;   // 最後一站停好就算開完，不等開門與收尾
    const stopsHere = cur.leg.stops !== false, tol = cur.tol ?? standard;
    const rest = cur.rest, helped = !free && stopsHere && (own ? cur.saved > SAVED : easy && cur.cue === null);
    let error = null, late = cur.late;
    if (kind === 'partial' || free) late = null;
    else if (stopsHere) {
      if (kind === 'doors' || (rest && Math.abs(rest.toStop) <= Math.max(tol * 10, 15))) {
        const at = rest ?? { toStop: last.toStop, late: last.late };
        error = num(at.toStop) ? -at.toStop : null;
        late = at.late;
      } else violate('missed');
    }
    const deductions = [];
    const add = (item, code, points, n) => {
      if (points >= 0.5) deductions.push({ item, code, points: round(points), vars: { n } });
    };
    const scores = { stop: null, time: null, smooth: null, rules: null, ...(pedals && { greet: null }) };
    if (free) Object.assign(cur, { accel: 0, jerk: 0, jolt: 0, emergency: 0, stagger: 0, tumble: 0 });

    if (kind !== 'partial' && stopsHere) {
      scores.stop = error === null ? 0 : stopScore(error, tol);
      if (error !== null) add('stop', error > 0 ? 'over' : 'short', 100 - scores.stop, Math.abs(error).toFixed(2));
      if (own && cur.moves) { const points = Math.min(AGAIN, scores.stop); add('stop', 'again', points, cur.moves); scores.stop -= points; }
      if (helped && scores.stop > HELPED) { add('stop', 'helped', scores.stop - HELPED, 1); scores.stop = HELPED; }
    }
    if (num(late)) {
      scores.time = pedals && late < 0 ? 100 : timeScore(late > 0 ? Math.max(0, late - excused()) : Math.min(0, late + (cur.spare ?? 0)));   // 等紅燈誤的點不扣；照平常開就會早到的，也不扣
      add('time', late > 0 ? 'late' : 'ahead', 100 - scores.time, Math.round(Math.abs(late)));
    }

    const share = Math.min(1, SPAN / cur.sec) || 1, accel = Math.min(50, cur.accel * share * 12), jerk = Math.min(30, cur.jerk * share * 8);
    const jolt = Math.min(40, cur.jolt), eb = Math.min(60, cur.emergency * 25);
    const [stagger, tumble] = ['stagger', 'tumble'].map((k) => Math.min(UNREST[k][1], (cur[k] || 0) * UNREST[k][0]));
    scores.smooth = clamp(100 - accel - jerk - jolt - eb - stagger - tumble);
    add('smooth', 'accel', accel, cur.accel.toFixed(1));
    add('smooth', 'jerk', jerk, cur.jerk.toFixed(1));
    add('smooth', 'jolt', jolt, 1);
    add('smooth', 'hardstop', eb, cur.emergency);
    add('smooth', 'stagger', stagger, cur.stagger);
    add('smooth', 'tumble', tumble, cur.tumble);

    let lost = 0;
    for (const [code, n] of cur.rules) {
      const points = RULES[code].points * n;
      lost += points;
      add('rules', code, points, n);
    }
    // 三顆鈕沒有犯規就不列這一項，有人可以打招呼才算招呼
    scores.rules = pedals && !lost ? null : clamp(100 - lost);
    if (pedals && cur.greet + cur.missed) {
      scores.greet = 100 * cur.greet / (cur.greet + cur.missed);
      add('greet', 'greet', 100 - scores.greet, cur.missed);
    }

    for (const k of order) if (scores[k] !== null) scores[k] = round(scores[k]);
    const legCap = Math.min(100, ...[...cur.rules.keys()].map((c) => RULES[c].cap ?? 100));
    const total = Math.min(legCap, weigh(scores));
    const entry = run.legs?.find((l) => l.legIndex === cur.index), cue = cur.cue === null ? null : Math.round(cur.cue * 100) / 100;
    const out = {
      dirId: entry?.dirId ?? run.dirId ?? null,
      index: cur.index, from: nameOf(cur.leg.from), to: nameOf(cur.leg.to),
      length: cur.leg.length ?? 0, stops: stopsHere, complete: kind !== 'partial',
      error: error === null ? null : Math.round(error * 100) / 100,
      late: num(late) ? Math.round(late) : null,
      moves: error === null ? 0 : cur.moves, first: error === null || !cur.moves ? null : Math.round(cur.first * 100) / 100,   // 挪過才有：第一次停差多少
      secs: cur.t0 === null ? 0 : round(cur.t1 - cur.t0), off: cur.due === null ? null : round(cur.due), faults: [...cur.rules.values()].reduce((a, b) => a + b, 0),   // 開了幾秒、離表定差幾秒、犯規幾次：本週挑戰用
      scores, total: round(total), points: Math.round(total * multiplier),
      grade: gradeOf(total), mark: markOf(total), deductions, cue, helped,
      gap: !easy || !stopsHere ? null : error === null || cue === null || cur.froze ? WORST : Math.min(WORST, Math.round(Math.abs(cue) * 100)),
    };
    stops.push(out);
    return out;
  }

  // 規章只會扣分：三顆鈕沒犯規就不列這一項，犯了規從原本的分數往下扣，不能拿去跟低分平均
  function weigh(scores) {
    let sum = 0, w = 0;
    for (const k of order) if (k !== 'rules' && scores[k] !== null) { sum += scores[k] * weights[k]; w += weights[k]; }
    if (!w) return 0;
    const all = w + weights.rules, clean = pedals ? sum / w : (sum + 100 * weights.rules) / all;
    return Math.max(0, clean - (100 - (scores.rules ?? 100)) * weights.rules / all);
  }

  function feed(snap) {
    if (!snap?.leg) return;
    const dt = num(snap.dt) ? snap.dt : 0;
    t += dt;
    if (cur && cur.index !== snap.leg.index) { close('leg'); cur = null; overFor = 0; prev = null; }
    cur ??= newLeg(snap);
    cur.leg = snap.leg;
    const v = Math.abs(snap.v || 0), a = snap.a || 0;

    let step = v * dt;
    if (prev && num(snap.m) && num(prev.m) && Math.abs(snap.m - prev.m) < 200) step = Math.abs(snap.m - prev.m);
    distance += step;
    cur.moved += step;

    if (v > 0.3 && snap.doors && snap.doors !== 'closed') violate('doors');
    if (snap.input?.emergency && !prev?.input?.emergency && v > 1) violate('emergency');
    const pen = snap.safety?.penalty;
    if (pen && pen !== prev?.safety?.penalty && !OWNED.test(snap.safety.reason)) violate(pen === 'emergency' ? 'penaltyEmergency' : 'penaltyService');

    loose ||= !!snap.safety?.loose;
    overFor = !snap.safety?.loose && snap.limit?.now > 0 && v * 3.6 > snap.limit.now + OVER_KMH ? overFor + dt : 0;
    if (overFor >= OVER_S) { violate('overspeed'); overFor = 0; lastHit.set('overspeed', t); }

    const g = prev?.signal;
    if (isStopSignal(g) && v > 0.3 && g.dist <= Math.max(3, v * dt * 2)
      && (!snap.signal || snap.signal.dist < 0 || snap.signal.dist > g.dist + 20)) violate('spad');

    if (!cur.done) {
      if (v > 0.3) cur.t0 ??= t - dt;
      if (v > REST && snap.aim) cur.spare = snap.aim.room.early;
      if (v > REST) { cur.t1 = t; cur.due = num(snap.late) ? snap.late : null; }
      if (own && snap.safety?.helper === 'stop') cur.saved += dt;
      if (v > 0.3) {
        cur.sec += dt;
        cur.accel += Math.max(0, Math.abs(a) - COMFORT_A) * dt;
        const j = num(snap.jerk) ? snap.jerk : prev && dt ? (a - prev.a) / dt : 0;
        cur.jerk += Math.max(0, Math.abs(j) - (loco ? 2 : 1) * COMFORT_J) * dt;   // 機車拉的車廂，車鉤一鬆一緊本來就會頓
      }
      if (v > REST && near(cur.rest)) cur.moves++;
      if (v > REST) cur.rest = null;               // 停偏了慢慢挪，算最後停的位置
      if (v <= REST && prev && Math.abs(prev.v) > REST) {
        cur.jolt += Math.max(0, Math.abs(prev.a || 0) - COMFORT_STOP) * 60;
      }
      if (v <= REST && cur.moved > 20) cur.rest = { toStop: snap.toStop, late: cur.rest?.late ?? snap.late, red: !!snap.red };
      if (near(cur.rest)) cur.first ??= -cur.rest.toStop;
      if (v > REST || snap.leg.stops === false) cur.late = num(snap.late) ? snap.late : null;
    }
    last = snap;
    prev = snap;
    if (!cur.done && v <= REST && cur.moved > 20 && (snap.doors === 'opening' || snap.doors === 'open')
      && snap.leg.stops !== false) close('doors');
  }

  // 保安與主程式回報的事件；和 feed 自己看到的重複時只算一次
  function event(type, data = {}) {
    if (type === 'violation') violate(data.kind);
    else if (type === 'penalty') OWNED.test(data.reason) || violate(data.level === 'emergency' || data.penalty === 'emergency' ? 'penaltyEmergency' : 'penaltyService');
    else if (type === 'overspeed') data.loose || violate('overspeed');
    else if (UNREST[type]) { if (cur && !cur.done && data.loose) cur[type] = (cur[type] || 0) + 1; }
    else if (type === 'depart' && data.early > 5) violate('early');
    else if (type === 'call' || type === 'answer') calls++;
    else if (type === 'cue') { if (cur && !cur.done) cur.cue ??= data.late; }   // 後面補按的不算
    else if (type === 'pause') { const left = data.safety?.park?.brakeIn; if (cur && cur.cue === null && left >= 0 && left <= FREEZE) cur.froze = true; }
    else if (type === 'greet') {
      // 對向列車是多出來的，不算進「幾個地方裡打到幾個」
      if (data.kind === 'train') met.trains.push(data); else { met.done++; met.total++; met.list.push(data); }
      if (cur) cur.greet++;
      calls++;
    }
    else if (type === 'greetMiss') { met.total++; if (cur) cur.missed++; }
    else if (type === 'fail') failed = true;
  }

  function flush() {
    if (!cur || cur.done) return;
    const passed = cur.leg.stops === false && last && last.toStop <= 1, tol = cur.tol ?? standard;
    const arrived = cur.leg.stops !== false && cur.rest && Math.abs(cur.rest.toStop) <= Math.max(tol * 10, 15);
    if (passed || arrived) close('leg');
  }

  // 還沒跑完的段只有犯規時才列入，且不改動進行中的累積
  function pending() {
    if (!cur || cur.done || !cur.rules.size) return null;
    const keep = cur;
    cur = { ...keep };
    const out = close('partial');
    stops.pop();
    cur = keep;
    return out;
  }

  function result() {
    flush();
    const part = pending();
    const all = part ? [...stops, part] : stops, n = stops.length || 1, items = {};
    for (const k of order) {
      const xs = (stops.length ? stops : all).map((s) => s.scores[k]).filter((x) => x !== null);
      items[k] = xs.length ? round(xs.reduce((p, q) => p + q, 0) / xs.length) : null;
    }
    // 沒開完的那一段只有扣分算進來，不增加站數，也不跟著平均平穩；少扣的站算滿分
    const lost = all.reduce((sum, s) => sum + 100 - (s.scores.rules ?? 100), 0);
    if (all.length) items.rules = pedals && !lost ? null : round(clamp(100 - lost / n));
    const total = round(failed ? Math.min(weigh(items), 40) : Math.min(weigh(items), cap));
    const sums = new Map();
    for (const s of all) for (const d of s.deductions) {
      if (s === part && stops.length && d.item !== 'rules') continue;
      const x = sums.get(d.code) ?? { item: d.item, code: d.code, points: 0, stations: 0 };
      x.points = round(x.points + d.points / n);
      x.stations++;
      sums.set(d.code, x);
    }
    const bonus = Math.min(CALLS, calls);
    return {
      total, grade: gradeOf(total), mark: markOf(total), points: Math.round(total * multiplier * (1 + bonus / 100)), multiplier, assist: level, calls, bonus,
      items, greet: met, failed, loose, complete: stops.length > 0 && !failed, distance: Math.round(distance),
      gap: easy && ended && !failed && stops.every((s) => !s.stops || s.error !== null) ? stops.reduce((sum, s) => sum + (s.gap ?? 0), 0) : null,
      stops: stops.slice(), deductions: [...sums.values()].sort((p, q) => q.points - p.points),
    };
  }

  /** 邊開邊看的：停好的站、這一段開了幾秒、犯了哪些規 */
  const live = () => ({ stops, bad: cur && !cur.done ? [...cur.rules.keys()] : [], secs: cur && !cur.done && cur.t0 !== null ? cur.t1 - cur.t0 : 0 });

  const save = () => ({ stops, met, cap, distance, t, calls, loose, excused: excused(), hits: [...lastHit], cur: cur && { ...cur, rules: [...cur.rules] } });

  return { feed, event, live, save, stopResult: () => stops.at(-1) ?? null, froze: () => !!cur?.froze, result };
}
