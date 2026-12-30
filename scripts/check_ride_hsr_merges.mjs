// node scripts/check_ride_hsr_merges.mjs [--json output.json]
// 從車包產生的網格量高鐵通過線，逐公尺找兩條鋼軌的軌頂。兩種模式使用各自的入口。
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {open, journey, trio, slice, REACH, CUT, value} from './check_drive_platforms.mjs';

const results = [];
for (const id of ['thsr-main-a', 'thsr-main-b']) {
  const {v} = trio(id)[0];
  for (const mode of ['ride', 'drive']) {
    const page = mode === 'ride' ? open('?line=' + id + '&stop=0', null) : (await journey([{dirId:id, first:0, last:10}], v)).page;
    for (let i = 0; i < 11; i++) {
      const trip = page.trip(i), dest = id.endsWith('-a') ? i + 1 : 10 - i;
      if (dest < 3 || dest > 10) continue; // 桃園到台南八個有通過線的站
      const neighbors = s => trip.style.neighbors(s, trip.style.crossSection(s));
      const mid = neighbors(trip.length).filter(x => x.delta > 2.6 && x.delta < 28);
      assert.ok(mid.length >= 3, id + '/' + i + ' 缺通過股');
      const through = s => neighbors(s).find(x => x.path === mid[0].path);
      const {draw, list} = await page.build(trip, {rails:true});
      draw(trip.stopB);
      const sections = list.filter(o => o.name === 'section' && o.visible);
      // slice 本來找月台，接受 0.1–1.7 m 高的面。基準下移 1 m，讓軌面落在 1 m。
      // 台中站各股高度不同，每一刀使用該股的高程，平面里程和方向仍以主線為準。
      const ref = {at(s) {
        const p = trip.at(s);
        p.y = (through(s)?.y ?? p.y) - 1;
        return p;
      }};
      const to = trip.style.trackEnd - 6;
      assert.ok(to > trip.stopB + 420 && to + trip.a.s <= trip.physical.runs.at(-1)[1]);
      const r = {id, i, mode, name:trip.b.name, way:mid[0].type.way, end:to - trip.length, through:0, main:0, missing:[]};
      for (let start = Math.round(trip.stopB); start <= to; start += 2 * REACH - 20) {
        const center = start + REACH - 10, {cuts} = slice(sections, ref, center, 38);
        for (let s = start; s <= to && s < center + REACH - 10; s++) {
          const track = through(s), offset = track?.delta ?? 0;
          track ? r.through++ : r.main++;
          const top = cuts[(s - center + REACH) / CUT].filter(([a,b,h]) => Math.abs(h - 1) < .075 && b - a < .11);
          // 車包的軌頂中心距軌道中心 1.435/2 + 0.034 公尺。任一側都要切到。
          for (const sign of [-1, 1]) {
            const target = offset + sign * .7515;
            if (!top.some(([a,b]) => Math.abs((a + b) / 2 - target) < .085)) r.missing.push([s, sign]);
          }
        }
      }
      results.push(r);
      if (r.missing.length) console.error(id, i, mode, r.name, '缺軌頂', r.missing.length, r.missing.slice(0, 3));
    }
  }
}
if (value('--json')) fs.writeFileSync(value('--json'), JSON.stringify(results, null, 2));
console.log(results.length, '個場景，', results.reduce((n, r) => n + r.through + r.main, 0), '道橫切');
assert.equal(results.length, 32);
assert.equal(results.reduce((n, r) => n + r.missing.length, 0), 0, '通過線鋼軌不連續');
