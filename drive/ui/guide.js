// 指示牌：一句話說現在做什麼，下面一行說為什麼（都可以關）。踏板的（輕鬆、上手）讀 snap.step，要按的那一顆亮起來，
// 快到站時煞車外面有一圈縮進來，貼齊就按。真把手的那塊在 prompt.js，長得一樣。
import { t, lang } from '../i18n/index.js';
import { SIGNS, store } from './controls.js';
import { hide, refill } from './dom.js';
import { JUST } from '../core/pedals.js';

const STAGES = ['board', 'go', 'run', 'brake', 'stop'];
const STAY = 500;                                        // 要按的鈕沒變，一句至少留幾毫秒
const LEARNED = 'drive.pedals';                          // 停過一站就不再示範手勢
const KEY = { tips: 'drive.tips', why: 'drive.why', lamps: 'drive.lamps', limits: 'drive.limits' };   // 關掉記在這支手機
const PACE = /^(cruise|pace|pass|coast|early|roomy|held|slowing|limit|hill)(Pass|Go)?$/;   // 路上叫人加速、放開、減速的；出發、停站、鳴笛、紅燈、已經超速不算
const FINGER = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 13V4.5a2 2 0 0 1 4 0V10l5.5 1.3a2.5 2.5 0 0 1 1.9 2.8l-.8 5A3.5 3.5 0 0 1 16.1 22H12a4 4 0 0 1-3-1.3l-4.7-5.2a1.8 1.8 0 0 1 2.5-2.5z" fill="currentColor"/></svg>';

const el = (tag, cls, parent) => { const e = document.createElement(tag); e.className = cls; parent?.append(e); return e; };
const span = (...kids) => { const e = document.createElement('span'); e.append(...kids); return e; };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// ---- 四個開關：加減速提示（指示牌上與暫停選單裡是同一個）、為什麼要這樣開、號誌的放大燈牌、速限（在暫停選單）----
const on = Object.fromEntries(Object.entries(KEY).map(([kind, key]) => [kind, store(key) !== '0']));
export const coaching = () => on.tips, lampSigns = () => on.lamps, limitsOn = () => on.limits, setLimits = (yes) => put('limits', yes);
const put = (kind, yes) => { store(KEY[kind], yes ? '1' : '0'); turn(kind, yes); };
function turn(kind, value) {
  on[kind] = value;
  document.documentElement.dataset.why = on.why ? 'on' : 'off';
  for (const b of document.querySelectorAll(`.dg-switch[data-kind=${kind}]`)) b.setAttribute('aria-checked', String(value));
}
/** kind：tips、why、lamps 或 limits。full：寫完整的一句，給暫停選單 */
export function guideSwitch(kind, full, name = `${kind}.switch`) {
  const b = el('button', 'dg-switch');
  b.type = 'button';
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-label', t(name));
  b.dataset.kind = kind;
  b.dataset.full = full ? '1' : '';
  b.append(span(t(full ? name : `${kind}.label`)), el('i', ''));
  b.addEventListener('click', () => put(kind, !on[kind]));
  b.setAttribute('aria-checked', String(on[kind]));
  return b;
}

/** 指示牌上緣離畫面底多高，記在 --floor：上面的任務卡與「前方」清單照它縮。Safari 轉橫後列高不重算，字會疊在一起，所以換尺寸時整塊重排一次 */
export function watchSign(host) {
  const page = document.documentElement.style, sign = host.querySelector('.dg-sign'), rise = () => page.setProperty('--floor', `${host.offsetHeight ? Math.round(innerHeight - host.getBoundingClientRect().top) : 0}px`);
  const again = () => { sign.style.display = 'none'; void sign.offsetHeight; sign.style.display = ''; rise(); };
  const watch = new ResizeObserver(rise);
  watch.observe(host);
  addEventListener('resize', again);
  return { rise, stop() { watch.disconnect(); removeEventListener('resize', again); page.removeProperty('--floor'); } };
}

/** 一塊指示牌。say(snap, step)：step 是 { id, words, point, tone, stage, why }，沒話說給 null */
export function createSign(host, { dots: staged = false } = {}) {
  const sign = el('section', 'dg-sign', host), icon = el('span', 'dg-icon', sign), text = el('p', 'dg-text', sign), reason = el('p', 'dg-why', sign);
  sign.append(guideSwitch('tips'));
  const line = staged && el('span', 'dg-line', sign), dots = staged ? STAGES.map(() => el('i', '', line)) : [];
  host.lang = lang;
  text.setAttribute('role', 'status');
  turn('why', on.why);
  let key = '', point = null, since = 0;
  const put = (node, name, value) => { if (node.dataset[name] !== value) node.dataset[name] = value; };
  return {
    say(snap, step) {
      put(sign, 'empty', step ? '' : '1');
      put(sign, 'pace', snap.scale > 1.3 && !snap.brief && snap.phase !== 'closing' ? `×${Math.round(snap.scale)}` : '');
      if (!step) { key = ''; return; }
      const now = performance.now(), fresh = step.id !== key, to = step.point ?? null;
      if (fresh && point === to && snap.assist === 'easy' && now - since < STAY) return;   // 上手與真把手在 steps.js、prompt.js 留過了，這裡再留會跟對位尺兜不起來
      const words = step.words, why = step.why ? t(...step.why).trim() : '';
      // 一個子句一塊、引號裡的字一塊，換行就不會斷在詞中間
      if (text.textContent !== words) refill(text, words.match(/.+?(?:[，。！？]|[.!?] |$)/g).map((s) => span(...s.split(/(「.+?」)/).map((w) => w[0] === '「' ? span(w) : w))));
      if (reason.textContent !== why) refill(reason, (why.match(/.+?(?:[，。；]|[.,;] |$)/g) ?? []).map((s) => span(s)));
      if (!fresh) return;
      key = step.id; point = to; since = now;
      icon.innerHTML = SIGNS[to ?? (step.tone === 'good' ? 'good' : step.tone === 'warn' && !/red/.test(step.id) ? 'warn' : 'wait')];
      sign.dataset.point = to ?? '';
      sign.dataset.tone = step.tone;
      const at = STAGES.indexOf(step.stage);
      dots.forEach((dot, k) => { dot.className = k < at ? 'past' : k === at ? 'now' : ''; });
      if (!calm.matches) text.animate?.([{ transform: 'translateY(7px)' }, { transform: 'none' }], 160);
    },
  };
}

/** paused()：這一站快煞車時按過暫停，照算 3 秒（只有今日任務給）。why：理由（core/why.js）。plain：只說怎麼做，沒有理由與開關（雪橇）。quiet：路上不叫人加速、放開 */
export function createGuide(host, { controls, why, plain = false, paused = () => false, quiet = false }) {
  const root = el('div', 'dg', host), note = el('p', 'dg-note', root), sign = createSign(root, { dots: true });
  if (plain) { root.dataset.plain = ''; root.querySelector('.dg-switch').remove(); }
  const place = watchSign(root), brake = controls.point('brake'), ring = el('span', 'dg-ring', brake), hand = el('span', 'dg-hand', brake);
  note.setAttribute('role', 'status');
  note.hidden = root.hidden = ring.hidden = hand.hidden = true;
  let lit = null, how = '', cue = null, timer = 0, learned = store(LEARNED) === '1', own = false;

  function light(step) {
    const left = step?.ring ?? null, target = step?.point && (!left || step.point === 'go') ? controls.point(step.point) : null;   // 圈圈在縮就先不亮煞車；陡的上坡，前進還要按著
    if (target !== lit) { lit?.classList.remove('dc-lit'); target?.classList.add('dc-lit'); lit = target; }
    hide(ring, left === null);
    if (left !== null) brake.style.setProperty('--ring', left.toFixed(3));
    const show = lit && !learned ? step.how : null;
    hide(hand, !show);
    if (!show) return;
    if (hand.parentNode !== lit) lit.append(hand);
    if (how !== show) { how = show; hand.innerHTML = FINGER; hand.append(t(`guide.${show}`)); }
  }

  function tell(title, detail, good, ms) {
    note.replaceChildren(Object.assign(document.createElement('b'), { textContent: title }), detail);
    note.dataset.tone = good ? 'good' : '';
    note.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { note.hidden = true; }, ms);
  }
  const good = () => Math.abs(cue) <= JUST && !paused(), verdict = () => t(`guide.${paused() ? 'paused' : good() ? 'just' : cue < 0 ? 'early' : 'late'}`);

  return {
    update(snap) {
      const step = on.tips && !quiet || !PACE.test(snap.step?.id) ? snap.step : null;
      own = snap.assist !== 'easy';
      root.hidden = !snap.step;
      light(step);
      if (!step) return sign.say(snap, null);
      // 不要動畫的人看到的是倒數的數字，不是圈
      const say = step.id !== 'ready' ? step.key : step.point === 'go' ? `guide.climb${calm.matches ? 'Count' : ''}` : calm.matches ? 'guide.count' : step.key;
      const count = String(Math.max(0, Math.ceil(snap.safety?.park?.brakeIn ?? 0)));
      if (ring.dataset.count !== count) ring.dataset.count = count;
      sign.say(snap, { ...step, id: `${step.stage}.${step.id}`, words: t(say, step.vars), why: plain ? null : why(snap) });
    },
    event(type, data) {
      if (type === 'cue') {
        if (own) return;                                 // 上手看停在哪，不看按下去的早晚
        cue ??= data.late;                               // 停短了往前挪再煞一次，照第一下算
        tell(verdict(), '', good(), 2200);
      } else if (type === 'arrive') {
        note.hidden = true;                              // 停得怎樣由成績牌說（arrive.js）
        cue = null;
        learned = true;
        store(LEARNED, '1');
      } else if (type === 'leg') cue = null;
    },
    destroy() {
      clearTimeout(timer);
      place.stop();
      lit?.classList.remove('dc-lit');
      for (const e of [root, ring, hand]) e.remove();
    },
  };
}
