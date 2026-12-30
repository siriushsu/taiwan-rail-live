// node scripts/check_ride_metro_tails.mjs
// 站外剪式不落在兩個營運站心之間，補驗 check_ride_crossovers.mjs 沒有走到的路段。
import assert from 'node:assert/strict';
import { open, journey, trio, data } from './check_drive_platforms.mjs';
import { vertices } from './lib/ride_rail_vertices.mjs';

// 各站兩臂從近站往外，依連接 a 股、b 股的順序。分別以尾軌兩端的 OSM 共節點核對。
const ends = [
  ['tmrt-TG', 'G17', false, 576364156, 576364153],
  ['sanying-LB', 'LB01', true, 1307894533, 1307894532],
  ['sanying-LB', 'LB12', false, 1156270824, 1156270825],
];
let total = 0;
for (const mode of ['ride', 'drive']) for (const [line, code, atAStart, nearA, nearB] of ends) {
  for (const forward of [true, false]) {
    const id = line + (forward ? '-a' : '-b'), last = data(id).legs.length - 1;
    const start = forward === atAStart, leg = start ? 0 : last, sign = start ? -1 : 1;
    const p = mode === 'ride' ? open('?line=' + id + '&stop=' + leg, null)
      : (await journey([{ dirId: id, first: 0, last }], trio(id)[0].v)).page;
    const t = p.trip(leg), end = start ? t.style.from : t.style.to;
    assert.equal(end.spec.code, code);
    const api = p.w.RideCrossovers, [ways, gaps, arms] = api.tails[code];
    assert.deepEqual(Array.from(arms, arm => arm[0]).sort(), [nearA, nearB].sort());
    const sections = [], drawRails = api.draw;
    api.draw = (trip, rows) => { drawRails(trip, rows); sections.push(...rows); };
    const { list, draw } = await p.build(t, { rails: true });
    draw(end.s);
    // G17 站心後第一批分塊只到 384 m，再建一批抵達 423 m 的尾端。
    if (start && gaps.at(-1)[0] > 384) draw(-120);
    api.draw = drawRails;
    const distance = vertices(list), way = ways[forward ? 0 : 1];
    const key = t.style.neighbors(end.s, t.style.crossSection(end.s))
      .find(n => Math.abs(n.delta + gaps[0][1]) < 1.5)?.path ?? 'tail/' + way;
    const grid = d => 2 * Math.round((end.s + sign * d) / 2);
    let peak = 0, count = 0;
    for (const [cross, near, far] of [...arms, [way, 1, gaps.at(-1)[0] - 3]]) {
      const lo = grid(near), hi = grid(far);
      for (let s = lo; sign * (hi - s) >= 0; s += 2 * sign) {
        const message = [mode, id, code, cross, s].join(' ');
        const row = sections.find(r => r.s === s);
        const peer = row?.next.find(q => q.path === key);
        const rail = cross === way ? peer : row?.next.find(q => q.path === 'tail/' + cross);
        assert.ok(peer && rail, message + ' 少直股或斜接');
        if (cross !== way && (s === lo || s === hi)) {
          const ownNear = cross === (forward ? nearA : nearB);
          const expected = (s === lo) === ownNear ? 0 : peer.delta;
          assert.ok(Math.abs(rail.delta - expected) < .001, message + ' 接錯股');
        }
        for (const side of [-1, 1]) {
          const d = side * (rail.type.gauge || 1435) / 2000;
          const error = distance(rail.x + d * rail.cs, rail.y + .002, rail.z - d * rail.sn);
          assert.ok(error < .012, message + ' 軌頂誤差 ' + error);
          peak = Math.max(peak, error);
          count++;
        }
      }
    }
    total += count;
    console.log(mode, id, code, count + ' 點', '最大誤差 ' + (peak * 1000).toFixed(3) + ' mm');
  }
}
console.log('通過 ' + total + ' 個軌頂檢查點');
