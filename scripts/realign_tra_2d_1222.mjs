// 內壢、平鎮改到臨時軌、康樂往知本改到新線（rail-3d/physical/realigned-tracks.js）之後，2D 畫線跟著改。
// 做法同 reshape_tainan_underground_2d_1017.mjs：不手工畫，把舊 shape 在接點之間的節點換成同一股實體股道的新節點。
// 舊 shape 走的是往桃園那股；只有內壢站東端先走往中壢那股、再從渡線 685934093 換過來，換線處照舊。
// 站距：接點以北（往基隆）不變；接點以南各站與平交道的 d 加上這一段的長度差；區間內的重新投影。
// 跑法：BASE_REF=<改動前已驗證的 commit> node scripts/realign_tra_2d_1222.mjs <內壢平鎮|康樂>
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {withDirectionalTracks} from '../rail-3d/physical/directional-tracks.js';
import {withVerifiedSidings} from '../rail-3d/physical/verified-sidings.js';

const ref = process.env.BASE_REF; assert(ref, '必須明確指定改動前的 BASE_REF');
const git = (...a) => execFileSync('git', a, {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
const sha = git('rev-parse', ref).trim();
const load = f => { const raw = git('show', `${sha}:${f}`), v = JSON.parse(raw); assert.equal(JSON.stringify(v), raw, `${f} 序列化方式跟 JSON.stringify 不同`); return v; };
const save = (f, v) => fs.writeFileSync(f, JSON.stringify(v));

const pack = withVerifiedSidings(withDirectionalTracks(JSON.parse(fs.readFileSync('rail-3d/physical/network.json', 'utf8'))));
const wayOf = new Map(pack.ways.map(w => [w.id, w])), raw = new Map(JSON.parse(fs.readFileSync('rail-3d/physical/network.json', 'utf8')).ways.map(w => [w.id, w]));
assert(wayOf.get('525149324').system === 'retired', '改線沒有套用');
// 每段沿 shape 方向（縱貫線北段由基隆往竹南、南迴線由枋寮往臺東）：[股道, 起點節點, 終點節點]，前一段的終點與下一段的起點之間直接相連（渡線）。
const BATCHES = {內壢平鎮: {line: '縱貫線北段', spans: [
  {name: '內壢', legs: [['997334742', '9209056484', '2097793418'], ['194146301', '2097793418', '6428847694'], ['736723268', '6428847695', '346111292']], stations: ['內壢']},
  {name: '平鎮', legs: [['757859912', '247059963', null], ['757859911', null, null], ['808215982', null, '7077809085']], stations: ['平鎮']},
]}, 康樂: {line: '南迴線', spans: [
  {name: '康樂–知本', legs: [['146741917', '316342436', null], ['146741763', null, null], ['146741789', null, null], ['146741701', null, null], ['85729873', null, '1987031228']], stations: []},
]}};
const batch = BATCHES[process.argv[2]]; assert(batch, '第一個參數要指定哪一批：' + Object.keys(BATCHES).join('、'));
const {line: LINE, spans: SPANS} = batch;
const ll = c => [+c[1].toFixed(6), +c[0].toFixed(6)], same = (p, q) => p[0] === q[0] && p[1] === q[1];
const chain = legs => { // 沿途節點；推估停點與登記渡線的插點不是線形折點，不放進 shape
  const out = []; let prev = null;
  for (const [id, from, to] of legs) {
    const w = wayOf.get(id), i = w.nodes.indexOf(from || prev), j = to ? w.nodes.indexOf(to) : (i ? 0 : w.nodes.length - 1); assert(i >= 0 && j >= 0 && i !== j, `${id} 接不上 ${from || prev}`);
    for (let k = i; ; k += Math.sign(j - i)) { const n = w.nodes[k]; if (!/^(nlsc-|estimated:)/.test(n) && out.at(-1)?.n !== n) out.push({n, c: w.coordinates[k]}); if (k === j) break; }
    prev = w.nodes[j];
  }
  return out;
};

const R = 6371, toR = Math.PI / 180;
const distKm = (p, q) => Math.hypot((q[1] - p[1]) * Math.cos((p[0] + q[0]) / 2 * toR) * toR * R, (q[0] - p[0]) * toR * R);
const cumOf = s => s.reduce((c, p, i) => (c.push(i ? c[i - 1] + distKm(s[i - 1], p) : 0), c), []);
const project = (pt, s, cum) => { let best = {dist: Infinity};
  for (let i = 0; i < s.length - 1; i++) { const p = s[i], q = s[i + 1], k = Math.cos(p[0] * toR), vx = (q[1] - p[1]) * k, vy = q[0] - p[0], px = (pt[1] - p[1]) * k, py = pt[0] - p[0];
    const L2 = vx * vx + vy * vy, t = L2 ? Math.max(0, Math.min(1, (px * vx + py * vy) / L2)) : 0, r = [p[0] + vy * t, p[1] + (q[1] - p[1]) * t], dist = distKm(pt, r);
    if (dist < best.dist) best = {dist, d: cum[i] + distKm(p, r), foot: r}; }
  return best; };

const tra = load('data/tra.json'), cross = load('data/crossings.json'), bounty = load('data/bounty_units.json'), sections = load('data/bounty_sections.json');
const ln = tra.lines.find(l => l.name.startsWith(LINE)); assert(ln, '找不到' + LINE);
const was = ln.stations.map(s => s.d), report = [];
for (const {name, legs, stations} of SPANS) {
  const pts = chain(legs), first = ll(rawAt(pts[0].n)), last = ll(rawAt(pts.at(-1).n));
  const a = ln.shape.findIndex(p => same(p, first)), b = ln.shape.findIndex(p => same(p, last)); assert(a > 0 && b > a, `${name}：舊 shape 找不到接點（${a}, ${b}）`);
  assert(same(ll(pts[0].c), first) && same(ll(pts.at(-1).c), last), `${name}：接點被移動了`);
  const mid = pts.slice(1, -1).map(p => ll(p.c)).filter((p, i, all) => !i || !same(p, all[i - 1]));
  const shape = [...ln.shape.slice(0, a + 1), ...mid, ...ln.shape.slice(b)], old = cumOf(ln.shape), cum = cumOf(shape), bNew = a + 1 + mid.length, delta = cum[bNew] - old[b];
  for (let i = 1; i < shape.length; i++) assert(!same(shape[i - 1], shape[i]), `shape 第 ${i} 點重複`);
  const inside = [];
  for (const st of ln.stations) {
    if (st.d <= old[a]) continue;
    if (st.d >= old[b]) { st.d += delta; continue; }
    const pr = project([st.lat, st.lon], shape, cum); assert(pr.dist < .1, `${st.name} 離新 shape ${pr.dist} km`);
    inside.push({name: st.name, old: st.d, d: pr.d, offM: +(pr.dist * 1000).toFixed(1)}); st.d = pr.d;
  }
  assert.deepEqual(inside.map(s => s.name), stations, `${name}：區間內的站跟預期不同`);
  // 平交道的道路位置沒動，只是軌道側移：區間內的照 build_crossings.mjs 的算法從官方座標重貼到新線，區間以南加長度差。
  const crossings = [];
  for (const x of cross.crossings) {
    if (x.lnId !== ln.id || x.d <= old[a]) continue;
    if (x.d >= old[b]) { x.d = +(x.d + delta).toFixed(4); continue; }
    const pr = project([x.rawLat, x.rawLon], shape, cum), snap = +(pr.dist * 1000).toFixed(1);
    crossings.push({name: x.name, old: x.d, d: +pr.d.toFixed(4), snapDistM: [x.snapDistM, snap]});
    Object.assign(x, {d: +pr.d.toFixed(4), lat: +pr.foot[0].toFixed(6), lon: +pr.foot[1].toFixed(6), snapDistM: snap});
  }
  ln.shape = shape; ln.shapeLen = +cum.at(-1).toFixed(4);
  report.push({name, seam: [a, b], replaced: b - a - 1, inserted: mid.length, corridorKm: [+(old[b] - old[a]).toFixed(4), +(cum[bNew] - cum[a]).toFixed(4)], deltaM: +(delta * 1000).toFixed(2), inside, crossings});
}
function rawAt(n) { for (const s of SPANS) for (const [id] of s.legs) { const w = raw.get(id), k = w.nodes.indexOf(n); if (k >= 0) return w.coordinates[k]; } throw new Error('找不到節點 ' + n); }

// 路段懸賞的計價單位抄了一份站距，只換站距（整檔重跑會換掉班表日期與尖峰時段）。
const bl = bounty.lines[`tra_sched|${ln.id}`]; let bountyMoved = 0;
assert.equal(bl.stations.length, ln.stations.length, '懸賞單位的站數跟 tra.json 不同');
bl.stations.forEach((s, i) => { assert.equal(s.name, ln.stations[i].name); assert.equal(s.d, was[i], `懸賞單位 ${s.name} 站距跟改動前的 tra.json 不同`); if (s.d !== ln.stations[i].d) { s.d = ln.stations[i].d; bountyMoved++; } });
// 路段懸賞的分段抄了兩端站的里程，一起換（分段本身不變；一位小數的公里數若跟著變就停下來看）。
for (const sec of sections.lines[`tra_sched|${ln.id}`]) {
  for (const [k, e] of [['a', 'dA'], ['b', 'dB']]) { const i = ln.stations.findIndex(s => s.name === sec[k]); assert.equal(sec[e], was[i], `懸賞分段 ${sec.a}–${sec.b} 的里程跟改動前的 tra.json 不同`); sec[e] = ln.stations[i].d; }
  assert.equal(+(sec.dB - sec.dA).toFixed(1), sec.km, `懸賞分段 ${sec.a}–${sec.b} 的公里數變了`);
}
save('data/tra.json', tra); save('data/crossings.json', cross); save('data/bounty_units.json', bounty); save('data/bounty_sections.json', sections);
console.log(JSON.stringify({base: sha, shapeLen: ln.shapeLen, points: ln.shape.length, bountyMoved, report}, null, 1));
