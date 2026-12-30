// node scripts/check_station_runs.mjs [方向...] [--part 1/8] [--out 資料夾]
// 每條線完整試開，逐站保留實際車門狀態與停車誤差。分道也須駛達，禁止開門。
import fs from 'node:fs';
import path from 'node:path';
import { SHUT } from '../drive/core/stopping.js';
import { ride } from './check_drive_trips.mjs';
import { vehiclesForLine } from '../drive/data/vehicles.js';
const args = process.argv.slice(2);
const take = key => args.includes(key) ? args.splice(args.indexOf(key), 2)[1] : null;
const [part, parts] = (take('--part') || '1/1').split('/').map(Number), out = take('--out');
const dir = new URL('../drive/data/track/', import.meta.url);
if (out) fs.mkdirSync(out, { recursive: true });
const ids = fs.readdirSync(dir).filter(k => k.endsWith('.json') && k !== 'index.json').map(k => k.slice(0, -5));
for (const id of (args.length ? args : ids).filter((_, i) => i % parts === part - 1)) {
  const { stations, legs } = JSON.parse(fs.readFileSync(new URL(id + '.json', dir)));
  const v = vehiclesForLine(id, { realOnly: true }).sort((a, b) => b.active - a.active)[0] ?? vehiclesForLine(id)[0];
  const rows = stations.map(({ name, code, side }, k) => ({ k, name, code, side, turn: SHUT.test(name), frames: 0, top: 0, doors: [] }));
  const result = await ride(id, v, { from: 0, to: legs.length, watch(s) {
    const k = s.leg.index, end = rows[k + 1];
    end.frames++;
    end.top = Math.max(end.top, Math.round(s.v * 360) / 100);
    end.turn ||= s.leg.turn;
    if (Math.abs(s.v) < .001 && Math.abs(s.toStop) <= s.tolerance) end.error = +s.toStop.toFixed(3);
    if (s.doors === 'open') {
      const at = rows[k + (Math.abs(s.toStop) < Math.abs(s.leg.span) / 2 ? 1 : 0)];
      const side = s.leg.reverse ? ({ left: 'right', right: 'left' }[s.doorSide] ?? s.doorSide) : s.doorSide;
      if (!at.doors.includes(side)) at.doors.push(side);
      at.speed = Math.max(at.speed ?? 0, Math.abs(s.v));
    }
  } });
  const { bad, stops, miss } = result;
  for (const r of rows) {
    if (r.k && (!r.frames || !r.top || r.error == null)) bad.push(r.name + ' 未停妥');
    if (r.turn ? r.doors.length : r.doors.length !== 1 || r.doors[0] !== r.side || r.speed > .001) bad.push(r.name + ' 開門 ' + JSON.stringify(r.doors));
  }
  if (out) fs.writeFileSync(path.join(out, id + '.json'), JSON.stringify({ id, vehicle: v.id, stops, miss, bad, rows }, null, 2));
  console.log(id, v.id, rows.length, '站', bad.length ? bad.join('、') : '通過');
  if (bad.length) process.exitCode = 1;
}
