// 開列車的「一直開」：不開瀏覽器，看任何車配任何路線是不是都開得動、會不會自己煞車、能不能一直接下去。
// 用法：node scripts/check_drive_roam.mjs            路線接法、每款車 × 每個方向的停車位置、跨系統抽樣各開一趟、環島兩個方向各開一整圈再接下一圈
//       node scripts/check_drive_roam.mjs --all 1/4  每款車 × 每條線各開六站，只跑四份裡的第一份；四份可以同時跑，一份約半分鐘
// 車子自己煞了、開不出去、衝不過一站、接不到下一趟，離開碼就是 1。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (url) => {
  const file = String(url).startsWith('file:') ? fileURLToPath(String(url).split('?')[0]) : null, ok = !!file && fs.existsSync(file), body = ok ? fs.readFileSync(file) : null;
  return { ok, status: ok ? 200 : 404, text: async () => body.toString(), json: async () => JSON.parse(body), arrayBuffer: async () => body, body: ok && new Blob([body]).stream() };
};
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ VEHICLES, SCENE_ONLY, byId, lineStatus }, { openLines, clearStart }, { createTrip }, { loadTrack }, { createPedals }, { onward, wayOf }] =
  await Promise.all(['data/vehicles.js', 'core/journey.js', 'core/trip.js', 'core/track.js', 'core/pedals.js', 'core/roam.js'].map(load));

const bad = [], DT = 1 / 20, DATE = '2026-12-24', all = process.argv.includes('--all'), [part, parts] = (process.argv.find((x) => /^\d+\/\d+$/.test(x)) ?? '1/1').split('/').map(Number), CARS = [...VEHICLES, ...SCENE_ONLY];
const dirIds = fs.readdirSync(path.join(ROOT, 'drive/data/track')).filter((f) => f !== 'index.json').map((f) => f.slice(0, -5));
const start = (dirId, car, from = 0) => ({ mode: 'free', free: 'roam', dirId, fromStop: from, toStop: null, vehicleId: car, consistId: null, service: null, date: DATE, startSec: 36000, weather: 'auto', assist: 'easy', simple: true });

/** plan：(snap) => { go, brake }。開到 until(snap) 為真、換到下一趟、或真的卡住 */
async function drive(config, plan, { until = () => false, limit = 7200, speed = 1 } = {}) {
  const car = { ...byId(config.vehicleId), free: true, roam: true }, run = await clearStart(config, car), lines = await openLines(run, car), input = { power: 0, brake: 0, reverser: 1, emergency: false, holdKmh: null };
  const pedals = createPedals(car), seen = { legs: 0, stops: 0, top: 0, braked: [], heard: {}, m: 0 };
  let next = null, was = null;
  const emit = (type, data = {}) => {
    seen.heard[type] = (seen.heard[type] ?? 0) + 1;
    if (type === 'leg') seen.legs++;
    if (type === 'arrive') seen.stops++;
    if (type === 'onward' || type === 'finish') next = { v: data.v ?? 0, failed: data.failed };
  };
  const trip = createTrip({ vehicle: car, run, lines, config, controls: { input, notch: {} }, weather: () => ({ rain: 0, night: false }), emit });
  const page = (k) => { const l = run.legs[k], t = lines.find((x) => k >= x.first && k <= x.last).track.legs[l.legIndex]; return { ...t, start: t.stopA }; };
  trip.paged(page(0)); trip.keep(true); trip.speed(speed);
  let at = 0, sec = 0, free = 0;
  for (; !next && sec < limit; sec += DT) {
    if (trip.frame(DT).go) trip.paged(page(++at));
    const snap = trip.snap;
    if (!snap) continue;
    if (snap.v > seen.top) seen.top = snap.v;
    if (was !== null && snap.m > was && snap.m - was < 100) seen.m += snap.m - was;
    was = snap.m;
    const { cue, ...pressed } = pedals.step(DT, plan(snap), snap);
    Object.assign(input, pressed, { reverser: 1 });
    // 放開煞車 12 秒之後（長編組的氣軔才鬆得完），行駛中還有煞車力，就是車子自己煞的。林鐵分道折返除外
    free = input.brake || input.park || snap.phase !== 'running' ? 0 : free + DT;
    const force = Math.abs(snap.forces.electric + snap.forces.air);
    if (free > 12 && snap.v > 0.5 && force > 0.01 * car.massT && !snap.leg.turn) { if (seen.braked.length < 3) seen.braked.push(`${snap.leg.from}→${snap.leg.to} ${Math.round(snap.v * 3.6)} km/h ${force.toFixed(0)} kN 離站 ${Math.round(snap.toStop)} m`); }
    if (until(snap, seen)) break;
  }
  return { run, trip, next, seen, sec, config };
}
const holdGo = () => ({ go: true, brake: false });
function judge(name, { seen, next, sec }, { legs = 1, end = false } = {}) {
  const why = [];
  if (seen.braked.length) why.push(`自己煞車：${seen.braked.join('；')}`);
  for (const x of ['fail', 'violation', 'overspeed', 'penalty']) if (seen.heard[x]) why.push(`${x} ${seen.heard[x]} 次`);
  if (next?.failed) why.push('失敗收場');
  if (seen.legs < legs && !next) why.push(`只過了 ${seen.legs} 站（${Math.round(sec)} 秒）`);
  if (end && !next) why.push('沒接到下一趟');
  if (why.length) { bad.push(name); console.log(`✗ ${name}：${why.join('；')}`); }
  return !why.length;
}

async function base() {
// 1. 路線：台鐵從任何一站出發都要接得進環島，其他的開得到底；下一趟的起點要存在
let laps = 0, ends = 0;
for (const dirId of dirIds) {
  const last = (await loadTrack(dirId)).legs.length;
  for (let from = 0; from < last; from++) {
    const run = await clearStart(start(dirId, 'emu3000', from), { ...byId('emu3000'), free: true, roam: true }), next = await loadTrack(run.next.dirId);
    if (!(run.next.fromStop < next.legs.length) || (wayOf(dirId) && !run.lap && !wayOf(run.next.dirId))) { bad.push(dirId); console.log(`✗ ${dirId} 第 ${from} 站：${run.legs.length} 段 → ${JSON.stringify(run.next)}`); }
    run.lap ? laps++ : ends++;
    if (!from) console.log(`${dirId}：${run.legs.length} 段，${run.lap ? '環島' : '到底'}，接 ${run.next.dirId} 第 ${run.next.fromStop} 站`);
  }
}
console.log(`路線：${laps} 個起點會環島，${ends} 個開到底折返`);

// 2. 每款車 × 每個方向：前後兩個停車點要分得開
let pairs = 0;
for (const v of CARS) for (const dirId of dirIds) {
  const track = await loadTrack(dirId, { vehicle: v });
  pairs++;
  track.legs.forEach((l, i) => { if (!(l.stopB - l.stopA > 20)) { bad.push(`${v.id} ${dirId}`); console.log(`✗ ${v.id} ${dirId} 第 ${i} 段只有 ${Math.round(l.stopB - l.stopA)} m`); } });
}
console.log(`停車點：${CARS.length} 款車 × ${dirIds.length} 個方向，共 ${pairs} 組`);

}
if (!all) await base();

// 3. 按住前進開三站，之後放手再過三站
async function hands(car, dirId) {
  let n = 0;
  const r = await drive(start(dirId, car), () => ({ go: n < 3, brake: false }), { until: (snap, seen) => (n = seen.legs) >= 6, limit: 5400, speed: 4 });
  judge(`${car} ${dirId}`, r, { legs: 6 });
  return r;
}
const TRY = [['danhai', 'tra-mountain-a'], ['wenhu', 'tra-taitung-a'], ['700t', 'afr-main-1-a'], ['shinkansen0', 'mrt-BR-a'], ['shinkansen0', 'krtc-C-a'], ['c381', 'tra-pingxi-a'], ['dl45', 'thsr-main-a'], ['emu3000', 'mrt-BL-b'], ['ct273', 'thsr-main-b'],
  ['r200', 'ntdlrt-V-a'], ['xmas-sleigh', 'tra-south-link-a'], ['caf', 'tymc-A-a'], ['airportexpress', 'tra-coast-b'], ['afr-shay', 'tra-west-south-b']].filter(([c]) => byId(c));
for (const [c, d] of all ? CARS.flatMap((v) => dirIds.filter((x) => x.endsWith('-a')).map((x) => [v.id, x])).filter((_, i) => i % parts === part - 1) : TRY) {
  const { seen, sec } = await hands(c, d);
  if (!all) console.log(`${c}（${lineStatus(byId(c), d) ?? '本來開不了'}）${d}：過 ${seen.legs} 站 ${(seen.m / 1000).toFixed(1)} km，最快 ${Math.round(seen.top * 3.6)} km/h，${Math.round(sec / 60)} 分`);
}

if (!all) await rest();
async function rest() {
// 4. 到底折返、分岔、環狀線、環島整圈：接到下一趟，再開兩站
for (const [c, d, from] of [['c371', 'mrt-R-a', 24], ['caf', 'krtc-C-a', 30], ['emu3000', 'tra-shalun-a', 0], ['dl45', 'afr-main-3-a', 0], ['emu3000', 'tra-west-north-b', 34], ['emu800', 'tra-west-north-a', 0], ['emu3000', 'tra-west-north-a', 10], ['temu2000', 'tra-yilan-b', 5]]) {
  let r = await drive(start(d, c, from), holdGo, { limit: 40000, speed: 8 });
  judge(`${c} ${d} 開到底`, r, { end: true });
  if (!r.next) continue;
  const there = onward(r.config, r.run, { v: r.next.v, startSec: Math.round(r.trip.time) % 86400, tally: {} }), then = await drive(there, () => ({ go: false, brake: false }), { until: (snap, seen) => seen.legs >= 2, speed: 4 });
  judge(`${c} ${there.dirId} 接下去`, then, { legs: 2 });
  console.log(`${c} ${d} 第 ${from} 站：${r.seen.legs + 1} 段 ${(r.seen.m / 1000).toFixed(0)} km，${Math.round(r.next.v * 3.6)} km/h 接到 ${there.dirId} 第 ${there.fromStop} 站，放手又過 ${then.seen.legs} 站`);
}

// 5. 自己停站：快到了按住煞車，停妥開門，馬上能走；不想對準也可以半路放開
for (const [c, d] of [['emu3000', 'tra-west-north-a'], ['wenhu', 'tra-taitung-a'], ['700t', 'mrt-R-a'], ['dl45', 'tra-yilan-a']]) {
  let stopped = 0;
  const r = await drive(start(d, c, 2), (snap) => { const near = snap.safety.park && snap.safety.park.brakeIn < 0.1; return { go: !near, brake: !!near }; }, { until: (snap, seen) => (stopped = seen.stops) >= 3, limit: 3600 });
  judge(`${c} ${d} 自己停站`, r, { legs: 2 });
  if (stopped < 3) { bad.push(`${c} ${d}`); console.log(`✗ ${c} ${d}：只停了 ${stopped} 站`); } else console.log(`${c} ${d}：自己停好 ${stopped} 站，${Math.round(r.sec / 60)} 分`);
}
}
console.log(bad.length ? `\n${bad.length} 項不對` : '\n全部通過');
process.exit(bad.length ? 1 : 0);
