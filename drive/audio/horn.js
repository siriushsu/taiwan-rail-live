// 氣笛、電笛、汽笛、警鈴。有真車錄音就播錄音，沒有就合成
import { N, ease, f64, uses, Drift, Hold, Jet, Metal, Reed } from './parts.js'
import { Noise, clamp, dB } from './voices.js'
import { put } from './sampler.js'

// parts：各倍頻的音量；up、down：各倍頻起振與收尾的快慢（秒），後面的倍頻沿用最後一個；bend：剛吹起來時音高差多少，settle 秒內走到位
const HORN = {
  // 倍頻、音高由高往下滑、低音比高音晚到一百毫秒，都照 E500 型電力機車鳴笛的錄音
  air: { parts: [0.42, 1, -0.17, -0.2, 0.12, 0.19, -0.1, -0.17, 0.06, 0.09, -0.04, -0.04, 0.03, 0.025, -0.02, -0.015], level: -15, up: [0.04, 0.052, 0.017, 0.0145, 0.0135, 0.0125, 0.016, 0.019], down: [0.04, 0.036, 0.027, 0.026, 0.014, 0.01], bend: 0.045, settle: 0.07, sink: -0.008, late: 0.02, breath: [[3400, 1, -5], [6300, 0.8, -4, 0.8, 1]], air: -30, waver: 0.03, shimmer: 0.17 },
  electric: { parts: [1, 0.42, -0.5, 0.2, 0.3, -0.12, 0.14, 0.05, -0.06], level: -17, up: [0.003], down: [0.012], bend: 0, settle: 0.05, sink: 0, late: 0.002, breath: null, air: -60, waver: 0.008, shimmer: 0.02 },
  whistle: { parts: [1, 0.13, 0.1, 0.03], level: -15.5, up: [0.05, 0.036], down: [0.07, 0.05], bend: -0.075, settle: 0.16, sink: -0.05, late: 0.075, breath: [[1500, 0.6, -5], [3600, 0.6, -3, 0.8, 1]], air: -17, waver: 0.09, shimmer: 0.05 },
}
// 點一下就放完一整段的，像雪橇的搖鈴：好幾段輪流，按著不放就接下一段。clip.hits：[起點, 長度]
class Once {
  constructor(sr, clip, { gain = 0 } = {}) { Object.assign(this, { sr, clip, trim: dB(gain) / 32768, was: false, k: 0, old: null, now: null }) }
  add(L, R, n, on) {
    const { sr, clip, trim } = this, dt = n / sr, { now } = this
    if (on && (!now || now.at >= now.end || !this.was && now.age > 0.7)) {   // 連點：響一會兒以後才重來
      this.old = now; const [from, len] = clip.hits[this.k++ % clip.hits.length]
      this.now = { at: from, end: from + len, age: 0, g: trim }
    }
    this.was = on
    for (const h of [this.old, this.now]) {
      if (!h || h.at >= h.end) continue
      const to = h === this.now ? trim : Math.max(0, h.g - trim * dt / 0.12)
      put(L, clip.l, h.at * clip.sr, clip.sr / sr, n, h.g, to); put(R, clip.r || clip.l, h.at * clip.sr, clip.sr / sr, n, h.g, to)
      h.g = to; h.at += dt; h.age += dt
      if (!to) h.at = h.end
    }
  }
}
export class Horn {
  constructor(sr, p = {}) {
    const { horn = { type: 'air', notes: [400] } } = p, h = this.kind = HORN[horn.type] || HORN.air, dice = this.dice = new Noise(81), m = h.parts.length
    Object.assign(this, { sr, p, on: false, was: false, tape: null, next: null, since: 9, wind: 0, share: 1 / Math.sqrt(horn.notes.length) })
    this.notes = horn.notes.map((f, i) => ({
      f, go: false, wait: 0, off: 0, trim: 1 + 0.12 * dice.next(), env: f64(m), wob: f64(m), drift: new Drift(sr, 0.09, 83 + i),
      reed: new Reed(sr, h.parts, i % 2 ? 0.82 : 1, i % 2 ? 1 : 0.82), halo: horn.type === 'whistle' ? new Jet(sr, [[f, 24, -9, 1, 0.9], [f * 3, 18, -20, 0.9, 1]], 90 + i) : null,
    }))
    this.k = ease(N / sr, 0.035); this.g = h.shimmer * 0.8 / Math.sqrt(this.k / (2 - this.k))
    this.breath = h.breath && new Jet(sr, h.breath, 82); this.spit = new Drift(sr, 0.012, 88)
  }
  set(on) { this.on = !!on }
  take(clip) { for (const [, how] of uses(this.p, clip, ['horn'])) this.next = new (how.loop || clip.loop ? Hold : Once)(this.sr, clip, how) }
  add(L, R, n) {
    if (this.next && !this.on && !this.was && !this.wind) { this.tape = this.next; this.next = null }   // 按到一半才送到的，等放開再換
    if (this.tape) { this.tape.add(L, R, n, this.on); return }
    const { kind: h, on, notes, dice, k: kw, g: gw } = this, { up, down } = h, dt = n / this.sr, full = dB(h.level) * this.share
    if (on !== this.was) {   // 各支號角的膜片不會同時開始、同時停
      this.was = on; if (on) this.since = 0
      for (let i = 0; i < notes.length; i++) notes[i].wait = on ? h.late * (0.5 + 0.7 * i + 0.4 * dice.next()) : 0.012 * i
    }
    this.since += dt
    this.wind += ((on ? 1 : 0) - this.wind) * ease(dt, on ? 0.018 : 0.06); if (!on && this.wind < 1e-4) this.wind = 0
    const wet = h.bend < 0 ? Math.exp(-this.since / 0.18) * clamp(0.3 + this.spit.next()) : 0   // 汽笛剛拉時管裡有水，咕嚕兩聲
    for (let i = 0; i < notes.length; i++) {
      const o = notes[i], { env, wob, reed } = o
      if (o.wait > 0) o.wait -= dt; else if (o.go !== on) { o.go = on; if (on && env[0] < 0.01) o.off = h.bend }
      let loud = 0
      for (let k = 0; k < env.length; k++) {
        const e = env[k], fall = down[Math.min(k, down.length - 1)]
        env[k] = o.go ? Math.max(0.04, e + e * (1 - e) * Math.min(0.9, dt / up[Math.min(k, up.length - 1)])) : e < 2e-4 ? 0 : e * (1 - ease(dt, fall * (1 + 3 * (1 - e) ** 3)))
        wob[k] += kw * (dice.next() - wob[k]); reed.to[k] = env[k] * (1 + gw * wob[k]); loud += env[k]
      }
      if (!loud) { reed.add(L, R, n, o.f, 0); o.halo?.add(L, R, n, 0); continue }
      o.off += ((o.go ? 0 : h.sink) - o.off) * ease(dt, o.go ? h.settle : 0.12)
      const w = o.drift.next(), bend = 1 + o.off + 0.0012 * w
      reed.add(L, R, n, o.f * bend, full * o.trim * (1 + h.waver * w) * (1 - 0.6 * wet)); o.halo?.add(L, R, n, full * env[0], bend)
    }
    this.breath?.add(L, R, n, dB(h.level + h.air) * this.wind * (1 + 0.8 * wet), 0.8 + 0.2 * this.wind)
  }
}

// 警鈴與鐘：按住就一直敲，放開時把這一輪敲完。沒有錄音就合成，兩下一輪，頻率與間隔照高雄輕軌的車鈴錄音量
const KNELL = { modes: [[598, 0.42, 0.6], [600.6, 0.36, 0.3], [1459, 0.26, 0.42], [2490, 0.17, 0.24], [3762, 0.08, 0.12], [5273, 0.05, 0.06]], grit: [[1700, 0.7, 0.004, 0.16], [5200, 0.7, 0.002, 0.14]] }, PAIR = [0.445, 0.6]
const TAU = 2 * Math.PI
// 平交道的警報：兩個音一起敲，每 0.453 秒一下。[Hz, 衰減到 1/e 的秒數, 大小]，節奏與泛音量自臺南平交道旁的實地錄音
const GATE = [[699.2, 0.43, 0.30], [748, 0.42, 0.29], [1396.5, 0.41, 0.33], [1496.1, 0.31, 0.13], [2097, 0.5, 0.05], [2244, 0.35, 0.07], [2992, 0.4, 0.012]], BEAT = 0.4532
const SIDE = 5, REACH = 260, SOUND = 343   // 警報機離軌道幾公尺（列車靠左，左邊的比較近）、多遠以內聽得到、音速
export class Gate {
  constructor(sr) {
    Object.assign(this, { sr, left: 0, l: 0, r: 0, p: 0, q: 0, hit: 1 - Math.exp(-1 / 0.0012 / sr) })
    this.tones = GATE.map(([hz, sec, g]) => ({ hz, g, fall: Math.exp(-1 / sec / sr), to: 0, amp: 0, c: 1, s: 0 }))
  }
  // gap：離耳朵還有幾公尺，負的是過去了；v：靠近的速度；out：0 在車裡、1 在車外
  add(L, R, n, gap, v, out) {
    const { sr, tones, hit } = this, far = Math.hypot(gap, SIDE), here = far < REACH
    if (!here && !this.l && !this.r) return
    const shift = 1 + v * gap / far / SOUND, turn = 0.35 * SIDE / far, loud = here ? dB(-13 + 5 * out) * SIDE / far * clamp((REACH - far) / 60) : 0
    if ((this.left -= n / sr * shift) <= 0) { this.left += BEAT; if (this.left <= 0) this.left = BEAT; for (const t of tones) t.to = t.g }
    const l = loud * Math.sqrt(1 + turn * 2), r = loud * Math.sqrt(1 - turn * 2), dl = (l - this.l) / n, dr = (r - this.r) / n, dull = 1 - Math.exp(-TAU * (1300 + 6000 * out) / sr)
    const x = this.x ||= new Float32Array(n)
    x.fill(0)
    for (const t of tones) {
      const w = TAU * t.hz * shift / sr, a = Math.cos(w), b = Math.sin(w), { fall } = t
      let { c, s, amp, to } = t
      for (let i = 0; i < n; i++) { to *= fall; amp += (to - amp) * hit; const z = c * a - s * b; s = c * b + s * a; c = z; x[i] += amp * s }
      const fix = 1.5 - 0.5 * (c * c + s * s)   // 轉久了長度會漂，拉回一
      t.c = c * fix; t.s = s * fix; t.amp = amp; t.to = to
    }
    let { p, q } = this
    for (let i = 0, gl = this.l, gr = this.r; i < n; i++) { p += dull * (x[i] - p); q += dull * (p - q); gl += dl; gr += dr; L[i] += q * gl; R[i] += q * gr }
    this.p = p; this.q = q; this.l = l; this.r = r
  }
}

export class Bell {
  constructor(sr, p = {}) {
    Object.assign(this, { sr, p, on: false, k: 0, left: 0, tape: null, metal: new Metal(sr, KNELL, 87), dice: new Noise(89) })
    this.heads = Array.from({ length: 3 }, () => ({ at: 0, end: 0, g: 0, was: 0 }))
  }
  // 素材的設定：every 是每一聲（clip.hits）隔幾秒接下一聲，沒寫就等它響完；tick 是另外補的槌子聲多大
  take(clip) { for (const [, { gain = 0, every = clip.hits.map(h => h[1]), tick = 0 }] of uses(this.p, clip, ['bell'])) this.tape = { clip, trim: dB(gain) / 32768, every, tick } }
  set(on) { this.on = !!on }
  add(L, R, n) {
    const { sr, tape, heads, dice, metal } = this, dt = n / sr, every = tape?.every || PAIR
    if ((this.left -= dt) <= 0) {
      if (!this.on && this.k % every.length === 0) this.k = this.left = 0
      else {
        const i = this.k % every.length, hard = 1 + 0.12 * dice.next(), tick = tape ? tape.tick : 0.13
        if (tape) { const [from, len] = tape.clip.hits[i]; Object.assign(heads[this.k % 3], { at: from, end: from + len, g: tape.trim * hard, was: 0 }) }
        if (tick) { metal.shake(0.3); metal.strike(tick * hard, 0.4) }
        this.left += every[i]; this.k++
      }
    }
    for (const h of heads) {
      if (h.at >= h.end) continue
      const { clip } = tape, from = h.was, to = h.was = h.g * clamp((h.end - h.at - dt) / 0.25)
      put(L, clip.l, h.at * clip.sr, clip.sr / sr, n, from, to); put(R, clip.r || clip.l, h.at * clip.sr, clip.sr / sr, n, from, to)
      h.at += dt
    }
    metal.add(L, R, n)
  }
}
