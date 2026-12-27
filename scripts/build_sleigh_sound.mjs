#!/usr/bin/env node
// 聖誕老人視角的聲音：四首聖誕歌、一段雪橇鈴，與開雪橇時搖的鈴，全部由這支程式合成，曲譜都是公版（1857 年以前的曲子，Jingle Bells 為 1857 年）。
// 用法：node scripts/build_sleigh_sound.mjs [曲名含的字]　需要 ffmpeg（libmp3lame）。
//   suno musics/Christmas/*.mp3   由網站的音樂播放器放
//   drive/audio/bank/sleigh-ring.mp3   開列車的鳴笛鈕，兩種搖法輪流
//   audio/sleigh/bells.mp3        由 ride/tra/runtime/rail-sound.js 放。內容每 BELL 秒重複一次，任何一點開始循環都接得起來
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SR = 48000, BELL = 12, TAU = Math.PI * 2;
let seed = 1225; const rnd = () => (seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x9e3779b9 >>> 0) / 2 ** 32;

// 小寫是中央 C 上面那個八度，大寫低八度，加 ' 高八度；後面的數字是幾拍。chords 每格 every 拍
const SONGS = [
  {name: 'Jingle Bells', key: 5, bpm: 186, every: 4, times: 2, shake: 2,
    notes: `G1 e1 d1 c1 G3 G.5 G.5 G1 e1 d1 c1 A4 A1 f1 e1 d1 B4 g1 g1 f1 d1 e4 G1 e1 d1 c1 G4 G1 e1 d1 c1 A3 A1 A1 f1 e1 d1 g1 g1 g1 g1 a1 g1 f1 d1 c2 g2
      e1 e1 e2 e1 e1 e2 e1 g1 c1.5 d.5 e4 f1 f1 f1.5 f.5 f1 e1 e1 e.5 e.5 e1 d1 d1 e1 d2 g2 e1 e1 e2 e1 e1 e2 e1 g1 c1.5 d.5 e4 f1 f1 f1.5 f.5 f1 e1 e1 e.5 e.5 g1 g1 f1 d1 c4`,
    chords: 'C C C F Dm G G C C C C F Dm G G C C C C C F C D G C C C C F C G C'},
  {name: 'Deck the Halls', key: 3, bpm: 156, every: 2, times: 3, shake: 2,
    notes: `g1.5 f.5 e1 d1 c1 d1 e1 c1 d.5 e.5 f.5 d.5 e1.5 d.5 c1 B1 c2 g1.5 f.5 e1 d1 c1 d1 e1 c1 d.5 e.5 f.5 d.5 e1.5 d.5 c1 B1 c2
      d1.5 e.5 f1 d1 e1.5 f.5 g1 d1 e.5 f#.5 g1 a.5 b.5 c'1 b1 a1 g2 g1.5 f.5 e1 d1 c1 d1 e1 c1 a.5 a.5 a.5 a.5 g1.5 f.5 e1 d1 c2`,
    chords: 'C C C C G C G C C C C C G C G C G G C G Em Am G G C C C C F C G C'},
  {name: 'Joy to the World', key: 2, bpm: 108, every: 2, times: 3, shake: 1,
    notes: `c'1 b.75 a.25 g1.5 f.5 e1 d1 c1.5 g.5 a1.5 a.5 b1.5 b.5 c'1.5 c'.5 c'.5 b.5 a.5 g.5 g.75 f.25 e.5 c'.5 c'.5 b.5 a.5 g.5 g.75 f.25 e.5 e.5
      e.5 e.5 e.5 e.25 f.25 g1.5 f.25 e.25 d.5 d.5 d.5 d.25 e.25 f1.5 e.25 d.25 c.5 c'1 a.5 g.75 f.25 e.5 f.5 e1 d1 c4`,
    chords: 'C C G C F G C C C C C C C G G F C G C C'},
  {name: 'Silent Night', key: -2, bpm: 176, every: 6, times: 2, shake: 0,
    notes: `g3 a1 g2 e6 g3 a1 g2 e6 d'4 d'2 b6 c'4 c'2 g6 a4 a2 c'3 b1 a2 g3 a1 g2 e6 a4 a2 c'3 b1 a2 g3 a1 g2 e6 d'4 d'2 f'3 d'1 b2 c'6 e'6 c'3 g1 e2 g3 f1 d2 c12`,
    chords: 'C C C C G G C C F F C C F F C C G G C C C G C C'}
];
const STEP = {c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11}, CHORD = {C: [0, 4, 7], Dm: [2, 5, 9], D: [2, 6, 9], Em: [4, 7, 11], F: [5, 9, 12], G: [7, 11, 14], Am: [9, 12, 16]};
const hz = semi => 440 * 2 ** ((semi - 9) / 12);   // semi 0＝中央 C

const track = sec => [0, 1].map(() => new Float32Array(Math.ceil(sec * SR)));
// 一個會衰減的泛音。pan −1 左、1 右；wrap＝超出尾巴的接回開頭（循環用）
function ring(out, at, freq, amp, decay, {attack = .002, pan = 0, wrap = false, hold = 0} = {}) {
  const n = Math.ceil((attack + hold + decay * 5) * SR), from = Math.round(at * SR), size = out[0].length, k = Math.exp(-1 / (decay * SR)), w = 2 * Math.cos(TAU * freq / SR), l = amp * Math.cos((pan + 1) * Math.PI / 4), r = amp * Math.sin((pan + 1) * Math.PI / 4), up = attack * SR, stay = up + hold * SR;
  const ph = rnd() * TAU; let a = Math.sin(ph - TAU * freq / SR), b = Math.sin(ph), env = 1;
  for (let i = 0; i < n; i++) {
    let j = from + i; if (j >= size) { if (!wrap) return; j %= size; }
    if (i > stay) env *= k; const v = b * env * (i < up ? .5 - .5 * Math.cos(Math.PI * i / up) : 1); out[0][j] += v * l; out[1][j] += v * r;
    const c = w * b - a; a = b; b = c;
  }
}
// 音樂盒：基音加幾個很快就消失的高音
function chime(out, at, semi, amp, pan = 0) {
  const f = hz(semi), long = 1.15 * Math.sqrt(523 / f);
  for (const [m, a, d] of [[1, 1, long], [1.002, .35, long * .8], [2, .28, long * .45], [3.01, .13, long * .22], [6.27, .09, .05]]) if (f * m < 16000) ring(out, at, f * m, amp * a, d, {pan});
}
// 一把小鈴晃一下：十幾顆鈴各自的高音，先後差幾十毫秒
function shake(out, at, amp, {count = 14, spread = .035, wrap = false} = {}) {
  for (let i = 0; i < count; i++) { const f = 2600 + 4300 * rnd() ** 1.3, t = at + spread * rnd(), pan = rnd() * 1.4 - .7; for (const [m, a] of [[1, 1], [1.51, .5], [2.13, .3]]) if (f * m < 15000) ring(out, t, f * m, amp * a * (.5 + rnd() * .5) / count, .05 + .11 * rnd(), {attack: .001, pan, wrap}); }
}
// 小廳堂的殘響（並聯梳狀＋串聯全通）
function room(dry, wet) {
  return dry.map((x, ch) => {
    const sum = new Float32Array(x.length), out = new Float32Array(x.length);
    for (const d of [1557, 1617, 1491, 1422, 1277, 1356]) { const buf = new Float32Array(d + ch * 23); let i = 0, low = 0; for (let n = 0; n < x.length; n++) { const y = buf[i]; low = y * .72 + low * .28; buf[i] = x[n] + low * .83; if (++i === buf.length) i = 0; sum[n] += y / 6; } }
    for (const d of [556, 441, 341]) { const buf = new Float32Array(d + ch * 23); let i = 0; for (let n = 0; n < x.length; n++) { const y = buf[i], v = sum[n]; buf[i] = v + y * .5; sum[n] = y - v * .5; if (++i === buf.length) i = 0; } }
    for (let n = 0; n < x.length; n++) out[n] = x[n] + sum[n] * wet; return out;
  });
}
function song({notes, chords, key, bpm, every, times, shake: beat}) {
  const beatSec = 60 / bpm, tune = notes.trim().split(/\s+/).map(s => { const [, n, sharp, high, len] = /^([a-gA-G])(#?)('?)([\d.]+)$/.exec(s); return {semi: STEP[n.toLowerCase()] + (sharp ? 1 : 0) + (high ? 24 : n === n.toLowerCase() ? 12 : 0) + key, beats: +len}; });
  const list = chords.split(' ').map(c => CHORD[c]), length = list.length * every, sung = tune.reduce((a, n) => a + n.beats, 0);
  if (Math.abs(sung - length) > 1e-6) throw Error(`旋律 ${sung} 拍、和弦 ${length} 拍，對不上`);
  const out = track((length * times + 1) * beatSec + 4), at = b => .15 + b * beatSec + rnd() * .006;
  for (let k = 0; k < times; k++) {
    const base = k * length, rich = k > 0; let b = 0;
    for (const n of tune) { chime(out, at(base + b), n.semi, .3, .12); if (rich && n.beats >= 1) chime(out, at(base + b) + .012, n.semi - 12, .12, -.25); b += n.beats; }
    list.forEach((chord, i) => {
      const t = base + i * every, sec = every * beatSec, root = chord[0] + key - (chord[0] + key > 4 ? 24 : 12);
      for (const v of chord) for (const cents of [-5, 5]) ring(out, at(t), hz(v + key) * 2 ** (cents / 1200), .026, .35, {attack: .22, hold: Math.max(.05, sec - .3), pan: cents / 8});
      ring(out, at(t), hz(root), .15, .5, {attack: .008}); ring(out, at(t), hz(root) * 2, .05, .3, {attack: .008});
      // 分解和弦：第二輪起才加，兩拍一組往上
      if (rich) { const step = every === 6 ? 1 : .5 * Math.max(1, Math.round(bpm / 150)); for (let q = step, j = 1; q < every; q += step, j++) chime(out, at(t + q), [...chord, chord[1]][j % 4] + key + 12, .05, .5 - (j % 4) / 3); }
    });
    if (beat) for (let q = beat - 1; q < length; q += beat) shake(out, at(base + q), .16);
  }
  chime(out, at(length * times), 24 + key, .12); return room(out, .32);
}
// 馴鹿跑步時頸圈與韁繩上的鈴：碎步帶出輕重，但沒有固定拍子，才不會跟音樂打架
function bells() {
  const out = track(BELL); let t = 0;
  for (let i = 0; t < BELL; i++) { shake(out, t, (i % 2 ? .34 : .55) * (.7 + .5 * rnd()), {count: 11, spread: .09, wrap: true}); t += .2 + .07 * rnd(); }
  for (let i = 0; i < 90; i++) shake(out, rnd() * BELL, .14, {count: 3, spread: .05, wrap: true});
  const more = Math.round(.6 * SR); return out.map(x => { const y = new Float32Array(x.length + more); y.set(x); y.set(x.subarray(0, more), x.length); return y; });
}
// 開列車的鳴笛鈕：手搖一把雪橇鈴，兩種搖法（一種平均、一種先快後慢），每段 TAKE 秒
const TAKE = 1.9, SHAKES = [[0, .16, .32, .48, .64, .8, .96, 1.12], [0, .11, .22, .33, .5, .67, .88, 1.12]];
function ringing() {
  const out = track(TAKE * SHAKES.length);
  SHAKES.forEach((at, k) => {
    const wide = track(TAKE); at.forEach((t, i) => shake(wide, t, (i % 2 ? .38 : .58) * (i > 5 ? .7 : 1), {count: 14, spread: .05}));
    const wet = room(wide, .16), end = Math.round(.25 * SR);
    wet.forEach((x, c) => { for (let i = 0; i < TAKE * SR; i++) out[c][Math.round(k * TAKE * SR) + i] = x[i] * Math.min(1, (TAKE * SR - i) / end); });
  });
  return out;
}
function loudness(file) { const e = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=framelog=quiet', '-f', 'null', '-'], {encoding: 'utf8'}).stderr; return +/I:\s+(-?[\d.]+) LUFS/.exec(e.slice(e.lastIndexOf('Summary')))[1]; }
function save(file, out, lufs, rate, title) {
  fs.mkdirSync(path.dirname(file), {recursive: true}); const tmp = file + '.wav';
  const write = gain => { const n = out[0].length, b = Buffer.alloc(44 + n * 4); b.write('RIFF'); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40);
    for (let i = 0; i < n; i++) for (const c of [0, 1]) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[c][i] * gain)) * 32767), 44 + i * 4 + c * 2); fs.writeFileSync(tmp, b); };
  const peak = out.reduce((m, x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0); write(.5 / peak);
  const gain = Math.min(.89, .5 * 10 ** ((lufs - loudness(tmp)) / 20)) / peak; write(gain);
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', tmp, '-map_metadata', '-1', ...(title ? ['-metadata', 'title=' + title] : []), '-c:a', 'libmp3lame', '-b:a', rate, file], {encoding: 'utf8'}); fs.unlinkSync(tmp); if (r.status) throw Error(r.stderr);
  console.log(`${path.relative(ROOT, file)}　${(out[0].length / SR).toFixed(2)} 秒　${loudness(file)} LUFS　峰值 ${(20 * Math.log10(peak * gain)).toFixed(1)} dB　${Math.round(fs.statSync(file).size / 1024)} KB`);
}
const only = process.argv[2] || '';
for (const s of SONGS) if (s.name.includes(only)) save(`${ROOT}/suno musics/Christmas/${s.name}.mp3`, song(s), -18.5, '112k', s.name);
if ('bells'.includes(only)) save(`${ROOT}/audio/sleigh/bells.mp3`, bells(), -27, '96k');
if ('ringing'.includes(only)) save(`${ROOT}/drive/audio/bank/sleigh-ring.mp3`, ringing(), -18, '96k');
