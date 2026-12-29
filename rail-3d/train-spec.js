// 自製列車的規格：有哪些樣子可以選、哪些配得起來、怎麼存、開起來像哪一種車。只有資料與規則，不碰畫面。
// 設計頁（my-train-designer.js）、車體（train-body.js）、地圖（train-map.js）與開列車（drive/core/consist.js）讀同一份。
// 一列車 d：車體的參數平鋪在上面，paint 是每一區的顏色、pattern 是車身圖案、cars 是頭車後面每一節的種類。

// ── 車頭：側面曲線 [高度, 往後退多少]（以車高 3.45 為準）、平面弧度 bow、次方 pw 或切面 knee、前窗與燈的位置 ──
// 每一種都是台鐵、捷運車頭常見的類型，不對應單一車款
export const NOSES = {
  flat: { name: '平頭', prof: [[.83, .06], [1, 0], [2.2, .02], [3.05, .09], [3.28, .16], [3.45, .30]], bow: .16, pw: 4, glass: [2.42, .82, 2.36], lamp: [.96, 1.62], cab: .3 },
  round: { name: '圓臉', prof: [[.83, .10], [1, 0], [1.5, .01], [2.3, .08], [2.9, .24], [3.2, .36], [3.35, .46], [3.45, .62]], bow: .34, pw: 2.4, glass: [2.55, .84, 2.26], lamp: [.92, 1.72], cab: .34 },
  knee: { name: '切面', prof: [[.83, .02], [1.1, 0], [1.95, 0], [2.05, .02], [3.05, .28], [3.28, .36], [3.45, .48]], bow: .36, knee: .52, glass: [2.52, .74, 2.30], lamp: [.90, 1.58], cab: .3 },
  rake: { name: '斜面', prof: [[.83, .26], [.98, .07], [1.2, 0], [1.5, .05], [1.8, .20], [2.2, .44], [2.8, .80], [3.2, 1.04], [3.45, 1.24]], bow: .42, pw: 2.2, glass: [2.50, .96, 2.10], lamp: [.84, 1.66], cab: .5 },
  arc: { name: '弧鼻', prof: [[.83, .34], [1, .10], [1.3, .01], [1.55, 0], [1.9, .05], [2.2, .14], [2.5, .30], [2.8, .52], [3.05, .76], [3.25, 1], [3.45, 1.28]], bow: .80, pw: 2, glass: [2.66, .72, 1.96], lamp: [.78, 1.94], cab: .5 },
  brow: { name: '斜額', prof: [[.83, .05], [1, 0], [1.85, .01], [2.05, .07], [2.45, .27], [2.9, .53], [3.2, .74], [3.45, 1.04]], bow: .24, pw: 3.2, glass: [2.60, .84, 2.24], lamp: [.94, 1.56], cab: .45 },
  bubble: { name: '大圓窗', prof: [[.83, .24], [1, .07], [1.25, 0], [1.6, .04], [2, .17], [2.5, .44], [2.9, .76], [3.2, 1.10], [3.45, 1.52]], bow: .66, pw: 2, glass: [2.40, 1.16, 2.26], lamp: [.88, 1.38], cab: .6 },
  lounge: { name: '展望室', prof: [[.83, .30], [1, .09], [1.3, 0], [1.7, .02], [2.2, .13], [2.6, .32], [2.9, .56], [3.15, .86], [3.45, 1.36]], bow: .86, pw: 2, glass: [2.28, 1.06, 2.50], lamp: [.66, 1.30], cab: .3, perch: true },
  long: { name: '長鼻', loft: true, len: 2.9, slim: .50, low: 1.62, cab: .5 },
  short: { name: '短鼻', loft: true, len: 1.95, slim: .30, low: 1.94, blunt: true, pane: .40, cab: .5 },
};
export const WINDOWS = {
  square: { name: '方窗', h: .80, z: 1.03, w: 1.02, r: .06, gap: .16 }, big: { name: '大窗', h: 1.02, z: 1.08, w: 1.5, r: .08, gap: .14 }, ribbon: { name: '連續窗帶', h: .66, z: 1.02, w: 1.25, r: .03, gap: .06, band: true },
  tall: { name: '落地窗', h: 1.34, z: 1.21, w: 1.0, r: .07, gap: .20 }, port: { name: '圓窗', h: .64, z: 1.0, w: .64, r: .32, gap: .40 },
  small: { name: '小圓角窗', h: .48, z: 1.0, w: .60, r: .15, gap: .36 }, view: { name: '觀景窗', h: 1.02, z: 1.16, w: 1.5, r: .08, gap: .14, sky: true },
};
export const BELTS = { none: '不要', side: '只到車側', wrap: '平的繞過去', vee: 'V 字', smile: '笑臉' };
export const CHINS = { open: '車鉤外露', buffer: '兩側緩衝器', cover: '整流罩', guard: '警戒排障板' };
export const FORMS = { box: '箱型', center: '中央駕駛室', croc: '前後長罩' };
export const DECKS = { 1: '單層', 2: '雙層' };
export const SKINS = { paint: '烤漆', steel: '不鏽鋼', flute: '波紋不鏽鋼' };
export const LAMPS = { round: '圓燈', pod: '橢圓燈座', bar: '細燈條', eye: '斜眼' };
export const MASKS = { none: '不加', glass: '窗周', full: '整面', ring: '粗框' };
export const CARS = { seat: '座車', dbl: '雙層車', view: '觀景車', dome: '圓頂車', diner: '餐車', sleep: '臥鋪車', bag: '行李車', open: '露天車', tail: '圓尾車' };
// ── 駕駛室：台子的形狀、儀表的配置、錶面、把手、椅子、配色、夜裡的燈色，還有台上擺什麼。看得到的樣子在 ride/runtime/modules/drive/cabs/own.js ──
export const CAB = {
  desk: { flat: '平直台', wrap: '環抱台', wide: '大弧台', stand: '立式操縱台' },
  dash: { dials: '一排圓錶', dome: '大圓速度表', mix: '圓錶加螢幕', screens: '三片螢幕', glass: '一整片玻璃' },
  face: { black: '黑底', white: '白底', cream: '米底' },
  stick: { two: '左右兩支', one: '單把手', set: '定速把手' },
  grip: { bar: '橫把', pistol: '握把', ball: '圓球', wood: '木把' },
  chair: { plain: '一般椅', high: '高背椅', round: '圓凳' },
  tone: { sand: '米色', grey: '淺灰', dark: '深灰', mint: '薄荷綠', teal: '藍綠', wood: '木紋黃銅', red: '酒紅' },
  glow: { white: '白', amber: '琥珀', green: '綠', blue: '藍' },
};
export const TOYS = { watch: '懷錶', card: '時刻表', cup: '保溫杯', fan: '小電扇', charm: '平安符', plant: '小盆栽', cat: '招財貓' };
/** 配色：牆、天花板、台面、儀表板、台子側面、窗框、椅子。wood 有木紋，brass 是黃銅錶圈 */
export const TONES = {
  sand: { wall: '#C9BFA6', ceil: '#DDD6C4', desk: '#3E444A', panel: '#2C3136', kick: '#8D8674', frame: '#4B5B52', chair: '#2F4C46' },
  grey: { wall: '#B9BEC0', ceil: '#D6D9D9', desk: '#8E979C', panel: '#33393F', kick: '#6F777C', frame: '#2A2F33', chair: '#2E3F5C' },
  dark: { wall: '#3A4045', ceil: '#6C7378', desk: '#2B3035', panel: '#1B1F23', kick: '#24282C', frame: '#15181B', chair: '#23272B' },
  mint: { wall: '#9DB8A6', ceil: '#D5DDD1', desk: '#7E9C8B', panel: '#54705F', kick: '#6A8676', frame: '#3C5145', chair: '#3A3F3C' },
  teal: { wall: '#C6CDCB', ceil: '#E1E4E1', desk: '#2F6470', panel: '#21343C', kick: '#26505A', frame: '#1D2A30', chair: '#7A2F33' },
  wood: { wall: '#8A5A36', ceil: '#E4D8BE', desk: '#6B4227', panel: '#4A2D1B', kick: '#5A3720', frame: '#B08D4A', chair: '#5B2B22', wood: true, brass: true },
  red: { wall: '#D8CFBE', ceil: '#E8E1D2', desk: '#6E2429', panel: '#2A2022', kick: '#571D21', frame: '#3A2A2A', chair: '#6E2429' },
};
/** 每個尺寸能調的範圍，取自車庫現有台鐵、高鐵、捷運車模的最小到最大值 */
export const RANGE = { L: [7.6, 9.8], H: [3.25, 3.7], rake: [.55, 1.35], bow: [.6, 1.35], beltZ: [1.3, 1.85], beltH: [.06, .34] };
/** 塗裝分區。band、face、door 可以是 'body'（跟車身同色），line 可以不畫 */
export const AREAS = [['body', '車身'], ['second', '圖案色'], ['line', '細線'], ['band', '色帶'], ['roof', '車頂'], ['face', '面罩'], ['door', '車門'], ['skirt', '裙板'], ['seat', '座椅']];
export const PAINT = { body: '#C3C9CC', band: '#8DC63F', roof: '#B4BCBF', face: '#1A1E21', second: '#F2EEDC', line: null, skirt: '#5F6569', door: 'body', seat: '#35618E' };
export const BASE = { kind: 'emu', form: 'box', rail: 'tra', deck: 1, L: 9, H: 3.45, nose: 'round', rake: 1, bow: 1, win: 'square', doors: 3, leaves: 2, mask: 'full', lamp: 'pod', pane: 'one', topLamp: false, chin: 'open', belt: 'wrap', beltZ: 1.62, beltH: .15, skirt: false, ac: 2, power: 'wire', section: 'flat', skin: 'paint', pattern: 0, cars: ['seat', 'seat'] };
/** 整列最多幾節（含車頭） */
export const LONGEST = 12;

// ── 哪些配得起來：選單只列有作用的，選了一定看得出變化 ──
export const only = (set, no) => Object.fromEntries(Object.entries(set).filter(([k]) => !no.includes(k)));
export const hooded = d => d.kind === 'loco' && d.form !== 'box', loft = d => !!NOSES[d.nose].loft;
const STEEP = ['rake', 'arc', 'bubble', 'lounge', 'long', 'short'];
export const noses = d => only(NOSES, d.kind === 'loco' ? ['long', 'short', 'lounge'] : d.deck === 2 ? ['lounge'] : []);
export const belts = d => only(BELTS, hooded(d) ? ['side', 'vee', 'smile'] : loft(d) ? ['vee', 'smile'] : d.mask === 'full' ? ['side', 'vee'] : []);
export const masks = d => only(MASKS, STEEP.includes(d.nose) ? ['ring'] : []);
export const panes = d => only({ one: '一大片', two: '左右兩片', door: '中間有門' }, STEEP.includes(d.nose) ? ['door'] : []);
/** 能不能上高鐵：電聯車、吃電的才行 */
export const fast = d => d.kind === 'emu' && d.power === 'wire';
/** 配不起來的組合在這裡收掉，畫面上也不列出來 */
export function tidy(d) {
  const loco = d.kind === 'loco'; if (loco) d.deck = 1; else d.form = 'box';
  if (!noses(d)[d.nose]) d.nose = loco ? 'round' : 'arc';
  if (loft(d)) d.chin = 'cover'; if (!belts(d)[d.belt]) d.belt = 'wrap'; if (!masks(d)[d.mask]) d.mask = 'glass'; if (!panes(d)[d.pane]) d.pane = 'one';
  if (hooded(d) && d.chin === 'cover') d.chin = 'open'; if (d.deck === 2 && d.section === 'tilt') d.section = 'flat'; if (!fast(d)) d.rail = 'tra';
  const list = d.cars.filter(c => CARS[c]); d.cars = [...list.filter(c => c !== 'tail'), ...(loco && list.includes('tail') ? ['tail'] : [])].slice(0, LONGEST - (loco ? 1 : 2));
  return d;
}
/** 整列每一節：車頭、中間每一節、掉頭的尾車（機車頭拉的沒有）。panto 是哪一節頂著集電弓 */
export function lineup(d) {
  const loco = d.kind === 'loco', pole = loco ? -1 : Math.max(0, d.cars.findIndex((c, i) => i >= Math.min(1, d.cars.length - 1) && !['open', 'dome', 'tail'].includes(c)));
  return [{ role: 'head', panto: loco || !d.cars.length }, ...d.cars.map((type, i) => ({ role: 'mid', type, panto: i === pole })), ...(loco ? [] : [{ role: 'head', turn: true, panto: false }])];
}

// ── 存檔：設計裡的 paint、pattern 跟漆現成車款共用，其餘都在 body。有 body 就是自己設計的車 ──
const PICK = { kind: { emu: 1, loco: 1 }, form: FORMS, rail: { tra: 1, hsr: 1 }, deck: DECKS, nose: NOSES, win: WINDOWS, mask: MASKS, lamp: LAMPS, chin: CHINS, belt: BELTS, skin: SKINS, pane: { one: 1, two: 1, door: 1 }, power: { wire: 1, diesel: 1 }, section: { flat: 1, round: 1, tilt: 1 }, doors: { 1: 1, 2: 1, 3: 1, 4: 1 }, leaves: { 1: 1, 2: 1 }, ac: { 0: 1, 1: 1, 2: 1, 3: 1 } };
export const isOwn = design => !!design?.body?.nose;
/** 沒挑過駕駛室的車，照外表給一套合理的。挑過的只蓋掉挑過的那幾樣 */
export function cabOf(d) {
  const loco = d.kind === 'loco', old = d.nose === 'flat' || d.nose === 'round' || d.nose === 'knee', hsr = d.rail === 'hsr', base = hooded(d)
    ? { desk: 'stand', dash: 'dials', face: 'white', grip: 'ball', chair: 'round', tone: 'mint' } : loco
      ? { desk: old ? 'flat' : 'wide', dash: old ? 'dials' : 'mix', face: 'black', grip: 'ball', chair: 'plain', tone: old ? 'sand' : 'grey' } : hsr
        ? { desk: 'wrap', dash: 'glass', face: 'black', grip: 'bar', chair: 'high', tone: 'dark' } : STEEP.includes(d.nose)
          ? { desk: 'wrap', dash: 'screens', face: 'black', grip: 'bar', chair: 'high', tone: 'dark' } : d.power === 'diesel' || d.mask === 'none'
            ? { desk: 'flat', dash: 'dials', face: 'cream', grip: 'pistol', chair: 'plain', tone: 'sand' } : { desk: 'flat', dash: 'mix', face: 'black', grip: 'bar', chair: 'plain', tone: 'grey' };
  const c = { stick: hsr || STEEP.includes(d.nose) ? 'set' : old ? 'two' : 'one', glow: 'white', toys: [], ...base, ...d.cab };
  return c;
}
/** 駕駛室的把手要跟開車的操作對得起來：機車頭是電門加自閥、單閥，其他照挑的 */
export const controlOf = d => d.kind === 'loco' ? 'loco' : { two: 'two', one: 'one', set: 'speedset' }[cabOf(d).stick];
/** 一列車 → 駕駛室的 id，內容是 cabs/own.js 要的全部。base 是借來的底款：極速與段位 */
export function cabId(d, { vmax = 120, notches = { power: 5, brake: 7 }, title = '' } = {}) {
  const c = cabOf(d), body = a => (/^#/.test(d.paint[a] || '') ? d.paint[a] : d.paint.body), band = body('band');
  return 'own:' + JSON.stringify({ ...c, tone: TONES[c.tone], nose: d.nose, pane: d.pane, rake: d.rake, bow: d.bow, kind: d.kind, rail: d.rail, section: d.section, diesel: d.power === 'diesel', hood: hooded(d) ? d.form : '', hoodColor: body('body'), accent: band, cars: Math.min(12, lineup(d).length), title, vmax, notches, control: controlOf(d) });
}
// 駕駛室在存檔裡每樣一格、只用英數字：還開著的舊分頁不認得也會原樣留著，同步不會清掉。小物記的是 TOYS 裡的第幾個，新的只能往後加
const cabKey = k => 'cab' + k[0].toUpperCase() + k.slice(1);
const HEX = /^#[0-9A-F]{6}$/, SAME = ['band', 'face', 'door'];
/** 存檔 → 一列車。不認得的值換回預設，新版存的東西舊版打開也畫得出來 */
export function unpack(design) {
  const b = design?.body ?? {}, d = { ...BASE, paint: { ...PAINT }, pattern: design?.pattern || 0 };
  for (const [k, set] of Object.entries(PICK)) if (b[k] !== undefined && set[b[k]]) d[k] = b[k];
  for (const [k, [lo, hi]] of Object.entries(RANGE)) if (Number.isFinite(b[k])) d[k] = Math.min(hi, Math.max(lo, b[k]));
  for (const k of ['topLamp', 'skirt']) if (typeof b[k] === 'boolean') d[k] = b[k];
  if (Array.isArray(b.cars)) d.cars = [...b.cars];
  const cab = {}; for (const [k, set] of Object.entries(CAB)) if (Object.hasOwn(set, b[cabKey(k)])) cab[k] = b[cabKey(k)];
  if (typeof b.cabToys === 'string') cab.toys = Object.keys(TOYS).filter((_, i) => b.cabToys.includes(i)).slice(0, 3);
  if (Object.keys(cab).length) d.cab = cab;
  for (const [a] of AREAS) { const c = design?.paint?.[a]; if (HEX.test(c) || c === 'body' && SAME.includes(a)) d.paint[a] = c; }
  return tidy(d);
}
/** 一列車 → 存檔要的 { paint, pattern, body } */
export function pack(d) {
  const body = { cars: [...d.cars] }, paint = {};
  for (const k of Object.keys(PICK)) body[k] = d[k];
  for (const k of Object.keys(RANGE)) body[k] = Math.round(d[k] * 1000) / 1000;
  for (const k of ['topLamp', 'skirt']) body[k] = !!d[k];
  for (const k of Object.keys(CAB)) if (d.cab?.[k]) body[cabKey(k)] = d.cab[k];
  if (d.cab?.toys) body.cabToys = 'n' + d.cab.toys.map(k => Object.keys(TOYS).indexOf(k)).join('');
  for (const [a] of AREAS) if (d.paint[a]) paint[a] = d.paint[a];
  return { paint, pattern: d.pattern, body };
}
/** 排班、駕駛台、聲音與能跑的路線借哪一款現成的車 */
export function modelFor(d) {
  if (d.kind === 'loco') return d.power === 'wire' ? (hooded(d) ? 'e200' : 'e500') : hooded(d) ? 'r100' : 'r200';
  if (d.power === 'diesel') return d.cars.length > 1 ? 'dr3100' : 'dr1000';
  return d.rail === 'hsr' ? '700t' : d.doors > 2 || d.deck === 2 ? 'emu900' : 'emu3000';
}
/** 真實的大小（公尺）：每一節多長、多寬。高速列車跑高鐵的路線，車體比較大 */
export const realSize = (d, role = 'mid') => ({ length: (d.rail === 'hsr' ? 25 : d.kind === 'loco' && role === 'head' ? 17 : 20) * d.L / 9, width: d.rail === 'hsr' ? 3.38 : 2.9 });
/** Q 版的車身要拉長幾倍才是真實的比例。2.84 是車體畫出來的寬 */
export const trueLong = (d, role) => { const { length, width } = realSize(d, role); return length / d.L * 2.84 / width; };
