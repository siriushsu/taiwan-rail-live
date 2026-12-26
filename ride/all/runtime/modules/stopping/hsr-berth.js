// 高鐵台北：站點不在月台中央，往南的一側月台前 135、後 201 公尺，往北的前 206、後 131 公尺。
// 車包把月台畫成站點前後一樣長、取較短的那一邊，304 公尺的列車就有三、四十公尺露在外面。
// 停點表照其他高鐵站取 310 公尺，這裡把整座月台挪到表上的範圍；地下站的大廳與隧道跟著月台接。
(() => {
  'use strict';
  const w = window, {stop90, b90, RailCrowd135: crowd} = w, done = new WeakSet();
  stop90.fit = trip => {
    if (done.has(trip)) return;
    done.add(trip);
    const {from, to} = trip.style;
    [from, to].forEach((e, k) => {
      const [back, front] = stop90.platform(trip.id, trip.i + k), off = (back + front) / 2;
      if (Math.abs(off) > 1) { e.s += off; e.cap = (front - back) / 2; }
    });
    trip.railStationAt ??= s => [from, to].find(e => Math.abs(s - e.s) < e.cap) ?? null;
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
