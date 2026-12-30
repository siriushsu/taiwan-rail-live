// node scripts/check_ride_track_sound.mjs。離線比對車窗站表與開列車的線路檔，包含每個方向的道岔與平交道。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate as flush } from 'node:timers/promises';
import { createReader } from '../drive/audio/engine.js';
import { byId } from '../drive/data/vehicles.js';
import { listeningView, routeSound } from '../ride/ride-sound.js';
import { CARS, hasSound } from '../ride/train-sound.js';

for (const [unit, { id, rideOnly }] of Object.entries(CARS)) {
  assert(hasSound(unit, true) && byId(id), unit);
  assert.equal(hasSound(unit), !rideOnly, unit + ' 地圖與月台');
}
for (const unit of ['emu700', 'c371', 'krtc-siemens']) assert.equal(hasSound(unit), false, unit);
for (const unit of ['xmas-sleigh', 'toString']) assert.equal(hasSound(unit, true), false, unit);

const view = (choice, on = false, as = 'pano') => listeningView({
  views19: { choice }, RideOutside: { on, ready: true }, tail90: { as },
}, { view: 'front', rear90: choice === 'rear' });
for (const choice of ['salon', 'left', 'right']) assert.equal(view(choice), 'salon');
for (const choice of ['front', 'pano', 'rear', 'outside']) assert.equal(view(choice), 'cab', choice); // 隧道內車外鏡頭已收回
assert.equal(view('front', true), 'outside');
assert.equal(view('rear', false, 'salon'), 'salon', '林鐵末節端門');

const text = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const catalog = ['', 'tra/', 'all/'].flatMap(dir => JSON.parse(text('ride/' + dir + 'runtime/catalog.js').replace(/^window\.catalog\s*=\s*|;\s*$/g, '')));
const read = createReader();
let routes = 0, points = 0, gates = 0;
async function check(id, ground = false) {
  const d = JSON.parse(text('drive/data/' + (ground ? 'track_ground/' : 'track/') + id + '.json'));
  const { stations } = catalog.find(line => line.id === id);
  assert.deepEqual(d.stations.map(s => s.name), stations.map(s => s.name), id);
  const cases = [['emu700', ground ? 'tainan=ground' : '', d.turnouts]];
  if (id.startsWith('tymc-A-')) cases.push(['tymc-express', '', d.expressTurnouts]);
  if (id === 'mrt-R-b') cases.push(['c371', 'beitouStart=1', d.beitouTurnouts]);
  const all = new Set(cases.flatMap(([, , list]) => list.map(([m]) => m)));
  for (const [unit, query, list] of cases) {
    const route = routeSound(unit, new URLSearchParams(query)), label = [id, unit, query].join(' ');
    route({ id, i: 0 }, 0, 0);
    await flush();
    for (const [i, s] of stations.entries()) {
      const base = ground ? d.stations[i].m : s.s - stations[0].s;
      assert(Math.abs(route({ id, i }, 0, 0).head - base) < .01, label + ' ' + s.name);
    }
    // 推進時客室在機車前面。車頭座標仍要交給引擎，聽到的事件則以座位為準。
    const at = (m, last, offset = d.reverse ? -61 : 32) => {
      const i = Math.min(d.legs.length - 1, Math.max(0, d.stations.findLastIndex(s => s.m <= m + offset)));
      const ear = m - d.stations[i].m;
      return route({ id, i }, ear + offset, ear, last);
    };
    const expected = new Set(list.map(([m]) => m));
    for (const m of all) {
      assert.equal(at(m + .25, at(m - .25)).turnout, expected.has(m), label + ' 道岔 ' + m);
    }
    for (const { m } of d.crossings) for (const gap of [.25, -.25]) {
      const { crossing, behind } = at(m - gap), silent = /^(ntdlrt|ntalrt|krtc-C)-/.test(id);
      const { cross } = read({ v: 12, a: 0, behind, crossAtEar: crossing });
      assert(silent ? crossing === null && cross === 999 : Math.abs(cross - gap) < .001, label + ' 路口 ' + m);
    }
    routes++; points += list.length; gates += d.crossings.length;
  }
}

// 走正式的 loadTrackData，檢查地面版與地下版共用頁面時不會撞快取。
const fetch = globalThis.fetch;
try {
  globalThis.fetch = async url => ({ ok: true, json: () => JSON.parse(readFileSync(url, 'utf8')) });
  for (const { id } of catalog) await check(id);
  for (const dir of ['a', 'b']) await check('tra-west-south-' + dir, true);
} finally { globalThis.fetch = fetch; }

// 第一段抓不到不應每格重試。換站後恢復，舊線延遲回來也不會蓋掉新線。
const a = { id: 'tra-west-north-a', i: 0 }, b = { id: 'tra-west-north-b', i: 1 };
const data = { id: b.id, stations: [{ m: 0 }, { m: 1000 }], turnouts: [[1100, 1]], crossings: [{ m: 1100 }, { m: 1265 }] };
const pending = Promise.withResolvers();
let calls = 0;
const route = routeSound('emu700', new URLSearchParams(), async id => {
  if (++calls === 1) throw Error('503');
  return id === a.id ? pending.promise : data;
});
route(b, 0, 0); await flush();
assert.deepEqual(route(b, 0, 0), {}); assert.equal(calls, 1);
route({ ...b, i: 0 }, 0, 0); await flush();
assert.equal(route(b, 0, 0).head, 1000);
const rear = route(b, 259, 99);
assert.equal(read({ v: 12, a: 0, behind: rear.behind, crossAtEar: rear.crossing, crossing: 6 }).cross, 1, '車尾最近的平交道');
assert(route(b, 261, 101, rear).turnout, '車頭過了 160 公尺後車尾才響');
const last = route(b, 109, 99);
assert(route(b, 111, 101, last).turnout);
assert(!route(b, 110, 110, last).turnout, '換座');
assert(!route(b, 200, 190, last).turnout, '跳站');
assert.deepEqual(route(a, 0, 0, last), {});
route(b, 0, 0); await flush();
pending.resolve({ ...data, id: a.id }); await flush();
assert.equal(route(b, 111, 101, { ...last, id: a.id }).turnout, false, '轉線');
assert.equal(route(b, 111, 101).id, b.id);
console.log(`列車視角聲音通過，${Object.keys(CARS).length} 款車、${routes} 組進路、${points} 處道岔、${gates} 處平交道與路口`);
