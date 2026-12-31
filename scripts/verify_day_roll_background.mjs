// 換日時台鐵車流改在背景執行緒重算（index.html 的 trafficInBackground）：畫面不能停住，結果要跟當場算一模一樣。
//   S 靜態：送進背景的每支函式用到的頂層函式與常數都有列在 trafficLib()。漏列的若在少走的分支裡，跑一次不會發現。
//   A 換日真的走了背景（不是退回當場算），畫面停頓不到當場算的四成（同一頁、同一台機器量兩者相比，不綁毫秒數）。
//   B 背景的結果＝同一份輸入在主執行緒當場算的結果，逐班逐站逐欄相同。
//   C 換日後的每一班＝同一天重新開頁算出來的（開頁走原本的當場算；昨晚還在路上的班照規矩保留昨天那份，不比）。
//   D 背景開不起來時退回當場算，名冊照樣換成新的一天，結果一樣。
// 用法：node scripts/verify_day_roll_background.mjs（自己起伺服器）；ENGINE=webkit 換引擎、CPU=4 模擬慢手機（只有 Chrome）；INDEX=<別版 index.html> 當對照。
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = Number(process.env.PORT || 6431);
const req = createRequire(path.join(ROOT, 'package.json')), pw = req('playwright'), esbuild = req('esbuild');
const html = readFileSync(process.env.INDEX || path.join(ROOT, 'index.html'), 'utf8'), CPU = Number(process.env.CPU || 1);
const out = [], ok = (n, pass, d) => { out.push(pass); console.log(`${pass ? 'PASS' : 'FAIL'}  ${n} — ${d}`); };

// S：esbuild 只改區域變數的名字，剩下沒改名的就是函式外面的東西
const listed = html.match(/const trafficLib = \(\) => \(\{([\s\S]*?)\}\);/)?.[1].match(/[\w$]+/g) || [], has = new Set(listed);
const tops = new Set([...html.matchAll(/^(?:async )?(?:function|const|let|class) ([\w$]+)/gm)].map(m => m[1]).filter(n => n.length > 2 && n !== 'state'));
const missing = [];
for (const n of listed) {
  const m = html.match(new RegExp(`^function ${n.replace('$', '\\$')}\\(`, 'm')); if (!m) continue;
  const line = html.slice(m.index, html.indexOf('\n', m.index)), src = /\}\s*(\/\/.*)?$/.test(line) ? line : html.slice(m.index, html.indexOf('\n}', m.index) + 2);
  const min = esbuild.transformSync(src, { minifyIdentifiers: true, charset: 'utf8', legalComments: 'none' }).code.replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');
  for (const x of min.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)(?!\s*:)/g)) if (tops.has(x[1]) && !has.has(x[1])) missing.push(n + '→' + x[1]);
}
ok('S 背景用到的函式與常數都有列進去', listed.length > 40 && !missing.length, `${listed.length} 個；漏 ${[...new Set(missing)].join('、') || '0'}`);

const dates = JSON.parse(readFileSync(path.join(ROOT, 'data/tra_schedule_dense.json'), 'utf8')).dates, days = Object.keys(dates).sort();
const next = d => new Date(Date.parse(d + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
const D0 = days.filter(d => dates[next(d)]).sort((a, b) => dates[next(b)].length - dates[next(a)].length)[0], D1 = next(D0);
const wall = (d, hms) => Date.parse(`${d}T${hms}+08:00`);
const srv = spawn(process.execPath, [path.join(ROOT, 'scripts/dev_server.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
process.on('exit', () => srv.kill());
for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/robots.txt`); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
const engine = process.env.ENGINE === 'webkit' ? 'webkit' : 'chromium';
const browser = await pw[engine].launch(engine === 'chromium' ? { channel: 'chrome', headless: true } : { headless: true });

async function open(at, noWorker) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Taipei', locale: 'zh-TW' });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => m.text().startsWith('[換日]') && console.log('   頁面：' + m.text()));
  await page.addInitScript(([t, noWorker]) => {
    const R = Date; window.__off = t - R.now(); window.__setNow = x => { window.__off = x - R.now(); };
    window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + window.__off); } static now() { return R.now() + window.__off; } };
    if (noWorker) { const W = window.Worker; window.Worker = function (u, o) { if (String(u).startsWith('blob:') && window.__block) throw new Error('測試擋掉'); return new W(u, o); }; }
  }, [at, noWorker]);
  if (process.env.INDEX) await page.route(u => u.pathname === '/index.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: html }));
  await page.route('**/api/**', r => r.fulfill({ status: 503, json: {} }));
  if (CPU > 1 && engine === 'chromium') await (await ctx.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && state.trains?.length > 100, null, { timeout: 180000 });
  await page.waitForTimeout(4000);
  await page.evaluate(() => {
    const nos = list => (list || []).filter(o => !o.loop).map(o => String(o.train)); // 環島車的時刻要貼軌後才鋪,開頁那次還沒有
    const flat = tr => JSON.stringify([tr._trafficMoved || null, tr.stops.map(st => [st.name, st.segLn?.id ?? null, st.rp ?? null, st._gpsWindowSec ?? null, st._overtakeRef ? { ...st._overtakeRef, tr: String(st._overtakeRef.tr?.train) } : null,
      ['arrSec', 'depSec', '_trafficArr0', '_trafficDep0', 'physKm', 'dA', 'dB', 'bridgeTo', 'bridgeKm', 'rpDep', 'rpOff', 'rpSegKm', '_overtakeDep0', '_plannedDwell', '_overtakeBy', '_meetStop'].map(k => st[k] ?? null),
      nos(st._overtakePeers), nos(st._ttYield?.by)])]);
    window.__key = tr => tr.train + ':' + tr.stops[0].depSec + (tr.stops._prevNight ? ':昨晚' : '');
    window.__flat = trs => Object.fromEntries(trs.filter(t => t.sys === 'tra_sched' && !t.loop).map(t => [__key(t), flat(t)]));
  });
  return { page, errs, close: () => ctx.close() };
}
// 午夜前開的頁走過午夜：量畫面最長停了多久
const roll = (page, block) => page.evaluate(async ({ t, block }) => {
  const wait = ms => new Promise(r => setTimeout(r, ms));
  window.__block = block; window.__bg = null;
  if (typeof trafficInBackground === 'function') { const f = trafficInBackground; trafficInBackground = async s => (window.__bg = await f(s)); }
  const plan = typeof planTraTraffic === 'function' ? planTraTraffic : null; let sync = 0;
  if (plan) { planTraTraffic = (...a) => { sync++; return plan(...a); }; planTraTraffic.toString = () => plan.toString(); } // 送進背景的仍是原本那支
  // 昨晚還在路上的車保留昨天的時刻，不進比對
  const show = showRolledSched; let moving = [];
  showRolledSched = () => { moving = state.trains.filter(tr => tr.sys === 'tra_sched' && !tr.loop && schedWrapT(tr.stops, state.simSec - liveDelaySec(tr), 0) !== state.simSec - liveDelaySec(tr)).map(__key); return show(); };
  let last = performance.now(), gap = 0, gaps = [], on = true;
  const ch = new MessageChannel(); ch.port1.onmessage = () => { const n = performance.now(); if (n - last > 50) gaps.push(Math.round(n - last)); gap = Math.max(gap, n - last); last = n; if (on) ch.port2.postMessage(0); }; ch.port2.postMessage(0);
  __setNow(t); const t0 = performance.now();
  while (state.systems.find(s => s.id === 'tra_sched')._day !== todayStr('Asia/Taipei') || schedRolling) { rollSchedDay(); await wait(100); }
  await wait(500); on = false;
  return { gap: Math.round(gap), gaps, total: Math.round(performance.now() - t0), bg: !!window.__bg, sync, day: state.systems.find(s => s.id === 'tra_sched')._day, moving, flat: __flat(state.trains) };
}, { t: wall(D1, '00:00:02'), block });
const diff = (a, b, skip = []) => { const s = new Set(skip), k = Object.keys(b).filter(x => a[x] && !s.has(x)); return { n: k.length, bad: k.filter(x => a[x] !== b[x]), only: [Object.keys(a).filter(x => !b[x]), Object.keys(b).filter(x => !a[x])] }; };

console.log(`換日 ${D0} → ${D1}；${engine}${CPU > 1 ? `，CPU 慢 ${CPU} 倍` : ''}`);
try {
  const p = await open(wall(D0, '23:59:30')), r = await roll(p.page, false);
  // 同一份輸入，在主執行緒當場算：從乾淨的複本開始，不沾到畫面上已經套好的值
  const ref = await p.page.evaluate(() => {
    if (!window.__bg) return null;
    const sys = state.systems.find(s => s.id === 'tra_sched'), lns = state.trackLines.filter(l => l.sys === 'tra_sched'), S = new Map(), T = new Map();
    const stop = st => S.get(st) || S.set(st, { name: st.name, lat: st.lat, lon: st.lon, stop: st.stop, arrSec: st.stop === false ? st._trafficArr0 ?? st.arrSec : st.arrSec, depSec: st.stop === false ? st._trafficDep0 ?? st.depSec : st.depSec }).get(st);
    const copy = tr => T.get(tr) || T.set(tr, { train: tr.train, typeName: tr.typeName, carName: tr.carName, loop: tr.loop, loopSec: tr.loopSec, sys: 'tra_sched',
      stops: Object.assign(tr.stops.map(stop), { _prevNight: tr.stops._prevNight, _noPrevWrap: tr.stops._noPrevWrap, _rosterDay: tr.stops._rosterDay }) }).get(tr);
    const trs = sys.data.trains.map(copy), dense = sys.data._denseTrains.map(copy), t0 = performance.now();
    planTraTraffic({ id: 'tra_sched', data: { ...sys.data, trains: trs, _denseTrains: dense } }, trs, lns);
    const ms = Math.round(performance.now() - t0), a = JSON.parse(JSON.stringify(packTraTraffic(trs, lns))), b = JSON.parse(JSON.stringify({ trains: window.__bg.trains, rps: window.__bg.rps }));
    const rp = (x, t) => t && JSON.stringify([t[0], t[1].map(v => [v[0], x.rps[v[1]] ?? null, ...v.slice(2)])]);
    return { ms, n: trs.length, bad: a.trains.map((t, i) => rp(a, t) === rp(b, b.trains[i]) ? null : trs[i].train).filter(Boolean) };
  });
  ok('A1 換日走背景、沒有在畫面這邊當場算', r.bg && r.sync === 0 && r.day === D1, `背景 ${r.bg}、當場算 ${r.sync} 次、名冊 ${r.day}`);
  ok('A2 畫面停頓不到當場算的四成', !!ref && r.gap < ref.ms * .4, `最長停 ${r.gap} ms（當場算要 ${ref?.ms ?? '?'} ms）；換日全程 ${r.total} ms，超過 50 ms 的停頓 ${r.gaps.sort((a, b) => b - a).slice(0, 6).join('、')}`);
  ok('B 背景的結果＝當場算的結果', !!ref && ref.n > 800 && !ref.bad.length, ref ? `${ref.n} 班，不同 ${ref.bad.length}（${ref.bad.slice(0, 5)}）` : '沒有背景結果');
  ok('頁面沒有例外', !p.errs.length, p.errs.slice(0, 3).join(' / ') || '0'); await p.close();

  const q = await open(wall(D1, '00:00:30')), fresh = await q.page.evaluate(() => __flat(state.trains)); await q.close();
  const c = diff(r.flat, fresh, r.moving);
  ok('C 換日後＝當天重新開頁', c.n > 800 && !c.bad.length && !c.only.flat().length, `比了 ${c.n} 班，不同 ${c.bad.length}（${c.bad.slice(0, 5)}）；只在換日頁 ${c.only[0].join(',')}；只在新開頁 ${c.only[1].join(',')}`);
  if (process.env.DUMP) (await import('node:fs')).writeFileSync(process.env.DUMP, JSON.stringify({ roll: r.flat, fresh, moving: r.moving }));

  const w = await open(wall(D0, '23:59:30'), true), f = await roll(w.page, true), d = diff(f.flat, r.flat, [...r.moving, ...f.moving]);
  ok('D 背景開不起來時退回當場算，結果一樣', !f.bg && f.sync === 1 && f.day === D1 && d.n > 800 && !d.bad.length && !w.errs.length, `當場算 ${f.sync} 次、停 ${f.gap} ms、比了 ${d.n} 班，不同 ${d.bad.length}`);
  await w.close();
} finally { await browser.close(); srv.kill(); }
console.log(out.every(Boolean) ? '全部通過' : `${out.filter(x => !x).length} 項沒過`);
process.exit(out.every(Boolean) ? 0 : 1);
