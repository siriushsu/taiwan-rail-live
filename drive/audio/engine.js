import { profileFor } from './profiles.js'
import { prepare } from './sampler.js'
import '../../ride/app/speaker.js'

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))

// 這款車要用到的素材，最要緊的排前面：滾動、停站、引擎與馬達、門，其他在後
export const clipsOf = ({ coach = [], bank: { roll = [], tunnel = [], motor = [], engine = [], aux = [], room, open, pass, shots: { doorOpen, doorClose, ...shots } = {} } = {} }) => [...new Set([roll, room, engine, aux, motor, doorOpen, doorClose, open, tunnel, coach, ...Object.values(shots), pass].flat().map(x => x?.clip || x).filter(Boolean))]

// 事件 → 要送進去的欄位；沒列的不出聲
const PASS = { notch: ['power', 'brake', 'lever', 'stop'], guard: ['kind'], contact: ['on'], reverser: [], limit: [], overspeed: [], stagger: [], tumble: [], signal: [], violation: [], turnout: [], check: ['state'], parked: ['tone'] }
const PRESS = { hold: 'button', call: 'button', ack: 'button', lights: 'toggle', wiper: 'toggle', act: 'button' }

// 把每格快照換成聲音要的數字
export function createReader({ massT = 200, accelKmhs = 2.5, brake = {} } = {}) {
  // 出力比例的分母：先用車種資料估，跑出更大的力就跟著放大
  let most = massT * accelKmhs / 5, hold = massT * (brake.serviceKmhs || 3) / 5, peak = 300
  return ({ v, a, wheel = v, forces = {}, pressure = {}, engine, steam, coupler, safety, contact, doors, doorSide, toStop, leg, amps = 0, input = {}, m, meet, ...s }) => {
    const pull = Math.abs(forces.traction || 0), drag = Math.abs(forces.electric || 0), open = doors && doors !== 'closed'
    most = Math.max(most, pull); hold = Math.max(hold, drag); peak = Math.max(peak, Math.abs(amps))
    // 切電門之後力還要一兩秒才退完，馬達的聲音是馬上就沒的
    const cut = !(contact ?? (input.power > 0 || input.holdKmh > 0)), near = leg?.stops && toStop > -8 && toStop < 160
    return {
      v: Math.abs(v), a: v < 0 ? -a : a, w: Math.abs(wheel), pull: pull > drag ? (cut ? 0 : pull / most) : -drag / hold, effort: Math.abs(amps) / peak,   // pull：跟起步最大的力比；effort：跟這個車速能出的力比
      rpm: engine?.rpm || 0, load: engine?.load || 0, gear: engine?.gear || 0,
      chest: steam?.chest || 0, boiler: steam?.boiler ?? 0.8, regulator: input.power || 0, cutoff: clamp((input.cutoff ?? 0.4) / 0.75),
      cylinder: pressure.cylinder || 0, pipe: pressure.pipe ?? 500, main: pressure.main ?? 850, independent: input.independent || 0, emergency: +!!(input.emergency || safety?.penalty === 'emergency'),
      pump: +!!s.compressor, jolt: coupler?.jolt || 0, slip: clamp(s.slip || 0), slide: clamp(s.slide || 0), sand: +!!input.sand, skid: +!!input.trackBrake,
      curve: s.radius ? 1 / Math.abs(s.radius) : 0, tunnel: +(s.roof ?? s.tunnel) || 0, ear: s.behind || 0, hurry: +((s.scale || s.rate || 1) >= 1.5),   // roof：耳朵那裡有沒有隧道，坐在後面的比車頭晚進去
      bridge: +s.bridge || 0, rain: clamp(+s.rain || 0), wet: +!!s.wet,
      open: +!!open, left: +!!(near && doorSide !== 'right'), right: +!!(near && doorSide !== 'left'),
      doorPan: doorSide === 'left' ? -1 : doorSide === 'right' ? 1 : 0,   // 起站關門時 toStop 量到的是下一站
      horn: +!!input.horn, bell: +!!input.bell, duck: +!!s.voice,
      seat: /^(salon|left|right)$/.test(s.view) ? 1 : s.view === 'outside' ? 2 : 0, tap: s.tap ?? -1, back: +(v < 0), ...(m !== undefined && { m }),   // 沒有里程就讓合成那邊自己累加
      meet: meet ? meet.gap : 999, meetV: meet ? meet.v : 0, meetLen: meet ? meet.len : 0, meetSide: meet?.side === 'left' ? -1 : 1, meetFar: meet?.far || 4,
      cross: s.crossAtEar ?? (s.crossing == null ? 999 : s.crossing + (s.behind || 0)),   // 最近的平交道，依聽者位置判斷
      alarm: safety?.penalty ? 3 : safety?.warn === 'vigilance' ? 2 : safety?.warn && !safety.hush && !(safety.warn === 'doors' && /^(easy|own)$/.test(s.assist)) ? 1 : 0,   // 踏板的按早了，用說的就好
    }
  }
}

// 整頁共用一個 AudioContext：手機只要玩家點過一次就解鎖，換車、下一趟都不必再點
const Context = globalThis.AudioContext || globalThis.webkitAudioContext
let ctx, module, owner, clock = 0, misses = 0, watching
const KEEP = 300000   // 暫停多久還沒回來，才把喇叭還給別的 App（毫秒）
// 剛叫完 suspend() 的那一小段時間 state 還寫著 running，照它判斷會漏掉，所以每次都直接說要走還是要停
const wake = () => {
  if (!ctx) return
  const run = owner && !document.hidden; if (run) RailSpeaker.yield(ctx); (run ? ctx.resume() : ctx.suspend()).catch(() => {})
  if (run) owner.mate?.()
}
const listen = win => { for (const e of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) win.addEventListener(e, wake, true) }
const open = () => { ctx = new Context({ latencyHint: 'interactive' }) }
const shut = () => { ctx?.close().catch(() => {}); ctx = module = null }
// 每秒看一次聲音是不是真的在走。被系統停掉、換了喇叭、音訊服務當掉，狀態上不一定看得出來，所以看時鐘有沒有前進、送出去的波形是不是平的。
// 先叫醒，再重新接一次喇叭，還是不行就整組換新
function watch() {
  if (!owner || document.hidden) { misses = 0; return }
  const at = ctx?.currentTime || 0, moved = at !== clock
  clock = at; owner.mate?.()
  if (moved && owner.sounds()) { misses = 0; return }
  if (ctx && ctx.state !== 'running') {
    if (at || navigator.userActivation?.hasBeenActive) wake()
    if (!at || ctx.state === 'interrupted') return   // 瀏覽器在等玩家碰畫面、正在通話：換新的也沒用
  }
  misses++
  if (misses === 2 && !moved) { ctx?.suspend().catch(() => {}); wake() }
  if (misses === 1 ? !ctx : misses % 8 === 4) owner.renew(true)
}
// iPhone 的靜音鍵會連網頁合成的聲音一起關掉，說一聲要出聲就不會；車聲與音樂都不出聲時才還回去
export const sounding = (who, on) => RailSpeaker.use(who, on)
const take = who => {
  if (who !== owner) misses = 0
  owner = who; sounding('train', !!who); wake()
}

// 解成 32 kHz：車裡的聲音一萬赫以上幾乎沒有，記憶體少三分之一。不支援的瀏覽器退回原本的取樣率
export async function decode(ctx, data, chan, rate) {
  const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
  try { return await new Offline(chan, 1, rate).decodeAudioData(data.slice(0)) } catch { return ctx.decodeAudioData(data) }
}
// 一支一支來，手機的記憶體才不會一次衝高；任何一支失敗就算了，那一層繼續用合成的
async function feed(node, profile, signal, rider) {
  const names = clipsOf(profile), { CLIPS } = names.length ? await import('./bank.js') : {}
  // 列車視角的手機還要裝下整個車窗，解開超過 20 MB 的車改用 24 kHz
  const rate = rider && names.reduce((mb, name) => mb + (CLIPS[name]?.sec * CLIPS[name]?.chan * 0.064 || 0), 0) > 20 ? 24000 : 32000
  let got = 0
  for (const name of names) {
    try {
      const clip = CLIPS[name], file = await fetch(new URL('./bank/' + clip.file, import.meta.url), { signal })
      if (!file.ok) continue
      const audio = await decode(node.context, await file.arrayBuffer(), clip.chan, rate)
      if (signal.aborted) return
      // 有的瀏覽器不會切掉 mp3（32 kHz）開頭補的 1105 個樣本，長度會比原檔多
      const extra = audio.duration - clip.sec, ready = prepare(name, clip, Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i)), audio.sampleRate, extra > 0.03 ? Math.round(1105 / 32000 * audio.sampleRate) : 0)
      node.port.postMessage(ready, [ready.l.buffer, ...(ready.r ? [ready.r.buffer] : []), ready.env.buffer]); got++
    } catch (e) { if (signal.aborted) return; console.warn(name, e) }
  }
  return got === names.length
}

// host：列車視角給的 { ctx, out, sound }。聲音接到 out，AudioContext 的開關與靜音鍵都由那邊管，這裡不碰；sound 是客室跟司機台不同的幾個數字
export function createAudio(vehicle, host) {
  const read = createReader(vehicle)
  let node, off, doors, step = 0, muted = false, around = 1, live = false, timer, building, ear, fed = false, renewed = -1e4
  const wave = new Float32Array(2048)
  const post = m => { if (node?.context.state === 'running') node.port.postMessage(m) }
  const release = () => { if (owner === me) take(null) }

  const start = () => {
    if (!Context) return
    live = true
    if (!host) {
      if (!watching) { listen(window); document.addEventListener('visibilitychange', wake); watching = setInterval(watch, 1000) }
      if (!ctx) open()
      if (!muted) take(me)
    }
    if (!building) { const job = building = build().finally(() => { if (building === job) building = null }) }
    return building
  }
  async function build() {
    const to = host?.ctx || ctx, load = () => to.audioWorklet.addModule(new URL('./synth.js', import.meta.url).href)
    if (node || !to.audioWorklet) return   // 沒有加密連線時瀏覽器不給用 audioWorklet
    // 同一個 AudioContext 會記住抓失敗的檔，整個換掉才能重試
    await (host ? load() : module ||= load().catch(e => { if (to === ctx) shut(); throw e }))
    if (!live || node || to !== (host?.ctx || ctx)) return
    const profile = { ...profileFor(vehicle), ...host?.sound }
    if (profile.rider && !profile.movable && profile.coach) profile.bank = { ...profile.bank, roll: profile.coach }   // 一直坐在客車裡，機車上錄的滾動聲不用下載
    node = new AudioWorkletNode(to, 'drive-synth', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { profile } })
    node.connect(host?.out || to.destination)
    if (!host) { ear = to.createAnalyser(); node.connect(ear); node.onprocessorerror = () => me.renew() }
    node.port.postMessage({ around, ...(muted && { gain: 0 }) })
    const { signal } = off = new AbortController()
    return { node, profile, loaded: feed(node, profile, signal, !!host).catch(e => { if (!signal.aborted) console.warn('bank', e) }) }   // loaded：素材有沒有全部載到
  }
  const me = {
    // 有沒有聲音送出去。還在載、這一秒沒有新的一格，不算壞
    sounds() {
      if (building || !fed) return true
      fed = false
      if (!node) return false
      ear.getFloatTimeDomainData(wave)
      return wave.some(x => Math.abs(x) > 1e-6)
    },
    // 換一份新的；all：連 AudioContext 一起。舊的先拔掉不會疊成兩份，新的從靜音爬上來不會爆音。一直壞就別一直換，交給每秒那一次
    renew(all) {
      const now = performance.now()
      if (!live || !all && now - renewed < 3000) return
      renewed = now; console.warn('[車聲] 聲音停了，重新建立')
      off?.abort(); node?.port.postMessage('end'); node?.disconnect(); node = undefined
      if (all) { shut(); building = null }
      start()?.catch(console.warn)
    },
  }

  return {
    /** 車內廣播也接在同一個 AudioContext 上；關著聲音是 null */
    get context() { return live && !muted && ctx || null },
    // 第一次要在點擊或按鍵的事件裡呼叫；在那之後才載入路線也沒關係，第一包快照進來前不會出聲
    async start() { return start() },
    // 車窗是另一個頁面：在那裡碰一下、按個鍵也要能把聲音叫回來。mate：那邊自己的聲音（報站）跟著一起叫醒
    join(win, mate) { listen(win); me.mate = mate },
    update(snap) {
      fed = true; post(read(snap))
      if (snap.doors !== doors) { if (doors) post({ type: 'doors', to: snap.doors }); doors = snap.doors }
    },
    event(type, data = {}) {
      if (type === 'notch' && data.lever === 'simple') {   // 滑桿是連續的，每四分之一才算一段
        const now = Math.round(4 * ((data.power || 0) - (data.brake || 0)))
        if (now === step) return
        step = now
      }
      if (type === 'hail') post({ type, ...data, vehicle: undefined, side: data.side === 'left' ? -1 : 1, horn: profileFor(data.vehicle).horn })
      else if (PASS[type]) post({ type, ...Object.fromEntries(PASS[type].map(k => [k, data[k]])) })
      else if (PRESS[type]) post({ type: PRESS[type] })
      else if (type === 'emergency' ? data.on !== false : type === 'penalty' && data.level === 'emergency') post({ type: 'emergency' })
    },
    /** 快照不再送來了：按住的鳴笛、電鈴先放掉，不然照最後一格一直響 */
    hush() { post({ horn: 0, bell: 0 }) },
    /** 車廂環境音的大小，1 是原本的。馬達、輪軌、風、雨、車門；鳴笛、警示、按鈕與廣播不算 */
    around(level) { node?.port.postMessage({ around: around = level }) },
    // keep：只是暫停。WebKit 重開喇叭有時會把整頁卡住約一秒，按下繼續後的鈕全都慢一拍，所以喇叭不關，聲音停在原地等
    mute(on, keep) {
      muted = !!on; clearTimeout(timer)
      node?.port.postMessage(muted ? { gain: 0 } : { gain: 1, hold: 0 })
      if (muted) timer = setTimeout(keep ? () => { node?.port.postMessage({ hold: 1 }); timer = setTimeout(release, KEEP) } : release, 150)
      else if (live && !host) start()?.catch(console.warn)   // 剛才沒載到的趁這時再試
    },
    stop() {
      live = false; clearTimeout(timer); off?.abort()
      const tail = node; node = me.mate = undefined
      tail?.port.postMessage({ gain: 0 })
      setTimeout(() => { tail?.port.postMessage('end'); tail?.disconnect(); if (!live) release() }, 120)
    },
  }
}
