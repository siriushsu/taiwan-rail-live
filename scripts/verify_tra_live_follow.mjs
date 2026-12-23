// 台鐵站間跟車與對向讓行的驗收（index.html「同股同向跟車與對向讓行」那一段）。
//
// 規則：兩班車在站與站之間會疊到時，後到的那班畫慢一點、必要時先過的那班畫快一點。只改畫在哪，不改時刻。
//   F1 畫面最多落後自己的時鐘 60 秒、最多提前 30 秒。
//   F2 正式停靠（含運轉停車）期間一律回到自己的時鐘，所以到站與離站時刻不變。
//   F3 追回或提前時，畫面車速不超過車種極速。
//   F4 沒有新的誤點進來時，車不會倒退（前車因更新往回校正的那一刻，後面的車會跟著退，不算）。
//   F5 站間同向互穿真的變少（跟關掉跟車的同一段時間比）。
//   F6 總開關、對向開關、沒有即時資料三種情況都不作用。
//
// 做法：今天的班表、固定種子的假誤點（每五分鐘換三分之一的車），從 17:20 起連續推 30 分鐘、每秒一步，開與關各走一遍。
// 車身重疊用邊的佔用區間自己算，不借用跟車程式的函式。推定留站在本檔關掉（由 verify_physical_no_overlap 的重播專責）。
//
// 突變：MUTATE=stops 讓車在停靠時也落後 5 秒、MUTATE=cap 不管極速猛追、MUTATE=off 不作用；各自應該紅。正常驗收勿帶。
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
const out = await page.evaluate(({ FROM, SPAN, mutate }) => {
  globalThis.TRA_INFER = '';
  let sec = FROM; nowSecOfDay = () => sec; state.clockAtNow = false; state.playing = false;
  const P = railIslandPhysical, trains = state.trains.filter(t => t.sys === 'tra_sched' && !t.loop && t.stops?.length > 2);
  // 固定種子：同一份名冊每次跑都是同一組誤點
  let seed = 20261223; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const plan = Array.from({ length: SPAN / 300 + 1 }, (_, k) => new Map(trains.map(t => [String(t.train), [rnd(), Math.floor(rnd() ** 2 * 12)]])));
  const delays = k => { const m = new Map(plan[0].entries().map(([n, [, d]]) => [n, d])); for (let i = 1; i <= k; i++) for (const [n, [r, d]] of plan[i]) if (r < 1 / 3) m.set(n, d); return m; };
  if (mutate === 'stops') { const f = traFollowSec; traFollowSec = (tr, t) => f(tr, t) || 5; }
  if (mutate === 'cap') { const f = traLFPace; traLFPace = (Q, F) => { const run = f(Q, F); if (!run.wild) { run.wild = true; for (let i = 0; i < run.left.length; i++) run.left[i] /= 3; } return run; }; }
  if (mutate === 'off') globalThis.TRA_LIVE_FOLLOW = false;
  // 車身蓋到哪些邊、蓋哪一截（0～1）
  const body = (p, len) => {
    const d = p.route.path.d, s0 = p.chainageM - len / 2, s1 = p.chainageM + len / 2, m = [];
    for (let i = 0; i < p.route.edges.length; i++) if (d[i + 1] > s0 && d[i] < s1) {
      const e = p.route.edges[i], w = d[i + 1] - d[i] || 1, at = s => e.a + (e.b - e.a) * Math.max(0, Math.min(1, (s - d[i]) / w)), a = at(s0), b = at(s1);
      m.push([e.edgeId, Math.min(a, b), Math.max(a, b), w / (Math.abs(e.b - e.a) || 1), e.b > e.a]);
    }
    return m;
  };
  const walk = (mode, span) => {
    globalThis.TRA_LIVE_FOLLOW = mode !== 'off' && mutate !== 'off'; globalThis.TRA_LIVE_MEET = mode !== 'follow';
    const R = { steps: 0, samples: 0, lagged: new Set(), led: new Set(), min: 0, max: 0, stops: 0, stopBad: [], speedBad: [], backBad: [], same: 0, pairs: new Set() };
    let was = new Map(), key = -1, map = null;
    state.live = null; traFollowStep();
    for (let i = 0; i <= span; i++) {
      sec = FROM + i; state.simSec = sec;
      const k = Math.floor(i / 300), fresh = k !== key;
      if (fresh) { key = k; map = delays(k); state.live = mode === 'dead' ? null : { map, at: Date.now(), delayed: map.size, srcAt: '' }; }
      if (state.live) state.live.at = Date.now();
      updateBlockHolds();
      const now = new Map(), on = [];
      for (const tr of trains) {
        const v = liveDelaySec(tr), own = traOriginWaitT(tr, sec - v, v), p = trainPos(tr, sec), r = p?.physical && P.record(tr);
        if (!r) continue;
        const t = schedWrapT(tr.stops, own, r.maxHold), lag = traFollowSec(tr, own), id = tr.train + (tr.stops._prevNight ? '*' : '');
        R.samples++; R.min = Math.min(R.min, lag); R.max = Math.max(R.max, lag);
        if (lag > 1) R.lagged.add(id); if (lag < -1) R.led.add(id);
        const st = r.schedule.findIndex(s => t >= s.arrSec && t <= s.depSec);
        if (st >= 0 && (r.stops[st].stop !== false || r.stops[st]._plannedDwell)) { R.stops++; const q = trainPosAt(tr, own); if (lag || q && haversineKm(p, q) > 1e-4) R.stopBad.push([id, r.stops[st].name, +lag.toFixed(1)]); }
        const a = was.get(tr);
        if (!fresh && a && a.v === v && a.route === p.route) {
          const kmh = Math.abs(p.chainageM - a.m) * 3.6, self = trainPosAt(tr, own), before = trainPosAt(tr, own - 1), nat = self && before && self.route === before.route ? Math.abs(self.chainageM - before.chainageM) * 3.6 : 0;
          if (lag !== a.lag && kmh > Math.max(speedCapOf(tr) + 2, nat + 1)) R.speedBad.push([id, Math.round(kmh), Math.round(speedCapOf(tr))]);
          if (t - lag < a.x - .02) R.backBad.push([id, +(t - lag - a.x).toFixed(2)]);
        }
        now.set(tr, { v, lag, x: t - lag, m: p.chainageM, route: p.route });
        if (!p.dwell && i % 2 === 0) on.push([id, body(p, P.formationLengthM(tr)), p]);
      }
      const at = new Map();
      for (const [id, b, p] of on) for (const e of b) { const c = at.get(e[0]); if (c) c.push([id, e]); else at.set(e[0], [[id, e]]); }
      const hit = new Set();
      for (const c of at.values()) if (c.length > 1) for (let x = 0; x < c.length; x++) for (let y = x + 1; y < c.length; y++) {
        const [a, e] = c[x], [b, f] = c[y];
        if (a !== b && e[4] === f[4] && (Math.min(e[2], f[2]) - Math.max(e[1], f[1])) * e[3] > .01) hit.add(a + '×' + b);
      }
      R.same += hit.size * 2; for (const h of hit) R.pairs.add(h);
      was = now; R.steps++;
    }
    const cut = a => ({ n: a.length, eg: a.slice(0, 3) });
    return { ...R, lagged: R.lagged.size, led: R.led.size, pairs: R.pairs.size, stopBad: cut(R.stopBad), speedBad: cut(R.speedBad), backBad: cut(R.backBad) };
  };
  return { trains: trains.length, on: walk('on', SPAN), off: walk('off', SPAN), follow: walk('follow', 300), dead: walk('dead', 60) };
}, { FROM, SPAN, mutate: process.env.MUTATE || '' });
await browser.close(); await new Promise(r => server.close(r));

const results = [], check = (n, pass, d) => { results.push(pass); console.log(`${pass ? 'PASS ' : 'FAIL '} ${n} — ${d}`); };
const { on, off, follow, dead } = out, eg = x => x.n ? `${x.n} 筆，例：${JSON.stringify(x.eg)}` : '';
check('P0 前提：推滿整段、真的有車、跟車真的作用過', on.steps === SPAN + 1 && on.samples > SPAN * 40 && on.lagged >= 10,
  `${on.steps} 秒、${on.samples} 個取樣、落後過 ${on.lagged} 班、提前過 ${on.led} 班`);
check('F1 最多落後 60 秒、最多提前 30 秒', on.max <= 60.01 && on.min >= -30.01, `最多落後 ${on.max.toFixed(1)}、提前 ${(-on.min).toFixed(1)} 秒`);
check('F2 正式停靠期間都在自己的時鐘上，到站與離站時刻不變', on.stops > 1000 && !on.stopBad.n, eg(on.stopBad) || `${on.stops} 個停靠取樣都沒有偏移`);
check('F3 追回與提前不超過車種極速', !on.speedBad.n, eg(on.speedBad) || '沒有超過');
check('F4 沒有新的誤點時不倒退', !on.backBad.n, eg(on.backBad) || '沒有倒退');
check('F5 站間同向互穿比關掉時少一半以上', off.same > 0 && on.same <= off.same / 2, `關 ${off.same} 車對秒（${off.pairs} 對）→ 開 ${on.same}（${on.pairs} 對）`);
check('F6 總開關、對向開關、沒有即時資料時不作用', !off.max && !off.min && follow.min === 0 && !dead.max && !dead.min,
  `總開關關掉 ${off.max}/${off.min}、只關對向時提前 ${-follow.min}、沒有即時資料 ${dead.max}/${dead.min}`);
const bad = results.filter(x => !x).length;
console.log(`\n合計 ${results.length - bad} PASS / ${bad} FAIL`);
process.exit(bad ? 1 : 0);
