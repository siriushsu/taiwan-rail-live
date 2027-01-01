// node scripts/check_drive_door_sound.mjs。用 ffmpeg 解實際車門錄音，分別檢查手機車窗與駕駛使用的取樣率。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLIPS } from '../drive/audio/bank.js';
import { createReader } from '../drive/audio/engine.js';
import { profileFor } from '../drive/audio/profiles.js';
import { prepare } from '../drive/audio/sampler.js';
import { Synth } from '../drive/audio/synth.js';
import { VEHICLES, byId } from '../drive/data/vehicles.js';

const sr = 48000, block = 128;
function decode(name, hz) {
  const info = CLIPS[name], path = fileURLToPath(new URL('../drive/audio/bank/' + info.file, import.meta.url));
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', path, '-ar', String(hz), '-f', 'f32le', '-'], { maxBuffer: 8 << 20 });
  const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
  const channels = Array.from({ length: info.chan }, () => new Float32Array(pcm.length / info.chan));
  for (let i = 0; i < pcm.length; i++) channels[i % info.chan][Math.floor(i / info.chan)] = pcm[i];
  return { clip: prepare(name, info, channels, hz), raw: prepare(name, { ...info, lock: 0 }, channels, hz) };
}

// 固定頻帶內的主音。每 30 ms 檢查 60 ms 的波形，避免一整段的相位抵消。
function tone(clip, from, to, hz) {
  let peak = 0, freq = 0;
  const n = .06 * clip.sr;
  for (let sec = from; sec + .06 < to; sec += .03) {
    const at = Math.round((clip.hits[1][0] + sec) * clip.sr);
    for (let f = hz - 40; f <= hz + 40; f += 2) {
      const w = 2 * Math.cos(2 * Math.PI * f / clip.sr);
      let a = 0, b = 0;
      for (let i = at; i < at + n; i++) { const y = clip.l[i] + w * a - b; b = a; a = y; }
      const p = a * a + b * b - w * a * b;
      if (p > peak) { peak = p; freq = f; }
    }
  }
  return { freq, db: 10 * Math.log10(peak / (32768 * n) ** 2) };
}

function ring(s, seconds) {
  const l = new Float32Array(block), r = new Float32Array(block);
  let left = 0, right = 0;
  for (let i = 0; i < seconds * sr; i += block) {
    l.fill(0); r.fill(0); s.shots.add(l, r, block); s.cues.add(l, r, block);
    for (let j = 0; j < block; j++) { left += l[j] ** 2; right += r[j] ** 2; }
  }
  return { left, right };
}

const warned = { 'krtc-doors': [2218, 1.34, 1.77], 'emu700-doors': [2978, .48, .95], 'c371-doors': [1318, .23, .86] };
for (const hz of [24000, 32000]) {
  const loaded = new Map();
  for (const car of VEHICLES) {
    const p = profileFor(car), { doorClose, doorOpen, beep, screen } = p.bank?.shots || {};
    if (!doorClose) continue;
    const s = new Synth(sr, p), read = createReader(car), id = car.id + ' ' + hz;
    for (const name of new Set([doorClose, doorOpen, beep, screen].filter(Boolean).map(x => x.clip))) {
      if (!loaded.has(name)) {
        const { clip, raw } = decode(name, hz);
        loaded.set(name, clip);
        if (raw.lock > 3) {
          // 鎖扣前後各 100 ms 必須逐樣本相同，連開門那一段也不可變動。
          const lock = c => Math.round((c.hits[1][0] + c.lock) * hz);
          const tail = (c, side) => c[side].subarray(lock(c) - hz / 10, lock(c) + hz / 10);
          for (const side of clip.r ? ['l', 'r'] : ['l']) {
            assert.deepEqual(tail(clip, side), tail(raw, side), id + ' 鎖扣');
            const end = Math.floor(clip.hits[1][0] * hz);
            assert.deepEqual(clip[side].subarray(0, end), raw[side].subarray(0, end), id + ' 開門');
          }
          if (warned[name]) {
            const [f, a, b] = warned[name], src = tone(raw, a, b, f), out = tone(clip, .1, 1.2, f);
            assert(Math.abs(src.freq - out.freq) < 12 && out.db > src.db - 5 && out.db > -45, id + ' 第一段警示音');
          }
        }
      }
      s.load(loaded.get(name));
    }
    for (const to of ['closing', 'opening']) for (const doorSide of ['left', 'right']) {
      s.set(read({ v: 0, a: 0, doors: to, doorSide, toStop: to === 'closing' ? 1100 : 0, leg: { stops: true } }));
      s.event('doors', { to });
      if (to === 'closing') {
        const q = s.shots.list.find(q => q.clip);
        assert(q.wait >= 0 && q.wait + q.clip.lock === 3, id + ' 關門起點及鎖扣時間');
      }
      const energy = ring(s, 7), other = doorSide === 'left' ? 'right' : 'left';
      assert(energy[other] > 0 && energy[doorSide] > 1.3 * energy[other], [id, to, doorSide].join(' '));
    }
    s.doors('closing'); ring(s, 2.1); s.doors('opening'); ring(s, .2);
    assert(!s.shots.list.some(q => q.clip && (q.wait > 0 || q.clip.clip === doorClose.clip && q.at >= q.clip.hits[doorClose.hit][0])), id + ' 夾門後仍有關門聲');
    s.doors(''); ring(s, .2);
    assert(!s.shots.busy && !s.cues.busy, id + ' 跳站後仍有車門聲');
  }
  console.log(`${hz} Hz，${loaded.size} 支門聲及提示音通過`);
}
for (const id of ['700t', 'n700st', 'shinkansen0', 'emu800', 'c371', 'freight']) {
  const car = id === 'freight' ? { ...byId('e500'), freight: true } : byId(id), s = new Synth(sr, profileFor(car));
  s.event('guard', { kind: 'close' });
  assert.equal(!!s.chime.now, id === 'emu800', id + ' 車長關門提示（只有台鐵響）');
  if (id === '700t') for (const doorSide of ['left', 'right', null]) {
    s.set(createReader(car)({ v: 0, a: 0, doors: 'closing', doorSide, toStop: 1100 }));
    s.doors('closing');
    assert.equal(Math.sign(s.doorAir.left - s.doorAir.right), doorSide === 'left' ? 1 : doorSide === 'right' ? -1 : 0);
  }
}
console.log('關門提示通過');
// 每側兩扇單開門的對號列車用普悠瑪自己的兩音提示，不能拿通勤電聯車三千赫的長嗶來代
for (const id of ['temu1000', 'temu2000', 'emu3000', 'xmas-emu3000']) {
  const { doorOpen, doorClose } = profileFor(byId(id)).bank.shots;
  assert.deepEqual([doorOpen.clip, doorClose.clip], ['puyuma-doors', 'puyuma-doors'], id + ' 車門聲');
}
const { raw: chime } = decode('puyuma-doors', 32000), ding = tone(chime, .05, .4, 556), dong = tone(chime, .5, .8, 1246);   // 第二音 415 Hz，聽得最清楚的是它的三倍音
assert(Math.abs(ding.freq - 556) < 10 && Math.abs(dong.freq - 1246) < 15 && Math.min(ding.db, dong.db) > -45, '普悠瑪關門的兩音');
console.log('對號列車的車門聲通過');
