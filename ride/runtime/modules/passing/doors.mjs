// 開列車：對向車、旁邊的車停在月台時開關門。有停靠這一站的才開，通過的、只是在等會車的不開。
// 幾點到、幾點開照班表；遊戲裡被號誌擋著不能走的（core/signals.js 的 shut 是 false），門就一直開著。
const WAIT = 2, TAKE = 3, SHUT = 5, LEAST = 10;            // 停妥幾秒開門、開關各幾秒、開走前幾秒關門、停不到幾秒不算有停靠
const ROOM = 6.5;                                          // 兩股軌道的中心隔這麼遠，中間才放得下月台
const APART = 3;                                           // 比這還近的是它自己那一股（備用股道畫的位置跟它停的差一點），不是另一股

/** 這一格門開多少（0～1）。tr.t.st 是班次，每列 [站, 到, 開, 有沒有停]；p 是它現在的位置；told 是遊戲說的：true 在關門、false 還不能走、null 只是停著等，不開門 */
export function opening(tr, p, now, told) {
  const [, arr, dep, how] = tr.t.st[p.k];
  if (!p.dwell || told === null || !(how ?? dep - arr >= LEAST)) { tr.gate = null; return 0; }
  const fresh = tr.gate === undefined;                     // 一看到它就已經停著了：門早就開了
  if (tr.gate?.at !== p.at) tr.gate = { at: p.at, since: fresh ? -Infinity : now, last: now, open: 0 };
  const g = tr.gate, to = now - g.since >= WAIT && !(told ?? dep - now < SHUT) ? 1 : 0, step = (now - g.last) / TAKE;
  g.last = now;
  return g.open = fresh ? to : Math.min(1, Math.max(0, g.open + Math.min(step, Math.max(-step, to - g.open))));
}

/** 月台在這班車的哪一邊：從車指過去的方向 [x, z]。at 是車停的地方，s 是那裡在本車的里程 */
export function deck(trip, s, at) {
  const c = trip.style.crossSection(s), x = at.x - c.x, z = at.z - c.z, far = Math.hypot(x, z) || 1, n = [x / far, z / far];
  const rails = [0, ...(trip.style.neighbors(s, c) || []).filter((q) => !(Math.abs(q.y - at.y) > 2.5)).map((q) => (q.x - c.x) * n[0] + (q.z - c.z) * n[1]),
    ...(trip.yardRails1221?.(s, c) || []).map((q) => q.delta * (n[0] * c.cs - n[1] * c.sn))];
  const gap = (way) => Math.min(...rails.map((d) => (d - far) * way).filter((d) => d > APART)), inner = gap(-1), outer = gap(1);
  const toward = inner >= ROOM || inner > outer;           // 跟本車之間隔著月台；不然它的月台在另一邊
  return toward ? [-n[0], -n[1]] : n;
}

/** 交給車身（near.mjs 的 gate）：門開多少、月台在哪個方向。cars 是擺好位置的每一節 */
export function doorsOf(trip, tr, p, now, cars, told) {
  const open = opening(tr, p, now, told), car = open > 0 && !tr.gate.way && cars.find((c) => c.object.visible)?.object;
  if (car) { const e = car.matrix.elements; tr.gate.way = deck(trip, car.userData.rail[0], { x: e[12], y: e[13], z: e[14] }); }
  return { open, way: tr.gate?.way };
}
