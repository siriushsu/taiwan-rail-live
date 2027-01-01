// iPhone 的喇叭規則（ride/app/speaker.js）：平常自己用、別人在放就一起放、被搶走不搶回來、講完電話照舊。
// 用法：node scripts/check_ride_speaker.mjs   有一項不對離開碼就是 1。
import fs from 'node:fs';
import vm from 'node:vm';
const code = fs.readFileSync(new URL('../ride/app/speaker.js', import.meta.url), 'utf8'), errors = [], memory = new Map(), tab = new Map();
const store = m => ({ getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) });
const must = (got, want, text) => { if (got !== want) errors.push(`${text}：要 ${want}，拿到 ${got}`); };
function open(more = {}) {
  const late = [], page = { navigator: { audioSession: { type: 'auto' } }, localStorage: store(memory), sessionStorage: store(tab), setTimeout: f => late.push(f), Date, Set, ...more };
  vm.runInNewContext(code, page);
  return { page, me: page.RailSpeaker, type: () => page.navigator.audioSession?.type, later: () => late.splice(0).forEach(f => f()) };
}

{ const { me, type } = open();
  must(type(), 'auto', '沒人出聲');
  me.use('train', true); must(type(), 'playback', '平常切到靜音也要有車聲');
  me.share('music', true); must(type(), 'ambient', 'App 的配樂在放');
  me.share('music', false); must(type(), 'playback', '配樂停了');
  me.yield({ state: 'suspended' }); me.yield({ state: 'running' }); me.yield(null); must(type(), 'playback', '沒有被搶走，碰畫面不改');
  me.use('train', false); must(type(), 'auto', '不出聲就還給系統'); }
{ const { me, type, later } = open(), ctx = { state: 'interrupted' };
  me.use('train', true); me.yield(ctx); must(type(), 'ambient', '別人接手後碰畫面');
  ctx.state = 'running'; later(); me.yield({ state: 'interrupted' }); must(type(), 'ambient', '叫醒之後繼續一起放');
  const next = open(); next.me.use('train', true); must(next.type(), 'ambient', '換一頁還記得');
  const told = open({ RAIL_OTHERS: false }); told.me.use('train', true); must(told.type(), 'playback', 'App 說沒有別人在放，照 App 的'); tab.clear();
  memory.set('trainmap-sound-mix', String(Date.now() - 31 * 60e3)); const old = open(); old.me.use('train', true); must(old.type(), 'playback', '過了半小時不算'); memory.clear(); }
{ const { me, type, later } = open(), ctx = { state: 'interrupted' };
  me.use('train', true); me.yield(ctx); later(); must(type(), 'playback', '叫不醒是在講電話，講完照舊'); must(memory.size, 0, '講電話不記'); }
{ const { me, type } = open({ RAIL_OTHERS: true }); me.use('train', true); must(type(), 'ambient', 'App 說別人在放'); me.share('others', false); must(type(), 'playback', '別人停了');
  me.share('others', true); me.use('music', true); must(type(), 'playback', '在網頁上自己按了放音樂'); }
tab.clear();
{ const top = { RAIL_OTHERS: true, location: { origin: 'https://railisland.tw' } }, { me, type } = open({ top, self: {} });
  me.use('train', true); must(type(), 'ambient', '開列車在框裡，也聽得到 App 跟外層說的');
  must(top.RailSpeaker === me, true, '框裡的規則要讓 App 從外層叫得到');
  top.RailSpeaker.share('others', false); must(type(), 'playback', 'App 從外層說別人停了'); tab.clear();
  const own = { ...top, RailSpeaker: { framed: true } }; open({ top: own, self: {} }); must('use' in own.RailSpeaker, true, '換一頁後外層換成新的那一份'); tab.clear(); }
{ const a = open({ RAIL_OTHERS: false }); a.me.use('train', true); a.me.share('others', true);
  const b = open({ RAIL_OTHERS: false }); b.me.use('train', true); must(b.type(), 'ambient', '中途才放音樂，換一頁還是一起放'); tab.clear();
  const c = open({ RAIL_OTHERS: false }), ctx = { state: 'interrupted' }; c.me.use('train', true); c.me.yield(ctx); ctx.state = 'running'; c.later();
  const d = open({ RAIL_OTHERS: false }); d.me.use('train', true); must(d.type(), 'ambient', '在 App 裡讓出過，換一頁還是一起放'); tab.clear(); memory.clear();
  const e = open({ RAIL_OTHERS: true }); e.me.share('others', false); const f = open({ RAIL_OTHERS: true }); f.me.use('train', true); must(f.type(), 'playback', '別人停了，換一頁就自己用'); tab.clear(); }
{ const { me } = open({ navigator: {} }); me.use('train', true); me.yield({ state: 'interrupted' }); must(memory.size, 0, '沒有這個功能的瀏覽器不記'); }

// 三個入口都要先載這一支，碰畫面叫醒聲音的地方都要先問過它
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
must(/speaker\.js"><\/script>\s*<script src="ride\/app\/map\.js/.test(read('ride/app/index.html')), true, '列車視角先載喇叭規則');
must(/ride\/app\/speaker\.js"><\\\/script><script src="\.\/ride\/app\/platform\/app\.js/.test(read('index.html')), true, '月台先載喇叭規則');
for (const [f, n] of [['ride/app/map.js', 1], ['ride/app/platform/app.js', 1], ['drive/audio/engine.js', 1], ['drive/audio/music.js', 1], ['ride/runtime/modules/drive/scene.js', 1]])
  must((read(f).match(/RailSpeaker\??\.yield\(/g) || []).length, n, f + ' 叫醒前先問');
for (const f of ['ride/app/map.js', 'ride/app/platform/app.js', 'drive/audio/engine.js', 'drive/audio/music.js', 'ride/entry.js', 'ride/seat.js'])
  must(/audioSession/.test(read(f)), false, f + ' 不准自己改喇叭模式');

for (const e of errors) console.log('✗ ' + e);
console.log(errors.length ? `${errors.length} 項不對` : '喇叭規則：平常、配樂、別人接手、換頁、電話、三個入口都對');
process.exit(errors.length ? 1 : 0);
