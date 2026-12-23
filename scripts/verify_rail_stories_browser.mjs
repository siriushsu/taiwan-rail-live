#!/usr/bin/env node
// 沿線小故事（網站版）的瀏覽器驗收：真的跟一班車、撥到有故事的那一段，看字幕卡、試播邀請、配音、
// 車次卡那一列、沿途清單、車站看板那一列、全文卡、Esc 收面板、放空版位置、手機四寬度、英文介面不出現。
// 一律無視窗：Chromium 走 channel:'chrome' headless、另跑 WebKit。HTML 回應帶上 _headers 的正式 CSP，
// 這樣「配音從 tiles.railisland.tw 播」在本機也量得到 CSP 有沒有擋（本機 server 平常不送 CSP）。
// 用法：node scripts/verify_rail_stories_browser.mjs [--shots <資料夾>] [--engine chromium|webkit] [--base https://railisland.tw/]
//   --base：改開這個網址（出貨後對正式站收貨用；CSP 由該站自己送，/api 也是真的）。
//   配音要連外網抓 tiles.railisland.tw 的 mp3；抓不到時那一項記「沒量到」，不算紅。
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const opt = k => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
const SHOTS = opt('--shots');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const ONLY = opt('--engine');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.pbf': 'application/x-protobuf' };
const csp = /Content-Security-Policy:\s*(.+)/.exec(readFileSync(path.join(ROOT, '_headers'), 'utf8'))?.[1]?.trim();
if (!csp) { console.error('讀不到 _headers 的 CSP'); process.exit(1); }
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/data/rail_weather_notice.json') { res.setHeader('content-type', 'application/json'); return res.end('null'); }
  if (url.pathname.startsWith('/api/')) { res.setHeader('content-type', 'application/json'); return res.end('{}'); }
  let fp = path.join(ROOT, decodeURIComponent(url.pathname));
  if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!path.resolve(fp).startsWith(ROOT) || !existsSync(fp)) { res.statusCode = 404; return res.end('nf'); }
  const ext = path.extname(fp);
  res.setHeader('content-type', MIME[ext] || 'application/octet-stream');
  if (ext === '.html') res.setHeader('content-security-policy', csp);
  res.end(readFileSync(fp));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = opt('--base') || `http://127.0.0.1:${server.address().port}/`;
if (opt('--base')) console.log(`對 ${BASE} 驗收（不用本機 server）`);

const results = [];
const ok = (name, pass, detail) => { results.push({ name, pass: !!pass, detail }); console.log(`${pass ? '✓' : '✗'} ${name}${detail != null ? '  ' + (typeof detail === 'string' ? detail : JSON.stringify(detail)) : ''}`); };
const note = (name, detail) => { results.push({ name, pass: true, note: true, detail }); console.log(`· ${name}  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`); };

const ASK = JSON.parse(readFileSync(path.join(ROOT, 'data/rail_story_ask.json'), 'utf8'));
const STORY_ID = Object.fromEntries(JSON.parse(readFileSync(path.join(ROOT, 'data/rail_stories.json'), 'utf8')).map(s => [s.name, s.id]));
const T2173 = 12 * 3600 + 31 * 60 + 50; // 2173 開過三義、進三義–泰安第一則（verify_rail_stories 量過 12:31:45 開始）

async function boot(browser, { width, height, mobile, lang = 'zh-TW', storage = {}, url, podcastRoute }) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: !!mobile, hasTouch: !!mobile, locale: lang === 'en' ? 'en-US' : 'zh-TW', timezoneId: 'Asia/Taipei' });
  await context.addInitScript(s => { try { localStorage.setItem('trainmap-howto-seen', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } catch (e) {} }, storage);
  if (podcastRoute) await context.route('**/data/podcast_links.json', podcastRoute);
  const page = await context.newPage();
  const errors = [], cspHits = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { const t = m.text(); if (/Content Security Policy|Refused to load/i.test(t)) cspHits.push(t.slice(0, 200)); });
  await page.goto(BASE + (url || `?g=all&train=2173&t=12:31&lang=${lang}`), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state === 'object' && state.ready && window.RailStoriesUI, null, { timeout: 90000 });
  return { context, page, errors, cspHits };
}
async function followAt(page, train, sec) {
  await page.waitForFunction(t => state.followTrain && String(state.followTrain.train) === t, train, { timeout: 60000 }).catch(() => {});
  await page.evaluate(({ train, sec }) => {
    if (!state.followTrain || String(state.followTrain.train) !== train) { const tr = findTrain(train); if (tr) setFollow(tr); }
    state.playing = false; setSimSec(sec);
  }, { train, sec });
}
// 字幕卡跟哪些常駐介面重疊（面積 > 4px² 才算），回傳重疊的選擇器
async function overlaps(page, sel = '#storyCap') {
  await page.waitForTimeout(2200); // 字幕每秒照版面重排一次；剛切模式時旁邊的卡還在變高，等兩拍再量
  return page.evaluate(sel => {
    const cap = document.querySelector(sel);
    if (!cap || cap.hidden) return { hidden: true };
    const c = cap.getBoundingClientRect();
    const hits = [];
    const qs = ['#randBtn', '.controls', '#followPanel', '#freqCard', '#trainCard', '#statBadge', '#mapActions > *', '#followLockBtn', '#viewSettingsBtn',
      '#viewDock .view-rail', '.board:not([hidden])', '#tabBar', '.tabbar', '#mobileTabs'];
    for (const q of qs) for (const e of document.querySelectorAll(q)) {
      if (e === cap || e.hidden || e.closest('[hidden]')) continue;
      const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || +cs.opacity === 0) continue;
      const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
      const ix = Math.min(c.right, r.right) - Math.max(c.left, r.left), iy = Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top);
      if (ix > 2 && iy > 2) hits.push(q + (e.id ? '#' + e.id : '') + ` ${Math.round(ix)}×${Math.round(iy)}`);
    }
    const inView = c.left >= -1 && c.top >= -1 && c.right <= innerWidth + 1 && c.bottom <= innerHeight + 1;
    // 「隨機跟隨」上面在 12/1～1/6 還疊著「找聖誕老人」：量兩顆裡比較高的那一顆
    const rbr = ['#randBtn', '#santaBtn'].map(q => document.querySelector(q)).filter(e => e && !e.hidden).map(e => e.getBoundingClientRect()).filter(r => r.height).sort((a, b) => a.top - b.top)[0] || null;
    const badge = document.querySelector('#statBadge'), br = badge ? badge.getBoundingClientRect() : null;
    const ctl = document.querySelector('.controls'), cr = ctl ? ctl.getBoundingClientRect() : null;
    const fp = document.querySelector('#followPanel'), fr = fp && !fp.hidden ? fp.getBoundingClientRect() : null;
    return { hits, inView, cap: [c.left, c.top, c.right, c.bottom].map(Math.round), randTop: rbr && rbr.height ? Math.round(rbr.top) : null,
      badgeBottom: br && br.height ? Math.round(br.bottom) : null, ctlTop: cr && cr.height ? Math.round(cr.top) : null, fpTop: fr && fr.height ? Math.round(fr.top) : null,
      cls: cap.className, overflow: document.documentElement.scrollWidth - innerWidth };
  }, sel);
}
const capInfo = page => page.evaluate(() => {
  const el = document.getElementById('storyCap'); const S = window.RailStoriesUI._s;
  return { visible: !!el && !el.hidden, name: el?.querySelector('.sc-name')?.textContent || '', text: el?.querySelector('.sc-text')?.textContent || '',
    ask: !!el && !el.querySelector('.sc-ask').hidden, trial: !!S.play?.trial, voice: !!S.play?.voice, playing: !!S.play,
    story: S.play?.pass?.story?.id || null, auto: S.auto, invite: localStorage.getItem('trainmap-story-invite'), autoKey: localStorage.getItem('trainmap-story-auto') };
});
const waitCap = (page, ms = 15000, amb = null) => page.waitForFunction(amb => { const el = document.getElementById('storyCap');
  return el && !el.hidden && window.RailStoriesUI._s.play && (amb == null || el.classList.contains('sc-ambient') === amb); }, amb, { timeout: ms }).then(() => true, () => false);
// 放空：先切跟車視角進場，再換成要量的那班、停鐘撥到有故事的時刻（自動導覽會換車，所以關掉）
async function enterAmbient(page, sec) {
  await page.evaluate(() => { setAmbientStyle('follow'); setAmbient(true); });
  await page.waitForTimeout(800);
  await page.evaluate(sec => { setAutoTour(false); const tr = findTrain('2173'); if (tr) setFollow(tr, true); state.playing = false; setSimSec(sec); }, sec);
}
const near = (a, b, gap) => a != null && b != null && a <= b && b - a <= gap; // a 在 b 的上方（或左方）、相距不超過 gap
const shot = async (page, name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png') }); };

async function desktop(browser, E) {
  const W = 1440, H = 900;
  const { context, page, errors, cspHits } = await boot(browser, { width: W, height: H });
  await followAt(page, '2173', T2173);
  // 車次卡那一列
  const tc = await page.waitForFunction(() => { const e = document.getElementById('tcStories'); return e && !e.hidden && e.textContent; }, null, { timeout: 30000 }).then(h => h.jsonValue(), () => '');
  ok(`${E} 電腦 車次卡「沿途故事」列`, /沿途故事\s*82 則/.test(tc), tc);
  // 第一次跟車＝試播一則、只出字、下面有邀請
  const got = await waitCap(page);
  const c1 = await capInfo(page);
  ok(`${E} 電腦 第一次跟車試播（只出字＋邀請）`, got && c1.trial && c1.ask && !c1.voice && c1.invite === '1', c1);
  const lab = await page.evaluate(() => { const p = window.RailStoriesUI._s.play, el = document.querySelector('#storyCap .sc-name');
    return { index: p?.index, label: el?.textContent, want: p ? (p.index === 0 ? p.pass.tag : p.pass.story.name) : null }; });
  ok(`${E} 電腦 字幕上面小字：名稱那一頁放地點與哪側看得到、之後放名稱（同 App）`, lab.label && lab.label === lab.want, lab);
  const o1 = await overlaps(page);
  ok(`${E} 電腦跟車 字幕緊貼「隨機跟隨」上面、不壓任何介面`, !o1.hidden && o1.hits.length === 0 && o1.inView && near(o1.cap[3], o1.randTop, 24) && !/sc-mobile|sc-ambient/.test(o1.cls), o1);
  await shot(page, `${E}-desktop-follow-trial`);
  // 打開＝開關打開、這一則從頭念（念不念得出來要看外網）
  await page.locator('#storyCap .sc-ask .yes').click();
  const c2 = await capInfo(page);
  ok(`${E} 電腦 按「打開」→ 開關開、這一則從頭、不再是試播`, c2.auto && c2.autoKey === '1' && c2.invite === 'done' && c2.playing && !c2.trial && c2.story === c1.story, c2);
  const rowOn = await page.evaluate(() => { const r = document.getElementById('storyRow'); return r && r.getAttribute('aria-checked'); });
  ok(`${E} 電腦 觀看設定那一列跟著變成開`, rowOn === 'true', rowOn);
  const voice = await page.waitForFunction(() => window.RailStoriesUI._s.play?.voice, null, { timeout: 20000 }).then(() => true, () => false);
  const a = await page.evaluate(() => { const au = window.RailStoriesUI._s.audio; return au ? { src: au.currentSrc || au.src, rs: au.readyState, err: au.error && au.error.code, dur: au.duration } : null; });
  if (voice) ok(`${E} 電腦 配音從 tiles.railisland.tw 播起來、字幕改跟著聲音`, /^https:\/\/tiles\.railisland\.tw\/rail-stories\/voice\//.test(a?.src || '') && cspHits.length === 0, { a, cspHits });
  else note(`${E} 電腦 配音沒播起來（可能是無視窗沒有音效裝置或連不到外網）`, { a, cspHits });
  if (cspHits.length) ok(`${E} 電腦 沒有 CSP 擋下任何東西`, false, cspHits);
  await shot(page, `${E}-desktop-follow-voice`);
  // 沿途清單
  await page.locator('#tcStories').click();
  const list = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { open: !p.hidden, title: p.querySelector('h3')?.textContent, n: p.querySelectorAll('.sp-li').length,
    now: p.querySelectorAll('.sp-li.now').length, past: p.querySelectorAll('.sp-li.past').length, cap: !document.getElementById('storyCap').hidden }; });
  ok(`${E} 電腦 沿途清單 82 則、有「現在」、字幕先收起`, list.open && list.n === 82 && list.now >= 1 && !list.cap, list);
  await shot(page, `${E}-desktop-list`);
  await page.locator('#storyPanel .sp-seg button[data-seen="1"]').click();
  const seen = await page.evaluate(() => ({ n: document.querySelectorAll('#storyPanel .sp-li').length, want: window.RailStoriesUI._s.follow.seenCount }));
  ok(`${E} 電腦 「車上看得到」篩選`, seen.n === seen.want && seen.n > 0 && seen.n < 82, seen);
  await page.locator('#storyPanel .sp-li').first().click();
  const card = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { name: p.querySelector('.sp-name')?.textContent, text: (p.querySelector('.sp-text')?.textContent || '').length, src: p.querySelectorAll('.sp-src a').length, foot: p.querySelector('.sp-foot')?.textContent }; });
  ok(`${E} 電腦 全文卡（名稱、全文、出處連結、回清單）`, card.name && card.text > 20 && card.src >= 1 && /沿途 82 則故事/.test(card.foot || ''), card);
  await shot(page, `${E}-desktop-card`);
  await page.locator('#storyPanel .sp-foot').click();
  const back = await page.evaluate(() => document.querySelectorAll('#storyPanel .sp-li').length);
  ok(`${E} 電腦 從全文卡回到清單（保留篩選）`, back === seen.n, back);
  await page.locator('#storyPanel .sp-li').first().focus();
  await page.keyboard.press('Escape');
  const esc = await page.evaluate(() => document.getElementById('storyPanel').hidden);
  ok(`${E} 電腦 Esc 收起故事面板`, esc, esc);
  // 車站看板那一列：挑一站有好幾則（開清單）、一站只有一則（同 App 直接開全文）
  const stns = await page.evaluate(() => {
    const S = window.RailStoriesUI._s, n = new Map();
    for (const x of S.books.zh.stories) if (x.system === 'tra_sched' && x.stations.length === 1) n.set(x.stations[0], (n.get(x.stations[0]) || 0) + 1);
    const all = [...n.entries()];
    return { many: all.sort((a, b) => b[1] - a[1])[0], one: all.find(e => e[1] === 1) };
  });
  const openStn = name => page.evaluate(name => {
    const alt = name.replace(/台/g, '臺');
    const ln = state.trackLines.find(l => l.sys === 'tra_sched' && l.stations.some(x => x.name === name || x.name === alt));
    const x = ln && ln.stations.find(v => v.name === name || v.name === alt);
    openBoard({ name: x ? x.name : name, sys: 'tra_sched', lat: x ? x.lat : 24.44, lon: x ? x.lon : 120.74 });
  }, name);
  const browText = () => page.waitForFunction(() => { const b = document.querySelector('#board:not([hidden]) .story-brow'); return b && b.textContent; }, null, { timeout: 15000 }).then(h => h.jsonValue(), () => '');
  await openStn(stns.many[0]);
  const brow = await browText();
  // 跟車中字幕還在播時開看板：面板一換手字幕就要讓開，不能等下一秒的重排（量 0.2 秒時）
  const quick = await page.evaluate(async () => {
    await new Promise(r => setTimeout(r, 200));
    const cap = document.getElementById('storyCap'), bd = document.getElementById('board');
    if (!cap || cap.hidden || !window.RailStoriesUI._s.play) return { noCap: true };
    const a = cap.getBoundingClientRect(), b = bd.getBoundingClientRect();
    return { capRight: Math.round(a.right), boardLeft: Math.round(b.left), overlap: a.right > b.left + 2 && a.bottom > b.top && a.top < b.bottom };
  });
  if (quick.noCap) note(`${E} 電腦 開看板時字幕剛好沒在播，沒量到讓位速度`, quick);
  else ok(`${E} 電腦 開看板 0.2 秒內字幕就讓開看板`, !quick.overlap, quick);
  ok(`${E} 電腦 車站看板「這站的故事」列（${stns.many[0]}，${stns.many[1]} 則）`, brow.includes('這站的故事') && brow.includes(stns.many[1] + ' 則'), brow);
  await shot(page, `${E}-desktop-board`);
  await page.locator('#board .story-brow').click();
  const sv = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { open: !p.hidden, board: !document.getElementById('board').hidden, title: p.querySelector('h3')?.textContent, n: p.querySelectorAll('.sp-li').length }; });
  ok(`${E} 電腦 這站的故事清單（看板讓位）`, sv.open && !sv.board && sv.n === stns.many[1] && sv.title.includes(stns.many[0] + '站的故事'), sv);
  await page.locator('#storyPanel .sp-li').first().click();
  await page.locator('#storyPanel .sp-foot[data-back="stn"]').click();
  await page.locator('#storyPanel .sp-foot[data-back="board"]').click();
  const reb = await page.evaluate(() => ({ board: !document.getElementById('board').hidden, story: !document.getElementById('storyPanel').hidden }));
  ok(`${E} 電腦 全文卡 → 這站的故事 → 回看板`, reb.board && !reb.story, reb);
  await openStn(stns.one[0]);
  const brow1 = await browText();
  await page.locator('#board .story-brow').click();
  const one = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { name: p.querySelector('.sp-name')?.textContent, foot: p.querySelector('.sp-foot')?.textContent }; });
  ok(`${E} 電腦 只有一則的站（${stns.one[0]}）直接開全文、可回看板`, !!one.name && brow1.includes(one.name) && /回.*看板/.test(one.foot || ''), { brow1, one });
  await page.locator('#storyPanel .sp-foot[data-back="board"]').click();
  ok(`${E} 電腦 全文卡 → 回看板`, await page.evaluate(() => !document.getElementById('board').hidden && document.getElementById('storyPanel').hidden));
  ok(`${E} 電腦 沒有 pageerror`, errors.length === 0, errors.slice(0, 3));
  await context.close();
}

// 從竹崎車站看板進全文卡；故障只攔截這個 context 的連結表。
async function podcast(browser, E, width, failure) {
  const mobile = width < 1000;
  let intercepted = false;
  const { context, page, errors } = await boot(browser, {
    width, height: mobile ? 844 : 900, mobile, url: '?g=all&t=12:31&lang=zh-TW',
    podcastRoute: failure ? route => {
      intercepted = true;
      return failure === 'offline' ? route.abort() : route.fulfill({ contentType: 'application/json', body: '{' });
    } : null,
  });
  try {
    const activate = locator => mobile ? locator.tap() : locator.click();
    const panel = page.locator('#storyPanel');
    const links = panel.locator('.sp-podcast a');
    const more = panel.getByRole('button', { name: '再看 3 集', exact: true });
    await page.waitForFunction(() => !!RailStoriesUI._s.books.zh);
    await page.evaluate(() => {
      const line = state.trackLines.find(l => l.sys === 'afr_sched' && l.stations.some(s => s.name === '竹崎'));
      const station = line.stations.find(s => s.name === '竹崎');
      openBoard({ ...station, sys: line.sys });
    });
    const openCard = async () => {
      await activate(page.locator('#board .story-brow'));
      await panel.locator('.sp-text').waitFor();
      assert.equal(await panel.locator('.sp-name').innerText(), '竹崎車站');
      assert.ok(await panel.locator('.sp-src a').count() > 0);
      await panel.locator('.sp-ask').waitFor({ timeout: 6000 });
      assert.equal(await panel.locator('.sp-text + .sp-ask p').innerText(), ASK[STORY_ID['竹崎車站']]); // 接在全文下面、延伸收聽與出處上面
    };
    await openCard();
    if (failure) {
      assert.ok(intercepted, '已實際攔截節目表請求');
      assert.equal(await panel.locator('.sp-podcast').count(), 0);
    } else {
      await panel.getByRole('heading', { name: '延伸收聽：歡迎來到軌世界', exact: true }).waitFor({ timeout: 6000 });
      const labels = () => links.evaluateAll(rows => rows.map(row => Number(/EP(\d+)/.exec(row.textContent)[1])));
      assert.deepEqual(await labels(), [144, 134, 133]);
      assert.equal(await links.first().getAttribute('aria-label'), '歡迎來到軌世界 EP144 軌世界精選精華三：登山傳奇．始於竹崎');
      assert.ok((await links.first().textContent()).includes('EP144　精華回顧竹崎車站與林鐵職人'));
      assert.ok((await links.first().textContent()).includes('2023-08-11・25 分'));
      await more.scrollIntoViewIfNeeded();
      if (SHOTS && (width === 390 || !mobile)) {
        await panel.evaluate(el => {
          const top = el.querySelector('h3').getBoundingClientRect().bottom + 6;
          el.scrollTop += el.querySelector('.sp-podcast').getBoundingClientRect().top - top;
        });
        await shot(page, E + '-podcast-' + width);
      }
      await activate(more);
      await page.waitForTimeout(1200); // 跨過故事介面的更新週期
      assert.deepEqual(await labels(), [144, 134, 133, 132, 131, 55]);
      assert.ok(await links.evaluateAll(rows => rows.every(a => a.href.startsWith('https://player.soundon.fm/') &&
        a.target === '_blank' && a.relList.contains('noopener') && a.relList.contains('noreferrer'))));
      for (const link of await links.all()) {
        // WebKit 的 scrollIntoViewIfNeeded 會讓一整列停在黏住的卡頭下；捲到面板中央再實測命中。
        const target = await link.evaluate(async a => {
          a.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
          await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          const r = a.getBoundingClientRect();
          const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { label: a.getAttribute('aria-label'), height: r.height, inView: r.left >= 0 && r.right <= innerWidth, hit: a.contains(hit) };
        });
        assert.ok(target.height >= 44 && target.inView && target.hit, '整列連結可觸控 ' + JSON.stringify(target));
      }
      if (width === 390) {
        const firstUrl = await links.first().getAttribute('href');
        await context.route(firstUrl, route => route.fulfill({ contentType: 'text/plain', body: 'SoundOn' }));
        const [episodePage] = await Promise.all([page.waitForEvent('popup'), activate(links.first())]);
        await episodePage.waitForURL(firstUrl);
        assert.equal(await episodePage.evaluate(() => window.opener === null), true);
        await episodePage.close();
      }
      await activate(panel.locator('[data-back="board"]'));
      await openCard();
      assert.deepEqual(await labels(), [144, 134, 133]);
    }
    assert.deepEqual(errors, []);
    ok(E + ' 竹崎 ' + width + (failure ? ' 節目表 ' + failure + ' 仍可讀故事與出處' : ' 集數、展開、讀屏與操作'), true);
  } finally { await context.close(); }
}

// 英文介面（多語之後英日韓也有故事卡）：竹崎故事卡照常開、但沒有「延伸收聽」，也不載節目表（同 App 只在中文介面出現）。
async function podcastEnglish(browser, E) {
  const { context, page, errors } = await boot(browser, { width: 1440, height: 900, lang: 'en', url: '?g=all&t=12:31&lang=en' });
  try {
    const panel = page.locator('#storyPanel');
    await page.waitForFunction(() => !!RailStoriesUI._s.books.en, null, { timeout: 30000 });
    await page.evaluate(() => {
      const line = state.trackLines.find(l => l.sys === 'afr_sched' && l.stations.some(s => s.name === '竹崎'));
      const station = line.stations.find(s => s.name === '竹崎');
      openBoard({ ...station, sys: line.sys });
    });
    await page.locator('#board .story-brow').click();
    await panel.locator('.sp-text').waitFor();
    await page.waitForTimeout(1500); // 中文介面這段時間內節目表早就到了
    const r = await page.evaluate(() => ({ name: document.querySelector('#storyPanel .sp-name')?.textContent || '', text: (document.querySelector('#storyPanel .sp-text')?.textContent || '').length,
      src: document.querySelectorAll('#storyPanel .sp-src a').length, podcast: document.querySelectorAll('#storyPanel .sp-podcast').length,
      ask: document.querySelectorAll('#storyPanel .sp-ask').length,
      req: performance.getEntriesByType('resource').some(x => /podcast_links|rail_story_ask/.test(x.name)), podcasts: RailStoriesUI._s.podcasts }));
    ok(E + ' 英文介面 竹崎故事卡照常開、出處還在，沒有延伸收聽與「聽完說說看」、兩份資料都不載', r.text > 0 && r.src > 0 && r.podcast === 0 && r.ask === 0 && !r.req && r.podcasts === null && errors.length === 0, { ...r, errors: errors.slice(0, 3) });
  } finally { await context.close(); }
}

async function podcastCredits(browser, E) {
  const { context, page } = await boot(browser, { width: 390, height: 844, mobile: true, url: '?lang=zh-TW&t=12:31' });
  try {
    const showUrl = 'https://player.soundon.fm/p/4efe3bd7-e1c9-471d-8d8f-64cf0c5ae3b0';
    await page.locator('#tabMore').tap();
    await page.locator('#msAbout summary').filter({ hasText: '資料來源與授權' }).tap();
    const link = page.locator('#msAbout a').filter({ hasText: '歡迎來到軌世界（SoundOn）' });
    await link.scrollIntoViewIfNeeded();
    assert.equal(await link.getAttribute('href'), showUrl);
    assert.match(await link.locator('xpath=ancestor::li').innerText(), /胡皓宸.*經主持人同意列出/);
    await shot(page, E + '-podcast-more-sources');
    for (const [lang, label] of [['en', 'Podcast'], ['ja', '番組'], ['ko', '팟캐스트']]) {
      await page.goto(BASE + '?g=all&t=12:31&lang=' + lang, { waitUntil: 'domcontentloaded' });
      const credit = page.locator('#podcastDataCredit');
      await page.waitForFunction(label => state.ready && document.querySelector('#podcastDataCredit .d')?.textContent === label, label);
      assert.match(await credit.textContent(), /胡皓宸/);
      assert.equal(await credit.locator('a').getAttribute('href'), showUrl);
      assert.equal(await page.evaluate(() => RailStoriesUI._s.podcasts), null); // 英日韓介面不載節目表
    }
    await page.setViewportSize({ width: 1000, height: 850 });
    for (const pathname of ['data-sources/', 'en/', 'ja/', 'ko/', 'ko/data-sources/']) {
      await page.goto(new URL(pathname === 'data-sources/' ? pathname + '?lang=zh-TW' : pathname, BASE).href);
      const row = page.locator('.fact-row').filter({ has: page.locator('a[href="' + showUrl + '"]') });
      assert.match(await row.innerText(), /胡皓宸/);
      if (pathname === 'data-sources/') {
        await row.scrollIntoViewIfNeeded();
        await shot(page, E + '-podcast-data-sources');
      }
    }
    ok(E + ' 更多與中英日韓來源頁的署名、SoundOn 連結', true);
  } finally { await context.close(); }
}

async function desktopAmbient(browser, E) {
  const { context, page, errors } = await boot(browser, { width: 1440, height: 900, storage: { 'trainmap-story-auto': '1', 'trainmap-story-invite': 'done' } });
  await followAt(page, '2173', T2173);
  await enterAmbient(page, T2173 + 120);
  const got = await waitCap(page, 20000, true);
  const o = await overlaps(page);
  const pe = await page.evaluate(() => getComputedStyle(document.getElementById('storyCap')).pointerEvents);
  ok(`${E} 電腦放空 開關開著會播、緊貼站台帶上面、不吃點擊、不壓介面`, got && /sc-ambient/.test(o.cls) && pe === 'none' && o.hits.length === 0 && o.inView && near(o.cap[3], o.ctlTop, 24),
    Object.assign({ pe }, o));
  await shot(page, `${E}-desktop-ambient`);
  // 群車視角不播
  await page.evaluate(() => setAmbientStyle('hotspot'));
  await page.waitForTimeout(2500);
  const hot = await capInfo(page);
  ok(`${E} 電腦放空 切到群車就停`, !hot.playing && !hot.visible, hot);
  ok(`${E} 電腦放空 沒有 pageerror`, errors.length === 0, errors.slice(0, 3));
  await context.close();
}

async function mobileCase(browser, E, width) {
  const height = width >= 768 ? 1024 : 812;
  const { context, page, errors } = await boot(browser, { width, height, mobile: true });
  await followAt(page, '2173', T2173);
  const got = await waitCap(page, 20000);
  const c = await capInfo(page);
  const o = await overlaps(page);
  const isMob = await page.evaluate(() => matchMedia(MOBILE_MQ).matches);
  const posOk = isMob ? near(o.badgeBottom, o.cap[1], 24) : near(o.cap[3], o.randTop, 24);
  ok(`${E} ${width}px 跟車試播出現、位置對、不壓介面、沒有橫向捲動`, got && c.trial && o.hits.length === 0 && o.inView && posOk && o.overflow <= 0, Object.assign({ isMob }, o));
  await shot(page, `${E}-m${width}-follow`);
  // 真觸控點「不用」＝不再問
  await page.locator('#storyCap .sc-ask .no').tap();
  const c2 = await capInfo(page);
  ok(`${E} ${width}px 點「不用」收起、不再問`, !c2.visible && c2.invite === 'done' && !c2.auto, c2);
  // 放空（開關打開）：手機在左下合併卡上面
  await context.close();
  const b = await boot(browser, { width, height, mobile: true, storage: { 'trainmap-story-auto': '1', 'trainmap-story-invite': 'done' } });
  await followAt(b.page, '2173', T2173);
  await enterAmbient(b.page, T2173 + 120);
  const got2 = await waitCap(b.page, 20000, true);
  const o2 = await overlaps(b.page);
  const pos2 = isMob ? near(o2.cap[3], o2.fpTop, 24) : near(o2.cap[3], o2.ctlTop, 24);
  ok(`${E} ${width}px 放空 字幕緊貼左下卡上面、不壓介面`, got2 && /sc-ambient/.test(o2.cls) && o2.hits.length === 0 && o2.inView && pos2, o2);
  await shot(b.page, `${E}-m${width}-ambient`);
  ok(`${E} ${width}px 沒有 pageerror`, errors.length === 0 && b.errors.length === 0, errors.concat(b.errors).slice(0, 3));
  await b.context.close();
}

// 英日韓介面（2026-11-29 起）：故事照介面語言的譯稿，配音照語言的預設聲音（同 App 2.1.1）。
const HAN = /[㐀-鿿]/;
const capLang = page => page.evaluate(() => { const S = window.RailStoriesUI._s, el = document.getElementById('storyCap');
  return { name: el?.querySelector('.sc-name')?.textContent || '', text: el?.querySelector('.sc-text')?.textContent || '', lang: el?.lang || '',
    cap: S.play?.cap?.story?.lang || null, story: S.play?.pass?.story?.id || null, src: S.audio ? (S.audio.currentSrc || S.audio.src) : '' }; });
async function english(browser, E) {
  for (const [lang, voice, script] of [['en', 'en_sulafat', /[A-Za-z]/], ['ja', 'ja_sadachbia', /[぀-ヿ]/], ['ko', 'ko_sulafat', /[가-힯]/]]) {
    const { context, page, errors } = await boot(browser, { width: 1440, height: 900, lang, storage: { 'trainmap-story-invite': 'done', 'trainmap-story-auto': '1' } });
    // 先開關一次「更多」＝真的使用者手勢，進故事路段時才會接配音
    for (let i = 0; i < 2; i++) await page.locator('#toolsFab').click({ timeout: 5000 }).catch(() => {});
    await followAt(page, '2173', T2173);
    const tc = await page.waitForFunction(() => { const e = document.getElementById('tcStories'); return e && !e.hidden && e.textContent; }, null, { timeout: 30000 }).then(h => h.jsonValue(), () => '');
    const got = await waitCap(page);
    const c = await capLang(page);
    const r = await page.evaluate(() => ({ row: (() => { const e = document.getElementById('storyRow'); return !!e && !e.hidden && e.textContent; })(),
      help: HELP_GROUPS.flatMap(g => g.secs).filter(helpSecOk).some(s => s.key === 'stories'), books: Object.keys(window.RailStoriesUI._s.books) }));
    const inLang = t => !!t && script.test(t) && (lang === 'ja' || !HAN.test(t)); // 日文本來就有漢字：ja 看有沒有假名，en／ko 不准有漢字
    ok(`${E} ${lang} 介面 車次卡列、字幕、觀看設定列、說明中心都有`, inLang(tc) && got && inLang(r.row) && r.help && r.books.includes(lang), { tc, row: r.row, help: r.help, books: r.books });
    ok(`${E} ${lang} 字幕是${lang}譯稿`, c.cap === lang && c.lang === lang && inLang(c.name + c.text), c);
    await shot(page, `${E}-${lang}-follow`);
    const voiced = await page.waitForFunction(() => window.RailStoriesUI._s.play?.voice, null, { timeout: 20000 }).then(() => true, () => false);
    const v = await capLang(page);
    if (voiced) ok(`${E} ${lang} 配音用 ${voice}`, v.src.includes('/rail-stories/voice/' + voice + '/'), v.src);
    else note(`${E} ${lang} 配音沒播起來（無視窗沒有音效裝置或連不到外網）；音檔網址`, v.src || '(還沒指定)');
    await page.locator('#tcStories').click();
    const list = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { open: !p.hidden, title: p.querySelector('h3')?.textContent || '', n: p.querySelectorAll('.sp-li').length, text: p.textContent }; });
    const han = lang === 'ja' ? [] : [...new Set(list.text.match(/[㐀-鿿]+/g) || [])].slice(0, 8);
    ok(`${E} ${lang} 沿途清單 82 則、${lang === 'ja' ? '標題是日文' : '沒有中文'}`, list.open && list.n === 82 && inLang(list.title) && han.length === 0, { title: list.title, n: list.n, han });
    await shot(page, `${E}-${lang}-list`);
    await page.locator('#storyPanel .sp-li').first().click();
    const card = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { name: p.querySelector('.sp-name')?.textContent || '', text: p.querySelector('.sp-text')?.textContent || '', src: p.querySelectorAll('.sp-src a').length, foot: p.querySelector('.sp-foot')?.textContent || '' }; });
    ok(`${E} ${lang} 故事卡全文是譯稿、出處還在`, inLang(card.name + card.text + card.foot) && card.src > 0, { name: card.name, len: card.text.length, src: card.src, foot: card.foot });
    await shot(page, `${E}-${lang}-card`);
    ok(`${E} ${lang} 介面 沒有 pageerror`, errors.length === 0, errors.slice(0, 3));
    await context.close();
  }
}

// 朗讀與字幕的語言跟介面分開（同 App 2.1.1）：中文介面、念日文、字幕英文；再從「更多」那兩列改。
async function langs(browser, E, width = 1440) {
  const mobile = width < 768;
  const { context, page, errors } = await boot(browser, { width, height: mobile ? 812 : 900, mobile,
    storage: { 'trainmap-story-invite': 'done', 'trainmap-story-auto': '1', 'trainmap-story-voice-lang': 'ja', 'trainmap-story-caption-lang': 'en' } });
  await followAt(page, '2173', T2173);
  await waitCap(page);
  const c1 = await capLang(page);
  const tc = await page.evaluate(() => document.getElementById('tcStories')?.textContent || '');
  ok(`${E} ${width}px 中文介面＋英文字幕：字幕英文、車次卡列照中文`, c1.cap === 'en' && /[A-Za-z]/.test(c1.text) && !HAN.test(c1.name + c1.text) && /沿途故事/.test(tc), { c1, tc });
  // 「更多」面板那兩列
  await page.evaluate(() => document.getElementById('toolsFab').click());
  await page.waitForTimeout(600);
  const rows = await page.evaluate(() => [...document.querySelectorAll('.story-lang-row')].map(r => { const b = r.getBoundingClientRect(), seg = r.querySelector('.seg').getBoundingClientRect();
    return { id: r.id, hidden: r.hidden, after: r.previousElementSibling?.dataset?.act || r.previousElementSibling?.id, title: r.querySelector('b')?.textContent, on: r.querySelector('button.on')?.dataset.storyLang,
      labels: [...r.querySelectorAll('button')].map(x => x.textContent).join('/'), w: Math.round(b.width), segRight: Math.round(seg.right), rowRight: Math.round(b.right), h: Math.round(b.height) }; }));
  const overflow = await page.evaluate(() => { const m = document.getElementById('moreSheet'); return m.scrollWidth - m.clientWidth; });
  ok(`${E} ${width}px 「更多」→「語言」下面兩列：朗讀＝日文、字幕＝英文，按鈕不超出列`, rows.length === 2 && rows[0].after === 'language' && rows[1].after === 'storyVoiceRow'
    && rows[0].on === 'ja' && rows[1].on === 'en' && rows.every(r => !r.hidden && r.labels === '中文/英文/日文/韓文' && r.segRight <= r.rowRight) && overflow <= 0, { rows, overflow });
  await page.evaluate(() => document.getElementById('storyVoiceLangRow').scrollIntoView({ block: 'center' }));
  await shot(page, `${E}-m${width}-more-langs`);
  // 字幕改韓文：正在播的這一則照韓文從頭
  await page.locator('#storyCaptionLangRow button[data-story-lang="ko"]').click();
  await page.waitForTimeout(1500);
  const c2 = await capLang(page);
  ok(`${E} ${width}px 字幕改韓文 → 同一則改韓文從頭、存進設定`, c2.cap === 'ko' && c2.story === c1.story && /[가-힯]/.test(c2.text)
    && await page.evaluate(() => localStorage.getItem('trainmap-story-caption-lang')) === 'ko', c2);
  // 字幕改回中文（跟介面一樣）：鍵刪掉、之後跟著介面走
  await page.locator('#storyCaptionLangRow button[data-story-lang="zh"]').click();
  await page.waitForTimeout(1500);
  const c3 = await capLang(page), k3 = await page.evaluate(() => localStorage.getItem('trainmap-story-caption-lang'));
  ok(`${E} ${width}px 字幕選回中文 → 鍵刪掉、字幕中文`, c3.cap === 'zh' && k3 === null && HAN.test(c3.text), { c3, k3 });
  // ── 12-07：換朗讀的語言／聲音時，正在念的那一則從這一頁改用新的接著念（不插試聽、不從頭）；沒在念才念一句試聽 ──
  // 記下每一次 play() 的音檔
  await page.evaluate(() => { window.__plays = []; const o = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__plays.push(this.src || this.currentSrc); return o.apply(this, arguments); }; }); // src 屬性＝這一次要播的；currentSrc 要等載入才更新
  const plays = () => page.evaluate(() => window.__plays.splice(0).filter(u => !u.startsWith('data:')));
  const voiceNow = () => page.evaluate(() => { const S = window.RailStoriesUI._s, a = S.audio, p = S.play;
    return { story: p?.pass?.story?.id || null, voice: !!p?.voice, index: p ? p.index : -1, prev: !!S.prev, src: a ? a.src : '', paused: a ? a.paused : true, t: a ? a.currentTime : 0,
      from: p && p.cuts ? window.RailStories.voicePageStart(p.cuts, p.index) : -1 }; });
  const vrow = () => page.evaluate(() => { const r = document.getElementById('storyVoiceRow'); if (!r) return null; const b = r.getBoundingClientRect(), seg = r.querySelector('.seg').getBoundingClientRect();
    const m = document.getElementById('moreSheet');
    return { hidden: r.hidden, after: r.previousElementSibling?.id, next: r.nextElementSibling?.id, title: r.querySelector('.sv-title')?.textContent, tag: r.querySelector('.sv-pass')?.textContent,
      on: r.querySelector('button.on')?.dataset.storyVoice, labels: [...r.querySelectorAll('button')].map(x => x.textContent).join('/'),
      segLeft: Math.round(seg.left), segRight: Math.round(seg.right), rowLeft: Math.round(b.left), rowRight: Math.round(b.right), overflow: m.scrollWidth - m.clientWidth }; });
  const fits = r => r && !r.hidden && r.segLeft >= r.rowLeft && r.segRight <= r.rowRight && r.overflow <= 0;
  const plusOpen = () => page.evaluate(() => { const m = document.getElementById('plusModal'); return !!m && !m.hidden; });
  // 等日文那一則念過名稱那一頁（第 2 頁以後），才看得出「接著念」不是「從頭」
  await page.waitForFunction(() => { const p = window.RailStoriesUI._s.play; return p && p.voice && p.index >= 1; }, null, { timeout: 30000 }).catch(() => {});
  const b4 = await voiceNow();
  await plays();
  await page.locator('#storyVoiceLangRow button[data-story-lang="en"]').click();
  await page.waitForFunction(() => { const S = window.RailStoriesUI._s; return S.audio && /\/en_sulafat\//.test(S.audio.currentSrc || S.audio.src) && !S.audio.paused && S.audio.currentTime > 0; }, null, { timeout: 15000 }).catch(() => {});
  const c4 = await voiceNow(), k4 = await page.evaluate(() => localStorage.getItem('trainmap-story-voice-lang')), cap4 = await capLang(page), p4 = await plays();
  if (!b4.voice) note(`${E} ${width}px 配音沒載到，「接著念」沒量到`, b4);
  else {
    ok(`${E} ${width}px 念到一半朗讀改英文 → 不插試聽（沒有播 voice-preview）、同一則改念 en_sulafat`,
      !p4.some(u => u.includes('/voice-preview/')) && !c4.prev && c4.story === b4.story && c4.src === b4.src.replace('/ja_sadachbia/', '/en_sulafat/') && !c4.paused, { before: b4.src, after: c4.src, plays: p4 });
    ok(`${E} ${width}px 念到一半朗讀改英文 → 從原本那一頁接著念、不從頭（頁數不倒退、音檔從那一頁的秒數開始）`,
      c4.voice && c4.index >= b4.index && b4.index >= 1 && c4.from > 0 && c4.t >= c4.from - 1.5, { before: { index: b4.index, t: b4.t }, after: { index: c4.index, t: c4.t, from: c4.from } });
  }
  ok(`${E} ${width}px 朗讀改英文 → 存進設定、字幕維持中文`, k4 === 'en' && cap4.cap === 'zh', { k4, cap: cap4.cap });
  // 朗讀聲音那一列：排在「朗讀的語言」下面；沒有通行證＝選中英文的預設（溫暖女聲）、標題旁標「通行證」
  const v1 = await vrow();
  ok(`${E} ${width}px 「朗讀聲音」排在朗讀的語言與字幕的語言中間，四個聲音、選中預設、標「通行證」，按鈕不超出列`,
    v1 && v1.after === 'storyVoiceLangRow' && v1.next === 'storyCaptionLangRow' && v1.title === '朗讀聲音' && v1.tag === '通行證' && v1.on === 'sulafat'
    && v1.labels === '中性/年輕女聲/生動男聲/溫暖女聲' && fits(v1), v1);
  await page.evaluate(() => document.getElementById('storyVoiceRow').scrollIntoView({ block: 'center' }));
  await shot(page, `${E}-m${width}-more-voice`);
  // 沒有通行證點別的聲音 → 開通行證頁、不換
  await page.locator('#storyVoiceRow button[data-story-voice="leda"]').click();
  await page.waitForTimeout(800);
  const v2 = await vrow(), gate = await plusOpen(), k5 = await page.evaluate(() => localStorage.getItem('trainmap-story-speaker-en')), c5 = await voiceNow();
  ok(`${E} ${width}px 沒有通行證點「年輕女聲」→ 開通行證頁、沒存、照念預設`, gate && k5 === null && v2.on === 'sulafat' && c5.src.includes('/en_sulafat/') && !(await plays()).length, { gate, k5, on: v2.on, src: c5.src });
  const perk = await page.evaluate(() => [...document.querySelectorAll('#plusModal .plus-feature')].some(e => /換念故事的聲音/.test(e.textContent)));
  ok(`${E} ${width}px 通行證頁的權益有「沿線小故事：換念故事的聲音」`, perk);
  await page.evaluate(() => plusClose());
  // 有通行證（測試直接把資格設成有效）：「通行證」小字收掉；念到一半換聲音 → 同一則改用那個聲音接著念
  await page.evaluate(() => { plusState().active = true; });
  await page.waitForTimeout(1500);
  if (!(await page.evaluate(() => { const r = document.getElementById('storyVoiceRow').getBoundingClientRect(); return r.width > 0 && r.height > 0; }))) { await page.evaluate(() => document.getElementById('toolsFab').click()); await page.waitForTimeout(600); }
  const v3 = await vrow();
  const b6 = await voiceNow();
  await plays();
  await page.locator('#storyVoiceRow button[data-story-voice="leda"]').click();
  await page.waitForFunction(() => { const S = window.RailStoriesUI._s; return S.audio && /\/en_leda\//.test(S.audio.currentSrc || S.audio.src) && !S.audio.paused && S.audio.currentTime > 0; }, null, { timeout: 15000 }).catch(() => {});
  const c6 = await voiceNow(), v4 = await vrow(), k6 = await page.evaluate(() => localStorage.getItem('trainmap-story-speaker-en')), p6 = await plays();
  ok(`${E} ${width}px 有通行證：「通行證」小字收掉；點「年輕女聲」→ 選中、記在英文底下`, v3.tag === '' && v4.on === 'leda' && k6 === 'leda' && !(await plusOpen()), { tag: v3.tag, on: v4.on, k6 });
  if (!b6.voice) note(`${E} ${width}px 這一則已經念完，「換聲音接著念」沒量到`, b6);
  else ok(`${E} ${width}px 念到一半換聲音 → 不插試聽、同一則改念 en_leda、從原本那一頁接著念`,
    !p6.some(u => u.includes('/voice-preview/')) && c6.story === b6.story && c6.src === b6.src.replace('/en_sulafat/', '/en_leda/') && !c6.paused && c6.index >= b6.index && c6.t >= c6.from - 1.5,
    { before: { src: b6.src, index: b6.index }, after: { src: c6.src, index: c6.index, t: c6.t, from: c6.from }, plays: p6 });
  // 沒在念故事（不跟車了，等這一則收掉）：換聲音、換語言都念一句試聽，照選的語言與聲音
  await page.evaluate(() => clearFollow());
  await page.waitForFunction(() => !window.RailStoriesUI._s.play, null, { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  await plays();
  await page.locator('#storyVoiceRow button[data-story-voice="sadachbia"]').click();
  await page.waitForTimeout(1200);
  const p7 = await plays(), c7 = await voiceNow();
  ok(`${E} ${width}px 沒在念故事時換聲音 → 念一句試聽（voice-preview-en_sadachbia.m4a），故事的 audio 沒有開口`,
    p7.length === 1 && p7[0].endsWith('/assets/voice-preview/voice-preview-en_sadachbia.m4a') && c7.story === null && c7.prev && !c7.src.includes('/rail-stories/voice/'), { plays: p7, story: c7.story, prev: c7.prev, src: c7.src.slice(0, 60) });
  await page.locator('#storyVoiceLangRow button[data-story-lang="ko"]').click();
  await page.waitForTimeout(1200);
  const p8 = await plays(), v5 = await vrow();
  ok(`${E} ${width}px 沒在念故事時朗讀改韓文 → 念一句韓文試聽（那個語言的預設聲音）；聲音那一列跟著換成韓文的選擇`,
    p8.length === 1 && p8[0].endsWith('/assets/voice-preview/voice-preview-ko_sulafat.m4a') && v5.on === 'sulafat', { plays: p8, on: v5.on });
  // 通行證過期：念回預設，選的值留著
  await page.locator('#storyVoiceLangRow button[data-story-lang="en"]').click();
  await page.evaluate(() => { plusState().active = false; });
  await page.waitForTimeout(1500);
  const v6 = await vrow(), k9 = await page.evaluate(() => localStorage.getItem('trainmap-story-speaker-en'));
  ok(`${E} ${width}px 通行證沒了 → 選中回到預設、標「通行證」，存的選擇留著`, v6.on === 'sulafat' && v6.tag === '通行證' && k9 === 'sadachbia', { on: v6.on, tag: v6.tag, k9 });
  // 英文介面的聲音名最長：四顆鈕不超出列
  await page.evaluate(() => setLanguage('en'));
  await page.waitForTimeout(1500);
  const v7 = await vrow();
  ok(`${E} ${width}px 英文介面：聲音名是英文、四顆鈕不超出列`, v7 && v7.labels === 'Neutral/Young female/Lively male/Warm female' && v7.title === 'Narration voice' && fits(v7), v7);
  await page.evaluate(() => document.getElementById('storyVoiceRow').scrollIntoView({ block: 'center' }));
  await shot(page, `${E}-m${width}-more-voice-en`);
  await shot(page, `${E}-m${width}-voice-en-cap-zh`);
  ok(`${E} ${width}px 語言分開 沒有 pageerror`, errors.length === 0, errors.slice(0, 3));
  await context.close();
}

async function directions(browser, E) {
  const { context, page, errors } = await boot(browser, { width: 1440, height: 900, url: '?g=all&train=4172&t=12:00&lang=zh-TW', storage: { 'trainmap-story-invite': 'done' } });
  const out = {};
  for (const train of ['4172', '4171']) {
    const r = await page.evaluate(async t => {
      const tr = findTrain(t); if (!tr) return { missing: true };
      setFollow(tr); state.playing = false;
      await new Promise(r => setTimeout(r, 2500));
      const f = window.RailStoriesUI._s.follow;
      const p = f && f.passes.find(x => x.story.id === 'n-024');
      return { count: f && f.count, n024: p ? { dir: p.direction, tag: p.tag, from: p.from, to: p.to } : null };
    }, train);
    out[train] = r;
  }
  const s = out['4172']?.n024, n = out['4171']?.n024;
  if (out['4172']?.missing || out['4171']?.missing) note(`${E} 4171／4172 今天沒開，方向版本只靠 verify_rail_stories 量`, out);
  else ok(`${E} 南下 4172 用南下版、北上 4171 用北上版（n-024）`, s && n && s.dir !== n.dir && /左側/.test(s.tag), out);
  // 只標左右的：2173 往南，新竹站房在右側；全文卡的標籤跟著寫
  const side = await page.evaluate(async () => {
    const tr = findTrain('2173'); if (!tr) return { missing: true };
    setFollow(tr); state.playing = false;
    await new Promise(r => setTimeout(r, 2500));
    document.getElementById('tcStories').click();
    const S = window.RailStoriesUI._s, p = S.follow.passes.find(x => x.story.id === 'n-017');
    document.querySelector('#storyPanel .sp-li[data-i="' + S.follow.passes.indexOf(p) + '"]').click();
    return { tag: p.tag, card: document.querySelector('#storyPanel .sp-tag.ok')?.textContent, same: p.text === p.story.story };
  });
  if (side.missing) note(`${E} 2173 今天沒開，只標左右的只靠 verify_rail_stories 量`, side);
  else ok(`${E} 南下 2173 的新竹車站標「右側看得到」、字照通用版`, side.tag === '新竹・右側看得到' && side.card === '右側看得到' && side.same, side);
  await shot(page, `${E}-desktop-side`);
  ok(`${E} 方向 沒有 pageerror`, errors.length === 0, errors.slice(0, 3));
  await context.close();
}

// 捷運：網站的捷運沒有逐站時刻，照跟車卡的下一站＋終點算方向（同 App metroRoute）；跟車卡要有「沿途故事」那一列。
// 高捷紅線、橘線各挑正在跑的班次（兩個方向都挑），量：跟車卡那一列、清單、同一則故事兩個方向用不同的方向版本。
async function metro(browser, E) {
  const { context, page, errors } = await boot(browser, { width: 1440, height: 900, url: '?g=all&t=12:31&lang=zh-TW', storage: { 'trainmap-story-invite': 'done' } });
  const runs = await page.evaluate(async () => {
    const out = [];
    state.playing = false; // 四個方向都在同一個班表時刻取樣。
    for (const id of ['KR', 'KO']) {
      const ln = state.decoLines.find(l => l.id === id && freqSysIdOf(l) === 'krtc');
      if (!ln) { out.push({ id, missing: true }); continue; }
      const seenDest = new Set();
      for (const tr of ln._tt) {
        const info = freqTrainInfoAt(ln, tr, state.simSec);
        // 量行駛中的方向版本：快到終點的車可能在讀故事卡前結束跟隨。
        if (!info?.pos || !info.termName || !info.nextName || info.nextName === info.termName || seenDest.has(info.termName)) continue; // 停在端點、還沒有終點資訊、下一站就是終點（沿途已經沒有故事）的班次不挑
        seenDest.add(info.termName);
        setFreqFollow({ ln, tr });
        await new Promise(r => setTimeout(r, 2600));
        const S = window.RailStoriesUI._s, f = S.follow, row = document.getElementById('fcStories');
        out.push({ id, term: info.termName, next: info.nextName, kind: S.ctx && S.ctx.kind, count: f ? f.count : 0,
          row: row && !row.hidden ? row.textContent : '', dirs: f ? f.passes.filter(p => p.direction).map(p => p.story.id + ':' + p.direction.label) : [] });
        if (seenDest.size >= 2) break;
      }
    }
    return out;
  });
  const good = runs.filter(r => r.kind === 'metro' && r.count > 0);
  ok(`${E} 高捷 跟車卡「沿途故事」列（紅、橘線兩個方向）`, good.length === 4 && good.every(r => /沿途故事\s*\d+ 則/.test(r.row)), runs.map(r => ({ id: r.id, next: r.next, term: r.term, kind: r.kind, count: r.count, row: r.row })));
  const byStory = new Map();
  for (const r of good) for (const d of r.dirs) { const [id, label] = d.split(':'); if (!byStory.has(id)) byStory.set(id, new Set()); byStory.get(id).add(label); }
  const both = [...byStory].filter(([, v]) => v.size >= 2).map(([k, v]) => k + '=' + [...v].join('/'));
  ok(`${E} 高捷 同一則故事兩個方向用不同方向版本`, both.length >= 1, both);
  if (good.length) {
    await page.locator('#fcStories').click();
    const list = await page.evaluate(() => { const p = document.getElementById('storyPanel'); return { open: !p.hidden, title: p.querySelector('h3')?.textContent, n: p.querySelectorAll('.sp-li').length, nost: p.querySelectorAll('.sp-li.nost').length }; });
    ok(`${E} 高捷 從跟車卡開沿途清單（沒有時刻欄）`, list.open && list.n > 0 && list.nost === list.n && /沿途故事/.test(list.title || ''), list);
    await shot(page, `${E}-desktop-metro-list`);
  }
  ok(`${E} 高捷 沒有 pageerror`, errors.length === 0, errors.slice(0, 3));
  await context.close();
}

const engines = [['chromium', () => chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist'] })], ['webkit', () => webkit.launch({ headless: true })]]
  .filter(([n]) => !ONLY || n === ONLY);
for (const [E, launch] of engines) {
  const browser = await launch();
  try {
    for (const [label, fn] of [...[1440, 390, 360, 375, 414, 768].map(w => ['podcast' + w, () => podcast(browser, E, w)]),
      ['podcast-broken', () => podcast(browser, E, 390, 'invalid JSON')],
      ['podcast-offline', () => podcast(browser, E, 390, 'offline')],
      ['podcast-credits', () => podcastCredits(browser, E)],
      ['podcast-en', () => podcastEnglish(browser, E)],
      ['desktop', () => desktop(browser, E)], ['ambient', () => desktopAmbient(browser, E)],
      ...[360, 375, 414, 768].map(w => [`m${w}`, () => mobileCase(browser, E, w)]), ['english', () => english(browser, E)], ['langs', () => langs(browser, E)], ['langs375', () => langs(browser, E, 375)], ['directions', () => directions(browser, E)], ['metro', () => metro(browser, E)]]
      .filter(([label]) => !opt('--case') || opt('--case').split(',').includes(label))) {
      try { await fn(); } catch (e) { ok(`${E} ${label} 跑完沒有拋例外`, false, String(e && e.message || e).slice(0, 300)); }
    }
  } finally { await browser.close(); }
}
server.close();
const bad = results.filter(r => !r.pass);
console.log(`\nverify_rail_stories_browser：${results.filter(r => r.pass && !r.note).length} 項通過、${bad.length} 項失敗、${results.filter(r => r.note).length} 項沒量到`);
process.exit(bad.length ? 1 : 0);
