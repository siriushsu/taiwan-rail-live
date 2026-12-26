#!/usr/bin/env node
// 地圖跟車的真車聲音（ride/map-sound.js 與 index.html 的 trainSnd*）驗收：把 index.html 車聲那一整段原文搬到一張沒有地圖的空頁，
// 班次與時鐘自己給，喇叭前面分三路量：原本的循環、台鐵自錄、真車聲。不開主站、不開 3D，約一分半。
// 用法：node scripts/verify_map_sound.mjs [項目…]，項目見最下面的 CASES，不給就全部。
// 突變自檢（用 AMB_INDEX 指到改壞的那份）：ambTick 的 real 恆 false →「換聲」紅；trainSndCover 不叫 ambTick →「換聲」紅；trainSndStart 拿掉 saveData →「不下載」紅。
import { createServer } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const ROOT = path.resolve(import.meta.dirname, '..'), INDEX = process.env.AMB_INDEX || path.join(ROOT, 'index.html');   // 突變自檢時指到改壞的那份
const TYPE = { '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
export const sleep = ms => new Promise(ok => setTimeout(ok, ms));

// ── 空頁：index.html 的原文＋這裡給的班次與時鐘 ──
const source = fs.readFileSync(INDEX, 'utf8');
const between = (from, to) => { const a = source.indexOf(from), b = source.indexOf(to, a); if (a < 0 || b < 0) throw Error('index.html 找不到 ' + (a < 0 ? from : to)); return source.slice(a, b + to.length); };
const fn = name => { const text = between(`\nfunction ${name}(`, '\n'), line = source.slice(source.indexOf(`\nfunction ${name}(`) + 1).split('\n', 1)[0]; return line.endsWith('}') ? line : between(text.trimEnd() + line, '\n}'); };
export const PAGE = `<!doctype html><meta charset="utf-8"><title>map sound</title><script>(${world})();</script><script>
${['haversineKm', 'schedWrapT', 'buildProfile', 'profTimeToProg', 'freqTrainTime', 'runBetween', 'metroCoreKlrtLoop', 'metroCoreStationAt', 'effTLive', 'followDisplaySec'].map(fn).join('\n')}
${between('const AMB_SRC = ', 'window.ambNotePos = ambNotePos;')}
(${drive})();</script>`;

// 主站其他地方的東西，只留車聲這一段會問到的
function world() {
  Object.assign(window, {
    SCHED_K: 1, musicSceneSound: false, musicSceneRunning: false, followLocation: {},
    state: { playing: true, _scrubTime: 0, speedMult: 1, simSec: 0, clockAtNow: false, followTrain: null, freqFollow: null, ambient: false, crossings: [], music: { vol: .5, enabled: false }, amb: null },
    musicIsApp: () => !!window.RAIL_APP_VERSION, musicAvailable: () => true, specialOf: tr => tr.special || null,
    liveDelaySec: tr => tr.late || 0, traFollowSec: (tr, t) => tr.held ? Math.max(0, t - tr.held) : 0,
    freqTripAt: (ln, tr) => tr, metroShiftSec: ln => ln.late || 0, freqSysIdOf: ln => ln._sys, tymcKindOf: ln => ln.kind || null,
    schedSegKmOf: (s, i) => s[i].km, crossingSegSec: (cr, a) => a === cr.from ? cr.sec : null, asked: [],
  });
  window.railIslandPhysical = { record: tr => tr.plan || null, metro: { sample: (ln, { progress }, dir) => { asked.push([progress, dir]); return window.where(progress); } } };
  window.where = () => null;
  // 接到喇叭的每一條線都量一份
  const { connect } = AudioNode.prototype;
  window.taps = [];
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode) { const ear = this.context.createAnalyser(); ear.fftSize = 2048; connect.call(this, ear); taps.push({ node: this, ear, wave: new Float32Array(2048) }); }
    return connect.call(this, to, ...rest);
  };
}
function drive() {
  // 班次：每段幾公里、跑幾秒，每站停 dwell 秒，36000 秒從第一站開
  window.train = ({ runs, dwell = 45, perf = [1.8, 2.6, 130], ...rest }) => {
    const stops = [{ arrSec: 35900, depSec: 36000 }];
    for (const [km, T] of runs) { const from = stops.at(-1), arrSec = from.depSec + T; Object.assign(from, { km, rpDep: from.depSec, rpOff: 0, rpSegKm: km, rp: buildProfile(km, T, ...perf) }); stops.push({ arrSec, depSec: arrSec + dwell }); }
    return { stops, train: '1', ...rest };
  };
  window.go = (o, sec) => {
    if ('sec' in o || sec != null) state.simSec = o.sec ?? sec;
    if ('train' in o) { state.followTrain = o.train; state.freqFollow = null; state.amb.at = 0; }
    if ('metro' in o) { state.freqFollow = o.metro; state.followTrain = null; state.amb.at = 0; }
    if ('rate' in o) state.speedMult = o.rate;
    if ('play' in o) state.playing = o.play;
  };
  // 相機跟到哪：台鐵類照速度曲線走，捷運行駛時每秒 15 公尺意思一下（只有原本的循環會看位置有沒有在動）
  let far = 0;
  const spot = () => {
    const tr = state.followTrain; if (!tr) { const s = trainSndNow(); return far += s && s.leg(s.t).until === undefined ? .25 : 0; }
    const t = state.simSec - liveDelaySec(tr), own = t - traFollowSec(tr, t), s = tr.stops; let d = 0;
    for (let i = 0; i < s.length - 1; i++) if (own >= s[i].depSec) d += s[i].km * 1000 * profTimeToProg(s[i].rp, Math.min(own - s[i].depSec, s[i].rp.T));
    return d;
  };
  window.log = [];
  let last = performance.now(), heard;
  (function frame(now) {
    requestAnimationFrame(frame);
    if (state.playing && !state._scrubTime) state.simSec += Math.min(.1, (now - last) / 1000 || 0) * state.speedMult; last = now;
    if (state.amb && (state.followTrain || state.freqFollow) && !window.lost) { ambNotePos(24 + spot() / 111195, 121); followLocation.pos = window.where(); }
    trainSnd.mod?.then(m => { heard = m.playing; });
    const level = { loop: 0, tra: 0, real: 0 };
    for (const { node, ear, wave } of taps) { ear.getFloatTimeDomainData(wave); let e = 0; for (const x of wave) e += x * x; const who = node === ambWeb.gain ? 'loop' : node === traSnd.out ? 'tra' : 'real'; level[who] = Math.max(level[who], Math.sqrt(e / 2048)); }
    const n = heard?.();
    log.push({ at: performance.now() / 1000, sec: state.simSec, ...level, on: trainSnd.on, clip: traSnd.cur?.clip, v: n?.v, a: n?.a, doors: n?.doors, rate: n?.rate, wheel: n?.wheel, power: n?.input?.power, tunnel: n?.tunnel, bridge: n?.bridge, platform: n?.platform });
  })();
  initAmbience();
}

const server = createServer((req, res) => {
  const at = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (at === '/') return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(PAGE);
  if (at === '/audio/train-ride-loop.bin') return res.end(LOOP);
  if (at === '/__dies.js') {   // 五秒後壞掉的聲音程式
    const body = fs.readFileSync(path.join(ROOT, 'drive/audio/synth.js'), 'utf8'), head = 'process(_, [[L, R]]) {'; if (!body.includes(head)) throw Error('synth.js 的 process 換了寫法');
    return res.writeHead(200, { 'content-type': TYPE['.js'] }).end(body.replaceAll("from './", "from '/drive/audio/").replace(head, head + ' if ((this.age = (this.age || 0) + 1) > 1900) throw Error("broken");'));
  }
  const file = path.join(ROOT, at);
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPE[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(fs.readFileSync(file));
});
// 循環的原檔不在這個 repo：沒有指定就給兩秒的雜訊，用頁面同一套對稱打亂
const LOOP = process.env.AMB_BIN ? fs.readFileSync(process.env.AMB_BIN) : (() => {
  const n = 32000, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF'); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(16000, 24); b.writeUInt32LE(32000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE((Math.random() - .5) * 9000 | 0, 44 + i * 2);
  let s = 0x5eed7a11; for (let i = 0; i < b.length; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; b[i] ^= s & 255; }
  return b;
})();

// 開一張空頁。init 在頁面最前面跑；on 是有沒有開車聲
export async function open(browser, { init, on = true, route } = {}) {
  const context = await browser.newContext(), page = await context.newPage(), asked = [], notes = [];
  page.on('request', r => asked.push(new URL(r.url()).pathname)); page.on('pageerror', e => notes.push(String(e))); page.on('console', m => { if (m.type() === 'warning') notes.push(m.text()); });
  await page.addInitScript(on => localStorage.setItem('trainmap-ambience', JSON.stringify({ on })), on);
  if (init) await page.addInitScript(init);
  if (route) await route(page);
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  return {
    page, notes, asked, extra: () => asked.filter(at => /^\/(ride|drive|rail-3d)\//.test(at)), close: () => context.close(),
    go: (o, sec) => page.evaluate(`go(${typeof o === 'string' ? o : JSON.stringify(o)}, ${sec ?? null})`),
    run: (f, arg) => page.evaluate(f, arg),
    // 清掉紀錄、過幾秒、把這幾秒的紀錄拿回來
    async watch(seconds) { await page.evaluate(() => { log.length = 0; }); await sleep(seconds * 1000); return page.evaluate(() => log.slice()); },
    real: (sec = 15) => page.waitForFunction(() => trainSnd.on, null, { timeout: sec * 1000 }).then(() => true, () => false),
  };
}

// ── 判斷 ──
let failed = 0, total = 0;
const ok = (id, pass, detail = '') => { total++; if (!pass) failed++; console.log(`${pass ? 'PASS' : '❌'} ${id}${detail === '' ? '' : '　' + (typeof detail === 'string' ? detail : JSON.stringify(detail))}`); };
const HEAR = 1e-3, QUIET = 1e-4;   // 聽得到、完全沒聲音
const most = (rows, who) => Math.max(0, ...rows.map(r => r[who])), least = (rows, ...who) => Math.min(...rows.map(r => Math.max(...who.map(w => r[w]))));
// 這幾路全都沒聲音，最久連續幾秒
const gap = (rows, ...who) => { let from = null, worst = 0; for (const r of rows) if (who.some(w => r[w] > QUIET)) from = null; else worst = Math.max(worst, r.at - (from ??= r.at)); return worst; };
const after = (rows, sec) => rows.filter(r => r.at > rows[0].at + sec);
const dB = x => (20 * Math.log10(x + 1e-9)).toFixed(0);

const THSR = `train({ sys: 'thsr_sched', runs: [[30, 540], [30, 540]], dwell: 60, perf: [2, 2.7, 300] })`, THSR2 = THSR.replace('60', '61');
const PUYUMA = `train({ sys: 'tra_sched', carName: '自強(普,有座,跨日)', typeName: '自強', runs: [[9, 330], [9, 330]] })`;
const LOCAL = `train({ sys: 'tra_sched', carName: '區間車', typeName: '區間', runs: [[5, 240], [5, 240]] })`;

const CASES = {
  async 換聲(browser) {
    const p = await open(browser); await p.go(`{ train: ${THSR} }`, 36200);
    await p.page.waitForFunction(() => log.at(-1).loop > .001, null, { timeout: 9000 }).catch(() => {});
    await p.run(() => { log.length = 0; }); const got = await p.real(); await sleep(3000); const all = await p.run(() => log.slice()), rows = all.slice(all.findIndex(r => r.on));
    ok('換聲　高鐵換成真車聲', got && most(rows, 'real') > HEAR, `真車聲 ${dB(most(rows, 'real'))} dB`);
    ok('換聲　不疊：原本的循環收掉了', most(after(rows, .6), 'loop') < QUIET, `${dB(most(after(rows, .6), 'loop'))} dB`);
    ok('換聲　中間沒有空一段', gap(all, 'loop', 'real') < .1, `最久 ${gap(all, 'loop', 'real').toFixed(2)} 秒`);
    const { v } = rows.at(-1); ok('換聲　車速是這一段的等速', v > 50 && v < 70, `${(v * 3.6).toFixed(0)} km/h`);

    // 進站：停妥那一刻車速歸零，接著開門；再跳到發車前，關門、起步都對時刻表
    await p.go({}, 36532); const stop = await p.watch(14), zero = stop.find(r => r.v === 0), door = d => stop.find(r => r.doors === d)?.sec - 36540;
    ok('時刻　到站那一刻停妥', zero && Math.abs(zero.sec - 36540) < .12, zero && `${(zero.sec - 36540).toFixed(2)} 秒`);
    ok('時刻　停妥後開門', door('opening') > .9 && door('opening') < 1.15 && door('open') > 3.3 && door('open') < 3.6, [door('opening'), door('open')]);
    ok('時刻　停站時有月台、還有聲音', stop.at(-1).platform && least(after(stop, 9), 'real') > QUIET, `${dB(least(after(stop, 9), 'real'))} dB`);
    await p.go({}, 36595); const off = await p.watch(9), start = off.find(r => r.v > 0), shut = off.find(r => r.doors === 'closing');
    ok('時刻　發車前 3.4 秒關門', shut && Math.abs(shut.sec - 36600 + 3.42) < .12, shut && `${(shut.sec - 36600).toFixed(2)} 秒`);
    ok('時刻　發車那一刻起步', start && start.sec > 36600 && start.sec < 36600.12, start && `${(start.sec - 36600).toFixed(2)} 秒`);
    ok('換聲　整趟沒有錯誤', !p.notes.length, p.notes); await p.close();
  },
  async 倍速(browser) {
    const p = await open(browser); await p.go(`{ train: ${PUYUMA} }`, 36100); await p.real();
    await p.go({ rate: 8 }); const fast = after(await p.watch(5), 1);
    ok('倍速　八倍只留滾動', fast.every(r => r.rate === 8 && r.wheel === 0 && !r.power) && least(fast, 'real') > QUIET && most(fast, 'tra') < QUIET, `${dB(least(fast, 'real'))} dB`);
    const jumps = fast.slice(1).map((r, i) => Math.abs(r.v - fast[i].v)); ok('倍速　車速平順', Math.max(...jumps) < 1.5, Math.max(...jumps).toFixed(2));
    await p.go({ rate: 1 }); const slow = after(await p.watch(3), 1); ok('倍速　回到一倍又有出力', slow.some(r => r.wheel === undefined || r.wheel) && least(slow, 'real') > QUIET);

    // 暫停、拉時間軸：安靜；放開接回來，不重抓
    const before = p.extra().length;
    await p.go({ play: false }); const still = await p.watch(3); ok('暫停　安靜', most(after(still, .9), 'real') < QUIET && most(after(still, .9), 'tra') < QUIET, `${dB(most(after(still, .9), 'real'))} dB`);
    await p.go({ play: true }); const again = await p.watch(2); ok('暫停　接回來、不重抓', least(after(again, .8), 'real') > QUIET && p.extra().length === before);
    await p.run(() => { state._scrubTime = 1; }); const drag = await p.watch(1.5); await p.run(() => { state._scrubTime = 0; state.simSec = 36345; }); const landed = await p.watch(2);
    ok('拉時間軸　拉的時候安靜、放開是停站', most(after(drag, .9), 'real') < QUIET && after(landed, .6).every(r => r.v === 0 && r.doors === 'open'), landed.at(-1).doors);

    // 前面有車擋住：它的時刻不走，車速歸零
    await p.go({}, 36100); await p.run(() => { state.followTrain.held = 36102; }); const held = after(await p.watch(4), 3); ok('被前車擋住　當作停著、不開門', held.every(r => r.v === 0 && r.doors === 'closed'));
    ok('倍速　整趟沒有錯誤', !p.notes.length, p.notes); await p.close();
  },
  async 換車(browser) {
    const p = await open(browser); await p.go(`{ train: ${THSR} }`, 36200); await p.real(); await sleep(800);
    const before = p.extra().length; await p.go(`{ train: ${THSR2} }`, 36300); const same = await p.watch(2.5);
    ok('換車　同一款沿用、不重抓', p.extra().length === before && same.every(r => r.on) && least(after(same, .8), 'real') > HEAR && most(same, 'loop') < QUIET);
    await p.go(`{ train: ${PUYUMA} }`, 36100); const other = await p.watch(8), back = other.find(r => r.tra > HEAR);
    ok('換車　換一款：先回原本的車聲，載好再接手', back && other.at(-1).on && other.at(-1).real > HEAR && most(other.slice(-20), 'tra') < QUIET, back && `${(back.at - other[0].at).toFixed(1)} 秒後有自錄`);
    ok('換車　沒有疊在一起', !other.some(r => r.at > other[0].at + .7 && r.tra > HEAR && r.real > HEAR && !other.some(q => q.on !== r.on && Math.abs(q.at - r.at) < .7)));
    await p.go(`{ train: ${LOCAL} }`, 36100); const none = await p.watch(6);
    ok('換車　沒有錄音的車照舊放台鐵自錄', !none.at(-1).on && most(after(none, 1), 'real') < QUIET && least(after(none, 4), 'tra') > HEAR && none.at(-1).clip === 'run', none.at(-1).clip);
    await p.go(`{ train: ${PUYUMA} }`, 36100); await p.real(); await sleep(800); await p.go({ train: null }); const gone = await p.watch(3);
    ok('不跟了　全部安靜', ['real', 'tra', 'loop'].every(w => most(after(gone, 2.4), w) < QUIET), ['real', 'tra', 'loop'].map(w => dB(most(after(gone, 2.4), w))));
    ok('換車　整趟沒有錯誤', !p.notes.length, p.notes); await p.close();
  },
  async 開關(browser) {
    const p = await open(browser); await p.go(`{ train: ${THSR} }`, 36200); await p.real(); const loud = await p.watch(3);
    const mean = rows => rows.reduce((a, r) => a + r.real, 0) / rows.length;
    await p.run(() => { state.music.vol = .25; }); const half = after(await p.watch(3), .5); ok('音量　滑桿減半就小一半', Math.abs(mean(half) / mean(loud) - .5) < .08, (mean(half) / mean(loud)).toFixed(2));
    await p.run(() => { state.music.vol = 0; }); const zero = await p.watch(2.5); ok('音量　歸零就安靜', ['real', 'loop'].every(w => most(after(zero, 1.5), w) < QUIET));
    await p.run(() => { state.music.vol = .5; }); ok('音量　拉回來又有聲音', await p.real());
    await sleep(800); await p.run(() => ambSetOn(false)); const mute = await p.watch(2.5); ok('靜音　關掉車聲就安靜', ['real', 'loop'].every(w => most(after(mute, 1.5), w) < QUIET));
    await p.run(() => ambSetOn(true)); ok('靜音　再打開又有聲音', await p.real());
    await sleep(800); await p.run(() => { window.RideTransport = { snapshot: () => ({}) }; dispatchEvent(new Event('ridetransportchange')); }); const aboard = await p.watch(2); ok('上車　讓給車窗', ['real', 'loop'].every(w => most(after(aboard, .8), w) < QUIET));
    await p.run(() => { window.RideTransport = null; dispatchEvent(new Event('ridetransportchange')); }); ok('上車　回到地圖又有聲音', await p.real());
    await sleep(800); await p.run(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); window.lost = true; }); const hidden = await p.watch(4);
    ok('切走分頁　安靜', ['real', 'loop'].every(w => most(after(hidden, 3.9), w) < QUIET), ['real', 'loop'].map(w => dB(most(after(hidden, 3.9), w))));
    await p.run(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); window.lost = false; document.dispatchEvent(new Event('visibilitychange')); }); const back = await p.watch(3); ok('切走分頁　回來接上', least(after(back, 1.5), 'real') > HEAR);
    ok('開關　整趟沒有錯誤', !p.notes.length, p.notes); await p.close();
  },
  async 不下載(browser) {
    const none = async (name, o, change) => { const p = await open(browser, o); if (change) await p.run(change); await p.go(`{ train: ${THSR} }`, 36200); await sleep(3500); const rows = await p.watch(.5); ok(`不下載　${name}`, !p.extra().length && !rows.at(-1).on, p.extra()); await p.close(); return [rows, p.asked]; };
    const [, quiet] = await none('沒開車聲：什麼都不抓', { on: false }); ok('不下載　沒開車聲：原本的循環也沒抓', quiet.join() === '/', quiet);
    await none('音量是 0', {}, () => { state.music.vol = 0; });
    const [save] = await none('省流量：照放原本的', { init: () => Object.defineProperty(navigator, 'connection', { get: () => ({ saveData: true }) }) }); ok('不下載　省流量有原本的車聲', most(save, 'loop') > HEAR);
    const [old] = await none('沒有 AudioWorklet：照放原本的', { init: () => Object.defineProperty(BaseAudioContext.prototype, 'audioWorklet', { get: () => undefined }) }); ok('不下載　沒有 AudioWorklet 有原本的車聲', most(old, 'loop') > HEAR);
    const app = await open(browser, { init: () => { window.RAIL_APP_VERSION = '9.9.9'; window.RAIL_AMBIENCE_AVAILABLE = true; window.calls = []; window.RAIL_NATIVE_AUDIO = { setAmbience: o => { calls.push(o); return Promise.resolve(); } }; } });
    await app.go(`{ train: ${THSR} }`, 36200); await sleep(3500); const got = (await app.run(() => calls)).at(-1);
    ok('不下載　App 照舊由原生播放', got?.on === true && app.asked.join() === '/' && !app.notes.length, { got, asked: app.asked }); await app.close();
  },
  async 退回(browser) {
    const still = async (name, o, who, train, later) => {
      const p = await open(browser, o); await p.go(`{ train: ${train} }`, 36100);
      if (later) await p.real(); const rows = await p.watch(later || 6);
      ok(`退回　${name}`, !rows.at(-1).on && least(rows.slice(-60), who) > HEAR && most(rows.slice(-60), 'real') < QUIET && (!later || gap(rows, who, 'real') < .1), `${dB(least(rows.slice(-60), who))} dB，最久空 ${gap(rows, who, 'real').toFixed(2)} 秒　${(p.notes[0] || '').split('\n')[0].slice(0, 60)}`);
      await p.close();
    };
    const gone = glob => ({ route: page => page.route(glob, r => r.fulfill({ status: 404, body: '' })) });
    const dies = { init: () => { const { addModule } = AudioWorklet.prototype; AudioWorklet.prototype.addModule = function () { return addModule.call(this, '/__dies.js'); }; } };
    await Promise.all([
      still('素材讀不到', gone('**/drive/audio/bank/*.mp3'), 'loop', THSR), still('程式讀不到', gone('**/ride/map-sound.js'), 'tra', PUYUMA),
      still('引擎中途壞掉', dies, 'loop', THSR, 9), still('引擎中途壞掉（台鐵）', dies, 'tra', PUYUMA, 9),
    ]);
  },
  async 汽笛(browser) {
    const p = await open(browser); await p.go(`{ train: ${PUYUMA} }`, 36100); await p.real(); await sleep(900);
    await p.run(() => { state.crossings = [{ from: state.followTrain.stops[0], sec: state.simSec + 8 }]; }); const rows = await p.watch(8), at = rows.find(r => r.tra > HEAR);
    ok('汽笛　過平交道照舊鳴笛，疊在真車聲上', at && at.at - rows[0].at > 2 && at.at - rows[0].at < 5 && rows.every(r => r.on), at && `平交道前 ${(8 - (at.at - rows[0].at)).toFixed(1)} 秒`);
    await p.run(() => traSndMeet('2', 60, 40)); const meet = await p.watch(1.5); ok('汽笛　交會聲照舊', most(meet, 'tra') > HEAR);
    await p.close();
  },
  async 捷運(browser) {
    const p = await open(browser), line = `{ _sys: 'tymc', id: 'A', kind: 'com', hasShape: true, stations: [{ d: 0 }, { d: 2.1 }, { d: 4 }], segs: [{ run: 120 }, { run: 110 }], cum: [4] }`;
    await p.run(() => { window.where = p => p == null ? null : { physical: true, chainageM: p * 1000, route: { level: s => ({ kind: s < 700 ? 'tunnel' : s < 1500 ? 'bridge' : 'surface' }), elevation: () => 0, path: { length: 1 } } }; });
    await p.go(`{ metro: { ln: ${line}, tr: [0, 36000, 1, 36150, 2, 36300] } }`, 36040); const got = await p.real(), deep = await p.watch(1);
    ok('捷運　機捷照時刻表換聲', got && most(deep, 'real') > HEAR && deep.at(-1).v > 14, `${(deep.at(-1).v * 3.6).toFixed(0)} km/h`);
    ok('捷運　隧道與橋照股道資料', deep.at(-1).tunnel === 1 && !deep.at(-1).bridge); await p.go({}, 36090); await sleep(700); const high = (await p.watch(.6)).at(-1); ok('捷運　出隧道上橋', high.bridge === 1 && high.tunnel === 0);
    await p.go({}, 36116); const stop = await p.watch(9), zero = stop.find(r => r.v === 0); ok('捷運　行駛秒數到就停妥、開門', zero && Math.abs(zero.sec - 36120) < .12 && stop.at(-1).doors === 'open', zero && `${(zero.sec - 36120).toFixed(2)} 秒`);

    // 即時的車：第二包把到站往後延 6 秒，車速不能一下掉一截；第三包從半路開始，離站時刻不能重算
    await p.run(() => { const now = Date.now() / 1000; window.t0 = now; state.freqFollow = null; state.freqFollow = { core: true, lastRecord: { ln: { _sys: 'trtc', id: 'BR', hasShape: true, stations: [{ d: 0 }, { d: .9 }, { d: 1.8 }] }, train: { trajectory: [{ epoch: now - 45, progress: 0 }, { epoch: now - 25, progress: 0 }, { epoch: now + 45, progress: 1 }, { epoch: now + 70, progress: 1 }] } } }; state.amb.at = 0; });
    const live = await p.real(), first = await p.watch(3); ok('捷運　即時的文湖線', live && first.at(-1).v > 8, `${(first.at(-1).v * 3.6).toFixed(0)} km/h`);
    await p.run(() => { const now = Date.now() / 1000, q = (now - t0 + 25) / 70; state.freqFollow.lastRecord = { ...state.freqFollow.lastRecord, train: { trajectory: [{ epoch: now, progress: q }, { epoch: t0 + 51, progress: 1 }, { epoch: t0 + 58, progress: 1 }] } }; });
    const late = await p.watch(4), jump = Math.max(...late.slice(1).map((r, i) => Math.abs(r.v - late[i].v))); ok('捷運　換一包資料車速平順', jump < .2 && late.every(r => r.on) && least(late, 'real') > HEAR, `一格最多差 ${jump.toFixed(3)}`);
    ok('捷運　整趟沒有錯誤', !p.notes.length, p.notes); await p.close();
  },
};

if (path.resolve(process.argv[1]) === import.meta.filename) {
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const names = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CASES), unknown = names.filter(n => !CASES[n]);
  if (unknown.length) { console.error(`沒有這個項目：${unknown.join('、')}　有：${Object.keys(CASES).join('、')}`); process.exit(2); }
  await Promise.all(names.map(n => CASES[n](browser).catch(e => ok(`${n}　跑完`, false, String(e).slice(0, 300)))));
  await browser.close(); server.close();
  console.log(`\n──────── ${total - failed}/${total} PASS ────────`);
  process.exit(failed ? 1 : 0);
}
export const listen = () => new Promise(done => server.listen(0, '127.0.0.1', done)), close = () => server.close();
