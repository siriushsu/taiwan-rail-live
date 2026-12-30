// 放空模式：一頁選四種看法——看群車、跟一班車、坐在車上、坐在月台。點了就開始，放空中下方都是同一排按鈕。
// 看法存在 state.ambientStyle：hotspot、follow、train、platform；進出放空仍是 index.html 的 setAmbient。
// 手機的車上與月台各是一頁只載一個系統的主頁（entry.js 的 reopen），換看法時由那邊帶著走。
// App 的月台頁（window.RIDE_APP）也載這一支，選單與按鈕由 App 自己畫，只用 start、leave、next。
(() => {
  'use strict';
  if (window.ZenMenu || typeof state === 'undefined' || typeof setAmbient !== 'function') return;
  const T = window.RideTransport, $ = id => document.getElementById(id), app = !!window.RIDE_APP;
  const tx = (zh, en, ja, ko) => ({ en, ja, ko })[I18N_LANG] || zh;
  const sleep = ms => new Promise(ok => setTimeout(ok, ms));
  const LAST = 'trainmap-zen-last';

  const KINDS = {
    hotspot: () => [tx('看群車', 'Watch many trains', '列車群を見る', '여러 열차 보기'), tx('鏡頭停在車多的地方', 'Stays where the trains are busiest', '列車の多い場所を映します', '열차가 많은 곳을 비춰요')],
    follow: () => [tx('跟一班車', 'Follow one train', '1本の列車を追う', '열차 한 대 따라가기'), following() || tx('隨機挑一班跟著走', 'Picks a train at random and follows it', 'ランダムに選んで追いかけます', '무작위로 골라 따라가요')],
    train: () => [tx('坐在車上', 'Sit on board', '車内に座る', '열차에 앉기'), tx('坐進車廂看沿路風景', 'Scenery from inside the train', '車窓の景色を眺めます', '차창 밖 풍경을 봐요')],
    platform: () => [tx('坐在月台', 'Sit on a platform', 'ホームに座る', '승강장에 앉기'), tx('看車進站、離站', 'Watch trains come and go', '列車の発着を眺めます', '열차가 오가는 모습을 봐요')]
  };
  const able = kind => kind === 'train' ? !!(T && window.RideExplore) : kind === 'platform' ? !!window.RidePlatform : true;
  const riding = () => !!T?.snapshot?.(), seated = () => !!window.RidePlatform?.current;
  const where = () => seated() ? 'platform' : riding() ? 'train' : null;
  function following() {
    if (!state.followTrain && !state.freqFollow) return '';
    const n = String(state.followTrain?.train ?? '');
    return /^\d+$/.test(n) ? tx(`跟著 ${n} 次`, `Follows train ${n}`, `${n}列車を追います`, `${n}열차를 따라가요`) : tx('跟著現在這一班', 'Follows this train', '今の列車を追います', '지금 이 열차를 따라가요');
  }
  const last = () => { try { return localStorage.getItem(LAST) || { follow: 'follow', hotspot: 'hotspot' }[localStorage.getItem('trainmap-ambient-style')]; } catch { return null; } };
  const remember = kind => { try { localStorage.setItem(LAST, kind); } catch {} };

  // ── 換到哪一種看法 ──
  let going = false, veil = null;
  async function cover(on) {
    if (app) return;
    veil ||= document.body.appendChild(Object.assign(document.createElement('div'), { id: 'zenVeil' }));
    document.body.classList.toggle('zen-going', on);
    if (on) { void veil.offsetWidth; veil.classList.add('on'); await sleep(380); } else veil.classList.remove('on');
  }
  // who：手機從車上換到「跟一班車」時，剛才坐的那一班
  async function start(kind, who) {
    if (going || !KINDS[kind] || !able(kind)) return false;
    const from = where();
    if (state.ambient && state.ambientStyle === kind && (kind === from || !from && kind !== 'platform')) return true;
    if (typeof loadRiding === 'function' && loadRiding() && (kind === 'train' || kind === 'platform')) { say(tx('請先結束地圖上的乘車紀錄。', 'Finish recording your ride first.', '乗車記録を先に終了してください。', '탑승 기록을 먼저 종료하세요.')); return false; }
    going = true; remember(kind); T?.unlock?.();
    try {
      if (kind === 'train') await board(from); else if (kind === 'platform') await sit(from); else await look(kind, from, who);
    } finally { going = false; cover(false); sync(); }
    return true;
  }
  const begin = kind => { setAmbientStyle(kind); if (!state.ambient) setAmbient(true); };
  // 從座位上起來。坐著開始的放空換到地圖以後，離開時一樣回到放空前的樣子
  async function rise(from, kind) {
    window.RideExplore?.stopAmbient(); state.ambientStyle = kind;
    if (state._preAmbient) state._preAmbient.stay = false;
    if (from === 'train') await T.exit(true); else window.RidePlatform.close();
  }
  async function look(kind, from, who) {
    if (RIDE_LITE) { window.RideExplore?.stopAmbient(); return T.map(kind); } // 這一頁沒有地圖，換回完整的那一頁再開始
    if (from) { await cover(true); await rise(from, kind); }
    begin(kind);
    if (who && kind === 'follow') who();
  }
  async function board(from) {
    if (from === 'platform' && !RIDE_LITE) { await cover(true); await rise(from, 'train'); document.body.classList.add('rx-tour'); }
    begin('train');
  }
  async function sit(from) {
    if (from === 'platform') return begin('platform');
    if (RIDE_LITE) { window.RideExplore?.stopAmbient(); state.ambientStyle = 'platform'; const id = station(); return T.platform(id, ...text(id), null); }
    if (from === 'train') { await cover(true); await rise(from, 'platform'); }
    begin('platform');
    const P = window.RidePlatform, root = document.documentElement.classList, id = await until(() => station(), 15000);
    if (id && P.open(id) && !P.current) await until(() => P.current || !root.contains('ride-cover'), 60000); // 手機正在換頁
    if (!P.current) { setAmbient(false, true); say(tx('月台開不起來，請再試一次。', 'The platform did not open. Try again.', 'ホームを開けませんでした。もう一度お試しください。', '승강장을 열지 못했어요. 다시 시도해 주세요.')); }
  }
  async function until(ok, ms) { for (const t = performance.now(); performance.now() - t < ms; await sleep(60)) { const v = ok(); if (v) return v; } return null; }
  // 只載一個系統的那一頁不管選到哪一站都會換頁；完整地圖只挑班次已經載好的
  function station(not) {
    const P = window.RidePlatform, whole = RIDE_LITE || matchMedia('(pointer:coarse)').matches && !!window.RideQuality?.lite;
    const list = window.ZEN_STATIONS.map(P.find).filter(id => id && id !== not && (whole || P.ready(id)));
    return list[Math.floor(Math.random() * list.length)];
  }
  const text = id => { const p = window.RidePlatform.places[id]; return [p.sys, stationName(p.name, p.sys) + '\n' + tx('正在準備月台…', 'Setting up the platform…', 'ホームを準備しています…', '승강장을 준비하고 있어요…')]; };
  const say = words => showToast(words, { wrap: true });

  function next() {
    const kind = state.ambientStyle;
    if (kind === 'train') return window.RideExplore?.next();
    if (kind === 'platform') {
      const id = station(window.RidePlatform.current?.id); if (!id) return;
      return RIDE_LITE ? T.platform(id, ...text(id), null) : window.RidePlatform.move(id);
    }
    if (kind === 'hotspot') { if (state.followTrain || state.freqFollow) clearFollow(); state._hotNext = 0; return; }
    if (!state.followLock) setFollowLock(true);
    if (state.autoTour) nextTourTrain(); else setAutoTour(true);
  }
  // 從地圖開始的回地圖；本來就坐在車上、月台的，留在座位上
  function leave() {
    const from = where(), home = from && !state._preAmbient?.seat;
    setAmbient(false, true);
    if (home) from === 'train' ? T.exit() : window.RidePlatform.close();
  }
  // 月台關掉了（按返回、Esc）：放空也跟著結束，回到放空前的樣子
  function risen() {
    if (going) return;
    if (state.ambient && state.ambientStyle === 'platform') setAmbient(false, true); else if (!state.ambient) restoreAmbient();
  }

  // ── 選單 ──
  const svg = d => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="${d}"/></svg>`;
  const title = () => tx('放空模式', 'Ambient mode', '鑑賞モード', '멍하니 보기');
  let menu = null, bar = null;
  function open(anchor) {
    if (app) return;
    menu?.remove();
    const now = state.ambient ? state.ambientStyle : null, was = now || last(), m = state.music, phone = document.body.classList.contains('mobile-shell');
    menu = document.createElement('dialog'); menu.id = 'zenMenu'; menu.setAttribute('aria-labelledby', 'zenTitle'); menu.classList.toggle('sheet', phone);
    const row = (act, name, value = '') => { const b = document.createElement('button'); b.type = 'button'; b.className = 'zm-row'; b.dataset.do = act; b.innerHTML = '<b></b><span><u></u><i aria-hidden="true">›</i></span>'; b.firstChild.textContent = name; b.querySelector('u').textContent = value; return b; };
    menu.innerHTML = `<div class="zm-head"><h2 id="zenTitle">${title()}</h2><button type="button" class="zm-x" aria-label="${tx('關閉', 'Close', '閉じる', '닫기')}">${svg('M5 5l14 14M19 5 5 19')}</button></div><div class="zm-body"><div class="zm-cards"></div></div>`;
    for (const kind of Object.keys(KINDS)) {
      if (!able(kind)) continue;
      const [name, desc] = KINDS[kind](), b = document.createElement('button');
      b.type = 'button'; b.className = 'zm-card'; b.dataset.zen = kind; b.innerHTML = '<span class="zm-pic"><em></em></span><b></b><small></small>';
      b.querySelector('b').textContent = name; b.querySelector('small').textContent = desc;
      if (kind === was) { b.classList.add('last'); b.querySelector('em').textContent = now ? tx('現在', 'Now', '表示中', '지금') : tx('上次', 'Last', '前回', '지난번'); if (now) b.setAttribute('aria-current', 'true'); }
      menu.querySelector('.zm-cards').append(b);
    }
    const body = menu.querySelector('.zm-body');
    if (musicAvailable() && m) body.append(
      row('song', tx('配樂', 'Music', '音楽', '음악'), m.audio?.src ? mplTrackName(mplCurrentSrc()) : ''),
      row('sleep', t('睡眠定時'), m.sleepAt ? mplMmss(Math.max(0, Math.ceil((m.sleepAt - Date.now()) / 1000))) : tx('關', 'Off', 'オフ', '끔')));
    if (phone && (riding() ? window.RideExplore : !seated() && window.railViewControls)) body.append(row('more', tx('更多設定', 'More settings', 'その他の設定', '설정 더 보기')));
    menu.addEventListener('click', e => {
      if (e.target === menu) return menu.close(); // 點到外面
      const b = e.target.closest('button'); if (!b) return;
      menu.close();
      if (b.dataset.zen) start(b.dataset.zen);
      else if (b.dataset.do === 'more') riding() ? window.RideExplore.open('settings') : window.railViewControls.open('angle');
      else if (b.dataset.do) player();
    });
    menu.addEventListener('keydown', e => e.stopPropagation());
    const box = menu; box.addEventListener('close', () => { box.remove(); if (menu === box) menu = null; });
    document.body.append(menu); menu.showModal();
    if (!phone) { // 貼著按鈕往上打開
      let r = (anchor || bar).getBoundingClientRect(); if (!r.width) r = { left: innerWidth / 2, width: 0, top: innerHeight - 70 };
      const w = menu.offsetWidth, foot = Math.max(12, innerHeight - r.top + 10);
      Object.assign(menu.style, { left: Math.max(12, Math.min(innerWidth - w - 12, r.left + r.width / 2 - w / 2)) + 'px', bottom: foot + 'px', maxHeight: innerHeight - foot - 12 + 'px' });
    }
    (menu.querySelector('.zm-card.last') || menu.querySelector('.zm-card')).focus({ preventScroll: true });
  }
  function player() { $('musicPlModal').classList.add('rx-over'); musicPlOpen(); }

  // ── 放空中的那一排 ──
  function sync() {
    if (!bar) return app ? window.RIDE_APP.zen?.() : undefined;
    const kind = state.ambientStyle, set = (id, words, full) => { const b = $(id); if (b.textContent !== words) b.textContent = words; if (full) b.setAttribute('aria-label', full); };
    bar.setAttribute('aria-label', title());
    set('zenNext', kind === 'hotspot' ? tx('換一段', 'Another spot', '別の場所', '다른 곳') : kind === 'platform' ? tx('換一站', 'Another station', '別の駅', '다른 역') : tx('換一班', 'Another train', '別の列車', '다른 열차'));
    set('zenLook', tx('換看法', 'Change view', '見方を変える', '보는 방법'));
    set('zenOff', tx('離開放空', 'Exit', '終了', '종료'), tx('離開放空', 'Exit ambient mode', '鑑賞モードを終了', '멍하니 보기 종료'));
    if (state.ambient) document.documentElement.style.setProperty('--zen-lift', Math.ceil(innerHeight - bar.getBoundingClientRect().top) + 'px');
    (state._placeFsOverlays || (() => {}))(document.body.classList.contains('fs'));
  }
  if (!app) {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = './ride/zen.css'; css.onload = () => { document.body.classList.add('zen-ui'); sync(); }; document.head.append(css);
    bar = document.createElement('div'); bar.id = 'zenBar'; bar.setAttribute('role', 'toolbar');
    bar.innerHTML = '<div class="zb-btns"><button type="button" id="zenNext"></button><button type="button" id="zenLook" aria-haspopup="dialog"></button><button type="button" id="zenOff" class="zb-off"></button></div>';
    const song = $('mplAmbient');
    if (song) { bar.prepend(song); song.querySelector('.mpl-name').addEventListener('click', () => $('musicPlModal').classList.add('rx-over')); }
    document.body.append(bar);
    $('zenNext').onclick = next; $('zenLook').onclick = () => open(bar); $('zenOff').onclick = leave;
    addEventListener('resize', () => { if (state.ambient) sync(); });
    window.ResizeObserver && new ResizeObserver(() => { if (state.ambient) sync(); }).observe(bar);
  }
  window.ZenMenu = { open, start, leave, next, sync, risen, get busy() { return !!menu?.open || !$('musicPlModal').hidden; } };
  sync();
})();
