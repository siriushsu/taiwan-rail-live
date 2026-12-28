// node scripts/check_drive_sound.mjs：每一款車的聲音都離線算一遍（停著、起步、慢、快、最快、煞停、鳴笛），算到一半當掉、壞數字、整段沒聲音都算錯。
// 瀏覽器裡聲音程式當掉只會安靜下來，再每幾秒整組重建一次，畫面跟著頓，看不出是聲音的錯。

const at = (f) => new URL(`../drive/${f}`, import.meta.url).href;
let Synth; globalThis.sampleRate = 48000;
globalThis.AudioWorkletProcessor = class { port = { postMessage() {} }; };
globalThis.registerProcessor = (name, c) => { Synth = c; };
await import(at('audio/synth.js'));
const [{ createReader }, { profileFor }, { VEHICLES }] = await Promise.all(['audio/engine.js', 'audio/profiles.js', 'data/vehicles.js'].map((f) => import(at(f))));

const only = process.argv[2], bad = []; let n = 0;
for (const car of VEHICLES) {
  if (only && car.id !== only) continue;
  n++;
  const profile = profileFor(car), s = new Synth({ processorOptions: { profile } }), read = createReader(car), send = (data) => s.port.onmessage({ data }), top = car.vmax / 3.6;
  let v = 0, s0 = 0, now = '';
  const run = (name, sec, to, input = {}) => {
    now = name; let loud = 0; const from = v, blocks = Math.round(sec * 375);
    for (let i = 0; i < blocks; i++) {
      v = from + (to - from) * i / blocks; s0 += v / 375;
      if (i % 6 === 0) send(read({ v, a: (to - from) / sec, s: s0, scale: 1, dt: 1 / 60, doors: 'closed', input: { power: 0, brake: 0, ...input }, forces: {}, tunnel: 0, wet: 0, curve: 0, grade: 0 }));
      const L = new Float32Array(128), R = new Float32Array(128);
      s.process([], [[L, R]], {});
      for (const y of L) loud = Math.max(loud, Math.abs(y));
    }
    if (loud < 1e-6) bad.push(`${car.id} ${name}：完全沒有聲音`);
  };
  try {
    run('停著', 0.5, 0); run('起步', 1, 6, { power: 1 }); run('加速', 1.5, top * 0.5, { power: 1 }); run('全速', 1.5, top, { power: 1 }); run('滑行', 0.5, top);
    run('鳴笛', 0.5, top, { horn: 1, bell: 1 }); run('煞停', 1.5, 0, { brake: 1 }); run('停妥', 0.3, 0);
  } catch (e) { bad.push(`${car.id} ${now}：${e.message}`); }
}
for (const x of bad) console.log(`未過  ${x}`);
console.log(bad.length ? `${bad.length} 項未過（共 ${n} 款車）` : `全部通過（${n} 款車）`);
process.exit(bad.length || !n ? 1 : 0);
