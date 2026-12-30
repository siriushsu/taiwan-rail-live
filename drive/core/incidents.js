// 突發狀況：臨時慢行、車門夾到東西。開車前照機率排好，耽誤的時間不算司機的。機率與長度都是遊戲設定。
const SLOW = { hsr: [160, 3000, 1500], metro: [40, 300, 250], agt: [30, 250, 200], tram: [15, 120, 100], forest: [15, 200, 200] };   // 速限、長度、離前後站至少多遠（公尺）
const RAIL = [45, 500, 400];
const CHANCE = { slow: 0.12, jam: 0.04 };
const APART = 6;             // 兩段慢行至少隔幾個站間
const LOSS = 2.26;           // 減速再加速回來多花的時間：速差平方 × (1/0.6＋1/0.35)/2 ÷ 原來的速度

/** 慢行一次大約多花幾秒：m 是慢行長度加車長。寬一點算，到站時追回來的會收掉 */
export const toll = ({ m, usual, kmh }) => { const drop = (usual - kmh) / 3.6; return 10 + 1.5 * (m * 3.6 * (1 / kmh - 1 / usual) + LOSS * drop * drop * 3.6 / usual); };

/** 直接把慢行疊到 lines 的速限上。回傳 { slow: [{ leg, a, b, kmh, why, cost }], jam: Set(從哪一段的起站關門時夾到) } */
export function disrupt({ run, lines, vehicle, rain = 0, roll = Math.random }) {
  const [kmh, size, clear] = SLOW[vehicle.kind] ?? RAIL, slow = [], jam = new Set();
  run.legs.forEach((leg, k) => {
    if (run.legs[k - 1]?.stops !== false && roll() < CHANCE.jam) jam.add(k);
    if (roll() >= CHANCE.slow || k - (slow.at(-1)?.leg ?? -APART) < APART) return;
    const line = lines.find((x) => k >= x.first && k <= x.last), { stopA, stopB } = line.track.legs[leg.legIndex], room = stopB - stopA - 2 * clear - size;
    if (room < 0) return;
    const a = line.track.at(leg.legIndex, stopA + clear + roll() * room), b = a + size;
    const usual = Math.min(line.track.limit(a), line.track.limit(b), vehicle.vmaxKmh);
    if (usual < kmh + 15) return;
    const indoors = line.track.tunnel(a), why = !indoors && rain > 0.5 && roll() < 0.7 ? 'rain' : ['track', 'check', 'wind'][Math.floor(roll() * (indoors ? 2 : 3))];
    slow.push({ leg: k, a, b, kmh, why, cost: toll({ m: size + vehicle.lengthM, usual, kmh }) });
  });
  lay(slow, lines);
  return { slow, jam };
}

/** 任務裡要慢慢過的地方，也當成慢行：速限牌、建議速度與提示都照它。沒有這種目標就回 undefined */
export function requested({ mission, run, lines, vehicle }) {
  const slow = [];
  run.legs.forEach((leg, k) => {
    const line = lines.find((x) => k >= x.first && k <= x.last), { stopA, stopB } = line.track.legs[leg.legIndex], at = (s) => line.track.at(leg.legIndex, s);
    for (const g of mission.goals) {
      const z = g.k === 'zone' && g.kmh ? g.zone : null, spot = g.k === 'slow' && line.track.spots.find((x) => x.id === g.spot);
      const [a, b] = g.k === 'max' ? [at(stopA), at(stopB)] : z?.from === leg.from ? z.s.map(at) : z?.to === leg.to ? [at(stopB - z.left), at(stopB)] : spot && spot.m > at(stopA) && spot.m < at(stopB) ? [spot.m - 60, spot.m + 60] : [];
      if (a === undefined) continue;
      const usual = Math.min(vehicle.vmaxKmh, Math.max(...Array.from({ length: 21 }, (_, i) => line.track.limit(a + (b - a) * i / 20))));   // 這一段原本最快開多少
      slow.push({ leg: k, a, b, kmh: g.kmh, why: g.k === 'max' ? 'all' : 'task', cost: usual > g.kmh ? toll({ m: b - a + vehicle.lengthM, usual, kmh: g.kmh }) : 0 });
    }
  });
  lay(slow, lines);
  return slow.length ? { slow, jam: new Set() } : undefined;
}

/** 中斷後接著開：save() 存下來的照原樣鋪回去 */
export const save = (it) => it && { slow: it.slow, jam: [...it.jam] };
export function restore(it, lines) {
  if (!it) return undefined;
  lay(it.slow, lines);
  return { slow: it.slow, jam: new Set(it.jam) };
}

export function lay(slow, lines) {
  for (const line of new Set(lines)) {
    const zones = slow.filter((z) => z.leg >= line.first && z.leg <= line.last), { track } = line;
    if (zones.length) line.track = Object.assign(Object.create(track), { limit: (m) => zones.reduce((v, z) => (m >= z.a && m < z.b ? Math.min(v, z.kmh) : v), track.limit(m)) });
  }
}
