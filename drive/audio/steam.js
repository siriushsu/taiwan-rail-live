// 蒸汽機車。排氣、嘶聲、機件有真車錄音就用錄音，沒有就合成；兩種都由動輪轉到哪裡決定什麼時候響
import { TAU, ease, f32, uses, Drift, Hold, Jet, Metal, Reed } from './parts.js'
import { Noise, clamp, dB, mix } from './voices.js'
import { Bed, Shots, put } from './sampler.js'

const STACK = { modes: [[66, 0.045, 0.7], [168, 0.026, 0.55], [342, 0.014, 0.3]], grit: [[120, 0.8, 0.03, 0.2]] }                                                   // 煙室與煙囪
const ROD = { modes: [[238, 0.03, 0.5], [517, 0.022, 0.45], [1160, 0.014, 0.35], [2420, 0.008, 0.2]], grit: [[420, 0.7, 0.016, 0.3], [2100, 0.7, 0.006, 0.22]] }      // 連桿的銷子
const DOOR = { modes: [[212, 0.06, 0.4], [391, 0.05, 0.4], [873, 0.035, 0.35], [1522, 0.022, 0.25], [2870, 0.012, 0.15]], grit: [[500, 0.7, 0.03, 0.25], [2600, 0.7, 0.01, 0.25]] }
// 一圈的各拍：[落在幾分之幾圈, 比平均大幾 dB]。兩缸的四拍照英國保存鐵路機車的駕駛室錄音量；齒輪式三缸是曲軸一圈六拍
const FOUR = [[0, 1.2], [0.25, 0.3], [0.475, -1.7], [0.715, -1.6]], SIX = [1, -0.6, 0.4, -0.3, 0.7, -1].map((x, i) => [i / 6, x])
// 投一次炭：[從第幾聲起, 這種聲有幾個, dB, 隔幾秒做下一步]，編號照素材的 names。沒有錄音時照同一張表敲合成的
const LEVER = 6, SCOOP = 0, THROW = 3, SHUT = 5, CLANK = 7, RODS = 13
const FIRE = [[LEVER, 1, 0, 1.1], [SCOOP, 3, 0, 1], [THROW, 2, 0, 1.5], [SCOOP, 3, 0, 1], [THROW, 2, 0, 1.6], [SCOOP, 3, 0, 0.95], [THROW, 2, 0, 1.3], [SHUT, 1, -11, 0]]
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) }

export class Steam {
  constructor(sr, p = {}) {
    const { beats = 4, wheel = 1.2, chuff = -24 } = p, round = beats === 4 ? FOUR : SIX, first = round.length
    Object.assign(this, { sr, p, round, wheel, per: beats / round.length, full: dB(chuff), ready: false, v: 0, chest: 0, cutoff: 0.5, regulator: 0, boiler: 0.8, puff: 0, rise: 0, wild: 0, lift: 0, blow: 0, rush: 0, door: false, shovel: 0, clock: 20, step: 0, run: 9, taut: false, idle: 99 })
    Object.assign(this, { pos: 0.9, spin: 0, gain: 0, k: first, book: first, next: null })   // pos：曲軸轉了幾圈；k、book：合成的、錄音的下一拍是第幾拍
    this.goal = { v: 0, chest: 0, cutoff: 0.5, boiler: 0.8, regulator: 0 }
    this.dice = new Noise(61); this.env = f32(); this.jets = f32()
    this.bark = new Jet(sr, [[166, 2.4, -4, 1, 0.9], [338, 2.4, -4, 0.9, 1], [560, 1.6, -5, 1, 0.9], [1050, 0.8, -6, 0.9, 1], [2500, 0.7, -10, 1, 0.8]], 62, 2800); this.crack = new Jet(sr, [[1500, 0.8, -4], [3600, 0.7, -4, 0.8, 1]], 63, 6500)
    this.stack = new Metal(sr, STACK, 64); this.rod = new Metal(sr, ROD, 65); this.fire = new Metal(sr, DOOR, 66)
    this.cocks = new Jet(sr, [[1500, 0.8, -8], [3300, 0.7, -3, 1, 0.7], [7000, 0.7, -6, 0.7, 1]], 67); this.blower = new Jet(sr, [[240, 0.8, -4], [620, 0.7, -4, 0.85, 1], [1700, 0.6, -11, 1, 0.85]], 68, 3000)
    this.safety = new Jet(sr, [[800, 0.7, -6], [2100, 0.7, -3, 1, 0.8], [5200, 0.6, -6, 0.8, 1]], 69); this.flame = new Jet(sr, [[95, 0.8, -3], [230, 0.8, -5, 0.9, 1], [560, 0.7, -12]], 70, 900); this.scoop = new Jet(sr, [[1900, 0.9, -4], [4600, 0.8, -4, 0.8, 1]], 71)
    this.dynamo = new Reed(sr, [1, 0.3, 0.12], 0.6, 1); this.sway = new Drift(sr, 0.9, 72); this.gust = new Drift(sr, 0.12, 73)
    // 錄音：tape 是各樣的播放器，into 由 0 走到 1，換上去的那半秒跟合成的交疊
    this.tape = {}; this.into = { beats: 0, cab: 0, steamHiss: 0, tools: 0, safety: 0, cocks: 0 }
    this.heads = Array.from({ length: 6 }, () => ({ on: false, goal: 0, at: 0, ref: 0, end: 0, rate: 1, pre: 0, post: 0, hit: false, g: 0, lo: 0, hi: 0, zl: 0, zr: 0 }))
    this.past = new Int16Array(4).fill(-1); this.x = f32(); this.y = f32(); this.split = ease(1 / sr, 1 / TAU / 600)
  }
  // cutoff：0–1，1 是全齒輪位（進汽七成五）；boiler、chest、regulator 都是 0–1
  set(s) {
    for (const k in this.goal) if (Number.isFinite(s[k])) this.goal[k] = s[k]
    if (!this.ready) { this.ready = true; Object.assign(this, this.goal) }
  }
  take(clip) {
    const { sr, tape } = this
    for (const [k, how] of uses(this.p, clip, Object.keys(this.into))) {
      if (k === 'beats') this.sort(clip, how)
      else if (k === 'cab' || k === 'steamHiss') tape[k] = new Bed(sr, [{ ...how, clip }], k === 'cab' ? 5 : 11)
      else if (k === 'tools') tape[k] = { clip, gain: how.gain || 0, shots: new Shots(sr, 3) }
      else if (k === 'safety') tape[k] = new Hold(sr, clip, { end: clip.hits[1]?.[0], ...how })
      else tape[k] = new Hold(sr, clip, { from: 1.5, loop: [1.5, 5.2], ...how })
    }
  }
  // 單拍的表。ref 是這一拍響到一半的時刻（照相鄰樣本的差算能量，低頻不算）；偏離素材標的時刻太多、前後混進別的聲音又比這一拍的一半還大的不用
  sort(clip, { gain = 0, rate = 1 }) {
    const { sr, l } = clip, power = (a, b) => { let s = 0; for (let i = Math.max(1, a * sr | 0); i < Math.min(l.length, b * sr); i++) s += (l[i] - l[i - 1]) ** 2; return s }
    const loudest = (a, b) => { let m = 0; for (; a < b; a += 0.005) m = Math.max(m, power(a, a + 0.01)); return m }, list = []
    clip.beats.forEach(([lead, k, rpm, load, db], i) => {
      const [from, len] = clip.hits[i], mark = from + lead, end = from + len, half = power(Math.max(from, mark - 0.07), Math.min(end, mark + 0.1)) / 2
      let ref = Math.max(from, mark - 0.07)
      for (let sum = 0; sum < half; ref += 0.0005) sum += power(ref, ref + 0.0005)
      if (Math.abs(ref - mark) < 0.03 && 2 * Math.max(loudest(from, ref - 0.09), loudest(ref + 0.09, end - 0.01)) < loudest(ref - 0.07, ref + 0.07)) list.push({ i, k, rpm, load, db, from, ref, end })
    })
    this.tape.beats = { clip, list, trim: dB(gain) / 32768, pitch: rate }; this.pace = rate
    this.book = this.k
  }
  when(k) { const n = this.round.length; return Math.floor(k / n) + this.round[k % n][0] }
  // 照現在的轉速與加速度，再轉 d 圈要幾秒
  until(d) { const { spin, gain } = this, q = spin * spin + 2 * gain * d; return q > 0 && spin > 1e-4 ? 2 * d / (spin + Math.sqrt(q)) : 9e9 }

  add(L, R, n) {
    if (!this.ready) return
    const { sr, goal, dice, env, jets, full, tape, into, round } = this, dt = n / sr
    for (const k in into) if (tape[k]) into[k] = Math.min(1, into[k] + dt / 0.5)
    this.v += (Math.abs(goal.v) - this.v) * ease(dt, 0.05); const more = goal.chest - this.chest; this.chest += more * ease(dt, 0.15); this.cutoff += (goal.cutoff - this.cutoff) * ease(dt, 0.3)
    this.boiler = goal.boiler; this.regulator += (goal.regulator - this.regulator) * ease(dt, 0.2)
    const { v, cutoff } = this, chest = clamp(this.chest), turns = v / (Math.PI * this.wheel), spin = turns * this.per, rate = spin * round.length, long = clamp(cutoff), short = 1 - long
    this.gain += ((spin - this.spin) / dt - this.gain) * ease(dt, 0.12); this.spin = spin   // gain：轉速每秒快多少
    const force = (v > 0.02 ? Math.sqrt(chest) * (0.5 + 0.5 * long) * clamp(v / 0.3) : 0) * this.own('beats'), was = this.pos

    // ---- 排氣，合成的 ----
    // 一拍的長度：排汽口打開後汽缸裡的壓力掉下來要的時間，之後活塞把剩下的慢慢推出去；跑快了被下一拍切斷
    const gap = 1 / Math.max(rate, 0.5), tail = Math.min(mix(0.035, 0.13, long), gap * 0.4), rise = Math.min(mix(0.004, 0.013, long), gap * 0.14), up = 1 - Math.exp(-1 / (rise * sr)), down = Math.exp(-1 / (tail * sr)), k3 = 1 - Math.exp(-TAU * 55 / sr), step = spin / sr + 1e-12
    let { k, puff, rise: s, wild } = this, due = (this.when(k) - was) / step
    for (let i = 0; i < n; i++) {
      if (i >= due) {
        puff = dB(round[k % round.length][1]) * (1 + 0.1 * dice.next()); k++; due = (this.when(k) - was) / step
        if (force > 0.01) { this.stack.shake(0.5); this.stack.strike(full * 1.5 * force * puff * mix(0.6, 1, long), mix(5, 11, long), i / sr) }
      }
      puff *= down; s += up * (puff - s); wild += k3 * (dice.next() - wild)
      env[i] = (s + 0.1 * long * clamp((due - i) / sr / gap)) * (1 + 6 * wild) * 2.1
    }
    this.k = k; this.puff = puff; this.rise = s; this.wild = wild
    this.bark.add(L, R, n, full * force, 0.92 + 0.22 * short + 0.05 * Math.min(rate / 12, 1), env)
    this.crack.add(L, R, n, full * force * (0.16 + 0.42 * short), 1, env)
    this.stack.add(L, R, n)
    if (tape.beats) this.exhaust(L, R, n, chest, cutoff, rate)
    this.pos = was + spin * dt
    this.run = v < 0.02 ? 0 : this.run + turns * dt   // 起步之後動輪轉了幾圈

    // 連桿：動輪每轉半圈一邊敲一下，左右差四分之一圈。關汽惰行時最響
    const lap = was / this.per * 4, side = Math.floor(this.pos / this.per * 4)
    if (v > 0.4 && Math.floor(lap) !== side) {
      const loose = 1 - chest
      if (!tape.tools) { this.rod.shake(0.6); this.rod.strike(full * (0.2 + 1.5 * loose) * (0.5 + 0.5 * clamp(v / 12)) * (side & 1 ? 0.7 : 1) * (1 + 0.3 * dice.next()), 1.4, dt * 0.5) }
      else if (loose > 0.6 && dice.next() > 0.6) this.act(RODS, 1, -10 + 6 * dice.next() + 6 * clamp(v / 12), 0.14)
    }
    this.rod.add(L, R, n)

    // ---- 嘶聲：跟著操作走，跟車速無關 ----
    const gust = 1 + 0.18 * this.gust.next(), shut = this.regulator < 0.05
    this.rush += (Math.max(0, more) - this.rush) * ease(dt, more > this.rush ? 0.06 : 0.5)                    // 剛開汽門：蒸汽灌進閥箱
    this.idle = shut ? this.idle + dt : 0   // 關汽幾秒了
    this.blow += ((shut ? v > 1 ? clamp((this.idle - 8) / 17) : 0.4 : 0) - this.blow) * ease(dt, shut ? 1.5 : 0.7)                        // 關汽就開送風，免得火往回噴
    this.blower.add(L, R, n, dB(-39) * Math.max(this.blow, 0.15) * gust * this.own('steamHiss'))
    tape.steamHiss?.add(L, R, n, 0, this.real('steamHiss') * (this.blow ** 1.5 + 0.7 * clamp(this.rush * 1.6)))
    tape.cab?.add(L, R, n, 0, this.real('cab') * dB(shut ? v > 0.3 ? -4 : 0 : -4 - 8 * chest * clamp(v / 4)))
    this.dynamo.add(L, R, n, 1840 * (1 + 0.006 * this.sway.next()), dB(-52) * this.own('cab'))

    // 汽缸排水閥：停著時汽缸裡積的水，起步頭兩三圈開著吹掉，活塞每走一趟噴一次
    const drain = clamp((3.2 - this.run) / 1.2) * Math.sqrt(chest), stroke = 0.55 + 0.45 * Math.sin(Math.PI * lap)
    if (drain > 0) for (let i = 0; i < n; i++) jets[i] = 0.55 + 0.45 * Math.sin(Math.PI * (lap + turns * 4 * i / sr))
    this.cocks.add(L, R, n, dB(-26) * drain * gust * this.own('cocks'), 1, jets)
    tape.cocks?.add(L, R, n, drain > 0.03, this.real('cocks') * drain * stroke)

    this.lift += ((this.lift > 0.5 ? this.boiler > 0.955 : this.boiler > 0.99) ? 1 - this.lift : -this.lift) * ease(dt, 0.05)
    this.safety.add(L, R, n, this.lift > 0.01 ? dB(-21) * this.lift * gust * this.own('safety') : 0, 0.8 + 0.2 * this.lift)
    tape.safety?.add(L, R, n, this.lift > 0.5, this.real('safety'))

    // 投炭：開爐門、一鏟一鏟、關上。用汽越多投得越勤
    if ((this.clock -= dt * (this.step ? 1 : 0.35 + chest)) < 0) {
      const [hit, kinds, level, wait] = FIRE[this.step]; this.step = (this.step + 1) % FIRE.length
      this.door = this.step > 0; this.clock = this.door ? wait * (1 + 0.12 * dice.next()) : 26 + 9 * dice.next()
      if (tape.tools) this.act(hit, kinds, level)
      else if (hit === THROW) { this.shovel = 0.42; this.fire.strike(0.018, 0.8, 0.4) }
      else if (hit === LEVER) { this.fire.shake(); this.fire.strike(0.045, 1.2); this.fire.strike(0.02, 1.5, 0.13) }
      else if (hit === SHUT) { this.fire.shake(); this.fire.strike(0.06, 1.4) }
    }
    if (tape.tools) { const taut = chest > 0.12; if (taut && !this.taut && !this.run) this.act(CLANK, 1, -8); this.taut = taut; tape.tools.shots.add(L, R, n) }   // 停著開汽門：連桿與車鉤繃緊
    this.shovel = Math.max(0, this.shovel - dt)
    this.scoop.add(L, R, n, dB(-39) * Math.sin(Math.PI * this.shovel / 0.42) ** 2)
    this.flame.add(L, R, n, dB(-43) * (this.door ? 2.4 : this.own('cab')) * (0.7 + 0.3 * chest) * gust)
    this.fire.add(L, R, n)
  }
  real(k) { return Math.sin(this.into[k] * Math.PI / 2) }
  own(k) { return this.into[k] < 1 ? Math.cos(this.into[k] * Math.PI / 2) : 0 }
  // 播第 hit 聲起的 kinds 種裡的一種；vary：每次快慢差多少，同一聲才不會一模一樣地重複
  act(hit, kinds, level, vary = 0.05) { const { tape: { tools: { clip, gain, shots } }, dice } = this; shots.play(clip, hit + ((dice.next() * 0.5 + 0.5) * kinds * 0.999 | 0), gain + level, 0, 0.05, 1 + vary * dice.next()) }

  // ---- 排氣，錄音的 ----
  // 每一拍從錄音裡挑一顆，提早開始播，途中微調快慢，讓響到一半的那一刻正好落在動輪轉到位的時候
  exhaust(L, R, n, chest, cutoff, rate) {
    const { tape: { beats: { clip, trim, pitch } }, heads, x, y, split, sr, round } = this, dt = n / sr, real = this.real('beats'), gap = 1 / Math.max(rate, 0.1)
    // 排汽口打開時汽缸裡還剩多少壓力：閥箱的壓力越高、進汽越久，越大聲、越亮
    const want = clamp(1 + 20 / 28 * Math.log10(chest * mix(0.12, 1, cutoff) / 0.8 + 1e-3), 0.3, 1.05), idle = clamp(chest / 0.12)
    for (; ;) {
      const goal = this.when(this.book), left = this.until(goal - this.pos)
      if (left > 0.2) break
      const b = this.next ||= this.choose(this.book, 60 * this.spin / this.per, want), pace = this.pace, pre = Math.min((b.ref - b.from) / pace, 0.14, 0.62 * gap)
      if (left > pre) break
      const more = round[this.book++ % round.length][1]; this.next = null; this.pace = pitch * (1 + 0.07 * this.dice.next())   // 同一顆每次快慢差一點，固定的金屬聲才不會連成一條線
      if (left < -0.01) continue
      let h = heads[0]
      for (const o of heads) { if (!o.on) { h = o; break } if (o.g < h.g) h = o }
      // 錄音裡這一拍跟該有的差幾 dB。拍子越密，一拍的汽越少；進汽收短主要是高的變小，兩百赫附近的悶聲幾乎不變。關汽惰行時汽缸只是在抽空氣：輕輕的喘，跑得越慢越輕
      const miss = clamp(-26 + 28 * (want - 1) + more - b.db, -24, 8), amp = trim * dB(1.2 * this.dice.next()) * Math.min(1, Math.sqrt(7 / rate)) * mix(clamp(this.v / 5) * 0.5, clamp(this.v / 0.25), idle)
      Object.assign(h, { on: true, goal, hit: false, ref: b.ref, end: b.end, at: b.ref - left * pace, rate: pace, pace, pre, post: Math.max(0.03, Math.min((b.end - b.ref) / pace, 0.78 * gap)), g: 0, zl: 0, zr: 0, lo: amp * dB(miss * (miss < 0 ? 0.25 : 0.5) + 3 * clamp(rate / 7)), hi: amp * dB(miss * (miss < 0 ? 1 : 0.6)) })
    }
    for (const h of heads) {
      if (!h.on) continue
      const left = h.hit ? 0 : this.until(h.goal - this.pos)
      const { pace } = h; if (left > dt) h.rate = clamp((h.ref - h.at) / left, 0.6 * pace, 1.6 * pace); else if (!h.hit) h.hit = true; else h.rate = pace
      x.fill(0); y.fill(0)
      const t = h.at + h.rate * dt, past = (t - h.ref) / pace, g = real * (past < 0 ? smooth((past + h.pre) / Math.min(0.03, 0.5 * h.pre)) : smooth((h.post - past) / (0.65 * h.post))), step = h.rate * clip.sr / sr, { lo, hi } = h
      put(x, clip.l, h.at * clip.sr, step, n, h.g, g); put(y, clip.r || clip.l, h.at * clip.sr, step, n, h.g, g)
      let { zl, zr } = h
      for (let i = 0; i < n; i++) { zl += split * (x[i] - zl); zr += split * (y[i] - zr); L[i] += hi * (x[i] - zl) + lo * zl; R[i] += hi * (y[i] - zr) + lo * zr }
      h.zl = zl; h.zr = zr; h.g = g; h.at = t
      if (past > h.post || t > h.end) h.on = false
    }
  }
  // 轉速與負載相近、拍號一樣的裡面挑，最近放過的不挑
  choose(k, rpm, want) {
    const { list } = this.tape.beats, { past, dice } = this, turn = k % this.round.length & 3
    let best = list[0], low = 9e9
    for (const b of list) {
      const far = 0.15 * Math.abs(Math.log2(Math.max(rpm, 8) / b.rpm)) + Math.abs(Math.min(want, 1) - b.load) + (b.k === turn ? 0 : 0.2) + (past.includes(b.i) ? 1 : 0) + 0.07 * dice.next()
      if (far < low) { low = far; best = b }
    }
    past.copyWithin(1, 0); past[0] = best.i
    return best
  }
}
