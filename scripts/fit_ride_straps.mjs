// 列車視角與月台的人物：把後背包的兩條背帶重新貼到每個人身上。原本的背帶停在肚子前面、女生的還浮在外面；
// 改成從肩膀沿胸口往下、在腋下繞到側面，接回背包底。只搬原本那些頂點，面數、檔案編排都不變；重跑結果相同。
// 重產人物之後要再跑一次，跑完接著跑 pack_ride_people.mjs。用法：node scripts/fit_ride_straps.mjs [--out=資料夾]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { unpack } from '../ride/runtime/modules/people/real/unpack.mjs';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ride/runtime/modules/people/real'), arg = process.argv.slice(2);
if (arg.some(a => !a.startsWith('--out='))) throw Error('只認得 --out=資料夾'); const to = arg[0]?.slice(6) || dir;
const BONES = 53, CHEST = 4, ARM = 8, SKIP = new Set([9, 10, 13, 14]), NEAR = new Set([5, 6, 8, 12]); // 前臂與手不算身體，23 以後是手指；頭頸（含頭髮）與上臂只在肩膀找不到衣服時才用
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const n = Math.hypot(...a) || 1; return a.map(v => v / n); }, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const curve = (P, t) => { const n = P.length - 1, i = Math.min(n - 1, Math.floor(t)), u = t - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return b.map((_, e) => .5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)); };

for (const id of fs.readdirSync(dir).filter(f => /^[hwk]\d\.bin$/.test(f)).map(f => f.slice(0, -4))) {
  const raw = Buffer.from(await unpack(new Uint8Array(fs.readFileSync(path.join(dir, id + '.bin'))).buffer)), size = raw.readUInt32LE(0), head = JSON.parse(raw.toString('utf8', 4, 4 + size)), n = head.n, at = 4 + size, V = at + BONES * 28, I = V + n * 24;
  const pos = i => [0, 1, 2].map(c => head.lo[c] + raw.readUInt16LE(V + i * 24 + c * 2) / 65535 * (head.hi[c] - head.lo[c])), kit = i => raw[V + i * 24 + 11], skin = i => [0, 1, 2, 3].map(e => [raw[V + i * 24 + 16 + e], raw[V + i * 24 + 20 + e] / 255]), joint = b => [4, 5, 6].map(e => raw.readFloatLE(at + (b * 7 + e) * 4));
  const pack = []; for (let i = 0; i < n; i++) if (kit(i) === 3) pack.push(i); if (pack.length !== 288 || pack[287] - pack[0] !== 351) throw Error(`${id} 的背包編排不同`);
  // 身體的三角形
  const main = i => skin(i).reduce((a, b) => b[1] > a[1] ? b : a)[0], tri = []; for (let k = 0; k < head.lod[0]; k += 3) { const t = [0, 1, 2].map(e => raw.readUInt16LE(I + (k + e) * 2)); if (t.some(i => kit(i) || SKIP.has(main(i)) || main(i) > 22)) continue; const p = t.map(pos); tri.push({ t, p, near: t.some(i => NEAR.has(main(i))), e1: sub(p[1], p[0]), e2: sub(p[2], p[0]) }); }
  // 從外面往身體射，回傳最外面碰到的點
  const cast = (o, d, far, near) => { let best = null; for (const T of tri) { if (T.near !== near) continue; const h = cross(d, T.e2), a = dot(T.e1, h); if (Math.abs(a) < 1e-12) continue; const s = sub(o, T.p[0]), u = dot(s, h) / a; if (u < 0 || u > 1) continue; const q = cross(s, T.e1), v = dot(d, q) / a; if (v < 0 || u + v > 1) continue; const r = dot(T.e2, q) / a; if (r > 0 && r < far && (!best || r < best.r)) best = { r, T, w: [1 - u - v, u, v] }; } return best && { ...best, at: add(o, d, best.r) }; };
  const box = pack.slice(0, 64).map(pos), low = Math.min(...box.map(p => p[1])), wide = Math.max(...box.map(p => p[0])), back = Math.max(...box.map(p => p[2])), high = Math.max(...box.map(p => p[1])), k = (head.tall || head.hi[1]) / 1.74, top = joint(ARM)[1], x = .104 * k, zc = joint(CHEST)[2] + .01 * k, w = .0175 * Math.max(.85, k);
  const put = (i, p, nn, b) => { const o = V + i * 24; for (let c = 0; c < 3; c++) { raw.writeUInt16LE(Math.round(Math.min(1, Math.max(0, (p[c] - head.lo[c]) / (head.hi[c] - head.lo[c]))) * 65535), o + c * 2); raw.writeInt8(Math.round(nn[c] * 127), o + 8 + c); } for (let e = 0; e < 4; e++) { raw[o + 16 + e] = b[e]?.[0] || 0; raw[o + 20 + e] = b[e]?.[1] || 0; } };
  const worn = h => { const m = new Map(); if (h) h.T.t.forEach((i, e) => { for (const [b, v] of skin(i)) if (v) m.set(b, (m.get(b) || 0) + v * h.w[e]); }); else m.set(CHEST, 1); const l = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), s = l.reduce((a, b) => a + b[1], 0), o = l.map(([b, v]) => [b, Math.round(v / s * 255)]); o[0][1] += 255 - o.reduce((a, b) => a + b[1], 0); return o; };
  for (const [side, first] of [[-1, 64], [1, 176]]) {
    // 每一點：從哪個中心、往哪個方向找身體表面。前七點在肩膀那個直切面上繞過去，後面繞著身體水平轉到背後
    const over = deg => { const a = deg * Math.PI / 180; return [[side * x, top - .1 * k, zc], [0, Math.sin(a), Math.cos(a)]]; }, round = (deg, y) => { const a = deg * Math.PI / 180; return [[0, y, zc], [side * Math.sin(a), 0, Math.cos(a)]]; }, face = (dx, y) => [[side * (x + dx), y, zc], [0, 0, 1]];
    const rays = [over(140), over(112), over(88), over(64), over(38), over(14), face(0, top - .13 * k), face(.004 * k, top - .185 * k), round(56, top - .235 * k), round(78, top - .265 * k), round(102, top - .285 * k), round(126, top - .305 * k)];
    const found = rays.map(([c, d]) => { const o = add(c, d, .32 * k), i = d.map(v => -v), h = cast(o, i, .29 * k, false) || cast(add(c, d, .15 * k), i, .12 * k, true); return h ? { p: h.at, d } : null; }).filter(Boolean); if (found.length < 9) throw Error(`${id} 有 ${rays.length - found.length} 點找不到身體`);
    const P = [[side * x * .9, high - .035 * k, back - .012], ...found.map(f => f.p), [side * (wide - .012), Math.max(low + .05 * k, top - .36 * k), back - .012]], D = [found[0].d, ...found.map(f => f.d), found.at(-1).d];
    const fine = Array.from({ length: 261 }, (_, i) => i / 260 * (P.length - 1)), line = fine.map(t => curve(P, t)), len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(...sub(line[i], line[i - 1])));
    const ring = Array.from({ length: 15 }, (_, i) => { const goal = Math.min(len.at(-1) - 1e-6, len.at(-1) * i / 14), j = Math.min(len.length - 2, Math.max(0, len.findIndex(v => v >= goal) - 1)), t = fine[j] + (fine[j + 1] - fine[j]) * (goal - len[j]) / (len[j + 1] - len[j] || 1), q = Math.min(D.length - 2, Math.floor(t)), d = unit(mix(D[q], D[q + 1], t - q)), p = curve(P, t), way = unit(sub(curve(P, Math.min(P.length - 1, t + .05)), curve(P, Math.max(0, t - .05)))), across = unit(cross(d, way)), end = i === 0 || i === 14;
      const on = p => { const i = d.map(v => -v); return end ? null : cast(add(p, d, .12), i, .17, false) || cast(add(p, d, .025), i, .06, true); }, mid = on(p), c = mid?.at || p, l = on(add(p, across, -w)), r = on(add(p, across, w)), edge = (h, m) => h && dot(sub(h.at, c), d) > -.02 ? h.at : add(c, across, m * w);
      return { end, d, across, up: 0, mid: c, l: edge(l, -1), r: edge(r, 1), b: worn(mid) }; });
    const RISE = { l: .003, mid: .0095, r: .003 }, spot = (R, e) => add(R[e], R.d, RISE[e] + R.up);
    // 兩節中間衣服的皺褶可能凸出來，凸多少就把那兩節墊高多少
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 14; i++) { const a = ring[i], b = ring[i + 1]; let need = 0; for (const e of ['l', 'mid', 'r']) for (const t of [.25, .5, .75]) { const p = mix(spot(a, e), spot(b, e), t), d = unit(mix(a.d, b.d, t)), h = cast(add(p, d, .05), d.map(v => -v), .05, false); if (h) need = Math.max(need, .05 - h.r + .0015); } for (const R of [a, b]) if (!R.end) R.up = Math.min(.02, R.up + need * .7); }
    for (const R of ring) for (const e of ['l', 'mid', 'r']) R['at_' + e] = spot(R, e);
    for (let i = 0; i < 14; i++) { const a = ring[i], b = ring[i + 1]; for (const [m, q] of [[-1, 0], [1, 1]]) {
      const e = m < 0 ? 'at_l' : 'at_r', quad = [[a[e], a, m], [a.at_mid, a, 0], [b.at_mid, b, 0], [b[e], b, m]], out = unit(cross(sub(quad[1][0], quad[0][0]), sub(quad[2][0], quad[0][0]))); if (dot(out, a.d) < 0) quad.reverse();
      quad.forEach(([p, R, tilt], v) => put(pack[first + (i * 2 + q) * 4 + v], p, unit(add(R.d, R.across, tilt * .7)), R.b)); } }
  }
  // 相鄰兩點離太遠＝有一點飛出去了
  const P9 = pack.slice(64).map(pos); let long = 0; for (let q = 0; q < P9.length; q += 4) for (let e = 0; e < 4; e++) long = Math.max(long, Math.hypot(...sub(P9[q + e], P9[q + (e + 1) % 4]))); if (long > .16) throw Error(`${id} 的背帶有一節長 ${long.toFixed(2)} 公尺`);
  fs.writeFileSync(path.join(to, id + '.bin'), raw); console.log(id, `最長一節 ${(long * 100).toFixed(1)} 公分`);
}
