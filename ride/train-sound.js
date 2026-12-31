// 真車聲音：把一班車此刻的車速、車門、隧道……換成「開列車」聲音引擎（drive/audio）要的數字。列車視角、地圖、月台視角共用。
// 引擎確實出聲，才叫外面收掉原本的聲音；素材沒載齊、沒出聲、中途壞掉，就一直是（或退回）原本的聲音。
//
//   const train = trainSound({ unit, ctx, out, cover, outside, ride });
//     unit      車種代號，下面 CARS 左邊那一欄。沒列、還沒換的車回 null，照放原本的聲音；只想先問有沒有就用 hasSound(unit)
//     ctx, out  AudioContext 與要接到哪個節點。音量、靜音、遠近都由 out 那一頭管；大小聲是照坐在客室對過的，站在車外自己再調
//     cover     (on, sec) => …　on 是 true：在 sec 秒內把原本的聲音收掉；false：在 sec 秒內放回來。沒叫到就是原本的聲音還在響
//     outside   true：站在車外聽（月台、路邊）；不給：坐在客室裡
//     ride      列車視角可換鏡頭，也啟用原本只在開列車使用的車型。地圖與月台保留原有選車範圍。
//   一建立就開始下載（一款車約 1 MB），所以真的聽得到時才建。App 的地圖頁沒有 drive/，那裡不要建。
//
//   train.feed({ v, a, … })  一秒餵 30 次左右。停手不餵，聲音會停在最後那個樣子一直響
//     一定要給  v 車速（公尺／秒）、a 加速度（公尺／秒²，照時刻表的時間算）
//     車門      doors：closed、opening、open、closing（給了之後 3 秒鎖上）；doorSide：left、right；platform：旁邊有沒有月台
//     路線      tunnel、bridge、rain 都是 0 到 1；radius 彎道半徑（公尺，直線給 0）；grade 坡度（0.06 是上坡千分之六十）
//     會車      meet：{ gap 對向車頭離耳朵幾公尺（負的是正在通過）, v 兩車接近的速度, len 對向車長, side：left、right, far 兩條軌道隔幾公尺 }，沒有就給 null
//     其他      soon 一秒後的加速度（柴油車早一點加油門）、rate 倍速、voice 正在報站（車聲讓小）
//   train.feed(null)         先不出聲：暫停、跳站、切走。再餵數字就接回來
//   train.stop()             收掉，原本的聲音放回來
//   train.fail(e)            外面算不出數字時叫：印一次警告再收掉
//   train.car                drive/data/vehicles.js 的那一筆（車長、車種類別……）；還在下載、已經收掉時是空的

// dB：補到客室等速時跟原本的車聲一樣大；tunnel：進隧道再補多少（沒寫是 -3.5）
const ALISHAN = { id: 'dl39', dB: 2.5, tunnel: -4 };
export const CARS = {
  'thsr-700t': { id: '700t', dB: 3 },
  'tymc-commuter': { id: 'airportlocal', dB: 4.5, tunnel: -1 }, 'tymc-express': { id: 'airportexpress', dB: 4.5, tunnel: -2 },
  bt370: { id: 'wenhu', dB: -1, tunnel: -1.5 }, val256: { id: 'val256', dB: 5, tunnel: -0.5 },
  y100: { id: 'y100', dB: 3.5 }, sanying: { id: 'sanying', dB: 4 }, 'tmrt-green': { id: 'taichung', dB: 4.5, tunnel: -1 },
  'danhai-lrt': { id: 'danhai', dB: 4.5 }, 'ankeng-lrt': { id: 'ankeng', dB: 4.5 }, 'klrt-urbos3': { id: 'caf', dB: 5.5, tunnel: -4.5 }, 'klrt-citadis': { id: 'citadis', dB: 5.5, tunnel: -4.5 },
  tschitachi: { id: 'tschitachi', dB: 2.5, tunnel: -4 }, tscdiema: { id: 'tscdiema', dB: 2.5, tunnel: -4 }, tscvictory: { id: 'tscvictory', dB: 2.5, tunnel: -4 }, tsc346: { id: 'tsc346', dB: 0, rideOnly: true },
  'alishan-dl': ALISHAN, 'alishan-fusen': ALISHAN, 'alishan-xuyue': ALISHAN,
  temu1000: { id: 'temu1000', dB: 5.5, tunnel: -2.5 }, temu2000: { id: 'temu2000', dB: 5, tunnel: -2.5 },
  dr1000: { id: 'dr1000', dB: 9, tunnel: -2.5 }, dr3100: { id: 'dr3100', dB: 3, tunnel: -3 }, 'e200-chukuang': { id: 'e200', dB: 3.5 },
  emu500: { id: 'emu500', dB: 3.5, tunnel: -5, rideOnly: true }, emu600: { id: 'emu600', dB: 3.5, tunnel: -5, rideOnly: true },
  haifeng: { id: 'haifeng', dB: 3.5, tunnel: -5, rideOnly: true }, shanlan: { id: 'shanlan', dB: 3.5, tunnel: -5, rideOnly: true },
  blue: { id: 'blue', dB: 3.5, rideOnly: true },
  emu700: { id: 'emu700', dB: 3.5, tunnel: -5, rideOnly: true }, emu800: { id: 'emu800', dB: 4, tunnel: -4, rideOnly: true },
  emu900: { id: 'emu900', dB: 5, rideOnly: true }, emu3000: { id: 'emu3000', dB: 7, tunnel: -2, rideOnly: true }, 'pp-e1000': { id: 'e1000', dB: 3, tunnel: -3, rideOnly: true },
  c301: { id: 'c301', dB: 4, rideOnly: true }, c321: { id: 'c321', dB: 5, rideOnly: true }, c341: { id: 'c341', dB: 5, rideOnly: true },
  c371: { id: 'c371', dB: 4, rideOnly: true }, c381: { id: 'c381', dB: 4, rideOnly: true }, cr381a: { id: 'cr381a', dB: 4, rideOnly: true },
  'krtc-siemens': { id: 'kaohsiung', dB: 6, rideOnly: true },
};
export const hasSound = (unit, ride = false) => Object.hasOwn(CARS, unit) && (ride || !CARS[unit].rideOnly);

const MAX_RATE = 1.5;   // 倍速再快，出力的變化就對不上畫面，只留滾動、風與會車

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lag = (x, to, h, tau) => x + (to - x) * Math.min(1, h / tau);
const slew = (x, to, up, down) => to > x ? Math.min(to, x + up) : Math.max(to, x - down);

// 規則與數字同 drive/core/physics.js：行駛阻力、轉動慣量、電軔退場的車速（km/h）、柴油引擎加減負載的秒數與換檔車速
const BASE = { drag: [.0125, .0004, .0036, .001], rot: .08, fade: [9, 3] };
const KIND = {
  hsr: { drag: [.0118, .00078, .0012, .00047], fade: [32, 13] },
  agt: { drag: [.09, .0006, .003, .0008] },
  tram: { drag: [.03, .0006, .003, .0004], fade: [7, 2] },
  'loco-electric': { rot: .15 }, 'loco-diesel': { rot: .15, up: 9, cut: 3 },
  dmu: { up: 3.2, cut: .7, shift: 18 },
  forest: { drag: [.025, .0006, .002, .0006], rot: .12, up: 3.5, cut: .8, shift: Infinity },
};
// 由車速、加速度與坡度反推這一刻出了多少力、煞了多少車。h：離上一格幾秒；coast：不管加速度，當作惰行
export function driver(car) {
  const { drag: [ra, rb, rc, rd], rot, fade: [high, low], up, cut, shift } = { ...BASE, ...KIND[car.kind] };
  const { brake, loco, massT } = car, inertia = massT * (1 + rot), aero = rc + rd * car.lengthM / 20;
  const start = loco ? loco.tractiveKN * loco.count : inertia * car.accelKmhs / 3.6 + massT * ra, full = inertia * brake.serviceKmhs / 3.6;
  const engine = up ? { rpm: 0, gear: 0, load: 0 } : null;
  let gap = 0, cylinder = 250, pipe = 500, on = false;
  return ({ v, a, soon, grade, h, coast }) => {
    const still = v < .05, able = Math.min(start, car.powerKw / Math.max(v, .1));
    const need = a => coast || still && a <= 0 ? 0 : inertia * a + massT * (ra + rb * v + 9.81 * grade) + aero * v * v;
    // 減速剛好等於行駛阻力就是惰行，馬達完全不出力。交界留一點遲滯，才不會一直切進切出
    const share = force => force > (on ? .02 : .035) * start ? Math.min(1, force / able) : 0;
    const force = need(a), power = share(force), held = force < -.03 * full ? Math.min(1.2, -force / full) : 0, parked = still && !power;
    const electric = brake.dynamic === 'regen' ? held * clamp((v * 3.6 - low) / (high - low)) : 0;
    on = power > 0;
    cylinder = lag(cylinder, parked ? 250 : 300 * (held - electric), h, brake.releaseS / 2.3);
    if (brake.type === 'auto') pipe = slew(pipe, parked ? 400 : held ? 460 - 100 * held : 500, 45 * h, 45 * h);
    if (engine && car.kind === 'loco-diesel') {
      // 柴電機車先升速才加負載，不走柴聯車的液聯換檔。
      engine.rpm = slew(engine.rpm, share(need(soon)), h / up, h / cut);
      engine.load = lag(engine.load, Math.min(engine.rpm, power), h, power < engine.load ? .5 : 1);
    } else if (engine) {
      const ask = share(need(soon)), gear = !ask ? 0 : v > shift + (engine.gear === 2 ? -1.5 : .5) ? 2 : 1;
      if (gear !== engine.gear) { gap = !gear ? 0 : engine.gear ? 1.5 : .8; engine.gear = gear; }
      gap = Math.max(0, gap - h);
      const rpm = gear === 2 ? Math.min(1, v * 3.6 / car.vmaxKmh) : gear ? .35 + .65 * ask : 0;
      engine.rpm = lag(engine.rpm, rpm, h, rpm > engine.rpm ? 1.2 : .8);
      engine.load = slew(engine.load, gap ? 0 : ask, h / up, h / (gap ? .4 : cut));
    }
    return { forces: { traction: power && force, electric: electric * full }, amps: 300 * (electric ? -electric : power), pressure: { cylinder, pipe }, engine, input: { power, brake: held } };
  };
}

export function trainSound({ unit, ctx, out, cover, outside, ride }) {
  if (!hasSound(unit, ride)) return null;
  const { id, dB, tunnel: hush = -3.5 } = CARS[unit];
  // 引擎 → 音量校正 → 有沒有出聲 → 淡入淡出 → 外面給的節點
  const level = ctx.createGain(), heard = ctx.createAnalyser(), mix = ctx.createGain(), wave = new Float32Array(heard.fftSize);
  level.gain.value = 10 ** (dB / 20); mix.gain.value = 0;
  level.connect(heard); heard.connect(mix); mix.connect(out);
  let car, audio, drive, beeps, was, last = null, held = true, late = true, settle = 0, silent = 0, wired = false, shown = 0, under = 0, taken = false, over = false, node = null;

  const show = (value, tau) => { if (value !== shown) mix.gain.setTargetAtTime(shown = value, ctx.currentTime, tau); };
  const warnings = new Set();
  function cancelWarning() {
    for (const tone of warnings) tone.stop();
    warnings.clear();
  }
  // 正在響的開關門聲與會車聲也收掉，接回來才不會冒出半截
  function hold() {
    if (held) return;
    held = true; cancelWarning(); show(0, .005);
    if (last) audio.update({ ...last, doors: '', meet: null });
  }
  const hide = () => { if (document.hidden) hold(); };   // 分頁藏起來就沒有下一格了
  document.addEventListener('visibilitychange', hide);
  function stop() {
    if (over) return;
    over = true; car = null; cancelWarning(); show(0, .005); audio?.stop(); document.removeEventListener('visibilitychange', hide);
    if (node) node.onprocessorerror = null;   // 不解掉的話，音訊暫停期間會一直留著整個車窗頁
    if (taken) { taken = false; cover(false, .05); }
    setTimeout(() => mix.disconnect(), 150);
  }
  function fail(e) {
    if (over) return;
    console.warn('[車聲] 真車聲音用不了，維持原本的車聲', e);
    stop();
  }

  (async () => {
    const [{ createAudio }, { byId }] = await Promise.all([import('../drive/audio/engine.js'), import('../drive/data/vehicles.js')]);
    if (over) return;
    const vehicle = byId(id); audio = createAudio(vehicle, { ctx, out: level, sound: { rider: !outside, movable: !!ride } });
    const got = await audio.start();
    if (over) return;
    if (!got) throw Error('沒有 AudioWorklet');
    node = got.node; node.onprocessorerror = () => fail('聲音程式停了');
    if (!await got.loaded) throw Error('素材沒有載齊');
    if (over) return;
    const { doorClose, beep } = got.profile.bank?.shots || {};
    beeps = !doorClose && !beep; drive = driver(vehicle); car = vehicle;
  })().catch(fail);

  // 關門前的三聲警示。關門有錄音的車，警示已經在錄音裡
  function warn() {
    for (let i = 0; i < 3; i++) {
      const at = ctx.currentTime + 1.18 + i * .294, tone = ctx.createOscillator(), gain = ctx.createGain();
      tone.frequency.value = 924; tone.connect(gain); gain.connect(mix);
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(.1, at + .007); gain.gain.exponentialRampToValueAtTime(2e-5, at + .172);
      warnings.add(tone);
      tone.onended = () => { warnings.delete(tone); gain.disconnect(); }; tone.start(at); tone.stop(at + .182);
    }
  }

  function step(s) {
    if (!s || document.hidden) return hold();
    const now = performance.now() / 1000, { v, a, soon = a, grade = 0, tunnel = 0, rate = 1 } = s, fast = rate >= MAX_RATE, h = held ? 0 : now - was.now;
    // 剛接上、換倍率、車速忽然跳掉：先靜音，等引擎跟上再放出來
    if (held || fast !== was.fast || Math.abs(v - was.v) > 1.5 + 2 * h * rate) {
      hold(); held = false; late = true; settle = now + .18; was = { now, v, fast };
      return;
    }
    let doors = s.doors || 'closed';
    if (doors === 'closed' || doors === 'open') late = false;
    else if (late || fast) doors = doors === 'closing' ? 'closed' : 'open';   // 從半路接上的不放整段開關門
    if (beeps && doors !== last?.doors) {
      cancelWarning();
      if (doors === 'closing') warn();
    }
    const power = drive({ v, a, soon, grade, h, coast: fast }), on = power.input.power > 0 || power.forces.electric > 0;
    if (on !== wired) { wired = on; if (!fast && !power.engine) audio.event('contact', { on }); }
    audio.update(last = { ...s, ...power, a: a * rate, wheel: fast ? 0 : v, doors, leg: { stops: s.platform }, toStop: 0, wet: s.rain > 0, view: outside ? 'outside' : s.view || 'salon' });
    if (s.turnout && !fast) audio.event('turnout');
    if (tunnel !== under) level.gain.setTargetAtTime(10 ** ((dB + hush * (under = tunnel)) / 20), ctx.currentTime, .1);
    was = { now, v, fast };

    if (now < settle || ctx.state !== 'running') return;
    if (taken) return show(1, .04);
    heard.getFloatTimeDomainData(wave);
    if (wave.some(x => Math.abs(x) > 1e-4)) { taken = true; cover(true, .4); show(1, .13); }
    else if ((silent += h) > 3) fail('引擎沒有聲音');
  }

  return {
    feed(s) { if (car) try { step(s); } catch (e) { fail(e); } },
    stop, fail,
    get car() { return car; },
    get now() { return taken ? last : null; },   // 現在送什麼給引擎；還是原本的聲音時是 null
  };
}
