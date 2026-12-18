#!/usr/bin/env node
// 林鐵 116 年換表：2026-12-31、2027-01-01、2027-01-02 三天該出現的車次與逐站時刻。
// 期望值由程式從林鐵官網四個時刻表頁面（/0000705、/0000707 現行；/0000706、/0000708 新版，2026-12-17 抓）逐格抽出，
// 不是抄 build_afr.mjs 的常數。「抵達~開車」兩個時刻都給的站兩個都比；只給一個的，終點比到站、其餘比開車。
// 用法：node scripts/verify_afr_periods.mjs（AFR_SCHEDULE= 換班表檔；NO_BROWSER=1 只驗資料）
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { schedulePeriodOn } from './lib/schedule_period.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OLD = {
  main: {
    '1': ['阿里山號', '嘉義 09:00, 北門 09:10, 鹿麻產 09:33, 竹崎 09:43, 樟腦寮 10:10, 獨立山 10:23, 梨園寮 10:36, 交力坪 10:48, 水社寮 11:05, 奮起湖 11:30, 多林 11:45, 十字路 12:00'],
    '5': ['阿里山號', '嘉義 10:00, 北門 10:08, 竹崎 10:39, 交力坪 11:43, 奮起湖 12:16~13:21, 二萬平 14:38, 阿里山 14:56'],
    '8': ['阿里山號', '阿里山 11:50, 二萬平 12:09, 奮起湖 13:29, 交力坪 14:04, 竹崎 15:07, 北門 15:39, 嘉義 15:45'],
    '2': ['阿里山號', '十字路 13:21, 多林 13:36, 奮起湖 13:50~14:31, 水社寮 14:48, 交力坪 15:06, 梨園寮 15:18, 獨立山 15:31, 樟腦寮 15:44, 竹崎 16:12, 鹿麻產 16:21, 北門 16:45, 嘉義 16:51'],
  },
  branch: {
    '阿里山→神木': '100 09:40 09:47, 102 10:10 10:17, 104 10:40 10:47, 106 11:10 11:17, 108 11:40 11:47, 110 13:10 13:17, 112 13:40 13:47, 114 14:10 14:17, 116 14:40 14:47, 118 15:20 15:27, 120 15:50 15:57',
    '神木→阿里山': '101 10:00 10:07, 103 10:30 10:37, 105 11:00 11:07, 107 11:30 11:37, 109 12:00 12:07, 111 13:30 13:37, 113 14:00 14:07, 115 14:30 14:37, 117 15:10 15:17, 119 15:40 15:47, 121 16:10 16:17',
    '阿里山→沼平': '31 09:00 09:06, 33 09:30 09:36, 35 10:00 10:06, 37 10:30 10:36, 39 11:00 11:06, 41 11:30 11:36, 43 13:00 13:06, 45 13:30 13:36, 47 14:00 14:06, 49 14:30 14:36, 51 15:10 15:16, 53 15:40 15:46',
    '沼平→阿里山': '32 09:20 09:26, 34 09:50 09:56, 36 10:20 10:26, 38 10:50 10:56, 40 11:20 11:26, 42 11:50 11:56, 44 13:20 13:26, 46 13:50 13:56, 48 14:20 14:26, 50 15:00 15:06, 52 15:30 15:36, 54 16:00 16:06',
  },
};
const NEW = {
  main: {
    '1': ['阿里山號', '嘉義 09:00, 北門 09:08, 鹿麻產 09:31, 竹崎 09:41, 樟腦寮 10:08, 獨立山 10:21, 梨園寮 10:34, 交力坪 10:47, 水社寮 11:05, 奮起湖 11:21~12:10, 多林 12:25, 十字路 12:42, 二萬平 13:38, 阿里山 13:55'],
    '3': ['阿里山號', '嘉義 10:00, 北門 10:08, 竹崎 10:40, 交力坪 11:43, 奮起湖 12:16~12:45, 十字路 13:14'],
    '5': ['森里號', '嘉義 11:30, 北門 11:38, 竹崎 12:12, 交力坪 13:27, 奮起湖 14:00~15:00, 二萬平 16:20, 阿里山 16:37'],
    '2': ['森里號', '阿里山 10:20, 二萬平 10:37~10:50, 奮起湖 12:00~12:20, 交力坪 12:55, 竹崎 13:58, 北門 14:30, 嘉義 14:36'],
    '6': ['阿里山號', '阿里山 12:50, 二萬平 13:07~13:24, 十字路 14:21, 多林 14:37, 奮起湖 14:51~15:04, 水社寮 15:21, 交力坪 15:40, 梨園寮 15:52, 獨立山 16:05, 樟腦寮 16:18, 竹崎 16:46, 鹿麻產 16:55, 北門 17:19, 嘉義 17:25'],
    '8': ['阿里山號', '十字路 13:45, 奮起湖 14:20, 交力坪 14:55, 竹崎 15:58, 北門 16:30, 嘉義 16:36'],
  },
  branch: {
    '阿里山→神木': '100 09:40 09:47, 102 10:10 10:17, 104 10:40 10:47, 106 11:10 11:17, 108 11:40 11:47, 110 13:10 13:17, 112 13:40 13:47, 114 14:10 14:17, 116 14:40 14:47, 118 15:10 15:17, 120 15:40 15:47',
    '神木→阿里山': '101 10:00 10:07, 103 10:30 10:37, 105 11:00 11:07, 107 11:30 11:37, 109 12:00 12:07, 111 13:30 13:37, 113 14:00 14:07, 115 14:30 14:37, 117 15:00 15:07, 119 15:30 15:37, 121 16:00 16:07',
    '阿里山→沼平': '31 09:00 09:06, 33 09:30 09:36, 35 10:00 10:06, 37 10:30 10:36, 39 11:00 11:06, 41 11:30 11:36, 43 13:00 13:06, 45 13:30 13:36, 47 14:05 14:11, 49 14:30 14:36, 51 15:00 15:06, 53 15:30 15:36',
    '沼平→阿里山': '32 09:20 09:26, 34 09:50 09:56, 36 10:20 10:26, 38 10:50 10:56, 40 11:20 11:26, 42 11:50 11:56, 44 13:20 13:26, 46 13:55 14:01, 48 14:20 14:26, 50 14:50 14:56, 52 15:20 15:26, 54 15:50 15:56',
  },
};
const without = (t, no) => ({ ...t, main: Object.fromEntries(Object.entries(t.main).filter(([k]) => k !== no)) });
const DAYS = { '2026-12-31': OLD, '2027-01-01': without(NEW, '2'), '2027-01-02': NEW };
const expected = t => {
  const out = new Map();
  for (const [no, [kind, text]] of Object.entries(t.main)) out.set(no, { kind, stops: text.split(', ').map(x => { const [name, time] = x.split(' '); return [name, time]; }) });
  for (const [od, text] of Object.entries(t.branch)) { const [a, b] = od.split('→');
    for (const x of text.split(', ')) { const [no, dep, arr] = x.split(' '); out.set(no, { kind: [a, b].includes('沼平') ? '沼平線' : '神木線', stops: [[a, dep], [b, arr]] }); } }
  return out;
};
let fail = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else fail++; console.log((c ? '  ✓ ' : '  ✗ ') + m); };
const hm = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
// 回傳與官網不符的說明（空陣列＝全對）。trains 只要有 train／typeName／stops[{name,arrSec,depSec,stop}]。
function diff(trains, want) {
  const bad = [], got = new Map(trains.map(t => [String(t.train), t]));
  if (got.size !== trains.length) bad.push('車次重複');
  for (const no of got.keys()) if (!want.has(no)) bad.push(`多了 ${no}`);
  for (const [no, w] of want) {
    const t = got.get(no); if (!t) { bad.push(`缺 ${no}`); continue; }
    if (t.typeName !== w.kind) bad.push(`${no} 車種 ${t.typeName}≠${w.kind}`);
    const text = t.stops.filter(s => s.stop !== false).map((s, i, a) => [s, i, a.length]).map(([s, i, n]) => {
      const spec = w.stops[i]?.[1] || '';
      return [s.name, spec.includes('~') ? hm(s.arrSec) + '~' + hm(s.depSec) : hm(i === n - 1 ? s.arrSec : s.depSec)].join(' '); }).join(', ');
    const exp = w.stops.map(x => x.join(' ')).join(', ');
    if (text !== exp) bad.push(`${no}：${text} ≠ 官網 ${exp}`);
  }
  return bad;
}

console.log('═══ A. 班表檔逐日對官網 ═══');
const sch = JSON.parse(fs.readFileSync(process.env.AFR_SCHEDULE || path.join(ROOT, 'data/afr_schedule_dense.json'), 'utf8'));
for (const [day, t] of Object.entries(DAYS)) {
  const want = expected(t), trains = schedulePeriodOn(sch, day).trains, bad = diff(trains, want);
  ok(!bad.length, `${day}：${want.size} 班車次、車種、逐站時刻與官網一致${bad.length ? '（' + bad.length + ' 處：' + bad.slice(0, 4).join('；') + '）' : ''}`);
  ok(trains.every(tr => tr.stops.every((s, i, a) => s.arrSec <= s.depSec && (!i || s.arrSec >= a[i - 1].depSec))), `${day}：時刻單調不遞減`);
  const types = new Set((schedulePeriodOn(sch, day).types || []).map(x => x.key));
  ok(trains.every(tr => types.has(tr.typeName)) && types.has('祝山線'), `${day}：每班的車種都在 types 裡（不在就畫不出來）`);
}
ok(Array.isArray(sch.periods), '頂層保留 periods 鍵（App 的資料更新會拒收少了頂層鍵的檔）');

console.log('\n═══ B. 網頁內嵌的挑表函式與 lib 同一份結果 ═══');
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), src = html.match(/function schedulePeriodOn\(data, day\) \{[\s\S]*?\n\}/)?.[0];
ok(!!src, 'index.html 有 schedulePeriodOn');
if (src) {
  const web = vm.runInNewContext(`(${src})`), days = ['2026-10-01', '2026-12-31', '2027-01-01', '2027-01-02', '2027-06-30'];
  ok(days.every(d => JSON.stringify(web(sch, d)) === JSON.stringify(schedulePeriodOn(sch, d))), `${days.length} 個日子兩份結果相同`);
  const plain = { trains: [] }; ok(web(plain, '2027-01-02') === plain && web(null, '2027-01-02') === null, '沒有 periods 的班表（台鐵、高鐵）原樣通過');
}

if (!process.env.NO_BROWSER) {
  console.log('\n═══ C. 網頁實開（把時鐘設在那一天）═══');
  const { chromium } = await import('playwright');
  const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.geojson': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };
  const server = createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith('/')) f += 'index.html';
    fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); r.end(e ? '' : b); }); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    for (const [day, t] of Object.entries(DAYS)) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = [];
      page.on('pageerror', e => errs.push(String(e)));
      await page.clock.install({ time: new Date(day + 'T12:30:00+08:00') });
      await page.goto(`http://127.0.0.1:${server.address().port}/?lang=zh-TW&g=tra`, { waitUntil: 'domcontentloaded' });
      await page.waitForFunction(() => typeof state !== 'undefined' && state.trains?.some(x => x.sys === 'afr_sched' && String(x.train) === '97'), null, { timeout: 60000 });
      const got = await page.evaluate(() => state.trains.filter(x => x.sys === 'afr_sched' && !['97', '98'].includes(String(x.train)))
        .map(x => ({ train: x.train, typeName: x.typeName, desc: !!trainIntro(x).desc, visible: state.visible.has(x.typeName), stops: x.stops.map(s => ({ name: s.name, arrSec: s.arrSec, depSec: s.depSec, stop: s.stop })) })));
      const bad = diff(got, expected(t));
      ok(!bad.length, `${day}：畫面上的林鐵班次與官網一致（${got.length} 班）${bad.length ? '：' + bad.slice(0, 3).join('；') : ''}`);
      ok(got.every(x => x.desc && x.visible), `${day}：每班都有車種介紹、預設可見`);
      ok(!errs.length, `${day}：頁面沒有未捕捉例外${errs.length ? '：' + errs[0].slice(0, 160) : ''}`);
      await page.close();
    }
  } finally { await browser.close(); server.close(); }
}
console.log(`\n${fail ? '❌' : '✅'} ${pass} 過 / ${fail} 敗`);
process.exit(fail ? 1 : 0);
