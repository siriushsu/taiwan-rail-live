// BASE=http://127.0.0.1:5179 node scripts/verify_sleigh_ride.mjs [--engine=webkit] [--phone]
// 聖誕老人視角：真的按「聖誕老人視角」，量送到喇叭前的訊號，並讀麋鹿與雪花當下的位置。
//   畫面      跑的時候腿在換步、身體在起伏，暫停就停住；露天有雪花而且在飄
//   鈴聲      跑的時候有、暫停就靜；車包自己合成的馬達與車門聲不出喇叭
//   聖誕歌    按下就開始放；暫停、換一首照常；回地圖後原本在放的接著放、原本沒放的不出聲、關掉音樂的人不會被打開
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.BASE || 'http://127.0.0.1:5179'), wk = process.argv.includes('--engine=webkit'), phone = process.argv.includes('--phone');
const sleep = ms => new Promise(ok => setTimeout(ok, ms)); let bad = 0;
const check = (name, ok, detail = '') => { if (!ok) bad++; console.log(`${ok ? '通過' : '未過'}  ${name}${detail === '' ? '' : '　' + detail}`); };
const browser = await (wk ? webkit.launch({ headless: true }) : chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] }));
const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 800 }, isMobile: phone, hasTouch: phone, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
const page = await context.newPage(), errors = [];
page.on('pageerror', e => errors.push(String(e).slice(0, 240)));
page.on('console', m => { if (/雪橇鈴|車聲讀不到/.test(m.text())) errors.push(m.text().slice(0, 200)); });
await page.route('https://tiles.railisland.tw/**', async r => { try { const a = await r.fetch({ timeout: 20000 }); await r.fulfill({ response: a, headers: { ...a.headers(), 'access-control-allow-origin': '*' } }); } catch { await r.abort().catch(() => {}); } });
await page.addInitScript(() => { if (top === window) localStorage.setItem('trainmap-howto-seen', '1'); });
await page.goto(`${base.origin}/?g=all&opening=0&lang=zh-TW&t=10:00`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.S21Rail && window.RideTransport && state.xmasSleigh?.recs?.length, null, { timeout: 60000 });

// 挑一趟正在兩站之間跑的雪橇，按跟車卡上的按鈕
async function board() {
  await page.evaluate(() => {
    const now = state.simSec, runs = state.xmasSleigh.recs.map(tr => { const s = tr.stops; for (let i = 0; i + 1 < s.length; i++) if (s[i + 1].arrSec - s[i].depSec > 150) return { tr, sec: s[i].depSec + 45, off: Math.abs(s[i].depSec - now) }; }).filter(Boolean).sort((a, b) => a.off - b.off);
    setPlaying(true); setSimSec(runs[0].sec); setFollow(runs[0].tr, false, false, { keepNow: true });
  });
  const button = page.locator('#sleighRide:visible, [data-sleigh-card] button[aria-label="聖誕老人視角"]:visible').first();
  await button.waitFor({ timeout: 15000 }); await (phone ? button.tap() : button.click());
  await page.waitForFunction(() => document.querySelector('#en1Ride.on.show, #en1Ride.on') && RideTransport.snapshot()?.frame?.contentWindow?.sleighRideView?.frames > 5, null, { timeout: 60000 });
  await sleep(2500);
  await page.evaluate(() => {
    const f = RideTransport.snapshot().frame, tap = node => { const a = node.context.createAnalyser(); a.fftSize = 32768; node.connect(a); return a; };
    window.__train = tap(f.__train); window.__pack = f.__pack;
  });
}
const level = () => page.evaluate(async () => { let top = 0; for (let i = 0; i < 6; i++) { const x = new Float32Array(__train.fftSize); __train.getFloatTimeDomainData(x); top = Math.max(top, Math.sqrt(x.reduce((a, v) => a + v * v, 0) / x.length)); await new Promise(ok => setTimeout(ok, 150)); } return +top.toFixed(5); });
const music = () => page.evaluate(() => ({ src: decodeURIComponent(state.music.audio.src).split('musics/')[1] || '', playing: !state.music.audio.paused, at: state.music.audio.currentTime, name: mplTrackName(mplCurrentSrc()), on: state.music.enabled }));
const back = async () => { await page.evaluate(() => document.querySelector('#en1Back').click()); await page.waitForFunction(() => !RideTransport.snapshot(), null, { timeout: 8000 }); await sleep(1500); };
try {
  // 一、原本沒在放
  await page.evaluate(() => { state.music.audio.pause(); state.music.enabled = true; });
  await board(); let m = await music();
  check('按下就放聖誕歌', m.playing && m.src.startsWith('Christmas/') && m.at > .5, `${m.name} ${m.at.toFixed(1)} 秒`);
  const loud = await level(); check('跑的時候有鈴聲', loud > .003, loud);
  check('車包合成的聲音沒接喇叭', await page.evaluate(() => !!__pack && RideTransport.snapshot().frame.contentWindow.sleighRide === true));
  const look = () => page.evaluate(async () => {
    const g = RideTransport.snapshot().frame.contentWindow.lean90.scene.getObjectByName('sleighTeam'), leg = g.getObjectByName('legs').geometry.getAttribute('position').array, body = g.getObjectByName('body'), snow = g.getObjectByName('snow');
    const feet = [], back = [], drift = []; for (let i = 0; i < 40; i++) { feet.push(leg[leg.length - 1]); back.push(body.position.y); drift.push(snow.material.uniforms.drift.value.y); await new Promise(ok => setTimeout(ok, 25)); }
    const span = a => +(Math.max(...a) - Math.min(...a)).toFixed(3), run = RideTransport.snapshot().frame.contentWindow.RideEnv.state;
    return { feet: span(feet), back: span(back), drift: span(drift), snow: snow.visible, open: run.k };
  });
  const go = await look(); check('腿在跑、身體在起伏', go.feet > .5 && go.back > .04 && go.back < .2, `蹄前後 ${go.feet} m、背上下 ${go.back} m`);
  check(go.open > .9 ? '露天有雪花在飄' : '隧道裡沒有雪', go.open > .9 ? go.snow && go.drift > .3 : go.open > .05 || !go.snow, `${go.drift} m`);
  await page.evaluate(() => RideTransport.play(false)); await sleep(1800); const halt = await look(); check('暫停就停住', halt.feet < .01 && halt.drift < .01); const still = await level(); check('暫停行駛就靜', still < loud / 20, still);
  await page.evaluate(() => RideTransport.play(true)); await sleep(1500); const again = await level(); check('繼續行駛又響', again > .003, again);
  await page.evaluate(() => document.getElementById('musicNextBtn').click()); await sleep(1500); m = await music(); check('換一首還是聖誕歌', m.playing && m.src === 'Christmas/Deck the Halls.mp3', m.name);
  await page.evaluate(() => document.getElementById('musicBtn').click()); await sleep(1300); const p = await music(); check('按暫停會停', !p.playing);
  await page.evaluate(() => document.getElementById('musicBtn').click()); await sleep(1300); m = await music(); check('再按接著同一首', m.playing && m.src === p.src && m.at >= p.at, `${m.name} ${m.at.toFixed(1)} 秒`);
  await back(); m = await music(); check('途中自己按過播放：回地圖改放原本的清單', m.playing && !m.src.startsWith('Christmas/'), m.name);
  // 二、原本正在放
  await page.evaluate(() => { state.music.audio.currentTime = 40; }); await sleep(600); const was = await music();
  await board(); m = await music(); check('原本在放音樂也換成聖誕歌', m.playing && m.src.startsWith('Christmas/'), m.name);
  await back(); m = await music(); check('回地圖接回原本那首的那一秒', m.playing && m.src === was.src && Math.abs(m.at - was.at) < 6, `${was.at.toFixed(1)} → ${m.at.toFixed(1)} 秒`);
  // 三、原本沒在放、途中也沒碰
  await page.evaluate(() => { state.music.audio.pause(); }); await board(); await back(); m = await music(); check('原本沒放：回地圖不出聲', !m.playing && !m.src.startsWith('Christmas/'), m.name);
  // 四、關掉音樂的人
  await page.evaluate(() => { state.music.enabled = false; }); await board(); m = await music(); check('關掉音樂的人不會被打開', !m.playing && !m.on); const bell = await level(); check('關掉音樂仍有鈴聲', bell > .003, bell);
  await page.evaluate(() => document.getElementById('musicBtn').click()); await sleep(1200); m = await music(); check('途中打開是聖誕歌', m.playing && m.src.startsWith('Christmas/'), m.name);
  await back();
  // 五、一般列車不受影響
  await page.evaluate(() => { const tr = state.trains.find(t => t.sys === 'tra_sched' && !t.loop && t.stops[0].depSec < state.simSec - 600 && t.stops.at(-1).arrSec > state.simSec + 1800 && S21Rail.map(t)); setFollow(tr, false, false, { keepNow: true }); return RideTransport.enter(); });
  await sleep(1500); m = await music(); check('一般列車不換歌、照放車聲', !m.src.startsWith('Christmas/') && await page.evaluate(() => { const f = RideTransport.snapshot().frame; return !f.__pack && !f.contentWindow.sleighRide; }), m.name);
} catch (e) { check('流程', false, String(e).slice(0, 300)); }
for (const e of errors) check('頁面錯誤', false, e);
await Promise.race([browser.close(), sleep(8000)]);
console.log(bad ? `${bad} 項未過` : '全部通過'); process.exit(bad ? 1 : 0);
