// 每一款車的車外資料：用哪個車身、幾節、內裝長什麼樣子，以及窗、門、轉向架在哪裡。
// 鍵是車內視角的車款代號，車外看到的車與坐進去的車一定是同一款。
import { layout } from '../../fleet/c137/sizes.mjs';
import { openings } from '../../fleet/c137/fleet.mjs';
import { tiles } from '../../fleet/c137/paint.mjs';
import { blue, sanying, ankeng, fu, pine, wide, rescue, railbus, bright, cobalt, swapped, sunriseTrain } from './loco.mjs';
import { alishan, look, look2 } from './dl39.mjs';
import { kitOf } from './tour.mjs';
import { hoods } from './shed-hood.mjs';
import { boxes } from './shed-box.mjs';
import { steams } from './shed-steam.mjs';
import { units } from './shed-emu.mjs';
import { shunters } from './shed-shunt.mjs';
import { e100 } from './shed-e100.mjs';
import { smalls } from './shed-small.mjs';
import { sugars } from './shed-sugar.mjs';
import { round } from './shed-round.mjs';
import { shapeOfForm } from './form-data.mjs';
// 內裝：cloth 椅布、alt 另一種椅布、cover 頭枕布（長椅是椅背上半）、shell 椅背後面、floor 地板、wall 牆、low 窗台以下、end 隔板、ceil 天花板
// 椅子的樣子 seat：recline 對號椅、shell 塑膠長椅、bench 布面長椅、tub 一般橫排椅。strap 吊環、pole 扶手桿、rack 行李架、drape 窗簾、shade 捲簾
const grey = '#dfe2e2', steel = '#c3cacd';
export const CARS = {
  emu3000: { model: 'emu3000', form: 'emu3000', n: 12, brow: 3.12, seat: 'recline', cloth: '#595a5f', cover: '#96999a', shell: '#55565b', arm: '#2b2d31', floor: '#3d3f44', wall: '#e9e9e6', low: '#e4e4e0', end: '#d4d3ce', ceil: '#eeeeea', rack: '#dcdbd6', shade: true, first: { car: 5, x: [-1.02, .42, 1.04], w: .56, cloth: '#6a4a3c' } },
  temu2000: { model: 'temu2000', form: 'temu2000', n: 8, seat: 'recline', cloth: '#2f3442', cover: '#3b4152', shell: '#d3cec2', edge: '#b3202c', arm: '#d8d4ca', floor: '#b5a08d', wall: '#e8e8e4', low: '#dcdbd5', end: '#d9dadb', ceil: '#eeefec', rack: '#d6d9da', shade: .12 },
  temu1000: { model: 'temu1000', form: 'temu1000', n: 8, seat: 'recline', cloth: '#1f3b41', cover: '#e9e8e2', shell: '#6b7890', arm: '#7d7a86', floor: '#55565a', wall: '#e6e8ea', low: '#dfe1e3', end: '#b8703a', ceil: '#eceeef', rack: '#dfe2e4', shade: true },
  'pp-e1000': { model: 'e1000', form: 'pp', n: 14, seat: 'recline', cloth: '#a01d24', cover: '#93969a', shell: '#3f3c31', arm: '#b3ab95', floor: '#3c7a58', wall: '#e2e1da', low: '#d8d6cd', end: '#dad9d1', ceil: '#e6e6e1', rack: '#cfd2d2', drape: '#c3cdb0' },
  dr3100: { model: 'dr3100', form: 'dr3100', n: 9, seat: 'recline', cloth: '#a81d2e', cover: '#e3e1da', shell: '#5a5335', arm: '#bab29c', floor: '#9a3a34', wall: '#dadbd6', low: '#d0d1cb', end: '#d2d4d0', ceil: '#e4e5e1', rack: '#cfd2d2', drape: '#dccfae' },
  'e200-chukuang': { model: 'chu', form: 'e200', n: 9, seat: 'recline', cloth: '#1e3450', cover: '#e5a913', shell: '#2d3238', arm: '#cdbd97', floor: '#6a3a33', wall: '#b48a5e', low: '#a97f55', end: '#a87c50', ceil: '#e3e4e0', rack: '#cfd2d2', drape: '#cfd3cd', warm: true },
  blue: { model: 'chu', form: 'blue', n: 5, tint: blue, seat: 'recline', back: .62, cloth: '#23392d', shell: '#23392d', arm: '#23292a', floor: '#77736a', wall: '#4d86b5', low: '#467dab', end: '#4a80ad', ceil: '#c9bb9c', rack: '#c9ccca', lamp: 'tube' },
  'thsr-700t': { model: 'thsr700t', form: 't700', n: 12, seat: 'recline', cloth: '#1c666d', cover: '#ced1d0', shell: '#4a4744', arm: '#3b3b3c', floor: '#8f8b80', wall: '#e9e8e3', low: '#e1e0da', end: '#d6d8d6', ceil: '#eeeeea', rack: '#1272ad', shade: .1 },
  n700st: { model: 'thsr700t', form: 'n700st', seats: 'thsr-700t', n: 12, seat: 'recline', cloth: '#3f98b4', cover: '#ebe8e4', shell: '#d8d4ce', arm: '#e3e0db', floor: '#5f5d5a', wall: '#ece9e5', low: '#e2dfda', end: '#d3d1cd', ceil: '#f1efeb', rack: '#dcdad5', shade: .1 },
  'alishan-dl': { model: 'dl', n: 6, tint: alishan, look, seat: 'recline', back: .66, cloth: '#5f8f63', cover: '#93bf8f', shell: '#567f59', arm: '#b8935c', floor: '#5b86b8', wall: '#e4dcc8', low: '#c79d68', end: '#c39a66', ceil: '#e6ddc6', rack: '#b98f5c' },
  emu900: { model: 'emu900', form: 'emu900', n: 10, seat: 'bench', cloth: '#5763b4', cover: '#79b9e4', floor: '#8b919b', wall: '#e2e5e6', low: '#d6dadc', end: '#d0d5d7', ceil: '#eef0f0', strap: '#eef0ee', pole: steel, rack: '#b4bec6' },
  emu500: { model: 'emu500', form: 'emu500', n: 4, seat: 'bench', cloth: '#2b3a3b', floor: '#4f8460', wall: '#dedbd0', low: '#d3d0c5', end: '#d0cdc2', ceil: '#e4dfd0', strap: '#dccba4', pole: steel },
  emu700: { model: 'emu700', form: 'emu700', n: 8, tint: fu, seat: 'tub', cloth: '#3f8f93', floor: '#aeb9bf', wall: '#e2e4e1', low: '#d6d9d6', end: '#d1d4d2', ceil: '#ecedea', strap: '#c9c9c6', pole: steel },
  haifeng: kitOf('haifeng'),
  shanlan: kitOf('shanlan'),
  emu800: { model: 'emu800', form: 'emu800', n: 8, seat: 'tub', cloth: '#2d3a78', floor: '#8fa3ab', wall: grey, low: '#d5d9da', end: '#cfd4d6', ceil: '#e9ebea', strap: '#eef0ee', pole: steel, rack: '#3b57a3' },
  dr1000: { model: 'dr1000', form: 'dr1000', n: 3, seat: 'bench', cloth: '#2f7a5c', floor: '#b3c6b4', wall: '#dcdcd2', low: '#d2d2c7', end: '#d5d5cb', ceil: '#e7e7e0', strap: '#eceee9', pole: steel, rack: '#c6cbca', drape: '#ddd6be' },
  c381: { model: 'c381', form: 'c381', n: 6, seat: 'shell', cloth: '#3f5a9a', alt: '#3f9d97', floor: '#c9cbc7', wall: grey, low: '#d3d7d8', end: '#cdd2d3', ceil: '#eceeed', strap: '#8a5a4a', pole: steel },
  // 新北投、小碧潭支線是三節編組，其他路線六節
  c371: { model: 'c371', form: 'c371', get n() { return /_XBT-/.test(window.ride?.trip?.id) ? 3 : 6; }, seat: 'shell', cloth: '#6cc4c4', floor: '#ddd7c8', wall: '#dfe2e2', low: '#d0d4d6', end: '#ccd1d3', ceil: '#eef0ee', strap: '#e3b21c', pole: steel },
  c321: { model: 'c321', form: 'c321', n: 6, seat: 'shell', cloth: '#4fa9ad', floor: '#d6cfbf', wall: '#d2d8da', low: '#c5cdd1', end: '#c2cacf', ceil: '#eceeed', strap: '#eef0ee', pole: steel },
  c301: { model: 'c301', form: 'c301', n: 6, seat: 'shell', cloth: '#4fa69c', floor: '#dcd6c6', wall: '#dedacf', low: '#cfccc2', end: '#cac8bf', ceil: '#eeeeea', strap: '#eef0ee', pole: steel },
  c341: { model: 'c341', form: 'c341', n: 6, seat: 'shell', cloth: '#4ba9b8', floor: '#cbccc8', wall: '#dedcd2', low: '#cfcec6', end: '#c9c9c2', ceil: '#eeeeea', strap: '#eef0ee', pole: steel },
  bt370: { model: 'br', form: 'wenhu', n: 4, seat: 'shell', cloth: '#4a80bf', floor: '#a3b3cf', wall: '#e3e1da', low: '#dbd9d1', end: '#d6d5ce', ceil: '#eeeeea', strap: '#d9dcdc', pole: '#6e8bb0', free: true },
  y100: { model: 'yellow', form: 'y100', n: 4, seat: 'shell', cloth: '#f0bd2e', alt: '#2f468c', floor: '#d8d8d4', wall: '#e4e4df', low: '#d9d9d4', end: '#d5d5cf', ceil: '#efefeb', strap: '#eebb2a', pole: '#eebb2a', free: true },
  sanying: { model: 'tmrt', form: 'sanying', seats: 'y100', n: 2, tint: sanying, seat: 'shell', cloth: '#3f98dc', alt: '#eef0f0', floor: '#5a4a86', wall: '#e8eaeb', low: '#dfe2e3', end: '#dde0e2', ceil: '#f0f1f1', strap: '#3f98dc', pole: steel, free: true },
  'tymc-commuter': { model: 'airport', form: 'tymcl', n: 4, seat: 'shell', cloth: '#9d86cf', floor: '#c4c4c6', wall: grey, low: '#d3d6d8', end: '#cfd3d5', ceil: '#ecedec', strap: '#eef0ee', pole: steel },
  'tymc-express': { model: 'express', form: 'tymce', n: 5, seat: 'recline', cloth: '#6c59a9', cover: '#cfc9e2', shell: '#2e2856', arm: '#3c3a44', floor: '#77747f', wall: '#e4e4e2', low: '#d9d9d8', end: '#d3d3d4', ceil: '#ecedec', rack: '#cfd2d4' },
  'krtc-siemens': { model: 'krtc', form: 'krtc', n: 3, seat: 'shell', cloth: '#2f9a72', floor: '#cfd3d1', wall: '#e0e3e2', low: '#d4d8d7', end: '#d0d4d3', ceil: '#edeeed', strap: '#2f9a72', pole: steel },
  'klrt-urbos3': { model: 'caf', form: 'urbos', n: 5, tint: pine, seat: 'tub', cloth: '#3f4f69', floor: '#a4b0b4', wall: '#dbe0d9', low: '#cfd5ce', end: '#cbd1cb', ceil: '#e5e8df', strap: '#e0d5be', pole: steel },
  'klrt-citadis': { model: 'citadis', form: 'citadis', n: 5, seat: 'tub', cloth: '#2fa79a', alt: '#8f969b', floor: '#8fa6ad', wall: '#dfe2e2', low: '#d3d7d8', end: '#cfd4d5', ceil: '#eceeed', strap: '#5a6066', pole: steel },
  'danhai-lrt': { model: 'danhai', form: 'danhai', n: 5, seat: 'tub', cloth: '#5fb4dd', floor: '#7f8489', wall: '#dfe2e2', low: '#d3d7d8', end: '#cfd4d5', ceil: '#e9ebea', strap: '#8b9196', pole: '#dfe3e4' },
  'ankeng-lrt': { model: 'danhai', form: 'ankeng', n: 5, tint: ankeng, seat: 'tub', cloth: '#efaa2f', floor: '#6f747a', wall: '#dfe2e2', low: '#d3d7d8', end: '#cfd4d5', ceil: '#e9ebea', strap: '#8b9196', pole: '#dfe3e4' },
  'tmrt-green': { model: 'tmrt', form: 'tmrt', n: 2, seat: 'shell', cloth: '#8dc63f', alt: '#e888ad', floor: '#2f9a6c', wall: '#dfe3e1', low: '#d4d9d6', end: '#d0d5d2', ceil: '#ecefed', strap: '#e4e8e5', pole: steel, free: true },
};

// 同系列換色：內裝借同一款，只換塗裝。有 form 的車，塗裝烤在車身檔裡，tint 換不到顏色，要給自己的 form
Object.assign(CARS, { cr381a: { ...CARS.c381, model: 'c371', form: 'cr381a', tint: wide }, 'emu900-rescue': { ...CARS.emu900, form: 'emu900r', tint: rescue }, dr2800: { ...CARS.dr3100, form: 'dr2800', n: 3, tint: railbus(false) }, dr2700: { ...CARS.dr3100, form: 'dr2700', n: 3, tint: bright }, dr3000: { ...CARS.dr3100, form: 'dr3000', n: 3, tint: railbus(true) },
  'emu500-blue': { ...CARS.emu500, tint: cobalt }, emu800r: { ...CARS.emu800, form: 'emu800r', tint: swapped }, mingri: { ...CARS['e200-chukuang'], form: 'mingri', n: 6, tint: sunriseTrain } });
CARS.shanhai = CARS.pingyuan = CARS.mingri;
// 從車外看進去的客室，顏色跟車內（coach.mjs）同一套
CARS.mingri = { ...CARS.mingri, cloth: '#1f3f9a', cover: '#2c3a5c', shell: '#4b4d55', arm: '#5b4a40', floor: '#8a5a4a', wall: '#8d604a', low: '#7f5643', end: '#655850', ceil: '#8f6249', rack: '#8d604a', drape: '#b7b0aa' };
CARS.dr2700 = { ...CARS.dr2700, cloth: '#4b4a3a', cover: '#606c36', shell: '#46463a', arm: '#8d9290', floor: '#7d4038', wall: '#6fa377', low: '#65966c', end: '#9a9c97', ceil: '#b4b5ae', rack: '#c9ccca', lamp: 'tube' };
// 下面這些車的資料是從別款抄來改的，那幾款有 Blender 車身，這裡的沒有，不拿掉會畫成別款
const bodyless = id => { const { form, seats, ...kit } = CARS[id]; return kit; };
// 車庫裡的柴電機車：後面拉莒光號客車
for (const id in hoods) CARS[id] = { ...bodyless('e200-chukuang'), n: 7, tint: hoods[id], look: look2 };
for (const id in shunters) CARS[id] = { ...bodyless('e200-chukuang'), n: 4, tint: shunters[id], look: look2 };
CARS.r200 = { ...bodyless('r100'), tint: boxes.r200 }; CARS.e100 = { ...bodyless('e200-chukuang'), n: 9, tint: e100, look: look2 }; CARS.e500 = { ...bodyless('pp-e1000'), n: 13, tint: boxes.e500, look: look2 };
for (const id in steams) CARS[id] = { ...bodyless('r100'), n: { ck101: 3, ck124: 5, ct250: 6 }[id] || 7, tender: !id.startsWith('ck'), tint: steams[id] };
CARS.val256 = { ...bodyless('bt370'), ...units.val256, cloth: '#e8a52c', floor: '#8c9094', wall: '#e8dfc6', low: '#ddd3b8', end: '#d9d0b8', ceil: '#efeadb', strap: '#d9dcdc', pole: steel };
CARS.shinkansen0 = { ...bodyless('thsr-700t'), ...round.shinkansen0, cloth: '#8a8078', cover: '#eeece4', shell: '#5d5650', arm: '#6d665e', floor: '#6f6a66', wall: '#e6e2d6', low: '#dbd6c8', end: '#cfc9ba', rack: '#c3c8ca', drape: '#c9a9b8' };
CARS.tengyun = { ...bodyless('r100'), n: 3, tint: smalls.tengyun }; CARS.tsc346 = { ...bodyless('alishan-dl'), n: 5, tint: smalls.tsc346, look: look2 }; CARS.shay31 = { ...bodyless('alishan-dl'), n: 4, tint: smalls.shay31, look: look2 };
// 糖鐵：機車後面拉四節敞開的觀光客車
for (const id in sugars) CARS[id] = { ...bodyless('alishan-dl'), n: 5, tint: sugars[id], look: look2 };
CARS.tscvictory.n = 1; // 勝利號只有一節
// EMU600 的車廂跟 EMU500 同一種，椅布換寶藍；EMU100、EMU1200 是對號車
CARS.emu600 = { ...bodyless('emu500'), ...units.emu600, cloth: '#21418f', floor: '#4f8a62', strap: '#e6e0c8' };
CARS.emu100 = { ...bodyless('pp-e1000'), ...units.emu100, model: 'emu500', cloth: '#1c5cb4', cover: '#eeeadb', shell: '#24406e', arm: '#dfd3a4', floor: '#1d4f7c', wall: '#d6d6cc', low: '#cccdc2', end: '#d3d5c8', drape: '#a9b8a6' };
CARS.emu1200 = { ...bodyless('pp-e1000'), ...units.emu1200, model: 'emu500', cloth: '#1d3350', cover: '#e9e6da', shell: '#8f918c', arm: '#a79a80', floor: '#2c5c97', wall: '#dad6c8', low: '#d0ccbe', end: '#e0dccd', rack: '#d9d3bf', drape: '#c79f76' };
CARS.emu200 = { ...bodyless('emu100'), ...units.emu200, cloth: '#476b22', cover: '#e4ebe4', shell: '#34501a', arm: '#d8cfae', floor: '#1d3557', wall: '#c9bfa0', low: '#bdb394', end: '#d3c8a4', rack: '#5d7f35', drape: '#a06a52' };
CARS.emu300 = { ...bodyless('emu100'), ...units.emu300, cloth: '#1f3fa6', cover: '#e6dfc4', shell: '#84878a', arm: '#cfc7ae', floor: '#6e1f2a', wall: '#e0d9c4', low: '#d4cdb8', end: '#d9d1ba', rack: '#1c5a4a', drape: '#a9a88c' };
CARS.emu400 = { ...bodyless('emu500'), ...units.emu400, cloth: '#24473c', floor: '#587f4e', strap: '#e0d3ab' };

// 貼圖裡哪幾塊是玻璃：直接看貼圖的透明度，每塊 [左, 右, 上, 下]，0～1
export function panesIn(atlas, name) {
  const { data, width: N } = atlas.light.image, k = N / 1024, [l, t, w, h] = tiles[name].map(v => Math.round(v * k)), clear = (x, y) => data[((t + y) * N + l + x) * 2 + 1] < 110, out = [];
  let from = -1; for (let x = 0; x <= w; x++) { let hit = 0; if (x < w) for (let y = 0; y < h; y += 2) hit += clear(x, y); const on = hit > h * .06; if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from > w * .08) { let a = h, b = 0; const m = (from + x) >> 1; for (let y = 0; y < h; y++) if (clear(m, y)) { a = Math.min(a, y); b = y; } out.push([from / w, x / w, a / h, (b + 1) / h]); } from = -1; } }
  return out;
}

// 一節車的窗、門、駕駛室。數字以車身自己的方向為準，駕駛室在 +z。m=-1 是車身做好之後又整個轉了半圈的車（柴聯車每組的尾車）
export function shapeOf(p, atlas) {
  if (p.form) return shapeOfForm(p); // Blender 做的車身，門窗位置跟模型同一份
  const L = p.bodyLengthM / 2, r = L - p.nose, s = { p, L, r, m: p.ext && p.diesel && p.i % 3 === 2 && !p.last ? -1 : 1, f: p.flip ? -1 : 1 };
  if (p.ext) {
    const o = openings(p), cw = p.hsr ? 0 : p.tram ? .83 : p.rubber ? .64 : p.forest ? .67 : 1.185;
    Object.assign(s, { glass: o.glass, doors: o.doors, dw: o.dw, doorY: p.base + .929, doorH: 1.886, cy: p.paneY, ch: p.windowH, cabs: p.cab && !p.power && cw ? [{ z: r - (p.cabW || cw) / 2 - .076, w: p.cabW || cw }] : [], cabH: p.cabT || p.windowH * .963, cabY: p.cabY });
    s.front = p.cab ? cw ? r - cw - .2 : r - .1 : L - .12; s.back = -L + .12; s.round = p.tram ? .13 : p.hsr ? .16 : p.metro ? .09 : p.id.startsWith('temu') ? .11 : .06; s.empty = p.power || !o.glass.length;
    s.arc = p.forest && p.power ? [90, 91] : p.hsr ? [p.roof - 1.05, p.roof + .02] : [p.roof - .62, p.roof + .02]; s.low = p.floor;
    // 機車：沒有客室，只有駕駛室看得進去。hood 是柴油機車那種獨立的駕駛室，其餘在車頭車尾各一間
    if (p.power) { s.hood = p.hood; s.loco = !!s.hood || p.cab; if (!s.hood) { s.cabs = [{ z: r - .73, w: 1.098 }, { z: -L + .71, w: 1.098 }]; s.crews = [{ z: r - 1.772 }, { z: -L + 1.771 }]; s.cabH = .984; s.front = r - 2.35; } }
  } else {
    const o = layout(p), d = p.d, m = p.m;
    Object.assign(s, { glass: o.panes.filter(a => a.role === 'seat'), doors: o.doors, dw: p.doors + .087, doorH: (m ? 1.86 : d ? 1.8 : 1.84) + .044, cy: m ? 2.355 : 2.35, ch: m ? 1.036 : 1.01, cabs: o.panes.filter(a => a.role === 'cab').map(a => d && a.z < 0 ? { z: -8.59, w: .66 } : a), cabH: m ? 1.036 : 1.01 });
    s.doorY = p.base + (s.doorH - .044) / 2; s.front = p.cab ? d ? 7.42 : m ? 9.05 : 6.62 : L - .12; s.back = d ? -7.42 : -L + .12; s.round = m ? .08 : .06; s.arc = [p.roof - .6, p.roof + .03]; s.low = .8;
  }
  if (p.sit) Object.assign(s, { empty: true, open: true, loco: false, hood: null, cabs: [], crews: null, doors: [], glass: [{ z: 0, w: p.driver ? 0 : 5 }], cy: p.floor + .95, ch: 1.2, low: p.floor }); // 四面敞開的客車。有司機的是勝利號，車身自己開了窗，不用再挖
  s.skin = p.width / 2 - .03; s.base = p.base; if (p.round) s.round = p.round;
  // 車門、駕駛室側窗的玻璃：左右兩側的貼圖互為鏡像，單片的取兩邊都有的範圍
  const cut = (list, w, h, y, panes) => { const out = []; let lo = 0, hi = 0; for (const [a, b, t, d] of panes) { lo = y + h * (.5 - d); hi = y + h * (.5 - t); for (const c of list) { const A = (a - .5) * (w ?? c.w), B = (b - .5) * (w ?? c.w), l = Math.max(A, -B), g = Math.min(B, -A); if (panes.length > 1) out.push([c.z + A, c.z + B]); else out.push([c.z + l, c.z + g]); } } return { spans: out, lo, hi }; };
  s.doorGlass = cut(s.doors.map(z => ({ z })), s.dw, s.doorH, s.doorY, panesIn(atlas, 'door')); if (s.crews) s.doorGlass = cut(s.crews, .819, 1.836, 2.142, panesIn(atlas, 'crew')); s.tall = p.open ? p.open(p).tall : []; for (const o of s.tall) s.doorGlass.spans.push([o.z - o.w / 2 + .075, o.z + o.w / 2 - .075]); const g = panesIn(atlas, 'cab'); s.cabY ||= s.cy; s.cabGlass = cut(s.cabs, null, s.cabH, s.cabY, g.length ? [[g[0][0], g.at(-1)[1], g[0][2], g[0][3]]] : g); // 中間的窗框在貼圖上，牆上開一整格
  return s;
}

// 轉向架：每節車的中心位置（同樣以車身方向為準）、輪徑、軸距、軌距。數字與車身模型底下那組相同
export function bogiesOf(p) {
  if (p.gear) return p.gear;
  if (!p.ext) return { z: [p.truck / 2, -p.truck / 2], R: p.wheel / 2, axle: p.axle, rail: p.rail };
  const R = p.tram ? .285 : p.rubber ? .384 : p.forest ? p.power ? .3395 : .301 : p.hsr ? .43 : .419, ax = p.tram ? .87 : p.forest ? p.power ? .635 : .716 : p.rubber ? .825 : 1.137, L = p.bodyLengthM / 2;
  const at = s => s * Math.min(p.bodyLengthM * .351, L - ax - R - .241, p.hsr && p.cab && s === 1 ? L - p.nose - ax - .51 : Infinity);
  if (p.power && !p.forest && p.id === 'chu') return { z: [1, -1].map(s => s * Math.min(p.bodyLengthM * .31, L - 1.7 - R - .3)), R, axle: 3.4, rail: p.rail, three: true }; // 三軸轉向架
  return { z: p.tram ? p.i % 2 ? [] : [p.cab ? -.635 : 0] : [at(1), at(-1)], R, axle: ax * 2, rail: p.rail, tyre: p.rubber };
}

// 每節一列的開孔表：沿車長每 1/32 公尺記一次「離最近的窗邊多遠」，負的在窗裡面。R 車窗、G 車門玻璃、B 駕駛室側窗、A 車門
export const SPAN = 32, STEP = 32;
export function holesOf(T, shapes) {
  const W = SPAN * STEP, a = new Float32Array(W * 16 * 4).fill(9), near = (z, list) => { let d = 9; for (const [l, r] of list) d = Math.min(d, Math.max(l - z, z - r)); return d; };
  for (const [i, s] of shapes.entries()) { const win = s.glass.map(g => [g.z - g.w / 2, g.z + g.w / 2]), leaf = s.doors.map(z => [z - s.dw / 2, z + s.dw / 2]); for (let x = 0; x < W; x++) { const z = ((x + .5) / STEP - SPAN / 2) * s.m, o = (i * W + x) * 4; a[o] = near(z, win); a[o + 1] = near(z, s.doorGlass.spans); a[o + 2] = near(z, s.cabGlass.spans); a[o + 3] = near(z, leaf); } }
  const t = new T.DataTexture(a, W, 16, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t;
}
// 查開孔表用的著色器片段
export const CUT = `uniform highp sampler2D holes90;
vec4 cut90(float z,int car){float x=clamp((z+${(SPAN / 2).toFixed(1)})*${STEP.toFixed(1)}-.5,0.,${(SPAN * STEP - 2).toFixed(1)}),i=floor(x);return mix(texelFetch(holes90,ivec2(int(i),car),0),texelFetch(holes90,ivec2(int(i)+1,car),0),x-i);}
float hole90(float dz,float dy,float r){vec2 q=vec2(dz,dy)+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}`;
