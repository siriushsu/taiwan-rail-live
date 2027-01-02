// 開列車：選單 → 載入 → 行駛 → 成績。各模組在這裡接起來。
import { openMenu, nextUp, taipeiNow, tidy } from './ui/menu.js';
import { showResult } from './ui/result.js';
import { createControls, store } from './ui/controls.js';
import { aim, dress, isSleigh, simplest } from './ui/sleigh.js';
import { BARE, createHud, fmtSpan, fmtTol, roughly } from './ui/hud.js';
import { createCoach, goalText } from './ui/coach.js';
import { createPrompt, flip } from './ui/prompt.js';
import { createGuide, coaching, guideSwitch, lampSigns, limitsOn } from './ui/guide.js';
import { createArrive } from './ui/arrive.js';
import { openIntro } from './ui/intro.js';
import { openHandoff } from './ui/handoff.js';
import { createRelief } from './ui/relief.js';
import { openTour } from './ui/tour.js';
import { lineSystem } from './core/signals.js';
import { disrupt, requested, save as keepOdd, restore as sameOdd } from './core/incidents.js';
import { readNotices, locate, enforce } from './core/notices.js';
import { planned, locateWorks } from './core/works.js';
import { createLive } from './core/live.js';
import { createTimetable } from './ui/timetable.js';
import { createDesk } from './ui/desk.js';
import { createCallout } from './ui/callout.js';
import { createMirror } from './ui/mirror.js';
import { createCabin } from './ui/cabin.js';
import { createStopCue } from './ui/stopcue.js';
import { say, hush, ask, openLoading, createButtons, ICONS } from './ui/shell.js';
import { createAudio } from './audio/engine.js';
import * as music from './audio/music.js';
import { musicBox, musicButton } from './ui/music.js';
import { createAnnounce } from './audio/announce.js';
import { announceLangs, announcePanel, aroundLevel, aroundSlider } from './ui/announce.js';
import { sidewaysSwitch } from './ui/sideways.js';
import { glass, numb, presses, strays, taps } from './ui/touch.js';
import { createScore } from './core/score.js';
import { createProgress, KEY } from './core/progress.js';
import { loadLines } from './core/lines.js';
import { start as openAccount, keep as keepInAccount } from './core/account.js';
import { inApp, boot, usedEntry, home as origin, storage, post, hear, onBack, ready } from './core/app.js';
import { adrift } from './core/offline.js';
import { status } from './core/unlock.js';
import { createTrip, restamp, toleranceOf, LEAD, RATES } from './core/trip.js';
import * as draft from './core/draft.js';
import { listenerAt } from './core/track-sound.js';
import { loadTrack, tainan, underground } from './core/track.js';
import { clearStart, native, openLines, roomOf, rideReplay, rideUrl, ridePlan } from './core/journey.js';
import { onward as roamOn } from './core/roam.js';
import { buildRun } from './core/services.js';
import { takeover } from './core/takeover.js';
import { special } from './core/special.js';
import { mineConfig, meter, onward as mineOnward, carry, mapHome, sameTrip, signHome, signMap } from './core/mine.js';
import { vehicleOf } from './core/consist.js';
import { observe, placeAt } from './core/weather.js';
import { createSteps } from './core/steps.js';
import { createWhy } from './core/why.js';
import { createCues } from './core/cues.js';
import { createGates } from './core/gates.js';
import { createGreet, friendly } from './core/greet.js';
import { createHail } from './core/hail.js';
import { LESSONS, lessonById } from './core/lessons.js';
import { missionById } from './core/missions.js';
import { byId, withConsist, OUTSIDE } from './data/vehicles.js';
import * as rank from './core/rank.js';
import { amount, duel } from './ui/rank.js';
import { HARD, cost, measure, seeded, sofar } from './core/weekly.js';
import { createRadio, dutyReport } from './ui/duty.js';
import { createChase as createCatchup, opening as aimed, shareOf, showCatchup } from './ui/catchup.js';
import { board as latecomer, createLedger } from './core/catchup.js';
import { createBook } from './core/free.js';
import { drawCard, tale, wording } from './ui/card.js';
import { openScene, reword, showScene } from './ui/free.js';
import { createChase } from './core/chase.js';
import { fine, homeward, moves, nextMission, onward, reached as lastDone } from './core/onward.js';
import { t, lang, pickText, stationName, cargo } from './i18n/index.js';
import { says } from './i18n/say.js';

const $ = (id) => document.getElementById(id);
const VIEWS = ['pano', 'front', 'outside', 'salon'];
const OWN = 'drive.own', LEVER = 'drive.lever', REAL = 'drive.real', DUTY = 'drive.duty';   // 看過上手、真把手（每一種各記一次）、實車、挑戰的開場頁了
const PATIENCE = 90000;                                  // 車窗頁至少等多久；檔案還一直進來就再等（ride/quality.js 的 waiting）
// 車窗頁自己的控制列、小地圖、字幕都收起來，換成遊戲的
const HIDE = '#rideTop50,#tools,#info50,#controls,#l90bar,#l90left,#mm1,#mm1open,#views19,#storyCaption,#hint,#sky,#a21zoom,#boot,#l90end,dialog{display:none!important}html{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}';

let active = null;                                       // 正在開的這趟：{ frame, lost }
// 畫質模組會問外殼現在載的是哪個車窗、顯示卡斷線時要怎麼辦
window.I18N_LANG = lang;
window.RideTransport = { snapshot: () => active && { frame: active.frame }, exit: () => active?.lost() };
window.showToast = (text) => say(text);

const progress = createProgress(inApp ? { storage: storage(KEY) } : {});
openAccount(progress);

// 從列車視角按「開車」過來：網址寫著是哪班車、開到哪，那時的畫面與回去的網址在 sessionStorage。
// 回選單之前兩樣都留著，手機把分頁收掉再開還接得回來
const HANDOVER = 'railisland.drive.handover';
async function handover() {
  const q = new URLSearchParams(location.search);
  const back = inApp && origin !== 'more' && 'app';
  if (q.has('mine')) return mineConfig().then((c) => c && back ? { ...c, back } : c).catch((e) => (console.warn(e), null));   // 自己的列車：從機務段或地圖來
  let from = null;
  if (q.get('from') === 'ride') try { from = JSON.parse(sessionStorage.getItem(HANDOVER)); } catch {}
  tainan.ground = q.get('tainan') === 'ground';
  const own = q.has('special') ? await special(q.get('special')).catch(console.warn) : null;      // 雪橇、山海號、平原號
  let config = q.has('stop') && (own || !q.has('special')) ? await takeover(q, { seen: from, service: own }).catch(console.warn) : null;   // 從地圖來的，車在哪、多快都寫在網址裡，重新整理也接得回來
  if (config && !own && +q.get('late') >= 60) config = await latecomer(config, +q.get('late')).catch(console.warn) ?? config;   // 誤點中的車：晚的時間一起接過來，開成「追回誤點」
  if (!config) { $('held')?.remove(); return null; }     // 找不到這班車就讓選單照網址帶到那條線
  const home = from?.back && new URL(from.back, location.href);
  return { ...config, ground: tainan.ground, weather: from?.weather ?? config.weather, intro: $('held') ? { sight: from.sight, hum: { v: (from.v || 0) / 3.6, tunnel: +!!from.tunnel, rain: from.weather?.rain, view: 'pano' } } : { frame: from?.frame, train: from?.title }, back: inApp ? back : home?.origin === location.origin ? home.href : null, ...(!inApp && q.get('from') === 'map' && mapHome()) };
}
function forget() {
  tidy();
  try { sessionStorage.removeItem(HANDOVER); } catch {}
}
// 中途離開時拿到的車，等下一次有選單或成績頁再說，說過就清掉
const PRIZE = 'railisland.drive.prize';
function claim() {
  try { const ids = JSON.parse(sessionStorage.getItem(PRIZE)) ?? []; sessionStorage.removeItem(PRIZE); return ids; } catch { return []; }
}
function keep(ids) {
  try { sessionStorage.setItem(PRIZE, JSON.stringify([...claim(), ...ids])); } catch {}
}
const leaveFor = async (url) => {
  if (inApp) {                                             // 頁面馬上會被 App 收掉，先等紀錄存進帳號，最多一下下
    await Promise.race([keepInAccount(), new Promise((done) => setTimeout(done, 1200))]);
    post({ type: 'back' });
    return new Promise(() => {});
  }
  const to = new URL(url);
  if (music.now().on) to.searchParams.set('music', 1);     // 正在放就帶回去
  // 用換的，不多留一筆：不然在那邊按上一頁會又開一趟。cushion 多放的那筆先退掉。橫著開時這一頁在框裡，所以都對 top
  leaving = true;
  if (top.history.state?.drive) await Promise.race([new Promise((done) => { top.addEventListener('popstate', done, { once: true }); top.history.back(); }), new Promise((done) => setTimeout(done, 800))]);
  top.location.replace(to.href);
  return new Promise(() => {});
};
// 交班之後走到剛才停的那座月台，時刻接著走（那班車已經開走）。車開走的最後一格先墊著，換頁才不會閃。App 的月台不在這裡，直接離開；沒網路時月台打不開，回選單
const getOff = async ({ leg, sec, pic }) => {
  if (inApp) return leaveFor();
  if (adrift()) return null;
  const [, sys, line] = /^([a-z]+)-(.+)-[ab]$/.exec(leg.dirId), at = Math.ceil(sec / 60) % 1440, two = (n) => String(n).padStart(2, '0');
  if (pic) try {
    const k = 240 / Math.max(pic.width, pic.height), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k);
    g.drawImage(pic, 0, 0, c.width, c.height);
    const soft = btoa(Array.from(g.getImageData(0, 0, c.width, c.height).data.filter((_, i) => i % 4 < 3), (x) => String.fromCharCode(x)).join(''));
    sessionStorage.setItem('railisland.relief', JSON.stringify({ at: Date.now(), pic: pic.toDataURL('image/jpeg', 0.72), soft, wide: c.width }));
  } catch { /* 沒存到就用原本的封面 */ }
  return leaveFor(new URL(`../?${new URLSearchParams({ platform: `${/^(tra|thsr|afr)$/.test(sys) ? sys : line}.${leg.to}.${leg.dirId}`, t: `${two(at / 60 | 0)}:${two(at % 60)}`, from: 'drive' })}`, location.href.split('?')[0]).href);
};
// 開車途中按返回：先跳暫停選單，不直接離開。做法是多放一筆紀錄，退到底下那筆就叫 halted，它收下了就留在這一頁；沒在開車或已經暫停就照常退出去。
// 不是玩家剛點過的時候放的紀錄，手機會整筆跳過（滑動、按住踏板都不算），所以從開場起每次點完都看一次能不能放。放在 App 裡時由 App 管
let halted = null, leaving = false;
const cushion = () => { if (halted && !leaving && !top.history.state?.drive && navigator.userActivation?.isActive !== false) top.history.pushState({ drive: 1 }, ''); };
const listen = (win) => { if (!inApp) for (const type of ['pointerup', 'keydown']) win.addEventListener(type, cushion, true); };
listen(window);
presses();
taps();
if (!inApp) top.addEventListener('popstate', (e) => { if (!leaving && !e.state?.drive && !halted?.()) top.history.back(); });
// 踏板貼著手機的邊，手指從邊緣滑進來會被 Safari 當成回上一頁：四邊鋪一圈看不見的框先收下來，開場和載入的畫面也照這圈框算，按鈕不擋。只能掛在元素上，掛在 window 或車窗那一層 Safari 不認
function rim() {
  const el = document.body.appendChild(document.createElement('div'));
  el.className = 'ds-rim';
  el.append(...Array.from({ length: 4 }, () => document.createElement('i')));
  const hold = (e) => {
    const { clientX: x, clientY: y } = e.changedTouches[0], on = e.target;
    if (e.cancelable && on.closest('.ds-rim, .di, .ds-loading') && !on.closest('a, button, input, label') && document.elementsFromPoint(x, y).some((k) => k.parentNode === el)) e.preventDefault();
  };
  document.body.addEventListener('touchstart', hold, { passive: false });
  return () => { document.body.removeEventListener('touchstart', hold); el.remove(); };
}
const STUCK = 6000;                                      // 幾毫秒沒有下一格，算車窗那一頁停住了
class Left extends Error {}                              // 在開場頁就離開：menu 選單、back 回列車視角、retry 再載一次

// 接回來的那一趟還是同一條路嗎：改版換過資料的話，存下來的位置就對不上了
const signOf = (run, k) => `${run.legs.length}/${run.legs[k]?.dirId}/${run.legs[k]?.legIndex}`;

function board(run, vehicle, lines, config, off, rules) {
  const stage = $('en1Ride'), frame = document.createElement('iframe'), { url, planned } = rideUrl(run, lines, vehicle, config);
  let cover = null;
  frame.allow = 'autoplay';
  frame.title = t('menu.title');
  return new Promise((done, fail) => {
    const since = performance.now(), timer = setInterval(() => { if (!RideQuality.waiting(frame.contentWindow, since, PATIENCE)) { clearInterval(timer); fail(new Error('timeout')); } }, 1000);
    off.push(() => {
      clearInterval(timer);
      active = null;
      stage.classList.remove('show');
      frame.src = 'about:blank';
      frame.remove();
      cover?.remove();
    });
    frame.addEventListener('ridedrive', async ({ detail: ride }) => {
      const win = frame.contentWindow, style = win.document.createElement('style');
      style.textContent = HIDE;
      win.document.head.append(style);
      listen(win);
      ride.on('error', (e) => fail(new Error(e.message)));
      ride.on('ready', () => { clearInterval(timer); done({ frame, win, ride }); });
      if (run.duty) win.driveReplay = await rideReplay(run);
      if (rules) win.driveGuest = rules.book;
      if (lines.some((x) => x.live)) win.driveLate = (dirId, no) => lines.find((x) => x.live && x.dirId === dirId)?.blocks.lag(no) ?? 0;
      win.driveOwn = (dirId, no) => lines.some((x) => x.dirId === dirId && x.blocks.replaced(no));
      if (planned) win.trip23.load(ridePlan(run, lines, vehicle, config)).catch(fail);
    });
    active = { frame, lost: () => fail(new Error('lost')) };
    stage.classList.add('show');
    frame.src = url;
    stage.append(frame);
    cover = glass(frame);
  });
}

// 教學的最後一課要開門之後再開出去，多給一站
const extend = async (config) => (config.mode === 'lesson' ? { ...config, toStop: config.toStop + 1 } : config);
const plan = async (config, vehicle) => {
  if (config.mode === 'free') return clearStart(config, vehicle);
  try { return await buildRun(await extend(config)); } catch (e) { if (config.mode !== 'lesson') throw e; return buildRun(config); }
};

// prior：中斷前存下來的那一份（core/draft.js），從那裡接著開
async function drive({ resume: prior, ...config }, off) {
  config = simplest(config);
  if (config.mine) carry(config.mine);
  const roam = config.free === 'roam', mate = config.mine ? vehicleOf(config.mine) : withConsist(byId(config.vehicleId), config.consistId, config.dirId), vehicle = roam ? { ...mate, free: true, roam } : mate, name = config.mine?.name || pickText(vehicle.name);
  // 從列車視角過來就直接接上；第一次就接手一班車，先看開場頁
  const own = config.assist === 'own', real = config.assist === 'real', grip = `${LEVER}.${config.simple ? 'simple' : vehicle.control}`;
  // 這個難度該先教的：上手的停車、這一種把手、實車或挑戰的規矩。沒看過的才翻出來
  const topics = config.lessonId || config.assist === 'easy' ? [] : own ? [OWN] : [grip, real && (config.duty ? DUTY : REAL)].filter(Boolean), fresh = topics.filter((k) => store(k) !== '1'), pages = fresh.length ? fresh : topics.slice(-1);
  const opening = config.intro === undefined ? (fresh.length > 0 || config.assist === 'easy' && !progress.totals().runs) && {} : config.intro;
  // 開場和載入時返回：手機正忙，邊緣的滑動不一定攔得到，所以先問一聲，馬上再返回一次才離開
  let asked = -1e9;
  const again = () => { if (performance.now() - asked < 4000) return false; asked = performance.now(); say(t('main.again')); return true; };
  if (!inApp) { halted = again; cushion(); off.push(() => { halted = null; }); }   // 選單上按「出發」的那一下已經放開了，在這裡補放
  if (!inApp && matchMedia('(any-pointer: coarse)').matches) off.push(rim());
  const audio = createAudio(vehicle); audio.around(aroundLevel());
  const sound = () => { audio.start().catch(console.warn); };
  const hum = opening?.hum && setInterval(() => audio.update(opening.hum), 100);   // 沿線還在載：車聲照剛才的速度先接著響
  off.push(() => clearInterval(hum));
  sound();                                               // 還在按「出發」的那一下裡，瀏覽器才准出聲。有開場頁就趁這時載素材，按「出發」再開一次
  off.push(() => audio.stop());
  music.mute(false);                                     // 上一趟按了關聲音，新的一趟跟車聲一起回來
  const sleigh = isSleigh(vehicle.id);
  if (roam) off.push(reword());
  if (sleigh) off.push(dress());                         // 要趕在畫按鈕與開場頁之前
  let loading = opening ? null : openLoading(name), leave = null;
  const held = opening && $('held');                   // 剛才列車視角的畫面還在
  if (loading || held) ready();
  off.push(() => loading?.done());

  // 巡航時很久不碰螢幕，別讓手機自己鎖住；切到別的 App 會被系統收回，回來再要一次
  let awake = null;
  const stay = async () => { if (!document.hidden) awake = await navigator.wakeLock?.request('screen').catch(() => null); };
  stay();
  document.addEventListener('visibilitychange', stay);
  off.push(() => { document.removeEventListener('visibilitychange', stay); awake?.release(); });

  cargo(vehicle.freight);                              // 拉貨車：用語換成貨運的
  const lesson = lessonById(config.lessonId), mission = config.daily ?? missionById(config.missionId);
  const choosy = !lesson && !mission && !config.duty && !config.week && !config.catchup && !vehicle.free && (!config.free || config.free === 'cruise');   // 速限能不能關：有題目、比成績的不行，大家要在同樣的規則下比
  const run = await plan(config, vehicle);
  if (prior && prior.sign !== signOf(run, prior.trip.k)) { prior = null; forsake(); say(t('main.left.moved')); }
  const at = prior?.trip.k ?? 0, here = run.legs[at], rolls = prior?.trip.s !== undefined, start = prior ? { ...config, at: null, midway: prior.trip.midway ?? 0, resume: prior } : config;   // here：從哪一段開始
  const wait = mission?.goals.find((g) => g.k === 'hold');
  const pedals = (own || config.assist === 'easy') && config.simple, controls = createControls({ vehicle, simple: config.simple, pedals, real, everyday: !real, sandy: !!mission?.goals.some((g) => g.k === 'slips'), skip: () => arrive.skip() });
  const root = controls.mount($('controls'));
  off.push(() => controls.destroy());
  controls.setEnabled(false);
  if (opening) {
    const left = prior ? run.arr - prior.trip.t : config.duty?.sec ?? run.arr - here.dep - (config.midway ?? 0) * (here.arr - here.dep), ahead = run.legs.slice(at);
    const about = { from: here.from, ...(prior ? { resume: { rolls, lite: prior.lite }, spot: rolls && { ...prior.trip, ...prior.trip.next, kmh: 0 } } : config.challenge && { spot: config.spot, jump: config.jump }), to: run.legs.at(-1).to, minutes: Math.max(1, Math.round(left / 60)), stops: ahead.filter((l) => l.stops).length, ...(run.catchup && !prior && aimed(run.catchup, Math.max(1, Math.round((run.catchup.due + run.catchup.late - run.catchup.goal.sec - run.begin) / 60) - Math.round((config.midway ?? 0) * (here.arr - here.dep) / 60)))), ...(!run.catchup && { goal: config.free && [t(`${config.free}.t`), t(`${config.free}.d`)], aim: mission && (config.daily && HARD.test(config.daily.kind) ? t(`board.${config.daily.kind}`) : t('intro.aim', { list: mission.goals.map((g) => goalText(g)).join(t('intro.and')) })) }), back: !!config.back, onGo: sound };
    loading = held ? openHandoff(root, { ...about, ...opening, to: run.legs.find((l) => l.stops).to }) : openIntro({ ...about, ...opening, own, lever: pages.includes(grip) && { names: controls.names(), vehicle, keys: real ? null : controls.letters() }, strict: real, bare: BARE.has(vehicle.id), judge: (pages.includes(REAL) || pages.includes(DUTY)) && { id: config.duty ? 'duty' : 'real', names: controls.names(), control: vehicle.control, tips: coaching(), tol: fmtTol(toleranceOf(vehicle, 'real')), system: lineSystem(here.dirId) }, train: opening.train ?? name, people: friendly(config.dirId) });
    leave = loading.choice.then((to) => { if (to !== 'go') throw new Left(to); if (!held && !prior) for (const k of pages) store(k, '1'); });
    leave.catch(() => {});
    ready();
  }
  // 放在 App 裡，載入中按兩次返回就不開了
  const quit = inApp && new Promise((_, no) => off.push(onBack(() => { if (again()) return; if (leave) loading.pick(config.back ? 'back' : 'menu'); else no(new Left('menu')); })));
  if (quit) quit.catch(() => {});
  const [news, works, others] = await Promise.all([readNotices({ config, run }), planned({ config, run }), createLive({ config, run })]);
  off.push(() => others.stop());
  const lines = await openLines(run, vehicle, { late: others.late, hold: wait ? { until: run.dep - LEAD + wait.sec, who: null } : null, news: news.list, chased: config.free === 'chase' });
  if (prior) restamp(run, prior.trip);
  const rules = config.free === 'chase' ? createChase({ vehicle, run, lines, emit: (type, data) => emit(type, data), ...(config.week && { random: seeded(config.week.board) }) }) : null;
  const between = rolls ? { a: here.from, b: here.to } : config.challenge && !prior && config.spot;
  loading.text(`${between ? t('intro.between', { a: stationName(between.a), b: stationName(between.b) }) : stationName(here.from)} → ${stationName(run.legs.at(-1).to)}・${t('main.scenery')}`);
  const live = config.weather === 'auto' && !underground(here.dirId) ? observe().catch(() => null) : null;
  const boarding = board(run, vehicle, lines, start, off, rules).catch((e) => {
    if (!leave) throw e;
    console.error(e);
    loading.fail(t('main.failedText'));
    return leave;
  });
  const { frame, win, ride } = await (leave || quit ? Promise.race([boarding, leave, quit].filter(Boolean)) : boarding);
  if (leave) ride.play(false);                           // 停在接手的地方，等玩家按出發

  audio.join(win, () => win.DriveScene?.wake?.());       // 要排在把手的前面，它會把按鍵吃掉
  controls.attach(win);
  const auto = own || config.assist === 'easy';          // 車門與換向自動
  const turning = mission?.goals.some((g) => g.k === 'reversals');   // 要玩家自己換向的任務，上車時還在前進
  controls.reset({ reverser: !auto && (rolls || !turning) && here.reverse ? -1 : 1, rolling: rolls && !prior.trip.halted });

  let free = null;                                       // 自由模式的情境
  let sky = { rain: 0, night: false }, looked = -1e9;
  const weather = () => {
    const now = performance.now();
    if (now - looked > 500 && win.RideEnv) { looked = now; sky = { rain: win.RideEnv.state?.wx?.rain || 0, night: (win.RideEnv.look?.N || 0) > 0.5 }; }
    return sky;
  };

  // 天氣選「沿線」：上車時套那裡現在的天氣，之後每開一站跟著換
  const shine = async (leg, part, snap) => {
    if (free?.sky) return;
    const at = await live, line = win.core90?.line, spot = at && line?.id === leg.dirId && placeAt(line.p, trip.track.at(leg.legIndex, part * trip.track.legs[leg.legIndex].length));
    if (spot) ride.weather({ ...at(...spot), snap });
  };

  const ears = [];
  const emit = (type, data = {}) => { for (const ear of ears) ear(type, data); };
  const notices = vehicle.free ? [] : [...locateWorks(works, { run, lines, vehicle }), ...locate(news.list, { run, lines })].sort((a, b) => a.leg - b.leg || a.from - b.from);      // 真的有公告時，不再另外排遊戲的突發狀況
  const official = !vehicle.free && !prior ? enforce(notices, { run, lines, vehicle }) : undefined, wanted = !vehicle.free && !prior && mission ? requested({ mission, run, lines, vehicle }) : undefined;
  const incidents = prior && !vehicle.free ? sameOdd(prior.incidents, lines) : official && wanted ? { slow: [...official.slow, ...wanted.slow], jam: new Set() } : official ?? wanted ?? (!vehicle.free && config.events && !notices.length ? disrupt({ run, lines, vehicle, rain: config.weather?.rain }) : undefined);
  const trip = createTrip({ vehicle, run, lines, config: start, controls, emit, weather, incidents });
  const score = createScore({ from: prior?.score, assist: config.duty ? 'duty' : config.assist, loco: !!vehicle.loco, free: vehicle.free, run: { tolerance: trip.tolerance, legs: run.legs.map((l, i) => ({ ...l, legIndex: i })) } });
  // 自製列車的里程：手機往回滑就離開的，也要記到
  const miles = config.mine && meter(config.mine, prior?.miles);
  const drove = () => free?.kept?.() ?? score.result(), note = (result) => draft.note(result, { vehicleId: vehicle.id, dirId: run.legs[0].dirId, miles: miles?.save() });
  const card = Object.assign(document.createElement('div'), { className: 'ds-coach' });
  const coach = lesson || mission ? createCoach(card, { lesson, mission, from: prior?.coach, emit, point: controls.point, tell: say, tally: config.daily && HARD.test(config.daily.kind) ? (water) => amount(config.daily.kind, sofar(config.daily.kind, score.live(), water), true) : null }) : null;
  off.push(() => coach?.destroy());
  const why = createWhy({ track: () => trip.track, vmaxKmh: vehicle.vmaxKmh });
  const prompt = pedals ? createGuide(root, { controls, why, plain: vehicle.free, quiet: !!config.free, ...(config.daily && { paused: score.froze }) }) : createPrompt(root, { why, point: controls.point, names: controls.names, simple: config.simple, push: controls.push, opens: trip.opens, task: !!(lesson || mission) });
  const steps = pedals && createSteps(), cues = createCues(), gates = lesson || config.free || vehicle.free || config.assist === 'real' ? null : createGates({ emit }), greet = createGreet({ run, lines, vehicle, date: run.date, sure: !!mission || !progress.totals().runs, night: () => sky.night, emit }), hail = createHail({ run, guided: pedals && !lesson, emit }), met = new Set();
  let hud;
  const openHud = () => { hud?.destroy(); hud = createHud($('hud'), { vehicle, track: Object.assign(Object.create(trip.track), { limit: (m) => Math.min(trip.track.limit(m), vehicle.vmaxKmh) }), boards: trip.boards, assist: config.assist, tolerance: trip.tolerance, met, notices: notices.filter((n) => n.line.track === trip.track) }); $('hud').querySelector('.dh-left').append(card); };
  openHud();
  off.push(() => hud.destroy());
  const arrive = createArrive({ berth: () => win.RideBerth, assist: config.assist, pedals, camera: !lesson && !vehicle.freight && OUTSIDE.has(vehicle.id), tolerance: trip.tolerance, timed: !config.free, daily: !!config.daily && !HARD.test(config.daily.kind), sharp: config.daily?.kind === 'time', brisk: () => trip.rate > 1, froze: score.froze, hurry: () => trip.hurry(), sound: (tone) => audio.event('parked', { tone }) });
  off.push(() => arrive.destroy());
  // 從列車視角接手同一段路，那邊才剛報過下一站，不再報一次。地圖上沒有廣播，照報
  const announce = createAnnounce({ legs: run.legs, lines, vehicle, audio, langs: vehicle.freight ? () => [] : announceLangs, heard: rolls || !!config.at && !config.map,
    onArrival: side => { if (!sleigh && !vehicle.freight) say(t(side === 'left' ? 'main.openLeft' : 'main.openRight')); },
  });
  off.push(() => announce.stop());
  const table = createTimetable(run);
  if (prior) { for (const s of score.result().stops) table.mark(s.index, s.late); table.go(at); }
  off.push(() => table.destroy());
  const desk = createDesk(root, { run, lines, vehicle, config, others, weather: () => win.RideEnv?.state?.wx });
  off.push(() => desk.destroy());

  const cab = win.DriveCab, scene = win.DriveScene;
  if (cab) {
    cab.hand = controls.hand;                            // 駕駛室裡的把手跟螢幕上的是同一支
    Promise.resolve(cab.use(vehicle.cab, vehicle.ride)).then(() => controls.fitCab(cab));
  }
  let sceneReach = trip.reach;
  scene?.tolerance(sceneReach);
  if (scene) scene.long = vehicle.lengthM;
  scene?.muteRecorded(true);
  if (prior) scene?.announce(!vehicle.freight && here.stops);
  ride.view('pano');
  ride.clock(trip.time, { date: run.date });
  await Promise.race([shine(here, start.midway ?? 0, true), new Promise((done) => setTimeout(done, 1500))]);
  if (leave) {
    loading.ready();
    await leave;
    ride.play(true);
  }
  controls.setEnabled(true);
  const list = (config.daily ?? config.week)?.board, race = !!list && (prior ? !!prior.rank && !rank.alone() : rank.joins(list));
  if (race) { rank.start(list, prior?.rank); off.push(rank.stop); }

  let log = null, chase = null;                          // 挑戰：這趟等過哪些；追回誤點的那一條
  return new Promise((resolve, reject) => {
    let paused = false, cut = false, kept = null, muted = false, synced = 0, ended = false, reason = null;
    const past = () => { const s = trip.snap; return !!s?.leg.stops && /^(running|stopped)$/.test(s.phase) && s.toStop < -trip.reach; };   // 開過停車點了，還沒停好
    const gear = { wiper: 0, lights: 1, view: 'pano' };
    const quiet = (on, keep) => { audio.mute(on, keep); scene?.mute(on); announce.mute(on); };     // 遊戲的聲音、車窗頁的到站鈴、車內廣播
    const end = (how, v = 0) => { if (!ended) { ended = true; arrive.drop(); resolve({ how, reason: reason ?? (past() ? 'past' : null), story: how === 'onward' ? free.onward(v) : free && /^(finish|quit|free|relief)$/.test(how) ? free.result(how === 'relief' || how === 'finish' && score.result().failed ? 'quit' : how) : null, kept: free?.kept?.(), off: v?.leg ? v : null, swap: how === 'finish' && swappable && run.legs.at(-1).stops && !score.result().failed ? hand : null }); } };
    if (config.free) { document.documentElement.dataset.free = config.free; free = openScene({ progress, config, vehicle, run, lines, card, trip, score, emit, arrive, ride, win, scene, say, end, rules }); off.push(() => { free.destroy(); delete document.documentElement.dataset.free; }); }
    // 現在的樣子，下次從這裡接著開。課程很短、情境自己另外記，都從頭開
    const look = () => {
      if (roam && free) draft.move({ ...free.place(), ...FRESH });
      const now = !lesson && !free && trip.save();
      return now ? { trip: now, sign: signOf(run, now.k), score: score.save(), coach: coach?.save(), rank: race ? rank.log() : null, miles: miles?.save(), waits: log, catchup: chase?.save(), incidents: keepOdd(incidents) } : null;
    };
    const broke = (why) => { if (!ended) { draft.save(look); ended = true; reject(Object.assign(new Error(why), { on: !!draft.last()?.run, bank: () => bank({ config, run, vehicle, score: { ...score, result: drove }, miles }) })); } };
    let reloading = false, leavingPage = false;
    if (!lesson) {
      const away = () => {                                   // 手機往回滑就離開的，里程也要記到
        const result = drove();
        miles?.(result);
        leavingPage = true;
        if (ended) return;
        if (went(result)) note(result);
        draft.save(look, reloading || inApp ? 'reload' : 'left');
      };
      draft.begin(config, prior);
      const shown = () => { leavingPage = false; };
      top.addEventListener('pageshow', shown);
      off.push(() => top.removeEventListener('pageshow', shown));
      top.addEventListener('pagehide', away);
      off.push(() => top.removeEventListener('pagehide', away));
    }
    active.lost = () => broke('lost');
    ride.on('error', (e) => broke(e.message));

    ears.push((type, data) => { score.event(type, data); if (type !== 'turnout' && !(vehicle.freight && type === 'doors')) audio.event(type, data); prompt.event?.(type, data); arrive.event(type, data); if (type !== 'lesson') coach?.event(type, data); });
    ears.push(music.event);
    if (free) ears.push(free.event);
    let bare = -Infinity;
    ears.push((type, data) => {
      if (type === 'line') openHud();
      else if (type === 'bare') { if (data.shut) say(t('main.bareShut')); else if (performance.now() - bare > 30000) say(t('main.bare')); bare = performance.now(); }
      else if (type === 'fail') { ({ reason } = data); say(t(`main.fail.${reason}`), 'bad'); }
      else if (type === 'violation' && data.kind === 'missed') { say(t('main.missed'), 'bad'); scene?.announce(false); }
      else if (type === 'violation' && data.kind === 'guard') say(t('main.unsignalled'), 'bad');
      else if (type === 'turnout') win.DriveMotion ? win.DriveMotion.bump(1) : cab?.bump?.();
      else if (type === 'check') say(t(`check.${data.state}`, { n: data.n, of: data.of, d: fmtSpan(Math.round(Math.abs(data.late))) }), data.state === 'slow' ? 'late' : 'good');
      else if (type === 'jam') say(t('main.jam'), 'warn');
      else if (type === 'greet') scene?.cheer?.(data.id);
      else if (type === 'hail') { scene?.flash?.(data.id); say(t('main.hail', data), 'good'); }
      else if (type === 'depart' && data.early) say(t('main.early', { n: Math.round(data.early) }), 'bad');
      else if (type === 'depart' && data.room) say(t('main.roomy', { station: stationName(data.room.to), plan: roughly(data.room.plan), usual: roughly(data.room.usual) }));
      else if (type === 'leg') {
        scene?.announce(!vehicle.freight && data.stops);
        shine(run.legs[data.index], 0, false);
        const past = run.legs[data.index - 1];
        if (past && !past.stops) table.mark(data.index - 1, trip.time - past.arr);
        table.go(data.index);
        warn(data.index);
      }
      else if (type === 'finish' && booked && !data.failed) hand(true).then((v) => end('finish', v));   // 約好在終點交班
      else if (type === 'finish' || type === 'onward') end(roam ? 'onward' : 'finish', data.v);   // 一直開：到底了就接下一趟
      else if (type === 'lesson' && data.done) setTimeout(() => end('lesson'), 1600);
    });

    // 這一段有臨時慢行：一進這段就先通知
    // 官方公告的排在前面，跟遊戲安排的分開講
    const warn = (k) => {
      const n = notices.find((x) => x.leg === k), z = incidents?.slow.find((x) => x.leg === k && x.why !== 'official');
      if (!k && !prior && news.off) say(t('notice.off', { no: config.service.no }), 'warn');
      else if (n?.slow) say(t(n.at ? 'notice.worksAt' : 'notice.works', { a: stationName(n.a), b: stationName(n.b), at: n.at && stationName(n.at), n: n.kmh, why: t(`slow.${n.why}`) }), 'warn');
      else if (n) say(t(`notice.${n.kind}`, { a: n.a && stationName(n.a), b: n.b && stationName(n.b), n: n.kmh, text: n.text }), 'warn');
      else if (z?.why === 'all') { if (!k) say(t('main.slowAll', { n: z.kmh }), 'warn'); }
      else if (z) say(z.why === 'task' ? t('main.slowTask', { n: z.kmh }) : t('main.slow', { n: z.kmh, why: t(`slow.${z.why}`) }), 'warn');
    };

    // 下車：到站開門以後，接班的駕駛（無人駕駛的線是行控中心）把車接過去。開到一半按的，下一站才交
    const swappable = !lesson && !sleigh && !vehicle.free && !vehicle.freight && !here.dirId.startsWith('tsc-') && !(config.free && config.free !== 'cruise');
    const relief = createRelief({ berth: () => win.RideBerth, control: vehicle.driverless, wake: () => ride.play(true), sound: (type, data) => audio.event(type, data) });
    off.push(() => relief.destroy());
    let booked = false, dwelt = 0;
    const docked = () => { const s = trip.snap; return s?.phase === 'dwell' && s.toStop < s.leg.span / 2; }, stop = () => run.legs.slice(trip.snap?.leg.index ?? at).find((l) => l.stops && l.to)?.to;
    // 這班車的終點，與還會不會往下開：會才演開走，那班車的終點站、路線的最後一站就停著
    const bound = async (leg) => {
      const all = config.service?.legs, i = all ? all.findIndex((l) => l.dirId === leg.dirId && l.legIndex === leg.legIndex) : -1;
      if (i >= 0) return { to: all.at(-1).to, more: i < all.length - 1 };
      const { stations } = await loadTrack(leg.dirId);
      return { to: stations.at(-1).name, more: leg.legIndex + 2 < stations.length };
    };
    async function hand(stay = false) {
      const { index } = trip.snap.leg, leg = run.legs[index], next = run.legs[index + 1], { no } = run, late = Math.round((score.stopResult()?.late ?? 0) / 60);
      booked = false;
      quiet(muted);
      controls.setEnabled(false);
      arrive.drop();
      const { to, more } = await bound(leg).catch(() => ({ to: leg.to, more: false })), train = t(`relief.${more ? 'train' : 'end'}${no ? '.no' : ''}`, { no, to: stationName(to) });
      const pic = await relief.run({ stay, leave: more, report: config.free || config.service?.loose ? t('relief.report', { train }) : t('relief.reportTime', { train, late: late >= 1 ? t('relief.late', { n: late }) : t('relief.ontime') }) });
      return { leg, pic, sec: Math.max(trip.time + ahead, (next?.dep ?? 0) + 25) };
    }
    const halt = () => {
      if (paused || ended || relief.on) return false;
      score.event('pause', trip.snap ?? {});
      ride.play(false);
      quiet(true, true);
      controls.setEnabled(false);
      return paused = true;
    };
    // 暫停時拉車廂環境音：放一秒多車聲，聽得出現在多大
    let sampling;
    const sample = (level) => {
      audio.around(level);
      if (muted) return;
      audio.mute(false); clearTimeout(sampling);
      sampling = setTimeout(() => { if (paused) audio.mute(true, true); }, 1400);
    };
    const resume = () => {
      paused = false; clearTimeout(sampling);
      quiet(muted);
      controls.setEnabled(true);
      ride.play(true);
      frame.contentWindow.focus();
    };
    // 「這是什麼」：看得到駕駛台的視角才說駕駛台
    const explain = async () => { await openTour({ controls, cab: looking() === 'pano' ? cab : null, frame, real, pedals, opens: trip.opens, rare: controls.rare() }); if (!ended) resume(); };
    async function pause(keys = false) {
      if (!halt()) return;
      const extra = document.createElement('div'), quality = document.createElement('div'), tools = document.createElement('div');
      window.RideQuality?.mount(quality);
      tools.className = 'ds-tools';
      const tool = (word, act) => { const b = document.createElement('button'), write = () => { b.textContent = word(); }; b.type = 'button'; b.className = 'dm-back'; b.onclick = () => { act(); write(); }; write(); tools.append(b); return write; };
      tool(() => t(muted ? 'main.soundOff' : 'main.soundOn'), () => music.mute(muted = !muted));
      if (!inApp && top.document.fullscreenEnabled && (top.document.fullscreenElement || !matchMedia('(display-mode: fullscreen)').matches)) top.document.onfullscreenchange = tool(() => t(top.document.fullscreenElement ? 'main.window' : 'main.full'), () => (top.document.fullscreenElement ? top.document.exitFullscreen() : top.document.documentElement.requestFullscreen()).catch(() => {}));   // 橫著開時要放大外框，只放大這一頁會轉回直的
      extra.append(tools, musicBox(), aroundSlider(sample), ...[sidewaysSwitch('ds-hand')].filter(Boolean), ...(vehicle.free ? [] : [guideSwitch('tips', true, real ? 'tips.switch.real' : undefined), guideSwitch('why', true)]), ...(choosy ? [guideSwitch('limits', true)] : []), ...(run.legs.some((l) => /^(atp|sight)$/.test(lineSystem(l.dirId))) ? [guideSwitch('lamps', true)] : []), announcePanel(), quality, ...controls.settings());
      if (keys === true) { const list = extra.querySelector('.ds-keys'); if (list) { list.open = true; requestAnimationFrame(() => list.scrollIntoView({ block: 'start' })); } }
      // 會離開這一趟的先問一次；按 Esc 回到暫停選單
      let choice, sure;
      do {
        choice = await ask(t('main.pause'), [
          ['resume', t('main.resume'), true], ['tour', t('main.tour'), 'top'], ...(config.free === 'ring' ? [] : [['restart', t('main.restart')]]), ...(lesson ? [] : [['quit', t(free ? 'free.stop' : 'main.quit')]]), ...(swappable ? [['relief', t(booked ? 'relief.cancel' : docked() ? 'main.relief' : 'relief.next')]] : []), ...(config.back ? [['back', t('main.back')]] : []), ['menu', t('main.menu')],
        ], { extra, esc: 'resume', text: cut ? t('app.offline') : undefined });
        sure = /^(resume|tour)$/.test(choice) || choice === 'relief' && (booked || !docked()) ? choice : await ask(t(`main.sure.${choice}`), [['resume', t('main.resume'), true], [choice, t(free && choice === 'quit' ? 'free.stop' : `main.${choice}`)]], { text: lesson ? null : t(config.free === 'ring' ? 'ring.stopText' : free ? (choice === 'quit' ? 'free.stopText' : 'free.leaveText') : choice === 'quit' ? 'main.sure.quitText' : choice === 'relief' ? vehicle.driverless ? 'relief.sureText.control' : 'relief.sureText' : 'main.sure.text'), esc: null });
      } while (!sure);
      top.document.onfullscreenchange = null;
      if (sure === 'tour') return explain();
      if (sure === 'resume') return resume();
      if (sure === 'relief') {
        const now = docked();
        booked = !booked;
        dwelt = now ? 9 : 0;
        resume();
        return now ? undefined : say(booked ? t(vehicle.driverless ? 'relief.asked.control' : 'relief.asked', { s: stationName(stop()) }) : t('relief.canceled'));
      }
      paused = false;
      if (sure === 'back' && !config.toMap && !config.mine) await relief.run({ seat: true });   // 坐回車廂：換駕駛接手，講一聲
      end(sure);
    }
    // 沒有真車身的車看不到車外；雪橇沒有車廂
    const views = sleigh ? ['pano', 'front', 'outside'] : VIEWS.filter((v) => (v !== 'outside' || OUTSIDE.has(vehicle.id)) && (v !== 'salon' || !vehicle.freight && (!roam || native(vehicle, run.legs[0].dirId))));   // 開到別的系統，車窗頁裡的客室是那條線的車，不給看
    // 選了車外、鏡頭因為隧道先回車頭的時候，算車頭
    const looking = () => { const now = ride.view() ?? gear.view, out = frame.contentWindow.RideOutside; return now === 'outside' && out?.ready && !out.on ? 'front' : now; };
    const turn = () => {
      if (arrive.skip()) return;                         // 月台鏡頭開著：先回原本的視角
      // 切不過去的換下一個；隧道裡看不到車外
      for (let i = 1, from = views.indexOf(looking()); i <= views.length; i++) {
        const next = views[(from + i) % views.length];
        if (next === 'outside' && trip.snap.tunnel) continue;
        if (ride.view(next) === next) { seen(next); break; }
      }
      say(t(`main.view.${gear.view}`));
    };
    // 車外鏡頭進隧道前會自己收回車頭，鈕上的字跟著換
    let wane = 0;
    const seen = (now = looking()) => {
      if (now === gear.view) return;
      gear.view = now;
      controls.setSight(now === 'pano');
      side.querySelector('b').textContent = t(`main.view.${now}`);
      side.classList.add('fresh');
      clearTimeout(wane);
      wane = setTimeout(() => side.classList.remove('fresh'), 3000);
    };
    const { fast, view: side } = createButtons(root, [['pause', ICONS.pause, () => pause(), 'P'], ['view', ICONS.view, turn, 'V'], ['fast', ICONS.fast, () => gearUp(RATES[(RATES.indexOf(rate) + 1) % RATES.length]), '← →', true], ['tour', ICONS.tour, () => halt() && explain()]]);
    // 時間倍速：→ 快一檔、← 慢一檔，點鈕輪流換；選好就一直有效，下一趟也照舊
    const times = fast.insertBefore(document.createElement('b'), fast.querySelector('kbd'));
    let rate = 1, nudged = 0;
    const gearUp = (x, quiet) => {
      rate = RATES.includes(x) ? x : 1;
      trip.speed(rate);
      times.textContent = rate > 1 ? `×${rate}` : '';
      fast.ariaPressed = String(rate > 1);
      if (quiet) return;
      say(t(rate > 1 ? (store('drive.rate') === null ? 'main.rate.first' : 'main.rate') : 'main.rate.off', { n: rate }));
      store('drive.rate', String(rate));
    };
    const shift = (d) => { const x = RATES[RATES.indexOf(rate) + d]; if (x) gearUp(x); };
    gearUp(Number(store('drive.rate')), true);
    side.insertAdjacentHTML('beforeend', `<span><em>${t('main.viewWord')}</em><b>${t('main.view.pano')}</b></span>`);
    root.append(musicButton());                          // 電腦才看得到，手機的在暫停選單裡

    controls.on('pause', () => pause());
    controls.on('help', () => pause(true));
    controls.on('faster', () => shift(1));
    controls.on('slower', () => shift(-1));
    controls.on('view', turn);
    controls.on('tour', () => halt() && explain());
    controls.on('idle', () => say(t('main.cab.auto')));
    controls.on('freed', () => say(t('main.holdOff'), 'warn'));
    const unfold = () => table.toggle($('hud').querySelector('.dh-plate'));
    controls.on('table', unfold);
    const callout = createCallout();
    const point = () => { if (trip.snap.act === 'answer' && trip.snap.reply === 'call') trip.act('answer'); const word = callout(trip.snap); if (word) score.event('call'); say(word ?? t('call.none'), word ? 'good' : ''); };
    controls.on('call', point);
    $('hud').onclick = (e) => { if (e.target.closest('.dh-plate')) unfold(); else if (pedals && e.target.closest('.dh-limit')) say(t('main.limitNow', { k: $('hud').querySelector('.dh-limit').textContent.trim() })); else if (e.target.closest('.dh-signal,.dh-limit')) point(); };
    controls.on('ack', () => trip.ack());
    // 情境按鈕、O 鍵、駕駛台的門鈕都是同一件事；還沒輪到就說為什麼
    controls.on('act', ({ act }) => { const why = trip.act(act ?? (trip.snap.doors === 'open' ? 'close' : 'open')); if (why) say(t(`main.door.${why}`)); else arrive.go(); });
    controls.on('wiper', ({ level }) => { gear.wiper = level; });
    controls.on('lights', ({ level }) => {
      gear.lights = level;
      say(t(scene?.lights?.(level) ? `main.lights.${level}` : level ? 'main.lights.day' : 'main.lights.0'));
    });
    for (const type of ['notch', 'horn', 'bell', 'reverser', 'emergency', 'cue']) controls.on(type, (data) => emit(type, data));
    for (const type of ['act', 'call', 'ack', 'hold', 'wiper', 'lights']) controls.on(type, (data) => audio.event(type, data));   // 只有按鈕的聲音
    const hidden = () => { if (document.hidden && !leavingPage) { pause(); if (!ended) draft.save(look, 'hidden'); } };
    document.addEventListener('visibilitychange', hidden);
    off.push(() => document.removeEventListener('visibilitychange', hidden));
    off.push(strays(controls.lift), strays((keep) => win.DriveCab?.lift(keep), win));
    off.push(numb(() => { reloading = true; top.location.reload(); }));         // 離開這一頁會存（上面的 away），載入完從原地接著開
    if (inApp) {
      const stop = () => { if (!ended) pause(); }, ears = { offline: () => { if (!paused && !ended) { cut = true; pause(); } }, online: () => { if (cut) document.querySelector('.ds-ask [data-value=resume]')?.click(); cut = false; } };   // 沿線邊開邊下載：斷線就停下來等，連回來自己接著開
      off.push(onBack(stop), hear('pause', stop));
      for (const [type, f] of Object.entries(ears)) { addEventListener(type, f); off.push(() => removeEventListener(type, f)); }
    } else {
      halted = () => { const on = !paused && !ended; if (on) pause(); return on; };
      cushion();
    }

    ride.on('leg', (leg) => trip.paged(leg));
    // 會車：對向車頭離耳朵幾公尺、兩車接近的速度、它多長（沒有資料，當作跟本車一樣）。一格就差太多是換了一班車，那一格不算。
    // 距離是車窗上一格畫的，要除以那一格的秒數（span）；用這一格的，畫面一頓速度就差好幾倍，會車聲會斷掉或重播
    let gap = null, span = 0;
    const passing = (dt) => {
      const beside = free?.meet ?? null, near = beside === null ? scene?.oncoming : { gap: beside - (scene?.behind ?? 0), side: 'left', far: 4 }, v = near && span > 0 ? (gap - near.gap) / span : 0, same = gap !== null && Math.abs(v) < 200;
      gap = near ? near.gap : null;
      span = dt;
      return near && same ? { ...near, v, len: vehicle.lengthM } : null;
    };
    const mirror = createMirror(root, { vehicle, scene, radio: (words, stop) => { say(words); audio.event('check', { state: stop ? 'radioStop' : 'radio' }); } });
    off.push(() => mirror.destroy());
    const cabin = createCabin(root, { vehicle, scene, room: roomOf(vehicle, config.mine) });
    off.push(() => cabin.destroy());
    const stopcue = createStopCue(root, { assist: config.assist, tolerance: trip.tolerance, opens: trip.opens, scene, flip: (need) => flip(controls.names, need), word: (key) => controls.names().word(key), chime: () => audio.event('check', { state: 'brakeNow' }) });
    off.push(() => stopcue.destroy());
    const calls = { run, say, busy: () => arrive.showing, ring: () => audio.event('check', { state: 'radio' }), waits: prior?.waits };
    if (run.catchup) { chase = createCatchup({ ...calls, from: prior?.catchup, seat: () => $('hud').querySelector('.dh-plate') }); ears.push(chase.event); off.push(() => chase.destroy()); }
    const radio = chase ?? (run.duty && createRadio(calls));
    // 畫面正上方被卡片蓋住幾像素（直拿的站名牌、實車的「前方」、警告、停站指示），號誌的放大燈牌要讓開。半秒量一次
    let roof = 0, sized = -1e4;
    const shade = () => {
      const now = performance.now(), middle = innerWidth / 2;
      if (now - sized > 500) { sized = now; roof = Math.min(innerHeight * .25, Math.max(0, ...[...document.querySelectorAll('.dh-plate, .dh-strip, .dh-alert, .sc')].map((x) => x.getBoundingClientRect()).filter((r) => r.left < middle && r.right > middle).map((r) => r.bottom))); }
      return roof;
    };
    // 車窗那一頁停了也不一定會說，遊戲收不到下一格：踏板沒有人讀，鳴笛照最後一格一直響。這一頁還畫得動、它卻不動，就算中斷，從原地接著開
    let fed = 0, blank = 0, beat = requestAnimationFrame(function look() {
      beat = requestAnimationFrame(look);
      if (!fed || paused || ended || document.hidden) { blank = 0; fed &&= performance.now(); return; }
      if (++blank === 60) audio.hush();
      if (blank > 150 && performance.now() - fed > STUCK) broke('stuck');
    });
    off.push(() => cancelAnimationFrame(beat));
    let hearing;
    let arrived = false, slack = false, told, rang, thrown = false, ahead = 0;               // ahead：看重播時旁邊的車照走，比行程快了幾秒；看完慢慢收回來
    const clear = run.wait > 20 ? run.dep + run.wait : 0;
    ride.driver = {
      frame(dt) {
        fed = performance.now(); blank = 0;
        clearInterval(hum);
        seen();
        const swap = relief.on || booked && docked(), pose = arrive.replaying || swap;           // 在演的時候行程停住
        trip.freeze(pose, swap);
        ahead = pose ? ahead + dt : Math.max(0, ahead - 0.2 * dt);
        for (const x of lines) if (x.live) x.blocks.sync(others.late);
        trip.loose(choosy && !limitsOn());
        const out = trip.frame(dt, ride.next?.ready === false);
        if (race) rank.trace(trip.snap);
        const snap = Object.assign(trip.snap, gear, { behind: scene?.behind ?? 0, reach: trip.reach, meet: passing(dt), coached: coaching() && !free });
        snap.honk = !!coach?.honk?.(snap, trip.track.tunnels);   // 任務要在這裡鳴笛
        snap.roof = trip.track.tunnel(Math.max(0, snap.m - snap.behind));   // 耳朵在不在隧道裡
        if (snap.reach !== sceneReach) scene?.tolerance(sceneReach = snap.reach);
        const folk = greet.update(snap);
        snap.friends = [...folk, ...hail.update(snap, scene?.facing, folk)];
        if (snap.red && !snap.leg.index && snap.t < clear) snap.red.left = clear - snap.t;   // 起點的紅燈大約還要幾秒
        if (steps) snap.step = free?.mute ? null : steps.next(snap);
        scene?.friends?.(folk, greet.crossings(snap));
        if (sleigh && snap.input.horn !== thrown && (thrown = snap.input.horn)) scene?.toss?.(aim(snap, folk));   // 按一下拋一個，按著不放不會一直拋
        score.feed(snap);
        radio?.update(snap, trip.trains, score.live().bad);
        free?.update(snap, dt, ahead);
        const halt = score.stopResult();
        if (halt && halt !== kept && (kept = halt).stops) note(drove());
        draft.tick(dt, look);
        if (!relief.on) arrive.update(snap, dt, !out.go);
        dwelt = docked() && !arrive.replaying ? dwelt + dt : 0;
        if (booked && !relief.on && !paused && dwelt > 1.5) hand(true).then((v) => end('relief', v));
        controls.update(snap);
        hud.update(snap);
        desk.update(snap);
        const tip = prompt.update(snap);
        if (config.assist === 'real' && /^tip\.brake/.test(tip) && told !== tip && !(snap.t - rang < 8)) { rang = snap.t; audio.event('check', { state: 'brakeNow' }); }   // 對位尺在實車不叫人煞車，換這裡響
        told = tip;
        const cue = cues(snap, tip);
        scene?.cue?.(coaching() && !free || cue?.id === 'horn' ? cue : null);   // 加減速提示關掉，軌道上的字也收
        const gate = gates?.(snap);
        scene?.gate?.(gate ? { dist: gate.dist, text: t('check.sign', gate) } : null);
        cabin.update(snap, mirror.update(snap));
        stopcue.update(snap);
        coach?.update(snap);
        snap.voice = announce.update(snap, dt, arrive.on);   // 有人在講，車聲讓一點
        // 運轉記錄仍以車頭為準，車廂與車外鏡頭在自己經過道岔的那一刻才響。
        hearing = listenerAt(trip.track, lineSystem(trip.track.id), snap.m, snap.behind, pose ? null : hearing);
        if (hearing.turnout) audio.event('turnout');
        // 行車和評分用車頭處的彎度，不把後座的彎度寫回行車快照。
        const bend = snap.behind ? trip.track.curvature(hearing.m - 20, hearing.m + 20) : snap.bend;
        const sound = { ...snap, crossAtEar: hearing.crossing ?? 999, bridge: trip.track.bridge(hearing.m),
          radius: Math.abs(bend) > 1e-5 ? 1 / Math.abs(bend) : null };
        if (relief.heard) Object.assign(sound, relief.heard(snap));
        else if (arrive.film) Object.assign(sound, arrive.film);
        else if (vehicle.freight) sound.doors = 'closed';
        audio.update(sound);
        const ring = sleigh && snap.input.horn;
        if (ring || snap.safety?.warn && !snap.safety.hush || snap.safety?.penalty || snap.voice) music.duck(ring ? 1900 : 400);   // 警示、報站時音樂小聲；雪橇的鈴比音樂輕，點一下就會響完一整段。火車鳴笛不壓：本來就比音樂大，再壓下去音量怎麼調都聽不到
        cab?.set(snap);
        scene?.signal(snap.signals, snap.t + ahead, trip.trains);
        const lamp = snap.signal?.wayside ? snap.signal : null, later = lamp && snap.leg.stops && /^(running|stopped)$/.test(snap.phase) && lamp.dist > snap.toStop;   // 停車點後面那一架，停好再看
        scene?.signalmark?.(lamp && lampSigns() && !later && !arrive.on ? { dist: lamp.dist, aspect: lamp.aspect, kind: lamp.kind, real, top: shade() } : null);
        const held = rate > 1 && snap.scale < 1.3;           // 選了快轉，現在有事要做先照原速
        if (held !== slack) fast.toggleAttribute('data-held', slack = held);
        // 從沒用過的人：前面還有一大段要等的時候提一次
        if (nudged >= 0 && (nudged = snap.could && rate === 1 && snap.phase === 'running' ? nudged + dt : 0) > 4) { nudged = -1; if (store('drive.rate') === null && !lesson) say(t(matchMedia('(hover: hover) and (pointer: fine)').matches ? 'main.rate.hintKey' : 'main.rate.hint', { fast: t('main.fast') })); }
        // 倍速時天色的時鐘會落後，隔一陣子對一次
        if (Math.abs((synced += dt * (snap.scale - 1))) > 60) { synced = 0; ride.clock(trip.time, { date: run.date }); free?.paint?.(); }
        if (snap.phase === 'opening' !== arrived && (arrived = !arrived)) table.mark(snap.leg.index, score.stopResult()?.late);
        return vehicle.freight ? { ...out, doors: 'closed' } : relief.doors ? { ...out, doors: relief.doors } : out;   // 車窗頁看到門沒開，月台上的人就不上下車
      },
    };
    if (location.hostname !== 'railisland.tw') window.Drive = { trip, controls, ride, score, run, vehicle, announce, end };
    loading.done(win);
    if (prior) { if (rolls) score.event('pause', trip.snap ?? {}); }
    else if (run.wait > 20) say(t(pedals ? 'main.holdAuto' : 'main.hold', { n: Math.max(1, Math.round(run.wait / 60)), fast: t('main.fast') }), 'warn');
    else if (config.service && run.retimed && !pedals) say(t('main.retimed', { n: run.retimed }));
    if (radio) { log = radio.list; if (!prior) radio.start(); }
    warn(at);
    win.focus();
  }).then(({ how, reason, story, kept, off: got, swap }) => { controls.destroy(); chase?.destroy(); return settle(how, { reason, story, kept, got, swap, log, chase, config, run, vehicle, score, coach, lines, race, miles, berth: win.RideBerth }); });   // 成績頁不再收駕駛按鍵
}

const settled = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));   // 等成績頁蓋上來
// 分享成績：連結打開就是同一段、同一款車
let said;   // 上一趟給的評語，連著兩趟不會一樣
const linked = ({ stops }, run) => (Array.isArray(stops) ? run.legs.slice(0, -1).filter((l) => l.stops && l.dirId === run.legs[0].dirId).map((l) => l.legIndex + 1).join('.') || 'none' : stops);   // 自己選的停站，用站序寫
function share(result, config, run, vehicle, last) {
  if (result.failed) return null;
  const pool = says(result.mark, vehicle.freight).filter((k) => k !== said), say = t(said = pool[Math.floor(Math.random() * pool.length)]);
  const q = new URLSearchParams(config.missionId ? { task: config.missionId, ...(config.daily?.id === 'weekly' && { board: config.daily.board }) } : { line: run.legs[0].dirId, from: config.fromStop, to: last.dirId === run.legs[0].dirId ? last.legIndex + 1 : config.toStop, car: vehicle.id, ...(config.ground && { tainan: 'ground' }), ...(config.stops && !config.free && { stops: linked(config, run) }) });
  return {
    text: t('share.text', { train: pickText(vehicle.name), from: stationName(run.legs[0].from), to: stationName(last.to), grade: t(`score.grade.${result.mark}`), score: result.total, say }),
    say,
    url: `https://railisland.tw/drive/?${q}`,
  };
}

// 接手的那班車繼續往下開，一樣開幾分鐘就收尾。從地圖來的，換線也接著開，下一站再遠都從月台開出去
async function further({ service, back, map }, run, done, late = 0) {
  const last = run.legs[done], leg = last && service.legs[service.legs.findIndex((l) => l.dirId === last.dirId && l.legIndex === last.legIndex) + 1];
  const config = leg && (map || leg.dirId === last.dirId) && await takeover(new URLSearchParams({ line: leg.dirId, stop: leg.legIndex, sec: leg.dep, no: service.no ?? '', ...(map && { from: 'map', f: 0, halt: 1 }) }), { date: run.date, service: service.special ? service : null });
  const behind = config && late >= 60 && await latecomer(config, late).catch(console.warn);   // 還晚著就繼續追
  return config ? { ...(behind || config), ground: tainan.ground, back, intro: null } : null;
}

// 開了一小段就記公里，不必停過站；停好一站才算一趟（core/progress.js 的 record）
const went = (result) => result.distance >= 100 || result.stops.some((s) => s.stops && s.complete && s.error !== null);
// 沒開完就離開或畫面中斷：開過的先記，任務不算過關
function bank({ config, run, vehicle, score, miles }) {
  const result = score.result();
  miles?.(result);
  draft.drop();
  if (config.mode !== 'lesson' && went(result)) keep(progress.record(result, { vehicleId: vehicle.id, dirId: run.legs[0].dirId }).newCars);
  keepInAccount();
}

// 成績圖：成績頁蓋上來了，趁車還停在月台邊拍。做不出來是 null
const postcard = (it) => settled().then(() => drawCard(it)).catch((e) => { console.warn(e); return null; });
// 成績頁整個蓋住車窗，開著的時候後面不必畫。要做成績圖的，先讓它拍完
function covered(page, card) {
  let open = true;
  Promise.resolve(card).then(() => { if (open) window.RideQuality?.rest(Infinity); });
  return page.finally(() => { open = false; window.RideQuality?.rest(0); });
}

const FRESH = { tally: null, midway: 0, at: null };       // 一直開：重新開始算
// 「回選單」回到進來的那份清單，停在剛才那一題：任務、教學、排行榜。今日任務從哪裡進來就回哪裡；不是從清單進來的回 null
function shelved({ week, daily, via, missionId, lessonId }) {
  const board = week?.board ?? ((daily?.id === 'weekly' || /^(rank|board)$/.test(via)) && daily?.board), at = board || missionId || lessonId;
  return at ? { shelf: { view: board ? 'rank' : lessonId ? 'lesson' : daily && via !== 'mission' ? 'lines' : 'mission', at } } : null;
}
// 開完或開到一半按「回選單」。一直開：情境那一頁會從上次停好的地方接，不帶出發的那一站
const shelfOf = (config) => shelved(config) ?? (config.free ? { scene: config.free === 'roam' ? { ...config, dirId: undefined } : config } : config.catchup ? { hunt: true } : null);
// 換一個難度再開同一段
const LEVEL = { easy: { assist: 'easy', simple: true }, own: { assist: 'own', simple: true }, lever: { assist: 'standard', simple: false }, standard: { assist: 'standard' }, real: { assist: 'real' } };
const relevel = (config, level) => ({ ...config, ...LEVEL[level], duty: null, challenge: false, midway: 0, at: null, intro: undefined });
const EASIER = { own: 'easy', standard: 'own', real: 'standard' };
// 這趟結束之後去哪：回傳下一趟的設定，null 是回選單，{ wanted } 是回選單替這款車挑路線。out 是已經交班的，先看成績再走到月台
async function settle(how, { reason, story, kept, got: out, swap, log, chase, config, run, vehicle, score, coach, lines, race, miles, berth }) {
  if (inApp) tidy();
  hush();
  if (kept) score = { ...score, result: () => kept };
  if (how === 'onward') { bank({ config, run, vehicle, score, miles }); return roamOn(config, run, story); }
  if (/^(menu|back|restart)$/.test(how)) {
    bank({ config, run, vehicle, score, miles });
    return how === 'back' ? leaveFor(config.back) : how === 'menu' ? shelfOf(config) : { ...config, ...(config.free === 'roam' && FRESH), intro: null };
  }
  if (how === 'lesson') {
    const next = !config.then && LESSONS[LESSONS.findIndex((l) => l.id === config.lessonId) + 1];   // 從成績頁過來練的，練完先回去開那一趟
    const choice = await ask(t('main.lessonDone'), [...(next ? [['next', t('main.nextLesson'), true]] : config.then ? [['then', t('main.lessonThen'), true]] : []), ['again', t('result.again'), !next && !config.then], ['menu', t('main.menu')]]);
    return choice === 'next' ? await lessonOf(next) : choice === 'then' ? config.then : choice === 'again' ? config : shelfOf(config);
  }
  if (story) {
    const result = score.result(), { newCars } = progress.record(result, { vehicleId: vehicle.id, dirId: run.legs[0].dirId });
    miles?.(result);
    keep(newCars);
    draft.drop();
    keepInAccount();
    const { week } = config, mine = week && cost(week.kind, story.mark), far = story.mark?.far > 0;
    if (out) story.leave = true;
    if (week && far) rank.note(week.board, mine);
    if (story.share) story.share.card = postcard({ berth, ...tale({ config, run, vehicle, story, last: run.legs[lastDone(run, result, how === 'finish')] ?? run.legs.at(-1) }) });
    const choice = await covered(showScene(config.free, week ? { ...story, title: t('mission.weekly.t'), fresh: false, best: null, week, race: race && far && rank.finish(week.board, story.mark, mine), ...(story.share && { share: { ...story.share, url: `https://railisland.tw/drive/?task=weekly&board=${week.board}` } }) } : story, { vehicle, from: run.legs[0].from, to: run.legs.at(-1).to }), story.share?.card);
    if (choice === 'relief') return getOff(out);
    if (choice === 'board') return { rank: week.board };
    if (config.free === 'roam') config = { ...config, ...story.at, ...FRESH };   // 從停下來的地方接著開
    return choice === 'again' ? { ...config, intro: null } : choice === 'other' ? { scene: { ...config, swap: config.free !== 'ring' } } : shelved(config) ?? { scene: config };
  }
  // 提早結束的，只算到停好的最後一站
  const result = score.result(), done = lastDone(run, result, how === 'finish' && !result.failed), last = run.legs[done] ?? run.legs.at(-1), halts = (legs) => legs.filter((l) => l.stops).length;
  const next = config.mine && config.service ? mineOnward(config, run, done) : config.challenge ? await further(config, run, done, chase?.rows.at(-1).late) : chase ? null : onward(config, run, lines, done);
  miles?.(result);
  const { daily: task } = config, hard = !!task && HARD.test(task.kind), sums = hard && how === 'finish' ? measure(task.kind, result, coach.status().goals[0]?.level) : null, tallied = sums?.marks.length === task?.n && sums ? { ...sums, score: cost(task.kind, sums) } : null;
  if (coach && config.missionId && !hard) result.mission = coach.status();
  const { newCars, reached } = progress.record(result, { vehicleId: vehicle.id, dirId: run.legs[0].dirId, taskId: config.friend?.old ? null : config.daily?.key ?? config.missionId });   // 隔天才開的朋友題目不算那天的今日任務
  draft.drop();
  keepInAccount();
  const good = fine(result, vehicle.id), levels = /^(free|service)$/.test(config.mode) && !config.trial && !isSleigh(vehicle.id);
  const up = levels && result.complete && (config.assist === 'standard' ? good && 'expert' : config.simple && { easy: 'own', own: 'lever' }[config.assist]);   // 先自己停車，再換真的把手，再來才是實車
  const best = (config.friend?.old ? null : progress.task(config.daily?.key)?.gap) ?? null, mine = best ?? result.gap, weekly = config.daily?.id === 'weekly', gaps = result.stops.map((s) => s.gap).filter((g) => g !== null);
  if (weekly && (hard ? tallied : result.gap !== null)) rank.note(task.board, hard ? tallied.score : result.gap);
  if (chase) return wonBack({ out, config, run, vehicle, result, chase, last, berth, reason, reached, part: how !== 'finish' || result.failed, on: next, cars: [...claim(), ...newCars] });
  const duty = log && dutyReport({ run, waits: log, result, end: last }), sharing = share(result, config, run, vehicle, last);
  if (sharing && result.stops.length) sharing.card = postcard({ berth, ...wording({ config, run, vehicle, result, last, versus: duty?.versus, task, tallied, say: sharing.say }) });
  const got = [...claim(), ...newCars], where = got.length ? await Promise.race([loadLines().catch(() => null), new Promise((ok) => setTimeout(ok, 1200))]) : null;   // 新車卡要寫在哪些線開，網路慢就不等
  const state = config.missionId && !weekly ? result.mission?.state ?? 'open' : null, quest = state === 'won' && nextMission(config.missionId, (id) => progress.task(id)?.won);
  const on = !result.failed && next, turn = good && !on && await homeward(config, run, done).catch((e) => (console.warn(e), null));
  const missed = /^(overrun|past)$/.test(reason) || result.stops.some((s) => s.stops && s.error === null), astray = missed || result.stops.some((s) => s.stops && s.scores.stop < 55), easier = levels && (config.duty ? 'real' : EASIER[config.assist]);   // 沒停進站、停車那一條是紅的：另外給兩條路
  const choice = await covered(showResult(result, { go: moves({ task: state, quest, next: on, up, car: levels && got.length > 0, turn, good }), quest: quest && { id: quest.id, level: quest.config.assist !== config.assist && quest.config.assist },
    astray: astray && { missed, drill: config.mode !== 'lesson' && !/^(easy|own)$/.test(config.assist), easier }, share: sharing, duel: rank.visible(config.daily) && !weekly && mine !== null && duel(mine, { date: config.date, n: config.daily.n, train: vehicle.name, from: run.legs[0].from, to: run.legs.at(-1).to }), back: !!config.back, off: !!swap && !out && (inApp || !adrift()), reason, duty, cars: got, lines: where, reached, near: nextUp(status(progress)),
    daily: config.daily && { date: config.date, best, friend: config.friend, task, hard, tallied, race: race && (hard ? tallied && rank.finish(task.board, { marks: tallied.marks, faults: tallied.faults, spill: tallied.spill }, tallied.score) : result.gap !== null && rank.finish(task.board, { gaps }, result.gap)) },
    handed: !!out,
    trip: { vehicle, untimed: run.untimed, line: run.legs[0].dirId, from: run.legs[0].from, to: last.to, part: (how !== 'finish' || result.failed) && { n: halts(run.legs.slice(0, done + 1)), total: halts(run.legs) } } }), sharing?.card);
  if (choice.drive) return { wanted: choice.drive };
  if (choice === 'board') return { rank: config.daily.board };
  if (choice === 'relief') return getOff(out ?? await swap());
  if (choice === 'back') return leaveFor(config.back);
  if (choice === 'quest') return { shelf: { view: 'mission', at: quest.id, open: true } };
  if (choice === 'tasks') return { shelf: { view: 'mission', at: config.missionId } };
  if (choice === 'car') return { wanted: got[0] };
  if (choice === 'drill') return { ...await lessonOf(LESSONS.find((l) => l.id === 'stop-doors')), then: { ...config, intro: null } };
  if (/^(own|lever|expert)$/.test(choice)) return relevel(config, choice === 'expert' ? 'real' : choice);
  return choice === 'easier' ? relevel(config, easier) : choice === 'turn' ? turn : choice === 'next' ? next : choice === 'again' ? { ...config, intro: null } : shelfOf(config);
}
// 追回誤點的結算：先跟真的那班對答案，評分另外一頁
async function wonBack({ out, config, run, vehicle, result, chase, last: leg, berth, reason, reached, part, on, cars }) {
  const sum = chase.result(), { no, date, old, late, due, goal } = run.catchup, { rows } = chase;
  const last = { no, date, old, late, due, to: goal.to, names: rows.map((r) => r.name), mine: rows.map((r) => r.late) }, played = rows.length > 1;
  if (played) createLedger(createBook(progress)).add({ got: sum.got, even: sum.even, last: sum.done && last });
  const share = played && sum.got > 0 ? shareOf({ sum, run, last, vehicle }) : null, lines = cars.length ? await Promise.race([loadLines().catch(() => null), new Promise((ok) => setTimeout(ok, 1200))]) : null;
  if (share) share.card = Promise.race([new Promise((ok) => { share.seen = ok; }), new Promise((ok) => setTimeout(ok, 2500, null))]).then(((draw) => (real) => postcard({ berth, ...draw(real) }))(share.card));   // 真的那班已經到了，就一起寫在圖上
  for (;;) {
    const choice = await covered(showCatchup({ sum, run, last, vehicle, waits: chase.stood, reason: result.failed && reason, share, on: !!on && !out, back: !!config.back, leave: !!out, cars, lines, reached }), share?.card);
    if (choice === 'score') {
      const to = await covered(showResult(result, { next: false, aside: true, trip: { vehicle, line: run.legs[0].dirId, from: run.legs[0].from, to: leg.to, part: part && { n: rows.length - 1, total: run.legs.filter((l) => l.stops).length } } }));
      if (to !== 'aside') return to.drive ? { wanted: to.drive } : shelfOf(config);
    } else if (choice.drive) return { wanted: choice.drive };
    else if (choice === 'relief') return getOff(out);
    else return choice === 'back' ? leaveFor(config.back) : choice === 'on' ? on : choice === 'again' ? { ...config, intro: null } : shelfOf(config);   // 再接一班、回選單，都是回誤點車的清單
  }
}
// 教學設定寫的是站名，換成站序
async function stops({ dirId, fromStop, toStop }) {
  const { loadTrack } = await import('./core/track.js'), { stations } = await loadTrack(dirId), at = (name) => stations.findIndex((s) => s.name === name);
  return { fromStop: at(fromStop), toStop: at(toStop) };
}
const lessonOf = async ({ id, config }) => ({ ...config, ...(await stops(config)), lessonId: id });

// 上次開到一半畫面就不見了：回傳從原地接著開的設定；不接就回 null，停好的站照樣記進紀錄
const NAMED = ['catchup', 'stop', 'line', 'task', 'free', 'mine', 'special', 'keep'];   // 網址指名要開哪一班、哪一題
async function regain(left) {
  if (!left) return null;
  const q = new URLSearchParams(location.search), named = NAMED.some((k) => q.has(k)), { config, run, how } = left;
  const other = named && (left.url !== location.search || q.has('mine') && !sameTrip(config?.mine));   // 這次點的是別班車：開過一陣子的先問一聲
  if (other && !draft.long(left)) { forsake(); return null; }
  // 從選單出發、還沒開到第一格就被收掉。回到這趟的出發畫面，只接一次，免得載入失敗一直重試。
  if (inApp && !named && how === 'loading' && config && !config.free && draft.fresh(left)) {
    draft.drop();
    return { ...config, intro: config.intro || {} };
  }
  const way = draft.offer(other ? { ...left, url: null } : left, named);
  const lite = how === 'on' && !!window.RideQuality?.fell();   // 沒有離開也不在背景，是整頁當掉的：畫質先調低
  if (way) {
    const { a, b, s } = run.trip, at = s === undefined ? t('intro.on.left', { station: stationName(a) }) : t('intro.between', { a: stationName(a), b: stationName(b) });
    if (way === 'ask') ready();
    if (way === 'go' || await ask(t('main.left'), [[true, t('main.left.go'), true], [false, t(named ? 'main.left.new' : 'main.menu')]], { text: `${config.mine?.name || pickText(byId(config.vehicleId).name)}・${at}`, esc: false })) {
      $('held')?.remove();
      const again = draft.retry();
      again.resume.lite = lite;
      if (again.toMap) signMap(); else if (again.mine && again.back) signHome(again.mine);
      if (config.daily || config.week) rank.look(taipeiNow().date);   // 平常是選單問的，開完要看得到名次
      return { ...again, intro: {} };
    }
  }
  forsake();
  // 情境從頭開，回到那一頁就好；環島的進度自己有存
  return !config?.free || named || !draft.fresh(left) ? null : config.week ? { rank: true } : { scene: config };
}
// 不接了：開過的記進紀錄，自製列車那一本也記
function forsake() {
  const { result, meta, config } = draft.last() ?? {};
  if (result && meta.miles) meter(config.mine, meta.miles)(result);
  if (result) try { keep(progress.record(result, meta).newCars); keepInAccount(); } catch (e) { console.warn(e); }
  draft.drop();
}

async function main() {
  if (usedEntry(draft.left())) { $('held')?.remove(); tidy(); }
  let config = await draft.take(inApp).then(regain).catch((e) => (console.warn(e), draft.drop(), null)) ?? await handover(), from = null, wanted = null, scene = null, chart = null, hunt = false;
  if (config?.scene || config?.rank) { ({ scene = null, rank: chart = null } = config); config = null; }
  for (;;) {
    tainan.ground = !!config?.ground;
    const fromMenu = !config;
    config ??= await openMenu({ progress, from, wanted, scene, rank: chart, hunt, got: from || scene || chart || hunt ? [] : claim() });   // 直接到出發頁的不說拿到什麼車，留到下次
    tainan.ground = !!config.ground;
    from = wanted = scene = chart = null;
    hunt = false;
    const off = [];
    try {
      // 情境和 App 選單選的新一趟，先記下選擇，補上沿線載入到首次行車快照之間的空檔。
      if (!config.resume && (config.free || (inApp && fromMenu && !config.lessonId))) {
        draft.begin(config);
        draft.save(() => null, 'loading');
      }
      config = await drive(config, off);
      if (config?.wanted) { wanted = config.wanted; config = null; }
      if (config?.scene) { scene = config.scene; config = null; }
      if (config?.rank) { chart = config.rank; config = null; }
      if (config?.hunt) { hunt = true; config = null; }
      if (config?.shelf) { from = config; config = null; }
      if (!config) forget();
    } catch (e) {
      if (e instanceof Left) {
        if (e.message !== 'retry' && (config.free || draft.last()?.how === 'loading')) draft.drop();
        if (config.resume && e.message !== 'retry') { forsake(); delete config.resume; }
        if (e.message === 'back') await leaveFor(config.back);
        if (e.message === 'menu') {
          forget();
          from = shelved(config);
          if (config.free && !from) scene = config;
          else from ??= config.duty || config.catchup ? config : new URLSearchParams(config.service && !config.mine && !config.service.special ? { line: config.dirId, stop: config.fromStop, sec: config.startSec, no: config.service.no ?? '', ...(config.ground && { tainan: 'ground' }) } : { line: config.dirId, from: config.fromStop, to: config.toStop, car: config.vehicleId, ...(config.mine && { own: config.mine.id }), ...(config.ground && { tainan: 'ground' }) });
          config = null;
        }
        continue;
      }
      console.error(e);
      const lost = e.message === 'lost', stuck = e.message === 'stuck';
      const on = e.on || config.resume, near = config.free === 'roam' && e.bank && draft.last()?.config;   // 開到一半的，從原地接著開；一直開從最近的那一站出發
      const again = await ask(t(stuck ? 'main.stuck' : lost ? 'main.lost' : 'main.failed'), [[true, t(on ? 'main.left.go' : lost ? 'main.restart' : 'main.retry'), true], [false, t('main.menu')]], { text: t(stuck ? 'main.stuckHere' : on ? 'main.lostHere' : lost ? 'main.lostText' : 'main.failedText') });
      if (again && e.on) config = { ...draft.retry(), intro: {} };
      else if (e.bank) e.bank();
      else if (!again && config.resume) forsake();
      if (again && near) config = near;
      if (again && config.free === 'ring') { scene = config; config = null; }   // 進度已經往前了，回去從存好的那一站接
      else if (!again) { if (config.free || draft.last()?.how === 'loading') draft.drop(); forget(); config = null; }
    } finally {
      for (const f of off.reverse()) f();
    }
  }
}
main();
