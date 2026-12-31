// 哪些車能開、每組做到哪裡、接下來開什麼。數字都從進度紀錄算。
import { VEHICLES, byId, lineStatus } from '../data/vehicles.js';
import { GROUPS } from '../data/unlocks.js';
import SPOTS from '../data/spot_legs.js';
import { boot, inApp } from './app.js';

const GARAGE = 'railisland.drive.garage';                  // 車庫已入庫的車：網站由 train-garage.js 寫，App 開頁時給
const SHORT = 3;                                           // 選單挑好路線先開幾站
const LONG = 15;                                           // 建議的一趟超過幾公里就嫌太長
const LOCKED = new Set(GROUPS.flatMap((g) => g.cars.map(([, id]) => id)));
const FIRST_LOCO = 'express';                              // 一開始沒有機車頭，第一台（E200）在這一組

const lineOf = (dirId) => dirId.replace(/-[ab]$/, '');
// 公里只算哪些車：台鐵的車、台鐵的機車頭
const WHICH = { km: (v) => v?.system === 'tra', loco: (v) => v?.system === 'tra' && !!v.loco };
/** 這一段停過車、拿過優。舊紀錄沒有 halt、you 兩欄，從留下來的那次看 */
export const halted = (e) => e.halt ?? e.error !== null;
export const topped = (e) => e.you ?? e.grade === 'you';

const legs = (data, on = /./) => Object.entries(data.legs).filter(([, e]) => on.test(lineOf(e.dirId)) && halted(e));
// 停過的站：同一站兩個方向只算一次
const stations = (data, on) => new Set(legs(data, on).map(([k]) => k.slice(k.indexOf('>') + 1)));
const lines = (data, on) => new Set(legs(data, on).map(([, e]) => lineOf(e.dirId)));
const km = (data, ok) => Math.floor(Object.entries(data.vehicles).reduce((sum, [id, e]) => sum + (ok(byId(id)) ? e.m : 0), 0) / 100) / 10;

const COUNT = {
  runs: (data) => data.runs,
  stops: (data, on) => stations(data, on).size,
  lines: (data, on) => lines(data, on).size,
  km: (data) => km(data, WHICH.km),
  loco: (data) => km(data, WHICH.loco),
  you: (data) => Object.values(data.legs).filter(topped).length,
  greets: (data) => Object.keys(data.greets).length,
  daily: (data) => Object.entries(data.tasks).filter(([id, e]) => id.startsWith('daily ') && e.won).length,
};
const have = (data, g, on = g.on) => COUNT[g.count](data, on);

/** 照現在的紀錄，條件已經做到的車 */
export const earned = (data) => GROUPS.flatMap((g) => g.cars.filter(([need, , on]) => have(data, g, on) >= need).map(([, id]) => id));

function garage() {
  if (inApp) return boot.garage ?? [];
  try { const ids = JSON.parse(localStorage.getItem(GARAGE)); return Array.isArray(ids) ? ids : []; } catch { return []; }
}
// 今日任務一天只能過一次，今天過了就要等明天
function minutes(left, { id, min }, data) {
  if (id !== 'daily') return left * min;
  const today = new Date(Date.now() + 288e5).toISOString().slice(0, 10);
  return (left - !data.tasks[`daily ${today}`]?.won) * 1440 + min;
}

let pass = false;
/** 有通行證：全部直接能開。靠玩拿到的車照樣記，通行證到期也留著 */
export const openAll = (on) => { pass = on; };

/** order：還沒拿到的車，最快拿得到的在前；near 是第一款 */
export function status(progress) {
  const data = progress.data(), mine = new Set([...Object.keys(data.cars), ...garage()]);
  const open = (id) => pass || !LOCKED.has(id) || mine.has(id), pulls = VEHICLES.some((v) => WHICH.loco(v) && open(v.id));
  const near = [], groups = GROUPS.map((g) => {
    const cars = g.cars.map(([need, id, on]) => ({ id, need, have: have(data, g, on), got: id in data.cars }));
    const left = (c) => Math.ceil(c.need - c.have);
    // 手上還沒有機車頭，要用機車頭開的那一組排到最後，也就不會先提示它
    for (const c of cars) if (!open(c.id)) near.push({ id: c.id, left: left(c), group: g.id, wait: minutes(left(c), g, data) * (1 + left(c) / c.need) + (g.count === 'loco' && !pulls ? 1e5 : 0) });
    const next = cars.filter((c) => !c.got).sort((a, b) => left(a) - left(b))[0];
    return { id: g.id, have: (next ?? cars.at(-1)).have, cars, next: next ? { id: next.id, need: next.need, left: left(next) } : null };
  });
  const [first] = near.sort((a, b) => a.wait - b.wait);    // 時間差不多就挑開到一半的，才會接著他正在玩的那個系統
  return { open, owned: VEHICLES.filter((v) => open(v.id)).length, total: VEHICLES.length, groups, order: near.map((c) => c.id), near: first ? { id: first.id, left: first.left, group: first.group } : null };
}

/**
 * 要拿到這一組的某一款（id，沒給就是下一款），接下來開什麼：花的時間裡新增最多的那一段，配一款手上有的車，回 { dirId, fromStop, vehicleId }。
 * 任何一段都算就回 'quick'，今日任務回 'daily'。
 */
export function suggest(groupId, progress, { lines: all, id }) {
  const data = progress.data(), { open, groups } = status(progress), group = GROUPS.find((g) => g.id === groupId);
  const next = id ?? groups.find((g) => g.id === groupId).next?.id, on = group.cars.find(([, car]) => car === next)?.[2] ?? group.on;
  const mine = VEHICLES.filter((v) => open(v.id) && (WHICH[group.count]?.(v) ?? true));
  if (group.count === 'daily') return 'daily';
  if (!mine.length) return suggest(FIRST_LOCO, progress, { lines: all });
  const seen = stations(data, on), been = lines(data, on), greeted = Object.values(data.greets).filter((g) => g.dirId).map((g) => lineOf(g.dirId));
  const done = (l) => data.legs[`${l.dirId}|${l.from}>${l.to}`], here = (dir) => on.test(lineOf(dir.id));
  const far = (dir, hops, length) => Math.min(length, LONG) / (1 + hops.filter(done).length / hops.length);   // 開過的路段往後排
  const gain = {
    stops: (dir, hops) => here(dir) && hops.filter((l) => !seen.has(l.to)).length,
    lines: (dir) => here(dir) && !been.has(lineOf(dir.id)),
    km: far, loco: far,
    you: (dir, hops) => hops.filter((l) => !done(l) || !topped(done(l))).length,
    // 打過招呼的路段不再算，同一條線打過越多越往後排
    greets: (dir, hops, length, from) => hops.reduce((sum, l, i) => sum + (done(l) ? 0 : SPOTS[dir.id]?.[0]?.[from + i] ?? 0), 0) / (1 + greeted.filter((l) => l === lineOf(dir.id)).length),
  }[group.count];
  let best = null;
  for (const dir of gain ? all.flatMap((l) => l.dirs) : []) {
    // 真的在這條線跑的車優先，再來是還在跑的車、開得最少的車，剛拿到的就會先輪到
    const rank = (v) => ({ real: 3, allowed: 1 }[lineStatus(v, dir.id)] ?? 0) + (v.active !== false), runs = (v) => data.vehicles[v.id]?.runs ?? 0;
    const car = mine.filter((v) => lineStatus(v, dir.id)).sort((a, b) => rank(b) - rank(a) || runs(a) - runs(b))[0];
    for (let fromStop = 0; car && fromStop < dir.stations.length - 1; fromStop += SHORT) {
      const at = dir.stations.slice(fromStop, fromStop + SHORT + 1), hops = at.slice(1).map((st, i) => ({ dirId: dir.id, from: at[i].name, to: st.name })), length = Math.abs(at.at(-1).s - at[0].s) / 1000;
      const rate = gain(dir, hops, length, fromStop) / (length * (/^(afr|tsc)-/.test(dir.id) ? 2.5 : 1) + hops.length + 2);   // 林鐵、糖鐵開得慢；加 2 是挑車與看成績，太短的一趟不划算
      if (rate > (best?.rate ?? 0)) best = { dirId: dir.id, fromStop, vehicleId: car.id, rate };
    }
  }
  return best ? { dirId: best.dirId, fromStop: best.fromStop, vehicleId: best.vehicleId } : 'quick';
}
