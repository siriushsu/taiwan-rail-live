#!/usr/bin/env node
// 官方資訊每日巡檢(偵測層)。**純唯讀、零判斷**——只回答「什麼變了、變多少」,
// 不回答「該怎麼辦」。判斷交給排程任務(processing layer)的模型,判斷結果一律先停下來等人確認。
//
// 起因:2026-08-01 三鶯線營運時段由 10:00-20:00 延長為 08:00-22:00,事後是看到新聞才想起來更新的。
//   同一輪順手實測發現破口更大:data/tdx/*.json 是 2026-07-16 手動抓的快照,凍在 repo 裡,
//   當天北捷 684 筆記錄已有 265 筆班表實質不同(R02 平日下行 55→58 班)——網站跑著兩週前的班表。
//
// 用法:
//   node scripts/watch_official.mjs                 # 巡檢並回報(不寫基準)
//   node scripts/watch_official.mjs --accept        # 把當前現況收為新基準(處理完變動後跑)
//   node scripts/watch_official.mjs --json <path>   # 另外寫一份機器可讀報告
//   node scripts/watch_official.mjs --only tdx|news|tra|thsr|afr|trtc
// 離開碼:0=無變動 10=有變動待處理 1=探針自己壞了(網路/憑證/解析)
//
// 基準存 .cache/watch/state.json(.gitignore 與 .assetsignore 都已含 .cache,不會進版控也不會上線)。
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { schedulePeriodOn } from './lib/schedule_period.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STATE_DIR = path.join(ROOT, '.cache', 'watch');
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36';

// ── 來源表:新增系統就加一列 ────────────────────────────────────────────────
// 一律盯「最新消息列表頁」,不要釘死內容頁——2026-08-01 的教訓:三鶯線內容頁 node=863
// 到延長生效當天都還掛著舊的 10:00-20:00,而列表頁 node=10003 在 07-30 就貼出公告了。
// render:'browser' = 該站列表由 JS 產生,純 fetch 拿不到(實測北捷/高捷/桃捷/高鐵皆是)。
const SOURCES = [
  { id: 'ntmetro', name: '新北捷運(三鶯/淡海/安坑/環狀)', url: 'https://www.ntmetro.com.tw/basic/?node=10003', render: 'fetch' },
  { id: 'trtc', name: '台北捷運', url: 'https://www.metro.taipei/', render: 'browser' },
  { id: 'krtc', name: '高雄捷運(含輕軌)', url: 'https://www.krtc.com.tw/', render: 'browser' },
  // 高捷首頁只露出少數幾則,營運調整(跨年延駛、輕軌提早發車)發在「活動訊息」;中捷的發在「新聞稿」,不在「最新消息」。
  { id: 'krtc-events', name: '高雄捷運活動訊息', url: 'https://www.krtc.com.tw/Information/events', render: 'browser' },
  { id: 'tymc', name: '桃園機捷', url: 'https://www.tymetro.com.tw/tymetro-new/tw/index.php', render: 'browser' },
  { id: 'tmrt', name: '台中捷運', url: 'https://www.tmrt.com.tw/announcement/latest-news', render: 'fetch' },
  { id: 'tmrt-press', name: '台中捷運新聞稿', url: 'https://www.tmrt.com.tw/announcement/draft-news', render: 'fetch', dateFirst: true },
  // 企劃處觀光類活動(單日郵輪式列車行程/觀光列車/國際鐵道觀光交流)不算涵蓋在這份列表裡:
  // 這三個詞在頁面上只以固定導覽選單連結出現(其中「國際鐵道觀光交流」還有部分包在 HTML
  // 註解裡,根本不會渲染),不在 extractItems() 真正抽出的公告內容裡(2026-09-04 實測 10
  // 則,逐則核對皆與觀光/郵輪式列車無關)。導覽連結指到的三個頁面(郵輪式列車查詢頁、觀光
  // 列車介紹頁、外部靜態微站)也都不是逐日更新的列表頁,用同一套抽取邏輯實測皆為 0 則,
  // 故不追加第三列——企劃處活動目前沒有巡檢得到的公告列表頁來源。
  { id: 'tra', name: '台鐵', url: 'https://www.trc.com.tw/tra-tip-web/tip/tip009/tip911/newsList', render: 'fetch' },
  { id: 'thsr', name: '台灣高鐵', url: 'https://www.thsrc.com.tw/ArticleContent/6f0648a4-2e78-4a57-b669-44acd8e2daea', render: 'browser' },
  { id: 'afr', name: '阿里山林鐵', url: 'https://afrch.forest.gov.tw/AllNews', render: 'fetch' },
  { id: 'nrm', name: '國家鐵道博物館', url: 'https://www.nrm.gov.tw/News.aspx?n=3307&sms=12883', render: 'fetch' },
  { id: 'tsc', name: '台糖(糖鐵觀光小火車)', url: 'https://www.taisugar.com.tw/chinese/News_Index.aspx?p=71&n=10052', render: 'fetch' },
];

// ── TDX 監看集 ────────────────────────────────────────────────────────────
// schedule 類:只餵 build_metro_times.mjs,重建不動路線幾何/站序 → 可走自動路徑。
// structure 類:改到會牽動線檔與其後處理(站位修正等),一律停下通知,不自動重建。
const TDX_OPS = ['TRTC', 'KRTC', 'KLRT', 'TMRT', 'TYMC', 'NTDLRT', 'NTALRT', 'NTMC'];
const TDX_SETS = [
  ['StationTimeTable', 'schedule'], ['Frequency', 'schedule'], ['FirstLastTimetable', 'schedule'],
  ['Line', 'structure'], ['Station', 'structure'], ['StationOfLine', 'structure'],
  ['S2STravelTime', 'structure'], ['Shape', 'structure'],
];
// TDX 每次回傳都會動的欄位。**不剔除就是天天假警報**:2026-08-01 實測北捷含這些欄位與剔除後
// 都不同(那天是真變動),但多數日子只有這些在跳。
const VOLATILE = new Set(['UpdateTime', 'SrcUpdateTime', 'VersionID', 'SrcVersionID']);
// 刻意凍結、不跟線上的磁碟快照:只跟「上次 --accept 的線上指紋」比,不跟磁碟比。
// 起因:R01 廣慈/奉天宮的資料取自北捷自己的來源,TDX 在 R01 上的差異不追,且重抓這兩份會讓
// build_tdx 把 R01 整站刪掉 ⇒ 快照永遠停在舊版 ⇒ 舊判準「線上≠磁碟」每天都報,--accept 也收不掉,
// 同一則警報連報了好幾天(2026-09-13 發現)。凍結後 TDX 若「再」動這兩份,仍會報一次。
const FROZEN_SNAPSHOTS = new Set(['TRTC_Station', 'TRTC_StationOfLine']);

// ── 小工具 ────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const hasFlag = f => argv.includes(f);
const flagVal = f => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const ONLY = flagVal('--only');
const want = kind => !ONLY || ONLY === kind;
// 指紋必須正規化到「同內容 → 同 hash」,否則天天假警報。兩層雜訊都踩過(2026-08-01):
//   (1) 欄位層:UpdateTime 這類每次都動的欄位 → VOLATILE 剔除;
//   (2) 陣列層:TDX 同樣的 296 筆記錄會以不同順序回傳(當天 KRTC 逐筆比對 0/296 筆實質不同,
//       但整包 hash 不同)→ 逐筆序列化後排序再 hash。key 順序也一併固定。
//   (3) 內層陣列:記錄「裡面」的 Timetables/Headways 每次呼叫也會換順序(2026-08-03 實測
//       淡海/安坑 StationTimeTable,時刻值集合完全相同、只有前後對調,commit 完隔 9 分鐘
//       再跑照樣報「有變」)。這兩個欄位是集合語意(同一站的各班車),排序不會蓋掉真變動;
//       Shape/StationOfLine 那種順序即語意的陣列**不可**排,所以只按欄位名排,不全域排。
const ORDER_FREE = new Set(['Timetables', 'Headways']);
const sortRecs = a => a.map(x => JSON.stringify(x)).sort().map(s => JSON.parse(s));
const canon = (v, key) => {
  if (Array.isArray(v)) {
    const a = v.map(x => canon(x));
    return ORDER_FREE.has(key) ? sortRecs(a) : a;
  }
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) if (!VOLATILE.has(k)) o[k] = canon(v[k], k);
    return o;
  }
  return v;
};
const stable = o => (Array.isArray(o) ? o.map(r => JSON.stringify(canon(r))).sort().join('\n')
  : JSON.stringify(canon(o)));
const md5 = o => createHash('md5').update(typeof o === 'string' ? o : stable(o)).digest('hex');
const readState = () => { try { return JSON.parse(readFileSync(STATE_FILE, 'utf8')); } catch { return { news: {}, tdx: {} }; } };
const J = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));

const report = { ranAt: new Date().toISOString(), tdx: { changed: [], errors: [], firstRun: [], emptyRetry: [] },
  news: { newItems: [], errors: [], firstRun: [] },
  trtc: { added: [], gone: [], health: [], errors: [], firstRun: null, counts: null, ageMs: null, src: null },
  tra: null, thsr: null, verdict: 'clean' };
const state = readState();

// ═══════════════ 探針一:TDX 機讀資料 ═══════════════
async function tdxToken() {
  const env = {};
  for (const ln of readFileSync(path.join(ROOT, '.env'), 'utf8').split('\n')) {
    const t = ln.trim();
    if (t && !t.startsWith('#') && t.includes('=')) { const [k, ...v] = t.split('='); env[k] = v.join('=').trim().replace(/^["']|["']$/g, ''); }
  }
  if (!env.TDX_CLIENT_ID || !env.TDX_CLIENT_SECRET) throw new Error('.env 缺 TDX_CLIENT_ID/TDX_CLIENT_SECRET');
  const r = await fetch('https://tdx.transportdata.tw/auth/realms/TDXConnect/protocol/openid-connect/token', {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: env.TDX_CLIENT_ID, client_secret: env.TDX_CLIENT_SECRET }),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error(`TDX 取 token 失敗 ${r.status}`);
  return (await r.json()).access_token;
}

// 把一份 StationTimeTable/Frequency 攤成「(站,路線,方向,營運日) → 班次數」,用來描述變動幅度。
// 描述用,不是判準——判準在 verify_metro_times.mjs(它比的是重建後的產物)。
const recKey = r => [r.StationID ?? r.LineID ?? r.RouteID ?? '?', r.RouteID ?? '', r.Direction ?? '',
  (r.ServiceDay || {}).ServiceTag ?? ''].join('/');
function countsOf(rows) {
  const m = {};
  if (!Array.isArray(rows)) return m;
  for (const r of rows) m[recKey(r)] = (r.Timetables || r.Headways || []).length;
  return m;
}

// 「班次數沒變但指紋不同」有兩種完全不同的成因,不分開講報表就只是「0 筆變了」讓人一頭霧水:
//   (a) TDX 改了資料格式(2026-08-01 實測:淡海/環狀線的 Timetables 多出 ArrivalTime 欄位,
//       68/68、50/50 筆全變,但一班車都沒增減)——重抓一次就消失,不是改點;
//   (b) 時刻值真的動了(同日機捷 Frequency 的 OperationTime.EndTime 00:29→00:28)——這才是改點。
function diffKind(live, snap) {
  const fields = o => { const s = new Set(); const walk = v => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (!VOLATILE.has(k)) { s.add(k); walk(v[k]); } } }; walk(o); return s; };
  const fl = fields(live), fs = fields(snap);
  const added = [...fl].filter(k => !fs.has(k)), removed = [...fs].filter(k => !fl.has(k));
  const ms = new Map((snap || []).map(r => [recKey(r), r]));
  let valueChanged = 0;
  // 與 canon 的 ORDER_FREE 同一個理由:內層順序會抖,排過再比才問得出「時刻值真的動了嗎」
  const times = o => JSON.stringify((o.Timetables || o.Headways || [])
    .map(t => JSON.stringify([t.DepartureTime, t.ArrivalTime ?? null, t.StartTime, t.EndTime])).sort());
  for (const r of live || []) { const b = ms.get(recKey(r)); if (b && times(r) !== times(b)) valueChanged++; }
  return { fieldsAdded: added, fieldsRemoved: removed, valueChanged };
}

async function probeTdx() {
  const token = await tdxToken();
  // TDX 會限流(2026-08-01 首跑 350ms 間隔就被 429 掉 7 個端點)。fetch_tdx.py 用 1.2s,照抄,
  // 並對 429 退避重試——被限流的端點會靜靜地變成「今天沒驗到」,那正是這支腳本要防的漏。
  // 限流不只回 429,連打之後會直接斷連(undici 吐 `fetch failed`)——兩種都要退避重試,
  // 否則失敗會靜靜地變成「今天沒驗到這個端點」,那正是這支腳本要防的漏。
  const get = async p => {
    for (let attempt = 0; ; attempt++) {
      let r;
      try {
        r = await fetch(`https://tdx.transportdata.tw/api/basic/v2/${p}?$format=JSON&$top=100000`,
          { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(120000) });
      } catch (e) {
        if (attempt < 3) { await new Promise(s => setTimeout(s, 8000 * (attempt + 1))); continue; }
        throw new Error(String(e.message || e));
      }
      if (r.ok) return r.json();
      if ((r.status === 429 || r.status >= 500) && attempt < 3) { await new Promise(s => setTimeout(s, 8000 * (attempt + 1))); continue; }
      throw new Error(`HTTP ${r.status}`);
    }
  };
  for (const op of TDX_OPS) {
    for (const [set, cls] of TDX_SETS) {
      const key = `${op}_${set}`;
      const snapPath = path.join(ROOT, 'data', 'tdx', `${key}.json`);
      if (!existsSync(snapPath)) continue; // 這個系統沒有這份資料(如 TMRT 無 StationTimeTable)
      let live;
      try { live = await get(`Rail/Metro/${set}/${op}`); }
      catch (e) { report.tdx.errors.push({ key, error: String(e.message || e) }); continue; }
      await new Promise(r => setTimeout(r, 1200)); // 對 TDX 客氣一點(同 fetch_tdx.py)
      const snap = JSON.parse(readFileSync(snapPath, 'utf8'));
      // TDX 會間歇回 200＋[](2026-09-18 實測 Shape 同端點 20 秒內 5↔0 來回跳)——快照原本有資料時重試一次,
      // 仍是空的才當真(真的下架也要報得出來);重試結果另列,不混進「有變」。
      if (Array.isArray(live) && !live.length && Array.isArray(snap) && snap.length) {
        await new Promise(r => setTimeout(r, 5000));
        let again = null;
        try { again = await get(`Rail/Metro/${set}/${op}`); } catch { /* 重試失敗就沿用第一次的空值 */ }
        const recovered = Array.isArray(again) && again.length > 0;
        if (recovered) live = again;
        report.tdx.emptyRetry.push({ key, recovered });
        await new Promise(r => setTimeout(r, 1200));
      }
      const liveH = md5(live), snapH = md5(snap);
      // 基準優先用 state(上次巡檢時的線上指紋);沒有就用磁碟快照——這樣第一次跑就抓得到
      // 「磁碟快照早就落後線上」這種既存漂移,而不是只從今天開始比。
      const base = state.tdx[key] || snapH;
      if (liveH === base && (liveH === snapH || FROZEN_SNAPSHOTS.has(key))) continue;
      const lc = countsOf(live), sc = countsOf(snap);
      const diffs = Object.keys({ ...lc, ...sc })
        .filter(k => (lc[k] ?? -1) !== (sc[k] ?? -1))
        .map(k => ({ k, from: sc[k] ?? null, to: lc[k] ?? null }));
      report.tdx.changed.push({
        key, op, set, cls,
        vsDisk: liveH !== snapH,            // 線上 ≠ repo 快照 ⇒ 網站現在跑的是舊資料
        vsLastRun: liveH !== (state.tdx[key] ?? null), // 線上 ≠ 上次巡檢 ⇒ 今天剛動
        countsChanged: diffs.length, records: Object.keys(lc).length, kind: diffKind(live, snap),
        onlyLive: Object.keys(lc).filter(k => !(k in sc)).length,
        onlySnap: Object.keys(sc).filter(k => !(k in lc)).length,
        sample: diffs.slice(0, 5),
      });
      state.tdx[key] = liveH;
    }
  }
}

// ═══════════════ 探針二:官網公告列表 ═══════════════
// 通則抽取:找「像日期」的行,往前三行取第一個不是日期也不是雜訊的當標題。
// 刻意不為每家寫 DOM 解析器——網站改版時整支就廢了,通則只會少抓幾則。
const DATE_RE = /(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})|(?:^|\D)1\d{2}[-/.]\d{1,2}[-/.]\d{1,2}/;
// 純數字不能只擋「^\d+$」——頁尾瀏覽人次計數器是帶千分位的長數字,一樣要當雜訊
// (2026-09-04 第三次同根因重演:台糖頁尾「更新日期/位瀏覽者/96,502,778」三行,
//  前兩行都是 4 字,被下面迴圈的 length<6 短路擋掉、根本沒機會給 CHROME_RE 測到;
//  計數器本體卻因為含千分位逗號讓原本的 `^\d+$` 測不中,被當成標題收下,而且每次
//  載入都在跳,一旦收基準就天天假警報)。放寬到含逗號後,計數器落回這條雜訊規則,
//  迴圈往回找完 3 行仍找不到標題,整則自然不產生,不需要靠 CHROME_RE 接手。
const NOISE_RE = /^(read more|more|詳全文|更多|＞|>|\.{3}|…|首頁|回首頁|網站導覽|:::|[\d,，]+|發布日期|日期|版權所有)$/i;

// 一行「像日期」不夠——頁尾的計數器與產生時間也含日期,且每次載入都不同,不擋就天天假警報
// (2026-08-01 突變測試當場踩到兩則:高捷「…更新日期:2026-07-18瀏覽人次:76248722」、
//  台鐵「本頁產生時間:2026/08/01 15:15:32」)。判準寫成結構性的:把日期本身挖掉之後,
// 剩下的殘渣要夠短——真的日期欄殘渣是空的或「發布日期:」這種標籤,雜訊行殘渣一定很長。
function isDateLine(s) {
  const m = s.match(DATE_RE);
  if (!m || s.length > 40) return false;
  const rest = s.replace(m[0], '').replace(/[\s:：()（）\[\]|/-]/g, '');
  return rest.length <= 6;
}

// 日期行擋掉了「一行裡自帶日期」的頁尾,擋不掉「標題行與日期行分開兩行」的頁尾樣板
// (2026-08-03 實測兩則:北捷頁尾「臺北大眾捷運股份有限公司版權所有」+「115-08-03」、
//  新北捷運頁尾「網站最後更版時間:」+「2026/08/02」)。北捷那則的日期就是當天日期,
// 不擋就是天天假警報。NOISE_RE 是整行等值比對,對「公司名+版權所有」這種串接無效,
// 故另立子字串判準:命中的行是頁尾樣板,它後面那個日期不屬於任何公告 → 整則丟掉。
const CHROME_RE = /版權所有|all rights reserved|©|網站最後更版|最後更新|更新日期|本頁產生時間|資料更新時間|瀏覽人次|到訪人次|累計人次/i;

// dateFirst:日期寫在標題前面的列表(中捷新聞稿),標題往後找;照預設往前找會配到下一則的日期、漏掉最後一則。
function extractItems(text, dateFirst) {
  const lines = text.split('\n').map(t => t.trim()).filter(t => t.length > 1);
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!isDateLine(lines[i])) continue;
    for (let n = 1; n <= 3; n++) {
      const j = dateFirst ? i + n : i - n;
      if (j < 0 || j >= lines.length) break;
      if (DATE_RE.test(lines[j]) || NOISE_RE.test(lines[j]) || lines[j].length < 6) continue;
      // 最近的候選標題就是標題。它若是頁尾樣板,代表這個日期長在頁尾區塊裡,
      // 再往前找只會撈到地址、電話等另一種雜訊 → 直接放棄這個日期行。
      if (CHROME_RE.test(lines[j])) break;
      out.push({ date: lines[i].replace(/^發布日期[:：]\s*/, ''), title: lines[j] });
      break;
    }
  }
  return out;
}
const stripHtml = h => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#\d+;/g, ' ');

async function probeNews() {
  let browser = null;
  try {
    for (const src of SOURCES) {
      let items = [];
      try {
        if (src.render === 'browser') {
          if (!browser) { const { chromium } = await import('playwright'); browser = await chromium.launch(); }
          const pg = await browser.newPage();
          try {
            await pg.goto(src.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
            await pg.waitForTimeout(3500); // 列表多由 JS 補上,domcontentloaded 之後還要一下
            items = extractItems(await pg.evaluate(() => document.body.innerText));
          } finally { await pg.close(); }
        } else {
          const r = await fetch(src.url, { headers: { 'user-agent': UA, 'accept-language': 'zh-TW,zh;q=0.9' },
            redirect: 'follow', signal: AbortSignal.timeout(45000) });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          items = extractItems(stripHtml(await r.text()), src.dateFirst);
        }
      } catch (e) { report.news.errors.push({ id: src.id, name: src.name, error: String(e.message || e) }); continue; }
      // 抓到 0 則多半是網站改版或被擋,不是「今天沒消息」——當成探針故障回報,不要靜靜地漏掉
      if (!items.length) { report.news.errors.push({ id: src.id, name: src.name, error: '解析到 0 則(疑似改版或被擋)' }); continue; }
      const keys = items.map(it => `${it.date}|${it.title}`);
      const seen = state.news[src.id];
      if (!seen) { report.news.firstRun.push({ id: src.id, name: src.name, count: items.length }); }
      else {
        const set = new Set(seen);
        for (const it of items) if (!set.has(`${it.date}|${it.title}`)) report.news.newItems.push({ id: src.id, name: src.name, url: src.url, ...it });
      }
      state.news[src.id] = [...new Set([...keys, ...(seen || [])])].slice(0, 300);
    }
  } finally { if (browser) await browser.close(); }
}

// ═══════════════ 探針三:台鐵 14 天班表窗＋官方站清單 ═══════════════
// 台鐵是逐日制、只抓 14 天(見 memory tra-schedule-multiday),窗尾到期就會沒有班表可推。
function probeTraWindow() {
  const d = J('data/tra_schedule.json');
  const end = (d.dateRange || [])[1];
  if (!end) { report.tdx.errors.push({ key: 'tra_schedule', error: '讀不到 dateRange' }); return; }
  const today = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Taipei' }));
  const daysLeft = Math.floor((new Date(end + 'T23:59:59+08:00') - today) / 86400000);
  Object.assign(report.tra, { rangeEnd: end, daysLeft, needsRefresh: daysLeft < 5 });
}

// 官方站清單(2026-09-12 補)。**在這之前台鐵的站清單沒有任何探針在盯**:上面 TDX_OPS
// 只列捷運業者,probeTdx 照不到台鐵;官網公告探針只讀得到文字公告,讀不到機讀資料何時
// 真的上架。起因是平鎮臨時站(介於中壢 1100 與埔心 1110,里程 K68+880~K69+109)
// 2026-09-12 完成履勘、預計 2026-10 通車,而新站要進站序/線形/i18n 有一整串人工步驟
// (fetch_tra.py 的 LINE_DEFS 是手寫站序陣列),不能等到看見新聞才想起來。
//
// 判準刻意不只認站碼:1105 是媒體與維基的說法,**不是官方發布值**,只認它的話台鐵改配
// 別的碼就靜默失明。三條任一成立即回報:命中站碼、命中站名、整份清單指紋變了。
// 2026-10-28:平鎮(1105)已上架並正式整合,移出監看。
const TRA_WATCH_CODES = [];
const TRA_WATCH_NAMES = [];
const TRA_CONTROL_CODES = ['1100', '1110']; // 正向對照:平鎮的兩個鄰站(中壢/埔心)
const TRA_MIN_STATIONS = 200;
// 🔴 正向對照存在的理由:「1105 還沒出現」是恆假的反向判準,探針壞掉跟「還沒上架」長得
// 一模一樣(judgment 七-5、八)。所以每輪先證明這支看得到站——中壢與埔心必須都在、
// 總站數 ≥200,任一不成立一律判探針故障,不准回報「還沒上架」。
//
// 具名命中之後**每天都會再報**,直到有人把該筆從 TRA_WATCH_* 移除——這是刻意的棘輪:
// --accept 只收得掉「指紋變了」,收不掉具名命中,免得資料上架了卻沒人動手就靜音。
async function probeTraStations() {
  const out = { url: null, total: null, controlOk: false, hits: [], changed: false, firstRun: false, prevTotal: null, error: null };
  report.tra.stations = out;
  try {
    // 上游 URL 從班表抓取腳本讀出來,不另抄一份:巡檢盯的必須就是管線實際吃的那個資料集
    // (台鐵班表走 ods.trc.com.tw 的官方開放資料,**不走 TDX**)。那邊改了這裡自動跟著,
    // 讀不到就是探針故障,不會靜默盯著一個過期網址。
    const py = readFileSync(path.join(ROOT, 'scripts/fetch_tra_schedule.py'), 'utf8');
    const m = py.match(/^STATIONS_URL\s*=\s*"([^"]+)"/m);
    if (!m) throw new Error('讀不到 fetch_tra_schedule.py 的 STATIONS_URL(那支腳本被改過?)');
    out.url = m[1];
    const r = await fetch(out.url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const raw = JSON.parse(await r.text());
    const arr = Array.isArray(raw) ? raw : (Object.values(raw).find(Array.isArray) || []);
    const list = arr.map(x => ({ code: String(x.stationCode ?? ''), name: String(x.stationName ?? x.name ?? '') }))
      .filter(x => x.code);
    out.total = list.length;
    const missing = TRA_CONTROL_CODES.filter(c => !list.some(x => x.code === c));
    if (missing.length || out.total < TRA_MIN_STATIONS)
      throw new Error(`正向對照未過(站數 ${out.total}/需 ≥${TRA_MIN_STATIONS};對照站缺 ${missing.join('、') || '無'})`
        + ' — 判定探針故障,不當作「新站還沒上架」');
    out.controlOk = true;
    for (const x of list) {
      if (TRA_WATCH_CODES.includes(x.code)) out.hits.push(`站碼 ${x.code} 已上架(站名「${x.name || '空'}」)`);
      else if (TRA_WATCH_NAMES.some(n => x.name.includes(n))) out.hits.push(`站名「${x.name}」已上架(站碼 ${x.code})`);
    }
    // 指紋只取 站碼|站名:這支要答的是「站的增減與改名」。座標/地址/電話變動不在它的職責,
    // 也不該讓它天天噴——班表管線每次重抓本來就會吃到新座標。
    const fp = md5(list.map(x => `${x.code}|${x.name}`).sort().join('\n'));
    const prev = state.tra_stations;
    if (!prev) out.firstRun = true;
    else if (prev.fp !== fp) { out.changed = true; out.prevTotal = prev.total; }
    state.tra_stations = { fp, total: out.total };
  } catch (e) {
    out.error = String(e.message || e);
    report.tdx.errors.push({ key: 'tra_stations', error: out.error });
  }
}

// 官方逐日名冊 vs 我們的班表(2026-11-30 補,issue #129)。
// 起因:6402 次(11/29 彰化→七堵區間快)是 11/28 下午才宣布的,沒上官網最新消息列表,
// ODS 當天稍晚才收進 11/29 檔;我們 11/28 08:43 抓完就沒再抓,窗還剩 12 天也不會觸發重抓
// ⇒ 網站與 App 當天整天沒有這班車。公告探針與窗口天數都照不到「已發佈的日子之後又被官方改過」。
// 所以直接拿管線吃的同一個上游(ODS 逐日檔)跟 data/tra_schedule.json 比車次集合,
// 只比今天起 TRA_ROSTER_DAYS 天:臨時加開多半前一兩天才公告,更後面的日子每天都會輪到這個範圍。
// 無基準、不必 --accept:重抓上線後差集自然歸零。
const TRA_ROSTER_DAYS = 3;
async function probeTraRoster() {
  const out = { days: [], error: null };
  report.tra.roster = out;
  try {
    const py = readFileSync(path.join(ROOT, 'scripts/fetch_tra_schedule.py'), 'utf8');
    const listUrl = (py.match(/^LIST_URL\s*=\s*"([^"]+)"/m) || [])[1];
    const dayTmpl = (py.match(/^SCHEDULE_URL_TMPL\s*=\s*"([^"]+)"/m) || [])[1];
    if (!listUrl || !dayTmpl) throw new Error('讀不到 fetch_tra_schedule.py 的 LIST_URL／SCHEDULE_URL_TMPL');
    const sched = J('data/tra_schedule.json');
    const supp = J('scripts/tra_schedule_supplements.json').trains;
    const get = async u => {
      const r = await fetch(u, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} ${u}`);
      return r.text();
    };
    const rows = {};
    for (const m of (await get(listUrl)).matchAll(/exceptionDataResource\/([0-9a-f]+)">(\d{8})\.json<\/a>/g)) rows[m[2]] = m[1];
    const today = new Date(Date.now() + 8 * 3600e3);
    for (let i = 0; i < TRA_ROSTER_DAYS; i++) {
      const day = new Date(today.getTime() + i * 86400e3).toISOString().slice(0, 10);
      const idx = sched.dates[day];
      if (!idx) continue;                              // 窗外的日子交給窗口天數那條
      const rid = rows[day.replace(/-/g, '')];
      if (!rid) throw new Error(`ODS 清單頁沒有 ${day}`);
      const raw = JSON.parse(await get(dayTmpl.replace('{id}', rid)));
      const official = new Set((raw.TrainInfos || []).map(t => String(t.Train)));
      if (official.size < 100) throw new Error(`ODS ${day} 只有 ${official.size} 班,視為檔案有問題`);
      const ours = new Set(idx.map(k => String(sched.trains[k].train)));
      const suppNos = new Set(supp.filter(e => e.date === day).map(e => String(e.trainInfo.Train)));
      out.days.push({ day, updateTime: String(raw.UpdateTime || ''), official: official.size, ours: ours.size,
        added: [...official].filter(n => !ours.has(n)).sort(),
        removed: [...ours].filter(n => !official.has(n) && !suppNos.has(n)).sort() });
    }
  } catch (e) {
    out.error = String(e.message || e);
    report.tdx.errors.push({ key: 'tra_roster', error: out.error });
  }
}

async function probeTra() {
  report.tra = { rangeEnd: null, daysLeft: null, needsRefresh: false, stations: null, roster: null };
  probeTraWindow();
  await probeTraStations();
  await probeTraRoster();
  if (report.tra.roster.days.some(d => d.added.length || d.removed.length)) report.tra.needsRefresh = true;
}

// ═══════════════ 高鐵官方逐日班次 ═══════════════
// 上面那些探針都照不到高鐵:TDX_OPS 只列捷運業者,逐日名冊只比台鐵。2026-12-25 發現 App 懸賞選車讀的
// data/thsr_schedule_dense.json 停在 7/9 那一天,加開車選不到、沒開的車反而選得到。
// 比的是正式站正在供應的那份(App 自動更新也抓它),所以「改好了但沒上線」一樣會報。
// 高鐵同車次不同日可能改點、改停靠,所以車次之外也比每站到離時刻。無基準、不必 --accept。
const THSR_DAYS = 7;
const SITE = process.env.RAIL_SITE || 'https://railisland.tw';
async function probeThsr() {
  const out = { days: [], rangeEnd: null, needsRefresh: false, error: null };
  report.thsr = out;
  try {
    const get = async (u, headers) => {
      for (let n = 0; ; n++) {
        const r = await fetch(u, { headers, signal: AbortSignal.timeout(60000) }).catch(e => ({ ok: false, status: String(e.message || e) }));
        if (r.ok) return r.json();
        if (n >= 3) throw new Error(`HTTP ${r.status} ${u.split('?')[0]}`);
        await new Promise(k => setTimeout(k, 8000 * (n + 1)));
      }
    };
    const ours = await get(`${SITE}/data/thsr_schedule_dense.json?cb=${Date.now()}`, { 'user-agent': UA, 'cache-control': 'no-cache' });
    out.rangeEnd = (ours.dateRange || [])[1] || null;
    const token = await tdxToken();
    const sec = t => { const [h, m, x] = t.split(':').map(Number); return h * 3600 + m * 60 + (x || 0); };
    // 過了午夜的站 TDX 從 00:00 重新算,班表檔是一路往上加,所以都折回一天之內再比
    const sig = stops => stops.map(([n, a, d]) => `${n} ${a % 86400} ${d % 86400}`).join('|');
    const today = new Date(Date.now() + 8 * 3600e3);
    for (let i = 0; i < THSR_DAYS; i++) {
      const day = new Date(today.getTime() + i * 86400e3).toISOString().slice(0, 10);
      if (i) await new Promise(k => setTimeout(k, 1200)); // TDX 限流
      const raw = await get(`https://tdx.transportdata.tw/api/basic/v2/Rail/THSR/DailyTimetable/TrainDate/${day}?$format=JSON`, { authorization: 'Bearer ' + token });
      const official = new Map(raw.map(r => [String(r.DailyTrainInfo.TrainNo), sig(r.StopTimes.map(s =>
        [s.StationName.Zh_tw, sec(s.ArrivalTime || s.DepartureTime), sec(s.DepartureTime || s.ArrivalTime)]))]));
      if (official.size < 100) throw new Error(`TDX ${day} 只有 ${official.size} 班,視為上游有問題`);
      const mine = new Map((((ours.dates || {})[day]) || []).map(k => ours.trains[k])
        .map(t => [String(t.train), sig(t.stops.map(s => [s.name, s.arrSec, s.depSec]))]));
      out.days.push({ day, official: official.size, ours: mine.size,
        added: [...official.keys()].filter(n => !mine.has(n)).sort(),
        removed: [...mine.keys()].filter(n => !official.has(n)).sort(),
        retimed: [...official.keys()].filter(n => mine.has(n) && mine.get(n) !== official.get(n)).sort() });
    }
    out.needsRefresh = out.days.some(d => d.added.length || d.removed.length || d.retimed.length);
  } catch (e) { out.error = String(e.message || e); }
}

// ═══════════════ 探針四:北捷自家會員 API(經 /api/trtc-live) ═══════════════
// 為什麼要另立一支:**雙北捷運不走 TDX**。北捷的名冊與到站倒數來自自家會員 API
// (api.metro.taipei 的 getTrackInfo,見 worker.js「北捷官方會員 API 代理」那段;
//  memory trtc-member-api.md 記著它是「TDX LiveBoard 的超集」、CountDown 為秒級),
// 且 worker.js 的 pollMetroLive 已把 mrt 排除在 TDX 路徑外。
// ⇒ 探針一(TDX)對北捷是**結構性盲**的。實證:2026-08-30 14 時廣慈/奉天宮站通車,
//    到 09-01 TDX 都還沒上架(Station/TRTC 121 站查無此站、StationOfLine 的 R 線第一站
//    仍是 R02 象山),而北捷自家 API 當天就有它(board 29 列、12 台車以它為終點)。
//    只盯 TDX 會誤判成「新站還沒上線」——這支就是補這個洞。
//
// 帳密只在 Cloudflare Worker secrets(worker.js 明寫「前端直連＝公開帳密」,repo 是 PUBLIC),
// 本機沒有 ⇒ 走我們自己的代理端點取同一份上游資料,順帶把「代理掛了」也一起偵測到。
const TRTC_LIVE_URL = process.env.RAIL_TRTC_LIVE || 'https://railisland.tw/api/trtc-live';
// 即時饋給的成員集合每一刻都在動(收班時段站名會少一截),所以兩種變動不對稱處理:
//   新增 → 真訊號(新站上線就是這樣顯形),一律報。
//   消失 → 要「連續 N 次巡檢都沒出現」才報,否則天天假警報。N 以 --accept 次數計
//          (基準只在 --accept 落盤),排程一天一次 ⇒ 約一個月,夠保守。
const TRTC_GONE_AFTER = 30;
const TRTC_MAX_AGE_MS = 15 * 60 * 1000; // 上游 15 秒換值、worker TTL 15 秒 ⇒ 15 分鐘沒動＝斷了

// 成員一律帶類型前綴,報告才講得出「新增的是站還是終點」。
//
// 🔴 刻意**不收** trains[].stn(站碼)。它是「車此刻在哪一站」的快照,不是站的集合——
//    2026-09-01 實測 7 次取樣(間隔 20 秒):站名 117→119 第 3 次起就 +0、終點 18→21 第 3 次起 +0、
//    系統恆 2,而站碼 92→118 到第 7 次仍在 +3,兩分鐘都沒飽和(一次快照只照得到約 92/122 個有車的站)。
//    當成集合來差分 ⇒ 每天噴一批假新增、天天 exit 10,真訊號會被淹掉。站碼改用純數字報覆蓋度。
//    要偵測「新站上線」靠 board[].name 就夠了:廣慈/奉天宮站在突變測試中確實被這條抓到。
// 也不收 trains[].path[].name:那組站名沒有「站」字尾,與 board[].name 是同站兩種寫法,
// 混進來會製造一整批假新增。
function trtcMembers(j) {
  const m = new Set();
  for (const b of j.board || []) {
    if (b.name) m.add('站:' + b.name);
    if (b.dest) m.add('終:' + b.dest);
  }
  for (const t of j.trains || []) {
    if (t.dest) m.add('終:' + t.dest);
    if (t.sys) m.add('系:' + t.sys);
  }
  return m;
}

async function probeTrtc() {
  const url = TRTC_LIVE_URL + (TRTC_LIVE_URL.includes('?') ? '&' : '?') + 'cb=' + Math.random().toString(36).slice(2);
  let j;
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(45000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    j = await r.json();
    // 解得出 JSON 不等於拿到資料:worker 失敗時會回 {error:...}(實測 /api/metro-live 即如此)
    if (!j || !Array.isArray(j.board) || !Array.isArray(j.trains)) throw new Error('回應缺 board/trains(可能是 worker 回錯誤物件)');
  } catch (e) {
    report.trtc.errors.push({ key: 'trtc-live', error: String(e.message || e) });
    report.trtc.health.push('端點取不到資料 ⇒ 北捷這面今天沒驗到');
    return;
  }

  const live = trtcMembers(j);
  report.trtc.src = j.src ?? null;
  report.trtc.ageMs = j.at ? Date.now() - j.at : null;
  report.trtc.counts = { board: j.board.length, trains: j.trains.length,
    stations: [...live].filter(k => k.startsWith('站:')).length,
    codes: new Set((j.trains || []).map(t => t.stn).filter(Boolean)).size }; // 覆蓋度參考,不做差分(見上)

  // ── 健康度:結構沒變不代表資料還活著 ──
  if (j.src && j.src !== 'trtc') report.trtc.health.push(`資料源不是北捷自家 API(src=${j.src})`);
  if (report.trtc.ageMs != null && report.trtc.ageMs > TRTC_MAX_AGE_MS)
    report.trtc.health.push(`資料時間戳已 ${Math.round(report.trtc.ageMs / 60000)} 分鐘沒更新`);
  const hist = (state.trtc && state.trtc.counts) || [];
  if (hist.length >= 3) {
    const med = [...hist].sort((a, b) => a - b)[Math.floor(hist.length / 2)];
    if (med > 0 && report.trtc.counts.trains < med * 0.5)
      report.trtc.health.push(`列車數 ${report.trtc.counts.trains} 相對自己腰斬(近期中位 ${med})`);
  }

  // ── 成員集合差分 ──
  const prev = state.trtc && state.trtc.seen;
  if (!prev) report.trtc.firstRun = live.size;  // 首次只建基準,不報 118 個「新增」
  else {
    for (const k of live) if (!(k in prev)) report.trtc.added.push(k);
    for (const k of Object.keys(prev))
      if (!live.has(k) && (prev[k] || 0) + 1 >= TRTC_GONE_AFTER) report.trtc.gone.push(k);
  }
  // 基準:出現的歸零、沒出現的累加。達門檻的報一次就從基準移除——它若再出現會被當新增,
  // 資訊不會消失,而基準也不會無限長胖。
  const seen = {};
  for (const k of live) seen[k] = 0;
  if (prev) for (const [k, miss] of Object.entries(prev)) {
    if (live.has(k)) continue;
    const n = (miss || 0) + 1;
    if (n < TRTC_GONE_AFTER) seen[k] = n;
  }
  state.trtc = { seen, counts: [...hist, report.trtc.counts.trains].slice(-7) };
}

// ═══════════════ 阿里山林鐵官方時刻表 ═══════════════
// 林鐵沒有逐日名冊:TDX 只有一份定期時刻表,支線還缺班。以官網的本線、支線時刻表頁為準,逐班比車種與每站時刻。
// 頁碼不寫死:從「林鐵本線」「林鐵支線」兩個列表頁找時刻表連結,依標題的適用日期挑當天那份,官網換表會自己跟上。
// 比不到的:臨時加開/停駛只寫在業務公告(上面官網公告那節在盯);祝山線觀日列車沒有固定時刻,站上是推算的。
const AFR_SITE = 'https://afrch.forest.gov.tw', AFR_LISTS = [['本線', '/0000115'], ['支線', '/0000300']], AFR_DAYS = 14;
const cellText = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/\s+/g, ' ').trim();
const afrTables = html => (html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').match(/<table[\s\S]*?<\/table>/g) || [])
  .map(t => (t.match(/<tr[\s\S]*?<\/tr>/g) || []).map(r => (r.match(/<t[dh][\s\S]*?<\/t[dh]>/g) || []).map(cellText)));
// 一頁 → Map(車次 → { kind, stops:[[站, 到, 開]] }),官網沒給的那一個時刻是 null
function parseAfrPage(html) {
  const out = new Map();
  const add = (no, kind, stops) => { if (out.has(no)) throw new Error(`官網同一頁有兩個 ${no} 次`); out.set(no, { kind, stops }); };
  for (const [head, ...rows] of afrTables(html)) {
    if (!head) continue;
    if (/車種.*車次/.test(head[0])) { // 本線:一欄一班,由上往下是行進方向
      head.slice(1).forEach((h, i) => {
        const m = h.match(/^(\S+?)\s*(\d+)\s*車次\s*[(（](.+?)[)）]$/);
        if (!m) throw new Error(`看不懂本線表頭「${h}」`);
        if (m[3] !== '每日行駛') throw new Error(`${m[2]} 次不是每日行駛(${m[3]}),班表檔放不下,要人看`);
        const stops = [];
        for (const r of rows) {
          const c = r[i + 1] || '', t = c.match(/\d{1,2}:\d{2}/g);
          if (t) stops.push([r[0], t.length > 1 ? t[0] : null, t.at(-1)]);
          else if (!/^[-－/／]?$/.test(c)) throw new Error(`看不懂 ${m[2]} 次 ${r[0]} 的「${c}」`);
        }
        const last = stops.at(-1); if (last && !last[1]) { last[1] = last[2]; last[2] = null; } // 終點給的是到站
        add(m[2], m[1], stops);
      });
    } else if (head[0] === '車次') { // 支線:一列一班
      const [a, b] = head.slice(1).map(h => h.replace(/[(（].*$/, '').trim());
      for (const [no, dep, arr] of rows) add(no, [a, b].includes('沼平') ? '沼平線' : '神木線', [[a, null, dep], [b, arr, null]]);
    } // 其餘是日出時間表
  }
  return out;
}
async function probeAfr() {
  const out = { days: [], notYet: [], promote: null, error: null };
  report.afr = out;
  try {
    const get = async u => {
      for (let n = 0; ; n++) {
        const r = await fetch(u, { headers: { 'user-agent': UA, 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(60000) }).catch(e => ({ ok: false, status: String(e.message || e) }));
        if (r.ok) return r.text();
        if (n >= 3) throw new Error(`HTTP ${r.status} ${u.split('?')[0]}`);
        await new Promise(k => setTimeout(k, 8000 * (n + 1)));
      }
    };
    const ours = JSON.parse(await get(`${SITE}/data/afr_schedule_dense.json?cb=${Date.now()}`));
    const roc = m => m && `${+m[1] + 1911}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
    const pages = [];
    for (const [line, url] of AFR_LISTS) {
      const html = await get(AFR_SITE + url);
      const links = [...html.matchAll(/<a\b[^>]*href="(\/\d+)"[^>]*>([\s\S]*?)<\/a>/g)].map(m => [m[1], cellText(m[2])])
        .filter(([h, t]) => t.includes(line) && t.includes('時刻表') && h !== url);
      // 只剩一份時官網會把表直接放在列表頁
      for (const [h, title] of new Map(links.length ? links : [[url, line]])) {
        const trains = parseAfrPage(h === url ? html : await get(AFR_SITE + h));
        if (!trains.size) throw new Error(`官網 ${h}「${title}」解析不到車次`);
        pages.push({ line, title, trains, until: roc(title.match(/適用至\s*(\d+)年(\d+)月(\d+)日/)), from: roc(title.match(/(\d+)年(\d+)月(\d+)日起/)) });
      }
    }
    const mm = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const today = new Date(Date.now() + 8 * 3600e3);
    for (let i = 0; i < AFR_DAYS; i++) {
      const day = new Date(today.getTime() + i * 86400e3).toISOString().slice(0, 10);
      const official = new Map();
      for (const [line] of AFR_LISTS) {
        const hit = pages.filter(p => p.line === line && (!p.from || p.from <= day) && (!p.until || day <= p.until));
        if (hit.length !== 1) throw new Error(`官網${line}適用 ${day} 的時刻表有 ${hit.length} 份(${hit.map(p => p.title).join('、') || '沒有'})`);
        for (const [no, t] of hit[0].trains) official.set(no, t);
      }
      const mine = new Map(schedulePeriodOn(ours, day).trains.map(t => [String(t.train), t]));
      // 班表檔另外標了開行日、當天還沒到的班(官網表格只寫每日行駛,開行日寫在公告):列出來,不算少車
      const later = new Map([ours, ...(ours.periods || [])].flatMap(p => p.trains).filter(t => t.from > day).map(t => [String(t.train), t.from]));
      const same = (o, t) => {
        const st = t.stops.filter(s => s.stop !== false);
        return o.kind === t.typeName && st.length === o.stops.length && o.stops.every(([name, arr, dep], k) => st[k].name === name
          && (arr === null || mm(arr) === Math.floor(st[k].arrSec / 60)) && (dep === null || mm(dep) === Math.floor(st[k].depSec / 60)));
      };
      const missing = [...official.keys()].filter(n => !mine.has(n));
      for (const n of missing.filter(n => later.has(n))) out.notYet.push(`${day} 官網有 ${n} 次,班表檔標 ${later.get(n)} 起開行`);
      out.days.push({ day, official: official.size, ours: mine.size, added: missing.filter(n => !later.has(n)),
        removed: [...mine.keys()].filter(n => !official.has(n)),
        retimed: [...official.keys()].filter(n => mine.has(n) && !same(official.get(n), mine.get(n))) });
    }
    // 新表全部開行後要搬到頂層:不認得 periods 的舊版 App 只讀頂層,不搬就一直顯示舊表
    const next = (ours.periods || []).find(p => p.from);
    const ready = next && [next.from, ...next.trains.map(t => t.from).filter(Boolean)].sort().at(-1);
    if (ready && ready <= today.toISOString().slice(0, 10)) out.promote = ready;
  } catch (e) { out.error = String(e.message || e); }
}

// ═══════════════ 執行 ═══════════════
let probeFailed = false;
try {
  if (want('tdx')) await probeTdx();
  if (want('trtc')) await probeTrtc();
  if (want('news')) await probeNews();
  if (want('tra')) await probeTra();
  if (want('thsr')) await probeThsr();
  if (want('afr')) await probeAfr();
} catch (e) { probeFailed = true; report.fatal = String(e.stack || e); }

// 北捷這面的健康度也算「要處理」:上游斷線與結構變動同樣會讓站上畫錯,
// 不能像其他探針的 errors 那樣只印出來卻仍 exit 0。
const traSt = report.tra && report.tra.stations;
const acted = report.tdx.changed.length || report.news.newItems.length || (report.tra && report.tra.needsRefresh)
  || report.trtc.added.length || report.trtc.gone.length || report.trtc.health.length
  // 站清單三種都要人看:具名命中(等的新站上架了)、指紋變動(有站被加/刪/改名),
  // 以及探針自己看不到站——陰性結果不可信,不能靜靜 exit 0(比照上面北捷健康度那條)。
  || (traSt && (traSt.hits.length || traSt.changed || traSt.error))
  || (report.thsr && (report.thsr.needsRefresh || report.thsr.error)) // 沒比成也要有人看
  || (report.afr && (report.afr.error || report.afr.promote || report.afr.days.some(d => d.added.length || d.removed.length || d.retimed.length)));
report.verdict = probeFailed ? 'probe-error' : acted ? 'action' : 'clean';

// ── 人看的摘要 ──
const hm = report;
console.log(`官方資訊巡檢 ${hm.ranAt}`);
console.log('─'.repeat(64));
if (hm.tdx.changed.length) {
  console.log(`\n▍TDX 機讀資料:${hm.tdx.changed.length} 份有變`);
  for (const c of hm.tdx.changed) {
    const tag = c.cls === 'schedule' ? '班表' : '結構';
    const k = c.kind || {};
    const why = [
      c.countsChanged ? `${c.countsChanged} 筆班次數變了` : null,
      k.valueChanged ? `${k.valueChanged} 筆時刻值變了` : null,
      (k.fieldsAdded || []).length ? `TDX 新增欄位 ${k.fieldsAdded.join('/')}(格式變動,非改點)` : null,
      (k.fieldsRemoved || []).length ? `TDX 移除欄位 ${k.fieldsRemoved.join('/')}` : null,
      c.onlyLive || c.onlySnap ? `記錄新增${c.onlyLive}/消失${c.onlySnap}` : null,
    ].filter(Boolean);
    console.log(`  [${tag}] ${c.key}  ${c.records} 筆:${why.join('、') || '內容有差但分類不出來(要人看)'}` +
      (c.vsDisk ? '  ⚠ repo 快照落後線上' : ''));
    for (const s of c.sample) console.log(`         ${s.k}  ${s.from} → ${s.to}`);
  }
} else if (want('tdx') && !probeFailed) console.log('\n▍TDX 機讀資料:與 repo 快照一致');
if (hm.tdx.emptyRetry.length) console.log(`  (TDX 回空陣列已重試:${hm.tdx.emptyRetry.map(r => `${r.key}${r.recovered ? ' 恢復' : ' 仍空⚠'}`).join('、')})`);
if (hm.news.newItems.length) {
  console.log(`\n▍官網公告:${hm.news.newItems.length} 則新的`);
  for (const n of hm.news.newItems) console.log(`  [${n.name}] ${n.date}  ${n.title}`);
} else if (want('news') && !probeFailed) console.log('\n▍官網公告:無新項目');
if (want('trtc') && !probeFailed) {
  const t = hm.trtc;
  const size = t.counts ? `看板 ${t.counts.board} 列、列車 ${t.counts.trains} 台、站名 ${t.counts.stations} 個、站碼 ${t.counts.codes} 個` : '取不到';
  if (t.firstRun != null) console.log(`\n▍北捷自家資料源:首次建立基準(不算變動),${t.firstRun} 個成員(${size})`);
  else if (t.added.length || t.gone.length || t.health.length) {
    console.log('\n▍北捷自家資料源(不走 TDX,上面那節照不到):');
    for (const k of t.added) console.log(`  ＋ 新增 ${k}`);
    for (const k of t.gone) console.log(`  － 連續 ${TRTC_GONE_AFTER} 次巡檢未出現 ${k}(也可能只是長期無車,要人看)`);
    for (const h of t.health) console.log(`  ⚠ ${h}`);
  } else console.log(`\n▍北捷自家資料源:與基準一致(${size})`);
}
if (hm.news.firstRun.length) console.log(`\n▍首次建立基準(不算變動):${hm.news.firstRun.map(f => `${f.name}×${f.count}`).join('、')}`);
if (hm.tra) console.log(`\n▍台鐵班表窗:到 ${hm.tra.rangeEnd},剩 ${hm.tra.daysLeft} 天` + (hm.tra.needsRefresh ? '  ⚠ 需重抓' : ''));
if (hm.tra && hm.tra.roster) {
  const ro = hm.tra.roster;
  if (ro.error) console.log(`\n▍台鐵官方逐日名冊:✗ ${ro.error}`);
  else {
    const diff = ro.days.filter(d => d.added.length || d.removed.length);
    console.log(`\n▍台鐵官方逐日名冊(ODS vs 班表,今天起 ${ro.days.length} 天):` + (diff.length ? `${diff.length} 天對不上  ⚠ 需重抓` : '逐日車次相同'));
    for (const d of diff) console.log(`  ${d.day} 官方 ${d.official} 班(ODS ${d.updateTime})、班表 ${d.ours} 班:`
      + [d.added.length ? `官方多出 ${d.added.join('、')}` : null, d.removed.length ? `班表多出 ${d.removed.join('、')}` : null].filter(Boolean).join(';'));
  }
}
const dayList = (label, a) => a.length ? `${label} ${a.slice(0, 12).join('、')}${a.length > 12 ? `…共 ${a.length} 班` : ''}` : null;
const dayDiffs = days => days.filter(d => d.added.length || d.removed.length || d.retimed.length);
const printDays = days => { for (const d of dayDiffs(days)) console.log(`  ${d.day} 官方 ${d.official} 班、班表檔 ${d.ours} 班:`
  + [dayList('官方多出', d.added), dayList('班表多出', d.removed), dayList('時刻或停靠不同', d.retimed)].filter(Boolean).join(';')); };
if (hm.thsr) {
  const n = dayDiffs(hm.thsr.days).length;
  console.log('\n▍高鐵官方逐日班次(TDX vs 正式站班表檔):' + (hm.thsr.error ? `✗ 沒比成:${hm.thsr.error}`
    : n ? `${hm.thsr.days.length} 天裡 ${n} 天對不上  ⚠ 需重抓上線(npm run fetch-schedule && npm run check-schedule,與台鐵同一條)`
      : `今天起 ${hm.thsr.days.length} 天逐班相同(檔案到 ${hm.thsr.rangeEnd})`));
  printDays(hm.thsr.days);
}
if (hm.afr) {
  const n = dayDiffs(hm.afr.days).length;
  console.log('\n▍阿里山林鐵官方時刻表(官網 vs 正式站班表檔):' + (hm.afr.error ? `✗ 沒比成:${hm.afr.error}`
    : n ? `${hm.afr.days.length} 天裡 ${n} 天對不上  ⚠ 要改班表檔` : `今天起 ${hm.afr.days.length} 天逐班相同`));
  printDays(hm.afr.days);
  for (const x of hm.afr.notYet) console.log(`  (${x})`);
  if (hm.afr.promote) console.log(`  ⚠ ${hm.afr.promote} 起的新表還沒搬到頂層,舊版 App 仍顯示舊表:node scripts/promote_afr_period.mjs`);
}
if (hm.tra && hm.tra.stations) {
  const st = hm.tra.stations;
  const watching = `監看 ${[...TRA_WATCH_CODES.map(c => '站碼' + c), ...TRA_WATCH_NAMES.map(n => '站名' + n)].join('、') || '(無)'}`;
  if (st.error) console.log(`\n▍台鐵官方站清單:✗ ${st.error}`);
  else if (st.hits.length) {
    console.log(`\n▍台鐵官方站清單:${st.total} 站,${watching}`);
    for (const h of st.hits) console.log(`  ★ ${h} → 停下來確認;整進站序/線形/i18n 之後才把該筆從 TRA_WATCH_* 移除`);
  } else if (st.firstRun) console.log(`\n▍台鐵官方站清單:${st.total} 站,首次建立基準(不算變動),${watching}`);
  else if (st.changed) console.log(`\n▍台鐵官方站清單:${st.total} 站  ⚠ 指紋變了(基準 ${st.prevTotal} 站),有站新增/移除/改名,要人看`);
  else console.log(`\n▍台鐵官方站清單:${st.total} 站,與基準一致,${watching}`);
}
if (hm.tdx.errors.length || hm.news.errors.length || hm.trtc.errors.length) {
  console.log('\n▍探針錯誤(這些來源今天沒驗到,不等於沒變):');
  for (const e of [...hm.tdx.errors, ...hm.trtc.errors, ...hm.news.errors]) console.log(`  ${e.key || e.name}: ${e.error}`);
}
if (report.fatal) console.log('\n✗ 探針中斷:\n' + report.fatal);
console.log(`\n判定:${report.verdict}`);

// --accept 才寫基準:預設「只看不收」,這樣同一天重跑兩次不會第二次就靜音。
if (hasFlag('--accept') && !probeFailed) {
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 1));
  console.log(`基準已更新 → ${path.relative(ROOT, STATE_FILE)}`);
}
const jsonOut = flagVal('--json');
if (jsonOut) { mkdirSync(path.dirname(jsonOut), { recursive: true }); writeFileSync(jsonOut, JSON.stringify(report, null, 1)); }

process.exit(probeFailed ? 1 : acted ? 10 : 0);
