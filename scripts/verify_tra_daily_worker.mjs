// /api/tra-daily-trains 的 worker 側驗收:直接把 worker.js 載進 Node,上游指向本機 fixture server。
//
// 為什麼要 fixture 而不是只打真的 ODS:要驗的是「上游壞掉時我們怎麼辦」——清單頁沒有今天、
// 逐日檔車次為空、逐日檔 500——這三種真實上游不會配合演出。真上游另跑一次冒煙(見檔尾 SMOKE=1)。
//
// TRA_DAILY_TTL_MS_OVERRIDE=0 讓每次呼叫都重抓,否則 30 分鐘的 mem 會讓第 2 個情境之後全部走快取,
// 「上游掛掉退回舊名冊」那條分支永遠測不到(批次 1 學到的:等 TTL 到期不是辦法)。
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// 會真的把 body 讀出來存起來的假快取。真 Workers 的 cache.put 也會讀 body,
// 用「永遠回 undefined、put 什麼都不做」的假物件,等於整條快取路徑一次都沒被執行過。
const putLog = [];
globalThis.caches = { default: {
  match: async () => undefined,                       // 保持 miss,讓每個情境都走完整路徑
  put: async (_k, res) => { putLog.push(await res.text()); },
} };
const worker = (await import(path.join(ROOT, 'worker.js'))).default;

let fail = 0;
const ck = (ok, m) => { console.log((ok ? '  ✓ ' : '  ✗ ') + m); if (!ok) fail++; };

// ── SMOKE=1:不套任何 override,直接打真的臺鐵 ODS,證明「網址、解析、上游可達」在現實中成立。
// fixture 驗的是壞掉時的行為,這一段驗的是好的時候真的通——兩邊都要,少一邊就是只驗了替身。
if (process.env.SMOKE === '1') {
  const t0 = Date.now(), TODAY = new Date(t0 + 8 * 3600e3).toISOString().slice(0, 10);
  const r = await worker.fetch(new Request('https://localhost/api/tra-daily-trains'), {});
  const b = await r.json();
  ck(r.status === 200, `真 ODS → ${r.status}(${Date.now() - t0}ms)` + (r.status !== 200 ? ' ' + JSON.stringify(b).slice(0, 120) : ''));
  if (r.status === 200) {
    ck(b.date === TODAY, `date=${b.date} 是台北今日`);
    ck(b.count >= 700 && b.count <= 1200, `車次數 ${b.count} 落在台鐵一天的合理量級`);
    ck(b.count === b.trains.length, `count 與 trains 長度一致`);
    ck(/^\d{4}-\d{2}-\d{2} /.test(b.updateTime || ''), `官方 UpdateTime=${b.updateTime}`);
    ck(new Set(b.trains).size === b.trains.length, `車次無重複`);
    ck(JSON.stringify(b).length < 20000, `回應 ${JSON.stringify(b).length} bytes(官方原始檔是 2MB)`);
  }
  console.log(fail ? `\nFAIL ${fail}` : '\n✅ 真 ODS 冒煙通過');
  process.exit(fail ? 1 : 0);
}

// ── fixture server:mode 由外部變數切換,一台 server 演完所有上游情境 ──
// 時鐘固定:名冊會隨日期變(補登的加開車、途中終止的車),用真實時間跑,換一天班數就對不上。
// 選的這天兩份名單都沒有;台北 07:30 在 UTC 還是前一天,順便守住「今日」用的是台北日期。
// 後面的情境只能把時鐘往後撥:往回撥會早於 worker 記憶體的抓取時間,它就不重抓。
const TODAY = '2026-08-18';
let mode = 'ok', clock = TODAY + 'T07:30:00+08:00';
const RealDate = Date;
const RID = 'deadbeef0123456789abcdef01234567';
const mkDay = (n, upd) => JSON.stringify({
  UpdateTime: upd,
  TrainInfos: Array.from({ length: n }, (_, i) => ({ Train: String(1000 + i), Type: '1', TimeInfos: [] })),
});
const srv = createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/list') {
    if (mode === 'list-no-today') {
      // 真實清單頁的形狀,但今天那筆不在(官方尚未發布/清單頁改版)
      return res.end(`<a href="/x/exceptionDataResource/${RID}">20991231.json</a>`);
    }
    if (mode === 'list-500') { res.statusCode = 500; return res.end('boom'); }
    return res.end(`<td><a href="/x/exceptionDataResource/${RID}">${clock.slice(0, 10).replace(/-/g, '')}.json</a></td>` +
      `<td><a href="/x/exceptionDataResource/aaaa1111bbbb2222cccc3333dddd4444">20991231.json</a></td>`);
  }
  if (u.pathname.startsWith('/day/')) {
    if (mode === 'day-500') { res.statusCode = 500; return res.end('boom'); }
    if (mode === 'day-empty') return res.end(JSON.stringify({ UpdateTime: 'x', TrainInfos: [] }));
    if (mode === 'terminated') { const d = JSON.parse(mkDay(119, 'x')); d.TrainInfos.push(...['132', '134', '3117', '3118', '3122'].map(Train => ({ Train }))); return res.end(JSON.stringify(d)); }
    return res.end(mkDay(120, '2026-08-18 14:38:08'));
  }
  res.statusCode = 404; res.end('nope');
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + srv.address().port;
const ENV = {
  TRA_ODS_LIST_URL_OVERRIDE: base + '/list',
  TRA_ODS_DAY_URL_OVERRIDE: base + '/day/',
  TRA_DAILY_TTL_MS_OVERRIDE: '0',
};
const call = async () => {
  const ms = RealDate.parse(clock);
  globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(ms); } static now() { return ms; } };
  try {
    const r = await worker.fetch(new Request('https://localhost/api/tra-daily-trains'), ENV);
    return { status: r.status, cc: r.headers.get('cache-control'), body: await r.json() };
  } finally { globalThis.Date = RealDate; }
};

console.log(`時鐘固定在 ${clock}｜fixture ${base}`);

// W1 清單頁沒有今天 → 502(此時 mem 還是空的,沒有舊值可退)
mode = 'list-no-today';
let r = await call();
ck(r.status === 502 && /沒有 \d{8}/.test(r.body.error || ''), `清單頁沒有今天 → 502「${r.body.error}」`);

// W2 逐日檔車次為空 → 502,且**不可**寫進 mem(下一個情境會證明)
mode = 'day-empty';
r = await call();
ck(r.status === 502 && /為空/.test(r.body.error || ''), `逐日檔車次為空 → 502「${r.body.error}」`);

// W3 正常
mode = 'ok';
r = await call();
const good = r.body;
ck(r.status === 200, `正常 → 200`);
ck(good.date === TODAY, `date=${good.date} 是台北今日`);
ck(good.count === 120 && good.trains.length === 120, `count=${good.count} 與 trains 長度一致`);
ck(good.updateTime === '2026-08-18 14:38:08', `updateTime 原樣帶出=${good.updateTime}`);
ck(good.trains[0] === '1000' && typeof good.trains[0] === 'string', `車次是字串「${good.trains[0]}」`);
ck(/s-maxage=1800/.test(r.cc || ''), `快取標頭 ${r.cc}`);
// 🔴 2026-08-20 正式站實測到的 bug:原本是 `edge.put(key, res.clone())` 然後 `return res`,
// clone 是把同一條 body 串流【分流】給兩個讀者 ⇒ 冷啟填快取後緊接著的請求會拿到半寫入的空 body
// (實測 151ms 後那一發回空字串,前端 JSON.parse 失敗、停駛偵測整輪靜默不生效)。
// 這兩條守的是「交給快取的那份與回給使用者的那份,都是完整且相同的內容」。
{
  const cached = putLog[putLog.length - 1];
  ck(!!cached && cached.length > 0, `交給快取的 body 非空(${cached ? cached.length : 0} bytes)`);
  let parsed = null; try { parsed = JSON.parse(cached); } catch (e) {}
  ck(parsed && parsed.count === 120 && parsed.trains.length === 120,
    `交給快取的 body 是完整的同一份(count=${parsed ? parsed.count : '解析失敗'})`);
  ck(cached === JSON.stringify(r.body), `快取那份與回給使用者那份逐字相同`);
}

// W4 上游逐日檔 500 → 退回同日舊名冊(200),內容逐字相同
mode = 'day-500';
r = await call();
ck(r.status === 200 && JSON.stringify(r.body) === JSON.stringify(good), `上游 500 → 退回同日舊名冊(內容逐字相同)`);
ck(/s-maxage=300/.test(r.cc || ''), `退舊值時快取只給 5 分鐘:${r.cc}`);

// W5 清單頁 500 → 一樣退舊值
mode = 'list-500';
r = await call();
ck(r.status === 200 && r.body.count === 120, `清單頁 500 → 仍退回舊名冊`);

// W6 空名冊沒有污染快取:回到 day-empty,應該仍然退**舊的好名冊**而不是空的
mode = 'day-empty';
r = await call();
ck(r.status === 200 && r.body.count === 120, `空回應沒有污染 mem(仍是 120 班,不是 0 班)`);

// W7 途中終止運轉的車(TRA_TERMINATED):只在指定營運日從名冊拿掉,而且換一把快取鍵
{
  const keys = [], put = caches.default.put;
  caches.default.put = async (k, res) => { keys.push(new URL(k.url).search); return put(k, res); };
  mode = 'terminated';
  clock = '2026-12-26T16:40:00+08:00'; const on = await call();
  clock = '2026-12-27T08:00:00+08:00'; const next = await call();
  clock = '2026-12-28T08:00:00+08:00'; const after = await call();
  const has = (r, no) => r.body.trains.includes(no);
  ck(on.body.count === 123 && !has(on, '132') && ['134', '3117', '3118', '3122'].every(n => has(on, n)), `12/26 名冊沒有 132、其他車都在(${on.body.count} 班)`);
  ck(has(next, '132') && !has(next, '3117') && !has(next, '3122'), `12/27 的 132 照常,3117、3122 不在名冊上(${next.body.count} 班)`);
  // 只停駛前半段的車(TRA_LATE_START):車次留在名冊,另外告訴前端從哪一站開始
  ck(has(next, '3118') && JSON.stringify(next.body.lateStart) === '[{"no":"3118","from":"嘉義"}]', `12/27 的 3118 留在名冊,從嘉義開始(${JSON.stringify(next.body.lateStart)})`);
  ck(['132', '3117', '3118', '3122'].every(n => has(after, n)) && !('lateStart' in on.body) && !('lateStart' in after.body), `12/28 四班都照常,沒有停駛的日子不多帶欄位`);
  ck(keys[0] === '?off=132' && keys[1] === '?off=3117,3122,3118-%E5%98%89%E7%BE%A9' && keys[2] === '', `快取鍵跟著名單變(${JSON.stringify(keys)})`);
  caches.default.put = put;
}

srv.close();
// 🔴 結構性斷言。上面那三條在 Node 裡對「舊的 clone 寫法」也會通過——Node 的 clone 分流是好的,
// 測不出 Workers 執行期的行為。真正擋得住回歸的是「原始碼裡不准再出現那個寫法」:
// 交給 cache.put 的必須是獨立造出來的 Response,不能是回給使用者那顆的 clone。
{
  const src = readFileSync(new URL('../worker.js', import.meta.url), 'utf8');
  const raw = src.slice(src.indexOf('async function traDailyTrains'),
                        src.indexOf('async function thsrSchedule'));
  // 🔴 先把註解剝掉再比對。第一版沒剝,結果比中的是【我自己寫在註解裡的那句反例】
  // (「不可以用 edge.put(cacheKey, res.clone())」),程式碼其實早就改對了 ⇒ 假紅。
  const fn = raw.split('\n').filter(l => !/^\s*\/\//.test(l)).join('\n');
  ck(fn.length > 200, `抓得到 traDailyTrains 函式本體(剝註解後 ${fn.length} bytes)`);
  ck(/clone\(\)/.test(raw) && !/clone\(\)/.test(fn), '註解確實被剝掉了(反例句子只在註解裡)');
  ck(!/edge\.put\([^)]*\.clone\(\)/.test(fn),
    '沒有把回給使用者那顆的 clone 交給快取(clone 會分流同一條 body 串流)');
  ck(/const body = JSON\.stringify/.test(fn) && /await edge\.put\(cacheKey, mk\(\)\)/.test(fn),
    '走的是「body 先定成不可變字串、再各造兩個獨立 Response」');
}

console.log(fail ? `\nFAIL ${fail}` : '\n✅ worker 側全部通過');
process.exit(fail ? 1 : 0);
