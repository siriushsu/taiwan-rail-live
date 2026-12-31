// 台鐵畫面排位的驗收（index.html「台鐵畫面排位」那一段）。
//
// 規則：一段股道同一時間只給一列車。擋到別班的車在畫面上等，列車自己的時鐘（班表＋官方誤點）不動。
//   F1 任兩班車的車身不共用同一段軌道——同向、對向、站內、停著或行駛都算。
//   F2 等候查得到原因：畫面比自己的時鐘慢得更多的那一秒，一定是被某一班擋著、照先後該讓它先走，或官方更新後重新站位。
//   F3 追回時的車速不超過車種極速。
//   F4 沒有新的誤點進來、也沒有重新站位時，車不會倒退。
//   F5 正對照：同一段時間關掉之後量得到互穿（證明這把尺量得到，誤點也真的會讓車撞在一起）。
//   F6 總開關關掉時不作用。
//   F7 車不會不見：畫出來過的車，在它自己的時鐘跑完全程之前每一秒都畫得出來。
//   F8 畫格慢的手機一樣：0.7 秒一格再走十分鐘，兩個整秒之間的畫面也不重疊，沒人擋的車不會越落越後；
//      3 秒一格走將近五分鐘，每班車的落後秒數跟每秒一格走到同一刻完全相同。
//   F9 沒有即時資料（TDX 斷線、時間拖回過去）時照班表走，也不重疊，等候也查得到原因；快轉一格推 6 秒也一樣。
//      固定的那半小時照班表走不一定有車互等（加開車才會撞在一起），所以另外在當天的班表找第一段真的有車等 10 秒以上的時候，逐秒再走十分鐘，那一段一定要有車等。
//   F10 新的誤點進來的那一步，選股看到的就是換完的位置：誤點變多往回拉、變少往前補，原本落後幾秒照舊算。
//   F11 乘客定位更新只差不到一秒時（不到重排的門檻），畫面上的車不會當場往回跳：後面跟得很近的車沒有跟著退，會疊上去。
//   F12 剪式渡線：對向兩班走的軌道不同、只在道岔還沒拉開的地方靠在一起，同時開到那裡時一班先過、另一班在岔口外等；兩股在圖上從頭到尾都隔 2.9 公尺以上的，不排先後。
//   F13 有車要挪走（依實報校正、讓別班先走）的那一秒，還沒滿一秒的畫面也不疊：挪走的滿一秒才換過去，那之前別班不能開進它原本的位置。
//   F14 剛開頁、跳時間的那一格，實報已經到下一站的車，選股看到的就是它擺上去的位置，不是它自己的時鐘（不然下一格又換一次股）。
//   F15 兩個整秒之間來新資料、選股把一班換到別班正停著的那一股：換的那班留在原來那股，停著的不動。
//   F16 剛開頁先照班表畫出去的始發車，第一包資料說它還沒發車：站回月台；月台有別班停著、又沒有別股，就先不登場。
//   F17 官方說已經到了、可是從上一個回報站根本跑不到的那一筆不當證據：在單線區間外等對向車的那班一直等到對向車出來。
//   F18～F20 見各項檢查的說明；F21 官方往回撥而資料不是剛好整秒到時，車身還在站內的那一站照樣重選。
//   F22（MUTATE=gate 會紅）一班出岔口、對向另一班接著進去的那一秒，中間的畫面也不疊：開走的那班滿一秒以前，出發時壓著的地方還算有它。
//   F23（MUTATE=meet 會紅）剛開頁時對向兩班照自己的時鐘正好壓在一起：剛開進單線的那班退到站外等，另一班不會被丟回實報已經離開的地方。
//   F24（MUTATE=last 會紅）剛開頁時前一班快到終點、下一班等著從同一股開走：前一班照自己的時鐘畫在站外，下一班等它到了再登場。
//
// 做法：今天的班表、固定種子的假誤點（每五分鐘換三分之一的車），從 17:20 起連續推 30 分鐘、每秒一步，開與關各走一遍。
// 車身重疊用邊的佔用區間自己算，不借用排位程式的函式。推定留站在本檔關掉（由 verify_physical_no_overlap 的重播專責）。
//
// 突變：MUTATE=blind 讓每班都照自己的時鐘走、不等別班、MUTATE=cap 不管極速猛追、MUTATE=mute 不留被誰擋的紀錄、MUTATE=slow 畫格慢時不補整秒、MUTATE=near 剪式渡線不分先後、MUTATE=left 挪走的車原位不留著、MUTATE=open 開頁時選股只看自己的時鐘、MUTATE=turn 換了股的不排最後、MUTATE=home 還沒發車的照一般車找空位、MUTATE=doubt 跑不到的實報也當證據；各自應該紅。正常驗收勿帶。
// 用法：npm run check-tra-live-follow
import { createRequire } from 'module';
import { createServer } from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.geojson': 'application/geo+json',
  '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const server = createServer((q, s) => {
  const u = new URL(q.url, 'http://x');
  let fp = path.join(ROOT, decodeURIComponent(u.pathname));
  if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
  if (u.pathname.startsWith('/api/') || !path.resolve(fp).startsWith(ROOT + path.sep) || !fs.existsSync(fp)) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
  s.end(fs.readFileSync(fp));
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const PORT = server.address().port;
const require = createRequire(fs.existsSync(path.join(ROOT, 'node_modules/playwright')) ? path.join(ROOT, 'package.json') : '/Users/xuxiang/Code/捷運小動畫/package.json');
const browser = await require('playwright').chromium.launch({ headless: true });
const page = await browser.newPage();
page.on('pageerror', e => console.error('PAGEERROR', e.message));
await page.route('**/*', r => r.request().url().startsWith(`http://127.0.0.1:${PORT}/`) ? r.fallback() : r.abort());
await page.route('**/*tra-live*', r => r.abort());
await page.goto(`http://127.0.0.1:${PORT}/index.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.railIslandPhysical && state.trains?.some(t => t.sys === 'tra_sched' && t.stops?.length), null, { timeout: 180000 });

const FROM = 17 * 3600 + 20 * 60, SPAN = 30 * 60;
if (process.env.ONLY) await page.evaluate(k => { globalThis.__only = k; }, process.env.ONLY);
const out = await page.evaluate(({ FROM, SPAN, mutate }) => {
  globalThis.TRA_INFER = '';
  let sec = FROM; nowSecOfDay = () => sec; state.clockAtNow = false; state.playing = false;
  const P = railIslandPhysical, trains = state.trains.filter(t => t.sys === 'tra_sched' && !t.loop && t.stops?.length > 2);
  // 固定種子：同一份名冊每次跑都是同一組誤點
  let seed = 20261223; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const plan = Array.from({ length: SPAN / 300 + 1 }, (_, k) => new Map(trains.map(t => [String(t.train), [rnd(), Math.floor(rnd() ** 2 * 12)]])));
  const delays = k => { const m = new Map(plan[0].entries().map(([n, [, d]]) => [n, d])); for (let i = 1; i <= k; i++) for (const [n, [r, d]] of plan[i]) if (r < 1 / 3) m.set(n, d); return m; };
  if (mutate === 'blind') { const f = traLFSolve; traLFSolve = (...a) => { const r = f(...a); for (const z of r.out.values()) { z.x = z.t - (z.ex || 0); z.w = null; } return r; }; }
  if (mutate === 'cap') { const f = speedCapOf; let inside = 0; const g = traFollowStep; traFollowStep = fast => { inside++; try { return g(fast); } finally { inside--; } }; speedCapOf = tr => inside ? 1e4 : f(tr); }
  if (mutate === 'mute') { const g = traFollowStep; traFollowStep = fast => { g(fast); for (const m of [_traLF.a, _traLF.b]) for (const z of m.values()) { z.by = null; z.put = false; } }; }
  if (mutate === 'slow') traFollowDue = () => null;
  const swap = (f, a, b) => { const s = f.toString(); if (!s.includes(a)) throw Error('突變對不到程式：' + a); return (0, eval)('(' + s.replace(a, b) + ')'); };
  if (mutate === 'left') traLFSolve = swap(traLFSolve, 'put(G, w); left.push(G);', '');
  if (mutate === 'meet') traLFSolve = swap(traLFSolve, 'if (!q.z && h.some(o => o.z && o.L === L)) continue;', '');
  if (mutate === 'last') traLFSolve = swap(traLFSolve, 'p.org && (p.goal <= p.dep) - (q.goal <= q.dep) ||', '');
  if (mutate === 'gate') traLFSolve = swap(traLFSolve, 'if (plus) put({ tr: F.tr, len: F.len, left: F, was: true }, w0);', '');
  if (mutate === 'home') traLFSolve = swap(traLFSolve, 'const home = c <= F.dep && !F.out;', 'const home = false;');
  if (mutate === 'taken') traLFSolve = swap(traLFSolve, 'z.E > hd - .06', 'z.E > hd - 60');
  if (mutate === 'leap') traLFSolve = swap(traLFSolve, 'at = Math.max(x0, goal - dt * TRA_LF_RATE)', 'at = x0');
  if (mutate === 'lure') traLFSolve = swap(traLFSolve, ' || its.some(F => F.q && !same(F))', '');
  if (mutate === 'doubt') traLFSolve = swap(traLFSolve, 'F.rep = traLFReported(F, ld.ld, own);', 'F.rep = Math.min(traLFReported(F), own);');
  if (mutate === 'open') { const f = traFollowShift; traFollowShift = tr => { const s = traLFSince(); return s >= 0 && s <= 11 ? f(tr) : liveDelaySec(tr); }; }
  if (mutate === 'turn') traLFSolve = swap(traLFSolve, 'moved.sort((p, q) => rank(p) - rank(q))', 'moved');
  // 車身蓋到哪些邊、蓋哪一截（0～1）
  const body = (p, len) => {
    const d = p.route.path.d, s0 = p.chainageM - len / 2, s1 = p.chainageM + len / 2, m = [];
    for (let i = 0; i < p.route.edges.length; i++) if (d[i + 1] > s0 && d[i] < s1) {
      const e = p.route.edges[i], w = d[i + 1] - d[i] || 1, at = s => e.a + (e.b - e.a) * Math.max(0, Math.min(1, (s - d[i]) / w)), a = at(s0), b = at(s1);
      m.push([e.edgeId, Math.min(a, b), Math.max(a, b), w / (Math.abs(e.b - e.a) || 1), e.b > e.a]);
    }
    return m;
  };
  // 哪兩班的車身疊在一起
  const crash = cars => {
    const at = new Map(), hit = new Set(); for (const [id, p, len] of cars) for (const e of body(p, len)) { const c = at.get(e[0]); if (c) c.push([id, e]); else at.set(e[0], [[id, e]]); }
    for (const c of at.values()) for (let x = 0; x < c.length; x++) for (let y = x + 1; y < c.length; y++) { const [a, e] = c[x], [b, f] = c[y]; if (a !== b && (Math.min(e[2], f[2]) - Math.max(e[1], f[1])) * e[3] > .01) hit.add(a + '×' + b); }
    return hit;
  };
  // 照這份誤點，每班車最近到了哪一站；快到下一站的，三成已經回報到了
  const reports = map => {
    const obs = new Map();
    for (const tr of trains) {
      const r = P.record(tr), d = map.get(String(tr.train)) || 0; if (!r) continue;
      const own = schedWrapT(tr.stops, sec - d * 60, r.maxHold), sc = r.schedule; let k = sc.findLastIndex(c => c.arrSec <= own); if (k < 0) continue;
      if (k < sc.length - 1 && sc[k + 1].arrSec - own < 90 && rnd() < .3) k++;
      obs.set(String(tr.train), { sta: '', status: 2, delay: d, stopIndex: r.stopIndexes ? r.stopIndexes[k] : k, day: tr._rday, increments: 0 });
    }
    return obs;
  };
  const walk = (mode, span, step = 1, fast = false, from = FROM) => {
    globalThis.TRA_LIVE_FOLLOW = mode !== 'off';
    const R = { tail: new Map(), steps: 0, samples: 0, lagged: new Set(), max: 0, min: 0, hidden: new Set(), speedBad: [], backBad: [], causeBad: [], lost: [], pickBad: [], picks: 0, turns: 0, mid: [], hits: 0, pairs: new Set(), eg: [] };
    let was = new Map(), key = -1, map = null; const shown = new Set();
    // 每一輪都從頭排。頁面若剛好在 17:20 前十秒內打開，不歸零就會接著頁面當時的站位走，幾輪之間對不起來
    _traLF.t0 = null; state.live = null; traFollowStep();
    for (let n = 0; n * step <= span; n++) {
      const i = n * step; sec = from + i; state.simSec = sec;
      const k = Math.floor(i / 300), fresh = k !== key;
      if (fresh) { key = k; if (mode !== 'plan') map = delays(k); state.live = mode === 'plan' ? null : { map, obs: mode === 'obs' ? reports(map) : undefined, at: Date.now(), delayed: map.size, srcAt: '' }; }
      if (state.live) state.live.at = Date.now();
      const ahead = _traLF.b; // 上一步先算好的這一秒，原因記在那裡；有新誤點而重算的看重算後的。畫格落在兩個整秒之間時，正要走的那一步也算
      let seen = null; const pick = P.planStationTracks; // 記下這一步選股問到的位移
      if (fresh && n) P.planStationTracks = Object.assign((...a) => { seen ??= new Map(trains.map(tr => [tr, a[2](tr)])); return pick(...a); }, pick);
      updateBlockHolds(fast); P.planStationTracks = pick;
      if (step === 1 && [..._traLF.b.values()].some(z => z.cut != null && z.cut !== false)) { // 有車要換位的那一秒，中間也量
        R.turns++;
        for (const u of [.02, .5, .98]) { state.simSec = sec + u; for (const h of crash(trains.flatMap(tr => { const p = trainPos(tr, sec + u); return p?.physical ? [[tr.train, p, P.formationLengthM(tr)]] : []; }))) R.mid.push([h, sec + u]); }
        state.simSec = sec;
      }
      const now = new Map(), at = new Map();
      for (const tr of trains) {
        const v = liveDelaySec(tr), own = traOriginWaitT(tr, sec - v, v), p = trainPos(tr, sec), r = P.record(tr), id = tr.train + (tr.stops._prevNight ? '*' : '');
        if (!r) continue;
        const t = schedWrapT(tr.stops, own, r.maxHold), z = _traLF.a.get(tr);
        if (!p) { if (traLFHidden(tr)) R.hidden.add(id); if (shown.has(id) && t > r.schedule[0].depSec && t < r.schedule.at(-1).arrSec) R.lost.push([id, sec]); continue; }
        if (!p.physical) continue;
        shown.add(id); R.samples++;
        const lag = traFollowSec(tr, own), a = was.get(tr); R.max = Math.max(R.max, lag); R.min = Math.min(R.min, lag);
        if (lag > 1) R.lagged.add(id);
        if (a) {
          if (seen && Math.abs(v - a.v) > 30 && t > r.schedule[0].depSec) { const d = seen.get(tr) - v - Math.max(0, a.lag + Math.min(0, a.v - v)); R.picks++; if (Math.abs(d) > 10) R.pickBad.push([id, sec, (v - a.v) / 60, Math.round(d)]); }
          if (lag > a.lag + .02 && !z?.by && !z?.put && !ahead.get(tr)?.by && !(step < 1 && (_traLF.b.get(tr)?.by || t > r.schedule.at(-1).depSec))) R.causeBad.push([id, sec, +a.lag.toFixed(1), +lag.toFixed(1)]);
          if (!fresh && a.v === v && a.route === p.route && !z?.put) {
            const kmh = Math.abs(p.chainageM - a.m) / step * 3.6, self = trainPosAt(tr, own), before = trainPosAt(tr, own - 1), nat = self && before && self.route === before.route ? Math.abs(self.chainageM - before.chainageM) * 3.6 : 0;
            // 照自己時鐘本來就這麼快的不算（到終點前、換軌道形狀的那一段）
            if (Math.abs(lag - a.lag) > 1e-6 && kmh > Math.max(speedCapOf(tr) + 2, nat + 1)) { const x = t - lag, q = trainPosAt(tr, x), y = trainPosAt(tr, x - 1), here = q && y && q.route === y.route ? Math.abs(q.chainageM - y.chainageM) * 3.6 : 0; if (kmh > here + 1) R.speedBad.push([id, sec, Math.round(kmh), Math.round(speedCapOf(tr))]); }
            if (t - lag < a.x - .02) R.backBad.push([id, sec, +(t - lag - a.x).toFixed(2)]);
          }
        }
        if (i === 297) R.tail.set(id, lag); // 第一次換誤點之前
        now.set(tr, { v, lag, x: t - lag, m: p.chainageM, route: p.route });
        if (fast || n % 2 === 0) for (const e of body(p, P.formationLengthM(tr))) { const c = at.get(e[0]); if (c) c.push([id, e, p]); else at.set(e[0], [[id, e, p]]); }
      }
      const hit = new Set();
      for (const c of at.values()) if (c.length > 1) for (let x = 0; x < c.length; x++) for (let y = x + 1; y < c.length; y++) {
        const [a, e, pa] = c[x], [b, f] = c[y];
        if (a !== b && (Math.min(e[2], f[2]) - Math.max(e[1], f[1])) * e[3] > .01) { const h = a < b ? a + '×' + b : b + '×' + a; if (!hit.has(h) && !R.pairs.has(h)) R.eg.push([h, sec, tr0(pa)]); hit.add(h); }
      }
      R.hits += hit.size * (fast ? step : 2); for (const h of hit) R.pairs.add(h);
      was = now; R.steps++;
    }
    const cut = a => ({ n: a.length, eg: a.slice(0, 4) });
    return { ...R, tail: [...R.tail], lagged: R.lagged.size, hidden: R.hidden.size, pairs: R.pairs.size, eg: R.eg.slice(0, 4), speedBad: cut(R.speedBad), backBad: cut(R.backBad), causeBad: cut(R.causeBad), lost: cut(R.lost), pickBad: cut(R.pickBad), mid: cut(R.mid) };
  };
  // 沒有即時資料時，當天第一次有車等 10 秒以上是幾點（從清晨五點起，快轉找）
  const waitAt = () => {
    globalThis.TRA_LIVE_FOLLOW = true; state.live = null;
    for (sec = 5 * 3600; sec < 86400; sec += 6) { state.simSec = sec; updateBlockHolds(true); for (const z of _traLF.a.values()) if (z.t - z.x > 10) return sec; }
    return null;
  };
  const planWait = () => { const at = waitAt(); return at == null ? { at, lagged: 0 } : { at, ...walk('plan', 600, 1, false, at - 120) }; };
  const tr0 = p => p.lat.toFixed(4) + ',' + p.lon.toFixed(4);
  // 每班車都有乘客定位、秒數跟官方的一樣，下一筆全部晚 0.9 秒：比同一刻更新前後畫在哪
  const nudge = () => {
    walk('on', 120); const base = new Map(trains.map(tr => [tr, liveDelaySec(tr)])), f = traCrowdShiftNow; let d = 0;
    traCrowdShiftNow = tr => base.has(tr) ? base.get(tr) + d : null; _traCrowd.set('F11', {});
    const draw = late => { d = late; _traLF.live = null; updateBlockHolds(); return new Map(trains.map(tr => [tr, trainPos(tr, sec)])); };
    draw(0); state.simSec = sec = FROM + 120.3; const a = draw(0), b = draw(.9), R = { moving: 0, back: [] };
    for (const [tr, p] of a) { const q = b.get(tr), z = trainPosAt(tr, sec - liveDelaySec(tr) - traFollowSec(tr) - 1); if (!p?.physical || q?.route !== p.route) continue; if (z?.route === p.route && Math.abs(p.chainageM - z.chainageM) > 10) R.moving++; const m = Math.abs(q.chainageM - p.chainageM); if (m > .5) R.back.push([tr.train, Math.round(m)]); }
    traCrowdShiftNow = f; _traCrowd.clear(); for (const tr of trains) tr._crowdV = null;
    return { moving: R.moving, back: { n: R.back.length, eg: R.back.slice(0, 4) } };
  };
  // 找對向兩班：進路沒有共用軌道，只在岔口靠在一起。各給一個誤點讓它們同時到岔口外，照走兩分鐘，量兩個車身的中心線
  const scissor = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const at = new Map(), seen = new Set(), cases = [], R = { places: new Set(), hit: [], wait: 0 };
    for (const tr of trains) { const r = P.record(tr); if (r) r.plan.pathIds.forEach((id, k) => { for (const n of [r.stops[k].name, r.stops[k + 1].name]) { const l = at.get(n); if (l) l.push([tr, r, id, k]); else at.set(n, [[tr, r, id, k]]); } }); }
    for (const [n, l] of at) for (const [A, ra, ia, k] of l) for (const [B, rb, ib] of l) {
      if (A === B || seen.has(ia + '|' + ib)) continue;
      if (traLFCross(P, ia, ib) || !traLFNear(P, ia, ib)) { seen.add(ia + '|' + ib); continue; }
      const F = (tr, r) => ({ tr, r, len: P.formationLengthM(tr) }), z = traLFPair(P, F(A, ra), F(B, rb), k).find(z => z.near); if (!z || Math.abs(z.s[0].E - z.s[1].E) > 1500) continue;
      seen.add(ia + '|' + ib); seen.add(ib + '|' + ia); cases.push([n, A, B, z.s[0].E, z.s[1].E, ra, rb, z]);
    }
    // 排先後的那一段裡，兩條線最近幾公尺（每公尺一點）
    const track = (r, z) => { const out = []; for (let g = z.p[0]; g <= z.p1[0]; g++) { const { d, coordinates: c } = P.geometry.unfold(r.plan.pathIds[g]).path, to = g === z.p1[0] ? z.p1[1] : d.at(-1); let k = 0; for (let m = g === z.p[0] ? z.p[1] : 0; m <= to; m += 1) { while (k < d.length - 2 && d[k + 1] < m) k++; const f = (m - d[k]) / (d[k + 1] - d[k] || 1); out.push([0, 1].map(i => (c[k][i] + (c[k + 1][i] - c[k][i]) * f) * (i ? 110850 : 101850))); } } return out; };
    const apart = cases.flatMap(([n, A, B, , , ra, rb, z]) => { let best = 99; const b = track(rb, z.s[1]); for (const x of track(ra, z.s[0])) for (const y of b) best = Math.min(best, Math.hypot(x[0] - y[0], x[1] - y[1])); return best > 3 ? [[n, A.train, B.train, +best.toFixed(2)]] : []; });
    if (mutate === 'near') { traLFNear = () => null; _traLF.pairs = new WeakMap(); }
    // 車身中心線每 2 公尺一點
    const line = (tr, p) => { const { d, coordinates: c } = p.route.path, h = P.formationLengthM(tr) / 2, out = []; let k = 0; for (let m = Math.max(0, p.chainageM - h); m <= Math.min(d.at(-1), p.chainageM + h); m += 2) { while (k < d.length - 2 && d[k + 1] < m) k++; const f = (m - d[k]) / (d[k + 1] - d[k] || 1); out.push([0, 1].map(i => (c[k][i] + (c[k + 1][i] - c[k][i]) * f) * (i ? 110850 : 101850))); } return out; };
    for (const [n, A, B, ea, eb] of cases) {
      const S = Math.max(ea, eb), map = new Map([[String(A.train), (S - ea) / 60], [String(B.train), (S - eb) / 60]]); let best = 99, held = 0;
      state.live = { map, at: Date.now(), delayed: 2, srcAt: '' }; _traLF.t0 = null;
      for (let i = -120; i <= 90; i++) { sec = S + i; state.simSec = sec; state.live.at = Date.now(); updateBlockHolds(); const p = trainPos(A, sec), q = trainPos(B, sec); if (!p?.physical || !q?.physical || p.dwell || q.dwell) continue; held = Math.max(held, traFollowSec(A), traFollowSec(B)); if (haversineKm(p, q) > .3) continue; const b = line(B, q); for (const x of line(A, p)) for (const y of b) best = Math.min(best, Math.hypot(x[0] - y[0], x[1] - y[1])); }
      R.places.add(n); if (held > 1) R.wait++; if (best < 2.2) R.hit.push([n, A.train, B.train, +best.toFixed(1)]);
    }
    return { cases: cases.length, places: R.places.size, wait: R.wait, hit: { n: R.hit.length, eg: R.hit.slice(0, 4) }, apart: { n: apart.length, eg: apart.slice(0, 4) } };
  };
  // 換一組誤點再走一遍，每班帶著最近到站的實報：有車依實報換位置的那幾秒，中間的畫面也量
  // 誤點照名冊順序派：班表一動，同一個種子就派到別班，這半小時可能一次換位都沒有。沒有就換下一組再走，每一組量到的都算；後面的檢查照舊用第一組
  const turn = () => {
    let R = null, first = null, after = 0;
    for (const s of [6007, 6011, 6029, 6037, 6043, 6047, 6053, 6067]) {
      seed = s; for (const m of plan) for (const [n] of m) m.set(n, [rnd(), Math.floor(rnd() ** 2 * 12)]);
      const r = walk('obs', SPAN);
      if (!R) { R = { ...r, sets: 1 }; first = plan.map(m => new Map(m)); after = seed; }
      else R = { ...r, sets: R.sets + 1, turns: R.turns + r.turns, hits: R.hits + r.hits, mid: { n: R.mid.n + r.mid.n, eg: [...R.mid.eg, ...r.mid.eg].slice(0, 4) } };
      if (R.turns) break;
    }
    first.forEach((m, i) => { for (const [n, v] of m) plan[i].set(n, v); }); seed = after;
    return R;
  };
  // 自己的時鐘還差一兩分鐘才到下一站、實報說已經到了的車，跳時間之後選股問到的位置，跟排完擺在哪比
  const arrive = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const map = delays(0), obs = new Map(), R = { cars: 0, bad: [] }; state.simSec = sec = FROM + 900;
    for (const tr of trains) {
      const r = P.record(tr); if (!r || r.stopIndexes || tr.stops._prevNight) continue;
      const sc = r.schedule, no = String(tr.train), own = sec - (map.get(no) || 0) * 60, k = sc.findIndex((c, i) => i && i < sc.length - 1 && sc[i - 1].depSec < own && c.arrSec - own > 60 && c.arrSec - own < 280);
      if (k > 0) obs.set(no, { sta: '', status: 2, delay: map.get(no) || 0, stopIndex: k, day: tr._rday, increments: 0 });
    }
    state.live = { map, obs, at: Date.now(), delayed: map.size, srcAt: '' }; _traLF.t0 = null; _traLF.seen.clear();
    state.simSec = sec = FROM + 700; updateBlockHolds(); state.simSec = sec = FROM + 900; // 同一包資料，只有時間跳
    let seen = null; const pick = P.planStationTracks; P.planStationTracks = Object.assign((...a) => { seen ??= new Map(trains.map(tr => [tr, a[2](tr)])); return pick(...a); }, pick);
    updateBlockHolds(); P.planStationTracks = pick;
    for (const [tr, z] of _traLF.a) if (obs.has(String(tr.train)) && z.ld > 60) { R.cars++; const d = (sec - seen.get(tr) - z.t + 129600) % 86400 - 43200; if (Math.abs(d) > 1) R.bad.push([tr.train, Math.round(d)]); }
    _traLF.seen.clear(); state.live = null;
    return { cars: R.cars, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 同一站、同方向、各停一股的兩班：晚到的那班在兩個整秒之間被選到先到那班的股。看停著的那班有沒有被推走、兩班有沒有排在一起
  const grab = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, places: new Set(), bad: [] }, map = new Map(), G = P.geometry, tried = new Set();
    for (let n = 0; n < 360 && R.cases < 6; n++) {
      sec = FROM + n * 10; state.simSec = sec; state.live = { map, at: Date.now(), delayed: 0, srcAt: '' }; if (!n) _traLF.t0 = null; updateBlockHolds();
      const at = new Map(); for (const [tr, z] of _traLF.a) if (z.w?.p.dwell && !z.by) { const k = z.w.g, n = P.record(tr).stops[k].name, l = at.get(n); if (l) l.push([tr, k]); else at.set(n, [[tr, k]]); }
      for (const [name, l] of at) for (const [A, i] of l) for (const [B, j] of l) {
        const a = P.record(A), b = P.record(B), key = A.train + '|' + B.train; if (A === B || tried.has(key) || !i || !j || a.cuts || b.cuts) continue;
        const [ai, ao, bi, bo] = [a.plan.pathIds[i - 1], a.plan.pathIds[i], b.plan.pathIds[j - 1], b.plan.pathIds[j]], end = (x, y, e) => x != null && y != null && G.unfold(x)[e] === G.unfold(y)[e];
        if (ai === bi || !end(ai, bi, 'from') || !end(ao, bo, 'to')) continue; tried.add(key);
        const x = _traLF.a.get(A).x, y = _traLF.a.get(B).x, plan = b.plan, pick = P.planStationTracks, ids = plan.pathIds.slice(); ids[j - 1] = ai; ids[j] = ao;
        state.simSec = sec = sec + .3; state.live = { ...state.live };
        P.planStationTracks = Object.assign(() => { b.plan = { ...plan, pathIds: ids }; b.activeRoute = null; return 1; }, pick);
        updateBlockHolds(); P.planStationTracks = pick; R.cases++; R.places.add(name);
        const [p, q] = [A, B].map(tr => body(trainPos(tr, sec), P.formationLengthM(tr))), hit = p.some(e => q.some(f => f[0] === e[0] && (Math.min(e[2], f[2]) - Math.max(e[1], f[1])) * e[3] > .01));
        const back = [[A, x], [B, y]].map(([tr, t]) => Math.round((_traLF.b.get(tr)?.x ?? 0) - t)); if (hit || Math.min(...back) < 0) R.bad.push([name, A.train, B.train, hit ? '疊' : '', ...back]);
        b.plan = plan; b.activeRoute = null; _traLF.t0 = null; sec = Math.floor(sec); state.simSec = sec; updateBlockHolds(); break;
      }
    }
    state.live = null; return { cases: R.cases, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 只看這兩班，不讓選股插手
  const alone = (cars, fn) => { const pool = traLFPool, pick = P.planStationTracks; traLFPool = () => cars; P.planStationTracks = Object.assign(() => 0, pick); try { return fn(); } finally { traLFPool = pool; P.planStationTracks = pick; } };
  // 前車落後一分多鐘、實報說它已經過了下一站，這一秒要往前挪；後車緊跟在它原位後面。前車滿一秒才換過去，那之前後車不能開進去
  const chase = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, bad: [] }, on = new Map(), used = new Set();
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !tr.stops._prevNight) r.plan.pathIds.forEach((id, k) => { const l = on.get(id); if (l) l.push([tr, r, k]); else on.set(id, [[tr, r, k]]); }); }
    for (const l of on.values()) {
      if (R.cases >= 12) break;
      const [A, ra, k] = l.find(([tr, r, k]) => !used.has(tr) && r.stops[k + 1].stop === false && r.schedule[k + 1].arrSec - r.schedule[k].depSec > 120 && r.schedule[k + 1].arrSec === r.schedule[k + 1].depSec) || [], [B, rb, j] = l.find(([tr]) => A && tr !== A) || []; if (!B) continue;
      const len = tr => P.formationLengthM(tr), x = ra.schedule[k + 1].arrSec - 8, p = P.sample(A, x, TRA_LF_NOWRAP); if (!p?.physical || p.segmentIndex !== k) continue;
      const y = traLFClockAt(P, { tr: B, r: rb }, j, p.chainageM - p.route.offsets[k - ra.routeFrom] - len(A) / 2 - 11 - len(B) / 2); if (!(y > rb.schedule[j].depSec + 60)) continue;
      const T = Math.ceil(x) + 200, t = x + 61.5, no = tr => String(tr.train), q = (tr, r, t, x, v) => [tr, { cut: false, t, x, v, hold: false, w: null, was: null, plan: r.plan, app: r.approach, cuts: r.cuts, ex: 0, ld: 0, ldk: -1, by: null, why: '', put: false }];
      alone([A, B], () => {
        const va = T - t, vb = T - y, obs = new Map([[no(A), { sta: '', status: 2, delay: va / 60, stopIndex: k + 1, day: A._rday, increments: 0 }]]);
        state.live = { map: new Map([[no(A), va / 60], [no(B), vb / 60]]), obs, at: Date.now(), delayed: 2, srcAt: '' }; state.simSec = sec = T; updateBlockHolds();
        const now = new Map([q(A, ra, t, x, va), q(B, rb, y, y, vb)]); Object.assign(_traLF, { a: now, b: now, t0: T - 1, live: state.live, on: true, flat: false, hidden: [], hiddenA: [], hiddenB: [] }); traFollowStep();
        const z = _traLF.b.get(A); if (!z?.cut || z.x - x < 30) return; R.cases++; used.add(A);
        state.simSec = sec = T + .98; const hit = crash([A, B].map(tr => [tr.train, trainPos(tr, sec), len(tr)])); if (hit.size) R.bad.push([...hit][0]);
      });
    }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 剛開頁、還沒有這兩班的資料，先照班表畫：前一班已經從始發站開走，後一班停在月台。下一包才說前一班其實還沒發車：
  // 前一班站回月台（換一股），圖上只有一股就先不登場；停著的那班不動，前一班也不停在站外
  const home = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, places: new Set(), wait: 0, bad: [] }, by = new Map(), len = tr => P.formationLengthM(tr);
    for (const tr of trains) { const r = P.record(tr); if (!r || tr.stops._prevNight) continue; const l = by.get(r.stops[0].name); if (l) l.push([tr, r]); else by.set(r.stops[0].name, [[tr, r]]); }
    for (const [name, l] of by) {
      l.sort((a, b) => a[1].schedule[0].depSec - b[1].schedule[0].depSec);
      for (let i = 0, n = 0; i + 1 < l.length && n < 2; i++) {
        const [A, ra] = l[i], [B, rb] = l[i + 1], T = Math.max(rb.schedule[0].arrSec - 100, ra.schedule[0].depSec + 90); if (T > rb.schedule[0].depSec - 20 || T > ra.schedule.at(-1).arrSec - 60 || T < 3600) continue;
        const feed = (d, obs) => ({ map: new Map([[String(A.train), d]]), obs, at: Date.now(), delayed: 1, srcAt: '' }), here = tr => { const p = trainPos(tr, sec); return p?.physical ? p : null; };
        state.simSec = sec = T; state.live = feed(0, new Map()); _traLF.t0 = null; _traLF.seen.clear(); updateBlockHolds();
        const a = here(A), b = here(B); if (!a || a.dwell || !b?.dwell) continue;
        const d = Math.ceil((T - ra.schedule[0].arrSec) / 60) + 5, at = tr => ({ sta: '', status: 2, delay: tr === A ? d : 0, stopIndex: 0, day: tr._rday, increments: 0 });
        n++; R.cases++; R.places.add(name); state.simSec = sec = T + 1; state.live = feed(d, new Map([A, B].map(tr => [String(tr.train), at(tr)])));
        for (let m = 1; m < 4; m++) {
          state.simSec = sec = T + m; updateBlockHolds(); const p = here(A), q = here(B), what = !q?.dwell || Math.hypot((q.lat - b.lat) * 110850, (q.lon - b.lon) * 101850) > 1 ? '停著的動了' : !p ? traLFHidden(A) ? '' : '不見了' : !p.dwell ? '停在站外' : crash([[A.train, p, len(A)], [B.train, q, len(B)]]).size ? '疊' : '';
          if (!p && m === 1) R.wait++; if (what) { R.bad.push([name, A.train, B.train, what]); break; }
        }
      }
    }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, places: R.places.size, wait: R.wait, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 停在單線區間外等對向車的那班，官方說它已經過了那一段，可是從上一個回報站根本跑不到。這一筆不能當證據：要等到對向車出來，不能等滿一分鐘就往前擺、把對向車推回去
  const doubt = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, bad: [] }, used = new Set(), at = new Map(), no = tr => String(tr.train), F = (tr, r) => ({ tr, r, len: P.formationLengthM(tr) });
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !tr.stops._prevNight) r.stops.forEach((s, k) => { const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const l of at.values()) for (const [A, ra, k] of l) for (const [B, rb, j] of l) {
      if (R.cases >= 12 || A === B || used.has(A) || used.has(B) || !j || !ra.plan.pathIds[k] || !traLFCross(P, ra.plan.pathIds[k], rb.plan.pathIds[j - 1])) continue;
      const z = traLFPair(P, F(A, ra), F(B, rb), k).find(z => !z.near && z.s[0].p[0] === k && z.s[0].E >= ra.schedule[k].depSec), [a, b] = z?.s || [], n = z && a.p1[0] + 1, sb = z && rb.schedule[b.p[0]];
      let km = 0; for (let i = k; z && i < n; i++) km += haversineKm(ra.stops[i], ra.stops[i + 1]);
      if (!z || km < 6 || b.K - b.E < 150 || b.E < sb.depSec || !(ra.schedule[n]?.arrSec > a.K)) continue;
      const x = a.E - .1, t = x + 50, y = b.E + 40, T = Math.ceil(x) + 600, q = (tr, r, t, x, v) => [tr, { cut: false, t, x, v, hold: false, w: null, was: null, plan: r.plan, app: r.approach, cuts: r.cuts, ex: 0, ld: 0, ldk: -1, by: null, why: '', put: false }];
      alone([A, B], () => {
        const va = T - t, vb = T - y, obs = new Map([[A, n, va], [B, b.p[0], vb]].map(([tr, k, v]) => [no(tr), { sta: '', status: 2, delay: v / 60, stopIndex: k, day: tr._rday, increments: 0 }]));
        state.live = { map: new Map([[no(A), va / 60], [no(B), vb / 60]]), obs, at: Date.now(), delayed: 2, srcAt: '' }; state.simSec = sec = T; updateBlockHolds();
        const now = new Map([q(A, ra, t, x, va), q(B, rb, y, y, vb)]); Object.assign(_traLF, { a: now, b: now, t0: T - 1, live: state.live, on: true, flat: false, hidden: [], hiddenA: [], hiddenB: [] });
        _traLF.seen.set(no(A), { o: obs.get(no(A)), now: T, at: T, from: { k, day: A._rday, at: T - 60, delay: va / 60 } }); traFollowStep();
        R.cases++; used.add(A); used.add(B);
        for (let m = 1, was = y; m <= 60; m++) {
          state.simSec = sec = T + m; state.live.at = Date.now(); updateBlockHolds(); const p = _traLF.a.get(A)?.x, w = _traLF.a.get(B)?.x, what = !(w > was) ? '對向車被推回去' : p > a.E + .1 && w < b.K - .1 ? '硬往前' : '';
          if (what) { R.bad.push([A.train, B.train, what, m]); break; } was = w;
        }
      });
    }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 停在會車站等對向車進來的那班，被選股換到對向車正要通過的那一股：兩班就擠在同一段單線裡了。換的那一刻就要看出來、不換；
  // 晚幾秒才發現，它已經開出去跟對向車對頂，或把對向車推回去
  const lure = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, places: new Set(), bad: [] }, used = new Set(), at = new Map(), G = P.geometry, no = tr => String(tr.train), F = (tr, r) => ({ tr, r, len: P.formationLengthM(tr) });
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !r.cuts && !tr.stops._prevNight) r.stops.forEach((s, k) => { if (!k || !r.plan.pathIds[k]) return; const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const [name, l] of at) { let n = 0; for (const [A, ra, k] of l) for (const [B, rb, j] of l) {
      if (n >= 2 || A === B || used.has(A) || used.has(B) || !traLFCross(P, ra.plan.pathIds[k], rb.plan.pathIds[j - 1])) continue;
      const dep = ra.schedule[k].depSec, zone = () => traLFPair(P, F(A, ra), F(B, rb), k), z = zone().find(z => !z.near && z.s[0].p[0] === k && z.s[0].E >= dep), b = z?.s[1]; if (!z || b.K - b.E < 120 || b.E < rb.schedule[b.p[0]].depSec) continue;
      const y = b.E + 40, old = ra.plan, end = (u, v, e) => G.unfold(u)[e] === G.unfold(v)[e]; let ids = null;
      for (const [, r, i] of l) { // 別班走過的進出段，換上去之後兩班會在同一段裡
        const [u, v] = [r.plan.pathIds[i - 1], r.plan.pathIds[i]]; if (u === old.pathIds[k - 1] || !end(u, old.pathIds[k - 1], 'from') || !end(v, old.pathIds[k], 'to')) continue;
        const next = old.pathIds.slice(); next[k - 1] = u; next[k] = v; ra.plan = { ...old, pathIds: next }; const hit = zone().some(z => !z.near && z.s[0].E < dep - 1 && z.s[0].K > dep + 1 && z.s[1].E < y && z.s[1].K > y + 60); ra.plan = old; if (hit) { ids = next; break; }
      }
      if (!ids) continue;
      const t = dep + 30, T = Math.ceil(dep / 10) * 10 + 601, q = (tr, r, t, x, v) => [tr, { cut: false, t, x, v, hold: false, w: null, was: null, plan: r.plan, app: r.approach, cuts: r.cuts, ex: 0, ld: 0, ldk: -1, by: null, why: '', put: false }];
      alone([A, B], () => {
        const va = T - t, vb = T - y, obs = new Map([[A, k, va], [B, b.p[0], vb]].map(([tr, k, v]) => [no(tr), { sta: '', status: 2, delay: v / 60, stopIndex: k, day: tr._rday, increments: 0 }]));
        state.live = { map: new Map([[no(A), va / 60], [no(B), vb / 60]]), obs, at: Date.now(), delayed: 2, srcAt: '' }; state.simSec = sec = T; updateBlockHolds();
        const now = new Map([q(A, ra, t, dep, va), q(B, rb, y, y, vb)]); Object.assign(_traLF, { a: now, b: now, t0: T - 1, live: state.live, on: true, flat: false, hidden: [], hiddenA: [], hiddenB: [] }); traFollowStep();
        if (Math.abs(_traLF.b.get(A).x - dep) > .1 || !(_traLF.a.get(B).x >= y)) return; // 離單線還遠、本來就可以先開的
        n++; R.cases++; R.places.add(name); used.add(A); used.add(B);
        for (let m = 1, was = y; m <= 25; m++) {
          if (m === 2) P.planStationTracks = Object.assign(() => { ra.plan = { ...old, pathIds: ids }; ra.activeRoute = null; return 1; }, P.planStationTracks);
          state.simSec = sec = T + m; state.live.at = Date.now(); updateBlockHolds(); if (m === 2) P.planStationTracks = Object.assign(() => 0, P.planStationTracks);
          const p = _traLF.a.get(A)?.x, w = _traLF.a.get(B)?.x, what = !(w > was) ? '對向車被推回去' : p > dep + .1 ? '開出去了' : ''; if (what) { R.bad.push([name, A.train, B.train, what, m]); break; } was = w;
        }
      });
      ra.plan = old; ra.activeRoute = null;
    } }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 官方把誤點改小一分多鐘，車一步就往前補那麼多（可能跨過一站）：對向車還在單線段裡、再幾秒才出來，就先補到段外等，不能一步踏進去跟它頭對頭
  const leap = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, places: new Set(), over: 0, bad: [] }, used = new Set(), at = new Map(), no = tr => String(tr.train), F = (tr, r) => ({ tr, r, len: P.formationLengthM(tr) });
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !tr.stops._prevNight) r.stops.forEach((s, k) => { const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const [name, l] of at) { let n = 0; for (const [A, ra, k] of l) for (const [B, rb, j] of l) {
      if (n >= 2 || A === B || used.has(A) || used.has(B) || !k || !j || !ra.plan.pathIds[k] || !traLFCross(P, ra.plan.pathIds[k], rb.plan.pathIds[j - 1])) continue;
      const z = traLFPair(P, F(A, ra), F(B, rb), k).find(z => !z.near && z.s[0].p[0] === k && z.s[0].E > ra.schedule[k].depSec + 1), [a, b] = z?.s || []; if (!z || a.K - a.E < 100 || b.K - b.E < 100) continue;
      // 一半從上一段跨過這一站，一半停在這一站
      const dep = ra.schedule[k].depSec, over = n === 0, x = over ? dep - 8 : a.E - 45, y = b.K - 30, J = Math.ceil((a.E + 40 - x) / 60) * 60; if (x < ra.schedule[k - 1].depSec || !over && x < dep || J > 240 || x + J > a.K) continue;
      const T = Math.ceil(x) + 601, q = (tr, r, t, v) => [tr, { cut: false, t, x: t, v, hold: false, w: null, was: null, plan: r.plan, app: r.approach, cuts: r.cuts, ex: 0, ld: 0, ldk: -1, by: null, why: '', put: false }], kb = rb.schedule.findLastIndex(c => c.arrSec <= y);
      alone([A, B], () => {
        const va = T - x, vb = T - y, feed = late => ({ map: new Map([[no(A), late / 60], [no(B), vb / 60]]), obs: new Map([[A, over ? k - 1 : k, late], [B, kb, vb]].map(([tr, k, v]) => [no(tr), { sta: '', status: 2, delay: v / 60, stopIndex: k, day: tr._rday, increments: 0 }])), at: Date.now(), delayed: 2, srcAt: '' });
        state.live = feed(va); state.simSec = sec = T; updateBlockHolds();
        const now = new Map([q(A, ra, x, va), q(B, rb, y, vb)]); Object.assign(_traLF, { a: now, b: now, t0: T - 1, live: state.live, on: true, flat: false, hidden: [], hiddenA: [], hiddenB: [] }); traFollowStep();
        R.cases++; R.over += over; n++; R.places.add(name); used.add(A); used.add(B); state.live = feed(va - J);
        for (let m = 1; m <= 60; m++) {
          state.simSec = sec = T + m; state.live.at = Date.now(); updateBlockHolds(); const p = _traLF.a.get(A)?.x, w = _traLF.a.get(B)?.x;
          if (p > a.E + .1 && p < a.K && w < b.K - .1) { R.bad.push([name, A.train, B.train, over ? '跨站' : '同段', m]); break; }
        }
      });
    } }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, over: R.over, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 過了站才收到「在那一站的誤點又加一分」：那一股已經有對向車停著，就照自己的時鐘往前走，不能拉回去跟它搶同一股、在站外多等到它開走
  const taken = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, places: new Set(), bad: [] }, used = new Set(), at = new Map(), G = P.geometry, no = tr => String(tr.train), F = (tr, r) => ({ tr, r, len: P.formationLengthM(tr) });
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !r.cuts && !tr.stops._prevNight) r.stops.forEach((s, k) => { if (!k || !r.plan.pathIds[k]) return; const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const [name, l] of at) { let n = 0; for (const [B, rb, j] of l) { const s = rb.schedule[j]; if (s.depSec - s.arrSec >= 60) for (const [A, ra, k] of l) {
      if (n >= 2 || A === B || used.has(A) || used.has(B)) continue;
      const old = ra.plan, dep = ra.schedule[k].depSec, end = (u, v, e) => G.unfold(u)[e] === G.unfold(v)[e]; let ids = null, z;
      for (const [, r, i] of l) { // 別班走過的進出段，換上去之後只有站裡這一股跟對向車共用
        const [u, v] = [r.plan.pathIds[i - 1], r.plan.pathIds[i]]; if (!end(u, old.pathIds[k - 1], 'from') || !end(v, old.pathIds[k], 'to')) continue;
        const next = old.pathIds.slice(); next[k - 1] = u; next[k] = v; ra.plan = { ...old, pathIds: next }; ra.activeRoute = null;
        const zs = traLFPair(P, F(A, ra), F(B, rb), k).filter(q => q.s[0].K > dep), [a, b] = zs[0]?.s || []; ra.plan = old; ra.activeRoute = null;
        if (zs.length === 1 && a.E < dep - 2 && a.E > dep - 58 && a.K < dep + 120 && a.K + 95 < ra.schedule[k + 1].arrSec && b.E < s.arrSec && b.K > s.depSec) { ids = next; z = zs[0]; break; }
      }
      if (!ids) continue;
      const x = z.s[0].K + 85, T = Math.ceil(x) + 601, y = s.arrSec + 20, q = (tr, r, t, v) => [tr, { cut: false, t, x: t, v, hold: false, w: null, was: null, plan: r.plan, app: r.approach, cuts: r.cuts, ex: 0, ld: 0, ldk: -1, by: null, why: '', put: false }];
      ra.plan = { ...old, pathIds: ids }; ra.activeRoute = null;
      alone([A, B], () => {
        const va = T - x, vb = T - y, feed = add => ({ map: new Map([[no(A), (va + add) / 60], [no(B), vb / 60]]), obs: new Map([[A, k, va + add, add ? 1 : 0], [B, j, vb, 0]].map(([tr, k, v, i]) => [no(tr), { sta: '', status: 2, delay: v / 60, stopIndex: k, day: tr._rday, increments: i }])), at: Date.now(), delayed: 2, srcAt: '' });
        P.planStationTracks = Object.assign(() => 0, P.planStationTracks); state.live = feed(0); state.simSec = sec = T; updateBlockHolds();
        const now = new Map([q(A, ra, x, va), q(B, rb, y, vb)]); Object.assign(_traLF, { a: now, b: now, t0: T - 1, live: state.live, on: true, flat: false, hidden: [], hiddenA: [], hiddenB: [] }); traFollowStep();
        if (!(_traLF.a.get(A)?.x > z.s[0].K) || !(_traLF.a.get(B)?.x >= y)) return;
        n++; R.cases++; R.places.add(name); used.add(A); used.add(B); state.live = feed(60);
        for (let m = 1; m <= 20; m++) {
          state.simSec = sec = T + m; state.live.at = Date.now(); updateBlockHolds(); const p = _traLF.a.get(A);
          if (!p || p.t - p.x > 1) { R.bad.push([name, A.train, B.train, p ? '落後' + Math.round(p.t - p.x) : '不見', m]); break; }
        }
      });
      ra.plan = old; ra.activeRoute = null;
    } } }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 官方把誤點加大五分鐘，剛開走的車退回到離站那一刻；資料晚零點幾秒到，時鐘就已經過了離站時刻零點幾秒，車身還在站內。
  // 那一股等一下要給對向車進來：不管資料落不落在整秒，都要當場換到別股讓它，選出來的也一樣
  const late = () => {
    const R = { cases: 0, places: new Set(), bad: [] }, used = new Set(), at = new Map(), G = P.geometry, wrap = (_, x) => x, end = (u, v, e) => G.unfold(u)[e] === G.unfold(v)[e];
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !r.cuts && !tr.stops._prevNight) r.stops.forEach((s, k) => { if (!k || !r.plan.pathIds[k]) return; const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const [name, l] of at) { let n = 0; for (const [A, ra, k] of l) for (const [B, rb, j] of l) {
      if (n >= 2 || A === B || used.has(A) || used.has(B) || !traLFCross(P, ra.plan.pathIds[k], rb.plan.pathIds[j - 1]) || ra.schedule[k].depSec + 300 > ra.schedule.at(-1).arrSec) continue;
      const old = ra.plan, oldB = rb.plan, dep = ra.schedule[k].depSec, own = G.unfold(oldB.pathIds[j - 1]), T = 43200; let ids = null;
      for (const [, r, i] of l) { // 別班走過的進出段，換上去之後跟對向車停同一股
        const [u, v] = [r.plan.pathIds[i - 1], r.plan.pathIds[i]]; if (!end(u, old.pathIds[k - 1], 'from') || !end(v, old.pathIds[k], 'to') || G.unfold(u).edges.at(-1).resource !== own.edges.at(-1).resource && G.unfold(v).edges[0].resource !== own.edges.at(-1).resource) continue;
        ids = old.pathIds.slice(); ids[k - 1] = u; ids[k] = v; break;
      }
      if (!ids) continue;
      const run = f => {
        const put = () => { ra.plan = { ...old, pathIds: ids.slice() }; ra.activeRoute = null; rb.plan = oldB; rb.activeRoute = null; };
        const pick = (now, back) => { state.simSec = sec = now; P.planStationTracks([A, B], now, tr => tr === A ? T - 300 - dep + back : T + 60 - rb.schedule[j].arrSec, true, wrap, P.formationLengthM, new Map(), null, () => false, null, undefined); };
        pick(T - 3600, 0); pick(T - 20, 0); put(); pick(T - 10, 0); put(); pick(T + f, 300); const out = ra.plan.pathIds.slice(k - 1, k + 1).join(); ra.plan = old; ra.activeRoute = null; rb.plan = oldB; rb.activeRoute = null; return out;
      };
      const was = ids.slice(k - 1, k + 1).join(), whole = run(0); used.add(A); if (whole === was) continue;
      const part = run(.4); n++; used.add(B); R.cases++; R.places.add(name); if (part !== whole) R.bad.push([name, A.train, B.train, part === was ? '沒換' : '換成別股']);
    } }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 停在岔口外等的車，對向車開得快（兩班都在追回）、岔口又短的時候，對向車這一秒走完就算出清了，可是前半秒車尾還在裡面。挑出「照走完的位置放行就會在中途碰到」的，
  // 從放行那一秒起每 0.02 秒看一格
  const gate = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, went: 0, places: new Set(), bad: [] }, at = new Map(), no = tr => String(tr.train), len = tr => P.formationLengthM(tr), F = (tr, r) => ({ tr, r, len: len(tr) });
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !tr.stops._prevNight) r.stops.forEach((s, k) => { const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const [name, l] of at) { const used = new Set(); for (const [A, ra, k] of l) for (const [B, rb, j] of l) {
      if (A === B || !k || !j || !ra.plan.pathIds[k] || !traLFCross(P, ra.plan.pathIds[k], rb.plan.pathIds[j - 1])) continue;
      const z = traLFPair(P, F(A, ra), F(B, rb), k).find(z => !z.near && z.s[0].p[0] === k && z.s[0].E > ra.schedule[k].depSec + 1), [a, b] = z?.s || []; if (!z || a.K - a.E < 20 || b.K - b.E < 20) continue;
      const x = a.E - .1, y = b.K - 1.24, into = (traLFClockAt(P, F(A, ra), a.p[0], a.p[1] - len(A) / 2) - x) / 1.3, out = traLFClockAt(P, F(B, rb), b.p1[0], b.p1[1] + len(B) / 2) / 1.3 - y / 1.3; if (!(out - into > .02) || used.has(B)) continue; used.add(B);
      const T = Math.ceil(x) + 601, va = T - x - 60, vb = T - y - 60, q = (tr, r, t, x, v) => [tr, { cut: false, t, x, v, hold: false, w: null, was: null, plan: r.plan, app: r.approach, cuts: r.cuts, ex: 0, ld: 0, ldk: -1, by: null, why: '', put: false }];
      alone([B, A], () => { // 開走的那班先排，另一班才看得到它走完這一秒的位置
        state.live = { map: new Map([[no(A), va / 60], [no(B), vb / 60]]), obs: new Map(), at: Date.now(), delayed: 2, srcAt: '' }; state.simSec = sec = T; updateBlockHolds();
        const now = new Map([q(A, ra, x + 60, x, va), q(B, rb, y + 60, y, vb)]); Object.assign(_traLF, { a: now, b: now, t0: T - 1, live: state.live, on: true, flat: false, hidden: [], hiddenA: [], hiddenB: [] }); traFollowStep();
        R.cases++; R.places.add(name);
        for (let m = 0; m < 100; m++) { state.simSec = sec = T + m / 50; state.live.at = Date.now(); updateBlockHolds(); if (crash([A, B].map(tr => [tr.train, trainPos(tr, sec), len(tr)])).size) { R.bad.push([name, A.train, B.train, m / 50]); break; } }
        R.went += _traLF.b.get(A)?.x > a.E + .5;
      });
    } }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, went: R.went, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 對向兩班照自己的時鐘正好在單線上壓在一起：A 已經開過中間那一站（實報為證），B 才剛開進來。開頁那一格 B 要退到單線外，A 留在自己的位置
  const meet = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, places: new Set(), bad: [] }, used = new Set(), at = new Map(), no = tr => String(tr.train), len = tr => P.formationLengthM(tr), F = (tr, r) => ({ tr, r, len: len(tr) });
    for (const tr of trains) { const r = P.record(tr); if (r && !r.stopIndexes && !tr.stops._prevNight) r.stops.forEach((s, k) => { const l = at.get(s.name); if (l) l.push([tr, r, k]); else at.set(s.name, [[tr, r, k]]); }); }
    for (const [name, l] of at) { let n = 0; for (const [A, ra, k] of l) for (const [B, rb, j] of l) {
      if (n >= 2 || A === B || used.has(A) || used.has(B) || !k || !rb.plan.pathIds[j] || !traLFCross(P, ra.plan.pathIds[k - 1], rb.plan.pathIds[j])) continue;
      const z = traLFPair(P, F(A, ra), F(B, rb), k - 1).find(z => !z.near && z.s[0].p1[0] === k - 1 && z.s[1].p[0] === j), [a, b] = z?.s || []; if (!z || b.E < rb.schedule[j].arrSec) continue;
      const y = b.E + 60, w = P.sample(B, y, TRA_LF_NOWRAP); if (!w?.physical || w.segmentIndex !== j || y > b.K) continue;
      const x = traLFClockAt(P, F(A, ra), a.p1[0], a.p1[1] - (w.chainageM - w.route.offsets[j - rb.routeFrom] - b.p[1]) + 5), i = ra.schedule.findLastIndex(c => c.arrSec <= x); if (!(x < a.K - 5) || !(i > 0) || !(ra.schedule[i].arrSec > a.E + 120)) continue;
      const T = Math.ceil(Math.max(x, y)) + 600, va = T - x, vb = T - y;
      alone([B, A], () => {
        state.live = { map: new Map([[no(A), va / 60], [no(B), vb / 60]]), obs: new Map([[A, i, va], [B, j, vb]].map(([tr, k, v]) => [no(tr), { sta: '', status: 2, delay: v / 60, stopIndex: k, day: tr._rday, increments: 0 }])), at: Date.now(), delayed: 2, srcAt: '' };
        state.simSec = sec = T; _traLF.t0 = null; _traLF.seen.clear(); updateBlockHolds(); traFollowStep();
        const p = _traLF.a.get(A), q = _traLF.a.get(B); n++; R.cases++; R.places.add(name); used.add(A); used.add(B);
        if (!p || !q || p.x < ra.schedule[i].arrSec - 1 || q.x < rb.schedule[j].arrSec - 1 || p.x > a.E && p.x < a.K && q.x > b.E && q.x < b.K) R.bad.push([name, A.train, B.train, p && Math.round(p.t - p.x), q && Math.round(q.t - q.x)]);
      });
    } }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 4) } };
  };
  // 終點那一股，前一班再一分鐘就到，下一班已經可以站上去等開車；兩班都還沒有官方回報（前一班照時鐘早就過了好幾站）。剛開頁那一格，前一班要在自己的位置，兩班不疊
  const last = () => {
    globalThis.TRA_LIVE_FOLLOW = true; const R = { cases: 0, wait: 0, places: new Set(), bad: [] }, used = new Set(), no = tr => String(tr.train), len = tr => P.formationLengthM(tr), ends = new Map();
    for (const tr of trains) { const r = P.record(tr); if (!r || r.stopIndexes || tr.stops._prevNight || r.stops.length < 6) continue; const n = r.stops.at(-1).name, l = ends.get(n); if (l) l.push([tr, r]); else ends.set(n, [[tr, r]]); }
    for (const B of trains) {
      const rb = P.record(B); if (!rb || rb.stopIndexes || B.stops._prevNight || used.has(B)) continue; const name = rb.stops[0].name, dep = rb.schedule[0].depSec, T = Math.ceil(dep) - 60; let n = 0;
      for (const [A, ra] of ends.get(name) || []) {
        if (n || A === B || used.has(A)) continue;
        const end = ra.schedule.at(-1).arrSec, x = end - 60; if (T - x < 0 || T - x > 1200 || x < ra.schedule.at(-2).depSec) continue;
        if (!crash([[A.train, P.sample(A, end, TRA_LF_NOWRAP), len(A)], [B.train, P.sample(B, dep, TRA_LF_NOWRAP), len(B)]]).size) continue;
        alone([B, A], () => {
          state.live = { map: new Map([[no(A), (T - x) / 60], [no(B), 0]]), obs: new Map(), at: Date.now(), delayed: 2, srcAt: '' }; state.simSec = sec = T; _traLF.t0 = null; _traLF.seen.clear(); updateBlockHolds(); traFollowStep();
          const p = _traLF.a.get(A), q = _traLF.a.get(B); n++; R.cases++; R.places.add(name); used.add(A); used.add(B);
          const both = p && q && crash([A, B].map(tr => [tr.train, trainPos(tr, sec), len(tr)])).size; R.wait += !q; // 換到別股就一起畫
          if (!p || p.t - p.x > 1 || both) R.bad.push([name, A.train, B.train, p ? Math.round(p.t - p.x) : '不見', both ? '疊在一起' : '']);
        });
      }
    }
    state.live = null; _traLF.t0 = null; _traLF.seen.clear(); return { cases: R.cases, wait: R.wait, places: R.places.size, bad: { n: R.bad.length, eg: R.bad.slice(0, 6) } };
  };
  if (globalThis.__only) return { [__only]: ({ chase, home, turn, arrive, grab, doubt, lure, leap, taken, late, gate, meet, last })[__only]() };
  return { trains: trains.length, on: walk('on', SPAN), off: walk('off', SPAN), slow: walk('on', 600, .7), sparse: walk('on', 297, 3), plan: walk('plan', SPAN), quick: walk('plan', SPAN * 2, 6, true), wait: planWait(), nudge: nudge(), arrive: arrive(), grab: grab(), turn: turn(), chase: chase(), home: home(), doubt: doubt(), lure: lure(), leap: leap(), taken: taken(), scissor: scissor(), late: late(), gate: gate(), meet: meet(), last: last() };
}, { FROM, SPAN, mutate: process.env.MUTATE || '' });
await browser.close(); await new Promise(r => server.close(r));

const results = [], check = (n, pass, d) => { results.push(pass); console.log(`${pass ? 'PASS ' : 'FAIL '} ${n} — ${d}`); };
if (process.env.ONLY) { console.log(JSON.stringify(out)); process.exit(0); }
const { on, off, slow, sparse, plan, quick, wait, nudge, arrive, grab, turn, chase, home, doubt, lure, leap, taken, scissor, late, gate, meet, last } = out, eg = x => x.n ? `${x.n} 筆，例：${JSON.stringify(x.eg)}` : '';
check('P0 前提：推滿整段、真的有車、排位真的作用過', on.steps === SPAN + 1 && on.samples > SPAN * 40 && on.lagged >= 10,
  `${on.steps} 秒、${on.samples} 個取樣、落後過 ${on.lagged} 班、最多落後 ${on.max.toFixed(0)} 秒、晚一點才登場的始發車 ${on.hidden} 班`);
check('F1 任兩班車身不共用同一段軌道', !on.hits, on.hits ? `${on.hits} 車對秒（${on.pairs} 對），例：${JSON.stringify(on.eg)}` : '0 車對秒');
check('F2 每次落後變多都查得到原因', !on.causeBad.n, eg(on.causeBad) || '都有依據');
check('F3 追回不超過車種極速', !on.speedBad.n, eg(on.speedBad) || '沒有超過');
check('F4 沒有新的誤點時不倒退', !on.backBad.n, eg(on.backBad) || '沒有倒退');
check('F5 正對照：關掉之後量得到互穿', off.hits > 100, `關掉 ${off.hits} 車對秒（${off.pairs} 對）`);
check('F6 總開關關掉時不作用', !off.max && !off.min, `關掉 ${off.max}/${off.min}`);
check('F7 畫出來過的車不會中途不見', !on.lost.n, eg(on.lost) || '沒有');
const same = new Map(on.tail), differ = sparse.tail.filter(([no, lag]) => !(Math.abs(lag - same.get(no)) < .01));
check('F8 畫格慢到 0.7 秒一格：兩個整秒之間也不疊，沒人擋的車不會憑空落後；3 秒一格跟每秒一格走到同一個地方', slow.samples > 10000 && !slow.hits && !slow.causeBad.n && !slow.speedBad.n
  && sparse.tail.length > 100 && sparse.tail.length === on.tail.length && !differ.length,
  `${slow.steps} 格、${slow.samples} 個取樣、互穿 ${slow.hits}、查不到原因的落後 ${eg(slow.causeBad) || 0}、超速 ${eg(slow.speedBad) || 0}；3 秒一格 ${sparse.tail.length} 班有 ${differ.length} 班不同${differ.length ? '，例：' + JSON.stringify(differ.slice(0, 4)) : ''}`);
check('F9 沒有即時資料時照班表走也不疊、等候查得到原因，快轉也一樣', plan.samples > SPAN * 40 && quick.samples > SPAN * 14 && !plan.hits && !quick.hits && !plan.causeBad.n && !plan.lost.n
  && wait.lagged > 0 && wait.samples > 600 * 10 && !wait.hits && !wait.causeBad.n && !wait.lost.n,
  `逐秒 ${plan.samples} 個取樣、落後過 ${plan.lagged} 班、最多 ${plan.max.toFixed(0)} 秒、互穿 ${plan.hits}、查不到原因 ${eg(plan.causeBad) || 0}；快轉 ${quick.samples} 個取樣、互穿 ${quick.hits}；${wait.at == null ? '整天找不到有車互等的時候' : `${new Date(wait.at * 1000).toISOString().slice(11, 16)} 有車互等的十分鐘 ${wait.samples} 個取樣、落後過 ${wait.lagged} 班、最多 ${wait.max.toFixed(0)} 秒、互穿 ${wait.hits}、查不到原因 ${eg(wait.causeBad) || 0}、不見 ${eg(wait.lost) || 0}`}`);
check('F10 新的誤點進來的那一步，選股看到的是換完的位置', on.picks > 100 && !on.pickBad.n, `${on.picks} 次比對，${eg(on.pickBad) || '都一致'}`);
check('F11 乘客定位只差不到一秒時，車不會當場跳位', nudge.moving > 30 && !nudge.back.n, `行駛中 ${nudge.moving} 班，${eg(nudge.back) || '都留在原地'}`);
check('F12 剪式渡線上對向兩班同時到，一班先過、另一班在外面等', scissor.cases > 0 && scissor.wait > 0 && !scissor.hit.n && !scissor.apart.n, `${scissor.places} 個站 ${scissor.cases} 組，等過 ${scissor.wait} 組，${eg(scissor.hit) || '都沒有擦到'}${scissor.apart.n ? '；圖上碰不到卻排了先後 ' + eg(scissor.apart) : ''}`);
check('F13 有車挪走的那一秒，還沒滿一秒的畫面也不疊', turn.turns > 0 && !turn.mid.n && !turn.hits && chase.cases > 5 && !chase.bad.n, `${turn.sets} 組誤點、${turn.turns} 秒有車換位，中間各量三格，${eg(turn.mid) || '0 格疊'}；整秒 ${turn.hits} 車對秒；後車緊跟在要挪走的車後面 ${chase.cases} 組，${eg(chase.bad) || '都沒開進去'}`);
check('F14 剛開頁那一格，選股看到的是照實報擺上去的位置', arrive.cars > 10 && !arrive.bad.n, `${arrive.cars} 班照實報往前擺，${eg(arrive.bad) || '都一致'}`);
check('F15 選股換到有車停著的那一股：換的那班不動，停著的不被推走', grab.cases > 2 && !grab.bad.n, `${grab.places} 個站 ${grab.cases} 組，${eg(grab.bad) || '都留在原位'}`);
check('F16 第一包資料才說還沒發車的始發車站回月台，不疊在停著的那班上，也不停在站外', home.cases > 10 && home.wait > 0 && home.wait < home.cases / 2 && !home.bad.n, `${home.places} 個站 ${home.cases} 組，只有一股先不登場 ${home.wait} 組，${eg(home.bad) || '都站好'}`);
check('F17 官方說已到、可是跑不到的那一筆不當證據：等對向車的不會硬往前', doubt.cases > 5 && !doubt.bad.n, `${doubt.cases} 組，${eg(doubt.bad) || '都等到對向車出來'}`);
check('F18 停著等對向車的那班被換到對向車要通過的那一股：當場不換，不開出去、也不把對向車推回去', lure.cases > 5 && !lure.bad.n, `${lure.places} 個站 ${lure.cases} 組，${eg(lure.bad) || '都留在原位'}`);
check('F19 誤點變少、一步往前補一分多鐘的車，對向車還在單線裡就在外面等，不頭對頭', leap.cases > 5 && leap.over > 2 && leap.cases - leap.over > 2 && !leap.bad.n, `${leap.places} 個站 ${leap.cases} 組（${leap.over} 組跨過一站），${eg(leap.bad) || '都等到對向車出來'}`);
check('F20 過站之後才收到那一站又誤點、站上那一股已經停著對向車：照自己的時鐘走，不拉回去搶', taken.cases > 5 && !taken.bad.n, `${taken.places} 個站 ${taken.cases} 組，${eg(taken.bad) || '都沒有多等'}`);
check('F21 官方把剛開走的車往回撥、資料不是剛好整秒到：車身還在站內就照樣重選那一站，讓出對向車要進的那一股', late.cases > 5 && !late.bad.n, `${late.places} 個站 ${late.cases} 組，${eg(late.bad) || '跟整秒到時選的一樣'}`);
check('F22 一班出岔口、對向另一班接著進去的那一秒，中間的畫面也不疊', !gate.bad.n && gate.went === gate.cases, gate.cases ? `${gate.places} 個站 ${gate.cases} 組，兩秒內 ${gate.went} 組開了進去，${eg(gate.bad) || '都等車尾出去才進'}` : '今天的班表沒有這種組合，這項沒有驗到');
check('F23 剛開頁時對向兩班正好壓在單線上：剛開進來的退到外面等，另一班留在自己的位置', meet.cases > 3 && !meet.bad.n, `${meet.places} 個站 ${meet.cases} 組，${eg(meet.bad) || '都沒有被丟到實報以前的地方'}`);
check('F24 剛開頁時前一班快到終點、下一班要從同一股開走：前一班在自己的位置，下一班等它到了再登場', last.cases > 5 && last.wait > 0 && !last.bad.n, `${last.places} 個站 ${last.cases} 組，下一班先不登場 ${last.wait} 組，${eg(last.bad) || '都沒有擠掉前一班'}`);
const bad = results.filter(x => !x).length;
console.log(`\n合計 ${results.length - bad} PASS / ${bad} FAIL`);
process.exit(bad ? 1 : 0);
