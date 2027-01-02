// 駕駛室裡聽到的全部聲音。主執行緒每格丟一包數字進來，中間值由這裡補，所以畫面掉格聲音也不會斷。
// 真車錄音（sampler.js）為底，合成補上會變的部分；素材沒下載完、或這款車沒有素材，就整個用合成的。
import { Band, Motors, Noise, Ripple, Struck, Tone, Whirr, Wide, clamp, dB, mix } from './voices.js'
import { Air, Clicks, Compressor, Signals } from './parts.js'
import { Engine } from './diesel.js'
import { Steam } from './steam.js'
import { Bell, Gate, Horn } from './horn.js'
import { Reply } from './reply.js'
import { Bed, Shots, Track, SHUT } from './sampler.js'
import { Body, Place, Portal } from './body.js'

const N = 128, HP = Math.PI / 2
// 各數字跟上目標的時間常數（秒）
const SLEW = {
  v: 0.05, w: 0.05, a: 0.25, pull: 0.06, effort: 0.06, curve: 0.4, bridge: 0.3, left: 0.5, right: 0.5, open: 0.5,
  rain: 0.8, wet: 0.8, slip: 0.08, slide: 0.08, sand: 0.1, skid: 0.06, duck: 0.12, gain: 0.025, around: 0.025, salon: 0.05, outside: 0.05,
}
const ALARM = [null, 'warn', 'vigil', 'atp'], CHIME = { limit: 'limit', signal: 'limit', overspeed: 'warn', stagger: 'warn', tumble: 'violation', violation: 'violation' }

// 合成的滾動聲：[Hz, Q, 比總音量低幾 dB, 隨車速變大的次方, 每公尺幾週]。有最後一欄的，音高跟著車速走。
// tunnel 由三段捷運錄音擬合，open 由台鐵明線、rubber 由文湖線高架的錄音擬合；總音量 roll 是極速時的
const ROLL = {
  tunnel: [[125, 1.2, -8.1, 2.1], [250, 1.2, -12.6, 1.3], [430, 1.4, -5.7, 1.5], [900, 1.2, -19, 0.5], [900, 2.2, -2.9, 2.1, 41]],
  open: [[90, 0.9, -4.8, 0.8], [165, 1.6, -5.1, 2.3], [440, 2.4, -4.6, 2.4], [2400, 0.8, -17.6, 0.9]],
  rubber: [[63, 1, -0.2, 1.6], [250, 1.2, -14.6, 0.8], [420, 1.6, -18.1, 0.4]],
}
// 停著時的車內：空調與機器，比例由捷運與台鐵停著的錄音擬合
const FAN = [[60, 1.2, -5], [130, 1.6, -4.2], [300, 0.9, -7], [2600, 0.8, -10.2]]
const TOP = 1700   // 滾動、風、空調隔著車體，這個頻率以上先弱掉

// 坐在哪裡聽，各層加減幾 dB，沒寫的是 0。機車牽引的列車，車廂離機車遠，只剩滾動、接縫與自己那一節的氣軔
const LAYERS = ['roll', 'motor', 'engine', 'aux', 'steam', 'air', 'gears', 'room', 'horn', 'joint', 'wind', 'squeal', 'rub']
const SALON = { motor: -2, gears: -12, horn: -8 }, TRAILER = { motor: -20, engine: -18, aux: -18, steam: -18, air: -8, gears: -24, horn: -12, squeal: -20 }
const ONE = { doorOpen: 0, doorClose: 0, beep: 0, screen: 0, pass: 0 }   // 單發的設定沒寫 hit 時播第 0 聲；其他種類是每一聲都用，隨機挑
const OUTSIDE = { roll: 1, motor: 3, engine: 1, aux: 1, steam: 1, air: 4, gears: -6, room: -99, horn: 1, joint: 4 }

// 靠月台的那一側較響。立體聲錄音先把較響的聲道換到同側，單聲道也聽得出方向。
function panDoor(voice, side, lean = 0) {
  voice.flip = lean * side < 0
  voice.left = side < 0 ? 1.12 : side > 0 ? .8 : 1
  voice.right = side > 0 ? 1.12 : side < 0 ? .8 : 1
}

export class Synth {
  constructor(sr, profile) {
    const p = this.p = profile
    Object.assign(this, { sr, age: 9, fresh: true, at: 0, marks: [], gear: 0, jolt: 0, tap: 0, ring: 0, trot: 0, turn: 0, drift: 1, driftTo: 1, chirp: 0, chirpTo: 0, span: 0, alarm: 0, bite: 0, rolling: false, dcL: 0, dcR: 0, inL: 0, inR: 0, gain: 0, lag: 0, dip: 0, sag: 0, bored: 0, out: 0, alone: 1, solo: 1, sing: 0, shoe: null, met: 0, near: 0, edge: 0, nose: 0, real: 0, inside: false, packed: 0, toot: 0, wet: 0, hall: 1, tell: 1, bustle: [0, 0] })
    this.goal = { ...Object.fromEntries(Object.keys(SLEW).map(k => [k, 0])), gain: 1, around: 1, hold: 0, tunnel: 0, ear: 0, hurry: 0, jolt: 0, horn: 0, bell: 0, alarm: 0, contact: 0, pump: 0, gear: 0, rpm: 0, load: 0, chest: 0, cutoff: 0, boiler: 0.8, regulator: 0, cylinder: 0, pipe: 500, main: 850, independent: 0, emergency: 0, seat: +!!p.rider, salon: +!!p.rider, back: 0, tap: -1, meet: 999, meetV: 0, meetLen: 0, meetSide: 1, cross: 999 }
    this.now = { ...this.goal }
    this.k = Object.entries(SLEW).map(([k, t]) => [k, 1 - Math.exp(-N / sr / t)])
    this.dice = new Noise(31); this.n1 = new Noise(1); this.n2 = new Noise(2); this.luck = new Noise(37)
    const at = (seat, more) => LAYERS.map(k => dB(p.seats?.[seat]?.[k] ?? more[k] ?? 0)), cab = at('cab', {}), salon = at('salon', p.heavy ? { room: p.bank?.room ? 0 : -36 - p.fan, ...TRAILER } : SALON), outside = at('outside', OUTSIDE)   // 機車的 fan 是機器間的風扇，車廂裡是客車自己的
    this.seats = LAYERS.map((k, i) => [k, cab[i], salon[i], outside[i]]); this.lv = Object.fromEntries(LAYERS.map(k => [k, 1])); this.was = { ...this.lv }   // 現在各層乘多少、上一塊乘多少
    const buf = () => new Float32Array(N), band = (f, q, l = 1, r = 1) => new Band(sr, f, q, l, r), struck = (...list) => new Struck(sr, list, 48)
    this.a = buf(); this.b = buf()
    // 外面的滾動聲、隔著地板傳進來的機器聲、已經是車裡聽到的機器聲
    this.outL = buf(); this.outR = buf(); this.x = buf(); this.y = buf(); this.u = buf(); this.w = buf()
    this.bedL = buf(); this.bedR = buf(); this.s = buf(); this.t = buf()   // 滾動的錄音；借來暫放的
    this.body = new Body(sr, p.body); this.place = new Place(sr, p.tunnel || 0); this.bore = new Place(sr, p.tunnel || 0); this.portal = new Portal(sr)

    const lay = list => list.map(([f, q, level, grow, per]) => ({ band: new Wide(sr, f, q, TOP), gain: dB(level), grow, per, sway: 0, to: 0 }))
    this.roll = lay(p.rubber ? ROLL.rubber : p.tunnel ? ROLL.tunnel : ROLL.open); this.fan = lay(FAN)
    this.wind = [new Wide(sr, 250, 0.5, 500), new Wide(sr, 1200, 0.6, TOP)]
    this.hum = new Tone(sr, [1, 0.6, 0.35, 0.12, 0.06])
    // 跟著車輪轉的線：[每公尺幾週, 時速 50 全力時幾 dB, 隨車速變大的次方, 不出力時少幾 dB, 噪音佔幾成]
    this.whirr = (p.whirr || [[p.bull / Math.PI / p.wheel, p.mesh, 1.5, 9]]).map(([per, level, grow, less = 0, rough = 0.3]) => ({ per, gain: dB(level), grow, idle: dB(-less), rough, line: new Whirr(sr, [1, 0.3, 0.12]) }))
    // 出力時才有的線：[電頻率的幾倍（超過 200 是固定的 Hz）, dB, 電頻率從, 到, 噪音佔幾成]
    this.lines = (p.drive?.lines || []).map(([x, level, from, to, rough = 0.4]) => ({ x, gain: dB(level), from, to, rough, line: new Whirr(sr, [1]) }))
    this.bogie = p.rubber ? struck([64, 0.06, 1, 1], [122, 0.04, 0.6, 0.5], [260, 0.02, 0.25, 0.3])
      : struck([74, 0.045, 1, 0.9], [151, 0.034, 0.7, 0.8], [318, 0.02, 0.5, 0.4], [790, 0.009, 0.32, 0.36], [2050, 0.004, 0.22, 0.2])
    this.grind = band(720, 0.7); this.screech = [band(2350, 45, 1, 0.6), band(3480, 55, 0.5, 1)]
    this.flange = p.flange ? [band(1950, 38, 1, 0.5), band(3150, 46, 0.5, 1), band(1150, 0.9)] : null
    this.scrape = band(1500, 1.6); this.grit = band(4200, 0.6); this.doorAir = band(4200, 0.6)
    this.rain = [new Wide(sr, 1800, 0.5), new Wide(sr, 5400, 0.5)]; this.glass = struck([1650, 0.004, 0.7, 1], [3200, 0.0025, 1, 0.7])

    const d = p.drive
    if (d?.type === 'inverter') this.inverter = new Motors(sr, d)
    else if (d) { this.ripple = new Ripple(sr); this.blower = new Wide(sr, 760, 0.7) }
    // 機件：操縱台上的（desk）跟櫃子、地板下的（gears）走不同的路進來
    this.desk = new Clicks(sr, p); this.gears = new Clicks(sr, p); this.air = new Air(sr, p); this.pump = new Compressor(sr, p)
    this.siren = new Horn(sr, p); this.gate = new Gate(sr); this.reply = new Reply(sr); this.chime = new Signals(sr); this.alarms = new Signals(sr)
    if (p.cyl) this.engine = new Engine(sr, p)
    if (p.beats) this.steam = new Steam(sr, p)
    if (p.bell) this.bell = new Bell(sr, p)
    if (p.jingle) this.sleigh = struck([3150, 0.05, 1, 0.7], [4420, 0.035, 0.6, 1], [5900, 0.02, 0.4, 0.4])
    this.steamed = {}
    this.rush = [band(592, 0.64), band(131, 0.82), band(1300, 0.58)]   // 沒有錄音時的會車：車身掠過、低頻的風壓、車頭與車尾那兩下

    // 真車錄音：全部的聲音都到齊的那一層才換上去，半秒內淡入
    this.have = {}; this.tracks = []; this.shots = new Shots(sr); this.knocks = new Shots(sr, 10); this.bedIn = this.deepIn = this.aftIn = this.roomIn = this.cog = 0; this.press = 40; this.aside = 1; this.beat = 0
    this.points = new Shots(sr, 2); this.curves = new Shots(sr, 3); this.shoes = new Shots(sr, 1); this.cues = new Shots(sr, 4); this.meets = new Shots(sr, 2)
    // 每一種單發現在有哪幾聲可以播：[{ clip, hit, gain }]
    this.book = Object.fromEntries(['doorOpen', 'doorClose', 'joint', 'turnout', 'spring', 'squeal', 'brakeSqueal', 'beep', 'screen', 'pass'].map(k => [k, []])); this.last = {}
    this.bent = false; this.springWait = 0
  }

  // 一支素材（prepare 做好的）送到了
  load(clip) {
    const { have, sr, book } = this, { roll = [], tunnel = [], motor = [], shots = {}, ...bank } = this.p.bank || {}, spot = x => x?.clip ? x : { clip: x }, room = spot(bank.room), open = spot(bank.open), pick = x => ({ ...x, clip: have[x.clip] })
    have[clip.clip] = clip
    for (const part of [this.engine, this.steam, this.siren, this.bell, this.air, this.pump, this.chime]) part?.take?.(clip)
    for (const name in book) for (const x of [name === 'pass' ? bank.pass : shots[name]].flat().map(spot)) if (x.clip === clip.clip) for (const hit of [x.hit ?? ONE[name] ?? clip.hits.map((_, i) => i)].flat()) book[name].push({ clip, hit, gain: x.gain || 0, ...span(clip, hit) })
    if (!this.bed && roll.length && roll.every(x => have[x.clip])) this.bed = new Bed(sr, roll.map(pick), 3)
    if (!this.deep && tunnel.length && tunnel.every(x => have[x.clip])) this.deep = new Bed(sr, tunnel.map(pick), 13)
    const aft = this.p.coach || []
    if (!this.aft && aft.length && aft.every(x => have[x.clip])) this.aft = new Bed(sr, aft.map(pick), 17)   // 機車後面的客車車廂裡
    if (clip.clip === room.clip) {
      this.still = new Bed(sr, [pick(room)], 5)
      this.hush = room.level ? dB(room.level) : Math.sqrt(clip.env.reduce((s, x) => s + x * x, 0) / clip.env.length)
    }
    if (clip.clip === open.clip) this.ajar = new Bed(sr, [pick(open)], 7)
    for (const x of motor) if (x.clip === clip.clip) if (clip.pull) this.tracks.push(Object.assign(new Track(sr, clip, x), { fit: 0, into: 0, part: 0 })); else this.cogs = new Bed(sr, motor.filter(x => have[x.clip] && !have[x.clip].pull).map(pick), 9, true)   // pull 0：巡航時的齒輪
    if (this.fresh) this.bedIn = +!!this.bed, this.deepIn = +!!this.deep, this.aftIn = +!!this.aft, this.roomIn = +!!this.still, this.tracks.forEach(t => { t.into = 1 })
  }

  set(msg) {
    const { goal } = this, { seat, ear } = goal
    for (const k in msg) if (Number.isFinite(msg[k])) goal[k] = msg[k]   // 濾波器吃到一次 NaN 就再也不會響，壞的數字不收
    if (this.fresh || this.age > 0.5 || goal.seat !== seat || Math.abs(goal.ear - ear) > 5) this.settle()   // 停了一陣子才接上、換位子的那一刻，頭上有沒有隧道可能不一樣，不是車開進去的
    this.age = 0
    goal.salon = +(goal.seat === 1); goal.outside = +(goal.seat === 2)
    if (Number.isFinite(msg.m)) {   // 差得多是換段或跳站，直接對齊；差一點就慢慢補上，才不會多敲或漏敲
      const off = msg.m - this.at
      if (this.fresh || Math.abs(off) > 40) { this.settle(); this.at = msg.m; this.lag = 0; for (const x of this.marks) x.at += off } else this.lag = off
    }
    if (this.fresh && msg.v !== undefined) { this.fresh = false; Object.assign(this.now, goal, { gain: 0 }) }
  }
  // 現在就在這裡：不算剛開進隧道、也不算剛出來
  settle() { this.inside = this.goal.tunnel > 0.5; this.packed = +this.inside }

  event(type, d = {}) {
    const { p, desk, gears } = this
    if (CHIME[type]) this.chime.play(CHIME[type])
    if (type === 'notch') { if (d.stop !== 'eb') desk.hit(/^(brake|indep)/.test(d.lever) ? 'valve' : d.stop === 'n' || !d.power && !d.brake ? 'detentOff' : 'detent') }   // 拉到緊急段另有 emergency
    else if (type === 'reverser') { desk.hit('reverser'); gears.hit('relay', 1, 0.3) }
    else if (type === 'emergency') { desk.hit('eb'); gears.hit('relay') }
    else if (type === 'button' || type === 'toggle' || type === 'key') desk.hit(type)
    else if (type === 'contact') gears.hit(d.on ? 'contactIn' : 'contactOut', p.heavy ? 1.5 : 0.8)
    else if (type === 'guard') { if (d.kind === 'ready') this.chime.play(p.guard === 'whistle' ? 'whistle' : 'guard'); else if (p.platformBell) this.chime.play('platform') }
    else if (type === 'check') this.chime.play(d.state)
    else if (type === 'parked') this.chime.play('park-' + d.tone)
    else if (type === 'turnout') this.turnout()
    else if (type === 'doors') this.doors(d.to)
    else if (type === 'hail') this.reply.play(d)
  }
  doors(to) {
    const { gears, book } = this
    if (to !== 'open' && to !== 'closed') { this.shots.cut(); this.cues.cut(); this.blow = null }   // 空字串：跳站時只收掉正在響的開關門聲
    if (this.p.doors === 'hand') { if (to === 'closing') gears.hit('slam'); return }   // 沒有氣動門的老車：一扇一扇用手關上
    if (this.p.doors === 'sealed') {   // 高鐵：洩壓、門板慢慢滑、關上後壓緊的那一口氣
      if (to === 'opening') { gears.hit('sealOpen'); this.puff(0.9, 2.6) } else if (to === 'closing') { gears.hit('relay'); this.puff(0.55, 2.4) } else if (to === 'closed') { gears.hit('sealShut'); this.puff(1.5, 0.9); if (!this.p.rider) this.chime.play('doorLamp') }
      return
    }
    if (to === 'closing') this.play(this.cues, 'beep')
    if (to === 'opening' || to === 'closing') this.play(this.cues, 'screen', 0, 0.12, +(to === 'closing'))
    if (to === 'opening' && !this.play(this.shots, 'doorOpen')) { gears.hit('relay'); this.puff(1, 1.9) }
    else if (to === 'open' && !this.p.bank?.shots?.doorOpen) gears.hit('relay', 1.4)
    else if (to === 'closing' && !this.play(this.shots, 'doorClose', SHUT)) { gears.hit('relay'); this.puff(0.8, 1.4) }
    else if (to === 'closed') { if (!book.doorClose.length) gears.hit('contactOut', 0.6); if (!this.p.rider) this.chime.play('doorLamp') }
  }
  // 過道岔：有錄音就播錄音。錄音的節奏改不了，太慢、或上一組還沒播完，就一根軸一根軸敲
  turnout() {
    const { v } = this.now
    this.spring()
    if (v > 5 && this.book.turnout.length && !this.points.busy) { const x = this.draw('turnout'); this.points.play(x.clip, x.hit, x.gain + 12 * Math.log10(Math.min(1.5, v / 16)), 0, 0.3) }
    else for (const [m, amp] of [[0, 0.6], [6.5, 0.45], [17, 1.5], [17.7, 1.2], [23, 0.6]]) this.marks.push({ at: this.at + m, amp })
  }
  // EMU700 空氣彈簧在車廂晃動後充排氣。同一串道岔與連續彎共用一次，間隔是模擬值。
  spring() {
    const { v, outside } = this.now
    if (!this.book.spring.length || this.springWait > 0 || v < 2.5) return
    const { clip, hit, gain } = this.draw('spring')
    this.knocks.play(clip, hit, gain - 6 * outside, 0.2, 0.05)
    this.springWait = 20 + 5 * this.luck.next()
  }
  // 輪子過接縫：有錄音就播錄音，沒有就敲合成的
  knock(amp, ms, delay) {
    if (!this.book.joint.length) { this.bogie.hit(amp, ms, delay); return }
    const x = this.draw('joint'); this.knocks.knock(x.clip, x.hit, amp * dB(x.gain), delay)
  }
  // 這一種聲音有好幾聲可以播就隨機挑，不跟上一聲一樣
  draw(name) {
    const list = this.book[name]
    let i = (this.luck.next() * 0.5 + 0.5) * list.length | 0
    if (i === this.last[name] && list.length > 1) i = (i + 1) % list.length
    this.last[name] = i
    return list[i]
  }
  // 播一聲錄音；沒有就回 false，改用合成的。shut：幾秒後門會關好，鎖上的那一下要剛好落在那時候。i：設定裡的第幾聲
  play(shots, name, shut = 0, tail = 0.12, i = 0) {
    const list = this.book[name]
    if (!list.length) return false
    const { clip, hit, gain, lean } = list[i % list.length]
    const voice = shots.play(clip, hit, gain, shut && clip.lock ? shut - clip.lock : 0, tail)
    panDoor(voice, this.goal.doorPan, lean)
    return true
  }
  // 進出隧道。過洞口五公尺左右聲音就換過來，越快換得越急；洞口那一下的大小跟著車速
  mouth(dt) {
    const { goal, now } = this, { v } = now, dark = clamp((goal.tunnel - 0.5) * 2.5 + 0.5), d = dark - now.tunnel
    now.tunnel = Math.abs(d) < 1e-4 ? dark : now.tunnel + d * (1 - Math.exp(-dt * Math.max(v, 9) / 5))
    const inside = goal.tunnel > (this.inside ? 0.4 : 0.6), force = Math.abs(inside - this.packed)   // packed：洞裡的壓力，才進去就出來的還沒壓滿，出來那一聲就小
    if (inside !== this.inside) {
      this.inside = inside
      const speed = Math.log10(v / 30), own = 10 * Math.log10(this.bustle[+!inside] + 1e-9) + (inside ? 36 : 33) + 18 * Math.min(0.1, speed), least = (inside ? -23 : -26) + 26 * Math.min(0.24, speed)
      if (v > 2 && !goal.back && !goal.hurry) this.portal.go(inside ? 'in' : 'out', force * dB(Math.min(-13.5, Math.max(own, least)) - 3 * now.salon - 8 * now.outside), v)   // 平常車聲越大的車，這一聲也要越大才聽得到
    }
    this.packed += (inside - this.packed) * dt / 0.8
  }
  // 沒有錄音的車門：一股小小的氣流
  puff(amp, sec) {
    panDoor(this.doorAir, this.goal.doorPan)
    this.blow = { amp: amp * dB(-38), left: sec, all: sec }
  }

  render(L, R) {
    if (this.fresh || this.goal.hold) return   // 還沒收到第一包；暫停中，停在原地
    const { p, goal, now, a, b, outL, outR, bedL, bedR, x, y, u, w, dice, place, body, lv, was } = this, dt = N / this.sr
    L.fill(0); R.fill(0); outL.fill(0); outR.fill(0); bedL.fill(0); bedR.fill(0); x.fill(0); y.fill(0); u.fill(0); w.fill(0); this.n1.fill(a, N); this.n2.fill(b, N)
    if ((this.age += dt) < 0.3) { goal.v = Math.max(0, goal.v + goal.a * dt); goal.w = Math.max(0, goal.w + goal.a * dt); goal.meet -= goal.meetV * dt; goal.cross -= (goal.back ? -1 : 1) * goal.v * dt }   // 兩格之間照加速度推
    for (const [k, f] of this.k) { const d = goal[k] - now[k]; now[k] = Math.abs(d) < 1e-5 ? goal[k] : now[k] + d * f }
    this.mouth(dt)
    for (const [k, cab, salon, outside] of this.seats) { was[k] = lv[k]; lv[k] = cab + (salon - cab) * now.salon + (outside - cab) * now.outside }
    const had = this.out, out = this.out = now.outside
    if (--this.turn < 0) { this.turn = 90 + 60 * dice.next(); this.driftTo = 1 + 0.12 * dice.next() }
    this.drift += (this.driftTo - this.drift) * 0.012
    this.chirp += (this.chirpTo - this.chirp) * 0.06
    if (dice.next() > 0.94) this.chirpTo = clamp(0.5 + 0.9 * dice.next())

    this.motor(outL, outR, x, y, dt); this.rail(outL, outR, L, R, dt); this.wheels(x, y, dt); this.pass(outL, outR, x, y, dt); this.machines(u, w)
    body.clear(outL, outR, N, had, out, 0); body.clear(bedL, bedR, N, had, out, 1)
    body.add(outL, outR, x, y, u, w, N, had, out)
    // 在隧道裡錄的滾動聲已經有隧道的樣子：只把手機放得出來的中高段再加大一點，也不再加回音
    const { bored, s, t } = this, bridge = now.bridge * (1 - 0.85 * this.span), { lift = 0 } = p, near = now.tunnel - place.base, loud = clamp(near), noisy = loud + lift / 4 * now.tunnel
    place.run(outL, outR, N, now.tunnel, bridge, now.left, now.right, lift); this.bore.run(bedL, bedR, N, mix(now.tunnel, place.base, bored), bridge, now.left, now.right, lift + (p.deep ?? 4.5) * near * bored)
    this.gate.add(outL, outR, N, goal.cross, goal.back ? -now.v : now.v, now.outside); this.portal.add(outL, outR, a, b, N)
    this.siren.set(goal.horn); this.bell?.set(goal.bell); s.fill(0); t.fill(0); this.siren.add(s, t, N); this.bell?.add(s, t, N)
    this.toot = goal.horn || goal.bell ? 1 : Math.max(0, this.toot - dt)
    // 機器就在車上，進隧道多的是牆上反射回來的；引擎與蒸汽往外噴，彈回來的多。鳴笛整條隧道都在響
    const hall = dB(near > 0 ? (p.cyl || p.beats ? 5 : 3) * near : 1.5 * near), wet = 0.2 * loud, ring = this.toot || loud ? 0.4 * now.tunnel : 0
    const { bustle } = this, { around } = now; let rough = 0, last = 0   // 車聲平常有多大，洞外、洞裡各記一份：看相鄰樣本差多少，低音不算，跟手機喇叭放得出來的差不多
    for (let i = 0, k = 1 / N, h = this.hall, e = this.wet, g = was.horn; i < N; i++) {
      h += (hall - this.hall) * k; e += (wet - this.wet) * k; g += (lv.horn - was.horn) * k
      const l = s[i] * g, r = t[i] * g
      outL[i] += bedL[i] * (1 - bored) + u[i] * h; outR[i] += bedR[i] * (1 - bored) + w[i] * h
      if (i & 1) rough += (outL[i] + bedL[i] * bored - last) ** 2; else last = outL[i] + bedL[i] * bored
      L[i] *= around; R[i] *= around; bedL[i] *= around; bedR[i] *= around; outL[i] *= around; outR[i] *= around   // 車廂環境音的大小，鳴笛、警示、按鈕不算
      x[i] = outL[i] * e + l * ring; y[i] = outR[i] * e + r * ring; outL[i] += l; outR[i] += r
    }
    this.hall = hall; this.wet = wet
    if (Math.abs(now.tunnel - 0.5) > 0.45) { const i = +(now.tunnel > 0.5); bustle[i] += (rough / N * 2 * (this.sr / 48000) ** 2 - bustle[i]) * dt / 0.5 }
    place.echo(L, R, x, y, N, wet > 1e-3 || ring > 1e-3)
    for (let i = 0; i < N; i++) { L[i] += outL[i] + bedL[i] * bored; R[i] += outR[i] + bedR[i] * bored }
    this.points.level = lv.joint
    this.reply.add(L, R, N, now.outside); this.cues.add(L, R, N); this.sleigh?.add(L, R, N)
    x.fill(0); y.fill(0); this.weather(x, y, dt); this.shots.add(x, y, N); this.knocks.add(x, y, N); this.points.add(x, y, N); this.curves.add(x, y, N)
    for (let i = 0; i < N; i++) { L[i] += x[i] * around; R[i] += y[i] * around }
    const calm = 1 - (0.47 + 0.17 * noisy) * now.duck, tell = dB(4 * noisy), told = this.tell; this.tell = tell   // 隧道裡車聲大，報站時多讓一點，提示音也跟著大一點
    if (calm < 1) for (let i = 0; i < N; i++) { L[i] *= calm; R[i] *= calm }
    if (goal.alarm !== this.alarm) { this.alarm = goal.alarm; this.alarms.loop(ALARM[goal.alarm] || null) }
    this.via(this.alarms, L, R, told, tell); this.via(this.chime, L, R, told, tell); this.via(this.desk, L, R, was.gears, lv.gears)

    // 濾掉直流、壓住峰值
    let { inL, inR, dcL, dcR, gain } = this
    const step = (now.gain - gain) / N
    for (let i = 0; i < N; i++) {
      dcL = L[i] - inL + 0.999 * dcL; inL = L[i]; dcR = R[i] - inR + 0.999 * dcR; inR = R[i]
      gain += step; L[i] = soft(dcL * gain); R[i] = soft(dcR * gain)
    }
    Object.assign(this, { inL, inR, dcL, dcR, gain })
  }

  // 機件自己不管人坐在哪裡：先算到旁邊，再照位置調大小（from 走到 to）加進去
  via(part, L, R, from, to) {
    if (from === 1 && to === 1) { part.add(L, R, N); return }
    const { s, t } = this, d = (to - from) / N
    s.fill(0); t.fill(0); part.add(s, t, N)
    for (let i = 0, g = from; i < N; i++) { g += d; L[i] += s[i] * g; R[i] += t[i] * g }
  }

  // 馬達。錄音只在出力方向對、車速有錄到、加減速也差不多時用；等速會在原地打轉，改用合成的
  motor(L, R, x, y, dt) {
    const { p, now, goal, a, lv } = this, d = p.drive, v = now.v, spin = now.w / (Math.PI * p.wheel), pull = Math.abs(now.pull), on = clamp(pull * 25), k = 1 - Math.exp(-dt / 0.12), force = on * clamp(now.effort * 1.1) ** 0.7
    // 抽頭或弱磁換了一段：電流斷一下再接上
    const z = now.w / (p.ref * 0.65), tap = goal.tap >= 0 ? goal.tap : Math.floor(clamp(z) * (d?.steps || 0))
    if (tap !== this.tap) { this.tap = tap; if (on > 0.5) { this.gears.hit('relay', (p.heavy ? 1.8 : 1.2) * (1 + v / 15)); this.dip = 0.45 } }
    this.dip *= 1 - k; this.sag += (this.dip - this.sag) * (1 - Math.exp(-dt / 0.01))
    const level = lv.motor * (1 - this.sag)
    let used = 0
    for (const t of this.tracks) {
      t.into = Math.min(1, t.into + dt / 0.5); t.find(v)
      const want = t.clip.pull * now.pull > 0 ? clamp(1.5 - t.miss / (0.25 + 0.03 * v)) * clamp((v - 0.02) / 0.15) * clamp((Math.abs(now.a / t.slope) - 0.25) / 0.3) : 0
      t.fit += (want - t.fit) * k
      t.part = t.fit * Math.sin(t.into * HP); used += t.part * t.part
    }
    const share = used > 1 ? 1 / Math.sqrt(used) : 1   // 好幾支都對得上就平分，加起來一樣大聲
    for (const t of this.tracks) t.add(L, R, N, t.part * share * force * level)
    // 馬達的錄音裡也有齒輪的線。巡航的齒輪錄音只有一兩種車速，快慢差兩成以內、出力不大時用
    let rest = 1 - Math.min(1, used)
    if (this.cogs) {
      const r = now.w / this.cogs.nearest(now.w) + 1e-6
      this.cog += (clamp((1.25 - Math.max(r, 1 / r)) * 15) * clamp((0.6 - pull) / 0.3) - this.cog) * k
      if (this.cog < 1e-4) this.cog = 0
      this.cogs.add(L, R, N, now.w, Math.sqrt(rest * this.cog) * level); rest *= 1 - this.cog
    }
    const own = Math.sqrt(rest), load = now.pull > 0 ? pull : 0.5 * pull
    for (const { per, gain, grow, idle, rough, line } of this.whirr) line.add(x, y, N, per * now.w, gain * own * Math.min(1.6, now.w / 14) ** grow * mix(idle, 1, load) * lv.motor, Math.min(1, rough + 0.4 * pull))
    if (!d) return
    const amp = dB(p.motor + d.trim) * on * (0.5 + 0.5 * pull) * own * level
    if (this.inverter) {
      const hz = spin * p.gear * p.poles + 1.2 * now.pull
      this.inverter.add(x, y, a, N, hz, amp, now.pull < 0 && d.regen || d)
      for (const { x: of, gain, from, to, rough, line } of this.lines) line.add(x, y, N, of > 200 ? of : of * hz, gain * clamp((hz - from) / 3) * clamp((to - hz) / 3) * Math.max(0, now.pull) * own * level, rough)
    } else {
      const open = d.stages ? (d.stages * z) % 1 : d.steps ? 0.72 : z
      this.ripple.add(x, y, N, d.hz || 120, z > 1 && d.stages ? 1 : open, amp * 2.5)
      this.blower.add(x, y, N, dB(p.motor) * (now.w / p.ref) ** 2 * lv.motor)
    }
  }

  // L、R：滾動聲；inL、inR：車裡面的空調。滾動的錄音另外放在 bedL、bedR
  rail(L, R, inL, inR, dt) {
    const { p, now, bed, deep, aft, still, bedL, bedR, lv } = this, v = now.v, x = v / p.ref, go = clamp((v - 0.1) / 2), move = Math.sin(go * HP)
    this.span += (now.bridge - this.span) * dt / 6   // 短橋轟一下就過，長高架聽久了退成背景
    this.aside += ((this.shots.heard ? 0.4 : 1) - this.aside) * dt / 0.15   // 開關門的錄音裡也有車內的底噪
    this.alone += ((this.points.busy ? 0.6 : 1) - this.alone) * dt / 0.15   // 道岔的錄音裡也有滾動聲
    if (bed) this.bedIn = Math.min(1, this.bedIn + dt / 0.5)
    if (deep) this.deepIn = Math.min(1, this.deepIn + dt / 0.5)
    if (still) this.roomIn = Math.min(1, this.roomIn + dt / 0.5)
    if (aft) this.aftIn = Math.min(1, this.aftIn + dt / 0.5)
    // 四份的功率加起來是一：後面客車裡錄的（人坐過去才有）、隧道裡錄的（車越深進隧道越多）、平常的錄音、合成的
    const back = aft ? (Math.sin(this.aftIn * HP) * Math.sin(now.salon * HP)) ** 2 * aft.cover(v) : 0
    this.bored = deep ? Math.sin(this.deepIn * HP) ** 2 * deep.cover(v) : 0
    const dive = this.bored * Math.sin(now.tunnel * HP) ** 2 * (1 - back), has = bed ? Math.sin(this.bedIn * HP) ** 2 * bed.cover(v) * (1 - back - dive) : 0, fake = Math.sqrt(Math.max(0, 1 - back - dive - has)) * this.drift, real = Math.sqrt(has), sway = 0.7 + 0.3 * this.drift
    if (--this.beat < 0) { this.beat = 12; for (const r of this.roll) r.to = 0.42 * this.dice.next() }   // 每個頻帶自己忽大忽小：真車每 0.1 秒的音量差 1.4～2.3 dB
    for (const r of this.roll) { const { band, gain, grow, per } = r; r.sway += (r.to - r.sway) * 0.05; if (per) band.tune(clamp(per * v, 90, 3000)); band.add(L, R, N, dB(p.roll) * gain * x ** grow * fake * (1 + r.sway) * lv.roll) }
    const gale = dB(p.wind) * (p.jingle ? 1.2 * x : x ** 2.7 * clamp((v - 25) / 30)) * (1 + 0.6 * now.tunnel)   // 時速九十以下的風聲已經在滾動的錄音裡了；雪橇沒有車廂擋風
    this.wind.forEach((band, i) => band.add(L, R, N, gale * (i ? 0.16 : 1) * lv.wind))
    if (bed) bed.add(bedL, bedR, N, v, move * real * sway * this.alone * lv.roll, now.a)
    if (deep) deep.add(bedL, bedR, N, v, move * Math.sqrt(dive) * sway * this.alone * lv.roll, now.a)
    if (aft) aft.add(bedL, bedR, N, v, move * Math.sqrt(back) * sway * this.alone * lv.roll, now.a)
    // 滾動的錄音裡也有空調聲，車跑起來車裡這一層就讓開
    const cover = move * Math.hypot(bed ? real * bed.loud(v) : 0, deep ? Math.sqrt(dive) * deep.loud(v) : 0, aft ? Math.sqrt(back) * aft.loud(v) : 0) * lv.roll / (still ? this.hush : dB(p.fan)) / Math.max(lv.room, 1e-3), ajar = this.ajar ? now.open : 0, room = Math.sqrt(Math.max(0, 1 - cover * cover)) * (this.ajar ? 1 : 1 + 0.35 * now.open) * this.aside * lv.room
    if (still) still.add(inL, inR, N, 0, room * Math.sin(this.roomIn * HP) * Math.cos(ajar * HP))
    if (this.ajar) this.ajar.add(inL, inR, N, 0, room * Math.sin(ajar * HP))
    const roof = now.outside * (p.heavy ? 1 : 0.45)   // 站在車外聽得到車頂的空調、機車的送風機
    for (const { band, gain } of this.fan) band.add(inL, inR, N, dB(p.fan) * gain * (room * Math.cos(this.roomIn * HP) + roof))
    this.hum.add(inL, inR, N, 120, still ? 0 : dB(p.hum) * lv.room)
  }

  // 輪子與鋼軌的敲擊、摩擦
  wheels(L, R, dt) {
    const { p, now, goal, a, b, dice, lv, book } = this, v = now.v
    // 接縫與道岔：每根軸通過時敲一下，節奏自然跟著車速。接縫在里程是間隔整數倍的地方，跟畫面的晃動同一處
    const slip = 0.2 * this.lag, from = this.at, to = this.at = from + (goal.back ? -v : v) * dt + slip, [gap, force] = p.joint
    this.lag -= slip
    if (v > 0.2) {
      const loud = force * Math.min(1.5, (v / 20) ** 0.7) * (1 + 0.8 * now.bridge) * lv.joint, ms = clamp(26 / v, 0.7, 7)
      for (const [off, amp] of now.salon > 0.5 && p.coachAxles || p.axles) {
        const i = Math.floor((from - off) / gap), j = Math.floor((to - off) / gap)
        if (i !== j) this.knock(loud * amp * (1 + 0.25 * dice.next()), ms, (Math.max(i, j) * gap + off - from) / (to - from) * dt)
        for (const m of this.marks) if (m.at + off > from && m.at + off <= to) this.knock(Math.max(0.05, force) * m.amp * amp * Math.min(1.5, (v / 14) ** 0.6) * lv.joint, ms, (m.at + off - from) / (to - from) * dt)
      }
      if (this.marks.length && to > this.marks[0].at + 60) this.marks.shift()
      this.rolling = true
    } else if (this.rolling) { this.rolling = false; this.bogie.hit(0.035, 8) }   // 停定
    if (goal.jolt > this.jolt + 0.03) this.gears.hit('coupler', clamp(goal.jolt * 2.5, 0.1, 1.4))   // 車鉤拉緊或撞上
    this.jolt = goal.jolt
    this.bogie.add(L, R, N)

    if (book.spring.length) {
      this.springWait -= dt
      if (now.curve < 1 / 550) this.bent = false
      else if (!this.bent && now.curve > 1 / 360) { this.bent = true; this.spring() }
    }
    const wet = 1 - 0.75 * now.wet, tight = clamp((now.curve * 300 - 1) / 1.5) * clamp(v / 2.5) * wet
    if (this.flange) {
      const [low, high, rub] = this.flange, own = book.squeal.length ? 0 : tight
      low.add(L, R, a, N, dB(p.flange) * own * this.chirp * lv.squeal); high.add(L, R, b, N, dB(p.flange - 5) * own * (1 - this.chirp) * lv.squeal)
      rub.add(L, R, a, N, dB(p.flange - 5) * clamp(now.curve * 500 - 0.8) * clamp(v / 9) * wet * lv.rub)
    }
    // 錄到的輪緣聲一聲一聲來，彎越急來得越密；出了彎就收
    this.curves.level = clamp(tight * 4) * lv.squeal
    if (book.squeal.length && tight > 0.12 && (this.sing -= dt * tight) < 0) {
      const { clip, hit, gain } = this.draw('squeal'), near = 0.5 * this.luck.next()
      const cry = this.curves.play(clip, hit, gain + 8 * Math.log10(tight) + 2 * this.luck.next(), 0, 0.25, 1 + 0.025 * this.luck.next())
      cry.left = 1 - Math.max(0, near); cry.right = 1 + Math.min(0, near)
      this.sing = clip.hits[hit][1] * (0.55 + 0.4 * this.luck.next()) + 0.9 + 0.8 * this.luck.next()
    }
    if (this.sleigh) {
      if (goal.bell) { if ((this.ring -= dt) <= 0) { this.ring = 0.36; this.sleigh.hit(0.17, 0.5) } } else this.ring = 0
      if (v > 0.3 && (this.trot += dt * (1.6 + 9 * (1 - Math.exp(-v / 26)))) >= 1) { this.trot -= 1; this.sleigh.hit(0.017 + 0.007 * v / p.ref + 0.006 * dice.next(), 0.3); this.sleigh.hit(0.01, 0.25, 0.06) }
    }
    this.scrape.add(L, R, a, N, (dB(-26) * now.slip + dB(-21) * now.slide * clamp(v / 4) + dB(-20) * now.skid * clamp(v / 3)) * (0.5 + this.chirp))
    this.grit.add(L, R, a, N, dB(-33) * now.sand)
    // 閘瓦、碟盤
    this.bite += (goal.cylinder - this.bite) * (1 - Math.exp(-dt / 0.15))
    const bite = clamp(this.bite / 300), low = clamp((v - 0.25) * 2) * clamp((4 - v) / 3)
    this.grind.add(L, R, b, N, bite * Math.min(1, Math.sqrt(v / 12)) * dB(p.tread ? -32 : -43))
    const squeak = p.tread && !book.brakeSqueal.length ? bite * low * (1 - 0.6 * now.wet) : 0
    this.screech[0].add(L, R, a, N, squeak * this.chirp * dB(-29)); this.screech[1].add(L, R, b, N, squeak * (1 - this.chirp) * dB(-33))
    // 錄到的閘瓦尖叫：估還有幾秒停妥，從錄音裡離停妥一樣遠的地方播起，停下來就收
    if (book.brakeSqueal.length) {
      const slow = -now.a, rest = v / Math.max(slow, 0.1)
      if (!this.shoe) { if (v > 0.6 && v < 5 && slow > 0.15 && bite > 0.15) this.shoe = this.draw('brakeSqueal') } else if (v > 7 || v < 0.05) this.shoe = null
      if (this.shoe && !this.shoes.busy && v > 0.6 && rest < this.shoe.tail) this.shoes.play(this.shoe.clip, this.shoe.hit, this.shoe.gain + 2 * this.luck.next(), rest - this.shoe.tail, 0.2)
      this.shoes.level = clamp(bite * 3) * clamp(v / 0.4) * (1 - 0.6 * now.wet) * lv.joint
      this.shoes.add(L, R, N)
    }
  }

  // 對向列車從旁邊過去。meet：對向車頭離耳朵幾公尺，負的是正在通過。L、R：車裡聽到的；x、y：車外錄的，要再隔著車體
  pass(L, R, x, y, dt) {
    const { goal, now, p, a, b, meets, rush } = this, { meet: q, meetV: v, meetLen: len, meetSide: side } = goal, [one] = this.book.pass, k = 1 - Math.exp(-dt / 0.015), far = Math.min(1, 4.5 / goal.meetFar) * dB(-8 * Math.max(0, now.tunnel - this.place.base) - (p.lift || 0) * now.tunnel)   // 隔著月台的車小聲一點；隧道會把它再放大，先扣掉
    const here = v > 1 && q < 90 && q > -len - 60, force = here ? far * dB(p.passing ?? -22) * Math.min(1.6, (v / (1.6 * p.ref)) ** 1.4) * Math.min(1, (v / 25) ** 0.8) : 0
    this.near += ((here ? ramp((34 - q) / 36) * ramp((q + len + 16) / 32) : 0) - this.near) * k
    this.edge += ((here ? ramp((18 - q) / 24) * ramp((q + len + 8) / 24) : 0) - this.edge) * k
    this.nose += ((here ? Math.exp(-Math.abs(q) / Math.max(9, v / 10)) + 0.25 * Math.exp(-Math.abs(q + len) / Math.max(11, v / 10)) : 0) - this.nose) * k
    // 錄音分兩份：前一份的車頭對準 0，後一份的車尾對準 −len，中間換手；車長跟錄到的不一樣也對得上
    if (!here) this.met = 0
    else if (one) {
      const head = q / v - one.head, tail = (q + len) / v, gain = one.gain + 20 * Math.log10(Math.min(1.5, v / (1.6 * p.ref)))
      let voice
      if (!this.met && head < 0 && tail > 0.3) { this.met = 1; voice = this.first = meets.play(one.clip, one.hit, gain, head, 0.3) }
      if (this.met === 1 && tail < Math.min(len / v / 2, one.tail - one.head)) {
        this.met = 2; const { first } = this
        first.end = Math.min(first.end, first.at + (first.fade = 0.25)); voice = meets.play(one.clip, one.hit, gain, tail - one.tail, 0.3); voice.rise = 0.2
      }
      if (voice) { voice.flip = one.lean * side < 0; voice.left = side < 0 ? 1 : 0.7; voice.right = side < 0 ? 0.7 : 1 }
    }
    this.real += (+(meets.busy && here) - this.real) * dt / 0.1; meets.level = far * this.edge * (0.7 + 1.2 * this.nose) * (1 + 0.4 * now.outside)
    if (one?.clip.layer === 'pass') meets.add(x, y, N); else meets.add(L, R, N)
    if (this.near < 1e-4 && this.nose < 1e-4 && rush[0].amp < 1e-6) return
    const own = 1 - 0.75 * this.real
    for (const band of rush) { band.left = side < 0 ? 1 : 0.5; band.right = side < 0 ? 0.5 : 1 }
    rush[0].tune(592 + 190 * this.near); rush[1].tune(131 + 46 * this.near); rush[2].tune(1300 + 452 * Math.min(1, this.nose))
    rush[0].add(L, R, a, N, force * 0.39 * this.near * own); rush[1].add(L, R, b, N, force * (0.7 * this.near * own + 0.9 * this.nose)); rush[2].add(L, R, a, N, force * 0.5 * this.nose)
  }

  // 本來就照車裡聽到的樣子做的機件，只多加車廂的反射
  machines(L, R) {
    const { goal, now, air, pump, engine, steam, gears, blow, was, lv, steamed } = this
    air.set(goal); this.via(air, L, R, was.air, lv.air)
    // 「怠速＋空壓機」一起錄的那支在播時，合成的空壓機讓開
    const had = this.solo, solo = this.solo = 1 - (engine?.pumping || 0)
    pump.set(goal.pump, goal.main); this.via(pump, L, R, was.air * had, lv.air * solo)
    if (engine) {
      engine.set(goal); engine.add(L, R, N, lv.engine, lv.aux)
      if (goal.gear !== this.gear) { if (goal.gear && this.gear) gears.hit('relay', 1.5); this.gear = goal.gear }
    }
    if (steam) {   // 鍋爐滿壓時，安全閥噴十來秒就關上，隔一陣子再噴
      this.press = (this.press + N / this.sr) % 90
      steamed.v = now.w; steamed.chest = goal.chest; steamed.cutoff = goal.cutoff; steamed.boiler = this.press < 12 ? goal.boiler : Math.min(goal.boiler, 0.95); steamed.regulator = goal.regulator
      steam.set(steamed); this.via(steam, L, R, was.steam, lv.steam)
    }
    this.via(gears, L, R, was.gears, lv.gears)
    if (blow) {
      const t = blow.left -= N / this.sr
      this.doorAir.add(L, R, this.b, N, blow.amp * clamp(t / 0.3) * clamp((blow.all - t) / 0.05))
      if (t < 0) this.blow = null
    } else if (this.doorAir.amp) this.doorAir.add(L, R, this.b, N, 0)
  }

  weather(L, R, dt) {
    const { now, dice } = this, wet = now.rain * (1 - now.tunnel)
    this.rain[0].add(L, R, N, wet * dB(-37) * (1 + now.v / 18)); this.rain[1].add(L, R, N, wet * dB(-41) * (1 + now.v / 14))
    if (wet > 0.01 && dice.next() * 0.5 + 0.5 < wet * (18 + now.v * 2) * dt) this.glass.hit(0.03 * (1 - now.outside) * (0.4 + Math.abs(dice.next())), 0.4 + 0.3 * Math.abs(dice.next()))
    this.glass.add(L, R, N)
  }
}
const ramp = t => { t = clamp(t); return t * t * (3 - 2 * t) }
// 這一聲從頭算起，第幾秒開始大聲（head）、第幾秒之後就小下去了（tail）：會車的車頭與車尾、閘瓦尖叫的停妥那一刻。lean：哪一邊比較大聲，-1 左、1 右
function span(clip, hit) {
  const [from, len] = clip.hits[hit], { env } = clip, a = Math.floor(from * 10), b = Math.min(env.length, Math.ceil((from + len) * 10))
  let top = 0, head = 0, tail = len
  for (let i = a; i < b; i++) top = Math.max(top, env[i])
  for (let i = a; i < b; i++) if (env[i] > top / 2) { head = Math.max(0, i / 10 - from); break }
  for (let i = b - 1; i >= a; i--) if (env[i] > top / 2) { tail = Math.min(len, (i + 1) / 10 - from); break }
  if (clip.near) { const half = clip.trainLen && clip.speed ? clip.trainLen / clip.speed / 2 : 0; head = clip.near - half; if (half) tail = clip.near + half }
  let lean = 0
  if (clip.r) for (let i = from * clip.sr | 0; i < (from + len) * clip.sr; i += 7) lean += clip.r[i] ** 2 - clip.l[i] ** 2
  return { head, tail, lean: Math.sign(lean) }
}
function soft(x) {
  const y = Math.abs(x)
  return y < 0.6 ? x : Math.sign(x) * (0.6 + 0.35 * Math.tanh((y - 0.6) / 0.35))
}

if (typeof registerProcessor === 'function') registerProcessor('drive-synth', class extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super()
    const s = this.synth = new Synth(sampleRate, processorOptions.profile)
    this.port.onmessage = ({ data }) => { if (data === 'end') { this.over = true; this.synth = null } else if (data.clip) s.load(data); else if (data.type) s.event(data.type, data); else s.set(data) }
  }
  process(_, [[L, R]]) {
    if (this.over) return false
    this.synth.render(L, R)
    // 濾波器吃進一次壞數字，之後就一直是壞的：丟例外，外面才知道要換一份新的
    if (!Number.isFinite(L[N - 1] + R[N - 1])) { L.fill(0); R.fill(0); throw Error('聲音算出壞數字') }
    return true
  }
})
