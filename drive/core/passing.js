// 台鐵：同方向的車在一站超過另一班，本車這一站走哪一股。慢的進側線等，快的從正線過。股道在 ride/tra/runtime/trip/passing-tracks.mjs。
// 不知道車次時，開車時刻差不到這麼多秒的，就是本車頂替的那一班。快車常在慢車開車前一分鐘內才過，所以到得晚又走得早的不算（跟車窗頁 runtime/modules/drive/scene.js 同一個條件）
const SAME = 100, inside = (o, m) => o.arr - m.arr > 60 && m.dep - o.dep > 20;
const twin = (o, m) => o && Math.abs(o.dep - m.dep) < SAME && !inside(o, m) && !inside(m, o);

/** 這條線每一站的 [站序, 走哪一股]。挑戰照那天實際的時刻。legs 是本車在這條線上依序開的每一段，services 是同方向的其他班次。wait 等別人過、main 從別人旁邊過、null 都不是 */
export function tracksOf(legs, services, no) {
  const stand = (list) => { const at = new Map(); list.forEach((l) => { const [dep, arr] = l.real ?? [l.dep, l.arr]; at.set(l.legIndex, { ...at.get(l.legIndex), dep }); at.set(l.legIndex + 1, { arr }); }); return at; };
  const mine = stand(legs), own = no && services.some((s) => String(s.no) === String(no)), out = new Map([...mine.keys()].map((k) => [k, null]));
  for (const s of services) {
    const its = stand(s.legs.filter((l) => l.dirId === legs[0].dirId));
    if (own ? String(s.no) === String(no) : [...mine].some(([k, m]) => m.dep !== undefined && twin(its.get(k), m))) continue;
    for (const [k, m] of mine) {
      const o = its.get(k); if (m.arr === undefined || m.dep === undefined || o?.arr === undefined || o.dep === undefined) continue;
      if (o.arr > m.arr && o.dep < m.dep) out.set(k, 'wait');
      else if (o.arr < m.arr && o.dep > m.dep && !out.get(k)) out.set(k, 'main');
    }
  }
  return out;
}
