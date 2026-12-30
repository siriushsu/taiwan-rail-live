// 開列車：到站的成績牌與月台鏡頭（drive/ui/arrive.js）該不該切、什麼時候切。不開瀏覽器，真的開一站，車窗頁換成假的。
// 用法：node scripts/check_drive_arrive.mjs [--log]   全部照預期就離開碼 0；--log 印每一次叫月台鏡頭與出牌的時間
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

globalThis.fetch = async (url) => {
  const file = String(url).startsWith('file:') ? fileURLToPath(String(url).split('?')[0]) : null, ok = !!file && fs.existsSync(file), body = ok ? fs.readFileSync(file) : null;
  return { ok, status: ok ? 200 : 404, text: async () => body.toString(), json: async () => JSON.parse(body), arrayBuffer: async () => body, body: ok && new Blob([body]).stream() };
};
// 選單那一頁會連帶載入音樂，給它空的播放器
const mute = class { addEventListener() {} };
globalThis.Audio ??= mute; globalThis.document ??= new mute(); globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: false });
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ byId }, { buildRun, listServices }, { openLines }, { createTrip }, { createPedals }, { createSteps }, { createScore }, { createArrive, verdict, place }] =
  await Promise.all(['data/vehicles.js', 'core/services.js', 'core/journey.js', 'core/trip.js', 'core/pedals.js', 'core/steps.js', 'core/score.js', 'ui/arrive.js'].map(load));
const DT = 1 / 60, LOG = process.argv.includes('--log'), GO = 'mrt-R-a', CAR = 'c381';

// 假的車窗頁：prepare 過才 can，換一段就要重來；board 走 2 秒
function window_(log, { gone = false, slow = 0 } = {}) {
  let ready = false, on = false, timers = [];
  const later = (sec, f) => timers.push([sec, f]);
  return {
    tick(dt) { timers = timers.filter((x) => (x[0] -= dt) > 0 || (x[1](), false)); },
    leg() { on = ready = false; },                         // 換段那一刻，車窗頁自己會先收掉
    turn() { on = false; },
    get berth() {
      return gone ? undefined : {
        prepare() { log('備'); if (slow === Infinity) return new Promise(() => {}); return new Promise((ok) => later(slow, () => { ready = true; ok(true); })); },
        can: () => on || ready, get on() { return on; },
        open(shot) { if (!on && !ready) return false; if (!on) log.at?.(); on = true; log(shot); return true; },
        error(cm) { log('尺', cm); },
        replay(off, v) { log.film?.(off, v); },
        board() { log('上下車'); return new Promise((ok) => later(2, ok)); },
        close() { if (on) log('關'); on = false; },
      };
    },
  };
}

/** 開 n 站。films：每一段重播的每一格 [停妥幾秒, 離停車點, 車速, 行程的時刻]。press：第一站煞車早（負）晚幾秒按、按多久，null 不按。lever：不用踏板，自己算煞車，停過頭 long 公尺。hands(現在)：回傳 false 是還不按車門鈕；each(現在)：每格插手；see(現在)：只給 arrive 看的假狀態 */
async function ride({ dirId = GO, car = CAR, from = 10, n = 2, press = 0, assist = 'easy', lever = null, idle = 0, berth, hands = null, each = () => {}, see = () => {}, camera = true, daily = false, service = null }) {
  const vehicle = byId(car), config = { mode: service ? 'service' : 'free', dirId, fromStop: from, toStop: from + n, vehicleId: car, service, date: '2026-12-25', startSec: service?.dep ?? 36000, assist, simple: !lever, pace: 1 };
  const run = await buildRun(config), lines = await openLines(run, vehicle), input = { power: 0, brake: 0, reverser: 1, emergency: false, holdKmh: null };
  const pedals = createPedals(vehicle), steps = createSteps(), marks = [], cards = [], sounds = [], films = {}, runs = {};
  let real = 0, stop = null, ended = false, arrive = null, score = null, at = 0, held = null;
  const log = (...x) => marks.push([stop === null ? null : real - stop, trip.snap?.leg.index ?? 0, ...x]), win = window_(log, berth); let off = null;
  log.at = () => { off ??= trip.snap.toStop; };
  log.film = (x, v) => { const { leg, t } = trip.snap; if (x != null) (films[leg.index] ??= []).push([real - stop, x, v, t]); };
  const emit = (type, data = {}) => { score?.event(type, data); arrive?.event(type, data); if (type === 'finish') { log('成績頁'); ended = true; } if (type === 'doors' && data.state === 'closing') log('關門'); if (type === 'closed') stop = null; };
  const trip = createTrip({ vehicle, run, lines, config, controls: { input, notch: {} }, weather: () => ({ rain: 0, night: false }), emit });
  const scored = { assist, run: { tolerance: trip.tolerance, legs: run.legs.map((l, i) => ({ ...l, legIndex: i })) } };
  score = createScore(scored);
  arrive = createArrive({ berth: () => win.berth, assist, pedals: !lever, camera, tolerance: trip.tolerance, daily, froze: score.froze, hurry: () => trip.hurry(), sound: (tone) => sounds.push(tone), page: null,
    ticket: { show(x) { cards.push({ ...x, leg: trip.snap.leg.index, after: real - (stop ?? real) }); log('牌', x.tone); }, hide() {}, destroy() {} } });
  const page = (k) => { const l = run.legs[k], t = lines.find((x) => k >= x.first && k <= x.last).track.legs[l.legIndex]; return { ...t, start: t.stopA }; };
  trip.paged(page(0));
  const me = { trip, arrive, win, input, marks, again: () => createScore({ ...scored, from: JSON.parse(JSON.stringify(score.save())) }).result(), get real() { return real; }, get since() { return stop === null ? null : real - stop; }, wait: 0 };
  for (let f = 0; f < (service ? 2400 : 1500) / DT && !ended; f++) {   // 照時刻表開的，六站表定就要 26 分
    real += DT;
    trip.freeze(arrive.replaying);                         // 跟 drive/main.js 一樣
    const out = trip.frame(DT), s = trip.snap;
    win.tick(DT);
    if (out.go) { win.leg(); trip.paged(page(++at)); }
    if (s.phase === 'stopped' && s.v === 0) stop ??= real; else if (s.phase === 'running') stop = null;
    score.feed(s);
    if (/running|stopped/.test(s.phase) && s.toStop < 30) (runs[s.leg.index] ??= []).push([s.toStop, s.v]);
    arrive.update({ ...s, ...see(s) }, DT, !out.go);
    await null;                                            // 讓 prepare 與 board 的回覆跑完
    input.emergency = false;
    if (lever) {
      const back = s.phase === 'stopped' && s.toStop < -s.tolerance || s.toStop < -s.tolerance && input.reverser < 0, short = s.toStop + lever.long, need = s.v * s.v / 2 / Math.max(0.3, short) * 3.6 / vehicle.brake.serviceKmhs;
      if (back) Object.assign(input, { reverser: -1, power: s.v > -0.6 ? 0.15 : 0, brake: 0 });
      else if (input.reverser < 0) Object.assign(input, { power: 0, brake: 0.8, reverser: s.v === 0 && s.phase !== 'running' ? 1 : -1 });
      else Object.assign(input, { power: s.phase === 'running' && !(short < 400 && need > 0.3) && s.v * 3.6 < s.safety.guideKmh - 4 && short > 60 || s.phase === 'stopped' && s.leg.index > 0 && s.toStop > 60 ? 0.6 : 0, brake: s.phase !== 'running' ? 0.6 : need > 0.55 || held ? (held = short > 0 && s.v > 0, Math.min(1, Math.max(0.05, need * 1.03))) : s.v * 3.6 > s.safety.guideKmh ? 0.3 : 0 });
      if (s.phase === 'closing' && s.leg.index) held = null;
      if (s.safety.warn) trip.ack();
      if (s.act && !(s.act !== 'close' && hands?.(me, s) === false) && (s.act !== 'close' || s.t > (s.due.dep ?? 0) - 6) && trip.act(s.act) === null) { arrive.go(); log('按' + s.act); }
    } else {
      const st = steps.next(s), p = s.safety.park, when = s.leg.index === 0 ? press : 0;
      if (s.phase === 'closing') held = null;
      if (when !== null && held === null && s.phase === 'running' && p && p.brakeIn <= -when) held = real;
      const b = assist === 'own' ? s.phase === 'running' && !!p && (s.landing === null ? p.brakeIn <= 0.1 : s.landing > -0.15) : held !== null && real - held < 1;
      const { cue, ...got } = pedals.step(DT, { go: !b && st.point === 'go' && s.t > run.legs[0].dep + idle, brake: b }, s);
      Object.assign(input, got, { horn: st.how === 'tap' });
      if (cue !== null) emit('cue', { late: cue });
    }
    each(me, s);
  }
  if (LOG) console.log(marks.map((x) => `    ${x[0] === null ? '　　　' : `+${x[0].toFixed(1)}`} 段${x[1]} ${x.slice(2).map((y) => (typeof y === 'number' ? y.toFixed(0) : y)).join(' ')}`).join('\n'));
  const say = (leg) => marks.filter((x) => x[1] === leg && !/備|尺|牌|關門|成績頁|按/.test(x[2])).map((x) => x[2]).join(' ');
  return { marks, cards, sounds, films, runs, ended, say, off, when: (leg, name) => marks.find((x) => x[1] === leg && x[2] === name)?.[0], result: score.result() };
}

let red = 0;
async function check(name, options, expect) {
  if (LOG) console.log(name);
  let bad = [], r = null;
  const ok = (what, pass) => { if (!pass) bad.push(what); };
  try { r = await ride(options); expect(r, ok); ok('沒開到最後', r.ended); } catch (e) { bad.push(e.stack); }
  if (bad.length) { red++; process.exitCode = 1; }
  console.log(`${bad.length ? '✗' : '✓'} ${name}${r ? `　第一站：${r.say(0) || '不切'}｜${r.cards.map((c) => `${c.tone} ${Math.round(c.error * 100)}`).join('、')} 公分` : ''}${bad.length ? `｜${bad.join('；')}` : ''}`);
}
const near = (x, y, d = 0.3) => Math.abs(x - y) <= d, FULL = 'in ruler doors 上下車 關', LAST = 'in ruler doors 上下車', PLAIN = 'in doors 上下車 關';
/** 重播：從後面播到停妥的位置、播 3～4 秒、行程的時刻停著、快慢跟真的那次一樣（整段一起加快） */
function film(r, ok, k = 0) {
  const f = r.films[k], real = r.runs[k];
  if (!f) return ok(`第 ${k + 1} 站沒有重播`, false);
  const sec = f.at(-1)[0] - f[0][0], at = (x) => real.reduce((a, b) => (Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a))[1];
  ok(`停妥 1 秒開始，實際 ${f[0][0].toFixed(2)}`, near(f[0][0], 1, 0.1));
  ok(`播 3～4 秒，實際 ${sec.toFixed(2)}`, sec > 2.9 && sec < 4.1);
  ok(`從 25～35 公尺播到停妥的位置，實際 ${f[0][1].toFixed(1)} → ${f.at(-1)[1].toFixed(2)}`, f[0][1] > 25 && f[0][1] < 35 && near(f.at(-1)[1], -r.cards[k].error, 0.03));
  ok('重播的時候時刻停著', f.every((x) => x[3] === f[0][3]));
  ok('車速跟當時一樣', f.every((x) => Math.abs(x[2] - at(x[1])) < 0.35));
}
const once = (r, ok) => ok(`一站一張牌一聲，實際 ${r.cards.length} 張 ${r.sounds.length} 聲`, r.cards.length === 2 && r.sounds.length === 2);

for (const [dirId, car, from] of [[GO, CAR, 10], ['mrt-BR-a', 'wenhu', 2], ['tra-west-south-a', 'emu900', 20], ['tra-taitung-a', 'ct273', 8]]) await check(`準時 ${car}`, { dirId, car, from }, (r, ok) => {
  once(r, ok);
  ok('每一站都該演完整段', r.say(0) === FULL && r.say(1) === LAST);
  ok('評語', r.cards.every((c) => c.tone === 'spot') && r.cards[1].run === 2 && r.cards[0].run === 1);
  ok(`停妥 0.2 秒出牌，實際 ${r.cards[0].after.toFixed(2)}`, near(r.cards[0].after, 0.2, 0.05));
  ok(`停妥之前不切，實際停妥 ${r.when(0, 'in')} 秒`, near(r.when(0, 'in'), 1, 0.1));
  film(r, ok); film(r, ok, 1);
  ok(`10～12 秒內關門、關門就切回去，實際 ${r.when(0, '關')}`, r.when(0, '關') > 10 && r.when(0, '關') <= 12);
  ok('停車尺指到停妥的位置', near(r.marks.find((x) => x[2] === '尺')[3], r.cards[0].error * 100, 1));
});
await check('早 0.8 秒', { press: -0.8 }, (r, ok) => { once(r, ok); ok('不很準就不推近停車尺', r.say(0) === PLAIN); ok('評語', r.cards[0].tone === 'good' && r.cards[0].error < 0 && near(r.cards[0].cue, -0.8, 0.05)); });
await check('晚 0.8 秒', { press: 0.8 }, (r, ok) => { once(r, ok); ok('不很準就不推近停車尺', r.say(0) === PLAIN); ok('評語', r.cards[0].tone === 'good' && r.cards[0].error > 0 && near(r.cards[0].cue, 0.8, 0.05)); });
await check('沒按，車子自己停', { press: null }, (r, ok) => { once(r, ok); ok('照樣切', r.say(0) === PLAIN); film(r, ok); ok('不算連續', r.cards[0].cue === null && r.cards[0].run === 0 && r.cards[1].run === 1); });
// 上手：踏板自己放。標準、實車：把手，捷運與高鐵的門要玩家自己按
const LEVER = { long: 0.2 }, wait = (sec) => (me) => me.since > sec;   // wait：停妥幾秒才按車門鈕
await check('上手', { assist: 'own' }, (r, ok) => { once(r, ok); for (const k of [0, 1]) { ok('停妥之前不切，之後演完整段', near(r.when(k, 'in'), 1, 0.1) && [FULL, PLAIN, LAST, 'in doors 上下車'].includes(r.say(k))); film(r, ok, k); } ok(`10～12 秒內關門，實際 ${r.when(0, '關')}`, r.when(0, '關') > 9.5 && r.when(0, '關') <= 12); ok('不列煞車早晚', r.cards[0].cue === undefined); });
for (const [assist, dirId, car, from, name] of [['standard', GO, CAR, 10, '捷運，自己按開門'], ['standard', 'tra-west-south-a', 'emu900', 20, '台鐵，車長開門'], ['standard', 'thsr-main-a', '700t', 1, '高鐵，自己開鎖'], ['real', GO, CAR, 10, '捷運，自己按開門'], ['real', 'tra-west-south-a', 'emu900', 20, '台鐵，車長開門']])
  await check(`${assist === 'real' ? '實車' : '標準'} ${name}`, { assist, dirId, car, from, lever: LEVER, hands: wait(8) }, (r, ok) => {
    const button = r.marks.find((x) => x[1] === 0 && /^按(open|release)/.test(x[2]));
    once(r, ok);
    ok('停妥才切，看完上下車就回去，不等關門', r.say(0) === FULL && near(r.when(0, 'in'), 1, 0.1) && r.when(0, '關') < (button ? 17 : 14));
    film(r, ok); film(r, ok, 1);
    ok('照時刻表關門，不因為重播晚點', r.result.stops[0].late < 20);
    if (button) ok(`等玩家按才開（高鐵是按了車長才開），鏡頭留在月台：按 ${button[0]}、開 ${r.when(0, 'doors')}`, r.when(0, 'doors') >= button[0] && r.when(0, 'doors') < button[0] + 1.3 && button[0] >= 8);
  });
await check('一停好就按開門：先重播再開', { assist: 'standard', lever: LEVER }, (r, ok) => { once(r, ok); film(r, ok); ok('重播完馬上開', r.say(0) === FULL && r.when(0, '按open') < 0.8 && r.when(0, 'doors') > 5); });
await check('重播到一半按開門：直接看開門', { assist: 'standard', lever: LEVER, hands: wait(2.5) }, (r, ok) => { once(r, ok); ok(`實際 ${r.when(0, 'doors')}`, r.say(0) === 'in doors 上下車 關' && near(r.when(0, 'doors'), 2.5, 0.1) && r.films[0].at(-1)[0] < 2.6); });
await check('快停好時按緊急，停短了再補位', { each({ input }, s) { if (s.leg.index === 0 && s.phase === 'running' && s.toStop < 12 && s.v > 2) input.emergency = true; } }, (r, ok) => {
  once(r, ok);
  ok('停好才切，只播一次', /^in (ruler )?doors 上下車 關$/.test(r.say(0)) && near(r.when(0, 'in'), 1, 0.1));
});
await check('按著緊急停進範圍裡', { assist: 'standard', lever: LEVER, each({ input }, s) { if (s.leg.index === 0 && /running|stopped/.test(s.phase) && s.toStop < 0.9) input.emergency = true; } }, (r, ok) => { once(r, ok); ok('只出牌', !r.say(0) && !r.films[0]); });
await check('標準級停過頭 3 公尺，倒回來', { assist: 'standard', car: 'emu900', dirId: 'tra-west-south-a', from: 20, lever: { long: 3.4 } }, (r, ok) => { ok('停在範圍內才切，只播一次', /^in (ruler )?doors 上下車 關$/.test(r.say(0)) && r.marks.filter((x) => x[1] === 0 && x[2] === 'in').length === 1); ok('倒回來那一段也播', r.films[0].some((x) => x[1] < -3) && near(r.films[0].at(-1)[1], -r.cards[0].error, 0.03)); ok('一站一張', r.cards.length === 2); });
let cuts = 0, off = null;
await check('晚到，每半秒中斷一次再接回來算成績', { idle: 45, each: ({ again }, s) => {
  if (Math.round(s.t / DT) % Math.round(0.5 / DT) || off) return;
  try { const { stops } = again(); cuts++; if (s.phase === 'stopped' && s.leg.index === 0 && stops.length && !(stops[0].scores.time < 100)) off = '沒算到晚到'; } catch (e) { off = `${s.phase} 剩 ${s.toStop.toFixed(1)} m：${e.message}`; }
} }, (r, ok) => ok(`接了 ${cuts} 次，${off}`, cuts > 100 && !off));
let stood = 0;
await check('停在月台外等紅燈，再開進去', { assist: 'standard', lever: LEVER, each({ input }, s) { if (s.leg.index === 1 && s.phase !== 'closing' && s.toStop < 160 && stood++ < 2400) Object.assign(input, { power: 0, brake: 0.8 }); else if (stood >= 2400 && s.leg.index === 1 && s.phase === 'stopped' && s.toStop > 20) Object.assign(input, { power: 0.6, brake: 0 }); } }, (r, ok) => { once(r, ok); ok('月台外停住的時候不切', r.marks.filter((x) => x[1] === 1 && x[2] === 'in').length === 1 && r.films[1].at(-1)[1] < 1); film(r, ok, 1); });
let moved = false, going = false;
await check('播完了又自己往前挪', { assist: 'standard', lever: { long: -0.7 }, hands: (me) => moved && me.since > 1, each({ input, since }, s) { if (s.leg.index || !going && !(since > 8)) return; going = true; if (!moved) { moved = s.v > 0.25; Object.assign(input, { power: 0.4, brake: 0 }); } else if (s.phase === 'running') Object.assign(input, { power: 0, brake: 0.6 }); } }, (r, ok) => { ok('再出一張牌，不再重播', r.cards.length === 3 && r.marks.filter((x) => x[1] === 0 && x[2] === '牌').length === 2 && r.films[0].at(-1)[0] < 5 && r.films[0].every((x, i, a) => !i || x[0] >= a[i - 1][0])); });
await check('晚點 45 秒', { idle: 45 }, (r, ok) => { once(r, ok); ok('照樣演完', r.say(0) === FULL && r.when(0, '關') <= 12); ok('寫晚幾秒', r.cards[0].late > 10); });
await check('停站時前面紅燈', { each({ since }, s) { if (s.leg.index === 0 && since !== null && since < 30) s.red = { dist: 60, why: 'train' }; } }, (r, ok) => { once(r, ok); ok('不一直停在月台', r.when(0, '關') < 13 && r.say(0) === FULL); });
await check('進站前紅燈擋著', { see: (s) => s.leg.index === 0 && s.phase === 'running' && s.toStop > 8 && { red: { dist: s.toStop - 5, why: 'train' } } }, (r, ok) => { once(r, ok); ok('擋著的時候不切，停好才切', r.say(0) === FULL && r.off < 1); });
const pass = (await listServices({ dirId: 'tra-west-south-a', date: '2026-12-25' })).find((s) => s.fromStop + 6 < s.toStop && s.legs.some((l, i) => i > 0 && i < 6 && !l.stops));   // 第六站不能是這條線的最後一站，不然會接著開進下一條線
await check('有通過站的班次', { dirId: 'tra-west-south-a', car: 'emu900', from: pass.fromStop, n: 6, service: pass }, (r, ok) => { const stops = new Set(r.cards.map((c) => c.leg)); ok('通過的站不出牌', r.cards.length === stops.size && r.cards.length === r.result.stops.filter((s) => s.stops).length && r.cards.length < 6); });
await check('最後一站', { n: 1 }, (r, ok) => { ok('停在月台到成績頁', r.say(0) === LAST); film(r, ok); ok(`播完接成績頁，實際 ${r.when(0, '成績頁')}`, r.when(0, '成績頁') < 13); });
let frozen = 0;
await check('演到一半暫停、切到背景再回來', { each: (me) => { if (me.since > 3 && !frozen++) for (let i = 0; i < 600; i++) me.win.tick(0); } }, (r, ok) => { once(r, ok); ok('接著演完', r.say(0) === FULL); });
await check('演到一半按緊急', { each({ input, since }, s) { if (s.leg.index === 0 && since > 2.5) input.emergency = true; } }, (r, ok) => { once(r, ok); ok('馬上回去', near(r.when(0, '關'), 2.5) && r.say(0) === 'in 關'); });
await check('牌子剛出、還沒開始播就點跳過', { each({ arrive, since }) { if (since > 0.5 && since < 0.55) arrive.skip(); } }, (r, ok) => { once(r, ok); ok('兩站都不切', !r.say(0) && !r.say(1)); ok(`後面不必等，實際 ${r.when(0, '關門')} 秒關門`, r.when(0, '關門') < 5); });
await check('連點跳過', { each({ arrive, since }) { if (since > 1) arrive.skip(); } }, (r, ok) => { once(r, ok); ok('只收一次、不再切回來', r.say(0) === 'in 關' && near(r.when(0, '關'), 1)); ok(`後面不必等，實際 ${r.when(0, '關門')} 秒關門、${r.when(1, '成績頁')} 秒進成績頁`, r.when(0, '關門') < 5 && r.when(1, '成績頁') < 5.2); });
await check('演到一半按視角鈕，車窗頁自己收掉', { each({ win, since }, s) { if (s.leg.index === 0 && since > 2) win.turn(); } }, (r, ok) => { once(r, ok); ok('不再切回來', r.say(0) === 'in'); });
await check('車窗頁沒有月台鏡頭', { berth: { gone: true } }, (r, ok) => { once(r, ok); ok('只出牌', !r.say(0) && !r.say(1)); });
await check('月台鏡頭一直沒備好', { berth: { slow: Infinity } }, (r, ok) => { once(r, ok); ok('只出牌', !r.say(0) && !r.say(1)); });
await check('今日任務', { daily: true, press: 0.3 }, (r, ok) => { once(r, ok); const gaps = r.result.stops.map((s) => s.gap); ok(`合計跟成績頁一樣：${r.cards.map((c) => c.sum)} 對 ${gaps}`, r.cards[0].sum === gaps[0] && r.cards[1].sum === gaps[0] + gaps[1]); });
await check('今日任務沒按煞車', { daily: true, press: null }, (r, ok) => { ok('算 3 秒', r.cards[0].sum === 300); });
for (const [e, tone] of [[0.304, 'spot'], [-0.3, 'spot'], [0.31, 'good'], [-2.5, 'good'], [2.6, 'over'], [-2.6, 'near']]) if (verdict(e, 2.5) !== tone || (tone === 'spot') !== (Math.abs(place(Math.round(e * 100) / 100, 2.5) - 50) <= 16)) { red++; process.exitCode = 1; console.log(`✗ 差 ${e} 公尺的評語 ${verdict(e, 2.5)}，量尺 ${place(e, 2.5)}`); }
console.log(red ? `\n${red} 項不對` : '\n都照預期');
