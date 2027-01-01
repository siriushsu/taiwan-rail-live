// 班次與運行計畫。班次在執行時讀地圖用的同一份 data/，官方班表更新後這裡不必重產。
//
//   listServices({ dirId, date }) → 這一天在這個方向開的班次，依本線發車時刻排序
//   buildRun(config)              → 把選單的設定排成逐站間的運行計畫
//
// 時刻一律是當日 0 點起的秒，跨夜會超過 86400。
// leg：dep 從 from 站開車、arr 到 to 站；stops=false 的站只通過。
import { byId, withConsist } from '../data/vehicles.js';
import { vehicleOf } from './consist.js';
import { createTrain, curveDrag } from './physics.js';
import { loadTrack } from './track.js';
import { createBlocks } from './signals.js';
import { loadHalts, usualHalts } from './halts.js';
import { pace as loosely, route as roam } from './roam.js';

const ROOT = new URL('../../', import.meta.url);

// ── 遊戲設定（沒有官方出處） ─────────────────────────────
// 排時刻用的開法：全出力、軔機用六成五（跟煞車導引同一條線）、整段再寬 3%、起步與對標另加 4 秒
const DRIVER = { power: 1, steam: 0.7, brake: 0.65, margin: 1.03, settle: 4 };   // 蒸汽全開會空轉
// 沒有公布時刻的路線：照車速排個順序就開，畫面不寫幾點、不說早晚，成績也不算準點
export const untimed = dirId => /^tsc-huwei/.test(dirId);
const DWELL = { tra: 30, thsr: 60, afr: 60, tsc: 60 };   // 最短停站秒：晚了就縮到這麼短，自由行駛也停這麼久
const METRO_DWELL = 20;
const TURN = 60;                                // 林鐵分道換向秒
// 捷運輕軌兩站之間沒有官方秒數時，用這個速度（km/h）估
const CRUISE = { 'krtc-C': 50, krtc: 80, tymc: 90, tmrt: 70, ntdlrt: 50, ntalrt: 50, sanying: 70, 'mrt-BR': 70, mrt: 80 };
// 班表沒寫車型的線，給一款代表車
const FLEET = {
  'mrt-BR': 'wenhu', 'mrt-R': 'c381', 'mrt-G': 'c381', 'mrt-BL': 'c321', 'mrt-Y': 'y100', mrt: 'c371',
  'krtc-C': 'caf', krtc: 'kaohsiung', tymc: 'airportlocal', tmrt: 'taichung', ntdlrt: 'danhai', ntalrt: 'ankeng',
  sanying: 'sanying', thsr: '700t', afr: 'dl45', 'tsc-suantou': 'tscdiema', 'tsc-huwei': 'tscdiema', 'tsc-wushulin': 'tscdiema', 'tsc-xinying': 'tscvictory', tsc: 'tschitachi', tra: 'emu800',
};
const EXPRESS = 'airportexpress';
// 這幾個系統的官方資料只到發車的幾點幾分，連站間行駛秒數都沒有：到站時刻是估的
const MINUTES = ['krtc', 'tymc', 'ntdlrt', 'ntalrt'];

const TYPES = {
  emu3000: ['自強 3000', 'Tze-Chiang 3000', '自強号 3000', '쯔창호 3000'],
  temu2000: ['普悠瑪', 'Puyuma', '普悠瑪号', '푸유마'],
  temu1000: ['太魯閣', 'Taroko', '太魯閣号', '타이루거'],
  自強: ['自強', 'Tze-Chiang', '自強号', '쯔창호'],
  莒光: ['莒光', 'Chu-Kuang', '莒光号', '쥐광호'],
  區間快: ['區間快', 'Local Express', '区間快車', '구간쾌속'],
  區間車: ['區間車', 'Local', '区間車', '구간열차'],
  專車: ['專開列車', 'Charter', '団体専用列車', '전세 열차'],
  star: ['環島之星', 'Formosa Star', '環島之星', '포모사 스타'],
  'blue-train': ['藍皮解憂號', 'Breezy Blue', '藍皮解憂号', '브리지 블루'],
  haifeng: ['海風號', 'Haifeng', '海風号', '하이펑호'],
  shanlan: ['山嵐號', 'Shanlan', '山嵐号', '산란호'],
  高鐵: ['高鐵', 'THSR', '高鉄', '고속철도'],
  直達車: ['直達車', 'Express', '直達列車', '급행열차'],
  普通車: ['普通車', 'Commuter', '普通列車', '보통열차'],
  阿里山號: ['阿里山號', 'Alishan Express', '阿里山号', '아리산호'],
  神木線: ['神木線', 'Sacred Tree Line', '神木線', '선무선'],
  沼平線: ['沼平線', 'Zhaoping Line', '沼平線', '자오핑선'],
  祝山線: ['祝山觀日列車', 'Zhushan Sunrise Train', '祝山日の出列車', '주산 일출 열차'],
  五分車: ['五分車', 'Sugar train', '五分車', '사탕수수 열차'],
};

// ── 讀檔 ─────────────────────────────────────────────
async function text(path) {
  const res = await fetch(new URL(path, ROOT));
  if (!res.ok) throw new Error(`${path} ${res.status}`);
  return res.text();
}
const json = async path => JSON.parse(await text(path));

// 每份班表只留最後查的那一天，原檔讀完就放掉：手機的記憶體要留給車窗
const kept = new Map();
function keep(key, day, make) {
  if (kept.get(key)?.day !== day) {
    const value = make();
    kept.set(key, { day, value });
    value.catch(() => kept.delete(key));
  }
  return kept.get(key).value;
}

const systemOf = dirId => dirId.slice(0, dirId.indexOf('-'));
const byLine = (table, dirId) => table[dirId.replace(/-[ab]$/, '')] ?? table[systemOf(dirId)];
const sum = list => list.reduce((a, b) => a + b, 0);

// 車窗的路線目錄（站序、站名、里程），加上「相鄰兩站是哪條線的第幾段」
export const network = () => keep('network', '', async () => {
  const dirs = new Map(), edges = new Map();
  for (const path of ['ride/runtime', 'ride/tra/runtime', 'ride/all/runtime']) {
    const file = await text(`${path}/catalog.js`);
    for (const dir of JSON.parse(file.slice(file.indexOf('['), file.lastIndexOf(']') + 1))) {
      dirs.set(dir.id, { ...dir, home: path });
      dir.stations.slice(1).forEach((s, i) =>
        edges.set(`${systemOf(dir.id)}|${dir.stations[i].name}|${s.name}`, { dirId: dir.id, legIndex: i }));
    }
  }
  return { dirs, edges };
});
/** 車窗那條線的平面線形：[東, 北, 高, 里程]，里程跟目錄裡的站點同一把尺 */
export async function pathOf(dirId) {
  const file = await text(`${(await network()).dirs.get(dirId).home}/lines/${dirId}.js`);
  return JSON.parse(file.slice(file.indexOf('['), file.lastIndexOf(']') + 1));
}

// ── 日期 ─────────────────────────────────────────────
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
const weekday = date => new Date(`${date}T00:00:00Z`).getUTCDay();

// 班表沒有這一天時跟地圖一樣：借同一個星期幾裡最近的一天
function nearestDay(days, date) {
  const gap = d => Math.abs(Date.parse(d) - Date.parse(date)) + (weekday(d) === weekday(date) ? 0 : 1e12);
  return days.reduce((a, b) => (gap(b) < gap(a) ? b : a));
}

// ── 時刻表 → 逐站間 ─────────────────────────────────────
const ALIAS = { 左營: '左營(舊城)', 新城: '新城 (太魯閣)', '臺北-環島': '臺北' };
const known = (system, name) => (system === 'tra' && ALIAS[name]) || name;

// 台鐵、林鐵：每一站都有時刻，用相鄰站名查是哪條線，換線就接下去。車窗沒有的站間整班不列
export function byNames({ edges }, system, stops) {
  const legs = [];
  for (let i = 1; i < stops.length; i++) {
    const from = known(system, stops[i - 1].name), to = known(system, stops[i].name);
    const edge = edges.get(`${system}|${from}|${to}`);
    if (!edge) return null;
    legs.push({ ...edge, from, to, stops: stops[i].stop, dep: stops[i - 1].depSec, arr: stops[i].arrSec });
  }
  return legs;
}

// 高鐵、捷運、輕軌：只給停靠站，中間補上通過站，通過時刻照距離分
function byIndex(dir, calls) {
  const st = dir.stations;
  return calls.slice(1).flatMap((b, k) => {
    const a = calls[k];
    const at = i => Math.round(a.dep + (b.arr - a.dep) * (st[i].s - st[a.i].s) / (st[b.i].s - st[a.i].s));
    return Array.from({ length: b.i - a.i }, (_, j) => a.i + j).map(i => ({
      dirId: dir.id, legIndex: i, from: st[i].name, to: st[i + 1].name, stops: i + 1 === b.i, dep: at(i), arr: at(i + 1),
    }));
  });
}

const TRIPS = {
  async tra(date) {
    const [data, special, net] = await Promise.all([json('data/tra_schedule_dense.json'), json('data/tra_special_trains.json'), network()]);
    const named = new Map(special.namedTrains.flatMap(n => n.trainNos.map(no => [no, n.id])));
    const models = new Map(special.commuterStock.groups.flatMap(g => g.trains.map(no => [String(no), g.models[0].toLowerCase()])));
    // 借別天的班表時，加班車那天不一定有開；支線沒有逐站紀錄，查不到也留著
    const days = Object.values(data.dates), often = new Map();
    if (!data.dates[date]) for (const day of days) for (const no of new Set(day.map(k => data.trains[k].train))) often.set(no, (often.get(no) ?? 0) + 1);
    const sure = legs => !legs || legs.some(l => /^tra-(neiwan|liujia|jiji)-/.test(l.dirId));
    return data.dates[nearestDay(Object.keys(data.dates), date)].map(k => data.trains[k]).map(t => ({
      id: `tra-${t.train}`, no: t.train, ...traStock(t, named.get(t.train), models.get(t.train)), legs: byNames(net, 'tra', t.stops),
    })).map(s => (often.get(s.no) < days.length && !sure(s.legs) ? { ...s, extra: true } : s));
  },

  async afr(date) {
    const [data, sunrise, days, net] = await Promise.all([json('data/afr_schedule_dense.json'), json('drive/data/services/sunrise.json'), json('drive/data/services/sunrise-days.json'), network()]);
    const period = data.periods?.find(p => (!p.from || p.from <= date) && (!p.until || date <= p.until));
    const trip = (no, type, legs) => ({ id: `afr-${no}`, no, type: TYPES[type] ?? type, vehicleId: FLEET.afr, legs });
    const trips = (period ?? data).trains.filter(t => !t.from || t.from <= date).map(t => trip(t.train, t.typeName, byNames(net, 'afr', t.stops)));

    // 祝山線的觀日列車跟著日出開，跟地圖同一套推算：上山在日出前 72 分、下山在日出後 38 分，全程 30 分
    // 加開日（元旦）用官方公告的班次；下山不劃車次，中間幾班是推算
    const sunriseTrip = (no, side, dep, estimated) => {
      const dir = net.dirs.get(`afr-zhushan-${side}`);
      return { ...trip(no, '祝山線', byIndex(dir, [{ i: 0, dep }, { i: dir.stations.length - 1, arr: dep + 1800 }])), estimated };
    };
    const special = days[date], sec = hm => hm.split(':').reduce((sum, x) => sum * 60 + Number(x), 0) * 60;
    if (special) {
      return [...trips, ...special.up.map(([no, hm]) => sunriseTrip(no, 'a', sec(hm), false)),
        ...special.down.map(hm => ({ ...sunriseTrip(`ZS${hm.replace(':', '')}`, 'b', sec(hm), !special.official.includes(hm)), no: '' }))];
    }
    const [, month, day] = date.split('-').map(Number);
    const [h, m] = sunrise[Math.min(5, Math.floor((day - 1) / 5))][month - 1].split(':').map(Number);
    for (const [no, side, shift] of [['97', 'a', -72], ['98', 'b', 38]]) {
      trips.push(sunriseTrip(no, side, Math.round((h * 60 + m + shift) / 5) * 300, true));
    }
    return trips;
  },

  // 糖鐵只有假日有班，沒有官方車次。沒開進車窗的園區整班不列
  async tsc(date) {
    const [data, net] = await Promise.all([json('data/tsc_schedule_dense.json'), network()]);
    return data.dates[nearestDay(Object.keys(data.dates), date)].map(k => data.trains[k])
      .map(t => { const legs = byNames(net, 'tsc', t.stops); return { id: `tsc-${t.train}`, no: '', type: TYPES[t.typeName] ?? t.typeName, vehicleId: legs ? byLine(FLEET, legs[0].dirId) : FLEET.tsc, legs }; });
  },

  // 指定日期 → 今天 → 隨站附的快照，跟地圖同一套退路
  async thsr(date) {
    const data = await json(`api/thsr-schedule?date=${date}`).catch(() => json('api/thsr-schedule')).catch(() => json('data/thsr_schedule_dense.json'));
    const { dirs } = await network(), ways = [dirs.get('thsr-main-a'), dirs.get('thsr-main-b')];
    const trains = data.dates ? data.dates[nearestDay(Object.keys(data.dates), date)].map(k => data.trains[k]) : data.trains;
    return trains.map(t => {
      const no = String(Number(t.train)), at = (dir, s) => dir.stations.findIndex(x => x.name === s.name);
      const dir = ways.find(d => at(d, t.stops[0]) < at(d, t.stops[1])) ?? ways[0];
      const calls = t.stops.map(s => ({ i: at(dir, s), arr: s.arrSec, dep: s.depSec }));
      return { id: `thsr-${no}`, no, type: TYPES.高鐵, vehicleId: FLEET.thsr, legs: calls.every(c => c.i >= 0) ? byIndex(dir, calls) : null };
    });
  },
};

// 沒有電車線的支線，各取離開幹線後的第一站來認
const DIESEL = ['大華', '海科館', '源泉', '上員'];
function traStock(t, name, model) {
  const car = t.carName, is = (vehicleId, type) => ({ vehicleId, type: TYPES[type] });
  if (name === 'blue-train') return is('blue', name);
  if (name === 'haifeng' || name === 'shanlan') return is(name, name);
  if (name === 'star') return is('e500', name);
  if (/3000|110K/.test(car)) return is('emu3000', 'emu3000');
  if (/普,/.test(car)) return is('temu2000', 'temu2000');
  if (/太,/.test(car)) return is('temu1000', 'temu1000');
  if (/PP/.test(car)) return is('e1000', '自強');
  if (/D31/.test(car)) return is('dr3100', '自強');
  if (/莒光/.test(car)) return is('e200', '莒光');
  if (/自強/.test(car)) return is('emu3000', '自強');   // 專開列車，班表沒寫車型
  const diesel = t.stops.some(s => DIESEL.includes(s.name));
  return is(diesel ? 'dr1000' : model ?? FLEET.tra, TYPES[t.typeName] ? t.typeName : '專車');
}

/** 對向來的那班車是哪一款，讀不到車型的線給代表車。car 是班表寫的車種 */
export const stockOf = (sys, car, dirId) => byId(sys === 'tra' ? traStock({ carName: car ?? '', stops: [] }).vehicleId : byLine(FLEET, dirId));

// 捷運、輕軌：官方只有各站發車的「幾點幾分」。到站＝發車＋站間行駛；分鐘捨去後擠在一起的，
// 往後順延幾十秒，停站縮到最短追回來。
async function metro(dir, date) {
  const [, system, lineId, side] = /^([a-z]+)-(.+)-([ab])$/.exec(dir.id), file = system === 'mrt' ? 'trtc' : system;
  const [times, shapes, holidays] = await Promise.all([json(`data/${file}_times.json`), json(`data/${file}.json`), json('data/tw_daytype.json')]);
  const table = times.lines[lineId], line = shapes.lines.find(l => l.id === lineId), n = line.stations.length;
  const last = dir.stations.length - 1;
  if (n - 1 + !!line.loop !== last) return [];   // 站數對不上：車窗還沒跟上新站

  const usual = { 1: table.holiday ?? table.days[0], 2: table.days[1] }[holidays[date]] ?? table.days[weekday(date)];
  const day = table.sets[table.dates?.[date]] ? table.dates[date] : usual;
  const runs = dir.stations.slice(1).map((s, i) =>
    (!MINUTES.includes(system) && line.segs[side === 'a' ? i : last - 1 - i].run) || coast(s.s - dir.stations[i].s, byLine(CRUISE, dir.id) / 3.6));

  return (table.sets[day] ?? []).flatMap((row, r) => {
    const idx = row.filter((_, j) => j % 2 === 0), sec = row.filter((_, j) => j % 2);
    const up = line.loop ? (idx[1] - idx[0] + n) % n === 1 : idx[1] > idx[0];
    if (up !== (side === 'a')) return [];
    // b 向站序倒著數；環線頭尾同站，車窗多算一站
    const first = up ? idx[0] : (last - idx[0]) % n;
    const at = k => (line.loop ? first + k : up ? idx[k] : last - idx[k]);
    let leave = sec[0];
    const calls = [{ i: first, dep: leave }];
    for (let k = 1; k < idx.length; k++) {
      const arr = Math.round(leave + sum(runs.slice(at(k - 1), at(k))));
      leave = Math.max(sec[k], arr + METRO_DWELL);
      calls.push({ i: at(k), arr: k < idx.length - 1 ? arr : Math.max(sec[k], arr), dep: leave });
    }
    const kind = table.kinds?.[day]?.[r];
    return [{
      id: `${dir.id}-${r}`, no: '', type: { 1: TYPES.普通車, 2: TYPES.直達車 }[kind] ?? '',
      vehicleId: kind === '2' ? EXPRESS : byLine(FLEET, dir.id), estimated: !!table.estimated, legs: byIndex(dir, calls),
    }];
  });
}
// 只知道距離時估的站間秒數：加速、等速、減速
const coast = (m, v) => { const k = v * (1 / 0.9 + 1 / 0.8); return m > v * k / 2 ? m / v + k / 2 : Math.sqrt(2 * m * k / v); };

const plainDir = dirId => dirId.replace(/-tymc-express$/, '');

export async function listServices({ dirId, date }) {
  const id = plainDir(dirId), system = systemOf(id), day = date || today(), dir = (await network()).dirs.get(id);
  if (!dir) return [];
  const trips = await (TRIPS[system] ? keep(system, day, () => TRIPS[system](day)) : keep(id, day, () => metro(dir, day)));
  return trips.flatMap(trip => {
    const { legs } = trip, first = legs?.findIndex(l => l.dirId === id) ?? -1;
    if (first < 0) return [];
    let last = first;
    while (legs[last + 1]?.dirId === id) last++;
    // 上下車挑有停的站；整條線都不停就從線頭到線尾
    let a = first, b = last;
    while (a <= last && a && !legs[a - 1].stops) a++;
    if (a > last) a = first;
    while (b > a && !legs[b].stops) b--;
    if (!legs[b].stops) b = last;
    return [{
      ...trip, dirId: id, from: legs[0].from, to: legs.at(-1).to,
      fromStop: legs[a].legIndex, toStop: legs[b].legIndex + 1, dep: legs[a].dep, arr: legs[b].arr,
    }];
  }).sort((x, y) => x.dep - y.dep);
}

/** 這班車在這條線上能上車開的停靠站（站序），原本的起點在內 */
export const startsOf = ({ legs, fromStop }, dirId) => legs.filter((l, i) => l.dirId === dirId && (l.legIndex === fromStop || l.legIndex > fromStop && legs[i - 1]?.stops)).map(l => l.legIndex);

// ── 跑得到的時間 ────────────────────────────────────────
// 拿遊戲的物理量這輛車：平直軌道上每 1 m/s 一格，加得起來多少、軔得下來多少（m/s²）
const paces = new Map();
function paceOf(vehicle) {
  const key = `${vehicle.id}|${vehicle.consistId ?? ''}`;
  if (!paces.has(key)) {
    const train = createTrain(vehicle), top = vehicle.vmaxKmh / 3.6, dt = 0.1;
    const measure = (from, input, done) => {
      const gain = [], time = [];
      let v = train.reset(from).v;
      for (let t = 0; t < 900 && !done(v); t += dt) {
        const next = train.step(dt, input, {}).v, k = Math.floor(v);
        gain[k] = (gain[k] ?? 0) + next - v;
        time[k] = (time[k] ?? 0) + dt;
        v = next;
      }
      return Array.from(gain, (g, k) => Math.abs(g ?? 0) / (time[k] ?? 1));
    };
    paces.set(key, {
      up: measure(0, { power: DRIVER.power }, v => v >= top),
      // 自動空氣軔機的把手前段就有力，推到五成五已是六成五的煞車
      down: measure(top * 1.15, { brake: /auto|steam/.test(vehicle.brake.type) ? 0.55 : DRIVER.brake }, v => v <= 0),   // 從更快開始，量的是軔力建立之後
    });
  }
  return paces.get(key);
}

// 一個站間切成約 10 公尺一格：速限（整列都離開才解除）與坡度、曲線的拖累
function cellsOf(track, legIndex, vehicle) {
  const { stopA, stopB } = track.legs[legIndex], from = track.at(legIndex, stopA);
  const n = Math.ceil((stopB - stopA) / 10), ds = (stopB - stopA) / n;
  const back = Math.ceil(vehicle.lengthM / ds);
  const limits = Array.from({ length: back + n }, (_, k) => track.limit(Math.max(0, from + (k - back) * ds)));
  return Array.from({ length: n }, (_, k) => {
    const m = from + k * ds, tail = Math.max(0, m - vehicle.lengthM), grade = track.grade(tail, m + ds), bend = track.curvature(tail, m + ds);
    return {
      ds, grade, bend, limit: Math.min(vehicle.vmaxKmh, ...limits.slice(k, k + back + 1)) / 3.6,
      drag: 9.81 * grade / 1000 + curveDrag(vehicle) * Math.abs(bend),
    };
  });
}

// 長上坡：蒸汽看鍋爐還剩多少汽、越爬越慢，柴油機車要好幾秒才出全力。照排好的速度真的跑一遍，跑不到的地方改用跑出來的
function climb(cells, v, train, rest) {
  const { state } = train, boiler = state.steam?.boiler, power = state.steam ? DRIVER.steam : DRIVER.power, dt = 0.1;
  train.reset();
  if (state.steam) state.steam.boiler = boiler;   // 上一站剩下的，停站時再補
  for (let t = 0; t < rest; t += dt) train.step(dt, { brake: 1 });
  let end = 0;
  cells.forEach(({ ds, grade, bend }, i) => {
    const env = { grade: () => grade, curvature: () => bend }, goal = v[i + 1];
    end += ds;
    for (let t = 0; state.s < end && t < 30; t += dt) train.step(dt, { power: power * Math.min(1, Math.max(0, 1 + 2 * (goal - state.v))), brake: state.v > goal + 0.7 ? DRIVER.brake : 0 }, env);
    v[i + 1] = Math.min(goal, Math.max(1, state.v));
  });
}

// 從停到停：由前往後加速，再由後往前煞車。回傳每個站間 [開到每一格的結尾是第幾秒, …]
function drive(legs, { up, down }, train, rest) {
  const cells = legs.flat(), n = cells.length, v = new Float64Array(n + 1);
  cells.forEach((c, i) => {
    const a = train ? Infinity : (up[Math.floor(v[i])] ?? 0) - c.drag;   // 有帶車子來的留給 climb 跑
    v[i + 1] = Math.min(c.limit, cells[i + 1]?.limit ?? 0, Math.sqrt(Math.max(1, v[i] ** 2 + 2 * a * c.ds)));
  });
  for (let i = n - 1; i >= 0; i--) {
    const b = Math.max(0.05, (down[Math.floor(v[i + 1])] ?? down.at(-1)) + cells[i].drag);
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * b * cells[i].ds));
  }
  if (train) climb(cells, v, train, rest);
  let i = 0;
  return legs.map(leg => {
    let t = 0;
    return leg.map(c => t += 2 * c.ds / (v[i] + v[++i]));
  });
}

// 班表排得鬆：照最快的開法，但最高只開到某個速度，剛好用掉 sec 秒。回傳那個速度（公尺每秒），排得緊就是 Infinity
function capOf(hops, ds, sec) {
  const cells = hops.flatMap((hop, h) => hop.flatMap((at, k) => at.map((t, i) => [ds[h][k], ds[h][k] / (t - (at[i - 1] ?? 0))])));
  const time = cap => sum(cells.map(([d, u]) => d / Math.min(u, cap)));
  let a = 0.5, b = Math.max(...cells.map(x => x[1]));
  if (time(b) >= sec) return Infinity;
  for (let i = 0; i < 24; i++) { const c = (a + b) / 2; if (time(c) > sec) a = c; else b = c; }
  return b;
}
const capped = (at, ds, cap) => { let t = 0; return at.map((x, i) => t += Math.max(x - (at[i - 1] ?? 0), ds / cap)); };

// 排時刻。有表定就照表定，跑不到的改用最快跑得到的時間，晚了的往後順延、靠停站與寬鬆的站間追回來。
// 自由行駛沒有表定，直接用跑得到的時間；官方只有發車分鐘的系統，中間站也一樣，趕得上發車就好。
async function retime(legs, vehicle, start) {
  const system = systemOf(legs[0].dirId), grain = system === 'tra' ? 30 : 60;   // 官方時刻的最小刻度
  const ids = [...new Set(legs.map(l => l.dirId))], loaded = await Promise.all(ids.map(id => loadTrack(id, { vehicle })));
  const steam = vehicle.kind === 'steam', forest = system === 'afr' || system === 'tsc', train = (steam || forest) && createTrain(vehicle), pace = paceOf(vehicle), cells = legs.map(l => cellsOf(loaded[ids.indexOf(l.dirId)], l.legIndex, vehicle));
  const free = legs[0].dep === undefined, margin = steam && !forest ? 1.04 : DRIVER.margin, settle = DRIVER.settle + vehicle.brake.buildS, rest = DWELL[system] ?? METRO_DWELL;
  const out = [];
  let t = start;
  for (let i = 0; i < legs.length;) {
    // 一段＝這一站開車到下一個停靠站；林鐵中途要在分道停下換向，分成幾趟跑
    let end = i;
    while (!legs[end].stops || legs[end].turn) end++;
    const hops = [[]];
    for (let j = i; j <= end; j++) { hops.at(-1).push(j); if (legs[j].turn) hops.push([]); }
    const plans = hops.map(hop => drive(hop.map(j => cells[j]), pace, train, rest)), fast = plans.map(hop => hop.map(at => at.at(-1)));
    // 林鐵下山一路壓著煞車，貼不到速限
    const way = hops.flat().flatMap(j => cells[j]), down = system === 'afr' && sum(way.map(c => c.grade * c.ds)) < -15 * sum(way.map(c => c.ds));
    const wait = (hops.length - 1) * TURN, need = sum(fast.flat()) * (down ? 1.12 : margin) + hops.length * settle;
    const next = legs[end + 1], loose = free || (next && MINUTES.includes(system));
    const run = Math.max(need, loose ? 0 : legs[end].arr - t - wait);
    // 站間的進度照「起步與煞車一樣俐落、中間開慢一點」排，跟 pace.js 叫人開的是同一種開法
    const long = hops.map(hop => hop.map(j => cells[j][0].ds)), cap = capOf(plans, long, (run - hops.length * settle) / (down ? 1.12 : margin));
    const paced = plans.map((hop, h) => hop.map((at, k) => capped(at, long[h][k], cap))), took = paced.map(hop => hop.map(at => at.at(-1))), scale = run / sum(took.flat());
    let arrive = t + wait + run;
    if (free) arrive = Math.ceil(arrive / 5) * 5;
    const leave = free || !next ? arrive + rest : Math.max(next.dep, arrive + Math.min(rest, next.dep - legs[end].arr));
    const retimed = !free && (loose ? leave - next.dep : arrive - legs[end].arr) >= grain;
    hops.forEach((hop, h) => hop.forEach((j, k) => {
      const { dep, arr } = legs[j], leg = { ...legs[j], dep: Math.round(t), fast: [0, ...plans[h][k]], plan: [0, ...paced[h][k].map(x => x / took[h][k])] };   // 等距切開。fast：最快幾秒開到每一格；plan：照時刻表該用掉幾成時間
      t += took[h][k] * scale;
      leg.arr = Math.round(j === end ? arrive : t);
      if (!free) Object.assign(leg, { official: { dep, arr }, retimed });
      out.push(leg);
      if (leg.turn) t += TURN;
    }));
    t = leave;
    i = end + 1;
  }
  return out;
}

// ── 自由行駛 ───────────────────────────────────────────
// 找最短的走法。換線只走 joins.json 列的，也就是真的有班次直通的接點
async function route(system, from, to) {
  const [{ dirs }, joins] = await Promise.all([network(), json('drive/data/services/joins.json')]);
  const leg = (dirId, i) => {
    const st = dirs.get(dirId).stations;
    return { dirId, legIndex: i, from: st[i].name, to: st[i + 1].name, m: st[i + 1].s - st[i].s, last: i + 2 === st.length };
  };
  const open = [], seen = new Set();
  const visit = (dirId, i, before) => { const l = leg(dirId, i); open.push({ l, before, m: (before?.m ?? 0) + l.m }); };
  for (const dir of dirs.values()) if (systemOf(dir.id) === system) dir.stations.slice(0, -1).forEach((s, i) => { if (s.name === from) visit(dir.id, i); });
  while (open.length) {
    const now = open.splice(open.reduce((best, x, i) => (x.m < open[best].m ? i : best), 0), 1)[0], key = `${now.l.dirId}/${now.l.legIndex}`;
    if (seen.has(key)) continue;
    seen.add(key);
    if (now.l.to === to) {
      const path = [];
      for (let x = now; x; x = x.before) path.unshift(x.l);
      return path;
    }
    if (!now.l.last) visit(now.l.dirId, now.l.legIndex + 1, now);
    for (const id of joins[key] ?? []) { const [dirId, i] = id.split('/'); visit(dirId, Number(i), now); }
  }
  throw new Error(`${from} 開不到 ${to}`);
}

async function freeLegs(config, vehicle) {
  const id = plainDir(config.dirId), system = systemOf(id), st = (await network()).dirs.get(id).stations;
  const nameOf = (stop, fallback) => (Number.isInteger(stop) ? st[stop].name : known(system, stop ?? st.at(fallback).name));
  const indexOf = stop => (Number.isInteger(stop) ? stop : st.findIndex(s => s.name === known(system, stop)));
  const a = config.fromStop == null ? 0 : indexOf(config.fromStop), b = config.toStop == null ? st.length - 1 : indexOf(config.toStop);
  const path = a >= 0 && b > a
    ? st.slice(a, b).map((s, k) => ({ dirId: id, legIndex: a + k, from: s.name, to: st[a + k + 1].name }))
    : await route(system, nameOf(config.fromStop, 0), nameOf(config.toStop, -1));

  // 這款車平常停哪些站，照線分；每站都停的是 null（halts.js）
  const [{ dirs }, book] = await Promise.all([network(), loadHalts()]), usual = {};
  for (const l of path) if (!(l.dirId in usual)) usual[l.dirId] = usualHalts(book, vehicle, l.dirId, dirs.get(l.dirId).stations);
  // stops：'all' 每站都停、'none' 中途不停、站名清單就停那幾站；沒說就照平常的停法
  const list = config.stops === 'none' ? [] : Array.isArray(config.stops) ? config.stops.map(s => known(system, s)) : null;
  const calls = l => config.stops === 'all' || (list ?? usual[l.dirId] ?? [l.to]).includes(l.to);
  return { usual, legs: path.map((l, i) => ({ dirId: l.dirId, legIndex: l.legIndex, from: l.from, to: l.to, stops: i === path.length - 1 || calls(l) })) };
}

// 林鐵本線在分道停車換向，車窗也在那裡換線；第一、二分道之間和直通的神木線是倒著開
function zigzag(legs) {
  const through = legs.some(l => /^afr-main/.test(l.dirId));
  return legs.map((l, i) => {
    const turn = i + 1 < legs.length && legs[i + 1].dirId !== l.dirId;
    return { ...l, stops: l.stops || turn, turn, reverse: /^afr-main-2/.test(l.dirId) || (through && /^afr-shenmu/.test(l.dirId)) };
  });
}

// ── 開車前要等多久紅燈 ─────────────────────────────────
// 前一班才剛開走，出發號誌要等它離開下一段才開。自由行駛就把整趟往後挪到不用等的時刻；挪不掉的挑等最短的。照班次開的不挪，只算要等多久
const LATER = 60, LATEST = 900, SHORT = 10, MOST = 900;
async function unblock(run, vehicle, fixed) {
  const [first] = run.legs, id = first.dirId, list = dirId => listServices({ dirId, date: run.date }).catch(() => []);
  if (!/^(tra|thsr|tymc)-/.test(id)) return run;   // 其他捷運的前車會自己提早開（journey.js），林鐵沒有號誌
  const [track, services, opposite] = await Promise.all([loadTrack(id, { vehicle }), list(id), list(id.replace(/-(a|b)$/, (_, d) => (d === 'a' ? '-b' : '-a')))]);
  const m = track.at(first.legIndex, track.legs[first.legIndex].stopA), here = Object.assign(Object.create(track), { signals: track.signalsFrom(m) });
  const moved = by => ({ ...run, dep: run.dep + by, arr: run.arr + by, legs: run.legs.map(l => ({ ...l, dep: l.dep + by, arr: l.arr + by })) });
  const red = next => {
    const blocks = createBlocks(here, services, { opposite, run: next, lengthM: vehicle.lengthM });
    for (let t = next.dep - 25; t < next.dep + MOST; t += 5) {
      const p = blocks.update(t, m).find(x => x.m > m && x.kmh === 0);
      if (t >= next.dep && !(p && p.why !== 'end' && p.m - m < (p.wayside ? 400 : 60))) return t - next.dep;
    }
    return MOST;
  };
  let best = null;
  for (let by = 0; by <= (fixed ? 0 : LATEST) && !(best?.wait <= SHORT); by += LATER) {
    const next = moved(by), wait = red(next);
    if (!best || wait < best.wait - SHORT) best = { wait, next };
  }
  return { ...best.next, wait: best.wait };
}

// 一直開：路線接到繞完一圈或開到底，時刻只是排個順序
async function wander(config, vehicle) {
  const [{ dirs }, joins] = await Promise.all([network(), json('drive/data/services/joins.json')]), { legs, next, lap } = roam(plainDir(config.dirId), config.fromStop ?? 0, { dirs, joins });
  return { legs: loosely(systemOf(config.dirId) === 'afr' ? zigzag(legs.map(l => ({ ...l, stops: true }))) : legs, vehicle, config.startSec), next, lap };
}

export async function buildRun(config) {
  const id = plainDir(config.dirId), { service } = config;
  const vehicle = config.mine ? vehicleOf(config.mine) : withConsist(byId(config.vehicleId) ?? byId(service?.vehicleId) ?? byId(id === config.dirId ? byLine(FLEET, id) : EXPRESS), config.consistId, id);
  if (config.free === 'roam') {
    const { legs, next, lap } = await wander(config, vehicle);
    return { mode: config.mode, date: config.date || today(), vehicleId: vehicle.id, serviceId: null, no: '', type: '', legs, dep: legs[0].dep, arr: legs.at(-1).arr, retimed: 0, wait: 0, next, lap };
  }
  let legs, usual = null;
  if (service) {
    const find = i => service.legs.findIndex(l => l.dirId === id && l.legIndex === i);
    const from = find(config.fromStop ?? service.fromStop), to = config.toStop ?? service.toStop;
    // 開到本線最後一站時接著開進下一條線，直到這班車的終點。接手的車直接說開幾段（span），跨不跨線都一樣
    const end = config.span ? from + config.span : to === service.toStop && config.through !== false ? service.legs.length : find(to - 1) + 1;
    if (from < 0 || end <= from) throw new Error('這班車不開這一段');
    legs = service.legs.slice(from, end);
    legs[legs.length - 1] = { ...legs.at(-1), stops: true };
    if (service.loose) legs = legs.map(({ dep, arr, ...leg }) => leg);
  } else ({ legs, usual } = await freeLegs(config, vehicle));
  if (systemOf(id) === 'afr') legs = zigzag(legs);
  legs = await retime(legs, vehicle, legs[0].dep ?? config.startSec);
  const run = {
    mode: config.mode, date: config.date || today(), vehicleId: vehicle.id,
    serviceId: service?.id ?? null, no: service?.no ?? '', type: service?.type ?? '',
    legs, usual, dep: legs[0].dep, arr: legs.at(-1).arr, retimed: legs.filter(l => l.retimed).length, ...(untimed(id) && { untimed: true }),
  };
  // 挑戰：從那天真的開出去的時刻開始，前面不通就在現場等
  if (config.duty) return { ...run, duty: config.duty.date, begin: Math.max(run.dep, legs[0].real[0]) };
  // 追回誤點：比時刻表晚這麼多開；前面有車就坐在車上等，才看得到在等誰
  if (config.catchup) return { ...run, duty: config.catchup, catchup: config.catchup, begin: run.dep + config.catchup.late };
  return /^(free|service)$/.test(config.mode) && !config.midway && !config.at ? unblock(run, vehicle, !!service && !config.mine && !service.special) : run;   // 自製列車的時刻是玩家自己排的，虛構的車也沒有人在等，等得久就晚一點開
}
