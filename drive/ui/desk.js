// 電腦版右欄的資訊卡：現在開哪一班車、在哪兩站之間、沿途地圖與接下來幾站。小螢幕與觸控裝置不出現，也不抓資料。
import { t, lang, pickText, stationName, lineName } from '../i18n/index.js';
import { h, picture, ends, nameBits, unsplit } from './menu.js';
import { store } from './controls.js';
import { loadLines } from '../core/lines.js';
import { carsOf } from '../core/consist.js';
import { underground } from '../core/track.js';
import { createTraffic } from '../core/live.js';

const WIDE = '(min-width: 1100px) and (min-height: 640px) and (hover: hover) and (pointer: fine)';   // index.html 掛 desk.css 的條件要一樣
const OPEN = 'drive.desk';                                 // 玩家收起來過就記住
const ROWS = 4;
const PILLAR = /^emu[36]00$/;                              // 機車與這兩款的表裝在右窗柱上，實車難度要讀它，右欄就只留上面兩張
const ROOT = new URL('../../', import.meta.url);
const get = (path, as = 'json') => fetch(new URL(path, ROOT)).then((r) => (r.ok ? r[as]() : Promise.reject(new Error(`${path} ${r.status}`))));
const two = (n) => String(Math.floor(n)).padStart(2, '0');
const clock = (sec) => { const s = ((Math.round(sec) % 86400) + 86400) % 86400; return [`${two(s / 3600)}:${two((s / 60) % 60)}`, `:${two(s % 60)}`]; };
const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
const ARROW = '<svg class="dk-me" viewBox="-10 -10 20 20" width="20" height="20" aria-hidden="true"><path d="M0-8L6 6L0 3L-6 6Z"/></svg>';   // 自己的位置，尖的那頭是車頭
const MATE = 'M0-7L5.2 5.2L0 2.6L-5.2 5.2Z';               // 其他列車：小一號、空心，尖的那頭也是車頭。別條線的再小一點，塗那條線的顏色
const DOT = 'M-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0';            // 圖框裡是整個台灣時，箭頭會疊成一團，改點一個點
const SHORT = 130;                                         // 別條線在圖上不到這麼多像素長，也改點一個點：大圖框裡的台北捷運
const WHOLE = 25e4;                                        // 圖框高過這麼多公尺算整個台灣
const esc = (s) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);

// 由小到大的數列裡，v 落在第幾格、那一格的幾成
function find(list, v) {
  let a = 0, b = list.length - 1;
  while (b - a > 1) { const c = (a + b) >> 1; if (list[c] <= v) a = c; else b = c; }
  return [a, Math.min(1, Math.max(0, (v - list[a]) / (list[b] - list[a] || 1)))];
}
const box = (list) => { const [xs, ys] = [0, 1].map((n) => list.map((p) => p[n])); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
const mix = (list, [i, f]) => list[i] + ((list[i + 1] ?? list[i]) - list[i]) * f;

// ── 地圖：車窗用的同一份軌道座標，底下是列車視角小地圖的海岸線與全台路線 ──
async function loadRoute(run, lines, dirs) {
  const pairs = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => [flat[2 * i], flat[2 * i + 1]]), own = lines.map((x) => x.dirId.replace(/-[ab]$/, ''));
  const [base, parts] = await Promise.all([
    get('ride/runtime/modules/map/mini95-bg.json'),
    Promise.all(lines.map(async ({ dirId, first, last }) => {
      const file = await get(`ride/${/^mrt-/.test(dirId) ? '' : /^tra-/.test(dirId) ? 'tra/' : 'all/'}runtime/lines/${dirId}.js`, 'text');
      const path = JSON.parse(file.slice(file.indexOf('['), file.lastIndexOf(']') + 1)), S = path.map((p) => p[3]);
      const { stations, color } = dirs.get(dirId), [a, b] = [run.legs[first].legIndex, run.legs[last].legIndex + 1];
      const point = (s) => { const at = find(S, s); return [mix(path.map((p) => p[0]), at), mix(path.map((p) => p[1]), at), s]; };
      const [from, to] = [stations[a].s, stations[b].s];
      return {
        color, whole: path.map((p) => [p[0], p[1], p[3]]), points: [point(from), ...path.filter((p) => p[3] > from && p[3] < to).map((p) => [p[0], p[1], p[3]]), point(to)],
        stops: run.legs.slice(first, last + 1).flatMap((l, i) => [...(first + i ? [] : [{ name: l.from, s: from, end: true }]), ...(l.stops ? [{ name: l.to, s: stations[l.legIndex + 1].s, end: first + i === run.legs.length - 1 }] : [])]),
      };
    })),
  ]);
  // 自己這條線在這趟之外的部分也淡淡畫出來，上面的車才有路可走
  return { parts, coast: base.land.map(pairs), near: [...base.lines.filter((x) => !own.includes(x.id)).map((x) => ({ id: x.id, color: x.c, points: pairs(x.p) })), ...parts.map((p) => ({ color: p.color, points: p.whole }))] };
}

// 線上里程 s 的位置與方向。whole 是 [東, 北, 里程]，near 是往前後各看幾公尺
function along(whole, px, py, near) {
  const [X, Y, S] = [px, py, (v) => v].map((f, n) => whole.map((p) => f(p[n])));
  return (s) => { const a = find(S, s), p = find(S, s - near), q = find(S, s + near); return { x: mix(X, a), y: mix(Y, a), turn: Math.atan2(mix(X, q) - mix(X, p), mix(Y, p) - mix(Y, q)) }; };
}

/** 畫一次；之後只移動自己與其他列車的位置，走過的那段換成灰色細線 */
function drawMap(host, { parts, coast, near }) {
  const w = host.clientWidth, H = host.clientHeight, side = Math.min(26, w / 9), edge = Math.min(24, H / 5), [x0, x1, y0, y1] = box(parts.flatMap((p) => p.points));
  const k = Math.min((w - 2 * side) / (x1 - x0 || 1), (H - 2 * edge) / (y1 - y0 || 1)), px = (x) => (x - (x0 + x1) / 2) * k + w / 2, py = (y) => H / 2 - (y - (y0 + y1) / 2) * k;
  const d = (list) => list.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  // 不到半個像素的點省掉
  const thin = (list) => { let last = null; return list.filter((p, i) => { const keep = !last || i === list.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) > 0.7; if (keep) last = p; return keep; }); };
  const seen = (list) => { const p = list.map(([x, y]) => [px(x), py(y)]), [a, b, c, e] = box(p); return a < w && b > 0 && c < H && e > 0 && d(thin(p)); };
  const shore = coast.map(seen).filter(Boolean).map((r) => `${r}Z`).join(''), others = near.map((x) => ({ ...x, d: seen(x.points) })).filter((x) => x.d);
  const framed = ({ points }) => points.some((p, i) => { if (!i) return false; const [a, b, c, e] = box([points[i - 1], p].map(([x, y]) => [px(x), py(y)])); return a < w && b > 0 && c < H && e > 0; });

  const ways = parts.map(({ points, whole, color, stops }) => {
    const way = thin(points.map(([x, y, s]) => [px(x), py(y), s])), L = [0];
    for (let i = 1; i < way.length; i++) L.push(L[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
    const [X, Y, S] = [0, 1, 2].map((n) => way.map((p) => p[n]));
    // 第 l 像素的位置與方向
    const at = (l) => { const a = find(L, l), p = find(L, l - 4), q = find(L, l + 4); return { x: mix(X, a), y: mix(Y, a), turn: Math.atan2(mix(X, q) - mix(X, p), mix(Y, p) - mix(Y, q)) }; };
    return { color, spot: along(whole, px, py, 4 / k), d: d(way), L, S, at, size: L.at(-1), upto: (l) => { const p = at(l); return d([...way.slice(0, find(L, l)[0] + 1), [p.x, p.y]]); }, stops: stops.map((s) => ({ ...s, ...at(mix(L, find(S, s.s))) })) };
  });
  const stops = ways.flatMap((p) => p.stops), apart = ways.reduce((n, p) => n + p.size, 0) / stops.length;
  const notch = apart < 5 ? '' : stops.filter((s) => !s.end).map(({ x, y, turn }) => { const [a, b] = [Math.cos(turn) * 3.2, Math.sin(turn) * 3.2]; return `M${(x - a).toFixed(1)} ${(y - b).toFixed(1)}L${(x + a).toFixed(1)} ${(y + b).toFixed(1)}`; }).join('');

  // 站名：先放起訖站，中間再補最多三個離已寫的站最遠的；會蓋到線或別的字就不放
  const pen = document.createElement('canvas').getContext('2d'), size = 12 * (parseFloat(getComputedStyle(host).getPropertyValue('--ui')) || 1), dots = ways.flatMap((p) => Array.from({ length: Math.ceil(p.size / 4) + 1 }, (_, i) => p.at(i * 4))), taken = [], labels = [];
  pen.font = `700 ${size}px ${getComputedStyle(host).fontFamily}`;
  const put = ({ name, x, y, end }) => {
    const word = stationName(name), wide = pen.measureText(word).width + 2, high = size + 2;
    const spots = [[x + 9, y - high / 2], [x - 9 - wide, y - high / 2], [x - wide / 2, y - 9 - high], [x - wide / 2, y + 9]].map(([a, b]) => (end ? [Math.min(w - wide - 3, Math.max(3, a)), Math.min(H - high - 3, Math.max(3, b))] : [a, b]));
    const cost = ([a, b]) => (a < 3 || b < 3 || a + wide > w - 3 || b + high > H - 3 ? 1e3 : 0) + dots.filter((p) => p.x > a - 4 && p.x < a + wide + 4 && p.y > b - 3 && p.y < b + high + 3).length + 100 * taken.filter((r) => r[0] < a + wide + 6 && r[2] > a - 6 && r[1] < b + high + 4 && r[3] > b - 4).length;
    const [a, b] = spots.reduce((m, s) => (cost(s) < cost(m) ? s : m));
    if (cost([a, b]) > (end ? 3 : 0)) return;
    taken.push([a, b, a + wide, b + high]);
    labels.push(`<text x="${(a + 1).toFixed(1)}" y="${(b + size * 0.92 + 1).toFixed(1)}"${end ? '' : ' class="mid"'}>${esc(word)}</text>`);
  };
  stops.filter((s) => s.end).forEach(put);

  // 角落一小張全台，紅點是自己。主圖已經看得到半個台灣、或四個角都有軌道與站名就不放
  const isle = coast.reduce((a, b) => (b.length > a.length ? b : a)), [ix, iX, iy, iY] = box(isle), tall = Math.min(64, H * 0.4), q = (tall - 6) / (iY - iy), broad = (iX - ix) * q + 8;
  const corner = H > 100 && H / k < 2e5 && [[w - broad - 6, 6], [6, 6], [w - broad - 6, H - tall - 6], [6, H - tall - 6]].map(([a, b]) => ({ a, b, gap: Math.min(...dots.map((p) => Math.hypot(Math.max(a - p.x, 0, p.x - a - broad), Math.max(b - p.y, 0, p.y - b - tall)))) }))
    .filter(({ a, b, gap }) => gap > 9 && !taken.some((r) => r[0] < a + broad + 3 && r[2] > a - 3 && r[1] < b + tall + 3 && r[3] > b - 3)).reduce((m, c) => (!m || c.gap > m.gap + 8 ? c : m), null);
  const small = (x, y) => [corner.a + 4 + (x - ix) * q, corner.b + tall - 3 - (y - iy) * q];
  if (corner) taken.push([corner.a, corner.b, corner.a + broad, corner.b + tall]);
  const shown = stops.filter((s) => s.end), lonely = (s) => Math.min(...shown.map((o) => Math.hypot(o.x - s.x, o.y - s.y)));
  for (let n = 0; n < 3 && H > 100; n++) {
    const s = stops.reduce((a, b) => (lonely(b) > lonely(a) ? b : a));
    if (lonely(s) < 44) break;
    shown.push(s);
    put(s);
  }

  const svg = (cls, body) => `<svg class="${cls}" viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" aria-hidden="true">${body}</svg>`;
  host.innerHTML = svg('dk-land', `<path class="shore" d="${shore}"/>${others.map((x) => `<path class="rim" data-id="${x.id}" d="${x.d}"/>`).join('')}${others.map((x) => `<path class="near" data-id="${x.id}" d="${x.d}" stroke="${x.color}"/>`).join('')}`) + svg('dk-near', '')
    + svg('dk-way', `${ways.map((p) => `<path class="rim" d="${p.d}"/>`).join('')}${ways.map((p) => `<path d="${p.d}" stroke="${p.color}"/>`).join('')}${ways.map(() => '<g class="past"><path/><path/></g>').join('')}<path class="notch" d="${notch}"/>${stops.filter((s) => s.end).map((s) => `<circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="4"/>`).join('')}`) + svg('dk-mates', '') + svg('dk-way', labels.join(''))
    + (corner ? svg('dk-isle', `<rect x="${corner.a}" y="${corner.b}" width="${broad}" height="${tall}" rx="4"/><path d="${d(thin(isle.map(([x, y]) => small(x, y))))}Z"/><circle r="3"/>`) : '') + ARROW;
  const past = [...host.querySelectorAll('.past')], me = host.querySelector('.dk-me'), dot = host.querySelector('.dk-isle circle');
  let was = '';
  const whole = H / k > WHOLE, spots = new Map();
  // list：[{ x, y, turn 方向, way 1 順著里程、-1 反過來, color }]，只畫圖框裡的
  const flock = (layer, size) => (list) => {
    const seen = list.filter(({ x, y }) => x > 0 && x < w && y > 0 && y < H);
    while (layer.childElementCount < seen.length) layer.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'));
    [...layer.children].forEach((e, i) => {
      e.style.display = seen[i] ? '' : 'none';
      if (!seen[i]) return;
      const { x, y, turn, way, color, short } = seen[i], dot = whole || short;
      e.setAttribute('d', dot ? DOT : MATE);
      if (color) e.setAttribute('fill', color);
      e.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size})${dot ? '' : ` rotate(${(turn * 180 / Math.PI + (way < 0 ? 180 : 0)).toFixed(0)})`}`);
    });
  };
  const mine = flock(host.querySelector('.dk-mates'), 1), rest = flock(host.querySelector('.dk-near'), 0.7);
  /** 這條線上的其他列車：[{ part 第幾條線, s 里程, way }] */
  const mates = (list) => mine(list.map(({ part, s, way }) => ({ ...ways[part].spot(s), way })));
  /** 別條線的：[{ line, s, way }]。paths 是載好的線形，底圖那條也換成同一份，車才會走在線上 */
  const passers = (list, paths) => {
    for (const { id, color } of others) if (paths.has(id) && !spots.has(id)) {
      const it = paths.get(id), way = seen(it);
      spots.set(id, { color, short: it.at(-1)[2] - it[0][2] < SHORT / k, at: along(it, px, py, 4 / k) });
      for (const e of host.querySelectorAll(`[data-id="${id}"]`)) e.setAttribute('d', way || '');
    }
    rest(list.flatMap(({ line, s, way }) => { const it = spots.get(line); return it ? [{ ...it.at(s), way, color: it.color, short: it.short }] : []; }));
  };
  return Object.assign((part, s) => {
    const p = ways[part], l = mix(p.L, find(p.S, s)), key = `${part}/${l.toFixed(1)}`;
    if (key === was) return;
    was = key;
    const { x, y, turn } = p.at(l);
    me.style.transform = `translate(${(x - 10).toFixed(1)}px, ${(y - 10).toFixed(1)}px) rotate(${turn.toFixed(2)}rad)`;
    if (dot) { const [a, b] = small((x - w / 2) / k + (x0 + x1) / 2, (H / 2 - y) / k + (y0 + y1) / 2); dot.style.transform = `translate(${a.toFixed(1)}px, ${b.toFixed(1)}px)`; }
    past.forEach((e, i) => { const v = i < part ? ways[i].d : i > part ? '' : p.upto(l); if (e.dataset.d !== v) { e.dataset.d = v; for (const c of e.children) c.setAttribute('d', v); } });
  }, { mates, passers, ids: near.filter((x) => x.id && framed(x)).map((x) => x.id) });
}

// 台鐵的站有地址，取縣市與鄉鎮市區；別的系統沒有就不寫
async function loadTowns() {
  const info = await get('data/tra_station_info.json');
  return (name) => {
    const bare = name.replace(/\s*[（(].*$/, ''), { address = '' } = info[bare] ?? info[bare.replace(/臺/g, '台')] ?? info[bare.replace(/台/g, '臺')] ?? {};
    return /^\d*(..[縣市])\s*(.[鎮市]區|.{1,3}?[鄉鎮市區])/.exec(address)?.slice(1) ?? null;
  };
}

// 這班車叫什麼：[小標籤, 主要的字, 系統名後面補的]。沒有照班表開的沒有車次，自由駕駛就寫車款
function naming({ config, run, vehicle }, { system, line }) {
  if (config.mode === 'lesson') return ['', t(`lesson.${config.lessonId}.t`)];
  if (config.daily) return config.daily.id === 'weekly' ? [t('mission.weekly.t'), t(`week.t.${config.daily.kind}`)] : ['', t('mission.daily.t')];
  if (config.missionId) return [t('menu.mission'), t(`mission.${config.missionId}.t`)];
  if (!run.serviceId) return ['', nameBits(vehicle), t(run.untimed ? 'desk.untimed' : 'desk.free')];
  return [run.type?.[0] === system ? '' : pickText(run.type), run.no ? t('desk.no', { n: run.no }) : t('menu.to', { name: stationName(config.service.to) }), run.no ? '' : lineName(line)];
}
const place = (el, name) => { if (el.textContent !== stationName(name)) el.replaceChildren(...unsplit(name)); };
const skyOf = ({ rain = 0, fog = 0, cloud = 0 }) => t(rain > 0.03 ? 'weather.rain' : fog > 0.35 ? 'weather.fog' : cloud > 0.8 ? 'weather.overcast' : cloud > 0.35 ? 'desk.cloudy' : 'weather.clear');

function build(host, dirs, trip) {
  const { run, lines, vehicle, config, weather } = trip, traffic = createTraffic({ run, live: trip.others }), { legs } = run, real = config.assist === 'real';
  const first = dirs.get(lines[0].dirId), [tag, title, more] = naming(trip, first), about = Array.isArray(title) ? [t(`kind.${vehicle.system === 'tsc' ? 'sugar' : vehicle.kind}`), vehicle.cars > 0 && t('menu.cars', { n: vehicle.cars }), vehicle.fictional && t('menu.fictional')].filter(Boolean).join('・') : nameBits(vehicle), route = run.serviceId ? config.service : { from: legs[0].from, to: legs.at(-1).to };
  const make = (tagName, cls, ...kids) => h(tagName, { class: cls }, ...kids);
  const hour = make('b'), second = make('small'), sky = make('span'), line = make('b'), town = make('span', 'dk-town');
  const A = { name: make('b'), far: make('span') }, B = { name: make('b'), far: make('span') }, run1 = make('i', 'dk-run'), strip = make('div', 'dk-strip', make('i', 'dk-rail'), run1), map = make('div', 'dk-map');
  const rows = Array.from({ length: ROWS }, () => { const row = { name: make('b'), time: make('span') }; row.el = make('li', '', row.name, row.time); return row; });
  const list = make('div', 'dk-list', make('span', '', t('desk.next')), make('ol', '', rows.map((r) => r.el)));
  // 自己漆過的列車：原廠色的照片換成前兩節的側面小圖
  const mine = config.mine?.design, coat = mine && (mine.body || mine.pattern || Object.keys(mine.paint ?? {}).length) ? h('canvas', { class: 'dk-coat' }) : null;
  const head = h('button', { type: 'button', class: 'dk-train dh-card' },
    make('span', 'dk-kick', lineName(first.system) + (more ? `・${more}` : '')),
    make('span', 'dk-name', tag && make('em', '', tag), make('b', '', title)), ends(route.from, route.to),
    make('span', 'dk-car', coat ?? picture(vehicle, lines[0].dirId), make('span', '', about)));
  head.style.setProperty('--line-color', first.color);
  run1.innerHTML = ARROW;
  const swatch = make('i', 'dm-tag');
  const el = h('aside', { class: 'dk', 'aria-label': t('desk.title'), lang, 'data-real': real && '1', 'data-lean': real && (vehicle.loco || PILLAR.test(vehicle.id)) && '1' },
    make('div', 'dk-now dh-card', make('span', '', hour, second), !underground(lines[0].dirId) && sky), head,
    h('section', { class: 'dk-where dh-card', 'aria-label': t('desk.where') },
      make('header', '', make('span', '', swatch, line), town),
      make('div', 'dk-pair', make('div', '', A.name, A.far), make('div', '', B.name, B.far)), strip, map, list));
  const fold = (open) => { head.setAttribute('aria-expanded', String(open)); head.title = t(open ? 'desk.hide' : 'desk.show'); };
  fold(store(OPEN) !== '0');
  head.addEventListener('click', () => { const open = head.getAttribute('aria-expanded') !== 'true'; store(OPEN, open ? '1' : '0'); fold(open); redraw(); head.blur(); });
  host.append(el);

  let move = null, drawn = '', ran = '', townOf = null, looked = -1e9, passed = -1e9, seen = '', dead = false, geo = null;
  // 視窗大小變了才重畫；只剩一條縫就整張收掉
  let paint = null;
  if (mine?.body) Promise.all([import('../../rail-3d/own-side.js'), import('../../ride/tra/runtime/three.js')]).then(([x, T]) => { paint = (to) => x.drawSide(T, to, mine, 2); redraw(); }).catch(console.warn);
  else if (coat) import('../../rail-3d/livery-paint.js').then((x) => { paint = x.drawTrain; redraw(); }).catch(console.warn);
  const redraw = () => {
    if (paint && coat.clientWidth) { paint(coat, { ...mine, model: config.mine.modelId }, carsOf(config.mine).slice(0, 2)); paint = null; }   // 收著的時候量不到寬度，展開才畫
    map.classList.remove('none');
    const flat = map.clientHeight < 40, key = flat ? '' : `${map.clientWidth}×${map.clientHeight}`;
    map.classList.toggle('none', flat);
    if (!geo || key === drawn) return;
    drawn = key;
    move = flat ? null : drawMap(map, geo);
    if (move) { traffic.add(move.ids); passed = -1e9; }
  };
  const watch = new ResizeObserver(redraw);
  watch.observe(el); watch.observe(map);
  loadRoute(run, lines, dirs).then((x) => { if (!dead) { geo = x; redraw(); } }).catch((e) => { console.warn(e); map.hidden = true; });
  if (lines.some((x) => /^tra-/.test(x.dirId))) loadTowns().then((x) => { townOf = x; seen = ''; }).catch(console.warn);

  const far = (m) => (real ? `${Math.max(0.1, Math.round(m / 100) / 10).toFixed(1)} km` : m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`);
  function townText(leg, at) {
    const [a, b] = [leg.from, leg.to].map((n) => townOf?.(n)), here = at === 'to' ? b : a, name = (x) => t(`county.${x}`), full = (x) => name(x[0]) + (lang === 'zh-TW' ? x[1] : '');
    if (!a || !b) return at && here ? full(here) : '';
    return at || (a[0] === b[0] && a[1] === b[1]) ? full(here) : a[0] === b[0] ? name(a[0]) : t('desk.span', { a: name(a[0]), b: name(b[0]) });
  }

  // 其他列車：這趟開的線跟號誌、窗外看到的同一份。換線的車在交界兩邊都會出現，留還在動的那一邊
  function others(k, t) {
    const all = new Map();
    lines.forEach(({ dirId, blocks }, part) => {
      for (const x of part === k ? blocks.trains() : blocks.elsewhere(t)) if (all.get(x.id)?.standing ?? true) all.set(x.id, { part, s: dirs.get(dirId).stations[0].s + x.head, way: x.way, standing: x.standing });
    });
    return all;
  }
  // 別條線的：即時位置沒有班次可對；自己這班車與上面畫過的不再畫一次
  function around(t, drawn) {
    const all = new Map();
    for (const x of traffic.at(t)) if (x.id === undefined) all.set(x, x); else if (x.id !== run.serviceId && !drawn.has(x.id) && (all.get(x.id)?.standing ?? true)) all.set(x.id, x);
    return [...all.values()];
  }

  return {
    update(snap) {
      const { index } = snap.leg, leg = legs[index], k = lines.findIndex((x) => index <= x.last), { stations } = dirs.get(lines[k].dirId), { span } = snap.leg;
      const left = Math.min(span, Math.max(0, snap.toStop)), board = /opening|dwell|closing|finished/.test(snap.phase) && snap.toStop < 150;
      const at = board ? 'to' : span - left < 5 && Math.abs(snap.v) < 0.3 ? 'from' : '';
      // 實車不給精準距離：位置只到一百公尺一格
      const rest = at === 'to' ? 0 : at === 'from' ? span : real ? Math.min(span, Math.max(100, Math.round(left / 100) * 100)) : left;
      move?.(k, stations[0].s + snap.m + snap.toStop - rest);
      const to = `${(100 * (1 - rest / span)).toFixed(1)}%`;
      if (to !== ran) strip.style.setProperty('--at', ran = to);

      const now = performance.now();
      if (now - looked < 200) return;
      looked = now;
      const mates = others(k, snap.t);
      move?.mates([...mates.values()]);
      if (move && now - passed > 1000) { passed = now; move.passers(around(snap.t, mates), traffic.paths); }
      const [hm, s] = clock(snap.t);
      text(hour, hm); text(second, s); text(sky, skyOf(weather() ?? {}));
      text(A.far, at === 'from' ? t('desk.at') : far(span - rest)); text(B.far, at === 'to' ? t('desk.at') : far(rest));
      const key = `${index}/${at}`;
      if (key !== seen) {
        seen = key;
        const part = dirs.get(lines[k].dirId);
        swatch.style.setProperty('--line-color', part.color);
        el.style.setProperty('--line-color', part.color);
        text(line, lineName(part.line)); text(town, townText(leg, at));
        place(A.name, leg.from); place(B.name, leg.to);
        A.name.parentNode.dataset.on = at === 'from'; B.name.parentNode.dataset.on = at === 'to'; strip.dataset.at = at;
      }
      const next = legs.slice(index + (at === 'to')).filter((l) => l.stops);   // 自由駕駛的時刻會順延，每次照最新的寫
      rows.forEach((r, i) => { r.el.hidden = !next[i]; if (next[i]) { text(r.name, stationName(next[i].to)); text(r.time, run.untimed ? '' : clock(next[i].arr)[0]); } });
      list.hidden = !next.length;
    },
    destroy() { dead = true; watch.disconnect(); el.remove(); },
  };
}

/** run、lines、vehicle、config 是這趟的設定；others 是現在在線上跑的其他列車（core/live.js）；weather() 回傳車窗現在畫的天氣 { rain, fog, cloud } */
export function createDesk(host, trip) {
  const wide = matchMedia(WIDE);
  let view = null, turn = 0;
  async function sync() {
    const mine = ++turn;
    view?.destroy();
    view = null;
    if (!wide.matches) return;
    const list = await loadLines().catch(console.warn);
    if (list && mine === turn) view = build(host, new Map(list.flatMap((x) => x.dirs.map((dir) => [dir.id, dir]))), trip);
  }
  wide.addEventListener('change', sync);
  sync();
  return { update(snap) { view?.update(snap); }, destroy() { wide.removeEventListener('change', sync); turn++; view?.destroy(); view = null; } };
}
