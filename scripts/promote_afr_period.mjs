#!/usr/bin/env node
// 林鐵換表日過後跑一次：把 periods 裡已生效的新表搬到班表檔頂層，舊表改放 periods（帶 until）。
// 為什麼要搬：不認得 periods 的 App 只讀頂層 trains，搬上來它下次更新資料就拿到新表；舊表留著給搭乘紀錄查舊日期。
// 網頁搬前搬後結果相同（scripts/verify_afr_periods.mjs 兩邊都要綠）。不需要 TDX。
// 用法：node scripts/promote_afr_period.mjs && npm run build-manifest && npm run check-afr-periods
// 還沒到全部班次都開行的日子會拒絕：早搬的話舊 App 會提早換表，或畫出還沒開行的車。
import fs from 'node:fs';
const FILE = process.env.AFR_SCHEDULE || 'data/afr_schedule_dense.json', sch = JSON.parse(fs.readFileSync(FILE));
const today = process.env.TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
const next = sch.periods.find(p => p.from);
if (!next) { console.log('沒有等待換上的新表'); process.exit(0); }
const ready = [next.from, ...next.trains.map(t => t.from).filter(Boolean)].sort().at(-1);
if (today < ready) { console.error(`今天 ${today}，新表全部班次 ${ready} 才開行，還不能搬`); process.exit(1); }
const { from, ...top } = next, until = new Date(Date.parse(from + 'T00:00:00Z') - 86400e3).toISOString().slice(0, 10);
const old = { until, date: sch.date, source_notes: sch.source_notes, types: sch.types, trains: sch.trains };
fs.writeFileSync(FILE, JSON.stringify({ ...sch, ...top, periods: [old, ...sch.periods.filter(p => p !== next)] }));
console.log(`已換上 ${from} 起的新表（${top.trains.length} 班），舊表留到 ${until}`);
