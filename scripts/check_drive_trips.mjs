// 開列車：不開瀏覽器，讓自動駕駛把每個方向、每款車各跑一趟，看能不能從頭開到尾。
// 用法：node scripts/check_drive_trips.mjs            94 個方向各開三站、每款車各開一趟
//       node scripts/check_drive_trips.mjs --full     每個方向從頭開到尾
//       node scripts/check_drive_trips.mjs tra-yilan-a [車種 id] [--full] [--log]
//       node scripts/check_drive_trips.mjs --service   每個方向挑三班真的列車，照班表開到終點（會跨線）
//       node scripts/check_drive_trips.mjs --surprises  每段都塞臨時慢行與車門夾到，看誤點有沒有算對
//       node scripts/check_drive_trips.mjs --cars      只跑每款車各一趟
//       加 --part 1/4 只跑其中一份，四份可以同時跑；加 --easy 用輕鬆模式開；加 --times 印每一站停妥到起動的時間軸
//       加 --casual 只會按住前進的玩家（輕鬆模式）：手從頭到尾不放，看是不是每一站都自己停好、開得完
//       加 --guided 只照畫面指示按的玩家（輕鬆模式，反應慢 0.35 秒）：看照著做拿不拿得到「甲」
//       加 --own 上手模式，像人一樣開：反應 0.2～0.35 秒、只會按住與放開，照圈圈與「會停在哪」操作；再加 --hang 是煞車按住就不鬆手的人，加 --mash 是亂按的人，加 --seed N 換一批手感
//       加 --told 標準模式，加速、滑行、減速照一句話提示做，停站交給自動駕駛：看照著建議開準不準點
//       加 --desk 標準模式，只看一句話提示、一段一段拉把手（反應慢 0.5 秒），自動駕駛不幫忙：看照著提示會不會超速、會不會停在半路開不動。沒指名就開林鐵與糖鐵全部
//       加 --cut 開到一半畫面被收掉：每 1～4 分鐘丟掉整趟，照最後存的那一份重建再接著開，要照樣開得完、站數與成績對得上
//       加 --takeover 從列車視角接手：每個方向挑三班車、在半路接過來，照指示開到收尾。再從地圖接手五種：站間、剛離站、停在站上、快到站、下一站最遠的那段，核對接手的位置與速度
//       node scripts/check_drive_trips.mjs --tasks     全部任務與課程
//       node scripts/check_drive_trips.mjs --daily     題目檔裡往後 60 天的今日任務（--days N 換成 N 天），照指示按要有 82 分、每站早晚 1 秒內；沒有題目檔就當場抽
//       加 --fast 時間開到最快（--fast 4 就是 4 倍），看它會不會在該操作之前自己慢下來；手照真的時間反應，所以越快越考驗
// 有一趟開不完、停不準、冒進紅燈、沒等號訊、早開或被緊急煞停，離開碼就是 1。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 模組用 fetch 讀同一個網站的檔案，這裡改讀硬碟
globalThis.fetch = async (url) => {
  const file = String(url).startsWith('file:') ? fileURLToPath(String(url).split('?')[0]) : null, ok = !!file && fs.existsSync(file);
  const body = ok ? fs.readFileSync(file) : null;
  return { ok, status: ok ? 200 : 404, text: async () => body.toString(), json: async () => JSON.parse(body), arrayBuffer: async () => body, body: ok && new Blob([body]).stream() };
};
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const [{ VEHICLES, byId, vehiclesForLine, lineStatus, withConsist }, { buildRun, listServices, network, pathOf }, { openLines }, { createTrip, restamp, RATES }, { disrupt, requested, save: keepOdd, restore }, { loadTrack },
  { MISSIONS, createTracker, inZone, zoneAhead }, { LESSONS, createLesson }, { createPedals }, { createSteps }, { createScore }, { takeover }, { createGreet }, { daily, loadBook }, { loadLines }, { locate, enforce }, { planned: worksOf, locateWorks }] =
  await Promise.all(['data/vehicles.js', 'core/services.js', 'core/journey.js', 'core/trip.js', 'core/incidents.js', 'core/track.js', 'core/missions.js', 'core/lessons.js', 'core/pedals.js', 'core/steps.js', 'core/score.js', 'core/takeover.js', 'core/greet.js', 'core/daily.js', 'core/lines.js', 'core/notices.js', 'core/works.js'].map(load));

const [{ HARD, cost, later, measure, weeklies }, { default: WEEKS }] = await Promise.all(['core/weekly.js', 'data/weekly.js'].map(load));
const [{ placeAt }, { tm2 }] = await Promise.all([load('core/weather.js'), import('../ride/tra/runtime/trip/track.mjs')]);

const args = process.argv.slice(2), has = (x) => args.includes(x), [only, car] = args.filter((x, i) => !/^--|\//.test(x) && !/^--(days|seed)$/.test(args[i - 1]) && !(args[i - 1] === '--fast' && x > 0));
const MAIN = path.resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url);   // 排題目的腳本借 ride 去試開，不跑下面的清單
const dayOf = (id) => (id.startsWith('tsc-') ? '2027-01-02' : DATE);   // 糖鐵只有例假日開
const DT = 1 / 20, DATE = '2026-12-24', NOVICE = has('--casual') || has('--guided') || has('--takeover'), OWN = has('--own'), TOLD = has('--told'), DESK = has('--desk');
const WET = has('--rain') ? 1 : 0;                      // --rain：沒指定天氣的都當大雨開
const dirIds = fs.readdirSync(path.join(ROOT, 'drive/data/track')).filter((f) => f !== 'index.json').map((f) => f.slice(0, -5));

// 自動駕駛：先估煞車生效時車子會在哪、多快，再算要多少減速度；坡度與行車阻力扣掉
// lid＝另外要守的速度（公尺每秒），任務與課程用
let sense = 0;   // 身體感覺到的加速度：車鉤前後晃的那幾下平均掉
function hand(snap, input, vehicle, lid = Infinity) {
  const { safety, toStop, leg, phase, tolerance } = snap, service = vehicle.brake.serviceKmhs / 3.6, pull = vehicle.accelKmhs / 3.6;
  // 整列車現在受的坡度與車頭底下的坡度，取比較往下的
  const slope = Math.min(-snap.forces.grade / vehicle.massT, 9.81 * snap.grade / 1000), delay = 0.5 * vehicle.brake.buildS + 0.3;
  sense += (snap.a - sense) * DT / 0.6;
  const v = Math.max(0, Math.abs(snap.v) + Math.max(-1, Math.min(1, sense)) * delay), left = toStop - Math.abs(snap.v) * delay;
  const firm = 0.6 * Math.max(0.12, service + slope), stop = leg.stops ? Math.sqrt(2 * firm * Math.max(0, left - 0.2)) : Infinity;
  // 紅燈或前車後面 10 公尺就停好，不慢慢蹭過去
  const wall = Math.min(snap.signal?.kmh === 0 ? snap.signal.dist : Infinity, safety.targetKind === 'train' ? safety.targetDist : Infinity) - Math.abs(snap.v) * delay;
  const red = Math.sqrt(2 * firm * Math.max(0, wall - 10));
  const goal = Math.min(Math.max(0, safety.guideKmh / 3.6 - 0.3), stop, red, lid), curve = goal < Infinity && (goal === stop || goal === red) && v > 0.8 * goal;
  const need = (curve ? -firm : 0) + (goal - v) / (curve ? 1 : 2) + slope;
  input.power = input.brake = 0;
  input.reverser = snap.assist !== 'easy' && leg.reverse ? -1 : 1;
  // 蒸汽機車與林鐵用汽笛回應號訊
  input.horn = (safety.duty?.kind === 'horn' && safety.duty.state === 'now') || (snap.act === 'answer' && snap.reply === 'horn');
  if (!/running|stopped/.test(phase) || snap.act || snap.guard === 'close') input.brake = 0.6;
  else if (safety.penalty || (leg.stops && toStop > -3 && (toStop < 0.25 || (toStop < Math.max(0.7, 0.4 * tolerance) && Math.abs(snap.v) < 0.35) || (toStop < tolerance && Math.abs(snap.v) < 0.02)))) input.brake = 1;
  else if (red < 0.3) input.brake = 0.6;
  else if (need < -0.03) input.brake = Math.min(1, -need / service);
  else if (safety.duty?.kind !== 'neutral' || safety.duty.dist > 80 || phase === 'stopped') input.power = Math.min(1, Math.max(0, need / pull + (goal > v ? 0.08 : 0)));
  if (vehicle.kind === 'steam') input.power = snap.slip > 0.2 ? 0.2 : Math.min(input.power, 0.7);   // 蒸汽全開會空轉，轉起來就收小
}

// 新手的手：照畫面指示按踏板，反應慢 0.35 秒；casual 只會按住前進
function novice(vehicle) {
  const pedals = createPedals(vehicle), steps = createSteps(), seen = [], casual = !has('--guided') && has('--casual');
  return (snap, input, tell) => {
    seen.push(snap.step = steps.next(snap));
    const { point, how, ring } = seen.length > 7 ? seen.shift() : seen[0], ready = ring !== null && ring > 0.03;
    const { cue, ...pressed } = pedals.step(DT, casual ? { go: true, brake: false } : { go: point === 'go' || (ready && ring > 0.3), brake: point === 'brake' && !ready }, snap);
    Object.assign(input, pressed, { reverser: 1, horn: !casual && how === 'tap' });
    if (cue !== null) tell('cue', { late: cue });
  };
}

// 上手的手：看到、想到、按下去要一點時間，每次快慢不同。煞車放開多久，看「會停在哪」離停車點還差多少
function person(vehicle, seed) {
  const pedals = createPedals(vehicle), steps = createSteps(), queue = [], hang = has('--hang'), mash = has('--mash');
  const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647, react = () => 0.2 + 0.15 * roll();
  let t = 0, now = {}, last = '', wait = react(), slack = 0, next = 0, plan = {};
  // 圈圈與「會停在哪」一直在動，人會抓時間提早出手，抓得差 0.1 秒上下
  function want(snap, step) {
    const { landing } = snap, v = Math.abs(snap.v) * (1 + 0.0091 * Math.max(0, -snap.grade || 0) / Math.max(0.15, -snap.a)), guess = wait + slack;
    if (mash) { if (t > next) { next = t + 0.2 + 3 * roll() ** 2; const k = roll(); plan = { go: k < 0.6, brake: k > 0.75 }; } return plan; }
    if (step.ring !== null) return snap.safety.park.brakeIn < guess ? { brake: true } : { go: step.point === 'go' };
    if (landing !== null && !hang) return { brake: now.brake ? landing > -Math.max(0.6, 0.6 * v) : landing > -v * guess - 0.3 };
    if (landing !== null) return { brake: true };
    return { go: step.point === 'go', brake: step.point === 'brake', horn: step.how === 'tap' };
  }
  return (snap, input, tell) => {
    t += DT;
    const w = want(snap, snap.step = steps.next(snap)), key = `${!!w.go}${!!w.brake}${!!w.horn}`;
    if (key !== last) { last = key; queue.push({ w, at: Math.max(t + wait, queue.at(-1)?.at ?? 0) }); wait = react(); slack = 0.2 * (roll() - 0.5); }
    while (queue[0]?.at <= t) now = queue.shift().w;
    const { cue, ...pressed } = pedals.step(DT, { go: !!now.go, brake: !!now.brake }, snap);
    Object.assign(input, pressed, { reverser: 1, horn: !!now.horn });
    if (cue !== null) tell('cue', { late: cue });
  };
}

// 標準的手：站間照一句話提示（prompt.js）推把手、放掉、煞車，反應慢 0.35 秒；快到站與有事要做的時候交給自動駕駛
async function listener(vehicle, task) {
  const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'matches' ? false : stub()), apply: () => stub(), set: () => true });
  globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} }); globalThis.localStorage ??= { getItem: () => null, setItem() {} };
  globalThis.document ??= { documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: stub, addEventListener() {} };
  const { t } = await load('i18n/index.js'), { createAdvice } = await load('ui/prompt.js'), advice = createAdvice({ simple: false, push: 'down', task }), queue = [], nb = vehicle.notches?.brake || 7;
  let power = 0, brake = 0;
  return (snap, input) => {
    const said = advice(snap);
    if (said && /[{}]/.test(t(...said))) throw new Error(`提示有沒填好的字：${t(...said)}`);
    queue.push([said?.[0], snap.hint?.to]);
    const [tip, to] = queue.length > 7 ? queue.shift() : queue[0], { safety } = snap;
    snap.told = tip;
    hand(snap, input, vehicle);
    if (snap.phase !== 'running' || snap.act || snap.guard === 'close' || Math.abs(snap.v) < 1 && tip !== 'tip.short' || snap.red || safety.penalty || safety.targetKind === 'train' || (safety.brakeIn ?? 99) < 2.5 || safety.guideKmh < Math.abs(snap.v) * 3.6) { power = input.power; brake = input.brake; return; }
    if (/^tip\.(power|more|fuller|go|rise|short)/.test(tip)) { power = Math.min(vehicle.kind === 'steam' ? 0.7 : 1, power + DT / 1.5); brake = 0; }
    else if (/^tip\.(coast|roll|cut|neutral|ready|free|enough|early)$/.test(tip)) { power = Math.max(0, power - DT / 0.5); brake = 0; }
    else if (tip === 'tip.less') power = Math.max(0, power - DT / 4);
    else if (/^tip\.(slow|brake)$/.test(tip)) { power = 0; brake = (to || 2) / nb; }
    if (snap.slip > 0.2) power *= 0.5;
    input.power = power; input.brake = brake;
    if (tip === 'tip.horn') input.horn = true;
  };
}

// 標準的手，全程自己來：只看一句話提示，把手一段一段拉
async function clerk(vehicle) {
  await listener(vehicle);                               // 借它準備好的假網頁
  const { createAdvice } = await load('ui/prompt.js'), advice = createAdvice({ simple: false, push: 'down' }), queue = [], LATE = 0.5, STEP = 0.2, AGAIN = 1.2;
  const np = vehicle.kind === 'steam' ? 10 : vehicle.notches?.power || 8, nb = vehicle.notches?.brake || 7, half = Math.ceil(np / 2);
  let p = 0, b = Math.ceil(nb * 0.6), wantP = 0, wantB = b, moved = 0, since = 9, last = null, used = half;
  return (snap, input) => {
    queue.push({ id: advice(snap)?.[0]?.replace('tip.', ''), to: snap.hint?.to });
    const { id, to } = queue.length > LATE / DT ? queue.shift() : queue[0], again = id !== last || since > AGAIN;
    snap.told = id;
    since = again ? 0 : since + DT;
    last = id;
    if (wantP > 0) used = wantP;
    if (/^go/.test(id) || id === 'power' && !wantP) { wantB = 0; wantP = Math.max(wantP, half); }
    else if (/^more/.test(id)) { wantB = 0; if (again) wantP = Math.min(np, wantP ? wantP + 1 : Math.max(1, used)); }
    else if (id === 'fuller') { if (again) wantP = Math.min(np, wantP + 1); }
    else if (id === 'less') { if (again) wantP = Math.max(0, wantP - 1); }
    else if (/^(short|on|onOne)$/.test(id)) { wantB = 0; wantP = snap.v * 3.6 > 3 ? 0 : again ? Math.min(np, wantP + 1) : wantP; }
    else if (/^back/.test(id)) { wantB = Math.abs(snap.toStop) < snap.tolerance ? 2 : 0; wantP = wantB || Math.abs(snap.v) * 3.6 > 1.5 ? 0 : 2; }   // 停過頭：往回推一點點
    else if (/^(coast|early|cut|neutral|cap|roll|creep)$/.test(id)) wantP = 0;
    else if (/^(brake|slow|harder|press)$/.test(id)) { wantP = 0; wantB = to || (id === 'brake' || id === 'slow' ? Math.max(wantB, 2) : again ? Math.min(nb, wantB + 1) : wantB); }
    else if (/^(enough|ease|soft)$/.test(id)) { if (to || again) wantB = to ?? Math.max(0, wantB - 1); }
    else if (/^(free|easeOff)$/.test(id)) wantB = 0;
    else if (/^(step\.|open|release|close|wait|board|lamp|guard|answer|turn|service|penalty)/.test(id)) { wantP = 0; wantB = Math.max(wantB, Math.ceil(nb * 0.6)); }
    if ((moved += DT) >= STEP && (p !== wantP || b !== wantB)) { p += Math.sign(wantP - p); b += Math.sign(wantB - b); moved = 0; }
    Object.assign(input, { power: p / np, brake: b / nb, reverser: snap.need || 1, horn: /^(horn|answerHorn)$/.test(id), ...(vehicle.kind === 'steam' && { cutoff: 0.75 }) });
  };
}

// 照任務條件開：速度上限、區段、鳴笛、斷電、等候；打滑就收一點電門
function obey(task, snap, input, vehicle, track, mem) {
  const { power, brake } = input;
  const firm = 0.5 * Math.max(0.2, vehicle.brake.serviceKmhs / 3.6), slow = (kmh, dist) => Math.sqrt(((kmh - 1.5) / 3.6) ** 2 + 2 * firm * Math.max(0, dist));
  let lid = Infinity, off = false, horn = false;
  for (const g of task.goals) {
    if (g.k === 'max') lid = Math.min(lid, (g.kmh - 1.5) / 3.6);
    if (g.k === 'slow') { const f = snap.friends?.find((x) => x.id === g.spot); if (f && f.dist > -45) lid = Math.min(lid, slow(g.kmh, f.dist - 60)); }
    if (g.k === 'zone') {
      const near = inZone(g.zone, snap) ? 0 : zoneAhead(g.zone, snap);
      if (near === null) continue;
      if (g.kmh) lid = Math.min(lid, slow(g.kmh, near - 80));
      if (g.power0 && near < 60) off = true;
      if (g.horn && near === 0) horn = true;
    }
    if (g.k === 'tunnelHorn' && track.tunnels.some(([a]) => a > snap.m && a - snap.m < Math.max(20, snap.v * 6))) horn = true;
  }
  hand(snap, input, vehicle, lid);
  if (off || mem.wait > 0) input.power = 0;
  if (mem.wait > 0) input.brake = 0.6;
  if (horn || snap.friends?.some((f) => f.state === 'now')) input.horn = true;
  if (snap.v * 3.6 > (mem.from ?? 0) + 10) { mem.from = snap.v * 3.6; mem.ease = Math.min(mem.wet ? 0.8 : 1, mem.ease * 1.25); }
  input.power = Math.min(input.power, mem.ease);
  if (mem.wet && snap.v > 1) input.brake = Math.min(input.brake, 0.75);
  // 要求平穩的任務：把手慢慢推、慢慢收，列車煞車還沒鬆完不推電門
  if (task.goals.some((g) => g.k === 'smooth') && snap.phase === 'running' && snap.v > 1 && !snap.safety.warn) {
    if (vehicle.loco && snap.forces.air > 4 && snap.v > 2) input.power = 0;
    input.power = Math.max(power - 0.5 * DT, Math.min(power + 0.35 * DT, input.power));
    input.brake = Math.max(brake - 0.6 * DT, Math.min(brake + 0.6 * DT, input.brake));
  }
  // 停準要求很嚴的任務：最後一公尺用走路的速度靠過去
  const fine = task.goals.find((g) => g.k === 'stop')?.m;
  if (fine < 0.4 && snap.leg.stops && snap.toStop < 1.5 && snap.toStop > 0.12 && snap.phase === 'running') { const v = snap.v; input.brake = v > 0.3 ? 0.35 : 0; input.power = v < 0.12 ? 0.12 : 0; if (snap.toStop < 0.1 + v * 0.6) { input.brake = 1; input.power = 0; } }
}

// 照課程每一步的要求做
function learn(state, snap, input, vehicle) {
  const kmh = snap.v * 3.6, key = state.key, view = state.view;
  input.emergency = key === 'trip' && kmh > 25;
  if (['coast'].includes(key)) { input.power = input.brake = 0; return; }
  if (['brake', 'stop', 'early', 'halt', 'recover', 'wait'].includes(key)) { input.power = 0; input.brake = 0.6; return; }
  const firm = 0.4 * vehicle.brake.serviceKmhs / 3.6;
  const lid = view?.lamp === 'red' ? Math.sqrt(2 * firm * Math.max(0, view.dist - 25)) : view?.kmh === 40 ? Math.sqrt(10.3 ** 2 + 2 * firm * Math.max(0, view.dist - 60)) : key === 'approach' ? Math.sqrt(11.5 ** 2 + 2 * firm * Math.max(0, snap.toStop - 260)) : Infinity;
  hand(snap, input, vehicle, lid);
  if (view?.lamp === 'red' && view.dist < 45) { input.power = 0; input.brake = 0.6; }
  if (key === 'gentle') input.power = Math.min(input.power, 0.3);
}

// 一站一行：停妥之後幾秒開門、關門、關妥、給號訊、司機回應、起動
function timeline(now) {
  const clock = (t) => [t / 3600 % 24, t / 60 % 60, t % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':');
  let at = null, marks = [];
  const add = (word) => marks.push(`${word} ${at === null ? clock(now()) : `+${(now() - at).toFixed(1)}`}`);
  return (type, data, snap) => {
    if (type === 'stop' && snap.leg.stops) { at = now(); marks = [`停妥 ${clock(at)}`]; }
    else if (type === 'doors') add({ opening: '開門', open: '門開好', closing: '關門', closed: '關妥' }[data.state]);
    else if (type === 'guard' && data.kind === 'ready') add('號訊');
    else if (type === 'answer') add('司機回應');
    else if (type === 'depart') { add('起動'); console.log(`  ${data.station}：${marks.join('　')}（表定 ${clock(snap.due.dep)} 開）`); at = null; marks = []; }
  };
}

export async function ride(dirId, vehicle, { from = 0, to, service = null, assist = OWN ? 'own' : NOVICE || has('--easy') ? 'easy' : 'standard', mission = null, lesson = null, taken = null, made = null, watch = null, onTurnout = null, events = null, news = [] }) {
  const names = (await loadTrack(dirId)).stations.map((x) => x.name), at0 = (x) => (typeof x === 'number' ? x : names.indexOf(x));
  const task0 = (mission ?? lesson)?.config;
  // 課程開門之後還要再開出去，跟頁面一樣多給一站
  const config = taken ?? made ?? (task0 ? { ...task0, date: task0.date ?? DATE, fromStop: at0(task0.fromStop), toStop: Math.min(names.length - 1, at0(task0.toStop) + (lesson ? 1 : 0)) } : { mode: service ? 'service' : 'free', dirId, fromStop: from, toStop: to, service, vehicleId: vehicle.id, date: DATE, startSec: service?.dep ?? 36000, assist, pace: 1 });
  let run = await buildRun(config), lines = await openLines(run, vehicle, { news });
  const notices = [...locateWorks(await worksOf({ config, run }), { run, lines, vehicle }), ...locate(news, { run, lines })];   // news：官方公告，只有 check_drive_notices.mjs 會給
  let n = 0, seed = dirId.length * 7919 + from;
  const roll = () => { const spot = n++ % 4; return spot < 2 ? 0.03 : (seed = seed * 16807 % 2147483647) / 2147483647; };
  let incidents = null;
  const simple = !!mission?.config.simple;
  incidents = has('--surprises') ? disrupt({ run, lines, vehicle, roll }) : mission ? requested({ mission, run, lines, vehicle }) : enforce(notices, { run, lines, vehicle });
  const planned = has('--surprises') && [incidents.slow.length, incidents.jam.size];
  const input = { power: 0, brake: 1, reverser: 1, emergency: false, holdKmh: null }, bad = [], errors = [];
  let task = mission ? createTracker(mission) : lesson ? createLesson(lesson) : null;
  const mem = { ease: 1 - 0.55 * Math.sqrt(config.weather?.rain ?? WET), wet: (config.weather?.rain ?? WET) > 0 };   // 下雨一開始就輕一點
  const times = has('--times') && timeline(() => trip.time);
  let trip = null, late = 0, finished = null, score = null;
  const press = OWN ? person(vehicle, seed * 31 + 1009 * (Number(args[args.indexOf('--seed') + 1]) || 1)) : (NOVICE || simple) ? novice(vehicle) : DESK && !lesson && !mission ? await clerk(vehicle) : (TOLD && !lesson || mission?.ranked) && await listener(vehicle, !!mission && !mission.ranked);       // 踏板的任務，也用照指示按的玩家開
  sense = 0;
  const start = (config) => createTrip({ vehicle, run, lines, config, controls: { input, notch: {} }, weather: () => ({ rain: config.weather?.rain ?? WET, night: false }), incidents, emit(type, data = {}) {
    task?.event(type, data);
    score?.event(type, data);
    if (times) times(type, data, trip.snap);
    events?.(type, data);
    if (type === 'turnout') onTurnout?.(trip.snap);
    if (has('--log') && /^(slip|slide)$/.test(type)) console.log(`   ${type} ${JSON.stringify(data)} s${Math.round(trip.snap.s)} v${(trip.snap.v * 3.6).toFixed(1)} P${input.power.toFixed(2)} B${input.brake.toFixed(2)} 坡${trip.snap.grade?.toFixed(0)}`);
    if (type === 'slip') { mem.ease = Math.max(0.15, Math.min(mem.ease, input.power) * 0.75); mem.from = trip.snap.v * 3.6; }
    if (lesson) return;
    if (type === 'arrive') { errors.push(Math.abs(data.error)); late = data.late - (incidents ? trip.snap.excused : 0); if (planned && late > 45) bad.push(`扣掉可原諒的還晚 ${Math.round(late)} 秒（${trip.snap.leg.to}）`); }
    if (type === 'finish') finished = data;
    if (type === 'fail') bad.push(`失敗 ${data.reason}`);
    if (type === 'penalty' && data.level === 'emergency') bad.push(`緊急煞車 ${data.reason}（${trip.snap?.leg.from}→${trip.snap?.leg.to}）`);
    if (type === 'violation' && /spad|missed|overspeed|guard/.test(data.kind)) bad.push(`${data.kind}（${trip.snap?.leg.from}→${trip.snap?.leg.to}）`);
    if (type === 'depart' && data.early) bad.push(`早開 ${Math.round(data.early)} 秒（${data.station}）`);
  } });
  trip = start(config);
  const people = () => createGreet({ run, lines, vehicle, date: run.date, sure: !!mission || !!taken, emit(type, data) { task?.event(type, data); score.event(type, data); } });
  let greet = people();
  const page = (k) => { const l = run.legs[k], t = lines.find((x) => k >= x.first && k <= x.last).track.legs[l.legIndex]; return { ...t, start: t.stopA }; };
  const judge = (from) => createScore({ assist, loco: !!vehicle.loco, from, run: { tolerance: trip.tolerance, legs: run.legs.map((l, i) => ({ ...l, legIndex: i })) } });
  score = judge();
  const p0 = page(0);
  trip.paged(config.midway ? { ...p0, start: p0.stopA + config.midway * (p0.stopB - p0.stopA) } : p0);
  if (has('--fast')) trip.speed(Number(args[args.indexOf('--fast') + 1]) || RATES.at(-1));
  let at = 0, top = 0, stuck = 0, speeding = 0, rolled = -1, frames = 0, kept = null, cut = 60 / DT, cuts = 0;
  // 跟 core/draft.js 一樣每 2 秒存一次
  async function revive() {
    const { trip: was, score: marks, coach, incidents: odd } = JSON.parse(kept);
    run = await buildRun(config); lines = await openLines(run, vehicle, { news });
    restamp(run, was);
    incidents = restore(odd, lines);
    const first = trip, lost = trip.snap.t - was.t;
    trip = start({ ...config, at: null, midway: was.midway ?? 0, resume: { trip: was } });
    score = judge(marks); if (coach) task = createTracker(mission, coach); greet = people();
    if (has('--fast')) trip.speed(first.rate);
    const p = page(at = was.k);
    trip.paged({ ...p, start: was.midway ? p.stopA + was.midway * (p.stopB - p.stopA) : p.stopA });
    trip.frame(0); sense = 0;
    const snap = trip.snap, gap = was.s === undefined ? [/dwell|closing/.test(snap.phase) || !!run.legs[was.k - 1]?.turn, snap.v === 0] : [Math.abs(snap.s - was.s) < 0.5, snap.v < was.v + 0.1];
    if (gap.includes(false) || snap.leg.index !== was.k || Math.abs(snap.t - was.t) > 1) bad.push(`接回來的地方不對：第 ${was.k} 段 ${was.s ?? '站上'} ${was.v ?? 0} → ${snap.leg.index} ${snap.s} ${snap.v} ${snap.phase}，差 ${Math.round(snap.t - was.t)} 秒`);
    cuts++;
    if (has('--log')) console.log(`  ⟲ 退回 ${Math.round(lost)} 秒、慢 ${Math.round((was.v ?? 0) * 3.6 - snap.v * 3.6)} km/h：${snap.leg.from}→${snap.leg.to} ${Math.round(snap.s)}m ${Math.round(snap.v * 3.6)}km/h ${snap.phase} 該煞 ${snap.safety.brakeIn?.toFixed(1)}/${snap.safety.park?.brakeIn?.toFixed(1)} ${snap.safety.targetKind} ${Math.round(snap.safety.targetDist)} 容許${Math.round(snap.safety.allowKmh)}`);
  }
  const cap = (run.arr - run.dep + 600) * 3 / DT;
  for (; frames < cap && !finished; frames++) {
    if (has('--cut') && !lesson) {
      if (frames % (2 / DT) === 0 && trip.snap) { const was = trip.save(); if (was) kept = JSON.stringify({ trip: was, score: score.save(), coach: task?.save(), incidents: keepOdd(incidents) }); }
      if (kept && frames >= cut) { await revive(); cut = frames + (60 + (seed = seed * 16807 % 2147483647) % 180) / DT; }
    }
    const out = trip.frame(DT), snap = trip.snap;
    if (out.go) trip.paged(page(++at));
    if (![snap.s, snap.v, snap.m, snap.limit.now, snap.safety.guideKmh, snap.untimed ? 0 : snap.late].every(Number.isFinite)) { bad.push(`數值壞掉 ${JSON.stringify([snap.s, snap.v, snap.m, snap.limit.now, snap.safety.guideKmh, snap.late])}`); break; }
    top = Math.max(top, snap.v * 3.6);
    // 小火車：照提示開，不能一直超速，也不能停在半路開不動
    if (press && !mission && /^(afr|tsc)-/.test(dirId)) {
      if (snap.v * 3.6 > snap.limit.now + 3) speeding += DT;
      if (snap.v > 0.5) rolled = snap.leg.index;
      else if (snap.v === 0 && rolled === snap.leg.index && snap.phase === 'stopped') { rolled = -1; if (snap.toStop > 50 && snap.signal?.kmh !== 0) bad.push(`停在半路（${snap.leg.from}→${snap.leg.to}，離站 ${Math.round(snap.toStop)} 公尺）`); }
    }
    snap.friends = greet.update(snap, DT);
    snap.reach = trip.reach;                             // 跟 main.js 一樣每格都給
    snap.honk = !!mission && !!task.honk(snap, trip.track.tunnels);
    task?.feed(snap);
    score.feed(snap);
    if (lesson && task.state().done) break;
    if (mission && !press) { mem.wait = task.status().wait; obey(mission, snap, input, vehicle, lines[0].track, mem); }
    else if (lesson) learn(task.state(), snap, input, vehicle);
    else if (press) { press(snap, input, score.event); if (mission && task.status().wait > 0) { input.power = 0; input.brake = 0.6; } }
    else hand(snap, input, vehicle);
    watch?.(snap, input, { run, lines, vehicle, trip });
    if (lesson && has('--log') && frames % (4 / DT) === 0) { const q = task.state(); console.log(`   ${q.key} s${Math.round(snap.s)} v${(snap.v * 3.6).toFixed(1)} P${input.power.toFixed(2)} B${input.brake.toFixed(2)} ${JSON.stringify(q.view)} ${q.hint ?? ''} ${snap.phase}`); }
    if (snap.act && !(snap.act === 'answer' && snap.reply === 'horn') && (!/open|release/.test(snap.act) || Math.abs(snap.toStop) <= (stuck > 15 ? trip.reach : trip.tolerance))) trip.act(snap.act);
    stuck = snap.phase === 'stopped' && snap.signal?.kmh !== 0 && !(snap.safety.targetKind === 'train' && snap.safety.targetDist < 60) && snap.v === 0 ? stuck + DT : 0;
    if (stuck > 240) { bad.push(`停在 ${snap.leg.from}→${snap.leg.to} ${Math.round(snap.s)} 公尺不動`); break; }
    if (has('--log') && frames % (20 / DT) === 0) console.log(`  ${snap.leg.from}→${snap.leg.to} ${Math.round(snap.s)}m ${Math.round(snap.v * 3.6)}km/h 限${snap.limit.now} 建議${Math.round(snap.safety.guideKmh)} ${snap.phase} 晚${Math.round(snap.late)} ${snap.signal ? `${snap.signal.aspect}@${Math.round(snap.signal.dist)}` : ''}`);
  }
  if (speeding > 5) bad.push(`比速限快 3 km/h 以上共 ${Math.round(speeding)} 秒`);
  if (mission) for (const g of task.status().goals) if (g.state !== 'ok') bad.push(`沒達成 ${JSON.stringify(g)}`);
  if (lesson) { if (!task.state().done) bad.push(`卡在第 ${task.state().index + 1} 步 ${task.state().key}（${trip.snap.phase}，${Math.round(trip.snap.v * 3.6)} km/h）`); }
  else if (!finished && !bad.length) bad.push(`時間到還沒開完（停在 ${trip.snap.leg.from}→${trip.snap.leg.to}，${trip.snap.phase}）`);
  if (planned) {
    const met = incidents.slow.filter((z) => z.done).length;
    if (met < planned[0] || incidents.jam.size) bad.push(`突發狀況沒發生：慢行 ${met}/${planned[0]}、車門還剩 ${incidents.jam.size}/${planned[1]}`);
    console.log(`  慢行 ${planned[0]} 夾到 ${planned[1]} 可原諒 ${Math.round(trip.snap.excused)} 秒`);
  }
  const miss = Math.max(0, ...errors);
  if (miss > (DESK ? trip.reach : trip.tolerance)) bad.push(`停偏 ${miss.toFixed(2)} 公尺`);
  const mark = score.result();
  if (has('--cut')) { console.log(`  中斷 ${cuts} 次`); const halts = run.legs.filter((l) => l.stops && !l.turn).length, got = mark.stops.filter((x) => x.stops && x.complete).length; if (finished && !finished.failed && got < halts) bad.push(`成績少了 ${halts - got} 站`); }
  if (has('--why')) for (const x of mark.stops) if (Math.abs(x.error ?? 9) > trip.tolerance / 2 || x.scores.smooth < 60) console.log(`  ${x.to}：偏 ${x.error?.toFixed(2)} 按早晚 ${x.cue ?? '沒按'} 平穩 ${Math.round(x.scores.smooth)} ${x.deductions.map((d) => `${d.code} ${d.points}`).join(' ')}`);
  if (has('--why')) console.log(`  扣分：${mark.deductions.slice(0, 6).map((d) => `${d.code} ${d.points}×${d.stations}站`).join('、')}`);
  const pass = OWN && !has('--hang') && !has('--mash') ? 70 : has('--guided') || taken || mission?.kind === 'gap' ? 82 : 0;
  if (pass) { if (!(mark.total >= pass)) bad.push(`照指示開只有 ${mark.total} 分 ${JSON.stringify(mark.items)}`); }
  if (mission?.kind === 'gap') for (const x of mark.stops) if (!(Math.abs(x.cue ?? 9) <= 1)) bad.push(`${x.to} 按早晚 ${x.cue ?? '沒按'}`);
  if (mission?.ranked && mission.kind !== 'gap') { const run = measure(mission.kind, mark, task.status().goals[0]?.level); console.log(`  ${mission.kind} 成績 ${run && cost(mission.kind, run)} ${JSON.stringify(run)}`); if (!run || run.faults) bad.push('比賽的成績算不出來或犯規'); }
  return { mark, met: greet.tally(), legs: run.legs.length, stops: errors.length, miss, late, top, bad, minutes: (run.arr - run.dep) / 60, real: frames * DT / 60 };
}

// 這條線現在真的在跑的車優先
const usual = (id) => vehiclesForLine(id, { realOnly: true }).sort((a, b) => b.active - a.active)[0] ?? vehiclesForLine(id)[0];
// 從地圖接手：把車放在車窗軌道上的某一點（旁邊差 8 公尺，像在隔壁股），換成經緯度交給開車頁，看它接在同一個地方、同樣的速度。地圖給的站間比例只是粗估，站間那種故意差 420 公尺
const lonLat = ([E, N]) => { let at = placeAt([[E, N, 0, 0]], 0); for (let i = 0; i < 4; i++) { const [e, n] = tm2(...at); at = [at[0] + (E - e) / 102000, at[1] + (N - n) / 110800]; } return at; };
async function fromMap(id, all) {
  const path = await pathOf(id), { stations } = (await network()).dirs.get(id), out = [];
  const point = (s) => { const i = Math.max(1, path.findIndex((p) => p[3] >= s)), [a, b] = [path[i - 1], path[i]], u = (s - a[3]) / (b[3] - a[3]), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return lonLat([a[0] + (b[0] - a[0]) * u + 8 * (b[1] - a[1]) / d, a[1] + (b[1] - a[1]) * u - 8 * (b[0] - a[0]) / d]); };
  const size = (l) => stations[l.legIndex + 1].s - stations[l.legIndex].s, mine = (s) => s.legs.map((l, k) => ({ ...l, k })).filter((l) => l.dirId === id);
  const stretch = (s, k) => { const end = s.legs.findIndex((l, n) => n >= k && l.stops); return s.legs[end < 0 ? s.legs.length - 1 : end].arr - s.legs[k].dep; };
  const pick = (share, part) => { const s = all[Math.floor(all.length * share)], own = s ? mine(s) : []; return [s, own[Math.floor(own.length * part)]]; };
  const far = all.flatMap((s) => mine(s).filter((l) => !l.k || s.legs[l.k - 1].stops).map((l) => [s, l])).reduce((a, b) => (a && stretch(a[0], a[1].k) >= stretch(b[0], b[1].k) ? a : b), null) ?? [];
  const cases = [['站間', ...pick(0.35, 0.4), 0.45], ['剛離站', ...pick(0.6, 0.6), 0.04], ['停站', ...pick(0.45, 0.5), 1], ['快到站', ...pick(0.7, 0.3), 0.985], ['最遠', ...far, 0.1]];
  for (const [name, s, l, part] of cases) {
    if (!l) continue;
    const mean = size(l) / (l.arr - l.dep) * 3.6, kmh = name === '停站' ? 0 : name === '剛離站' ? 12 : name === '快到站' ? Math.max(40, mean) : mean, [lon, lat] = point(stations[l.legIndex].s + part * size(l));
    const q = new URLSearchParams({ line: id, stop: l.legIndex, sec: l.dep + (l.arr - l.dep) * part, no: s.no ?? '', from: 'map', at: `${lon.toFixed(6)},${lat.toFixed(6)}`, f: Math.min(1, part + (name === '站間' ? 420 / size(l) : 0.03)).toFixed(4), ...(kmh ? { kmh: Math.round(kmh) } : { halt: 1 }) });
    const taken = await takeover(q, { date: dayOf(id) }), next = s.legs[l.k + 1], first = taken && taken.service.legs.find((x) => x.dirId === taken.dirId && x.legIndex === taken.fromStop);
    let begin = null;
    const check = () => {
      if (name === '停站') return !next ? taken.jump !== 'last' && '停在終點沒有退回一點' : first?.from !== l.to ? `停在 ${l.to}，卻從 ${first?.from} 開始` : taken.jump ? `不該跳（${taken.jump}）` : l.stops && taken.midway ? '停站的車接成行駛中' : null;
      if (taken.jump === 'next' || taken.jump === 'last') return name !== '快到站' && `不該跳（${taken.jump}）`;
      if (taken.jump) return `不該跳（${taken.jump}）`;
      const { stopA, stopB, length } = begin.geo, off = Math.abs((begin.s - stopA) / (stopB - stopA) * length - part * size(l)), slow = kmh - begin.v * 3.6;
      gaps.push(off); slows.push([slow, id, name, kmh]); if (taken.spot?.kmh - begin.v * 3.6 > 5) said.push(`${id} ${name} 寫 ${Math.round(taken.spot.kmh)} 實際 ${Math.round(begin.v * 3.6)}`);
      return off > 5 + begin.v / 5 ? `接手的位置差 ${Math.round(off)} 公尺` : begin.phase !== 'running' ? `不是在跑（${begin.phase}）` : slow > 2 && begin.v * 3.6 < 0.95 * begin.guide ? `慢了 ${Math.round(slow)} km/h` : null;
    };
    if (!taken) { console.log(`✗ ${id} 從地圖接不起來（${name}）`); process.exitCode = 1; continue; }
    tally[`${name}${taken.jump ? ` ${taken.jump}` : ''}`] = (tally[`${name}${taken.jump ? ` ${taken.jump}` : ''}`] ?? 0) + 1;
    out.push([id, byId(taken.vehicleId) ?? usual(id), { taken, service: s, name: `地圖・${name}${taken.jump ? `・${taken.jump}` : ''}`, check,
      watch: (snap, _, { lines }) => { begin ??= { s: snap.s, v: snap.v, phase: snap.phase, guide: snap.safety.guideKmh, geo: lines[0].track.legs[snap.leg.legIndex ?? taken.fromStop] }; } }]);
  }
  return out;
}
const gaps = [], slows = [], said = [], tally = {};
const jobs = [];
if (!MAIN) { /* 只借 ride */ } else if (only && !has('--takeover')) {
  const vehicle = car ? byId(car) : usual(only), track = await loadTrack(only);
  jobs.push([only, vehicle, { to: has('--full') ? track.legs.length : Math.min(3, track.legs.length) }]);
} else if (has('--daily')) {
  const lines = await loadLines(), book = await loadBook(), days = Number(args[args.indexOf('--days') + 1]) || 60;
  for (let i = 1; i <= days; i++) { const mission = daily(new Date(Date.parse(DATE) + i * 864e5).toISOString().slice(0, 10), { lines, vehicles: VEHICLES, status: lineStatus, book }); jobs.push([mission.config.dirId, byId(mission.config.vehicleId), { mission, assist: 'easy' }]); }
} else if (has('--weekly')) {
  // 本週挑戰要拉把手的每一題，照畫面指示開一趟
  for (let i = 0; i < WEEKS.length; i++) for (const mission of weeklies(later('2027-01-04', i))) if (HARD.test(mission.kind)) jobs.push([mission.config.dirId, byId(mission.config.vehicleId), { mission, assist: 'standard' }]);
} else if (has('--tasks')) {
  for (const mission of MISSIONS) jobs.push([mission.config.dirId, withConsist(byId(mission.config.vehicleId), mission.config.consistId), { mission }]);
  for (const lesson of LESSONS) jobs.push([lesson.config.dirId, byId(lesson.config.vehicleId), { lesson }]);
} else if (has('--takeover')) {
  for (const id of only ? [only] : dirIds) {
    const all = await listServices({ dirId: id, date: dayOf(id) });
    for (const [share, at] of [[0.2, 0.3], [0.5, 0.75], [0.8, 0.5]]) {
      const s = all[Math.floor(all.length * share)], mine = s?.legs.filter((l) => l.dirId === id) ?? [], l = mine[Math.floor(mine.length * at)];
      // 三班車分別當成：只知道時刻、在站間照著時刻表的速度跑、剛離站
      const track = l && share > 0.2 && (await loadTrack(id, { vehicle: byId(s.vehicleId) ?? usual(id) })).legs[l.legIndex], seen = track && (share > 0.5 ? { s: track.stopA + Math.min(120, track.length / 4), v: 38 } : { s: track.stopA + (track.stopB - track.stopA) * at, v: 60 });
      const taken = l && await takeover(new URLSearchParams({ line: id, stop: l.legIndex, sec: l.dep + (l.arr - l.dep) * (share > 0.5 ? 0.05 : at) }), { date: dayOf(id), seen: seen || null });
      if (taken) jobs.push([id, byId(taken.vehicleId) ?? usual(id), { taken, service: s }]);
      else { console.log(`✗ ${id} 第 ${l?.legIndex} 段接不起來`); process.exitCode = 1; }
    }
    for (const job of await fromMap(id, all)) jobs.push(job);
  }
} else if (has('--service')) {
  for (const id of dirIds) {
    const all = await listServices({ dirId: id, date: dayOf(id) });
    for (const share of [0.15, 0.5, 0.85]) {
      const s = all[Math.floor(all.length * share)];
      if (s) jobs.push([id, byId(s.vehicleId) ?? usual(id), { from: s.fromStop, to: s.toStop, service: s }]);
    }
  }
} else if (DESK) {
  // 每個方向全程一趟，機車輪著換，每一款都開到
  const small = dirIds.filter((id) => /^(afr|tsc)-/.test(id)), cars = VEHICLES.filter((v) => /^(afr|tsc)$/.test(v.system) && v.loco), turn = new Map();
  for (const id of small) {
    const mine = cars.filter((v) => lineStatus(v, id)), v = mine.reduce((a, b) => ((turn.get(b.id) ?? 0) < (turn.get(a.id) ?? 0) ? b : a));
    turn.set(v.id, (turn.get(v.id) ?? 0) + 1);
    jobs.push([id, withConsist(v, undefined, id), { to: (await loadTrack(id)).legs.length }]);
  }
} else {
  if (!has('--cars')) for (const id of dirIds) {
    const { legs } = await loadTrack(id);
    jobs.push([id, usual(id), { to: has('--full') ? legs.length : Math.min(has('--surprises') ? 8 : 3, legs.length) }]);
  }
  if (!has('--full') && !has('--surprises')) for (const v of VEHICLES) {
    const id = dirIds.find((d) => lineStatus(v, d) === 'real') ?? dirIds.find((d) => lineStatus(v, d));
    if (!id) { console.log(`✗ ${v.id} 沒有可以開的路線`); process.exitCode = 1; continue; }
    jobs.push([id, byId(v.id), { to: NOVICE || OWN ? Math.min(2, (await loadTrack(id)).legs.length) : 1 }]);
  }
}
const [part, parts] = (args.find((x) => /^\d+\/\d+$/.test(x)) ?? '1/1').split('/').map(Number);
let red = 0, ran = 0;
const off = [];                                          // 上手：每一站停偏幾公尺
for (const [id, vehicle, where] of jobs.filter((_, i) => i % parts === part - 1)) {
  ran++;
  let r;
  try { r = await ride(id, vehicle, where); const wrong = where.check?.(); if (wrong) r.bad.push(wrong); } catch (e) { r = { legs: 0, stops: 0, miss: 0, late: 0, top: 0, bad: [has('--log') ? e.stack : e.message] }; }
  if (r.bad.length) { red++; process.exitCode = 1; }
  if (OWN && r.mark) off.push(...r.mark.stops.filter((x) => x.error !== null).map((x) => Math.abs(x.error)));
  console.log(`${r.bad.length ? '✗' : '✓'} ${`${id}${where.service ? ` ${where.service.no ?? ''}` : ''}${where.mission ? ` ${where.mission.key ?? where.mission.id}` : ''}${where.lesson ? ` 課 ${where.lesson.id}` : ''}${where.name ? ` ${where.name}` : ''}`.padEnd(20)} ${vehicle?.id.padEnd(16)} ${r.legs} 段 停 ${r.stops} 站 偏 ${r.miss.toFixed(2)} m 晚 ${Math.round(r.late ?? 0)} 秒 最快 ${Math.round(r.top)} km/h${r.met?.total ? ` 招呼 ${r.met.done}/${r.met.total}` : ''}${(NOVICE || OWN) && r.mark ? ` ${r.mark.total} 分（${Object.values(r.mark.items).map((x) => (x === null ? '－' : Math.round(x))).join(' ')}）` : ''}${has('--fast') ? ` 表定 ${r.minutes.toFixed(1)} 分實際 ${r.real.toFixed(1)} 分` : ''}${r.bad.length ? `｜${[...new Set(r.bad)].slice(0, 4).join('；')}` : ''}`);
}
if (MAIN) console.log(`\n${ran} 趟，${ran - red} 趟開得完，${red} 趟有問題`);
if (gaps.length) {
  gaps.sort((a, b) => a - b); slows.sort((a, b) => b[0] - a[0]);
  console.log(`從地圖接手 ${JSON.stringify(tally)}：半路接手 ${gaps.length} 趟，位置差中位 ${gaps[gaps.length >> 1].toFixed(1)} m、最大 ${gaps.at(-1).toFixed(1)} m；比地圖慢超過 2 km/h 的 ${slows.filter((x) => x[0] > 2).length} 趟（那裡的速限或煞車線比較低），最多 ${slows.slice(0, 3).map(([d, id, name, v]) => `${id} ${name} ${Math.round(v)}→${Math.round(v - d)}`).join('、')}；說明頁寫的時速差超過 5 km/h 的 ${said.length} 趟 ${said.slice(0, 4).join('、')}`);
}
if (off.length) { off.sort((a, b) => a - b); console.log(`${off.length} 站停偏：中位 ${off[off.length >> 1].toFixed(2)} m、九成在 ${off[Math.floor(off.length * 0.9)].toFixed(2)} m 內、最大 ${off.at(-1).toFixed(2)} m`); }
