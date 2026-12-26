// 三鶯線的月台：兩節編組 35 公尺，實際月台約 37～46 公尺（OpenStreetMap 各站月台），車包卻畫成 60 或 130 公尺。
// 停車點不動（整列中央停在站點），月台縮到剛好蓋得住列車。車外看到的車身借用別款，有 43.5 公尺，車尾在站點後 26 公尺，照它留。
(() => {
  'use strict';
  const HALF = 27, w = window, {stop90, b90, RailCrowd135: crowd} = w;
  stop90.fit = trip => {
    for (const e of [trip.style.from, trip.style.to]) {
      e.cap = HALF;
      if (e.spec) e.spec = {...e.spec, len: 2 * HALF, back: HALF, front: HALF};
    }
  };
  // 車包先排乘客再蓋月台，兩處都可能是第一個用到月台尺寸的
  if (b90) {
    const {begin} = b90;
    b90.begin = function(scene, trip) { stop90.fit(trip); return begin.apply(this, arguments); };
  }
  if (crowd) w.RailCrowd135 = Object.create(crowd, {install:{enumerable:true, configurable:true, writable:true, value(three, trip, ...rest) {
    stop90.fit(trip);
    return crowd.install(three, trip, ...rest);
  }}});
})();
