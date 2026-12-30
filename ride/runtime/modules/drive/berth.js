// 到站的月台鏡頭：人站在月台上，看剛才怎麼開進來的重播、停在停車尺旁邊、開門上下車。何時切、停多久由 drive/ui/arrive.js 決定。
// 下車交班也站在這裡（relief.js）。
// 鏡頭與車身都借車外視角的（RideOutside.lend），車的位置、時間、天氣、旁邊的車跟駕駛室是同一份。
(() => {
  'use strict';
  const w = window, here = document.currentScript.src, load = name => import(new URL(name, here));
  const LITE = matchMedia('(pointer: coarse)').matches, TALL = 390/664;
  // 六節車借走環狀線抵達大坪林，頭車越過月台門區，鏡頭要看得到中段上客的車門。
  const input = new URLSearchParams(location.search);
  const reach = input.get('line') === 'mrt-Y-b' && +input.get('guestStops')?.split(',').at(-1) > 55 ? 64 : 24;
  const CELL = .2, BOX = {a:[-14, reach], y:[-.3, 4.9], q:[-3.2, 9.2]};  // 停車點四周要查遮擋的範圍：往車尾、離月台地面、往月台側
  const FADE = .3, MOVE = 1, NEAR = 5;  // NEAR：車離停車點幾公尺換成看得到停車尺的鏡位
  const LATE = Error('換站了');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a)*k, ease = k => k*k*(3 - 2*k);
  const wait = ms => new Promise(done => setTimeout(done, ms)), rad = Math.PI/180;

  let T = null, ruler = null, crew = null; // crew：車門與上下車的人（own-doors.js、act.js）
  let job = null, on = false, shot = 'in', move = null, off = null, allow = 1;
  let eye, look, ray, turn = 0;            // turn：切換了幾次，舊的那次就不做了
  let film = null;                         // 重播中：{off 離停車點幾公尺, v}，本車畫在那裡，真的車不動

  // ── 這一站 ──────────────────────────────────────────
  // 沒有真實比例車身的車不演
  const able = () => !!(w.RideOutside?.fits && !w.RideOutside.error && w.RideDrive?.leg && w.ride?.trip?.style?.to);
  const can = () => on || !!(job?.ok && job.trip === w.ride?.trip && able() && w.RideOutside.ready && !document.hidden);

  function prepare({tol} = {}) {
    if (tol) allow = tol;
    if (!able()) return Promise.resolve(false);
    const n = w.ride.trip;
    if (job?.trip === n) return job.done;
    drop();
    const j = job = {trip:n, ok:false, why:'還在準備'};
    j.done = build(j).then(why => { j.ok = !why; j.why = why; return j.ok; }, e => {
      if (e !== LATE) console.warn('[月台鏡頭]', e);
      j.why = String(e);
      return false;
    });
    return j.done;
  }

  async function build(j) {
    const O = w.RideOutside, n = j.trip, end = n.style.to, live = () => { if (job !== j || w.ride.trip !== n) throw LATE; };
    await O.load();
    if (!O.ready) return '車身載入失敗';
    T ??= await import(new URL('../../../tra/runtime/three.js', here));
    eye ??= new T.Vector3(); look ??= new T.Vector3(); ray ??= new T.Vector3();
    ruler ??= (await load('berth-ruler.js')).createRuler(T);
    crew ??= await Promise.all([load('own-doors.js'), load('act.js')]).then(([a, b]) => ({...a, ...b}), e => (console.warn('[月台鏡頭] 沒有開門與上下車', e), {}));
    live();
    if (O.own.cabin) await slice(O.own.cabin.ahead(), live);
    stand(j, n, end, O.own);
    // 專屬月台離車三百公尺以上（短的區間是一半路程）不顯示，太早量會漏掉月台門與柱子
    while (left() > Math.min(280, n.length/2 - 10)) { await wait(250); live(); }
    await arrived(n);
    live();
    await slice(survey(j), live);
    await beat(live);
    if (!gauge(j) && j.long) return '先到的那一頭沒有月台';
    await beat(live);
    const {far, ...rest} = watch(j);
    await beat(live);
    Object.assign(j.shots, rest, {far, ruler:pick(j, 'ruler', -.1)});
    // 大坪林的六節借車停在封閉牆邊，車頭旁無法拍到尺。上客區以原班車停點
    // 作車側對位基準，尺和鏡頭一起往車尾移，仍顯示實際車頭的同一個停車誤差。
    if (!j.shots.ruler && j.guestLead > 20) {
      const mark = w.stop90.head(n.id, n.i + 1) - w.stop90.at(n.id, n.i + 1);
      j.shots.ruler = pick(j, 'ruler', -.1, null, mark);
      if (j.shots.ruler) ruler.root.matrix.setPosition(j.at(mark, j.edge, j.top, ray));
    }
    if (!j.shots.in) return '看車進站的位置都被擋住';
    if (!j.shots.ruler) return '停車尺被擋住';
    await beat(live);
    j.doors = crew.createDoors?.({T, own:O.own, trip:n, end}) ?? null;
    if (j.doors && !j.doors.ok) { j.doors.dispose(); j.doors = null; }
    j.list = j.doors?.list.map(x => ({...x, at:j.long ? j.long - x.at : x.at})).sort((a, b) => a.at - b.at);
    await beat(live);
    j.shots.doors = door(j);
    if (j.doors && j.shots.doors) {
      const [p, t] = j.shots.doors, cam = {position:j.at(...p, new T.Vector3())};   // 等車的人會讓開鏡頭這一側，所以最後挑的也要在同一側
      const doors = j.long ? {list:j.list, floor:j.doors.floor, get now() { return j.doors.now; }} : j.doors;
      j.act = await crew.createAct?.({T, scene:w.lean90.scene, trip:chart(n, j), end, doors, lite:LITE, cam}).catch(e => (console.warn('[月台鏡頭] 上下車', e), null)) ?? null;
      if (job !== j) { j.act?.dispose(); j.doors.dispose(); }
      for (const m of j.act?.men ?? []) m.P.mesh.material.wear.lamp9 = lamp;
      if (j.act) j.shots.doors = door(j, [j.act.focus], Math.sign(t[0] - p[0])) ?? door(j, [j.act.focus]) ?? j.shots.doors;
    }
    j.shots.doors ??= j.shots.in;
    live();
    w.lean90.scene.add(ruler.root);
    ruler.root.visible = false;
    await warm(O.own.root, j.doors, live);
    return '';
  }
  function drop() {
    if (!job) return;
    job.act?.dispose();
    job.relief?.dispose();
    job.doors?.dispose();
    ruler?.root.removeFromParent();
    job = null;
  }

  // 有專屬月台的站晚幾秒才到，等它來了再量
  async function arrived(n) {
    const code = n.b.code, blue = w.line131?.includes(code), mine = w.station91list?.[n.id.replace(/-[ab]$/, '')]?.[code] || w.station91list93?.[n.id]?.[code];
    for (let i = 0; (mine || blue) && i < 60 && !w.station91?.failed.includes(code); i++) {
      if (w.station91?.loaded.includes(code) || blue && w.lean90.scene.children.some(o => o.name.startsWith(code) && o.children.length)) break;
      await wait(200);
    }
  }
  // 編譯著色器、分幾格把工作做完，開車那段才不會頓
  const beat = live => new Promise(next => requestAnimationFrame(next)).then(live);
  async function slice(steps, live) {
    for (let done = false; !done;) {
      await beat(live);
      for (const t0 = performance.now(); !done && performance.now() - t0 < 3;) done = steps.next().done;
    }
  }
  const warm = (root, doors, live) => Promise.race([wait(4000), w.ready90 ? early(root, doors, live) : new Promise(done => {
    w.RideOutside.after = cam => {
      const {renderer, scene} = w.lean90, seen = ruler.root.visible;
      live();
      ruler.root.visible = true;
      doors?.align(true);                // 開門用另一份材質，一起先編好
      Promise.all([root, ruler.root].map(o => renderer.compileAsync(o, cam, scene))).then(done, done);
      doors?.align(false);
      ruler.root.visible = seen;
    };
  })]);

  // 十支著色器一起送，手機那一格要停很久：排隊一支一支編
  function early(root, doors, live) {
    const around = go => {
      live();
      const seen = ruler.root.visible;
      ruler.root.visible = true;
      doors?.align(true);
      try { go(); } finally { doors?.align(false); ruler.root.visible = seen; }
    };
    // 車廂裡面還沒掛上去，另外排
    return Promise.all([root, ruler.root, ...w.RideOutside.own?.cabin?.rooms.values() ?? []].map(o => w.ready90.wait(o, {around})));
  }

  // 停車點的座標：a 列車最前面那一頭的停點往後幾公尺（負的在前方）、q 往月台側離軌道中心幾公尺、y 離月台地面。
  // 里程算的是車頭。車頭在後面推的時候，先到的是另一頭，比車頭再前面一整列（long）
  function stand(j, n, end, own) {
    const {side, d, h} = end, stop = w.RideDrive.leg.stopB, i = n.i + 1, plat = w.stop90?.platform?.(n.id, i);
    const long = n.reverse23 ? own.parts.reduce((sum, p) => sum + p.lengthM, 0) : 0, lead = stop + long, from = long + (w.stop90?.head?.(n.id, i) ?? w.stop90?.at?.(n.id, i) ?? 0);
    j.guestLead = w.stop90?.guest && plat ? Math.max(0, from - plat[1]) : 0;
    const at = (a, q, y, out) => {
      const p = n.at(lead - a), f = n.at(lead - a + 1), b = n.at(lead - a - 1), x = f.x - b.x, z = f.z - b.z, l = Math.hypot(x, z);
      return out.set(p.x - side*z/l*q, p.y + h + y, p.z + side*x/l*q);
    };
    const p = at(0, 0, 0, new T.Vector3()), along = at(1, 0, 0, new T.Vector3()).sub(p).setY(0).normalize(), out = at(0, 1, 0, new T.Vector3()).sub(p).normalize();
    Object.assign(j, {side, d, h, stop, long, lead, at, along, out, base:p, shots:{},
      local:new T.Matrix4().makeBasis(along, new T.Vector3(0, 1, 0), out).setPosition(p).invert(),
      front:plat ? plat[1] - from : 60, back:plat ? from - plat[0] : 60});
  }

  // 量月台時同一小段軌道要問幾萬次位置，先把停車點附近每半公尺記下來再內插，不然開車會頓一下
  function chart(n, {lead, long}) {
    const P = [], A = [], from = lead - 60, i = s => Math.floor((s - from)*2);
    const near = (s, list, ask, blend) => {
      const k = i(s);
      if (!(k >= 0 && k < 240)) return ask(s);
      return blend(list[k] ??= ask(from + k/2), list[k + 1] ??= ask(from + (k + 1)/2), (s - from)*2 - k);
    };
    return Object.create(n, {
      at:{value:s => near(s, P, s => n.at(s), (a, b, k) => ({x:mix(a.x, b.x, k), y:mix(a.y, b.y, k), z:mix(a.z, b.z, k)}))},
      angle:{value:s => near(s, A, s => n.angle(s), (a, b, k) => Math.abs(b - a) < 3 ? mix(a, b, k) : a)},
      ...long && {reverse23:{value:false}, clock:{value:() => ({s:lead})}, long:{value:long}}   // 上下車的人照先到的那一頭算，跟一般的車一樣
    });
  }

  // ── 遮擋 ────────────────────────────────────────────
  // 停車點四周切成 20 公分的格子，柱子、吊牌、牆、樓梯佔到的記 1，畫死在月台上的旅客記 2。玻璃、車、會動的人不算
  const NOT = /候車示意|旅客135|本車外觀|停車尺/, CROWD = /旅客|people|passenger/i;
  const size = [BOX.a, BOX.y, BOX.q].map(([a, b]) => Math.round((b - a)/CELL)), from = [BOX.a[0], BOX.y[0], BOX.q[0]];
  const cell = (a, y, q) => {
    const i = Math.floor((a - from[0])/CELL), k = Math.floor((y - from[1])/CELL), m = Math.floor((q - from[2])/CELL);
    return i < 0 || k < 0 || m < 0 || i >= size[0] || k >= size[1] || m >= size[2] ? -1 : (i*size[1] + k)*size[2] + m;
  };
  function* survey(j) {
    const full = j.full = new Uint8Array(size[0]*size[1]*size[2]), gates = j.gates = [], one = new T.Matrix4(), all = new T.Matrix4(), ball = new T.Sphere();
    const V = [new T.Vector3(), new T.Vector3(), new T.Vector3()], list = [], mid = new T.Vector3((BOX.a[0] + BOX.a[1])/2, (BOX.y[0] + BOX.y[1])/2, (BOX.q[0] + BOX.q[1])/2), far = Math.hypot(...size)*CELL/2;
    (function walk(o) {
      if (!o.visible || NOT.test(o.name)) return;
      if (o.isMesh && !o.isSkinnedMesh && o.geometry?.attributes.position) list.push(o);
      for (const c of o.children) walk(c);
    })(w.lean90.scene);
    for (const o of list) {
      const m = [o.material].flat()[0], g = o.geometry, P = g.attributes.position, I = g.index;
      if (!m || m.colorWrite === false || m.visible === false) continue;
      const kind = m.transparent && (m.isShaderMaterial || m.opacity < .8) ? 0 : CROWD.test(o.name) ? 2 : 1;
      if (!g.boundingSphere) g.computeBoundingSphere();
      all.multiplyMatrices(j.local, o.matrixWorld);
      for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
        const M = o.isInstancedMesh ? (o.getMatrixAt(i, one), one.premultiply(all)) : all;
        ball.copy(g.boundingSphere).applyMatrix4(M);
        if (ball.center.distanceTo(mid) > ball.radius + far) { if (!(i & 255)) yield; continue; }
        for (let k = 0, n = I ? I.count : P.count; k < n; k += 3) {
          for (let c = 0; c < 3; c++) V[c].fromBufferAttribute(P, I ? I.getX(k + c) : k + c).applyMatrix4(M);
          fill(V, full, kind, gates, j.d);
          if (!(k % 1536)) yield;
        }
      }
    }
  }
  const lo = [0, 0, 0], hi = [0, 0, 0], N = [0, 0, 0], KEY = ['x', 'y', 'z'];
  function fill([A, B, C], full, kind, gates, d) {
    for (let k = 0; k < 3; k++) {
      const c = KEY[k], a = Math.min(A[c], B[c], C[c]), b = Math.max(A[c], B[c], C[c]);
      lo[k] = Math.max(0, Math.floor((a - from[k])/CELL)); hi[k] = Math.min(size[k] - 1, Math.floor((b - from[k])/CELL));
      if (lo[k] > hi[k]) return;
    }
    // 月台門：貼著月台邊、比扶手高的
    const top = Math.max(A.y, B.y, C.y), l = Math.min(A.z, B.z, C.z), r = Math.max(A.z, B.z, C.z);
    if (kind < 2 && top > .7 && top < 4 && l > d - .25 && r < d + .5) gates.push([Math.min(A.x, B.x, C.x), Math.max(A.x, B.x, C.x), Math.min(A.y, B.y, C.y), top, l, r]);
    // 鋪在月台邊的導盲磚比地面高一點，停車尺要疊在最上面
    if (top < .12 && top > -.05 && l < d + .55 && r > d + .08 && Math.min(A.x, B.x, C.x) < 2.4 && Math.max(A.x, B.x, C.x) > -2.4) gates.deck = Math.max(gates.deck ?? 0, top);
    if (!kind) return;
    const ux = B.x - A.x, uy = B.y - A.y, uz = B.z - A.z, vx = C.x - A.x, vy = C.y - A.y, vz = C.z - A.z;
    N[0] = uy*vz - uz*vy; N[1] = uz*vx - ux*vz; N[2] = ux*vy - uy*vx;
    const k = Math.abs(N[0]) > Math.abs(N[1]) ? Math.abs(N[0]) > Math.abs(N[2]) ? 0 : 2 : Math.abs(N[1]) > Math.abs(N[2]) ? 1 : 2, u = (k + 1) % 3, v = (k + 2) % 3;
    if (!N[k]) return;
    const cu = KEY[u], cv = KEY[v], ck = KEY[k], tri = [A, B, C], sign = Math.sign(N[k]), thick = (Math.abs(N[u]) + Math.abs(N[v]))/Math.abs(N[k])*CELL/2, at = [0, 0, 0];
    for (let i = lo[u]; i <= hi[u]; i++) for (let m = lo[v]; m <= hi[v]; m++) {
      const x = from[u] + (i + .5)*CELL, y = from[v] + (m + .5)*CELL;
      let inside = true;
      for (let e = 0; e < 3 && inside; e++) {
        const p = tri[e], q = tri[(e + 1) % 3], ex = q[cu] - p[cu], ey = q[cv] - p[cv];
        inside = sign*(ex*(y - p[cv]) - ey*(x - p[cu])) >= -.55*CELL*Math.hypot(ex, ey);
      }
      if (!inside) continue;
      const z = A[ck] - (N[u]*(x - A[cu]) + N[v]*(y - A[cv]))/N[k];
      at[u] = i; at[v] = m;
      for (let s = Math.max(lo[k], Math.floor((z - thick - from[k])/CELL)), e = Math.min(hi[k], Math.floor((z + thick - from[k])/CELL)); s <= e; s++) { at[k] = s; full[(at[0]*size[1] + at[1])*size[2] + at[2]] ||= kind; }
    }
  }
  // 月台門有多高、外側在哪裡，停車尺才知道要貼地、擺在門上緣，還是貼在玻璃上
  function gauge(j) {
    const near = j.gates.filter(([a, b]) => a < 1.5 && b > -1.5), wall = near.filter(([, , low, top]) => top > 1.85 && low < 1.4), rail = near.filter(([, , , top]) => top > .9 && top < 1.7);
    const tall = wall.length > 1, half = !tall && rail.length > 1, list = tall ? wall : rail, top = half ? Math.max(...rail.map(g => g[3])) : 0;
    const face = tall || half ? Math.max(...list.filter(g => tall || g[3] > top - .12).map(g => g[5])) : 0;
    // 月台地面實際鋪到停車點前面多遠，常常比停點表寫的長
    const floor = a => [.7, 1.1].some(q => [-.2, 0].some(y => j.full[cell(a, y, j.d + q)] === 1));
    let front = 0;
    while (front < -BOX.a[0] && floor(-front - .1)) front += CELL;
    j.front = front || j.front;
    // 有些站的月台門只到停車點，尺再往前就沒有東西撐著
    let held = 0;
    if (tall || half) for (let was = -1; was < held;) { was = held; for (const [a, b, , up] of j.gates) if (up > (tall ? 1.85 : top - .12) && b > -held - .3 && -a > held) held = -a; }
    const deck = j.gates.deck ?? 0;
    j.gates = null;
    j.kind = tall ? 'tall' : half ? 'half' : 'open';
    j.top = tall ? 1.42 : half ? top + .02 : deck + .012;
    const back = Math.min(j.back, clamp(allow + .6, 1.5, 2.4)), ahead = clamp((tall || half ? Math.min(j.front, held) : j.front) - .08, .35, clamp(allow + .6, 1.5, 2.4)), wide = tall ? .34 : half ? .3 : .42;
    j.ahead = ahead;
    const edge = j.edge = tall ? face + .015 : half ? face - .16 : j.d + .1;
    ruler.fit({side:j.side, wide, back, ahead, tol:allow, upright:tall, reach:edge});
    ruler.root.matrix.makeBasis(new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), j.out), new T.Vector3(0, 1, 0), j.out).setPosition(j.at(0, edge, j.top, ray));
    ruler.root.quaternion.setFromRotationMatrix(ruler.root.matrix);
    return front > 0;
  }
  const hit = (j, a, y, q, folk = 1) => { const i = cell(a, y, q); return i >= 0 && j.full[i] > 0 && j.full[i] <= folk && !(q > j.d - .3 && q < j.d + .45 && y < 2.4); };
  /** 從 p 看到 g 中間有沒有東西。far：只查前面幾公尺，folk 給 2 連旅客也算 */
  function shut(j, p, g, far = Infinity, folk = 1) {
    const l = Math.hypot(g[0] - p[0], g[1] - p[1], g[2] - p[2]);
    for (let s = .1; s < Math.min(far, l - .3); s += .1) { const k = s/l; if (hit(j, mix(p[0], g[0], k), mix(p[2], g[2], k), mix(p[1], g[1], k), folk)) return true; }
    return false;
  }

  // ── 鏡位 ────────────────────────────────────────────
  // [鏡頭, 看的點, 直的視角, 橫的視角]，都是 [a, q, y]。排前面的先用，被擋住換下一個
  function shots(j, name, D = 0) {
    const {d, top, kind, edge} = j;
    if (name === 'in') {
      const high = [[-2.4, d + 1.5, 2.55], [3.2, d - 1.5, .35], 66, 46], wide = [[-2.4, d + 2.7, 2.6], [1.6, d - 1.2, -.1], 66, 46], low = [[-2.4, d + 1.3, 1.95], [3.2, d - 1.4, .5], 66, 46], far = [[-7, d + .9, 1.6], [8, d - 2.9, .5], 60, 46];
      return [...kind === 'open' ? [far, wide, high] : [high], low, [[-7.5, .95, 1.55], [6, -.55, .35], 52, 34], [[-.4, d + 3, 2.1], [1.4, d - 1.6, .6], 66, 46]];
    }
    // 停車尺放在畫面正中間：上面是成績牌，下面是提示
    if (name === 'ruler') return kind === 'tall' ? [[[0, edge + 1.5, top + .15], [0, edge, top - .06], 50, 38], [[-1, edge + 1.6, top + .2], [0, edge, top - .06], 52, 40]]
      : [[[0, edge + 1.35, top + 1.1], [0, edge + .1, top], 52, 40], [[.7, edge + 1.1, top + .9], [0, edge + .1, top], 54, 42], [[0, edge + 2.4, top + 1.05], [0, edge + .1, top], 46, 38], [[-1.1, edge + 1.1, top + .95], [0, edge + .1, top], 52, 40]];
    return [[[D - 4.6, d + 2.2, 1.65], [D + .6, d - .5, .95], 62, 46], [[D + 4.6, d + 2.2, 1.65], [D - .6, d - .5, .95], 62, 46], [[D - 2.6, d + 3.4, 1.8], [D + .3, d - .6, .95], 62, 46], [[D, d + 4.2, 1.6], [D, d - 1, 1.05], 60, 44]];
  }
  // 鏡位行不行：站在月台範圍裡、四周沒有貼著東西、眼前兩公尺沒有大片的東西擋著
  function fine(j, [p, t], rim) {
    if (p[1] > j.d && (p[0] < Math.max(0, rim) - j.front || p[0] > j.back - .5)) return false;
    for (let a = -1; a < 2; a++) for (let y = -1; y < 2; y++) for (let q = -1; q < 2; q++) if (hit(j, p[0] + a*.22, p[2] + y*.22, p[1] + q*.22, 2)) return false;
    if (rim < 0) return true;            // 停車尺的特寫本來就貼著看
    const f = [t[0] - p[0], t[1] - p[1], t[2] - p[2]], l = Math.hypot(...f), s = [f[1]/l, -f[0]/l], k = Math.hypot(...s);
    let near = 0, sum = 0;
    for (let x = -4; x <= 4; x++) for (let y = -5; y <= 5; y++) {
      const u = x/4*.4, v = y/5*.6;
      sum++;
      near += shut(j, p, [p[0] + 3*(f[0]/l + s[0]/k*u), p[1] + 3*(f[1]/l + s[1]/k*u), p[2] + 3*(f[2]/l + v)], 2, 2);
    }
    return near/sum < .16;
  }
  const sees = (j, s, list) => !list.some(g => shut(j, s[0], g));
  function pick(j, name, rim, list, mark = 0) {
    const y = j.top + .2, q = j.edge + .1, l = Math.min(.6, j.ahead*.7), options = shots(j, name);
    if (mark) for (const [eye, target] of options) { eye[0] += mark; target[0] += mark; }
    return options.find(s => fine(j, s, rim) && sees(j, s, list ?? [[mark - l, q, y], [mark + .6, q, y]]));
  }
  // 看車進站：停下來的時候要同時看得到車頭和停車尺。從那裡看不到遠處的車（吊牌、斜看不透的玻璃），車還遠的時候先用別的鏡位
  function watch(j) {
    const nose = [0, j.d - .6, 1.2], coming = [9, j.d - .6, 1.4]; let near = pick(j, 'in', .5, [nose, [0, j.edge + .1, j.top + .2]]);
    // 月台盡頭的牆貼著月台邊，剛好擋在停車尺前面（高鐵板橋、桃園）：鏡頭換到軌道的另一邊
    if (near && j.kind === 'open' && near[0][1] < j.d) {
      const wall = ([p], q) => { for (let k = 0; k < .9; k += .02) if (j.full[cell(mix(p[0], 0, k), mix(p[2], j.top + .1, k), mix(p[1], j.edge + q, k))] === 1) return true; return false; };
      if (wall(near, .3)) near = [-.6, -1.5].map(q => [[-7.5, q, 1.55], [6, .54 - .8*q, .35], 52, 34]).find(s => !wall(s, .1) && fine(j, s, .5) && sees(j, s, [nose, coming])) ?? near;
    }
    if (!near || j.kind !== 'tall' && sees(j, near, [coming])) return {in:near, far:null};
    return {in:near, far:shots(j, 'in').find(s => s[0][1] < j.d && s !== near && fine(j, s, .5) && sees(j, s, [nose, coming])) ?? null};
  }
  // 車門：門口看得最清楚的那個位置，差不多就用靠停車點的
  function door(j, list = j.list?.map(x => x.at) ?? [...w.rideDoors?.centers?.(0, 1) ?? []].map(x => -x), from = 0) {
    let best = null, least = .55;
    const top = j.guestLead + (list.some(D => D > 2.5 && D < 20 + j.guestLead) ? 20 : 23);   // 跟 act.js 挑門的範圍一致
    for (const D of list.filter(D => D > 2.5 && D < Math.min(top, j.back - 1)).sort((a, b) => a - b)) for (const [i, s] of shots(j, 'doors', D).entries()) {
      if (from && Math.sign(s[1][0] - s[0][0]) !== from || !fine(j, s, .5)) continue;
      let lost = 0;
      for (const a of [-.4, 0, .4]) for (const y of [.4, 1, 1.6]) lost += shut(j, s[0], [D + a, j.d + .1, y], Infinity, 2)/9;
      lost += i*.04 + D*.004;
      if (lost < least) { least = lost; best = s; }
    }
    return best;
  }

  // ── 每一格 ──────────────────────────────────────────
  function pose(j, name, at, to) {
    const [p, t] = j.shots[name], come = name === 'in' || name === 'far', k = come ? ease(clamp(left()/22)) : 0, past = come && p[1] > j.d ? clamp(-left(), 0, 4)*2.1 : 0;
    j.at(...p, at);
    j.at(mix(t[0] - past, 13, k), mix(t[1], j.d - 1.1, k), t[2] + .35*k, to); // 車還遠的時候看遠一點，跟著它轉回來；站在月台上看的，停過頭就再轉過去一點，車頭與公分數才不會跑出畫面
  }
  // 鏡位是照直拿的手機定的：畫面寬的時候左右照舊、上下收窄，更高的手機就再張開一點
  const angle = ([, , tall, wide], aspect) => clamp(2*Math.atan(Math.tan(tall*rad/2)*TALL/aspect)/rad, wide, 74);
  function aim(cam, j = job, name = shot) {
    if (!j) return;
    pose(j, name, eye, look);
    // 直拿的手機上成績牌佔到四成高、七成以下是提示，停車尺往下放、縮小一點才兩邊都不碰到
    const s = j.shots[name], [low, wider] = name === 'ruler' && cam.aspect < .7 ? {open:[.19, 16], half:[.23, 16], tall:[.13, 20]}[j.kind] : [0, 0];
    look.y += low;
    let fov = angle([,, s[2] + wider, s[3]], cam.aspect);
    if (move && j === job) {
      const k = ease(clamp((performance.now() - move.t0)/move.ms));
      eye.lerpVectors(move.eye, eye, k); look.lerpVectors(move.look, look, k);
      fov = mix(move.fov, fov, k);
      if (k === 1) move = null;
    }
    cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look);
    cam.near = .12; cam.fov = fov;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  function frame(cam, n, st, dt) {
    if (!job) return;
    const j = job, e = film ? -film.off : off ?? st.s - j.stop, live = w.core90.playing ? dt : 0;
    if (shot === 'far' && left() < NEAR) open('in', {sec:0});
    ruler.root.visible = shot !== 'relief';
    ruler.point(e, cam);
    lamp.value = .6*(st.night || 0);   // 地下站也要：場景的光只看幾點，不看在不在地下
    under = st.cover47 || 0;
    j.doors?.set(st.door);
    j.act?.frame(live, cam);
    if (shot === 'relief') j.relief?.frame(live);
    people(cam, j);
  }
  // 夜裡月台的燈照不到車身與要上下車的人（場景的光沒有這一盞），鏡頭在月台上時另外補
  const lamp = {value:0};
  let dark = null, under = 0;             // under：在地下。白天的天光偏藍又暗，白色的車會變成灰藍色，改成月台燈的顏色
  function lit(go) {
    dark = dark?.();
    const {root, uniforms:u} = go && w.RideOutside.own || {}, body = root?.children.find(o => o.isLOD)?.children[0];
    if (!body || !u.hemiSky90) return;
    const was = body.onBeforeRender;
    body.onBeforeRender = function () {
      was.apply(this, arguments);
      const v = Math.max(lamp.value, .62*under);
      for (const [{value:c}, k] of [[u.hemiSky90, 2.6], [u.hemiLand90, 2]]) {
        const g = (c.x + c.y + c.z)/3;
        c.x = mix(c.x, g, under) + k*v; c.y = mix(c.y, g, under) + k*.96*v; c.z = mix(c.z, g, under) + k*.88*v;
      }
    };
    dark = () => { body.onBeforeRender = was; };
  }
  // 站在鏡頭前面或擋在視線上的人先不畫；正要上下車的只有鏡頭快碰到才藏，鏡頭移動的時候藏早一點，不會貼著人的後腦勺過去
  function people(cam, j) {
    const e = cam.matrixWorld.elements, [p0, t0] = j.shots.doors, reach = Math.hypot(t0[0] - p0[0], t0[1] - p0[1]) - 1;
    const hide = ({P}, ours) => {
      if (!P.mesh.visible) return;
      const p = P.mesh.matrixWorld.elements, x = p[12] - e[12], z = p[14] - e[14], ahead = -(x*e[8] + z*e[10])/Math.hypot(e[8], e[10]), aside = Math.abs(x*e[0] + z*e[2]);
      if (Math.hypot(x, z) < (move || !ours ? 1.9 : 1.2) || !ours && ahead > 0 && (ahead < 3.2 && aside < .3 + ahead*.16 || shot === 'doors' && ahead < reach && aside < .35)) P.mesh.visible = false;
    };
    for (const m of w.riders9?.all.values() ?? []) hide(m);
    for (const m of j.act?.men ?? []) hide(m, true);
  }

  // ── 開關 ────────────────────────────────────────────
  const lender = {aim:cam => aim(cam), frame, at:st => film && Object.assign(Object.create(st), {s:job.stop - film.off, v:Math.abs(film.v)*3.6})};
  const left = () => film ? film.off : job.trip === w.ride.trip ? job.stop - w.ride.state.s : 0;
  // 前後兩格要接得起來：留住剛畫好的那一格，換了鏡頭再把它淡掉
  function swap(fade, act) {
    const mine = ++turn, cut = () => { if (mine !== turn) return; w.RideOutside.film(fade*1000); act(); };
    if (!fade || document.hidden || !w.core90?.playing) return act();
    w.RideOutside.after = () => queueMicrotask(cut);
  }
  function show(j, next) {
    if (job !== j) return;
    if (!w.RideOutside.lent) { w.RideOutside.lend(lender); lit(true); j.doors?.align(true); }
    if (next === 'doors') j.act?.show();
    move = null;
    shot = next;
  }
  function open(next = 'in', {fade = FADE, sec = MOVE} = {}) {
    if (posing || !can()) return false;
    const j = job, was = on && w.RideOutside.lent ? shot : '';
    if (next === 'in' && was !== 'in' && j.shots.far && left() > NEAR) next = 'far';
    if (next === was) return true;
    on = true;
    if (!was) swap(fade, () => show(j, next));
    else if (j.shots[was] === j.shots[next]) show(j, next);
    else if (!sec || shut(j, j.shots[was][0], j.shots[next][0])) swap(FADE, () => show(j, next));
    else {
      const from = {eye:new T.Vector3(), look:new T.Vector3()};
      pose(j, was, from.eye, from.look);
      show(j, next);
      move = {...from, fov:angle(j.shots[was], w.lean90.camera.aspect), t0:performance.now(), ms:sec*1000};
    }
    return true;
  }
  function close({fade = FADE} = {}) {
    if (!on) return;
    on = false; off = null;
    if (posing) return;                            // 正在拍成績圖，拍完它會收
    if (!w.RideOutside.lent) return back();        // 還沒切過去就不看了
    // 關門的同一格常常就換段了，先補畫這一格留下來（只有台鐵與林鐵能隨時補畫，其他的等這一格畫完）
    if (fade && w.ride.paint23 && w.core90.playing && !document.hidden) { w.ride.paint23(); w.RideOutside.film(fade*1000); back(); }
    else swap(fade, back);
  }
  function back() {
    ++turn;
    film = null;
    w.RideOutside.lend(null);
    lit(false);
    move = null;
    if (ruler) ruler.root.visible = false;
    job?.doors?.align(false);
    job?.act?.close();
  }
  const board = async rate => { if (on && job.act) await job.act.go(rate); };
  // 交班要站的位置與接班的駕駛。這一站擺不下、機車在後面推的，回 null。alone：沒有人來接（行控中心接手）
  async function relieve({alone} = {}) {
    if (!await prepare()) return null;
    const j = job;
    if (j.long) return null;
    const way = j.doors?.list?.[0]?.at;
    j.entry = way < 10 ? way : null;         // 從最前面那扇開著的門上車：有月台門的站，駕駛室旁邊是圍欄
    const {createRelief} = await load('relief.js');
    const r = await createRelief({T, scene:w.lean90.scene, j, lite:LITE, lamp, alone, seat:on => { const o = w.RideOutside.own; (o?.cabin ?? o)?.driving?.(on); }, fine:s => fine(j, s, .5), sees:(s, list) => sees(j, s, list), roll:(m, v) => { film = {off:-m, v}; }});
    if (job !== j || !r) { r?.dispose(); return null; }
    j.relief?.dispose();
    j.relief = r; j.shots.relief = r.shot;
    return r;
  }
  /** 現在這一格的畫面，換頁時墊著 */
  async function still() {
    const c = document.createElement('canvas'), from = w.lean90.renderer.domElement, k = Math.min(1, 1280/Math.max(from.width, from.height));
    c.width = from.width*k; c.height = from.height*k;
    return await drawn(() => c.getContext('2d').drawImage(from, 0, 0, c.width, c.height)) ? c : null;
  }

  // ── 成績分享圖 ──────────────────────────────────────
  // 站在車頭斜前方的月台上，挑車子被柱子、吊牌擋最少的位置，差不多就用前面的；最後一個站在軌道這邊。[鏡頭, 看的點]
  const CARD = [...[[-8, 4], [-8, 3.3], [-9, 4.6], [-7, 4.4], [-8, 2.6], [-6.5, 3.2], [-9.5, 3.4], [-8, 5.2]].map(([a, q]) => [[a, q, 1.05], [6, .5, 1.25]]), [[-7.5, .95, 1.55], [6, -.55, .9]]];
  // 車頭正面與靠月台那一側，柱子再細也會碰到其中一點
  const BODY = [...[-1.1, -.4, .3, 1].map(q => [.2, q]), ...[.6, 1.6, 3, 5, 8, 13].map(a => [a, 1.4])].flatMap(([a, q]) => [.7, 2.2].map(y => [a, q, y]));
  const CARD_FOV = 54;
  function card(j) {
    const free = {...j, front:99, back:99};
    let best = null, least = .4;
    for (const [i, s] of CARD.entries()) {
      if (!fine(free, s, .5)) continue;
      const lost = BODY.filter(g => shut(j, s[0], g, Infinity, 2)).length/BODY.length + i*.006;
      if (lost < least) { least = lost; best = s; }
    }
    return best;
  }
  // 捷運不能隨時補畫：等引擎畫完下一格，趁畫布還沒清掉做 act。等不到（停著沒在畫）是 false
  const drawn = act => new Promise(done => {
    const timer = setTimeout(() => { w.RideOutside.after = null; done(false); }, 3000);
    w.RideOutside.after = () => queueMicrotask(() => { clearTimeout(timer); act(); done(true); });
  });
  let posing = false;                    // 正在拍，鏡頭不給別人換
  const LIFT = .1;                       // 成績牌蓋住下半張，畫面整個往上移這麼多
  /** 替停好的車拍一張 width×height 的照片，回傳 { pic 畫布, side 月台在哪一側 }；拍不了是 null。拍的時候畫布會換尺寸，要有東西蓋著 */
  async function photo(width, height) {
    if (!(Math.abs(w.RideDrive?.leg?.stopB - w.ride?.state?.s) < 60)) return null;   // 停在兩站中間，月台上沒有車
    await prepare();
    const j = job, n = w.ride.trip;
    if (!j?.ok || j.trip !== n || document.hidden) return null;
    const spot = card(j);
    if (!spot) return null;
    const {renderer, camera} = w.lean90, size = renderer.getSize(new T.Vector2()), ratio = renderer.getPixelRatio(), {aspect} = camera;
    const from = new T.Vector3(), to = new T.Vector3(), pic = document.createElement('canvas');
    pic.width = width; pic.height = height;
    const still = {
      aim(cam) {
        j.at(...spot[0], from); j.at(...spot[1], to);
        cam.position.copy(from); cam.up.set(0, 1, 0); cam.lookAt(to);
        cam.near = .12; cam.fov = CARD_FOV;
        cam.setViewOffset(width, height, 0, LIFT*height, width, height); cam.updateMatrixWorld();
      },
      frame(...now) { frame(...now); ruler.root.visible = false; }
    };
    const was = w.RideOutside.lent;
    if (posing || !w.RideOutside.lend(still)) return null;
    posing = true; ++turn;               // 進站鏡頭收到一半、換到一半的都算了
    if (!was) { lit(true); j.doors?.align(true); }
    try {
      // 車窗裡的座位是另外載的，等它一下
      for (let i = 0; i < 30 && [...w.RideOutside.own?.cabin?.rooms?.values() ?? []].some(r => !r.ready); i++) await wait(100);
      if (job !== j || document.hidden) return null;
      renderer.setPixelRatio(1); renderer.setSize(width, height, false);
      const copy = () => pic.getContext('2d').drawImage(renderer.domElement, 0, 0, width, height);
      if (w.ride.paint23) { w.ride.paint23(); copy(); }
      else for (let i = 0; i < 3; i++) if (!await drawn(copy)) return null;   // 剛換尺寸的頭一兩格，後製還是舊的大小
      return job === j && w.RideOutside.lent ? {pic, side:j.side} : null;
    } finally {
      posing = false;
      camera.clearViewOffset(); camera.aspect = aspect; camera.updateProjectionMatrix();
      renderer.setPixelRatio(ratio); renderer.setSize(size.x, size.y, false);
      if (on && was) w.RideOutside.lend(lender);
      else { on = false; back(); }
    }
  }

  // 換了一段，場景也換掉了。鏡頭還沒還的，畫布上是上一段的最後一格，照樣淡過去
  w.RideDrive.on('leg', () => {
    if (w.RideOutside?.lent) { w.RideOutside.film(FADE*1000); back(); }
    on = false; off = film = null;
    drop();
  });

  w.RideBerth = {
    can, prepare, open, close, board, photo, relieve, still,
    /** 停車尺指到差幾公分（正＝超過），不給就照車子現在的位置 */
    error(cm) { off = cm == null ? null : cm/100; },
    /** 重播：這一格把車畫在離停車點幾公尺的地方、當時多快（公尺／秒）；不給就回到真的位置 */
    replay(at, v = 0) { film = at == null ? null : {off:at, v}; },
    get on() { return on; },
    get shot() { return shot === 'far' ? 'in' : shot; },
    /** 月台在車的哪一側：1 右、-1 左。站在月台上看，-1 的時候車往左開 */
    get side() { return job?.side; },
    get why() { return able() ? job ? job.why : '還沒準備' : '這款車、這一站或這個畫質不演'; },
    get plan() { return job && {kind:job.kind, top:job.top, front:job.front, back:job.back, shots:job.shots, act:!!job.act, doors:!!job.doors}; }
  };
})();
