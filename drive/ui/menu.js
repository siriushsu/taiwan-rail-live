// 選單：路線 → 車種 → 出發。openMenu() 回傳開車設定。
import { loadLines } from '../core/lines.js';
import { daily, loadBook } from '../core/daily.js';
import { takeover } from '../core/takeover.js';
import { inTainan, underground } from '../core/track.js';
import { callsAt, endsAt, loadHalts, patternOf, usualHalts } from '../core/halts.js';
import { status, suggest } from '../core/unlock.js';
import { ownTrains } from '../core/depot.js';
import { ownPicture } from './own-pic.js';
import { markOf } from '../core/score.js';
import { GROUPS } from '../data/unlocks.js';
import { VEHICLES, SCENE_ONLY, byId, lineStatus, withConsist } from '../data/vehicles.js';
import { goalText } from './coach.js';
import { adopt, commit, look, rival, settled } from '../core/rank.js';
import { HARD, dateOf, isWeek, later, monday, prize as points, weeklies, weekly } from '../core/weekly.js';
import { before, boardList, comeBack, crewCard, dayPlace, dues, explain, holdBox, homeNote, prizes, raceChoice, sends, shift, todayLine, weekBest, whenOpen, yesterdayLine } from './rank.js';
import { recommendation } from './recommend.js';
import { musicButton } from './music.js';
import { sidewaysSwitch, sidewaysTip } from './sideways.js';
import { offlineNote, offlineRow } from './offline.js';
import { carsOf, look as lookOffline, offline } from '../core/offline.js';
import { accountLine, accountPage } from './account.js';
import { account, hurry, listen } from '../core/account.js';
import { inApp, onBack, post, ready, consumeEntry } from '../core/app.js';
import { dutyBrief, dutyPicker } from './duty.js';
import { hasDuty } from '../core/duty.js';
import { answer, catchupBrief, catchupList } from './catchup.js';
import { createLedger } from '../core/catchup.js';
import { SCENES, createBook, sceneById } from '../core/free.js';
import { PLACES, WAYS, ahead, begin, sections, starts, stint } from '../core/ring.js';
import { HOME, wayOf } from '../core/roam.js';
import { ringMap } from './free.js';
import { limitsOn, setLimits } from './guide.js';
import { t, lang, pickText, stationName, lineName } from '../i18n/index.js';

const PREFS = 'railisland.drive.menu', VERSION = 3;        // 3：預設改成輕鬆
const PEDALS = ['easy', 'own'];                            // 用三顆鈕開的難度
const TIMES = { dawn: 6 * 3600, day: 10 * 3600, dusk: 17 * 3600 + 1200, night: 20 * 3600 };
const NO_GARAGE = new Set(['tscdiema', 'tscvictory', 'cr381a', 'xmas-sleigh']);   // 車庫沒有這幾款，只能在這裡玩到
const SHORT_RUN = 3;                                      // 先替他選好的那一段最多開幾站
// 「馬上開一段」從這幾條挑
const HOT = ['tra-south-link-b', 'tra-yilan-a', 'tra-pingxi-a', 'tra-neiwan-b', 'tra-jiji-a', 'tra-taitung-b', 'tra-coast-a', 'afr-main-1-a', 'tsc-xihu-a', 'mrt-BR-b', 'krtc-C-a', 'ntdlrt-VB-b', 'ntalrt-K-b'];
const COVER = ['emu500', '700t', 'dl39', 'c371', 'dr1000'];   // 「挑一款車」那顆鈕上的圖，都是一開始就能開的，寬的螢幕才放得下後面幾款
const GROUP = Object.fromEntries(GROUPS.flatMap(g => g.cars.map(([, id]) => [id, g.id])));
// 與教學、任務的設定同一種格式；'auto' 表示沿線即時天氣。
const WEATHER = {
  clear: { cloud: 0, rain: 0, fog: 0 }, overcast: { cloud: 1, rain: 0, fog: 0 },
  rain: { cloud: 1, rain: 0.6, fog: 0 }, fog: { cloud: 0.7, rain: 0, fog: 0.9 },
};

export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'color') el.style.setProperty('--line-color', value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...kids.flat(Infinity).filter(k => k !== null && k !== undefined && k !== false));
  return el;
}

// 打勾、叉叉這類記號畫成線條圖
const lineIcon = d => {
  const el = h('span', { class: 'dm-ic', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
  return el;
};
// 車的小圖，scripts/build_drive_thumbs.mjs 用車庫的車模拍的。line＝開在哪條路線：橋頭的日立、烏樹林的德馬是另一種塗裝
const coat = (id, line) => id === 'tschitachi' && /^tsc-qiaotou/.test(line) ? 'q' : id === 'tscdiema' && /^tsc-wushulin/.test(line) ? 'w' : '';
export const picture = (v, line) => v && (v.mine ? ownPicture(v) : h('img', { class: 'dm-pic', src: `img/train/${v.id}${coat(v.id, line)}.webp`, alt: '', loading: 'lazy', width: 520, height: 220 }));
// 有括號的站名只在空格和括號前面換行：Safari 會斷在左括號後面，Chrome 會斷在詞中間
export const unsplit = name => { const s = stationName(name); return s.includes('(') ? s.match(/ |\(?[^ (]+/g).flatMap(w => w === ' ' ? w : [h('wbr'), h('span', { class: 'dm-word' }, w)]) : [s]; };
// 起訖站中間畫一段路線色，跟站牌一樣
export const ends = (a, b, extra) => h('p', { class: 'dm-ends' }, h('b', null, unsplit(a)), h('i', { 'aria-label': '－' }), h('b', null, unsplit(b)), extra);

export const dateText = date => new Intl.DateTimeFormat(lang, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(date));
/** 0.01 秒的整數寫成秒 */
export const seconds = gap => (gap / 100).toFixed(2);

// 句子裡用的短名：EMU300 義大利製自強號只寫 EMU300。同代號不只一款的（EMU900 救援綠）寫全名
const code = v => /^[A-Z]+\d+[A-Z]?\b/.exec(pickText(v.name))?.[0];
const shortName = v => VEHICLES.filter(x => code(x) === code(v)).length === 1 ? code(v) : pickText(v.name).replace(/\s*[（(].*$/, '');
// 一塊一塊放，換行就不會斷在詞中間。中文句子在字典裡用 \u200b 隔開，車名在代號後面、括號前面斷
export const bits = text => text.split(/\u200b+/).flatMap(x => [h('span', { class: 'dm-bit' }, x.trimEnd()), x.endsWith(' ') && ' ']);
export const nameBits = v => bits(vehicleName(v).replace(/[號号形](?=[^ ])| (?=[\u3040-\u30ff\u4e00-\u9fff\d])(?![號系型])|(?=（)/g, '$&\u200b'));
// 條件的字。at 是這款車看的那條線；同一組裡說法不同的車，鍵的後面加它的代號
const goalWords = (group, part, n, id) => t(`unlock.${group}.${part}${brief(`unlock.${group}.${part}.${id}`) && `.${id}`}`, { n, name: shortName(byId(id)), at: brief(`unlock.${group}.at.${id}`) });
/** 「再開 2 趟就能開 EMU300」，全拿到了是空字串。吃 core/unlock.js 的 status()，顯示時用 bits() */
export const nextUp = ({ near }) => near ? t('menu.near', { left: goalWords(near.group, 'left', near.left, near.id), name: shortName(byId(near.id)) }) : '';
/** 這款車能開的路線，跑過的在前：四條以內全列，再多就列前三條跟總數。lines 是 loadLines() 的結果，沒有就是空字串。顯示時用 bits() */
export function runsOn(v, lines) {
  const on = (lines ?? []).map(l => ({ l, how: lineStatus(v, l.dirs[0].id) })).filter(x => x.how), real = on.filter(x => x.how === 'real');
  const names = list => [...new Set(list.map(({ l }) => l.name.includes('（') ? lineName(l.name).replace(/ ?[（(].*/, '') : lineName(l.name)))], all = names([...real, ...on]), systems = [...new Set(on.map(x => lineName(x.l.system)))];
  if (!all.length) return '';
  const some = all.length <= 4 ? all : (real.length ? names(real) : all).slice(0, 3), at = some.join(/zh|ja/.test(lang) ? '、\u200b' : ', \u200b');
  return `${systems.length === 1 && systems[0] !== all[0] ? `${systems[0]}・\u200b` : ''}${some.length < all.length ? t('menu.onMore', { at, n: all.length, more: all.length - some.length }) : at}`;
}
const doneOf = ids => GROUPS.flatMap(({ id, cars }) => cars.filter(([, car]) => ids.includes(car)).map(([n, car]) => ({ v: byId(car), done: goalWords(id, 'done', n, car) })));
/** 剛拿到的車，一張硬票，好幾款也併在一起。drive(車款代號)：按了「開它」。lines：路線目錄，寫這款車在哪些線開 */
export function prize(ids, drive, lines) {
  const got = doneOf(ids), where = v => { const at = runsOn(v, lines); return at && h('p', { class: 'dm-on' }, bits(t('got.on', { at }))); };
  return got.length > 0 && h('section', { class: `dm-hard dm-new-car${got.length > 1 ? ' dm-many' : ''}` },
    h('p', { class: 'dm-new' }, t(got.length > 1 ? 'got.many' : 'got.title', { n: got.length })),
    got.map(({ v, done }) => h('div', null, picture(v), h('div', null, h('h2', null, nameBits(v)), h('p', null, got.length > 1 ? done : t('got.why', { done })), where(v)),
      h('button', { type: 'button', class: 'dm-back', 'aria-label': `${t('got.drive')}：${vehicleName(v)}`, onclick: () => drive(v.id) }, t('got.drive')))));
}
/** 達成了，但車本來就能開：各一行字 */
export const praise = ids => doneOf(ids).map(({ done }) => h('p', { class: 'dm-near dm-praise' }, t('got.reached', { done })));

const optional = path => import(path).catch(e => { console.warn(path, e.message); return null; });

let cache;
const loadData = () => cache ??= (async () => {
  const [lines, vehicles, services, lessons, missions, bank, book, halts] = await Promise.all([
    loadLines(), optional('../data/vehicles.js'), optional('../core/services.js'),
    optional('../core/lessons.js'), optional('../core/missions.js'), optional('../audio/bank.js'), loadBook(), loadHalts(),
  ]);
  if (!vehicles?.VEHICLES?.length) throw new Error('vehicles');
  return {
    lines, vehicles: vehicles.VEHICLES, byId: vehicles.byId, status: vehicles.lineStatus, consists: vehicles.consistsFor, systems: vehicles.SYSTEMS, services,
    lessons: lessons?.LESSONS ?? lessons?.lessons ?? [],
    missions: missions?.MISSIONS ?? missions?.missions ?? [],
    credits: Object.values(bank?.CREDITS ?? {}), book, halts,
  };
})().catch(e => { cache = null; throw e; });

export function taipeiNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map(p => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, sec: parts.hour * 3600 + parts.minute * 60 };
}
const clockText = sec => `${String(Math.floor(sec / 3600) % 24).padStart(2, '0')}:${String(Math.floor(sec / 60) % 60).padStart(2, '0')}`;

function loadPrefs() {
  const base = { assist: 'easy', simple: false, events: false, weather: 'auto', vehicles: {} };
  try {
    const { v, assist, simple, ...rest } = JSON.parse(localStorage.getItem(PREFS));
    // 第 2 版的「標準」是當時的預設，看不出有沒有選過，也換成新的預設
    return { ...base, ...rest, ...(v >= 2 && { simple }), ...((v === VERSION || v === 2 && assist !== 'standard') && { assist }) };
  } catch { return base; }
}
function savePrefs(s) {
  const { assist, simple, events, weather, vehicles } = s;
  try { localStorage.setItem(PREFS, JSON.stringify({ v: VERSION, assist, simple, events, weather, vehicles })); } catch {}
}

// 姓名標示的授權要附條款網址
const licenseUrl = name => {
  const [, by, version] = /^CC (BY\S*) ([\d.]+)$/.exec(name) ?? [];
  return by ? `licenses/${by.toLowerCase()}/${version}/` : { 'CC0 1.0': 'publicdomain/zero/1.0/', 'Public Domain Mark 1.0': 'publicdomain/mark/1.0/' }[name];
};
const norm = s => String(s).toLowerCase().replace(/臺/g, '台').replace(/\s+/g, '');
const isLoop = dir => dir.stations[0].name === dir.stations.at(-1).name;
const kmOf = (dir, a = 0, b = dir.stations.length - 1) => Math.abs(dir.stations[b].s - dir.stations[a].s) / 1000;
const km = n => n < 10 ? n.toFixed(1) : String(Math.round(n));

const vehicleName = v => pickText(v.name);
// 教學沒有簡介，字典沒這個鍵就不顯示。
const brief = key => t(key) === key ? '' : t(key);
function sourceTag(vehicle, field) {
  const src = vehicle.src?.[field];
  const tag = typeof src === 'string' ? src : src?.tag ?? src?.kind ?? src?.type;
  if (['public', 'derived', 'game'].includes(tag)) return tag;
  return /^https?:/.test(tag || '') || src?.url ? 'public' : 'game';
}

// 從別的 App 裡面打開（判斷式跟主站 index.html 的「App 內建瀏覽器逃生提示」一樣）：回 App 的名字，認不出是哪個回空字串，不是就回 null
const INSIDE = [[/\bLine\//i, 'LINE'], [/\bBarcelona\b/i, 'Threads'], [/Instagram/i, 'Instagram'], [/FBAN|FBAV|FB_IAB/i, 'Facebook'], [/MicroMessenger/i, 'WeChat'], [/musical_ly|Bytedance/i, 'TikTok']];
export function inside() {
  const ua = navigator.userAgent, known = INSIDE.find(([app]) => app.test(ua));
  if (inApp || navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches) return null;
  const ios = /iPhone|iPad|iPod/.test(ua) && /AppleWebKit/i.test(ua) && !/\bSafari\/|CriOS|FxiOS|EdgiOS/i.test(ua), android = /Android/i.test(ua) && /;\s?wv\)/.test(ua);
  return known ? known[1] : ios || android ? '' : null;
}

/** 網址上帶的車用過就拿掉。橫著開時外框的網址也要拿，不然重新整理又回到那班車；?app=1 要留著 */
export function tidy() {
  consumeEntry();
  history.replaceState(history.state, '', location.pathname);
  if (top !== self && !/[?&]app=1\b/.test(top.location.search)) top.history.replaceState(top.history.state, '', top.location.pathname);
}

/** iPhone 轉方向以後，按鈕裡的字會留在轉之前的行數，掉出格子外。寬度變了就整頁重新排一次；回傳的函式用來停止 */
export function relayout(root) {
  let width = root.clientWidth;
  const watch = new ResizeObserver(() => {
    if (!root.clientWidth || width === (width = root.clientWidth)) return;
    const y = window.scrollY, top = root.scrollTop;
    root.style.display = 'none';
    void root.offsetHeight;
    root.style.display = '';
    root.scrollTop = top;
    window.scrollTo(0, y);
  });
  watch.observe(root);
  return () => watch.disconnect();
}

/** progress：core/progress.js 的進度紀錄。from：直接打開這班車的出發頁，參數同網址的 line、stop、sec、no；挑戰給整份設定。wanted：直接替這款車挑路線。scene：自由模式剛開完的那份設定，回到那個情境。rank：true 打開排行榜那一頁，給榜的名字就直接看那個榜。got：剛拿到、還沒說的車 */
export async function openMenu({ root = document.getElementById('menuRoot'), progress, from = null, wanted = null, scene = null, rank = null, hunt = false, got = [] }) {
  if (!root) root = document.body.appendChild(h('div', { id: 'menuRoot' }));
  document.documentElement.lang = lang;
  document.title = `${t('menu.title')}｜${t('menu.brand')}`;
  root.hidden = false;
  root.classList.add('dm');
  document.body.classList.add('menu-open');
  root.replaceChildren(h('p', { class: 'dm-status', role: 'status' }, t('menu.loading')));
  look(taipeiNow().date);                                 // 排名開放了沒，在背景問
  let data;
  try { [data] = await Promise.all([loadData(), lookOffline()]); } catch (e) {
    console.error(e);
    root.replaceChildren(h('div', { class: 'dm-status', role: 'alert' }, h('p', null, t('menu.loadFail')),
      h('button', { class: 'dm-go', type: 'button', onclick: () => location.reload() }, t('menu.retry'))));
    return new Promise(() => {});
  }

  // 自製列車是通行證的，沒有通行證就列得出來、選不了
  let own = [];
  const loadOwn = () => ownTrains().then(list => { own = list; }).catch(e => console.warn('depot', e)), ownOf = id => account.pass && own.find(v => v.id === id) || null;
  await loadOwn();
  data = { ...data, byId: id => ownOf(id) ?? byId(id) };
  const unlocked = p => { const all = status(p); return { ...all, open: id => id.startsWith('my:') ? !!ownOf(id) : all.open(id) }; };

  return new Promise(resolve => {
    let now = taipeiNow(), today = daily(now.date, data), weeks = weeklies(monday(now.date));
    const s = {
      ...loadPrefs(), view: 'lines', page: {}, trail: wanted ? [['lines', {}], ['garage', {}]] : [], mode: 'free', query: '', line: null, dir: null, got,
      fromStop: 0, toStop: 1, vehicleId: null, wanted: byId(wanted), locked: null, consistId: null, service: null, date: now.date, stopping: 'usual', picks: null, cruise: 'none',
      time: now.sec >= 5 * 3600 && now.sec < 22 * 3600 ? 'now' : 'day', task: null, ground: false,
    };
    // 每一頁捲到哪、搜尋了什麼、「其他車種」有沒有打開，返回時還原
    const go = view => { s.page.y = window.scrollY; s.trail.push([s.view, s.page]); s.view = view; s.page = {}; s.got = []; render(); window.scrollTo(0, 0); };
    const back = () => {
      const aside = s.view === 'account';                  // 只是去看通行證，回來時原本選的都還在
      [s.view, s.page] = s.trail.pop() ?? ['lines', {}];
      if (!aside) {
        s.task = null;
        if (s.view !== 'depart' && s.view !== 'duty') { drop(); s.spared = null; }
        if (s.view === 'services') s.mode = 'service';          // 剛才可能改成自由練習了
        if (s.view === 'garage' || s.view === 'records') s.wanted = null;
        if (s.view === 'locked') Object.assign(s, s.locked.spot);
        if (s.view === 'lines' && s.beforePick) Object.assign(s, s.beforePick, { beforePick: null });
        if (s.view === 'lines' && !s.trail.length) { s.mode = 'free'; s.service = null; }
        if (s.view === 'free' || !s.trail.length) s.scene = null;
      }
      if (s.view === 'locked' && unlocked(progress).open(s.locked.v.id)) return back();   // 登入之後這款已經能開了
      render();
      window.scrollTo(0, s.page.y ?? 0);
    };
    // 選單開著過了半夜：日期和今日任務都換成新的一天
    function renew() {
      const old = now.date;
      now = taipeiNow();
      if (now.date === old) return false;
      look(now.date);
      if (s.date === old && !s.service) s.date = now.date;
      today = daily(now.date, data);
      weeks = weeklies(monday(now.date));
      if (s.task?.key) setTask('mission', found(s.task.id === 'weekly' ? weeks.find(x => x.board === s.task.board) ?? weeks[0] ?? today : today));
      return true;
    }
    const wake = () => { if (!document.hidden && renew()) render(); };
    document.addEventListener('visibilitychange', wake);
    const still = relayout(root), mute = onBack(() => { if (s.view === 'lines' && !s.trail.length) post({ type: 'back' }); else back(); });
    // 通行證確認了、別台開的紀錄進來了，就把這一頁重畫。正在打字、正在找車的時候不動
    const deaf = listen(async what => {
      if (what === 'pass') await loadOwn();
      if (root.hidden) return;
      if (!what || what === 'data' && !['records', 'garage', 'vehicles', 'locked', 'scene', 'catchup'].includes(s.view) || root.querySelector('input:focus, select:focus, .dm-quick:disabled')) return;
      if (s.view === 'scene') return synced();
      if (s.view === 'locked' && unlocked(progress).open(s.locked.v.id)) back(); else render();
    });

    const startSec = () => s.time === 'now' ? taipeiNow().sec : TIMES[s.time] ?? s.time;
    // 這趟會不會開過臺南地下化的那兩段站間。照班次開到本線終點時會接著開下一條線，整班車都要看
    const viaTainan = () => (s.service ? s.service.legs.slice(s.service.legs.findIndex(l => l.dirId === s.dir.id && l.legIndex === s.fromStop)).filter(l => l.dirId !== s.dir.id || l.legIndex < s.toStop)
      : Array.from({ length: s.toStop - s.fromStop }, (_, i) => ({ dirId: s.dir.id, legIndex: s.fromStop + i }))).some(l => inTainan(l.dirId, l.legIndex));
    // 挑戰借用選好的那一班車。換別的難度、換車、換線就還原成原本的設定
    const drop = () => { if (s.duty) Object.assign(s, s.duty.before, { duty: null }); };
    function finish() {
      if (renew() && s.task?.key) return render();
      if (s.task?.key) commit(s.task.board);
      let config;
      if (s.task) {
        // 教學與任務照它自己的設定開，站名換成站序。
        config = { ...s.task.config, fromStop: s.fromStop, toStop: s.toStop, ...(s.task.config.free ? { week: s.task } : { [`${s.mode}Id`]: s.task.id, ...(s.task.key && { daily: s.task, via: s.trail.at(-1)?.[0] }) }) };   // via：從哪一頁進來的，開完回那裡
      } else {
        if (!s.beforePick) savePrefs(s);
        config = {
          mode: s.mode, dirId: s.dir.id, fromStop: s.fromStop, toStop: s.toStop, vehicleId: s.vehicleId,
          service: s.service, date: s.date, startSec: startSec(),
          weather: WEATHER[s.weather] ?? 'auto', assist: s.assist, simple: PEDALS.includes(s.assist) || s.simple, events: s.events,
          ...(s.consistId && { consistId: s.consistId }), ...(s.ground && !s.duty && viaTainan() && { ground: true }), ...(!s.service && stopsFor()),
          ...(s.duty && { duty: s.duty, span: s.duty.span, assist: 'real', simple: s.simple, events: false }),
        };
      }
      close(config);
    }
    function close(config) {
      const { mine } = ownOf(config.vehicleId) ?? {};
      if (mine) config = { ...config, vehicleId: mine.modelId, mine };
      document.removeEventListener('visibilitychange', wake);
      still();
      mute();
      deaf();
      root.hidden = true;
      root.replaceChildren();
      document.body.classList.remove('menu-open');
      resolve(config);
    }

    // 馬上開一段：接手一班正在跑、手上也有的車。半夜沒車就開白天的班次，都沒有才不管有沒有拿到
    async function quick({ currentTarget: button }) {
      const words = button.querySelector('span'), { date, sec } = taipeiNow(), { open } = unlocked(progress);
      button.disabled = true;
      words.textContent = t('menu.loading');
      for (const any of [false, true]) for (const at of [sec, TIMES.day]) for (const line of [...HOT].sort(() => Math.random() - 0.5)) {
        const list = await data.services.listServices({ dirId: line, date }).catch(() => []);
        const running = list.filter(x => any || open(x.vehicleId)).flatMap(({ no, legs }) => legs.filter(l => l.dirId === line && l.dep < at && at < l.arr).map(l => ({ line, stop: l.legIndex, sec: at, ...(no && { no }) })));
        const config = running.length && await takeover(new URLSearchParams(running[Math.floor(Math.random() * running.length)]), { date });
        if (!button.isConnected) return;                   // 等的時候去了別頁
        if (config) return close(config);
      }
      button.disabled = false;
      words.textContent = t('menu.quick.none');
    }

    function chooseDir(line, dir, fromStop = 0, car = s.wanted) {
      if (s.scene?.any) return openRoam(dir, fromStop);
      drop();
      s.line = line;
      s.dir = dir;
      const last = dir.stations.length - 1;
      s.fromStop = Math.min(fromStop, last - 1);
      s.toStop = null;                                      // 選了車才知道停哪些站
      s.vehicleId = null;
      s.consistId = null;
      s.service = null;
      if (s.mode === 'service') go('services');
      else if (offline()) useVehicle(byId(carsOf(dir.id)[0]));
      else if (car && data.status(car, dir.id)) useVehicle(car);
      else go('vehicles');
    }

    // ── 停哪些站 ──
    // 這款車平常停的站名；每站都停的是 null，貨車中途不停是空的
    const haltsOf = (v, dir, set) => v ? usualHalts(data.halts, withConsist(v, set), dir.id, dir.stations) : null;
    const carNow = () => ownOf(s.vehicleId) ?? data.byId(s.vehicleId);
    // 現在選的停法會停的站名，null 是每站都停。題目照它寫好的，沒寫就照平常的停法
    function calling() {
      const usual = haltsOf(carNow(), s.dir, s.task?.config.consistId ?? s.consistId), how = s.task ? s.task.config.stops ?? 'usual' : s.stopping;
      return Array.isArray(how) ? how : { usual, all: null, none: [], pick: [...s.picks ?? []] }[how];
    }
    /** 這一趟停在第幾站 */
    const callsNow = () => s.service ? s.service.legs.filter(l => l.dirId === s.dir.id && l.legIndex >= s.fromStop && l.legIndex < s.toStop && (l.stops || l.legIndex + 1 === s.toStop)).map(l => l.legIndex + 1)
      : callsAt(s.dir.stations, calling(), s.fromStop, s.toStop);
    /** 交給 buildRun() 的 stops：照平常的停法就不寫 */
    function stopsFor() {
      const st = s.dir.stations, how = s.stopping;
      return how === 'usual' ? {} : { stops: how === 'pick' ? st.slice(s.fromStop + 1, s.toStop).map(x => x.name).filter(x => s.picks.has(x)) : how };
    }
    // 可以在哪幾站收尾：不是每站都停的車，收在它平常會停的站
    const endings = (list, dir, from) => endsAt(dir.stations, list?.length ? list : null, from);
    // 先替他選好的那一段：每站都停的車開三站；自強號、高鐵一站就很遠，一到三站，夠遠就好
    function shortRun(v, dir, set, from) {
      if (data.services.untimed(dir.id)) return 1;      // 裝車場隔得遠，先開到下一處就好
      const list = haltsOf(v, dir, set), last = endings(list, dir, from), far = v.vmaxKmh / 10;
      const n = list?.length ? last.findIndex(i => kmOf(dir, from, i) >= far) + 1 || SHORT_RUN : SHORT_RUN;
      return Math.min(n, SHORT_RUN, last.length);
    }

    const usualSet = (v, dir) => { const sets = data.consists(v, dir.id); return (sets?.find(c => c.default) ?? sets?.[0])?.id ?? null; };
    function useVehicle(v, to = null) {
      drop();
      s.vehicleId = v.id;
      s.consistId = usualSet(v, s.dir);
      Object.assign(s, { stopping: 'usual', picks: null });
      // 換了車，收尾的站也要是它會停的
      if (s.mode === 'free' && !s.scene) {
        const last = endings(haltsOf(v, s.dir, s.consistId), s.dir, s.fromStop);
        s.toStop = to ?? (s.toStop === null ? last[shortRun(v, s.dir, s.consistId, s.fromStop) - 1] : last.find(i => i >= s.toStop) ?? last.at(-1));
      }
      s.vehicles = { ...s.vehicles, [s.line.key]: v.id };
      if (s.scene) return toScene();
      go('depart');
    }

    const header = (title, step, sub) => h('header', { class: 'dm-head' },
      s.view === 'lines' && !s.trail.length
        ? inApp ? h('button', { class: 'dm-back', type: 'button', onclick: () => post({ type: 'back' }) }, t('menu.home')) : h('a', { class: 'dm-back', href: '../', target: '_top' }, t('menu.home'))
        : h('button', { class: 'dm-back', type: 'button', onclick: back }, t('menu.back')),
      h('div', { class: 'dm-plate' },
        h('h1', null, title),
        h('p', null, sub ?? (step ? t('menu.step', { n: step }) : t('menu.brand')))), musicButton(s.view !== 'account' && (() => go('account'))));

    const heading = (line, dir, extra) => h('div', { class: 'dm-current', color: line.color },
      h('strong', null, h('i', { class: 'dm-tag', 'aria-hidden': 'true' }), lineName(line.name)),
      h('span', null, extra ?? directionLabel(dir, line)));

    function directionLabel(dir, line) {
      if (isLoop(dir)) return t(line.dirs.indexOf(dir) ? 'menu.counter' : 'menu.clockwise');
      return t('menu.to', { name: stationName(dir.stations.at(-1).name) });
    }

    // ── 第 1 步：路線 ──
    function lineRows() {
      const q = norm(s.query);
      const out = [];
      let system = null;
      for (const line of data.lines) {
        if (offline() ? !carsOf(line.dirs[0].id) : s.wanted && !data.status(s.wanted, line.dirs[0].id) || s.scene?.lines && !s.scene.lines.test(line.dirs[0].id)) continue;
        const stations = line.dirs[0].stations;
        const named = !q || [line.name, lineName(line.name), line.system, lineName(line.system)].some(x => norm(x).includes(q));
        const hit = named ? null : stations.find(st => [st.name, stationName(st.name), st.code || ''].some(x => norm(x).includes(q)));
        if (!named && !hit) continue;
        if (line.system !== system) {
          system = line.system;
          out.push(h('h2', null, lineName(system)));
        }
        const first = stations[0].name, last = stations.at(-1).name;
        out.push(h('article', { class: 'dm-line', color: line.color },
          h('h3', null, lineName(line.name)),
          ends(first, last),
          h('p', { class: 'dm-meta' }, t('menu.lineInfo', { n: stations.length, km: km(kmOf(line.dirs[0])) }),
            data.services.untimed(line.dirs[0].id) && `・${t('menu.cane')}`, hit ? `・${t('menu.fromStation', { name: stationName(hit.name) })}` : ''),
          h('div', { class: 'dm-dirs' }, line.dirs.map(dir => {
            let from = hit ? dir.stations.findIndex(st => st.name === hit.name) : 0;
            if (from < 0 || from >= dir.stations.length - 1) from = 0;
            return h('button', { type: 'button', 'data-dir': dir.id, onclick: () => chooseDir(line, dir, from) }, directionLabel(dir, line));
          })), !s.wanted && !s.scene && s.mode === 'free' && offlineRow(line.dirs[0].id)));
      }
      return out.length ? out : [h('p', { class: 'dm-status' }, t('menu.noMatch'))];
    }

    // 走原有的確認頁，推薦的難度、天氣和車款只用在這一趟。
    function choosePick(pick, level) {
      const { line, dir, vehicle, fromStop, toStop, consistId, service, duty } = pick;
      const { time, weather, events, assist, simple, date } = s;
      s.beforePick = { time, weather, events, assist, simple, date };
      Object.assign(s, { line, dir, vehicleId: vehicle.id, fromStop, toStop, consistId, service: null, mode: 'free', stopping: 'usual', picks: null,
        assist: duty ? 'real' : level, time: 'day', weather: 'clear', simple: false, events: false, date: now.date });
      if (duty) {
        const before = { mode: 'free', service: null, fromStop, toStop, vehicleId: vehicle.id, consistId, date: now.date };
        Object.assign(s, { service, date: duty.date, mode: 'service', duty: { ...duty, before } });
      }
      go('depart');
    }

    function viewLines() {
      if (s.scene) return viewSceneLines();
      const list = h('div', { class: 'dm-list' }, lineRows()), all = unlocked(progress), near = nextUp(all);
      const entry = (label, action) => h('button', { type: 'button', onclick: action }, t(label));
      if (offline()) return [header(t('menu.title'), 1), sidewaysTip(), offlineNote(), list, sidewaysSwitch('dr-side')];
      return [
        header(t(s.mode === 'service' ? 'menu.service' : 'menu.title'), s.wanted ? 2 : 1),
        sidewaysTip(),
        prize(s.got, id => { s.trail.push(['lines', {}]); s.view = 'garage'; wantCar(data.byId(id)); }, data.lines),
        s.mode === 'free' && !s.wanted && recommendation({ data, progress, all, preference: s.assist, page: s.page, date: now.date, choose: choosePick, quick }),
        s.mode === 'free' && !s.wanted && h('button', { type: 'button', class: 'dm-garage', onclick: () => go('garage') },
          h('span', null, h('b', null, t('menu.garage')), h('small', null, bits(t(near ? 'menu.garage.near' : 'menu.garage.d', { n: all.owned, near })))), COVER.map(id => picture(data.byId(id)))),
        s.mode === 'free' && !s.wanted && h('button', { type: 'button', class: 'dm-garage dm-play', 'data-catchup': '', onclick: () => go('catchup') }, h('span', null, h('b', null, t('catchup.t')), h('small', null, t('catchup.home')))),
        s.mode === 'free' && !s.wanted && h('button', { type: 'button', class: 'dm-garage dm-play', onclick: () => go('free') }, h('span', null, h('b', null, t('free.title')), h('small', null, t('free.home')))),
        s.mode === 'free' && !s.wanted && whenOpen(h('button', { type: 'button', class: 'dm-garage dm-play', 'data-rank': '', onclick: () => go('rank') }, h('span', null, h('b', null, t('board.title')), homeNote()))),
        s.mode === 'service' ? h('p', { class: 'dm-note' }, t('menu.serviceHint')) : !s.wanted && h('nav', { class: 'dm-entries' },
          entry('menu.lesson', () => go('lesson')),
          entry('menu.mission', () => go('mission')),
          entry('menu.service', () => { s.mode = 'service'; go('lines'); }),
          entry('menu.records', () => go('records'))),
        s.mode === 'free' && !s.wanted && h('div', { class: 'dm-list dm-today' }, taskRow('mission', found(today), true)),
        s.wanted && h('button', { type: 'button', class: 'dm-only', onclick: () => { s.wanted = null; render(); } },
          t('menu.only', { name: vehicleName(s.wanted) }), lineIcon('M6 6l12 12M18 6L6 18')),
        h('input', {
          type: 'search', class: 'dm-search', value: s.query, placeholder: t('menu.search'), 'aria-label': t('menu.search'),
          oninput: e => { s.query = e.target.value; list.replaceChildren(...lineRows()); },
        }),
        list, sidewaysSwitch('dr-side'),
        h('footer', { class: 'dm-foot' }, t('menu.foot'), ' ', h('a', { href: '../ride/credits.txt', target: '_blank' }, t('menu.credits')),
          data.credits.length > 0 && h('button', { type: 'button', onclick: () => go('credits') }, t('menu.licenses'))),
      ];
    }

    // ── 自由模式：挑情境 → 看規則、換路線換車 → 出發 ──
    const book = createBook(progress);
    const allowed = (v, dir) => v && (s.scene?.any || !v.free && data.status(v, dir.id) && !(s.scene?.local && patternOf(v)));   // 雪橇沒有速限、不看號誌，不進情境；被追的慢車每站都停；一直開什麼車都行
    const pool = () => s.scene ? [...data.vehicles, ...SCENE_ONLY] : data.vehicles;   // 還沒載客的新車只有自由模式挑得到
    const carOn = (line, dir) => {
      const all = unlocked(progress), fits = v => allowed(v, dir) && all.open(v.id), last = data.byId(s.vehicles[line.key] ?? null);
      return fits(last) ? last : pool().filter(fits).sort((a, b) => (data.status(b, dir.id) === 'real') - (data.status(a, dir.id) === 'real') || (b.active !== false) - (a.active !== false))[0] ?? null;
    };
    const lineOf = dirId => data.lines.find(l => l.dirs.some(d => d.id === dirId));
    // 環島：現在這一棒從哪站到哪站。沒開過、或開完一圈了，就照選的方向與起站重新開始
    const placeOf = (dir, name) => dir.stations.findIndex(st => st.name === name);
    const onTour = now => !!now && !now.done && now.at !== now.start.at && !s.anew;   // 出發了、還沒停好第一站的，不算開始
    function ringState() {
      const now = book.get('ring', 'now');
      if (onTour(now)) return now;
      const { way, at } = { way: 'ccw', at: '臺北', ...(now && !now.done && { way: now.way, at: now.start.at }), ...s.ring }, from = starts(way).find(x => x.at === at) ?? starts(way)[0], part = sections(way)[from.sec], dir = lineOf(part.dirId).dirs.find(d => d.id === part.dirId);
      const at0 = name => dir.stations[placeOf(dir, name)].s;
      return { ...begin(way, from, (at0(from.at) - at0(part.from)) / (at0(part.to) - at0(part.from))), turn: (now?.turn ?? 0) + !!s.anew };
    }
    function toRing() {
      const part = stint(ringState()), line = lineOf(part.dirId), dir = line.dirs.find(d => d.id === part.dirId), old = data.byId(s.vehicleId);
      const v = allowed(old, dir) ? old : carOn(line, dir);
      Object.assign(s, { line, dir, fromStop: placeOf(dir, part.begin), toStop: placeOf(dir, part.end), vehicleId: v?.id ?? null, consistId: v && usualSet(v, dir) });
    }
    function openScene(scene, { dirId, vehicleId, fromStop = 0, assist } = {}) {
      const own = scene.any && !dirId, now = own && book.get(scene.id, 'now');       // 一直開：從上次開到的地方接著開
      if (now && lineOf(now.dirId)) { dirId = now.dirId; fromStop = now.stop; vehicleId ??= ownOf(now.own)?.id ?? now.car; }
      const [first, car, from] = scene.start, line = lineOf(dirId) ?? lineOf(first), dir = line.dirs.find(d => d.id === dirId) ?? line.dirs.find(d => d.id === first) ?? line.dirs[0], wish = data.byId(vehicleId ?? (dirId ? null : car));
      drop();
      Object.assign(s, { scene, mode: 'free', service: null, wanted: null, line, dir, fromStop: Math.min(dirId ? fromStop : from, dir.stations.length - 2), toStop: dir.stations.length - 1 });
      const v = allowed(wish, dir) && unlocked(progress).open(wish.id) ? wish : carOn(line, dir);
      Object.assign(s, { vehicleId: v?.id ?? null, consistId: v && usualSet(v, dir), level: scene.levels.includes(assist) ? assist : scene.levels.includes(s.assist) ? s.assist : scene.levels[0] });
      s.anew = false;
      s.spot = own ? here() : null;
      if (scene.id === 'ring') toRing();
      go('scene');
      hurry();
    }
    const here = () => `${s.dir.id} ${s.fromStop}`;
    // 別台的紀錄進來了：環島換成最新的進度；一直開還沒動過起點的，也換成最後開到的地方
    function synced() {
      const { length } = s.trail;
      if (s.scene.id === 'ring') toRing();
      else if (s.scene.any && s.spot === here() && book.get(s.scene.id, 'now')) { openScene(s.scene); s.trail.length = length; return; }
      render();
    }
    // 換好路線或車：回到同一頁，不再疊一層
    function toScene() {
      const at = s.trail.findIndex(([view]) => view === 'scene');
      if (at >= 0) s.trail.length = at;
      Object.assign(s, { view: 'scene', page: {}, ...(s.scene.id !== 'ring' && { toStop: s.dir.stations.length - 1 }) });
      render();
      window.scrollTo(0, 0);
    }
    const viewFree = () => [
      header(t('free.title'), null, t('free.tag')),
      h('p', { class: 'dm-brief' }, t('free.d')),
      h('div', { class: 'dm-list' }, SCENES.map(scene => h('button', { type: 'button', class: 'dm-line dm-scene', 'data-scene': scene.id, onclick: () => openScene(scene) },
        h('strong', null, t(`${scene.id}.t`)), h('span', null, t(`${scene.id}.d`))))),
    ];
    function viewSceneLines() {
      const list = h('div', { class: 'dm-list' }, lineRows());
      return [header(t('free.pickLine'), null, t(`${s.scene.id}.t`)), s.wanted && h('button', { type: 'button', class: 'dm-only', onclick: () => { s.wanted = null; render(); } }, t('menu.only', { name: vehicleName(s.wanted) }), lineIcon('M6 6l12 12M18 6L6 18')),
        h('input', { type: 'search', class: 'dm-search', value: s.query, placeholder: t('menu.search'), 'aria-label': t('menu.search'), oninput: e => { s.query = e.target.value; list.replaceChildren(...lineRows()); } }), list];
    }
    function viewRing() {
      const { scene, line, dir } = s, vehicle = data.byId(s.vehicleId), saved = book.get('ring', 'now'), going = onTour(saved), state = ringState(), part = stint(state), laps = book.get('ring', 'laps'), names = dir.stations.slice(s.fromStop + 1, s.toStop + 1).map(x => x.name);
      const pick = at => { s.ring = { ...s.ring, ...at }; toRing(); render(); };
      const from = h('select', { onchange: e => pick({ at: e.target.value }) }, starts(state.way).map(x => h('option', { value: x.at }, stationName(x.at))));
      from.value = state.start.at;
      const over = h('button', { type: 'button', class: 'dm-back', onclick: () => { if (over.dataset.sure) { s.anew = true; s.ring = null; toRing(); render(); window.scrollTo(0, 0); } else { over.dataset.sure = 1; over.textContent = t('ring.sure'); } } }, t('ring.over'));
      const leave = () => { book.set('ring', 'now', ahead(book.get('ring', 'now'), state)); close({
        mode: 'free', free: 'ring', ring: state, dirId: dir.id, fromStop: s.fromStop, toStop: s.toStop, vehicleId: vehicle.id, consistId: s.consistId, service: null, date: now.date, startSec: startSec(),
        weather: 'auto', assist: s.level ?? 'easy', simple: true, events: false, stops: s.halts ? 'all' : part.stops.filter(x => names.includes(x)),
      }); };
      return [
        header(t('ring.t'), null, t('free.tag')),
        h('div', { class: 'fm-page' }, h('div', null,
        h('p', { class: 'dm-brief' }, t('ring.d')),
        !going && h('ul', { class: 'fm-rules' }, [1, 2, 3].map(i => h('li', null, t(`ring.r${i}`, { n: PLACES.length })))),
        h('div', { class: 'dm-ticket dm-ring', color: line.color }, ringMap(state), h('div', null,
          going && h('p', { class: 'dm-ringnow' }, t('ring.now', { i: Math.min(8, state.gone + 1) })), ends(part.begin, part.end), picture(vehicle), h('p', null, vehicle && vehicleName(vehicle)),
          going && h('p', null, `${t('ring.stamps')} ${t('ring.of', { n: state.stamps.length, all: PLACES.length })}`), laps && h('p', null, t('ring.best', laps)))),
        h('div', { class: 'dm-acts dm-swap' }, h('button', { type: 'button', class: 'dm-back', 'data-act': 'car', onclick: () => go('vehicles') }, t('free.car')), going && over)), h('div', null,
        !going && choice('ring.way', WAYS.map(w => [w, t(`ring.${w}`)]), state.way, way => pick({ way })),
        !going && h('label', { class: 'dm-date' }, h('span', null, t('menu.from')), from),
        choice('ring.stops', [[false, t('ring.big')], [true, t('cruise.all')]], !!s.halts, v => { s.halts = v; }),
        levels(scene))),
        h('div', { class: 'dm-bar' }, h('button', { type: 'button', class: 'dm-go', id: 'menuGo', disabled: !vehicle, onclick: leave }, t(going ? 'ring.go' : 'menu.ready'))),
      ];
    }
    const levels = scene => scene.levels.length > 1 && h('fieldset', { class: 'dm-levels dm-two' }, h('legend', null, t('menu.assist')), scene.levels.map(k => h('button', { type: 'button', 'data-level': k, 'aria-pressed': String(s.level === k), onclick: () => { s.level = k; render(); } }, h('b', null, t(`assist.${k}`)), h('span', null, t(`assist.${k}.note`)))));
    // 一直開：起點與方向換了，車不換
    function openRoam(dir, fromStop) {
      Object.assign(s, { line: lineOf(dir.id), dir, fromStop: Math.min(fromStop, dir.stations.length - 2) });
      const v = data.byId(s.vehicleId);
      s.consistId = v && usualSet(v, dir);
      if (s.view !== 'scene') return toScene();
      render();
    }
    function viewRoam() {
      const { scene, line, dir } = s, vehicle = data.byId(s.vehicleId), way = wayOf(dir.id), here = dir.stations[s.fromStop].name, find = id => lineOf(id).dirs.find(d => d.id === id);
      const loop = to => { const list = starts(to), x = list.find(y => y.at === here) ?? list.find(y => y.at === HOME.from), d = find(sections(to)[x.sec].dirId); openRoam(d, placeOf(d, x.at)); };
      // 環島列出每一段的起站；上次停在別站，就把那一站放在最前面
      const spots = way ? starts(way).map(x => { const d = find(sections(way)[x.sec].dirId); return { dir: d, stop: placeOf(d, x.at), name: x.at }; }) : dir.stations.slice(0, -1).map((x, i) => ({ dir, stop: i, name: x.name }));
      let at = spots.findIndex(x => x.dir === dir && x.stop === s.fromStop);
      if (at < 0) { spots.unshift({ dir, stop: s.fromStop, name: here }); at = 0; }
      const start = h('select', { onchange: e => { const x = spots[+e.target.value]; openRoam(x.dir, x.stop); } }, spots.map((x, i) => h('option', { value: String(i) }, stationName(x.name))));
      start.value = String(at);
      const leave = () => close({
        mode: 'free', free: scene.id, dirId: dir.id, fromStop: s.fromStop, toStop: null, vehicleId: vehicle.id, consistId: s.consistId, service: null, date: now.date, startSec: startSec(),
        weather: 'auto', assist: 'easy', simple: true, events: false,
      });
      const toLines = () => { s.query = ''; go('lines'); };
      return [
        header(t('roam.t'), null, t('free.tag')),
        h('div', { class: 'fm-page' }, h('div', null,
        h('p', { class: 'dm-brief' }, t('roam.d')),
        h('ul', { class: 'fm-rules' }, Array.from({ length: scene.rules }, (_, i) => h('li', null, t(`roam.r${i + 1}`)))),
        choice('roam.where', [['ccw', t('roam.ccw')], ['cw', t('roam.cw')], ['line', t('roam.line')]], way ?? 'line', k => (k === 'line' ? setTimeout(toLines) : k !== way && loop(k))),
        h('label', { class: 'dm-date' }, h('span', null, t('menu.from')), start)),
        h('div', null, heading(line, dir, vehicle && vehicleName(vehicle)),
        h('div', { class: 'dm-ticket', color: line.color }, picture(vehicle, dir.id), ends(here, way ? here : dir.stations.at(-1).name), way && h('p', null, t('roam.around'))),
        h('div', { class: 'dm-acts dm-swap' }, !way && h('button', { type: 'button', class: 'dm-back', 'data-act': 'line', onclick: toLines }, t('free.line')), h('button', { type: 'button', class: 'dm-back', 'data-act': 'car', onclick: () => go('vehicles') }, t('free.car'))))),
        h('div', { class: 'dm-bar' }, h('button', { type: 'button', class: 'dm-go', id: 'menuGo', disabled: !vehicle, onclick: leave }, t('menu.ready'))),
      ];
    }
    function viewScene() {
      if (s.scene.id === 'ring') return viewRing();
      if (s.scene.any) return viewRoam();
      const { scene, line, dir } = s, { id } = scene, vehicle = data.byId(s.vehicleId), last = dir.stations.length - 1, record = book.get(id, dir.id);
      const plain = !haltsOf(vehicle, dir, s.consistId)?.length, stopping = !scene.halt || s.cruise === 'usual' && plain ? 'all' : s.cruise;   // 一格電、慢車快跑的規則都是每站停
      const start = h('select', { onchange: e => { s.fromStop = +e.target.value; render(); } }, dir.stations.slice(0, last).map((st, i) => h('option', { value: String(i) }, stationName(st.name))));
      start.value = String(s.fromStop);
      const leave = () => close({
        mode: 'free', free: id, dirId: dir.id, fromStop: s.fromStop, toStop: s.toStop, vehicleId: vehicle.id, consistId: s.consistId, service: null, date: now.date, startSec: startSec(),
        weather: 'auto', assist: s.level ?? 'easy', simple: true, events: false, ...(stopping !== 'usual' && { stops: stopping }),
      });
      return [
        header(t(`${id}.t`), null, t('free.tag')),
        h('div', { class: 'fm-page' }, h('div', null,
        h('p', { class: 'dm-brief' }, t(`${id}.d`)),
        h('ul', { class: 'fm-rules' }, Array.from({ length: scene.rules }, (_, i) => h('li', null, t(`${id}.r${i + 1}`)))),
        heading(line, dir, vehicle && vehicleName(vehicle)),
        h('div', { class: 'dm-ticket', color: line.color }, picture(vehicle, dir.id), ends(dir.stations[s.fromStop].name, dir.stations[last].name),
          record && h('p', null, t(`${id}.best`, { n: record.n, km: km(record.m / 1000) }))),
        h('div', { class: 'dm-acts dm-swap' }, h('button', { type: 'button', class: 'dm-back', 'data-act': 'line', onclick: () => { s.query = ''; go('lines'); } }, t('free.line')), h('button', { type: 'button', class: 'dm-back', 'data-act': 'car', onclick: () => go('vehicles') }, t('free.car'))),
        ), h('div', null, h('label', { class: 'dm-date' }, h('span', null, t('menu.from')), start),
        scene.halt && choice('cruise.halt', [['none', t('cruise.none')], !plain && ['usual', t('menu.stops.usual')], ['all', t('cruise.all')]].filter(Boolean), stopping, v => { s.cruise = v; }),
        levels(scene))),
        h('div', { class: 'dm-bar' }, h('button', { type: 'button', class: 'dm-go', id: 'menuGo', disabled: !vehicle, onclick: leave }, t('menu.ready'))),
      ];
    }

    // ── 資料與授權 ──
    const viewCredits = () => [
      header(t('menu.licenses')),
      h('div', { class: 'dm-list' }, data.credits.map(c => h('article', { class: 'dm-line' },
        h('h3', null, c.url ? h('a', { href: c.url, target: '_blank', rel: 'noopener noreferrer' }, pickText(c.title)) : pickText(c.title)),
        h('p', { class: 'dm-meta' }, pickText(c.author), c.license && '・', c.license && (licenseUrl(c.license)
          ? h('a', { href: `https://creativecommons.org/${licenseUrl(c.license)}`, target: '_blank', rel: 'noopener noreferrer' }, c.license) : pickText(c.license))),
        c.note && h('p', { class: 'dm-meta' }, pickText(c.note))))),
    ];

    // ── 還沒拿到的車 ──
    function goalOf(all, id) {
      const car = all.groups.find(g => g.id === GROUP[id]).cars.find(c => c.id === id);
      return { ...car, group: GROUP[id], left: Math.ceil(car.need - car.have) };
    }
    const needOf = (all, v) => { if (v.mine) return h('span', { class: 'dm-need' }, bits(t('account.locked'))); const { group, left } = goalOf(all, v.id); return h('span', { class: 'dm-need' }, bits(goalWords(group, 'left', left, v.id))); };
    const wantCar = v => { Object.assign(s, { mode: 'free', wanted: v, query: '' }); go('lines'); };
    // spot：從選好的路線點進來的，試開就在那裡；去開別的車再回來也還原
    const lock = v => { const { mode, service, line, dir, fromStop, toStop, vehicleId, consistId } = s; s.locked = { v, spot: { mode, service, line, dir, fromStop, toStop, vehicleId, consistId }, here: ['vehicles', 'services'].includes(s.view) }; go('locked'); };
    const denied = v => (v.mine ? go('account') : lock(v));      // 自製列車沒有解鎖條件，只看通行證

    // 試開哪裡：一段大約 2.5 公里（慢的車近一點），兩三分鐘就到。選好的那一段太長就換同一條線別段，還是太長就換這款車真的在跑的線，條件要去哪幾條就先挑那幾條，試開完數字才會動
    function trialAt({ v, spot, here }) {
      const want = Math.min(2500, v.vmaxKmh * 50), off = (dir, [a, b]) => Math.abs(kmOf(dir, a, b) * 1000 - want);
      // 從一個會停的站開到下一個會停的站，中間通過
      const hops = dir => { const names = haltsOf(v, dir, usualSet(v, dir)), at = dir.stations.map((_, i) => i).filter(i => !names?.length || names.includes(dir.stations[i].name)); return at.slice(1).map((b, k) => [at[k], b]); };
      const near = dir => hops(dir).reduce((a, x) => (a && off(dir, a) <= off(dir, x) ? a : x), null);
      if (here && data.status(v, spot.dir.id)) for (const hop of [hops(spot.dir).find(([a]) => a === spot.fromStop), near(spot.dir)]) if (hop && off(spot.dir, hop) <= want) return { line: spot.line, dir: spot.dir, hop };
      const group = GROUPS.find(g => g.id === GROUP[v.id]), on = group.cars.find(([, id]) => id === v.id)[2] ?? group.on;
      const rank = l => { const how = data.status(v, l.dirs[0].id); return how ? 1 + (how === 'real') + 2 * !!on?.test(l.dirs[0].id.replace(/-[ab]$/, '')) : 0; };
      const line = data.lines.reduce((a, l) => (rank(l) > rank(a) ? l : a)), [dir] = line.dirs;
      return { line, dir, hop: near(dir) ?? [0, 1] };
    }
    function viewLocked() {
      const all = unlocked(progress), { v } = s.locked, { group, need, have } = goalOf(all, v.id), { line, dir, hop: [from, to] } = trialAt(s.locked);
      const next = suggest(group, progress, { lines: data.lines, today: now.date, id: v.id }), tomorrow = next === 'daily' && progress.task(today.key)?.won;
      const tryOut = () => close({
        mode: 'free', trial: true, dirId: dir.id, fromStop: from, toStop: to, vehicleId: v.id, consistId: usualSet(v, dir), service: null, date: s.date, startSec: startSec(),
        weather: 'auto', assist: 'easy', simple: true, events: false,
      });
      const other = e => {
        if (next === 'quick') return quick(e);
        if (next === 'daily') return openTask('mission', found(today));
        const to = data.lines.find(l => l.dirs.some(d => d.id === next.dirId));
        s.mode = 'free';
        chooseDir(to, to.dirs.find(d => d.id === next.dirId), next.fromStop, data.byId(next.vehicleId));
      };
      return [
        header(vehicleName(v), null, t('locked.sub')),
        h('section', { class: 'dm-show' }, picture(v), v.trait && h('p', null, pickText(v.trait))),
        h('section', { class: 'dm-hard' }, h('h2', null, bits(goalWords(group, 'how', need, v.id))), h('p', { class: 'dm-count' }, bits(goalWords(group, 'now', have, v.id))),
          group === 'loco' && !data.byId(next.vehicleId)?.loco && h('p', null, bits(t('unlock.loco.first', { left: goalWords('express', 'left', goalOf(all, 'e200').left, 'e200') })))),
        h('button', { type: 'button', class: 'dm-quick', onclick: tryOut }, h('b', null, t('locked.try')),
          h('span', null, `${lineName(line.name)}・${stationName(dir.stations[from].name)} → ${stationName(dir.stations[to].name)}`)),
        !NO_GARAGE.has(v.id) && h('p', { class: 'dm-note dm-mid' }, t('locked.garage')),
        tomorrow ? h('p', { class: 'dm-note dm-mid' }, t('locked.tomorrow'))
          : h('button', { type: 'button', class: 'dm-back dm-other', onclick: other }, h('span', { role: 'status' }, t(next === 'daily' ? 'locked.daily' : 'locked.other'))),
        h('button', { type: 'button', class: 'dm-back dm-other', onclick: () => go('account') }, t('account.locked')),
        h('p', { class: 'dm-note dm-mid' }, t(inApp ? 'app.locked' : 'locked.note')),
      ];
    }

    // ── 第 2 步：車種 ──
    const isCane = set => set.coach === 'cane' || set.coach === 'caneful';
    const caneLabel = set => t(`menu.consist.${set.coach}`, { total: set.cars, n: set.count });
    function vehicleCard(v, all, dir) {
      // 同一款糖鐵機車在不同路線拉的車不同。用出發時的編組算輛數及性能，點選仍傳原車款。
      const fixedSet = dir && v.system === 'tsc' && data.consists(v, dir.id)?.find(isCane);
      const train = fixedSet ? withConsist(v, fixedSet.id, dir.id) : v;
      const figure = (label, field, value, unit) => value > 0 && h('div', null,
        h('dt', null, t(label)),
        h('dd', null, `${value} ${unit}`, h('small', { class: `dm-src ${sourceTag(v, field)}` }, t(`src.${sourceTag(v, field)}`))));
      const mine = all.open(v.id);
      return h('button', {
        type: 'button', class: 'dm-vehicle', 'data-vehicle': v.id, 'aria-pressed': String(v.id === s.vehicleId), onclick: () => (mine ? useVehicle : denied)(v),
      },
        picture(v, s.dir?.id),
        h('strong', null, nameBits(v)),
        h('span', { class: 'dm-meta' }, [t(`kind.${v.system === 'tsc' ? 'sugar' : v.kind}`), fixedSet ? caneLabel(fixedSet) : v.cars > 0 && t('menu.cars', { n: v.cars }), t(`control.${v.control}`),
          v.driverless && t('menu.driverless'), v.fictional && t('menu.fictional')].filter(Boolean).join('・')),
        mine ? v.trait && h('span', { class: 'dm-trait' }, pickText(v.trait)) : needOf(all, v),
        mine && !v.mine && h('dl', null,
          figure('menu.vmax', 'vmaxKmh', train.vmaxKmh, 'km/h'),
          figure('menu.accel', 'accelKmhs', train.accelKmhs, 'km/h/s'),
          figure('menu.power', 'powerKw', v.powerKw, 'kW')));
    }
    // 這條線開不了的車：回路線頁，只列它能開的路線
    const elsewhere = v => { Object.assign(s, { wanted: v, query: '', view: 'lines', page: {}, trail: [] }); render(); window.scrollTo(0, 0); };
    // 小張的車卡：圖、車名、一行字
    const smallCard = (v, note, pick) => h('button', { type: 'button', class: 'dm-vehicle', 'data-vehicle': v.id, 'aria-pressed': String(v.id === s.vehicleId), onclick: () => pick(v) }, picture(v, s.dir?.id), h('strong', null, nameBits(v)), note);

    // ── 先挑車，再挑它能開的路線 ──
    // 車名、系統名、成就名都搜得到
    const search = (list, q) => list.filter(v => [...v.name, v.id, ...(data.systems[v.system] ?? []), GROUP[v.id] ? t(`unlock.${GROUP[v.id]}.name`) : '', v.mine ? t('menu.own') : ''].some(x => norm(x).includes(norm(q))));
    const searchBox = fill => { const { page } = s; fill(page.find ??= ''); return h('input', { type: 'search', class: 'dm-search', value: page.find, placeholder: t('menu.filter'), 'aria-label': t('menu.filter'), oninput: e => fill(page.find = e.target.value) }); };
    const nothing = () => h('p', { class: 'dm-status' }, t('menu.noMatch'));

    function viewGarage() {
      const list = h('div', { class: 'dm-list dm-shelf' }), all = unlocked(progress);
      const box = searchBox(q => {
        const rows = [['', t('menu.own')], ...Object.entries(data.systems)].flatMap(([id, name]) => {
          const found = search(id ? data.vehicles.filter(v => v.system === id) : own, q).sort((a, b) => all.open(b.id) - all.open(a.id));
          return found.length ? [h('h2', null, pickText(name)), ...found.map(v => h('button', { type: 'button', class: 'dm-vehicle', 'data-vehicle': v.id, onclick: () => (all.open(v.id) ? wantCar(v) : v.mine ? go('account') : lock(v)) },
            picture(v), h('strong', null, nameBits(v)), all.open(v.id) ? v.trait && h('span', { class: 'dm-trait' }, pickText(v.trait)) : needOf(all, v)))] : [];
        });
        list.replaceChildren(...(rows.length ? rows : [nothing()]));
      });
      return [header(t('menu.garage'), null, t('menu.open', { n: all.owned, total: all.total })), box, list];
    }

    // 一直開：全部的車照系統排，不管這條線本來跑不跑得到
    function viewAnyCar() {
      const all = unlocked(progress), list = h('div');
      const box = searchBox(q => {
        const rows = [['', t('menu.own')], ...Object.entries(data.systems)].flatMap(([id, name]) => {
          const found = search(id ? pool().filter(v => v.system === id) : own, q).sort((a, b) => all.open(b.id) - all.open(a.id));
          return found.length ? [h('h2', null, pickText(name)), h('div', { class: `dm-cards${id ? '' : ' dm-own'}` }, found.map(v => vehicleCard(v, all)))] : [];
        });
        list.replaceChildren(...(rows.length ? rows : [nothing()]));
      });
      return [header(t('menu.pickVehicle'), null, t('roam.anyCar')), box, list, h('p', { class: 'dm-note' }, t('src.note'))];
    }

    function viewVehicles() {
      if (s.scene?.any) return viewAnyCar();
      const all = unlocked(progress), card = v => vehicleCard(v, all, s.dir), { page } = s, real = v => data.status(v, s.dir.id) === 'real';
      // 手上能開的在前：上次開的、這條線跑過的、還在跑的。替代的只補到兩款，手上其他的車用小張的卡全部列出來，沒拿到的才收在下面
      const rank = v => 4 * (v.id === s.vehicles[s.line.key]) + 2 * (real(v) || !!v.sceneOnly) + (v.active !== false);
      const ready = pool().filter(v => all.open(v.id) && (s.scene ? allowed(v, s.dir) : data.status(v, s.dir.id))).sort((a, b) => rank(b) - rank(a)).filter((v, i) => real(v) || i < 2);
      const soon = v => all.order.indexOf(v.id) + 1 || VEHICLES.length;      // 最快拿得到的在前
      const later = data.vehicles.filter(v => real(v) && !all.open(v.id) && (!s.scene || allowed(v, s.dir))).sort((a, b) => soon(a) - soon(b));
      // 自製列車排最前面，這條線上次開的那列在第一個；這條線開不了的跟手上其他的車放一起
      const here = v => (s.scene ? allowed(v, s.dir) : data.status(v, s.dir.id)), built = own.filter(here).sort((a, b) => (b.id === s.vehicles[s.line.key]) - (a.id === s.vehicles[s.line.key]));
      const rest = [...s.scene ? [] : own.filter(v => !here(v)), ...pool()].filter(v => !ready.includes(v) && !later.includes(v) && (!s.scene || allowed(v, s.dir))), fresh = progress.data().cars;
      const mine = rest.filter(v => all.open(v.id)).sort((a, b) => (fresh[b.id] ?? 0) - (fresh[a.id] ?? 0)), locked = rest.filter(v => !v.mine && !all.open(v.id)).sort((a, b) => !!data.status(b, s.dir.id) - !!data.status(a, s.dir.id));   // 剛拿到的在前
      const shelf = h('div', { class: 'dm-list dm-shelf' });
      const block = (name, list) => list.length > 0 && [h('h2', null, t(name)), h('div', { class: `dm-cards${list === built ? ' dm-own' : ''}` }, list.map(card))];
      const below = h('div', null, block('menu.later', later), locked.length > 0 && h('details', { class: 'dm-more', open: page.more, ontoggle: e => { page.more = e.target.open; } }, h('summary', null, t('menu.others', { n: locked.length })), h('div', { class: 'dm-cards' }, locked.map(card))));
      const part = (name, list, q, note, pick) => { const found = search(list, q); return found.length ? [h('h2', null, t(name)), ...found.map(v => smallCard(v, note(v), pick))] : []; };
      // 找車的時候每一款都找，沒拿到的那兩段先不放
      const box = searchBox(q => {
        const rows = [
          ...part(q ? 'menu.ours' : 'menu.mineHere', [...(q ? [...built.filter(v => all.open(v.id)), ...ready] : []), ...mine.filter(here)], q, v => v.trait && h('span', { class: 'dm-trait' }, pickText(v.trait)), useVehicle),
          ...part('menu.mineAway', mine.filter(v => !here(v)), q, v => h('span', { class: 'dm-trait' }, bits(runsOn(v, data.lines))), elsewhere),
          ...(q ? part('locked.sub', [...own.filter(v => !all.open(v.id)), ...later, ...locked], q, v => needOf(all, v), denied) : []),
        ];
        shelf.replaceChildren(...(q && !rows.length ? [nothing()] : rows));
        below.hidden = !!q;
      });
      return [
        header(t('menu.pickVehicle'), 2),
        heading(s.line, s.dir),
        block('menu.own', built),
        block('menu.ours', ready),
        rest.length > 0 && [box, shelf],
        below,
        h('p', { class: 'dm-note' }, t('src.note')),
      ];
    }

    // ── 第 3 步：出發 ──
    function choice(label, options, value, set, note) {
      return h('fieldset', null, h('legend', null, t(label)),
        h('div', { class: 'dm-seg' }, options.map(([key, text]) => h('button', {
          type: 'button', 'data-value': key, 'aria-pressed': String(key === value),
          onclick: () => { set(key); render(); },
        }, text))),
        note && h('p', { class: 'dm-note' }, note));
    }

    // 中途停哪些站：平常的停法、每站都停、中途不停，或一站一站自己點
    function stopChoice(usual) {
      const { dir } = s, between = dir.stations.slice(s.fromStop + 1, s.toStop), value = s.stopping !== 'usual' || usual?.length ? s.stopping : usual ? 'none' : 'all';
      const name = x => stationName(x.name), calls = callsNow().slice(0, -1).map(i => dir.stations[i]);
      return h('div', { class: 'dm-stops' },
        choice('menu.stopping', [usual?.length && 'usual', 'all', 'none', 'pick'].filter(Boolean).map(k => [k, t(`menu.stops.${k}`)]), value, k => {
          if (k === 'pick' && s.stopping !== 'pick') { const now = calling(); s.picks = new Set(dir.stations.filter(x => !now || now.includes(x.name)).map(x => x.name)); }   // 從現在的停法開始改
          s.stopping = k;
        }, value === 'usual' && (calls.length ? t('menu.stops.at', { names: calls.map(name).join(/zh|ja/.test(lang) ? '、' : ', ') }) : t('menu.stops.through'))),
        value === 'pick' && h('div', { class: 'dm-seg dm-picks', role: 'group', 'aria-label': t('menu.stops.pick') }, between.map(x => h('button', {
          type: 'button', 'data-stop': x.name, 'aria-pressed': String(s.picks.has(x.name)), onclick: () => { if (!s.picks.delete(x.name)) s.picks.add(x.name); render(); },
        }, name(x)))));
    }

    function viewDepart() {
      const { dir, line } = s;
      const last = dir.stations.length - 1;
      const vehicle = ownOf(s.vehicleId) ?? data.vehicles.find(v => v.id === s.vehicleId), sets = vehicle && data.consists(vehicle, dir.id), santa = vehicle?.id === 'xmas-sleigh';   // 雪橇只有一種開法，不問難度
      const fixed = !!(s.service || s.task);
      const options = (first, end) => dir.stations.slice(first, end + 1).map((st, i) =>
        h('option', { value: String(first + i) }, stationName(st.name)));
      const select = (label, value, first, end, set, only) => {
        const el = h('select', { onchange: e => { set(+e.target.value); render(); } }, options(first, end).filter(o => !only || only.includes(+o.value)));
        el.value = String(value);
        return h('label', null, h('span', null, t(label)), el);
      };
      // 照班次開的可以改從半路的停靠站上車；後面的停靠與終點照舊
      const starts = s.service && !s.task && !s.duty ? data.services.startsOf(s.service, dir.id).filter(i => i < s.toStop) : [];
      const boardAt = i => { s.fromStop = i; s.time = s.service.legs.find(l => l.dirId === dir.id && l.legIndex === i).dep; };
      // 照平常停的車，「3 站」是它停的三站；改成每站都停或不停，就照路線上的站數
      const usual = fixed ? null : haltsOf(vehicle, dir, s.consistId), until = fixed ? [] : endings(s.stopping === 'usual' ? usual : null, dir, s.fromStop);
      const lengths = fixed ? [] : [...new Set([data.services.untimed(dir.id) ? 1 : usual?.length && s.stopping === 'usual' ? shortRun(vehicle, dir, s.consistId, s.fromStop) : SHORT_RUN, SHORT_RUN, 8])].filter(n => n < until.length).map(n => [until[n - 1], t('menu.stops', { n })]).concat([[last, t('menu.whole')]]);
      const calls = callsNow(), passed = s.toStop - s.fromStop - calls.length;
      const cane = sets?.length === 1 && isCane(sets[0]);
      // 虎尾線沒有公開班表。用出發後同一份行車計畫估時，換車或改停靠站時只更新這張票。
      const duration = cane && !s.task && h('span', null);
      if (duration) data.services.buildRun({
        mode: s.mode, dirId: dir.id, vehicleId: s.vehicleId, consistId: s.consistId,
        fromStop: s.fromStop, toStop: s.toStop, startSec: startSec(), date: s.date, ...stopsFor(),
      }).then(run => {
        duration.textContent = '・' + t('intro.about', { n: Math.max(1, Math.round((run.arr - run.dep) / 60)) });
      }).catch(e => console.warn('估計車程', e));
      const advanced = !s.task && h('details', { class: 'dm-more', open: s.advanced, ontoggle: e => { s.advanced = e.target.open; } },
        h('summary', null, t('menu.advanced')),
        !fixed && h('div', { class: 'dm-pair' },
          select('menu.from', s.fromStop, 0, last - 1, v => { s.fromStop = v; s.toStop = Math.max(s.toStop, v + 1); }),
          select('menu.until', s.toStop, s.fromStop + 1, last, v => { s.toStop = v; })),
        starts.length > 1 && h('div', { class: 'dm-pair' }, select('menu.from', s.fromStop, 0, last - 1, boardAt, starts)),
        !fixed && choice('menu.time', [['now', t('menu.now')], ...(Number.isFinite(s.time) ? [[s.time, clockText(s.time)]] : []), ...Object.keys(TIMES).map(k => [k, `${t(`menu.${k}`)} ${clockText(TIMES[k])}`])],
          s.time, v => { s.time = v; }),
        !underground(dir.id) && choice('menu.weather', ['auto', 'clear', 'overcast', 'rain', 'fog'].map(k => [k, t(`weather.${k}`)]), s.weather, v => { s.weather = v; }),
        !santa && (s.duty || !PEDALS.includes(s.assist)) && choice('menu.controls', [[false, t('menu.full')], [true, t('menu.simple')]], s.simple, v => { s.simple = v; }),
        !s.duty && choice('menu.events', [[true, t('menu.on')], [false, t('menu.off')]], s.events, v => { s.events = v; }, t('menu.events.note')),
        !s.duty && !santa && choice('menu.limits', [[true, t('menu.on')], [false, t('menu.off')]], limitsOn(), setLimits, t('menu.limits.note')),
        sets?.length > 1 && choice('menu.consist', sets.map(c => [c.id, pickText(c.name)]), s.consistId, v => { s.consistId = v; }),
        vehicle?.urls?.length > 0 && h('p', { class: 'dm-links' }, h('span', null, t('menu.sources')),
          vehicle.urls.map(url => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, new URL(url).hostname))));
      const levels = !s.task && !santa && h('fieldset', { class: 'dm-levels' }, h('legend', null, t('menu.assist')), ['easy', 'own', 'standard', 'real', hasDuty(dir.id) && 'duty'].filter(Boolean).map(k =>
        h('button', { type: 'button', 'data-level': k, 'aria-pressed': String(s.duty ? k === 'duty' : s.assist === k), onclick: () => { if (k === 'duty') return go('duty'); drop(); s.assist = k; render(); } }, h('b', null, t(`assist.${k}`)), h('span', null, t(`assist.${k}.note`)))));
      return [
        header(s.task ? t(s.task.id === 'weekly' ? `week.t.${s.task.kind}` : `${s.mode}.${s.task.id}.t`) : t('menu.confirm'), !s.task && 3, s.task?.key && (s.task.id === 'weekly' ? daysLeft() : dateText(s.task.config.date))),
        levels,
        !s.task && !s.duty && (s.service || s.spared?.dir === dir) && choice('menu.how', [['service', t('menu.how.service')], ['free', t('menu.how.free')]], s.mode, howTo, t(`menu.how.${s.mode}.note`)),
        heading(line, dir, vehicle && vehicleName(vehicle)),
        h('div', { class: 'dm-ticket', color: line.color }, picture(vehicle, dir.id),
          ends(dir.stations[s.fromStop].name, dir.stations[s.toStop].name),
          h('p', null, `${passed > 0 ? t('menu.passing', { n: calls.length, m: passed }) : t('menu.stops', { n: calls.length })}・${km(kmOf(dir, s.fromStop, s.toStop))} km${s.service ? `・${serviceLabel(s.service, s.fromStop)}${s.service.estimated ? `・${t('menu.estimated')}` : ''}` : ''}${s.task?.sec ? `・${t('intro.about', { n: Math.round(s.task.sec / 60) })}` : ''}`, duration)),
        cane && h('p', { class: 'dm-note' }, caneLabel(sets[0])),
        data.services.untimed(dir.id) && h('p', { class: 'dm-note' }, t('menu.untimed')),
        s.duty && dutyBrief(s.duty, () => go('duty')),
        s.task?.key && sends(s.task),
        s.task && (s.task.key ? explain(s.task) : h('p', { class: 'dm-brief' }, brief(`${s.mode}.${s.task.id}.d`))),
        s.task?.key && points(s.task.board, 1) > 0 && prizes(),
        s.task?.key && (s.task.id === 'weekly' ? weekBest(s.task) : best(s.task)),
        s.task?.key && todayLine(s.task, progress.task(s.task.key)?.gap),
        s.task?.key && yesterdayLine(s.task),
        s.task?.goals?.length > 0 && s.task.key && !HARD.test(s.task.kind) && h('section', null, h('h2', null, t('today.goals')), h('ul', { class: 'dm-rules' }, s.task.goals.map(g => h('li', null, goalText(g))))),
        !fixed && lengths.length > 1 && h('div', { class: 'dm-seg dm-lengths' }, lengths.map(([end, text]) => h('button', {
          type: 'button', 'aria-pressed': String(end === s.toStop), onclick: () => { s.toStop = end; render(); },
        }, text))),
        !fixed && !santa && s.toStop - s.fromStop > 1 && stopChoice(usual),
        !s.task && !s.duty && viaTainan() && choice('menu.tainan', [[false, t('menu.tainan.now')], [true, t('menu.tainan.ground')]], s.ground, v => { s.ground = v; }, t('menu.tainan.note')),
        advanced,
        h('div', { class: 'dm-bar' }, s.task?.key && raceChoice(s.task), h('button', { type: 'button', class: 'dm-go', id: 'menuGo', onclick: finish }, t('menu.ready'))),
      ];
    }

    // ── 挑戰：重演真的跑過的一班車 ──
    function viewDuty() {
      const { line, dir, page } = s, all = unlocked(progress);
      const pick = ({ service, from, to, span, late, waits, sec }, date) => {
        const { mode, service: was, fromStop, toStop, vehicleId, consistId, date: day } = s, before = s.duty?.before ?? { mode, service: was, fromStop, toStop, vehicleId, consistId, date: day };
        Object.assign(s, { mode: 'service', service, fromStop: from, toStop: to, vehicleId: service.vehicleId, consistId: usualSet(data.byId(service.vehicleId), dir), date, duty: { date, late, waits, span, sec, before } });
        back();
      };
      return [header(t('assist.duty')), heading(line, dir),
        ...dutyPicker({ dirId: dir.id, date: page.date ?? s.duty?.date, byId: data.byId, open: all.open, need: v => needOf(all, v), pick, lock, onDate: date => { page.date = date; render(); } })];
    }

    // ── 追回誤點 ──
    const ledger = createLedger(book);
    function viewCatchup() {
      const all = unlocked(progress);
      return [header(t('catchup.t'), 0, t('catchup.sub')), ...catchupList({ byId: data.byId, open: all.open, need: v => needOf(all, v), lock, book: ledger.read(), recall: () => go('answer'), pick: c => { s.take = c; go('take'); } })];
    }
    function viewTake() {
      const { take: c } = s, vehicle = data.byId(c.vehicleId), q = c.catchup;
      return [header(t('catchup.no', { no: q.no }), 0, `${pickText(c.service.type)}・${vehicleName(vehicle)}`), ...catchupBrief({ config: c, vehicle, level: s.assist, choose: k => { s.assist = k; render(); }, go: () => {
        savePrefs(s);
        const consistId = usualSet(vehicle, { id: c.dirId });
        close({ ...c, weather: c.weather ?? 'auto', assist: s.assist, simple: PEDALS.includes(s.assist) || s.simple, intro: undefined, ...(consistId && { consistId }) });
      } })];
    }
    function viewAnswer() {
      const { last } = ledger.read();
      return [header(t('catchup.no', { no: last.no }), 0, `${dateText(last.date)}・${stationName(last.names[0])}－${stationName(last.to)}`), answer(last)];
    }

    // ── 真實班次 ──
    // 選好班次以後改成自己安排：同一段路、同一款車、同一個時刻，起訖與停哪些站都能再改。還能換回那班車
    function howTo(mode) {
      if (mode === s.mode) return;
      if (mode === 'service') { const { service, date } = s.spared; Object.assign(s, { mode, date }); pickService(service); s.trail.pop(); return; }   // 出發頁已經開著，不多記一頁
      const vehicle = ownOf(s.vehicleId) ?? data.byId(s.vehicleId), last = endings(haltsOf(vehicle, s.dir, s.consistId), s.dir, s.fromStop);
      Object.assign(s, { mode, spared: { service: s.service, dir: s.dir, date: s.date }, service: null, stopping: 'usual', picks: null });
      s.toStop = last.find(i => i >= s.toStop) ?? last.at(-1);   // 收尾的站也要是這款車平常會停的
    }
    function serviceLabel(svc, from) {
      const dep = svc.legs?.find(l => l.dirId === s.dir.id && l.legIndex === from)?.dep ?? svc.dep ?? svc.depSec ?? svc.start ?? svc.stops?.[0]?.dep;
      return [Number.isFinite(dep) ? clockText(dep) : dep, pickText(svc.type ?? svc.typeName), svc.no ?? svc.trainNo ?? svc.number]
        .filter(Boolean).join(' ') || String(svc.id ?? '');
    }
    function pickService(svc) {
      const last = s.dir.stations.length - 1;
      const index = (value, fallback) => {
        const i = Number.isInteger(value) ? value : s.dir.stations.findIndex(st => st.name === value);
        return i >= 0 && i <= last ? i : fallback;
      };
      s.service = svc;
      s.fromStop = index(svc.fromStop ?? svc.from, 0);
      s.toStop = Math.max(s.fromStop + 1, index(svc.toStop ?? svc.to, last));
      const dep = svc.dep ?? svc.depSec ?? svc.start;
      if (Number.isFinite(dep)) s.time = dep;
      const vehicle = data.byId(svc.vehicleId);
      if (vehicle) useVehicle(vehicle);   // 班次自己的車一定能走這一段（例如六家線的電聯車）
      else go('vehicles');
    }
    function viewServices() {
      const list = h('div', { class: 'dm-list' }, h('p', { class: 'dm-status', role: 'status' }, t('menu.loading')));
      const date = s.date, dirId = s.dir.id;
      Promise.resolve().then(() => data.services.listServices({ dirId, date })).then(found => {
        const useMine = () => h('button', { type: 'button', class: 'dm-go', onclick: () => { Object.assign(s, { mode: 'free', service: null }); go('vehicles'); } }, t('menu.useMine'));
        if (!found?.length) {
          const untimed = data.services.untimed(dirId);
          return list.replaceChildren(h('p', { class: 'dm-status' }, t(untimed ? 'menu.untimed' : 'menu.noServices')), ...(untimed ? [useMine()] : []));
        }
        const all = unlocked(progress), row = svc => {
          const v = data.byId(svc.vehicleId), mine = all.open(v.id);
          return h('button', { type: 'button', class: 'dm-row', onclick: () => (mine ? pickService(svc) : lock(v)) },
            h('strong', null, serviceLabel(svc)),
            h('span', { class: 'dm-meta' }, [svc.fromName ?? svc.from, svc.toName ?? svc.to].filter(x => typeof x === 'string').map(stationName).join(' － '), svc.estimated ? `・${t('menu.estimated')}` : ''),
            h('span', null, nameBits(v)), !mine && needOf(all, v));
        };
        const after = taipeiNow();
        const near = date === after.date ? found.findIndex(x => (x.dep ?? x.depSec ?? x.start) >= after.sec) : 0;
        const shown = found.slice(Math.max(0, near), Math.max(0, near) + 40);
        // 這條線的車一款都還沒拿到：先給一條現在就開得成的路
        const none = !shown.some(x => all.open(x.vehicleId)) && h('div', { class: 'dm-status dm-instead' }, h('p', null, t('menu.noneMine')),
          useMine());
        list.replaceChildren(none || '', ...shown.map(row), shown.length < found.length
          ? h('button', { type: 'button', class: 'dm-row', onclick: () => list.replaceChildren(...found.map(row)) }, t('menu.moreServices', { n: found.length }))
          : '');
      }).catch(e => {
        console.warn(e);
        list.replaceChildren(h('p', { class: 'dm-status' }, t('menu.soon')));
      });
      return [
        header(t('menu.services'), 1),
        heading(s.line, s.dir),
        h('label', { class: 'dm-date' }, h('span', null, t('menu.date')),
          h('input', { type: 'date', value: s.date, onchange: e => { if (e.target.value) { s.date = e.target.value; render(); } } })),
        list,
      ];
    }

    // ── 教學與任務 ──
    function findTask(task) {
      const { dirId, fromStop, toStop } = task.config ?? {};
      for (const line of data.lines) {
        const dir = line.dirs.find(d => d.id === dirId);
        if (!dir) continue;
        const index = value => Number.isInteger(value) ? value : dir.stations.findIndex(st => norm(st.name) === norm(value));
        const from = index(fromStop), to = index(toStop);
        if (from >= 0 && to >= 0) return { line, dir, from, to };
      }
      return null;
    }
    const found = task => ({ task, at: findTask(task) });
    const setTask = (mode, { task, at }) => Object.assign(s, { mode, task, line: at.line, dir: at.dir, fromStop: at.from, toStop: at.to, vehicleId: task.config.vehicleId, consistId: null, service: null });
    function openTask(mode, to) {
      setTask(mode, to);
      go('depart');
    }
    const where = at => `${lineName(at.line.name).replace(/\s*[（(].*[)）]$/, '')}・\u200b${stationName(at.dir.stations[at.from].name)} － \u200b${stationName(at.dir.stations[at.to].name)}`;
    const best = task => { const gap = progress.task(task.key)?.gap; return gap >= 0 && h('p', { class: 'dm-best' }, bits(t('today.mine', { s: seconds(gap) }))); };
    function taskRow(mode, { task, at }, home) {
      const past = progress.task(task.key ?? task.id), run = task.key ? progress.streak(now.date) : 0;
      return h('button', {
        type: 'button', class: 'dm-row', color: at.line.color, 'data-task': task.id, 'aria-current': s.page.at === task.id && 'true',
        onclick: () => openTask(mode, { task, at }),
      },
        picture(data.byId(task.config.vehicleId)),
        h('strong', null, t(`${mode}.${task.id}.t`), past && h('em', { class: past.won ? 'dm-won' : '' }, past.won && lineIcon('M4 13l5 5L20 6'), `${t(`score.grade.${markOf(past.score)}`)} ${Math.round(past.score)}`)),
        h('span', { class: 'dm-meta' }, bits([where(at), task.key && vehicleName(data.byId(task.config.vehicleId)), run > 1 && t('menu.streak', { n: run })].filter(Boolean).join('・\u200b'))),
        task.key && best(task),
        task.key && todayLine(task, past?.gap),
        !home && h('span', null, brief(`${mode}.${task.id}.d`)));
    }
    function viewTasks(mode) {
      const tasks = (mode === 'lesson' ? data.lessons : [today, ...data.missions.filter(x => x.fun), ...data.missions.filter(x => !x.fun)]).map(found).filter(x => x.at);
      return [
        header(t(`menu.${mode}`)),
        mode === 'lesson' && h('p', { class: 'dm-brief' }, t('menu.lesson.note')),
        tasks.length ? h('div', { class: 'dm-list' }, ['easy', 'standard'].flatMap(a => {   // 三顆鈕的和要拉把手的分開列
          const some = tasks.filter(x => x.task.config.assist === a);
          return some.length ? [mode === 'mission' && h('h2', null, t(`assist.${a}`), h('small', null, t(`assist.${a}.note`))), ...some.map(x => taskRow(mode, x))] : [];
        }))
          : h('p', { class: 'dm-status' }, t('menu.soon')),
      ];
    }

    // ── 排行榜 ──
    const daysLeft = () => { const n = Math.round((Date.parse(later(monday(now.date))) - Date.parse(now.date)) / 864e5); return n > 1 ? t('week.left', { n }) : t('week.last'); };
    const showBoard = board => { s.board = board; go('board'); };
    const quiz = ({ task, at }) => h('div', { class: 'rk-quiz', color: at.line.color }, picture(data.byId(task.config.vehicleId)), h('div', null, ends(at.dir.stations[at.from].name, at.dir.stations[at.to].name),
      h('p', null, bits(`${lineName(at.line.name).replace(/\s*[（(].*[)）]$/, '')}・\u200b${vehicleName(data.byId(task.config.vehicleId))}`)), h('p', null, h('b', null, t(`board.${task.kind}`)))));
    function viewRank() {
      const card = (task, when) => {
        const it = found(task), own = task.id === 'weekly' ? weekBest(task) : best(task);
        return h('article', { class: 'dm-line rk-card', color: it.at.line.color, 'data-board': task.board, 'aria-current': s.page.at === task.board && 'true' }, h('h2', null, t(`week.t.${task.kind ?? 'gap'}`), h('small', null, when)), quiz(it),
          own || h('p', { class: 'dm-note' }, t('board.none')), todayLine(task, progress.task(task.key)?.gap),
          h('div', { class: 'dm-acts' }, h('button', { type: 'button', class: 'dm-go', onclick: () => openTask('mission', it) }, t(own ? 'free.again' : 'board.go')), h('button', { type: 'button', class: 'dm-back', onclick: () => showBoard(task.board) }, t('board.see'))));
      };
      const level = task => t(`assist.${task.config.assist}`), next = weeklies(later(monday(now.date))).map(found), past = weeklies(later(monday(now.date), -1));
      return [header(t('board.title'), null, t('board.home')),
        dues(inside()), comeBack(inside(), now.date),
        h('h2', { class: 'rk-head' }, t('mission.weekly.t'), h('small', null, daysLeft())),
        weeks.some(x => points(x.board, 1)) && prizes(),
        h('div', { class: 'rk-cards' }, weeks.map(x => card(x, level(x)))),
        past.length > 0 && h('div', { class: 'dm-acts' }, h('button', { type: 'button', class: 'dm-back', onclick: () => showBoard(past[0].board) }, t('board.prev.week'))),
        h('h2', { class: 'rk-head' }, t('mission.daily.t'), h('small', null, t('board.midnight'))),
        h('div', { class: 'rk-cards' }, card(today, level(today))),
        crewCard(),
        h('section', { class: 'dm-line rk-soon' }, h('h2', null, t('week.next')), next.map(quiz), points(next[0].task.board, 1) > 0 && !weeks.some(x => points(x.board, 1)) && prizes())];
    }
    function viewBoard() {
      const board = s.board, week = isWeek(board), it = found(week ? weekly(board) : daily(board, data)), live = board === today.board || weeks.some(x => x.board === board), other = week ? shift(board, live ? -1 : Math.round((Date.parse(monday(now.date)) - Date.parse(dateOf(board))) / 6048e5)) : live ? before(board) : today.board, tail = week ? '.week' : '';
      const mates = week ? weeklies(dateOf(board)) : [], flip = to => { s.board = to; render(); window.scrollTo(0, 0); };
      return [header(t(week ? 'mission.weekly.t' : 'mission.daily.t'), null, live && week ? daysLeft() : week ? `${dateText(dateOf(board))} － ${dateText(new Date(Date.parse(dateOf(board)) + 6 * 864e5))}` : dateText(board)),
        mates.length > 1 && h('div', { class: 'dm-seg rk-tabs' }, mates.map(x => h('button', { type: 'button', 'aria-pressed': String(x.board === board), onclick: () => flip(x.board) }, t(`week.t.${x.kind}`)))),
        h('div', { class: 'dm-line rk-soon', color: it.at.line.color }, quiz(it)), points(board, 1) > 0 && prizes(), holdBox(board), boardList(it.task),
        other && h('div', { class: 'dm-acts' }, h('button', { type: 'button', class: 'dm-back', onclick: () => flip(other) }, t(`board.${live ? 'prev' : 'now'}${tail}`))),
        live && h('div', { class: 'dm-bar' }, h('button', { type: 'button', class: 'dm-go', onclick: () => openTask('mission', it) }, t('board.go')))];
    }

    // ── 紀錄 ──
    function viewRecords() {
      const p = progress, totals = p.totals(), all = unlocked(p), app = inside();
      const total = (label, value) => h('div', null, h('dt', null, t(label)), h('dd', null, value));
      // 每個成就一列：做到哪、下一款要多少、有哪些車。按了去看下一款那台車
      const goal = ({ id, have, cars, next }) => {
        const to = next && byId(next.id);
        return h('li', null, h(to ? 'button' : 'div', { class: 'dm-goal', ...(to && { type: 'button', 'data-goal': id, onclick: () => (all.open(to.id) ? wantCar : lock)(to) }) },
          h('b', null, t(`unlock.${id}.name`)),
          to && h('span', null, bits(goalWords(id, 'now', have, to.id))),
          to ? h('strong', null, bits(goalWords(id, all.open(to.id) ? 'goal' : 'next', next.need, next.id))) : h('strong', { class: 'dm-won' }, t('records.got')),
          h('span', { class: 'dm-mini' }, cars.map(c => { const v = byId(c.id), open = all.open(c.id); return h('span', { role: 'img', class: open && 'dm-got', 'aria-label': `${vehicleName(v)}${open ? ` ${t('records.mine')}` : ''}` }, picture(v)); }))));
      };
      const days = Array.from({ length: 7 }, (_, i) => new Date(Date.parse(now.date) - i * 864e5).toISOString().slice(0, 10)).map(date => ({ date, past: p.task(`daily ${date}`) })).filter(x => x.past)
        .map(({ date, past }) => ({ date, past, at: findTask(daily(date, data)) })).filter(x => x.at);
      const rows = data.lines.flatMap(line => line.dirs.map(dir => ({ line, dir, r: p.line(dir.id, dir.stations.length - 1) })))
        .filter(x => x.r.done);
      return [
        header(t('menu.records')),
        accountLine(() => go('account')),
        app !== null && h('p', { class: 'dm-tip' }, t(app ? 'records.inside' : 'records.inside.other', { app })),
        h('dl', { class: 'dm-totals' }, total('records.distance', `${totals.km.toFixed(totals.km < 100 ? 1 : 0)} km`), total('records.runs', String(totals.runs)), total('records.open', `${all.owned}/${all.total}`)),
        h('h2', null, t('records.goals')),
        h('ul', { class: 'dm-badges' }, all.groups.map(goal)),
        days.length > 0 && h('h2', null, t('mission.daily.t')),
        days.length > 0 && h('ul', { class: 'dm-days' }, days.map(({ date, past, at }) => h('li', null, h('b', null, dateText(date)), h('span', null, bits(where(at))), h('em', null, past.gap >= 0 ? `${seconds(past.gap)} ${t('today.unit')}` : t('today.blank')), dayPlace(date, past.gap)))),
        rows.length > 0 && h('h2', null, t('records.best')),
        h('div', { class: 'dm-list' }, rows.map(({ line, dir, r }) => h('div', { class: 'dm-current', color: line.color },
          h('strong', null, h('i', { class: 'dm-tag', 'aria-hidden': 'true' }), `${lineName(line.name)} ${directionLabel(dir, line)}`),
          h('span', null, `${t('records.done', { n: r.done, total: r.total })}${r.score === null ? '' : `・${t(`score.grade.${markOf(r.score)}`)} ${r.score}`}`)))),
      ];
    }

    const views = {
      lines: viewLines, garage: viewGarage, locked: viewLocked, vehicles: viewVehicles, depart: viewDepart, services: viewServices, duty: viewDuty, catchup: viewCatchup, take: viewTake, answer: viewAnswer,
      free: viewFree, scene: viewScene, rank: viewRank, board: viewBoard, lesson: () => viewTasks('lesson'), mission: () => viewTasks('mission'), records: viewRecords, account: () => [header(t('account.title')), ...accountPage(inside())], credits: viewCredits,
    };
    function render() {
      renew();
      root.replaceChildren(h('main', { class: 'dm-wrap' }, views[s.view]()));
    }
    render();
    ready();

    // 從地圖上的列車接過來：在下一個停車站接手。捷運沒有車次，找時刻對得上的那班
    async function takeOver(q) {
      const line = data.lines.find(l => l.dirs.some(d => d.id === q.get('line')));
      if (!line) return;
      const dir = line.dirs.find(d => d.id === q.get('line')), leg = +q.get('stop'), sec = +q.get('sec'), no = q.get('no');
      Object.assign(s, { mode: 'service', line, dir });
      const list = await data.services.listServices({ dirId: dir.id, date: s.date }).catch(() => []);
      const apart = x => Math.abs(((x - sec) % 86400 + 129600) % 86400 - 43200);   // 跨午夜的班次也比得對
      const off = svc => { const l = svc.legs.find(x => x.dirId === dir.id && x.legIndex === leg); return l ? apart((l.dep + l.arr) / 2) : Infinity; };
      const svc = no ? list.find(x => +x.no === +no) : list.reduce((a, b) => (off(b) < off(a) ? b : a), list[0]);
      if (!svc || s.trail.length) return s.trail.length ? undefined : go('services');
      pickService(svc);
      s.fromStop = svc.legs.find(l => l.dirId === dir.id && l.legIndex >= leg && l.stops && l.legIndex + 1 < s.toStop)?.legIndex + 1 || Math.min(Math.max(leg, s.fromStop), s.toStop - 1);
      render();
    }
    // 挑戰的說明頁按了「改設定」：回到剛才選好的那一頁
    function resume({ dirId, service, fromStop, toStop, vehicleId, consistId = null, date, duty }) {
      const line = data.lines.find(l => l.dirs.some(d => d.id === dirId));
      Object.assign(s, { mode: 'service', line, dir: line.dirs.find(d => d.id === dirId), service, fromStop, toStop, vehicleId, consistId, date, duty });
      go('depart');
    }
    // 別人分享的連結：同一個任務，或同一段、同一款車
    function challenge(q) {
      const play = sceneById(q.get('free'));
      if (play) { s.trail.push(['lines', {}]); s.view = 'free'; return openScene(play, { dirId: q.get('line'), vehicleId: q.get('car'), fromStop: +q.get('from') || 0 }); }
      const foe = rival(q, now.date), same = foe && daily(foe.date, data), spot = same?.ranked && findTask(same);
      if (spot) {
        const friend = { ...foe, n: same.n };
        return close({ ...same.config, fromStop: spot.from, toStop: spot.to, missionId: same.id, daily: same, friend, intro: { friend, task: same } });
      }
      const event = weeks.find(x => x.board === q.get('board'));
      if (q.get('task') === 'weekly' && !event && weeks.length > 1) { s.trail.push(['lines', {}]); s.view = 'rank'; return render(); }
      const task = event ?? [today, ...weeks, ...data.missions].find(x => x.id === q.get('task')), at = task && findTask(task);
      if (at) return openTask('mission', { task, at });
      const line = data.lines.find(l => l.dirs.some(d => d.id === q.get('line'))), dir = line?.dirs.find(d => d.id === q.get('line')), car = ownOf(q.get('own')) ?? data.byId(q.get('car'));
      const a = +q.get('from'), b = +q.get('to');
      if (!dir || !car || car.sceneOnly || !data.status(car, dir.id) || !(a >= 0 && b > a && b < dir.stations.length)) return;
      Object.assign(s, { mode: 'free', line, dir, fromStop: a, toStop: b });
      const stops = q.get('stops'), picks = stops?.split('.').map(i => dir.stations[+i]?.name).filter(Boolean);
      useVehicle(car, b);
      if (/^(all|none)$/.test(stops)) s.stopping = stops;
      else if (stops !== null && stops !== undefined) Object.assign(s, { stopping: 'pick', picks: new Set(picks) });
      if (stops) render();
    }
    // 開完了，或開到一半離開：回到進來的那份清單，停在剛才那一題。open 是直接翻開那一題
    if (from?.shelf) {
      const { view, at, open } = from.shelf;
      if (view !== 'lines') s.trail.push(['lines', {}]);
      Object.assign(s, { view, page: { at } });
      render();
      const row = root.querySelector(`[data-task="${at}"], [data-board="${at}"]`);
      row?.scrollIntoView({ block: 'center' });
      (row?.matches('button') ? row : row?.querySelector('button'))?.focus({ preventScroll: true });
      return open ? row?.click() : undefined;
    }
    if (from?.catchup) { s.trail.push(['lines', {}], ['catchup', {}]); s.take = from; s.view = 'take'; return render(); }
    if (hunt) { s.trail.push(['lines', {}]); s.view = 'catchup'; return render(); }
    if (from?.duty) return resume(from);
    if (rank) { s.trail.push(['lines', {}]); s.view = 'rank'; if (rank === true) return render(); return showBoard(rank); }
    if (scene) { s.trail.push(['lines', {}]); s.view = 'free'; openScene(sceneById(scene.free), { ...scene, vehicleId: ownOf(scene.mine?.id)?.id ?? scene.vehicleId }); if (scene.swap) { s.query = ''; go('lines'); } return; }
    const q = from ?? new URLSearchParams(location.search);
    s.ground = q.get('tainan') === 'ground';
    if (location.search.length > 1) tidy();
    // 在別的 App 裡得名，改用瀏覽器打開來登入
    if (q.has('keep')) return adopt(q.get('keep')).then(board => { if (!board || s.trail.length) return; s.trail.push(['lines', {}]); s.view = 'rank'; if (settled(board)) render(); else showBoard(board); });
    if (q.has('catchup')) { s.trail.push(['lines', {}]); s.view = 'catchup'; return render(); }
    if (q.has('stop')) takeOver(q); else challenge(q);
  });
}
