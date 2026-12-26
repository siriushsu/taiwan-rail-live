#!/usr/bin/env node
// 環狀線上下疊層的那一段高架（景安到板橋一帶）：車包裡另外放了一份中心點，每 4 公尺一點，照地圖手畫的線取樣，彎的地方一節一節折。
// 讓彎度慢慢變，最多離原位 .8 公尺，停車點前後幾乎不動；高度不變。只跑一次（已經磨過的會說已經是順的）。
//   node scripts/smooth_ride_ystack.mjs [--list]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), FILE = ROOT + '/ride/packs/mrt-Y.js', S0 = 4312, STEP = 4, FAR = .8, HOLD = 90, WAVE = 90;
const text = fs.readFileSync(FILE, 'utf8'), mark = 'return {at,angle}\n})(n,Lg(n,f,h),f,h,', at = text.indexOf(mark) + mark.length; if (at < mark.length) throw Error('找不到疊層段');
const close = i => { let d = 0; for (let k = i; ; k++) { if (text[k] === '[') d++; else if (text[k] === ']' && !--d) return k + 1; } };
const a1 = close(at), b0 = a1 + 1, b1 = close(b0), P = JSON.parse(text.slice(b0, b1)), n = P.length;
const turn = P => P.map((p, i) => { if (!i || i === n - 1) return 0; const u = [p[0] - P[i - 1][0], p[1] - P[i - 1][1]], v = [P[i + 1][0] - p[0], P[i + 1][1] - p[1]]; return Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]) * 180 / Math.PI; });
// 相鄰兩點轉的角度不該一點有一點沒有：看它跟左右各一點的平均差多少
const rough = P => { const t = turn(P); return t.reduce((m, v, i) => i && i < n - 1 ? Math.max(m, Math.abs(v - (t[i - 1] + v + t[i + 1]) / 3)) : m, 0); };
const worst = rough(P); if (worst < .4) { console.log(`已經是順的（最大 ${worst.toFixed(2)}°）`); process.exit(0); }
if (process.argv.includes('--list')) { console.log(`一點一點的折 ${worst.toFixed(2)}°`); process.exit(1); }
const win = {}; win.window = win; vm.runInNewContext(fs.readFileSync(ROOT + '/ride/runtime/catalog.js', 'utf8'), win);
const w = new Float64Array(n).fill(1), lam = new Float64Array(n).fill((WAVE / 2 / Math.PI / STEP) ** 6);
for (const {s} of win.catalog.find(l => l.id === 'mrt-Y-a').stations) for (let i = 0; i < n; i++) { const d = Math.abs(S0 + i * STEP - s); if (d < HOLD) w[i] = 1 + 39 * Math.min(1, (HOLD - d) / 30); }
w[0] = w[n - 1] = w[1] = w[n - 2] = 1e5;
// 使 Σ w(y−x)² ＋ Σ λ(三階差)² 最小
function solve(x) {
  const l = i => i >= 0 && i < n - 3 ? lam[i] : 0, c = [-1, 3, -3, 1], B = [0, 1, 2, 3].map(() => new Float64Array(n)), D = new Float64Array(n), U = [0, 1, 2, 3].map(() => new Float64Array(n)), z = new Float64Array(n), y = new Array(n);
  for (let i = 0; i < n; i++) for (let k = 0; k < 4 && i + k < n; k++) { let v = k ? 0 : w[i]; for (let r = 0; r + k < 4; r++) v += l(i - r) * c[r] * c[r + k]; B[k][i] = v; }
  for (let i = 0; i < n; i++) { let d = B[0][i]; for (let m = 1; m < 4 && m <= i; m++) d -= U[m][i - m] ** 2 * D[i - m]; D[i] = d; for (let k = 1; k < 4 && i + k < n; k++) { let v = B[k][i]; for (let m = 1; m + k < 4 && m <= i; m++) v -= U[m][i - m] * U[m + k][i - m] * D[i - m]; U[k][i] = v / d; } }
  for (let i = 0; i < n; i++) { let v = w[i] * x[i]; for (let m = 1; m < 4 && m <= i; m++) v -= U[m][i - m] * z[i - m]; z[i] = v; } for (let i = n - 1; i >= 0; i--) { let v = z[i] / D[i]; for (let k = 1; k < 4 && i + k < n; k++) v -= U[k][i] * y[i + k]; y[i] = v; } return y;
}
let E, N, far; for (let round = 0; round < 80; round++) {
  E = solve(P.map(p => p[0])); N = solve(P.map(p => p[1])); const d = P.map((p, i) => Math.hypot(E[i] - p[0], N[i] - p[1])); far = Math.max(...d); if (far <= FAR) break;
  const m = new Float64Array(n).fill(1); d.forEach((v, i) => { if (v > FAR) for (let k = Math.max(0, i - 12); k <= Math.min(n - 1, i + 12); k++) m[k] = Math.min(m[k], .7); }); for (let k = 0; k < n; k++) lam[k] *= m[k];
}
const Q = P.map((p, i) => [Math.round(E[i] * 1000) / 1000, Math.round(N[i] * 1000) / 1000, ...p.slice(2)]);
// 兩點之間原本直線相連，改成順著前後兩點的彎
const line = "return [mix(a[0],b[0],q-k),mix(a[1],b[1],q-k),mix(a[2],b[2],q-k)]", curve = "const z=points[k-1]||a,c=points[k+2]||b,f=q-k,bend=i=>a[i]+f*(b[i]-z[i]+f*(2*z[i]-5*a[i]+4*b[i]-c[i]+f*(3*(a[i]-b[i])+c[i]-z[i])))/2\n  return [bend(0),bend(1),mix(a[2],b[2],f)]";
let out = text.slice(0, b0) + JSON.stringify(Q) + text.slice(b1); if (out.includes(line)) out = out.replace(line, curve); else if (!out.includes(curve)) throw Error('找不到內插那一行');
fs.writeFileSync(FILE, out); const t = turn(Q), o = turn(P); console.log(`最多移 ${far.toFixed(2)} m；一點轉的角度最大 ${Math.max(...o.map(Math.abs)).toFixed(2)}° → ${Math.max(...t.map(Math.abs)).toFixed(2)}°；忽有忽無 ${worst.toFixed(2)}° → ${rough(Q).toFixed(2)}°`);
