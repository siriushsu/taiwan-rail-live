// 台鐵電聯車、推拉式、高鐵、聖誕列車。欄位說明在 base.js
import { air, electric, inverter, phase } from './base.js'

// 公開資料：齒輪比、大齒輪齒數、輪徑（公尺）。EMU800 與普悠瑪的輪徑是從錄音的音高量出來的
export const KNOWN = {
  emu200: { wheel: 0.86 }, emu300: { gear: 65 / 14, bull: 65 }, emu400: { wheel: 0.86 },
  emu500: { wheel: 0.86, gear: 122 / 28, bull: 122 }, emu700: { wheel: 0.86, gear: 99 / 14, bull: 99 },
  emu800: { wheel: 0.83, gear: 85 / 14, bull: 85 }, emu900: { gear: 6.105 }, emu3000: { gear: 96 / 17, bull: 96 },
  temu1000: { gear: 88 / 17, bull: 88 }, temu2000: { wheel: 0.857, gear: 84 / 15, bull: 84 },
  '700t': { wheel: 0.86, gear: 2.79 }, shinkansen0: { gear: 2.17 },
}

// ---- 錄音：哪一款車用哪幾支。素材的來歷在 ../bank.js ----
// 好幾支接成一張車速對照：音量表整張寫在第一支
const chain = (level, first, ...rest) => [{ clip: first, level }, ...rest.map(clip => ({ clip, level: [] }))]
const shift = (level, d) => level.map(([v, x]) => [v, x + d])   // 整張表加幾 dB
const at = (clip, gain = 0, hit) => ({ clip, gain, hit })
// 台鐵月台錄到的排氣聲只取氣流質地，時機和強弱由各車煞車缸壓力決定。
const TRACK = { joint: at('tra-joint'), turnout: at('puyuma-turnout') }, PASS = at('tra-pass', -1)
const DOORS = { doorOpen: at('emu700-doors', -8, 0), doorClose: at('emu700-doors', -8, 1) }, CABIN = { room: { clip: 'emu700-room', level: -35 }, open: { clip: 'emu700-open', level: -33 } }

// 早期的電聯車與推拉式：滾動借莒光號客車（14～17 m/s）與通勤電聯車，兩支的車型都未確認
const COACH = [[0, -38], [4, -37], [8, -34.4], [12, -32], [16, -30], [20, -28.3], [24, -26.8], [29, -25.4]], COACHT = [[0, -33.5], [4, -32.7], [8, -30.3], [12, -28.1], [16, -26.3], [20, -24.8], [24, -23.5], [29, -22.4]]
const coach = { roll: chain(COACH, 'tra-coach-roll', 'tra-roll'), tunnel: chain(COACHT, 'tra-coach-tunnel', 'tra-roll'), ...CABIN, pass: PASS,
  shots: { ...TRACK, turnout: at('tra-coach-turnout', -5), release: at('tra-vent', -1), brakeSqueal: at('brake-squeal', -4) } }
// 通勤電聯車：滾動的車型未確認；停站與車門是 EMU700
const LOCAL = [[0, -38.2], [2, -37.9], [4, -37], [6, -35.8], [8, -34.6], [10, -33.3], [12, -32.2], [14, -31.1], [16, -30.1], [18, -29.2], [20, -28.4], [22, -27.6], [24, -26.9], [26, -26.2], [27.5, -25.8]]
const local = { roll: chain(LOCAL, 'tra-roll'), ...CABIN, pass: PASS, shots: { ...DOORS, ...TRACK, release: at('tra-vent', -1) } }
// EM527 機電更新車。出力、電軔錄音只覆蓋能辨識齒輪音高的車速，其餘交給原本的合成器。
const em527 = {
  roll: chain(LOCAL, 'emu500-roll-bysa'), motor: [at('emu500-up-bysa'), at('emu500-down-bysa')],
  room: { clip: 'emu500-room-bysa', level: -35 }, open: { clip: 'emu500-open-bysa', level: -33 }, pass: PASS,
  shots: { ...TRACK, release: at('tra-vent', -1), doorOpen: at('emu500-doors-bysa', -8, 0), doorClose: at('emu500-doors-bysa', -8, 1) },
}
// EMU800：滾動、馬達、開門停站、開門的滴聲是同一趟車的錄音（車型從聲音認的）；關門與空調借 EMU700。d 是給 EMU900 小幾 dB
const NEW = [[0, -30.5], [4, -30.2], [8, -29], [12, -28.4], [16, -28.2], [20, -27.4], [24, -26.3], [28, -25.2]]
const fresh = d => ({ roll: chain(shift(NEW, d), 'emu800-roll-1', 'emu800-roll-2', 'emu800-roll-fast'), room: { clip: 'emu700-room', level: -32 + d }, open: { clip: 'emu800-open', level: -31 + d }, pass: PASS, shots: { ...DOORS, ...TRACK, doorOpen: at('emu800-doors', -1, 0) } })
// 普悠瑪：都是本車，關門的兩音提示取自開門那一段。太魯閣、EMU3000 借它的滾動與車門：同樣是每側兩扇單開門，跟通勤電聯車的對開門與長嗶不同
const SINGLE = { doorOpen: at('puyuma-doors', -5, 0), doorClose: at('puyuma-doors', -5, 1) }
const PUYUMA = [[0, -32.5], [6, -31.3], [10, -29.8], [14, -29], [18, -28.2], [22, -27.2], [26, -26.8], [34, -26]], PUYUMAT = [[0, -28.5], [6, -27.7], [10, -26.4], [14, -25.8], [18, -25.3], [22, -24.5], [26, -24.3], [34, -24]]
const tilting = d => ({ roll: chain(shift(PUYUMA, d), 'puyuma-roll-1', 'puyuma-roll-2', 'puyuma-roll-fast'), tunnel: chain(shift(PUYUMAT, d), 'puyuma-roll-tunnel', 'puyuma-roll-1', 'puyuma-roll-2'), room: { clip: 'puyuma-room', level: -34 + d }, pass: PASS, shots: { ...SINGLE, ...TRACK } })
// 高鐵：地下段（9～27 m/s）與出地下站的馬達是 700T；明線、高速、車內、會車、道岔是日本 700 系
const HSR = [[0, -35], [3, -34.4], [10.5, -34.2], [15, -32.8], [19, -32.4], [22, -31.5], [28.5, -29.6], [37, -27.6], [45, -26.8], [62, -25.2], [71, -23.8], [84, -21.8]], HSRT = [[0, -32], [9, -29.5], [14, -28.5], [18, -27.4], [22, -26.9], [26.7, -26.3], [37, -24.3], [45, -22.9], [62, -20.8], [71, -19.6], [84, -18]]
const bullet = { roll: chain(HSR, 'hsr-roll-open', 'hsr-roll-low', 'hsr-roll-mid'), tunnel: chain(HSRT, 'hsr-roll-ug', 'hsr-roll-low'), room: { clip: 'hsr-room', level: -35.5 }, pass: at('hsr-pass', -5), shots: { turnout: at('hsr-switch', -5, 0) } }

// ---- 以下是遊戲設定；只有 EMU800、普悠瑪、700T 的 whirr 與 lines 是照錄音量的 ----
const FLOOR = { roll: 1, motor: 2, joint: 3, room: 1, wind: -4 }   // 客室就在轉向架上方，離車頭的風遠一點。錄音都是在客室錄的
export const KIND = {
  emu: { hum: -47, mesh: -52, joint: [25, 0.04], seats: { salon: FLOOR } },
  pushpull: { hum: -44, joint: [25, 0.05], fan: -28, gear: 3.6, bull: 90, wheel: 0.95, horn: air(311, 370), seats: { cab: { room: 4 }, salon: { motor: -20, gears: -24, horn: -12 } } },
  hsr: { doors: 'sealed', deep: 1.5, bull: 78, base: 2.5, hum: -46, mesh: -52, roll: -24, wind: -42, joint: [35, 0.008], flange: 0, horn: air(370, 466) },
}

const chopper = (hz, trim) => ({ type: 'chopper', hz, trim })
const old = { pump: 'piston', seats: { cab: { gears: 2 }, salon: FLOOR } }   // 直流車進段的接觸器比較大聲
// 近年的變流器：電頻率到 hz 為止用自己的載波，之後最大聲的是電頻率的 6 倍（loud dB），車再快就退到滾動聲底下。線很乾淨，不帶一圈噪音
const modern = (hz, carrier, loud, lines = [], more) => inverter([[hz, carrier, -10], [999, 1, -13]], { rub: 0.2, lines: [[6, loud, 1.35 * hz, 2.2 * hz, 0.1], ...lines], regen: { modes: [[hz, carrier, -10], [2.2 * hz, 1, loud + 43], [999, 1, -13]] }, ...more })
// EMU800 與普悠瑪起步時一樣的兩條固定音
const HUMS = [[556, -53, 24, 47, 0.1], [1350, -66, 31, 47, 0.2]]
export const CAR = {
  emu100: { ...old, bank: coach, drive: phase, gear: 4.2, bull: 76, fan: -30, tread: true, horn: air(330, 392) },
  emu200: { ...old, bank: coach, drive: chopper(300, -3), bull: 82 }, emu300: { ...old, bank: coach, drive: phase },
  emu400: { ...old, bank: local, drive: chopper(240, -2), bull: 86 }, emu1200: { ...old, bank: coach, drive: chopper(420, -4), bull: 84 },
  emu500: { bank: em527, drive: inverter([[12, 800], [30, [800, 1250]], [50, 27], [70, 9], [999, 1]], { trim: -9, rub: 0.3 }), pump: 'piston' },
  // EMU600 的齒數是推定：那段通勤電聯車錄音的音高合 101:17，其他有公開齒輪比的車型都對不上
  emu600: { bank: local, drive: inverter([[9, [510, 630]], [22, [540, 640]], [40, 21], [56, 15], [72, 9], [999, 1]], { trim: -2, rub: 0.3, regen: { modes: [[16, [540, 640], -14], [60, 19, -10], [140, 1, 5], [999, 1, -13]] } }), wheel: 0.857, gear: 101 / 17, bull: 101 },
  emu700: { bank: { ...local, shots: { ...local.shots, spring: at('emu700-spring', -7) } }, drive: inverter([[14, [510, 690]], [30, [560, 720]], [48, 15], [66, 9], [999, 1]], { trim: 2, rub: 0.3 }) },
  emu800: { bank: { ...fresh(0), motor: [at('emu800-up', 2), at('emu800-down-hi', 3), at('emu800-down-lo', 2.5)] }, drive: modern(48, [563, 547], -40, [...HUMS, [7, -36, 19, 24, 0.2], [7, -40, 25, 33, 0.2]]), whirr: [[32.6, -52, 0, 2]] },
  // 這兩款沒有自己的馬達錄音，全靠合成。滾動是借別款的，壓低一點、載波不散開，馬達與齒輪的音才聽得清楚，跟普悠瑪差不多（量法：客室裡 250～4000 Hz 有音高的能量佔幾成）
  emu900: { bank: fresh(-2), drive: modern(46, 1250, -37, [], { rub: 0.1, trim: 4 }), whirr: [[42.9, -47, 0, 3]], fan: -38 },
  emu3000: { bank: tilting(-2), drive: modern(60, 1800, -39, [], { rub: 0.1, trim: 4 }), whirr: [[35.5, -48, 0, 3]], fan: -38, horn: air(370, 440) },
  temu1000: { bank: tilting(0.5), drive: modern(44, [700, 760], -43), whirr: [[32.6, -57, 0, 3]], horn: air(392, 494) },
  temu2000: { bank: { ...tilting(0), shots: { ...SINGLE, turnout: TRACK.turnout }, motor: [at('puyuma-up', 1.5), at('puyuma-down-hi', 1.5), at('puyuma-down-lo', 1.5)] }, drive: modern(47, [563, 547], -43, HUMS), whirr: [[31.2, -62, 0, 3], [35.3, -64, 0, 3, 0.5]], horn: air(392, 494) },
  e1000: { bank: { ...coach, shots: { ...coach.shots, brakeSqueal: [], dump: at('airbrake-dump', -3) } }, drive: inverter([[8, 200], [18, [200, 400]], [30, 13], [44, 9], [60, 7], [78, 3], [999, 1]], { trim: -4, rub: 0.3 }) },
  '700t': { bank: { ...bullet, motor: [at('hsr-up'), at('hsr-down'), at('hsr-up-fast'), at('hsr-down-fast')] }, drive: inverter([[90, 1500], [999, 1]], { trim: -40, lines: [[557, -56, 18, 40, 1]] }), whirr: [[25.4, -57, 0, 14], [32.2, -59, 0, 14, 0.4], [41.6, -65, 0, 14]] },
  shinkansen0: { bank: bullet, drive: { type: 'rectifier', stages: 0, steps: 24, trim: -4 }, wheel: 0.91, bull: 63, mesh: -47, fan: -31, pump: 'piston', horn: air(330, 415) },
  'xmas-sleigh': { bank: { shots: { horn: at('sleigh-ring', -3) } }, seats: {}, jingle: true, mesh: -103, roll: -30, wind: -27, joint: [25, 0.02], fan: -40, flange: 0, horn: electric() },   // 沒有電笛：鳴笛是搖鈴
}

// 同型或共用機件的車
export const SAME = { emu800r: 'emu800', 'emu900-rescue': 'emu900', 'xmas-emu3000': 'emu3000', haifeng: 'emu500', shanlan: 'emu500', n700st: '700t' }
