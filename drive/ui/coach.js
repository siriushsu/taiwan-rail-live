// 教學與任務提示卡。createCoach(el, {lesson|mission, t?, emit?, point?}) → {update(snap), event(type,data), status(), destroy()}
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

const CSS = `
.coach{box-sizing:border-box;max-width:min(340px,100%);padding:10px 12px;border:1px solid var(--line,#C9B98F);
border-radius:var(--r-l,12px);background:var(--paper,#FFFDF6);color:var(--ink,#3A3226);
font:14px/1.45 var(--font,-apple-system,"PingFang TC","Noto Sans TC",sans-serif);box-shadow:0 2px 0 var(--line,#C9B98F)}
.coach button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;min-height:44px;cursor:pointer;font-weight:700}
.coach button:focus-visible{outline:2px solid var(--navy,#2A4A73)}
.coach-n{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--muted,#6B5F4A);font-weight:400}
.coach ul{margin:4px 0 0;padding:0;list-style:none}
.coach li::before{content:"○ "}
.coach li[data-state=ok]{color:var(--ok,#1B8F4D)}.coach li[data-state=ok]::before{content:"✓ "}
.coach li[data-state=fail]{color:var(--red,#D23C2A)}.coach li[data-state=fail]::before{content:"✗ "}
.coach p{margin:4px 0 0}.coach p:empty{display:none}
.coach-do{color:var(--ink-strong,#1D2B45);font-size:calc(18px*var(--ui,1));font-weight:800;line-height:1.4;text-wrap:pretty}
@media (orientation:portrait) and (max-width:599px),(orientation:landscape) and (max-height:540px){.coach-do{font-size:calc(16px*var(--ui,1));line-height:1.35}}
.coach-hint{color:var(--warn-ink,#A3641A);font-weight:700}
.coach-lamp{display:inline-block;width:14px;height:14px;margin-right:6px;border-radius:50%;vertical-align:-2px}.coach-lamp[hidden]{display:none}
.coach[data-fold] .coach-body>:not([data-keep]){display:none}
`;

export function createCoach(el, { lesson, mission, t = baseT, emit, point = () => null } = {}) {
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
  const title = make('span', '', head), count = make('span', 'coach-n', head);
  head.setAttribute('aria-expanded', 'true');
  head.onclick = () => head.setAttribute('aria-expanded', String(!root.toggleAttribute('data-fold')));
  const body = make('div', 'coach-body', root);
  const text = make('p', 'coach-do', body), list = make('ul', '', body), sign = make('p', '', body);
  const lamp = make('span', 'coach-lamp', sign), signText = make('span', '', sign);
  const hint = make('p', 'coach-hint', body);
  hint.setAttribute('role', 'status');
  el.append(root);

  const run = lesson ? createLesson(lesson) : createTracker(mission);
  const items = mission ? mission.goals.map((g) => {
    const li = make('li', '', list);
    li.textContent = goalText(g, t);
    return li;
  }) : [];
  // 收起時任務只藏條件清單，前方提醒照常顯示；矮的螢幕一開始就收著
  if (mission) {
    for (const n of [text, sign, hint]) n.dataset.keep = '';
    if (doc.defaultView.matchMedia('(orientation: portrait) and (max-width: 599px) and (max-height: 740px), (orientation: landscape) and (max-height: 339px), (orientation: landscape) and (max-height: 640px) and (pointer: coarse)').matches) head.click();
  }
  title.textContent = t(lesson ? `lesson.${lesson.id}.t` : `mission.${mission.id}.t`);

  // 橫拿的手機快到站時把條件清單收起來，露出軌道；玩家再點開就不管。最後 200 公尺收著的整張不顯示（data-near，shell.css）
  const low = doc.defaultView.matchMedia('(orientation: landscape) and (max-height: 540px)');
  let close = true;
  const tuck = (snap) => {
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
    s.goals.forEach((g, i) => set(items[i], 'state', g.state));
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
    status: () => (lesson ? run.state() : run.status()),
    destroy() { frame(null); root.remove(); },
  };
}
