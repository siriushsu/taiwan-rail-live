// 開列車：停在無電區（台鐵的中性區間）裡的人，出不出得去。不開瀏覽器。
// 用法：node scripts/check_drive_neutral.mjs [路線方向…]
//   每個有無電區的方向、每個難度：開進去、煞停在正中間，再照平常的方法起步，要開得出去，畫面要有一句說怎麼做；
//   標準與實車從無電區前 200 公尺停下來，照提示起步，也要過得去。另外核對帶電通過照樣跳電、記一次違規，滑行通過沒事。
// 有一項不對，離開碼就是 1。
const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'matches' ? false : stub()), apply: () => stub(), set: () => true });
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, document: { documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: stub, addEventListener() {} } });
Object.defineProperty(globalThis, 'navigator', { value: { languages: ['zh-TW'] } });
import fs from 'node:fs';
const { ride } = await import('./check_drive_trips.mjs');
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ VEHICLES, byId, vehiclesForLine }, { loadTrack }, { createSafety, override }, { createAdvice }, { createSteps }, { createWhy }, { createPedals }, { t }] =
  await Promise.all(['data/vehicles.js', 'core/track.js', 'core/safety.js', 'ui/prompt.js', 'core/steps.js', 'core/why.js', 'core/pedals.js', 'i18n/index.js'].map(load));

const DT = 1 / 20, LEVELS = ['easy', 'own', 'standard', 'real'], OUT = 90, only = process.argv.slice(2);   // OUT：起步後幾秒內要出得去
const all = fs.readdirSync(new URL('../drive/data/track/', import.meta.url)).filter((f) => f !== 'index.json').map((f) => f.slice(0, -5));
let red = 0, ran = 0;
const check = (ok, name, more = '') => { ran++; if (!ok) red++; if (!ok || only.length) console.log(`${ok ? '✓' : '✗'} ${name}　${more}`); };
// 同時在鳴笛標裡的那幾處，遊戲只管鳴笛，不算無電區
const boards = (track, vehicle) => { const list = createSafety({ vehicle, track }).boards; return list.filter((b) => b.kind === 'neutral-off' && !list.some((x) => x.kind === 'whistle' && x.m < b.m + 67 && x.m + 700 > b.m)).map((b) => b.m); };

class Done extends Error {}
/** 開到 stopAt（離無電區起點幾公尺，負的是還沒到）停下來，再照 level 平常的方法起步。回傳過了幾秒、說過哪些話 */
async function stall(dirId, vehicle, track, off, level, stopAt) {
  const leg = track.legs.findIndex((_, k) => track.at(k, track.legs[k].stopB) > off), pedals = createPedals(vehicle), steps = createSteps(), why = createWhy({ track: () => track, vmaxKmh: vehicle.vmaxKmh });
  const advice = createAdvice({ simple: false, push: 'down', opens: 'open' }), foot = level === 'easy' || level === 'own', out = { said: new Map(), out: null, clock: 0, bad: 0, at: null, top: 0, still: true };
  let halted = false, power = 0;
  const say = (words, reason) => { if (words && !out.said.has(words)) out.said.set(words, reason ? t(...reason) : ''); };
  try {
    await ride(dirId, vehicle, { from: leg, to: leg + 1, assist: level, watch(snap, input, { lines }) {
      if (snap.safety.lamps.ack || snap.safety.warn === 'vigilance') for (const l of lines) l.safety.ack();
      const goal = off + stopAt, v = Math.abs(snap.v);
      if (!halted) {
        // 自己煞停在 goal：留給煞車建立兩秒
        if (snap.phase === 'running' && goal - snap.m < v * v / (2 * 0.45 * vehicle.brake.serviceKmhs / 3.6) + 1.2 * v) {
          Object.assign(input, { power: 0, holdKmh: null, brake: snap.m > goal - 8 ? 1 : Math.min(1, Math.max(0.1, v * v / (2 * Math.max(1, goal - snap.m)) / (vehicle.brake.serviceKmhs / 3.6) - 0.01 * Math.min(0, snap.grade))) });
        }
        if (v < 0.01 && Math.abs(goal - snap.m) < 33) { halted = true; out.at = snap.m - off; }   // 上坡滑不過去、自己停在裡面的也算
        return;
      }
      out.clock += DT;
      out.top = Math.max(out.top, v * 3.6);
      snap.dt = DT;
      if (foot) {
        const step = snap.step = steps.next(snap), reason = why(snap);
        say(step && t(step.key, step.vars), reason);
        Object.assign(input, pedals.step(DT, { go: step?.point === 'go', brake: false }, snap), { reverser: 1, horn: false, holdKmh: null, emergency: false });
      } else {
        const tip = advice(snap), key = tip?.[0], reason = why(snap, key);
        say(tip && t(...tip), reason);
        if (/^tip\.(cut|neutral|coast|roll|ready|slow|cap)/.test(key)) power = 0; else if (key) power = Math.min(1, power + DT);
        Object.assign(input, { power, brake: 0, holdKmh: null, emergency: false, horn: false });
      }
      if (snap.m > off + 70) { out.out = out.clock; throw new Done(); }
      if (out.clock > (stopAt < 0 ? 180 : OUT)) throw new Done();
    } });
  } catch (e) { if (!(e instanceof Done)) throw e; }
  return out;
}

// ── 帶電通過、滑行通過、慢慢滑：原本的規則不變 ──────────────
function pass(vehicle, track, off, level, kmh, power) {
  const seen = [], safety = createSafety({ vehicle, track, assist: level, emit: (type, d) => seen.push(`${type} ${d.kind} ${d.ok ?? ''}`.trim()) }), v = kmh / 3.6;
  let given = 0;
  for (let m = off - 60; m < off + 80; m += v * DT) {
    const input = { power, brake: 0 }, s = safety.update(DT, { t: 0, m, v, a: 0, toStop: 5000, leg: { stops: true }, phase: 'running', doors: 'closed', input, forces: {} });
    if (m > off && m < off + 67) given = Math.max(given, override(input, s).power);
  }
  return { seen: seen.filter((x) => /neutral/.test(x)), given };
}

const wired = [], none = [];
for (const dirId of only.length ? only : all) {
  const track = await loadTrack(dirId), cars = vehiclesForLine(dirId), at = cars.map((v) => [v, boards(track, v)]);
  for (const [v, list] of at) (list.length ? wired : none).push([dirId, v.id]);
  const picks = [...new Map(at.filter(([, list]) => list.length).map(([v, list]) => [v.kind, [v, list]])).values()];
  if (!picks.length) continue;
  // 每種電車各一款：第一款跑四個難度，其他的跑標準。坡最陡的那一處
  for (const [i, [vehicle, list]] of picks.entries()) {
    const off = list.reduce((a, b) => (Math.abs(track.grade(b - 150, b + 67)) > Math.abs(track.grade(a - 150, a + 67)) ? b : a)), slope = track.grade(off - 150, off + 67).toFixed(1);
    for (const level of i ? ['standard'] : LEVELS) {
      const r = await stall(dirId, vehicle, track, off, level, 33), told = [...r.said.keys()].some((x) => /無電區/.test(x) && /加速|前進/.test(x)), words = (x) => [...x.said].map((y) => y.join('｜')).join(' ／ ');
      check(r.at > 0 && r.at < 67 && r.out !== null && r.top < 40 && told, `${dirId} ${vehicle.id} ${level} 停在裡面 ${r.at?.toFixed(0)}/67 m、坡 ${slope}‰`, r.out === null ? `${OUT} 秒還在原地（最快 ${r.top.toFixed(1)} km/h）：${words(r)}` : `${r.out.toFixed(0)} 秒出去${told ? '' : '，沒有提示'}：${words(r)}`);
      if (i || !/standard|real/.test(level)) continue;
      const q = await stall(dirId, vehicle, track, off, level, -200);
      check(q.at < 0 && q.out !== null, `${dirId} ${vehicle.id} ${level} 停在前面 ${q.at?.toFixed(0)} m、坡 ${slope}‰`, `${q.out === null ? '過不去' : `${q.out.toFixed(0)} 秒過去`}：${words(q)}`);
    }
  }
  const [vehicle, [off]] = picks[0];
  for (const level of LEVELS) for (const kmh of [1, 10, 60]) {
    const strict = /standard|real/.test(level), hot = pass(vehicle, track, off, level, kmh, 1), cold = pass(vehicle, track, off, level, kmh, 0);
    check(hot.given === 0 && (strict ? hot.seen.join() === 'duty neutral false,violation neutral' : hot.seen.join() === 'duty neutral true'), `${dirId} ${level} ${kmh} km/h 帶電通過`, `給到 ${hot.given}　${hot.seen.join('、')}`);
    check(cold.seen.join() === 'duty neutral true', `${dirId} ${level} ${kmh} km/h 滑行通過`, cold.seen.join('、'));
  }
}
const kinds = (list) => [...new Set(list.map(([d, v]) => `${d.split('-')[0]}:${byId(v).kind}`))].sort().join(' ');
console.log(`有無電區：${kinds(wired)}\n沒有無電區：${kinds(none)}`);
check(wired.every(([d, v]) => d.startsWith('tra-') && /^(emu|loco-electric|pushpull)$/.test(byId(v).kind)), '只有台鐵的電車有無電區');
console.log(`${ran} 項，${red} 項不對`);
process.exit(red ? 1 : 0);
