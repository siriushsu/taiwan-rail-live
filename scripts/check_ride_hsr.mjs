// 高鐵列車視角：旁邊的車走對股道了沒有。離線把一整天每一班、每一站開過去，逐節量。
// 停站的走月台那一股、不停的走中間；不碰本車、不壓月台、不離開鋼軌，也不在眼前憑空出現或消失。
// 用法：node scripts/check_ride_hsr.mjs [日期] [--from 0 --of 4]（分成幾份同時跑） [--log] [--all-trains 逐班、不合併同時距案例]
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {hsrScene} from './lib/ride-hsr-scene.mjs';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, ''), args = process.argv.slice(2);
const take = (k, d) => args.includes(k) ? +args.splice(args.indexOf(k), 2)[1] : d;
const allTrains = args.includes('--all-trains');
const part = take('--from', 0), of = take('--of', 1), log = args.includes('--log'), only = args.includes('--only') ? args.splice(args.indexOf('--only'), 2)[1] : '', date = args.find(x => /^\d/.test(x)) ?? '2026-12-27';
const LONG = 304, NEAR = [-120, 420];   // 本車長；離車頭多近算「在眼前」
globalThis.window = globalThis;
globalThis.location = {search:'?meet90=1&hud90=0&date90=' + date, href:'http://x/'};
globalThis.fetch = async u => {
  u = String(u);
  if (/api\//.test(u)) return {ok:false, status:404};
  const file = /fleet\/data\//.test(u) ? process.env.THSR_MAIN : /manifest/.test(u) ? root + '/rail-3d/assets/blender-map-v1/manifest.json' : fileURLToPath(u);
  return {ok:true, json:async () => JSON.parse(fs.readFileSync(file, 'utf8'))};
};
const T = await import('../ride/all/runtime/three.js'), S = await import('../ride/all/runtime/fleet/service.mjs'), H = await import('../ride/all/runtime/fleet/hsr.mjs');
globalThis.train136 = {make:async spec => ({cars:spec.cars.map(() => ({object:Object.assign(new T.Object3D(), {matrixAutoUpdate:false})}))}), dimensions:m => m};
const {mount90, prepare} = await import('../ride/all/runtime/fleet/meet90.js'), scene = hsrScene(root), state = globalThis.meet90;
globalThis.catalog = scene.catalog('thsr-main-a');
let clock = 0; globalThis.drive21 = true; globalThis.RideEnv = {get sec() { return clock % 86400; }};

const bad = new Map(), sum = {legs:0, passed:0, same:0, across:0, drive:0, overtakes:0, fullFrames:0, slowest:0}, hms = t => new Date(t * 1000).toISOString().slice(11, 19);
const note = (what, who, t, how) => { const k = what + '｜' + who, e = bad.get(k); if (e) e.n++; else bad.set(k, {n:1, t, how}); };

await prepare('thsr-main-a', 0);
const G = state.G, jobs = [], known = new Set(); let all = 0;
// 從地圖帶入時本車照地圖走，沒有為了超車挪過時刻；有挪的那幾段兩種都跑
const leg = (t, j) => t.st.findIndex((q, k) => k && (j - t.st[k - 1][0]) * (j - q[0]) <= 0 && j !== t.st[k - 1][0]);
const raw = (t, k) => { const [p, q] = [t.st[k - 1], t.st[k]], a = G.stations[p[0]].s, f = H.curve(Math.abs(G.stations[q[0]].s - a), q[1] - p[2]); return T => a + t.dir * f(T - p[2]); };
const moved = (t, seg) => { const k = leg(t, seg.to), f = raw(t, k), a = t.st[k - 1][2], b = t.st[k][1]; for (let T = a; T < b; T += 10) if (Math.abs(f(T) - S.position(G, t, T).s) > 100) return true; };
for (const t of G.trains) for (const id of ['thsr-main-a', 'thsr-main-b']) for (let i = 0; i < 11; i++) {
  const seg = S.segment(G, id, i); if (seg.dir !== t.dir) continue;
  const now = H.pick(G, id, i, t.n, date); if (!now) continue;
  all++;
  if (!allTrains && !only) {
    // 預設將本車與鄰車時距完全相同的案例合併。逐班或點名車次時全部執行。
    const rel = x => Math.round(x - now.dep), rows = H.encounters(G, now).map(e => [e.ref.dir, e.ref.st.map(x => [x[0], rel(x[1]), rel(x[2])]), [seg.from, seg.to].map(j => (H.times(G, e.ref, j) ?? []).map(rel))]);
    const key = JSON.stringify([id, i, t.st.map(x => x[0]), now.times.map(x => x.slice(1).map(rel)), rows]);
    if (known.has(key)) continue;
    known.add(key);
  }
  jobs.push({t, id, i, now}, ...(moved(t, seg) ? [{t, id, i, now, map:true}] : []));
}
const total = G.trains.reduce((n, t) => n + Math.abs(t.st.at(-1)[0] - t.st[0][0]), 0);
if (!total || total !== all) throw Error('站間覆蓋不全 ' + all + '/' + total);
if (!part) console.log(`${G.trains.length} 班、${all} 個站間，${allTrains || only ? '含重複時距與地圖' : '不重複的'} ${jobs.length} 個`);
for (const [n, {t, id, i, now, map}] of jobs.entries()) {
  if (only ? !only.split(',').includes(t.n + '/' + i) : n % of !== part) continue;
  const omit = [...Array(11).keys()].filter(k => { const {to} = S.segment(G, id, k); return !t.st.some(x => x[0] === to); });
  const {trip, stop90} = scene.open(id, i, omit), who = `${t.n}${map ? '（地圖）' : ''} ${trip.a.name}→${trip.b.name}`; globalThis.stop90 = stop90; trip.s90b = trip.length + stop90.at(id, i + 1);
  Object.assign(state, {routeId:id, i, pick:now});
  const begin = performance.now(), update = await mount90(new T.Scene(), trip, () => null);
  const [a, b] = [stop90.at(id, i), stop90.at(id, i + 1)], G0 = G.stations[now.seg.from].s, G1 = G.stations[now.seg.to].s;
  const k = leg(t, now.seg.to), real = raw(t, k), eyeAt = q => { const p = map && q > t.st[k - 1][2] && q < t.st[k][1] ? {s:real(q)} : S.position(G, t, q); if (!p) return null; const u = (p.s - G0) / (G1 - G0); return u * trip.length + a + (b - a) * Math.min(1, Math.max(0, u)); };
  const mine = trip.through1227, ownLat = s => { if (!mine) return 0; const p = mine.at(s), c = trip.style.crossSection(s); return (p.x - c.x) * c.cs - (p.z - c.z) * c.sn; };
  if (trip.s21.skip && [3, 4, 5, 6, 7, 8, 9, 10].includes(now.seg.to) && !mine) note('不停的站沒有換到中間股', who, now.arr, '');
  const [[, arr0, dep0], [dest, arr1, dep1]] = now.times;
  // 在有通過線的中間站加驗到 420 m，包含舊版在停點後 200 m 以外沒有驗到的併線。
  const checkTo = trip.s90b + (dest >= 3 && dest <= 10 ? NEAR[1] : 200);
  // 直接由班表找待避期間通過的同向車，不能依賴顯示中的名單，否則整班漏畫也過關。
  const passes = dep1 > arr1 ? G.trains.filter(other => {
    if (other.dir !== t.dir || other.st.some(([j]) => j === dest)) return false;
    const when = H.times(G, other, dest)?.[0];
    return when >= arr1 && when <= dep1;
  }) : [];
  sum.overtakes += passes.length;
  sum.legs++; if (trip.s21.skip) sum.passed++;
  if (!state.encounters.length && !passes.length) { update.dispose?.(); continue; }
  let was = null;
  // 兩站附近與會車前後每秒看一次
  for (let q = Math.max(dep0 - (map ? 90 : 4), arr0); q <= dep1 + (map ? 90 : 0); q++) {
    const eye = eyeAt(q); if (eye === null || eye < -5 && !trip.s21.passed && q < dep0 - 4) continue;
    const close = eye < 1500 || eye > trip.length - 2500 || state.encounters.some(e => Math.abs(e.T - q) < 14); if (!close) { was = null; continue; }
    clock = q;
    const frame = {t:0, s:eye, night:0, rain:0}, pending = state.root.children.length;
    update(frame);
    // 真實瀏覽器兩幀之間會完成建模 Promise，離線同步跑整段則可能漏掉中途才進視野的車。
    await Promise.resolve();
    if (!was || pending !== state.root.children.length) update(frame);
    const seen = new Map();
    for (const g of state.root.children) {
      if (!g.visible) continue; const no = g.name.slice(3), o = G.trains.find(x => x.n === no), same = o.dir === t.dir;
      for (const [k, car] of g.children.entries()) {
        if (!car.visible) continue; const P = new T.Vector3().setFromMatrixPosition(car.matrix); let s = eye, best = 1e9;
        for (let step = 200, lo = eye - 1400, hi = eye + 1400; step >= 1; step /= 5) { for (let x = lo; x <= hi; x += step) { const c = trip.style.crossSection(x), d = Math.hypot(P.x - c.x, P.z - c.z); if (d < best) { best = d; s = x; } } lo = s - step; hi = s + step; }
        const c = trip.style.crossSection(s), lat = (P.x - c.x) * c.cs - (P.z - c.z) * c.sn, rails = [0, ...trip.style.neighbors(s, c).map(x => x.delta)], gap = Math.min(...rails.map(x => Math.abs(x - lat)));
        seen.set(no + ' ' + k, {s, lat, same}); same ? sum.same++ : sum.across++;
        if (gap > .8 && trip.kind(s) !== 2) note('離開鋼軌', `${who} 遇 ${no}`, q, `差 ${gap.toFixed(1)} m，橫距 ${lat.toFixed(1)}，車站前後 ${Math.round(Math.min(s, trip.length - s))} m`);
        if (s < eye + 13 && s > eye - LONG - 13 && Math.abs(lat - ownLat(s)) < 3.2) note('碰到本車', `${who} 遇 ${no}`, q, `離車頭 ${Math.round(s - eye)} m，隔 ${(lat - ownLat(s)).toFixed(1)}`);
        if (lat < -.6) note('跑到左邊月台', `${who} 遇 ${no}`, q, `橫距 ${lat.toFixed(1)}`);
        for (const [k2, y] of seen) if (!k2.startsWith(no + ' ') && Math.abs(y.s - s) < 12 && Math.abs(y.lat - lat) < 3.2) note('兩班車相碰', `${who} 遇 ${no}、${k2}`, q, '');
      }
    }
    if (q >= arr1 && q <= dep1) for (const other of passes) {
      const dist = (S.position(G, other, q).s - G1) * trip.length / (G1 - G0);
      if (dist < 0 || dist > NEAR[1]) continue;
      sum.fullFrames++;
      const cars = [...seen.keys()].filter(k => k.startsWith(other.n + ' ')).length;
      if (cars !== 12) note('通過車編組不全', `${who} 遇 ${other.n}`, q, `${cars} / 12 節`);
    }
    if (was) for (const [A, B, what] of [[was.seen, seen, '眼前消失'], [seen, was.seen, '眼前出現']]) for (const [k, x] of A) if (!B.has(k) && x.s - eye > NEAR[0] && x.s - eye < NEAR[1] && x.s > -100 && x.s < checkTo && trip.kind(x.s) !== 2) note(what, `${who} 遇 ${k.split(' ')[0]}`, q, `離車頭 ${Math.round(x.s - eye)} m`);
    if (process.env.TRACE && Math.abs(q - process.env.TRACE) < 5) console.log(hms(q), 'eye', Math.round(eye), 'L', Math.round(trip.length), state.root.children.filter(g => g.name).map(g => `${g.name.slice(3)}${g.visible ? '' : '藏'} ${[...seen].filter(x => x[0].startsWith(g.name.slice(3) + ' ')).map(x => Math.round(x[1].s - eye)).filter((_, k, a) => k === 0 || k === a.length - 1).join('～')}`).join(' ｜ '));
    was = {q, seen};
  }
  // 開列車：scene.js 把本車的開車時刻與秒數歸零，直接給當天第幾秒。畫出來的車要一樣
  for (const {T} of state.encounters) {
    const eye = eyeAt(T), shown = st => { update(st); return state.root.children.filter(g => g.visible).map(g => g.name).join(); }; if (eye === null) continue;
    clock = T; shown({t:0, s:eye, night:0, rain:0}); await new Promise(setImmediate); const {dep, run} = state.pick, ride = shown({t:0, s:eye, night:0, rain:0});
    Object.assign(state.pick, {dep:0, run:0}); const drive = shown({t:T, s:eye, night:0, rain:0}); Object.assign(state.pick, {dep, run});
    if (ride) sum.drive++; if (ride !== drive) note('開列車畫的車不一樣', who, T, `${ride} → ${drive || '沒有'}`);
  }
  update.dispose?.(); sum.slowest = Math.max(sum.slowest, performance.now() - begin);
}
console.log(date, `第 ${part + 1}/${of} 份`, JSON.stringify(sum)); const kinds = {}; for (const k of bad.keys()) { const w = k.split('｜')[0]; kinds[w] = (kinds[w] ?? 0) + 1; } console.log(kinds);
for (const [k, e] of [...bad].slice(0, log ? 400 : 12)) console.log(' ', k, hms(e.t), e.how, `×${e.n}`);
process.exit(bad.size ? 1 : 0);
