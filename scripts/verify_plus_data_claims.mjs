#!/usr/bin/env node

// 把對外文案與資料處理行為放進同一輪驗證：同步種類取自 index.html:6379-6382，
// 雲端讀／刪與寫入資格取自 firestore.rules:9-26，前端一般同步閘門取自
// index.html:6999-7006，刪帳號順序取自 index.html:7108-7135，資格文件更新取自
// worker.js:708-719、879-896、915-949。行號只供人閱讀；判準本身解析當下檔案，不靠行號定位。
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SELF_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const rootAt = args.indexOf('--root');
const onlyAt = args.indexOf('--only');
const ROOT = rootAt >= 0 ? path.resolve(args[rootAt + 1] || '') : SELF_ROOT;
const ONLY = onlyAt >= 0 ? String(args[onlyAt + 1] || '') : '';

const FILES = {
  terms: 'terms.html',
  privacy: 'privacy.html',
  support: 'app-support.html',
  accountDeletion: 'account-deletion.html',
  rules: 'firestore.rules',
  worker: 'worker.js',
  index: 'index.html',
  drive: 'drive/core/account.js',   // 開列車的紀錄由遊戲自己存，不在首頁的同步清單裡
};
const src = Object.fromEntries(Object.entries(FILES).map(([key, file]) => [key, readFileSync(path.join(ROOT, file), 'utf8')]));

// 這支吃 --root：下面的 [ROOT] 已經報了路徑，但路徑對不代表檔案是你以為的那份
// （沿用舊 worktree、或別的 session 正在改同一棵樹都照樣全綠）。逐檔 md5 才驗得到內容。
for (const [key, file] of Object.entries(FILES)) {
  console.log(`[G0] ${file} md5=${createHash('md5').update(src[key]).digest('hex')}`);
}

function stripComments(code) {
  let out = '', i = 0;
  while (i < code.length) {
    const c = code[i], n = code[i + 1];
    if (c === '/' && n === '/') { while (i < code.length && code[i] !== '\n') i++; continue; }
    if (c === '/' && n === '*') { i += 2; while (i < code.length && !(code[i] === '*' && code[i + 1] === '/')) i++; i += 2; continue; }
    if (c === '"' || c === "'" || c === '`') {
      const quote = c; out += c; i++;
      while (i < code.length) {
        out += code[i];
        if (code[i] === '\\') { i++; if (i < code.length) out += code[i]; i++; continue; }
        if (code[i] === quote) { i++; break; }
        i++;
      }
      continue;
    }
    out += c; i++;
  }
  return out;
}

function extractFunction(code, name) {
  const clean = stripComments(code);
  const start = clean.search(new RegExp(`\\b(?:async\\s+)?function\\s+${name}\\s*\\(`));
  if (start < 0) throw new Error(`找不到 function ${name}`);
  const open = clean.indexOf('{', start);
  let depth = 0, quote = '', escaped = false;
  for (let i = open; i < clean.length; i++) {
    const c = clean[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return clean.slice(start, i + 1);
  }
  throw new Error(`function ${name} 缺少結尾`);
}

function htmlText(html) {
  return html
    .replace(/<!--[^]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[^]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[^]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/[\s，。；：、（）「」『』—－]+/g, ' ').trim();
}

function sentenceWith(text, token) {
  const raw = htmlText(text);
  const at = raw.indexOf(token);
  if (at < 0) return '(未讀到)';
  return raw.slice(Math.max(0, at - 65), Math.min(raw.length, at + token.length + 105));
}

function paragraphWith(html, token) {
  const paragraphs = [...html.matchAll(/<p\b[^>]*>([^]*?)<\/p>/gi)].map(match => htmlText(match[1]));
  return paragraphs.find(paragraph => paragraph.includes(token)) || '';
}

function elementWith(html, token) {
  const elements = [...html.matchAll(/<(?:p|li)\b[^>]*>([^]*?)<\/(?:p|li)>/gi)].map(match => htmlText(match[1]));
  return elements.find(element => element.includes(token)) || '';
}

function extractAllow(code, operations) {
  const clean = stripComments(code);
  const escaped = operations.replace(/\s+/g, '\\s*').replace(',', ',\\s*');
  const match = clean.match(new RegExp(`allow\\s+${escaped}\\s*:\\s*if\\s*([^;]+);`));
  if (!match) throw new Error(`找不到 allow ${operations}`);
  return match[1].replace(/\s+/g, ' ').trim();
}

function quotedValues(text) {
  return [...text.matchAll(/['"]([^'"]+)['"]/g)].map(match => match[1]);
}

function unique(values) { return [...new Set(values)]; }
function sameSet(a, b) { return a.length === b.length && a.every(value => b.includes(value)); }
function callsNamed(code, pattern) {
  return unique([...code.matchAll(/\b([A-Za-z_$][\w$]*)\s*\(/g)].map(match => match[1]).filter(name => pattern.test(name)));
}
function compact(value) { return String(value).replace(/\s+/g, ' ').trim(); }

const indexKindsMatch = stripComments(src.index).match(/const\s+USER_DATA_COLLECTIONS\s*=\s*\[([^\]]+)\]/);
if (!indexKindsMatch) throw new Error('找不到 USER_DATA_COLLECTIONS');
const indexCode = stripComments(src.index);
const indexKinds = [...quotedValues(indexKindsMatch[1]),
  ...quotedValues((indexCode.match(/const\s+CHECKIN_SYNC_KINDS\s*=\s*\[([^\]]+)\]/) || [])[1] || ''),
  ...((indexCode.match(/const\s+OWN_SYNC_KIND\s*=\s*'([^']+)'/) || []).slice(1)),
  ...((indexCode.match(/const\s+OWN_YARD_KIND\s*=\s*'([^']+)'/) || []).slice(1)),
  ...[...stripComments(src.drive).matchAll(/\bkind:\s*'([^']+)'/g)].map((m) => m[1])];
const readDeleteRule = extractAllow(src.rules, 'read, delete');
const createUpdateRule = extractAllow(src.rules, 'create, update');
const readDeleteKinds = quotedValues((readDeleteRule.match(/kind\s+in\s*\[([^\]]+)\]/) || [])[1] || '');
const createUpdateKinds = quotedValues((createUpdateRule.match(/kind\s+in\s*\[([^\]]+)\]/) || [])[1] || '');
const activeRule = extractFunction(src.rules, 'hasActiveEntitlement');
const syncFunction = extractFunction(src.index, 'accountSyncNow');
const deleteFunction = extractFunction(src.index, 'accountDelete');
const entitlementDocumentFunction = extractFunction(src.worker, 'plusEntitlementDocument');
const writeEntitlementFunction = extractFunction(src.worker, 'writePlusEntitlement');
const plusStatusFunction = extractFunction(src.worker, 'plusStatus');
const webhookFunction = extractFunction(src.worker, 'revenueCatWebhook');
// 批二-C：刪帳號一併刪除資格文件（entitlements/{uid}）。
const deleteAccountDataFunction = extractFunction(src.worker, 'deleteAccountData');
const deletePlusEntitlementFunction = extractFunction(src.worker, 'deletePlusEntitlement');

const docs = {
  terms: htmlText(src.terms), privacy: htmlText(src.privacy), support: htmlText(src.support),
  accountDeletion: htmlText(src.accountDeletion),
};
const privacySyncList = htmlText((src.privacy.match(/<p>通行證有效且登入後[^]*?<\/ul>/) || [])[0] || '');
const scopes = {
  termsAccount: paragraphWith(src.terms, '跨裝置同步屬軌島通行證功能'),
  termsTakeout: paragraphWith(src.terms, '你應只匯入自己有權使用'),
  privacyAccount: paragraphWith(src.privacy, '軌島使用這些資料建立帳號'),
  privacySyncList,
  privacyTakeout: paragraphWith(src.privacy, 'Google Takeout ZIP'),
  privacyInactive: paragraphWith(src.privacy, '沒有有效通行證資格時'),
  privacyRetention: elementWith(src.privacy, '曾在資格有效期間同步'),
  supportLead: paragraphWith(src.support, '帳號用於在通行證有效期間'),
  supportTakeout: paragraphWith(src.support, '原始檔案只在裝置內解析'),
  supportInactive: paragraphWith(src.support, '沒有有效通行證資格時'),
  // 批二-D(M-2):取消訂閱那段——揭露「至少用到當期結束、技術性緩衝最多再晚一天」。
  termsCancel: paragraphWith(src.terms, '月票與年票都會在到期前依商店規則自動續訂扣款'),
};
// 批二-D(I-5):未登入畫面對「訪客資料會不會併入帳號」的說明,只會在 accountRender() 那個分支
// 出現一次(用「登入後會同步」當錨點,已排除掉本檔自己的程式碼註解——見下方 stripComments)。
const guestMergeIntroMatch = stripComments(src.index).match(/t\('(登入後會同步[^']*)'\)/);
if (!guestMergeIntroMatch) throw new Error('找不到未登入畫面的 account-intro 文案(I-5)');
const guestMergeIntro = htmlText(guestMergeIntroMatch[1]);
const docConcepts = {
  最愛地點: /最愛地點/,
  最愛列車: /最愛列車/,
  最愛車站: /最愛車站/,
  完乘紀錄: /完乘(?:紀錄|日期)/,
};
const docLabels = Object.keys(docConcepts);

const assertions = [];
function check(id, side, title, run) { assertions.push({ id, side, title, run }); }

check('D1-SYNC-CATEGORIES', '文案', '三份文件都逐項說明同一組同步資料', () => {
  const found = Object.fromEntries(Object.entries({ terms: scopes.termsAccount, privacy: scopes.privacySyncList, support: scopes.supportInactive }).map(([name, text]) => [name, docLabels.filter(label => docConcepts[label].test(text))]));
  return {
    pass: Object.values(found).every(labels => sameSet(labels, docLabels)),
    detail: Object.entries(found).map(([name, labels]) => `${name}=[${labels.join('、') || '無'}]`).join('；'),
  };
});

check('D2-ACTIVE-LOGIN', '文案', '三份文件都把有效資格與登入寫成雲端同步條件', () => {
  const claims = {
    termsAccount: scopes.termsAccount,
    termsTakeout: scopes.termsTakeout,
    privacyAccount: scopes.privacyAccount,
    privacySyncList: scopes.privacySyncList,
    privacyTakeout: scopes.privacyTakeout,
    supportLead: scopes.supportLead,
    supportTakeout: scopes.supportTakeout,
  };
  const found = Object.fromEntries(Object.entries(claims).map(([name, text]) => {
    const effective = /(?:通行證|資格)有效(?:期間)?/.test(text);
    const login = /登入|帳號用於/.test(text);
    const at = text.indexOf('有效');
    const read = at >= 0 ? text.slice(Math.max(0, at - 38), at + 62) : text.slice(0, 100);
    return [name, { effective, login, read: read || '未讀到' }];
  }));
  const pass = Object.values(found).every(value => value.effective && value.login);
  return { pass, detail: Object.entries(found).map(([name, value]) => `${name}={有效:${value.effective},登入:${value.login},讀到:${value.read}}`).join('；') };
});

check('D3-INACTIVE-LOCAL', '文案', '三份文件都交代無有效資格時新變更留在裝置且不寫雲端', () => {
  const found = Object.fromEntries(Object.entries({ terms: scopes.termsAccount, privacy: scopes.privacyInactive, support: scopes.supportInactive }).map(([name, text]) => {
    const noActive = /沒有有效.{0,12}(?:訂閱|資格)/.test(text);
    const local = /(?:新變更.{0,40}(?:留在|保存在).{0,20}(?:裝置|本機)|(?:裝置|本機).{0,30}新增或修改.{0,55}(?:留在|保存在).{0,20}(?:裝置|本機))/.test(text);
    const noCloudWrite = /(?:只有在.{0,35}有效.{0,55}新變更.{0,30}才會寫入雲端|新變更.{0,35}不會寫入雲端|新增或修改.{0,80}不會寫入雲端)/.test(text);
    return [name, { noActive, local, noCloudWrite }];
  }));
  const pass = Object.values(found).every(value => value.noActive && value.local && value.noCloudWrite);
  return { pass, detail: Object.entries(found).map(([name, value]) => `${name}={無有效:${value.noActive},本機:${value.local},不寫雲端:${value.noCloudWrite}}`).join('；') };
});

check('D4-LAPSED-RETENTION', '文案', '三份文件都交代資格失效不會自動刪除既有雲端副本', () => {
  const found = Object.fromEntries(Object.entries({ terms: scopes.termsAccount, privacyContent: scopes.privacyInactive, privacyRetention: scopes.privacyRetention, support: scopes.supportInactive }).map(([name, plain]) => {
    const trigger = /資格失效/.test(plain) || (/(?:停止訂閱|失去通行證資格)/.test(plain) && /到期/.test(plain) && /退款/.test(plain));
    const retention = /(?:雲端副本.{0,25}不會.{0,10}自動刪除|雲端副本.{0,80}不會.{0,45}自動刪除|不會.{0,10}自動刪除.{0,15}雲端副本)/.test(plain);
    const untilDelete = /雲端副本.{0,150}刪除.{0,12}(?:軌島)?帳號/.test(plain);
    const at = plain.indexOf('自動刪除');
    const claim = at >= 0 ? plain.slice(Math.max(0, at - 72), at + 72) : plain.slice(0, 144) || '未讀到';
    return [name, { trigger, retention, untilDelete, claim }];
  }));
  const pass = Object.values(found).every(value => value.trigger && value.retention && value.untilDelete);
  return { pass, detail: Object.entries(found).map(([name, value]) => `${name}={失效情境:${value.trigger},不自刪:${value.retention},留至刪帳:${value.untilDelete},讀到:${value.claim}}`).join('；') };
});

check('D5-OWNER-ACCESS', '文案', '隱私政策區分本人讀刪與有效資格寫入', () => {
  const privacy = docs.privacy;
  const ownerReadDelete = /只允許本人讀取或刪除自己的資料/.test(privacy);
  const activeWrite = /新增或更新雲端資料.{0,20}(?:需要|需).{0,12}有效.{0,8}通行證資格/.test(privacy);
  return { pass: ownerReadDelete && activeWrite, detail: `本人讀刪=${ownerReadDelete}；有效資格寫入=${activeWrite}；讀到=${sentenceWith(src.privacy, '存取控制')}` };
});

check('D6-ACCOUNT-DELETION', '文案', '三份文件都提供刪除帳號與同步資料的說明', () => {
  const found = {
    terms: /刪除後.{0,12}無法復原.{0,12}同步資料/.test(docs.terms),
    privacy: /刪除帳號會刪除.{0,45}(?:四類同步資料|同步資料)/.test(docs.privacy),
    support: /刪除帳號與同步資料/.test(docs.support) && /無論通行證資格是否仍有效/.test(docs.support),
  };
  return { pass: Object.values(found).every(Boolean), detail: Object.entries(found).map(([name, value]) => `${name}=${value}`).join('；') };
});

// 批二-C（2026-08-04 整合稽核 Important 4）：刪帳號會刪掉資格文件（entitlements/{uid}），
// 且要準確揭露刪除帳號不會取消訂閱本身——訂閱在 Apple／RevenueCat 那邊，軌島刪不掉也不該假裝
// 刪得掉。三份文件裡至少要有一份把「刪帳號會刪什麼」講到資格紀錄；「訂閱不會被取消」這句則要求
// terms／privacy／account-deletion 三處一致（terms.html 原本就有這句，這裡連它一起釘住，
// 避免日後改 terms.html 時只顧著改新兩處、把原本就對的那句改壞而沒人發現）。
check('D7-ENTITLEMENT-DELETION', '文案', '刪除帳號涵蓋通行證資格紀錄，並準確揭露訂閱不會因此被取消', () => {
  const ENTITLEMENT = /通行證資格紀錄/;
  const NO_CANCEL = /刪除軌島帳號不會自動取消進行中的訂閱/;
  const CANCEL_WHERE = /(?:App Store 或 Google Play\s*|該商店)的訂閱設定取消訂閱/;
  const found = {
    privacyDeletionListMentionsEntitlement: ENTITLEMENT.test(elementWith(src.privacy, '刪除帳號會刪除')),
    accountDeletionListMentionsEntitlement: ENTITLEMENT.test(docs.accountDeletion),
    privacyStatesNoCancel: NO_CANCEL.test(docs.privacy) && CANCEL_WHERE.test(docs.privacy),
    accountDeletionStatesNoCancel: NO_CANCEL.test(docs.accountDeletion) && CANCEL_WHERE.test(docs.accountDeletion),
    termsStatesNoCancel: NO_CANCEL.test(docs.terms) && CANCEL_WHERE.test(docs.terms),
  };
  return {
    pass: Object.values(found).every(Boolean),
    detail: Object.entries(found).map(([key, value]) => `${key}=${value}`).join('；'),
  };
});

// 批二-D（整合稽核 I-5）：未登入畫面原本無條件承諾「目前裝置上的訪客資料會在首次登入時合併進
// 帳號」。實際上 userDataMigrateAccountPartition() 只在「這台裝置沒登入過其他帳號，或上一個
// 登入的正是這個帳號」時才繼承匿名資料；上一個驗證過身分的是別的帳號時，新登入拿到空白分區，
// 訪客資料不會併入——但資料沒有遺失，仍留在共用的匿名 key 裡（稽核實跑：anonymousStillStored
// 裡還有那筆）。這條只驗文案本身有沒有把兩種情況都講清楚、且不再是無條件句；行為本身（那條
// 「登出→訪客新增→換一個 uid 登入」的真實路徑）驗到 verify_account_sync_race.mjs 的 R18——
// 那邊已經有 Playwright 起真實頁面、真實呼叫 accountEndSession()/userDataRead() 的既有機制
// （R4/R5/R6 珠玉在前），比在這支純靜態分析的檔案裡另外土法接一套瀏覽器更省風險。
check('D8-GUEST-MERGE-CLAIM', '文案', '未登入畫面對「訪客資料會不會併入帳號」依「這台裝置還記不記得別的帳號」分兩種情況說明（不是用登入史，那在刪帳號路徑上不成立），不再無條件承諾，且交代不併入時資料還在裝置上', () => {
  // 措辭鎖「記著/沒記著別的帳號」而不是「先前登入過」:刪除帳號會清掉 ACCOUNT_LAST_UID_KEY
  // (R12f 在驗那之後的匿名收藏會被帶進新帳號),那時「先前登入過別的帳號」為真但資料確實會併入
  // ⇒ 用登入史描述會是一句不實陳述。真正決定行為的是「這台裝置現在還記不記得別的帳號」。
  const condMerge = /若這台裝置沒有記著別的帳號/.test(guestMergeIntro) && /併入帳號/.test(guestMergeIntro);
  const condNoMerge = /若這台裝置還記著上一個登入的別的帳號/.test(guestMergeIntro) && /不會自動併入/.test(guestMergeIntro);
  // 「先前登入過」這個措辭本身要擋住:它在刪帳號路徑上不成立,將來有人改回去就要紅。
  const noLoginHistoryFraming = !/先前登入過別的帳號|沒登入過其他帳號/.test(guestMergeIntro);
  const dataRetained = /不會遺失/.test(guestMergeIntro);
  // 舊版突變基準：整句話沒有任何前提子句，直接斷言「會」。改回這句話，本斷言必須紅。
  const oldUnconditional = /目前裝置上的訪客資料會在首次登入時合併進帳號/.test(guestMergeIntro);
  return {
    pass: condMerge && condNoMerge && dataRetained && !oldUnconditional && noLoginHistoryFraming,
    detail: `會併情境=${condMerge}；不併情境=${condNoMerge}；不遺失=${dataRetained}；殘留舊無條件句=${oldUnconditional}；未用「登入史」措辭=${noLoginHistoryFraming}；讀到=${guestMergeIntro}`,
  };
});

// 批二-D（整合稽核 M-2）：terms.html 原本寫「取消後 Plus 功能會持續使用到當期已付費的週期結束
// 為止」，但 worker.js 的 activeUntilMs 一律是「訂閱到期毫秒＋24 小時寬限」，firestore.rules
// 把整段都視為可寫——條款講的是精確終點，規則實際放行的時間比那個終點晚。這一輪
// 只做文案止血，不改 worker.js／firestore.rules；24 小時寬限本身是刻意的營運緩衝（見
// worker.js PLUS_ENTITLEMENT_GRACE_MS 上方說明：吸收 webhook 漏送與時鐘偏移，退款／撤銷仍會
// 立即寫 inactive，不等寬限）。文案改成「至少用到當期結束、技術性因素最多再晚一天，且不是
// 可主張的權利」——floor＋有界上限＋免責聲明三件事都要到齊，才不會又製造出新的無條件承諾
// （反過來寫成「保證多用一天」一樣是說謊）。
check('D9-GRACE-DISCLOSED', '文案', '取消訂閱條款把「使用到當期結束」講成保底而非精確終點，揭露技術緩衝的存在與上限，且不把緩衝講成使用者可主張的權利', () => {
  const floor = /至少可使用到當期已付費的週期結束/.test(scopes.termsCancel);
  const boundedExtra = /最多一天/.test(scopes.termsCancel) && /(?:技術限制|系統資格確認)/.test(scopes.termsCancel);
  const notARight = /不是延長使用權益/.test(scopes.termsCancel) && /不能另行主張/.test(scopes.termsCancel);
  // 舊版突變基準：只有精確終點「為止」，沒有任何緩衝揭露。
  const oldHardCutoffOnly = /持續使用到當期已付費的週期結束為止/.test(scopes.termsCancel);
  return {
    pass: floor && boundedExtra && notARight && !oldHardCutoffOnly,
    detail: `保底措辭=${floor}；揭露上限=${boundedExtra}；非可主張的權利=${notARight}；殘留舊精確終點句=${oldHardCutoffOnly}；讀到=${scopes.termsCancel}`,
  };
});

// M-2 的行為側驗證：🔴 稽核明講「判準應用產品定義而不是直接把實作的 24h 當期待值」，
// 不能 import PLUS_ENTITLEMENT_GRACE_MS 再斷言它等於自己（零資訊）。這裡改成兩個獨立來源
// 互相印證：disclosedCeilingMs 純粹從 terms.html 的白話文字解析（不讀 worker.js 任何一個字，
// 「最多一天」這個字面上限由這支測試自己定義／解析，代表產品願意公開承諾的上限）；actualGraceMs
// 不讀常數本身，而是像 B6 一樣把 worker.js 當模組載入，餵一筆有明確 ends_at 的合成訂閱給真正的
// plusEntitlementDocument()，量它實際吐出的 activeUntilMs 比 ends_at 晚多少——不管這個寬限
// 日後是常數、查表還是別的算法，量到的都是「真正放行到多晚」，不是它宣告了什麼名字的常數。
// 斷言的是「文案揭露的上限 ⊇ 實際放行的行為」，兩個數字現在剛好都對到 24 小時只是巧合；
// 只要行為那側漂移到超過文案揭露的上限（不論用什麼方式漂移），這條就會紅。
check('B8-GRACE-CEILING-COVERS-BEHAVIOR', '行為', 'M-2:terms.html 揭露的技術緩衝上限，真的涵蓋 worker.js 實際會放行的寬限（不是拿實作常數比對自己）', async () => {
  const workerModule = await import(pathToFileURL(path.join(ROOT, FILES.worker)).href);
  const makeDoc = workerModule._plus && workerModule._plus.plusEntitlementDocument;
  if (typeof makeDoc !== 'function') return { pass: false, detail: '未讀到 _plus.plusEntitlementDocument 導出' };
  const nowMs = Date.now();
  const knownEndMs = nowMs + 3600_000; // 訂閱本身還沒到期,只是要給一個「已知、可解析」的到期時間
  const doc = makeDoc({
    items: [{ gives_access: true, environment: 'production', ends_at: knownEndMs, entitlements: { items: [{ lookup_key: 'plus' }] } }],
  }, 'plus', 'verify', nowMs);
  const actualGraceMs = doc.activeUntilMs - knownEndMs;

  const dayWords = { 一: 1, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7 };
  function parseCeilingMs(text) {
    let m = text.match(/最多(一|兩|二|三|四|五|六|七|\d+)天/);
    if (m) return (dayWords[m[1]] ?? Number(m[1])) * 24 * 3600_000;
    m = text.match(/最多(一|兩|二|三|四|五|六|七|\d+)小時/);
    if (m) return (dayWords[m[1]] ?? Number(m[1])) * 3600_000;
    return NaN;
  }
  const disclosedCeilingMs = parseCeilingMs(scopes.termsCancel);

  const sane = Number.isFinite(disclosedCeilingMs) && disclosedCeilingMs > 0 && disclosedCeilingMs <= 7 * 24 * 3600_000;
  const behaviorWithinDisclosed = Number.isFinite(actualGraceMs) && actualGraceMs > 0 && actualGraceMs <= disclosedCeilingMs;
  return {
    pass: sane && behaviorWithinDisclosed,
    detail: `文案揭露上限=${disclosedCeilingMs}ms(合理範圍內=${sane})；實際放行寬限(行為量出)=${actualGraceMs}ms；上限涵蓋實際行為=${behaviorWithinDisclosed}`,
  };
});

check('B1-SYNC-KINDS', '行為', '前端同步集合與規則允許集合一致', () => ({
  pass: sameSet(indexKinds, readDeleteKinds) && sameSet(indexKinds, createUpdateKinds),
  detail: `前端存的種類=[${indexKinds.join(',')}]; read/delete.kind=[${readDeleteKinds.join(',')}]; create/update.kind=[${createUpdateKinds.join(',')}]`,
}));

check('B2-WRITE-ENTITLEMENT', '行為', '雲端新增與更新要求本人、有效資格及未過期', () => {
  const hasOwner = /\bowns\s*\(\s*uid\s*\)/.test(createUpdateRule);
  const callsGate = /\bhasActiveEntitlement\s*\(\s*uid\s*\)/.test(createUpdateRule);
  const exists = /entitlement\s*!=\s*null/.test(activeRule);
  const active = /\.data\.active\s*==\s*true/.test(activeRule);
  // 🔴 2026-08-04:這一行原本要求 `activeUntilMs == 0` 這一支**存在**,而本條宣稱的是「未過期」
  // ——`== 0` 的語意正好是「永不失效」,等於這條斷言在驗自己宣稱的反面,還順便把那個洞釘住
  // (規則那邊的 E4 也是同一個誤讀)。ends_at 為 null 逐字只代表「無限期暫停」,不是終身標記;
  // 規則已拿掉那一支,這裡改成要求它**不存在**,這條斷言才真的在守自己的標題。
  const noLifetimeEscape = !/activeUntilMs\s*==\s*0/.test(activeRule);
  const unexpired = noLifetimeEscape && /activeUntilMs\s*>\s*request\.time\.toMillis\(\)/.test(activeRule);
  return { pass: hasOwner && callsGate && exists && active && unexpired, detail: `create/update.owns=${hasOwner}；create/update.hasActiveEntitlement=${callsGate}；無「==0 永不失效」逃生口=${noLifetimeEscape}；gate=${compact(activeRule.match(/return[^;]+;/s)?.[0] || '未讀到')}` };
});

check('B3-READ-DELETE-NO-PLUS', '行為', '本人讀取與刪除不套用 Plus 資格條件', () => {
  const collect = expression => [...expression.matchAll(/\bhasActiveEntitlement\s*\(/g)].map(match => match.index);
  const readRefs = collect(readDeleteRule), writeRefs = collect(createUpdateRule);
  return { pass: readRefs.length === 0 && writeRefs.length > 0 && /\bowns\s*\(\s*uid\s*\)/.test(readDeleteRule), detail: `同一收集器 read/delete.hasActiveEntitlement=[${readRefs.join(',') || '無'}]；create/update.hasActiveEntitlement=[${writeRefs.join(',') || '無'}]；read/delete=${readDeleteRule}` };
});

check('B4-FRONTEND-SYNC-GATE', '行為', '前端非登出同步路徑在無有效資格時先停止', () => {
  const gate = syncFunction.match(/if\s*\([^\n{};]*!plusIsActive\(\)[^\n{};]*\)\s*return\s+false\s*;/)?.[0] || '';
  const manualCall = stripComments(src.index).match(/accountSyncNow\s*\(\s*['"]manual['"]\s*\)/)?.[0] || '';
  return { pass: !!gate && !!manualCall, detail: `accountSyncNow 閘門=${compact(gate) || '未讀到'}；手動同步呼叫=${manualCall || '未讀到'}；未對登出成功、重試或清本機結果下斷言` };
});

check('B5-ACCOUNT-DELETE', '行為', '刪帳號逐份刪除同步資料且不要求 Plus', () => {
  const deleteDocAt = deleteFunction.indexOf('deleteDoc(');
  const deleteUserAt = deleteFunction.indexOf('deleteUser(');
  const clearLocalAt = deleteFunction.indexOf('accountClearLocal(');
  const plusCollector = code => [...code.matchAll(/\bplusIsActive\s*\(/g)].map(match => match.index);
  const deletePlusRefs = plusCollector(deleteFunction), syncPlusRefs = plusCollector(syncFunction);
  const iteratesKinds = /for\s*\(\s*const\s+kind\s+of\s+USER_DATA_COLLECTIONS\s*\)/.test(deleteFunction);
  const ordered = deleteDocAt >= 0 && deleteDocAt < deleteUserAt && deleteUserAt < clearLocalAt;
  return { pass: iteratesKinds && ordered && deletePlusRefs.length === 0 && syncPlusRefs.length > 0, detail: `集合迭代=${iteratesKinds}；順序 deleteDoc@${deleteDocAt}<deleteUser@${deleteUserAt}<accountClearLocal@${clearLocalAt}=${ordered}；同一收集器 accountDelete.plusIsActive=[${deletePlusRefs.join(',') || '無'}]／accountSyncNow.plusIsActive=[${syncPlusRefs.join(',') || '無'}]` };
});

check('B6-LAPSED-CLOUD-RETENTION', '行為', '資格失效寫成 inactive，資格更新流程不刪同步資料', async () => {
  // 從 ROOT 的實體檔案載入,不要把原始碼包成 data: URL——data: 模組沒有目錄,worker.js 裡
  // 任何相對 import(北捷看板帳本那支)都會 "Failed to resolve module specifier" 而整條斷言掛掉。
  // 2026-08-04 併 origin/main 時實際踩到:兩條分支各自都綠,合起來才顯形。
  const workerModule = await import(pathToFileURL(path.join(ROOT, FILES.worker)).href);
  const makeDoc = workerModule._plus && workerModule._plus.plusEntitlementDocument;
  if (typeof makeDoc !== 'function') return { pass: false, detail: '未讀到 _plus.plusEntitlementDocument 導出' };
  const inactive = makeDoc({ items: [] }, 'plus', 'verify');
  const active = makeDoc({ items: [{ gives_access: true, environment: 'production', entitlements: { items: [{ lookup_key: 'plus' }] } }] }, 'plus', 'verify');
  const qualificationFlow = [plusStatusFunction, webhookFunction, writeEntitlementFunction].join('\n');
  const destructiveCollector = code => callsNamed(code.slice(code.indexOf('{') + 1), /(?:delete|remove|purge)/i);
  const qualificationDeletes = destructiveCollector(qualificationFlow);
  const accountDeletes = destructiveCollector(deleteFunction);
  const statusWrites = /\bwritePlusEntitlement\s*\(/.test(plusStatusFunction);
  const webhookWrites = /\bwritePlusEntitlement\s*\(/.test(webhookFunction);
  const entitlementPath = /PLUS_ENTITLEMENT_COLLECTION/.test(writeEntitlementFunction)
    && /documents\/\$\{collection\}\/\$\{documentId\}/.test(writeEntitlementFunction)
    && /'entitlements'/.test(src.worker) && /'sandboxEntitlements'/.test(src.worker);
  return {
    pass: inactive.active === false && active.active === true && statusWrites && webhookWrites && entitlementPath && qualificationDeletes.length === 0 && accountDeletes.length > 0,
    detail: `空資格→active=${inactive.active}；有效正向對照→active=${active.active}；plus-status 寫資格=${statusWrites}；webhook 寫資格=${webhookWrites}；寫入路徑=entitlements:${entitlementPath}；同一破壞呼叫收集器 資格更新=[${qualificationDeletes.join(',') || '無'}]／accountDelete=[${accountDeletes.join(',') || '無'}]`,
  };
});

check('B7-ACCOUNT-DELETE-ENTITLEMENT', '行為', '刪帳號流程真的呼叫刪除資格文件，404 視為成功、其他失敗會讓整支回錯（撐住 D7 的文案承諾）', () => {
  const callsDelete = /\bdeletePlusEntitlement\s*\(/.test(deleteAccountDataFunction);
  const deletesEntitlementPath = /PLUS_ENTITLEMENT_COLLECTION/.test(deletePlusEntitlementFunction)
    && /documents\/\$\{collection\}\/\$\{documentId\}/.test(deletePlusEntitlementFunction)
    && /RC_ENV_PRODUCTION/.test(deleteAccountDataFunction) && /RC_ENV_SANDBOX/.test(deleteAccountDataFunction);
  const usesDeleteMethod = /method:\s*'DELETE'/.test(deletePlusEntitlementFunction);
  const idempotent404 = /response\.status\s*===\s*404/.test(deletePlusEntitlementFunction) && /response\.ok/.test(deletePlusEntitlementFunction);
  const failureSurfaced = /entitlement deletion failed/.test(deleteAccountDataFunction);
  return {
    pass: callsDelete && deletesEntitlementPath && usesDeleteMethod && idempotent404 && failureSurfaced,
    detail: `呼叫=${callsDelete}；路徑=${deletesEntitlementPath}；DELETE 方法=${usesDeleteMethod}；404 冪等=${idempotent404}；失敗會回錯=${failureSurfaced}`,
  };
});

// 終身（一次性購買）資格不靠放寬 rules：firestore.rules 的寫入閘門仍是「active 且 activeUntilMs
// 晚於現在」、沒有 ==0 的不設限分支（B2 驗規則那半邊）；這條驗行為那半邊——worker.js 對終身寫出的
// 文件在這個閘門下現在放行、沒人重查就會在有限時間內失效、重查會再延長、退款就不放行。
// 輸入用 fixtures/revenuecat-lifetime-20261001/ 的 sandbox 實測購買原文，判斷哪幾筆算終身時呼叫真正的
// purchaseMatchesPlusLifetime()，不在這裡另寫一份篩選。閘門本身照規則字面在這裡求值（兩個子句都先
// 從規則原文確認存在），不讀 worker.js 的任何常數。
check('B9-LIFETIME-RULES-BOUNDED', '行為', '終身資格文件在現行 rules 閘門下：現在放行、不重查會在一週內失效、重查會延長、退款不放行（rules 不必為終身放寬）', async () => {
  const gateActive = /\.data\.active\s*==\s*true/.test(activeRule);
  const gateUnexpired = /activeUntilMs\s*>\s*request\.time\.toMillis\(\)/.test(activeRule) && !/activeUntilMs\s*==\s*0/.test(activeRule);
  const rulesAllow = (doc, atMs) => doc.active === true && doc.activeUntilMs > atMs;
  const workerModule = await import(pathToFileURL(path.join(ROOT, FILES.worker)).href);
  const plus = workerModule._plus || {};
  const makeDoc = plus.plusEntitlementDocument, matches = plus.purchaseMatchesPlusLifetime;
  if (typeof makeDoc !== 'function' || typeof matches !== 'function')
    return { pass: false, detail: '未讀到 _plus.plusEntitlementDocument／purchaseMatchesPlusLifetime 導出' };
  const fixture = rel => JSON.parse(readFileSync(path.join(ROOT, 'fixtures/revenuecat-lifetime-20261001', rel), 'utf8')).body;
  const owned = fixture('rest/active/t2sbx_android_user1__purchases_sandbox.json').items;
  const refunded = fixture('rest/refunded/t2sbx_android_user1__purchases_sandbox.json').items;
  const allowlist = new Set(owned.map(item => item.product_id));
  const lifetimeOf = items => ({ items: items.filter(item => matches(item, 'plus', allowlist, 'sandbox')) });
  const DAY = 24 * 3600_000;
  const t0 = Date.now();
  const doc0 = makeDoc({ items: [] }, 'plus', 'verify', t0, 'sandbox', lifetimeOf(owned));
  const allowNow = rulesAllow(doc0, t0 + 1000);
  const expiresWithinWeek = !rulesAllow(doc0, t0 + 7 * DAY + 1000);
  const docRefreshed = makeDoc({ items: [] }, 'plus', 'verify', t0 + 6 * DAY, 'sandbox', lifetimeOf(owned));
  const refreshExtends = rulesAllow(docRefreshed, t0 + 7 * DAY + 1000);
  const docRefunded = makeDoc({ items: [] }, 'plus', 'verify', t0, 'sandbox', lifetimeOf(refunded));
  const refundedDenied = !rulesAllow(docRefunded, t0 + 1000);
  return {
    pass: gateActive && gateUnexpired && allowNow && expiresWithinWeek && refreshExtends && refundedDenied,
    detail: `規則子句 active==true=${gateActive}、activeUntilMs>現在且無==0=${gateUnexpired}；終身文件現在放行=${allowNow}；不重查一週後不放行=${expiresWithinWeek}；第 6 天重查後第 7 天仍放行=${refreshExtends}；退款後不放行=${refundedDenied}；文件=${JSON.stringify(doc0)}`,
  };
});

const selected = ONLY ? assertions.filter(assertion => assertion.id === ONLY) : assertions;
if (ONLY && selected.length === 0) {
  console.error(`FAIL UNKNOWN — 找不到判準 ${ONLY}`);
  process.exit(1);
}

console.log(`[ROOT] ${ROOT}`);
console.log(`[FILES] ${Object.values(FILES).join(', ')}`);
const results = [];
for (const assertion of selected) {
  try {
    const result = await assertion.run();
    results.push({ ...assertion, ...result });
    console.log(`${result.pass ? 'PASS' : 'FAIL'} ${assertion.id} [${assertion.side}] ${assertion.title} — ${result.detail}`);
  } catch (error) {
    results.push({ ...assertion, pass: false, detail: String(error && error.message || error) });
    console.log(`FAIL ${assertion.id} [${assertion.side}] ${assertion.title} — 例外：${String(error && error.message || error)}`);
  }
}

const passed = results.filter(result => result.pass).length;
console.log(`[SUMMARY] ${passed}/${results.length} PASS`);
if (passed !== results.length) process.exit(1);
