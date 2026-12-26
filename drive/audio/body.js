// 車外的聲音怎麼進到車裡。Body：地板與車體（固定的頻率形狀＋密而短的反射）；Place：周圍是隧道、明線、月台還是橋；Portal：進出洞口那一下。
import { Band, Struck, clamp, dB } from './voices.js'

// 一段二階濾波，左右各一份狀態。kind：peak 峰谷、low 低架、high 高架、cut 低切、stop 高切
class Biquad {
  constructor(sr, kind, f, gain = 0, q = 0.7) {
    const w = 2 * Math.PI * Math.min(f, sr * 0.45) / sr, c = Math.cos(w), s = Math.sin(w) / 2 / q, A = 10 ** (gain / 40), r = 2 * Math.sqrt(A) * s
    const [b0, b1, b2, a0, a1, a2] = {
      peak: [1 + s * A, -2 * c, 1 - s * A, 1 + s / A, -2 * c, 1 - s / A],
      low: [A * (A + 1 - (A - 1) * c + r), 2 * A * (A - 1 - (A + 1) * c), A * (A + 1 - (A - 1) * c - r), A + 1 + (A - 1) * c + r, -2 * (A - 1 + (A + 1) * c), A + 1 + (A - 1) * c - r],
      high: [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r), A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r],
      cut: [(1 + c) / 2, -1 - c, (1 + c) / 2, 1 + s, -2 * c, 1 - s], stop: [(1 - c) / 2, 1 - c, (1 - c) / 2, 1 + s, -2 * c, 1 - s],
    }[kind]
    Object.assign(this, { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0, z: new Float64Array(4) })
  }
  run(L, R, n) {
    const { b0, b1, b2, a1, a2, z } = this
    let [p, q, r, s] = z
    for (let i = 0; i < n; i++) {
      const u = L[i], x = b0 * u + p, v = R[i], y = b0 * v + r
      p = b1 * u - a1 * x + q; q = b2 * u - a2 * x; r = b1 * v - a1 * y + s; s = b2 * v - a2 * y; L[i] = x; R[i] = y
    }
    z[0] = p; z[1] = q; z[2] = r; z[3] = s
  }
}

// 八條互相回授的延遲線。長度是車廂裡牆、地板、車頂之間來回的距離
const PATHS = [2.9, 4.3, 5.9, 7.7, 9.9, 12.1, 14.9, 18.1]   // 毫秒
export class Room {
  constructor(sr, time = 0.25, size = 1, soft = 0.35) {
    this.sr = sr; this.lines = PATHS.map(ms => new Float32Array(Math.round(ms * size * sr / 1000)))
    this.back = Float64Array.from(this.lines, l => 10 ** (-3 * l.length / sr / time)); this.soft = soft
    this.at = new Int32Array(8); this.lp = new Float64Array(8); this.out = PATHS.map(() => new Float64Array(128)); this.sum = new Float64Array(128); this.rest = 0; this.hold = sr * time * 1.2
  }
  // x、y 是左右輸入，反射加到 L、R。一條一條算比一個樣本一個樣本算快，但一次不能比最短的那條長
  add(L, R, x, y, n, wet) {
    if (wet > 1e-4) this.rest = this.hold; else if ((this.rest -= n) <= 0) return
    const { lines, back, at, lp, out, sum } = this, keep = 1 - this.soft, step = lines[0].length
    for (let from = 0; from < n; from += step) {
      const to = Math.min(n, from + step); sum.fill(0)
      for (let k = 0; k < 8; k++) {
        const line = lines[k], o = out[k]; let p = at[k], z = lp[k]
        for (let i = from; i < to; i++) { z += (line[p] - z) * keep; o[i] = z; sum[i] += z; if (++p === line.length) p = 0 }
        lp[k] = z
      }
      for (let k = 0; k < 8; k++) {
        const line = lines[k], o = out[k], u = k & 1 ? y : x; let p = at[k]
        for (let i = from; i < to; i++) { line[p] = (o[i] - sum[i] * 0.25) * back[k] + u[i] * wet; if (++p === line.length) p = 0 }
        at[k] = p
      }
    }
    const [a, b, c, d, e, f, g, h] = out
    for (let i = 0; i < n; i++) { L[i] += 0.5 * (a[i] - d[i] + e[i] - h[i]); R[i] += 0.5 * (b[i] - c[i] + f[i] - g[i]) }
  }
}

// 地板與車體。eq：[kind, Hz, dB, Q]；wet：反射比直達多幾 dB；time：反射幾秒掉到 -60 dB
const FLOOR = [['cut', 45], ['low', 160, 2], ['peak', 420, 2, 0.9], ['high', 1500, -7, 0.6], ['stop', 6500]]
// 同一款輕軌、差不多的車速，站在路邊錄的比坐在車裡錄的：兩百赫以下大 2～4 dB，以上大 7～9 dB；林鐵的一千赫以上差到 12 dB
const OPEN = ['high', 700, 8, 0.5]
export class Body {
  constructor(sr, { eq = FLOOR, wet = 0, time = 0.24, size = 1 } = {}) {
    this.eq = eq.map(e => new Biquad(sr, ...e)); this.room = new Room(sr, time, size); this.wet = dB(wet) * 0.8; this.dry = 0.7
    this.open = [new Biquad(sr, ...OPEN), new Biquad(sr, ...OPEN)]; this.s = new Float32Array(128); this.t = new Float32Array(128)
  }
  // 錄音是隔著車體錄的，人站到車外就把悶掉的高頻補回來。from、to：這一塊從幾成走到幾成在車外；k：第幾組聲道，濾波的狀態各自分開
  clear(L, R, n, from, to, k) {
    if (!from && !to) return
    const { s, t } = this, e = this.open[k], d = (to - from) / n
    s.set(L); t.set(R); e.run(s, t, n)
    for (let i = 0, g = from; i < n; i++) { g += d; const a = s[i] - L[i], b = t[i] - R[i]; L[i] += a / (1 + 3 * Math.abs(a)) * g; R[i] += b / (1 + 3 * Math.abs(b)) * g }   // 越大聲的補越少，輪子敲接縫那種才不會尖到破
  }
  // x、y：地板下的聲音；u、w：本來就照車裡聽到的樣子做的，這裡只取一點來反射，直接的那份由外面加。在車外沒有地板擋著，也沒有車廂的反射
  add(L, R, x, y, u, w, n, from, to) {
    const { dry, s, t } = this, out = from || to, d = (to - from) / n
    if (out) { s.set(x); t.set(y) }
    for (const e of this.eq) e.run(x, y, n)
    if (out) for (let i = 0, g = from; i < n; i++) { g += d; x[i] += (s[i] - x[i]) * g; y[i] += (t[i] - y[i]) * g }
    for (let i = 0; i < n; i++) { L[i] += x[i] * dry; R[i] += y[i] * dry; x[i] += u[i] * 0.4; y[i] += w[i] * 0.4 }
    if (out) for (let i = 0, g = 1 - from; i < n; i++) { g -= d; x[i] *= g; y[i] *= g }
    this.room.add(L, R, x, y, n, this.wet)
  }
}

// 滾動聲走的地方：分成低、中、高三段各自調大小。素材在隧道裡錄的，到明線要變小；在明線錄的，進隧道要變大
// 整個進到隧道，三段各大幾 dB。手機的喇叭放不出低的，中高段要加得夠多才聽得出進洞了
const CAVE = [4, 8.5, 10]
export class Place {
  constructor(sr, inTunnel = 0) {
    this.lo = 1 - Math.exp(-2 * Math.PI * 190 / sr); this.hi = 1 - Math.exp(-2 * Math.PI * 900 / sr); this.base = inTunnel
    this.z = new Float64Array(4); this.g = new Float64Array(6).fill(1); this.to = new Float64Array(6); this.room = new Room(sr, 1.6, 3, 0.5)
  }
  // tunnel、bridge：0–1；left、right：那一側有月台的程度；more：中高段另外再大幾 dB
  run(x, y, n, tunnel, bridge, left, right, more = 0) {
    const { lo, hi, z, g, to } = this, t = tunnel - this.base
    for (const s of [0, 3]) {
      const side = s ? right : left
      to[s] = dB(CAVE[0] * t + 0.25 * more + 5 * bridge); to[s + 1] = dB(CAVE[1] * t + more + 1.5 * bridge + 1.5 * side); to[s + 2] = dB(CAVE[2] * t + more + 3 * side)
    }
    let flat = true
    for (let k = 0; k < 6; k++) { to[k] = (to[k] - g[k]) / n; if (Math.abs(g[k] - 1) > 1e-3 || Math.abs(to[k]) > 1e-7) flat = false }
    if (!flat) for (const [s, a] of [[0, x], [1, y]]) {
      let p = z[s * 2], q = z[s * 2 + 1], a0 = g[s * 3], a1 = g[s * 3 + 1], a2 = g[s * 3 + 2]
      const d0 = to[s * 3], d1 = to[s * 3 + 1], d2 = to[s * 3 + 2]
      for (let i = 0; i < n; i++) { const u = a[i]; p += lo * (u - p); q += hi * (u - q); a[i] = p * (a0 += d0) + (q - p) * (a1 += d1) + (u - q) * (a2 += d2) }
      z[s * 2] = p; z[s * 2 + 1] = q
    }
    for (let k = 0; k < 6; k++) g[k] += to[k] * n
  }
  // 隧道裡遠處回來的聲音。x、y：要送進洞裡繞的，大小已經調好；live：這一塊有沒有東西
  echo(L, R, x, y, n, live) { this.room.add(L, R, x, y, n, +live) }
}

// 進出洞口那一下。進去：車頭把洞裡的空氣往前壓，悶悶的一聲，風聲跟著湧上來；出來：壓力放掉，一口氣往外散
const MOUTH = {
  in: { thud: 1, puff: [0.8, 0.012, 0.12], rush: [0.55, 0.07, 0.26], from: 1000, to: 1000 },
  out: { thud: 0.45, puff: [0.35, 0.03, 0.1], rush: [0.62, 0.035, 0.24], from: 1800, to: 750 },
}
export class Portal {
  constructor(sr) {
    this.thud = new Struck(sr, [[61, 0.09, 1, 0.92], [128, 0.06, 0.8, 0.9], [268, 0.036, 0.65, 0.6], [486, 0.024, 0.5, 0.45]], 4)
    Object.assign(this, { sr, puff: new Band(sr, 480, 0.9), left: new Band(sr, 1000, 0.75, 1, 0), right: new Band(sr, 1000, 0.75, 0, 1), kind: null, t: 0, amp: 0, slow: 1 })
  }
  // amp：多大聲（方均根）；v：越慢拖得越長
  go(kind, amp, v) {
    this.kind = MOUTH[kind]; this.t = 0; this.amp = amp; this.slow = clamp(24 / v, 0.7, 1.8)
    this.thud.hit(amp * this.kind.thud * 2.4, 7 * this.slow)
  }
  // x、y：兩條雜訊
  add(L, R, x, y, n) {
    const { kind, amp, slow, puff, left, right } = this
    this.thud.add(L, R, n)
    if (!kind) return
    const t = (this.t += n / this.sr) / slow, swell = ([g, up, down]) => g * (1 - Math.exp(-t / up)) * Math.exp(-t / down), end = t > 1.4
    const f = kind.to + (kind.from - kind.to) * Math.exp(-t / 0.15), rush = end ? 0 : amp * swell(kind.rush)
    left.tune(f); right.tune(f); left.add(L, R, x, n, rush); right.add(L, R, y, n, rush); puff.add(L, R, y, n, end ? 0 : amp * swell(kind.puff))
    if (end) this.kind = null
  }
}
