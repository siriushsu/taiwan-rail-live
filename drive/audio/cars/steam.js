// 蒸汽機車。欄位說明在 base.js
import { whistle } from './base.js'

// 公開資料：動輪直徑（公尺）、動輪每轉幾拍。Shay 是三缸，曲軸一轉六拍，經 2.563 的齒輪比帶動車輪
export const KNOWN = {
  ck101: { wheel: 1.25, beats: 4 }, ck124: { wheel: 1.4, beats: 4 }, ct250: { wheel: 1.75, beats: 4 }, dt668: { wheel: 1.4, beats: 4 },
  shay31: { wheel: 0.699, beats: 6 * 2.563 },
}

// ---- 真車錄音 ----
// 這幾款車在駕駛室裡的聲音沒有錄音，全部是借的：排氣單拍、滾動、嘶聲、鏟煤、接縫是英國保存鐵路的二缸機車，氣泵是普魯士 P8，
// 汽缸排水是美國的 Shay（安全閥也用這支），氣軔與閘瓦是加拿大的客車跟一列沒寫車型的車
const CAB = {
  cab: { clip: 'steam-cab-room', gain: 0 }, steamHiss: { clip: 'steam-cab-hiss', gain: -6 }, tools: { clip: 'steam-cab-parts', gain: -3 }, joint: { clip: 'steam-cab-parts', hit: [9, 10] },
  pump: { clip: 'steam-airpump', gain: -5 }, safety: { clip: 'steam-cocks', gain: 0, from: 1.5, loop: [2, 4.9], end: 4.9 }, cocks: { clip: 'steam-cocks', gain: -7 },
  release: { clip: 'airbrake-release', gain: -3 }, hiss: { clip: 'airbrake-release', gain: -2 }, puff: { clip: 'airbrake-puff', hit: 1 }, dump: { clip: 'airbrake-dump', gain: -3 }, brakeSqueal: { clip: 'brake-squeal', gain: -7 },
}
// 汽笛：C57 跟 CT273 同型，CT250 借用；D51 跟 DT668 同型；C11 借給兩款水櫃機車；美國的 Shay 借給阿里山的 Shay。沒載到錄音時的合成音高照這幾支量
const C57 = { clip: 'steam-whistle-c57-bysa', gain: -0.5, from: 0.35 }, D51 = { clip: 'steam-whistle-d51-bysa', gain: 0, from: 0.3 }, C11 = { clip: 'steam-whistle-c11-bysa', gain: -2.5, from: 0.45 }
const SHAY = { clip: 'shay-whistle', gain: -3, from: 0.85, loop: [0.98, 1.22], end: 1.3 }

// ---- 以下是遊戲設定 ----
// rate、gain：排氣單拍的音高倍率與大小，汽缸越小拍子越高越輕。pass：會車多大聲，借台鐵的錄音
const bank = (rate, gain, shots, pass = -3, roll = { rate: 0.7, gain: -2.9 }) => ({ roll: [{ clip: 'steam-cab-roll', ...roll }], pass: { clip: 'tra-pass', gain: pass }, shots: { beats: { clip: 'steam-beats', rate, gain }, ...CAB, ...shots } })
// 坐到後面的客車裡，滾動換成車廂裡錄的：台鐵的電聯車與客車；窄軌的兩款借阿里山林鐵的客車
const COACH = [{ clip: 'tra-roll-low', level: [[0, -38], [4, -37], [8, -34.4], [12, -32], [16, -30], [20, -28.3], [25, -26.5]] }, { clip: 'coach-roll', level: [] }]
const NARROW = [{ clip: 'afr-coach', level: [[0, -48], [1, -42], [2.5, -37], [5.5, -32.5], [9.7, -29]] }]
const OUTSIDE = { roll: -1.5, steam: 1.5, air: 2, horn: 0, joint: 2 }
// 小車整體小一號，走的是短鋼軌
const small = (rate, gain, pass, shots) => bank(rate, gain, { steamHiss: { clip: 'steam-cab-hiss', gain: -9 }, ...shots }, pass, { gain: -6 })
const LITTLE = { doors: 'hand', joint: [10, 0.13], seats: { cab: { horn: -3 }, salon: { horn: -15 }, outside: { ...OUTSIDE, horn: -3 } } }
// 坐在窄軌的客車裡過彎：照林鐵車廂裡的錄音，尖叫幾乎聽不到。squeal 是尖叫、rub 是輪緣磨軌
const aboard = (squeal, rub) => ({ ...LITTLE.seats, salon: { ...LITTLE.seats.salon, squeal, rub } })
// 輪軸離車頭幾公尺，照輪列約略排；at 是駕駛室的位置，離得越遠越小聲
const axles = (at, ...list) => list.map(m => [m, Math.min(1, 3 / Math.abs(m - at))])
const PACIFIC = axles(12, 2.2, 4, 6, 7.9, 9.8, 12.2, 14.2, 15.9, 17.6, 19.3, 22.4, 24.6), MIKADO = axles(12, 2.4, 5, 6.5, 8.1, 9.6, 12, 14.2, 15.8, 17.5, 19, 21.9, 24.1)

export const KIND = {
  steam: { wheel: 1.2, beats: 4, chuff: -24, bull: 0, roll: -26, wind: -40, fan: -54, hum: -99, tread: true, auto: true, heavy: true, guard: 'whistle', pump: 'steam', joint: [25, 0.12], horn: whistle(349, 440, 523), seats: { outside: OUTSIDE }, coach: COACH },
}

// 騰雲號、糖鐵 346 的動輪直徑與汽笛音高查不到，是估的。Shay 的 whirr 是齒輪聲：齒輪比 2.563 當成 41 齒配 16 齒，每公尺咬合 18.7 次
export const CAR = {
  ck101: { horn: whistle(370, 474, 564), axles: axles(8.5, 1.4, 3.3, 4.8, 6.3, 8.3, 12.2, 14.2), bank: bank(1.12, -3.5, { horn: C11 }) },
  ck124: { horn: whistle(370, 474, 564), axles: axles(9, 1.7, 3.8, 5.6, 7.4, 9.5, 13.9, 16.1), bank: bank(1.08, -3.5, { horn: C11 }) },
  ct250: { horn: whistle(356, 430, 546), axles: PACIFIC, bank: bank(1, -2.5, { horn: C57 }) },
  dt668: { horn: whistle(362, 464, 544), chuff: -23, axles: MIKADO, bank: bank(0.94, -2.5, { horn: D51 }) },
  tengyun: { ...LITTLE, wheel: 0.9, chuff: -26, horn: whistle(587, 740), axles: axles(4.5, 1.6, 3.6, 8, 9.4), bank: small(1.25, -5, -6) },
  tsc346: { ...LITTLE, seats: aboard(-20, -4), coach: NARROW, wheel: 0.78, chuff: -25, horn: whistle(554, 698), axles: axles(4.8, 1.6, 2.6, 3.6, 7.5, 8.6), bank: small(1.35, -5, -12) },
  shay31: { ...LITTLE, seats: aboard(-25, -10), coach: NARROW, chuff: -24, horn: whistle(392, 494, 587), flange: -23, whirr: [[18.7, -23, 2, 5, 0.1]], axles: axles(6, 1.2, 2.4, 6.4, 7.6, 11, 12.1), bank: small(1.3, -4, -12, { horn: SHAY, squeal: { clip: 'afr-squeal', gain: 0 } }) },
}

// 同型或共用機件的車
export const SAME = { ct273: 'ct250' }
