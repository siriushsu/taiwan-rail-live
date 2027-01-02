// 開列車的物理。用法：node --test scripts/check_drive_physics.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTrain, brakeRate, STEP } from '../drive/core/physics.js';
import { VEHICLES, byId, withConsist } from '../drive/data/vehicles.js';

const KMH = 3.6;
const COAST = { power: 0, brake: 0 };
const downhill = (permille) => ({ grade: () => -permille });
const near = (got, want, tol, label, slack = 0) =>
  assert.ok(Math.abs(got - want) <= Math.max(tol * want, slack), `${label}：要 ${want.toFixed(2)}，得到 ${got.toFixed(2)}（差 ${((got / want - 1) * 100).toFixed(1)}%）`);

// 從 v0（km/h）開始照 input 開，直到 done 或時間到；input 可以是隨秒數變的函式
function drive(train, input, { env = {}, done = () => false, max = 600, each } = {}) {
  const at = typeof input === 'function' ? input : () => input;
  for (let i = 0; i < max * 120; i++) {
    const state = train.step(STEP, at(i * STEP), env);
    each?.(state, (i + 1) * STEP);
    if (done(state, (i + 1) * STEP)) return (i + 1) * STEP;
  }
  return Infinity;
}
function rolling(id, kmh, options = { load: 0 }) {
  const train = createTrain(typeof id === 'string' ? byId(id) : id, options);
  train.reset(kmh / KMH);
  return train;
}
// 停著、煞車已經鬆開
function ready(id, options = { load: 0 }) {
  const train = rolling(id, 0, options);
  drive(train, COAST, { max: 25 });
  return train;
}
const stopping = (id, kmh, input, env = {}) => {
  const train = rolling(id, kmh);
  const time = drive(train, input, { env, done: (s) => s.v <= 0, max: 900 });
  return Number.isFinite(time) ? train.state.s : Infinity;
};
// 兩個車速之間的平均減速度 km/h/s。從更快開始煞，量的時候軔力已經建立
function meanBrake(id, input, from, to) {
  const { buildS, serviceKmhs, emergencyKmhs } = (id.brake ? id : byId(id)).brake;
  const train = rolling(id, from + 2 * buildS * (input.emergency ? emergencyKmhs : serviceKmhs));
  let t1, t2;
  drive(train, input, { max: 900, done: (s, t) => { if (!t1 && s.v * KMH <= from) t1 = t; if (s.v * KMH <= to) t2 = t; return t2; } });
  return (from - to) / (t2 - t1);
}

// ---- 跟車種表對帳 ----

test('全部車種：起步、常用與緊急煞車跟車種表的數字差 5% 以內', () => {
  for (const v of VEHICLES) {
    if (!v.loco) {
      let best = 0;
      drive(ready(v), { power: 1 }, { max: 12, each: (s) => { best = Math.max(best, s.a * KMH); } });
      near(best, v.accelKmhs, 0.05, `${v.id} 起步`);
    }
    const from = Math.min(70, v.vmaxKmh * 0.7), to = from * 0.35;
    near(meanBrake(v, { brake: 1 }, from, to), v.brake.serviceKmhs, 0.05, `${v.id} 常用煞車`);
    near(meanBrake(v, { emergency: true }, from, to), v.brake.emergencyKmhs, 0.05, `${v.id} 緊急煞車`);
  }
});

test('全部車種：常用煞車距離＝空走加等減速，差 5% 或 2 公尺以內；緊急更短', () => {
  for (const v of VEHICLES) {
    const kmh = v.kind === 'hsr' ? 70 : v.vmaxKmh * 0.8, v0 = kmh / KMH;
    const service = stopping(v, kmh, { brake: 1 });
    near(service, v0 * v.brake.buildS + v0 * v0 / 2 / (v.brake.serviceKmhs / KMH), 0.05, `${v.id} ${kmh.toFixed(0)} km/h 常用煞車距離`, 2);
    const emergency = stopping(v, kmh, { emergency: true }), ideal = v0 * v0 / 2 / (v.brake.emergencyKmhs / KMH);
    assert.ok(emergency < service && emergency > ideal * 0.99 && emergency < ideal * 1.05 + v0 * v.brake.buildS, `${v.id} 緊急煞車距離 ${emergency.toFixed(0)}`);
  }
});

test('全部車種：平地開得到最高速，不會超過太多', () => {
  for (const v of VEHICLES) {
    const train = ready(v, {});
    drive(train, { power: v.kind === 'steam' ? 0.7 : 1 }, { max: 900 });
    assert.ok(train.state.v * KMH > v.vmaxKmh * 0.97 && train.state.v * KMH < v.vmaxKmh * 1.065, `${v.id} ${(train.state.v * KMH).toFixed(1)}`);
  }
});

test('公開的分段平均加速度：到各速度的時間差 5% 以內', () => {
  const table = {
    emu100: [['0-50', 1.41], ['0-120', 0.67]],
    emu700: [['0-50', 2.52], ['50-100', 1.44]],
    emu800: [['0-50', 2.52], ['50-110', 1.44], ['110-130', 0.72]],
    emu900: [['0-50', 2.52], ['50-110', 1.44], ['110-130', 0.72]],
    emu3000: [['0-30', 2.52], ['0-130', 1.08]],
    temu1000: [['0-50', 1.88], ['0-130', 0.72]],
    temu2000: [['0-50', 1.84], ['0-130', 1.19]],
  };
  for (const [id, stages] of Object.entries(table)) {
    const train = ready({ ...byId(id), accelStages: stages.map(([rangeKmh, kmhs]) => ({ rangeKmh, kmhs })) });
    const reached = { 0: 0 }, expected = { 0: 0 };
    let best = 0;
    drive(train, { power: 1 }, { max: 300, each: (s, t) => { best = Math.max(best, s.a * KMH); for (let k = 10; k <= 130; k += 10) if (s.v * KMH >= k) reached[k] ??= t; } });
    near(best, byId(id).accelKmhs, 0.05, `${id} 起步`);
    for (const [range, kmhs] of stages) {
      const [from, to] = range.split('-').map(Number);
      expected[to] = expected[from] + (to - from) / kmhs;
      near(reached[to], expected[to], 0.05, `${id} 0 到 ${to} km/h 的秒數`);
    }
  }
});

test('700T：煞車力隨速度變，300 km/h 約 0.34、70 以下 0.75 m/s²', () => {
  near(brakeRate(byId('700t'))(300 / KMH), 0.34, 0.05, '300 km/h 常用');
  near(meanBrake('700t', { brake: 1 }, 299, 290) / KMH, 0.35, 0.05, '290～299 實測');
  near(meanBrake('700t', { brake: 1 }, 68, 40) / KMH, 0.75, 0.05, '70 以下實測');
  near(stopping('700t', 300, { emergency: true }), 3780, 0.05, '300 km/h 緊急煞車距離');
});

test('有分段煞車表的車照表走', () => {
  const old = byId('shinkansen0'), steps = (list) => list.flatMap(([from, to, kmhs]) => [[from + 2, kmhs], [to, kmhs]]);
  const table = { service: [[0, 70, 2.6], [70, 110, 2.4], [110, 160, 1.9], [160, 220, 1.5]], emergency: [[0, 70, 3.8], [70, 110, 3.5], [110, 160, 2.8], [160, 220, 2.1]] };
  const train = { ...old, brake: { ...old.brake, curve: { service: steps(table.service), emergency: steps(table.emergency) } } };
  for (const [kind, input] of [['service', { brake: 1 }], ['emergency', { emergency: true }]])
    for (const [from, to, kmhs] of table[kind]) near(meanBrake(train, input, to - 8, Math.max(from + 6, 20)), kmhs, 0.05, `${kind} ${from}～${to} km/h`);
});

// ---- 手感 ----

test('段位切換：出力要時間建立，也要時間切斷', () => {
  for (const [id, build] of [['emu3000', 1.5], ['c381', 1.2], ['danhai', 1], ['dr1000', 3.5], ['e200', 4], ['r100', 8]]) {
    const train = rolling(id, 25);
    let peak = 0;
    drive(train, { power: 1 }, { max: 20, each: (s) => { peak = Math.max(peak, s.forces.traction); } });
    const again = rolling(id, 25);
    const up = drive(again, { power: 1 }, { done: (s) => s.forces.traction > peak * 0.9 });
    assert.ok(up > build * 0.8 && up < build * 1.7, `${id} 建立 ${up.toFixed(1)} 秒`);
    drive(train, COAST, { max: 0.15 });
    assert.ok(train.state.forces.traction > 0, `${id} 不會瞬間歸零`);
    drive(train, COAST, { max: 5.5 });
    assert.ok(train.state.forces.traction < peak * 0.02, `${id} 切得斷`);
  }
});

// 0.1 秒內加速度變了多少
const jerkOf = (train, input, options) => {
  const past = [];
  let most = 0;
  drive(train, input, { ...options, each: (s) => { past.push(s.a); if (past.length > 12) most = Math.max(most, Math.abs(s.a - past.shift()) / 0.1); } });
  return most;
};

test('給電門：先合接觸器、過 0.2～0.9 秒才有力，不會頓；收得快，力退乾淨才斷開', () => {
  for (const v of VEHICLES) {
    const wired = !['dmu', 'forest', 'steam'].includes(v.kind) && v.id !== 'dhl100', train = ready(v);
    let on, pull, off, open;
    drive(train, { power: 1 }, { max: 6, each: (s, t) => { if (s.contact) on ??= t; if (s.forces.traction > 1) pull ??= t; } });
    assert.ok(wired ? on : train.state.contact === null, `${v.id} 有沒有主電路`);
    if (!wired) continue;
    assert.ok(on >= 0.1 && on < 0.45 && pull > on + 0.1 && pull > 0.2 && pull < 0.95, `${v.id} 接觸器 ${on?.toFixed(2)}、有力 ${pull?.toFixed(2)} 秒`);
    if (!v.loco) assert.ok(jerkOf(ready(v), { power: 1 }, { max: 6 }) < (v.free ? 3 : 1.4), `${v.id} 起步衝動`);
    const peak = train.state.forces.traction;
    drive(train, COAST, { max: 5, each: (s, t) => { if (s.forces.traction < peak * 0.1) off ??= t; if (!s.contact) open ??= t; } });
    assert.ok(off < 1.5 && open > off, `${v.id} 收掉 ${off?.toFixed(2)}、斷開 ${open?.toFixed(2)} 秒`);
  }
});

test('柴電機車：引擎先升速，力慢半拍才來', () => {
  for (const id of ['r20', 'r100', 'r200', 's200']) {
    const start = ready(id);
    let peak = 0, loud, pull;
    drive(ready(id), { power: 1 }, { max: 30, each: (s) => { peak = Math.max(peak, s.forces.traction); } });
    drive(start, { power: 1 }, { max: 30, each: (s, t) => { if (s.engine.rpm > 0.2) loud ??= t; if (s.forces.traction > peak * 0.2) pull ??= t; } });
    assert.ok(pull > loud + 0.5, `${id} 引擎 ${loud.toFixed(1)}、有力 ${pull.toFixed(1)} 秒`);
  }
});

test('分段的車：抽頭、整流橋、弱磁一段一段升，每升一段力跳一下；0 系跑到一半給電門要從第一段追', () => {
  for (const [id, steps] of [['shinkansen0', 25], ['e200', 3], ['emu100', 4], ['emu400', 4]]) {
    const v = byId(id), seen = [];
    let tap = 0, was = 0, kick = 0;
    drive(ready(v), { power: 1 }, { max: 600, done: (s) => s.v * KMH > Math.min(v.vmaxKmh * 0.93, 168), each: (s, t) => {
      if (s.tap !== tap) { seen.push(tap = s.tap); if (t > 8) kick = Math.max(kick, s.forces.traction / was - 1); }
      was = s.forces.traction;
    } });
    assert.deepEqual(seen, Array.from({ length: steps }, (_, i) => i + 1), id);
    assert.ok(kick > 0.04 && kick < 0.2, `${id} 升段跳 ${(kick * 100).toFixed(0)}%`);
  }
  assert.equal(drive(ready('emu3000'), { power: 1 }, { max: 60, done: (s) => s.tap }), Infinity);
  const again = rolling('shinkansen0', 100);
  const wait = drive(again, { power: 1 }, { done: (s) => s.forces.traction > 5 });
  assert.ok(wait > 1.5 && wait < 4, `追段 ${wait.toFixed(1)} 秒`);
  assert.ok(drive(rolling('700t', 100), { power: 1 }, { done: (s) => s.forces.traction > 5 }) < 1);
});

test('常用煞車的衝動：電車不超過 1.8 m/s³；沒有速限的雪橇跑得快，煞得比電車猛', () => {
  for (const v of VEHICLES.filter((x) => !x.loco && x.brake.type === 'ep')) {
    const train = rolling(v, v.vmaxKmh * 0.7);
    drive(train, COAST, { max: 1 });
    const most = jerkOf(train, { brake: 1 }, { done: (s) => s.v * KMH < 15 });
    assert.ok(most < (v.free ? 5 : 1.8), `${v.id} ${most.toFixed(2)}`);
  }
});

test('司軔閥不含電軔的車：拉軔機只有氣軔，定速往下調才有電軔', () => {
  const electric = (id, input) => { const train = rolling(id, 60); drive(train, input, { max: 3 }); return train.state.forces.electric; };
  assert.equal(electric('emu500', { brake: 0.7 }), 0);
  assert.ok(electric('emu500', { power: 1, holdKmh: 40 }) > 20);
  assert.ok(electric('emu700', { brake: 0.7 }) > 50);
});

test('自動空氣軔機：連續緊鬆補氣來不及，緊急軔變弱；等一會兒就補回來', () => {
  for (const id of ['e200', 'r100', 'ct273', 'dl38']) {
    const v = byId(id), env = downhill(v.brake.serviceKmhs / KMH / 9.81 * 900);   // 陡坡，煞著也維持車速
    const panic = (cycles, rest = 0) => {
      const train = rolling(v, v.vmaxKmh / 2);
      for (let i = 0; i < cycles; i++) { drive(train, { brake: 1 }, { env, max: 6 }); drive(train, COAST, { env, max: 6 }); }
      drive(train, COAST, { env: downhill(0), max: rest });
      let most = 0;
      drive(train, { emergency: true }, { env, max: 7, each: (s) => { most = Math.max(most, s.forces.air); } });
      return most;
    };
    const fresh = panic(0), tired = panic(3), again = panic(3, 150);
    assert.ok(tired < fresh * 0.88 && tired > fresh * 0.5, `${id} 剩 ${(tired / fresh * 100).toFixed(0)}%`);
    assert.ok(again > fresh * 0.96, `${id} 補回 ${(again / fresh * 100).toFixed(0)}%`);
  }
});

test('自動空氣軔機：鬆軔比緊軔慢', () => {
  for (const id of ['e200', 'r100', 'ct273']) {
    const train = rolling(id, 70);
    let full = 0;
    drive(rolling(id, 70), { brake: 1 }, { max: 12, each: (s) => { full = Math.max(full, s.forces.air); } });
    const on = drive(train, { brake: 1 }, { done: (s) => s.forces.air > full / 2 });
    drive(train, { brake: 1 }, { max: 8 });
    const off = drive(train, COAST, { done: (s) => s.forces.air < full / 2 });
    assert.ok(off > on * 1.2, `${id} 緊 ${on.toFixed(1)}、鬆 ${off.toFixed(1)} 秒`);
  }
});

test('煞車有空走：剛拉的那一下幾乎沒反應', () => {
  for (const id of ['c381', 'emu800', 'dr1000', 'e200', 'ct273', 'dl39']) {
    const { buildS, serviceKmhs } = byId(id).brake, train = rolling(id, 30), full = serviceKmhs / KMH;
    drive(train, { brake: 1 }, { max: buildS * 0.2 });
    assert.ok(-train.state.a < full * 0.25, `${id} 一開始 ${train.state.a.toFixed(2)}`);
    drive(train, { brake: 1 }, { max: buildS * 2.2 });
    assert.ok(-train.state.a > full * 0.85, `${id} 之後 ${train.state.a.toFixed(2)}`);
  }
});

test('低速電軔換氣軔：先鬆一下，再咬住', () => {
  for (const id of ['emu700', 'emu3000', 'c381', '700t', 'danhai']) {
    const train = rolling(id, 45);
    let steady = 0, soft = Infinity, last = 0;
    drive(train, { brake: 0.8 }, { done: (s) => s.v <= 0, each: (s) => {
      if (Math.abs(s.v * KMH - 35) < 1) { steady = -s.a; assert.ok(s.forces.electric > s.forces.air * 5, `${id} 高速靠電軔`); }
      if (s.v * KMH > 0.5 && s.v * KMH < 30) { soft = Math.min(soft, -s.a); last = -s.a; }
    } });
    assert.ok(soft < steady * 0.95 && soft > steady * 0.7, `${id} 交接 ${soft.toFixed(2)}／${steady.toFixed(2)}`);
    assert.ok(last > soft * 1.08, `${id} 停前咬住 ${last.toFixed(2)}`);
    assert.ok(train.state.forces.electric < 1 && train.state.pressure.cylinder > 100);
  }
});

test('停下那一刻車體會回彈，段位先減再停就輕很多', () => {
  const rebound = (input) => {
    const train = rolling('emu3000', 40);
    drive(train, input, { done: (s) => s.v <= 0 });
    let back = 0;
    drive(train, { brake: 1 }, { max: 3, each: (s) => { back = Math.min(back, s.sway); } });
    assert.equal(train.state.v, 0);
    assert.ok(Math.abs(train.state.sway) < 0.001, '三秒內晃完');
    return { back: -back, stop: -train.state.stopAccel };
  };
  const hard = rebound({ brake: 1 });
  let eased = false;
  const train = rolling('emu3000', 40);
  drive(train, () => { eased ||= train.state.v * KMH < 9; return { brake: eased ? 0.25 : 1 }; }, { done: (s) => s.v <= 0 });
  assert.ok(hard.back > 0.008 && hard.stop > 0.9, `急停回彈 ${hard.back.toFixed(3)} 公尺`);
  assert.ok(-train.state.stopAccel < hard.stop * 0.5, `減段停車 ${train.state.stopAccel.toFixed(2)}`);
});

test('機車牽引：煞車從前面傳到後面，車鉤先頂上；編組越長越慢', () => {
  const freight = byId('e200'), alone = { ...freight, cars: 1, massT: freight.loco.massT, lengthM: freight.loco.lengthM };
  const half = (v) => { const train = rolling(v, 60); return drive(train, { brake: 1 }, { done: (s) => -s.a > v.brake.serviceKmhs / KMH / 2 }); };
  assert.ok(half(freight) > half(alone) + 0.3, `單機 ${half(alone).toFixed(2)} 秒、${freight.cars} 節 ${half(freight).toFixed(2)} 秒`);

  const train = rolling('e200', 60);
  let push = 0, jolt = 0;
  drive(train, { brake: 1 }, { max: 5, each: (s) => { push = Math.min(push, s.coupler.force); jolt = Math.max(jolt, s.coupler.jolt); } });
  assert.ok(push < -10 && jolt > 0.02, `頂上 ${push.toFixed(0)} kN、撞擊 ${jolt.toFixed(2)} m/s`);

  const start = ready('e200');
  let pull = 0;
  drive(start, { power: 1 }, { max: 12, each: (s) => { pull = Math.max(pull, s.coupler.force); } });
  assert.ok(pull > 80, `起步拉緊 ${pull.toFixed(0)} kN`);
});

test('柴油車：起步慢，液聯換直聯時有一段空檔', () => {
  const train = ready('dr1000');
  const moving = drive(train, { power: 1 }, { done: (s) => s.v * KMH > 1 });
  const electric = drive(ready('emu500'), { power: 1 }, { done: (s) => s.v * KMH > 1 });
  assert.ok(moving > electric + 1, `柴油 ${moving.toFixed(1)} 秒、電車 ${electric.toFixed(1)} 秒才動`);
  assert.equal(train.state.engine.gear, 1);
  let gap = 0;
  drive(train, { power: 1 }, { max: 200, done: (s) => s.v * KMH > 75, each: (s) => { if (s.forces.traction < 2) gap += STEP; } });
  assert.equal(train.state.engine.gear, 2);
  assert.ok(gap > 0.8 && gap < 2.5, `空檔 ${gap.toFixed(1)} 秒`);
});

test('蒸汽機車：汽門猛開會空轉，收掉就抓回來；慢慢開不會', () => {
  let slip = 0;
  const train = ready('ct273'), watch = { each: (s) => { slip = Math.max(slip, s.slip); } };
  drive(train, { power: 1 }, { max: 8, ...watch });
  assert.ok(slip > 0.5 && train.state.wheel > train.state.v * 1.5, `空轉 ${slip.toFixed(2)}`);
  drive(train, COAST, { max: 5 });
  assert.equal(train.state.slip, 0);
  slip = 0;
  drive(ready('ct273'), { power: 1, sand: true }, { max: 20, ...watch });
  assert.equal(slip, 0, '撒砂就壓得住');
  const gentle = ready('ct273');
  drive(gentle, (t) => ({ power: Math.min(0.7, 0.25 + t * 0.012) }), { max: 60, ...watch });
  assert.ok(slip < 0.05 && gentle.state.v * KMH > 45, `慢開 ${slip.toFixed(2)}、${(gentle.state.v * KMH).toFixed(0)} km/h`);
});

test('蒸汽機車：截止率開太大，汽壓撐不住；收短就省', () => {
  const run = (cutoff) => { const train = ready('ct273'); drive(train, { power: 0.8, cutoff }, { max: 300 }); return train.state; };
  const long = run(0.7), short = run(0.25);
  assert.ok(long.steam.boiler < 0.45 && short.steam.boiler > long.steam.boiler + 0.2, `汽壓 ${long.steam.boiler.toFixed(2)}／${short.steam.boiler.toFixed(2)}`);
  assert.ok(short.v > long.v);
  const train = ready('ct273'), before = train.state.steam.water;
  drive(train, { power: 0.6 }, { max: 60 });
  assert.ok(train.state.steam.water < before - 0.02, '水量會少');
});

test('雨天：重牽引空轉、輕一點或撒砂就不會；重煞車滑走，距離變長', () => {
  const rain = { adhesion: 0.6 };
  for (const id of ['e200', 'emu500', 'c381']) {
    const worst = (input, env) => { let slip = 0; const train = ready(id); drive(train, input, { env, max: 15, each: (s) => { slip = Math.max(slip, s.slip); } }); return { slip, v: train.state.v }; };
    const dry = worst({ power: 1 }, {}), wet = worst({ power: 1 }, rain);
    assert.equal(dry.slip, 0, `${id} 乾軌`);
    assert.ok(wet.slip > 0.3 && wet.v < dry.v, `${id} 雨天 ${wet.slip.toFixed(2)}`);
    assert.equal(worst({ power: 0.5 }, rain).slip, 0, `${id} 半段`);
    assert.ok(worst({ power: 1, sand: true }, rain).slip < wet.slip, `${id} 撒砂`);
  }
  const slide = (id, env) => { let most = 0; const train = rolling(id, 100); drive(train, { emergency: true }, { env, done: (s) => s.v <= 0, each: (s) => { most = Math.max(most, s.slide); } }); return { most, d: train.state.s }; };
  const dry = slide('emu3000', {}), wet = slide('emu3000', rain), frost = slide('emu3000', { adhesion: 0.3 });
  assert.equal(dry.most, 0);
  assert.ok(wet.most > 0.3 && wet.d > dry.d * 1.03, `雨 ${wet.d.toFixed(0)}、乾 ${dry.d.toFixed(0)} 公尺`);
  assert.ok(frost.d > dry.d * 1.6, `霜 ${frost.d.toFixed(0)} 公尺`);
});

// ---- 坡道、惰行、溜逸 ----

test('25‰ 上坡開得上去但變慢，下坡不煞越來越快', () => {
  for (const id of ['emu100', 'emu3000', 'dr3100', 'e200', 'r100', 'c381', '700t']) {
    const v = byId(id), up = { grade: () => 25 };
    const train = ready(id, {});
    drive(train, { power: 1 }, { env: up, max: 400 });
    assert.ok(train.state.v * KMH > 30, `${id} 上坡 ${(train.state.v * KMH).toFixed(0)} km/h`);
    if (v.vmaxKmh > 90) assert.ok(train.state.v * KMH < v.vmaxKmh * 0.95);

    const down = rolling(id, 40);
    drive(down, COAST, { env: downhill(25), max: 30 });
    near((down.state.v * KMH - 40) / 30, 0.0245 * 9.81 * KMH / 1.09, 0.12, `${id} 下坡惰行加速`);
    const flat = stopping(id, 60, { brake: 1 }), slope = stopping(id, 60, { brake: 1 }, downhill(25));
    assert.ok(slope > flat * 1.2 && Number.isFinite(slope), `${id} 下坡煞車 ${slope.toFixed(0)}、平地 ${flat.toFixed(0)} 公尺`);
  }
});

test('林鐵：62.5‰ 加急彎，乾軌起得了步', () => {
  for (const id of ['dl25', 'dl38', 'dl39', 'dl45', 'shay31']) {
    const env = { grade: () => 62.5, curvature: () => 1 / 45 }, train = rolling(id, 0, {});
    let back = 0;
    drive(train, { power: 1 }, { env, max: 120, each: (s) => { back = Math.min(back, s.s); } });
    assert.ok(train.state.v * KMH > 5 && back > -3, `${id} ${(train.state.v * KMH).toFixed(1)} km/h、溜 ${back.toFixed(1)} 公尺`);
  }
});

test('溜逸：煞住就一動也不動，鬆開在坡上會溜，平地不會', () => {
  for (const id of ['emu3000', 'e200', 'c381', 'ct273']) {
    const uphill = { grade: () => 25 }, train = rolling(id, 0);
    drive(train, { brake: 1 }, { env: uphill, max: 60 });
    assert.equal(train.state.v, 0); assert.equal(train.state.s, 0);
    drive(train, COAST, { env: uphill, max: 30 });
    assert.ok(train.state.v * KMH < -5, `${id} 往後溜 ${(train.state.v * KMH).toFixed(1)}`);
    drive(train, { brake: 1 }, { env: uphill, max: 60 });
    assert.equal(train.state.v, 0, `${id} 再煞住`);
    assert.equal(ready(id).state.s, 0, `${id} 平地`);
  }
});

test('坡道起步：電車、柴油客車等出力夠了才鬆軔，不會倒溜', () => {
  for (const id of ['emu3000', 'emu100', 'dr3100', 'e1000', 'c381', 'danhai', '700t']) {
    const train = rolling(id, 0, {});
    let back = 0;
    drive(train, { power: 1 }, { env: { grade: () => 25 }, max: 30, each: (s) => { back = Math.min(back, s.s); } });
    assert.ok(back > -0.02 && train.state.v * KMH > 5, `${id} 溜 ${back.toFixed(2)} 公尺、${(train.state.v * KMH).toFixed(0)} km/h`);
  }
});

test('斷電惰行：牽引與電軔都沒有，煞車改由氣軔接手，復電自己回來', () => {
  const dead = { power: false };
  const coast = rolling('emu3000', 100);
  drive(coast, { power: 1 }, { env: dead, max: 60 });
  assert.equal(coast.state.forces.traction, 0);
  assert.ok(coast.state.v * KMH > 88 && coast.state.v * KMH < 96, `一分鐘後 ${(coast.state.v * KMH).toFixed(1)} km/h`);

  const train = rolling('emu3000', 100);
  drive(train, { brake: 0.7 }, { max: 6 });
  const steady = -train.state.a;
  assert.ok(train.state.forces.electric > 100);
  let weak = Infinity;
  drive(train, { brake: 0.7 }, { env: dead, max: 4, each: (s) => { weak = Math.min(weak, -s.a); } });
  assert.ok(train.state.forces.electric < 1 && weak < steady * 0.8, '交接時鬆一下');
  near(-train.state.a, steady, 0.05, '氣軔接手後');
  drive(train, { brake: 0.7 }, { max: 3 });
  assert.ok(train.state.forces.electric > 100);

  const diesel = ready('dr1000');
  drive(diesel, { power: 1 }, { env: dead, max: 15 });
  assert.ok(diesel.state.v * KMH > 15, '柴油車不受影響');
});

test('定速：上下坡都守在設定值 2 km/h 內', () => {
  for (const id of ['emu3000', '700t', 'c381']) for (const permille of [0, 15, -20]) {
    const train = rolling(id, 60);
    drive(train, { power: 1, holdKmh: 70 }, { env: { grade: () => permille }, max: 120 });
    assert.ok(Math.abs(train.state.v * KMH - 70) < 2, `${id} ${permille}‰ ${(train.state.v * KMH).toFixed(1)}`);
  }
});

// ---- 把手與晃動的資料 ----

test('每款車的把手跟操作型式對得上，每一段都叫得出名字', () => {
  const need = { one: ['master'], tram: ['master'], two: ['power', 'brake'], speedset: ['speedset', 'brake'], loco: ['power', 'brake', 'independent'], steam: ['power', 'brake', 'cutoff'] };
  const said = (names, value) => names.findLast(([from]) => from <= value + 1e-9)?.[1];
  for (const v of VEHICLES) {
    const has = (bind) => v.hands.find((h) => h.bind === bind), step = (n) => Array.from({ length: n }, (_, i) => (i + 1) / n);
    for (const bind of need[v.control]) assert.ok(has(bind), `${v.id} 少了 ${bind}`);
    for (const h of v.hands) {
      assert.ok(/^[LR]$/.test(h.side) && /^(tilt|turn)$/.test(h.kind) && h.name.length === 4 && h.names.every(([, n]) => n.length === 4 && n.every(Boolean)), `${v.id} ${h.bind}`);
      assert.ok(h.names.every(([from], i) => !i || from > h.names[i - 1][0]), `${v.id} ${h.bind} 段名沒照順序`);
      assert.ok(/^(public|derived|game)$/.test(h.src.place) && /^(public|derived|game)$/.test(h.src.names), `${v.id} ${h.bind} 來源`);
    }
    const brakes = [0, ...step(v.notches.brake), 1.2], b = has('brake'), m = has('master');
    for (const x of brakes) assert.ok(said((b ?? m).names, b ? x : -x), `${v.id} 煞車 ${x} 沒有名字`);
    assert.notEqual(said((b ?? m).names, b ? 1.2 : -1.2)[0], said((b ?? m).names, b ? 1 : -1)[0], `${v.id} 緊急要跟常用不同名`);
  }
});

test('車身晃動：同一段里程每次一樣、跟更新率無關；高鐵最穩、林鐵最晃；減少動態只剩一點前後傾', () => {
  const load = new Function('window', readFileSync(new URL('../ride/runtime/modules/drive/motion.js', import.meta.url), 'utf8'));
  const ride = (id, kmh, fps, calm = false) => {
    const window = {}, v = kmh / KMH, most = { roll: 0, yaw: 0, pitch: 0, x: 0, y: 0, z: 0 };
    load(window);
    for (let i = 1; i <= 30 * fps; i++) {
      const t = i / fps, a = t < 8 ? Math.sin(Math.PI * t / 8) ** 2 : 0;
      if (i === 12 * fps) window.DriveMotion.bump();
      const now = window.DriveMotion.step({ m: 1000 + v * t, v, a, bend: 0.001 * Math.min(1, Math.max(0, (t - 16) / 6)), limit: { now: kmh } }, 1 / fps, byId(id).ride, calm);
      for (const k in most) most[k] = Math.max(most[k], Math.abs(now[k]));
    }
    return most;
  };
  for (const [id, kmh] of [['700t', 200], ['c371', 70], ['emu3000', 110], ['dl38', 25]]) {
    const fine = ride(id, kmh, 120);
    assert.deepEqual(ride(id, kmh, 120), fine);
    for (const fps of [60, 30]) for (const [k, x] of Object.entries(ride(id, kmh, fps))) near(x, fine[k], 0.1, `${id} ${fps} 格 ${k}`);
    assert.ok(Object.values(fine).every((x) => x < 0.09), `${id} ${JSON.stringify(fine)}`);
  }
  const sway = [['700t', 250], ['c371', 70], ['emu500', 100], ['dl38', 25]].map(([id, kmh]) => ride(id, kmh, 60).yaw);
  assert.ok(sway.every((x, i) => !i || x > sway[i - 1]), sway.join(' '));
  const calm = ride('emu3000', 110, 60, true);
  assert.ok(calm.roll + calm.yaw + calm.x + calm.y === 0 && calm.pitch > 0 && calm.pitch < 0.004);
});

// 臺鐵 E500 出廠試運轉的合格標準（113 年第 4 梯次監造報告表 3-8-3、3-8-4）：電門開著時單獨軔全緊，機車減速、出力不中斷，鬆開又加速
test('單獨軔只煞機車，不切電門', () => {
  for (const id of ['e500', 'e200', 'r100']) {
    const train = ready(id, { load: 0.5 }), run = (input, max) => (drive(train, input, { max }), train.state.v * KMH);
    const low = { power: 0.15 }, from = run(low, 60), pull = train.state.forces.traction, held = run({ ...low, independent: 1 }, 10);
    assert.ok(held < from - 1, `${id} 小出力時煞得慢：${from.toFixed(1)} → ${held.toFixed(1)}`);
    assert.ok(train.state.forces.traction > 0.9 * pull, `${id} 出力沒有斷`);
    const freed = run(low, 20);
    assert.ok(freed > held, `${id} 鬆開又加速：${held.toFixed(1)} → ${freed.toFixed(1)}`);
    const pace = (independent) => { const t = ready(id, { load: 0.5 }); drive(t, { power: 1, independent }, { max: 40 }); return t.state.v * KMH; }, loose = pace(0), tight = pace(1);
    assert.ok(tight > 5 && tight < 0.9 * loose, `${id} 全出力拖著車頭走：${loose.toFixed(1)} 對 ${tight.toFixed(1)}`);
  }
});

// ---- 穩定與速度 ----

test('一格切多細都走同一條路', () => {
  const plan = (t) => (t < 30 ? { power: 1 } : t < 40 ? COAST : { brake: 0.6 });
  const run = (dt) => { const train = createTrain(byId('e200')); for (let k = 0; k * dt < 60 - 1e-9; k++) train.step(dt, plan(k * dt), { grade: (a, b) => b / 200 }); return train.state; };
  const fine = run(1 / 120), coarse = run(1 / 30);
  assert.ok(Math.abs(fine.v - coarse.v) < 0.02 && Math.abs(fine.s - coarse.s) < 0.5, `${fine.s} ${coarse.s}`);
  const steady = [1 / 120, 1 / 59.94, 1 / 24, 0.1].map((dt) => { const train = rolling('emu3000', 0); for (let t = 0; t < 40; t += dt) train.step(dt, { power: 1 }); return train.state.s; });
  assert.ok(Math.max(...steady) - Math.min(...steady) < 2.5, steady.join(' '));
});

test('全部車種與編組：亂操作也不會算壞', () => {
  let seed = 7;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const all = VEHICLES.flatMap((v) => [v, ...(v.consist ?? []).filter((c) => !c.default).map((c) => withConsist(v, c.id))]);
  for (const v of all) {
    const hard = Math.max(6, v.brake.emergencyKmhs / 3.6 * 1.2);   // 雪橇的緊急煞車本來就比列車猛
    const train = createTrain(v, { load: random() * 1.5, pushing: random() < 0.2 });
    const env = { grade: (a, b) => 30 * Math.sin(b / 300), curvature: (a, b) => Math.sin(b / 90) / 200, tunnel: (m) => m % 900 < 200, adhesion: 0.3 + 0.7 * random(), power: true };
    let input = {};
    for (let i = 0; i < 1500; i++) {
      if (i % 25 === 0) { input = { power: random(), brake: random() < 0.4 ? random() : 0, emergency: random() < 0.05, reverser: random() < 0.1 ? 0 : 1, holdKmh: random() < 0.2 ? 60 : null, independent: random() < 0.2 ? random() : 0, sand: random() < 0.3, cutoff: random() < 0.5 ? 0 : random() * 0.75, trackBrake: random() < 0.1 }; env.power = random() > 0.1; }
      const s = train.step(0.05, input, env);
      const values = [s.s, s.v, s.a, s.jerk, s.sway, s.wheel, s.slip, s.slide, s.amps, ...Object.values(s.forces), ...Object.values(s.pressure), s.coupler.force, s.coupler.jolt];
      assert.ok(values.every(Number.isFinite), `${v.id} ${v.consistId ?? ''} 第 ${i} 格`);
      assert.ok(Math.abs(s.a) < hard && s.slip >= 0 && s.slip < 1 && s.slide >= 0 && s.slide <= 1 && Math.abs(s.v) < 110, `${v.id} a=${s.a} v=${s.v}`);
    }
  }
});

test('單輛車每秒 120 步，算一小時不到 1 秒', () => {
  const env = { grade: (a, b) => 5 * Math.sin(b / 900), curvature: (a, b) => Math.sin(b / 700) / 900, tunnel: (m) => m % 5000 < 400, adhesion: 0.9 };
  for (const id of ['emu3000', 'e500']) {
    const train = createTrain(byId(id)), input = { power: 1, brake: 0 }, from = performance.now();
    for (let i = 0; i < 432000; i++) { const t = i / 120 % 150; input.power = t < 60 ? 1 : 0; input.brake = t > 110 ? 0.7 : 0; train.step(STEP, input, env); }
    const ms = performance.now() - from;
    assert.ok(ms < 1000, `${id} ${ms.toFixed(0)} 毫秒`);
  }
});
