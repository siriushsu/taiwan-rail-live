// 開列車：車窗外同方向的列車（停在站裡讓它先過、或它停著讓本車過）離線從頭開到尾，一節一節量。
// 慢車要在側線、快車要從正線過（passing-tracks.mjs 有的站），要走在畫得出來的軌道上，不碰本車、對向車和月台，也不在眼前憑空消失或冒出來。走不通的站不畫，列出來。
// 用法：node scripts/check_drive_passing.mjs [tra-yilan-a …] [--log]              每個班表上有待避的站都試一次
//       node scripts/check_drive_passing.mjs --replay <json> [tra-yilan-a …] [--log]   把那一天的挑戰一班一班真的開完
//       json 的存法見 check_drive_duty.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, ''), args = process.argv.slice(2), log = args.includes('--log');
const file = args.includes('--replay') ? args.splice(args.indexOf('--replay'), 2)[1] : null, only = args.filter((x) => !x.startsWith('--'));
process.argv.length = 2;
const OWN = 2.9, OFF = .8, STRAY = 1.6, HALF = 1.45, EDGE = .3, OWNLEN = 165;   // 碰到本車的橫距、離軌道多遠算在併線、站裡最多差多少、車寬一半、伸進月台多深才算、本車多長
const NEAR = [-120, 260];                                 // 離車頭多近算「在眼前」
const replay = file && JSON.parse(fs.readFileSync(file)), trips = replay && await import('./check_drive_trips.mjs'), read = globalThis.fetch;   // 它會換掉 fetch，要先載入
globalThis.fetch = async (u) => {
  const date = /delay-replay\?date=(.*)$/.exec(u)?.[1];
  if (date) return { ok: date === replay?.day, status: 200, json: async () => replay };
  return /\/tra\/runtime\/fleet\//.test(u) ? { ok: true, json: async () => JSON.parse(fs.readFileSync(/manifest/.test(u) ? root + '/rail-3d/assets/blender-map-v1/manifest.json' : fileURLToPath(u), 'utf8')) } : read(u);
};
const drive = replay && await rides();
globalThis.location = { search: '?meet90=1&hud90=0&drive=1' };
globalThis.window = globalThis;
globalThis.train136 = { make: async (spec) => ({ cars: spec.cars.map(() => ({ object: Object.assign(new T.Object3D(), { matrixAutoUpdate: false }) })) }), dimensions: (m) => m };
const T = await import('../ride/tra/runtime/three.js'), S = await import('../ride/tra/runtime/fleet/service.mjs');
const { loadCab, loadPlatforms, readJoints, readYards, readMapYards } = await import('./lib/ride-map-yards.mjs'), { rails } = await import('./lib/ride-cab-day.mjs');
const { around } = await import('../ride/tra/runtime/trip/joint.mjs'), { passing } = await import('../ride/tra/runtime/trip/passing-tracks.mjs'), { passingTrack } = await import('../ride/tra/runtime/trip/station-tracks.mjs'), { mount90, prepare } = await import('../ride/tra/runtime/fleet/meet90.js');
await prepare('tra-yilan-a', 0);                          // 先把車模目錄讀進來
const cab = loadCab(root), joints = readJoints(root), scene = loadPlatforms(root, { scene: true }), plats = loadPlatforms(root), yards = { yards1221: readYards(root), yardsMap: readMapYards(root + '/ride/tra/yards-map.js') };
const state = globalThis.meet90; let list = null, wanted = []; Object.defineProperty(state, 'encounters', { get: () => list, set(x) { x.splice(0, x.length, ...wanted); list = x; } });
// 哪一班是我：快車在慢車開車前一分鐘內才過，也不能被當成我自己那班
{
  const { tracksOf } = await import('../drive/core/passing.js'), leg = (legIndex, dep, arr) => ({ dirId: 'x', legIndex, dep, arr });
  const slow = [leg(0, 0, 480), leg(1, 810, 1200)], fast = [leg(0, 500, 753), leg(1, 753, 900)], ask = (mine, list, no) => tracksOf(mine, list, no).get(1), S1 = { no: '1', legs: slow }, F2 = { no: '2', legs: fast };
  for (const [what, got, want] of [['照車次，慢車', ask(slow, [S1, F2], '1'), 'wait'], ['照車次，快車', ask(fast, [S1, F2], '2'), 'main'], ['沒車次，慢車', ask(slow, [S1, F2]), 'wait'], ['沒車次，快車', ask(fast, [S1, F2]), 'main'], ['只有自己', ask(slow, [S1]), null], ['晚 30 秒的自己', ask(slow.map((l) => ({ ...l, dep: l.dep + 30, arr: l.arr + 30 })), [S1]), null]])
    if (got !== want) { console.error(`走哪一股排錯了：${what} 應該是 ${want}，算成 ${got}`); process.exit(1); }
}
const clock = (t) => new Date(t * 1000).toISOString().slice(11, 19);

/** 蓋好一段站間，回傳每一格要量的函式。tracks 是本車每一站走哪一股 [站序, wait／main] */
async function open(id, leg, { G, own, dir, date, t, s, tracks = new Map(), through }) {
  const legs = cab.line(id).stations.slice(1).map((_, i) => ({ line: id, leg: i, index: i, serviceNo: 'drive', a: { stop: i !== through, track: tracks.get(i) ?? null }, b: { stop: i + 1 !== through, track: tracks.get(i + 1) ?? null } }));
  const { trip, stops } = scene(id, leg, yards, around(joints, legs, leg)), st = cab.lines.get(id).stations; stops.own = own;
  globalThis.stop90 = { own, leg: (...x) => stops.leg(...x), index: (d, n) => cab.lines.get(d).stations.findIndex((q) => q.name === n), stopFor: (...x) => stops.stopFor(...x) };
  const at = (n) => G.stations.findIndex((q) => q.name === st[n].name), seg = { from: at(leg), to: at(leg + 1), dir };
  Object.assign(state, { G, routeId: trip.id, i: trip.i, pick: { t: { n: 'drive', dir, m: -1, d: '', st: G.stations.map((_, k) => [k, -1e7 + k * dir * 1e4, -1e7 + k * dir * 1e4, 1]) }, seg, date, dep: 0, run: 0 } });
  let eye = s; trip.clock = () => ({ s: eye, v: 0 });
  const update = await mount90(new T.Scene(), trip, () => null); update({ t, s, night: 0, rain: 0 }); await new Promise((r) => setTimeout(r));   // 車身要先備好
  const p = stops.leg(trip.id, trip.i), ends = [p.a, trip.length + p.b], cut = new Map(), same = new Set(list.filter((e) => e.passes).map((e) => 'A9 ' + e.train));
  const walls = plats(id, leg, yards, around(joints, legs, leg)).filter((q) => q.side).map((q) => ({ ...q, ...q.widths() })).filter((q) => q.count);
  let was = new Map();
  return { trip, ends, close: () => update.dispose?.(), step(now, s0, note) {
    eye = s0; update({ t: now, s: eye, night: 0, rain: 0 });
    const is = new Map(), groups = state.root.children.filter((g) => g.visible), spot = new Map();
    for (const g of groups) g.children.forEach((o, i) => { if (o.visible) spot.set(o, new T.Vector3().setFromMatrixPosition(o.matrix)); });
    for (const g of groups) g.children.forEach((o, i) => {
      const P = spot.get(o); if (!P) return; let best = null;
      const look = (from, to, step) => { for (let q = Math.max(-1200, from); q < to; q += step) { const c = cut.get(q) ?? cut.set(q, trip.style.crossSection(q)).get(q), d = Math.hypot(P.x - c.x, P.z - c.z); if (!best || d < best.d) best = { s: q, d, c }; } };
      look(Math.floor((eye - 800) / 40) * 40, eye + 1400, 40); look(best.s - 40, best.s + 41, 4);
      const { c } = best, lat = (P.x - c.x) * c.cs - (P.z - c.z) * c.sn, mine = same.has(g.name), who = g.name.slice(3); is.set(g.name + ' ' + i, { s: best.s, lat });
      if (!mine) return;
      const gap = Math.min(Math.abs(lat), ...rails(trip, best.s).map((q) => Math.abs(q.lat - lat)));
      note.car({ who, s: best.s, lat, gap });
      if (best.s < eye + 12 && best.s > eye - own - 12 && Math.abs(lat) < OWN) note.bad('碰到本車', who, now, `離車頭 ${Math.round(best.s - eye)} m`);
      if (gap > STRAY && ends.some((e) => best.s > e - own - 30 && best.s < e + 30)) note.bad('站裡離開軌道', who, now, `差 ${gap.toFixed(1)} m，橫距 ${lat.toFixed(1)}`);
      for (const w of walls) { if (best.s > w.from && best.s < w.to && lat * w.side + HALF > w.d + EDGE && lat * w.side - HALF < w.d + w.narrow - EDGE) note.bad('壓到月台', who, now, `${w.name} 橫距 ${lat.toFixed(1)}，離停車點 ${Math.round(best.s - w.s)} m`); }
      for (const x of groups) if (x !== g) for (const q of x.children) { const Q = spot.get(q); if (Q && Q.distanceTo(P) < 11 && Math.abs((Q.x - P.x) * c.cs - (Q.z - P.z) * c.sn) < 2.6) note.bad('碰到別班車', who, now, x.name.slice(3)); }
    });
    // 露天、離車頭不遠，上一格還在、這一格不見了（或反過來）
    const born = (no) => G.trains.some((x) => x.n === no && [x.st[0][1], x.st.at(-1)[2]].some((q) => Math.abs(q - now) < 45));   // 這一站才編好開出來、或開到終點收班
    const edge = (key, q) => !same.has(key.replace(/ \d+$/, '')) && (q.s < -110 || q.s > trip.length + 170);   // 對向車只畫到車站外這麼遠
    const pop = (a, b, what) => { for (const [key, q] of a) if (!b.has(key) && !edge(key, q) && !born(key.slice(3).replace(/ \d+$/, '')) && q.s - eye > NEAR[0] && q.s - eye < NEAR[1] && trip.kind(q.s) !== 2) note.bad((same.has(key.replace(/ \d+$/, '')) ? '' : '對向車') + what, key.slice(3).replace(/ \d+$/, ''), now, `離車頭 ${Math.round(q.s - eye)} m，橫距 ${q.lat.toFixed(1)}`); };
    if (was.size || is.size) { pop(was, is, '眼前消失'); if (this.ran) pop(is, was, '眼前冒出'); } was = is; this.ran = true;
  } };
}
const notes = () => { const seen = new Map(), cars = []; return { cars, seen, car: (x) => cars.push(x), bad(what, who, t, how) { const k = what + ' ' + who, e = seen.get(k); if (e) { e.n++; e.b = t; } else seen.set(k, { n: 1, a: t, b: t, how }); } }; };
const tell = (n) => [...n.seen].map(([k, e]) => `${k}（${clock(e.a)}${e.b > e.a ? '～' + clock(e.b) : ''} ${e.how}）`).join('、');
const sum = { runs: 0, none: 0, off: 0, hit: 0 }, kinds = {}, lanes = {};
const done = (name, n, extra = '') => { sum.runs++; for (const k of n.seen.keys()) { const w = k.split(' ')[0]; kinds[w] = (kinds[w] ?? 0) + 1; } const red = [...n.seen.keys()].some((k) => !k.startsWith('對向車')); if (red) sum.hit++; if (log || extra || red) console.log(`${red ? '✗ ' : '  '}${name} ${extra}${tell(n)}`); };   // 對向車只畫到車站外兩百公尺、單線沒有側線的地方不畫，本來就會忽然出現，只列出來

if (drive) await whole(); else await stations();
console.log(`${sum.runs} 次：${drive ? '' : `旁邊沒有別股可走、不畫的 ${sum.none}，中途併線的 ${sum.off}，`}有問題的 ${sum.hit}`, kinds, drive ? '' : lanes);
process.exit(sum.hit ? 1 : 0);

async function stations() {
  for (const id of cab.ids.filter((x) => !only.length || only.includes(x))) {
    const G = JSON.parse(fs.readFileSync(`${root}/ride/tra/runtime/fleet/data/${id.slice(0, -2)}.json`)), dir = G.routes.b === id ? -1 : 1, st = cab.lines.get(id).stations;
    G.resolvedDate = 'x'; G.dates = ['x']; for (const t of G.trains) t.days = t.m;
    const calls = G.trains.filter((t) => t.dir === dir).flatMap((t) => t.st.map(([k, a, d]) => ({ t, k, a, d })));
    for (let j = 0; j < st.length; j++) {
      const k = G.stations.findIndex((s) => s.name === st[j].name), here = calls.filter((c) => c.k === k);
      const pairs = here.flatMap((slow) => here.filter((fast) => fast.t.days & slow.t.days && fast.a > slow.a && fast.d < slow.d).map((fast) => ({ slow, fast })));
      if (!pairs.length) continue;
      for (const [leg, end] of [[j - 1, 1], [j, 0]]) for (const role of ['停著讓', '開過去']) {
        if (leg < 0 || leg > st.length - 2) continue;
        const { slow, fast } = pairs[0], own = role === '停著讓' ? slow : fast, other = role === '停著讓' ? fast : slow;
        wanted = [{ train: other.t.n, s: 0, T: 0, passes: { at: [k], first: role === '開過去' ? [k] : [] } }, ...G.trains.filter((o) => o.dir !== dir && o.days & own.t.days & other.t.days && o.st.some(([q, a, d]) => q === k && a < fast.d + 90 && d > fast.a - 90)).map((o) => ({ train: o.n, s: 0, T: 0 }))];
        for (const t of G.trains) t.m = +(t === own.t || t === other.t || t.dir !== dir && !!(t.days & own.t.days & other.t.days));   // 同車次不同日的別混進來
        const begin = Math.max(fast.a - 60, role === '開過去' ? slow.a : 0), n = notes(), way = await open(id, leg, { G, own: OWNLEN, dir, date: 'x', t: begin, s: 0, tracks: new Map([[j, role === '停著讓' ? 'wait' : 'main']]), through: role === '開過去' ? j : null }), stop = way.ends[end], waits = [0, 1].map((x) => x === end && role === '開過去'); let beside = false, side = 0, goal = 0;
        for (let sec = begin; sec <= Math.min(fast.d + 60, slow.d); sec += 1) {
          const eye = role === '開過去' ? stop + (sec - fast.a) * 20 : stop; if (eye < -100 || eye > way.trip.length + 400) continue;
          n.cars.length = 0; way.step(sec, eye, n);
          for (const x of n.cars) if (x.s < eye + 12 && x.s > eye - OWNLEN + 20) { beside = true; const g = way.trip.passing?.(x.s, waits) ?? 0; if (Math.abs(x.lat - g) >= Math.abs(side - goal)) { side = x.lat; goal = g; } } if (n.cars.some((x) => x.gap > OFF)) n.off = true;
        }
        // 對方該在哪一股：快車走正線，等的車在側線。照原股停的兩班車隔著同一條折線量，差一公尺半以內
        const plan = role === '停著讓' ? passing[`${id}/${j}`] : passing[`${id}/${j}`] && passingTrack(`${id}/${j}`, 'main', false), key = !plan ? '沒有資料' : !beside ? '不畫' : Math.abs(side - goal) < 1.5 ? '對' : '不對'; lanes[key] = (lanes[key] ?? 0) + 1;
        if (key === '不對') n.bad('走錯股', other.t.n, begin, `橫距 ${side.toFixed(1)}，應該 ${goal.toFixed(1)}`);
        if (!beside) sum.none++; if (n.off) sum.off++;
        done(`${id} ${st[j].name} ${end ? '到站' : '開車'} ${role} ${other.t.n}`, n, beside ? log ? `旁邊 ${side.toFixed(1)} m${n.off ? '，有併線' : ''} ` : '' : '旁邊不畫 '); way.close();
      }
    }
  }
}

// 那一天的挑戰先用自動駕駛開完，記下每一秒本車在哪、其他車晚了多少
async function rides() {
  const { ride } = trips, { listDuties, loadDay } = await import('../drive/core/duty.js'), { byId } = await import('../drive/data/vehicles.js'), { rideReplay } = await import('../drive/core/journey.js');
  await loadDay(replay.day); const out = [];
  for (const id of only.length ? only : fs.readdirSync(root + '/drive/data/track').filter((f) => f.startsWith('tra-')).map((f) => f.slice(0, -5))) for (const d of (await listDuties({ dirId: id, date: replay.day })).list) {
    let lines; const v = byId(d.service.vehicleId), made = { mode: 'service', dirId: id, fromStop: d.from, toStop: d.to, span: d.span, service: d.service, vehicleId: v.id, date: replay.day, assist: v.loco ? 'standard' : 'real', duty: { date: replay.day } }, rows = []; let last = -9, run, late = new Map();
    await ride(id, v, { made, assist: made.assist, watch(snap, input, x) {
      run = x.run; lines = x.lines; if (snap.safety.warn === 'vigilance' || snap.safety.lamps.ack) for (const l of x.lines) l.safety.ack();
      if (snap.t - last < 1) return; last = snap.t; const k = run.legs[snap.leg.index].legIndex, line = x.lines[0];
      rows.push({ t: snap.t, k, s: snap.m - line.track.stations[k].m, late: late = new Map([...late, ...line.blocks.trains().filter((q) => q.late).map((q) => [q.no, q.late])]) });
    } });
    out.push({ id, d, v, rows, run, lines, real: await rideReplay(run) });
  }
  return out;
}
async function whole() {
  for (const { id, d, v, rows, run, lines, real } of drive) {
    const G = JSON.parse(fs.readFileSync(`${root}/ride/tra/runtime/fleet/data/${id.slice(0, -2)}.json`)), dir = G.routes.b === id ? -1 : 1, n = notes(); G.resolvedDate = replay.day;
    for (const t of [...G.trains]) { const got = real.times(t.n, t.st.map(([k, a, b]) => [G.stations[k].name, a, b])); if (got === false) G.trains.splice(G.trains.indexOf(t), 1); if (got) t.st = t.st.map(([k, , , how], i) => [k, ...got[i], how]); t.plan = t.st; }
    let k = null, way;
    for (const r of rows) {
      for (const t of G.trains) { const late = r.late.get(t.n); if (late) t.st = t.plan.map(([q, a, b, how]) => [q, a + late, b + late, how]); }
      if (r.k !== k) { way?.close(); k = r.k; wanted = beside(G, S.segment(G, id, k), real.legs[run.legs.findIndex((l) => l.legIndex === k && l.dirId === id)], d.service.no, r.t); way = await open(id, k, { G, own: v.lengthM, dir, date: replay.day, t: r.t, s: r.s, tracks: lines[0].tracks }); }
      n.cars.length = 0; way.step(r.t, r.s, n);
    }
    way?.close(); done(`${id} ${d.service.no} ${run.legs[0].from}→${run.legs.at(-1).to}`, n);
  }
}
// 跟 ride/runtime/modules/drive/scene.js 挑鄰車的規則相同
function beside(G, { from, to, dir }, mineReal, no, hour) {
  const lo = Math.min(from, to), hi = Math.max(from, to), spans = (k, next) => next && Math.min(k, next[0]) < hi && Math.max(k, next[0]) > lo;
  const here = ({ plan: st }) => st.filter(([k], n) => k === from || k === to || spans(k, st[n - 1]) || spans(k, st[n + 1])), mine = [[from, ...mineReal[0]], [to, ...mineReal[1]]];
  const where = (at, test) => at.filter(([k, arr, dep]) => mine.some(([j, a, d]) => j === k && test(arr, dep, a, d))).map(([k]) => k), both = (arr, dep, a, d) => arr <= d && dep >= a, first = (arr, dep, a) => arr < a;
  return G.trains.map((t) => ({ t, at: here(t) })).filter(({ t, at }) => at.length && (t.dir === dir ? t.n !== no && where(at, both).length : at[0][1] < hour + 3600 && at.at(-1)[2] > hour - 60))
    .sort((p, q) => p.at[0][1] - q.at[0][1]).map(({ t, at }) => ({ train: t.n, s: 0, T: 0, ...(t.dir === dir && { passes: { at: where(at, both), first: where(at, first) } }) }));
}
