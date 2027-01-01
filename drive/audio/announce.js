// 車內廣播：離站報下一站，到站前倒推時間報即將抵達。一句一種語言，一次只有一句在講。
// 每站有哪些錄音、各句多長寫在 data/announce.json。國英日韓的站名句放在圖磚站，台語、客語與各種提示語在 ./announce/。
// 車包自己的報站由 drive.js 關掉，這裡播的都接在遊戲的 AudioContext 上。
import { decode } from './engine.js'
import { SHUT } from '../core/stopping.js'
import { lasting } from '../core/trip.js'

export const LANGS = ['zh', 'nan', 'hak', 'en', 'ja', 'ko']   // 照這個順序講，時間不夠就從後面省
const TILES = 'https://tiles.railisland.tw/rail-follow/', HERE = new URL('./announce/', import.meta.url).href
const VOICE = { zh: 'zh_pulcherrima', en: 'en_sulafat', ja: 'ja_sadachbia', ko: 'ko_sulafat' }
const START = 2.3                   // 車子動了幾秒才開口
const LEAD = 60                     // 台鐵、高鐵在停妥前約一分鐘開始報站
const END = 4, LEAST = 1            // 到站那串排在停妥前幾秒講完；玩家開得比算的快，剩不到 LEAST 秒就不再開新的一句
const HASTE = 1                     // 快轉時剩幾秒估得比較不準，多留一點
const BREATH = 0.45, JOIN = 0.16    // 兩種語言之間、同一句的提示語跟站名之間停幾秒
const PATIENCE = 2                  // 錄音還沒到，最多等幾秒就換下一種語言
const SOON = 60                     // 全速也還要這麼多秒（真實時間）才到的，不必細算
// 在車廂、駕駛室、車外聽到的大小與悶的程度。車外只剩車窗透出來的一點點；到站自動切的月台鏡頭不算，照車裡的放
const PLACE = { salon: [0.85, 20000], cab: [0.75, 20000], outside: [0.14, 800] }
const LEVEL = 0.174                 // 每個檔出聲部分的平均大小，都調到這麼大

const sum = list => list.reduce((a, b) => a + b, 0)

/** 一種語言的一句。回傳幾種錄法，依序試；每種是接起來播的幾段 { url, sec 大約幾秒, from 從哪裡開始, to 播到哪裡 }。沒有錄音就是空的 */
export function wording(book, code, lang, kind) {
  const own = book.stations[code]?.[lang], lead = `${lang}-${kind}`, sec = book.prompts[lead]
  if (!own) return []
  const voice = VOICE[lang], tile = (folder, sec, cut) => ({ url: `${TILES}${folder}/${code}.m4a`, sec, ...cut }), prompt = { url: `${HERE}prompt/${lead}.m4a`, sec }
  if (!voice) {
    const name = { url: `${HERE}${lang}/${own[0]}.m4a`, sec: own[1] }
    return sec ? [kind === 'next' ? [prompt, name] : [name, prompt]] : []
  }
  if (kind === 'next') return [[tile(`announce/${voice}`, own[0])]]
  if (lang === 'en') return own[1] ? [[tile(`arrival/${voice}`, own[1])]] : []
  if (lang === 'zh') return [...(sec && own[1] ? [[prompt, tile(`announce/${voice}/soon`, own[1], { to: own[1] })]] : []), [tile(`arrival/${voice}`, own[0])]]
  return own[1] ? [[...(sec ? [prompt] : []), tile(`announce/${voice}`, own[0] - own[1], { from: own[1] })]] : []   // 還沒有提示語就只念站名那段
}
const lasts = parts => sum(parts.map(p => p.sec)) + JOIN * (parts.length - 1)

/** 照現在的開法還要幾秒停在 d 公尺外：往前逐格走，守速限、留煞車的距離。limit(x)：再走 x 公尺那裡的速限 */
export function remain({ v, a, input = {}, safety, rate, assist, aim, grade }, d, limit, { brake, kind }, ahead = false) {
  if (!(v > 0.3) || !(d > 0)) return d > 0 ? Infinity : 0
  const braking = u => 0.62 * brake.serviceKmhs / 3.6 * (kind === 'hsr' ? 1 - 0.55 * Math.min(1, Math.max(0, (u * 3.6 - 70) / 230)) : 1)
  const most = braking(v), now = v * v / (2 * d)
  // 過彎或號誌只要求減速時，不當作一路煞停。快轉中的高鐵要逐格算，速度降下來煞車會變強。
  const easy = ahead && assist === 'easy' && rate === 1
  // 輔助已經接手煞停，車速還要一會兒才會降。用剩下的煞停距離估減速度。
  const stopping = (easy && safety?.helper === 'stop') || (!(ahead && safety?.targetKmh > 0) && a < -0.15 && input.brake > 0 && now > 0.35 * most)
  const slow = stopping ? Math.min(most, now) : most
  // 上坡收電滑行會繼續掉速，降到建議速度就不再外推。
  const coastTo = easy && !input.power && !input.brake && grade > 0 && a < 0 ? (aim?.kmh ?? Infinity) / 3.6 : Infinity
  const n = Math.min(60, Math.ceil(d / 4)), step = d / n, pull = a > 0.05 ? 2 * a * step : 0, cap = new Array(n + 1).fill(0)
  for (let i = n - 1; i > 0; i--) {
    const decel = ahead && rate > 1 && kind === 'hsr' ? braking(cap[i + 1]) : slow
    cap[i] = Math.min(limit(i * step) / 3.6, Math.sqrt(cap[i + 1] ** 2 + 2 * decel * step))
  }
  let sec = 0
  for (let i = 1, u = v; i <= n; i++) {
    const next = u > coastTo ? Math.sqrt(Math.max(coastTo ** 2, u * u + 2 * a * step)) : Math.sqrt(u * u + pull)
    const w = Math.min(cap[i], next)
    sec += 2 * step / (u + w)
    u = w
  }
  return sec
}

/**
 * legs、lines：這趟的站間與線路。langs()：玩家開著的語言。heard：接手前已經聽過這一站的下一站了。
 * book、player 是給檢查程式換掉用的。
 */
export function createAnnounce({ legs, lines, vehicle, audio, langs, heard = false, onArrival, book, player = createPlayer(audio) }) {
  // 分道和號誌站不開門。單獨開到這裡結束也不報，直通時報下一個能上下車的站。
  const stops = k => legs[k].stops && !legs[k].turn && !SHUT.test(legs[k].to)
  const goal = k => { while (k < legs.length && !stops(k)) k++; return k }
  // 到要報的那一站之前，還有沒有號誌站沒過；halt：只看會停下來等的
  const hut = (k, halt) => legs.slice(k, to).some(l => SHUT.test(l.to) && !l.turn && (!halt || l.stops))
  const trackOf = k => lines.find(x => k <= x.last).track, span = k => { const l = trackOf(k).legs[legs[k].legIndex]; return l.stopB - l.stopA }
  const code = k => book?.lines[legs[k]?.dirId]?.[legs[k].legIndex + 1]
  const has = (k, kind) => on.filter(lang => wording(book, code(k), lang, kind).length)
  const long = (k, kind, list = has(k, kind)) => sum(list.map(lang => lasts(wording(book, code(k), lang, kind)[0]) + BREATH)) - BREATH
  let on = langs(), full = 0                                // full：這一站到站那串全部講完要幾秒
  let to = null, told = false, came = false, moved = 0       // to：下一個會停的是第幾段的終點；told、came：這一站的離站、到站報過了沒
  let shown = false, round = null, rest = 0, last = null, hushed = false    // round：正在講的那一串 { kind, k, list 還沒講的語言, n 講了幾句, wait }

  if (!book) fetch(new URL('../data/announce.json', import.meta.url)).then(r => (r.ok ? r.json() : Promise.reject(new Error(`車內廣播 ${r.status}`)))).then(data => { book = data; if (to !== null) load() }).catch(console.warn)

  // 這一站跟下一站的錄音先抓好，再前面的放掉
  function load() {
    if (!book) return
    full = long(to, 'soon')
    const want = [to, goal(to + 1)].filter(k => k < legs.length).flatMap(k => ['next', 'soon'].flatMap(kind => has(k, kind).map(lang => wording(book, code(k), lang, kind))))
    player.load(want)
  }
  // 從現在的位置到那一站還有幾公尺。中間要換方向就先不算
  function distance({ leg, toStop }) {
    let d = toStop
    for (let k = leg.index; k < to; k++) { if (legs[k].turn || !!legs[k].reverse !== !!legs[k + 1].reverse) return Infinity; d += span(k + 1) }
    return d
  }
  // 還有幾秒到，照真實時間：快轉的時候一秒抵好幾秒，該動手之前會自己慢下來
  function left(snap, ahead = false) {
    const d = distance(snap), v = Math.abs(snap.v), near = d <= (snap.reach ?? snap.tolerance)
    if (near && v <= 0.3) return 0                         // 停在能開門的範圍裡了。還在動就照算，最後幾公尺也要好幾秒
    if (snap.through && v > 0.3) return d / v / Math.max(1, snap.scale)
    const track = trackOf(snap.leg.index), quick = d * 3.6 / vehicle.vmaxKmh
    // 預報要算進前方黃燈的限速。輕鬆模式正在加速時，只算到建議巡航速度。
    const caution = ahead && snap.safety?.targetKind === 'signal' && snap.safety.targetKmh > 0
    const cruise = ahead && snap.assist === 'easy' && snap.rate === 1 && snap.a > 0.05 ? Math.max(v * 3.6, snap.aim?.kmh ?? Infinity) : Infinity
    const limit = x => Math.min(vehicle.vmaxKmh, track.limit(snap.m + x), cruise, caution && x > snap.safety.targetDist ? snap.safety.targetKmh : Infinity)
    const sec = quick > SOON * (snap.rate || 1) ? quick : remain(snap, d, limit, vehicle, ahead)
    return snap.rate > 1 && sec < Infinity ? lasting(sec, v * 3.6 / (0.62 * vehicle.brake.serviceKmhs), snap) : sec
  }
  // 輕鬆模式的下陡坡，貼著速限時常會亮超速警示，這段會自動回到一倍速。
  function downhill(snap) {
    const track = trackOf(snap.leg.index), end = snap.toStop - 350
    // 進站前最後約 350 公尺的降速由 lasting 估；坡度用千分比，坡緩下來或速限提高就能恢復快轉。
    let extra = 0, slow = snap.safety.warn === 'overspeed', last = snap.limit.now
    for (let x = 0; x < end; x += 100) {
      const m = snap.m + x, grade = track.grade(m, m + 100), limit = track.limit(m)
      slow = grade < -25 || slow && grade < -8 && limit <= last
      if (slow) extra += Math.min(100, end - x) * 3.6 / Math.max(10, limit)
      last = limit
    }
    return extra * (1 - 1 / snap.rate)
  }
  function speak(snap, dt) {
    const { k, kind, list } = round, lang = list[0]
    if (!lang) return round = null
    const ways = wording(book, code(k), lang, kind), sec = ways.length ? lasts(ways[0]) : 0
    // 第一句一定講；後面的要留得下時間。離站那串還要留給到站時同樣幾種語言
    const spare = round.n ? left(snap) - sec - (kind === 'soon' ? LEAST + (snap.rate > 1 ? HASTE : 0) : BREATH + long(k, 'soon', has(k, 'soon').slice(0, round.n + 1)) + END) : 0
    if (spare < 0) return round = null
    const said = player.say(ways, lang)                    // true 開始講、false 抓不到、undefined 還沒好
    if (said === undefined && (round.wait += dt) < PATIENCE) return
    list.shift(); round.wait = 0
    if (said) {
      round.n++; last = { kind, lang }
      if (kind === 'soon' && !shown) {
        shown = true
        // 還沒通過前一站時，當下的月台不是這次要開門的那一站。
        const leg = legs[k], platform = trackOf(k).stations?.[leg.legIndex + 1]?.side
        const side = k === snap.leg.index ? snap.doorSide : leg.reverse ? { left: 'right', right: 'left' }[platform] : platform
        if (side === 'left' || side === 'right') onArrival?.(side)
      }
    }
  }
  const begin = kind => { round = { kind, k: to, list: has(to, kind), n: 0, wait: 0 } }

  return {
    /** 有沒有人在講，兩種語言之間換氣也算 */
    get speaking() { return player.left > 0 || !!round?.n && round.list.length > 0 },
    /** 每格一次，dt 是真實秒。berth：到站自動切的月台鏡頭開著，這時 view 也是 outside。回傳車上的聲音要不要讓路 */
    update(snap, dt, berth) {
      const { phase } = snap, outside = snap.view === 'outside' && !berth, open = /running|stopped/.test(phase), at = goal(snap.leg.index)
      player.place(PLACE[outside ? 'outside' : /^(salon|left|right)$/.test(snap.view) ? 'salon' : 'cab'], dt)
      if (at >= legs.length) return false
      if (at !== to) {                                     // 上車、關門了、過站沒停
        const first = to === null
        to = at; came = shown = false; moved = 0
        told = first && open && (heard || snap.t - legs[snap.leg.index].dep > 14)
        if (round?.kind === 'soon') round = null
        load()
      }
      if (!book) return false
      if (!open) round = null                              // 開門了，不再開新的一句
      else {
        if (!told && hut(snap.leg.index, true)) moved = 0   // 會停號誌站的，從那裡開出來才報下一站
        if (Math.abs(snap.v) > 0.3 && !snap.backing) moved += dt
        if (!told && moved >= START) { told = true; begin('next') }
        if (told && !came && moved > 0 && !hut(snap.leg.index)) {   // 快轉時一分鐘很遠，過了號誌站才能說快到了
          const talking = player.left, need = (talking && talking + BREATH) + full + END
          // 離站那一輪還在講，照原本的短站間規則留時間給到站那一輪。
          const ahead = !round && /^(tra|thsr)-/.test(legs[to].dirId), eta = left(snap, ahead)
          let lead = ahead ? LEAD : 0
          // 一直開按當下的車速和倍率通過車站，不會因坡度或號誌自動停車。
          if (ahead && !snap.through && eta <= LEAD && snap.assist === 'easy') {
            if (snap.rate > 1 && vehicle.kind !== 'hsr') lead -= downhill(snap)
            else if (snap.safety.warn === 'overspeed') lead -= 2   // 速度貼著上限，輔助煞車接手時多留兩秒
          }
          // 停車點前有紅燈，先等前車讓開。到得了號誌以前就會放行的遠燈不影響報站。
          const blocked = ahead && !snap.free && snap.signals?.some(s => {
            const dist = s.m - snap.m
            if (s.kmh !== 0 || dist <= 0 || dist >= snap.toStop || s.why === 'end') return false
            if (s.clearAt <= snap.t + dist * 3.6 / vehicle.vmaxKmh) return false
            const brakingTime = 2 * dist / Math.max(0.3, Math.abs(snap.v))
            return s.clearAt == null || s.clearAt - snap.t > Math.min(LEAD / 2, brakingTime)
          })
          if (!blocked && eta <= Math.max(need, lead) && (round?.kind !== 'next' || round.n)) { came = true; begin('soon') }   // 站間很短又快轉：下一站至少先講一句
        }
      }
      if (!player.open) { round = null; player.stop() }    // 關著聲音：該講的時候過了就過了，不會等到開聲音才補講
      if (player.lost) {                                   // 喇叭重新接過，沒講完的那句重講
        player.stop()
        if (round?.kind === last.kind) { round.list.unshift(last.lang); round.n-- }
      }
      rest = player.left ? BREATH : rest - dt
      if (round && rest <= 0) speak(snap, dt)
      return !outside && this.speaking
    },
    /** 暫停、關聲音。回來的時候語言可能換過了 */
    mute(quiet) {
      if (hushed && !quiet && to !== null) {
        on = langs()
        if (player.left && !on.includes(last.lang)) player.stop()
        if (round) round.list = round.list.filter(lang => on.includes(lang))
        load()
      }
      hushed = quiet
      player.mute(quiet)
    },
    stop() { round = null; to = null; player.end() },
  }
}

// 錄音有大有小：調成一樣大，太尖的波峰壓圓，坐在客室聽也不會破音
function even(clip) {
  const x = clip.getChannelData(0), n = Math.round(clip.sampleRate / 20), power = []
  for (let i = 0; i + n <= x.length; i += n) power.push(x.subarray(i, i + n).reduce((a, y) => a + y * y, 0) / n)
  const top = Math.max(...power), heard = power.filter(e => e > top / 100), gain = Math.min(2, LEVEL / Math.sqrt(sum(heard) / heard.length)) || 1
  for (let i = 0; i < x.length; i++) { const y = x[i] * gain, over = Math.abs(y) - 0.8; x[i] = over > 0 ? Math.sign(y) * (0.8 + 0.2 * Math.tanh(over / 0.2)) : y }
  return clip
}

// 真的出聲的那一半
function createPlayer(audio) {
  const clips = new Map()                                  // 網址 → 解好的聲音；undefined 還在載、null 抓不到
  let bus = null, now = null, held = null, place = PLACE.cab, muted = false, ended = false, clock = 0, stuck = 0
  const near = (param, to, sec) => param.setTargetAtTime(to, bus.ctx.currentTime, sec)
  function wire(ctx) {
    if (bus?.ctx === ctx) return
    const low = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: place[1], Q: 0.5 }), gain = new GainNode(ctx, { gain: muted ? 0 : place[0] })
    low.connect(gain).connect(ctx.destination)
    bus = { ctx, low, gain }
  }
  async function fetched(url) {
    if (clips.has(url)) return
    clips.set(url, undefined)
    for (const wait of [0, 1500, 5000]) {
      if (wait) await new Promise(done => setTimeout(done, wait))
      if (ended || !clips.has(url)) return
      try {
        const file = await fetch(url)
        if (file.ok) { const clip = even(await decode(audio.context, await file.arrayBuffer(), 1, 24000)); if (clips.has(url)) clips.set(url, clip); return }
        if (file.status === 404) break
      } catch {}
    }
    clips.set(url, null)
  }
  const fetchAll = parts => Promise.all(parts.map(p => fetched(p.url)))
  return {
    get open() { return !!audio.context },
    get left() { return held ? held.left : now ? Math.max(0, now.end - now.ctx.currentTime) : 0 },
    get lost() { return !!now && this.left > 0 && now.ctx !== audio.context },
    /** 每一項是一句的幾種錄法。前一種抓不到才抓後一種 */
    load(list) {
      const want = new Set(list.flat(2).map(p => p.url))
      for (const url of clips.keys()) if (!want.has(url)) clips.delete(url)
      for (const ways of list) (async () => { for (const parts of ways) { await fetchAll(parts); if (parts.every(p => clips.get(p.url) !== null)) return } })()
    },
    say(ways, lang, skip = 0) {                            // skip：前面幾秒講過了
      const { context: ctx } = audio
      const parts = ways.find(list => list.every(p => clips.get(p.url) !== null))
      if (!parts) return false
      if (ctx?.state !== 'running' || parts.some(p => !clips.get(p.url))) return undefined
      wire(ctx)
      const level = new GainNode(ctx), nodes = []
      const now0 = ctx.currentTime + 0.03, zero = now0 - skip
      let at = zero
      level.connect(bus.low)
      for (const { url, from = 0, to = Infinity } of parts) {
        const buffer = clips.get(url), long = Math.min(to, buffer.duration) - from, past = Math.max(0, now0 - at), go = at + past, end = at + long
        at = end + JOIN
        if (long - past < 0.03) continue
        const source = new AudioBufferSourceNode(ctx, { buffer }), edge = new GainNode(ctx, { gain: 0 })
        edge.gain.setValueAtTime(0, go); edge.gain.linearRampToValueAtTime(1, go + 0.006)          // 從中間切的，頭尾收一下才不會啵一聲
        edge.gain.setValueAtTime(1, end - 0.02); edge.gain.linearRampToValueAtTime(0, end)
        source.connect(edge).connect(level)
        source.start(go, from + past, long - past)
        nodes.push(source)
      }
      nodes.at(-1).onended = () => level.disconnect()
      now = { ctx, level, nodes, parts, zero, end: at - JOIN }; held = null; stuck = 0
      return true
    },
    /** 換位置慢慢變，切視角才不會爆音。順便看時鐘有沒有在走：被系統停掉太久，那一句就算了 */
    place(want, dt) {
      if (held && !muted && !this.say([held.parts], null, held.past) && (stuck += dt) > 2) this.stop()   // 暫停回來，從停住的地方接著講
      if (now) { const at = now.ctx.currentTime; stuck = at === clock && this.left ? stuck + dt : 0; clock = at; if (stuck > 2) this.stop() }
      if (want === place) return
      place = want
      if (bus) { near(bus.low.frequency, place[1], 0.06); if (!muted) near(bus.gain.gain, place[0], 0.06) }
    },
    // 喇叭在暫停時不會停，所以講到哪裡自己記
    mute(on) {
      if (on && now && this.left > 0.05) { const { parts, zero, ctx } = now, past = ctx.currentTime - zero, { left } = this; this.stop(); held = { parts, past, left } }
      muted = on; if (bus) near(bus.gain.gain, on ? 0 : place[0], 0.02)
    },
    stop() {
      held = null
      if (!now) return
      const { ctx, level, nodes } = now, at = ctx.currentTime
      now = null; stuck = 0
      if (ctx.state === 'closed') return
      level.gain.setTargetAtTime(0, at, 0.015)
      for (const node of nodes) node.stop(at + 0.1)
    },
    end() {
      ended = true; this.stop(); clips.clear()
      const { gain } = bus ?? {}
      setTimeout(() => gain?.disconnect(), 150)
    },
  }
}
