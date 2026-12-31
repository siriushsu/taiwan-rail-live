// 照時刻表，現在該開多快。從車子的位置與車速往前走一遍到下一個停靠站，算出「最高開到多少就剛好準點」。
// 指示牌（steps.js）、一句話提示（prompt.js）、前方的字牌（cues.js）、理由（why.js）、「接下來」（hud.js）都看這一份，才不會一個叫人快、一個叫人慢。
const END = 5, STOPPING = 0.2;                             // 進站煞車、對準停車點，比排時刻的開法多花幾秒：開得越快多越多（每秒幾公尺的幾成），至少 END 秒
const AGAIN = 0.5;                                         // 幾秒重算一次
const MOST = 600;                                          // 一段最多切幾格來算
// 再早到也不會叫人開得比這慢：號誌故障時的限制模式就是時速 25（台鐵責任模式、北捷同，safety.js 的 LIMITED），正常開不該更慢；
// 也不低於這一段本來開得到的三成。本來就開不快的（林鐵、輕軌、很短的站間）取一半
const FLOOR = { kmh: 25, half: 0.5, share: 0.3 };
const OVER = 1.2;                                          // 下坡滑著走會越來越快，當作最多比該開的快兩成（再快就會叫他煞）
const HOLD = 0.94;                                         // 加速、滑行輪流，平均只有目標的幾成（見下面兩個數）
const NEAR = 0.96;                                         // 速限在管的、進站前的，實際開得到最快開法的幾成
const PACED = 0.88, FULL = 0.97, LATE = 0.93;              // 慢到該開的幾成再加速：時刻表寬鬆的、開到速限也只是剛好的；FULL 開到幾成就放開
export const EARLY = 15;                                   // 早幾秒以上，直接講「早了」
const BAND = 6, DEEP = 0.7, TIGHT = 0.82, HURRY = 10;                 // 放開到再加速，至少隔時速幾公里。跑得慢的車照成數算只差一公里，會一按一放；再慢也不低於該開的幾成，速限在管的收緊一點才不會誤點。已經晚了幾秒以上就不放寬
const TRIM = { late: 45, over: 1.15, kmh: 5, wait: 15, hold: 10 };   // 早幾秒以上、滑行也慢不下來才煞（早到不扣分的踏板不煞）：比該開的快幾成又多幾公里，離進站煞車還有幾秒以上才開始；hold：已經在煞的，剩幾秒就放
const UPHILL = 8;                                          // 上坡放開，撐不到幾秒就要再加速的，不叫人放

export function createPace({ legs, trackOf, vehicle }) {
  const pull = vehicle.accelKmhs / 3.6, knee = 0.35 * vehicle.vmaxKmh / 3.6;
  let first = -1, stop = -1, cells = [], starts = [], floor = 0, extra = END, at = -1e9, out = null, say = 0;

  // 這一站開車到下一個停靠站（林鐵的分道也算），切成一格一格：最快開得到的車速、坡度讓車慢下來多少
  function scan(k) {
    first = k; cells = []; starts = [];
    for (stop = k; !legs[stop].stops; stop++);
    const n = legs.slice(k, stop + 1).reduce((sum, l) => sum + l.fast.length - 1, 0), step = Math.max(1, Math.ceil(n / MOST));
    let x = 0, peak = 0;
    for (let j = k; j <= stop; j++) {
      const { fast, legIndex } = legs[j], track = trackOf(j), { stopA, stopB } = track.legs[legIndex], ds = (stopB - stopA) / (fast.length - 1);
      starts.push(x);
      for (let i = 0; i < fast.length - 1; i += step) {
        const e = Math.min(fast.length - 1, i + step), m = track.at(legIndex, stopA + i * ds), long = (e - i) * ds, u = long / Math.max(1e-3, fast[e] - fast[i]);
        cells.push({ end: x + e * ds, u, lean: 0.0091 * track.grade(Math.max(0, m - vehicle.lengthM), m + long) });
        peak = Math.max(peak, u);
      }
      x += stopB - stopA;
    }
    cells.forEach((c, i) => { const next = cells[i + 1] ?? c; c.rise = (next.u ** 2 - c.u ** 2) / (next.end - (cells[i - 1]?.end ?? 0)); });   // 最快的開法在這一格加速多少
    extra = Math.max(END, STOPPING * peak);
    floor = Math.max(FLOOR.share * peak, Math.min(FLOOR.kmh / 3.6, FLOOR.half * peak));
  }

  // 從 x 公尺、每秒 v 公尺開到停妥，最高開 cap，要幾秒。太快就滑行慢下來，太慢就加速
  function travel(x, v, cap, drag) {
    let t = 0, w = Math.max(1, v);
    for (const c of cells) {
      const d = c.end - x;
      if (d <= 0) continue;
      const goal = Math.min(NEAR * c.u, HOLD * cap), top = Math.max(goal, Math.min(c.u, Math.max(OVER * goal, w)));
      const slow = drag * (1 + (w / 12) ** 2) + c.lean, gain = w < goal ? Math.max(pull * Math.min(1, knee / w) - slow, c.rise + 0.03) : -slow;   // 陡坡上出力也撐不住的，照最快的開法在這裡慢多少算
      const to = Math.sqrt(Math.max(1, w * w + 2 * gain * d)), next = w < goal ? Math.min(goal, to) : Math.max(goal, Math.min(top, to));
      t += 2 * d / (w + next);
      w = next; x = c.end;
    }
    return t + extra;
  }

  /** 回傳 { kmh 該開到多少, say 唸出來的整數, floor 最低, eta 照著開到站會晚幾秒（早是負的） }。時刻表排得緊、來不及的時候 kmh 是 Infinity：能開多快就多快 */
  function update({ t, v, s, cur, drag }) {
    if (cur < first || cur > stop || first < 0 || legs[cur - 1]?.stops && first !== cur) { scan(cur); at = -1e9; }
    if (out && t - at < AGAIN && t >= at) return out;
    at = t;
    const x = starts[cur - first] + s, left = legs[stop].arr - t, time = (cap) => travel(x, v, cap, drag);
    let a = floor, b = Math.max(...cells.map((c) => c.u)) / HOLD, cap = Infinity;
    if (time(b) < left) {
      if (time(a) >= left) for (let i = 0; i < 12; i++) { cap = (a + b) / 2; if (time(cap) > left) a = cap; else b = cap; }
      else cap = a;
    }
    if (Math.abs(cap * 3.6 - say) > 3.5) say = Math.max(10, Math.round(cap * 3.6 / 5) * 5);   // 唸出來的數字取 5 的倍數，差得夠多才換
    return out = { stop, kmh: cap * 3.6, say, floor: floor * 3.6, eta: time(Math.min(cap, 1e3)) - left };
  }
  return { update, reset() { first = -1; } };
}

/**
 * 這一格該開到多少。top：時速幾公里，保安的建議、速限、時刻表三個取小；share：現在開到它的幾成；low：慢到幾成再加速；
 * paced：是時刻表寬鬆、不是速限在管，k 是唸出來的數字；early：比時刻表早很多，而且真的不必趕；trim：早很多、滑行慢不下來，要輕煞（held：已經在為這個煞了）；
 * free：現在放開，滑得了夠久
 */
export function pacing(snap, held = false) {
  const { safety, limit, aim, late, grade, a } = snap, kmh = Math.abs(snap.v) * 3.6, hard = Math.min(safety.guideKmh, limit.now, safety.legalKmh ?? Infinity), top = Math.max(1, Math.min(hard, aim?.kmh ?? Infinity)), paced = top < hard - 2, low = Math.min(paced ? PACED : LATE, Math.max(paced ? DEEP : late > HURRY ? PACED : TIGHT, FULL - BAND / top));
  const wait = safety.park?.brakeIn ?? safety.brakeIn ?? Infinity, early = paced && late < -EARLY;
  const trim = early && snap.assist === 'standard' && late < -TRIM.late && (held ? wait > TRIM.hold && kmh > top : wait > TRIM.wait && kmh > TRIM.over * top + TRIM.kmh && (aim.eta < -EARLY || a > 0.02));
  const free = grade < 8 || paced && (kmh - low * top) / 3.6 / (0.0091 * grade) > UPHILL;
  return { kmh, top, share: kmh / top, low, full: FULL, paced, k: paced ? Math.min(aim.say, Math.max(5, Math.floor(hard / 5) * 5)) : Math.round(hard), early, trim, free };
}

// 只記真的顯示過的那一句。一路滑行最多留四秒，被別的提示打斷也不重播。
// 用下一個停靠站的索引，通過不停的站和途中停等紅燈都算同一段。
export function createEarlyNotice() {
  let station = -1;
  const target = snap => snap.aim?.stop ?? snap.leg.index;
  return {
    allow(snap, same, since) { return target(snap) !== station || (same && since < 4); },
    shown(snap) { station = target(snap); },
  };
}
