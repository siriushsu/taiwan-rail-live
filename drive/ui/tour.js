// 「這是什麼」：車停住，畫面上的東西一個一個框起來，點哪個就說那個做什麼
import { t, lang } from '../i18n/index.js';
import { h } from './menu.js';
import { onBack } from '../core/app.js';

const has = (key) => t(key) !== key;
// [畫面上的元素, 說明的代號]
const HUD = [['.dh-plate', 'plate'], ['.dh-signal', 'signal'], ['.dh-strip', 'strip'], ['.dh-speed', 'speed'], ['.dh-alert', 'alert'], ['.sc', 'ruler'], ['.dg-sign', 'sign'], ['.ds-coach .coach', 'coach'], ['.mr', 'mirror'], ['.cb', 'cabin'], ['.mu-btn', 'music']];
// 駕駛台上綁著算式的件，照刻的字認
const ENGRAVED = { 緊急: 'emergency', 牽引: 'power', 出力: 'power', 油門: 'power', 超速: 'overspeed', 直結: 'gear', 變速: 'gear', 液變: 'gear', 中立: 'gear', 喇叭: 'horn', 鍋爐: 'boiler', 汽室: 'chest', 轉速: 'rpm', 水溫: 'temp', 油壓: 'oil', 負載: 'amps', 電流: 'amps', 逆轉機: 'cutoff', 電壓: 'volts', 主斷: 'mains', 電源: 'mains' };
const SAME = { overspeed: 'warn', clear: 'signal', caution: 'signal', stop: 'signal', forward: 'way', reverse: 'way', neutral: 'cut', digits: 'speed', high: 'lights' };
const OVER = /^(sign|ruler|coach|mirror|cabin)$/;   // 會擋在駕駛台前面的

const area = ({ w, h: high }) => Math.max(0, w) * Math.max(0, high);
// 框 b 被 f 擋到：只留沒擋到的最大一塊
function cut(b, f) {
  const right = b.x + b.w, bottom = b.y + b.h;
  if (b.x >= f.right || right <= f.left || b.y >= f.bottom || bottom <= f.top) return b;
  return [{ ...b, h: f.top - b.y }, { ...b, y: f.bottom, h: bottom - f.bottom }, { ...b, w: f.left - b.x }, { ...b, x: f.right, w: right - f.right }].sort((p, q) => area(q) - area(p))[0];
}

/** 畫面上現在有哪些東西：[{ id, name 叫什麼, about 做什麼, mark 上面刻的字, box }] */
function collect({ controls, cab, frame, real, pedals, opens }) {
  const list = [], signs = [], fixed = [], W = innerWidth, H = innerHeight, { power, brake } = controls.names?.() ?? {};
  const add = (id, name, about, box, mark) => {
    const x = Math.max(2, box.left), y = Math.max(2, box.top), w = Math.min(W - 2, box.right) - x, high = Math.min(H - 2, box.bottom) - y;
    if (w > 8 && high > 8) list.push({ id, name, about, mark, box: { x, y, w, h: high } });
  };
  const seen = (el) => el.checkVisibility({ visibilityProperty: true });
  const lever = (id, name, zero, box) => add(`lever.${id}`, name, t(`tour.lever.${id}`, { zero, brake: brake?.name, power: power?.name }), box);
  const now = document.querySelector('.dh-now'), fast = !!now && seen(now);   // 右上角有沒有車速：實車看駕駛台時會收掉
  for (const [at, id] of HUD) {
    const el = document.querySelector(at);
    if (!el || !seen(el)) continue;
    const word = id === 'sign' && el.dataset.empty === '1' ? 'tips' : id === 'speed' && !fast ? 'limit' : id;
    const box = el.getBoundingClientRect();
    if (OVER.test(id)) signs.push(box);
    add(id, t(word === 'limit' ? 'tour.cab.limit' : `tour.${word}`), t(`tour.${word}.d`), box);
  }
  for (const el of document.querySelectorAll('#controls :is(.dc-lever, .dc-gauge, .dc-pedal, .dc-btn, .ds-buttons button)')) {
    if (!seen(el)) continue;
    const { lever: id, pedal, act } = el.dataset, box = el.getBoundingClientRect(), words = el.querySelector('span')?.textContent ?? el.textContent.trim(), hide = act === 'levers' && document.documentElement.dataset.levers === 'big';
    fixed.push(box);
    if (id) lever(id, controls.lever(id)?.name ?? words, controls.lever(id)?.zero, box);
    else if (pedal) add(`pedal.${pedal}`, t(`pedal.${pedal}`), t(`tour.pedal.${pedal}`), box);
    else if (has(`tour.act.${act}`)) add(`act.${act}`, el.closest('.ds-buttons') ? t(`main.${act}`) : words, t(`tour.act.${act}${hide ? '.hide' : ''}`), box);
  }
  // 3D 駕駛台：被儀表或把手蓋住的不框；同一種只留最大的那一個
  const { left, top } = frame.getBoundingClientRect(), found = new Map();
  for (const { kind, bind, text, x, y, r } of cab?.parts?.() ?? []) {
    if (document.elementFromPoint(left + x, top + y) !== frame) continue;
    const size = Math.max(r + 4, 13), box = { left: left + x - size, right: left + x + size, top: top + y - size, bottom: top + y + size };
    if (kind === 'grip') {
      const l = controls.lever(bind);
      if (l) lever(l.id, l.name, l.zero, box); else if (has(`tour.grip.${bind}`)) add(`grip.${bind}`, t(`tour.grip.${bind}`), t('tour.grip.d'), box);
      continue;
    }
    const key = bind.split('/').filter(Boolean).map((k) => SAME[k] ?? k), ids = key.length && key.every((k) => has(`tour.cab.${k}`)) ? key : [ENGRAVED[text] ?? (kind === 'screen' ? 'screen' : kind === 'key' && text ? 'idle' : null)];
    if (!ids[0]) continue;
    const id = `${kind}.${ids[0] === 'idle' ? text : ids.join('.')}`, was = found.get(id);
    if (was && was.r >= r) continue;
    const ways = (k) => [pedals && 'auto', !real && 'easy', k === 'door' && opens === 'guard' && 'guard', k === 'speed' && !fast && 'only', 'd'].filter(Boolean);
    const say = (k) => t(ways(k).map((x) => `tour.cab.${k}.${x}`).find(has));
    found.set(id, { r, item: [id, ids.map((k) => t(`tour.cab.${k}`)).join(t('tour.and')), ids.map(say).join('\n'), box, text] });
  }
  const from = list.length;
  for (const { item } of found.values()) add(...item);
  // 被指示牌擋到的件：平常只框露出來的那一截，說到它的時候牌子先收起來
  for (const it of list.slice(from)) {
    const box = fixed.reduce(cut, it.box);
    if (area(box) > 200) it.box = box;
    const peek = signs.reduce(cut, it.box);
    it.peek = area(peek) > area(it.box) / 3 ? peek : null;
  }
  return list;
}

/**
 * 打開說明，關掉才結束。controls：createControls()；cab：駕駛室的 DriveCab，沒有就只說螢幕上的；frame：車窗；real：實車的操作；pedals：踏板的操作；opens：'guard' 是車門由車長開關；rare：這台車有時才會出現的鈕 [代號, 名字]
 */
export function openTour({ controls, cab, frame, real, pedals, opens, rare = [] }) {
  return new Promise((resolve) => {
    let list = [], at = -1, listing = false;
    const name = h('b'), mark = h('i'), about = h('p', { role: 'status' }), count = h('span', { class: 'tw-count' }), more = h('ul', { hidden: true }, rare.map(([id, label]) => h('li', null, h('b', null, label), h('span', null, t(`tour.act.${id}`)))));
    const act = (cls, text, on) => h('button', { type: 'button', class: cls, onclick: on }, text);
    const prev = act('dm-back', t('tour.prev'), () => go(at < 0 ? list.length - 1 : at - 1)), next = act('dm-back', t('tour.next'), () => go(at + 1)), list2 = act('tw-rare', t('tour.rare'), () => { listing = !listing; draw(); });
    const card = h('section', { class: 'tw-card' }, h('header', null, name, mark, count), about, more, rare.length > 0 && list2, h('footer', null, prev, next, act('dm-go', t('tour.close'), () => close())));
    const spots = h('div', { class: 'tw-spots' }), el = document.body.appendChild(h('div', { class: 'tw', lang, role: 'dialog', 'aria-modal': 'true', 'aria-label': t('tour.title') }, spots, card));
    const root = document.documentElement;
    root.classList.add('touring');

    function draw() {
      const it = listing ? null : list[at], open = !!it && it.peek !== undefined && it.peek !== it.box;
      root.classList.toggle('touring-cab', open);
      [...spots.children].forEach((b, k) => {
        const { id, box, peek = box } = list[k], now = open ? !OVER.test(id) && box : peek;
        list[k].now = now;                                 // 現在畫出來的框，沒畫就是空的
        b.hidden = !now;
        if (now) Object.assign(b.style, { left: `${now.x}px`, top: `${now.y}px`, width: `${now.w}px`, height: `${now.h}px` });
        b.setAttribute('aria-pressed', String(k === at && !listing));
      });
      name.textContent = listing ? t('tour.rare') : it?.name ?? t('tour.title');
      mark.textContent = it?.mark && it.mark !== it.name ? t('tour.mark', { text: it.mark }) : '';
      count.textContent = it ? `${at + 1}／${list.length}` : '';
      about.textContent = listing ? '' : it?.about ?? t('tour.start');
      about.hidden = listing;
      more.hidden = !listing;
      list2.textContent = t(listing ? 'tour.back' : 'tour.rare');
      // 卡片站到另一半，不蓋住正在說的那個。橫拿時一半還放不下，就往旁邊讓；左右都還會蓋到，就縮窄、站到空得多的那一邊
      const box = (open ? null : it?.peek) ?? it?.box, high = box && box.y + box.h / 2 > innerHeight / 2 ? 'top' : 'bottom', size = box ? area(box) : 0;
      const put = ([side, width = '']) => {
        Object.assign(card.dataset, { at: high, side });
        card.style.width = width;
        const c = card.getBoundingClientRect();
        return box ? Math.max(0, Math.min(c.right, box.x + box.w) - Math.max(c.left, box.x)) * Math.max(0, Math.min(c.bottom, box.y + box.h) - Math.max(c.top, box.y)) : 0;
      };
      const ways = [[''], ['left'], ['right']], before = box ? box.x : 0, after = box ? innerWidth - box.x - box.w : 0;
      if (Math.max(before, after) > 250) ways.push(before > after ? ['left', `calc(${Math.round(before) - 8}px - max(10px, var(--sa-l)))`] : ['right', `calc(${Math.round(after) - 8}px - max(10px, var(--sa-r)))`]);
      put(ways.map((way) => [put(way), way]).reduce((p, q) => (q[0] < p[0] - size / 10 ? q : p))[1]);
    }
    function go(k) { listing = false; at = list.length ? (k + list.length) % list.length : -1; draw(); }
    function scan() {
      const was = list[at]?.id;
      el.hidden = true;                                    // 量的時候自己不能擋在前面
      root.classList.remove('touring-cab');
      list = collect({ controls, cab, frame, real, pedals, opens });
      el.hidden = false;
      spots.replaceChildren(...list.map(({ name: label }) => h('button', { type: 'button', 'aria-label': label })));
      at = list.findIndex((x) => x.id === was);
      draw();
    }
    // 小的燈很難點準：點到誰的框裡就是誰，疊在一起選小的；都沒點到就找最近的
    spots.onclick = (e) => {
      const own = [...spots.children].indexOf(e.target);
      if (!e.detail) return go(own);
      const near = list.map(({ now: b }, k) => b && ({ k, size: b.w * b.h, far: Math.hypot(Math.max(b.x - e.clientX, 0, e.clientX - b.x - b.w), Math.max(b.y - e.clientY, 0, e.clientY - b.y - b.h)) })).filter((x) => x && x.far < 24).sort((a, b) => a.far - b.far || a.size - b.size)[0];
      if (near) go(near.k);
    };
    const key = (e) => {
      const f = { Escape: close, ArrowRight: () => go(at + 1), ArrowDown: () => go(at + 1), ArrowLeft: () => prev.click(), ArrowUp: () => prev.click() }[e.key];
      if (f) { e.preventDefault(); f(); }
      if (f || !/^(Tab|Enter| )$/.test(e.key)) e.stopPropagation();
    };
    const off = onBack(close);
    function close() { off(); removeEventListener('resize', scan); removeEventListener('keydown', key, true); root.classList.remove('touring', 'touring-cab'); el.remove(); resolve(); }
    addEventListener('resize', scan);
    addEventListener('keydown', key, true);
    scan();
    next.focus({ preventScroll: true });
  });
}
