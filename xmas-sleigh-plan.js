// 聖誕老人雪橇的排班（xmas-sleigh-1210）：純函式，不碰 DOM／state／localStorage，Node 直接跑。
// 每年 12/1～1/6，用日期當種子排一整天的趟次：所有人同一個時刻在同一個位置看到同一台，網頁與 App 逐筆一樣。
// App 端要逐字照搬：PRNG、站序、距離、跑時、休息的每一個數字都寫在這裡，golden 在 scripts/fixtures/xmas-sleigh-golden-<年>.json，
// 守門腳本 scripts/verify_xmas_sleigh.mjs。改任何規則都要升 VERSION、重產 golden，並通知 App 線。
// 路線借自製列車的站點圖與最短路徑（my-train-plan.js 的 buildGraph／findRoute，App 已有逐字移植 railcore MyTrainPlan.kt）。
(function () {
  'use strict';
  const VERSION = 2;   // v2（12-12）：休息縮短——平日 20～40 分 → 5～10 分、平安夜晚上 8～15 分 → 3～5 分、第一趟前 10 分 → 5 分
  const SYS = 'tra_sched';

  // ── 季節：台北日期 12/1～1/6（跟聖誕換裝 rail-3d/xmas-outfit.js 的 outfitSeason 同一段）──
  const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
  function inSeason(day) {
    const m = DAY_RE.exec(String(day));
    if (!m) return false;
    const md = Number(m[2]) * 100 + Number(m[3]);
    return md >= 1201 || md <= 106;
  }
  // 'YYYY-MM-DD' 的前一天（UTC 曆法運算，跟時區無關）
  function prevDay(day) { return new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10); }

  // ── PRNG：FNV-1a 32 位元雜湊種子字串 → mulberry32 ──
  // 種子字串＝'xmas-sleigh/v' + VERSION + '/' + 日期，逐個 UTF-16 碼元（這裡全是 ASCII）。
  function fnv1a32(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
    return h >>> 0;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // [0, n) 的整數
  const pickInt = (rng, n) => Math.floor(rng() * n);

  // ── 站點清單：起訖只挑特等、一等站（大家認得的大站）──
  // 順序＝data/tra.json 的 lines 陣列順序、每條線 stations 的順序，第一次出現的站鍵為準（不靠物件鍵順序）。
  // 站等表 data/tra_station_class.json 的鍵是站名，比對時兩邊都把「臺」換成「台」、去掉括號註記（同 MyTrainPlan.stationKey）。
  const POOL_CLASSES = ['特等', '一等'];
  function stationPool(lines, classMap, graph) {
    const P = globalThis.MyTrainPlan;
    const cls = new Map();
    for (const name of Object.keys(classMap || {})) cls.set(P.stationKey(SYS, name), classMap[name]);
    const seen = new Set(), pool = [];
    for (const ln of lines || []) for (const st of ln.stations || []) {
      if (!st || st.name == null || !Number.isFinite(st.d)) continue;
      const key = P.stationKey(SYS, st.name);
      if (seen.has(key)) continue;
      seen.add(key);
      if (!POOL_CLASSES.includes(cls.get(key)) || !graph.nodes.has(key)) continue;
      pool.push({ key, name: graph.nodes.get(key).name });
    }
    return pool;
  }

  // ── 單源最短距離（公里）：Dijkstra，只用來挑終點；實際路線照 findRoute ──
  // 每輪取「距離最小、同距離取先放進表的」節點；鄰邊照 graph.adj 的順序。跟 MyTrainPlan.shortest 同一種寫法。
  function distancesFrom(graph, from) {
    const dist = new Map([[from, 0]]), done = new Set();
    for (;;) {
      let u = null, du = Infinity;
      for (const [k, d] of dist) if (!done.has(k) && d < du) { u = k; du = d; }
      if (u === null) return dist;
      done.add(u);
      for (const e of graph.adj.get(u)) {
        const nd = du + e.km;
        if (!dist.has(e.to) || nd < dist.get(e.to) - 1e-9) dist.set(e.to, nd);
      }
    }
  }

  // ── 跑時：整趟不停站，平均 90 km/h，再加起步與進站各一分鐘 ──
  // runSec = 120 + floor(km × 40 + 0.5)（四捨五入；km 是 findRoute 的 km，Float64）
  const runSec = km => 120 + Math.floor(km * 40 + 0.5);

  // ── 一天的參數 ──
  // 平日：06:00～06:30 之間第一班，5～10 分休息，起訖 40～150 公里，最後一班 23:00 前出發，而且 24:00 前到。
  // 平安夜（12/24）18:00 以後：3～5 分休息、30～90 公里（車變多），最後一班 23:40 前出發；
  // 12/25 凌晨 00:05～00:14 之間接著 12/24 最後一站出發，同一組參數跑到 05:30 前最後一班出發（06:00 前到）。
  // 每一趟都在同一天的 00:00～24:00 之內跑完（不跨午夜），所以「現在在不在跑」只看今天這一張表。
  const NORMAL = { restMin: 5, restSpan: 6, kmLo: 40, kmHi: 150 };
  const EVE = { restMin: 3, restSpan: 3, kmLo: 30, kmHi: 90 };
  const WAIT_FIRST = 300;
  const DAY_END = 86400, LAST_DEP = 82800, EVE_LAST_DEP = 85200, EVE_FROM = 64800, XMAS_NIGHT_END = 19800, FIRST_DEP = 21600, XMAS_NIGHT_START = 300;

  function legOf(graph, pool, rng, cur, prev, p) {
    const dist = distancesFrom(graph, cur);
    let cands = pool.filter(s => s.key !== cur && s.key !== prev && dist.has(s.key) && dist.get(s.key) >= p.kmLo && dist.get(s.key) <= p.kmHi);
    if (!cands.length) {   // 附近沒有合範圍的大站（例如東部）：取 kmLo 以上最近的三站（同距離照站序）
      cands = pool.map((s, i) => ({ s, i, d: dist.get(s.key) })).filter(x => x.s.key !== cur && x.d != null && x.d >= p.kmLo)
        .sort((a, b) => a.d - b.d || a.i - b.i).slice(0, 3).map(x => x.s);
    }
    if (!cands.length) return null;
    const to = cands[pickInt(rng, cands.length)];
    const route = globalThis.MyTrainPlan.findRoute(graph, cur, to.key, {});
    return route.ok ? { to, route } : null;
  }
  // 從 origin 起、dep0 出發，排到 stopDep（最後一趟最晚的出發秒）為止；params(dep) 給這一趟用哪一組參數。
  function chain(graph, pool, rng, origin, dep0, stopDep, endSec, params, out, day) {
    let cur = origin, prev = null, dep = dep0;
    while (dep <= stopDep) {
      const p = params(dep), leg = legOf(graph, pool, rng, cur, prev, p);
      if (!leg) break;
      const run = runSec(leg.route.km), arr = dep + run;
      if (arr > endSec) break;
      out.push({ day, n: out.length, from: cur, to: leg.to.key, fromName: graph.nodes.get(cur).name, toName: leg.to.name,
        dep, arr, km: leg.route.km, stops: leg.route.stops.map(s => ({ key: s.key, km: s.km })) });
      prev = cur; cur = leg.to.key;
      dep = arr + 60 * (p.restMin + pickInt(rng, p.restSpan));
    }
    return cur;
  }
  // 一天的全部趟次（依出發排序）。ctx：{ graph, pool }（stationPool 的結果）。季節外回 []。
  // 12/25 的凌晨段接著 12/24 最後一站，所以要先排 12/24（只往前一天，不會一路遞迴）。
  function dayTrips(day, ctx) {
    if (!inSeason(day) || !ctx || !ctx.pool || !ctx.pool.length) return [];
    const { graph, pool } = ctx, md = day.slice(5), out = [];
    const rng = mulberry32(fnv1a32('xmas-sleigh/v' + VERSION + '/' + day));
    let cur = pool[pickInt(rng, pool.length)].key;
    if (md === '12-25') {
      const eve = dayTrips(prevDay(day), ctx);
      if (eve.length) cur = eve[eve.length - 1].to;
      cur = chain(graph, pool, rng, cur, XMAS_NIGHT_START + 60 * pickInt(rng, 10), XMAS_NIGHT_END, FIRST_DEP, () => EVE, out, day);
    }
    const first = Math.max(FIRST_DEP + 60 * pickInt(rng, 31), out.length ? out[out.length - 1].arr + 60 * NORMAL.restMin : 0);
    const params = md === '12-24' ? (dep => (dep >= EVE_FROM ? EVE : NORMAL)) : () => NORMAL;
    chain(graph, pool, rng, cur, first, md === '12-24' ? EVE_LAST_DEP : LAST_DEP, DAY_END, params, out, day);
    // wait：這一趟從幾秒起停在起站等發車（地圖上看得到它停著）。第一趟發車前 WAIT_FIRST 秒（不早於 0 點），
    // 之後每一趟接著上一趟抵達，所以從第一趟的 wait 到最後一趟抵達，任何時刻都剛好有一台（停著或在跑）。
    for (let i = 0; i < out.length; i++) out[i].wait = i ? out[i - 1].arr : Math.max(0, out[i].dep - WAIT_FIRST);
    return out;
  }
  // 某個時刻（當天第幾秒）的狀態：shown＝地圖上那一台（wait ≤ sec < arr，停著或在跑），
  // active＝正在跑的那一趟（dep ≤ sec < arr），next＝下一趟還沒發車的（dep > sec 的第一筆）。
  function at(trips, sec) {
    let shown = null, active = null, next = null;
    for (const t of trips) {
      if (t.wait <= sec && sec < t.arr) shown = t;
      if (t.dep <= sec && sec < t.arr) active = t;
      else if (t.dep > sec && !next) next = t;
    }
    return { shown, active, next };
  }

  globalThis.XmasSleighPlan = {
    VERSION, SYS, inSeason, prevDay, fnv1a32, mulberry32, stationPool, distancesFrom, runSec, dayTrips, at,
    NORMAL, EVE, POOL_CLASSES, WAIT_FIRST,
  };
})();
