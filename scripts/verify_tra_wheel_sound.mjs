// 台鐵列車視角的自錄車聲：換段、對齊到站、停站安靜、報站壓低、會車與讀不到音檔時的退路。約 15 秒，無需喇叭。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { chromium, webkit } from 'playwright';

const path = rel => new URL('../ride/tra/' + rel, import.meta.url);
const read = rel => readFileSync(path(rel), 'utf8');
const hashes = new Set([...read('routes.js').matchAll(/"pack":"([a-f0-9]{64})"/g)].map(m => m[1]));
assert(hashes.size > 0);
for (const hash of hashes) {
  const code = read('packs/' + hash + '.js');
  assert.equal(createHash('sha256').update(code).digest('hex'), hash);
  for (const hook of ['window.traWheelSound(', 'wheels.update(', 'wheels.stop(', 'window.traAnnouncementGain(']) {
    assert.equal(code.split(hook).length, 2, hash);
  }
}
assert.match(read('view/index.html'), /src="rail-sound\.js"[\s\S]*src="\.\.\/view\.js"/);
console.log(hashes.size, '個車包均接入車聲');
const MIME = { mp3: 'audio/mpeg', js: 'text/javascript' };
// 三站：1000 秒發車、1100 秒通過、1200 秒停妥、1230 秒再開、1300 秒終點
const legs = [
  { a: { stop: true, depSec: 1000 }, b: { stop: false, arrSec: 1100, depSec: 1100 } },
  { a: { stop: false, depSec: 1100 }, b: { stop: true, arrSec: 1200, depSec: 1230 } },
  { a: { stop: true, depSec: 1230 }, b: { stop: true, arrSec: 1300, depSec: 1300 } }];
async function open(browser, missing = false) {
  const page = await browser.newPage();
  await page.route('http://ride.test/**', r => {
    const p = new URL(r.request().url()).pathname;
    if (p === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><script src="/ride/tra/runtime/rail-sound.js"></script>' });
    if (missing && p.endsWith('.mp3')) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ contentType: MIME[p.split('.').pop()] || 'application/octet-stream', body: readFileSync(new URL('..' + p, import.meta.url)) });
  });
  await page.goto('http://ride.test/');
  await page.evaluate(legs => {
    const context = window.context = new AudioContext(), synth = context.createGain(), old = context.createGain(), tone = context.createOscillator();
    tone.connect(synth); synth.connect(old); old.connect(context.destination); tone.start();
    // 原本那條路上不該再有聲音；實際送到喇叭的由 mix 量
    const probe = window.probe = context.createAnalyser(), mix = window.mix = context.createAnalyser(); old.connect(probe);
    const real = context.destination, tap = context.createGain(); tap.connect(real); tap.connect(mix);
    Object.defineProperty(context, 'destination', { get: () => tap });
    window.level = node => { const x = new Float32Array(node.fftSize); node.getFloatTimeDomainData(x); return Math.max(...x.map(Math.abs)); };
    const played = window.played = [], make = context.createBufferSource.bind(context);
    context.createBufferSource = () => { const n = make(), start = n.start.bind(n); n.start = (t, at) => { played.push([+n.buffer.duration.toFixed(1), +at.toFixed(2)]); start(t, at); }; return n; };
    const s = window.sim = { sec: 0, rate: 1, moving: true, voice: false, meet: null, at: 0 };
    window.trip23 = { legs, get feed() { return { rate: s.rate }; }, where: () => ({ sec: s.sec, meters: s.at }) };
    const wheels = window.wheels = traWheelSound(context, synth); let last = performance.now(), jump = false;
    window.go = sec => { s.sec = sec; jump = true; };
    window.off = false;
    setInterval(() => { const t = performance.now(), dt = (t - last) / 1000 * s.rate; last = t; s.sec += dt; if (s.moving) s.at += 20 * dt;
      if (window.off) return wheels.stop(context.currentTime);
      wheels.update({ dir: 1, meet: s.meet, voiceActive: s.voice }, context.currentTime, jump, s.at); jump = false; }, 16);
    return context.resume();
  }, legs);
  return page;
}
const until = (page, clip) => page.waitForFunction(c => wheels.now === c, clip, { timeout: 6000 });
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ headless: true, ...(engine === chromium ? { channel: 'chrome', args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] } : {}) });
  const name = engine.name();
  try {
    const page = await open(browser);
    const gains = await page.evaluate(() => {
      const speech = context.createBuffer(2, 12, 48000), soft = context.createBuffer(1, 12, 48000);
      speech.getChannelData(1)[7] = 1.25; soft.getChannelData(0)[0] = .6;
      return [traAnnouncementGain(soft), traAnnouncementGain(speech) * 1.25];
    });
    assert(gains[0] === .89 && Math.abs(gains[1] - .81) < 1e-5, '語音增益不合');
    await page.evaluate(() => go(1005)); await until(page, 'depart');
    const depart = await page.evaluate(() => [played.at(-1), sim.sec]);
    assert(depart[0][1] >= 5 && Math.abs(depart[0][1] - (depart[1] - 1000)) < .6, '發車段沒有對齊 ' + JSON.stringify(depart));
    await page.waitForTimeout(700);
    assert(await page.evaluate(() => level(mix)) > .003, '發車段沒有聲音');
    assert(await page.evaluate(() => level(probe)) < 1e-4, '合成車聲還疊在下面');
    await page.evaluate(() => go(1100)); await until(page, 'run');           // 通過不停的站不算
    await page.evaluate(() => go(1178)); await until(page, 'arrive');
    const arrive = await page.evaluate(() => [played.at(-1), sim.sec]);
    assert(Math.abs(24.15 - arrive[0][1] - (1200 - arrive[1])) < .6, '進站段沒有對齊停妥 ' + JSON.stringify(arrive));
    await page.evaluate(() => { played.length = 0; go(1210); }); await page.waitForTimeout(900);
    assert.equal(await page.evaluate(() => played.length), 0, '停站時不該起新的聲音');
    await page.evaluate(() => { sim.rate = 10; go(1005); }); await until(page, 'run');   // 倍速只放行駛聲
    await page.evaluate(() => { sim.rate = 1; go(1060); sim.meet = sim.at + 25; }); await page.waitForTimeout(2200);
    assert.equal(await page.evaluate(() => played.filter(x => x[0] < 5).length), 1, '會車只放一次通過聲');
    await page.evaluate(() => { sim.moving = false; }); await until(page, '');           // 半路停下來等
    await page.evaluate(() => { sim.moving = true; }); await until(page, 'run');
    await page.evaluate(() => { window.off = true; }); await page.waitForTimeout(300);
    assert(await page.evaluate(() => wheels.now === '' && level(mix) < 1e-4), '暫停後還有聲音');
    await page.close();
    const lost = await open(browser, true);
    await lost.evaluate(() => go(1060)); await until(lost, 'synth'); await lost.waitForTimeout(300);
    assert(await lost.evaluate(() => level(mix)) > .1, '讀不到音檔時沒有接回合成車聲');
    console.log(name, '通過');
  } finally { await browser.close(); }
}
