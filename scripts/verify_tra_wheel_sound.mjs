// 以離線音訊時鐘量測台鐵輪軌聲。無需站外資料、喇叭或麥克風。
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
console.log(hashes.size, '個車包均接入輪軌聲');
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({headless:true, ...(engine === chromium ? {channel:'chrome'} : {})});
  try {
    const page = await browser.newPage();
    await page.addScriptTag({content:read('runtime/rail-sound.js')});
    for (const rate of [44100, 48000]) {
      const results = await page.evaluate(async rate => {
        const context = new OfflineAudioContext(1, rate * 6, rate);
        const events = [];
        const speech = context.createBuffer(2, 12, rate);
        speech.getChannelData(0)[5] = .35;
        speech.getChannelData(1)[7] = 1.25;
        const soft = context.createBuffer(1, 12, rate);
        soft.getChannelData(0)[0] = .6;
        if (window.traAnnouncementGain(soft)!==.89 || Math.abs(window.traAnnouncementGain(speech)*1.25-.81)>.00001)
          throw Error('語音增益或雙聲道峰值不合');
        const create = context.createBufferSource.bind(context);
        context.createBufferSource = () => {
          const node = create(), start = node.start.bind(node);
          node.start = (when, ...args) => {
            if (!node.loop) events.push(when);
            return start(when, ...args);
          };
          return node;
        };
        const wheels = window.traWheelSound(context, context.destination);
        const frame = {view:'pano', v:0};
        for (let i = 0; i < 240; i++) {
          const t = i/60;
          frame.v = t < 1 ? 0 : 72;
          wheels.update(frame,t,i === 0,Math.max(0,t-1)*20);
        }
        wheels.stop(4);
        frame.view = 'salon';
        wheels.update(frame,4.6,false,610);
        wheels.update(frame,4.7,true,900);
        wheels.stop(4.8);
        const pcm = (await context.startRendering()).getChannelData(0);
        function peak(from,to) {
          let p=0;
          for (let i=Math.round(from*rate);i<Math.round(to*rate);i++) p=Math.max(p,Math.abs(pcm[i]));
          return p;
        }
        return {events, idle:peak(0,.98),peak:peak(1,4),paused:peak(4.2,4.58),
          resume:peak(4.65,4.8), ended:peak(5,6)};
      },rate);
      console.log(engine.name(),rate,JSON.stringify(results));
      const {events, idle, peak, paused, resume, ended} = results;
      assert.equal(events.length, 8, JSON.stringify(events));
      for (let i=0; i<events.length; i+=2) {
        assert(Math.abs(events[i+1]-events[i] - 2.14/20) < .002);
      }
      assert(peak>.1 && peak<1 && resume>.001);
      assert(Math.max(idle,paused,ended)<.00001);
    }
  } finally { await browser.close(); }
}
