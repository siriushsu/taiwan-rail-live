// 驗「高成本端點的節流真的擋在 outbound fetch 之前」（稽核 2026-07-26）。
//
// 為什麼判準是「有沒有打上游」而不是「回不回 429」：
// /api/delay-history 與 /api/account-delete 在判斷 token 有沒有效之前，就已經對
// Firebase identitytoolkit 發出一次 fetch。也就是說隨便一串垃圾 Bearer 都能逼我們打上游一次，
// 是不需要任何憑證的配額放大。節流若加在那兩發 fetch 後面，429 會照回、上游照樣被打爆——
// 所以只斷言狀態碼等於沒驗到重點，一定要數 fetch 次數。
//
// 用法：node scripts/verify_rate_limit.mjs
import { _rateLimit } from '../worker.js';

const { rateLimited, delayHistory, deleteAccountData } = _rateLimit;
let fails = 0;
const check = (ok, msg) => { if (!ok) fails++; console.log(`  ${ok ? 'PASS' : '❌FAIL'}  ${msg}`); };

// ── 替身 ────────────────────────────────────────────────────────────────────
let upstream = [];                       // 每一發 outbound fetch 的網址
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => { upstream.push(String(url)); return new Response('{}', { status: 500 }); };
globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };

const limiter = (blocked) => ({ limit: async () => ({ success: !blocked }) });
const ENV = (over = {}) => ({
  FIREBASE_WEB_API_KEY: 'k', REVENUECAT_PROJECT_ID: 'p', REVENUECAT_V2_SECRET_KEY: 's',
  DELAY_DB: { prepare: () => ({ bind: () => ({ all: async () => ({ results: [] }) }), first: async () => ({ m: '2026-07-25' }) }) },
  ...over,
});
const req = (path, method = 'GET') => new Request('https://railisland.tw' + path, {
  method, headers: { Authorization: 'Bearer ' + 'x'.repeat(900), 'cf-connecting-ip': '203.0.113.9' },
});

// ── 1. rateLimited 本身：fail-open 契約 ─────────────────────────────────────
console.log('\n===== rateLimited 契約 =====');
check(await rateLimited(undefined, req('/')) === false, 'binding 不存在 → 放行（fail-open，不讓限流服務缺席就整站 429）');
check(await rateLimited({}, req('/')) === false, 'binding 形狀不對 → 放行');
check(await rateLimited({ limit: async () => { throw new Error('down'); } }, req('/')) === false, '限流服務丟例外 → 放行');
check(await rateLimited(limiter(true), req('/')) === true, '額度用完 → 擋');
check(await rateLimited(limiter(false), req('/')) === false, '額度還有 → 放行');
// 2026-07-29 稽核：唯讀端點 fail-open、寫入端點 fail-closed，兩種相反的預設放在一起看才不會被
// 後人「統一一下」改掉。理由的不對稱在於後果：唯讀端點誤擋真人 vs 寫入端點在限流器故障期間
// 完全沒有上限。實際用 failClosed=true 的是 bountyClaim／bountySubmit（見 verify_bounty_api L6）。
const boom = { limit: async () => { throw new Error('down'); } };
check(await rateLimited(boom, req('/'), true) === true, '限流服務丟例外 ＋ failClosed → 擋（寫入端點的預設，與上一條刻意相反）');
check(await rateLimited(undefined, req('/'), true) === false, 'binding 不存在 ＋ failClosed → 仍放行（沒綁 binding 是設定狀態，不是故障）');
check(await rateLimited(limiter(false), req('/'), true) === false, '額度還有 ＋ failClosed → 放行（failClosed 不會變成一律擋）');

// ── 1b. 節流的鍵：IPv6 只取前 64 位元（2026-12-08）────────────────────────────
// 判準看「送進 limit() 的鍵」：同一段 /64 的不同位址要落在同一個鍵，不同 /64 要分開。期望值是這裡手寫的字串，不呼叫實作去算。
console.log('\n===== 節流的鍵 =====');
const { rateLimitKey } = _rateLimit;
const keyOf = async ip => {
  const seen = [];
  const headers = ip == null ? {} : { 'cf-connecting-ip': ip };
  await rateLimited({ limit: async ({ key }) => { seen.push(key); return { success: true }; } }, new Request('https://railisland.tw/', { headers }));
  return seen[0];
};
const sameKey = async (ips, want) => { const got = []; for (const ip of ips) got.push(await keyOf(ip)); return got.every(k => k === want) ? true : got.join(' / '); };
let got = await sameKey(['2001:db8:12:3400:1::1', '2001:db8:12:3400:ffff:ffff:ffff:ffff', '2001:0DB8:0012:3400::', '2001:db8:12:3400:0:0:0:9'], '2001:db8:12:3400::/64');
check(got === true, `同一段 /64 的四種寫法（含大寫、補零、省略）→ 同一個鍵 2001:db8:12:3400::/64${got === true ? '' : '（實際 ' + got + '）'}`);
check(await keyOf('2001:db8:12:3401::1') === '2001:db8:12:3401::/64' && await keyOf('2001:db8:12:3401::1') !== await keyOf('2001:db8:12:3400::1'),
  '隔壁那段 /64 → 另一個鍵（不會把整個 /48 併成一桶）');
check(await keyOf('::1') === '0:0:0:0::/64' && await keyOf('2001:db8::') === '2001:db8:0:0::/64', '開頭或結尾省略的寫法照樣展開');
check(await keyOf('203.0.113.9') === '203.0.113.9' && await keyOf('198.51.100.200') === '198.51.100.200', 'IPv4 原樣當鍵（行為不變）');
check(await keyOf('::ffff:203.0.113.9') === '203.0.113.9' && await keyOf('::ffff:cb00:7109') === '203.0.113.9', 'IPv4 對映位址的兩種寫法 → 跟那個 IPv4 同一個鍵');
check(await keyOf('64:ff9b::203.0.113.9') === '64:ff9b:0:0::/64', '尾端內嵌 IPv4 的 IPv6 位址照 IPv6 取前 64 位元');
check(await keyOf(null) === '0.0.0.0', '沒有來源位址的請求 → 0.0.0.0（行為不變）');
for (const bad of ['2001:db8::1::2', '1:2:3:4:5:6:7', '1:2:3:4:5:6:7:8:9', 'gggg::1', '::ffff:999.1.1.1', '2001:db8:12:3400:1::1%eth0'])
  check(rateLimitKey(bad) === bad, `看不懂的字串原樣當鍵 — ${bad}`);

// ── 1c. 全站每日總量（dayBudgetTake）─────────────────────────────────────────
console.log('\n===== 全站每日總量 =====');
{
  let touched = 0;
  const db = { prepare() { touched++; throw new Error('不該讀寫 D1'); } };
  check(await _rateLimit.dayBudgetTake({ DELAY_DB: db }, 'selftest', 10, 5) === false && touched === 0,
    '單一筆就比整天的上限大 → 不收，也不讀寫 D1（當天第一筆也不例外）');
}

// ── 2. /api/delay-history ───────────────────────────────────────────────────
console.log('\n===== /api/delay-history =====');
upstream = [];
let r = await delayHistory(req('/api/delay-history?train=1234'), ENV({ AUTH_LIMITER: limiter(true) }));
check(r.status === 429, `被擋時回 429（實際 ${r.status}）`);
check(upstream.length === 0, `被擋時一發上游都沒打（實際 ${upstream.length} 發：${upstream.join(', ') || '無'}）`);

upstream = [];
r = await delayHistory(req('/api/delay-history?train=1234'), ENV({ AUTH_LIMITER: limiter(false) }));
check(r.status !== 429, `額度還有時不會被誤擋（實際 ${r.status}）`);
check(upstream.length === 1 && upstream[0].includes('identitytoolkit'),
  `放行時才會走到 Firebase 驗證（實際 ${upstream.length} 發）— 證明上面那個 0 是節流擋下的，不是這條路本來就不打上游`);

upstream = [];
r = await delayHistory(req('/api/delay-history?train=@@bad@@'), ENV({ AUTH_LIMITER: limiter(false) }));
check(r.status === 400 && upstream.length === 0, '車次格式不合先擋掉，不浪費額度也不打上游');

// ── 3. /api/account-delete ──────────────────────────────────────────────────
console.log('\n===== /api/account-delete =====');
upstream = [];
r = await deleteAccountData(req('/api/account-delete', 'POST'), ENV({ DELETE_LIMITER: limiter(true) }));
check(r.status === 429, `被擋時回 429（實際 ${r.status}）`);
check(upstream.length === 0, `被擋時一發上游都沒打（實際 ${upstream.length} 發）`);

upstream = [];
r = await deleteAccountData(req('/api/account-delete', 'POST'), ENV({ DELETE_LIMITER: limiter(false) }));
check(upstream.length === 1 && upstream[0].includes('identitytoolkit'),
  `放行時才會走到 Firebase 驗證（實際 ${upstream.length} 發）`);

upstream = [];
r = await deleteAccountData(req('/api/account-delete', 'GET'), ENV({ DELETE_LIMITER: limiter(false) }));
check(r.status === 405 && upstream.length === 0, 'GET 先擋在 405，不打上游');

globalThis.fetch = realFetch;
console.log(`\n===== ${fails === 0 ? '全部通過' : fails + ' 項失敗'} =====`);
process.exit(fails ? 1 : 0);
