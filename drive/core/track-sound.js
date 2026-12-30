// 道岔與平交道用同一方向的線路里程。這裡只看兩次取樣之間的移動，不補播跳站跨過的道岔。
export function overTurnout(turnouts, was, m) {
  return was != null && m > was && m - was < 40 && turnouts.some(x => x.m > was && x.m <= m);
}

// 最近的平交道在聽者前方幾公尺，負的是已經過去。輕軌路口只有號誌。
export function nearestCrossing(crossings, m, system) {
  let near = null;
  if (system !== 'sight') for (const c of crossings ?? []) if (Math.abs(c.m - m) < Math.abs(near ?? 300)) near = c.m - m;
  return near;
}

// 車頭通過、乘客座位通過會相差好幾秒。方向別站表的里程一律沿路線增加。
// 換鏡頭、走到別節車廂或視角平移，都不能讓一次移動掃過整排道岔。
export function listenerAt(track, system, head, behind, last) {
  const m = head - behind;
  const continuous = last?.id === track.id && Math.abs(last.behind - behind) < .5 && head > last.head;
  return { id: track.id, head, m, behind, crossing: nearestCrossing(track.crossings, m, system),
    turnout: continuous && overTurnout(track.turnouts, last.m, m) };
}
