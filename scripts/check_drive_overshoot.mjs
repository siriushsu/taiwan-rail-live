// 開列車：停過頭以後倒得回來嗎。不開瀏覽器，讓自動駕駛故意開過頭，再照玩家的動作切後退、關掉、重新切後退、倒回停車點，看開不開得了門、開不開得出去。
// 用法：node scripts/check_drive_overshoot.mjs [delay-replay 存成的 json] [--log]
//       有給 json 就連挑戰一起看：出發號誌正在擋（會車、待避）的站也開過頭一次。存檔方法見 check_drive_duty.mjs
// 有一次卡住、被防護系統一直擋、或倒回來之後開不出去，離開碼就是 1。
import fs from 'node:fs';
import { ride } from './check_drive_trips.mjs';

const args = process.argv.slice(2), LOG = args.includes('--log'), file = args.find((x) => !x.startsWith('--')), DT = 1 / 20;
const { byId } = await import('../drive/data/vehicles.js');
// 只拿提示的判斷來用，畫面的東西給空殼
const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'matches' ? false : stub()), apply: () => stub(), set: () => true });
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: stub, addEventListener() {} };
const { createAdvice } = await import('../drive/ui/prompt.js');
const GIVE = 150;                                         // 停過頭以後，幾秒內要回到開得了門的地方

// 玩家的手：在 at 那一站晚煞，停在過頭 past 公尺；停住之後照 way 倒回去
function player({ past, way, at = 0 }) {
  const seen = { over: null, back: null, left: null, trips: 0 };
  let stage = 'run', t = 0, wait = 0, was = null, flips = 0;
  const advice = createAdvice({ simple: false, push: 'down', opens: 'open' });
  return { seen, watch(snap, input, { lines }) {
    t += DT;
    if (snap.safety.lamps.ack) for (const l of lines) l.safety.ack();   // 實車：自動煞車之後要按「確認」
    if (snap.leg.index < at) return;
    if (snap.leg.index > at) { seen.left ??= stage === 'done' && snap.v > 3 ? t : null; if (snap.v > 3) stage = 'gone'; return; }
    const { toStop, v, phase, safety, reach, need } = snap, still = Math.abs(v) < 0.15;
    const now = safety.penalty; if (now && now !== was && stage !== 'run') { seen.trips++; seen.why = `${safety.reason}，${stage === 'done' ? '開門之後' : `過頭 ${(-toStop).toFixed(1)} 公尺時`}`; } was = now;
    if (/opening|dwell|finished/.test(phase) && stage !== 'run') { if (seen.back === null) seen.back = t - seen.over; stage = 'done'; return; }
    if (phase === 'dwell' || phase === 'closing') return;
    if (stage === 'run') {
      if (toStop > 60 || safety.penalty) return;
      // 靠近停車點就用慢速滑過去，到了要停的地方才煞
      const goal = toStop > -past + 2 ? Math.min(6, 1 + (toStop + past) / 8) : 0;
      input.power = v < goal - 0.3 ? 0.5 : 0; input.brake = !goal || v > goal + 0.3 ? 0.6 : 0;
      if (toStop < -reach && v === 0 && phase === 'stopped') { stage = 'back'; seen.over = t; seen.at = toStop; seen.red = snap.red?.why ?? (snap.signal?.kmh === 0 ? snap.signal.why ?? 'red' : null); wait = 1; }
      return;
    }
    if (stage === 'done') return;
    if (LOG && Math.round(t / DT) % 40 === 0) console.log(`    ${(t - seen.over).toFixed(0)}s ${phase} 過頭${(-toStop).toFixed(1)} v${v.toFixed(2)} 逆轉機${input.reverser} 要${need} ${safety.penalty ?? '-'}/${safety.warn ?? '-'}/${safety.mode} 准${safety.allowKmh?.toFixed(1)} P${input.power.toFixed(2)} B${input.brake.toFixed(2)}`);
    const hold = (gear) => { input.power = 0; input.brake = 0.6; if (still) input.reverser = gear; };
    input.reverser = was === undefined ? 1 : seen.gear ?? 1;
    if (t < wait) { input.power = 0; input.brake = 0.6; return; }
    if (way === 'toggle' && flips < 3) { flips++; hold(flips % 2 ? -1 : 1); seen.gear = flips % 2 ? -1 : 1; wait = t + 1.5; return; }
    // 倒到一半改主意：切回前進、鬆開煞車，再切後退
    if (way === 'regret' && !seen.regret && toStop > -past + 1.5) { if (!still) { input.power = 0; input.brake = 0.6; return; } seen.regret = true; seen.gear = 1; wait = t; seen.idle = t + 6; }
    if (seen.idle > t) { input.reverser = 1; input.power = 0; input.brake = 0; return; }
    // 倒過頭、停在停車點前面：接下來只做提示說的那一步，提示叫他切前進才切
    if (way === 'far' && (seen.far || toStop > -past + 2)) {
      if (!seen.far) {
        input.power = toStop < -1 && v > -1.2 ? 0.35 : 0; input.brake = toStop < reach + 1 && !safety.penalty ? 0 : 0.6;   // 滑過停車點才煞；被防護系統煞停也算停住
        if (!still || phase !== 'stopped' || toStop < reach) return;
        seen.far = toStop; seen.trips = 0;
      }
      snap.dt = DT; const key = advice(snap)?.[0]; seen.told ??= key;
      if (key === 'tip.forward') { hold(1); if (still) seen.gear = 1; return; }
      const go = toStop > (still ? 0.5 : 1.5 * Math.abs(v) + v * v); input.power = go && !safety.penalty && Math.abs(v) < 1.2 ? 0.35 : 0; input.brake = go && !safety.penalty ? 0 : 0.6; return;
    }
    if (safety.penalty || need && still && need !== (seen.gear ?? 1)) { input.power = 0; input.brake = 0.6; if (still && need) seen.gear = need; wait = t + 0.8; return; }
    if (way === 'push') { const go = -toStop > (still ? 1 : 1.5 * -v + v * v); input.power = go ? 0.6 : 0; input.brake = go ? 0 : 0.6; return; }   // 電門推著不放，快到了才煞：標準的車子要自己壓在上限以下
    const v0 = Math.min(1.2, 0.3 + -toStop / 12), go = toStop < -0.3;
    input.power = go && -v < v0 ? 0.35 : 0; input.brake = !go || -v > v0 + 0.3 ? 0.5 : 0;
  } };
}

let bad = 0;
async function once(name, dirId, vehicle, opts, how) {
  const p = player(how), out = await ride(dirId, vehicle, { ...opts, watch: p.watch }), { seen } = p, wrong = [];
  if (seen.over === null) wrong.push('沒有開過頭，這一趟沒量到');
  else {
    if (seen.back === null) wrong.push('倒不回去');
    else if (seen.back > GIVE) wrong.push(`倒回去花了 ${Math.round(seen.back)} 秒`);
    if (how.way === 'far' && seen.told !== 'tip.forward') wrong.push(`倒過頭 ${seen.far?.toFixed(1)} 公尺停住，提示是 ${seen.told}，沒叫人切前進`);
    if (seen.trips) wrong.push(`倒退時被自動煞車 ${seen.trips} 次`);
    if (seen.back !== null && !how.last && seen.left === null) wrong.push('倒回來之後開不出去');
  }
  bad += wrong.length > 0;
  console.log(`${wrong.length ? '✗' : '✓'} ${name}　過頭 ${(-seen.at || 0).toFixed(1)} 公尺${seen.red ? `，前面紅燈（${seen.red}）` : ''}，${seen.back === null ? '沒回到停車點' : `${Math.round(seen.back)} 秒開門`}，擋 ${seen.trips} 次${seen.trips ? `（${seen.why}）` : ''}${wrong.length ? `｜${wrong.join('；')}` : ''}${LOG ? `｜${out.bad.join('；')}` : ''}`);
}

for (const [dirId, car] of [['tra-yilan-a', 'emu500'], ['tra-yilan-b', 'emu900']]) for (const assist of ['standard', 'real'])
  for (const [past, way] of [[9, 'plain'], [9, 'toggle'], [15, 'regret'], [30, 'plain'], [70, 'plain']])
    await once(`${dirId} ${car} ${assist} ${way}`, dirId, byId(car), { from: 2, to: 5, assist }, { past, way });
for (const [dirId, car] of [['mrt-R-a', 'c371'], ['krtc-KR-a', 'kaohsiung'], ['tra-yilan-a', 'emu500'], ['thsr-main-a', '700t'], ['krtc-C-a', 'caf']]) for (const past of [12, 70]) await once(`${dirId} ${car} standard push`, dirId, byId(car), { from: 2, to: 4, assist: 'standard' }, { past, way: 'push' });
for (const [dirId, car] of [['mrt-R-a', 'c371'], ['tra-yilan-a', 'emu500']]) for (const assist of ['standard', 'real']) await once(`${dirId} ${car} ${assist} far`, dirId, byId(car), { from: 2, to: 4, assist }, { past: 12, way: 'far' });
// 中捷只准倒 5 公尺，倒回停車點的那一段不算：照提示倒回去不能被擋
for (const assist of ['standard', 'real']) for (const past of [3, 9]) await once(`tmrt-TG-a taichung ${assist}`, 'tmrt-TG-a', byId('taichung'), { from: 2, to: 5, assist }, { past, way: 'plain' });

if (file) {
  const replay = JSON.parse(fs.readFileSync(file)), read = globalThis.fetch;
  globalThis.fetch = async (url) => { const date = /delay-replay\?date=(.*)$/.exec(url)?.[1]; return !date ? read(url) : { ok: date === replay.day, status: date === replay.day ? 200 : 404, json: async () => replay }; };
  const { listDuties, loadDay } = await import('../drive/core/duty.js');
  await loadDay(replay.day);
  for (const dirId of ['tra-yilan-a', 'tra-coast-b']) for (const d of (await listDuties({ dirId, date: replay.day })).list) {
    const legs = d.service.legs.slice(d.service.legs.findIndex((l) => l.dirId === dirId && l.legIndex === d.from)), w = d.waits.find((x) => x.near && legs[x.leg - 1]?.stops && !byId(d.service.vehicleId).loco);
    if (!w) continue;
    const made = { mode: 'service', dirId, fromStop: d.from, toStop: d.to, span: d.span, service: d.service, vehicleId: d.service.vehicleId, date: replay.day, assist: 'real', duty: { date: replay.day } };
    for (const [past, way] of [[9, 'plain'], [15, 'regret']]) await once(`挑戰 ${dirId} ${d.service.no} ${legs[w.leg].from}（等${w.who ?? ''}）${way}`, dirId, byId(d.service.vehicleId), { made, assist: 'real' }, { past, way, at: w.leg - 1 });
  }
}
console.log(bad ? `\n${bad} 次有問題` : '\n每一次都倒得回來、開得出去');
process.exit(bad ? 1 : 0);
