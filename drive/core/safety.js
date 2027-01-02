// 保安：由前方速限、號誌與行車許可終點算出允許速度，決定提示、切動力、常用與緊急煞車。
// 標「出處」的數字有公開資料，其餘全是遊戲設定，不是實車數據。
import { FIRM, HOLD_S } from './pedals.js';
import { lineSystem } from './signals.js';

const G = 9.81;
const CODES = [0, 10, 25, 40, 55, 65, 80];                 // 出處：北捷高運量速度碼

// 超過允許速度幾 km/h 就動作。grace：給司機自己煞車的秒數，煞了就不介入
const TRIP = {
  atp: { warn: 1, service: 3, emergency: 5 },               // 出處：台鐵 ATP 超 3 常用、超 5 緊急
  atc: { warn: 1, cut: 1, service: 2, emergency: 10 },
  code: { warn: 1, cut: 1, grace: 3 },                      // 出處：超過速度碼 1 切動力
  cbtc: { warn: 1, cut: 1, service: 3, emergency: 6 },
  sight: { cut: 1, warn: 2, service: 5 },
  none: {},
};
const RELEASE = 15;                                        // 接近紅燈時容許爬到號誌機前的速度
const CREEP = { warn: 0, service: 0.5, emergency: 2 };      // 釋放速度下的門檻，出處：超過即常用、超 2 緊急
// 黃燈：規章要 60 以下通過（signals.js），ATP 自己抓得比較鬆，到下一組感應子才解除。出處：三塊厝事故調查報告的 ATP 紀錄
const CAUTION = 80;
// 地上感應子在號誌機前幾公尺。燈變好了，車上要過了感應子才知道。出處：臺鐵資料季刊 108 年 6 月，850～1100 取 1000
const BALISE = { start: [150, 30], block: [1000, 30], home: [1000, 300, 150] };
const DOORSTEP = 200;                                      // 停在紅燈前這麼近，開通之後到感應子之前只能用釋放速度開

// 限制模式。出處：台鐵責任模式 25、北捷 25（推進系統限速）、環狀線旁通 15（同）、中捷 20（超過即緊急）
const LIMITED = [
  [/^mrt-Y-/, 15, { cut: 0 }], [/^tmrt-/, 20, { cut: 0, emergency: 0.5 }],
  [/^(mrt-(BL|R|G|O)|krtc-K)/, 25, { cut: 0 }], [/./, 25, { warn: 1, service: 3, emergency: 5 }],
];
const ISOLATED = 60;                                       // 出處：台鐵 ATP 隔離限速
// 倒退：台鐵退行 15、北捷後退 5、中捷 20 且最多 5 公尺，出處同上；其餘 10
const BACKING = [[/^tra-/, 15], [/^tmrt-/, 20, 5], [/^(mrt-(BL|R|G|O)|krtc-K)/, 5], [/./, 10]];
const ROLL = 2;                                            // 坡道起步放軔到出力之間可以往後溜幾公尺

const BEFORE = { home: 50, block: 50, start: 5, junction: 5, end: 0, authority: 0 };   // 出處：進站、閉塞號誌機外方 50 公尺停車
const ALLOW = 0.9, GUIDE = 0.65, SPARE = 1.5;              // 允許曲線、建議曲線各用幾成常用煞車；建議再提早幾秒給人反應
const HELP_ON = 0.75, HELP_OFF = 0.3;                      // 輕鬆輔助要用到幾成才開始煞、降到幾成放掉
const PARK_AT = 0.3, SELF = 0.2, PARK_CUE = { hsr: 0.72 }, CUE = 0.67, SQUEEZE = 0.7;   // 輕鬆會自己停進車站：沒按煞車的照停車點前幾公尺算時機、停下來再短幾公尺，請玩家煞車的時機抓幾成常用煞車（沒寫的 CUE）、煞車加滿要幾秒
const DOWNHILL = 0.05;                                     // 輕鬆：下坡放著每秒會快這麼多公尺以上，先用煞車抵掉坡度
const SPOTS = [0.1, 0.3, 0.5, 0.7, 0.9];                  // 從車頭往後幾成車長
const LAND = { v: 0.87, d: 1 };                            // 停進車站的最後一公尺：先煞到這個速度，再輕輕收到停（減速度約 0.38）
// 上手（own）：按住煞車就是固定的減速度（上下坡車子自己補），停在哪由玩家決定
const OWN = {
  early: 0.5, least: 1.2,                                  // 準時按、一直按住，會提早這麼多停下：early 是按下去那時車速走幾秒的距離，再加 least 公尺
  edge: 0.7, last: 0.9, give: 0.8,                         // 會超過停車點太多，保險才多出力，停在容許範圍的 edge 成；沒按的人等到要用 last 成常用煞車才出手，按了又不到 give 成就交還給他
  soft: [1.2, 0.32],                                       // 慢到每秒幾公尺開始放軟，停住那一刻的減速度
  over: 3, back: 1, pull: 0.5,                             // 超過速限幾 km/h 才出手、壓到比速限低多少才放、用幾成常用煞車
  keep: 1.5,                                               // 下坡放著會越滑越快：開到比速限低 keep km/h 就自己守住（真車的抑速），要慢下來還是得按
  show: [5, 15],                                           // 照現在按下去會停短多少以內，才當成在停這一站：車速走幾秒的距離，再加幾公尺
};
const IDLE = { atp: 90, atc: 60 }, ANSWER = 5;             // 警醒：幾秒沒動作就警報（出處：台鐵報導、高鐵官網）；再幾秒煞車
const WHISTLE = { atp: 600, none: 150 };                   // 鳴笛標離平交道多遠。台鐵 600 出處：軌道標誌規則；林鐵慢，縮短
const DEAD = { half: 11, board: 22.5, ready: 200, bow: 15 };   // 切、復標離中性區間 22.5，預標再往前 200，出處：軌道標誌規則；bow 集電弓離車頭
const CRAWL = 15;                                          // 停在無電區裡的人，救援最快推到時速幾公里
const NEUTRAL = { after: 1625, every: 20000, leg: 3200 };   // 中性區間的位置沒有公開資料，照變電所的間隔排
// 現場知道有的（路線熟悉者整理，2027-01-02）：線 → [站, 從那一站往南幾公尺]。只知道在站的哪一邊、隔一小段，公尺數是挑的，避開月台與平交道的鳴笛標
const KNOWN = {
  'tra-west-north': [['桃園', -1110], ['內壢', -1229], ['北新竹', -1200]],
  'tra-mountain': [['豐原', -750]],
  'tra-west-south': [['彰化', 900], ['鼓山', 1128]],
  'tra-pingtung': [['九曲堂', -800], ['竹田', 900]],
};

const pick = (table, id) => table.find(([re]) => re.test(id));

/** 把保安的介入併進操作，再交給物理：train.step(dt, override(input, snap.safety), env) */
export const override = (input, s) => (!s ? input : {
  ...input,
  power: s.penalty ? 0 : s.push || (s.cut ? 0 : input.power * (s.crawl ?? 1)),
  holdKmh: s.cut || s.penalty ? null : input.holdKmh,
  brake: s.penalty ? 1 : s.press ?? Math.max(input.brake || 0, s.brake),   // press：上手模式的煞車力道由這裡算，不是玩家給幾成就幾成
  emergency: !!input.emergency || s.penalty === 'emergency',
});

// 平交道鳴笛標與中性區間，依里程排好
function dutiesOf(track, whistle, wired) {
  const list = [];
  for (const { m, name } of whistle ? [...(track.crossings ?? [])].sort((a, b) => a.m - b.m) : []) {
    const near = list.at(-1);
    if (!near || m - whistle - near.from > whistle * 0.7) list.push({ kind: 'horn', from: m - whistle, to: m, name });
  }
  if (wired) {
    // 兩個方向是同一個地方，一律照 a 向的站序排
    const sign = /-b(-|$)/.test(track.id) ? -1 : 1, at = track.stations.map((s) => s.m * sign);
    if (sign < 0) at.reverse();
    const known = (KNOWN[track.id.match(/^(.+)-[ab](?=-|$)/)?.[1]] ?? []).map(([name, d]) => sign * track.stations.find((s) => s.name === name).m + d), mids = [...known];
    let next = -Infinity;
    at.forEach((m, i) => {
      if (m < next || !(at[i + 1] - m >= NEUTRAL.leg)) return;
      const mid = m + NEUTRAL.after;
      if (!known.some((k) => Math.abs(k - mid) < NEUTRAL.every / 2)) mids.push(mid);   // 知道的旁邊就不再排一個
      next = m + NEUTRAL.every;
    });
    const edge = DEAD.half + DEAD.board;
    for (const m of mids) list.push({ kind: 'neutral', from: sign * m - edge, to: sign * m + edge, mid: sign * m, name: null });
  }
  return list.sort((a, b) => a.from - b.from);
}

/** emit：bus.emit。mode：normal、restricted（限制／責任模式）、isolated（台鐵隔離） */
export function createSafety({ vehicle, track, assist = 'standard', emit = () => {}, mode = 'normal', vigilance }) {
  const line = lineSystem(track.id), B = vehicle.brake;
  const system = vehicle.safety === 'none' && /atp|sight/.test(line) ? 'none' : line;
  const easy = assist === 'easy', own = assist === 'own', real = assist === 'real';
  const strict = system === 'atp' && !easy && !own;         // 輕鬆、上手由車子幫忙守 60，不分規章與 ATP
  const watched = vigilance ?? (real && !!IDLE[system]), patience = IDLE[system] ?? IDLE.atp;
  const wired = line === 'atp' && /^(emu|loco-electric|pushpull)$/.test(vehicle.kind) && !/^tra-(neiwan|pingxi|shenao|jiji)-/.test(track.id);

  // ── 煞車能力：常用全煞的減速度與建立時間 ──────────────────
  // 沒有應荷重裝置的車，人坐滿會煞得比規格弱
  const sure = vehicle.loco || vehicle.kind === 'dmu' ? 0.85 : 1;
  // 高鐵煞車力隨速度變小，跟物理用同一條線
  const force = B.curve?.service ?? (vehicle.kind === 'hsr' ? [[70, B.serviceKmhs], [300, B.serviceKmhs * 0.452]] : [[0, B.serviceKmhs]]);
  const parts = force.length > 1 ? 20 : 1;                 // 減速度隨速度變的車分段算
  function rate(v) {
    const i = force.findIndex(([kmh]) => kmh > v * 3.6);
    if (i <= 0) return sure * force.at(i)[1] / 3.6;
    const [x0, y0] = force[i - 1], [x1, y1] = force[i];
    return sure * (y0 + (y1 - y0) * (v * 3.6 - x0) / (x1 - x0)) / 3.6;
  }
  const lag = B.buildS + (/auto|steam/.test(B.type) ? vehicle.lengthM / 250 : 0);
  const react = lag + 1;                                   // 允許曲線留給煞車建立與司機反應的秒數

  // 用 k 成常用煞車從 v 減到 to 要多遠
  function distance(v, to, k, slope) {
    let d = 0;
    for (let i = 0, dv = (v - to) / parts; i < parts; i++) {
      const u = to + (i + 0.5) * dv;
      d += u * dv / Math.max(0.05, k * rate(u) + slope);
    }
    return d;
  }
  // 反過來：離目標 d 公尺時最快能開多少，先扣掉 delay 秒的空走
  function fastest(to, d, k, delay, slope) {
    if (d <= 0) return to;
    let u = to * to;
    for (let i = 0; i < parts; i++) u += 2 * Math.max(0.05, k * rate(Math.sqrt(u)) + slope) * d / parts;
    const a = (u - to * to) / (2 * d) * delay;
    return Math.max(to, Math.sqrt(a * a + u) - a);
  }

  // ── 上手：按住煞車的減速度，以及一直按住會停在哪 ──────────
  // slope 是坡度與行車阻力本來就會讓它慢下來多少（下坡是負的）。車子補掉坡度，每次按都一樣；陡的上坡本來就慢得更快，就跟著它
  const most = (v, slope) => 0.95 * rate(v) + slope, soft = ([v0, a0], v, a) => (v < v0 ? Math.min(a, a0 + (a - a0) * v / v0) : a);
  const pull = (v, slope) => Math.max(slope + 0.1, Math.min(most(v, slope), soft(OWN.soft, v, cueK * rate(v))));
  const tilt = (m) => 0.93 * G * track.grade(m - vehicle.lengthM, m) / 1000, windy = (v) => 1 + (v / 12) ** 2;
  const rise = Math.max(0.1, B.buildS - 0.2), fill = 0.35 * rise, vent = 0.35 * B.releaseS, dead = B.dynamic !== 'regen' ? 0.2 : { hsr: 0.3, 'loco-electric': 0.5 }[vehicle.kind] ?? 0.38;   // dead：踩下去到開始有力，電軔要先接好電路
  // 煞車跟不跟得上腳：press 踩了幾成，order 命令、force 真的出來的力，都是「按到底」的幾成
  function follow(g, dt, press) {
    g.wait = press > 0 ? g.wait + dt : 0;
    const to = g.wait > dead ? press : 0;
    g.order = to > g.order ? Math.min(to, g.order + dt / (1.3 * cueK * rise)) : Math.max(to, g.order - dt / (1.3 * cueK * B.releaseS));
    g.force += (g.order - g.force) * Math.min(1, dt / (g.order < g.force ? vent : fill));
    return g;
  }
  // 從現在起按住不放，還要幾公尺才停。drag：現在的行車阻力（減速度）
  function reach(v, m, grip, press, drag) {
    const g = { ...grip };
    let x = 0;
    for (let i = 0; i < 400 && v > 0; i++) {
      const h = g.force < 0.98 ? 0.1 : Math.max(0.1, Math.min(1, v / 50));
      press = Math.min(1, press + h / HOLD_S);
      follow(g, h, press);
      const slope = tilt(m + x) + drag * windy(v), a = slope + (pull(v, slope) - slope) * g.force, u = v - a * h;
      if (u <= 0) return x + v * v / 2 / a;
      x += (v + u) / 2 * h;
      v = u;
    }
    return x;
  }

  // 以 k 成煞車減速的人要提早多少公尺到位，全程才不會高過允許曲線
  const cueK = PARK_CUE[vehicle.kind] ?? CUE;
  const early = (g, k) => (g.code ? g.v * 0.5 + 1 : Math.max(g.v * react, rate(0) * react * react / (2 / k - 2 / ALLOW)));

  // ── 速限分段：線路速限與這款車的極速取小 ────────────────
  const zones = [], posting = (m) => Math.min(track.limit(m), vehicle.vmaxKmh);
  for (let m = track.stations[0].m - 300, end = track.stations.at(-1).m + 3000, was; m <= end; m += 10) {
    const kmh = posting(m);
    if (kmh === was) continue;
    let a = m - 10, b = m;
    while (zones.length && b - a > 0.1) { const c = (a + b) / 2; if (posting(c) === was) a = c; else b = c; }
    zones.push({ m: b, kmh });
    was = kmh;
  }
  let z = 0;
  function seek(m) {
    while (z < zones.length - 1 && zones[z + 1].m <= m) z++;
    while (z > 0 && zones[z].m > m) z--;
  }
  /** 現在的速限（車尾離開才解除）與下一個變化 */
  function limit(m) {
    seek(m);
    let now = zones[z].kmh;
    for (let i = z; i > 0 && zones[i].m > m - vehicle.lengthM; i--) now = Math.min(now, zones[i - 1].kmh);
    const next = zones[z + 1];
    return { now, next: next ? { kmh: next.kmh, dist: next.m - m } : null };
  }

  const whistle = WHISTLE[line], free = !!vehicle.free, roam = !!vehicle.roam, duties = free ? [] : dutiesOf(track, whistle, wired);   // free：不受號誌管，沒拉韁繩就不停。roam：連最後一站、下坡超過極速也不幫忙煞，放開煞車就繼續跑
  const limited = pick(LIMITED, track.id), backing = pick(BACKING, track.id);

  // ── 狀態 ────────────────────────────────────────────────
  let penalty = null, reason = null, acked = false, still = 0, slow = 0, over2 = 0, helping = false;
  let route = null, told = null, lastM = null, seen = [], lastLimit = null, back = 0, roll = 0, idle = 0, hand = 0, asleep = false, high = false, squeeze = 0, docking = false, played = false, aimed = 0;   // played、aimed：這一站玩家按過煞車了、停車點要挪幾公尺
  let grip = { wait: 0, order: 0, force: 0 }, trim = 0, lead = 0, stopping = false, taming = false, keep = 0;   // 上手：煞車跟到哪、力道的修正、會提早停多少、正在停這一站、正在壓速度、下坡守住速度用幾成
  let turn = 0, trip = 0, drawn = null, drawnAt = -1, built = 0, loose = false, quick = false;   // loose：玩家把速限關掉了，超速只提醒、不出手；紅燈、前車、路線盡頭照樣擋

  function apply(level, why) {
    if (penalty === level || penalty === 'emergency') return;
    penalty = level; reason = why; acked = false; still = 0;
    emit('penalty', { level, reason: why });
  }
  const violate = (kind) => emit('violation', { kind });

  // 車頭通過號誌機；紅燈就是冒進
  function pass(m, kmh) {
    for (const p of seen) {
      if (!(p.m > lastM && p.m <= m)) continue;
      if (p.wayside !== false) emit('signal', { aspect: p.aspect, kmh: p.kmh, name: p.name, kind: p.kind });
      if (free) continue;
      const caution = strict && p.aspect === 'yellow';
      route = caution ? CAUTION : p.kmh || null;            // 中速的 60 管到下一架號誌機
      if (caution && kmh > p.kmh + 3) emit('overspeed', { kmh, limit: p.kmh, loose });
      if (p.kmh === 0) {
        violate('spad');
        if (system !== 'sight' && system !== 'none') apply('emergency', 'spad');
        if (system === 'atp') mode = 'restricted';
      } else if (mode === 'restricted') mode = 'normal';
    }
  }

  // 前方要減速的地方。slope 是坡度幫忙（上坡）或扯後腿（下坡）的加速度
  function targetsAt(posts, m, cap) {
    const list = [], far = (cap / 3.6) ** 2 / 0.4 + 500;
    if (roam) return list;
    const add = (d, kmh, kind, rule) => {
      if (d < far && kmh < cap) list.push({ d, kmh, v: kmh / 3.6, kind, rule, slope: G * track.grade(m, m + Math.max(d, 10)) / 1000 });
    };
    for (let i = z + 1; i < zones.length && zones[i].m - m < far; i++) add(zones[i].m - m, zones[i].kmh, 'curve');
    for (const p of posts) {
      if (free && p.kind !== 'end') continue;
      if ((p.m > m || p.wayside === false) && p.kmh !== null && p.kmh !== undefined) add(p.m - m - (BEFORE[p.kind] ?? 50), p.kmh, p.kind === 'end' ? 'end' : p.kind === 'authority' ? 'train' : 'signal', strict && p.aspect === 'yellow');
    }
    return list;
  }

  // 實車的 ATP：下一架剛才是紅燈，開通了也要過了感應子才放開。回傳車上以為的號誌
  function onboard(m, stopped) {
    const next = seen.find((p) => p.wayside && p.m > m), over = (d) => lastM < told.m - d && told.m - d <= m;
    if (route === CAUTION && next && (BALISE[next.kind] ?? []).some((d) => lastM < next.m - d && next.m - d <= m)) route = null;
    if (!real || !strict) return seen;
    if (next?.kmh === 0 && BALISE[next.kind]) told = { m: next.m, kind: next.kind, halted: (told?.m === next.m && told.halted) || (stopped && next.m - m < DOORSTEP) };
    else if (told && (told.m !== next?.m || BALISE[told.kind].some(over))) told = null;
    return told && next.kmh !== 0 ? seen.map((p) => (p === next ? { ...p, kmh: 0, aspect: 'red' } : p)) : seen;
  }

  // 速度碼一階一階降：把每個目標換成「到哪裡之前要降到哪一碼」
  const stairs = (g) => CODES.slice(0, -1).flatMap((c, i) => {
    const up = CODES[i + 1];
    return up <= g.kmh ? [] : [{ ...g, kmh: c, v: c / 3.6, d: g.d - distance(up / 3.6, g.v, ALLOW, g.slope) - up / 3.6 * react, code: true }];
  });

  /** 每格呼叫一次。snap.signals 是 createBlocks().update() 的完整清單；沒有就只看 snap.signal */
  function update(dt, snap) {
    const m = snap.m, v = Math.abs(snap.v || 0), kmh = v * 3.6, input = snap.input ?? {}, stopped = v < 0.05;
    const moving = snap.leg?.stops !== false, shut = !snap.doors || snap.doors === 'closed';
    if (lastM !== null) pass(m, kmh);
    seen = snap.signals ?? (snap.signal ? [{ ...snap.signal, m: m + snap.signal.dist }] : []);

    // ── 允許速度 ──────────────────────────────────────────
    const posts = onboard(m, stopped), stale = posts !== seen;   // stale：燈已經開通，車上還不知道
    const posted = limit(m).now, manual = mode === 'restricted', off = mode === 'isolated', lax = loose && !manual && !off && !free;
    let cap = Math.min(posted, route ?? Infinity, manual ? limited[1] : off ? ISOLATED : Infinity);
    let goals = targetsAt(posts, m, cap);
    // cap、goals 拿來提醒；lid、bound 是車子真的會出手的
    let lid, bound;
    if (lax) { lid = vehicle.vmaxKmh; bound = targetsAt(posts, m, lid).filter((g) => g.kmh === 0 && g.kind !== 'curve'); }
    else if (system === 'code' && !manual) {
      if (!own) cap = CODES.findLast((c) => c <= cap);
      goals = goals.flatMap((g) => (own && g.kind === 'curve' ? [g] : stairs(g))).filter((g) => g.kmh < cap);
    }
    lid ??= cap; bound ??= goals;
    const rules = roam ? {} : manual ? limited[2] : off ? {} : TRIP[lax && system === 'code' ? 'cbtc' : system];
    let allow = lid, by = null, creep = null;
    if (!manual && !off && system !== 'none') {
      for (const g of bound) {
        if (system === 'sight' && g.kind === 'signal' || own && g.kind === 'curve') continue;   // 路口號誌靠司機看，車上只管速限；上手的速限也自己顧
        const x = g.rule ? { ...g, kmh: CAUTION, v: CAUTION / 3.6 } : g;
        const a = x.code ? (x.d <= 0 ? x.kmh : lid) : 3.6 * fastest(x.v, x.d, ALLOW, react, x.slope);
        if (a < allow) { allow = a; by = x; }
      }
      if (system === 'atp' && by?.kmh === 0 && by.kind === 'signal' && allow < RELEASE) { creep = allow; allow = RELEASE; }
      if (stale && told.halted && allow > RELEASE) { allow = RELEASE; by = bound.find((g) => g.kmh === 0 && g.kind === 'signal') ?? by; }
    }
    const over = kmh - allow, why = by ? (by.code && by.kind === 'curve' ? 'code' : by.kind) : manual || off ? 'mode' : system === 'code' ? 'code' : 'overspeed';

    // ── 建議速度與倒數 ────────────────────────────────────
    const slip = (g) => (stale && g?.kmh === 0 && g.kind === 'signal' ? { ...g, kmh: RELEASE, v: (RELEASE - 3) / 3.6 } : g);   // 燈已經開了，不用停，慢慢過去就好
    const aims = goals.map(slip);
    if (moving && snap.toStop > -100) {                        // 停過頭一點，建議速度還是 0
      const d = Math.max(0, snap.toStop);
      aims.push({ d, kmh: 0, v: 0, kind: 'stop', slope: G * track.grade(m, m + Math.max(d, 10)) / 1000 });
    }
    let guide = stale && told.halted ? Math.min(cap, RELEASE - 3) : cap, aim = null, brakeIn = Infinity, stopIn = null;
    built = Math.min(lag, Math.max(0, built + (input.brake > 0.1 || penalty ? dt : -dt)));   // 煞車建立了幾秒，還沒建立的要先留
    for (const g of aims) {
      const [d, spare] = g.kind === 'stop' ? [g.d, lag - built] : [g.d - early(g, GUIDE), lag - built + SPARE];
      guide = Math.min(guide, 3.6 * fastest(g.v, d, GUIDE, spare, g.slope));
      if (v <= g.v) continue;
      const left = (d - distance(v, g.v, GUIDE, g.slope)) / v - spare;
      if (g.kind === 'stop') stopIn = left;
      if (left < brakeIn) { brakeIn = left; aim = g; }
    }
    const target = by?.rule ? aim ?? by : slip(by) ?? aim;

    // ── 介入 ──────────────────────────────────────────────
    // 各級動作的車速；接近紅燈時由煞車曲線順接到釋放速度
    const at = (k) => (creep === null ? allow + rules[k] : Math.max(creep + rules[k], RELEASE + CREEP[k]));
    const beyond = (k) => kmh > (high && over > 0 ? allow : at(k));
    let warn = !(lax && !by) && (beyond('warn') || own && over > 1) ? why : null, cut = rules.cut !== undefined && beyond('cut') && !(own && !by) || lax && system !== 'none' && kmh > lid;
    high = !!warn || cut;
    if ((own || lax) && brakeIn <= 0 && aim.kind === 'curve' && !(input.brake > 0)) warn ??= 'curve';
    // 沿煞車曲線超過時，全力常用還來得及就先不下緊急
    if ((own || lax) && !by) { /* 只是開太快：上手下面壓回來就好，速限關掉的只提醒 */ }
    else if (kmh > at('emergency') && !(by && !by.code && v < fastest(by.v, by.d, 1, 0, by.slope))) apply('emergency', why);
    else if (kmh > at('service')) apply('service', why);
    slow = rules.grace && !easy && !own && cut && !(input.brake >= 0.5 || snap.a < -0.5 * rate(v)) ? slow + dt : 0;
    if (slow > rules.grace) apply('service', why);

    // 真的超過速限才算違規；接近目標時太快只警告
    const legal = off ? cap : Math.min(posted, route ?? Infinity);
    quick = lax && kmh > legal + (quick ? 1 : 3);              // 收得比跳出來晚，才不會一直閃
    if (quick) warn ??= 'overspeed';
    over2 = kmh > legal + 3 && (!own || lax) && !roam ? over2 + dt : 0;
    if (over2 >= 2) { emit('overspeed', { kmh, limit: legal, loose: lax }); over2 = -Infinity; }
    if (posted !== lastLimit) { if (lastLimit !== null) emit('limit', { kmh: posted }); lastLimit = posted; }

    // 倒退：逆轉機在前進位卻往後走，或倒太快、太遠。停過頭倒回停車點的那一段不算太遠；剛倒完切回前進，之前倒的也不算後溜
    const wrong = (snap.v || 0) < -0.05 && system !== 'none', meant = (input.reverser ?? 1) < 0;
    back = wrong && !(meant && moving && snap.toStop < 0) ? back + v * dt : (snap.v || 0) > 0.05 ? 0 : back;
    roll = wrong && !meant ? roll + v * dt : 0;
    if (wrong && !own && !roam && (meant ? kmh > backing[1] || back > (backing[2] ?? Infinity) : roll > ROLL)) {
      warn = 'rollback';
      if (!penalty) violate('rollback');
      apply('emergency', 'rollback');
      back = 0;                                            // 倒太遠：擋下來一次，停住之後可以再倒一段
    }

    if (!shut) { cut = true; if (input.power > 0) warn ??= 'doors'; }

    // 警醒：太久沒有任何操作
    const now = (input.power || 0) + 3 * (input.brake || 0) + 7 * (input.independent || 0) + (input.horn ? 11 : 0) + (input.sand ? 13 : 0) + 17 * (input.holdKmh || 0);
    if (!watched || Math.abs(now - hand) > 0.02 || (stopped && idle < patience)) awake();
    hand = now;
    idle += dt;
    if (idle > patience) {
      warn ??= 'vigilance';
      if (idle > patience + ANSWER && !asleep) {
        asleep = true;
        violate('vigilance'); emit('duty', { kind: 'vigilance', ok: false });
        apply('service', 'vigilance');
      }
    }

    // ── 鳴笛標與中性區間 ──────────────────────────────────
    while (duties[turn] && duties[turn].to < m && !duties[turn].on) turn++;
    const q = duties[turn];
    let duty = null, powered = true, crawl = null;         // crawl：停在無電區裡，救援正在推；推力還能給幾成，到 CRAWL 就是 0
    trip = Math.max(0, trip - dt);
    if (q?.kind === 'horn' && m > q.from - whistle / 2) {
      q.on = true;
      duty = { kind: 'horn', dist: q.from - m, state: m > q.from - whistle / 6 ? 'now' : 'ahead', name: q.name };
      const done = duty.state === 'now' && input.horn;
      if (done || m > q.to) settle(q, done);
    } else if (q?.kind === 'neutral' && m > q.from - DEAD.ready) {
      q.on = true;
      const within = m >= q.from && m <= q.to, pulling = input.power > 0 || input.holdKmh > 0;
      // 在裡面完全停住過才推，一路推到出去為止；滑行或帶電通過的照原本的規則
      q.aid = within && (q.aid || stopped);
      if (q.aid) { trip = 0; crawl = Math.max(0, Math.min(1, (CRAWL / 3.6 - v) / 0.8)); }
      powered = q.aid || Math.abs(m - DEAD.bow - q.mid) > DEAD.half + DEAD.bow;
      duty = { kind: 'neutral', dist: q.from - m, state: within ? 'now' : 'ahead', name: null };
      if (q.aid) { /* 救援在推，不跳電也不算違規 */ }
      else if (within && (easy || own)) cut = true;
      else if (within && pulling) { q.bad = true; trip = 8; }
      else if (pulling && !real && m > q.from - DEAD.ready / 2) warn ??= 'neutral';   // 快到了還在給電，先提醒
      if (m > q.to) { duty = null; settle(q, !q.bad); }
    }
    if (trip > 0) { cut = true; warn ??= 'neutral'; }

    // ── 輕鬆：替玩家收電門、煞車，不讓保安真的介入 ──────────
    let brake = 0, helper = null, parking = null, push = 0, press, landing = null;
    const settled = helping || input.brake > 0.3;
    const watch = (list, need) => {
      for (const g of list) {
        const room = g.d - early(g, HELP_ON), hold = g.kmh === 0 && room < 1, d = Math.max(0.5, room - (settled ? 0 : v * lag));
        const n = hold ? 1 : v > g.v ? distance(v, g.v, 1, 0) / d - g.slope / rate(v) : 0;
        if (n > (helping || hold ? HELP_OFF : HELP_ON) && n > need) { need = n; helper = g.kind; }
      }
      return need;
    };
    if (own) {
      const legs = snap.phase === undefined || /running|stopped/.test(snap.phase), park = moving && legs && snap.toStop > -100 && !(input.reverser < 0) && !snap.creeping, foot = Math.min(1, (input.brake || 0) / FIRM);
      const drag = Math.abs(snap.forces?.resist ?? 0) / vehicle.massT / windy(v), bar = lax ? lid : legal, air = drag * windy(v), slope = tilt(m) + air, top = most(v, slope - air), d = snap.toStop + OWN.edge * (snap.tolerance ?? 2);
      // 真的超過速限才壓回來
      if (taming ? kmh < bar - OWN.back : kmh > bar + OWN.over) { taming = !taming; if (taming && !lax) emit('overspeed', { kmh, limit: legal }); }
      if (stopped) stopping = docking = false;
      let want = pull(v, slope), on = foot;
      if (park && !stopped && snap.toStop < v * v / 0.4 + 300) {
        // idle：煞車還沒跟上的這段路。gain：改用最後手段的力道，可以少滑幾公尺
        const half = vehicle.lengthM / 2, road = 0.93 * G * track.grade(m - half, m - half + Math.max(10, snap.toStop)) / 1000;   // 到停車點這一路平均的坡度
        const stop = reach(v, m, grip, foot, drag), run = Math.max(distance(v, 0, cueK, 0), distance(v, 0, 0.95, road)), gain = Math.max(0, run - distance(v, 0, OWN.last, road));
        const idle = Math.max(0, stop - run), need = rate(v) * distance(v, 0, 1, 0) / Math.max(0.2, d - idle);
        if (foot && !stopping && snap.toStop - stop < OWN.show[0] * v + OWN.show[1]) stopping = true;
        else if (input.power > 0 && !foot) stopping = false;
        if (!stopping) lead = OWN.early * v + OWN.least;
        parking = { dist: Math.max(0, snap.toStop), need: need / rate(v), brakeIn: (snap.toStop - lead - stop) / Math.max(0.3, v) };
        docking = docking ? !foot || need > OWN.give * rate(v) + road : !foot && stop - gain + (input.power > 0 ? v / 2 : 0) > d;   // 還按著前進，收電門也要一點時間
        const past = stop - snap.toStop, edge = OWN.edge * (snap.tolerance ?? 2);
        if (docking || (foot && past > edge)) { want = Math.max(want, Math.min(top, need)); if (docking) { on = 1; helper = 'stop'; } }
        if (stopping) landing = Math.min(past, Math.max(edge, distance(v, 0, 0.95, road) + idle - snap.toStop));
      } else stopping = docking = false;
      if (taming) { want = Math.max(want * on, Math.min(top, slope + 0.1 + OWN.pull * rate(v))); on = 1; helper ??= 'overspeed'; }
      follow(grip, dt, on);
      // 載客多少、閘瓦緊不緊都不一樣，按住的時候慢慢修到剛好
      if (on === 1 && grip.force > 0.97 && v > 1.5) trim = Math.max(-0.35, Math.min(0.35, trim + (want + (snap.a || 0)) / rate(v) * dt * (vehicle.loco ? 0.6 : 1.5)));
      press = on * Math.min(1, Math.max(0, (want - slope) / Math.max(0.3 * rate(v), rate(v) - air) * (1 + trim)));   // 規格的減速度已經含行車阻力
      const fast = (kmh - bar + OWN.keep) / 3.6, hold = !foot && !stopped && slope < -0.02 && fast > 0 ? Math.max(0, Math.min(0.3, 0.6 * fast) - slope * Math.min(1, fast * 3)) / rate(v) : 0;
      keep = hold > keep ? Math.min(hold, keep + dt / 2) : Math.max(hold, keep - dt);
      press = Math.max(press, Math.min(1, keep));
      // 紅燈與前車照樣幫忙
      const need = watch(bound.filter((g) => g.kind !== 'curve'), 0);
      helping = need > 0;
      press = Math.max(press, Math.min(1, need));
      if (docking || taming || helping || slope > 0.08 && kmh > bar - 0.3) cut = true;   // 上坡一直按著前進，開到速限就停在那個速度
    }
    if (easy) {
      // 下坡先把坡度抵掉，不然會一直停在比速限快一點的地方
      const fall = -tilt(m) - Math.abs(snap.forces?.resist ?? 0) / vehicle.massT, lean = fall > DOWNHILL ? Math.max(0, Math.min(1, kmh - lid + 1)) * fall / rate(v) : 0;
      let need = roam ? 0 : Math.max(0, kmh - lid) / 3 + lean;
      if (roam && kmh > cap) cut = true;                    // 極速到了就不再出力，下坡照樣越跑越快
      const pressed = !!input.park;
      if (!docking || !played || roam) { played = pressed || !!input.braked && !roam; aimed = played ? input.aim || 0 : 0; }   // 開始停了就照第一下算
      if (roam && !pressed && !snap.leg?.turn) docking = false;
      const near = snap.toStop + (played ? aimed : -PARK_AT), park = moving && near > -5 && (snap.phase === undefined || /running|stopped/.test(snap.phase)) && !(input.reverser < 0);
      if (need > 0) helper = 'overspeed';
      need = watch(bound, need);
      if (park) {
        // 停進車站：最後一公尺放軟，停下來才不會頓。坡度從車頭到車尾取五點，各算開到停妥那一路的平均；hang：下坡光是不加速就要用掉幾成煞車，上坡是負的
        // 風阻慢下來就沒了，車速快的時候不能算進去
        const left = Math.max(0, near), rest = Math.max(0, near - (played ? 0 : SELF)), ahead = Math.max(left, 10), drag = Math.abs(snap.forces?.resist ?? 0) / vehicle.massT / (1 + (v / 12) ** 2);
        const slope = G * SPOTS.reduce((sum, k) => sum + track.grade(m - k * vehicle.lengthM, m - k * vehicle.lengthM + ahead), 0) / SPOTS.length / 1000 + drag, hang = -slope / rate(v);
        const on = Math.min(0.95, Math.max((sure < 1 ? 0.75 : 0.85) + Math.min(0, hang), 0.2 + hang)), k = Math.max(0.1, Math.min(on - 0.07, cueK + hang)), hold = k * rate(v);
        const use = (d) => {
          if (d > LAND.d && v > LAND.v) return distance(v, LAND.v, 1, 0) / Math.max(0.3, d - LAND.d) + hang;
          const a = v * v / 2 / Math.max(0.1, d), w = Math.min(1, Math.max(0, a / 0.15 - 0.9));   // 還遠就已經慢下來：先維持走路的速度靠過去，不然會停在半路
          return (w * a + (1 - w) * (v - 0.8 * LAND.v) / 2) / rate(v) + hang;
        };
        const wait = lag * Math.min(1, hold / Math.max(0.05, hold + slope));   // 上坡主要靠坡度慢下來，不必等煞車建立
        if (v) parking = { dist: left, need: use(left), brakeIn: (left - LAND.d - distance(Math.max(v, LAND.v), LAND.v, k, slope)) / Math.max(0.3, v) - wait };
        const n = !v ? 1 : rest < 0.1 || (v < 0.3 && rest < 1.5) ? Math.max(0.1, (0.3 - slope) / rate(v)) : use(rest - (settled || docking ? 0 : v * wait));
        // 開始幫忙就一路扶到停妥，中途不放手。上坡會停不到位就補一點力
        docking = v > 0 && (docking || n > (played ? k : on) && (played || !free || !!snap.leg?.last && !roam || !!snap.leg?.turn));
        if (pressed || docking || (!v && left < 1)) {
          if (n >= need || need <= 0) { need = Math.max(0, n); helper = 'stop'; }
          cut = true;
          push = v > 0 && n < 0 && need <= 0 ? Math.min(0.8, -n * rate(v) * 3.6 / vehicle.accelKmhs) : 0;
        }
      } else docking = false;
      helping = helper !== null && helper !== 'overspeed';
      squeeze = helper === 'stop' && v ? Math.min(need, squeeze + dt / SQUEEZE) : need;
      brake = Math.max(docking && push < 0.1 ? 0.05 : 0, Math.min(1, squeeze));   // 正在停的時候不全放開，再煞才不用等軔重新建立
      if (need > 0) cut = true;
    }

    // ── 解除 ──────────────────────────────────────────────
    still = stopped ? still + dt : 0;
    const agreed = !real || system !== 'atp' || acked;      // 出處：台鐵介入後要按確認
    if (penalty === 'emergency') {
      if (still > 2 && !(input.power > 0) && !input.emergency && (!real || acked)) penalty = null;
    } else if (penalty === 'service' && agreed && !asleep && (stopped || over < -1)) penalty = null;
    if (!penalty) reason = warn;
    else warn ??= reason;
    lastM = m;

    if (!by) drawn = null;
    else if (!drawn || snap.t - drawnAt > 0.25 || snap.t < drawnAt) {
      drawnAt = snap.t;
      drawn = [0, 0.2, 0.4, 0.6, 0.8, 1].map((k) => [Math.max(0, by.d) * k, Math.min(lid, 3.6 * fastest(by.v, by.d * (1 - k), ALLOW, react, by.slope))]);
    }
    return {
      system, mode: roam ? 'isolated' : mode,              // 一直開：駕駛台寫保安隔離
      allowKmh: system === 'none' ? null : roam ? vehicle.vmaxKmh : allow, guideKmh: guide, legalKmh: legal,   // legal：現在的速限，含黃燈
      heldKmh: /signal|train/.test(by?.kind) ? allow : route < posted ? route : null,   // 被號誌或前車壓低到多少
      targetKmh: roam ? null : target?.kmh ?? null, targetDist: target && !roam ? Math.max(0, target.d) : null, targetKind: target?.kind ?? null, heldBy: by?.kind ?? null,   // heldBy：現在是為了什麼壓低
      brakeIn: brakeIn < 30 ? Math.max(0, brakeIn) : null, stopIn, curve: drawn,   // stopIn：為了停這一站，幾秒後該煞車
      backKmh: own || roam || system === 'none' ? null : backing[1],   // 倒車最快幾公里，再快就緊急煞車
      stale, loose: lax, hush: lax && /^(overspeed|curve)$/.test(warn),   // hush：自己關掉速限的，警示音不一直響
      warn, penalty, reason, cut, brake, press, push, helper, powered, crawl, duty, park: parking, landing,
      lamps: { overspeed: (over > 0 || lax && kmh > legal + 1) && system !== 'none', service: penalty === 'service', emergency: penalty === 'emergency', cut, ack: !!penalty && real && !acked && (penalty === 'emergency' || system === 'atp' || asleep),   // 其他系統的常用煞車會自己放，不用按
        release: creep !== null, vigilance: idle > patience, neutral: duty?.kind === 'neutral', restricted: manual || off },
    };
  }

  function awake() {
    if (idle > patience && !asleep) emit('duty', { kind: 'vigilance', ok: true });
    idle = 0; asleep = false;
  }
  function settle(q, ok) {
    turn++;
    if (!ok && (easy || own)) return;
    emit('duty', { kind: q.kind, ok, name: q.name });
    if (!ok) violate(q.kind);
  }

  return {
    system, update, limit,
    /** 確認鍵 */
    ack() { acked = true; awake(); },
    mode(name) { mode = name; },
    /** 速限關掉（true）或照常 */
    loose(on) { loose = !!on; },
    /** 軌旁標誌：鳴笛標、預、切、復 */
    boards: duties.flatMap((q) => (q.kind === 'horn' ? [{ m: q.from, kind: 'whistle', name: q.name }]
      : [{ m: q.from - DEAD.ready, kind: 'neutral-ready' }, { m: q.from, kind: 'neutral-off' }, { m: q.to, kind: 'neutral-on' }])),
  };
}
