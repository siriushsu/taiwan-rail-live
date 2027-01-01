// App 的列車視角：替 ride/entry.js 扮演網站主頁。地圖、班表與派車都在 App，這裡只把 App 送來的位置換成主頁那幾支函式的答案，
// 路線選擇、對位、換景、聲音與天色仍由 entry.js 處理，網站改好的 App 也跟著好。
//
// App → 頁面（window.RailRide，參數是 JSON 字串）
//   open(開場包)、curve(曲線)、step(行駛包)、pause(true|false)、sound(true|false)、music({playing, title})、drive()
//   zen(true|false) 放空，字和按鈕收掉；trip(true|false) 行程清單。車窗開著時再送一次 open＝放空換到這一班
// 頁面 → App：{type:'loaded'}、{type:'ready'}、{type:'back'}、{type:'failed', why}、{type:'music', op:'toggle'|'next'}
//   ready 帶 zen:true＝這一頁有放空與行程；放空換好車會再送一次 ready
//   {type:'quiet', on} 放空時字和按鈕收掉了沒、{type:'panel', on} 行程清單開著沒
// 開車：drive() 把車窗換成開車頁（drive/，跟 App 說話的方式寫在 drive/core/app.js）。網址帶 drive=1 是從地圖直接去開，不進車窗：收 open 與約一秒的 step，量出車速就換頁
// 配樂由 App 的播放器放，車上螢幕的音樂鍵只轉達。App 沒送過 music 就當作沒有音樂，按鍵停用
//
// 共同欄位：v 固定 2；simSec 地圖時鐘（當日秒數）；rate 倍速，暫停 0；now 地圖時鐘是否跟著真實時間
// 開場包 {v, simSec, rate, now, sys, train, title, date, wallDay, …}
//   國鐵、高鐵、阿里山  stops:[{name, arr, dep, stop, plannedDwell}]、prevNight；高鐵另有 stations:[{name, d}]（公里）
//   聖誕老人雪橇        sys 是 tra_sched，另有 sleigh:{day, n}（哪一天的第幾趟）；沿途每站都列，中間站 stop 是 false。沒有 feed
//   山海號、平原號      sys 是 tra_sched、train 是 8888／8889，stops 是正在跑的那一程（臺北到枋寮或回程）。只開車，沒有 feed
//   自製列車            另有 mine:{id, name, modelId}。只開車，沒有 feed
//   捷運、輕軌          id、line:{id, loop, hasShape, stations:[{name, lat, lon, d}], runs:[站間行駛秒]}，
//                       照時刻表的班次另有 trip:[站序, 秒, …]、tripDay、express
// 行駛包 {v, simSec, rate, now, self, feed?}
//   self  {lat, lon, t}；t 是這班車此刻的班表秒，跟 stops、trip 同一條時間軸
//         官方即時的捷運另有 {p, at, dir, no, term, next, nextSec, ended}：p 站序（可帶小數）、at 停靠中、dir 1 遞增 -1 遞減
//   feed  只有台鐵：{own:{sec, hold?, run?}, cars, runs}，內容照 ride/tra/runtime/trip/feed.mjs 檔首的行駛包
// 曲線 {v, simSec, points:[[秒差, 站序＋到下一站的里程比例], …]}，高鐵用；停站中是整數
/* global haversineKm, runBetween, freqTrainTime, klrtTripDirection */
const DAY = 86400;
const rideArg = new URLSearchParams(location.search);
const rideNear = (t, ref) => t + DAY * Math.round((ref - t) / DAY); // 換成最接近 ref 的那一天

var I18N_LANG = ['en', 'ja', 'ko'].includes(rideArg.get('lang')) ? rideArg.get('lang') : 'zh-TW';
document.documentElement.lang = I18N_LANG;
document.documentElement.dataset.theme = rideArg.get('theme') === 'dark' ? 'dark' : 'light';
document.documentElement.dataset.buttons = rideArg.get('buttons') || 1; // App 在右上角畫幾顆鈕
if (rideArg.get('can') === 'zen') document.documentElement.dataset.zen = '';  // 再加「行程」「放空模式」兩顆
if (rideArg.get('bar') === '1') document.documentElement.dataset.bar = ''; // 放空時 App 在下方放一排按鈕，右上角不放（舊版 App 沒有這一項）

window.RailRide = (() => {
  'use strict';
  let pack = null, step = null, stepAt = 0, prior = null, curve = null;
  let held = null; // 換車的空檔 App 照樣在送，先排著，換好再依序補上
  let phase = 'loading', moving = false, trouble = '', drift = 0, trail = [], since = 0;
  const contexts = [];
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Base = window[name];
    if (Base) window[name] = class extends Base { constructor(...a) { super(...a); contexts.push(this); } resume() { RailSpeaker.yield(this); return super.resume(); } };
  }

  // iPhone 的網頁聲音預設照靜音鍵。車聲要跟 App 的跟車聲、配樂一樣，切到靜音也放
  if (window.webkit?.messageHandlers?.railRide) RailSpeaker.use('train', true);

  function post(message) {
    const ios = window.webkit?.messageHandlers?.railRide;
    if (ios) ios.postMessage(message); else window.RailRideHost?.post(JSON.stringify(message));
  }
  function fail(why) { if (phase === 'gone') return; phase = 'gone'; post({ type: 'failed', why }); }
  // 兩包之間照倍速往前推。App 停送超過兩秒就停在原地，不自己猜位置。
  const lag = () => step ? Math.min(2, (performance.now() - stepAt) / 1000) * step.rate : 0;
  const clock = () => step ? (step.simSec + lag() + DAY) % DAY : 0;
  // 地圖時鐘比這班車的班表秒快多少：誤點、待避等候都在裡面
  const late = () => step ? rideNear(step.simSec - step.self.t, 0) : 0;

  // ── 台鐵：App 已經照同一份格式算好，補上兩包之間走過的時間就交給車窗
  function feedOf() {
    const runs = new Map(), sent = new Map();
    let own = null, ownSent = null, listed = new Set(), at = null, base = null;
    const api = {
      take(f) {
        if (f.own.run) own = f.own.run;
        for (const [no, run] of Object.entries(f.runs || {})) runs.set(no, run);
      },
      work: () => true,
      prepare: () => !!own,
      get own() { return own; },
      reset() { ownSent = null; sent.clear(); },
      packet(_, most = 2) {
        const f = step.feed, more = lag(), now = clock();
        at = at == null ? now : at + rideNear(now - base, 0); base = now;
        const go = c => c.hold ? { sec: c.sec, hold: true } : c.pace ? { sec: c.sec + more * c.pace, pace: c.pace } : { sec: c.sec + more };
        const me = go(f.own), cars = [], add = {}, on = new Set();
        if (ownSent !== own) me.run = ownSent = own;
        for (const c of f.cars || []) {
          const run = runs.get(c.no);
          if (!run) continue;
          if (sent.get(c.no) !== run) {
            if (most-- > 0) { sent.set(c.no, run); add[c.no] = run; } else if (!sent.has(c.no)) continue;
          }
          cars.push({ no: c.no, ...go(c) }); on.add(c.no);
        }
        // 車窗會忘掉沒列到的車，再出現時要整份重送
        for (const no of listed) if (!on.has(no)) sent.delete(no);
        const near = new Set((f.cars || []).map(c => c.no));
        for (const no of runs.keys()) if (!near.has(no)) runs.delete(no);
        listed = on;
        return { v: 1, at, rate: step.rate, own: me, cars, runs: add };
      }
    };
    return api;
  }

  // ── 官方即時的捷運車：兩包之間平滑，畫面慢一包
  function observed() {
    const b = step.self, a = prior?.self;
    let p = b.p;
    if (a && Number.isFinite(a.p) && Math.abs(b.p - a.p) < 1) {
      const u = Math.min(1, (performance.now() - stepAt) / Math.max(50, stepAt - prior.at));
      p = a.p + (b.p - a.p) * u;
    }
    return { ...b, p };
  }

  // 高鐵：某一秒在第幾站、走了多少。停站照班表到離站，行駛中照 App 的曲線
  function segment(tr, sec) {
    const s = tr.stops, t = schedWrapT(s, sec);
    if (t < s[0].arrSec || t > s.at(-1).depSec) return null;
    let i = 0;
    while (i < s.length - 1 && s[i + 1].arrSec <= t) i++;
    if (t <= s[i].depSec) return { i, dwell: true, f: 0 };
    let f = (t - s[i].depSec) / (s[i + 1].arrSec - s[i].depSec);
    const x = curve && rideNear(sec - curve.simSec, 0), q = curve?.points;
    if (q?.length > 1 && x >= q[0][0] && x <= q.at(-1)[0]) {
      let lo = 0, hi = q.length - 1;
      while (hi - lo > 1) { const m = lo + hi >> 1; if (q[m][0] <= x) lo = m; else hi = m; }
      const at = q[lo][1] + (q[hi][1] - q[lo][1]) * (x - q[lo][0]) / (q[hi][0] - q[lo][0]);
      f = Math.max(0, Math.min(1, at - i));
    }
    return { i, dwell: false, f };
  }

  // 動態島、瀏海與底部橫條：App 只在進場時量一次（上,右,下,左）。轉向後先照手機的習慣換邊，再跟網頁量到的 seen 取大的。
  const [st = 0, sr = 0, sb = 0, sl = 0] = (rideArg.get('safe') || '').split(',').map(x => +x || 0);
  let wide = sr || sl ? true : null;   // 進場時是不是橫拿。左右有留白一定是；沒有就等頁面有了尺寸再看
  function turned() {
    const now = innerWidth > innerHeight, cut = Math.max(st, sr, sl);
    if (wide == null && innerWidth) wide = now;
    if (now === wide || Math.min(screen.width, screen.height) >= 700) return [st, sr, sb, sl];   // 平板轉向不換邊
    if (!now) return [cut, 0, Math.max(sb, 34), 0];
    const bar = window.RailRideHost ? Math.min(st, 28) : 0;   // Android 橫拿時狀態列還在，iPhone 會收起來
    return sb ? [bar, cut, Math.min(sb, 21), cut] : [bar, 0, 0, 0];   // 有主畫面鍵的 iPhone 橫拿沒有留白
  }
  window.RideEdges = seen => {
    const px = turned().map((x, i) => Math.max(x, seen[i])), css = document.documentElement.style;
    css.setProperty('--safe-top', px[0] + 'px'); css.setProperty('--safe-right', px[1] + 'px');
    return px;
  };

  function follow() {
    const p = pack, sys = p.sys;
    state.wallDay = p.wallDay || p.date;
    if (p.stops) {
      const stops = p.stops.map(s => ({ name: s.name, arrSec: s.arr, depSec: s.dep, stop: s.stop, _plannedDwell: s.plannedDwell || undefined }));
      if (p.prevNight) stops._prevNight = true;
      if (p.stations) stops[0].segLn = { stations: p.stations };
      state.followTrain = { sys, train: p.train, title: p.title, stops, _rday: p.date };
      if (p.sleigh) {
        const { day, n } = p.sleigh;
        Object.assign(state.followTrain, { xmasSleigh: true, _sleighTrip: p.sleigh });
        state.xmasSleigh = { day, trips: { [n]: p.sleigh }, recs: { [n]: state.followTrain } };
      }
      return;
    }
    const line = { ...p.line, _sys: sys, _ttServiceDay: p.tripDay, segs: p.line.runs?.map(run => ({ run })) };
    line._tt = p.trip ? [p.trip] : null;
    state.freqFollow = p.trip ? { ln: line, tr: p.trip } : { ln: line, core: true, vehicleId: p.id };
  }

  async function enter(view) {
    trouble = '';
    if (!window.RideTransport?.canEnter()) return fail('unsupported');
    const ok = await window.RideTransport.enter(view, null, !!view);
    if (!ok || !window.RideTransport.snapshot()) return fail(trouble || 'enter');
    window.RideSky.mount(window.RideTransport.snapshot().frame.contentDocument);
    drift = 0;
    return true;
  }
  async function start() {
    phase = 'entering';
    follow();
    state.ready = true;
    if (await enter()) { phase = 'shown'; window.RideZen.apply(); post({ type: 'ready', zen: true }); }
  }
  // 放空換車：留住上一班車的最後一格，寫下一班去哪，原地重新上車
  async function change(json) {
    const eyes = window.RideTransport.snapshot()?.frame.contentWindow.views19, view = eyes?.choice || eyes?.current;
    phase = 'changing'; held = []; moving = true;
    const lift = await window.RideZen.last(JSON.parse(json));
    await window.RideTransport.exit(true);
    step = prior = curve = null; trail = []; state.followTrain = state.freqFollow = state.xmasSleigh = null;
    phase = 'open'; RailRide.open(json);
    const late = held; held = null;
    for (const [name, text] of late) RailRide[name](text);
    for (const t0 = performance.now(); !step;) { if (performance.now() - t0 > 8000) return fail('timeout'); await new Promise(ok => setTimeout(ok, 50)); }
    follow();
    if (!await enter(view)) return;
    moving = false; phase = 'shown'; window.RideZen.apply(); post({ type: 'ready', zen: true });
    lift();
  }
  // 換成開車頁。home 是開完要回哪裡，q 是接手哪班車，沒有就到選單
  function depart(home, q) {
    const to = new URLSearchParams({ app: 1, home, lang: I18N_LANG, theme: document.documentElement.dataset.theme });
    for (const [k, v] of q || []) to.set(k, v);
    phase = 'gone';
    location.replace('drive/wide.html?' + to);
  }
  // 從地圖直接去開：捷運的車速要看幾步的位置才量得出來
  function hop() {
    if (!state.ready) { follow(); state.ready = true; since = performance.now(); }
    let q = null;
    try { q = pack.mine ? handMine() : window.RideDrive.map(); } catch (e) { console.warn('[開車]', e); }
    if (performance.now() - since > 1000) depart('map', q);
  }
  // 自製列車不在班表裡：連停站表一起交給開車頁（drive/core/mine.js），跟網站的跟車面板給同一份
  function handMine() {
    const stops = state.followTrain.stops.map(({ name, arrSec, depSec, stop }) => ({ name, arrSec, depSec, stop }));
    const { lat, lon, t: sec } = step.self, halt = stops.some(s => s.stop && sec >= s.arrSec && sec < s.depSec);
    sessionStorage.setItem('railisland.drive.mine', JSON.stringify({ v: 1, ...pack.mine, design: pack.mine.design ?? null, sys: pack.sys, stops, map: true,
      now: { sec, lat, lon, halt, kmh: halt ? 0 : RailRide.kmh ?? 0 } }));
    return [['mine', 1]];
  }
  // 車窗的時鐘是自己走的（台鐵除外），手機休眠回來可能跟 App 差一截；差多了就原地重新對位
  async function realign() {
    if (moving || phase !== 'shown') return;
    moving = true;
    try { await window.RideTransport.exit(); if (await enter()) window.RideZen.apply(); } finally { moving = false; }
  }
  addEventListener('ridetransportchange', () => setTimeout(() => {
    if (moving || phase !== 'shown' || window.RideTransport.snapshot()) return;
    if (trouble) return fail(trouble);
    phase = 'gone'; post({ type: 'back' });
  }));

  return {
    // 換臺南路段也走這裡：外殼才知道是原地重新上車，不是離開
    realign,
    // 以下給 entry.js 用的主頁函式讀
    get info() { return pack; }, get self() { return step?.self || null; }, clock, late, observed, segment,
    trouble(text) { trouble = String(text); },
    heard(sec) { drift = rideNear(sec - clock(), 0); },
    // 最近幾秒平均的時速
    get kmh() {
      const a = trail[0], b = trail.at(-1);
      return b && b.sec > a.sec ? haversineKm(a, b) / (b.sec - a.sec) * 3600 : null;
    },
    feed: null,
    // 給 App 呼叫
    boot() {
      for (const [id, op] of [['musicBtn', 'toggle'], ['musicNextBtn', 'next']]) document.getElementById(id).onclick = () => post({ type: 'music', op });
      phase = 'idle'; post({ type: 'loaded' });
    },
    open(json) {
      if (phase === 'shown' && !moving) return void change(json).catch(e => { console.warn('[列車視角]', e); fail('error'); });
      const p = JSON.parse(json);
      if (p.v !== 2) return fail('version');
      pack = p; this.feed = p.sys === 'tra_sched' && !p.sleigh ? feedOf() : null;
    },
    curve(json) { if (held) return held.push(['curve', json]); curve = JSON.parse(json); },
    step(json) {
      if (held) return held.push(['step', json]);
      const now = performance.now();
      if (step) prior = { self: step.self, at: stepAt };
      step = JSON.parse(json); stepAt = now;
      state.playing = step.rate > 0;
      state.clockAtNow = !!step.now;
      if (step.feed) this.feed?.take(step.feed);
      if (step.simSec < trail.at(-1)?.sec) trail = [];
      trail.push({ lat: step.self.lat, lon: step.self.lon, sec: step.simSec });
      while (trail[0].sec < step.simSec - 3) trail.shift();
      if (pack && phase === 'idle' && rideArg.get('drive')) hop();
      else if (pack && phase === 'idle') start().catch(e => { console.warn('[列車視角]', e); fail('error'); });
      else if (phase === 'shown' && !this.feed && Math.abs(drift) > 2) realign();
    },
    async drive() {
      const until = performance.now() + 4000, ready = () => { const s = window.RideTransport.snapshot(); return s?.ready && !s.seeking; };
      while (!moving && phase === 'shown' && !ready() && performance.now() < until) await new Promise(done => setTimeout(done, 100));
      if (moving || phase !== 'shown' || !ready()) return post({ type: 'stay' });
      moving = true;
      const { q } = await window.RideDrive.seat('ride');
      depart('ride', q);
    },
    zen(on) { window.RideZen.set(on); },
    trip(on = true) { window.RideZen.trip(on); },
    post,
    pause(on) { for (const c of contexts) (on ? c.suspend() : c.resume()).catch(() => {}); },
    sound(on) { for (const c of contexts) (on ? c.resume() : c.suspend()).catch(() => {}); },
    music(json) {
      const m = JSON.parse(json);
      RailSpeaker.share('music', m.playing);
      state.music = { audio: { paused: !m.playing }, enabled: true, title: m.title || '' };
    }
  };
})();

// ═════════ 以下是 entry.js、weather.js、quality.js 會用到的主頁名稱 ═════════
var state = {
  ready: false, playing: true, speedMult: 1, mode: 'live', clockAtNow: true, wallDay: '',
  followTrain: null, freqFollow: null, trains: null, live: null, music: null,
  // 時鐘永遠以 App 為準；entry.js 每秒寫回的是車窗自己的時鐘，拿來看兩邊差多少
  get simSec() { return RailRide.clock(); },
  set simSec(sec) { RailRide.heard(sec); }
};
var SCHED_K = 1, photoRide = null, _blockSim = null;
var M = { raw: null, getZoom: () => 0, getCenter: () => ({ lat: RailRide.self.lat, lng: RailRide.self.lon }) };
var apiUrl = path => path;
var mplCurrentSrc = () => state.music.title, mplTrackName = title => title;
var isPlayTrain = () => false, loadRiding = () => false, liveActive = () => false, metroLiveOn = () => false;
var musicSceneOpened = () => {}, musicSceneClosed = () => {};   // 雪橇換聖誕歌是主頁播放器的事，App 的配樂由 App 放
var updateBlockHolds = () => {}, restartRideBlocks = () => {}, alignLiveClock = () => {}, syncTimeUI = () => {}, armTick = () => {};
function tick() {}
function setSimSec(sec) { state.simSec = sec; }
function setPlaying(on) { state.playing = on; }
function showToast(text) { RailRide.trouble(text); }
function todayStr() { return new Date(Date.now() + 288e5).toISOString().slice(0, 10); }

// 國鐵、高鐵、阿里山
const rideHsr = tr => tr.sys === 'thsr_sched';
function blockKeyOf(tr) { return tr.sys + ':' + tr.train; }
function blockHoldSec() { return 0; }
function blockRunDelay(tr) { return rideHsr(tr) ? 0 : RailRide.late(); }
function schedWrapT(s, t) { return rideNear(t - (s[0].segLn ? RailRide.late() : 0), (s[0].arrSec + s.at(-1).depSec) / 2); }
function trainSeg(tr, sec) { return RailRide.segment(tr, sec); }
function trainPos() { return RailRide.self; }
function trainPosAt() { return RailRide.self; }
var followSpeedKmh = () => RailRide.kmh, followDisplaySec = () => RailRide.self.t;
function followDwellOf(tr, sec) { const g = RailRide.segment(tr, sec), s = g?.dwell && tr.stops[g.i]; return s && s.stop !== false ? s : null; }
function traRunDay() { return RailRide.info.date; }
function trainDisplayNo(tr) { return tr.title || tr.train; }
// 重新上車是新的車窗，行駛資料要整份重送
window.RideFeed = Object.freeze({ open: () => { RailRide.feed?.reset(); return RailRide.feed; } });
var xmasSleighDay = () => state.xmasSleigh?.day ?? null, xmasSleighFollowTick = () => {};   // 換下一趟由 App 的跟車接手
// 雪橇的車窗向主頁要這兩句
var t = text => ({ 下一站: ['Next stop', '次の駅', '다음 역'], 已抵達終點: ['Arrived at the terminus', '終点に到着しました', '종점 도착'] })[text]?.[['en', 'ja', 'ko'].indexOf(I18N_LANG)] || text;

// 捷運、輕軌
// 站名譯名跟主頁同一份索引
var stationNames = {};
if (I18N_LANG !== 'zh-TW') fetch('i18n/stations.json').then(r => r.json()).then(d => {
  stationNames = d.systems;
  for (const f of document.querySelectorAll('#en1Ride iframe')) f.__labels?.paint();
}).catch(() => {});
function stationName(name, sys) {
  const rows = stationNames[sys] || {}, bare = name.replace(/(?:車站|站)$/, '');
  for (const s of [name, bare]) for (const key of [s, s.replace(/台/g, '臺'), s.replace(/臺/g, '台')]) {
    const found = rows[key]?.[I18N_LANG];
    if (found) return found.replace(/_([^_]+)/g, ' ($1)');
  }
  return name;
}
function freqSysIdOf(ln) { return ln._sys; }
function freqTripKey(ln, tr) { return [ln._sys, ln.id, tr[0], tr[1], tr.at(-2), tr.at(-1)].join(':'); }
function freqThroughTrip(ln, tr) { return tr; }
function metroShiftSec() { return 0; }
function tymcKindOf(ln) { return ln._sys === 'tymc' && RailRide.info.express ? 'exp' : null; }
// 時刻表班次。誤點扣在這裡，回傳的下一站時刻是實際會到的時刻，跟主頁相同
function freqTrainInfoAt(ln, tr, t) {
  const raw = freqTrainTime(tr, t), n = tr.length, late = RailRide.late();
  if (raw == null) return { pos: null };
  let i = n - 2;
  for (let j = 1; j < n; j += 2) if (tr[j] > raw - late) { i = j - 1; break; }
  const { lat, lon } = RailRide.self;
  return { pos: { lat, lon }, nextName: ln.stations[tr[i]].name, nextSec: tr[i + 1] + late, loop: !!ln.loop,
    termName: ln.loop ? null : ln.stations[tr[n - 2]].name, routeDirection: ln.loop ? klrtTripDirection(ln, tr) : null };
}
function metroCoreFollowRecordWithGrace(f) { return RailRide.self ? { ln: f.ln } : null; }
function metroCoreVehicleInfo({ ln }) {
  const v = RailRide.observed();
  return { ln, pos: { progress: v.p, atStation: !!v.at, direction: v.dir > 0 ? 2 : 1, lat: v.lat, lon: v.lon }, loop: !!ln.loop,
    routeDirection: ln.loop ? v.dir : null, terminalDisplay: !!v.ended, source: 'app', officialNo: v.no || '',
    termName: v.term || '', nextName: v.next || '', nextSec: v.nextSec ?? null };
}
var trtcOfficialFollowRecord = metroCoreFollowRecordWithGrace, trtcOfficialVehicleInfo = () => null;
