// App 車窗的放空與行程，iPhone 和 Android 共用這一份。鈕由 App 畫，按了叫 RailRide.zen(true|false)、RailRide.trip(true|false)。
// 放空時字和按鈕跟著車窗頁一起收、點一下叫回來，App 的鈕照 {type:'quiet', on} 收放。換下一班由 App 挑好再送一次 open（map.js 的 change）。
/* global RailRide, I18N_LANG, stationName */
window.RideZen = (() => {
  'use strict';
  const tx = (...x) => x[['zh-TW', 'en', 'ja', 'ko'].indexOf(I18N_LANG)];
  const el = (tag, name = '', text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };
  const HIDE = `:is(#mm1,#mm1open,#info50){transition:opacity .4s,visibility .4s}
    body.rx-tour.clear :is(#mm1,#mm1open,#info50){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
    @media(max-width:560px) and (orientation:portrait){
      body.s22ride #rideTop50{grid-template-areas:"station tools" "info tools" "caption tools"}
      body.s22ride.clear #rideTop50{grid-template-areas:"info tools" "caption tools"}
      body.s22ride #info50{flex-wrap:wrap}}
    @media(min-width:561px){:is(#mm1,#mm1open){margin-top:54px!important}} /* 寬畫面 App 的鈕是兩列，小地圖讓到第二列下面 */
    @media(min-width:561px) and (max-width:960px),(min-width:561px) and (max-height:640px){
      body.s22ride.a21keys #rideTop50{grid-template-columns:clamp(168px,24vw,210px) minmax(0,1fr) ${I18N_LANG === 'zh-TW' ? 200 : 300}px}}` + ('bar' in document.documentElement.dataset ? `
    body.rx-tour :is(footer,#views19,#tools){opacity:0!important;visibility:hidden!important;pointer-events:none!important}
    body.s22ride.rx-tour #rideTop50{grid-template-columns:minmax(0,1fr) 0px!important}` : ''); // 右邊那一欄都讓給 App 的按鈕，左邊的字在自己那一欄換行。網站版在 ride/explore.js 的 themeControls
  document.head.append(el('style', '', `
    :root{--rz-paper:#fffdf6;--rz-ink:#3a3226;--rz-muted:#6b5f4a;--rz-navy:#2a4a73;--rz-on:#fffdf6;--rz-line:#c9b98f;--rz-soft:#f7f0dd}
    :root[data-theme=dark]{--rz-paper:#0c1221;--rz-ink:#f4f7fd;--rz-muted:#a9b8d4;--rz-navy:#afcbf5;--rz-on:#0c1322;--rz-line:#33415f;--rz-soft:#18233a}
    .rz-last{position:fixed;inset:0;z-index:2147480000;background:#0d1b28;opacity:0;transition:opacity .4s}
    .rz-last img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
    .rz-last::after{content:'';position:absolute;inset:0;background:rgba(9,16,26,.52)}
    .rz-last p{position:absolute;z-index:1;left:50%;top:50%;transform:translate(-50%,-50%);margin:0;width:max-content;max-width:86vw;text-align:center;color:#fffdf6;font-weight:800;font-size:20px;line-height:1.5}
    .rz-last small{display:block;font-size:13px;font-weight:700;letter-spacing:.12em;opacity:.8}
    #rzTrip{position:fixed;z-index:2147480001;inset:auto 0 0 auto;box-sizing:border-box;width:min(410px,100vw);height:min(560px,68vh);margin:0;padding:0;max-width:none;max-height:none;flex-direction:column;overflow:hidden;
      color:var(--rz-ink);background:var(--rz-paper);border:1px solid var(--rz-line);border-radius:12px 12px 0 0;box-shadow:0 15px 55px #04172838}
    #rzTrip[open]{display:flex}
    #rzTrip::backdrop{background:#06172563}
    @media (min-width:600px){#rzTrip{inset:12px max(12px,var(--safe-right,0px)) 12px auto;height:auto;border-radius:12px}}
    #rzTrip header{flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 4px 0 16px;color:var(--rz-on);background:var(--rz-navy)}
    #rzTrip h2{margin:0;font-size:15px;font-weight:900;line-height:1.3;letter-spacing:.1em}
    #rzTrip button{width:44px;height:44px;border:0;background:none;color:inherit;font-size:20px}
    #rzTrip ol{list-style:none;margin:0;padding:8px 16px max(8px,var(--safe-bottom,0px));overflow:auto;overscroll-behavior:contain;position:relative;flex:1}
    #rzTrip li{position:relative;display:flex;align-items:center;gap:10px;min-height:44px;padding:4px 10px 4px 8px;box-sizing:border-box;border-radius:8px;font-size:15px;line-height:1.4}
    #rzTrip li::before{content:'';position:absolute;left:14px;top:0;bottom:0;width:3px;background:var(--rz-line)}
    #rzTrip li:first-child::before{top:50%} #rzTrip li:last-child::before{bottom:50%}
    #rzTrip i{position:relative;flex:none;box-sizing:border-box;width:15px;height:15px;border:3px solid var(--rz-muted);border-radius:50%;background:var(--rz-paper)}
    #rzTrip b{flex:1;overflow-wrap:anywhere} #rzTrip time{color:var(--rz-muted);font-size:14px;font-weight:600;font-variant-numeric:tabular-nums}
    #rzTrip .past{opacity:.55} #rzTrip [aria-current]{color:var(--red);background:var(--rz-soft)} #rzTrip [aria-current] i{border-color:currentColor}
    #rzTrip p{margin:14px 16px;color:var(--rz-muted);font-size:14px;line-height:1.5}`));

  const T = () => window.RideTransport, page = () => T().snapshot()?.frame.contentDocument;
  let on = false, seen = null;
  const watch = new MutationObserver(() => tell());
  let told = false;
  function tell() { const quiet = on && !!seen?.body.classList.contains('clear'); if (quiet !== told) RailRide.post({ type: 'quiet', on: told = quiet }); }
  // 每次上車都是新的車窗，重新套一次
  function apply() {
    const d = page();
    if (d && d !== seen) {
      watch.disconnect(); seen = d;
      if (!d.getElementById('rxZenCss')) { const css = d.createElement('style'); css.id = 'rxZenCss'; css.textContent = HIDE; d.head.append(css); }
      watch.observe(d.body, { attributes: true, attributeFilter: ['class'] });
    }
    seen?.body?.classList.toggle('rx-tour', on);
    tell();
  }
  const place = (name, sys) => stationName(name, sys);
  // 留住上一班車的最後一格，寫上下一班去哪。回傳淡掉它的函式
  async function last(pack) {
    const box = el('div', 'rz-last'), words = el('p'), stops = pack.stops?.filter(s => s.stop !== false), since = performance.now();
    const shot = await window.RideDrive.shot(T().snapshot().frame.contentWindow);
    if (shot) { const img = new Image(); img.alt = ''; img.src = shot; await img.decode().catch(() => {}); box.append(img); }
    if (stops?.length) words.append(el('small', '', pack.title || pack.train), el('b', '', `${place(stops[0].name, pack.sys)} → ${place(stops.at(-1).name, pack.sys)}`));
    box.append(words); document.body.append(box); void box.offsetWidth; box.style.opacity = 1;
    await new Promise(ok => setTimeout(ok, 420));
    return async () => {
      await new Promise(ok => setTimeout(ok, Math.max(450, 2000 - performance.now() + since))); // 下一班去哪要來得及看完
      box.style.transition = 'opacity .7s'; box.style.opacity = 0; setTimeout(() => box.remove(), 750);
    };
  }

  // ── 行程：這班車停哪些站、現在到哪。位置由 App 決定，這裡只看不跳站
  const sheet = el('dialog'), list = el('ol'), bar = el('header'), shut = el('button', '', '×');
  sheet.id = 'rzTrip'; bar.append(el('h2', '', tx('本班行程', 'Journey', '行程', '여정')), shut); sheet.append(bar, list); document.body.append(sheet);
  shut.setAttribute('aria-label', tx('關閉', 'Close', '閉じる', '닫기')); shut.onclick = () => sheet.close();
  sheet.onclick = e => { if (e.target === sheet) sheet.close(); };
  let rows = [], timer = 0;
  sheet.onclose = () => { clearInterval(timer); RailRide.post({ type: 'panel', on: false }); };
  const hm = sec => [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60].map(x => String(x).padStart(2, '0')).join(':');
  function mark() {
    const s = T().snapshot(); if (!s) return sheet.close();
    const at = rows.findIndex(r => r.x.dep >= s.sec);
    rows.forEach(({ li, x }, i) => { li.className = x.dep < s.sec ? 'past' : ''; if (i === (at < 0 ? rows.length - 1 : at)) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current'); });
  }
  function trip(open) {
    if (!open) return sheet.close();
    const s = T()?.snapshot(); if (!s?.ready || sheet.open) return;
    list.replaceChildren(); rows = [];
    for (const x of s.stops || []) if (x.stop) { const li = el('li'); li.append(el('i'), el('b', '', place(x.name, RailRide.info.sys)), el('time', '', hm(x.arr))); list.append(li); rows.push({ li, x }); }
    if (!rows.length) list.append(el('p', '', tx('這班車沒有完整時刻表。', 'No full timetable for this train.', '時刻表がありません。', '전체 시간표가 없습니다.')));
    sheet.showModal(); shut.blur(); mark(); timer = setInterval(mark, 1000); RailRide.post({ type: 'panel', on: true });
    const now = list.querySelector('[aria-current]'); if (now) list.scrollTop = Math.max(0, now.offsetTop - 60);
  }
  return Object.freeze({ set(value) { on = !!value; apply(); }, apply, last, trip });
})();
