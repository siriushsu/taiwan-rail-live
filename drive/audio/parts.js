// 駕駛室裡的機件聲：把手、接觸器、煞車的氣、空壓機、電鈴，以及柴油引擎、蒸汽、汽笛共用的發聲零件。
// 每個類別的 add 都把樣本加進傳進來的陣列，不配置記憶體，沒聲音時直接跳過。
// 有 take 的類別會收真車錄音：收到自己要的那一支就換上去，沒收到就用合成的。
import { Band, Noise, clamp, dB, mix } from './voices.js'
import { Shots, put } from './sampler.js'

export const TAU = Math.PI * 2, N = 128
export const ease = (dt, t) => 1 - Math.exp(-dt / t)
export const f64 = n => new Float64Array(n), f32 = () => new Float32Array(N)
const even = f32(), odd = f32()   // Metal 疊模態用

// 慢慢飄的亂數，大致在 -1..1；每 128 點走一步
export class Drift {
  constructor(sr, seconds, seed) { this.dice = new Noise(seed); this.x = 0; this.k = ease(N / sr, seconds); this.g = 0.8 / Math.sqrt(this.k / (2 - this.k)) }
  next() { this.x += this.k * (this.dice.next() - this.x); return this.x * this.g }
}

// 一股氣流或轟聲：幾條寬窄不同的噪音帶 [Hz, Q, dB, 左, 右]，top 以上再多切 12 dB。bend 讓整股一起變高變低
export class Jet {
  constructor(sr, holes, seed, top = 0) {
    this.holes = holes; this.a = f32(); this.b = f32(); this.na = new Noise(seed); this.nb = new Noise(seed + 77); this.live = false; this.cut = top && ease(1 / sr, 1 / TAU / top); this.z = f64(4)
    this.bands = holes.map(([f, q, , l = 1, r = 1]) => new Band(sr, f, q, l, r)); this.gain = holes.map(h => dB(h[2]))
  }
  add(L, R, n, amp, bend = 1, env) {
    const on = amp > 1e-6
    if (!on && !this.live) return
    const { a, b, bands, holes, gain, cut, z } = this
    this.na.fill(a, n); this.nb.fill(b, n); this.live = on
    if (cut) for (let i = 0; i < n; i++) { z[0] += cut * (a[i] - z[0]); a[i] = z[1] += cut * (z[0] - z[1]); z[2] += cut * (b[i] - z[2]); b[i] = z[3] += cut * (z[2] - z[3]) }
    for (let i = 0; i < bands.length; i++) { if (on) bands[i].tune(holes[i][0] * bend); bands[i].add(L, R, i & 1 ? b : a, n, amp * gain[i], env) }
  }
}

// 敲得響的東西。modes：聽得出音高的模態 [Hz, 衰減到 1/e 的秒數, 音量]；grit：又密又短、聽起來像雜音的高次模態 [Hz, Q, 衰減秒, 音量]；wall：隔著隔板，幾 Hz 以上過不來
export class Metal {
  constructor(sr, { modes, grit, wall = 0 }, seed) {
    const m = modes.length
    Object.assign(this, { sr, modes, dice: new Noise(seed), live: 0, rest: 0, pan: 0, was: 0, x: f32(), f: f32(), wall: wall && ease(1 / sr, 1 / TAU / wall), p: 0, q: 0 })
    this.c = f64(m); this.d = f64(m); this.s = f64(m); this.y1 = f64(m); this.y2 = f64(m)
    this.grit = grit.map(([f, q, t, g]) => ({ band: new Band(sr, f, q), fade: Math.exp(-1 / (t * sr)), g, e: 0 }))
    this.at = f64(24); this.len = f64(24); this.amp = f64(24)   // 排隊中的敲擊：還有幾個樣本、長度、力道
    this.hold = Math.ceil(sr * 8 * Math.max(...modes.map(x => x[1]), ...grit.map(x => x[2])))
    this.shake(0)
  }
  // 每次敲的位置與角度都差一點：音高差幾趴、各模態的大小差幾 dB
  shake(w = 1) {
    const { modes, sr, dice } = this, all = 1 + 0.012 * w * dice.next()
    for (let k = 0; k < modes.length; k++) {
      const v = TAU * modes[k][0] * all * (1 + 0.012 * w * dice.next()) / sr, r = Math.exp(-1 / (modes[k][1] * sr))
      this.c[k] = 2 * r * Math.cos(v); this.d[k] = -r * r; this.s[k] = Math.sin(v) * modes[k][2] * dB(3 * w * dice.next())
    }
  }
  // ms 是接觸多久：越短高頻越多；十幾毫秒以上就成了摩擦
  strike(amp, ms, delay = 0) {
    const i = this.len.indexOf(0)
    if (i < 0) return
    this.at[i] = Math.round(delay * this.sr); this.len[i] = Math.max(2, Math.round(ms * this.sr / 1000)); this.amp[i] = amp; this.live++
  }
  add(L, R, n) {
    const { x, f, at, len, amp, modes, grit, dice } = this
    if (!this.live && this.rest <= 0) return
    x.fill(0); f.fill(0)
    if (this.live) {
      this.rest = this.hold
      for (let k = 0; k < len.length; k++) {
        const m = len[k], a = at[k], end = a + m, w = Math.PI / m
        if (!m) continue
        for (let i = Math.max(0, a), e = Math.min(n, end); i < e; i++) { const p = amp[k] * Math.sin(w * (i - a + 0.5)); f[i] += p; x[i] += p * w / 2 }
        if (end <= n) { len[k] = 0; this.live-- } else at[k] = a - n
      }
    } else if ((this.rest -= n) <= 0) { this.y1.fill(0); this.y2.fill(0); this.p = this.q = 0 }
    even.fill(0); odd.fill(0)
    for (let k = 0; k < modes.length; k++) {
      const c = this.c[k], d = this.d[k], s = this.s[k], out = k & 1 ? odd : even
      let a = this.y1[k], b = this.y2[k]
      for (let i = 0; i < n; i++) { const y = c * a + d * b + s * x[i]; b = a; a = y; out[i] += y }
      this.y1[k] = a; this.y2[k] = b
    }
    for (let k = 0; k < grit.length; k++) {
      const g = grit[k], { band, fade } = g, { a1, a2, a3 } = band, loud = band.norm * g.g, out = k & 1 ? even : odd
      let { a, b } = band, { e } = g
      for (let i = 0; i < n; i++) {
        e *= fade; if (f[i] > e) e = f[i]
        const v3 = dice.next() * e - b, v1 = a1 * a + a2 * v3, v2 = b + a2 * a + a3 * v3
        a = 2 * v1 - a; b = 2 * v2 - b; out[i] += v1 * loud
      }
      band.a = a; band.b = b; g.e = e
    }
    if (this.wall) {
      const { wall } = this
      let { p, q } = this
      for (let i = 0; i < n; i++) { p += wall * (even[i] - p); even[i] = p; q += wall * (odd[i] - q); odd[i] = q }
      this.p = p; this.q = q
    }
    // 換邊時在這一塊裡慢慢移過去，還在響的才不會斷
    let l = Math.min(1, 1 - this.was), r = Math.min(1, 1 + this.was)
    const dl = (Math.min(1, 1 - this.pan) - l) / n, dr = (Math.min(1, 1 + this.pan) - r) / n
    this.was = this.pan
    for (let i = 0; i < n; i++) { L[i] += (even[i] + 0.85 * odd[i]) * l; R[i] += (0.85 * even[i] + odd[i]) * r; l += dl; r += dr }
  }
}

// ---- 播錄音 ----
// 這一支素材在這款車的 shots 裡當什麼用：[[名字, 設定], …]
export const uses = (p, clip, names) => names.flatMap(k => [p.bank?.shots?.[k]].flat().filter(x => (x?.clip || x) === clip.clip).map(x => [k, x.clip ? x : { clip: x }]))
// 每 10 毫秒有多大聲（方均根，十六位元的刻度）
const HOP = 0.01
function loudness({ l, r, sr }) {
  const hop = Math.round(sr * HOP), n = Math.floor(l.length / hop), raw = f64(n), y = r || l
  for (let k = 0; k < n; k++) { let s = 0; for (let i = k * hop; i < (k + 1) * hop; i++) s += l[i] * l[i] + y[i] * y[i]; raw[k] = s / hop / 2 }
  return Float32Array.from(raw, (x, k) => Math.sqrt((raw[Math.max(0, k - 1)] + x + raw[Math.min(n - 1, k + 1)]) / 3) + 1)
}
// 在 lo 到 hi 之間，找波形跟 from 那裡最像的地方（單位都是秒）。回傳有多像，位置記在 found
let found = 0
function match({ l, sr }, from, lo, hi, len) {
  const at = from * sr | 0, n = len * sr | 0
  let best = -1, to = 0, a = Math.max(0, lo * sr | 0), b = Math.min(l.length - n, hi * sr | 0)
  for (const step of [6, 1]) {   // 先粗找再細找
    best = -1
    for (let k = a; k <= b; k += step) {
      let dot = 0, p = 1, q = 1
      for (let i = 0; i < n; i += step > 1 ? 6 : 3) { const u = l[at + i], v = l[k + i]; dot += u * v; p += u * u; q += v * v }
      const like = dot / Math.sqrt(p * q); if (like > best) { best = like; to = k }
    }
    a = Math.max(a, to - 6); b = Math.min(b, to + 6)
  }
  found = to / sr + from - at / sr
  return clamp(best)
}

// 按住會一直響的錄音（汽笛、安全閥、排水閥）：開頭照放，到了平穩的那一段就在裡面來回，放開接尾音。
// 短按就從開頭那一段直接接尾音，尾音的大小跟著當時的大小
export class Hold {
  // from：從第幾秒開始；loop：[起, 迄]；end：尾音從第幾秒開始。沒寫的用素材自己的
  constructor(sr, clip, { gain = 0, from = clip.hits[0][0], loop = clip.loop[0], end = clip.end?.[0] ?? loop[1] } = {}) {
    const [lo, hi] = loop, span = hi - lo, cross = Math.min(0.05, span * 0.2)
    Object.assign(this, { sr, clip, from, loop, end, cross, trim: dB(gain) / 32768, was: false, since: 0, main: null, turn: null, dice: new Noise(67), env: loudness(clip), mean: 0 })
    for (let t = lo; t < hi; t += HOP) this.mean += this.loud(t) * HOP / span
    // 繞回去的接點：後段挑幾個地方，各找一個波形最像的落腳處：[從, 到, 多像]
    this.turns = Array.from({ length: 4 }, (_, i) => { const at = hi - span * (span < 1.2 ? 0.1 : 0.02) * i, like = match(clip, at, lo, Math.min(at - 0.08, lo + 0.15), cross); return [at, found, like] })
    this.heads = Array.from({ length: 4 }, () => ({ live: false, at: 0, g: 0, lev: 1, x: 1, way: 1, like: 0 }))   // like：交疊的兩段有多像，越像疊起來越大聲，要壓回來
  }
  loud(t) { return this.env[Math.min(this.env.length - 1, t / HOP | 0)] }
  // 循環的那一段攤平成一樣大聲，開頭慢慢開閥的那一段拉近一半
  level(t) { const x = this.mean / this.loud(t); return t < this.loop[0] ? clamp(Math.sqrt(x), 0.7, 2.5) : clamp(x, 0.4, 2.5) }
  head(at, lev, way, like) {
    let h = this.heads[0]
    for (const o of this.heads) { if (!o.live) { h = o; break } if (o.g < h.g) h = o }
    return Object.assign(h, { live: true, at, g: 0, lev, x: 0, way, like })
  }
  // 現在這個漸弱，換 to 秒那裡漸強
  pass(to, lev, like) { Object.assign(this.main, { way: -1, x: 0, like }); this.turn = null; return this.head(to, lev, 1, like) }
  add(L, R, n, on, amp = 1) {
    const { sr, clip, loop, end, trim, cross, heads } = this, dt = n / sr
    this.since += dt
    if (on && !this.was) { if (this.main) Object.assign(this.main, { way: -1, x: 0, like: 0 }); this.main = this.head(this.from, this.level(this.from), 0, 0); this.turn = null; this.since = 0 }   // way 0：錄音自己的開頭
    this.was = on
    const { main } = this
    if (main && !on && this.since > 0.12) {   // 點一下也要響得出來
      const like = match(clip, main.at, end - 0.012, end + 0.012, 0.02)
      this.pass(found, Math.min(1.4, this.loud(main.at) * main.lev / this.loud(end)), like); this.main = null
    } else if (main && main.at > loop[0]) {
      const turn = this.turn ||= this.turns[(this.dice.next() * 0.5 + 0.5) * 3.99 | 0]
      if (main.at >= turn[0]) { const to = main.at - turn[0] + turn[1]; this.main = this.pass(to, this.level(to), turn[2]) }
    }
    for (const h of heads) {
      if (!h.live) continue
      if (h === this.main) h.lev += (this.level(h.at) - h.lev) * ease(dt, 0.05)
      h.x = Math.min(1, h.x + dt / (h.way ? cross : 0.01))
      const x = h.way < 0 ? 1 - h.x : h.x, even = h.way ? Math.sqrt(x * x + (1 - x) ** 2 + 2 * h.like * x * (1 - x)) : 1, g = trim * amp * h.lev * x / even
      put(L, clip.l, h.at * clip.sr, clip.sr / sr, n, h.g, g); put(R, clip.r || clip.l, h.at * clip.sr, clip.sr / sr, n, h.g, g)
      h.g = g; h.at += dt
      if (h.way < 0 && h.x >= 1 || h.at > this.env.length * HOP) h.live = false
    }
  }
}

// 一股錄下來的氣。錄音當成一捲可以停在任何地方的帶子：氣壓剩幾成就播到那裡，大小由外面給，所以長短、收尾都跟著氣缸走
export class Gas {
  constructor(sr, clip, { gain = 0, hit = 0 } = {}, seed = 71) {
    const env = this.env = loudness(clip), a = Math.round(clip.hits[hit][0] / HOP), b = Math.min(env.length, a + Math.round(clip.hits[hit][1] / HOP))
    let top = a, on, off = b - 1
    for (let k = a; k < b; k++) if (env[k] > env[top]) top = k
    for (on = top; on > a && env[on - 1] > 0.06 * env[top]; on--);
    while (off > top + 4 && env[off] < 0.1 * env[top]) off--
    Object.assign(this, { sr, clip, gain: dB(gain), peak: env[top], from: on * HOP, top: top * HOP, end: off * HOP, live: false, dice: new Noise(seed), long: clamp((off - top) * HOP / 2.5, 0.05, 0.22), was: 0 })
    this.a = { at: 0, x: 1 }; this.b = { at: 0, x: 1 }   // 兩粒輪流：一粒漸弱時另一粒漸強
  }
  loud(t) { return t < this.top ? this.peak : this.env[Math.min(this.env.length - 1, t / HOP | 0)] }
  // amp：要多大聲（方均根）；left：1 剛開、0 洩完
  add(L, R, n, amp, left = 1) {
    const from = this.was, to = this.was = amp > 1e-5 ? amp * this.gain : 0
    if (!from && !to) { this.live = false; return }
    if (!this.live) { this.live = true; this.age = 0; this.a.at = this.from; this.a.x = this.b.x = 1 }   // 剛開：錄音自己的那一衝
    if (this.b.x >= 1 && this.a.at > this.top && (this.age += n / this.sr) > this.long) {   // 換一粒
      const { a, b } = this, room = Math.max(0, this.end - this.top - 2 * this.long)
      this.a = b; this.b = a; this.age = a.x = b.x = 0; b.at = this.top + room * clamp(1 - left + 0.12 * this.dice.next())
    }
    this.grain(L, R, n, this.a, from, to, 0); this.grain(L, R, n, this.b, from, to, 1)
  }
  grain(L, R, n, h, from, to, old) {
    const { sr, clip, long } = this, dt = n / sr, x = h.x, y = h.x = Math.min(1, x + dt / long), rate = clip.sr / sr
    if (old && x >= 1) return
    const a = from * Math.sin((old ? 1 - x : x) * Math.PI / 2) / this.loud(h.at), b = to * Math.sin((old ? 1 - y : y) * Math.PI / 2) / this.loud(h.at + dt)
    put(L, clip.l, h.at * clip.sr, rate, n, a, b); put(R, clip.r || clip.l, h.at * clip.sr, rate, n, a, b)
    h.at += dt
  }
}

// 駕駛室的玻璃與隔板：3～10 毫秒的反射，很快散掉
class Cab {
  constructor(sr, time) {
    this.line = [0.0031, 0.0047, 0.0071, 0.0103].map(t => new Float32Array(Math.round(t * sr)))
    this.back = Float64Array.from(this.line, l => 10 ** (-3 * l.length / sr / time)); this.at = new Int32Array(4); this.lp = f64(4); this.rest = 0; this.hold = sr * time * 2
  }
  // x、y 是乾的左右聲；live 是這一塊有沒有新的聲音進來
  add(L, R, x, y, n, wet, live) {
    if (live) this.rest = this.hold; else if ((this.rest -= n) <= 0) return
    const { line, back, at, lp } = this
    for (let i = 0; i < n; i++) {
      let sum = 0
      for (let k = 0; k < 4; k++) sum += lp[k] += 0.55 * (line[k][at[k]] - lp[k])
      sum *= 0.5
      for (let k = 0; k < 4; k++) { line[k][at[k]] = (lp[k] - sum) * back[k] + (k & 1 ? y[i] : x[i]) * wet; if (++at[k] === line[k].length) at[k] = 0 }
      L[i] += lp[0] - lp[2]; R[i] += lp[1] - lp[3]
    }
  }
}

// ---- 把手、按鈕、接觸器 ----
// 把手的模態照一端固定的金屬圓桿算：第一個 0.14·音速·直徑/長度²，再來是 6.27、17.5 倍；手握著，所以很快就停
const THING = {
  rod: { modes: [[186, 0.015, 0.34], [247, 0.013, 0.42], [540, 0.009, 0.3], [1550, 0.0062, 0.3], [2660, 0.0042, 0.2], [4340, 0.003, 0.16], [6900, 0.002, 0.06]], grit: [[330, 0.7, 0.014, 0.18], [1150, 0.7, 0.0055, 0.28], [3300, 0.6, 0.003, 0.28], [7600, 0.6, 0.0018, 0.1]] },   // 單把手、電聯車的電門：鋼桿 20 公分
  drum: { modes: [[97, 0.03, 0.5], [171, 0.024, 0.5], [322, 0.018, 0.4], [655, 0.012, 0.3], [1210, 0.008, 0.24], [2380, 0.0045, 0.16], [4150, 0.0028, 0.1]], grit: [[210, 0.8, 0.024, 0.3], [780, 0.7, 0.009, 0.32], [2300, 0.6, 0.0045, 0.26], [6100, 0.6, 0.0022, 0.12]] },   // 機車的圓柄電門：整顆鑄件跟著轉
  lever: { modes: [[155, 0.045, 0.42], [433, 0.026, 0.42], [849, 0.018, 0.34], [1400, 0.013, 0.3], [2100, 0.009, 0.22], [3350, 0.0055, 0.14]], grit: [[260, 0.7, 0.02, 0.18], [1300, 0.7, 0.007, 0.26], [3900, 0.6, 0.0035, 0.26]] },   // 蒸汽加減閥：一公尺的長桿，爪子跳過齒板
  brass: { modes: [[337, 0.011, 0.3], [905, 0.0085, 0.26], [2112, 0.017, 0.34], [3420, 0.0095, 0.2], [5913, 0.01, 0.2], [8300, 0.005, 0.1]], grit: [[520, 0.7, 0.008, 0.12], [1900, 0.7, 0.004, 0.24], [5200, 0.6, 0.0028, 0.32], [10000, 0.6, 0.0016, 0.09]] },   // 軔機把手：黃銅，敲起來亮
  alloy: { modes: [[228, 0.012, 0.34], [410, 0.01, 0.3], [1040, 0.007, 0.26], [1890, 0.0052, 0.24], [3600, 0.0034, 0.2], [5700, 0.0022, 0.12]], grit: [[420, 0.7, 0.011, 0.16], [1500, 0.7, 0.005, 0.26], [4200, 0.6, 0.0026, 0.32]] },   // 電聯車的煞車把手
  desk: { modes: [[84, 0.03, 0.2], [121, 0.027, 0.38], [178, 0.022, 0.42], [268, 0.016, 0.36], [405, 0.011, 0.26]], grit: [[190, 0.7, 0.026, 0.3], [620, 0.7, 0.009, 0.16]] },   // 整張操縱台被帶動
  switch: { modes: [[205, 0.02, 0.36], [480, 0.016, 0.4], [1130, 0.011, 0.34], [1960, 0.0085, 0.26], [3300, 0.006, 0.18], [5200, 0.0036, 0.1]], grit: [[360, 0.7, 0.016, 0.2], [1300, 0.7, 0.006, 0.28], [3800, 0.6, 0.003, 0.26]] },   // 逆轉機
  plastic: { modes: [[420, 0.0055, 0.34], [1180, 0.0036, 0.34], [2750, 0.0026, 0.24], [4800, 0.0018, 0.14]], grit: [[800, 0.6, 0.0045, 0.2], [3300, 0.6, 0.0017, 0.36], [8000, 0.6, 0.001, 0.1]] },
  snap: { modes: [[298, 0.01, 0.24], [462, 0.008, 0.2], [1650, 0.0055, 0.24], [3400, 0.0075, 0.3], [5200, 0.0055, 0.22], [7600, 0.0035, 0.12]], grit: [[700, 0.7, 0.006, 0.12], [4300, 0.6, 0.002, 0.4], [9000, 0.6, 0.0012, 0.22]] },
  lock: { modes: [[330, 0.009, 0.24], [780, 0.0065, 0.32], [1900, 0.0048, 0.3], [3100, 0.0038, 0.2]], grit: [[1000, 0.6, 0.004, 0.22], [4200, 0.6, 0.002, 0.34]] },
  keys: { modes: [[4310, 0.028, 0.3], [5740, 0.042, 0.3], [7350, 0.034, 0.24], [9210, 0.022, 0.14]], grit: [[8200, 0.7, 0.003, 0.2]] },
  // 櫃子裡的主接觸器，隔著隔板。頻譜照高捷起步那一聲悶響（125～500 赫一樣大，一千以上少 13 dB）
  box: { wall: 1300, modes: [[118, 0.042, 0.24], [171, 0.034, 0.48], [262, 0.026, 0.72], [405, 0.017, 0.82], [610, 0.01, 0.6], [960, 0.005, 0.14]], grit: [[180, 1.2, 0.036, 0.22], [390, 1, 0.017, 0.55], [1100, 0.9, 0.006, 0.08]] },
  tick: { modes: [[312, 0.01, 0.4], [730, 0.0075, 0.36], [1460, 0.0045, 0.24], [2600, 0.0028, 0.12]], grit: [[600, 0.7, 0.008, 0.24], [2200, 0.6, 0.0028, 0.16]] },
  draft: { modes: [[37, 0.12, 0.45], [71, 0.09, 0.7], [128, 0.06, 0.6], [243, 0.04, 0.44], [465, 0.028, 0.3], [930, 0.016, 0.18], [1720, 0.009, 0.1]], grit: [[110, 0.7, 0.07, 0.5], [420, 0.7, 0.035, 0.34], [1500, 0.7, 0.014, 0.16], [3800, 0.6, 0.006, 0.06]] },   // 車鉤與緩衝器
}
// 一個動作拆成幾下：[敲什麼, 第幾毫秒, 接觸幾毫秒, dB]。刮過彈簧銷（慢而輕）→ 卡進凹槽（短而重）→ 彈一兩下
const detent = (grip, slow = 1, soft = 1) => [[grip, 0, 17 * slow, -23], [grip, 2, 0.6 * soft, -13], [grip, 25 * slow, 0.4 * soft, 0], ['desk', 25.5 * slow, 2.4 * soft, -10], [grip, 25 * slow + 6.8, 0.45 * soft, -8], [grip, 25 * slow + 11.5, 0.5 * soft, -15], [grip, 25 * slow + 31, 0.8, -21]]
const home = (grip, slow = 1, soft = 1) => [[grip, 0, 24 * slow, -21], [grip, 3, 0.7 * soft, -10], [grip, 33 * slow, 0.75 * soft, 1.5], ['desk', 33.4 * slow, 3.2 * soft, 1], [grip, 33 * slow + 9, 0.6 * soft, -6], ['desk', 33 * slow + 10, 3 * soft, -8], [grip, 33 * slow + 16, 0.6 * soft, -13], [grip, 33 * slow + 40, 0.9, -19]]
const slam = grip => [[grip, 0, 0.5, -7], [grip, 13, 0.5, -9], [grip, 41, 0.55, 4], ['desk', 41.3, 3.5, 5], [grip, 57, 0.6, -2], ['desk', 57.5, 3.2, -4], [grip, 68, 0.6, -8], [grip, 78, 0.6, -14], ['keys', 52, 0.2, -20], ['keys', 74, 0.2, -26], ['tick', 97, 0.6, -18]]
const SCORE = {
  reverser: [['switch', 0, 0.6, -5], ['switch', 6, 60, -21], ['switch', 86, 0.8, 0], ['desk', 86.6, 3, -3], ['switch', 95, 0.7, -8], ['switch', 108, 0.7, -15]],
  button: [['plastic', 0, 7, -22], ['plastic', 9, 0.25, 0], ['plastic', 21, 0.6, -4], ['desk', 21.4, 2, -20]],
  toggle: [['snap', 0, 13, -22], ['snap', 16, 0.18, 0], ['snap', 18.7, 0.2, -4], ['snap', 21.6, 0.25, -10], ['desk', 16.6, 1.8, -17]],
  key: [['lock', 0, 0.3, -12], ['lock', 11, 0.25, -9], ['lock', 25, 0.3, -11], ['lock', 36, 0.25, -8], ['lock', 51, 0.3, -12], ['lock', 92, 0.5, 0], ['desk', 92.6, 2.2, -14], ['lock', 98, 0.5, -9], ['keys', 40, 0.15, -21], ['keys', 96, 0.18, -14], ['keys', 141, 0.18, -19], ['keys', 205, 0.2, -25]],
  // 先是電磁閥一聲小的，櫃子裡幾個接觸器再前後差十幾毫秒咚上去；切斷時彈簧拉開，短而輕
  contactIn: [['tick', 0, 0.8, -21], ['box', 40, 2.4, -7], ['box', 52, 2.6, -2], ['box', 65, 2.6, 0], ['box', 82, 3, -7], ['box', 99, 3.4, -14]],
  contactOut: [['box', 0, 2, -3], ['tick', 1, 0.8, -19], ['box', 11, 2.2, -5], ['box', 25, 2.6, -13]],
  relay: [['tick', 0, 0.45, 0], ['tick', 5.6, 0.5, -8], ['tick', 9.4, 0.5, -16]],
  slam: [['box', 250, 3, -5], ['lock', 262, 0.5, -16], ['box', 1050, 3.4, 0], ['draft', 1052, 5, -14], ['lock', 1066, 0.5, -13], ['box', 1800, 3, -9], ['lock', 1813, 0.5, -20]],
  // 高鐵的氣密門：門板厚，碰到門框一聲悶的，再往門框壓緊；開門先鬆開。沒有可用的實車錄音，節奏與大小是遊戲設定
  sealShut: [['draft', 0, 9, -5], ['box', 3, 4, 0], ['lock', 26, 0.6, -15], ['box', 310, 5, -8], ['draft', 314, 12, -13]],
  sealOpen: [['tick', 0, 0.45, -4], ['box', 90, 4, -5], ['draft', 96, 10, -13]],
  // 前面幾輛一輛接一輛頂上來
  coupler: [['draft', 0, 5, 0], ['draft', 21, 6, -5], ['draft', 52, 7, -9], ['draft', 118, 9, -10], ['draft', 226, 11, -15], ['draft', 371, 13, -20], ['draft', 9, 60, -17]],
}
const LOUD = { detent: 0.13, detentOff: 0.12, eb: 0.15, reverser: 0.14, button: 0.09, toggle: 0.1, key: 0.1, contactIn: 0.1, contactOut: 0.09, relay: 0.05, slam: 0.1, sealShut: 0.12, sealOpen: 0.09, coupler: 0.16, valve: 0.13 }

export class Clicks {
  constructor(sr, p = {}) {
    const grip = p.lever || (p.beats ? 'lever' : p.heavy ? 'drum' : 'rod'), valve = p.auto ? 'brass' : 'alloy', slow = grip === 'rod' ? 1 : 1.7, soft = grip === 'rod' ? 1 : 1.8
    const score = { ...SCORE, detent: detent(grip, slow, soft), detentOff: home(grip, slow, soft), eb: slam(p.auto ? 'brass' : grip), valve: detent(valve, 0.62, 0.75) }
    // 加減閥的爪子一次跳過兩三齒
    if (grip === 'lever') score.detent = [[grip, 0, 0.5, -6], [grip, 23, 0.5, -3], [grip, 47, 0.7, 0], ['desk', 47.5, 3, -12], [grip, 56, 0.7, -9], [grip, 74, 1, -18]]
    const used = [...new Set(Object.values(score).flatMap(s => s.map(x => x[0])))]
    this.things = used.map((k, i) => new Metal(sr, THING[k], 101 + i * 13))
    this.score = Object.fromEntries(Object.entries(score).map(([k, s]) => [k, s.map(([what, ...rest]) => [this.things[used.indexOf(what)], ...rest])]))
    this.dice = new Noise(7); this.cab = new Cab(sr, 0.17); this.x = f32(); this.y = f32(); this.low = ease(1 / sr, 1 / TAU / 60); this.p = this.q = 0
  }
  hit(name, amp = 1, pan = 0) {
    const score = this.score[name], { dice, things } = this
    if (!score || !(amp > 0)) return
    const hard = Math.min(amp, 4) * LOUD[name] * dB(2 * dice.next()), pace = 1 + 0.16 * dice.next()
    for (let i = 0; i < things.length; i++) if (!things[i].live) { things[i].shake(); things[i].pan = clamp(pan, -1, 1) }
    for (let i = 0; i < score.length; i++) { const s = score[i]; s[0].strike(hard * dB(s[3] + 1.6 * dice.next()), s[2] * (1 + 0.15 * dice.next()), s[1] * pace / 1000) }
  }
  add(L, R, n) {
    const { x, y, things } = this
    let live = false
    x.fill(0); y.fill(0)
    for (let i = 0; i < things.length; i++) { const m = things[i]; if (m.live || m.rest > 0) { live = true; m.add(x, y, n) } }
    if (live) {   // 敲擊只推一下空氣，沒有六十赫以下的東西
      const { low } = this
      let { p, q } = this
      for (let i = 0; i < n; i++) { p += low * (x[i] - p); q += low * (y[i] - q); L[i] += x[i] -= p; R[i] += y[i] -= q }
      this.p = p; this.q = q
    } else this.p = this.q = 0
    this.cab.add(L, R, x, y, n, 0.42, live)
  }
}

// ---- 煞車的氣 ----
// 出氣口的頻譜照真車緩解的錄音量：林鐵柴油機車、北捷車內
const VENT = {
  loco: { top: 7000, holes: [[560, 1.5, -9, 1, 0.8], [1260, 3.5, -8, 0.8, 1], [2000, 5, -6, 1, 0.9], [2360, 6, -9, 0.9, 1], [3300, 2, -10, 1, 0.8], [4700, 12, -11, 0.8, 1], [5900, 14, -7.5, 1, 0.8], [6500, 8, -9, 0.8, 1]] },
  floor: { holes: [[560, 1.4, -11, 1, 0.8], [1450, 1, -10, 0.8, 1], [3000, 1.2, -13, 1, 0.9], [5800, 1.2, -7.5, 0.85, 1], [9500, 0.9, -4.5, 1, 0.85]] },
  valve: { holes: [[900, 0.8, -13], [2300, 2.5, -8, 1, 0.7], [3600, 1.2, -6, 0.7, 1], [6100, 5, -7, 1, 0.8], [7600, 1, -5.5, 0.8, 1]] },   // 司機旁邊的自動軔機閥，最亮
  fill: { top: 3500, holes: [[480, 0.8, -5], [1250, 0.9, -3, 0.8, 1], [2700, 1.5, -9, 1, 0.8]] },                                      // 往軔缸、軔管裡灌：悶在管子裡
  dump: { top: 9000, holes: [[260, 0.7, -9], [780, 0.7, -5, 1, 0.85], [1700, 0.7, -5, 0.85, 1], [3400, 0.7, -8, 1, 0.9], [6800, 0.7, -12, 0.9, 1]] },   // 緊急：大口徑，聲音低而寬
}
// 高於大氣幾 kPa 的氣從小孔衝出來有多響。約 90 kPa 以上流速卡在音速，只隨密度變；以下很快就沒聲音
const jet = p => (p + 101) / 351 * Math.min(1, Math.max(0, p) / 90) ** 1.5
const pitch = p => mix(0.6, 1, Math.sqrt(clamp(p / 90)))
// 把每秒幾十次的壓力讀數變成平滑的壓力與變化率
class Gauge {
  constructor() { this.to = this.a = this.p = this.rate = 0; this.fresh = true }
  step(dt) {
    if (this.fresh) { this.a = this.p = this.to; return }
    this.a += (this.to - this.a) * ease(dt, 0.045); const d = (this.a - this.p) * ease(dt, 0.035)
    this.p += d; this.rate = d / dt
  }
}
export class Air {
  constructor(sr, p = {}) {
    Object.assign(this, { sr, oil: !!p.oil, auto: !!p.auto, main: 850, emergency: false, dump: 0, near: 0, hand: 0, bleed: 0, opened: false, filled: false, squeal: 0, full: 0 })
    this.cyl = new Gauge(); this.pipe = new Gauge(); this.gust = new Drift(sr, 0.02, 5); this.slow = new Drift(sr, 0.25, 6)
    this.click = new Metal(sr, THING.tick, 41)
    if (this.oil) { this.pump = new Jet(sr, [[385, 9, -3], [770, 11, -5, 0.8, 1], [1540, 6, -12]], 3); return }
    const blow = ({ holes, top }, seed) => new Jet(sr, holes, seed, top)
    this.vent = blow(p.tread || p.auto ? VENT.loco : VENT.floor, 11); this.fill = blow(VENT.fill, 12); this.blast = blow(VENT.dump, 13)
    if (p.auto) { this.valve = blow(VENT.valve, 14); this.side = blow(VENT.valve, 16); this.charge = blow(VENT.fill, 15) }
    this.loud = p.heavy ? dB(-25) : p.tread ? dB(-27) : dB(-29)
    this.p = p; this.tape = {}
  }
  // 錄音：release 鬆軔、puff 單獨軔機、hiss 減壓、dump 緊急。錄音裡沒有低頻，底下那一截照舊用合成的（low）
  take(clip) {
    if (!this.oil) for (const [k, how] of uses(this.p, clip, ['release', 'puff', 'hiss', 'dump'])) {
      const low = ({ release: this.vent, dump: this.blast }[k]?.holes || []).filter(h => h[0] < 800)
      this.tape[k] = { gas: new Gas(this.sr, clip, how, 71 + k.length), low: new Jet(this.sr, low, 17), into: 0 }
    }
  }
  // 一股氣：有錄音放錄音，沒有就合成的，換上去的那半秒兩邊交疊。left：這一缸氣還剩幾成
  blow(L, R, n, name, jet, amp, bend, left) {
    const t = this.tape[name], x = t ? t.into = Math.min(1, t.into + n / this.sr / 0.5) : 0
    if (x < 1) jet.add(L, R, n, amp * Math.cos(x * Math.PI / 2), bend)
    if (t) { amp *= Math.sin(x * Math.PI / 2); t.gas.add(L, R, n, amp, left); t.low.add(L, R, n, amp, bend) }
  }
  set({ cylinder = 0, pipe = 500, main = 850, independent = 0, emergency = false }) {
    if (Number.isFinite(cylinder)) this.cyl.to = cylinder
    if (Number.isFinite(pipe)) this.pipe.to = pipe
    if (Number.isFinite(main)) this.main = main
    if (independent < this.hand - 0.02) this.near = 1   // 單獨軔機在司機手邊排氣
    if (Number.isFinite(independent)) this.hand = independent
    if (emergency && !this.emergency && !this.cyl.fresh) { this.dump = this.pipe.p; this.click.shake(); this.click.strike(0.16, 0.8) }
    this.emergency = !!emergency; this.ready = true
  }
  add(L, R, n) {
    if (!this.ready) return
    const dt = n / this.sr, { cyl, pipe, auto } = this
    cyl.step(dt); pipe.step(dt); cyl.fresh = pipe.fresh = false
    const out = Math.max(0, -cyl.rate), into = Math.max(0, cyl.rate), puff = 1 + 0.13 * this.gust.next() + 0.05 * this.slow.next()
    // 電磁閥切換的一小聲
    if (out > 25 !== this.opened) { this.opened = out > 25; if (this.opened) this.tap(0.05) }
    if (into > 25 !== this.filled) { this.filled = into > 25; if (this.filled) this.tap(0.04) }
    if (this.oil) {   // 油壓：沒有洩氣，只有補壓的小馬達
      this.squeal = this.filled ? 0.5 : Math.max(0, this.squeal - dt)
      const on = clamp(this.squeal / 0.12)
      this.pump.add(L, R, n, dB(-42) * on, mix(0.7, 1, on))
    } else {
      this.near *= 1 - ease(dt, 1.2)
      // 閥開多大：跟這個壓力全開時該有的流量比。部分緩解快到位時會先收小
      const open = clamp((out - 8) / ((cyl.p + 30) * (auto ? 0.22 : 1.7))) ** 0.4
      if (out < 4 || cyl.p > this.full) this.full = cyl.p   // 這一次是從多少壓力開始鬆的
      const left = cyl.p / (this.full + 1)
      this.blow(L, R, n, 'release', this.vent, this.loud * open * jet(cyl.p) * puff, pitch(cyl.p), left)
      this.fill.add(L, R, n, dB(auto ? -37 : -35) * Math.sqrt(clamp(into / 420)) * clamp(this.main / 700) * puff, 0.8 + 0.3 * clamp(cyl.p / 300))
      if (auto) {
        const drop = clamp(-pipe.rate / 45), rise = clamp(pipe.rate / 60), want = drop > 0.02 && !this.emergency ? Math.sqrt(drop) : 0
        this.bleed += (want - this.bleed) * ease(dt, want > this.bleed ? 0.04 : this.emergency ? 0.05 : 0.35)   // 減壓到位後閥慢慢關，嘶聲拖一個尾巴
        this.blow(L, R, n, 'hiss', this.valve, dB(-22) * this.bleed * puff, 0.85 + 0.15 * this.bleed, this.bleed)
        this.blow(L, R, n, 'puff', this.side, dB(-26) * this.near * open * jet(cyl.p) * puff, 1, left)
        this.charge.add(L, R, n, dB(-32) * Math.sqrt(rise > 0.02 ? rise : 0) * puff, 1.15)
      }
      // 緊急：軔管一次排光。先是一股大的，整列車的氣再跟著漏完
      this.dump *= 1 - ease(dt, auto ? (this.dump > 150 ? 0.55 : 0.8) : 0.3)
      this.blow(L, R, n, 'dump', this.blast, this.dump > 6 ? dB(auto ? -20 : -25) * jet(this.dump) * (1 + 0.2 * this.gust.x * this.gust.g) : 0, 0.55 + 0.55 * clamp(this.dump / 420), this.dump / 480)
    }
    this.click.add(L, R, n)
  }
  tap(amp) { this.click.shake(); this.click.strike(amp, 0.6); this.click.strike(amp * 0.4, 0.6, 0.007) }
}

// ---- 空壓機 ----
const PUMP = {
  // 往復式：吊在地板下，一圈兩缸，低壓缸那一下比較重
  piston: { modes: [[57, 0.04, 0.35], [89, 0.034, 0.7], [134, 0.027, 0.8], [208, 0.019, 0.7], [350, 0.012, 0.55], [570, 0.008, 0.34], [880, 0.005, 0.18]], grit: [[190, 0.8, 0.026, 0.3], [600, 0.8, 0.014, 0.34], [1550, 0.8, 0.006, 0.2]] },
  // 蒸汽空氣泵：活塞換向時配氣閥敲一下
  steam: { modes: [[95, 0.04, 0.7], [226, 0.028, 0.6], [515, 0.018, 0.4], [1180, 0.01, 0.25]], grit: [[300, 0.7, 0.02, 0.3], [1700, 0.7, 0.007, 0.2]] },
}
export class Compressor {
  constructor(sr, p = {}) {
    const { pump } = p
    Object.assign(this, { sr, p, kind: pump, main: 780, into: 0, on: false, spin: 0, turn: 0, beat: 0, load: 0, purge: 0, trickle: 0, wait: -1, stroke: 0, dice: new Noise(23), env: f32(), k: 0, warm: false })
    if (!pump) return
    this.sway = new Drift(sr, 0.5, 24); this.flap = new Drift(sr, 0.03, 27)
    if (PUMP[pump]) this.body = new Metal(sr, PUMP[pump], 21)
    if (pump === 'screw') { this.lobes = new Reed(sr, [1, 0.75, -0.6, 0.42, 0.28, -0.2, 0.12, 0.08], 0.85, 1); this.rush = new Jet(sr, [[310, 0.9, -5], [880, 0.8, -3, 0.8, 1], [2100, 0.7, -10, 1, 0.8]], 25) }
    else this.breath = new Jet(sr, pump === 'steam' ? [[340, 0.7, -5], [820, 0.7, -3, 0.8, 1], [2300, 0.6, -9, 1, 0.8]] : [[260, 0.9, -3], [700, 0.9, -7, 0.8, 1]], 25)
    if (pump !== 'steam') this.dryer = new Jet(sr, VENT.floor.holes, 26)
  }
  // main：主風缸壓力
  set(on, main) { this.on = !!on; if (Number.isFinite(main)) this.main = main }
  // 蒸汽氣泵一趟一趟播錄音；乾燥器吹水用錄下來的短噴氣
  take(clip) { for (const [k, { gain = 0 }] of uses(this.p, clip, ['pump', 'spit'])) if (k === 'spit' || this.kind === 'steam') { this[k] = { clip, gain }; this.shots ||= new Shots(this.sr, 3) } }
  add(L, R, n) {
    const { kind, sr, dice } = this, dt = n / sr
    if (!kind) return
    this.shots?.add(L, R, n)
    if (this.on !== this.warm) { this.warm = this.on; if (this.on && this.spin < 0.02) this.turn = 0.99; if (!this.on && this.spin > 0.5) this.wait = 0.45 + 0.1 * dice.next() }
    const slow = kind === 'screw' ? (this.on ? 0.42 : 0.62) : this.on ? 0.3 : 0.24
    this.spin += ((this.on ? 1.04 : -0.06) - this.spin) * ease(dt, slow); this.spin = clamp(this.spin)
    this.load += ((this.on && this.spin > 0.9 ? 1 : 0) - this.load) * ease(dt, 0.35)
    const { spin, load } = this, pull = 1 + 0.02 * this.sway.next()
    if (kind === 'screw') {
      // 3540 轉、五瓣轉子
      this.lobes.add(L, R, n, 295 * spin * pull, dB(-43) * (spin > 0.02 ? spin ** 1.5 * (0.6 + 0.4 * load) * (1 + 0.25 * this.flap.next()) : 0))
      this.rush.add(L, R, n, dB(-38) * spin * spin * (0.6 + 0.4 * load), 0.5 + 0.5 * spin)
    } else if (spin > 0.02 || this.breath.live) {
      // 蒸汽氣泵一趟 0.685 秒（錄音量的）；主風缸越滿推得越吃力，走得越慢
      const rate = (kind === 'steam' ? mix(1.9, 1.05, clamp((this.main - 700) / 190)) : 12.3) * spin * pull, { env } = this
      if (this.pump) this.into = Math.min(1, this.into + dt / 0.5)
      let { turn } = this
      for (let i = 0; i < n; i++) {
        const was = turn; turn += rate / sr
        if (was < 0.47 && turn >= 0.47) this.knock(0.55, i / sr)
        if (turn >= 1) { turn -= 1; this.knock(1, i / sr); if (this.pump && this.on) { this.stroke = (this.stroke + 1) % this.pump.clip.hits.length; this.shots.play(this.pump.clip, this.stroke, this.pump.gain, 0, 0.09) } }
        const u = turn < 0.47 ? turn / 0.47 : (turn - 0.47) / 0.53, s = kind === 'steam' ? Math.min(1, u * 14) * (1 - u) ** 2.2 * 1.9 : Math.sin(Math.PI * u) * (turn < 0.47 ? 1.3 : 0.7)
        env[i] = s
      }
      this.turn = turn
      this.breath.add(L, R, n, spin > 0.02 ? dB(kind === 'steam' ? -31 : -40) * spin * Math.cos(this.into * Math.PI / 2) : 0, 1, env)
    }
    this.body?.add(L, R, n)
    // 停機：先卸載，再由乾燥器把水吹掉
    if (this.wait >= 0 && (this.wait -= dt) < 0) { if (this.spit) this.shots.play(this.spit.clip, dice.next() > 0 ? 1 : 0, this.spit.gain); else { this.purge = 320; this.trickle = 1 } }
    if (!this.dryer) return
    this.purge *= 1 - ease(dt, 0.16); this.trickle = Math.max(0, this.trickle - dt / 4.5)
    this.dryer.add(L, R, n, dB(-33) * (this.purge > 8 ? jet(this.purge) : 0) + dB(-47) * Math.sqrt(this.trickle), pitch(this.purge + 60 * this.trickle))
  }
  knock(amp, at) {
    const { kind, dice, spin, load } = this
    if ((amp *= Math.cos(this.into * Math.PI / 2)) < 0.01) return
    this.body.shake(0.4); this.body.strike(dB(kind === 'steam' ? -30 : -29) * amp * (0.7 + 0.3 * load) * (0.5 + 0.5 * spin) * (1 + 0.12 * dice.next()), kind === 'steam' ? 4 : 4.4 / (0.4 + 0.6 * spin), at)
  }
}

// 週期波：parts 是各倍頻的音量（方均根合起來是 1），每個倍頻有自己的漸強漸弱
export class Reed {
  constructor(sr, parts, left = 1, right = 1) {
    const sum = Math.sqrt(parts.reduce((s, x) => s + x * x, 0) / 2)
    Object.assign(this, { sr, left, right, p: 0 })
    this.h = Float64Array.from(parts, x => x / sum); this.g = f64(parts.length); this.d = f64(parts.length); this.to = f64(parts.length).fill(1)
  }
  add(L, R, n, hz, amp) {
    const { h, g, d, to, left, right } = this, step = Math.min(hz, this.sr * 0.4) / this.sr, top = Math.min(h.length, Math.max(1, Math.floor(0.42 / Math.max(step, 1e-6))))
    let sum = 0
    for (let k = 0; k < h.length; k++) { d[k] = ((k < top ? amp * h[k] * to[k] : 0) - g[k]) / n; sum += Math.abs(g[k]) + Math.abs(d[k]) }
    if (sum < 1e-6) return
    const dc = Math.cos(TAU * step), ds = Math.sin(TAU * step)
    let s = Math.sin(TAU * this.p), c = Math.cos(TAU * this.p)
    for (let i = 0; i < n; i++) {
      let a = 0, b = s, y = (g[0] += d[0]) * s
      for (let k = 1; k < h.length; k++) { const e = 2 * c * b - a; a = b; b = e; y += (g[k] += d[k]) * e }
      L[i] += y * left; R[i] += y * right
      const t = c * dc - s * ds; s = c * ds + s * dc; c = t
    }
    this.p = (this.p + step * n) % 1
  }
}

// ---- 電鈴與警示 ----
const GONG = {
  small: { modes: [[2065, 0.21, 0.5], [2088, 0.17, 0.36], [4730, 0.1, 0.32], [5420, 0.07, 0.2], [7900, 0.035, 0.12]], grit: [[900, 0.7, 0.008, 0.12], [4200, 0.6, 0.003, 0.2]] },          // 駕駛室裡的小電鈴
  large: { modes: [[1105, 0.4, 0.5], [1118, 0.33, 0.4], [2540, 0.2, 0.3], [2910, 0.14, 0.2], [4300, 0.06, 0.1]], grit: [[600, 0.7, 0.012, 0.14], [2000, 0.6, 0.005, 0.1]] },              // 月台上的大電鈴，隔著車窗
  chime: { modes: [[1318, 0.16, 0.6], [2790, 0.05, 0.2], [3960, 0.09, 0.14]], grit: [[1500, 0.7, 0.004, 0.1]] },
}
// 都是遊戲設定，查不到公開的頻率。beep：[Hz, 秒]，Hz 0 是停頓，從操縱台的小喇叭出來；bell：[哪一種鈴, 一秒敲幾下, 響幾秒]
const CALL = {
  guard: { bell: ['small', 21, 0.95], level: -21 }, platform: { bell: ['large', 15, 5], level: -30 }, doorLamp: { bell: ['chime', 0, 0], level: -31, tick: 0.035 }, limit: { bell: ['chime', 0, 0], level: -22 },
  atp: { beep: [[660, 0.11], [0, 0.07], [660, 0.11], [0, 0.31]], level: -25 }, warn: { beep: [[784, 0.16], [0, 0.44]], level: -27 },
  whistle: { beep: [[1, 0.24], [0, 0.13], [1, 0.9]], level: -21, pea: true },   // 車長的哨子：一短一長。beep 的第一個數在這裡只分吹與不吹
  // 穿過檢查點：比時刻表快是往上三個音，準時是同一個音兩下，慢了是往下兩個音
  fast: { beep: [[1047, 0.09], [1319, 0.09], [1568, 0.22]], level: -24 }, even: { beep: [[1319, 0.1], [0, 0.05], [1319, 0.2]], level: -25 }, slow: { beep: [[988, 0.14], [740, 0.28]], level: -24 },
  // 車長的無線電：短短兩聲再說話，叫停時第三聲拉長
  radio: { beep: [[988, 0.06], [0, 0.04], [988, 0.09]], level: -26 }, radioStop: { beep: [[988, 0.06], [0, 0.04], [988, 0.06], [0, 0.04], [988, 0.3]], level: -23 },
  brakeNow: { beep: [[784, 0.12], [0, 0.07], [784, 0.3]], level: -22 },   // 輪到煞車停站：同一個音兩下，第二下長一點
  'park-spot': { beep: [[1047, 0.08], [1319, 0.08], [1568, 0.08], [2093, 0.5]], level: -20 }, 'park-good': { beep: [[1319, 0.1], [1568, 0.3]], level: -22 },   // 停妥：很準往上三級，不錯往上一級，早了平平兩聲，過頭往下
  'park-near': { beep: [[988, 0.12], [0, 0.05], [988, 0.2]], level: -23 }, 'park-over': { beep: [[784, 0.16], [587, 0.34]], level: -23 },
  vigil: { beep: [[415, 0.34], [0, 0.16]], level: -25 }, violation: { beep: [[233, 0.55], [0, 0.1], [233, 0.55]], level: -23 },
}
// 小喇叭只發得出六百到四千赫，中間有兩個共振
const speaker = f => 1 / Math.sqrt(1 + (620 / f) ** 4) / Math.sqrt(1 + (f / 3900) ** 6) * (1 + 0.9 * Math.exp(-(((f - 1240) / 240) ** 2)) + 0.6 * Math.exp(-(((f - 2850) / 400) ** 2)))
export class Signals {
  constructor(sr) {
    Object.assign(this, { sr, now: null, again: false, i: 0, left: 0, hz: 0, amp: 0, press: 0, ring: 0, metal: null, rest: 0 })
    this.gong = Object.fromEntries(Object.entries(GONG).map(([k, g], i) => [k, new Metal(sr, g, 111 + i * 7)])); this.tick = new Metal(sr, THING.tick, 131); this.metals = [...Object.values(this.gong), this.tick]
    this.tones = [...new Set(Object.values(CALL).flatMap(c => (c.beep || []).map(b => b[0])))].filter(f => f > 1)
    this.pea = new Reed(sr, [1, 0.1, 0.14, 0.04], 0.9, 1); this.spit = new Jet(sr, [[2900, 3, -3], [5600, 0.9, -7, 0.8, 1]], 133); this.wob = new Drift(sr, 0.06, 134); this.wind = this.lap = 0
    this.voices = this.tones.map(f => new Reed(sr, Array.from({ length: 14 }, (_, k) => Math.sin(Math.PI * (k + 1) * 0.42) / (k + 1) * speaker(f * (k + 1)))))
    this.dice = new Noise(121); this.cab = new Cab(sr, 0.16); this.x = f32(); this.y = f32()
  }
  play(name) { this.start(name, false) }
  loop(name) {
    if (!name) { if (this.again) this.stop() } else if (!this.again || this.now !== CALL[name]) this.start(name, true)
  }
  stop() { this.now = null; this.again = false }
  start(name, again) {
    const call = CALL[name]
    if (!call) return
    this.now = call; this.again = again; this.i = 0; this.left = 0; this.amp = dB(call.level)
    if (!call.bell) return
    this.metal = this.gong[call.bell[0]]; this.ring = call.bell[2]
    if (call.tick) { this.tick.shake(); this.tick.strike(call.tick, 0.5) }
    if (!call.bell[1]) { this.metal.shake(0.2); this.metal.strike(this.amp, 0.5); this.stop() }
  }
  add(L, R, n) {
    const { sr, x, y, dice, tones, voices, metals } = this, dt = n / sr, now = this.now
    let hz = 0
    if (now) {
      this.left -= dt
      if (now.bell) {   // 電鈴的小錘：間隔與力道都不太一定
        if (!this.again && (this.ring -= dt) <= 0) this.stop()
        else if (this.left <= 0) { this.metal.shake(0.25); this.metal.strike(this.amp * (1 + 0.22 * dice.next()), 0.28, Math.max(0, dt + this.left)); this.left += (1 + 0.1 * dice.next()) / now.bell[1] }
      } else {
        if (this.left <= 0) { if (this.i < now.beep.length) this.left += now.beep[this.i++][1]; else if (this.again) { this.i = 1; this.left += now.beep[0][1] } else this.stop() }
        if (this.now) hz = now.beep[this.i - 1][0]
      }
    }
    let live = this.now !== null || this.press > 1e-4 || this.wind > 0
    for (let i = 0; i < metals.length; i++) if (metals[i].live || metals[i].rest > 0) live = true
    if (live) this.rest = sr * 0.35; else if ((this.rest -= n) <= 0) return
    x.fill(0); y.fill(0)
    // 哨子裡的豌豆一圈擋一次出氣口，音量與音高就跟著抖；吹得越用力轉得越快、音越高
    const blow = hz && now.pea ? 1 : 0; if (blow) hz = 0
    this.wind += (blow - this.wind) * ease(dt, blow ? 0.014 : 0.022); if (this.wind < 1e-4) this.wind = 0
    this.lap += dt * 38 * (0.5 + 0.5 * this.wind) * (1 + 0.15 * this.wob.next())
    const gap = 0.5 + 0.5 * Math.cos(TAU * this.lap), loud = this.amp * this.wind * (0.3 + 0.7 * gap)
    this.pea.add(x, y, n, 2760 * (0.92 + 0.08 * this.wind) * (1 + 0.028 * gap), loud); this.spit.add(x, y, n, loud * 0.16)
    this.press += ((hz ? 1 : 0) - this.press) * ease(dt, 0.004); if (this.press < 1e-4) this.press = 0
    if (hz) this.hz = hz
    for (let i = 0; i < voices.length; i++) voices[i].add(x, y, n, tones[i], tones[i] === this.hz ? this.amp * this.press : 0)
    for (let i = 0; i < metals.length; i++) metals[i].add(x, y, n)
    for (let i = 0; i < n; i++) { L[i] += x[i]; R[i] += y[i] }
    this.cab.add(L, R, x, y, n, 0.35, live)
  }
}
