// 開車時下一站是邊開邊蓋的，一口氣蓋完，手機的畫面會停半秒。每做滿幾毫秒就讓出一格，剩下的下一格再做。
// 分頁在背景時沒有下一格可等，改成時間到就繼續。hurry 是進場時：畫面還沒露出來，不用讓。
export function pace(hurry, ms = 5) {
  let since = performance.now();
  const rest = async () => {
    did(performance.now() - since);
    await new Promise((go) => {
      let tries = 3;
      const late = setTimeout(go, 120), frame = (at) => {
        if (busy(at) && tries--) return requestAnimationFrame(frame);
        clearTimeout(late);
        go();
      };
      requestAnimationFrame(frame);
    });
    since = performance.now();
  };
  rest.due = () => !hurry && performance.now() - since > ms;
  return rest;
}
// 月台與沿線是兩邊同時在蓋。這一格裡已經有一邊做了一大塊，另一邊就再等一格，不要疊在同一格。
let last = 0;
const did = (ms) => { if (ms > 8) last = performance.now(); }, busy = (at) => last > at;
// 開車途中自動備的下一段（line90.js 會標 ease）：做多久就歇三倍的時間，攤開來備。離到站剩 25 秒就不歇，照原本一格做一塊。
// 不是這種的不管，照場景包原本的讓法：第一次載入、跳站、電腦在地圖背後先備好的車廂。
const NEAR = 25, REST = 3;
let since = 0, seen = null, rate = 1;
// 離到站還有幾秒，照真的時間算：快轉時車的時間走得比較快。隔半秒以上才量，相鄰兩格抖動太大。
const left = (core, at) => {
  const dt = (at - seen?.at) / 1000, v = (core.t - seen?.t) / dt;
  if (seen?.core !== core || !(dt < 5) || v < 0 || v > 12) seen = { core, at, t: core.t }; // 剛開始、換了一段、跳站
  else if (dt > 0.5) { rate = Math.max(1, v); seen = { core, at, t: core.t }; }
  return (core.trip.duration - core.t) / rate;
};
globalThis.pace90 = (next) => {
  if (!next?.ease || next.ready || window.frameElement?.inert) return;
  const now = performance.now(), took = Math.min(200, now - since), until = now + REST * took;
  did(took);
  return new Promise((go) => {
    let tries = 3;
    const frame = (at) => {
      const early = left(window.core90, at) > NEAR && performance.now() < until;
      if (!next.dead && window.N90 === next && (early || busy(at) && tries--)) return requestAnimationFrame(frame);
      since = performance.now();
      go(true);
    };
    requestAnimationFrame(frame);
  });
};
