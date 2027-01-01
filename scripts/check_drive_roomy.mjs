// 開列車：時刻表排得很鬆的站間。出發時說清楚，照平常開到不說他錯、不扣分；本來就不鬆的捷運站間不說「時間給得多」。約半分鐘。
// 用法：node scripts/check_drive_roomy.mjs
const stub = () => new Proxy(function () {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => '' : k === 'matches' ? false : stub()), apply: () => stub(), set: () => true });
Object.assign(globalThis, { matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, document: { documentElement: { dataset: {} }, querySelectorAll: () => [], createElement: stub, addEventListener() {} } });
const load = (f) => import(new URL(`../drive/${f}`, import.meta.url));
const { ride } = await import('./check_drive_trips.mjs');
const [{ byId, vehiclesForLine }, { createSteps }, { createAdvice }, { createWhy }, { createScore }, { listServices }, { loadTrack }] = await Promise.all(['data/vehicles.js', 'core/steps.js', 'ui/prompt.js', 'core/why.js', 'core/score.js', 'core/services.js', 'core/track.js'].map(load));
const DATE = '2026-12-24', bad = [];
const SCOLD = /^(early(Pass)?|tip\.(early|trim))$|^why\.(early|trim|ample|glideEarly)$/, SLOWLY = /^(pace(Pass)?|tip\.(powerTo|moreTo))$|^why\.(gentle|glide)$/;   // 說他太早、叫他開慢

/** 照平常的速度開（不理時刻表），記下看到的每一種提示、出發時的說明與成績。first：只看到第一個停靠站 */
async function drive(id, vehicle, where, assist, first) {
  const steps = createSteps(), advice = createAdvice({ simple: false, push: 'down', opens: 'guard' }), seen = new Map(), score = createScore({ assist, run: { system: vehicle.kind } });
  const stop = () => score.live().stops.find((s) => s.stops);
  let track, told = null;
  const why = createWhy({ track: () => track, vmaxKmh: vehicle.vmaxKmh });
  const r = await ride(id, vehicle, { ...where, assist, events: (type, data) => { score.event(type, data); if (type === 'depart') told ??= data.room ?? false; }, watch(snap, input, { lines }) {
    track = lines.find((l) => l.last >= snap.leg.index).track;
    score.feed(snap);
    const key = assist === 'own' ? (snap.step = steps.next(snap))?.id : advice(snap)?.[0], reason = why(snap, key)?.[0];
    if (snap.phase === 'running' && !(first && stop())) for (const k of [key, reason]) if (k) seen.set(k, (seen.get(k) ?? 0) + 1);
  } });
  if (r.bad.length) bad.push(`${id} ${assist} 開不完：${r.bad[0]}`);
  return { seen: [...seen.keys()], told, stop: stop() };
}

// 班表本來就很鬆的真班次：表定比平常開多好幾分鐘。一段中途沒有通過的站，一段有
for (const [id, no, a, b] of [['tra-taitung-b', '402', '關山', '臺東'], ['tra-south-link-a', '5899', '加祿', '大武']]) {
  const names = (await loadTrack(id)).stations.map((s) => s.name), from = names.indexOf(a), to = names.indexOf(b);
  const service = (await listServices({ dirId: id, date: DATE })).find((s) => s.no === no);
  for (const assist of ['own', 'standard']) {
    const { seen, told, stop } = await drive(id, byId(service.vehicleId), { service, from, to }, assist, true), name = `${id} ${no} ${a}→${b} ${assist}`;
    console.log(name, told ? `表定 ${Math.round(told.plan)} 秒、平常 ${Math.round(told.usual)} 秒` : '出發沒說', `到站早 ${-stop.late} 秒、準點 ${stop.scores.time} 分`);
    if (!told) bad.push(`${name}：出發時沒說時間很多`);
    if (!(stop.late < -90)) bad.push(`${name}：沒有開出早到的情況（${stop.late} 秒），等於沒驗`);
    if (!seen.some((k) => /roomy/.test(k))) bad.push(`${name}：路上沒說快慢都可以`);
    for (const k of seen.filter((k) => SCOLD.test(k))) bad.push(`${name}：照平常開，出現 ${k}`);
    if (stop.scores.time < 100 || stop.deductions.some((d) => d.code === 'ahead')) bad.push(`${name}：班表鬆，早到卻扣分（準點 ${stop.scores.time}）`);
  }
}

// 平常開就剛好的站間：不說時間很多，也不叫他開慢
for (const [id, a, b] of [['mrt-R-a', 11, 13], ['mrt-R-b', 13, 16]]) for (const assist of ['own', 'standard']) {
  const list = await listServices({ dirId: id, date: DATE });
  for (const service of [null, list[Math.floor(list.length / 2)]]) {
    const { seen, told } = await drive(id, service ? byId(service.vehicleId) : vehiclesForLine(id, { realOnly: true })[0], { service, from: a, to: b }, assist), wrong = seen.filter((k) => SLOWLY.test(k) || SCOLD.test(k) || /roomy/.test(k));
    if (told || wrong.length) bad.push(`${id} ${assist} ${service ? '照班次' : '自己挑的'}：時刻不鬆，卻出現 ${told ? '時間很多 ' : ''}${wrong}`);
  }
}
for (const b of bad) console.log('✗', b);
console.log(bad.length ? `${bad.length} 處不對` : '寬鬆的站間說清楚、不扣分，不鬆的不說');
process.exit(bad.length ? 1 : 0);
