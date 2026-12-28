// BASE=http://127.0.0.1:5179 node scripts/verify_ride_enter.mjs
// 進出列車視角的過場：預載後多久看得到車窗、途中有沒有整片深色、各種中斷之後地圖有沒有還原。
//   --only=warm,frames,cold,cross,abort,opening,flat,phone,webkit   只跑其中幾項（預設全部）
//   --systems=tra,thsr,metro  --runs=5  --t=10:00           warm 的系統（還可以給 afr）、每個系統的次數、模擬時刻
//   --from=0  --case=字串  --sizes=390x844,360x740           從第幾個班次開始、只跑名稱含這個字的情境、手機尺寸
//   --shots=資料夾                                          frames 的連拍另存 JPEG
import fs from 'node:fs';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.BASE || 'http://127.0.0.1:5179');
const arg = (name, fallback) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const only = arg('only', 'warm,frames,cold,cross,abort,opening,flat,phone,webkit').split(',');
const systems = arg('systems', 'tra,thsr,metro').split(','), runs = +arg('runs', 5), clock = arg('t', '10:00'), shots = arg('shots', '');
const first = +arg('from', 0), wanted = name => name.includes(arg('case', ''));
const LIMIT = { enter: 1500, back: 1000, dark: .6, zoom: .05, angle: 1 };

const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? '通過' : '未過'}  ${name}${detail ? '  ' + detail : ''}`);
}
const mid = list => { const s = [...list].sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN; };

// ── 頁面 ──
async function open(browser, { width = 1280, height = 800, mobile = false, preload = true, basemap = 'landscape', t = clock, still = false, lang = 'zh-TW', block } = {}) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, locale: 'zh-TW', timezoneId: 'Asia/Taipei', reducedMotion: still ? 'reduce' : 'no-preference' });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 240)));
  // 素材站只允許正式網域跨來源讀取，本機由測試程式代抓。
  await page.route('https://tiles.railisland.tw/**', async route => {
    try { const a = await route.fetch({ timeout: 20000 }); await route.fulfill({ response: a, headers: { ...a.headers(), 'access-control-allow-origin': '*' } }); }
    catch { await route.abort().catch(() => {}); }
  });
  if (block) await page.route(/\/ride\/(tra|all)?\/?view\//, block);
  await page.addInitScript(({ preload }) => {
    if (top !== window) return;
    localStorage.setItem('trainmap-howto-seen', '1');
    if (!preload) Object.defineProperty(navigator, 'connection', { configurable: true, get: () => ({ saveData: true }) });
    // 每個畫格記一筆：車窗的不透明度、地圖鏡頭、外層狀態。時間以真正的點擊事件為零點。
    const log = window.__enter = { rows: [], t0: 0, recs: [] };
    addEventListener('click', e => { if (e.target.closest?.('.en1-board,#en1Back')) { log.t0 = performance.now(); log.rows.length = 0; } }, true);
    const speed = f => { try { return f.contentWindow.ride.state.v; } catch { return null; } };
    const tick = () => {
      requestAnimationFrame(tick);
      if (!log.t0 || typeof M === 'undefined' || !M.raw) return;
      const ov = document.getElementById('en1Ride'), f = ov?.querySelector('iframe'), on = !!ov && /\b(on|off)\b/.test(ov.className);
      const c = M.raw.getCenter();
      log.rows.push({ t: performance.now() - log.t0, o: f && on ? +getComputedStyle(f).opacity : 0, on, cls: ov?.className || '', fly: !!window.RideFlight?.active,
        cam: [c.lng, c.lat, M.raw.getZoom(), M.raw.getPitch(), M.raw.getBearing()], veil: ov ? +getComputedStyle(ov.querySelector('.veil')).opacity : 0, v: speed(f) });
      if (log.rows.length > 4000) log.rows.shift();
    };
    requestAnimationFrame(tick);
    const wrap = setInterval(() => {
      if (!window.RideFlight) return;
      clearInterval(wrap);
      const start = RideFlight.start;
      RideFlight.start = (rec, x) => { log.recs = [rec]; return start(rec, x); };   // 只留這一趟：紀錄指著車窗頁，全存起來每一頁都放不掉
    }, 30);
  }, { preload });
  await page.goto(`${base.origin}/?g=all&opening=0&lang=${lang}&landscape=new&map=${basemap}${t === 'live' ? '' : '&t=' + t}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.S21Rail && window.RideTransport && window.railIslandPhysical?.protectTracks &&
    state.trains?.some(t => t.sys === 'tra_sched') && state.trains?.some(t => t.sys === 'thsr_sched'), null, { timeout: 90000 });
  await sleep(1000);
  return { context, page, errors, mobile };
}
async function settle(page, ms = 40000) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (await page.evaluate(() => { const a = window.railIslandLandscapeWeb; return !!a?.revealed && a.api?.()?.pending?.() === 0 && !M.raw.isMoving(); }) && (await camera(page)).off < 25) return true;
    await sleep(200);
  }
  return false;
}
// 換到第 i 個班次；沒有列車視角的班次跳過。standing：只挑正停在地面車站、還要停一陣子的車。
async function follow(page, system, i, { zoom = 14, standing = false, moving = false } = {}) {
  for (let step = 0; step < 14; step++) {
    const label = await page.evaluate(([system, i, step, zoom, standing, moving]) => {
      const now = state.simSec;
      let name = null;
      if (system === 'metro') {
        const lines = (state.decoLines || state.lines || []).filter(ln => ln._tt), ln = lines[(i * 3 + step) % lines.length];
        // 同下面台鐵、高鐵的條件：接下來 40 秒都在走。停站時鏡頭本來就不動，抽到會誤判成停頓
        const at = (tr, t) => freqTrainInfoAt(ln, tr, t).pos, far = (a, b) => a && b ? Math.hypot((a.lon - b.lon) * 101000, (a.lat - b.lat) * 110540) : 0;
        const going = tr => { for (let t = now - 5; t < now + 40; t += 3) if (far(at(tr, t), at(tr, t + 3)) < 3) return false; return true; };
        const list = ln._tt.filter(tr => tr[1] < now - 200 && tr.at(-1) > now + 480 && (!moving || going(tr))), tr = list[(i * 7 + 2) % Math.max(1, list.length)];
        if (tr) { setFreqFollow({ ln, tr }); name = ln.name || ln.id; }
      } else {
        const sys = system + '_sched';
        const under = /^(南港|松山|[臺台]北|萬華|板橋|左營|內惟|美術館|鼓山|三塊厝|高雄|民族|科工館|正義)/;
        const list = state.trains.filter(t => t.sys === sys && !t.stops._prevNight && t.stops[0].depSec < now - 600 && t.stops.at(-1).arrSec > now + 900 &&
          (!standing || t.stops.some(s => s.stop !== false && s.arrSec < now - 15 && s.depSec > now + 60 && !under.test(s.name))) &&
          // 要看鏡頭有沒有跟著車動，就不能挑到正停在站上或馬上要停的車
          (!moving || !t.stops.some(s => s.depSec > s.arrSec && s.arrSec < now + 40 && s.depSec > now - 5)));
        const tr = list[Math.floor((i + .4) * list.length / 6 + step) % list.length];
        if (tr) { setFollow(tr, false, false, { keepNow: true }); name = tr.train + ' 次'; }
      }
      if (name) M.setView(M.getCenter(), zoom, { animate: false });
      return name;
    }, [system, i, step, zoom, standing, moving]);
    if (!label) continue;
    try { await page.waitForFunction(() => document.querySelector('.en1-board:not([hidden])')?.offsetWidth, null, { timeout: 4000 }); return label; } catch {}
  }
  throw Error(system + ' 找不到能開列車視角的班次');
}
const preloaded = (page, timeout = 40000) => page.waitForFunction(() => {
  const w = document.querySelector('#en1Ride.pre iframe')?.contentWindow;
  return !!w?.ride?.state && w.core90?.playing === false && !w.core90.changing;
}, null, { timeout }).then(() => true, () => false);
const camera = page => page.evaluate(() => ({ zoom: M.raw.getZoom(), pitch: M.raw.getPitch(), bearing: M.raw.getBearing(), fov: M.raw.getVerticalFieldOfView(),
  maxPitch: M.raw.getMaxPitch(), clamped: M.raw.getCenterClampedToGround(), lock: !!state.followLock, train: state.followTrain?.train || state.freqFollow?.ln?.id || null,
  // 鏡頭中心離跟著的車多遠：停站時中心不會動，要跟車子的位置比
  off: (() => { const f = state.freqFollow, p = state.followTrain ? trainPos(state.followTrain, state.simSec) : f?.tr ? freqTrainInfoAt(f.ln, f.tr, state.simSec)?.pos : null, c = M.raw.getCenter(); return p ? Math.hypot((p.lon - c.lng) * 101000, (p.lat - c.lat) * 110600) : 0; })(),
  transition: !!state._transition, fly: !!window.RideFlight?.active, overlay: document.getElementById('en1Ride')?.className || '', chrome: /\ben1-(fly|wait)\b/.test(document.body.className) }));
// 車窗目前畫出來的雲、雨、霧、夜色。進場前就要跟著沿線天氣，不能等車窗出現後才變天。
const sky = page => page.evaluate(() => { const l = document.querySelector('#en1Ride iframe')?.contentWindow.RideEnv?.look; return l ? [l.cloud, l.rain, l.fog, l.N] : null; });
const press = async ({ page, mobile }, selector) => mobile ? page.tap(selector) : page.click(selector);
const board = '.en1-board:not([hidden])';
const rows = page => page.evaluate(() => __enter.rows);
const shown = (page, timeout = 32000) => page.waitForFunction(() => { const r = __enter.rows.at(-1); return r && r.o >= .95; }, null, { timeout, polling: 50 }).then(() => true, () => false);
const home = (page, timeout = 4000) => page.waitForFunction(() => { const o = document.getElementById('en1Ride').className; return !window.RideFlight?.active && !/\b(on|off)\b/.test(o); }, null, { timeout, polling: 30 }).then(() => true, () => false);

async function leave(x) {
  if (await x.page.evaluate(() => /\bshow\b/.test(document.getElementById('en1Ride')?.className || ''))) await press(x, '#en1Back');
  else if (await x.page.evaluate(() => /\bon\b/.test(document.getElementById('en1Ride')?.className || ''))) await press(x, '#en1Cancel');
  const ok = await home(x.page); await sleep(100);
  return ok;
}
const why = page => page.evaluate(() => { const r = __enter.recs.at(-1); return r?.onReadyErr ? '原因：' + r.onReadyErr : ''; });
function restored(a, b, { sameTrain = true } = {}) {
  const turn = Math.abs(((a.bearing - b.bearing) % 360 + 540) % 360 - 180), bad = [];
  if (Math.abs(a.zoom - b.zoom) > LIMIT.zoom) bad.push(`縮放 ${a.zoom.toFixed(3)}→${b.zoom.toFixed(3)}`);
  if (Math.abs(a.pitch - b.pitch) > LIMIT.angle) bad.push(`傾角 ${a.pitch.toFixed(1)}→${b.pitch.toFixed(1)}`);
  if (turn > LIMIT.angle) bad.push(`方位 ${a.bearing.toFixed(1)}→${b.bearing.toFixed(1)}`);
  for (const k of ['fov', 'maxPitch']) if (Math.abs(a[k] - b[k]) > .01) bad.push(`${k} ${a[k]}→${b[k]}`);
  if (b.lock && Math.abs(a.off - b.off) > 60) bad.push(`鏡頭離列車 ${Math.round(a.off)}→${Math.round(b.off)} 公尺`);
  for (const k of ['clamped', 'lock', ...(sameTrain ? ['train'] : [])]) if (a[k] !== b[k]) bad.push(`${k} ${a[k]}→${b[k]}`);
  if (b.transition || b.fly || b.chrome || /\b(on|off)\b/.test(b.overlay)) bad.push('過場狀態沒有清掉 ' + JSON.stringify(b));
  return bad;
}

// ── 連拍與深色判定 ──
async function filming(page) {
  const cdp = await page.context().newCDPSession(page), frames = [];
  cdp.on('Page.screencastFrame', f => { frames.push({ at: f.metadata.timestamp * 1000, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 72, everyNthFrame: 1, maxWidth: 1280, maxHeight: 1280 });
  return async (from, span) => { // 每 100 ms 取當時畫面上的那一張
    await cdp.send('Page.stopScreencast'); await cdp.detach();
    const out = [];
    for (let t = 0; t <= span; t += 100) { const f = frames.filter(f => f.at <= from + t).at(-1); if (f) out.push({ t, data: f.data }); }
    return out;
  };
}
// 同一種深色佔畫面的比例：先找最多的深色，再數跟它差不多的像素。
const darkness = (page, list) => page.evaluate(async list => {
  const c = new OffscreenCanvas(64, 40), g = c.getContext('2d', { willReadFrequently: true }), out = [];
  for (const data of list) {
    const image = await createImageBitmap(new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'image/jpeg' }));
    g.drawImage(image, 0, 0, 64, 40);
    const px = g.getImageData(0, 0, 64, 40).data, bins = new Map(), dark = [];
    for (let i = 0; i < px.length; i += 4) {
      const p = [px[i], px[i + 1], px[i + 2]];
      if (Math.max(...p) > 90) continue;
      dark.push(p);
      const k = p.map(v => v >> 4).join(); (bins.get(k) || bins.set(k, []).get(k)).push(p);
    }
    const top = [...bins.values()].sort((a, b) => b.length - a.length)[0];
    if (!top) { out.push(0); continue; }
    const mean = [0, 1, 2].map(i => top.reduce((s, p) => s + p[i], 0) / top.length);
    out.push(dark.filter(p => p.every((v, i) => Math.abs(v - mean[i]) <= 14)).length / (px.length / 4));
  }
  return out;
}, list);
const solid = page => page.evaluate(async () => {
  const c = new OffscreenCanvas(640, 400), g = c.getContext('2d'); g.fillStyle = '#0d1b28'; g.fillRect(0, 0, 640, 400); g.fillStyle = '#fff'; g.fillRect(260, 180, 120, 30);
  const b = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: .8 })).arrayBuffer()); let s = ''; for (const v of b) s += String.fromCharCode(v); return btoa(s);
});
function save(name, list) {
  if (!shots) return;
  const dir = `${shots}/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (const f of list) fs.writeFileSync(`${dir}/${f.kind}-${String(f.t / 100).padStart(3, '0')}.jpg`, Buffer.from(f.data, 'base64'));
}
// 車窗蓋住以前，地圖鏡頭要一直在動：回傳沒有動靜的最長一段。
function stillest(list) {
  let gap = 0, last = null;
  for (const r of list) {
    if (r.o >= .95) break;
    if (!last) { last = r; continue; }
    if (r.cam.some((v, i) => Math.abs(v - last.cam[i]) > (i < 2 ? 1e-8 : 1e-5))) { gap = Math.max(gap, r.t - last.t); last = r; }
  }
  return gap;
}

const chrome = () => chromium.launch({ channel: 'chrome', headless: true });
const quit = b => Promise.race([b?.close(), sleep(10000)]); // 瀏覽器順便帶起的更新程式會佔住輸出，close() 可能等不到
let browser = null;
const use = async options => { browser ||= await chrome(); return open(browser, options); };

if (only.includes('warm')) {
  const x = await use(), { page } = x;
  for (const system of systems) {
    const enter = [], back = [], bad = [], skies = [], dials = [];
    for (let i = first; i < first + runs; i++) {
      const label = await follow(page, system, i);
      await settle(page);
      const ready = await preloaded(page);
      await sleep(1500);
      const before = await camera(page), sky0 = await sky(page);
      await press(x, board);
      const seen = await shown(page), list = await rows(page);
      const at = list.find(r => r.o >= .95)?.t ?? Infinity, rec = await page.evaluate(() => { const r = __enter.recs.at(-1); return r && { warm: r.warm, seat: Math.round(r.tSeat), start: Math.round(r.tShown), snap: r.snap0?.how }; });
      await sleep(900);
      const sky1 = await sky(page);
      skies.push(sky0 && sky1 ? Math.max(...sky0.map((v, i) => Math.abs(v - sky1[i]))) : Infinity);
      const over = await leave(x);
      const out = await rows(page), after = await camera(page);
      const dial = out.filter(r => r.o > .05 && r.v != null).map(r => r.v); // 車窗還看得到的時候，時速表上的數字
      dials.push(dial.length ? Math.max(...dial.slice(1).map((v, n) => Math.abs(v - dial[n]))) : Infinity);
      const gone = out.find(r => r.o < .05)?.t ?? Infinity, done = out.find(r => !r.fly && !r.on)?.t ?? Infinity;
      enter.push(at); back.push(done);
      const diff = restored(before, after);
      if (!ready || !seen || !over || !rec?.warm || diff.length) bad.push(`${label}：${[!ready && '沒預載好', !seen && '沒看到車窗', !seen && await why(page), !over && '沒回到地圖', !rec?.warm && '沒用到預載', ...diff].filter(Boolean).join('、')}`);
      // 超過上限時看得出卡在哪一段：貼圖上傳、著色程式編譯都會讓某一格特別長
      const jam = list.reduce((a, r, n) => n && r.t <= at && r.t - list[n - 1].t > a.ms ? { ms: r.t - list[n - 1].t, t: r.t } : a, { ms: 0, t: 0 });
      console.log(`      ${system} ${label}  進 ${Math.round(at)} ms（對位 ${rec?.seat}、開始溶接 ${rec?.start}、${rec?.snap || '-'}；最長一格 ${Math.round(jam.ms)} ms 在第 ${Math.round(jam.t)} ms）  回：車窗淡完 ${Math.round(gone)}、鏡頭到位 ${Math.round(done)} ms`);
    }
    check(`${system} 預載後點下到車窗不透明 ≤${LIMIT.enter} ms`, enter.length >= runs && Math.max(...enter) <= LIMIT.enter, `中位數 ${Math.round(mid(enter))}、最大 ${Math.round(Math.max(...enter))} ms（${enter.length} 次）`);
    check(`${system} 回地圖含拉回 ≤${LIMIT.back} ms`, Math.max(...back) <= LIMIT.back, `中位數 ${Math.round(mid(back))}、最大 ${Math.round(Math.max(...back))} ms`);
    check(`${system} 回地圖後鏡頭與跟車狀態還原`, !bad.length, bad.join('；'));
    check(`${system} 回地圖淡出途中時速不跳`, Math.max(...dials) < 4, `相鄰兩格最多差 ${Math.max(...dials).toFixed(1)} km/h`);
    check(`${system} 車窗出現後天色不再變`, Math.max(...skies) < .05, `雲雨霧夜最大差 ${Math.max(...skies).toFixed(2)}`);
  }
  check('預載流程沒有頁面錯誤', !x.errors.length, x.errors.slice(0, 3).join(' | '));
  await x.context.close();
}

if (only.includes('frames')) {
  const scenes = [['tra', '台鐵白天地面站', '10:00', 0, { standing: true }], ['tra', '台鐵夜間', '19:40', 1], ['thsr', '高鐵白天', '10:00', 1], ['metro', '捷運白天', '10:00', 1]];
  for (const [system, name, t, i, options] of scenes) {
    if (!systems.includes(system) || !wanted(name)) continue;
    const x = await use({ t }), { page } = x;
    const label = await follow(page, system, i, options);
    await settle(page); await preloaded(page); await sleep(4000); // 等背景的對位與車站貼圖上傳做完；一備好就按的情況由 warm 計時
    let cut = await filming(page);
    await sleep(250); await press(x, board);
    const seen = await shown(page), delta = await page.evaluate(() => performance.timeOrigin + __enter.t0);
    await sleep(500);
    const list = (await cut(delta - 100, 100 + Math.max(0, (await rows(page)).find(r => r.o >= .95)?.t || 0) + 400)).map(f => ({ ...f, kind: 'in' }));
    await sleep(700);
    cut = await filming(page); await sleep(250); await leave(x); await sleep(350);
    const back = (await cut(await page.evaluate(() => performance.timeOrigin + __enter.t0) - 100, 1400)).map(f => ({ ...f, kind: 'out' }));
    const all = [...list, ...back], share = await darkness(page, all.map(f => f.data)), [control] = await darkness(page, [await solid(page)]);
    const worst = share.reduce((a, v, i) => v > a.v ? { v, i } : a, { v: 0, i: 0 });
    save(name, all);
    check(`${name}（${label}）每 100 ms 一張都不是整片深色`, seen && control > LIMIT.dark && worst.v < LIMIT.dark,
      `${all.length} 張，最深一張 ${(worst.v * 100).toFixed(0)}%（${all[worst.i]?.kind === 'out' ? '回程' : '進場'} ${(all[worst.i]?.t - 100) / 1000}s）；對照的純色等待畫面 ${(control * 100).toFixed(0)}%`);
    if (x.errors.length) check(`${name} 沒有頁面錯誤`, false, x.errors.slice(0, 3).join(' | '));
    await x.context.close();
  }
}

if (only.includes('cold')) {
  const x = await use({ preload: false }), { page } = x;
  for (const system of systems) {
    const label = await follow(page, system, 2, { moving: true });
    await settle(page);
    const none = !(await page.$('#en1Ride iframe')), before = await camera(page), cut = await filming(page);
    await press(x, board);
    const seen = await shown(page), list = await rows(page), at = list.find(r => r.o >= .95)?.t ?? Infinity;
    const all = await cut(await page.evaluate(() => performance.timeOrigin + __enter.t0), Math.min(at, 20000)), share = await darkness(page, all.map(f => f.data));
    const gap = stillest(list), veil = Math.max(...list.filter(r => r.o < .95).map(r => r.veil));
    check(`${system} 沒預載時等待期間是會動的地圖（${label}）`, none && seen && gap < 700 && veil === 0 && Math.max(...share) < LIMIT.dark,
      `總時間 ${Math.round(at)} ms，鏡頭最長停頓 ${Math.round(gap)} ms，最深一張 ${(Math.max(...share) * 100).toFixed(0)}%`);
    await sleep(600); await leave(x);
    const diff = restored(before, await camera(page));
    check(`${system} 沒預載時回地圖還原`, !diff.length, diff.join('、'));
    await page.evaluate(() => clearFollow?.()); await sleep(400);
  }
  check('沒預載流程沒有頁面錯誤', !x.errors.length, x.errors.slice(0, 3).join(' | '));
  await x.context.close();
}

if (only.includes('cross')) { // 跟車途中跨站，預載的車窗要跟上，按下去才不會多等
  const x = await use(), { page } = x;
  for (const system of systems) {
    const label = await follow(page, system, 3);
    await settle(page); await preloaded(page); await sleep(2500);
    const leg = () => page.evaluate(() => document.querySelector('#en1Ride iframe')?.contentWindow?.core90?.leg);
    const was = await leg();
    const next = await page.evaluate(() => { // 快轉到下一站開出後 25 秒
      const f = state.freqFollow, now = state.simSec, list = f ? f.tr : state.followTrain.stops.map(s => s.depSec);
      const to = list.find(v => v > now + 5) + 25; setSimSec(to); return to - now;
    });
    const t0 = Date.now();
    let at = null; while (Date.now() - t0 < 25000) { if (await leg() !== was && await preloaded(page, 200)) { at = Date.now() - t0; break; } await sleep(100); }
    await sleep(300);
    await press(x, board); await shown(page);
    const ms = (await rows(page)).find(r => r.o >= .95)?.t ?? Infinity;
    check(`${system} 跨站後預載的車窗跟上（${label}）`, at != null && ms <= LIMIT.enter, `快轉 ${Math.round(next)} 秒，背景 ${at ?? '逾時'} ms 對好，按下後 ${Math.round(ms)} ms 看到車窗`);
    await sleep(500); await leave(x);
  }
  await x.context.close();
}

if (only.includes('abort')) {
  const x = await use({ preload: false }), { page } = x;
  const cases = {
    '按取消': async () => { await press(x, '#en1Cancel'); },
    '按 Esc': async () => { await page.keyboard.press('Escape'); },
    '飛到一半換車': async () => { await page.evaluate(() => { const now = state.simSec, me = state.followTrain; setFollow(state.trains.find(t => t !== me && t.sys === 'tra_sched' && !t.stops._prevNight && t.stops[0].depSec < now - 900 && t.stops.at(-1).arrSec > now + 900), false, false, { keepNow: true }); }); },
  };
  let i = 0;
  for (const [name, act] of Object.entries(cases)) for (const wait of [250, 1500]) {
    if (!wanted(name)) continue;
    await follow(page, 'tra', i++ % 6); await settle(page, 8000);
    const before = await camera(page);
    await press(x, board); await sleep(wait); await act();
    const ok = await home(page); await sleep(300);
    const diff = restored(before, await camera(page), { sameTrain: name !== '飛到一半換車' });
    check(`${name}（按下 ${wait} ms 後）回到跟車畫面`, ok && !diff.length, [!ok && '沒有收乾淨', ...diff].filter(Boolean).join('、'));
    await page.evaluate(() => clearFollow?.()); await sleep(500);
  }
  if (wanted('改大小')) { // 視窗大小改變：飛行途中改，車窗照常出現，回來後鏡頭還原而且地圖填滿新的框
    await follow(page, 'tra', 4); await settle(page, 8000);
    const before = await camera(page);
    await press(x, board); await sleep(450); await page.setViewportSize({ width: 1024, height: 700 }); await sleep(250);
    const pill = await page.evaluate(() => { const a = document.getElementById('en1Pill').getBoundingClientRect(), b = M.raw.getContainer().getBoundingClientRect(); return a.left >= 0 && a.right <= innerWidth && Math.abs(a.left + a.right - b.left - b.right) < 8; });
    const seen = await shown(page), fit = await page.evaluate(() => { const r = document.querySelector('#en1Ride iframe').getBoundingClientRect(); return r.width === innerWidth && r.height === innerHeight; });
    await sleep(500); await leave(x); await sleep(300);
    const size = await page.evaluate(() => { const c = M.raw.getCanvas().getBoundingClientRect(), b = M.raw.getContainer().getBoundingClientRect(); return Math.abs(c.width - b.width) < 2 && Math.abs(c.height - b.height) < 2; });
    const diff = restored(before, await camera(page));
    check('飛到一半視窗改大小', seen && fit && size && pill && !diff.length, [!pill && '膠囊沒有跟著置中', !seen && '沒看到車窗', !fit && '車窗沒填滿', !size && '地圖沒填滿', ...diff].filter(Boolean).join('、'));
    await page.setViewportSize({ width: 1280, height: 800 });
  }
  if (wanted('換一班')) { // 在車窗裡隨機換一班：中間回到地圖飛去新的車，最後回地圖還是原本的鏡頭
    await page.evaluate(() => clearFollow?.()); await follow(page, 'tra', 2); await settle(page, 8000);
    const before = await camera(page);
    await press(x, board); await shown(page); await sleep(900);
    await page.evaluate(() => { __enter.rows.length = 0; }); await page.click('#rxShuffle');
    const left = await page.waitForFunction(() => __enter.rows.some(r => r.o < .05), null, { timeout: 5000 }).then(() => true, () => false);
    const seen = left && await shown(page), veil = Math.max(...(await rows(page)).map(r => r.veil));
    await sleep(900); await leave(x); await sleep(300);
    const after = await camera(page), diff = restored(before, after, { sameTrain: false });
    check('車窗裡隨機換一班車', seen && veil === 0 && !diff.length, `${before.train}→${after.train} ${[!seen && '沒看到下一班的車窗', veil && '出現置中等待卡', ...diff].filter(Boolean).join('、')}`);
  }
  if (wanted('滾輪')) { // 拉回途中就動手：鏡頭立刻交還
    await page.evaluate(() => clearFollow?.()); await follow(page, 'tra', 5); await settle(page, 8000);
    const before = await camera(page);
    await press(x, board); await shown(page); await sleep(500); await press(x, '#en1Back'); await sleep(380);
    const box = await page.evaluate(() => { const b = M.raw.getContainer().getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height * .55]; });
    await page.mouse.move(...box); await page.mouse.wheel(0, -300); await sleep(900);
    const after = await camera(page);
    check('拉回途中滾輪可以直接縮放', !after.fly && after.zoom > before.zoom + .1, `縮放 ${before.zoom.toFixed(2)}→${after.zoom.toFixed(2)}`);
  }
  check('中斷流程沒有頁面錯誤', !x.errors.length, x.errors.slice(0, 3).join(' | '));
  await x.context.close();
  for (const [name, block] of [['回 404', r => r.fulfill({ status: 404, contentType: 'text/plain', body: 'Not found' })], ['連不上', r => r.abort()]]) {
    if (!wanted(name)) continue;
    const y = await use({ preload: false, block });
    await follow(y.page, 'tra', 0); await settle(y.page, 8000);
    const before = await camera(y.page);
    await press(y, board); await sleep(300);
    const t0 = Date.now(), ok = await home(y.page, 34000), ms = Date.now() - t0; await sleep(300);
    const diff = restored(before, await camera(y.page)), again = await y.page.evaluate(() => !!document.querySelector('.en1-board:not([hidden])'));
    check(`車窗${name}時回到跟車畫面`, ok && again && !diff.length, `${ms + 300} ms ${diff.join('、')}`);
    await y.context.close();
  }
}

if (only.includes('opening')) { // 推薦路線上車後念一句介紹：念得完、不跟站名廣播疊在一起；中途被打斷就停；抓不到錄音照常乘車
  const rate = 8000, sec = 3, wav = Buffer.alloc(44 + rate * sec * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(rate * sec * 2, 40);
  for (let i = 0; i < rate * sec; i++) wav.writeInt16LE(Math.round(16000 * Math.sin(i * 2 * Math.PI * 440 / rate)), 44 + i * 2);
  const sound = r => r.fulfill({ contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: wav });
  const x = await use({ preload: false }), { page } = x, asked = [];
  let reply = sound;
  await page.route('https://tiles.railisland.tw/rail-follow/ride/**', r => { asked.push(r.request().url().split('/rail-follow/ride/')[1]); return reply(r); });
  await page.evaluate(() => { // 量語音聲道真正送出去的聲音：開場白是上面那段 440 Hz 測試音，用音高認，跟同一聲道的站名播報分開
    const log = window.__voice = []; let bus = null, meter, wave, level = 0;
    const tone = () => { let a = 0, b = 0; const w = 2 * Math.PI * 440 / bus.context.sampleRate; wave.forEach((v, i) => { a += v * Math.cos(w * i); b += v * Math.sin(w * i); }); const tone = 2 * Math.hypot(a, b) / wave.length, all = wave.reduce((s, v) => s + v * v, 0) / wave.length;
      if (tone * tone / 2 > all * .97 && tone > .1) level ||= tone; return level && tone > level * .6; }; // 夠純的第一格當基準；站名人聲也帶一點 440 Hz，到不了六成
    setInterval(() => {
      const s = RideTransport.snapshot(), f = s?.frame; if (!f?.__voice) return;
      if (f.__voice !== bus) { bus = f.__voice; meter = bus.context.createAnalyser(); meter.fftSize = 1024; wave = new Float32Array(meter.fftSize); bus.connect(meter); }
      meter.getFloatTimeDomainData(wave);
      log.push({ t: performance.now(), ready: s.ready, loud: s.ready && tone(), /* 車窗就緒前不會開口；剛下車又上同一班時，這裡還留著上一段的波形 */ speaking: RideExplore.speaking(), station: !!f.contentWindow.ride?.voice?.active, line: !!f.contentWindow.ride?.voice?.departing });
    }, 20);
  });
  const pick = async key => { asked.length = 0; await page.evaluate(() => { __voice.length = 0; RideExplore.open('guide'); }); await page.click(`[data-route="${key}"]`); };
  const until = (test, timeout = 45000) => page.waitForFunction(test, null, { timeout, polling: 30 }).then(() => true, () => false);
  const loud = () => until(() => __voice.some(v => v.loud)), quiet = () => until(() => __voice.some(v => v.ready) && !RideExplore.speaking());
  for (const key of ['tra-taitung-b', 'thsr-main-a', 'mrt-BR-b']) {
    if (!wanted(key)) continue;
    await pick(key); const heard = await loud(), over = heard && await quiet(); await sleep(400);
    const v = await page.evaluate(() => { const on = __voice.filter(v => v.loud); return { wait: on[0]?.t - __voice.findLast(v => v.t < on[0]?.t && (v.station || !v.ready))?.t, long: on.at(-1)?.t - on[0]?.t, both: on.filter(v => v.station).length, still: __voice.at(-1).loud }; });
    check(`開場白 ${key}`, heard && over && asked.join() === `zh_pulcherrima/${key}.m4a` && v.wait < 2500 && Math.abs(v.long - sec * 1000) < 300 && v.both < 4 && !v.still, `上車（或站名念完）${Math.round(v.wait)} ms 後開口，念了 ${Math.round(v.long)}／${sec * 1000} ms${v.both < 4 ? '' : `，跟站名廣播疊在一起 ${v.both} 格`}`);
    await leave(x); await sleep(500);
  }
  const cab = () => page.frames().find(f => /\/ride\/(tra\/|all\/)?view\//.test(f.url()));
  for (const [name, act] of [['關掉有聲', () => cab().getByRole('button', { name: '有聲' }).first().click()], ['暫停', () => page.keyboard.press('Space')], ['兩倍速', () => page.keyboard.press('2')], ['下車', () => page.click('#en1Back')], ['換一條', () => page.evaluate(() => document.querySelector('#rxShuffle').click())]]) {
    if (!wanted(name)) continue;
    await pick('mrt-BR-b'); const heard = await loud(); await sleep(700);
    const at = await page.evaluate(() => performance.now()); await act(); await sleep(1200);
    const [late, held] = await page.evaluate(at => [(__voice.filter(v => v.loud).at(-1)?.t ?? 0) - at, RideExplore.speaking() && !__voice.at(-1).station && !__voice.at(-1).line], at); // 接著要念站名的不算
    check(`開場白念到一半${name}`, heard && late < 800 && !held, heard ? `${Math.max(0, Math.round(late))} ms 內停` : '沒開口');
    if (name === '關掉有聲') await act(); // 再上同一班車會沿用這個車窗，聲音要開回來
    await until(() => { const s = RideTransport.snapshot(); return !s || s.ready; }); await leave(x); await sleep(500);
  }
  for (const [name, answer, limit] of [['抓不到錄音', r => r.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' }, body: '' }), 1000], ['錄音太慢', async r => { await sleep(20000); await sound(r).catch(() => {}); }, 9000]]) {
    if (!wanted(name)) continue;
    reply = answer; await pick('mrt-BR-b'); const over = await quiet();
    const v = await page.evaluate(late => ({ ms: performance.now() - (late ? __voice.find(v => v.ready) : __voice.findLast(v => v.station || v.line || !v.ready) ?? __voice[0])?.t, loud: __voice.some(v => v.loud), playing: RideTransport.snapshot()?.playing }), name === '錄音太慢');
    check(`開場白${name}照常乘車`, over && !v.loud && v.playing && v.ms < limit, `上車${name === '錄音太慢' ? '' : '（或站名念完）'} ${Math.round(v.ms)} ms 後不再等`);
    await leave(x); await sleep(500);
  }
  check('開場白沒有頁面錯誤', !x.errors.length, x.errors.slice(0, 3).join(' | '));
  await x.context.close();
}

if (only.includes('flat')) { // 一般底圖、開了減少動態的裝置都不飛鏡頭，但同樣不能先黑一片
  for (const [name, options] of [['一般底圖', { basemap: 'map' }], ['減少動態', { still: true }]]) {
    if (!wanted(name)) continue;
    const x = await use({ preload: false, ...options }), { page } = x;
    const label = await follow(page, 'tra', 1);
    if (options.still) await settle(page); else await sleep(1500);
    const kind = await page.evaluate(() => state.basemap);
    const before = await camera(page), cut = await filming(page);
    await press(x, board);
    const seen = await shown(page), list = await rows(page), at = list.find(r => r.o >= .95)?.t ?? Infinity, flew = list.some(r => r.fly);
    const all = await cut(await page.evaluate(() => performance.timeOrigin + __enter.t0), Math.min(at, 20000)), share = await darkness(page, all.map(f => f.data));
    await sleep(500); await leave(x);
    const diff = restored(before, await camera(page));
    check(`${name}短淡入（${label}）`, seen && !flew && kind === (options.basemap || 'landscape') && Math.max(...share) < LIMIT.dark && !diff.length, `${Math.round(at)} ms，最深一張 ${(Math.max(...share) * 100).toFixed(0)}% ${flew ? '鏡頭不該飛' : ''}${diff.join('、')}（底圖 ${kind}）`);
    await x.context.close();
  }
}

if (only.includes('phone')) {
  const sizes = arg('sizes', '390x844,360x740,375x812,414x896,768x1024').split(',').map(v => v.split('x').map(Number));
  const x = await use({ width: sizes[0][0], height: sizes[0][1], mobile: true }), { page } = x;
  for (const [n, [width, height]] of sizes.entries()) for (const system of n ? systems.slice(0, 1) : systems) {
    await page.setViewportSize({ width, height });
    const label = await follow(page, system, first + 1 + n); await settle(page);
    const before = await camera(page), quiet = !(await page.$('#en1Ride iframe'));
    await press(x, board);
    const pill = await page.waitForSelector('#en1Pill', { state: 'visible', timeout: 2500 }).then(async e => { const r = await e.boundingBox(); return r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.height <= 76; }, () => false);
    const seen = await shown(page), at = (await rows(page)).find(r => r.o >= .95)?.t ?? Infinity;
    await sleep(900);
    const backs = await page.evaluate(() => [...document.querySelectorAll('#en1Back')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.left >= 0 && r.right <= innerWidth && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#en1Back'); }).length);
    const reason = seen ? '' : await why(page), over = await leave(x), diff = restored(before, await camera(page));
    check(`手機 ${width}×${height} ${system}（${label}）`, quiet && pill && seen && over && backs === 1 && !diff.length,
      `${Math.round(at)} ms ${[!quiet && '手機不該預載', !pill && '膠囊沒出現、超出畫面或擠成一團', !seen && '沒看到車窗', reason, backs !== 1 && `點得到的回地圖 ${backs} 顆`, ...diff].filter(Boolean).join('、')}`);
    await page.evaluate(() => clearFollow?.()); await sleep(500);
  }
  check('手機沒有頁面錯誤', !x.errors.length, x.errors.slice(0, 3).join(' | '));
  await x.context.close();
}
await quit(browser);

if (only.includes('webkit')) {
  let kit = null;
  try { kit = await webkit.launch({ headless: true }); } catch (e) { check('WebKit 起得來', false, String(e).split('\n')[0]); }
  if (kit) for (const [name, options] of [['WebKit 桌機', {}], ['WebKit 手機', { width: 390, height: 844, mobile: true }]]) {
    if (!wanted(name)) continue;
    const x = await open(kit, options), { page } = x, label = await follow(page, 'tra', first + 1);
    await settle(page);
    const ready = options.mobile ? null : await preloaded(page); await sleep(1500);
    const before = await camera(page); await press(x, board);
    const seen = await shown(page), at = (await rows(page)).find(r => r.o >= .95)?.t ?? Infinity, reason = seen ? '' : await why(page);
    await sleep(900);
    const speaker = await page.evaluate(() => { const c = document.querySelector('#en1Ride iframe')?.__bus?.context; return c ? c.state : '沒有接上'; }); // 乘車中回報的是真正的狀態
    const over = await leave(x), diff = restored(before, await camera(page));
    check(`${name}進出（${label}）`, seen && over && speaker === 'running' && !diff.length && !x.errors.length,
      `${ready == null ? '沒預載' : ready ? '已預載' : '預載沒完成'}，${Math.round(at)} ms，喇叭 ${speaker} ${reason} ${diff.join('、')} ${x.errors.slice(0, 3).join(' | ')}`);
    await x.context.close();
  }
  await quit(kit);
}

const failed = results.filter(r => !r.ok);
console.log(`\n${results.length - failed.length}／${results.length} 通過${failed.length ? '，未過：' + failed.map(r => r.name).join('；') : ''}`);
process.exit(failed.length ? 1 : 0);
