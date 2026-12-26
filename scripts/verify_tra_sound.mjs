#!/usr/bin/env node
// 台鐵實錄車聲(跟車時分發車、行駛、進站,加汽笛與交會)驗收。真的跟一班當天的台鐵,兩個引擎各跑一次,約一分鐘。
// 突變自檢:traSndCue 的 arrive 拿掉 → R3 紅;ambTick 的 loop 改回 want → T2 紅(兩種車聲疊在一起);traSndFail 不設 bad → T8 紅。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const INDEX = process.env.AMB_INDEX || join(ROOT, 'index.html');   // 突變自檢時指到改壞的那份
const ENGINES = process.env.AMB_ENGINES ? process.env.AMB_ENGINES.split(',') : ['chromium', 'webkit'];
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg' };
let failed = 0, total = 0;
const ok = (id, pass, detail) => { total++; if (!pass) failed++; console.log(`${pass ? 'PASS' : '❌'} ${id}${pass ? '' : ' — ' + JSON.stringify(detail)}`); };

const server = createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  try {
    if (p.startsWith('/api/')) { res.setHeader('content-type', 'application/json'); return res.end(p === '/api/thsr-schedule' ? await readFile(join(ROOT, 'data/thsr_schedule_dense.json')) : '{}'); }
    const file = p === '/index.html' ? INDEX : join(ROOT, p);
    res.setHeader('content-type', MIME[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.statusCode = 404; res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;

async function boot(browser, missing) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  await ctx.route('https://tiles.openfreemap.org/**', r => /\/planet\/?$/.test(new URL(r.request().url()).pathname)
    ? r.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/empty/{z}/{x}/{y}.pbf'], minzoom: 0, maxzoom: 14 } })
    : r.fulfill({ headers: { 'access-control-allow-origin': '*' }, contentType: 'application/json', body: '{}' }));
  await ctx.addInitScript(() => { try { localStorage.setItem('trainmap-howto-seen', '1'); localStorage.setItem('ri-home-opening', '0'); localStorage.setItem('trainmap-ambience', '{"on":true}'); } catch (e) {} });
  await ctx.route('**/ride/map-sound.js', r => r.fulfill({ status: 404, body: '' }));   // 有真車錄音的車會換成真車聲音(verify_map_sound.mjs 驗);這裡驗沒有錄音、或用不了的時候
  if (missing) await ctx.route('**/audio/tra/**', r => r.fulfill({ status: 404, body: '' }));
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.amb && state.crossings?.length && state.trains?.some(t => t.sys === 'tra_sched' && t.stops[0].segLn), null, { timeout: 60000 });
  await page.mouse.click(200, 400);   // 手勢:解鎖聲音
  await page.evaluate(() => {
    window.__fx = []; const f = traSndFx; traSndFx = c => { if (traSnd.cur) __fx.push(c); f(c); };
    // 台鐵停靠站之間的跑段:[班次, 發車秒, 到站秒, 平交道通過秒…]
    window.__legs = state.trains.filter(t => t.sys === 'tra_sched' && !t.loop).flatMap(tr => tr.stops.slice(0, -1).flatMap((s, i) => {
      const n = tr.stops[i + 1]; if (s.stop === false || n.stop === false || s.depSec < 30000 || n.arrSec > 79000) return [];
      return [{ tr, dep: s.depSec, arr: n.arrSec, i }]; }));
    window.__go = (tr, sec, mult = 1) => { state.clockAtNow = false; state.simSec = sec; setSpeed(mult); if (state.followTrain !== tr) setFollow(tr, false, true); state.amb.plat = null; };
    window.__snap = () => ({ clip: traSnd.cur?.clip, no: state.followTrain?.train, env: !!ambWeb.src || state.amb.loop, playing: state.amb.playing, fx: __fx.slice(), sec: state.simSec });
  });
  return { ctx, page, errs };
}
const waitClip = (page, clip) => page.waitForFunction(c => (traSnd.cur?.clip || null) === c, clip, { timeout: 9000 }).then(() => true, () => false);

async function run(name, launcher) {
  const browser = await launcher.launch({ headless: true, args: name === 'chromium' ? ['--mute-audio'] : [] });
  try {
    const { ctx, page, errs } = await boot(browser);
    // ── R. 規則:兩站相隔 200 秒,中間一站通過不停 ──
    const r = await page.evaluate(() => {
      const st = [{ arrSec: 990, depSec: 1000 }, { arrSec: 1100, depSec: 1100, stop: false }, { arrSec: 1200, depSec: 1230 }], q = (t, k = 1) => { const c = traSndCue(st, t, k); return [c.clip, +c.at.toFixed(2)]; };
      return { dep: q(1005), run: q(1100), pre: q(1175), arr: q(1190), stop: q(1210), fast: q(1005, 10), slowDep: q(1010, .5) };
    });
    ok(`${name} R1 剛發車放發車段,秒數對齊發車時刻`, r.dep.join() === 'depart,5' && r.slowDep.join() === 'depart,20', r);
    ok(`${name} R2 通過不停的站不算發車也不算進站`, r.run[0] === 'run' && r.pre[0] === 'run', r);
    ok(`${name} R3 進站段在停妥那一刻放完`, r.arr.join() === 'arrive,14.15' && r.stop.join() === 'arrive,24.15', r);
    ok(`${name} R4 倍速只放行駛聲`, r.fast[0] === 'run', r);
    const buf = await page.evaluate(async () => { const b = await traSndLoad('run'); return { d: b.duration, sr: b.sampleRate }; });
    ok(`${name} T0 行駛音檔夠一圈`, buf.d >= 48.799 && buf.d < 48.9, buf); console.log(`     解碼長度 ${buf.d.toFixed(4)} 秒`);
    // ── T. 真的跟一班車 ──
    await page.evaluate(() => { const l = window.__leg = __legs.find(l => l.arr - l.dep > 90 && l.arr - l.dep < 200); __go(l.tr, l.dep + 8); });
    ok(`${name} T1 跟台鐵發車後放發車段`, await waitClip(page, 'depart'), await page.evaluate(() => __snap()));
    ok(`${name} T2 原本那條車聲沒有疊著放`, await page.evaluate(() => !__snap().env), await page.evaluate(() => __snap()));
    await page.evaluate(() => __go(__leg.tr, __leg.arr - 7));
    ok(`${name} T3 到站前換成進站段`, await waitClip(page, 'arrive'), await page.evaluate(() => __snap()));
    ok(`${name} T4 停妥就安靜`, await waitClip(page, null), await page.evaluate(() => __snap()));
    await page.evaluate(() => { __fx.length = 0; traSnd.hornAt = -1e9;
      for (const l of __legs) { const cs = state.crossings.map(c => c.noSched ? null : crossingSegSec(c, l.tr.stops[l.i], l.tr.stops[l.i + 1])).filter(c => c != null && c > l.dep + 45 && c < l.arr - 30); if (cs.length) { window.__x = Math.min(...cs); __go(l.tr, __x - 9); return; } } });
    const horn = await page.waitForFunction(() => __fx.includes('horn') && { left: __x - state.simSec }, null, { timeout: 12000 }).then(h => h.jsonValue(), () => null);
    ok(`${name} T5 平交道前鳴笛一聲`, horn && horn.left > 2 && horn.left <= 5.2 && (await page.evaluate(() => __fx.filter(c => c === 'horn').length)) === 1, { horn, s: await page.evaluate(() => __snap()) });
    // 交會:找一對反向、距離正在縮短到 80 m 內的車
    const met = await page.evaluate(() => { __fx.length = 0; traSnd.met = {};
      const km = (a, b, t) => { const p = trainPosAt(a, t), q = trainPosAt(b, t); return p && q ? haversineKm(p, q) : 9; };
      const ls = __legs.filter(l => l.arr - l.dep > 200).slice(0, 60);
      for (const l of ls) for (const o of state.trains) { if (o === l.tr || o.sys !== 'tra_sched' || o.stops[0].depSec > l.arr || o.stops.at(-1).arrSec < l.dep) continue;
        for (let t = l.dep + 50; t < l.arr - 40; t += 4) if (km(l.tr, o, t) < .12 && km(l.tr, o, t - 12) > .4 && km(l.tr, o, t + 12) > .3) { __go(l.tr, t - 14); return [l.tr.train, o.train, t]; } } return null; });
    ok(`${name} T6 與對向車交會時放一次`, met && await page.waitForFunction(() => __fx.includes('meet'), null, { timeout: 24000 }).then(() => true, () => false), { met, s: await page.evaluate(() => __snap()) });
    await page.evaluate(() => { const tr = state.trains.find(t => t.sys === 'thsr_sched' && t.stops[0].depSec > 36000); __go(tr, tr.stops[0].depSec + 120); });
    ok(`${name} T7 跟高鐵用原本那條車聲`, await page.waitForFunction(() => state.amb.loop && !traSnd.cur, null, { timeout: 9000 }).then(() => true, () => false), await page.evaluate(() => __snap()));
    ok(`${name} T9 整輪零 pageerror`, !errs.length, errs);
    await ctx.close();
    const m = await boot(browser, true);
    await m.page.evaluate(() => { const l = __legs.find(l => l.arr - l.dep > 90); __go(l.tr, l.dep + 20); });
    ok(`${name} T8 實錄檔抓不到就退回原本那條`, await m.page.waitForFunction(() => traSnd.bad && state.amb.loop, null, { timeout: 9000 }).then(() => true, () => false) && !m.errs.length, { s: await m.page.evaluate(() => __snap()), e: m.errs });
    await m.ctx.close();
  } finally { await browser.close(); }
}
await Promise.all([['chromium', chromium], ['webkit', webkit]].filter(([n]) => ENGINES.includes(n)).map(([n, l]) => run(n, l).catch(e => ok(`${n} 跑完`, false, String(e).slice(0, 300)))));
server.close();
console.log(`\n──────── ${total - failed}/${total} PASS ────────`);
process.exit(failed ? 1 : 0);
