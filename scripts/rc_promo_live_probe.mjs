// 7 天島民證的 RevenueCat 實測（契約 9.1；2026-12-08 A 線）。🔴 會對正式 RevenueCat 專案送出、再撤銷一個 promotional 資格：
// 只有使用者說 go 才跑，而且用使用者自己的測試帳號（沒有付費通行證的那個 Firebase uid——有付費的帳號 RevenueCat 可能不再送）。
//
// 它驗的是 worker.js 的判讀跟正式 RevenueCat 對得上（離線測試的替身是照文件寫的）：
//   1. 送之前：passRedeemStatus 讀得到（paid／promoUntil）。
//   2. rcGrantPromo 送 7 天（worker.js 同一支）→ 2xx。
//   3. /subscriptions 原始回應裡多一筆 store 'promotional'、gives_access true、environment production、ends_at ≈ 送的 expires_at，掛著 plus。
//   4. 送之後：passRedeemStatus 的 paid 不變（島民證不算付費）、promoUntil 跟 expires_at 差兩小時內。
//   5. 撤銷（revoke_granted_entitlement）→ 2xx；再讀 promoUntil 回 0。
//   6. expires_at 已經過去（1 小時前）時 RevenueCat 回什麼：狀態碼與本文照印；不該因此開出一筆 gives_access 的。之後一律撤銷清乾淨。
//   7. 同一個 customer 並發送兩次（同一個 expires_at）回什麼：兩個狀態碼照印；有資格的 promotional 最晚到期仍 ≈ expires_at
//      （沒有疊成 14 天）。worker.js 的 PASS_PROMO_MATCH_MS 與契約 9.1「重送同一個 expires_at 不會多給」都是這一項沒實測前的假設。之後撤銷。
//   （6、7 是主線伺服器複審 12-08 晚加的；只加進腳本，跑不跑等使用者 go。）
// 環境變數：REVENUECAT_PROJECT_ID、REVENUECAT_V2_SECRET_KEY、REVENUECAT_PLUS_ENTITLEMENT_ID（entl…），可選 REVENUECAT_ENTITLEMENT（預設 plus）。
// 跑法：node scripts/rc_promo_live_probe.mjs --uid <Firebase uid> --go
// 不認得的參數一律拒絕；沒帶 --go 只印要做什麼就結束。
import { _bounty } from '../worker.js';

globalThis.caches = { default: { match: async () => undefined, put: async () => {} } };
const args = process.argv.slice(2);
let uid = '', go = false;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--uid') uid = args[++i] || '';
  else if (args[i] === '--go') go = true;
  else { console.error(`不認得的參數：${args[i]}`); process.exit(2); }
}
const env = {
  REVENUECAT_PROJECT_ID: process.env.REVENUECAT_PROJECT_ID, REVENUECAT_V2_SECRET_KEY: process.env.REVENUECAT_V2_SECRET_KEY,
  REVENUECAT_PLUS_ENTITLEMENT_ID: process.env.REVENUECAT_PLUS_ENTITLEMENT_ID, REVENUECAT_ENTITLEMENT: process.env.REVENUECAT_ENTITLEMENT || 'plus',
};
const missing = Object.entries(env).filter(([, v]) => !v).map(([k]) => k);
if (!uid || missing.length) { console.error(`缺：${[!uid && '--uid', ...missing].filter(Boolean).join('、')}`); process.exit(2); }
if (!go) { console.log(`會對 RevenueCat 專案 ${env.REVENUECAT_PROJECT_ID} 的 customer ${uid} 送 7 天 promotional、讀回、撤銷。要跑請加 --go。`); process.exit(0); }

const R = [];
const check = (name, pass, detail = '') => { R.push(pass); console.log(`${pass ? '  ok ' : 'FAIL '} ${name}${detail ? ' — ' + detail : ''}`); };
const rcBase = `https://api.revenuecat.com/v2/projects/${encodeURIComponent(env.REVENUECAT_PROJECT_ID)}/customers/${encodeURIComponent(uid)}`;
const rcHeaders = { Authorization: `Bearer ${env.REVENUECAT_V2_SECRET_KEY}`, Accept: 'application/json', 'content-type': 'application/json' };
const rawSubs = async () => (await (await fetch(`${rcBase}/subscriptions?environment=production&limit=100`, { headers: rcHeaders })).json()).items || [];
const sleep = ms => new Promise(r => setTimeout(r, ms));

const before = await _bounty.passRedeemStatus(env, uid);
check('1 送之前讀得到狀態', !!before, JSON.stringify(before));
if (before && before.promoUntil > Date.now()) { console.error('這個帳號現在已有島民證，先撤銷或等它到期再測'); process.exit(1); }
const expiresAt = Date.now() + 7 * 86400e3;
const sent = await _bounty.rcGrantPromo(env, uid, expiresAt);
check('2 送 7 天 → 2xx', sent === true);
await sleep(3000);
const promos = (await rawSubs()).filter(s => s.store === 'promotional');
console.log('   /subscriptions 裡的 promotional：', JSON.stringify(promos.map(s => ({ id: s.id, store: s.store, environment: s.environment, gives_access: s.gives_access,
  status: s.status, ends_at: s.ends_at, current_period_ends_at: s.current_period_ends_at, product_id: s.product_id,
  entitlements: s.entitlements && s.entitlements.items && s.entitlements.items.map(e => e.lookup_key) })), null, 1));
const live = promos.find(s => s.gives_access === true);
check('3 有一筆 promotional、gives_access、production、掛 plus', !!live && live.environment === 'production'
  && !!(live.entitlements && live.entitlements.items || []).find(e => e.lookup_key === env.REVENUECAT_ENTITLEMENT));
const endOf = s => Number.isFinite(s.ends_at) ? s.ends_at : s.current_period_ends_at;
check('3b 到期 ≈ 送的 expires_at（兩小時內）', !!live && Math.abs(endOf(live) - expiresAt) <= 2 * 3600e3, live ? `${endOf(live)} vs ${expiresAt}` : '');
const after = await _bounty.passRedeemStatus(env, uid);
check('4 送之後 paid 不變（島民證不算付費）', !!after && !!before && after.paid === before.paid, JSON.stringify(after));
check('4b promoUntil 跟 expires_at 差兩小時內', !!after && Math.abs(after.promoUntil - expiresAt) <= 2 * 3600e3);
const rv = await fetch(`${rcBase}/actions/revoke_granted_entitlement`, { method: 'POST', headers: rcHeaders,
  body: JSON.stringify({ entitlement_id: env.REVENUECAT_PLUS_ENTITLEMENT_ID }) });
check('5 撤銷 → 2xx', rv.ok, String(rv.status));
await sleep(3000);
const end = await _bounty.passRedeemStatus(env, uid);
check('5b 撤銷後 promoUntil 回 0', !!end && end.promoUntil === 0, JSON.stringify(end));

// 6：expires_at 已經過去
const grantRaw = async exp => {
  const r = await fetch(`${rcBase}/actions/grant_entitlement`, { method: 'POST', headers: rcHeaders,
    body: JSON.stringify({ entitlement_id: env.REVENUECAT_PLUS_ENTITLEMENT_ID, expires_at: exp }) });
  return { status: r.status, body: (await r.text()).slice(0, 400) };
};
const revoke = async () => (await fetch(`${rcBase}/actions/revoke_granted_entitlement`, { method: 'POST', headers: rcHeaders,
  body: JSON.stringify({ entitlement_id: env.REVENUECAT_PLUS_ENTITLEMENT_ID }) })).status;
const livePromos = async () => (await rawSubs()).filter(s => s.store === 'promotional' && s.gives_access === true);
const past = await grantRaw(Date.now() - 3600e3);
console.log('   6 過去的 expires_at 送出去：', JSON.stringify(past));
await sleep(3000);
const pastLive = await livePromos();
check('6 expires_at 已經過去：沒有開出 gives_access 的 promotional', pastLive.length === 0, JSON.stringify(pastLive.map(s => ({ id: s.id, ends_at: endOf(s) }))));
console.log('   6 清掉：revoke →', await revoke());
await sleep(3000);
// 7：同一個 customer 並發兩發、同一個 expires_at
const exp7 = Date.now() + 7 * 86400e3;
const both = await Promise.all([grantRaw(exp7), grantRaw(exp7)]);
console.log('   7 並發兩發：', JSON.stringify(both));
await sleep(3000);
const live7 = await livePromos();
const end7 = Math.max(0, ...live7.map(endOf));
console.log('   7 有資格的 promotional：', JSON.stringify(live7.map(s => ({ id: s.id, ends_at: endOf(s) }))));
check('7 並發兩發：至少一發 2xx、最晚到期仍 ≈ expires_at（兩小時內，沒有疊成 14 天）',
  both.some(x => x.status >= 200 && x.status < 300) && Math.abs(end7 - exp7) <= 2 * 3600e3, `${end7} vs ${exp7}`);
console.log('   7 清掉：revoke →', await revoke());
await sleep(3000);
const clean = await _bounty.passRedeemStatus(env, uid);
check('7b 清掉之後 promoUntil 回 0', !!clean && clean.promoUntil === 0, JSON.stringify(clean));
const bad = R.filter(x => !x).length;
console.log(bad ? `\n${bad} 項 FAIL（把整段輸出貼回 A 線交接）` : '\n全部 ok');
process.exit(bad ? 1 : 0);
