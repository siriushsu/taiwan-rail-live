// node scripts/verify_rail_junctions.mjs [--json 檔名]
// 七筆判讀與北投新增的 9 號渡線。沒有斜接的地方也必須量到完整雙股與四條軌頂。
// 位置與方向來自 docs/rail-follow-1230.md 和 docs/rail-beitou-1230.md，單位為各車包的絕對公尺。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open, journey, trio, data, value } from './check_drive_platforms.mjs';
import { vertices } from './lib/ride_rail_vertices.mjs';

// 1 由本股轉出，-1 匯入，0 維持兩條正線。去程、回程各自投影。
const cases = [
  ['mrt-R', 131588136, 1, [21, 19896.8, 19966.8], [5, 9706.9, 9777]],
  ['mrt-R', 'R22-9', -1, [21, 19770.8, 19888.8], [5, 9784.5, 9903.7]],
  ['mrt-R', 194618362, 0, [25, 26285.1, 26384.7], [1, 3284, 3383.6]],
  ['krtc-C', 1221783410, 0, [4, 3253, 3266], [33, 18705.8, 18718.8]],
  ['krtc-KR', 499841386, 0, [23, 28563.8, 28618.7], [0, 1157.4, 1213.4]],
  ['krtc-KR', 500029388, -1, [23, 28641.9, 28683.2], [0, 1092.9, 1134.2]],
  ['krtc-KR', 838474612, 1, [4, 6611.8, 6661.8], [19, 23113, 23163.1]],
  ['krtc-KR', 838474614, -1, [4, 6611.8, 6659.5], [19, 23115.6, 23163.2]],
];

const results = [];
for (const line of new Set(cases.map(c => c[0]))) for (const suffix of ['a', 'b']) {
  const id = line + '-' + suffix, track = data(id), car = trio(id)[0].v;
  for (const mode of ['drive', 'ride']) {
    const p = mode === 'drive' ? (await journey([{ dirId: id, first: 0, last: track.legs.length - 1 }], car)).page
      : open('?line=' + id + '&stop=0&unit=' + car.rideUnit, null);
    const api = p.w.RideCrossovers, origin = p.w.catalog.find(q => q.id === id).stations[0].s;
    for (const [key, way, dir, a, b] of cases) {
      if (key !== line) continue;
      const [i, lo, hi] = suffix === 'a' ? a : b;
      const t = p.trip(i), rows = [], original = api.draw;
      const L = Math.round((lo - t.a.s) / 2) * 2, H = Math.round((hi - t.a.s) / 2) * 2;
      api.draw = (trip, section) => { original(trip, section); rows.push(...section); };
      const { list, draw } = await p.build(t, { rails: true });
      draw((L + H) / 2);
      api.draw = original;
      const distance = vertices(list), label = [id, mode, way].join(' ');
      const beitou = way === 131588136 || way === 'R22-9';
      const [own, across] = suffix === 'a' ? ['33072375','131588139'] : ['131588139','33072375'];
      let count = 0, peak = 0, previous = null;
      for (let s = L; s <= H; s += 2) {
        const r = rows.find(o => o.s === s);
        assert(r, label + ' 斷面缺漏 ' + s);
        if (beitou) assert.equal(t.style.at(s).way, own, label + ' 本股');
        const straight = r.next.filter(n => !n.crossing30 && Math.abs(n.y - r.y) < 1
          && (!beitou || n.type.way === across));
        assert.equal(straight.length, 1, label + ' 對股數量 ' + s);
        const [other] = straight;
        assert(Math.abs(other.delta) > 3 && Math.sign(other.delta) === (beitou ? 1 : -1), label + ' 對股位置');
        if (!dir) assert(!r.next.some(n => n.crossing30), label + ' 多餘斜軌');
        const link = r.next.find(n => n.crossing30 && n.path[0] === way);
        if (dir) {
          assert(link, label + ' 渡線缺漏 ' + s);
          const x = link.delta / other.delta;
          if (s === L || s === H) assert(Math.abs(x - Number((s === H) === (dir > 0))) < .001, label + ' 接錯股');
          if (previous != null) assert((x - previous) * dir > 0, label + ' 渡線逆折');
          previous = x;
        }
        for (const rail of [r, other, ...(link ? [link] : [])]) for (const d of [-.7175, .7175]) {
          const err = distance(rail.x + d * rail.cs, rail.y + .002, rail.z - d * rail.sn);
          assert(err < .012, label + ' ' + s + ' 軌頂偏差 ' + err);
          peak = Math.max(err, peak);
          count++;
        }
      }
      const tip = dir === 1 ? lo : hi;
      const marks = track.turnouts.filter(([s]) => Math.abs(origin + s - tip) < 2.61);
      assert.equal(marks.length, Number(dir !== 0), label + ' 聲響觸發點');
      if (dir) assert.equal(marks[0][1], dir, label + ' 岔尖朝向');
      results.push({ id, mode, way, from: t.a.name, to: t.b.name, lo, hi, dir, count, peak });
    }
  }
}
assert.equal(results.length, cases.length * 4);
if (value('--json')) fs.writeFileSync(value('--json'), JSON.stringify(results, null, 2));
console.log('雙向兩模式', results.length, '筆，量測', results.reduce((n, r) => n + r.count, 0), '個軌頂');
