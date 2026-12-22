// 台鐵 TrainLiveBoard 站點錨點驗收。
//
// 要守的不變量：
//   1. 同號重複列不再由「最後一筆」決定，陣列兩種排序都取較大誤點。
//   2. 第一次看到 StationID 不冒充新事件；後續確實換站且 status=2 才建錨點。
//   3. 誤點增減在收到的當下就等於「回報分鐘 × 60」，不論有沒有換站、是首見還是加減幾分。
//   4. 位置只用回報的分鐘數，不另加推估的秒差（通過站秒差、車種固定秒數都不加）。
//   5. 班表里程遞增／遞減兩方向各一班，同一條錨點邏輯都成立。
//   6. 模擬在站回報時，校回該站直到離站、換站或資料失效，解除後能接回乘客定位。
//
// 用法：node scripts/verify_tra_live_anchor.mjs
import { createRequire } from 'module';
import { createHash } from 'crypto';
import { createServer } from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.env.ROOT || path.join(HERE, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.geojson': 'application/geo+json', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
let port = Number(process.env.PORT);
let server = null;
if (!port) {
  server = createServer((q, s) => {
    const u = new URL(q.url, 'http://x');
    let fp = path.join(ROOT, decodeURIComponent(u.pathname));
    if (fs.existsSync(fp) && fs.statSync(fp).isDirectory()) fp = path.join(fp, 'index.html');
    if (u.pathname.startsWith('/api/') || !path.resolve(fp).startsWith(ROOT + path.sep) || !fs.existsSync(fp)) {
      s.statusCode = 404; return s.end();
    }
    s.setHeader('content-type', MIME[path.extname(fp)] || 'application/octet-stream');
    s.end(fs.readFileSync(fp));
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
}

const require = createRequire(fs.existsSync(path.join(ROOT, 'node_modules/playwright'))
  ? path.join(ROOT, 'package.json') : '/Users/xuxiang/Code/捷運小動畫/package.json');
const playwright = require('playwright');
const engine = process.env.ENGINE || 'chromium';
if (!playwright[engine]) throw new Error(`不支援的 ENGINE=${engine}`);
const disk = fs.readFileSync(path.join(ROOT, 'index.html'));
const served = Buffer.from(await (await fetch(`http://127.0.0.1:${port}/index.html`)).arrayBuffer());
if (createHash('md5').update(disk).digest('hex') !== createHash('md5').update(served).digest('hex')) {
  throw new Error('受測 server 提供的不是當前工作樹');
}

const results = [];
const check = (name, pass, detail = '') => {
  results.push({ name, pass });
  console.log(`${pass ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const browser = await playwright[engine].launch({ headless: true });
const page = await browser.newPage();
page.on('pageerror', e => console.error('PAGEERROR', e.message));
await page.route('**/*tra-live*', route => route.abort());
await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && state.stnInfoMap && window.railIslandPhysical
  && state.trains && state.trains.some(t => t.sys === 'tra_sched' && t.stops?.some(s => s.segLn && s.dA != null && s.dB != null)),
  null, { timeout: 180000 });

const out = await page.evaluate(() => {
  const traSys = state.systems.find(s => s.id === 'tra_sched');
  state.mode = 'sched';
  state.schedSystems = [{ ...(traSys || {}), id: 'tra_sched', live: '/api/tra-live' }];
  state.playing = false;
  nowSecOfDay = () => state.simSec;

  const codeOf = stop => ((state.stnInfoMap || {})[traStnKey(stop.name)] || {}).id || null;
  const picked = new Map();
  for (const tr of state.trains) {
    if (tr.sys !== 'tra_sched' || tr.loop || !tr._rday || !resolvePerf(tr).cal || traLiveTrain(String(tr.train)) !== tr) continue;
    for (let i = 0; i + 2 < tr.stops.length; i++) {
      const a = tr.stops[i], b = tr.stops[i + 1];
      const dir = a.segLn && Math.sign(a.dB - a.dA);
      const aCode = codeOf(a), bCode = codeOf(b);
      if (!dir || !aCode || !bCode || aCode === bCode || b.stop === false || !(b.depSec > a.depSec)) continue;
      if (!picked.has(dir)) picked.set(dir, { tr, dir, a, b, aCode, bCode });
      if (picked.has(1) && picked.has(-1)) break;
    }
    if (picked.has(1) && picked.has(-1)) break;
  }

  const isoAt = sec => new Date(Date.UTC(2026, 8, 18, 16) * 1 + sec * 1000).toISOString(); // 9/19 台北零時，可自然跨日
  const reset = () => {
    state.live = null;
    _traLiveStationObs.clear(); _easedShift.clear();
    _traGateEp.on = true; _traGateEp.ep += 1; _traGateEp.at = performance.now() - 10000;
  };
  const apply = (atSec, trains) => {
    const stats = applyTraLivePayload({ at: isoAt(atSec), trains });
    state.live.srcMs = null; // 本格驗錨點邏輯，資料齡另有 verify_live_freshness 專責
    state.live.at = Date.now(); state.simSec = atSec;
    return stats;
  };

  const dirs = [], calibration = [];
  for (const dir of [1, -1]) {
    const p = picked.get(dir);
    if (!p) { dirs.push({ dir, missing: true }); continue; }
    reset();
    const firstSec = p.a.depSec + 60 + 20;
    apply(firstSec, [{ no: p.tr.train, delay: 1, sta: p.aCode, status: 2 }]);
    const firstObs = state.live.obs.get(String(p.tr.train));
    const firstShift = liveDelaySec(p.tr);

    const secondSec = p.b.depSec + 4 * 60 + 30;
    apply(secondSec, [{ no: p.tr.train, delay: 4, sta: p.bCode, status: 2 }]);
    const before = trainPosAt(p.tr, state.simSec - firstShift);
    const secondObs = state.live.obs.get(String(p.tr.train));
    const secondShift = liveDelaySec(p.tr);
    const after = trainPosAt(p.tr, state.simSec - secondShift);
    const movedM = before && after ? haversineKm(before, after) * 1000 : null;
    dirs.push({ dir, train: String(p.tr.train), firstAnchored: firstObs.anchored, firstShift,
      secondAnchored: secondObs.anchored, secondShift, stopIndex: secondObs.stopIndex, cal: !!resolvePerf(p.tr).cal,
      elapsedSec: secondObs.elapsedSec, movedM });
    // 分別在初次同步讀到站點與純分鐘資料，直接比對校正後的位置時間。
    const sample = (delay, withStation) => {
      reset();
      _traGateEp.on = false;
      apply(secondSec, [{ no: p.tr.train, delay, sta: p.bCode, status: 2 }]);
      if (!withStation) state.live.obs = null;
      return liveDelaySec(p.tr);
    };
    calibration.push({ dir, train: String(p.tr.train), onTime: sample(0, true), late: sample(4, true),
      withoutStation: sample(0, false), lateWithoutStation: sample(4, false) });
  }

  // 同站、同 status：delay 1→4 沒有新過站證據，不建錨點，但誤點照回報當下生效。
  const sameP = picked.get(1) || picked.get(-1);
  let same = null;
  if (sameP) {
    reset();
    const sec = sameP.a.depSec + 80;
    apply(sec, [{ no: sameP.tr.train, delay: 1, sta: sameP.aCode, status: 2 }]);
    const first = liveDelaySec(sameP.tr);
    apply(sec + 2, [{ no: sameP.tr.train, delay: 4, sta: sameP.aCode, status: 2 }]);
    const obs = state.live.obs.get(String(sameP.tr.train));
    const next = liveDelaySec(sameP.tr);
    same = { first, next, anchored: obs.anchored, cal: !!resolvePerf(sameP.tr).cal };
  }

  // 最大值規則必須與陣列順序無關，且異常分母只算唯一車次。
  const no = sameP ? String(sameP.tr.train) : '9999';
  const sta = sameP ? sameP.aCode : '1000';
  const d1 = apply(12 * 3600, [{ no, delay: 6, sta, status: 2 }, { no, delay: 5, sta, status: 2 }]);
  const v1 = state.live.map.get(no);
  const d2 = apply(12 * 3600 + 60, [{ no, delay: 5, sta, status: 2 }, { no, delay: 6, sta, status: 2 }]);
  const v2 = state.live.map.get(no);

  // 與台鐵撞號的高鐵不可讀到台鐵錨點／誤點。
  const fakeHsr = sameP ? { ...sameP.tr, sys: 'thsr_sched' } : null;
  const hsrShift = fakeHsr ? liveDelaySec(fakeHsr) : null;
  // 通過站通報晚 47 秒。地圖位置仍只照回報的一分，不把 47 秒換算成秒差加進去。
  const byDir = new Map(), rises = [], clock = Date.now;
  try {
    for (const tr of state.trains) {
      if (tr.sys !== 'tra_sched' || !tr._rday || tr.loop || resolvePerf(tr).cal) continue;
      const no = String(tr.train);
      if (traLiveTrain(no) !== tr) continue;
      for (let i = 1; i < tr.stops.length - 1; i++) {
        const a = tr.stops[i - 1], b = tr.stops[i], next = tr.stops[i + 1];
        const dir = b.segLn && Math.sign(b.dB - b.dA);
        if (!dir || byDir.has(dir) || b.stop !== false || b._plannedDwell || !codeOf(a) || !codeOf(b)
            || codeOf(a) === codeOf(b) || next.arrSec - b.depSec < 110 || b.depSec > 85800 || b.depSec < 3600
            || !trainPosAt(tr, b.depSec - 310)?.physical || !trainPosAt(tr, b.depSec + 310)?.physical) continue;
        reset();
        const t = b.depSec + 60 + 47;
        const at = sec => {
          state.simSec = sec;
          Date.now = () => Date.parse(tr._rday + 'T00:00:00+08:00') + sec * 1000;
        };
        const send = stop => applyTraLivePayload({ at: new Date(Date.now()).toISOString(),
          trains: [{ no, sta: codeOf(stop), delay: 1, status: 2 }] });
        at(t - 120); send(a); liveDelaySec(tr);
        at(t - 1); const old = liveDelaySec(tr);
        at(t); send(b); const first = liveDelaySec(tr);
        for (let sec = 1; sec <= 40; sec++) { at(t + sec); liveDelaySec(tr); }
        const final = liveDelaySec(tr), actual = trainPos(tr, state.simSec);
        const expected = trainPosAt(tr, state.simSec - 60);
        const control = trainPosAt(tr, state.simSec - 74);
        if (!actual || !expected || !control) continue;
        byDir.set(dir, { dir, no, old, first, final, raw: state.live.map.get(no),
          diff: haversineKm(actual, expected) * 1000, moved: haversineKm(actual, control) * 1000 });
        // 不停靠站 +5 分之後，下一包同站再增加：四種來源時鐘與增量組合，結果都只看回報的分鐘數。
        const start = b.depSec + 300 - 10;
        const other = state.trains.find(x => x.sys === 'tra_sched' && String(x.train) !== no);
        const report = (sec, stop, delay) => applyTraLivePayload({
          at: new Date(Date.parse(tr._rday + 'T00:00:00+08:00') + sec * 1000).toISOString(),
          trains: stop ? [{ no, sta: codeOf(stop), delay, status: 2 }] : [{ no: other.train, delay: 0 }]
        });
        for (const [scenario, seconds, delay] of [['equal', 60, 6], ['unequal', 30, 6], ['large', 60, 11], ['gap', 60, 6]]) {
          reset();
          _blockHold.delete(blockKeyOf(tr));
          at(start - 60); report(start - 60, a, 0); liveDelaySec(tr);
          at(start - 1); liveDelaySec(tr);
          at(start); report(start, b, 5); liveDelaySec(tr);
          const pass = state.live.obs.get(no)?.passSec;
          for (let s = 1; s < 60; s++) {
            at(start + s);
            if (scenario === 'gap' && s === 30) report(start + s, null);
            liveDelaySec(tr);
          }
          const before = liveDelaySec(tr), prev = trainPos(tr, state.simSec);
          at(start + 60); report(start + seconds, b, delay);
          const after = liveDelaySec(tr), pos = trainPos(tr, state.simSec);
          const distance = prev && pos ? haversineKm(prev, pos) * 1000 : null;
          rises.push({ dir, no, scenario, pass, before, after, distance, delay, raw: state.live.map.get(no),
            sameDay: tr._rday === state.live.obs.get(no)?.day, hold: blockHoldSec(tr) });
        }
      }
      if (byDir.size === 2) break;
    }
  } finally { Date.now = clock; }
  // 真實班表及股道，模擬 TDX 狀態。每個案例都用不同班車，時間從其營運日零時起算，
  // 以免一個情境的站內錨點或同號車的跨日偏移干擾另一個情境。
  const atStation = [], cases = ['depart', 'advance', 'expire', 'crowd'];
  const used = new Set();
  try {
    for (const dir of [1, -1]) for (const scenario of cases) {
      let picked;
      for (const tr of state.trains) {
        const no = String(tr.train);
        if (tr.sys !== 'tra_sched' || !tr._rday || tr.loop || tr.stops._prevNight || used.has(no)
            || traLiveTrain(no) !== tr || !railIslandPhysical.has(tr)) continue;
        for (let i = 1; i + 2 < tr.stops.length; i++) {
          const b = tr.stops[i], next = tr.stops[i + 1];
          if (!b.segLn || Math.sign(b.dB - b.dA) !== dir || !codeOf(b) || !codeOf(next) || codeOf(b) === codeOf(next)
              || b.stop === false || next.stop === false || b._plannedDwell || b.depSec - b.arrSec < 30
              || b.arrSec < 3600 || next.depSec > 82800 || next.arrSec - b.depSec < 200) continue;
          const station = trainPosAt(tr, b.depSec), moving = trainPosAt(tr, b.depSec + 60);
          if (!station?.physical || !station.dwell || station.stopIndex !== i || !moving?.physical || moving.dwell
              || haversineKm(station, moving) < .05) continue;
          picked = { tr, no, i, b, next, station };
          break;
        }
        if (picked) break;
      }
      if (!picked) continue;
      const { tr, no, i, b, next, station } = picked;
      used.add(no);
      reset();
      _traGateEp.on = false;
      _blockHold.delete(blockKeyOf(tr));
      const base = Date.parse(tr._rday + 'T00:00:00+08:00');
      Date.now = () => base + state.simSec * 1000;
      const t = b.depSec + 120;
      const frame = (sec, status, stop = b, at = sec) => {
        state.simSec = sec;
        if (status != null) applyTraLivePayload({ at: new Date(base + at * 1000).toISOString(),
          trains: [{ no, sta: codeOf(stop), delay: 1, status }] });
        if (scenario === 'depart' && sec === t) updateBlockHolds();
        const shift = liveDelaySec(tr), pos = trainPos(tr, sec), expected = trainPosAt(tr, sec - shift);
        const onPlatform = !!(pos?.physical && pos.dwell && pos.stopIndex === i
          && haversineKm(pos, station) < .0001 && sec - shift >= b.arrSec && sec - shift <= b.depSec);
        return { onPlatform, left: !!(pos?.physical && sec - shift > b.depSec && haversineKm(pos, station) > .001),
          synced: !!(expected && pos && haversineKm(pos, expected) < .0001),
          raw: state.live.map.get(no) === 1 && state.live.obs.get(no)?.delay === 1 };
      };
      // 先讓畫面開出月台，再收到這一站仍在站內的明確回報。
      const before = frame(t - 1, 0), first = frame(t, 1), repeat = frame(t + 60, 1), held = frame(t + 95);
      let after, extra = true;
      if (scenario === 'depart') {
        extra = blockHoldSec(tr) === 0;
        frame(t + 120, 2);
        after = frame(t + 150);
      } else if (scenario === 'advance') {
        state.simSec = t + 120;
        applyTraLivePayload({ at: new Date(Date.now()).toISOString(), trains: [] });
        extra = frame(t + 125).onPlatform && !state.live.map.has(no);
        const arrival = next.arrSec + 60;
        frame(Math.min(t + 150, arrival - 5), 0, next);
        after = frame(Math.min(t + 180, arrival + 25));
      } else if (scenario === 'expire') {
        // 收到舊快取不代表資料變新。最後一次新回報在 t+60。
        extra = frame(t + 359, 1, b, t + 60).onPlatform;
        for (let s = t + 360; s <= t + 395; s++) after = frame(s);
      } else {
        // 用已知跑段的反算位置送一筆移動中的乘客回報，不直接寫 tr._crowdV。
        const lines = [[b.name, 0], [next.name, 5000]];
        const d = traCrowdSchedPos(tr, b.depSec + 60, traCrowdMiles(tr, new Map(lines.map(([n, m]) => [traCrowdNorm(n), m]))));
        applyTraCrowdPayload({ lines: { test: lines }, trains: [
          { sys: 'tra', no, date: tr._rday, ln: 'test', d, t: base / 1000 + t + 96, v: 10 }] });
        extra = frame(t + 96).onPlatform;
        after = frame(t + 97, 2);
        extra = extra && tr._crowdV != null && Math.abs(tr._crowdV - 156) < 1e-3;
        applyTraCrowdPayload({ lines: {}, trains: [] });
      }
      const series = [before, first, repeat, held, after];
      atStation.push({ dir, no, station: b.name, scenario, before: before.left,
        fixed: [first, repeat, held].every(x => x.onPlatform), left: after.left, extra,
        synced: series.every(x => x.synced), raw: series.every(x => x.raw) });
    }
  } finally { Date.now = clock; }
  const observationClocks=[];
  for (const {tr,aCode,bCode,a,b,dir} of picked.values()) {
    reset();
    const no=String(tr.train), sec=a.depSec+20;
    const send=(s,delay,sta=aCode,status=2)=>{
      apply(s,[{no,delay,sta,status}]);
      return state.live.obs.get(no);
    };
    send(sec,0);
    liveDelaySec(tr);
    const first=send(sec+60,1);
    liveDelaySec(tr);
    const repeated=send(sec+120,2);
    const v=liveDelaySec(tr);
    const duplicate=send(sec+120,2);
    state.simSec++;
    const drift=liveDelaySec(tr)-v;
    const resumed=send(sec+180,2);
    reset();
    const start=b.depSec+380;
    send(start,6,bCode);
    const older=send(start+60,0);
    const platform=send(start+120,0,aCode,1);
    observationClocks.push({dir,first:first?.steadyClock,steady:repeated?.steadyClock,duplicate:duplicate?.steadyClock,
      drift,resumed:resumed?.steadyClock,older:!!older,platform:platform?.status});
  }
  return { rises, observationClocks, atStation, passClock: [...byDir.values()], dirs, calibration, same, duplicate: { v1, v2, total1: d1.total, total2: d2.total, delayed1: d1.delayed }, hsrShift };
});

check('A 里程遞增與遞減方向都找到真實班次', out.dirs.length === 2 && out.dirs.every(x => !x.missing), JSON.stringify(out.dirs));
for (const [scenario, label] of Object.entries({ equal: '等量增報', unequal: '來源時鐘增量不同',
  large: '大幅增加誤點', gap: '缺列後恢復' })) {
  const rows = out.rises.filter(x => x.scenario === scenario);
  check(`雙向同日通過站，${label}，當下等於回報分鐘數`,
    rows.length === 2 && rows.every(x => x.sameDay && x.raw === x.delay && x.hold === 0
      && x.before === 300 && x.after === x.delay * 60 && x.distance > 1), JSON.stringify(rows));
}
check('同站連續等量增報有記下來、重送不累加、恢復推進就解除，誤點不會在兩次回報之間自己增加',
  out.observationClocks.length===2 && out.observationClocks.every(x=>x.first===false && x.steady && x.duplicate &&
    x.drift===0 && x.resumed===false),JSON.stringify(out.observationClocks));
check('退回上游的早期離站列不覆蓋誤點，明確在站仍優先',
  out.observationClocks.length===2 && out.observationClocks.every(x=>!x.older && x.platform===1),JSON.stringify(out.observationClocks));
const want4 = 4 * 60;
for (const row of out.dirs) {
  if (row.missing) continue;
  const label = row.dir > 0 ? '里程遞增' : '里程遞減';
  check(`B ${label}：首見站點不冒充錨點，一分誤點當下生效`, row.firstAnchored === false && row.firstShift === 60,
    `車次 ${row.train}，anchored=${row.firstAnchored}，shift=${row.firstShift}`);
  check(`C ${label}：換站 status=2 將 +4 分立即對齊`, row.cal && row.secondAnchored === true && Math.abs(row.secondShift - want4) < 1e-6,
    `車次 ${row.train}，elapsed=${row.elapsedSec}，shift=${row.secondShift}（應為 ${want4}）`);
  check(`D ${label}：校正真的改變列車地圖位置`, row.movedM != null && row.movedM > 1,
    `車次 ${row.train}，位移 ${row.movedM == null ? '無位置' : row.movedM.toFixed(1) + 'm'}`);
}
check('E 沒有換站時不建錨點，+4 分仍當下生效', out.same && !out.same.anchored && out.same.first === 60 && out.same.next === want4,
  JSON.stringify(out.same));
check('F 同號重複列兩種排序都取誤點較大的 6 分', out.duplicate.v1 === 6 && out.duplicate.v2 === 6,
  JSON.stringify(out.duplicate));
check('G 重複列不膨脹列車總數與誤點班數', out.duplicate.total1 === 1 && out.duplicate.total2 === 1 && out.duplicate.delayed1 === 1,
  JSON.stringify(out.duplicate));
check('H 高鐵等非 live 系統不讀台鐵同號車錨點', out.hsrShift === 0, `shift=${out.hsrShift}`);

check('I 雙向不停靠站的地圖位置恰為回報的一分，不另加通過站秒差',
  out.passClock.length === 2 && out.passClock.every(v => v.old === 60 && v.first === 60
    && v.final === 60 && v.raw === 1 && v.diff < .1 && v.moved > 1), JSON.stringify(out.passClock));
check('J 雙向區間車有沒有站點都遵照 0／240 秒，不另加車種固定秒數',
  out.calibration.length === 2 && out.calibration.every(r => r.onTime === 0 && r.late === 240 &&
    r.withoutStation === 0 && r.lateWithoutStation === 240), JSON.stringify(out.calibration));
for (const [scenario, label] of Object.entries({ depart: '沒有額外等待，離站後放行', advance: '缺列保留，回報下一站後放行',
  expire: '重送舊封包不延長五分鐘有效期', crowd: '在站期間維持月台，離站後接回乘客定位' })) {
  const rows = out.atStation.filter(x => x.scenario === scenario);
  check(`K 在站通報雙向校回與續報，${label}，原始誤點維持一分`,
    rows.length === 2 && rows.every(x => x.before && x.fixed && x.left && x.extra && x.synced && x.raw),
    JSON.stringify(rows));
}
await browser.close();
if (server) await new Promise(resolve => server.close(resolve));
const failed = results.filter(x => !x.pass);
console.log(`\n${failed.length ? 'FAIL' : 'PASS'} ${engine} ${results.length - failed.length}/${results.length}`);
if (failed.length) process.exit(1);
