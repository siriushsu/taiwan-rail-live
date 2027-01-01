// 下車交班：接班駕駛到車頭旁接手，玩家報車次與車況，他敬禮、上車、把車開走。無人駕駛的線交回行控中心。
// 人與鏡頭在車窗頁裡（ride/runtime/modules/drive/relief.js）；那邊演不了的車與車站，留在駕駛室裡把話講完。
import { t, lang } from '../i18n/index.js';
import { h } from './menu.js';
import { hush } from './shell.js';

const DOOR = 2300, TOOT = 600, READY = 6000;               // 關門、鳴笛幾毫秒；月台那邊最多等多久
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** berth()：車窗頁的 RideBerth。control：無人駕駛的線。wake()：讓列車視角動起來。sound(type, data)：車聲的事件 */
export function createRelief({ berth = () => null, control = false, wake = () => {}, sound = () => {} } = {}) {
  const of = (key) => t(control ? `${key}.control` : key), root = document.documentElement;
  let on = false, doors = null, toot = false, roll = null;

  /** report：玩家要報的那一句。leave：交完把車開走。seat：不下車，只換手，坐回車廂。stay：演完留在這一頁看成績，不換頁。回傳換頁時墊著的畫面，沒有就 null */
  async function run({ report, leave = true, seat = false, stay = false }) {
    on = true;
    root.dataset.relief = 'cab';
    hush();
    wake();
    let next = null, skipped = false, skip;
    const gone = new Promise((done) => { skip = () => { skipped = true; done(); }; });
    const who = h('b'), text = h('p'), go = h('button', { type: 'button', class: 'dm-go', hidden: true, onclick: () => next?.() }, of('relief.go'));
    const card = h('section', { class: 'dr-card', role: 'status', hidden: true }, who, text, go);
    const el = document.body.appendChild(h('div', { class: 'dr', lang, onclick: (e) => { if (go.hidden && !e.target.closest('button')) next?.(); } }, h('button', { type: 'button', class: 'dr-skip', onclick: () => skip() }, t('relief.skip')), card));
    const key = (e) => { if (e.key === 'Escape') skip(); else if (/^( |Enter)$/.test(e.key)) next?.(); else return; e.preventDefault(); e.stopImmediatePropagation(); };
    addEventListener('keydown', key, true);
    const step = (promise) => (skipped ? null : Promise.race([promise, gone]));
    // 講一句話，點一下就往下。ask：要玩家按鈕，放著不管幾秒後自己往下
    const say = (name, words, { ms = 1500 + words.length * (lang === 'en' ? 45 : 95), ask = false } = {}) => {
      who.textContent = name; text.textContent = words; go.hidden = !ask; card.hidden = false;
      card.classList.remove('in'); void card.offsetWidth; card.classList.add('in');
      if (ask) go.focus({ preventScroll: true });
      return step(new Promise((done) => { next = done; setTimeout(done, ask ? 9000 : ms); }));
    };
    let pic = null;
    try {
      if (seat) { await say(of('relief.who'), control ? of('relief.ok') : t('relief.seat'), { ms: 2400 }); return null; }
      const stage = await step(Promise.race([Promise.resolve(berth()?.relieve?.({ alone: control })).catch((e) => (console.warn('[交班]', e), null)), wait(READY).then(() => null)]));
      const there = !!stage && berth().open('relief', { sec: 0 }) !== false;
      if (there) { root.dataset.relief = 'platform'; await step(wait(700)); stage.greet(); }
      await say(of('relief.who'), of('relief.hello'));
      await say(t('relief.me'), report, { ask: true });
      if (there) stage.salute(2.2);
      await say(of('relief.who'), of('relief.ok'));
      card.hidden = true;
      if (there) {
        await step(stage.board());
        if (leave && !skipped) {
          doors = 'closing'; sound('doors', { state: 'closing' }); await step(wait(DOOR)); doors = 'closed'; sound('doors', { state: 'closed' });
        }
        if (leave && !skipped) {
          toot = true; setTimeout(() => { toot = false; }, TOOT);
          say(of('relief.who'), t('relief.depart'), { ms: 1800 }).then(() => { card.hidden = true; });
          const start = performance.now();
          roll = () => Math.min(14, 1.1 * (performance.now() - start) / 1000);
          await step(stage.leave());
        }
        pic = await Promise.race([berth().still().catch(() => null), wait(600).then(() => null)]);
      }
      return pic;
    } finally {
      removeEventListener('keydown', key, true);
      if (stay) el.remove();                               // 不收掉會蓋住成績頁，按不到
      el.classList.add('out');                             // 換頁前這一格留著，字先收
      card.hidden = true;
    }
  }
  return {
    run,
    get on() { return on; },
    /** 演的時候車門照這裡；沒有要改就是 null */
    get doors() { return doors; },
    /** 車聲：從月台上聽，開走時照開走的車速 */
    get heard() { return on && root.dataset.relief === 'platform' ? (snap) => ({ view: 'outside', ...(doors && { doors }), ...(roll && { v: roll(), a: 1.1, m: undefined, input: { ...snap.input, horn: toot } }) }) : null; },
    destroy() { on = false; delete root.dataset.relief; document.querySelector('.dr')?.remove(); },
  };
}
