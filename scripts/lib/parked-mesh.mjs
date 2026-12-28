// 停放車的靜態網格：收面、把太長的面切小、烤出縫隙裡的陰影、壓成檔案。
import zlib from 'node:zlib';
export const STEP = .0005;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
export class Mesh {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.uv = []; this.faces = [[], []]; }   // faces：遠近都畫的、近看才畫的
  vertex(p, n, c, m, uv = [0, 0]) { this.p.push(p); this.n.push(n); this.c.push(c); this.m.push(m); this.uv.push(uv); return this.p.length - 1; }
  quad(a, b, c, d, n, hex, mode, fine, uv) {
    const t = typeof hex === 'string' ? rgb(hex) : hex, u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => c[i] - a[i]), k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], turn = k[0] * n[0][0] + k[1] * n[0][1] + k[2] * n[0][2] < 0, i = [a, b, c, d].map((p, j) => this.vertex(p, n[j], t, mode, uv?.[j]));
    this.faces[+!!fine].push(...turn ? [i[0], i[2], i[1], i[0], i[3], i[2]] : [i[0], i[1], i[2], i[0], i[2], i[3]]);
  }
  geometry(g, hex, mode, fine) { const t = rgb(hex), P = g.attributes.position, N = g.attributes.normal, o = this.p.length, f = this.faces[+!!fine]; for (let i = 0; i < P.count; i++) this.vertex([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)], t, mode); if (g.index) for (const i of g.index.array) f.push(o + i); else for (let i = 0; i < P.count; i++) f.push(o + i); }
  // 長邊超過 max 的三角形對半切，頂點上的陰影才夠細
  split(max) {
    for (const [k, f] of this.faces.entries()) {
      const out = [], todo = []; for (let i = 0; i < f.length; i += 3) todo.push([f[i], f[i + 1], f[i + 2]]); const mids = new Map(), d = (a, b) => Math.hypot(...[0, 1, 2].map(i => this.p[a][i] - this.p[b][i])), mix = (A, a, b) => A[a].map((v, i) => (v + A[b][i]) / 2);
      const half = (a, b) => { const key = a < b ? a * 1e6 + b : b * 1e6 + a; if (!mids.has(key)) mids.set(key, this.vertex(mix(this.p, a, b), mix(this.n, a, b), this.c[a], this.m[a], mix(this.uv, a, b))); return mids.get(key); };
      while (todo.length) { const [a, b, c] = todo.pop(), l = [d(a, b), d(b, c), d(c, a)], w = Math.max(...l); if (w <= max) { out.push(a, b, c); continue; } if (l[0] === w) { const m = half(a, b); todo.push([a, m, c], [m, b, c]); } else if (l[1] === w) { const m = half(b, c); todo.push([a, b, m], [a, m, c]); } else { const m = half(c, a); todo.push([a, b, m], [m, b, c]); } }
      this.faces[k] = out;
    }
  }
  // 平面拼出來的弧面：同一點、夾角小於約 38 度的法線取平均
  smooth(modes) {
    const at = new Map(), list = []; for (let i = 0; i < this.p.length; i++) if (modes.includes(this.m[i])) { const k = this.p[i].map(v => Math.round(v * 200)).join(); (at.get(k) || at.set(k, []).get(k)).push(i); list.push([i, k]); }
    const next = list.map(([i, k]) => { const a = this.n[i], s = [0, 0, 0], seen = new Set(); for (const j of at.get(k)) { const b = this.n[j], key = b.map(v => Math.round(v * 50)).join(); if (seen.has(key)) continue; seen.add(key); if (a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > .79) for (const e of [0, 1, 2]) s[e] += b[e]; } const l = Math.hypot(...s) || 1; return s.map(v => v / l); }); for (const [j, [i]] of list.entries()) this.n[i] = next[j];
  }
  // 停著的車集電弓是降下來的：高出車頂的部分往下壓平
  fold(roof = 4.06) { for (const p of this.p) if (p[1] > roof) p[1] = roof + (p[1] - roof) * .2; }
  // 每個頂點往外看 22 個方向，1.1 公尺內被擋住越多越暗
  shade(floor = .3) {
    const S = .07, R = 1.1, solid = new Set(), key = (x, y, z) => ((x + 512) * 1024 + y + 512) * 1024 + z + 512, q = v => Math.floor(v / S);
    for (const f of this.faces) for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [f[i], f[i + 1], f[i + 2]].map(j => this.p[j]), n = Math.max(1, Math.ceil(Math.max(Math.hypot(...a.map((v, j) => v - b[j])), Math.hypot(...a.map((v, j) => v - c[j])), Math.hypot(...b.map((v, j) => v - c[j]))) / (S * .8))); for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) solid.add(key(...[0, 1, 2].map(j => q(a[j] + (b[j] - a[j]) * u / n + (c[j] - a[j]) * v / n)))); }
    const dirs = Array.from({length: 44}, (_, i) => { const y = 1 - (i + .5) / 22, r = Math.sqrt(1 - y * y), t = i * 2.39996; return [r * Math.cos(t), y, r * Math.sin(t)]; }), memo = new Map();
    this.a = this.p.map((p, i) => { const n = this.n[i], k = [...p, ...n].map(v => Math.round(v * 40)).join(); if (memo.has(k)) return memo.get(k); let open = 0, all = 0; for (const d of dirs) { const w = d[0] * n[0] + d[1] * n[1] + d[2] * n[2]; if (w < .12) continue; all += w; let hit = 1; for (let t = S * 2.1; t < R; t += S * .9) { const o = p.map((v, j) => v + n[j] * S * 1.1 + d[j] * t); if (o[1] < -.1 || solid.has(key(...o.map(q)))) { hit = Math.min(1, t / R) ** .8 * .8; break; } } open += w * hit; } const v = floor + (1 - floor) * Math.min(1, open / all * 1.12); memo.set(k, v); return v; });
  }
  pack(info, map = null) {
    const seen = new Map(), P = [], N = [], C = [], U = [], to = this.p.map((p, i) => { const v = [...p.map(e => Math.round(e / STEP)), this.m[i]], n = this.n[i].map(e => Math.max(-127, Math.min(127, Math.round(e * 127)))), c = [...this.c[i], Math.round((this.a?.[i] ?? 1) * 255)], u = this.uv[i].map(e => Math.round(Math.min(1, Math.max(0, e)) * 65535)), key = [...v, ...n.map(e => e >> 2), c[0], c[1], c[2], c[3] >> 3, ...u].join(); let j = seen.get(key); if (j == null) { j = P.length / 4; seen.set(key, j); P.push(...v); N.push(...n, 0); C.push(...c); U.push(...u); } return j; });
    const F = this.faces.map(f => { const o = []; for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [to[f[i]], to[f[i + 1]], to[f[i + 2]]]; if (a !== b && b !== c && a !== c) o.push(a, b, c); } return o; }), count = P.length / 4, wide = count > 65535, parts = [Int16Array.from(P), Int8Array.from(N), Uint8Array.from(C), Uint16Array.from(U), (wide ? Uint32Array : Uint16Array).from([...F[0], ...F[1]]), ...map ? [map] : []], list = [], bytes = []; let o = 0;
    for (const a of parts) { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4; list.push([o, b.length]); bytes.push(b, Buffer.alloc(pad)); o += b.length + pad; }
    let head = JSON.stringify({...info, step: STEP, vertices: count, wide, base: F[0].length, map: !!map, parts: list}); head += ' '.repeat((4 - (Buffer.byteLength(head) + 4) % 4) % 4); const h = Buffer.from(head), size = Buffer.alloc(4); size.writeUInt32LE(h.length);
    return {bytes: zlib.gzipSync(Buffer.concat([size, h, ...bytes]), {level: 9}), faces: F.map(f => f.length / 3), count};
  }
}
