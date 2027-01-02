// 月台視角：坐在月台長椅上，或沿著月台散步，看列車進出站。
// 沿用車窗頁的場景，把鏡頭搬到月台。網址沒有 seat 就整支不作用。
// 列車與車門見 trains.mjs，地圖端的入口、資訊與聲音見 ride/seat.js。
(() => {
  'use strict';
  // home 是一坐下的椅子：沿線離站中心多遠、面向本線（1）還是另一側（-1）；clear 是另一側要讓出視野的範圍；yaw 是一坐下先看偏左（負）還是偏右。
  // both 是兩側都有風景、場景裡的長椅卻只朝一邊的車站：隔一組轉過去
  // 沒寫在這裡的車站由 best() 挑：離站中心近、面向本線、眼前沒有東西擋著的椅子
  const SITES = { sandiaoling: { kind: 'tra', scenic: true, wall: true, home: [-75, 1], yaw: [-36, -38], tilt: 2 }, shifen: { kind: 'tra', scenic: true, home: [-9, 1], yaw: [-46, -62], tilt: 2 }, fulong: { kind: 'tra', home: [-14, 1], yaw: [-32, -40], tilt: 2 }, pingtung: { kind: 'tra', scenic: true, home: [-26, 1], yaw: [46, 56], tilt: 2 }, dahu: { kind: 'metro', scenic: true, home: [0, 1], yaw: [58, 64], tilt: 3 }, hongshulin: { kind: 'metro', scenic: true, home: [-38, 1], yaw: [-40, -48], tilt: 3 }, daanpark: { kind: 'metro', scenic: true, home: [0, 1], yaw: [-32, -40], tilt: 2 }, dali: { kind: 'tra', home: [-11, -1], yaw: [-35, -34], tilt: 3, both: true, clear: { s: 80, j: [8, 48], top: -2.7 }, guest: { kind: 'lady', s: 9, way: -1 }, cats: [{ s: -5, coat: 'orange', pose: 'sit' }] }, yuanshan: { kind: 'metro', home: [5.1, 1], yaw: [-46, -52], guest: { kind: 'hero', s: 9.5, j: 2.2, way: 1 } } };
  // best() 挑到的椅子正對著電梯間、扶手或柱子的車站：路線與站序 → 改坐哪一張，home 與 yaw 的寫法同上
  const START = { 'mrt-Y-a/1': { home: [-34.3, 1], yaw: [32, 40] }, 'mrt-Y-a/2': { home: [33.7, 1], yaw: [32, 40] }, 'mrt-Y-a/3': { home: [-22.8, 1], yaw: [-32, -40] }, 'mrt-Y-a/7': { home: [33.8, 1], yaw: [32, 40] }, 'mrt-Y-a/8': { home: [-5.7, 1], yaw: [-32, -40] }, 'mrt-Y-a/9': { home: [2.15, 1], yaw: [32, 40] }, 'mrt-BR-a/5': { home: [4.11, 1], yaw: [32, 40] }, 'mrt-BR-a/9': { home: [-6.2, 1], yaw: [-32, -40] }, 'mrt-BR-a/14': { home: [-13, 1], yaw: [32, 40] }, 'mrt-R-a/17': { home: [11.1, 1], yaw: [32, 40] }, 'mrt-R-a/20': { home: [52.12, 1], yaw: [32, 40] }, 'mrt-R-a/26': { home: [-16.78, 1], yaw: [32, 40] }, 'mrt-R_XBT-a/0': { home: [9.78, 1], yaw: [32, 40] }, 'mrt-BL-a/21': { home: [43.28, 1], yaw: [32, 40] }, 'sanying-LB-a/8': { home: [-.6, 1], yaw: [32, 40] } };
  // host9：從列車視角在下一站下車（手機，見 ride/seat.js 的 stage）。行駛途中由地圖那一頁在同一頁再載一次這支程式，seat9 是月台那一頁的網址參數；
  // 先在背後把同一個站間另備一份月台用的（twin），車停妥以後換過去，接下來就跟直接開月台頁一樣（enter）
  const host9 = window.seat9 ? window.core90.trip : null;
  const query = new URLSearchParams(window.seat9 || location.search), name = query.get('seat'), site = SITES[name] || /^[a-z]+$/.test(name || '') && { kind: /\/tra\//.test(location.pathname) ? 'tra' : 'metro', ...START[query.get('line') + '/' + query.get('stop')] };
  if (!site) return;

  const base = new URL('./', document.currentScript.src);
  const RAD = Math.PI / 180, STAND = 1.6, SIT = 1.28, CELL = .25, tall = () => innerWidth / innerHeight < .8;
  // 坐著時眼睛在椅面上方 80 公分，跟月台上坐著的人一樣高。轉頭以脖子為軸，眼睛在軸前面 NECK 公尺
  const NECK = .1, high = seat => seat.y + .8;
  // 坐著時視線略低，月台邊和軌道才會在畫面裡；站著看得平一點
  const gaze = sat => view.third ? -11 : sat ? (tall() ? -8 : -7 + (site.tilt || 0)) : -3;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = k => k * k * (3 - 2 * k);
  let folk = null; // 真人比例的人物，載入好以前先用車窗頁原本的乘客
  let T = null, trip = null, end = null, trains = null, gate = null, grid = null, seats = [], live = false, failed = null, last = 0;
  // up 是站廳（見 hall.mjs），walk 是人現在所在那一層能走的地方
  let up = null, walk = null, stop = null; // stop：沒有站廳的小站，月台上的驗票機
  let shown = false, told, refuse, dressed = null, rain = null, shade = null, plain = null, film = null, lightsOut = null, lit = null, glass = null, strip = null, bounds = null, cabin = null, kit0 = null, long9 = false, park = 0; // park：車停在離站點幾公尺（plans.mjs 的 parked）。bounds：月台比資料寫的短時，從哪裡到哪裡站得了人
  const ready = new Promise((ok, no) => { told = ok; refuse = no; });
  const me = { s: 0, j: 0, y: 0, lv: 0, ride: false, h: SIT, yaw: 0, pitch: 0, seat: null, path: null, turn: 0, lean: 0, step: 0, act: null, fov: 0, out: 0, turned: .6, who: 'w2', wear: null, tall: 1, pose: '', face: false };
  // 第三人稱與拍照。k 是鏡頭退出去的程度，d 是現在離人多遠，far 是想要的遠近，lens 是鏡頭倍率
  // fit 是換造型：面板蓋住畫面下方幾成，up 是畫面往上移多少，人才會整個露在面板上面
  const view = { third: false, photo: false, k: 0, d: 1, o: 0, veer: 0, calm: 1, far: 1, lens: 1, zoom: 1, fit: 0, up: 0 };
  const hold = { fwd: 0, side: 0, fast: false };
  const quick = () => view.third ? 3 : 4.2; // 快走最快幾公尺／秒；看得到人的時候慢一點，腳步才跟得上

  // ── 只留站台場景：不預載下一站間，也不讓本車的頭燈照進月台 ──
  // free：人要上車了，這一頁接著開（見 onward），從這時起照車包原本的方式備下一站間
  let prep = null, free = false, entered = !host9;
  // 這個站間是不是月台用的：會車、站房與候車的人照這裡決定放不放（換到下一站間以後都不是）
  const ours = t => host9 ? t !== host9 && t.id === host9.id && t.i === host9.i : !free || t === trip0;
  const claim = () => {
    if (host9) prep = window.prep90; window.seatTrip = ours;
    Object.defineProperty(window, 'prep90', { configurable: true, get: () => free || !entered && window.trip23?.seeking ? prep : () => new Promise(() => {}), set(f) { prep = f; } });
  };
  const css = document.createElement('style');
  css.textContent = 'html.seat90 body>*:not(canvas):not(#boot){opacity:0!important;pointer-events:none!important}html.seat90 #boot{background:#0c1b27}';
  const dress9 = () => { document.head.append(css); document.documentElement.classList.add('seat90'); };
  if (!host9) { claim(); dress9(); }

  // ── 先載 ──
  // 車包載入要好幾秒。後面一定會用到、又跟場景無關的檔案這時就一起抓，不要等前一個做完才抓下一個。抓不到沒關係，用到時會再抓一次
  const small = () => matchMedia('(pointer:coarse)').matches || innerWidth < 700, tool = u => import(new URL(u, document.baseURI)), part = u => import(new URL(u, base)), json = u => fetch(new URL('../../../../' + u, base)).then(r => r.json());
  const early = { names: json('i18n/stations.json'), rank: site.kind === 'tra' ? json('data/tra_station_class.json') : null, days: json('data/tw_daytype.json').catch(() => null), flow: part('../people/real/flow.mjs'), trtc: site.kind === 'metro' ? fetch(new URL('../people/real/trtc-flow.json', base)).then(r => r.json()).catch(() => null) : null,
    crowd: Promise.all([tool('three.js'), part('../people/real/crowd.mjs')]).then(([T, m]) => m.loadCrowd(T, small())) };
  for (const u of ['dress.mjs', 'hall.mjs', 'ads.mjs', 'trains.mjs', 'gate.mjs', 'signs.mjs', 'shade.mjs', 'bench.mjs', ...(site.scenic ? ['scenic.mjs'] : [])]) part(u).catch(() => {});
  for (const u of ['fleet/c137/sizes.mjs', 'fleet/c137/fleet.mjs', ...(site.kind === 'tra' ? ['trip/feed.mjs', 'fleet/meet-map.mjs', 'fleet/convoy.mjs', 'fleet/lanes.mjs'] : ['fleet/stock90.js'])]) tool(u).catch(() => {});
  for (const k in early) early[k]?.catch(() => { early[k] = null; });

  // ── 時刻：地圖每秒數次送來，中間自己補 ──
  let at = 0, from = 0, rate = 0, next = [];
  const now = (t = performance.now()) => at + (t - from) / 1000 * rate;
  function push(p) {
    const t = performance.now();
    at = p.at; from = t; rate = p.rate; next = p.next || [];
    trains?.push(p, t);
  }

  // ── 月台座標：s 沿線（從站中心起，順著本線方向）、j 離月台邊、h 離月台面 ──
  const spot = s => { const e = long9 ? clamp(s, -74, 74) : s, k = s - e, S = end.s + e, q = trip.at(S), a = trip.angle(S), c = Math.cos(a), n = Math.sin(a); return { x: q.x - n * k, y: q.y + (k && (q.y - trip.at(S - Math.sign(k)).y) * Math.abs(k)), z: q.z - c * k, c, n }; }; // long9：月台尾端有走道的站，站體在 74 公尺外是直的，人也照直的走
  function world(s, j, h, out) {
    const q = spot(s), x = end.side * (end.d + j);
    return out.set(q.x + x * q.c, q.y + end.h + h, q.z - x * q.n);
  }
  function locate(x, z, s = me.s) {
    let q;
    for (let i = 0; i < 6; i++) { q = spot(s); const ds = -(x - q.x) * q.n - (z - q.z) * q.c; s += ds; if (Math.abs(ds) < .01) break; }
    q = spot(s);
    return { s, j: ((x - q.x) * q.c - (z - q.z) * q.n) * end.side - end.d, y: q.y };
  }

  const seenUp = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
  // 月台真正的寬度：場景依旁邊的股道把月台收窄過，從鋪面的邊緣讀回來
  function edges(scene, reach, wide) {
    scene.updateMatrixWorld(true);
    const v = new T.Vector3(), mid = spot(0), row = [];
    scene.traverse(o => {
      if (o.name !== 'rail-paving' || !o.isMesh || !o.parent?.visible) return;
      const P = o.geometry.attributes.position;
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld);
        const g = -(v.x - mid.x) * mid.n - (v.z - mid.z) * mid.c; if (Math.abs(g) > reach + 12) continue;
        const q = locate(v.x, v.z, clamp(g, -reach, reach)); if (q.j > 0 && q.j < wide + 1) row.push([q.s, q.j]);
      }
    });
    if (!row.length) { // 兩股軌道夾著的高架月台，資料沒寫多寬：從上面往下量到哪裡還有地面
      const l = []; scene.traverse(o => { if (o.isMesh && o.name === 'platform' && seenUp(o)) l.push(o); }); if (hall || !l.length) return () => wide;
      const rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0); let n = wide; rc.far = 1.4;
      for (const s of [-.5, -.25, 0, .25, .5].map(k => k * reach)) { let j = .7; const on = j => { rc.set(world(s, j, 1.2, v), down); return rc.intersectObjects(l, false).some(h => Math.abs(h.distance - 1.2) < .1); }; if (!on(j)) continue; while (j < wide && on(j + .1)) j += .1; n = Math.min(n, j); }
      if (n > wide - .25) return () => wide;
      const m = new T.Matrix4(), none = new T.Matrix4().makeScale(0, 0, 0), c = new T.Vector3(); // 椅子跟著原本的寬度擺，會懸在軌道上，收起來
      for (const o of l) if (o.isInstancedMesh) { o.geometry.computeBoundingBox(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); o.geometry.boundingBox.getCenter(c).applyMatrix4(m.premultiply(o.matrixWorld)); const g = -(c.x - mid.x) * mid.n - (c.z - mid.z) * mid.c, q = locate(c.x, c.z, clamp(g, -reach, reach)), y = c.y - spot(q.s).y - end.h; if (Math.abs(g) < reach + 2 && q.j > n + .35 && q.j < wide + .6 && y > .04 && y < 1.4) { o.setMatrixAt(i, none); o.instanceMatrix.needsUpdate = true; } } }
      return () => n;
    }
    const far = Array.from({ length: Math.ceil(reach * 2) + 1 }, (_, i) => { let best = 0; for (const p of row) if (Math.abs(p[0] - i + reach) < 2.2) best = Math.max(best, p[1]); return best || wide; });
    const at = s => { const x = clamp(s + reach, 0, far.length - 1.001), i = Math.floor(x); return far[i] + ((far[i + 1] ?? far[i]) - far[i]) * (x - i); };
    at.ends = row.reduce((e, p) => [Math.min(e[0], p[0]), Math.max(e[1], p[0])], [1e9, -1e9]); return at; // 停車位置不在月台正中央的站，兩頭長度不一樣
  }
  // 隔一組把長椅（椅面、椅背、椅腳）繞月台中線轉半圈，讓人也能面向另一側坐
  // 地下站的島式月台：兩端從鋪面讀，對側每 6 公尺往下量一次，月台收窄的地方跟著收
  function slabWidth(scene, reach, wide) {
    const ends = edges(scene, reach, wide).ends || [-reach, reach], l = [], v = new T.Vector3(), rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0); rc.far = 1.6;
    scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && /platform-st6|rail-paving/.test(o.name) && seenUp(o)) l.push(o); });
    const on = (s, j) => { rc.set(world(s, j, 1.2, v), down); return rc.intersectObjects(l, false).some(h => Math.abs(h.distance - 1.2) < .12); }, row = [];
    for (let s = Math.max(ends[0], -reach) + 1; s < Math.min(ends[1], reach); s += 6) { let j = wide - .5; while (j > 2 && !on(s, j)) j -= .3; row.push([s, j > 2 ? j + .5 : wide]); }
    const width = s => { let w = wide, d = 1e9; for (const p of row) { const e = Math.abs(p[0] - s); if (e < 6.1) w = Math.min(w, p[1]); else if (e < d) d = e; } return w; }; width.ends = ends; return width;
  }
  function turnBenches(scene, reach, width, deck) {
    const m = new T.Matrix4(), v = new T.Vector3(), spin = new T.Matrix4(), size = new T.Vector3(), parts = [];
    scene.traverse(o => {
      if (!o.isInstancedMesh || o.name !== 'rail-frames' || !o.parent?.visible) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); v.setFromMatrixPosition(m);
        const q = locate(v.x, v.z, 0); if (Math.abs(q.s) > reach) continue;
        const y = v.y - deck(q.s), high = o.geometry.boundingBox.getSize(size).y * new T.Vector3().setFromMatrixColumn(m, 1).length();
        if (y > .02 && y < 1.1) parts.push({ o, i, s: q.s, j: q.j, y, high });
      }
    });
    const flat = parts.filter(p => p.high < .16 && p.y > .34 && p.y < .6).sort((a, b) => a.s - b.s), groups = [];
    for (const p of flat) { const g = groups.at(-1); if (g && p.s - g.at(-1).s < 1.5) g.push(p); else groups.push([p]); }
    const shift = (s, dj) => { const a = world(s, 0, 0, new T.Vector3()), b = world(s, dj, 0, new T.Vector3()).sub(a); return new T.Matrix4().makeTranslation(b.x, 0, b.z); };
    // 從起始座位那一張算起隔一張轉一張，不從月台尾端數：月台長度改了，轉到的還是同一張
    const off = g => Math.abs((g[0].s + g.at(-1).s) / 2 - (site.home?.[0] || 0)), first = groups.reduce((a, g, k) => off(g) < off(groups[a]) ? k : a, 0);
    groups.forEach((g, k) => {
      if ((k - first) % 2) return;
      const s = (g[0].s + g.at(-1).s) / 2, j = g[0].j, half = (g.at(-1).s - g[0].s) / 2 + .5, c = world(s, width(s) / 2, 0, new T.Vector3());
      spin.makeTranslation(c.x, c.y, c.z).multiply(new T.Matrix4().makeRotationY(Math.PI)).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z)).premultiply(shift(s, .3));
      for (const p of parts) {
        if (Math.abs(p.s - s) > half || Math.abs(p.j - j) > .42 || p.high > .75) continue;
        p.o.getMatrixAt(p.i, m); m.premultiply(p.o.matrixWorld).premultiply(spin).premultiply(p.o.matrixWorld.clone().invert());
        p.o.setMatrixAt(p.i, m); p.o.instanceMatrix.needsUpdate = true;
      }
    });
  }

  // ── 月台上能走的地方，以及可以坐的椅子 ──
  function survey(scene, own = {}) { // own：本站外觀自己帶的椅子、月台寬度與不能走的地方
    const reach = own.reach || end.cap - 1.2, wide = own.wide || end.w;
    const ns = Math.ceil(reach * 2 / CELL), nj = Math.ceil(wide / CELL), block = new Uint8Array(ns * nj), hard = new Uint8Array(ns * nj), bare = new Uint8Array(ns * nj), tower = [new Uint8Array(ns * nj).fill(255), new Uint8Array(ns * nj)]; // tower：每格高的東西從多高到多高，單位 2 公分
    const m = new T.Matrix4(), v = new T.Vector3(), tone = new T.Color(), parts = [], planks = [];
    const heights = Array.from({ length: Math.ceil(reach * 2) + 3 }, (_, i) => spot(i - reach - 1).y);
    const thin = own.slim ? new Uint8Array(ns * nj) : null, tight = new Uint8Array(ns); // thin：東西實際占到的格子；tight：放窄靠邊那一條的地方
    const width = own.width || edges(scene, reach, wide), rim = s => tight[Math.floor((s + reach) / CELL)] ? .45 : clamp(width(s) * .17, .45, .75), ends = bounds || width.ends ? bounds || [width.ends[0] + .7, width.ends[1] - .7] : [-reach, reach];
    const deck = s => heights[Math.round(clamp(s + reach + 1, 0, heights.length - 1))] + end.h;
    let grade = 0; // 2 長椅這類家具只記在 block，1 柱子與立牌另外記在 hard，0 牆和欄杆三張都記
    const mark = (s0, s1, j0, j1, pad = .24, tall9 = null) => {
      for (let a = Math.max(0, Math.floor((s0 - pad + reach) / CELL)); a <= Math.min(ns - 1, Math.floor((s1 + pad + reach) / CELL)); a++)
        for (let b = Math.max(0, Math.floor((j0 - pad) / CELL)); b <= Math.min(nj - 1, Math.floor((j1 + pad) / CELL)); b++) { const i = a * nj + b; if (tall9) { tower[0][i] = Math.min(tower[0][i], tall9[0]); tower[1][i] = Math.max(tower[1][i], tall9[1]); } else { block[i] = 1; if (grade < 2) hard[i] = 1; if (!grade) bare[i] = 1; } }
      if (thin && !tall9) for (let a = Math.max(0, Math.floor((s0 - .05 + reach) / CELL)); a <= Math.min(ns - 1, Math.floor((s1 + .05 + reach) / CELL)); a++) for (let b = Math.max(0, Math.floor((j0 - .05) / CELL)); b <= Math.min(nj - 1, Math.floor((j1 + .05) / CELL)); b++) thin[a * nj + b] = 1;
    };
    // 柱子、牌子這類跟人一樣高的東西，第三人稱的鏡頭要避開
    const loom = (s0, s1, j0, j1, y0, y1) => { if (y1 > 1.3 && y0 < 2.5 && s1 - s0 < 6 && j1 - j0 < 6) mark(s0, s1, j0, j1, .05, [y0, y1].map(y => Math.round(clamp(y * 50, 0, 255)))); };
    // 直線月台附近一次投影就夠；彎的地方以物件所在的里程為準
    const flat = p => locate(p.x, p.z, clamp(guess(p), -reach, reach));
    const mid = spot(0), guess = p => -(p.x - mid.x) * mid.n - (p.z - mid.z) * mid.c;
    const seen = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
    const kit = o => { if (seen(o) && !/^月台(候車示意|旅客135)$/.test(o.parent?.name)) for (let p = o; p && p !== scene; p = p.parent) if ((/platform|^rail-|station/i.test(p.name) || HALL.test(p.name)) && !/people|feet|floor|deck|paving|slab|name| sign$/i.test(o.name)) return true; return false; };
    if (site.both) turnBenches(scene, reach, width, deck);
    scene.traverse(o => {
      if (!o.isMesh || !o.geometry?.attributes.position || !kit(o)) return;
      const g = o.geometry, P = g.attributes.position;
      if (o.isInstancedMesh) {
        if (!g.boundingBox) g.computeBoundingBox();
        const { min, max } = g.boundingBox;
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
          v.setFromMatrixPosition(m);
          if (Math.abs(guess(v)) > reach + 6) continue;
          const c = flat(v);
          if (Math.abs(c.s) > reach + 2 || c.j < -1 || c.j > wide + 1) continue;
          let s0 = 1e9, s1 = -1e9, j0 = 1e9, j1 = -1e9, y0 = 1e9, y1 = -1e9;
          for (let k = 0; k < 8; k++) {
            v.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyMatrix4(m);
            const q = locate(v.x, v.z, c.s), y = v.y - deck(q.s);
            s0 = Math.min(s0, q.s); s1 = Math.max(s1, q.s); j0 = Math.min(j0, q.j); j1 = Math.max(j1, q.j); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
          }
          const w = [s1 - s0, j1 - j0, y1 - y0];
          if (o.instanceColor) o.getColorAt(i, tone); else tone.setRGB(1, 1, 1);
          if (w[0] > .3 && w[0] < 2.6 && w[1] > .3 && w[1] < .75 && w[2] < .2 && y1 > .34 && y1 < .62) parts.push({ seat: true, s: (s0 + s1) / 2, j: (j0 + j1) / 2, y: y1, w: w[0] });
          else if (w[0] > .3 && w[0] < 2.6 && w[1] < .2 && w[2] > .28 && w[2] < .7 && y1 > .6 && y1 < 1.15) parts.push({ s: (s0 + s1) / 2, j: (j0 + j1) / 2 });
          if (w[0] > 1.4 && w[0] < 2.8 && w[1] < .8 && w[2] < .5 && y1 > .4 && y1 < 1 && c.j < width(c.s) - .3) planks.push({ s: (s0 + s1) / 2, j: (j0 + j1) / 2, y: y1 });
          const part = w[0] < 3 && w[1] < 2.2 && j1 < width(c.s) - .5;
          if (y1 > .14 && y0 < 1.7 && w[2] > .03) { grade = part ? y1 < 1.3 ? 2 : 1 : 0; mark(s0, s1, j0, j1); grade = 0; }
          loom(s0, s1, j0, j1, y0, y1);
        }
        return;
      }
      const I = g.index, n = I ? I.count : P.count, p = [], at = k => { v.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); return v; };
      for (let k = 0; k < n; k += 3) {
        if (Math.abs(guess(at(k))) > reach + 3) continue;
        let s0 = 1e9, s1 = -1e9, j0 = 1e9, j1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let i = 0; i < 3; i++) { const q = flat(at(k + i)), y = v.y - deck(q.s); s0 = Math.min(s0, q.s); s1 = Math.max(s1, q.s); j0 = Math.min(j0, q.j); j1 = Math.max(j1, q.j); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        if (j1 < 0 || j0 > wide) continue; loom(s0, s1, j0, j1, y0, y1);
        if (y1 < .14 || y0 > 1.7 || s1 - s0 > 12 && !(own.rooms && j1 - j0 < .5 && y1 - y0 > 1)) continue;
        const w = [s1 - s0, j1 - j0, y1 - y0], c = [(s0 + s1) / 2, (j0 + j1) / 2]; // 整座月台做成一塊的，座面與椅背從三角形認
        if (w[0] > .4 && w[0] < .7 && y0 > .2) {
          const seat = w[1] > .28 && w[1] < .55 && w[2] < .04 && y1 > .435 && y1 < .62, back = w[1] < .15 && w[2] > .3 && w[2] < .7 && y1 > .7 && y1 < 1.15;
          if ((seat || back) && !parts.some(q => !!q.seat === seat && Math.abs(q.s - c[0]) < .2 && Math.abs(q.j - c[1]) < .1)) parts.push({ seat, s: c[0], j: c[1], y: y1, w: w[0] });
        }
        grade = w[0] < 3 && w[1] < 2.2 && j1 < width(c[0]) - .5 ? 1 : 0; mark(s0, s1, j0, j1); grade = 0;
      }
    });
    for (const b of own.block || []) mark(...b);
    if (own.rooms) { // 月台中間的機房、梯間是實心的：從月台邊走不到的格子都不算
      const seen9 = new Uint8Array(ns * nj), todo = []; for (let a = 0; a < ns; a++) { const i = a * nj + Math.floor(.9 / CELL); if (!block[i]) { seen9[i] = 1; todo.push(i); } }
      while (todo.length) { const i = todo.pop(), a = Math.floor(i / nj), b = i % nj; for (const [x, y] of [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]]) if (x >= 0 && x < ns && y >= 0 && y < nj && !block[x * nj + y] && !seen9[x * nj + y]) { seen9[x * nj + y] = 1; todo.push(x * nj + y); } }
      for (let i = 0; i < block.length; i++) if (!seen9[i]) block[i] = hard[i] = bare[i] = 1;
    }
    // 林鐵的木條長椅：三片座板、兩片背板，一張坐三個人
    const wood = []; for (const a of planks) if (a.y < .6 && !wood.some(q => Math.abs(q.at - a.s) < .5 && Math.abs(q.j - a.j) < .7)) {
      const of = low => planks.filter(q => q.y < .6 === low && Math.abs(q.s - a.s) < .4 && Math.abs(q.j - a.j) < .7), sit = of(true), back = of(false), mean = l => l.reduce((x, q) => x + q.j, 0) / l.length; if (sit.length < 2 || !back.length) continue;
      for (const d of [-.53, 0, .53]) wood.push({ at: a.s, s: a.s + d, j: mean(sit), y: a.y, w: .5, way: Math.sign(mean(back) - mean(sit)) });
    }
    // 椅背在哪一側，人就面向另一側
    const all = (own.seats || [...wood, ...parts.filter(p => p.seat && !wood.some(q => Math.abs(q.s - p.s) < .8 && Math.abs(q.j - p.j) < .6))].map(p => { if (p.way) return p;
      const back = parts.filter(b => !b.seat && Math.abs(b.s - p.s) < .35 && Math.abs(b.j - p.j) < .45).sort((a, b) => Math.abs(a.s - p.s) - Math.abs(b.s - p.s))[0];
      return { s: p.s, j: p.j, y: p.y, w: p.w, way: back ? Math.sign(back.j - p.j) || 1 : 0 };
    })).filter(p => p.way && p.j > .4 && p.j < width(p.s) - .4 && p.s > ends[0] && p.s < ends[1] && Math.abs(p.s) < reach);
    const free = (s, j) => {
      const a = Math.floor((s + reach) / CELL), b = Math.floor(j / CELL);
      return s > ends[0] && s < ends[1] && j >= rim(s) && j <= width(s) - rim(s) && a >= 0 && a < ns && b >= 0 && b < nj && !block[a * nj + b];
    };
    // 每張椅子前面要有站得住的地方
    for (const p of all) for (const d of [.62, .85, 1.1]) if (free(p.s, p.j - p.way * d)) { p.front = p.j - p.way * d; break; }
    const high = (s, j, h) => { const a = Math.floor((s + reach) / CELL), b = Math.floor(j / CELL); return a >= 0 && a < ns && b >= 0 && b < nj && h * 50 > tower[0][a * nj + b] - 8 && h * 50 < tower[1][a * nj + b] + 8; };
    const list = all.filter(p => p.front != null);
    // 要開樓梯口的地方：把碰到的長椅、柱子整件找出來讓開，回傳每件占的範圍
    const evict = (s0, s1, j0, j1) => {
      const todo = [], seen9 = new Set(), out = [], at = (s, j) => [Math.floor((s + reach) / CELL), Math.floor(j / CELL)], [a0, b0] = at(s0, j0), [a1, b1] = at(s1, j1), solid = k => block[k] && !bare[k] && !seen9.has(k);
      for (let a = Math.max(0, a0); a <= Math.min(ns - 1, a1); a++) for (let b = Math.max(0, b0); b <= Math.min(nj - 1, b1); b++) { const k = a * nj + b; if (!solid(k)) continue;
        const box = [a, a, b, b]; todo.push(k); seen9.add(k);
        while (todo.length) { const i = todo.pop(), x = Math.floor(i / nj), y = i % nj; box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], y); box[3] = Math.max(box[3], y); block[i] = hard[i] = 0; for (const [u, w] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]]) if (u >= 0 && u < ns && w >= 0 && w < nj && solid(u * nj + w)) { seen9.add(u * nj + w); todo.push(u * nj + w); } }
        out.push([box[0] * CELL - reach, (box[1] + 1) * CELL - reach, box[2] * CELL, (box[3] + 1) * CELL]); }
      for (let k = list.length; k--;) if (out.some(o => list[k].s > o[0] && list[k].s < o[1] && list[k].j > o[2] && list[k].j < o[3])) list.splice(k, 1);
      return out;
    };
    // 窄月台的電梯、柱子旁邊，照平常的間隔算不出路，月台就斷成幾段：只在斷掉的站，把靠月台邊那一條放窄到側身走得過去
    const slim = () => {
      if (!thin) return; const mid = i => free((Math.floor(i / nj) + .5) * CELL - reach, (i % nj + .5) * CELL), seen = new Uint8Array(ns * nj); let parts9 = 0;
      for (let k = 0; k < seen.length; k++) if (!seen[k] && mid(k)) { const q = [k]; seen[k] = 1; for (const i of q) { const a = Math.floor(i / nj), b = i % nj; for (const [x, y] of [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]]) { const n = x * nj + y; if (x >= 0 && x < ns && y >= 0 && y < nj && !seen[n] && mid(n)) { seen[n] = 1; q.push(n); } } } if (q.length > 40) parts9++; }
      if (parts9 < 2) return;
      const lane = (a, near) => { const w = width((a + .5) * CELL - reach), L = []; for (let b = 0; b < nj; b++) { const j = (b + .5) * CELL, d = near ? j : w - j; if (d >= .45 && d <= 1.25) L.push(a * nj + b); } return near ? L : L.reverse(); };
      for (const near of [true, false]) { const shut = Array.from({ length: ns }, (_, a) => !lane(a, near).some(mid)); for (let a = 0; a < ns; a++) if ([-2, -1, 0, 1, 2].some(d => shut[a + d])) { tight[a] = 2; for (const i of lane(a, near)) { if (thin[i]) break; block[i] = hard[i] = bare[i] = 0; } } }
    };
    // 上下兩座月台的站：另一座月台的格子從這一份抄過去，之後各記各的
    const copy = () => { const b9 = Uint8Array.from(block), t9 = tower.map(x => Uint8Array.from(x)), at = (s, j) => { const a = Math.floor((s + reach) / CELL), b = Math.floor(j / CELL); return a >= 0 && a < ns && b >= 0 && b < nj ? a * nj + b : -1; };
      return { reach, ends, width, rim, ns, nj, block: b9, hard: b9, bare: b9, list: [], free: (s, j) => { const i = at(s, j); return i >= 0 && s > ends[0] && s < ends[1] && j >= rim(s) && j <= width(s) - rim(s) && !b9[i]; }, high: (s, j, h) => { const i = at(s, j); return i >= 0 && h * 50 > t9[0][i] - 8 && h * 50 < t9[1][i] + 8; },
        mark(s0, s1, j0, j1, pad = .24, tall9 = null) { for (let a = Math.max(0, Math.floor((s0 - pad + reach) / CELL)); a <= Math.min(ns - 1, Math.floor((s1 + pad + reach) / CELL)); a++) for (let b = Math.max(0, Math.floor((j0 - pad) / CELL)); b <= Math.min(nj - 1, Math.floor((j1 + pad) / CELL)); b++) { const i = a * nj + b; if (tall9) { t9[0][i] = Math.min(t9[0][i], tall9[0]); t9[1][i] = Math.max(t9[1][i], tall9[1]); } else b9[i] = 1; } } }; };
    return { reach, ends, width, rim, ns, nj, block, hard, bare, free, high, mark, evict, list, copy, slim };
  }
  // 兩點之間能不能直走
  const clear = (a, b, G = walk) => { const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / .12); for (let i = 1; i <= n; i++) if (!G.free(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  function nearest(s, j, G = walk) {
    s = clamp(s, -G.reach + .3, G.reach - .3); j = clamp(j, (G.lo || 0) + G.rim(s), G.width(s) - G.rim(s));
    if (G.free(s, j)) return [s, j];
    for (let r = CELL; r < 4; r += CELL) for (let a = 0; a < 24; a++) { const x = s + r * Math.cos(a * 15 * RAD), y = j + r * Math.sin(a * 15 * RAD); if (G.free(x, y)) return [x, y]; }
    return null;
  }
  function route(a, b, G = walk) {
    if (clear(a, b, G)) return [b];
    const { ns, nj, reach, free, lo = 0 } = G, key = p => Math.floor((p[0] + reach) / CELL) * nj + Math.floor((p[1] - lo) / CELL), mid = k => [(Math.floor(k / nj) + .5) * CELL - reach, (k % nj + .5) * CELL + lo];
    const start = key(b), goal = key(a), came = new Int32Array(ns * nj).fill(-1), line = [start]; if (!(start in came && goal in came)) return null; came[start] = start; // 起點或終點在月台外面就不找，不然繞不出來
    for (let i = 0; i < line.length && came[goal] < 0; i++) {
      const k = line[i], x = Math.floor(k / nj), y = k % nj;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const X = x + u, Y = y + v, n = X * nj + Y;
        if (X < 0 || X >= ns || Y < 0 || Y >= nj || came[n] >= 0 || n !== goal && !free(...mid(n))) continue;
        came[n] = k; line.push(n);
      }
    }
    if (came[goal] < 0) return null;
    const raw = [a]; for (let k = came[goal]; k !== start; k = came[k]) raw.push(mid(k)); raw.push(b);
    const out = []; let i = 0;
    while (i < raw.length - 1) { let n = raw.length - 1; while (n > i + 1 && !clear(raw[i], raw[n], G)) n--; out.push(raw[n]); i = n; }
    return out;
  }

  // ── 動作 ──
  // 面向本線為 0，往右轉為正。沿著 s 增加的方向在右手邊還是左手邊，看月台在本線哪一側
  const heading = (ds, dj) => Math.atan2(ds * end.side, -dj) / RAD;
  const wrap = a => ((a % 360) + 540) % 360 - 180;
  const facing = seat => seat.way > 0 ? 0 : 180;
  function place(seat) { Object.assign(me, { s: seat.s, j: seat.j, h: high(seat), seat, path: null, act: null, yaw: facing(seat), pitch: gaze(true), turn: 0, lean: 1 }); }
  // 第 lv 層：0 月台，1 站廳；中間還有一層的站，1 是中間、2 是大廳
  // 月台旁邊接側廳的站（up.nodes）：月台、側廳、另一座月台各是一個節點，樓梯與門洞是節點之間的通道
  const hall9 = lv => up.nodes?.[lv].hall || lv < 1 && up.under || up.tier?.[lv - 1] || up, deck9 = lv => lv && up.nodes ? up.nodes[lv].grid : lv < 0 ? up.deck : lv ? hall9(lv).grid : grid, y9 = lv => up?.nodes ? up.nodes[lv].y : lv < 0 ? up.under.base : lv ? (hall9(lv).base || 0) + hall9(lv).floor : 0, roof = () => up.tier?.length || 1;
  const decks9 = () => { const had = new Set([grid]), out = []; if (up) for (const lv of up.nodes ? up.nodes.map((_, i) => i) : [...up.under ? [-1] : [], ...Array.from({ length: roof() }, (_, i) => i + 1)]) { const g = deck9(lv); if (g?.list && !had.has(g)) { had.add(g); out.push([lv, g]); } } return out; }; // 月台以外的每一層
  const flights = lv => !up ? [] : up.nodes ? up.edges.flatMap(k => k.lo === lv && k.has(true) ? [[k, true, k.hi]] : k.hi === lv && k.has(false) ? [[k, false, k.lo]] : []) : [...lv < roof() ? hall9(lv + 1).links.filter(k => !k.two && k.has(true)).map(k => [k, true, lv + 1]) : [], ...lv + 2 <= roof() ? hall9(lv + 2).links.filter(k => k.two && k.has(true)).map(k => [k, true, lv + 2]) : [], ...lv - 2 >= (up.under ? -1 : 0) ? hall9(lv).links.filter(k => k.two && k.has(false)).map(k => [k, false, lv - 2]) : [], ...lv > 0 || !lv && up.under ? hall9(lv).links.filter(k => !k.two && k.has(false)).map(k => [k, false, lv - 1]) : []];
  function go(s, j, seat = null, lv = me.lv) {
    if (!grid || me.ride) return false;
    const far = lv === me.lv ? walk : deck9(lv), target = seat ? [seat.s, seat.front] : nearest(s, j, far); if (!target) return false;
    me.still = false;
    const begin = me.seat ? [me.seat.s, me.seat.front] : [me.s, me.j], from = walk.free(...begin) ? begin : nearest(...begin) || begin;
    const path = lv === me.lv ? route(from, target) : change(from, target, me.lv, lv); if (!path) return false;
    if (me.seat) { path.unshift(begin); rise(); } else if (me.act?.seat) me.act = { from: me.h, to: STAND, t: 0, span: view.third ? 1.2 : .7 }; // 坐到一半改去別的地方
    me.path = path; me.goal = seat; me.free = 0; return true;
  }
  // 換一層：挑走起來最近的那座手扶梯
  const way9 = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { s: (b[0] - a[0]) / l, j: (b[1] - a[1]) / l }; }; // 樓梯、手扶梯往哪個方向
  const far9 = l => l.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0);
  // 從 p 出發，不換層走得到的格子
  const pool = (G, p) => { const { ns, nj, reach, lo = 0 } = G, S = new Uint8Array(ns * nj), at = v => Math.floor((v[0] + reach) / CELL) * nj + Math.floor((v[1] - lo) / CELL), q = [at(p)]; S[q[0]] = 1; for (const c of q) { const x = Math.floor(c / nj), y = c % nj; for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = X * nj + Y; if (X < 0 || X >= ns || Y < 0 || Y >= nj || S[k] || !G.free((X + .5) * CELL - reach, (Y + .5) * CELL + lo)) continue; S[k] = 1; q.push(k); } } return v => S[at(v)] === 1; };
  function change(from, to, lv, end9) {
    if (lv === end9) return route(from, to, deck9(lv)); const all = [], G = deck9(lv), rise9 = end9 > lv, near = up.nodes && pool(G, from);
    for (const [k, rising, next] of flights(lv)) { if (up.nodes ? up.hops(next, end9) >= up.hops(lv, end9) : rising !== rise9 || (rising ? next > end9 : next < end9)) continue; const p = nearest(...(rising ? k.foot(true, true) : k.head(false, true)), G), q = nearest(...(rising ? k.head(true, true) : k.foot(false, true)), deck9(next)); if (!p || !q) continue; const l = Math.abs(from[0] - p[0]) + Math.abs(to[0] - q[0]) + Math.abs(from[1] - p[1]) * .3 + (near && !near(p) ? 1e4 : 0) /* 隔著牆、走不過去的門排最後，免得把旁邊走得到的門一起略過 */; all.push([l, k, p, q, rising, next]); }
    all.sort((a, b) => a[0] - b[0]); const dead = []; for (const [, k, p, q, rising, next] of all) { if (dead.length > 7) break; if (dead.some(d => k.door && d.door && d.hi === k.hi && Math.abs(d.s - k.s) < 2.5)) continue; const a = route(from, p, G), b = a && change(q, to, next, end9); if (a && b) return [...a, ...k.path(rising, true), q, ...b]; dead.push(k); } return null; // 走不通就換下一座
  }
  // 往第 n 層走，從現在的位置走得到那一層的哪些格子（閘門外、被牆隔開的區塊不算）
  const reach9 = n => {
    const seen = new Map(), cell = (G, p) => Math.floor((p[0] + G.reach) / CELL) * G.nj + Math.floor((p[1] - (G.lo || 0)) / CELL), L = [me.seat ? [me.lv, me.seat.s, me.seat.front] : [me.lv, me.s, me.j]], in9 = (G, S, p) => { const c = p && cell(G, p); return !!p && !!S && [0, 1, -1, G.nj, -G.nj].some(d => S[c + d]); };
    for (const [lv, s, j] of L) {
      const G = deck9(lv), { ns, nj, reach, lo = 0 } = G, p = nearest(s, j, G), S = seen.get(lv) || new Uint8Array(ns * nj); seen.set(lv, S); if (!p || S[cell(G, p)]) continue;
      const q = [cell(G, p)]; S[q[0]] = 1;
      for (const c of q) { const x = Math.floor(c / nj), y = c % nj; for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) { const k = X * nj + Y; if (X < 0 || X >= ns || Y < 0 || Y >= nj || S[k] || !G.free((X + .5) * CELL - reach, (Y + .5) * CELL + lo)) continue; S[k] = 1; q.push(k); } }
      for (const [k, rising, next] of flights(lv)) if ((up.nodes ? up.hops(next, n) < up.hops(lv, n) : rising === n > lv && (rising ? next <= n : next >= n)) && in9(G, S, nearest(...(rising ? k.foot(true) : k.head(false)), G))) L.push([next, ...(rising ? k.head(true) : k.foot(false))]);
    }
    return (s, j) => in9(deck9(n), seen.get(n), nearest(s, j, deck9(n)));
  };
  // 去大廳：走到從這裡到得了的視點；視點都在閘門外就走到閘門口內側。最上面那層整層在閘門外的站，去有閘門的那一層
  const lobby = at => {
    const near = n => up.hops(me.lv, n) - (n === up.main ? .5 : 0), gated = up.nodes ? up.nodes.map((q, n) => q.hall?.ways?.length ? n : 0).filter(Boolean).sort((a, b) => near(a) - near(b)) : []; // 兩側各有一座大廳的站，去離自己近的那座
    for (const n of up.nodes ? [...gated, up.main] : Array.from({ length: roof() }, (_, i) => roof() - i)) {
      if (n === me.lv) return true; const H = hall9(n), ok = reach9(n), near9 = l => l.sort((a, b) => Math.abs(a[0] - at) - Math.abs(b[0] - at)), V = H.view.map(v => [v.s, v.j]);
      const p = [...up.nodes ? V : near9(V), ...near9((H.ways || []).map(g => g.thru ? g.thru(-3) : g.v ? [g.g, g.j - g.d * 3] : [g.g - g.d * 3, g.j]))].find(p => ok(...p)); if (p && go(...p, null, n)) return true;
    }
    return up.nodes ? toGate() : false;
  };
  // 閘門在站房裡、要先過地下道或邊門的站，視點和閘門口都不在走得到的那一塊：走到離閘門（沒有閘門就是出口）最近、走得到的地方
  const toGate = () => {
    const all = up.nodes.map((q, n) => ({ n, H: q.hall })).filter(q => q.H), pick = f => all.flatMap(({ n, H }) => f(H).map(p => [n, ...p])), gates = pick(H => (H.ways || []).map(g => [g.g, g.j])), ends9 = gates.length ? gates : pick(H => (H.outs || []).map(e => e.at)), goal = ends9.length ? ends9 : pick(H => H.view.map(v => [v.s, v.j])); let best = null;
    for (const { n } of all) {
      const G = deck9(n), ok = reach9(n), lo = G.lo || 0; for (let a = 0; a < G.ns; a += 2) for (let b = 0; b < G.nj; b += 2) { const s = (a + .5) * CELL - G.reach, j = (b + .5) * CELL + lo; if (!G.free(s, j) || !ok(s, j)) continue; for (const [m, x, y] of goal) { const d = Math.hypot(s - x, j - y) + up.hops(n, m) * 12; if (!best || d < best.d) best = { d, n, s, j }; } }
    }
    return !!best && (best.n === me.lv && Math.hypot(best.s - me.s, best.j - me.j) < 1.5 || go(best.s, best.j, null, best.n));
  };
  const level = (lv, at = me.s, exact = false, by9 = null) => { /* by9：點的是哪一座梯，它另一頭的位置 */ if (!up || !live) return false; if (lv === me.lv && !me.ride) return true; if (lv === 1 && !exact && up.real) return lobby(at); if (up.nodes) { const n = exact ? lv : lv ? up.main : 0, v = n === up.main && !exact ? hall9(n).view[0] : null, k = up.edges.filter(k => k.lo === n || k.hi === n).map(k => k.lo === n ? k.foot(true) : k.head(true)).sort((a, b) => Math.abs(a[0] - at) - Math.abs(b[0] - at)); return n === me.lv || (v ? go(v.s, v.j, null, n) : k.filter((p, i) => !k.slice(0, i).some(q => Math.abs(q[0] - p[0]) < 2.5)).slice(0, 8).some(p => go(...p, null, n))); } if (lv === 1 && up.tier && !exact) lv = true; if (lv < 0) return !!up.under && go(at, up.under.jc, null, -1); if (me.lv < 0 && !lv) { const l = up.under.links.filter(l => l.has(true)).map(l => l.head(true)), h = l.reduce((a, b) => Math.abs(b[0] - at) < Math.abs(a[0] - at) ? b : a); return go(h[0], h[1], null, 0); } const by = (l, f) => l.reduce((a, b) => Math.abs(f(b) - at) < Math.abs(f(a) - at) ? b : a); // 照實際平面蓋的站：走最近的那一座
    if (up.tier && lv) { const n = lv === true ? roof() : lv, G = deck9(n), a9 = by9 && nearest(...by9, G), v = a9 && [...hall9(n).view].sort((a, b) => Math.abs(a.s - at) - Math.abs(b.s - at)).find(v => { const b = nearest(v.s, v.j, G); return b && route(a9, b, G); }) /* 同一層被閘門隔成好幾塊：挑這座梯走得到的那一塊 */ || by(hall9(n).view, v => v.s); return n === me.lv || go(v.s, v.j, null, n); } if (up.real) { const k = lv ? by(up.view, v => v.s) : by(up.links.filter(l => l.has(false)), l => l.head(false)[0]), f = lv ? 0 : k.foot(false); return lv ? go(k.s, k.j, null, 1) : go(...(nearest(f[0] - k.dir * 1.6, f[1], grid) || f), null, 0); }
    const k = up.view[0]; return lv ? go(k.s, k.j, null, 1) : go(...(nearest(up.links[0].s - up.links[0].dir * 6, 1.3, grid) || [0, 1.3]), null, 0); };
  const base9 = (s, j, h, out) => (me.lv ? up.world : world)(s, j, h + me.y, out);
  // 沒有指定位置的站：從離停車的地方近的椅子裡，挑眼前沒有柱子、牌子擋著的一張，順便決定先往左還是往右看
  function best(near) {
    const turn = tall() ? 40 : 32; const all = [];
    near.slice(0, 48).forEach((seat, n) => {
      // 轉頭時會佔滿畫面的柱子（三公尺內，越近扣越多）：有別張椅子就不坐這裡
      let post = 0; for (const d of [-105, -80, -55, -30, 0, 30, 55, 80, 105]) { const a = (facing(seat) + d) * RAD; for (let x = .5; x < 3.2; x += .15) { const s = seat.s + Math.sin(a) * end.side * x, j = seat.j - Math.cos(a) * x; if (j < 0 || j > grid.width(s)) break; if (grid.high(s, j, high(seat))) { post += 1.2 - x / 3; break; } } }
      for (const yaw of [-turn, turn]) {
      let sum = -post * (tall() ? .2 : .28);
      for (const d of tall() ? [-14, -7, 0, 7, 14] : [-32, -20, -10, 0, 10, 20, 32]) {
        const a = (facing(seat) + yaw + d) * RAD, ds = Math.sin(a) * end.side, dj = -Math.cos(a); let x = .4;
        for (; x < 14; x += .2) { const s = seat.s + ds * x, j = seat.j + dj * x; if (j < 0 || j > grid.width(s)) { x = 14; break; } if (grid.high(s, j, high(seat)) || grid.high(s, j, high(seat) - .5)) break; }
        sum += Math.min(x, 14) / 14;
      }
      const score = sum / (tall() ? 5 : 7) - Math.abs(seat.s - park) * .008 - (seat.way > 0 ? 0 : .3) - n * .0005 + (yaw < 0 ? .01 : 0);
      all.push([seat, yaw, score]);
    } });
    // 上面的格子只認得場景本來的東西；本站自己蓋的電梯（玻璃也算）、梯側牆、柱子要真的量一次視線，畫面裡 4 公尺內有東西就換下一張
    all.sort((a, b) => b[2] - a[2]); const l = [], add = m => { if (m.isMesh && !m.isSkinnedMesh) l.push(m); }, rc = new T.Raycaster(), o = new T.Vector3(), v = new T.Vector3(), scene = window.lean90.scene, FAR = 4; scene.updateMatrixWorld(); scene.traverseVisible(add); rc.far = FAR;
    const see = (seat, yaw) => { const a = (facing(seat) + yaw) * RAD; world(seat.s, seat.j, high(seat), o); world(seat.s + Math.sin(a) * end.side, seat.j - Math.cos(a), high(seat), v).sub(o).normalize(); rc.set(o, v); return rc.intersectObjects(l, false)[0]?.distance ?? FAR; };
    const t9 = performance.now(); let far = null; const tried = new Map();
    for (const q of all) { const n9 = tried.get(q[0]) || 0; if (n9 > 1) continue; if (!n9 && (tried.size > 11 || far && performance.now() - t9 > 400)) break; tried.set(q[0], n9 + 1); let n = 0, lo = FAR; for (const d of tall() ? [0, -12, 12] : [0, -14, 14, -28, 28]) { const x = see(q[0], q[1] + d); n += x; lo = Math.min(lo, x); } if (lo > FAR - .1) return q; n += lo * 3; if (!far || n > far[1]) far = [q, n]; }
    return far?.[0];
  }
  function rise() { me.act = { from: me.h, to: STAND, t: 0, span: view.third ? 1.2 : .7 }; me.seat = null; }
  function sit(seat) {
    const shut = p => { for (let x = .5; x < 2.6; x += .15) if (walk.high(p.s, p.j - p.way * x, high(p))) return 9; return 0; }; // 眼前就是柱子或牆的椅子，除非別張都很遠才坐
    seat ||= walk.list.filter(p => p !== me.seat && !p.by).map(p => [Math.hypot(p.s - me.s, p.j - me.j), p]).sort((a, b) => a[0] - b[0]).slice(0, 8).map(([d, p]) => [d + shut(p), p]).sort((a, b) => a[0] - b[0])[0]?.[1];
    return seat ? go(0, 0, seat) : false;
  }
  function stand() { if (!me.seat) return; const p = me.seat; rise(); me.path = [[p.s, p.front]]; me.goal = null; me.free = 0; }
  // ── 上車：停妥開著門、走得到的車。rides 是地圖端說可以搭的那幾班 ──
  let rides = null;
  const near9 = c => Math.abs(c.lat) < 1, beside = c => !c.apart && (near9(c) || Math.abs(c.lat * end.side - 2 * end.d - grid.width(clamp(me.s, -grid.reach, grid.reach))) < 1.6); // 本線這一側，或同一座月台的另一側；apart 是樓上或樓下那一層
  const berths = () => live && !me.aboard ? (trains?.list || []).filter(c => c.open > .5 && c.v < .1 && rides?.has(c.key) && beside(c)) : [];
  const doorsOf = c => ((trains.pass || trains.doorsAt).call(trains, c.key) || []).filter(s => Math.abs(s) < grid.reach - .3);
  // at：想從哪裡上車，預設離人最近的車門
  function board(key, at = me.seat?.s ?? me.s) {
    const c = !me.lv && !me.ride && berths().find(c => c.key === key); if (!c) return false;
    const far = !near9(c), out = far ? 1 : -1; if (view.third) third(false); // 上車時鏡頭回到眼睛的位置，才接得上車廂裡的畫面
    const deep = clamp(end.d - (trains.half?.(key) ?? 1.42) - .16, -.12, .1); // 停在車門面前面一點。高鐵車身幾乎貼著月台邊，再往前就鑽進車體模型裡，只看得到暗的背面
    for (const s of doorsOf(c).sort((a, b) => Math.abs(a - at) - Math.abs(b - at)).slice(0, 6)) {
      const edge = far ? grid.width(s) : 0, j = edge - out * (grid.rim(s) + .02), p = nearest(s, j, grid);
      if (!p || Math.abs(p[0] - s) > .7 || Math.abs(p[1] - j) > 1 || !go(...p)) continue;
      me.path.push([s, edge - out * .15], Object.assign([s, edge + out * deep], { board: key })); me.door = { s, j: edge, out }; return { s, j: p[1], board: key };
    }
    return false;
  }
  // 列車比月台長的站，頭尾幾扇門開在月台外面：門外站得了人的才算
  const lands = (g, s, far) => [1, 1.5, 2.1].some(d => g.free(s, far ? g.width(s) - d : d));
  // 門外七公尺內是一整面牆（樓梯側面、隔間、側式月台的背牆）時，往哪邊走幾步才看得遠。椅子和人不算；柱子正好擋著就往旁邊挪一點
  function aside9(s, on, a) {
    const l = [], add = m => { if (m.isMesh && !m.isSkinnedMesh) l.push(m); }, rc = new T.Raycaster(), o = new T.Vector3(), d = new T.Vector3(); let best = null;
    window.lean90.scene.traverseVisible(add); window.lean90.scene.getObjectByName('站廳')?.traverse(add); // 樓梯側面屬於站廳，沒看到的時候是藏著的
    const see = (s0, j0, s1, j1, h, far) => { world(s0, j0, h, o); world(s1, j1, h, d).sub(o).normalize(); rc.far = far; rc.set(o, d); return rc.intersectObjects(l, false)[0]?.distance ?? far; };
    if ([-1.6, 0, 1.6].filter(k => see(s, on(1.5), s + k, on(6), 2.1, 6) < 6).length < 2) return [];
    for (const w of [-1, 1]) for (const x of [0, -.6, .6, 1.2]) {
      const j = a[1] + x, p = [a[0] + w * 1.1, j], q = [a[0] + w * 2.8, j]; if (!clear(a, p, grid) || !clear(p, q, grid)) continue;
      const n = see(q[0], j, q[0] + w, j, 1.7, 45) - Math.abs(x) * 3 - (w * s > 0 ? 2 : 0); if (!best || n > best.n) best = { n, p, q };
    }
    return best && best.n > 6 ? [best.p, best.q] : [];
  }
  // ── 下車：從那班車離 s 最近的車門走出來，再往前走幾步 ──
  function alight(key, s0 = 0) {
    const c = (trains?.list || []).find(c => c.key === key), far = c ? !near9(c) : false, out = far ? 1 : -1, all = c && beside(c) ? doorsOf(c) : [], fit = all.filter(s => lands(grid, s, far)), l = fit.length ? fit : all;
    const s = l.length ? l.reduce((a, b) => Math.abs(b - s0) < Math.abs(a - s0) ? b : a) : clamp(s0, 2 - grid.reach, grid.reach - 2), edge = far ? grid.width(s) : 0, on = x => edge - out * x;
    Object.assign(me, { s, j: on(.05), h: STAND, y: 0, lv: 0, ride: false, seat: null, act: null, goal: null, aboard: null, still: false, turn: 0, lean: 0, pitch: -3, free: 0, yaw: heading(0, -out), speed: 1.1, pace: 1.1 }); walk = grid;
    const rim = grid.rim(s) + .02, p = nearest(s, on(Math.min(1.9, grid.width(s) / 2)), grid), q = nearest(s, on(rim), grid); me.path = [[s, on(rim)], ...(q && p && Math.abs(q[0] - s) < .7 ? route(q, p, grid) || [p] : p ? [p] : [])];
    if (p) me.path.push(...aside9(s, on, me.path.at(-1))); // 走出來正對著牆，就順著月台轉過去
    return !!l.length;
  }
  // 視線先碰到開著門的車身還是先碰到地板
  function hull(o, d) {
    const l = me.lv ? [] : berths(); if (!l.length) return null;
    for (let x = .5; x < 45; x += .3) {
      const q = locate(o.x + d.x * x, o.z + d.z * x), h = o.y + d.y * x - q.y - end.h; if (h < .02 || h > 2.9) return null;
      for (const c of l) if (q.s > c.a && q.s < c.b && (near9(c) ? q.j < -.1 : q.j > grid.width(clamp(q.s, -grid.reach, grid.reach)) + .1)) return { key: c.key, s: q.s };
    }
    return null;
  }

  // 走到椅子前面：轉身、坐下
  function settle(seat) { me.turned = view.third ? .28 : .6; me.act = { from: STAND, to: high(seat), t: 0, span: view.third ? 2.4 : 1.1, seat, s: me.s, j: me.j, yaw: me.yaw + me.turn }; me.turn = 0; }

  function move(dt) {
    me.flow = 0; if (me.aboard || me.held) { me.pace = 0; return; } // held：人還在車廂裡，正要走出來（見 cabin.mjs）
    if (me.act) {
      const a = me.act, out = view.third; a.t = Math.min(1, a.t + dt / a.span);
      const k = ease(a.t);
      if (a.seat) {
        const turn = ease(clamp(a.t / .6)), down = ease(clamp((a.t - (out ? .32 : .45)) / (out ? .45 : .55)));
        if (!out) me.yaw = a.yaw + wrap(facing(a.seat) - a.yaw) * turn; // 第三人稱時鏡頭不跟著轉，只有人轉
        me.h = STAND + (a.to - STAND) * down;
        me.s = a.s + (a.seat.s - a.s) * k; me.j = a.j + (a.seat.j - a.j) * down; me.lean = down; if (performance.now() - me.free > 1500) me.pitch += (gaze(true) - me.pitch) * (1 - Math.exp(-dt / .7));
      } else { me.h = a.from + (a.to - a.from) * k; me.lean = Math.min(me.lean, 1 - k); if (performance.now() - me.free > 1500) me.pitch += (gaze(false) - me.pitch) * (1 - Math.exp(-dt / .7)); }
      if (a.t >= 1) { if (a.seat) { me.seat = a.seat; if (!out) me.yaw = facing(a.seat); else if (!(me.free > view.tilt) || performance.now() - me.free > 4000) watch(); } me.act = null; }
      if (a.seat || a.t < (out ? .94 : .45)) return;
    }
    let ds = 0, dj = 0, v = 0;
    const into = me.path?.at(-1)?.board && (me.j < 1.1 || me.j > grid.width(me.s) - 1.1); // 已經走到車門口就讓他走進去
    if ((hold.fwd || hold.side) && !me.ride && !into) {
      if (me.seat) { stand(); return; }
      if (me.path && !me.act && !me.ride) me.path = null;
      const a = (me.yaw + me.turn) * RAD, L = Math.hypot(hold.fwd, hold.side), f = hold.fwd / L, r = hold.side / L;
      ds = end.side * (Math.sin(a) * f + Math.cos(a) * r); dj = -(Math.cos(a) * f - Math.sin(a) * r); v = me.speed = Math.min(hold.fast ? quick() : 2.2, (me.speed || .6) + dt * 7);
      const [s, j] = folk ? folk.pass(ds, dj, v * dt, dt, 9, false) : [me.s + ds * v * dt, me.j + dj * v * dt];
      if (!me.lv && !me.act && Math.abs(dj) > .55 && (dj < 0 ? me.j - grid.rim(me.s) : grid.width(me.s) - grid.rim(me.s) - me.j) < .35) { // 朝著開著的車門走就是上車
        const c = berths().find(c => near9(c) === dj < 0); if (c && doorsOf(c).some(s => Math.abs(s - me.s) < .8) && board(c.key)) return;
      }
      const f9 = up && !me.act && flights(me.lv).find(([k, rising]) => { const p = rising ? k.foot(true) : k.head(false), [x, y] = k.into?.(rising) || [rising ? k.dir : -k.dir, 0], a = me.s - p[0], b = me.j - p[1]; return ds * x + dj * y > .55 && Math.abs(a * x + b * y) < .5 && Math.abs(a * y - b * x) < Math.max(.6, k.half * .4); });
      if (f9) { const [k, rising, next] = f9; me.path = [...k.path(rising, true), nearest(...(rising ? k.head(true, true) : k.foot(false, true)), deck9(next))]; me.goal = null; } // 走到手扶梯口就搭上去
      else if (clear([me.s, me.j], [s, j])) { me.s = s; me.j = j; } else if (clear([me.s, me.j], [s, me.j])) me.s = s; else if (clear([me.s, me.j], [me.s, j])) me.j = j; else v = 0;
    } else if (me.path) {
      let left = me.path.at(-1).board ? 1.2 : 0, p = [me.s, me.j]; for (const q of me.path) { left += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; }
      v = Math.min(clamp(1.8 + left * .2, 2, quick()), .6 + left * 2.2, me.speed = Math.min(quick(), (me.speed || .6) + dt * 7)); // 越遠走越快
      me.ride = !!me.path[0].ride && (me.path[0].hold || me.path[0].y !== me.y); if (me.ride) { v = me.speed = me.path[0].walk ? 1.4 : hold.fwd > 0 ? 3 : 1.9; } // 手扶梯上邊搭邊走
      if (me.path[0].ride && folk) { me.flow = way9([me.s, me.j], me.path.findLast(q => q.ride)); v = Math.min(v, Math.max(0, (folk.ahead(me, me.flow) - .5) * 4)); } // 前面有人站著、又窄得過不去，就跟在後面；踏上去之前也先等他走遠
      let go = v * dt;
      while (me.path.length && go > 0) {
        let q = me.path[0], d = Math.hypot(q[0] - me.s, q[1] - me.j);
        if (folk && !me.ride && q.y == null && !q.ride && !q.board && walk.free(q[0], q[1])) { // 平地上照路線走，碰到人就繞開
          const n = me.path[1], last = !n || n.ride || n.board; if (!n && !me.goal && d < 1.6) { const p = folk.aside(q); if (p !== q) { me.path[0] = q = p; d = Math.hypot(q[0] - me.s, q[1] - me.j); } }
          if (d > go && (last ? d < .7 && (n || me.goal) && folk.taken(q) : d < .35 && clear([me.s, me.j], n))) { me.path.shift(); continue; }
          if (d > go) { ds = (q[0] - me.s) / d; dj = (q[1] - me.j) / d; [me.s, me.j] = folk.pass(ds, dj, go, dt, d); go = 0; if ((me.look9 = (me.look9 || 0) - dt) < 0 && !clear([me.s, me.j], q)) { me.look9 = .5; const r = walk.free(me.s, me.j) && route([me.s, me.j], q); if (r) me.path.splice(0, 1, ...r); } break; }
        }
        if (d <= go) { me.s = q[0]; me.j = q[1]; go -= d; if (q.y != null) me.y = q.y; if (q.lv != null) step9(q.lv); if (q.board) me.aboard = q.board; me.path.shift(); continue; }
        ds = (q[0] - me.s) / d; dj = (q[1] - me.j) / d; if (folk && q.ride && !me.ride) { [me.s, me.j] = folk.pass(ds, dj, go, dt, d, false, true); break; } me.s += ds * go; me.j += dj * go; if (q.y != null) me.y += (q.y - me.y) * go / d; go = 0;
      }
      // 往前走的時候看著要去的方向，自己轉頭看別處就不搶
      if ((ds || dj) && performance.now() - me.free > 2500) {
        const g = me.path?.at(-1)?.board && me.door, to = g && Math.hypot(g.s - me.s, g.j - me.j) < 6 ? heading(g.s - me.s, g.j + g.out * 1.2 - me.j) : heading(ds, dj); // 快到車門就一直看著門裡，繞開人的那幾步不跟著轉
        const d = wrap(to - me.yaw - me.turn); me.yaw += d * (1 - Math.exp(-dt / (view.third ? me.near ? .3 : .7 : .35))); // 下樓時低頭看階梯、上樓時抬頭看樓梯口，不然眼前都是樓梯口的牆
        const q = me.ride && !view.third && me.path?.[0], up9 = q && q.y != null ? (q.y - me.y) / Math.max(.4, Math.hypot(q[0] - me.s, q[1] - me.j)) : 0, tilt = gaze(false) + (up9 < -.1 ? -19 : up9 > .1 ? 11 : 0);
        me.pitch += (tilt - me.pitch) * (1 - Math.exp(-dt / (tilt === gaze(false) ? 1.2 : .8)));
      }
      if (!me.path.length) { me.path = null; me.ride = false; const g = me.goal; me.goal = null; if (g?.by) sit(); else if (g) settle(g); } // 走到時被別人先坐了，就換旁邊的空位
    }
    if (!v) me.speed = 0;
    me.pace = (me.pace || 0) + (v - (me.pace || 0)) * (1 - Math.exp(-dt / .18)); me.step += Math.min(v, 1.35 + (v - 1.35) * .35) * dt; // 走得快時步伐變大，不是腳步變密
  }

  function step9(lv) { me.lv = lv; me.y = y9(lv); walk = deck9(lv); me.world = lv ? up.world : null; }
  // 直接到：剩下的路不走了。畫面由地圖端先暗下來
  const crossing = () => !!me.path?.some(q => q.lv != null);
  function arrive() {
    const l = me.path; if (!l?.length) return false; if (l.at(-1).board) { const [s, j] = l.at(-1); Object.assign(me, { s, j, aboard: l.at(-1).board, path: null, goal: null }); return true; } const seat = me.goal?.by ? null : me.goal, q = folk && !seat && !crossing() ? folk.aside(l.at(-1)) : l.at(-1), end9 = l.findLast(x => x.lv != null), p = end9 || [me.s, me.j]; // 換樓層時朝著從手扶梯走出來的方向，同一層就朝著走過去的方向
    step9(end9 ? end9.lv : me.lv); Object.assign(me, { s: q[0], j: q[1], h: STAND, lean: 0, act: null, path: null, goal: null, ride: false, speed: 0, pace: 0, turn: 0 });
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > .3) me.yaw = heading(q[0] - p[0], q[1] - p[1]);
    if (seat) { place(seat); if (view.third) me.yaw += vantage(me.yaw); }
    return true;
  }

  // ── 鏡頭 ──
  function aim(cam, dt) {
    const t = performance.now() / 1000, still = 1 - clamp(me.pace || 0), bob = clamp((me.pace || 0) / 1.3);
    const yaw = (me.yaw + me.turn + still * .35 * Math.sin(t * .31) + bob * .3 * Math.sin(me.step * 4.2)) * RAD;
    const pitch = (me.pitch + still * .18 * Math.sin(t * .47 + 1)) * RAD;
    const q = me.lv ? up.spot(me.s) : spot(me.s), side = end.side, tx = -side * q.c, tz = side * q.n, rx = -tz, rz = tx, c = Math.cos(yaw), n = Math.sin(yaw);
    me.tall += ((me.who[0] === 'k' && !me.path?.at(-1)?.board ? .78 : 1) - me.tall) * (1 - Math.exp(-dt / .3)); // 選小孩時眼睛比較低；走進車門前回到大人的高度，才接得上車廂裡的畫面
    base9(me.s, me.j, me.h * me.tall + (1 - me.out) * bob * .018 * Math.sin(me.step * 8.4) + still * .004 * Math.sin(t * 1.3), cam.position);
    const f = [tx * c + rx * n, tz * c + rz * n], neck = (NECK + .36 * (1 - me.tall)) * me.lean; cam.position.x += f[0] * neck; cam.position.z += f[1] * neck; // 小孩坐得比較前面
    if (performance.now() - view.tilt < 1400 * view.calm && !(me.free > view.tilt)) { const k = 1 - Math.exp(-dt / (.28 * view.calm)); me.pitch += (gaze(!!me.seat) - me.pitch) * k; me.yaw += view.veer * k; view.veer *= 1 - k; } // 剛切換視角，低頭或抬頭的角度慢慢換過去
    view.k = clamp(view.k + (view.third ? dt : -dt) / .7); me.out = ease(view.k); if (me.out > 0) behind(cam.position, me.yaw + me.turn, me.pitch, dt); me.near = view.third && view.k >= 1 && view.d < (me.near ? .95 : .8); // 退不開時貼在頭後面，人就先不畫
    me.at ||= new T.Vector3();
    me.at.set(cam.position.x + f[0] * Math.cos(pitch), cam.position.y + Math.sin(pitch), cam.position.z + f[1] * Math.cos(pitch));
    cam.up.set(0, 1, 0); cam.lookAt(me.at);
    const ratio = innerWidth / innerHeight, want = ratio < .8 ? 72 : ratio < 1.25 ? 64 : ratio < 1.6 ? 60 : 56;
    view.zoom += (view.lens - view.zoom) * (1 - Math.exp(-dt / .1));
    cam.fov = me.fov = 2 * Math.atan(Math.tan(want * (1 - .1 * me.out) * RAD / 2) / view.zoom) / RAD;
    const m9 = 1 / (2 * Math.tan(cam.fov * RAD / 2) * Math.max(1, view.d)), want9 = view.fit ? .5 - Math.max(.34 * m9 + .03, (1 - view.fit) / 2 - .56 * m9) : 0; // m9：人那個距離的一公尺佔畫面幾成。讓全身在面板上方置中，放不下就先顧頭
    view.up += (want9 * me.out - view.up) * (1 - Math.exp(-dt / .2)); if (view.fit || Math.abs(view.up) > .002) cam.setViewOffset(innerWidth, innerHeight, 0, view.up * innerHeight, innerWidth, innerHeight); else if (cam.view?.enabled) { view.up = 0; cam.clearViewOffset(); }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  // 第三人稱：從人的肩膀高度往後退，遇到柱子、牌子、屋頂就停在前面，不穿過去；火車快來的那一側不退到軌道上
  const spin = {};
  function shut(s, j, h) {
    if (h < .3 || h > 2.6) return true;
    if (me.ride) return up.slab(s, j, h + me.y); if (me.lv) return j < walk.lo + .3 || j > walk.width(s) - .3 || walk.high(s, j, h);
    const w = grid.width(clamp(s, -grid.reach, grid.reach)), over = site.kind === 'metro' ? -.35 : 3; if (j < -over || j > w + (site.wall ? -.2 : over)) return true; // wall：月台背後就是岩壁
    for (const c of trains?.list || []) if (Math.abs(c.lat * end.side - end.d - j) < 2 && s > c.a - 4 - c.v * 1.8 && s < c.b + 4 + c.v * 1.8) return true;
    return grid.high(s, j, h);
  }
  // 沿著 yaw 往後退、往右讓 o 公尺，最遠能退多少：鏡頭不能在柱子、牌子、列車裡，跟人之間也不能被擋住
  function room(yaw, pitch, o, most) {
    const y = yaw * RAD, p = pitch * RAD, ds = Math.sin(y) * end.side, dj = -Math.cos(y), rs = Math.cos(y) * end.side, rj = Math.sin(y), c = Math.cos(p), n = Math.sin(p), h0 = me.h * me.tall - .12;
    const on = d => { const x = o * Math.min(1, d); return [me.s - ds * c * d + rs * x, me.j - dj * c * d + rj * x, h0 - n * d]; };
    const hidden = q => { const l = Math.hypot(q[0] - me.s, q[1] - me.j); let hit = 0; for (let x = .15; x < l; x += .12) if (!me.ride && walk.high(me.s + (q[0] - me.s) * x / l, me.j + (q[1] - me.j) * x / l, h0 + (q[2] - h0) * x / l) && ++hit > 1) return true; return false; };
    let d = .4; for (let x = .5; x <= most + .01; x += .1) if (!shut(...on(x + .12)) && !hidden(on(x))) d = x; else if (me.ride) break;
    return { d, on };
  }
  const most = () => me.ride ? 2.1 : (me.seat ? 2.9 : 3.3) * (tall() ? 1.15 : 1) * view.far, side = () => tall() ? .12 : .42;
  function behind(at, yaw, pitch, dt) {
    const far = most(), off = side(); let best = null;
    // 背後剛好有柱子時，鏡頭先往旁邊讓，讓不開才靠近
    const more = tall() ? .2 : .55; // 直式畫面窄，讓太多人會被切掉
    for (const o of me.ride ? [0] : [off, -off, off + more, -off - more]) { // 手扶梯上跟在正後面，往旁邊讓會卡進扶手
      const r = room(yaw, pitch, o, far), score = r.d - (o === off ? 0 : .5) - (Math.sign(o) === Math.sign(view.o) ? 0 : .3); if (!best || score > best[0]) best = [score, o, r.d]; if (o === off && r.d > far - .3) break; }
    view.o += (best[1] - view.o) * (1 - Math.exp(-dt / (me.ride ? .15 : .35))); const d = Math.min(best[2], room(yaw, pitch, view.o, far).d + .4);
    view.d += (d - view.d) * (1 - Math.exp(-dt / (d < view.d ? .12 : .5)));
    at.lerp(base9(...room(yaw, pitch, view.o, 0).on(view.d), spin.v ||= new T.Vector3()), me.out);
  }
  // 切到第三人稱時，正後方被牌子擋住就從旁邊看。legs：小腿也不能被長椅擋住
  function vantage(y0 = me.yaw + me.turn, tries = [0, 32, -32, 50, -50, 70, -70, 95, -95, 120, -120], legs = false) {
    const far = most(); let best = null;
    for (const a of tries) {
      const r = room(y0 + a, -11, side(), far), [s, j] = r.on(far), l = Math.hypot(s - me.s, j - me.j) || 1;
      const by = (folk?.list || []).filter(p => { const k = ((p.s - me.s) * (s - me.s) + (p.j - me.j) * (j - me.j)) / l; return !p.inside && k > .2 && k < l + .5 && Math.abs((p.s - me.s) * (j - me.j) - (p.j - me.j) * (s - me.s)) / l < .55; }).length;
      const low = legs && !me.ride && (walk.list || []).some(q => { const k = ((q.s - me.s) * (s - me.s) + (q.j - me.j) * (j - me.j)) / l; return k > .2 && k < l && .35 + (r.on(r.d)[2] - .35) * k / l < .95 && Math.abs((q.s - me.s) * (j - me.j) - (q.j - me.j) * (s - me.s)) / l < .5; });
      const cost = (far - r.d) * 3 + by * 2 + (low ? 3 : 0) + Math.abs(a) / 90; if (!best || cost < best[0]) best = [cost, a];
    }
    return best[1];
  }
  function third(on = !view.third) {
    if (on === view.third) return on; view.third = on; if (!view.k) { view.d = .4; view.o = side(); } view.tilt = performance.now(); view.calm = 1;
    if (on) view.veer = vantage(); else if (me.seat) view.veer = wrap(facing(me.seat) - me.yaw - me.turn); return on;
  }
  // 坐好之後鏡頭還對著月台後面的話，慢慢繞回看得到軌道的一邊
  function watch() { const y0 = facing(me.seat), off = wrap(me.yaw + me.turn - y0); if (Math.abs(off) > 75) { view.veer = wrap(y0 + vantage(y0) - me.yaw - me.turn); view.tilt = performance.now(); view.calm = 3; } }
  // 看鏡頭：站著時人轉過來，坐著時改成鏡頭繞到前面
  function face(on = !me.face) {
    me.face = on; if (!on || !me.seat || !view.third) return on;
    const y0 = facing(me.seat) + 180; if (Math.abs(wrap(me.yaw + me.turn - y0)) > 65) { view.veer = wrap(y0 + vantage(y0, [25, -25, 0, 45, -45, 60, -60]) - me.yaw - me.turn); view.tilt = performance.now(); view.calm = 1; }
    return on;
  }
  // 換造型：退到看得到全身、人轉過來面對鏡頭，cover 是面板蓋住畫面下方幾成；給 0 就回到原本的視角
  function fit(cover) {
    const open = cover && !view.fit; me.fitting = !!cover; if (open) { view.was = { third: view.third, face: me.face, far: view.far, lens: view.lens, yaw: me.yaw + me.turn, pitch: me.pitch, s: me.s, j: me.j }; view.lens = 1; third(true); face(true); }
    if (cover) { const f = 2 * Math.tan((tall() ? 72 : innerWidth / innerHeight < 1.25 ? 64 : innerWidth / innerHeight < 1.6 ? 60 : 56) * .9 * RAD / 2); view.far = 1; view.far = clamp(2.2 / ((1 - cover) * f) / most(), .7, 1.5); view.fit = cover;
      if (open && !me.seat) { view.veer = vantage(undefined, [0, 32, -32, 50, -50, 70, -70, 95, -95, 120, -120, 150, -150, 180], true); view.tilt = performance.now(); view.calm = 1; } return; }
    if (!view.fit) return; const w = view.was; view.fit = 0; view.far = w.far; view.lens = w.lens; me.face = w.face; if (view.third !== w.third) third(w.third);
    if (Math.hypot(me.s - w.s, me.j - w.j) < .5) { view.veer = wrap(w.yaw - me.yaw - me.turn); view.tilt = performance.now(); view.calm = 1; }
  }
  // 兩指或滾輪：拍照時是鏡頭倍率，第三人稱時是人與鏡頭的距離
  function zoom(f) { if (view.photo) view.lens = clamp(view.lens * f, 1, 5); else if (view.third) view.far = clamp(view.far / f, .5, 1.7); }
  function photo(on) { view.photo = on; view.lens = 1; if (!on) { me.pose = ''; me.face = false; } }
  // 拍照的那幾格用較高的解析度畫，畫完立刻交給 paint，再還原
  let snap = null;
  async function shoot(paint) {
    const key = 'devicePixelRatio', was = Object.getOwnPropertyDescriptor(window, key), size = () => dispatchEvent(new Event('resize')), next = () => new Promise(ok => requestAnimationFrame(ok)), r = window.lean90.renderer, set = r.setSize;
    let level; try { level = parent.RideQuality?.level(); } catch {}
    const want = { light: 0, smooth: 13e5 }[level] ?? 21e5; // 畫質已經降到最低的手機照原本大小拍
    if (want) { Object.defineProperty(window, key, { configurable: true, get: () => 3 }); r.setSize = function (w, h, css) { const k = clamp(Math.sqrt(want / (w * h)), 1, 2.1); return set.call(this, Math.round(w * k), Math.round(h * k), css); }; }
    size();
    try { await next(); await next(); await new Promise((ok, no) => { const t = setTimeout(() => no(Error('拍照逾時')), 6000); snap = c => { clearTimeout(t); try { paint(c); ok(); } catch (e) { no(e); } }; }); }
    finally { snap = null; r.setSize = set; if (was) Object.defineProperty(window, key, was); else delete window[key]; size(); }
  }
  // 拖曳轉頭：手指下的東西跟著手指走，放開後帶一點餘勢
  const low = () => me.seat || view.third ? -58 : Math.min(-38, me.pitch), top = () => view.third ? 24 : 42; // 坐著可以低頭看到自己的腿
  const swing = { x: 0, y: 0, t: 0, go: false };
  function look(dx, dy) {
    if (!live) return;
    const k = me.fov / innerHeight * (1 + .5 * me.out), t = performance.now(), d = Math.max(8, t - swing.t), f = Math.min(1, d / 60); me.free = swing.t = t;
    const x = -dx * k, y = dy * k; me.yaw += x; me.pitch = clamp(me.pitch + y, low(), top());
    swing.x += (x / d * 1000 - swing.x) * f; swing.y += (y / d * 1000 - swing.y) * f;
  }
  function fling(go) { swing.go = go && performance.now() - swing.t < 60; if (!swing.go) swing.x = swing.y = 0; } // 按下時停住，放開時若手還在動就順著滑一小段
  function drift(dt) {
    if (!swing.go) return; if (Math.abs(swing.x) + Math.abs(swing.y) < .4) { fling(false); return; }
    me.yaw += swing.x * dt; me.pitch = clamp(me.pitch + swing.y * dt, low(), top());
    const k = Math.exp(-dt / .15); swing.x *= k; swing.y *= k;
  }
  // 視線先碰到手扶梯還是先碰到地板
  function dip(o, d) {
    for (let x = .5; x < 40; x += .25) {
      const q = up.locate(o.x + d.x * x, o.z + d.z * x), h = o.y + d.y * x - q.y; // 離月台面多高
      for (const [k, rising, next] of flights(me.lv)) { const r = k.raw || k, z = k.spin ? k.spin(q) : q, a = (r.v ? z.j - r.j : z.s - r.s) * r.dir; if (Math.abs(r.v ? z.s - r.s : z.j - r.j) < k.half && k.hit(a, h - (up.nodes ? k.base : hall9(Math.max(me.lv, next)).base || 0), rising ? 0 : 1)) return { k, next, rising }; }
      if (h < y9(me.lv) || h > (me.lv ? y9(me.lv) + 3.2 : 3.4)) return null;
    } return null;
  }
  // 在手扶梯上點要去的那一層：搭完再接著走過去，人不會跳。點原來那一層、點手扶梯都不理
  function onward(o, d, x, y) {
    const l = me.path, i = l?.findLastIndex(q => q.lv != null) ?? -1; if (i < 0) return false;
    const lv = l[i].lv, G = deck9(lv), W = lv ? up.world : world, h9 = y9(lv), from = l[i + 1] || l[i], p = new T.Vector3(), L = up.locate, base = W(from[0], from[1], h9, p).y, k = (base - o.y) / d.y; if (o.y < base + .2) return false;
    for (let x9 = .4; x9 < 14; x9 += .2) { const q = L(o.x + d.x * x9, o.z + d.z * x9), h = o.y + d.y * x9 - q.y; if (flights(me.lv).some(([k, rising, next]) => { const r = k.raw || k, z = k.spin ? k.spin(q) : q; return Math.abs(r.v ? z.s - r.s : z.j - r.j) < k.half && k.hit((r.v ? z.j - r.j : z.s - r.s) * r.dir, h + 1.2 - (up.nodes ? k.base : hall9(Math.max(me.lv, next)).base || 0), rising ? 0 : 1); })) return false; } // 點到的是梯級
    let seat = null, near = 1; for (const s of G.list) { if (s.by) continue; const far = W(s.s, s.j, h9 + .5, p).distanceTo(o), reach = clamp(.5 / far * innerHeight / (2 * Math.tan(me.fov * RAD / 2)), 11, 26); p.project(window.lean90.camera); if (p.z > 1) continue; const r = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y) / reach; if (r < near) { near = r; seat = s; } }
    const was = y9(me.lv), k0 = (base - h9 + was - o.y) / d.y, q0 = k0 > 0 && L(o.x + d.x * k0, o.z + d.z * k0); if (q0 && (k <= 0 || k0 < k) && up.slab?.(q0.s, q0.j, was)) return false; // 視線先碰到原來那一層的地板
    if (!seat && !(k > 0 && k < 45)) return false; const q = seat || (lv ? up.locate : locate)(o.x + d.x * k, o.z + d.z * k), to = seat ? [seat.s, seat.front] : q.j > (G.lo || 0) - .2 && q.j < G.width(clamp(q.s, -G.reach, G.reach)) + .2 && Math.abs(q.s) < G.reach && nearest(q.s, q.j, G), b = to && route([from[0], from[1]], to, G); if (!b) return false;
    me.path = [...l.slice(0, i + 2), ...b]; me.goal = seat; return { s: to[0], j: to[1], later: true };
  }
  // 點月台走過去，點椅子坐下。點到別的地方回 false
  function tap(x, y) {
    if (!live || !grid) return false;
    const cam = window.lean90.camera, d = new T.Vector3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(cam).sub(cam.position).normalize();
    // 椅子從看得到的椅面判斷，坐著的那張不算
    let best = null, near = 1;
    const p = new T.Vector3(), same = { later: true }; if (me.ride) return onward(cam.position, d, x, y);
    // 走過去的路上再點，就改往新的地方走，不跳過去；點到正要去的椅子、車或樓梯就照走
    const to = (s, j) => go(s, j) && { s, j };
    for (const s of walk.list) {
      if (s === me.seat || s.by) continue; // 有人坐的不算
      const far = base9(s.s, s.j, .5, p).distanceTo(cam.position), reach = clamp(.5 / far * innerHeight / (2 * Math.tan(me.fov * RAD / 2)), 11, 26); p.project(cam); // 遠的椅子看起來小，可點的範圍跟著縮，才點得到旁邊的地面
      if (p.z > 1) continue;
      const r = Math.hypot((p.x + 1) / 2 * innerWidth - x, (1 - p.y) / 2 * innerHeight - y) / reach;
      if (r < near) { near = r; best = s; }
    }
    if (best) return me.path && best === me.goal ? same : go(0, 0, best) && { s: best.s, j: best.j, seat: true };
    if (crossing() && dip(cam.position, d)) return same;
    const car = hull(cam.position, d); if (car) return me.path?.at(-1)?.board === car.key ? same : board(car.key, car.s);
    const well = up && dip(cam.position, d); if (well) return level(well.next, well.k.s, true, well.rising ? well.k.head(true) : well.k.foot(false)) && { s: well.k.s, j: well.k.j, up: well.rising !== !!up.below };
    if (d.y > -.02) return false;
    if (up?.nodes) { const y = y9(me.lv), k = (up.world(me.s, me.j, y, p).y - cam.position.y) / d.y, q = up.locate(cam.position.x + d.x * k, cam.position.z + d.z * k); for (const [, , n] of flights(me.lv)) if (Math.abs(y9(n) - y) < .1 && !walk.free(q.s, q.j) && deck9(n).free(q.s, q.j)) return go(q.s, q.j, null, n) && { s: q.s, j: q.j }; } // 隔著門洞點隔壁的地板
    if (me.lv) { const k = (up.world(me.s, me.j, y9(me.lv), p).y - cam.position.y) / d.y, q = up.locate(cam.position.x + d.x * k, cam.position.z + d.z * k); return Math.abs(q.s) < walk.reach && q.j > walk.lo - .2 && q.j < walk.width() + .2 && to(q.s, q.j); }
    let y0 = spot(me.s).y + end.h, hit;
    for (let i = 0; i < 4; i++) { const k = (y0 - cam.position.y) / d.y; hit = locate(cam.position.x + d.x * k, cam.position.z + d.z * k); y0 = hit.y + end.h; }
    if (hit.j < -1.5 || hit.j > grid.width(clamp(hit.s, -grid.reach, grid.reach)) + 1.5 || Math.abs(hit.s) > Math.max(end.cap, grid.reach)) return false;
    return to(hit.s, hit.j);
  }

  // ── 月台上的人：平時候車，列車停妥後上下車 ──
  // 下一站間的乘客照列車視角原本的方式來（was 是車窗視角包過的那一份，左窗、右窗靠它）
  let crowd = null; const was9 = Object.getOwnPropertyDescriptor(window, 'RailCrowd135');
  if (host9) { // 車包早就載好了：只有月台用的那一份換成這裡的
    const own = window.RailCrowd135, kit = Object.getPrototypeOf(own);
    crowd = Object.create(own, { install: { value: (...a) => ours(a[1]) ? people(kit, a) : own.install(...a) } });
    Object.defineProperty(window, 'RailCrowd135', { configurable: true, enumerable: true, writable: true, value: crowd });
    window.seatCast = function cast(...a) { window.seatCast = null; try { return !free && a[3] !== 'st6' ? nobody(kit, a) : kit.elevatedCast(...a); } finally { window.seatCast = cast; } }; // 先拿掉自己：kit 也可能是車窗視角包過的那一層，會再問回來
  } else Object.defineProperty(window, 'RailCrowd135', { configurable: true, enumerable: true, get: () => crowd,
    set(kit) { if (kit === crowd) return; was9?.set?.(kit); const own = was9?.get?.() || kit; crowd = Object.create(kit, { install: { value: (...a) => { if (!free) return people(kit, a); window.berth90?.(a[1]); return own.install(...a); } }, elevatedCast: { value: (...a) => free || a[3] === 'st6' ? kit.elevatedCast(...a) : nobody(kit, a) } }); } });
  // 車站模型裡原本固定站著的候車人換成一個看不見的點：這裡的人由 people/real/crowd.mjs 負責
  let blank = null;
  function nobody(kit, a) {
    const T = a[0], g = new T.BufferGeometry(); if (!blank) { const p = kit.elevatedCast(...a); blank = Object.entries(p.geometry.attributes).map(([k, v]) => [k, v.array.constructor, v.itemSize, v.normalized]); p.geometry.dispose(); }
    for (const [k, A, n, z] of blank) g.setAttribute(k, new T.BufferAttribute(new A(n * 3), n, z)); g.setIndex([0, 1, 2]); return { geometry: g, pose() {} };
  }
  function people(kit, args) {
    kit0 = [kit, args];
    const own = args[1], e = own.style.to;
    let put = false, reads = 0, stop = null, draw = null, show = 0, train = null, far = null;
    // 走進車門才消失：每格第一次讀月台邊是排位置用的，之後是判斷人還在不在月台上。車停在另一側時，整組人換到那一側的月台邊
    const edge = Object.create(e, { side: { get: () => far ? -e.side : e.side }, d: { get: () => { const d = far ? far.d : e.d; return reads++ ? d - .78 : d; } } });
    const style = Object.create(own.style, { to: { value: edge } });
    const place = Object.create(own, { style: { value: style }, crowd135: { value: null, writable: true },
      at: { value: s => { const p = own.at(s); if (!far) return p; const a = own.angle(s); return { ...p, x: p.x + far.lat * Math.cos(a), y: p.y, z: p.z - far.lat * Math.sin(a) }; } },
      clock: { value: t => { const c = own.clock(t); return t >= own.duration && stop != null ? { ...c, s: stop } : c; } } });
    const lay = () => { reads = 0; draw = kit.install(args[0], place, ...args.slice(2)); };
    if (!host9) kit.seats135([]); // 乘客程式等車廂座椅擺好才動；這裡沒有車廂，直接告訴它可以開始
    lay();
    // 接下來哪一班車的乘客要出現：先看你面對的那一側；車已經快到或還停著就不換
    const pick = clock => {
      const list = next.filter(n => n.stop && n.dep > clock - 40), held = list.find(n => n.key === train); if (held && held.arr - clock < 40) return held;
      const face = Math.cos(me.yaw * Math.PI / 180) > 0; return list.find(n => n.own === face && n.arr - clock < 900) || list[0] || null;
    };
    let was = performance.now();
    return st => {
      cabin?.turn(false);
      if (ride9) return along9(st);
      if (!draw) return;
      if (folk) { if (!put) { put = true; reads = 1; draw({ ...st, t: own.duration, s: own.clock(own.duration).s + 400, view: 'front', rear90: false }); } return; }
      const t = performance.now(), dt = Math.min(.1, (t - was) / 1000), clock = now(t), run = own.duration; was = t;
      const coming = live ? pick(clock) : null;
      if ((coming?.key ?? null) !== train) {
        if (show > 0) show = Math.max(0, show - dt / 1.2);
        else {
          // 另一側的車還沒出現在附近時，先不排人
          const s0 = clamp(me.s, 14 - end.cap, end.cap - 14), lat = coming && !coming.own ? trains?.latOf?.(coming) : 0;
          if (!coming) train = null;
          else if (lat != null) { train = coming.key; far = lat ? { lat, d: Math.abs(lat) - end.d - grid.width(s0) } : null; stop = trains?.stopFor?.(coming, s0) ?? stop; lay(); }
        }
      } else show = clamp(show + (coming && coming.arr - clock < 900 ? dt : -dt) / 1.6);
      if (!coming || train == null || show <= 0) { reads = 1; draw({ ...st, t: run, s: own.clock(run).s + 400, view: 'front', rear90: false }); return; }
      const u = clock - coming.arr, q = ((u + 14) % 56 + 56) % 56, C = u >= -14 ? run + u : run - 14 - Math.abs(q - 28); // 還早就在原地等
      reads = 0;
      draw({ ...st, t: C, s: (stop ?? own.clock(run).s) - (118 - 22 * show), view: 'front', rear90: false, v: 0 });
    };
  }

  // ── 讓出視野 ──
  // 地景的樹是依土地種類撒的，不是一棵一棵照實際位置種。月台正前方擋住海面的樹收起來，留下矮叢。地景分批載入，前一分鐘每秒補看一次
  const opened = new WeakSet();
  function unveil() {
    const c = site.clear; if (!c) return;
    const p = new T.Vector3(), eye = spot(0).y + end.h + SIT, near = new T.Sphere(), hub = world(0, c.j[1] / 2, 0, new T.Vector3());
    window.lean90.scene.traverse(o => {
      if (o.name !== 'vegetation' || !o.geometry?.index || opened.has(o.geometry)) return;
      opened.add(o.geometry); o.updateWorldMatrix(true, false); const g = o.geometry, at = g.attributes.position, ix = g.index; if (!g.boundingSphere) g.computeBoundingSphere();
      near.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (near.distanceToPoint(hub) > c.s + c.j[1]) return;
      // 相連的三角形算同一叢，整叢一起判斷
      const root = Int32Array.from({ length: at.count }, (_, i) => i), find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
      for (let i = 0; i < ix.count; i += 3) { const a = find(ix.getX(i)); root[find(ix.getX(i + 1))] = a; root[find(ix.getX(i + 2))] = a; }
      const tall = new Set();
      for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld); if (p.y < eye + c.top) continue; const h = locate(p.x, p.z, 0); if (Math.abs(h.s) < c.s && h.j > c.j[0] && h.j < c.j[1]) tall.add(find(i)); }
      if (!tall.size) return;
      for (let i = 0; i < at.count; i++) if (tall.has(find(i))) at.setY(i, at.getY(i) - 60); // 沉到地面下；三角形索引會被地景自己重寫，不能從那裡刪
      at.needsUpdate = true;
    });
  }

  let asleep = false; // 還在車上、先在背後備著的時候不畫
  const under = () => { if (end.spec?.kind === 2 || (window.RideEnv?.state.deep || 0) > .6) return 1; const k = Math.min(1, Math.max(0, (Math.abs(me.y) - .3) / 2.3)); return k * k * (3 - 2 * k); }; // 在站廳裡或地下月台是 1，月台上是 0；上下樓的途中慢慢換，走到最後一階才不會忽然變亮變暗

  // ── 接上車窗頁 ──
  function hook() {
    const tail = window.tail90, r = window.lean90.renderer, cab = tail.cab, meet = tail.meet, draw = plain = r.render;
    const light = tail.light, gone = () => window.core90.trip !== trip0; // 換到下一站間以後，車包的東西照原本的來
    tail.light = (...a) => { if (gone()) return light.apply(tail, a); a[0].intensity = 0; return true; };
    const none = { p: [0, -1e6, 0], d: [0, -1, 0] }, dark = new WeakSet(); // 夜裡列車視角會從鏡頭照出一道頭燈，月台上沒有
    lightsOut = () => { const w = window.lean90.scene.__tw3; if (w && !dark.has(w)) { dark.add(w); Object.defineProperty(w, 'hw', { configurable: true, get: () => none, set() {} }); } };
    // 車包到了晚上會把整個場景調成又暗又藍，沒有分地上地下。地下月台與站廳的燈從早亮到晚，固定用車包白天的天光
    const lamps = new WeakSet(); lit = scene => {
      if (lamps.has(scene)) return; const l = scene.children.find(o => o.isHemisphereLight); if (!l) return; lamps.add(scene);
      let v = l.intensity; const { color, groundColor } = l, day = color.clone(), floor = color.clone();
      Object.defineProperties(l, { intensity: { configurable: true, get: () => v + Math.max(0, 1.96 - v) * under(), set: x => { v = x; } }, color: { configurable: true, get: () => { const k = under(); return k ? day.setHex(0xe2eeff).lerp(color, 1 - k) : color; } }, groundColor: { configurable: true, get: () => { const k = under(); return k ? floor.setHex(0xb6ab9d).lerp(groundColor, 1 - k) : groundColor; } } });
    };
    tail.meet = st => meet.call(tail, gone() ? st : { ...st, s: 1e9 });      // 車包自帶的示意會車不畫
    tail.cab = st => {
      if (over9 || ride9) { if (ride9) cabin.turn(false); const out = cab.call(tail, st); if (ride9) { try { trail(st); } catch (e) { fail(e); } cabin?.turn(true); } return out; }
      cabin?.turn(false); const out = cab.call(tail, cabin?.state(st) || st); cabin?.after(); if (live) try { frame(st); } catch (e) { fail(e); } cabin?.turn(true); return out; };
    let done = null; // film：車包剛畫好場景的貼圖。done：加好光影的那張，調色時換上去
    r.render = function (scene, cam) {
      if (asleep) return; if (over9) return draw.apply(this, arguments);
      if (ride9) return window9.call(this, draw, scene, cam, arguments);
      if (cam.near < .03 && scene !== window.lean90.scene) { // 車包自己的車廂：人在裡面才畫
        if (!cabin?.mine(scene, cam)) return; const out = draw.apply(this, arguments); cabin.behind(r, cam); cabin.drawn(); return out;
      }
      const main = scene === window.lean90.scene && cam === window.lean90.camera, onto = r.getRenderTarget(), tint = !onto && scene.children[0]?.material?.uniforms?.picture, was = tint?.value;
      if (main && live) { lit(scene); rain?.before(r, cam, draw); }
      if (tint && done) tint.value = done;
      const out = draw.apply(this, arguments);
      if (main && onto) { film = onto; done = live ? shade?.draw(draw, onto, cam) : null; }
      if (tint) { tint.value = was; done = null; if (live) try { cabin?.draw(r); } catch (e) { fail(e); } }
      if (snap && !onto) { const f = snap; snap = null; f(r.domElement); }
      return out;
    };
  }

  // ── 上車以後同一頁接著開 ──
  // 手機放不下第二頁。人走進車廂以後，這一頁換到下一站間接著開，不必重讀：時刻、眼睛、車廂內與介面都交還給車包，
  // 只有窗外還畫月台這一站間（換算見 cabin.mjs 的 carry），車開進兩邊畫面一樣的路段再換成車包自己的。
  let trip0 = null, ride9 = null, over9 = false; // ride9：窗外還由月台代畫。over9：都交還了，這支程式不再作用
  const ready9 = () => window.N90?.ready && window.N90.leg === window.core90.leg + 1;
  // 這班車能不能同一頁接著開；能的話就開始在背後備下一站間。k 是哪一班車
  function onward(k) {
    const core = window.core90, c = trains?.list.find(c => c.key === k); if (!prep || !cabin || !(c?.way > 0) || core.leg + 2 >= core.line.stations.length) return false;
    if (!free) { free = true; if (globalThis.calm90) calm90.pace = 9; Promise.resolve(prep(core.leg + 1)).catch(e => console.warn('[月台] 備下一站間', e)); }
    return true;
  }
  // 坐上的是哪一班：車款、班次編號與日期。車包與會車開頁時就把網址讀走了，之後問起這幾項都照這裡
  function serve(o) {
    const P = URLSearchParams.prototype, get = P.get, at = new URL(location.href); o = Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
    for (const k in o) at.searchParams.set(k, o[k]); history.replaceState(history.state, '', at); // 地圖那一頁從網址認這是哪一班
    P.get = function (k) { return Object.hasOwn(o, k) ? o[k] : get.call(this, k); }; if (o.unit) window.tail90?.wear?.(o.unit);
  }
  // 人在車廂裡站定了：從這一刻起是列車視角
  function ride() {
    if (!free || cabin?.phase !== 'ride') return false;
    const { scene, camera } = window.lean90, dwell = window.dw90, drop = window.retire90; cabin.over();
    ride9 = { scene, cam: camera.clone(), away: false, st: null, t: 0, sit: window.RideWindow.pair(kit0[1]), drops: [], leg: window.core90.leg };
    window.dw90 = () => window.core90.trip !== trip0 || ready9() ? dwell() : 1e6; // 下一站間還沒備好，車先等著
    window.retire90 = f => { if (ride9) ride9.drops.push(f); else drop(f); };
    window.core90.through = true; document.documentElement.classList.remove('seat90'); return true;
  }
  // 還停在月台：車包擺好鏡頭以後，再對到剛才走進來的那扇門
  function along9(st) { ride9.sit(st); if (st.view === 'salon' && cabin.carry(window.lean90.camera)) whole(window.lean90.camera); }
  // 月台上的人、別的車與月台門照走。st 是車包這一格的狀態
  function trail(st) {
    const o = ride9, core = window.core90, t = performance.now(), dt = Math.min(.1, (t - last) / 1000), away = core.trip !== trip0; last = t;
    if (core.changing || away && core.leg !== o.leg + 1) return end9(); // 還沒開走就跳到別站：那裡不接著這座月台，窗外全部交給車包
    if (away && !o.away) { o.away = true; failed ||= GONE; o.view = st.view; if (globalThis.calm90) calm90.pace = 0; }
    if (!away) { o.st = { ...st }; o.t = core.t; } else o.st = { ...o.st, night: st.night, rain: st.rain, door: st.door, t: trip0.duration + .5 + 3 * (st.door || 0) };
    trains.frame(o.st, now(t), dt); folk?.frame(dt, now(t), rate, next); gate?.set(trains.berth?.(-1)?.open || 0); dressed?.(); rain?.frame(t / 1000); lightsOut?.(); up?.frame(now(t), me, away ? o.cam : window.lean90.camera, folk?.list, o.st.night);
    if (away) for (const f of trip0.stops25 || []) try { f(o.st, o.cam); } catch {} // 月台門跟著車門關上
    if (away && (cabin.clear || st.view !== 'salon' || t - (o.since ??= t) > 9e4)) o.end = true;
  }
  function window9(draw, scene, cam, args) {
    const o = ride9, L = window.lean90, r = this, onto = r.getRenderTarget(), tint = !onto && scene.children[0]?.material?.uniforms?.picture, main = scene === L.scene && cam === L.camera, was = tint?.value;
    if (tint && o.done) tint.value = o.done;
    let out; const away = main && window.core90.trip !== trip0;
    if (away) { if (window.ride.trip === window.core90.trip) cabin.carry(o.cam); whole(o.cam); } // 換過去的第一格，車包還沒把新的原點交出來：照上一格的位置畫
    if (main) { lit(o.scene); rain?.before(r, away ? o.cam : cam, draw); }
    out = away ? draw.call(r, o.scene, o.cam) : draw.apply(r, args);
    if (main && onto) { film = onto; o.done = shade?.draw(draw, onto, away ? o.cam : cam); }
    if (tint) { tint.value = was; o.done = null; if (o.end) end9(); }
    return out;
  }
  // 窗外也交還了：收掉月台這一站間
  function end9() {
    const o = ride9; if (!o) return; ride9 = null; over9 = true; failed ||= GONE; live = false; dispatchEvent(new Event('ride9')); for (const f of o.drops) window.retire90(f);
    try { shade?.dispose?.(); } catch {} if (globalThis.calm90) calm90.pace = 0;
    trains = gate = grid = folk = up = walk = stop = dressed = rain = shade = film = glass = cabin = kit0 = hall = real = raised = null; seats = [];
  }
  function frame(st) {
    const t = performance.now(), dt = Math.min(.1, (t - last) / 1000); last = t;
    move(dt); drift(dt); aim(window.lean90.camera, dt); trains?.frame(st, now(t), dt); cabin?.frame(window.lean90.camera, st, dt); whole(window.lean90.camera); folk?.frame(dt, now(t), rate, next); dressed?.(); rain?.frame(t / 1000); glass?.frame(clamp(window.RideEnv2?.look?.F?.N || 0)); lightsOut?.(); up?.frame(now(t), me, window.lean90.camera, folk?.list, st.night);
  }
  // 地下月台照車窗的鏡頭只留看得到的那一段。人在月台上要整座都在，反光也從這裡算
  function whole(cam) {
    for (const o of hall?.children || []) { const v = o.material?.uniforms?.viewer; if (v) { if (o.geometry.index) { o.visible = true; o.geometry.setDrawRange(0, o.geometry.index.count); } hall.worldToLocal(v.value.copy(cam.position)); } }
  }
  // 本站間停在終點，隨本線列車的停靠時間開關月台門
  const forest = /^afr-/.test(query.get('line') || '');
  function turn() {
    if (failed) return;
    requestAnimationFrame(turn);
    const core = window.core90; if (!live || core.changing || ride9) return;
    const run = core.trip.duration, wait = window.dw90?.() ?? 20, c = trains?.berth?.(1);
    let t = run;
    if (c) t = c.left > 5 ? run + Math.min(wait * .5, now() - c.since) : run + Math.max(wait * .5, wait - Math.max(0, c.left));
    if (cabin?.inside && cabin.car) t = run + .5 + 3 * cabin.car.door; // 人在車上：月台門跟著坐的那班車開關
    gate?.set(trains?.berth?.(-1)?.open || 0);
    if (core.sync21 && site.kind === 'metro') core.sync21(Math.min(t, run + wait - .05)); else core.t = run;
    if (forest) core.t = core.t; // 林鐵的時刻沒變就不重畫，車與人會停住
  }
  const GONE = Error('已經上車');
  function fail(e) { failed ||= e; console.error('[月台]', e); refuse(e); }
  const wait = ok => new Promise((done, no) => { const t0 = performance.now(), f = () => { if (window.rideFailed) no(Error('場景載入失敗')); else if (ok()) done(); else if (performance.now() - t0 > 9e4) no(Error('場景載入逾時')); else setTimeout(f, 60); }; f(); });
  // 北捷有些站有自己的月台，晚幾秒才到，到了以後通用的那座會被收起來。座位要等它來了才量，不然會坐在空氣上
  const HALL = /^[島側]式月台|月台$/;
  let hall = null, real = null, raised = null; // real：這一站實際的平面，見 plans.mjs
  async function platform(scene) {
    const id = trip.id, code = trip.b.code, own = window.station91list?.[id.replace(/-[ab]$/, '')]?.[code] || window.station91list93?.[id]?.[code], blue = window.line131?.includes(code); if (!own && !blue) return null; // 板南線的專用月台走另一條路載入，不登記在 station91
    for (let i = 0; i < 260 && !failed && !window.station91?.failed.includes(code); i++) {
      const root = (blue || window.station91?.loaded.includes(code)) && scene.children.find(o => HALL.test(o.name) && (!blue || o.name.startsWith(code)) && o.visible && o.children.length); if (root) return root;
      await new Promise(r => setTimeout(r, 120)); await window.ride.sample(1, 'front'); // 車停著時畫面不會自己重畫，月台建好了也不會顯示，放久還會被收掉
    }
    return null;
  }
  // 這一站的名字、代號、顏色與站廳大小：一二等站、高鐵、捷運是完整的站廳，三等站與簡易站小一號，招呼站與輕軌只在月台上放驗票機
  async function facts(nest) {
    const get = (had, u) => (had || json(u)).catch(() => null), tra = site.kind === 'tra', rail = tra || /^thsr/.test(trip.id), [d, rank] = await Promise.all([get(early.names, 'i18n/stations.json'), tra && get(early.rank, 'data/tra_station_class.json')]);
    const line = window.catalog?.find?.(r => r.id === trip.id), i = line ? line.stations.findIndex(q => q.code === trip.b.code) : -1, stops = line?.stations || [], names = d && Object.values(d.systems).map(m => [stops.filter(q => m[q.name]).length, m]).sort((a, b) => b[0] - a[0])[0]?.[1], en = q => q && { name: q.name, en: names?.[q.name]?.en };
    const info = { id: trip.id, name: trip.b.name, en: names?.[trip.b.name]?.en, code: trip.b.code, rail, color: tra ? '#1f6fb5' : line?.color || end.spec?.palette?.accent || '#0070bd', system: line?.system, line: line?.line, stations: stops, a: en(stops[0]), b: en(stops.at(-1)), at: i };
    info.side = nest ? /^側式/.test(nest.name) : !twinned(); const from = stops.findIndex(q => q.code === trip.a?.code || q.name === trip.a?.name); if (info.side && from >= 0 && i >= 0) info.to = en(from < i ? (i === stops.length - 1 ? stops[0] : stops.at(-1)) : (i ? stops[0] : stops.at(-1))); // 側式月台只往一個方向
    const n = trip.b.name.replace(/台/g, '臺'), c = tra && rank && (rank[n] || rank[Object.keys(rank).find(k => k.startsWith(n + ' '))]); info.size = tra ? (/^[特一二]等/.test(c || '') ? 'full' : /^(三等|簡易|甲簡)/.test(c || '') ? 'lobby' : 'post') : /^(ntdlrt|ntalrt|krtc-C|klrt|afr)/.test(trip.id) ? 'post' : 'full'; if (tra && site.scenic && info.size === 'lobby') info.size = 'post'; info.tap = /^nt[da]lrt/.test(trip.id) ? 'pair' : /afr|林業|森林/.test(`${trip.id}${line?.system || ''}`) ? 'none' : 'one';
    return info;
  }
  // 站廳：地下站從手扶梯井往上接，其他站從樓梯口往下接，走得到閘門口
  // 有些高架化的站，站房蓋在月台下面，屋頂卻高過月台地面：整棟往下放到看不見
  function sink(scene) {
    const more = trip.hall1221; if (more) { more.seat = 1; const l = []; scene.traverse(o => { if (o.userData.stationPart) l.push(o); }); for (const o of l) o.removeFromParent(); } // 後站與天橋由本站平面自己畫
    const l = []; scene.traverse(o => { if (o.isMesh && o.name === 'stationHall') l.push(o); }); if (!l.length) return;
    const rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0), v = new T.Vector3(); let top = 0; rc.far = 2.2;
    for (let s = 2 - end.cap; s < end.cap - 1; s += 1.5) for (const k of [.3, .5, .7, .92]) { rc.set(world(s, end.w * k, 2.3, v), down); const h = rc.intersectObjects(l, false)[0]; if (h && (k < .9 || h.distance > 1.8)) top = Math.max(top, 2.3 - h.distance); }
    if (top) for (const o of l) { o.position.y -= top + .3; o.updateMatrixWorld(true); }
  }
  // 獨立山的月台在會車側線的外側：車改走那一股進站，月台往軌道靠攏到踏得上車
  function siding(scene) {
    const l = []; scene.traverse(o => { if (o.isMesh && o.name === 'platform' && seenUp(o)) l.push(o); });
    const rc = new T.Raycaster(), down = new T.Vector3(0, -1, 0), v = new T.Vector3(); rc.far = 1.4; let j0 = 0, hit = null;
    for (; j0 < 6 && !hit; j0 += .05) { rc.set(world(0, j0, 1.2, v), down); hit = rc.intersectObjects(l, false).find(h => Math.abs(h.distance - 1.2) < .1); } if (!hit || j0 < 1.2) return;
    const line = trip, S0 = end.s, near = (s, want) => { const q = line.at(s), a = line.angle(s), h = { x: q.x, y: q.y, z: q.z, cs: Math.cos(a), sn: Math.sin(a) }; return (line.style.neighbors(s, h) || []).map(n => (n.x - q.x) * h.cs - (n.z - q.z) * h.sn).filter(x => x * end.side > .2 && x * end.side < j0 + end.d).sort((a, b) => Math.abs(a - want) - Math.abs(b - want))[0]; };
    const x0 = near(S0, end.side * 2.2); if (x0 == null) return; const off = new Map([[0, x0]]);
    for (const d of [-1, 1]) for (let k = 1, x = x0; k <= 80; k++) { const n = near(S0 + d * k * 2, x); x = n != null && Math.abs(n - x) < .8 ? n : Math.sign(x) * Math.max(0, Math.abs(x) - .22); off.set(d * k, x); }
    const at = s => { const k = (s - S0) / 2, i = Math.floor(k), f = k - i, a = off.get(i) ?? 0, b = off.get(i + 1) ?? 0; return a + (b - a) * f; };
    trip = Object.create(line, { at: { value: s => { const q = line.at(s), a = line.angle(s), x = at(s); return { ...q, x: q.x + Math.cos(a) * x, z: q.z - Math.sin(a) * x }; } } });
    let g = hit.object; while (g.parent && g.parent !== scene && /platform/.test(g.parent.name)) g = g.parent;
    const q = spot(0), m = end.side * (j0 - .05 + end.d - Math.abs(x0) - end.d); g.position.x -= q.c * m; g.position.z += q.n * m; g.updateMatrixWorld(true);
    const on = s => { rc.set(world(s, 1.5, 1.2, v), down); return rc.intersectObjects(l, false).some(h => Math.abs(h.distance - 1.2) < .1); }, tip = d => { let k = 0; while (k < end.cap && on(d * (k + .2))) k += .2; return d * k; }; bounds = [tip(-1) + .5, tip(1) - .5];
  }
  async function concourse(scene, wells, nest, info, cave) {
    const [{ buildHall, buildStop }, { createAds }] = await Promise.all([import(new URL('hall.mjs', base)), import(new URL('ads.mjs', base))]), small = matchMedia('(pointer:coarse)').matches || innerWidth < 700, ads = await createAds({ T, info, lite: small });
    if (real) { up = (await import(new URL('hall-real.mjs', base))).buildReal({ T, scene, world, spot, root: nest, grid, plan: real, side: end.side, info, palette: end.spec?.palette, ads, lite: small, trip }); gate = up.across || null; return; }
    if (!wells?.length) { stop = buildStop({ T, scene, world, grid, end, side: end.side, info, ads, lite: small }); return; }
    up = buildHall({ T, scene, world, spot, root: nest, wells, side: end.side, info, palette: end.spec?.palette, ads, lite: small, deck: end.h + .42, edge: info.side && end.spec?.kind !== 2 ? end.w : 0, wide: cave?.w });
  }
  // 沒有專用月台模型的站，另一側是不是也靠車
  const twinned = () => /島式|island/.test(end.spec?.layout || '') || !/側式|side/.test(end.spec?.layout || '') && site.kind !== 'metro' && end.w >= 4;
  async function begin() {
    await wait(() => window.core90 && window.ride?.state && window.lean90?.scene && window.tail90 && !window.core90.changing);
    T = await import(new URL('three.js', document.baseURI));
    window.core90.play(false); trip0 = trip = window.core90.trip; end = trip.style.to;
    if (/^tra-/.test(trip.id)) { const M = await import(new URL('plans.mjs', base)); if (!end.turn9 && M.turned(trip, end.side)) { end.side = -end.side; end.turn9 = 1; } park = M.parked(trip); }
    hook();
    await window.ride.sample(1, 'front');
    const { dress, strip: cut } = await import(new URL('dress.mjs', base)), reach = end.cap - 1.2, scene = window.lean90.scene;
    strip = cut; let wells = null, suit = null, nest = null; // 換上本站的樣子，趁量測座位與通道以前
    try {
      if (name === 'dali') suit = dress.dali({ T, scene, world, width: edges(scene, reach, end.w), reach });
      if (site.kind === 'metro') hall = await platform(scene);
      if (hall && /高架[島側]式月台$/.test(hall.name) && (await import(new URL('plans.mjs', base))).known(trip)) { raised = hall; hall = null; } // 高架站照本站平面蓋，見 sky.mjs
      if (hall && (!site.scenic || name === 'daanpark') && name !== 'yuanshan') try { const [M, H] = await Promise.all([import(new URL('plans.mjs', base)), import(new URL('hall-real.mjs', base))]); if (M.known(trip)) real = await M.planFor(trip, end, H.breadth({ T, world, root: hall }), () => H.backWall({ T, world, root: hall })); if (real && site.scenic) real.own = 1; if (real) H.clear({ T, scene, world, root: nest = hall, plan: real }); } catch (e) { console.warn('[月台] 本站平面', e); real = null; }
      if (site.scenic && !/^(dahu|hongshulin)$/.test(name)) suit = (await import(new URL('scenic.mjs', base))).scenic[name]({ T, scene, world, width: edges(scene, reach, end.w), reach, side: end.side, trip, end, root: hall, plan: real });
      if (name === 'yuanshan' && hall) suit = dress.yuanshan({ T, scene, world, end, reach, root: hall });
    } catch (e) { console.warn('[月台] 本站外觀', e); }
    if (hall && !real && (!suit || name === 'daanpark') && end.spec?.kind === 2) try { wells = (await import(new URL('hall.mjs', base))).findWells({ T, world, reach: end.cap, root: nest = hall }); } catch (e) { console.warn('[月台] 手扶梯', e); }
    if (!hall && !suit && (end.spec?.kind !== 2 || site.kind !== 'metro')) try { const M = await import(new URL('plans.mjs', base)); if (M.known(trip)) real = await M.planFor(trip, end); if (real?.sky) (await import(new URL('sky.mjs', base))).clear({ T, scene, world, plan: real })(); if (real?.yard) (await import(new URL('yard.mjs', base))).clear({ T, scene, world })(); } catch (e) { console.warn('[月台] 本站平面', e); real = null; }
    if (end.turn9) { const b = new T.Box3(), at = world(0, -2 * end.d - 1, -.6, new T.Vector3()); scene.traverse(o => { if (!o.isMesh && o.name === 'platform' && b.setFromObject(o).expandByScalar(3).containsPoint(at)) Object.defineProperty(o, 'visible', { get: () => false, set() {} }); }); } // 換側的站：場景原本那一側的月台收起來（主程式每一格會照遠近再打開，所以鎖住）
    if (!suit && !real && end.spec?.kind === 1) try { // 高架站：站廳在月台底下
      nest = scene.children.filter(o => /高架[島側]式月台$/.test(o.name) && o.children.length).sort((a, b) => a.position.distanceTo(world(0, 0, 0, p)) - b.position.distanceTo(p))[0]; if (nest) wells = (await import(new URL('hall.mjs', base))).wellsBelow({ trip, at: end.s, width: end.w, side: /^側式/.test(nest.name) });
    } catch (e) { console.warn('[月台] 樓梯口', e); }
    let broad = real ? 0 : !wells?.[0]?.below && wells?.length && !/^側式/.test(hall.name) ? wells[0].j * 2 : 0; // 西門這種跟別條線共用的島式月台，資料裡只有自己這一半
    if (broad) { // 照手扶梯井推的寬度不一定準，往外量到地板沒了為止
      const l = [], { floorEdge, ruler } = await import(new URL('dress.mjs', base)); hall.updateMatrixWorld(true); hall.traverse(o => { if (o.isMesh && /^BL12 (paving|solid)$/.test(o.name)) l.push(o); });
      const far = floorEdge(T, l, ruler(T, world, Math.ceil(end.cap) + 10), [-14, -11, -8, -5, -2, 1, 4, 7, 10, 13], wells[0].j - 1).sort((a, b) => a - b); if (far[5]) broad = far[5]; // 柱子、長椅佔到的那幾處會偏短，取中間值
    }
    long9 = !!real?.neck; if (real) broad = real.lone ? real.w - .4 : real.w;
    if (!hall) { sink(scene); if (!raised) try { const { tuck, ruler } = await import(new URL('dress.mjs', base)), find = ruler(T, world, Math.ceil(end.cap) + 10), hub8 = world(0, 0, 0, new T.Vector3()); scene.traverse(o => { if (!o.isMesh || o.name !== 'deck90') return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.clone().applyMatrix4(o.matrixWorld).distanceToPoint(hub8) < end.cap) tuck(T, o, find, [-end.cap - 6, end.cap + 6, .3, end.w + 1.6], .6, -.07); }); } catch (e) { console.warn('[月台] 橋面邊緣', e); } if (/^afr/.test(trip.id)) siding(scene); }
    let cave = null; if (!hall && !suit && !(real && end.spec?.kind === 2)) try { cave = (await import(new URL('hall.mjs', base))).vault({ T, scene, world }) || (end.spec?.kind === 2 && (await import(new URL('hall.mjs', base))).soffit({ T, scene, world, reach: end.cap, w: end.w })); } catch (e) { console.warn('[月台] 地下站天花板', e); }
    const whole = cave && /島式|island/.test(end.spec?.layout || '') && cave.w > end.w + 1 ? cave.w - .3 : 0;
    grid = survey(scene, suit || (whole ? { wide: whole, width: slabWidth(scene, end.cap - 1.2, whole), rooms: true } : broad > end.w + 1 || broad && (real?.lone || real?.sky || broad < end.w - .7) ? { wide: real?.lobe?.w || broad, width: real?.lobe?.at || (() => broad), ...real?.sky ? (({ seats, block, reach }) => ({ seats, block, slim: /^tra-/.test(trip.id), ...reach ? { reach } : {} }))((await import(new URL('sky.mjs', base))).benches(real)) : {} } : {})); suit?.late?.(); if (suit?.stair) { const { free } = grid, far = suit.stair.foot[0] + .3; grid.stair = suit.stair; grid.free = (s, j) => s <= far && free(s, j); grid.list = grid.list.filter(p => p.s < far - .5); }
    // 窄的手扶梯井，兩側扶手留的邊會把中間也佔掉：入口清出一條走得進去的路
    for (const w of wells || []) if ((w.half ?? 2.3 * w.r) < 1.3) for (let q = 0; q < 2.75; q += .2) for (let e = -.3; e <= .31; e += .15) { const k = Math.floor((w.s - w.dir * q + grid.reach) / CELL) * grid.nj + Math.floor((w.j + e) / CELL); grid.block[k] = grid.hard[k] = 0; }
    // 月台沒有樓梯口的站，自己開一座往下的
    const info = await facts(nest).catch(e => { console.warn('[月台] 車站資料', e); });
    if (info && !wells?.length && (info.size !== 'post' || cave) && !suit?.stair && (end.spec?.kind !== 2 || cave)) try { nest = null; const was9 = real?.sky && /^tra-/.test(trip.id) && [grid.block, grid.hard, grid.bare].map(q => q.slice()); wells = (await import(new URL('hall.mjs', base))).dig({ T, scene, world, grid, end, twin: twinned(), most: info.size === 'lobby' && !cave ? 1 : 2, lid: cave?.h }); if (was9) [grid.block, grid.hard, grid.bare].forEach((q, i) => q.set(was9[i])); /* 有自己樓梯的站不會蓋這一座，別留下看不見的障礙 */ if (wells.length < 2) info.size = 'lobby'; } catch (e) { console.warn('[月台] 開樓梯口', e); }
    if (!grid.list.length) try { grid.list = (await import(new URL('bench.mjs', base))).addBenches({ T, scene, world, grid, side: end.side, wells: real?.lone ? [...wells || [], ...(real.gap || []).flatMap(([a, b]) => Array.from({ length: Math.ceil(Math.abs(b - a) / 3) + 1 }, (_, i) => ({ s: Math.min(a, b) + i * 3 + .4, dir: 1 })))] : wells, pits: real?.sky && (real.open || []).filter(P => P.some(q => q[1] > 0 && q[1] < real.w)).map(P => { const x = P.map(q => q[0]); return [Math.min(...x), Math.max(...x)]; }), at: real?.bench, wave: real?.wave, mid: park }); } catch (e) { console.warn('[月台] 長椅', e); }
    seats = grid.list; walk = grid;
    if (info) try { await concourse(scene, wells, nest, info, cave); if (up?.lid) me.lid = up.lid; } catch (e) { console.warn('[月台] 站廳', e); up = null; }
    if (name === 'yuanshan' && raised && real && !suit) try { const { ruler, stickers } = await import(new URL('dress.mjs', base)), m = end.w / 2; suit = { ...stickers({ T, scene, root: raised, find: ruler(T, world, Math.ceil(reach) + 30), end }), rain: { wide: end.w, eave: [m - 8.7, m + 8.7], lamps: [1.05, end.w - 1.05], roof: 3.55 } }; } catch (e) { console.warn('[月台] 圓山貼紙與雨', e); } // 警語貼紙與雨夜，屋頂的樣子在 roofs.mjs 的 palace
    dressed = () => suit?.frame?.(now());
    // 被電梯井、樓梯圍住的角落也擺了椅子（大安、十四張）：坐下去就走不出來，只留走得到梯口的
    try { grid.slim?.(); } catch (e) { console.warn('[月台] 窄通道', e); }
    if (up && seats.length) try { const was = { seat: me.seat, lv: me.lv, s: me.s, j: me.j }, open = new Set(); for (const [k, rising] of flights(0)) { const [s, j] = rising ? k.foot(true) : k.head(false); Object.assign(me, { seat: null, lv: 0, s, j }); const ok = reach9(0); for (const q of seats) if (ok(q.s, q.front)) open.add(q); } Object.assign(me, was); if (open.size) seats = grid.list = seats.filter(q => open.has(q)); } catch (e) { console.warn('[月台] 椅子', e); }
    // 捷運的車比月台短、又不一定停在正中央（文湖線）：椅子離車門太遠就不坐，改站在車邊等
    const len = { tmrt: 18, tymc: 36 }[trip.id.split('-')[0]] /* 這兩家沒有月台門資料，車停在正中央 */, doors = len ? [-len, len] : site.kind === 'metro' && window.rideDoors?.centers?.(window.stop90?.at?.(trip.id, window.core90.leg + 1) ?? 0, 1) || [], mid = doors.length ? (Math.min(...doors) + Math.max(...doors)) / 2 : park, beside = list => list.filter(q => Math.abs(q.s - mid) < Math.max(...doors) - mid + 4);
    const [s0, way] = site.home || [park, 1], near = [...seats].sort((a, b) => (b.way === way) - (a.way === way) || Math.abs(a.s - s0) - Math.abs(b.s - s0)), close = near.filter(q => q.way > 0 && Math.abs(q.s - park) < 35) /* 車停得離站點遠的站，只在車邊挑，不為了視線坐到車頭車尾外面 */, pick = site.home ? (!doors.length || beside(near.slice(0, 1)).length) && [near[0], site.yaw?.[+tall()] || 0] : best(doors.length ? beside(near) : park && close.length ? close : near);
    const spots = !pick?.[0] && seats.length ? doors.flatMap(s => [2.4, 3.2, 4].map(j => nearest(s, j)).filter(q => q && Math.abs(q[0] - s) < 1).map(([s, j]) => ({ s, j, y: STAND - .8, way: 1 }))) : [], at = spots.length ? best(spots) : null; // 站的地方：車門前退幾步，也挑眼前沒有柱子的
    if (pick?.[0]) { place(pick[0]); me.yaw += pick[1]; } else if (at) Object.assign(me, { s: at[0].s, j: at[0].j, h: STAND, yaw: at[1], still: true }); else { const [s, j] = nearest(mid, 1.3) || nearest(mid + 12, 1.3) || [mid, grid.width(mid) / 2]; Object.assign(me, { s, j, h: STAND, yaw: 28 * end.side, still: true }); } // 月台窄到放不下椅子就站著看
    const { createTrains } = await import(new URL('trains.mjs', base));
    const isle = !!(hall || raised) && !/^側式/.test((hall || raised).name), twin = isle && !real?.face && !real?.docks, deep = isle && !raised && !/^島式/.test(hall.name); // 島式：兩側都靠車；地下站只有燈光
    if (twin) import(new URL('gate.mjs', base)).then(m => { gate = m.farGate({ T, root: hall || raised, end, trip, locate }); }).catch(e => console.warn('[月台] 另一側月台門', e));
    if (/^(tra|thsr|afr)/.test(trip.id)) import(new URL('panes.mjs', base)).then(m => { let n = 0; const look = () => { if (failed) return; glass = m.panes({ T, scene: window.lean90.scene }); if (!glass.count && n++ < 20) setTimeout(look, 1000); }; look(); }).catch(e => console.warn('[月台] 站房玻璃', e)); // 站房是另外下載的，可能晚一點才到
    if (suit?.rain) import(new URL('rain.mjs', base)).then(m => { rain = m.createRain({ T, scene: window.lean90.scene, world, end, me, ...suit.rain }); }).catch(e => console.warn('[月台] 雨夜', e));
    trains = await createTrains({ T, kind: site.kind, trip, end, scene: window.lean90.scene, world, wide: grid.width(0), twin, decks: real?.docks?.map(q => ({ j: [Math.min(...q.floor.map(v => v[1])), Math.max(...q.floor.map(v => v[1]))], s: [Math.min(...q.floor.map(v => v[0])), Math.max(...q.floor.map(v => v[0]))], track: q.track, from: q.from })), hall: hall || raised, stack: real?.pair?.one || 0, across: real?.pair?.one ? 0 : real?.meet ? real.meet.across : real?.face ? 2 * real.face.t - 2 * end.d : 0 });
    if (kit0) try { cabin = (await import(new URL('cabin.mjs', base))).createCabin({ T, kit: kit0[0], args: kit0[1], end, trip, me, trains, plain, lite: small(), film: () => film, folk: () => folk, locate, side: (key, s) => { const c = trains.list.find(c => c.key === key); return !c || Math.abs(s) < grid.reach - .3 && (trains.meets?.(key, s) ?? true) && lands(grid, s, !near9(c)); } }); await window.ride.sample(1, 'salon'); await window.ride.sample(1, 'front'); } catch (e) { console.warn('[月台] 車廂', e); }
    const flow = await Promise.all([early.flow, early.rank, early.days, early.trtc]).then(([m, ranks, days, trtc]) => m.createFlow({ id: trip.id, name: trip.b.name, when: query.get('tw1at') || '', ranks, days, trtc })).catch(() => null); // 幾點、平日假日、哪一種車站，決定月台上有多少人
    import(new URL('../people/real/crowd.mjs', base)).then(m => m.createCrowd({ T, flow, data: early.crowd, kind: site.kind, scene: window.lean90.scene, world, spot, end, grid, up, route: (a, b, G = grid) => route(a, b, G), clear, me, trains, camera: () => ride9?.away ? ride9.cam : window.lean90.camera, lite: small(), guest: site.guest, cats: site.cats, glow: deep ? .8 : 0, unseen: () => !shown }))
      .then(c => { c.fillNow(next, now()); folk = c; }).catch(e => console.warn('[月台] 人物', e));
    import(new URL('signs.mjs', base)).then(async m => { for (let i = 0; i < 40 && !failed; i++) { await new Promise(r => setTimeout(r, 1500)); if (await m.backSigns({ T, scene: window.lean90.scene, hall: hall || raised, alive: () => !failed })) break; } }).catch(e => console.warn('[月台] 牌子背面', e));
    unveil(); { const t = setInterval(() => { if (failed) clearInterval(t); else unveil(); }, 1000); setTimeout(() => clearInterval(t), 60000); }
    live = true; last = performance.now(); requestAnimationFrame(turn);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    try { // 光影：接地的影子、牆角的暗、地磚倒影、燈的光暈
      const { renderer: r, scene, camera } = window.lean90, deck = () => spot(clamp(me.s, -grid.reach, grid.reach)).y + end.h;
      const S = (await import(new URL('shade.mjs', base))).createShade({ T, renderer: r, floors: () => [deck(), deck() + (up ? y9(me.lv || (up.nodes ? up.main : 1)) : 0)], polished: () => end.spec?.kind === 2 ? 1 : under(), scene, world, seats: [...grid.list, ...decks9().flatMap(([lv, g]) => g.list.map(q => ({ s: q.s, j: q.j, floor: y9(lv), world: up.world })))] }); for (let i = 0; i < 40 && !film; i++) await new Promise(r => setTimeout(r, 50)); S.gauge(plain, film, camera); shade = S;
    } catch (e) { console.warn('[月台] 光影', e); }
    for (let i = 0; i < 30 && !folk?.settled && !failed; i++) await new Promise(r => setTimeout(r, 50)); // 人先站好再打開，最多多等一秒半
    document.getElementById('boot').hidden = true; shown = true;
    told();
  }
  const api = { get next() { return next; }, ready, push, look, fling, tap, sit, stand, hold, arrive, now,
    get seated() { return !!me.seat; }, get crossing() { return crossing(); }, board, alight, set asleep(v) { asleep = !!v; last = performance.now(); }, 
    // 正要上車的人再幾秒走到車門口
    // 捷運與高鐵的對向車：here 就在這座月台、over 看得到但在軌道對面、away 在另一層
    reach() { const lat = trains?.facing?.(); return lat === undefined || !grid ? null : lat === null ? 'away' : beside({ lat }) ? 'here' : 'over'; },
    get eta() { const l = me.path; if (me.aboard || !l?.at(-1)?.board) return me.aboard ? 0 : 99; let d = 0, p = [me.s, me.j]; for (const q of l) { d += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return d / 2.4; }, set rides(v) { rides = v; }, get berths() { return berths().map(c => c.key); }, get boarding() { return me.aboard || me.path?.at(-1)?.board || null; }, get walking() { return !!(me.path || me.act || hold.fwd || hold.side); }, get me() { return me; }, get seats() { return seats; }, get grid() { return grid; },
    get trains() { return trains; }, get cabin() { return cabin; }, get folk() { return folk; }, get gate() { return gate; }, get error() { return failed === GONE ? null : failed; },
    // 手機上車後同一頁接著開。still：這時蓋的還是月台這一站間；leaving：窗外還由月台代畫
    onward, serve, ride, get still() { return !free; }, get riding() { return !!ride9 || over9; }, get leaving() { return !!ride9; }, get ready9() { return !!ready9(); }, go, place, world, view, level, step: step9, get stop() { return stop; }, get hall() { return up; }, third, face, fit, zoom, photo, shoot, get end() { return end; }, get rain() { return rain; }, get shade() { return shade; } };
  if (!host9) { window.RideSeat = api; begin().catch(fail); return; }

  // ── 從列車視角在這一站下車 ──
  const T9 = window.trip23, core9 = window.core90, frame9 = () => new Promise(requestAnimationFrame), here9 = () => core9.trip === host9 && !core9.changing;
  let dropped = false, made9 = null;
  window.seat9 = null;
  window.RideGuest = {
    trip: host9, get ready() { return !dropped && here9() && window.N90 === made9 && !!made9?.ready; }, get lost() { return dropped || !here9(); },
    async twin() {
      claim(); const own = window.N90; if (T9) await T9.twin(prep); else { if (own) { own.dead = true; if (own.ready) own.retire?.(); window.N90 = null; } await prep(core9.leg); }
      if (dropped || !here9()) return false; made9 = window.N90; return !!made9?.ready;
    },
    // 不下車了：背後那一份丟掉，照原本的備下一站間
    drop() {
      if (dropped || entered) return; dropped = true; const N = window.N90, mine = N && (made9 ? N === made9 : N.leg === host9.i);
      Object.defineProperty(window, 'prep90', { configurable: true, enumerable: true, writable: true, value: prep }); window.seatTrip = window.seatCast = null;
      if (T9) T9.untwin(); else if (mine) { N.dead = true; if (N.ready) N.retire?.(); window.N90 = null; }
    },
    // 車停妥了：換過去，這一頁從此是月台
    async enter(own) { // own：自己挑的人物與造型，要在建人物之前就知道
      if (!this.ready) throw Error('月台還沒備好'); const N = made9; entered = true; Object.assign(me, own); core9.play(false); dress9(); window.RideWindow?.hide(); window.RideWalk?.reset();
      if (T9) { if (!T9.land()) throw Error('換不過去'); }
      else { // 車包換站間只認下一站：讓它先看不到這一份，它才不會丟掉
        let n = 0; Object.defineProperty(window, 'N90', { configurable: true, enumerable: true, get: () => n++ ? N : null, set(v) { Object.defineProperty(window, 'N90', { configurable: true, enumerable: true, writable: true, value: v }); } });
        window.ride.jump90(host9.i, host9.duration);
      }
      for (let i = 0; i < 200 && (core9.trip === host9 || core9.changing); i++) await frame9(); if (core9.trip === host9) throw Error('換不過去');
      dispatchEvent(new CustomEvent('ride9', { detail: Date.parse(query.get('tw1at') + 'Z') || 0 }));
      window.RideSeat = api; begin().catch(fail); return ready;
    } };
})();
