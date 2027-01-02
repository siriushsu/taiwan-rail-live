// 列車視角畫質分級。用假的時鐘、螢幕和顯示卡跑 ride/quality.js，不開瀏覽器。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = rel => readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
const code = read('ride/quality.js');
let passed = 0;
function test(name, run) {
  try { run(); passed++; }
  catch (error) { console.error('✗ ' + name); throw error; }
}

const box = (init = {}) => {
  const data = new Map(Object.entries(init));
  return { data, getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k) };
};
const listeners = target => {
  const on = new Map();
  target.addEventListener = (type, fn) => on.set(type, [...on.get(type) || [], fn]);
  target.dispatchEvent = event => { for (const fn of on.get(event.type) || []) fn(event); return true; };
  return target;
};
class Event { constructor(type) { this.type = type; } }

// desktop＝有滑鼠；hz＝螢幕更新率；cost＝畫完一格要幾毫秒，可以是函式；day＝過了幾天。
function device({ desktop = false, memory, gpu, ios, w = 384, h = 795, dpr = 2.8125, hz = 60, cost = 4, local, session, day = 0 } = {}) {
  let clock = 1000, date = 1.8e12 + day * 864e5;
  const d = {
    hz, cost, riding: false, shown: true,
    local: local || box(), session: session || box(),
    get now() { return clock; }, wait(ms) { clock += ms; date += ms; }
  };
  const performance = { now: () => clock };
  const document = listeners({ hidden: false, documentElement: {}, createElement: () => ({ getContext: () => gpu && { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1, loseContext() {} }), getParameter: () => gpu } }) });
  const top = listeners({
    document, performance, navigator: { deviceMemory: memory, userAgent: ios ? `Mozilla/5.0 (iPhone; CPU iPhone OS ${ios}_0 like Mac OS X)` : '' }, screen: { width: w, height: h }, devicePixelRatio: dpr,
    localStorage: d.local, sessionStorage: d.session, Event, console,
    matchMedia: q => ({ matches: /pointer:\s*fine/.test(q) && desktop }),
    Date: { now: () => date }
  });
  top.window = top;
  top.I18N_LANG = 'zh-TW';
  top.showToast = message => { d.toast = message; };
  top.RideTransport = { snapshot: () => d.riding ? { frame: { contentWindow: d.frame } } : null, exit: () => { d.riding = false; top.dispatchEvent(new Event('ridetransportchange')); } };
  vm.runInNewContext(code, top);
  d.top = top; d.document = document;
  d.hide = hidden => { document.hidden = hidden; document.dispatchEvent(new Event('visibilitychange')); };
  // 上車：另一個視窗，裡面有主迴圈、不畫圖的小迴圈和一次性的回呼。
  d.board = () => {
    d.riding = true;
    top.dispatchEvent(new Event('ridetransportchange'));
    let queue = new Map(), id = 0;
    const f = d.frame = listeners({
      Event, performance, devicePixelRatio: dpr, innerWidth: w, innerHeight: h,
      document: listeners({}),
      matchMedia: q => ({ matches: /pointer:\s*fine/.test(q) && desktop }),
      requestAnimationFrame: fn => { queue.set(++id, fn); return id; },
      cancelAnimationFrame: n => queue.delete(n),
      frameElement: { parentElement: { classList: { contains: () => d.shown } } },
      core90: { playing: true, changing: false }, ride: { state: {} }
    });
    d.reads = 0;
    f.lean90 = { renderer: { getContext: () => ({ readPixels: () => { d.reads++; } }) } };
    d.quality = top.RideQuality.attach(f);
    d.draws = 0; d.helpers = 0; d.canvas = [];
    const size = () => { d.canvas = [Math.floor(w * f.devicePixelRatio), Math.floor(h * f.devicePixelRatio)]; d.sized = (d.sized || 0) + 1; };
    f.addEventListener('resize', size); size();
    d.station = () => {
      const loop = () => {
        d.draws++; d.wait(typeof d.cost === 'function' ? d.cost(top.RideQuality.level(), d.canvas) : d.cost);
        f.ride.state = {};
        d.main = f.requestAnimationFrame(loop);
      };
      f.cancelAnimationFrame(d.main);
      d.main = f.requestAnimationFrame(loop);
    };
    d.station();
    const helper = () => { d.helpers++; f.requestAnimationFrame(helper); };
    f.requestAnimationFrame(helper);
    let vsync = clock;
    d.run = seconds => {
      const end = clock + seconds * 1000, from = [d.draws, d.helpers, clock];
      while (clock < end) {
        do vsync += 1000 / d.hz; while (vsync < clock);
        d.wait(vsync - clock);
        const batch = queue; queue = new Map();
        for (const [n, fn] of batch) if (batch.has(n)) fn(vsync);
      }
      const t = (clock - from[2]) / 1000;
      return { draws: (d.draws - from[0]) / t, helpers: (d.helpers - from[1]) / t };
    };
    return d;
  };
  d.leave = () => { d.riding = false; top.dispatchEvent(new Event('ridetransportchange')); return d; };
  d.level = () => top.RideQuality.level();
  return d;
}
const phone = {}, tablet = { w: 800, h: 1280, dpr: 1.33 }, desk = { desktop: true, w: 1728, h: 1000, dpr: 2 };
const stored = level => JSON.stringify({ level, until: 1.8e12 + 7 * 864e5 });

test('預設：電腦精細，手機和平板標準，記憶體很小的裝置輕量', () => {
  assert.equal(device(desk).board().level(), 'fine');
  assert.equal(device(phone).board().level(), 'standard');
  assert.equal(device(tablet).board().level(), 'standard');
  assert.equal(device({ ...tablet, memory: 2 }).board().level(), 'light');
  assert.equal(device({ ...phone, memory: 8 }).board().level(), 'standard');
});

test('手機一開始就照晶片或機型選級別', () => {
  const level = more => device({ ...phone, ...more }).board().level();
  for (const [gpu, want] of [
    ['ANGLE (ARM, Mali-G68, OpenGL ES 3.2)', 'light'], ['Mali-G57 MC2', 'light'], ['Mali-G615 MC2', 'light'], ['Mali-G610 MC6', 'smooth'], ['Mali-G615 MC6', 'standard'],
    ['Mali-G710 MC7', 'smooth'], ['Mali-G710 MC10', 'standard'], ['Mali-G715 MC7', 'standard'], ['Mali-G78', 'smooth'], ['Mali-G76', 'light'], ['Immortalis-G720 MC12', 'standard'],
    ['ANGLE (Qualcomm, Adreno (TM) 619, OpenGL ES 3.2)', 'light'], ['Adreno (TM) 660', 'smooth'], ['Adreno (TM) 710', 'light'], ['Adreno (TM) 720', 'smooth'],
    ['Adreno (TM) 730', 'standard'], ['Adreno (TM) 810', 'smooth'], ['Adreno (TM) 830', 'standard'],
    ['ANGLE (Samsung Xclipse 940) on Vulkan', 'standard'], ['Samsung Xclipse 530', 'smooth'], ['PowerVR B-Series BXM-8-256', 'light'], ['Apple GPU', 'standard'], ['沒看過的晶片', 'standard']
  ]) assert.equal(level({ gpu }), want, gpu);
  for (const [w, h, ios, want] of [[402, 874, 26, 'standard'], [390, 844, 18, 'standard'], [844, 390, 18, 'standard'], [375, 812, 18, 'smooth'], [414, 896, 18, 'smooth'], [375, 667, 18, 'smooth'], [375, 667, 16, 'light'], [375, 812, 16, 'light']])
    assert.equal(level({ w, h, ios, gpu: 'Apple GPU' }), want, `${w}×${h} iOS ${ios}`);
  assert.equal(device({ ...desk, gpu: 'Mali-G68' }).board().level(), 'fine');
  // 一開始就用輕量的，載進來就是輕量那一份，不用再上車一次。
  assert.equal(device({ ...phone, gpu: 'Mali-G68' }).board().quality.params.quality, 'low');
});

test('猜低了會在路上直接升回標準，猜高了會降；不用重新上車', () => {
  const fast = device({ ...phone, gpu: 'Mali-G78', cost: 6 }).board();
  assert.equal(fast.level(), 'smooth');
  fast.run(15);
  assert.equal(fast.level(), 'standard');
  assert.equal(fast.top.RideQuality.stale(fast.frame), false);
  const fair = device({ ...phone, gpu: 'Mali-G78', cost: 25 }).board(); fair.run(40);
  assert.equal(fair.level(), 'smooth');
  const slow = device({ ...phone, gpu: 'Mali-G78', cost: 50 }).board(); slow.run(20);
  assert.equal(slow.level(), 'light');
  const saver = device({ ...phone, cost: 4, local: box({ 'trainmap-powersave': '1' }) }).board(); saver.run(40);
  assert.equal(saver.level(), 'smooth');
});

test('App 說標準就是沒有指定，照晶片決定；輕量、順暢與當掉過的照 App 說的', () => {
  const key = 'trainmap-ride-quality-auto', tier = read('ride/app/tier.js'), day = 864e5;
  const run = (search, old) => { const local = box(old ? { [key]: JSON.stringify(old) } : {}); vm.runInNewContext(tier, { URLSearchParams, location: { search }, localStorage: local, Date: { now: () => 1.8e12 }, JSON }); return JSON.parse(local.getItem(key))?.level; };
  assert.equal(run('?tier=standard'), undefined);
  assert.equal(run('?tier=light'), 'light');
  assert.equal(run('?tier=smooth'), 'smooth');
  assert.equal(run('?tier=standard&crashed=1'), 'light');
  assert.equal(run('?tier=standard', { level: 'standard', until: 1.8e12 + 20 * day }), undefined);
  assert.equal(run('?tier=standard', { level: 'standard', until: 1.8e12 + 6 * day }), 'standard');
  assert.equal(run('?tier=standard', { level: 'light', until: 1.8e12 + 20 * day }), 'light');
});

test('省電只跟隨使用者自己打開的', () => {
  assert.equal(device({ ...phone, local: box({ 'trainmap-powersave': '1' }) }).board().level(), 'smooth');
  assert.equal(device({ ...desk, local: box({ 'trainmap-powersave': '1' }) }).board().level(), 'smooth');
  assert.equal(device({ ...phone, local: box({ 'trainmap-powersave': '0' }) }).board().level(), 'standard');
});

test('手動優先，其次是七天內量到的結果', () => {
  const auto = { 'trainmap-ride-quality-auto': stored('smooth') };
  assert.equal(device({ ...desk, local: box(auto) }).board().level(), 'smooth');
  // 舊版在手機上記住的順暢，直接換成輕量。
  assert.equal(device({ ...phone, local: box(auto) }).board().level(), 'light');
  assert.equal(device({ ...phone, local: box({ ...auto, 'trainmap-ride-quality': 'fine', 'trainmap-powersave': '1' }) }).board().level(), 'fine');
  assert.equal(device({ ...phone, local: box(auto), day: 8 }).board().level(), 'standard');
  for (const bad of ['{', 'null', '{"level":"smooth"}', '{"level":"toString","until":1900000000000}']) {
    assert.equal(device({ ...phone, local: box({ 'trainmap-ride-quality-auto': bad, 'trainmap-ride-quality': 'constructor' }) }).board().level(), 'standard');
  }
});

test('每一級的像素都在上限內，也不超過螢幕本身', () => {
  const caps = { fine: 175e4, standard: 88e4, smooth: 62e4, light: 5e5 };
  for (const [w, h, dpr] of [[360, 640, 2], [384, 795, 2.8125], [402, 874, 3], [440, 956, 3], [874, 402, 3], [800, 1280, 1.33], [820, 1180, 2], [1728, 1000, 2], [1366, 768, 1], [3840, 2160, 1]]) {
    for (const [level, cap] of Object.entries(caps)) {
      const d = device({ w, h, dpr, local: box({ 'trainmap-ride-quality': level }) }).board();
      const [x, y] = d.canvas;
      assert(x * y <= cap && x <= w * dpr && y <= h * dpr, `${w}×${h} ${level}：${x}×${y}`);
      assert.equal(d.frame.rideScreenRatio, dpr);
    }
  }
  const [x, y] = device(phone).board().canvas;
  assert(x * y > 5e5, `標準級手機太糊：${x}×${y}`);
});

test('只有精細會開細緻陰影和反鋸齒，輕量才帶低階參數', () => {
  for (const level of ['fine', 'standard', 'smooth', 'light']) {
    const d = device({ ...desk, local: box({ 'trainmap-ride-quality': level }) }).board();
    assert.equal(d.frame.matchMedia('(pointer:fine)').matches, level === 'fine');
    assert.equal(d.quality.params.quality, level === 'light' ? 'low' : undefined);
    assert.equal(d.quality.params.phone78, '0');
    assert.equal(d.quality.leaf > 1, level === 'smooth' || level === 'light');
  }
  assert.equal(device(phone).board().frame.matchMedia('(pointer:coarse)').matches, false);
});

test('各種螢幕更新率都照這一級的格數，載入和小地圖不受限制', () => {
  for (const hz of [60, 75, 90, 120, 144]) {
    for (const [level, low, high] of [['standard', 55, 91], ['smooth', 28, 38]]) {
      const d = device({ ...phone, hz, cost: 2, local: box({ 'trainmap-ride-quality': level }) }).board();
      d.run(1);
      const { draws, helpers } = d.run(4);
      assert(draws >= low && draws <= high, `${hz}Hz ${level}：每秒 ${draws.toFixed(1)} 格`);
      assert(Math.abs(helpers - hz) < 2, `${hz}Hz ${level} 小迴圈每秒 ${helpers.toFixed(1)} 次`);
    }
  }
});

test('換站會停掉舊迴圈，不會同時畫兩份', () => {
  const d = device({ ...phone, local: box({ 'trainmap-ride-quality': 'smooth' }) }).board();
  d.run(1);
  for (let i = 0; i < 5; i++) { d.station(); d.run(.1); }
  const { draws } = d.run(3);
  assert(draws > 28 && draws < 32, `每秒 ${draws.toFixed(1)} 格`);
});

test('畫布一改尺寸，同一格就補畫', () => {
  const d = device({ ...phone, local: box({ 'trainmap-ride-quality': 'smooth' }) }).board();
  d.run(1);
  for (let i = 0; i < 4; i++) {
    d.frame.dispatchEvent(new Event('resize'));
    const before = d.draws;
    d.run(.001);
    assert.equal(d.draws, before + 1);
  }
});

test('手機和平板跑不動就從標準直接到輕量，即時縮小畫布並記住，不再升回去', () => {
  for (const kind of [phone, tablet]) {
    const seen = new Set();
    const d = device({ ...kind, cost: level => { seen.add(level); return 45; } }).board();
    const before = d.canvas[0] * d.canvas[1];
    d.run(40);
    assert.deepEqual([...seen], ['standard', 'light']);
    assert.equal(JSON.parse(d.local.getItem('trainmap-ride-quality-auto')).level, 'light');
    assert(d.canvas[0] * d.canvas[1] < before && d.sized > 1);
    assert.equal(d.quality.loaded, 'standard');
    assert.equal(d.top.RideQuality.stale(d.frame), true);
    d.cost = 3; d.run(90);
    assert.equal(d.level(), 'light');
    assert.equal(d.leave().board().quality.params.quality, 'low');
  }
});

test('自己開省電的手機用順暢，還是跑不動才到輕量', () => {
  const d = device({ ...phone, cost: 20, local: box({ 'trainmap-powersave': '1' }) }).board();
  d.run(40);
  assert.equal(d.level(), 'smooth');
  d.cost = 45; d.run(20);
  assert.equal(d.level(), 'light');
});

test('電腦跟不上也會下降', () => {
  const d = device({ ...desk, cost: (level, [x, y]) => 6 + x * y / 1e5 }).board();
  d.run(20);
  assert.equal(d.level(), 'standard');
  // 電腦照舊一級一級降。
  const seen = new Set();
  device({ ...desk, cost: level => { seen.add(level); return 45; } }).board().run(60);
  assert.deepEqual([...seen], ['fine', 'standard', 'smooth', 'light']);
});

test('電腦忙過之後自己升回精細，不必等七天', () => {
  const d = device({ ...desk, cost: 45 }).board();
  d.run(60);
  assert.equal(d.level(), 'light');
  d.cost = 4; d.run(10);
  assert.equal(d.level(), 'light'); // 先等一分鐘
  const began = d.now;
  while (d.level() !== 'fine' && d.now - began < 6e5) d.run(1);
  assert(d.now - began < 9e4, `過了 ${(d.now - began) / 1e3} 秒才回到精細`);
  // 記在這台，下次上車直接用精細。
  assert.equal(d.leave().board().level(), 'fine');
  // 之前留下的舊紀錄也會自己升回來。
  const old = device({ ...desk, cost: 4, local: box({ 'trainmap-ride-quality-auto': stored('standard') }) }).board();
  assert.equal(old.quality.params.quality, 'full');
  old.run(40);
  assert.equal(old.level(), 'fine');
});

test('電腦升上去又跟不上，愈等愈久，不會反覆升降', () => {
  // 標準很輕鬆、精細就是跑不動的電腦，連續坐六小時。
  const d = device({ ...desk, cost: level => level === 'fine' ? 25 : 6 }).board();
  let last = d.level(), ups = 0, fine = 0;
  for (let i = 0; i < 21600; i += 5) { d.run(5); const now = d.level(); if (now === 'fine') { fine += 5; if (last !== 'fine') ups++; } last = now; }
  assert.equal(last, 'standard');
  assert(ups >= 2 && ups <= 5 && fine < 90, `升了 ${ups} 次，在精細待了 ${fine} 秒`);
  // 標準就已經吃力的，一次都不試。
  const weak = device({ ...desk, cost: level => level === 'fine' ? 25 : 12 }).board(), seen = [];
  for (let i = 0; i < 3600; i += 5) { weak.run(5); if (weak.level() !== seen.at(-1)) seen.push(weak.level()); }
  assert.equal(seen.at(-1), 'standard');
  assert(seen.length <= 2);
});

test('電腦當掉過就停在標準，不自己升', () => {
  const d = device(desk).board(), again = device({ ...desk, cost: 4, local: d.local, session: d.session }).board();
  again.run(600);
  assert.equal(again.level(), 'standard');
  // 舊版留下的當掉紀錄沒寫明，看天數認得出來。
  const old = device({ ...desk, cost: 4, local: box({ 'trainmap-ride-quality-auto': JSON.stringify({ level: 'standard', until: 1.8e12 + 25 * 864e5 }) }) }).board();
  old.run(600);
  assert.equal(old.level(), 'standard');
});

test('系統把畫面限在 30 格時不降級', () => {
  const d = device({ ...phone, hz: 30, cost: 9 }).board();
  d.run(60);
  assert.equal(d.level(), 'standard');
  assert(d.reads > 0 && d.reads < 40, `量了 ${d.reads} 次`);
});

test('短暫卡一下、換站、暫停、回地圖都不算慢', () => {
  const d = device({ ...phone, cost: () => 5 }).board();
  for (let i = 0; i < 6; i++) { d.run(4); d.wait(700); }
  assert.equal(d.level(), 'standard');
  for (const [on, off] of [
    [() => { d.frame.core90.changing = true; }, () => { d.frame.core90.changing = false; }],
    [() => { d.frame.core90.playing = false; }, () => { d.frame.core90.playing = true; }],
    [() => { d.shown = false; }, () => { d.shown = true; }],
    [() => d.hide(true), () => d.hide(false)]
  ]) {
    on(); d.cost = 40; d.run(15); d.cost = 5; off(); d.run(5);
    assert.equal(d.level(), 'standard');
  }
});

test('手機量過三次都夠快，下次上車才改用精細', () => {
  const d = device({ ...phone, cost: 5 }).board();
  d.run(30);
  assert.equal(d.local.getItem('trainmap-ride-quality-auto'), null);
  d.run(60);
  assert.equal(JSON.parse(d.local.getItem('trainmap-ride-quality-auto')).level, 'fine');
  assert.equal(d.level(), 'standard');
  assert.equal(d.frame.matchMedia('(pointer:fine)').matches, false);
  const reads = d.reads; d.run(60);
  assert.equal(d.reads, reads);
  assert.equal(d.leave().board().level(), 'fine');
  // 精細跑不動就退回標準，七天內不再試。
  d.cost = 30; d.run(15); d.cost = 5; d.run(100);
  assert.equal(d.level(), 'standard');
});

test('手機只是剛好夠用，就停在標準，不一直量', () => {
  const d = device({ ...phone, cost: 12 }).board();
  d.run(120);
  assert.equal(JSON.parse(d.local.getItem('trainmap-ride-quality-auto')).level, 'standard');
  assert(d.reads <= 8);
});

test('手動選的不會被自動改掉', () => {
  const d = device({ ...phone, cost: 60, local: box({ 'trainmap-ride-quality': 'fine' }) }).board();
  d.run(30);
  assert.equal(d.level(), 'fine');
  assert.equal(d.reads, 0);
});

test('看車窗時整頁當掉，下次改用較低的級別', () => {
  const crash = (options, expected) => {
    const d = device(options).board();
    const again = device({ ...options, local: d.local, session: d.session });
    assert.equal(again.board().level(), expected);
    // 一個月內都記得，不會每週再當一次。
    assert.equal(device({ ...options, local: d.local, session: again.leave().session, day: 29 }).board().level(), expected);
    assert.equal(device({ ...options, local: d.local, day: 31 }).board().level(), options.desktop ? 'fine' : 'standard');
  };
  crash(phone, 'light');
  crash(desk, 'standard');
  crash({ ...phone, local: box({ 'trainmap-ride-quality': 'fine' }) }, 'standard');
});

test('手機當掉過就記一個月，坐車時地圖只載那個系統；電腦不用', () => {
  const again = (options, end = () => {}) => {
    const d = device(options).board(); end(d);
    return day => device({ ...options, local: d.local, session: d.session, day }).top.RideQuality.lite;
  };
  assert.equal(device(phone).top.RideQuality.lite, false);
  assert.deepEqual([0, 29, 31].map(again(phone)), [true, true, false]);
  assert.equal(again(desk)(0), false);
  assert.equal(again(phone, d => d.leave())(0), false);
});

test('開列車說上次整頁當掉：分頁的記號沒了也調低一次，記號還在不重複調；電腦不動', () => {
  const told = (options, keep) => {
    const d = device(options).board(), next = device({ ...options, local: d.local, ...(keep && { session: d.session }) });
    const said = next.top.RideQuality.fell();
    return [said, next.board().level(), next.top.RideQuality.lite];
  };
  assert.deepEqual(told(phone, false), [true, 'light', true]);
  assert.deepEqual(told(phone, true), [true, 'light', true]);
  assert.deepEqual(told({ ...phone, local: box({ 'trainmap-ride-quality': 'fine' }) }, false), [true, 'standard', true]);
  assert.deepEqual(told(desk, false), [false, device(desk).board().level(), false]);
});

// index.html 檔頭：重開的這一頁要不要接回剛才那班車
test('只有車窗還開著就斷掉，或一分鐘內自己交接的，才接回剛才那班車', () => {
  const head = read('index.html').match(/const RIDE_RELAY = [\s\S]*?(?=<\/script>)/)[0];
  const at = 1.8e12, open = (relay, live, search = '') => {
    const session = box({ ...(relay && { 'trainmap-ride-relay': JSON.stringify(relay) }), ...(live && { 'trainmap-ride-quality-live': live }) });
    const window = {}; window.top = window;
    const page = { window, location: { search }, setTimeout() {}, sessionStorage: session, Date: { now: () => at }, JSON, document: { documentElement: { dataset: {}, classList: { add: c => { page.covered = c; } } }, getElementById: id => id === 'rideCover' ? {} : null } };
    vm.runInNewContext(head + '\nresult = [RIDE_RELAY?.sys, RIDE_LITE];', page);
    assert.equal(session.getItem('trainmap-ride-relay'), null); // 只用一次，不會一直重開
    return [...page.result, page.covered === 'ride-cover'];
  };
  const ride = { sys: 'krtc', home: {}, lite: true, crash: true, at: at - 6e5 };
  assert.deepEqual(open(ride, 'standard'), ['krtc', true, true]);
  assert.deepEqual(open(ride), [undefined, false, false]); // 正常下車或重新整理過
  assert.deepEqual(open({ ...ride, crash: false }, 'standard'), [undefined, false, false]); // 放太久
  assert.deepEqual(open({ ...ride, crash: false, at: at - 5e3 }), ['krtc', true, true]);
  assert.deepEqual(open({ ...ride, crash: false, lite: false, at: at - 5e3 }), ['krtc', false, false]); // 下車回完整地圖
  assert.deepEqual(open(null, 'standard'), [undefined, false, false]);
  // 點了別人分享的月台、列車：先蓋住地圖。換頁接手的那一頁不重來一次
  for (const link of ['?platform=R.%E5%9C%93%E5%B1%B1', '?t=10:00&join=tra_sched.1006.39536.now']) assert.deepEqual(open(null, null, link), [undefined, false, true]);
  assert.deepEqual(open({ ...ride, crash: false, lite: false, at: at - 5e3 }, null, '?platform=dali'), ['krtc', false, false]);
});

test('回地圖、切到背景、離開網頁都不算當掉', () => {
  for (const end of [d => d.leave(), d => d.hide(true), d => d.top.dispatchEvent(new Event('pagehide'))]) {
    const d = device(phone).board();
    assert.notEqual(d.session.data.size, 0);
    end(d);
    assert.equal(d.session.data.size, 0);
    assert.equal(device({ ...phone, local: d.local, session: d.session }).board().level(), 'standard');
  }
});

test('顯示卡斷線就回地圖，下次重新載入；背景或留著的車窗斷線不降級', () => {
  const lost = d => d.frame.document.dispatchEvent(new Event('webglcontextlost'));
  const seen = device(phone).board(); lost(seen);
  assert.equal(seen.riding, false);
  assert.match(seen.toast, /再點一次/);
  assert.equal(seen.top.RideQuality.stale(seen.frame), true);
  assert.equal(seen.board().level(), 'light');
  const behind = device(phone).board(); behind.hide(true); lost(behind); behind.hide(false);
  assert.equal(behind.riding, false);
  assert.equal(behind.top.RideQuality.stale(behind.frame), true);
  assert.equal(behind.board().level(), 'standard');
  const woke = device(phone).board(); woke.hide(true); woke.hide(false); woke.run(1); lost(woke);
  assert.equal(woke.riding, false);
  assert.equal(woke.board().level(), 'standard');
  woke.hide(true); woke.hide(false); woke.run(6); lost(woke);
  assert.equal(woke.board().level(), 'light');
  const kept = device(phone).board(); kept.leave(); lost(kept);
  assert.equal(kept.toast, undefined);
  assert.equal(kept.top.RideQuality.stale(kept.frame), true);
  assert.equal(kept.board().level(), 'standard');
});

test('橫拿時放不下儀表，改用角落小地圖也能上車', () => {
  const why = '可見範圍內無合用儀表';
  for (const root of ['ride/tra', 'ride/all']) {
    assert.ok(read(`${root}/runtime/trip/c15m-display.mjs`).includes(`fail:'${why}'`), root);
    assert.ok(read(`${root}/runtime/trip/c15m-ride.mjs`).includes(`screen.why==='${why}'`), root);
  }
});

test('回地圖後保留的車窗，級別不合才重新載入', () => {
  const { local, top, frame } = device(phone).board();
  const stale = level => { local.setItem('trainmap-ride-quality', level); return device({ ...phone, local }).top.RideQuality.stale(frame); };
  assert.equal(top.RideQuality.stale(frame), false);
  assert.deepEqual(['standard', 'smooth', 'light', 'fine'].map(stale), [false, false, true, true]);
});

test('儲存空間被瀏覽器關掉時照樣能上車', () => {
  const blocked = { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }, removeItem() { throw Error('blocked'); } };
  const d = device({ ...phone, cost: 30, local: blocked, session: blocked }).board();
  d.run(20);
  assert.equal(d.level(), 'light');
});

test('網站的接點都在', () => {
  assert.match(read('index.html'), /for \(const name of \[[^\]]*'quality'[^\]]*'explore'[^\]]*\]\)/);
  for (const dir of ['ride/', 'ride/tra/', 'ride/all/']) {
    const view = read(dir + 'view.js');
    assert.match(view, /parent\.RideQuality\?\.attach\(window\)/, dir);
    assert(view.indexOf('RideQuality') < view.indexOf('history.replaceState'), dir);
    assert.match(read(dir + 'runtime/modules/motion/lean.js'), /rideQuality\?\.leaf/, dir);
  }
  // 車內小地圖是文字，不跟著車窗降解析度。
  for (const file of ['ride/runtime/modules/screens/mm/mm22-ui.js', 'ride/tra/runtime/modules/screens/mm/mm22-ui.js', 'ride/all/runtime/modules/screens/mm/mm22-ui.js', 'ride/tra/runtime/trip/c15m-display.mjs', 'ride/all/runtime/trip/c15m-display.mjs']) {
    const all = read(file).match(/devicePixelRatio/g).length, own = read(file).match(/window\.rideScreenRatio\s*\?\?\s*devicePixelRatio/g)?.length;
    assert.equal(own, all, file);
  }
  // 轉接頁的這條標頭跟地圖頁不同，瀏覽器才會換程序、把舊頁的記憶體還給手機。
  assert.match(read('_headers'), /\n\/ride\/relay\/\n(?: {2}.*\n)*? {2}Cross-Origin-Opener-Policy: same-origin\n/);
  assert(!/Cross-Origin-Opener-Policy/.test(read('_headers').replace(/\n\/ride\/relay\/\n(?: {2}.*\n)*/, '')), '地圖頁不能有一樣的標頭');
  const entry = read('ride/entry.js');
  assert.match(entry, /RideQuality\?\.stale\(/);
  assert.match(entry, /classList\.add\('show'\)/); // 看得到車窗才量速度
  assert.match(read('ride/explore.js'), /RideQuality\?\.mount\(/);
});

test('網路慢的時候，檔案還一直進來就繼續等', () => {
  // 每 gap 秒進來一個檔，共 files 個；回傳幾秒放棄（沒放棄就是 null）
  const wait = (gap, files) => {
    const d = device(), from = d.now, win = { performance: { setResourceTimingBufferSize() {}, getEntriesByType: () => Array(Math.min(files, Math.floor((d.now - from) / 1000 / gap))) } };
    for (let s = 0; s < 400; s++, d.wait(1000)) if (!d.top.RideQuality.waiting(win, from, 45000)) return s;
    return null;
  };
  assert(wait(1, 10) >= 45 && wait(1, 10) <= 47);      // 早就停住的：第一段等完就放棄
  const slow = wait(20, 6);                            // 慢但一直在載，120 秒進完：那之後 30 秒才放棄
  assert(slow >= 149 && slow <= 152, String(slow));
  assert.equal(wait(14, 99), 181);                     // 一直載不完：三分鐘
  const d = device(); assert(d.top.RideQuality.waiting(null, 0, 45000)); d.wait(50000); assert(!d.top.RideQuality.waiting(null, 0, 45000)); // 視窗還沒有的時候也會停
});

console.log(`列車視角畫質分級通過：${passed} 項`);
