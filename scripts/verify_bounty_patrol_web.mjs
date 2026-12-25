// 「巡軌島民」稱號驗收（網頁護照）：/api/bounty-me 的 patrol 欄決定顯不顯示、寫哪一句謝詞。
// 無視窗 Chromium＋WebKit；/api/* 全部替身，不碰正式站。跑法：node scripts/verify_bounty_patrol_web.mjs（SHOTS=<資料夾> 會存截圖）
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SHOTS = process.env.SHOTS || '';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = createServer((req, res) => {
  let fp = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!fp.startsWith(ROOT) || !existsSync(fp)) { res.statusCode = 404; return res.end(); }
  res.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
  res.end(readFileSync(fp));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const R = [];
const ok = (n, p, msg = '') => { R.push(!!p); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const STUB = () => {
  try { localStorage.setItem('trainmap-howto-seen', '1'); localStorage.setItem('trainmap-passport-open', '1'); localStorage.setItem('trainmap-account-uid', 'uid-patrol'); } catch (e) {}
  window.RAIL_FIREBASE_CONFIG = { apiKey: 'x', authDomain: 'x', projectId: 'x' };
  const user = { uid: 'uid-patrol', email: 't@example.com', getIdToken: async () => 'fake' };
  window.RAIL_FIREBASE_TEST_MODULES = { initializeApp: () => ({}), getAuth: () => ({}), getFirestore: () => ({}), getIdToken: async () => 'fake',
    onAuthStateChanged: (a, cb) => { setTimeout(() => cb(user), 50); }, signOut: async () => {} };
  document.addEventListener('DOMContentLoaded', () => { try { ofmNoticeShown = true; } catch (e) {} });
};
const ME = patrol => ({ actor: 'uid-patrol', points: 0, corrected: { segs: 0, adopted: 0 }, dwellStops: 0, lines: [], firsts: [], trips: [], lateBonus: [], patrol });

async function open(br, { patrol = 'rides', lang = 'zh-TW', width = 1280, height = 860, dark = false, query = '' } = {}) {
  const ctx = await br.newContext({ viewport: { width, height }, locale: 'zh-TW', timezoneId: 'Asia/Taipei', deviceScaleFactor: 2,
    ...(width < 768 ? { hasTouch: true, ...(br.browserType().name() === 'chromium' ? { isMobile: true } : {}) } : {}) });
  await ctx.addInitScript(STUB);
  if (dark) await ctx.addInitScript(() => { try { localStorage.setItem('trainmap-theme', 'dark'); } catch (e) {} });
  let meCalls = 0;
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    if (u.hostname !== '127.0.0.1') return route.abort();
    if (u.pathname === '/api/bounty-me') { meCalls++; return route.fulfill({ json: ME(patrol) }); }
    if (u.pathname === '/api/thsr-schedule') return route.fulfill({ body: readFileSync(path.join(ROOT, 'data/thsr_schedule_dense.json')), contentType: 'application/json' });
    if (u.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
    return route.continue();
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e.message || e)));
  await page.goto(`${BASE}?lang=${lang}${query}`);
  await page.waitForFunction(() => { try { return state.ready === true && !!state.account?.user?.uid; } catch (e) { return false; } }, null, { timeout: 90000 });
  if (!query) await page.waitForFunction(() => { try { return !!bountyMeMem; } catch (e) { return false; } }, null, { timeout: 30000 });
  // bountyMeMem 有值時護照未必重畫完（產品要等籌碼也回來才 renderPassport）：該有那一列的情境等它出現；逾時照舊往下讀，由 ok() 判紅
  if (!query && (patrol === 'rides' || patrol === 'report')) await page.waitForFunction(() => !!document.querySelector('#passport .ph-founding.patrol'), null, { timeout: 10000 }).catch(() => {});
  if (dark) await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
  return { ctx, page, errors, calls: () => meCalls };
}
// 面板裡那一列：文字、有沒有超出面板、圓章底色、點得到
const read = (page, box) => page.evaluate(sel => {
  const p = document.querySelector(sel), rows = [...p.querySelectorAll('.ph-founding')], el = p.querySelector('.ph-founding.patrol');
  if (!el) return { n: rows.length, on: false };
  el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect(), q = p.getBoundingClientRect(), m = el.querySelector('.pf-mark'), mr = m.getBoundingClientRect();
  const kids = [...el.querySelectorAll('b,i')].map(x => x.getBoundingClientRect());
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { n: rows.length, on: true, mark: m.textContent, name: el.querySelector('b').textContent, note: el.querySelector('i').textContent,
    inside: r.width > 0 && r.left >= q.left - .5 && r.right <= q.right + .5 && kids.every(k => k.right <= r.right + .5 && k.bottom <= r.bottom + .5),
    round: Math.abs(mr.width - mr.height) < .5 && m.scrollWidth <= m.clientWidth, bg: getComputedStyle(m).backgroundColor, hit: !!hit && el.contains(hit) };
}, box);
const openRide = async page => { await page.evaluate(() => { document.getElementById('ridePanel').hidden = true; openRidePanel(); }); };

try {
  await Promise.all([['chromium', chromium], ['webkit', webkit]].map(async ([name, type]) => {
    const br = await type.launch({ headless: true });
    try {
      const d = await open(br);
      const a = await read(d.page, '#passport');
      ok(`${name} W1 桌機護照：巡軌島民、錄程的謝詞、在面板內、點得到`, a.on && a.n === 1 && a.mark === '巡' && a.name === '巡軌島民' && a.note === '謝謝你一趟一趟搭車回報，讓地圖上的車更準' && a.inside && a.round && a.hit, JSON.stringify(a));
      ok(`${name} W2 沒有頁面錯誤`, !d.errors.length, d.errors.join(' | '));
      if (SHOTS && name === 'chromium') await d.page.locator('#passport').screenshot({ path: `${SHOTS}/桌機-亮.png` });
      await d.page.evaluate(() => { bountyMeMem.patrol = 'report'; renderPassport(); });
      const rep = await read(d.page, '#passport');
      ok(`${name} W3 回報問題的人：同一個稱號、另一句謝詞`, rep.on && rep.name === '巡軌島民' && rep.note === '謝謝你回報問題，把軌島修得更好', JSON.stringify(rep));
      // 創始島民同時有：創始在上、巡軌在下
      const both = await d.page.evaluate(() => { const s = state.plus, f = plusIsActive; plusIsActive = () => true; state.plus = { ...(s || {}), active: true, founding: true }; renderPassport();
        const out = [...document.querySelectorAll('#passport .ph-founding b')].map(x => x.textContent); plusIsActive = f; state.plus = s; renderPassport(); return out; });
      ok(`${name} W4 跟創始島民同時有：創始在上、巡軌在下`, both.join() === '創始島民,巡軌島民', both.join());
      for (const v of [null, undefined, 'x', true]) {
        const off = await d.page.evaluate(x => { bountyMeMem.patrol = x; renderPassport(); return document.querySelectorAll('#passport .ph-founding.patrol').length; }, v);
        ok(`${name} W5 patrol=${String(v)}：不顯示`, off === 0);
      }
      await d.ctx.close();
      for (const width of [360, 375, 414, 768]) {
        const m = await open(br, { width, height: 780, dark: width === 414 });
        await openRide(m.page);
        const b = await read(m.page, '#ridePanel');
        const wide = await m.page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
        ok(`${name} W6 手機 ${width}${width === 414 ? ' 暗色' : ''}：護照看得到、不溢出、點得到`, b.on && b.inside && b.round && b.hit && !wide, JSON.stringify({ ...b, wide }));
        if (SHOTS && name === 'chromium' && (width === 375 || width === 414)) await m.page.screenshot({ path: `${SHOTS}/手機${width}${width === 414 ? '-暗' : ''}.png` });
        await m.ctx.close();
      }
      if (name === 'chromium') for (const [lang, want] of [['en', 'Track Patrol Islander'], ['ja', '巡軌島民'], ['ko', '선로 순찰 섬주민']]) {
        const l = await open(br, { width: 360, height: 780, lang });
        await openRide(l.page);
        const c = await read(l.page, '#ridePanel');
        ok(`${name} W7 ${lang}：有譯文、360 寬不溢出`, c.on && c.name === want && !/謝謝你/.test(c.note) && c.inside && c.round, JSON.stringify(c));
        await l.ctx.close();
      }
    } finally { await br.close(); }
  }));
} catch (e) { ok('流程丟例外', false, String(e && e.stack || e).slice(0, 500)); }
server.close();
const pass = R.filter(Boolean).length;
console.log(`${pass}/${R.length} 通過`);
process.exitCode = pass === R.length ? 0 : 1;
