// node scripts/check_station_scenes.mjs [方向前綴] [--part 1/8] [--out 資料夾]
// 另驗林鐵短編組的低月台與踏階：node scripts/check_station_scenes.mjs afr- --short
// 車窗與駕駛分開開頁、建站，兩端各量一次，含旅客不上下的運轉停車。
import fs from 'node:fs';
import path from 'node:path';
import { open, journey, body, trio, data, dirIds, vehiclesForLine, measure, faults, slice, CUT, REACH, value } from './check_drive_platforms.mjs';
import { forestHead } from '../drive/core/track.js';
import { SHUT } from '../drive/core/stopping.js';

const out = value('--out'), short = process.argv.includes('--short');
if (out) fs.mkdirSync(out, { recursive: true });
// 台鐵、林鐵列車模式在換段時用整趟行程的時鐘。建一趟全停行程，避免把車包
// 未接上行程前、停在站心的測試位置當成車頭。停點由行程本身依車長計算。
function plan(id, track, vehicle) {
  if (!/^(tra|afr)-/.test(id)) return null;
  let sec = 36000;
  const stops = track.stations.map(({ name }, i) => {
    if (i) sec += Math.max(1, Math.round(track.legs[i - 1].duration));
    const arrSec = sec;
    sec += 30;
    return { name, arrSec, depSec: sec, stop: true };
  });
  const parts = [{ line: id, first: 0, last: track.legs.length - 1, from: stops[0].name, to: stops.at(-1).name, stop: true }];
  return { train: 'all-stations', len: vehicle.lengthM, parts, stops };
}

function run(t) {
  let prev, max = 0;
  const n = Math.ceil(t.duration * 5);
  for (let i = 0; i <= n; i++) {
    const { s } = t.clock(Math.min(t.duration, i / 5)), a = t.at(s);
    if (![s, a.x, a.y, a.z].every(Number.isFinite)) throw Error(t.id + ' 行駛座標無效');
    if (prev) max = Math.max(max, Math.hypot(a.x - prev.x, a.y - prev.y, a.z - prev.z));
    prev = { x: a.x, y: a.y, z: a.z };
  }
  if (max > 20) throw Error(t.id + ' ' + t.a.name + ' 行駛跳距 ' + max);
  return { n: n + 1, max };
}

// 保留分開月台的位置。錯位側式的另一座可能在路口另一端，不能只切站心。
function surfaces(cuts, height) {
  const multi = [];
  for (let off = -136; off <= 136; off += 4) {
    const spans = [], cut = cuts[Math.round((REACH + off) / CUT)];
    for (const [a, b] of cut.filter(([a, b, h]) => Math.abs(h - height) < .135 && b - a > .01).sort((a,b) => a[0] - b[0])) {
      if (spans.length && a <= spans.at(-1)[1] + .16) spans.at(-1)[1] = Math.max(spans.at(-1)[1], b);
      else spans.push([a, b]);
    }
    const ranges = spans.filter(([a,b]) => b - a > 1.05).map(ab => ab.map(x => +x.toFixed(2)));
    if (ranges.length) multi.push([off, ranges]);
  }
  return multi;
}
function steps(cuts, side) {
  // 林鐵股間短踏台不連續，驗五組各自有上層踏面，不可用連續月台的長度檢查。
  return [22.6, 11.3, 0, -11.3, -22.6].filter(s => {
    const cut = cuts[Math.round((REACH + s) / CUT)];
    return cut.some(([a, b, h]) => Math.abs(h - .518) < .06 && (a + b) * side / 2 > 1 && (a + b) * side / 2 < 1.95);
  }).length;
}

if (!dirIds.length) throw Error('找不到要驗證的方向');
for (const id of dirIds) {
  const track = data(id), last = track.legs.length - 1, rows = [];
  const v = short ? trio(id).find(x => x.kind === '短')?.v
    : id.startsWith('tymc-') ? vehiclesForLine(id).find(v => v.id === 'airportlocal') : trio(id)[0].v;
  if (!v) throw Error(id + ' 未提供獨立的短編組');
  const drive = await journey([{ dirId: id, first: 0, last }], v);
  for (const mode of ['drive', 'ride']) {
    const p = mode === 'drive' ? drive.page : open('?line=' + id + '&stop=0' + (short && forestHead(v) ? '&forestHead=' + forestHead(v) : ''), plan(id, track, v));
    const car = body(v, id);
    for (let i = 0; i <= last; i++) {
      const t = p.trip(i), ends = await p.build(t, { detail: true }), game = drive.game[i];
      const trace = mode === 'ride' ? run(t) : {};
      for (const half of [0, 1]) {
        const { name, code, side } = game.stations[half], at = half * t.length;
        const e = half ? t.style.to : t.style.from, stop = (half ? t.stopB : t.stopA) - at;
        const r = { id, mode, i, k: i + half, half, code, name, ...trace, car: v.id, kind: short ? '短' : '一般', line: id.slice(0, -2),
          stop, hud: { left: -1, right: 1 }[side] ?? 0, game: (half ? game.stopB - game.length : game.stopA) - stop,
          door: e?.side, p: t.position(at), duration: t.duration, bad: [] };
        rows.push(r);
        if (SHUT.test(name)) {
          r.turn = true;
          r.door = t.clock(half ? t.duration + 4 : -4).door;
          if (r.door !== 0 || side != null) r.bad.push('運轉停車開門');
          continue;
        }
        const { cuts, R } = slice(ends[half], t, at, 80);
        if (id.startsWith('afr-') && ['獨立山','多林','十字路'].includes(name)) {
          r.steps = steps(cuts, r.door);
          if (r.steps !== 5 || r.door !== r.hud || Math.abs(r.game) > .5) r.bad.push('踏台未對齊');
          continue;
        }
        Object.assign(r, measure({ t, at, cut: cuts, R, head: stop, way: t.reverse23 ? -1 : 1, car, door: e.side }));
        r.multi = surfaces(cuts, r.h);
        r.bad = faults(r);
        if (id.startsWith('afr-') && r.bad.includes('月台低')) {
          r.low = [0.35, 0.52].some(h => Math.abs(h - r.h) < .03) && r.stepLo > -.55 && r.stepHi < -.25;
          if (r.low) r.bad = r.bad.filter(b => b !== '月台低');
        }
      }
    }
  }
  if (out) fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify(rows));
  const bad = rows.filter(r => r.bad.length);
  console.log(id, rows.length, '個場景端點', bad.length ? bad.map(r => r.mode + r.name + r.bad).join('、') : '通過');
  if (bad.length) process.exitCode = 1;
}
