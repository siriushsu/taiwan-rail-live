// App 車窗裡的天氣鈕。選項、文字與規則都是 weather.js 那一份，這裡只管放在哪、什麼時候收起。
// 掛在車窗頁最下面那排控制列的上方，所以會跟著它避開瀏海、一起出現、一起收起。
// 經過臺南的班次旁邊多一顆「臺南路段」：現在的地下線或切換前的地面線，按了原地重新上車。
(() => {
  'use strict';
  const W = window.RideWeather, KEY = 'trainmap-ride-weather', KEEP = 36e5;
  // 每上一班車都是新網頁。一小時內換車沿用上次手動選的天氣，之後回到沿線實際天氣。
  try {
    const last = JSON.parse(localStorage.getItem(KEY));
    if (Date.now() - last?.at < KEEP && ['clear', 'overcast', 'rain', 'fog'].includes(last.mode)) W.choose(last.mode);
  } catch {}
  function remember() {
    try {
      if (W.mode === 'auto') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify({ mode: W.mode, at: Date.now() }));
    } catch {}
  }

  const word = (...list) => list[['zh-TW', 'en', 'ja', 'ko'].indexOf(I18N_LANG)];
  function tainan(doc) {
    const T = window.RideTainan;
    if (!state.followTrain || !T.passes(state.followTrain)) return '';
    const box = doc.createElement('span'), b = doc.createElement('button'), now = doc.createElement('b');
    box.id = 'tainan'; b.type = 'button';
    now.textContent = T.ground ? word('地面線', 'Surface', '地上線', '지상선') : word('地下線', 'Underground', '地下線', '지하선');
    b.append(word('臺南路段', 'Tainan', '台南区間', '타이난 구간'), now);
    b.addEventListener('click', () => { T.ground = !T.ground; RailRide.realign(); });
    box.append(b);
    return box;
  }

  function mount(doc) {
    const foot = doc.querySelector('footer');
    if (!foot || doc.getElementById('sky')) return;
    const css = doc.createElement('style');
    css.textContent = `
      footer>#sky{position:absolute;left:0;bottom:calc(100% + 8px);display:block;padding:3px;pointer-events:auto}
      #sky button{font-size:13px;gap:6px;padding-inline:8px;-webkit-tap-highlight-color:transparent}
      #sky>button{padding-inline:11px}
      #sky>span{display:block}
      #sky>span button{padding-inline:11px}
      #sky button>b{color:var(--navy,#2A4A73);font-weight:600}
      #sky.open>button,#sky.open>span,#sky:not(.open)>div{display:none}
      #sky .rw-source{display:flex;gap:14px;align-items:baseline;justify-content:space-between;padding:6px 8px 4px;font-size:13px}
      #sky [role=status]{color:var(--muted,#6B5F4A);font-size:12px}
      #sky .rw-controls{display:flex;gap:2px}
      #sky .rw-controls button{flex:1 0 auto}
      #sky [role=switch]::before{content:'';width:27px;height:17px;border-radius:12px;background:radial-gradient(circle at 8.5px 50%,#fff 6px,transparent 6.5px) #687783}
      #sky [aria-checked=true]::before{transform:scaleX(-1);background-color:#1b8448}
      body.a21open #sky{display:none}`;
    doc.head.append(css);
    const box = doc.createElement('div'), pill = doc.createElement('button'), card = doc.createElement('div');
    box.id = 'sky'; box.className = 'bar'; pill.type = 'button';
    W.mount(card);
    const open = on => { box.classList.toggle('open', on); pill.setAttribute('aria-expanded', String(on)); };
    const label = () => {
      const now = doc.createElement('b');
      now.textContent = card.querySelector(`[data-weather=${W.mode}]`).textContent;
      pill.replaceChildren(card.querySelector('strong').textContent, now);
    };
    pill.addEventListener('click', () => { open(true); card.querySelector('button').focus({ preventScroll: true }); });
    card.addEventListener('click', e => { if (e.target.closest('button')) { label(); remember(); } });
    // 車窗頁碰畫面才重新計時，碰按鈕不算；選到一半會被收掉。碰天氣鈕就自己延後，五秒沒動作再一起收。
    const shell = doc.body.classList;
    let until = 0, timer = 0;
    box.addEventListener('pointerdown', () => {
      until = performance.now() + 5000; clearTimeout(timer);
      timer = setTimeout(() => { open(false); if (doc.defaultView?.core90?.playing) shell.add('clear'); }, 5000);
    });
    doc.querySelector('#world').addEventListener('pointerdown', () => { until = 0; clearTimeout(timer); });
    new doc.defaultView.MutationObserver(() => {
      if (!shell.contains('clear')) return;
      if (performance.now() < until) shell.remove('clear'); else open(false);
    }).observe(doc.body, { attributes: true, attributeFilter: ['class'] });
    label(); open(false);
    box.append(pill, tainan(doc), card); foot.append(box);
  }
  window.RideSky = { mount };
})();
