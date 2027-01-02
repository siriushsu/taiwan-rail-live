// 列車物理：公尺、秒、公噸、kN，固定步長 1/120 秒。
// 有出處的數字一律由 vehicle 帶進來；KIND 表與檔內常數都是遊戲設定，不是實車數據。

export const STEP = 1 / 120;
const G = 9.81;
const PIPE = 500; // 軔管定壓 kPa
const clamp = (x, lo, hi) => (x < lo ? lo : x > hi ? hi : x);
const lag = (x, to, h, tau) => x + (to - x) * Math.min(1, h / tau);
const slew = (x, to, up, down) => (to > x ? Math.min(to, x + up) : Math.max(to, x - down));
const adhesionAt = (v) => 0.161 + 7.5 / (44 + 3.6 * v); // 乾軌黏著係數，越快越低

// rot 轉動慣量比　driven 動輪載重比　payload 滿載乘客重／空車重　grip 黏著倍率
// drag 行車阻力 [固定, 隨車速, 車頭風阻, 每 20 公尺風阻]　slack 車鉤單邊間隙　stiff、damp 車鉤有多硬、吸掉多少衝擊（鏈條車鉤沒有彈簧，不會拉長也不太彈回來）
// closeS 給電門到接觸器合上、fluxS 合上到有力（磁通或勵磁起來）、jerk 出力爬升的衝動上限 m/s³
// upS／cutS 牽引由無到滿、由滿到無的秒數　boost／eff 起步力與功率倍率
// waitS 拉煞車到軔缸開始進氣　fade 電軔由滿到無的車速 km/h　bite 低速時閘瓦變緊的比例　amps 滿載電流
// airOnly 軔機把手只用氣軔，電軔要靠定速把手減速才有
const BASE = {
  drive: 'electric', rot: 0.08, driven: 0.5, payload: 0.25, grip: 1,
  drag: [0.0125, 0.0004, 0.0036, 0.001], slack: 0.012, stiff: 250, damp: 9,
  closeS: 0.2, fluxS: 0.2, jerk: 0.8, upS: 1, cutS: 0.6, boost: 1, eff: 1, waitS: 0.2, fade: [9, 3], bite: 0.12, amps: 300,
};
const KIND = {
  emu: { eff: 0.9 },
  metro: { driven: 0.67, payload: 0.4, closeS: 0.15, cutS: 0.5, eff: 1.1, waitS: 0.15 },
  agt: { driven: 1, payload: 0.45, grip: 2.1, drag: [0.09, 0.0006, 0.003, 0.0008], closeS: 0.15, fluxS: 0.15, jerk: 1, cutS: 0.45, eff: 1.1, waitS: 0.12 },
  tram: { driven: 0.67, payload: 0.4, drag: [0.03, 0.0006, 0.003, 0.0004], closeS: 0.1, fluxS: 0.15, jerk: 1.2, upS: 0.9, cutS: 0.4, eff: 1.1, waitS: 0.1, fade: [7, 2] },
  hsr: { driven: 0.75, payload: 0.13, drag: [0.0118, 0.00078, 0.0012, 0.00047], closeS: 0.3, fluxS: 0.4, upS: 2.5, cutS: 1.2, waitS: 0.3, fade: [32, 13], bite: 0.08 },
  dmu: { drive: 'hydraulic', upS: 3.2, cutS: 0.7, waitS: 0.3, bite: 0.25, amps: 0 },
  pushpull: { driven: 1, payload: 0.2, closeS: 0.25, fluxS: 0.25, upS: 1.6, cutS: 1, eff: 0.95, waitS: 0.25, bite: 0.15, amps: 600 },
  'loco-electric': { rot: 0.15, driven: 1, payload: 0.2, closeS: 0.35, fluxS: 0.35, upS: 4, cutS: 1.2, eff: 0.95, waitS: 0.3, bite: 0.35, slack: 0.018, amps: 900 },
  'loco-diesel': { drive: 'diesel', rot: 0.15, driven: 1, payload: 0.2, closeS: 0.4, fluxS: 0.4, upS: 9, cutS: 3, eff: 0.82, waitS: 0.3, bite: 0.35, slack: 0.018, amps: 700 },
  forest: { drive: 'hydraulic', rot: 0.12, driven: 1, payload: 0.2, grip: 1.8, drag: [0.025, 0.0006, 0.002, 0.0006], upS: 3.5, cutS: 0.8, boost: 1.35, eff: 1.2, waitS: 0.3, bite: 0.3, slack: 0.02, amps: 0 },
  steam: { drive: 'steam', rot: 0.12, driven: 1, payload: 0.2, drag: [0.018, 0.0005, 0.0045, 0.001], waitS: 0.35, bite: 0.4, slack: 0.02, amps: 0 },
};

// ---- 動力：step(h, 出力比例, 輪周速度, 截止率, 主電路接好了沒) → 輪周牽引力 kN；load() → 出力 0..1 ----

// taps：變壓器抽頭、整流橋，或直流馬達的弱磁（weak，出力開始往下掉才接）一段一段接上去。
// 剛升一段力最大，車快了慢慢掉，掉到底再升下一段；perS 是每秒追幾段，跑到一半才給電門，要從第一段追到這個車速的那一段才有力
function electric(p) {
  const { taps } = p, from = taps?.weak ? 1.15 * p.power / p.start : 0, first = +(from > 0);
  const every = taps ? ((taps.weak ? 0.9 * p.vmax : taps.toKmh / 3.6) - from) / taps.n : 0;
  let level = 0, output = 0, tap = 0;
  return {
    step(h, cmd, v, cutoff, ready) {
      let want = ready ? cmd : 0, tooth = 1;
      if (taps) {
        const at = (v - from) / every, whole = Math.max(-1, Math.floor(at));
        tap = want ? Math.min(first + whole + 1, first + taps.n, taps.perS ? tap + taps.perS * h : Infinity) : 0;
        if (tap < Math.min(at, taps.n)) want = 0;
        if (at >= 0 && at < taps.n) tooth += taps.swing * (1 / 3 - at + whole);
      }
      level = slew(level, want, h / p.upS, h / p.cutS);
      output = lag(output, level, h, 0.15);
      return output * tooth * p.pull(v);
    },
    load: () => output,
    tap: () => Math.ceil(tap),
  };
}

// 柴電：引擎先一段一段升速，勵磁再慢慢加上去；收電門時勵磁先退，引擎才慢慢降
function diesel(p) {
  const engine = { rpm: 0, gear: 0, load: 0 };
  return {
    engine,
    step(h, cmd, v, cutoff, ready) {
      engine.rpm = slew(engine.rpm, cmd, h / p.upS, h / p.cutS);
      engine.load = lag(engine.load, ready ? Math.min(engine.rpm, cmd) : 0, h, cmd < engine.load ? 0.5 : 1);
      return engine.load * p.pull(v);
    },
    load: () => engine.load,
  };
}

// 柴液：液聯起步扭力大、效率低，過了換檔速度改直聯；換檔那一下沒有出力
function hydraulic(p) {
  const engine = { rpm: 0, gear: 0, load: 0 };
  let gap = 0;
  return {
    engine,
    step(h, cmd, v) {
      const gear = cmd <= 0 ? 0 : v > p.shift + (engine.gear === 2 ? -1.5 : 0.5) ? 2 : 1;
      if (gear !== engine.gear) { gap = !gear ? 0 : engine.gear ? 1.5 : 0.8; engine.gear = gear; }
      gap = Math.max(0, gap - h);
      const rpm = gear === 2 ? v / p.vmax : gear ? 0.35 + 0.65 * cmd : 0;
      engine.rpm = lag(engine.rpm, Math.min(1, rpm), h, rpm > engine.rpm ? 1.2 : 0.8);
      engine.load = slew(engine.load, gap ? 0 : cmd, h / p.upS, h / (gap ? 0.4 : p.cutS));
      if (gear === 2) return engine.load * p.top(v) * 0.93 * p.power / p.vmax;
      const eff = 0.72 * clamp(1.75 - v / p.shift, 0.4, 1);
      return engine.load * p.top(v) * Math.min(p.start, eff * p.power / Math.max(v, 0.1));
    },
    load: () => engine.load,
  };
}

// 蒸汽：開了汽門，蒸汽要先灌滿過熱管才到汽室；截止率決定每一衝程用多少汽，鍋爐補不上就掉壓；投炭與給水由助手顧
function steam(p) {
  const s = { boiler: 1, water: 0.7, chest: 0, fire: 0.5, beat: 0 };
  const supply = (p.geared ? 0.55 : 0.34) * p.power / p.start;
  let feed = false, open = 0;
  return {
    steam: s,
    step(h, cmd, v, cutoff) {
      const use = s.chest * cutoff * v;
      open = lag(open, cmd, h, cmd > open ? 0.6 : 0.2);
      s.chest += (2.5 * open * (s.boiler - s.chest) - s.chest * (0.6 + cutoff * v / 14)) * h;
      feed = s.water < (feed ? 0.75 : 0.5);
      s.fire = lag(s.fire, s.boiler < 0.97 ? 1 : 0.15, h, 15);
      s.boiler = clamp(s.boiler + (1.1 * s.fire - use / supply - (feed ? 0.25 : 0)) * h / 150, 0, 1);
      s.water = clamp(s.water + ((feed ? 0.0036 : 0) - 0.0018 * use / supply) * h, 0, 1);
      s.beat += v * (p.geared ? 7 : 0.85) * h; // 每公尺排氣拍數
      const stroke = cutoff > 0 ? cutoff * (1 - Math.log(cutoff)) / 0.966 : 0;
      const pulse = 1 + (p.geared ? 0.04 : 0.15) / (1 + v / 5) * Math.cos(2 * Math.PI * s.beat);
      return p.start * (s.chest / 0.8) * stroke * pulse * p.top(v);
    },
    load: () => s.chest,
  };
}
const DRIVE = { electric, diesel, hydraulic, steam };

// 有公開的分段平均加速度（'0-50'、'50-110' km/h）就反求起步力與功率
function fitStages(p, stages) {
  const marks = [];
  for (const { rangeKmh, kmhs } of stages) {
    const [from, to] = rangeKmh.split('-').map(Number);
    const before = from ? marks.find((m) => m.kmh === from)?.t : 0;
    if (to > 0 && before !== undefined) marks.push({ kmh: to, t: before + (to - from) / kmhs });
  }
  if (!marks.length) return;
  const rise = p.readyS + p.upS / 2 + 0.15; // 給電門之後，等於晚了這麼久才全力加速
  const time = (kmh) => {
    const dv = kmh / 3.6 / 80;
    let t = rise;
    for (let v = dv / 2; v < kmh / 3.6; v += dv) t += dv * p.inertia / Math.max(1e-3, p.pull(v) - p.resist(v));
    return t;
  };
  const first = marks[0], last = marks.at(-1);
  // 起步值與第一段平均是同一個數字時，反應的那一秒由起步力補回來，最多補 4.5%
  if (first.kmh / first.t > p.accel * 3.6 * 0.99) p.start = p.inertia * Math.min(1.045 * p.accel, first.kmh / 3.6 / (first.t - rise)) + p.resist(first.kmh / 7.2);
  let lo = 0.2 * p.power, hi = 4 * p.power;
  for (let i = 0; i < 30; i++) {
    p.power = (lo + hi) / 2;
    if (time(last.kmh) > last.t) lo = p.power; else hi = p.power;
  }
}

// 曲線阻力換成減速度（m/s²）：這個數除以半徑（公尺）。762 公厘輪距小，過彎阻力也小
export const curveDrag = (vehicle) => (vehicle.system === 'afr' || vehicle.system === 'tsc' ? 3.9 : 5.9);

// 平地上全段煞車的減速度：車速 m/s → m/s²。煞車提示要跟車子的表現一致就用這一支。
// 煞車力隨車速變的車有 brake.curve：[[km/h, km/h/s], …]；高鐵沒給就用 700T 的形狀，越快越弱
export function brakeRate(vehicle, emergency = false) {
  const { serviceKmhs, emergencyKmhs, curve } = vehicle.brake, most = emergency ? emergencyKmhs : serviceKmhs;
  const points = curve?.[emergency ? 'emergency' : 'service'] ?? (vehicle.kind === 'hsr' ? [[70, most], [300, most * (emergency ? 0.72 : 0.452)]] : [[0, most]]);
  return (v) => {
    const kmh = v * 3.6, i = points.findIndex(([x]) => x > kmh);
    if (i <= 0) return points.at(i)[1] / 3.6;
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    return (y0 + (y1 - y0) * (kmh - x0) / (x1 - x0)) / 3.6;
  };
}

export function createTrain(vehicle, { load = 0.4, pushing = false } = {}) {
  const K = { ...BASE, ...KIND[vehicle.kind], ...vehicle.respond };
  const { loco, brake: B } = vehicle;
  const units = loco?.count ?? 0;
  const n = loco ? Math.max(units, vehicle.cars) : 1; // 動力分散式當成一個剛體，機車牽引的逐車算
  const own = Uint8Array.from({ length: n }, (_, i) => // 有動力的那幾節
    !loco || (vehicle.kind === 'pushpull' ? i === 0 || i === n - 1 : pushing ? i >= n - units : i < units));
  const cab = own.indexOf(1);

  const array = () => new Float64Array(n);
  const mass = array(), inertia = array(), length = array(), slope = array(), bend = array();
  const vel = array(), gap = array(), link = array(), pipe = array(), cylinder = array(), store = array();
  const coaches = n - units || 1;
  let tare = 0, total = 0, weight = 0, drivenT = 0;
  for (let i = 0; i < n; i++) {
    const isLoco = loco && own[i];
    const empty = isLoco ? loco.massT : loco ? (vehicle.massT - loco.massT * units) / coaches : vehicle.massT;
    const spin = 1 + (own[i] ? K.rot : 0.05);
    length[i] = isLoco ? loco.lengthM : loco ? (vehicle.lengthM - loco.lengthM * units) / coaches : vehicle.lengthM;
    mass[i] = empty * (isLoco ? 1 : 1 + K.payload * load);
    inertia[i] = mass[i] * spin;
    tare += empty * spin; total += inertia[i]; weight += mass[i];
    if (own[i]) drivenT += mass[i] * K.driven;
  }

  // ---- 牽引 ----
  const [ra, rb, rc, rd] = K.drag;
  const aero = rc + rd * vehicle.lengthM / 20;
  const bendDrag = curveDrag(vehicle);
  const compensated = !loco && K.drive === 'electric'; // 出力與煞車隨載客量補償
  const accel = vehicle.accelKmhs / 3.6, vmax = vehicle.vmaxKmh / 3.6;
  const ramp = accel / K.jerk; // 起步越快的車，出力升得越久，才不會頓
  const wired = K.drive === 'electric' || K.drive === 'diesel'; // 有牽引馬達的才有主電路
  const p = {
    vmax, accel, upS: Math.max(K.upS, ramp), cutS: Math.max(K.cutS, ramp / 2), readyS: wired ? K.closeS + K.fluxS : 0, taps: vehicle.taps,
    shift: vehicle.kind === 'dmu' ? 18 : Infinity, geared: vehicle.system === 'afr', // 林鐵的蒸汽機車是齒輪式，全軸驅動
    inertia: compensated ? total : tare, power: vehicle.powerKw * K.eff, start: 0,
    resist: (v) => (compensated ? weight : vehicle.massT) * (ra + rb * v) + aero * v * v,
    top: (v) => clamp((1.06 - v / vmax) / 0.03, 0, 1),
    pull: (v) => Math.min(p.start, p.power / Math.max(v, 0.1), 0.95 * gripAt(v)) * p.top(v),
  };
  p.start = loco ? loco.tractiveKN * units * K.boost : p.inertia * accel + p.resist(4);
  // 乾軌上只有連桿式蒸汽機車全開會空轉，半開拉得住
  const dryLimit = K.drive === 'steam' ? (p.geared ? 1.6 : 1.04) * p.start : Math.max(drivenT * G * adhesionAt(0) * K.grip, 1.1 * p.start);
  // 糖鐵限速 10～15 又幾乎沒有坡，空的小客車很輕，照機車的牽引力全出一下就超過。起步不快過車種表的加速度；甘蔗車夠重，碰不到這個上限
  if (loco && vehicle.system === 'tsc') p.start = Math.min(p.start, p.inertia * accel + p.resist(4));
  const gripAt = (v) => dryLimit * adhesionAt(v) / adhesionAt(0);
  if (vehicle.accelStages) fitStages(p, vehicle.accelStages);
  const wheelMass = drivenT * K.rot;

  // ---- 軔機 ----
  const piped = B.type === 'auto' || B.type === 'steam'; // 自動空氣軔機：指令靠軔管減壓往後傳
  // 電氣指令的軔機：指令先照衝動限制爬升（climb 秒由零到全軔、fall 秒退完），軔缸再慢半拍；連同 waitS 的平均延遲就是 buildS
  const rest = B.buildS - K.waitS, climb = 1.3 * rest, fall = 1.3 * B.releaseS;
  const fill = piped ? B.buildS / 2.3 - K.waitS : 0.35 * rest, vent = B.releaseS * (piped ? 1 / 2.3 : 0.35);
  const quick = fill * (piped ? 0.8 : 0.6); // 緊急煞車灌氣快一點
  const antiskid = B.type === 'ep';
  const biteV = Math.min(1.5, 0.08 * vmax); // 慢到這附近閘瓦就變緊
  const serviceAt = brakeRate(vehicle), emergencyAt = brakeRate(vehicle, true), fullMax = serviceAt(0), panicMax = emergencyAt(0);
  const magnet = vehicle.kind === 'tram' ? 0.4 * panicMax : 0; // 軌道煞車不靠輪軌黏著
  const dynamic = B.dynamic === 'regen';
  const regenPeak = inertia[cab] * fullMax;
  const regenAt = (v) => Math.min(regenPeak, 1.6 * vehicle.powerKw / Math.max(v, 0.1)) * clamp((v * 3.6 - K.fade[1]) / (K.fade[0] - K.fade[1]), 0, 1);
  // 軔管減壓換成這一節該有的減速度
  const reduction = (i, full, panic) => (pipe[i] < 250 ? panic : full * clamp((PIPE - 12 - pipe[i]) / 128, 0, 1));
  const draw = 128 / fullMax; // 軔缸每 1 m/s² 要從副風缸拿走幾 kPa

  const state = {
    s: 0, v: 0, a: 0, jerk: 0, stopAccel: 0, sway: 0, wheel: 0, slip: 0, slide: 0, amps: 0, compressor: false,
    forces: { traction: 0, electric: 0, air: 0, resist: 0, grade: 0 },
    pressure: { main: 850, pipe: PIPE, cylinder: 0, ...(piped && { aux: PIPE }) },
    contact: null, tap: 0, engine: null, steam: null, coupler: { force: 0, jolt: 0 },
  };
  let mover, inp, live, rail, tunnel, left, pos, used;
  let since, waited, slipV, torque, slideV, valve, order, elec, regenF, relief, straight, track, felt, feltSlow, swayV;

  function reset(v = 0, s = 0) {
    mover = DRIVE[K.drive](p);
    inp = {}; live = true; rail = torque = valve = 1; pos = s;
    left = tunnel = used = since = slipV = slideV = elec = regenF = relief = straight = track = felt = feltSlow = swayV = 0;
    // 停著就從全軔開始，第一格才不會溜走
    order = v ? 0 : fullMax; waited = v ? 0 : 1;
    vel.fill(v); gap.fill(0); link.fill(0); cylinder.fill(order); pipe.fill(piped && !v ? PIPE - 140 : PIPE); store.fill(PIPE);
    state.stopAccel = state.sway = state.coupler.jolt = 0;
    state.engine = mover.engine ?? null; state.steam = mover.steam ?? null;
    return publish(0);
  }

  function tick(h) {
    const speed = Math.abs(vel[0]), emergency = !!inp.emergency;
    const patch = rail < 1 ? 1 + 0.25 * Math.sin(pos * 0.17) * Math.sin(pos * 0.043) : 1; // 濕軌有些地方特別滑
    const wet = Math.min(1, rail * patch) + (inp.sand ? 0.25 : 0), driveMax = gripAt(speed) * wet; // 撒砂在乾軌上也有用
    const regen = dynamic && !(K.airOnly && inp.brake > 0);

    let power = clamp(inp.power || 0, 0, 1), brake = emergency ? 1 : clamp(inp.brake || 0, 0, 1), call = power > 0;
    if (inp.holdKmh > 0) {
      const over = speed - inp.holdKmh / 3.6;
      power *= clamp(-over / 0.8, 0, 1);
      if (regen) brake = Math.max(brake, 0.6 * clamp((over - 0.15) / 0.6, 0, 1));
    }
    const dir = Math.sign(inp.reverser ?? 1);
    if (emergency || !dir || vel[0] * dir < -1.5 || (brake > 0 && !loco) || (!live && K.drive === 'electric')) power = 0, call = false;

    // ---- 主電路：先合接觸器，再等磁通起來才有力；定速與電軔時一直合著，力退乾淨才斷開 ----
    if (wired) {
      call ||= regen && brake > 0 && !emergency && regenAt(speed) > 0;
      since = (live || K.drive === 'diesel') && (call || regenF > 1 || (since && mover.load() > 0.01)) ? since + h : 0;
    }
    const ready = since >= p.readyS;

    // ---- 牽引與空轉：除了蒸汽機車，空轉太多會自己收一點力再試 ----
    const cutoff = dir ? inp.cutoff || clamp(0.75 - 0.03 * speed, 0.25, 0.75) : 0;
    const force = mover.step(h, power, speed + slipV, cutoff, ready) * torque;
    let traction = force;
    if (slipV > 0 || force > driveMax) {
      traction = driveMax * (1 - 0.5 * slipV / (slipV + 1.5));
      slipV = Math.max(0, slipV + (force - traction) / wheelMass * h);
    }
    if (K.drive !== 'steam') torque = slipV > 0.7 ? Math.max(0.1, torque - 1.5 * h) : Math.min(1, torque + 0.3 * h);

    // ---- 煞車指令：平地上連同行車阻力剛好是規格的減速度 ----
    const ease = p.resist(speed) / total;
    const full = Math.max(0, serviceAt(speed) - ease), panic = Math.max(0, emergencyAt(speed) - magnet - ease);
    waited = brake > 0 ? waited + h : 0;
    if (waited < K.waitS * (emergency ? 0.5 : 1)) brake = 0;
    if (piped) {
      const target = !brake ? PIPE : emergency ? 0 : PIPE - 40 - 100 * brake;
      const venting = target < pipe[0];
      pipe[0] += clamp((target - pipe[0]) / 0.4, emergency ? -900 : -45, 45) * h;
      for (let i = 1; i < n; i++) pipe[i] = lag(pipe[i], pipe[i - 1], h, (venting ? (emergency ? 0.07 : 0.18) : 0.4) * length[i] / 20);
    } else {
      // 坡道起步：給了電門、出力還頂不住坡度之前，軔先不放
      const hold = !vel[0] && power > 0 && traction + dir * state.forces.grade < 0;
      const want = hold ? order : emergency && brake ? panic : brake * full;
      order = slew(order, want, (emergency ? panicMax / 0.6 : fullMax) * h / climb, fullMax * h / fall);
      pipe[0] = lag(pipe[0], emergency ? 0 : B.gauge ? PIPE - 140 * clamp(order / full, 0, 1) : PIPE, h, emergency ? 0.3 : B.gauge ? 0.4 : 3);
    }

    // ---- 電軔先做，不夠的氣軔補；低速時電軔退場，氣軔慢半拍才接上 ----
    const asked = piped ? reduction(cab, full, panic) : order;
    const able = regen && live && !emergency ? Math.min(regenAt(speed), 0.85 * driveMax) : 0;
    elec = lag(elec, asked, h, fill);
    regenF = Math.min(lag(regenF, ready ? Math.min(0.95 * inertia[cab] * elec, able) : 0, h, 0.1), regenF + regenPeak * h / climb);
    relief = lag(relief, Math.min(0.95 * asked, able / inertia[cab]), h, 0.15);
    straight = lag(straight, clamp(inp.independent || 0, 0, 1) * full, h, 0.6);
    let wheels = 0;
    for (let i = 0; i < n; i++) {
      const was = cylinder[i], ask = (piped ? reduction(i, full, panic) : order) - (i === cab ? relief : 0);
      const to = Math.min(ask, panicMax * store[i] / PIPE);
      cylinder[i] = lag(was, to, h, to < was ? vent : emergency ? quick : fill);
      // 客車的副風缸：軔缸排掉的氣要等軔管慢慢補，一直緊緊鬆鬆就補不及。機車的軔缸由主風缸供氣，用不完
      if (piped && !own[i]) {
        const gain = Math.max(0, pipe[i] - store[i] + draw * cylinder[i]) * h / 30;
        store[i] += gain - draw * Math.max(0, was - cylinder[i]);
        used += gain;
      }
      wheels += inertia[i] * Math.max(cylinder[i], own[i] * straight);
    }

    // ---- 滑走：有防滑的車自己放軔再壓，老車要司機鬆一下 ----
    const press = (compensated ? 1 : tare / total) * (1 + K.bite / (1 + (speed / biteV) ** 2));
    wheels = (wheels * press + regenF) * valve;
    const wheelsMax = weight * G * adhesionAt(speed) * K.grip * wet;
    let grab = valve;
    if (speed > 0.3 && (slideV > 0 || wheels > wheelsMax)) {
      const held = wheelsMax * (1 - 0.35 * slideV / (slideV + 2));
      slideV = clamp(slideV + (wheels - held) / (weight * K.rot) * h, 0, speed);
      grab *= held / wheels;
    } else slideV = 0;
    if (antiskid) valve = slideV > 0.6 + 0.05 * speed ? Math.max(0.4, valve - 2 * h) : Math.min(1, valve + 0.6 * h);
    track = slew(track, (emergency && brake) || inp.trackBrake ? magnet : 0, magnet * h / 0.4, magnet * h / 0.2);

    // ---- 車鉤：間隙裡沒有力，拉緊或頂上才有 ----
    for (let i = 0; i < n - 1; i++) {
      const stretch = gap[i] > K.slack ? gap[i] - K.slack : gap[i] < -K.slack ? gap[i] + K.slack : 0;
      const dv = vel[i] - vel[i + 1], pair = inertia[i] * inertia[i + 1] / (inertia[i] + inertia[i + 1]);
      if (stretch && !link[i]) state.coupler.jolt = Math.max(state.coupler.jolt, Math.abs(dv) * 4 / (4 + i));
      const f = pair * (K.stiff * stretch + K.damp * dv);
      link[i] = stretch > 0 ? Math.max(1e-6, f) : stretch < 0 ? Math.min(-1e-6, f) : 0;
    }

    // ---- 逐車積分：阻力與煞車只會把車停住，不會往回推 ----
    const before = vel[0], still = 0.018 / (1 + (speed / 0.4) ** 2);
    let dragF = 0, slopeF = 0, airF = 0;
    for (let i = 0; i < n; i++) {
      const u = vel[i], m = mass[i], wind = loco ? (i ? 0 : rc) + rd * length[i] / 20 : aero;
      const down = -m * G * slope[i] / 1000;
      const drag = m * (ra + rb * Math.abs(u) + still + bendDrag * bend[i]) + wind * (1 + 0.5 * tunnel) * u * u;
      const air = inertia[i] * (Math.max(cylinder[i], own[i] * straight) * press * grab + track);
      const f = down + (i ? link[i - 1] : 0) - (i < n - 1 ? link[i] : 0) + own[i] * dir * traction / (units || 1);
      const free = u + f / inertia[i] * h, stop = (drag + air + (i === cab ? regenF * grab : 0)) / inertia[i] * h;
      // 車鉤回彈與軔力相抵後仍會留下約 10⁻¹⁶ m/s 的捨入誤差，車長號訊會一直等不到靜止。
      vel[i] = free > stop ? free - stop : free < -stop ? free + stop : 0;
      if (air > 0 && Math.abs(vel[i]) < 1e-12) vel[i] = 0;
      dragF += drag; slopeF += down; airF += air;
    }
    for (let i = 0; i < n - 1; i++) gap[i] += (vel[i] - vel[i + 1]) * h;
    pos += vel[0] * h;

    // ---- 感受：a、jerk 是車頭的，sway 是車體掛在彈簧上前後晃 ----
    if (!vel[0] && before) state.stopAccel = felt;
    felt = lag(felt, (vel[0] - before) / h, h, 0.08);
    feltSlow = lag(feltSlow, felt, h, 0.15);
    swayV += (-32 * state.sway - 2.6 * swayV - felt) * h;
    state.sway += swayV * h;
    state.coupler.jolt *= 1 - 4 * h;
    const F = state.forces;
    F.traction = dir * traction; F.electric = regenF * grab; F.air = airF; F.resist = dragF; F.grade = slopeF;
  }

  function publish(dt) {
    const speed = Math.abs(vel[0]), air = state.pressure, filled = air.cylinder;
    state.v = vel[0];
    state.s = pos + vel[0] * left;
    state.a = felt;
    state.jerk = (felt - feltSlow) / 0.15;
    state.slip = slipV / (slipV + 1);
    state.slide = slideV / (slideV + 1);
    state.wheel = Math.max(0, speed + slipV - slideV);
    state.coupler.force = link[0];
    state.amps = K.amps * (regenF > 1 ? -Math.min(1.2, regenF / (regenAt(speed) + 1)) : mover.load() * torque);
    state.contact = wired ? since >= K.closeS : null; // 沒有主電路的車（柴液、蒸汽）是 null
    state.tap = mover.tap?.() ?? 0;
    air.pipe = pipe[0];
    air.cylinder = Math.max(cylinder[cab], straight) / panicMax * 420; // 緊急全壓約 420 kPa
    if (piped) { // 最空的那一節
      air.aux = PIPE;
      for (let i = 0; i < n; i++) if (!own[i]) air.aux = Math.min(air.aux, store[i] - draw * cylinder[i]);
    }
    air.main = clamp(air.main - Math.max(0, air.cylinder - filled) * 0.12 - used * 0.05 + (state.compressor ? 9 : -0.4) * dt, 600, 900);
    used = 0;
    state.compressor = air.main < (state.compressor ? 890 : 780);
    return state;
  }

  function step(dt, input = {}, env = {}) {
    inp = input;
    live = env.power !== false;
    rail = env.adhesion ?? 1;
    let m = env.m ?? pos;
    tunnel = +env.tunnel?.(m) || 0;
    for (let i = 0; i < n; i++) {
      const tail = m - length[i];
      slope[i] = env.grade?.(tail, m) || 0;
      bend[i] = Math.abs(env.curvature?.(tail, m) || 0);
      m = tail;
    }
    left += dt;
    while (left >= STEP - 1e-9) { tick(STEP); left -= STEP; }
    return publish(dt);
  }

  reset();
  return { step, state, reset };
}
