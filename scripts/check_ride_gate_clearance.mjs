#!/usr/bin/env node
// 台鐵車窗（列車視角、開列車共用）的平交道設備有沒有進到車身範圍。不開瀏覽器。
//   node scripts/check_ride_gate_clearance.mjs [方向前綴…] [--list] [--json 檔] [--jobs 幾個程序] [--traffic]
// 官方里程上的每一處平交道、兩個方向，實際蓋那一段的地面、街道與鋼軌，量三種東西離鋼軌網格多遠：
//   街道的設備（遮斷桿從放下到升起、桿座、警報機、交叉板）、場景包立的交叉板、開列車自己搭的遮斷機。
// 股道只認畫出來的鋼軌，不用場景自己的離軌函式，那支漏算的股道這裡才看得到。
// 鋪面壓在鋼軌正上方的每一點，要跟軌頂齊平（SINK～RISE）。
// --traffic 改量街上的車：實際讓車流跑，列車（自己的、對向的）到平交道前 CLEAR 秒起，鐵軌上不能有車（SIMS 是各種情境）。
// 圖磚快取放在環境變數 GROUND 指的資料夾，沒給就放系統暫存夾；第一次跑要下載。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import {execFile, fork} from 'node:child_process';
import {fileURLToPath, pathToFileURL} from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const HALF = 1.6, LOW = .3, HIGH = 5;           // 車身範圍：軌道中心左右、離軌面多高
const RAIL = 1.067/2 + .035;                    // 軌道中心到鋼軌中線
const SINK = -.1, RISE = .05;                   // 鋪面最多比軌頂低、高幾公尺
const CLEAR = 3;                                // 列車還有幾秒到的時候，鐵軌上要淨空（街上的時鐘）
const SIMS = [
  {name:'1 倍', fps:20}, {name:'8 倍', rate:8, fps:15, late:450}, {name:'8 倍又卡頓、街道剛蓋好', rate:8, fps:15, late:300, hitch:1},
  {name:'8 倍、車頭車尾輪流看', rate:8, fps:20, view:2}, {name:'對向車緊接著來', fps:20, meet:6}, {name:'等了很久才來對向車', fps:20, meet:60},
];
const AROUND = 200, LOOK = 30;                  // 前後各蓋幾公尺、離平交道多遠以內的設備算它的
const args = process.argv.slice(2), has = x => args.includes(x), value = x => has(x) ? args[args.indexOf(x) + 1] : null;
const GROUND = '@地面';                         // 臺南地下化以前的地面線，開列車可以選
const CACHE = process.env.GROUND || path.join(os.tmpdir(), 'railisland-ground');

if (process.send) process.on('message', async ([id, part, parts, traffic]) => { try { process.send({rows:await survey(id, part, parts, traffic)}); } catch (e) { process.send({error:`${id}：${e.stack}`}); } });
else await main();

async function main() {
  const wanted = args.filter((x, i) => !x.startsWith('--') && !['--json', '--jobs'].includes(args[i - 1])), began = Date.now();
  const ids = fs.readdirSync(path.join(ROOT, 'drive/data/track')).map(f => f.slice(0, -5)).filter(id => id.startsWith('tra-')).flatMap(id => fs.existsSync(path.join(ROOT, `drive/data/track_ground/${id}.json`)) ? [id, id + GROUND] : id).filter(id => !wanted.length || wanted.some(x => id.startsWith(x)));
  const jobs = [], rows = [], SIZE = 12;
  for (const id of ids) { const n = crossings(id).length, parts = Math.ceil(n/SIZE); for (let k = 0; k < parts; k++) jobs.push([id, k, parts, has('--traffic')]); }
  fs.mkdirSync(CACHE, {recursive:true});
  await Promise.all(Array.from({length:Math.min(jobs.length, +value('--jobs') || Math.max(2, Math.min(7, os.cpus().length >> 1)))}, async () => {
    const child = fork(fileURLToPath(import.meta.url), [], {execArgv:['--no-warnings']});
    for (let job; job = jobs.shift();) { const r = await new Promise((ok, no) => { child.once('message', ok); child.once('exit', code => no(Error('子程序結束 ' + code))); child.send(job); }); child.removeAllListeners('exit'); if (r.error) { child.kill(); throw Error(r.error); } rows.push(...r.rows); }
    child.kill();
  }));
  rows.sort((a, b) => a.id.localeCompare(b.id) || a.m - b.m);
  if (value('--json')) fs.writeFileSync(value('--json'), JSON.stringify(rows, null, 1));
  const red = rows.filter(r => r.bad.length), count = k => rows.reduce((n, r) => n + r[k], 0), all = ids.reduce((n, id) => n + crossings(id).length, 0);
  if (has('--traffic')) {
    console.log(`量了 ${ids.length} 個方向、${rows.length} 處平交道（${((Date.now() - began)/1e3).toFixed(0)} 秒），列車到之前 ${CLEAR} 秒起、到整列通過為止鐵軌上還有車的：`);
    for (const {name} of SIMS) { const run = rows.map(r => r.runs.find(x => x.name === name)).filter(Boolean); console.log(`  ${name}：${run.filter(x => x.left <= CLEAR).length} 處（量了 ${run.length} 處，附近有車 ${run.reduce((n, x) => n + x.cars, 0)} 格次，最早 ${Math.min(99, ...run.map(x => x.left)).toFixed(1)} 秒）`); }
    for (const r of has('--list') ? rows : red) console.log(`  ${r.id} ${r.m} ${r.name}（${r.from}－${r.to}）${r.bad.length ? '：' + r.bad.map(b => `${b.name} 還有 ${b.left.toFixed(1)} 秒${b.shut ? '' : '、遮斷桿沒放下'}`).join('；') : ''}`);
    console.log(red.length ? `有 ${red.length} 處平交道，列車到的時候鐵軌上還有車` : '列車到的時候，鐵軌上都沒有車');
    process.exitCode = red.length || rows.length !== all || !rows.some(r => r.runs.some(x => x.cars)) ? 1 : 0; return;
  }
  console.log(`量了 ${ids.length} 個方向、${rows.length} 處平交道（${((Date.now() - began)/1e3).toFixed(0)} 秒）：街道的遮斷桿 ${count('arms')} 支、場景包的交叉板 ${count('marks')} 座、開列車自己搭的遮斷機 ${count('own')} 座`);
  for (const r of has('--list') ? rows : red) console.log(`  ${r.id} ${r.m} ${r.name}（${r.from}－${r.to}）${r.bad.length ? '：' + r.bad.map(b => b.off === undefined ? `鋪面跟軌頂差 ${b.low.toFixed(2)}～${b.high.toFixed(2)} 公尺` : `${b.what} 離軌道中心 ${b.off.toFixed(2)} 公尺`).join('、') : ''}`);
  const empty = rows.filter(r => !r.rails); if (empty.length) console.log('沒有量到鋼軌：' + empty.map(r => r.id + ' ' + r.m).join('、'));
  console.log(red.length ? `有 ${red.length} 處平交道的設備在車身範圍內，或鋪面沒跟軌面齊平` : '平交道設備都在車身範圍外，鋪面都跟軌面齊平');
  process.exitCode = red.length || empty.length || rows.length !== all ? 1 : 0;
}
function crossings(id) {
  const all = f => JSON.parse(read(`drive/data/${f}.json`)).crossings ?? [], base = id.replace(GROUND, ''), list = all('track/' + base);
  return base === id ? list : all('track_ground/' + base).filter(c => !list.some(x => x.m === c.m && x.name === c.name));
}

// ---- 圖磚：只留高度、水面與馬路，樹跟房子不蓋 ----
async function tile(id) {
  const file = path.join(CACHE, id + '.bin');
  if (!fs.existsSync(file)) {
    const url = /'(https:[^']*roads-[0-9a-f]+\/)'/.exec(read('ride/tra/assets.js'))[1] + `tile/${id}.bin`;
    const {error, stdout} = await new Promise(ok => execFile('curl', ['-s', '-m', '60', '--retry', '3', '-w', '%{stderr}%{http_code}', url], {encoding:'buffer', maxBuffer:1e8}, (error, stdout, stderr) => ok({error:error || !/^(200|404)$/.test(stderr.toString().trim()) && Error(stderr.toString()), stdout:/404/.test(stderr.toString()) ? Buffer.alloc(0) : stdout})));
    if (error) throw error;
    fs.writeFileSync(file + process.pid, stdout); fs.renameSync(file + process.pid, file);
  }
  const b = fs.readFileSync(file); if (!b.length) return null;
  const d = JSON.parse(b[0] === 31 ? zlib.gunzipSync(b) : b);
  return zlib.gzipSync(JSON.stringify([d[0], d[1].map(c => c ? 35 : 0), [], d[3], []]), {level:1}).toString('base64');
}

// ---- 一個方向的幾處平交道 ----
async function survey(key, part, parts, traffic) {
  const id = key.replace(GROUND, '');
  const {open, journey, trio, data, put} = await import('./check_drive_platforms.mjs'), T = await import(pathToFileURL(path.join(ROOT, 'ride/runtime/three.js')).href);
  const last = data(id).legs.length - 1, trip = await journey([{dirId:id, first:0, last}], trio(id)[0].v);
  for (const s of trip.plan.stops) s.track = null;
  const page = open(trip.url + (key === id ? '' : '&tainan=ground'), trip.plan), {w} = page, K = w.pack90;
  const run = (f, edit = s => s) => { w.document.currentScript = {src:'http://ride.test/' + f}; vm.runInContext(edit(read(f)).replace(/\bimport\(/g, 'import90('), w, {filename:f}); };
  w.document.baseURI = 'http://ride.test/ride/tra/runtime/';
  w.atob ??= atob; w.rideQuality = {loaded:'fine'}; w.tail90 ??= {back:0, rear:false}; w.matchMedia ??= () => ({matches:false});
  w.loadRideResource = n => { n.remove = () => {}; n.onload(); };
  run('ride/runtime/modules/street/fixtures.js', s => s.replace('const C = {', 'const C = window.paint90 = {'));
  for (const f of ['ride/runtime/modules/street/models.js', 'ride/tra/runtime/modules/street/gates.js', 'ride/runtime/modules/street/street.js']) run(f);
  w.DriveScene ??= {};
  run('ride/runtime/modules/drive/crossing.js', s => s.replace('  Object.assign(api, {', '  w.gate90 = {Site, tracks, brink, BAR, WIDE, set three(x) { T = x; }};\n  Object.assign(api, {'));
  w.gate90.three = T;
  let dist, fixed; const {road} = w.street90, build = w.street90Fixtures;
  w.street90.road = (...a) => { dist = a[6]; return road(...a); };
  w.street90Fixtures = (...a) => fixed = build(...a);
  const stations = w.catalog.find(r => r.id === id).stations, trips = new Map(), rows = [];
  for (const c of crossings(key).filter((_, k) => k % parts === part)) {
    let i = 0; while (i < last && stations[i + 1].s <= c.m) i++;
    if (!trips.has(i)) { const t = page.trip(i); trips.set(i, {t, ...await page.build(t, {rails:true})}); }
    const {t, list, draw} = trips.get(i), at = c.m - t.a.s, [E, N] = t.position(0), C = t.at(at), row = {id:key, m:c.m, name:c.name, from:t.a.name, to:t.b.name, leg:i, bad:[], arms:0, marks:0, own:0, rails:0};
    rows.push(row); draw(at);

    // 畫出來的鋼軌，取平面上的邊
    const edges = [], seen = new Set();
    if (!traffic) for (const o of list) if (o.name === 'section') { o.updateMatrixWorld(true); o.traverseVisible(m => {
      if (!m.isMesh || m.name !== 'rail') return;
      const V = m.geometry.attributes.position, I = m.geometry.index, e = m.matrixWorld.elements, n = (I ?? V).count, P = [];
      for (let k = 0; k < V.count; k++) P.push(put(e, V.getX(k), V.getY(k), V.getZ(k)));
      for (let k = 0; k < n; k += 3) { const q = [0, 1, 2].map(j => P[I ? I.getX(k + j) : k + j]); for (let j = 0; j < 3; j++) { const a = q[j], b = q[(j + 1)%3]; if (Math.hypot(a[0] - b[0], a[2] - b[2]) < .3 || Math.min(Math.hypot(a[0] - C.x, a[2] - C.z), Math.hypot(b[0] - C.x, b[2] - C.z)) > 90) continue; const key = [a, b].map(p => p.map(x => x.toFixed(2)).join()).sort().join('|'); if (!seen.has(key)) { seen.add(key); edges.push([a, b]); } } }
    }); }
    row.rails = edges.length;
    // 離最近的鋼軌多遠，換算成離軌道中心
    const check = (what, points) => {
      let worst = null;
      for (const [x, y, z] of points) for (const [a, b] of edges) {
        const dx = b[0] - a[0], dz = b[2] - a[2], k = Math.max(0, Math.min(1, ((x - a[0])*dx + (z - a[2])*dz)/(dx*dx + dz*dz))), d = Math.hypot(x - a[0] - dx*k, z - a[2] - dz*k);
        if (d > HALF - RAIL || worst && d >= worst.d) continue;
        const up = y - a[1] - (b[1] - a[1])*k; if (up > LOW && up < HIGH) worst = {what, d, off:d + RAIL, x, y:up, z};
      }
      if (worst) row.bad.push(worst);
    };

    // 這一點踩在鋼軌上的話，軌頂多高
    const crown = (x, z) => { let top = null; for (const [a, b] of edges) { const dx = b[0] - a[0], dz = b[2] - a[2], k = Math.max(0, Math.min(1, ((x - a[0])*dx + (z - a[2])*dz)/(dx*dx + dz*dz))); if (Math.hypot(x - a[0] - dx*k, z - a[2] - dz*k) < .12) top = Math.max(top ?? -Infinity, a[1] + (b[1] - a[1])*k); } return top; };

    // 街道
    const want = new Set(); for (const x of [-AROUND, 0, AROUND]) for (const y of [-AROUND, 0, AROUND]) want.add(`E${Math.floor((E + C.x + x)/1280)}_N${Math.floor((N - C.z + y)/1280)}`);
    w.__railTerrain ??= {}; for (const k of want) if (!(k in w.__railTerrain)) { const d = await tile(k); if (d) w.__railTerrain[k] = d; }
    w.summary45 = {id:id + '/' + i}; dist = fixed = null;
    const scene = new T.Group(); if (traffic) new T.Group().add(scene); // 沒有掛在場景底下的街道不會跑車
    const {height} = await K.land(scene, E, N, t.points(at - AROUND, at + AROUND), {value:0}, false, t.style);
    const plan = {stats:{}, plots:(K.town[id + '/' + i] ?? []).map(key => { const [a, b] = key.slice(1).split('_').map(Number); return {key, X:302344 + a*352, Y:2774152 + b*352, size:352, markers129:K.marks[key]}; })};
    w.street90.layer(scene, plan, E, N, height, dist);
    let L = null; for (let n = 0; n < 5e3 && !(L && L.parent === scene); n++) { scene.userData.drawStreet48(0, {x:C.x, z:C.z}); L = w.street90.now; if (w.street90.state.error) throw w.street90.state.error; }
    if (L?.parent !== scene) throw Error(`${id} ${c.m} 街道沒有蓋好`);
    if (traffic) { row.runs = flow({w, t, at, L, scene, dist}); row.bad = row.runs.filter(x => x.left <= CLEAR); continue; }
    const near = (x, z) => Math.hypot(x - C.x, z - C.z) < LOOK, m = new T.Object3D; m.rotation.order = 'YXZ';
    for (const g of L.crossings) if (near(g.x, g.z)) for (const q of g.arms) {
      row.arms++; const P = [];
      for (const open of [0, .25, .5, .75, 1]) { m.position.set(q.x, q.y, q.z); m.rotation.set(-open*1.42, q.a, 0); m.scale.set(1, 1, q.l); m.updateMatrix(); for (let u = 0; u <= q.l; u += .1) P.push(put(m.matrix.elements, 0, 0, u/q.l)); }
      check('遮斷桿', P);
    }
    if (fixed) {
      const {position:V, color:K} = fixed.attributes, P = [], paint = [w.paint90.road, w.paint90.slab, w.paint90.side].map(c => c.map(Math.fround).join()), over = [];
      for (let k = 0; k < V.count; k += 3) {
        const q = [0, 1, 2].map(j => [V.getX(k + j), V.getY(k + j), V.getZ(k + j)]); if (!near(q[0][0], q[0][2])) continue;
        const kind = paint.indexOf([K.getX(k), K.getY(k), K.getZ(k)].join());
        if (kind === 0 || kind === 1) for (let a = 0; a <= 8; a++) for (let b = 0; a + b <= 8; b++) { const p = [0, 1, 2].map(j => q[0][j] + ((q[1][j] - q[0][j])*a + (q[2][j] - q[0][j])*b)/8), top = crown(p[0], p[2]); if (top !== null && Math.abs(p[1] - top) < 2.5) over.push(p[1] - top); }
        if (kind >= 0) continue;
        for (let j = 0; j < 3; j++) { const a = q[j], b = q[(j + 1)%3], n = Math.ceil(Math.hypot(...a.map((v, x) => v - b[x]))/.4); for (let u = 0; u < n; u++) P.push(a.map((v, x) => v + (b[x] - v)*u/n)); }
      }
      check('桿座或立柱', P);
      if (over.length) { const low = Math.min(...over), high = Math.max(...over); row.pave = [low, high]; if (low < SINK || high > RISE) row.bad.push({what:'鋪面', low, high}); }
    }
    for (const q of plan.plots) for (const [kind, u, v] of q.markers129 ?? []) { const x = q.X - E + u, z = N - q.Y + v; if (kind !== 1 || !near(x, z) || dist.pier(x, z, true) < 5.3) continue; row.marks++; const y = height(E + x, N - z); check('場景包的交叉板', [-.48, 0, .48].flatMap(a => [0, 1, 2, 3].map(h => [x + a, y + h, z]).concat([0, 1, 2, 3].map(h => [x, y + h, z + a])))); }

    // 開列車自己搭的：街道沒畫這一處、或太久沒載好時才搭。照標誌表擺一次，照街道的路擺一次
    if (t.kind(at) === 0) {
      const {Site, tracks, brink, BAR, WIDE} = w.gate90, site = Object.assign(Object.create(Site.prototype), {p:{id:data(id).spots?.find(s => s.kind === 'crossing' && s.m === c.m)?.id, m:c.m}, root:new T.Group, slot:{lamps:[]}, lamps:[], slant:new T.Matrix4, tilt:0, joined:false});
      const stand = () => {
        const edge = brink(t, site.s, tracks(t, site.s).lines, site.tilt);
        for (const side of [-1, 1]) for (const out of [.75, 1.6, 2.4, 0]) { const P = [], [x, y, z] = new T.Vector3(side*(edge[side] + BAR), 0, -side*(WIDE/2 + out)).applyMatrix4(site.slant).toArray(); for (let u = -.5; u <= WIDE + 1.1; u += .1) for (const h of [.4, 1, 3]) P.push(site.root.localToWorld(new T.Vector3(x + side*-.26, y + h, z + side*u)).toArray()); check('自己搭的遮斷機', P); }
        row.own += 2;
      };
      site.place(scene, t); stand();
      if (!site.joined) { site.join(L); if (site.joined) stand(); }
      site.root.removeFromParent();
    }
  }
  return rows;
}

// ---- 讓列車開過這一處，街上的車一起跑 ----
// late：從平交道前幾公尺開始；hitch：每幾秒卡 0.4 秒；view：每幾秒在車頭與車尾之間換；meet：自己整列通過後幾秒，對向車頭到
function flow({w, t, at, L, scene, dist}) {
  const long = w.DriveScene.long = 160, SPEED = 30, gates = L.roads.flatMap(r => r.gates), C = t.at(at), by = gates.filter(g => Math.hypot(g.x - C.x, g.z - C.z) < 40), out = [], a = {}, b = {}; L.paint = () => {};
  const when = m => { let lo = 0, hi = t.duration; for (let i = 0; i < 40; i++) { const u = (lo + hi)/2; if (t.clock(u).s < m) lo = u; else hi = u; } return lo; };
  const twin = (t.style.neighbors(at, t.style.crossSection(at)) ?? []).some(n => Math.abs(n.delta) > 2.5 && Math.abs(n.delta) < 9);
  for (const {name, rate = 1, fps, late = 650, hitch = 0, view = 0, meet = 0} of SIMS) {
    const end = Math.min(at + long + 40, t.length - 1); if (meet && (!twin || end < at + long + 20)) continue;
    // 從頭開始：街上沒有車、遮斷桿還沒動過
    L.at = L.last = L.next = L.trip = L.seen = null; L.V = []; for (const p of L.live ?? []) { p.on = false; p.q = [[], []]; } L.live = []; for (const g of gates) { g.d = null; g.shut = false; }
    let run = when(meet ? at - 60 : Math.max(0, at - late)), street = run, real = 0, bump = hitch, head = 0; const pass = when(at + long) + meet, row = {name, left:99, cars:0, shut:true};
    w.core90 = {t:0, trip:{at:u => t.at(u), length:t.length, clock:() => ({s:head})}}; w.ride = {state:{}};
    for (;;) {
      const s = head = t.clock(Math.min(run, t.duration)).s, v = t.clock(Math.min(run, t.duration)).v/3.6, other = at + SPEED*(pass - run); if (meet ? other < at - long : s > end || run >= t.duration) break;
      if (meet) w.ride.state.meet = other; w.core90.t = street; scene.userData.drawStreet48(street, t.at(view && Math.floor(real/view) % 2 ? s - long + 10 : s)); if (w.street90.state.error) throw w.street90.state.error;
      const left = meet ? other > at ? (other - at)/SPEED : 0 : s < at ? (at - s)/Math.max(v, 1) : 0;
      if (meet ? s > at + long + 2 : s < at + long - 2) for (const q of L.V) {
        L.put(q, q.s + q.long*.34, a); L.put(q, q.s - q.long*.34, b); const x = (a.x + b.x)/2, z = (a.z + b.z)/2; if (!by.some(g => Math.hypot(x - g.x, z - g.z) < 30) || Math.abs((a.y + b.y)/2 - C.y) > 2.5) continue; // 高架路上的不算
        row.cars++; if (left >= row.left) continue; const l = Math.hypot(a.x - b.x, a.z - b.z) || 1, hx = (a.x - b.x)/l, hz = (a.z - b.z)/l;
        if ([-.5, -.25, 0, .25, .5].some(u => [-.5, .5].some(e => { const X = x + hx*q.long*u - hz*q.wide*e, Z = z + hz*q.long*u + hx*q.wide*e; return meet ? dist.pier(X, Z, true) < HALF && dist(X, Z) > 2.2 : dist(X, Z) < HALF; }))) { row.left = left; row.shut = by.every(g => g.shut); }
      }
      let dt = 1/fps; if (hitch && (bump -= dt) < 0) { bump = hitch; dt = .4; } real += dt;
      // 開列車時街上的時鐘一格最多走 .25 秒，卡頓的那一格列車最多走 .23 秒
      run += Math.min(dt, .23)*rate; street = hitch ? Math.min(street + .25, run) : run;
    }
    out.push(row);
  }
  return out;
}
