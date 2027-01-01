// 搜尋接上車種／車型（網友回報 issue #48）驗收：chromium＋webkit，桌面搜尋框與手機查詢面板。
// 用法：node scripts/verify_search_train_type.mjs [目標目錄]   ENGINES=chromium 只跑一個引擎
//
// 判準的真值來源刻意與實作不同源（判準盲點 1）：
//   車型名稱／story 的期望值直接讀磁碟上的 data/tra_special_trains.json，不問頁面；
//   「哪些班次現在在途」由本檔自己從當日名冊的 stops 算，不呼叫頁面的 searchTypeMatch。
//   若拿頁面自己的函式當期望值，兩邊永遠自洽、這支閘門會恆綠。
// 釘死模擬時鐘 09:41（比照 verify_query_tab.mjs）：本檔的排序判準要「現在有車在跑」才有意義，
//   拿真實牆鐘跑，深夜會全線無班次 ⇒ G3／G5 集體假紅，屬三種紅裡的「環境條件」。
// 語系釘 zh-TW：車種名（自強／區間車）在別的語系會被 trainTypeName 翻掉，判準會隨機器語系假紅。
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SELF_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(process.argv[2] || SELF_ROOT);
const PORT = Number(process.env.PORT || 5281);
const BASE = `http://localhost:${PORT}/`;
const ENGINES = (process.env.ENGINES || 'chromium,webkit').split(',');
const PIN_SEC = 9 * 3600 + 41 * 60;

const results = [];
const ok = (name, pass, detail = '') => {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
};

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2', '.geojson': 'application/json' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    res.statusCode = 200; res.setHeader('content-type', 'application/json');
    if (url.pathname === '/api/thsr-schedule') return res.end(readFileSync(path.join(ROOT, 'data/thsr_schedule_dense.json')));
    return res.end('{}');
  }
  let fp = path.join(ROOT, decodeURIComponent(url.pathname));
  if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!path.resolve(fp).startsWith(ROOT) || !existsSync(fp)) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
  res.end(readFileSync(fp));
});
await new Promise(r => server.listen(PORT, r));

// G0：先證明「驗的是這棵樹」——多 worktree 並行，硬編埠號很容易連到別人的伺服器。
{
  const disk = createHash('md5').update(readFileSync(path.join(ROOT, 'index.html'))).digest('hex');
  const served = createHash('md5').update(await (await fetch(BASE)).text()).digest('hex');
  const build = (readFileSync(path.join(ROOT, 'index.html'), 'utf8').match(/const BUILD = '([^']+)'/) || [])[1];
  ok(`G0 驗的是目標目錄（${ROOT}，BUILD ${build}，md5 ${disk.slice(0, 8)}）`, disk === served, `磁碟 ${disk.slice(0, 10)} / 伺服器 ${served.slice(0, 10)}`);
  if (disk !== served) { server.close(); process.exit(1); }
}

// ── 期望值：獨立讀磁碟資料，不問頁面 ────────────────────────────────────
const SPECIAL = JSON.parse(readFileSync(path.join(ROOT, 'data/tra_special_trains.json'), 'utf8'));
// 產品讀的是 data/tra_schedule_dense.json（index.html 的 SYS 表 tra_sched.url），而且那是 14 天逐日制：
// trains[] 是整個 dateRange 的聯集（991 班），resolveScheduleDay() 再用 dates[今天] 的索引挑出當日名冊。
// 拿整份 trains 當期望值會量到 188 班自強，而使用者看到的是今天的 132 班——判準會對著錯的分母紅。
// 這裡照同一條規則自己挑一次（不呼叫頁面的函式，維持不同源）：今天不在涵蓋範圍就退回最接近的一天。
const DENSE = JSON.parse(readFileSync(path.join(ROOT, 'data/tra_schedule_dense.json'), 'utf8'));
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const DAY_KEY = DENSE.dates && DENSE.dates[TODAY] ? TODAY
  : Object.keys(DENSE.dates || {}).sort((a, b) => Math.abs(Date.parse(a) - Date.parse(TODAY)) - Math.abs(Date.parse(b) - Date.parse(TODAY)))[0];
// 昨天深夜開、過了午夜還在路上的班（例：週五的 452），產品會接進今天的名冊，期望值也要算。
const TODAY_IDX = DENSE.dates[DAY_KEY] || [], PREV_IDX = DENSE.dates[new Date(Date.parse(DAY_KEY) - 86400000).toISOString().slice(0, 10)] || [];
const OVERNIGHT = PREV_IDX.filter(i => { const last = DENSE.trains[i]?.stops?.at(-1); return last && !TODAY_IDX.includes(i) && Math.max(last.arrSec, last.depSec) > 86400; });
const SCHED = { trains: [...TODAY_IDX, ...OVERNIGHT].map(i => DENSE.trains[i]).filter(Boolean) };
console.log(`（期望值來源：data/tra_schedule_dense.json 的 ${DAY_KEY} 名冊，${SCHED.trains.length} 班（含昨夜接過來的 ${OVERNIGHT.length} 班）；全檔 ${DENSE.trains.length} 班是 ${DENSE.dateRange.join('～')} 的聯集）`);
const STOCK_BY_ID = Object.fromEntries(SPECIAL.rollingStock.map(r => [r.id, r]));
const norm = s => String(s || '').replace(/臺/g, '台').replace(/\s+/g, '').replace(/號/g, '').toLowerCase();
const carToStock = new Map();
for (const r of SPECIAL.rollingStock) for (const cn of (r.carNames || [])) carToStock.set(cn, r);

/** 本檔自己算：查詢 q 應該命中哪些班次、其中哪些現在（PIN_SEC）在途。 */
function expectHits(q) {
  const nq = norm(q);
  const stocks = SPECIAL.rollingStock.filter(r => [r.name, r.id, ...(r.carNames || [])].some(v => norm(v).includes(nq)));
  const ids = new Set(stocks.map(r => r.id));
  const trains = (SCHED.trains || []).filter(tr => {
    const st = carToStock.get(tr.carName);
    return (st && ids.has(st.id)) || norm(tr.typeName).includes(nq);
  });
  const running = trains.filter(tr => {
    const dep = tr.stops[0].depSec, arr = tr.stops[tr.stops.length - 1].arrSec;
    return dep <= PIN_SEC && PIN_SEC <= arr;
  });
  return { stocks, trains, running };
}

async function boot(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-TW' });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem('trainmap-howto-seen', '1');
      localStorage.setItem('iabHintDismiss', String(Date.now() + 1e9));
      localStorage.setItem('trainmap-appearance', 'light');
      localStorage.setItem('trainmap-language', 'zh-TW');
    } catch (e) {}
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  await page.goto(BASE + '?lang=zh-TW', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => { try { return typeof state !== 'undefined' && state.ready === true; } catch (e) { return false; } }, null, { timeout: 60000 });
  await page.evaluate(sec => { nowSecOfDay = () => sec; setSimSec(sec); state.clockAtNow = false; }, PIN_SEC);
  await page.waitForTimeout(300);
  return { ctx, page, errs };
}

/** 在搜尋框輸入 q，回傳下拉的結構化內容。 */
async function search(page, q) {
  return page.evaluate(query => {
    const inp = document.getElementById('trainSearch');
    inp.value = query;
    renderSearchDrop();
    const drop = document.getElementById('searchDrop');
    const secs = [...drop.querySelectorAll('.sd-sec')].map(e => e.textContent.trim());
    const stockRows = [...drop.querySelectorAll('.row.stock-row')].map(e => e.querySelector('.nm').textContent.trim());
    const trRows = [...drop.querySelectorAll('.row.tr-row')].map(e => ({
      no: e.querySelector('.nm').textContent.trim(),
      meta: e.querySelector('.tr-meta').textContent.trim(),
    }));
    const count = (drop.querySelector('.stn-count') || {}).textContent || '';
    const note = [...drop.querySelectorAll('.sd-note')].map(e => e.textContent.trim()).join('');
    return { hidden: drop.hidden, note, secs, stockRows, trRows, count, empty: !!drop.querySelector('.empty'), html: drop.innerHTML.length };
  }, q);
}

// 先打字再收到車型檔，防止第一次套用群組時清空輸入；同一個手機頁再走一次轉乘站的兩個同名終點。
async function mobileSearch(browser, E) {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 }, locale: 'zh-TW', colorScheme: 'dark', isMobile: true, hasTouch: true });
  await p.addInitScript(() => {
    localStorage.setItem('trainmap-howto-seen', '1');
    localStorage.setItem('trainmap-appearance', 'dark');
    localStorage.setItem('iabHintDismiss', '1');
  });
  let release;
  const pending = new Promise(resolve => { release = resolve; });
  await p.route('**/tra_special_trains.json*', async route => { await pending; await route.continue(); });
  try {
    await p.goto(BASE + '?lang=zh-TW', { waitUntil: 'domcontentloaded' });
    await p.tap('#tabSearch');
    await p.fill('#trainSearch', 'EMU800');
    await p.press('#trainSearch', 'Enter');
    ok(E('手機開站查詢等待車型資料'), (await p.innerText('#searchDrop')).includes('正在載入'));
    release();
    await p.waitForSelector('#searchDrop .tr-model', { timeout: 60000 });
    ok(E('手機資料到齊自動顯示原查詢'), await p.inputValue('#trainSearch') === 'EMU800'
      && (await p.locator('#searchDrop .tr-model').first().innerText()).includes('800'));
    const unavailable = await p.evaluate(() => {
      const stock = state.special.commuterStock;
      try {
        state.special.commuterStock = null;
        renderSearchDrop();
        return document.querySelector('#searchDrop').innerText;
      } finally { state.special.commuterStock = stock; }
    });
    ok(E('缺少車型表時明示暫時無資料'), unavailable.includes('暫時無法取得') && !unavailable.includes('查無'), unavailable);
    await p.evaluate(sec => { setSimSec(sec); state.playing = false; state.clockAtNow = false; }, PIN_SEC);
    const open = async () => {
      await p.fill('#trainSearch', '忠孝復興');
      await p.tap('#searchDrop .stn-row');
      await p.waitForSelector('.night-directions [aria-pressed=true]');
    };
    await open();
    for (const line of ['板南線', '文湖線']) {
      await p.tap(`.night-directions button:has-text("${line}"):has-text("南港展覽館")`);
      await p.tap('#boardClose');
      await p.tap('#tabSearch');
      await open();
      const v = await p.evaluate(() => {
        const button = document.querySelector('.night-directions [aria-pressed=true]');
        const rect = button.getBoundingClientRect(), box = button.parentElement.getBoundingClientRect();
        return { label: button.textContent, hero: document.querySelector('.night-next-detail').textContent,
          inside: rect.left >= box.left && rect.right <= box.right,
          hit: button.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)) };
      });
      ok(E(`手機重查忠孝復興，${line}往南港展覽館的方向鈕與大卡一致`),
        v.label.includes(line) && v.label.includes('南港展覽館') && v.hero.includes(v.label) && v.inside && v.hit, JSON.stringify(v));
    }
    const slid = await p.evaluate(() => {
      const row = () => document.querySelector('.night-directions'), picked = row().querySelector('[aria-pressed=true]').textContent;
      const far = row().scrollLeft < 40 ? row().scrollWidth : 0;
      row().scrollLeft = far;
      const before = row().scrollLeft, old = row();
      renderBoard();
      return { before, after: row().scrollLeft, rebuilt: row() !== old, same: row().querySelector('[aria-pressed=true]').textContent === picked };
    });
    ok(E('自己滑開方向列以後，看板更新不會拉回來'), slid.rebuilt && slid.same && Math.abs(slid.before - slid.after) < 1, JSON.stringify(slid));
  } finally { release(); await p.close(); }
}

for (const engine of ENGINES) {
  const browser = await (engine === 'webkit' ? webkit : chromium).launch();
  const E = n => `[${engine}] ${n}`;
  await mobileSearch(browser, E);
  const { ctx, page, errs } = await boot(browser);

  // G1 打「自強號」——issue #48 的原始症狀：改動前這裡是 0 筆＋「查無車站、車次或列車」
  {
    const exp = expectHits('自強號');
    const r = await search(page, '自強號');
    ok(E(`G1a 「自強號」不再查無（期望命中 ${exp.trains.length} 班）`), !r.empty && r.trRows.length > 0, `列出 ${r.trRows.length} 列`);
    ok(E('G1b 「自強號」列出的每一列都是自強號'), r.trRows.length > 0 && r.trRows.every(x => x.meta.includes('自強')),
      r.trRows.map(x => x.no + ':' + x.meta.slice(0, 14)).slice(0, 3).join(' / '));
    // 覆蓋率具名 gate（判準盲點 6）：分母不能無聲縮水
    ok(E('G1c 命中總數行寫出正確的班數'), r.count.includes(String(exp.trains.length)), `期望含 ${exp.trains.length}，實得「${r.count.trim()}」`);
  }

  // G1d 專考「車種(typeName)」那一層：官方 carName 本身就寫「自強(3000障)」這種字樣，
  // 所以「自強號」光靠車型那條路就全命中了——G1a–G1c 其實驗不到 typeName 比對有沒有接上
  // （突變測試實證：拿掉 typeName 那行，G1 三條仍全綠）。「復興」是純車種路徑：
  // rollingStock 八種車型的名稱與 carNames 都不含「復興」，只有班表的 typeName「莒光/復興」有。
  {
    const exp = expectHits('復興');
    const r = await search(page, '復興');
    ok(E(`G1d 前提：「復興」只有車種那條路命中（車型 ${exp.stocks.length} 種、班次 ${exp.trains.length} 班）`),
      exp.stocks.length === 0 && exp.trains.length > 0, `車型 ${exp.stocks.length}／班次 ${exp.trains.length}`);
    ok(E('G1d 「復興」查得到（考的是 typeName 比對這一層）'), r.trRows.length > 0, `列出 ${r.trRows.length} 列`);
    ok(E('G1d2 「復興」不該冒出車型列'), r.stockRows.length === 0, `車型列 ${JSON.stringify(r.stockRows)}`);
  }

  // G2 車型查詢：EMU3000 含數字，改動前會被當車次前綴查而落空
  {
    const exp = expectHits('EMU3000');
    const want = STOCK_BY_ID.emu3000.name;
    const r = await search(page, 'EMU3000');
    ok(E('G2a 「EMU3000」出現車型區'), r.secs.includes('車型') && r.stockRows.length > 0, `車型列 ${JSON.stringify(r.stockRows)}`);
    ok(E(`G2b 車型列的名稱＝資料檔的 ${want}`), r.stockRows.includes(want), `實得 ${JSON.stringify(r.stockRows)}`);
    ok(E(`G2c 「EMU3000」列出班次（期望命中 ${exp.trains.length} 班）`), r.trRows.length > 0, `列出 ${r.trRows.length} 列`);
    // 驗車次號集合而不是顯示文字：文字會隨版面調整改寫，集合才是「有沒有挑對車」的真判準
    const wantNos = new Set(exp.trains.map(t => String(t.train)));
    ok(E('G2d 「EMU3000」列出的每一班都真的是 EMU3000'), r.trRows.length > 0 && r.trRows.every(x => wantNos.has(x.no)),
      `列出 ${r.trRows.map(x => x.no).join(',')}／期望集合 ${wantNos.size} 班`);
    // G2e 版面：車型名曾經被塞進車次列，把起訖站整段擠掉（實測 tr-meta 247px 塞進 190px，
    // 而純車次查詢是 117/117 不溢出）。判準對「有沒有溢出」而不是對某個字串，改法換了也還守得住。
    const over = await page.evaluate(() => [...document.querySelectorAll('#searchDrop .row.tr-row .tr-meta')]
      .map(e => ({ t: e.textContent.trim(), sw: e.scrollWidth, cw: e.clientWidth }))
      .filter(x => x.sw > x.cw + 1));
    ok(E('G2e 車次列不溢出（起訖站看得到）'), over.length === 0,
      over.length ? `${over.length} 列溢出，例：${over[0].sw}/${over[0].cw} ${over[0].t}` : '零溢出');
  }

  // G2f 對照組：純車次查詢（本來就不含車型名）也必須不溢出——沒有這一條，
  // 上面的 G2e 在「選擇器抓到 0 個元素」時會空過（判準盲點 5：反向判準要有正向對照）。
  {
    const r = await search(page, '411');
    const m = await page.evaluate(() => [...document.querySelectorAll('#searchDrop .row.tr-row .tr-meta')]
      .map(e => ({ sw: e.scrollWidth, cw: e.clientWidth })));
    ok(E('G2f 對照：純車次查詢有列可量且不溢出'), m.length > 0 && m.every(x => x.sw <= x.cw + 1),
      `量到 ${m.length} 列，第一列 ${m[0] ? m[0].sw + '/' + m[0].cw : '無'}`);
    void r;
  }

  // G3 排序：正在跑的排前面（期望值由本檔自己從 stops 算）
  {
    const exp = expectHits('自強號');
    const r = await search(page, '自強號');
    const runningNos = new Set(exp.running.map(t => String(t.train)));
    const shown = r.trRows.map(x => x.no);
    const firstIsRunning = shown.length > 0 && runningNos.has(shown[0]);
    ok(E(`G3a 09:41 有自強號在途（分母 ${exp.running.length} 班，否則本段無意義）`), exp.running.length > 0, `在途 ${exp.running.length} / 全日 ${exp.trains.length}`);
    if (exp.running.length > 0) {
      ok(E('G3b 第一列是現在在途的班次'), firstIsRunning, `第一列 ${shown[0]}，在途集合大小 ${runningNos.size}`);
      const shownRunning = shown.filter(n => runningNos.has(n)).length;
      const prefix = shown.slice(0, Math.min(shown.length, exp.running.length)).every(n => runningNos.has(n));
      ok(E('G3c 在途班次全部排在非在途之前'), prefix, `列出 ${shown.length} 列，其中在途 ${shownRunning}`);
    }
  }

  // G4 車型介紹卡：rollingStock 的 story 在搜尋裡有了第二個入口
  {
    await search(page, '太魯閣');
    const want = STOCK_BY_ID.taroko;
    const r = await page.evaluate(() => {
      const row = document.querySelector('#searchDrop .row.stock-row');
      if (!row) return { clicked: false };
      row.click();
      const card = document.querySelector('#searchDrop .sd-named');
      return { clicked: true, title: card ? card.querySelector('.tn').textContent.trim() : '', body: card ? card.querySelector('p').textContent.trim() : '' };
    });
    ok(E('G4a 「太魯閣」有車型列可點'), r.clicked === true);
    ok(E(`G4b 點了開出介紹卡，標題＝${want.name}`), r.title === want.name, `實得「${r.title}」`);
    ok(E('G4c 介紹卡內文＝資料檔的 story'), r.body === want.story, `實得 ${r.body.length} 字 / 期望 ${want.story.length} 字`);
  }

  // G5 反向對照（判準盲點 5）：不存在的詞必須仍然查無——否則上面每一條 ok 都可能是恆真
  {
    const r = await search(page, '銀河特快霍格華茲');
    ok(E('G5a 不存在的詞仍然查無'), r.empty === true && r.trRows.length === 0 && r.stockRows.length === 0,
      `車次列 ${r.trRows.length}／車型列 ${r.stockRows.length}／empty=${r.empty}`);
    // 1 字查詢不啟動（nq.length < 2 那條），否則「自」會掃出整片
    const one = await search(page, '自');
    ok(E('G5b 單字查詢不觸發車種比對'), one.stockRows.length === 0, `車型列 ${one.stockRows.length}`);
  }

  // G6 車種：區間車／莒光也要查得到（區間車只是不必再細分車種，並不是不能查）
  {
    for (const q of ['區間車', '莒光']) {
      const exp = expectHits(q);
      const r = await search(page, q);
      ok(E(`G6 「${q}」查得到（期望 ${exp.trains.length} 班）`), exp.trains.length === 0 || r.trRows.length > 0,
        `列出 ${r.trRows.length} 列`);
    }
  }

  // G8 區間車世代（issue #152）：車型推估表 commuterStock 的車次要查得到，寫法不拘（EMU800／emu 800／800）。
  // 期望值直接讀資料檔：表上該型的車次 ∩ 今日名冊，扣掉具名列車（車次卡對它們不標推估）。
  {
    const named = new Set(SPECIAL.namedTrains.flatMap(n => n.trainNosByDate ? (n.trainNosByDate[DAY_KEY] || []) : n.trainNos));
    const expectModel = m => {
      const nos = new Set(SPECIAL.commuterStock.groups.filter(g => g.models.includes(m)).flatMap(g => g.trains));
      return new Set((SCHED.trains || []).filter(t => /區間/.test(t.carName) && nos.has(String(t.train)) && !named.has(String(t.train))).map(t => String(t.train)));
    };
    for (const [q, m] of [['EMU500', 'EMU500'], ['emu 600', 'EMU600'], ['EMU700', 'EMU700'], ['emu800', 'EMU800'], ['800', 'EMU800'], ['900', 'EMU900']]) {
      const want = expectModel(m);
      const r = await search(page, q);
      // 純數字時車次號結果排前面，不屬於這一型也合法
      const extra = r.trRows.filter(x => !want.has(x.no) && !(/^\d+$/.test(q) && x.no.startsWith(q)));
      const got = r.trRows.filter(x => want.has(x.no)).length;
      ok(E(`G8a 「${q}」列出 ${m} 的班次（今日 ${want.size} 班）`), want.size > 0 && got > 0 && extra.length === 0,
        `推估車 ${got} 列，不該出現 ${extra.map(x => x.no).join(',') || '無'}`);
      ok(E(`G8b 「${q}」總數與推估說明`), r.count.includes(String(want.size)) && r.note.includes('推估') && r.note.includes(SPECIAL.commuterStock.asOf),
        `總數「${r.count.trim()}」說明「${r.note}」`);
      if (q === 'EMU500') {
        const single = new Set(SPECIAL.commuterStock.groups.filter(g => g.models.length === 1 && g.models[0] === m).flatMap(g => g.trains));
        const active = SCHED.trains.filter(tr => want.has(String(tr.train)) && single.has(String(tr.train))
          && tr.stops[0].depSec <= PIN_SEC && PIN_SEC <= tr.stops.at(-1).arrSec);
        const first = r.trRows.slice(0, Math.min(active.length, 8));
        ok(E('G8b1 在途班次先列只有一款候選的車'), first.length > 0 && first.every(row => single.has(row.no)), first.map(x => x.no));
      }
      if (q === 'emu800') {
        const candidates = new Map(SPECIAL.commuterStock.groups.flatMap(g => g.trains.map(no => [no, g.models.map((v, i) => i ? v.slice(3) : v).join('／')])));
        const rows = r.trRows.filter(x => want.has(x.no));
        ok(E('G8b2 每列都有完整推估車型與起訖站'), rows.length > 0 && rows.every(x =>
          x.meta.includes('推估') && x.meta.includes(candidates.get(x.no)) && x.meta.includes('→')), rows[0]?.meta);
        await page.locator('#searchDrop .tr-row').first().click();
        const card = await page.evaluate(() => [document.querySelector('#tcKind').textContent, document.querySelector('#tcIntro').textContent]);
        ok(E('G8b3 點進推估班次不混入其他世代的介紹'), card[0].includes(candidates.get(rows[0]?.no))
          && card[1].includes(SPECIAL.commuterStock.asOf) && !card[1].includes('EMU900'), card);
        await page.evaluate(() => clearFollow());
      }
    }
    // 800 撞車次號：車次號那幾列照舊排在最前面
    const byNo = await page.evaluate(() => searchTrainMatch('100').map(o => String(o.tr.train)));
    const num = await search(page, '100');
    ok(E('G8c 純車次查詢不冒出推估說明、列序照舊'), byNo.length > 0 && num.note === '' && num.trRows.slice(0, byNo.length).map(x => x.no).join() === byNo.join(),
      `${num.trRows.map(x => x.no).join()}／${byNo.join()}`);
    for (const q of ['EMU300', 'EMU80', '1800']) {
      const r = await search(page, q);
      ok(E(`G8d 「${q}」不觸發區間車推估`), r.note === '', r.note);
    }
    // 台鐵不在目前分頁時（車上還沒標 sys）也要查得到
    await page.evaluate(() => { for (const tr of state.systems.find(s => s.id === 'tra_sched').data.trains) { delete tr.sys; delete tr._sp; delete tr._spDay; } });
    const cold = await search(page, 'EMU800');
    ok(E('G8e 台鐵分頁沒載入過也查得到'), cold.trRows.length > 0, `列出 ${cold.trRows.length} 列`);
  }

  // 以當天的真實班表造名冊，整班缺席、只停第一站各一班。用同一組車次重查尚未載入的情況。
  {
    const { dead, cut, a, b, time } = await page.evaluate(() => {
      const sys = state.systems.find(x => x.id === 'tra_sched'), base = sys._dailyBase || sys.data.trains;
      const all = base.filter(t => !t.loop && !t.stops._prevNight);
      const [first, second] = all.filter(t => /^\d{4}$/.test(t.train) && t.stops.filter(s => s.stop !== false).length > 4
        && base.filter(o => o.train === t.train).length === 1);
      const trains = all.filter(t => t !== first).map(t => t.train);
      applyTraDailyDelta(sys, { date: sys.data._schedDay, trains, cut: [{ no: second.train, off: [second.stops[0].name] }] });
      loadSystem(sys);
      return { dead: String(first.train), cut: String(second.train), a: first.stops[0].name, b: first.stops.at(-1).name, time: fmtHM(first.stops[0].depSec) };
    });
    const input = page.locator('#trainSearch'), row = page.locator('#searchDrop .tr-row').first(), drop = page.locator('#searchDrop');
    await input.fill(dead);
    ok(E('G9a 整班停駛的下拉列'), (await row.innerText()).includes('停駛'));
    await row.click();
    const story = await drop.innerText();
    ok(E('G9b 點列看起訖、原訂時間與公告'), [a, b, time, '官方公告這班今天停駛，改點與替代班次看公告。'].every(s => story.includes(s))
      && await drop.locator('a[href*="trc.com.tw"]').count() === 1, story);
    await input.fill(dead);
    await input.press('Enter');
    ok(E('G9c 按 Enter 說明相同，地圖沒有停駛車'), await drop.isVisible() && await drop.innerText() === story
      && await page.evaluate(no => !state.trains.some(t => t._cancelled || t.sys === 'tra_sched' && String(t.train) === no), dead));
    for (const ready of [false, null]) {
      await page.evaluate(value => { state.traDaily = value === null ? null : { ok: value }; }, ready);
      await input.fill(dead);
      await input.press('Enter');
      ok(E('G9d 名冊未就緒不說停駛 ' + ready), (await page.locator('#followBar').textContent()).includes('查無車次') && !await drop.isVisible());
    }
    await page.evaluate(() => { state.traDaily = { ok: true }; });
    await input.fill('9876543'); await input.press('Enter');
    ok(E('G9e 不存在的車次'), (await page.locator('#followBar').textContent()).includes('查無車次「9876543'));
    await input.fill(cut);
    ok(E('G9f 部分停駛不標整班停駛'), !(await row.innerText()).includes('停駛'));
    await row.click();
    ok(E('G9g 仍可跟隨照開的區間'), await page.evaluate(no => String(state.followTrain?.train) === no
      && state.traCancelled.some(t => String(t.train) === no && t._offAt), cut));
  }

  ok(E('G7 全程零 pageerror'), errs.length === 0, errs.slice(0, 2).join(' | '));
  await ctx.close();
  await browser.close();
}

server.close();
const fail = results.filter(r => !r.pass);
console.log(`\n${results.length - fail.length}/${results.length} PASS`);
if (fail.length) { console.log('FAIL:\n' + fail.map(f => ' - ' + f.name + (f.detail ? ' — ' + f.detail : '')).join('\n')); process.exit(1); }
