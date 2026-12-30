// 追回誤點：拿現在真的在誤點的台鐵車來開，看到終點站前追不追得回來。其他車也照各自現在的誤點跑，該等的一樣要等。
// 即時誤點來自 /api/tra-live（TDX 的列車動態，只到分鐘）。沒有註明的數字都是遊戲設定。
import { buildRun, listServices, network, today } from './services.js';
import { actual, api, hasDuty, latest, loadDay, rehearse } from './duty.js';
import { openLines } from './journey.js';
import { locateWorks, planned } from './works.js';
import { byId } from '../data/vehicles.js';

export const EVEN = 30;               // 到終點站晚這麼多秒以內就算追平
const LEAST = 120, FRESH = 900;       // 晚幾秒以上才列；即時資料幾秒內的才算現在
const FAR = 2100, NEAR = 240;         // 終點最遠、最近是幾秒車程
const PART = 900, SHARE = 0.8;        // 追不平的最遠開幾秒；目標是預估追得回來的幾成
const LITTLE = 75;                    // 一刻鐘裡追不到這麼多秒，就再開遠一點
const SURE = 15, SPARE = 0.1;         // 預估剩不到這麼多秒才說追得平，另外照晚多久留一成餘裕：人開的沒有那麼準
const HAND = 1.02, STOP = 5;          // 人開的比排時刻用的最快開法慢一點：站間慢幾成、每停一站多幾秒
const TRY = 20, SHOW = 5, HELD = 2;   // 最多試走幾班、最後列幾班、其中有幾班路上要等別的車
const TAIL = 90;                      // 跟在前車後面，除了停等的秒數，一路慢慢跟、再起步還會多花幾秒（12 個時間點試走，最多差一分半）
const STUCK = 420, STAY = 60;         // 等別的車耽誤超過這麼多秒就不出題；停在月台讓車，這麼多秒以上才先說
const EVENING = 18 * 3600;            // 半夜沒有車，改看前一天傍晚
const SETTLE = 180;                   // 真車到站幾秒後，紀錄才查得到
const HUSH = '新馬';                  // 2018 年普悠瑪在這裡超速出軌：經過這一站的不拿來趕時間

/** 臺灣時間現在是當天第幾秒 */
const clockNow = () => (Date.now() / 1000 + 28800) % 86400;
const pause = () => new Promise((done) => setTimeout(done));

// ── 誤點的快照：{ date, sec 當天第幾秒, delays { 車次: 晚幾秒 }, old 是不是前一天的 } ──────────────
async function live() {
  const { at, trains } = await api('tra-live'), [, date, h, m, s] = /^([\d-]+)T(\d+):(\d+):(\d+)/.exec(at);
  if (Date.now() - Date.parse(at) > FRESH * 1000 || date !== today()) throw new Error('stale');
  return { date, sec: h * 3600 + m * 60 + +s, delays: Object.fromEntries(trains.filter((x) => x.delay > 0).map((x) => [x.no, x.delay * 60])) };
}
/** 前一天的某個時刻，那時在路上的車各晚幾秒 */
export async function before(sec) {
  const day = await latest(), delays = {};
  for (const [no, rows] of day.trains) {
    const k = rows.findLastIndex((r) => r.t <= sec);
    if (k >= 0 && rows[k + 1] && rows[k].late > 0) delays[no] = rows[k].late;
  }
  return { date: day.date, sec, delays, old: true };
}

// ── 一班車從哪裡開到哪裡 ──────────────────────────────────
/** 從第 i 段開始，最遠能開到第幾段：不換到沒有紀錄的支線、不經過新馬、不超過 FAR 秒、停得到。開不了回 -1 */
function furthest(legs, i) {
  let end = -1;
  for (let k = i; k < legs.length && hasDuty(legs[k].dirId) && legs[k].from !== HUSH && legs[k].to !== HUSH && legs[k].arr - legs[i].dep <= FAR; k++) if (legs[k].stops) end = k;
  return end;
}

/** 照規矩開得俐落，每一站到的時候晚幾秒、路上等誰：{ late: [每一段], waits: [{ why, who, stay 紅燈前停多久, sec 其中耽誤了多少, at 在哪一站, near 還沒離開月台 }] }。走不完回 null */
export async function forecast(run, lines, vehicle, config = {}) {
  const slow = locateWorks(await planned({ config, run }), { run, lines, vehicle }).flatMap((n) => n.slow), late = [], waits = [];
  let begin = run.begin, part = config.midway ? { sec: config.midway * (run.legs[0].arr - run.legs[0].dep), f: config.at?.f ?? config.midway } : null;
  for (const { first, last, track, blocks } of lines) {
    const legs = run.legs.slice(first, last + 1), at = new Map(legs.map((l, i) => [l, first + i]));
    const quick = (l) => l.fast.at(-1) * HAND + (l.stops ? STOP + 4 + vehicle.brake.buildS : 0) + slow.reduce((sum, z) => sum + (z.leg === at.get(l) ? z.cost : 0), 0);
    const walk = rehearse(track, blocks, legs, begin, { quick, part });
    if (!walk) return null;
    walk.times.forEach((t, i) => late.push(t - legs[i].arr));
    // 停在月台上等的，從到站算起；那一站本來就排了要停久一點讓車，沒有耽誤也要先說
    const stays = walk.stays.map((x) => ({ ...x, stay: x.sec, near: true, sec: walk.waits.reduce((sum, w) => sum + (w.near && w.leg === x.leg && w.who === x.who ? w.sec : 0), 0) })).filter((x) => x.sec || x.stay >= STAY);
    for (const { why, who, sec, stay, leg, near } of [...stays, ...walk.waits.filter((w) => !w.near).map((w) => ({ ...w, stay: w.sec }))].sort((a, b) => a.leg - b.leg || b.near - a.near)) {
      const was = waits.at(-1);
      if (was && was.who === who) { was.sec += sec; was.stay += stay; }   // 跟在同一班後面走走停停，算一次
      else waits.push({ why, who, sec, stay, at: near ? legs[leg].from : legs[leg].to, near, leg: first + leg });
    }
    const next = run.legs[last + 1];
    if (next) begin = run.legs[last].stops ? Math.max(next.dep, walk.end + 30) : walk.end;
    part = null;
  }
  return { late, waits };
}

/** 目標：照規矩開追得平的第一站；都追不平就開一刻鐘左右，看追得回幾分。{ end 第幾段, even, sec 要追回幾秒 }，沒得追回 null */
function aim(run, { late: guess, waits }, late) {
  let tail = 0;
  const L = guess.map((x, k) => {
    const was = run.legs[k - 1];
    if (was?.stops) tail = Math.max(0, tail - Math.max(0, run.legs[k].dep - was.arr - 30 - guess[k - 1]));   // 停得久的站補得回來
    if (waits.some((w) => w.leg === k && w.why === 'train')) tail = TAIL;
    return x + tail;
  });
  const took = (k) => run.legs[k].arr - run.dep, stops = L.flatMap((x, k) => (run.legs[k].stops && took(k) >= NEAR ? [k] : []));
  const even = stops.find((k) => L[k] <= SURE - SPARE * late);
  if (even !== undefined) return { end: even, even: true, sec: late - EVEN };
  const worth = (k) => late - L[k], best = (list) => list.reduce((a, b) => (worth(b) >= worth(a) ? b : a), list[0]);
  let end = best(stops.filter((k) => took(k) <= PART));
  if (!(worth(end) >= LITTLE)) end = stops.find((k) => worth(k) >= LITTLE) ?? best(stops);   // 前面被擋住的，開遠一點才追得回來
  const sec = end === undefined ? 0 : Math.floor(SHARE * worth(end) / 30) * 30;
  return sec >= 30 ? { end, even: false, sec } : null;
}

/** 這一班從第 i 段開始，當成一題：給 buildRun 的設定，catchup 裡有目標、會等誰。出不了題回 null */
async function pose(service, i, snap, more = {}) {
  const { legs } = service, end = furthest(legs, i);
  if (end < i) return null;
  const late = more.late ?? snap.delays[service.no], delays = more.late ? { ...snap.delays, [service.no]: late } : snap.delays, { dirId, legIndex } = legs[i], vehicleId = more.vehicleId ?? service.vehicleId, vehicle = byId(vehicleId);
  const mine = actual({ delays, sec: snap.sec }, await listServices({ dirId, date: snap.date }), dirId).find((s) => s.no === service.no);
  const catchup = { date: snap.date, sec: Math.round(snap.sec), old: !!snap.old, no: service.no, late, delays };
  const config = { ...more.config, mode: 'service', dirId, fromStop: legIndex, toStop: legIndex + 1, span: end - i + 1, through: false, service: mine, vehicleId, date: snap.date, events: false, catchup };
  const run = await buildRun(config);
  if (!more.late && run.legs.some((l) => Math.abs(l.arr - l.official.arr) >= EVEN)) return null;   // 時刻表排得太緊、遊戲裡改過時刻的，追不追平說不準
  const seen = await forecast(run, await openLines(run, vehicle), vehicle, config), goal = seen && aim(run, seen, late);
  if (!goal) return null;
  const part = run.legs.slice(0, goal.end + 1), waits = seen.waits.filter((w) => w.leg <= goal.end), last = part.at(-1);
  if (waits.reduce((sum, w) => sum + w.sec, 0) > STUCK) return null;
  let edge = 0;                                            // 分享的連結只認得一條線
  while (part[edge + 1]?.dirId === dirId) edge++;
  Object.assign(catchup, { goal: { to: last.to, even: goal.even, sec: goal.sec }, waits, begin: run.begin, due: last.arr });
  return { ...config, toStop: part[edge].legIndex + 1, span: part.length };
}

// ── 清單 ──────────────────────────────────────────────
// 下一個停靠站：還沒開走的那一站
const nextStop = ({ legs }, late, sec) => legs.findIndex((l, i) => (!i || legs[i - 1].stops) && l.dep + late >= sec + 20);

async function pick(snap, open) {
  const ids = [...(await network()).dirs.keys()].filter(hasDuty), found = new Map();
  for (const dirId of ids) for (const s of await listServices({ dirId, date: snap.date })) {
    const late = snap.delays[s.no];
    if (!(late >= LEAST) || found.has(s.no)) continue;
    const i = nextStop(s, late, snap.sec);
    if (i >= 0 && s.legs[0].dep + late <= snap.sec + 600 && furthest(s.legs, i) >= i) found.set(s.no, { s, i, late, wait: s.legs[i].dep + late - snap.sec });
  }
  // 晚三到八分鐘的先試，同一款車輪流排，才不會整頁都是區間車
  const turn = {}, mine = [...found.values()].filter(({ s }) => open(s.vehicleId));
  const line = (mine.length ? mine : [...found.values()]).sort((a, b) => (a.late > 480) - (b.late > 480) || a.wait - b.wait).map((x) => ({ ...x, n: (x.late > 480 ? 9 : x.late < 180 ? 3 : 0) + (turn[x.s.vehicleId] = (turn[x.s.vehicleId] ?? 0) + 1) }));
  return line.sort((a, b) => a.n - b.n);
}

const busy = (c) => c.catchup.waits.length > 0;
/** 現在可以接手的幾班：{ snap, list: [設定] }，追得平的排前面。each(找到幾班) 每試完一班叫一次 */
export async function listCatchups({ open = () => true, each = () => {} } = {}) {
  let snap = await live().catch((e) => (console.warn(e), null)), line = snap ? await pick(snap, open) : [];
  for (const sec of [clockNow(), EVENING]) if (line.length < 3) { snap = await before(sec); line = await pick(snap, open); }
  const good = [], fair = [];
  for (const { s, i } of line.slice(0, TRY)) {
    const c = await pose(s, i, snap).catch((e) => (console.warn(s.no, e), null));
    if (c) (c.catchup.goal.even ? good : fair).push(c);
    each(good.length + fair.length);
    if (good.length >= SHOW && [...good, ...fair].filter(busy).length >= HELD) break;
    await pause();                                         // 手機上要算幾秒，中間讓畫面喘口氣
  }
  const all = [...good, ...fair], held = all.filter(busy).slice(0, HELD), list = [...held, ...all.filter((c) => !held.includes(c))].slice(0, SHOW), long = (c) => c.catchup.due - c.catchup.begin;
  return { snap, list: list.sort((a, b) => b.catchup.goal.even - a.catchup.goal.even || long(a) - long(b)) };
}

/** 從地圖接手的誤點車：late 是地圖上它晚幾秒，從它現在的位置接著開。追不了（太短、到終點了）回 null，照原來的接手開 */
export async function board(config, late) {
  const { service, dirId, fromStop } = config, i = service.legs.findIndex((l) => l.dirId === dirId && l.legIndex === fromStop);
  if (late < 60 || config.jump === 'last' || !hasDuty(dirId) || i < 0) return null;
  const snap = await live().catch((e) => (console.warn(e), { date: config.date, sec: clockNow(), delays: {} }));
  return pose(service, i, snap, { late, vehicleId: config.vehicleId, config });
}

// ── 開車時算追回多少 ─────────────────────────────────────
const FOUL = /^(overspeed|spad|early)$/;   // 這幾種犯規的那一站，追回的時間不算
/** update 每格叫一次，event 收 arrive。rows：每個停靠站 { name, late, gain 這一站追回幾秒, foul }，第一筆是起點 */
export function createTally({ run, from = null }) {
  const start = run.catchup.late, rows = from?.rows ?? [{ name: run.legs[0].from, late: start, gain: 0, foul: null }];
  let foul = from?.foul ?? null, void_ = from?.lost ?? 0;
  const at = () => rows.at(-1).late;
  return {
    start, rows,
    /** codes：這一段到現在犯了哪些規 */
    update(codes) { foul ??= codes.find((c) => FOUL.test(c)) ?? null; },
    arrive({ station, late }) {
      const now = Math.max(0, Math.round(late)), gain = at() - now, row = { name: station, late: now, gain, foul: gain > 0 ? foul : null };
      if (row.foul) void_ += gain;
      rows.push(row);
      foul = null;
      return row;
    },
    /** 現在追回幾秒；late 是現在晚幾秒。犯規的這一段先不算 */
    now: (late) => start - void_ - (foul ? Math.max(at(), late) : Math.max(0, late)),
    get foul() { return foul; },
    save: () => ({ rows, foul, lost: void_ }),
    /** waited：等了幾秒。比預告多等的不算玩家的 */
    result(waited = 0) {
      const { goal, waits } = run.catchup, got = start - void_ - at(), more = Math.max(0, waited - waits.reduce((sum, w) => sum + w.sec, 0)), done = rows.at(-1).name === goal.to;
      return { got, more, void: void_, done, even: done && got >= start - EVEN, met: done && got + more >= goal.sec };
    },
  };
}

// ── 對答案：真的那班後來怎樣 ──────────────────────────────
const plain = (name) => name.replace(/\s*[（(].*$/, '').replace(/台/g, '臺');
/** 真的那班車到 names 這幾站各晚幾秒，還沒到或沒有紀錄的是 null。查一次就好，短時間多問幾次會被擋 */
export async function outcome({ date, no }, names) {
  const late = new Map();
  if (date !== today()) for (const r of (await loadDay(date)).trains.get(no) ?? []) late.set(r.name, r.late);
  else {
    const [{ events }, stations] = await Promise.all([api(`station-events?train=${no}`), fetch(new URL('../../data/tra_station_info.json', import.meta.url)).then((r) => r.json())]);
    const names = new Map(Object.values(stations).map((s) => [s.id, plain(s.name)]));
    for (const e of events) late.set(names.get(e.sta), e.delay * 60);
  }
  return names.map((n) => late.get(plain(n)) ?? null);
}
/**
 * 真的那班現在怎麼說：done 到終點那站了、on 還在路上、soon 這一段還沒有紀錄；過了該到的時間，終點還是沒有的是 near，整段都沒有的是 none。
 * k 是最後一個有紀錄的站，c 是幾點以後看得到結果。即時資料會漏站，開到終點站的車更是一到就不再報，所以不能一直等下去。
 */
export function verdict({ date, due, late }, real) {
  const k = real.findLastIndex((x) => x !== null), c = due + Math.max(0, real[k] ?? late) + SETTLE;
  const over = Date.now() / 1000 - Date.parse(`${date}T00:00:00+08:00`) / 1000 >= c;
  return { k, c, say: k === real.length - 1 ? 'done' : over ? (k < 0 ? 'none' : 'near') : k < 0 ? 'soon' : 'on' };
}

// ── 累計與上一趟，存在這台裝置 ────────────────────────────
const KEY = 'railisland.drive.catchup';
export function createLedger(store = globalThis.localStorage) {
  const read = () => { try { const x = JSON.parse(store.getItem(KEY)); if (x?.v === 1) return x; } catch { /* 沒有就從頭 */ } return { v: 1, sec: 0, even: 0, runs: 0, last: null }; };
  return {
    read,
    add({ got, even, last }) {
      const x = read(), next = { v: 1, sec: x.sec + Math.max(0, got), even: x.even + !!even, runs: x.runs + 1, last };
      try { store.setItem(KEY, JSON.stringify(next)); } catch { /* 存不下就算了 */ }
      return next;
    },
  };
}
