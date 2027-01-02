// 車外視角：站在軌道旁邊看本車，鏡頭跟著列車走。可以拖曳環視、滾輪或雙指調遠近。
// 由視角列的「車外」進出（見 screens/mm/views22.js）。只在 on 的時候接手鏡頭，平常照原樣畫。
(() => {
  'use strict';
  if (window.RideOutside) return;
  const base = new URL('./', document.currentScript.src);
  const asked = new URLSearchParams((window.frameElement?.src || '').split('?')[1]), paint = asked.get('body'); // 開列車挑的車：同系列換色的車，車種代號跟原款相同，另外給
  const sled = !!window.sleighRide || paint === 'xmas-sleigh'; // 聖誕老人的雪橇：短、前面有鹿，鏡頭另外抓。前者是觀光視角，後者是開列車
  const NEAR = sled ? 3 : 6.2, FAR = 70, CAB_MS = 900, FILM_MS = 320;       // 最近看到多近、最遠退到多遠（公尺）
  // 一開始站的位置：車頭斜前方，離本股約 6 m。雙線的電桿在 7 m 外，站在它內側才不會一直有桿子從眼前掃過。
  // 直式畫面窄，站遠一點，列車放在路線卡下方
  const HOME = sled ? innerWidth < innerHeight ? { az: -157, el: 10, dist: 15.5, along: -3.1, h: 1.7 } : { az: -146, el: 8, dist: 11, along: -4.2, h: 1.55 } : innerWidth < innerHeight ? { az: -157, el: 7, dist: 15.2, along: 2.6, h: 2.7 } : { az: -149, el: 6, dist: 12, along: 4.6, h: 1.9 };
  const CLOSE = sled ? { along: -.2, h: 2.2 } : { along: 13, h: 2.1 }; // 拉到最近時看哪裡：聖誕老人／客室的車窗
  const RAD = Math.PI / 180, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = k => k * k * (3 - 2 * k), turn = a => ((a % 360) + 540) % 360 - 180;
  // wish：按了「車外」。過隧道時鏡頭先回車頭，出了隧道再自己出來
  const S = { on: false, ready: false, wish: false, error: null, d: 0, turned: 0, swing: 0, far: 1 };
  let T = null, own = null, pose = null, goal = 0, cab = null, last = 0, loading = null, lens = null, shot = null;
  let lent = null, solo = false, aimed = false, after = null; // 月台鏡頭（runtime/modules/drive/berth.js）借用中；solo：借之前人不在車外；aimed：這一格已經擺過了；after：下一次畫完場景要做的事
  const v = {};

  // 這班車是哪一款：跟車內視角同一個代號，資料在 cars.mjs。整條線都在地下的沒有車外可看
  const CARS = new Set('emu3000 temu2000 temu1000 pp-e1000 dr3100 dr3000 dr2800 dr2700 e200-chukuang mingri shanhai pingyuan blue emu900 emu900-rescue emu800 emu800r emu700 emu500 emu500-blue haifeng shanlan dr1000 thsr-700t n700st alishan-dl c381 cr381a c371 c341 c321 c301 bt370 y100 sanying tymc-commuter tymc-express krtc-siemens klrt-urbos3 klrt-citadis danhai-lrt ankeng-lrt tmrt-green r20 r100 r150 r180 dhl100 r200 e500 ck124 ct273 dt668 emu100 emu600 emu1200 emu200 emu300 emu400 xmas-emu3000 e100 s200 s400 ck101 ct250 tengyun shinkansen0 val256 shay31 tsc346 tschitachi tscdiema tscvictory'.split(' ')), DEEP = /^mrt-(BL|G|O_XINZHUANG|O_LUZHOU)(-|$)/;
  const body = () => { if (sled) return paint === 'xmas-sleigh' || window.sleighRideView?.own ? 'sleigh' : null; const s = CARS.has(paint) ? paint : window.trip23?.stock?.body || window.trip23?.stock?.salon, k = CARS.has(s) ? s : window.ride?.trip?.fleet39?.id; return CARS.has(k) ? k : null; };
  const model = () => DEEP.test(window.ride?.trip?.id || '') ? null : body();
  // 拉貨車：開列車用 freight=種類-節數 帶過來（drive/core/journey.js），運甘蔗的糖鐵由車款自己帶（trip/sugar.mjs）
  const goods = () => { const m = /^([a-z0-9]+)-(\d+)$/.exec(asked.get('freight') || window.trip23?.stock?.freight || ''); return m && { coach: m[1], count: +m[2] }; };
  // 機車頭後面掛的客車：開列車用 coach=種類-節數 帶過來。種類空著是這款車頭平常掛的，只改節數
  const hauled = () => { const m = /^([a-z0-9]*)-(\d+)$/.exec(asked.get('coach') || ''); return m && { coach: m[1], count: +m[2] }; };
  // 車頭顯示的終點與車次：台鐵與林鐵有班表資料，其他路線取這個方向的最後一站
  const run = () => { const r = window.trip23?.feed?.run?.(); if (r?.to) return r; const n = window.ride?.trip, line = window.catalog?.find(l => l.id === n?.id); return { to: (line?.stations.at(-1).name || n?.b?.name || '').replace(/([^車])站$/, '$1'), train: new URLSearchParams(location.search).get('train90') || n?.id || '' }; };
  const usable = () => !!(model() && !S.error);

  function load() {
    if (own && !sled && own.key !== body()) { own.dispose(); own = loading = null; S.ready = false; } // 換了別款車
    return loading ||= (async () => {
      T = await import(new URL('../../three.js', base));
      for (const k of ['eye', 'at', 'fwd', 'right', 'up', 'a', 'b', 'c']) v[k] = new T.Vector3();
      v.m = new T.Matrix4(); v.q = new T.Quaternion();
      own = sled ? window.sleighRideView?.own || (await import(new URL('shed-sleigh.mjs', base))).createSled({ T, touch: matchMedia('(pointer: coarse)').matches }) : await (async key => { const dress = key === 'xmas-emu3000' ? key : null, { CARS: all } = await import(new URL('cars.mjs', base)), kit = all[dress ? 'emu3000' : key], set = asked.has('wear') || goods() ? null : hauled(), coat = (asked.has('wear') || set?.coach) && await import(new URL('wear.mjs', base)), mine = set ? set.coach && { model: paint, ...set } : coat && coat.wearing() && (goods() ? { ...coat.wearing(), coach: null, count: null } : coat.wearing()); // wear：開的是自製列車，照它的塗裝與編組
        if (mine?.body) { const { createOwnBody } = await import(new URL('own-body.mjs', base)); return createOwnBody({ T, model: key, design: mine, low: new URLSearchParams(location.search).get('quality') === 'low', touch: matchMedia('(pointer: coarse)').matches }); }
        // 林鐵的外觀共用同一套客車，節數由玩家所選的編組決定。
        const n = Number(asked.get('forestCars'));
        const train = kit?.model === 'dl' && Number.isInteger(n) && n >= 3 && n <= 6 ? { ...kit, n } : kit && set ? { ...kit, n: (paint === 'e1000' || kit.tender ? 2 : 1) + set.count } : kit;
        return (await import(new URL('own.mjs', base))).createOwn({ T, model: dress ? 'emu3000' : key, dress, kit: train, wear: mine ? coat.createWear(mine, kit, all) : null, run: run(), freight: goods(), low: new URLSearchParams(location.search).get('quality') === 'low', touch: matchMedia('(pointer: coarse)').matches }); })(body());
      S.ready = true;
    })().catch(fail);
  }
  function fail(e) { S.error = String(e?.stack || e); console.error('[車外] 停用：' + S.error); S.wish = false; lent = null; if (S.on) shut(); own?.dispose(); own = null; S.ready = false; }

  // 沿線里程 → 車頭往後 back 公尺處的軌面位置。列車行進方向可能與里程相反。
  const way = n => n.reverse23 ? -1 : 1;
  const rail = (n, s, back, out) => { const p = n.at(s - way(n) * back); return out.set(p.x, p.y, p.z); };
  const dark = (n, st) => { for (let d = -8; d <= Math.max(30, st.v / 3.6 * 2.4); d += 9.5) if (n.kind?.(st.s + way(n) * d) === 2) return true; return false; };

  // ── 進出 ──
  // p：指定站的位置。已經在車外就直接換過去
  function show(p) {
    if (!usable()) return false;
    if (p && S.on) { S.wish = true; return open(p, { fly: true }); } if (p) pose = p;
    S.wish = true; load().then(() => { if (S.wish && S.ready && !S.on && !dark(window.ride.trip, window.ride.state)) open(pose, { fly: true }); }); return true;
  }
  function hide({ fly = false } = {}) {
    S.wish = false; if (lent) solo = true; if (!S.on || lent) return;
    if (fly) enter(); else { film(); shut(); }
  }
  // 看的點（車頭往後 along、離軌面 h）、方位（0＝在車後往前看，負值＝站在行進方向右側）、俯角與距離
  function open(p, { fly = false } = {}) {
    if (!S.ready || S.error) return false;
    if (fly) { window.ride?.paint23?.(); film(); } // 先留住原本那一格
    pose = { ...HOME, ...p }; S.on = true; S.turned = S.swing = 0; S.tilt = 0; goal = S.d = pose.dist;
    cab = fly ? { from: 1, to: 0, t0: performance.now(), k: 1 } : null;
    window.ride?.paint23?.();
    return true;
  }
  // ── 蒸汽機車的煙：不管鏡頭在駕駛室、車外還是車廂裡，每一格主場景要畫之前擺好一次 ──
  const STEAM = /^(ck101|ck124|ct250|ct273|dt668|tengyun|shay31|tsc346)$/;
  let smoke = null, lighting = null, puffed = 0, tick = null;
  function fume(scene, cam) {
    const id = body(), frame = document.timeline.currentTime; if (frame === tick) return; tick = frame;
    if (smoke && smoke.id !== id) { smoke.dispose(); smoke = null; }
    if (!STEAM.test(id || '')) return;
    if (!smoke) { lighting ||= Promise.all([import(new URL('../../three.js', base)), import(new URL('smoke.mjs', base))]).then(([T, { createSmoke }]) => { smoke = createSmoke(T, { id: body(), low: new URLSearchParams(location.search).get('quality') === 'low' }); }).catch(e => console.error('[煙] 停用：', e)).finally(() => { if (smoke) lighting = null; }); return; }
    const n = window.ride?.trip, st = window.ride?.state, now = performance.now(), dt = window.core90?.playing === false ? 0 : Math.min(.1, (now - puffed) / 1000); puffed = now; if (!n || !st) return;
    const room = !S.on && st.view === 'pano' && !st.rear90 && window.DriveCab?.now?.spec, top = room?.chimney; // 開列車的駕駛室：煙從窗外那根煙囪冒
    smoke.frame(scene, n, S.on && lent?.at?.(st) || st, cam, dt, { cab: top && [top[0], room.floor + top[1], room.eye[2] - top[2]], fed: window.DriveCab?.fed });
  }

  function shut() { if (pose) { pose.az = turn(pose.az + S.turned); pose.el = clamp(pose.el + S.tilt, 2, 78); pose.dist = goal; } off(); }
  // 接手鏡頭前先記下原本的樣子。還的時候方向也要還：台鐵與林鐵換段那一刻會照鏡頭當下的方向接下去
  const keep = cam => { lens ||= { cam, near: cam.near, q: new T.Quaternion() }; lens.q.copy(cam.quaternion); };
  function off() { if (lens) { lens.cam.near = lens.near; lens.cam.quaternion.copy(lens.q); lens.cam.updateProjectionMatrix(); lens = null; } S.on = false; cab = null; slim.value = 0; own?.leave(); }
  // 鏡頭借給月台鏡頭擺（aim），過隧道不收。給 null 就還：本來在車外的留在車外，其他的回到原本的視角
  function lend(to) {
    if (!S.ready || S.error) return false;
    if (to && !lent) { solo = !S.on || !S.wish; S.on = true; cab = null; }
    const back = lent && !to; lent = to;
    if (back && solo) off();
    return true;
  }
  function enter() { if (S.on) cab = { from: cab?.k ?? 0, to: 1, t0: performance.now(), k: cab?.k ?? 0 }; }
  function push(factor) { if (S.on && !cab) goal = clamp(goal / factor, NEAR, FAR); }
  function look(dx, dy) { if (!S.on || cab) return; S.turned += dx + swung(); S.swing = 0; S.tilt = clamp(S.tilt + dy, 2 - pose.el, 78 - pose.el); }

  // 電車線常從鏡頭旁邊經過：照近平面切會斷在半空中，照原本的粗細又是一條黑槓。所以線不切，離鏡頭近的收細，看起來跟遠處一樣粗。
  // 頂點離線心多遠記在貼圖座標裡（runtime/modules/wayside/wayside.js 的 line）；同材質的鐵軌沒有這個記號，照原樣畫
  const slim = { value: 0 }, thinned = new WeakSet();
  function thin(scene) {
    for (const g of scene.children) for (const o of g.name === 'section' ? g.children : [g]) if (o.name === 'wire' && !thinned.has(o.material)) {
      const m = o.material, was = m.onBeforeCompile, key = m.customProgramCacheKey(); thinned.add(m);
      m.customProgramCacheKey = () => key + '-slim'; m.needsUpdate = true;
      m.onBeforeCompile = function (sh, r) {
        was.call(this, sh, r); sh.uniforms.slim = slim;
        sh.vertexShader = 'uniform float slim;\n' + sh.vertexShader.replace('#include <begin_vertex>', `$&
          if (uv.y > 2. && slim > 0.) { float r = uv.y - (uv.y > 6. ? 8. : 4.); vec3 off = uv.y > 6. ? vec3(0., r, 0.) : vec3(cos(uv.x), 0., -sin(uv.x)) * r;
            transformed -= off * slim * (1. - min(1., length((modelViewMatrix * vec4(transformed - off, 1.)).xyz) * .002 / abs(r))); }`)
          .replace('#include <project_vertex>', `$&
          if (uv.y > 2. && slim > 0.) gl_Position.z = gl_Position.w > 0. ? max(gl_Position.z, -.9999 * gl_Position.w) : -.9999 * gl_Position.w;`);
      };
    }
  }

  // ── 停站開門時繞到有月台那一側，門才看得到；車開動再繞回來。玩家自己轉過鏡頭就照他的 ──
  // 20 度：站在月台邊緣往裡兩公尺多，不會退進站房的牆
  const swung = () => S.swing ? turn(S.far * 160 - pose.az) * smooth(S.swing) : 0;
  function swing(n, st, dt) {
    const half = st.t > n.duration / 2, end = n.style?.[half ? 'to' : 'from'], r = end?.side && n.angle?.(end.s ?? (half ? n.length : 0));
    let to = 0;
    if (own.train && Number.isFinite(r) && !S.turned && pose?.az === HOME.az && (st.door > 0 || S.swing && st.v < 3)) {
      rail(n, st.s, 3, v.a); rail(n, st.s, 0, v.b); v.b.sub(v.a); // 行進方向的右邊是 (-z, x)
      S.far = (Math.cos(r) * -v.b.z - Math.sin(r) * v.b.x) * end.side > 0 ? -1 : 1; to = +(S.far !== Math.sign(pose.az));
    }
    S.swing = lent || cab?.to === 0 && cab.k > .9 ? to : to ? Math.min(1, S.swing + dt / 2.4) : Math.max(0, S.swing - dt / 3.2);
  }

  function camera(cam, n, st, dt) {
    S.d = Math.exp(mix(Math.log(S.d), Math.log(goal), 1 - Math.exp(-dt / .11)));
    // 越靠近，看的點越往客室的車窗移
    const q = smooth(clamp(Math.log(HOME.dist / S.d) / Math.log(HOME.dist / NEAR))), close = own.close || CLOSE, along = S.along = mix(pose.along, Math.max(pose.along, close.along), q), h = mix(pose.h, own.close ? close.h : Math.max(pose.h, close.h), q);
    const el = clamp(pose.el + S.tilt, 2, 80) * RAD, a = turn(pose.az + S.turned + swung()) * RAD;
    rail(n, st.s, along, v.at); rail(n, st.s, along + 3, v.b); rail(n, st.s, along - 3, v.a);
    v.fwd.subVectors(v.a, v.b).setY(0).normalize(); v.right.set(-v.fwd.z, 0, v.fwd.x); v.at.y += h + (own.lift?.() || 0);
    // 太貼近車頭車尾會鑽進車裡，把鏡頭推到車身外面
    v.c.copy(v.fwd).multiplyScalar(Math.cos(a)).addScaledVector(v.right, Math.sin(a)); // 水平的視線
    let D = S.d; const nose = along + 3; if (!sled && Math.abs(Math.sin(a)) * D * Math.cos(el) < 2.6 && D * Math.cos(el) * -Math.cos(a) < nose && Math.sin(el) * D + h < 5) D = Math.min(FAR, Math.max(D, Math.cos(a) < 0 ? nose / Math.max(.2, -Math.cos(a) * Math.cos(el)) : 2.6 / Math.max(.05, Math.abs(Math.sin(a)))));
    v.eye.copy(v.at).addScaledVector(v.c, -Math.cos(el) * D); v.eye.y += Math.sin(el) * D;
    let f = pose.focal || innerHeight / 2 / Math.tan((innerWidth < innerHeight ? 58 : 42) * RAD / 2);
    // 站在列車旁邊往前後看：彎道上車廂會彎過來，快碰到就升到車頂上方；近平面也不能遠過車身，不然車廂會被切開看到裡面
    let side = Infinity;
    if (!sled) {
      const back = along + Math.cos(a) * Math.cos(el) * D; rail(n, st.s, back, v.a);
      const gap = Math.abs(v.b.subVectors(v.eye, v.a).dot(v.right)); v.eye.y += Math.max(0, v.a.y + 4.8 - v.eye.y) * smooth(clamp((2.55 - gap) / .75)) * clamp(back);
      const wide = Math.atan(Math.hypot(innerWidth, innerHeight) / 2 / f), away = Math.acos(Math.abs(Math.cos(a)) * Math.cos(el));
      if (back > -1) side = Math.hypot(Math.max(0, gap - 1.7), Math.max(0, v.eye.y - v.a.y - 4)) * Math.cos(wide) / Math.sin(Math.min(Math.PI / 2, away + wide));
    }
    v.m.lookAt(v.eye, v.at, v.up.set(0, 1, 0)); v.q.setFromRotationMatrix(v.m);
    if (cab) {
      const t = clamp((performance.now() - cab.t0) / CAB_MS), e = smooth(cab.k = mix(cab.from, cab.to, t));
      // 從車頭前方繞出去，不穿過車身
      v.a.copy(cam.position); if (sled) { v.b.copy(v.a).addScaledVector(v.right, Math.sin(a) < 0 ? 6 : -6); v.b.y += 2.2; } else v.b.copy(v.a).addScaledVector(v.fwd, 7).addScaledVector(v.c, -4.5); // 雪橇前面有鹿，往旁邊繞
      const u = 1 - e; v.eye.multiplyScalar(u * u).addScaledVector(v.b, 2 * u * e).addScaledVector(v.a, e * e);
      v.q.slerp(cam.quaternion, smooth(clamp(e * 1.06)));
      f = mix(f, innerHeight / 2 / Math.tan(cam.fov * RAD / 2), e);
      if (cab.to === 1 && e >= .8 && !S.leaving) { S.leaving = true; queueMicrotask(() => { S.leaving = false; film(); shut(); }); } // 等這一格畫完再留影
      if (cab.to === 0 && t >= 1) cab = null;
    }
    // 站在外面用不到貼臉的距離：近平面推遠，遠處貼近的薄面才分得出前後（座椅、手機不會閃），擦過鏡頭的樹和桿子也不畫
    const low = (v.eye.y - v.at.y + h) / Math.sin(Math.min(1.5, el + (innerWidth < innerHeight ? 29 : 21) * RAD)), room = (1 - (cab ? cab.k : 0)) ** 3;
    cam.near = mix(lens.near, Math.max(.4, Math.min(D * .25, low * .55, side)), room);
    slim.value = room; thin(window.lean90.scene);
    cam.position.copy(v.eye); cam.quaternion.copy(v.q);
    cam.fov = 2 * Math.atan(innerHeight / 2 / f) / RAD; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  // ── 停站時開關門：跟月台鏡頭同一套（runtime/modules/drive/own-doors.js）。前半段看出發站的月台，後半段看到達站 ──
  let hinge = null, gate = null;
  function doors(cam, n, st) {
    if (lent || !own.train) return; // 月台鏡頭自己開；雪橇沒有門
    hinge ??= import(new URL('../../../../runtime/modules/drive/own-doors.js', base)).then(m => { hinge = m; }, e => { console.error('[車外] 沒有開門', e); });
    const half = +(st.t > n.duration / 2);
    if (!hinge.createDoors || !n.style?.[half ? 'to' : 'from']) return;
    if (gate?.own !== own || gate.trip !== n || gate.half !== half) {
      const fresh = gate?.own !== own; gate = { own, trip: n, half, leaf: null };
      try { gate.leaf = hinge.createDoors({ T, own, trip: n, half }); } catch (e) { console.error('[車外] 沒有開門', e); }
      if (fresh && gate.leaf?.ok) early(gate.leaf, cam);
    }
    gate.leaf?.set(st.door || 0);
  }
  // 開門用另一份材質，第一次出來看就先編好，門打開那一刻才不會頓
  function early(leaf, cam) {
    const { renderer, scene } = window.lean90, around = go => { leaf.wear(true); try { return go(); } finally { leaf.wear(false); } };
    if (window.ready90) window.ready90.wait(own.root, { around }); else around(() => { renderer.compileAsync(own.root, cam, scene).catch(() => {}); });
  }
  function frame(cam, n, st) {
    const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
    const at = lent?.at?.(st) || st; // 月台鏡頭重播進站：只有本車擺在當時的位置，其他東西照常
    own.place(window.lean90.scene, n, at, dt);
    if (!aimed) keep(cam); aimed = false;
    swing(n, st, dt);
    if (lent) { S.along = 0; slim.value = 0; lent.aim(cam, n); } else camera(cam, n, st, dt);
    st.view = 'front'; // 後製照一般鏡頭處理，不套駕駛室玻璃
    lent?.frame(cam, n, st, dt); doors(cam, n, st);
    own.draw(cam, n, at, dt, S.along);
    if (!lent && !(cab?.to === 1) && dark(n, st)) enter(); // 快進隧道了：山裡沒有車外可看，先回車頭
  }

  // ── 操作：拖曳環視、滾輪與雙指遠近。只收畫面上的手勢，按鈕照常 ──
  const mine = e => S.on && !lent && e.target?.id === 'world', take = e => { e.preventDefault?.(); e.stopImmediatePropagation(); };
  const wake = () => dispatchEvent(new Event('pointerdown')); // 手勢被收走了，照樣要叫出操作列
  let span = 0; const fingers = new Map();
  addEventListener('wheel', e => { if (!mine(e)) return; take(e); push(Math.exp(Math.max(-90, Math.min(90, -e.deltaY * (e.deltaMode ? 24 : 1))) * (e.ctrlKey ? .012 : .0026))); }, { capture: true, passive: false });
  addEventListener('pointerdown', e => {
    if (!mine(e)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); take(e); wake();
    if (fingers.size === 2) { const [a, b] = fingers.values(); span = Math.hypot(a[0] - b[0], a[1] - b[1]); }
  }, true);
  addEventListener('pointermove', e => {
    const p = fingers.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY; take(e);
    if (fingers.size === 2) { const [a, b] = fingers.values(), d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (span > 20 && d > 20) push(clamp(d / span, .8, 1.25)); span = d; }
    else look(dx * 150 / innerWidth, dy * 90 / innerHeight);
  }, true);
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => { if (fingers.delete(e.pointerId)) { take(e); wake(); } }, true);

  // 內外切換時留住前一格再淡掉
  function film(ms = FILM_MS) {
    const c = document.getElementById('world'); if (!c || document.hidden) return;
    const k = document.createElement('canvas'), r = Math.min(1, 1440 / c.width); k.width = c.width * r; k.height = c.height * r;
    k.getContext('2d').drawImage(c, 0, 0, k.width, k.height);
    k.style.cssText = 'pointer-events:none;opacity:1;transition:opacity ' + ms + 'ms linear'; c.after(k);
    requestAnimationFrame(() => requestAnimationFrame(() => { k.style.opacity = 0; })); setTimeout(() => k.remove(), ms + 300);
  }

  // ── 掛鉤 ──
  (function hook() {
    const t = window.trip23, r = window.lean90?.renderer;
    if (t?.orient && !t.orient.outside) {
      const was = t.orient;
      t.orient = (cam, n, st) => {
        if (aimed && lens) cam.quaternion.copy(lens.q); // 月台鏡頭已經擺好了，先轉回車頭方向再記：下一段會照這裡記的方向接下去，記成月台上往回看的，開走後駕駛室就朝後
        was(cam, n, st); if (!S.ready || S.error) return;
        try { if (S.on) frame(cam, n, st); else if (S.wish && !cab && !dark(n, st)) queueMicrotask(() => { if (S.wish && !S.on) open(pose, { fly: true }); }); } catch (e) { fail(e); }
      };
      t.orient.outside = true;
    }
    // 沒有 trip23 的路線：鏡頭擺好之後車包會算車燈（tail90.light），從那裡記下鏡頭，等這一格第一次畫場景時接手
    const l = window.tail90;
    if (l?.light && !l.light.outside) {
      const was = l.light;
      l.light = function (lamp, cam, a, b, st) {
        const v = was.apply(this, arguments);
        if (lent && cam && st) try { st.view = 'front'; if (!aimed) keep(cam); aimed = true; lent.aim(cam, window.ride.trip); } catch (e) { fail(e); } // 月台鏡頭要趕在擺人之前就位，不然原本鏡頭背後的人會被省掉。light 被別的模組包過就會再掛一次，同一格會來好幾趟，只有第一趟還是車頭方向
        shot = !window.trip23?.orient && S.ready && !S.error && cam ? { cam, st: st || window.ride.state } : null; return v;
      };
      l.light.outside = true;
    }
    if (r && !r.render.outside) {
      const draw = r.render;
      // 在車外時不畫駕駛室與車內
      r.render = function (sc, cam) {
        if (shot && sc === window.lean90.scene && cam === shot.cam) { const { st } = shot, n = window.ride.trip; shot = null; try { if (S.on) frame(cam, n, st); else if (S.wish && !cab && !dark(n, st)) queueMicrotask(() => { if (S.wish && !S.on) open(pose, { fly: true }); }); } catch (e) { fail(e); } }
        if (S.on && S.ready && cam.near < .03 && sc !== window.lean90.scene) return;
        if (sc === window.lean90.scene) fume(sc, cam);
        const v = draw.apply(this, arguments); if (after && sc === window.lean90.scene) { const fn = after; after = null; fn(cam); } return v;
      };
      r.render.outside = true;
    }
    setTimeout(hook, 400);
  })();

  window.RideOutside = { get on() { return S.on; }, get wish() { return S.wish; }, get ready() { return S.ready; }, get error() { return S.error; }, get own() { return own; }, get state() { return S; },
    get lent() { return !!lent; }, set after(fn) { after = fn; }, get fits() { return !sled && !!body(); }, usable, load, show, hide, open, shut, lend, film, push, look, get dist() { return S.d; }, NEAR };
})();
