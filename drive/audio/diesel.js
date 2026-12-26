// 柴油引擎：有真車錄音就播錄音；錄音沒有的轉速、還沒下載完的時候用合成的
import { TAU, ease, f32, Drift, Jet, Reed } from './parts.js'
import { Noise, clamp, dB, mix } from './voices.js'
import { look, put } from './sampler.js'

const HP = Math.PI / 2, POINTS = 96, STEPS = 32

// 一組引擎錄音。每一段都知道第幾秒是幾轉，播放倍率＝要的轉速÷那一刻的轉速，所以音高永遠跟著引擎走。
// 轉速穩著時挑轉速、負載最近的一支，在裡面跳著播，聽不出一直繞圈；轉速正在跑、又有升降轉的錄音時就用它。
// 換的時候先對準點火的位置再交疊，才不會互相抵消、喀一聲或聽到兩個音高。
class Takes {
  // turns：一個工作循環幾轉
  constructor(sr, turns, seed) { Object.assign(this, { sr, turns, dice: new Noise(seed), runs: [], level: [], now: { at: 0, g: 0 }, next: { at: 0, g: 0 }, x: 1, fade: 0.1, like: 0, load: 0, miss: 0, dull: 0, pumping: 0 }) }
  // rate：缸數換算，素材的轉速除以它，就是用原本的速度播時相當於這款車的幾轉。part：只用第幾秒到第幾秒。dull：這支只有低音
  add(clip, { gain = 0, rate = 1, pump = false, dull = false, part = clip.loop || [0, clip.sec] }) {
    const { sr, l } = clip, base = { l, sr, pump, dull: +dull, trim: dB(gain) / 32768 }
    if (clip.loop || pump) {
      const [[, rpm, load]] = clip.map[0], run = { ...base, a: part[0] * sr, b: part[1] * sr, rpm: rpm / rate, load }
      if (pump) run.low = clip.map[0].reduce((p, q) => q[1] < p[1] ? q : p)[0] * sr   // 空壓機壓得最重、轉速掉到最低的那一刻
      else { run.level = clip.level[0][1] + gain; this.level.push([run.rpm, run.level]); this.level.sort((p, q) => p[0] - q[0]) }
      this.runs.push(run)
    } else for (const turn of clip.map) {
      const map = turn.map(([t, rpm]) => [t, rpm / rate]), [from] = map, to = map[map.length - 1]
      if (from[0] >= part[0] && to[0] <= part[1]) this.runs.push({ ...base, map, load: turn[turn.length >> 1][2], way: Math.sign(to[1] - from[1]), a: from[0] * sr, b: to[0] * sr })
    }
  }
  // 這一刻的錄音相當於幾轉
  pace(run, at) { return run.map ? look(run.map, at / run.sr) : run.rpm }
  // 升降轉的錄音裡，同一個方向經過這個轉速的位置；沒有就是 -1
  when({ map, way, sr }, rpm) {
    for (let i = 1; i < map.length; i++) { const [t0, r0] = map[i - 1], [t1, r1] = map[i]; if ((r1 - r0) * way > 0 && (rpm - r0) * way >= 0 && (r1 - rpm) * way >= 0) return mix(t0, t1, (rpm - r0) / (r1 - r0)) * sr }
    return -1
  }
  // way：轉速正在往上（1）、往下（-1）或穩著（0）
  pick(rpm, load, way, pump) {
    let best = this.runs[0], least = 9
    for (const run of this.runs) {
      if (run.pump !== pump || run.map && (run.way !== way || this.when(run, rpm) < 0)) continue
      const miss = (run.map ? 0.03 : Math.abs(Math.log(rpm / run.rpm))) + 0.15 * Math.abs(load - run.load) - (run === this.now.run ? 0.03 : 0)
      if (miss < least) { least = miss; best = run }
    }
    return best
  }
  start(v, run, rpm) {
    const { now, dice } = this, { sr, a, b } = run, A = now.run, part = 60 * this.turns / POINTS   // 一個工作循環切成 POINTS 份
    v.run = run; v.age = v.g = 0; v.stay = 3 + 1.5 * dice.next()
    if (run.map) v.at = this.when(run, rpm)
    else if (run.pump) v.at = A === run ? run.low - (0.4 + 0.4 * dice.next()) * sr : a
    else for (let k = 0; k < 8; k++) { v.at = mix(a, Math.max(a, b - 1.4 * sr), dice.next() * 0.5 + 0.5); if (A !== run || Math.abs(v.at - now.at) > 0.6 * sr) break }
    if (v === now) return
    // 前後半個工作循環裡，找接下來一整個循環最像的位置
    const ra = part * A.sr / this.pace(A, now.at), rb = part * sr / this.pace(run, v.at), from = Math.max(v.at, rb * POINTS / 2 + 1)
    this.like = -1
    for (let k = -STEPS; k < STEPS; k++) {
      const to = from + k * rb * POINTS / 2 / STEPS
      let dot = 0, p = 1, q = 1
      for (let j = 0; j < POINTS; j++) { const x = A.l[now.at + j * ra | 0] || 0, y = run.l[to + j * rb | 0] || 0; dot += x * y; p += x * x; q += y * y }
      const like = dot / Math.sqrt(p * q)
      if (like > this.like) { this.like = like; v.at = to }
    }
    this.like = clamp(this.like)
  }
  // trend：轉速每秒升降幾成，穩著是 0。pump：怠速時空壓機在壓是 2、沒在壓是 1（還沒播完的卸載聲要播完），不是怠速是 0
  play(out, n, rpm, load, trend, pump = 0) {
    const { now, next } = this, best = this.pick(rpm, load, Math.sign(trend), pump === 2 || pump === 1 && !!now.run?.pump && now.at < now.run.b - 0.5 * now.run.sr)
    this.miss = best.map || best.pump ? 0 : Math.abs(Math.log(rpm / best.rpm))
    if (!now.run) this.start(now, best, rpm)
    else if (this.x >= 1) {
      const { run, at, age, stay } = now, pace = this.pace(run, at)
      if (best !== run || at > run.b - 0.4 * run.sr || (run.map ? Math.abs(Math.log(rpm / pace)) > 0.14 : run.pump ? pump === 2 && at > run.low + 0.5 * run.sr : age > stay)) {
        this.start(next, best, rpm); this.x = 0
        // 兩支差得越遠淡得越久；但要在這一段播完、轉速跑掉之前換好
        this.fade = clamp(0.3 + 3 * Math.abs(Math.log((best.rpm || rpm) / (run.rpm || rpm))), 0.09, Math.max(0.09, Math.min((run.b - at) / run.sr * pace / rpm, 0.15 / Math.abs(trend))))
      }
    }
    if (this.x >= 1) { this.read(out, now, n, rpm, 1); this.load = now.run.load; this.dull = now.run.dull; this.pumping = +now.run.pump; return }
    const x = this.x = Math.min(1, this.x + n / this.sr / this.fade), even = 1 / Math.sqrt(1 + this.like * Math.sin(Math.PI * x))   // 兩段越像，疊起來越大聲，要扣回來
    this.read(out, now, n, rpm, Math.cos(x * HP) * even); this.read(out, next, n, rpm, Math.sin(x * HP) * even)
    this.load = mix(now.run.load, next.run.load, x); this.dull = mix(now.run.dull, next.run.dull, x); this.pumping = mix(+now.run.pump, +next.run.pump, x)
    if (x >= 1) { this.now = next; this.next = now }
  }
  // 從 v 的位置讀 n 個樣本加進 out。大小照兩旁的錄音內插，換支時才不會一階一階跳
  read(out, v, n, rpm, gain) {
    const { run } = v, rate = rpm / this.pace(run, v.at) * run.sr / this.sr, to = gain * run.trim * (run.level === undefined ? 1 : dB(look(this.level, rpm) - run.level))
    put(out, run.l, v.at, rate, n, v.g, to); v.at += n * rate; v.g = to; v.age += n / this.sr
  }
}

// 合成的大小與頻譜照林鐵 V12 柴油機車的錄音：加負載時點火的低音只多幾 dB，兩百五十赫以上的轟聲多十 dB；轟聲裡有幾條機體自己的共振
const ROAR = [[255, 0.9, -5.5, 1, 0.85], [495, 9, -10, 0.85, 1], [560, 0.9, -6, 1, 0.85], [790, 12, -7.5, 0.85, 1], [950, 12, -13, 1, 0.85], [1100, 1, -7, 0.85, 1], [1560, 8, -5, 1, 0.9], [3200, 9, -11.5, 0.9, 1]]
export class Engine {
  constructor(sr, p = {}) {
    const { cyl = 6, stroke = 4, idle = 620, max = 2100, whine = 0, roots = 0, engine = -23, wall = 0, tone = [[62, 0.016, 1, 0.9], [118, 0.012, 0.8, 1], [205, 0.008, 0.6, 0.5]], bank = {} } = p, dice = this.dice = new Noise(cyl * 7 + stroke)
    Object.assign(this, { sr, cyl, rev: stroke / 2, idle, max, whine, roots, full: dB(engine), wall, c: 0, k: 0, rpm: 0, load: 0, fuel: 0, boost: 0, sag: 0, ready: false, hot: 0, lp: 0, dc: 0, last: 0, power: 0, gain: 0 })
    this.goal = { rpm: 0, load: 0, gear: 0, pump: 0, seat: 0 }
    // 錄音：缺一支就先不用，全部到齊再淡過去
    this.list = bank.engine || []; this.press = this.list.some(x => x.pump); this.lack = new Set(this.list.map(x => x.clip)); this.takes = new Takes(sr, stroke / 2, 61); this.aux = (bank.aux || []).map(x => ({ ...x, takes: null, into: 0 }))
    Object.assign(this, { into: 0, far: 0, out: 0, trend: 0, run: 0, was: 0, low: 0, tail: new Float32Array(Math.round(0.009 * sr)), at: 0, w: new Float64Array(4), pumping: 0 }); this.m = f32(); this.a = f32(); this.b = f32()
    this.k1 = ease(1 / sr, 1 / TAU / 250); this.k2 = wall && ease(1 / sr, 1 / TAU / wall); this.k3 = wall && ease(1 / sr, 1 / TAU / wall / 5)
    // 每缸固定的時間差與力道。EMD 二衝程 45 度 V12 的點火間隔是 45、15 度交替
    this.lop = stroke === 2 && cyl === 12 ? 0.25 : 0
    const twist = TAU * stroke / 2 / cyl
    this.when = Float64Array.from({ length: cyl }, (_, i) => (i & 1 ? 0.035 : -0.035) + 0.075 * dice.next()); this.lot = Float64Array.from({ length: cyl }, (_, i) => 1 + 0.36 * Math.cos(twist * i) + (i & 1 ? 0.09 : -0.09) + 0.3 * dice.next())
    this.pipe = [0.0051, 0.0088].map(t => ({ line: new Float32Array(Math.round(t * sr)), at: 0, p1: 0, p2: 0, lp: 0 }))
    this.body = tone.map(([f, t, l, r]) => { const w = TAU * f / sr, q = Math.exp(-1 / (t * sr)); return { c: 2 * q * Math.cos(w), d: -q * q, s: Math.sin(w) * 0.012, l, r, a: 0, b: 0 } })
    this.x = f32(); this.env = f32(); this.l = f32(); this.r = f32()
    this.roar = new Jet(sr, ROAR, 51, 2600); this.rumble = new Jet(sr, [[70, 1.1, -3, 1, 0.9], [140, 1, -1, 0.9, 1]], 50, 420); this.fan = new Jet(sr, [[330, 0.8, -2], [900, 0.8, -8, 0.8, 1]], 52, 2600); this.hiss = new Jet(sr, [[6200, 1.5, 0]], 53)
    this.spool = new Reed(sr, [1, 0.1], 0.8, 1); this.lobes = new Reed(sr, [1, 0.5, -0.42, 0.2, 0.12, -0.08], 0.9, 1); this.fluid = new Reed(sr, [1, 0.32, 0.14], 1, 0.85)
    this.hunt = new Drift(sr, 0.7, 54); this.rough = new Drift(sr, 0.05, 55); this.other = new Drift(sr, 1.1, 56)
  }
  take(clip) {
    for (const x of this.list) if (x.clip === clip.clip) { this.takes.add(clip, x); this.lack.delete(x.clip) }
    for (const x of this.aux) if (x.clip === clip.clip) { x.takes = new Takes(this.sr, 2, 71); x.takes.add(clip, x); x.into = +!this.ready }
    if (!this.ready) this.into = +(this.list.length > 0 && !this.lack.size)
  }
  set({ rpm, load, gear, pump, seat }) {
    const { goal } = this
    if (Number.isFinite(rpm)) goal.rpm = clamp(rpm)
    if (Number.isFinite(load)) goal.load = clamp(load)
    if (Number.isFinite(gear)) goal.gear = gear
    if (Number.isFinite(pump)) goal.pump = pump
    if (Number.isFinite(seat)) goal.seat = seat
    if (!this.ready) { this.ready = true; this.rpm = goal.rpm; this.load = this.fuel = this.boost = goal.load; this.out = +(goal.seat === 2) }
  }
  // gain、auxGain：坐在哪裡聽到的大小（引擎、發電引擎各一個比例）
  add(L, R, n, gain = 1, auxGain = 1) {
    if (!this.ready) return
    const { sr, goal, takes, a, b, m, w, tail, aux } = this, dt = n / sr
    const from = this.rpm; this.rpm += (goal.rpm - from) * ease(dt, 0.1)
    const had = Math.sqrt(this.load); this.load += (goal.load - this.load) * ease(dt, 0.12)
    // 剛咬上負載那一下最重：轉速爬不上去、聲音悶住，增壓跟上來才吼。DR1000 起步卡了將近半秒，林鐵那台掉了 7%，一秒多才回來；接上直聯後轉速跟著車輪走，不會掉
    this.sag = Math.min(0.14, this.sag + Math.max(0, Math.sqrt(this.load) - had) * (0.5 - 0.35 * this.rpm) - this.sag * ease(dt, 0.45))
    this.fuel += (this.load - this.fuel) * ease(dt, 0.12)
    this.boost += (this.fuel * (0.35 + 0.65 * this.rpm) - this.boost) * ease(dt, this.whine ? (this.fuel > this.boost ? 1.1 : 0.7) : 0.25)
    this.out += (+(goal.seat === 2) - this.out) * ease(dt, 0.05)
    const { rpm, fuel, boost, out, wall } = this, push = this.whine ? 0.35 * fuel + 0.65 * Math.min(1, boost / (0.35 + 0.65 * rpm)) : 0.7 * fuel + 0.3 * boost, hunt = this.hunt.next(), speed = mix(this.idle, this.max, rpm) * (goal.gear === 2 ? 1 : 1 - this.sag)

    a.fill(0); b.fill(0)
    if (this.list.length && !this.lack.size) this.into = Math.min(1, this.into + dt / 0.5)
    // 離最近的錄音差超過兩成，就慢慢補進合成的，不然像快轉的錄音帶。只有低音的那幾支，小喇叭聽不到，另外補一點合成的轟聲；車廂裡錄的，轟聲在滾動那一層，坐到車外才補
    this.far += (takes.miss - this.far) * ease(dt, 0.15)
    const own = this.into ? Math.sin(this.into * HP) * Math.cos(clamp((this.far - 0.2) / 0.4) * HP) : 0, fake = Math.sqrt(1 - own * own), roar = Math.max(fake, 0.7 * this.into * takes.dull * (wall ? 1 : out))
    if (this.into) {
      this.run += ((rpm - from) * (this.max - this.idle) / dt / speed - this.run) * ease(dt, 0.12)
      this.trend = Math.abs(this.run) > (this.trend ? 0.06 : 0.12) ? this.run : 0
      m.fill(0); takes.play(m, n, speed * (1 + 0.003 * hunt), fuel, this.trend, goal.rpm < 0.03 && rpm < 0.1 && this.press ? 1 + !!goal.pump : 0); this.pumping = takes.pumping
      // 負載跟錄音那時候不同：低音差一點點，兩百五十赫以上差很多
      const deep = dB(3 * (fuel - takes.load)) * own, high = dB(clamp(11 * (push - takes.load), -12, 10) - 45 * this.sag + 6 * out * takes.dull) * own, d0 = (deep - this.g0) / n || 0, d1 = (high - this.g1) / n || 0
      let { low, at, g0 = deep, g1 = high } = this
      for (let i = 0; i < n; i++) {
        low += this.k1 * (m[i] - low); const h = (m[i] - low) * (g1 += d1), y = low * (g0 += d0) + h, side = 0.35 * tail[at]   // 高頻左右各走各的，低頻兩耳一樣
        tail[at] = h; if (++at === tail.length) at = 0
        a[i] = y + side; b[i] = y - side
      }
      Object.assign(this, { low, at, g0: deep, g1: high })
    }
    if (roar > 1e-3 || this.was > 1e-3) this.fire(a, b, n, speed / 60 * (1 + (0.002 + 0.0115 * (1 - rpm)) * hunt), push, fake, this.was = roar > 1e-3 ? roar : 0)
    if (wall) {   // 引擎在隔壁的機器間：隔著一道牆，越高的聲音過來越少
      const { k2, k3 } = this, dry = out
      for (let i = 0; i < n; i++) { w[0] += k2 * (a[i] - w[0]); w[1] += k3 * (w[0] - w[1]); w[2] += k2 * (b[i] - w[2]); w[3] += k3 * (w[2] - w[3]); a[i] = mix(w[1], a[i], dry); b[i] = mix(w[3], b[i], dry) }
    }
    for (let i = 0; i < n; i++) { L[i] += a[i] * gain; R[i] += b[i] * gain }
    for (const x of aux) if (x.takes) {
      x.into = Math.min(1, x.into + dt / 0.5); const g = Math.sin(x.into * HP) * auxGain
      m.fill(0); x.takes.play(m, n, x.takes.runs[0].rpm * (1 + 0.0012 * this.other.next()), 1, 0)
      for (let i = 0; i < n; i++) { L[i] += m[i] * g; R[i] += m[i] * g }
    }
  }
  // 合成的引擎。amp：要多少（其餘是錄音）；roar：轟聲要多少
  fire(L, R, n, rps, push, amp, roar) {
    const { sr, goal, cyl, lop, when, lot, dice, x, env, l, r, pipe, rpm, fuel, boost } = this, dt = n / sr, calm = 1 - rpm, full = this.full * amp
    const low = full * dB(-4.5 - 3 * (1 - fuel) - 3 * calm), high = this.full * roar * dB(-2 - 11 * (1 - push) - 5 * calm - 45 * this.sag)
    // 逐缸點火
    const step = rps / this.rev / sr * cyl, t = 0.022 / rps, k1 = Math.exp(-1 / (t * sr)), k2 = 1 - Math.exp(-1 / (t * sr * 0.2)), fade = Math.exp(-1 / (0.0032 * sr)), uneven = 0.08 + 0.04 * calm, lump = 0.35 + 0.65 * calm   // 轉得越快各缸越齊
    const gate = 1 / (0.0032 * sr * step), depth = 0.07 + 0.1 * fuel, soft = 1 - Math.exp(-TAU * 700 / sr), leak = 1 - TAU * 22 / sr
    let { c, k, hot, lp, dc, last } = this, next = k + (k & 1 ? lop : -lop) + when[k] * lump
    const A = pipe[0], B = pipe[1]
    for (let i = 0; i < n; i++) {
      c += step; hot *= fade
      if (c >= next) {
        const kick = (1 + (lot[k] - 1) * lump) * (1 + uneven * dice.next()), side = k & 1 && cyl > 6 ? B : A   // V 型兩排汽缸各走一支排氣管
        side.p1 += kick; hot += kick
        if (++k === cyl) { k = 0; c -= cyl }
        next = k + (k & 1 ? lop : -lop) + when[k] * lump
      }
      env[i] = 1 - depth + depth * hot * gate
      A.p1 *= k1; A.p2 += k2 * (A.p1 - A.p2); B.p1 *= k1; B.p2 += k2 * (B.p1 - B.p2)
      // 排氣管：開口端反射回來是反相，低頻留得多
      A.lp += 0.16 * (A.line[A.at] - A.lp); B.lp += 0.16 * (B.line[B.at] - B.lp)
      const u = A.p2 - 0.42 * A.lp, v = B.p2 - 0.42 * B.lp
      A.line[A.at] = u; B.line[B.at] = v
      if (++A.at === A.line.length) A.at = 0
      if (++B.at === B.line.length) B.at = 0
      lp += soft * (u + v - lp); dc = leak * (dc + lp - last); last = lp
      x[i] = dc
    }
    this.c = c; this.k = k; this.hot = hot; this.lp = lp; this.dc = dc; this.last = last
    l.fill(0); r.fill(0)
    for (let j = 0; j < this.body.length; j++) {
      const m = this.body[j], { c, d, s } = m
      let { a, b } = m
      for (let i = 0; i < n; i++) { const y = c * a + d * b + s * x[i]; b = a; a = y; l[i] += y * m.l; r[i] += y * m.r }
      m.a = a; m.b = b
    }
    let sum = 0
    for (let i = 0; i < n; i++) { l[i] += 0.12 * x[i]; r[i] += 0.12 * x[i]; sum += l[i] * l[i] + r[i] * r[i] }
    // 掃過車體共振時會忽大忽小，共振只決定音色，音量拉平一半
    this.power += (sum / n / 2 - this.power) * (this.power ? ease(dt, 0.4) : 1)
    const was = this.gain, gain = 0.8 * low / Math.sqrt(this.power + 1e-4), up = (gain - was) / n
    for (let i = 0; i < n; i++) { const g = was + up * i; L[i] += l[i] * g; R[i] += r[i] * g }
    this.gain = gain

    this.roar.add(L, R, n, high * (1 + 0.1 * this.rough.next()), 0.98 + 0.04 * push, env); this.rumble.add(L, R, n, low * 0.57)
    this.fan.add(L, R, n, full * 0.3 * rpm ** 1.5)
    if (this.whine) {
      const spin = 0.3 + 0.7 * boost
      this.spool.add(L, R, n, this.max / 60 * this.whine * spin, full * 0.13 * boost * boost); this.hiss.add(L, R, n, full * 0.09 * boost * boost, 0.7 + 0.3 * spin)
    } else if (this.roots) this.lobes.add(L, R, n, rps * this.roots, full * (0.07 + 0.17 * rpm) * (0.85 + 0.15 * fuel))
    this.fluid.add(L, R, n, rps * 21, goal.gear === 1 ? full * 0.16 * fuel : 0)   // 液體變速機；接上直聯就沒了
  }
}
