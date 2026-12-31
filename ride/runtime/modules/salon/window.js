// 靠窗視角：坐在左側或右側的窗邊往外看。由視角列的「左窗」「右窗」進出（見 screens/mm/views22.js）。
// 底下仍是車包的「車內」，這裡只換眼睛的位置與方向；車窗直接從車內的玻璃網格量，不必逐車款登記。
(() => {
  'use strict';
  if (window.RideWindow) return;
  const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  // away：眼睛離玻璃多遠（窗高的幾倍）；back：坐在窗中心後方多少；yaw：從車頭方向往窗外轉幾度（公尺、度）
  const WIDE = { away: .95, back: .2, ahead: -1.4, up: .05, yaw: 74, pitch: -2, fov: 60 }, TALL = { away: 1.05, back: .12, ahead: -1.4, up: .05, yaw: 80, pitch: -2, fov: 74 };
  // 個別車款：對號座往前坐一點、看正側面，自己的椅背才不會擋住半扇窗；三鶯線的窗中間有柱子；C371 左側前方那扇有扶手桿；海風號、山嵐號坐到第二扇窗，前面是桌子不是櫃子
  const ROW = { back: -.25, yaw: 88 };
  // 高雄輕軌二期的落地窗要坐近一點、抬高視線，才不會只看到椅背。tall：直拿時才套，車窗上緣的路線圖才不會從上面那排資訊的縫裡露出來。
  const SEATS = { 'klrt-citadis': { away: .42, up: .2 }, temu2000: ROW, 'thsr-700t': ROW, shinkansen0: ROW, 'alishan-dl': { back: -.3, yaw: 82 }, sanying: { back: .95 }, c371: { left: { ahead: -4.3 } }, c381: { tall: { up: -.05, pitch: -4 } }, temu1000: { right: { ahead: .4 } }, haifeng: { ahead: -3.72 }, shanlan: { ahead: -3.72 } };
  const S = { side: 0, error: null, seat: null, tune: null };
  const rooms = new WeakMap(), cabs = new WeakMap(); // 車廂 → 兩側的窗；世界鏡頭 → 同一段的車內場景與鏡頭

  // ── 找窗 ──
  // 玻璃：車款自製的有 room135，沿用舊車廂的是一片透明貼圖。牆面的窗比車門玻璃靠內一點，以此分開兩者。
  function panes(home) {
    let own = false; home.traverse(o => { if (o.material?.uniforms?.room135) own = true; });
    const glass = m => own ? m.uniforms?.room135 : m?.isMeshBasicMaterial && m.transparent && m.map, out = [];
    home.updateWorldMatrix(true, true);
    home.traverse(o => {
      // 高雄輕軌二期把整列的玻璃合在一個網格。按每片玻璃的尺寸篩選，不能限制整列的頂點數。
      if (!o.isMesh || !glass(o.material) || !own && o.isInstancedMesh) return;
      const p = o.geometry.attributes.position, ix = o.geometry.index, v = o.position.clone(), n = (ix || p).count;
      for (let t = 0; t + 2 < n; t += 3) {
        const b = { x0: 9e9, x1: -9e9, y0: 9e9, y1: -9e9, z0: 9e9, z1: -9e9 };
        for (let k = 0; k < 3; k++) {
          v.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(o.matrixWorld);
          for (const a of 'xyz') { b[a + 0] = Math.min(b[a + 0], v[a]); b[a + 1] = Math.max(b[a + 1], v[a]); }
        }
        if (b.x1 - b.x0 > .25 || b.z1 - b.z0 < .05) continue; // 端牆與車頭的玻璃
        const w = out.find(w => Math.abs(w.x0 - b.x0) < .05 && b.z0 < w.z1 - .01 && b.z1 > w.z0 + .01);
        if (w) for (const a of 'xyz') { w[a + 0] = Math.min(w[a + 0], b[a + 0]); w[a + 1] = Math.max(w[a + 1], b[a + 1]); } else out.push(b);
      }
    });
    return out;
  }
  function walls(sc) {
    const home = sc.children.filter(o => o.isGroup)[2]; if (!home) return null;
    let r = rooms.get(home); if (r) return r;
    const all = panes(home).map(w => ({ x: (w.x0 + w.x1) / 2, y: (w.y0 + w.y1) / 2, z: (w.z0 + w.z1) / 2, w: w.z1 - w.z0, h: w.y1 - w.y0 })).filter(w => w.h > .4 && w.w > .6 && Math.abs(w.x) > .6); r = {};
    for (const side of [-1, 1]) {
      const L = all.filter(w => Math.sign(w.x) === side); if (!L.length) return null; // 車內還沒組好，下一格再找
      const wall = Math.min(...L.map(w => Math.abs(w.x))); r[side] = L.filter(w => Math.abs(w.x) < wall + .045).sort((a, b) => b.z - a.z);
    }
    rooms.set(home, r); return r;
  }
  // 原本站的位置前方一點、夠寬的那一扇
  function pick(L, z) { const cost = w => Math.abs(w.z - z) + Math.max(0, 1.2 - w.w) * 3; return L.reduce((a, b) => cost(b) < cost(a) ? b : a); }

  // ── 鏡頭 ──
  let base = null, eye = null, hidden = [];
  const own9 = N => eye ??= { p: N.position.clone(), q: N.quaternion.clone(), r: N.rotation.clone(), d: N.position.clone(), t: N.quaternion.clone(), d4: N.quaternion.clone(), fov: 0 };
  // 車內鏡頭與世界鏡頭差一個車廂方向；同一段位移與轉向套到世界鏡頭上
  function aim(cam, st, N) {
    eye.t.copy(cam.quaternion).multiply(eye.d4.copy(N.quaternion).invert());
    cam.position.add(eye.d.copy(eye.p).sub(N.position).applyQuaternion(eye.t));
    cam.quaternion.copy(eye.t).multiply(eye.q);
    cam.fov = eye.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    st.byWindow = true;
  }
  // 動捕載入前的簡易人物合成一個網格，由 cast.js 的著色器按座位逐人排除。
  // 前兩格是眼睛的 x、z，第三格是窗心 z，最後一格是左右側（0 表示不排除）。
  const mask = new Float32Array(4);
  function sit(cam, st) {
    const { sc, N } = cabs.get(cam) || {}; if (!N) return;
    const L = walls(sc)?.[S.side]; if (!L) return;
    const s = S.side, tall = innerWidth < innerHeight, own = SEATS[window.RideSalon?.state?.id || window.ride?.trip?.fleet39?.id], P = { ...(tall ? TALL : WIDE), ...own, ...own?.[s < 0 ? 'left' : 'right'], ...tall && own?.tall, ...S.tune }, w = pick(L, N.position.z + P.ahead);
    own9(N);
    eye.p.set(w.x - s * clamp(w.h * P.away, .6, .92), w.y + P.up, w.z + Math.min(P.back, w.w * .2));
    // 拖曳仍由車包處理（左右 ±89°、上下 ±12°），換算成以窗外為中心的環視
    eye.r.set(P.pitch * RAD + N.rotation.x * 1.8, -s * P.yaw * RAD + N.rotation.y * .75, 0, 'YXZ'); eye.q.setFromEuler(eye.r);
    eye.fov = P.fov; S.seat = { w, s, N };
    aim(cam, st, N);
  }
  // 在車內走動或坐下（見 walk.js）：位置和方向由那邊決定
  function roam(cam, st, me) {
    const { N } = cabs.get(cam); own9(N);
    eye.p.set(me.x, me.y + me.lift, me.z); eye.q.setFromEuler(eye.r.set(me.pitch, me.yaw, 0, 'YXZ')); eye.fov = me.fov;
    S.seat = { N, roam: true }; aim(cam, st, N);
  }
  // ── 從月台走進車門，或走出車門到月台（地圖端見 ride/seat.js） ──
  // 眼睛在車門口與平常站的位置之間移動。w.side：月台在行進方向的左（-1）或右（1）；w.way：1 進來、-1 出去；w.t0 還沒有就停在起點等
  const soft = k => k * k * (3 - 2 * k), last = k => 1 - (1 - k) ** 3;
  let step = null;
  // 離平常站的位置最近的車門。車門的玻璃比車窗的靠外。開著的那一側玻璃滑到兩旁了，所以門口看對側關著的門，兩側是對稱的
  function doors(sc, N, side, reach = 9) {
    const home = sc.children.filter(o => o.isGroup)[2], all = home ? panes(home).map(w => ({ x: Math.abs(w.x0 + w.x1) / 2, side: Math.sign(w.x0 + w.x1), z: (w.z0 + w.z1) / 2, y: w.y1 - w.y0 })).filter(w => w.x > .6 && w.y > .4) : [];
    const wall = s => Math.min(...all.filter(w => w.side === s).map(w => w.x)), out = all.filter(w => w.side === -side).map(w => w.x), edge = wall(-side) + (out.some(x => x > wall(-side) + .045) ? .045 : .02), pairs = []; // 柴聯車的車門玻璃只比車窗外凸 3 公分
    for (const w of all.filter(w => w.side === -side && w.x > edge && Math.abs(w.z - N.position.z) < reach).sort((a, b) => a.z - b.z)) { const q = pairs.at(-1); if (q && w.z - q.at(-1) < 1.1) q.push(w.z); else pairs.push([w.z]); } // 兩扇門各一片玻璃，門口在中間
    const l = pairs.map(q => (q[0] + q.at(-1)) / 2).sort((a, b) => Math.abs(a - N.position.z) - Math.abs(b - N.position.z));
    return { edge, l, x: side * (Math.min(wall(side), wall(-side)) - .12) };
  }
  function doorway(sc, N, side, fit) {
    const { edge, l, x } = doors(sc, N, side), z = fit ? l.find(z => fit(edge, z)) : l[0]; if (z == null && l.length) return null;
    return z == null ? { x: N.position.x + side * .3, z: N.position.z } : { x, z };
  }
  // 門外有沒有月台可以站：列車比月台長的站，頭尾幾扇門外面是牆或軌道
  function deck(cam, side, x, z) {
    const { T, N } = cabs.get(cam), l = [], rc = new T.Raycaster(), p = new T.Vector3(side * (x + 1.3), N.position.y, z).sub(N.position).applyQuaternion(cam.quaternion.clone().multiply(N.quaternion.clone().invert())).add(cam.position);
    window.lean90.scene.traverseVisible(m => { if (m.isMesh && !m.isSkinnedMesh) l.push(m); }); rc.far = 2.1; rc.set(p, new T.Vector3(0, -1, 0)); return rc.intersectObjects(l, false).length > 0;
  }
  function pass(cam, st) {
    const { sc, N } = cabs.get(cam) || {}; if (!N) return;
    const w = step; if (w.from === undefined) w.from = w.way < 0 && window.RideWalk?.on && eye ? { p: eye.p.clone(), q: eye.q.clone() } : null; // 走到別處的人從那裡出去
    if (w.door === undefined) w.door = doorway(sc, w.from ? { position: w.from.p } : N, w.side, w.way < 0 && ((x, z) => deck(cam, w.side, x, z))); if (!w.door) return false; // 附近的門外都沒有月台：留在原地，直接接到月台的畫面
    const k = w.t0 ? clamp((performance.now() - w.t0) / w.ms, 0, 1) : 0, d = w.door, H = w.from?.p || N.position;
    own9(N);
    // 進來：先跨進門、再順著走道轉向；出去：先轉向車門、再走出去
    const inn = w.way > 0, cross = inn ? last(clamp(k / .8, 0, 1)) : 1 - soft(clamp((k - .15) / .85, 0, 1)), along = inn ? soft(clamp((k - .08) / .92, 0, 1)) : 1 - soft(clamp(k / .7, 0, 1)), turn = inn ? soft(clamp((k - .12) / .88, 0, 1)) : 1 - soft(clamp(k / .75, 0, 1));
    const h = H.y + ((w.h || N.position.y) - H.y) * (1 - along);
    eye.p.set(d.x + (H.x - d.x) * cross, h, d.z + (H.z - d.z) * along);
    eye.r.set(-3 * RAD, (inn ? 1 : -1) * w.side * 90 * RAD, 0, 'YXZ'); eye.q.setFromEuler(eye.r).slerp(w.from?.q || N.quaternion, turn);
    eye.fov = (w.fov || N.fov) + (N.fov - (w.fov || N.fov)) * turn;
    S.seat = { N, near: .3 };
    aim(cam, st, N); w.k = k;
    if (k >= 1 && inn) step = null; // 走到了，交還給車包；走出去的停在門口等月台接手
  }
  // 月台在哪一側、眼睛離站中心多遠（順著行進方向）：月台那邊照這個位置接上
  function berth() {
    const c = window.core90, t = c?.trip, cam = window.lean90?.camera; if (!t || !cam) return null;
    const there = c.t >= t.duration, e = there ? t.style.to : t.style.from; if (!there && c.t > 0 || !e?.side) return null;
    let q, s = e.s; for (let i = 0; i < 6; i++) { q = t.at(s); const a = t.angle(s), ds = -(cam.position.x - q.x) * Math.sin(a) - (cam.position.z - q.z) * Math.cos(a); s += ds; if (Math.abs(ds) < .01) break; }
    return { side: e.side, s: s - e.s, there, since: there ? c.t - t.duration : c.t, dwell: window.dw90?.() ?? 0 };
  }

  // 畫車內那一趟才換車內鏡頭，畫完還原：部分車款不會每格重設位置
  function enter(sc, N) {
    base = { p: N.position.clone(), q: N.quaternion.clone(), fov: N.fov };
    N.position.copy(eye.p); N.quaternion.copy(eye.q); N.fov = eye.fov; N.updateProjectionMatrix(); N.updateMatrixWorld();
    // 坐在這個位子、或擋在眼睛與窗之間的人先不畫
    const { w, s, near, roam } = S.seat; if (roam) return; // 走動時由乘客模組逐人判斷
    if (near) { for (const o of sc.children) if (o.visible && o.name === '人物' && Math.hypot(o.position.x - eye.p.x, o.position.z - eye.p.z) < .5) { o.visible = false; hidden.push(o); } return; } // 剛好站在車門口的人
    mask[0] = eye.p.x; mask[1] = eye.p.z; mask[2] = w.z; mask[3] = s;
    for (const o of sc.children) {
      if (!o.visible || o.name !== '人物') continue;
      const dz = o.position.z - eye.p.z, dx = (o.position.x - eye.p.x) * s;
      if (dz * dz + dx * dx < .36 || dx > -.3 && Math.abs(o.position.z - w.z) < .8) { o.visible = false; hidden.push(o); }
    }
  }
  function leave(N) {
    mask[3] = 0;
    for (const o of hidden) o.visible = true; hidden.length = 0;
    N.position.copy(base.p); N.quaternion.copy(base.q); N.fov = base.fov; N.updateProjectionMatrix(); N.updateMatrixWorld(); base = null;
  }

  // ── 進出。重畫與轉頭歸零由視角列請車包做 ──
  function show(side) { if (S.error) return false; window.RideWalk?.reset(); S.side = side; return true; }
  function hide() { S.side = 0; S.seat = null; }
  function fail(e) { hide(); S.error = String(e?.stack || e); console.error('[靠窗] 停用：' + S.error); }

  // ── 掛鉤 ──
  const UPPER = new URLSearchParams((window.frameElement?.src || '').split('?')[1]).has('upper') ? 1.2 : 0; // 雙層車坐在上層：車廂不動，車外的世界低 1.2 公尺
  const each = (cam, st) => {
    if (UPPER && st.view === 'salon' && !st.rear90 && !st.upper) { st.upper = true; cam.position.y += UPPER; cam.updateMatrixWorld(); }
    if (st.byWindow) return; // 這一格換過了
    const in9 = st.view === 'salon' && !st.rear90 && !S.error, walk = window.RideWalk;
    S.seat = null; if (step && in9) try { if (pass(cam, st) !== false) return walk?.away(); } catch (e) { step = null; return fail(e); }
    if (!in9) return walk?.away();
    const me = cabs.has(cam) && walk?.at(cabs.get(cam), st);
    try { if (me) roam(cam, st, me); else if (S.side) sit(cam, st); } catch (e) { fail(e); }
  };
  // 每一段車都會向乘客模組登記兩台鏡頭，從這裡認得哪台配哪台。乘客那一步會把世界鏡頭對準月台，排在它後面才不會被蓋掉
  let crowd; Object.defineProperty(window, 'RailCrowd135', { configurable: true, enumerable: true, get: () => crowd, set(lib) {
    crowd = Object.create(lib, { install: { value(T, trip, world, sc, cam, N) {
      const step = lib.install.apply(lib, arguments); cabs.set(cam, { T, sc, N, trip });
      return st => { step?.(st); if (!window.trip23?.orient) each(cam, st); };
    } }, elevatedCast: { value: (...a) => (window.seatCast || lib.elevatedCast)(...a) } }); // 月台場景的程式只在載入時取一次，所以留這一層讓 seat/seat.js 換
  } });
  (function hook() {
    const t = window.trip23, r = window.lean90?.renderer;
    // 臺鐵另有接段修正，要等它的 orient 做完
    if (t?.orient && !t.orient.seat) {
      const was = t.orient;
      t.orient = (cam, n, st) => { was(cam, n, st); each(cam, st); };
      t.orient.outside = was.outside; t.orient.seat = true;
    }
    if (r && !r.render.seat) {
      const draw = r.render;
      r.render = function (sc, cam) {
        if (S.veil && cam && (cam === window.lean90.camera || cam === cabs.get(window.lean90.camera)?.N || cam.isOrthographicCamera)) return; // 畫面由月台那一頁代畫，這裡只算不畫
        if (base || !cam || S.seat?.N !== cam) return draw.apply(this, arguments);
        enter(sc, cam); try { return draw.apply(this, arguments); } finally { leave(cam); }
      };
      r.render.outside = draw.outside; r.render.seat = true;
    }
    setTimeout(hook, 400);
  })();

  window.RideWindow = { mask, get side() { return S.side; }, get error() { return S.error; }, get state() { return S; }, show, hide, walls,
    // walk({ side, way, ms, h, fov, hold })：hold 是先停在起點，等 go() 才走
    // 月台頁的第一個站間不經過上面的登記，由 seat/seat.js 自己報
    pair([T, trip, , sc, cam, N]) { cabs.set(cam, { T, sc, N, trip }); return st => each(cam, st); },
    walk(o) { if (o.way > 0) window.RideWalk?.reset(); step = { ms: 1200, ...o, t0: o.hold ? 0 : performance.now() }; }, go() { if (step) step.t0 = performance.now(); }, halt() { step = null; }, berth, get step() { return step; },
    // 從月台上下車時，月台那一頁照這裡的眼睛畫車廂（見 seat/cabin.mjs）。veil：這一頁先只算不畫
    doors, get eye() { const N = cabs.get(window.lean90?.camera)?.N; return !N ? null : S.seat?.N === N && eye ? { p: eye.p, q: eye.q, fov: eye.fov } : { p: N.position, q: N.quaternion, fov: N.fov }; }, set veil(v) { S.veil = !!v; }, get veil() { return !!S.veil; } };
})();
