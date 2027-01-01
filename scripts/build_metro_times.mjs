#!/usr/bin/env node
// 捷運實際時刻表:TDX StationTimeTable(逐站發車時刻)→ 逐班車清單,供前端以真實時鐘定位列車。
//   輸入 data/tdx/{OP}_StationTimeTable.json + {OP}_Station.json + 前端線檔 data/*.json
//   輸出 data/{trtc,krtc,tymc,ntdlrt,ntalrt,tmrt,sanying}_times.json
// 重建法:每條營運路線(RouteID×方向×目的地×營運日)沿站序做「單調鏈匹配」——
//   相鄰站的預期行駛秒(線檔 segs.run+停站)開時間窗,發車時刻逐站串成一班車;
//   窗前多出的發車=中途始發(如板南線亞東醫院加班車),缺配對=通過不停(機捷直達)。
// 台中捷運/三鶯線無 StationTimeTable → 以官方班距+首末班合成(estimated 標記)。
// 輸出格式:lines[id] = { days:[週日..週六 → set 名], sets:{名:[班...]}, holiday:國定假日 set 名,
//   kinds:{名:車種字串} };
//   一班 = [idx,sec, idx,sec, ...] 攤平的 (線檔站序 index, 當日發車秒) 對,跨午夜 sec>86400。
//   kinds 只在上游有 TrainType 時輸出(目前只有機捷):與同名 set 等長同序,一班一字元
//   —— 機捷 '1'=普通車 '2'=直達車(TDX TrainType 原值),'0'=官方未標。
// 用法:node scripts/build_metro_times.mjs [--force-trtc] [--only=<字串>]
//   --force-trtc:無視下面的 TRTC 來源閘門硬重建北捷(補齊前只用於驗證,不要拿產物出貨)。
//   --only=<字串>:只重建輸出檔名含該字串的系統(如 --only=sanying)。data/tdx 是未追蹤快照,
//     工作樹裡常常是空的,這時整份重跑會在第一個吃 TDX 的系統就 ENOENT 中斷,連不吃 TDX 的
//     合成線(三鶯線)都重建不了;要重跑全部就先 python3 scripts/fetch_tdx.py 補快照。
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applySpecialOps } from './special_ops.mjs';
import { applyGapFill } from './metro_times_gapfill.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const DWELL = 25; // 缺值時的停站秒(與前端 DWELL_SEC 一致)
const DAY_KEYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']; // index = JS getDay()
const toSec = hm => { const [h, m] = hm.split(':').map(Number); return h * 3600 + m * 60; };

// ── 線檔工具:站名→index、相鄰站行駛秒 ──
function lineCtx(line) {
  const idxOf = new Map();
  line.stations.forEach((s, i) => {
    if (idxOf.has(s.name)) throw new Error(`${line.id}: 站名重複 ${s.name}`);
    idxOf.set(s.name, i);
  });
  const n = line.stations.length;
  // runs[i] = 站 i→i+1 行駛秒(環線 runs[n-1]=閉合段);缺 TDX 值以站距/35km/h 估
  const nRuns = line.loop ? n : n - 1;
  const runs = [];
  for (let i = 0; i < nRuns; i++) {
    const sg = line.segs && line.segs[i];
    if (sg && sg.run > 0) { runs.push(sg.run); continue; }
    const a = line.stations[i], b = line.stations[(i + 1) % n];
    const d = i === n - 1 && line.loop ? (line.loopLen - a.d) : Math.abs((b.d ?? 0) - (a.d ?? 0));
    runs.push(Math.max(30, Math.round((d || 1) / 35 * 3600)));
  }
  const dwellOf = i => Math.min(60, line.stations[i].dwell || DWELL); // 終端折返數分鐘不算沿途停站
  return { idxOf, runs, dwellOf, n };
}
// 行進方向上的預期秒與步數:非環線雙向皆可;環線依 asc 繞行(含跨縫)
function makeDirFns(ctx, loop, asc) {
  const { runs, dwellOf, n } = ctx;
  const steps = (a, b) => loop ? (asc ? (b - a + n) % n : (a - b + n) % n) : Math.abs(b - a);
  const expected = (a, b) => {
    const k = steps(a, b);
    let t = 0, cur = a;
    for (let s = 0; s < k; s++) {
      if (!loop) { const lo = Math.min(a, b) + s; t += runs[lo]; }
      else if (asc) { t += runs[cur]; cur = (cur + 1) % n; }
      else { cur = (cur - 1 + n) % n; t += runs[cur]; }
      if (s < k - 1) t += dwellOf(loop ? cur : Math.min(a, b) + s + 1);
    }
    return t;
  };
  return { steps, expected };
}

// ── 單一記錄的發車清單:凌晨 4 點前一律視為跨午夜(+86400)後整段排序去重。
// 不信 Sequence:TDX 偶見亂序(淡海假日把 00:0x 擺在清晨段中間)與整段重複(環狀線幸福站假日)。
// 04:00–05:29 與 26h 後物理上無班(台灣捷運首班≥05:30、末班≤01:30)→ 髒值剔除;
// 上限原本是 25h(01:00),北捷 8/31 改點後淡水信義線往淡水末段開到 01:17(紅樹林),板南線到 01:12:
// 紅樹林往淡水一筆記錄 01:00 後有 3 個時刻 → 被判整筆損壞丟掉,整條線往淡水每班都跳過紅樹林,
// 末班車在 01:00 後的各站也被剪掉。全快照 01:00–04:00 只有 01:00–01:29 這一段有值,留到 02:00 為界。
// 髒值 ≥3 筆代表整筆記錄損壞(如環狀線頭前庄假日),回傳 null 整筆跳過。
// arr:發車秒 → 到站秒。鏈匹配用到站時刻開窗(見 chainRoute);沒有到站欄、或到站不在發車前
// 10 分內的髒值,一律視為停站 0 秒(=發車時刻)。目前只有機捷兩者不同,其餘各線 arr 恆等於發車。
function depsOf(timetables) {
  const set = new Set();
  const arr = new Map();
  let junk = 0;
  for (const t of timetables) {
    let s = toSec(t.DepartureTime ?? t.ArrivalTime);
    if (s < 4 * 3600) s += 86400;
    if ((s >= 4 * 3600 && s < 5.5 * 3600) || s > 26 * 3600) { junk++; continue; }
    set.add(s);
    let a = t.ArrivalTime ? toSec(t.ArrivalTime) : s;
    if (a < 4 * 3600) a += 86400;
    if (!(a <= s && s - a <= 600)) a = s;
    if (!arr.has(s)) arr.set(s, a);
  }
  if (junk >= 3) return null;
  return { deps: [...set].sort((a, b) => a - b), arr };
}

// 相鄰記錄站的「典型行駛秒」:對前站每班發車找後站最近的下一個到站,取中位數;
// 另取各站典型停站秒(到站→發車)的中位數。自我校準,不信 S2S(高捷橘線 S2S 有 240s 但實跑
// 120s 的髒值);樣本不足退回線檔預期。
// 為什麼分開算行駛與停站:停站秒不是常數。機捷普通車多數班次在長庚要停 4 分等直達車超車,
// 同站的區間車、尖峰跳站普通車、以及那一格沒有直達車的普通車只停 0~1 分;合成一個「發車→發車」
// 中位數(林口→長庚 420 秒)會讓只停 1 分的車整整晚 4 分鐘去搶下一班車的時刻——平日山鼻 07:37
// 區間車就是這樣在林口斷掉。到站時刻不含本站停站,拿它開窗就沒有這個問題。
// 到站=發車的線(目前機捷以外全部):停站中位數恆 0。
// 行駛秒取「該時段附近」的官方值,不取全日單一值:官方時刻表的站間時間本來就隨時段排
// (中和新蘆線古亭→東門 尖峰 3 分、離峰 4~5 分;高雄環狀輕軌假日凱旋中華→夢時代 中午 4 分、
// 平日同時段 2 分;機捷台北→三重 傍晚 5 分、深夜 7~8 分)。拿全日中位數開窗,官方排得比中位數長的
// 那些班就掉出窗、被切成兩台。取法:前站發車 ±60 分內的樣本取中位數;不足 5 個就往外擴到時間上最近的
// 5 個,但不越過 ±3 小時——擴到 3 小時內湊得到 2 個就用那些;連 2 個都湊不到才不設界取最近 5 個;
// 整組不足 5 個就用整組全部——都是這組車自己的官方時刻。
// 為什麼要有 ±3 小時的界:機捷 SP3 增開車平日 5 班(18:04/18:19/18:34 台北→三重 6 分,23:23/23:38 8 分),
// 不設界會讓深夜兩班拿整組中位數 6 分開窗,三重 8 分掉出窗、又被切成「台北→山鼻」與「三重→林口」
// (2026-09-22 TDX 把 18:04 上架、整組 4 班變 5 班;偶數 4 班時中位數恰好落在 8 分才一直沒炸)。
// 深夜班的行駛秒拿傍晚的來湊,本來就不是同一個時段的官方排法。門檻不直接降成 2:淡海藍海線假日
// 深夜(104 班的組)±60 分只有一兩個樣本,降成 2 會把 23:34/23:55 兩班切成四段。
// 只有整組一個樣本都沒有,才退回線檔的站間秒(線檔 segs.run 本身也是官方站間行駛時間;線檔缺值的段
// 才以站距/35km/h 推估,見 lineCtx)。
function calibrate(stns, dir) {
  const arrsOf = s => s.deps.map(d => s.arr.get(d)).sort((a, b) => a - b);
  const dwell = stns.map(s => {
    const ds = s.deps.map(d => d - s.arr.get(d)).sort((a, b) => a - b);
    return ds.length ? ds[Math.floor(ds.length / 2)] : 0;
  });
  const median = xs => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];
  // samples[k] = 站 k 每個發車 → [發車秒, 到站 k+1 的行駛秒],依發車排序。
  // 配對分兩步:先照舊「發車後第一個到站」取全日中位數 g,再讓每個發車配「最接近 發車+g」的到站。
  // 只用第一步不行:班距短於行駛秒的時段,發車後第一個到站是前一班車(環狀線平日中和 Y12 記錄排除後,
  // 景安→橋和兩站官方 5 分,尖峰班距 4~5 分,第一步在尖峰整段配成 1 分)。全日中位數被離峰稀釋
  // 看不出來,改取時段中位數就會被尖峰的錯配主導。
  const samples = [];
  for (let k = 0; k + 1 < stns.length; k++) {
    const A = stns[k].deps, B = arrsOf(stns[k + 1]);
    const first = [];
    let j = 0;
    for (const a of A) {
      while (j < B.length && B[j] < a + 15) j++;
      if (j < B.length && B[j] - a <= 1800) first.push(B[j] - a);
    }
    const g = first.length ? median(first) : null;
    const pick = [];
    j = 0;
    if (g != null) for (const a of A) {
      while (j < B.length && B[j] < a + 15) j++;
      let best = -1;
      for (let i = j; i < B.length && B[i] - a <= 1800; i++) {
        if (best < 0 || Math.abs(B[i] - a - g) < Math.abs(B[best] - a - g)) best = i;
        if (B[i] - a > g) break;
      }
      if (best >= 0) pick.push([a, best]);
    }
    // 一個到站只屬於一班車:被兩個發車配到時,只留行駛秒最接近 g 的那個。在後站之前就收班的車
    // 沒有自己的後站到站,「最接近 發車+g」會配到下一班車的到站。2026-09-25 機捷平日 16–20 時
    // 興南一半的車到環北就收班(設計展 ○ A12↔A21 區間車、■ 台北→環北),興南→環北被量成 14 分
    // (實跑 4 分),時段中位數整段翻成 14 分;■ 車與晚 10 分鐘那班普通車在環北的預測到站同分,
    // 搶走普通車的環北記錄——台北 18:04 ■ 被接到老街溪,18:08 普通車反而跳過環北。
    const owner = new Map();
    for (const [a, bi] of pick) {
      const o = owner.get(bi);
      if (o == null || Math.abs(B[bi] - a - g) < Math.abs(B[bi] - o - g)) owner.set(bi, a);
    }
    const ss = pick.filter(([a, bi]) => owner.get(bi) === a).map(([a, bi]) => [a, B[bi] - a]);
    samples.push(ss);
  }
  const memo = new Map();
  // 站 k 在 t 秒發車 → 到站 k+1 的行駛秒
  const runAt = (k, t) => {
    const ss = samples[k];
    // 退回線檔預期時沿用舊的「發車→發車」估計(行駛+25 秒停站),再扣掉後站的停站中位數
    if (!ss.length) return dir.expected(stns[k].idx, stns[k + 1].idx) + 25 - dwell[k + 1];
    const key = k + '|' + t;
    if (memo.has(key)) return memo.get(key);
    const firstAtOrAfter = x => { let lo = 0, hi = ss.length; while (lo < hi) { const m = (lo + hi) >> 1; if (ss[m][0] < x) lo = m + 1; else hi = m; } return lo; };
    let lo = firstAtOrAfter(t - 3600), hi = firstAtOrAfter(t + 3601);
    if (hi - lo < 5) {
      // 先在 ±3 小時內擴到最近 5 個;湊不到 2 個才拿掉界線
      const loB = firstAtOrAfter(t - 3 * 3600), hiB = firstAtOrAfter(t + 3 * 3600 + 1);
      let l = firstAtOrAfter(t), h = l;
      while (h - l < Math.min(5, ss.length) && (l > loB || h < hiB)) {
        if (h >= hiB || (l > loB && t - ss[l - 1][0] <= ss[h][0] - t)) l--; else h++;
      }
      if (h - l >= 2) { lo = l; hi = h; }
      else {
        lo = hi = firstAtOrAfter(t);
        while (hi - lo < Math.min(5, ss.length)) {
          if (hi === ss.length || (lo > 0 && t - ss[lo - 1][0] <= ss[hi][0] - t)) lo--; else hi++;
        }
      }
    }
    const v = median(ss.slice(lo, hi).map(x => x[1]));
    memo.set(key, v);
    return v;
  };
  return { dwell, runAt };
}

// ── 鏈匹配:一條路線(站序已沿行進方向)×一種營運日 → 班車陣列 ──
// shuttle({fromIdx,toIdx,asc}):spec.shuttles 的區間車——從 fromIdx 站生的鏈,在配到 toIdx 站之前不准去配
// toIdx 以外(行進方向前方)的站。區間車在 toIdx 折返、那站沒有它的發車記錄,鏈尾停在前一站後仍是活鏈,
// 跨站窗會隨 gap 放寬(每多跨一站 +40 秒),曾在 8 站外搶走別班普通車的泰山/泰山貴和/新莊副都心記錄,
// 把區間車接成「環北→…→機場第二航廈→泰山→…→台北」、真車則缺三站。真的開過 toIdx 的車
// (平日 07:00 環北始發跳站普通車 A21→A18→A13→A12→A9→…,平日 05:57 A12 始發到老街溪)會配到 toIdx
// 那站,配到後限制解除,不受影響。
function chainRoute(stns, dir, stats, dbg, shuttle) {
  const chains = [];
  const { dwell, runAt } = calibrate(stns, dir);
  const beyondTo = idx => shuttle && (shuttle.asc ? idx > shuttle.toIdx : idx < shuttle.toIdx);
  if (dbg) console.log(`  [dbg] ${dbg} 停站:`, dwell.join(','));
  let active = [];
  for (let k = 0; k < stns.length; k++) {
    const st = stns[k];
    const bBefore = chains.length;
    for (const c of active) {
      // 鏈尾發車 → 本站「到站」,窗與配對都比到站時刻;逐段取這班車經過當時的官方站間秒
      let t = c.last;
      for (let m = c.lastK; m < k; m++) { t += runAt(m, t); if (m + 1 < k) t += dwell[m + 1]; }
      const E = t - c.last;
      const gap = dir.steps(c.lastIdx, st.idx); // 數實際跨過幾站:被 drop 的站不在 stns 裡,但車還是要開過去
      c.pred = c.last + E;
      c.lo = c.last + Math.max(20, E - Math.max(90, E * 0.45)); // 多站跳點(直達車)少算停站時間,窗前緣放寬
      c.hi = c.last + E + 90 + 40 * (gap - 1);
    }
    // 自由配對(不假設先發先到):直達車會在站間超車,嚴格順序會把窗前緣的班誤判成新生。
    // 每個發車在「窗含它的未配對活鏈」中挑 pred 最近的;沒有就是本站始發。
    // 同分(官方時刻只到分,常見)時挑鏈尾最近的——剛配到前一站的那條才是這班車;
    // 舊寫法按陣列順序先到先贏,贏家常是鏈尾停在很上游、只是還沒過期的殘鏈。
    // 2026-09-18 機捷南下末班台北 23:08:官方台北→三重跑 8 分(平常 6 分),多出的 30 秒掉出窗,
    // 台北那一筆落單成殘鏈,在下游同分處搶走真車的記錄,把末班切成兩台錯的車。
    // 連鏈尾都同一站時,先到先配(pred 較早的那條拿較早的發車):發車由早到晚處理,兩條車
    // 距離相等時交給陣列順序,會讓後出發的車搶走前車的時刻。2026-09-18 淡水信義線平日清晨
    // 唭哩岸 06:00、石牌 06:00 兩班:劍潭 06:07/06:09 → 圓山 06:10/06:12,後車先搶 06:10,
    // 兩條鏈此後互相錯接、跳站,被全停站品質閘整班丟掉,官方有的兩班車在畫面上不存在。
    const born = [];
    for (const dep of st.deps) {
      const arr = st.arr.get(dep);
      let best = null, bd = Infinity;
      for (const c of active) {
        if (c._mk === k || arr < c.lo || arr > c.hi) continue;
        if (c._toIdx != null && !c._reachedTo && beyondTo(st.idx)) continue;
        const d = Math.abs(c.pred - arr);
        if (!best || d < bd || (d === bd && (c.lastK > best.lastK ||
          (c.lastK === best.lastK && c.pred < best.pred)))) { best = c; bd = d; }
      }
      if (best) {
        best.stops.push([st.idx, dep]);
        best.last = dep; best.lastIdx = st.idx; best.lastK = k; best._mk = k; best._miss = 0;
        if (best._toIdx === st.idx) best._reachedTo = true;
      } else {
        const c = { stops: [[st.idx, dep]], last: dep, lastIdx: st.idx, lastK: k, pred: dep, _mk: k, _miss: 0,
          _toIdx: shuttle && st.idx === shuttle.fromIdx ? shuttle.toIdx : null, _reachedTo: false };
        chains.push(c); born.push(c);
        if (k > 0) stats.midStart++;
      }
    }
    for (const c of active) if (c._mk !== k) c._miss++;
    if (dbg) console.log(`  [dbg] ${dbg} k${k} idx${st.idx} deps=${st.deps.length} 新生=${chains.length - bBefore} 活鏈=${active.length}`);
    active = active.concat(born).filter(c => c._miss <= 15); // 連 15 站沒配到=已收班/出廠殘鏈
  }
  return chains;
}

// ── 主流程:一組營運路線 → 某前端線的 sets ──
// routeSpecs 項可帶:destIs(只收此終點的記錄)、only(只收這些 StationID)、
// as(虛擬路線名:跨 RouteID 合併記錄,治淡海回程幹線被亂拆在 V-1/V-2/空編號)、
// stitchTo(本組鏈尾接到目標組的中途始發鏈,治藍海支線頭與幹線分家)、noDestOk(不計缺終點)、noOriginBackfill(第一個有記錄站即真起點,不回推始發)、
// requireFirst(只留從此站發起的鏈:幹線記錄混含多線班次時,擋掉對方線造成的幻影中途始發車)、
// fillFrom([{station,dir,tag}]:該站記錄已被 drop 不參與串接,串完再從各路線同站記錄的聯集補回官方時刻,見補回段)、
// destByPattern/originByPattern(StoppingPatternID → 該停靠模式的官方端點 StationID):
//   StoppingPatternID 只在同一個 RouteID 內唯一;覆寫不得掛在 routeId:'*' 或帶 as: 的合併 spec 上
//   (反例:TYMC A-2/dir0 也使用 SP2,且其記錄級終點是 A13),否則會跨路線誤命中。
//   TDX 的 DestinationStaionID 是**記錄級**標籤,一筆記錄裡混著多種停靠模式時它只會是其中一種
//   (機捷 A-1 的 SP1 普通車與 SP5 直達車共用 DestinationStaionID=A22),拿它當直達車的終點
//   就會南下少補一站(鏈尾 A18 到記錄級終點 A22 是四步,被補終點的三步門檻擋掉,於是連正確的
//   終點 A21 都沒補上;A18→A21 其實只有三步,在窗內)、北上憑空多一站
//   (起點回推規則往前補了 A22,而官方 A22 的直達車欄位整欄都是「-」)。
function buildLineTimes(line, routeSpecs, sttCache, stnNameCache, notes, allStop) {
  const ctx = lineCtx(line);
  const groups = new Map();
  for (const spec of routeSpecs) {
    const { op, routeId } = spec;
    const stnName = stnNameCache(op);
    for (const rec of sttCache(op)) {
      if (routeId !== '*' && rec.RouteID !== routeId) continue;
      if (spec.only && !spec.only.includes(rec.StationID)) continue;
      const name = stnName.get(rec.StationID);
      if (!ctx.idxOf.has(name)) continue; // 不在此前端線的站(未通車段等)
      const dest = stnName.get(rec.DestinationStaionID || rec.DestinationStationID) ||
        (rec.DestinationStationName && rec.DestinationStationName.Zh_tw) || '';
      if (spec.destIs && stnNameCache(op).get(spec.destIs) !== dest) continue;
      const days = DAY_KEYS.map(k => rec.ServiceDay[k] ? '1' : '0').join('');
      const nh = !!rec.ServiceDay.NationalHolidays; // 國定假日適用的班表(高捷=假日(週六型),多數系統=週末型)
      if ((spec.drop || []).some(x => x.station === rec.StationID && x.dir === rec.Direction && x.tag === rec.ServiceDay.ServiceTag)) {
        notes.push(`${line.id} ${rec.StationID}/dir${rec.Direction}/${rec.ServiceDay.ServiceTag}: 已知損壞記錄,整筆排除`);
        continue;
      }
      // 依 StoppingPatternID 分流成組:同一(RouteID/方向/終點)裡混著直達與普通車時,
      // chainRoute 的最近時間配對會在直達車超車路段(機捷南下 長庚→台北)把兩種車的到站時刻串錯
      // (issue #9:普通車過長庚只停新北產業、直達車過長庚卻站站停)。同一停靠模式內無超車、
      // FIFO,分開串接才精確。只有機捷(TYMC)帶此欄位;其餘各線 Timetables 無 StoppingPatternID
      // → 全落單一 '' 桶,分組與行為與先前完全一致(no-op)。
      const patBuckets = new Map();
      for (const t of rec.Timetables) {
        const pat = t.StoppingPatternID ?? '';
        if (!patBuckets.has(pat)) patBuckets.set(pat, []);
        patBuckets.get(pat).push(t);
      }
      for (const [pat, tts] of patBuckets) {
        const rs = depsOf(tts);
        if (!rs) {
          notes.push(`${line.id} ${rec.StationID}/dir${rec.Direction}/${rec.ServiceDay.ServiceTag}${pat ? '/' + pat : ''}: 髒值過多(時間亂碼),整筆排除`);
          continue;
        }
        const gname = spec.as || routeId;
        // 記錄級的 dest 對混模式記錄不成立 → 該停靠模式有官方端點就以它為準(見 destByPattern 註解)
        const destId = spec.destByPattern && spec.destByPattern[pat];
        const patternDest = destId && stnName.get(destId);
        if (destId && !patternDest)
          console.warn(`  ⚠ ${line.id} ${routeId}/${pat || "''"}: destByPattern 站號 ${destId} 查不到站名`);
        const groupDest = patternDest || dest;
        const key = [gname, spec.as ? '' : rec.Direction, groupDest, days, nh ? 'H' : '', pat].join('|');
        // 車種:TDX 每筆發車帶 TrainType(機捷 1=普通車 2=直達車),同一 StoppingPatternID 內恆一致
        // → 掛在組上,讓前端不必再用停靠站序回推車種(首末班的跳站普通車回推不出來)。
        const trainType = tts[0].TrainType ?? null;
        if (!groups.has(key)) groups.set(key, { routeId: gname, dir: rec.Direction ?? 0, dest: groupDest, days, nh, tag: rec.ServiceDay.ServiceTag, pat, trainType, spec, stns: new Map(),
          reqFirstIdx: spec.requireFirst ? ctx.idxOf.get(stnName.get(spec.requireFirst)) : null });
        const g = groups.get(key);
        if (g.trainType !== trainType)
          console.warn(`  ⚠ ${line.id} ${routeId}/${pat || "''"}: 同組出現兩種 TrainType(${g.trainType} vs ${trainType}),車種標記以先到者為準`);
        const idx = ctx.idxOf.get(name);
        if (g.stns.has(idx)) { // 同組同站多筆記錄(虛擬路線合併時)→ 取聯集
          const prev = g.stns.get(idx);
          const merged = new Set([...prev.deps, ...rs.deps]);
          g.stns.set(idx, { idx, deps: [...merged].sort((a, b) => a - b), arr: new Map([...rs.arr, ...prev.arr]) });
        } else g.stns.set(idx, { idx, deps: rs.deps, arr: rs.arr });
      }
    }
  }
  // pattern 端點覆寫若完全沒對到任何實際 group,上游 pattern 改名時必須明確告警
  for (const spec of routeSpecs) for (const field of ['destByPattern', 'originByPattern']) {
    const byPattern = spec[field];
    if (!byPattern) continue;
    const declared = Object.keys(byPattern);
    const actual = [...new Set([...groups.values()].filter(g => g.spec === spec).map(g => g.pat))];
    if (!actual.some(pat => Object.prototype.hasOwnProperty.call(byPattern, pat)))
      console.warn(`  ⚠ ${line.id} ${spec.routeId} ${field}: 覆寫從未命中;宣告 pattern=${declared.join(',') || '(無)'},實際 pattern=${actual.map(pat => pat || "''").join(',') || '(無)'}`);
  }
  // 異常偵測(只警告不動手):某站班距中位數孤立地低於同組其他站 → 疑似重複互疊的髒記錄
  for (const g of groups.values()) {
    const meds = [...g.stns.values()].map(s => {
      const gaps = s.deps.slice(1).map((v, i) => v - s.deps[i]).sort((a, b) => a - b);
      return { idx: s.idx, med: gaps.length ? gaps[Math.floor(gaps.length / 2)] : 0 };
    });
    if (meds.length < 4) continue;
    const all = meds.map(m => m.med).sort((a, b) => a - b);
    const gm = all[Math.floor(all.length / 2)];
    for (const m of meds) if (m.med && m.med < gm * 0.6 && !meds.some(o => o.idx !== m.idx && Math.abs(o.idx - m.idx) <= 1 && o.med < gm * 0.75))
      console.warn(`  ⚠ ${line.id} ${g.routeId}/${g.dir}/${g.tag} idx${m.idx}: 班距中位數 ${Math.round(m.med / 60)}分 孤立偏低(組中位 ${Math.round(gm / 60)}分),疑似髒記錄`);
  }
  const byDay = Array.from({ length: 7 }, () => []);
  const tagOfDay = Array.from({ length: 7 }, () => new Set());
  const byHol = [], holTags = new Set(); // NationalHolidays 記錄另聚一份:國定假日(含落在平日者)適用
  const stats = { midStart: 0, noDest: 0, dropped: 0, trains: 0, stitched: 0, merged: 0 };
  // 第一遍:各組先鏈起來(暫存,供 stitch)
  const built = [];
  for (const g of groups.values()) {
    const destIdx = ctx.idxOf.get(g.dest);
    let stns = [...g.stns.values()].sort((a, b) => a.idx - b.idx);
    let asc;
    if (line.loop) {
      asc = g.dir === 0; // 環線:Direction 0=站序遞增繞行(速度品質閘會抓出方向誤判)
      if (!asc) stns.reverse();
      if (destIdx != null) { // 起(=終)點旋到最前:一班=一圈,不跨縫
        const oi = stns.findIndex(s => s.idx === destIdx);
        if (oi > 0) stns = stns.slice(oi).concat(stns.slice(0, oi));
      }
    } else {
      const maxI = stns[stns.length - 1].idx, minI = stns[0].idx;
      asc = destIdx == null ? true : destIdx >= maxI;
      if (!asc && destIdx > minI) { console.warn(`  ⚠ ${line.id} ${g.routeId}/${g.dir}: 終點 ${g.dest} 落在路線中段,略過`); continue; }
      if (!asc) stns.reverse();
    }
    const dir = makeDirFns(ctx, !!line.loop, asc);
    const dbg = process.env.DEBUG_GROUP && `${line.id}|${g.routeId}|${g.dir}|${g.tag}`.includes(process.env.DEBUG_GROUP)
      ? `${line.id} ${g.routeId}/${g.dir}/${g.tag}` : null;
    // 錨定傳播:該營運日各站清單互相矛盾(如環狀線假日,offset 整天漂移)→
    // 只取起點站真實發車時刻(首末班/班距為真),沿線以行駛+停站時間推進,不硬配矛盾的中途站
    const anchored = !!(g.spec.anchorTags && g.spec.anchorTags.includes(g.tag) && destIdx != null && !line.loop);
    let useStns = stns, chains;
    if (anchored) {
      useStns = [stns[0]];
      chains = useStns[0].deps.map(dep => {
        const stops = [[useStns[0].idx, dep]];
        let t = dep, cur = useStns[0].idx;
        const step = destIdx > cur ? 1 : -1;
        while (cur !== destIdx) {
          t += dir.expected(cur, cur + step);
          stops.push([cur + step, Math.round(t)]);
          cur += step;
          if (cur !== destIdx) t += ctx.dwellOf(cur);
        }
        return { stops, last: t, lastIdx: destIdx, lastK: 0 };
      });
      notes.push(`${line.id} ${g.routeId}/${g.dir}/${g.tag}: 各站時刻互相矛盾,以起點站 ${useStns[0].idx} 實際發車錨定傳播 ${chains.length} 班`);
    } else {
      const stnNameOf = stnNameCache(g.spec.op);
      const sh = (g.spec.shuttles || []).find(s => s.dir === g.dir && (s.pat ?? '') === (g.pat ?? ''));
      const shuttle = sh && { fromIdx: ctx.idxOf.get(stnNameOf.get(sh.from)), toIdx: ctx.idxOf.get(stnNameOf.get(sh.to)), asc };
      if (sh && (shuttle.fromIdx == null || shuttle.toIdx == null)) console.warn(`  ⚠ ${line.id} ${g.routeId}: shuttles 站號 ${sh.from}/${sh.to} 查不到站序`);
      chains = chainRoute(stns, dir, stats, dbg, shuttle && shuttle.fromIdx != null && shuttle.toIdx != null ? shuttle : null);
    }
    built.push({ g, stns: useStns, asc, dir, destIdx, chains });
  }
  // 碎片合併(組內):一班車在某站漏配會被切成前後兩段——
  // 鏈尾到另一鏈頭若站序相接(1~3 步)且時間吻合行駛預期,併回同一班。
  // 鏈頭必須在鏈尾的行進方向前方:非環線的 steps 是 |b-a| 不分方向,落在鏈尾「後方」的碎片也算
  // 1~3 步,併起來就是一台開回頭的車(2026-09-18 環狀線平日 …9@23:09 接 6@23:19)。站站停的線
  // 會被品質閘整班丟掉、連同兩段真碎片一起消失;可跳站的線(機捷、淡海)則照樣出貨成折返車。
  // 環線的 steps 本來就依 asc 繞行,另有下面的跨縫防線。
  const ahead = (b, from, to) => line.loop || (b.asc ? to > from : to < from);
  for (const b of built) {
    if (b.g.spec.anchorTags && b.g.spec.anchorTags.includes(b.g.tag)) continue;
    const byStart = b.chains.slice().sort((x, y) => x.stops[0][1] - y.stops[0][1]);
    for (const x of b.chains) {
      for (;;) {
        const y = byStart.find(y => !y._merged && y !== x && y.stops[0][1] > x.last &&
          !(line.loop && y.stops[0][0] === b.destIdx) && // 環線不跨縫合併:圈尾接圈頭=把整天縫成一台車
          ahead(b, x.lastIdx, y.stops[0][0]) &&
          b.dir.steps(x.lastIdx, y.stops[0][0]) >= 1 && b.dir.steps(x.lastIdx, y.stops[0][0]) <= 3 &&
          y.stops[0][1] - x.last >= b.dir.expected(x.lastIdx, y.stops[0][0]) * 0.5 &&
          y.stops[0][1] - x.last <= b.dir.expected(x.lastIdx, y.stops[0][0]) + 240);
        if (!y || x._merged) break;
        x.stops = x.stops.concat(y.stops);
        x.last = y.last; x.lastIdx = y.lastIdx;
        y._merged = true; stats.merged++;
      }
    }
    b.chains = b.chains.filter(c => !c._merged);
  }
  // 縫合:支線頭組的鏈尾 → 目標組「中途始發」鏈的頭(同營運日、行進方向一致、時間吻合)
  for (const b of built) {
    if (!b.g.spec.stitchTo) continue;
    const tgt = built.find(x => x.g.routeId === b.g.spec.stitchTo && x.g.days === b.g.days && x.asc === b.asc);
    if (!tgt) continue;
    const heads = b.chains.slice().sort((x, y) => x.last - y.last);
    const cands = tgt.chains.filter(c => c.stops[0][0] !== tgt.stns[0].idx) // 中途始發才需要接頭
      .sort((x, y) => x.stops[0][1] - y.stops[0][1]);
    for (const h of heads) {
      const c = cands.find(c => !c._stitched && c.stops[0][1] > h.last &&
        b.dir.steps(h.lastIdx, c.stops[0][0]) >= 1 && b.dir.steps(h.lastIdx, c.stops[0][0]) <= 4 &&
        c.stops[0][1] - h.last <= b.dir.expected(h.lastIdx, c.stops[0][0]) + 300);
      if (!c) continue;
      c.stops = h.stops.concat(c.stops);
      c._stitched = true; h._consumed = true;
      stats.stitched++;
    }
    b.chains = b.chains.filter(h => !h._consumed);
  }
  // 支線端過濾(requireFirst):幹線記錄混含兩線班次(拆線後的淡海)→
  // 只留從本線支線端發起的鏈,對方線的幹線段/雜訊碎片不會生成幻影班次
  for (const b of built) {
    if (b.g.reqFirstIdx == null) continue;
    const before = b.chains.length;
    b.chains = b.chains.filter(c => c.stops[0][0] === b.g.reqFirstIdx);
    stats.dropped += before - b.chains.length;
  }
  // 孤立碎片:中途冒出、只有一兩筆記錄、下游又沒有任何接得上的發車 → 不是一班車,是別班車的記錄
  // 歸錯了組。不擋的話,下面「末端補終點」會把它補成 2~3 站的短班。2026-09-18 淡海假日:幹線
  // 淡水行政中心/濱海沙崙的記錄在 V-1、V-2 兩組間互相歸錯(V-1 濱海沙崙 08:39 是藍海線 08:22 那班、
  // V-2 的 08:32 是綠山線 08:14 那班),各自成鏈後補成終點短班,正好疊在另一條支線的真車上。
  // 「接得上」用碎片合併的同一個時間窗、看原始記錄而不是別的鏈:記錄被別條鏈認走了也算
  // (機捷平日山鼻 07:37 的長庚 07:48 曾被別條鏈認走,那班是被截斷的真車,不是幻影;截斷本身
  // 已在 v0918e 由 chainRoute 改比到站時刻修掉,這條留著擋同類的「接錯車」)。
  // 三筆以上記錄的鏈不動:末班車在中途收班就長這樣。環線沒有「中途」,不適用。
  if (!line.loop) for (const b of built) {
    const first = b.stns[0].idx, last = b.stns[b.stns.length - 1].idx;
    const before = b.chains.length;
    b.chains = b.chains.filter(c => c.stops[0][0] === first || c.lastIdx === last || c.stops.length > 2 ||
      b.stns.filter(s => ahead(b, c.lastIdx, s.idx)).slice(0, 3).some(s => {
        const e = b.dir.expected(c.lastIdx, s.idx);
        return s.deps.some(t => t - c.last >= e * 0.5 && t - c.last <= e + 240);
      }));
    if (b.chains.length < before) notes.push(`${line.id} ${b.g.routeId}/${b.g.dir}/${b.g.tag}: ${before - b.chains.length} 個中途孤立碎片(下游無接續記錄),不成班`);
    stats.dropped += before - b.chains.length;
  }
  for (const { g, stns, asc, dir, destIdx, chains } of built) {
    // 區間車(spec.shuttles):同一停靠模式裡混著「from 站中途始發、到 to 站折返」的短班,TDX 記錄級
    // 終點仍寫幹線端點(機捷設計展 A12↔A21 區間加班車掛在 SP1、DestinationStaionID=A22/A1)。
    // 鏈從 from 站生、尾巴停在 to 站前 1~3 步(to 站是它的終點,沒有發車記錄)⇒ 補 to 站到達,
    // 不補幹線終點。真的開到幹線終點的車(平日 05:57 A12 始發到老街溪)鏈尾已過 to 站,不受影響。
    const shuttleTo = c => {
      if (c._toIdx == null || c._reachedTo) return null;
      const k = dir.steps(c.lastIdx, c._toIdx);
      return k >= 1 && k <= 3 && ahead({ asc }, c.lastIdx, c._toIdx) ? c._toIdx : null;
    };
    // 末端補終點到達(終點站本身無發車記錄)
    if (destIdx != null) for (const c of chains) {
      const li = c.lastIdx;
      if (li === destIdx) continue;
      const to = shuttleTo(c);
      if (to != null) { c.stops.push([to, c.last + dir.expected(li, to)]); c.lastIdx = to; stats.shuttle = (stats.shuttle || 0) + 1; continue; }
      const k = dir.steps(li, destIdx);
      // 鏈尾與記錄級終點之間還有「本組有發車記錄」的站,這班卻一筆都沒配到 ⇒ 它在那站收班,
      // 不是跳過那站一路開到記錄級終點。機捷設計展 ■「調整為開往A21班次(每站停靠)」(台北 18:04/
      // 18:19/18:34)掛在 SP1、記錄級終點 A22,興南之後就沒有發車記錄;舊寫法補成「興南→老街溪」、
      // 跳過環北。只接手原本會跨站補終點的情況(2~3 步),1 步與 3 步以上照舊。
      const mid = k >= 2 && k <= 3 && !line.loop && stns.find(s => ahead({ asc }, li, s.idx) && ahead({ asc }, s.idx, destIdx));
      if (mid) { c.stops.push([mid.idx, c.last + dir.expected(li, mid.idx)]); c.lastIdx = mid.idx; stats.shuttle = (stats.shuttle || 0) + 1; continue; }
      if (k >= 1 && k <= 3) c.stops.push([destIdx, c.last + dir.expected(li, destIdx)]);
      else if (!g.spec.noDestOk) stats.noDest++;
    }
    // 起點站整份缺記錄(如環狀線大坪林)→ 對「從第一個有記錄站發車」的鏈回推始發
    // spec.noOriginBackfill:第一個有記錄的站就是真起點(北捷 R-2 北投區間車),不回推
    if (!line.loop && destIdx != null && stns.length && !g.spec.noOriginBackfill) {
      const firstIdx = stns[0].idx;
      // 該停靠模式有官方起點(originByPattern)就不做「往前補一站」的通用推測:官方起點站有發車記錄
      // 的班次本來就從那站生鏈,沒有記錄的班次就是從第一個有記錄的站發車。機捷 SP2 北上直達車的
      // 官方起點是 A21 環北 ⇒ 不再憑空生出 A22 老街溪(官方 A22 的直達車欄整欄都是「-」)。
      // 也不准反過來把 A21 補給每一班:2026-09-22 設計展假日班表取消全部南延直達車、假日整組沒有
      // 任何 A21 的 SP2 記錄,舊寫法(!g.stns.has(A21) 就回推)把 69 班 A13 始發直達車全補成
      // 「環北→機場第二航廈」、還跳過高鐵桃園——官網假日直達車欄 A21 整欄是「-」。
      const originId = g.spec.originByPattern && g.spec.originByPattern[g.pat];
      const originIdx = originId
        ? ctx.idxOf.get(stnNameCache(g.spec.op).get(originId))
        : (asc ? firstIdx - 1 : firstIdx + 1);
      // 與 destByPattern 同一組防呆:站號查不到就會靜默退化成「完全不回推」,不叫的話看不出來
      if (originId && originIdx == null)
        console.warn(`  ⚠ ${line.id} ${g.routeId}/${g.pat || "''"}: originByPattern 站號 ${originId} 在此線查不到站序`);
      if (!originId && originIdx >= 0 && originIdx < ctx.n && !g.stns.has(originIdx)) {
        let fixed = 0;
        for (const c of chains) {
          const [fi, fs] = c.stops[0];
          if (fi !== firstIdx) continue;
          c.stops.unshift([originIdx, fs - dir.expected(originIdx, fi) - ctx.dwellOf(fi)]);
          fixed++;
        }
        if (fixed) notes.push(`${line.id} ${g.routeId}/${g.dir}: 起點站無發車記錄,${fixed} 班以行駛時間回推始發`);
      }
    }
    // 站站停的線,車在兩個官方時刻之間跳過的站照樣要停:夾在兩側時刻之間,按行駛時間比例內插。
    // 兩種跳站會補:
    //   1. drop 排除的損壞記錄——環狀線平日中和 Y12 的時刻整份抄成景安 Y11(官方網站「中和站」
    //      的 .odt 下載檔內容其實是景平站,TDX 照抄),留著會把每班車在兩站之間切斷。
    //   2. spec.fillSkips 的線上只跨一站的跳站——那一站剛好缺這一筆,或這一筆跟鄰站撞同一分鐘
    //      (環狀線平日景平/景安 22:56 同分)。不補的話品質閘會因為「跳過有記錄的站」整班丟掉,
    //      等於宣稱官方表上的那班車不存在。只補一站:跨兩站以上的鏈仍交給品質閘擋幻影班次。
    // 補回(spec.fillFrom):被 drop 的站車還是有停,只是那筆記錄混了別線班次不能拿來串接。串完之後,
    // 從各路線同站、同方向、同營運日記錄的聯集,找「夾在這班前後兩個停靠之間、恰好一個」的官方時刻補回;
    // 找不到或不只一個就不補、照舊過站(不內插:站牌時間要照官方),並在建置輸出告警。
    for (const f of g.spec.fillFrom || []) {
      if (f.dir !== g.dir || f.tag !== g.tag) continue;
      const m = ctx.idxOf.get(stnNameCache(g.spec.op).get(f.station));
      const times = [...new Set(sttCache(g.spec.op)
        .filter(r => r.StationID === f.station && r.Direction === f.dir && r.ServiceDay.ServiceTag === f.tag)
        .flatMap(r => (depsOf(r.Timetables) || { deps: [] }).deps))];
      let filled = 0, missed = 0;
      for (const c of chains) {
        const j = c.stops.findIndex((s, i) => i > 0 && Math.min(s[0], c.stops[i - 1][0]) < m && m < Math.max(s[0], c.stops[i - 1][0]));
        if (j < 0) continue;
        const hit = times.filter(t => t > c.stops[j - 1][1] && t < c.stops[j][1]);
        if (hit.length === 1) { c.stops.splice(j, 0, [m, hit[0]]); filled++; } else missed++;
      }
      notes.push(`${line.id} ${g.routeId}/${g.dir}/${g.tag}: ${f.station} 以各路線官方時刻聯集補回 ${filled} 個停靠`);
      if (missed) console.warn(`  ⚠ ${line.id} ${g.routeId}/${g.dir}/${g.tag}: ${f.station} 有 ${missed} 班找不到唯一的官方時刻,照舊過站不停`);
    }
    if (allStop && !line.loop) {
      const stnName = stnNameCache(g.spec.op);
      const droppedIdx = new Set((g.spec.drop || [])
        .filter(x => x.dir === g.dir && x.tag === g.tag)
        .map(x => ctx.idxOf.get(stnName.get(x.station))).filter(i => i != null));
      if (droppedIdx.size || g.spec.fillSkips) {
        let filled = 0;
        for (const c of chains) {
          const out = [c.stops[0]];
          for (let i = 1; i < c.stops.length; i++) {
            const [ia, ta] = c.stops[i - 1], [ib, tb] = c.stops[i];
            const step = ib > ia ? 1 : -1, total = dir.expected(ia, ib);
            const skipsNonDropped = [];
            for (let m = ia + step; m !== ib; m += step) if (!droppedIdx.has(m)) skipsNonDropped.push(m);
            const fillAll = g.spec.fillSkips && skipsNonDropped.length === 1;
            for (let m = ia + step; m !== ib && Math.abs(ib - ia) > 1; m += step) {
              if (!droppedIdx.has(m) && !fillAll) continue;
              out.push([m, Math.round(ta + (tb - ta) * (dir.expected(ia, m) + ctx.dwellOf(m)) / total)]); // 存的是發車秒,含本站停站
              filled++;
            }
            out.push(c.stops[i]);
          }
          c.stops = out;
        }
        if (filled) notes.push(`${line.id} ${g.routeId}/${g.dir}/${g.tag}: 跳過的站以前後官方時刻內插 ${filled} 個停靠`);
      }
    }
    // 品質閘:至少 2 停靠點、時間嚴格遞增、逐段速度 ≤100km/h;
    // allStop 線(乘客列車站站停)不准跳過「該組有記錄」的站——跳站鏈=髒資料湊出的幻影班次
    const good = [];
    for (const c of chains) {
      if (c.stops.length < 2) { stats.dropped++; continue; }
      let ok = true;
      for (let i = 1; i < c.stops.length; i++) {
        const [ia, ta] = c.stops[i - 1], [ib, tb] = c.stops[i];
        const dKm = line.loop
          ? Math.min(Math.abs(line.stations[ib].d - line.stations[ia].d), line.loopLen - Math.abs(line.stations[ib].d - line.stations[ia].d))
          : Math.abs((line.stations[ib].d ?? 0) - (line.stations[ia].d ?? 0));
        if (tb <= ta || (dKm > 0.3 && dKm / ((tb - ta) / 3600) > 100)) { ok = false; break; }
        if (allStop && Math.abs(ib - ia) > 1 && !line.loop) {
          const [lo, hi] = ia < ib ? [ia, ib] : [ib, ia];
          for (let m = lo + 1; m < hi; m++) if (g.stns.has(m)) { ok = false; break; }
          if (!ok) break;
        }
      }
      if (!ok) { stats.dropped++; continue; }
      const tr = c.stops.flat();
      if (g.trainType != null) tr.kind = g.trainType; // 陣列的非索引屬性不會被 JSON.stringify 輸出
      good.push(tr);
    }
    stats.trains += good.length;
    for (let w = 0; w < 7; w++) if (g.days[w] === '1') {
      byDay[w].push(...good);
      tagOfDay[w].add(g.tag);
    }
    if (g.nh) { byHol.push(...good); holTags.add(g.tag); }
  }
  // 各曜日班表去重成 sets(內容相同共用一份)
  const sets = {}; const kinds = {}; const days = []; const seen = new Map();
  // kinds[set 名] = 與該 set 等長同序的車種字串,一班一字元('0'=官方未標);無車種資料的線不輸出
  const kindStr = trains => { const s = trains.map(t => t.kind || 0).join(''); return /[^0]/.test(s) ? s : null; };
  for (let w = 0; w < 7; w++) {
    const trains = byDay[w].slice().sort((a, b) => a[1] - b[1]);
    const sig = trains.map(t => t[1] + '.' + t[0] + '.' + t.length + '.' + (t.kind || 0)).join(',');
    if (!seen.has(sig)) {
      const tag = [...tagOfDay[w]].sort().join('+') || '無班次';
      let key = tag, i = 2;
      while (key in sets) key = tag + i++;
      sets[key] = trains; seen.set(sig, key);
      const ks = kindStr(trains); if (ks) kinds[key] = ks;
    }
    days.push(seen.get(sig));
  }
  // 國定假日 set:內容通常與某週末 set 相同(共用一份,不增檔案大小);高捷=假日(週六型)≠週日,靠 NH 旗標選對
  let holiday = null;
  if (byHol.length) {
    const trains = byHol.slice().sort((a, b) => a[1] - b[1]);
    const sig = trains.map(t => t[1] + '.' + t[0] + '.' + t.length + '.' + (t.kind || 0)).join(',');
    if (!seen.has(sig)) {
      const tag = [...holTags].sort().join('+') || '國定假日';
      let key = tag, i = 2;
      while (key in sets) key = tag + i++;
      sets[key] = trains; seen.set(sig, key);
      const ks = kindStr(trains); if (ks) kinds[key] = ks;
    }
    holiday = seen.get(sig);
  }
  return { days, sets, holiday, kinds, stats };
}

// ── 班距合成(TMRT/三鶯線):首末班+時段班距 → 推算班表 ──
function synthTimes(line, cfg) {
  const ctx = lineCtx(line);
  const dirF = makeDirFns(ctx, false, true);
  const sets = {};
  for (const [tag, sc] of Object.entries(cfg.services)) {
    const trains = [];
    for (const rev of [false, true]) {
      const idxs = [...line.stations.keys()];
      if (rev) idxs.reverse();
      const runAt = dep => { // 一班車:自起點 dep 秒發車,逐站累加行駛秒與停站秒
        const stops = [[idxs[0], Math.round(dep)]];
        let cur = dep;
        for (let i = 1; i < idxs.length; i++) {
          cur += dirF.expected(idxs[i - 1], idxs[i]);
          stops.push([idxs[i], Math.round(cur)]);
          if (i < idxs.length - 1) cur += ctx.dwellOf(idxs[i]);
        }
        return stops.flat();
      };
      let t = sc.first, guard = 0, lastDep = null;
      while (t <= sc.last && guard++ < 500) {
        trains.push(runAt(t));
        lastDep = t;
        const band = sc.bands.find(b => t >= b[0] && t < b[1]);
        t += band ? band[2] : sc.bands[sc.bands.length - 1][2];
      }
      // 末班補一班:班距格點不一定落在 sc.last 上,落不到就等於把官方公告的末班發車時刻整個
      // 抹掉。三鶯線平日 6 分/8 分混排,最後一班停在 23:54,而官方逐站表寫明兩端點末班都是
      // 00:00(2026-09-11 實查 node=863 的 1150814 圖)。first 照官方抄、last 也照官方抄,
      // 兩端都要有車;格點本來就命中 last 的(三鶯線假日、整點整除的班距)不會多出一班。
      if (lastDep !== null && lastDep < sc.last) trains.push(runAt(sc.last));
    }
    sets[tag] = trains.sort((a, b) => a[1] - b[1]);
  }
  return { days: cfg.dayMap, sets, holiday: cfg.dayMap[0] }; // 班距合成線:國定假日=週日型班距
}

// 文湖線是全網唯一沒有官方逐班時刻的線(TDX StationTimeTable 端點說明明文寫「臺北捷運目前無提供
// 文湖線站別時刻表,建議您可使用取得捷運路線發車班距頻率資料」),只能合成。而 TDX 公告的是「範圍」,
// 取中點對 BR 系統性偏疏 ⇒ 畫面比實際少約三成車。下表是 2026-08-02/08-03 用官方逐車 feed 累積
// 8 萬筆到站事件實測的各時段實際班距(中位),對照組 BL 0.93/R 0.99/G 0.98/O 0.99 皆在 0.9~1.1。
// 🔴 這是「只覆蓋 BR 一線」,不是把中點公式改成取範圍下限——後者實測會讓 18 組線×日型中
//    超標的從 4 組變 12 組(小碧潭公告 12~20 卻實際跑 18 分=貼上限)。見
//    memory/metro-offpeak-headway-formula.md。要覆蓋別條線必須先有同等級的實測與對照組。
// 沒量到的時段(平日 06-07、19:30-23、23-24)刻意留空,自動落回公告中點:bands 查表是
// `.find` 取第一個命中,實測帶排在公告帶前面即可,不必去切公告帶。
const BR_MEASURED_HEADWAY = {
  平日: [['07:00', '09:00', 132], ['09:00', '17:00', 276], ['17:00', '19:30', 144]],
  假日: [['06:00', '07:00', 390], ['07:00', '09:00', 366], ['09:00', '17:00', 252],
    ['17:00', '19:30', 240], ['19:30', '23:00', 300], ['23:00', '24:00', 450]],
};

// TDX 班距+首末班 → synthTimes 的 cfg(文湖線/台中捷運這類無逐站時刻表的線)
function tdxSynthCfg({ freqFile, routeId, lineIdF, flFile, terminals, measured }) {
  const freq = J(freqFile), fl = J(flFile);
  const services = {};
  for (const [tag, dayKey] of [['平日', 'Monday'], ['假日', 'Saturday']]) {
    const f = freq.find(x => (!routeId || x.RouteID === routeId) && (!lineIdF || x.LineID === lineIdF)
      && x.ServiceDay && (x.ServiceDay.ServiceTag === tag || x.ServiceDay.ServiceTag === '每日' || x.ServiceDay[dayKey]));
    if (!f || !f.Headways || !f.Headways.length) continue;
    const bands = f.Headways.filter(h => h.MinHeadwayMins > 0).map(h => {
      const a = toSec(h.StartTime); let b = toSec(h.EndTime);
      if (b <= a) b += 86400;
      return [a, b, Math.round((h.MinHeadwayMins + h.MaxHeadwayMins) / 2 * 60)];
    });
    const ends = fl.filter(x => terminals.includes(x.StationID) && (!x.ServiceDay || x.ServiceDay[dayKey]));
    if (!ends.length || !bands.length) continue;
    const first = Math.min(...ends.map(x => toSec(x.FirstTrainTime)));
    const last = Math.max(...ends.map(x => { const s = toSec(x.LastTrainTime); return s < 4 * 3600 ? s + 86400 : s; }));
    const obs = ((measured || {})[tag] || []).map(([a, b, sec]) => [toSec(a), toSec(b) || 86400, sec]);
    services[tag] = { first, last, bands: [...obs, ...bands] }; // 實測帶優先，其餘落回公告中點
  }
  return { services, dayMap: ['假日', '平日', '平日', '平日', '平日', '平日', '假日'] };
}

// ═══════════════ 系統定義與執行 ═══════════════
const _stt = new Map(), _stn = new Map();
const sttCache = op => { if (!_stt.has(op)) _stt.set(op, restoreRoutes(op, J(`data/tdx/${op}_StationTimeTable.json`))); return _stt.get(op); };

// 2027-01-01 起 TDX 的淡海、安坑 StationTimeTable 把 RouteID 清空、拿掉 Direction,只剩終點站(安坑的時刻跟前一版逐筆相同)。
// 兩家都不是環線、各筆的終點都在路線端點 ⇒ 終點就決定方向;去程的終點也決定路線。淡海往紅樹林兩條線共用終點,
// 支線端的站(V10/V11、V26~V28)才分得出來,幹線站留空,由 routeId:'*' 的 spec 接手。只補兩欄都沒給的記錄,上游有給就照上游。
const ROUTE_OF_DEST = {
  NTALRT: { K09: () => ['K-1', 0], K01: () => ['K-1', 1] },
  NTDLRT: { V11: () => ['V-1', 0], V26: () => ['V-2', 0],
    V01: st => [['V10', 'V11'].includes(st) ? 'V-1' : ['V26', 'V27', 'V28'].includes(st) ? 'V-2' : '', 1] },
};
function restoreRoutes(op, recs) {
  const byDest = ROUTE_OF_DEST[op];
  if (!byDest || !recs.some(r => !r.RouteID && r.Direction == null)) return recs;
  const out = recs.map(r => {
    const hit = !r.RouteID && r.Direction == null && byDest[r.DestinationStaionID]?.(r.StationID);
    return hit ? { ...r, RouteID: hit[0], Direction: hit[1] } : r;
  });
  // 安坑同站同終點有兩筆:全程車,與清晨 K06 出發的區間車(舊編號 K-2)。全程車每站班次數都一樣,以只有一筆的站(K01~K05)為準;
  // 兩筆裡不是恰好一筆等於它就認不出來,清掉路線編號交給路線涵蓋閘門擋下。
  if (op === 'NTALRT') {
    const groups = Object.values(Object.groupBy(out, r => `${r.DestinationStaionID}|${r.ServiceDay.ServiceTag}`));
    for (const g of groups) {
      const at = Object.values(Object.groupBy(g, r => r.StationID));
      const full = new Set(at.filter(x => x.length === 1).map(x => x[0].Timetables.length));
      for (const x of at.filter(x => x.length > 1)) {
        const short = x.filter(r => !full.has(r.Timetables.length));
        if (full.size === 1 && x.length === 2 && short.length === 1) short[0].RouteID = 'K-2';
        else for (const r of x) r.RouteID = '';
      }
    }
  }
  console.log(`  ℹ ${op}: TDX 沒給路線編號與方向,依終點站補回(${recs.length} 筆)`);
  return out;
}
const stnNameCache = op => {
  if (!_stn.has(op)) {
    const m = new Map();
    for (const s of J(`data/tdx/${op}_Station.json`)) m.set(s.StationID, s.StationName.Zh_tw);
    _stn.set(op, m);
  }
  return _stn.get(op);
};

const SYSTEMS = [
  { file: 'data/trtc.json', out: 'data/trtc_times.json',
    src: '台北捷運/新北捷運(環狀線)各站時刻表:交通部TDX運輸資料流通服務(FETCH_DATE 抓取);班次依平日/週六/週日/國定假日對應;文湖線無逐站時刻表,以官方班距與首末班推算(非公告時刻)',
    synth: [{ lineId: 'BR', freqFile: 'data/tdx/TRTC_Frequency.json', routeId: 'BR-1',
      flFile: 'data/tdx/TRTC_FirstLastTimetable.json', terminals: ['BR01', 'BR24'],
      measured: BR_MEASURED_HEADWAY }],
    lines: {
      // R-2 是北投發車的區間車(北投↔廣慈/奉天宮、北投→大安):北投本身有記錄,不是「起點站缺記錄」。
      // 不宣告的話起點回推會往淡水方向多補一站,每天 100 多班憑空從復興崗開出來
      // (2026-09-18 對 data.taipei 三種日型:這些復興崗時刻官方一筆都沒有,北投時刻全在)。
      R: [{ op: 'TRTC', routeId: 'R-1' }, { op: 'TRTC', routeId: 'R-2', noOriginBackfill: true }],
      R_XBT: [{ op: 'TRTC', routeId: 'R-3' }],
      G: [{ op: 'TRTC', routeId: 'G-1' }, { op: 'TRTC', routeId: 'G-2' }],
      G_XBT: [{ op: 'TRTC', routeId: 'G-3' }],
      O_XINZHUANG: [{ op: 'TRTC', routeId: 'O-1' }],
      O_LUZHOU: [{ op: 'TRTC', routeId: 'O-2' }],
      BL: [{ op: 'TRTC', routeId: 'BL-1' }, { op: 'TRTC', routeId: 'BL-2' }],
      // 假日資料各站互相矛盾(offset 整天漂移、幸福站雙倍互疊、頭前庄時間亂碼)→ 假日走錨定傳播
      // 平日中和 Y12 兩個方向都是景安 Y11 的複本(官方各站時刻表 PDF 兩站差 3 分,TDX 同分)→ 排除後內插;
      // fillSkips:本線無中途折返,單站缺一筆不該讓整班消失。
      Y: [{ op: 'NTMC', routeId: 'Y-1', anchorTags: ['假日'], fillSkips: true,
        drop: [{ station: 'Y19', dir: 1, tag: '假日' }, { station: 'Y12', dir: 0, tag: '平日' }, { station: 'Y12', dir: 1, tag: '平日' }] }],
    } },
  { file: 'data/krtc.json', out: 'data/krtc_times.json',
    src: '高雄捷運/高雄輕軌各站時刻表:交通部TDX運輸資料流通服務(FETCH_DATE 抓取);高捷班表分平日(週一~四)/假日前一天(週五)/假日(週六)/週日,國定假日跑假日班表',
    lines: {
      KR: [{ op: 'KRTC', routeId: 'R' }],
      KO: [{ op: 'KRTC', routeId: 'O' }],
      C: [{ op: 'KLRT', routeId: 'C' }],
    } },
  { file: 'data/tymc.json', out: 'data/tymc_times.json', allStop: false, // 直達車合法跳站
    src: '桃園機場捷運各站時刻表:交通部TDX運輸資料流通服務(FETCH_DATE 抓取);普通車與直達車皆依實際時刻',
    lines: { A: [
      // SP5=南下直達、SP2=北上直達,兩者都與 SP1 普通車共用同一筆記錄的 DestinationStaionID=A22。
      // 官方(tymetro.com.tw 各站時刻表)：直達車兩端是 A1 台北車站 ↔ A21 環北,不到 A22 老街溪。
      // TDX 2026-11-05(VersionID 2495)起直達車搬出 A-1:A13 起訖的直達車在 A-2,開到 A21 的★與北上◆在新路線 A-4,
      // A-1 只剩 SP1,這兩個覆寫不再命中(建置會印「覆寫從未命中」)。留著是因為機捷路線結構換過不只一次(2026-10-16 一天兩版),
      // 2494 舊結構用同一份設定仍建得出一樣的班表。A-2、A-4 第一個有記錄的站就是真起點,
      // 不宣告 noOriginBackfill 的話北上直達車會憑空從 A14a、A22 開出來。
      // 2026 台灣設計展(9/24–10/11)A12↔A21 區間加班車:官方各站時刻表標「空心圓-增開區間服務班次(A12←→A21,
      // 每站停靠)」,TDX 掛在 SP1 普通車、終點仍寫 A22/A1 ⇒ 用 shuttles 補對折返站(見補終點段)。
      { op: 'TYMC', routeId: 'A-1', destByPattern: { SP5: 'A21' }, originByPattern: { SP2: 'A21' },
        shuttles: [{ dir: 0, pat: 'SP1', from: 'A12', to: 'A21' }, { dir: 1, pat: 'SP1', from: 'A21', to: 'A12' }] },
      { op: 'TYMC', routeId: 'A-2', noOriginBackfill: true },
      { op: 'TYMC', routeId: 'A-3' },
      { op: 'TYMC', routeId: 'A-4', noOriginBackfill: true },
    ] } },
  { file: 'data/ntdlrt.json', out: 'data/ntdlrt_times.json', allStop: false,
    src: '淡海輕軌各站時刻表:交通部TDX運輸資料流通服務(FETCH_DATE 抓取);綠山線/藍海線各依實際時刻',
    // 線檔已拆綠山線(V)/藍海線(VB)兩條實際營運線(分岔在濱海沙崙),各自站序連續。
    // 回程(往紅樹林)的幹線記錄被 TDX 亂拆在 V-1/V-2/空路線編號 → 合併成虛擬路線再鏈;
    // 幹線記錄混含兩線班次 → requireFirst 只留從本線支線端(V10淡海新市鎮/V26漁人碼頭)發起的鏈。
    lines: { V: [
      // 新市一路(V06)假日去程的 V-1、V-2 兩筆記錄都列了兩條線的時刻(班距減半)→ 不拿來串接(會把站間秒校準
      // 與配對一起帶歪),但時刻本身都對(各班＝本線淡金北新 +1 分),車也班班都停(TDX 新市一路平日兩筆記錄
      // 各自列全本線班次;新北捷運 FAQ 稱「重疊區(紅樹林站-濱海沙崙站)」)。舊寫法以為後面會內插補回,但內插只跑
      // allStop 線,淡海假日去程於是每班都過站不停(2026-09-25 網友回報)。fillFrom 串完再從兩筆聯集補回官方時刻
      // (兩筆各漏列幾個,如藍海線 08:49 那班的 08:58 只在 V-1)。
      { op: 'NTDLRT', routeId: 'V-1', destIs: 'V11', drop: [{ station: 'V06', dir: 0, tag: '假日' }],
        fillFrom: [{ station: 'V06', dir: 0, tag: '假日' }] },
      { op: 'NTDLRT', routeId: '*', destIs: 'V01', as: 'V-回程', requireFirst: 'V10',
        only: ['V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08', 'V09', 'V10'] },
    ], VB: [
      { op: 'NTDLRT', routeId: 'V-2', destIs: 'V26', drop: [{ station: 'V06', dir: 0, tag: '假日' }],
        fillFrom: [{ station: 'V06', dir: 0, tag: '假日' }] },
      { op: 'NTDLRT', routeId: '*', destIs: 'V01', as: 'VB-回程', requireFirst: 'V26',
        only: ['V26', 'V27', 'V28', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08', 'V09'] },
    ] } },
  { file: 'data/ntalrt.json', out: 'data/ntalrt_times.json',
    src: '安坑輕軌各站時刻表:交通部TDX運輸資料流通服務(FETCH_DATE 抓取)',
    lines: { K: [{ op: 'NTALRT', routeId: 'K-1' }] } },
  { file: 'data/tmrt.json', out: 'data/tmrt_times.json', estimated: true,
    src: '台中捷運無公開逐班時刻表:以交通部TDX官方班距(各時段)與首末班車推算班次(FETCH_DATE 抓取),非公告時刻',
    synth: [{ lineId: 'TG', freqFile: 'data/tdx/TMRT_Frequency.json', lineIdF: 'G',
      flFile: 'data/tdx/TMRT_FirstLastTimetable.json', terminals: ['G0', 'G17'] }],
    lines: {} },
  { file: 'data/sanying.json', out: 'data/sanying_times.json', estimated: true,
    src: '三鶯線無公開逐班時刻表:營運時段06:00-24:00(各站首末班)與站間行駛時間取自交通部TDX運輸資料流通服務(新北捷運三鶯線,FETCH_DATE 抓取),班距依新北捷運公司公告(平日尖峰06:30-08:30、17:30-19:30 6分/平日離峰及假日8分)合成,非公告時刻',
    // 首末班自 2026-09-12 起改吃 TDX 官方逐站首末班表(該日 TDX 以 NTMC 營運商上架三鶯線):
    //   兩端點 LB01 頂埔 / LB12 鶯桃福德,平日假日都是 06:00 首班、00:00 末班,與先前照抄官方
    //   node=863 公告「6時至24時」得到的值相同,但自此隨官方更新,不必再有人記得回來改。
    //   沿用本檔既有慣例:首/末班是【發車】時刻,故末班 24:00 前發車、跑完全程約 00:28 到站。
    // ⏰ 班距仍是會過期的手抄值,到期必重查 https://www.ntmetro.com.tw/basic/?mode=detail&node=863
    //   官方 node=863 逐字:「將以尖峰(06:30~08:30;17:30~19:30)約 6分鐘、離峰及假日約8分鐘的
    //   班距運行。並視搭乘人潮狀況機動加班。」——本處逐字照抄該組數字,不自行詮釋。
    //   TDX 的 Frequency/NTMC 查無 LB(2026-09-12 實查),所以班距還接不上官方機讀資料。
    //   2026-09-18 TDX 上架 LB:Frequency 與上面手抄值逐字相同(平日尖峰 6／其餘 8、假日全天 8);
    //   StationTimeTable 也上架,但與另兩份官方來源矛盾——假日 22 份逐 byte 等於平日、尖峰 5 分、
    //   往 LB12 各站班次數沿線遞增(155→162,中途冒車)。維持本合成,
    //   不吃 StationTimeTable;待 TDX 修好假日那份再議。TDX LiveBoard 不收 NTMC(400),三鶯線無即時資料。
    //   兩個已知的到期訊號:
    //   (1) 官方站 node=863/10165 換新班距文字時,以官方文字為準覆蓋本處;
    //   (2) 官方稱「視搭乘人潮狀況機動加班」→ 班距是公告值,不等於實際發車。
    //   注意反例:v0711j 把「正式營運後」的規劃當成現況寫死 06:00-23:30,每天生出 7.5 小時
    //   不存在的幽靈列車——公告的【現況】才能抄,規劃不能。
    synth: [{ lineId: 'LB', flFile: 'data/tdx/NTMC_FirstLastTimetable.json', cfg: (() => {
      const OFF = 480, PEAK = 360;
      // 端點首末班取官方值:同 tdxSynthCfg 的取法(首班取兩端最早、末班取兩端最晚,跨午夜補一日)
      const fl = J('data/tdx/NTMC_FirstLastTimetable.json')
        .filter(x => ['LB01', 'LB12'].includes(x.StationID));
      const flOf = dayKey => {
        const ends = fl.filter(x => !x.ServiceDay || x.ServiceDay[dayKey]);
        if (!ends.length) throw new Error(`三鶯線首末班:NTMC_FirstLastTimetable 查無端點(${dayKey})`);
        return {
          first: Math.min(...ends.map(x => toSec(x.FirstTrainTime))),
          last: Math.max(...ends.map(x => { const t = toSec(x.LastTrainTime); return t < 4 * 3600 ? t + 86400 : t; })),
        };
      };
      const wd = flOf('Monday'), we = flOf('Saturday');
      // 平日雙尖峰(06:30-08:30 早、17:30-19:30 晚)6 分;假日全天 8 分,無尖峰
      return { services: {
        '平日': { ...wd, bands: [[wd.first, toSec('06:30'), OFF], [toSec('06:30'), toSec('08:30'), PEAK],
          [toSec('08:30'), toSec('17:30'), OFF],
          [toSec('17:30'), toSec('19:30'), PEAK], [toSec('19:30'), wd.last, OFF]] },
        '假日': { ...we, bands: [[we.first, we.last, OFF]] } },
        dayMap: ['假日', '平日', '平日', '平日', '平日', '平日', '假日'] };
    })() }],
    lines: {} },
];

// 🔴 TRTC 來源閘門(來源缺 R01 時略過 TRTC 的重建)
// TDX 的 TRTC 快照自 v38 起就缺信義線東延段新站 R01 廣慈/奉天宮(北捷自己在 data.taipei 發布的
// 是完整的,缺口在 TDX 匯入端);拿它重建會讓 R 線班次數掉 38%、幹線最大空檔 13→400+ 分。
// 這道閘門的存在理由是:build 一次重建「所有」系統,所以別家(淡海/安坑/環狀線)一有班表變動,
// 就會連帶用這份殘缺快照把 trtc_times.json 一起重建掉——2026-09-08 巡檢就是這樣被 gate 擋下的。
// 判準是「StationTimeTable/TRTC 查不查得到 R01」:TDX 補齊的那天閘門自動失效,不必有人回來拆。
// 🔴 判準原本掛在 Station/TRTC,2026-09-12 巡檢實查發現它已經失明:TDX 於 09-10 把 R01 補進
//    Station 與 StationOfLine,但 StationTimeTable 至今仍無 R01(當日實打端點,614 筆零命中)。
//    也就是說舊判準會在缺口還在的時候就放行重建,正好放掉它要擋的那件事(R 線班次掉 38%)。
//    判準要盯的是「這次重建真正要讀的那份資料」,不是同一個上游的另一份。
// 2026-09-18:StationTimeTable 已有 R01(6 筆,UpdateTime 09-16),本閘門已自動放行;同快照重建的
//    淡水信義線對 data.taipei 平日/週六/週日站別時刻表逐站相符(週六廣慈 23:08 一班仍接不起來)。
// src 的 FETCH_DATE 寫檔時才決定:班表變了換成快照的抓取日,沒變留上一份的日期和上一份的 bytes。
// 寫死的話重抓也不會動,捷運頁的資料日期、頁面日期和附註到期全卡住(build_metro_pages.mjs 讀這個日期);
// 沒變也換日期的話,每次巡檢都會改檔案雜湊,App 開機白抓一次。
// 同秒發車的班次先後跟著 TDX 回傳的筆序走,筆序每次抓都可能換,所以先排過再比;車種字串與同名 set 同序,要跟班次綁著排。
// 抓取日取快照檔的修改時間、不取今天:一輪只抓一家時,其他系統也會重建,它們的資料並沒有重抓(fetch_tdx 每次抓都會重寫檔)。
const linesKey = lines => JSON.stringify(Object.entries(lines).map(([id, l]) => [id, { ...l, kinds: undefined,
  sets: Object.entries(l.sets).map(([k, ts]) => [k, ts.map((t, i) => `${t}|${l.kinds?.[k]?.[i] ?? ''}`).sort()]) }]));
const snapshotDate = sys => {
  const files = Object.values(sys.lines).flat().map(s => `data/tdx/${s.op}_StationTimeTable.json`);
  for (const s of sys.synth || []) files.push(s.freqFile, s.flFile);
  const newest = Math.max(...files.filter(Boolean).map(f => statSync(path.join(ROOT, f)).mtimeMs));
  return new Date(newest + 8 * 3600e3).toISOString().slice(0, 10);
};
function settleLines(out, sys, opNote) {
  let prev = null;
  try { prev = J(sys.out); } catch { /* 第一次建置還沒有舊檔 */ }
  const same = prev && linesKey(prev.lines) === linesKey(out.lines);
  if (same) out.lines = prev.lines;
  const kept = same && /(\d{4}-\d{2}-\d{2}) 抓取/.exec(prev.source_notes)?.[1];
  out.source_notes = sys.src.replace('FETCH_DATE', kept || snapshotDate(sys)) + opNote;
}

// 🔴 路線涵蓋閘門:TDX 多一條沒有 spec 接手的路線,那條路線的班次會整批消失、建置照樣成功
// (2026-11-05 機捷 ★與◆ 搬到新路線 A-4,平日少 18 班)。有這種路線就不重建該系統、維持現有檔案,
// 結束碼非 0 擋下 sync-metro 後面的步驟;新路線接進 lines,確定不要才加進 UNREAD_ROUTES。
// 刻意不讀的:NTMC 空路線編號＝三鶯線(不吃 StationTimeTable,理由見上面 sanying);K-2＝安坑清晨 K06 出發的一班。
const UNREAD_ROUTES = { NTMC: [''], NTALRT: ['K-2'] };
const unreadRoutes = sys => {
  const specs = Object.values(sys.lines).flat();
  return [...new Set(specs.map(s => s.op))].flatMap(op => {
    const read = new Set(specs.filter(s => s.op === op).map(s => s.routeId));
    const got = new Set(sttCache(op).map(r => r.RouteID ?? ''));
    // 有 '*' 接手就不會漏讀,但另外指名的路線若在 TDX 找不到,那個方向會整批不見(2027-01-01 淡海去程)
    if (read.has('*')) return [...read].filter(id => id !== '*' && !got.has(id)).map(id => `${op}/${id}(指名的路線 TDX 沒有)`);
    return [...got]
      .filter(id => !read.has(id) && !(UNREAD_ROUTES[op] || []).includes(id)).map(id => `${op}/${id}`);
  });
};
const FORCE_TRTC = process.argv.includes('--force-trtc');
const ONLY = (process.argv.find(a => a.startsWith('--only=')) || '').slice('--only='.length);
const trtcSourceHasR01 = () => {
  try {
    const st = J('data/tdx/TRTC_StationTimeTable.json');
    return (Array.isArray(st) ? st : st.value || []).some(r => String(r.StationID) === 'R01');
  } catch { return false; } // 快照不在就當作沒補齊——寧可不重建,不要產出壞班表
};

for (const sys of SYSTEMS) {
  if (ONLY && !sys.out.includes(ONLY)) continue;
  if (sys.out === 'data/trtc_times.json' && !FORCE_TRTC && !trtcSourceHasR01()) {
    console.log(`== ${sys.file}`);
    console.log('  ⏭ 跳過重建:TDX 的 TRTC 快照仍缺 R01 廣慈/奉天宮(信義線東延段),重建會產生殘缺 R 線班表。');
    console.log('     TDX 上架 R01 後本閘門自動失效;要強制重建加 --force-trtc。');
    continue;
  }
  const unread = unreadRoutes(sys);
  if (unread.length) {
    console.log(`== ${sys.file}`);
    console.error(`  ⛔ 跳過重建:TDX 有路線沒有 spec 接手(${unread.join('、')}),班次會整批消失。${sys.out} 維持現狀。`);
    process.exitCode = 1;
    continue;
  }
  const data = J(sys.file);
  const out = { system: data.system, source_notes: sys.src, lines: {} };
  if (sys.estimated) out.estimated = true;
  const notes = [];
  console.log(`== ${sys.file}`);
  for (const [lid, specs] of Object.entries(sys.lines)) {
    const line = data.lines.find(l => l.id === lid);
    if (!line) { console.warn(`  ⚠ 線檔缺 ${lid}`); continue; }
    const r = buildLineTimes(line, specs, sttCache, stnNameCache, notes, sys.allStop !== false);
    out.lines[lid] = { days: r.days, sets: r.sets };
    if (r.holiday) out.lines[lid].holiday = r.holiday;
    if (Object.keys(r.kinds).length) out.lines[lid].kinds = r.kinds;
    const setInfo = Object.entries(r.sets).map(([k, v]) => `${k}:${v.length}班`).join(' ');
    console.log(`  ${lid.padEnd(12)} ${setInfo}  (中途始發${r.stats.midStart} 併碎片${r.stats.merged} 區間折返${r.stats.shuttle || 0} 缺終點${r.stats.noDest} 剔除${r.stats.dropped})`);
  }
  for (const s of sys.synth || []) {
    const line = data.lines.find(l => l.id === s.lineId);
    if (!line) { console.warn(`  ⚠ 線檔缺 ${s.lineId}`); continue; }
    const cfg = s.cfg || tdxSynthCfg(s);
    if (!Object.keys(cfg.services).length) { console.warn(`  ⚠ ${s.lineId}: 班距/首末班資料不足,無法合成`); continue; }
    const r = synthTimes(line, cfg);
    out.lines[s.lineId] = { days: r.days, sets: r.sets, holiday: r.holiday, estimated: true };
    console.log(`  ${s.lineId.padEnd(12)} ${Object.entries(r.sets).map(([k, v]) => `${k}:${v.length}班`).join(' ')}  (班距合成)`);
  }
  for (const n of notes) console.log(`  ℹ ${n}`);
  applyGapFill(out, data);   // 站別記錄缺口造成的假折返:補回真端點(見 metro_times_gapfill.mjs)
  const opNote = applySpecialOps(out, sys.out, ROOT);
  settleLines(out, sys, opNote);
  writeFileSync(path.join(ROOT, sys.out), JSON.stringify(out));
  console.log(`  → ${sys.out} ${(JSON.stringify(out).length / 1024).toFixed(0)}KB`);
}
console.log('done');
