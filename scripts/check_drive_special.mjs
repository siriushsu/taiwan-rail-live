// node scripts/check_drive_special.mjs：聖誕老人每天的行程，從地圖和列車視角都接得到開車頁（drive/core/special.js、takeover.js）。
// 一季裡每一趟都挑起站等發車、半路、快到站三個時刻，核對接手的線、位置、終點與時刻。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (url) => {
  const file = fileURLToPath(String(url).split('?')[0]), ok = fs.existsSync(file), body = ok ? fs.readFileSync(file) : null;
  return { ok, status: ok ? 200 : 404, text: async () => body.toString(), json: async () => JSON.parse(body), arrayBuffer: async () => body, body: ok && new Blob([body]).stream() };
};
const desk = new Map();
globalThis.sessionStorage = { getItem: (k) => desk.get(k) ?? null, setItem: (k, v) => desk.set(k, v) };
await import('../my-train-plan.js'); await import('../xmas-sleigh-plan.js');
const [{ special }, { takeover }, { buildRun }] = await Promise.all(['special', 'takeover', 'services'].map((f) => import(`../drive/core/${f}.js`)));
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const P = globalThis.MyTrainPlan, X = globalThis.XmasSleighPlan, lines = json('data/tra.json').lines, graph = P.buildGraph(lines, X.SYS), ctx = { graph, pool: X.stationPool(lines, json('data/tra_station_class.json'), graph) };

let n = 0; const bad = [];
const days = Array.from({ length: 37 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10)), step = process.argv.includes('--all') ? 1 : 6;
for (const day of days.filter((_, i) => i % step === 0)) for (const trip of X.dayTrips(day, ctx)) {
  // 同 index.html 的 xmasSleighRecord
  const last = trip.stops.length - 1, stops = trip.stops.map((s, i) => { const sec = i ? i === last ? trip.arr : Math.round(trip.dep + (trip.arr - trip.dep) * s.km / trip.km) : trip.dep; return { name: graph.nodes.get(s.key).name, arrSec: i ? sec : trip.wait, depSec: sec, stop: !i || i === last }; });
  desk.set('railisland.drive.special', JSON.stringify({ vehicleId: 'xmas-sleigh', sys: X.SYS, stops }));
  const own = await special('xmas-sleigh'), name = `${day} ${trip.fromName}→${trip.toName}`;
  if (!own) { bad.push(`${name}：對不到車窗的路線`); continue; }
  for (const [part, from] of [[0, 'map'], [0.4, 'map'], [0.4, 'ride'], [0.97, 'map']]) {
    n++;
    const sec = part ? trip.dep + part * (trip.arr - trip.dep) : trip.dep - 120, k = Math.max(0, own.legs.findIndex((l) => sec < l.arr)), leg = own.legs[k], f = Math.max(0, (sec - leg.dep) / (leg.arr - leg.dep));
    const q = new URLSearchParams({ line: leg.dirId, stop: leg.legIndex, sec: Math.round(sec), special: 'xmas-sleigh', car: 'xmas-sleigh', from, ...(from === 'map' && { f: f.toFixed(4), ...(part ? { kmh: 90 } : { halt: 1 }) }) });
    const c = await takeover(q, { date: day, service: own }), say = (what) => bad.push(`${name} ${from} ${part}：${what}`);
    if (!c) { say('接不到'); continue; }
    if (c.vehicleId !== 'xmas-sleigh') say(`車變成 ${c.vehicleId}`);
    if (c.jump && part < 0.9) say(`跳走了 ${c.jump}`);
    if (part < 0.9 && (c.dirId !== leg.dirId || c.fromStop !== leg.legIndex)) say(`從 ${c.dirId} ${c.fromStop} 開始，不是 ${leg.dirId} ${leg.legIndex}`);
    const run = await buildRun(c), end = run.legs.at(-1);
    if (from === 'map' && part < 0.9 && end.to !== own.to) say(`開到 ${end.to}`);
    if (run.legs.some((l) => l.official || !(l.arr > l.dep))) say('時刻不對');
  }
}
for (const x of bad) console.log(`未過  ${x}`);
console.log(bad.length ? `${bad.length} 項未過（共 ${n} 次接手）` : `全部通過（${n} 次接手）`);
process.exit(bad.length ? 1 : 0);
