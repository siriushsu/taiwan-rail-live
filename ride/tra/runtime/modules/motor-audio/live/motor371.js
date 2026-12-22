export const K = 1, VM = 12.3, UMAX = 17;
const UP = [[172.9, 0], [184, 11.1], [191.7, 17]];
const DN = [[1142.8, 12.3], [1154, 0]];
const START = 172.9, STOP = 1154, LOCK = 166.25, HISS = 151.71;
export const lock = -1.42, open = 0.5;
const HP = Math.PI / 2, FAR = 1e9;
const bound = (x, a, b) => x < a ? a : x > b ? b : x;
const rise = (t, a, f) => t <= a ? 0 : t >= a + f ? 1 : Math.sin((t - a) / f * HP);
const fall = (t, b, f) => t <= b - f ? 1 : t >= b ? 0 : Math.cos((t - b + f) / f * HP);
function find(q, n, dir) {
  let a = 0, b = q.length - 1;
  if ((n - q[a][1]) * dir <= 0) return q[a][0];
  if ((n - q[b][1]) * dir >= 0) return q[b][0];
  while (b - a > 1) {
    const m = a + b >> 1;
    (n - q[m][1]) * dir >= 0 ? a = m : b = m;
  }
  const d = q[b][1] - q[a][1];
  return q[a][0] + (d ? (n - q[a][1]) / d : 0) * (q[b][0] - q[a][0]);
}
class Track {
  constructor(e, clip) {
    this.e = e;
    this.clip = clip;
    this.g = 0;
    this.live = false;
    this.c = 0;
    this.k = -1;
    this.n = 0;
    this.a = new Float32Array(e.X);
    this.b = new Float32Array(e.X);
  }
  render(L, R, o, n, goal, p0, p1, tol) {
    const e = this.e, m = e[this.clip], lim = n / (e.sr * 0.02), g0 = this.g, g1 = this.g = bound(goal, g0 - lim, g0 + lim);
    if (!(g0 > 0 || g1 > 0)) {
      this.live = false;
      return;
    }
    if (!this.live) {
      this.live = true;
      this.k = -1;
      this.c = bound(Math.round((p0 - m.t0) * e.sr), 0, m.l.length - 2 * e.X);
    } else if (this.k < 0 && Math.abs(this.c / e.sr + m.t0 - p0) > tol) this.jump(p0, p1, tol);
    const l = m.l, r = m.r, S = 1 / 32768, d = (g1 - g0) / n, end = l.length - 1;
    let g = g0;
    for (let i = o; i < o + n; i++) {
      if (this.k >= 0) {
        L[i] += this.a[this.k] * g;
        R[i] += this.b[this.k] * g;
        if (++this.k === e.X) this.k = -1;
      } else {
        const c = this.c < end ? this.c++ : end;
        L[i] += l[c] * S * g;
        R[i] += r[c] * S * g;
      }
      g += d;
    }
  }
  // 在目標前後 15 毫秒內找波形最像的位置，交疊 21 毫秒；高低頻各自補償，接點不變小聲也不爆
  jump(p0, p1, tol) {
    const { X, sr } = this.e, { l, r, t0 } = this.e[this.clip], co = this.c, R0 = Math.round(sr * 0.0146);
    const lead = Math.sign(Math.round((p1 - p0) * sr) - 2e3) * 0.8 * tol;
    const goal = Math.round((p0 + (p1 - p0) * X / 4e3 + lead - t0) * sr - X / 2);
    const top = l.length - 2 * X, lo = bound(goal - R0, 0, top), hi = bound(goal + R0, 0, top);
    let best = -Infinity, cn = lo;
    for (let step = 8; step >= 1; step >>= 3) {
      const a = step === 8 ? lo : Math.max(lo, cn - 8), b = step === 8 ? hi : Math.min(hi, cn + 8), hop = step === 8 ? 8 : 3;
      if (step === 1) best = -Infinity;
      for (let k = a; k <= b; k += step) {
        let dot = 0, pow = 1;
        for (let i = 0; i < X; i += hop) {
          const v = l[k + i] + r[k + i];
          dot += v * (l[co + i] + r[co + i]);
          pow += v * v;
        }
        const s = dot / Math.sqrt(pow);
        if (s > best) {
          best = s;
          cn = k;
        }
      }
    }
    const P = 96, A = 1 - Math.exp(-2 * Math.PI * 650 / sr), S = 1 / 32768;
    const low = (x, at) => {
      const y = new Float32Array(X);
      let u = x[Math.max(0, at - P)], v = u;
      for (let i = -P; i < X; i++) {
        u += A * (x[Math.max(0, at + i)] - u);
        v += A * (u - v);
        if (i >= 0) y[i] = v;
      }
      return y;
    };
    const ul = low(l, co), ur = low(r, co), vl = low(l, cn), vr = low(r, cn);
    let d0 = 0, u0 = 1e-9, v0 = 1e-9, d1 = 0, u1 = 1e-9, v1 = 1e-9;
    for (let i = 0; i < X; i += 2) {
      const a = ul[i], b = vl[i], c = ur[i], d = vr[i], f = l[co + i] - a, g = l[cn + i] - b, h = r[co + i] - c, j = r[cn + i] - d;
      d0 += a * b + c * d;
      u0 += a * a + c * c;
      v0 += b * b + d * d;
      d1 += f * g + h * j;
      u1 += f * f + h * h;
      v1 += g * g + j * j;
    }
    const q0 = bound(d0 / Math.sqrt(u0 * v0), -0.5, 1), q1 = bound(d1 / Math.sqrt(u1 * v1), -0.5, 1);
    for (let i = 0; i < X; i++) {
      const a = Math.sin(i / (X - 1) * HP) ** 2, b = 1 - a, w = a * a + b * b, n0 = S / Math.sqrt(w + 2 * q0 * a * b), n1 = S / Math.sqrt(w + 2 * q1 * a * b);
      this.a[i] = (ul[i] * b + vl[i] * a) * n0 + ((l[co + i] - ul[i]) * b + (l[cn + i] - vl[i]) * a) * n1;
      this.b[i] = (ur[i] * b + vr[i] * a) * n0 + ((r[co + i] - ur[i]) * b + (r[cn + i] - vr[i]) * a) * n1;
    }
    this.c = cn + X;
    this.k = 0;
    this.n++;
  }
}
class Bed {
  constructor(e, zones, fade, min, max) {
    Object.assign(this, { e, zones, fade, min, max, g: 0, now: null, next: null, k: 0, last: [], seed: 20261217, total: zones.reduce((s, z) => s + z[1] - z[0], 0) });
  }
  random() {
    this.seed = Math.imul(this.seed, 1664525) + 1013904223 >>> 0;
    return this.seed / 4294967296;
  }
  pick() {
    let a, b;
    for (let i = 0; i < 24; i++) {
      let x = this.random() * this.total;
      const zone = this.zones.find((z) => (x -= z[1] - z[0]) < 0) || this.zones.at(-1);
      const n = Math.min(this.min + this.random() * (this.max - this.min), zone[1] - zone[0]);
      a = zone[0] + this.random() * (zone[1] - zone[0] - n);
      b = a + n;
      if (this.last.every(([u, v]) => b <= u || a >= v)) break;
    }
    this.last = [...this.last.slice(-1), [a, b]];
    const p = this.e.from(a);
    return { l: p.l, r: p.r, at: (a - p.t0) * this.e.sr, end: (b - p.t0) * this.e.sr };
  }
  render(L, R, o, n, goal, speed = 1) {
    const e = this.e, lim = n / (e.sr * 0.02), g0 = this.g, g1 = this.g = bound(goal, g0 - lim, g0 + lim);
    if (!(g0 > 0 || g1 > 0)) {
      this.now = this.next = null;
      this.last.length = 0;
      return;
    }
    this.now ||= this.pick();
    const F = Math.round(this.fade * e.sr), d = (g1 - g0) / n;
    let g = g0;
    for (let i = o; i < o + n; i++, g += d) {
      if (!this.next && (this.now.end - this.now.at) / speed <= F) {
        this.next = this.pick();
        this.k = 0;
      }
      if (this.next) {
        const x = this.k / F * HP;
        this.put(L, R, i, this.now, g * Math.cos(x), speed);
        this.put(L, R, i, this.next, g * Math.sin(x), speed);
        if (++this.k >= F) {
          this.now = this.next;
          this.next = null;
        }
      } else this.put(L, R, i, this.now, g, speed);
    }
  }
  put(L, R, i, q, g, speed) {
    const { l, r } = q, c = Math.min(Math.floor(q.at), l.length - 3), f = q.at - c, S = g / 32768;
    if (c > 0 && f) {
      const a = f * (-0.5 + f * (1 - 0.5 * f)), b = 1 + f * f * (1.5 * f - 2.5), d = f * (0.5 + f * (2 - 1.5 * f)), h = f * f * (0.5 * f - 0.5);
      L[i] += (l[c - 1] * a + l[c] * b + l[c + 1] * d + l[c + 2] * h) * S;
      R[i] += (r[c - 1] * a + r[c] * b + r[c + 1] * d + r[c + 2] * h) * S;
    } else {
      L[i] += l[Math.max(0, c)] * S;
      R[i] += r[Math.max(0, c)] * S;
    }
    q.at += speed;
  }
}
export class Engine371 {
  constructor(sr) {
    this.sr = sr;
    this.X = Math.round(sr * 1024 / 48e3);
    this.close = new Track(this, "main");
    this.up = new Track(this, "main");
    this.down = new Track(this, "side");
    this.gate = new Track(this, "main");
    this.run = new Bed(this, [[1124.6, 1133.2], [1140, 1142.7]], 0.9, 3, 5.5);
    this.hall = new Bed(this, [[159.75, 162.1]], 0.6, 1.5, 2.3);
    this.key = "";
    this.on = false;
    this.amp = 0;
    this.t = 0;
    this.rate = 1;
    this.delta = 0;
    this.dep = FAR;
    this.tc = -8.4;
    this.cin = -FAR;
    this.peak = 0;
    this.sum = 0;
    this.frames = 0;
    this.resets = 0;
  }
  // 素材：從原錄音第 t0 秒開始的一段，Int16。t0≥1000 是古亭那段
  add(t0, l, r) {
    const p = { t0, l, r };
    t0 >= 1e3 ? this.side = p : this.main = p;
  }
  get ready() {
    return !!(this.side && this.main);
  }
  from(t) {
    return t >= 1e3 ? this.side : this.main;
  }
  get jumps() {
    return this.close.n + this.up.n + this.down.n + this.gate.n;
  }
  speed(t) {
    const x = t / this.step, q = this.prof;
    if (!(x > 0) || x >= q.length - 1) return 0;
    const i = Math.floor(x);
    return q[i] + (q[i + 1] - q[i]) * (x - i);
  }
  // prof：從發車起每 step 秒的車速 m/s；dep：本段時間軸上下一次發車的時刻，沒有就不給
  config({ key, D, prof, step = 0.1, t, rate = 1, dep = FAR }, force = false) {
    if (this.key !== key || this.D !== D) {
      this.cin = this.on && !force && this.dep < FAR && Math.abs(this.t - this.dep - t) < 0.6 ? this.tc : -FAR;
      Object.assign(this, { key, D, step, t, delta: 0 });
      this.prof = prof || this.prof;
      const q = this.prof, top = this.top = Math.max(...q);
      const up = (lim) => {
        const a = q.findIndex((v) => v >= lim);
        return (a - (a ? (q[a] - lim) / (q[a] - q[a - 1] || 1) : 0)) * step;
      };
      const dn = (lim) => {
        let b = q.length - 1;
        while (b > 0 && q[b] < lim) b--;
        return (b + (b < q.length - 1 ? (q[b] - lim) / (q[b] - q[b + 1] || 1) : 0)) * step;
      };
      const limU = Math.min(top * 0.997, UMAX), limD = Math.min(top * 0.997, VM), ta = this.ta = up(limU), tb = this.tb = dn(limD), mid = (ta + tb) / 2;
      this.pa = find(UP, K * limU, 1);
      this.pb = find(DN, K * limD, -1);
      if (tb - ta < 2) Object.assign(this, { outA: mid + 0.45, inB: mid - 0.45, inC: FAR, outC: FAR });
      else Object.assign(this, { outA: ta + 0.8, inC: ta - 0.1, inB: tb - 0.35, outC: tb + 0.55 });
    } else if (force || !this.on || rate !== this.rate || Math.abs(t - this.t) > 0.105 * rate) {
      this.t = t;
      this.delta = 0;
      this.resets++;
    } else this.delta = bound((t - this.t) * 2, -0.05 * rate, 0.05 * rate);
    this.rate = rate;
    this.dep = dep;
    this.on = true;
    this.tc = Math.max(-8.4, D + 3.7 - dep);
  }
  pa_(t) {
    return t < 0 ? START + t : t < this.ta ? find(UP, K * this.speed(t), 1) : this.pa + t - this.ta;
  }
  pb_(t) {
    return t < this.tb ? this.pb - this.tb + t : t < this.D ? find(DN, K * this.speed(t), -1) : STOP + t - this.D;
  }
  block(L, R, o, n) {
    const { D, dep, tc, cin } = this, go = (this.rate + this.delta) / this.sr, t = this.t, e = t + n * go, far = 2e3 * go, half = D / 2, u = e - dep;
    const tail = t > half, t0 = tail ? dep : 0;
    this.close.render(L, R, o, n, tail ? rise(u, tc, 0.6) : rise(e, cin, 0.6) * fall(e, 0.45, 0.55), LOCK + t - t0 - lock, LOCK + t - t0 - lock + far, 0.08);
    if (e < this.outA || this.up.g) this.up.render(L, R, o, n, rise(e, -0.1, 0.55) * fall(e, this.outA, 0.9), this.pa_(t), this.pa_(t + far), 0.36);
    const v = this.speed(e) / VM;
    if (this.inC < FAR) this.run.render(L, R, o, n, rise(e, this.inC, 0.9) * fall(e, this.outC, 0.9) * v ** 1.5, bound(v, 0.2, 1.6));
    if (e > this.inB || this.down.g) this.down.render(L, R, o, n, rise(e, this.inB, 0.9) * fall(e, D + open, 0.2), this.pb_(t), this.pb_(t + far), 0.12);
    if (e > D || this.gate.g) this.gate.render(L, R, o, n, rise(e, D + open - 0.2, 0.2) * fall(e, D + open + 2.7, 0.6), HISS + t - D - open, HISS + t - D - open + far, 0.08);
    if (e > D || this.hall.g) this.hall.render(L, R, o, n, rise(e, D + open + 2.3, 0.6) * (dep < FAR ? fall(u, tc + 0.6, 0.6) : 1));
    this.t = e;
  }
  read(L, R) {
    const N = L.length;
    L.fill(0);
    R.fill(0);
    if (!this.key || !this.on && !this.amp) return;
    for (let o = 0; o < N; o += 128) this.block(L, R, o, Math.min(128, N - o));
    const d = (this.on ? 1 : -1) / (this.sr * 0.012);
    for (let i = 0; i < N; i++) {
      this.amp = bound(this.amp + d, 0, 1);
      L[i] *= this.amp;
      R[i] *= this.amp;
      const a = Math.max(Math.abs(L[i]), Math.abs(R[i]));
      if (a > this.peak) this.peak = a;
      this.sum += L[i] * L[i] + R[i] * R[i];
    }
    this.frames += N;
    if (!this.on && !this.amp) for (const v of [this.close, this.up, this.down, this.gate, this.run, this.hall]) {
      v.g = 0;
      v.live = false;
      v.now = v.next = null;
    }
  }
}
if (typeof AudioWorkletProcessor !== "undefined") {
  registerProcessor("rail-island-trtc371", class extends AudioWorkletProcessor {
    constructor() {
      super();
      const e = this.e = new Engine371(sampleRate);
      this.last = 0;
      this.port.onmessage = ({ data: m }) => {
        if (m.l) {
          e.add(m.t0, m.l, m.r);
          if (e.ready) this.port.postMessage({ ready: true });
        } else if (m.off) e.on = false;
        else if (m.end) this.end = true;
        else if (e.ready) e.config({ ...m, t: m.t + bound(currentTime - m.at, 0, 0.08) * m.rate }, m.seek);
      };
    }
    process(_, [[l, r]]) {
      if (this.end) return false;
      const e = this.e;
      if (!e.ready || !e.on && !e.amp) return true;
      e.read(l, r);
      const n = e.frames - this.last;
      if (n > sampleRate / 4 || !e.amp) {
        this.port.postMessage({ frames: e.frames, peak: e.peak, rms: Math.sqrt(e.sum / 2 / n), t: e.t, key: e.key, resets: e.resets, jumps: e.jumps });
        this.last = e.frames;
        e.peak = e.sum = 0;
      }
      return true;
    }
  });
}
