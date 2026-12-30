// 教學與任務提示卡。createCoach(el, {lesson|mission, t?, emit?, point?}) → {update(snap), event(type,data), status(), destroy()}
// tally()：本週挑戰目前的成績，寫在標題右邊，不列條件
// tell(字, 語氣)：灑了水、哪個條件沒守住，用短訊息說一聲
// point(name) 給出畫面上的把手或按鈕，教學會把現在要動的那一支框起來
import { createLesson } from '../core/lessons.js';
import { createTracker, zoneAhead } from '../core/missions.js';
import { t as baseT, stationName } from '../i18n/index.js';

// 課程的每一步要動哪一支；數字是要降到幾 km/h。關門與回應號訊有自己的鈕，出現了就先框那一顆，不列在這裡
const MOVE = {
  power: 'power', speed: 'power', run: 'power', go: 'power', leave: 'power', depart: 'power', trip: 'power', resume: 'power', gentle: 'power',
  coast: 'coast', brake: 'brake', stop: 'brake', early: 'brake', halt: 'brake', recover: 'brake', reverser: 'reverser', board: 40, red: 0, approach: 45, mark: 0,
};

// 已經在做就不框。dist：離這一步的目標幾公尺
function handle(snap, key, dist) {
  const { input, phase, guard, need } = snap, v = Math.abs(snap.v), still = v < 0.1;
  if (input.emergency) return still ? 'eb' : null;
  let move = MOVE[key];
  if (typeof move === 'number') {
    const goal = move / 3.6, room = Math.abs(key === 'approach' ? dist - 200 : dist);
    if (still) move = dist < 0 && need && need !== input.reverser ? 'reverser' : 'power';
    else if (v > goal) move = room < (v * v - goal * goal) / 1.2 + 4 * v ? 'brake' : null;
    else return input.brake ? 'brake' : null;            // 夠慢了，該鬆煞車
  }
  if (move === 'power') return guard === 'close' || !/running|stopped/.test(phase) ? null : input.brake ? 'brake' : input.power ? null : 'power';
  if (move === 'brake') return input.power ? 'power' : input.brake ? null : 'brake';
  if (move === 'coast') return input.power ? 'power' : input.brake ? 'brake' : null;
  return move ?? null;
}

export function goalText(g, t = baseT) {
  if (g.k === 'zone') {
    const at = stationName(g.zone.from ?? g.zone.to);
    const key = `coach.goal.zone.${g.zone.from !== undefined ? 'from' : 'to'}`;
    const rules = [
      g.kmh !== undefined && t('coach.rule.kmh', { n: g.kmh }),
      g.power0 && t('coach.rule.power0'),
      g.horn && t('coach.rule.horn'),
    ].filter(Boolean);
    return t(key, { at, rule: rules.join(' · ') });
  }
  return t(`coach.goal.${g.k}`, { n: g.m ?? g.sec ?? g.kmh ?? g.n ?? '' });
}

/** 這個條件現在做到哪：杯子剩幾成、最多差幾公尺；還沒有就空白 */
export function goalNow(g, t = baseT) {
  if (g.k === 'cup') return g.level === undefined ? '' : t('coach.now.cup', { n: Math.floor(g.level * 100) });
  if (g.k === 'stop') return g.worst === null ? '' : t('coach.now.stop', { d: `${g.worst.toFixed(2)} m` });
  if (g.k === 'onTime') return g.worst === null ? '' : g.worst < 1 ? t('coach.now.ontime') : t('coach.now.late', { n: Math.round(g.worst) });
  return g.k === 'greet' || g.k === 'reversals' ? `${g.count}/${g.n}` : '';
}

const CSS = `
.coach{box-sizing:border-box;max-width:min(340px,100%);padding:10px 12px;border:1px solid var(--line,#C9B98F);
border-radius:var(--r-l,12px);background:var(--paper,#FFFDF6);color:var(--ink,#3A3226);
font:14px/1.45 var(--font,-apple-system,"PingFang TC","Noto Sans TC",sans-serif);box-shadow:0 2px 0 var(--line,#C9B98F)}
.coach button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-height:44px;cursor:pointer;font-weight:700}
.coach button:focus-visible{outline:2px solid var(--navy,#2A4A73)}
.coach-n{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--muted,#6B5F4A);font-weight:400}
.coach ul{margin:4px 0 0;padding:0;list-style:none}
.coach li::before{content:"";display:inline-block;width:.9em;height:.9em;margin-right:.4em;vertical-align:-.1em;background:currentColor;-webkit-mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='7'/%3E%3C/svg%3E") center/contain no-repeat;mask:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Ccircle cx='12' cy='12' r='7'/%3E%3C/svg%3E") center/contain no-repeat}
.coach li[data-state=ok]{color:var(--ok,#1B8F4D)}.coach li[data-state=ok]::before{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 13l5 5L20 6'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 13l5 5L20 6'/%3E%3C/svg%3E")}
.coach li[data-state=fail]{color:var(--red,#D23C2A)}.coach li[data-state=fail]::before{-webkit-mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E");mask-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 6l12 12M18 6L6 18'/%3E%3C/svg%3E")}
.coach li small{margin-left:.5em;color:var(--ink-strong,#1E2C40);font-size:1em;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.coach li small:empty{display:none}
.coach p{margin:4px 0 0}.coach p:empty{display:none}
.coach-do{color:var(--ink-strong,#1E2C40);font-size:calc(18px*var(--ui,1));font-weight:800;line-height:1.4;text-wrap:pretty}
@media (orientation:portrait) and (max-width:599px),(orientation:landscape) and (max-height:540px){.coach-do{font-size:calc(16px*var(--ui,1));line-height:1.35}}
.coach-glass{display:flex;align-items:center;gap:4px;margin-left:auto;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.coach-glass+.coach-n{margin-left:8px}
.coach-glass svg{width:24px;height:28px;flex:none}.coach-glass [data-w]{fill:#5DB3E6}.coach-glass path:last-of-type{fill:none;stroke:var(--ink-strong,#1E2C40);stroke-width:2;stroke-linejoin:round}.coach-glass line{stroke:var(--red,#D23C2A);stroke-width:2}
.coach-glass[data-low]{color:var(--red,#D23C2A)}.coach-glass[data-spill] svg{animation:coach-spill .4s 2}
@keyframes coach-spill{25%{transform:rotate(-9deg)}75%{transform:rotate(9deg)}}@media (prefers-reduced-motion:reduce){.coach-glass[data-spill] svg{animation:none}}
.coach-hint{color:var(--warn-ink,#A3641A);font-weight:700}
.coach-lamp{display:inline-block;width:14px;height:14px;margin-right:6px;border-radius:50%;vertical-align:-2px}.coach-lamp[hidden]{display:none}
.coach[data-fold] .coach-body>:not([data-keep]){display:none}
`;

// 一杯水：水位、前後晃，紅線是至少要剩多少。灑掉一截就說一聲
function createGlass(el, least, t, tell) {
  el.innerHTML = '<svg viewBox="0 0 24 28" aria-hidden="true"><path data-w=""/><line/><path d="M3 2h18l-2.6 24H5.6z"/></svg><b></b>';
  const [water, line, word] = [el.querySelector('[data-w]'), el.querySelector('line'), el.lastChild], y = (level) => 25 - 20 * level, at = (h) => 5.6 - 2.6 * (26 - h) / 24;   // at：杯壁在那個高度的左緣
  Object.entries({ x1: at(y(least)), x2: 24 - at(y(least)), y1: y(least), y2: y(least) }).forEach(([k, v]) => line.setAttribute(k, v));
  let said = 1, shown = '';
  return ({ level = 1, tilt = 0 } = {}) => {
    const lean = Math.max(-4, Math.min(4, tilt * 34)), a = Math.max(2.5, y(level) - lean), b = Math.max(2.5, y(level) + lean), now = `${Math.floor(level * 100)}%`;
    water.setAttribute('d', level > 0.01 ? `M${at(a).toFixed(1)} ${a.toFixed(1)}L${(24 - at(b)).toFixed(1)} ${b.toFixed(1)}L18.4 25H5.6z` : '');
    if (now !== shown) word.textContent = shown = now;
    el.toggleAttribute('data-low', level < least);
    if (level < said - 0.04) {
      said = level;
      if (level >= least) tell(t('coach.spill', { n: Math.floor(level * 100) }), 'warn');
      el.removeAttribute('data-spill'); void el.offsetWidth; el.setAttribute('data-spill', '');
    }
  };
}

export function createCoach(el, { lesson, mission, t = baseT, emit, point = () => null, tell = () => {}, tally = null, from = null } = {}) {
  const doc = el.ownerDocument;
  const make = (tag, cls, parent) => {
    const n = doc.createElement(tag);
    if (cls) n.className = cls;
    parent?.append(n);
    return n;
  };
  const root = make('div', 'coach');
  make('style', '', root).textContent = CSS;
  const head = make('button', '', root);
  head.type = 'button';
  const title = make('span', '', head), cup = mission?.goals.find((g) => g.k === 'cup'), glass = cup && createGlass(make('span', 'coach-glass', head), cup.left / 10, t, tell), count = make('span', 'coach-n', head);
  head.setAttribute('aria-expanded', 'true');
  head.onclick = () => head.setAttribute('aria-expanded', String(!root.toggleAttribute('data-fold')));
  const body = make('div', 'coach-body', root);
  const text = make('p', 'coach-do', body), list = make('ul', '', body), sign = make('p', '', body);
  const lamp = make('span', 'coach-lamp', sign), signText = make('span', '', sign);
  const hint = make('p', 'coach-hint', body);
  hint.setAttribute('role', 'status');
  el.append(root);

  const run = lesson ? createLesson(lesson) : createTracker(mission, from);
  const items = mission && !tally ? mission.goals.map((g) => {
    const li = make('li', '', list);
    li.textContent = goalText(g, t);
    li.append(make('small', ''));
    return li;
  }) : [];
  // 收起時任務只藏條件清單，前方提醒照常顯示；手機開車前先攤開看條件，車動了就收，別蓋住前方
  let later = false;
  if (mission) {
    for (const n of [text, sign, hint]) n.dataset.keep = '';
    if (doc.defaultView.matchMedia('(max-width: 599px), (max-height: 540px), (orientation: landscape) and (max-height: 640px) and (pointer: coarse)').matches) later = true;
  }
  title.textContent = t(lesson ? `lesson.${lesson.id}.t` : tally ? `week.t.${mission.kind}` : `mission.${mission.id}.t`);

  // 橫拿的手機快到站時把條件清單收起來，露出軌道；玩家再點開就不管。最後 200 公尺收著的整張不顯示（data-near，shell.css）
  const low = doc.defaultView.matchMedia('(orientation: landscape) and (max-height: 540px)');
  let close = true;
  const tuck = (snap) => {
    if (later && Math.abs(snap.v) > 1.5) { later = false; if (!root.hasAttribute('data-fold')) head.click(); }
    const now = snap.leg?.stops && snap.toStop < 200;
    if (now && !close && low.matches && !root.hasAttribute('data-fold')) head.click();
    close = now;
    root.toggleAttribute('data-near', !!now && Math.abs(snap.v) > 0);
  };

  let lit = null;
  const frame = (next) => {
    if (next === lit) return;
    lit?.classList.remove('dc-lit');
    next?.classList.add('dc-lit');
    lit = next;
  };
  const seen = new Map();
  const set = (node, key, value) => {
    if (seen.get(node)?.[key] === value) return;
    seen.set(node, { ...seen.get(node), [key]: value });
    if (key === 'text') node.textContent = value;
    else if (key === 'show') node.hidden = !value;
    else if (key === 'color') node.style.background = value;
    else node.dataset[key] = value;
  };
  const showSign = (color, message) => {
    set(sign, 'show', !!message || !!color);
    set(lamp, 'show', !!color);
    if (color) set(lamp, 'color', color === 'green' ? 'var(--ok,#1B8F4D)' : 'var(--red,#D23C2A)');
    set(signText, 'text', message);
  };

  function drawLesson() {
    const s = run.state();
    set(count, 'text', `${Math.min(s.index + 1, s.total)}/${s.total}`);
    set(text, 'text', s.done ? t('coach.lessonDone') : t(`lesson.${s.id}.${s.key}`));
    set(hint, 'text', s.hint ? t(s.hint) : '');
    const v = s.view;
    const parts = [];
    if (v?.kmh !== undefined) parts.push(t('coach.rule.kmh', { n: v.kmh }));
    if (v?.lamp) parts.push(t(`coach.lamp.${v.lamp}`));
    if (v?.dist !== undefined) parts.push(t('coach.dist', { n: Math.round(v.dist) }));
    showSign(v?.lamp, parts.join(' · '));
    return s;
  }

  function drawMission(snap) {
    const s = run.status();
    if (glass) glass(s.goals.find((g) => g.k === 'cup'));
    if (tally) { set(count, 'text', tally(s.goals[0]?.level)); set(text, 'text', t(`board.${mission.kind}`)); return; }
    s.goals.forEach((g, i) => { if (g.state === 'fail' && s.state === 'running' && seen.get(items[i])?.state !== 'fail') tell(t('coach.broke', { goal: goalText(g, t) }), 'warn'); set(items[i], 'state', g.state); set(items[i].lastChild, 'text', goalNow(g, t)); });
    set(count, 'text', `${s.goals.filter((g) => g.state === 'ok').length}/${s.goals.length}`);
    set(text, 'text', s.state === 'running' ? '' : t(`coach.${s.state}`));
    set(hint, 'text', s.wait > 0 ? t('coach.wait', { n: Math.ceil(s.wait) }) : '');
    let message = '';
    for (const g of mission.goals) {
      const d = g.k === 'zone' && snap?.leg ? zoneAhead(g.zone, snap) : null;
      if (d !== null && d <= 400) { message = t('coach.ahead', { n: Math.round(d / 10) * 10, rule: goalText(g, t) }); break; }
    }
    showSign(null, message);
  }

  if (lesson) drawLesson(); else drawMission(null);

  return {
    update(snap) {
      const moved = run.feed(snap);
      if (lesson) {
        const s = drawLesson();
        frame(s.done ? null : point('door') ?? point(handle(snap, s.key, s.view?.dist ?? snap.toStop)));
        if (moved) emit?.('lesson', { id: s.id, step: s.index, total: s.total, done: s.done });
      } else { drawMission(snap); tuck(snap); }
    },
    event(type, data) { run.event(type, data); },
    honk: (snap, tunnels) => !lesson && run.honk(snap, tunnels),
    status: () => (lesson ? run.state() : run.status()),
    save: () => run.save?.(),
    destroy() { frame(null); root.remove(); },
  };
}
