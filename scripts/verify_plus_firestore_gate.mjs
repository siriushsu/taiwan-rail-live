// 驗「軌島 Plus」伺服器端資格文件寫入：service account JWT、OAuth token 快取、
// Firestore REST payload、自癒路徑與 RevenueCat webhook。全程只用 fetch 替身，不打外部服務。
//
// 用法：node scripts/verify_plus_firestore_gate.mjs
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openTestDb } from './d1_local.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORKER_PATH = path.join(ROOT, 'worker.js');
const md5 = (p) => createHash('md5').update(readFileSync(p)).digest('hex');
console.log(`[G0] ROOT=${ROOT}`);
console.log(`[G0] worker.js md5=${md5(WORKER_PATH)}`);

const workerModule = await import('../worker.js');
const worker = workerModule.default;
const {
  plusEntitlementDocument, firestoreEntitlementPayload,
  getFirestoreAccessToken, resetFirestoreAccessTokenCache,
  writePlusEntitlement, plusStatus,
} = workerModule._plus;
// 批二-C：刪帳號一併刪除資格文件。與上面的 _plus 分開導出（見 worker.js 該 export 旁的註解），
// 這裡單獨解構，不去動 _plus 那個物件字面量本身。
const { deleteAccountData } = workerModule._accountDelete;

let fails = 0;
// 突變證明仍會跑完整支腳本，只把 PASS 行收起來，保留真實 exit code 與 FAIL 行；不用管道截輸出。
const QUIET = process.env.VERIFY_MUTATION_QUIET === '1';
const SECTIONS = [
  '1 JWT header／claims／RS256',
  '2 OAuth token 快取與過期',
  '3 Firestore 資格文件契約',
  '4 webhook Authorization 與接線',
  '5 sandbox／production 分流',
  '6 plus-status 寫入失敗隔離',
  '7 webhook 速率限制',
  '8 分頁累積與 origin 白名單',
  '9 TRANSFER 事件的雙主體處理',
  '10 查詢不完整／不合規時不得寫文件',
  '11 刪帳號一併刪除資格文件',
  '12 終身資格文件（滾動窗）與購買／退款 webhook',
  '13 原生 App 同步冷卻（plus-status 按 uid）',
  '14 舊版原生 App 停止同步（X-Rail-Sync-Version）',
];
const seen = new Map();
let SECTION = '(未分段)';
const section = (name) => { SECTION = name; if (!QUIET) console.log(`\n===== ${name} =====`); };
const check = (ok, msg, detail = '') => {
  if (!ok) fails += 1;
  seen.set(SECTION, (seen.get(SECTION) || 0) + 1);
  if (!QUIET || !ok) console.log(`  ${ok ? 'PASS' : '❌FAIL'}  ${msg}${detail ? ` — ${detail}` : ''}`);
};

// 每次執行動態產生一次性測試金鑰；repo 裡沒有固定私鑰或 service account JSON。
const keyPair = await crypto.subtle.generateKey({
  name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048,
  publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256',
}, true, ['sign', 'verify']);
const privateDer = new Uint8Array(await crypto.subtle.exportKey('pkcs8', keyPair.privateKey));
const privateBase64 = Buffer.from(privateDer).toString('base64').match(/.{1,64}/g).join('\n');
const PRIVATE_PEM = `-----BEGIN PRIVATE KEY-----\n${privateBase64}\n-----END PRIVATE KEY-----`;

const AUTH_VALUE = 'Bearer fixture.authorization';
const UID = 'uid-fixture';
const END_MS = 1_800_000_000_000;
const NOW_MS = 1_700_000_000_000;
const baseSubscription = (over = {}) => ({
  id: 'sub_fixture', customer_id: UID, gives_access: true, status: 'active',
  environment: 'production', current_period_ends_at: END_MS, ends_at: END_MS,
  entitlements: { items: [{ lookup_key: 'plus' }] },
  ...over,
});

let calls = [];
let oauthAssertions = [];
let oauthCount = 0;
let oauthExpiresIn = 3600;
let rcBody = { items: [baseSubscription()] };
let rcPages = null;
// TRANSFER 有兩個主體，替身必須能對「不同 customer」回不同真相——否則測不出「轉出者寫
// inactive、轉入者寫 active」這件事，也測不出兩邊各自打對了自己的 endpoint。
let rcByCustomer = null;
// 第 12 段專用：/purchases 依「customer → environment」回應；沒設定的組合回合規空清單。
// /purchases 一律走這裡，不落到 /subscriptions 的替身形狀。
let rcPurchases = {};
// Firebase 替身回的 uid（第 12 段改成 sandbox 實測 fixture 的帳號，customer-scoped 守門要求兩者一致）。
let identityUid = UID;
let rcStatus = 200;
let firestoreStatus = 200;
let firestoreDoc = null;
let trafficPoints = [];
const realFetch = globalThis.fetch;

globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === 'string' ? input : input.url;
  const method = init.method || (typeof input !== 'string' && input.method) || 'GET';
  calls.push({ url, method, headers: new Headers(init.headers || {}), body: init.body });
  if (url === 'https://oauth2.googleapis.com/token') {
    const form = new URLSearchParams(init.body);
    oauthAssertions.push(form.get('assertion'));
    oauthCount += 1;
    return new Response(JSON.stringify({ access_token: `oauth-fixture-${oauthCount}`, expires_in: oauthExpiresIn }), { status: 200 });
  }
  if (url.includes('identitytoolkit.googleapis.com')) {
    return new Response(JSON.stringify({ users: [{ localId: identityUid }] }), { status: 200 });
  }
  if (url.includes('api.revenuecat.com')) {
    const purchasesPath = new URL(url).pathname.match(/\/customers\/([^/]+)\/purchases$/);
    if (purchasesPath) {
      const who = decodeURIComponent(purchasesPath[1]);
      const entry = (rcPurchases[who] || {})[new URL(url).searchParams.get('environment')]
        || { body: { object: 'list', items: [], next_page: null } };
      return new Response(JSON.stringify(entry.body), { status: entry.status || 200 });
    }
    if (rcByCustomer) {
      const matched = new URL(url).pathname.match(/\/customers\/([^/]+)\/subscriptions$/);
      const who = matched ? decodeURIComponent(matched[1]) : '';
      const entry = rcByCustomer[who] || { body: { items: [] } };
      return new Response(JSON.stringify(entry.body), { status: entry.status || 200 });
    }
    if (rcPages) {
      const n = calls.filter(call => call.url.includes('api.revenuecat.com')).length - 1;
      const page = rcPages[Math.min(n, rcPages.length - 1)];
      return new Response(JSON.stringify(page.body), { status: page.status || 200 });
    }
    return new Response(JSON.stringify(rcBody), { status: rcStatus });
  }
  if (url.includes('firestore.googleapis.com')) {
    // writePlusEntitlement 現在是「讀 → 帶 precondition 寫」：GET 回現存文件（firestoreDoc 為
    // null ⇒ 404＝文件不存在），PATCH 才吃 firestoreStatus。這支腳本驗的是既有性質，所以現存
    // 文件預設不存在（等同全新使用者）；CAS 的新舊比較與衝突重試由
    // scripts/verify_plus_entitlement_cas.mjs 用一顆會真的執行 precondition 的替身驗。
    if (method === 'GET') {
      return firestoreDoc
        ? new Response(JSON.stringify(firestoreDoc), { status: 200 })
        : new Response(JSON.stringify({ error: { code: 404, status: 'NOT_FOUND' } }), { status: 404 });
    }
    return new Response('{}', { status: firestoreStatus });
  }
  return new Response('{}', { status: 599 });
};

const limiter = (success = true, thrown = false) => ({
  calls: 0,
  async limit() {
    this.calls += 1;
    if (thrown) throw new Error('limiter unavailable');
    return { success };
  },
});

const ENV = (over = {}) => ({
  FIREBASE_WEB_API_KEY: 'fixture-web-key',
  REVENUECAT_PROJECT_ID: 'project-fixture',
  REVENUECAT_V2_SECRET_KEY: 'fixture-revenuecat-value',
  REVENUECAT_WEBHOOK_AUTH: AUTH_VALUE,
  FIRESTORE_PROJECT_ID: 'project-fixture',
  FIRESTORE_SERVICE_ACCOUNT_EMAIL: 'writer@example.invalid',
  FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY: PRIVATE_PEM,
  AUTH_LIMITER: limiter(true),
  TRAFFIC: { writeDataPoint(point) { trafficPoints.push(point); } },
  ASSETS: { fetch: async () => new Response('asset fallback', { status: 598 }) },
  ...over,
});

function resetIo({ resetToken = true } = {}) {
  calls = [];
  oauthAssertions = [];
  oauthCount = 0;
  oauthExpiresIn = 3600;
  rcBody = { items: [baseSubscription()] };
  rcPages = null;
  rcByCustomer = null;
  rcPurchases = {};
  identityUid = UID;
  rcStatus = 200;
  firestoreStatus = 200;
  firestoreDoc = null;
  trafficPoints = [];
  if (resetToken) resetFirestoreAccessTokenCache();
}

const callsTo = (fragment) => calls.filter(call => call.url.includes(fragment));
// 資格文件的寫入路徑現在會先 GET 再 PATCH（CAS），所以「寫了幾筆」必須只數 PATCH——用
// callsTo('firestore...') 會把那發讀取一起數進去。仍然斷言「零 Firestore 動作」的地方刻意保留
// callsTo()：那些情境連讀都不該發生，數全部比只數 PATCH 強。
const firestoreWrites = () => calls.filter(call => call.url.includes('firestore.googleapis.com') && call.method === 'PATCH');
// 批二-C：刪帳號一併刪除資格文件，用的是 DELETE，跟上面的 PATCH 寫入是不同方法、不同語意——
// 分開收集，不讓「刪了幾筆」與「寫了幾筆」混在同一個計數裡。
const firestoreDeletes = () => calls.filter(call => call.url.includes('firestore.googleapis.com') && call.method === 'DELETE');
const decodeJwtPart = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
const webhookRequest = (authorization, environment = 'PRODUCTION', method = 'POST') => {
  const headers = { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7' };
  if (authorization !== null) headers.Authorization = authorization;
  return new Request('https://railisland.tw/api/revenuecat-webhook', {
    method, headers,
    body: method === 'POST' ? JSON.stringify({ api_version: '1.0', event: {
      id: 'event-fixture', type: 'RENEWAL', app_user_id: UID, environment,
    } }) : undefined,
  });
};
const plusStatusRequest = (sandboxBuild = '') => new Request('https://railisland.tw/api/plus-status', {
  headers: {
    Authorization: `Bearer ${'x'.repeat(900)}`, 'cf-connecting-ip': '203.0.113.8',
    ...(sandboxBuild ? { 'X-Rail-Plus-Sandbox-Build': sandboxBuild } : {}),
  },
});
const deleteAccountRequest = (body = {}) => new Request('https://railisland.tw/api/account-delete', {
  method: 'POST',
  headers: { Authorization: `Bearer ${'x'.repeat(900)}`, 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.12' },
  body: JSON.stringify(body),
});
// 任意 event 形狀的 webhook 請求（TRANSFER 用）。webhookRequest() 那支永遠是單一 app_user_id
// 的 RENEWAL 形狀——判準盲點第 6 條指的就是「fixture 只有一種形狀」。
const webhookEventRequest = (event, authorization = AUTH_VALUE) => new Request('https://railisland.tw/api/revenuecat-webhook', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.7', Authorization: authorization },
  body: JSON.stringify({ api_version: '1.0', event }),
});

section(SECTIONS[0]);
{
  resetIo();
  const issuedAtMs = 1_730_000_000_123;
  const token = await getFirestoreAccessToken(ENV(), issuedAtMs);
  check(token === 'oauth-fixture-1', 'JWT assertion 可換到 OAuth access token（替身回應有被採用）', token);
  check(oauthAssertions.length === 1 && typeof oauthAssertions[0] === 'string',
    'OAuth 表單真的帶一顆 JWT assertion', `assertions=${oauthAssertions.length}`);
  const parts = (oauthAssertions[0] || '').split('.');
  const header = parts.length === 3 ? decodeJwtPart(parts[0]) : {};
  const claims = parts.length === 3 ? decodeJwtPart(parts[1]) : {};
  check(parts.length === 3 && JSON.stringify(header) === JSON.stringify({ alg: 'RS256', typ: 'JWT' }),
    'JWT header 精確宣告 alg=RS256、typ=JWT', JSON.stringify(header));
  const expectedIssuedAt = Math.floor(issuedAtMs / 1000);
  check(claims.iss === 'writer@example.invalid'
      && claims.scope === 'https://www.googleapis.com/auth/datastore'
      && claims.aud === 'https://oauth2.googleapis.com/token'
      && claims.iat === expectedIssuedAt && claims.exp === expectedIssuedAt + 3600,
    'JWT claims 含正確 iss／datastore scope／aud／一小時效期', JSON.stringify(claims));
  const signingInput = `${parts[0]}.${parts[1]}`;
  const signature = Buffer.from(parts[2] || '', 'base64url');
  const signatureOk = parts.length === 3 && await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5', keyPair.publicKey, signature, new TextEncoder().encode(signingInput)
  );
  check(signatureOk, 'JWT 簽章可由獨立 public key 以 RSASSA-PKCS1-v1_5＋SHA-256 驗過');
  const oauthCall = callsTo('oauth2.googleapis.com/token')[0];
  const form = oauthCall ? new URLSearchParams(oauthCall.body) : new URLSearchParams();
  check(oauthCall && oauthCall.method === 'POST'
      && form.get('grant_type') === 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    'OAuth token exchange 使用 JWT bearer grant', form.get('grant_type') || '無');
}

section(SECTIONS[1]);
{
  resetIo();
  const t0 = 1_730_000_000_000;
  const first = await getFirestoreAccessToken(ENV(), t0);
  const cached = await getFirestoreAccessToken(ENV(), t0 + 1_000);
  check(first === cached && oauthCount === 1,
    '過期前重用 isolate 記憶體 access token，不重打 OAuth', `${first}/${cached} oauth=${oauthCount}`);
  const renewed = await getFirestoreAccessToken(ENV(), t0 + 3_601_000);
  check(renewed !== first && oauthCount === 2,
    '正向對照：token 過期後會重新交換', `${first}/${renewed} oauth=${oauthCount}`);
}

section(SECTIONS[2]);
{
  const activeDoc = plusEntitlementDocument({ items: [baseSubscription()] }, 'plus', 'plus-status', NOW_MS);
  check(JSON.stringify(Object.keys(activeDoc).sort()) === JSON.stringify(['active', 'activeUntilMs', 'source', 'updatedAtMs']),
    '資格文件只有契約四欄', Object.keys(activeDoc).sort().join(','));
  check(activeDoc.active === true && activeDoc.activeUntilMs === END_MS + 86_400_000
      && activeDoc.updatedAtMs === NOW_MS && activeDoc.source === 'plus-status',
    '正式有效訂閱 ⇒ active=true、最新到期時刻加 24 小時寬限', JSON.stringify(activeDoc));
  const inactiveDoc = plusEntitlementDocument({ items: [baseSubscription({ gives_access: false })] }, 'plus', 'plus-status', NOW_MS);
  check(inactiveDoc.active === false && inactiveDoc.activeUntilMs === 0,
    '無存取權 ⇒ active=false、activeUntilMs=0', JSON.stringify(inactiveDoc));
  // 🔴 2026-08-04 敵意稽核 I-6：這條原本寫「正式有效但無到期日 ⇒ activeUntilMs=0（不設限）」，
  // 局部變數還叫 lifetimeDoc——那是**把被測物的假設直接抄成期待值**（判準盲點第 7 條），於是這盞
  // 綠燈反而把缺陷鎖住。RevenueCat 從來沒說 ends_at:null 代表終身：Developer API v2 的
  // Subscription schema 對 ends_at 的說明逐字是 "Can be null if the subscription is paused until
  // an indefinite date."——是「被無限期暫停」，不是 lifetime marker。
  // 期待值改成從外部錨點推，不從實作：
  //  (1) 官方 schema 不支持「null＝終身」⇒ 產出的 active 文件**不得**是不設限（0）。
  //  (2) 這筆訂閱 gives_access=true ⇒ 現在確實有存取權，文件仍須 active 且 activeUntilMs > NOW
  //      （否則等於把付了錢的人當場關掉）。
  //  (3) 「沒有依據的資格文件不該活過一週」是產品層級判斷，不是實作常數。門檻刻意取得比實作的
  //      寬限（24 小時）鬆很多：日後把寬限調成 48 小時，這條不該因此變紅；但只要有人把它改回
  //      0（不設限）或改成一年，這條一定紅。
  const UNBOUNDED = 0;
  const SANE_MAX_UNKNOWN_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
  const UNKNOWN_EXPIRY_SHAPES = [
    ['兩個到期欄位都是 null', { ends_at: null, current_period_ends_at: null }],
    ['兩個到期欄位都缺席', { ends_at: undefined, current_period_ends_at: undefined }],
    ['到期欄位是 ISO 字串（型別錯）', { ends_at: '2030-01-01T00:00:00Z', current_period_ends_at: '2030-01-01T00:00:00Z' }],
    ['到期欄位是 0', { ends_at: 0, current_period_ends_at: 0 }],
    ['到期欄位是負數', { ends_at: -1, current_period_ends_at: -1 }],
    ['到期欄位是 NaN／Infinity', { ends_at: NaN, current_period_ends_at: Infinity }],
  ];
  for (const [label, over] of UNKNOWN_EXPIRY_SHAPES) {
    const doc = plusEntitlementDocument({ items: [baseSubscription(over)] }, 'plus', 'plus-status', NOW_MS);
    check(doc.active === true && doc.activeUntilMs !== UNBOUNDED
        && doc.activeUntilMs > NOW_MS && doc.activeUntilMs <= NOW_MS + SANE_MAX_UNKNOWN_WINDOW_MS,
      `正式有效但${label} ⇒ 仍然 active，且 activeUntilMs 是明確有界的短期窗（不得是 0＝不設限：官方 schema 沒有「null＝終身」這回事）`,
      JSON.stringify(doc));
  }
  const mixedExpiryDoc = plusEntitlementDocument({ items: [
    baseSubscription(), baseSubscription({ id: 'sub_unknown_expiry', ends_at: null, current_period_ends_at: null }),
  ] }, 'plus', 'plus-status', NOW_MS);
  check(mixedExpiryDoc.active === true && mixedExpiryDoc.activeUntilMs !== UNBOUNDED && mixedExpiryDoc.activeUntilMs > NOW_MS,
    '多筆命中中只要有一筆解析不出到期日 ⇒ 整份文件仍然不得退化成不設限', JSON.stringify(mixedExpiryDoc));
  const emptyEntitlementsDoc = plusEntitlementDocument({ items: [baseSubscription({ entitlements: { items: [] } })] }, 'plus', 'plus-status', NOW_MS);
  check(emptyEntitlementsDoc.active === false && emptyEntitlementsDoc.activeUntilMs === 0,
    'entitlements 明確回空陣列 ⇒ 不算有資格（不能與欄位缺席的 fallback 混為一談）', JSON.stringify(emptyEntitlementsDoc));
  check(activeDoc.active === true,
    '正向對照：相同訂閱掛有正確 lookup_key ⇒ 算有資格', JSON.stringify(activeDoc));
  const restPayload = firestoreEntitlementPayload(activeDoc);
  check(restPayload.fields.active.booleanValue === true
      && restPayload.fields.activeUntilMs.integerValue === String(END_MS + 86_400_000)
      && restPayload.fields.updatedAtMs.integerValue === String(NOW_MS)
      && restPayload.fields.source.stringValue === 'plus-status',
    'Firestore REST 型別包裝保留 boolean／integer／string 契約', JSON.stringify(restPayload));

  resetIo();
  await writePlusEntitlement(UID, activeDoc, ENV(), NOW_MS);
  const writes = firestoreWrites();
  const written = writes[0] ? JSON.parse(writes[0].body) : {};
  const writePath = writes[0] ? new URL(writes[0].url).pathname : '';
  check(writes.length === 1 && writes[0].method === 'PATCH'
      && writePath.endsWith(`/documents/entitlements/${UID}`),
    '實際寫入 entitlements/{uid}，使用 Firestore REST PATCH', writes.map(c => `${c.method} ${c.url}`).join(' | '));
  check(writes.length === 1 && written.fields.source.stringValue === 'plus-status'
      && writes[0].headers.get('Authorization') === 'Bearer oauth-fixture-1',
    '實際 REST body 與 Authorization 都送到替身（不是只測沒被呼叫的純函式）', JSON.stringify(written));

  resetIo();
  const sandboxDoc = plusEntitlementDocument(
    { items: [baseSubscription({ environment: 'sandbox' })] }, 'plus', 'plus-status', NOW_MS, 'sandbox'
  );
  await writePlusEntitlement(UID, sandboxDoc, ENV(), NOW_MS, 'sandbox');
  const sandboxWrite = firestoreWrites()[0];
  check(sandboxDoc.active === true && sandboxWrite
      && new URL(sandboxWrite.url).pathname.endsWith(`/documents/sandboxEntitlements/${UID}`),
    'Sandbox 資格只寫 sandboxEntitlements/{uid}，不會覆蓋正式 entitlements/{uid}',
    sandboxWrite ? sandboxWrite.url : '沒有 PATCH');
}

section(SECTIONS[3]);
{
  resetIo();
  let response = await worker.fetch(webhookRequest(null), ENV(), {});
  check(response.status === 401 && calls.length === 0,
    'Authorization 缺席 ⇒ 401，且零 outbound fetch', `status=${response.status} calls=${calls.length}`);

  resetIo();
  response = await worker.fetch(webhookRequest('Bearer wrong.fixture'), ENV(), {});
  check(response.status === 401 && calls.length === 0,
    'Authorization 錯誤 ⇒ 401，且零 outbound fetch', `status=${response.status} calls=${calls.length}`);

  resetIo();
  response = await worker.fetch(webhookRequest(AUTH_VALUE), ENV(), {});
  const acceptedWrites = firestoreWrites();
  check(response.status === 200 && (await response.json()).ok === true && acceptedWrites.length === 1,
    'Authorization 正確 ⇒ 路由接受並真的寫入 Firestore', `status=${response.status} writes=${acceptedWrites.length}`);
  check(trafficPoints.some(point => point.blobs && point.blobs[1] === 'revenuecat-webhook'),
    'API_ENDPOINTS 已接上 webhook，流量埋點不會落到 other', JSON.stringify(trafficPoints));

  resetIo();
  response = await worker.fetch(webhookRequest(AUTH_VALUE, 'PRODUCTION', 'GET'), ENV(), {});
  check(response.status === 405 && response.headers.get('Allow') === 'POST, OPTIONS' && calls.length === 0,
    'webhook 只收 POST；GET 明確回 405', `status=${response.status} allow=${response.headers.get('Allow')}`);

  resetIo();
  response = await worker.fetch(webhookRequest(AUTH_VALUE), ENV({ REVENUECAT_WEBHOOK_AUTH: '' }), {});
  check(response.status === 503 && calls.length === 0,
    'webhook secret 未設定 ⇒ 503 fail-closed，且零 outbound fetch', `status=${response.status} calls=${calls.length}`);
}

section(SECTIONS[4]);
{
  resetIo();
  rcBody = { items: [baseSubscription({ environment: 'sandbox' })] };
  let response = await worker.fetch(webhookRequest(AUTH_VALUE, 'SANDBOX'), ENV(), {});
  const sandboxWebhookWrites = firestoreWrites();
  check(response.status === 200 && callsTo('api.revenuecat.com').length === 1
      && /environment=sandbox/.test(callsTo('api.revenuecat.com')[0].url)
      && sandboxWebhookWrites.length === 1
      && new URL(sandboxWebhookWrites[0].url).pathname.endsWith(`/documents/sandboxEntitlements/${UID}`),
    'SANDBOX webhook ⇒ 重查 Sandbox 真相並只寫隔離資格文件',
    `status=${response.status} rc=${callsTo('api.revenuecat.com').length} writes=${sandboxWebhookWrites.map(x => x.url).join(',')}`);

  resetIo();
  response = await worker.fetch(webhookRequest(AUTH_VALUE, 'PRODUCTION'), ENV(), {});
  const writes = firestoreWrites();
  const body = writes[0] ? JSON.parse(writes[0].body) : {};
  check(response.status === 200 && writes.length === 1 && body.fields.active.booleanValue === true,
    '正向對照：PRODUCTION webhook＋正式有效訂閱 ⇒ 寫 active=true',
    `status=${response.status} writes=${writes.length} body=${JSON.stringify(body)}`);

  resetIo();
  rcBody = { items: [baseSubscription({ environment: 'sandbox' })] };
  response = await worker.fetch(webhookRequest(AUTH_VALUE, 'PRODUCTION'), ENV(), {});
  const sandboxInRest = firestoreWrites();
  const sandboxBody = sandboxInRest[0] ? JSON.parse(sandboxInRest[0].body) : {};
  check(response.status === 200 && sandboxInRest.length === 1 && sandboxBody.fields.active.booleanValue === false,
    '第二道防線：REST 回應若混入 sandbox 訂閱，也只能寫 active=false', JSON.stringify(sandboxBody));

  resetIo();
  rcBody = { items: [baseSubscription({ gives_access: false })] };
  response = await worker.fetch(webhookRequest(AUTH_VALUE, 'PRODUCTION'), ENV(), {});
  const revokedWrites = firestoreWrites();
  const revokedBody = revokedWrites[0] ? JSON.parse(revokedWrites[0].body) : {};
  check(response.status === 200 && revokedWrites.length === 1
      && revokedBody.fields.active.booleanValue === false
      && revokedBody.fields.source.stringValue === 'revenuecat-webhook',
    '正式到期／退款／撤銷後 gives_access=false ⇒ webhook 寫 active=false', JSON.stringify(revokedBody));
}

section(SECTIONS[5]);
{
  resetIo();
  firestoreStatus = 500;
  const errors = [];
  const realConsoleError = console.error;
  console.error = (...args) => errors.push(args.map(String).join(' '));
  let response;
  try { response = await plusStatus(plusStatusRequest(), ENV()); }
  finally { console.error = realConsoleError; }
  const body = await response.json();
  check(response.status === 200 && body.active === true,
    'Firestore 寫入失敗時 /api/plus-status 仍回正確唯讀答案', `status=${response.status} body=${JSON.stringify(body)}`);
  check(firestoreWrites().length === 1 && errors.some(line => line.includes('Firestore write failed')),
    '失敗確實發生且有診斷 log，不是靜默跳過寫入', `writes=${firestoreWrites().length} logs=${JSON.stringify(errors)}`);
  // 批二-B：這正是「兩個真相分家」最危險的一格——RevenueCat 說有資格，資格文件卻寫失敗了。
  // 客戶端拿 cloudSyncReady 決定要不要嘗試雲端同步，這裡回 true 等於叫他去撞 rules。
  check(body.cloudSyncReady === false,
    '批二-B：Firestore 寫入失敗 ⇒ cloudSyncReady 必須是 false（active 為真不代表雲端寫得進去）',
    JSON.stringify(body));

  resetIo();
  const successErrors = [];
  console.error = (...args) => successErrors.push(args.map(String).join(' '));
  try { response = await plusStatus(plusStatusRequest(), ENV()); }
  finally { console.error = realConsoleError; }
  const successBody = await response.json();
  check(response.status === 200 && firestoreWrites().length === 1 && successErrors.length === 0,
    '正向對照：寫入成功時仍回 200、確實寫一筆且不誤報錯',
    `status=${response.status} writes=${firestoreWrites().length} logs=${successErrors.length}`);
  // 批二-B 正向對照：有資格＋寫入成功才是唯一該回 true 的組合。少了這條，上面那條 false
  // 可能只是「這個欄位恆為 false」。
  check(successBody.cloudSyncReady === true,
    '批二-B 正向對照：有效訂閱＋資格文件寫入成功 ⇒ cloudSyncReady 為 true', JSON.stringify(successBody));

  resetIo();
  rcBody = { items: [baseSubscription({ environment: 'sandbox' })] };
  response = await plusStatus(plusStatusRequest(), ENV());
  const sandboxStatusBody = await response.json();
  const sandboxStatusWrites = firestoreWrites();
  const sandboxStatusDoc = sandboxStatusWrites[0] ? JSON.parse(sandboxStatusWrites[0].body) : {};
  check(response.status === 200 && sandboxStatusBody.active === false
      && sandboxStatusWrites.length === 1
      && sandboxStatusDoc.fields.active.booleanValue === false
      && sandboxStatusDoc.fields.source.stringValue === 'plus-status',
    'sandbox-only /api/plus-status ⇒ 唯讀回 active:false，且自癒文件也寫 active:false',
    `response=${JSON.stringify(sandboxStatusBody)} doc=${JSON.stringify(sandboxStatusDoc)}`);
  // 批二-B：這一格「寫入成功、但寫進去的是 active:false 的文件」。firestore.rules 讀的是文件內容，
  // 不是「有沒有寫成功」，所以只看 written 就回 true 會對一個沒資格的人宣稱雲端已放行。
  check(sandboxStatusBody.cloudSyncReady === false,
    '批二-B：寫入成功但文件內容是 active:false ⇒ cloudSyncReady 仍必須是 false（rules 讀的是內容，不是寫入結果）',
    JSON.stringify(sandboxStatusBody));

  resetIo();
  rcBody = { items: [baseSubscription({ environment: 'sandbox' })] };
  response = await plusStatus(plusStatusRequest('21'), ENV());
  const sandboxTestBody = await response.json();
  const sandboxTestWrites = firestoreWrites();
  const productionTestWrite = sandboxTestWrites.find(call => call.url.includes('/documents/entitlements/'));
  const sandboxTestWrite = sandboxTestWrites.find(call => call.url.includes('/documents/sandboxEntitlements/'));
  check(response.status === 200 && sandboxTestBody.active === true
      && sandboxTestBody.cloudSyncReady === true && sandboxTestBody.environment === 'sandbox'
      && sandboxTestWrites.length === 2 && productionTestWrite && sandboxTestWrite
      && JSON.parse(productionTestWrite.body).fields.active.booleanValue === false
      && JSON.parse(sandboxTestWrite.body).fields.active.booleanValue === true,
    'build 21 Sandbox 購買 ⇒ 正式文件自癒為 inactive、隔離文件 active，並回 cloudSyncReady:true',
    JSON.stringify({ body: sandboxTestBody, writes: sandboxTestWrites.map(call => call.url) }));

  resetIo();
  rcBody = { items: [baseSubscription({ environment: 'sandbox' })] };
  response = await plusStatus(plusStatusRequest('22'), ENV());
  const sandboxTest22Body = await response.json();
  const sandboxTest22Writes = firestoreWrites();
  check(response.status === 200 && sandboxTest22Body.active === true
      && sandboxTest22Body.cloudSyncReady === true && sandboxTest22Body.environment === 'sandbox'
      && sandboxTest22Writes.length === 2,
    'build 22 Sandbox 購買 ⇒ 同樣寫入隔離資格並回 cloudSyncReady:true',
    JSON.stringify({ body: sandboxTest22Body, writes: sandboxTest22Writes.map(call => call.url) }));
  // 🔴 2026-08-04 最終複審 I-1：這一格是「文件 active:true、但已經過期」。RevenueCat 在帳單重試／
  // 寬限期仍可能回 gives_access:true 而 ends_at 已經過去（plusAccessSubscriptions 只看 gives_access／
  // environment／lookup_key，不看到期），於是文件寫出 active:true + 一個過去的 activeUntilMs。
  // firestore.rules 是 `active == true && activeUntilMs > 現在` 的合取式，這種文件它一定拒絕；
  // cloudSyncReady 若只看 active 就會對一份保證被拒的文件宣稱 ready。判準三件一起驗，才不會
  // 因為 fixture 沒真的做出「active 為真」而變成空歡喜（那樣它就是在測別的東西）。
  resetIo();
  const longExpired = Date.now() - 96 * 3600 * 1000;
  rcBody = { items: [baseSubscription({ ends_at: longExpired, current_period_ends_at: longExpired })] };
  response = await plusStatus(plusStatusRequest(), ENV());
  const expiredBody = await response.json();
  const expiredWrites = firestoreWrites();
  const expiredDoc = expiredWrites[0] ? JSON.parse(expiredWrites[0].body) : {};
  const expiredDocActive = !!(expiredDoc.fields && expiredDoc.fields.active && expiredDoc.fields.active.booleanValue === true);
  const expiredDocUntil = Number(expiredDoc.fields && expiredDoc.fields.activeUntilMs ? expiredDoc.fields.activeUntilMs.integerValue : NaN);
  check(expiredDocActive && expiredDocUntil < Date.now() && expiredBody.cloudSyncReady === false,
    '最終複審 I-1：文件是 active:true 但 activeUntilMs 已過期（rules 保證拒絕）⇒ cloudSyncReady 必須是 false',
    `文件active=${expiredDocActive} 到期距今(小時)=${((expiredDocUntil - Date.now()) / 3600000).toFixed(1)} cloudSyncReady=${expiredBody.cloudSyncReady}`);
  rcBody = { items: [baseSubscription()] };
}

section(SECTIONS[6]);
{
  resetIo();
  const blockedLimiter = limiter(false);
  let response = await worker.fetch(webhookRequest(AUTH_VALUE), ENV({ AUTH_LIMITER: blockedLimiter }), {});
  check(response.status === 429 && blockedLimiter.calls === 1 && calls.length === 0,
    'webhook 被 rate limiter 擋下 ⇒ 429，且一發上游／寫入都沒有',
    `status=${response.status} limiter=${blockedLimiter.calls} calls=${calls.length}`);

  resetIo();
  const openLimiter = limiter(true);
  response = await worker.fetch(webhookRequest(AUTH_VALUE), ENV({ AUTH_LIMITER: openLimiter }), {});
  check(response.status === 200 && openLimiter.calls === 1 && firestoreWrites().length === 1,
    '正向對照：limiter 放行 ⇒ webhook 會走到 Firestore 寫入',
    `status=${response.status} limiter=${openLimiter.calls} writes=${firestoreWrites().length}`);

  resetIo();
  const brokenLimiter = limiter(true, true);
  response = await worker.fetch(webhookRequest(AUTH_VALUE), ENV({ AUTH_LIMITER: brokenLimiter }), {});
  check(response.status === 429 && calls.length === 0,
    '寫入端點的 limiter 服務拋例外 ⇒ fail-closed 429', `status=${response.status} calls=${calls.length}`);
}

section(SECTIONS[7]);
{
  // 官方 next_page example 是相對路徑。第一頁已命中較早到期的 Plus，第二頁另有較晚到期
  // 的命中；若命中即提早回傳，雖然 active 仍是 true，activeUntilMs 會靜默算錯。
  resetIo();
  const laterEndMs = END_MS + 10_000_000;
  rcPages = [
    { body: { items: [baseSubscription()], next_page: '/v2/projects/project-fixture/customers/uid-fixture/subscriptions?environment=production&limit=100&starting_after=sub_fixture' } },
    { body: { items: [baseSubscription({ id: 'sub_fixture_page_2', ends_at: laterEndMs, current_period_ends_at: laterEndMs })], next_page: null } },
  ];
  let response = await plusStatus(plusStatusRequest(), ENV());
  const pageBody = await response.json();
  const pageCalls = callsTo('api.revenuecat.com');
  const pageWrites = firestoreWrites();
  const pageWriteBody = pageWrites[0] ? JSON.parse(pageWrites[0].body) : {};
  check(response.status === 200 && pageBody.active === true && pageCalls.length === 2
      && pageWriteBody.fields && pageWriteBody.fields.active.booleanValue === true
      && pageWriteBody.fields.activeUntilMs.integerValue === String(laterEndMs + 86_400_000),
    '有效訂閱跨到第 2 頁 ⇒ 資格文件仍 active=true，且累積所有頁命中後取最晚到期＋寬限（命中不提早回傳）',
    JSON.stringify({ status: response.status, pageBody, rcCalls: pageCalls.length, written: pageWriteBody }));
  check(pageCalls.length === 2 && pageCalls.every(call => new URL(call.url).host === 'api.revenuecat.com'),
    '正向對照：相對 next_page 真的翻頁，兩發 RevenueCat 呼叫都解析成固定 host', pageCalls.map(call => call.url).join(' | '));

  // 寫入路徑收到外部絕對 next_page 時，收集每一發 outbound host。正確實作會拒絕外部 host，
  // 但仍用已完整取得的空集合自癒寫 inactive 文件，所以四種合法上游都會出現，構成同一收集器
  // 的正向對照；若另生一條未釘 origin 的 RevenueCat fetch，evil.example.com 會直接被收進來。
  resetIo();
  rcPages = [{ body: { items: [], next_page: 'https://evil.example.com/steal' } }];
  response = await plusStatus(plusStatusRequest(), ENV());
  const rejectedBody = await response.json();
  const hosts = calls.map(call => new URL(call.url).host);
  const allowedHosts = new Set([
    'identitytoolkit.googleapis.com', 'api.revenuecat.com',
    'oauth2.googleapis.com', 'firestore.googleapis.com',
  ]);
  const unexpectedHosts = [...new Set(hosts.filter(host => !allowedHosts.has(host)))];
  const requiredHosts = [...allowedHosts].filter(host => !hosts.includes(host));
  check(response.status === 200 && rejectedBody.active === false && unexpectedHosts.length === 0,
    '資格文件寫入路徑的所有 outbound host 都在白名單，外部 next_page 不會收到 RevenueCat Authorization',
    JSON.stringify({ status: response.status, rejectedBody, hosts, unexpectedHosts }));
  check(requiredHosts.length === 0,
    '正向對照：同一 host 收集器確實看見 Firebase、RevenueCat、OAuth、Firestore 四種合法上游（不是空集合假綠）',
    JSON.stringify({ hosts, missing: requiredHosts }));
}

// ── 9. TRANSFER 事件的雙主體處理（🔴 2026-08-04 敵意稽核 I-2）──────────────────────────
// 舊版無條件把 event.app_user_id 當唯一 uid，缺席即 400 ⇒ **每一筆 TRANSFER 都必定 400**、
// 零 RevenueCat 查詢、零 Firestore 寫入，而且會燒掉 RevenueCat 有限的重試次數（官方 up to 5）。
// TRANSFER 不是 subscriber-identity 形狀：官方 Event Types and Fields 把它的 Applicable fields
// 列成「Common fields · Transfer」，欄位表把 transferred_from、transferred_to 都標成 Always，
// 而 app_user_id 不在其中。fixture 刻意寫成官方那個形狀（不帶 app_user_id）。
const TRANSFER_FROM = 'uid-transfer-from';
const TRANSFER_TO = 'uid-transfer-to';
section(SECTIONS[8]);
{
  resetIo();
  // 轉出者在正式環境已無有效訂閱、轉入者有——真相一律重查上游，不從事件內容推演。
  rcByCustomer = {
    [TRANSFER_FROM]: { body: { items: [], next_page: null } },
    [TRANSFER_TO]: { body: { items: [baseSubscription({ customer_id: TRANSFER_TO })], next_page: null } },
  };
  let response = await worker.fetch(webhookEventRequest({
    id: 'event-transfer', type: 'TRANSFER', environment: 'PRODUCTION',
    transferred_from: [TRANSFER_FROM], transferred_to: [TRANSFER_TO],
  }), ENV(), {});
  const transferWrites = firestoreWrites();
  const writtenByUid = Object.fromEntries(transferWrites.map(call => [
    decodeURIComponent(new URL(call.url).pathname.split('/documents/entitlements/')[1] || ''),
    JSON.parse(call.body).fields.active.booleanValue,
  ]));
  check(response.status === 200 && transferWrites.length === 2
      && writtenByUid[TRANSFER_FROM] === false && writtenByUid[TRANSFER_TO] === true,
    'TRANSFER（無 app_user_id，只有 transferred_from／transferred_to）⇒ 200，且轉出與轉入兩個 uid 各寫一份文件，內容是各自重查上游的真相（不是 400 什麼都不做）',
    JSON.stringify({ status: response.status, writes: transferWrites.length, writtenByUid }));

  const rcPaths = callsTo('api.revenuecat.com').map(call => new URL(call.url).pathname);
  check(rcPaths.length === 2
      && rcPaths.some(p => p.endsWith(`/customers/${TRANSFER_FROM}/subscriptions`))
      && rcPaths.some(p => p.endsWith(`/customers/${TRANSFER_TO}/subscriptions`)),
    'TRANSFER 真的為兩個 uid 各打了自己的 customer-scoped endpoint（不是拿同一個 uid 查兩次）',
    JSON.stringify(rcPaths));

  // environment 對 TRANSFER 只是「Sometimes」欄位；拿它當硬閘等於把每一筆不帶 environment 的
  // 轉移都擋成 400。缺席時無法猜是哪一邊，因此 production／sandbox 兩邊都各自重查並隔離寫入。
  resetIo();
  rcByCustomer = {
    [TRANSFER_FROM]: { body: { items: [], next_page: null } },
    [TRANSFER_TO]: { body: { items: [baseSubscription({ customer_id: TRANSFER_TO })], next_page: null } },
  };
  response = await worker.fetch(webhookEventRequest({
    id: 'event-transfer-no-env', type: 'TRANSFER',
    transferred_from: [TRANSFER_FROM], transferred_to: [TRANSFER_TO],
  }), ENV(), {});
  const noEnvTransferWrites = firestoreWrites();
  const noEnvTransferQueries = callsTo('api.revenuecat.com').map(call => new URL(call.url).searchParams.get('environment'));
  check(response.status === 200 && noEnvTransferWrites.length === 4
      && noEnvTransferWrites.filter(call => call.url.includes('/documents/entitlements/')).length === 2
      && noEnvTransferWrites.filter(call => call.url.includes('/documents/sandboxEntitlements/')).length === 2
      && noEnvTransferQueries.filter(value => value === 'production').length === 2
      && noEnvTransferQueries.filter(value => value === 'sandbox').length === 2,
    'TRANSFER 不帶 environment（官方標為 Sometimes）⇒ production／sandbox 都各查各寫，不漏掉 Sandbox 轉移也不混用文件',
    `status=${response.status} queries=${JSON.stringify(noEnvTransferQueries)} writes=${noEnvTransferWrites.map(x => x.url).join(',')}`);

  // 明確標 SANDBOX 的 TRANSFER 要更新隔離資格文件，但不得動任何正式資格文件。
  resetIo();
  rcByCustomer = {
    [TRANSFER_FROM]: { body: { items: [], next_page: null } },
    [TRANSFER_TO]: { body: { items: [baseSubscription({ customer_id: TRANSFER_TO, environment: 'sandbox' })], next_page: null } },
  };
  response = await worker.fetch(webhookEventRequest({
    id: 'event-transfer-sandbox', type: 'TRANSFER', environment: 'SANDBOX',
    transferred_from: [TRANSFER_FROM], transferred_to: [TRANSFER_TO],
  }), ENV(), {});
  const sandboxTransferWrites = firestoreWrites();
  check(response.status === 200 && callsTo('api.revenuecat.com').length === 2
      && sandboxTransferWrites.length === 2
      && sandboxTransferWrites.every(call => call.url.includes('/documents/sandboxEntitlements/')),
    'SANDBOX 的 TRANSFER ⇒ 兩個 uid 都重查並只寫 sandboxEntitlements（不得蓋正式資格）',
    `status=${response.status} rc=${callsTo('api.revenuecat.com').length} writes=${sandboxTransferWrites.map(x => x.url).join(',')}`);

  // 反向對照 2：非 TRANSFER 事件仍然嚴格要求 app_user_id；新的分流不是把 400 整批放寬。
  resetIo();
  response = await worker.fetch(webhookEventRequest({
    id: 'event-renewal-no-uid', type: 'RENEWAL', environment: 'PRODUCTION',
    transferred_from: [TRANSFER_FROM], transferred_to: [TRANSFER_TO],
  }), ENV(), {});
  check(response.status === 400 && calls.length === 0,
    '反向對照：RENEWAL 缺 app_user_id ⇒ 仍然 400、零上游（transferred_* 只對 TRANSFER 有意義，不得被別的事件借用）',
    `status=${response.status} calls=${calls.length}`);

  // 反向對照 3：TRANSFER 但兩個陣列都空／不是合法 uid ⇒ 沒有主體可寫，維持 400。
  resetIo();
  response = await worker.fetch(webhookEventRequest({
    id: 'event-transfer-empty', type: 'TRANSFER', environment: 'PRODUCTION',
    transferred_from: [], transferred_to: ['bad/uid'],
  }), ENV(), {});
  check(response.status === 400 && calls.length === 0,
    '反向對照：TRANSFER 的兩個陣列都沒有合法 uid ⇒ 400、零上游（不是「只要是 TRANSFER 就一律 200」）',
    `status=${response.status} calls=${calls.length}`);

  // 去重：同一個 uid 同時出現在轉出與轉入時只處理一次（RevenueCat 的 restore 情境會這樣）。
  resetIo();
  rcByCustomer = { [TRANSFER_TO]: { body: { items: [baseSubscription({ customer_id: TRANSFER_TO })], next_page: null } } };
  response = await worker.fetch(webhookEventRequest({
    id: 'event-transfer-same', type: 'TRANSFER', environment: 'PRODUCTION',
    transferred_from: [TRANSFER_TO], transferred_to: [TRANSFER_TO],
  }), ENV(), {});
  check(response.status === 200 && firestoreWrites().length === 1,
    '同一個 uid 同時出現在轉出與轉入 ⇒ 去重，只查一次寫一次', `writes=${firestoreWrites().length}`);
}

// ── 10. 查詢不完整／不合規時，一行 Firestore 都不准寫（I-1／I-3／I-4／I-5）───────────────
// 判準盲點第 2、4 條：這支腳本的分頁段本來全是 200，抓不到「查一半失敗卻照樣寫文件」這件事。
// 寫入是有副作用的一端——「回 503」與「沒有寫壞文件」是兩個不同維度，兩個都要驗。
section(SECTIONS[9]);
{
  const NEXT_PAGE = `/v2/projects/project-fixture/customers/${UID}/subscriptions?environment=production&limit=100&starting_after=sub_fixture`;
  const INCOMPLETE_CASES = [
    ['第 1 頁已命中、第 2 頁 404（分頁失敗）', [
      { body: { items: [baseSubscription()], next_page: NEXT_PAGE } },
      { status: 404, body: { object: 'error', type: 'resource_missing', param: 'customer_id' } },
    ]],
    ['第 1 頁已命中、第 2 頁 items 不是陣列（髒 200）', [
      { body: { items: [baseSubscription()], next_page: NEXT_PAGE } },
      { body: { object: 'list', items: null, next_page: null } },
    ]],
    ['第 1 頁 next_page 是物件（型別違規）', [
      { body: { items: [baseSubscription()], next_page: { cursor: 'later' } } },
    ]],
    ['第 1 頁混進別人的 customer_id', [
      { body: { items: [baseSubscription({ customer_id: 'uid-someone-else' })], next_page: null } },
    ]],
    ['第 1 頁 entitlements.items 型別錯（不得當成缺席 fallback）', [
      { body: { items: [baseSubscription({ entitlements: { items: 'not-an-array' } })], next_page: null } },
    ]],
  ];
  for (const [label, pages] of INCOMPLETE_CASES) {
    resetIo();
    rcPages = pages;
    const response = await plusStatus(plusStatusRequest(), ENV());
    const writes = callsTo('firestore.googleapis.com');
    check(response.status === 503 && writes.length === 0,
      `${label} ⇒ /api/plus-status 回 503，且**一行 Firestore 都沒寫**（不得用不完整／不合規的資料覆寫既有資格文件）`,
      `status=${response.status} writes=${writes.length}`);
  }

  // 正向對照（同一支寫入收集器）：兩頁都正常時照樣翻完、照樣寫一份 active 文件。
  // 沒有這條，上面整批「writes=0」可能只是寫入路徑整條壞掉。
  resetIo();
  rcPages = [
    { body: { items: [baseSubscription()], next_page: NEXT_PAGE } },
    { body: { items: [baseSubscription({ id: 'sub_fixture_page_2' })], next_page: null } },
  ];
  const okResponse = await plusStatus(plusStatusRequest(), ENV());
  const okWrites = firestoreWrites();
  const okDoc = okWrites[0] ? JSON.parse(okWrites[0].body) : {};
  check(okResponse.status === 200 && (await okResponse.json()).active === true
      && okWrites.length === 1 && okDoc.fields.active.booleanValue === true,
    '正向對照：兩頁都合規 ⇒ 200 active:true 且確實寫了一份 active 文件（證明上面那批 writes=0 是守門造成的，不是寫入路徑壞了）',
    `status=${okResponse.status} writes=${okWrites.length} doc=${JSON.stringify(okDoc)}`);

  // webhook 那一端也要有同樣的保證：查不完整時不得寫，且要回可重試的 503。
  resetIo();
  rcPages = [
    { body: { items: [baseSubscription()], next_page: NEXT_PAGE } },
    { status: 404, body: { object: 'error', type: 'resource_missing', param: 'customer_id' } },
  ];
  const hookResponse = await worker.fetch(webhookRequest(AUTH_VALUE), ENV(), {});
  check(hookResponse.status === 503 && callsTo('firestore.googleapis.com').length === 0,
    'webhook 路徑同理：分頁查不完整 ⇒ 503（讓 RevenueCat 重試），且零 Firestore 寫入',
    `status=${hookResponse.status} writes=${firestoreWrites().length}`);
}

// ── 11. 刪帳號一併刪除資格文件（2026-08-04 整合稽核 Important 4／批二-C）──────────────────
// 判準盲點第 2 條的另一個現場：只驗「回應 200」測不出「到底有沒有真的送出刪除請求」——拿掉
// 刪除呼叫，函式一樣可以無條件回 200（因為前面的步驟都還在）。所以 11-1 先單獨驗「真的打了
// entitlements/{uid} 的 DELETE」，11-2／11-3 才各自驗那發請求的結果怎麼影響整體回應——三條
// 刻意互相獨立：11-2 只斷言 response.status（不疊加「有沒有送出請求」），所以拿掉刪除呼叫不會
// 連帶把它燒紅；11-3 用 500（不是 404），所以「把 404 當失敗」的突變不會連帶把它燒紅。
section(SECTIONS[10]);
{
  // 11-1：正常情況（文件存在，Firestore 對 DELETE 回 200）⇒ 整支成功，且真的送出了 DELETE，
  // 不是意外經由 PATCH（CAS 寫入路徑不是這支端點該做的事）。
  const { DELAY_DB } = openTestDb(), ENV_DB = more => ENV({ DELAY_DB, ...more });   // 刪帳號也清 D1 的資料，沒有資料庫會先回錯
  resetIo();
  let response = await deleteAccountData(deleteAccountRequest(), ENV_DB());
  let respBody = await response.json();
  let deletes = firestoreDeletes();
  check(response.status === 200 && respBody.ok === true && deletes.length === 8   // 資格 2 份＋正式與 Sandbox 各 3 份同步文件
      && deletes.some(call => call.url.endsWith(`/documents/entitlements/${UID}`))
      && deletes.some(call => call.url.endsWith(`/documents/sandboxEntitlements/${UID}`))
      && firestoreWrites().length === 0,
    '刪帳號同時刪除正式與 Sandbox 資格文件（不是 PATCH），且整體回應成功',
    JSON.stringify({ status: response.status, body: respBody, deletes: deletes.map(c => `${c.method} ${c.url}`) }));
  // 舊版 App 不認得 mytrains、drive、depot，用舊版刪帳號時客戶端不會刪這三份，只能靠這裡。
  check(['mytrains', 'drive', 'depot'].every(kind => ['users', 'sandboxUsers'].every(c => deletes.some(call => call.url.endsWith(`/documents/${c}/${UID}/data/${kind}`)))),
    '刪帳號用伺服器權限刪掉正式與 Sandbox 的自製列車、開列車紀錄、機務段同步文件',
    deletes.map(c => c.url).join(' '));

  // 11-2：資格文件本來就不存在（Firestore 對 DELETE 回 404）⇒ 視同成功，不是失敗——冪等。
  resetIo();
  firestoreStatus = 404;
  response = await deleteAccountData(deleteAccountRequest(), ENV_DB());
  check(response.status === 200,
    '資格文件本來就不存在（Firestore DELETE 回 404）⇒ 整支刪帳號仍視為成功，不是失敗',
    `status=${response.status}`);

  // 11-3：Firestore 真的壞掉（500，非 404）⇒ 失敗不可以被靜默吞掉，整支回錯且留下診斷 log，
  // 不可以仍然回「已刪除」。
  resetIo();
  firestoreStatus = 500;
  const entitlementDeleteErrors = [];
  const realConsoleErrorForDelete = console.error;
  console.error = (...args) => entitlementDeleteErrors.push(args.map(String).join(' '));
  try { response = await deleteAccountData(deleteAccountRequest(), ENV_DB()); }
  finally { console.error = realConsoleErrorForDelete; }
  respBody = await response.json();
  check(response.status !== 200 && respBody.error === 'entitlement deletion failed'
      && entitlementDeleteErrors.some(line => line.includes('entitlement deletion failed')),
    '資格文件刪除真的失敗（非 404）⇒ 整支 /api/account-delete 回錯（不是仍然 200「已刪除」），且留下診斷 log',
    JSON.stringify({ status: response.status, body: respBody, logs: entitlementDeleteErrors }));

  // 11-4：正向對照——RevenueCat customer 也有設定時（ENV() 預設就有），刪除順序是「先刪 RC
  // customer，後刪資格文件」：見 worker.js deleteAccountData 裡這段呼叫上方的競態說明——此時即使
  // 撞上競態重新查 RevenueCat，查到的也是 customer 已不存在，最壞只會重建出 active:false 的文件，
  // 不會是 active:true。
  resetIo();
  response = await deleteAccountData(deleteAccountRequest(), ENV_DB());
  const rcDeleteIdx = calls.findIndex(call => call.url.includes('api.revenuecat.com') && call.method === 'DELETE');
  const entitlementDeleteIdx = calls.findIndex(call => call.url.includes('firestore.googleapis.com') && call.method === 'DELETE');
  check(response.status === 200 && rcDeleteIdx >= 0 && entitlementDeleteIdx >= 0 && rcDeleteIdx < entitlementDeleteIdx,
    '正向對照：同時刪除 RevenueCat customer 與資格文件時，RC customer 先刪、資格文件後刪',
    JSON.stringify({ status: response.status, rcDeleteIdx, entitlementDeleteIdx }));

  // 11-5：正向對照——未設定 RevenueCat 的環境，資格文件照樣會刪（兩者是各自獨立的判斷，不是
  // 「有 RC 才刪資格文件」）。
  resetIo();
  response = await deleteAccountData(deleteAccountRequest(), ENV_DB({ REVENUECAT_PROJECT_ID: undefined, REVENUECAT_V2_SECRET_KEY: undefined }));
  check(response.status === 200 && callsTo('api.revenuecat.com').length === 0 && firestoreDeletes().length === 8,
    '正向對照：未設定 RevenueCat 時仍會刪除正式與 Sandbox 資格文件（兩者互不綁架）',
    JSON.stringify({ status: response.status, rcCalls: callsTo('api.revenuecat.com').length, entitlementDeletes: firestoreDeletes().length }));

  // 11-6：正向對照——未設定 Firestore 的環境（沒有 service account）⇒ 乾乾淨淨跳過，不視為錯誤、
  // 不打任何 Firestore 端點。
  resetIo();
  response = await deleteAccountData(deleteAccountRequest(), ENV_DB({
    FIRESTORE_PROJECT_ID: undefined, FIRESTORE_SERVICE_ACCOUNT_EMAIL: undefined, FIRESTORE_SERVICE_ACCOUNT_PRIVATE_KEY: undefined,
  }));
  check(response.status === 200 && callsTo('firestore.googleapis.com').length === 0,
    '正向對照：未設定 Firestore 的環境仍可正常刪帳號，且完全不打 Firestore（設定狀態不該綁架帳號刪除）',
    `status=${response.status} firestoreCalls=${callsTo('firestore.googleapis.com').length}`);
}

// ── 12. 終身資格文件（滾動窗）與購買／退款 webhook ──────────────────────────────────────
// 真值來源是 fixtures/revenuecat-lifetime-20261001/ 的 sandbox 實測原文：REST 回應與 RevenueCat
// 真的送給 Worker 的 webhook Request body。購買全是 sandbox；測正式環境時只改每筆的 environment
// （asProduction），其餘不動。allowlist 的 prod… 從 fixture 的 offerings 依商店商品 ID 對照，不讀 worker.js。
// 期待值裡的時間上限也不讀實作常數：
//  · 上限 7 天：沒有新依據的資格文件不該活過一週（第 3 段 UNKNOWN_EXPIRY 用的同一條產品判斷）；
//  · 下限 1 天：App 只在被 rules 擋下時才握手重查，窗若短到幾分鐘，終身買家的雲端同步會一直被擋。
const FIXTURE_DIR = path.join(ROOT, 'fixtures/revenuecat-lifetime-20261001');
const fixtureJson = (rel) => JSON.parse(readFileSync(path.join(FIXTURE_DIR, rel), 'utf8'));
const clone = (value) => JSON.parse(JSON.stringify(value));
const asProduction = (body) => {
  const copy = clone(body);
  for (const item of copy.items) item.environment = 'production';
  return copy;
};
const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;
section(SECTIONS[11]);
{
  const products = [];
  (function walk(node) {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!node || typeof node !== 'object') return;
    if (node.object === 'product' && typeof node.store_identifier === 'string') products.push(node);
    Object.values(node).forEach(walk);
  })(fixtureJson('rest/ios-refunded/offerings.json').body);
  const LIFETIME_STORE_IDS = [
    'tw.railisland.app.plus.lifetime', 'tw.railisland.app.plus.lifetime_upgrade',
    'railisland_pass_lifetime', 'railisland_pass_lifetime_upgrade',
  ];
  const lifetimeProd = LIFETIME_STORE_IDS.map(id => (products.find(p => p.store_identifier === id) || {}).id);
  check(lifetimeProd.every(id => typeof id === 'string' && id.startsWith('prod')) && new Set(lifetimeProd).size === 4,
    'fixture 自檢：四個終身商店商品 ID 在 offerings 裡各對到一個 prod…', JSON.stringify(lifetimeProd));
  const LIFETIME_ENV = (over = {}) => ENV({ REVENUECAT_LIFETIME_PRODUCT_IDS: lifetimeProd.join(','), ...over });
  const ANDROID_UID = 't2sbx_android_user1', IOS_UID = 't2sbx_ios_user3';
  const androidOwned = fixtureJson('rest/active/t2sbx_android_user1__purchases_sandbox.json').body;
  const androidRefunded = fixtureJson('rest/refunded/t2sbx_android_user1__purchases_sandbox.json').body;
  const iosBothOwned = fixtureJson('rest/ios-owned/t2sbx_ios_user3__purchases_sandbox.json').body;
  const iosOneRefunded = fixtureJson('rest/ios-refunded/t2sbx_ios_user3__purchases_sandbox.json').body;
  const EMPTY_LIST = { object: 'list', items: [], next_page: null };

  // 12-1 資格文件：終身＝有界的滾動窗，不是 0。
  const life = { items: asProduction(androidOwned).items };
  const lifeDoc = plusEntitlementDocument({ items: [] }, 'plus', 'plus-status', NOW_MS, 'production', life);
  const windowMs = lifeDoc.activeUntilMs - NOW_MS;
  check(lifeDoc.active === true && lifeDoc.activeUntilMs !== 0 && windowMs >= DAY_MS && windowMs <= WEEK_MS,
    '只有終身（沒有訂閱）⇒ active，activeUntilMs 是從現在起 1～7 天內的有界時刻（不是 0＝不設限，rules 不必放寬）',
    JSON.stringify({ lifeDoc, 窗長小時: windowMs / 3_600_000 }));
  const laterMs = NOW_MS + 3 * DAY_MS;
  const lifeDocLater = plusEntitlementDocument({ items: [] }, 'plus', 'plus-status', laterMs, 'production', life);
  check(lifeDocLater.active === true && lifeDocLater.activeUntilMs - lifeDoc.activeUntilMs === laterMs - NOW_MS,
    '滾動：三天後再重查，activeUntilMs 跟著往後推三天（從重查時刻起算，不錨定購買時間）',
    JSON.stringify({ 第一次: lifeDoc.activeUntilMs, 三天後: lifeDocLater.activeUntilMs }));
  const lifeExpiredSubDoc = plusEntitlementDocument({ items: [baseSubscription({ gives_access: false })] },
    'plus', 'plus-status', NOW_MS, 'production', life);
  check(lifeExpiredSubDoc.active === true && lifeExpiredSubDoc.activeUntilMs === lifeDoc.activeUntilMs,
    '終身＋訂閱已失效 ⇒ 仍 active，到期時刻與只有終身時相同', JSON.stringify(lifeExpiredSubDoc));
  const lifeLongSubDoc = plusEntitlementDocument({ items: [baseSubscription()] }, 'plus', 'plus-status', NOW_MS, 'production', life);
  check(lifeLongSubDoc.active === true && lifeLongSubDoc.activeUntilMs === END_MS + 86_400_000,
    '終身＋訂閱到期日比滾動窗更晚 ⇒ 取較晚的訂閱到期＋寬限（終身不會把既有到期日縮短）', JSON.stringify(lifeLongSubDoc));
  const noLifeDoc = plusEntitlementDocument({ items: [] }, 'plus', 'plus-status', NOW_MS, 'production', { items: [] });
  check(noLifeDoc.active === false && noLifeDoc.activeUntilMs === 0,
    '反向對照：終身集合是空的、也沒有訂閱 ⇒ active=false、activeUntilMs=0', JSON.stringify(noLifeDoc));
  let threw = false;
  try { plusEntitlementDocument({ items: [] }, 'plus', 'plus-status', NOW_MS, 'production', { items: null }); }
  catch (e) { threw = true; }
  check(threw, '終身集合形狀錯（items 不是陣列）⇒ 直接拋錯，不折疊成「沒有終身」的 inactive 文件');

  // 12-2 端到端：有終身＋訂閱已過期 ⇒ plus-status 回 true，資格文件落地且 rules 現在就會放行。
  const expiredMs = Date.now() - 30 * DAY_MS;
  const expiredSub = baseSubscription({ customer_id: ANDROID_UID, gives_access: false, status: 'expired',
    ends_at: expiredMs, current_period_ends_at: expiredMs });
  const statusWith = async (purchases) => {
    resetIo();
    identityUid = ANDROID_UID;
    rcBody = { object: 'list', items: [expiredSub], next_page: null };
    rcPurchases = { [ANDROID_UID]: { production: { body: purchases } } };
    const response = await plusStatus(plusStatusRequest(), LIFETIME_ENV());
    const body = await response.json();
    const writes = firestoreWrites();
    const doc = writes[0] ? JSON.parse(writes[0].body).fields : {};
    return { response, body, writes, doc, checkedAt: Date.now() };
  };
  const owned = await statusWith(asProduction(androidOwned));
  const ownedUntil = Number(owned.doc.activeUntilMs && owned.doc.activeUntilMs.integerValue);
  check(owned.response.status === 200 && owned.body.active === true && owned.body.cloudSyncReady === true
      && owned.writes.length === 1 && owned.writes[0].url.includes(`/documents/entitlements/${ANDROID_UID}`)
      && owned.doc.active.booleanValue === true
      && ownedUntil > owned.checkedAt && ownedUntil <= owned.checkedAt + WEEK_MS,
    '端到端：有終身＋訂閱已過期 ⇒ /api/plus-status 回 active:true、cloudSyncReady:true，正式資格文件 active 且到期在一週內的未來',
    JSON.stringify({ body: owned.body, writes: owned.writes.map(w => w.url), doc: owned.doc }));
  const refunded = await statusWith(asProduction(androidRefunded));
  check(refunded.response.status === 200 && refunded.body.active === false && refunded.body.cloudSyncReady === false
      && refunded.writes.length === 1 && refunded.doc.active.booleanValue === false,
    '端到端反向對照：終身已退款＋訂閱已過期 ⇒ active:false，資格文件立即寫成 inactive（不等滾動窗過期）',
    JSON.stringify({ body: refunded.body, doc: refunded.doc }));

  // 12-3 webhook：用 RevenueCat 實際送來的 Request body，重查 /purchases 後寫資格文件。
  // sandbox 的終身方案只對 sandbox UID allowlist 內的帳號生效；下面的 webhook 正例都用兩個實測帳號都在名單內的設定。
  const SANDBOX_LIFETIME_ENV = (over = {}) => LIFETIME_ENV({ REVENUECAT_SANDBOX_ALLOWED_UIDS: `${IOS_UID},${ANDROID_UID}`, ...over });
  const hook = async (file, uid, purchasesSandbox, env = SANDBOX_LIFETIME_ENV(), subscriptions = EMPTY_LIST) => {
    resetIo();
    rcBody = subscriptions;
    rcPurchases = { [uid]: { sandbox: purchasesSandbox } };
    const { event } = fixtureJson(`webhook/${file}`);
    const response = await worker.fetch(webhookEventRequest(event), env, {});
    const writes = firestoreWrites();
    return {
      event, response, writes,
      doc: writes[0] ? JSON.parse(writes[0].body).fields : {},
      purchaseQueries: callsTo('api.revenuecat.com').filter(c => new URL(c.url).pathname.endsWith('/purchases'))
        .map(c => new URL(c.url).searchParams.get('environment')),
    };
  };
  const bought = await hook('ios_NON_RENEWING_PURCHASE_lifetime.json', IOS_UID, { body: iosBothOwned });
  const boughtUntil = Number(bought.doc.activeUntilMs && bought.doc.activeUntilMs.integerValue);
  check(bought.event.type === 'NON_RENEWING_PURCHASE' && bought.response.status === 200
      && bought.writes.length === 1 && bought.writes[0].url.includes(`/documents/sandboxEntitlements/${IOS_UID}`)
      && bought.doc.active.booleanValue === true && boughtUntil > Date.now() && boughtUntil <= Date.now() + WEEK_MS
      && bought.purchaseQueries.join(',') === 'sandbox',
    '購買 webhook（iOS 1,490 實測 NON_RENEWING_PURCHASE）⇒ 重查 sandbox /purchases，只寫 sandboxEntitlements，active 且有界',
    JSON.stringify({ status: bought.response.status, writes: bought.writes.map(w => w.url), doc: bought.doc, purchaseQueries: bought.purchaseQueries }));
  // 同一則購買事件，帳號不在 sandbox UID allowlist ⇒ 不查 sandbox /purchases，寫 inactive（正向對照是上一條）。
  const outsider = await hook('ios_NON_RENEWING_PURCHASE_lifetime.json', IOS_UID, { body: iosBothOwned },
    SANDBOX_LIFETIME_ENV({ REVENUECAT_SANDBOX_ALLOWED_UIDS: ANDROID_UID }));
  check(outsider.response.status === 200 && outsider.writes.length === 1
      && outsider.writes[0].url.includes(`/documents/sandboxEntitlements/${IOS_UID}`)
      && outsider.doc.active.booleanValue === false && outsider.purchaseQueries.length === 0,
    '購買 webhook（同一則 iOS 實測事件）但帳號不在 sandbox UID allowlist ⇒ sandbox 終身不算、不查 /purchases，寫 inactive',
    JSON.stringify({ status: outsider.response.status, writes: outsider.writes.map(w => w.url), doc: outsider.doc, purchaseQueries: outsider.purchaseQueries }));
  const cancelled = await hook('android_CANCELLATION_refund_lifetime_upgrade.json', ANDROID_UID, { body: androidRefunded });
  check(cancelled.event.type === 'CANCELLATION' && cancelled.response.status === 200
      && cancelled.writes.length === 1 && cancelled.writes[0].url.includes(`/documents/sandboxEntitlements/${ANDROID_UID}`)
      && cancelled.doc.active.booleanValue === false && cancelled.doc.activeUntilMs.integerValue === '0',
    '退款 webhook（Android 實測 CANCELLATION）＋重查到 refunded ⇒ 立即寫 inactive（資格收回）',
    JSON.stringify({ status: cancelled.response.status, writes: cancelled.writes.map(w => w.url), doc: cancelled.doc }));
  const partial = await hook('ios_CANCELLATION_refund_lifetime_upgrade.json', IOS_UID, { body: iosOneRefunded });
  check(partial.response.status === 200 && partial.writes.length === 1 && partial.doc.active.booleanValue === true,
    '退款 webhook（iOS 退掉 990、1,490 還在）⇒ 仍寫 active（看的是「還有沒有任何一筆 owned」）',
    JSON.stringify({ status: partial.response.status, doc: partial.doc }));
  const broken = await hook('ios_NON_RENEWING_PURCHASE_lifetime.json', IOS_UID, { status: 500, body: {} });
  check(broken.response.status === 503 && callsTo('firestore.googleapis.com').length === 0,
    '購買 webhook 但 /purchases 上游 500 ⇒ 503 讓 RevenueCat 重試，且一行 Firestore 都沒寫',
    `status=${broken.response.status} firestore=${callsTo('firestore.googleapis.com').length}`);
  // 同一則事件、同一個 /purchases 500，但訂閱仍有效 ⇒ 照訂閱寫 active，不讓訂閱者跟著 503
  // （只會少給：到期取訂閱那一份）。上一條是它的反向對照：沒有訂閱時一樣得 503。
  const subEndMs = Date.now() + 30 * DAY_MS;
  const subOnly = await hook('ios_NON_RENEWING_PURCHASE_lifetime.json', IOS_UID, { status: 500, body: {} }, SANDBOX_LIFETIME_ENV(),
    { object: 'list', items: [baseSubscription({ customer_id: IOS_UID, environment: 'sandbox',
      ends_at: subEndMs, current_period_ends_at: subEndMs })], next_page: null });
  const subOnlyUntil = Number(subOnly.doc.activeUntilMs && subOnly.doc.activeUntilMs.integerValue);
  check(subOnly.response.status === 200 && subOnly.writes.length === 1
      && subOnly.writes[0].url.includes(`/documents/sandboxEntitlements/${IOS_UID}`)
      && subOnly.doc.active.booleanValue === true && subOnlyUntil > subEndMs && subOnlyUntil <= subEndMs + 2 * DAY_MS,
    '有效訂閱＋購買 webhook 但 /purchases 上游 500 ⇒ 照訂閱寫 active（到期取訂閱那一份），不回 503',
    JSON.stringify({ status: subOnly.response.status, writes: subOnly.writes.map(w => w.url), doc: subOnly.doc, subEndMs }));
}

section(SECTIONS[12]);
{
  // 舊版 Android 同步寫回會再排同步：同一個 uid 10 秒內第三發只回答資格、不碰 Firestore、cloudSyncReady:false
  // （原生只在 true 時做交易，循環就斷）；iOS 寫回後固定多一發，所以前兩發都要放。
  // 計數在 D1：用 d1_local（node:sqlite）真的跑 worker 那條 upsert，不是替身自己數。整段共用一個庫
  // （worker 的建表旗標是模組層的），案例之間清空資料列。
  const { db, DELAY_DB } = openTestDb();
  const gateRows = () => { try { return db.prepare('SELECT uid_hash, window_ms, n FROM plus_sync_gate').all(); } catch { return null; } };
  const statusFrom = (ua) => new Request('https://railisland.tw/api/plus-status', {
    headers: { Authorization: `Bearer ${'x'.repeat(900)}`, 'cf-connecting-ip': '203.0.113.13', ...(ua ? { 'User-Agent': ua, 'X-Rail-Sync-Version': '2' } : {}) },
  });
  const send = async (ua, d1, times = 3) => {
    const out = [];
    for (let i = 0; i < times; i += 1) {
      resetIo();
      const response = await worker.fetch(statusFrom(ua), ENV(d1 === undefined ? {} : { DELAY_DB: d1 }), {});
      out.push({ status: response.status, body: await response.json(), firestore: callsTo('firestore.googleapis.com').length, writes: firestoreWrites().length });
    }
    return out;
  };
  const uidHash = createHash('sha256').update(UID).digest('hex');
  for (const ua of ['RailIsland-Android Mobile', 'RailIsland-iOS Mobile']) {
    if (gateRows()) db.exec('DELETE FROM plus_sync_gate');
    const [first, second, third] = await send(ua, DELAY_DB);
    check([first, second].every(r => r.status === 200 && r.body.cloudSyncReady === true && r.writes === 1),
      `${ua} 前兩發照常寫資格文件、cloudSyncReady:true（iOS 寫回後多的那一發不會被擋）`, JSON.stringify({ first, second }));
    check(third.status === 200 && third.body.active === true && third.body.cloudSyncReady === false && third.firestore === 0,
      `${ua} 同一 uid 第三發：照樣回 active:true，但 cloudSyncReady:false、一發 Firestore 都沒有`, JSON.stringify(third));
    const rows = gateRows();
    check(rows && rows.length === 1 && rows[0].uid_hash === uidHash && rows[0].n === 3 && !JSON.stringify(rows).includes(UID),
      `${ua} D1 只有一列：鍵是 uid 的 SHA-256（不存 uid 本身），n=3`, JSON.stringify(rows));
  }
  {
    // 過了 10 秒窗：同一個 uid 從頭算，第一發又能寫。
    const realNow = Date.now;
    const shifted = realNow() + 10_001;
    Date.now = () => shifted;
    try {
      const [later] = await send('RailIsland-Android Mobile', DELAY_DB, 1);
      const rows = gateRows();
      check(later.body.cloudSyncReady === true && later.writes === 1 && rows?.[0]?.n === 1 && rows?.[0]?.window_ms === shifted,
        '冷卻後過了 10 秒：同一 uid 重開一個窗（n=1），照常寫', JSON.stringify({ later, rows }));
    } finally { Date.now = realNow; }
  }
  {
    if (gateRows()) db.exec('DELETE FROM plus_sync_gate');
    const [, , third] = await send('', DELAY_DB);
    check(third.body.cloudSyncReady === true && third.writes === 1 && (gateRows() || []).length === 0,
      '網頁（沒有原生 UA）連三發都寫、不碰 D1', JSON.stringify({ third, rows: gateRows() }));
  }
  {
    const broken = { prepare() { throw new Error('D1 unavailable'); } };
    const [, , third] = await send('RailIsland-Android Mobile', broken);
    check(third.body.cloudSyncReady === true && third.writes === 1, 'D1 拋例外 ⇒ fail-open，照常寫', JSON.stringify(third));
    const [, , unbound] = await send('RailIsland-Android Mobile', undefined);
    check(unbound.body.cloudSyncReady === true && unbound.writes === 1, '沒有 DELAY_DB（本機、舊設定）⇒ 照常寫', JSON.stringify(unbound));
    db.exec('DROP TABLE IF EXISTS plus_sync_gate');   // 表不在了：只有出錯時重設建表旗標，下一發才會重建
    const [, , healed] = await send('RailIsland-Android Mobile', DELAY_DB);
    check(healed.body.cloudSyncReady === false && healed.firestore === 0 && gateRows()?.[0]?.n === 3,
      'D1 出錯之後表不見了：建表旗標已重設，重新建表、冷卻照樣生效', JSON.stringify({ healed, rows: gateRows() }));
  }
}

section(SECTIONS[13]);
{
  // 舊版原生 App 同步會清掉本機路段：沒帶夠新 X-Rail-Sync-Version 的原生 App 只回答資格，cloudSyncReady:false，
  // 不碰 Firestore、不碰 D1，同步就走不到寫回。App 只在 true 時做交易。
  let d1Touched = 0;
  const d1Spy = { prepare() { d1Touched += 1; throw new Error('D1 不該被碰'); } };
  const ask = async ({ ua, version, sandboxBuild, sandboxOnly = false }) => {
    resetIo();
    if (sandboxOnly) rcBody = { items: [baseSubscription({ environment: 'sandbox' })] };
    d1Touched = 0;
    const response = await worker.fetch(new Request('https://railisland.tw/api/plus-status', {
      headers: {
        Authorization: `Bearer ${'x'.repeat(900)}`, 'cf-connecting-ip': '203.0.113.14',
        ...(ua ? { 'User-Agent': ua } : {}),
        ...(version === undefined ? {} : { 'X-Rail-Sync-Version': version }),
        ...(sandboxBuild ? { 'X-Rail-Plus-Sandbox-Build': sandboxBuild } : {}),
      },
    }), ENV({ DELAY_DB: d1Spy }), {});
    return { status: response.status, body: await response.json(), firestore: callsTo('firestore.googleapis.com').length, writes: firestoreWrites().length, d1: d1Touched };
  };
  for (const ua of ['RailIsland-Android Mobile', 'RailIsland-iOS Mobile']) {
    for (const version of [undefined, '', '1', 'abc']) {
      const old = await ask({ ua, version });
      check(old.status === 200 && old.body.active === true && old.body.environment === 'production'
          && old.body.cloudSyncReady === false && old.firestore === 0 && old.d1 === 0,
        `${ua} 版本 ${version === undefined ? '沒帶' : JSON.stringify(version)}：照樣回 active:true，但 cloudSyncReady:false、不碰 Firestore 與 D1`, JSON.stringify(old));
    }
    for (const version of ['2', '3']) {
      const current = await ask({ ua, version });
      check(current.body.cloudSyncReady === true && current.writes === 1 && current.d1 === 1,
        `${ua} 版本 ${version}：放行，照常寫資格文件，也照常過冷卻`, JSON.stringify(current));
    }
    const review = await ask({ ua, sandboxBuild: '230', sandboxOnly: true });
    check(review.body.active === true && review.body.environment === 'sandbox' && review.body.cloudSyncReady === true,
      `${ua} 送審中的舊包走 Sandbox：沒帶版本也放行，審查員買完同步得動`, JSON.stringify(review));
    const production = await ask({ ua, sandboxBuild: '230' });
    check(production.body.environment === 'production' && production.body.cloudSyncReady === false && production.firestore === 0,
      `${ua} 同一顆舊包的正式資格：帶 sandbox 標頭也一樣擋`, JSON.stringify(production));
  }
  const web = await ask({});
  check(web.body.cloudSyncReady === true && web.writes === 1 && web.d1 === 0, '網頁（沒有原生 UA）沒帶版本：不受影響', JSON.stringify(web));
  const shell = await ask({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' });
  check(shell.body.cloudSyncReady === true && shell.writes === 1, '舊 Capacitor 殼（WebView UA）沒帶版本：不受影響', JSON.stringify(shell));
}

globalThis.fetch = realFetch;

SECTION = '(收尾)';
const missing = SECTIONS.filter(name => !seen.get(name));
check(missing.length === 0, '每個宣告過的段落都真的跑過至少一條判準',
  missing.length ? `沒跑到：${missing.join('、')}` : SECTIONS.map(s => `${s}=${seen.get(s)}`).join(' '));
console.log(`\n──────── ${fails ? `${fails} 條 FAIL` : '全部 PASS'} ────────`);
process.exit(fails ? 1 : 0);
