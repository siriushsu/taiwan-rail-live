// 車種型錄。每個欄位的來源寫在 v.src：
//   public  公開資料（網址在 v.urls）
//   derived 由公開值或同型車換算、沿用
//   game    遊戲設定值，不是實車數據
// 反應（respond、taps）、晃動（ride）、把手（hands）的欄位說明在各自那一節。
// massT、lengthM、powerKw、accelKmhs 一律是整列的值；機車牽引的列車用 withConsist() 換編組。
// lines：跑過或現在有跑的路線；allowed：可以開的全部路線（含 lines）。不在 allowed 裡的不准開。

export const SYSTEMS = {
  tra: ['台鐵', 'Taiwan Railway', '台湾鉄路', '대만철도'],
  thsr: ['台灣高鐵', 'Taiwan High Speed Rail', '台湾高速鉄道', '대만 고속철도'],
  trtc: ['台北捷運', 'Taipei Metro', '台北メトロ', '타이베이 MRT'],
  ntmc: ['新北捷運', 'New Taipei Metro', '新北メトロ', '신베이 MRT'],
  tymc: ['桃園捷運', 'Taoyuan Metro', '桃園メトロ', '타오위안 MRT'],
  tmrt: ['台中捷運', 'Taichung Metro', '台中メトロ', '타이중 MRT'],
  krtc: ['高雄捷運', 'Kaohsiung Metro', '高雄メトロ', '가오슝 MRT'],
  klrt: ['高雄輕軌', 'Kaohsiung LRT', '高雄ライトレール', '가오슝 경전철'],
  afr: ['阿里山林鐵', 'Alishan Forest Railway', '阿里山森林鉄道', '아리산 삼림철도'],
  tsc: ['台糖鐵道', 'Taiwan Sugar Railways', '台湾糖業鉄道', '대만설탕철도'],
}

// ── 路線 ───────────────────────────────────────────────
const t = (s) => s.split(' ').map((x) => 'tra-' + x)
const WEST = t('west-north mountain coast west-south')
const EAST = t('yilan north-link taitung')
const SOUTH = t('pingtung south-link')
const TRUNK = [...WEST, ...EAST, ...SOUTH]
const UNWIRED = t('neiwan pingxi shenao jiji')
const WIRED = [...TRUNK, ...t('liujia shalun chengzhui')]
const TRA_ALL = [...WIRED, ...UNWIRED]
const AFR = ['main-1', 'main-2', 'main-3', 'zhushan', 'shenmu', 'zhaoping'].map((x) => 'afr-' + x)
const TSC = ['tsc-xihu', 'tsc-qiaotou', 'tsc-wushulin', 'tsc-xinying', 'tsc-suantou']
const CANE = [...TSC, 'tsc-huwei']   // 虎尾線只運甘蔗，現在還在工作的柴油機車才開
const HEAVY = ['mrt-R', 'mrt-R_XBT', 'mrt-G', 'mrt-G_XBT', 'mrt-O_XINZHUANG', 'mrt-O_LUZHOU', 'mrt-BL']
const DC750 = [...HEAVY, 'mrt-Y', 'sanying-LB', 'tmrt-TG', 'krtc-KR', 'krtc-KO']
const TRAMS = ['ntdlrt-V', 'ntdlrt-VB', 'ntalrt-K', 'krtc-C']
// 依軌距與供電能開的路線
const NETWORK = {
  traE: WIRED, traD: TRA_ALL, hsr: ['thsr-main'], afr: AFR, tsc: TSC, cane: CANE,
  dc750: DC750, dc1500: ['tymc-A'], apm: ['mrt-BR'], tram: TRAMS,
}

// ── 同類車的遊戲設定值 ─────────────────────────────────
const brake = (serviceKmhs, emergencyKmhs, type, buildS, releaseS, dynamic) =>
  ({ serviceKmhs, emergencyKmhs, type, buildS, releaseS, dynamic })
// push：把手往前推是出力（捷運、輕軌）；其他車往後拉是出力
const DEF = {
  emu: { control: 'two', vmaxKmh: 110, accelKmhs: 1.8, safety: 'atp', brake: brake(2.8, 3.4, 'ep', 0.9, 0.7, 'regen'), notches: [5, 7] },
  dmu: { control: 'two', vmaxKmh: 110, accelKmhs: 1.3, safety: 'atp', brake: brake(2.7, 3.0, 'smee', 1.4, 1.1, 'none'), notches: [5, 5] },
  'loco-electric': { control: 'loco', vmaxKmh: 110, safety: 'atp', brake: brake(1.9, 2.8, 'auto', 3.5, 9, 'none'), notches: [8, 6] },
  'loco-diesel': { control: 'loco', vmaxKmh: 100, safety: 'atp', brake: brake(1.8, 2.7, 'auto', 3.8, 9.5, 'none'), notches: [8, 6] },
  steam: { control: 'steam', vmaxKmh: 75, safety: 'none', brake: brake(1.5, 2.2, 'steam', 3, 6, 'none'), notches: [6, 5] },
  pushpull: { control: 'two', vmaxKmh: 130, safety: 'atp', brake: brake(3.6, 5.5, 'ep', 1.2, 1.0, 'none'), notches: [8, 7] },
  hsr: { control: 'two', vmaxKmh: 300, accelKmhs: 2.0, safety: 'atc', brake: brake(2.7, 4.0, 'ep', 1.5, 1.2, 'regen'), notches: [13, 7] },
  metro: { control: 'one', push: true, vmaxKmh: 80, accelKmhs: 3.6, safety: 'code', brake: brake(3.6, 4.68, 'ep', 0.9, 0.8, 'regen'), notches: [4, 6] },
  agt: { control: 'one', push: true, vmaxKmh: 70, accelKmhs: 3.6, safety: 'cbtc', brake: brake(3.6, 4.68, 'ep', 0.8, 0.7, 'regen'), notches: [4, 6] },
  tram: { control: 'tram', push: true, vmaxKmh: 70, accelKmhs: 4.1, safety: 'sight', brake: brake(4.3, 10.08, 'ep', 0.8, 0.7, 'regen'), notches: [4, 5] },
  forest: { control: 'loco', vmaxKmh: 35, safety: 'none', brake: brake(3.4, 4.6, 'auto', 2.5, 5, 'none'), notches: [8, 5] }, // 62.5‰ 的坡要停得住
}

// ── 客車 ───────────────────────────────────────────────
const C = (id, name, massT, lengthM, vmaxKmh, src) => ({ id, name, massT, lengthM, vmaxKmh, src })
const pub = { massT: 'public', lengthM: 'public', vmaxKmh: 'public' }
const gm = { massT: 'game', lengthM: 'game', vmaxKmh: 'game' }
const F = (id, name, massT, lengthM, src) => ({ ...C(id, name, massT, lengthM, 75, src), freight: true })
export const BRAKE_VAN = 'ck3'
export const COACHES = [
  C('juguang', ['莒光號客車', 'Chu-Kuang coaches', '莒光号客車', '쥐광호 객차'], 35, 20, 110, pub),
  C('fuxing', ['復興號客車', 'Fu-Hsing coaches', '復興号客車', '푸싱호 객차'], 34, 20, 100, gm),
  C('ppcoach', ['推拉自強客車', 'Push-pull Tze-Chiang coaches', 'プッシュプル自強号客車', '푸시풀 쯔창호 객차'], 31.5, 20.3, 130, { massT: 'derived', lengthM: 'public', vmaxKmh: 'public' }),
  C('bluecoach', ['藍皮客車', 'Blue ordinary coaches', '藍皮客車', '블루 일반객차'], 30, 20, 100, { massT: 'public', lengthM: 'game', vmaxKmh: 'public' }),
  C('mingricoach', ['黑橘客車', 'Black-and-orange coaches', '黒オレンジ客車', '검정 주황 객차'], 38, 20, 110, gm),
  C('pc32701', ['35PC32701 客廳車', 'Parlour car 35PC32701', '35PC32701 サロン車', '35PC32701 살롱카'], 31.8, 20, 100, pub),
  C('sa32820', ['35SA32820 花車', 'State car 35SA32820', '35SA32820 貴賓車', '35SA32820 귀빈차'], 32.6, 20, 100, { massT: 'public', lengthM: 'game', vmaxKmh: 'public' }),
  C('alicoach', ['阿里山號紅白客車', 'Alishan red-and-white coaches', '阿里山号紅白客車', '아리산호 홍백 객차'], 15, 12, 35, gm),
  C('hinoki', ['檜木列車木造客車', 'Cypress wooden coaches', 'ヒノキ列車の木造客車', '편백 목조 객차'], 11, 10, 30, gm),
  C('fushen', ['福森號檜木客車', 'Fushen cypress coaches', '福森号ヒノキ客車', '푸썬호 편백 객차'], 13, 11, 35, gm),
  C('xuyue', ['栩悅號觀景客車', 'Xuyue panorama coaches', '栩悦号展望客車', '쉬웨호 전망 객차'], 15, 12, 35, gm),
  C('wufen', ['五分車觀光客車', 'Sugar railway excursion coaches', '五分車の観光客車', '사탕수수 관광 객차'], 5, 5.6, 30, gm),
  // 貨車一律是重車的重量。freight：沒有旅客，不開門上下客、不廣播，編組尾端自動加一節篷守車。
  F('bh35', ['石斗車', 'Stone hoppers', '石材ホッパ車', '석재 호퍼차'], 53, 13.4, { massT: 'public', lengthM: 'game', vmaxKmh: 'game' }),
  F('ch35', ['水泥斗車', 'Cement hoppers', 'セメントホッパ車', '시멘트 호퍼차'], 51.7, 13.4, { massT: 'derived', lengthM: 'game', vmaxKmh: 'game' }),
  F('n35', ['穀斗車', 'Grain hoppers', '穀物ホッパ車', '곡물 호퍼차'], 54.4, 13.4, { massT: 'derived', lengthM: 'public', vmaxKmh: 'public' }),
  F('c35', ['篷車', 'Boxcars', '有蓋車', '유개화차'], 53.4, 13.4, { massT: 'derived', lengthM: 'game', vmaxKmh: 'game' }),
  F('f35', ['平車', 'Flat cars', '長物車', '평판화차'], 50, 13.4, gm),
  // 甘蔗車：一節 4.4 公尺照正射影像上的間距，空重與載重找不到公開資料。尾端不加守車（alone）；機車輕、節數多，車鉤間隙收小，不然每次拉緊都猛撞一下
  { ...F('cane', ['空的甘蔗車', 'Empty cane cars', '空のサトウキビ車', '빈 사탕수수차'], 1.5, 4.4, { massT: 'game', lengthM: 'derived', vmaxKmh: 'game' }), alone: true },
  { ...F('caneful', ['滿載的甘蔗車', 'Loaded cane cars', '満載のサトウキビ車', '사탕수수를 실은 화차'], 4.5, 4.4, { massT: 'game', lengthM: 'derived', vmaxKmh: 'game' }), alone: true },
  F('ck3', ['篷守車', 'Brake vans', '緩急車', '차장차'], 12, 7.85, { massT: 'derived', lengthM: 'public', vmaxKmh: 'public' }),
]
const coachById = new Map(COACHES.map((c) => [c.id, c]))

// ── 由實際重量算機車牽引的起步加速度與編組 ─────────────
const round = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d
function consistOf(row, coachId, count, isDefault) {
  const c = coachById.get(coachId), l = row.loco, n = l.count || 1
  const van = c.freight && !c.alone && c.id !== BRAKE_VAN ? coachById.get(BRAKE_VAN) : null
  const massT = l.massT * n + c.massT * count + (van?.massT ?? 0)
  // 起步牽引力受黏著限制；扣起步阻力，含旋轉質量係數
  const forceKn = Math.min(l.tractiveKN * n, 0.3 * l.massT * n * 9.81)
  const accel = ((forceKn - massT * 0.02) / (massT * 1.08)) * 3.6
  return {
    id: `${coachId}-${count}`, coach: coachId, count, default: !!isDefault,
    name: c.name.map((s) => `${s} ×${count}`),
    cars: n + count + (van ? 1 : 0), massT: round(massT, 1), lengthM: round(l.lengthM * n + c.lengthM * count + (van?.lengthM ?? 0), 1),
    freight: !!c.freight,
    vmaxKmh: Math.min(row.locoVmax, c.vmaxKmh),
    accelKmhs: round(Math.max(0.3, Math.min(row.accelCap, accel))),
    ...(c.alone && { slack: 0.004, stiff: 2500, damp: 35 }),
  }
}

// ── 組一輛車 ───────────────────────────────────────────
// p：公開值；d：換算或沿用；g：逐車遊戲設定。沒給的吃同類預設並標 game。
const ALL = []
function V(id, system, kind, net, name, trait, o) {
  const def = DEF[kind], src = {}, p = o.p || {}, d = o.d || {}, g = o.g || {}
  const pick = (k, fallback) => {
    for (const [from, tag] of [[p, 'public'], [d, 'derived'], [g, 'game']]) if (from[k] !== undefined) { src[k] = tag; return from[k] }
    src[k] = 'game'
    return fallback
  }
  const vmaxKmh = pick('vmaxKmh', def.vmaxKmh)
  const control = pick('control', def.control)
  const br = {
    serviceKmhs: pick('serviceKmhs', def.brake.serviceKmhs),
    emergencyKmhs: pick('emergencyKmhs', def.brake.emergencyKmhs),
    type: pick('brakeType', def.brake.type),
    buildS: pick('buildS', def.brake.buildS),
    releaseS: pick('releaseS', def.brake.releaseS),
    dynamic: pick('dynamic', def.brake.dynamic),
  }
  if (p.brakeCurve) br.curve = p.brakeCurve
  const speedset = control === 'speedset' || kind === 'hsr'
  const v = {
    id, name, system, kind, control,
    cars: pick('cars', 1), lengthM: pick('lengthM', 20), massT: pick('massT', 40),
    vmaxKmh, accelKmhs: pick('accelKmhs', def.accelKmhs), powerKw: pick('powerKw', 500),
    brake: br,
    notches: { power: pick('powerNotches', def.notches[0]), brake: pick('brakeNotches', def.notches[1]) },
    push: pick('push', !!def.push),
    holdSpeed: pick('holdSpeed', speedset ? { minKmh: 10, maxKmh: vmaxKmh, stepKmh: 5 } : null),
    safety: pick('safety', def.safety),
    cab: pick('cab', id),
    rideUnit: pick('rideUnit', null),
    loco: null, consist: null,
    trait,
    lines: [], allowed: [],
    driverless: !!o.driverless, fictional: !!o.fictional, ...(o.free && { free: true }),   // free：沒有速限、號誌與時刻，愛怎麼開就怎麼開
    base: o.base || null,
    ...(p.accelStages && { accelStages: p.accelStages.map(([rangeKmh, kmhs]) => ({ rangeKmh, kmhs })) }),
    urls: o.urls || [],
    src: Object.assign(src, { name: 'derived', system: 'derived', kind: 'derived', lines: 'derived', allowed: 'derived', consist: 'game' }),
  }
  if (o.loco) {
    const l = o.loco, locoSrc = src
    v.loco = {
      massT: v.massT, lengthM: v.lengthM, powerKw: v.powerKw, count: l.count || 1,
      tractiveKN: pick('tractiveKN', 150),
    }
    v.loco.src = { massT: src.massT, lengthM: src.lengthM, powerKw: src.powerKw, tractiveKN: src.tractiveKN }
    const row = { loco: v.loco, locoVmax: vmaxKmh, accelCap: p.accelKmhs ?? (kind === 'steam' ? 1.5 : 2.0) }
    v.consist = l.sets.map(([coach, count], i) => consistOf(row, coach, count, i === 0))
    const first = v.consist[0]
    for (const k of ['cars', 'massT', 'lengthM', 'vmaxKmh']) {
      v[k] = first[k]
      if (k !== 'vmaxKmh' || first[k] !== vmaxKmh) locoSrc[k] = 'derived'
    }
    if (p.accelKmhs === undefined) { v.accelKmhs = first.accelKmhs; locoSrc.accelKmhs = 'derived' }
    v.powerKw = v.loco.powerKw * v.loco.count
    if (v.loco.count > 1) locoSrc.powerKw = 'derived'
    for (const c of v.consist) if (p.accelKmhs !== undefined && c.default) c.accelKmhs = p.accelKmhs
  }
  v.lines = [...(o.real || [])]
  v.allowed = [...new Set([...v.lines, ...NETWORK[net]])]
  ALL.push(v)
  return v
}

// 改造車、塗裝車：沿用原型車性能，全部標 derived
function like(baseId, id, name, trait, o = {}) {
  const b = ALL.find((v) => v.id === baseId)
  const v = structuredClone(b)
  Object.assign(v, { id, name, trait, base: baseId, cab: id, fictional: !!o.fictional, urls: [...b.urls, ...(o.urls || [])] })
  for (const k of Object.keys(v.src)) if (v.src[k] === 'public') v.src[k] = 'derived'
  v.src.cab = 'game'
  if (v.loco) for (const k of Object.keys(v.loco.src)) if (v.loco.src[k] === 'public') v.loco.src[k] = 'derived'
  if (o.sets) {
    const row = { loco: v.loco, locoVmax: b.src.vmaxKmh === 'public' ? b.vmaxKmh : (o.locoVmax ?? b.vmaxKmh), accelCap: 2.0 }
    v.consist = o.sets.map(([coach, count], i) => consistOf(row, coach, count, i === 0))
    for (const k of ['cars', 'massT', 'lengthM', 'vmaxKmh', 'accelKmhs']) { v[k] = v.consist[0][k]; v.src[k] = 'derived' }
  }
  if (o.cars) {
    for (const k of ['massT', 'lengthM', 'powerKw']) v[k] = round(v[k] * o.cars / v.cars, 1)
    v.cars = o.cars
    v.src.cars = 'game'
  }
  v.lines = [...(o.real || [])]
  ALL.push(v)
  return v
}

const W = 'https://zh.wikipedia.org/wiki/'
const traEmu = (model) => W + encodeURIComponent(`台鐵${model}型電聯車`)
const traDmu = (model, tail = '柴聯車') => W + encodeURIComponent(`台鐵${model}型${tail}`)
const traLoco = (model, tail) => W + encodeURIComponent(`台鐵${model}型${tail}`)

// ═══ 台鐵電聯車 ═══
V('emu100', 'tra', 'emu', 'traE', ['EMU100 英國婆', 'EMU100', 'EMU100形', 'EMU100'],
  ['起步溫吞、加到高速很慢，早點放電門。', 'Gentle start, slow to build speed. Plan early.', '出足は穏やかで高速域が遅い。早めの操作を。', '출발이 느긋하고 고속 가속이 더딥니다.'],
  { p: { accelStages: [['0-50', 1.41], ['0-120', 0.67]], vmaxKmh: 120, accelKmhs: 1.41, powerKw: 1275, cars: 5, lengthM: 101.8 }, g: { massT: 195, rideUnit: 'pp-e1000', safety: 'atp' }, real: WEST, urls: [traEmu('EMU100')] })
V('emu200', 'tra', 'emu', 'traE', ['EMU200 原廠塗裝自強號', 'EMU200', 'EMU200形', 'EMU200'],
  ['三輛小編組、功率小，上坡要耐心。', 'Small three-car set with modest power.', '小ぶりな3両で非力。上り坂は辛抱。', '3량 소형 편성, 오르막은 인내가 필요해요.'],
  { p: { vmaxKmh: 120, accelKmhs: 1.44, powerKw: 1000, cars: 3 }, d: { lengthM: 60 }, g: { massT: 125, rideUnit: 'pp-e1000', safety: 'none' }, real: WEST, urls: [traEmu('EMU200')] })
V('emu300', 'tra', 'emu', 'traE', ['EMU300 義大利製自強號', 'EMU300', 'EMU300形', 'EMU300'],
  ['速控電門，停車全靠氣軔的拿捏。', 'Set the target speed; stop on air brakes only.', '速度指定式。停車は空気ブレーキ頼み。', '목표 속도 지정, 정차는 공기 제동만으로.'],
  { p: { accelKmhs: 2.16, powerKw: 928, cars: 3, control: 'speedset' }, d: { vmaxKmh: 130, lengthM: 60, dynamic: 'none' }, g: { massT: 125, rideUnit: 'pp-e1000' }, real: WEST, urls: [traEmu('EMU300')] })
V('emu400', 'tra', 'emu', 'traE', ['EMU400 通勤電聯車', 'EMU400', 'EMU400形', 'EMU400'],
  ['老通勤車，電門反應慢半拍。', 'An old commuter set with a lazy throttle.', '旧型通勤車。ノッチの応答が一拍遅い。', '구형 통근차라 반응이 한 박자 늦어요.'],
  { p: { vmaxKmh: 110, powerKw: 1920, cars: 4 }, d: { lengthM: 80 }, g: { accelKmhs: 1.7, massT: 160, rideUnit: 'emu500' }, real: WEST, urls: [traEmu('EMU400')] })
V('emu500', 'tra', 'emu', 'traE', ['EMU500 通勤電車', 'EMU500', 'EMU500形', 'EMU500'],
  ['起步快；電軔要靠電門減速才有。', 'Quick off the line; regen only via the throttle.', '加速鋭め。回生はマスコン操作で。', '가속이 빠르고 회생은 마스콘으로만.'],
  { p: { vmaxKmh: 110, accelKmhs: 2.88, serviceKmhs: 2.84, emergencyKmhs: 3.12, massT: 180, powerKw: 2000, cars: 4, brakeNotches: 7, control: 'speedset' }, d: { lengthM: 81.3 }, g: { rideUnit: 'emu500' }, real: [...WEST, ...t('yilan pingtung')], urls: [traEmu('EMU500')] })
V('emu600', 'tra', 'emu', 'traE', ['EMU600 通勤電車', 'EMU600', 'EMU600形', 'EMU600'],
  ['和 500 型相近，車身略輕、煞車俐落。', 'Close cousin of the 500, a touch lighter.', '500形に近く、少し軽快。', '500형과 비슷하고 조금 더 가볍습니다.'],
  { p: { vmaxKmh: 110, accelKmhs: 2.88, powerKw: 1920, cars: 4, brakeNotches: 7, control: 'speedset' }, d: { serviceKmhs: 2.84, emergencyKmhs: 3.12, massT: 150.3, lengthM: 81.3 }, g: { rideUnit: 'emu500' }, real: [...WEST, ...t('pingtung')], urls: [traEmu('EMU600')] })
V('emu700', 'tra', 'emu', 'traE', ['EMU700 阿福號', 'EMU700', 'EMU700形', 'EMU700'],
  ['電軔優先，低速換氣軔那一下要留意。', 'Regen first; mind the hand-off at walking pace.', '回生優先。低速の空気切替に注意。', '회생 우선, 저속 전환 순간에 주의.'],
  { p: { accelStages: [['0-50', 2.52], ['50-100', 1.44]], vmaxKmh: 110, accelKmhs: 2.52, serviceKmhs: 2.88, emergencyKmhs: 3.6, massT: 313.5, powerKw: 3840, cars: 8, control: 'speedset' }, d: { lengthM: 163.3 }, g: { rideUnit: 'emu700' }, real: [...t('west-north mountain coast yilan')], urls: [traEmu('EMU700')] })
V('emu800', 'tra', 'emu', 'traE', ['EMU800 微笑號', 'EMU800', 'EMU800形', 'EMU800'],
  ['煞車很強，重手一拉乘客就前傾。', 'Very strong brakes; be gentle or riders lurch.', '制動が強力。雑に扱うと客が前のめり。', '제동이 강해 거칠면 승객이 쏠립니다.'],
  { p: { accelStages: [['0-50', 2.52], ['50-110', 1.44], ['110-130', 0.72]], vmaxKmh: 130, accelKmhs: 2.52, serviceKmhs: 4.32, emergencyKmhs: 4.68, massT: 316, powerKw: 3520, cars: 8, control: 'speedset' }, d: { lengthM: 160 }, g: { rideUnit: 'emu800' }, real: WIRED, urls: [traEmu('EMU800')] })
like('emu800', 'emu800r', ['EMU800 增備反色版', 'EMU800 reversed livery', 'EMU800形 反転塗装', 'EMU800 반전 도색'],
  ['反色塗裝，手感和微笑號相同。', 'Reversed colours, same feel as the EMU800.', '塗装違いで操縦感はEMU800と同じ。', '도색만 다르고 조작감은 EMU800과 같아요.'],
  { real: WIRED })
V('emu900', 'tra', 'emu', 'traE', ['EMU900 區間車', 'EMU900', 'EMU900形', 'EMU900'],
  ['十輛長編組，對停車標要看準。', 'Ten cars long: aim your stop carefully.', '10両の長編成。停止位置は慎重に。', '10량 장대 편성, 정차 위치를 잘 보세요.'],
  { p: { accelStages: [['0-50', 2.52], ['50-110', 1.44], ['110-130', 0.72]], vmaxKmh: 130, accelKmhs: 2.52, powerKw: 4000, cars: 10, lengthM: 205.6, control: 'speedset' }, d: { massT: 378.6 }, g: { serviceKmhs: 3.6, emergencyKmhs: 4.32, rideUnit: 'emu900' }, real: [...WEST, ...t('yilan pingtung')], urls: [traEmu('EMU900')] })
like('emu900', 'emu900-rescue', ['EMU900 救援綠', 'EMU900 rescue green', 'EMU900形 救援グリーン', 'EMU900 구조 녹색'],
  ['救援主題塗裝，性能同 EMU900。', 'Rescue livery with EMU900 performance.', '救援テーマ塗装。性能はEMU900と同じ。', '구조 테마 도색, 성능은 EMU900과 같아요.'])
V('emu1200', 'tra', 'emu', 'traE', ['EMU1200 紅斑馬', 'EMU1200', 'EMU1200形', 'EMU1200'],
  ['長而重的老自強，加速要有耐性。', 'A long, heavy veteran express set.', '長く重い旧型自強号。気長に加速。', '길고 무거운 옛 특급, 느긋하게 가속.'],
  { p: { vmaxKmh: 120, accelKmhs: 1.44, powerKw: 3000, cars: 9 }, d: { lengthM: 180 }, g: { massT: 370, rideUnit: 'pp-e1000' }, real: WEST, urls: [traEmu('EMU1200')] })
V('emu3000', 'tra', 'emu', 'traE', ['EMU3000 新自強', 'EMU3000', 'EMU3000形', 'EMU3000'],
  ['十二輛長編組，高速端很有勁。', 'Twelve cars with plenty of pull at speed.', '12両編成。高速域の伸びが良い。', '12량 편성, 고속에서도 힘이 좋아요.'],
  { p: { accelStages: [['0-30', 2.52], ['0-130', 1.08]], vmaxKmh: 130, accelKmhs: 2.52, serviceKmhs: 3.6, emergencyKmhs: 4.32, massT: 545, powerKw: 4560, cars: 12, lengthM: 245.7 }, d: { control: 'speedset' }, g: { rideUnit: 'emu3000' }, real: TRUNK, urls: [traEmu('EMU3000')] })
like('emu3000', 'xmas-emu3000', ['聖誕燈光列車', 'Christmas lights train', 'クリスマスイルミ列車', '크리스마스 조명 열차'],
  ['掛滿燈飾的 EMU3000，平穩最重要。', 'An EMU3000 in lights: ride smoothly.', '灯りで飾ったEMU3000。丁寧な運転を。', '조명 장식 EMU3000, 부드럽게 운전하세요.'])
V('temu1000', 'tra', 'emu', 'traE', ['TEMU1000 太魯閣', 'TEMU1000 Taroko', 'TEMU1000形 タロコ', 'TEMU1000 타이루거'],
  ['傾斜列車，彎道快但超速罰得重。', 'Tilting express: fast in curves, strict limits.', '振子車。曲線は速いが超過は厳禁。', '틸팅 열차, 곡선은 빠르되 과속 금지.'],
  { p: { vmaxKmh: 130, accelKmhs: 2.2, serviceKmhs: 3.6, emergencyKmhs: 4.32, powerKw: 3040, cars: 8, control: 'speedset' }, d: { lengthM: 168 }, g: { massT: 344, rideUnit: 'temu1000' }, real: [...t('west-north'), ...EAST], urls: [traEmu('TEMU1000')] })
V('temu2000', 'tra', 'emu', 'traE', ['TEMU2000 普悠瑪', 'TEMU2000 Puyuma', 'TEMU2000形 プユマ', 'TEMU2000 푸유마'],
  ['轉速度把手定車速，彎道前先降。', 'Dial in a speed, and lower it before curves.', '速度ハンドルで定速。曲線前に下げる。', '속도 핸들로 정속, 곡선 전에 낮추세요.'],
  { p: { accelStages: [['0-50', 1.84], ['0-130', 1.19]], vmaxKmh: 130, accelKmhs: 1.84, serviceKmhs: 3.6, emergencyKmhs: 4.32, powerKw: 3520, cars: 8, control: 'speedset' }, d: { lengthM: 168.4 }, g: { massT: 347, rideUnit: 'temu2000' }, real: [...WEST, ...EAST], urls: [traEmu('TEMU2000')] })
like('emu500', 'haifeng', ['海風號', 'Breeze sightseeing train', '海風号', '하이펑호'],
  ['觀光列車，甜點上桌時別急煞。', 'Dessert is being served: no hard braking.', 'スイーツ列車。急ブレーキは禁物。', '디저트 열차, 급제동은 금물.'],
  { real: t('yilan west-north west-south'), urls: ['https://commons.wikimedia.org/wiki/File:TRA_EMU573_HAIFENG_Dali_Station_20260718.jpg'] })
like('emu500', 'shanlan', ['山嵐號', 'Mountain Mist sightseeing train', '山嵐号', '산란호'],
  ['縱谷慢遊，平穩比準時更受歡迎。', 'A valley cruise where comfort counts most.', '縦谷の観光列車。滑らかさ第一。', '종곡 관광열차, 승차감이 우선.'],
  { real: t('taitung'), urls: ['https://commons.wikimedia.org/wiki/File:TRA_EMU583_SHANLAN_Changhua_Station_20260719.jpg'] })

// ═══ 台鐵柴聯車（整組數值由單車值乘以輛數） ═══
V('dr1000', 'tra', 'dmu', 'traD', ['DR1000 支線小車', 'DR1000 railcar', 'DR1000形気動車', 'DR1000 동차'],
  ['支線小車，換檔前後力道不一樣。', 'Branch railcar; pull changes at the gear shift.', '支線の気動車。変速で力感が変わる。', '지선 동차, 변속 전후 힘이 달라요.'],
  { p: { vmaxKmh: 110, serviceKmhs: 2.45, emergencyKmhs: 2.45, brakeType: 'smee' }, d: { cars: 3, massT: 135, powerKw: 861, lengthM: 59.3 }, g: { accelKmhs: 1.5, rideUnit: 'dr1000' }, real: UNWIRED, urls: [traDmu('DR1000', '柴油客車')] })
V('dr2700', 'tra', 'dmu', 'traD', ['DR2700 白鐵仔', 'DR2700 stainless railcar', 'DR2700形気動車', 'DR2700 스테인리스 동차'],
  ['不鏽鋼老柴客，催油門要早。', 'Vintage stainless DMU: power up early.', '古豪ステンレス車。加速は早めに。', '스테인리스 구형 동차, 일찍 가속하세요.'],
  { p: { vmaxKmh: 100 }, d: { cars: 3, massT: 120, powerKw: 694, lengthM: 60.8 }, g: { accelKmhs: 1.5, rideUnit: 'e200-chukuang' }, real: [...EAST, ...SOUTH], urls: [traDmu('DR2700', '柴油車')] })
for (const [id, massT, label, say] of [
  ['dr2800', 116.5, 'DR2800', ['液聯起步、直聯跑高速，換檔是關鍵。', 'Converter to direct drive: the shift matters.', '変速から直結へ。切替が肝心。', '변속에서 직결로, 전환이 핵심.']],
  ['dr3000', 114, 'DR3000', ['三輛柴聯，低速有力、高速漸疲。', 'Strong low down, tiring at speed.', '低速は力強く、高速で伸び悩む。', '저속은 힘차고 고속은 힘이 빠져요.']],
]) {
  V(id, 'tra', 'dmu', 'traD', [`${label} 柴聯自強`, `${label} diesel express`, `${label}形ディーゼル特急`, `${label} 디젤 특급`], say,
    { p: { vmaxKmh: 110, cars: 3 }, d: { massT, powerKw: 522, lengthM: 60.8 }, g: { accelKmhs: 1.5, rideUnit: 'dr3100' }, real: [...EAST, ...SOUTH], urls: [traDmu(label)] })
}
V('dr3100', 'tra', 'dmu', 'traD', ['DR3100 柴聯自強', 'DR3100 diesel express', 'DR3100形ディーゼル特急', 'DR3100 디젤 특급'],
  ['九輛重聯柴聯，起步沉、煞車要提早。', 'Nine diesel cars: heavy start, brake early.', '9両の重連。出足は重く制動は早めに。', '9량 중련, 묵직하게 출발하니 일찍 제동.'],
  { p: { vmaxKmh: 110, serviceKmhs: 3.0, emergencyKmhs: 3.0, brakeType: 'smee' }, d: { cars: 9, massT: 390, powerKw: 1678, lengthM: 182.5 }, g: { accelKmhs: 1.5, rideUnit: 'dr3100' }, real: [...EAST, ...SOUTH], urls: [traDmu('DR3100')] })

// ═══ 台鐵推拉式 ═══
V('e1000', 'tra', 'pushpull', 'traE', ['E1000 推拉自強', 'E1000 push-pull express', 'E1000形プッシュプル', 'E1000 푸시풀'],
  ['頭尾雙機推拉，車長煞車距離也長。', 'Two power cars, a long train, long stops.', '前後2両の動力車。長くて止まりにくい。', '앞뒤 동력차, 긴 열차라 제동거리도 길어요.'],
  { p: { accelKmhs: 1.44, serviceKmhs: 3.6, emergencyKmhs: 5.5 }, d: { vmaxKmh: 130, massT: 60, lengthM: 17.2, powerKw: 2200, tractiveKN: 164.1 }, g: { rideUnit: 'pp-e1000' }, loco: { count: 2, sets: [['ppcoach', 12], ['ppcoach', 9]] }, real: [...WEST, ...EAST, ...t('pingtung')], urls: [W + encodeURIComponent('推拉式自強號'), traLoco('E1000', '電力機車')] })

// ═══ 電力機車 ═══
const eWiki = W + encodeURIComponent('台鐵E200—E400型電力機車')
const eReal = [...WEST, ...EAST, ...SOUTH]
V('e100', 'tra', 'loco-electric', 'traE', ['E100 電力機車', 'E100 electric locomotive', 'E100形電気機関車', 'E100 전기기관차'],
  ['最早的電力機車，起步別催太猛。', 'The first electrics: start gently.', '初代電機。起動はそっと。', '초기 전기기관차, 살살 출발하세요.'],
  { p: { vmaxKmh: 110, massT: 72, powerKw: 2051, lengthM: 15.1 }, g: { tractiveKN: 180, rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 8], ['juguang', 5], ['fuxing', 8]] }, real: WEST, urls: [traLoco('E100', '電力機車')] })
for (const [id, label, say] of [
  ['e200', 'E200', ['自閥管全列，放軔後要等車廂跟上。', 'Train brake is slow: wait for the cars.', '自弁は全車に遅れて効く。待つのがコツ。', '열차제동은 늦게 전달돼요. 기다리세요.']],
  ['e300', 'E300', ['與 E200 同門，推牽力道厚實。', 'Sibling of the E200 with solid pull.', 'E200の兄弟機。粘り強い牽引。', 'E200과 형제, 끄는 힘이 묵직해요.']],
]) {
  V(id, 'tra', 'loco-electric', 'traE', [`${label} 電力機車`, `${label} electric locomotive`, `${label}形電気機関車`, `${label} 전기기관차`], say,
    { p: { massT: 96, powerKw: 2800, tractiveKN: 197.1, lengthM: 17, brakeType: 'auto', safety: 'atp' }, d: { vmaxKmh: 110 }, g: { rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 8], ['juguang', 5], ['juguang', 12], ['fuxing', 8], ...(id === 'e200' ? [['bh35', 9], ['ch35', 9]] : [['n35', 9], ['c35', 9]])] }, real: eReal, urls: [eWiki] })
}
V('e400', 'tra', 'loco-electric', 'traE', ['E400 電力機車', 'E400 electric locomotive', 'E400形電気機関車', 'E400 전기기관차'],
  ['牽引力較小但跑得快，長列車起步慢。', 'Less grunt, more speed; slow to start heavy.', '引張力は控えめ、足は速い。', '견인력은 작지만 빠른 편이에요.'],
  { p: { massT: 92, powerKw: 2800, tractiveKN: 164.8, lengthM: 17, brakeType: 'auto', safety: 'atp' }, d: { vmaxKmh: 110 }, g: { rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 8], ['juguang', 5], ['pc32701', 4], ['sa32820', 3], ['bh35', 7], ['ch35', 7]] }, real: eReal, urls: [eWiki] })
like('e400', 'mingri', ['E405 黑橘電力機車', 'E405 electric (black and orange)', 'E405電気機関車（黒オレンジ）', 'E405 전기기관차(검정 주황)'],
  ['黑橘觀光列車，停車要像端盤子一樣穩。', 'Luxury cruise: stop as if carrying soup.', '高級観光列車。停車は静かに。', '고급 관광열차, 정차는 조심스럽게.'],
  { sets: [['mingricoach', 5], ['mingricoach', 8]], locoVmax: 110, real: eReal, urls: ['https://zh.wikipedia.org/wiki/%E9%B3%B4%E6%97%A5%E8%99%9F%E5%88%97%E8%BB%8A'] })
V('e500', 'tra', 'loco-electric', 'traE', ['E500 新電力機車', 'E500 electric locomotive', 'E500形電気機関車', 'E500 전기기관차'],
  ['大馬力新車頭，起步輕鬆、小心空轉。', 'Lots of power: easy starts, watch wheelslip.', '大出力の新鋭。空転に注意。', '고출력 신형, 공전에 주의하세요.'],
  { p: { vmaxKmh: 130, massT: 96, powerKw: 3888, tractiveKN: 280, lengthM: 20.8, safety: 'atp' }, g: { brakeType: 'ep', buildS: 1.5, releaseS: 2, dynamic: 'regen', rideUnit: 'pp-e1000' }, loco: { sets: [['ppcoach', 12], ['juguang', 8], ['juguang', 6], ['mingricoach', 5], ['bh35', 14], ['n35', 13]] }, real: [...WEST, ...EAST, ...SOUTH], urls: [traLoco('E500', '電力機車')] })

// ═══ 柴油機車 ═══
const dieselReal = [...t('pingtung south-link taitung')]
// 貨物編組的節數抓在山線也起得了步（consistsFor 的坡道判斷）
const FREIGHT = { r20: [['c35', 6], ['f35', 7]], r100: [['c35', 6], ['f35', 7]], r150: [['f35', 9], ['c35', 9]], r180: [['ch35', 9], ['n35', 8]], r200: [['bh35', 16], ['c35', 14]] }
for (const [id, label, p, d, real, say] of [
  ['r20', 'R20', { massT: 78, powerKw: 1063, tractiveKN: 148.9, lengthM: 14.2, powerNotches: 8 }, { vmaxKmh: 100 }, dieselReal,
    ['八段油門，引擎升轉要一段時間。', 'Eight notches; the engine takes a moment.', '8ノッチ。回転が上がるまで一呼吸。', '8단 노치, 엔진 회전이 천천히 올라요.']],
  ['r100', 'R100', { massT: 78, powerKw: 1230, tractiveKN: 148.9, lengthM: 15.8, powerNotches: 8 }, { vmaxKmh: 100 }, dieselReal,
    ['柴電主力，重列車起步要一格一格加。', 'Notch up one step at a time with a load.', '重い列車は一段ずつ刻んで。', '무거운 열차는 한 단씩 올리세요.']],
  ['r150', 'R150', { massT: 88, powerKw: 1230, tractiveKN: 192.7, lengthM: 15.5 }, { vmaxKmh: 110 }, dieselReal,
    ['牽引力足，上坡起步很可靠。', 'Strong tractive effort for uphill starts.', '引張力があり坂の起動に強い。', '견인력이 좋아 오르막 출발에 강해요.']],
  ['r180', 'R180／R190', { massT: 88.9, powerKw: 1230, tractiveKN: 192.7, lengthM: 16.4, powerNotches: 8 }, { vmaxKmh: 110 }, dieselReal,
    ['直接拉到底也得逐段升，起步有遲滯。', 'Even at full notch, power builds step by step.', '一気に入れても段階的に立ち上がる。', '한 번에 올려도 단계적으로 힘이 붙어요.']],
  ['r200', 'R200', { vmaxKmh: 110, massT: 96, powerKw: 2013, tractiveKN: 430, lengthM: 20 }, {}, [...WEST, ...EAST, ...SOUTH],
    ['新柴電力大無窮，給油要溫柔。', 'Huge pull from the new diesel: be gentle.', '新型は力持ち。扱いは優しく。', '신형 디젤은 힘이 커요. 살살 다루세요.']],
]) {
  V(id, 'tra', 'loco-diesel', 'traD', [`${label} 柴電機車`, `${label} diesel locomotive`, `${label}形ディーゼル機関車`, `${label} 디젤기관차`], say,
    { p: { ...p, ...(id === 'r200' ? {} : { brakeType: 'auto', safety: 'atp' }) }, d, g: { rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 6], ['juguang', 4], ['fuxing', 6], ['pc32701', 3], ...FREIGHT[id]] }, real, urls: [traLoco(id === 'r180' ? 'R180、R190' : label, '柴電機車')] })
}
like('r100', 'blue', ['藍皮普快・R135', 'Blue ordinary train (R135)', '藍皮普通列車（R135）', '블루 일반열차(R135)'],
  ['開窗吹海風，南迴彎多坡多慢慢走。', 'Windows open along the hilly south link.', '窓を開けて南回り線をゆっくりと。', '창문 열고 남회선을 천천히.'],
  { sets: [['bluecoach', 4], ['bluecoach', 5]], real: t('south-link') })
for (const [id, label, p, d, tractiveKN, say] of [
  ['s200', 'S200', { massT: 65, powerKw: 653, lengthM: 12.2 }, { vmaxKmh: 100 }, 110,
    ['調車機跑正線，馬力小、別貪快。', 'A shunter on the main line: do not rush.', '入換機で本線へ。無理は禁物。', '입환기로 본선 주행, 서두르지 마세요.']],
  ['s400', 'S400', { massT: 55, powerKw: 820, lengthM: 12.1 }, { vmaxKmh: 75 }, 125,
    ['小身材調車機，短列車才跑得動。', 'Compact shunter, happiest with short trains.', '小型入換機。短い編成向き。', '작은 입환기, 짧은 편성에 알맞아요.']],
  ['dhl100', 'DHL100', { massT: 60, powerKw: 895, lengthM: 14 }, { vmaxKmh: 75 }, undefined,
    ['液力傳動調車機，出力柔順。', 'Hydraulic shunter with smooth delivery.', '液体式の入換機。出力はなめらか。', '유압식 입환기, 힘 전달이 부드러워요.']],
]) {
  V(id, 'tra', 'loco-diesel', 'traD', [`${label} 調車機車`, `${label} shunting locomotive`, `${label}形入換機関車`, `${label} 입환기관차`], say,
    { p: { ...p, ...(id === 'dhl100' ? { tractiveKN: 147.1 } : {}) }, d, g: { tractiveKN, rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 3], ['juguang', 2]] }, urls: [traLoco(label, id === 'dhl100' ? '柴液機車' : '柴電機車')] })
}

// ═══ 蒸汽機車 ═══
const steamWiki = (label) => traLoco(label, '蒸汽機車')
V('ck101', 'tra', 'steam', 'traD', ['CK101 蒸汽機車', 'CK101 steam locomotive', 'CK101形蒸気機関車', 'CK101 증기기관차'],
  ['小水櫃機車，汽門要細細地開。', 'Little tank engine: ease the regulator open.', '小型タンク機。加減弁は少しずつ。', '소형 탱크기관차, 조절변을 조금씩.'],
  { p: { massT: 49, tractiveKN: 79.6 }, g: { vmaxKmh: 65, powerKw: 300, lengthM: 11, rideUnit: 'e200-chukuang' }, loco: { sets: [['fuxing', 2], ['juguang', 3]] }, real: WEST, urls: [W + encodeURIComponent('台鐵CK101號蒸汽機車')] })
V('ck124', 'tra', 'steam', 'traD', ['CK124 蒸汽機車', 'CK124 steam locomotive', 'CK124形蒸気機関車', 'CK124 증기기관차'],
  ['汽門、逆轉機、鍋壓要一起顧。', 'Juggle regulator, reverser and boiler.', '加減弁・逆転機・缶圧を同時に。', '조절변, 역전기, 증기압을 함께 살펴요.'],
  { p: { vmaxKmh: 85, massT: 50.9, tractiveKN: 81.2, lengthM: 11.4 }, g: { powerKw: 450, rideUnit: 'e200-chukuang' }, loco: { sets: [['fuxing', 3], ['juguang', 2], ['juguang', 4]] }, real: WEST, urls: [W + encodeURIComponent('台鐵CK124號蒸汽機車')] })
V('ct250', 'tra', 'steam', 'traD', ['CT250 蒸汽機車', 'CT250 steam locomotive', 'CT250形蒸気機関車', 'CT250 증기기관차'],
  ['大動輪客運機，起步打滑要收汽。', 'Big drivers slip on starting: ease off.', '大動輪は空転しやすい。絞って。', '큰 동륜은 헛돌기 쉬워요. 줄이세요.'],
  { p: { tractiveKN: 114.4, lengthM: 20.4 }, g: { vmaxKmh: 90, massT: 105, powerKw: 900, rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 4], ['juguang', 7], ['fuxing', 3]] }, real: WEST, urls: [steamWiki('CT250')] })
V('ct273', 'tra', 'steam', 'traD', ['CT273 蒸汽女王', 'CT273 steam locomotive', 'CT273形蒸気機関車', 'CT273 증기기관차'],
  ['跑起來很順，但煞車要非常早。', 'Runs beautifully; brake very early.', '走りは滑らか、制動はかなり早めに。', '주행은 부드럽지만 아주 일찍 제동.'],
  { p: { tractiveKN: 122.8, lengthM: 20.3 }, d: { vmaxKmh: 100 }, g: { massT: 110, powerKw: 1000, rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 4], ['juguang', 7], ['fuxing', 3]] }, real: [...WEST, ...t('taitung')], urls: [W + encodeURIComponent('台鐵CT270型蒸汽機車')] })
V('dt668', 'tra', 'steam', 'traD', ['DT668 蒸汽機車', 'DT668 steam locomotive', 'DT668形蒸気機関車', 'DT668 증기기관차'],
  ['貨運大力士，力氣足、速度慢。', 'A freight brute: strong but not fast.', '貨物用の力持ち。速さは控えめ。', '화물용 장사, 힘은 세고 속도는 느려요.'],
  { p: { powerKw: 1044, tractiveKN: 166.7, lengthM: 19.7 }, d: { vmaxKmh: 85 }, g: { massT: 115, rideUnit: 'e200-chukuang' }, loco: { sets: [['juguang', 5], ['juguang', 8], ['c35', 6], ['bh35', 6]] }, real: [...WEST, ...t('taitung')], urls: [steamWiki('DT650')] })
V('tengyun', 'tra', 'steam', 'traD', ['騰雲號（1887）', 'Teng Yun (1887)', '騰雲号（1887年）', '텅윈호(1887)'],
  ['清代小火車，後面只掛兩節車。', 'A Qing-era miniature with two small cars.', '清代の小さな機関車。客車2両を牽く。', '청대의 작은 기관차, 객차 두 량을 끌어요.'],
  { p: { massT: 16, tractiveKN: 22.6, lengthM: 6.5 }, g: { vmaxKmh: 40, powerKw: 80, rideUnit: 'e200-chukuang' }, loco: { sets: [['hinoki', 2], ['wufen', 2]] }, real: t('west-north'), urls: [W + encodeURIComponent('騰雲號')] })

// ═══ 虛構車 ═══
for (const [id, zh, en, ja, ko, say] of [
  ['shanhai', '山海號（虛構）', 'Shanhai (fictional)', '山海号（架空）', '산해호(가상)',
    ['本站虛構列車，看山看海慢慢開。', 'A fictional train for sea and mountains.', '架空列車。山と海を眺めてのんびり。', '가상 열차, 산과 바다를 보며 천천히.']],
  ['pingyuan', '平原號（虛構）', 'Pingyuan (fictional)', '平原号（架空）', '평원호(가상)',
    ['本站虛構列車，長直線考定速功夫。', 'Fictional: long straights test your pacing.', '架空列車。長い直線で定速の腕試し。', '가상 열차, 긴 직선에서 정속 실력을 시험.']],
]) {
  like('mingri', id, [zh, en, ja, ko], say, { fictional: true })
}

// ═══ 高鐵 ═══
V('700t', 'thsr', 'hsr', 'hsr', ['700T 高鐵列車', 'THSR 700T', '台湾高鉄700T型', '대만 고속철 700T'],
  ['300 公里巡航，煞車要在幾公里外開始。', 'At 300 km/h, braking starts kilometres out.', '300km/h巡航。制動は数km手前から。', '300km/h 순항, 수 km 전부터 제동.'],
  { p: { vmaxKmh: 300, accelKmhs: 2.0, serviceKmhs: 2.7, emergencyKmhs: 4.0, massT: 503, powerKw: 10260, cars: 12, lengthM: 304, safety: 'atc' }, d: { control: 'two' }, g: { rideUnit: 'thsr-700t' }, real: ['thsr-main'], urls: [W + encodeURIComponent('台灣高速鐵路700T型電聯車'), 'https://en.wikipedia.org/wiki/THSR_700T'] })
V('shinkansen0', 'thsr', 'hsr', 'hsr', ['0 系新幹線 21-5035', '0 Series Shinkansen 21-5035', '0系新幹線 21-5035', '0계 신칸센 21-5035'],
  ['圓鼻子元祖高鐵，加速慢、車重。', 'The round-nosed original: heavy and slow to go.', '丸鼻の元祖。重くて加速は緩やか。', '둥근 코의 원조, 무겁고 가속이 느려요.'],
  { p: { brakeCurve: { service: [[70, 2.6], [72, 2.4], [110, 2.4], [112, 1.9], [160, 1.9], [162, 1.5]], emergency: [[70, 3.8], [72, 3.5], [110, 3.5], [112, 2.8], [160, 2.8], [162, 2.1]] }, vmaxKmh: 220, accelKmhs: 1.2, serviceKmhs: 2.6, emergencyKmhs: 3.8, massT: 970, powerKw: 11840, cars: 16 }, d: { lengthM: 400 }, g: { rideUnit: 'thsr-700t' }, urls: ['https://ja.wikipedia.org/wiki/' + encodeURIComponent('新幹線0系電車')] })

// 2026 年 8 月抵台、還在測試的新車。車重與出力沒有公開，沿用 700T；長度照頭車 27.35、中間車 25 公尺算
Object.assign(like('700t', 'n700st', ['N700ST 新世代列車（尚未載客）', 'THSR N700ST (not yet in service)', '台湾高鉄N700ST（営業運転前）', '대만 고속철 N700ST(영업 전)'],
  ['還在測試的新車，只有自由模式開得到。', 'Still in testing. Free play only.', '試運転中の新型。フリーモード限定。', '시운전 중인 신차, 자유 모드 전용.'],
  { urls: ['https://www.thsrc.com.tw/ArticleContent/e1e25e6a-4139-44d4-ac30-3f9724f08310'] }), { lengthM: 304.7, sceneOnly: true })

// ═══ 捷運 ═══
const dorts = 'https://ebook.dorts.gov.taipei/ebook/no21/files/basic-html/'
const metroUrls = (n) => [W + encodeURIComponent(`台北捷運${n}型電聯車`), `https://en.wikipedia.org/wiki/Taipei_Metro_C${n}`, dorts + 'page191.html']
const heavy = { vmaxKmh: 80, accelKmhs: 3.6, serviceKmhs: 3.6, emergencyKmhs: 4.68, cars: 6 }
V('c301', 'trtc', 'metro', 'dc750', ['C301 北捷初代', 'C301', 'C301型', 'C301'],
  ['段位固定出力，沒有定速可偷懶。', 'Fixed-output notches: there is no cruise.', '定速なし。ノッチで出力固定。', '정속 기능 없이 노치 출력 고정.'],
  { p: { ...heavy, massT: 216, powerKw: 2320, lengthM: 141, powerNotches: 4, brakeNotches: 6, control: 'one' }, g: { rideUnit: 'c301' }, real: ['mrt-R'], urls: [...metroUrls(301), dorts + 'page83.html'] })
V('c321', 'trtc', 'metro', 'dc750', ['C321 板南線', 'C321', 'C321型', 'C321'],
  ['出力大，重手起步乘客站不穩。', 'Powerful: a rough start topples standees.', '高出力。荒い発進は客がよろける。', '힘이 세서 거친 출발은 위험해요.'],
  { p: { ...heavy, massT: 237, powerKw: 3680, lengthM: 141 }, d: { powerNotches: 4, brakeNotches: 6, control: 'one' }, g: { rideUnit: 'c321' }, real: ['mrt-BL'], urls: metroUrls(321) })
V('c341', 'trtc', 'metro', 'dc750', ['C341 板南線', 'C341', 'C341型', 'C341'],
  ['與 C321 相近，略輕一點點。', 'Much like the C321, a touch lighter.', 'C321に近く、わずかに軽い。', 'C321과 비슷하고 살짝 가벼워요.'],
  { p: { ...heavy, massT: 235, powerKw: 3680, lengthM: 141 }, d: { powerNotches: 4, brakeNotches: 6, control: 'one' }, g: { rideUnit: 'c341' }, real: ['mrt-BL'], urls: metroUrls(341) })
V('c371', 'trtc', 'metro', 'dc750', ['C371 北捷主力', 'C371', 'C371型', 'C371'],
  ['跑遍中和新蘆，停準是基本功。', 'The workhorse: precise stops are the job.', '主力車。停止位置ぴったりが基本。', '주력 차량, 정확한 정차가 기본.'],
  { p: { ...heavy, powerKw: 2800, lengthM: 141, powerNotches: 4, brakeNotches: 6, control: 'one' }, d: { massT: 228.2 }, g: { rideUnit: 'c371' }, real: ['mrt-O_XINZHUANG', 'mrt-O_LUZHOU', 'mrt-G', 'mrt-R', 'mrt-R_XBT', 'mrt-G_XBT'], urls: [...metroUrls(371), dorts + 'page191.html'] })
V('c381', 'trtc', 'metro', 'dc750', ['C381 圓弧車頭', 'C381', 'C381型', 'C381'],
  ['反應細膩，練一段煞車到底的好車。', 'Crisp response: practise one-stroke stops.', '応答が素直。一段制動の練習に。', '반응이 섬세해 한 번에 서기 연습에 좋아요.'],
  { p: { ...heavy, powerKw: 2800, lengthM: 141.4 }, d: { powerNotches: 4, brakeNotches: 6, control: 'one', massT: 228.2 }, g: { rideUnit: 'c381' }, real: ['mrt-R', 'mrt-G'], urls: metroUrls(381) })
like('c381', 'cr381a', ['CR381A（尚未載客）', 'CR381A (not yet in service)', 'CR381A（営業運転前）', 'CR381A(영업 전)'],
  ['還沒上線的新車，搶先試開。', 'Try the new train before it carries riders.', '営業前の新型を先取り体験。', '영업 전 신차를 먼저 몰아보세요.'])
V('wenhu', 'trtc', 'agt', 'apm', ['文湖線 APM256', 'INNOVIA APM 256 (Wenhu line)', '文湖線 APM256', '원후선 APM256'],
  ['膠輪急彎陡坡，隨車員改手動。', 'Rubber tyres, tight curves, manual override.', 'ゴムタイヤ。急曲線を手動で。', '고무바퀴, 급곡선을 수동으로.'],
  { driverless: true, p: { vmaxKmh: 70, accelKmhs: 3.6, serviceKmhs: 3.6, emergencyKmhs: 8.46, powerKw: 944, cars: 4, safety: 'cbtc' }, d: { lengthM: 55.1 }, g: { massT: 58, rideUnit: 'bt370' }, real: ['mrt-BR'], urls: ['https://en.wikipedia.org/wiki/Innovia_APM_256'] })
V('val256', 'trtc', 'agt', 'apm', ['VAL256 文湖馬特拉', 'VAL256 (Matra)', 'VAL256 マトラ車', 'VAL256 마트라'],
  ['起步俐落，煞車也乾脆。', 'Snappy both starting and stopping.', '出足も制動もきびきび。', '출발도 제동도 경쾌해요.'],
  { driverless: true, p: { vmaxKmh: 70, accelKmhs: 4.68, serviceKmhs: 4.68, massT: 74.4, cars: 4 }, g: { emergencyKmhs: 6.5, powerKw: 600, lengthM: 55.1, rideUnit: 'val256' }, real: ['mrt-BR'], urls: [W + encodeURIComponent('台北捷運VAL256型電聯車')] })
const airport = { vmaxKmh: 100, accelKmhs: 3.96, serviceKmhs: 3.6, emergencyKmhs: 4.68 }
V('airportlocal', 'tymc', 'metro', 'dc1500', ['機捷普通車 1000 型', 'Airport MRT Commuter (1000)', '空港線 普通車1000型', '공항철도 보통열차 1000형'],
  ['站距長短不一，時速 100 要記得收。', 'Uneven spacing: ease off from 100 in time.', '駅間まちまち。100km/hから早めに制動。', '역 간격이 제각각, 100에서 일찍 감속.'],
  { p: { ...airport, massT: 157, powerKw: 2960, cars: 4, lengthM: 82.1, safety: 'cbtc' }, g: { rideUnit: 'tymc-commuter' }, real: ['tymc-A'], urls: [W + encodeURIComponent('桃園捷運1000型電聯車')] })
V('airportexpress', 'tymc', 'metro', 'dc1500', ['機捷直達車 2000 型', 'Airport MRT Express (2000)', '空港線 直達車2000型', '공항철도 직통열차 2000형'],
  ['直達車少停靠，定速巡航考耐性。', 'Few stops: keep a steady pace.', '停車が少ない直達。定速で辛抱。', '정차가 적은 직통, 꾸준한 속도 유지.'],
  { p: { ...airport, powerKw: 3700, cars: 5, lengthM: 102.3, safety: 'cbtc' }, g: { massT: 195, rideUnit: 'tymc-express' }, real: ['tymc-A'], urls: [W + encodeURIComponent('桃園捷運2000型電聯車')] })
V('y100', 'ntmc', 'metro', 'dc750', ['環狀線 610 型', 'Circular line C610', '環状線610型', '순환선 610형'],
  ['起步很快，彎道速限要盯緊。', 'Very quick away: watch the curve limits.', '出足が鋭い。曲線制限に注意。', '출발이 빨라 곡선 제한을 잘 보세요.'],
  { driverless: true, p: { vmaxKmh: 80, accelKmhs: 4.32, serviceKmhs: 3.6, emergencyKmhs: 4.68, massT: 117, powerKw: 1632, cars: 4, lengthM: 68.4, safety: 'cbtc', control: 'one' }, g: { rideUnit: 'y100' }, real: ['mrt-Y'], urls: ['https://en.wikipedia.org/wiki/New_Taipei_Metro_C610'] })
V('sanying', 'ntmc', 'metro', 'dc750', ['三鶯線電聯車', 'Sanying line train', '三鶯線の電車', '산잉선 전동차'],
  ['兩節小車輕巧，手一重就晃。', 'A light two-car unit: handle with care.', '軽い2両。雑にすると揺れる。', '가벼운 2량, 거칠면 흔들려요.'],
  { driverless: true, p: { vmaxKmh: 80, cars: 2, lengthM: 35, safety: 'cbtc' }, g: { massT: 58, powerKw: 900, rideUnit: 'sanying' }, real: ['sanying-LB'], urls: ['https://www.ntmetro.com.tw/basic/?mode=detail&node=864'] })
V('taichung', 'tmrt', 'metro', 'dc750', ['中捷綠線電聯車', 'Taichung Green line train', '台中MRT緑線の電車', '타이중 녹색선 전동차'],
  ['停車要求嚴，差一點門就不開。', 'Stop tightly or the doors stay shut.', '停止精度が厳しい。ずれると開かない。', '정차 오차가 크면 문이 안 열려요.'],
  { driverless: true, p: { vmaxKmh: 75, accelKmhs: 4.68, serviceKmhs: 3.6, emergencyKmhs: 4.68, massT: 86.3, cars: 2, lengthM: 44.3, safety: 'cbtc' }, g: { powerKw: 1300, rideUnit: 'tmrt-green' }, real: ['tmrt-TG'], urls: [W + encodeURIComponent('臺中捷運綠線電聯車'), 'https://www.tmrt.com.tw/our-services/faq'] })
V('kaohsiung', 'krtc', 'metro', 'dc750', ['高捷西門子電聯車', 'Kaohsiung Metro Siemens train', '高雄MRTシーメンス車', '가오슝 지멘스 전동차'],
  ['三節短編組，停車標別衝過。', 'Three short cars: do not overshoot.', '3両の短編成。行き過ぎ注意。', '3량 짧은 편성, 지나치지 마세요.'],
  { p: { ...heavy, cars: 3, powerKw: 1520, lengthM: 65.5 }, d: { safety: 'code' }, g: { massT: 110, rideUnit: 'krtc-siemens' }, real: ['krtc-KR', 'krtc-KO'], urls: [W + encodeURIComponent('高雄捷運高運量電聯車')] })

// ═══ 輕軌 ═══
const ntLrt = { vmaxKmh: 70, accelKmhs: 4.1, serviceKmhs: 4.32, emergencyKmhs: 10.08, cars: 5, lengthM: 34.5 }
V('danhai', 'ntmc', 'tram', 'tram', ['淡海輕軌 行武者', 'Danhai LRT', '淡海ライトレール', '단하이 경전철'],
  ['目視駕駛，路口前手放煞車上。', 'Drive on sight; cover the brake at crossings.', '目視運転。交差点は制動準備。', '목시 운전, 교차로 앞에선 제동 준비.'],
  { p: ntLrt, g: { massT: 45, powerKw: 480, rideUnit: 'danhai-lrt' }, real: ['ntdlrt-V', 'ntdlrt-VB'], urls: ['https://www.ntmetro.com.tw/basic/?node=10012'] })
V('ankeng', 'ntmc', 'tram', 'tram', ['安坑輕軌 光耀金', 'Ankeng LRT', '安坑ライトレール', '안컹 경전철'],
  ['坡陡彎急，下坡速度要壓住。', 'Steep and twisty: hold back downhill.', '急坂急曲線。下りは抑えて。', '급경사 급곡선, 내리막은 억제하세요.'],
  { p: ntLrt, g: { massT: 45, powerKw: 480, rideUnit: 'ankeng-lrt' }, real: ['ntalrt-K'], urls: ['https://www.ntmetro.com.tw/basic/?node=10012'] })
V('caf', 'klrt', 'tram', 'tram', ['高雄輕軌 CAF', 'Kaohsiung LRT CAF Urbos 3', '高雄ライトレール CAF', '가오슝 경전철 CAF'],
  ['走在街上，行人車輛隨時要讓。', 'Street running: expect cars and walkers.', '街なか走行。車と人に注意。', '도로 주행, 차와 보행자를 살피세요.'],
  { p: { vmaxKmh: 50, accelKmhs: 4.68, serviceKmhs: 4.5, emergencyKmhs: 10, cars: 5, lengthM: 34.2 }, g: { massT: 44, powerKw: 480, rideUnit: 'klrt-urbos3' }, real: ['krtc-C'], urls: [W + encodeURIComponent('高雄捷運環狀輕軌CAF_Urbos_3系電聯車')] })
V('citadis', 'klrt', 'tram', 'tram', ['高雄輕軌 Citadis', 'Kaohsiung LRT Citadis 305', '高雄ライトレール Citadis', '가오슝 경전철 Citadis'],
  ['低地板新車，軌道煞車別亂踩。', 'Save the track brake for real emergencies.', '軌道ブレーキは非常時だけに。', '궤도 제동은 비상시에만.'],
  { p: { vmaxKmh: 50, massT: 44, cars: 5, lengthM: 33.4 }, g: { accelKmhs: 4.3, serviceKmhs: 4.3, emergencyKmhs: 10, powerKw: 480, rideUnit: 'klrt-citadis' }, real: ['krtc-C'], urls: [W + encodeURIComponent('高雄捷運環狀輕軌Citadis_X-05_305系電聯車')] })

// ═══ 阿里山林鐵與台糖（762 公釐） ═══
const afrUrl = W + encodeURIComponent('阿里山林業鐵路柴油機車')
for (const [id, label, massT, powerKw, say] of [
  ['dl25', 'DL25～34', 25, 385, ['窄軌急彎，下坡十八公里要守住。', 'Narrow gauge: hold the limit downhill.', 'ナローの急曲線。下りは制限厳守。', '협궤 급곡선, 내리막 제한을 지키세요.']],
  ['dl38', 'DL38', 25, 375, ['試作機，出力柔、上坡慢慢爬。', 'A prototype that climbs patiently.', '試作機。坂はゆっくり登る。', '시제기, 오르막은 천천히.']],
  ['dl39', 'DL39～43', 28, 405, ['推車上山，前方視野靠車長聯絡。', 'Push uphill and listen to the guard.', '推して登る。車掌の合図が頼り。', '밀며 오르니 차장 신호에 의지해요.']],
  ['dl45', 'DL45～51', 30, 552, ['林鐵新主力，力氣大仍要慢行。', 'The newest workhorse: still go slow.', '新主力。力はあっても徐行。', '신형 주력, 힘이 좋아도 천천히.']],
]) {
  V(id, 'afr', 'forest', 'afr', [`${label} 林鐵柴油機車`, `${label} forest diesel`, `${label} 森林鉄道ディーゼル`, `${label} 삼림철도 디젤`], say,
    { p: { massT, powerKw }, g: { tractiveKN: round(massT * 9.81 * 0.25, 1), lengthM: 10, rideUnit: 'alishan-dl' }, loco: { sets: [['alicoach', 5], ['alicoach', 3], ['hinoki', 4], ['fushen', 4], ['xuyue', 4]] }, real: AFR, urls: [afrUrl] })
}
V('shay31', 'afr', 'steam', 'afr', ['Shay 31 號蒸汽機車', 'Shay No. 31', 'シェイ31号', '셰이 31호'],
  ['齒輪傳動老蒸汽，力大但走得很慢。', 'Geared steam: mighty, but very slow.', '歯車式蒸機。力強く、ごく低速。', '기어식 증기, 힘세지만 아주 느려요.'],
  { p: { massT: 25.5, tractiveKN: 47.8 }, d: { vmaxKmh: 20 }, g: { serviceKmhs: 3.4, emergencyKmhs: 4.6, powerKw: 150, lengthM: 9, rideUnit: 'alishan-dl' }, loco: { sets: [['hinoki', 3], ['hinoki', 2]] }, real: [...AFR.slice(0, 3), 'afr-zhaoping'], urls: ['https://www.shaylocomotives.com/data/factsheet/sn-2946.htm'] })
V('tsc346', 'tsc', 'steam', 'afr', ['台糖 346 號蒸汽機車', 'Taiwan Sugar No. 346', '台糖346号蒸気機関車', '대만설탕 346호'],
  ['糖廠五分仔車，慢慢晃才對味。', 'A sugar-mill engine: amble along.', '製糖工場の小型機。ゆったりと。', '제당 공장의 꼬마 기관차, 느긋하게.'],
  { g: { serviceKmhs: 3.4, emergencyKmhs: 4.6, massT: 22, powerKw: 150, tractiveKN: 46, vmaxKmh: 30, lengthM: 8, rideUnit: 'alishan-dl' }, loco: { sets: [['wufen', 4], ['wufen', 2]] }, real: TSC })
// 兩款柴油機車的重量與馬力找不到公開資料，是遊戲設定
V('tschitachi', 'tsc', 'forest', 'cane', ['台糖日立柴油機車', 'Taiwan Sugar Hitachi diesel', '台糖 日立ディーゼル機関車', '대만설탕 히타치 디젤 기관차'],
  ['糖廠的老機車，看著長車頭慢慢開。', 'A long hood ahead: take it slowly.', '長い機械室の先を見て、ゆっくりと。', '긴 기관실 너머를 보며 천천히.'],
  { g: { massT: 15, powerKw: 95, tractiveKN: 36, vmaxKmh: 25, lengthM: 6, serviceKmhs: 3, rideUnit: 'alishan-dl' }, loco: { sets: [['wufen', 4], ['wufen', 2], ['cane', 40], ['caneful', 40]] }, real: TSC })
V('tscdiema', 'tsc', 'forest', 'cane', ['台糖德馬 B 型柴油機車', 'Taiwan Sugar Diema B diesel', '台糖 ディーマB形ディーゼル機関車', '대만설탕 디마 B형 디젤 기관차'],
  ['橘黃小機車，起步輕巧，煞車早一點。', 'Small and nimble: brake a little early.', '黄色い小型機。ブレーキは早めに。', '작고 가벼운 기관차, 제동은 조금 일찍.'],
  { g: { massT: 12, powerKw: 100, tractiveKN: 29, vmaxKmh: 25, lengthM: 6, serviceKmhs: 3, rideUnit: 'alishan-dl' }, loco: { sets: [['wufen', 4], ['wufen', 2], ['cane', 40], ['caneful', 40]] }, real: CANE })
// 1949 年日本製的木造汽油客車，後來改柴油引擎，只有一節。馬力與長度找不到公開資料，是遊戲設定
V('tscvictory', 'tsc', 'forest', 'tsc', ['台糖勝利號', 'Taiwan Sugar Victory railcar', '台糖 勝利号', '대만설탕 승리호'],
  ['只有一節的木造老客車，旅客就坐在你後面。', 'One wooden railcar: riders sit right behind you.', '木造の1両だけ。お客さんはすぐ後ろ。', '목조 한 량, 승객이 바로 뒤에 앉아요.'],
  { p: { massT: 13.9 }, g: { powerKw: 75, accelKmhs: 1.3, vmaxKmh: 25, lengthM: 9, serviceKmhs: 3, brakeType: 'auto', rideUnit: 'alishan-dl' }, real: TSC, urls: ['https://n.yam.com/Article/20240202702242'] })

// ═══ 季節彩蛋 ═══
V('xmas-sleigh', 'tra', 'emu', 'traD', ['聖誕老人雪橇（虛構）', 'Santa’s sleigh (fictional)', 'サンタのそり（架空）', '산타 썰매(가상)'],
  ['虛構彩蛋，沒有速限，邊跑邊拋禮物。', 'Make-believe: no speed limit, and presents to throw.', '架空の隠し車。速度制限なし、プレゼントも投げられる。', '가상 이스터에그. 제한 속도 없이 달리며 선물을 던져요.'],
  { fictional: true, free: true, g: { vmaxKmh: 390, accelKmhs: 12, serviceKmhs: 16, emergencyKmhs: 24, cars: 3, massT: 6, lengthM: 17.6, powerKw: 2400, control: 'one', safety: 'none', rideUnit: 'emu3000' } })

// ── 手感：反應、分段、晃動 ─────────────────────────────
// respond：跟同類車不一樣的反應時間，欄位見 core/physics.js 的 KIND，全是遊戲設定
// taps：出力一段一段接上去的車 { n 段數, toKmh 全部接完的車速, swing 一段之內力差幾成, perS 每秒最多接幾段, weak 出力開始往下掉才接 }
// ride：車身怎麼晃 { track 哪種軌道, amp 幾倍, tilt 車身往彎內傾幾度, rods 動輪周長（公尺）}
const OLD = { closeS: 0.3, fluxS: 0.25, jerk: 0.6, upS: 1.2 }, GTO = { closeS: 0.25, fluxS: 0.25, upS: 1.2 }
const AIR = { ...GTO, airOnly: true } // 公開資料：司軔閥不含電軔，用電門的速度控制減速才有
const RESPOND = {
  emu100: OLD, emu200: OLD, emu300: OLD, emu400: OLD, emu1200: OLD, emu500: AIR, emu600: AIR, c301: GTO, c321: GTO,
  e500: { closeS: 0.3, fluxS: 0.3, upS: 3 }, r200: { upS: 6 },
  dhl100: { drive: 'hydraulic', amps: 0, upS: 5 }, // 液力傳動，沒有主電路
  'xmas-sleigh': { grip: 4, driven: 1, jerk: 1.2, drag: [0.0125, 0.0004, 0.0008, 0.0002] }, // 馴鹿不靠鋼輪抓鋼軌，雪橇也不擋風
}
const BRIDGES = { n: 3, toKmh: 72, swing: 0.06 } // 三組整流橋一組一組開
const WEAK = { n: 3, weak: true, swing: 0.1 } // 相控與斬波的直流馬達：起步平順，快了之後靠弱磁分段（段數是遊戲設定）
const TAPS = { emu100: WEAK, emu200: WEAK, emu300: WEAK, emu400: WEAK, emu1200: WEAK, e100: WEAK, val256: WEAK,
  e200: BRIDGES, e300: BRIDGES, e400: BRIDGES, shinkansen0: { n: 25, toKmh: 167, swing: 0.13, perS: 8 } } // 0 系的段數與車速是公開資料
const SHAKE = { dmu: 1.15, 'loco-electric': 1.1, 'loco-diesel': 1.25, steam: 1.6 } // 同一條路，機車與老車晃得多
const AMP = {
  emu100: 1.15, emu200: 1.15, emu300: 1.15, emu400: 1.15, emu1200: 1.15, dr2700: 1.3, shinkansen0: 1.3, shay31: 1, tsc346: 1.15,
  emu800: 0.9, emu900: 0.9, emu3000: 0.85, temu1000: 0.9, temu2000: 0.9, 'xmas-sleigh': 0.5,
}
const TILT = { temu1000: 5, temu2000: 2 } // 公開資料
const DRIVER = { ck101: 1.25, ck124: 1.4, ct250: 1.75, ct273: 1.75, dt668: 1.4, tengyun: 0.889, tsc346: 0.78 } // 動輪直徑

// ── 把手 ───────────────────────────────────────────────
// hands：[{ bind 接哪個操作, name 叫法, side 在司機哪一邊, kind 'tilt' 前後扳或 'turn' 平轉, names 段名, src }]
// names 是 [[從哪裡起, 名字], …]，位置跟把手的 value 同一把尺：0 鬆開或切斷、1 全出力或全常用、1.2 緊急，單把手的煞車是負的。
// 一段叫最後一個不超過它的名字；沒有段位落進去的（保持、重疊、手把取出）只是刻度盤上的字，遊戲裡停不到。bind 是 null 的自動動作。
// src.place 是左右與扳轉的來源，src.names 是叫法與段名的來源。
const W4 = {
  off: ['切', 'Off', '切', '차단'], power: ['力行', 'Power', '力行', '역행'], speed: ['定速', 'Set speed', '定速', '정속'], idle: ['惰轉', 'Idle', 'アイドル', '공회전'], run: ['段', 'Run', 'ノッチ', '노치'],
  shut: ['關', 'Shut', '閉', '닫힘'], open: ['開', 'Open', '開', '열림'], full: ['全開', 'Full', '全開', '전개'],
  rel: ['緩解', 'Release', '緩め', '완해'], rel26: ['釋放', 'Release', '緩め', '완해'], run6: ['運轉', 'Running', '運転', '운전'], hold: ['保持', 'Holding', '保ち', '유지'], lap: ['重疊', 'Lap', '重なり', '겹침'],
  min: ['最小減壓', 'Minimum reduction', '最小減圧', '최소 감압'], zone: ['常用', 'Service', '常用', '상용'], most: ['全常用', 'Full service', '常用全', '전상용'], supp: ['抑制', 'Suppression', '抑圧', '억제'], out: ['手把取出', 'Handle off', '抜取り', '핸들 취거'],
  eb: ['緊急', 'Emergency', '非常', '비상'], eb6: ['非常', 'Emergency', '非常', '비상'], slow: ['緩緊軔', 'Slow application', '緩制動', '완제동'], quick: ['急緊軔', 'Quick application', '急制動', '급제동'], apply: ['緊軔', 'Application', '制動', '제동'], all: ['全緊軔', 'Full application', '全制動', '전제동'],
  back: ['後退', 'Reverse', '後', '후진'], mid: ['中立', 'Neutral', '切', '중립'], ahead: ['前進', 'Forward', '前', '전진'], centre: ['中央', 'Mid gear', '中央', '중앙'],
  brake: ['煞車', 'Brake', 'ブレーキ', '제동'], coast: ['滑行', 'Coast', '惰行', '타행'], drive: ['牽引', 'Power', '力行', '역행'],
  conv: ['液聯', 'Converter', '変速', '변속'], direct: ['直聯', 'Direct drive', '直結', '직결'],
}
const SET = (...pairs) => pairs.map(([from, key]) => [from, W4[key]])
const NAMES = {
  power: SET([0, 'off'], [0.01, 'power']), speedset: SET([0, 'off'], [0.01, 'speed']), throttle: SET([0, 'idle'], [0.01, 'run']), regulator: SET([0, 'shut'], [0.01, 'open'], [1, 'full']),
  ep: SET([0, 'rel'], [0.01, 'zone'], [1.2, 'eb']), smee: SET([0, 'rel'], [0.01, 'zone'], [1, 'most'], [1.1, 'out'], [1.2, 'eb']),
  et6: SET([-0.2, 'rel'], [0, 'run6'], [0.05, 'hold'], [0.1, 'lap'], [0.15, 'zone'], [1.2, 'eb6']), s6: SET([-0.2, 'rel'], [0, 'run6'], [0.1, 'lap'], [0.15, 'slow'], [1, 'quick']),
  l26: SET([0, 'rel26'], [0.01, 'min'], [0.25, 'zone'], [1, 'most'], [1.05, 'supp'], [1.1, 'out'], [1.2, 'eb']), sa26: SET([0, 'rel26'], [0.01, 'apply'], [1, 'all']),
  master: SET([-1.2, 'eb'], [-1, 'brake'], [0, 'coast'], [0.01, 'drive']), reverser: SET([-1, 'back'], [0, 'mid'], [1, 'ahead']), cutoff: SET([-1, 'back'], [0, 'centre'], [0.01, 'ahead']), gear: SET([0, 'mid'], [1, 'conv'], [2, 'direct']),
}
const CALL = {
  power: ['電門', 'Master controller', '主幹制御器', '주간제어기'], speedset: ['定速把手', 'Speed-set handle', '速度設定ハンドル', '속도 설정 핸들'], throttle: ['油門', 'Throttle', '主幹制御器', '스로틀'], regulator: ['汽門把手', 'Regulator', '加減弁ハンドル', '가감변 핸들'],
  brake: ['司軔閥', 'Brake handle', 'ブレーキハンドル', '제동 핸들'], hsrBrake: ['煞車把手', 'Brake handle', 'ブレーキハンドル', '제동 핸들'], auto: ['自動司軔閥（自閥）', 'Automatic brake valve', '自動ブレーキ弁（自弁）', '자동제동변'], independent: ['單獨司軔閥（單閥）', 'Independent brake valve', '単独ブレーキ弁（単弁）', '단독제동변'],
  master: ['主控制把手', 'Master controller', 'マスコン（ワンハンドル）', '원핸들 주간제어기'], push: ['推進控制把手', 'Propulsion control handle', '推進制御ハンドル', '추진 제어 핸들'], tram: ['操縱桿', 'Drive lever', '運転レバー', '운전 레버'], reins: ['韁繩', 'Reins', '手綱', '고삐'],
  reverser: ['逆轉把手', 'Reverser', '逆転ハンドル', '역전 핸들'], cutoff: ['逆轉機', 'Reversing gear', '逆転機', '역전기'], gear: ['變速把手', 'Transmission lever', '変速ハンドル', '변속 핸들'],
}
// 接在同一個操作上，不同的車叫法與段名不一樣：[叫法, 段名]
function wording({ id, kind, control, driverless, brake: { type } }, bind) {
  if (bind === 'master') return id === 'xmas-sleigh' ? ['reins', 'master'] : [control === 'tram' ? 'tram' : driverless ? 'push' : 'master', 'master']
  if (bind === 'power') return control === 'steam' ? ['regulator', 'regulator'] : /diesel|dmu|forest/.test(kind) ? ['throttle', 'throttle'] : ['power', 'power']
  if (bind === 'brake') return control === 'steam' ? ['auto', 'et6'] : control === 'loco' ? ['auto', 'l26'] : [kind === 'hsr' ? 'hsrBrake' : 'brake', type === 'smee' ? 'smee' : 'ep']
  if (bind === 'independent') return ['independent', control === 'steam' ? 's6' : 'sa26']
  return [bind, bind]
}
const RT = 'R tilt', RR = 'R turn', LT = 'L tilt', LR = 'L turn'
const BLOCK = { power: RR, brake: RR, independent: RR, reverser: RR } // 右手邊一座：段位盤、逆轉、自閥在上單閥在下
const LEVERS = [
  ['emu100 emu400 emu1200', 'public', { power: RR, brake: RR, reverser: RR }],
  ['emu200', 'derived', { power: RR, brake: RR, reverser: RR }],
  ['emu300', 'public', { speedset: RR, brake: RR, reverser: RR }],
  ['emu500 temu1000', 'public', { speedset: RT, brake: RT, reverser: RR }],
  // EMU900、EMU3000 是兩支：公開的駕駛台照片看得到鼓形定速把手，和右側小台上的黑球軔把
  ['emu600 emu700 emu800 emu900 temu2000 emu3000', 'public', { speedset: RT, brake: RR, reverser: RR }],
  ['dr1000 dr2700 dr2800 dr3000 dr3100', 'public', { brake: LR, reverser: RR, power: RR, gear: RR }],
  ['e1000', 'game', { brake: LT, power: RT, reverser: LR }],
  ['e100', 'game', { brake: LR, independent: LR, power: RT, reverser: RR }], ['e200', 'game', { power: LT, reverser: LR, brake: RR, independent: RR }],
  ['e300', 'game', { brake: LR, independent: LR, power: RR, reverser: RR }], ['e400', 'game', { brake: LT, independent: LT, power: RT, reverser: RR }],
  // E500、R200 的手位看臺鐵監造出國報告裡的駕駛台照片：左手軔機、右手主控制器
  ['e500', 'public', { brake: LT, independent: LT, power: RT, reverser: RR }], ['r200', 'public', { brake: LT, independent: LT, power: RT, reverser: RT }],
  ['r100 s400', 'public', BLOCK], ['r20 r150 r180 s200', 'derived', BLOCK],
  ['dhl100', 'game', { brake: LR, independent: RR, power: RT, reverser: RT }],
  ['ct250 ct273 dt668', 'derived', { power: RT, brake: RR, independent: RR, cutoff: LR }], ['ck124', 'derived', { power: RR, brake: RR, independent: RR, cutoff: LR }],
  ['ck101', 'game', { power: RR, brake: RR, independent: RR, cutoff: LT }], ['tengyun', 'game', { power: RR, brake: RR, cutoff: LT }],
  ['shay31', 'public', { power: LT, brake: RR, independent: RR, cutoff: LT }], ['tsc346', 'derived', { power: RR, brake: RR, cutoff: LT }],
  ['700t n700st', 'derived', { brake: LT, power: RT, reverser: RR }], ['shinkansen0', 'public', { brake: LR, power: RT, reverser: LT }],
  ['c301 c321 c341 c371 c381 airportlocal airportexpress kaohsiung', 'public', { master: RT }], ['y100', 'public', { master: RT, reverser: RT }], ['taichung', 'game', { master: RT }],
  ['wenhu sanying xmas-sleigh', 'game', { master: LT }], ['val256', 'game', { master: RR }],
  ['danhai caf', 'public', { master: LT }], ['ankeng citadis', 'derived', { master: LT }],
  ['dl25', 'game', { power: RT, brake: RT, independent: RT, reverser: RR }], ['dl38', 'game', { power: LR, brake: RR, independent: RR, reverser: RR }],
  ['dl39', 'game', { brake: LR, independent: LR, power: RT, reverser: RR }], ['dl45', 'game', { power: LT, brake: RT, independent: RT, reverser: RR }], ['tschitachi tscdiema', 'game', { brake: LR, independent: LR, power: RT, reverser: RT }], ['tscvictory', 'game', { brake: RR, independent: RR, power: RT, reverser: RT }],
]
const levers = Object.fromEntries(LEVERS.flatMap(([ids, place, set]) => ids.split(' ').map((id) => [id, { place, set }])))
const PLAIN = { public: 'derived', derived: 'derived', game: 'game' }

for (const v of ALL) {
  // 塗裝車、改造車沿用原型車的
  const own = (table) => { for (let x = v; x; x = ALL.find((y) => y.id === x.base)) if (x.id in table) return table[x.id] }
  const respond = own(RESPOND), taps = own(TAPS), tilt = own(TILT), wheel = own(DRIVER), { place, set } = own(levers)
  if (respond) { v.respond = respond; v.src.respond = 'game' }
  if (taps) { v.taps = taps; v.src.taps = taps.weak ? 'game' : 'derived' }
  v.ride = {
    track: /afr|tsc/.test(v.system) ? 'narrow' : /hsr|metro|agt|tram/.test(v.kind) ? v.kind : 'tra',
    amp: own(AMP) ?? SHAKE[v.kind] ?? 1, ...(tilt && { tilt }), ...(wheel && { rods: round(Math.PI * wheel) }),
  }
  v.src.ride = 'game'
  v.hands = Object.entries(set).map(([bind, at]) => {
    const [name, names] = wording(v, bind), known = v.src.powerNotches === 'public' && bind === 'master' ? 'public' : /forest/.test(v.kind) || v.fictional && !v.base ? 'game' : 'derived'
    return { bind: bind === 'gear' ? null : bind, name: CALL[name], side: at[0], kind: at.slice(2), names: NAMES[names], src: { place: v.id in levers ? place : PLAIN[place], names: known } }
  })
  v.src.hands = v.hands.some((h) => h.src.place === 'public') ? 'public' : v.hands[0].src.place
}

// 沒有在跑定期班次的車（退役、保存、預備、虛構），選單排在後面
const RESTING = new Set(('emu100 emu200 emu300 emu400 emu1200 xmas-emu3000 dr2700 dr2800 dr3000 e100 r20 r100 r150 s200 s400 dhl100 '
  + 'ck101 ck124 ct250 ct273 dt668 tengyun shanhai pingyuan shinkansen0 cr381a shay31 xmas-sleigh n700st').split(' '))
for (const v of ALL) v.active = !RESTING.has(v.id)

// sceneOnly：只有自由模式挑得到，車庫、班表、挑戰與解鎖都不算它
export const VEHICLES = ALL.filter((v) => !v.sceneOnly), SCENE_ONLY = ALL.filter((v) => v.sceneOnly)

// 班表或舊資料用到、但不另立車種的代號
export const ALIASES = {
  e1000pp: 'e1000',
  pokemon30: 'emu800', // 彩繪列車
  'tra-charter-unknown': 'emu3000', // 專開列車，班表未寫車型
}
const index = new Map(ALL.map((v) => [v.id, v]))
/** 車窗頁有畫車外的車款。其他車借用別款的車窗頁，車外看到的不是自己開的那一輛，就不切過去（E300、E400 跟 E200 同車體同塗裝） */
export const OUTSIDE = new Set(('emu3000 temu1000 temu2000 e1000 dr3100 dr3000 dr2800 dr2700 dr1000 emu900 emu900-rescue emu800 emu800r emu700 emu500 '
  + 'e200 e300 e400 blue haifeng shanlan mingri shanhai pingyuan 700t n700st c301 c321 c341 c371 c381 cr381a wenhu y100 sanying '
  + 'airportlocal airportexpress taichung kaohsiung danhai ankeng citadis caf dl25 dl38 dl39 dl45 '
  + 'e500 r20 r100 r150 r180 r200 dhl100 ck124 ct273 dt668 emu100 emu600 emu1200 '
  + 'emu200 emu300 emu400 xmas-emu3000 e100 s200 s400 ck101 ct250 tengyun shinkansen0 val256 shay31 tsc346 tschitachi tscdiema tscvictory').split(' '));

export const byId = (id) => index.get(id) || index.get(ALIASES[id]) || null

// lineId 可帶方向字尾（-a／-b）。回傳 'real'（跑過或現在有跑）、'allowed'（軌距與供電可行）或 null（不准開）
export function lineStatus(v, lineId) {
  const id = lineId.replace(/-[ab]$/, '')
  return v.lines.includes(id) ? 'real' : v.allowed.includes(id) ? 'allowed' : null
}
export const vehiclesForLine = (lineId, { realOnly = false } = {}) =>
  VEHICLES.filter((v) => (realOnly ? lineStatus(v, lineId) === 'real' : lineStatus(v, lineId)))

// 台鐵各線最陡的坡（‰）。掛太長的機車列車在坡上停下來就起不了步，那種編組不給選
export const STEEP = { 'tra-neiwan': 34, 'tra-shenao': 34, 'tra-pingxi': 29, 'tra-jiji': 26, 'tra-yilan': 24, 'tra-mountain': 23, 'tra-taitung': 23 }
export function consistsFor(v, lineId) {
  // 虎尾線：空車從糖廠出去、載滿甘蔗回來，掛哪一種看方向。其他糖鐵只掛客車
  if (v.system === 'tsc' && v.consist) { const want = !/^tsc-huwei/.test(lineId) ? 'wufen' : /-b$/.test(lineId) ? 'caneful' : 'cane'; return v.consist.filter((c) => c.coach === want) }
  if (!v.consist || v.system !== 'tra') return v.consist
  const pull = v.loco.tractiveKN * v.loco.count * (v.kind === 'steam' ? 0.67 : 0.75), rise = ((STEEP[lineId.replace(/-[ab]$/, '')] ?? 22) + 2) / 1000
  const able = v.consist.filter((c) => c.massT * 9.81 * rise <= pull)
  return able.length ? able : [v.consist.reduce((a, b) => (b.massT < a.massT ? b : a))]
}

// 換客車編組：回傳一份新的車輛物件，整列重量、長度、極速、起步加速度跟著換
// 給了路線、又挑到那條線不掛的編組（沒指名也算），糖鐵改用那條線自己的
export function withConsist(v, consistId, lineId = '') {
  const own = /^tsc-/.test(lineId) && v.system === 'tsc' ? consistsFor(v, lineId) : null
  const c = own ? own.find((x) => x.id === consistId) ?? own[0] : v.consist?.find((x) => x.id === consistId)
  if (!c) return v
  const { cars, massT, lengthM, vmaxKmh, accelKmhs, freight, slack, stiff, damp } = c
  return { ...v, cars, massT, lengthM, vmaxKmh, accelKmhs, consistId, freight, ...(slack && { respond: { ...v.respond, slack, stiff, damp } }) }
}
