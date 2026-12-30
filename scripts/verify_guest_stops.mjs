// node scripts/verify_guest_stops.mjs [--drive] [--out 資料夾]
// 不用瀏覽器，先用車窗頁建月台及每列本車的門表，再用 --drive 跑完整遊戲。
// 兩個測試各自接管 fetch，需分開執行。
import fs from 'node:fs';
import path from 'node:path';
import { vehiclesForLine, lineStatus } from '../drive/data/vehicles.js';
const ids = ['mrt-Y-a', 'mrt-Y-b', 'sanying-LB-a', 'sanying-LB-b'];
const fleet = id => {
  const choices = vehiclesForLine(id);
  if (choices.length < 10 || !choices.some(v => v.id === 'cr381a')) throw Error(id + ' 缺少借車選項');
  return choices;
};
const index = process.argv.indexOf('--out'), out = index < 0 ? null : process.argv[index + 1];
if (out) fs.mkdirSync(out, { recursive: true });
function record(key, rows) {
  if (out) fs.writeFileSync(path.join(out, key + '.json'), JSON.stringify(rows, null, 2));
  const bad = rows.filter(r => r.bad.length);
  console.log(key, rows.length, '筆', bad.length, '筆有問題');
  if (bad.length) {
    console.error(bad.slice(0, 3));
    process.exitCode = 1;
  }
}

async function drive() {
  const { ride } = await import('./check_drive_trips.mjs');
  for (const id of ids) {
    const { stations, legs } = JSON.parse(fs.readFileSync(new URL('../drive/data/track/' + id + '.json', import.meta.url)));
    const trips = [];
    for (const v of fleet(id)) {
      const rows = stations.map(({ code, side }) => ({ code, side, frames: 0, top: 0, doors: [] }));
      const { bad, stops, miss } = await ride(id, v, { from: 0, to: legs.length, watch(s) {
        const i = s.leg.index, end = rows[i + 1];
        end.frames++;
        end.top = Math.max(end.top, s.v);
        if (Math.abs(s.v) < .001 && Math.abs(s.toStop) <= s.tolerance) end.error = s.toStop;
        if (s.doors !== 'open') return;
        const station = rows[i + (Math.abs(s.toStop) < Math.abs(s.leg.span) / 2 ? 1 : 0)];
        if (!station.doors.includes(s.doorSide)) station.doors.push(s.doorSide);
        station.speed = Math.max(station.speed ?? 0, Math.abs(s.v));
      } });
      rows.forEach((r, k) => {
        if (k && (!r.frames || !r.top || r.error == null)) bad.push(r.code + ' 未停妥');
        if (r.doors.length !== 1 || r.doors[0] !== r.side || r.speed > .001) bad.push(r.code + ' 開門異常');
      });
      trips.push({ id, car: v.id, stops, miss, bad, rows });
    }
    record('drive-' + id, trips);
  }
}

if (process.argv.includes('--drive')) await drive();
else await windows();

async function windows() {
  const { journey, data, slice, measure, faults, open, CUT, REACH } = await import('./check_drive_platforms.mjs');
  const { gatesOf, berthDoors, wide, table, doorsOf } = await import('../ride/runtime/modules/drive/own-doors.js');
  const { CARS, bogiesOf } = await import('../ride/tra/runtime/modules/outside/cars.mjs');
  const { cars136 } = await import('../ride/tra/runtime/fleet/c137/sizes.mjs');
  const { loadForm, tintOf } = await import('../ride/tra/runtime/modules/outside/form-data.mjs');
  const local = globalThis.fetch;
  globalThis.fetch = async url => String(url).endsWith('.bin') ? new Response(fs.readFileSync(url)) : local(url);
  for (const id of ids) {
    const track = data(id), last = track.legs.length - 1, rows = [], decks = [];
    // 獨立列車模式。以此處門心的固定里程當作所有編組的比較基準。
    const ordinary = open('?line=' + id + '&stop=0');
    const reference = track.legs.map((leg, i) => {
      const t = ordinary.trip(i);
      let prev = t.stopA;
      for (let u = 0; u <= t.duration; u += .25) {
        const { s } = t.clock(u), pos = t.at(s);
        if (!Number.isFinite(s + pos.x + pos.y + pos.z) || s < prev - .01 || s > t.stopB + .01) throw Error(id + i + ' 原車站間里程異常');
        prev = s;
      }
      if (ordinary.w.stop90.guest || Math.abs(leg.stopA - t.stopA) > .01 || Math.abs(leg.stopB - t.stopB) > .01) throw Error(id + i + ' 原車停點變化');
      return [0, 1].map(half => gatesOf(t, half).map(x => ordinary.w.stop90.at(id, i + half) - x));
    });
    for (const v of fleet(id)) {
      const { page, game } = await journey([{ dirId: id, first: 0, last }], v), halt = page.w.stop90;
      const real = lineStatus(v, id) === 'real', kit = CARS[v.id] || CARS[v.rideUnit];
      if (real === !!halt.guest) throw Error(id + v.id + ' 借車狀態不一致');
      // 套入車外畫面用的 Blender 車身檔，包含車門中心、寬、轉向與門檻。
      const tint = kit.form ? tintOf(await loadForm(kit.form), kit.tint) : kit.tint;
      const parts = cars136(kit.model, kit.n);
      let length = 0;
      const cars = parts.map(p => {
        if (tint) Object.assign(p, typeof tint === 'function' ? tint(p) : tint);
        const { z } = bogiesOf(p), mid = length + p.lengthM / 2;
        length += p.lengthM;
        return { mid, half: p.bodyLengthM / 2, w: p.width / 2, base: p.base, chord: Math.max(2, Math.abs(z[0] - z.at(-1)) / 2), doors: doorsOf(p).map(d => p.flip ? -d : d) };
      });
      for (const [i, g] of game.entries()) {
        const t = page.trip(i), badClock = [];
        let prev = t.stopA, samples = 0;
        for (let u = 0; u <= t.duration; u += .25) {
          const { s } = t.clock(u), x = t.at(s);
          if (!Number.isFinite(s + x.x + x.y + x.z) || s < prev - .01 || s > t.stopB + .01) badClock.push(u);
          samples++;
          prev = s;
        }
        // 同一段的鋪面不因借車改變，保留切面，車體和車門每次重新量。
        if (!decks[i]) {
          const ends = await page.build(t);
          decks[i] = ends.map((e, half) => ({ ...slice(e, t, half * t.length), side: (half ? t.style.to : t.style.from).side }));
        }
        for (const half of [0, 1]) {
          const k = i + half, at = half * t.length, head = (half ? t.stopB : t.stopA) - at, gameM = half ? g.stopB - g.length : g.stopA;
          const deck = decks[i][half];
          const { name, code, side: hud } = g.stations[half];
          const measurement = car => measure({ t, at, cut: deck.cuts, R: deck.R, head, way: 1, car, door: deck.side });
          const geom = measurement({ cars, length });
          const bad = faults({ ...geom, hud: hud === 'left' ? -1 : 1, game: gameM - head });
          if (badClock.length || Math.abs(head - gameM) > .01) bad.push('站間里程或停點');
          const gates = gatesOf(t, half), ref = reference[i][half];
          if (!gates || gates.length !== ref.length || gates.some((x, j) => Math.abs(head - x - ref[j]) > .01)) bad.push('月台門位移');
          const plan = berthDoors(t, parts, cars.map(c => c.mid), gates, half), texture = table(parts, plan);
          const live = plan.flat().filter(d => d.open), [back, front] = halt.platform(id, k);
          if (!live.length) bad.push('全車無門可開');
          if (halt.guest && id.startsWith('sanying-') && live.length !== 6) bad.push('三鶯借車未對齊六扇月台門');
          const checks = [];
          const openCars = cars.map((car, j) => {
            const margin = wide(parts[j]) / 2 + .2, doors = [];
            for (const d of plan[j]) {
              const offset = 4 * (j * 1024 + Math.floor((d.own + 16) * 32));
              if ((texture[offset + 2] < 0) !== d.open) bad.push('著色器門表不符');
              if (!d.open) continue;
              if (Math.abs(texture[offset] + d.own - d.z) > .02) bad.push('車門位移不符');
              const center = head - d.at;
              if (center - margin < back || center + margin > front || center - margin < geom.from || center + margin > geom.to) bad.push('門框超出月台');
              if (Math.min(...gates.map(x => Math.abs(x - d.at))) > .25) bad.push('車門與月台門錯位');
              const z = car.mid - d.at;
              doors.push(z);
              // 固定高度切面可能漏掉斜坡上分塊鋪設的鋪面，另在每一扇開門口直接找連續的板面。
              // 用兩轉向架算車門外沿，門中心、兩邊門框各量一次。
              const s = at + head - car.mid, a = t.at(s + car.chord), b = t.at(s - car.chord);
              const n = Math.hypot(a.x - b.x, a.z - b.z), fx = (a.x - b.x) / n, fz = (a.z - b.z) / n;
              for (const end of [-1, 0, 1]) {
                const dz = z + end * wide(parts[j]) / 2;
                const [m, x, h] = deck.R.to([(a.x + b.x) / 2 + fx * dz - fz * car.w * deck.side,
                  (a.y + b.y) / 2 + (a.y - b.y) / n * dz, (a.z + b.z) / 2 + fz * dz + fx * car.w * deck.side]);
                const cut = deck.cuts[Math.round((m + REACH) / CUT)], y = h + car.base;
                const flat = cut.map(([l, r, height]) => deck.side > 0 ? [l, r, height] : [-r, -l, height])
                  .filter(([l, r, height]) => r > 1 && l < 3.6 && Math.abs(height - geom.h) < .15);
                // 接近月台面的寬面，忽略門檻、標線、扶手或牆腳的小面積零件。
                const face = flat.filter(([l, r]) => r - l > .5).sort((a, b) => b[2] - a[2])[0];
                if (!face) { bad.push('門框下沒有鋪面'); continue; }
                const edge = Math.min(...flat.filter(f => Math.abs(f[2] - face[2]) < .04).map(f => f[0]));
                const step = face[2] - y, gap = edge - x * deck.side;
                checks.push({ step, gap });
                if (step < -.2 || step > .05 || gap < 0 || gap > .45) bad.push('實際門框間隙異常');
              }
            }
            return { ...car, doors };
          });
          const moved = measurement({ cars: openCars, length });
          if (moved.doors !== live.length || faults({ ...moved, hud: geom.door }).length) bad.push('移動後門檻異常');
          rows.push({ id, code, name, i, half, car: v.id, real, form: kit.form, samples, gameM, ...geom, gates, local: { bare: moved.bare ?? 0, points: checks.length, gapLo: Math.min(...checks.map(c => c.gap)), gapHi: Math.max(...checks.map(c => c.gap)), stepLo: Math.min(...checks.map(c => c.step)), stepHi: Math.max(...checks.map(c => c.step)) }, open: live.map(d => d.at), closed: plan.flat().length - live.length, bad });
        }
      }
    }
    record('windows-' + id, rows);
  }
}
