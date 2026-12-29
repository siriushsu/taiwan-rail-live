// 乘客站不站得穩：過彎的側向力與超速，分成 0 沒事、1 晃得厲害、2 站不穩、3 有人摔倒。
// 彎道照線路自己的速限墊高外軌，所以照速限過彎時，剩下的側向力都在 EVEN 以內，不會有人站不穩。門檻全是遊戲設定，不是營運標準。
const EVEN = 0.55;                                         // 照速限過彎，還沒被抵掉的側向力（公尺每秒平方）
const SIDE = [0.9, 1.3, 1.8];                              // 側向力到多少算第 1、2、3 級
const FAST = [5, 20], RATIO = 1.3;                         // 沒有彎的地方：超過速限幾 km/h 算第 1、2 級，第 2 級還要是速限的幾倍
const SETTLE = 0.5, STAY = 3, AGAIN = 10;                  // 側向力要持續幾秒才算；降一級至少隔幾秒；同一件事幾秒內只報一次
const SPAN = 30, BACK = 25;                                // 看前後各幾公尺的彎，從車頭往後幾公尺（乘客在的地方）

/** emit('stagger')：有人站不穩；emit('tumble')：有人摔倒。帶著 loose：是不是把速限關掉開出來的 */
export function createComfort({ emit = () => {} } = {}) {
  let lean = 0, level = 0, kind = null, held = 0, clock = 0;
  const told = { stagger: -Infinity, tumble: -Infinity };
  const tell = (name, loose) => { if (clock - told[name] < AGAIN) return; told[name] = clock; emit(name, { kind, loose }); };

  /** track.posted：線路自己的速限，不含臨時慢行。回傳 { level, kind: 'curve' | 'fast', lean }，lean 是往哪邊甩多大力，正的是往左 */
  return function update(dt, snap, track) {
    const v = Math.abs(snap.v), m = snap.m - BACK, k = track.curvature(m - SPAN, m + SPAN), usual = (track.posted ?? track.limit)(m) / 3.6;
    const side = Math.max(0, (v * v - usual * usual) * Math.abs(k) + Math.min(EVEN, usual * usual * Math.abs(k)));
    clock += dt;
    lean += (Math.sign(k) * side - lean) * Math.min(1, dt / SETTLE);
    const bend = SIDE.filter((x) => Math.abs(lean) >= x).length, now = snap.limit.now, over = snap.free ? 0 : v * 3.6 - now;
    const fast = over < FAST[0] ? 0 : over >= FAST[1] && v * 3.6 >= now * RATIO ? 2 : 1, next = v < 1 ? 0 : Math.max(bend, fast);
    if (next >= level) {
      if (next) kind = bend >= fast ? 'curve' : 'fast';
      if (next > level && next > 1) tell(next > 2 ? 'tumble' : 'stagger', !!snap.safety?.loose);
      level = next; held = 0;
    } else if ((held += dt) > STAY) { level--; held = 0; }
    return { level, kind: level ? kind : null, lean };
  };
}
