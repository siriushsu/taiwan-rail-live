// 捷運、無人駕駛線、輕軌。欄位說明在 base.js
import { electric, inverter } from './base.js'

// 公開資料：齒輪比、大齒輪齒數、輪徑（公尺）
export const KNOWN = {
  c301: { gear: 6.67 }, c321: { wheel: 0.85 }, c371: { gear: 6.31 }, airportlocal: { gear: 101 / 16, bull: 101 },
  c341: { wheel: 0.85, gear: 7.1, bull: 105 },   // 由行駛錄音的頻譜量得
}

// ---- 以下是遊戲設定 ----
// 文湖線與輕軌停著時車內很安靜，合成的空壓機與排氣會蓋過去，在車裡再小一點
const HUSH = { cab: { air: -6 }, salon: { air: -6 } }
export const KIND = {
  metro: { wheel: 0.85, gear: 6.3, bull: 100, mesh: -41, motor: -39.5, joint: [75, 0.055], flange: -26, fan: -33, horn: electric(440, 554) },
  agt: { deep: 5, wheel: 1, gear: 12, bull: 64, base: 0, rubber: true, mesh: -46, motor: -38.5, roll: -23, joint: [30, 0.05], flange: 0, fan: -36, seats: HUSH, horn: electric(494, 622) },
  tram: { wheel: 0.6, gear: 6.9, bull: 76, base: 1.8, mesh: -47, motor: -49, roll: -23, joint: [18, 0.045], flange: -25, fan: -37, seats: HUSH, bell: true, oil: true, horn: electric(523, 659) },
}

// ---- 真車錄音 ----
// 一組是同一趟車上錄的，車型依聲音推定。321、371、高雄捷運、機場捷運普通車、文湖線兩款是本車，其他款借最接近的一組。
// 馬達不在組裡：只有同廠牌的才借，其他用合成。level 是 [車速 m/s, dBFS]
const doors = (clip, gain = 0, close = 1) => ({ doorOpen: { clip, hit: 0, gain }, doorClose: { clip, hit: close, gain } })
const motors = (gain, ...clips) => clips.map(clip => ({ clip, gain }))
// 捷運的滾動是在隧道裡錄的，地面沒有錄音，推定跑起來小 4.5 dB；慢慢走時本來就只聽到空調，讓給 room 那一支
const ground = level => level.map(([v, x]) => [v, x - (v < 7 ? 8 : 4.5)])
const rolls = (clip, level) => ({ roll: [{ clip, level: ground(level) }], tunnel: [{ clip, level }] })

const C321 = {
  ...rolls('c321-roll', [[0, -32.6], [4, -32.5], [6, -32.2], [8, -31.6], [10, -30.7], [12, -29.5], [14, -28.2], [16.3, -26.6]]),
  room: { clip: 'c321-room', level: -33.4 }, open: { clip: 'c321-open', level: -30 }, shots: doors('c321-doors'),
}
const C371 = {
  ...rolls('c371-roll', [[0, -34.6], [4, -34.4], [6, -33.7], [8, -32], [10, -28.9], [12, -26], [14, -24.3], [16, -22.9], [18, -21.7], [19.9, -20.8]]),
  room: { clip: 'c371-room', level: -34 }, open: { clip: 'c371-open', level: -33.5 }, shots: doors('c371-doors'),
}
const KRTC = {
  ...rolls('krtc-roll', [[0, -32.8], [4, -32.4], [6, -31.5], [8, -30], [10, -28.1], [12, -26.3], [14, -24.8], [16, -23.3], [18.2, -21.7], [22.2, -20.5]]),
  room: { clip: 'krtc-room', level: -32.8 }, open: { clip: 'krtc-open', level: -29.6 }, shots: doors('krtc-doors', -6),
}
// 機場捷運只錄到時速 39，那時隧道與高架一樣大。再快借台鐵 EMU800 時速 38～102 的錄音，大小是推的。
// 那支的中高音比較悶，用 ROAR 補：一排跟著車速走的窄噪音，密到聽起來是一片轟隆，兩支才接得上
const fast = level => [{ clip: 'tymc-roll', level: [[0, -31], [4, -30.9], [8.5, -30.6], ...level] }, { clip: 'emu800-roll-1', level: [] }]
const ROAR = Array.from({ length: 18 }, (_, i) => [20 * 1.15 ** i, -46 - 1.4 * i, 2.4, 0, 1])
const TYMC = {
  roll: fast([[10.6, -30.1], [14, -28], [18, -26.5], [22, -25], [28, -23.5]]), tunnel: fast([[10.6, -29.9], [14, -27], [18, -24.6], [22, -23], [28, -21.2]]),
  room: { clip: 'tymc-room', level: -31.5 }, shots: doors('tymc-doors', -5),
}
// 文湖線：月台門的提示音兩款車共用。VAL256 那一趟錄得比較大，整組往下收
const WENHU = {
  roll: [{ clip: 'wenhu-roll' }], tunnel: [{ clip: 'wenhu-roll', gain: 1 }], room: { clip: 'wenhu-room', level: -36.3 }, open: { clip: 'wenhu-open', level: -39.3 },
  shots: { ...doors('wenhu-doors'), screen: { clip: 'val256-tones', hit: 1 } },
}
const VAL = {
  roll: [{ clip: 'val256-roll-run', gain: -4 }, { clip: 'val256-roll-steady', gain: -4 }],
  tunnel: [{ clip: 'val256-roll-tunnel', gain: -4, level: [[0, -33], [4, -33], [7.5, -31.5], [10, -29.5], [12.5, -28], [14.4, -26.4], [16.5, -25.3], [19, -23.6]] }, { clip: 'val256-roll-run', level: [] }],
  motor: [...motors(-4, 'val256-motor-up', 'val256-gear'), ...motors(-6.5, 'val256-motor-down')],
  room: { clip: 'val256-room', level: -36 }, open: { clip: 'val256-room-open', level: -36 },
  shots: { ...doors('val256-doors', -7, 2), beep: { clip: 'val256-tones', hit: 0 }, screen: { clip: 'val256-tones', hit: 1 } },
}
// 輕軌車內借荷蘭鹿特丹的 Citadis，滾動只有一種車速（多快不明），大小隨車速的變化是推的。會車與高雄的電鈴是高雄輕軌路旁錄的
const TRAM = {
  roll: [{ clip: 'citadis-roll-fixed', level: [[0, -50], [1, -44], [3, -38], [5.5, -34], [8.5, -31], [11, -29], [14, -27.2], [19.4, -24.6]] }],
  room: { clip: 'citadis-room', level: -37 }, open: { clip: 'citadis-room-open', level: -35.5 }, pass: { clip: 'klrt-pass-bysa', gain: 3 },
  shots: { ...doors('citadis-doors', 5, 2), squeal: { clip: 'citadis-squeal', gain: 5 }, joint: 'citadis-joint' },
}
const KLRT = { ...TRAM, shots: { ...TRAM.shots, bell: { clip: 'klrt-bell-bysa', gain: 18, every: [1.05] } } }

// ---- 各款車 ----
// 有本車錄音的，whirr、drive、body 對著錄音調，用在錄音沒錄到的開法；沒有錄音的，變頻器的音高是遊戲設定，只為了聽得出是不同款
const FLOOR = (g, f = 1500) => [['cut', 45], ['low', 160, 2], ['peak', 420, 2, 0.9], ['high', f, g, 0.6], ['stop', 6500]]
// 高雄捷運與北捷 341 都是西門子，推定馬達相近
const SIEMENS = {
  motor: -35, whirr: [[13.3, -47.5, 1], [17.2, -50.5, 1], [23.9, -45.5, 3], [191.5, -48, 1, 4]],
  drive: inverter([[24, 1000], [40, 1000, 4], [61, 1000, 7], [999, 1, -14]], { pair: 0.9, rub: 2, lines: [[3000, -49, 6, 61, 1]] }),
}

export const CAR = {
  c301: { bank: C371, fan: -34, drive: inverter([[34, 660], [56, 15], [74, 5], [999, 1]]) },
  c321: {
    bank: { ...C321, motor: motors(2.5, 'c321-up', 'c321-down', 'c321-gear') }, bull: 105, gear: 6.27, roll: -24, motor: -40, body: { eq: FLOOR(-3) },
    whirr: [[7.2, -44, 1], [12, -51, 2.7], [14.4, -49, 1], [19.2, -51.5, 1], [21.6, -50.5, 2], [26.4, -48.5, 2.7], [45.5, -49.5, 0.7], [134.4, -51.5, 1, 6]],
    drive: inverter([[21, 360], [33, 400, -6], [43, 9], [53, 3], [999, 1, -20]], { rub: 0.7, pair: 0.7, lines: [[6, -42, 8, 36], [6, -38, 32, 50], [12, -49, 32, 50], [18, -47, 30, 44]] }),
  },
  c341: { bank: { ...C321, motor: motors(0, 'krtc-up', 'krtc-down', 'krtc-gear') }, ...SIEMENS },
  c371: {
    bank: { ...C371, motor: motors(1.5, 'c371-up', 'c371-down') }, roll: -18.5, passing: -19, fan: -34, motor: -43, body: { eq: FLOOR(-9, 2200) },
    whirr: [[30.6, -50, 2], [81.2, -47, 0.8, 0, 1], [96.9, -45.5, 0.9, 10], [120.3, -50, 0.8, 0, 1]],
    drive: inverter([[44, 825], [999, 1, -20]], { rub: 0.7, spread: 0.1, pair: 0.7, regen: { modes: [[58, 802, 9], [999, 1, -20]], spread: 0.03 } }),
  },
  kaohsiung: { bank: { ...KRTC, motor: motors(1.5, 'krtc-up', 'krtc-down', 'krtc-gear') }, roll: -19, ...SIEMENS },
  wenhu: {
    bank: { ...WENHU, motor: motors(1.5, 'wenhu-up', 'wenhu-down', 'wenhu-gear') },
    motor: -55, whirr: [[15.3, -45, 1.5], [30.6, -42, 1.5], [61.5, -52, 1.5]], drive: inverter([[66, 1500], [999, 1]], { trim: -1 }),
  },
  val256: { bank: VAL, gear: 9.64, motor: -42, whirr: [[27.6, -48, 1.5], [55.3, -50, 1.5], [82.9, -50, 1.5]], drive: { type: 'chopper', hz: 360, trim: 0 } },
  airportlocal: {
    lift: 3.5, deep: 3.5, bank: { ...TYMC, motor: motors(-5, 'tymc-down') }, whirr: [[83.1, -51, 0.2, 4, 0.1], [100.6, -63, 0.2, 4], ...ROAR],
    drive: inverter([[70, 828], [999, 1]], { trim: -19 }), horn: electric(466, 587),
  },
  y100: { lift: 3.5, deep: 3.5, bank: KRTC, drive: inverter([[54, 1400], [76, 15], [999, 1]], { trim: -1 }), bull: 92 },
  sanying: { lift: 3.5, deep: 3.5, bank: KRTC, drive: inverter([[62, 1600], [999, 1]], { trim: -2 }), bull: 88, mesh: -44 },
  taichung: { lift: 3.5, deep: 3.5, bank: TYMC, whirr: [[36, -43, 1.5, 9], ...ROAR], drive: inverter([[90, 2100], [999, 1]], { trim: -5 }) },
  // 淡水行政中心錄到的停車聲只給淡海，安坑仍用原有的滾動與門聲。
  ankeng: { bank: TRAM },
  danhai: { bank: { ...TRAM, shots: { ...TRAM.shots, brakeSqueal: { clip: 'danhai-brake-bysa', gain: -11 } } }, drive: inverter([[84, 2300], [999, 1]]) },
  caf: { bank: KLRT, drive: inverter([[70, 1900], [999, 1]]), bull: 70 },
  citadis: { bank: KLRT, drive: inverter([[96, 1700], [999, 1]], { trim: -8.5 }), bull: 82, horn: electric(587, 740) },
}

// 同型或共用機件的車。381 沒有錄音，跟 371 同廠牌，推定聽起來一樣
export const SAME = { c381: 'c371', cr381a: 'c371', kaohsiung: 'c341', airportexpress: 'airportlocal', ankeng: 'danhai' }
