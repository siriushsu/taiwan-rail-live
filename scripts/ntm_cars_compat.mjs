// 淡海輕軌官網改過資料格式（2026-12-29 04:48 第一次錄到就已經是新的）：原本是逐站倒數 gpsData，現在是逐車 cars。
// 這裡轉回 gpsData，網頁與已上架的 App（都讀 gpsData，見 ntm-live-model.js 的 rows）不必改就能用。
// cars 一列＝一台車：color green＝V 線（崁頂）、blue＝VB 線（漁人碼頭），direction up＝往外、down＝往紅樹林，
// station＝下一站（已停在站上就是那一站），time＝到那一站還要幾秒，stale＝這一輪沒回報、沿用 last_seen_ts 那時的值。
// gpsData 六格＝往外共線段／V 分岔段／VB 分岔段，往內 V 分岔段／VB 分岔段／共線段；每格是「站碼 → 下一班」。
import '../ntm-live-model.js';

const { ROUTES, DWELL, run } = globalThis.NtmLiveModel;
const TRUNK = 9; // V01～V09 兩線共用
const LINE = { green: 'V', blue: 'VB' }, DIR = { up: 1, down: -1 };

export function danhaiCompat(src, atSec) {
  if (!src || Array.isArray(src.gpsData) || !Array.isArray(src.cars)) return src; // 官網改回舊格式就原樣放行
  const cars = [];
  for (const c of src.cars) {
    const line = LINE[c && c.color], dir = DIR[c && c.direction];
    const si = line && dir ? ROUTES[line].codes.indexOf(c.station) : -1;
    if (si < 0 || c.time == null || !(Number(c.time) >= 0)) continue;
    const late = c.stale && Number(c.last_seen_ts) > 0 ? Math.max(0, atSec - Number(c.last_seen_ts)) : 0;
    cars.push({ line, dir, si, no: String(c.carNum || ''), time: Math.max(0, Math.round(Number(c.time) - late)),
      leave: /^\d\d:\d\d$/.test(c.drivingTime) ? c.drivingTime : '-' });
  }
  // 端點可能停著好幾台：先開的排前面；其餘以先到的為準。
  cars.sort((a, b) => a.time - b.time || (a.leave < b.leave ? -1 : a.leave > b.leave ? 1 : 0));
  const atOrigin = c => c.si === (c.dir > 0 ? 0 : ROUTES[c.line].codes.length - 1);
  const origins = cars.filter(atOrigin).sort((a, b) => (a.leave === '-') - (b.leave === '-') || (a.leave < b.leave ? -1 : 1));
  const ordered = [...origins, ...cars.filter(c => !atOrigin(c))];
  // 某線某方向最早到某站的秒數：從每台行駛中的車往前推（站間標準秒＋停站）。還沒從端點開出的不推，留給班表。
  const first = (line, dir, si) => {
    let best = null;
    for (const c of ordered) {
      if (c.line !== line || c.dir !== dir || dir * (si - c.si) < 0 || (atOrigin(c) && c.si !== si)) continue;
      let sec = c.time;
      for (let p = c.si; p !== si; p += dir) sec += DWELL + run(line, p, p + dir);
      if (best == null || sec < best) best = sec;
    }
    return best;
  };
  const gpsData = [{}, {}, {}, {}, {}, {}];
  for (const dir of [1, -1]) for (const line of ['V', 'VB']) ROUTES[line].codes.forEach((code, si) => {
    const trunk = si < TRUNK, cell = gpsData[trunk ? (dir > 0 ? 0 : 5) : line === 'V' ? (dir > 0 ? 1 : 3) : (dir > 0 ? 2 : 4)];
    if (cell[code]) return; // 共線段兩線同一格，V 那一輪已經一起填好
    const v = trunk || line === 'V' ? first('V', dir, si) : null, vb = trunk || line === 'VB' ? first('VB', dir, si) : null;
    const car = ordered.find(c => c.dir === dir && c.si === si && (trunk || c.line === line));
    const next = car ? car.line : v != null && (vb == null || v <= vb) ? 'V' : vb != null ? 'VB' : null;
    if (!next) return;
    const time = car ? car.time : next === 'V' ? v : vb, routeId = ROUTES[next].route;
    cell[code] = { carNum: car ? car.no : '', drivingTime: car ? car.leave : '-', routeId, timeRouteId: routeId, time,
      time3: !trunk ? -1 : next === 'V' ? time : v == null ? -1 : v, time4: !trunk ? -1 : next === 'VB' ? time : vb == null ? -1 : vb };
  });
  return { gpsData, updated_at: src.updated_at };
}
