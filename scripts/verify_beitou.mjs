// node scripts/verify_beitou.mjs [--json 檔案]
// 依北投兩方向駕駛室影片、支線側窗及航照。里程為模型估值，見 docs/rail-beitou-1230.md。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { open, journey, data, value } from './check_drive_platforms.mjs';
import { vehiclesForLine } from '../drive/data/vehicles.js';
// 最後載入實駛測試，它的本機 fetch 也支援路線目錄的 JS 文字。
const { ride } = await import('./check_drive_trips.mjs');
import { vertices } from './lib/ride_rail_vertices.mjs';

const runs = [], scenes = [];
for (const north of [true, false]) {
  const id = north ? 'mrt-R-a' : 'mrt-R-b', i = north ? 21 : 5;
  const expected = north ? [['9A', 288], ['11A', 296]] :
    [['11B',1242.6], ['7B',1303.6], ['9B',1439.4], ['5B',1501]];
  const cars = vehiclesForLine(id, { realOnly: true });
  for (const car of cars) {
    const events = [], doors = new Set();
    const result = await ride(id, car, {
      from: i, to: i + 1,
      onTurnout: s => events.push(s.s),
      watch(s) {
        if (s.doors === 'open') {
          assert(Math.abs(s.v) < .001);
          doors.add(s.doorSide);
        }
      },
    });
    assert.deepEqual(result.bad, []);
    assert.equal(result.stops, 1);
    assert.deepEqual([...doors], north ? ['left','right'] : ['right','left']);
    const local = events.filter(s => north ? s > 90 && s < 425 : s > 1180 && s < 1530);
    assert.equal(local.length, expected.length, id + ' ' + car.id + ' 道岔聲響次數');
    const passed = expected.map(([number, position], k) => {
      // 車包按整公尺記錄，觸發取車輪通過之後第一個物理步。
      assert(Math.abs(local[k] - position) < 2, id + ' ' + number + ' ' + local[k]);
      return {number, s: local[k]};
    });
    runs.push({id, car:car.id, passed, events, doors:[...doors], miss:result.miss});
  }

  const car = cars[0];
  for (const mode of ['ride','drive']) {
    const page = mode === 'drive' ? (await journey([{dirId:id, first:0, last:data(id).legs.length-1}], car)).page
      : open('?line=' + id + '&stop=' + i + '&unit=' + car.rideUnit, null);
    const t = page.trip(i), api = page.w.RideCrossovers, original = api.draw, rows = new Map();
    api.draw = (trip, section) => {
      original(trip, section);
      for (const r of section) rows.set(r.s, r);
    };
    const { list, draw } = await page.build(t, {rails:true});
    draw(north ? 230 : 1378);
    api.draw = original;
    const distance = vertices(list);
    let count = 0, peak = 0, prev, cross = [], delta;
    for (let d = 108; d <= 304; d += 2) {
      const s = north ? d : 1608 - d, r = rows.get(s), label = [id, mode, d].join(' ');
      assert(r, label + ' 斷面');
      const track = (...ways) => {
        const found = r.next.filter(n => ways.includes(n.type.way));
        assert.equal(found.length, 1, label + ' ' + ways);
        return found[0];
      };
      const two = north ? track('131588139') : r, three = track('265150566','198456582'), four = track('50893522','24836068');
      const five = d <= 292 ? track('131588128') : null, seven = d >= 120 ? track('131588125') : null;
      assert.equal(t.style.at(s).way, north ? '33072375' : '131588139');
      const ratio = n => ((n.delta ?? 0) - (two.delta ?? 0)) / (three.delta - (two.delta ?? 0));
      assert(ratio(four) > 1, label + ' 第 4 股');
      if (five) assert(ratio(five) >= 0 && ratio(five) <= 1, label + ' 5 號越界');
      if (seven) assert(ratio(seven) >= 0 && ratio(seven) <= 1, label + ' 7 號越界');
      if (d === 108 || d === 292) assert(ratio(five) === (d === 108 ? 0 : 1), label + ' 5 號接錯股');
      if (d === 120 || d === 304) assert(ratio(seven) === (d === 120 ? 1 : 0), label + ' 7 號接錯股');
      if (five && seven) {
        const next = ratio(five) - ratio(seven);
        if (delta < 0 && next >= 0) cross.push(d);
        delta = next;
      }
      const tracks = [two, three, four, five, seven];
      for (const [j, rail] of tracks.entries()) {
        if (!rail) continue;
        const last = prev?.[j];
        if (last) {
          assert(Math.abs(last.y - rail.y) < .06, label + ' 高程差 ' + j);
          assert(Math.hypot(last.x-rail.x, last.z-rail.z) < 2.5, label + ' 跳點 ' + j);
          if (j === 3 || j === 4 || j === 2) assert(rail.path === last.path, label + ' 連接鍵 ' + j);
        }
        for (const v of [-.7175, .7175]) {
          const err = distance(rail.x + rail.cs*v, rail.y + .002, rail.z - rail.sn*v);
          assert(err < .012, label + ' 缺軌頂 ' + j + ' ' + err);
          peak = Math.max(peak, err);
          count++;
        }
      }
      prev = tracks;
    }
    assert(cross.length === 1 && Math.abs(cross[0] - 199) <= 4, id + ' 菱形交叉 ' + cross);
    scenes.push({id,mode,count,cross,peak});
  }
}
// 北投始發時，前站只會出現在回望的場景。把視角基準放在 3 股，9 號仍應連接兩條正線。
{
  const p = open('?line=mrt-R-b&stop=5&beitouStart=1', null), t = p.trip(5);
  const api = p.w.RideCrossovers, original = api.draw, rows = new Map();
  api.draw = (trip, section) => {
    original(trip, section);
    for (const r of section) rows.set(r.s, r);
  };
  const {list, draw} = await p.build(t, {rails:true});
  draw(1380);
  api.draw = original;
  const distance = vertices(list);
  assert.equal(t.style.to.side, 1);
  for (let s = 1320; s <= 1440; s += 2) {
    const r = rows.get(s);
    const byWay = id => r.next.find(n => n.type.way === id);
    const link = byWay('R22-9');
    assert(link, '北投始發回望 9 號缺軌 ' + s);
    if (s === 1320 || s === 1440) assert(Math.abs(link.delta - byWay(s === 1320 ? '33072375' : '131588139').delta) < .001);
    for (const d of [-.7175,.7175]) {
      assert(distance(link.x+d*link.cs, link.y+.002, link.z-d*link.sn) < .012, '北投始發回望軌頂 ' + s);
    }
  }
}
assert.equal(scenes.length,4);
if (value('--json')) fs.writeFileSync(value('--json'), JSON.stringify({runs,scenes},null,2));
console.log('北投 ' + runs.length + ' 趟，' + runs.reduce((m,r)=>m+r.passed.length,0) + ' 次道岔聲響，' + scenes.reduce((m,r)=>m+r.count,0) + ' 個軌頂。');
