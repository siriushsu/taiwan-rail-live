import { t, lang, pickText, stationName } from '../i18n/index.js';
import dict from '../i18n/hud.js';
import { SIGNS, store } from './controls.js';
import { write } from './dom.js';
import { isSleigh } from './sleigh.js';
import { createAhead } from '../core/ahead.js';
import { pacing } from '../core/pace.js';
import { passedSignal } from '../core/signals.js';

const AHEAD = 2000, STOP_ZONE = 150, FINE = 10;

const has = (key) => key in dict;
const nameOf = (x) => {
  const n = x?.name ?? x;
  return typeof n === 'string' ? stationName(n) : Array.isArray(n) ? pickText(n) : '';
};
const levelOf = (a) => /easy|relax|light|輕鬆/i.test(a) ? 'easy' : a === 'own' ? 'own' : /real|pro|expert|實車/i.test(a) ? 'real' : 'standard';
function aspectOf(a) {
  const s = String(a ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (/^(green|clear|proceed|g)$/.test(s)) return 'green';
  if (/yellowgreen|reduce|yg/.test(s)) return 'yellowgreen';
  if (/double|yy|yellowyellow/.test(s)) return 'double';
  if (/yellow|caution|approach|^y$/.test(s)) return 'yellow';
  if (/red|stop|danger|^r$/.test(s)) return 'red';
  return '';
}
const dayText = (date) => new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
const fmtDist = (d) => d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d / 10) * 10} m`;
const fmtStop = (d) => {
  const a = Math.abs(d);
  if (a < FINE) return [String(Math.round(a * 100)), t('hud.cm')];
  if (a < 1000) return [String(Math.round(a)), 'm'];
  return [(a / 1000).toFixed(2), 'km'];
};
// 停車差多少，開車中與成績頁都用這個寫法
export const fmtOff = (m) => (m < 1 ? t('guide.cm', { n: Math.round(m * 100) }) : t('guide.m', { n: m.toFixed(1) }));
export const fmtTol = (m) => (m < 1 ? t('guide.cm', { n: Math.round(m * 100) }) : t('guide.m', { n: +m.toFixed(1) }));
/** 大約幾分：不到五分鐘的取到十秒，再長的取到分 */
export const roughly = (s) => fmtSpan(s < 295 ? Math.round(s / 10) * 10 : Math.round(s / 60) * 60);
export const fmtSpan = (s) => s < 60 ? t('hud.sec', { s }) : t(s % 60 ? 'why.min' : 'why.mins', { m: Math.floor(s / 60), s: s % 60 });   // 不寫 8:08，會看成幾點幾分
const fmtClock = (sec) => {
  if (!Number.isFinite(sec)) return '';
  const s = ((Math.round(sec) % 86400) + 86400) % 86400;
  return [s / 3600, s / 60 % 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
};

// 只在值改變時碰 DOM
const last = new WeakMap();
function put(el, key, val) {
  let m = last.get(el);
  if (!m) last.set(el, m = {});
  if (m[key] === val) return;
  m[key] = val;
  if (key === 'text') {
    write(el, val);
    if (el.hasAttribute('data-none') !== (val === '')) el.toggleAttribute('data-none', val === '');   // 樣式用它看有沒有字：寫成 :has(:empty) 的話，每換一個數字整頁都要重算
  }
  else if (key === 'hidden') el.toggleAttribute('hidden', val);
  else el.setAttribute(key, val);
}
const text = (el, v) => put(el, 'text', v);
const widthOf = (s) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.58), 0), LONG = 9;   // 幾個全形字寬；超過這麼長，窄的儀表欄一行放不下
const show = (el, v) => put(el, 'hidden', !v);

const TEMPLATE = `
<div class="dh-left">
  <section class="dh-card dh-plate">
    <span class="dh-kicker" data-k="kicker"></span><b class="dh-clock" data-k="clock"></b>
    <div class="dh-station" data-k="station"></div>
    <div class="dh-row"><div class="dh-dist"><b data-k="dist" data-none></b><i data-k="distUnit"></i></div><span class="dh-late" data-k="late"></span></div>
  </section>
  <div class="dh-card dh-signal" data-k="signal"><span class="dh-lamp" aria-hidden="true"><i></i><i></i></span><span><b data-k="sigText"></b><small data-k="sigMeta"></small></span></div>
  <div class="dh-card dh-greet" data-k="greet"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12.5L4.7 9.2a1.5 1.5 0 0 1 2.1-2.1l4 4-5-6.5a1.5 1.5 0 0 1 2.3-1.9l5 6.3-3.6-6a1.5 1.5 0 0 1 2.6-1.5l4.4 7.3.3-3a1.5 1.5 0 0 1 3 .2l-.5 6.7a7 7 0 0 1-12 4.5zM3 15.5a8 8 0 0 0 4 5.5M2 3.5a6 6 0 0 1 2-2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><b data-k="greetText"></b></div>
  <div role="group" class="dh-card dh-strip" data-k="strip"><button type="button" class="dh-title" data-k="ahead"></button></div>
</div>
<section class="dh-card dh-speed" data-k="speedCard">
  <div class="dh-now"><b data-k="speed">0</b><i>km/h</i></div>
  <div class="dh-limit" data-k="limitBox"><b data-k="limit"></b></div>
  <div class="dh-sub"><span class="dh-over" data-k="over" data-none></span><span data-k="nextLimit" data-none></span></div>
</section>
<div class="dh-alert" data-k="alert" role="alert"><b data-k="alertHead"></b><span data-k="alertWhy"></span></div>`;

// 前方那一列的圖。速限直接畫成速限牌、號誌畫成燈，不在這裡
const line = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const PICTURES = {
  turn: line('M5 20L19 13L5 6M5 6h4M5 6v4'),
  up: line('M3 19h18V7zM8 9l4-4M12 5v4M12 5H8'), down: line('M21 19H3V7zM13 5l4 4M17 9V5M17 9h-4'),
  tunnel: line('M3 20V12a9 9 0 0 1 18 0v8zM8.5 20v-7a3.5 3.5 0 0 1 7 0v7'), crossing: line('M4 5l16 13M20 5L4 18'),
  notice: line('M12 4v10M12 19h.01M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0'),
  neutral: line('M13 3L7 13h4l-1 8 7-11h-4zM3 4l18 16'), train: line('M6 4h12a1 1 0 0 1 1 1v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a1 1 0 0 1 1-1zM5 11h14M8.5 14.5h.01M15.5 14.5h.01M8 18l-2 3M16 18l2 3'),
};
const LAMPS = '<i></i><i></i>', IN = 20;

// 指示牌已經叫他為這個速限煞車：差不到一公里也還要減
const due = (x, { safety }) => safety.targetKind === 'curve' && safety.brakeIn !== null && safety.brakeIn < 8 && Math.abs(safety.targetKmh - x.kmh) < 1;

/** 接下來會遇到的幾件事，由近到遠。收著只看得到第一件。about：每一列的說明 */
function createNext(host, next, about) {
  const rows = Array.from({ length: 4 }, () => {
    const row = Object.assign(document.createElement('button'), { type: 'button' }), parts = ['icon', 'name', 'dist', 'act'].map((cls) => { const e = document.createElement(cls === 'icon' ? 'span' : cls === 'name' ? 'b' : 'small'); e.className = `dh-n-${cls}`; return e; });
    row.className = 'dh-next';
    row.append(...parts);
    host.append(row);
    return { row, icon: parts[0], name: parts[1], dist: parts[2], act: parts[3] };
  });
  // 要做什麼：跟現在的車速比，已經夠慢就不叫他煞
  const todo = (x, snap, kmh) => {
    if (x.kind === 'notice') return t(`ahead.do.notice.${x.notice.kind}`, { k: x.notice.kmh });
    if (x.kind === 'slower') return kmh > x.kmh + 1 || due(x, snap) ? t('ahead.do.slow') : t('ahead.do.fine');
    if (x.kind === 'yellow') return t('ahead.do.yellow', { k: x.kmh });
    if (x.kind === 'tunnel') return x.dist < IN ? '' : t('ahead.do.tunnel', { d: fmtDist(x.long) });
    if (x.kind === 'crossing') return t(x.whistle ? 'ahead.do.crossing' : 'ahead.do.over');
    if (x.kind === 'neutral') return t(/^(standard|real)$/.test(snap.assist) ? 'ahead.do.neutral' : 'ahead.do.roll');
    if (x.kind === 'faster' && pacing(snap).paced) return t('ahead.do.easy');   // 照時刻表不必開更快
    return t(`ahead.do.${x.kind}`);
  };
  return (snap, most) => {
    const list = next(snap).slice(0, most), kmh = Math.abs(snap.v) * 3.6;
    rows.forEach(({ row, icon, name, dist, act }, i) => {
      const x = list[i];
      show(row, !!x);
      if (!x) return;
      const sign = /slower|faster/.test(x.kind), lamp = /red|yellow/.test(x.kind), n = sign ? String(Math.round(x.kmh)) : '';
      put(row, 'data-kind', x.kind);
      put(icon, 'data-n', n.length);
      const pic = n || x.kind;
      if (icon.dataset.pic !== pic) { icon.dataset.pic = pic; if (sign) icon.textContent = n; else icon.innerHTML = lamp ? LAMPS : PICTURES[x.kind]; }
      const into = x.kind === 'tunnel' && x.dist < IN;       // 車頭到洞口了，不寫「0 m」
      const label = x.name ?? t(into ? 'ahead.into' : `ahead.${x.bend ? 'bend' : x.notice?.slow ? 'works' : x.kind}`);
      text(name, label);
      name.toggleAttribute('data-long', widthOf(label) > LONG);
      text(dist, x.notice && !x.dist ? t('ahead.here') : into ? '' : fmtDist(Math.max(0, x.dist)));
      text(act, todo(x, snap, kmh));
    });
    about.update(rows, list, snap);
    return list.length;
  };
}

/* ---- 清單每一件的說明 ---- */

/** 這一件是什麼、該怎麼開：[標題, 是什麼, 現在要做什麼]。數字都從線路資料與這趟的設定算 */
function createWords({ track, vehicle, tolerance, pedals, notices }) {
  // 整段坡平均幾‰，從坡頭量到變平的地方
  const steep = (m) => { const at = (x) => track.grade(x, x + 50), way = Math.sign(at(m)); let end = m + 300; while (end < m + 5000 && at(end) * way >= 10) end += 50; return Math.round(Math.abs(track.grade(m, end))); };
  return (x, snap) => {
    if (x.notice?.slow) { const { by, days, kmh, why, k } = x.notice; return [t('ahead.works'), t('about.planned', { by: t(`by.${by}`), days: [...new Set(days)].map(dayText).join(lang === 'en' ? ' – ' : '～'), k: kmh, why: t(`slow.${why}`) }) + t(k ? 'about.planned.k' : 'about.planned.at', k && { a: k[0], b: k[1] }), t('about.notice.slow', { k: kmh })]; }
    if (x.notice) return [t('ahead.notice'), t('about.notice', { text: x.notice.text }), t(`about.notice.${x.notice.kind}`, { k: x.notice.kmh })];
    const { kind, name } = x, k = Math.round(x.kmh), sign = kind === 'slower' ? track.limits.findLast((s) => s.m <= x.m + 1) : null;
    const topic = !sign ? kind : x.kmh < Math.min(sign.kmh, vehicle.vmaxKmh) ? notices.some((n) => n.kind === 'slow' && x.m >= n.from - 1 && x.m < n.to) ? 'official' : 'works' : x.bend ? 'bend' : kind;
    const g = /up|down/.test(kind) ? steep(x.m) : 0, red = kind === 'red' && snap.signals.find((s) => s.m === x.m);
    const why = red && has(`about.why.${red.why}`) ? t(`about.why.${red.why}`, { n: red.wait }) : '';
    const vars = { k, g, r: Math.round(sign?.radius), l: Math.round(vehicle.lengthM), d: x.long < 950 ? t('why.m', { n: Math.round(x.long / 10) * 10 }) : t('why.km', { n: (x.long / 1000).toFixed(1) }), why, tol: fmtTol(snap.tolerance ?? tolerance), n: STOP_ZONE };
    const value = /slower|faster|yellow/.test(kind) ? `${t('hud.limit')} ${k}` : g ? `${g}‰` : kind === 'tunnel' ? fmtDist(x.long) : name ? t(kind === 'turn' ? 'ahead.turn' : `ahead.do.${kind}`) : '';
    const slow = kind === 'slower' ? 'slow' : kind, fine = (slow === 'slow' || kind === 'yellow' && !pedals) && Math.abs(snap.v) * 3.6 <= x.kmh + 1 && !due(x, snap);   // 跟清單上「現在不用減速」同一個界線
    const act = [fine ? 'about.fine' : `about.${slow}.${pedals || kind === 'crossing' && !x.whistle ? 'own' : 'std'}`, `about.${slow}.do`].find(has);
    return [[name ?? t(`ahead.${x.bend ? 'bend' : kind}`), value].filter(Boolean).join('・'), t(`about.${topic}`, vars).trim(), t(act, vars)];
  };
}

const SOLID = '.dh-card:not(.dh-about), .dh-alert, .sc, .mr, .ds-coach, .ds-table, #controls :is(button, .dc-lever, .dc-mini, .dg-sign, .dg-note)';   // 說明卡要讓開的東西

/** 滑鼠移到、Tab 到就出說明，觸控點一下出、再點或點別處收。認的是那件事，不是第幾列：列往上遞補就跟著走，那件過了就收 */
function createAbout(root, strip, words, open, toggle) {
  const card = Object.assign(document.createElement('div'), { id: 'dh-about', className: 'dh-card dh-about', hidden: true }), parts = ['b', 'span', 'em'].map((tag) => card.appendChild(document.createElement(tag)));
  card.setAttribute('role', 'tooltip');
  root.append(card);
  let rows = [], list = [], id = null, by = '', snap = null, laid = '', since = 0, type = '', from = null, done = -Infinity, spot = '';   // by：怎麼打開的，mouse key tap

  function close() {
    if (id === null) return;
    id = null; laid = '';
    show(card, false);
    for (const { row } of rows) row.removeAttribute('aria-describedby');
  }
  function openAt(i, how) {
    if (!list[i]) return;
    by = how;
    if (list[i].id === id) return;
    id = list[i].id;
    draw();
  }
  // 清單右邊放得下就放右邊，不然放下面；碰到別的東西就往下讓。都放不下就換小一號的字再試
  function place(row) {
    const s = strip.getBoundingClientRect(), r = row.getBoundingClientRect(), W = innerWidth - (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sa-r')) || 0), H = innerHeight, mid = (s.left + s.right) / 2, solid = [...document.querySelectorAll(SOLID)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.getBoundingClientRect()).filter((b) => b.width);
    // 手機橫拿，下面很矮：往左右伸到旁邊的東西為止
    const side = solid.filter((b) => b.top < s.bottom + 90 && b.bottom > s.bottom && (b.left > mid || b.right < mid)).map((b) => Math.max(b.left - mid, mid - b.right));
    const under = H < 540 ? Math.max(s.width, 2 * Math.min(260, ...side) - 16) : s.width;
    for (const tight of [false, true]) for (const [x, top, wide] of [[s.right + 8, r.top - 5, Math.min(300, W - s.right - 16)], [mid - under / 2, s.bottom + (tight ? 4 : 6), under]]) {
      if (wide < 220) continue;
      card.toggleAttribute('data-tight', tight);
      card.style.width = `${wide}px`;
      const h = card.offsetHeight;
      let y = top;
      for (let b, n = 0; n < 9 && (b = solid.find((b) => x < b.right + 4 && x + wide > b.left - 4 && y < b.bottom + 4 && y + h > b.top - 2)); n++) y = b.bottom + 6;
      const fits = y + h <= H - 8;
      card.style.left = `${x}px`;
      card.style.top = `${fits ? y : top}px`;
      if (fits) return;
    }
  }
  function draw() {
    const i = list.findIndex((x) => x.id === id), row = rows[i]?.row;
    if (i < 0 || i > 0 && !open()) return close();
    if (by === 'key' && rows.some((x) => x.row === document.activeElement && x.row !== row)) row.focus({ preventScroll: true });
    const say = words(list[i], snap), now = performance.now(), key = [i, list.length, open(), innerWidth, innerHeight, ...say].join('|');
    if (key === laid && now - since < 500) return;         // 沒變就半秒看一次旁邊的東西有沒有動
    if (key !== laid) {
      parts.forEach((e, k) => text(e, say[k]));
      for (const x of rows) if (x.row === row) x.row.setAttribute('aria-describedby', card.id); else x.row.removeAttribute('aria-describedby');
    }
    laid = key; since = now;
    show(card, true);
    place(row);
  }

  const hit = (e) => rows.findIndex((x) => x.row.contains(e.target));
  function press(e, mouse) {
    if (!open()) { close(); return toggle(true); }         // 收著：先列出來
    if (e.target.closest('.dh-title')) { close(); return toggle(false); }
    const i = hit(e);
    if (i < 0 || mouse) return;                            // 滑鼠移過去就出了，點它不用再做什麼
    if (list[i]?.id === id) close(); else openAt(i, 'tap');
  }
  const on = (el, name, f, how) => { el.addEventListener(name, f, how); return () => el.removeEventListener(name, f, how); };
  on(strip, 'pointermove', (e) => {
    const at = `${e.clientX},${e.clientY}`, still = at === spot;
    spot = at;
    if (e.pointerType !== 'mouse' || still) return;        // 列自己換位置，滑鼠沒動就不換
    if (e.target.closest('.dh-title')) close(); else openAt(hit(e), 'mouse');
  });
  on(strip, 'pointerleave', () => { if (by === 'mouse') close(); });
  on(strip, 'focusin', (e) => { if (hit(e) < 0) close(); else if (e.target.matches(':focus-visible')) openAt(hit(e), 'key'); });
  on(strip, 'focusout', (e) => { if (by !== 'mouse' && !strip.contains(e.relatedTarget)) close(); });
  on(strip, 'mousedown', (e) => e.preventDefault());       // 焦點留在車窗，按鍵照常開車
  // 另一隻手還按著踏板時瀏覽器不給 click，所以觸控自己認
  on(strip, 'pointerdown', (e) => { type = e.pointerType; from = type === 'mouse' ? null : e.target.closest('button'); });
  on(strip, 'pointerup', (e) => { if (from && from.contains(document.elementFromPoint(e.clientX, e.clientY))) { done = e.timeStamp; press(e); } from = null; });
  on(strip, 'click', (e) => { if (e.timeStamp - done > 700) press(e, e.detail > 0 && type === 'mouse'); });
  const away = (e) => { if (by === 'tap' && !strip.contains(e.target)) close(); };
  const offs = [window, ...[...document.querySelectorAll('#en1Ride iframe')].map((f) => f.contentWindow)].map((w) => on(w, 'pointerdown', away, true));
  return {
    close,
    update(r, l, s) { rows = r; list = l; snap = s; if (id !== null) draw(); },
    destroy() { for (const off of offs) try { off(); } catch { /* 車窗已換頁 */ } },
  };
}

// 駕駛台上看不到速限的車
export const BARE = new Set('ck101 ck124 ct250 ct273 dt668 tengyun shay31 tsc346 tschitachi tscdiema tscvictory emu200 r20 r150 s200 s400 dhl100 dl25 dl38 dl39 dl45 val256 shinkansen0 xmas-sleigh'.split(' '));
// met：打過招呼的地方。換線會重開儀表，由外面帶著才會接著數
export function createHud(el, { vehicle = {}, track = null, boards = [], assist = 'standard', tolerance, met = new Set(), notices = [] } = {}) {
  const level = levelOf(assist), pedals = level === 'easy' || level === 'own', listed = level !== 'easy';   // listed：有「前方」的難度。實車關掉提示就收起來
  const root = document.createElement('div');
  root.className = 'drv-hud';
  root.dataset.assist = level;
  root.toggleAttribute('data-bare', BARE.has(vehicle.id));
  root.innerHTML = TEMPLATE;
  if (isSleigh(vehicle.id)) root.querySelector('.dh-greet svg').outerHTML = SIGNS.horn;   // 雪橇數的是送出去的禮物
  el.appendChild(root);
  const q = {}, passed = passedSignal();
  for (const n of root.querySelectorAll('[data-k]')) q[n.dataset.k] = n;
  const about = listed && track && createAbout(root, q.strip, createWords({ track, vehicle, tolerance, pedals, notices }), () => open === '1', unfold);
  const next = about && createNext(q.strip, createAhead({ track, vehicle, whistle: !pedals && boards.some((b) => b.kind === 'whistle'), neutral: boards.filter((b) => b.kind === 'neutral-off'), notices }), about);
  // 收著只寫最近的一件，點一下全部列出來；寬螢幕一開始就列著。玩家換過就記住
  let open = store('drive.ahead') ?? (matchMedia('(min-width: 900px) and (min-height: 720px)').matches ? '1' : '0'), greeting = met.size > 0;
  function unfold(yes) {
    if (yes !== undefined) store('drive.ahead', open = yes ? '1' : '0');
    const first = q.strip.querySelector('.dh-next');
    for (const e of [q.strip, q.ahead]) put(e, 'aria-expanded', String(open === '1'));   // 外層的給樣式認
    if (open === '1') first?.removeAttribute('aria-expanded'); else first?.setAttribute('aria-expanded', 'false');   // 收著的時候，那一列就是展開鈕
  }
  unfold();
  put(q.strip, 'aria-label', t('hud.ahead'));

  put(q.limitBox, 'aria-label', t('hud.limit'));
  text(q.ahead, t('hud.ahead'));

  // 擺在上緣中間的東西由上往下排：「前方」或停站大牌、保安警示、任務卡、短訊息。每一樣實際多高量出來，記成 --m1（第一樣的底）、--m2（加上警示）；
  // 直拿的任務卡與後照鏡也在同一欄：--m3 加上任務卡、--m4 加上後照鏡（或停妥的成績牌）。後照鏡開著的時候整頁記成 data-mr，其他卡片讓開它。
  // 清單列幾件，看它到底下那一樣（橫拿是指示牌，其他是任務卡與把手）還有多高
  const html = document.documentElement, page = html.style, left = root.querySelector('.dh-left'), low = matchMedia('(orientation: landscape) and (max-height: 540px)'), upright = matchMedia('(orientation: portrait) and (max-width: 599px)');
  const stopping = document.getElementsByClassName('sc'), mirrors = document.getElementsByClassName('mr'), folded = document.getElementsByClassName('mr-open'), tickets = document.getElementsByClassName('da');
  let most = 4, grown, floor;
  // 最矮的橫拿，一邊並排兩支把手時會伸到中間：清單停在名牌上面
  const twins = () => { const e = innerHeight < 340 && document.querySelector('.dc-dock > .dc-lever + .dc-lever'); return e ? innerHeight - e.getBoundingClientRect().top : 0; };
  function stack() {
    const tall = (e) => (e?.offsetHeight ? e.offsetHeight + 6 : 0), stop = tall(stopping[0]), mirror = tall(small()) || tall(folded[0]), rows = {};
    rows.m1 = upright.matches ? Math.max(56, stop, tall(q.strip), tall(q.signal)) : Math.max(stop, low.matches ? tall(q.strip) : 0) + (low.matches ? parseFloat(getComputedStyle(html).getPropertyValue('--cb')) || 0 : 0);   // --cb：追回誤點那一條在最上面
    rows.m2 = rows.m1 + tall(q.alert);
    rows.m3 = rows.m2 + (upright.matches ? tall(left.querySelector('.ds-coach')) : 0);
    rows.m4 = upright.matches ? Math.max(rows.m3 + mirror, tall(tickets[0]) + 4) : rows.m3;
    rows.sw = q.strip.offsetWidth;                         // 收起的任務卡排在「前方」右邊，要知道它多寬
    for (const [k, v] of Object.entries(rows)) page.setProperty(`--${k}`, `${v}px`);
    html.dataset.mr = small() ? small().dataset.big ? 'big' : 'small' : mirror ? 'fold' : '';
    const extra = tall(left.querySelector('.cu-bar'));
    if (upright.matches) most = Math.floor((innerHeight - 104 - extra - (left.querySelector('.coach') ? 56 : 0) - (pedals ? 252 : Math.max(200, Math.min(300, innerHeight * .304)) + 141)) / 45);   // 下面是任務卡的標題、指示牌與把手
    else if (low.matches) most = Math.floor((innerHeight - q.strip.offsetTop - Math.max(parseFloat(page.getPropertyValue('--floor')) || 64, twins()) - 41) / 34);
    else most = Math.floor((parseFloat(getComputedStyle(left).maxHeight) - tall(left.firstElementChild) - extra - tall(q.signal) - tall(q.greet) - (left.querySelector('.coach') ? 72 : 0) - 34) / (innerWidth < 980 ? 58 : 44));
    most = Math.max(1, Math.min(4, most));
  }
  const small = () => [...mirrors].find((e) => e.offsetHeight);   // 後照鏡與車廂共用一個位置，同時只有一張
  const watch = new ResizeObserver(stack), watched = new Set();
  function look(...list) { for (const e of list) if (e && !watched.has(e)) { watched.add(e); watch.observe(e); } }   // 大牌、後照鏡、任務卡比儀表晚放上來
  look(root, left.firstElementChild, q.signal, q.greet, q.strip, q.alert);

  function update(snap) {
    look(stopping[0], ...mirrors, folded[0], tickets[0], left.querySelector('.ds-coach'), left.querySelector('.cu-bar'));
    if (grown !== (grown = small()?.dataset.big) | floor !== (floor = page.getPropertyValue('--floor'))) stack();   // 後照鏡放大縮小、指示牌變高變矮
    const toStop = snap.toStop, stops = snap.leg?.stops !== false;
    const still = Math.abs(snap.v) < 0.1;
    const ahead = level === 'real' && !snap.coached ? null : next, landing = ahead && typeof snap.landing === 'number' && toStop > 0 ? snap.landing : null;
    const stopMode = stops && (toStop <= STOP_ZONE || landing !== null) && toStop >= -60 && snap.phase !== 'loading';
    put(root, 'data-mode', stopMode ? 'stop' : 'run');
    put(root, 'data-phase', snap.phase || '');

    // 站名牌
    const board = ['opening', 'dwell', 'closing'].includes(snap.phase), due = board ? snap.due?.dep : snap.due?.arr;
    text(q.kicker, t(!stops ? 'hud.pass' : (board || snap.phase === 'finished') && toStop < STOP_ZONE ? 'hud.here' : 'hud.next'));
    const name = nameOf(snap.leg?.to);
    text(q.station, name);
    const wide = widthOf(name);
    put(q.station, 'style', `--n:${wide.toFixed(1)}`);
    q.station.toggleAttribute('data-long', wide > LONG);
    text(q.clock, !snap.free && !snap.untimed && Number.isFinite(due) ? `${t(board ? 'hud.dep' : 'hud.arr')} ${fmtClock(due)}` : '');
    const past = toStop < 0;
    const off = Math.abs(toStop), [num, unit] = pedals && off < FINE ? [off.toFixed(1), 'm'] : fmtStop(toStop);
    if (level === 'real') {
      // 實車：不給公分尺，只留概略距離
      text(q.dist, toStop > STOP_ZONE ? fmtDist(toStop).split(' ')[0] : '');
      text(q.distUnit, toStop > STOP_ZONE ? fmtDist(toStop).split(' ')[1] : '');
    } else {
      const parked = pedals && (board || (stops && still && off <= (snap.reach ?? 0))) && toStop < STOP_ZONE;   // 踏板的：停好就不再報差幾公分，評語會說
      text(q.dist, parked ? '' : (past && num !== '0.0' ? '−' : '') + num);
      text(q.distUnit, parked ? '' : unit);
    }
    const late = Math.round(snap.late);
    const timed = !snap.free && Number.isFinite(snap.late) && Number.isFinite(snap.due?.arr);
    show(q.late, timed);
    if (timed) {
      const state = Math.abs(late) < 5 ? 'ontime' : late > 0 ? 'late' : 'early';
      text(q.late, state === 'ontime' ? t('hud.onTime') : t(`hud.${state}`, { d: fmtSpan(Math.abs(late)) }));
      put(q.late, 'data-state', state);
      put(q.clock, 'data-state', state);
    }

    // 速度與速限
    const kmh = Math.round(Math.abs(snap.v) * 3.6);
    text(q.speed, String(kmh));
    const limit = snap.limit?.now ?? 0, allow = snap.safety?.allowKmh, held = pedals ? Math.floor((snap.safety?.heldKmh ?? 0) / 5) * 5 : allow, cap = snap.free ? 0 : held > 0 && !(limit < held) ? held : limit;   // 踏板的只在前面有車時壓低，進站前的煞車由指示牌講
    show(q.limitBox, cap > 0);
    text(q.limit, cap > 0 ? String(Math.round(cap)) : '');
    put(q.limit, 'data-n', cap > 0 ? String(Math.round(cap)).length : 0);
    put(q.limitBox, 'data-by', cap < limit ? 'safety' : 'line');
    const over = cap > 0 && kmh > cap + 1;
    put(q.speedCard, 'data-over', over ? '1' : '0');
    text(q.over, over ? t('hud.over') : '');
    const by = { train: 'train', authority: 'train', signal: 'signal', end: 'end', curve: 'slow' }[cap < limit && snap.safety?.heldBy];   // 圓牌比這一段的速限低：說是為了什麼
    const goal = snap.safety?.targetKmh;                    // ATP 螢幕小，要壓到多少在這裡也寫一次
    // 第二行：開著寫前方速限，停著寫車門
    const doors = snap.doors || 'closed', side = /^l/i.test(snap.doorSide) ? 'left' : /^r/i.test(snap.doorSide) ? 'right' : '';
    const nl = snap.limit?.next, idle = still || doors !== 'closed';
    text(q.nextLimit, over ? '' : by && !still ? snap.safety.stale ? t('hud.by.stale') : !pedals && goal > 0 && has(`hud.by.${by}.k`) ? t(`hud.by.${by}.k`, { k: Math.round(goal) }) : t(`hud.by.${by}`) : idle ? t(`hud.doors.${doors}`) + (side && doors !== 'closed' ? ` ${t(`hud.side.${side}`)}` : '') : !ahead && nl && nl.dist <= AHEAD ? t('hud.nextLimit', { k: Math.round(nl.kmh), d: fmtDist(nl.dist) }) : '');

    // 號誌。快停站的時候，停車點後面的先收起來
    const berth = stopMode && ahead;
    const sig = snap.signal, aspect = aspectOf(sig?.aspect);
    show(q.signal, !!sig && !pedals && (level !== 'real' || (!!aspect && aspect !== 'green')) && !(berth && !(sig.dist < toStop)));
    const beyond = passed(snap);                           // 剛通過一架：距離換成下一架的，寫出來才不像數字亂跳
    put(q.signal, 'data-passed', beyond ? '1' : '0');
    if (sig) {
      put(q.signal, 'data-aspect', aspect || 'other');
      text(q.sigText, aspect ? t(`hud.sig.${aspect}`) : `${t('hud.signal')} ${sig.aspect ?? ''}`);
      text(q.sigMeta, still && snap.red?.left > 10 ? t('hud.sig.left', { n: Math.max(1, Math.round(snap.red.left / 60)) }) : beyond ? t('hud.sig.passed', { d: fmtDist(sig.dist) }) : [Number.isFinite(sig.dist) ? fmtDist(sig.dist) : '', sig.kmh > 0 ? `${Math.round(sig.kmh)} km/h` : sig.kind === 'block' ? '' : nameOf(sig.name)].filter(Boolean).join('・'));
    }

    // 保安
    const sf = snap.safety;
    const sys = sf?.system && sf.system !== 'none' ? (has(`hud.sys.${sf.system}`) ? t(`hud.sys.${sf.system}`) : sf.system) : '';
    const pen = sf?.penalty, bend = snap.ride?.level > 0 && snap.ride.kind === 'curve' && (!sf?.warn || /^(overspeed|curve)$/.test(sf.warn)), warn = !pedals && (bend ? 'bend' : sf?.warn);   // 踏板的由指示牌講
    show(q.alert, !!(pen || warn));
    if (pen || warn) {
      put(q.alert, 'data-kind', pen || 'warn');
      const head = t(pen ? `hud.pen.${pen}` : 'hud.warn');
      text(q.alertHead, level === 'real' && pen === 'service' && sys && sf.system !== 'sight' ? t('hud.pen.sys', { pen: head, sys }) : head);   // 保安設備叫什麼，實車才寫
      const why = (warn === 'bend' && !pen ? null : sf.reason) ?? (typeof warn === 'string' ? warn : '');
      text(q.alertWhy, !why ? '' : Array.isArray(why) ? nameOf({ name: why }) : has(`hud.why.${why}`) ? t(`hud.why.${why}`) : t(why));
    }

    // 路上有人可以打招呼才出現
    const had = met.size;
    for (const f of snap.friends ?? []) if (f.state === 'done') met.add(f.id);
    greeting ||= !!snap.friends?.length;
    show(q.greet, greeting && pedals && !berth);
    text(q.greetText, t('hud.greet', { n: met.size }));
    if (met.size > had) q.greet.animate?.([{ transform: 'scale(1.3)' }, { transform: 'none' }], 400);

    // 快停站時清單收起來，停站由大牌講（stopcue.js）；前面沒有要注意的也收
    const coming = ahead && !stopMode ? ahead(snap, most) : 0;
    show(q.strip, coming > 0);
    if (!coming) about?.close?.();
  }

  return {
    update,
    destroy() { watch.disconnect(); about?.destroy?.(); for (const k of ['--m1', '--m2', '--m3', '--m4', '--sw']) page.removeProperty(k); delete html.dataset.mr; root.remove(); },
  };
}
