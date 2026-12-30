// node scripts/check_drive_sound.mjs：每一款車的聲音都離線算一遍（停著、起步、慢、快、最快、煞停、鳴笛），算到一半當掉、壞數字、整段沒聲音都算錯。
// 瀏覽器裡聲音程式當掉只會安靜下來，再每幾秒整組重建一次，畫面跟著頓，看不出是聲音的錯。

// 加 --bank 會用 ffmpeg 解碼本機音檔，走和瀏覽器相同的素材處理及載入流程。預設驗證下載失敗時的合成聲音。
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLIPS } from '../drive/audio/bank.js';
import { prepare } from '../drive/audio/sampler.js';

const at = (f) => new URL(`../drive/${f}`, import.meta.url).href;
let Synth; globalThis.sampleRate = 48000;
globalThis.AudioWorkletProcessor = class { port = { postMessage() {} }; };
globalThis.registerProcessor = (name, c) => { Synth = c; };
await import(at('audio/synth.js'));
const [{ createReader, clipsOf }, { profileFor }, { VEHICLES, SCENE_ONLY }] = await Promise.all(['audio/engine.js', 'audio/profiles.js', 'data/vehicles.js'].map((f) => import(at(f))));

const withBank = process.argv.includes('--bank'), only = process.argv.slice(2).find(x => x !== '--bank'), bad = [];
let n = 0, peak = 0;
const bank = new Map();
function sample(name) {
  if (!bank.has(name)) {
    const info = CLIPS[name], rate = 32000, file = fileURLToPath(at('audio/bank/' + info.file));
    const data = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ar', String(rate), '-f', 'f32le', '-'], { maxBuffer: 64 << 20 });
    const pcm = new Float32Array(data.buffer, data.byteOffset, data.byteLength / 4);
    if (Math.abs(pcm.length / info.chan / rate - info.sec) > .03) throw Error(name + ' 聲道數或長度不符');
    const channels = Array.from({ length: info.chan }, () => new Float32Array(pcm.length / info.chan));
    for (let i = 0; i < pcm.length; i++) channels[i % info.chan][Math.floor(i / info.chan)] = pcm[i];
    bank.set(name, prepare(name, info, channels, rate));
  }
  return bank.get(name);
}
for (const car of [...VEHICLES, ...SCENE_ONLY]) {
  if (only && car.id !== only) continue;
  n++;
  const profile = profileFor(car), s = new Synth({ processorOptions: { profile } }), read = createReader(car), send = (data) => s.port.onmessage({ data }), top = car.vmaxKmh / 3.6;
  if (!Number.isFinite(top) || top <= 0) { bad.push(`${car.id}：沒有有效極速`); continue; }
  const L = new Float32Array(128), R = new Float32Array(128);
  let v = 0, s0 = 0, now = '';
  const run = (name, sec, to, input = {}) => {
    now = name; let left = 0, right = 0; const from = v, blocks = Math.round(sec * 375);
    const { power = 0, brake = 0 } = input, amps = 300 * (power - brake);
    const forces = { traction: power * 100, electric: car.brake.dynamic === 'regen' ? brake * 100 : 0 };
    for (let i = 0; i < blocks; i++) {
      v = from + (to - from) * (i + 1) / blocks; s0 += v / 375;
      if (i % 6 === 0) send(read({ v, a: (to - from) / sec, m: s0, scale: 1, doors: name === '關門' ? 'closing' : 'closed', input, forces, amps, pressure: { cylinder: brake * 220 } }));
      L.fill(0); R.fill(0);
      s.process([], [[L, R]], {});
      for (let j = 0; j < L.length; j++) { left = Math.max(left, Math.abs(L[j])); right = Math.max(right, Math.abs(R[j])); }
    }
    peak = Math.max(peak, left, right);
    if (!Number.isFinite(left + right)) throw Error('聲道含非有限值');
    if (Math.min(left, right) < 1e-6) throw Error('有聲道完全沒有聲音');
  };
  try {
    if (withBank) for (const name of clipsOf(profile)) send(sample(name));
    run('停著', 0.5, 0);
    send({ type: 'doors', to: 'closing' }); run('關門', 3, 0); send({ type: 'doors', to: 'closed' });
    run('起步', 1, Math.min(6, top / 3), { power: 1 }); run('加速', 1.5, top * 0.5, { power: 1 }); run('全速', 1.5, top, { power: 1 }); run('滑行', 0.5, top);
    run('鳴笛', car.id === 'e500' ? 4 : .5, top, { horn: 1, bell: 1 }); send({ type: 'turnout' }); run('煞停', 1.5, 0, { brake: 1 }); run('停妥', 0.3, 0);
  } catch (e) { bad.push(`${car.id} ${now}：${e.message}`); }
}
if (withBank) console.log('已解碼 ' + bank.size + ' 支錄音，混音峰值 ' + peak.toFixed(3));
for (const x of bad) console.log(`未過  ${x}`);
console.log(bad.length ? `${bad.length} 項未過（共 ${n} 款車）` : `全部通過（${n} 款車）`);
process.exit(bad.length || !n ? 1 : 0);
