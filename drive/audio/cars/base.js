// 各車種聲音設定共用的底。音量一律 dBFS，指坐在車裡聽到的大小。
//
// bank            這款車用哪些真車錄音（素材在 ../bank.js）。每一筆寫素材名字，或 { clip, gain(dB), rate(音高倍數), hit(第幾聲，可以是陣列), level }
//   roll tunnel   滾動：明線、隧道裡。level 是 [[車速 m/s, dBFS], …]，整張表寫在第一支，其他支寫 level: []；捷運的 roll 是明線錄的又另有 tunnel，要寫 tunnel: 0。兩組都寫、tunnel 的表從 0 開始時，明線與隧道差多少就照兩張表
//   motor         馬達與齒輪；沒寫就合成，不借別款車的
//   room open     關著門、開著門停在站上的車內；蒸汽停站走 shots.cab，不寫 room
//   engine aux    柴油引擎（多一個 dull 只有低音、part 只用這幾秒、pump 是怠速加空壓機那支）、發電引擎
//   passing       會車的合成風壓聲（dB）
//   shots         單發：doorOpen doorClose beep screen joint turnout spring squeal brakeSqueal pass、氣軔 release hiss puff dump、汽笛 horn、蒸汽 beats cab tools…
// coach           機車後面的客車車廂裡錄的滾動（寫法同 roll）：人坐到客室才換過去；沒寫就跟駕駛室用同一組
// seats           { cab, salon, outside }：坐在三個位置時各層加減幾 dB，沒寫照 ../synth.js 的預設。guard: 'whistle' 是車長吹哨。doors: 'hand' 是沒有氣動門的老車；'sealed' 是高鐵的氣密門，關上後再壓緊
// roll wind fan motor hum   合成的滾動、風、空調、馬達、變壓器（roll、wind 是極速時，motor 是全出力時）
// whirr           跟著車輪轉的線：[每公尺幾週, 時速 50 全力時幾 dB, 隨車速變大的次方, 不出力時少幾 dB, 噪音佔幾成]，次方不能是負的；沒寫就用 bull 與 mesh 推
// drive           馬達控制方式（寫法見 ../voices.js）；gear wheel poles 是齒輪比、輪徑（公尺）、極對數
//                 變流器另有：rub 線旁邊那圈噪音（預設 1.2，真車約 .2）、regen: { modes } 電軔時換一套、
//                 lines 出力時的固定音 [電頻率的幾倍（超過 200 是 Hz）, dB, 電頻率從, 到, 噪音佔幾成]
// joint           [鋼軌接縫隔幾公尺, 敲多大力]；base 是轉向架軸距；flange 是過彎輪緣聲
// cyl stroke idle max engine whine roots tone wall   柴油引擎；wall 是車外錄的引擎隔著牆的截止頻率（Hz）
// beats chuff     蒸汽：一轉幾拍、排氣多大聲
// tread auto heavy pump horn bell oil           機件種類
// body.eq         地板與車體的頻率形狀
// lift            捷運平常的音量是照隧道裡定的，出地面變小。多半跑高架的線反過來：高架維持平常，進隧道再大幾 dB（deep 要寫一樣）
// deep            有隧道錄音的車，進隧道時中高段再加大幾 dB（預設 4.5）。錄音裡差得越少，要加得越多，手機的喇叭才聽得出來
export const inverter = (modes, more) => ({ type: 'inverter', modes, trim: 0, ...more })   // modes：[到幾 Hz 為止, 載波, dB]
export const air = (...notes) => ({ type: 'air', notes }), electric = (...notes) => ({ type: 'electric', notes }), whistle = (...notes) => ({ type: 'whistle', notes })
export const phase = { type: 'rectifier', stages: 1, trim: 0 }, cascade = { type: 'rectifier', stages: 3, trim: 0 }

export const COMMON = {
  wheel: 0.86, gear: 5.6, bull: 95, poles: 2, base: 2.1, motor: -40.5, mesh: -45, roll: -22, wind: -33, fan: -34, hum: -60, flange: -29,
  joint: [25, 0.1], pump: 'screw', horn: air(400),
}
export const DIESEL = { cyl: 6, stroke: 4, idle: 620, max: 2100, engine: -23.5, whine: 38, tone: [[62, 0.016, 1, 0.9], [118, 0.012, 0.8, 1], [205, 0.008, 0.6, 0.5]] }
