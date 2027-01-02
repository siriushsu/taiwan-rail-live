import { t as shared, pickText } from '../i18n/index.js';
import { createPedals } from '../core/pedals.js';
import { createReins, GIFT } from './reins.js';
import { createSlip } from '../core/why.js';

// 把手的方向照實車：捷運和輕軌往上推＝出力、往下拉＝煞車（vehicle.push），其他車相反。
// stops 一律由煞車排到出力，方向只在畫面和按鍵這一層翻。
const BLOCKED = ['Space', 'KeyG', 'KeyV', 'Digit1', 'Digit2', 'Digit3'];
const HOLDS = ['horn', 'sand', 'trackBrake', 'bell'];
const EASE = 75;                                         // 換一段的動作要幾毫秒
const RAD = Math.PI / 180, RED = 0xa8231f, BLACK = 0x1b1d1f, STEEL = 0xa9b1b7;

const words = (key, vars) => shared('ctl.' + key, vars);
const range = n => Array.from({ length: n }, (_, k) => k);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const store = (key, value) => { try { return value === undefined ? localStorage.getItem(key) : localStorage.setItem(key, value); } catch { return null; } };

// 在一路變大或一路變小的數列裡找位置，回傳帶小數的格數；超出兩端照最後一格的間隔往外算
function locate(row, v) {
  const up = row.at(-1) > row[0];
  let k = 0;
  while (k < row.length - 2 && (up ? v > row[k + 1] : v < row[k + 1])) k++;
  return k + (v - row[k]) / (row[k + 1] - row[k]);
}

// ---- 把手的樣子 ----
// 拿不到駕駛室的把手資料時照這張表。kind：tilt 前後扳、turn 平轉、wheel 手輪。deg：[不作用, 最大, 緊急]，0 朝司機、正往右
const LOOKS = {
  simple: { grip: 'bar' }, master: { grip: 'bar' }, tram: { grip: 'pistol' }, speedset: { grip: 'bar' }, power: { grip: 'bar' }, brake: { grip: 'bar', color: RED },
  throttle: { kind: 'turn', grip: 'ball', deg: [-52, 48] }, auto: { kind: 'turn', grip: 'arm', color: RED, deg: [-42, 40, 66] }, indep: { kind: 'turn', grip: 'arm', color: 0x94702f, deg: [-36, 44] },
  regulator: { kind: 'turn', grip: 'arm', color: RED, deg: [-46, 46], rack: true }, cutoff: { kind: 'wheel' }, reverser: { kind: 'turn', grip: 'arm', deg: [0, 38], brake: [0, -38] },
};

const BINDS = { regulator: 'power', auto: 'brake', indep: 'independent' };   // 名字跟駕駛室綁定名不同的
let serial = 0;
const shade = (c, k) => '#' + [16, 8, 0].map(s => { const v = c >> s & 255; return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, '0'); }).join('');
function sheen(color, steps, kind = 'linear', attrs = 'x2="0" y2="1"') {
  const id = `dc-g${++serial}`;
  return { fill: `url(#${id})`, def: `<${kind}Gradient id="${id}" ${attrs}>${steps.map(([at, k]) => `<stop offset="${at}" stop-color="${shade(color, k)}"/>`).join('')}</${kind}Gradient>` };
}
// 段位板：亮邊加深色金屬面，邊角靠描邊變圓
const slab = d => { const metal = sheen(0x353b42, [[0, 0.16], [0.5, -0.12], [1, -0.42]]); return `<defs>${metal.def}</defs><path class="m-rim" d="${d}"/><path class="m-plate" d="${d}" fill="${metal.fill}" stroke="${metal.fill}"/>`; };
const n1 = x => +x.toFixed(1);
const poly = pts => 'M' + pts.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L') + 'Z';
const drawing = (w, h, inner, top = 0) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', `0 ${n1(top)} ${w} ${n1(h)}`);
  el.setAttribute('preserveAspectRatio', 'xMidYMax');
  el.innerHTML = inner;
  return el;
};
const plateText = s => s.now || s.mark || s.label;
const wideOf = text => [...text].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 11.5 : 7), 0);
// 刻字擠不下就隔幾格刻一個；空檔、兩端和緊急一定刻
function engraved(stops, neutral, gap, need) {
  const named = stops.map(s => s.mark ?? s.label), every = named.includes('') ? 1 : Math.max(1, Math.ceil(need / gap)), last = stops.length - 1;
  return named.map((text, k) => stops[k].eb || k === neutral || k === last || k === 0 || Math.abs(k - neutral) % every === 0 && last - k >= every && k >= every ? text : '');
}

const GRIPS = {
  bar: c => `<rect x="-34" y="-10.5" width="68" height="21" rx="10.5" fill="${c}"/><path d="M-25 -10v20M25 -10v20" stroke="#000" stroke-opacity=".45" stroke-width="2"/><rect x="-27" y="-7.5" width="54" height="3" rx="1.5" fill="#fff" opacity=".38"/>`,
  block: c => `<rect x="-20" y="-17" width="40" height="18" rx="6" fill="#fff" opacity=".22"/><rect x="-20" y="-13" width="40" height="28" rx="6" fill="${c}"/><rect x="-14" y="-9.5" width="28" height="3" rx="1.5" fill="#fff" opacity=".38"/><path d="M-12 3h24M-12 8h24" stroke="#000" stroke-opacity=".4" stroke-width="1.6"/>`,
  ball: c => `<circle r="16" fill="${c}"/><ellipse cx="-5" cy="-7" rx="5.5" ry="3.6" fill="#fff" opacity=".55" transform="rotate(-24 -5 -7)"/>`,
  pistol: c => `<path d="M-11 -20C-11 -30 11 -30 11 -20L14 12C14 23 -14 23 -14 12Z" fill="${c}"/><path d="M-8 -17C-8 -22 -4 -24 -1 -24L-4 14C-8 15 -10 13 -10 10Z" fill="#fff" opacity=".22"/><path d="M-11 -4h22M-12 3h24M-13 10h26" stroke="#000" stroke-opacity=".35" stroke-width="1.6"/><circle cy="-19" r="4.6" fill="#d23c2a" stroke="#000" stroke-opacity=".4"/>`,
};

// 前後扳：段位板平放在台面，從後上方看過去。z 往司機為正、y 往上，握把繞著板子下面的軸走弧線。short：兩支疊著放，板子做短一點字才夠大
function tilt(stops, neutral, { up, grip, color = BLACK, left, short }) {
  const last = stops.length - 1, side = left ? -1 : 1, slot = 0.2, sin = Math.sin(66 * RAD), cos = Math.cos(66 * RAD), long = short ? clamp(last * 0.09, 0.4, 0.62) : 1;
  const see = (x, y, z) => { const s = 5 / (5 - y * sin - z * cos); return [60 + side * x * s * 86, 95 - (y * cos - z * sin) * s * 86, s]; };
  const z = k => (2 * k / last - 1) * long * (up ? -1 : 1);
  const quad = (x0, x1, z0, z1) => poly([see(x0, 0, z0), see(x1, 0, z0), see(x1, 0, z1), see(x0, 0, z1)]);
  const grab = k => { const a = Math.atan(z(k) / 4); return see(slot, 4.13 * Math.cos(a) - 4, 4.13 * Math.sin(a)); };
  const text = engraved(stops, neutral, 148 * long / last, 10.5), gaps = text.includes(''), half = long / last, eb = stops.findIndex(s => s.eb);
  const body = sheen(color, [[0, 0.5], [0.3, 0.14], [0.7, -0.2], [1, -0.6]]), rod = sheen(STEEL, [[0, -0.55], [0.35, 0.45], [1, -0.6]], 'linear', ''), plate = quad(-0.6, 0.6, -long - 0.1, long + 0.1);
  const ends = [grab(0), grab(last)], [above, below] = grip === 'pistol' ? [31, 22] : [18, 17], top = Math.min(...ends.map(([, y, q]) => y - above * q)), foot = Math.max(see(0, 0, long + 0.1)[1] + 6, ...ends.map(([, y, q]) => y + below * q));
  const el = drawing(120, foot - top, `<defs>${body.def}${rod.def}</defs>
    ${slab(plate)}<path class="m-strip" d="${quad(-0.57, -0.22, -long - 0.08, long + 0.08)}"/>
    ${eb < 0 ? '' : `<path class="m-eb" d="${quad(-0.57, -0.22, z(eb) - half, z(eb) + half)}"/>`}<rect class="m-now" rx="4"/>
    ${stops.map((s, k) => { const [x, y, q] = see(-0.395, 0, z(k)), a = see(-0.18, 0, z(k)), b = see(text[k] ? slot - 0.1 : -0.06, 0, z(k)); return `<path class="m-tick" data-tone="${s.tone}" d="M${n1(a[0])} ${n1(a[1])}H${n1(b[0])}"/><text class="m-text" data-tone="${s.tone}" x="${n1(x)}" y="${n1(y + 4 * q)}" font-size="${n1(12 * q)}" style="transform-origin:${n1(x)}px ${n1(y)}px">${text[k]}</text>`; }).join('')}
    <path class="m-slot" d="${quad(slot - 0.075, slot + 0.075, -long - 0.08, long + 0.08)}"/><ellipse class="m-shade"/><path class="m-rod" fill="${rod.fill}"/><g class="m-grip">${(GRIPS[grip] ?? GRIPS.block)(body.fill)}</g>`, top);
  const [now, shadow, stem, hold] = ['.m-now', '.m-shade', '.m-rod', '.m-grip'].map(c => el.querySelector(c)), names = [...el.querySelectorAll('.m-text')], row = range(last + 1).map(k => grab(k)[1]);
  let at = 0;
  return {
    el,
    pose(k) {
      at = k;
      const [x, y, s] = grab(k), [px, py, q] = see(slot, 0, z(k)), w = 5 * q;
      stem.setAttribute('d', poly([[px - w, py], [px + w, py], [x + 3.6 * s, y], [x - 3.6 * s, y]]));
      hold.setAttribute('transform', `translate(${n1(x)} ${n1(y)}) scale(${s.toFixed(3)})`);
      for (const [key, v] of [['cx', px + 3 * side], ['cy', py + 7], ['rx', 30 * q], ['ry', 9 * q]]) shadow.setAttribute(key, n1(v));
    },
    mark(i) {
      // 段數多的車刻得密，底色縮矮一點才不會蓋到隔壁的字
      const [x, y, q] = see(-0.395, 0, z(i)), next = Math.abs(see(0, 0, z(i ? i - 1 : 1))[1] - y), h = gaps ? 15 * q : Math.min(15 * q, 2 * (next - 4.6 * q));
      for (const [key, v] of [['x', x - 15 * q], ['y', y - h / 2], ['width', 30 * q], ['height', h]]) now.setAttribute(key, n1(v));
      const near = el.parentNode?.hasAttribute('data-tiny') ? 22 * q : gaps ? 13 * q : 0;
      names.forEach((e, k) => { e.classList.toggle('on', k === i); e.textContent = k === i ? plateText(stops[k]) : text[k]; e.style.visibility = k !== i && Math.abs(see(0, 0, z(k))[1] - y) < near ? 'hidden' : ''; });
    },
    read: (x, y) => locate(row, y),
    pick(x, y) { const g = grab(at); return Math.hypot(x - g[0], y - g[1]) < 22 ? null : clamp(Math.round(locate(range(last + 1).map(k => see(0, 0, z(k))[1]), y)), 0, last); },
  };
}

// 平轉：從上面往下看閥座，手臂繞著軸轉。兩端照實車，中間照刻字的寬度排，轉得少的撐開
function turn(stops, neutral, { deg, brake, grip, color = BLACK, rack }) {
  const last = stops.length - 1, end = ({ value: v }) => { const [a, b, c = b + 0.3 * (b - a)] = v < 0 && brake || deg, u = Math.abs(v); return u > 1 ? c : a + (b - a) * u; }, [from, to] = [end(stops[0]), end(stops[last])];
  const need = 3 + wideOf(stops[1].mark ?? stops[1].label), span = stops.map(s => Math.max(need, wideOf(s.mark ?? s.label)) + (s.eb ? 10 : 0)), steps = range(last).map(k => (span[k] + span[k + 1]) / 2), total = steps.reduce((a, b) => a + b);
  const wide = Math.max(Math.abs(to - from), clamp(total / 46 / RAD, 84, 200)) * Math.sign(to - from), angle = [(from + to - wide) / 2];
  for (const d of steps) angle.push(angle.at(-1) + d / total * wide);
  const lo = Math.min(...angle) - 10, hi = Math.max(...angle) + 10, xs = [-0.36, 0.36], ys = [-0.36, 0.36];
  for (let a = lo; a <= hi; a++) { xs.push(Math.sin(a * RAD)); ys.push(Math.cos(a * RAD)); }
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, R = Math.min(126 / w, 98 / h), px = 66 - R * (x0 + w / 2), py = 52 - R * (y0 + h / 2);
  const spot = (a, r) => [px + R * r * Math.sin(a * RAD), py + R * r * Math.cos(a * RAD)], xy = p => p.map(n1).join(' ');
  const ring = (r0, r1, a0 = lo, a1 = hi) => `M${xy(spot(a0, r1))}A${n1(r1 * R)} ${n1(r1 * R)} 0 ${+(a1 - a0 > 180)} 0 ${xy(spot(a1, r1))}L${xy(spot(a1, r0))}A${n1(r0 * R)} ${n1(r0 * R)} 0 ${+(a1 - a0 > 180)} 1 ${xy(spot(a0, r0))}Z`;
  const fit = Math.min(1, Math.abs(wide) * RAD * R * 0.88 / total), size = Math.max(9, 11.5 * fit), text = engraved(stops, neutral, need * fit, need * size / 11.5 - 3), gaps = text.includes(''), eb = stops.findIndex(s => s.eb), red = (size + 4) / (0.88 * R) / RAD, plate = ring(0.73, 0.99), L = 0.68 * R;
  const body = sheen(color, [[0, -0.45], [0.35, 0.4], [1, -0.55]], 'linear', ''), ball = sheen(color, [[0, 0.7], [0.4, 0.12], [1, -0.6]], 'radial', 'cx=".36" cy=".3" r=".8"'), rod = sheen(STEEL, [[0, -0.5], [0.4, 0.4], [1, -0.55]], 'linear', ''), seat = sheen(0x4a5259, [[0, 0.35], [0.6, -0.1], [1, -0.6]], 'radial', 'cx=".4" cy=".34" r=".75"');
  const arm = grip === 'ball' ? `<path d="M-5 0L-3 ${n1(L)}h6L5 0Z" fill="${rod.fill}"/><g class="m-knob"><circle r="13" fill="${ball.fill}"/><ellipse cx="-4" cy="-5" rx="4.5" ry="3" fill="#fff" opacity=".5"/></g>`
    : `<path d="M-6.5 0L-4.5 ${n1(L * 0.4)}h9L6.5 0Z" fill="${rod.fill}"/><rect x="-8" y="${n1(L * 0.3)}" width="16" height="${n1(L * 0.7)}" rx="8" fill="${body.fill}"/>`;
  const el = drawing(132, 104, `<defs>${body.def}${ball.def}${rod.def}${seat.def}</defs>
    ${slab(plate)}${rack ? `<path class="m-rack" d="${ring(0.72, 0.72)}" pathLength="100"/>` : ''}
    ${eb < 0 ? '' : `<path class="m-eb" d="${ring(0.74, 0.98, angle[eb] - red, angle[eb] + red)}"/>`}
    ${stops.map((s, k) => `<path class="m-tick" data-tone="${s.tone}" d="M${xy(spot(angle[k], 0.71))}L${xy(spot(angle[k], 0.77))}"/>`).join('')}
    <circle class="m-rim" cx="${n1(px)}" cy="${n1(py)}" r="${n1(0.29 * R)}"/><circle cx="${n1(px)}" cy="${n1(py)}" r="${n1(0.31 * R)}" fill="${seat.fill}"/>
    ${[45, 135, 225, 315].map(a => { const [x, y] = spot(a, 0.235); return `<circle class="m-bolt" cx="${n1(x)}" cy="${n1(y)}" r="2.6"/>`; }).join('')}
    <g class="m-grip"><path class="m-shade" d="M-3 4L-1 ${n1(L + 3)}h9L9 4Z"/>${arm}<path d="M-4 ${n1(L + 1)}h8l-4 6z" fill="#fff"/><circle r="9" fill="${rod.fill}"/><circle r="4" fill="#23282d"/></g>
    <rect class="m-now" height="15" rx="4"/>${stops.map((s, k) => { const [x, y] = spot(angle[k], 0.88); return `<text class="m-text" data-tone="${s.tone}" x="${n1(x)}" y="${n1(y + 4)}" font-size="${n1(size)}" style="transform-origin:${n1(x)}px ${n1(y)}px">${text[k]}</text>`; }).join('')}`);
  const now = el.querySelector('.m-now'), hold = el.querySelector('.m-grip'), knob = el.querySelector('.m-knob'), names = [...el.querySelectorAll('.m-text')];
  const angleAt = k => { const i = clamp(Math.floor(k), 0, last - 1); return angle[i] + (angle[i + 1] - angle[i]) * (k - i); };
  let at = 0, seen = 0;
  return {
    el,
    // 反光不跟著手臂轉，光一直從上面來
    pose(k) { at = angleAt(k); hold.setAttribute('transform', `translate(${n1(px)} ${n1(py)}) rotate(${n1(-at)})`); knob?.setAttribute('transform', `translate(0 ${n1(L * 0.74)}) rotate(${n1(at)})`); },
    mark(i) {
      const [x, y] = spot(angle[i], 0.88), w = wideOf(plateText(stops[i])) * size / 11.5 + 5;
      now.setAttribute('width', w); now.setAttribute('x', n1(x - w / 2)); now.setAttribute('y', n1(y - 7.5));
      const near = el.parentNode?.hasAttribute('data-tiny') ? 1.5 * w : gaps ? w : 0;
      names.forEach((e, k) => { const [a, b] = spot(angle[k], 0.88); e.classList.toggle('on', k === i); e.textContent = k === i ? plateText(stops[k]) : text[k]; e.style.visibility = k !== i && Math.hypot(a - x, b - y) < near ? 'hidden' : ''; });
    },
    // 繞過正上方時角度會跳一圈，接著上一次的算
    read(x, y, first) { const a = Math.atan2(x - px, y - py) / RAD; seen = first ? a : seen + ((a - seen) % 360 + 540) % 360 - 180; return locate(angle, seen); },
    pick(x, y) { const [gx, gy] = spot(at, 0.5); return Math.hypot(x - gx, y - gy) < 18 ? null : clamp(Math.round(locate(angle, Math.atan2(x - px, y - py) / RAD)), 0, last); },
  };
}

// 手輪：上面一條刻度，輪子要轉好幾把。tight：順時針是第一段（手軔機越轉越緊）
function wheel(stops, neutral, { tight }) {
  const last = stops.length - 1, STEP = tight ? -40 : 40, x = k => 19 + 94 * k / last, rim = sheen(STEEL, [[0, 0.4], [0.5, -0.15], [1, -0.55]]), hub = sheen(0x24262a, [[0, 0.5], [1, -0.4]]);
  const text = engraved(stops, neutral, 94 / last, 17), el = drawing(132, 104, `<defs>${rim.def}${hub.def}</defs>${slab('M9 5H123V21H9Z')}
    ${stops.map((s, k) => `<path class="m-tick" data-tone="${s.tone}" d="M${n1(x(k))} ${text[k] ? 16 : 19}V24"/>${text[k] ? `<text class="m-text" data-tone="${s.tone}" x="${k ? n1(k === last ? 126 : x(k)) : 6}" y="13.5" font-size="10.5" style="transform-origin:${k ? n1(k === last ? 126 : x(k)) : 6}px 10px;text-anchor:${k ? k === last ? 'end' : 'middle' : 'start'}">${text[k]}</text>` : ''}`).join('')}
    <path class="m-pin" d="M0 24l5 8h-10z"/><g class="m-grip"><circle r="29" fill="none" stroke="#000" stroke-opacity=".4" stroke-width="9" cy="2"/>
    ${[0, 72, 144, 216, 288].map(a => `<path d="M-3 0L-2.4 -28h4.8L3 0Z" fill="${rim.fill}" transform="rotate(${a})"/>`).join('')}<circle r="29" fill="none" stroke="${rim.fill}" stroke-width="7.5"/><circle r="8.5" fill="${hub.fill}"/><circle cy="-29" r="7.5" fill="${hub.fill}" stroke="#000" stroke-opacity=".5"/></g>`);
  const pin = el.querySelector('.m-pin'), hold = el.querySelector('.m-grip');
  let seen = 0;
  return {
    el,
    pose(k) { pin.setAttribute('transform', `translate(${n1(x(k))} 0)`); hold.setAttribute('transform', `translate(66 67) rotate(${n1((k - neutral) * STEP)})`); },
    mark() {},
    read(px, py, first) { const a = Math.atan2(py - 67, px - 66) / RAD; seen = first ? a : seen + ((a - seen) % 360 + 540) % 360 - 180; return seen / STEP; },
    pick: (px, py) => (py < 32 ? clamp(Math.round((px - 19) / 94 * last), 0, last) : null),
  };
}
const DRAW = { tilt, turn, wheel };

// 踏板與指示牌的圖
const icon = d => `<svg viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const SIGNS = {
  brake: icon('M11 3.5h10l7.5 7.5v10L21 28.5H11L3.5 21V11zM10.5 16h11'),
  horn: icon('M3.5 12.5v7h5l9 6v-19l-9 6zM22.5 12.5q2.5 3.5 0 7M26.5 8.5q5 7.5 0 15'),
  go: icon('M7 16.5L16 7l9 9.5M7 26.5l9-9.5 9 9.5'),
  good: icon('M6 17l7 7L26 9'),
  warn: icon('M16 5l13 22H3zM16 12.5v7M16 23v.4'),
  wait: icon('M16 4a12 12 0 1 0 0 24a12 12 0 1 0 0-24zM16 10v6.5l4.5 3'),
};

// pedals：三顆踏板，按住才作用；聖誕老人的雪橇換成韁繩與拋禮物（reins.js）。內部走單一滑桿那一套，駕駛台的把手跟著動
// real：實車，每顆鈕都自己來。everyday：把手與鈕寫白話，不照那台車的叫法。sandy：任務會數打滑幾次，下雨就把撒砂擺出來
export function createControls({ vehicle = {}, simple = false, pedals = false, real = false, everyday = false, sandy = false, skip = () => false, onAction } = {}) {
  const t = (key, vars) => { const id = 'ctl.plain.' + key, text = everyday ? shared(id, vars) : id; return text === id ? words(key, vars) : text; };
  const type = simple || pedals ? 'simple' : (['one', 'speedset', 'two', 'loco', 'steam', 'tram'].includes(vehicle.control) ? vehicle.control : 'one');
  const np = vehicle.notches?.power || (type === 'loco' ? 8 : 4);
  const nb = vehicle.notches?.brake || 7;
  const vmax = vehicle.vmaxKmh || 130;
  const single = type === 'one' || type === 'tram' || type === 'simple';

  // ---- 把手 ----
  // value 跟駕駛室把手的讀值同單位：出力 0～1、煞車 0～1、緊急 1.2；單把手的煞車是負的
  const sign = single ? -1 : 1;
  // 叫法與段名照那台車的，太長的才用通用的短字
  const own = bind => everyday ? null : vehicle.hands?.find(h => h.bind === bind), fits = (text, room) => text && wideOf(pickText(text)) <= room ? pickText(text) : null;
  const named = (bind, value, other) => fits(own(bind)?.names.findLast(([from]) => from <= value)?.[1], 30) ?? t(other);
  const brakeStops = (off, eb) => [
    { label: eb, tone: 'eb', b: nb + 1, eb: true, value: 1.2 * sign },
    ...range(nb).map(k => ({ label: 'B' + (nb - k), tone: 'brake', b: nb - k, value: (nb - k) / nb * sign })),
    { label: off, mark: wideOf(off) > 30 ? 'N' : undefined, tone: 'n', b: 0, value: 0 },
  ];
  const levers = {};
  // 實車的叫法是行話，下面用一般的話寫一次；本來就看得懂的不重複
  const gloss = (id, title) => { const words = real && t('gloss.' + ({ regulator: 'power', speedset: 'power', auto: 'brake', reverser: 'cutoff', simple: 'master' }[id] ?? id)); return words && !title.toLowerCase().includes(words.toLowerCase()) ? words : ''; };
  const add = (id, stops, neutral, start = neutral, name = own(BINDS[id] ?? id)?.name) => { const title = fits(name, 36) ?? t(id); levers[id] = { id, stops, neutral, i: start, at: start, lean: 0, title, name: pickText(name) || t(id), gloss: gloss(id, title) }; };
  if (type === 'simple') {
    const stops = range(41).map(k => {
      const v = (k - 20) / 20, zone = k === 20 ? 'n' : k === 5 ? 'slow' : k === 35 ? 'accel' : '';
      return { v, value: v, tone: v < 0 ? 'brake' : v > 0 ? 'power' : 'n', mark: zone && t(zone), now: v && String(Math.round(Math.abs(v) * 100)), label: v === 0 ? t('n') : `${t(v < 0 ? 'slow' : 'accel')} ${Math.round(Math.abs(v) * 100)}` };
    });
    add('simple', stops, 20, 8, null);
  } else if (single) {
    add('master', [...(everyday ? brakeStops(t('n'), t('eb')) : brakeStops('N', 'EB')), ...range(np).map(k => ({ label: 'P' + (k + 1), tone: 'power', p: k + 1, value: (k + 1) / np }))], nb + 1, nb + 1 - Math.ceil(nb * 0.6));
  } else {
    if (type === 'speedset') {
      const { minKmh = 10, maxKmh = vmax, stepKmh = 5 } = vehicle.holdSpeed || {};
      add('speedset', [{ label: named('speedset', 0, 'off'), tone: 'n', kmh: 0, value: 0 }, ...range(Math.ceil((maxKmh - minKmh) / stepKmh) + 1).map(k => {
        const kmh = Math.min(maxKmh, minKmh + k * stepKmh);
        return { label: String(kmh), mark: kmh % 20 ? '' : String(kmh), tone: 'power', kmh, value: kmh / vmax };
      })], 0);
    } else {
      const steam = type === 'steam', max = steam ? 10 : np;
      add(steam ? 'regulator' : 'power', [{ label: named('power', 0, 'off'), tone: 'n', p: 0, value: 0 }, ...range(max).map(k => ({ label: steam ? `${(k + 1) * 10}%` : 'P' + (k + 1), mark: steam ? String((k + 1) * 10) : type === 'loco' ? String(k + 1) : 'P' + (k + 1), tone: 'power', p: k + 1, value: (k + 1) / max }))], 0);
    }
    add(type === 'loco' ? 'auto' : 'brake', brakeStops(named('brake', 0, 'release'), named('brake', 1.2, 'eb')), nb + 1, nb + 1 - Math.ceil(nb * 0.6));
    if (type === 'loco') add('indep', range(5).map(k => ({ label: k === 4 ? named('independent', 0, 'release') : 'B' + (4 - k), tone: k === 4 ? 'n' : 'brake', b: 4 - k, value: (4 - k) / 4 })), 4);
    if (type === 'steam') add('cutoff', range(11).map(k => {
      const c = (5 - k) * 15;
      return { label: c === 0 ? '0' : `${t(c > 0 ? 'fwdMark' : 'revMark')} ${Math.abs(c)}`, mark: k % 5 ? '' : k ? k === 5 ? '0' : t('revMark') : t('fwdMark'), now: String(Math.abs(c)), tone: c > 0 ? 'power' : c < 0 ? 'brake' : 'n', c, value: c / 100 };
    }), 5, 0);
  }
  if (!levers.cutoff) add('reverser', [-1, 0, 1].map(v => ({ label: t(v < 0 ? 'rev' : v ? 'fwd' : 'neu'), mark: v || wideOf(t('neu')) < 40 ? undefined : 'N', tone: v < 0 ? 'brake' : v ? 'power' : 'n', value: v })), 1, 2);
  const mainPower = levers.master || levers.simple || levers.power || levers.regulator || levers.speedset;
  const mainBrake = levers.master || levers.simple || levers.brake || levers.auto;
  const push = single && !!vehicle.push;
  const dir = l => (l.up ? -1 : 1);
  // 鍵盤、滾輪、遊戲手把往下一格，把手走哪一邊。標準：不管那台車怎麼扳，一律往上變快、往下變慢；實車：跟畫面上那支把手同方向
  const fall = l => (real || l === levers.cutoff ? dir(l) : -1);
  mainPower.up = push;
  // 沒有駕駛室資料時的左右；一格最多兩支疊著放
  const LETTERS = { power: ['W', 'S'], brake: ['↑', '↓'], indep: ['I', 'K'], cutoff: ['R', 'F'] };   // 每一支把手 [往上, 往下] 的鍵
  const DOCKS = { speedset: ['speedset', 'brake'], two: ['power', 'brake'], loco: ['power', 'indep auto'], steam: ['cutoff', 'regulator brake'] }[type] || ['', mainPower.id];

  // ---- 狀態 ----
  const input = { power: 0, brake: 0, emergency: false, reverser: 1, holdKmh: null, independent: 0, sand: false, horn: false, cutoff: 0, trackBrake: false, bell: false };
  const notch = { power: 0, brake: 0, label: '' };
  const listeners = new Map();
  const windows = new Map();
  const holds = Object.fromEntries(HOLDS.map(h => [h, new Set()]));
  const roomy = matchMedia('(min-width: 900px) and (min-height: 600px)');
  const plain = (vehicle.hands ?? []).filter(h => h.bind);   // 駕駛室搭好之前先照車輛資料排左右
  let root = null, dock = {}, mini = null, bar = null, drawer = null, toastEl = null;
  let enabled = true, snap = null, cruise = null, wiper = 0, lights = 1;
  let drawerView = false, barKey = '', drawerKey = '', raf = 0, padPrev = [], padAcc = [0, 0], padAt = [], padTime = 0, wheelAcc = 0, toastTimer = 0;
  let cab = null, hands = plain, grabbed = null, sight = true, big = store('drive.levers') === 'big', swap = store('drive.swap') === '1';
  let playing = 0;
  const gliding = new Set();
  const feet = { go: new Set(), brake: new Set() }, fingers = new Set(), pedal = {}, shown = {}, force = pedals && createPedals(vehicle), sleigh = pedals && vehicle.id === 'xmas-sleigh';   // feet：誰踩著哪一顆
  const slipping = createSlip();
  let ticked = 0, raining = false, grip = false;

  const emit = (name, data = {}) => {
    listeners.get(name)?.forEach(fn => fn(data));
    onAction?.(name, data);
  };
  // 過一段、進緊急時震一下：手機震機身，遊戲手把震手把
  const buzz = ms => {
    try { navigator.vibrate?.(ms); } catch { /* 不支援 */ }
    const sum = [].concat(ms).reduce((a, b) => a + b);
    pads()[0]?.vibrationActuator?.playEffect?.('dual-rumble', { duration: Math.max(40, sum), weakMagnitude: 0.6, strongMagnitude: sum > 20 ? 0.6 : 0 }).catch(() => {});
  };
  const stopOf = l => l.stops[l.i];
  const speed = () => Math.abs(snap?.v || 0);

  function compute() {
    const bs = stopOf(mainBrake), ps = stopOf(mainPower);
    let p = 0, b = 0, hold = cruise, label;
    if (type === 'simple') {
      p = Math.max(0, bs.v); b = Math.max(0, -bs.v);
      notch.power = Math.round(p * np); notch.brake = Math.round(b * nb);
      label = bs.label;
    } else {
      notch.brake = bs.b || 0;
      b = Math.min(1, notch.brake / nb);
      if (type === 'speedset') {
        hold = ps.kmh && !notch.brake ? ps.kmh : null;
        p = hold ? 1 : 0;
        notch.power = mainPower.i;
      } else {
        notch.power = ps.p || 0;
        p = notch.power / (type === 'steam' ? 10 : np);
      }
      label = bs.eb ? bs.label
        : type === 'speedset' ? (notch.brake ? 'B' + notch.brake : ps.kmh ? `${t('speedset')} ${ps.kmh}` : t('n'))
          : single ? bs.label
            : [notch.power ? ps.label : '', notch.brake ? 'B' + notch.brake : ''].filter(Boolean).join(' ') || t('n');
    }
    input.emergency = !!bs.eb;
    if (input.emergency) { p = 0; b = 1; cruise = hold = null; }
    else if (hold && !b) p = 1;
    input.power = p; input.brake = b; input.holdKmh = hold;
    if (levers.indep) input.independent = stopOf(levers.indep).b / 4;
    if (levers.reverser) input.reverser = stopOf(levers.reverser).value;
    if (levers.cutoff) { const c = stopOf(levers.cutoff).c; input.cutoff = Math.abs(c) / 100; input.reverser = Math.sign(c); }
    notch.label = label;
  }

  // 換段的動作：很快、帶一點過衝
  function glide(l) { l.from = l.at; l.t0 = performance.now(); gliding.add(l); playing ||= requestAnimationFrame(play); }
  function play(now) {
    playing = 0;
    for (const l of gliding) {
      const k = clamp((now - l.t0) / EASE, 0, 1);
      l.at = l.from + (l.i + l.lean - l.from) * (1 + 3.2 * (k - 1) ** 3 + 2.2 * (k - 1) ** 2);
      l.look?.pose(clamp(l.at, -0.3, l.stops.length - 0.7));
      if (k === 1) gliding.delete(l);
    }
    if (gliding.size) playing = requestAnimationFrame(play);
  }

  function move(id, index) {
    const l = levers[id];
    if (!l) return;
    let i = clamp(index, 0, l.stops.length - 1);
    if (id === 'simple' && Math.abs(l.stops[i].v) <= 0.05) i = l.neutral;
    if (i === l.i) return;
    if (id === 'reverser' && (speed() > 0.15 || input.power > 0)) {
      if (toastEl?.hidden !== false) { toast(t('blocked')); emit('blocked', { what: id }); }
      return;
    }
    const from = l.i;
    l.i = i;
    // 手動動把手就解除定速鈕
    if (cruise && (l === mainPower || l === mainBrake)) { cruise = null; emit('freed'); }
    compute();
    const s = stopOf(l);
    if (s.eb) buzz([30, 40, 30]);
    else if (i === l.neutral) buzz(22);
    else if (id !== 'simple' || Math.floor(from / 5) !== Math.floor(i / 5)) buzz(8);
    if (id !== 'simple' || i === l.neutral || Math.floor(from / 5) !== Math.floor(i / 5)) l.flash = true;
    if (s.eb) emit('emergency', { on: true });
    if (l.stops[from].eb) emit('emergency', { on: false });
    paint(l);
    if (id === 'reverser') emit('reverser', { value: input.reverser });
    else emit('notch', { ...notch, lever: BINDS[id] ?? id, stop: s.eb ? 'eb' : i === l.neutral ? 'n' : s.tone });
    renderBar();
  }
  const step = (l, d) => { if (l) { halt(l); move(l.id, l.i + d); } };
  const toNeutral = () => { cruise = null; halt(mainPower); move(mainPower.id, mainPower.neutral); compute(); renderBar(); };
  // 手拉到第 x 格時把手停在哪一段：離開空檔、進緊急段要多拉一點
  function settle(l, x) {
    let i = l.i;
    for (const d of [1, -1]) while (l.stops[i + d] && (x - i) * d > (l.stops[i + d].eb ? 0.8 : i !== l.neutral ? 0.5 : l.id === 'simple' ? 2.5 : 0.9)) i += d;
    return i;
  }
  // 像手掃過去，一段接一段走到 to。每支把手各走各的：這一支還沒走完就去動另一支，兩支都會走到。
  // by：誰按住的（哪個鍵、哪顆鈕），放開就停，碰到空檔或緊急段也先停住；沒寫的是點一下指定的段位，一定走到
  const halt = l => { if (l) { clearTimeout(l.timer); l.by = l.goal = null; } };
  const letGo = by => { for (const l of Object.values(levers)) if (by ? l.by === by : l.by) halt(l); };
  function run(l, to, every, wait = 0, by = null) {
    halt(l);
    l.by = by; l.goal = to;
    const go = () => {
      const next = l.i + Math.sign(to - l.i);
      if (next === l.i || by && (l.i === l.neutral || l.stops[next].eb)) return halt(l);
      move(l.id, next); clearSimpleEb();
      l.timer = setTimeout(go, every);
    };
    l.timer = setTimeout(go, wait);
  }
  // 按一下一段；按住 0.25 秒後像手掃過去，每秒 8 段。way：1 往出力（緩解），-1 往煞車
  function nudge(l, way, by) {
    const small = l.id === 'simple';
    step(l, way * (small ? 5 : 1)); clearSimpleEb();
    if (!l.stops[l.i].eb) run(l, way > 0 ? l.stops.length - 1 : 0, small ? 40 : 125, 250, by);
  }
  // 單一滑桿沒有緊急段位：觸發時把煞車那一端暫時改成緊急
  function markSimpleEb(on) {
    Object.assign(levers.simple.stops[0], on ? { eb: true, tone: 'eb', label: t('eb') } : { eb: false, tone: 'brake', label: `${t('slow')} 100` });
  }
  function clearSimpleEb() {
    const l = levers.simple;
    if (l && l.i !== 0 && l.stops[0].eb) { markSimpleEb(false); paint(l); }
  }
  function emergency() {
    for (const l of Object.values(levers)) if (l === mainBrake || l.goal !== l.neutral) halt(l);   // 正在收的電門讓它收完
    if (input.emergency) { move(mainBrake.id, pedals ? mainBrake.neutral : type === 'simple' ? 2 : 1); clearSimpleEb(); return; }
    if (type !== 'simple') { move(mainBrake.id, 0); return; }
    markSimpleEb(true);
    if (mainBrake.i !== 0) { move('simple', 0); return; }
    compute(); paint(mainBrake); buzz([30, 40, 30]); emit('emergency', { on: true }); emit('notch', { ...notch, lever: 'simple', stop: 'eb' }); renderBar();
  }

  let tooting = 0;
  let tap = 0;   // 拋禮物點得比一格畫面還快也要算：1 按下還沒輪到一格，2 還沒輪到就放開了，撐到那一格過完
  function hold(name, on, source = 'ui') {
    const set = holds[name];
    const was = set.size > 0;
    if (on) set.add(source); else set.delete(source);
    const now = set.size > 0;
    if (was === now) return;
    if (sleigh && name === 'horn') tap = now ? 1 : tap && 2;
    input[name] = now || (name === 'horn' && tap === 2);
    if (now) buzz(12);
    emit(name, { on: now });
    root?.querySelectorAll(`[data-hold="${name}"]`).forEach(el => el.classList.toggle('on', now));
  }
  // 踩踏板或按住鈕。source：哪一根手指、哪個鍵、遊戲手把，全部放開才算放開
  function tread(name, on, source) {
    const set = feet[name];
    if (!set) return hold(name, on, source);
    const was = set.size > 0;
    if (on) set.add(source); else set.delete(source);
    if (was === set.size > 0) return;
    pedal[name].classList.toggle('on', !was);
    if (was) return;
    buzz(12);
    if (name === 'go' && input.emergency) emergency();
  }
  let reins = null;
  // 韁繩一次只在一邊：哪一根手指、要哪一邊
  function grab(id, side) {
    if (!enabled) return false;
    if (side === undefined) fingers.delete(id); else fingers.add(id);
    for (const name of ['go', 'brake']) tread(name, name === side, 'p' + id);
  }
  const drags = [];                                      // 每支把手：有人抓著就放掉，除非是 keep 裡的手指
  /** 除了 keep 這幾根，其他手指其實都離開了 */
  function lift(keep) {
    for (const drop of drags) drop(keep);
    for (const id of fingers) if (!keep.has(id)) fingers.delete(id);
    for (const [name, set] of Object.entries({ ...feet, ...holds })) for (const s of [...set]) if (/^p\d/.test(s) && !keep.has(+s.slice(1))) tread(name, false, s);
  }
  const releaseAll = () => { letGo(); reins?.drop(); fingers.clear(); for (const [name, set] of Object.entries({ ...feet, ...holds })) [...set].forEach(s => tread(name, false, s)); };

  // 每格把踩著的踏板換成力道，單一滑桿跟著走；跨過整段才發 notch
  function treadle() {
    const now = performance.now(), dt = Math.min(0.1, (now - ticked) / 1000), l = mainPower;
    ticked = now;
    if (tap === 2) input.horn = false;
    tap = 0;
    if (input.emergency) { force.reset(); input.park = input.braked = false; }
    else {
      const { cue, ...got } = force.step(dt, { go: feet.go.size > 0, brake: feet.brake.size > 0 }, snap);
      Object.assign(input, got);
      l.i = l.neutral + Math.round(20 * (got.power - got.brake));
      const p = Math.ceil(got.power * np), b = Math.ceil(got.brake * nb);
      if (p !== notch.power || b !== notch.brake) {
        Object.assign(notch, { power: p, brake: b, label: stopOf(l).label });
        emit('notch', { ...notch, lever: 'simple', stop: p ? 'power' : b ? 'brake' : 'n' });
      }
      if (cue !== null) emit('cue', { late: cue });
    }
    // 停站與守速限的煞車是車子出的力，也算在煞車那一條
    for (const [name, much] of [['go', input.power], ['brake', Math.max(input.brake, snap.safety?.brake || 0)]]) {
      const text = much.toFixed(2);
      if (shown[name] !== text) pedal[name].style.setProperty('--force', shown[name] = text);
    }
    reins?.draw(shown.brake - shown.go, feet.go.size > 0, dt);
  }
  // 雨刷：下雨就自己開，實車自己來
  function wipe() { if (raining !== (snap.rain > 0)) { raining = !raining; wiper = +raining; emit('wiper', { level: wiper }); } }

  const canHold = !!vehicle.holdSpeed && (type === 'one' || type === 'two');
  function act(name) {
    if (name === 'eb') emergency();
    else if (name === 'door') emit('act', { act: snap?.act ?? null });
    else if (name === 'flip') { if ((input.power > 0 || type === 'speedset') && speed() <= 0.15) toNeutral(); move('reverser', snap.need + 1); }   // 停著還開著加速就換不動，先幫忙收；定速把手煞車時不算出力，也要收
    else if (name === 'call' || name === 'ack') { buzz(12); emit(name); }
    else if (name === 'wiper') { wiper = (wiper + 1) % 3; emit('wiper', { level: wiper }); }
    else if (name === 'lights') { lights = (lights + 1) % 3; emit('lights', { level: lights }); }
    else if (name === 'high') { lights = lights > 1 ? 1 : 2; emit('lights', { level: lights }); }
    else if (name === 'hold') {
      if (cruise) cruise = null;
      else if (speed() > 1.4 && !input.brake) { if (single) move(mainPower.id, mainPower.neutral); cruise = Math.round(speed() * 3.6); }
      compute(); buzz(12); emit('hold', { kmh: cruise });
    }
    else if (/^(view|pause|table|faster|slower|help)$/.test(name)) emit(name);
    renderBar(true);
  }

  // ---- 駕駛室裡的手：3D 把手被拉、按鈕被按，走同一套段位 ----
  // 單把手的車（含單一滑桿）也接得住分開的電門與軔機，各對到一半
  function gripOf(bind) {
    if (bind === 'power' || bind === 'brake' || (type === 'simple' && bind === 'speedset')) {
      if (single) return { l: mainPower, sign: bind === 'brake' ? -1 : 1, half: true };
      return bind === 'brake' ? { l: mainBrake } : type === 'speedset' ? null : { l: mainPower };
    }
    const id = { master: single && mainPower.id, speedset: !single && mainPower.id, independent: 'indep' }[bind] ?? bind, l = levers[id];
    return l ? { l } : null;
  }
  const rail = ({ l, sign = 1, half }) => l.stops.map((s, i) => ({ i, value: (type === 'speedset' && l === mainPower ? s.value * vmax / (cab?.now?.vmax ?? vmax) : s.value) * sign, stop: s })).filter(x => !half || x.value >= 0);
  const hand = {
    stops(bind) {
      const g = pedals ? null : gripOf(bind);
      return g && rail(g).map(({ i, value, stop }) => ({ value, label: stop.label, tone: stop.tone, neutral: i === g.l.neutral }));
    },
    take: bind => halt(gripOf(bind)?.l),
    pull(bind, value) {
      const g = gripOf(bind);
      if (!g) return value;
      const row = rail(g);
      if (enabled) { move(g.l.id, settle(g.l, row[0].i + clamp(locate(row.map(x => x.value), value), 0, row.length - 1))); clearSimpleEb(); }
      return (row.find(x => x.i === g.l.i) ?? row.find(x => x.i === g.l.neutral)).value;
    },
    drop() {},
    press(bind, on) {
      if (pedals && !/^(horn|bell|lights|high|wiper|eb)$/.test(bind)) { if (on && enabled) emit('idle'); return true; }   // 其他的車子自己處理
      if (HOLDS.includes(bind)) { if (bind === 'bell' && type !== 'tram') return false; hold(bind, on && enabled, 'cab'); return true; }
      if (bind === 'hold' ? !canHold : !['ack', 'call', 'door', 'eb', 'lights', 'high', 'wiper'].includes(bind)) return false;
      if (on && enabled) act(bind);
      return true;
    },
  };

  // ---- 畫面 ----
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const press = (cls, text, fn) => { const b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', e => { e.stopPropagation(); if (enabled) fn(); }); return b; };

  // 換到的那一格亮一下：iPhone 的瀏覽器不會震，要看得出來換過了
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const blink = (e, frames) => { if (!e || calm.matches) return; e.getAnimations?.().forEach(a => a.cancel()); e.animate?.(frames, { duration: 260, easing: 'ease-out' }); };
  const POP = [{ transform: 'scale(1.4)' }, { transform: 'none' }];

  function paint(l) {
    const s = stopOf(l), { flash } = l;
    l.flash = false;
    if (l.mini) {
      l.mini.dataset.tone = s.tone;
      l.mini.value.textContent = s.label;
      l.mini.style.setProperty('--at', l.i / (l.stops.length - 1));
      l.mini.rail.setAttribute('aria-valuenow', l.i);
      l.mini.rail.setAttribute('aria-valuetext', s.label);
      if (flash) blink(l.mini.value, POP);
    }
    if (!l.look) return;
    l.el.dataset.tone = s.tone;
    l.value.textContent = s.label;
    l.track.setAttribute('aria-valuenow', l.i);
    l.track.setAttribute('aria-valuetext', s.label);
    l.look.mark(l.i);
    if (flash) { blink(l.value, POP); blink(l.look.el.querySelector('.m-now'), [{ stroke: '#fff', strokeWidth: '9px' }, { stroke: '#fff', strokeWidth: '0px' }]); }
    glide(l);
  }

  // 駕駛室裡對到這一支的把手；單把手的車先認主控。單一滑桿跟駕駛室長得不一樣，自己畫自己的
  const handOf = l => (type === 'simple' ? undefined : hands.find(x => x.bind === 'master' && gripOf(x.bind)?.l === l) ?? hands.find(x => gripOf(x.bind)?.l === l));
  // 照駕駛室那一支的樣子畫。left：放在左邊時刻字換到內側，拇指才不會蓋住
  function dress(l, left, short) {
    const real = handOf(l);
    const style = { kind: 'tilt', deg: [-42, 40, 66], ...LOOKS[{ tram: { master: 'tram' }, loco: { power: 'throttle' }, steam: { brake: 'auto' } }[type]?.[l.id] ?? l.id] };
    if (real) for (const k of ['kind', 'grip', 'color', 'deg', 'brake']) if (real[k] != null) style[k] = real[k];
    if (style.grip === 'wheel') style.kind = 'wheel';
    // 後退沒有另外給角度的，就是前進的反方向
    if (style.brake?.[1] === style.deg[1]) style.brake = [style.deg[0], 2 * style.deg[0] - style.deg[1]];
    if (typeof style.color === 'string') style.color = parseInt(style.color.slice(1), 16);
    // 正的角度朝司機：角度越扳越小就是往前推
    if (real?.deg && style.kind === 'tilt' && !single) l.up = real.deg[1] < real.deg[0] === (l === mainPower || l.id === 'reverser');
    l.kind = style.kind;
    l.look = DRAW[style.kind](l.stops, l.neutral, { ...style, up: l.up, left, short, tight: l === mainBrake });
    const [, , w, h] = l.look.el.getAttribute('viewBox').split(' ');
    l.el.style.setProperty('--ratio', h / w);
    l.track.replaceChildren(l.look.el);
    l.at = l.i + l.lean;
    l.look.pose(l.at);
    paint(l);
  }

  // 刻字縮到大約 8 px 以下就看不清楚，記一筆讓樣式決定要不要畫
  const legible = new ResizeObserver(list => { for (const { target } of list) { const was = target.hasAttribute('data-tiny'), is = target.toggleAttribute('data-tiny', (target.firstElementChild?.getScreenCTM()?.a ?? 1) < 0.7), l = was !== is && Object.values(levers).find(x => x.track === target); if (l?.look) paint(l); } });
  const titled = l => { const s = el('span', '', l.title); if (l.gloss) s.append(el('small', '', l.gloss)); return s; };
  function buildLever(l) {
    const box = el('div', 'dc-lever'), cap = el('div', 'dc-cap'), track = el('div', 'dc-track');
    box.dataset.lever = l.id;
    l.value = el('b');
    cap.append(titled(l), l.value);
    track.setAttribute('role', 'slider');
    track.setAttribute('aria-label', l.gloss ? `${l.name}（${l.gloss}）` : l.name);
    track.setAttribute('aria-orientation', 'vertical');
    track.setAttribute('aria-valuemin', 0);
    track.setAttribute('aria-valuemax', l.stops.length - 1);
    track.tabIndex = 0;
    box.append(cap, track);
    // 定速一段是 5 公里、一排二十幾段，手指拖不準：拖起來慢一半，再給兩顆一次走一段
    const slow = l.id === 'speedset';
    if (slow) { const pair = el('div', 'dc-pair'), by = l.stops[2].kmh - l.stops[1].kmh; pair.append(stepper(l, -1, `−${by}`, t('powerDown', { key: l.name })), stepper(l, 1, `＋${by}`, t('powerUp', { key: l.name }))); box.append(pair); }
    l.el = box; l.track = track;
    legible.observe(track);

    let drag = null;
    const at = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(l.look.el.getScreenCTM().inverse()); return [p.x, p.y]; };
    track.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (!enabled || drag) return;
      try { track.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
      halt(l);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, read: l.look.read(...at(e), true), at: l.i, moved: false };
      box.classList.add('held');
    });
    track.addEventListener('pointermove', e => {
      if (e.pointerId !== drag?.id) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) <= 6) return;
      drag.moved = true;
      const read = l.look.read(...at(e));
      drag.at = clamp(drag.at + (read - drag.read) * (slow ? 0.5 : 1), 0, l.stops.length - 1);
      drag.read = read;
      move(l.id, settle(l, drag.at));
      clearSimpleEb();
      // 還沒過段的時候先微微傾過去
      l.lean = clamp(drag.at - l.i, -0.9, 0.9) * 0.3;
      glide(l);
    });
    drags.push(keep => { if (drag && !keep.has(drag.id)) end({ pointerId: drag.id }); });
    const end = e => {
      if (e.pointerId !== drag?.id) return;
      // 點刻字就掃到那一段；緊急段不給點，避免誤觸
      const i = e.type === 'pointerup' && !drag.moved ? l.look.pick(...at(e)) : null;
      drag = null;
      l.lean = 0;
      box.classList.remove('held');
      if (i !== null && !l.stops[i].eb) run(l, i, 45); else glide(l);
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(n, end);
    // 擋 iOS 邊緣返回與捲動
    track.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    return box;
  }

  // 一次走一段的小鈕，按住就一直走。煞車最重那一段再按不會進緊急，緊急只有那顆紅的
  function stepper(l, way, text, name) {
    const b = el('button', 'dc-step', text);
    b.type = 'button';
    b.setAttribute('aria-label', `${l.name} ${name}`);
    const free = () => enabled && !l.stops[l.i + way]?.eb;
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (!free() || e.button) return;
      try { b.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
      nudge(l, way, b);
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => letGo(b));
    b.addEventListener('click', e => { e.stopPropagation(); if (free() && !e.detail) { step(l, way); clearSimpleEb(); } });   // 用鍵盤按的
    return b;
  }

  function button(name, label, sub) {
    const b = el('button', 'dc-btn');
    b.type = 'button';
    b.dataset.act = name;
    b.append(el('span', '', label));
    if (KEYS[name]) b.append(el('kbd', '', KEYS[name]));
    if (sub != null) b.append(el('small', '', sub));
    if (HOLDS.includes(name)) {
      b.dataset.hold = name;
      b.classList.toggle('on', input[name]);
      b.addEventListener('pointerdown', e => {
        e.preventDefault(); e.stopPropagation();
        if (!enabled) return;
        try { b.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
        hold(name, true, 'p' + e.pointerId);
      });
      for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => hold(name, false, 'p' + e.pointerId));
    } else {
      b.addEventListener('click', e => { e.stopPropagation(); if (enabled) act(name); });
    }
    return b;
  }

  function buildPedal(name, key) {
    const b = el('button', 'dc-pedal'), id = e => 'p' + e.pointerId, edge = 12;
    b.type = 'button';
    b.dataset.pedal = name;
    if (name === 'horn') b.dataset.hold = name;
    b.innerHTML = sleigh && name === 'horn' ? GIFT : SIGNS[name];
    b.append(el('b', '', shared('pedal.' + name)), el('kbd', '', key), el('i'));
    if (sleigh && name !== 'horn') return pedal[name] = b;   // 韁繩自己收手勢
    b.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (!enabled || e.button) return;
      try { b.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
      fingers.add(e.pointerId);
      tread(name, true, id(e));
    });
    // 滑出鈕外就放開，同一根手指滑回來接著按
    b.addEventListener('pointermove', e => {
      if (!fingers.has(e.pointerId)) return;
      const r = b.getBoundingClientRect();
      tread(name, e.clientX > r.left - edge && e.clientX < r.right + edge && e.clientY > r.top - edge && e.clientY < r.bottom + edge, id(e));
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, e => { fingers.delete(e.pointerId); tread(name, false, id(e)); });
    b.addEventListener('touchstart', e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    return pedal[name] = b;
  }

  // 鈕上寫的鍵盤鍵，滑鼠操作的才顯示
  const KEYS = { horn: real ? 'H' : t('space'), eb: t('backspace'), door: 'O', ack: t('space'), sand: 'X', bell: 'B', trackBrake: 'T', hold: 'G', wiper: 'M' };

  // 這一刻要出現哪些鈕
  function contextual() {
    const s = snap || {}, still = speed() < 0.15, wet = !!s.wet || s.rain > 0;
    return {
      act: s.act === 'answer' ? s.reply : s.act ?? null,
      ack: real && !!(s.safety?.lamps.ack || s.safety?.warn === 'vigilance'),
      flip: levers.reverser && still && s.need && s.need !== input.reverser ? s.need : 0,
      sand: grip ? 'now' : (real || sandy) && wet || input.sand,
      wiper: real && s.rain > 0 && wiper === 0,
      hold: canHold && (!!cruise || real && speed() > 4 && !input.brake),
    };
  }

  function renderBar(force) {
    if (!root) return;
    const c = contextual();
    const key = JSON.stringify([c, input.emergency, cruise, wiper, lights, input.reverser, drawerView]);
    if (!force && key === barKey) return;
    barKey = key;
    const want = [];
    if (c.act) want.push(['door', t('act.' + c.act)]);
    if (c.ack) want.push(['ack', t('ack')]);
    if (c.flip) want.push(['flip', t(c.flip > 0 ? 'fwd' : 'rev')]);
    want.push(['horn', t('horn')]);
    if (type === 'tram' && real) want.push(['bell', t('bell')], ['trackBrake', t('track')]);
    want.push(['more', t(drawerView ? 'close' : 'more')], ['eb', t(input.emergency ? 'ebRelease' : 'eb')]);   // 緊急不挨著鳴笛
    if (c.sand) want.push(['sand', t('sand'), c.sand === 'now' ? t('sandNow') : null]);
    if (c.wiper) want.push(['wiper', t('wiper')]);
    if (c.hold) want.push(['hold', t('hold'), cruise ? `${cruise} km/h` : null]);
    const extra = want.findIndex(([name, , sub]) => /^(sand|wiper|hold)$/.test(name) && !(name === 'sand' && sub));   // 橫拿的窄欄：這一顆跟緊急同一排（controls.css）
    // 沿用既有按鈕，按住中的鍵才不會被換掉
    const old = new Map([...bar.children].map(b => [b.dataset.act, b]));
    const next = want.filter(([name]) => !pedals || name === 'eb').map(([name, label, sub]) => {
      let b = old.get(name);
      if (!b) {
        if (name === 'more') { b = press('dc-btn', null, () => openDrawer(!drawerView)); b.dataset.act = 'more'; b.append(el('span')); }
        else b = button(name, label, sub);
      }
      b.firstChild.textContent = label;
      if (name === 'hold' || name === 'sand') { b.querySelector('small')?.remove(); if (sub) b.append(el('small', '', sub)); }
      if (name === 'hold') b.classList.toggle('on', !!cruise);
      if (name === 'sand') b.classList.toggle('now', !!sub);
      b.toggleAttribute('data-first', name === want[extra]?.[0]);
      return b;
    });
    for (const [name, b] of old) if (!next.includes(b)) { if (HOLDS.includes(name)) [...holds[name]].forEach(s => hold(name, false, s)); b.remove(); }
    next.forEach((b, k) => { if (bar.children[k] !== b) bar.insertBefore(b, bar.children[k] || null); });
    renderDrawer(c);
  }

  function openDrawer(on) {
    drawerView = on;
    drawer.hidden = !on;
    drawerKey = '';
    renderBar(true);
  }

  function renderDrawer(c) {
    if (!drawerView) return;
    const key = JSON.stringify([c.wiper, c.hold, wiper, lights]);
    if (key === drawerKey) return;
    drawerKey = key;
    drawer.textContent = '';
    // 每一項一句話說它做什麼；有段位的寫出現在在哪一段
    const grid = el('div', 'dc-grid');
    const item = (b, about, state) => { b.firstChild.className = 'dc-what'; if (state != null) b.firstChild.append(el('em', '', state)); b.append(el('small', '', t('about.' + about))); return b; };
    if (levers.reverser) { drawer.append(levers.reverser.el, el('p', 'dc-about', t('about.reverser'))); dress(levers.reverser, false, true); }
    grid.append(item(button('call', t('call')), 'call'));
    if (canHold && !c.hold) grid.append(item(button('hold', t('hold')), 'hold'));
    grid.append(item(button('sand', t('sand')), 'sand'));   // 一直都在：正按著的鈕不能換掉
    if (type === 'tram') grid.append(item(button('bell', t('bell')), 'bell'), item(button('trackBrake', t('track')), 'track'));
    if (!c.wiper) grid.append(item(button('wiper', t('wiper')), real ? 'wiper' : 'wiperAuto', t(wiper ? `wiper.${wiper}` : 'off')));
    grid.append(item(button('lights', t('lights')), 'lights', t(lights ? `lights.${lights}` : 'off')));
    const tour = press('dc-btn', null, () => { openDrawer(false); emit('tour'); });
    tour.dataset.act = 'tour';
    tour.append(el('span', '', shared('tour.title')));
    grid.prepend(item(tour, 'tour'));
    drawer.append(grid);
  }

  // 暫停選單裡的兩項：把手放哪邊、每個鍵做什麼
  function settings() {
    const list = [];
    if (!pedals) {
      const box = el('div', 'ds-hand'), head = el('div', 'rx-level-head'), pair = el('div', 'rx-music'), sides = [['handReal', false], ['handSwap', true]].map(([key, on]) => {
        const b = el('button', '', t(key));
        b.type = 'button';
        b.addEventListener('click', () => { swap = on; store('drive.swap', on ? '1' : '0'); place(); mark(); });
        return b;
      }), mark = () => sides.forEach((b, k) => b.setAttribute('aria-pressed', String(!!k === swap)));
      mark();
      pair.setAttribute('role', 'group');
      pair.setAttribute('aria-label', t('hand'));
      head.append(el('b', '', t('hand')));
      pair.append(...sides);
      box.append(head, pair);
      list.push(box);
    }
    // 手機沒接鍵盤與手把，不必列
    if (matchMedia('(any-hover: hover) and (any-pointer: fine), (min-width: 600px) and (min-height: 541px)').matches || pads().length) {
      const more = el('details', 'ds-keys'), h = help();
      more.append(el('summary', '', t('help')));
      for (const [title, rows] of [[t('keyboard'), h.keyboard], [t('gamepad'), h.gamepad]]) {
        const table = el('table');
        table.append(el('caption', '', title));
        for (const [k, label] of rows) { const tr = el('tr'); tr.append(el('th', '', k), el('td', '', label)); table.append(tr); }
        more.append(table);
      }
      list.push(more);
    }
    return list;
  }

  // 左右照那間駕駛室；電門在右、軔機在左的車整組對調
  function place() {
    if (pedals) return;
    const p = handOf(mainPower)?.side, b = handOf(mainBrake)?.side, flip = swap !== (single ? p === 'L' : p === 'R' && b === 'L'), sides = flip ? [...DOCKS].reverse() : DOCKS;
    ['l', 'r'].forEach((side, k) => dock[side].replaceChildren(...sides[k].split(' ').filter(Boolean).map((id, _, all) => { dress(levers[id], side === 'l', all.length > 1); return levers[id].el; })));
    root.dataset.free = sides.findIndex(x => !x) < 0 ? '' : sides[0] ? 'r' : 'l';
    document.documentElement.dataset.dock = `${sides[0] && 'l'}${sides[1] && 'r'}`;
    tag();
    fit();
  }
  // 桌機看得到 3D 把手時縮成一條段位指示；玩家展開過就記住
  function fit() {
    if (!root || pedals) return;
    const seen = roomy.matches && sight && hands.length > 0 && [mainPower, mainBrake].every(l => handOf(l)?.seen);
    root.dataset.size = seen && !big ? 'mini' : 'big';
    mini.toggle.hidden = !seen;
    mini.toggle.textContent = t(big ? 'leversHide' : 'leversShow');
    document.documentElement.dataset.levers = root.dataset.size;
  }
  const fitCab = next => { cab = next; hands = cab?.hands?.() ?? plain; if (root) place(); };
  const refit = () => fitCab(cab);
  roomy.addEventListener('change', refit);

  function buildMini() {
    const box = el('div', 'dc-mini');
    box.append(...DOCKS.join(' ').split(' ').filter(Boolean).map(id => {
      const l = levers[id], m = l.mini = el('div', 'dc-gauge'), scale = m.rail = el('i');
      m.dataset.lever = id;
      const last = l.stops.length - 1, zero = l.neutral / last;
      scale.style.setProperty('--zero', zero);
      if (l.stops[0].eb) scale.style.setProperty('--eb-to', 0.5 / last);
      scale.setAttribute('role', 'slider');
      scale.setAttribute('aria-label', l.gloss ? `${l.name}（${l.gloss}）` : l.name);
      scale.setAttribute('aria-valuemin', 0);
      scale.setAttribute('aria-valuemax', last);
      m.value = el('b');
      m.ends = [stepper(l, -1, '', ''), stepper(l, 1, '', '')];
      const body = el('div', 'dc-scale'), head = el('div', 'dc-cap');
      head.append(titled(l), m.value);
      body.append(head, scale);
      m.append(m.ends[0], body, m.ends[1]);
      slide(l, body, scale, last);
      return m;
    }));
    box.toggle = press('dc-btn', '', () => { big = !big; store('drive.levers', big ? 'big' : 'mini'); fit(); });
    box.toggle.dataset.act = 'levers';
    return box;
  }

  // 橫的段位條：拖就跟著走，點一格就掃過去；緊急段不給點，跟大把手一樣
  function slide(l, body, scale, last) {
    const at = e => { const r = scale.getBoundingClientRect(); return (e.clientX - r.left) / r.width * last; };
    let drag = null;
    body.addEventListener('pointerdown', e => {
      e.preventDefault(); e.stopPropagation();
      if (!enabled || drag || e.button) return;
      try { body.setPointerCapture(e.pointerId); } catch { /* 合成事件 */ }
      halt(l);
      drag = { id: e.pointerId, x: e.clientX, from: l.i - at(e), moved: false };
    });
    body.addEventListener('pointermove', e => {
      if (e.pointerId !== drag?.id || !drag.moved && Math.abs(e.clientX - drag.x) <= 4) return;
      drag.moved = true;
      move(l.id, settle(l, clamp(drag.from + at(e), 0, last)));
    });
    drags.push(keep => { if (drag && !keep.has(drag.id)) end({ pointerId: drag.id }); });
    const end = e => {
      if (e.pointerId !== drag?.id) return;
      const i = e.type === 'pointerup' && !drag.moved ? clamp(Math.round(at(e)), 0, last) : null;
      drag = null;
      if (i !== null && !l.stops[i].eb) run(l, i, 45);
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) body.addEventListener(n, end);
  }
  // 兩端那兩顆寫哪個鍵。實車照把手扳的方向，駕駛室搭好才知道，所以每次重排都重寫
  function tag() {
    const names = { [mainPower.id]: single ? ['lever1b', 'lever1'] : ['powerDown', 'powerUp'], [mainBrake.id]: single ? ['lever1b', 'lever1'] : ['brakeUp', 'brakeDown'], indep: ['indepUp', 'indepDown'], cutoff: ['cutUp', 'cutDown'] };
    for (const l of Object.values(levers)) l.mini?.ends.forEach((b, k) => {
      const [up, down] = LETTERS[l === mainPower ? 'power' : l === mainBrake ? 'brake' : l.id], word = t(names[l.id][k], { key: l.name });
      b.replaceChildren(el('kbd', '', fall(l) > 0 === !!k ? down : up), el('span', '', k ? '›' : '‹'));
      b.title = word;
      b.setAttribute('aria-label', word.includes(l.name) ? word : `${l.name} ${word}`);
    });
  }

  function toast(text) {
    if (!toastEl) return;
    toastEl.textContent = text;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
  }

  // ---- 鍵盤與滾輪 ----
  function keymap() {
    const m = {};
    const k = (codes, label, fn, holdName) => codes.forEach(c => { m[c] = { label, fn, holdName }; });
    k(['ArrowRight'], 'rateUp', () => act('faster')); k(['ArrowLeft'], 'rateDown', () => act('slower')); k(['Slash'], 'help', () => act('help'));   // 每一種開法都一樣
    if (pedals) {
      k(['ArrowUp', 'KeyW'], 'accel', null, 'go'); k(['ArrowDown', 'KeyS'], 'slow', null, 'brake'); k(['Space', 'KeyH'], 'horn', null, 'horn');
      k(['Backspace'], 'eb', () => emergency());
      for (const [code, name] of [['KeyV', 'view'], ['KeyN', 'table'], ['Escape', 'pause'], ['KeyP', 'pause']]) k([code], name, () => act(name));
      return m;
    }
    // d：1 往下、-1 往上。more、less：往出力（緩解）、往煞車各叫什麼
    const lever = (codes, l, d, more, less) => codes.forEach(c => { m[c] = { get label() { return d * fall(l) > 0 ? more : less; }, fn(code) { nudge(l, d * fall(l), code); } }; });
    if (single) { lever(['KeyS', 'ArrowDown'], mainPower, 1, 'lever1', 'lever1b'); lever(['KeyW', 'ArrowUp'], mainPower, -1, 'lever1', 'lever1b'); }
    else {
      lever(['KeyS'], mainPower, 1, 'powerUp', 'powerDown'); lever(['KeyW'], mainPower, -1, 'powerUp', 'powerDown');
      lever(['ArrowUp'], mainBrake, -1, 'brakeDown', 'brakeUp'); lever(['ArrowDown'], mainBrake, 1, 'brakeDown', 'brakeUp');
    }
    k(['KeyC'], 'neutralKey', () => { toNeutral(); clearSimpleEb(); });
    k(['Backspace'], 'eb', () => emergency());
    if (levers.indep) { lever(['KeyI'], levers.indep, -1, 'indepDown', 'indepUp'); lever(['KeyK'], levers.indep, 1, 'indepDown', 'indepUp'); }
    if (levers.cutoff) { lever(['KeyR'], levers.cutoff, -1, 'cutDown', 'cutUp'); lever(['KeyF'], levers.cutoff, 1, 'cutDown', 'cutUp'); }
    else { k(['KeyR'], 'fwd', () => step(levers.reverser, 1)); k(['KeyF'], 'rev', () => step(levers.reverser, -1)); }
    k(real ? ['KeyH'] : ['Space', 'KeyH'], 'horn', null, 'horn');
    k(['KeyX'], 'sand', null, 'sand');
    if (type === 'tram') { k(['KeyB'], 'bell', null, 'bell'); k(['KeyT'], 'track', null, 'trackBrake'); }
    if (real) k(['Space'], 'ack', () => act('ack'));       // 只有實車會要你確認，其他難度空白鍵是鳴笛，跟踏板一樣
    k(['KeyQ'], 'call', () => act('call'));
    k(['KeyO'], 'doorKey', () => act('door'));
    k(['KeyM'], 'wiper', () => act('wiper'));
    k(['KeyL'], 'lights', () => act('lights'));
    if (canHold) k(['KeyG'], 'hold', () => act('hold'));
    k(['KeyV'], 'view', () => act('view'));
    k(['KeyN'], 'table', () => act('table'));
    k(['Escape', 'KeyP'], 'pause', () => act('pause'));
    return m;
  }
  const keys = keymap();
  const keyName = c => ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Slash: '?', Space: t('space'), Backspace: t('backspace'), Escape: 'Esc' }[c] || c.replace('Key', ''));

  function help() {
    const rows = new Map(), main = { key: mainPower.title, zero: plateText(mainPower.stops[mainPower.neutral]) };
    for (const [code, { label }] of Object.entries(keys)) rows.set(label, [...(rows.get(label) || []), keyName(code)]);
    const keyboard = [...rows].map(([label, codes]) => [codes.join(' / '), t(label, main)]);
    if (!pedals) keyboard.push([t('wheel'), mainPower.title]);
    if (pedals) return { keyboard, gamepad: [['RT', t('accel')], ['LT', t('slow')], ['A', t('horn')], ['B', t('eb')], [t('padRight'), t('rateUp')], [t('padLeft'), t('rateDown')], ['Back', t('view')], ['Start', t('pause')]] };
    const gamepad = real ? [] : [['RT', t('faster')], ['LT', t('slower')]];
    gamepad.push([t('padStick'), mainBrake.title]);
    if (!single) gamepad.push([t('padStickR'), mainPower.title]);
    gamepad.push([t('padDpad'), mainPower.title], ...(real ? [['A', t('ack')], ['B', t('eb')], ['X', t('horn')]] : [['A / X', t('horn')], ['B', t('eb')]]), ['Y', t('doorKey')],
      ['LB', t('reverser')], ['RB', t('sand')], [real ? 'LT' : t('padLeft'), t('neutralKey', main)], [real ? 'RT' : t('padRight'), t('call')], ['Back', t('view')], ['Start', t('pause')]);
    return { keyboard, gamepad };
  }

  function listen(win) {
    const isShell = win === window;
    const typing = e => e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
    const down = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e)) return;
      const blocked = BLOCKED.includes(e.code);
      // 選單開著時外殼的鍵盤照常；車窗頁的快捷鍵一律擋
      if (!enabled) { if (!isShell && blocked) { e.preventDefault(); e.stopImmediatePropagation(); } return; }
      const k = keys[e.code];
      if (!k && !blocked && e.code !== 'Enter') return;
      if (e.code === 'Space' || e.code === 'Enter') {      // 月台鏡頭開著，這兩個鍵是跳過，不是鳴笛或確認
        if (!e.repeat && skip()) { e.preventDefault(); e.stopImmediatePropagation(); return; }
        if (!k) return;
      }
      e.preventDefault(); e.stopImmediatePropagation();
      if (!k) return;
      if (k.holdName) { tread(k.holdName, true, e.code); return; }
      if (e.repeat) return;
      k.fn(e.code);
    };
    const up = e => {
      const k = keys[e.code];
      if (k?.holdName) tread(k.holdName, false, e.code);
      letGo(e.code);
      if (enabled && (k || BLOCKED.includes(e.code))) { e.preventDefault(); e.stopImmediatePropagation(); }
    };
    const wheelTurn = e => {
      if (!enabled || e.ctrlKey || e.target?.closest?.('.dc-drawer,[data-scroll]')) return;
      const lever = e.target?.closest?.('.dc-lever');
      const l = lever ? levers[lever.dataset.lever] : mainPower;
      e.preventDefault(); e.stopImmediatePropagation();
      if (pedals) return;
      wheelAcc += e.deltaMode ? e.deltaY * 40 : e.deltaY;
      const n = Math.trunc(wheelAcc / 60);
      if (!n) return;
      wheelAcc -= n * 60;
      step(l, n * fall(l) * (l.id === 'simple' ? 2 : 1));
      clearSimpleEb();
    };
    // 點車窗或外殼的別處也會 blur，踩著的踏板不能因此鬆開
    const blur = () => { if (!pedals || !document.hasFocus()) releaseAll(); };
    const hide = () => { if (document.hidden) releaseAll(); };
    const list = [['keydown', down, true], ['keyup', up, true], ['wheel', wheelTurn, { capture: true, passive: false }], ['blur', blur, false], ['visibilitychange', hide, false]];
    list.forEach(([n, f, o]) => win.addEventListener(n, f, o));
    return () => list.forEach(([n, f, o]) => { try { win.removeEventListener(n, f, o); } catch { /* iframe 已換頁 */ } });
  }

  function attach(win) {
    if (!win) return;
    // 同一個 window 物件換過文件時要重掛
    const prev = windows.get(win);
    prev?.();
    windows.set(win, listen(win));
  }

  // ---- 手把 ----
  function pads() { return [...(navigator.getGamepads?.() || [])].filter(Boolean); }
  function poll(now) {
    raf = 0;
    const pad = pads()[0];
    if (!pad) return;
    const dt = Math.min(0.1, (now - padTime) / 1000 || 0);
    padTime = now;
    const pressed = pad.buttons.map(b => b.pressed || b.value > 0.5), hit = i => pressed[i] && !padPrev[i];
    if (enabled && pedals) {
      for (const [name, i] of [['go', 7], ['brake', 6], ['horn', 0]]) tread(name, !!pressed[i], 'pad');
      if (hit(1)) emergency();
      if (hit(15)) act('faster');
      if (hit(14)) act('slower');
      if (hit(8)) act('view');
      if (hit(9)) act('pause');
    } else if (enabled) {
      // 不照標準排、又超過四軸的手把，第 4 軸多半是扳機，放著不碰就是推到底，不拿來用
      const axis = i => { const v = i < 3 || pad.mapping || pad.axes.length < 5 ? pad.axes[i] || 0 : 0; return Math.abs(v) < 0.2 ? 0 : v; };
      const sticks = single ? [[axis(1) || axis(3), mainPower]] : [[axis(1), mainBrake], [axis(3), mainPower]];
      sticks.forEach(([v, l], k) => {
        if (!v) { padAcc[k] = 0; padAt[k] = -1; return; }
        // 要從中間推出去才算。推到一半把手被滑鼠、鍵盤動過就聽那邊的，搖桿回中間再推才接回來：有的搖桿放著也是歪的
        if (padAt[k] !== -1 && padAt[k] !== l.i) { padAt[k] = null; return; }
        // 推得越深走得越快；一推就先走一段，單一滑桿走兩小格才離得開空檔
        padAcc[k] += padAcc[k] === 0 ? Math.sign(v) * (l.id === 'simple' ? 2 : 1) : v * dt * (l.id === 'simple' ? 40 : 9);
        const n = Math.trunc(padAcc[k]);
        if (n) { step(l, n * fall(l)); clearSimpleEb(); padAcc[k] = padAcc[k] - n || Math.sign(v) * 1e-3; }
        padAt[k] = l.i;
      });
      const unit = (mainPower.id === 'simple' ? 5 : 1) * fall(mainPower);
      if (hit(13)) { step(mainPower, unit); clearSimpleEb(); }
      if (hit(12)) { step(mainPower, -unit); clearSimpleEb(); }
      if (real) {
        if (hit(0)) act('ack');
        if (hit(6)) { toNeutral(); clearSimpleEb(); }
        if (hit(7)) act('call');
      } else {
        // 右扳機變快、左扳機變慢，跟踏板同一邊：先把另一支把手放掉，再往這邊加
        if (hit(7)) nudge(!single && notch.brake ? mainBrake : mainPower, 1, 'pad7');
        if (hit(6)) nudge(!single && mainPower.i === mainPower.neutral ? mainBrake : mainPower, -1, 'pad6');
        for (const i of [6, 7]) if (padPrev[i] && !pressed[i]) letGo('pad' + i);
        if (hit(14)) { toNeutral(); clearSimpleEb(); }
        if (hit(15)) act('call');
      }
      if (hit(1)) emergency();
      if (hit(3)) act('door');
      if (hit(4)) move('reverser', (levers.reverser?.i + 2) % 3);
      if (hit(8)) act('view');
      if (hit(9)) act('pause');
      hold('horn', !!pressed[2] || !real && !!pressed[0], 'pad');
      hold('sand', !!pressed[5], 'pad');
    }
    padPrev = pressed;
    raf = requestAnimationFrame(poll);
  }
  const startPad = () => { if (!raf && pads().length) { padTime = performance.now(); raf = requestAnimationFrame(poll); } };
  const onPad = () => { toast(t('gamepadOn')); startPad(); };
  const onPadOff = () => { for (const name of ['horn', 'sand', 'go', 'brake']) tread(name, false, 'pad'); padPrev = []; };
  window.addEventListener('gamepadconnected', onPad);
  window.addEventListener('gamepaddisconnected', onPadOff);

  compute();

  return {
    type,
    push,
    input,
    notch,
    hand,
    mount(host) {
      root = el('div', 'dc-root');
      root.dataset.type = type;
      const foot = el('div', 'dc-foot');
      bar = el('div', 'dc-bar');
      toastEl = el('div', 'dc-toast');
      toastEl.hidden = true;
      toastEl.setAttribute('role', 'status');
      if (pedals) {
        root.dataset.pedals = '';
        foot.append(bar);
        const [brake, horn, go] = [buildPedal('brake', '↓'), buildPedal('horn', t('space')), buildPedal('go', '↑')];
        if (sleigh) { root.dataset.reins = ''; reins = createReins(go, brake, grab); root.append(horn, reins.el, foot, toastEl); drags.push(keep => { if (!keep.has(reins.id)) reins.drop(); }); }
        else root.append(brake, horn, go, foot, toastEl);
      } else {
        dock = { l: el('div', 'dc-dock dc-l'), r: el('div', 'dc-dock dc-r') };
        mini = buildMini();
        drawer = el('div', 'dc-drawer');
        drawer.hidden = true;
        foot.append(mini.toggle, mini, bar);
        Object.values(levers).forEach(buildLever);
        root.append(dock.l, dock.r, foot, drawer, toastEl);
      }
      root.addEventListener('contextmenu', e => e.preventDefault());
      host.append(root);
      document.documentElement.classList.add('dc-lock');
      this.setSight(true);
      place();
      renderBar(true);
      attach(window);
      startPad();
      return root;
    },
    attach,
    lift,
    // 駕駛室搭好之後給：DriveCab（hands() 列出那幾支把手的樣子）
    fitCab,
    // 現在的視角看不看得到駕駛台
    setSight(on) { sight = !!on; document.documentElement.toggleAttribute('data-sight', sight); fit(); },
    /** 主要的電門與煞車把手，照螢幕上寫的：{ name 名字, zero 不出力或不煞那一段叫什麼, side 在螢幕 'l' 或 'r', down 往下拉是不是加大（轉的把手是 null）, first 出力第一段寫什麼 }。單把手的車兩個是同一支。word(代號)：這個難度的叫法；way：用轉的換方向時，那一支叫什麼、前後各寫什麼；indep：只煞車頭的那一支叫什麼 */
    names() {
      const first = mainPower.stops[mainPower.neutral + 1];
      const of = (l, down) => ({ name: l.title, gloss: l.gloss, zero: plateText(l.stops[l.neutral]), side: dock.l?.contains(l.el) ? 'l' : 'r', down: l.kind === 'tilt' ? down : null });
      return { power: { ...of(mainPower, !mainPower.up), first: first ? plateText(first) : '' }, brake: of(mainBrake, !!mainBrake.up), single, word: t, way: levers.cutoff ? { name: levers.cutoff.title, fwd: t('fwdMark'), rev: t('revMark') } : null, indep: levers.indep?.title };
    },
    /** 駕駛台上那支把手是螢幕上的哪一支：{ id, name 名字, zero 不出力那一段叫什麼 } */
    lever(bind) { const l = pedals ? null : levers[bind] ?? gripOf(bind)?.l; return l ? { id: l.id, name: l.title, zero: plateText(l.stops[l.neutral]) } : null; },
    /** 這台車有時才會出現、現在不在畫面上的鈕：[代號, 名字] */
    rare() {
      const shown = [...bar.children].map(b => b.dataset.act);
      return pedals ? [] : [['door', t('doorKey')], real && ['ack', t('ack')], levers.reverser && ['flip', `${t('fwd')}／${t('rev')}`], canHold && ['hold', t('hold')], ['sand', t('sand')], real && ['wiper', t('wiper')]].filter(x => x && !shown.includes(x[0]));
    },
    // 要亮給玩家看的那一個：踏板 go brake horn，真把手 power brake reverser door horn。收在「更多」裡的亮那顆鈕
    point(name) {
      if (pedals) return pedal[name] ?? null;
      const l = { power: mainPower, brake: mainBrake, reverser: levers.cutoff ?? levers.reverser, indep: levers.indep }[name], key = act => bar.querySelector(`[data-act="${act}"]`);
      if (!l) return key(name);
      if (l === levers.reverser) return drawerView ? l.el : key('flip') ?? key('more');
      return root.dataset.size === 'mini' ? l.mini : l.el;
    },
    // 每格呼叫：決定哪些鈕要出現
    update(next) {
      snap = next;
      // 真車鳴笛頂多幾秒。一直沒放的多半是漏收了放開，別讓它響個不停
      if (!input.horn) tooting = 0; else if ((tooting ||= performance.now()) < performance.now() - 15000) for (const s of [...holds.horn]) hold('horn', false, s);
      if (pedals) treadle();
      if (!real) wipe();
      grip = slipping(next);
      const l = cab?.holding ? gripOf(cab.holding)?.l : null;
      if (l !== grabbed) { grabbed?.el.classList.remove('held'); l?.el.classList.add('held'); grabbed = l; }
      // 離開行駛狀態就取消定速
      if (cruise && next.phase !== 'running') { cruise = null; compute(); }
      const live = String(+!!next.contact);
      if (root && root.dataset.contact !== live) root.dataset.contact = live;
      renderBar();
    },
    setEnabled(on) { enabled = !!on; if (!enabled) { releaseAll(); if (drawer) openDrawer(false); } root?.classList.toggle('off', !enabled); },
    // 開局或重來：把手回起始位置（煞車帶著）。rolling：接著開、車還在跑，煞車不帶
    reset({ reverser = 1, rolling = false } = {}) {
      cruise = null; releaseAll();
      if (type === 'simple') markSimpleEb(false);
      if (pedals) { force.reset(); input.park = input.braked = false; }
      for (const l of Object.values(levers)) {
        halt(l);
        l.i = l.id === 'simple' ? (pedals || rolling ? l.neutral : 8) : l === mainBrake ? l.neutral - (rolling ? 0 : Math.ceil(nb * 0.6)) : l.id === 'cutoff' ? (reverser > 0 ? 0 : reverser < 0 ? 10 : 5) : l.id === 'reverser' ? reverser + 1 : l.neutral;
        l.lean = 0;
        paint(l);
      }
      compute(); renderBar(true);
    },
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(fn);
      return () => listeners.get(name).delete(fn);
    },
    settings,
    // 開場說明用：主要的電門與煞車，往快、往慢各是哪個鍵
    letters() { const of = (l, [up, down]) => (fall(l) > 0 ? [down, up] : [up, down]); return { power: of(mainPower, LETTERS.power), brake: of(mainBrake, single ? LETTERS.power : LETTERS.brake) }; },
    destroy() {
      reins?.stop();
      releaseAll();
      Object.values(levers).forEach(halt);
      cancelAnimationFrame(raf); raf = 0;
      cancelAnimationFrame(playing); playing = 0;
      clearTimeout(toastTimer);
      window.removeEventListener('gamepadconnected', onPad);
      window.removeEventListener('gamepaddisconnected', onPadOff);
      roomy.removeEventListener('change', refit);
      windows.forEach(off => off());
      windows.clear();
      listeners.clear();
      legible.disconnect();
      root?.remove(); root = null;
      document.documentElement.classList.remove('dc-lock');
      delete document.documentElement.dataset.dock;
      delete document.documentElement.dataset.levers;
      document.documentElement.removeAttribute('data-sight');
    },
  };
}
