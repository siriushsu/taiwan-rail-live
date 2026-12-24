#!/usr/bin/env node
// 月台視角的車聲 → audio/platform/*.mp3
// 用法：node scripts/build_platform_sound.mjs <C0384.wav> <輸出資料夾>
//   音軌＝ffmpeg -i C0384.MP4 -map 0:a:0 -ac 2 -ar 48000 C0384.wav。素材：2026-10-16 臺南平交道旁自錄，列車從面前通過。
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const [src, out] = process.argv.slice(2), SR = 48000, raw = fs.readFileSync(src), at = raw.indexOf('data') + 8, pcm = new Int16Array(raw.buffer.slice(raw.byteOffset + at, raw.byteOffset + raw.length - (raw.length - at) % 4)), N = pcm.length >> 1;
const mono = new Float32Array(N); { let y = 0, x0 = 0; const k = Math.exp(-2 * Math.PI * 45 / SR); for (let i = 0; i < N; i++) { const x = (pcm[i * 2] + pcm[i * 2 + 1]) / 65536; y = k * (y + x - x0); x0 = x; mono[i] = y; } } // 去掉 45 Hz 以下的風壓
let seed = 20261016; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rms = a => Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
function save(name, a, level) {
  const g = Math.min(level / rms(a), .9 / a.reduce((m, v) => Math.max(m, Math.abs(v)), 0)), d = Buffer.alloc(44 + a.length * 2); d.write('RIFF', 0); d.writeUInt32LE(36 + a.length * 2, 4); d.write('WAVEfmt ', 8); d.writeUInt32LE(16, 16); d.writeUInt16LE(1, 20); d.writeUInt16LE(1, 22); d.writeUInt32LE(SR, 24); d.writeUInt32LE(SR * 2, 28); d.writeUInt16LE(2, 32); d.writeUInt16LE(16, 34); d.write('data', 36); d.writeUInt32LE(a.length * 2, 40);
  a.forEach((v, i) => d.writeInt16LE(Math.round(v * g * 32767), 44 + i * 2)); const t = path.join(os.tmpdir(), `platform-${process.pid}-${name}.wav`); fs.writeFileSync(t, d);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', t, '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', path.join(out, name + '.mp3')]); fs.unlinkSync(t); console.log(name, (a.length / SR).toFixed(2) + ' 秒', (fs.statSync(path.join(out, name + '.mp3')).size / 1024).toFixed(0) + ' KB');
}
// 車身正從面前過的 2.8 秒，切成一秒多的小段隨機疊成 11 秒，頭尾相接可以循環；快慢與遠近由播放端調
{ const from = 12.55 * SR, span = 2.8 * SR, L = 11 * SR, g = 1.2 * SR, hop = L / 40, a = new Float32Array(L), p = new Float32Array(L);
  for (let n = 0; n < 40; n++) { const s = Math.floor(from + rnd() * (span - g)), local = rms(mono.subarray(s, s + g)); for (let i = 0; i < g; i++) { const w = Math.sin(Math.PI * i / g) ** 2, o = (Math.floor(n * hop) + i) % L; a[o] += mono[s + i] / local * w; p[o] += w * w; } }
  for (let i = 0; i < L; i++) a[i] /= Math.sqrt(p[i]); save('roar', a, .12); }
{ const a = mono.slice(6.97 * SR, 9.1 * SR), n = a.length; for (let i = 0; i < n; i++) a[i] *= Math.min(1, i / 400) * Math.min(1, (n - i) / (.9 * SR)) ** 2; save('horn', a, .1); }
