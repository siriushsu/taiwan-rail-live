// 由 scripts/build_ride_app.mjs 從 index.html 抽出，不要手改。
const TRTC_BOARD_PERF = { a: 3.6, b: 4.3, v: 80 }; // km/h/s、km/h：各捷運站間共用的簡單停→停梯形
function haversineKm(a, b) {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
  const la1 = a.lat * toR, la2 = b.lat * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
function freqTrainTime(tr, t) {
  const n = tr.length;
  if (t < tr[1] && t + 86400 <= tr[n - 1]) t += 86400;
  return (t < tr[1] || t > tr[n - 1]) ? null : t;
}
function runBetween(ln, a, b) {
  if (!ln.segs) return null;
  const n = ln.stations.length;
  let steps, dirF;
  if (ln.loop) { const f = (b - a + n) % n, r = (a - b + n) % n; dirF = f <= r; steps = dirF ? f : r; }
  else { dirF = b > a; steps = Math.abs(b - a); }
  let t = 0, cur = a;
  for (let s = 0; s < steps; s++) {
    const si = dirF ? cur : (cur - 1 + n) % n;
    const sg = ln.segs[si];
    if (!sg || !(sg.run > 0)) return null;
    t += sg.run;
    cur = dirF ? (cur + 1) % n : (cur - 1 + n) % n;
  }
  return t;
}
function buildProfile(Lkm, T, aK, bK, vK, coast) {
  const L = Lkm * 1000, a = aK / 3.6, b = bK / 3.6, vmax = vK / 3.6; // → m, m/s², m/s
  if (!(L > 0) || !(T > 0) || !(a > 0) || !(b > 0)) return null;
  const cc = coast && coast.c > 0 ? coast.c / 3.6 : 0;  // 惰行減速(m/s²);必須比煞車緩,否則不成其為滑行
  const rho0 = cc > 0 && cc < b && coast.rho >= 0 && coast.rho < 1 ? coast.rho : 1;
  const solve = rho => {
    const glide = rho < 1;
    const D = 1 / (2 * a) + (glide ? (1 - rho) * (1 - rho) / (2 * cc) : 0) + rho * (2 - rho) / (2 * b);
    const disc = T * T - 4 * D * L;
    if (disc < 0) return null;                   // 段太緊:此加減速下 T 內跑不完 L
    const vc = (T - Math.sqrt(disc)) / (2 * D);  // 巡航速度(較小根),恆 ≥ 平均速度
    if (!(vc > 0)) return null;
    const vb = rho * vc;                         // 滑行結束、開始煞車的速度
    const tAcc = vc / a, tCoast = glide ? (vc - vb) / cc : 0, tDec = vb / b;
    const dAcc = vc * vc / (2 * a), dCoast = glide ? (vc * vc - vb * vb) / (2 * cc) : 0, dDec = vb * vb / (2 * b);
    const tCru = T - tAcc - tCoast - tDec;
    if (!(tCru >= 0)) return null;               // 滑行段吃掉整段時間 → 這個 ρ 太深
    return { T, L, a, b, c: cc, vc, vb, tAcc, tCru, tCoast, tDec, dAcc, dCru: vc * tCru, dCoast, dDec };
  };
  let prof = solve(1);                           // ρ=1 純梯形:既是退路也是二分的合法上界
  if (!prof || prof.vc > vmax) return null;      // 需超過極速才追得上時刻表 → 退等速(行為同改動前)
  if (rho0 < 1) {
    const deep = solve(rho0);
    if (deep && deep.vc <= vmax) prof = deep;
    else {                                       // 滑到底會超速 → 二分把 ρ 收向 1,讓巡航恰好停在極速
      let lo = rho0, hi = 1;                     // vc 對 ρ 單調遞減 ⇒ lo=太深(超速/不可行)、hi=恆合法
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) / 2, p = solve(mid);
        if (p && p.vc <= vmax) { hi = mid; prof = p; } else lo = mid;
      }
    }
  }
  return prof;
}
function metroProfileFor(ln, ia, ib, moveT) {
  if (!(moveT > 0)) return null;
  if (!ln._metroProfiles) ln._metroProfiles = new Map();
  const pk = ia + '>' + ib + '@' + moveT;
  let profile = ln._metroProfiles.get(pk);
  if (profile === undefined) {
    const km = ln.hasShape ? Math.abs(ln.stations[ib].d - ln.stations[ia].d)
      : haversineKm(ln.stations[ia], ln.stations[ib]);
    profile = buildProfile(km, moveT, TRTC_BOARD_PERF.a, TRTC_BOARD_PERF.b, TRTC_BOARD_PERF.v) || null;
    ln._metroProfiles.set(pk, profile);
  }
  return profile;
}
function profTimeToProg(p, t) { // 段內時間(0..T秒) → 歸一化距離進度(0..1)
  if (t <= 0) return 0; if (t >= p.T) return 1;
  if (p.obs) {                            // 實測剖面:二分找區間 + 三次 Hermite
    const xs = p.xs, ys = p.ys;
    let i = 0, lo = 0, hi = xs.length - 2;
    while (lo <= hi) { const mid = (lo + hi) >> 1; if (t < xs[mid]) hi = mid - 1; else { i = mid; lo = mid + 1; } }
    const hh = p.h[i], u = (t - xs[i]) / hh, u2 = u * u, u3 = u2 * u;
    const d = (2 * u3 - 3 * u2 + 1) * ys[i] + (u3 - 2 * u2 + u) * hh * p.m[i]
      + (-2 * u3 + 3 * u2) * ys[i + 1] + (u3 - u2) * hh * p.m[i + 1];
    return Math.min(1, Math.max(0, d / p.L));
  }
  let d;
  // 四相位:加速→巡航→惰行→煞車。純梯形的 tCoast/dCoast 為 0、vb=vc ⇒ 第三支永不進入、
  // 第四支與改動前逐字等價,不必為兩種剖面各寫一條路徑。
  if (t < p.tAcc) d = 0.5 * p.a * t * t;
  else if (t < p.tAcc + p.tCru) d = p.dAcc + p.vc * (t - p.tAcc);
  else if (t < p.tAcc + p.tCru + p.tCoast) { const tk = t - p.tAcc - p.tCru; d = p.dAcc + p.dCru + p.vc * tk - 0.5 * p.c * tk * tk; }
  else { const td = t - p.tAcc - p.tCru - p.tCoast; d = p.dAcc + p.dCru + p.dCoast + p.vb * td - 0.5 * p.b * td * td; }
  return d / p.L;
}
function klrtBoardRoute(ln, trip, i) {
  const direction = klrtTripDirection(ln, trip, i);
  if (!direction) return null;
  const nextName = ln.stations[trip[i + 2]].name;
  const destName = ln.stations[trip[trip.length - 2]].name;
  const landmarks = new Set(['駁二大義', '美術館', '愛河之心', '科工館']);
  let viaName = destName;
  for (let k = i + 2; k < trip.length; k += 2) {
    const name = ln.stations[trip[k]].name;
    if (landmarks.has(name)) { viaName = name; break; }
  }
  return { direction, nextName, viaName };
}
function klrtTripDirection(ln, trip, i = 0) {
  if (ln._sys !== 'krtc' || ln.id !== 'C' || !ln.loop || i < 0 || i + 2 >= trip.length) return null;
  const count = ln.stations.length;
  const delta = (trip[i + 2] - trip[i] + count) % count;
  return delta === 1 ? 1 : delta === count - 1 ? -1 : 0;
}
function nextStopInfo(tr, t) {
  // t 由呼叫端一律傳 effTLive(tr)——那個值已經扣過即時誤點,本函式不再自行扣(issue #19)
  const s = tr.stops;
  for (let i = 0; i < s.length; i++) {
    if (s[i].stop === false) continue;          // 略過通過不停的站
    if (s[i].arrSec > t) return { name: s[i].name, at: s[i].arrSec % 86400, min: (s[i].arrSec - t) / 60, stop: s[i] };
  }
  return null;
}
