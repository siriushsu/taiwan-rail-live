// 播真車錄音。跟合成聲在同一條執行緒裡跑，所以大塊的準備（prepare）先在主執行緒做完再送進來。
import { Noise, clamp, dB, mix } from './voices.js'

const HP = Math.PI / 2
// 查表：[[x, y], …]，兩端外面維持端點值
export function look(table, x) {
  let a = 0, b = table.length - 1
  if (x <= table[0][0]) return table[0][1]
  if (x >= table[b][0]) return table[b][1]
  while (b - a > 1) { const m = (a + b) >> 1; if (table[m][0] <= x) a = m; else b = m }
  return mix(table[a][1], table[b][1], (x - table[a][0]) / (table[b][0] - table[a][0]))
}

// 錄音 → 送進音訊執行緒的一包：16 位元樣本、每 0.1 秒一格的素材音量、車速對照拆成一小段一小段；素材表的其他欄位原樣帶著
const HOP = 0.1
export const SHUT = 3   // 與 trip.js 的關門時間相同

// 較長的關門錄音含警示音，直接從中間放會少響幾聲。解碼時只縮短鎖門前的部分，
// 每 32 ms 找一段波形相近的接上（WSOLA），兩耳用相同接點。保留鎖扣前 180 ms 與整段尾音。
function fitDoor(pcm, sr, start, lock) {
  const step = Math.round(.032 * sr), fade = Math.round(.024 * sr), search = Math.round(.004 * sr)
  const from = Math.round(start * sr), end = from + Math.round((SHUT - .18) * sr), skip = Math.round((lock - SHUT) * sr)
  const ref = pcm[0]
  let last = 0
  for (let at = from + step; at < end; at += step) {
    const tail = at + step >= end, aim = Math.round(skip * (at - from) / (end - from))
    let shift = skip, best = -Infinity
    // 找正規化互相關最高的位置。前段的能量不隨候選接點改變，只需比較後段。
    if (!tail) for (let d = Math.max(last, aim - search); d <= Math.min(skip, aim + search); d++) {
      let dot = 0, power = 1
      for (let i = at; i < at + fade; i += 4) {
        const y = ref[i + d]
        dot += ref[i + last] * y; power += y * y
      }
      const score = dot / Math.sqrt(power)
      if (score > best) { best = score; shift = d }
    }
    for (const x of pcm) {
      for (let i = 0; i < fade; i++) x[at + i] = mix(x[at + i + last], x[at + i + shift], i / fade)
      x.copyWithin(at + fade, at + fade + shift, tail ? x.length : at + step + shift)
    }
    last = shift
  }
}
export function prepare(name, info, channels, sr, skip = 0) {
  const { layer, sec, map = [], level = [], pull = 0 } = info
  let { hits = layer === 'pass' ? [[0, sec]] : [], lock = 0 } = info
  if (channels[1] && same(channels[0], channels[1])) channels = [channels[0]]
  const ring = layer === 'room', len = Math.min(channels[0].length - skip, ring ? Math.round(sec * sr) : Infinity), pcm = channels.map(x => lowCut(x, skip, len, ring, sr))
  // 兩段式車門檔是開門、關門各一段；已經把蜂鳴與鎖扣分開的短錄音照原時序放。
  if (lock > SHUT && hits.length === 2) {
    const [start, duration] = hits[1]
    fitDoor(pcm, sr, start, lock)
    hits = [hits[0], [start, duration - (lock - SHUT)]]
    lock = SHUT
  }
  const n = Math.floor(len / sr / HOP), power = new Float64Array(n), env = new Float32Array(n), step = Math.floor(sr * HOP)
  for (let k = 0; k < n; k++) for (const x of pcm) for (let i = k * step; i < (k + 1) * step; i++) power[k] += x[i] * x[i] / step / pcm.length / 2 ** 30
  // 前後一秒的中位數：慢慢的大小聲攤平，碰撞與咯吱留著
  for (let k = 0; k < n; k++) { const near = power.slice(Math.max(0, k - 10), k + 11).sort(); env[k] = Math.sqrt(near[near.length >> 1]) + 1e-6 }
  const end = ring ? len / sr : n * HOP - 0.05, runs = (map.length ? map : [[[0, 0], [end, 0]]]).flatMap(run => run.slice(1).map(([t, v], i) => [run[i][0], Math.min(t, end), run[i][1], v])).filter(([a, b]) => b > a)
  return { ...info, clip: name, ring, sr, l: pcm[0], r: pcm[1] || null, env, runs, level, pull, lock, hits: hits.map(([from, len]) => [from, len, ...peak(pcm, from * sr | 0, len * sr | 0, sr)]) }
}
// 這一聲最大的樣本多大、敲到的那一瞬間在第幾秒
function peak(pcm, from, n, sr) {
  let top = 1, at = 0
  for (const x of pcm) for (let i = from; i < from + n; i++) if (Math.abs(x[i]) > top) top = Math.abs(x[i])
  while (at < n && !pcm.some(x => Math.abs(x[from + at]) > top / 2)) at++
  return [top / 32768, at / sr]
}
// 左右差不到兩成的當單聲道：省一半記憶體，也才會另外做出寬度
function same(x, y) { let d = 0, e = 0; for (let i = 0; i < x.length; i += 7) { d += (x[i] - y[i]) ** 2; e += x[i] ** 2 } return d < 0.04 * e }
// 26 Hz 以下喇叭放不出來，只會吃掉音量的餘裕。ring：頭尾相接的素材，濾波器先跑過結尾，後面再多接一小截開頭
function lowCut(x, skip, len, ring, sr) {
  const out = new Int16Array(len + (ring ? 512 : 0))
  const w = 2 * Math.PI * 26 / sr, c = Math.cos(w), s = Math.sin(w) * 0.7071, k = 1 / (1 + s), g = (1 + c) / 2 * k, a1 = -2 * c * k, a2 = (1 - s) * k
  let p = 0, q = 0
  for (let i = ring ? -8000 : 0; i < len; i++) { const s = x[skip + (i < 0 ? i + len : i)], y = g * s + p; p = -2 * g * s - a1 * y + q; q = g * s - a2 * y; if (i >= 0) out[i] = clamp(Math.round(y * 32767), -32768, 32767) }
  if (ring) out.copyWithin(len, 0, 512)
  return out
}

// 在 at 位置以倍率 rate 讀 n 個樣本，音量由 g0 走到 g1，加進 out
export function put(out, x, at, rate, n, g0, g1) {
  const d = (g1 - g0) / n, top = x.length - 3
  let g = g0
  for (let i = 0; i < n; i++, at += rate, g += d) {
    const c = at < 1 ? 1 : at > top ? top : at | 0, f = at - c
    if (f < 0 || f > 1) continue
    const p = x[c - 1], q = x[c], r = x[c + 1], s = x[c + 2]
    out[i] += g * (q + 0.5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))))
  }
}

// 好幾支素材的音量表併成一張：重疊的車速取平均，離自己的邊緣越近越讓給別支，換素材時音量才不會跳一階
function blend(tables) {
  if (tables.length < 2) return tables[0] || []
  return [...new Set(tables.flatMap(t => t.map(p => p[0])))].sort((a, b) => a - b).map(v => {
    let sum = 0, all = 0
    for (const t of tables) { const near = Math.min(v - t[0][0], t[t.length - 1][0] - v); if (near >= 0) { sum += (near + 0.1) * look(t, v); all += near + 0.1 } }
    return [v, sum / all]
  })
}

// 滾動底噪與車內：一粒一粒交疊著播，每粒挑錄音裡車速最接近的地方。
// 車速穩的時候一粒可以長到三秒多（切太碎，嗡聲會抖、同一塊也更常回來）；車速跑開了就提早換
const way = a => a > 0.15 ? 1 : a < -0.15 ? -1 : 0, PAIR = ['now', 'next']
const SLOW = 3   // 算倍率時兩邊各加這麼多：慢慢滑的時候，車內固定音高的嗡聲不能跟著車速走音
export class Bed {
  // from：[{ clip, gain, rate, level }]，好幾支素材合成一張車速對照。rate：查素材時車速乘的倍數。level：不照素材的音量表，寫一個數字或另一張 [[車速, dB], …]
  // 沒有車速對照的素材音高不變，只照 level 那張表變大小；不要跟有車速對照的放在同一組
  // tight：音高緊跟車速（齒輪的線）
  constructor(sr, from, seed = 1, tight = false) {
    this.sr = sr; this.dice = new Noise(seed); this.amp = 0; this.tight = tight
    this.runs = from.flatMap(({ clip, gain = 0, rate = 1 }) => clip.runs.map(([a, b, v0, v1]) => ({ clip, trim: dB(gain) / 32768, a, b, v0: v0 / rate, v1: v1 / rate, way: way((v1 - v0) / (b - a)) })))
    this.top = Math.max(...this.runs.map(r => Math.max(r.v0, r.v1))); this.low = Math.min(...this.runs.map(r => Math.min(r.v0, r.v1)))
    this.level = blend(from.map(({ clip, gain = 0, rate = 1, level = clip.level }) => (typeof level === 'number' ? [Math.min(...clip.runs.map(r => Math.min(r[2], r[3]))), Math.max(...clip.runs.map(r => Math.max(r[2], r[3])))].map(v => [v, level]) : level).map(([v, x]) => [v / rate, x + gain])).filter(t => t.length))
    // 音量表寫到哪、錄音錄到哪，取比較寬的；再外面照 30·log10 推
    const speeds = [...(this.top ? [this.low, this.top] : []), ...this.level.map(p => p[0])]
    this.from = speeds.length ? Math.min(...speeds) : 0; this.to = speeds.length ? Math.max(...speeds) : 0
    this.p = new Float64Array(this.runs.length); this.q = new Float64Array(this.runs.length)
    const lane = (side, at = 0) => ({ side, now: { on: false, at }, next: { on: false, at: 0 }, x: 0, fade: 1, past: new Float64Array(6).fill(-99), n: 0 })
    const [{ clip }] = from
    this.mono = !from.every(f => f.clip.r); this.ring = clip.ring && from.length === 1
    // 單聲道素材播兩份，位置不同才有寬度。停著時的車內只有幾秒長：兩份疊著播、第二份左右對調，才聽不出一直繞圈
    this.lanes = this.mono ? [lane(-1), lane(1)] : this.ring ? [lane(0), lane(0, clip.runs[0][1] / 2)] : [lane(0)]
    this.x = new Float32Array(128); this.y = new Float32Array(128); this.lx = this.ly = 0; this.k = 1 - Math.exp(-2 * Math.PI * 280 / sr)
  }
  rand() { return this.dice.next() * 0.5 + 0.5 }

  // 跟車速 v 差不到 w 倍的地方總共有幾秒，各段的起迄記在 p、q。only：只算加速（1）、等速（0）或減速（-1）中的
  near(v, w, only) {
    const lo = v * (1 - w) - 0.15, hi = v * (1 + w) + 0.15, { p, q, runs } = this
    let sum = 0
    for (let i = 0; i < runs.length; i++) {
      const { a, b, v0, v1 } = runs[i]
      let s = 0, e = 1
      if (Math.max(v0, v1) < lo || Math.min(v0, v1) > hi || only !== undefined && runs[i].way !== only) e = 0
      else if (Math.abs(v1 - v0) > 1e-3) { s = clamp((lo - v0) / (v1 - v0)); e = clamp((hi - v0) / (v1 - v0)); if (s > e) { const t = s; s = e; e = t } }
      p[i] = mix(a, b, s); q[i] = mix(a, b, e); sum += q[i] - p[i]
    }
    return sum
  }
  // 挑一個開頭：先找車子狀況一樣的（煞車時底下的聲音跟加速時不同），沒有才全部一起找。範圍由窄放寬，避開剛播過的地方
  start(g, lane, v, only) {
    const { p, q, runs } = this
    g.on = true; g.stay = 1.4 + 2 * this.rand(); g.age = 0; g.run = 0
    if (this.ring) {   // 跳到環的對面去
      for (let k = 0; k < 10; k++) { g.at = (lane.now.at + (0.3 + 0.4 * this.rand()) * runs[0].b) % runs[0].b; if (!this.close(g, 0.35)) return }
      return
    }
    let w = 0.05, sum = this.near(v, w, only)
    while (sum < 1.2 && w < 0.12) sum = this.near(v, w *= 1.5, only)
    if (sum < 1.2) { sum = this.near(v, w = 0.04); while (sum < 2.5 && w < 0.2) sum = this.near(v, w *= 1.5) }
    for (let k = 0; k < 24; k++) {
      let x = this.rand() * sum, i = 0
      while (i < runs.length - 1 && x >= q[i] - p[i]) x -= q[i++] - p[i - 1]
      g.at = Math.min(p[i] + x, q[i]); g.run = i
      if (sum <= 0.05) this.edge(g, v)
      let far = true
      for (const t of lane.past) if (Math.abs(t - g.at - g.run * 1000) < (k < 6 ? 1.5 : 0.3)) far = false
      // 後面至少留一秒多可以播
      const end = this.end(g.run)
      if (end - g.at < 1.2) { g.at = end - 1.2 - this.rand(); while (g.at < runs[g.run].a && g.run && this.joined(g.run - 1)) g.run--; g.at = Math.max(g.at, runs[g.run].a) }
      if ((far || k > 9) && !this.close(g, k < 14 ? 0.35 : 0.1)) break
    }
    lane.past[lane.n++ % 6] = g.at + g.run * 1000
  }
  // 錄音沒有這個車速：從最接近的那一端開始
  edge(g, v) {
    let miss = 9e9
    this.runs.forEach(({ a, b, v0, v1 }, i) => {
      for (let end = 0; end < 2; end++) { const far = Math.abs((end ? v1 : v0) - v); if (far < miss) { miss = far; g.at = clamp((end ? b : a) + 0.5 * this.dice.next(), a, b); g.run = i } }
    })
  }
  // 離正在播的哪一粒不到 gap 秒：兩份幾乎一樣的聲音差幾毫秒疊起來會互相抵消，像隔著水管
  close(g, gap) {
    const { runs, ring } = this
    for (const lane of this.lanes) for (const k of PAIR) {
      const o = lane[k], d = Math.abs(o.at - g.at)
      if (o.on && o !== g && runs[o.run].clip === runs[g.run].clip && Math.min(d, ring ? runs[0].b - d : 9) < gap) return true
    }
    return false
  }
  speed(g) { const { a, b, v0, v1 } = this.runs[g.run]; return mix(v0, v1, clamp((g.at - a) / (b - a))) }

  // 這個車速該有多大聲（比例）；素材沒有 level 就照錄音原本的。表上沒有的車速照 30·log10 往外推
  loud(v) { const near = clamp(v, this.from, this.to); return this.level.length ? dB(look(this.level, near) + (this.to ? 30 * Math.log10(Math.max(v, 0.1) / Math.max(near, 0.1)) : 0)) : 0 }
  // 比表上最低的車速還慢時，這一層剩多少（功率），其餘交給合成的
  cover(v) { return this.from > 1 ? clamp((v / this.from - 0.6) / 0.35) : 1 }
  // 離 v 最近、真的有錄到的車速。差不到一成就當作有錄到；差更多就停在邊上放，不然會一直以為下一粒更像而不停地換
  nearest(v) {
    let best = v, miss = 9e9
    for (const { v0, v1 } of this.runs) { const x = clamp(v, Math.min(v0, v1), Math.max(v0, v1)), far = Math.abs(x - v); if (far < miss) { miss = far; best = x; if (!far) break } }
    return miss < 0.1 * v ? clamp(v, this.low, this.top) : best
  }

  // acc：現在的加速度
  add(L, R, n, v, amp, acc = 0) {
    const { top } = this, only = way(acc), flat = this.level.length > 0, from = this.amp, near = this.nearest(v)
    this.amp = amp = flat ? amp * this.loud(v) : amp
    if (from < 1e-7 && amp < 1e-7) return
    const { mono, ring, lanes } = this, share = !mono && ring ? Math.SQRT1_2 : 1, a = from * share, b = amp * share
    if (mono) { this.x.fill(0); this.y.fill(0) }
    for (let i = 0; i < lanes.length; i++) {
      const lane = lanes[i], { now, next } = lane, swap = !mono && i, l = mono ? this.x : swap ? R : L, r = mono ? this.y : swap ? L : R
      if (!now.on) this.start(now, lane, near, only)
      const rate = (near + SLOW) / (this.speed(now) + SLOW), left = ring ? 9 : this.end(now.run) - now.at
      if (!next.on && (now.age > now.stay || left < 0.5 || top && (rate > 1.12 || rate < 0.89) && now.age > 0.15)) {
        this.start(next, lane, near, only); lane.x = 0; lane.fade = clamp(left - 0.05, 0.05, now.age > now.stay ? 0.6 : 0.2)
      }
      const x = next.on ? Math.min(1, lane.x + n / this.sr / lane.fade) : 0
      this.grain(lane.side, now, l, r, n, v, flat, a * Math.cos(lane.x * HP), b * Math.cos(x * HP))
      if (next.on) this.grain(lane.side, next, l, r, n, v, flat, a * Math.sin(lane.x * HP), b * Math.sin(x * HP))
      lane.x = x
      if (x >= 1) { now.on = false; lane.now = next; lane.next = now; lane.x = 0 }
    }
    if (!mono) return
    const l = this.x, r = this.y
    let { lx, ly, k } = this   // 低頻兩耳要一樣，只有高頻各走各的
    for (let i = 0; i < n; i++) { lx += k * (l[i] - lx); ly += k * (r[i] - ly); L[i] += l[i]; R[i] += r[i] - ly + lx }
    this.lx = lx; this.ly = ly
  }
  grain(side, g, L, R, n, v, flat, a, b) {
    const { clip, trim } = this.runs[g.run], k = flat ? 1 / 32768 / clip.env[Math.min(clip.env.length - 1, g.at / HOP | 0)] : trim
    let rate = this.tight ? v / this.speed(g) : this.top ? clamp((v + SLOW) / (this.speed(g) + SLOW), 0.78, 1.28) : 1
    if (!this.tight) rate = rate > 1 ? Math.max(1, rate / 1.05) : Math.min(1, rate / 0.95)   // 差 5% 以內照原速，車內的嗡聲才不會跟著走音
    rate *= clip.sr / this.sr
    if (side <= 0) put(L, clip.l, g.at * clip.sr, rate, n, a * k, b * k)
    if (side >= 0) put(R, clip.r || clip.l, g.at * clip.sr, rate, n, a * k, b * k)
    g.at += n * rate / clip.sr; g.age += n / this.sr
    if (this.ring) { if (g.at >= this.runs[0].b) g.at -= this.runs[0].b } else while (g.at > this.runs[g.run].b && this.joined(g.run)) g.run++
  }
  joined(i) { const r = this.runs[i], s = this.runs[i + 1]; return !!s && s.clip === r.clip && s.a <= r.b }
  end(i) { while (this.joined(i)) i++; return this.runs[i].b }
}

// 馬達：照車速找到錄音裡的位置，用原本的速度播，差太多才跳。跳的時候在前後 15 毫秒裡找波形最像的地方接
export class Track {
  constructor(sr, clip, { gain = 0 } = {}) {
    Object.assign(this, { sr, clip, trim: dB(gain) / 32768, live: false, at: 0, k: -1, amp: 0, jumps: 0 })
    this.X = Math.round(0.0213 * clip.sr); this.a = new Float32Array(this.X); this.b = new Float32Array(this.X)
    this.low = Array.from({ length: 4 }, () => new Float32Array(this.X))
    const v = clip.runs.flatMap(r => [r[2], r[3]])
    this.min = Math.min(...v); this.max = Math.max(...v)
  }
  // 車速 v 在錄音的第幾秒（goal）、那裡的加速度（slope）、還差多少車速（miss）
  find(v) {
    this.miss = 9e9
    for (const [a, b, v0, v1] of this.clip.runs) {
      if (v0 === v1) continue
      const k = clamp((v - v0) / (v1 - v0)), miss = Math.abs(mix(v0, v1, k) - v)
      if (miss < this.miss) { this.miss = miss; this.goal = mix(a, b, k); this.slope = (v1 - v0) / (b - a) }
    }
  }
  // 先 find(v) 再呼叫
  add(L, R, n, amp, tol = 0.22) {
    const from = this.amp; this.amp = amp *= this.trim
    if (from < 1e-9 && amp < 1e-9) { this.live = false; return }
    const { clip, X, goal } = this, rate = clip.sr / this.sr
    if (!this.live) { this.live = true; this.k = -1; this.at = Math.round(goal * clip.sr) } else if (this.k < 0) {
      const end = this.at > clip.l.length - 3 * X   // 播到檔尾：退回一小段再播，不停在原地
      if (end || Math.abs(this.at / clip.sr - goal) > tol) this.jump(end ? goal - 2 * tol : goal, tol)
    }
    const { l } = clip, r = clip.r || l, d = (amp - from) / n
    if (this.k < 0) { put(L, l, this.at, rate, n, from, amp); put(R, r, this.at, rate, n, from, amp); this.at = Math.min(this.at + n * rate, l.length - 2 * X) } else {
      let g = from, { k } = this
      for (let i = 0; i < n; i++, g += d, k += rate) {
        const c = k | 0, f = k - c
        if (c < X - 1) { L[i] += g * mix(this.a[c], this.a[c + 1], f); R[i] += g * mix(this.b[c], this.b[c + 1], f) } else {
          const at = this.at + k - X + 1, e = at | 0, h = at - e
          L[i] += g * mix(l[e], l[e + 1], h); R[i] += g * mix(r[e], r[e + 1], h)
        }
      }
      if (k >= X - 1) { this.at += k - X + 1; k = -1 }
      this.k = k
    }
  }
  jump(goal, tol) {
    const { X, clip } = this, { l } = clip, r = clip.r || l, sr = clip.sr, co = Math.round(this.at), reach = Math.round(sr * 0.0146), top = l.length - 3 * X
    const to = Math.round((goal + Math.sign(goal - this.at / sr) * 0.6 * tol) * sr), lo = clamp(to - reach, 100, top), hi = clamp(to + reach, 100, top)
    let best = -Infinity, cn = lo
    for (let step = 8; step >= 1; step >>= 3) {   // 先粗找再細找
      const a = step === 8 ? lo : Math.max(lo, cn - 8), b = step === 8 ? hi : Math.min(hi, cn + 8), hop = step === 8 ? 8 : 3
      best = -Infinity
      for (let k = a; k <= b; k += step) {
        let dot = 0, pow = 1
        for (let i = 0; i < X; i += hop) { const v = l[k + i] + r[k + i]; dot += v * (l[co + i] + r[co + i]); pow += v * v }
        const s = dot / Math.sqrt(pow); if (s > best) { best = s; cn = k }
      }
    }
    // 高低頻各自看有多像，補回交疊時少掉的音量
    const [ul, ur, vl, vr] = this.low; this.pass(ul, l, co); this.pass(ur, r, co); this.pass(vl, l, cn); this.pass(vr, r, cn)
    let d0 = 0, u0 = 1, v0 = 1, d1 = 0, u1 = 1, v1 = 1
    for (let i = 0; i < X; i += 2) {
      const a = ul[i], b = vl[i], c = ur[i], d = vr[i], f = l[co + i] - a, g = l[cn + i] - b, h = r[co + i] - c, j = r[cn + i] - d
      d0 += a * b + c * d; u0 += a * a + c * c; v0 += b * b + d * d; d1 += f * g + h * j; u1 += f * f + h * h; v1 += g * g + j * j
    }
    const q0 = clamp(d0 / Math.sqrt(u0 * v0), -0.5, 1), q1 = clamp(d1 / Math.sqrt(u1 * v1), -0.5, 1)
    for (let i = 0; i < X; i++) {
      const a = Math.sin(i / (X - 1) * HP) ** 2, b = 1 - a, w = a * a + b * b, n0 = 1 / Math.sqrt(w + 2 * q0 * a * b), n1 = 1 / Math.sqrt(w + 2 * q1 * a * b)
      this.a[i] = (ul[i] * b + vl[i] * a) * n0 + ((l[co + i] - ul[i]) * b + (l[cn + i] - vl[i]) * a) * n1
      this.b[i] = (ur[i] * b + vr[i] * a) * n0 + ((r[co + i] - ur[i]) * b + (r[cn + i] - vr[i]) * a) * n1
    }
    this.at = cn + X - 1; this.k = 0; this.jumps++
  }
  pass(out, x, at) {
    const A = 1 - Math.exp(-2 * Math.PI * 650 / this.clip.sr)
    let u = x[Math.max(0, at - 96)], v = u
    for (let i = -96; i < this.X; i++) { u += A * (x[Math.max(0, at + i)] - u); v += A * (u - v); if (i >= 0) out[i] = v }
  }
}

// 單發：開關門、接縫這類。level 是整組的音量，隨時可以改；每一聲的 amp 也可以邊播邊改；flip 左右對調，左右再各乘 left、right
export class Shots {
  constructor(sr, count = 5) { this.sr = sr; this.level = 1; this.list = Array.from({ length: count }, () => ({ clip: null, at: 0, end: 0, t: 0, wait: 0, amp: 0, was: 0, rise: 0.006, fade: 0.01, rate: 1, flip: false, left: 1, right: 1 })) }
  play(clip, hit = 0, gain = 0, delay = 0, tail = 0.04, rate = 1) {
    const [from, len] = clip.hits[hit % clip.hits.length], late = Math.max(0, -delay)   // delay 是負的：前面跳過這麼多秒
    let v = this.list[0]
    for (const q of this.list) { if (!q.clip) { v = q; break } if (q.end - q.at < v.end - v.at) v = q }
    v.clip = clip; v.at = Math.min(from + late * rate, from + len); v.end = from + len; v.t = v.was = 0; v.wait = delay; v.amp = dB(gain) / 32768; v.rise = 0.006; v.fade = tail; v.rate = rate; v.flip = false; v.left = v.right = 1
    return v
  }
  // 敲擊：最大的樣本是 amp，delay 秒後敲到
  knock(clip, hit, amp, delay) {
    const [, , top, at] = clip.hits[hit]
    this.play(clip, hit, 20 * Math.log10(amp / top), delay - at + 0.012, 0.05)
  }
  cut() {
    for (const v of this.list) if (v.clip) {
      if (v.wait > 0) v.clip = null   // 車門重開，還沒響的鎖扣就不要再響
      else v.end = Math.min(v.end, v.at + (v.fade = 0.12))
    }
  }
  get busy() { return this.list.some(v => v.clip) }
  get heard() { return this.list.some(v => v.clip && v.wait <= 0) }   // 還在等時間到的不算
  add(L, R, n) {
    const dt = n / this.sr
    for (const v of this.list) {
      const { clip } = v
      if (!clip || (v.wait -= dt) > 0) continue
      const { at, was, left, right } = v, rate = clip.sr / this.sr * v.rate, l = v.flip && clip.r || clip.l, r = v.flip ? clip.l : clip.r || clip.l
      v.at += dt * v.rate; v.t += dt
      const g = v.was = v.amp * this.level * Math.min(1, v.t / v.rise, Math.max(0, v.end - v.at) / v.fade)
      put(L, l, at * clip.sr, rate, n, was * left, g * left); put(R, r, at * clip.sr, rate, n, was * right, g * right)
      if (v.at >= v.end) v.clip = null
    }
  }
}
