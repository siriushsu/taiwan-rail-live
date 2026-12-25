#!/usr/bin/env node
// 高鐵逐日班表：scripts/seo_data/thsr_timetable.json（fetch_thsr_timetable.py 抓的 TDX 逐日聯集）
//   → data/thsr_schedule_dense.json（形狀同 data/tra_schedule_dense.json 的多日格式）。
// trains 是各日去重後的班次定義，同車次可能有好幾筆；某一天開哪些車只看 dates[日期]（trains 的索引）。
// 誰在讀：網頁與 App 抓不到 /api/thsr-schedule 時的退路、App 的懸賞選車與護照目錄、Worker 的 12 站座標與歷史搭乘。
// 站座標取自 data/thsr_track.json。用法：node scripts/build_thsr_days.mjs（npm run fetch-schedule 會跑）
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const COLOR = '#E85D0D'; // 高鐵企業橘，與 build_thsr_schedule.mjs、worker.js 一致

const src = J('scripts/seo_data/thsr_timetable.json');
const coord = new Map(J('data/thsr_track.json').lines[0].stations.map(s => [s.name, s]));
const days = Object.keys(src.dates).sort();
if (!days.length) throw new Error('thsr_timetable.json 沒有任何日期');
for (const d of days) {
  const idx = src.dates[d];
  if (!idx.length) throw new Error(`${d} 一班車都沒有`);
  // 同一天同車次兩筆：挑不出哪一筆才是當天的車
  const nos = idx.map(i => src.trains[i].train);
  if (new Set(nos).size !== nos.length) throw new Error(`${d} 有重複的車次`);
}

const trains = src.trains.map(t => ({
  train: t.train, typeName: '高鐵', carName: '高鐵', color: COLOR,
  stops: t.stops.map((s, i) => {
    const c = coord.get(s.name);
    if (!c) throw new Error(`${t.train} 次的「${s.name}」不在 thsr_track.json 的站裡`);
    return { name: s.name, lat: c.lat, lon: c.lon, order: i + 1, arrSec: s.arrSec, depSec: s.depSec, stop: true };
  }),
}));

writeFileSync(path.join(ROOT, 'data/thsr_schedule_dense.json'), JSON.stringify({
  system: '高鐵時刻表',
  date: days[0].replaceAll('-', ''),
  source_notes: `時刻表來源:交通部 TDX Rail/THSR/DailyTimetable/TrainDate(${days[0]}…${days[days.length - 1]} 逐日車次,含加開/停駛,${src.fetched_at} 抓取);trains 是各日去重後的班次,某一天開哪些車看 dates;站點座標沿用 data/thsr_track.json`,
  types: [{ key: '高鐵', color: COLOR }],
  trains,
  dates: src.dates,
  dateRange: [days[0], days[days.length - 1]],
}));
console.log(`thsr_schedule_dense.json  ${days[0]}…${days[days.length - 1]}（${days.length} 天）  班次定義 ${trains.length}`);
console.log('  每天班數：' + days.map(d => `${d.slice(5)}=${src.dates[d].length}`).join('、'));
