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
  // 高雄輕軌二期的落地窗要坐近一點、抬高視線，才不會只看到椅背。
  const SEATS = { 'klrt-citadis': { away: .42, up: .2 }, temu2000: ROW, 'thsr-700t': ROW, 'alishan-dl': { back: -.3, yaw: 82 }, sanying: { back: .95 }, c371: { left: { ahead: -4.3 } }, temu1000: { right: { ahead: .4 } }, haifeng: { ahead: -3.72 }, shanlan: { ahead: -3.72 } };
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
  // 動捕載入前的簡易人物合成一個網格，由 cast.js 的著色器按座位逐人排除。
  // 前兩格是眼睛的 x、z，第三格是窗心 z，最後一格是左右側（0 表示不排除）。
  const mask = new Float32Array(4);
  function sit(cam, st) {
    const { sc, N } = cabs.get(cam) || {}; if (!N) return;
    const L = walls(sc)?.[S.side]; if (!L) return;
    const s = S.side, own = SEATS[window.RideSalon?.state?.id || window.ride?.trip?.fleet39?.id], P = { ...(innerWidth < innerHeight ? TALL : WIDE), ...own, ...own?.[s < 0 ? 'left' : 'right'], ...S.tune }, w = pick(L, N.position.z + P.ahead);
    eye ??= { p: N.position.clone(), q: N.quaternion.clone(), r: N.rotation.clone(), d: N.position.clone(), t: N.quaternion.clone(), d4: N.quaternion.clone(), fov: 0 };
    eye.p.set(w.x - s * clamp(w.h * P.away, .6, .92), w.y + P.up, w.z + Math.min(P.back, w.w * .2));
    // 拖曳仍由車包處理（左右 ±89°、上下 ±12°），換算成以窗外為中心的環視
    eye.r.set(P.pitch * RAD + N.rotation.x * 1.8, -s * P.yaw * RAD + N.rotation.y * .75, 0, 'YXZ'); eye.q.setFromEuler(eye.r);
    eye.fov = P.fov; S.seat = { w, s, N };
    // 車內鏡頭與世界鏡頭差一個車廂方向；同一段位移與轉向套到世界鏡頭上
    eye.t.copy(cam.quaternion).multiply(eye.d4.copy(N.quaternion).invert());
    cam.position.add(eye.d.copy(eye.p).sub(N.position).applyQuaternion(eye.t));
    cam.quaternion.copy(eye.t).multiply(eye.q);
    cam.fov = eye.fov; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    st.byWindow = true;
  }
  // 畫車內那一趟才換車內鏡頭，畫完還原：部分車款不會每格重設位置
  function enter(sc, N) {
    base = { p: N.position.clone(), q: N.quaternion.clone(), fov: N.fov };
    N.position.copy(eye.p); N.quaternion.copy(eye.q); N.fov = eye.fov; N.updateProjectionMatrix(); N.updateMatrixWorld();
    // 坐在這個位子、或擋在眼睛與窗之間的人先不畫
    const { w, s } = S.seat;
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
  function show(side) { if (S.error) return false; S.side = side; return true; }
  function hide() { S.side = 0; S.seat = null; }
  function fail(e) { hide(); S.error = String(e?.stack || e); console.error('[靠窗] 停用：' + S.error); }

  // ── 掛鉤 ──
  const each = (cam, st) => {
    if (st.byWindow) return; // 這一格換過了
    S.seat = null; if (S.side && st.view === 'salon' && !st.rear90 && !S.error) try { sit(cam, st); } catch (e) { fail(e); }
  };
  // 每一段車都會向乘客模組登記兩台鏡頭，從這裡認得哪台配哪台。乘客那一步會把世界鏡頭對準月台，排在它後面才不會被蓋掉
  let crowd; Object.defineProperty(window, 'RailCrowd135', { configurable: true, enumerable: true, get: () => crowd, set(lib) {
    crowd = Object.create(lib, { install: { value(T, trip, world, sc, cam, N) {
      const step = lib.install.apply(lib, arguments); cabs.set(cam, { sc, N });
      return st => { step?.(st); if (!window.trip23?.orient) each(cam, st); };
    } } });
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
        if (base || !cam || S.seat?.N !== cam) return draw.apply(this, arguments);
        enter(sc, cam); try { return draw.apply(this, arguments); } finally { leave(cam); }
      };
      r.render.outside = draw.outside; r.render.seat = true;
    }
    setTimeout(hook, 400);
  })();

  window.RideWindow = { mask, get side() { return S.side; }, get error() { return S.error; }, get state() { return S; }, show, hide, walls };
})();
