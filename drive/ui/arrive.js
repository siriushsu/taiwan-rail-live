// 到站：停妥跳出成績牌，再切到月台：重播剛才怎麼開進來的、停車尺推近、開門讓乘客上下車，然後切回來。停妥之前鏡頭都留給玩家。
// 鏡頭本身在車窗頁裡（ride/runtime/modules/drive/berth.js），那邊沒有或還沒備好，就只出成績牌。
// 重播的時候行程停住（replaying → trip.freeze），開門、停站時間、時刻與成績都不受影響。
import { t, lang, stationName } from '../i18n/index.js';
import { h, seconds } from './menu.js';
import { fmtOff, fmtSpan } from './hud.js';
import { hush } from './shell.js';
import { hide } from './dom.js';

const SPOT = 0.3;            // 差幾公尺以內算停得真準，跟停車尺的綠色一樣寬
const READY = 390;           // 離停車點幾公尺，請車窗頁先把月台鏡頭備好
const TAPE = 30;             // 重播最後幾公尺
const FAST = 2.5, SHORT = 3, LONGEST = 3.6;   // 重播：比真的快幾倍、最少與最多播幾秒
const READ = 0.8;            // 出牌之後先看清楚幾秒，再切到月台
const STILL = 0.25, HANG = 0.5;   // 重播：頭一格停多久（正在淡接）、停妥以後再看幾秒
const RULE = 1.7;            // 停車尺推近看幾秒才開門
const SETTLE = 0.2;          // 停住多久才出牌；坡道上車速碰到 0 那一瞬間不算
const STAY = 3.2;            // 成績牌留幾秒
const HALF = 1.4;            // 門開始開多久，乘客才動
const WATCH = 4.5, LONG = 8; // 門要等很久才關的時候：上下車至少看幾秒、最多看幾秒
const FADE = 0.3;
const WORST = 300;           // 今日任務一站最多算差 3 秒（0.01 秒），跟 score.js 一樣

/** 評語看公分，跟停車尺同一套顏色：spot 綠、good 黃、near 與 over 紅 */
export function verdict(error, tolerance) {
  const off = Math.abs(error);
  return Math.round(off * 100) <= SPOT * 100 ? 'spot' : off <= tolerance ? 'good' : error > 0 ? 'over' : 'near';
}
// 牌子上的小量尺：綠色那段放寬，差幾公分才看得出來。回傳 0～100，50 是停車點
export function place(error, tolerance) {
  const off = Math.abs(error), at = off <= SPOT ? 16 * off / SPOT : off <= tolerance ? 16 + 20 * (off - SPOT) / Math.max(0.01, tolerance - SPOT) : Math.min(48, 36 + 6 * (off - tolerance));
  return 50 + Math.sign(error) * at;
}

function createTicket() {
  const el = document.body.appendChild(h('section', { class: 'da', role: 'status', lang }));
  el.hidden = true;
  let fading = null;
  const early = (s, digits) => (+s.toFixed(digits) === 0 ? t('result.cue.good') : t(s > 0 ? 'result.cue.late' : 'result.cue.early', { s: Math.abs(s).toFixed(digits) }));
  return {
    /** cue：undefined 不列，null 是車子幫忙停的。sum、run 沒有就不列；今日任務只列合計差，牌子再高會蓋到停車尺。flip：月台上那把尺往前是左邊，小量尺跟著反過來 */
    show({ station, tone, error, tolerance, cue, late, froze, sum, run, flip, sharp }) {
      const row = (key, value) => h('div', null, h('dt', null, t(`arrive.${key}`)), h('dd', null, value)), daily = sum !== undefined, size = Math.round(Math.abs(late));
      const brake = froze || (daily && cue === null) ? t('arrive.three') : cue === null ? t('result.cue.helped') : early(cue ?? 0, daily ? 2 : 1);
      el.dataset.tone = tone;
      el.replaceChildren(h('p', { class: 'da-at' }, stationName(station)), h('strong', null, t(`arrive.${tone}`)),
        h('div', { class: 'da-ruler', style: `--at:${place(flip ? -error : error, tolerance).toFixed(1)}%`, 'aria-hidden': 'true' }, h('i')),
        h('p', { class: 'da-off' }, t('guide.off', { d: fmtOff(Math.abs(error)) })),
        h('dl', null, cue !== undefined && row('brake', brake),
          Number.isFinite(late) && row('time', size <= (sharp ? 0 : 10) ? t('hud.onTime') : t(late > 0 ? 'hud.late' : 'hud.early', { d: fmtSpan(size) })),
          daily && row('sum', t('arrive.sec', { s: seconds(sum) })),
          run > 1 && !daily && row('run', t('arrive.runs', { n: run }))));
      fading?.cancel(); fading = null;
      el.hidden = true; void el.offsetWidth; el.hidden = false;   // 蓋章的動作重來一次
    },
    add(label, value) { if (!el.hidden) el.querySelector('dl').append(h('div', null, h('dt', null, label), h('dd', null, value))); },
    hide() {
      if (el.hidden || fading) return;
      fading = el.animate({ opacity: [1, 0] }, { duration: 450, easing: 'ease-in' });
      fading.onfinish = () => { fading = null; el.hidden = true; };
    },
    drop() { fading?.cancel(); fading = null; el.hidden = true; },
    destroy() { el.remove(); },
  };
}

/**
 * berth()：車窗頁的 RideBerth，沒有就 undefined。pedals：三顆鈕。camera：這一趟要不要切月台鏡頭。
 * timed：牌子上寫不寫早晚。daily：今日任務，牌子上多列合計；sharp：比準點的題目，差 1 秒也寫出來；brisk()：開了倍速，不播重播；froze()：這一站快煞車時按過暫停。hurry()：跳過了，後面不必等。sound(tone)：出聲。
 */
export function createArrive({ berth = () => null, assist, pedals = false, camera = true, tolerance, timed = true, daily = false, sharp = false, brisk = () => false, froze = () => false, hurry = () => {}, sound = () => {}, ticket = createTicket(), page = globalThis.document }) {
  const own = pedals && assist === 'easy';               // 煞車的時機算成績的只有簡單級
  const veil = page?.getElementById('en1Ride')?.insertAdjacentElement('afterend', h('button', { type: 'button', class: 'da-skip', tabindex: '-1', onpointerdown: (e) => { e.preventDefault(); skip(); } }, h('span', null, t('arrive.skip'))));
  if (veil) veil.hidden = true;
  const tag = page?.body.appendChild(h('p', { class: 'da-replay', lang }, t('arrive.replay')));
  if (tag) tag.hidden = true;
  // shut：這一站不再切；seen：這一站播過了。tape：最後幾十公尺每一格的 [第幾秒, 離停車點幾公尺, 車速]，停著的時間不算；reel：正在播
  let asked = false, cue = null, rest = 0, late = 0, scored = null, life = 0, on = false, shut = false, seen = false, since = 0, crew = '', state = '', shot = '';
  let tape = [], reel = null, nudge = false;             // nudge：按著前進，想再往前挪一點
  let count = 0, laid = '', sum = 0, run = 0, add = 0, streak = 0;  // add、streak：這一站的，開走才算進去

  const cam = () => (camera ? berth() : null);
  const ready = () => { try { cam()?.prepare?.({ tol: tolerance })?.catch?.(() => {}); } catch (e) { console.warn(e); } };
  function open(want) {
    if (shut || (on ? want === shot : !cam()?.can?.())) return;
    if (cam().open(want, { fade: FADE }) !== false) { on = true; shot = want; if (veil) veil.firstChild.hidden = want === 'ruler'; }   // 停車尺的字就在提示那裡
  }
  function close() {
    if (on) cam()?.close({ fade: FADE });
    on = false;
    reel = null;
  }
  function record({ toStop, v, dt }) {
    const last = tape.at(-1);
    if (!last || toStop > TAPE) tape = [[0, toStop, v]];
    else if (v || last[2]) tape.push([last[0] + dt, toStop, v]);
  }
  /** 停妥了：先讓他看牌子，再重播。太短的（從月台裡才接手）不播 */
  function start(spot) {
    if (brisk() || seen || shut || !cam()?.can?.() || !cam().replay || !(tape[0]?.[1] - tape.at(-1)?.[1] > 8)) return open(spot ? 'ruler' : 'in');
    reel = { t: -READ, k: 0, long: 0, spot, v: 0, a: 0 };
  }
  // 重播走到第幾秒就把車擺在那裡，快慢照原本的，只是整段一起加快
  function play(dt) {
    const was = reel.t;
    reel.t += dt;
    if (reel.t < 0) return;
    if (was < 0) {
      seen = true;
      reel.sec = tape.at(-1)[0];
      reel.long = Math.min(reel.sec, Math.max(SHORT, Math.min(LONGEST, reel.sec / FAST)));
    }
    const end = STILL + reel.long;
    if (was < end) {
      const x = Math.min(1, Math.max(0, reel.t - STILL) / reel.long) * reel.sec;
      while (reel.k < tape.length - 2 && tape[reel.k + 1][0] < x) reel.k++;
      const [a, b] = [tape[reel.k], tape[reel.k + 1]], f = Math.min(1, Math.max(0, (x - a[0]) / Math.max(1e-6, b[0] - a[0])));
      reel.v = a[2] + (b[2] - a[2]) * f; reel.a = (b[2] - a[2]) / Math.max(1e-6, b[0] - a[0]);
      cam().replay(a[1] + (b[1] - a[1]) * f, reel.v);
      if (was < 0) { open('in'); if (!on) return void (reel = null); }
      if (reel.t >= end) { land(); if (reel.spot) open('ruler'); }
    }
    if (reel.t >= end + (reel.spot ? RULE : HANG)) reel = null;
  }
  // 車回到真的位置，停車尺指著真的差幾公分
  function land() {
    cam()?.replay?.(null);
    cam()?.error?.(scored * 100);
    if (reel) reel.v = reel.a = 0;
  }
  /** 收掉這一站的月台鏡頭與牌子，回到原本的視角；還在等著播的就不播了。都沒有就回傳 false */
  function skip() {
    if (!on && !reel) return false;
    shut = true;
    close();
    if (veil) veil.hidden = true;
    ticket.hide(); life = 0;
    mark('stay');
    hurry();
    return true;
  }
  // 提示貼著畫面下緣，開關車門的鈕出來時排在它上面。橫的畫面停車尺就在正中間下緣，提示靠到左下角、「重播」的旁邊；直拿放中間，擠不下就上下排。手機會轉方向，開著時隔一陣子重擺一次；量位置會逼瀏覽器當場重排整頁，所以不每格量
  const layout = () => `${innerWidth} ${innerHeight} ${!!page.querySelector('.dc-bar [data-act=door]')}`;
  function hints() {
    if (!veil || state !== 'cam') return;
    laid = layout();
    const door = page.querySelector('.dc-bar [data-act=door]')?.getBoundingClientRect(), wide = innerWidth > innerHeight, mid = innerWidth / 2, half = veil.firstElementChild.offsetWidth / 2, was = tag.hidden;
    tag.hidden = false;
    const { left, right } = tag.getBoundingClientRect(), end = wide ? right + 5 + 2 * half : mid + half;
    for (const el of [veil, tag]) el.style.setProperty('--sit', door?.width && door.left < end + 8 ? `${Math.round(innerHeight - door.top + 8)}px` : 'calc(var(--sa-b, 0px) + 14px)');
    tag.style.setProperty('--up', !wide && right + 5 > mid - half ? '2.4em' : '0em');
    veil.style.setProperty('--at', wide ? `${Math.round(right + 5)}px` : '50%');
    veil.style.setProperty('--mid', wide ? '0' : '-50%');
    tag.hidden = was;
  }
  function mark(now) {
    if (now === state) return;
    state = now;
    if (page && now === 'cam') hush();
    hints();
    if (page) { if (now) page.documentElement.dataset.arrive = now; else delete page.documentElement.dataset.arrive; }
  }
  function score(station, error, minutes) {
    const tone = verdict(error, tolerance), missed = own && (cue === null || froze());
    scored = error; life = STAY;
    add = missed ? WORST : Math.min(WORST, Math.round(Math.abs(cue ?? 0) * 100));
    streak = tone === 'spot' && !(own && cue === null) ? run + 1 : 0;
    ticket.show({ station, tone, error, tolerance, late: timed ? minutes : null, run: streak, flip: cam()?.can?.() && cam().side < 0, ...(own && { cue, froze: daily && froze() }), ...(daily && { sum: sum + add }), sharp });
    sound(tone);
    if (tone === 'spot') globalThis.navigator?.vibrate?.([18, 40, 30]);
    return tone;
  }
  ready();                                               // 車身與材質先建，之後每站只剩找鏡位

  return {
    get on() { return on; },
    /** 成績牌或月台鏡頭還在畫面上 */
    get showing() { return on || life > 0; },
    /** 在等重播或正在播：行程先停住 */
    get replaying() { return !!reel && !(reel.t < 0 && nudge); },
    /** 重播裡的車速，聲音照它走；沒在播是 null */
    get film() { return on && reel && reel.t < STILL + reel.long ? { v: Math.abs(reel.v), a: reel.a, m: undefined } : null; },
    skip,
    /** 這趟結束了，成績頁要出來：牌子馬上收掉 */
    drop() { life = 0; ticket.drop?.(); },
    /** 牌子還在的話，明細多一行 */
    add: (label, value) => ticket.add(label, value),
    /** 玩家按了開門：重播演到一半就直接看開門，還沒開始播的照播 */
    go() { if (on && reel) { land(); reel = null; } },
    /** 每格一次。dt 是真實秒；same：車窗頁跟這裡在同一段 */
    update(snap, dt, same = true) {
      tolerance = snap.tolerance ?? tolerance;
      const { phase, leg, toStop: off, input } = snap, stops = leg.stops && !leg.turn, still = phase === 'stopped' && snap.v === 0, fits = Math.abs(off) <= tolerance;
      if (on && !cam()?.on) { on = false; shut = true; reel = null; }   // 玩家按了視角鈕，車窗頁自己收的
      if (life > 0 && (life -= dt) <= 0) ticket.hide();
      nudge = input.power > 0;
      if (input.emergency) close();                        // 把前面的路還給玩家看
      if (stops && same && /running|stopped/.test(phase)) record(snap);
      if (phase === 'running' && stops && same && !asked && off < READY) { asked = true; ready(); }

      if (phase === 'running' && scored !== null && Math.abs(snap.v) > 0.1) { scored = null; life = 0; ticket.hide(); close(); }   // 停妥了又自己挪
      rest = still ? rest + dt : 0;
      if (rest > 0 && rest <= dt) late = snap.late;
      if (still && stops && !fits) close();                // 要補位，鏡頭馬上還給玩家
      if (still && stops && fits && scored === null && rest >= SETTLE) {
        const spot = score(leg.to, -off, late) === 'spot';
        if (!input.emergency && !leg.final) start(spot);   // 任務的最後一站直接結算，不播月台
        if (on) land();
      } else if (reel && still) play(dt);
      if (tag) hide(tag, !(on && reel && reel.t < STILL + reel.long));

      since = /opening|dwell|finished/.test(phase) ? since + dt : 0;
      if (on && phase === 'opening' && crew === '') { crew = 'wait'; open('doors'); }
      if (on && crew === 'wait' && since >= HALF) {
        crew = 'walk';
        Promise.resolve(cam().board?.(2)).catch(() => {}).then(() => { if (crew === 'walk') crew = 'done'; });
      }
      // 前面不通、標準級等開車：看完上下車就回去，不等關門
      if (on && phase === 'dwell' && !leg.last && (since > HALF + LONG || (crew === 'done' && since > HALF + WATCH))) { shut = true; close(); }
      if (veil) hide(veil, !on && !reel);
      if (on && veil && (count++ % 30 === 0 || layout() !== laid)) hints();
      mark(on ? 'cam' : scored !== null && /stopped|opening|dwell|finished/.test(phase) ? 'stay' : '');
    },
    event(type, data) {
      if (type === 'cue') cue ??= data.late;             // 停短了往前挪再煞一次，照第一下算
      else if (type === 'arrive') {                      // 開門了，位置不會再變。停在範圍外、車長照樣開門的，這時才出牌
        if (scored === null || Math.abs(scored - data.error) > 0.01) score(data.station, data.error, data.late);
      } else if (type === 'violation' && data.kind === 'missed') run = 0;
      else if (type === 'leg') {
        close();
        if (veil) veil.hidden = true;
        if (scored !== null) { run = streak; sum += add; }
        asked = shut = seen = false; tape = []; cue = scored = null; since = add = 0; crew = '';
        mark('');
      }
    },
    destroy() {
      if (on) cam()?.close({ fade: 0 });
      on = false;
      mark('');
      veil?.remove(); tag?.remove();
      ticket.destroy();
    },
  };
}
