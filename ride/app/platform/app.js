// App 的車站面板直接開月台時，主頁跟 App 說話用的一小段。index.html 只在這種時候載入，要早於其他程式（聲音要從第一個就記著）。
// App → 這裡（window.RailRide，跟 ride/app/map.js 同一組名字）：pause(true|false)、sound(true|false)、music(JSON 字串 {playing, title})、back()、drive()
// 這裡 → App：{type:'loaded'}、{type:'ready'}、{type:'back'}、{type:'failed', why}、{type:'music', op:'toggle'|'next'}、{type:'photo', name, data}（jpeg 的 base64）、
//   {type:'drive'} 在車廂裡按了「開車」（網址帶 can=drive 的 App 才有這顆）：App 備好就叫 drive()，換到開車頁；接不了手回 {type:'stay'}。開完 App 用 ?resume=1 接回同一班車
window.RIDE_APP = (() => {
  'use strict';
  const root = document.documentElement, home = RIDE_RELAY.home.app, contexts = [];
  ['top', 'right', 'bottom', 'left'].forEach((k, i) => root.style.setProperty('--safe-area-inset-' + k, (home.safe[i] || 0) + 'px'));
  root.dataset.theme = home.theme;
  for (const name of ['AudioContext', 'webkitAudioContext']) {
    const Base = window[name];
    if (Base) window[name] = class extends Base { constructor(...a) { super(...a); contexts.push(this); } };
  }
  const ios = window.webkit?.messageHandlers?.railRide, all = on => { for (const c of contexts) (on ? c.resume() : c.suspend()).catch(() => {}); };
  if (ios && navigator.audioSession) navigator.audioSession.type = 'playback'; // 切到靜音也放，跟 App 其他聲音一樣
  let left = false;
  const app = {
    music: { ok: false, playing: false, title: '' },
    post(message) { if (left) return; if (ios) ios.postMessage(message); else window.RailRideHost?.post(JSON.stringify(message)); },
    // 離開：畫面留在最後一格，由 App 淡出
    leave(why) { app.post(why ? { type: 'failed', why } : { type: 'back' }); left = true; }
  };
  window.RailRide = {
    pause: on => all(!on), sound: all,
    music(json) { const m = JSON.parse(json); app.music = { ok: true, playing: !!m.playing, title: m.title || '' }; },
    back() { if (!window.RidePlatform?.back?.()) app.leave(); },
    async drive() {
      const s = window.RideTransport?.snapshot();
      if (!s?.ready || s.seeking) return app.post({ type: 'stay' });
      window.RideDrive.keep();
      document.getElementById('en1Ride').classList.add('rx-away');
      const { q } = await window.RideDrive.seat('ride'), to = new URLSearchParams({ app: 1, home: 'ride', lang: I18N_LANG, theme: home.theme });
      for (const [k, v] of q) to.set(k, v);
      left = true; location.replace('./drive/wide.html?' + to);
    }
  };
  app.post({ type: 'loaded' });
  // 月台蓋上來（自己有進度條和「回地圖」）就請 App 換過來
  const seen = () => { if (!document.querySelector('#seatRide,#seatPick,#en1Ride.show')) return; look.disconnect(); app.post({ type: 'ready' }); };
  const look = new MutationObserver(seen); look.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  return app;
})();
