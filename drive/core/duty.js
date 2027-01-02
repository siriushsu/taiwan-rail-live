// 挑戰：重播台鐵真的某一天。同線、對向每一班車都照那天的實際誤點跑，會車、待避、前車壓著就照那天的順序發生；
// 這班車自己那天多停、多跑的，前面的號誌也晚一樣久才開通。
// 追回誤點（catchup.js）也用這一套，只是誤點換成「現在」的。
// 逐站誤點與 30 天統計由 /api/delay-replay、/api/delay-stats 提供，源頭是 TDX 的列車動態，只到分鐘。沒有註明的數字都是遊戲設定。
import { listServices, today } from './services.js';
import { loadTrack } from './track.js';
import { createBlocks } from './signals.js';
import { byId } from '../data/vehicles.js';

const ROOT = new URL('../../', import.meta.url);
const APART = 180;                    // 紀錄推回去的表定時刻跟班表差這麼多秒以上，就不是同一班的同一站
const FASTEST = 0.75, DWELL = 20;     // 紀錄只到分鐘，相減會跑得太快：站間至少用掉表定的幾成、停站至少幾秒
const STALL = 120;                    // 比表定多停、多跑這麼多秒以上，才當成那天前面不通
const ROLL = 40;                      // 從停著到恢復原速，比一路開過去多花幾秒
export const ON_TIME = 300;           // 5 分內算準點，跟網站的準點率同一個標準
export const BACK = 30;               // 往前幾天可以選

const CLOSE = 300;                    // 前一班在幾秒內先到下一站，就當作是跟在它後面慢下來的
const LONG = [480, 1200], IDEAL = 840;   // 挑出來的一段多長（秒）
const TRY = 24, MOST = 8;             // 先挑幾班真的走一遍，最後列幾班
const BORING = [420, 900];            // 等一次、整趟總共，超過幾秒就不挑
const WEIGHT = { overtake: 3, meet: 3, train: 2, hold: 1.2 };

const plain = (name) => name.replace(/\s*[（(].*$/, '').replace(/台/g, '臺');
const other = (dirId) => dirId.replace(/-(a|b)$/, (_, d) => (d === 'a' ? '-b' : '-a'));
export const dayBefore = (date, n = 1) => new Date(Date.parse(date) - n * 864e5).toISOString().slice(0, 10);
/** 只有台鐵有逐班逐站的誤點紀錄。內灣、六家、深澳線的站沒有或太少，成追線太短 */
export const hasDuty = (dirId) => /^tra-(?!neiwan|liujia|shenao|chengzhui)/.test(dirId);

export async function api(path) {
  const res = await fetch(new URL(`api/${path}`, ROOT));
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.json();
}

// ── 那一天的紀錄 ────────────────────────────────────────
function indexed({ day, names, tr }) {
  const trains = new Map();
  for (const [no, at, min, late] of tr) {
    if (!trains.has(no)) trains.set(no, []);                // 跨夜的車分成兩段，同一個車次併在一起
    at.forEach((k, i) => trains.get(no).push({ name: plain(names[k]), t: min[i] * 60, late: late[i] * 60 }));
  }
  const ends = [...trains.values()].map((rows) => rows.at(-1).late);
  return { date: day, trains, onTime: ends.filter((x) => x <= ON_TIME).length / ends.length, count: ends.length };
}
let kept = null;                                            // 一天幾十萬字，只留最後看的那一天
export function loadDay(date) {
  if (kept?.date !== date) {
    const day = api(`delay-replay?date=${date}`).then(indexed);
    kept = { date, day };
    day.catch(() => { if (kept?.day === day) kept = null; });
  }
  return kept.day;
}
/** run.duty 是哪一天：寫日期的是那天的紀錄；追回誤點的那一份帶著 delays { 車次: 晚幾秒 }，是 sec（當天第幾秒）那一刻的 */
export const dayOf = (duty) => (duty.delays ? duty : loadDay(duty));
/** 最近有紀錄的一天：今天的要到明天早上才齊 */
export async function latest(now = today()) {
  for (let n = 1; ; n++) try { return await loadDay(dayBefore(now, n)); } catch (e) { if (n > 3) throw e; }
}

// 一班車每一站晚幾秒 [到, 開]，calls 是班表上的每一站 { name, arr, dep }。沒紀錄的站照前後兩站的時間內插，第三格是 true；對得上的站太少回 null
function lateness(calls, rows = []) {
  const by = new Map();
  for (const r of rows) by.set(r.name, [...(by.get(r.name) ?? []), r]);
  const late = calls.map(({ name, arr, dep }) => {
    const seen = (by.get(plain(name)) ?? []).filter((r) => r.t - r.late > arr - APART && r.t - r.late < dep + APART);
    if (!seen.length) return null;
    const last = seen.at(-1), left = dep - arr <= 60 || last.t - last.late > (arr + dep) / 2;   // 只看到它進站，開車晚多久下面再推
    return [seen[0].late, left ? last.late : null];
  });
  const known = late.flatMap((x, i) => (x ? [i] : []));
  if (known.length < Math.max(2, 0.3 * calls.length)) return null;
  // 停得久的站會把誤點吃掉一些，但不會比後面那筆紀錄還準
  known.forEach((k, n) => {
    const [came, left] = late[k], { arr, dep } = calls[k];
    if (left === null) late[k][1] = Math.min(came, Math.max(late[known[n + 1]]?.[0] ?? 0, came + arr + DWELL - dep, 0));
  });
  return late.map((x, i) => {
    if (x) return x;
    const a = known.findLast((k) => k < i), b = known.find((k) => k > i);
    if (a === undefined) return [late[b][0], late[b][0], true];
    if (b === undefined) return [late[a][1], late[a][1], true];
    const at = (t) => late[a][1] + (late[b][0] - late[a][1]) * (t - calls[a].dep) / Math.max(1, calls[b].arr - calls[a].dep);
    return [at(calls[i].arr), at(calls[i].dep), true];
  });
}

const callsOf = ({ legs }) => [{ name: legs[0].from, arr: legs[0].dep, dep: legs[0].dep }, ...legs.map((l, i) => ({ name: l.to, arr: l.arr, dep: legs[i + 1]?.dep ?? l.arr }))];
/** 把那一天的誤點套到班次上：每段多一個 real [開, 到]。沒有紀錄的照班表跑；班表是借來的，沒有紀錄的加班車（extra）就是那天沒開 */
export const actual = (day, services, dirId) => (day.delays ? nowadays(day, services, dirId) : sided(services.filter((s) => !s.extra || day.trains.has(s.no)).map((s) => {
  const late = lateness(callsOf(s), day.trains.get(s.no));
  if (!late) return s;
  let free = -Infinity;                                     // 最早什麼時候能開
  return { ...s, recorded: true, legs: s.legs.map((l, i) => {
    const dep = Math.round(Math.max(l.dep + late[i][1], free)), arr = Math.round(Math.max(l.arr + late[i + 1][0], dep + FASTEST * (l.arr - l.dep)));
    free = arr + (l.stops ? Math.min(DWELL, (s.legs[i + 1]?.dep ?? l.arr) - l.arr) : 0);
    return { ...l, real: [dep, arr], seen: late[i + 1][0], guess: !!late[i + 1][2] };   // seen：那天到這一站晚幾秒；guess：這一站沒有紀錄，是推算的
  }) };
}), dirId));

// 現在的誤點只知道晚多久，不知道之後追不追得回來：每一站都晚一樣多，之後停得久的站才扣掉；已經開過的站不扣，現在晚的就是扣完剩下的。準點的也寫上時刻，快車慢車的先後才排得出來
const EASE = 60;                      // 停站至少留幾秒，比這更久的拿去補誤點
const lists = new WeakMap();          // 同一份誤點、同一條線算一次就好
function nowadays({ delays, sec }, services, dirId) {
  if (!lists.has(delays)) lists.set(delays, new Map());
  const done = lists.get(delays);
  if (!done.has(dirId)) done.set(dirId, sided(services.map((s) => {
    let late = delays[s.no] ?? 0;
    return { ...s, legs: s.legs.map((l, i) => {
      const before = s.legs[i - 1];
      if (before?.stops && l.dep + late > sec) late = Math.min(late, Math.max(0, late + EASE - (l.dep - before.arr)));
      return { ...l, real: [l.dep + late, l.arr + late] };
    }) };
  }), dirId));
  return done.get(dirId);
}

// 內插出來的時刻，快車會在兩站中間超過慢車。改成慢車早一點，在停得下又讓得開的站等它過去
const AFTER = 60;                     // 快車過了幾秒，慢車才開
const time = (l) => l.real ?? [l.dep, l.arr];
function sided(services, dirId) {
  const list = services.map((s) => ({ ...s, legs: [...s.legs] })), rows = [], open = new Set();
  for (const s of list) s.legs.forEach((l, i) => { if (l.dirId === dirId) (rows[l.legIndex] ??= []).push({ s, i }); });
  // 讓得開的站：班表上這個方向本來就有車在那裡待避
  rows.forEach((row, k) => {
    const came = new Map((rows[k - 1] ?? []).map(({ s, i }) => [s, s.legs[i].arr])), dep = ({ s, i }) => s.legs[i].dep;
    if (row.some((a) => row.some((b) => came.get(a.s) < came.get(b.s) && dep(a) > dep(b)))) open.add(k);
  });
  for (let round = 0, moved = true; moved && round < 5; round++) {
    moved = false;
    for (const row of rows) for (const a of row ?? []) for (const b of row) {
      const { legs } = a.s, [mine, theirs] = [time(legs[a.i]), time(b.s.legs[b.i])];
      if (!(mine[0] < theirs[0] && mine[1] > theirs[1])) continue;
      const fast = (i) => { const l = b.s.legs.find((q) => q.dirId === dirId && q.legIndex === legs[i]?.legIndex); return l && time(l); };
      let at = null;
      for (let i = a.i; legs[i]?.dirId === dirId && fast(i); i--) {
        if (!legs[i - 1] || legs[i - 1].stops) { at ??= i; if (open.has(legs[i].legIndex)) { at = i; break; } }
        if (legs[i - 1]?.real && !legs[i - 1].guess && legs[i - 1].real[1] < fast(i - 1)?.[1]) break;   // 紀錄上它先到這一站，不會是在更前面讓的
      }
      if (at === null) continue;
      moved = true;
      for (let i = at, free = 0; i < legs.length; i++) {
        const l = legs[i], [d, r] = time(l), o = i <= a.i ? fast(i) : [-Infinity, -Infinity];
        const dep = Math.max(d, free, o[0] + AFTER), arr = Math.max(r, dep + FASTEST * (l.arr - l.dep), o[1] + AFTER);
        if (i > a.i && dep === d && arr === r) break;
        legs[i] = { ...l, real: [dep, arr], ...(l.guess && { seen: arr - l.arr }) };
        free = arr + (l.stops ? Math.min(DWELL, (legs[i + 1]?.dep ?? l.arr) - l.arr) : 0);
      }
    }
  }
  return list;
}

/** 車窗外的列車也照那天跑，services 是 actual() 給的：(車次, 每一站 [站名, 到, 開]) → 那天的 [到, 開]。照班表跑的回 null，那天沒開的回 false */
export const timesOf = (day, services) => (no, stops) => {
  const legs = services.find((s) => s.no === String(no))?.legs;
  if (!legs && !day.delays && !day.trains.has(String(no))) return false;
  if (!legs?.some((l) => l.real)) return null;
  const late = new Map(callsOf({ legs }).map(({ name, arr, dep }, i) => {
    const came = legs[i - 1] ? time(legs[i - 1])[1] : -Infinity, gone = legs[i] ? time(legs[i])[0] : came;
    return [plain(name), [(legs[i - 1] ? came : gone) - arr, gone - dep]];
  }));
  let last = late.values().next().value;
  return stops.map(([name, arr, dep]) => {
    last = late.get(plain(name)) ?? [last[1], last[1]];     // 不在這條線上的站，照上一站晚多久
    return [arr + last[0], dep + last[1]];
  });
};

// 自己那班車那天多停、多跑的：到什麼時候才能開、最早什麼時候到得了下一站。who：那時緊跟在誰後面
const stalled = (me, all) => ({ ...me, legs: me.legs.map((l, i) => {
  const before = me.legs[i - 1], stay = before ? l.real[0] - before.real[1] - (l.dep - before.arr) : 0, run = l.arr - l.dep, more = l.real[1] - l.real[0] - run;
  if (stay < STALL && more < STALL) return l;
  const arrives = (s) => s.legs.find((q) => q.dirId === l.dirId && q.legIndex === l.legIndex)?.real?.[1] ?? -Infinity;
  const front = all.reduce((a, s) => (s.id !== me.id && arrives(s) < l.real[1] && arrives(s) > (a ? arrives(a) : l.real[1] - CLOSE) ? s : a), null);
  return { ...l, stall: { dep: stay >= STALL ? l.real[0] - 5 : 0, arr: more >= STALL ? l.real[1] - ROLL : 0, run, who: front?.no ?? null } };
}) });

// ── 挑班次 ──────────────────────────────────────────────
// 每一站遇到什麼、有多難。只看時刻先估一遍，挑出來的再真的走一遍
function rough(dirId, mine, theirs, track) {
  const n = track.legs.length;
  // 每一站幾點開、幾點到，對向車也照本線的站序數
  const grid = (list, id, back) => list.map((s) => {
    const dep = [], arr = [];
    for (const l of s.legs) if (l.dirId === id) { const [a, b] = l.real ?? [l.dep, l.arr], k = back ? n - l.legIndex : l.legIndex; dep[k] = a; arr[back ? k - 1 : k + 1] = b; }
    return { id: s.id, dep, arr };
  });
  mine = grid(mine, dirId);
  theirs = grid(theirs, other(dirId), true);
  return (me) => {
    const { dep } = mine.find((x) => x.id === me.id), sums = [];
    for (const { legIndex: k, stall } of me.legs.filter((l) => l.dirId === dirId)) {
      let sum = stall ? WEIGHT.hold : 0;
      for (const o of mine) if (o.dep[k] < dep[k]) sum += o.dep[k - 1] > dep[k - 1] ? WEIGHT.overtake : dep[k] - o.dep[k] < 240 ? 0.5 * WEIGHT.train : 0;
      if (track.legs[k].tracks === 1) for (const o of theirs) if (o.arr[k] > dep[k] - 300 && o.arr[k] < dep[k] + 60) sum += WEIGHT.meet;
      sums[k] = sum;
    }
    return sums;
  };
}
// 一班車在這條線上停得到的兩站之間，8 到 20 分鐘裡最有事的一段
function busiest(legs, weights, prev) {
  let best = null;
  for (let a = 0; a < legs.length; a++) {
    const before = a ? legs[a - 1] : prev;                  // prev：從別條線開過來的那一段
    if (before && !before.stops) continue;
    let sum = Math.min(1.5, Math.max(0, legs[a].real[0] - legs[a].dep) / 200);
    for (let b = a; b < legs.length; b++) {
      if (b > a || legs[a].stall?.arr) sum += weights[legs[b].legIndex];
      const took = legs[b].arr - legs[a].dep;
      if (took > LONG[1]) break;
      const score = sum - Math.abs(took - IDEAL) / 600;
      if (legs[b].stops && took >= LONG[0] && !(best?.score >= score)) best = { a, b, score };
    }
  }
  return best;
}

/** 還是同一件事：待避完跟在同一班後面，或那天多停的尾巴接在被別班擋住後面 */
const same = (red) => (was) => was.who === red.who && was.who !== null || was.why === red.why && was.who === red.who || red.why === 'hold' && red.left < 90;

// 照班表的速度走一遍，記下在哪一站、被誰、擋了多久。跟真的開是同一套號誌。
// quick(l)：這一段改用幾秒開完；part：從半路開始 { f 走了幾成, sec 已經開了幾秒 }。times 是每一段幾點到
export function rehearse(track, blocks, legs, begin, { quick = null, part = null } = {}) {
  const times = [], waits = [], stays = [], at = (l, end) => track.at(l.legIndex, end ? track.legs[l.legIndex].stopB : track.legs[l.legIndex].stopA), STEP = 5;
  let t = begin - 15, m = at(legs[0]), k = 0, free = begin, stand = [], stood = [];
  if (part) { t = free = begin + part.sec; m += part.f * (at(legs[0], true) - m); }
  for (let n = 0; k < legs.length && n < 1500; n++) {
    const l = legs[k], a = at(l), b = at(l, true), red = blocks.update(t, m).find((x) => x.kmh === 0 && x.m > m && x.why !== 'end' && !x.usual);
    const speed = (b - a) / (quick ? quick(l) : Math.max(30, (l.arr - l.dep) * (t > l.dep + 60 ? 0.92 : 1))), next = m + speed * STEP;
    const shut = red?.m < b && red.m - m < (m === a ? 400 : speed * STEP + 40);   // 下一站停車點後面的那架，到站再說
    // 停在月台上，前面擋著的是誰、擋多久：照班表本來就要停久一點讓車的，也在這裡
    if (m === a && shut) { const last = stood.at(-1); if (last && last.who === red.who) last.sec += STEP; else stood.push({ why: red.why, who: red.who, leg: k, sec: STEP }); }
    if (t >= free && shut) {
      let held = stand.findLast(same(red));
      if (!held) { held = { why: red.why, who: red.who, sec: 0, leg: k, near: m === a }; stand.push(held); waits.push(held); }
      held.sec += STEP;
    } else if (t >= free) { m = next; stand = []; stays.push(...stood); stood = []; }
    t += STEP;
    if (m < b) continue;
    m = b;
    times.push(t);
    if (++k < legs.length) { m = at(legs[k]); free = l.stops ? Math.max(legs[k].dep, t + 30) : t; }
  }
  return k < legs.length ? null : { waits: waits.filter((w) => w.sec >= 10), end: t, times, stays };
}

const pause = () => new Promise((done) => setTimeout(done));

/** 這條線那一天最有事的幾班：[{ service, from, to, span, begin, waits, late, sec }]，難的在前。open(車款) 是玩家手上有沒有 */
export async function listDuties({ dirId, date, open = () => true }) {
  const day = await loadDay(date), ids = [dirId, other(dirId)];
  const [mine, theirs] = await Promise.all(ids.map((id) => listServices({ dirId: id, date }).then((list) => actual(day, list, id), () => [])));
  const seen = mine.filter((s) => s.recorded), weigh = rough(dirId, mine, theirs, await loadTrack(dirId));
  const picks = seen.filter((s) => open(s.vehicleId)).map((x) => {
    const s = stalled(x, mine), legs = s.legs.filter((l) => l.dirId === dirId);
    return { s, legs, best: busiest(legs, weigh(s), s.legs[s.legs.indexOf(legs[0]) - 1]) };
  }).filter((x) => x.best).sort((x, y) => y.best.score - x.best.score).slice(0, TRY);

  const out = [];
  for (const { s, legs, best: { a, b } } of picks) {
    const part = legs.slice(a, b + 1), vehicle = byId(s.vehicleId), line = await loadTrack(dirId, { vehicle });
    const here = Object.assign(Object.create(line), { signals: line.signalsFrom(line.at(part[0].legIndex, line.legs[part[0].legIndex].stopA)) });
    const begin = Math.max(part[0].dep, part[0].real[0]);
    const walk = rehearse(here, createBlocks(here, mine, { opposite: theirs, run: { serviceId: s.id, duty: date, legs: part }, lengthM: vehicle.lengthM }), part, begin);
    await pause();                                          // 手機上要算一兩秒，中間讓畫面喘口氣
    if (!walk || walk.waits.some((w) => w.sec > BORING[0]) || walk.waits.reduce((sum, w) => sum + w.sec, 0) > BORING[1]) continue;
    // 同一種狀況第二次起只算一半，花樣多的排前面
    const count = {}, score = walk.waits.reduce((sum, w) => sum + (WEIGHT[w.why] + Math.min(1, w.sec / 180)) / 2 ** (count[w.why] = (count[w.why] ?? -1) + 1), Math.min(1.5, (begin - part[0].dep) / 200));
    out.push({ service: s, from: part[0].legIndex, to: part.at(-1).legIndex + 1, span: part.length, ends: [part[0].from, part.at(-1).to], begin, late: begin - part[0].dep, waits: walk.waits, sec: walk.end - begin, score });
  }
  const busy = out.filter((x) => x.waits.length);           // 一路順的，沒有別的可挑才列
  return { day, list: (busy.length > 2 ? busy : out).sort((x, y) => y.score - x.score).slice(0, MOST), all: seen.length };
}

/** 往下開：同一班車從 from 站再開八分鐘以上，到停得到的站。沒有下一段回 null */
export function onwards(service, dirId, from) {
  const legs = service.legs.filter((l) => l.dirId === dirId && l.legIndex >= from), first = legs[0];
  const last = first && (legs.find((l) => l.stops && l.arr - first.dep >= LONG[0]) ?? legs.findLast((l) => l.stops));
  return last ? { fromStop: from, toStop: last.legIndex + 1, span: legs.indexOf(last) + 1 } : null;
}

// ── 開車時的紀錄 ────────────────────────────────────────
/** 這趟在紅燈前等過幾次。update 每格叫一次，剛停下來等回 'wait'、開通了回 'clear' */
export function createLog(list = []) {
  let stand = [], was = null;                               // stand：這一次停下來等過的
  return { list, update(snap) {
    const { red, t, leg } = snap, dt = was === null ? 0 : t - was;
    was = t;
    const waiting = red && Math.abs(snap.v) < 0.1 && (snap.doors === 'closed' || t >= (snap.due.dep ?? Infinity));
    if (!waiting) {
      if (red && Math.abs(snap.v) < 0.1) return null;         // 門又開了，等的還是同一個紅燈
      const clear = stand.length && !red && Math.abs(snap.v) < 0.1;
      stand = [];
      return clear ? 'clear' : null;
    }
    const again = stand.findLast(same(red));
    let held = again;
    if (!held) {
      const still = leg.span - snap.toStop < 100, there = snap.toStop < 20;   // 還沒離開月台、已經停在下一站
      list.push(held = { why: red.why, who: red.who, sec: 0, at: still ? leg.from : leg.to, short: !still && !there });
      stand.push(held);
    }
    held.sec += dt;
    return again ? null : 'wait';
  } };
}

// ── 這班車平常準不準 ────────────────────────────────────
/** 近 30 天：p 準點率 %、a 平均晚幾分、m 最多晚幾分、d 有紀錄的天數。看的是終點前最後一次回報。沒有紀錄回 undefined */
export const usual = (no) => api('delay-stats').then(({ trains }) => trains[no]);

/** 最近七天每天到 name 這一站晚幾秒，近的在前。沒有紀錄的 late 是 null，推算的 guess 是 true */
export async function lately({ no, dirId, date }, name, now = today()) {
  const service = (await listServices({ dirId, date })).find((s) => s.no === no), calls = callsOf(service), k = calls.findIndex((c) => c.name === name);
  const days = await Promise.all(Array.from({ length: 8 }, (_, i) => api(`delay-replay?date=${dayBefore(now, i + 1)}`).catch(() => null)));
  return days.filter(Boolean).slice(0, 7).map((x) => {
    const at = lateness(calls, indexed(x).trains.get(no))?.[k];
    return { date: x.day, late: at?.[0] ?? null, guess: !!at?.[2] };
  });
}
