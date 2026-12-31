// 車內走動：點地板走過去，點空位坐下，站起來就站在旁邊的走道。
// 底下仍是車包的「車內」。能走的地方從車廂的網格量，座位和乘客照乘客模組（people/cast.js）的座位表。
// 量不出來的車款不能走，畫面和原本一樣。眼睛的位置由 window.js 每格來問，套到兩台鏡頭上。
(() => {
  'use strict';
  if (window.RideWalk || new URLSearchParams(location.search).has('drive')) return;
  const FLOOR = -1.49, CELL = .08, BODY = [.2, .15], PACE = 1.25, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const TEXT = {
    'zh-TW': { sit: '坐這裡', tip: '點地板走過去，點空位坐下', keys: '點地板或按 WASD 走動，點空位坐下' }, en: { sit: 'Sit here', tip: 'Tap the floor to walk, a seat to sit', keys: 'Click the floor or use WASD to walk, click a seat to sit' },
    ja: { sit: 'ここに座る', tip: '床をタップで歩く、空席をタップで座る', keys: '床をクリックか WASD で歩く、空席をクリックで座る' }, ko: { sit: '여기 앉기', tip: '바닥을 누르면 걷고, 빈자리를 누르면 앉아요', keys: '바닥을 누르거나 WASD로 걷고, 빈자리를 누르면 앉아요' }
  };
  const page = window.frameElement?.ownerDocument.documentElement || document.documentElement, text = k => (TEXT[page.lang] || TEXT['zh-TW'])[k];
  const still = matchMedia('(prefers-reduced-motion:reduce)');

  // x、z 是車內場景的座標，車頭在 -z；y 是眼睛的高度
  const me = { on: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, seat: null, goal: null, path: null, turn: null, bob: 0, lift: 0, fov: 60 };
  const rooms = new WeakMap(), kinds = new Map(); // 車廂 → 量好的範圍；同一款車換到下一段還是同樣的格局，不重量
  let error = null, now = null, hall = null, last = 0, wait = 0;

  // ── 可以走的地方 ──
  // 把膝蓋到胸口之間的網格投到地板上，再往外擴一個人的半寬；從平常站的位置走得到的格子才算
  const skip = o => o.name === '人物' || /旅客135$/.test(o.name) || o.userData.mm2 || [].concat(o.material)[0]?.isShadowMaterial;
  function* survey(sc, N, cabin) {
    const E = cabin.origin?.x || 0, Q = cabin.origin?.d || 0, x0 = E - cabin.W, z0 = -(cabin.end + Q), nx = Math.ceil(2 * cabin.W / CELL), nz = Math.ceil((cabin.end - cabin.d0) / CELL);
    const solid = new Uint8Array(nx * nz), lo = FLOOR + .3, hi = FLOOR + 1.35, meshes = [], p = [N.position.clone(), N.position.clone(), N.position.clone()];
    const mark = (x, z) => { const i = Math.floor((x - x0) / CELL), j = Math.floor((z - z0) / CELL); if (i >= 0 && j >= 0 && i < nx && j < nz) solid[j * nx + i] = 1; };
    const line = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (CELL * .7)) || 1; if (n < 600) for (let k = 0; k <= n; k++) mark(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); };
    const cut = []; // 三角形落在這段高度裡的部分
    function face() {
      const [a, b, c] = p;
      if (Math.max(a.y, b.y, c.y) < lo || Math.min(a.y, b.y, c.y) > hi || Math.max(a.x, b.x, c.x) < x0 || Math.min(a.x, b.x, c.x) > -x0 + 2 * E || Math.max(a.z, b.z, c.z) < z0 || Math.min(a.z, b.z, c.z) > z0 + nz * CELL) return;
      cut.length = 0;
      for (let k = 0; k < 3; k++) {
        const u = p[k], v = p[(k + 1) % 3]; if (u.y >= lo && u.y <= hi) cut.push([u.x, u.z]);
        const hit = [lo, hi].filter(h => (u.y - h) * (v.y - h) < 0).map(h => (h - u.y) / (v.y - u.y)).sort((m, n) => m - n); for (const t of hit) cut.push([u.x + (v.x - u.x) * t, u.z + (v.z - u.z) * t]);
      }
      for (let k = 0; k < cut.length; k++) line(cut[k], cut[(k + 1) % cut.length]);
      for (let k = 1; k + 1 < cut.length; k++) { // 椅面、桌面這種平的，中間也要填
        const [A, B, C] = [cut[0], cut[k], cut[k + 1]], area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]); if (Math.abs(area) < CELL * CELL * 2) continue;
        for (let z = Math.min(A[1], B[1], C[1]); z < Math.max(A[1], B[1], C[1]); z += CELL) for (let x = Math.min(A[0], B[0], C[0]); x < Math.max(A[0], B[0], C[0]); x += CELL) {
          const s = ((B[0] - x) * (C[1] - z) - (B[1] - z) * (C[0] - x)) / area, t = ((C[0] - x) * (A[1] - z) - (C[1] - z) * (A[0] - x)) / area; if (s >= 0 && t >= 0 && s + t <= 1) mark(x, z);
        }
      }
    }
    (function walk(o) { if (!o.visible || skip(o)) return; if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes.position) meshes.push(o); for (const c of o.children) walk(c); })(sc);
    let work = 0;
    for (const o of meshes) {
      o.updateWorldMatrix(true, false);
      const at = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || at).count, world = o.matrixWorld, m = o.isInstancedMesh ? world.clone() : world;
      for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
        if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(world); }
        for (let t = 0; t + 2 < n; t += 3) {
          for (let v = 0; v < 3; v++) p[v].fromBufferAttribute(at, ix ? ix.getX(t + v) : t + v).applyMatrix4(m);
          face(); if (++work % 1500 === 0) yield;
        }
      }
    }
    const room = { E, Q, x0, z0, nx, nz, solid };
    for (const body of BODY) { // 走道窄的車縮一點再試
      const r = Math.ceil(body / CELL), free = new Uint8Array(nx * nz).fill(1), side = Math.ceil((body + .06) / CELL);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        if (i < side || i >= nx - side || j < side || j >= nz - side) free[j * nx + i] = 0;
        if (solid[j * nx + i]) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) * CELL <= body + .01 && i + a >= 0 && i + a < nx && j + b >= 0 && j + b < nz) free[(j + b) * nx + i + a] = 0;
      }
      yield; Object.assign(room, { free, r: body });
      const from = near(room, N.position.x, N.position.z, .7); if (from < 0) continue;
      const seen = new Uint8Array(nx * nz), list = [from]; seen[from] = 1; for (let k = 0; k < list.length; k++) for (const d of [1, -1, nx, -nx]) { const c = list[k] + d; if (free[c] && !seen[c]) { seen[c] = 1; list.push(c); } }
      if (list.length * CELL * CELL < 1.5) continue;
      room.free = seen; room.seats = chairs(room, cabin); return room;
    }
    return null;
  }
  const px = (r, c) => r.x0 + (c % r.nx + .5) * CELL, pz = (r, c) => r.z0 + (Math.floor(c / r.nx) + .5) * CELL;
  const cell = (r, x, z) => { const i = Math.floor((x - r.x0) / CELL), j = Math.floor((z - r.z0) / CELL); return i < 0 || j < 0 || i >= r.nx || j >= r.nz ? -1 : j * r.nx + i; };
  // 現在的眼睛：走動中看自己的位置，靠窗看窗邊的，其他時候是車包的車內鏡頭
  let turned = null, euler = null;
  function look(c) {
    if (!me.on) return window.RideWindow.side && window.RideWindow.eye || { p: c.N.position, q: c.N.quaternion, fov: c.N.fov };
    turned ??= c.N.quaternion.clone(); euler ??= c.N.rotation.clone(); return { p: me, q: turned.setFromEuler(euler.set(me.pitch, me.yaw, 0, 'YXZ')), fov: me.fov };
  }
  // 離這一點最近、走得到的格子；along 越大越不願意前後移動
  function near(r, x, z, far, along = 1) {
    let best = -1, d = far; const n = Math.ceil(far / CELL), i0 = Math.floor((x - r.x0) / CELL), j0 = Math.floor((z - r.z0) / CELL);
    for (let j = Math.max(0, j0 - n); j <= Math.min(r.nz - 1, j0 + n); j++) for (let i = Math.max(0, i0 - n); i <= Math.min(r.nx - 1, i0 + n); i++) {
      const c = j * r.nx + i; if (!r.free[c]) continue; const e = Math.hypot(px(r, c) - x, (pz(r, c) - z) * along); if (e < d) { d = e; best = c; }
    }
    return best;
  }
  function chairs(r, cabin) {
    const all = cabin.seats.map(s => ({ s, i: s.i, x: s.x + r.E, z: -(s.d + r.Q), fx: Math.sin(s.yaw), fz: Math.cos(s.yaw), h: s.h ?? cabin.seatY, bench: s.bench }));
    for (const s of all) {
      s.step = { x: s.x + s.fx * .4, z: s.z + s.fz * .4 }; s.cell = near(r, s.step.x, s.step.z, 1.4, 1.6);
      s.eye = { x: s.x + s.fx * .14, y: FLOOR + s.h + .73, z: s.z + s.fz * .14 };
      const a = Math.floor((s.x - r.x0) / CELL), b = Math.floor((s.z - r.z0) / CELL); let any = 0; // 座位表有、車廂裡卻沒有椅子的不算
      for (let j = b - 2; j <= b + 2; j++) for (let i = a - 2; i <= a + 2; i++) if (i >= 0 && j >= 0 && i < r.nx && j < r.nz) any += r.solid[j * r.nx + i];
      s.ok = s.cell >= 0 && any > 3;
      s.inner = s.bench ? [] : all.filter(o => o !== s && !o.bench && Math.abs(o.z - s.z) < .1 && Math.sign(o.x - r.E) === Math.sign(s.x - r.E) && Math.abs(o.x - r.E) < Math.abs(s.x - r.E)).map(o => o.i);
    }
    return all.filter(s => s.ok);
  }
  // 每種車廂量一次，切成小段做，不佔住畫面
  function room(c) {
    const cabin = c.trip.crowd135?.cabin; let home = c.home, n = 0;
    if (home?.parent !== c.sc) { home = null; for (const o of c.sc.children) if (o.isGroup && ++n === 3) { home = o; break; } c.home = home; }
    if (!cabin?.seats || !home) return null;
    let r = rooms.get(home); const kind = !r && [c.trip.crowd135.type, c.trip.fleet39?.id, cabin.W, cabin.d0, cabin.end, cabin.origin?.x, cabin.origin?.d, cabin.seats.length].join();
    if (!r && kinds.has(kind)) rooms.set(home, r = kinds.get(kind));
    if (!r) {
      rooms.set(home, r = { value: null }); const job = survey(c.sc, c.N, cabin);
      const run = () => { try { const t = performance.now(); for (;;) { const s = job.next(); if (s.done) { if (r.value = s.value) kinds.set(kind, r); return; } if (performance.now() - t > 4) break; } setTimeout(run, 24); } catch (e) { fail(e); } };
      setTimeout(run, 600);
    }
    return r.value;
  }

  // ── 乘客 ──
  const gone = new WeakMap(); // 名冊 → 因為我坐在那裡而不出現的人
  function* riders(c) { for (const l of c.trip.crowd135?.list || []) if (!l[5]) yield l; }
  function taken(c) {
    const crowd = c.trip.crowd135, leg = c.trip.i, out = gone.get(crowd.riders), used = new Set();
    for (const p of crowd.riders || []) if (p.slot.kind === 'seat' && p.from <= leg && p.to > leg && !out?.has(p.pid)) used.add(p.slot.s.i);
    for (const l of crowd.list) if (l[8] >= 0) used.add(l[8]); // 正要上車來坐的、還沒走開的
    return used;
  }
  const open = (s, used) => !used.has(s.i) && s.inner.every(i => !used.has(i));
  // 有人擋在這一點：站著的看身體，坐著的看膝蓋。挑路時留的空隙比這裡大一點，照路走才不會擦到
  const knee = (l, r) => { const q = l[4] > .5, a = l[14]; return [l[2] + r.E + (q ? Math.sin(a) * .34 : 0), -(l[3] + r.Q) + (q ? Math.cos(a) * .34 : 0), q ? .28 : .36]; };
  function blocked(c, r, x, z) {
    for (const l of riders(c)) { const [X, Z, R] = knee(l, r); if (Math.hypot(X - x, Z - z) < R - .08) return true; }
    return false;
  }

  // ── 走路 ──
  function route(c, r, from, to) {
    const { nx, nz } = r, ok = r.free.slice(), prev = new Int32Array(nx * nz).fill(-1), list = [from];
    for (const l of riders(c)) { const [X, Z, R] = knee(l, r), n = Math.ceil(R / CELL), i0 = Math.floor((X - r.x0) / CELL), j0 = Math.floor((Z - r.z0) / CELL); for (let j = j0 - n; j <= j0 + n; j++) for (let i = i0 - n; i <= i0 + n; i++) if (i >= 0 && j >= 0 && i < nx && j < nz && Math.hypot(px(r, j * nx + i) - X, pz(r, j * nx + i) - Z) < R) ok[j * nx + i] = 0; }
    prev[from] = from; let best = from, d = Infinity; const tx = to % nx, tz = Math.floor(to / nx), L = [1, -1, nx, -nx, nx + 1, nx - 1, 1 - nx, -1 - nx];
    for (let k = 0; k < list.length; k++) {
      const c = list[k], e = Math.hypot(c % nx - tx, Math.floor(c / nx) - tz); if (e < d) { d = e; best = c; } if (c === to) break;
      for (const s of L) { const n = c + s; if (prev[n] === -1 && ok[n]) { prev[n] = c; list.push(n); } }
    }
    const cells = [best]; while (cells.at(-1) !== from) cells.push(prev[cells.at(-1)]); cells.reverse();
    const clear = (a, b) => { const n = Math.max(1, Math.ceil(Math.hypot(b % nx - a % nx, Math.floor(b / nx) - Math.floor(a / nx)) * 6)); for (let k = 0; k <= n; k++) if (!ok[cell(r, px(r, a) + (px(r, b) - px(r, a)) * k / n, pz(r, a) + (pz(r, b) - pz(r, a)) * k / n)]) return false; return true; };
    const out = []; for (let k = 0; k < cells.length - 1;) { let n = cells.length - 1; while (n > k + 1 && !clear(cells[k], cells[n])) n--; out.push({ x: px(r, cells[n]), z: pz(r, cells[n]) }); k = n; }
    return { out, there: d < 1.5 };
  }
  // 現在的眼睛接手成可以走動的人
  function take(c) {
    const e = window.RideWindow?.eye; if (!e || !c) return false;
    if (me.on) return true;
    const r = c.N.rotation.clone().setFromQuaternion(e.q, 'YXZ'); Object.assign(me, { on: true, x: e.p.x, y: e.p.y, z: e.p.z, yaw: r.y, pitch: r.x, fov: e.fov, seat: null, goal: null, path: null, turn: null });
    window.RideWindow.hide(); return true;
  }
  // 從月台走進來的人，一開始就站在 o 這裡，不是車包原本的位置（輕軌整列是一間，見 seat/cabin.mjs 的 berth9）
  function put(o) { if (error || !o) return false; reset(); window.RideWindow?.hide(); Object.assign(me, o, { on: true }); return true; }
  // 坐著的人先站到椅子前面，再走
  function leave(c, r) {
    const s = me.seat, high = c.N.position.y; me.seat = me.goal = null; if (!s && me.y > high - .1 && r.free[cell(r, me.x, me.z)]) return { from: cell(r, me.x, me.z), path: [] };
    const from = s ? s.cell : near(r, me.x, me.z, 2.4, 1.5); return { from, path: [...(s ? [{ ...s.step, y: high, slow: true }] : []), { x: px(r, from), z: pz(r, from), y: high, slow: true }] };
  }
  function go(x, z, seat = null) {
    const c = now, r = c && room(c); if (!r || !take(c)) return false;
    const to = seat ? seat.cell : near(r, x, z, .5); if (to < 0) return false;
    const { from, path } = leave(c, r); if (from < 0) return false;
    const w = route(c, r, from, to); path.push(...w.out.map(p => ({ ...p, y: c.N.position.y })));
    if (seat && w.there) { path.push({ ...seat.step, y: c.N.position.y - .02 }, { ...seat.eye, slow: true, seat }); me.goal = seat; }
    me.path = path.length ? path : null; me.turn = null; me.hold = 0; me.held = false; kick(); return true;
  }
  const sit = i => { const c = now, r = c && room(c), s = r?.seats.find(s => s.i === i); return !!s && open(s, taken(c)) && go(0, 0, s); };
  function stand() {
    const c = now, r = c && room(c); if (!r || !take(c)) return false;
    const { path } = leave(c, r); me.path = path.length ? path : null; me.turn = null; me.hold = 0; kick(); return true;
  }
  function reset() { Object.assign(me, { on: false, seat: null, goal: null, path: null, turn: null, lift: 0 }); keys.clear(); press = null; }
  function fail(e) { reset(); error = String(e?.stack || e); marks?.classList.remove('on'); console.error('[車內走動] 停用：' + error); }

  const keys = new Set();
  let press = null;
  function step(c, r, dt) {
    const drive = press?.walk ? 1 : (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0), spin = (keys.has('KeyA') ? 1 : 0) - (keys.has('KeyD') ? 1 : 0);
    if (spin) { me.yaw += spin * 1.7 * dt; me.turn = null; }
    if (drive && r) {
      if (me.seat) stand();
      else if (!me.path || !me.path.some(p => p.slow)) {
        me.path = me.goal = me.turn = null; const s = PACE * dt * drive, x = me.x - Math.sin(me.yaw) * s, z = me.z - Math.cos(me.yaw) * s, ok = (x, z) => r.free[cell(r, x, z)] && (!blocked(c, r, x, z) || blocked(c, r, me.x, me.z));
        if (ok(x, z)) { me.x = x; me.z = z; } else if (ok(x, me.z)) me.x = x; else if (ok(me.x, z)) me.z = z; else return;
        me.bob += Math.abs(s);
      }
    }
    if (me.path) {
      let left = PACE * dt; const first = me.path[0];
      while (me.path && left > 0) {
        const p = me.path[0], y = p.y ?? me.y, d = Math.hypot(p.x - me.x, p.z - me.z), up = Math.abs(y - me.y), need = Math.max(d / (p.slow ? .55 : 1), up / .55);
        if (need <= left) { Object.assign(me, { x: p.x, z: p.z, y }); left -= need; me.path.shift(); if (p.seat) { me.seat = p.seat; me.goal = null; } if (!me.path.length) me.path = null; continue; }
        const k = left / need, x = me.x + (p.x - me.x) * k, z = me.z + (p.z - me.z) * k;
        if (r && !p.slow && blocked(c, r, x, z) && !blocked(c, r, me.x, me.z)) { // 有人走過來：等一下，還在就繞路，繞不過就停在這裡
          me.hold += dt; if (me.hold > .9) { const s = me.goal; me.path = null; me.hold = 0; if (s && !me.again) { me.again = true; go(0, 0, s); } else me.goal = null; } return;
        }
        me.again = false; me.x = x; me.z = z; me.y += (y - me.y) * k; me.bob += p.slow ? 0 : left; left = 0;
      }
      if (!me.held && !still.matches) { // 頭跟著要去的方向；拖曳過就不動它
        const s = me.path?.at(-1).seat || me.goal || me.seat, to = me.path?.[0] || first, far = Math.hypot(to.x - me.x, to.z - me.z);
        if (s && (!me.path || me.path.length <= 2)) me.turn = Math.atan2(-s.fx, -s.fz); else if (far > .5) me.turn = Math.atan2(me.x - to.x, me.z - to.z);
      } else if (!me.path && me.seat && !me.held) me.turn = Math.atan2(-me.seat.fx, -me.seat.fz);
    }
    if (me.turn != null) { const d = wrap(me.turn - me.yaw), k = 1 - Math.exp(-dt * 4.2); me.yaw += d * k; me.pitch += (-.03 - me.pitch) * k; if (Math.abs(d) < .01) me.turn = null; }
  }
  // 換到另一節量好的車廂（換班次、折返）：坐著的坐回同一個位子，站著的留在原地。對不上就回到原來的位置
  function settle(r) {
    const s = me.seat && r.seats.find(s => s.i === me.seat.i && Math.hypot(s.x - me.seat.x, s.z - me.seat.z) < .1); me.path = me.goal = me.turn = null;
    if (s) return void (me.seat = s); const n = me.seat ? -1 : near(r, me.x, me.z, .3); if (n < 0) return reset();
    if (!r.free[cell(r, me.x, me.z)]) { me.x = px(r, n); me.z = pz(r, n); }
  }
  // window.js 每畫一格問一次。沒有走動過就回 null，照車包原本的位置
  function at(c, st) {
    now = c; const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); last = t; if (error) return null;
    try {
      const r = room(c);
      if (r && r !== hall) { if (me.on && hall) settle(r); hall = r; }
      if (me.on) {
        const b = me.bob; step(c, r, dt); const go = me.bob !== b && !still.matches;
        me.lift += ((go ? .012 * Math.sin(me.bob * 9.7) : 0) - me.lift) * (1 - Math.exp(-dt * 14)); me.fov += (c.N.fov - me.fov) * (1 - Math.exp(-dt * 6));
      }
      if (t - wait > 220) { wait = t; choose(c, r); }
      paint(c);
    } catch (e) { fail(e); }
    return me.on ? me : null;
  }
  // 乘客那邊每人每格問一次：坐在我的位子上的、貼到我眼前的先不畫
  function bars(crowd, o, who, outside) {
    if (!me.on || crowd !== now?.trip.crowd135) return false;
    const s = me.seat || me.goal, set = gone.get(crowd.riders);
    if (s && who?.slot.kind === 'seat' && who.slot.s.i === s.i) { if (set) set.add(o.pid); else gone.set(crowd.riders, new Set([o.pid])); return true; }
    if (set?.has(o.pid)) return true;
    const r = !outside && hall; return !!r && Math.hypot(o.x + r.E - me.x, o.d + r.Q + me.z) < .3;
  }

  // ── 空位提示 ──
  let marks = null, tip = null, spots = [], told = true, chosen = [];
  try { told = !!localStorage.getItem('railisland.ride.walk-tip'); } catch {}
  const SEAT = '<svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v9h9a2 2 0 0 1 2 2v1H7M7 16v4M17 16v4"/></svg>';
  function build() {
    const css = document.createElement('style');
    css.textContent = `#walk22{position:fixed;inset:0;z-index:2;pointer-events:none;opacity:0;visibility:hidden;transition:opacity .3s,visibility .3s}
#walk22.on{opacity:1;visibility:visible} body:is(.clear,.a21open,.rx-leave) #walk22{opacity:0;visibility:hidden}
#walk22 .to{position:absolute;left:0;top:0;min-width:44px;height:44px;display:flex;align-items:center;justify-content:center;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;will-change:transform}
#walk22 .to[hidden]{display:none}
#walk22 .to span{display:flex;align-items:center;gap:3px;min-width:28px;height:28px;padding:0 5px;justify-content:center;border-radius:14px;background:var(--paper,#FFFDF6);color:var(--red,#C8372D);border:1px solid var(--line,#C9B98F);box-shadow:0 1px 4px rgba(20,29,49,.35);font:800 12.5px/1 var(--font);white-space:nowrap}
#walk22 .to:first-child span{padding:0 10px 0 7px}
#walk22 .to:focus-visible{outline:2px solid var(--navy,#2A4A73);outline-offset:-3px;border-radius:10px}
#walk22 .tip{position:absolute;box-sizing:border-box;padding:8px 14px;border-radius:10px;background:var(--paper,#FFFDF6);color:var(--navy,#2A4A73);border:1px solid var(--line,#C9B98F);box-shadow:0 1px 4px rgba(20,29,49,.35);font:700 14px/1.4 var(--font);text-align:center;text-wrap:balance}
#walk22 .ring{position:absolute;width:34px;height:15px;margin:-7px 0 0 -17px;border:2.5px solid #fff;border-radius:50%;animation:walk22 .75s ease-out forwards}
@keyframes walk22{from{transform:scale(.3);opacity:1}to{transform:scale(1.25);opacity:0}}
@media(prefers-reduced-motion:reduce){#walk22 .ring{animation-duration:.01s}}`;
    document.head.append(css); marks = document.createElement('div'); marks.id = 'walk22';
    for (let k = 0; k < 5; k++) {
      const b = document.createElement('div'); b.className = 'to'; b.hidden = true; b.setAttribute('role', 'button'); b.tabIndex = 0; b.innerHTML = '<span>' + SEAT + '<b></b></span>';
      const pick = e => { e.preventDefault(); e.stopPropagation(); if (b.seat) sit(b.seat.i); wait = 0; };
      b.addEventListener('click', pick); b.addEventListener('keydown', e => { if (e.key === 'Enter') pick(e); }); marks.append(b); spots.push(b);
    }
    document.body.append(marks);
  }
  // 站著的時候，眼前最近的幾個空位。離畫面上的按鈕和字太近的不標
  function choose(c, r) {
    const show = !!r && !me.path && !me.seat && !me.goal && !window.RideWindow.side && !window.RideWindow.step && !document.body.classList.contains('clear') && !document.hidden; chosen = [];
    if (show) {
      if (!marks) build();
      const used = taken(c), e = look(c), up = frameElement?.ownerDocument, seen = (d, q) => [...d.querySelectorAll(q)].map(o => o.getBoundingClientRect()).filter(b => b.width && b.height);
      const boxes = [...seen(document, 'header>div,#hint,#l90left,#storyCaption,#controls,#views19,#views19 .side,#sky,#mm1,#mm1open'), ...(up ? seen(up, '#rxTools button,#rxTip,#rxZen,#srOff,#rxStation,#en1Back') : [])];
      const folk = [...riders(c)].map(l => place(e, { x: l[2] + r.E, z: -(l[3] + r.Q), h: .5 })).filter(Boolean); // 被人擋住的空位先不標
      for (const s of r.seats.filter(s => open(s, used)).map(s => ({ s, d: Math.hypot(s.x - e.p.x, s.z - e.p.z) })).filter(o => o.d > .8 && o.d < 5.5).sort((a, b) => a.d - b.d)) {
        const q = place(e, s.s); if (!q || q.x < 34 || q.x > innerWidth - 34 || q.y < 30 || q.y > innerHeight - 30) continue;
        if (folk.some(p => p.far < q.far && Math.abs(p.x - q.x) < .3 / p.far * p.f && q.y < p.y + .9 / p.far * p.f)) continue;
        const w = chosen.length ? 24 : 50; if (boxes.some(b => q.x + w > b.left - 4 && q.x - w < b.right + 4 && q.y + 24 > b.top - 4 && q.y - 24 < b.bottom + 4) || chosen.some((o, k) => Math.abs(o.q.x - q.x) < (k ? 48 : 76) && Math.abs(o.q.y - q.y) < 46)) continue;
        chosen.push({ s: s.s, q }); if (chosen.length >= (innerWidth < 600 ? 4 : spots.length)) break;
      }
      hint(boxes);
    }
    if (tip && !show) hush();
    if (!marks) return; marks.classList.toggle('on', chosen.length > 0 || !!tip);
    spots.forEach((b, k) => { const s = chosen[k]?.s; if (b.seat === s && s) return; b.seat = s; b.hidden = !s; if (s) b.setAttribute('aria-label', text('sit')); });
    const word = spots[0].querySelector('b'); if (word.textContent !== text('sit')) word.textContent = text('sit');
  }
  function hint(boxes) {
    if (!tip) {
      if (told || !chosen.length) return;
      tip = document.createElement('div'); tip.className = 'tip'; tip.setAttribute('role', 'status'); tip.textContent = text(matchMedia('(hover:hover)').matches ? 'keys' : 'tip'); marks.append(tip);
    }
    // 放在最下面那排按鈕的上方；旁邊有展開的路線圖就縮窄，太窄先不講
    const w = Math.min(400, innerWidth - 24), low = Math.min(innerHeight - 24, ...boxes.filter(b => b.top > innerHeight * .55).map(b => b.top)) - 10; let l = (innerWidth - w) / 2, right = l + w;
    for (const b of boxes) if (b.bottom > low - 60 && b.top < low) { if (b.left > innerWidth * .4) { l = Math.min(l, 12); right = Math.min(right, b.left - 8); } else if (b.right < innerWidth * .6) l = Math.max(l, b.right + 8); }
    if (right - l < 150) return void (tip.remove(), tip = null);
    Object.assign(tip.style, { left: l + 'px', width: right - l + 'px', bottom: innerHeight - low + 'px' });
    if (!told) { told = true; try { localStorage.setItem('railisland.ride.walk-tip', '1'); } catch {} setTimeout(hush, 6000); }
    const t = tip.getBoundingClientRect(); chosen = chosen.filter(({ q }) => q.y + 24 < t.top || q.x + 50 < t.left || q.x - 50 > t.right);
  }
  function hush() { tip?.remove(); tip = null; }
  let v = null, inv = null;
  function place(e, s) {
    v ??= now.N.position.clone(); inv ??= now.N.quaternion.clone();
    v.set(s.x, FLOOR + s.h + .34, s.z).sub(e.p).applyQuaternion(inv.copy(e.q).invert()); if (v.z > -.35) return null;
    const f = innerHeight / 2 / Math.tan(e.fov * Math.PI / 360); return { x: innerWidth / 2 - v.x / v.z * f, y: innerHeight / 2 + v.y / v.z * f, far: -v.z, f };
  }
  function paint(c) {
    if (!chosen.length) return; const e = look(c);
    for (let k = 0; k < chosen.length; k++) { const q = place(e, chosen[k].s), b = spots[k]; b.style.transform = q ? `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px) translate(-50%,-50%)` : 'translate(-200px,-200px)'; }
  }
  // 換到別的視角：提示收掉
  function away() { hush(); if (marks?.classList.contains('on')) marks.classList.remove('on'); chosen = []; spots.forEach(b => { b.hidden = true; b.seat = null; }); }

  // ── 點、拖、按住 ──
  function tap(x, y) {
    const c = now, r = c && room(c); if (!r) return false;
    const e = look(c), used = taken(c); let best = null, score = 1;
    if (!me.seat && !window.RideWindow.side) for (const s of r.seats) {
      if (!open(s, used)) continue; const q = place(e, s); if (!q || q.far > 9) continue;
      const R = clamp(.3 / q.far * q.f, 20, 90), d = Math.hypot(q.x - x, (q.y + .12 / q.far * q.f - y) * .8) / R; if (d < 1 && d + q.far * .06 < score) { score = d + q.far * .06; best = s; }
    }
    if (best) return go(0, 0, best);
    const f = innerHeight / 2 / Math.tan(e.fov * Math.PI / 360), d = c.N.position.clone().set((x - innerWidth / 2) / f, (innerHeight / 2 - y) / f, -1).applyQuaternion(e.q); if (d.y > -.04) return false;
    const k = (FLOOR - e.p.y) / d.y, X = e.p.x + d.x * k, Z = e.p.z + d.z * k; if (k * Math.hypot(d.x, d.z) > 16) return false;
    return go(X, Z);
  }
  const usable = () => now && window.ride?.state?.view === 'salon' && !window.ride.state.rear90 && !window.RideWindow.step && !window.RideOutside?.on && !document.documentElement.classList.contains('seat90') /* 人在月台上 */ && !document.body.classList.contains('a21open') && !error;
  // 暫停時車包有動靜才重畫。走動中自己請它畫
  let loop = 0, paused = false;
  const canvas = () => document.getElementById('world');
  function kick() { if (!loop) { paused = false; loop = requestAnimationFrame(spin); } }
  function spin(t) { loop = 0; if (!me.on || !(me.path || me.turn != null || keys.size || press)) return; if (t - last > (paused ? 8 : 60)) { paused = true; canvas()?.onlostpointercapture?.(); } loop = requestAnimationFrame(spin); }
  function listen() {
    const el = canvas(); if (!el) return setTimeout(listen, 300);
    el.addEventListener('pointerdown', e => {
      if (e.button || press || !usable()) { if (press) press.far = true; return; } me.held = false;
      const p = press = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), far: false, walk: false, asleep: document.body.classList.contains('clear') };
      setTimeout(() => { if (press !== p || p.far || !me.on || me.seat || me.path) return; p.walk = true; kick(); }, 320); // 站著按住：一直往眼前走
    });
    el.addEventListener('pointermove', e => {
      const p = press; if (!p || e.pointerId !== p.id) return;
      if (!p.far && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) { p.far = true; }
      if (p.far && me.on) { me.yaw += (e.clientX - p.x) * 2.34 / innerWidth; me.pitch = clamp(me.pitch + (e.clientY - p.y) * 1.1 / innerHeight, -.85, .5); me.turn = null; me.held = true; kick(); }
      p.x = e.clientX; p.y = e.clientY;
    });
    const up = e => {
      const p = press; if (!p || e.pointerId !== p.id) return; press = null; // 控制列淡出時，第一下只是把它叫回來
      if (p.far || p.walk || p.asleep || e.type !== 'pointerup' || performance.now() - p.t > 700 || !usable()) return;
      try { if (!tap(p.x, p.y)) return; } catch (x) { return fail(x); }
      if (!marks) build(); const r = document.createElement('i'); r.className = 'ring'; r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; marks.append(r); marks.classList.add('on'); setTimeout(() => r.remove(), 800);
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    const down = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || !usable() || e.target.closest?.('input,select,textarea,button,dialog,[role=button]') || document.querySelector('dialog[open]')) return;
      if (e.key === 'Enter') { if (me.seat || window.RideWindow.side) stand(); else if (chosen[0]) sit(chosen[0].s.i); return; }
      if (!['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code) || !room(now) || !take(now)) return;
      e.preventDefault(); me.held = true; keys.add(e.code); kick();
    }, lift = e => keys.delete(e.code), host = window.frameElement && window.parent; // 剛上車時焦點還在外層
    for (const w of [window, host]) { w?.addEventListener('keydown', down); w?.addEventListener('keyup', lift); }
    addEventListener('blur', () => keys.clear()); addEventListener('pagehide', () => { host?.removeEventListener('keydown', down); host?.removeEventListener('keyup', lift); });
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', listen); else listen();

  window.RideWalk = { at, bars, away, tap, put, go: (x, z) => go(x, z), sit, stand, reset, me, get on() { return me.on; }, get seated() { return !!me.seat; }, get error() { return error; }, get room() { return now && !error ? room(now) : null; }, get free() { const r = now && room(now); return r ? r.seats.filter(s => open(s, taken(now))).map(s => s.i) : []; } };
})();
