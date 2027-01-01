// 林鐵的停車點與月台。機車固定在同一頭：牽引時里程算在車頭，推進時算在車尾，車廂伸在前面。
// 一般站整列停在月台正中央。分道沒有旅客，整列開過道岔才折返。
(() => {
  'use strict';
  const w = window;
  const HALF = 35;                       // 編組 70 公尺的一半：機車 10＋客車 5×12
  const SUGAR = 14.5, RAILCAR = 4.4;     // 糖鐵：機車 6＋觀光客車 4×5.6；勝利號只有一節 8.8
  const CANE = 91;                       // 虎尾線：機車 6＋甘蔗車 40×4.4
  const PAST = 15;                       // 分道：列車中央要超過站點幾公尺，車尾才離開道岔
  const REACH = HALF + 2;                // 月台從站點往前後各伸多遠
  const EDGE = 1.18;                     // 月台邊離軌道中心，車寬 2.1 公尺，縫約 13 公分
  const fork = name => /^第[一二]分道$/.test(name);
  const asked = new URLSearchParams(w.frameElement?.src?.split('?')[1] || location.search).get('body'); // 網址會被 view.js 換掉，選的車款看外框的
  const alone = id => asked ? asked === 'tscvictory' : /^tsc-xinying-/.test(id); // 新營線平常跑勝利號
  const half = id => /^tsc-huwei/.test(id) ? CANE : /^tsc-/.test(id) ? alone(id) ? RAILCAR : SUGAR : HALF;
  const stations = id => w.catalog.find(l => l.id === id).stations;
  // 列車中央停在站點前方幾公尺。分道是每條線的頭或尾，出發時方向反過來
  const middle = (id, k) => fork(stations(id)[k].name) ? k ? PAST : -PAST : 0;

  // 機車在後面推的：兩分道之間，以及跟本線直通的神木線
  const back = id => /^afr-main-2-/.test(id) || (w.core90?.trip?.id === id && !!w.core90.trip.reverse23);

  // 林鐵車身的首扇門落後機車前端 11.475 m，正對最前一座踏階。
  // 借車換機車或改客車數量時，遊戲另傳車頭停標。列車模式維持五節客車。
  const q = new URLSearchParams(location.search);
  const stepHead = +q.get('forestHead') > 15 && +q.get('forestHead') <= 35 ? +q.get('forestHead') : 34.075;
  w.stop90 = {
    fit,
    at: (id, k, pushed = back(id)) => /^(獨立山|多林|十字路)$/.test(stations(id)[k].name) ? stepHead : middle(id, k) + (pushed ? -half(id) : half(id)),
    // 其他列車（對向車、同向車）的最前端停在哪裡
    stopFor: (id, k, len) => middle(id, k) + len / 2,
    // 車尾視角要知道整列多長（tail90.js）
    len: id => /^tsc-/.test(id) ? 2 * half(id) : null,
    index: (id, name) => stations(id).findIndex(s => s.name.replace(/臺/g, '台') === name.replace(/臺/g, '台')),
  };

  // 車包的月台只從站點往兩頭各畫九到三十公尺，補到蓋得住整列車；邊緣離車身有的四公分、有的三十公分，統一。
  // 獨立山、多林、十字路是股間踏台，分道不辦客運，不做連續月台。
  const fitted = new WeakSet();
  function fit(trip) {
    if (fitted.has(trip)) return;
    fitted.add(trip);
    for (const e of [trip.style.from, trip.style.to]) {
      if (fork(e.spec.name) || ['獨立山','多林','十字路'].includes(e.spec.name)) continue;
      if (Object.getOwnPropertyDescriptor(e, 'd')?.get) continue; // 從車上走下月台時另排的那一層乘客，尺寸跟著月台走
      // 糖鐵的月台短，前後又不一樣長，照車站表的長度，人才不會站到月台外
      if (/^tsc-/.test(trip.id)) { e.back = e.spec.back; e.front = e.spec.front; e.cap = Math.max(e.back, e.front); }
      else e.cap = Math.max(e.cap, REACH);
      e.d = EDGE;
    }
  }
  // 車包先排乘客再蓋月台，兩處都可能是第一個用到月台尺寸的。月台視角的乘客另有一層，隨時重讀尺寸，不必先補
  if (w.b90) {
    const { begin } = w.b90;
    w.b90.begin = function(scene, trip) { fit(trip); return begin.apply(this, arguments); };
  }
  if (w.RailCrowd135 && !new URLSearchParams(location.search).has('seat')) {
    const crowd = w.RailCrowd135;
    w.RailCrowd135 = Object.create(crowd, {install:{enumerable:true, configurable:true, writable:true, value(three, trip, ...rest) {
      fit(trip);
      return crowd.install(three, trip, ...rest);
    }}});
  } else w.berth90 = fit; // 從月台上車以後備的下一站間照補（見 seat/seat.js）
})();
