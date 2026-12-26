// 地圖跟車的真車聲音：跟著的那班車此刻走到哪一段，換成 train-sound.js 要的車速、加速度與車門。
// 由 index.html 的 trainSndStart 在「開著車聲、正在跟車」時載入；那班車的時刻、站間、速度曲線都由 trainSndNow 給。
import { formationFor } from '../rail-3d/integration/formations.js';
import { hasSound, trainSound } from './train-sound.js';

// 跟地圖原本的車聲一樣大（等速時的 K 加權響度）。差比較多的幾款另外列：高鐵留一點越快越大聲，DR1000 起停時引擎吼得比等速大聲
const LEVEL = .86, LEVELS = { 'thsr-700t': .75, 'tymc-express': .55, dr1000: .7, 'alishan-dl': 1.7, 'klrt-urbos3': 1.2 };
const FADE = .3;      // 換車、不跟了、暫停：幾秒內淡出
const OPEN = 1, SWING = 2.4, SHUT = 3.42;   // 停妥幾秒後開門、門開要幾秒、發車前幾秒開始關（3 秒後鎖上）

// 編組資料的車款（畫在地圖上的那一款）→ 聲音那邊的代號，同名的不用列。沒有錄音的照放原本的車聲
const UNIT = {
  '700t': 'thsr-700t', e200: 'e200-chukuang', blue: 'e200-chukuang', e1000: 'pp-e1000',
  dl25: 'alishan-dl', dl38: 'alishan-dl', dl39: 'alishan-dl', dl45: 'alishan-dl',
  wenhu: 'bt370', taichung: 'tmrt-green', airportlocal: 'tymc-commuter', airportexpress: 'tymc-express',
  danhai: 'danhai-lrt', ankeng: 'ankeng-lrt', caf: 'klrt-urbos3',
};
function unitOf(car) {
  const id = formationFor(car, 'actual')?.id, unit = UNIT[id] || id;
  return hasSound(unit) ? unit : null;
}

// 兩站相隔 m 公尺、要走 T 秒：照這款車的加減速起停，中間等速。太趕的站間把加減速一起放大到剛好走得完。
// 回傳的形狀同 index.html 的 buildProfile
export function curve(m, T, { accelKmhs, brake }) {
  let a = accelKmhs / 3.6, b = brake.serviceKmhs / 3.6, half = .5 / a + .5 / b;
  const more = Math.max(1, 4 * half * m / T / T);
  a *= more; b *= more; half /= more;
  const v = (T - Math.sqrt(Math.max(0, T * T - 4 * half * m))) / 2 / half;
  return { T, L: m, a, b, c: 0, vc: v, vb: v, tAcc: v / a, tCru: T - v / a - v / b, tCoast: 0 };
}
// 曲線走到第 x 秒：車速 v、加速度 a、離起點 d 公尺。兩種形狀見 index.html 的 buildProfile 與 buildObsProfile
export function along(p, x) {
  if (x <= 0 || x >= p.T) return { v: 0, a: 0, d: x > 0 ? p.L : 0 };
  if (p.obs) {
    let i = p.xs.length - 2; while (i && x < p.xs[i]) i--;
    const h = p.h[i], u = (x - p.xs[i]) / h, slope = (p.ys[i + 1] - p.ys[i]) / h, from = p.m[i], to = p.m[i + 1];
    const A = 3 * (from + to - 2 * slope), B = 6 * slope - 4 * from - 2 * to;
    return { v: (A * u + B) * u + from, a: (2 * A * u + B) / h, d: p.ys[i] + h * u * (from + u * (B / 2 + u * A / 3)) };
  }
  const top = p.vc * p.vc / 2 / p.a, cruise = x - p.tAcc, coast = cruise - p.tCru, stop = coast - p.tCoast;   // 加速、等速、滑行、煞車
  if (cruise < 0) return { v: p.a * x, a: p.a, d: p.a * x * x / 2 };
  if (coast < 0) return { v: p.vc, a: 0, d: top + p.vc * cruise };
  if (stop < 0) return { v: p.vc - p.c * coast, a: -p.c, d: top + p.vc * (p.tCru + coast) - p.c * coast * coast / 2 };
  const v = Math.max(0, p.vb - p.b * stop);
  return { v, a: -p.b, d: p.L - v * v / 2 / p.b };
}
// 停太短的不開門，只有運轉停車（不給上下車）的也不開
export function doorsAt({ since, until, open }, t) {
  if (!open || until - since < 8 || t < since + OPEN) return 'closed';
  return t > until - SHUT ? 'closing' : t < since + OPEN + SWING ? 'opening' : 'open';
}
// 這班車在它自己的時刻 t 是什麼樣子。at：第幾站（捷運才有），way：站序往前還是往後
export function sample(s, t, car) {
  const leg = s.leg(t);
  if (leg.until !== undefined) return { v: 0, a: 0, doors: doorsAt(leg, t), platform: leg.open, at: leg.from, way: 1, live: leg.live };
  const line = leg.rp || curve(leg.m, leg.arr - leg.dep, car), now = along(line, t - leg.dep);
  return { ...now, doors: 'closed', platform: now.d < car.lengthM + 20 || line.L - now.d < 160,
    at: leg.from + (leg.to - leg.from) * now.d / line.L, way: Math.sign(leg.to - leg.from), live: leg.live };
}

let busy = false, current = null;
export const playing = () => current?.now ?? null;   // 驗收腳本看現在送什麼給引擎；還是原本的車聲時是 null

// ctx：AudioContext；now()：此刻的樣子，不該有真車聲音時是 null；cover(on, sec)：收掉、放回原本的車聲。已經在跑就不重來
export function run({ ctx, now, cover }) {
  if (busy) return;
  busy = true;
  let key, unit = null, train, out, shown = 0, was = null, quietAt = 0, movedAt = 0, seenAt = 0, place = {};

  // 換成另一款車，或是不跟了（to 是 null）：這一款淡出，原本的車聲先回來，新的載好再接手
  function change(to) {
    if (train) {
      const old = train, node = out;
      train = current = null;
      if (old.now) cover(false, FADE);
      node.gain.setTargetAtTime(0, ctx.currentTime, FADE / 4);
      setTimeout(() => { old.stop(); setTimeout(() => node.disconnect(), 200); }, FADE * 1000);
    }
    unit = to; shown = 0;
    if (!to) return;
    out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination);
    const mine = train = current = trainSound({ unit, ctx, out, cover: (on, sec) => { if (train === mine) cover(on, sec); } });
  }

  function tick(s) {
    const time = performance.now() / 1000, loud = s.quiet ? 0 : s.gain * (LEVELS[unit] || LEVEL);
    if (was && time - was.time < .03) return;
    if (loud !== shown) out.gain.setTargetAtTime(shown = loud, ctx.currentTime, s.quiet ? FADE / 4 : .05);
    if (s.quiet) {
      if (time - (quietAt ||= time) > FADE) { train.feed(null); was = null; }
      return;
    }
    quietAt = 0;
    const { car } = train;
    if (!car) return;
    const h = was ? time - was.time : 0, state = sample(s, s.t, car);
    let { v, a, doors } = state;
    if (s.t !== was?.t) movedAt = time;
    if (time - movedAt > .6) v = a = 0;   // 被前面的車擋住時，它的時刻不走
    // 即時的車每十幾秒換一包資料，到站時刻一改，車速會差一截：慢慢跟上，差太多才直接跳
    if (state.live && was && Math.abs(v - was.v) < 8) {
      const most = 1.5 * h, step = Math.min(most, Math.max(-most, v - was.v));
      if (step !== v - was.v) { v = was.v + step; a = h ? step / h : 0; }
      if (v > .05) doors = 'closed';
      else if (was.doors === 'closing' && doors === 'open') doors = 'closing';   // 門關了又延後發車，不再開一次
    }
    if (s.rate >= 1.5 && was) v = was.v + (v - was.v) * Math.min(1, h);   // 倍速時一站只有幾秒，忽大忽小會變成一陣一陣
    if (time - seenAt > .25) { seenAt = time; place = s.way(state.at, state.way) || {}; }
    const diesel = /^(dmu|forest)$/.test(car.kind);
    train.feed({
      v, a, doors, rate: s.rate, platform: state.platform, tunnel: place.tunnel, bridge: place.bridge,
      soon: diesel ? sample(s, s.t + 1.1, car).a : a, grade: car.kind === 'forest' ? place.grade : 0,   // 坡度只有林鐵大到聽得出來
    });
    was = { time, t: s.t, v, doors };
  }

  (function frame() {
    try {
      const s = now(), next = s && (s.key === key ? unit : unitOf(s.car()));
      if (s?.key !== key) { key = s?.key; was = null; quietAt = seenAt = 0; }
      if (next !== unit) change(next);
      if (!unit) { busy = false; return; }   // 不跟了，或換到沒有錄音的車：下一次由 index.html 再叫
      tick(s);
    } catch (e) {   // 算不出數字：這一頁之後都照放原本的車聲
      if (train) train.fail(e); else console.warn('[車聲] 真車聲音用不了，維持原本的車聲', e);
      return;
    }
    requestAnimationFrame(frame);
  })();
}
