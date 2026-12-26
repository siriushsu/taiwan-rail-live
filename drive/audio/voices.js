// 各種聲源。每個都只對傳進來的陣列做加法，沒有聲音時直接跳過。
// 音量一律是滿刻度的比例；噪音帶的音量是該帶的方均根值。
const TAU = Math.PI * 2
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x)
export const mix = (a, b, t) => a + (b - a) * t
export const dB = x => 10 ** (x / 20)

export class Noise {
  constructor(seed) { this.s = seed | 0 }
  next() { this.s = (Math.imul(this.s, 1664525) + 1013904223) | 0; return this.s * 4.656612873e-10 }   // -1..1
  fill(out, n) { for (let i = 0; i < n; i++) out[i] = this.next() }
}

// 帶通噪音
export class Band {
  constructor(sr, f, q, left = 1, right = 1) {
    Object.assign(this, { sr, left, right, a: 0, b: 0, amp: 0 })
    this.tune(f, q)
  }
  tune(f, q = this.q) {
    if (f === this.f && q === this.q) return
    this.f = f; this.q = q
    const g = Math.tan(Math.PI * clamp(f, 20, this.sr * 0.42) / this.sr), k = 1 / q
    this.a1 = 1 / (1 + g * (g + k)); this.a2 = g * this.a1; this.a3 = g * this.a2
    this.norm = k / (0.577 * Math.sqrt(Math.PI * f / (q * this.sr)))
  }
  // env 可以再乘一條逐樣本的包絡
  add(L, R, x, n, amp, env) {
    const from = this.amp; this.amp = amp
    if (from < 1e-6 && amp < 1e-6) return
    const { a1, a2, a3, norm, left, right } = this, d = (amp - from) / n
    let { a, b } = this, g = from
    for (let i = 0; i < n; i++) {
      const v3 = (env ? x[i] * env[i] : x[i]) - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3
      a = 2 * v1 - a; b = 2 * v2 - b; g += d
      const y = v1 * norm * g
      L[i] += y * left; R[i] += y * right
    }
    this.a = a; this.b = b
  }
}

// 包圍著人的噪音：280 Hz 以下兩耳一樣，越高越各走各的，跟真車的立體聲錄音一致。top 以上先弱掉（隔著車體）
export class Wide {
  constructor(sr, f, q, top = 0) {
    this.l = new Band(sr, f, q, 1, 0); this.r = new Band(sr, f, q, 0, 1); this.dice = new Noise(f * 7919 + q * 104729)
    this.x = new Float32Array(128); this.y = new Float32Array(128); this.low = 1 - Math.exp(-TAU * 280 / sr); this.top = top ? 1 - Math.exp(-TAU * top / sr) : 1
    this.p = this.q = this.s = this.t = 0
  }
  tune(f) { this.l.tune(f); this.r.tune(f) }
  add(L, R, n, amp) {
    if (amp < 1e-6 && this.l.amp < 1e-6) return
    const { x, y, dice, low, top } = this
    let { p, q, s, t } = this
    for (let i = 0; i < n; i++) { const a = dice.next(), b = dice.next(); p += low * (a - p); q += low * (b - q); x[i] = s += top * (a - s); y[i] = t += top * (b - q + p - t) }
    this.p = p; this.q = q; this.s = s; this.t = t
    this.l.add(L, R, x, n, amp); this.r.add(L, R, y, n, amp)
  }
}

// 敲一下會響的東西。list：[頻率, 衰減到 1/e 的秒數, 左, 右]；amp 是敲下去的峰值，ms 越短越能敲出高頻
export class Struck {
  constructor(sr, list, slots = 32) {
    this.sr = sr; this.x = new Float32Array(128); this.live = this.rest = 0
    this.at = new Float64Array(slots); this.len = new Float64Array(slots); this.amp = new Float64Array(slots)
    this.hold = Math.ceil(sr * 12 * Math.max(...list.map(m => m[1])))
    this.modes = list.map(([f, tau, l, r]) => {
      const w = TAU * f / sr, k = Math.exp(-1 / (tau * sr))
      return { c: 2 * k * Math.cos(w), d: -k * k, s: Math.sin(w), l, r, y1: 0, y2: 0 }
    })
  }
  hit(amp, ms, delay = 0) {
    const i = this.len.indexOf(0)
    if (i < 0) return
    this.at[i] = Math.round(delay * this.sr); this.len[i] = Math.max(2, Math.round(ms * this.sr / 1000)); this.amp[i] = amp; this.live++
  }
  add(L, R, n) {
    const { x, at, len, modes } = this
    if (this.live) {
      x.fill(0, 0, n); this.rest = this.hold
      for (let k = 0; k < len.length; k++) {
        if (!len[k]) continue
        const a = at[k], end = a + len[k], g = this.amp[k] * Math.PI / 2 / len[k]
        for (let i = Math.max(0, a); i < Math.min(n, end); i++) x[i] += g * Math.sin(Math.PI * (i - a + 0.5) / len[k])
        if (end <= n) { len[k] = 0; this.live-- } else at[k] = a - n
      }
    } else if (this.rest > 0) { x.fill(0, 0, n); this.rest -= n } else return
    this.ring(L, R, x, n)
    if (this.rest <= 0) for (const m of modes) m.y1 = m.y2 = 0
  }
  ring(L, R, x, n) {
    for (const m of this.modes) {
      const { c, d, s, l, r } = m
      let { y1, y2 } = m
      for (let i = 0; i < n; i++) {
        const y = c * y1 + d * y2 + s * x[i]
        y2 = y1; y1 = y; L[i] += y * l; R[i] += y * r
      }
      m.y1 = y1; m.y2 = y2
    }
  }
}

// 變流器＋交流馬達：算三相開關波形，累成磁通漣波，再跟主磁通相乘得到機殼受的力。
// modes：[到幾 Hz 為止, 載波, 這一段再加幾 dB]，由低到高。載波：≥60 是固定 Hz；[起, 迄] 隨頻率滑動；<60 是同步脈波數，1 是方波
// spread：載波每個週期隨機差多少（隨機調變），線會散成一片寬帶；pair：0–1，兩組變流器的載波錯開半拍，奇數倍的線互相抵消多少
export class Inverter {
  constructor(sr, modes, detune, spread = 0, seed = 77, pair = 0) {
    Object.assign(this, { sr, modes, detune, spread, pair: pair / 2, th: detune * 37 % 1, c: seed * 0.37 % 1, x: 0, y: 0, i: 0, amp: 0, h: 0, last: 0, jit: 0, dice: new Noise(seed) })
    this.base = modes[Math.max(0, modes.length - 2)][0]
  }
  add(out, n, hz, amp) {
    const { sr, modes, base, spread, pair } = this, f = Math.max(0.3, hz * this.detune)
    this.i = Math.min(this.i, modes.length - 1)
    while (this.i < modes.length - 1 && f > modes[this.i][0]) this.i++
    while (this.i > 0 && f < modes[this.i - 1][0] * 0.96) this.i--   // 留一點遲滯，車速在交界晃動時不來回跳
    const from = this.amp; this.amp = amp *= dB(modes[this.i][2] || 0)
    if (from < 1e-6 && amp < 1e-6) return
    const [top, car] = modes[this.i], low = this.i ? modes[this.i - 1][0] : 0
    const N = car < 60 ? car : 0
    const fc = N ? N * f : car.length ? mix(car[0], car[1], clamp((f - low) / (top - low))) : car
    const m = N === 1 ? 6 : Math.min(1.2, 0.05 + 1.1 * f / base)
    const dth = f / sr, dc0 = Math.cos(TAU * dth), ds0 = Math.sin(TAU * dth)
    // 脈波數不是 3 的倍數時，三相的載波不會互相抵消，會多出一根很強的主音
    const gain = 60 * TAU * base / sr * (N === 1 ? 0.4 : Math.sqrt(fc / 1000 / (m + 0.08)) * (N % 3 ? 0.5 : 1)), leak = 1 - TAU * 25 / sr, hp = 1 - TAU * 1200 / sr
    const step = (amp - from) / n
    let { th, c, x, y, h, last, jit } = this, g = from, dc = fc * (1 + jit) / sr
    let cs = Math.cos(TAU * th), sn = Math.sin(TAU * th)
    for (let i = 0; i < n; i++) {
      const r0 = m * sn, r1 = m * (-0.5 * sn - 0.8660254 * cs), r2 = m * (-0.5 * sn + 0.8660254 * cs)
      let e0, e1, e2
      if (N) {
        const d = N * dth
        e0 = duty(r0, N * th % 1, d); e1 = duty(r1, N * (th + 2 / 3) % 1, d); e2 = duty(r2, N * (th + 1 / 3) % 1, d)
      } else {
        e0 = duty(r0, c, dc); e1 = duty(r1, c, dc); e2 = duty(r2, c, dc)
        if (pair) { const q = c < 0.5 ? c + 0.5 : c - 0.5; e0 += pair * (duty(r0, q, dc) - e0); e1 += pair * (duty(r1, q, dc) - e1); e2 += pair * (duty(r2, q, dc) - e2) }
        c += dc
        if (c >= 1) { c -= 1; if (spread) { jit = spread * this.dice.next(); dc = fc * (1 + jit) / sr } }
      }
      e0 -= r0; e1 -= r1; e2 -= r2
      x = x * leak + gain * (2 * e0 - e1 - e2) / 3
      y = y * leak + gain * (e1 - e2) * 0.57735027
      const force = -(x * cs + y * sn) + 0.6 * (x * sn - y * cs)
      h = hp * (h + force - last); last = force
      g += step; out[i] += h * g
      const t = cs * dc0 - sn * ds0; sn = cs * ds0 + sn * dc0; cs = t
      th += dth; if (th >= 1) th -= 1
    }
    Object.assign(this, { th, c, x, y, h, last, jit })
  }
}
// 載波從 c 走 d 這段時間裡導通的比例，換成 -1..1。直接算面積，不必超取樣
function duty(r, c, d) {
  let w = (r + 1) * 0.25; w = w < 0 ? 0 : w > 0.5 ? 0.5 : w
  const off = 1 - w, e = c + d
  const a = (c < w ? c : w) + (c > off ? c - off : 0)
  if (e <= 1) return ((e < w ? e : w) + (e > off ? e - off : 0) - a) / d * 2 - 1
  const z = e - 1
  return (2 * w - a + (z < w ? z : w) + (z > off ? z - off : 0)) / d * 2 - 1
}

// 直流馬達的電流漣波：斬波器（固定頻率、導通比隨車速變）或整流（電源頻率的兩倍）
export class Ripple {
  constructor(sr) { Object.assign(this, { sr, p: 0, on: 0.06, k: 0, amp: 0, h: 0, last: 0 }) }
  add(L, R, n, hz, open, amp) {
    const from = this.amp; this.amp = amp
    if (from < 1e-6 && amp < 1e-6) return
    const d = hz / this.sr, hp = 1 - TAU * 260 / this.sr, step = (amp - from) / n
    let { p, on, k, h, last } = this, g = from
    for (let i = 0; i < n; i++) {
      p += d
      if (p >= 1) { p -= 1; on = clamp(open, 0.06, 0.94) }   // 導通比只在週期起點換，換段時波形才不會斷
      k += 0.02 * (4 * on * (1 - on) - k)
      const y = (p < on ? p / on * 2 - 1 : 1 - (p - on) / (1 - on) * 2) * k
      h = hp * (h + y - last); last = y; g += step; L[i] += h * g; R[i] += h * g
    }
    Object.assign(this, { p, on, k, h, last })
  }
}

// 週期波：partials 是各倍頻的音量
export class Tone {
  constructor(sr, partials, left = 1, right = 1) { Object.assign(this, { sr, h: partials, left, right, p: 0, amp: 0, w: 0 }) }
  // wobbleHz、wobble：音量起伏的快慢與深度
  add(L, R, n, hz, amp, wobbleHz = 0, wobble = 0) {
    const from = this.amp; this.amp = amp
    if (from < 1e-6 && amp < 1e-6) return
    const { h, left, right } = this, d = Math.min(hz, this.sr * 0.4) / this.sr, step = (amp - from) / n
    const top = Math.min(h.length, Math.max(1, Math.floor(0.42 / Math.max(d, 1e-6))))
    const dc = Math.cos(TAU * d), ds = Math.sin(TAU * d), dw = TAU * wobbleHz / this.sr
    let g = from, s = Math.sin(TAU * this.p), c = Math.cos(TAU * this.p), { w } = this
    for (let i = 0; i < n; i++) {
      let a = 0, b = s, y = h[0] * s
      for (let k = 1; k < top; k++) { const e = 2 * c * b - a; a = b; b = e; y += h[k] * e }
      g += step
      if (wobble) { w += dw; y *= 1 + wobble * Math.sin(w) }
      L[i] += y * g * left; R[i] += y * g * right
      const t = c * dc - s * ds; s = c * ds + s * dc; c = t
    }
    this.p = (this.p + d * n) % 1; this.w = w % TAU
  }
}

// 好幾顆馬達一起響：電頻率與大小聲各自慢慢漂，合起來沒有固定的拍子。
// 真車的線旁邊都帶一圈噪音，車速越快越寬，所以再乘上一條低頻的亂數
const UNITS = [[0, 1, 0.4], [-0.0036, 0.45, 0.95], [0.0043, 0.75, 0.7]]   // [電頻率差多少, 左, 右]
export class Motors {
  constructor(sr, { modes, pair = 0, rub = 1.2 }) {
    this.sr = sr; this.dice = new Noise(91); this.rub = rub; this.x = new Float32Array(128)
    this.units = UNITS.map(([off, l, r], i) => ({ off, l, r, inv: new Inverter(sr, modes, 1, 0, 77 + i * 29, pair), f: 0, toF: 0, g: 1, toG: 1, turn: 0, z: 0 }))
  }
  // how：現在的載波表與 spread，出力跟電軔可以不同
  add(L, R, noise, n, hz, amp, how) {
    const { x, dice, sr } = this, wide = 8 + 0.8 * hz, k = 1 - Math.exp(-TAU * wide / sr), s = Math.min(0.95, this.rub * clamp(0.25 + hz / 60)), c = Math.sqrt(1 - s * s), push = s / 0.577 / Math.sqrt(k / (2 - k))
    for (let j = 0; j < this.units.length; j++) {
      const u = this.units[j]
      if (--u.turn < 0) { u.turn = 160 + 120 * dice.next(); u.toF = 0.0022 * dice.next(); u.toG = 1 + 0.35 * dice.next() }
      u.f += (u.toF - u.f) * 0.012; u.g += (u.toG - u.g) * 0.012
      u.inv.detune = 1 + u.off + u.f; u.inv.modes = how.modes; u.inv.spread = how.spread || 0
      const was = u.inv.amp
      x.fill(0, 0, n); u.inv.add(x, n, hz, amp * u.g)
      if (was < 1e-6 && u.inv.amp < 1e-6) continue
      const { l, r } = u
      let { z } = u
      for (let i = 0; i < n; i++) { z += k * (noise[(i + j * 41) & 127] - z); const y = x[i] * (c + push * z); L[i] += y * l; R[i] += y * r }
      u.z = z
    }
  }
}

// 齒輪與其他跟著車輪轉的音：幾根軸的輪徑差一點點，音高就散開一點點，兩旁帶一圈噪音
const AXLES = [[-0.0041, 0.9, 0.45], [0.0012, 0.5, 0.95], [0.0063, 0.7, 0.7]]
export class Whirr {
  constructor(sr, partials = [1]) {
    this.tones = AXLES.map(([off, l, r]) => ({ off, tone: new Tone(sr, partials, l, r) })); this.skirt = new Wide(sr, 1000, 16); this.dice = new Noise(57); this.f = 0; this.toF = 0; this.turn = 0
  }
  // amp 是整條線的方均根值；rough 0–1：噪音佔幾成
  add(L, R, n, hz, amp, rough) {
    if (--this.turn < 0) { this.turn = 200 + 150 * this.dice.next(); this.toF = 0.0025 * this.dice.next() }
    this.f += (this.toF - this.f) * 0.01
    this.skirt.tune(Math.max(60, hz))
    this.skirt.add(L, R, n, amp * Math.sqrt(rough))
    for (const { off, tone } of this.tones) tone.add(L, R, n, hz * (1 + off + this.f), amp * 1.13 * Math.sqrt(1 - rough))
  }
}
