#!/usr/bin/env node
// 網站出貨鏈（railisland.tw 正式站）——固化成唯一入口：npm run ship-web [-- --ref <ref>] [--preview] [--full]
//
// --preview：只做到 upload（不升 100%），給使用者親試用。預覽也走同一條乾淨樹＋strip，
// 因為預覽的用途是「試那顆待出貨的產物」——上傳未 strip 的原始檔，等於試的跟要出的不是同一份，
// 而且它一旦被 promote 就是把去註解靜默退掉（本檔開頭那個 08-27 事故的成因）。
// 🔴 預覽 URL 在 Cloudflare Access 後面：curl／Playwright 只會拿到登入頁，自動化驗不了，
// 只有使用者本人開得起來——所以這條路徑刻意沒有收貨檢查，不要假裝有。
// --full：忽略閘門帳本，強制重跑全部閘門。帳本只用來加速同一產品碼的重試，不改變 strip／upload／deploy／收貨步驟。
//
// 為什麼要有這條：去註解（strip_ship_comments）是出貨的必經步驟，但它以前只是一個獨立
// npm script——任何一次「直接 wrangler versions upload」都會把原始檔出上去，去註解靜默
// 回歸（2026-08-27 音樂曲庫那次部署就是這樣把 08-26 的去註解版蓋掉的）。這支把
// 乾淨 worktree → strip（自帶 esbuild 逐 byte 等價證明）→ 上傳 → 升 100% → 對正式站
// 逐 byte 收貨 整條固化。防呆全是實際踩過的坑：
//  - 只從乾淨 detached worktree 出貨（wrangler 傳磁碟檔，.gitignore 管不到未追蹤檔）
//  - 出貨基準落後 origin/main 就停（整包替換會退掉別人的 commit）
//  - 同時只准一發正式出貨（2026-09-19 00:28 f418f5 要出 cb5fe11b、另一個 session 要出 51cd374e，
//    是用跨 session 訊息問了才沒撞）：兩發並行是「後收尾的贏」——較舊那發起跑時已過了落後檢查，
//    閘門跑完 20–35 分鐘照樣 upload＋升 100%，把較新的正式站蓋回去（BUILD、md5 都不同，步驟 4 不擋）。
//    鎖檔＝git common dir（所有 worktree 共用）下的 ship-web.lock，O_EXCL 建立，記 pid／ref／sha／起跑時間；
//    在落後檢查與所有閘門之前拿，第二發當場退、訊息點名持有者。
//    🔴 解鎖掛在 process 'exit'，不在 finally：fail() 走 process.exit，finally 根本不會跑。
//    被 kill／Ctrl-C 的那發連 'exit' 都不跑，鎖會留著；pid 已死 ⇒ 下一發自動接手。
//    --preview 不拿鎖、也不做下一條（只 upload 不升版，蓋不到正式站）。
//  - upload 前、deploy 前各認一次正式站，認不出或比出貨基準新就停：正式站 index.html 要逐 byte 等於
//    某顆 X 去註解的結果（用 X 自己的 strip 腳本重做）、data/data_manifest.json 要等於 X 那份，且 X 是
//    出貨基準的祖先（或就是它）。起跑時的落後檢查只保證「不比起跑那刻的 main 舊」，保證不了「不比正式站舊」——
//    正式站可能跑著部署時沒 push 的版本，或在閘門跑的那 30 分鐘裡被別處換掉。
//    限制（都是這個指紋照不到的地方；要補只能在出貨時把 sha 蓋進產物或版本標籤，還沒做）：
//    · 只改 worker.js 或清單外資料（*_times.json、events.json、軌道 geojson…）的 commit 指紋不變。
//      2026-09-19 量 main 最近 300 顆：動到執行期檔案的 53 顆裡有 19 顆屬此類。這種版本在線上時，
//      同指紋的祖先照樣放行——會把它的 worker／資料改動退掉。
//    · 鎖只管同一個 clone、而且只管有這段程式碼的 ship_web：別的 clone、別台機器、裸 wrangler、
//      `wrangler secret put`（會把最新上傳的版本升上線）、還沒併到這一版的舊 worktree 跑的 ship_web
//      （跑的是 cwd 那棵樹的這支檔，不是出貨 ref 裡的）都繞得過；它們只剩本發 deploy 前那次檢查擋得到，
//      而檢查到 deploy 之間仍有幾秒空窗。
//    · 判死只看 pid 在不在：pid 被別的程序重用時，死鎖會被當成活的擋下（寧可擋錯）——訊息列出 pid，
//      確認那不是 ship-web 再刪鎖檔。
//    兩道防線的邏輯在 scripts/ship_web_guard.mjs，測試：node scripts/verify_ship_web_guard.mjs
//    （本檔沒有 --help、不認得的旗標一律忽略，不帶 --preview 就是出正式站——永遠不要拿它試跑）。
//  - 內容與正式站不同但 BUILD 字串相同就停（內容不同的兩顆不准共用版號）
//  - versions deploy 的版本 ID 只取自同一次 upload 的輸出（versions list 取 [0] 會拿到最舊版）
//  - 收貨判準＝正式站 md5 與本地 stripped 檔逐 byte 相等（不是 BUILD 字串、不是抽 grep）

import { execFileSync, spawnSync as rawSpawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { pathToFileURL } from 'node:url';
import { acquireShipLock, checkProductionAncestry, deployVersionWithRetry } from './ship_web_guard.mjs';
import { createGateRunner } from './ship_web_gate_ledger.mjs';

const args = process.argv.slice(2);
const REF = (() => { const i = args.indexOf('--ref'); return i >= 0 ? args[i + 1] : 'origin/main'; })();
const PREVIEW = args.includes('--preview');
const FULL_GATES = args.includes('--full');
const PROD = 'https://railisland.tw';

const repo = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (...a) => execFileSync('git', a, { cwd: repo, encoding: 'utf8' });
const md5 = buf => crypto.createHash('md5').update(buf).digest('hex');
const fail = msg => { console.error('❌ ' + msg); process.exit(1); };
// 閘門與上傳用的 wrangler、playwright 都從這棵樹的 node_modules 借（下面 2. 會 symlink 進乾淨 worktree）。
// 缺了它，第一個用到 wrangler 的正式庫 schema 閘門只印「查不到正式庫……先補套 migration」，看起來像正式庫出事，
// 其實只是這棵樹沒有 node_modules（2026-09-26 從新開的 worktree 出貨時踩到）。所以在拿鎖、開樹之前先擋。
if (!fs.existsSync(path.join(repo, 'node_modules', 'wrangler', 'bin', 'wrangler.js'))) {
  const main = path.dirname(path.resolve(repo, git('rev-parse', '--git-common-dir').trim()));
  fail(`這棵樹沒有 node_modules（找不到 wrangler），不是正式庫的問題。先接上主 repo 的再出貨：\n   ln -sn ${path.join(main, 'node_modules')} ${path.join(repo, 'node_modules')}`);
}
async function fetchProd(pathname = '/') {
  const url = `${PROD}${pathname}${pathname.includes('?') ? '&' : '?'}bust=${Date.now()}${Math.floor(Math.random() * 1e6)}`;
  try {
    const res = await fetch(url, { redirect: 'follow' });
    return { status: res.status, body: Buffer.from(await res.arrayBuffer()) };
  } catch { return { status: 0, body: Buffer.alloc(0) }; }
}

// ── 1. preflight ──────────────────────────────────────────────────────────
git('fetch', 'origin');
const sha = git('rev-parse', REF).trim();
if (!PREVIEW) {   // 出貨鎖：比落後檢查與所有閘門都早拿，第二發當場退（設計與限制見檔頭）
  const lockPath = path.join(path.resolve(repo, git('rev-parse', '--git-common-dir').trim()), 'ship-web.lock');
  const lock = acquireShipLock({ lockPath, ref: REF, sha });
  if (!lock.ok) fail(lock.message);
  if (lock.note) console.log(lock.note);
  console.log(`出貨鎖 ✓ ${lockPath}`);
}
const behind = git('log', '--oneline', `${sha}..origin/main`).trim();
if (behind) fail(`出貨基準落後 origin/main，整包替換會退掉這些 commit：\n${behind}`);
console.log(`出貨基準 ${REF} = ${sha.slice(0, 8)}`);

// ── 2. 乾淨 worktree（只含追蹤檔＝結構性排除所有未追蹤檔）──────────────────
const wt = fs.mkdtempSync(path.join(os.tmpdir(), 'ship-web-'));
git('worktree', 'add', '--detach', '--force', wt, sha);
let ok = false;
try {
  fs.symlinkSync(path.join(repo, 'node_modules'), path.join(wt, 'node_modules'));

  // ── 2.3 閘門的 Chromium 走真 GPU 的無頭模式（2026-09-26）─────────────────────────────
  // 預設的 chromium.launch() 是 chrome-headless-shell，WebGL 走 SwiftShader 軟體算繪，開地圖的閘門光 GPU 程序
  // 就佔 4–5 顆核心，十幾個 session 並行時互相拖慢、計時型閘門假紅。scripts/pw_gpu_preload.mjs 替沒指定
  // channel 的 launch 補 channel:'chromium'（同一版 Chromium 的無頭模式、ANGLE Metal），閘門檔不用改。
  // 只掛在閘門段：strip 與 wrangler 之前還原。出貨樹沒有這支就維持 headless shell。
  const nodeOptionsBefore = process.env.NODE_OPTIONS;
  const gpuPreload = path.join(wt, 'scripts', 'pw_gpu_preload.mjs');
  if (fs.existsSync(gpuPreload)) {
    process.env.NODE_OPTIONS = [nodeOptionsBefore, `--import=${pathToFileURL(gpuPreload).href}`].filter(Boolean).join(' ');
    console.log("閘門 Chromium：channel 'chromium' 無頭模式（真 GPU）");
  }

  // 閘門帳本只複用「同一份產品程式碼」已綠的結果；產品／i18n／App 任一變動仍全跑。
  // 帳本讀寫失敗時 fail-open 成全跑，--full 可人工強制全跑；正式 D1 schema 永遠重查。
  const commonGitDir = path.resolve(repo, git('rev-parse', '--git-common-dir').trim());
  const ledgerPath = process.env.SHIP_WEB_LEDGER
    ? path.resolve(repo, process.env.SHIP_WEB_LEDGER)
    : path.join(commonGitDir, 'ship-web-gates.json');
  const gateRunner = createGateRunner({ root: wt, ledgerPath, sha, forceFull: FULL_GATES, spawnSync: rawSpawnSync });
  const spawnSync = (command, childArgs, options) => gateRunner.run(command, childArgs, options);
  console.log(`閘門帳本：${ledgerPath}${FULL_GATES ? '（--full：本發強制全跑）' : ''}`);

  // ── 2.4 正式庫 schema：出貨的程式碼要讀寫的表與欄，正式 D1 都要有（唯讀查詢，約 3 秒）──────────
  // 2026-09-24 發現正式庫從沒套 0012，v0904d 起跟車卡每次綁定都 503、近三週靜默全停；本機驗收自己套齊
  // schema，照不到正式庫漏套。排在所有閘門之前：缺 migration 就別先跑 30 分鐘閘門。預覽也跑（共用同一個 D1）。
  // 查不到正式庫（exit 2）同樣擋下——驗不了不等於通過。
  const remoteSchema = spawnSync('node', [path.join(wt, 'scripts', 'verify_remote_schema.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(remoteSchema.stdout || ''); process.stderr.write(remoteSchema.stderr || '');
  if (remoteSchema.status !== 0) fail('正式庫 schema 與 schema/*.sql 不一致或查不到——先補套 migration（正式庫寫入須先確認）再出貨（單獨重跑：node scripts/verify_remote_schema.mjs）');

  // ── 2.45 更新紀錄字數閘門（最近更新最多 8 條、每條 ≤90 字；完整歷史每條 ≤120 字）─────────────
  // 09-08、09-25 兩次超長都是推上 main 之後才被別的 session 抓到。09-26 先掛進 pre-push
  // （check_changelog_copy_commit.mjs），但 --ref 出貨可以不經過推 main，所以出貨鏈也要一道。
  // 純 node、毫秒級，排在 2.5 前面：超長就別先跑後面那些瀏覽器閘門。
  // 同 i18n：驗的是【這棵乾淨出貨樹】那一份（verify 讀自己上一層的 index.html）；半路崩掉也是非 0，一樣擋。
  const copy = spawnSync('node', [path.join(wt, 'scripts', 'verify_changelog_copy.mjs')], { encoding: 'utf8' });
  process.stdout.write(copy.stdout || ''); process.stderr.write(copy.stderr || '');
  if (copy.status !== 0) fail('更新紀錄字數未過——把列出的條目縮短再出貨（單獨重跑：npm run check-copy）');

  // 官網加班車補充要同時進班表與當日名冊，日期不能跨日／跨年沿用。
  const traSupplements = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_schedule_supplements.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(traSupplements.stdout || ''); process.stderr.write(traSupplements.stderr || '');
  if (traSupplements.status !== 0) fail('台鐵公告加班車補充未通過（單獨重跑：npm run check-tra-supplements）');

  // ── 2.5 i18n 稽核閘門（漏譯不准出貨）──────────────────────────────────────
  // 捷運官方倒數與逐車模型：純函式、隔離 mock worker，不呼叫正式即時 API。
  // 必須在 strip 前驗前端接線，避免倒數再次被備援或動畫時鐘覆蓋。
  for (const name of ['verify_ntm_live_model', 'verify_ntm_worker', 'verify_metro_countdown_source']) {
    const check = spawnSync('node', [path.join(wt, 'scripts', name + '.mjs')],
      { cwd: wt, encoding: 'utf8', env: { ...process.env, NTM_MODEL_MUTATION: '', NTM_WORKER_MUTATION: '', METRO_COUNTDOWN_MUTATION: '' } });
    process.stdout.write(check.stdout || ''); process.stderr.write(check.stderr || '');
    if (check.status !== 0) fail(`捷運即時倒數守門未過：${name}`);
  }
  // 邊緣快取寫入守門：worker.js 每個 cache.put 呼叫點的結構性斷言＋實跑。原本沒掛出貨鏈；
  // 新北即時查詢「失敗時重複寫邊緣」這種突變，verify_ntm_worker 抓不到、只有它抓得到。
  const edgePut = spawnSync('node', [path.join(wt, 'scripts', 'verify_edge_cache_put.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(edgePut.stdout || ''); process.stderr.write(edgePut.stderr || '');
  if (edgePut.status !== 0) fail('邊緣快取寫入守門未過：verify_edge_cache_put');
  // AI 營運整理（/api/rail-status＋cron）：本機 D1＋假官網＋假 Claude 串流，不呼叫真 API。
  const railAi = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_ai_status.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(railAi.stdout || ''); process.stderr.write(railAi.stderr || '');
  if (railAi.status !== 0) fail('AI 營運整理守門未過（單獨重跑：npm run check-rail-ai-status）');
  // AI 營運整理推播（草稿分級、核可、分批送）：本機 D1＋假 Claude＋假 APNs，不推任何東西。
  const railPush = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_push.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(railPush.stdout || ''); process.stderr.write(railPush.stderr || '');
  if (railPush.status !== 0) fail('AI 營運整理推播守門未過（單獨重跑：npm run check-rail-push）');
  // 旅客事故回報（/api/incident）：距離、票數、通知分級、查證與帳號刪除。本機 D1＋假 Claude＋假推播，不送任何東西。
  for (const args of [['verify_incident_report.mjs'], ['build_incident_places.mjs', '--check'], ['build_incident_help.mjs', '--check']]) {
    const incident = spawnSync('node', [path.join(wt, 'scripts', args[0]), ...args.slice(1)], { cwd: wt, encoding: 'utf8' });
    process.stdout.write(incident.stdout || ''); process.stderr.write(incident.stderr || '');
    if (incident.status !== 0) fail(`旅客事故回報守門未過：${args[0]}（單獨重跑：npm run check-incident）`);
  }
  // 開列車今日任務的排名（/api/drive-rank）：算名次、灌票上限、截止時間、每日刪除與總開關。本機 D1，不連正式庫。
  const driveRank = spawnSync('node', [path.join(wt, 'scripts', 'verify_drive_rank.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(driveRank.stdout || ''); process.stderr.write(driveRank.stderr || '');
  if (driveRank.status !== 0) fail('開列車排名守門未過（單獨重跑：npm run check-drive-rank）');
  // AI 一句話排行程（/api/trip-ask*）：試用與上限、說明的車次時刻驗證、7 天刪除。本機 D1＋假 Claude＋假 Firebase。
  const tripAsk = spawnSync('node', [path.join(wt, 'scripts', 'verify_trip_ask.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(tripAsk.stdout || ''); process.stderr.write(tripAsk.stderr || '');
  if (tripAsk.status !== 0) fail('AI 一句話排行程守門未過（單獨重跑：npm run check-trip-ask）');
  // 行程「跟這趟」P3／P4（laBind 收整趟、交棒、改搭、出狀況判斷）與整段提醒：真 SQLite D1 替身＋假 TDX／APNs，不推任何東西。
  for (const [name, npmName] of [['verify_trip_impact', 'check-trip-impact'], ['verify_la_trip', 'check-la-trip'], ['verify_la_trip_remind', 'check-la-trip-remind']]) {
    const r = spawnSync('node', [path.join(wt, 'scripts', name + '.mjs')], { cwd: wt, encoding: 'utf8' });
    process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
    if (r.status !== 0) fail(`行程跟這趟守門 ${name} 未過（單獨重跑：npm run ${npmName}）`);
  }
  // 高鐵指定日期（/api/thsr-schedule?date=）：只給 D1 那一天、日期範圍、快取鍵帶日期；不帶 date 行為不變。
  const thsrDay = spawnSync('node', [path.join(wt, 'scripts', 'verify_thsr_schedule_day.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(thsrDay.stdout || ''); process.stderr.write(thsrDay.stderr || '');
  if (thsrDay.status !== 0) fail('高鐵指定日期守門未過（單獨重跑：node scripts/verify_thsr_schedule_day.mjs）');
  const thsrExtra = spawnSync('node', [path.join(wt, 'scripts', 'verify_thsr_extra.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(thsrExtra.stdout || ''); process.stderr.write(thsrExtra.stderr || '');
  if (thsrExtra.status !== 0) fail('高鐵當日加開補班守門未過（單獨重跑：npm run check-thsr-extra）');
  const traCancel = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_cancel.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(traCancel.stdout || ''); process.stderr.write(traCancel.stderr || '');
  if (traCancel.status !== 0) fail('台鐵臨時停駛守門未過（單獨重跑：node scripts/verify_tra_cancel.mjs）');

  // 🔴 位置不可移到 strip 之後:check_i18n 的 evaluateConstBlock 拿【註解】當區塊結束標記
  //    （'// 有精選特色'、'// 播放/速度/時間'），strip 把註解刪光之後它會報「找不到內容區塊」
  //    ——整條出貨鏈會每次都假紅卡死。2026-08-29 實測:同一顆 strip 前 exit 0、strip 後 exit 1。
  // 驗的是【這棵乾淨出貨樹】而不是呼叫者的工作樹（腳本 root 由自身檔案位置推導）；實測用
  // 「只弄壞乾淨樹的 index.html」確認過:乾淨樹紅、呼叫者工作樹綠，兩者確實獨立。
  const i18n = spawnSync('node', [path.join(wt, 'scripts', 'check_i18n.mjs')], { encoding: 'utf8' });
  process.stdout.write(i18n.stdout || ''); process.stderr.write(i18n.stderr || '');
  if (i18n.status !== 0) fail('i18n 稽核未過——補齊 en/ja 再出貨（單獨重跑：npm run check-i18n）');

  // ── 2.5b i18n 瀏覽器驗收（Chromium＋WebKit）──────────────────────────────
  // 2.5 是靜態掃描，看不到「畫出來的畫面」：切換語言後殘留前一種語言、App 的「更多」面板、法務頁、
  // 手機四寬度的可見中文，都只有真的開瀏覽器才量得到(2026-09-19 App 英日文實測抓到的那一批，
  // 靜態掃描全綠)。這支此前沒有任何呼叫者，而且還要人先起一個 5178 的 server 才跑得動。
  // 🔴 洗掉繼承來的 RAIL_I18N_URL：有值時它改連既有 server、驗的可能是別棵樹（G0 會擋，但別讓它發生）。
  const i18nBrowser = spawnSync('node', [path.join(wt, 'scripts', 'verify_i18n.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, RAIL_I18N_URL: '' } });
  process.stdout.write(i18nBrowser.stdout || ''); process.stderr.write(i18nBrowser.stderr || '');
  if (i18nBrowser.status !== 0) fail('i18n 瀏覽器驗收未過——英日文畫面有中文殘留或切換語言殘留（單獨重跑：npm run check-i18n-browser）');

  // ── 2.6 部署設定的「整包覆蓋」防線 ────────────────────────────────────────
  // `triggers.crons` 與 `.assetsignore` 都是宣告式整包覆蓋:部署時拿檔案裡那份【取代】現況。
  // 少一條不會有任何錯誤訊息——git 不當衝突、wrangler 不報錯、worker.js 的程式碼一行不少,
  // 只是那個分支永遠不會被呼叫,而少掉的東西可能不可重現（北捷帳本每分鐘的官方取樣）。
  // 這是唯一會在部署前擋下來的地方。同 i18n:驗的是【這棵乾淨出貨樹】那一份。
  const cfg = spawnSync('node', [path.join(wt, 'scripts', 'check_deploy_config.mjs')], { encoding: 'utf8' });
  process.stdout.write(cfg.stdout || ''); process.stderr.write(cfg.stderr || '');
  if (cfg.status !== 0) fail('部署設定檢查未過——cron 或資產排除少了東西,出貨會靜默關掉功能'
    + '（單獨重跑：npm run check-deploy-config）');

  // ── 2.61 網頁登入的 CSP 防線 ──────────────────────────────────────────────
  // 2026-09-10 issue #54:CSP 少了 apis.google.com 與 frame-src,網頁登入從第一天就死在
  // auth/internal-error。三重靜默(不報錯、錯誤字面不提 CSP、本機 server 不送 CSP)⇒
  // 只有掛在出貨鏈上才擋得住(「不在出貨鏈上的驗收腳本等於不存在」)。純 node,毫秒級。
  const loginCsp = spawnSync('node', [path.join(wt, 'scripts', 'verify_web_login_csp.mjs')], { encoding: 'utf8' });
  process.stdout.write(loginCsp.stdout || ''); process.stderr.write(loginCsp.stderr || '');
  if (loginCsp.status !== 0) fail('網頁登入的 CSP 檢查未過——出貨會讓登入回到 auth/internal-error'
    + '（單獨重跑：npm run check-web-login-csp）');

  // ── 2.62 出貨防線自己的守門人(並行鎖、認正式站;純 node、離線、約 10 秒)────────────
  // 防線壞掉的症狀是「該擋的沒擋」,平常完全看不出來;而本檔不能試跑,只有這支測得到它。
  const shipGuard = spawnSync('node', [path.join(wt, 'scripts', 'verify_ship_web_guard.mjs')], { encoding: 'utf8' });
  process.stdout.write(shipGuard.stdout || ''); process.stderr.write(shipGuard.stderr || '');
  if (shipGuard.status !== 0) fail('出貨防線的守門人未過——並行鎖或認正式站的判定壞了'
    + '（單獨重跑：npm run check-ship-web-guard）');

  // ── 2.63 閘門帳本自檢（純 node、離線，不呼叫 ship-web）──
  const gateLedger = spawnSync('node', [path.join(wt, 'scripts', 'verify_ship_web_gate_ledger.mjs')], { encoding: 'utf8' });
  process.stdout.write(gateLedger.stdout || ''); process.stderr.write(gateLedger.stderr || '');
  if (gateLedger.status !== 0) fail('出貨閘門帳本未過——產品指紋、更新紀錄例外、失敗重試或 --full 壞了'
    + '（單獨重跑：npm run check-ship-web-gates）');

  // 高雄輕軌閉環：資料、位置與五節車身都要通過 C37↔C1，不能只驗線內中段。
  for (const script of ['verify_klrt_loop.mjs', 'verify_klrt_loop_browser.mjs']) {
    const klrtLoop = spawnSync('node', [path.join(wt, 'scripts', script)],
      { cwd: wt, encoding: 'utf8', env: { ...process.env, BASE_URL: '', KLRT_WIDTHS: '', EXPECTED_BUILD: '' } });
    process.stdout.write(klrtLoop.stdout || ''); process.stderr.write(klrtLoop.stderr || '');
    if (klrtLoop.status !== 0) fail('高雄輕軌閉環驗收未過：' + script);
  }

  // ── 2.65 辦公日曆表兩份副本的同步 ──────────────────────────────────────────
  // index.html 的 TW_DAYTYPE(前端選捷運班表)與 data/tw_daytype.json(worker 做北捷逐班綁定)
  // 是同一份資料的兩個副本,補新年度時「補一邊忘另一邊」不會有任何錯誤訊息——
  // 只有某個假日的班表與綁定會靜靜出錯。同上:驗的是【這棵乾淨出貨樹】那一份。
  const daytype = spawnSync('node', [path.join(wt, 'scripts', 'check_daytype_sync.mjs')], { encoding: 'utf8' });
  process.stdout.write(daytype.stdout || ''); process.stderr.write(daytype.stderr || '');
  if (daytype.status !== 0) fail('辦公日曆表同步檢查未過——兩份副本分岔了'
    + '（單獨重跑：npm run check-daytype-sync）');

  // ── 2.66 週末／連假活動（純 node 兩支，合計不到 0.1 秒）────────────────────────
  // 同 2.8 的判例：這兩支不吃瀏覽器，沒有理由不掛（「不在出貨鏈上的驗收腳本等於不存在」）。
  // core 驗純函式層的判定（假期區間、兩層分流、去重、標題文案）；api 除了回傳形狀之外，
  // 還【真的把 weekendBoard() 執行一次】驗資產接線，以及把 weekend.html 的算繪函式抽出來
  // 餵核心層真的產出的資料，守住「核心層改欄位名 → 頁面站名整批消失」那條接縫。
  // 🔴 這兩件事都是【別人改東西時會靜默壞掉】的類型：改 worker.js 的資產順序、改
  // weekend_core 的欄位名，畫面照樣有東西、HTTP 照樣 200，只是永遠 0 場或站名全空。
  //
  // 另外兩支（verify_weekend_page／verify_weekend_entry）刻意【不】掛進來，理由用 2.8 同一把尺：
  //   (a) 它們要 Playwright ＋一個服著整棵樹的靜態站（現在吃 VURL），而本鏈的乾淨 worktree
  //       沒有人在服它——要掛就得先把兩支改成自己起 server（follow_pin／boot_partial_sched
  //       的做法），那是在併入前一輪動兩支已經全綠的腳本，風險大於收益；
  //   (b) 它們獨有的涵蓋範圍是「瀏覽器裡的渲染、點擊、注入防護」，而那些只在有人動
  //       weekend.html 或探索面板那一列時才會回歸——那時人就在跑它們。會被【別人】無聲弄壞的
  //       那一半（接線與跨層欄位契約）已經由上面的 api 這支接住了。
  //   單獨重跑（要自己起靜態站）：
  //       python3 -m http.server 5187 &  然後 npm run check-weekend-page / check-weekend-entry
  const platforms = spawnSync('node', [path.join(wt, 'scripts', 'verify_platforms.mjs')], { encoding: 'utf8' });
  process.stdout.write(platforms.stdout || ''); process.stderr.write(platforms.stderr || '');
  if (platforms.status !== 0) fail('月台日期、有效期限或代理快取檢查未通過');

  const wkCore = spawnSync('node', [path.join(wt, 'scripts', 'verify_weekend_core.mjs')], { encoding: 'utf8' });
  process.stdout.write(wkCore.stdout || ''); process.stderr.write(wkCore.stderr || '');
  if (wkCore.status !== 0) fail('週末活動純函式層未過——假期區間／分流／去重／標題文案壞了'
    + '（單獨重跑：npm run check-weekend-core）');

  const wkApi = spawnSync('node', [path.join(wt, 'scripts', 'verify_weekend_api.mjs')], { encoding: 'utf8' });
  process.stdout.write(wkApi.stdout || ''); process.stderr.write(wkApi.stderr || '');
  if (wkApi.status !== 0) fail('週末活動 API 未過——handler 的資產接線、快取金鑰或跨層欄位契約壞了'
    + '（單獨重跑：npm run check-weekend-api）');

  const historic = spawnSync('node', [path.join(wt, 'scripts', 'verify_historic_assets.mjs')], { encoding: 'utf8' });
  process.stdout.write(historic.stdout || ''); process.stderr.write(historic.stderr || '');
  if (historic.status !== 0) fail('歷史建物資產或定位契約未通過');
  const tainanMemory = spawnSync('node', [path.join(wt, 'scripts', 'verify_tainan_memory.mjs')], { encoding: 'utf8' });
  process.stdout.write(tainanMemory.stdout || ''); process.stderr.write(tainanMemory.stderr || '');
  if (tainanMemory.status !== 0) fail('台南地面鐵道封存雜湊、班次或沿軌接續未通過');
  // 10/16 實測重播（與 9/12 並列）：這個目錄的封存雜湊、班次與沿軌接續、實測時刻、單線雙向、股道占用、頁面與主站入口。
  const tainanMemory1016 = spawnSync('node', [path.join(wt, 'scripts', 'verify_tainan_memory.mjs'), '--date', '2026-10-16'], { encoding: 'utf8' });
  process.stdout.write(tainanMemory1016.stdout || ''); process.stderr.write(tainanMemory1016.stderr || '');
  if (tainanMemory1016.status !== 0) fail('台南地面鐵道 10/16 實測重播：封存雜湊、實測時刻、單線雙向或股道占用未通過'
    + '（單獨重跑：node scripts/verify_tainan_memory.mjs --date 2026-10-16）');
  const railLevels = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_levels.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(railLevels.stdout || ''); process.stderr.write(railLevels.stderr || '');
  if (railLevels.status !== 0) fail('軌道上下層、交叉淨距或來源剖面版本未通過');
  // 示意線的高度表用線形指紋查：線形改了沒重產就查不到，那條線退回平面圖層、沒有錯誤訊息——
  // 起伏地形上變粗變糊，新地景上多疊一條彩色線（其他線在新地景下都收起來了）。
  const farProfiles = spawnSync('node', [path.join(wt, 'scripts', 'verify_3d_terrain_clearance.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(farProfiles.stdout || ''); process.stderr.write(farProfiles.stderr || '');
  if (farProfiles.status !== 0) fail('示意線的高度表沒跟上線形，或軌道穿進地形（重產：npm run build-3d-display-profiles；單獨重跑：npm run check-3d-terrain-clearance）');
  // 場景包裡有寫死高度的隧道列，線形改了沒對上，車開到那個站間車窗就停住。
  const tunnelRows = spawnSync('node', [path.join(wt, 'scripts', 'verify_ride_tunnel_rows.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(tunnelRows.stdout || ''); process.stderr.write(tunnelRows.stderr || '');
  if (tunnelRows.status !== 0) fail('列車視角的隧道高度跟線形對不上，車開到那裡車窗會停住（單獨重跑：node scripts/verify_ride_tunnel_rows.mjs）');
  // 地下段的隧道斷面跟著旁邊的股道開，接點漏一段就會有牆橫在鋼軌上，或月台頭尾看得到天空
  const tunnelWalls = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', 'check_ride_tunnel_walls.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(tunnelWalls.stdout || ''); process.stderr.write(tunnelWalls.stderr || '');
  if (tunnelWalls.status !== 0) fail('列車視角的地下段有牆擋在軌道上，或月台頭尾沒有封起來（單獨重跑：node scripts/check_ride_tunnel_walls.mjs）');
  // 車包只帶自己那條線的隧道口；別條線的接不到，直通車開過去就看到隧道像管子浮在半空
  const throughPortals = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', 'check_ride_through_portals.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(throughPortals.stdout || ''); process.stderr.write(throughPortals.stderr || '');
  if (throughPortals.status !== 0) fail('直通車開進別條線會少掉隧道口與山體（修法：node scripts/patch_ride_ports.mjs --write；單獨重跑：node scripts/check_ride_through_portals.mjs）');
  // 到月台坐坐：車門開哪一側由車窗那邊決定，月台擺哪一側在站的平面檔，兩邊分開改，各自的檢查都過，合在一起車門會開在沒有月台的那一側
  const seatSides = spawnSync('node', [path.join(wt, 'scripts', 'verify_ride_seat_sides.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(seatSides.stdout || ''); process.stderr.write(seatSides.stderr || '');
  if (seatSides.status !== 0) fail('到月台坐坐（台鐵）有方向的車門開在沒有月台的那一側，或車配到別座月台（單獨重跑：node scripts/verify_ride_seat_sides.mjs）');
  // 車走錯股道，畫面上照樣開得順，只有跟派車表或月台別對照才看得出來
  for (const [file, what] of [['check_ride_main_tracks.mjs', '台鐵列車視角走的股道跟地圖派車對不上'], ['check_beitou_arrival.mjs', '北投區間車沒有進第 3 月台，或進站時跳股']]) {
    const r = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', file)], { cwd:wt, encoding:'utf8' });
    process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
    if (r.status !== 0) fail(`${what}（單獨重跑：node scripts/${file}）`);
  }
  // 開列車靠車包裡的幾個接點接手駕駛；車包重做後少一個，車就開不動
  const driveHooks = spawnSync('node', [path.join(wt, 'scripts', 'check_drive_hooks.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(driveHooks.stdout || driveHooks.stderr || '');
  if (driveHooks.status !== 0) fail('開列車接不上車窗頁的車包（單獨重跑：node scripts/check_drive_hooks.mjs）');
  // 聲音程式算到一半當掉，瀏覽器裡只會安靜下來，再每幾秒整組重建一次，畫面跟著頓
  const driveSound = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', 'check_drive_sound.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(driveSound.stdout || ''); process.stderr.write(driveSound.stderr || '');
  if (driveSound.status !== 0) fail('開列車有車款的聲音算到一半會當掉，或整段沒有聲音（單獨重跑：node scripts/check_drive_sound.mjs）');
  // 速限、坡度、停車點照車窗頁的里程排，線形改了沒重產就停不準月台
  const driveTrack = spawnSync('node', [path.join(wt, 'scripts', 'build_drive_track.mjs'), '--check'], { cwd:wt, encoding:'utf8' });
  process.stderr.write(driveTrack.stderr || '');
  if (driveTrack.status !== 0) fail('開列車的線路資料沒跟上車窗頁的線形（重產約 20 秒：node scripts/build_drive_track.mjs；單獨重跑：加 --check）');
  // 解鎖的車少一款、多一款都沒有錯誤訊息；今日任務的題目用完就改成當場抽，抽到的不一定開得完
  const driveUnlocks = spawnSync('node', [path.join(wt, 'scripts', 'check_drive_unlocks.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(driveUnlocks.stdout || ''); process.stderr.write(driveUnlocks.stderr || '');
  if (driveUnlocks.status !== 0) fail('開列車的解鎖規則、四語文字或今日任務題目檔不對（單獨重跑：node scripts/check_drive_unlocks.mjs）');
  // 紀錄存進帳號要兩台相加、換帳號不混；算錯不會有錯誤訊息，只會把人家的里程弄丟
  const driveAccount = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', 'check_drive_account.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(driveAccount.stdout || ''); process.stderr.write(driveAccount.stderr || '');
  if (driveAccount.status !== 0) fail('開列車的登入、通行證或帳號紀錄不對（單獨重跑：node scripts/check_drive_account.mjs）');
  const driveOwn = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', 'check_drive_own.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write((driveOwn.stdout || '') + (driveOwn.stderr || ''));
  if (driveOwn.status !== 0) fail('開列車選單的自製列車不對（單獨重跑：node scripts/check_drive_own.mjs）');
  // 路線、車種或班表改了，排好的題目可能對不上站名、停幾站或表定秒數
  const driveDaily = spawnSync('node', [path.join(wt, 'scripts', 'build_drive_daily.mjs'), '--check'], { cwd:wt, encoding:'utf8' });
  process.stdout.write(driveDaily.stdout || ''); process.stderr.write(driveDaily.stderr || '');
  if (driveDaily.status !== 0) fail('今日任務的題目檔跟現在的路線或車種對不上（單獨重跑：node scripts/build_drive_daily.mjs --check）');
  // 自強號、高鐵這類不是每站都停的車：任務、推薦與自己選路線時停的站要照官方班表
  const driveHalts = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', 'check_drive_halts.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(driveHalts.stdout || ''); process.stderr.write(driveHalts.stderr || '');
  if (driveHalts.status !== 0) fail('開列車有車停在它平常不停的站（單獨重跑：node scripts/check_drive_halts.mjs）');
  // 「下載整條線」照檔案內容核對，清單沒跟上就下載失敗；漏了檔則是沒網路時開不起來，連著線看不出來
  for (const args of [['build_line_offline.mjs', '--check'], ['check_line_store.mjs'], ['check_drive_offline.mjs']]) {
    const lineOffline = spawnSync('node', [path.join(wt, 'scripts', args[0]), ...args.slice(1)], { cwd:wt, encoding:'utf8' });
    process.stdout.write(lineOffline.stdout || ''); process.stderr.write(lineOffline.stderr || '');
    if (lineOffline.status !== 0) fail(`開列車的「下載整條線」未過（單獨重跑：node scripts/${args.join(' ')}）`);
  }
  // 機車頭選了哪種客車、幾節，車外要照著畫；遊戲手把放著沒碰，不能把拉好的把手帶走
  for (const [file, what] of [['check_drive_coaches.mjs', '開列車有機車頭的車外畫的不是選的客車'], ['check_drive_next_signal.mjs', '開列車的前方號誌沒通過就換了一架，或換的時候沒交代'], ['check_drive_pad.mjs', '開列車的遊戲手把放著沒碰也會搶走把手'],
    ['check_drive_touch.mjs', '開列車的手指放開了還當成按著，鳴笛會一直響'], ['check_ride_speaker.mjs', '月台、列車視角或開列車會停掉使用者正在聽的音樂'],
    ['check_drive_dwell.mjs', '開列車自己挑路線時，中途站等太久才開得了車'], ['check_drive_meet_doors.mjs', '開列車等會車時，旁邊停靠的車不開門'], ['check_ride_night_towers.mjs', '列車視角晚上的高樓整棟發白'],
    ['check_drive_lights.mjs', '開列車的車燈鈕按了，車窗外沒有跟著變'], ['check_drive_roomy.mjs', '開列車照平常的速度開，被說太早到']]) {
    const r = spawnSync('node', ['--no-warnings', path.join(wt, 'scripts', file)], { cwd:wt, encoding:'utf8' });
    process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
    if (r.status !== 0) fail(`${what}（單獨重跑：node scripts/${file}）`);
  }
  // 車外視角的車款名單漏了哪一款，那款車就少一顆「車外」鈕，沒有錯誤訊息。
  const outsideCars = spawnSync('node', [path.join(wt, 'scripts', 'verify_ride_outside_cars.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(outsideCars.stdout || ''); process.stderr.write(outsideCars.stderr || '');
  if (outsideCars.status !== 0) fail('有車款坐進去沒有「車外」可看（單獨重跑：node scripts/verify_ride_outside_cars.mjs）');
  const flatGrade = spawnSync('node', [path.join(wt, 'scripts', 'verify_flat_rail_grade.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(flatGrade.stdout || ''); process.stderr.write(flatGrade.stderr || '');
  if (flatGrade.status !== 0) fail('平坦地圖的橋梁、引道或列車縱坡未通過');
  const railGrounding = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_grounding.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(railGrounding.stdout || ''); process.stderr.write(railGrounding.stderr || '');
  if (railGrounding.status !== 0) fail('橋梁來源判定或示意列車高度對應未通過');
  const linkou = spawnSync('node', [path.join(wt, 'scripts', 'verify_linkou_structures.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(linkou.stdout || ''); process.stderr.write(linkou.stderr || '');
  if (linkou.status !== 0) fail('林口台地橋隧縱坡或洞口連續性未通過');
  const tunnelGrade = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_tunnel_grade.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(tunnelGrade.stdout || ''); process.stderr.write(tunnelGrade.stderr || '');
  if (tunnelGrade.status !== 0) fail('隧道顯示縱坡未通過——隧道又跟著山坡起伏了（單獨重跑：node scripts/verify_rail_tunnel_grade.mjs）');
  // 2026-09-11 issue #57：上面四道對「OSM 隧道／官方橋梁互指」「layer 當高度」「洞口把鄰接高架
  // 拖下去」三個缺陷全是綠的——隧道被誤判成橋就整段退出 tunnelGrade 的分母，缺陷會讓判準的樣本
  // 自己消失。這一支專驗反向改判、橋面離地高度、洞口銜接與地表穿透門檻。
  const structureHeights = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_structure_heights.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(structureHeights.stdout || ''); process.stderr.write(structureHeights.stderr || '');
  if (structureHeights.status !== 0) fail('橋隧種類或顯示高度未通過（單獨重跑：npm run check-rail-structure-heights）');
  // 2026-09-12：地形分片的 Range 在 Cloudflare 靜態資產上不生效（要 16 KB 回 200 ＋整個 8 MB），
  // 開站一次白抓 96 MB。本機 dev_server 會正確回 206 ⇒ 瀏覽器驗收在這件事上結構性失明，
  // 這一支自己造一台照 Cloudflare 行為的伺服器來考，另配一台回 206 的當正向對照。
  // 兩列車互相穿越:issue #17 的防追撞在 0f5bb774 被 railIslandPhysical.has() 短路掉之後,台鐵整整
  // 五天是 100% 死碼,而唯一那支相關閘門(verify_no_overtake)量的是示意線形管線、照樣全綠。
  // 🔴 所以這支一定要掛在出貨鏈上,而且它自己會先具名斷言「physical 已就緒、has() 覆蓋 918/918」
  //    ——分母塌掉的話它會紅,不會像前一支那樣靜靜地驗錯管線。全日重放約五分鐘,四類互穿都必須是 0(2026-12-24 起)。
  const overlap = spawnSync('node', [path.join(wt, 'scripts', 'verify_physical_no_overlap.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(overlap.stdout || ''); process.stderr.write(overlap.stderr || '');
  if (overlap.status !== 0) fail('實體股道上的列車互穿檢查未通過（單獨重跑：npm run check-physical-overlap）');
  // 實體層畫車速度：立體地圖把剖面的進度比例乘到實體股道長上，#fpSpd 已夾過看不出來，
  // 只有直接量 railIslandPhysical.sample 才抓得到（issue #15，2026-09-19 修前 271 段超標）。
  const physSpeed = spawnSync('node', [path.join(wt, 'scripts', 'verify_phys_speed_cap.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(physSpeed.stdout || ''); process.stderr.write(physSpeed.stderr || '');
  if (physSpeed.status !== 0) fail('實體股道上的畫車速度超過車種極速（單獨重跑：npm run check-phys-speed-cap）');

  const stationRoutes = spawnSync('node', [path.join(wt, 'scripts', 'verify_verified_station_routes.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(stationRoutes.stdout || ''); process.stderr.write(stationRoutes.stderr || '');
  if (stationRoutes.status !== 0) fail('具名派軌、太麻里月台來源、非電化限制或接站連續驗證未通過');

  const remainingRoutes = spawnSync('node', [path.join(wt, 'scripts', 'verify_remaining_station_routes.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(remainingRoutes.stdout || ''); process.stderr.write(remainingRoutes.stderr || '');
  if (remainingRoutes.status !== 0) fail('多站改派、借路保護或進出站連續驗證未通過');

  const terrainChunks = spawnSync('node', [path.join(wt, 'scripts', 'verify_terrain_chunk_cache.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(terrainChunks.stdout || ''); process.stderr.write(terrainChunks.stderr || '');
  if (terrainChunks.status !== 0) fail('地形分片快取未通過——忽略 Range 的伺服器會被重複下載同一片（單獨重跑：npm run check-terrain-chunk-cache）');
  const guangci = spawnSync('node', [path.join(wt, 'scripts', 'verify_guangci_tracks.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(guangci.stdout || ''); process.stderr.write(guangci.stderr || '');
  if (guangci.status !== 0) fail('廣慈延伸段雙軌連通性或來源座標未通過');
  const tainanUnderground = spawnSync('node', [path.join(wt, 'scripts', 'verify_tainan_underground.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(tainanUnderground.stdout || ''); process.stderr.write(tainanUnderground.stderr || '');
  if (tainanUnderground.status !== 0) fail('臺南地下化的層位、停車股道或 2D 畫線未通過（單獨重跑：node scripts/verify_tainan_underground.mjs）');
  const formations = spawnSync('node', [path.join(wt, 'scripts', 'verify_formations.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(formations.stdout || ''); process.stderr.write(formations.stderr || '');
  if (formations.status !== 0) fail('列車編組節數未通過——有車種的實際編組退回 3 節示意（單獨重跑：npm run check-formations）');
  const commuterStock = spawnSync('node', [path.join(wt, 'scripts', 'build_tra_commuter_stock.mjs'), '--check'], { cwd:wt, encoding:'utf8' });
  process.stdout.write(commuterStock.stdout || ''); process.stderr.write(commuterStock.stderr || '');
  if (commuterStock.status !== 0) fail('區間車車型涵蓋率未通過——改點後車次對不上運用表，車型會標錯（處理方式見 scripts/build_tra_commuter_stock.mjs 檔頭）');
  const dr1000 = spawnSync('node', [path.join(wt, 'scripts', 'verify_dr1000_perf.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(dr1000.stdout || ''); process.stderr.write(dr1000.stderr || '');
  if (dr1000.status !== 0) fail('DR1000 運動參數未通過——支線柴油客車拿到電聯車的加減速（單獨重跑：npm run check-dr1000-perf）');
  // 預算剖面表過期也是無聲失效：前端判過期只看 T／L，改了車種參數或位置模型卻沒重產表，舊值照樣被採用。
  // 要排在資料清單之前——照提示重產表之後，清單也跟著要重產。
  const runProf = spawnSync('node', [path.join(wt, 'scripts', 'build_run_profiles.mjs'), '--check'], { cwd:wt, encoding:'utf8' });
  process.stdout.write(runProf.stdout || ''); process.stderr.write(runProf.stderr || '');
  if (runProf.status !== 0) fail('台鐵預算剖面表與目前的模型不符（前端會照舊表畫位置），或 MR1 交會推論棘輪退步（單獨重跑：node scripts/build_run_profiles.mjs --check）');
  // 待避股道表過期同樣無聲：路網或派車表改了卻沒重產，前端照舊表選待避站、立體地圖照新路網換股，超越車又會穿過待避車。
  const overtakeTracks = spawnSync('node', [path.join(wt, 'scripts', 'build_tra_overtake_tracks.mjs'), '--check'], { cwd:wt, encoding:'utf8' });
  process.stdout.write(overtakeTracks.stdout || ''); process.stderr.write(overtakeTracks.stderr || '');
  if (overtakeTracks.status !== 0) fail('台鐵待避股道表與目前的路網／派車表不符（單獨重跑：node scripts/build_tra_overtake_tracks.mjs --check）');
  // 槽位鍵撞號：跨夜借班與隔天同車次同鍵，已上架的 iOS 1.7.6 以前開機就當（2026-11-01 的 3348）。
  // 外面的 App 會從正式站更新班表，所以只能在出貨前擋；修法在 densify_schedule.py（撞號的借班截到午夜前收班）。
  const slotKeys = spawnSync('python3', [path.join(wt, 'scripts', 'check_schedule.py'), '--slot-keys'], { cwd:wt, encoding:'utf8' });
  process.stdout.write(slotKeys.stdout || ''); process.stderr.write(slotKeys.stderr || '');
  if (slotKeys.status !== 0) fail('台鐵班表有槽位鍵撞號——iOS 1.7.6 以前抓到會開機就當（修法：npm run fetch-schedule 重產，densify 會把撞號的借班截到午夜前收班）');
  // 資料清單過期是無聲失效：網站宣稱什麼都沒變，App 就永遠不重抓那個檔。原本只有 App 的 prepare-web
  // 與每日巡檢會驗，網站出貨不驗——DR1000 那批重建了跑段剖面卻漏了重產清單，出貨前靠人工比對才發現。
  const manifest = spawnSync('node', [path.join(wt, 'scripts', 'verify_data_manifest.mjs'), wt], { cwd:wt, encoding:'utf8' });
  process.stdout.write(manifest.stdout || ''); process.stderr.write(manifest.stderr || '');
  if (manifest.status !== 0) fail('資料清單與資料檔不符——App 會以為檔案沒變、永遠不重抓（修法：npm run build-manifest 後一起 commit）');
  const fullFormations = spawnSync('node', [path.join(wt, 'scripts', 'verify_full_formations_browser.mjs')], { cwd:wt, encoding:'utf8', env:{...process.env,PORT:''} });
  process.stdout.write(fullFormations.stdout || ''); process.stderr.write(fullFormations.stderr || '');
  if (fullFormations.status !== 0) fail('完整／推估編組的實際渲染或手機切換未通過');
  const trackSide = spawnSync('node', [path.join(wt, 'scripts', 'verify_metro_track_side.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(trackSide.stdout || ''); process.stderr.write(trackSide.stderr || '');
  if (trackSide.status !== 0) fail('捷運雙軌左右未通過——有路線的來車與去車跑在真實相反的股道上（單獨重跑：npm run check-metro-track-side）');
  const trtcLineFallback = spawnSync('node', [path.join(wt, 'scripts', 'verify_trtc_line_fallback.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(trtcLineFallback.stdout || ''); process.stderr.write(trtcLineFallback.stderr || '');
  if (trtcLineFallback.status !== 0) fail('北捷單線 0 台的班表退路未通過——官方來源失效時可能整條線消失（單獨重跑：npm run check-trtc-line-fallback）');
  const nangangStop = spawnSync('node', [path.join(wt, 'scripts', 'verify_nangang_stop_position.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(nangangStop.stdout || ''); process.stderr.write(nangangStop.stderr || '');
  if (nangangStop.status !== 0) fail('文湖線南港展覽館停車位置未通過——兩方向必須停在月台內的 OSM 正式停車點（單獨重跑：npm run check-nangang-stop-position）');
  const metroStops = spawnSync('node', [path.join(wt, 'scripts', 'verify_metro_stop_positions.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(metroStops.stdout || ''); process.stderr.write(metroStops.stderr || '');
  if (metroStops.status !== 0) fail('捷運停車點未通過——有車站停在道岔上或離月台中點超過 1 m（單獨重跑：npm run check-metro-stop-positions）');
  const ridges = spawnSync('node', [path.join(wt, 'scripts', 'build_ride_ridges.mjs'), '--check'], { cwd:wt, encoding:'utf8' });
  process.stdout.write(ridges.stdout || ''); process.stderr.write(ridges.stderr || '');
  if (ridges.status !== 0) fail('列車視角缺遠山格——開到那裡會換不到下一段，車永遠停在站外（修法：node scripts/build_ride_ridges.mjs 後一起 commit；單獨重跑：npm run check-ride-ridges）');
  const sun = spawnSync('node', [path.join(wt, 'scripts', 'verify_sun.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(sun.stdout || ''); process.stderr.write(sun.stderr || '');
  if (sun.status !== 0) fail('日夜光影的太陽位置與時間連續性驗證未過');

  // 夜間設計守門人：實際開 Chromium＋WebKit，驗暗色 3D 建築、玻璃細線像素、來車看板與手機觸控版面。
  // 2026-09-26 回查時它曾紅了 19 天卻沒有任何出貨路徑執行，所以這裡不只驗檔案存在，而是直接跑完整腳本。
  // 帳本歸類為「一般產品閘門」：inputs＝整體產品指紋＋本腳本（含 import closure）＋共用出貨執行器；
  // 純 BUILD／更新紀錄可沿用，任何產品、資料、i18n 或 App 變動都會重跑，--full 一定重跑。
  const nightDesign = spawnSync('node', [path.join(wt, 'scripts', 'verify_night_design.mjs')],
    { cwd: wt, encoding: 'utf8' });
  process.stdout.write(nightDesign.stdout || ''); process.stderr.write(nightDesign.stderr || '');
  if (nightDesign.status !== 0) fail('夜間設計守門人未過——暗色 3D 建築、玻璃細線、來車看板或手機觸控版面回歸'
    + '（單獨重跑：node scripts/verify_night_design.mjs）');

  // 底圖標籤去重（2026-09-29 掛上出貨鏈）：站名是 canvas 畫的、底圖地名與機場名是 MapLibre 畫的，兩邊互相避不開，
  // 只能靠 index.html 的 glPlaceDedupSync 改底圖 place／aerodrome_label 圖層的 filter，而 rail-3d station-layer
  // 也會改同一批 filter。腳本開無視窗 Chrome 驗地景與淺色兩種底圖的正反兩向（站名畫出時不畫、拉遠到站名未畫時照畫）
  // 與 station-layer 共存，吃即時 OpenFreeMap 圖磚。BASE_URL／PORT 清空，免得繼承來的值讓它去驗別棵樹。
  const labelDedup = spawnSync('node', [path.join(wt, 'scripts', 'verify_basemap_label_dedup.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, BASE_URL: '', PORT: '' } });
  process.stdout.write(labelDedup.stdout || ''); process.stderr.write(labelDedup.stderr || '');
  if (labelDedup.status !== 0) fail('底圖標籤去重未過——站名旁的同名地名或機場名又疊出來，或拉遠時該有的地名不見了'
    + '（單獨重跑：npm run check-label-dedup）');

  // 三鶯線營運時段(2026-09-11 掛上出貨鏈)。它守的是全網唯一一條「時刻表用官方公告的營運時段
  // ＋班距合成出來」的線:兩端寫錯過三次,每次的症狀都是使用者才看得到的——時段太寬就整晚畫
  // 幽靈車(v0711j,7.5 小時),太窄就該有車的時段整段空白(08-16~08-18,四小時)。腳本自己起
  // server(洗掉繼承來的 VURL,免得去驗別棵樹),資料層先驗官方首末班發車真的各有一班,再用
  // 兩引擎驗三條繪製路徑(單系統／北北桃群組／全台同框裝飾層)。
  const sanying = spawnSync('node', [path.join(wt, 'scripts', 'verify_sanying_hours.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, VURL: '' } });
  process.stdout.write(sanying.stdout || ''); process.stderr.write(sanying.stderr || '');
  if (sanying.status !== 0) fail('三鶯線營運時段守門人未過——官方首末班發車缺班,或營運窗外畫得出列車'
    + '（單獨重跑：npm run check-sanying）');

  const railStructures = spawnSync('node', [path.join(wt, 'scripts', 'verify_rail_structures.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(railStructures.stdout || ''); process.stderr.write(railStructures.stderr || '');
  if (railStructures.status !== 0) fail('軌道橋面與路基驗證未過');
  const railPatch = spawnSync('node', [path.join(wt, 'scripts', 'verify_landscape_rail_patch.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(railPatch.stdout || ''); process.stderr.write(railPatch.stderr || '');
  if (railPatch.status !== 0) fail('地景地圖的鐵軌沒跟上台鐵路網——列車會開在鐵軌旁邊（重產：node scripts/build_landscape_rail_patch.mjs <圖磚快取資料夾>）');
  const traBinding = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_plan_binding.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(traBinding.stdout || ''); process.stderr.write(traBinding.stderr || '');
  if (traBinding.status !== 0) fail('台鐵班表與股道綁定防護未通過');
  // 同向預排待避是瀏覽器裡依當日車群決定，靜態派車檢查碰不到；固定順向 6563／207 與
  // 反向 114／228，在 Chromium＋WebKit 實測煞車提前量、站內停等、清站間隔與實體股道。
  const overtakeStation = spawnSync('node', [path.join(wt, 'scripts', 'verify_overtake_station_planning.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(overtakeStation.stdout || ''); process.stderr.write(overtakeStation.stderr || '');
  if (overtakeStation.status !== 0) fail('台鐵預排待避的煞車距離、站內停等或雙方向案例未通過');
  // 預排待避的待避車要停另一股、超越車照走（10/3 預排 14 筆曾有 12 筆兩車同一股，超越車穿過停著的待避車）。
  // 從今天起第一個有預排待避的日子逐筆驗：不同節點、車身不相交、停在同一點、不壓到同站他車（Chromium＋WebKit）。
  const overtakeTrack = spawnSync('node', [path.join(wt, 'scripts', 'verify_overtake_distinct_track.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(overtakeTrack.stdout || ''); process.stderr.write(overtakeTrack.stderr || '');
  if (overtakeTrack.status !== 0) fail('台鐵預排待避的待避車與超越車同一股、車身相交或壓到同站他車（單獨重跑：node scripts/verify_overtake_distinct_track.mjs）');
  const zoneArrival = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_zone_arrival.mjs')],
    { cwd: wt, encoding: 'utf8' });
  process.stdout.write(zoneArrival.stdout || ''); process.stderr.write(zoneArrival.stderr || '');
  if (zoneArrival.status !== 0) fail('台鐵彎道長跑段的官方停靠窗／固定 145、5241 案例未通過');
  const thsrBinding = spawnSync('node', [path.join(wt, 'scripts', 'verify_thsr_plan_binding.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(thsrBinding.stdout || ''); process.stderr.write(thsrBinding.stderr || '');
  if (thsrBinding.status !== 0) fail('高鐵當日班表與股道綁定防護未通過(新車次或改時刻的班次會掉回示意線形而折疊)');
  const thsrTracks = spawnSync('node', [path.join(wt, 'scripts', 'verify_thsr_station_tracks.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(thsrTracks.stdout || ''); process.stderr.write(thsrTracks.stderr || '');
  if (thsrTracks.status !== 0) fail('高鐵車站股道規則未通過(停靠列車要停外側到發線、通過列車走內側正線)');
  // 台鐵待避股道：時刻表明示的待避（通過型與停站型），待避車停較彎的股道、超越車走較直的股道、兩車不穿越，單線交會共用節點不增加
  //（判準與修復器 repair_tra_overtake_tracks.mjs 同一份）。靜態讀檔、不開瀏覽器；班表釘快照
  //（scripts/lib/tra_overtake_pairs.mjs 的 SCHEDULE_REF），班表檔每週換窗不會改變它用的班表。
  // 但主窗的時刻推論讀磁碟上現行的單雙線表（data/tra_track_sections.json），每週重產若改了站對，通過時刻可能被推動一些，
  // 待避對的時間窗歸屬也可能跟著變：那是輸入的時刻變了，不是閘門的班表變了（規格第 6 節）。
  const traOvertakeTracks = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_overtake_tracks.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(traOvertakeTracks.stdout || ''); process.stderr.write(traOvertakeTracks.stderr || '');
  if (traOvertakeTracks.status !== 0) fail('台鐵待避股道規則未通過（待避車要停較彎的股道、超越車走較直的股道、單線交會不得多於基準；單獨重跑：npm run check-overtake-tracks）');
  const thsrOccupancy = spawnSync('node', [path.join(wt, 'scripts', 'verify_thsr_reservation_motion.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(thsrOccupancy.stdout || ''); process.stderr.write(thsrOccupancy.stderr || '');
  if (thsrOccupancy.status !== 0) fail('高鐵派車佔用模型與行車模型不同源(曲線指紋不符、通過時刻差超過 1 秒、或同日班次有股道交疊)——重跑六種日型派車');
  const traContinuity = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_binding_continuity.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(traContinuity.stdout || ''); process.stderr.write(traContinuity.stderr || '');
  if (traContinuity.status !== 0) fail('台鐵雙向通過站或加開車股道連續性未通過');

  // 收藏車庫：出貨樹必須包含完整模型、縮圖、雜湊与 62 款可達成規則。
  const garage = spawnSync('node', [path.join(wt, 'scripts', 'verify_garage_assets.mjs')], { encoding: 'utf8' });
  process.stdout.write(garage.stdout || ''); process.stderr.write(garage.stderr || '');
  if (garage.status !== 0) fail('收藏車庫模型或收集規則檢查未通過');
  // 車庫三節車頭尾朝向（62 款 × 環形／海岸 × 正反兩向），離線約 2 秒。
  const garageFacing = spawnSync('node', [path.join(wt, 'scripts', 'verify_garage_facing.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(garageFacing.stdout || ''); process.stderr.write(garageFacing.stderr || '');
  if (garageFacing.status !== 0) fail('收藏車庫三節車頭尾朝向檢查未通過');

  // ── 2.7 對外用語閘門（更名後的舊名不准出貨）────────────────────────────────
  // 🔴 位置與 2.5 同一個理由,不可移到 strip 之後:check_voice 的 constBlock surface
  //    content-station／content-sys 用的 end 標記就是【註解】（'// 有精選特色'、
  //    '// 播放/速度/時間',與 check_i18n 同兩條),strip 刪光註解後抽不到區塊。
  // 這支此前【沒有任何呼叫者】（不在 package.json、不在本鏈、無 CI）——等於 2026-08-05
  // 產品更名(軌島 Plus → 軌島通行證)之後,對外文字再冒出「Plus」完全沒人守,跟 check_i18n
  // 在 2026-08-29 之前的處境一模一樣。同 i18n:驗的是【這棵乾淨出貨樹】那一份。
  const voice = spawnSync('node', [path.join(wt, 'scripts', 'check_voice.mjs')], { encoding: 'utf8' });
  process.stdout.write(voice.stdout || ''); process.stderr.write(voice.stderr || '');
  if (voice.status !== 0) fail('對外用語稽核未過——出貨文字用了更名前的舊名或未登記的 surface'
    + '（單獨重跑：npm run check-voice）');

  // 中文只用台灣的說法（螢幕鎖定、儲存、轉乘…），不出中國用語。離線約 1 秒。
  // 位置跟 2.7 一樣要在 strip 之前：這支自己分得出註解。
  const twWording = spawnSync('node', [path.join(wt, 'scripts', 'verify_tw_wording.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(twWording.stdout || ''); process.stderr.write(twWording.stderr || '');
  if (twWording.status !== 0) fail('中文用語檢查未過——有不是台灣說法的字（單獨重跑：npm run check-tw-wording）');

  // ── 2.8 轉乘接續資料閘門（純 node、無瀏覽器，兩支合計數十毫秒，不划算不放進來的理由不成立）─
  // 只放這兩支（departures/connections),不放 pin/transitions/mobile——那三支要開瀏覽器
  // (Playwright),每次出貨多開一次瀏覽器的成本换不到對應的保護(它們驗的是互動/過渡態,
  // 不是「班表更新後資料還接得上」這種每次出貨都可能出錯的東西)。同 i18n/voice:驗的是
  // 【這棵乾淨出貨樹】那一份。「不在出貨鏈上的驗收腳本等於不存在」——這兩支本來就不吃
  // 瀏覽器,沒有理由不掛。
  //
  // 🔴 2026-09-02 例外:follow_pin 也掛上來(第四支,上面那段寫的時候它還不存在)。它不屬於
  // 「互動/過渡態」那一類——它守的是【跟車面板每幀重寫 innerHTML 會把點擊整個吃掉】,而那個
  // 缺陷 (a) 對真人 100% 復現、(b) 其餘 148 條斷言全綠照不到(它們都繞開跟車迴圈)、
  // (c) 任何一次改到面板算繪路徑都會原地復發。實測整支 6 秒(42 條斷言、兩引擎各 2 次 boot),
  // 用上面同一把「成本 vs 保護」的尺量,結論和那三支相反。見 [[follow-panel-repaint-eats-clicks]]。
  const xferDep = spawnSync('node', [path.join(wt, 'scripts', 'verify_transfer_departures.mjs')], { encoding: 'utf8' });
  process.stdout.write(xferDep.stdout || ''); process.stderr.write(xferDep.stderr || '');
  if (xferDep.status !== 0) fail('轉乘接續資料未過——多半是班表更新後沒重產'
    + '（單獨重跑：npm run check-transfer-departures）');

  const xferConn = spawnSync('node', [path.join(wt, 'scripts', 'verify_transfer_connections.mjs')], { encoding: 'utf8' });
  process.stdout.write(xferConn.stdout || ''); process.stderr.write(xferConn.stderr || '');
  if (xferConn.status !== 0) fail('轉乘接續查詢層未過——transferConnections/transferConnectionHtml 邏輯壞了'
    + '（單獨重跑：npm run check-transfer-connections）');

  const xferFollow = spawnSync('node', [path.join(wt, 'scripts', 'verify_transfer_follow_pin.mjs')], { encoding: 'utf8' });
  process.stdout.write(xferFollow.stdout || ''); process.stderr.write(xferFollow.stderr || '');
  if (xferFollow.status !== 0) fail('跟車中的接續釘選未過——面板算繪把點擊吃掉,或窄卡版面溢出'
    + '（單獨重跑：npm run check-transfer-follow-pin）');

  // 釘選成功不代表背景中的旅程會交棒。這支用真 D1＋laPushAll＋APNs body 驗證來源列車
  // 抵達轉乘站後，卡片身分、發車倒數與後續站序確實切到已選班次。
  const xferCollapse = spawnSync('node', [path.join(wt, 'scripts', 'verify_transfer_collapse.mjs')], { encoding: 'utf8' });
  process.stdout.write(xferCollapse.stdout || ''); process.stderr.write(xferCollapse.stderr || '');
  if (xferCollapse.status !== 0) fail('轉乘接續的展開/收合未過——收合態把答案一起藏掉,或收合鈕點不動'
    + '（單獨重跑：npm run check-transfer-collapse）');

  const xferHandoff = spawnSync('node', [path.join(wt, 'scripts', 'verify_transfer_live_handoff.mjs')], { encoding: 'utf8' });
  process.stdout.write(xferHandoff.stdout || ''); process.stderr.write(xferHandoff.stderr || '');
  if (xferHandoff.status !== 0) fail('跨車轉乘接棒未過——鎖屏卡會在轉乘站繼續跟來源列車'
    + '（單獨重跑：npm run check-transfer-live-handoff）');

  // 機捷車種不能只驗「程式裡有直／普兩個字」：真正的驗收是畫面同時能看出兩種車，且
  // 跟車卡、車站看板與首末班特殊班次都不硬猜。瀏覽器 gate 另鎖住放大、尖頭／圓角與
  // 實心／白底；資料 gate 確認官方直達車端點與兩方向樣態沒有在班表更新後走樣。
  const tymcKind = spawnSync('node', [path.join(wt, 'scripts', 'verify_tymc_train_kind.mjs')], { encoding: 'utf8' });
  process.stdout.write(tymcKind.stdout || ''); process.stderr.write(tymcKind.stderr || '');
  if (tymcKind.status !== 0) fail('桃園機捷車種顯示未過——直達／普通車的文字、大小、形狀或反白有回歸'
    + '（單獨重跑：npm run check-tymc-kind）');

  const tymcEndpoints = spawnSync('node', [path.join(wt, 'scripts', 'verify_tymc_express_endpoints.mjs')], { encoding: 'utf8' });
  process.stdout.write(tymcEndpoints.stdout || ''); process.stderr.write(tymcEndpoints.stderr || '');
  if (tymcEndpoints.status !== 0) fail('桃園機捷直達車資料未過——端點、方向或官方樣態有回歸'
    + '（單獨重跑：npm run check-tymc-kind）');

  // ── 2.9 北捷上游呼叫量閘門 ────────────────────────────────────────────────
  // 2026-09-02 北捷來函指出 8 月三支 API 各逾 60 萬次呼叫、用量不尋常，之後補的。
  // 這裡守的是兩件會【靜默】退回去的事：營運窗外的閘門、CarWeight 的 60 秒節流。
  // 兩者都不影響畫面，所以任何回歸都不會被別的判準或人眼發現——只會在一個月後
  // 變成下一封信。同 2.7／2.8：這支此前沒有任何呼叫者（那條路徑的守門人一直是空的，
  // worker.js 註解指名的 verify_trtc_freshness.mjs 從來不存在）。
  // 純離線（自帶 fetch／caches 替身，不打真實上游），驗的是這棵乾淨出貨樹那一份。
  const budget = spawnSync('node', [path.join(wt, 'scripts', 'verify_trtc_call_budget.mjs')], { encoding: 'utf8' });
  process.stdout.write(budget.stdout || ''); process.stderr.write(budget.stderr || '');
  if (budget.status !== 0) fail('北捷呼叫量閘門未過——營運窗閘門或 CarWeight 節流被改掉了'
    + '（單獨重跑：node scripts/verify_trtc_call_budget.mjs）');

  // ── 2.9b 北捷模型載入器不跨 request 共用進行中的 promise ──────────────────────
  // 2026-09-23 事故之後補的：模組層快取曾經存【進行中的 promise】，發起它的 request 被取消時
  // I/O 跟著被取消、promise 永遠不 resolve，同一個 isolate 之後的 cron 每發都卡滿 15 分鐘被砍
  // （exceededWallTime），北捷帳本斷層、iPhone 捷運等車卡停推。這種回歸不會讓畫面或別的判準變紅，
  // 只會在某個晚上帳本又斷掉。純離線（ASSETS 替身讀這棵乾淨出貨樹的 data/），約 1 秒。
  const trtcMemo = spawnSync('node', [path.join(wt, 'scripts', 'verify_trtc_model_memo.mjs')], { encoding: 'utf8' });
  process.stdout.write(trtcMemo.stdout || ''); process.stderr.write(trtcMemo.stderr || '');
  if (trtcMemo.status !== 0) fail('北捷模型載入器閘門未過——模組層快取又存了進行中的 promise，一個 request 被取消就會卡死整個 isolate 的 cron'
    + '（單獨重跑：node scripts/verify_trtc_model_memo.mjs）');

  // ── 2.9c 台鐵即時動態的上游刷新去重不可無限期等別人的 I/O ─────────────────────
  // 與 2.9b 同一類（2026-09-23）：traLiveInflight 讓跟車卡、等站卡與訪客共搭一發 TDX 刷新（省點數，不能拿掉），
  // 但發起者被取消時那一發永遠不會結束；沒有上限的話，這個 isolate 之後每一次刷新都陪它卡到 15 分鐘。
  // 驗去重仍在、超齡放掉重刷、搭便車有限等待且不多打 TDX、被放掉的舊那發晚到不清掉新那發。純離線，約 3 秒。
  const traInflight = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_live_inflight.mjs')], { encoding: 'utf8' });
  process.stdout.write(traInflight.stdout || ''); process.stderr.write(traInflight.stderr || '');
  if (traInflight.status !== 0) fail('台鐵即時刷新去重閘門未過——搭便車又會無限期等別人的 I/O，或去重被拿掉而多打 TDX'
    + '（單獨重跑：node scripts/verify_tra_live_inflight.mjs）');

  // ── 2.9c2 TDX 權杖跨 isolate 共用 ─────────────────────────────────────────
  // TDX 取權杖的端點按來源 IP 限流（每分鐘 20 次）。權杖只存在單一 isolate 的記憶體時，冷的 isolate 各打各的；
  // 2026-11-16 起排程側一天多拿不到權杖，公告存檔、鎖屏跟車的即時資料與每日更新一起停。這種回歸不會讓畫面變紅。
  // 驗冷的 isolate 採用 D1 那一把、同時只打一發、取不到時退避、快到期提前換新、被拒收的那把不再採用、
  // 沒有 D1 時照舊、等待有上限。純離線（真 SQLite 的 D1 替身），約 10 秒。
  const tdxToken = spawnSync('node', [path.join(wt, 'scripts', 'verify_tdx_token_share.mjs')], { encoding: 'utf8' });
  process.stdout.write(tdxToken.stdout || ''); process.stderr.write(tdxToken.stderr || '');
  if (tdxToken.status !== 0) fail('TDX 權杖共用閘門未過——冷的 isolate 又各自去取權杖，或取不到時不退避、被拒收的權杖又被交出去'
    + '（單獨重跑：node scripts/verify_tdx_token_share.mjs）');

  // ── 2.9d Worker 其他共用 inflight 也不可被一發取消的 I/O 永久毒死 ──────────────
  // NCDR 災害監看與五種公車動態 key 都會跨 request 共乘上游（月台同型案例由前面的 platforms gate 守）。
  // 只傳 AbortSignal 不夠：
  // owner 被取消時，fetch/body 與它的 timer 可能一起永遠 pending。這支用不理 abort 的 fixture 守住
  // 總截止、下一輪復原、昂貴公車上游在放掉前不重打，以及舊 owner 晚到不清新 owner。
  const workerInflight = spawnSync('node', [path.join(wt, 'scripts', 'verify_worker_inflight_recovery.mjs')], { encoding: 'utf8' });
  process.stdout.write(workerInflight.stdout || ''); process.stderr.write(workerInflight.stderr || '');
  if (workerInflight.status !== 0) fail('Worker 共用刷新復原閘門未過——NCDR 或公車上游卡住後仍會拖住後續請求'
    + '（單獨重跑：npm run check-worker-inflight）');

  // ── 2.9e 北捷帳本不存環狀線 ───────────────────────────────────────────────
  // 環狀線的即時資料只能即用即丟：帳本裡逐日累積的表都不收 Y；兩列每輪覆寫的工作狀態收 Y——官方名冊
  // （畫車的跨 isolate 身分要用）與 trip_dyn（只留最近 30 分鐘內看見的），每晚 03:30 兩列都整列刪掉。
  // 這種回歸不會讓畫面或別的判準變紅，
  // 資料只會默默又存起來。純離線（假 D1 記錄每一筆寫入、ASSETS 替身讀這棵乾淨出貨樹的 data/），
  // 含逐道突變與控制組。
  const trtcNoY = spawnSync('node', [path.join(wt, 'scripts', 'verify_trtc_ledger_no_y.mjs')], { encoding: 'utf8' });
  process.stdout.write(trtcNoY.stdout || ''); process.stderr.write(trtcNoY.stderr || '');
  if (trtcNoY.status !== 0) fail('北捷帳本不存環狀線閘門未過——環狀線資料又會累積進 D1、trip_dyn 不再限時，或名冊與 trip_dyn 不再每晚清除'
    + '（單獨重跑：npm run check-trtc-ledger-no-y）');

  // ── 2.10 OBS 直播／導播模式守門人 ───────────────────────────────────────────
  // 2026-09-03 刪掉 ?live=1／?live=2 之後補的。守的是「刪掉的東西不會被某條舊分支的合併
  // 靜默帶回來」——這個 repo 的合併吃掉／帶回東西從來不會讓 build 紅（見 app/scripts/
  // verify_no_ship_regression.mjs 檔頭那次事故）。G1 靜態 grep 兩個 HTML、G2 帶 ?live=1 開機
  // 不得有 OBS 痕跡且零 pageerror、G3 正向對照（同名的 LIVE 徽章家族必須還在，否則把整包
  // 叫 live 的東西砍掉也會全綠）。/api 走正式站，約 1 分鐘。
  const obs = spawnSync('node', [path.join(wt, 'scripts', 'verify_obs_removed.mjs')], { encoding: 'utf8' });
  process.stdout.write(obs.stdout || ''); process.stderr.write(obs.stderr || '');
  if (obs.status !== 0) fail('OBS 直播／導播守門人未過——被刪掉的 ?live 機制回來了，或 LIVE 徽章家族被誤刪'
    + '（單獨重跑：npm run check-obs-removed）');
  // ── 2.11 公車轉乘完整守門 ───────────────────────────────────────────────
  // 這裡刻意包含真實 Chromium＋WebKit 手機觸控與故障回應矩陣。公車卡是按需查詢，
  // 靜態檢查只能證明「看起來有那段程式」，不能證明按鈕真的可點、原始狀態碼不會外露。
  const busTransfer = spawnSync('node', [path.join(wt, 'scripts', 'verify_bus_transfer_all.mjs')], { encoding: 'utf8' });
  process.stdout.write(busTransfer.stdout || ''); process.stderr.write(busTransfer.stderr || '');
  if (busTransfer.status !== 0) fail('公車轉乘驗收未過——修正資料索引、Worker、UI、手機互動或錯誤降級後再出貨'
    + '（單獨重跑：npm run check-bus-transfer）');

  // ── 2.11b 公車站牌搜尋與到站守門（單元 C 第一批）─────────────────────────
  // 🔴 不在出貨鏈上的驗收腳本等於不存在，所以本批一寫完就掛上來。這兩支守的是：
  //    五種到站語意不得被收斂成同一個「沒資料」、GoBack 2／3 不准猜方向、
  //    端點網址只能來自 data/bus_providers.json、五支公車端點都掛了 BUS_LIMITER
  //    （bus-transfer／bus-leg-live 是本批補的舊債，bus-route-stops 是 09-13 補的）、
  //    雙層 TTL 的算式與註解一致、授權署名沒被拿掉。
  const busStop = spawnSync('node', [path.join(wt, 'scripts', 'verify_bus_stop_worker.mjs')], { encoding: 'utf8' });
  process.stdout.write(busStop.stdout || ''); process.stderr.write(busStop.stderr || '');
  if (busStop.status !== 0) fail('公車站牌到站驗收未過（單獨重跑：npm run check-bus-stop）');
  const busStopFront = spawnSync('node', [path.join(wt, 'scripts', 'verify_bus_stop_frontend.mjs')], { encoding: 'utf8' });
  process.stdout.write(busStopFront.stdout || ''); process.stderr.write(busStopFront.stderr || '');
  if (busStopFront.status !== 0) fail('公車站牌前端／署名守門未過（單獨重跑：npm run check-bus-stop）');
  // 瀏覽器那一支（真的開 Chromium、真的打字、真的點下去）也掛上來：靜態守門看得到「文案在檔案裡」，
  // 看不到「按下去有沒有畫出來」，而本批第一次跑瀏覽器就抓到英日語顯示的是另一份字典的文案。
  const busStopBrowser = spawnSync('node', [path.join(wt, 'scripts', 'verify_bus_stop_browser.mjs')], { encoding: 'utf8' });
  process.stdout.write(busStopBrowser.stdout || ''); process.stderr.write(busStopBrowser.stderr || '');
  if (busStopBrowser.status !== 0) fail('公車站牌瀏覽器驗收未過（單獨重跑：node scripts/verify_bus_stop_browser.mjs）');

  // 高鐵對號座餘位與票價(2026-09-11 的設計批次)——這支閘門寫好之後一直沒掛上出貨鏈,等於沒有守門人。
  // 它自己就分四層(純函式／端點替身／Playwright 雙引擎／零回歸重跑 punctual＋my_trains),預設離線,
  // 真上游要 --real 才打(TDX 有節流),所以掛在這裡不會讓出貨依賴外部服務。
  const thsrSeat = spawnSync('node', [path.join(wt, 'scripts', 'verify_thsr_seat.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(thsrSeat.stdout || ''); process.stderr.write(thsrSeat.stderr || '');
  if (thsrSeat.status !== 0) fail('高鐵對號座餘位／票價驗收未過（單獨重跑：npm run check-thsr-seat）');

  // ── 2.11c 路段懸賞＋籌碼守門（2026-09-30）───────────────────────────────
  // 懸賞判定 cron、籌碼帳本、兌換、雲端搭乘、帳號合併都寫在 worker.js 裡；17 支驗收（含查詢計畫 PL 組、
  // merge_web 與 recorder_web 兩支真 Chromium 無視窗）原本只在懸賞分支上手動跑。掛上來之後，任何動到 worker.js、schema 或
  // data/bounty_rules.json 的出貨都要過。純離線（假 D1 是 node:sqlite），15 支並行、兩支瀏覽器的最後逐支跑。
  const bounty = spawnSync('node', [path.join(wt, 'scripts', 'verify_bounty_all.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(bounty.stdout || ''); process.stderr.write(bounty.stderr || '');
  if (bounty.status !== 0) fail('路段懸賞＋籌碼驗收未過——判定、籌碼帳本、兌換、雲端搭乘或帳號合併有一條不符'
    + '（單獨重跑：npm run check-bounty）');

  // ── 2.12 地圖引擎適配層閘門(換引擎 M0,2026-09-03)——純靜態、毫秒級:index.html 裡任何繞過適配層 M 直接
  // 呼叫 Leaflet `map.xxx(` 的程式碼都會在這裡擋下(否則 MapLibre 引擎一開就炸,而 Leaflet 路徑全綠照不到)。
  // 只跑靜態半段:動態半段(Playwright 開機比對)留給 npm run check-engine。
  const eng = spawnSync('node', [path.join(wt, 'scripts', 'verify_engine_adapter.mjs')], { encoding: 'utf8', env: { ...process.env, ENGINE_GATE_STRICT: '1', ENGINE_GATE_STATIC_ONLY: '1' } });
  process.stdout.write(eng.stdout || ''); process.stderr.write(eng.stderr || '');
  if (eng.status !== 0) fail('地圖引擎適配層閘門未過——有程式碼繞過 M 直接呼叫 Leaflet map.*（單獨重跑：npm run check-engine）');

  // ── 2.13 軌道 GeoJSON 守門人(換引擎 M1a,2026-09-03):磁碟上的 geojson 必須等於重建結果(G0),
  //    否則 MapLibre 的 GL 軌道會畫到手改過／忘了重產的資料;G1–G10 順便一起過 ────────────────
  const trk = spawnSync('node', [path.join(wt, 'scripts', 'verify_track_geojson.mjs')], { encoding: 'utf8' });
  process.stdout.write(trk.stdout || ''); if (trk.stderr) process.stderr.write(trk.stderr);
  if (trk.status !== 0) fail('軌道 GeoJSON 守門人未過(npm run check-track-geojson)');
  // ── 2.14 開機期班表殘缺守門人 ─────────────────────────────────────────────
  // 2026-09-04 check-obs-removed 偶發紅一次（`sys.data.trains is not iterable` ＋ 60 秒沒
  // state.ready ＝ 使用者看到空白 App）之後補的。走得到的路徑是「上游回 HTTP 200，body 是
  // 合法 JSON 但沒有 trains 陣列」——resolveScheduleDay 把它原樣放行，系統就這樣帶著
  // data.trains=undefined 進了 state.systems。（回 500／空 body 反而安全：整個系統會被丟掉。）
  // 三個 sched 系統各注入一次，因為各自的第一個炸點不同：台鐵 buildLoopTrains、
  // 高鐵 applySchedSystems 的 for、林鐵 addSunriseTrains。每組都驗「其餘兩個系統仍畫得出車」，
  // 擋掉「乾脆整包不畫就不會拋錯」那種假修法。全程離線（/api 一律 404），約 1 分鐘。
  const bootSched = spawnSync('node', [path.join(wt, 'scripts', 'verify_boot_partial_schedule.mjs'), wt], { encoding: 'utf8' });
  process.stdout.write(bootSched.stdout || ''); process.stderr.write(bootSched.stderr || '');
  if (bootSched.status !== 0) fail('開機期班表殘缺守門人未過——某個系統班表殘缺會讓整頁開不起來'
    + '（單獨重跑：npm run check-boot-partial-sched）');
  // 頁面開著跨過午夜，台鐵、高鐵、林鐵、糖鐵、捷運都要換成新的一天，換日那一下車不能少、位置不能跳。
  const dayRoll = spawnSync('node', [path.join(wt, 'scripts', 'verify_schedule_day_roll.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(dayRoll.stdout || ''); process.stderr.write(dayRoll.stderr || '');
  if (dayRoll.status !== 0) fail('跨午夜換日守門未過（單獨重跑：node scripts/verify_schedule_day_roll.mjs）');
  // 換日時台鐵車流在背景重算：漏列一支函式就會退回當場算、畫面停住好幾秒，班次照樣對，上面那支看不出來。
  const rollBg = spawnSync('node', [path.join(wt, 'scripts', 'verify_day_roll_background.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write((rollBg.stdout || '') + (rollBg.stderr || ''));
  if (rollBg.status !== 0) fail('換日背景重算守門未過（單獨重跑：node scripts/verify_day_roll_background.mjs）');
  // ── 2.15 查詢分頁(2026-09-06)守門人 ──────────────────────────────────────
  // 兩態 sheet、答案區與看板同源、自動開的正反對照、更多抽屜三列、重畫不吃點擊——全都是
  // 「改到面板算繪或 sheet 家族就原地復發、其餘閘門照不到」的那種。兩引擎約 2–3 分鐘。
  // 🔴 preflight 主動洗掉繼承來的 QT_ONLY(空字串走 verify_query_tab.mjs 的 falsy 分支＝全跑)——
  // 「不設」不等於「不受影響」，出貨那個 shell 若曾 export QT_ONLY，spawnSync 預設會原樣繼承。
  // ── 2.14b 3D 分享 URL 開機契約守門人──rail-3d 先 await dynamic import，boot 又會清理 query。
  // 在 import 切點主動清掉 query，Chromium＋WebKit 各 10 輪驗實際設定與 z／visit 視角。
  const share3d = spawnSync('node', [path.join(wt, 'scripts', 'verify_share_url_3d.mjs')], {
    cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '', BASE_URL: '', VURL: '', ENGINE: '', ROUNDS: '10' },
  });
  process.stdout.write(share3d.stdout || ''); process.stderr.write(share3d.stderr || '');
  if (share3d.status !== 0) fail('3D 分享連結開機契約未過——Safari 可能遺失立體列車、編組、地形或視角參數'
    + '（單獨重跑：npm run check-share-url-3d）');

  const queryTab = spawnSync('node', [path.join(wt, 'scripts', 'verify_query_tab.mjs'), wt], { encoding: 'utf8', env: { ...process.env, QT_ONLY: '', QUERY_SECTION: '' } });
  process.stdout.write(queryTab.stdout || ''); process.stderr.write(queryTab.stderr || '');
  if (queryTab.status !== 0) fail('查詢分頁守門人未過——兩態 sheet／答案同源／自動開／更多抽屜之一壞了'
    + '（單獨重跑：npm run check-query-tab）');

  // ── 2.16 阿里山林鐵守門人(2026-09-08) ─────────────────────────────────────
  // 為什麼值得進出貨鏈:v0907n 分軌(實體股道定位)上線當天,就讓林鐵停在站裡的車被畫到軌道外
  // 94m／164m,而當時**沒有任何一支既有閘門紅**——「所有奔跑中列車都在軌道上」這條只有這裡有。
  // (根因是 OSM 股道與 data/afr.json 對神木差 163m、兩份各自自洽;修法是把林鐵排除在
  // rail-3d/physical/client.js 的 PHYSICAL_SYSTEMS 之外,見該檔註解。)
  // 順帶守 A–G:路網拼接與獨立山螺旋累積轉向、合成班次座標與軌道同源、看板文案、四種手機寬度
  // 的真點擊(#gtabOne → #gtabPop)。兩引擎約 3–4 分鐘。
  // 🔴 洗掉繼承來的 PORT:這支平常自己起 dev server 並用 md5 斷言「量到的是這棵樹」,但 PORT
  //    有值時它改連既有 server——出貨那個 shell 若 export 過 PORT(本機同時 30+ 個 worktree
  //    各有自己的 dev server),就會一聲不響地去驗別人的樹。空字串走 falsy 分支＝照常自起。
  const afr = spawnSync('node', [path.join(wt, 'scripts', 'verify_afr.mjs')], { encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(afr.stdout || ''); process.stderr.write(afr.stderr || '');
  if (afr.status !== 0) fail('阿里山林鐵守門人未過——路網／班次／看板／手機版,或「奔跑中列車都在軌道上」壞了'
    + '（單獨重跑：npm run check-afr）');
  const afrTiming = spawnSync('node', [path.join(wt, 'scripts', 'verify_afr_timing.mjs')], { cwd:wt, encoding:'utf8' });
  process.stdout.write(afrTiming.stdout || ''); process.stderr.write(afrTiming.stderr || '');
  if (afrTiming.status !== 0) fail('林鐵表定到離站、速度、銜接或車身交集驗收未通過');
  const afrTimingBrowser = spawnSync('node', [path.join(wt, 'scripts', 'verify_afr_timing_browser.mjs')], { cwd:wt, encoding:'utf8', env:{...process.env,BASE_URL:'',EXPECTED_BUILD:''} });
  process.stdout.write(afrTimingBrowser.stdout || ''); process.stderr.write(afrTimingBrowser.stderr || '');
  if (afrTimingBrowser.status !== 0) fail('林鐵準時發車、實際車身與手機觸控驗收未通過');
  const afrFacing = spawnSync('node', [path.join(wt, 'scripts', 'verify_afr_push_pull.mjs')], { cwd:wt, encoding:'utf8', env:{...process.env,PORT:'',ENGINE:'',MUTATE:'',OUT:''} });
  process.stdout.write(afrFacing.stdout || ''); process.stderr.write(afrFacing.stderr || '');
  if (afrFacing.status !== 0) fail('林鐵推進／牽引方向、折返車身或手機驗證未通過');

  // ── 2.17 issue #19 跟車面板時間軸守門人(2026-09-08) ───────────────────────
  // 為什麼值得進出貨鏈:它守的是「跟車面板宣稱的已行駛里程」與「地圖實際繪製的車輛座標」
  // 對不對得上,而判準刻意【不與實作同源】——不拿 nextStopInfo 去驗 journeyProgress(那兩者
  // 同軸、必然自洽),是把面板的里程換算回路線上的一點,量它與繪製點的實地距離,另一路用幾何
  // 投影反算里程互相對帳。這正是「別人改東西時會靜默壞掉」那一類:動誤點吸收、動 trainPos、
  // 動 journeyProgress、動阻擋 hold,畫面照樣有車、面板照樣有數字,只是差了一個誤點量。
  // 順帶守停靠態(狀態列/下一站/時速三處一致)與三種手機寬度下遙測列與跟隨小卡的一致性。
  // 單引擎 12 秒(含自己起 dev server),是本鏈最便宜的瀏覽器閘門。
  // 🔴 洗掉繼承來的 VURL:有值時它改連既有 server——出貨那個 shell 若 export 過 VURL
  //    (本機同時 30+ 個 worktree 各有自己的 dev server),就會一聲不響地去驗別人的樹。
  //    空字串走 falsy 分支＝照常自起(埠由 OS 指派),而且 G0 的 md5 閘門兩條路都會跑。
  const issue19 = spawnSync('node', [path.join(wt, 'scripts', 'verify_issue19.mjs')], { encoding: 'utf8', env: { ...process.env, VURL: '', PORT: '' } });
  process.stdout.write(issue19.stdout || ''); process.stderr.write(issue19.stderr || '');
  if (issue19.status !== 0) fail('跟車面板時間軸守門人未過——面板的里程與地圖畫的車對不上,或停靠態/遙測列壞了'
    + '（單獨重跑：npm run check-issue19）');

  // ── 2.17b issue #73 跟車卡車次／時速基線守門人(2026-09-26) ────────────────
  // 原因只在 WebKit 看得出來：flex 列整體 align-items:center，但時速單獨 align-self:baseline，
  // 車次若沒加入同一 baseline 群組，標準／大／特大字級會各錯 1.14／1.41／1.70px；Chromium 恰好
  // 算成 0，單引擎會假綠。從回報座標真 tap canvas 車牌，再掃五種手機寬、三階字級、公告與 sheet。
  const issue73 = spawnSync('node', [path.join(wt, 'scripts', 'verify_issue_73_follow_head.mjs')], {
    cwd: wt, encoding: 'utf8', env: { ...process.env, MUTATE: '', ONLY: '', QUICK: '', TEST_WIDTH: '' },
  });
  process.stdout.write(issue73.stdout || ''); process.stderr.write(issue73.stderr || '');
  if (issue73.status !== 0) fail('Issue #73 跟車卡守門人未過——WebKit 的車次與時速基線錯位、真觸控點車失效，或手機浮層互相遮住'
    + '（單獨重跑：npm run check-issue73）');

  // ── 2.17c 跟車卡時速與停靠狀態要跟地圖上的車同源(2026-10-14) ────────────────
  // 時速曾取「現在→20 秒後」的位移，車還停在月台讀數就在爬；狀態列剩 3 秒就收掉，比表定發車早。
  // 真值取班表的到發時刻，兩種位置來源（實體股道／示意線形）、兩個方向、真時鐘 1× 各驗一次，約 70 秒。
  const followSpeed = spawnSync('node', [path.join(wt, 'scripts', 'verify_follow_speed_dwell.mjs')], {
    cwd: wt, encoding: 'utf8', env: { ...process.env, MUTATE: '' },
  });
  process.stdout.write(followSpeed.stdout || ''); process.stderr.write(followSpeed.stderr || '');
  if (followSpeed.status !== 0) fail('跟車卡時速／停靠狀態守門人未過——車停著卻有時速，或沒到表定發車就寫行進中'
    + '（單獨重跑：npm run check-follow-speed-dwell）');

  // ── 2.18 字級雙倍率契約守門人(2026-09-08)——純靜態、0.16 秒、不需要 dev server ────
  // 設計檔 TURN 5/6 的對照表不是一顆倍率:主文 --ui 是 1／1.25／1.5,小標籤與次要說明
  // --uis 只有 1／1.14／1.29。兩者互相跑錯邊時畫面「看起來只是字大了一點」,沒有任何
  // 既有閘門會紅——2026-09-08 一次掃出六處違規,每一處都追得到具名的破壞 commit,
  // 而且四處落在轉乘接續卡與查詢答案區這兩塊後來才加的 UI(新程式碼沒跟上契約)。
  // 🔴 只掛 F0 這組靜態掃描,不掛整支 verify_font_scale:後者兩引擎 1468 條要 10 分 04 秒,
  //    放進每次出貨的前置閘門不可行。走的是腳本裡同一份 staticRamps(),不是複製一份正則。
  const fsRamp = spawnSync('node', [path.join(wt, 'scripts', 'verify_font_scale.mjs')],
    { encoding: 'utf8', env: { ...process.env, FS_STATIC_ONLY: '1' } });
  process.stdout.write(fsRamp.stdout || ''); process.stderr.write(fsRamp.stderr || '');
  if (fsRamp.status !== 0) fail('字級雙倍率契約未過——有字級跑錯倍率(主文 --ui／小標籤 --uis)'
    + '（單獨重跑：npm run check-font-ramp）');

  // ── 2.19 林鐵車次撞號守門人(2026-09-08) ──────────────────────────────────
  // 為什麼值得進出貨鏈:台鐵與阿里山林鐵的車次號碼大量重複(1、2、101、121…),而
  // data/tra_special_trains.json 是台鐵專屬——凡「拿車次／車型名／站名去 state.trains 撈」
  // 的地方漏了系統閘門,林鐵的車就會頂著台鐵具名列車的名字出現。issue#23(2026-08-04)只在
  // specialOf() 補了閘門,這支腳本當時也只驗 specialOf;2026-09-08 又出現同類症狀:點環島之星
  // 竟跟到阿里山林鐵的車,查出來是另外兩個消費端(護照收集章 dexCandidates、探索面板
  // computeHighlights)各自繞過 specialOf 自己比對。**這支腳本先前不在任何 npm script、
  // 也不在本鏈上,等於不存在**——這正是第二個洞活了一個月沒人發現的原因,所以這次一起掛上。
  // 單引擎約 40 秒(含自己起 dev server)。
  // 🔴 洗掉繼承來的 PORT:有值時它改連既有 server,出貨那個 shell 若 export 過 PORT
  //    (本機同時 30+ 個 worktree 各有自己的 dev server)就會一聲不響地去驗別人的樹。
  const afrNo = spawnSync('node', [path.join(wt, 'scripts', 'verify_afr_trainno.mjs'), wt],
    { encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(afrNo.stdout || ''); process.stderr.write(afrNo.stderr || '');
  if (afrNo.status !== 0) fail('林鐵車次撞號守門人未過——林鐵的車被當成台鐵具名列車,或收集章／今日亮點跟到別的系統'
    + '（單獨重跑：npm run check-afr-trainno）');

  // ── 2.20 捷運車次欄守門人(2026-09-08) ────────────────────────────────────
  // 為什麼值得進出貨鏈:這個欄位的風險不是「顯示不出來」,是「顯示了不該顯示的東西」。
  // 契約(trtc-official-lifecycle-contract 規則 7 與禁手表)寫死車次只是標籤——內部 vehicleId
  // 不准冒充車次、CarWeight 的車廂編號也不准;文湖線 BR 與環狀線 Y 官方本來就沒有這一欄。
  // 這一類「多顯示了一個看似合理的號碼」在畫面上完全不像壞掉,只有守門人抓得到。
  // 兩份磁碟 fixture 各驗一條路(北捷官方名冊／Core publicLabel),正反判準成對,約 60 秒。
  // 🔴 同 2.19:洗掉繼承來的 PORT,免得去驗別棵樹。
  const mrtNo = spawnSync('node', [path.join(wt, 'scripts', 'verify_metro_train_no.mjs'), wt],
    { encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(mrtNo.stdout || ''); process.stderr.write(mrtNo.stderr || '');
  if (mrtNo.status !== 0) fail('捷運車次欄守門人未過——有官方車次卻沒顯示,或沒有官方車次卻硬填了一個'
    + '（單獨重跑：npm run check-metro-train-no）');

  // ── 2.21 本地提醒守門人(2026-09-13) ──────────────────────────────────────
  // 為什麼值得進出貨鏈:這支此前【沒有任何呼叫者】,而且它自己已經紅了大約兩個月沒人知道——
  // 12 個案例倒在同一個原因(腳本用中文字串找元件,Playwright 預設語系讓 I18N_LANG 變成 en),
  // 另外 4 個倒在 2026-09-06 查詢分頁改版把提醒入口搬走而判準沒跟著搬。兩者都是
  // 「不在出貨鏈上的驗收腳本等於不存在」的教科書例子(同 2.7／2.8／2.9)。
  // 它守的東西沒有別的判準照得到:提醒是【純本地】功能(localStorage + Capacitor 本地通知),
  // 不經過任何 API,所以資料閘門一條都碰不到;而排程算錯的症狀是「時間到了沒響」或
  // 「響在錯的時間」——畫面永遠正常,使用者要等到隔天才發現,而且只在真機上發現。
  // 涵蓋:五個入口都還在、跨日與誤點快照、20 則上限、週期性規則的下次時間、原生排程格位
  // 不相撞、iOS 64 則預算、既有 v1 資料不被動到。實測 38 秒(22 案、自己起 dev server)。
  // 🔴 洗掉繼承來的 NOTIFY_BASE:它會讓整支跑去驗【別棵樹】而紅綠長得一模一樣(同 2.19 的 PORT)。
  const notify = spawnSync('node', [path.join(wt, 'scripts', 'verify_notify_p0.mjs')],
    { encoding: 'utf8', env: { ...process.env, NOTIFY_BASE: '', PORT: '' } });
  process.stdout.write(notify.stdout || ''); process.stderr.write(notify.stderr || '');
  if (notify.status !== 0) fail('本地提醒守門人未過——提醒入口不見了,或排程時間／格位／上限算錯'
    + '（單獨重跑：npm run check-notify）');

  // ── 2.22 台鐵誤點偏移的畫面行為守門人(2026-09-19) ─────────────────────────
  // 為什麼值得進出貨鏈:它守兩條規則——誤點一次加大 ≥5 分要一步跳回真實位置(09-05)、未滿 5 分要
  // 慢速前進不准定格(09-07)——外加「暫停時車不准自己動」「追回誤點時不得超過車種極速 2 倍」。受測的
  // easedShift／liveDelaySec／trainPos／實體股道 trainPosAt 都是別批常改的地方,改壞了畫面照樣有車,
  // 只是位置差一個誤點量,沒有別的閘門量得到。這支此前沒有任何呼叫者,而且深夜跑會因為選到沒在跑的車
  // 而假紅(2026-09-19 已釘鐘 12:00 修掉,另加 P0／D2 具名前提)。自己起純靜態 server(/api 一律 404,
  // 不打上游),雙引擎約 30 秒。
  // 🔴 洗掉繼承來的 PORT／ROOT:有值時它改連既有 server、驗的可能是別棵樹(同 2.16／2.17)。
  // 站點錨點是這批次新增的例外路徑：用真實班表的里程遞增／遞減班次各一，重放首見站點、
  // 換站已離站、同站小誤點與同號重複列。不掛進出貨鏈就會變成只有這次人工跑過的一次性腳本。
  for (const engine of ['chromium', 'webkit']) {
    const traAnchor = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_live_anchor.mjs')],
      { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '', ROOT: '', ENGINE: engine } });
    process.stdout.write(traAnchor.stdout || ''); process.stderr.write(traAnchor.stderr || '');
    if (traAnchor.status !== 0) fail(`台鐵站點錨點守門人(${engine})未過——換站小誤點沒立即對齊、重複列蓋掉較大誤點，或雙向班次其一失效`
      + '（單獨重跑：ENGINE=webkit npm run check-tra-live-anchor）');
  }

  // 官方還沒報到下一站，誤點車就停在那裡等：寬限、資料中斷、快轉與「從來不報的站」名單（網頁與伺服器同一份）。不開瀏覽器，一秒。
  const traUnreported = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_unreported.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(traUnreported.stdout || ''); process.stderr.write(traUnreported.stderr || '');
  if (traUnreported.status !== 0) fail('台鐵未報到停等守門人未過——誤點車會開過官方還沒報到的站，或該走的車被停住（單獨重跑：npm run check-tra-unreported）');

  // 官方誤點加一分、下一包又收回：列車不可以整列退一公里多再跳回來，看板的誤點分鐘照官方。不開瀏覽器，一秒。
  const traTentative = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_tentative_delay.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(traTentative.stdout || ''); process.stderr.write(traTentative.stderr || '');
  if (traTentative.status !== 0) fail('台鐵誤點收回守門人未過——官方收回的那一分會讓列車退了又進，或真的誤點沒有當下生效（單獨重跑：npm run check-tra-tentative-delay）');

  const traMotion = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_motion.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '', ROOT: '', ENGINES: 'chromium,webkit' } });
  process.stdout.write(traMotion.stdout || ''); process.stderr.write(traMotion.stderr || '');
  if (traMotion.status !== 0) fail('台鐵誤點偏移守門人未過——大跳變沒一步跳回、小增量定格、暫停時車自己動,或追回時超速'
    + '（單獨重跑：ENGINES=chromium,webkit npm run check-tra-motion）');

  // 台鐵畫面排位：一段股道同一時間只給一列車，擋到別班的在畫面上等，列車自己的時鐘（班表＋官方誤點）不動。
  // 驗任兩班任何方向都不共用同一段軌道、等候查得到被誰擋、追回不超速、不倒退、畫出來的車不會不見；沒有即時資料、快轉、畫格慢時也一樣。
  // 改壞了畫面照樣有車，只有量位置才看得出來。自己起靜態 server，約 1 分鐘。
  const traFollow = spawnSync('node', [path.join(wt, 'scripts', 'verify_tra_live_follow.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(traFollow.stdout || ''); process.stderr.write(traFollow.stderr || '');
  if (traFollow.status !== 0) fail('台鐵畫面排位守門人未過——有兩班車疊在同一段軌道、等候查不到原因、追回時超速、倒退，或有車不見'
    + '（單獨重跑：npm run check-tra-live-follow）');

  // ── 2.23 自家營運異常偵測守門人(2026-09-19) ─────────────────────────────
  // 為什麼值得進出貨鏈:捷運徽章(即時更新中／官方即時／官方中斷／班表備案)與台鐵大面積誤點橫幅是異常狀態機
  // 的兩個出口,改壞了畫面照樣有字、只是狀態錯,沒有別的閘門量得到。這支此前沒有任何呼叫者,判準一度過期
  // (Metro-Core 接管後的新字樣、橫幅清空只設 hidden),2026-09-19 修正並逐條突變驗過。純靜態 server、約 4 秒。
  // 🔴 PORT 傳 0:讓它自己挑空埠,不撞別的 session 正在用的預設 5188。
  const anomaly = spawnSync('node', [path.join(wt, 'scripts', 'verify_anomaly.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '0' } });
  process.stdout.write(anomaly.stdout || ''); process.stderr.write(anomaly.stderr || '');
  if (anomaly.status !== 0) fail('營運異常偵測守門人未過——捷運即時徽章或台鐵大面積誤點橫幅的狀態錯了'
    + '（單獨重跑：npm run check-anomaly）');

  // 觀看入口是沉浸模式的退出路徑；雙引擎真點進入、重開、退出與重載。
  // 2026-09-25 加側欄模式（手機橫放、平板橫向）的觀看鈕位置：沒開卡片留在右上工具列、開卡片或跟車才讓到側欄左邊，
  // 先前只量手機直向與桌面，iPad 橫向鈕浮在畫面中間從 9/14 起沒有任何閘門看得到。約 40 秒。
  const viewControls = spawnSync('node', [path.join(wt, 'scripts', 'verify_view_controls_gate.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(viewControls.stdout || ''); process.stderr.write(viewControls.stderr || '');
  if (viewControls.status !== 0) fail('觀看設定、側欄模式觀看鈕位置或沉浸模式退出驗收未通過（單獨重跑：node scripts/verify_view_controls_gate.mjs）');

  // ── 2.24 護照成就章／收集章說明卡守門人(2026-09-25) ────────────────────────
  // 為什麼值得進出貨鏈(2.8 那把「成本 vs 保護」的尺):它守的缺陷 (a) 對真人 100% 復現——桌面滑鼠停在章上,
  // 說明卡與瀏覽器原生提示兩層疊著出現;(b) 別的閘門都量不到,verify_i18n 當時甚至把殘留的 title 當成規格斷言;
  // (c) 已經被別批無聲弄壞過一次——08-28 多語那批重套時把 title 加回來,這支不在鏈上,從 08-28 紅到 09-25 沒人看到。
  // 另守卡片內容／進度逐枚比對、鍵盤與讀螢幕軟體(Tab 開卡、Enter、Esc、無障礙樹描述)、觸控點按開收。
  // 雙引擎、自己起純靜態 server、埠號由系統挑(不撞別的 session 手動跑的同一支),約 14 秒。
  const achvHelp = spawnSync('node', [path.join(wt, 'scripts', 'verify_achv_help.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(achvHelp.stdout || ''); process.stderr.write(achvHelp.stderr || '');
  if (achvHelp.status !== 0) fail('護照說明卡守門人未過——原生 title 殘留、卡片內容或進度錯配、鍵盤或觸控開收失效'
    + '（單獨重跑：npm run check-achv-help）');

  // ── 2.25 面板 sticky 標題讓位守門人(2026-09-25) ────────────────────────────
  // 為什麼值得進出貨鏈(2.8 那把尺):(a) 對鍵盤使用者 100% 復現——手機 sheet 小段只有 230px,往回走的焦點
  // 整顆停在標題底下(修前我的最愛 700 步有 186 步被蓋);(b) 別的閘門量不到——founding_seal 的 G2.*.5 只量護照一張、
  // 而且不在鏈上;(c) 已經被無聲弄壞過一次——v0925k 護照那版用容器 scroll-padding-top,焦點一進標題裡的
  // × 內容就跳 128–130px,照樣上了正式站。另守 WebKit 文字欄位補捲、站名牌出現與換字級後讓位值跟上，
  // 以及面板開啟落點、Esc 階層／退路、鍵盤清單入口、公車卡密度排程與可見控制命中。
  // 雙引擎、自己起純靜態 server、埠號由系統挑,約 2 分鐘。要在 strip 之前:突變自檢會找 syncBoardHeadVar 的原始碼行。
  const boardPad = spawnSync('node', [path.join(wt, 'scripts', 'verify_board_scroll_pad.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(boardPad.stdout || ''); process.stderr.write(boardPad.stderr || '');
  if (boardPad.status !== 0) fail('面板鍵盤守門人未過——焦點被 sticky 標題蓋住、開關面板或 Esc 的焦點退路失效、鍵盤入口失效，或公車卡密度排程／控制項命中異常'
    + '（單獨重跑：node scripts/verify_board_scroll_pad.mjs）');

  // ── 2.26 選單橫拖守門人(2026-09-26) ─────────────────────────────────────────
  // 為什麼值得進出貨鏈(2.8 那把尺):(a) 對真人 100% 復現——iPhone 英文介面在跟車卡選到長站名,整張卡能左右拖、
  // 左邊被切掉(修前「接公車」127px);(b) 別的閘門量不到——Chromium 量永遠是 0,verify_garage_loop 只量車庫那一個;
  // (c) 已經被無聲弄壞過一次——9/19 車名改走翻譯後,車庫選單在 WebKit 英文漏 278px,9/25 verify_garage_loop 紅了才發現;
  // 這次修的另外四個修前一直漏著,沒有任何閘門紅過。自己起純靜態 server、埠號由系統挑。
  // 09-26 加跟車卡「下一站」#fpNext 格(v0926d:長站名換行):同一個「整張卡能左右拖」,來源是 nowrap 不是 select,
  // 兩個引擎都中(修前 WebKit 87px、Chromium 69px),所以這格 WebKit、Chromium 都跑。整支約 23 秒。
  const selectOv = spawnSync('node', [path.join(wt, 'scripts', 'verify_select_overflow.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(selectOv.stdout || ''); process.stderr.write(selectOv.stderr || '');
  if (selectOv.status !== 0) fail('選單／跟車卡下一站橫拖守門人未過——WebKit 選到長選項時外層容器能左右拖（select 少了 overflow:hidden），'
    + '或跟車卡「下一站」長站名沒換行、讓整張卡能左右拖（#fpNext 又變回 nowrap）'
    + '（單獨重跑：node scripts/verify_select_overflow.mjs）');

  // ── 2.27 通行證守門人(2026-09-26) ───────────────────────────────────────────
  // 為什麼值得進出貨鏈(2.8 那把尺):(a) 它守的缺陷對真人 100% 復現——網站未訂閱者按「Google 清單匯入」直接開出
  // 匯入(f76685dd 自己點名過的洞:只改入口可見性、不改點擊,網站就能免費匯入)、sandbox 資格被當成正式通行證、已付費者的資格在同步或
  // 冷啟動時消失、手機「更多」抽屜裡唯一的購買入口點不到、Android 止血旗標關不掉;(b) 別的閘門量不到——鏈上此前
  // 沒有任何通行證閘門,verify_plus_features(npm run check-plus)也不在鏈上;(c) 這塊改得勤,每一輪都可能無聲弄壞:
  // 一個月內改了四輪(08-31、09-09、09-10、09-23),這支因為不在鏈上,那幾輪留下的 6 條過期判準紅了 26 天沒人看到。
  // 在鏈上的話,改行為的那一輪就得同輪對齊判準。雙引擎、自己起純靜態 server、埠號由系統挑,約 3 分鐘(負載高時實測 186 秒)。
  const plusSub = spawnSync('node', [path.join(wt, 'scripts', 'verify_plus_subscription.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, VERIFY_PORT: '' } });
  process.stdout.write(plusSub.stdout || ''); process.stderr.write(plusSub.stderr || '');
  if (plusSub.status !== 0) fail('通行證守門人未過——付費閘門、購買流程、資格判定或止血旗標有一條不符'
    + '（單獨重跑：node scripts/verify_plus_subscription.mjs）');

  // ── 2.28 自製列車守門人(排在通行證守門人之後) ────────
  // 為什麼值得進出貨鏈:「不在出貨鏈上的驗收腳本等於不存在」——這三支寫完後此前沒有任何呼叫者。
  // plan 守純函式與存檔（站等、路線、停站方式、統計、退路選擇；期望值不跟實作同源）；
  // isolation 守自製車不得洩漏到網址、分享連結、Firestore、原生橋接、推播、WebMCP、完乘統計
  // 這七個邊界，從真介面走一遍車庫卡片→排班表單→發車→編輯→刪除，兩引擎；
  // walkthrough 另守使用者實際會走的路徑（每日標籤、順逆行、exact 24h、藍皮南迴）、四寬真觸控、跨午夜與分享隔離。
  const mtPlan = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_plan.mjs')], { encoding: 'utf8' });
  process.stdout.write(mtPlan.stdout || ''); process.stderr.write(mtPlan.stderr || '');
  if (mtPlan.status !== 0) fail('自製列車純函式與存檔守門未過'
    + '（單獨重跑：npm run check-my-train-plan）');
  // 37 枚成就每枚都要有該亮、不該亮的案例；golden 是 App 移植時逐枚比對的基準。
  const mtHonors = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_honors.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(mtHonors.stdout || ''); process.stderr.write(mtHonors.stderr || '');
  if (mtHonors.status !== 0) fail('自製列車成就守門未過'
    + '（單獨重跑：npm run check-my-train-honors）');
  // 空想地圖：換車的先後、存檔分帳號、每種原本的車換每款車都組得出來且不比原本長。純 Node，幾秒。
  const mtRecast = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_recast.mjs')], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(mtRecast.stdout || ''); process.stderr.write(mtRecast.stderr || '');
  if (mtRecast.status !== 0) fail('空想地圖守門未過'
    + '（單獨重跑：npm run check-my-train-recast）');
  const mtIso = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_isolation.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });   // 埠號由系統挑（同 2.25／2.26）
  process.stdout.write(mtIso.stdout || ''); process.stderr.write(mtIso.stderr || '');
  if (mtIso.status !== 0) fail('自製列車隔離守門未過——自製車疑似洩漏到網址／分享／Firestore／原生橋接／推播／WebMCP／完乘統計其中一項'
    + '（單獨重跑：npm run check-my-train-isolation）');
  const mtWalk = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_walkthrough.mjs')],
    // 本機診斷可用這兩把 filter 縮短單獨重跑；但 ship 必須主動洗掉繼承值，
    // 避免使用者曾 export MYTRAIN_ENGINE=chromium 就靜默少跑 WebKit／其他三寬。
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '', MYTRAIN_ENGINE: '', MYTRAIN_WIDTHS: '' } });
  process.stdout.write(mtWalk.stdout || ''); process.stderr.write(mtWalk.stderr || '');
  if (mtWalk.status !== 0) fail('自製列車走查守門未過——每日標籤／順逆行／24 小時邊界／藍皮南迴／手機觸控／跨午夜或分享隔離有一項不符'
    + '（單獨重跑：npm run check-my-train-walkthrough）');
  // 自製列車付費入口、資格變動與存檔保留必須一併通過。
  const mtPlus = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_plus.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '', MYTRAIN_ENGINE: '', MYTRAIN_WIDTHS: '', MYTRAIN_MUTATION: '' } });
  process.stdout.write(mtPlus.stdout || ''); process.stderr.write(mtPlus.stderr || '');
  if (mtPlus.status !== 0) fail('自製列車通行證驗收未過'
    + '（單獨重跑：node scripts/verify_my_train_plus.mjs）');
  // 車隊守多列才會出事的地方（舊存檔搬移、六列同跑、親手趟）；機務段守入口到發車接跟車的每顆按鈕。兩支都兩引擎＋手機寬度。
  const mtFleet = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_fleet.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(mtFleet.stdout || ''); process.stderr.write(mtFleet.stderr || '');
  if (mtFleet.status !== 0) fail('自製列車車隊守門未過'
    + '（單獨重跑：npm run check-my-train-fleet）');
  const mtDepot = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_depot.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '', DEPOT_ENGINE: '' } });
  process.stdout.write(mtDepot.stdout || ''); process.stderr.write(mtDepot.stderr || '');
  if (mtDepot.status !== 0) fail('機務段守門未過'
    + '（單獨重跑：npm run check-my-train-depot）');
  // 帳號同步守兩台互傳、各發一次車都留著、寫回不繞圈、換人不帶車；golden 是 App 移植合併時逐筆比對的基準。
  const mtSync = spawnSync('node', [path.join(wt, 'scripts', 'verify_my_train_sync.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, PORT: '' } });
  process.stdout.write(mtSync.stdout || ''); process.stderr.write(mtSync.stderr || '');
  if (mtSync.status !== 0) fail('自製列車帳號同步守門未過'
    + '（單獨重跑：npm run check-my-train-sync）');
  // ── 2.29 捷運小工具免費守門人(2026-10-05) ──────────────────────────────────────
  // 為什麼值得進出貨鏈(2.8 那把尺):(a) 它守的缺陷對真人 100% 復現——方案面板、條款第 3 節或說明中心把小工具的
  // 多站／自動寫回付費,網站一上線就對每個訪客說錯,而即時資訊不設付費門檻是資料授權的條件;(b) 別的閘門量不到——
  // check-copy／check-i18n 只管字數與有沒有翻譯,verify_plus_subscription 不讀這幾段文案;(c) 寫回去不會有任何錯誤訊息。
  // 出 App 時 app/scripts/verify-release.mjs 也跑同一支。純 node(D 組另用 xcrun swiftc 編一支小探針),約 2 秒。
  const metroPlus = spawnSync('node', [path.join(wt, 'app', 'scripts', 'verify_metro_plus_gate.mjs')],
    { cwd: wt, encoding: 'utf8' });
  process.stdout.write(metroPlus.stdout || ''); process.stderr.write(metroPlus.stderr || '');
  if (metroPlus.status !== 0) fail('捷運小工具免費守門人未過——方案面板、條款、說明中心或原生小工具有一處把多站／自動寫回付費'
    + '（單獨重跑：node app/scripts/verify_metro_plus_gate.mjs）');
  // ── 2.30 車庫展示台守門人(2026-11-06) ──────────────────────────────────────
  // 為什麼值得進出貨鏈(2.8 那把尺):(a) 它守的缺陷對真人 100% 復現——短橫向手機第一屏看不到完整車模、換車後畫面跳離展示台;
  // (b) 別的閘門量不到——verify_garage_assets／facing 不開瀏覽器,verify_my_train_depot 守機務段的按鈕,不量展示台;
  // (c) 寫回去不會有任何錯誤訊息——車庫頁多一塊入口就把車模推出第一屏,b5b460c7 就這樣上線。
  // 自帶伺服器。GARAGE_URL／GARAGE_MOBILE_ONLY 是本機診斷用的,ship 必須洗掉,不然會驗到別棵樹或略過桌面段。
  const trainGarage = spawnSync('node', [path.join(wt, 'scripts', 'verify_train_garage.mjs')],
    { cwd: wt, encoding: 'utf8', env: { ...process.env, GARAGE_URL: '', GARAGE_MOBILE_ONLY: '' } });
  process.stdout.write(trainGarage.stdout || ''); process.stderr.write(trainGarage.stderr || '');
  if (trainGarage.status !== 0) fail('車庫展示台守門人未過——精修網格、載入進度、觸控、切換、手機第一屏或失敗復原有一項不符'
    + '（單獨重跑：node scripts/verify_train_garage.mjs）');

  const gateSummary = gateRunner.summary();
  console.log(`閘門帳本總結：實跑 ${gateSummary.ran}／複用 ${gateSummary.skipped}`);

  if (nodeOptionsBefore === undefined) delete process.env.NODE_OPTIONS; else process.env.NODE_OPTIONS = nodeOptionsBefore;

  // ── 3. strip（腳本內建 esbuild AST 重印等價證明，任何不等價都非零退出）────
  const rawBytes = fs.readFileSync(path.join(wt, 'index.html'));
  execFileSync('node', [path.join(wt, 'scripts', 'strip_ship_comments.mjs'), wt], { stdio: 'inherit' });
  const stripped = fs.readFileSync(path.join(wt, 'index.html'));
  const strippedMd5 = md5(stripped);
  if (stripped.length >= rawBytes.length * 0.85)
    fail(`strip 後只小了 ${(100 - stripped.length / rawBytes.length * 100).toFixed(1)}%——疑似沒生效`);
  const anchors = s => (String(s).match(/APP_REPLACE_START/g) || []).length;
  if (anchors(stripped) !== anchors(rawBytes)) fail('APP_REPLACE 錨點數量變了——HTML 註解被動到');
  console.log(`strip ✓ ${rawBytes.length} → ${stripped.length} bytes（−${(100 - stripped.length / rawBytes.length * 100).toFixed(1)}%），md5 ${strippedMd5}`);

  // ── 3.5 網站版車聲打亂檔（2026-10-30）──────────────────────────────────────
  // 乾淨樹裡刻意多放的唯一一個非追蹤檔：Envato 授權的車聲原檔不能進公開 repo，網站只放打亂過的 .bin
  // （理由見 scripts/build_ambience_web.mjs）。放在所有閘門之後，閘門與帳本看到的仍是純追蹤檔的樹。
  // 缺原檔就停：靜默略過的症狀只有「網站的車聲開關不見了」，沒有別的訊號（同 prepare-web 的理由）。
  // 它是產物、不是閘門，所以用 rawSpawnSync 不經帳本：經帳本時同一份產品先 --preview 再正式出貨，
  // 正式那發會帳本命中而跳過、出貨樹裡沒有這個檔（verify_ship_web_guard W10）。
  const ambOut = path.join(wt, 'audio', 'train-ride-loop.bin');
  const amb = rawSpawnSync('node', [path.join(wt, 'scripts', 'build_ambience_web.mjs'), ambOut], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(amb.stdout || ''); process.stderr.write(amb.stderr || '');
  if (amb.status !== 0) fail('車聲打亂檔產生失敗');
  const ambMd5 = md5(fs.readFileSync(ambOut));

  // ── 4. BUILD 版號防撞 ────────────────────────────────────────────────────
  const buildOf = s => (String(s).match(/const BUILD = '([^']+)'/) || [])[1] || '';
  const newBuild = buildOf(stripped);
  const prodNow = await fetchProd('/');
  if (prodNow.status === 200 && md5(prodNow.body) !== strippedMd5 && buildOf(prodNow.body) === newBuild)
    fail(`內容與正式站不同但 BUILD 同為 '${newBuild}'——先 bump BUILD 再出貨`);

  // ── 4.5 認正式站（判準與限制見檔頭）：上傳前、升版前各一次；--preview 不升版，不需要 ──────
  const prodGate = async (when, ifFail = '') => {
    const r = await checkProductionAncestry({ repo, sha, fetchProd, nodeModules: path.join(repo, 'node_modules') });
    if (!r.ok) fail(`${when}認正式站未過${ifFail}：${r.message}`);
    console.log(`${when}認正式站 ✓ ${r.message}`);
  };
  if (!PREVIEW) await prodGate('上傳前');

  // ── 5. upload ────────────────────────────────────────────────────────────
  const wrangler = path.join(repo, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
  const up = spawnSync('arch', ['-arm64', 'node', wrangler, 'versions', 'upload'], { cwd: wt, encoding: 'utf8' });
  process.stdout.write(up.stdout || ''); process.stderr.write(up.stderr || '');
  if (up.status !== 0) fail('versions upload 失敗');
  const verId = ((up.stdout || '') + (up.stderr || '')).match(/Worker Version ID:\s*([0-9a-f-]{36})/)?.[1];
  if (!verId) fail('upload 輸出裡找不到 Worker Version ID');
  console.log(`upload ✓ version ${verId}`);

  if (PREVIEW) {
    const out = (up.stdout || '') + (up.stderr || '');
    const url = out.match(/https:\/\/[0-9a-z-]+\.workers\.dev\S*/)?.[0]
      || `https://${verId.slice(0, 8)}-taiwan-rail-live.sirius1984.workers.dev`;
    console.log(`\n✅ 預覽已上傳（未升正式站）：${url}`);
    console.log(`   版本 ${verId}｜基底 ${sha.slice(0, 8)}｜BUILD '${newBuild}'｜stripped md5 ${strippedMd5}`);
    console.log(`   升正式站：把這條分支併進 main 之後跑 npm run ship-web`);
  } else {
    // ── 6. deploy @100%（ID 只取自上面那次 upload 的輸出）──────────────────
    await prodGate('升版前', `（已上傳的 ${verId} 沒有升版，正式站沒動）`);
    const dep = await deployVersionWithRetry({ deploy: () => {
      const r = spawnSync('arch', ['-arm64', 'node', wrangler, 'versions', 'deploy', `${verId}@100%`, '--yes'],
        { cwd: wt, encoding: 'utf8' });
      process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || '');
      return r;
    } });
    if (dep.status !== 0) fail('versions deploy 失敗');

    // ── 7. 收貨：正式站逐 byte＝本地 stripped（邊緣快取最長等 ~3 分鐘）─────
    let live = null;
    for (let attempt = 1; attempt <= 10; attempt++) {
      const got = await fetchProd('/');
      if (got.status === 200 && md5(got.body) === strippedMd5) { live = got; break; }
      console.log(`  收貨重試 ${attempt}/10（拿到 ${got.status}／md5 ${md5(got.body).slice(0, 8)}…，等 20s）`);
      await new Promise(r => setTimeout(r, 20000));
    }
    if (!live) fail('正式站內容在 ~3 分鐘內未收斂到本次 stripped md5——查 deployments list 與快取');
    const ambLive = await fetchProd('/audio/train-ride-loop.bin');
    if (ambLive.status !== 200 || md5(ambLive.body) !== ambMd5)
      fail(`車聲打亂檔沒上線（${ambLive.status}／md5 ${md5(ambLive.body).slice(0, 8)}…）——網站的車聲開關會不見`);
    // 429 只重試不判死：2026-09-19 claude-4e 那輪收貨後這裡拿到 Cloudflare 邊緣限流(body「error code: 1015」、
    // retry-after 1),同一時間 /api/tra-live 與 /api/thsr-schedule 都 200、幾十秒後 trtc-live 也回 200——
    // 多個 session 同時打正式站就會踩到,與 Worker 壞沒壞無關。其他非 200 仍當場判死。
    let api = await fetchProd('/api/trtc-live');
    for (let attempt = 1; api.status === 429 && attempt <= 6; attempt++) {
      console.log(`  /api/trtc-live 回 429（${String(api.body).slice(0, 40)}），邊緣限流，10s 後重試 ${attempt}/6`);
      await new Promise(r => setTimeout(r, 10000));
      api = await fetchProd('/api/trtc-live');
    }
    if (api.status !== 200) fail(`/api/trtc-live 回 ${api.status}——Worker 路由疑似壞了`
      + (api.status === 429 ? '（連續一分鐘 429：先手動 curl 確認是不是邊緣限流還沒退）' : ''));
    console.log(`✅ 出貨完成：railisland.tw 逐 byte＝stripped(${sha.slice(0, 8)})，${stripped.length} bytes，BUILD '${newBuild}'，API 200`);

    // ── 8. 公開快照（2026-11-09）：開發在私有 repo（origin），公開 repo（public）只收每次上線的版本 ──
    //    用出貨那顆自己的快照腳本（排除清單跟著那顆走），不經閘門帳本（每發都要跑）。失敗不回滾正式站：
    //    快照只看 tree，下一發出貨會整包補上。
    const snapScript = path.join(wt, 'scripts', 'publish_public_snapshot.mjs');
    if (!fs.existsSync(snapScript)) console.log('（出貨那顆還沒有公開快照腳本，略過）');
    else {
      const snap = rawSpawnSync('node', [snapScript, '--ref', sha], { cwd: wt, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
      process.stdout.write(snap.stdout || ''); process.stderr.write(snap.stderr || '');
      if (snap.status !== 0) console.error('⚠️ 正式站已上線，但公開快照沒推成功（不影響正式站，下一發出貨會補上）。'
        + `單獨重跑：npm run publish-public -- --ref ${sha}`);
    }
  }
  ok = true;
} finally {
  if (ok) { try { git('worktree', 'remove', '--force', wt); git('worktree', 'prune'); } catch {} }
  else console.error(`（出貨樹保留供除錯：${wt}）`);
}
