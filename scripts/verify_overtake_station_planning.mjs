import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let PORT = Number(process.env.PORT || 0);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer((req, res) => {
  const rel = decodeURIComponent((req.url || '/').split('?')[0]);
  const file = join(ROOT, normalize(rel === '/' ? '/index.html' : rel));
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }); res.end(readFileSync(file));
});
await new Promise(resolve => server.listen(PORT, '127.0.0.1', resolve));
PORT = server.address().port; // 預設 0＝系統挑空埠（原本 5497，別人同時手動跑就撞埠假紅）

// 釘死的日期會隨台鐵 14 天班表窗滾出去（原寫死 09-15，而 6563 只在 09-15 開；09-18 重抓後整支結構性紅）。
// 改用台北今天（OVERTAKE_DATE 可覆寫）；指名的那對車不在窗內時，改從產品自己排出的待避裡挑同方向替身，
// 挑到誰一律印出來。順向待避不是天天都有（09-18、09-21 產品整天只排出反向），所以從起始日往後逐日找
// 第一個「兩個方向都有案例」的日子來驗；班表窗 14 天內都找不到才 FAIL。指定 OVERTAKE_DATE 則只驗那天。
const DAY = process.env.OVERTAKE_DATE || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
// 停車期間對象沒有來的筆數上限：2026-12-22～2027-01-04 逐日量到 0～2 筆（246 在武塔、422 在吉安），只准往下。
const EMPTY_MAX = 2;
const SCAN = process.env.OVERTAKE_DATE ? 1 : 14;
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const failures = [];
const ok = (engine, name, pass, detail = '') => {
  console.log(`${pass ? 'PASS' : 'FAIL'} ${engine} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!pass) failures.push(`${engine} ${name}`);
};

for (const [engine, launcher] of [['Chromium', chromium], ['WebKit', webkit]]) {
  const browser = await launcher.launch(), errors = [];
  let context, report, usedDay;
  for (let i = 0; i < SCAN; i++) {
  usedDay = addDays(DAY, i);
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-TW' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*tra-live*', r => r.abort());
  await page.addInitScript(day => {
    localStorage.setItem('trainmap-howto-seen', '1');
    const NativeDate = Date, fixed = new NativeDate(`${day}T07:43:00+08:00`).getTime();
    window.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [fixed])); } static now() { return fixed; } };
  }, usedDay);
  await page.goto(`http://127.0.0.1:${PORT}/?g=tra&t=07:43`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && state.trains?.length > 300, null, { timeout: 120_000 });
  await page.waitForFunction(() => !!window.railIslandPhysical, null, { timeout: 120_000 });
  report = await page.evaluate(() => {
    const train = no => state.trains.find(t => String(t.train) === no);
    // 指名那對在窗內就用它；否則挑同方向、有預排待避且超越車在場的第一組（依車次排序，結果可重現）
    const pick = (leaderNo, followerNo, station, dir) => {
      const leader = train(leaderNo), wait = leader?.stops.find(s => s.name === station && s._plannedDwell);
      if (leader && train(followerNo) && wait) return { leaderNo, followerNo, station, substitute: false };
      const cands = [];
      for (const t of state.trains) for (const s of t.stops)
        if (s._plannedDwell && !s._meetStop && s._overtakeBy && Math.sign(s.dB - s.dA) === dir && train(String(s._overtakeBy)))
          cands.push({ leaderNo: String(t.train), followerNo: String(s._overtakeBy), station: s.name, substitute: true });
      cands.sort((a, b) => a.leaderNo.localeCompare(b.leaderNo, 'en', { numeric: true }) || a.station.localeCompare(b.station));
      return cands[0] || null;
    };
    const inspect = (leaderNo, followerNo, station, dir) => {
      const chosen = pick(leaderNo, followerNo, station, dir);
      if (!chosen) {
        const planned = { '1': 0, '-1': 0, '0': 0 }, byOk = { '1': 0, '-1': 0, '0': 0 };
        for (const t of state.trains) for (const s of t.stops) if (s._plannedDwell) {
          const d = String(Math.sign(s.dB - s.dA) || 0); planned[d]++; if (s._overtakeBy && train(String(s._overtakeBy))) byOk[d]++;
        }
        return { missing: true, planned, withOvertaker: byOk, trains: state.trains.length, sched: state.data?._schedDay };
      }
      ({ leaderNo, followerNo, station } = chosen);
      const leader = train(leaderNo), follower = train(followerNo), wait = leader?.stops.find(s => s.name === station && s._plannedDwell);
      if (!leader || !follower || !wait) return { missing: true };
      const followerAt = follower.stops.find(s => s.name === station), mid = (wait.arrSec + wait.depSec) / 2;
      const samples = [wait.arrSec + 1, mid, wait.depSec - 1].map(t => trainPosAt(leader, t));
      const same = samples.every((p, i) => i === 0 || Math.hypot(p.lat - samples[0].lat, p.lon - samples[0].lon) < 1e-12);
      const flips = []; let prior = null;
      for (let t = Math.floor(wait.arrSec - 180); t <= Math.ceil(wait.depSec + 180); t++) {
        const a = trainSeg(leader, t), b = trainSeg(follower, t);
        if (!a?.ln || a.ln !== b?.ln || a.dir !== b.dir) { prior = null; continue; }
        const sign = Math.sign((a.d - b.d) * a.dir);
        if (sign && prior && sign !== prior.sign) flips.push({ t, dwell: a.dwell, stationDelta: Math.abs(a.d - wait.dA) });
        if (sign) prior = { sign };
      }
      let maxKmh = 0, backwards = 0, prev = null;
      for (let t = Math.floor(leader.stops[0].arrSec); t <= Math.ceil(leader.stops.at(-1).depSec); t++) {
        const p = trainPosAt(leader, t); if (!p) { prev = null; continue; }
        if (prev) {
          const km = haversineKm(prev.p, p), kmh = km * 3600; maxKmh = Math.max(maxKmh, kmh);
          const ga = trainSeg(leader, prev.t), gb = trainSeg(leader, t);
          if (ga?.ln && ga.ln === gb?.ln && ga.dir === gb.dir && (gb.d - ga.d) * ga.dir < -1e-6) backwards++;
        }
        prev = { p, t };
      }
      return { missing: false, pair: `${leaderNo}／${followerNo}`, substitute: chosen.substitute, station: wait.name, stopFlag: wait.stop, by: wait._overtakeBy,
        dwellSec: wait.depSec - wait.arrSec, clearance: wait.depSec - followerAt.depSec,
        brakingLead: followerAt.arrSec - wait.arrSec, required: OVERTAKE_CLEAR_SEC + resolvePerf(leader).v / resolvePerf(leader).b,
        same, physical: samples.every(p => p?.physical), binding: railIslandPhysical.record(leader)?.bindingBasis,
        flips, maxKmh, cap: speedCapOf(leader), backwards, direction: Math.sign(wait.dB - wait.dA), expectedDirection: dir };
    };
    // 抽樣的兩對之外，當天每一筆預排待避都要「後車通過後 30 秒放行」。待避是照後車當下的通過時刻排的，
    // 後車事後被重建剖面（同一輪先套了它自己的待避）就會過期：2026-09-30 的 145 在百福等 6059 163 秒，
    // 6059 那時還在宜蘭線上（-226.6s）；10/9 的 6016 在漢本多等 972 秒（+1002s）。只驗抽到的那一對會漏掉其餘的。
    // 「待避期間停在實體股道同一座標」同樣每一筆都驗：抽樣只挑車次最小的一對，10/3 的 6669（環島專車，沒有一班既有計畫
    // 跑完整條路線、整班綁不到實體股道）在北埔待避 273 只有抽到它的那天才會紅。
    // 單線會車停車（planPassStationMeets，issue #65）等的是對向車：放行條件是對向車在停等期間進站，不是「後車通過後 30 秒」。
    // 對向車當天沒開（_meetStop 有、_overtakeBy 沒有）就沒有車可對，只驗下面的停在同一座標。
    // 兩班互等（各自排了會車停車）時，先到的那班在本車到站前就進站、本車到站時還停在站內：一樣是在站內交會，不算過期。
    // 2026-11-20 的 417 與專車 6048 在富源：6048 12:13:35 到、等 417 12:14:13 進站後 12:14:43 開，417 停到 12:15:35。
    // 「不准比對向車進站早開」不變；對向車在本車到站前就通過（沒停在站內）照樣紅。
    // 同一站又要讓同向後車（同向待避疊在會車停車上，_overtakeRef.meet 記著會車停車原本的開車時刻與對向車）：兩件都驗，
    // 放行＝max(後車通過＋30 秒, 會車停車原本的開車時刻)。
    // 2026-12-22：排完待避與會車之後，planConflictFreeRuns 會再替衝突的跑段另找通過時刻，也會自己安排停車（沒有 _overtakeRef）：
    //   ・既有待避的後車可能被移早，放行因此比 30 秒晚一點（至多一分鐘），不准早；
    //   ・它安排的停車，對象可以是同向車：等後車越過（停到能準點為止，只驗不早放），或前車剛開、拉開間隔。
    //   ・停車期間對象沒有來（對向車沒進站、後車沒越過）就是白停，另外計數，見 EMPTY_MAX。
    const stale = [], unbound = [], checked = [], meetLate = [], empty = [], total = { n: 0, meet: 0, meetOtherDay: 0, meetOvertake: 0 };
    const sameWay = (t, s, by) => {
      const i = t.stops.indexOf(s), f = state.trains.find(x => String(x.train) === String(by) && x.stops.some(y => y.name === s.name));
      const k = f ? f.stops.findIndex(y => y.name === s.name) : -1, nx = t.stops[i + 1]?.name, pv = t.stops[i - 1]?.name;
      return k >= 0 && (!!nx && f.stops[k + 1]?.name === nx || !!pv && f.stops[k - 1]?.name === pv);
    };
    const at = (no, name) => state.trains.find(f => String(f.train) === String(no) && f.stops.some(x => x.name === name))?.stops.find(x => x.name === name);
    for (const t of state.trains) for (const s of t.stops) if (s._plannedDwell) {
      const ref = s._overtakeRef;
      if (s._meetStop && !ref && s._overtakeBy && sameWay(t, s, s._overtakeBy)) {
        total.n++;
        const y = at(s._overtakeBy, s.name), what = `${t.train}@${s.name}等同向${s._overtakeBy}:${(y.depSec - s.arrSec).toFixed(1)}s／停 ${(s.depSec - s.arrSec).toFixed(1)}s`;
        const ahead = y.arrSec < s.arrSec && y.depSec <= s.arrSec + OVERTAKE_CLEAR_SEC * 2;
        if (!ahead && y.depSec > s.depSec) empty.push(what);
        else if (!ahead && s.depSec < y.depSec + OVERTAKE_CLEAR_SEC - .01) stale.push(what);
      } else if (s._meetStop) {
        const by = ref ? ref.meet?.by : s._overtakeBy;
        total.meet++; if (!by) total.meetOtherDay++; if (ref) total.meetOvertake++;
        const y = by ? at(by, s.name) : null, a = y?.arrSec ?? NaN;
        if (by && !(a <= s.depSec + .5 && (a >= s.arrSec || y.depSec >= s.arrSec)))
          (ref ? meetLate : empty).push(`${t.train}@${s.name}等${by}:對向車 ${Number.isFinite(a) ? (a - s.arrSec).toFixed(1) + 's' : '找不到'}／停 ${(s.depSec - s.arrSec).toFixed(1)}s`);
      }
      if (!s._meetStop || ref) {
        total.n++;
        const fd = at(s._overtakeBy, s.name)?.depSec ?? NaN, want = Math.max(fd + OVERTAKE_CLEAR_SEC, ref?.meet ? ref.meet.dep : -Infinity);
        if (!(s.depSec - want > -.01 && s.depSec - want <= 60)) stale.push(`${t.train}@${s.name}等${s._overtakeBy}:${Number.isFinite(fd) ? (s.depSec - fd).toFixed(1) : '找不到後車'}s`);
      }
      const ps = [s.arrSec + 1, (s.arrSec + s.depSec) / 2, s.depSec - 1].map(x => trainPosAt(t, x));
      const fixed = ps.every(p => p && Math.hypot(p.lat - ps[0].lat, p.lon - ps[0].lon) < 1e-12), phys = ps.every(p => p?.physical);
      const tag = `${t.train}@${s.name}等${s._meetStop || s._overtakeBy}`;
      checked.push(`${tag}(${railIslandPhysical.record(t)?.bindingBasis})`);
      if (!fixed || !phys) unbound.push(`${tag}:固定=${fixed}／實體股道=${phys}／${railIslandPhysical.record(t)?.bindingBasis}`);
    }
    return { build: BUILD, day: state.data?._schedDay, planned: state._meetStats?.planned, stale, unbound, checked, empty, plannedTotal: total.n,
      meetLate, meetTotal: total.meet, meetOtherDay: total.meetOtherDay, meetOvertake: total.meetOvertake,
      forward: inspect('6563', '207', '崇德', 1), reverse: inspect('114', '228', '五堵', -1) };
  });
  if ((!report.forward.missing && !report.reverse.missing) || i === SCAN - 1) break;
  console.log(`  ${engine} ${usedDay} 缺${report.forward.missing ? '順向' : ''}${report.reverse.missing ? '反向' : ''}案例，往後一天`);
  await context.close();
  }
  console.log(`${engine} 驗收日 ${usedDay}（排程日 ${report.day}）`);
  for (const [dirName, row] of [['順向', report.forward], ['反向', report.reverse]]) {
    const name = `${dirName} ${row.pair || '(無)'}${row.substitute ? '(替身)' : ''}`;
    ok(engine, `${dirName} 有預排待避`, !row.missing, JSON.stringify(row));
    if (row.missing) continue;
    ok(engine, `${name} 回找的站留足煞車時間`, row.brakingLead >= row.required, `${row.brakingLead.toFixed(1)}s ≥ ${row.required.toFixed(1)}s`);
    ok(engine, `${name} 後車清站 30 秒才放行`, Math.abs(row.clearance - 30) < .01, `${row.clearance.toFixed(3)}s`);
    ok(engine, `${name} 待避期間停在同一座標`, row.same && row.physical, `固定=${row.same}／實體股道=${row.physical}／${row.binding}`);
    ok(engine, `${name} 前後次序只在站內交換`, row.flips.length === 1 && row.flips[0].dwell && row.flips[0].stationDelta < .001, JSON.stringify(row.flips));
    // 實體股道弧長與 2D 跑段里程有約 3–4% 的來源差（6563 東澳段基線即為 124.1 vs 120），
    // 這裡抓待避造成的倒退／異常衝刺，容許既有幾何差 5%；使用者看到的速度表另有 speedCapOf 硬夾限。
    ok(engine, `${name} 不倒退且無異常加速`, row.backwards === 0 && row.maxKmh <= row.cap * 1.05,
      `實體股道最大 ${row.maxKmh.toFixed(1)}／模型上限 ${row.cap} km/h，倒退 ${row.backwards}`);
    ok(engine, `${name} 覆蓋正確行車方向`, row.direction === row.expectedDirection, `${row.direction}`);
  }
  ok(engine, `當天每一筆預排待避都不早於後車通過後 30 秒放行（${report.plannedTotal} 筆）`, report.plannedTotal > 0 && report.stale.length === 0,
    report.stale.slice(0, 6).join('、'));
  ok(engine, `當天每一筆單線會車停車都在對向車進站後才開（${report.meetTotal} 筆，其中 ${report.meetOtherDay} 筆對向車當天沒開、${report.meetOvertake} 筆接著讓同向後車）`, report.meetLate.length === 0,
    report.meetLate.slice(0, 6).join('、'));
  ok(engine, `停車期間對象沒有來的不超過 ${EMPTY_MAX} 筆`, report.empty.length <= EMPTY_MAX, `${report.empty.length} 筆 ${report.empty.slice(0, 6).join('、')}`);
  ok(engine, `當天每一筆預排待避都停在實體股道同一座標（${report.checked.length} 筆）`, report.checked.length > 0 && report.unbound.length === 0,
    report.unbound.length ? report.unbound.slice(0, 6).join('、') : report.checked.join('、'));
  ok(engine, '頁面無 runtime 錯誤', errors.length === 0, errors.slice(0, 3).join(' | '));
  await context.close(); await browser.close();
}

server.close();
if (failures.length) { console.error(`\n${failures.length} 項失敗：${failures.join('、')}`); process.exit(1); }
console.log('\n預排待避：雙方向、煞車提前量、站內停等、實體股道與速度連續性全部通過');
