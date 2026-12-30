// 進出列車視角時的地圖鏡頭：按下去從原本的鏡頭飛到車頭，等車窗淡入。回地圖從車頭拉回原位。
// 鏡頭一律由 transformCameraUpdate 給值，期間跟車、版面讓位、縮放上限怎麼改都以這裡為準，結束時整組還原。
(() => {
  'use strict';
  const RAD = Math.PI / 180, ROUND = 2 * Math.PI * 6371008.8, TILE = 512;
  const EYE_M = 2.6, GAP_M = 2, AHEAD_M = 60, DOWN_DEG = 5.1;
  const BURIED_M = 3.5, OVER = { dist: 95, pitch: 70 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mix = (a, b, k) => a + (b - a) * k;
  const turn = (a, b) => ((b - a) % 360 + 540) % 360 - 180;
  const smooth = k => k * k * (3 - 2 * k);
  const ease = k => { const t = 1 - k; return 1 - t * t * t * (1 + 3 * k * (1 - .5 * k)); }; // 起步快、落地慢
  const move = (p, east, north) => ({ lon: p.lon + east / (ROUND / 360 * Math.cos(p.lat * RAD)), lat: p.lat + north / (ROUND / 360) });
  const between = (a, b) => ({ east: (b.lon - a.lon) * ROUND / 360 * Math.cos(a.lat * RAD), north: (b.lat - a.lat) * ROUND / 360 });
  const heading = (a, b) => { const d = between(a, b); return Math.hypot(d.east, d.north) > .5 ? Math.atan2(d.east, d.north) / RAD : null; };
  let formation = null, sun = null;
  const here = document.currentScript?.src || location.href;
  import(new URL('../rail-3d/integration/formations.js', here)).then(m => { formation = m.formationFor; }, () => {});
  import(new URL('../rail-3d/environment/sun.mjs', here)).then(m => { sun = m; }, () => {});
  const lengthOf = v => { try { return formation?.(v, 'actual')?.lengths.reduce((a, b) => a + b, 0) || 0; } catch { return 0; } };

  function usable() {
    const m = typeof M !== 'undefined' && M?.raw, land = window.railIslandLandscapeWeb;
    return !!(m && typeof m._getTransformForUpdate === 'function' && state.basemap === 'landscape' && land?.active && land.revealed &&
      m.getPitch() > 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // 整列車中心、所在股道與行進方向。捷運的方向用車窗端對到的站序（a＝站序遞增）。
  function locate(rec, sec) {
    const P = window.railIslandPhysical, tr = rec.train;
    let pos = null, way = 0, len = 0, at = null;
    if (tr) {
      at = s => trainPos(tr, s);
      pos = at(sec);
      if (pos?.physical) way = pos.railDirection;
      try { len = tr.xmasSleigh ? lengthOf({ xmasSleigh: true }) : P?.formationLengthM?.(tr) || 0; } catch {}
    } else {
      const f = state.freqFollow;
      if (!f) return null;
      let ln = f.ln, now = Date.now() / 1000;
      if (f.vehicleId != null) {
        const live = f.core ? metroCoreFollowRecordWithGrace(f, now) : trtcOfficialFollowRecord(f, now);
        const i = live && (f.core ? metroCoreVehicleInfo(live) : trtcOfficialVehicleInfo(live.ln, live.vehicle, now));
        ln = i?.ln || live?.ln || ln; pos = i?.pos;
      } else if (f.tr) {
        at = s => freqTrainInfoAt(ln, f.tr, s)?.pos;
        pos = at(sec);
      } else {
        const base = state.mode === 'sched' ? state.decoElapsed || 0 : state.elapsed;
        at = s => freqTrainInfo(ln, (base + s - sec) * state.speedMult + f.k * ln.period / ln.n);
        pos = at(sec);
      }
      if (!pos || !ln) return null;
      const dir = rec.dir === 'b' ? -1 : 1, on = P?.metro?.sample(ln, pos, dir);
      if (on?.physical) { pos = on; way = on.railDirection || dir; }
      const service = f.tr && typeof tymcKindOf === 'function' ? { com: 'local', exp: 'express' }[tymcKindOf(ln, f.tr)] : null; // 機捷直達車比普通車多一節
      len = lengthOf({ systemId: freqSysIdOf(ln), routeId: String(ln.id), airportService: service });
      if (!way && ln.stations) { // 即時車沒有前後時刻可比，改看站序
        const S = ln.stations, near = S.reduce((b, s, i) => { const d = between(pos, s), h = Math.hypot(d.east, d.north); return h < b.h ? { h, i } : b; }, { h: Infinity, i: 0 }).i;
        const a = S[clamp(near - dir, 0, S.length - 1)], b = S[clamp(near + dir, 0, S.length - 1)];
        return { pos, len, bearing: heading(a, b) };
      }
    }
    if (!pos || !Number.isFinite(pos.lat)) return null;
    if (way && pos.route?.path) return { pos, len, way, route: pos.route, s: pos.chainageM };
    let bearing = null;
    for (const d of [4, 15, 60, 180]) {
      const a = at?.(sec - d) || pos, b = at?.(sec + d) || pos;
      if ((bearing = heading(a, b)) != null) break;
    }
    return { pos, len, bearing };
  }

  // 車頭鏡頭要站的地方。隧道與地下段在地圖上看不到，改停在地面上方朝同一個方向看。
  function nose(rec, sec, last) {
    let v = null;
    try { v = locate(rec, sec); } catch (e) { rec.flightErr = String(e); }
    if (!v) return last;
    const m = M.raw, ground = m.railIslandGround, center = { lon: v.pos.lon, lat: v.pos.lat };
    let p = center, bearing = v.bearing ?? last?.bearing, rail = null;
    if (v.route) {
      const path = v.route.path, on = s => path.at(clamp(s, 0, path.length))?.coordinate, s = v.s + v.way * (v.len / 2 + GAP_M);
      const q = on(s), a = on(s - v.way * 7), b = on(s + v.way * 7);
      if (q) p = { lon: q[0], lat: q[1] };
      if (a && b) bearing = heading({ lon: a[0], lat: a[1] }, { lon: b[0], lat: b[1] }) ?? bearing;
      rail = window.railIslandIntegration?.renderer?.railHeightAt?.(v.route, clamp(s, 0, path.length));
    } else if (bearing != null) p = move(center, Math.sin(bearing * RAD) * (v.len / 2 + GAP_M), Math.cos(bearing * RAD) * (v.len / 2 + GAP_M));
    if (bearing == null) return last;
    const land = ground?.at(p.lon, p.lat), known = Number.isFinite(land);
    const top = Number.isFinite(rail) ? rail : known ? land + .6 : last?.top ?? m.getCenterElevation();
    return { ...p, center, bearing, top, land: known ? land : null, buried: known && land - top > BURIED_M };
  }

  // 車窗主程式的駕駛室視野：直幅與橫幅共用同一條水平範圍。車窗已載入就讀它當下的值。
  function windowView(w) {
    let s = null;
    try { s = w?.()?.ride?.state; } catch {}
    const aspect = innerWidth / Math.max(1, innerHeight);
    const half = s && s.view !== 'pano' && s.view ? (s.view === 'salon' ? .87 : .754) / Math.max(aspect, 1.18)
      : 1.28 / Math.max(aspect, 1.56);
    return 2 * Math.atan(half) / RAD;
  }

  // 車窗鏡頭實際朝哪裡看，坡度、彎道與乘客轉頭都含在裡面。
  function gaze(w) {
    try {
      const c = w()?.ride?.cam90?.q, [x, y, z, s] = c.toArray ? c.toArray() : c;
      return { bearing: Math.atan2(-2 * (x * z + s * y), 1 - 2 * (x * x + y * y)) / RAD, down: Math.asin(clamp(2 * (y * z - s * x), -1, 1)) / RAD };
    } catch { return null; }
  }

  // 地圖關著日夜光影時一律是午後光線，車窗則跟著時刻。夜裡飛近時把地圖一起調暗，兩邊的明暗才接得上。
  function gloom(r) {
    if (typeof sunlightEnabled !== 'undefined' && sunlightEnabled) return 0;
    try { const v = r.view()?.ride?.state?.night; if (Number.isFinite(v)) return clamp(v, 0, 1); } catch {}
    try { const c = r.home.view; return clamp((2 - sun.sunPosition(sun.solarTimeMs(todayStr('Asia/Taipei'), state.simSec), c.lat, c.lon).elevation) / 8, 0, 1); } catch { return 0; }
  }
  function shade(r, q) {
    if (r.to === 1) r.gloom = mix(r.gloom, gloom(r), q);
    const v = r.gloom * smooth(r.k);
    if (!r.dusk) {
      if (v < .01) return;
      r.dusk = document.createElement('div');
      r.dusk.style.cssText = 'position:absolute;inset:0;z-index:5;pointer-events:none;background:#3e4872;mix-blend-mode:multiply';
      r.map.getContainer().append(r.dusk);
    }
    r.dusk.style.opacity = v.toFixed(3);
  }

  let run = null;

  function read(m) {
    const t = m.transform, c = m.getCenter(), at = t.centerPoint;
    return { lon: c.lng, lat: c.lat, elev: m.getCenterElevation(), dist: t.cameraToCenterDistance / t.pixelsPerMeter,
      pitch: m.getPitch(), bearing: m.getBearing(), fov: m.getVerticalFieldOfView(), x: at.x / t.width, y: at.y / t.height };
  }
  function apply(r, v) {
    const m = r.map, W = m.transform.width, H = m.transform.height;
    const ppm = H / 2 / Math.tan(v.fov * RAD / 2) / v.dist;
    r.fov = v.fov;
    // 主點用讓位量表示：地圖框與整個視窗不同大小時，兩邊的消失點仍落在同一個螢幕位置。
    const px = 2 * v.x * W - W, py = 2 * v.y * H - H;
    r.padding = { left: Math.max(0, px), right: Math.max(0, -px), top: Math.max(0, py), bottom: Math.max(0, -py) };
    r.pose = { center: new maplibregl.LngLat(v.lon, v.lat), elevation: v.elev, pitch: v.pitch, bearing: v.bearing, roll: 0,
      zoom: Math.log2(ppm * ROUND * Math.cos(v.lat * RAD) / TILE) };
    m.jumpTo({ ...r.pose, padding: r.padding });
  }

  function homePose(r, n) {
    const h = r.home, v = { ...h.view };
    if (h.follow && n) {
      const back = h.turns ? turn(h.noseBearing, n.bearing) : 0, a = n.bearing * RAD;
      v.bearing = h.view.bearing + back;
      Object.assign(v, move(n.center, Math.sin(a) * h.along + Math.cos(a) * h.side, Math.cos(a) * h.along - Math.sin(a) * h.side));
      v.elev = h.view.elev + (n.top - h.top);
    }
    return v;
  }
  function cabPose(r, n) {
    const box = r.map.getContainer().getBoundingClientRect(), H = Math.max(1, box.height), W = Math.max(1, box.width);
    const f = innerHeight / 2 / Math.tan(windowView(r.view) * RAD / 2);
    const lens = { fov: 2 * Math.atan(H / 2 / f) / RAD, x: clamp((innerWidth / 2 - box.left) / W, .02, .98), y: clamp((innerHeight / 2 - box.top) / H, .02, .98) };
    if (n.buried) return { ...move(n, 0, 0), elev: n.land + 2, dist: OVER.dist, pitch: OVER.pitch, bearing: n.bearing, ...lens };
    const bearing = n.bearing + r.yaw, dir = bearing * RAD, pitch = 90 - r.down, d = AHEAD_M;
    return { ...move(n, Math.sin(dir) * Math.sin(pitch * RAD) * d, Math.cos(dir) * Math.sin(pitch * RAD) * d),
      elev: n.top + EYE_M - Math.cos(pitch * RAD) * d, dist: d, pitch, bearing, ...lens };
  }
  function blend(r, a, b, e) {
    if (e >= 1) return b;
    const dist = Math.exp(mix(Math.log(a.dist), Math.log(b.dist), e));
    // 看的點跟著距離一起收，遠處的偏移才不會在最後一刻才追上。
    const left = Math.abs(a.dist - b.dist) > 1 ? clamp((dist - b.dist) / (a.dist - b.dist), 0, 1) : 1 - e;
    const v = { lon: mix(b.lon, a.lon, left), lat: mix(b.lat, a.lat, left), elev: mix(b.elev, a.elev, left), dist,
      pitch: mix(a.pitch, b.pitch, e * smooth(e)), bearing: a.bearing + turn(a.bearing, b.bearing) * smooth(e),
      fov: mix(a.fov, b.fov, smooth(e)), x: mix(a.x, b.x, e), y: mix(a.y, b.y, e) };
    // 途中不鑽進山坡與樓房：離地不夠就把鏡頭往上抬，落地前收掉。
    const back = -Math.sin(v.pitch * RAD) * dist, eye = move(v, Math.sin(v.bearing * RAD) * back, Math.cos(v.bearing * RAD) * back);
    const g = r.map.railIslandGround?.at(eye.lon, eye.lat);
    if (Number.isFinite(g)) {
      const need = g + mix(40, 5, smooth(e)) - v.elev, cos = clamp(need / dist, 0, 1), limit = Math.acos(cos) / RAD;
      if (v.pitch > limit) v.pitch = mix(limit, v.pitch, clamp((e - .9) / .1, 0, 1));
    }
    return v;
  }

  function frame() {
    const r = run;
    if (!r || r.still) { if (r) r.raf = 0; return; }
    r.raf = requestAnimationFrame(frame);
    if (!r.idle?.()) draw(r, performance.now()); // 等載入時地圖隔幾秒才畫一格，由那一格來叫（step）
  }
  function draw(r, now) {
    if (state._transition !== true && !r.done) state._transition = true;
    state._traAt = now;
    const n = nose(r.rec, state.simSec, r.last);
    if (!n) return;
    // 圖磚陸續到齊時軌面高度會更新，鏡頭用 0.12 秒收過去，不跳。
    const dt = r.last ? Math.min(.1, (now - r.at) / 1000) : 0;
    if (r.last && !r.jumped && Math.abs(n.top - r.last.top) < 60) n.top = mix(r.last.top, n.top, 1 - Math.exp(-dt / .12));
    const g = r.to === 1 && gaze(r.view), q = r.jumped ? 1 : 1 - Math.exp(-dt / .12);
    if (g) {
      r.down = mix(r.down, clamp(g.down, 1, 20), q);
      if (r.rec.tSeat) r.yaw += turn(r.yaw, turn(n.bearing, g.bearing)) * q; // 還沒對好位的車窗停在別處，方向不能拿來用
    }
    r.jumped = false; r.last = n; r.at = now;
    const k = clamp((now - r.t0) / r.ms, 0, 1);
    r.k = mix(r.from, r.to, ease(k));
    shade(r, q);
    apply(r, blend(r, homePose(r, n), cabPose(r, n), r.k));
    if (k >= 1 && r.to === 0) end(r);
  }

  function start(rec, { view, ms = 1000, idle } = {}) {
    if (!usable()) return null;
    const m = M.raw, old = run;
    const n = nose(rec, state.simSec, null);
    if (!n) return null;
    if (old) {
      wake(old);
      Object.assign(old, { rec, view, ms, idle, t0: performance.now(), from: old.k, to: 1 });
      if (!old.raf) old.raf = requestAnimationFrame(frame);
      document.body.classList.add('en1-fly');
      return old.api;
    }
    const v = read(m), d = between(n.center, v), a = n.bearing * RAD;
    const r = run = { rec, view, idle, map: m, ms, t0: performance.now(), from: 0, to: 1, k: 0, last: null, at: 0, down: DOWN_DEG, yaw: 0, gloom: 0, dusk: null,
      previous: m.transformCameraUpdate, wasTransition: !!state._transition,
      home: { view: v, padding: m.getPadding(), zoom: m.getZoom(), maxZoom: m.getMaxZoom(), maxPitch: m.getMaxPitch(), clamped: m.getCenterClampedToGround(),
        follow: !!state.followLock, turns: !!state.followHeadingUp, noseBearing: n.bearing, top: n.top,
        along: d.east * Math.sin(a) + d.north * Math.cos(a), side: d.east * Math.cos(a) - d.north * Math.sin(a) } };
    r.hook = next => {
      if (!r.pose) return r.previous?.(next) || {};
      next.setFov(r.fov); next.setPadding(r.padding);
      return r.pose;
    };
    r.gloom = gloom(r);
    m.transformCameraUpdate = r.hook;
    // 新地景有「鏡頭離地至少 8 公尺」的縮放上限，車頭視線本來就比它低。先記著不套用，還原時再交回去。
    m.setMaxZoom(Math.max(22, r.home.maxZoom));
    m.setMaxZoom = z => { r.maxZoom = z; return m; };
    m.setMaxPitch(89);
    m.setCenterClampedToGround(false);
    state._transition = true; state._traAt = performance.now();
    document.body.classList.add('en1-fly');
    r.api = { get k() { return r.k; }, get active() { return run === r; }, get nose() { return r.last; }, home: r.home,
      hold, seat, step: () => { if (run === r) { r.jumped = true; draw(r, performance.now()); } }, leave: x => leave(r, x), cut: () => end(r), box: () => m.getContainer().getBoundingClientRect() };
    r.raf = requestAnimationFrame(frame);
    return r.api;
  }
  // 車窗蓋住地圖後停止算繪，原本的鏡頭留著等回程。圖磚與地景陸續載入也會自己叫地圖再畫一次，
  // 沒人看得到卻會讓車窗頓一下，所以連這個也先記著，回程第一格一起補。
  function hold(go) {
    const r = run; if (!r) return;
    cancelAnimationFrame(r.raf); r.raf = 0; r.still = true;
    r.go ||= go || still(r.map); // 已經停著的，把恢復的方法接過來
  }
  function wake(r) {
    r.still = false;
    r.go?.(); r.go = null;
  }
  // 停住地圖，回傳的函式讓它接著畫。俯視、一般底圖與減少動態沒有飛進車頭這一段，車窗蓋住時也用這個停。
  function still(m = M.raw) {
    if (!m || Object.hasOwn(m, 'triggerRepaint')) return null; // App 的車窗頁沒有地圖
    let owed = false;
    m.triggerRepaint = () => { owed = true; };
    return () => { delete m.triggerRepaint; if (owed) m.triggerRepaint(); };
  }
  // 回程先把地圖擺到車頭現在的位置，車窗才淡出。
  function seat() {
    const r = run; if (!r) return false;
    const n = nose(r.rec, state.simSec, null);
    if (!n) { end(r); return false; }
    wake(r);
    Object.assign(r, { last: null, jumped: true, from: 1, to: 1, k: 1, t0: performance.now(), ms: 1 });
    draw(r, performance.now());
    if (!r.raf) r.raf = requestAnimationFrame(frame);
    return true;
  }
  const inputs = ['pointerdown', 'wheel', 'touchstart', 'keydown'];
  function leave(r, { ms = 650, delay = 0 } = {}) {
    if (run !== r) return Promise.resolve();
    document.body.classList.remove('en1-fly');
    return new Promise(done => {
      r.done = false; r.onEnd = done;
      wake(r);
      Object.assign(r, { from: r.k, to: 0, ms: Math.max(1, ms * Math.sqrt(Math.max(.15, r.k))), t0: performance.now() + delay });
      // 拉回途中一動手就直接到位，讓這個動作落在正常的地圖上。
      r.grab = e => { if (!e.isTrusted || e.key === 'Escape') return; end(r); };
      for (const type of inputs) addEventListener(type, r.grab, { capture: true, passive: true });
      if (!r.raf) r.raf = requestAnimationFrame(frame);
    });
  }
  function end(r) {
    if (run !== r) return;
    run = null; r.done = true;
    wake(r);
    cancelAnimationFrame(r.raf);
    if (r.grab) for (const type of inputs) removeEventListener(type, r.grab, { capture: true });
    document.body.classList.remove('en1-fly');
    r.dusk?.remove();
    const m = r.map, h = r.home;
    const same = r.rec.train ? state.followTrain === r.rec.train : !!state.freqFollow && !state.followTrain;
    const n = same ? nose(r.rec, state.simSec, r.last) : null, v = homePose(r, n);
    r.pose = null;
    if (m.transformCameraUpdate === r.hook) m.transformCameraUpdate = r.previous;
    delete m.setMaxZoom;
    state._transition = false;
    try {
      m.setMaxZoom(Math.max(r.maxZoom ?? h.maxZoom, h.zoom));
      m.setVerticalFieldOfView(h.view.fov);
      const keep = !same && h.follow; // 途中換了車：比例與角度還原，中心交給新的跟車鏡頭
      m.jumpTo({ ...(keep ? {} : { center: new maplibregl.LngLat(v.lon, v.lat), elevation: v.elev }), zoom: h.zoom, pitch: h.view.pitch,
        bearing: v.bearing, roll: 0, padding: h.padding });
      m.setMaxPitch(h.maxPitch);
      m.setCenterClampedToGround(h.clamped);
      if (typeof syncMapLibrePadding === 'function') syncMapLibrePadding();
    } catch (e) { r.rec.restoreError = String(e); }
    r.onEnd?.();
  }

  window.RideFlight = { usable, start, still, get active() { return !!run; }, get current() { return run?.api || null; } };
})();
