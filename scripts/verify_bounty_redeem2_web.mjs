// 兌換品加強 · 網頁車庫「7 天島民證、島民許願、印章簿送指定款」驗收（契約 v3 第 9 節，2026-12-08）
// ——Playwright 真引擎（無視窗）＋ node 靜態伺服器 ＋ 打樁的 Firebase 與 /api（打樁寫法同 verify_bounty_stamps_web.mjs）。
//
//   RW1 已登入、chips-me 有 passItems 與 wish：車庫有島民證卡（「用 200 點兌換」、紅色「兌換」鈕）與許願卡（期名讀規則檔 names、候選照規則檔順序、票數）
//   RW2 島民證：兌換視窗 → POST /api/pass-redeem（Bearer、item、requestId）→ 200「換到了！島民證有效到…」、重查 /api/plus-status；關掉後卡片寫「有效到 …」
//   RW3 島民證：503 grant_pending → 「點數已經扣了…」＋重試，重試沿用同一個 requestId；409 monthly_used → 「這個月已經換過了…這次沒有扣點。」
//   RW4 島民證：plus-status 說有通行證 → 卡片「已有通行證」、沒有紅色兌換鈕；這個月換過（used＝perMonth）→「本月已換過」
//   RW5 許願：點候選「投票」→ 視窗「投給「…」」、＋兩下變 3 票、主鈕「用 150 點投 3 票」→ POST /api/wish-vote（round、cand、votes 3、requestId）
//       → 200「投了 3 票給「…」…」；關掉後那個候選寫「你投了 3 票」
//   RW6 許願：503 → 重試沿用同一個 requestId 與票數，重試時票數鈕鎖住；重整頁面後 pending 還在（同一個 requestId、同樣票數）
//   RW7 許願還沒開跑（open:false、from 在將來）：卡片寫「12/31 開跑」、沒有投票鈕
//   RW8 印章簿 branch5（reward:'give'）蓋滿：組說明「蓋滿 5 個，送「<車名>」」、鈕「領走「<車名>」」→ POST /api/stamp-claim（set branch5、item train:ck101）
//       → 200「已入庫！這次沒有扣點數。」；關掉後底列「已領走「<車名>」」。<車名>讀 train-garage-catalog.js 的 ck101.name（12-08 C 線加進目錄，「CK101 蒸汽機車」）；
//       目錄還沒載入前頁面會先寫 CK101，所以等到車名到位才比。
//   RW9 對照：chips-me 沒有 passItems 與 wish、沒登入——都不出這兩張卡（同一頁 RW1 有）
//   RW10 英文介面：兩張卡沒有中文字（候選名讀規則檔 names.en）
//   RW11 手機版 375 × Chromium／WebKit：兩張卡沒有水平捲動、鈕不超出卡片；REDEEM2_SHOT_DIR 設了就存截圖
// 跑法：node scripts/verify_bounty_redeem2_web.mjs
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createReadStream, readFileSync, statSync, mkdirSync } from 'node:fs';
import vm from 'node:vm';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
console.log(`[G0] ROOT=${ROOT}`);
const R = [];
const ok = (n, p, msg = '') => { R.push({ n, p }); console.log(`${p ? '  ok ' : 'FAIL '} ${n}${msg ? ' — ' + msg : ''}`); };
const attempt = async (name, fn) => { try { await fn(); } catch (e) { ok(`${name}（流程丟例外）`, false, String((e && e.stack) || e).split('\n').slice(0, 3).join(' | ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function until(fn, timeout = 15000, step = 100) {
  const t0 = Date.now();
  for (;;) { try { const v = await fn(); if (v) return v; } catch (e) {} if (Date.now() - t0 > timeout) return false; await sleep(step); }
}
const SHOT_DIR = process.env.REDEEM2_SHOT_DIR || '';
if (SHOT_DIR) mkdirSync(SHOT_DIR, { recursive: true });

// 期望值讀規則檔本身，不呼叫頁面的函式。
// 許願規則自己帶（fixtures/bounty-wish-round1-20261208.json）：正式規則檔這一發不帶 chips.wish（許願先藏起來），頁面讀到的規則檔是這裡組的這一份。
const RULES0 = JSON.parse(readFileSync(path.join(ROOT, 'data/bounty_rules.json'), 'utf8'));
const RULES = { ...RULES0, chips: { ...RULES0.chips, wish: JSON.parse(readFileSync(path.join(ROOT, 'fixtures/bounty-wish-round1-20261208.json'), 'utf8')).wish } };
// 島民證的價目自己帶：正式規則檔第一發出貨不帶 chips.passItems（RevenueCat 探針過了才加同一段，交接第 4 節第 6 步）。
const WISH = RULES.chips.wish, ROUND = WISH.rounds[0], PASS = { points: 200, days: 7, perMonth: 1 };
const BRANCH = RULES.chips.stamps.sets.find(x => x.reward === 'give');
// 送的那一款的車名：讀車庫目錄檔本身（window.RailGarageCatalog），不呼叫頁面的函式。
const CATALOG = (() => { const sb = { window: {} }; vm.runInNewContext(readFileSync(path.join(ROOT, 'train-garage-catalog.js'), 'utf8'), sb); return sb.window.RailGarageCatalog; })();
const GIVE = CATALOG[BRANCH.item.slice(6)].name;
const UID = 'uid-redeem2-aaaa0001';
const UNTIL = Date.UTC(2099, 0, 8, 4, 30);   // 2099-01-08 12:30 台北：一定在將來，畫面寫「1/8 12:30」
const stamp = (id, n, day, train) => ({ id, n, first: { day, train } });
const wishBody = (over = {}) => ({ round: ROUND.id, from: ROUND.from, to: null, open: true, votePoints: WISH.votePoints, maxVotes: WISH.maxVotes,
  cands: ROUND.cands.map((id, i) => ({ id, votes: [120, 80, 40, 0][i] ?? 0, mine: 0 })), mine: 0, winner: null, launch: null, ...over });
const CHIPS = (over = {}) => ({ unit: 'point', balance: 400, unlocked: [], nextCost: 150, items: [],
  stamps: { cars: BRANCH.cars.map((id, i) => stamp(id, 1, `2026-12-0${i + 1}`, String(1200 + i))), claimed: [] },
  passItems: { 'pass:7d': { ...PASS, month: '2026-12', used: 0, last: null } }, wish: wishBody(), ...over });

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.geojson': 'application/geo+json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json', '.mp3': 'audio/mpeg', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  let f = null;
  try { const p = decodeURIComponent(new URL(req.url, 'http://x').pathname); f = path.join(ROOT, p === '/' ? 'index.html' : p); if (!f.startsWith(ROOT + path.sep) || !statSync(f).isFile()) f = null; } catch (e) { f = null; }
  if (!f) { res.statusCode = 404; return res.end('not found'); }
  res.setHeader('content-type', MIME[path.extname(f).toLowerCase()] || 'application/octet-stream');
  createReadStream(f).on('error', () => res.destroy()).pipe(res);
});
const port = await new Promise((res, rej) => { server.once('error', rej); server.listen(0, '127.0.0.1', () => res(server.address().port)); });
const BASE = `http://127.0.0.1:${port}`;

const STUB = (arg) => {
  try { localStorage.setItem('trainmap-howto-seen', '1'); } catch (e) {}
  window.RAIL_FIREBASE_CONFIG = { apiKey: 'x', authDomain: 'x', projectId: 'x' };
  const user = { uid: arg.uid, email: 't@example.com', getIdToken: async () => 'fake-id-token' };
  window.RAIL_FIREBASE_TEST_MODULES = {
    initializeApp: () => ({}), getAuth: () => ({}), getFirestore: () => ({}), getIdToken: async () => 'fake-id-token',
    onAuthStateChanged: (auth, cb) => { setTimeout(() => cb(arg.noUser ? null : user), 50); }, signOut: async () => {},
  };
  try { if (!arg.noUser) localStorage.setItem('trainmap-account-uid', arg.uid); } catch (e) {}
  document.addEventListener('DOMContentLoaded', () => { try { ofmNoticeShown = true; } catch (e) {} });
};

let chromiumBr = null, webkitBr = null;
async function newSession(br, arg = {}, ctxOpts = {}) {
  const ctx = await br.newContext({ viewport: { width: 1280, height: 860 }, locale: 'zh-TW', ...ctxOpts });
  await ctx.addInitScript(STUB, { uid: UID, ...arg });
  const s = { ctx, chipsBody: CHIPS(), rules: RULES, posts: [], passMode: 'ok', wishMode: 'ok', plusActive: false, plusCalls: 0, errors: [] };
  const json = (route, status, body) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  await ctx.route('**/*', async route => {
    const rq = route.request(), u = new URL(rq.url());
    if (u.hostname !== '127.0.0.1') return route.abort();
    if (u.pathname === '/api/chips-me') return json(route, 200, s.chipsBody);
    if (u.pathname === '/data/bounty_rules.json') return json(route, 200, s.rules);
    if (u.pathname === '/api/plus-status') { s.plusCalls++; return json(route, 200, { active: s.plusActive }); }
    if (['/api/pass-redeem', '/api/wish-vote', '/api/stamp-claim'].includes(u.pathname)) {
      let body = null; try { body = JSON.parse(rq.postData()); } catch (e) {}
      s.posts.push({ path: u.pathname, body, auth: rq.headers()['authorization'] || null, method: rq.method() });
      if (u.pathname === '/api/pass-redeem') {
        const m = s.passMode;
        if (m === 'monthly_used') return json(route, 409, { error: 'monthly_used', month: '2026-12', perMonth: 1 });
        if (m === 'grant_pending') return json(route, 503, { error: 'grant_pending' });
        const pi = { ...s.chipsBody.passItems['pass:7d'], used: 1, last: { at: Date.now(), until: UNTIL, state: 'granted' } };
        s.chipsBody = { ...s.chipsBody, balance: s.chipsBody.balance - PASS.points, passItems: { 'pass:7d': pi } };
        s.plusActive = true;
        return json(route, 200, { ok: true, item: 'pass:7d', cost: PASS.points, balance: s.chipsBody.balance, until: UNTIL, month: '2026-12', grantedNow: true });
      }
      if (u.pathname === '/api/wish-vote') {
        if (s.wishMode === '503') return json(route, 503, { error: 'vote_failed' });
        const cost = body.votes * WISH.votePoints, w = s.chipsBody.wish;
        const cands = w.cands.map(c => c.id === body.cand ? { ...c, votes: c.votes + body.votes, mine: c.mine + body.votes } : c);
        s.chipsBody = { ...s.chipsBody, balance: s.chipsBody.balance - cost, wish: { ...w, cands, mine: w.mine + body.votes } };
        return json(route, 200, { ok: true, round: body.round, cand: body.cand, votes: body.votes, cost, balance: s.chipsBody.balance, wish: s.chipsBody.wish });
      }
      const items = [...s.chipsBody.items, { item: body.item }], stamps = { ...s.chipsBody.stamps, claimed: [body.set] };
      s.chipsBody = { ...s.chipsBody, items, stamps };
      return json(route, 200, { ok: true, set: body.set, item: body.item, items, stamps });
    }
    if (u.pathname.startsWith('/api/')) return json(route, 200, {});
    return route.continue();
  });
  s.page = await ctx.newPage();
  s.page.on('pageerror', e => s.errors.push(String(e && e.message || e)));
  return s;
}
const boot = async (s, q = 'lang=zh-TW') => {
  await s.page.goto(`${BASE}/?${q}`);
  await s.page.waitForFunction(() => { try { return state.ready === true; } catch (e) { return false; } }, null, { timeout: 60000 });
};
const openGarage = async (s, logged = true) => {
  if (logged) await s.page.waitForFunction(() => { try { return !!state.account?.user?.uid; } catch (e) { return false; } }, null, { timeout: 30000 });
  await s.page.evaluate(() => openTrainGarage());
  await s.page.waitForFunction(() => !!document.querySelector('#trainGarage .g-perks'), null, { timeout: 30000 });
};
const perks = page => page.evaluate(() => {
  const box = document.querySelector('#trainGarage .g-perks');
  if (!box || box.hidden) return null;
  const pass = box.querySelector('.g-pk-pass .g-pk-card'), wish = box.querySelector('.g-pk-wish .g-pk-card');
  return {
    pass: pass && { name: pass.querySelector('.g-st-head b').textContent, sub: pass.querySelector('.g-st-head small').textContent,
      status: pass.querySelector('.g-pk-status').textContent, btn: pass.querySelector('[data-perk]')?.textContent || null, red: !!pass.querySelector('.g-st-pick') },
    wish: wish && { name: wish.querySelector('.g-st-head b').textContent, when: wish.querySelector('.g-st-head small').textContent, text: wish.textContent,
      cands: [...wish.querySelectorAll('.g-pk-cand')].map(c => ({ name: c.querySelector('b').textContent, note: c.querySelector('small').textContent, vote: c.querySelector('[data-perk]')?.dataset.perk || null })) },
  };
});
const dialog = page => page.evaluate(() => {
  const r = document.querySelector('#trainGarage .g-redeem'); if (!r || r.hidden) return null;
  const go = r.querySelector('.g-redeem-go'), v = r.querySelector('.g-redeem-votes');
  return { title: r.querySelector('h2').textContent, desc: r.querySelector('.g-redeem-desc').textContent, msg: r.querySelector('.g-redeem-msg').textContent,
    go: go.hidden ? null : go.textContent, goOn: !go.hidden && !go.disabled, do: go.dataset.do, votes: v.hidden ? null : v.querySelector('input').value,
    votesLocked: !v.hidden && v.querySelector('input').disabled };
});
const shown = page => until(async () => { const p = await perks(page); return p && (p.pass || p.wish) ? p : null; }, 20000);
const nameOf = (id, lang = 'zh') => WISH.names[id][lang];
const passCard = (s, re) => until(async () => { const p = await perks(s.page); return p?.pass && re.test(p.pass.status) ? p.pass : null; });

try {
  chromiumBr = await chromium.launch({ headless: true });

  await attempt('RW1', async () => {
    const s = await newSession(chromiumBr);
    await boot(s); await openGarage(s);
    const p = await shown(s.page);
    ok('RW1a 島民證卡：「7 天島民證」、說明 200 點換 7 天、狀態「用 200 點兌換」、紅色「兌換」鈕', !!p?.pass && p.pass.name === '7 天島民證'
      && p.pass.sub === `用 ${PASS.points} 點換 ${PASS.days} 天通行證功能，每月最多換 ${PASS.perMonth} 次。` && p.pass.status === `用 ${PASS.points} 點兌換` && p.pass.btn === '兌換' && p.pass.red, JSON.stringify(p?.pass));
    ok('RW1b 許願卡：期名讀規則檔 names.zh、「投票中」、候選照規則檔順序（名稱讀 names）、票數、每個候選都有投票鈕', !!p?.wish && p.wish.name === nameOf(ROUND.id) && p.wish.when === '投票中'
      && p.wish.cands.map(c => c.name).join() === ROUND.cands.map(id => nameOf(id)).join() && p.wish.cands[0].note === '120 票'
      && p.wish.cands.every((c, i) => c.vote === `wish:${ROUND.id}:${ROUND.cands[i]}`), JSON.stringify(p?.wish));
    ok('RW1c 沒有頁面錯誤', s.errors.length === 0, s.errors.join(' | '));

    // ── RW2：換島民證 ──
    const plusBefore = s.plusCalls;
    await s.page.click('#trainGarage .g-pk-pass [data-perk="pass:7d"]');
    const d = await until(() => dialog(s.page));
    ok('RW2a 兌換視窗：標題「7 天島民證」、說明寫不送每月點數與加成、「目前 400 點，換一張要 200 點。」、主鈕「用 200 點兌換」、沒有票數', !!d && d.title === '7 天島民證'
      && d.desc === `用 ${PASS.points} 點換 ${PASS.days} 天通行證功能，每月最多換 ${PASS.perMonth} 次。不送每月點數，錄程也沒有加成。` && d.msg === `目前 400 點，換一張要 ${PASS.points} 點。`
      && d.go === `用 ${PASS.points} 點兌換` && d.goOn && d.votes === null, JSON.stringify(d));
    await s.page.click('#trainGarage .g-redeem-go');
    const msg = await until(() => s.page.evaluate(() => { const m = document.querySelector('#trainGarage .g-redeem-msg').textContent; return /換到了/.test(m) ? m : null; }));
    const post = s.posts.find(x => x.path === '/api/pass-redeem');
    ok('RW2b 送出 POST /api/pass-redeem 一次：Bearer、item pass:7d、有 requestId', s.posts.filter(x => x.path === '/api/pass-redeem').length === 1 && post.method === 'POST'
      && post.auth === 'Bearer fake-id-token' && post.body.item === 'pass:7d' && typeof post.body.requestId === 'string' && post.body.requestId.length >= 16, JSON.stringify(post));
    ok('RW2c 200 之後：「換到了！島民證有效到 1/8 12:30，用了 200 點，還剩 200 點。」', msg === `換到了！島民證有效到 1/8 12:30，用了 ${PASS.points} 點，還剩 200 點。`, msg);
    ok('RW2d 換到之後重查了通行證資格（/api/plus-status 多一次）', await until(() => s.plusCalls > plusBefore), `${plusBefore} → ${s.plusCalls}`);
    await s.page.click('#trainGarage .g-redeem-close');
    const c = await passCard(s, /^有效到/);
    ok('RW2e 關掉後卡片「有效到 1/8 12:30」、鈕變「查看」', !!c && c.status === '有效到 1/8 12:30' && c.btn === '查看' && !c.red, JSON.stringify(c));
    ok('RW2f 沒有頁面錯誤', s.errors.length === 0, s.errors.join(' | '));
    await s.ctx.close();
  });

  await attempt('RW3', async () => {
    const s = await newSession(chromiumBr); s.passMode = 'grant_pending';
    await boot(s); await openGarage(s); await shown(s.page);
    await s.page.click('#trainGarage .g-pk-pass [data-perk="pass:7d"]');
    await s.page.click('#trainGarage .g-redeem-go');
    const d = await until(async () => { const x = await dialog(s.page); return x?.do === 'RETRY' && x.goOn ? x : null; });
    ok('RW3a 503 grant_pending：「點數已經扣了，通行證還在開通…」＋「重試」', !!d && d.msg === '點數已經扣了，通行證還在開通。按重試會接著開通，開不成會退點。' && d.go === '重試', JSON.stringify(d));
    s.passMode = 'ok';
    await s.page.click('#trainGarage .g-redeem-go');
    const done = await until(() => s.page.evaluate(() => /換到了/.test(document.querySelector('#trainGarage .g-redeem-msg').textContent)));
    const ids = s.posts.filter(x => x.path === '/api/pass-redeem').map(x => x.body.requestId);
    ok('RW3b 重試成功，兩次送的是同一個 requestId', !!done && ids.length === 2 && ids[0] === ids[1], JSON.stringify(ids));
    await s.ctx.close();

    const t = await newSession(chromiumBr); t.passMode = 'monthly_used';
    await boot(t); await openGarage(t); await shown(t.page);
    await t.page.click('#trainGarage .g-pk-pass [data-perk="pass:7d"]');
    await t.page.click('#trainGarage .g-redeem-go');
    const m = await until(async () => { const x = await dialog(t.page); return x && /這個月已經換過了/.test(x.msg) ? x : null; });
    ok('RW3c 409 monthly_used：「這個月已經換過了，下個月 1 日起可以再換。這次沒有扣點。」', !!m && m.msg === '這個月已經換過了，下個月 1 日起可以再換。這次沒有扣點。', JSON.stringify(m));
    await t.ctx.close();
  });

  await attempt('RW4', async () => {
    const s = await newSession(chromiumBr); s.plusActive = true;
    await boot(s); await openGarage(s);
    const c = await passCard(s, /^已有通行證$/);
    ok('RW4a 有付費通行證：卡片「已有通行證」、沒有紅色兌換鈕', !!c && c.btn === '查看' && !c.red, JSON.stringify(c || (await perks(s.page))?.pass));
    await s.ctx.close();
    const t = await newSession(chromiumBr);
    t.chipsBody = CHIPS({ passItems: { 'pass:7d': { ...PASS, month: '2026-12', used: 1, last: { at: 1, until: 2, state: 'granted' } } } });
    await boot(t); await openGarage(t);
    const u = await passCard(t, /^本月已換過$/);
    ok('RW4b 這個月換過、上一張已過期：卡片「本月已換過」、沒有紅色兌換鈕', !!u && !u.red, JSON.stringify(u || (await perks(t.page))?.pass));
    await t.ctx.close();
  });

  await attempt('RW5', async () => {
    const s = await newSession(chromiumBr);
    await boot(s); await openGarage(s); await shown(s.page);
    const cand = ROUND.cands[1], target = `wish:${ROUND.id}:${cand}`;
    await s.page.click(`#trainGarage [data-perk="${target}"]`);
    const d = await until(() => dialog(s.page));
    ok('RW5a 投票視窗：標題「投給「…」」、說明寫一票幾點與票留到下一期、票數 1、主鈕「用 50 點投 1 票」', !!d && d.title === `投給「${nameOf(cand)}」`
      && d.desc.startsWith(`一票 ${WISH.votePoints} 點，可以投很多票。`) && /沒選上的票留到下一期。 目前 80 票，你投了 0 票。$/.test(d.desc) && d.votes === '1' && d.go === `用 ${WISH.votePoints} 點投 1 票` && d.goOn, JSON.stringify(d));
    await s.page.click('#trainGarage .g-redeem-votes [data-votes="1"]');
    await s.page.click('#trainGarage .g-redeem-votes [data-votes="1"]');
    const d3 = await until(async () => { const x = await dialog(s.page); return x?.votes === '3' ? x : null; });
    ok('RW5b ＋兩下：票數 3、「目前 400 點，3 票要 150 點。」、主鈕「用 150 點投 3 票」', !!d3 && d3.msg === '目前 400 點，3 票要 150 點。' && d3.go === '用 150 點投 3 票', JSON.stringify(d3));
    await s.page.click('#trainGarage .g-redeem-go');
    const msg = await until(() => s.page.evaluate(() => { const m = document.querySelector('#trainGarage .g-redeem-msg').textContent; return /^投了/.test(m) ? m : null; }));
    const post = s.posts.find(x => x.path === '/api/wish-vote');
    ok('RW5c 送出 POST /api/wish-vote 一次：Bearer、round、cand、votes 3、有 requestId', s.posts.filter(x => x.path === '/api/wish-vote').length === 1 && post.auth === 'Bearer fake-id-token'
      && post.body.round === ROUND.id && post.body.cand === cand && post.body.votes === 3 && typeof post.body.requestId === 'string' && post.body.requestId.length >= 16, JSON.stringify(post));
    ok('RW5d 200 之後：「投了 3 票給「…」，用了 150 點，還剩 250 點。」', msg === `投了 3 票給「${nameOf(cand)}」，用了 150 點，還剩 250 點。`, msg);
    await s.page.click('#trainGarage .g-redeem-close');
    const p = await until(async () => { const x = await perks(s.page); return x?.wish?.cands[1]?.note.includes('你投了') ? x : null; });
    ok('RW5e 關掉後那個候選寫「83 票 · 你投了 3 票」、卡片底下寫這一期一共投了 3 票', !!p && p.wish.cands[1].note === '83 票 · 你投了 3 票' && /你這一期一共投了 3 票。/.test(p.wish.text), JSON.stringify(p?.wish));
    ok('RW5f 沒有頁面錯誤', s.errors.length === 0, s.errors.join(' | '));
    await s.ctx.close();
  });

  await attempt('RW6', async () => {
    const s = await newSession(chromiumBr); s.wishMode = '503';
    await boot(s); await openGarage(s); await shown(s.page);
    const target = `wish:${ROUND.id}:${ROUND.cands[0]}`;
    await s.page.click(`#trainGarage [data-perk="${target}"]`);
    await s.page.click('#trainGarage .g-redeem-votes [data-votes="1"]');
    await until(async () => (await dialog(s.page))?.votes === '2');
    await s.page.click('#trainGarage .g-redeem-go');
    const d = await until(async () => { const x = await dialog(s.page); return x?.do === 'RETRY' && x.goOn ? x : null; });
    ok('RW6a 503：「還沒確認投票結果…」＋重試、票數鈕鎖在 2', !!d && d.msg === '還沒確認投票結果。重試會沿用同一筆，不會重複扣。' && d.votes === '2' && d.votesLocked, JSON.stringify(d));
    // 重整：pending 留在這台裝置，重開還是那一筆（同一個 requestId、同樣票數）
    await boot(s); await openGarage(s); await shown(s.page);
    await s.page.click(`#trainGarage [data-perk="${target}"]`);
    const d2 = await until(async () => { const x = await dialog(s.page); return x?.do === 'RETRY' ? x : null; });
    ok('RW6b 重整後再開：還是「重試」、票數 2', !!d2 && d2.votes === '2' && d2.votesLocked, JSON.stringify(d2));
    s.wishMode = 'ok';
    await s.page.click('#trainGarage .g-redeem-go');
    const done = await until(() => s.page.evaluate(() => /^投了 2 票/.test(document.querySelector('#trainGarage .g-redeem-msg').textContent)));
    const sent = s.posts.filter(x => x.path === '/api/wish-vote').map(x => x.body);
    ok('RW6c 重試成功；兩次（503 那次與重整後重試）送的是同一個 requestId、都是 2 票', !!done && sent.length === 2 && new Set(sent.map(x => x.requestId)).size === 1 && sent.every(x => x.votes === 2), JSON.stringify(sent));
    ok('RW6d 沒有頁面錯誤', s.errors.length === 0, s.errors.join(' | '));
    await s.ctx.close();
  });

  await attempt('RW7', async () => {
    const s = await newSession(chromiumBr);
    s.chipsBody = CHIPS({ wish: wishBody({ open: false, from: '2099-12-31' }) });
    await boot(s); await openGarage(s);
    const p = await until(async () => { const x = await perks(s.page); return x?.wish ? x : null; });
    ok('RW7 還沒開跑：「12/31 開跑」、候選照列、沒有投票鈕', !!p && p.wish.when === '12/31 開跑' && p.wish.cands.length === ROUND.cands.length && p.wish.cands.every(c => c.vote === null), JSON.stringify(p?.wish));
    await s.ctx.close();
  });

  await attempt('RW8', async () => {
    const s = await newSession(chromiumBr);
    await boot(s); await openGarage(s);
    const set = () => s.page.evaluate(id => { const x = document.querySelector(`#trainGarage .g-st-set[data-set="${id}"]`); return x ? { sub: x.querySelector('.g-st-head small').textContent,
      full: x.querySelector('.g-st-full')?.textContent || '', btn: x.querySelector('[data-stamp-give]')?.textContent || null, foot: x.querySelector('.g-st-foot').textContent,
      slots: [...x.querySelectorAll('.g-st-slot b')].map(b => b.textContent) } : null; }, BRANCH.id);
    const b = await until(async () => { const x = await set(); return x && x.sub === `蓋滿 5 個，送「${GIVE}」` ? x : null; }, 20000) || await set();
    ok(`RW8a 台鐵支線五章：五格名稱讀 names、說明「蓋滿 5 個，送「${GIVE}」」、「蓋滿了！「${GIVE}」送給你…」、鈕「領走「${GIVE}」」`, !!b
      && b.slots.join() === BRANCH.cars.map(id => RULES.chips.stamps.names[id].zh).join() && b.sub === `蓋滿 5 個，送「${GIVE}」` && b.full === `蓋滿了！「${GIVE}」送給你，不扣點數。` && b.btn === `領走「${GIVE}」`, JSON.stringify(b));
    await s.page.click(`#trainGarage [data-stamp-give="stamp:${BRANCH.id}:${BRANCH.item}"]`);
    const d = await until(() => dialog(s.page));
    ok(`RW8b 兌換視窗：「領走「${GIVE}」」、主鈕「免費領走」、說明「一組只能領一次」`, !!d && d.title === `領走「${GIVE}」` && d.go === '免費領走' && d.goOn
      && d.msg === '蓋滿這組的獎勵：不扣點數，一組只能領一次。', JSON.stringify(d));
    await s.page.click('#trainGarage .g-redeem-go');
    const msg = await until(() => s.page.evaluate(() => { const m = document.querySelector('#trainGarage .g-redeem-msg').textContent; return /已入庫/.test(m) ? m : null; }));
    const post = s.posts.find(x => x.path === '/api/stamp-claim');
    ok('RW8c 送出 POST /api/stamp-claim：set branch5、item train:ck101；200 之後「已入庫！這次沒有扣點數。」', !!post && post.body.set === BRANCH.id && post.body.item === BRANCH.item
      && msg === '已入庫！這次沒有扣點數。', JSON.stringify({ post: post?.body, msg }));
    await s.page.click('#trainGarage .g-redeem-close');
    const after = await until(async () => { const x = await set(); return x && !x.btn ? x : null; });
    ok(`RW8d 關掉後：底列「已領走「${GIVE}」」、沒有領取鈕`, !!after && after.foot.includes(`已領走「${GIVE}」`) && after.full === '', JSON.stringify(after));
    await s.ctx.close();
  });

  await attempt('RW9', async () => {
    const cases = [['chips-me 沒有 passItems 與 wish', s => { const b = CHIPS(); delete b.passItems; delete b.wish; s.chipsBody = b; }, true], ['沒登入', () => {}, false]];
    for (const [name, set, logged] of cases) {
      const s = await newSession(chromiumBr, logged ? {} : { noUser: true }); set(s);
      await boot(s); await openGarage(s, logged);
      if (logged) await until(() => s.page.evaluate(() => { const b = document.querySelector('#trainGarage .g-scenes'); return b && !b.hidden; }));
      await sleep(1200);
      const hidden = await s.page.evaluate(() => document.querySelector('#trainGarage .g-perks').hidden);
      ok(`RW9 ${name}：不出島民證與許願卡`, hidden === true);
      await s.ctx.close();
    }
  });

  await attempt('RW10', async () => {
    const s = await newSession(chromiumBr, {}, { locale: 'en-US' });
    await boot(s, 'lang=en'); await openGarage(s);
    const p = await shown(s.page);
    const text = await s.page.evaluate(() => document.querySelector('#trainGarage .g-perks').textContent);
    ok('RW10 英文介面：兩張卡沒有中文字；卡名「7-day Islander Pass」、期名與候選讀 names.en', !!p && !/[㐀-鿿]/.test(text) && p.pass.name === '7-day Islander Pass'
      && p.wish.name === nameOf(ROUND.id, 'en') && p.wish.cands.map(c => c.name).join() === ROUND.cands.map(id => nameOf(id, 'en')).join(), text.slice(0, 400));
    await s.ctx.close();
  });

  await attempt('RW11', async () => {
    webkitBr = await webkit.launch({ headless: true });
    for (const [bn, br] of [['chromium', chromiumBr], ['webkit', webkitBr]]) {
      const s = await newSession(br, {}, { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: bn === 'chromium', hasTouch: true });
      await boot(s); await openGarage(s); await shown(s.page);
      await s.page.evaluate(() => document.querySelector('#trainGarage .g-perks').scrollIntoView({ block: 'start' }));
      await sleep(400);
      const m = await s.page.evaluate(() => {
        const d = document.querySelector('#trainGarage'), box = document.querySelector('#trainGarage .g-perks').getBoundingClientRect();
        const over = [...document.querySelectorAll('#trainGarage .g-perks button, #trainGarage .g-pk-cand')].filter(el => { const r = el.getBoundingClientRect(); return r.right > box.right + 0.5 || r.left < box.left - 0.5; }).length;
        return { sw: d.scrollWidth, cw: d.clientWidth, over };
      });
      ok(`RW11 ${bn} 375：沒有水平捲動、鈕與候選列不超出區塊`, m.sw <= m.cw && m.over === 0, JSON.stringify(m));
      if (SHOT_DIR) await s.page.screenshot({ path: path.join(SHOT_DIR, `perks-${bn}-375.png`) });
      await s.ctx.close();
    }
  });
} finally {
  await chromiumBr?.close().catch(() => {}); await webkitBr?.close().catch(() => {});
  server.close();
}
const fail = R.filter(x => !x.p).length;
console.log(`\n${R.length - fail}/${R.length} 通過`);
process.exit(fail || !R.length ? 1 : 0);
