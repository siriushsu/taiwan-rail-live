// 離線重演車窗：用車窗自己的模組，把某班車某段時間每一刻「車窗擺出來的車」一格一格交出來。
// scripts/verify_ride_cab_day.mjs 拿它量整天；要看某一刻為什麼這樣排也用它。
import fs from 'node:fs';
import {loadCab, readJoints, readMapYards, sceneFactory, section} from './ride-map-yards.mjs';
import {readDay, tripMaker, loadMap, dayRuns, spots} from './ride-map-day.mjs';

// 某一格本線以外畫出來的股道，與 meet-map.mjs 的 rails(r) 相同：主程式鄰股、補畫股道
export function rails(t, r) {
  const h = t.style.crossSection(r), out = t.style.neighbors(r, h).filter(n => n.type.gauge === 1067 || n.type.gauge == null).map(n => ({lat: n.delta, dy: n.y - h.y, id: n.path}));
  for (const n of t.yardRails1221?.(r, h) || []) out.push({lat: n.delta, dy: n.rise || 0, id: n.path});
  return out;
}

// 一節車是直的，前後轉向架壓在股道上，過道岔與彎道時車角會掃到股道外側。c 這班車停在各種前後位置時，車身中線在 r 這個橫斷面會掃過的橫距 [最左, 最右]
const HALF = 9.8, BOGIE = 7;
export function sweep(S, c, r) {
  const o = S.section(r); let lo = Infinity, hi = -Infinity;
  const spot = x => { const d = c.lat(x); if (d == null) return null; const s = S.section(x), e = s.E + s.cs * d - o.E, n = s.N + s.sn * d - o.N; return [n * o.cs - e * o.sn, e * o.cs + n * o.sn]; };
  for (let m = Math.ceil(Math.max(c.a + HALF, r - HALF - 2)); m <= Math.min(c.b - HALF, r + HALF + 2); m += 2) {
    if (!c.inside(m + BOGIE) || !c.inside(m - BOGIE) || c.rock?.(m)) continue; const p = spot(m + BOGIE), q = spot(m - BOGIE); if (!p || !q || Math.abs(p[0] + q[0]) / 2 > HALF) continue;
    const y = p[1] - p[0] * (q[1] - p[1]) / (q[0] - p[0]); if (y < lo) lo = y; if (y > hi) hi = y;
  }
  return [lo, hi];
}

const READY = 20;
export async function cabDay({root, dir, date, modules = root + '/ride/tra/runtime'}) {
  const mod = f => import(modules + '/' + f);
  const convoys = await mod('fleet/convoy.mjs'), lanes = await mod('fleet/lanes.mjs'), {around} = await mod('trip/joint.mjs'), {steer} = await mod('trip/feed.mjs'), {compile} = await mod('trip/c15m-model.mjs'), {pointAt} = await mod('trip/track.mjs');
  const J = readDay(dir, date), M = await loadMap(root), cab = loadCab(root), joints = readJoints(root), make = tripMaker(root), runs = dayRuns(J, M), spot = spots(J, M), scene = sceneFactory(root, cab, {extra: readMapYards(root + '/ride/tra/yards-map.js')});
  const scenes = new Map(), catalog = [...cab.lines.values()], raw = new Map(), live = new Map(), count = {lost: 0};
  // 車窗原始線形（未經曲線修正），本車投影用的就是這一份
  const pathOf = id => { if (!raw.has(id)) raw.set(id, JSON.parse(fs.readFileSync(root + '/ride/tra/runtime/lines/' + id + '.js', 'utf8').slice('window.railPath='.length).replace(/;\s*$/, ''))); return raw.get(id); };
  const memo = f => { const m = new Map(); return r => { let x = m.get(r); if (x === undefined) m.set(r, x = f(r)); return x; }; };
  function sceneOf(legs, i) {
    const {line, leg} = legs[i], ends = around(joints, legs, i); let v = scenes.get(ends.id); if (v) return v;
    const t = scene(line, leg, ends);
    scenes.set(ends.id, v = {name: line.slice(4), a: t.a.name, b: t.b.name, length: t.length, end: t.style.trackEnd, section: memo(r => section(t.L, t.a.s + r)), rails: memo(r => rails(t, r)), bored: memo(r => t.kind(r) === 2 ? lanes.bore(t.style.boreOffset(r)) : null)}); return v;
  }
  // 某一刻地圖上所有的車
  function at(sec) {
    let v = live.get(sec); if (v) return v; v = [];
    for (const t of J.trains) { const p = t.count && J.sec(t, sec); if (!p) continue; const run = runs.at(t, sec); if (!run) { count.lost++; continue; } const n = J.sec(t, sec + 1), [x, y] = spot(p.route, p.chain); v.push({t, p, x, y, car: {run, sec: J.clock(t, p), hold: !!n && J.clock(t, n) - J.clock(t, p) < .2, frozen: !!n && J.clock(t, n) - J.clock(t, p) < .01}}); }
    live.set(sec, v); if (live.size > 2000) live.delete(live.keys().next().value); return v;
  }
  // 從 from 到 to 每 step 秒一格。each＝{sec, me, all 地圖上的車, l 站間, road, S 場景, convoy, changed 換場景（on 接著上一個場景走，不是瞬移）, ends 車窗裡本車的 [車頭, 車尾]（沒有資料時 null）, leap, bodies 擺出來的鄰車, keep 要有車身的車（車次 → {run, d 離本車幾公尺}）}
  function* frames(O, from, to, step) {
    if (!O.count) return; const first = J.at(O, 0).sec, last = J.at(O, O.count - 1).sec; if (last < from || first >= to) return;
    const {plan, legs} = make(O); if (!legs.length) return;
    const model = compile(plan, catalog, new URLSearchParams({line: legs[0].line, stop: legs[0].leg})), road = steer(model, model.parts.map(p => pathOf(p.line)), joints);
    let index = -1, S, convoy = null, seen = -1e9, run = null, since = 0;
    for (let sec = Math.max(from, first); sec < Math.min(to, last); sec += step) {
      const all = at(sec).map(o => o.t === O ? {...o, car: {...o.car, hold: o.car.frozen}} : o), me = all.find(o => o.t === O); if (!me) { index = -1; convoy = null; continue; }
      if (run !== me.car.run) road.follow(run = me.car.run);
      const raw = Math.max(model.legs[0].a.depSec + model.legs[0].start, Math.min(model.legs.at(-1).b.arrSec + model.legs.at(-1).hold, me.car.sec)), l = model.legs.find(l => raw < l.b.arrSec + l.hold) || model.legs.at(-1);
      let changed = null;
      if (l.index !== index) {
        const near = sec - seen < 30, old = near && Math.abs(l.index - index) === 1 ? convoy : null, back = l.index < index; index = l.index; S = sceneOf(legs, index); convoy = convoys.createConvoy(S, back ? null : old); if (back && old) convoy.adopt(old, -convoy.length);
        changed = {on: !!old}; since = sec;
      }
      // 車窗換景後要過一會兒才備妥下一個站間
      if (sec - since === READY && legs[index + 1]) convoy.extend(sceneOf(legs, index + 1));
      const others = all.filter(o => o !== me && Math.abs(o.x - me.x) < 9000 && Math.abs(o.y - me.y) < 9000).map(o => o.car), back = c => ({...c, sec: c.sec - .1});
      seen = sec; const q = performance.now(), {me: ends, leap, bodies, keep} = convoy.step(sec, me.car, others);
      // 真實頁面每收一包資料，時鐘會往回退零點幾秒。退這一點不能當成瞬移，否則安排好的全部重來
      if (sec % 60 < step) { const x = convoy.step(sec - .1, back(me.car), others.map(back)); if (x.leap || x.bodies.some(c => c.leap)) throw Error(`${date} ${sec} ${O.no}：時鐘退 0.1 秒就被當成瞬移`); }
      yield {sec, first, O, me, all, raw, l, road, run, S, convoy, changed, ends, leap, bodies, keep, took: performance.now() - q};
    }
  }
  return {J, at, frames, count, convoys, lanes, pointAt, sweep};
}
