// node scripts/check_beitou_arrival.mjs
// 淡水信義線開到北投為止的區間車：地圖上從奇岩出站、進第 3 月台到折返開走，要走同一股、一路不跳；全程車照舊走第 1、2 月台。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createMetroPhysicalMotion} from '../rail-3d/physical/metro-motion.js';
const read = f => JSON.parse(fs.readFileSync(new URL('../rail-3d/physical/' + f, import.meta.url)));
const pack = read('metro-network.json'), profiles = read('metro-display-profiles.json'), levels = read('level-profiles.json');
for (const [id, e] of Object.entries(profiles.entries)) e.level = levels.entries[id] ?? null;
const names = pack.routes['mrt:R:1'].stationNames, N = names.length, at = names.indexOf('北投'), last = N - 1;
const line = id => ({_sys: 'mrt', id, color: '#e3002c', stations: pack.routes[`mrt:${id}:1`].stationNames.map(name => ({name})), shape: [[25.1, 121.5], [25.2, 121.5]]});
const R = line('R'), X = line('R_XBT'), metres = (a, b) => Math.hypot((a.lon - b.lon) * 100750, (a.lat - b.lat) * 110900), way = p => String(p.route.edges.findLast((e, i) => p.route.path.d[i] <= p.chainageM).wayId);
const bad = [], say = (ok, text) => { if (!ok) bad.push(text); };
const plan = (from, to, sec) => t => from + (to - from) * Math.min(1, t / sec);
// 一台車先北上到北投，停一下，換編號或沿用原編號往南開；同時有一台全程車經過第 1 月台、一台從新北投回來。每格 0.2 秒。
for (const id of ['same', 'new']) for (const through of [false, true]) {
  const motion = createMetroPhysicalMotion(pack, profiles), label = `${id === 'same' ? '折返沿用車號' : '折返換車號'}${through ? '、旁邊有全程車' : ''}`; let prev = null, jump = 0, stop = null, other = null, otherJump = 0; const ways = new Set();
  for (let t = 0; t < 330; t += .2) {
    motion.beginFrame();
    const north = t < 180, progress = north ? plan(at - 2, at, 160)(t) : plan(at, at - 2, 150)(t - 180);
    const p = motion.sample(R, {progress}, north ? 1 : -1, {id: id === 'same' || north ? 'A' : 'B', to: north ? at : 5}); assert(p.physical);
    if (prev) jump = Math.max(jump, metres(prev, p)); prev = p; ways.add(way(p)); if (t > 165 && t < 166) stop = way(p);
    if (through) { const q = motion.sample(R, {progress: Math.min(at + 2, at - 2 + t / 60)}, 1, {id: 'C', to: last}); if (other) otherJump = Math.max(otherJump, metres(other, q)); other = q; if (Math.abs(q.chainageM - q.route.offsets?.[at]) < 1) say(way(q) === '1246426445', `全程車停在 ${way(q)}`); }
    const back = motion.sample(X, {progress: Math.max(0, 1 - t / 120)}, -1, {id: 'X', to: 0}); if (t > 125) say(way(back) === '50893522' || way(back) === '24836068', `新北投支線停在 ${way(back)}`);
  }
  say(stop === '265150566', `${label}：停在 ${stop}，不是第 3 月台那一股`); say(jump < 6, `${label}：一格跳了 ${jump.toFixed(1)} 公尺`); say(otherJump < 6, `${label}：全程車跳了 ${otherJump.toFixed(1)} 公尺`);
  say(ways.has('131588134') && ways.has('131588126'), `${label}：進站沒有走奇岩站外右側的岔道`); console.log(`地圖 ${label}：停 ${stop}，每格最多移動 ${jump.toFixed(1)} 公尺`);
}
// 列車視角與開列車：同一班車開進第 3 月台，停在南下始發的那一股、同一個地方；停全程車的照舊進第 1 月台
const {open, journey, data} = await import('./check_drive_platforms.mjs'), {vehiclesForLine} = await import('../drive/data/vehicles.js'), car = vehiclesForLine('mrt-R-a', {realOnly: true})[0];
const world = (t, s) => { const q = t.w.curve90.curve(t.w.curve90Data[t.trip.id])(t.trip.a.s + s, s); return [q[0], q[1]]; }, drive = async (dirId, first, last) => { const {page, url} = await journey([{dirId, first, last}], car); return {page, url}; };
const view = (id, i, query) => { const page = open(`?line=${id}&stop=${i}${query}`, null); return {w: page.w, trip: page.trip(i), page}; }, on = (t, s) => String(t.trip.style.at(s).way);
const back = view('mrt-R-b', 6, '&beitouStart=1'), home = world(back, 0), plain = view('mrt-R-a', 20, '');
say(on(plain, plain.trip.length) === '1246426445', `列車視角：全程車停在 ${on(plain, plain.trip.length)}`);
const {page: game, url} = await drive('mrt-R-a', 0, 20), {url: full} = await drive('mrt-R-a', 0, data('mrt-R-a').legs.length - 1);
say(/[?&]beitouEnd=1/.test(url), '開列車：開到北投為止的沒有換到第 3 月台'); say(!/beitouEnd/.test(full), '開列車：全程車也換到第 3 月台了');
for (const [label, t] of [['列車視角', view('mrt-R-a', 20, '&beitouEnd=1')], ['開列車', {w: game.w, trip: game.trip(20), page: game}]]) {
  const end = t.trip.length, halt = world(t, end), off = Math.hypot(halt[0] - home[0], halt[1] - home[1]), ways = new Set(); let prev = null, heading = null, bend = 0, step = 0;
  for (let s = end - 754; s <= end + 200; s += 2) { const p = world(t, s); if (prev) { const h = Math.atan2(p[1] - prev[1], p[0] - prev[0]), d = Math.hypot(p[0] - prev[0], p[1] - prev[1]); step = Math.max(step, Math.abs(d - 2)); if (heading != null) bend = Math.max(bend, Math.abs(Math.atan2(Math.sin(h - heading), Math.cos(h - heading))) / d); heading = h; } prev = p; if (s <= end) ways.add(on(t, s)); }
  say(on(t, end) === '265150566', `${label}：停在 ${on(t, end)}，不是第 3 月台那一股`); say(off < 12, `${label}：到站與始發的停車處差 ${off.toFixed(1)} 公尺`); say(step < .12 && bend < 1 / 190, `${label}：路徑不平順，最急 R${(1 / bend).toFixed(0)}、每 2 公尺差 ${step.toFixed(2)}`);
  say(['131588134', '131588126', '318835845'].every(w => ways.has(w)), `${label}：沒有走奇岩站外右側的岔道（${[...ways]}）`);
  console.log(`${label}：停 ${on(t, end)}，離始發停車處 ${off.toFixed(1)} 公尺，最急 R${(1 / bend).toFixed(0)}`);
}
if (bad.length) { for (const b of new Set(bad)) console.log('✗ ' + b); process.exitCode = 1; } else console.log('✓ 北投區間車到站、折返都在第 3 月台，中間不跳');
