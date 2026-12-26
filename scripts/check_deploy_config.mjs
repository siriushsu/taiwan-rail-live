import { execFileSync } from 'node:child_process';
import {verifyRuntimeAssets} from './verify_runtime_assets.mjs';
// 部署設定的「整包覆蓋」防線——npm run check-deploy-config（已掛進 ship_web 的 preflight）
//
// 為什麼要有這支：`wrangler.jsonc` 的 `triggers.crons` 與 `.assetsignore` 都是**宣告式整包覆蓋**
// 的設定——部署時 Cloudflare 拿檔案裡那份**取代**現況，不是合併。所以「少一條」這件事：
//   - git 三方合併不會當成衝突（兩邊都合法，只是內容不同）
//   - wrangler 照樣部署成功，不報錯、不標紅
//   - `worker.js` 裡對應的程式碼一行都沒少，只是那個分支**永遠不會被呼叫**
//   - 全部 API 照常 200，要到有人發現「東西怎麼不動了」才知道
// 而少掉的東西可能是**不可重現**的（北捷帳本每分鐘的官方取樣，當下沒取到就永遠沒有了）。
//
// 已經真的發生過的同族事故：2026-07-26 `.cache/` 只進了 `.gitignore` 沒進 `.assetsignore`，
// 60 天的 TDX 原始快取在預覽站公開可下載（實測 200／849KB）。
// 正在等著發生的：`origin/feat/alert-log` 那條分支的 crons 是 `["15 1 * * *","15 4 * * *","*/5 * * * *"]`
// ——它切自 `* * * * *` 還不存在的年代，照那份合併＝把每分鐘那顆整個關掉。
//
// 這支不是要證明設定「對」，是要讓**移除變成一個刻意的動作**：想拿掉一條，
// 就得回到下面的表把它刪掉，而那張表會逼你先讀一遍「拿掉會壞什麼」。

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ── 必須存在的 cron 觸發器 ────────────────────────────────────────────────
// key＝cron 運算式（要與 wrangler.jsonc 逐字相同），value＝拿掉會停掉什麼。
// 🔴 要刪掉任何一條之前，先確認 value 裡列的每一件事都真的不需要了。
const REQUIRED_CRONS = {
  '* * * * *':
    '北捷帳本每分鐘的官方取樣（🔴 不可重現，當下沒取到就永遠沒有）、Live Activity 跟車卡推播、'
    + '捷運等車卡推播、NCDR 災害監看、高鐵班表自癒（worker.js 的 scheduled 對這條有專屬分支並提早 return）',
  '15 1 * * *':
    '台鐵誤點履歷 ingest、逐站事件保留期清理、高鐵未來班表 ingest'
    + '（走 scheduled 的 fallthrough 分支，不是靠字面比對，所以程式裡搜不到這個字串是正常的）',
  '30 19 * * *':
    '路段懸賞的估值（看板上架、退場、重算）與判定（樣本判讀、發籌碼、每段貢獻）'
    + '（worker.js 的 BOUNTY_CRON 分支，跑完就 return，不落進每日 ingest）',
  '2-59/5 * * * *':
    '跟車即時天氣：每 5 分鐘存氣象署雷達、測站、雨量站進 D1 weather_frames（氣象署不給歷史，沒存到就沒有）；'
    + '同一發也存台鐵營運通阻公告進 tra_alert_log（TDX 也只給現在的）'
    + '（worker.js 的 WEATHER_CRON 分支，跑完就 return）',
};

// ── `.assetsignore` 裡不可以消失的條目 ────────────────────────────────────
// 只列「真的外洩過或差一步就外洩」的那幾條，不是全表——全表的正本是 .assetsignore 自己的註解。
const REQUIRED_ASSETSIGNORE = {
  '.env': '憑證',
  '.cache': '🔴 2026-07-26 實測外洩：60 天 TDX 原始快取在預覽站回 200',
  'data/tdx': '🔴 TDX／OSM 原始 API 傾印 68 檔；裸跑 wrangler upload 時的第二道防線',
  'node_modules': '🔴 仍在做實事：少了它，node_modules 裡 1,773 個普通檔會被當靜態資產上傳',
  'scratchpad': '各 session 的暫存工作區，內容不受控',
  '.superpowers': '🔴 SDD 帳本與 review-*.diff——diff 裡留著「改動前」的原文',
  'fixtures': '保存的上游原始回應（驗收語料），原始資料不對外散布',
  'scripts': '出貨腳本與驗收腳本，不是網站資產',
  'worker.js': '後端原始碼',
  'wrangler.jsonc': '後端設定（含 binding 名稱與 namespace id）',
  'wrangler.poller.jsonc': '🔴 2026-10-05 實測外洩：poller Worker 的部署設定在正式站回 200',
};

const fails = [];
const fail = m => fails.push(m);
const ok = m => console.log('  ✓ ' + m);

// ── 1. crons ──────────────────────────────────────────────────────────────
const wranglerPath = path.join(ROOT, 'wrangler.jsonc');
const wrangler = fs.readFileSync(wranglerPath, 'utf8');
const cronsRaw = /"crons"\s*:\s*(\[[^\]]*\])/.exec(wrangler);
if (!cronsRaw) {
  fail('wrangler.jsonc 裡找不到 "crons" ——整組排程觸發器不見了，所有 cron 任務都不會跑');
} else {
  let declared;
  try { declared = JSON.parse(cronsRaw[1]); } catch (e) { declared = null; }
  if (!Array.isArray(declared)) {
    fail(`wrangler.jsonc 的 "crons" 解析不出陣列：${cronsRaw[1]}`);
  } else {
    const set = new Set(declared);
    for (const [cron, drives] of Object.entries(REQUIRED_CRONS)) {
      if (set.has(cron)) ok(`cron "${cron}" 有宣告`);
      else fail(`🔴 cron "${cron}" 從 wrangler.jsonc 消失了 —— 這會靜默停掉：${drives}`);
    }
    // 反向：宣告了但這張表沒記的，要嘛是有人新增卻沒說明它在做什麼，要嘛是誤加的死觸發器
    //（死觸發器不會報錯，只會每次照跑照計費）。兩種都要人看一眼，所以一律擋下來。
    for (const cron of declared) {
      if (!REQUIRED_CRONS[cron]) {
        fail(`cron "${cron}" 有宣告但 check_deploy_config.mjs 的 REQUIRED_CRONS 沒有記它在做什麼`
          + ' —— 新增的請補一條說明（順便就受到這道防線保護）；已經不需要的請從 wrangler.jsonc 刪掉');
      }
    }
  }
}

// ── 2. .assetsignore ──────────────────────────────────────────────────────
const aiPath = path.join(ROOT, '.assetsignore');
if (!fs.existsSync(aiPath)) {
  fail('🔴 .assetsignore 不存在 —— wrangler 會把整個工作目錄當靜態資產上傳');
} else {
  const lines = new Set(fs.readFileSync(aiPath, 'utf8').split('\n')
    .map(l => l.trim()).filter(l => l && !l.startsWith('#')));
  const missing = Object.entries(REQUIRED_ASSETSIGNORE).filter(([k]) => !lines.has(k));
  if (!missing.length) ok(`.assetsignore 的 ${Object.keys(REQUIRED_ASSETSIGNORE).length} 條高後果排除都在`);
  for (const [k, why] of missing) fail(`🔴 .assetsignore 少了 "${k}" —— ${why}`);
  // 反過來也要查：排除規則不准擋到列車視角。`app` 這種沒有斜線的規則曾經把 ride/app/（App 內嵌的車窗頁）整個排掉，
  // 本機伺服器直接讀資料夾看不出來，上線才會 404。
  const git = args => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
  const ride = git(['-c', 'core.quotePath=false', 'ls-files', '--', 'ride']);
  const cut = git(['-c', 'core.quotePath=false', 'ls-files', '-c', '-i', '--exclude-from=.assetsignore', '--', 'ride']);
  if (ride.includes('ride/app/index.html') && !cut.length) ok(`列車視角 ${ride.length} 個檔都會上傳`);
  else fail(`🔴 .assetsignore 擋掉列車視角 ${cut.length} 個檔（共 ${ride.length} 個）：${cut.slice(0, 6).join('、') || '找不到 ride/app/index.html'}`);
  // 開列車（drive/）同理
  const drive = git(['-c', 'core.quotePath=false', 'ls-files', '--', 'drive']);
  const lost = git(['-c', 'core.quotePath=false', 'ls-files', '-c', '-i', '--exclude-from=.assetsignore', '--', 'drive']);
  if (drive.includes('drive/index.html') && !lost.length) ok(`開列車 ${drive.length} 個檔都會上傳`);
  else fail(`🔴 .assetsignore 擋掉開列車 ${lost.length} 個檔（共 ${drive.length} 個）：${lost.slice(0, 6).join('、') || '找不到 drive/index.html'}`);
}

// ── 3. 新北捷官網的集中出口（NtmPoller）與它的帳 ───────────────────────────────
// 主站少了 NTM_POLLER 綁定時，ntmetroLive 會默默退回各 colo 自己把關（沒綁定不寫 log），官網收到的總次數
// 變回活躍 colo 數的倍數；少了 NTM_UPSTREAM，全站間隔就量不到（scripts/ntm_upstream_report.mjs 讀它）。
// poller 那份少了類別的 migration，主站綁的類別就不存在。
// wrangler 設定是 JSONC：去掉字串外的註解與結尾逗號再 parse。
function readJsonc(file) {
  const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
  let out = '', i = 0, inStr = false;
  while (i < src.length) {
    const c = src[i];
    if (inStr) {
      out += c;
      if (c === '\\') { out += src[i + 1] ?? ''; i += 2; continue; }
      if (c === '"') inStr = false;
      i++;
    } else if (c === '"') { inStr = true; out += c; i++; }
    else if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; }
    else if (c === '/' && src[i + 1] === '*') { const j = src.indexOf('*/', i + 2); i = j < 0 ? src.length : j + 2; }
    else { out += c; i++; }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}
const hasEntry = (list, want) => Array.isArray(list) && list.some(x => x && Object.entries(want).every(([k, v]) => x[k] === v));
const NTM_UPSTREAM_DATASET = { binding: 'NTM_UPSTREAM', dataset: 'railisland_ntm_upstream' };
const REQUIRED_NTM = [
  ['wrangler.jsonc', c => hasEntry(c.durable_objects && c.durable_objects.bindings,
    { name: 'NTM_POLLER', class_name: 'NtmPoller', script_name: 'railisland-trtc-poller' }),
    '主站的 NTM_POLLER 綁定（railisland-trtc-poller 的 NtmPoller）', '全站集中出口默默變回各 colo 各打官網'],
  ['wrangler.jsonc', c => hasEntry(c.analytics_engine_datasets, NTM_UPSTREAM_DATASET),
    '主站的 NTM_UPSTREAM 帳', '退路直打官網的那幾次不記帳，全站間隔量不準'],
  ['wrangler.poller.jsonc', c => hasEntry(c.durable_objects && c.durable_objects.bindings, { name: 'NTM_POLLER', class_name: 'NtmPoller' }),
    'poller 的 NTM_POLLER 綁定', '/ntm-status 量不到落點'],
  ['wrangler.poller.jsonc', c => Array.isArray(c.migrations) && c.migrations.some(m => (m.new_sqlite_classes || []).includes('NtmPoller')),
    'poller 的 NtmPoller migration', '主站綁的類別不存在'],
  ['wrangler.poller.jsonc', c => hasEntry(c.analytics_engine_datasets, NTM_UPSTREAM_DATASET),
    'poller 的 NTM_UPSTREAM 帳', '集中出口打官網不記帳，全站間隔量不到'],
];
const jsonc = {};
for (const [file, test, what, breaks] of REQUIRED_NTM) {
  if (!(file in jsonc)) { try { jsonc[file] = readJsonc(file); } catch (e) { jsonc[file] = null; fail(`🔴 ${file} 解析不了：${e.message}`); } }
  if (!jsonc[file]) continue;
  if (test(jsonc[file])) ok(`${what} 有宣告`);
  else fail(`🔴 ${file} 少了${what} —— ${breaks}`);
}

try { verifyRuntimeAssets(); } catch (e) { fail(e.message); }

// ── 收尾 ──────────────────────────────────────────────────────────────────
if (fails.length) {
  console.error('\n❌ 部署設定檢查未過：\n' + fails.map(f => '  ✗ ' + f).join('\n'));
  console.error('\n這類設定是整包覆蓋的，少一條不會有任何錯誤訊息 —— 修好再出貨。');
  process.exit(1);
}
console.log(`\n✅ 部署設定檢查通過（${Object.keys(REQUIRED_CRONS).length} 條 cron、`
  + `${Object.keys(REQUIRED_ASSETSIGNORE).length} 條高後果資產排除、${REQUIRED_NTM.length} 條新北捷集中出口設定）`);
