// 號誌與線上其他列車。會讓燈號變嚴的只有：前方有車、單線會車、待避、路線到頭，輕軌再加上路口。
// 每個紅燈都帶原因 why 與對象 who。注意、中速號誌 60 km/h 出自行車實施要點；其餘距離與秒數都是遊戲設定。
import { SHUT } from './stopping.js';

const SYSTEMS = [
  [/^tra-/, 'atp'], [/^thsr-/, 'atc'], [/^(afr|tsc)-/, 'none'],
  [/^(ntdlrt|ntalrt|krtc-C)-/, 'sight'], [/^(mrt-(BL|R|G|O)|krtc-K)/, 'code'],
];
export const lineSystem = (dirId) => SYSTEMS.find(([re]) => re.test(dirId))?.[1] ?? 'cbtc';

const KMH = { green: null, proceed: null, yellow: 60, double: 60, red: 0, stop: 0 };
const BRANCH = /^tra-(neiwan|pingxi|shenao|jiji)-/;                          // 支線的單線區間一次只進一列，中間不補閉塞號誌機
const TERMINUS = /^(基隆|蘇澳|菁桐|八斗子|內灣|六家|車埕|沙崙)$/;   // 台鐵只有這幾站的軌道到此為止
const LENGTH = { atp: 180, atc: 304, code: 141, cbtc: 70, sight: 35, none: 60 };
const MARGIN = { atc: 500, code: 120, cbtc: 50 };                // 行車許可終點離前車車尾
const OVERLAP = { atp: 30, atc: 60, code: 60, cbtc: 25 };        // 端點站停車點之後的餘裕
const VIEW = 20000;          // 往前看多遠
const EVERY = 0.2;           // 幾秒算一次
const GAP = 1200;            // 後方來車離本車車尾至少多遠
const CLAIM = 2500, EARLY = 15000;   // 離單線入口多近就替本車留住進路；自由行駛提早留，對向車等本車
const YIELD = 6000;          // 本車多近，前方慢車就在站內等本車先過
const PATIENCE = 600;        // 對方晚到多久以內還照班表順序等
const MEET = 120;            // 通過時刻是推算的，班表上兩車重疊超過這麼多秒才當成會得了車或有股道的證據
const RAMP = 40;             // 其他列車起停各用幾秒
const LINGER = 60;           // 到終點後多久離開正線
const SWIFT = 10000;         // 高鐵三百公里煞到停要六公里多：自由行駛要通過的站，本車這麼近了旁邊的車就不再搶著開出來
const THROAT = 200;          // 車站出站那頭離停車點多遠
const LOCK = 5;              // 停靠的車開走前幾秒關門。被擋著的門一直開著，放行了也要關好才動
const AWAY = 1000, SPEEDY = 1, HASTY = 3;   // 自由行駛：擋在前面的車離本車這麼遠以上（窗外看不到），每秒多走幾秒趕快讓開；本車停著等的時候再快一點
const SLOWER = 0.8, FASTER = 0.5;   // 即時誤點變了，每秒追幾秒：變晚就開慢一點，變早就開快一點，畫面上的車才不會跳
const SAME = 90;             // 自由行駛時，同站前後這麼多秒內開的班次由本車頂替
const NEARBY = 5400;         // 只留本車這一趟前後這麼多秒內的班次
const SIGHT = 350;           // 看得見路口號誌的距離
const LIGHTS = { cycle: 80, stop: 20, keep: 300 };   // 路口號誌週期、其中停止幾秒；開通時近到 keep 就保持到通過
const YARD = { home: 400, start: 100 };              // 線路資料少了進站、出發號誌機時，補在停車點前後多遠
// 出發號誌平常就是紅燈的站（路線熟悉者整理，2027-01-02）：要停的車進站先看到黃燈，停妥了、開車前 opens 秒才開。通過的車照舊
const USUAL = { 'tra-west-north-a': ['桃園', '新竹'], 'tra-west-north-b': ['桃園'], 'tra-west-south-a': ['斗六', '新營'], 'tra-west-south-b': ['斗六', '新營'] };
const READY = { opens: 30, near: 60 };               // near：停在停車點前這麼近，就算到站了。要早於關門，才不會關了門還是紅燈
const LONG = 3500, SPACING = 2500;                   // 兩架號誌機離得比 LONG 遠，中間每隔 SPACING 補一架閉塞號誌機

const BLOCK = ['閉塞', 'Block', '閉そく', '폐색'];
const JUNCTION = ['路口', 'Junction', '交差点', '교차로'];

// 直達車的路線代號後面還有尾碼，班次只認到 -a／-b
const plain = (dirId) => /^.+?-[ab](?=$|-)/.exec(dirId)?.[0] ?? dirId;
const flip = (dirId) => plain(dirId).replace(/.$/, (d) => (d === 'a' ? 'b' : 'a'));

/** 剛通過一架號誌的幾秒內回 true：前方號誌的距離從幾十公尺換成下一架的幾百公尺，儀表要交代。每格呼叫，{ t, m, signal } 就是 snap */
export function passedSignal(hold = 4) {
  let was = null, until = -Infinity;
  return ({ t, m, signal }) => {
    if (!signal) { if (was !== null && was > m) was = null; return false; }
    const at = m + signal.dist;
    if (was !== null && at > was + 1 && m >= was && m - was < 300) until = t + hold;
    was = at;
    return t < until && t > until - hold - 1;
  };
}

// 一段站間走了幾成：兩端有停就有加減速，通過的一端照原速
function progress(leg, u) {
  const T = leg.t1 - leg.t0;
  if (u >= T) return 1;
  const a = leg.starts ? Math.min(RAMP, T * 0.4) : 0, b = leg.stops ? Math.min(RAMP, T * 0.4) : 0;
  const v = 1 / (T - (a + b) / 2);
  return u < a ? v * u * u / (2 * a) : u < T - b ? v * (u - a / 2) : 1 - v * (T - u) ** 2 / (2 * b);
}

/**
 * services、opposite：listServices() 的結果（同向、對向）；run：buildRun() 的結果，用來認出自己的班次與會車順序。
 * single：官方公告正在單線雙向行車的是第幾段站間。
 * hold：{until, who} 讓起點的出發號誌等到那一刻才開通（會車任務用）。t 一律是當日 0 點起的秒。
 * guest：遊戲自己開的快車（chase.js）{ head, lock, left }，lock 是在第幾站等它過。有它就不放班表上同方向的車。
 * run 不給：只看這條線的列車在哪（elsewhere），不排號誌。
 * late：即時誤點 { by: 車次 → 晚幾秒, base 全部再加幾秒 }。spare：不套即時誤點、照班表開的車次。
 * apart：自由行駛又不能超車的線，前車至少早本車幾秒離站。本車早到、後面的時刻整張提前時（trip.js），前車跟著提早。
 * resting：USUAL 那幾站的出發號誌平常是紅燈。不受號誌管的車（一直開、雪橇）不套。
 * run.duty：重播真的某一天（duty.js）。列車照 leg.real 的實際時刻開，誰先走也照那天的；有沒有股道、是不是單線仍看班表。
 */
export function createBlocks(track, services = [], { opposite = [], run = null, lengthM, hold = null, single = new Set(), guest = null, late = null, spare = new Set(), apart = 0, resting = true } = {}) {
  const system = lineSystem(track.id), dirId = plain(track.id), last = track.legs.length;
  // 各站停車時車頭的里程
  const at = track.stations.map((s, k) => (k < last ? track.at(k, track.legs[k].stopA ?? 0) : track.at(k - 1, track.legs[k - 1].stopB ?? track.legs[k - 1].length)));
  const length = lengthM ?? LENGTH[system], timed = !!run?.serviceId, free = !timed && !run?.duty;
  const when = (l) => l.real ?? [l.dep, l.arr];
  const plan = new Map((run?.legs ?? []).filter((l) => plain(l.dirId) === dirId).map((l) => { const [dep, arr] = when(l); return [l.legIndex, { ...l, dep, arr, due: l.dep }]; }));
  const [begin] = plan.values(), finish = [...plan.values()].at(-1);
  const own = [];                                          // 由本車頂替的車次，畫面上也不能再畫一班
  const trains = [...(guest ? [] : listed(services, 1)), ...listed(opposite, -1)];

  function listed(list, way) {
    const dir = way > 0 ? dirId : flip(dirId), out = [];
    // 本車自己的班次；自由行駛就頂替同時從起點開的那一班
    const self = (l) => way > 0 && !timed && l.legIndex === begin?.legIndex && Math.abs(l.dep - begin.dep) < SAME;
    for (const s of list) {
      if (s.id === run?.serviceId || s.legs.some((l) => l.dirId === dir && self(l))) { own.push(s.no); continue; }
      if (begin && (s.legs.at(-1).arr < begin.dep - NEARBY || s.legs[0].dep > finish.arr + NEARBY)) continue;
      let legs = [];
      for (const l of s.legs) {
        if (l.dirId !== dir) continue;
        const k = way > 0 ? l.legIndex : last - 1 - l.legIndex, from = way > 0 ? k : k + 1;
        if (legs.at(-1)?.to !== from) {                      // 環島的車離開這條線、好幾個小時後才又回來：分成兩班，不然中間一直佔著
          legs = [];
          out.push({ id: s.id, no: s.no || null, way, legs, i: 0, late: 0, told: 0, held: false, head: null, stand: null, shut: null, left: at[from] });
        }
        const [t0, t1] = when(l);
        legs.push({ from, to: way > 0 ? k + 1 : k, t0, t1, lag: t0 - l.dep, stops: l.stops, starts: legs.at(-1)?.stops ?? true });
      }
    }
    return out;
  }

  // ── 即時誤點（live.js）──────────────────────────────────
  // told 是 late 裡面照即時資料算的那一份，其餘是遊戲裡等出來的。第一次直接照它擺，之後慢慢跟上
  let synced = null, kept = false;
  const goal = (x) => (spare.has(x.no) ? 0 : late.by.get(x.no) ?? 0) + late.base;
  function ease(t) {
    const dt = synced === null ? (kept ? 0 : Infinity) : Math.max(0, t - synced);
    synced = t;
    if (late && dt) for (const x of trains) if (!x.held) {   // 正在等的已經停著了，開動之後再追
      const by = Math.min(SLOWER * dt, Math.max(-FASTER * dt, goal(x) - x.told));
      x.late += by; x.told += by;
    }
  }
  const sync = (next) => { late = next ?? late; };

  // 照班表（加上它已經晚的）現在開到哪；不在這條線上回 null
  function due(x, t) {
    const c = t - x.late;
    while (x.i < x.legs.length - 1 && c >= x.legs[x.i + 1].t0) x.i++;
    const l = x.legs[x.i];
    return c < l.t0 || c > x.legs.at(-1).t1 + LINGER ? null : { l, head: at[l.from] + (at[l.to] - at[l.from]) * progress(l, c - l.t0), standing: c >= l.t1 && (l.stops || x.i === x.legs.length - 1) };
  }
  /** 本車還沒開到、或已經離開的那條線：不動號誌，只看其他列車在哪 */
  const elsewhere = (t) => { ease(t); return trains.flatMap((x) => { const spot = due(x, t); return spot ? [{ id: x.id, no: x.no, way: x.way, head: spot.head, standing: spot.standing }] : []; }); };
  if (!run) return { elsewhere, sync };

  // ── 班表看得出來的事 ────────────────────────────────────
  const arrives = (x, k) => x.legs.find((l) => l.to === k)?.t1;
  const leaves = (x, k) => x.legs.find((l) => l.from === k)?.t0;
  const siding = (k) => { while (++k < last && !canPass(k)); return k; };
  // 照班表這班車比本車先離開第 k 站，而且到下一個讓得了車的站都還在前面。這一趟的最後一站看誰先到
  const ahead = (x, k) => timed && (plan.has(k) ? leaves(x, k) < plan.get(k).dep && !(arrives(x, siding(k)) > plan.get(siding(k) - 1)?.arr) : arrives(x, k) < plan.get(k - 1)?.arr);
  // 晚太多就不等。自由行駛一律本車先走
  const first = (x, k) => ahead(x, k) && x.late < PATIENCE;
  // 第 k 站不只一股道：有同向車在這裡起訖，或兩班同時在站
  const roomy = (k) => {
    const stays = [];
    for (const { legs } of services) {
      const [into, out] = [k - 1, k].map((i) => legs.find((l) => l.dirId === dirId && l.legIndex === i));
      if (into ? !out && into === legs.at(-1) : out && out === legs[0]) return true;
      if (into && out) stays.push({ a: into.arr, b: out.dep, stops: into.stops });
    }
    return stays.some((x) => x.stops && stays.some((y) => y !== x && y.a < x.b && y.b > x.a && (y.stops || x.b - x.a > MEET)));
  };
  // 對向車在這一段裡面交會：資料寫單線，其實是雙線或中間有號誌站
  const spans = (list, dir, k) => list.flatMap((s) => s.legs.filter((l) => l.dirId === dir && l.legIndex === k));
  const crossed = (k) => {
    const theirs = spans(opposite, flip(dirId), last - 1 - k);
    return spans(services, dirId, k).some((p) => theirs.some((q) => Math.min(p.arr, q.arr) - Math.max(p.dep, q.dep) > MEET));
  };

  // ── 號誌機 ──────────────────────────────────────────────
  const loop = track.stations[0].name === track.stations[last].name;
  const ends = system === 'atp' ? TERMINUS.test(track.stations[last].name) : system !== 'sight' && system !== 'none' && !loop;
  const end = ends ? { m: at[last] + OVERLAP[system], kind: 'end', name: track.stations[last].name, wayside: false } : null;

  const posts = [], sections = [], yard = new Set();
  const put = (m, kind, k) => posts.push({ m, kind, k, name: kind === 'block' ? BLOCK : track.stations[k].name, wayside: true });
  const sort = () => posts.sort((a, b) => a.m - b.m);
  if (system === 'atp') railway();
  if (system === 'sight') for (const c of track.crossings ?? []) posts.push({ m: c.m, kind: 'junction', name: c.name || JUNCTION, wayside: true });
  sort();
  if (end) posts.push(end);

  function railway() {
    for (const { m, kind } of track.signals ?? []) {
      const k = kind === 'home' ? at.findIndex((x) => x > m) : at.findLastIndex((x) => x < m);
      if (k >= 0 && /^(home|start|block)$/.test(kind) && !(end && m > at[last])) put(m, kind, k);
    }
    // 起站與有股道的站，進站、出發號誌機都要齊
    at.forEach((m, k) => {
      const has = (kind) => posts.some((p) => p.k === k && p.kind === kind), home = has('home'), start = has('start');
      if (k && !home && !start && !roomy(k)) return;
      if (k && !home) put(Math.max(m - YARD.home, (at[k - 1] + m) / 2), 'home', k);
      if (k < last && !start) put(Math.min(m + YARD.start, (m + at[k + 1]) / 2), 'start', k);
      yard.add(k);
    });
    sort();
    // 單線區間：這一站的出發號誌機到下一個有股道的站的進站號誌機
    const open = track.legs.map((l, k) => !single.has(k) && (l.tracks !== 1 || crossed(k)));
    for (const p of posts) {
      if (p.kind !== 'start' || p.k === last) continue;
      const home = posts.find((q) => q.kind === 'home' && q.m > p.m), far = home?.k ?? last;
      if (!open.slice(p.k, far).includes(true)) sections.push({ post: p, a: p.m, b: home?.m ?? at[last] - 1, near: p.k, far, mine: false });
    }
    // 其餘太長的區間補閉塞號誌機：先補在各站外，再平均補在站間
    posts.slice().forEach(({ m: a }, i, list) => {
      const b = list[i + 1]?.m ?? at[last];
      if (b - a < LONG || (BRANCH.test(dirId) && sections.some((s) => a >= s.a && a < s.b))) return;
      const marks = [a, ...at.map((m) => m + YARD.start).filter((m) => m > a + 500 && m < b - 500), b];
      for (let j = 1; j < marks.length; j++) {
        const from = marks[j - 1], n = Math.ceil((marks[j] - from) / SPACING);
        for (let q = j > 1 ? 0 : 1; q < n; q++) put(from + (marks[j] - from) * q / n, 'block', 0);
      }
    });
  }
  // 那天這班車在這一段多停、多跑了：過了站的第一架號誌晚一樣久才開通，剛好讓它在那天的時刻到下一站
  const stalls = new Map();
  for (const l of plan.values()) if (l.stall) {
    const a = at[l.legIndex], b = at[l.legIndex + 1], p = posts.find((q) => q.m > a && q.m < b);
    if (p) stalls.set(p, { until: Math.max(l.stall.dep, l.stall.arr - l.stall.run * (b - p.m) / (b - a)), who: l.stall.who });
  }
  const canPass = (k) => yard.has(k) || system === 'atc' || dirId.startsWith('tymc-');   // 高鐵中間站與機捷快慢車分得開

  // ── 每次更新 ────────────────────────────────────────────
  let clock = null, me = 0, tail = 0, rolling = false, stood = -1, origin = null, live = [], out = [], beyond = null;

  // 對向車停妥過就已經讓開後面的區間，起步時車尾從停車點算起
  const rear = (x) => (x.way > 0 ? x.head - LENGTH[system] : Math.min(x.head + LENGTH[system], x.left ?? Infinity));
  // 表定在本車到第 k 站之前就該開走的車，還沒走就佔著本線；表定同時在站的停在別的股道
  const blocks = (x, k) => x.way > 0 && first(x, k) && leaves(x, k) < (plan.get(k - 1)?.arr ?? plan.get(k).dep);
  const aside = (x) => x.stand !== null && (x.stand === x.legs.at(-1).to || (canPass(x.stand) && !blocks(x, x.stand)));
  const inside = (x, a, b) => !aside(x) && Math.max(x.head, rear(x)) > a && Math.min(x.head, rear(x)) < b;

  // 班表排本車先走的單線，對向車等本車；本車晚太多就不等
  const mineFirst = (s, x) => timed && tail < s.b && plan.get(s.near)?.dep < leaves(x, s.far) && clock - plan.get(s.near).dep < PATIENCE;

  const coming = (s) => s.b > me && s.a - me < EARLY && s.near <= finish.legIndex;   // 本車快要用到的單線
  // 自由行駛的時刻是自己估的，跟班表上的車對不起來：剛好有車在前面的單線裡，就要在月台上等它走完好幾站。
  // 跟前車之間都是雙線就不催：催到剩 AWAY 又慢下來，後面的高速列車會來不及停
  const inWay = (x) => free && x.head !== null && Math.abs(x.head - me) > AWAY && !aside(x)
    && (x.way > 0 && x.head > me && x.head - me < YIELD && sections.some((s) => s.b > me && s.a < x.head) || sections.some((s) => coming(s) && inside(x, s.a, s.b)) && (x.way < 0 || x.head > me));

  // 其他列車這一步能不能走
  function barred(x, head) {
    if (x.way < 0) return sections.some((s) => (head > s.a && head < s.b || x.stand === s.far && head < at[s.far]) && !(x.head > s.a && x.head < s.b) && (s.mine || free && coming(s) || mineFirst(s, x)));
    // 在第 k 站要開出來或通過，本車還沒過：照順序，輪到本車就靠在股道上等
    const k = x.stand ?? (x.head === null ? x.legs[0].from : at.findIndex((a, i) => a >= x.head && a < head && canPass(i)));
    if (k >= 0 && me < at[k] + 100 && (x.head === null || canPass(k))) {
      const cut = free && system === 'atc' && x.stand === k && me > at[k] - SWIFT && !plan.get(k - 1)?.stops;
      if (cut || (me > at[k] - YIELD ? !first(x, k) : timed && !ahead(x, k) && clock - plan.get(k)?.dep < PATIENCE)) {
        if (x.head !== null) { x.stand = k; x.head = x.left = at[k]; }
        return true;
      }
    }
    if ((x.head ?? head) >= me) return false;
    const p = posts.find((q) => q.m > me);
    return head > tail - GAP && !(p?.kind === 'start' && p.m - me < 600 && first(x, p.k));
  }

  // 停靠的站：再幾秒就要走、前面也通了，開始關門
  const calls = (x) => x.stand !== null && !SHUT.test(track.stations[x.stand].name) && !!x.legs.find((l) => l.to === x.stand)?.stops;
  function leaving(x, t) {
    const next = x.legs.find((l) => l.from === x.stand);
    return !!next && t + LOCK >= next.t0 + x.late && !barred(x, at[x.stand] + x.way);
  }

  // 前面的車由近到遠一班一班看：離站時刻貼本車（或貼後面那班）太近，就一點一點開快，畫面上才不會跳
  function spread(dt) {
    const due = new Map(run.legs.filter((l) => plain(l.dirId) === dirId).map((l) => [l.legIndex + 1, l.arr]));
    for (const x of live.filter((q) => q.way > 0 && q.head > me).sort((a, b) => a.head - b.head)) {
      const rest = x.legs.filter((l) => at[l.from] > me && due.has(l.from)), close = Math.max(0, ...rest.map((l) => l.t0 + x.late + apart - due.get(l.from)));
      x.late -= Math.min(close, FASTER * dt);
      for (const l of rest) due.set(l.from, l.t0 + x.late);
    }
  }

  function move(t) {
    const placed = clock !== null, dt = placed ? Math.max(0, t - clock) : 0;   // 第一次照班表擺好，之後才互相讓
    clock = t;
    ease(t);
    if (apart && dt) spread(dt);
    for (const x of trains) {
      if (placed && inWay(x)) x.late -= dt * (rolling ? SPEEDY : HASTY);
      const spot = due(x, t);
      if (!spot) { x.head = null; x.held = false; continue; }
      if (placed && calls(x)) x.shut = leaving(x, t) ? x.shut ?? t : null;
      if (placed && spot.head !== x.head && (barred(x, spot.head) || calls(x) && t - x.shut < LOCK - EVERY)) { x.late += dt; x.held = true; continue; }
      x.held = false;
      x.head = spot.head;
      x.stand = spot.standing ? spot.l.to : null;
      if (x.stand !== null) x.left = at[x.stand];
    }
    live = trains.filter((x) => x.head !== null);
  }

  // 先進先用；兩邊都還沒進去時照班表順序。對向車開出對面那站、還沒進單線的那一段也算
  const rival = (s, t) => timed && trains.find((x) => {
    if (x.way > 0 || (x.head !== null && x.head < s.b)) return false;
    const go = leaves(x, s.far), dep = plan.get(s.near)?.dep;
    return go < dep && go + x.late < Math.max(t, dep) + PATIENCE && (x.head !== null || go + x.late > t - 1);
  });
  function claim(t) {
    for (const s of sections) {
      if (tail >= s.b) s.mine = false;
      else if (me > s.a) s.mine = true;
      else if (!s.mine && s.a - me < (timed ? CLAIM : EARLY)) s.mine = !live.some((x) => x.way < 0 && inside(x, s.a, s.b)) && !rival(s, t);
    }
  }

  // 估那班車的車頭何時到 m，供報站估算等候時間。只有挑戰模式顯示倒數。
  function reaches(x, m) {
    const l = x.legs.slice(x.i).find((q) => (at[q.to] - m) * x.way >= 0) ?? x.legs.at(-1);
    return l.t0 + (l.t1 - l.t0) * Math.min(1, Math.max(0, (m - at[l.from]) / (at[l.to] - at[l.from]))) + x.late;
  }
  const left = (t, until) => ({ clearAt: until, ...(run?.duty && { left: Math.max(5, until - t) }) });
  function redFor(p, i, t) {
    if (p.kind === 'end') return { why: 'end' };
    const to = posts[i + 1]?.m ?? p.m + 1500, s = sections.find((q) => q.post === p);
    // 單線：對向車在整個區間裡都要等，同方向的只看到下一架。正從這一站的股道開出去的車不擋進站
    const x = live.find((q) => (q.way > 0 || s) && inside(q, p.m, q.way > 0 ? to : s.b) && !(p.kind === 'home' && q.stand === null && q.left === at[p.k]));
    if (x) return { why: x.way > 0 ? 'train' : 'meet', who: x.no, ...left(t, reaches(x, x.way > 0 ? to + LENGTH[system] : Math.max(p.m - LENGTH[system], at[p.k] ?? 0))) };
    if (guest && p.kind === 'start' && guest.lock === p.k) return { why: 'overtake', who: null, left: guest.left };
    if (guest?.head > p.m && guest.head - LENGTH[system] < to) return { why: 'train', who: null, left: Math.max(5, (to + LENGTH[system] - guest.head) / 28) };
    if (hold && p === origin && t < hold.until) return { why: 'meet', who: hold.who };
    if (p.kind === 'start') {
      const meet = s && !s.mine && rival(s, t);
      if (meet) return { why: 'meet', who: meet.no, ...left(t, reaches(meet, at[p.k])) };
      const pass = trains.find((q) => q.way > 0 && !(q.head > p.m) && first(q, p.k) && leaves(q, p.k) + q.late > t - LINGER);
      if (pass) return { why: 'overtake', who: pass.no, ...left(t, reaches(pass, to + LENGTH[system])) };
    }
    const stall = stalls.get(p);
    if (stall?.until > t) return { why: 'hold', who: stall.who, left: stall.until - t };
    return p.kind === 'start' && usual(p.k, t) ? { why: 'hold', who: null, usual: true } : null;
  }
  // 平常就是紅燈的出發號誌。停過頭也算到站，不會一直擋著
  function usual(k, t) {
    if (!resting || !USUAL[dirId]?.includes(track.stations[k].name) || !plan.get(k - 1)?.stops) return false;
    return stood < k || timed && plan.has(k) && t < Math.min(plan.get(k).dep, plan.get(k).due) - READY.opens;
  }

  // 軌旁三位式：這一架紅，前一架就黃；要進側線等的，進站顯示雙黃
  function wayside(t, next) {
    const list = [];
    for (let i = posts.length - 1; i >= 0 && (posts[i].m > me || posts[i] === end); i--) {
      const p = posts[i];
      if (p.m > me + VIEW || p.m > beyond?.stop) continue;
      const red = redFor(p, i, t);
      const aspect = red ? 'red' : next?.aspect !== 'red' ? 'green' : /meet|overtake/.test(next.why) ? 'double' : 'yellow';
      next = { m: p.m, aspect, kmh: KMH[aspect], name: p.name, kind: p.kind, wayside: p.wayside, why: red?.why ?? null, who: red?.who ?? null, ...(red?.left && { left: red.left }), ...(red?.clearAt && { clearAt: red.clearAt }), ...(red?.usual && { usual: true }) };
      list.push(next);
    }
    return list.reverse();
  }

  // 車上號誌：到前車後方或路線盡頭為止
  function authority() {
    const list = [];
    let front = null;
    for (const x of live) if (x.way > 0 && x.head > me && !aside(x) && !(x.head >= front?.head)) front = x;
    if (front && front.head < me + VIEW) {
      // 剛從前面那一站的別股道開出去的，車尾還在站裡：本車進自己的股道，許可到出站那頭
      const throat = me < front.left && canPass(at.indexOf(front.left)) ? front.left + THROAT : 0;
      list.push({ m: Math.max(throat, rear(front) - MARGIN[system]), aspect: 'red', kmh: 0, name: null, kind: 'authority', wayside: false, why: 'train', who: front.no });
    }
    if (end && end.m < me + VIEW) list.push({ ...end, aspect: 'red', kmh: 0, why: 'end', who: null });
    return list.sort((a, b) => a.m - b.m);
  }

  // 路口照週期輪；優先號誌會等快到的電車通過，停在月台上的不等
  function junctions(t) {
    return posts.filter((p) => p.m > me && p.m < me + 2000).map((p) => {
      const left = LIGHTS.stop - (t + p.m) % LIGHTS.cycle;
      p.kept ||= left <= 0 && rolling && p.m - me < LIGHTS.keep;
      const wait = p.kept ? 0 : Math.max(0, Math.ceil(left));
      const aspect = wait === 0 ? 'proceed' : 'stop';
      return { m: p.m, aspect, kmh: KMH[aspect], name: p.name, kind: p.kind, wayside: true, why: wait === 0 ? null : 'junction', who: null, wait };
    });
  }

  return {
    system,
    /** 前方號誌與行車許可終點，由近到遠。m：車頭的全線里程 */
    update(t, m) {
      if (clock !== null && t >= clock && t - clock < EVERY) return out;
      rolling = clock !== null && m > me;
      me = m;
      tail = m - length;
      if (!rolling) stood = Math.max(stood, at.findLastIndex((x) => m > x - READY.near));
      origin ??= posts.find((p) => p.kind !== 'home' && p.m > m) ?? {};
      move(t);
      claim(t);
      const more = beyond && m > beyond.end - VIEW ? beyond.blocks.update(t, m - beyond.shift).map((p) => ({ ...p, m: p.m + beyond.shift })).filter((p) => p.m > beyond.stop) : [];
      out = [...(system === 'atp' ? wayside(t, more[0]) : system === 'sight' ? junctions(t) : system === 'none' ? [] : authority()), ...more];
      return out;
    },
    /** 直通下一條線：本線的里程 end 就是那條線的 start。本線停車點之後的號誌改看那條線的 */
    follow(blocks, end, start) { beyond = { blocks, end, shift: end - start, stop: at[finish.legIndex + 1] }; },
    /** 給 snap.signal：下一架看得到的號誌機；高鐵與捷運只有車上訊號，回 null */
    next(m) {
      const p = out.find((x) => x.wayside && x.m > m);
      return p && (system !== 'sight' || p.m - m < SIGHT) ? { ...p, dist: p.m - m } : null;
    },
    /** 線上其他列車：head、tail 是全線里程，way 1 同向、-1 對向 */
    trains: () => live.map((x) => ({ id: x.id, no: x.no, way: x.way, head: x.head, tail: rear(x), standing: x.stand !== null, ...(x.stand !== null && { shut: calls(x) ? x.shut !== null : null }), late: x.late, lag: x.legs[x.i].lag })),
    /** 其他列車各晚了幾秒，中斷後接著開時用 load 放回去；其他的照班表就排得回來 */
    save: () => trains.flatMap((x, i) => (x.late ? [[i, x.id, x.late]] : [])),
    load(list) { kept = true; for (const [i, id, by] of list) if (trains[i]?.id === id) trains[i].late = trains[i].told = by; },
    sync,
    /** 這班車現在晚幾秒，還沒開始就是照即時資料該晚幾秒；本車不在裡面，回 0。窗外的列車一載入就照這個擺 */
    lag(no) { const x = trains.find((q) => q.no === no); return x ? (synced === null && !kept && late ? goal(x) : x.late) : 0; },
    /** 這班車由本車頂替，號誌不管它，窗外也不能畫 */
    replaced: (no) => own.includes(no),
    elsewhere,
  };
}
