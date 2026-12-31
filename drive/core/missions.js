// 任務＝路線＋車種＋天氣＋時刻＋目標。劇本、門檻、區段位置除另行註明外都是遊戲設定。
// 新增任務：在 MISSIONS 加一筆，並在 i18n/lessons.js 加 'mission.<id>.t' 與 '.d'。
// 停站照車種平常的停法（halts.js），起訖站要挑這款車真的會停的（scripts/check_drive_halts.mjs 會對）；拉貨車的中途不停。
//
// 區段 zone：{from:'站', s:[起,迄]} 自該站出發後的公尺；{to:'站', left:n} 進該站前 n 公尺。
// 目標 k：stop{m} onTime{sec} max{kmh} limit reach{kmh} smooth{n} slips{n} noEmergency noPenalty
//        hold{sec} reversals{n} tunnelHorn zone{zone, kmh?, power0?, horn?}
//        greet{n} slow{spot, kmh} cup{left 成}
// fun：好玩的任務，輕鬆模式。slow 的 spot 是線路資料 spots 裡的 id。
import { createCup } from './cup.js';

const H = (h, m = 0) => h * 3600 + m * 60;
const FINE = { cloud: 0, rain: 0, fog: 0 };
const CLOUD = { cloud: 1, rain: 0, fog: 0 };
const RAIN = { cloud: 1, rain: 0.6, fog: 0 };
const HEAVY = { cloud: 1, rain: 1, fog: 0.2 };
const FOG = { cloud: 0.7, rain: 0, fog: 0.9 };

const stop = (m) => ({ k: 'stop', m });
const onTime = (sec) => ({ k: 'onTime', sec });
const max = (kmh) => ({ k: 'max', kmh });
const reach = (kmh) => ({ k: 'reach', kmh });
const smooth = (n, jerk) => ({ k: 'smooth', n, jerk });   // jerk：頓一下的門檻；機車牽引的車鉤有間隙，給寬一點
const slips = (n) => ({ k: 'slips', n });
const noEB = { k: 'noEmergency' };
const noPen = { k: 'noPenalty' };
const limit = { k: 'limit' };
const greet = (n) => ({ k: 'greet', n });
const slow = (spot, kmh) => ({ k: 'slow', spot, kmh });
const cup = (left) => ({ k: 'cup', left, n: left });
const zone = (z, rule) => ({ k: 'zone', zone: z, ...rule });
const leaving = (from, a, b) => ({ from, s: [a, b] });
const nearing = (to, left) => ({ to, left });

function M(id, system, dirId, fromStop, toStop, vehicleId, goals, opt = {}) {
  const { weather = FINE, startSec = H(10), mode = 'mission', fun = false, assist = fun ? 'easy' : 'standard', consistId } = opt;
  return {
    id, system, goals, ...(fun && { fun }),
    config: { mode: 'mission', dirId, fromStop, toStop, vehicleId, service: null, date: opt.date ?? null,
      startSec, weather, assist, simple: fun, timed: mode === 'service', ...(consistId && { consistId }) },
  };
}
const timed = { mode: 'service' };
const fun = (opt = {}) => ({ fun: true, ...opt });

export const MISSIONS = [
  // 台鐵
  M('pingxi-meet', 'tra', 'tra-pingxi-a', '十分', '嶺腳', 'dr1000',
    [{ k: 'hold', sec: 45 }, zone(leaving('十分', 0, 200), { kmh: 20, horn: true }), stop(2), noEB]),
  M('jiji-meet', 'tra', 'tra-jiji-a', '濁水', '集集', 'dr1000',
    [{ k: 'hold', sec: 60 }, stop(2), smooth(3), noPen], { weather: FOG, startSec: H(7, 32) }),
  M('taitung-dawn', 'tra', 'tra-taitung-a', '臺東', '鹿野', 'emu3000',
    [onTime(30), stop(2), smooth(3)], { startSec: H(6, 10), ...timed }),
  M('beihui-rain', 'tra', 'tra-north-link-b', '蘇澳新', '南澳', 'temu2000',
    [max(90), stop(3), slips(2), noEB], { weather: HEAVY, startSec: H(15) }),
  M('mountain-climb', 'tra', 'tra-mountain-a', '銅鑼', '泰安', 'e500',
    [reach(70), slips(2), stop(3), noEB], { weather: CLOUD, consistId: 'bh35-14' }),
  // 新馬彎道普悠瑪 75 km/h 有官方出處；區段前後範圍是遊戲設定
  M('xinma-curve', 'tra', 'tra-yilan-a', '蘇澳新', '羅東', 'temu2000',
    [zone(nearing('新馬', 500), { kmh: 75 }), zone(leaving('新馬', 0, 400), { kmh: 75 }), stop(2), noPen]),
  M('southlink-tunnel', 'tra', 'tra-south-link-a', '大武', '金崙', 'emu3000',
    [{ k: 'tunnelHorn' }, max(110), stop(2), smooth(3)], { startSec: H(16, 30) }),
  M('neutral-section', 'tra', 'tra-coast-a', '竹南', '大山', 'emu900',
    [zone(leaving('竹南', 1500, 1750), { power0: true }), stop(2), noEB]),
  M('quake-slow', 'tra', 'tra-taitung-a', '東里', '玉里', 'emu800',
    [max(60), smooth(2), stop(2), noEB], { weather: CLOUD, startSec: H(11, 40) }),
  M('steam-start', 'tra', 'tra-taitung-b', '花蓮', '志學', 'ct273',
    [slips(3), reach(45), stop(5), noEB], { weather: RAIN }),
  M('night-local', 'tra', 'tra-west-south-b', '高雄', '新左營', 'emu900',
    [onTime(30), stop(2), limit, smooth(3)], { startSec: H(23, 5), ...timed }),
  // 高鐵
  M('thsr-300', 'thsr', 'thsr-main-a', '台中', '嘉義', '700t',
    [reach(295), max(300), stop(2), noPen]),
  M('thsr-on-time', 'thsr', 'thsr-main-b', '左營', '台南', '700t',
    [onTime(20), stop(2), smooth(2), noPen], { startSec: H(8), ...timed }),
  // 北捷
  M('wenhu-manual', 'trtc', 'mrt-BR-a', '動物園', '萬芳社區', 'wenhu',
    [max(50), stop(0.5), noEB]),
  M('tamsui-rush', 'trtc', 'mrt-R-a', '台北車站', '民權西路', 'c381',
    [onTime(20), stop(0.5), smooth(2)], { startSec: H(8), ...timed }),
  M('xinbeitou-slow', 'trtc', 'mrt-R_XBT-a', '北投', '新北投', 'c371',
    [max(25), stop(0.5), smooth(1)], { weather: RAIN }),
  M('songshan-smooth', 'trtc', 'mrt-G-a', '中正紀念堂', '北門', 'c381',
    [stop(0.5), smooth(1), noEB], { startSec: H(19) }),
  M('zhonghe-commute', 'trtc', 'mrt-O_XINZHUANG-a', '南勢角', '頂溪', 'c371',
    [stop(0.5), smooth(2), limit], { startSec: H(7, 40) }),
  M('bannan-last', 'trtc', 'mrt-BL-a', '市政府', '昆陽', 'c321',
    [onTime(20), stop(0.5), noPen], { startSec: H(23, 45), ...timed }),
  // 新北捷運
  M('circular-manual', 'ntmetro', 'mrt-Y-a', '大坪林', '景平', 'y100',
    [stop(0.5), max(60), noEB]),
  M('sanying-first', 'ntmetro', 'sanying-LB-a', '頂埔', '長壽山', 'sanying',
    [stop(0.5), limit, smooth(2)], { startSec: H(6) }),
  // 機捷
  M('airport-express', 'tymc', 'tymc-A-a', '台北車站', '新北產業園區站', 'airportexpress',
    [reach(80), onTime(30), stop(0.5), noPen], { startSec: H(5, 50), ...timed }),
  // 中捷：停車 ±0.25 公尺有公開出處
  M('taichung-manual', 'tmrt', 'tmrt-TG-a', '北屯總站', '松竹', 'taichung',
    [stop(0.25), smooth(2), noEB]),
  // 高捷
  M('kaohsiung-red', 'krtc', 'krtc-KR-a', '中央公園', '高雄車站', 'kaohsiung',
    [onTime(20), stop(0.5), smooth(2)], { startSec: H(17, 45), ...timed }),
  M('kaohsiung-orange', 'krtc', 'krtc-KO-a', '哈瑪星', '美麗島', 'kaohsiung',
    [stop(0.5), limit, noEB]),
  // 輕軌
  M('kaohsiung-lrt', 'lrt', 'krtc-C-a', '夢時代', '高雄展覽館', 'caf',
    [zone(leaving('夢時代', 60, 180), { kmh: 15, horn: true }),
      zone(leaving('經貿園區', 60, 180), { kmh: 15, horn: true }), stop(3), noEB]),
  M('danhai-crossing', 'lrt', 'ntdlrt-V-a', '新市一路', '濱海義山', 'danhai',
    [zone(leaving('新市一路', 60, 200), { kmh: 20, horn: true }),
      zone(leaving('淡水行政中心', 60, 200), { kmh: 20, horn: true }), stop(3), noEB], { weather: RAIN, startSec: H(18) }),
  M('ankeng-hill', 'lrt', 'ntalrt-K-a', '雙城', '台北小城', 'ankeng',
    [max(40), stop(3), smooth(2), noEB], { weather: FOG }),
  // 阿里山林鐵：下坡直線 25 km/h 有公開出處
  M('alishan-descent', 'afr', 'afr-main-1-b', '奮起湖', '交力坪', 'dl39',
    [max(25), stop(3), smooth(3, 3), noEB], { weather: FOG, startSec: H(13) }),
  M('alishan-zigzag', 'afr', 'afr-main-2-a', '第一分道', '第二分道', 'dl39',
    [{ k: 'reversals', n: 1 }, max(20), stop(3), noEB]),

  // 好玩的任務：區段與次數是遊戲設定
  M('fun-jiji-morning', 'tra', 'tra-jiji-a', '龍泉', '集集', 'dr1000',
    [greet(3), stop(3)], fun({ weather: CLOUD, startSec: H(7) })),
  M('fun-shifen', 'tra', 'tra-pingxi-a', '十分', '望古', 'dr1000',
    [zone(leaving('十分', 0, 250), { kmh: 20, horn: true }), stop(3)], fun({ startSec: H(11) })),
  M('fun-duoliang', 'tra', 'tra-south-link-a', '瀧溪', '金崙', 'emu900',
    [zone(leaving('瀧溪', 4200, 4700), { kmh: 60 }), cup(7), stop(3)], fun({ startSec: H(9, 30) })),
  M('fun-neiwan', 'tra', 'tra-neiwan-a', '竹東', '九讚頭', 'dr1000',
    [greet(2), stop(3)], fun({ startSec: H(15) })),
  M('fun-alishan', 'afr', 'afr-main-1-a', '鹿麻產', '竹崎', 'dl39',
    [greet(2), slow('x2029-26008', 15), stop(4)], fun({ weather: CLOUD })),
  M('fun-tram', 'lrt', 'krtc-C-a', '凱旋中華', '高雄展覽館', 'caf',
    [greet(2), stop(4)], fun({ startSec: H(17, 30) })),
  M('fun-sleigh', 'tra', 'tra-taitung-a', '關山', '池上', 'emu3000',
    [greet(4), cup(7), stop(3)], fun({ date: '2026-12-25', startSec: H(19) })),
  M('fun-milktea', 'tra', 'tra-south-link-a', '知本', '臺東', 'emu3000',
    [cup(8), stop(3)], fun({ startSec: H(14) })),
  M('fun-sleepers', 'tra', 'tra-west-south-a', '臺南', '保安', 'emu900',
    [cup(9), stop(3), noEB], fun({ startSec: H(23, 40) })),
  M('fun-steam-tour', 'tra', 'tra-taitung-a', '玉里', '三民', 'ct273',
    [greet(5), stop(3)], fun({ weather: CLOUD })),
];

export const missionById = (id) => MISSIONS.find((m) => m.id === id) ?? null;

const norm = (x) => String(x?.name ?? x ?? '').replace(/臺/g, '台');
const same = (a, b) => norm(a) === norm(b);
const num = Number.isFinite;

export function inZone(z, snap) {
  if (z.from !== undefined) return same(snap.leg.from, z.from) && snap.s >= z.s[0] && snap.s <= z.s[1];
  return same(snap.leg.to, z.to) && snap.toStop >= 0 && snap.toStop <= z.left;
}

// 到區段起點還有幾公尺；不在接近中回 null
export function zoneAhead(z, snap) {
  let d = null;
  if (z.from !== undefined) { if (same(snap.leg.from, z.from)) d = z.s[0] - snap.s; }
  else if (same(snap.leg.to, z.to)) d = snap.toStop - z.left;
  return d !== null && d > 0 ? d : null;
}

const AT = 40;                                             // slow 目標看離那一點前後幾公尺
const JERK = 1.5, OVER_KMH = 3, OVER_S = 2, REST = 0.05, NEAR = 60;

/** from：中斷前 save() 存下來的 */
export function createTracker(mission, from) {
  const goals = mission.goals.map((g, i) => ({ ...g, broken: false, met: false, seen: false, count: 0, ...from?.goals[i] }));
  const stops = new Map(from?.stops), jolt = goals.find((g) => g.k === 'smooth')?.jerk ?? JERK;
  let { clock = 0, start = null, departed = null, horn = -1e9, reverser = null } = from ?? {}, over = 0, harsh = false, tunnel = null,
    eb = false, pen = false, ending = null;
  const waiting = from?.waiting ?? [], glass = goals.some((g) => g.k === 'cup') ? createCup(from?.cup) : null;
  let water = null;

  const each = (k, fn) => { for (const g of goals) if (g.k === k) fn(g); };

  function feed(snap) {
    if (!snap?.leg || snap.phase === 'loading' || ending) return;
    const dt = num(snap.dt) ? snap.dt : 0;
    clock += dt;
    start ??= clock - dt;
    const v = Math.abs(snap.v || 0), kmh = v * 3.6, input = snap.input ?? {};
    if (input.horn) horn = clock;
    if (departed === null && v > 0.5) departed = clock - start;

    const rough = v > 0.5 && Math.abs(snap.jerk || 0) > jolt;
    if (rough && !harsh) each('smooth', (g) => { if (++g.count > g.n) g.broken = true; });
    harsh = rough;

    if (input.emergency && !eb && v > 0.5) onEmergency();
    eb = !!input.emergency;
    if (snap.safety?.penalty && !pen) onPenalty();
    pen = !!snap.safety?.penalty;

    over = snap.limit?.now > 0 && kmh > snap.limit.now + OVER_KMH ? over + dt : 0;
    if (over >= OVER_S) each('limit', (g) => { g.broken = true; });

    if (tunnel === false && snap.tunnel) waiting.push({ at: clock, ok: clock - horn <= 10 });
    if (snap.tunnel !== undefined) tunnel = !!snap.tunnel;
    for (const e of waiting) if (!e.ok && horn >= e.at && horn - e.at <= 3) e.ok = true;

    if (input.reverser !== undefined && input.reverser !== null && v < 0.1) {
      if (reverser !== null && input.reverser !== reverser) each('reversals', (g) => { g.count++; });
      reverser = input.reverser;
    }

    // 要慢的目標：跟速限同一套寬限，提示叫人煞車的時候還來得及
    const fast = (g) => { g.over = kmh > g.kmh + OVER_KMH ? (g.over ?? 0) + dt : 0; if (g.over >= OVER_S) g.broken = true; };
    if (glass) water = glass.update(snap, dt);
    for (const g of goals) {
      if (g.k === 'cup') { if (water.level < g.left / 10) g.broken = true; }
      else if (g.k === 'slow') {
        const f = snap.friends?.find((x) => x.id === g.spot);
        if (f && Math.abs(f.dist) <= AT) { g.seen = true; fast(g); }
      } else if (g.k === 'max') fast(g);
      else if (g.k === 'reach' && kmh >= g.kmh) g.met = true;
      else if (g.k === 'zone' && inZone(g.zone, snap)) {
        g.seen = true;
        if (g.kmh !== undefined) fast(g);
        if (g.power0 && (input.power > 0 || snap.notch?.power > 0)) g.broken = true;
        if (g.horn && input.horn) g.met = true;
      } else if (g.k === 'hold' && departed !== null) {
        if (departed < g.sec) g.broken = true; else g.met = true;
      }
    }

    // 停車紀錄：靠站停住時記誤差；誤差沒變就保留剛停妥時的晚點秒數
    if (v <= REST && snap.leg.stops !== false && num(snap.toStop) && Math.abs(snap.toStop) <= NEAR) {
      const err = Math.abs(snap.toStop), had = stops.get(snap.leg.index);
      if (!had || Math.abs(had.err - err) > 0.05) stops.set(snap.leg.index, { err, late: num(snap.late) ? snap.late : null });
    }

    if (snap.phase === 'finished') ending = 'finished';
    else if (snap.phase === 'failed') ending = 'failed';
  }

  function onEmergency() { each('noEmergency', (g) => { g.broken = true; }); }
  function onPenalty() { each('noPenalty', (g) => { g.broken = true; }); }

  function event(type) {
    if (ending) return;
    if (type === 'slip' || type === 'slide') each('slips', (g) => { if (++g.count > g.n) g.broken = true; });
    else if (type === 'penalty') onPenalty();
    else if (type === 'greet') each('greet', (g) => { g.count++; });
    else if (type === 'finish') ending = 'finished';
    else if (type === 'fail') ending = 'failed';
  }

  // 'ok' 已達成（或到目前沒破）、'fail' 已無法達成、'pending' 還沒輪到
  function judge(g) {
    const done = ending === 'finished';
    if (g.broken) return 'fail';
    const last = (ok) => (done ? (ok ? 'ok' : 'fail') : 'pending');
    const list = [...stops.values()];
    switch (g.k) {
      case 'stop': return list.some((s) => s.err > g.m + 1e-9) ? (done ? 'fail' : 'pending') : last(list.length > 0);
      case 'onTime': {
        const timed = list.filter((s) => s.late !== null);
        return timed.some((s) => s.late > g.sec) ? 'fail' : last(timed.length > 0);
      }
      case 'reach': return g.met ? 'ok' : last(false);
      case 'hold': return g.met ? 'ok' : last(false);
      case 'greet': return g.count >= g.n ? 'ok' : last(false);
      case 'slow': return last(g.seen);
      case 'reversals': return g.count >= g.n ? 'ok' : last(false);
      case 'tunnelHorn': {
        if (waiting.some((e) => !e.ok && clock - e.at > 3)) return 'fail';
        return last(waiting.length > 0 && waiting.every((e) => e.ok));
      }
      case 'zone': return last(g.seen && (!g.horn || g.met));
      default: return done ? 'ok' : 'pending';
    }
  }

  function status() {
    const seen = [...stops.values()], most = (list) => (list.length ? Math.max(...list) : null);   // 到目前為止最差的一站
    const worst = { stop: () => most(seen.map((s) => s.err)), onTime: () => most(seen.map((s) => s.late).filter((x) => x !== null)) };
    const list = goals.map((g, i) => ({ ...mission.goals[i], state: judge(g), count: g.count, worst: worst[g.k]?.() ?? null, ...(g.k === 'cup' && water) }));
    let state = 'running';
    if (ending === 'failed') state = 'failed';
    else if (ending === 'finished') state = list.every((g) => g.state === 'ok') ? 'won' : 'failed';
    const holding = goals.find((g) => g.k === 'hold' && !g.met && !g.broken);
    const wait = holding && departed === null ? Math.max(0, holding.sec - (start === null ? 0 : clock - start)) : null;
    return { id: mission.id, state, goals: list, wait, stops: list.length ? stops.size : 0 };
  }

  // 任務要鳴笛、還沒鳴的時候。tunnels：這條線的隧道，快到洞口就先說
  const honk = (snap, tunnels = []) => !ending && !!snap.leg && goals.some((g) => (g.k === 'zone' ? g.horn && !g.met && !g.broken && inZone(g.zone, snap)
    : g.k === 'tunnelHorn' && clock - horn > 10 && tunnels.some(([a]) => a > snap.m && a - snap.m < Math.max(20, 6 * Math.abs(snap.v || 0)))));

  const save = () => ({ goals: goals.map(({ broken, met, seen, count }) => ({ broken, met, seen, count })), stops: [...stops], clock, start, departed, horn, reverser, waiting, cup: glass?.save() });

  return { feed, event, status, honk, save };
}
