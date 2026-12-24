// 出貨管線（實體股道）上的「兩列車互相穿越」閘門。
//
// 為什麼要另開一支：`verify_no_overtake.mjs`（issue #17 專屬）量的是**示意線形**那條管線
// ——它只等 `state.trains.length > 300`（+670 ms 就成立），而 `railIslandPhysical` 要到
// +2041 ms 才就緒，接著整天的掃描在同一個 evaluate 裡同步跑完、中間不讓出事件迴圈，
// 於是 `window.railIslandPhysical` 對它永遠是 undefined。結果 2026-09-12 實測：它報
// 「187 班被擋過」全綠，而正式站上台鐵**一班都沒被擋**（`has()` 918/918 成立，防追撞是死碼）。
// 那是「判準沒在量出貨的那個東西」的教科書實例，所以這支的第一件事就是**具名斷言 physical
// 已就緒且覆蓋率夠**，分母不准無聲縮水。
//
// 判準（比車身交集，另設既有數量棘輪）：
//   * 位置只吃 `trainPos()` —— 畫面用的同一個入口，不讀 `trainSeg` 的簿記。
//   * 「互相穿越」＝兩列車的車身佔用了**同一個 `resource`**（`system:節點A:節點B`，＝一段實體
//     股道；`route-runtime.js:12` 造的那把鍵，也是派車求解器用的同一把）。兩列車同時佔同一段
//     股道在物理上不可能，所以這條判準不需要距離門檻，也不會隨線形精度漂移。
//   * 🔴 一度改用「車廂軸線最短距離 < 0.5 m」，被實測打掉：道岔前兩股道是**連續收攏**到同一個
//     節點的，相鄰月台上的兩列車軸線距離照樣趨近 0（實測未達門檻的最近一筆 0.51 m，門檻 0.5 m
//     ——餘裕等於沒有）。距離型門檻在這個幾何上結構性地分不開「同軌」與「鄰軌」。
//   * 分組（同向／對向／停站中）用 `trainSeg`；分組不是判準，判準是分組之後量到的佔用交集。
//
// A 類沿用固定取樣基線，實際重疊另用逐秒重播檢查。不可改動分母或基線來隱藏衝突。
// 2026-12-22：台鐵位置改成只照班表與官方誤點走，原本讓後車原地等的防追撞已移除。G4 改成確認畫面上沒有多出來的等待，
// G8 改用刻意疊在一起的複製車當對照；驗防追撞細節的 G10～G13 隨機制一起移除。
// 既有 B／A′／C 仍有殘餘，棘輪只代表不得惡化，不代表零互穿。
// 2026-09-12 補回太麻里來源月台股道與四段路徑，固定重放的 B 48→42、A′ 19→17。
// 兩分鐘取樣會漏掉短暫衝突；具名案例另由 verify_verified_station_routes_browser 逐秒檢查。
// 不能把西部雙線的錯股指派概括為「官方班表錯」或「單線無解」。
//
// 跑法（自帶 node:http 靜態站，不需要外部 server）：
//   node scripts/verify_physical_no_overlap.mjs
//   可選 PORT=／STEP=（重放步長秒，預設 4）／SAMPLE=（取樣間隔秒，預設 120）
//   TEST_DATE=YYYY-MM-DD 用磁碟上的班表重放該服務日（探真實日子用）；不給就重放釘死的班表快照
//   （FIXTURE_REF 那顆 commit 的 tra_schedule_dense.json、FIXTURE_DATE 那一天）。
//   🔴 2026-09-22：棘輪基線是拿 9/13 那份班表量的，但台鐵班表是每週滾動的 14 天窗，拿「今天」
//   重放等於每週換一份考卷——9/22、9/23 全日連對照組都是 0 筆（G8 結構性紅）、9/25 中秋加班日
//   A=12／C=21（比基線多一倍）——四個日期沒有一天全綠，出貨鏈整條被擋。棘輪要量的是**程式與派軌
//   有沒有退步**，輸入就得釘死；真實日子的互穿另有 check-physical-overlap-families 逐日看。
//   FORMATION_PROBE=long 只在瀏覽器試驗長編組，不寫回產品。
//   ENGINE=webkit 可換真實引擎；REPORT= 指定完整事件報告。
//   FROM=／TO= 只給除錯用：縮小視窗會讓 G3 的分母斷言紅（那是刻意的，全日才是契約）。
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let PORT = Number(process.env.PORT || 0);
// 釘死的考卷：132e1ebb 是 9/9 抓的班表（窗 09-09～09-22），9/13 就是 BASE_* 那幾條棘輪量基線的服務日。
// 換基線時這兩個值與 BASE_* 一起改，並在 commit 訊息附新舊四個數字。
const FIXTURE_REF = '132e1ebb', FIXTURE_DATE = '2026-09-13';
const FIXTURE = !process.env.TEST_DATE;
const TEST_DATE = process.env.TEST_DATE || FIXTURE_DATE;
if (!/^\d{4}-\d{2}-\d{2}$/.test(TEST_DATE)) throw Error('TEST_DATE 必須為 YYYY-MM-DD');
const fixtureSchedule = FIXTURE ? execFileSync('git', ['-C', ROOT, 'show', `${FIXTURE_REF}:data/tra_schedule_dense.json`], { maxBuffer: 64 << 20 }) : null;
// 🔴 2026-09-26：只釘班表不夠。重放時頁面還會讀 tra_pass_obs.json（7 天實測通過時刻）與
//   tra_run_profiles.json（跑段剖面），兩個都是 npm run fetch-schedule 每次整份重產的——9/26 重抓後
//   同一份 9/13 考卷量到 C 13→19、B 37→38、A′ 9→4，程式一行沒動。這兩個釘在 09-22 量基線時磁碟上
//   那一份（0ef6fa24：pass_obs 是 8f228a09 重抓的、run_profiles 是 0ef6fa24 重算的），重放回到
//   13／37／9 逐項相同。換基線時這個 ref 跟 FIXTURE_REF 一起改。
const FIXTURE_DERIVED_REF = '0ef6fa24';
const fixtureDerived = FIXTURE ? new Map(['data/tra_pass_obs.json', 'data/tra_run_profiles.json'].map(p =>
  ['/' + p, execFileSync('git', ['-C', ROOT, 'show', `${FIXTURE_DERIVED_REF}:${p}`], { maxBuffer: 64 << 20 })])) : null;
const STEP = Number(process.env.STEP || 4);
const SAMPLE = Number(process.env.SAMPLE || 120);
const FROM = Number(process.env.FROM || 5 * 3600);
const TO = Number(process.env.TO || 24 * 3600 - 1);
// 2026-09-22 重量基線：輸入釘死之後重放是決定性的（同一份快照在 main 與正式站 v0920e
// 兩棵樹各跑一次，四個數字逐一相同），所以棘輪直接取實測值，不留餘裕。舊值 5／55／10／18 是 9/12–13
// 在短編組、各自不同服務日量的，9/14 開放完整編組後車身變長、互穿本來就會多，只是之後每次出貨
// 剛好都在數字夠低的日子跑過。要動這四個值，先在正式站那顆 commit 的乾淨樹跑同一支當對照組。
const BASE_A = 7;             // 同向在途互穿。棘輪,只准往下
const BASE_B = 37;            // 兩車都停站同節點
const BASE_C = 13;            // 一停一跑同軌(站區道岔)
const BASE_OPP = 9;           // 對向同股道
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) {
    res.statusCode = 200; res.setHeader('content-type', 'application/json');
    if (url.pathname === '/api/thsr-schedule') return res.end(readFileSync(path.join(ROOT, 'data/thsr_schedule_dense.json')));
    return res.end('{}');
  }
  // 歷史重播只換回測服務日的班表與跑段，不覆蓋受測版本的路網或腳本。
  if (liveReplay && process.env.TRA_DAY_STATIC && /^\/data\/tra_(schedule_dense|run_profiles|pass_obs|pass_obs_model|gps_runs|track_sections|overtake_tracks)\.json$/.test(url.pathname)) {
    const fp=path.join(process.env.TRA_DAY_STATIC,url.pathname);
    if (existsSync(fp)) { res.setHeader('content-type', MIME['.json']); return res.end(readFileSync(fp)); }
  }
  if (fixtureSchedule && url.pathname === '/data/tra_schedule_dense.json') { res.setHeader('content-type', MIME['.json']); return res.end(fixtureSchedule); }
  if (fixtureDerived && fixtureDerived.has(url.pathname)) { res.setHeader('content-type', MIME['.json']); return res.end(fixtureDerived.get(url.pathname)); }
  // GPS 站間曲線（tra_gps_runs.json）也是每次重算就整份換的衍生資料，而且 0ef6fa24 那時還沒有這個檔：
  // 固定考卷一律當它不存在。2026-11-13 曲線從 31 條重算成 95 條，沒釘的話同一份考卷 B 37→33、C 13→12、A′ 9→12，程式一行沒動。
  if (FIXTURE && url.pathname === '/data/tra_gps_runs.json') { res.statusCode = 404; return res.end('nf'); }
  // 名冊的季節車次也照考卷那天：2026-09-13 的海風號是 6652／6655，現行名冊換季後不含這兩班，不釘會被當成 8 節通勤車。
  if (FIXTURE && url.pathname === '/data/tra_special_trains.json') {
    const roster = JSON.parse(readFileSync(path.join(ROOT, 'data/tra_special_trains.json'), 'utf8'));
    roster.namedTrains.find(n => n.id === 'haifeng').trainNos = ['6652', '6655'];
    res.setHeader('content-type', MIME['.json']); return res.end(JSON.stringify(roster));
  }
  let fp = path.join(ROOT, decodeURIComponent(url.pathname));
  if (existsSync(fp) && statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (!path.resolve(fp).startsWith(ROOT) || !existsSync(fp)) { res.statusCode = 404; return res.end('nf'); }
  res.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
  res.end(readFileSync(fp));
});
await new Promise(r => server.listen(PORT, '127.0.0.1', r));
PORT = server.address().port; // 預設 0＝系統挑空埠並綁 127.0.0.1：原本寫死 5531 又不給 host，別棵樹的孤兒佔著 127.0.0.1:5531 時這裡照樣 listen 成功、請求卻被孤兒接走

const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const hhmm = s => String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0');

const liveReplay=process.env.TRA_DAY_REPLAY;
if (liveReplay && (FIXTURE || process.env.FORMATION_PROBE)) throw Error('實績重播需指定 TEST_DATE，使用實際編組');
const browser = await (process.env.ENGINE === 'webkit' ? webkit : chromium).launch(liveReplay && process.env.ENGINE!=='webkit' ? {channel:'chrome',headless:true} : {headless:true});
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-TW' });
await ctx.addInitScript(() => { localStorage.setItem('trainmap-howto-seen', '1'); });
// 站內待避／交會推定：頁面預設 W1、W1s、W2 都開。重播帶 TRA_INFER=W1,W2 之類只開列出的種類，TRA_INFER=off 關閉（對照用）。
await ctx.addInitScript(v => { if (v != null) window.TRA_INFER = v === 'off' ? '' : v; window.__traInferLog = []; }, process.env.TRA_INFER ?? null);
// 同股同向跟車：TRA_LIVE_FOLLOW=1 打開、0 關閉，不帶就照頁面預設。
await ctx.addInitScript(v => { if (v != null) window.TRA_LIVE_FOLLOW = v === '1'; }, process.env.TRA_LIVE_FOLLOW ?? null);
// 對向讓行：TRA_LIVE_MEET=0 單獨關閉。
await ctx.addInitScript(v => { if (v != null) window.TRA_LIVE_MEET = v === '1'; }, process.env.TRA_LIVE_MEET ?? null);
const page = await ctx.newPage();
const clockStart = new Date(TEST_DATE + 'T12:00:00+08:00');
await page.clock.install({time:clockStart});
const errors = [];
page.on('pageerror', e => errors.push(e.message));
// 即時誤點釘死成「沒有」:同一支腳本每分鐘結果不同的話,紅了也無從歸因。
await page.route('**/api/delay-stats*', r => r.abort());
await page.route('**/*tra-live*', r => r.abort());

// ── G0 身分自檢:本機並行 20+ worktree,port 撞到別人的樹會靜默驗錯目標 ──────────────
const md5 = b => createHash('md5').update(b).digest('hex');
const disk = md5(readFileSync(path.join(ROOT, 'index.html')));
const served = md5(Buffer.from(await (await fetch(`http://127.0.0.1:${PORT}/index.html`)).arrayBuffer()));
ok('G0 伺服器吐的是受測樹', disk === served, `${ROOT} md5=${disk.slice(0, 12)}`);

// 9/14 完整編組已成產品預設。long 現在直接驗產品；legacy-three 只重播既有短編組基線。
// 不改產品磁碟或預設，不把短編組結果冒充完整編組結果。
if (process.env.FORMATION_PROBE === 'legacy-three') {
  const source=readFileSync(path.join(ROOT,'rail-3d/integration/formations.js'),'utf8');
  const legacy={commuter:"spec('emu800',repeat(3,20),2.9)",chukuang:"spec('e200',[17,20,20],2.9)",
    blue:"spec('blue',[17,20,20],2.9)",haifeng:"spec('haifeng',repeat(3,20),2.9)",shanlan:"spec('shanlan',repeat(3,20),2.9)",
    mingri:"spec('mingri',[17,20,20],2.9)",star:"spec('e500',[17,20,20],2.9)",forest:"spec('dl25',[10,12,12],2)"};
  let candidate=source;
  for(const [key,value] of Object.entries(legacy)) {
    const pattern=new RegExp('^  '+key+':.*,$','m');
    if(!pattern.test(candidate))throw Error('舊編組探針找不到 '+key);
    candidate=candidate.replace(pattern,'  '+key+':'+value+',');
  }
  await page.route('**/rail-3d/integration/formations.js',r=>r.fulfill({contentType:'text/javascript',body:candidate}));
}
for (const [env,file] of [['NETWORK','network.json'],['DISPATCH','dispatch.json']]) if(process.env[env]) await page.route('**/rail-3d/physical/'+file,r=>r.fulfill({contentType:'application/json',body:readFileSync(process.env[env])}));
if (liveReplay) await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:')?r.fallback():r.abort());
await page.goto(`http://127.0.0.1:${PORT}/?g=all&scene=3d&lang=zh-TW&at=24.6,121.8&z=13&t=09:56`);
await page.waitForFunction(() => state.ready && state.trains?.length > 0 && window.railIslandPhysical, null, { timeout: 180000 });

// 凍結自動 rAF／計時器，避免兩個重放 chunk 之間多呼叫一次 dSim=0 的 snap 改變 hold。
await page.clock.pauseAt(new Date(clockStart.getTime()+60000));
// legacy-three 是刻意把通勤車縮成 60 m 的診斷模式；正式出貨 gate 必須命中實際 160 m 通勤編組。
const FORMATION_BRIDGE_REGULAR_M = process.env.FORMATION_PROBE === 'legacy-three' ? 60 : 160;
const setup = await page.evaluate(async regularExpectedM => {
  const F = await import('/rail-3d/integration/formations.js');
  const P = await import('/rail-3d/integration/train-path.js');
  const catalog = await (await fetch('/rail-3d/assets/blender-map-v1/manifest.json')).json();
  const models = new WeakMap();
  const modelOf = tr => { if (models.has(tr)) return models.get(tr); const f = F.formationFor({ trainNo: String(tr.train), systemId: tr.sys, typeName: tr.typeName, carName: tr.carName, stockId: specialOf(tr)?.stock?.id, branchId: specialOf(tr)?.branch?.id, namedId: specialOf(tr)?.named?.id }, 'actual'); const m = f ? F.assembleFormation(f, catalog) : null; models.set(tr, m); return m; };
  // 車廂軸線:以公尺平面座標表示的線段(兩端＝該節車廂前後端)
  const axis = (p, half) => { const mx = 111320 * Math.cos(p.coordinate[1] * Math.PI / 180), x = p.coordinate[0] * mx, y = p.coordinate[1] * 111320, dx = Math.cos(p.angle) * half, dy = Math.sin(p.angle) * half; return [[x - dx, y - dy], [x + dx, y + dy]]; };
  const ptSeg = (p, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x * x + y * y || 1))); return Math.hypot(p[0] - a[0] - x * t, p[1] - a[1] - y * t); };
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const segDist = (a, b, c, d) => (cr(a, b, c) * cr(a, b, d) < 0 && cr(c, d, a) * cr(c, d, b) < 0) ? 0 : Math.min(ptSeg(a, c, d), ptSeg(b, c, d), ptSeg(c, a, b), ptSeg(d, a, b));
  window.__reset = () => { _blockHold.clear(); _blockGap.clear(); _blockPrevD.clear(); _blockCapped.clear(); _blockSim = null; };
  window.__step = (sec) => { state.playing = false; setSimSec(sec); updateBlockHolds(); };
  // 車身佔用的實體股道:鍵取 edgeId(來源 way ＋ 節點序號,全網唯一且與方向無關),
  // 值是「這段 edge 被車身蓋到的區間」——只比鍵不比區間會假陽性:同一段 400 公尺長的 edge 上
  // 一頭一台,兩台都「佔用」它,實測量出「共用 60 公尺」而軸線其實差 53 公尺。
  // 區間用 edge 自己的參數 t∈[0,1] 表示,兩列車即使沿線里程原點不同也能直接比。
  const occupancy = (route, chainageM, lenM) => {
    const d = route.path.d, s0 = Math.max(0, chainageM - lenM / 2), s1 = Math.min(route.path.length, chainageM + lenM / 2), res = new Map();
    for (let i = 0; i < route.edges.length && i < d.length - 1; i++) {
      const a = d[i], b = d[i + 1]; if (b <= s0 || a >= s1) continue;
      const e = route.edges[i], span = (b - a) || 1, wspan = Math.abs(e.b - e.a) || 1, lo0 = Math.min(e.a, e.b);
      const u0 = (Math.max(a, s0) - a) / span, u1 = (Math.min(b, s1) - a) / span;
      const t0 = (e.a + (e.b - e.a) * u0 - lo0) / wspan, t1 = (e.a + (e.b - e.a) * u1 - lo0) / wspan;
      const prev = res.get(e.edgeId), cur = [Math.min(t0, t1), Math.max(t0, t1), span];
      res.set(e.edgeId, prev ? [Math.min(prev[0], cur[0]), Math.max(prev[1], cur[1]), span] : cur);
    }
    return res;
  };
  const sharedMetres = (ra, rb) => { let m = 0; const keys = [];
    for (const [k, ta] of ra) { const tb = rb.get(k); if (!tb) continue;
      const ov = Math.min(ta[1], tb[1]) - Math.max(ta[0], tb[0]); if (ov > 1e-9) { m += ov * ta[2]; keys.push(k); } }
    return { m, keys }; };
  // 全日重播（replay_tra_day.mjs）在同一頁用同一把尺，要從 window 拿。
  Object.assign(window, { __occupancy: occupancy, __sharedMetres: sharedMetres, __modelOf: modelOf });
  window.__scan = () => {
    const vs = [];
    for (const tr of state.trains) {
      if (tr.sys !== 'tra_sched' || tr.loop) continue;
      // 位置走畫面同一個入口。
      const p = trainPos(tr, state.simSec);
      if (!p || !p.physical) continue;
      const m = modelOf(tr); if (!m) continue;
      const g = trainSeg(tr, state.simSec - liveDelaySec(tr));
      const res = occupancy(p.route, p.chainageM, m.lengthM);
      const hold = blockHoldSec(tr);
      vs.push({ no: String(tr.train), dwell: !!p.dwell, dir: g?.dir ?? null, lat: p.lat, lon: p.lon,
        stop: tr.stops[p.stopIndex]?.name, lenM: m.lengthM, res, hold: +hold.toFixed(1),
        parts: m.parts, chainageM: p.chainageM, facing: (p.railDirection || 1) * (p.formationFacing || 1), path: p.route.path });
    }
    const hits = [];
    let compared = 0;
    for (let i = 0; i < vs.length; i++) for (let j = i + 1; j < vs.length; j++) {
      const A = vs[i], B = vs[j];
      if (Math.hypot((A.lon - B.lon) * 111320 * Math.cos(A.lat * Math.PI / 180), (A.lat - B.lat) * 111320) > A.lenM + B.lenM + 60) continue;
      compared++;
      const { m: shared, keys } = sharedMetres(A.res, B.res);
      if (shared <= 0.01) continue;
      // 只給被抓到的配對算車廂軸線距離(純粹當現場顏色,不是判準)
      let min = Infinity;
      const posesOf = v => P.formationPoses(v.path, v.chainageM, v.facing, v.parts) || [];
      const pa = posesOf(A), pb = posesOf(B), ax = (v, ps) => ps.map((q, i) => axis(q, v.parts[i].lengthM / 2));
      const aa = ax(A, pa), bb = ax(B, pb);
      for (const a of aa) for (const b of bb) { const t = segDist(a[0], a[1], b[0], b[1]); if (t < min) min = t; }
      // 車頭距＝使用者看到的那件事的強度(截圖那一對量到 0.39 m:兩列車的車廂互相穿插)
      const headM = pa.length && pb.length ? haversineKm({ lat: pa[0].coordinate[1], lon: pa[0].coordinate[0] }, { lat: pb[0].coordinate[1], lon: pb[0].coordinate[0] }) * 1000 : null;
      hits.push({ a: A.no, b: B.no, sharedM: +shared.toFixed(1), resources: keys.length, edgeIds: keys,
        minM: Number.isFinite(min) ? +min.toFixed(2) : null, dwellA: A.dwell, dwellB: B.dwell,
        sameDir: A.dir === B.dir, holds: A.hold + '/' + B.hold, headM: headM === null ? null : +headM.toFixed(2),
        centreM: +(haversineKm(A, B) * 1000).toFixed(1), stop: A.stop + '/' + B.stop });
    }
    return { running: vs.length, compared, hits };
  };
  // 台鐵位置只准照班表＋官方誤點走：畫面位置和「現在時刻減官方誤點」那一點的距離就是憑空多出來的等待。
  // 始發前先停在月台上的預覽（traOriginWaitT）不算等待，那段時間列車本來就還沒開。
  window.__waits = () => {
    let checked = 0, moved = 0; const who = [];
    for (const tr of state.trains) {
      if (tr.sys !== 'tra_sched' || tr.loop) continue;
      const raw = state.simSec - liveDelaySec(tr), b = trainPosAt(tr, raw);
      if (!b) continue;
      checked++;
      const a = trainPos(tr, state.simSec);
      if (blockHoldSec(tr) > 0 || !a || haversineKm(a, b) * 1000 > 1) { moved++; if (who.length < 5) who.push(String(tr.train)); }
    }
    return { checked, moved, who };
  };
  // 獨立的具名判準：支線與觀光車不能因主線區間車放長而一起變成 8 節。
  const identityRoster=(await (await fetch('/data/tra_schedule_dense.json')).json()).trains;
  const identities = ['2','1839','6652'].map(no => {const raw=identityRoster.find(t=>String(t.train)===no),tr=raw&&{...raw,sys:'tra_sched'};const m=tr&&modelOf(tr);return {no,id:m?.id,lengthM:m?.lengthM};});
  // blockClearance3d 讀的 helper 必須與畫面編組同源；抽「名冊裡真的在跑的物件」，不另造假車讓 fallback 蒙混。
  const helper = railIslandPhysical.formationLengthM;
  const bridgeSample = (expectedM, expectedId) => {
    for (const tr of state.trains) {
      if (tr.sys !== 'tra_sched' || tr.loop || tr.stops._prevNight) continue;
      const m = modelOf(tr);
      if (!m || m.id !== expectedId || Math.abs(m.lengthM - expectedM) > 1e-9) continue;
      return { no: String(tr.train), carName: tr.carName, id: m.id, modelM: m.lengthM,
        helperM: typeof helper === 'function' ? helper(tr) : null };
    }
    return null;
  };
  const formationBridge = { type: typeof helper,
    samples: [bridgeSample(245.7, 'emu3000'), bridgeSample(regularExpectedM, 'emu800')] };
  return { identities, formationBridge, serviceDate: state.trains.find(t=>t.sys==='tra_sched'&&!t.loop&&!t.stops._prevNight)?._rday, trains: state.trains.length,
    traTotal: state.trains.filter(t => t.sys === 'tra_sched' && !t.loop).length,
    hasCovered: state.trains.filter(t => t.sys === 'tra_sched' && !t.loop && railIslandPhysical.has(t)).length,
    physicalReady: !!window.railIslandPhysical, live: liveActive() };
}, FORMATION_BRIDGE_REGULAR_M);
ok('G1 physical 已就緒且覆蓋台鐵全班',
  setup.physicalReady && setup.traTotal >= 800 && setup.hasCovered / setup.traTotal >= 0.99,
  `台鐵 ${setup.hasCovered}/${setup.traTotal} 走實體股道, 全系統 ${setup.trains} 班, liveActive=${setup.live}`);

// 實績重播另核對當日每一班的編組，不要求當天有固定考卷的觀光列車。
if (liveReplay) {
  try {
    const {replayDay}=await import('./replay_tra_day.mjs');
    await replayDay(page, setup, TEST_DATE, liveReplay,
      process.env.REPORT || path.join(ROOT,'output/tra-day-'+TEST_DATE+'.json'),process.env.FOCUS_STATION);
    if (errors.length || results.some(r=>!r.pass)) throw Error('重播驗證失敗 '+errors.join(' | '));
    console.log(process.env.TRA_MINUTE_START==='1'?'逐分鐘開頁共 1,440 輪，各 60 秒':process.env.TRA_HOURLY_START==='1'?'24 次開頁各 180 秒，結果另計':'全天重播完成，班表、編組、即時模式及網頁錯誤檢查均通過');
  } finally {
    server.close();
    await page.close();
    await ctx.close();
    // Chrome 偶爾帶起自己的更新程式並讓它繼承輸出管線，close() 會等到它結束；報表已寫完，最多等 15 秒。
    await Promise.race([browser.close(),new Promise(done=>setTimeout(done,15000))]);
  }
  process.exit(0);
}
ok('G1b 判準使用畫面的支線與具名車型', setup.identities.every((r,i)=>r.id===['e500','dr1000','haifeng'][i] && Math.abs(r.lengthM-(process.env.FORMATION_PROBE==='legacy-three'?[57,60,60]:[137,60,80])[i])<1e-6), JSON.stringify(setup.identities));
ok(`G1b2 formationLengthM helper 與畫面實際 245.7m／${FORMATION_BRIDGE_REGULAR_M}m 編組同源`,
  setup.formationBridge.type === 'function' && setup.formationBridge.samples.every((r, i) => r
    && Math.abs(r.modelM - [245.7, FORMATION_BRIDGE_REGULAR_M][i]) < 1e-9 && Math.abs(r.helperM - r.modelM) < 1e-9),
  JSON.stringify(setup.formationBridge));
ok('G1c 班表服務日與固定重放日一致', setup.serviceDate===TEST_DATE, `${setup.serviceDate} / ${TEST_DATE}${FIXTURE ? `（班表快照 ${FIXTURE_REF}，通過時刻與跑段剖面快照 ${FIXTURE_DERIVED_REF}）` : '（磁碟班表）'}`);
// ── 連續重放（棘輪要演化,快照掃描量不到真實動態）────────────────────────────────
await page.evaluate(([f]) => { __reset(); __step(f); }, [FROM]);
const cls = h => h.dwellA && h.dwellB ? 'B 兩車都停站' : (!h.sameDir ? 'A′ 對向' : (h.dwellA || h.dwellB ? 'C 一停一跑' : 'A 同向在途'));
const counts = {}, uniq = new Map(), events = [];
let samples = 0, runSum = 0, comparedSum = 0, waitChecked = 0, waitMoved = 0; const waitWho = new Set();
for (let hour = FROM; hour <= TO; hour += 3600) {
  const end = Math.min(TO, hour + 3600 - 1);
  const chunk = await page.evaluate(([from, to, step, sample]) => {
    const out = [];
    for (let s = from; s <= to; s += step) {
      __step(s);
      if ((s - from) % sample < step) out.push({ s, ...__scan(), waits: __waits() });
    }
    return out;
  }, [hour, end, STEP, SAMPLE]);
  for (const r of chunk) {
    samples++; runSum += r.running; comparedSum += r.compared;
    waitChecked += r.waits.checked; waitMoved += r.waits.moved; for (const no of r.waits.who) waitWho.add(no);
    for (const h of r.hits) {
      events.push({timeSec:r.s,...h});
      const k = cls(h); counts[k] = (counts[k] || 0) + 1;
      const id = [h.a, h.b].sort().join('/') + '@' + h.stop + '|' + k;
      if (!uniq.has(id)) uniq.set(id, { ...h, k, t: r.s, n: 0 });
      uniq.get(id).n++;
    }
  }
}
const A = counts['A 同向在途'] || 0, Ap = counts['A′ 對向'] || 0, B = counts['B 兩車都停站'] || 0, C = counts['C 一停一跑'] || 0;
const list = (k) => [...uniq.values()].filter(v => v.k === k).sort((a, b) => b.sharedM - a.sharedM).slice(0, 6)
  .map(v => `${hhmm(v.t)} ${v.a}/${v.b}@${v.stop} 共用${v.sharedM}m 車頭距${v.headM}m 軸距${v.minM}m hold=${v.holds}×${v.n}`).join('; ');

ok(`G2 同向在途的台鐵列車互穿不得比基線更糟 ≤${BASE_A}`, A <= BASE_A,
  `取樣 ${samples} 個時點、比對 ${comparedSum} 對次, 互穿 ${A} 筆`
  + ` ← ${list('A 同向在途')}`);
ok('G3 分母沒有無聲縮水', samples >= 500 && runSum / samples >= 100 && comparedSum >= 3000,
  `每時點在跑 ${(runSum / samples).toFixed(0)} 班, 平均比對 ${(comparedSum / samples).toFixed(1)} 對/時點`);
const waitControl = await page.evaluate(t => {
  const orig = window.traOriginWaitT; __reset(); __step(t);
  try { window.traOriginWaitT = (tr, x) => x - 30; return __waits(); } finally { window.traOriginWaitT = orig; __reset(); }
}, 12 * 3600);
ok('G4 台鐵位置只照班表與官方誤點走，沒有為了避開互穿多等', waitChecked >= 50000 && waitMoved === 0 && waitControl.moved > waitControl.checked / 3,
  `比對 ${waitChecked} 班次時點，偏離 ${waitMoved} 筆${waitWho.size ? '（' + [...waitWho].slice(0, 5).join('、') + '）' : ''}；對照：人為多等 30 秒時 ${waitControl.checked} 班有 ${waitControl.moved} 班被抓到`);
ok(`G5 已知未修 C（一停一跑同軌,站區道岔）不得比基線更糟 ≤${BASE_C}`, C <= BASE_C, `${C} 筆 ← ${list('C 一停一跑')}`);
ok(`G6 已知未修 B（同停站同節點）不得比基線更糟 ≤${BASE_B}`, B <= BASE_B, `${B} 筆 ← ${list('B 兩車都停站')}`);
ok(`G7 已知未修 A′（對向同股道）不得比基線更糟 ≤${BASE_OPP}`, Ap <= BASE_OPP, `${Ap} 筆 ← ${list('A′ 對向')}`);

// ── 正向對照：同一班車複製一份、晚 1 秒開（時速 130 公里也只差 36 公尺，短於最短的 60 公尺車），兩列車身一定疊在一起，掃描必須抓得到，否則上面的 0 沒有意義 ─────────
// 複製車沿用原車次：通過時刻、行車曲線與股道都用車次查，改了名就會跑成另一條時間線。
const control = await page.evaluate(() => {
  const saved = state.trains, out = { tried: 0, caught: 0, missed: [] };
  try {
    for (const T of saved) {
      if (out.tried >= 20) break;
      if (T.sys !== 'tra_sched' || T.loop || T.stops._prevNight || !railIslandPhysical.has(T)) continue;
      const i = T.stops.findIndex((s, k) => k > 0 && k + 1 < T.stops.length && s.stop !== false && T.stops[k + 1].arrSec - s.depSec >= 240 && s.depSec > 28800 && s.depSec < 72000);
      if (i < 0) continue;
      const F = { ...T, stops: T.stops.map(s => ({ ...s, arrSec: s.arrSec + 1, depSec: s.depSec + 1 })) };
      assignSchedShapePathsFor([F], state.trackLines.filter(l => l.sys === 'tra_sched'));
      if (!railIslandPhysical.has(F)) continue;
      state.trains = [T, F]; __reset(); __step(T.stops[i].depSec + 120);
      const r = __scan(); if (r.running !== 2) continue;
      out.tried++;
      if (r.hits.some(h => h.sameDir && !h.dwellA && !h.dwellB)) out.caught++; else out.missed.push(String(T.train));
    }
  } finally { state.trains = saved; __reset(); }
  return out;
});
ok('G8 正向對照：晚 1 秒的複製車必須被判成同向互穿', control.tried >= 20 && control.caught === control.tried,
  `${control.tried} 組抓到 ${control.caught} 組${control.missed.length ? '，漏 ' + control.missed.slice(0, 6).join('、') : ''}`);
ok('G9 頁面沒有 JS 例外', errors.length === 0, errors.slice(0, 2).join(' | ') || '0');

console.log(`\n分類統計 A=${A}A′=${Ap} B=${B} C=${C}｜判準＝車身共用股道；數量採棘輪上限`);
const reportPath=process.env.REPORT || path.join(ROOT,'output/physical-no-overlap.json');
mkdirSync(path.dirname(reportPath),{recursive:true});
writeFileSync(reportPath,JSON.stringify({serviceDate:setup.serviceDate,formationProbe:process.env.FORMATION_PROBE||'production',setup,step:STEP,sample:SAMPLE,samples,counts,events,results},null,2));
await browser.close();
server.close();
const bad = results.filter(r => !r.pass);
console.log(`\n合計 ${results.length - bad.length} PASS / ${bad.length} FAIL`);
process.exit(bad.length ? 1 : 0);
