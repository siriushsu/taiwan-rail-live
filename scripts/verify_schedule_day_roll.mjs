// 頁面開著跨過午夜，台鐵／高鐵／林鐵／糖鐵要換成新的一天的名冊；凌晨冷開機，高鐵要看得到昨晚還在路上的車。
//
// 判準的真值都來自資料檔（data/tra_schedule_dense.json 的 dates）與本檔自己造的高鐵兩天班表，不讀 rollSchedDay 的任何中間值：
//   A 晚上 23:30 的看板列得出明天凌晨才開的班。
//   B 不重載跨過午夜：台鐵畫的車＝「今天的班＋昨晚跨夜的班」照時刻該在路上的那些；名冊日、轉乘表、林鐵、糖鐵都是新的一天。
//   C 換日那一下、還沒收到下一包誤點的幾秒、收到之後，換日前畫著的車一班都不少、位置不跳；跟隨中的跨夜車還是同一班；篩選、捷運裝飾層原樣。
//   D 昨晚才開、誤點拖過午夜的車（班表在午夜前就到終點）換日後還在；停在站前等官方報到的車照樣停著。
//   E 高鐵凌晨冷開機：昨晚開的跨夜班畫得出來，今晚才開的跨夜班不畫，看板同樣只列前者。
//   F 沒有即時資料時，北捷的班表過了 04:00 也換日。
// 用法：node scripts/verify_schedule_day_roll.mjs（自己起伺服器）；INDEX=<別版 index.html> 可拿舊版當對照（應該要紅）。
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PORT = Number(process.env.PORT || 6429);
const { chromium } = createRequire(path.join(ROOT, 'package.json'))('playwright');
const json = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const add = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const endOf = t => { const s = t.stops.at(-1); return Math.max(s.arrSec, s.depSec); };

// 選日子：窗內相鄰兩天，後一天凌晨 3 點前「只在那天開」的班最多的那一對。
const dense = json('data/tra_schedule_dense.json'), days = Object.keys(dense.dates).sort();
const day = d => dense.dates[d].map(i => dense.trains[i]);
const early = d => { const had = new Set(dense.dates[add(d, -1)]); return dense.dates[d].filter(i => !had.has(i)).map(i => dense.trains[i]).filter(t => t.stops[0].depSec < 10800); };
const D1 = days.filter(d => dense.dates[add(d, -1)]).sort((a, b) => early(b).length - early(a).length || a.localeCompare(b))[0], D0 = add(D1, -1);
const extra = early(D1), wall = (d, hms) => Date.parse(`${d}T${hms}+08:00`);
console.log(`換日 ${D0} → ${D1}；${D1} 凌晨才開的台鐵班次 ${extra.length} 班`);

// 高鐵兩天的班表：打包檔＋各一班跨夜車（9001 只有 D0 晚上開，9002 只有 D1 晚上開）。
const hsr = json('data/thsr_schedule_dense.json'), long = hsr.trains.find(t => t.stops[0].name === '南港' && t.stops.at(-1).name === '左營');
const late = no => { const by = 86400 + 1200 - endOf(long); return { ...long, train: no, stops: long.stops.map(s => ({ ...s, arrSec: s.arrSec + by, depSec: s.depSec + by })) }; };
const hsrDay = { [D0]: { ...hsr, date: D0.replaceAll('-', ''), trains: [...hsr.trains, late('9001')] }, [D1]: { ...hsr, date: D1.replaceAll('-', ''), trains: [...hsr.trains, late('9002')] } };

// 即時誤點替身：午夜時在路上的班都晚 3 分、照這個時刻一站一站報到。另外
//   slow 班表在午夜前就到終點，晚到午夜後 4 分才到；
//   held 照誤點早該過下一站 8 分鐘了、官方還沒報到，畫面停在站前等（同一站只挑一班，最多 8 班；被兩班後車超過去的會改判失聯、不等）。
const nextSet = new Set(dense.dates[D1]), stn = json('data/tra_station_info.json');
const idOf = name => (stn[name] || stn[name.replace(/臺/g, '台')] || {}).id;
const onlyD0 = dense.dates[D0].filter(i => !nextSet.has(i)).map(i => dense.trains[i]), halts = t => t.stops.filter(s => s.stop !== false && idOf(s.name));
const slow = onlyD0.filter(t => t.stops.at(-1).arrSec > 82800 && endOf(t) < 86400)
  .map(t => ({ t, from: halts(t).slice(0, -1).at(-1), late: Math.ceil((86640 - t.stops.at(-1).arrSec) / 60) }))
  .filter(x => x.from.depSec + x.late * 60 < 86280).sort((a, b) => a.late - b.late)[0];
const held = [], used = new Set();
for (const t of day(D0)) {
  const h = halts(t), n = h.slice(1, -2).findLast(x => x.arrSec < 85500), late = n && Math.floor((85900 - n.arrSec) / 60);
  if (!n || t === slow?.t || used.has(n.name) || late > 30 || endOf(t) + late * 60 < 87000 || held.length === 8) continue;
  used.add(n.name); held.push({ t, from: h[h.indexOf(n) - 1], late });
}
const night = day(D0).filter(t => endOf(t) > 86400 + 300 && t.stops[0].arrSec < 86000 && !held.some(x => x.t === t)), fixed = [slow, ...held].filter(Boolean);
const liveRows = (date, sec) => date === D0 || sec < 14400 ? [...fixed.map(x => ({ no: String(x.t.train), delay: x.late, sta: idOf(x.from.name), status: 2 })),
  ...night.map(t => ({ no: String(t.train), delay: 3, at: halts(t).findLast(s => s.depSec + 180 <= sec + (date === D0 ? 0 : 86400)) })).filter(r => r.at).map(({ no, delay, at }) => ({ no, delay, sta: idOf(at.name), status: 2 }))] : [];
const lateNos = [...fixed.map(x => x.t), ...night].map(t => String(t.train));

const out = [], ok = (n, pass, d) => { out.push(pass); console.log(`${pass ? 'PASS' : 'FAIL'}  ${n} — ${d}`); };
const srv = spawn(process.execPath, [path.join(ROOT, 'scripts/dev_server.mjs')], { env: { ...process.env, PORT }, stdio: 'ignore' });
process.on('exit', () => srv.kill());
for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${PORT}/robots.txt`); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
const browser = await chromium.launch({ channel: 'chrome', headless: true });

async function open(at) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, timezoneId: 'Asia/Taipei', locale: 'zh-TW' });
  const page = await ctx.newPage(), errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.addInitScript(t => {
    const R = Date; window.__off = t - R.now(); window.__setNow = x => { window.__off = x - R.now(); };
    window.Date = class extends R { constructor(...a) { a.length ? super(...a) : super(R.now() + window.__off); } static now() { return R.now() + window.__off; } };
  }, at);
  if (process.env.INDEX) await page.route(u => u.pathname === '/index.html', r => r.fulfill({ contentType: 'text/html; charset=utf-8', body: readFileSync(process.env.INDEX, 'utf8') }));
  await page.route('**/api/**', async r => {
    const u = new URL(r.request().url()), today = await page.evaluate(() => new Date(Date.now() + 288e5).toISOString()).catch(() => new Date(at + 288e5).toISOString());
    const now = today.slice(0, 10);   // 替身端點的「今天」跟著頁面時鐘走
    if (u.pathname.endsWith('/thsr-schedule')) { const d = hsrDay[u.searchParams.get('date') || now]; return r.fulfill(d ? { json: d } : { status: 404, json: {} }); }
    if (u.pathname.endsWith('/tra-daily-trains')) return r.fulfill({ json: { date: now, trains: [...new Set(day(now).map(t => String(t.train)))] } });
    if (u.pathname.endsWith('/tra-live')) return r.fulfill({ json: { at: today.slice(0, 19) + '+08:00', trains: liveRows(now, (Date.parse(today) / 1000) % 86400) } });
    return r.fulfill({ status: 503, json: {} });
  });
  await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && state.trains?.length > 100, null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  return { page, errs, close: () => ctx.close(), clock: (d, hms, ms = 3000) => page.evaluate(x => window.__setNow(x), wall(d, hms)).then(() => page.waitForTimeout(ms)) };
}
const look = page => page.evaluate(() => {
  const drawn = {};
  for (const tr of state.trains) if (!tr.loop && trainPos(tr, state.simSec)) (drawn[tr.sys] ||= []).push(String(tr.train));
  const st = (name, sys) => state.schedStations.find(s => s.name === name && s.sys === sys);
  return { sec: state.simSec, drawn, day: Object.fromEntries(state.systems.filter(s => s.mode === 'sched').map(s => [s.id, s._day])),
    taipei: schedBoardRows(st('臺北', 'tra_sched')).map(r => String(r.tr.train)), zuoying: schedBoardRows(st('左營', 'thsr_sched')).map(r => String(r.tr.train)),
    xfer: state.transferDepartures?.date, sugar: state.systems.find(s => s.id === 'tsc_sched')?.data.date,
    mrt: [...new Set((state.decoLines || []).filter(ln => ln._sys === 'mrt').map(ln => ln._ttServiceDay))] };
});
// 照資料檔，D1 這一刻該在路上的台鐵車。始發站先排出來等車的（還沒到班表第一個時刻）另外容許
const due = sec => new Set([...day(D1).filter(t => t.stops[0].arrSec <= sec && sec <= endOf(t)), ...day(D0).filter(t => sec + 86400 <= endOf(t))].map(t => String(t.train)));
const waiting = sec => new Set(day(D1).filter(t => t.stops[0].arrSec > sec && t.stops[0].arrSec < sec + 1800).map(t => String(t.train)));
const cmp = (s, plus = []) => { const e = due(s.sec), w = waiting(s.sec), g = new Set(s.drawn.tra_sched || []); return { miss: [...e].filter(x => !g.has(x)), more: [...g].filter(x => !e.has(x) && !w.has(x) && !plus.includes(x)), n: e.size }; };
const atTaipei = extra.filter(t => t.stops.some(s => s.name === '臺北' && s.stop !== false && s.depSec < 9000)).map(t => String(t.train));

try {
  const p = await open(wall(D0, '23:30:00'));
  let s = await look(p.page);
  if (atTaipei.length) ok('A 23:30 臺北看板列得出明天凌晨才開的班', atTaipei.every(x => s.taipei.includes(x)), `應有 ${atTaipei.join(',')}；看板 ${s.taipei.join(',')}`);

  // 23:59:20 起自然走過午夜；換日擋到位置量完才放行
  await p.clock(D0, '23:59:20', 6000);
  const solo = night.find(t => !nextSet.has(dense.trains.indexOf(t))) || night[0];
  const roll = await p.page.evaluate(async ({ no, fixed }) => {
    const wait = ms => new Promise(r => setTimeout(r, ms)), has = typeof rollSchedDay === 'function';
    if (has) schedRolling = true;                       // 先擋著，量完換日前的位置再放行
    const f = state.trains.find(t => t.sys === 'tra_sched' && String(t.train) === no); setFollow(f, false, true, { keepNow: true });
    const off = [...state.visible][0]; state.visible.delete(off);
    while (nowSecOfDay('Asia/Taipei') > 3600) await wait(500);
    await pollLive(); await wait(3000);
    const pos = () => new Map(state.trains.filter(t => !t.loop).map(t => [t.sys + '|' + t.train, trainPos(t, state.simSec)]).filter(x => x[1]));
    const diff = (a, b, dt) => ({ dt, gone: [...a.keys()].filter(k => !b.has(k)), jump: [...a].filter(([k]) => b.has(k)).map(([k, q]) => [k, Math.round(haversineKm(q, b.get(k)) * 1000)]).sort((x, y) => y[1] - x[1]).slice(0, 3) });
    const deco = state.decoLines, a = pos(), s0 = state.simSec, late = state.trains.filter(t => t.sys === 'tra_sched' && liveDelaySec(t) > 60 && a.has('tra_sched|' + t.train)).length;
    const waiting = new Set(state.trains.filter(t => t.sys === 'tra_sched' && a.has('tra_sched|' + t.train) && liveDelaySec(t) > (state.live.map.get(String(t.train)) || 0) * 60 + 60).map(t => String(t.train)));
    // 下一包誤點最多要等 1 分鐘：換日前就先擋住，量還沒收到的這幾秒，再量收到之後
    const poll = pollLive; pollLive = async () => {};
    if (has) { schedRolling = false; await rollSchedDay(); }
    const now = diff(a, pos(), state.simSec - s0);
    const still = b => [...waiting].map(x => [x, b.has('tra_sched|' + x) ? Math.round(haversineKm(a.get('tra_sched|' + x), b.get('tra_sched|' + x)) * 1000) : null]);
    await wait(6000);
    const g = pos(), gap = diff(a, g, state.simSec - s0), stay = still(g);
    pollLive = poll; await pollLive(); await wait(5000);
    const b = pos(), then = diff(a, b, state.simSec - s0); stay.push(...still(b));
    return { n: a.size, late, stay, now, gap, then, follow: state.followTrain && String(state.followTrain.train), drawn: !!trainPos(f, state.simSec),
      fixed: fixed.map(x => [x, a.has('tra_sched|' + x), pos().has('tra_sched|' + x)]), filter: !state.visible.has(off), deco: state.deco && state.decoLines === deco, clock: state.clockAtNow };
  }, { no: String(solo.train), fixed: slow ? [String(slow.t.train)] : [] });
  const calm = d => !d.gone.length && !d.jump.some(x => x[1] > 95 * (d.dt + 2));   // 高鐵最快 83 m/s，過去的時間照走
  ok('C1 換日那一下，畫著的車一班都沒少、位置不跳', roll.n > 3 && calm(roll.now), `${roll.n} 班（${roll.late} 班誤點） ${JSON.stringify(roll.now)}`);
  ok('C2 換日後 6 秒（還沒收到下一包誤點）與收到之後，仍然一班都沒少、不跳', roll.late > 3 && calm(roll.gap) && calm(roll.then), `${JSON.stringify(roll.gap)} → ${JSON.stringify(roll.then)}`);
  ok('C3 跟隨中的跨夜車、時鐘、篩選、捷運層原樣', roll.follow === String(solo.train) && roll.drawn && roll.filter && roll.deco && roll.clock, `跟隨 ${roll.follow}`);
  if (slow) ok('D1 誤點拖過午夜的車換日後還在', roll.fixed.every(x => x[1] && x[2]), `${slow.t.train} 晚 ${slow.late} 分，換日前後 ${roll.fixed[0].slice(1)}`);
  if (held.length) ok('D2 停在站前等官方報到的車，換日後照樣停著', roll.stay.length > 1 && roll.stay.every(x => x[1] != null && x[1] < 100), `[車次, 移動公尺]（收到下一包之前、之後） ${JSON.stringify(roll.stay)}`);
  await p.page.evaluate(() => { clearFollow(); state.visible = new Set(state.types.map(x => x.key)); });

  s = await look(p.page);
  ok('B1 四個系統都是新的一天', Object.values(s.day).length >= 3 && Object.values(s.day).every(d => d === D1), JSON.stringify(s.day));
  ok('B2 轉乘表、糖鐵也是新的一天', s.xfer === D1 && s.sugar === D1, `轉乘 ${s.xfer}、糖鐵 ${s.sugar}`);
  for (const t of [...new Set(extra.map(x => x.stops[0].depSec + 300))].filter((_, i, a) => i === 0 || i === a.length >> 1)) {
    const hms = new Date(t * 1000).toISOString().slice(11, 19);
    await p.clock(D1, hms, 6000); s = await look(p.page); const c = cmp(s, lateNos);
    ok(`B3 ${hms} 台鐵畫的車＝班表該在路上的`, c.n > 0 && !c.miss.length && !c.more.length, `應 ${c.n} 班，漏 ${c.miss.join(',') || '0'}、多 ${c.more.join(',') || '0'}`);
  }
  await p.clock(D1, '04:02:00', 5000); s = await look(p.page);
  ok('F 沒有即時資料時，北捷班表過 04:00 也換日', s.mrt.length === 1 && s.mrt[0] === D1, s.mrt.join(','));
  ok('頁面沒有例外', !p.errs.length, p.errs.slice(0, 3).join(' / ') || '0');
  await p.close();

  const q = await open(wall(D1, '00:05:00')); s = await look(q.page); const c = cmp(s, lateNos);
  const H = s.drawn.thsr_sched || [];
  ok('E1 凌晨冷開機：高鐵昨晚的跨夜班在、今晚的不在', H.includes('9001') && !H.includes('9002'), H.join(',') || '0 班');
  ok('E2 左營看板同樣只列昨晚那班', s.zuoying.includes('9001') && !s.zuoying.includes('9002'), s.zuoying.join(',') || '0 班');
  ok('E3 凌晨冷開機：台鐵＝班表該在路上的', !c.miss.length && !c.more.length, `應 ${c.n} 班，漏 ${c.miss.join(',') || '0'}、多 ${c.more.join(',') || '0'}`);
  await q.close();
} finally { await browser.close(); srv.kill(); }
console.log(`\n${out.filter(Boolean).length}/${out.length} 通過`);
process.exit(out.every(Boolean) ? 0 : 1);
