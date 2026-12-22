#!/usr/bin/env node
// 從實際配樂情境切歌、解碼 MP3、來回跳轉，檢查日中字幕與地圖控制項。
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';

const root = resolve(import.meta.dirname, '..');
const mime = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.mjs':'text/javascript',
  '.css':'text/css', '.json':'application/json', '.mp3':'audio/mpeg', '.bin':'application/octet-stream', '.svg':'image/svg+xml',
  '.png':'image/png', '.woff2':'font/woff2' };
// WebKit 用 Range 載入音檔。
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.startsWith('/api/')) return res.writeHead(200, {'content-type':'application/json'}).end('{}');
    const file = resolve(root, '.' + path);
    if (!file.startsWith(root + '/') || !mime[extname(file)]) return res.writeHead(404).end();
    const data = await readFile(file);
    const part = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    res.setHeader('Content-Type', mime[extname(file)]);
    res.setHeader('Accept-Ranges', 'bytes');
    if (!part) return res.end(data);
    const a = Number(part[1]), b = part[2] ? Math.min(+part[2], data.length - 1) : data.length - 1;
    if (a > b) return res.writeHead(416).end();
    res.writeHead(206, {'Content-Range':'bytes ' + a + '-' + b + '/' + data.length, 'Content-Length':b-a+1});
    res.end(data.subarray(a, b + 1));
  } catch { res.writeHead(404).end(); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const base = 'http://127.0.0.1:' + server.address().port;
const shots = process.env.LYRICS_SHOTS;
async function check(browser, width, theme) {
  const mobile = width <= 768;
  const ctx = await browser.newContext({viewport:{width,height:800}, isMobile:mobile, hasTouch:mobile,
    locale:'zh-TW', colorScheme:theme});
  await ctx.addInitScript(appearance => {
    localStorage.setItem('trainmap-howto-seen', '1');
    localStorage.setItem('trainmap-appearance', appearance);
    localStorage.setItem('ri-home-opening', '0');
  }, theme);
  const p = await ctx.newPage();
  const tag = [browser.browserType().name(), width, theme].join('-');
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(10000);
  const press = sel => mobile ? p.tap(sel) : p.click(sel);
  const shot = name => shots && p.screenshot({path:shots + '/' + tag + '-' + name + '.png'});
  const visit = async () => {
    await p.goto(base + '/index.html', {waitUntil:'domcontentloaded'});
    await p.waitForFunction(() => window.musicPlOpen && window.MUSIC_DATA?.pools?.some(x=>x.id==='japanese-vocals'));
    // 只在本機頁面提供測試資格。靜音仍然解碼並使用播放時鐘。
    await p.evaluate(() => { state.plus = {active:true}; state.music._effKey = ''; state.music.audio.muted = true; });
  };
  const select = async id => {
    await press('#mplAll');
    await press('[data-mode="pool:' + id + '"]');
    await p.waitForFunction(key => {
      const a = state.music.audio;
      return a.src.includes('/' + key + '/') && !a.paused && a.readyState >= 2 && a.currentTime > 0;
    }, id);
  };
  const seek = async t => {
    await p.evaluate(sec => { state.music.audio.currentTime = sec; }, t);
    await p.waitForFunction(() => !state.music.audio.seeking && state.music.audio.readyState >= 2);
  };
  const expect = async (sel, line) => p.waitForFunction(([s,l]) => {
    const el = document.querySelector(s);
    return el.firstElementChild.textContent === (l?.ja || '') && el.lastElementChild.textContent === (l?.zh || '');
  }, [sel,line]);
  const checkMap = async () => {
    await p.locator('#mapLyrics').waitFor({state:'visible'});
    const issues = await p.evaluate(() => {
      const box = document.querySelector('#mapLyrics'), r = box.getBoundingClientRect(), bad = [];
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ||
          document.documentElement.scrollWidth > innerWidth || box.scrollWidth > box.clientWidth) bad.push('overflow');
      if (getComputedStyle(box).pointerEvents !== 'none') bad.push('pointer');
      for (const el of document.querySelectorAll('button, a, input, select, [role="button"], .controls, .board, .tabbar, #topbar, #statBadge, #alertBanner, #followPanel, #freqCard, #trainCard.tc-sheet, #dwellPlate.show, #storyCap, .mt-tip, .maplibregl-ctrl')) {
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height || b.left >= r.right || b.right <= r.left || b.top >= r.bottom || b.bottom <= r.top) continue;
        if (el.checkVisibility && !el.checkVisibility({opacityProperty:true,visibilityProperty:true})) continue;
        if (el.matches('#trainCard.tc-sheet, #dwellPlate.show, #storyCap, .mt-tip')) { bad.push(el.id || el.className); continue; }
        const hit = document.elementFromPoint((Math.max(b.left,r.left)+Math.min(b.right,r.right))/2,
          (Math.max(b.top,r.top)+Math.min(b.bottom,r.bottom))/2);
        if (hit && el.contains(hit)) bad.push(el.id || el.className || el.tagName);
      }
      return bad;
    });
    assert.deepEqual(issues, [], tag + ' ' + issues.join(','));
  };
  try {
    await visit();
    if (mobile) {
      await press('#tabMore');
      await press('[data-act="musicpl"]');
    } else {
      await press('#musicChip');
    }
    await select('japanese-vocals');
    assert.equal(await p.locator('#musicPlBody').evaluate(el => el.scrollTop), 0);
    const lines = await p.evaluate(() => state.music.lyrics);
    assert.ok(lines.length > 1);
    const best = lines.reduce((a,b) => a.end - a.at > b.end - b.at ? a : b);
    await seek(best.at + .1);
    await expect('#mplLines', best);
    await shot('panel');
    assert.ok(await p.locator('#mplLyricsTg').evaluate(el => {
      const r=el.getBoundingClientRect();
      return r.height >= 44 && r.right <= innerWidth && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    await press('#mplLyricsTg');
    assert.equal(await p.locator('#mplLines').isVisible(), false);
    assert.equal(await p.evaluate(()=>localStorage.getItem('trainmap-music-lyrics')), '0');
    await press('#mplLyricsTg');
    await expect('#mplLines', best);
    await press('#musicPlX');
    await expect('#mapLyrics', best);
    await checkMap();
    await shot('map');
    if (mobile) {
      await press('#tabMore');
      await p.locator('#moreSheet').waitFor({state:'visible'});
      await p.waitForTimeout(150);
      const lyric = await p.locator('#mapLyrics').boundingBox();
      const drawer = await p.locator('#moreSheet').boundingBox();
      assert.ok(!await p.locator('#mapLyrics').isVisible() || lyric.y + lyric.height <= drawer.y ||
        lyric.x + lyric.width <= drawer.x || lyric.x >= drawer.x + drawer.width, '歌詞與抽屜重疊');
      await press('#moreClose');
    }
    await seek(lines.at(-1).at + .1);
    await expect('#mapLyrics',lines.at(-1));
    await seek(lines[0].at + .1);
    await expect('#mapLyrics',lines[0]);
    if (lines[0].at > 1) {
      await seek(.1);
      await expect('#mapLyrics',null);
      assert.ok(await p.locator('#mapLyrics').isHidden());
    }
    // 不靠 seek 事件，讓時鐘實際越過第二句。
    await seek(lines[1].at - .45);
    await expect('#mapLyrics',lines[1]);
    // 真實列車與完整資訊卡。全螢幕在桌面併入左欄，手機則會打開 .stage 之外的底部面板。
    await p.waitForFunction(() => state.ready && state.trains?.length, null, {timeout:30000});
    await seek(best.at + .1);
    await p.evaluate(() => {
      state.music.audio.playbackRate = .5;
      state.playing = false;
      setSimSec(12 * 3600);
      const tr = state.trains.find(t => t.sys === 'tra_sched' && t.stops.length > 12 && trainPos(t, state.simSec));
      if (!tr) throw new Error('缺少正午行駛中的台鐵班次');
      setFollow(tr, false, true);
      const banner = document.getElementById('alertBanner');
      banner.hidden = false; banner.textContent = '行車資訊';
    });
    await p.locator('#fpTrain').waitFor({state:'visible'});
    await checkMap();
    await shot('follow');
    if (mobile) {
      await press('#fpTrain');
      const card = p.locator('#trainCard.tc-sheet');
      await card.waitFor({state:'visible'});
      await checkMap();
      await shot('train');
      const before = await card.boundingBox();
      await p.mouse.move(width / 2, before.y + 6);
      await p.mouse.down();
      await p.mouse.move(width / 2, 20, {steps:6});
      await p.mouse.up();
      assert.ok((await card.boundingBox()).height > before.height, '列車面板應能往上拉');
      await checkMap();
      await shot('train-tall');
      if (width === 375) {
        await p.evaluate(() => flashRandomNextPlate(state.followTrain));
        await p.waitForFunction(() => getComputedStyle(document.getElementById('dwellPlate')).opacity === '1');
        await checkMap();
      }
      await press('#tcSheetClose');
      await card.waitFor({state:'hidden'});
    } else {
      await press('#fsFab');
      await p.locator('body.fs #followPanel #trainCard').waitFor({state:'visible'});
      await checkMap();
      await shot('train-fullscreen');
    }
    await checkMap();
    await p.evaluate(() => {
      document.getElementById('alertBanner').hidden = true;
      clearFollow();
      state.music.audio.playbackRate = 1;
      window.musicPlOpen();
    });
    await press('#mplPlay');
    await expect('#mplLines', null);
    await p.waitForFunction(()=>state.music.audio.paused);
    await press('#mplPlay');
    await p.waitForFunction(()=>!state.music.audio.paused);
    await press('#mplNext');
    await p.waitForFunction(()=>state.music.audio.currentTime > 0 && state.music.audio.readyState>=2);
    await select('travel-instrumentals');
    await expect('#mplLines', null);
    assert.ok(await p.locator('#mplLyrics').isHidden());
    await press('#musicPlX');
    assert.ok(await p.locator('#mapLyrics').isHidden());
    assert.deepEqual(errors, []);
    console.log('✓',tag);
  } catch (e) {
    await shot('failure');
    console.error(tag, await p.evaluate(() => {
      const m=state.music, a=m.audio;
      return [a.src,a.currentTime,a.paused,a.readyState,a.error?.message,document.body.className,
        document.getElementById('mapLyrics')?.outerHTML,document.getElementById('mplLines')?.outerHTML];
    }),errors);
    throw e;
  } finally { await ctx.close(); }
}
try {
  for (const engine of [chromium,webkit]) {
    const browser = await engine.launch({headless:true});
    try {
      for (const width of [375,1280,360,414,540,768]) {
        for (const theme of (width===375||width===1280 ? ['dark','light'] : ['light'])) {
          await check(browser,width,theme);
        }
      }
    } finally { await browser.close(); }
  }
} finally { server.close(); }
