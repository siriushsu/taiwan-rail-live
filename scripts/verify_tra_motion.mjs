// 台鐵誤點套用到畫面的驗收。
//
// 規則（網頁與 App 相同）：誤點增減都在收到的當下生效，位置＝表定時刻往回推「回報分鐘 × 60」秒。
//   不慢慢追、不加推估秒差。沒有新資料時，車只能照班表往前走，不得自己移動。
// 站內待避／交會推定會另外把車留在站內，由 verify_physical_no_overlap 專責，本檔關掉它單獨量誤點。
// 站間跟車與對向讓行會讓畫面暫時落後或提前，由 verify_tra_live_follow 專責，本檔同樣關掉。
//
// 速度量的是未經任何夾限的地圖位移，不讀 #fpSpd：那個字印出來之前就被 speedCapOf 夾過了。
//
// 突變：MUTATE=ease 把誤點改回慢慢追，MUTATE=drift 讓車在暫停時自己走；各自應該紅。正常驗收勿帶。
//
// 用法：npm run check-tra-motion                                  ← 自己起純靜態 server（出貨鏈走這條）
//       ENGINES=chromium,webkit npm run check-tra-motion
//       PORT=6400 ROOT=<受測樹> node scripts/verify_tra_motion.mjs  ← 改連已在跑的 static server，G0 驗它服的是不是這棵樹
import { createRequire } from 'module';
import { createHash } from 'crypto';
import { createServer } from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.ROOT || path.join(HERE, '..'));
// 沒給 PORT 就自己起：純靜態、/api 一律 404（同 python3 -m http.server）。本檔只吃 /data 的台鐵班表，tra-live
// 本來就擋掉，所以出貨鏈跑它不會打到任何上游。node 的 listen backlog 是 511，沒有 python 那種冷快取整批 RST（見開機重試）。
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.geojson': 'application/geo+json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let PORT = Number(process.env.PORT);
const OWN_SERVER = !PORT;
if (OWN_SERVER) {
  const server = createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    let fp = path.join(ROOT, decodeURIComponent(u.pathname));
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
    // 要比 ROOT + 分隔符：只比 ROOT 的話，/..%2F<ROOT 同名前綴的兄弟目錄>/… 也服得到
    if (u.pathname.startsWith('/api/') || !path.resolve(fp).startsWith(ROOT + path.sep) || !fs.existsSync(fp)) { s.statusCode = 404; return s.end(); }
    s.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
    s.end(fs.readFileSync(fp));
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  PORT = server.address().port;
}
const ENGINES = (process.env.ENGINES || 'chromium').split(',').map(s => s.trim()).filter(Boolean);
const req = createRequire(fs.existsSync(path.join(ROOT, 'node_modules/playwright'))
  ? path.join(ROOT, 'package.json') : '/Users/xuxiang/Code/捷運小動畫/package.json');
const pw = req('playwright');

// G0（心得 32）：驗的必須是當前工作樹
const diskMd5 = createHash('md5').update(fs.readFileSync(path.join(ROOT, 'index.html'))).digest('hex');
const servedMd5 = createHash('md5').update(Buffer.from(
  await (await fetch(`http://127.0.0.1:${PORT}/index.html`)).arrayBuffer())).digest('hex');
console.log(`G0 target=${ROOT}\n   disk=${diskMd5}\n   serve=${servedMd5}`);
if (diskMd5 !== servedMd5) { console.error('G0 FAIL：server 提供的不是目標樹的 index.html'); process.exit(1); }

const results = [];
const check = (n, pass, detail) => { results.push({ n, pass }); console.log(`${pass ? 'PASS ' : 'FAIL '} ${n} — ${detail}`); };
const PIN_SEC = 12 * 3600;   // 見下方「時鐘要釘」
const hms = s => new Date(Math.round(s) * 1000).toISOString().slice(11, 19);

for (const eng of ENGINES) {
  const browser = await pw[eng].launch();
  const page = await browser.newPage();
  page.on('pageerror', e => console.error('PAGEERROR', e.message));
  // 只擋 tra-live：本檔靠注入 state.live 的假誤點量測，頁面每分鐘的輪詢會把整顆 state.live 換掉。
  await page.route('**/*tra-live*', r => r.abort());
  // 也要等實體股道：trainPosAt 第一行先問 railIslandPhysical.sample()，出貨畫面上的台鐵位置是它給的。
  // 它比 state.trains 晚就緒（verify_physical_no_overlap 檔頭）；只等 state.trains 的話，量測途中才換軌，
  // B2／C 的位移取樣會橫跨「示意線形 → 實體股道」那一跳（2026-09-19 探針：開量時未載入、量到 G2 時已載入）。
  // 連外部 server（給了 PORT）時，股道沒就緒就整頁重開，最多三次：python3 -m http.server 的 listen backlog
  // 只有 5，冷快取開頁那一整批平行請求偶爾被 RST（2026-09-19 實測 chromium 每次新開瀏覽器 2/12 次
  // ERR_CONNECTION_RESET、股道模組 import 失敗，railIslandPhysical 永遠掛不上；webkit 0/6）。那是本機 server
  // 的環境條件，不是受測物。自己起的 node server 沒有這個條件，開一次就要成——那裡重開只會把「股道模組
  // 間歇性載不到」這種真缺陷蓋掉。不成就照樣開量，由 P0 具名轉紅，不讓它變成一個沒有名字的逾時。
  let boots = 0, physOk = false;
  while (!physOk && boots < (OWN_SERVER ? 1 : 3)) {
    boots++;
    await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => typeof state !== 'undefined' && state.trains && state.trains.some(t => t.sys === 'tra_sched' && t.stops && t.stops.length),
      null, { timeout: 180000 });
    physOk = await page.waitForFunction(() => !!window.railIslandPhysical, null, { timeout: 30000 }).then(() => true, () => false);
  }
  // 🔴 時鐘要釘（2026-09-19）：下面的選車式 inRun 拿 simSec 比 stops 的原始秒數，而 simSec 原本就是真實牆鐘。
  //   深夜（末班過後到首班之前）沒有台鐵車在跑 ⇒ 沒有位置可量，位置類判準不是假紅就是空過。
  //   手法照 repo 慣例（verify_query_tab／verify_search_train_type）：先重綁 nowSecOfDay——liveActive() 拿它判
  //   「回看過去」，切群組也會把 simSec 拉回它——再 setSimSec。P0 斷言釘鐘真的生效。
  await page.evaluate(sec => { nowSecOfDay = () => sec; setSimSec(sec); state.clockAtNow = false; }, PIN_SEC);

  const r = await page.evaluate(async mutate => {
    globalThis.TRA_INFER = '';
    globalThis.TRA_LIVE_FOLLOW = false;
    // 排位一格算一次，暫停而且沒有新資料時不重算：關掉之後先讓畫面照常走，等排好的站位清掉再暫停，下面量的才是誤點本身。
    const frame = () => new Promise(r => requestAnimationFrame(r));
    for (let i = 0; i < 300 && traLFSince() >= 0; i++) await frame();
    state.playing = false;                // 由本腳本自己推進 simSec，不讓 tick 插手
    const STEP = 2;                       // 每步 2 模擬秒
    const out = { applyBad: [], applied: 0, compared: 0, pausedBad: [], jumpBad: [], heldBad: [], capBad: [], rateBad: [], samples: 0, pausePairs: 0, posPairs: 0, moved: 0 };
    if (mutate === 'ease') {
      const direct = liveDelaySec, seen = new Map();
      liveDelaySec = tr => {
        const target = direct(tr), e = seen.get(tr), cur = e ? e.cur : 0;
        const adv = e ? Math.max(0, state.simSec - e.sim) : 0;
        const next = target > cur ? Math.min(target, cur + adv * .75) : Math.max(target, cur - adv);
        seen.set(tr, { cur: next, sim: state.simSec });
        return next;
      };
    } else if (mutate === 'drift') {
      const direct = liveDelaySec, t0 = performance.now();
      liveDelaySec = tr => { const v = direct(tr); return v ? v - (performance.now() - t0) / 1000 : v; };
    }

    const cand = state.trains.filter(t => t.sys === 'tra_sched' && t.stops && t.stops.length > 3 && !t.loop);
    const inRun = cand.filter(t => {
      const s = t.stops; return state.simSec > s[0].depSec + 120 && state.simSec < s[s.length - 1].arrSec - 120;
    });
    const use = (inRun.length ? inRun : cand).slice(0, 20);
    const onTime = cand.find(t => !use.includes(t));
    // P0 的量：釘鐘生效、實體股道已接手、受測車此刻真的畫在地圖上（問產品 trainPos，不問班表秒數）
    out.p0 = { cleared: traLFSince() < 0, simSec: state.simSec, now: nowSecOfDay(), phys: !!window.railIslandPhysical, inRun: inRun.length,
      nUse: use.length, useOnMap: use.filter(t => trainPos(t, state.simSec)).length };
    const report = min => { state.live = { map: new Map(min == null ? [] : use.map(t => [String(t.train), min])), at: Date.now(), delayed: min ? use.length : 0, srcAt: '' }; };

    // 第一段：首見、小增、大增、小減、大減、收回。模擬時間不前進，查詢的當下就要等於回報分鐘數。
    for (const [label, min] of [['首見 4 分', 4], ['4→6 分', 6], ['6→20 分', 20], ['20→17 分', 17], ['17→3 分', 3], ['回報消失', null]]) {
      const before = use.map(t => trainPos(t, state.simSec));
      report(min);
      use.forEach((t, i) => {
        const v = liveDelaySec(t), want = (min || 0) * 60, pos = trainPos(t, state.simSec), at = trainPosAt(t, state.simSec - want);
        // 誤點大到還沒從始發站開出時，車停在始發月台等，不在這條比對範圍
        const started = state.simSec - want >= t.stops[0].depSec;
        const off = !started ? 0 : pos && at ? haversineKm(pos, at) * 1000 : pos || at ? Infinity : 0;
        if (started) out.compared++;
        out.applied++;
        if (v !== want || off > .1) out.applyBad.push({ label, train: String(t.train), v, want, off });
        if (before[i] && pos && haversineKm(before[i], pos) * 1000 > 1) out.moved++;
      });
    }

    // 第二段：帶著 10 分誤點暫停約 0.7 秒真實時間。沒有新資料、時鐘不走，數值與位置都不准變。
    report(10);
    for (let i = 0; i < 3; i++) await frame();   // 畫面收下這一筆時會照新的位置重選股道，那一格不算「沒有新資料」
    const v0 = use.map(t => liveDelaySec(t)), p0 = use.map(t => trainPos(t, state.simSec)), sim0 = state.simSec;
    for (let i = 0; i < 40; i++) await new Promise(r => requestAnimationFrame(r));
    out.simMoved = state.simSec - sim0;
    use.forEach((t, i) => {
      const v = liveDelaySec(t), p = trainPos(t, state.simSec);
      if (v !== v0[i]) out.pausedBad.push({ train: String(t.train), from: v0[i], to: v });
      if (p0[i] && p) {
        out.pausePairs++;
        const m = haversineKm(p0[i], p) * 1000;
        if (m > .1) out.jumpBad.push({ train: String(t.train), m: +m.toFixed(1) });
      }
    });

    // 第三段：誤點不變、時鐘照走。誤點值不得漂移，車不得被額外擋下，畫面速度不得超過車種極速。
    let prev = use.map(t => trainPos(t, state.simSec));
    for (let k = 0; k < 200; k++) {
      state.simSec += STEP;
      state.live.at = Date.now();
      await new Promise(r => requestAnimationFrame(r));
      const now = use.map(t => trainPos(t, state.simSec));
      use.forEach((t, i) => {
        out.samples++;
        const v = liveDelaySec(t), h = blockHoldSec(t);
        if (v !== 600) out.rateBad.push({ train: String(t.train), v });
        if (h !== 0) out.heldBad.push({ train: String(t.train), h });
        if (prev[i] && now[i]) {
          out.posPairs++;
          const kmh = haversineKm(prev[i], now[i]) / STEP * 3600, lim = speedCapOf(t) + 2; // ＋2 吸收取樣量化
          if (kmh > lim) out.capBad.push({ train: String(t.train), kmh: Math.round(kmh), lim: Math.round(lim) });
        }
      });
      prev = now;
    }
    out.capBad.sort((x, y) => y.kmh - x.kmh);
    if (onTime) { out.onTimeVal = liveDelaySec(onTime); out.onTimeEntry = _easedShift.has((onTime._rday || '') + '|' + (onTime.sys || 'tra_sched') + ':' + onTime.train); }
    for (const k of ['applyBad', 'pausedBad', 'jumpBad', 'heldBad', 'capBad', 'rateBad']) out[k] = { n: out[k].length, eg: out[k].slice(0, 3) };
    return out;
  }, process.env.MUTATE || '');

  check(`[${eng}] P0 前提：時鐘釘在 ${hms(PIN_SEC)}、實體股道已接手、受測車此刻都畫在地圖上（否則位置判準量的是「沒有車」）`,
    Math.abs(r.p0.simSec - PIN_SEC) < 60 && r.p0.now === PIN_SEC && r.p0.phys && r.p0.cleared && r.p0.inRun > 0 && r.p0.useOnMap === r.p0.nUse,
    `模擬時刻 ${hms(r.p0.simSec)}、nowSecOfDay ${hms(r.p0.now)}、railIslandPhysical ${r.p0.phys ? '已載入' : '未載入'}（開機 ${boots} 次）、排位${r.p0.cleared ? '已清掉' : '還留著'}、`
      + `此刻在跑 ${r.p0.inRun} 班、受測 ${r.p0.nUse} 台中 ${r.p0.useOnMap} 台在地圖上`);

  const eg = x => `${x.n} 筆，例：${JSON.stringify(x.eg)}`;
  check(`[${eng}] A 首見、增、減、收回，誤點與地圖位置都在收到的當下等於回報分鐘數`,
    r.applyBad.n === 0 && r.compared > r.applied / 2, r.applyBad.n ? eg(r.applyBad) : `${r.applied} 次數值相符，其中 ${r.compared} 次已開出、位置也相符`);
  check(`[${eng}] B1 暫停而且沒有新資料時，誤點值不得自己變動`,
    r.pausedBad.n === 0 && r.simMoved === 0, r.simMoved !== 0 ? `前提不成立：模擬時間走了 ${r.simMoved} 秒` : r.pausedBad.n ? eg(r.pausedBad) : '逐值不變');
  check(`[${eng}] B2 暫停而且沒有新資料時，車不得在地圖上移動`,
    r.jumpBad.n === 0 && r.simMoved === 0, r.jumpBad.n ? eg(r.jumpBad) : `${r.pausePairs} 台位置不變`);
  check(`[${eng}] C1 誤點不變時，行駛中的誤點值不得漂移`, r.rateBad.n === 0, r.rateBad.n ? eg(r.rateBad) : `${r.samples} 個取樣都是 600 秒`);
  check(`[${eng}] C2 誤點不變時，畫面速度不得超過車種極速`, r.capBad.n === 0, r.capBad.n ? eg(r.capBad) : `${r.posPairs} 個取樣零次超標`);
  check(`[${eng}] C3 沒有任何車被額外擋下`, r.heldBad.n === 0, r.heldBad.n ? eg(r.heldBad) : `${r.samples} 個取樣都是 0 秒`);
  check(`[${eng}] D 分母：地圖上真的量得到車，而且誤點改變時車真的換了位置`,
    r.pausePairs > 0 && r.posPairs > 0 && r.moved > 0, `暫停 ${r.pausePairs} 台、行駛 ${r.posPairs} 個取樣、誤點改變而換位置 ${r.moved} 次`);
  check(`[${eng}] E 準點控制組：零誤點的車不建立漸變條目，值恆為 0`,
    r.onTimeVal === 0 && r.onTimeEntry === false, `liveDelaySec=${r.onTimeVal}、_easedShift 有條目=${r.onTimeEntry}`);

  await browser.close();
}

const bad = results.filter(r => !r.pass).length;
console.log(`\n合計 ${results.length - bad} PASS / ${bad} FAIL`);
process.exit(bad ? 1 : 0);
