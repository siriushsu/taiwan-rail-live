// 開列車：第一次開「實車」與「挑戰」的人，只照一句話提示做，開不開得完。不開瀏覽器：反應慢 0.8 秒，停著等提示叫他出發才動，開出去之後提示沒說話就一直加速，
// 定速把手一律先拉到 110，停站看大牌上還有幾公尺。用法：node scripts/check_drive_real.mjs [路線方向,車種,起,迄 …] [--duty delay-replay 存成的 json] [--log]
//       加 --off 是把加減速提示關掉，拿來對照。
// 有一趟開不完、開過站、闖紅燈、被緊急煞停，或自動煞車超過 MOST 次，離開碼就是 1。停偏只印出來：停不進範圍門就開不了，那一趟會開不完。
import fs from 'node:fs';

const args = process.argv.slice(2), LOG = args.includes('--log'), FULL = !args.includes('--off'), file = args.includes('--duty') && args[args.indexOf('--duty') + 1], DT = 1 / 20, REACT = 0.8, MOST = 2, HIGH = 110;   // HIGH：定速把手一開始拉到這麼高
const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'matches' ? false : stub()), apply: () => stub(), set: () => true });
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, document: { documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: stub, addEventListener() {} } });
const { ride } = await import('./check_drive_trips.mjs'), { byId } = await import('../drive/data/vehicles.js'), { createAdvice } = await import('../drive/ui/prompt.js'), { t } = await import('../drive/i18n/index.js');

function newcomer(vehicle, opens) {
  const nb = vehicle.notches?.brake || 7, dial = vehicle.control === 'speedset', firm = 0.45 * vehicle.brake.serviceKmhs / 3.6, advice = createAdvice({ simple: false, push: 'down', opens }), queue = [], said = {}, stops = [];
  let correcting = false, power = 0, brake = 0.6, lid = 0, hold = HIGH, told = 0, clock = 0, talk = 0, trips = 0, pen = null, was = null, leg = -1;
  const step = (snap, tip, lines) => {
    const { toStop, safety, phase, signal, reach } = snap, key = tip?.[0], v = Math.abs(snap.v), less = () => { power = 0; };
    if (/ack|awake/.test(key) && (safety.lamps.ack || safety.lamps.vigilance)) for (const l of lines) l.safety.ack();
    if (!/running|stopped/.test(phase) || snap.act || snap.guard === 'close' || snap.red && v < 0.1 && !/tip\.(short|on|onOne)$/.test(key) || v < 0.1 && snap.leg.stops && Math.abs(toStop) <= reach) { less(); brake = 1; return; }
    if (safety.penalty) { less(); return; }
    if (/tip\.(short|on|onOne)$/.test(key) && v < 0.6 && toStop > 0) { power = v < 0.5 ? 0.35 : 0; brake = 0; return; }
    // 慢慢靠站時若目標速度本來就低於 1.5 m/s，收到「推到 P1」後要等車動了才收電。
    // 否則電門每隔一秒就被下方的巡航規則切斷，柴電機車仍停在原處。
    if (snap.leg.stops && toStop > reach && toStop < 8 && v < 0.5 && power > 0 && !brake &&
        !snap.red && !(signal?.kmh === 0 && signal.dist < toStop) && (!key || /^tip\.(power|go|goNotch|goOne|goPush|creep)$/.test(key))) return;
    const wall = signal?.kmh === 0 && signal.dist < 400 && !(snap.leg.stops && signal.dist > toStop) ? Math.max(0, signal.dist - 50) : Infinity, left = Math.min(snap.leg.stops && toStop < 60 ? toStop : Infinity, wall), goal = left < Infinity ? Math.sqrt(2 * firm * (left === wall ? 0.7 : 1) * Math.max(0, left - 0.3)) : Infinity;
    if (left < Infinity) { if (v > goal) { less(); brake = Math.min(1, /tip\.(slow|press|harder)$/.test(key) ? brake + 0.3 * DT : Math.max(key === 'tip.stopping' ? brake : 0, 3 / nb + (v - goal) / 3)); } else { brake = 0; power = v < goal - 1.5 ? 0.4 : 0; } return; }
    if (/tip\.(brakeTo|slowTo|slowing)$/.test(key) && v * 3.6 > tip[1].k || key === 'tip.brake') { less(); brake = Math.max(4 / nb, brake); }
    else if (/tip\.(slow|press|harder)$/.test(key)) { less(); brake = Math.min(1, Math.max(3 / nb, brake + 0.3 * DT)); }
    else if (/tip\.(ease|easeOff|free)$/.test(key)) { less(); brake = Math.max(0, brake - 0.3 * DT); }
    else if (/tip\.(ready|readyTo|cut|neutral|cap)$/.test(key)) { less(); brake = 0; if (key === 'tip.cap') lid = tip[1].k - 8; }
    else if (key === 'tip.set') { brake = 0; hold = tip[1].k; told = snap.limit.now; power = 1; }
    else if (key === 'tip.stopping') less();
    else if (FULL && v < 0.1 && !power && !/^tip\.(go|aid|power|more|fuller)/.test(key)) return;
    else { brake = 0; if (snap.limit.now > told) hold = HIGH; if (v * 3.6 < lid || !lid) { lid = 0; power = Math.min(1, power + DT); } }
  };
  return { said, stops, sum: () => ({ clock, talk, trips }), watch(snap, input, { lines }) {
    const hands = () => Object.assign(input, { power: dial && power ? 1 : power, brake, holdKmh: dial && !(brake > 0) && power ? hold : null, emergency: false });
    hands();                                               // 提示看得到的是這個人的手
    snap.dt = DT; clock += DT;
    const tip = advice(snap, FULL), key = tip?.[0] ?? null, { penalty, reason } = snap.safety;
    if (key) talk += DT;
    if (key !== was) { was = key; if (key) said[key] = (said[key] ?? 0) + 1; if (LOG) console.log(`  ${clock.toFixed(0).padStart(5)}s ${snap.leg.from}→${snap.leg.to} 剩 ${Math.round(snap.toStop)}m　${Math.round(snap.v * 3.6)} km/h（限 ${Math.round(snap.limit.now)}）　電門 ${power.toFixed(1)} 煞車 ${brake.toFixed(1)}　${tip ? t(...tip) : '…'}`); }
    if (penalty && !pen) { trips++; if (LOG) console.log(`  ${clock.toFixed(0).padStart(5)}s ★ 自動煞車（${reason}）${Math.round(snap.v * 3.6)} km/h`); }
    pen = penalty;
    if (/dwell|opening/.test(snap.phase) && leg !== snap.leg.index) { leg = snap.leg.index; if (snap.toStop < 200) stops.push(snap.toStop); }
    queue.push(tip);
    const notice = queue.length > REACT / DT ? queue.shift() : null;
    // 照「停過頭」提示換向、慢慢倒回停車點。等車速歸零才換向，收電後留給軔管建立壓力。
    if (notice?.[0] === 'tip.over' && snap.toStop < -snap.reach && snap.v === 0) correcting = true;
    if (correcting && (snap.phase === 'opening' || snap.phase === 'dwell' || snap.toStop > 0)) correcting = false;
    if (correcting) {
      input.reverser = snap.leg.reverse ? 1 : -1;
      const go = snap.toStop < -0.5 && !snap.safety.penalty;
      power = go && -snap.v < 0.3 ? 0.35 : 0;
      brake = !go || -snap.v > 0.6 ? 0.6 : 0;
    } else step(snap, notice, lines);
    hands();
  } };
}

let failed = 0;
async function once(name, dirId, vehicle, opts) {
  const p = newcomer(vehicle, 'open'), out = await ride(dirId, vehicle, { ...opts, assist: 'real', watch: p.watch }), { clock, talk, trips } = p.sum();
  const bad = [...out.bad.filter((x) => !/^停偏/.test(x)), ...(trips > MOST ? ['自動煞車太多次'] : [])];
  failed += bad.length > 0;
  console.log(`${bad.length ? '✗' : '✓'} ${name}　自動煞車 ${trips} 次，停偏 ${p.stops.map((x) => x.toFixed(1)).join('／')}，${Math.round(clock / 60)} 分鐘裡 ${Math.round(100 * talk / clock)}% 有提示、換了 ${Object.values(p.said).reduce((a, b) => a + b, 0)} 句${bad.length ? `　${bad.slice(0, 3).join('、')}` : ''}`);
}

const only = args.filter((x) => /,/.test(x));
for (const [dirId, car, a, b] of (only.length ? only : file ? [] : ['tra-yilan-a,emu500,0,4', 'tra-yilan-b,emu3000,10,14', 'tra-mountain-a,emu800,0,4', 'tra-west-south-a,e200,0,4', 'tra-jiji-a,dt668,0,2', 'mrt-BL-a,c321,2,6', 'mrt-BR-a,val256,2,6', 'thsr-main-a,700t,1,3',
  'krtc-C-a,citadis,0,4', 'tymc-A-a,airportlocal,2,5', 'tmrt-TG-a,taichung,2,5', 'afr-main-1-a,dl38,0,2']).map((x) => x.split(','))) await once(`${dirId} ${car}`, dirId, byId(car), { from: +a, to: +b });

// 單閥煞著車頭還給電門：標準與實車都要提醒，鬆開就不再說
for (const assist of only.length || file ? [] : ['standard', 'real']) {
  const vehicle = byId('e500'), p = newcomer(vehicle, 'open'), advice = createAdvice({ simple: false, push: 'down', opens: 'open' });
  let moving = 0, both = 0, late = 0, told = 0, stray = 0;
  await ride('tra-west-south-a', vehicle, { from: 0, to: 1, assist, watch(snap, input, lines) {
    p.watch(snap, input, lines);
    moving += snap.v > 1 ? DT : 0;
    input.independent = moving > 5 && moving < 25 ? 1 : 0;
    both = input.independent && input.power > 0 && !(input.brake > 0) ? both + DT : 0;
    const said = advice(snap, true)?.[0] === 'tip.indep';
    told += said && both ? 1 : 0; late += both > 4 && !said ? 1 : 0; stray += said && moving > 28 ? 1 : 0;
  } });
  const bad = !told || late * DT > 1 || stray;
  failed += bad ? 1 : 0;
  console.log(`${bad ? '✗' : '✓'} ${assist === 'real' ? '實車' : '標準'}：單閥沒鬆就加速，有提醒 ${(told * DT).toFixed(0)} 秒、漏講 ${(late * DT).toFixed(1)} 秒、鬆開後多講 ${(stray * DT).toFixed(1)} 秒`);
}

if (file) {
  const replay = JSON.parse(fs.readFileSync(file)), read = globalThis.fetch;
  globalThis.fetch = async (url) => { const date = /delay-replay\?date=(.*)$/.exec(url)?.[1]; return !date ? read(url) : { ok: date === replay.day, status: date === replay.day ? 200 : 404, json: async () => replay }; };
  const { listDuties } = await import('../drive/core/duty.js');
  for (const dirId of ['tra-yilan-a', 'tra-mountain-b', 'tra-coast-a']) for (const d of (await listDuties({ dirId, date: replay.day })).list.slice(0, 4))
    await once(`挑戰 ${dirId} ${d.service.no} ${d.ends.join('→')}（等 ${d.waits.length} 次）`, dirId, byId(d.service.vehicleId), { made: { mode: 'service', dirId, fromStop: d.from, toStop: d.to, span: d.span, service: d.service, vehicleId: d.service.vehicleId, date: replay.day, assist: 'real', duty: { date: replay.day } } });
}
console.log(failed ? `\n${failed} 趟開不好` : '\n只照提示，每一趟都開得完');
process.exit(failed ? 1 : 0);
