#!/usr/bin/env node
// 音樂播放器、歌單與通行證的版面和操作。兩個引擎都實際解碼本機 MP3。
//
// 🔴 驗按鈕不是驗它在哪,是驗【點它會發生什麼】:elementFromPoint 只答得出「命中誰」,
//    對祖先容器恆真;所以每一條都要真的 click 一次並量它造成的狀態改變(記憶 心得 33/37)。
// 🔴 2026-09-02 設計輪之後契約變了:付費界線由頂端一條說明帶講【一次】,不再逐列掛「通行證」。
//    舊版 A5/A6「每個上鎖列都要有文字鎖標記」是那個設計的判準,已隨設計作廢;
//    它保護的意圖(不做沉默的閘門)改由 F 組承接——說明帶要在、要有入口、點了要真的開面板。
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium, webkit } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const PORT = Number(process.env.MUSIC_UI_PORT || 46472);
// 完整矩陣＝雙引擎 x 六寬度。突變測試時可以收窄跑得快一點,但收窄的那一輪會在開頭與結尾
// 都印警告——收窄的綠不是驗收的綠,兩者長得一樣就等於沒有守門人。
const ALL_WIDTHS = [360, 375, 414, 540, 768, 1280];
const WIDTHS = process.env.MUSIC_UI_WIDTHS ? process.env.MUSIC_UI_WIDTHS.split(',').map(Number) : ALL_WIDTHS;
const ENGINES = process.env.MUSIC_UI_ENGINES ? process.env.MUSIC_UI_ENGINES.split(',') : ['chromium', 'webkit'];
const NARROW = ALL_WIDTHS.some(w => !WIDTHS.includes(w)) || !ENGINES.includes('chromium') || !ENGINES.includes('webkit');
if (NARROW) console.log(`⚠️ 矩陣被收窄:${ENGINES.join('/')} x ${WIDTHS.join('/')} — 這一輪不算完整驗收`);
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.bin': 'application/octet-stream' };

const src = await readFile(join(ROOT, 'index.html'), 'utf8');
console.log(`[G0] ROOT=${ROOT}`);
console.log(`[G0] index.html ${src.length} bytes、${src.split('\n').length} 行`);
if (!existsSync(join(ROOT, 'data', 'music.json'))) { console.error('❌ [G0] 缺 data/music.json'); process.exit(1); }

const server = createServer(async (req, res) => {
  try {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.startsWith('/api/')) {
      res.statusCode = 200; res.setHeader('content-type', 'application/json');
      if (p === '/api/thsr-schedule') return res.end(await readFile(join(ROOT, 'data/thsr_schedule_dense.json')));
      return res.end('{}');
    }
    const file = join(ROOT, p === '/' ? 'index.html' : p);
    if (!file.startsWith(ROOT + '/') || !MIME[extname(file)]) return res.writeHead(404).end();
    res.setHeader('content-type', MIME[extname(file)]);
    const data = await readFile(file);
    // WebKit 播放、跳轉都會要求音檔的部分位元組。
    const part = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    res.setHeader('Accept-Ranges', 'bytes');
    if (!part) return res.end(data);
    const a = +part[1], b = part[2] ? Math.min(+part[2], data.length - 1) : data.length - 1;
    if (a > b) return res.writeHead(416).end();
    res.writeHead(206, { 'Content-Range': `bytes ${a}-${b}/${data.length}`, 'Content-Length': b - a + 1 });
    res.end(data.subarray(a, b + 1));
  } catch { res.statusCode = 404; res.end('nf'); }
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));

const results = [];
const ok = (id, pass, detail = '') => { results.push({ id, pass }); if (!pass) console.log(`❌ ${id}${detail ? ' — ' + detail : ''}`); };

// 播放器入口與地圖的其他控制項互不遮擋。抽屜收合時，排除被捲動容器裁掉的按鈕。
function chipIssues() {
  const chip = document.getElementById('musicChip'), r = chip.getBoundingClientRect(), issues = [];
  if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight ||
      document.documentElement.scrollWidth > innerWidth) issues.push('overflow');
  if (r.width < 44 || r.height < 44) issues.push('觸控範圍小於 44px');
  if (!chip.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2))) issues.push('miss');
  for (const el of document.querySelectorAll('#topbar > *')) {
    const b = el.getBoundingClientRect();
    if (b.width && (b.left < 0 || b.right > innerWidth)) issues.push(el.id + ' overflow');
  }
  const controls = 'button, a, input, select, [role="button"], .controls, .tabbar, .tb-plate, .board, #alertBanner, #followPanel, #freqCard, .maplibregl-ctrl';
  for (const el of document.querySelectorAll(controls)) {
    if (el.contains(chip) || chip.contains(el)) continue;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height || b.right <= r.left || b.left >= r.right || b.bottom <= r.top || b.top >= r.bottom) continue;
    if (el.checkVisibility && !el.checkVisibility({opacityProperty:true, visibilityProperty:true})) continue;
    const x = (Math.max(b.left,r.left)+Math.min(b.right,r.right))/2;
    const y = (Math.max(b.top,r.top)+Math.min(b.bottom,r.bottom))/2;
    if (document.elementsFromPoint(x,y).some(n => el.contains(n))) issues.push(el.id || el.className || el.tagName);
  }
  return issues;
}

for (const [eng, launcher] of [['chromium', chromium], ['webkit', webkit]].filter(([e]) => ENGINES.includes(e))) {
  const browser = await launcher.launch({headless:true});
  for (const w of WIDTHS) {
    const mobile = w <= 900, theme = w === 375 || w === 768 ? 'dark' : 'light';
    const tag = `${eng}/${w}/${theme}`;
    const ctx = await browser.newContext({ viewport: { width: w, height: 800 }, hasTouch: mobile, isMobile: mobile,
      locale: 'zh-TW', colorScheme: theme });
    await ctx.addInitScript(appearance => {
      localStorage.setItem('trainmap-howto-seen', '1');
      localStorage.setItem('trainmap-appearance', appearance);
      localStorage.setItem('ri-home-opening', '0');
    }, theme);
    const page = await ctx.newPage(), errors = [];
    page.setDefaultTimeout(10000);
    const press = (s, opts) => mobile ? page.tap(s, opts) : page.click(s, opts);
    const waitPlaying = (src = '') => page.waitForFunction(name => {
      const a = state.music.audio;
      return !a.paused && !a.seeking && a.currentTime > 0 && a.readyState >= 2 &&
        Number.isFinite(a.duration) && decodeURIComponent(a.currentSrc).endsWith(name);
    }, src);
    const gateCheck = async (s, title) => {
      const read = () => page.evaluate(() => [state.music.mode, state.music.audio.src, state.music.sleepAt]);
      const before = await read();
      await press(s);
      await page.locator('#plusModal').waitFor({state:'visible'});
      ok(`${tag} ${title} 開通行證，維持原曲、模式與定時`, JSON.stringify(before) === JSON.stringify(await read()));
      await press('#plusX');
    };
    page.on('pageerror', e => errors.push(e.message));
    console.log('開始', tag);
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.musicPlOpen && window.MUSIC_DATA?.pools.length === 22 && state.ready,
      null, { timeout: 30000 });
    await page.evaluate(() => { state.plus = { active:false }; state.music.audio.muted = true; });

    const checkChip = async label => {
      const issues = await page.evaluate(chipIssues);
      ok(`${tag} ${label} 音符可點且沒有重疊`, !issues.length, issues.join(','));
    };
    const checkPanel = async label => {
      const issues = await page.evaluate(() => {
        const modal = document.getElementById('musicPlModal'), body = document.getElementById('musicPlBody');
        const bad = [];
        if (body.scrollWidth > body.clientWidth || document.documentElement.scrollWidth > innerWidth) bad.push('overflow');
        for (const el of modal.querySelectorAll('button, input')) {
          if (!el.getClientRects().length || el.disabled) continue;
          el.scrollIntoView({ block:'center', inline:'center' });
          const r = el.getBoundingClientRect();
          if (!el.contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2))) {
            bad.push(el.id || el.dataset.mode || el.dataset.browse || el.textContent.trim());
          }
        }
        body.scrollTop = 0;
        return bad;
      });
      ok(`${tag} ${label} 控件捲到後實際可點、沒有橫向溢出`, !issues.length, issues.join(','));
    };
    await checkChip('地圖');
    if (!mobile) await press('#fsFab');
    await page.evaluate(() => {
      document.getElementById('alertChip').hidden = false;
      const banner = document.getElementById('alertBanner');
      banner.textContent = '行車資訊'; banner.hidden = false;
      fitBadgeDetail(true);
    });
    for (const scale of ['std', 'large', 'xlarge']) {
      await page.evaluate(v => state._setFontScale(v), scale);
      await checkChip('全畫面與公告 ' + scale);
    }
    await page.evaluate(() => {
      document.getElementById('alertBanner').hidden = document.getElementById('alertChip').hidden = true;
      state._setFontScale('std');
    });
    if (!mobile) await press('#fsFab');
    await press('#musicChip');
    await page.locator('#musicPlModal').waitFor({state:'visible'});
    await press('#mplPlay');
    await waitPlaying();
    const first = await page.evaluate(() => state.music.audio.currentSrc);
    await press('#mplNext');
    await waitPlaying();
    ok(`${tag} 免費可以換下一首`, await page.evaluate(() => state.music.audio.currentSrc) !== first);
    await checkPanel('免費播放器');
    await gateCheck('#mplPrev','免費上一首');
    await gateCheck('[data-sleep="30"]','免費睡眠定時');
    // ── F. 付費界線:整份清單只講一次,而且那一次是有入口的 ─────────────────────────
    const band = await page.evaluate(() => {
      const b = document.querySelector('#musicPlBody .mpl-band');
      const body = document.getElementById('musicPlBody');
      const word = t('通行證');                                   // 依 locale 取字,不寫死中文
      const hits = (body.innerText.match(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
      const cta = document.getElementById('mplPlans');
      return { txt: b ? b.textContent.trim() : null, hits, word,
        ctaShown: !!(cta && !cta.hidden), ctaH: cta ? cta.getBoundingClientRect().height : 0 };
    });
    ok(`${tag} F1 未訂閱時有一條非空的付費說明帶`, !!band.txt && band.txt.length > 4, JSON.stringify(band));
    ok(`${tag} F2 「通行證」整份清單只出現一次`, band.hits === 1, JSON.stringify(band));
    ok(`${tag} F3 說明帶帶著「看方案」入口`, band.ctaShown && band.ctaH >= 32, JSON.stringify(band));
    await gateCheck('#mplPlans','F4 點「看方案」');
    await press('#mplAll');

    // ── A. 清單完整:22 個池一個都不能少,未上架的池照樣列出、只是不能點 ──────────
    const all = await page.evaluate(() => {
      const q = s => [...document.querySelectorAll('#mplList ' + s)];
      // 🔴 每次展開都會重畫清單 ⇒ 先抓一份 NodeList 再逐一點,第二顆之後點的是已經脫離
      //    文件的舊節點,什麼都不會發生(而且看起來就只是「少了幾個池」)。要每次重查。
      window.MUSIC_DATA.families.forEach(f => {
        const b = document.querySelector(`#musicPlBody [data-fam="${f.id}"]`);
        if (b && b.getAttribute('aria-expanded') === 'false') b.click();
      });
      const pools = window.MUSIC_DATA.pools;
      const shown = q('.mpl-row .mpl-txt b').map(b => b.textContent);
      return {
        folders: q('[data-mode^="folder:"]').length,
        fam: q('[data-mode^="family:"]').length,
        hero: q('.mpl-hero[data-mode="auto"]').length,
        free: q('[data-mode="free"]').length,
        clickablePools: q('[data-mode^="pool:"]').length,
        soon: q('.mpl-row.soon').length,
        missing: pools.filter(p => !shown.includes(p.zh)).map(p => p.id),
        shippedCount: pools.filter(p => p.tracks.length).length,
      };
    });
    ok(`${tag} A0 軌島原聲六個歌單都在`, all.folders === 6, JSON.stringify(all));
    ok(`${tag} A1 三個家族都在`, all.fam === 3, JSON.stringify(all));
    ok(`${tag} A2 主打卡「跟著列車」在`, all.hero === 1, JSON.stringify(all));
    ok(`${tag} A3 「隨機」在`, all.free === 1, JSON.stringify(all));
    ok(`${tag} A4 22 個池的名字全部看得到(展開後)`, all.missing.length === 0, `缺 ${all.missing.join(',')}`);
    ok(`${tag} A5 已上架的池可點、未上架的降級`,
      all.clickablePools === all.shippedCount && all.soon === 22 - all.shippedCount, JSON.stringify(all));

    // 準備中那批:要【看得見】(不是 display:none)但【點不到】——兩件事都要驗,少一件就變成隱藏或誤點
    const soon = await page.evaluate(() => {
      const el = document.querySelector('#musicPlBody .mpl-row.soon');
      if (!el) return null;
      const cs = getComputedStyle(el), b = el.getBoundingClientRect();
      return { display: cs.display, pe: cs.pointerEvents, opacity: +cs.opacity, h: b.height,
        hasMode: el.dataset.mode !== undefined };
    });
    ok(`${tag} A6 準備中的池看得見`, !!soon && soon.display !== 'none' && soon.h > 0 && soon.opacity > 0.2, JSON.stringify(soon));
    ok(`${tag} A7 準備中的池點不到`, !!soon && soon.pe === 'none' && !soon.hasMode, JSON.stringify(soon));

    const slots = await page.evaluate(() => {
      const g = (sel) => { const r = document.querySelector('#mplList ' + sel);
        return r ? (r.querySelector('.mpl-slot') || {}).textContent || '' : null; };
      return { shipped: g('[data-mode="pool:metro-motion"]'), free: g('[data-mode="free"]'),
        fam: g('[data-mode="family:open-landscape"]'),
        unshipped: [...document.querySelectorAll('#musicPlBody .mpl-row.soon')]
          .map(r => (r.querySelector('.mpl-slot') || {}).textContent || '')[0] };
    });
    ok(`${tag} A8 已上架的池狀態槽含曲數 7`, /\b7\b/.test(slots.shipped || ''), JSON.stringify(slots));
    ok(`${tag} A9 未上架的池狀態槽不含數字(標為尚未上架)`,
      !!slots.unshipped && !/\d/.test(slots.unshipped), JSON.stringify(slots));
    ok(`${tag} A10 免費那列狀態槽含 57`, /\b57\b/.test(slots.free || ''), JSON.stringify(slots));
    ok(`${tag} A11 開闊風景家族狀態槽報得出 3 可播 3 準備中`,
      /3/.test(slots.fam || '') && (slots.fam.match(/3/g) || []).length >= 2, JSON.stringify(slots));

    // ── B. 點得到、而且點了真的開 gate(不是只驗 id 存在——「還在但已停用」會整類穿過) ──
    const hit = await page.evaluate(() => {
      const row = document.querySelector('#mplList [data-mode="pool:metro-motion"]');
      row.scrollIntoView({ block: 'center' });
      const b = row.getBoundingClientRect();
      const el = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
      return { inside: !!(el && row.contains(el)), disabled: row.disabled === true,
        pe: getComputedStyle(row).pointerEvents, h: b.height };
    });
    ok(`${tag} B1 列的中心命中它自己`, hit.inside, JSON.stringify(hit));
    ok(`${tag} B2 列沒有被停用`, !hit.disabled && hit.pe !== 'none', JSON.stringify(hit));
    ok(`${tag} B3 列高 >= 44(觸控目標)`, hit.h >= 44, `實際 ${hit.h}`);

    await gateCheck('#mplList [data-mode="pool:metro-motion"]', 'B4/B5 免費點付費歌單');
    await press('[data-browse="pool:japanese-vocals"]');
    ok(`${tag} 免費能瀏覽日文歌曲`, await page.locator('[data-song]').count() === 9);
    await checkPanel('日文歌單');
    await gateCheck('[data-song="2"]','免費指定歌曲');
    await press('#mplBack');

    // ── C. 訂閱後點得動、狀態真的變 ────────────────────────────────────────────────
    await page.evaluate(() => { state.plus = { active: true }; window.musicPlRender(); });
    await press('#mplList [data-mode="family:city-circuit"]');
    await waitPlaying();
    await press('#mplAll');
    const c1 = await page.evaluate(() => ({ mode: state.music.mode, n: state.music.list.length,
      // 期望首數從 music.json 推,不寫死:2026-09-03 午夜城市上架讓寫死的 22 假紅一輪
      expect: window.MUSIC_DATA.pools.filter(p => p.family === 'city-circuit' && p.tracks.length).reduce((a, p) => a + p.tracks.length, 0),
      open: document.querySelector('#musicPlBody [data-fam="city-circuit"]').getAttribute('aria-expanded') }));
    ok(`${tag} C1 訂閱後點家族真的生效`, c1.mode.kind === 'family' && c1.mode.id === 'city-circuit' && c1.n > 0 && c1.n === c1.expect, JSON.stringify(c1));
    ok(`${tag} C2 選了家族順手攤開它`, c1.open === 'true', JSON.stringify(c1));

    // 🔴 右側 44px 是展開鈕:它【只能】改展開狀態,不准順手改選擇——
    //    「選家族」是硬條件,兩個動作擠在同一列上,弄混就等於把選家族偷偷拿掉。
    // 判準寫成「翻面」而不是「變成 true」:前面 A 組已經把三個家族全展開過,寫死方向會被
    // 執行順序決定真假(判準盲點 3:別把判準綁在會漂移的量上)。
    const st = () => page.evaluate(() => ({ mode: state.music.mode.kind,
      open: document.querySelector('#musicPlBody [data-fam="quiet-hours"]').getAttribute('aria-expanded'),
      // 黃昏斜光上架後 quiet-hours 已沒有 soon 列；數可點池才能繼續證明展開內容真的進出 DOM。
      pools: document.querySelectorAll('#musicPlBody [data-mode^="pool:"]').length }));
    const b0 = await st();
    await press('#musicPlBody [data-fam="quiet-hours"]');
    const c3 = await st();
    ok(`${tag} C3 點展開鈕會翻面,而且該家族的池跟著進出`,
      c3.open !== b0.open && c3.pools !== b0.pools, JSON.stringify({ b0, c3 }));
    ok(`${tag} C4 點展開鈕不得改變選擇`, c3.mode === b0.mode, `${b0.mode} → ${c3.mode}`);
    await press('#musicPlBody [data-fam="quiet-hours"]');
    const c5 = await st();
    ok(`${tag} C5 再點一次翻回來`, c5.open === b0.open && c5.pools === b0.pools, JSON.stringify({ b0, c5 }));

    await press('#mplList [data-mode="auto"]');
    ok(`${tag} C6 點「跟著列車」切回自動`, await page.evaluate(() => state.music.mode.kind === 'auto'));
    await press('#mplAll');
    await press('#mplList [data-mode="free"]');
    const c7 = await page.evaluate(() => ({ k: state.music.mode.kind, n: state.music.list.length }));
    ok(`${tag} C7 點「隨機」回到免費 57 首`, c7.k === 'free' && c7.n === 57, JSON.stringify(c7));

    // ── E. 現在播放區 ──────────────────────────────────────────────────────────────
    await press('#mplAll');
    await press('[data-fam="city-circuit"]');
    await press('#mplList [data-mode="pool:metro-motion"]');
    await waitPlaying();
    const e1 = await page.evaluate(() => {
      // 從實際音源推曲名，獨立比對播放器的顯示。
      const src = decodeURIComponent(state.music.audio.currentSrc);
      const expect = src.split('/').pop().replace(/\.mp3$/, '').replace(/-(\d)$/, ' ($1)');
      const txt = id => document.getElementById(id).textContent;
      return { track: txt('mplTrack'), expect, pool: txt('mplPool'), src,
        poolExpect: window.MUSIC_DATA.pools.find(p => p.id === 'metro-motion').zh,
        why: txt('mplWhy'), len: txt('mplLen') };
    });
    ok(`${tag} E1 現在播放顯示的是真的在播那一首`, e1.src.includes('/metro-motion/') && e1.track === e1.expect, JSON.stringify(e1));
    ok(`${tag} E2 顯示它屬於哪個情境池`, e1.pool === e1.poolExpect, JSON.stringify(e1));
    ok(`${tag} E3 說得出為什麼在播這首`, e1.why.trim().length > 3, JSON.stringify(e1));
    ok(`${tag} E4 曲長是 m:ss`, /^\d+:[0-5]\d$/.test(e1.len), JSON.stringify(e1));

    await checkPanel('通行證播放器');
    const e5 = await page.evaluate(() => {
      const r = id => { const el = document.getElementById(id); return el ? el.getBoundingClientRect() : null; };
      return { play: r('mplPlay'), next: r('mplNext'), prev: r('mplPrev'), vol:r('mplVol'),
        system:document.body.classList.contains('music-volume-unavailable') };
    });
    ok(`${tag} E5 播放/換首/音量三個控件都在`, !!e5.play && !!e5.next && !!e5.vol && (e5.system || e5.vol.width > 0), JSON.stringify(e5));
    ok(`${tag} E6 播放與換首是 44px 觸控目標`,
      [e5.play, e5.next, e5.prev].every(r => r && r.width >= 44 && r.height >= 44), JSON.stringify(e5));

    if (!e5.system) {
      await press('#mplVol', { position: { x:Math.round(e5.vol.width * 0.75), y:Math.round(e5.vol.height/2) } });
      const v = await page.evaluate(() => [state.music.vol, state.music.audio.volume,
        +document.getElementById('musicVol').value/100, JSON.parse(localStorage.getItem('trainmap-music')).vol]);
      ok(`${tag} 音量同步音軌、工具列和偏好`, v[0] > 0.6 && v.every(x => x === v[0]), JSON.stringify(v));
    }

    // 🔴 重畫清單【不准】換掉現在播放區的節點:每幀重建會讓 mousedown 與 mouseup 落在不同節點上,
    //    click 就永遠不派發(跟車面板正是這樣壞掉的)。用節點同一性驗,不是用外觀。
    const e7 = await page.evaluate(() => {
      document.getElementById('mplPlay').dataset.probe = 'x';
      window.musicPlRender(); window.musicPlRender();
      return { kept: document.getElementById('mplPlay').dataset.probe === 'x',
        listRedrew: !!document.getElementById('mplList') };
    });
    ok(`${tag} E7 重畫清單不會換掉播放控件的節點`, e7.kept && e7.listRedrew, JSON.stringify(e7));

    // 曲末待換池的提示:該亮的時候亮、該滅的時候滅(反向判準要有正向對照,判準盲點 5)
    const e8 = await page.evaluate(() => {
      const m = state.music;
      window.musicApplyMode({ kind: 'auto' }, { noLoad: true });
      m._ctxKey = 'metro|day'; m._curCtxKey = 'metro|day'; window.mplNowSync();
      const same = document.getElementById('mplPending').hidden;
      m._curCtxKey = 'south|night'; window.mplNowSync();
      const el = document.getElementById('mplPending');
      return { hiddenWhenSame: same, shownWhenDiff: !el.hidden, txt: el.textContent };
    });
    ok(`${tag} E8 情境沒變時不出現待換池提示`, e8.hiddenWhenSame, JSON.stringify(e8));
    ok(`${tag} E9 情境變了但曲子還沒完會說明`, e8.shownWhenDiff && e8.txt.length > 6, JSON.stringify(e8));

    // 手動點歌照歌單順序播放，Moonlake 第 10 首排在第 9 首後面。
    await press('#mplAll');
    await press('[data-browse="folder:Moonlake"]');
    const moon = await page.locator('[data-song]').allTextContents();
    ok(`${tag} Moonlake 依編號排序`, moon.length === 12 && moon.every((s,i) => s.includes('Moonlake-' + (i+1))), JSON.stringify(moon));
    await press('[data-song="9"]');
    await waitPlaying('Moonlake/Untitled-10.mp3');
    ok(`${tag} 點歌後播放器顯示曲名`, await page.textContent('#mplTrack') === 'Moonlake-10');
    await press('#mplNext');
    await waitPlaying('Moonlake/Untitled-11.mp3');
    await press('#mplPrev');
    await waitPlaying('Moonlake/Untitled-10.mp3');
    await press('#mplSeek');
    await page.waitForFunction(() => {
      const a = state.music.audio;
      return !a.seeking && Math.abs(a.currentTime / a.duration - 0.5) < 0.1;
    });
    await press('#mplPrev');
    await waitPlaying('Moonlake/Untitled-10.mp3');
    ok(`${tag} 播放超過 3 秒按上一首從頭播放`, await page.evaluate(() => state.music.audio.currentTime < 3));
    await press('#mplPlay');
    await page.waitForFunction(() => state.music.audio.paused);
    ok(`${tag} 暫停保留曲名`, await page.textContent('#mplTrack') === 'Moonlake-10');
    await press('#mplPlay');
    await waitPlaying('Moonlake/Untitled-10.mp3');

    await press('[data-sleep="30"]');
    const minutes = await page.evaluate(() => Math.round((state.music.sleepAt - Date.now()) / 60000));
    ok(`${tag} 睡眠定時 30 分鐘`, minutes === 30, String(minutes));
    await press('#musicPlX');
    if (w === 375) {
      // 放空會收起大部分控制，實際點擊確認小播放器不會一併消失。
      await page.evaluate(() => setAmbient(true));
      await press('#mplAmbient [data-music="next"]');
      await waitPlaying('Moonlake/Untitled-11.mp3');
      const clearance = await page.evaluate(() => {
        const bar = document.querySelector('.controls').getBoundingClientRect();
        const credit = document.querySelector('.maplibregl-ctrl-attrib').getBoundingClientRect();
        return credit.height > 0 && credit.bottom <= bar.top;
      });
      ok(`${tag} 放空播放器讓開地圖出處`, clearance);
      await press('#mplAmbient [data-music="open"]');
      await press('#musicPlX');
    }
    await page.evaluate(() => { state.music.sleepAt = Date.now() - 10; });
    await page.waitForFunction(() => state.music.audio.paused && !state.music.sleepAt && !state.ambient);
    await press('#musicChip');
    await press('#mplAll');

    // ── D. 版面:對話框不得溢出視窗,頁面不得被撐出橫捲 ───────────────────────────
    const box = await page.evaluate(() => {
      window.MUSIC_DATA.families.forEach(f => {          // 最長的一種狀態:全部展開(每次重查,理由同 A 組)
        const b = document.querySelector(`#musicPlBody [data-fam="${f.id}"]`);
        if (b && b.getAttribute('aria-expanded') === 'false') b.click();
      });
      const d = document.querySelector('#musicPlModal .takeout-dialog').getBoundingClientRect();
      const rows = [...document.querySelectorAll('#musicPlBody .mpl-row, #musicPlBody .mpl-fam, #musicPlBody .mpl-hero')];
      const bodyBox = document.getElementById('musicPlBody').getBoundingClientRect();
      const over = rows.filter(r => r.getBoundingClientRect().right > bodyBox.right + 1).length;
      return { l: d.left, r: d.right, t: d.top, b: d.bottom, vw: innerWidth, vh: innerHeight,
        sw: document.documentElement.scrollWidth, over, rows: rows.length };
    });
    ok(`${tag} D1 對話框在視窗內(左右)`, box.l >= -1 && box.r <= box.vw + 1, JSON.stringify(box));
    ok(`${tag} D2 頁面沒被撐出橫捲`, box.sw <= box.vw + 1, JSON.stringify(box));
    ok(`${tag} D3 對話框頂端在視窗內`, box.t >= -1, JSON.stringify(box));
    ok(`${tag} D4 全部展開後沒有任何一列凸出內容區`, box.over === 0, JSON.stringify(box));

    await checkPanel('全部歌單');
    ok(`${tag} 沒有未捕捉的錯誤`, !errors.length, errors.join(', '));
    await ctx.close();
  }
  await browser.close();
}
server.close();
const bad = results.filter(r => !r.pass);
console.log(`\n總計 ${results.length} 項,PASS ${results.length - bad.length},FAIL ${bad.length}` + (NARROW ? ' ⚠️ 收窄矩陣,不算完整驗收' : ''));
process.exit(bad.length ? 1 : 0);
