// 遊戲裡放的音樂：首頁那批免費曲目，隨機一首接一首；有通行證可以自己選歌單。整頁共用一份，選單、開車、成績頁之間不斷。
// 音量跟首頁是同一個（trainmap-music 的 vol），開關與歌單記在遊戲自己的鍵，首頁的不動。
import { sounding } from './engine.js'
import { account, listen as onAccount } from '../core/account.js'
import { inApp, boot, hear, post } from '../core/app.js'

const SHARED = 'trainmap-music', ON = 'drive.music', LIST = 'drive.music.list', CAROL = 'drive.carols'
const CAROLS = ['Jingle Bells', 'Deck the Halls', 'Joy to the World', 'Silent Night'].map(n => `Christmas/${n}.mp3`)   // 開聖誕老人的雪橇時放的
const LOUD = 0.7                        // 音量拉到底的增益。實際用平方：預設一半時比開動中的車聲小 6 dB 左右，停站時聽得清楚
const DUCK = 0.35, UNDER = 0.08         // 報站、警示時剩幾成、最多多大聲。音量拉到底，報站也要聽得到
const CUES = { guard: 1600, check: 1600, greet: 1600, violation: 1600, fail: 2500 }   // 這些事件會出提示音，壓低幾毫秒
const TRIES = 5                         // 連續幾首載不到就當作斷網
const AGAIN = 10000                     // 載不到之後，幾毫秒探一次網路
const site = path => new URL('../../' + encodeURI(path), import.meta.url).href

const save = (key, value) => { try { localStorage.setItem(key, value) } catch {} }
const shared = () => { try { return JSON.parse(localStorage.getItem(SHARED)) || {} } catch { return {} } }
const quiet = () => { try { return localStorage.getItem(CAROL) === '0' } catch { return false } }
const wanted = () => { try { return localStorage.getItem(ON) === '1' } catch { return false } }

const audio = new Audio()
audio.preload = 'none'
let ctx, gain, book, catalog, list = [], at = -1, playing = '', fails = 0, vol = shared().vol
let chosen = (() => { try { return localStorage.getItem(LIST) || '' } catch { return '' } })(), loaded   // 選的歌單，空的是隨機；loaded 是現在 list 裝的
vol = typeof vol === 'number' ? Math.min(1, Math.max(0, vol)) : 0.5
let state = 'off'                       // off、loading、playing、failed
let waiting = !inApp && wanted()        // 上次開著，等第一次點擊瀏覽器才准出聲
let held = false, muted = false, cut = false, hiddenAt = -1e9, low = false, lowTo = 0, resting, lifting, getting, asking
let ahead = null                        // 先抓好的下一首：{ src, stop, url }
let back = null                         // 下車後要接回的那一首停在幾秒，平常是 null
let carol = null                        // 開雪橇的時候是上車之前的樣子 { on, list, at, loaded, sec }，平常是 null
const ears = new Set()
const native = () => inApp && !carol    // 放在 App 裡由 App 的播放器放；聖誕歌只有這一頁有，自己放

const live = () => state === 'loading' || state === 'playing'
const set = next => { state = next; for (const f of ears) f() }
const aim = () => { const full = vol * vol * LOUD; return !live() ? 0 : low ? Math.min(full * DUCK, UNDER) : full }
const level = slow => gain?.gain.setTargetAtTime(aim(), ctx.currentTime, slow)
const wake = () => { RailSpeaker.yield(ctx); if (ctx?.state !== 'running') ctx?.resume().catch(() => {}) }

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
const song = src => site('suno musics/' + src)
const songs = () => book ??= fetch(site('data/music.json')).then(r => r.json()).then(d => { catalog = d; fill() }).catch(e => { book = null; throw e })
// 沒有通行證就放免費的那批，選過的歌單先記著
const using = () => account.pass && catalog?.pools.find(p => p.id === chosen && p.tracks.length)
function fill() {
  if (carol) return false               // 下車再說
  const pool = using()
  if (!catalog || loaded === (pool?.id ?? '')) return false
  back = null; loaded = pool?.id ?? ''; list = shuffle((pool || catalog.free).tracks.map(x => x.src)); at = -1
  forget()
  return true
}
function forget() {
  ahead?.stop.abort(); if (ahead?.url && ahead.url !== audio.src) URL.revokeObjectURL(ahead.url)
  ahead = null
}
// 通行證確認了、到期了：這首放完再換
onAccount(what => { if (what === 'pass') { fill(); for (const f of ears) f() } })

// 曲名照首頁的寫法：檔名去副檔名，沒取名的用歌單名加編號
const name = () => {
  const [file, folder] = playing.split('/').reverse()
  if (!file) return ''
  const title = file.replace(/\.[^.]+$/, ''), untitled = /^Untitled(?:-(\d+))?$/.exec(title)
  return untitled ? `${folder}-${untitled[1] || 1}` : title.replace(/(\S)-(\d)$/, '$1 ($2)')
}
// 放著一首時先把下一首整首抓下來，進隧道斷了線也接得上
async function fetchNext() {
  const src = list[at + 1]
  if (!src || ahead || !live()) return
  const one = ahead = { src, stop: new AbortController() }
  try {
    const got = await fetch(song(src), { signal: one.stop.signal }), file = got.ok && await got.blob()
    if (file && ahead === one) one.url = URL.createObjectURL(file)
  } catch { if (ahead === one) ahead = null }
}
function load() {
  const from = back
  back = null
  if (from !== null) audio.addEventListener('loadedmetadata', () => { audio.currentTime = from }, { once: true })
  else if (++at >= list.length) { shuffle(list); at = 0 }
  playing = list[at]
  const was = audio.src, ready = ahead?.src === list[at] && ahead.url
  clearTimeout(getting); ahead?.stop.abort()
  audio.src = ready || song(list[at])
  for (const old of [was, ahead?.url]) if (old?.startsWith('blob:') && old !== ready) URL.revokeObjectURL(old)
  ahead = null
  // 鎖定畫面只寫曲名，播放與暫停交給系統
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: name(), artist: 'RailIsland 軌島', album: playing.split('/').at(-2), artwork: [512, 192].map(n => ({ src: site(`favicon-${n}.png`), sizes: `${n}x${n}`, type: 'image/png' })) }) } catch {}
}

async function play(another) {
  clearTimeout(resting); clearTimeout(asking); waiting = held = cut = false; fails = 0
  save(carol ? CAROL : ON, '1')
  // iPhone 不准網頁改播放器的音量，所以接到增益節點
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); gain = new GainNode(ctx, { gain: 0 })
    ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination)
  }
  set('loading'); sounding('music', true); wake()
  if (!list.length) {
    audio.load()                        // 曲目清單還在路上，趁還在這一下點擊裡先讓 iPhone 認得這個播放器
    try { await songs() } catch { return rest('failed') }
    if (!live()) return                 // 等的時候又關掉了
  }
  if (another || at < 0 || back !== null || audio.error) load()
  start()
}
function start() {
  level(0.3)
  audio.play().then(rolling).catch(e => { if (e.name === 'NotAllowedError' && live()) { waiting = true; rest('off') } })
}
// 先淡出再停
function rest(next) {
  set(next); level(0.06); clearTimeout(resting); clearTimeout(getting); clearTimeout(asking)
  resting = setTimeout(() => { audio.pause(); ctx?.suspend().catch(() => {}); sounding('music', false) }, 250)
  if (next === 'failed') asking = setTimeout(ask, AGAIN)
}
// 出了隧道、連上網路就自己接著放
async function ask() {
  try { await fetch(site('data/music.json'), { method: 'HEAD', cache: 'no-store' }) } catch { if (state === 'failed') asking = setTimeout(ask, AGAIN); return }
  if (state === 'failed') play()
}
const skip = () => { load(); set('loading'); start() }

function rolling() {
  if (!live()) return
  fails = 0; set('playing')
  clearTimeout(getting); getting = setTimeout(fetchNext, 5000)   // 連按下一首的不必每首都抓
}
audio.addEventListener('playing', rolling)
// 停妥之後又動起來，是鎖定畫面、耳機或鍵盤上的播放鍵
audio.addEventListener('play', () => { if (!live() && ctx?.state !== 'running') play() })
audio.addEventListener('ended', () => live() && skip())
audio.addEventListener('error', () => { if (!live()) return; if (++fails < Math.min(TRIES, list.length)) skip(); else rest('failed') })
// 不是我們停的：剛收到背景就被系統停掉的，回來再接著放；鎖定畫面按暫停、來電、拔耳機的不搶
audio.addEventListener('pause', () => {
  if (!live() || audio.ended || !audio.paused) return
  cut = document.hidden && performance.now() - hiddenAt < 1500
  rest('off')
})
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = performance.now(); else if (cut) play(); else if (live()) wake() })
addEventListener('pagehide', () => { if (live()) { audio.pause(); cut = true; rest('off') } })
addEventListener('pageshow', () => { if (cut && !document.hidden) play() })
// iPhone 要真的點一下才准出聲。音樂面板裡的鈕自己會處理；手指按踏板與把手不會有 click，看放開的那一下
for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, ({ type, target }) => {
  if (live()) wake(); else if (waiting && !muted && (type !== 'touchend' || target.closest?.('.dc-root')) && !target.closest?.('.mu-box')) play()
}, true)

// 放在 App 裡由 App 的播放器放，這裡只顯示曲名、轉達按鍵
let far = { playing: false, title: '', ...boot.music }, turned = -1e4   // vol：App 的音樂音量，舊版 App 不給；turned：上次在這裡調音量的時間
const beside = () => { if (inApp) RailSpeaker.share('music', far.playing) }   // App 的配樂在放，車聲就跟它一起放
beside()
hear('music', m => { far = performance.now() - turned < 800 ? { ...m, vol: far.vol } : m; beside(); for (const f of ears) f() })   // 正在拉滑桿，App 回的是稍早的位置
const tell = (op, more) => post({ type: 'music', op, ...more })

export const now = () => native() ? { state: far.playing ? 'playing' : 'off', on: far.playing, name: far.title, vol: far.vol, list: '' } : ({ state, on: live(), name: name(), vol, list: carol ? '' : using()?.id ?? '', carols: !!carol })
/** 有歌的歌單，照首頁的順序：[{ id, family }]。清單還沒下載就先去拿 */
export const lists = async () => { await songs(); return catalog.pools.filter(p => p.tracks.length).map(({ id, family }) => ({ id, family })) }
/** 選歌單，空字串是隨機。正在放就馬上換，沒在放就開始放 */
export async function choose(id) {
  chosen = id; save(LIST, id)
  if (fill() || !live()) await play(true)
}
export const listen = f => ears.add(f)
export function toggle() {
  if (native()) return tell('toggle')
  if (!live()) return play()
  save(carol ? CAROL : ON, '0'); rest('off')
}
export const next = () => native() ? tell('next') : play(true)
export function volume(v) {
  if (native()) { far.vol = v; turned = performance.now(); return tell('volume', { value: v }) }
  vol = v; level(0.05); save(SHARED, JSON.stringify({ ...shared(), vol }))
}
/** 開聖誕老人的雪橇換成聖誕歌，下車接回原本的那一首。預設會放；關掉的話下次也不放，跟平常的音樂分開記 */
export function carols(on) {
  if (on === !!carol) return
  let go
  if (on) {
    const was = inApp ? far.playing : live() || waiting
    if (inApp && was) tell('toggle')
    carol = { on: was, list, at, loaded, sec: audio.currentTime || 0 }
    list = [CAROLS[0], ...shuffle(CAROLS.slice(1))]; at = -1; playing = ''; go = !quiet()
  } else {
    const was = carol
    ;({ list, at, loaded } = was)
    carol = null; back = at < 0 ? null : was.sec; playing = list[at] ?? ''
    fill()                              // 開車途中通行證確認了、到期了，現在換歌單
    if (inApp && was.on) tell('toggle')
    go = !inApp && was.on
  }
  forget(); waiting = false
  held = !!go && muted                  // 關著聲音就先記著，取消靜音再放
  if (go && !muted) play(on)
  else if (live()) rest('off')
  else for (const f of ears) f()
}
/** 遊戲的靜音：停在那一秒，取消靜音再接著放 */
export function mute(on) {
  if (inApp && muted !== on) tell('mute', { on })
  if (native()) { muted = on; return }
  muted = on
  if (on && (live() || state === 'failed')) { held = true; rest('off') } else if (!on && (held || waiting)) play()
}
/** 先小聲幾毫秒，時間到自己回來 */
export function duck(ms) {
  const end = performance.now() + ms
  if (end < lowTo) return
  if (native()) { if (far.playing && end - lowTo > 150) { lowTo = end; tell('duck', { ms }) } return }
  lowTo = end; clearTimeout(lifting)
  if (!low) { low = true; level(0.08) }
  lifting = setTimeout(() => { low = false; level(0.5) }, ms)
}
export const event = type => { if (CUES[type]) duck(CUES[type]) }
