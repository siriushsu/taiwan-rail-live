// 開列車的自由模式：不開瀏覽器，讓幾種玩家各跑一趟，看規則有沒有卡住、難度落在哪裡。
// 用法：node scripts/check_drive_free.mjs spark [路線方向 id] [車種 id]
// spark 一格電：亂踩的（從頭按到尾）、照指示的、會滑行的，各能開幾站
// chase 後面有自強號：輕鬆從頭按到尾的、上手照指示的、上手開得急的，各讓過幾班
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (url) => {
  const file = String(url).startsWith('file:') ? fileURLToPath(String(url).split('?')[0]) : null, ok = !!file && fs.existsSync(file), body = ok ? fs.readFileSync(file) : null;
  return { ok, status: ok ? 200 : 404, text: async () => body.toString(), json: async () => JSON.parse(body), arrayBuffer: async () => body, body: ok && new Blob([body]).stream() };
};
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ byId, vehiclesForLine }, { openLines, clearStart }, { createTrip }, { loadTrack }, { createPedals }, { createSteps }, { createScore }, { createSpark }, { createChase }] =
  await Promise.all(['data/vehicles.js', 'core/journey.js', 'core/trip.js', 'core/track.js', 'core/pedals.js', 'core/steps.js', 'core/score.js', 'core/spark.js', 'core/chase.js'].map(load));

const [what = 'spark', only, car] = process.argv.slice(2), DT = 1 / 20, DATE = '2026-12-24';
const usual = (id) => vehiclesForLine(id, { realOnly: true }).sort((a, b) => b.active - a.active)[0] ?? vehiclesForLine(id)[0];

// 三種玩家，都是三顆鈕、輕鬆模式
const PLAYERS = {
  casual: () => ({ go: true }),
  guided: (snap, step) => ({ go: step.point === 'go' || step.ring > 0.3, brake: step.point === 'brake' && !(step.ring > 0.03) }),
  glider: (snap, step, state, mem) => {
    if (snap.phase !== 'running') mem.off = false;
    if (state.reach || snap.v * 3.6 > 0.72 * snap.limit.now) mem.off = true;
    if (snap.v < 6 && !state.reach) mem.off = false;
    return { go: !mem.off && step.point !== 'brake', brake: step.point === 'brake' && !(step.ring > 0.03) };
  },
};

export async function spark(dirId, vehicle, player, { from = 0, log = false } = {}) {
  const to = (await loadTrack(dirId)).legs.length, config = { mode: 'free', free: 'spark', dirId, fromStop: from, toStop: to, vehicleId: vehicle.id, service: null, date: DATE, startSec: 36000, weather: { cloud: 0 }, assist: 'easy', simple: true };
  const run = await clearStart(config, vehicle), lines = await openLines(run, vehicle), input = { power: 0, brake: 1, reverser: 1, emergency: false, holdKmh: null };
  const pedals = createPedals(vehicle), steps = createSteps(), mem = {}, heard = [];
  const use = [];
  let last = null, was = 0, done = null, halts = 0, trip = null, score = null, game = null;
  const emit = (type, data = {}) => {
    score?.event(type, data);
    if (type === 'arrive') halts++;
    if (type === 'charge') trip.drain(false);
    if (type === 'charge' && log) heard.push(`${trip.snap.leg.to} +${Math.round(100 * data.gain)}% ${data.good}`);
    if (type === 'dry') trip.drain(true);
    if (type === 'spent') done = 'spent';
    if (type === 'finish') done = data.failed ? 'failed' : 'end';
  };
  trip = createTrip({ vehicle, run, lines, config, controls: { input, notch: {} }, weather: () => ({ rain: 0, night: false }), emit });
  score = createScore({ assist: 'easy', loco: !!vehicle.loco, run: { tolerance: trip.tolerance, legs: run.legs.map((l, i) => ({ ...l, legIndex: i })) } });
  game = createSpark({ vehicle, run, lines, emit });
  const page = (k) => { const l = run.legs[k], t = lines.find((x) => k >= x.first && k <= x.last).track.legs[l.legIndex]; return { ...t, start: t.stopA }; };
  trip.paged(page(0));
  let at = 0, real = 0, state = {};
  for (; !done && real < 5400; real += DT) {
    const out = trip.frame(DT), snap = Object.assign(trip.snap, { reach: trip.reach });
    if (out.go) trip.paged(page(++at));
    score.feed(snap);
    const stop = score.stopResult();
    if (stop !== last) { last = stop; const s = game.spent, now = s.pull + s.house - s.back; use.push([now - was, game.needs[stop.index], stop.scores.stop]); was = now; }
    state = game.update(snap, stop);
    const step = steps.next(snap), { cue, ...pressed } = pedals.step(DT, player(snap, step, state, mem), snap);
    Object.assign(input, pressed, { reverser: 1 });
    if (cue !== null) emit('cue', { late: cue });
    if (snap.fast === false && !input.power && !input.brake) trip.fast();
  }
  return { halts, km: game.metres / 1000, minutes: real / 60, done, level: state.level, spent: game.spent, heard, use: use.map(([a, b, c]) => `${(a / b).toFixed(2)}/${c}`), needs: game.needs.map((x) => Math.round(100 * x / game.full)) };
}

// 上手：指示叫他煞就煞；開得急的晚一點才按、按得重
const RUNNERS = {
  holder: ['easy', () => ({ go: true })],
  guided: ['own', (snap, step) => ({ go: step.point === 'go' || step.ring > 0.3, brake: step.point === 'brake' && !(step.ring > 0.03) })],
  hurry: ['own', (snap, step, mem) => {
    const late = snap.leg.stops && snap.v > 4 && snap.toStop > snap.v * snap.v / 2 / 0.78 + 25;
    return { go: step.point !== 'brake' && snap.v * 3.6 < snap.limit.now - 2 && !(snap.toStop < 120 && snap.v > 4), brake: step.point === 'brake' && !late && !(step.ring > 0.03) };
  }],
};
export async function chase(dirId, vehicle, [assist, player], { from = 0, random = Math.random, log = false } = {}) {
  const to = (await loadTrack(dirId)).legs.length, config = { mode: 'free', free: 'chase', dirId, fromStop: from, toStop: to, vehicleId: vehicle.id, service: null, date: DATE, startSec: 36000, weather: { cloud: 0 }, assist, simple: true };
  const run = await clearStart(config, vehicle), lines = await openLines(run, vehicle, { chased: true }), input = { power: 0, brake: 1, reverser: 1, emergency: false, holdKmh: null };
  const pedals = createPedals(vehicle), steps = createSteps(), heard = [];
  let done = null, halts = 0, trip = null, state = {}, real = 0, at = 0, stuck = 0;
  const emit = (type, data = {}) => {
    if (type === 'arrive') halts++;
    if (type === 'passed') heard.push(`${trip.snap.leg.to}讓過第 ${data.n} 班（${Math.round(real / 60)} 分）`);
    if (type === 'caught') done = 'caught';
    if (type === 'fail') heard.push('失敗 ' + data.reason);
    if (type === 'finish') done = data.failed ? 'failed' : 'end';
  };
  trip = createTrip({ vehicle, run, lines, config, controls: { input, notch: {} }, weather: () => ({ rain: 0, night: false }), emit });
  const game = createChase({ vehicle, run, lines, emit, random });
  const page = (k) => { const l = run.legs[k], t = lines[0].track.legs[l.legIndex]; return { ...t, start: t.stopA }; };
  trip.paged(page(0));
  for (; !done && real < 5400; real += DT) {
    const out = trip.frame(DT), snap = Object.assign(trip.snap, { reach: trip.reach });
    if (out.go) trip.paged(page(++at));
    state = game.update(snap);
    trip.calm(state.passing);
    stuck = Math.abs(snap.v) < 0.05 ? stuck + DT : 0;
    if (stuck > 600) { done = 'failed'; heard.push(`卡住：${JSON.stringify({ phase: snap.phase, leg: snap.leg.from + '→' + snap.leg.to, toStop: snap.toStop, red: snap.red, late: snap.late, guest: lines[0].guest, m: snap.m, state })}`); }
    const step = steps.next(snap), { cue, ...pressed } = pedals.step(DT, player(snap, step), snap);
    Object.assign(input, pressed, { reverser: 1 });
    if (snap.fast === false) trip.fast();
  }
  if (log) console.log('  ' + heard.join('、') + (done === 'caught' ? `｜在 ${trip.snap.leg.from}→${trip.snap.leg.to} 被追到` : ''));
  return { halts, passed: game.passed, km: game.metres / 1000, minutes: real / 60, done, yards: game.yards.length, tight: game.tight };
}

if (what === 'chase') {
  const ids = only ? [only] : ['tra-yilan-a', 'tra-yilan-b', 'tra-mountain-a', 'tra-mountain-b', 'tra-west-north-a', 'tra-west-north-b'];
  for (const id of ids) for (const [name, player] of Object.entries(RUNNERS)) {
    const vehicle = car ? byId(car) : usual(id), r = await chase(id, vehicle, player, { log: !!only });
    console.log(`${id} ${vehicle.id} ${name}：讓過 ${r.passed} 班 ${r.halts} 站 ${r.km.toFixed(1)} km 實玩 ${r.minutes.toFixed(1)} 分 ${r.done}｜最近 ${Math.round(r.tight)} m`);
    if (!r.done || r.done === 'failed') { console.log('  ✗ 沒有正常結束'); process.exitCode = 1; }
  }
}
if (what === 'spark') {
  const ids = only ? [only] : ['mrt-R-a', 'mrt-BL-b', 'mrt-G-a', 'krtc-KO-a', 'krtc-C-a', 'mrt-BR-b', 'mrt-Y-a', 'tmrt-TG-a', 'ntdlrt-VB-b', 'tymc-A-a', 'tra-yilan-a', 'tra-mountain-a', 'tra-pingxi-a', 'tra-south-link-b', 'thsr-main-a', 'afr-main-1-a'];
  for (const id of ids) {
    const vehicle = car ? byId(car) : usual(id);
    for (const [name, player] of Object.entries(PLAYERS)) {
      const r = await spark(id, vehicle, player, { log: !!only }), s = r.spent, all = s.pull + s.house;
      console.log(`${id} ${vehicle.id} ${name}：${r.halts} 站 ${r.km.toFixed(1)} km 實玩 ${r.minutes.toFixed(1)} 分 ${r.done}｜出力 ${Math.round(100 * s.pull / all)}% 車燈冷氣 ${Math.round(100 * s.house / all)}% 收回 ${Math.round(100 * s.back / all)}%`);
      if (only) console.log(`  ${r.heard.join('、')}\n  用掉／省著開 ${r.use.join(' ')}\n  各段要 ${r.needs.join(' ')}`);
      if (!r.done || r.done === 'failed') { console.log('  ✗ 沒有正常結束'); process.exitCode = 1; }
    }
  }
}
