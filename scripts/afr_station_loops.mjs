// node scripts/afr_station_loops.mjs [--write]
// © OpenStreetMap contributors，ODbL。取既有 network.json，僅補兩個道岔均在本線上的會車股。
// 路徑里程、時刻、正線和月台不變。兩模式的車包共用 physical、curve90 與 b90 接軌。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {tm2, find} from './lib/ride-map-yards.mjs';

const root = new URL('../', import.meta.url);
const net = JSON.parse(fs.readFileSync(new URL('rail-3d/physical/network.json', root)));
const ways = new Map(net.ways.filter(w => w.system === 'afr_sched').map(w => [w.id, w]));
const write = process.argv.includes('--write');
const updates = new Map();
function asset(dir, id) {
  const url = new URL('ride/all/runtime/' + dir + '/' + id + '.js', root);
  const src = fs.readFileSync(url, 'utf8');
  const at = src.lastIndexOf(dir === 'lines' ? '=[' : '={') + 1;
  assert(at && src.endsWith(';\n'));
  const data = JSON.parse(src.slice(at, -2));
  return { data, save() {
    const out = src.slice(0, at) + JSON.stringify(data) + ';\n';
    if (src !== out) updates.set(url, out);
  }};
}

const round = n => +n.toFixed(4);
function along(p, s) {
  const i = Math.min(find(p, s, 3), p.length - 2), a = p[i], b = p[i + 1];
  const f = (s - a[3]) / (b[3] - a[3]);
  return [0,1,2].map(k => a[k] + f * (b[k] - a[k]));
}

// 在未平滑的本線上量出共節點的里程，再把實測橫距帶到車包平滑後的曲線。
// 避免大彎道內外股因弧長差而把兩個道岔沿線推移。
function loop(raw, own, other) {
  const shared = other.nodes.filter(n => own.nodes.includes(n));
  assert.equal(shared.length, 2);
  for (const n of shared) assert.equal(net.nodeTags[n]?.railway, 'switch');
  const [lo, hi] = shared.map(n => other.nodes.indexOf(n));
  const points = [];
  for (let i = lo; i <= hi; i++) {
    if (other.nodes[i].startsWith('estimated:')) continue;
    const [x, y] = tm2(...other.coordinates[i]);
    let best;
    for (let j = 1; j < raw.length; j++) {
      const [u,v,,a] = raw[j - 1], [e,n,,b] = raw[j], dx = e - u, dy = n - v;
      const length = Math.hypot(dx, dy);
      if (!length) continue;
      const f = Math.max(0, Math.min(1, ((x-u)*dx + (y-v)*dy) / length ** 2));
      const distance = Math.hypot(x-u-f*dx, y-v-f*dy);
      if (!best || distance < best.distance) best = { distance, s:a + f*(b-a), offset:((x-u)*dy - (y-v)*dx)/length };
    }
    assert(best.distance < 6);
    if (i === lo || i === hi) {
      assert(best.distance < .02);
      best.offset = 0;
    }
    points.push([x, y, best.offset, round(best.s)]);
  }
  if (points[0][3] > points.at(-1)[3]) points.reverse();
  assert(points.length >= 4 && points.every((q,i) => !i || q[3] > points[i-1][3]));
  assert(points.slice(1,-1).every(p => p[2] * points[1][2] > 0));
  return points;
}

for (const dir of ['a','b']) {
  const id = 'afr-main-1-' + dir;
  const raw = asset('lines', id).data, physical = asset('physical', id), curves = asset('modules/curves/data/js', id);
  const {types, runs, parallel} = physical.data, d = curves.data, center = d.c || d.p;
  for (const [station, main, side] of [
    ['梨園寮','1216098262','813657042'], // 營運列車走 siding，漏的是另一條正線的站內段。
    ['多林','229548214','1216098263'],
    ['十字路','1549623059','1216098264'],
  ]) {
    const other = ways.get(side), p = loop(raw, ways.get(main), other);
    const a = p[0][3], b = p.at(-1)[3];
    const run = runs.find(([s,e]) => s <= (a+b)/2 && (a+b)/2 < e);
    assert.equal(types[run[2]].way, main);
    let index = types.findIndex(v => v.way === side);
    if (index < 0) index = types.push({...types[run[2]], way:side,
      service:other.tags.service ?? null, usage:other.tags.usage ?? null}) - 1;
    let slot = parallel.findIndex(row => types[row[0][4]].way === side && Math.abs(row[0][3]-a) < .1);
    if (slot < 0) slot = parallel.length;
    parallel[slot] = p.map(([x,y,,s]) => [round(x), round(y), round(along(raw,s)[2]), s, index]);
    d.parallelSource[slot] = p.length;
    const count = Math.ceil((b-a)/2);
    d.parallel[slot] = Array.from({length:count+1}, (_,j) => {
      const s = round(a+(b-a)*j/count), [x,y,z] = along(center,s);
      const [u,v] = along(center,s-2), [e,n] = along(center,s+2);
      const size = along(p,s)[2] / Math.hypot(e-u,n-v);
      return [round(x+(n-v)*size), round(y-(e-u)*size), round(z), s, index];
    });
    console.log(id, station, side, a, b);
  }
  assert.equal(d.parallel.length, parallel.length);
  physical.save();
  curves.save();
}
if (write) for (const [file, src] of updates) fs.writeFileSync(file, src);
console.log(updates.size, write ? '份已更新' : '份待更新');
if (!write && updates.size) process.exitCode = 1;
