// 進度紀錄，存在本機。有通行證的人另外存進帳號（link，連線在 core/account.js）。
import { blend } from './cloud.js';
import { lastDrive, LEVELS } from './recommend.js';
import { gradeOf } from './score.js';
import { earned, halted, status, topped } from './unlock.js';

export const KEY = 'railisland.drive.progress';
export const VERSION = 1;

const num = (x) => typeof x === 'number' && Number.isFinite(x) && x >= 0;
const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const empty = () => ({ v: VERSION, legs: {}, vehicles: {}, tasks: {}, greets: {}, cars: {}, totalM: 0, runs: 0 });
// 每個模式自己的紀錄：{ 情境: { 路線方向或名稱: 一筆 } }
const scenes = (x) => Object.fromEntries(Object.entries(x).filter(([, e]) => obj(e)).map(([k, e]) => [k, Object.fromEntries(Object.entries(e).filter(([, one]) => obj(one)))]));
const OLD = ['railisland.drive.free', 'railisland.drive.catchup'];   // 2027-01 以前這些分開存，也不進帳號
const legKey = (dirId, from, to) => `${dirId}|${from}>${to}`;

function clean(raw) {
  const out = empty();
  let dropped = false;
  if (num(raw.totalM)) out.totalM = raw.totalM; else dropped = true;
  if (num(raw.runs)) out.runs = raw.runs; else dropped = true;
  for (const [field, ok] of [['legs', (e) => num(e.score) && typeof e.dirId === 'string'], ['vehicles', (e) => num(e.runs) && num(e.m)], ['tasks', (e) => num(e.points)],
    ['greets', (e) => num(e.n) && typeof e.kind === 'string'], ['cars', num]]) {
    if (['tasks', 'greets', 'cars'].includes(field) && raw[field] === undefined) continue;   // 舊紀錄沒有這幾欄
    if (!obj(raw[field])) { dropped = true; continue; }
    for (const [k, e] of Object.entries(raw[field])) {
      if ((obj(e) || field === 'cars') && ok(e)) out[field][k] = e; else dropped = true;
    }
  }
  const last = raw.lastDrive;
  if (obj(last) && LEVELS.includes(last.assist) && ['vehicleId', 'dirId', 'from', 'to'].every(k => typeof last[k] === 'string') &&
      typeof last.retry === 'boolean' && [0, 1, 2].includes(last.steady)) out.lastDrive = last;
  if (obj(raw.free)) out.free = scenes(raw.free);
  // 存進過帳號才有：是誰的、這台裝置的代號、裡面有多少是從別台加進來的
  if (typeof raw.cloud?.uid === 'string' && typeof raw.cloud.device === 'string') out.cloud = raw.cloud;
  return { data: out, dropped };
}

export function createProgress({ storage, now = Date.now } = {}) {
  let store = storage, data = empty(), recovered = false, readonly = false, seen = null;
  try { store ??= globalThis.localStorage; } catch { store = null; }

  function save() {
    if (readonly || !store) return false;
    const raw = JSON.stringify(data);
    try { store.setItem(KEY, raw); seen = raw; return true; } catch { return false; }
  }
  // 選單與行駛各有一份，也可能開著兩個分頁：每次先看存檔有沒有變，才不會拿舊的蓋掉新的
  function sync() {
    let raw = null;
    try { raw = store.getItem(KEY); } catch { store = null; }
    if (!raw || raw === seen) return;
    seen = raw;
    let parsed = null, broken = false;
    try { parsed = JSON.parse(raw); } catch { /* 走復原 */ }
    readonly = obj(parsed) && parsed.v > VERSION;          // 較新版本寫的，不蓋掉
    if (readonly) return;
    if (obj(parsed) && parsed.v === VERSION) ({ data, dropped: broken } = clean(parsed)); else broken = true;
    if (broken) { recovered = true; try { store.setItem(`${KEY}.bad`, raw); } catch { /* 備份失敗不擋遊戲 */ } }
    if (adopt() | award().length | broken) save();         // 以前就達成的車，讀進來時補發
  }
  // 條件做到的車記下來，之後數字變了也不收回。回傳這次才拿到的
  function award() {
    const got = earned(data).filter((id) => !(id in data.cars));
    for (const id of got) data.cars[id] = now();
    return got;
  }
  // 存檔裡還沒有模式的紀錄，就把以前分開存的收進來。舊的留著：還開著舊版的分頁存檔時會把這一欄丟掉，要能再收一次
  function adopt() {
    if (data.free) return false;
    const [free, back] = OLD.map((k) => { try { const x = JSON.parse(store.getItem(k)); return x?.v === 1 ? x : null; } catch { return null; } });
    if (!free && !back) return false;
    const { sec, even, runs, last } = back ?? {};
    data.free = scenes({ ...free, ...(back && { catchup: { sum: { sec, even, runs }, last: last && { ...last, at: Date.parse(last.date) } } }) });
    return true;
  }
  sync();
  if (adopt()) save();                                     // 一趟都還沒開完的人沒有存檔

  // result 來自 score.result()；meta: { vehicleId, dirId }。關掉速限開的（result.loose）：停過的站、公里、趟數照算，評等不列入紀錄，也不算拿過優
  function record(result, meta = {}) {
    sync();
    const fresh = [];
    for (const s of result?.stops ?? []) {
      const dirId = s.dirId ?? meta.dirId;
      if (!dirId || !s.complete || result.failed || (s.stops && s.error === null)) continue;
      const k = legKey(dirId, s.from, s.to);
      const old = data.legs[k], best = !old || !result.loose && (!!old.loose || s.points > (old.points ?? 0));
      // 停過、拿過優就一直算，換成分數更高的那次也不收回
      data.legs[k] = {
        ...(best ? {
          dirId, score: s.total, points: result.loose ? 0 : s.points, grade: s.grade, error: s.error, late: s.late,
          length: s.length, assist: result.assist, vehicleId: meta.vehicleId ?? null, at: now(), ...(result.loose && { loose: true }),
        } : old), halt: halted(s) || !!old && halted(old), you: !result.loose && topped(s) || !!old && topped(old),
      };
      if (best) fresh.push(k);
    }
    // 至少停好一站才算一趟，公里照加
    const m = num(result?.distance) ? result.distance : 0, run = +(result?.stops ?? []).some((s) => s.stops && s.complete && s.error !== null);
    data.totalM += m;
    data.runs += run;
    if (run) data.lastDrive = lastDrive(result, meta.vehicleId, data.lastDrive);
    if (meta.vehicleId) {
      const e = data.vehicles[meta.vehicleId] ?? { runs: 0, m: 0 };
      data.vehicles[meta.vehicleId] = { runs: e.runs + run, m: e.m + m };
    }
    if (meta.taskId && result.mission) {
      const e = { won: result.mission.state === 'won', score: result.total, grade: result.grade, points: result.points, at: now() }, old = data.tasks[meta.taskId];
      // 今日任務與本週挑戰另外留差最少秒的一次：gap 差幾秒（0.01 秒）、n 停幾站
      const closer = /^(daily|weekly) /.test(meta.taskId) && num(result.gap) && !(old?.gap <= result.gap), { gap, n } = closer ? { gap: result.gap, n: result.stops.filter((s) => s.stops).length } : old ?? {};
      data.tasks[meta.taskId] = { ...(!old || e.won > old.won || (e.won === old.won && e.points > old.points) ? e : old), ...(num(gap) && { gap, n }) };
    }
    // 招呼簿：同一個地方累計次數，first 是第一次打到招呼的時間
    for (const g of result?.greet?.list ?? []) {
      if (g.id[0] === 'r') continue;                       // 沒有名字的路邊不收
      const e = data.greets[g.id];
      data.greets[g.id] = { kind: g.kind, name: g.name, dirId: e?.dirId ?? meta.dirId ?? null, n: (e?.n ?? 0) + 1, first: e?.first ?? now() };
    }
    // 這趟達成的車：本來就能開的（車庫有）另外放 reached
    const { open } = status({ data: () => data }), cars = award();
    save();
    return { newBest: fresh, newCars: cars.filter((id) => !open(id)), reached: cars.filter((id) => open(id)) };
  }

  // 跟帳號 uid 的雲端紀錄併在一起，回傳要寫回雲端的列。存檔是別的帳號的就先收到旁邊，換成這個人的；沒認過帳號的直接歸他
  function link(uid, items) {
    sync();
    if (readonly || !store) return null;
    const last = data.cloud?.uid, shelf = (id) => `${KEY}:uid:${id}`;
    if (last && last !== uid) {
      try { store.setItem(shelf(last), JSON.stringify(data)); } catch { return null; }   // 收不下就不換，免得弄丟
      let kept = null;
      try { kept = JSON.parse(store.getItem(shelf(uid))); } catch { /* 沒有就從頭 */ }
      data = obj(kept) && kept.v === VERSION ? clean(kept).data : empty();
      for (const k of OLD) store.removeItem(k);            // 上一個人的已經收進他那份，別讓下一個人又收一次
    }
    data.cloud ??= { uid, device: Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('') };
    const all = blend(data, items, now());
    data = clean(all.data).data;
    award();
    save();
    return all;
  }

  function setFree(scene, key, value) {
    sync();
    data.free = { ...data.free, [scene]: { ...data.free?.[scene], [key]: value } };
    return save();
  }

  // totalLegs 給這條線的站間數（track.legs.length）
  function line(dirId, totalLegs) {
    const xs = Object.values(data.legs).filter((e) => e.dirId === dirId), kept = xs.filter((e) => !e.loose);
    const score = kept.length ? Math.round(kept.reduce((p, e) => p + e.score, 0) / kept.length * 10) / 10 : null;
    return {
      done: xs.length, total: totalLegs ?? null,
      ratio: totalLegs > 0 ? Math.min(1, xs.length / totalLegs) : null,
      score, grade: score === null ? null : gradeOf(score),
    };
  }

  // 今日任務連續達成幾天；今天還沒開就從昨天算
  function streak(date) {
    const day = (n) => `daily ${new Date(Date.parse(date) - n * 864e5).toISOString().slice(0, 10)}`;
    let n = data.tasks[day(0)]?.won ? 0 : 1, count = 0;
    while (data.tasks[day(n++)]?.won) count++;
    return count;
  }

  const latest = (read) => (...args) => { sync(); return read(...args); };
  return {
    record, link, setFree, line: latest(line), streak: latest(streak),
    task: latest((id) => data.tasks[id] ?? null),
    best: latest((dirId, from, to) => data.legs[legKey(dirId, from, to)] ?? null),
    vehicles: latest(() => ({ ...data.vehicles })),
    greets: latest(() => ({ ...data.greets })),
    free: latest(() => JSON.parse(JSON.stringify(data.free ?? {}))),
    totals: latest(() => ({ km: data.totalM / 1000, runs: data.runs, legs: Object.keys(data.legs).length })),
    data: latest(() => JSON.parse(JSON.stringify(data))),
    reset() { data = empty(); readonly = false; save(); },
    recovered, version: VERSION,
  };
}
