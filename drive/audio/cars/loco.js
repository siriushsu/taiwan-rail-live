// 電力機車、柴油機車、柴油客車、林鐵柴油機車。欄位說明在 base.js
import { DIESEL, air, cascade, inverter, phase } from './base.js'

// 公開資料：齒輪比、輪徑（公尺）、引擎的汽缸數、衝程與最高轉速
export const KNOWN = {
  e500: { wheel: 0.924, gear: 3.913 },
  dr1000: { cyl: 6, stroke: 4, max: 2100 }, dr2700: { cyl: 6, stroke: 4, max: 2100 }, dr2800: { cyl: 6, stroke: 4, max: 2100 },
  r20: { cyl: 12, stroke: 2 }, r100: { cyl: 12, stroke: 2, max: 900 }, r200: { cyl: 16, stroke: 4, max: 1800 },
  s200: { cyl: 8, stroke: 2 }, s400: { cyl: 8, stroke: 2 }, dhl100: { cyl: 12, stroke: 4 },
}

// ---- 真車錄音 ----
// 一組滾動共用一張音量表：[[車速 m/s, dBFS], …]
const roll = (level, ...clips) => clips.map((x, i) => ({ ...(x.clip ? x : { clip: x }), level: i ? [] : level }))
// 氣軔：加拿大 VIA 列車、一列沒寫車型的車；會車：E500 牽引的列車，臺南路旁錄的
const AIR = { release: { clip: 'airbrake-release', gain: -4 }, hiss: { clip: 'airbrake-release', gain: -2 }, puff: { clip: 'airbrake-puff', hit: 1 }, dump: { clip: 'airbrake-dump', gain: -3 } }, PASS = { clip: 'tra-pass', gain: -1 }, TURNOUT = { clip: 'tra-coach-turnout', gain: -3 }
// 機車拉的客車，車廂裡錄的：14～17 m/s、隧道與道岔是莒光號，其他車速借電聯車
const COACH = {
  roll: roll([[0, -38], [4, -37], [8, -34.4], [12, -32], [16, -30], [20, -28.3], [24, -26.8], [29, -25.4]], 'tra-roll', 'tra-coach-roll'),
  tunnel: roll([[9, -27.5], [12, -25.3], [16, -23.7], [20, -23], [24, -22.6], [29, -22.2]], 'tra-coach-tunnel'), pass: PASS,
  shots: { ...AIR, joint: 'tra-joint', turnout: TURNOUT, brakeSqueal: { clip: 'brake-squeal', gain: -9 } },
}
// 內灣線、平溪線車廂裡錄的（DR1000 是依路線與聲音推定）：行走引擎只有低音，轟聲在滾動那一層；22 m/s 以上借區間車
const d6 = gain => ['idle', 'p1', 'p2', 'p3', 'p5', 'p6', 'rev-up', 'rev-down'].map(x => ({ clip: 'dr1000-' + x, gain, dull: true }))
const D1000 = ['dr1000-roll-low', 'dr1000-roll-mid', 'dr1000-roll-high', 'commuter-roll']
const RAILCAR = {
  roll: roll([[0, -37], [1.5, -36.3], [3.5, -34.3], [5, -33.6], [7.5, -32.6], [12, -33], [16, -30.8], [22, -27.6], [26, -25.8], [30, -24.6]], ...D1000),
  // 內灣線隧道裡只比外面大 3 dB 左右，用同一組素材加大
  tunnel: roll([[0, -35], [3.5, -32], [7.5, -29.8], [12, -29.6], [16, -27.8], [22, -24.8], [30, -22.6]], ...D1000),
  room: { clip: 'dr1000-room', level: -35 }, engine: d6(-5), pass: PASS, shots: { release: AIR.release, joint: 'dr1000-joint', turnout: TURNOUT },
}
// 柴油特急車廂裡錄的（車型是推定），發電引擎的低鳴本來就在裡面；8 m/s 以下沒錄到，用 8.6 m/s 那段放慢
const D2800 = ['dmu-roll-1', { clip: 'dmu-roll-1', rate: 0.55 }, 'dmu-roll-2']
const DMU = {
  roll: roll([[0, -42], [2, -40], [5, -34.5], [8.6, -30.5], [15, -29.3], [17, -28.6], [24, -26.6], [28, -25.2]], ...D2800),
  tunnel: roll([[0, -38], [5, -31.5], [8.6, -27.5], [15, -26.3], [20, -24.6], [28, -22.4]], ...D2800),
  room: { clip: 'dmu-room', level: -31 }, engine: d6(-4), pass: PASS, shots: { release: AIR.release, joint: 'dr1000-joint', turnout: TURNOUT },
}
// 加拿大太平洋鐵路的 GP38-2（EMD 645，十六缸）與 Class 66（EMD 710，十二缸），軌道旁錄的，借來當台鐵 EMD 機車的引擎。[缸數換算, dB]：怠速、第 2 段、第 7 段
const emd = (idle, low, high) => ({ wall: 800, seats: { cab: { engine: -1.5 }, outside: { engine: -1 } }, bank: { ...COACH, engine: [['emd645-idle', idle], ['emd645-n2', low], ['emd710-n7', high]].map(([clip, [rate, gain]], i) => ({ clip, rate, gain, dull: !i })) } })
// 林鐵柴油機車在外面錄的，最高錄到 990 轉
const V12 = { cyl: 12, idle: 698, max: 1200, whine: 0, roots: 0, wall: 500, seats: { cab: { engine: -4 }, outside: { engine: -4 } } }
const v12 = [{ clip: 'afr-idle', gain: -6 }, { clip: 'afr-p2', gain: 7.5, part: [2.7, 5.7] }, { clip: 'afr-rev', gain: -2.5 }, { clip: 'afr-compressor', gain: -6, pump: true }]

// ---- 以下是遊戲設定 ----
export const KIND = {
  dmu: { ...DIESEL, deep: 6.3, idle: 661, whine: 0, bull: 60, mesh: -47, roll: -23, tread: true, joint: [25, 0.07], pump: 'piston', horn: air(400), bank: RAILCAR },
  'loco-electric': { drive: { ...cascade, trim: 6 }, bull: 78, wheel: 1.05, motor: -39.5, mesh: -41, roll: -24, fan: -31, hum: -40, tread: true, auto: true, heavy: true, pump: 'piston', seats: { cab: { aux: 3 } }, joint: [25, 0.12], horn: air(277, 330, 415), bank: COACH },
  'loco-diesel': { ...DIESEL, idle: 315, max: 835, fan: -37, engine: -21.5, whine: 0, roots: 12, tone: [[48, 0.022, 1, 0.9], [96, 0.016, 0.9, 1], [188, 0.009, 0.7, 0.6], [330, 0.005, 0.3, 0.4]], bull: 62, wheel: 1, mesh: -46, roll: -25, tread: true, auto: true, heavy: true, pump: 'piston', joint: [25, 0.13], horn: air(277, 330, 415), bank: COACH },
  forest: {
    ...DIESEL, ...V12, engine: -22, tone: [[70, 0.015, 1, 0.9], [140, 0.011, 0.8, 1], [260, 0.006, 0.6, 0.5]], wheel: 0.71, bull: 46, base: 1.6, mesh: -46, roll: -27, wind: -60, tread: true, auto: true, heavy: true, pump: 'piston', joint: [10, 0.08], flange: -33, horn: air(311, 415), guard: 'whistle',
    seats: { ...V12.seats, salon: { squeal: -28 } },   // 車廂裡的錄音過彎幾乎沒有尖叫
    // 客車車廂裡錄的那支車速定不出來，照音量表變大小
    bank: { roll: roll([[0, -48], [1, -42], [2.5, -37], [5.5, -32.5], [9.7, -29]], 'afr-coach'), engine: v12, shots: { ...AIR, joint: { clip: 'afr-rattle', gain: -7 }, squeal: { clip: 'afr-squeal', gain: 3 }, horn: 'afr-horn', spit: 'afr-spit' } },
  },
}

export const CAR = {
  dr1000: { bank: { ...RAILCAR, aux: [{ clip: 'dr1000-gen', gain: -5 }] } }, dr2700: { idle: 580, mesh: -44, engine: -22.5 }, dr2800: { bank: DMU, joint: [25, 0.02] }, dr3000: {}, dr3100: { engine: -24.5 },
  e100: { drive: { ...phase, trim: 6 }, bull: 84 }, e200: {}, e300: { bull: 76 }, e400: { bull: 72 },
  // 汽笛 402 Hz 是從 E500 牽引的列車錄音量的；不設踏面煞車，閘瓦的尖叫也拿掉
  e500: { drive: inverter([[22, 520], [38, 15], [54, 9], [72, 5], [999, 1]], { trim: -1 }), bull: 90, fan: -31, tread: false, auto: false, pump: 'screw', horn: air(402), bank: { ...COACH, shots: { ...COACH.shots, horn: { clip: 'e500-horn', gain: 5.5 }, brakeSqueal: [] } } },
  // 怠速只有 275 轉，照 0.75 算會慢得像慢轉的錄音帶
  r20: { ...emd([0.85, -13], [0.75, -15], [1, -10]), idle: 275, engine: -22, horn: air(262, 330, 392) }, r100: { ...emd([0.75, -13], [0.75, -15], [1, -10]), engine: -22 },
  r200: { idle: 600, wall: 900, engine: -25, roots: 0, whine: 30, drive: inverter([[26, 500], [48, 11], [68, 5], [999, 1]], { trim: -4 }), motor: -44.5, horn: air(311, 370, 494) },
  // 八缸：十六缸錄音裡最響的是每轉 8 次，剛好就是八缸的點火，不必換算；十二缸那支最響的是每轉 6 次，換成 8 次
  s200: { ...emd([1, -13], [1, -16], [1.33, -10]), idle: 275, engine: -22 }, s400: { ...emd([1, -18], [1, -16], [1.33, -10]), max: 900, engine: -22 },
  dhl100: { ...V12, engine: -22.5, horn: air(330), bank: { ...COACH, engine: v12 } },
  dl25: {}, dl38: { engine: -24 }, dl39: { engine: -24 }, dl45: {},
  // 糖鐵的小機車沒有錄音，借林鐵的；車輪與引擎都小一號，汽笛高一點。尺寸查不到，是估的
  tschitachi: { wheel: 0.61, idle: 640, max: 1500, engine: -24, horn: air(370) }, tscdiema: { wheel: 0.56, idle: 700, max: 1800, engine: -25, horn: air(415) },
  // 勝利號是單節柴油客車，也沒有錄音，借同一組
  tscvictory: { wheel: 0.6, idle: 620, max: 1700, engine: -25, horn: air(392) },
}

// 同型或共用機件的車
export const SAME = { dr3000: 'dr2800', dr3100: 'dr2800', mingri: 'e400', shanhai: 'e200', pingyuan: 'e200', r150: 'r100', r180: 'r100', blue: 'r100' }
