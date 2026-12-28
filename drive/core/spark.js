// 一格電：能量剩一格，靠滑行與停準充電，看能開幾站。能量單位 kJ（公噸 × 公尺² ／ 秒²），畫面顯示幾成。
// 耗能與回收照車子當下的牽引力、電軔算；電池多大、一站充多少是遊戲設定，照這一段省著開大約要多少來定，每條線的難度才接近。
const G = 9.81, SPIN = 1.12;                               // 車重再加輪子與馬達轉起來的份
const FULL_AT = 0.25;                                      // 開車時有幾成：一格
const START = 2;                                           // 開車時的能量，夠第一段省著開幾次
const EFF = 0.88, BACK = 0.42;                             // 牽引的效率；電軔收得回幾成
const THRIFT = 0.66;                                       // 省著開：加到最快開法的幾成就放開
const HOUSE = 0.35;                                        // 車燈、冷氣：照時刻表開完這一段，要用掉省著開的幾成
const GIVE = [0.1, 1.15], FADE = 0.87;                      // 一站充多少（下一段省著開的幾倍）：停很偏到停得剛好；時刻表上每過一分鐘剩幾成，所以一定會用完
const SPOTTED = 20;                                        // 停車分數幾分以下就只有最少的那份
const STEP = 40, FAR = 6000, AGAIN = 0.25;                 // 滑行推估：每幾公尺算一次、最遠算到哪、幾秒重算一次

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const DIESEL = /^(dmu|loco-diesel|forest)$/;
export const fuelOf = ({ kind }) => (kind === 'steam' ? 'coal' : DIESEL.test(kind) ? 'oil' : 'power');

export function createSpark({ vehicle, run, lines, emit = () => {} }) {
  const { legs } = run, mass = vehicle.massT * SPIN, regen = vehicle.brake.dynamic === 'regen';
  const lineOf = (k) => lines.find((x) => k >= x.first && k <= x.last);
  // 省著開這一段大約要多少：照最快的開法走一遍，速度封在 THRIFT，加速與上坡要出力，減速與下坡收得回一點
  const needs = legs.map(({ legIndex, fast }, k) => {
    const { track } = lineOf(k), { stopA, stopB } = track.legs[legIndex], n = fast.length - 1, ds = (stopB - stopA) / n;
    const u = Array.from({ length: n }, (_, i) => ds / Math.max(1e-3, fast[i + 1] - fast[i])), top = THRIFT * Math.max(...u);
    let v = 0, sum = 0;
    for (let i = 0; i < n; i++) {
      const next = i === n - 1 ? 0 : Math.min(top, (u[i] + u[i + 1]) / 2), at = track.at(legIndex, stopA + i * ds);
      const e = 0.5 * (next * next - v * v) + (0.02 + G / 1000 * track.grade(at, at + ds)) * ds;
      sum += e > 0 ? e / EFF : regen ? e * BACK / 2 : 0;
      v = next;
    }
    return Math.max(0, sum) * mass * (1 + HOUSE);
  }).map((x, k, all) => Math.max(x, 0.4 * mean(all)));
  const start = START * Math.max(needs[0], 0.8 * mean(needs.slice(0, 4))), full = start / FULL_AT, house = (k) => HOUSE / (1 + HOUSE) * needs[k] / Math.max(30, legs[k].arr - legs[k].dep);

  let left = start, seen = null, given = 0, idle = 0, m = 0, was = null, age = 1, glide = 0, drag = 0.02, over = false, dry = false;
  const spent = { pull: 0, house: 0, back: 0, heat: 0, charge: 0 };

  // 現在放開，車子會滑多遠
  function roll(snap) {
    const { track } = lineOf(snap.leg.index);
    let v2 = snap.v * snap.v, x = 0;
    while (x < FAR && v2 > 0.02) {
      const a = drag * (1 + v2 / 144) + 0.0091 * track.grade(snap.m + x - vehicle.lengthM, snap.m + x);
      v2 = Math.min(v2 - 2 * a * STEP, (snap.limit.now / 3.6) ** 2);
      x += STEP;
    }
    return x;
  }

  function charge(stop, k) {
    const next = needs[k + 1];
    if (next === undefined) return;
    given += (legs[k].arr - legs[k].dep) / 60;
    const good = clamp((stop.scores.stop - SPOTTED) / (100 - SPOTTED), 0, 1), gain = Math.min(full - left, (GIVE[0] + (GIVE[1] - GIVE[0]) * good) * FADE ** given * next);
    left += gain;
    spent.charge += gain;
    dry = false;
    emit('charge', { gain: gain / full, good: good > 0.95 ? 'best' : good > 0.6 ? 'fine' : 'poor' });
  }

  return {
    fuel: fuelOf(vehicle), regen,
    /** 每格一次。stop：剛結算的那一站的成績（score.js），換了一站才充電 */
    update(snap, stop) {
      if (stop && stop !== seen) { seen = stop; if (stop.stops && stop.complete && stop.error !== null) charge(stop, stop.index); }
      const { v, forces: F, dt, phase, leg } = snap, kw = Math.abs(v), moving = phase === 'running' || phase === 'stopped';
      if (was !== null && snap.m > was && snap.m - was < 100) m += snap.m - was;
      was = snap.m;
      if (kw > 3) drag = clamp(Math.abs(F.resist) / mass / (1 + (kw / 12) ** 2), 0.008, 0.06);
      if (moving && !over) {
        const pull = Math.max(0, F.traction * v) * dt / EFF, back = regen ? F.electric * kw * dt * BACK : 0, lit = house(leg.index) * dt;
        left = clamp(left - pull - lit + back, 0, full);
        spent.pull += pull; spent.house += lit; spent.back += back; spent.heat += F.air * kw * dt + (regen ? F.electric * kw * dt * (1 - BACK) : 0);
        if (!left && !dry) { dry = true; emit('dry'); }
      }
      if ((age += dt) >= AGAIN) { age = 0; glide = phase === 'running' && v > 0.5 ? roll(snap) : 0; }
      // 沒電又停在站間，就到這裡
      idle = dry && moving && kw < 0.01 && !(leg.stops && Math.abs(snap.toStop) <= snap.reach) ? idle + dt : 0;
      if (idle > 1 && !over) { over = true; emit('spent'); }
      const reach = leg.stops && phase === 'running' && glide >= snap.toStop - 5 && snap.toStop > 0;
      return { level: left / full, glide, reach, dry, thin: !reach && !dry && left < 0.75 * needs[leg.index] * clamp(snap.toStop / leg.length, 0, 1) };
    },
    get dry() { return dry; },
    get metres() { return m; },
    get spent() { return { ...spent }; },
    needs, full,
  };
}
