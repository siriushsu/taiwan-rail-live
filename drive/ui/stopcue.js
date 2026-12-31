// 停站指示：該停車的時候，畫面中間偏上最大的那塊。離停車點幾公尺（最後 50 公尺更大）、照這樣煞會停在哪、現在該多煞還是放鬆；
// 停住之後說停準、停短還是過頭，接著做什麼。車門一開就收，成績由到站演出說。
// 要講哪一件由 core/stopping.js 挑；軌道上的停車位置記號（車窗頁的 stopmark.js）也從這裡餵，兩邊同時變綠。
import { t, lang } from '../i18n/index.js';
import { SIGNS } from './controls.js';
import { h } from './menu.js';
import { fmtOff } from './hud.js';
import { hide, write as put } from './dom.js';
import { createStopping, SHUT } from '../core/stopping.js';

const SCALES = [10, 30, 100];                              // 尺照「會停在哪」畫的時候，停車點前面畫幾公尺
const SHORTLY = 10;                                        // 剩幾公尺以內，不再說快到再調
const FAR = 150;                                           // 還不知道會停在哪：畫這麼遠
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const MORE = svg('M12 4v14M5 12l7 7 7-7'), LESS = svg('M12 20V6M5 12l7-7 7 7'), HOLD = svg('M5 12h14'), OK = svg('M4 13l5 5L20 6');
const ICON = { now: SIGNS.brake, past: SIGNS.brake, roll: SIGNS.brake, press: MORE, harder: MORE, again: MORE, ease: LESS, lighter: LESS, good: OK, fine: OK, later: HOLD, stay: HOLD, keep: HOLD };

const far = (m) => (m < 10 ? m.toFixed(1) : String(Math.round(m)));
const rough = (m) => (m >= 3 ? t('guide.m', { n: m >= 10 ? Math.round(m / 5) * 5 : Math.round(m) }) : fmtOff(m));   // 會停偏多少：一直在變，遠的講個大概就好

/** opens：誰開車門（guard 是車長）；flip(往哪邊)：這台車怎麼換方向；word(代號)：那顆鈕上寫什麼；scene：車窗頁的 DriveScene；chime()：該開始煞車的那一刻出聲 */
export function createStopCue(host, { assist, tolerance, opens, scene, flip, word, chime = () => {} }) {
  const judge = createStopping({ assist, tolerance }), pedals = assist === 'easy' || assist === 'own', q = {};
  const make = (tag, name, ...kids) => (q[name] = h(tag, { class: `sc-${name}` }, ...kids));
  const root = h('section', { class: 'sc', lang },
    h('div', { class: 'sc-top' }, make('p', 'far', make('small', 'label'), h('span', null, make('b', 'num'), make('i', 'unit'))), make('p', 'do', make('span', 'icon'), make('b', 'word'))),
    make('div', 'ruler', make('span', 'path'), make('span', 'zone'), h('span', { class: 'sc-mark' }), make('span', 'nose'), make('span', 'land')),
    make('p', 'will'));
  root.hidden = true;
  q.word.setAttribute('role', 'status');
  host.append(root);
  let scale = 0, told = '', edge = 0, count = 0;
  const data = (name, value) => { if (root.dataset[name] !== value) root.dataset[name] = value; };

  // 尺：綠色是停得準的範圍，三角是車頭，直條是會停的地方。差得多畫大範圍，差得少放大
  function ruler({ dist, landing }) {
    let from = FAR, to = -15;
    if (landing !== null) {
      const wide = Math.abs(landing) * 1.15, fit = SCALES.find((r) => r > wide && r >= tolerance * 3) ?? 100;
      if (!scale || fit > scale || wide < scale / 5) scale = fit;
      from = scale; to = -scale / 2;
    } else {
      scale = 0;
      const fine = Math.max(10, tolerance * 3);
      if (dist < fine) { from = fine; to = -fine / 2; }
    }
    const at = (d) => `${(Math.max(0, Math.min(1, (from - d) / (from - to))) * 100).toFixed(1)}%`;
    const set = (el, css) => { if (el.dataset.css !== css) { el.dataset.css = css; el.style.cssText = css; } };
    set(q.zone, `left:${at(tolerance)};right:calc(100% - ${at(-tolerance)})`);
    set(q.nose, `left:max(14px,${at(dist)})`);
    q.nose.hidden = landing !== null && dist >= from;
    q.land.hidden = q.path.hidden = landing === null;
    if (landing !== null) { set(q.land, `left:${at(-landing)}`); set(q.path, `left:${at(dist)};right:calc(100% - ${at(-landing)})`); }
    set(q.ruler, `--mark:${at(0)}`);
  }

  // 停住之後接著做什麼
  const auto = pedals || opens === 'guard', next = ({ word, state }, { need, input, leg }) => {
    if (word === 'turn') return pedals ? 'turn' : 'turnHold';
    if (/parked|near/.test(state) && SHUT.test(leg.to)) return 'shut';
    if (state === 'near') return auto ? 'nearAuto' : 'near';
    if (state === 'parked') return auto ? 'auto' : opens === 'release' ? 'release' : 'open';
    if (/creep|back/.test(word)) return 'slow';
    return pedals ? (state === 'over' ? 'back' : 'go') : state === 'over' ? (need && input.reverser === need ? 'slow' : 'flip') : need && input.reverser !== need ? 'flipOn' : 'power';
  };
  const after = (id, leg) => t(`sc.next.${id}`, /^flip/.test(id) ? { flip: flip((id === 'flip') === !!leg.reverse ? 1 : -1) } : id === 'release' ? { key: word('act.release') } : undefined);

  return {
    update(snap) {
      tolerance = snap.tolerance ?? tolerance;
      const now = judge(snap), away = document.documentElement.dataset.arrive === 'cam';
      // 軌道上的記號：從很遠就立著，開門才收；實車的停車標一直都在
      const real = assist === 'real', { leg, toStop } = snap, stand = leg.stops && !away && (real || /^(running|stopped)$/.test(snap.phase));
      if (count++ % 12 === 0) edge = root.hidden ? 0 : root.getBoundingClientRect().bottom;   // 軌道上的牌子要在這張卡片下面才看得到
      const hit = now?.state === 'parked' || (leg.turn ? toStop : Math.abs(toStop)) <= tolerance;
      scene?.stopmark?.(stand ? { dist: toStop, edge, tol: tolerance, hit, text: t('sc.sign'), real, side: snap.doorSide } : null);

      // 白線進入車頭下方時，關閉提示的實車也保留尺，僅標車頭相對位置。
      const only = real && !snap.coached && !now && stand && snap.phase === 'running' && Math.abs(toStop) <= 20 && !(snap.red && snap.red.dist < toStop - (snap.reach ?? tolerance) && toStop > 0);
      hide(root, !(now || only) || away);
      data('hit', hit ? '1' : '');
      data('only', only ? '1' : '');
      if (only) { q.ruler.hidden = false; ruler({ dist: toStop, landing: null }); }
      if (!now) { told = ''; return; }
      const ended = /^(parked|near|short|over)$/.test(now.state), off = Math.abs(now.dist);
      data('state', now.state);
      data('close', now.close ? '1' : '');
      put(q.label, t(ended ? 'sc.off' : now.behind ? 'sc.behind' : 'sc.at'));
      if (ended && off < .995) { put(q.num, String(Math.round(off * 100))); put(q.unit, t('hud.cm')); }
      else if (off >= 1000) { put(q.num, (off / 1000).toFixed(1)); put(q.unit, 'km'); }
      else { put(q.num, (now.dist < 0 && !ended ? '−' : '') + far(off)); put(q.unit, 'm'); }
      const key = now.word && `sc.${ended ? 'end' : 'do'}.${now.word}`;
      put(q.word, key ? t(key, { n: now.wait }) : '');
      q.do.hidden = !key;
      if (now.word !== told) {
        told = now.word;
        q.icon.innerHTML = ended ? (/parked|near/.test(now.state) ? OK : '') : ICON[now.word] ?? '';
      }
      q.ruler.hidden = ended && off > 20;                  // 差太遠，尺上看不出東西
      ruler(now);
      const will = now.landing === null ? '' : now.state === 'good' ? 'good' : (now.landing > 0 ? 'over' : 'short') + (now.state === 'run' && now.dist > SHORTLY ? 'Later' : '');
      put(q.will, ended ? after(next(now, snap), leg) : will && t(`sc.will.${will}`, { d: rough(Math.abs(now.landing)) }));
      q.will.hidden = !q.will.textContent;
      data('say', q.will.hidden ? '' : '1');
      if (now.first) chime();
    },
    destroy() { scene?.stopmark?.(null); root.remove(); },
  };
}
