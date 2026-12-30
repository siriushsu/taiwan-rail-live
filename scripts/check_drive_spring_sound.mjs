// node scripts/check_drive_spring_sound.mjs。ffmpeg 解碼後，用同一趟 EMU700 有、無空氣彈簧錄音的輸出相減。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CLIPS } from '../drive/audio/bank.js';
import { clipsOf, createReader } from '../drive/audio/engine.js';
import { profileFor } from '../drive/audio/profiles.js';
import { prepare } from '../drive/audio/sampler.js';
import { Synth } from '../drive/audio/synth.js';
import { SCENE_ONLY, VEHICLES, byId } from '../drive/data/vehicles.js';

const name = 'emu700-spring', info = CLIPS[name], sr = 32000;
assert.deepEqual([...VEHICLES, ...SCENE_ONLY].filter(c => clipsOf(profileFor(c)).includes(name)).map(c => c.id), ['emu700']);
const file = fileURLToPath(new URL('../drive/audio/bank/' + info.file, import.meta.url));
const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-ar', String(sr), '-ac', '1', '-f', 'f32le', '-']);
const pcm = new Float32Array(raw.buffer, raw.byteOffset, raw.byteLength / 4);
const car = byId('emu700'), profile = profileFor(car), read = createReader(car);
const on = new Synth(sr, profile), off = new Synth(sr, profile);
on.load(prepare(name, info, [pcm], sr));
assert.equal(on.book.spring.length, 3);
assert(on.book.spring.every(x => x.clip.hits[x.hit][2] > .01));
const [l, r, plainL, plainR] = Array.from({ length: 4 }, () => new Float32Array(128));
function segment(label, sec, v, radius, turnout, audible) {
  const msg = read({ v, a: 0, radius, doors: 'closed', view: 'salon' });
  if (turnout) for (const s of [on, off]) s.event('turnout');
  let peak = 0;
  for (let i = 0; i < sec * sr / 128; i++) {
    if (!(i % 8)) { on.set(msg); off.set(msg); }
    on.render(l, r); off.render(plainL, plainR);
    for (let j = 0; j < 128; j++) peak = Math.max(peak, Math.abs(l[j] - plainL[j]), Math.abs(r[j] - plainR[j]));
  }
  assert(audible ? peak > .005 && peak < .1 : peak < 1e-5, label + ' 波形差 ' + peak);
}
segment('停車', 1, 0, 0, true, false);
segment('直線', 2, 10, 0, false, false);
segment('第一組道岔', 1.2, 10, 0, true, true);
segment('緊鄰道岔及彎道', 2, 10, 230, true, false);
segment('同一彎道不重播', 26, 10, 230, false, false);
segment('出彎', 2, 10, 0, false, false);
segment('反向入彎', 2, 10, -230, false, true);
segment('剛入彎又過道岔', 2, 10, 0, true, false);
console.log('EMU700 空氣彈簧錄音及觸發時機通過');
