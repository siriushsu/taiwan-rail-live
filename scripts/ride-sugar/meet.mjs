// 糖鐵每條線當天有哪些班次，給車窗認「現在坐的是哪一班」與會車。用法：node scripts/ride-sugar/meet.mjs <工作夾>
// 讀 data/tsc_schedule_dense.json，寫 <工作夾>/meet/<路線>.json，格式跟素材倉其他路線相同。
import fs from 'node:fs';
import path from 'node:path';
import { LINES } from './line.mjs';
const root = process.argv[2], data = JSON.parse(fs.readFileSync(new URL('../../data/tsc_schedule_dense.json', import.meta.url), 'utf8'));
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'catalog.js'), 'utf8').replace(/^window\.catalog=/, '').replace(/;\s*$/, ''));
const dates = Object.keys(data.dates).sort().slice(0, 14);
fs.mkdirSync(path.join(root, 'meet'), { recursive:true });
for (const id of Object.keys(LINES)) {
  const [a, b] = ['a', 'b'].map(d => catalog.find(r => r.id === `${id}-${d}`)), at = new Map(a.stations.map((s, i) => [s.name, i]));
  const trains = data.trains.flatMap((t, i) => {
    const st = t.stops.map(s => [at.get(s.name), s.arrSec, s.depSec, s.stop ? 1 : 0, null]);
    if (st.length < 2 || st.some(s => s[0] === undefined)) return [];
    return [{ n:t.train, ty:t.typeName, k:t.carName, o:t.stops[0].name, d:t.stops.at(-1).name, dir:Math.sign(st[1][0]-st[0][0]),
      m:dates.reduce((m, d, k) => m | (data.dates[d].includes(i) ? 1 << k : 0), 0), st }];
  });
  fs.writeFileSync(path.join(root, 'meet', id+'.json'), JSON.stringify({ group:id, sys:'tsc', source:'data/tsc_schedule_dense.json', dates,
    routes:{ a:a.id, b:b.id }, stations:a.stations.map(({ name, s }) => ({ name, key:name, s })), bStations:b.stations.map(({ name, s }) => ({ name, s })), trains }));
  console.log(id, trains.length, '班', dates[0], '～', dates.at(-1));
}
