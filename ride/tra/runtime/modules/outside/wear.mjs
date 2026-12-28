// 自製列車的車外：照機務段設計的塗裝換色、疊圖案、換編組，第一節兩側寫名字與車號。
// 顏色與圖案公式跟機務段同一份（rail-3d/livery-paint.js）。開列車把這列車放在 sessionStorage，網址帶 wear=1 才讀。
import { MASK, colorAt, stockOf, inkFor } from '../../../../../rail-3d/livery-paint.js';
import { profile } from '../../fleet/c137/parts.mjs';
import { loadForm } from './form-data.mjs';

export function wearing() {
  try { const m = JSON.parse(sessionStorage.getItem('railisland.drive.mine')); return m?.modelId ? { ...m.design, model: m.modelId, name: m.name, mark: m.mark, badge: m.badge } : null; } catch { return null; }
}

const hexOf = v => typeof v === 'string' && /^#[\da-f]{6}$/i.test(v) ? v.toLowerCase() : null, rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), lum = h => { const [r, g, b] = rgb(h); return .3 * r + .59 * g + .11 * b; };
// 不鏽鋼的漸層：上了漆照原本的明暗留一點起伏
const STEEL = new Set('#859198 #dce1df #b7c1c1 #cfd6d7 #899499 #76878c #d5dadc #b9c6c7 #dee1e1 #9daaad #9ca6ad #dbddd8 #b3bfc2 #d9dcda #969faa #899096 #d8dad6 #b3bdbf #cbd2d3 #adb4b7 #bbbeba #fffef8 #ebece7 #f4f3ee'.split(' '));
// 車身圖裡寫死的顏色屬於哪一區，先看車款再看車身。沒寫的照規格：skin 是車身，band、accent、belts 是腰帶，lid 是車頂。「*.8」是同一區但暗一點的地方
const FACE = { '#0c171e': 'face' }, YELLOW = { '#f7c333': 'face', '#fbca4f': 'face', '#e2ae36': 'face', '#e27828': 'band', '#dc671e': 'band', '#d56b1d': 'band', '#f6b833': 'band', '#db6b23': 'band' };
const HOOD = { '#e65f2b': 'body', '#f3f0e6': 'band', '#8b9397': 'roof', '#c9ced0': 'roof', '#8e3514': 'body*.6', '#c4502a': 'body*.85' }; // 罩式柴電機車（shed-hood.mjs）
const STEAM = { '#1b1d1f': 'body', '#c9a24a': 'band', '#ece8dc': 'band', '#b3261c': 'face' };
const FIXED = {
  emu900: FACE, temu2000: FACE, e1000: { ...FACE, '#b8c4c8': 'body', '#fff4d7': 'body', '#fff3d3': 'body' }, thsr700t: FACE, temu1000: { ...FACE, '#545d64': null, '#595e61': 'face' },
  emu700: { '#eef0ee': 'face', '#1f58b4': 'band', '#f0bd4e': 'band' }, emu500: { '#8b7263': 'face' }, dr1000: YELLOW, emu3000: { '#101a20': 'face' },
  emu800: { '#f2c431': 'band', '#185193': 'band', '#f5cf50': 'band', '#175596': 'band', '#2f4fb0': 'band', '#f3d02f': 'band' }, chu: { '#ed7125': 'body', '#fcebd0': 'band', '#f6cf56': 'band', '#ffedc7': 'band' },
  emu100: { '#f0603a': 'face', '#e6d48e': 'body', '#c4842a': 'band' }, emu600: { '#8b7263': 'roof', '#c9ced0': 'face' }, emu1200: { '#eeeeea': 'body', '#e4e5e2': 'body', '#b8323f': 'band', '#ee6a3c': 'face' },
  dr2700: { '#c6ccce': 'body', '#7f5f52': 'roof' },                 // 整片不鏽鋼
  r20: HOOD, r100: HOOD, r150: HOOD, r180: HOOD, dhl100: HOOD, e500: { '#f06a2e': 'body', '#2e3236': 'band', '#9faab6': 'roof', '#a8481c': 'body*.7' }, r200: { '#173660': 'body', '#0b1626': 'body*.4', '#f2f3f1': 'band' }, ck124: STEAM, ct273: STEAM, dt668: STEAM,
  mingri: { '#ef6a2b': 'band' },                                    // 機車側面的弧線
  dl: { '#ad1d1d': 'body', '#881315': 'body*.79', '#8b161b': 'body*.8', '#7f1015': 'body*.73', '#5b1216': 'body*.53', '#5c0d11': 'body*.53', '#c9514f': 'body*1.16', '#e6e3d8': 'band' },
  // 下緣漸層到白的七階：淺的三階算腰帶，其餘算車身，跟機務段的車模一樣
  haifeng: { '#cdf1e8': 'band', '#c4eee5': 'band', '#bbebe1': 'band', '#ccf0e8': 'band', '#d2f2ea': 'band', '#b2e8de': 'body', '#a9e5db': 'body', '#a0e2d7': 'body', '#97dfd4': 'body', '#a8e4da': 'body', '#b5e9df': 'body' },
  shanlan: { '#edf0bd': 'band', '#e9eeaf': 'band', '#e5eca2': 'band', '#ecf0ba': 'band', '#eff1c4': 'band', '#e2ea94': 'body', '#dee786': 'body', '#dae579': 'body', '#d6e36b': 'body', '#dde786': 'body', '#e3ea99': 'body' },
};
// 客車：電力、柴油機車後面掛什麼就畫什麼。belts 是 [高度, 寬, 顏色]
const COACH = {
  juguang: ['#ec7838', '#f2eedc', [[1.5, .2]]], fuxing: ['#1e6ec4', '#edf0ee', [[1.5, .16]]], ppcoach: ['#cdd3d5', '#ee6a2c', [[1.36, .3], [3.36, .16]]], bluecoach: ['#232e48', '#f2eedc', [[1.72, .13]]], mingricoach: ['#15181d', '#d2441a', [[1.36, .26], [1.58, .05]]],
};

// Blender 做的車身：頂點顏色屬於哪一區，第一個是那一區的主色。「*.9」是同一區但暗一點，「10:」只算那種表面（10 是車頭的黑面罩）。
// seam 是夾在中間的細線，平常留原廠色，腰帶併進車身時才跟著車身。沒列的（冷氣、車底、膠條）都不動
const STAINLESS = 'b9bcbc a7aaaa aeb1b0 b0b3b2 a8abab b5b8b8 b3b7b7';
const FORMS = {
  emu500: { body: STAINLESS, band: '2a62c4 2459b8', seam: 'eef1f2', roof: '7f8283', face: '8b8378' },
  emu700: { body: STAINLESS, band: '1f4fb0 f39a2b', seam: 'eef0ef', roof: '8f9394', face: 'b6b9ba' },
  emu800: { body: STAINLESS + ' a9aeb2', band: 'f7cf14 2445a8', roof: '8f9394' },
  emu800r: { body: STAINLESS + ' a9aeb2', band: 'f7cf14 2445a8', roof: '8f9394' },
  emu900: { body: STAINLESS + ' aeb4ba', band: '7ed63c', roof: 'a3a7a8', face: '10:14171a' },
  emu3000: { body: 'eceeed', band: 'd93440', roof: '4a5056', face: '10:1d2228' },
  temu1000: { body: 'eef0ee', band: 'ee7a1e', roof: 'd5d8d6', face: '10:17191c 10:141618' },
  temu2000: { body: 'eef0ee', band: 'cf1b2a', roof: 'd3d6d5', face: '10:1a1d20 10:2b3136' },
  haifeng: { body: '92ddd2 97ded4 a0e2d7 a9e4db b2e8de 6cc2b6*.85 8a6a3a', band: 'cdf0e8 c4eee5 bbeae1', roof: '5a6167' },   // 8a6a3a 是車頭的「海風」「山嵐」立體字，換了車身色就跟著藏起來
  shanlan: { body: 'd4e264 d6e36b dae579 dee786 e2ea94 b6c548*.85 8a6a3a', band: 'edf0bd e9eeaf e5eca2', roof: '5a6167' },
  dr2700: { body: 'b4b8b8 ' + STAINLESS, roof: '7a5f55 7a5445' },
  dr1000: { body: STAINLESS, band: 'ea6138 f0c21d', roof: '6d6e6e', face: 'f3bd22' },
  dr3100: { body: STAINLESS, band: 'ec5f2a f0c21d', roof: '6d6e6e', face: 'f5b71c' },
  t700: { body: 'eeeae0 e4e1d8', band: 'f07a22', seam: '4d4a4b', roof: '8b8d8c', face: '10:121518' }, // 車頂那一格在 700T 是下面的裙板，跟機務段一樣
  e200: { body: 'ee5a22', band: 'f2dcb4', roof: 'dcc79f' },
  blue: { body: '294b80 213d69*.85 38507c 3a4a63*.85', band: 'eef1f0' },
  mingri: { body: '212427', band: 'ee5a22', top: 3.5 },   // 車頂跟車身同色，高過這裡又朝上的算車頂
  pp: { body: 'c9ccc9 a9acaa*.85', band: 'e8612a b7232c' },
};
// 客車：用哪一款車身的車廂、裡面照哪一款、顏色怎麼分
const HAUL = {
  juguang: ['e200', 'e200-chukuang', { body: 'ee5a22', band: 'f2dcb4', seam: 'f0ede4', roof: 'a9a59b' }], fuxing: ['e200', 'e200-chukuang', { body: 'ee5a22 f2dcb4', band: 'f0ede4', roof: 'a9a59b' }],
  ppcoach: ['pp', 'pp-e1000', { body: 'b9b6ac c3c0b6', band: 'e8612a b7232c', roof: '8d8a83' }], bluecoach: ['blue', 'blue', { body: '1d6f8f', band: 'e8ece8', roof: '2f6277' }], mingricoach: ['mingri', 'mingri', { body: '4a4f52', band: 'ee5a22', seam: '1b1e20', roof: '5b6062' }],
};
// 機車頭車身檔裡本來就掛著的客車；沒另外選客車時，顏色也照那一款分
const HOME = { e200: 'juguang', pp: 'ppcoach', blue: 'bluecoach', mingri: 'mingricoach' };
// 車頭左右兩塊號牌：車身檔裡是寫死的立體字，有自己的車號就蓋上一塊。中心 x、y，字面前緣 z，寬、高，底色、字色
const PLATE = { e200: [.66, 2.47, 8.278, .39, .155, '#15181a', '#e9eae6'], blue: [.47, 3.75, 6.356, .44, .19, '#1a1d20', '#eef1f0'] }; PLATE.mingri = PLATE.e200;

// 圖案鋪在車身的哪個範圍。下緣要算到車身最底下，不是車門的門檻
const boxOf = p => ({ half: p.bodyLengthM / 2, lo: p.hood?.lo ?? (p.ext && !p.form ? p.floor : (p.outline || profile(p))[0][0]), hi: p.roof - .4 });

/** 換好裝的這列車。base 是 cars.mjs 裡這款車的資料，all 是全部車款 */
export function createWear(d, base, all = {}) {
  const painted = Object.keys(d.paint || {}).length > 0 || d.pattern > 0, table = new Map(), parts = [], own = a => d.paint?.[a], bodyHex = id => own('body') || stockOf(id, 'body');
  const idOf = p => (p.power || p.i === 0 || p.tender || !d.coach ? d.model : d.coach);
  const put = (map, hex, area) => { const h = hexOf(hex); if (h && !map.has(h)) map.set(h, area); };
  const paintOf = (area, id) => (own(area) ? area === 'band' && own('band') === 'body' ? bodyHex(id) : own(area) : null);
  const inked = hex => {
    const h = hexOf(hex), [area, dim] = (h && (table.get(h) ?? (STEEL.has(h) ? 'body' : null)))?.split('*') || [], to = area && paintOf(area, d.model); if (!to) return hex;
    if (!STEEL.has(h) && !dim) return to;
    const k = +dim || Math.min(1.06, .55 + .45 * lum(h) / 205); return '#' + rgb(to).map(v => Math.round(Math.min(255, v * k)).toString(16).padStart(2, '0')).join('');
  };
  // 車身的貼圖都經過這支筆，顏色在下筆的時候換掉，燈和號誌維持原樣
  const ink = c => new Proxy(c, {
    get(t, k) { const v = t[k]; if (k === 'createLinearGradient') return (...a) => { const g = t.createLinearGradient(...a), add = g.addColorStop.bind(g); g.addColorStop = (at, hex) => add(at, inked(hex)); return g; }; return typeof v === 'function' ? v.bind(t) : v; },
    set(t, k, v) { t[k] = k === 'fillStyle' || k === 'strokeStyle' ? inked(v) : v; return true; },
  });
  const tint = p => {
    const from = typeof base?.tint === 'function' ? base.tint(p) : base?.tint || {}, id = idOf({ ...p, tender: from.tender }), c = p.i && !p.power && !from.tender && COACH[d.coach], look = c ? { skin: c[0], band: c[1], accent: c[1], belts: c[2].map(b => [...b, c[1]]), plain: true } : {}, q = { ...p, ...from, ...look }, own1 = new Map();
    const fixed = FIXED[d.model] || FIXED[p.id]; for (const [h, a] of Object.entries(fixed && !(c && p.id === 'chu') ? fixed : {})) put(own1, h, a);
    put(own1, q.skin, 'body'); for (const h of [q.band, q.accent, ...(q.belts || []).map(b => b[2])]) put(own1, h, 'band'); put(own1, q.lid, 'roof');
    // 只漆車身時車頂留原廠色，不然整節連車頂一起變色
    const lid = painted && p.ext && !p.forest && !from.build ? own('roof') || q.lid || stockOf(id, 'roof') : null, out = { ...from, ...look, ink, ...from.no && d.no && !d.bare && { no: d.no } };
    if (lid) { out.lid = lid; own1.set(hexOf(lid), 'roof'); }
    for (const [h, a] of own1) put(table, h, a);
    parts[p.i] = { id, areas: own1, skin: hexOf(q.skin) };
    return out;
  };
  // 換掉一節新車身的顏色：上了漆的不鏽鋼改成烤漆，能疊圖案的地方加 128，壓紋鋼板上了漆的加 256
  const dyed = (kind, step, areas, id, stockHue) => {
    const book = new Map(), join = own('band') === 'body';
    const top = areas.top && paintOf('roof', id);
    for (const [area, list] of Object.entries(areas)) if (area !== 'top') for (const word of list.split(' ')) {
      const [, only, hex, dim] = word.match(/^(?:(\d+):)?([\da-f]{6})(?:\*(.+))?$/), a = area === 'seam' ? join ? 'body' : null : area, to = a && (paintOf(a, id) || stockHue && stockOf(id, a));
      if (a) book.set((only || '') + hex, { to: to && rgb(to).map(v => Math.round(v * (dim || 1))), coated: a === 'body' || a === 'band' && join });
    }
    return { ...kind, lods: kind.lods.map(g => {
      const P = g.P.slice(), C = g.C.slice();
      for (let i = 0; i < C.length; i += 4) {
        const mode = P[i + 3] & 63; if (mode > 3 && mode < 10 || mode > 13) continue;
        const hex = ((C[i] << 16 | C[i + 1] << 8 | C[i + 2]) + 0x1000000).toString(16).slice(1), q = book.get(mode + hex) || book.get(hex); if (!q) continue;
        if (top && P[i + 1] * step > areas.top && g.N[i + 1] > 64 && q.coated) { C.set(rgb(top), i); continue; }
        if (q.to) { C.set(q.to, i); if (mode === 1) P[i + 3]--; else if (mode > 11) P[i + 3] += 256; }
        if (q.coated) P[i + 3] += 128;
      }
      return { ...g, P, C, bank: null };
    }) };
  };
  const haul = base?.form && HAUL[d.coach], count = d.coach ? (d.model === 'e1000' || base?.tender ? 2 : 1) + d.count : base?.n || 12;
  return {
    // 掛哪一種客車，裡面就照那一種
    kit: base && { ...(haul ? { ...all[haul[1]], seats: haul[1], model: base.model, form: base.form, tint: base.tint } : base), n: count },
    /** Blender 做的車身換色、換客車 */
    async form(stock) {
      const lead = FORMS[base.form]; if (!lead) return stock;
      const rear = haul && (haul[0] === base.form ? stock : await loadForm(haul[0])), kinds = {}, trailer = rear && rear.step === stock.step, home = HOME[base.form];
      for (const [k, v] of Object.entries(stock.kinds)) if (!trailer || k === 'cab') kinds[k] = home && k !== 'cab' ? dyed(v, stock.step, HAUL[home][2], home) : dyed(v, stock.step, lead, d.model);
      if (trailer) for (const [k, v] of Object.entries(rear.kinds)) if (k !== 'cab') kinds[k] = dyed(v, rear.step, haul[2], d.coach, d.coach === 'fuxing');
      return { ...stock, kinds };
    },
    /** 圖案：form.mjs 的著色器要的公式與數值。沒選圖案就不用 */
    coat(T, cars) {
      if (!painted) return null; const lin = h => new T.Vector3(...rgb(h).map(v => (v / 255) ** 2.2));
      return {
        uniforms: { coatBox: { value: Array.from({ length: 16 }, (_, i) => { const p = cars[i]; if (!p) return new T.Vector4(0, 1, 1, 1); const { half, lo, hi } = boxOf(p); return new T.Vector4(lo, hi, half, p.cab || p.power ? 1 : -1); }) }, coatTwo: { value: lin(colorAt(d, d.model, 'second')) }, coatThin: { value: lin(colorAt(d, d.model, 'line') || '#ffffff') }, coatLine: { value: colorAt(d, d.model, 'line') ? 1 : 0 }, coatMode: { value: d.pattern || 0 } },
        head: `varying vec2 coat9;uniform vec4 coatBox[16];uniform vec3 coatTwo,coatThin;uniform float coatMode,coatLine;${MASK}
vec3 coatOver(vec3 p,int car,vec3 at,inout bool steel){
 vec4 b=coatBox[car];float t=b.y-b.x,h=(at.y-b.x)/t,x=(at.z*b.w-(coatMode>15.5?abs(at.x):0.))/t,e=livSoft(h),f=livSoft(x);
 if(coat9.y>.5)steel=false;if(coat9.x<.5||coatMode<.5)return p;
 vec2 k=livPick(coatMode,h,x,b.z/t*b.w,e,f);if(k.x>.5||k.y*coatLine>.5)steel=false;return mix(mix(p,coatThin,k.y*coatLine),coatTwo,k.x);}`,
      };
    },
    tint,
    /** 車身頂點換色，並記下每一點在圖案上的位置。要在 reskin 之後、glazing 之前 */
    paint(T, cars, body) {
      const g = body.geometry, P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color136, G = g.attributes.tag136, at = new Float32Array(P.count * 4), key = (r, g, b) => [r, g, b].map(v => Math.fround(v).toFixed(5)).join();
      const books = parts.map(p => new Map([...p.areas].map(([h, a]) => [key(...new T.Color(h).toArray()), a]))), to = parts.map(p => Object.fromEntries(['body', 'band', 'roof', 'face'].map(a => [a, paintOf(a, p.id) && new T.Color(paintOf(a, p.id)).toArray()])));
      for (let i = 0; i < P.count; i++) {
        const n = G.getX(i), p = cars[n], mode = G.getY(i), y = P.getY(i), z = P.getZ(i), { half, lo, hi } = boxOf(p), x = p.cab || p.power ? z : -z, tread = p.hood ? p.floor : lo;
        at.set([0, (x - (d.pattern === 16 ? Math.abs(P.getX(i)) : 0)) / (hi - lo), (y - lo) / (hi - lo), half / (hi - lo) * (p.cab || p.power ? 1 : -1)], i * 4);
        if (mode === 4 || mode === 5) { at[i * 4] = 4; continue; }
        if (![0, 1, 2, 9, 10, 11, 14].includes(mode) || y < tread - .05) continue; // 11、14 是阿里山機車的漆面與百葉
        let [area, dim] = books[n].get(key(C.getX(i), C.getY(i), C.getZ(i)))?.split('*') || []; if (!area) continue;
        if (!p.ext && area === 'body' && (N.getY(i) > .45 || y > p.roof - .12)) area = 'roof';
        const hue = to[n][area]; if (hue) C.setXYZ(i, ...(dim ? hue.map(v => v * dim ** 2.2) : hue));
        if (area === 'body' || area === 'band' && own('band') === 'body') { at[i * 4] = 1; if (hue && mode === 9) G.setY(i, 10); }   // 上了漆就不再是裸露的不鏽鋼
      }
      g.setAttribute('coat', new T.BufferAttribute(at, 4));
      const m = body.material, swap = (s, a, b) => { if (s.split(a).length !== 2) throw Error('塗裝對不上車身材質：' + a.slice(0, 40)); return s.replace(a, () => b); }, vec = h => new T.Vector3(...new T.Color(h).toArray()), flat = h => new T.Vector3(...rgb(h).map(v => v / 255));
      const skin = own('body') || parts.at(-1).skin || '#c0c6ca', belt = paintOf('band', d.model);
      let f = m.fragmentShader;
      f = swap(f, 'float band(float y,float a,float b){', `varying vec4 coatAt;uniform vec3 coatSkin,coatTwo,coatThin,coatBelt;uniform float coatMode,coatLine,coatBand;${MASK}
vec2 coatK=vec2(0.);
vec3 coatOver(vec3 p){return mix(mix(p,coatThin,coatK.y*coatLine),coatTwo,coatK.x);}
vec3 coatStripe(vec3 p){return coatBand>1.5?coatOver(pow(coatSkin,vec3(2.2))):coatBand>.5?coatBelt:p;}
float band(float y,float a,float b){`);
      f = swap(f, 'void main(){', 'void main(){\n {float e=livSoft(coatAt.z),q=livSoft(coatAt.y);if(coatMode>.5)coatK=livPick(coatMode,coatAt.z,coatAt.y,coatAt.w,e,q);}');
      // 阿里山機車：遠看時百葉的縫併進車身色，不併進原廠的紅
      const slat = 'if(pigment.r<.03)pigment=mix(pigment,vec3(.16,.012,.012),'; if (f.includes(slat)) f = f.replace(slat, 'if(coatAt.x<.5&&pigment.r<.03)pigment=mix(pigment,coatOver(pow(coatSkin,vec3(2.2)))*.38,');
      f = swap(f, 'vec3 pigment=pigment136;', 'vec3 pigment=coatAt.x>.5&&coatAt.x<1.5?coatOver(pigment136):pigment136;');
      // 車門與車頭的貼圖：跟車身同色的地方也要接上圖案
      f = swap(f, 'if(flag136.z>.5) pigment=pow(src.rgb,vec3(2.2));', `if(flag136.z>.5){pigment=pow(src.rgb,vec3(2.2));if(coatAt.x>3.5){vec3 l=vec3(.3,.59,.11);float a=dot(src.rgb,l),b=dot(coatSkin,l),e=2.*length((src.rgb-a)-(coatSkin-b))+abs(a-b),same=1.-smoothstep(.16,.32,e);if(coatMode>.5)pigment=mix(pigment,coatOver(pigment),same);src.rgb=max(src.rgb,vec3(same));}}`);   // src 調亮：skin.mjs 最後會把貼圖上很深的地方去彩度，深色車身不能算在內
      for (const c of ['vec3(.008,.092,.27)', 'vec3(.97,.6,.018)', 'vec3(.73,.04,.055)', 'vec3(.76,.157,.012)', 'vec3(1.,.539,.026)']) f = swap(f, c, `coatStripe(${c})`);
      m.fragmentShader = f;
      m.vertexShader = swap(swap(m.vertexShader, 'varying vec2 pixel136;', 'attribute vec4 coat;varying vec4 coatAt;varying vec2 pixel136;'), 'at136=position;', 'at136=position;coatAt=coat;');
      Object.assign(m.uniforms, { coatSkin: { value: flat(skin) }, coatTwo: { value: vec(colorAt(d, d.model, 'second')) }, coatThin: { value: vec(colorAt(d, d.model, 'line') || '#ffffff') }, coatLine: { value: colorAt(d, d.model, 'line') ? 1 : 0 }, coatBelt: { value: vec(belt || '#ffffff') }, coatBand: { value: own('band') === 'body' ? 2 : belt ? 1 : 0 }, coatMode: { value: d.pattern || 0 } });
      m.needsUpdate = true;
    },
    /** 名字與車號：貼在第一節兩側的窗下，避開車門 */
    letter(T, object, p, shape) {
      const X = p.outline && (y => { const q = p.outline; let j = q.findIndex(a => a[0] >= y); if (j < 1) j = 1; const [a, b] = [q[j - 1], q[j]]; return a[1] + (b[1] - a[1]) * Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0] || 1))); });
      const text = d.bare ? '' : d.name || '', no = d.bare ? '' : d.no || ''; if (!text && !no) return null;
      const L = p.bodyLengthM / 2, wide = p.tag?.wide || Math.min(2.6, L * .5), doors = shape?.doors || [], top = shape?.glass?.length ? shape.cy - shape.ch / 2 : 1.95, y = p.tag ? p.tag.y : p.forest ? 1.42 : Math.min(top - .26, (p.base ?? .94) + .62), want = p.power ? 0 : L * .3, tag = p.tag;
      const z = tag ? tag.z : Array.from({ length: 81 }, (_, i) => -L * .7 + i / 80 * L * 1.4).filter(q => doors.every(a => Math.abs(a - q) > wide / 2 + (shape.dw || .8) / 2 + .08)).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0] ?? want;
      const { ink: color, rim } = inkFor(own('body') ? d : { ...d, paint: { ...d.paint, body: parts[0].skin } }, d.model, boxOf(p), z, y, wide);
      const c = document.createElement('canvas'); c.width = 640; c.height = 128; const g = c.getContext('2d'), font = (w, n) => `${w} ${n}px -apple-system,"PingFang TC","Noto Sans TC",sans-serif`;
      g.fillStyle = color; g.strokeStyle = rim || color; g.lineWidth = 12; g.lineJoin = 'round'; g.textBaseline = 'middle'; const write = (t, x, y) => { if (rim) g.strokeText(t, x, y); g.fillText(t, x, y); }; g.font = font(900, 78); const a = g.measureText(text).width; g.font = font(700, 50); const b = no ? g.measureText(no).width : 0, gap = text && no ? 26 : 0, k = Math.min(1, 620 / (a + b + gap));
      g.translate((640 - (a + b + gap) * k) / 2, 64); g.scale(k, k); g.font = font(900, 78); write(text, 0, 2); g.font = font(700, 50); if (no) write(no, a + gap, 12);
      const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
      const m = new T.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: .55, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), plane = new T.PlaneGeometry(wide, wide / 5);
      for (const s of [1, -1]) { const o = new T.Mesh(plane, m); o.name = '車身名字'; o.rotation.y = s * Math.PI / 2; o.position.set(s * (tag ? tag.x : X ? Math.max(X(y - wide / 10), X(y), X(y + wide / 10)) + .012 : p.width / 2 + (p.power ? .04 : .012)), y, z); o.renderOrder = 1; object.add(o); }
      const trash = [map, m, plane], at = no && PLATE[base?.form];
      if (at) {
        const [px, py, pz, w, h, ground, ink] = at, e = document.createElement('canvas'); e.width = 256; e.height = Math.round(256 * h / w); const q = e.getContext('2d'); q.fillStyle = ground; q.fillRect(0, 0, 256, e.height); q.font = font(700, 84); const fit = Math.min(1, 226 / q.measureText(no).width);
        q.translate(128, e.height / 2 + 4); q.scale(fit, fit); q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = ink; q.fillText(no, 0, 0);
        const face = new T.CanvasTexture(e); face.colorSpace = T.SRGBColorSpace; face.anisotropy = 8; const skin = new T.MeshStandardMaterial({ map: face, roughness: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), board = new T.PlaneGeometry(w, h);
        for (const s of [1, -1]) { const o = new T.Mesh(board, skin); o.name = '車頭號牌'; o.position.set(s * px, py, pz); object.add(o); } trash.push(face, skin, board);
      }
      return { dispose() { for (const x of trash) x.dispose(); } };
    },
  };
}
