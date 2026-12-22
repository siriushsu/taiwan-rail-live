// 用打包班表和錄程線里程，合成低速回報及官方同班站序。兩引擎均跑，不連外。
// node scripts/verify_tra_crowd_release.mjs
import { chromium, webkit } from 'playwright';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const data = name => JSON.parse(readFileSync(join(root, 'data', name + '.json'), 'utf8'));
const day = data('tra_schedule_dense').date;
const line = data('bounty_units').lines['tra_sched|海線'].stations
  .map(({ name, d }) => [name, Math.round(d * 10000) / 10]);

// 在 page.route 直接供應受測檔案，不開連接埠，也不送出地圖、定位或 API 請求。
const origin = 'http://127.0.0.1';
async function serve(route) {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname.startsWith('/api/')) return route.fulfill({ json: {} });
  const file = resolve(root, '.' + decodeURIComponent(url.pathname));
  if (!file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile())
    return route.fulfill({ status: 404, body: '' });
  return route.fulfill({ path: file });
}

function verify({ day, line }) {
  const failures = [], cases = [];
  const code = s => state.stnInfoMap[traStnKey(s.name)]?.id;
  const miles = new Map(line.map(([n, d]) => [traCrowdNorm(n), d]));
  const mile = s => miles.get(traCrowdNorm(s.name));
  const followingDay = new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10);
  state.playing = state.clockAtNow = true;
  let base;
  Date.now = () => base + state.simSec * 1000;

  for (const dir of [-1, 1]) {
    // 依目前服務日挑通霄兩向例，避免固定班次遇改點後空跑。
    const tr = state.trains.find(t => {
      if (t.sys !== 'tra_sched' || t._rday !== day || t.loop || t.stops._prevNight ||
          traLiveTrain(t.train) !== t || !railIslandPhysical.has(t)) return false;
      const j = t.stops.findIndex(s => s.name === '通霄');
      const station = t.stops[j], next = t.stops[j+1];
      return j > 0 && next?.stop && station.stop && code(station) && code(next) &&
        station.depSec - station.arrSec >= 30 && station.depSec > 3600 &&
        next.arrSec - station.depSec >= 240 && next.depSec < 82000 &&
        Math.sign(mile(next) - mile(station)) === dir;
    });
    if (!tr) throw Error('班表缺少通霄停靠例，里程方向 ' + dir);
    const no = String(tr.train), i = tr.stops.findIndex(s => s.name === '通霄');
    const b = tr.stops[i], next = tr.stops[i+1], t = b.depSec + 120;
    const position = trainPosAt(tr, b.depSec);
    if (!position?.physical || !position.dwell) throw Error(no + ' 通霄缺少實體停靠點');
    const epoch = d => Date.parse(d + 'T00:00:00+08:00');

    function reset() {
      base = epoch(day);
      state.simSec = t;
      state.live = null;
      _traLiveStationObs.clear();
      applyTraCrowdPayload({ lines: {}, trains: [] });
      tr._crowdV = null;
      tr._crowdHeld = false;
    }
    function crowd(sec = t, date = day, v = 0, d = mile(b)) {
      applyTraCrowdPayload({ lines: { 海線: line }, trains: [
        { no, sys: 'tra', date, ln: '海線', t: base/1000 + sec, d, v, n: 1 }
      ] });
    }
    function feed(sec, status, stop = b, source = sec) {
      state.simSec = sec;
      applyTraLivePayload({ at: new Date(base + source * 1000).toISOString(), srv: Date.now(),
        trains: [{ no, delay: 1, sta: code(stop), ...(status == null ? {} : {status}) }] });
      noteClockSkew(Date.now());
    }
    function check(label, expected) {
      const now = state.simSec, shift = liveDelaySec(tr), p = trainPos(tr, now);
      const at = !!(p?.physical && p.dwell && p.stopIndex === i && haversineKm(p, position) < .0001);
      const usesPoint = tr._crowdV != null;
      const synced = p?.physical && haversineKm(p, trainPosAt(tr, now - shift)) < .0001;
      const pass = synced && state.live.map.get(no) === 1 && blockHoldSec(tr) === 0 && (
        expected === '官方在站' ? at && !usesPoint :
        expected === '乘客在站' ? at && usesPoint :
        expected === '乘客行駛' ? !at && usesPoint && Math.abs(shift - 80) < .001 :
        !at && !usesPoint && !tr._crowdHeld && shift === (expected === '表定' ? 0 : 60) && now - shift > b.depSec);
      const id = no + ' ' + label + ' → ' + expected;
      cases.push(id);
      if (!pass) failures.push({ id, shift, at, usesPoint, held: tr._crowdHeld, station: tr.stops[p?.stopIndex]?.name });
    }

    reset();
    crowd();
    feed(t, 1);
    check('舊低速點與在站訊號並存', '官方在站');
    feed(t+60, 2);
    check('同站明確離站', '官方離站');
    crowd(); // 同時間戳的資料，僅換了物件。
    feed(t+120, 2);
    check('離站後重送舊低速點', '官方離站');
    feed(t+180, 1);
    check('新在站通報仍優先', '官方在站');
    feed(t+240, 2);
    check('第二次離站', '官方離站');
    state.simSec = t+241;
    crowd(t+241);
    check('重新收到當下低速點', '乘客在站');

    reset();
    feed(t, 1);
    feed(t+60, 2);
    crowd(t+59);
    check('離站後才送達較早的停站點', '官方離站');
    crowd(t+60);
    check('同秒無法分辨先後', '乘客在站');
    feed(t+120, 2);
    check('重送離站列不可更新離站時刻', '乘客在站');
    crowd(t+119);
    check('比實際離站事件更新的低速點', '乘客在站');

    reset();
    feed(t, 1);
    crowd(t+59);
    feed(t+60, 2, b, t+55);
    check('按來源時間比較，較早的離站列不能推翻乘客定位', '乘客在站');

    reset();
    feed(t, 1);
    crowd();
    feed(t+60, 2, b, t);
    check('同一個來源時間從在站改為離站', '乘客在站');

    reset();
    feed(t, 1);
    crowd(t+120);
    feed(t+300, 2);
    check('已過期的在站紀錄不可補推離站', '乘客在站');

    reset();
    crowd();
    feed(t, 2);
    check('當輪只有已離站欄位', '乘客在站');
    feed(t+60, 2);
    check('同站狀態一直為 2', '乘客在站');
    // 收到新站的時間須落在車次行駛區間內，客訊點也須尚未到期。
    const after = next.depSec + 60;
    feed(after-120, 2);
    crowd(after-120);
    check('換站前尚有舊站低速點', '乘客在站');
    feed(after, 2, next);
    check('已報下一站', '官方離站');
    crowd(after-120);
    feed(after+60, 2, next);
    check('換站後重送同一舊點', '官方離站');

    reset();
    feed(after, 2, next);
    crowd(after-60);
    check('首包已到下一站才收到舊站點', '官方離站');
    feed(after+60, 1, next);
    const arriving = trainPos(tr, state.simSec);
    if (!arriving?.physical || !arriving.dwell || arriving.stopIndex !== i+1 || tr._crowdV != null)
      failures.push({ id: no + ' 官方後續進站要回到新月台' });
    cases.push(no + ' 官方後續進站');
    feed(after+120, 2, next);
    check('後續進站再離站，舊點不可復活', '官方離站');

    reset();
    crowd();
    feed(t, undefined);
    check('乘客先到，站態缺失', '乘客在站');
    feed(t+60, 1);
    check('稍後官方確認在站', '官方在站');
    feed(t+120, 2);
    check('之後官方確認離站', '官方離站');

    reset();
    crowd();
    feed(t, 2);
    feed(t+300, 2);
    check('低速點仍在有效期限', '乘客在站');
    state.simSec++;
    check('低速點已逾有效期限', '官方離站');

    reset();
    feed(t, 1);
    const d = traCrowdSchedPos(tr, t+59-80, traCrowdMiles(tr, miles));
    if (!Number.isFinite(d)) throw Error('缺少行駛中錄程里程');
    crowd(t+59, day, 10, d);
    feed(t+60, 2);
    check('行駛中的有效錄程繼續跟隨', '乘客行駛');

    reset();
    crowd();
    feed(t, 1);
    feed(t+60, 2);
    check('換日前已確認離站', '官方離站');
    // 同號車的次日服務不繼承前日的乘客定位或解除狀態。
    try {
      tr._rday = followingDay;
      state.simSec = t+61;
      crowd(t+61, day);
      check('不同營運日的乘客點與前日實報都不可套用', '表定');
      base = epoch(followingDay);
      feed(t, 2);
      check('跨日不套舊乘客位置', '官方離站');
      crowd(t, followingDay);
      check('新營運日同號車可重新定位', '乘客在站');
    } finally {
      tr._rday = day;
    }
  }
  return { count: cases.length, failures };
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch({ headless: true });
  try {
    const page = await browser.newPage({ timezoneId: 'Asia/Taipei', serviceWorkers: 'block' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', serve);
    const start = Date.parse(day + 'T12:00:00+08:00');
    await page.clock.install({ time: new Date(start) });
    await page.goto(origin + '/index.html?g=all&lang=zh-TW', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.railIslandPhysical && state.ready && state.stnInfoMap &&
      state.trains?.some(t => t.sys === 'tra_sched' && railIslandPhysical.has(t)), null, { timeout: 120000 });
    await page.clock.pauseAt(new Date(start + 60000));
    const { count, failures } = await page.evaluate(verify, { day, line });
    console.log(engine.name(), day, '通過', count - failures.length, '/', count);
    if (failures.length || errors.length) {
      console.error({ failures, errors });
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}
