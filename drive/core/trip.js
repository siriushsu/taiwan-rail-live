// 一趟車的規則：時刻、停站、車門、換段、倍速。把物理、保安、號誌串起來，每格給一份 snap。不碰畫面。
// 秒數與距離沒有註明的都是遊戲設定。
import { brakeRate, createTrain } from './physics.js';
import { createSafety, override } from './safety.js';
import { createPace, pacing } from './pace.js';
import { createComfort } from './comfort.js';
import { share } from './takeover.js';
import { nearestCrossing, overTurnout } from './track-sound.js';
import { SHUT } from './stopping.js';

export const LEAD = 10;      // 第一站：開車前幾秒坐上車。關門與等號訊本來就比較久的，再多幾秒
const DOOR = 3;              // 開門、關門各幾秒
const BOARD = 12;            // 門至少開幾秒
const SLOW = 8;              // 關門後幾秒下一段的風景還沒備好，就告訴司機在等什麼
const SETTLE = 0.6;          // 停穩多久才算停好
const LOOK = 1.2;            // 車長或乘客看到停妥，多久後開門
const NUDGE = 5;             // 沒停進容許範圍，車長多等幾秒讓司機挪
const CHECK = 2;             // 車長看過車門關妥，多久後給號訊
const POINTS = 6;            // 分道上車長扳轉轍器幾秒
const WHISTLE = 1.5;         // 適度汽笛一聲（舊行車細則）
const MISS = 100;            // 停過頭超過這麼多就算過站
const EARLY = 5;             // 早開幾秒以上算早開
const JAM = 4;               // 車門夾到東西，重新打開幾秒
const SHOW = 2.2;            // 三顆鈕：門開好以後，等開車的時間不管多長都濃縮成幾秒，看完上下車就關門
const PARK = 0.6;            // 停著時幫忙踩住的軔
const EDGE = 200, CREEPING = 1.5;   // 沿線鋪到停車點外幾公尺（車窗頁是 230）、等的時候最慢每秒幾公尺
export const RATES = [1, 2, 4, 8];   // 玩家選得到的時間倍速
const FAST = RATES.at(-1), HANDLED = 1;   // 站間最多幾倍；真把手的車剛動過把手，幾秒內最多 2 倍，看得到反應
const QUIET = 9, WAVE = 2;   // 標誌幾秒後就到的，不快轉；對向車與看車的人最多 WAVE 倍，來得及按鳴笛
const NOTICE = 3;            // 要動手之前，照原速至少留幾秒（真實時間）。離得越遠快得越多，靠近時一路慢下來
const GRIP = 9, FIRM = { own: 4, standard: 2, real: 2 };   // 自己煞車：離停下來還有這幾秒以上，可以快一點，最多幾倍。拉把手的要一直微調，快了會停不準
const LAST = 3;              // 車子自己停進站：沒有事要做，只有最後幾秒照原速，看它停準
const EASY_OFF = 5;          // 一直開踩著煞車：每秒幾公尺以下照原速
const CREEP = 150;           // 上手停短了，差這麼多以內按住前進是慢慢挪過去
const READY = 2;            // 中斷後接著開：離該煞車至少留幾秒
const TAKE = 15, SOON = 7;   // 半路接手，手還沒放上踏板前車子自己照原速跑幾秒；離該煞車剩 SOON 秒就不等了

// 照 clamp(剩幾秒 / c, 1, x) 倍一路慢下來，那 sec 秒實際要幾秒
const real = (sec, c, x) => (sec <= c ? sec : sec <= c * x ? c + c * Math.log(sec / c) : c + c * Math.log(x) + (sec - c * x) / x);
/** 遊戲裡還有 sec 秒停妥，最後 brake 秒在煞車：照現在選的倍速實際要幾秒。車內廣播排時間用，跟下面的 spare() 同一套 */
export const lasting = (sec, brake, { rate, assist }) => {
  const x = Math.max(1, rate || 1), stop = Math.max(0, Math.min(sec, brake)), easy = assist === 'easy';
  return (easy ? real(stop, LAST, x) : real(stop, GRIP, Math.min(FIRM[assist] ?? 2, x))) + real(sec - stop, NOTICE, x);
};

// 各系統怎麼站停。open、close：車長（guard）做，或司機要按的那一件；lead：開車前幾秒關門
// sign：要等出發號訊；reply：司機怎麼回應，call 呼喚、horn 鳴笛、time 核對時刻
const WORK = {
  tra: { open: 'guard', close: 'guard', lead: 8, sign: true, reply: 'call' },
  steam: { open: 'guard', close: 'guard', lead: 8, sign: true, reply: 'horn' },
  hsr: { open: 'release', close: 'guard', lead: 12, reply: 'time' },
  metro: { open: 'open', close: 'close', lead: 5 },
  tram: { open: 'release', close: 'close', lead: 5 },
};
const workOf = ({ kind, system }) => WORK[kind === 'agt' ? 'metro' : /^(afr|tsc)$/.test(system) ? 'steam' : kind] ?? WORK.tra;

// 停準的範圍（公尺）：輕鬆、上手、標準、實車
const STOP = { metro: [2.5, 1.8, 1, 0.5], tram: [4, 3.5, 3, 2], rail: [3, 2.5, 2, 1] };
const LEVEL = { easy: 0, own: 1, standard: 2, real: 3 };
const doorsOnPlatform = (vehicle) => /^(metro|agt|hsr)$/.test(vehicle.kind);   // 有月台門，停不準就開不了
export function toleranceOf(vehicle, assist) {
  const group = /^(metro|agt)$/.test(vehicle.kind) ? 'metro' : vehicle.kind === 'tram' || /^(afr|tsc)$/.test(vehicle.system) ? 'tram' : 'rail';
  return STOP[group][LEVEL[assist] ?? LEVEL.standard];
}

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

const REACT = 0.5;           // 看到提示到手動作，算幾秒
const STEADY = 0.6;          // 「會停在哪」的說法換了，至少留幾秒
const SPOT = 0.5;            // 差幾公尺以內算剛好
const FAR = 300;             // 會停過頭這麼多公尺以上，就當作停不下來
const CRAWL = 8;             // 上手：時速幾公里以下，會停在範圍裡就不再叫人微調
const LOOSE = 1, AGAIN = 0.55;   // 上手：會停短，差到車速走幾秒的距離才叫他鬆；鬆到剩幾秒的距離就叫他按回去
const AGAIN_IN = 5;          // 幾秒內又要煞車，就不叫他放開
const SINK = 0.1;            // 放著每秒會快這麼多公尺以上，才當成要一直踩著煞車的下坡
const EASY_HILL = 27, CLIMB = 14;                          // 一直開：上得去的坡（‰）。開到別的系統，再陡的坡都當成這款車爬得動的，每 1 km/h/s 的起步加速抵幾‰
const AHEAD = 1.5;                                         // 一直開：前面還沒鋪好的，至少留幾秒的路
const KEEP = 0.8;                                          // 定速：差每秒幾公尺就用全力補
const SOFT = 0.48;           // 停住那一刻減速度這麼多以內，站著的人不會晃

// 真把手（標準、實車）：照現在這一段煞下去會停在哪、該換到第幾段。煞車有多大力、車有多重，看車子的反應學，坐滿或下雨都對得上
function createHint(vehicle, nb, tilt) {
  const { brake: B, lengthM } = vehicle, rate = brakeRate(vehicle), piped = /auto|steam/.test(B.type), wait = B.buildS + (piped ? lengthM / 250 : 0) + 1;
  const up = piped ? B.buildS / 2.3 + 0.4 + lengthM / 220 : B.buildS, down = piped ? B.releaseS / 2.3 + 0.4 + lengthM / 100 : B.releaseS;
  let mass = vehicle.massT * 1.15, gain = 1, grip = 0, held = 0, was = 0, v = 0, m = 0, drag = 0, stopping = false, age = 1, hint = null;

  function feel(dt, st, brake) {
    const F = st.forces, force = F.electric + F.air;
    v = st.v;
    if (v > 1 && Math.abs(st.a) > 0.25) mass += (clamp((F.traction + F.grade - F.resist - force) / st.a, 0.9 * vehicle.massT, 1.6 * vehicle.massT) - mass) * Math.min(1, dt / 4);
    held = brake === was ? held + dt : 0;
    was = brake;
    grip = force / mass;
    drag = F.resist / mass / (1 + (v / 12) ** 2);
    const full = brake * (rate(v) - F.resist / mass);
    if (held > 2.5 * up && v > 2 && full > 0.08) gain += (clamp(grip / full, 0.5, 1.2) - gain) * Math.min(1, dt / 1.5);
  }
  // 換到第 n 段（late 秒後才換），還要幾公尺才會慢到 to
  function reach(n, late = 0, to = 0) {
    let x = 0, u = v, b = grip;
    for (let i = 0; i < 400 && u > to; i++) {
      const h = Math.max(0.12, u / 30), air = drag * (1 + (u / 12) ** 2), want = (late > 0 ? was : n / nb) * gain * Math.max(0, rate(u) - air);
      b += (want - b) * Math.min(1, h / (want > b ? up : down));
      const a = b * (1 + 0.1 / (1 + u * u)) + air + tilt(m + x), w = u - a * h;
      if (w <= to) return x + (u * u - to * to) / 2 / a;
      if (w > v + 8 || (a <= 0 && late <= 0 && Math.abs(want - b) < 0.02)) return Infinity;
      x += (u + w) / 2 * h;
      u = w;
      late -= h;
    }
    return u > to ? Infinity : x;
  }
  const least = (fits) => { let n = 0; while (n < nb && !fits(n)) n++; return n; };

  /** 回傳 { word, to, landing }：to 是該換到的段數。word：good fine later press ease soft（在停這一站）、keep harder enough（在減到某個速度）、null（還沒煞） */
  function judge(snap, brake, a) {
    const { toStop: d, leg, safety, limit, phase, tolerance } = snap, n = Math.round(brake * nb), kmh = v * 3.6, firm = Math.round(0.65 * nb);
    const { targetKind: kind, targetKmh, targetDist } = safety, legal = Math.min(safety.legalKmh, limit.now), lid = Math.min(legal, safety.allowKmh ?? Infinity);
    // 現在就放開，軔鬆完之前還會再慢一截：夠慢到速限就不用再煞
    const over = kmh > lid + 0.5 && !(n && reach(0, REACT, lid / 3.6) < (wait + 3) * v);
    // 下坡放著每秒會快多少；hold：剛好撐得住的是第幾段
    const sink = -(Math.min(tilt(m), tilt(m + v * (REACT + up))) + drag * (1 + (v / 12) ** 2)), hold = sink > SINK ? least((k) => k / nb * gain * rate(v) > 0.96 * sink) : 0;
    // 前面有要先慢下來的地方：哪一段剛好來得及，還要全程不碰到保安的線。比停車點還遠的（終點站後面的路線盡頭）不算
    const goal = kind && kind !== 'stop' && !(leg.stops && d > -tolerance && targetDist > d) && kmh > targetKmh + (safety.system === 'code' ? 0 : 1) ? targetKmh / 3.6 : null;
    const room = (k) => (k > 0.88 * nb ? targetDist : targetDist - (safety.system === 'code' ? goal * 0.5 + 1 : Math.max(goal * wait, rate(0) * wait * wait / (2 * nb / Math.max(1, k) - 2 / 0.9))));
    const fit = goal === null ? 0 : least((k) => reach(k, REACT, goal) <= room(k)), ebb = n > 0 && goal !== null && !fit;
    let slow = goal === null || ebb ? 0 : Math.max(1, fit);
    if (goal === 0 && !over && kmh < 0.75 * safety.guideKmh) slow = 0;                               // 前車還遠、已經慢很多了，不用一路煞到停
    if (over) {
      const sharp = least((k) => reach(k, 0, (legal - 1) / 3.6) < (wait + 3) * v);
      slow = Math.max(slow, safety.system === 'code' ? Math.ceil(nb / 2) : 2, kmh < lid + 5 ? Math.min(sharp, Math.ceil(nb / 2)) : sharp);   // 只快一點的，軔慢也不用拉到底
    }
    const parks = leg.stops && d > -tolerance && phase === 'running' && v > 0.05, near = parks && d < (stopping ? 3 : 1.6) * reach(firm) + 30;
    stopping = near && (n ? stopping || goal === null : stopping && !(snap.input.power > 0));
    if (stopping && n && slow <= n) {
      const past = Math.min(FAR, reach(n) - d), at = (k) => (k === n ? past : reach(k, REACT) - d), off = Math.abs(past), was = hint?.word, mark = 0.2 * tolerance - 0.01 * d;
      // 停得到、快停了：鬆到停住時不會頓的那一段
      const soft = v < 3.5 && least((k) => (k + 1) / nb * gain * rate(0) > SOFT);
      if (soft && soft < n && at(soft) < -0.1 * tolerance && at(soft) > -tolerance) return { word: 'soft', to: soft, landing: past };
      if (off <= SPOT * (was === 'good' ? 1.6 : 1)) return { word: 'good', to: n, landing: past };
      if (off <= (was === 'good' || was === 'fine' ? 1 : 0.8) * tolerance) return { word: 'fine', to: n, landing: past };
      // 寧可先煞重一點，等鬆一段剛好停得到的時候再鬆，不用來回換
      const right = Math.max(1, least((k) => k > 0 && at(k) <= mark));
      if (past > 0) return { word: past > Math.max(0.04 * d, (v < 1.2 ? 1.3 : 0) * tolerance) ? 'press' : 'later', to: right > n ? right : 0, landing: past };
      return at(1) < -Math.max(tolerance * 0.8, 1.5 * v) ? { word: 'ease', to: 0, landing: past } : { word: right < n ? 'ease' : 'later', to: right, landing: past };
    }
    // 還沒煞：該拉到第幾段。0 是還不用煞：前面那個速限已經符合了，或拉一段都還會停短
    if (!n) {
      const due = hold > 0 && kmh + 3.6 * sink * (REACT + up + 0.5) > legal, park = (near || kind === 'stop') && reach(1, REACT) > d - Math.max(tolerance, 1.5 * v) ? Math.max(1, least((k) => reach(k, REACT) <= d + 0.2 * tolerance)) : 0;
      return { word: null, to: Math.max(goal !== null || over ? slow : park, due ? hold : 0), landing: null, sink, hill: due };
    }
    if (hold && !over && slow <= hold) {
      // 長下坡：踩著剛好撐住坡度的那一段，太慢才少一段。全放掉的話，軔一鬆完就衝過頭
      const slack = kmh < Math.max(legal - 8, 0.86 * legal), to = kmh < 0.6 * legal && a < 0 ? Math.min(hold, n) - 1 : slack ? hold - 1 : hold, soon = kmh + 3.6 * (sink - grip) * (REACT + up) > legal;
      return { word: n > to && (slack || a < -0.03 || n > hold + 1) ? 'enough' : n < hold && soon && !slack ? 'harder' : 'keep', to, landing: null, sink };
    }
    const level = tilt(m) + drag * (1 + (v / 12) ** 2) < -0.02 && kmh > Math.max(legal - 4, 0.85 * legal);                   // 下坡：放開就會超過
    return { word: slow > n ? (over || goal !== null && reach(n, 0, goal) > targetDist - goal ? 'harder' : 'keep') : ebb || !level && !(safety.brakeIn !== null && safety.brakeIn < AGAIN_IN) && (!slow || slow < n - 1) ? 'enough' : 'keep', to: slow, landing: null };
  }
  return (dt, st, snap, brake) => {
    feel(dt, st, brake);
    m = snap.m;
    if ((age += dt) >= 0.1) { age = 0; hint = judge(snap, brake, st.a); }
    return hint;
  };
}

// 照這款車該有的加速、速限與煞車，走到 f 成時該用掉幾成時間（services.js 排時刻時算好的）
function spent({ plan }, f) {
  const x = clamp(f, 0, 1) * (plan.length - 1), k = Math.min(plan.length - 2, Math.floor(x));
  return plan[k] + (plan[k + 1] - plan[k]) * (x - k);
}

/** 中斷後接著開：順延過的時刻放回班表。要排在 openLines() 之後，號誌是照原本的時刻排的 */
export function restamp(run, { legs }) { legs?.forEach(([dep, arr, stops], k) => Object.assign(run.legs[k], { dep, arr, stops })); }

/**
 * run：buildRun() 的結果。lines：openLines() 的結果，依序排好的 { first, last, track, blocks }。
 * controls：操作模組，每格讀它的 input 與 notch。weather()：{ rain, night }。
 * config.resume.trip：中斷前 save() 存下來的，有的話從那裡接著開。
 */
export function createTrip({ vehicle: car, run, lines, config = {}, controls, emit = () => {}, weather = () => ({}), incidents = { slow: [], jam: new Set() } }) {
  if (car.freight) incidents.jam.clear();               // 貨車沒有旅客，車門不會夾到東西
  const { legs } = run, { input } = controls, kept = config.resume?.trip, from = kept?.k ?? 0, assist = config.assist in LEVEL ? config.assist : 'standard';
  const easy = assist === 'easy', own = assist === 'own', auto = easy || own;   // 輕鬆與上手：三顆鈕，車門、號訊、換向自動。上手的停車與速限自己顧
  // 只有兩顆踏板，機車拉的列車改成每一節同時煞、同時放，不必估氣走完整列車的時間，也煞得比較有力，不然進站要按住一兩分鐘；軔管的錶照樣會動
  const vehicle = auto && /auto|steam/.test(car.brake.type) ? { ...car, brake: { ...car.brake, type: 'ep', buildS: easy ? 2 : 1.4, releaseS: easy ? 2 : 1.2, gauge: true, serviceKmhs: Math.max(2.8, car.brake.serviceKmhs), emergencyKmhs: Math.max(3.6, car.brake.emergencyKmhs) } } : car, work = workOf(vehicle);
  // 股間踏階只有 4.8 m。兩側門框及彎道合計預留 1.2 m，超出時可繼續挪車。
  const normal = toleranceOf(vehicle, assist), stepped = k => legs[k].dirId?.startsWith('afr-main-1-') && /^(獨立山|多林|十字路)$/.test(legs[k].to);
  let tolerance, reach;
  function limitsAt(k) {
    tolerance = stepped(k) ? Math.min(normal, 1.8) : normal;
    reach = own || doorsOnPlatform(vehicle) || stepped(k) ? tolerance : tolerance + 5;
  }
  limitsAt(from);
  for (const line of lines) line.safety = createSafety({ vehicle, track: line.track, assist, emit });
  const lineOf = (k) => lines.find((x) => k >= x.first && k <= x.last);
  const geo = legs.map((l, k) => ({ ...lineOf(k).track.legs[l.legIndex] }));
  const hint = /^(standard|real)$/.test(assist) && createHint(vehicle, config.simple ? 20 : vehicle.notches?.brake || 7, (m) => 0.93 * 9.81 * line.track.grade(m - vehicle.lengthM, m) / 1000);   // 單一滑桿一格是 5%
  const comfort = vehicle.free && !vehicle.roam ? null : createComfort({ emit });   // 雪橇沒有乘客
  const tempo = createPace({ legs, trackOf: (k) => lineOf(k).track, vehicle, exact: config.daily?.kind === 'time' });
  const flips = (k) => !!legs[k].reverse !== !!legs[k - 1].reverse;

  // 相鄰兩段的里程換算。同一條線接在前段終點；換線對齊停車點（竹南、八堵那幾站兩條線差一兩百公尺）；換向就反過來
  const seam = (k) => (lineOf(k) === lineOf(k - 1) ? [geo[k - 1].length, 0] : [geo[k - 1].stopB, geo[k].stopA]);
  const ahead = (x, k) => { const [a, b] = seam(k); return (x - a) * (flips(k) ? -1 : 1) + b; };
  const behind = (x, k) => { const [a, b] = seam(k); return (x - b) * (flips(k) ? -1 : 1) + a; };

  let line = lineOf(from), cur = from, page = from, s = geo[from].stopA, odo = 0;
  const most = Math.max(LEAD, work.lead + 2), lead = clamp(config.lead ?? most, work.lead + 2, most);   // 接手停在月台的車：它剩幾秒開車就等幾秒
  let taking = 0, cruise = 0;                            // 還沒換手：剩幾秒、照多快跑
  const thrift = config.free === 'spark';                // 一格電：本來就要慢慢滑，滑著的時候都能快轉
  const { roam = false } = vehicle, hill = Math.max(EASY_HILL, CLIMB * vehicle.accelKmhs);   // 一直開：不自己煞車、沒有時刻，停好就能再走
  let ease = 1;                                          // 等沿線鋪好的時候，時間走幾成
  let keeping = roam, wish = 0;                          // 定速：放手就維持放手那一刻的車速（公尺每秒）
  const roomy = config.mode === 'free' && !run.serviceId && !run.untimed;
  const swift = config.mode === 'mission' || !!config.week, final = () => swift && last();   // 任務：最後一站停妥就結算，不等開門
  let calm = false;                                      // 旁邊有車正在過，不快轉
  let dead = false, easing = false;                      // dead：沒有電了，出不了力，煞車照常。easing：放手也照這裡該有的速度自己開
  const begin = run.begin ?? legs[0].dep, behindhand = begin - legs[0].dep;   // 挑戰：那天起站就晚開的，照晚的開，不算司機的
  let t = begin - lead, phase = 'loading', doors = 'open', timer = 0, open = BOARD, rest = 0, asked = false, excused = behindhand, was = 0;
  let started = false, arrived = false, late = null, owed = behindhand, ending = 0;
  let guard = null, leaving = false, replied = false, whistle = 0;   // guard：close 等車長號訊、ready 可以開了。leaving：關了門還沒動
  let hasty = false, frozen = false, agape = false, shown = 0, scale = 1, rate = 1, touched = 0, hand = 0, safe = null, snap = null, slipping = false, sliding = false, held = false, backing = false, creeping = false, contact = false, waiting = false;
  let told = null, toldFor = 0;                          // 「會停在哪」現在的說法、說了幾秒
  const hour = t / 3600 % 24, busy = (hour > 7 && hour < 9) || (hour > 17 && hour < 19);
  let train = make(from);
  if (kept) {
    ({ t, excused, owed } = kept);
    kept.others.forEach((list, i) => lines[i]?.blocks.load(list));
  }

  function make(k) { return createTrain(vehicle, { load: busy && !/^(afr|tsc)$/.test(vehicle.system) ? 0.8 : 0.35, pushing: !!legs[k].reverse }); }

  const last = () => cur === legs.length - 1;
  const departure = () => (arrived ? (legs[cur + 1] ?? legs[cur]).dep : cur ? legs[cur].dep : begin);
  const toStop = () => geo[cur].stopB - s;
  const closing = () => departure() - work.lead;                         // 該關門的時刻
  const blocked = () => !!snap?.red && snap.red.why !== 'junction';      // 前面不通就先不關門；路口號誌關好門再等
  const due = () => open >= BOARD && t >= closing() && !blocked();
  const show = /^(easy|own)$/.test(assist) && config.mode !== 'lesson', brief = () => show && arrived && phase === 'dwell' && !blocked();   // 起點站等開車、前面不通都照舊
  const parked = () => phase === 'stopped' && legs[cur].stops && !legs[cur].turn && rest >= SETTLE && Math.abs(toStop()) <= reach;
  // 任務開到底了，只是沒停進範圍：停著不動幾秒就照停的位置結算，不用再挪。差更多的（score.js 也不算有停到）還沒到站；等紅燈的不算
  const settled = () => final() && !stepped(cur) && phase === 'stopped' && legs[cur].stops && !legs[cur].turn && rest >= SETTLE + NUDGE && toStop() <= Math.max(tolerance * 10, 15) && !(snap?.red && snap.red.dist <= toStop());
  // 現在輪到司機做的那一件
  function todo() {
    if (auto) return null;
    if (phase === 'stopped' && SHUT.test(legs[cur].to)) return null;
    if (phase === 'stopped') return work.open !== 'guard' && !asked && parked() ? work.open : null;
    if (phase === 'dwell') return work.close === 'close' && due() ? 'close' : null;
    return guard === 'ready' && !replied ? 'answer' : null;
  }
  // 現在（或下一次）開門的是哪一側
  // 月台在哪一邊是照行進方向記的；林鐵倒退開的那一段駕駛室朝後，左右要對調
  const side = () => {
    const station = line.track.stations[legs[cur].legIndex + (started || arrived ? 1 : 0)];
    if (!station || SHUT.test(station.name)) return null;
    const v = station.side ?? null;
    return legs[cur].reverse ? { left: 'right', right: 'left' }[v] ?? v : v;
  };
  // 車窗頁還沒換段時，換算成它那一段的里程
  function onPage() {
    let x = s;
    for (let k = cur; k > page; k--) x = behind(x, k);
    return x;
  }

  // 一直開：沒有時刻表，開到哪一段就從那一刻算起
  function postpone(k, dep) { const l = legs[k], T = l.arr - l.dep; l.dep = dep; l.arr = dep + T; }

  function enter(k) {
    s = ahead(s, k);
    if (flips(k)) { train = make(k); odo = 0; }
    cur = k;
    limitsAt(k);
    if (roam && !arrived) postpone(k, t);
    started = arrived = hasty = false;
    late = null;
    if (k > line.last) { line = lineOf(k); emit('line', { track: line.track }); }
    emit('leg', { index: k, from: legs[k].from, to: legs[k].to, stops: legs[k].stops });
  }

  function openDoors() {
    phase = 'opening'; doors = 'opening'; timer = 0; arrived = true;
    if (roam && !last()) postpone(cur + 1, t + DOOR + BOARD + work.lead);   // 開門、上下車、關門，不必等到幾點
    else if (roomy && late < 0) for (const l of legs.slice(cur + 1)) { l.dep += late; l.arr += late; }   // 時刻是自己估的：早到就整張提前，照平常停多久就開，不在月台上等到那個估出來的時刻
    owed = Math.max(0, late);
    excused = Math.min(excused, owed);                     // 已經追回來的就不必再原諒
    emit('doors', { state: 'opening', side: side() });
    emit('arrive', { station: legs[cur].to, error: -toStop(), late, last: last() });
  }
  function closeDoors() {
    phase = 'closing'; doors = 'closing'; timer = 0;
    leaving = true; replied = false;
    emit('doors', { state: 'closing', side: side() });
    if (work.close === 'guard') { guard = 'close'; emit('guard', { kind: 'close' }); }
    if (arrived) enter(cur + 1);
  }
  // 車真的動了：沒等到號訊、時刻還沒到都算違規
  function depart() {
    const early = departure() - t;
    started = true; owed = 0;
    if (guard === 'close' && work.sign && !auto) emit('violation', { kind: 'guard' });
    if (leaving) emit('depart', { station: legs[cur].from, early: early > EARLY && !auto ? early : 0, ...(snap?.aim?.room.ample && { room: snap.aim.room }) });
    guard = null; leaving = false;
  }
  function reply() {
    replied = true;
    if (work.reply === 'horn' && !input.horn) whistle = WHISTLE;
    emit('answer');
  }
  function swing(state) { doors = state; emit('doors', { state, side: side() }); }
  function fail(reason) {
    if (phase === 'failed' || phase === 'finished') return;
    phase = 'failed'; ending = 0;
    emit('fail', { reason });
  }

  // 車門與停站。用真實秒，畫面上的門才跟得上
  function stations(dt) {
    const leg = legs[cur], still = train.state.v === 0, off = toStop();
    timer += dt;
    rest = still ? rest + dt : 0;
    if (!still) asked = false;
    if (Math.abs(train.state.v) > 0.3 && !started) depart();
    if (phase === 'dwell') {
      open += dt * scale;
      if ((auto || work.close === 'guard') && due()) closeDoors();
    } else if (phase === 'closing') {
      if (timer > DOOR * 0.7 && incidents.jam.delete(cur)) { timer = -2 * DOOR - JAM; emit('jam'); swing('opening'); }
      else if (timer < 0) { if (doors === 'opening' && timer >= -DOOR - JAM) swing('open'); else if (doors === 'open' && timer > -DOOR) swing('closing'); }
      if (timer >= DOOR && page === cur) { doors = 'closed'; phase = 'running'; timer = 0; emit('doors', { state: 'closed' }); }
      else if (timer >= SLOW && timer - dt < SLOW) emit('bare', { shut: true });   // 門關了，下一段的風景還沒備好
    } else if (phase === 'opening') {
      if (timer < DOOR && !final()) return;
      doors = 'open'; open = show && work.open !== 'guard' ? LOOK : 0;   // 開門前多等的，算在停站時間裡
      emit('doors', { state: 'open' });
      phase = last() ? 'finished' : 'dwell';
    } else if (phase === 'finished' || phase === 'failed') {
      if ((ending += dt) > (hasty || (final() && phase === 'finished') ? 0.3 : 2.5) && ending < Infinity) { ending = Infinity; emit('finish', { failed: phase === 'failed' }); }
    } else {
      if (vehicle.free && leg.stops && !leg.turn && !last() && off < -reach && train.state.v > 0.3) leg.stops = false;   // 沒停就是路過，不算過站
      if (roam && last() && off < -reach && train.state.v > 0.3) { if (!ending) { ending = 1; emit('onward', { v: train.state.v }); } return; }   // 到底了沒停：帶著現在的車速換到下一趟
      if (!leg.stops && off <= 0) return enter(cur + 1);
      if (off < -MISS) {
        if (roam && leg.turn) return enter(cur + 1);           // 分道衝過頭：直接換方向
        if (last() || leg.turn) return fail('overrun');
        emit('violation', { kind: 'missed' });
        return enter(cur + 1);
      }
      if (s < geo[cur].stopA - 130) return fail('back');
      if (phase === 'running' && still && started) {
        phase = 'stopped';
        if (leg.stops && Math.abs(off) <= MISS && !run.untimed) late = lateness();
        emit('stop', { toStop: off, accel: train.state.stopAccel });
      } else if (phase === 'stopped' && !still) phase = 'running';
      if (guard === 'close' && still && !blocked() && (work.sign ? timer >= CHECK : t >= departure() - 1)) {
        guard = 'ready';
        if (work.sign) emit('guard', { kind: 'ready' });
      }
      // 分道是在尾軌折返，開過頭一點也能換向
      if (leg.turn && phase === 'stopped' && rest > 2 && off <= reach) {
        enter(cur + 1);
        turned();
      } else if (SHUT.test(leg.to)) {
        // 分道或號誌站沒有客運月台。停穩後結束單段任務，或關著門繼續下段。
        if (parked() || settled()) {
          if (last()) { phase = 'finished'; arrived = true; }
          else { enter(cur + 1); phase = 'running'; }
        }
      } else if (parked()) {
        if (show && !hasty && rest < SETTLE + LOOK) return;   // 留一點時間看停得準不準
        if (final() ? rest >= SETTLE + (Math.abs(off) > tolerance ? NUDGE : LOOK) : work.open === 'guard' ? rest >= SETTLE + (Math.abs(off) > tolerance ? NUDGE : show && hasty ? 0 : LOOK) : auto || asked && (work.open === 'open' || timer >= LOOK)) openDoors();
      } else if (settled()) openDoors();
    }
  }

  function lateness() {
    if (roam) return 0;
    const leg = legs[cur], { stopA, stopB } = geo[cur], T = leg.arr - leg.dep;
    if (arrived) return last() ? late : Math.max(late, t - departure());
    if (!started) return Math.max(0, t - leg.dep);
    return t - leg.dep - T * spent(leg, (s - stopA) / (stopB - stopA));
  }

  // 現在最多能快轉幾倍；有事要做，或快到速限變化、號誌、車站，就是 1
  const wait = () => clamp((snap?.red?.left ?? 0) / 12, 10, 40);         // 等紅燈：預告要等很久的再快一點
  function spare() {
    if (calm || taking > 0 || snap?.ride?.level) return 1;
    if (roam && phase === 'running') return !snap ? 1 : input.brake ? clamp(Math.abs(snap.v) / EASY_OFF, 1, 4) : snap.v || input.power > 0 ? FAST : 1;   // 沒有非做不可的事：煞車快停下來以外都能快轉
    if (phase === 'dwell') return Math.max(blocked() ? wait() : 1, Math.min((closing() - t - 1) / 2, open < BOARD ? 4 : 40));
    if (phase === 'stopped') return snap?.red && rest > 1 ? wait() : 1;
    if (phase !== 'running' || !snap) return 1;
    const v = Math.abs(snap.v), kmh = v * 3.6, soon = (x) => x.state === 'now' || (x.state === 'ahead' && x.dist < 40 + v * QUIET);
    const pulling = input.power > 0 && !input.brake && snap.a > -0.05 && snap.toStop > 120, ending = 2 * snap.toStop / Math.max(0.1, v);   // 起步、慢慢爬坡也快轉；進站前慢慢靠的照原速
    if (safe.warn || safe.penalty) return 1;
    if (easy && (input.park || input.braked || safe.helper === 'stop')) return clamp(ending / LAST, 1, FAST);    // 按過煞車，或車子自己在煞：會自己停好
    const most = snap.friends?.some(soon) ? WAVE : FAST;
    if ((!pulling && kmh < (thrift ? 8 : Math.min(20, 0.6 * snap.limit.now))) || (safe.duty && !(auto && safe.duty.kind === 'horn') && soon(safe.duty))) return 1;
    if (auto && !thrift && !input.power && kmh < 0.75 * pacing(snap).top) return 1;                                   // 滑到太慢，該加速了
    const next = legs[cur].stops && safe.park ? safe.park.brakeIn : Infinity;
    if (easy) return input.brake ? 1 : clamp(next / NOTICE, 1, most);                                          // 速限變低車子會自己慢下來
    if (input.brake > 0 && legs[cur].stops && snap.toStop > 0 && snap.a < -0.2) return clamp(ending / GRIP, 1, Math.min(most, FIRM[assist]));
    const top = own ? safe.legalKmh : Math.min(snap.limit.now, safe.allowKmh ?? Infinity), full = (top + 1 - kmh) / Math.max(0.01, snap.a * 3.6);   // 照現在的加速，幾秒後到速限
    return clamp(Math.min(own ? next : Infinity, safe.brakeIn ?? Infinity, snap.a > 0.03 ? full : Infinity) / NOTICE, 1, most);
  }
  // 倍速照玩家選的一直有效：要動手之前自己回到原速，做完再接著快。三顆鈕的車，等開車的時間不管選幾倍都會快轉
  function pace(dt, lid) {
    const now = input.power + 3 * input.brake + 7 * (input.reverser ?? 1) + 17 * (input.holdKmh || 0), room = spare();
    touched = !auto && phase === 'running' && now !== hand ? HANDLED : Math.max(0, touched - dt);
    hand = now;
    shown = phase === 'dwell' ? shown + dt : 0;
    if (brief()) return scale = clamp(Math.max(closing() - t, BOARD - open) / Math.max(dt, (hasty ? 0 : SHOW) - shown), 1, 60);
    const eager = rate > 1 || (auto && phase === 'dwell' && open > 3), top = phase === 'running' ? rate : Infinity;
    const want = eager ? Math.min(room, top, touched ? 2 : Infinity, Math.max(1, lid / Math.max(1, train.state.v))) : 1;
    scale = want < scale ? Math.max(want, scale - Math.max(12, 3 * scale) * dt) : Math.min(want, scale + (want > FAST ? 20 : 0.75 * want) * dt);
    if (doors === 'opening' || doors === 'closing') scale = 1;
    return scale;
  }

  const env = {
    grade: roam ? (a, b) => clamp(line.track.grade(a, b), -hill, hill) : (a, b) => line.track.grade(a, b), curvature: (a, b) => line.track.curvature(a, b), tunnel: (m) => line.track.tunnel(m),
  };

  // 從半路接手：config.at 是那班車真的在哪、多快（f 是整列車的中間走了幾成，頭尾兩端各對到停車點）；沒有就看車窗頁停在哪，車速照表定行程算。時刻都照表定行程；前面有慢行、號誌或別的車，就先慢下來
  function join() {
    const leg = legs[0], { stopA, stopB } = geo[0], T = leg.arr - leg.dep;
    if (config.at) s = clamp(config.at.s ?? stopA + config.at.f * (stopB - stopA), stopA + 1, stopB - 1);
    const f = clamp((s - stopA) / (stopB - stopA), 0.01, 0.99);
    const pace = 0.02 * (stopB - stopA) / T / (spent(leg, f + 0.01) - spent(leg, f - 0.01));
    t = begin + T * spent(leg, f);                       // 誤點的車，連晚的一起算
    phase = 'running'; doors = 'closed'; started = true;
    cruise = roam ? config.at.v : Math.min(config.at?.v ?? pace, (config.at ? 0.98 : 0.92) * shoot(0, weather()).safety.guideKmh / 3.6);
    taking = auto ? TAKE : 0;
    wish = cruise;
    train.reset(cruise);
  }
  // 中斷後接著開：停在站上的從那一站等開車，在路上的照原來的地方、原來的速度。那時候正在煞車的先慢一點，手放上來還來得及煞
  function back() {
    if (kept.s === undefined) {
      phase = 'dwell';
      if (legs[cur - 1]?.turn || SHUT.test(legs[cur].from)) turned();
      return;
    }
    ({ s, late } = kept);
    phase = kept.halted ? 'stopped' : 'running'; doors = 'closed'; started = true;
    const { limit, safety: { guideKmh } } = shoot(0, weather());
    cruise = Math.min(kept.v, (guideKmh < limit.now - 1 ? 0.92 : 1) * guideKmh / 3.6);
    train.reset(cruise);
    for (let i = 0; i < 40 && cruise > 0.5 && legs[cur].stops && shoot(0, weather()).safety.park?.brakeIn < READY; i++) train.reset(cruise *= 0.9);
    taking = auto && cruise > 1 ? TAKE : 0;
  }
  function turned() {
    phase = 'running'; doors = 'closed'; replied = false; timer = CHECK - POINTS;
    if (work.sign) guard = 'close';
  }

  // 下一段沿線還沒備好時，現在最多開多快（公尺每秒）：鋪好的盡頭當成紅燈，慢下來等。車窗頁的畫面只到那裡，照樣往前衝的話，畫面會停在站外，快的車再也接不回來
  function lidOf(bare) {
    if (!bare || phase !== 'running') return Infinity;
    if (roam) return Math.max(CREEPING, (geo[page].stopB + EDGE - onPage()) / AHEAD);   // 一直開不踩煞車：照剩下幾秒的路把時間放慢，車速不變
    return Math.max(CREEPING, Math.sqrt(1.6 * vehicle.brake.serviceKmhs / 3.6 * Math.max(0, geo[page].stopB + EDGE - onPage())));
  }

  /** 每格一次，dt 是真實秒；bare：下一段沿線還沒備好。回傳給車窗頁的位置、車速與車門 */
  function frame(dt, bare = false) {
    if (phase === 'loading') { if (kept) back(); else if (config.midway) join(); else if (SHUT.test(legs[cur].from)) turned(); else phase = 'dwell'; }
    if (frozen && (phase === 'stopped' || agape && phase === 'dwell')) {   // 在看重播，或開著門在交班：時刻與成績都停在這一刻，只有停穩多久照算，看完馬上開門
      rest += dt; timer += dt;
      snap = { ...snap, dt: 0, scale: 0, input: { ...input }, act: todo() };
      return { s: onPage(), v: 0, doors, go: false };
    }
    const lid = lidOf(bare);
    ease = roam ? Math.min(lid / Math.max(1, train.state.v), ease + dt, 1) : 1;
    const h = dt * pace(dt, lid) * ease, shut = doors === 'closed', st = train.state;
    t += h;
    const over = phase === 'finished' || phase === 'failed';
    if (taking > 0 && (input.power || input.brake || input.horn || input.emergency || (legs[cur].stops && safe?.park?.brakeIn < SOON) || (taking -= dt) <= 0)) taking = 0;
    const alone = easing && !input.power && !input.brake && !input.emergency && { ...input, power: 1, holdKmh: Math.max(5, Math.min(snap?.limit.now ?? 25, safe?.guideKmh ?? 25) - 2) };
    // 定速只補力、不煞車：下坡會越跑越快
    if (roam) wish = !/^(running|stopped)$/.test(phase) || input.emergency ? 0 : input.brake ? (st.v > 1 ? st.v : 0) : input.power ? Math.max(wish, st.v) : wish;
    const rolling = roam && keeping && wish > 1 && !input.power && !input.brake && { ...input, power: clamp((wish - st.v) / KEEP + 0.35, 0, vehicle.kind === 'steam' ? 0.7 : 1) };
    const cmd = override(taking ? { ...input, power: 1, holdKmh: cruise * 3.6 } : rolling || alone || input, safe), sky = weather();
    if (dead) { cmd.power = 0; cmd.holdKmh = null; }
    const early = vehicle.free && st.v > lid;               // 雪橇開得比沿線備得快；別的車有速限，只要不快轉就追不上
    if (early && !roam) { cmd.power = 0; cmd.holdKmh = null; cmd.brake = Math.max(cmd.brake || 0, clamp(0.8 + (st.v - lid) / 4, 0, 1)); }
    if (early && !waiting) emit('bare');
    waiting = early;
    whistle = Math.max(0, whistle - dt);
    if (work.reply === 'horn' && input.horn && todo() === 'answer') reply();
    // 三顆鈕停過頭：方向自動切到後退，推加速就倒回去，到停車點自己停住
    const past = auto && !roam && phase === 'stopped' && legs[cur].stops && !legs[cur].turn && toStop() < -reach;
    if (past) backing = true;
    else if (phase !== 'running' && phase !== 'stopped') backing = false;
    const home = backing && (toStop() > -0.6 - st.v * st.v || (st.v === 0 && toStop() >= -reach)), fast = backing && Math.abs(st.v) > 0.9;   // 倒車每小時 3 公里上下
    // 標準：停過頭切後退倒回去，車子自己壓在倒車上限以下，越近越慢；停在哪還是自己煞。實車不幫
    const rear = assist === 'standard' && safe?.backKmh && input.reverser < 0 && legs[cur].stops && !legs[cur].turn && !legs[cur].reverse && toStop() < 0 ? Math.min(safe.backKmh - 1, 4 - toStop() / 4) / 3.6 : null, quick = rear !== null && Math.abs(st.v) > rear + 0.1;
    if (rear !== null) { cmd.power = Math.min(cmd.power || 0, 0.4) * clamp((rear - Math.abs(st.v)) / 0.4, 0, 1); cmd.holdKmh = null; }
    // 上手停短了：按住前進就用走路的速度挪過去，放開就停，到停車點自己停住
    if (!own || !legs[cur].stops || legs[cur].turn || !/running|stopped/.test(phase)) creeping = false;
    else if (phase === 'stopped' && !backing) creeping = toStop() > 0 && toStop() < CREEP;
    const inch = creeping ? cmd.brake || !cmd.power || toStop() < 0.2 ? 0 : Math.min(4, Math.sqrt(0.4 * toStop())) : null;
    if (inch !== null) {
      const more = inch - st.v, climb = clamp(-st.forces.grade / vehicle.massT / (vehicle.accelKmhs / 3.6), 0, 0.8);
      cmd.power = more > 0 ? cmd.power * Math.min(1, climb + 0.1 + 0.8 * more) : 0;
      cmd.brake = Math.max(cmd.brake || 0, !inch ? 0.35 : more < -0.1 ? Math.min(0.6, -more) : 0);
    }
    if (own && phase === 'stopped' && legs[cur].stops && !legs[cur].turn && toStop() <= 0 && !backing) { cmd.power = 0; cmd.brake = Math.max(cmd.brake || 0, 0.35); }   // 停在範圍裡了，還按著前進也不再動
    const heading = auto ? (backing ? -1 : input.reverser || 1) : (input.reverser ?? 1) * (legs[cur].reverse ? -1 : 1);
    // 坡上起步：出力還撐不住坡度之前先不放軔。電車按著軔沒有出力，照電門開多大估
    const push = vehicle.loco ? st.forces.traction * heading : (cmd.holdKmh > 0 ? 1 : cmd.power || 0) * vehicle.accelKmhs / 3.6 * vehicle.massT;
    const weak = push + st.forces.grade * heading < 0;
    held = !shut || home || (over ? st.v === 0 : assist !== 'real' && (auto ? st.v * heading : Math.abs(st.v)) < 0.1 && (!(cmd.power > 0) || weak));   // 三顆鈕在坡上往後溜也要停住
    env.m = line.track.at(legs[cur].legIndex, s);
    env.adhesion = 1 - (auto ? 0.1 : 0.4) * (sky.rain || 0) * (env.tunnel(env.m) ? 0 : 1);   // 三顆鈕沒有撒砂，雨天只滑一點點
    env.power = safe?.powered !== false;
    train.step(shut ? h : dt, {
      ...cmd, reverser: heading, power: shut && !over && !home && !fast ? Math.min(cmd.power, backing ? 0.4 : 1) : 0, holdKmh: shut && !over ? cmd.holdKmh : null,
      brake: held || over ? Math.max(cmd.brake || 0, PARK) : fast || quick ? Math.max(cmd.brake || 0, 0.3) : cmd.brake,
    }, env);
    s += st.s - odo;
    odo = st.s;
    stations(dt);
    snap = shoot(h, sky);
    // 等車長、等號訊、被號誌擋住而多晚的不算司機的：班表車另外記著，自由行駛就把後面的時刻順延
    const lost = snap.late <= owed ? 0 : st.v ? Math.max(0, 1 - (safe.heldKmh ?? Infinity) / snap.limit.now) : +(!snap.act && !!(snap.red || guard === 'close' || /dwell|closing/.test(phase)));
    if (run.serviceId) excused += h * lost;
    else if (lost) for (const l of legs.slice(arrived ? cur + 1 : cur)) { l.dep += h * lost; l.arr += h * lost; }
    for (const z of incidents.slow) if (!z.done && z.leg === cur && snap.m > z.b - 5) { z.done = true; excused += z.cost; }   // 慢行到停車點為止的，停妥前就要算
    // 車頭壓過道岔；換線那一格里程會跳，不算
    if (overTurnout(line.track.turnouts, was, snap.m)) emit('turnout');
    was = snap.m;
    if (snap.slip > 0.3 !== slipping && (slipping = !slipping)) emit('slip');
    if (snap.slide > 0.3 !== sliding && (sliding = !sliding)) emit('slide');
    if (!!snap.contact !== contact) emit('contact', { on: contact = !contact });
    return { s: onPage(), v: page < cur && flips(cur) ? -train.state.v : train.state.v, doors, go: page < cur };
  }

  // 速限牌顯示線路速限與這款車極速取小的
  function limits({ now, next }) {
    const top = Math.min(now, vehicle.vmaxKmh), then = next && Math.min(next.kmh, vehicle.vmaxKmh);
    return { now: top, next: next && then !== top ? { ...next, kmh: then } : null };
  }

  function shoot(h, sky) {
    const leg = legs[cur], g = geo[cur], { track, blocks, safety } = line, st = train.state, m = track.at(leg.legIndex, s);
    const signals = blocks.update(t, m), halt = signals.find((x) => x.m > m && x.kmh === 0), bend = track.curvature(m - 20, m + 20), tunnel = track.tunnel(m), rain = sky.rain || 0;
    const now = {
      t, dt: h, phase, scale, assist, tolerance, s, m, free: !!vehicle.free, cars: vehicle.own && vehicle.cars,
      v: st.v, a: st.a, jerk: st.jerk, sway: st.sway, wheel: st.wheel, slip: st.slip, slide: st.slide, amps: st.amps, tap: st.tap, compressor: st.compressor,
      forces: st.forces, pressure: st.pressure, engine: st.engine, steam: st.steam, coupler: st.coupler, contact: st.contact,
      leg: { index: cur, from: leg.from, to: leg.to, length: g.length, span: g.stopB - g.stopA, stops: leg.stops, turn: !!leg.turn, reverse: !!leg.reverse, last: last(), final: final() },
      toStop: g.stopB - s, due: { arr: leg.arr, dep: arrived ? legs[cur + 1]?.dep ?? null : started ? null : departure() },
      late: run.untimed ? null : lateness(), untimed: !!run.untimed, excused,
      limit: limits(safety.limit(m)), signals, signal: blocks.next(m),
      // 擋在前面、要等它開通的那個；捷運與高鐵沒有燈，只看前車。路線盡頭、平常就是紅燈的出發號誌不算
      red: !roam && halt && halt.why !== 'end' && !halt.usual && halt.m - m < (halt.wayside ? 400 : 60) ? { dist: halt.m - m, why: halt.why, who: halt.who, ...(halt.left && { left: halt.left }) } : null,
      input: { ...input, ...(whistle > 0 && { horn: true }), ...(backing && { reverser: -1 }) }, backing, creeping, notch: { ...controls.notch },
      // 現在輪到司機做的那一件；guard：車長關門了、給號訊了；reply：這款車怎麼回應號訊
      act: todo(), guard, reply: work.reply ?? null,
      // 快轉：null 現在不行、false 可以按、true 開著
      brief: brief(),   // 等開車的時間正濃縮成幾秒
      through: roam,    // 一直開：不會自己停
      rate, could: spare() > 1,   // 玩家選幾倍、現在能不能快一點
      // 方向該放哪邊：1 前進、-1 後退；自動換向時是 0
      need: auto ? 0 : (leg.reverse ? -1 : 1) * (leg.stops && !leg.turn && g.stopB - s < -reach ? -1 : 1),
      doors, doorSide: side(), held, taking: taking > 0,
      grade: track.grade(m - 20, m + 20), bend, radius: Math.abs(bend) > 1e-5 ? 1 / Math.abs(bend) : null, tunnel, bridge: track.bridge(m), crossing: nearestCrossing(track.crossings, m, blocks.system),
      rain, wet: rain > 0 && !tunnel, night: !!sky.night,
    };
    now.safety = safe = safety.update(h, now);
    now.ride = comfort?.(h, now, track) ?? null;         // 乘客站不站得穩
    now.aim = run.untimed ? null : tempo.update({ t, v: Math.abs(st.v), s: s - g.stopA, cur, drag: Math.abs(st.forces?.resist ?? 0) / vehicle.massT / (1 + (st.v / 12) ** 2) });
    // 上手：現在起一直按住煞車會停在哪，跟停車點差幾公尺，正的是超過、負的是不到。開始煞這一站之後才有，放開時會往前移，
    // 又按「前進」、停下來、或沒在停站就是 null
    now.landing = safe.landing;
    // land：會停在哪，指示牌、理由、對位尺都照這一個字，三邊才不會說得不一樣
    let next = null;
    if (hint) { next = hint(h, st, now, input.brake); now.landing = next.landing; now.hint = next; } else if (own && now.landing !== null) next = { word: ownLand(now) };
    const word = now.landing === null ? null : next.word;
    toldFor += h / Math.max(1, scale);
    // 換了段數，剛才那句馬上就不對了，不留
    const stale = told && (/good|fine/.test(told.word) ? word === 'good' || Math.abs(now.landing) > (told.word === 'good' ? 1 : 1.15) * tolerance : told.word === 'press' ? now.landing < 0 : told.word === 'ease' && now.landing > 0);
    if (!word || !told || stale || word === told.word || toldFor >= STEADY) { if (word !== told?.word) toldFor = 0; told = word && next; }
    now.land = told?.word !== 'soft' ? told?.word ?? null : Math.abs(now.landing) <= SPOT ? 'good' : Math.abs(now.landing) <= tolerance ? 'fine' : 'ease';
    if (told && hint) now.hint = { ...now.hint, ...told };
    return now;
  }

  // 上手：會停短很多就叫他鬆一下，鬆到剩一點就按回去。快停了、會停在範圍裡就不再微調
  function ownLand({ landing, v, a, grade }) {
    const short = -landing, slip = v * (1 + 0.0091 * Math.max(0, -grade) / Math.max(0.15, -a));   // 下坡放開一秒，會多滑的比車速走一秒還遠
    const loose = !(input.brake > 0) ? short > AGAIN * slip + 0.2 : v * 3.6 < CRAWL ? short > 0.5 * tolerance : short > Math.max(0.4 * tolerance, (told?.word === 'ease' ? 0.8 : 1) * LOOSE * slip);
    return loose ? 'ease' : Math.abs(landing) <= SPOT ? 'good' : Math.abs(landing) <= tolerance ? 'fine' : landing > 0 ? 'press' : 'later';
  }

  /** 司機做一件事：open、release、close、answer。做不到時回傳原因 */
  function act(name) {
    if (auto) return 'auto';
    if (name === 'answer') {
      if (todo() !== 'answer') return work.reply === 'time' ? 'time' : 'sign';
      reply();
      return null;
    }
    if ((name === 'close' ? work.close : work.open) === 'guard') return 'guard';
    if (name === 'close') {
      if (phase !== 'dwell') return 'moving';
      if (open < BOARD) return 'board';
      closeDoors();
      return null;
    }
    if (phase !== 'stopped' || !legs[cur].stops || legs[cur].turn || SHUT.test(legs[cur].to)) return 'moving';
    if (Math.abs(toStop()) > reach) return toStop() > 0 ? 'short' : 'over';
    if (!asked) { asked = true; timer = 0; }             // 停穩了才開，坡道上車速碰到 0 那一瞬間不算
    return null;
  }

  return {
    get tolerance() { return tolerance; }, get reach() { return reach; }, opens: work.open, frame,
    get snap() { return snap; },
    get time() { return t; },
    /** 車窗頁上車或換好段。leg 是它量到的站間長度與停車點 */
    paged(leg) {
      if (phase === 'loading') s = leg.start ?? s;
      else if (++page === cur && lineOf(page) !== lineOf(page - 1)) s += leg.stopA - geo[page].stopA;
      Object.assign(geo[page], { length: leg.length, stopA: leg.stopA, stopB: leg.stopB });
    },
    act,
    /** 現在的樣子，中斷後放回 config.resume.trip 就能接著開。門還沒關好的都算在那一站等開車；還沒上車、已經開完就是 null。midway：車窗頁先開到這附近；next：下一個停靠站與還有幾公尺 */
    save() {
      if (/loading|finished|failed/.test(phase) || (arrived && last())) return null;
      const k = arrived ? cur + 1 : cur, before = legs[k - 1], rolls = !arrived && (started || (before && !before.stops)), leg = legs[k];
      const all = { k, a: leg.from, b: leg.to, t, excused, owed, others: lines.map((x) => x.blocks.save()), ...((!run.serviceId || vehicle.free) && { legs: legs.map(({ dep, arr, stops }) => [dep, arr, stops]) }) };
      if (!rolls) return all;
      const { stopA, stopB } = geo[k];
      let n = k, left = toStop();
      while (!legs[n].stops && n < legs.length - 1) { n++; left += geo[n].stopB - geo[n].stopA; }
      return { ...all, s, v: Math.max(0, train.state.v), late, halted: phase === 'stopped', next: { to: legs[n].to, left }, midway: Math.max(0.001, share(Math.max(0, s - stopA), stopB - stopA, leg.arr - leg.dep, !before || before.stops, leg.stops)) };
    },
    /** 玩家選的時間倍速 */
    speed(x) { rate = RATES.includes(x) ? x : 1; },
    get rate() { return rate; },
    /** 不看上下車了：這一站馬上開門、馬上關門 */
    hurry() { hasty = true; },
    /** 停妥之後把行程停住，等重播看完 */
    /** open：門開著的時候也停住 */
    freeze(on, open = false) { frozen = on; agape = open; },
    /** 沒有電了（或又有了） */
    drain(on) { dead = on; },
    /** 先照原速 */
    calm(on) { calm = on; },
    /** 放手自動開 */
    hold(on) { easing = on; },
    /** 一直開：放手維持車速，關掉就照一般的滑行 */
    keep(on) { keeping = on; wish = Math.abs(train.state.v); },
    get kept() { return keeping ? wish : 0; },
    ack() { line.safety.ack(); },
    /** 速限關掉（true）或照常，開到一半也能換 */
    loose(on) { for (const x of lines) x.safety.loose(on); },
    mode(name) { line.safety.mode(name); },
    get boards() { return line.safety.boards; },
    get track() { return line.track; },
    get trains() { return line.blocks.trains(); },
  };
}
