// BASE=http://127.0.0.1:5179 node scripts/verify_ride_cab_page.mjs
// 在真的頁面逐班抽驗：進了台鐵列車視角之後，車窗畫出來的本車與鄰車，跟地圖同一瞬間差多少、有沒有互相穿過。
// 每一個畫格都量，量的是畫面上那些車廂的位置，不是排班的結果。班次由當天班表自動挑：
// 每條線兩個方向各一班，加上幾個車多的車站與幹線，情境有行駛、停站、通過、始發前、終到前、誤點、誤點跳一分鐘、
// 在停車點比站界早的車站換場景、單線會車（對向車晚到，都照自己的時刻開會在單線中間碰頭；一定要有一班停在有別股的地方，等另一班整列過去）。
//   --cases=60  --from=0  --take=6  --case=字串   抽幾班、從第幾班開始、只跑幾班、只跑名稱含這個字的
//   --loop                                   只驗山海號 8888、平原號 8889：一天四程，各程輪流驗行駛、停站、讓車、通過、始發前、終到前
//   --hold=6                                 每班看幾秒：前 2 秒一倍速，之後四倍速
//   --engine=webkit  --size=390x844  --theme=dark   換引擎、尺寸（寬度小於 768 當手機）、深色
//   --list  --shots=資料夾  --json=檔案       只列出班次、每班存一張圖、把量到的數字存檔
//   --swaps  --jobs=3                        改成把沿途每一個換場景的地方都走一次（全台約 500 處，兩個分頁約 35 分鐘），量停頓與位置
// 量到一半遇到官方誤點更新（地圖上的車瞬間換位置），改量車窗多久接上，不算誤差。
// 整天每一班用 verify_ride_cab_day.mjs 離線掃，進出過場用 verify_ride_enter.mjs。
import fs from 'node:fs';
import { chromium, webkit } from 'playwright';

const base = new URL(process.env.BASE || 'http://127.0.0.1:5179');
const arg = (name, fallback) => process.argv.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const count = +arg('cases', 60), first = +arg('from', 0), only = arg('case', ''), hold = +arg('hold', 6), shots = arg('shots', '');
const [width, height] = arg('size', '1280x800').split('x').map(Number), mobile = width < 768;
const LIMIT = { own: 20, near: 30, speed: 12, jump: 3, slide: 1.2, land: 3000 };   // 公尺；speed 是 km/h，land 是誤點跳動後幾毫秒內要接上
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

async function open(browser) {
  const context = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, locale: 'zh-TW', timezoneId: 'Asia/Taipei', colorScheme: arg('theme', 'light') });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 240)));
  page.on('console', m => { if (/^(鄰車車身|行車資料)/.test(m.text())) errors.push(m.text().slice(0, 240)); });
  // 素材站只允許正式網域跨來源讀取，本機由測試程式代抓。
  await page.route('https://tiles.railisland.tw/**', async route => {
    try { const a = await route.fetch({ timeout: 20000 }); await route.fulfill({ response: a, headers: { ...a.headers(), 'access-control-allow-origin': '*' } }); }
    catch { await route.abort().catch(() => {}); }
  });
  await page.addInitScript(() => { if (top === window) localStorage.setItem('trainmap-howto-seen', '1'); });
  await page.goto(`${base.origin}/?g=all&opening=0&lang=zh-TW&t=10:00`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.S21Rail && window.RideTransport && window.RideFeed && window.railIslandPhysical?.protectTracks &&
    state.trains?.some(t => t.sys === 'tra_sched'), null, { timeout: 90000 });
  await page.evaluate(install);
  await sleep(500);
  return { context, page, errors };
}

// ── 挑班次 ──
function choose(count) {
  const LINES = { 'west-north': '縱貫線北段', mountain: '山線', coast: '海線', 'west-south': '縱貫線南段', chengzhui: '成追線', pingtung: '屏東線', 'south-link': '南迴線', taitung: '臺東線', 'north-link': '北迴線', yilan: '宜蘭線',
    pingxi: '平溪線', shenao: '深澳線', neiwan: '內灣線', liujia: '六家線', jiji: '集集線', shalun: '沙崙線' };
  const BUSY = ['七堵', '潮州', '高雄', '富里', '北湖', '新竹', '樹林', '臺北', '臺中'], TRUNK = ['west-north', 'west-south', 'mountain', 'coast', 'yilan', 'north-link', 'taitung', 'pingtung', 'south-link'];
  const EARLY = 19800, LATE = 84600, rows = [], used = new Set(), same = (a, b) => a.replace('台', '臺') === b;
  const all = state.trains.filter(t => t.sys === 'tra_sched' && !t.stops._prevNight && !t.loop && !t._cancelled && t.stops.length > 1).map(tr => ({ tr, plan: S21Trips.make(tr) })).filter(o => o.plan?.parts.length)
    .sort((a, b) => +a.tr.train - +b.tr.train);
  const fine = sec => sec > EARLY && sec < LATE;
  // 某班車在某段線上，各種情境的時刻；沒有就回 undefined
  const when = {
    行駛: (s, a, b) => { let best; for (let i = a; i < b; i++) if (!best || s[i + 1].arrSec - s[i].depSec > best[1]) best = [(s[i + 1].arrSec + s[i].depSec) / 2, s[i + 1].arrSec - s[i].depSec]; return best?.[0]; },
    停站: (s, a, b) => { for (let i = a + 1; i < b; i++) if (s[i].stop !== false && s[i].depSec - s[i].arrSec >= 45) return s[i].arrSec + 20; },
    通過: (s, a, b) => { for (let i = a + 1; i < b; i++) if (s[i].stop === false) return s[i].arrSec - 8; },
    始發前: (s, a) => a === 0 ? s[0].depSec - 45 : undefined,
    終到前: (s, a, b) => b === s.length - 1 ? s[b].arrSec - 25 : undefined
  };
  when.誤點 = when.誤點跳動 = when.行駛;
  function add(line, kind, step) {
    const list = [];
    for (const { tr, plan } of all) {
      if (used.has(tr.train)) continue;
      const s = tr.stops, name = n => s.findIndex(x => x.name === n);
      for (const p of plan.parts) if (p.line === 'tra-' + line) {
        const a = name(p.from), b = name(p.to), sec = a >= 0 && b > a && when[kind](s, a, b);
        if (fine(sec)) list.push({ tr, sec });
      }
    }
    const x = list[(step * 37 + 11) % Math.max(1, list.length)];
    if (!x) return false;
    used.add(x.tr.train); rows.push({ line, name: `${LINES[line.slice(0, -2)] || line}${line.endsWith('a') ? '去' : '回'}`, kind, train: String(x.tr.train), sec: Math.round(x.sec) });
    return true;
  }
  const kinds = ['行駛', '停站', '通過', '誤點', '始發前', '終到前', '誤點跳動'], lines = Object.keys(LINES).flatMap(l => [l + '-a', l + '-b']);
  lines.forEach((l, i) => { for (let k = 0; k < kinds.length && !add(l, kinds[(i + k) % kinds.length], i); k++); });
  // 車多的車站：挑前後兩分鐘內最多班車停靠的那一班
  for (const n of BUSY) {
    const here = all.flatMap(({ tr }) => tr.stops.filter(s => same(s.name, n) && fine(s.arrSec)).map(s => ({ tr, sec: s.arrSec })));
    const best = here.filter(o => !used.has(o.tr.train)).map(o => ({ ...o, n: here.filter(q => Math.abs(q.sec - o.sec) < 120).length })).sort((a, b) => b.n - a.n)[0];
    if (best) { used.add(best.tr.train); rows.push({ line: '', name: n, kind: '車多', train: String(best.tr.train), sec: best.sec - 15 }); }
  }
  // 地圖停車點比車窗站界早的車站：換場景時車頭還在站界之前，停靠與通過各一班
  for (const [n, line] of [['平鎮', 'west-north-a'], ['汐科', 'west-north-b'], ['臺南', 'west-south-b']]) for (const stop of [true, false]) {
    const x = all.flatMap(({ tr, plan }) => plan.parts.filter(p => p.line === 'tra-' + line).flatMap(p => {
      const at = k => tr.stops.findIndex(s => s.name === k), i = tr.stops.findIndex(s => same(s.name, n)), s = tr.stops[i];
      return i > at(p.from) && i < at(p.to) && (s.stop !== false) === stop && fine(s.depSec) && !used.has(tr.train) ? [{ tr, sec: s.depSec - 7 }] : [];
    }));
    const o = x[Math.floor(x.length / 2)];
    if (o) { used.add(o.tr.train); rows.push({ line, name: n, kind: stop ? '停靠換景' : '通過換景', train: String(o.tr.train), sec: Math.round(o.sec) }); }
  }
  // 單線會車：班表上對向車比本車離站早到，讓它晚到，照各自的時刻就會在這一段的中間碰頭。對方出來的那一站要有第二股可以停。單號、雙號各一班，從開車前看到會過
  const runs = new Map(), meets = [];
  for (const { tr } of all) tr.stops.slice(1).forEach((s, i) => { const k = tr.stops[i].name + '|' + s.name; if (!runs.has(k)) runs.set(k, []); runs.get(k).push([tr, i]); });
  for (const [k, list] of runs) {
    const [from, to] = k.split('|'), loops = state.overtakeTracks?.[overtakeStationKey(to)]?.dirs; if (state.trackSections?.[traSectionKey(from, to)]?.tracks !== 1 || !Object.values(loops || {}).some(v => v.length > 1)) continue;
    for (const [tr, i] of list) for (const [other, j] of runs.get(to + '|' + from) || []) {
      const s = tr.stops, o = other.stops, gap = s[i].depSec - o[j + 1].arrSec, there = s[i + 1].arrSec - s[i].depSec, back = o[j + 1].arrSec - o[j].depSec;
      if (s[i].stop !== false && fine(s[i].depSec) && gap > 0 && gap <= 120 && there > 150 && there < 270) meets.push({ tr, name: from, other: String(other.train), late: Math.round(gap + (there + back) / 2), sec: s[i].depSec - 20, span: there + 70 });
    }
  }
  for (const odd of [0, 1]) {
    const list = meets.filter(m => +m.tr.train % 2 === odd && !used.has(m.tr.train)), m = list[list.length >> 1]; if (!m) continue;
    used.add(m.tr.train); rows.push({ line: '', name: m.name, kind: '單線會車', train: String(m.tr.train), sec: Math.round(m.sec), other: m.other, late: m.late, span: m.span });
  }
  for (let i = 0; rows.length < count && i < 200; i++) add(TRUNK[i % TRUNK.length] + (i % 2 ? '-b' : '-a'), kinds[(i * 3 + 1) % kinds.length], i + 5);
  return rows.slice(0, count);
}

// 每一個換場景的地方（前一站間 → 後一站間）都要走到，挑最少的班次
function cover() {
  const list = state.trains.filter(t => t.sys === 'tra_sched' && !t.stops._prevNight && !t.loop && !t._cancelled && t.stops.length > 2).map(tr => {
    const legs = (S21Trips.make(tr)?.parts || []).flatMap(p => Array.from({ length: p.last - p.first + 1 }, (_, i) => `${p.line}/${p.first + i}`));
    return { train: String(tr.train), keys: legs.slice(1).map((k, i) => `${legs[i]}>${k}`) };
  });
  const left = new Set(list.flatMap(x => x.keys)), out = [];
  while (left.size) {
    let best = null, most = 0;
    for (const x of list) { const n = x.keys.filter(k => left.has(k)).length; if (n > most) { most = n; best = x; } }
    const todo = best.keys.flatMap((k, i) => left.delete(k) ? [i + 1] : []);
    for (let i = 0; i < todo.length; i += 12) out.push({ train: best.train, todo: todo.slice(i, i + 12) });
  }
  return out;
}

// 山海號、平原號：兩班各四程（含跨午夜的那一程），每一程輪流挑三種情境
function loops() {
  const when = {
    行駛: s => { let k = 0; s.forEach((x, i) => { if (i + 1 < s.length && s[i + 1].arrSec - x.depSec > s[k + 1].arrSec - s[k].depSec) k = i; }); return (s[k].depSec + s[k + 1].arrSec) / 2; },
    停站: s => { const x = s.slice(1, -1).filter(x => x.stop); return x[x.length >> 1]?.arrSec + 20; },
    讓車: (s, tr) => { // 開到那一刻，它停在不停靠的站等真車
      for (let t = s[0].depSec + 600; t < s.at(-1).arrSec; t += 180) {
        setSimSec(t % 86400); updateBlockHolds(); const L = S21Loop.runs.get(tr);
        if (L && !L.m && L.lim && !L.lim.m && L.lim.i === L.i && L.lim.k === L.k && railIslandPhysical.record(L.trips[L.i]).stops[L.k].stop === false) return t;
      }
    },
    通過: s => { const x = s.filter(x => !x.stop && x.arrSec === x.depSec); return x[x.length >> 1]?.arrSec - 8; },
    始發前: s => s[0].depSec - 30, 終到前: s => s.at(-1).arrSec - 25
  }, kinds = Object.keys(when), rows = [];
  for (const tr of state.trains.filter(t => t.loop)) S21Loop.trips(tr).forEach(({ stops }, i) => { for (const k of [0, 1, 2]) {
    const kind = kinds[(i % 2 * 3 + k + (tr.train === '8889' ? 3 : 0)) % 6], sec = when[kind](stops, tr);
    if (Number.isFinite(sec)) rows.push({ name: `${tr.loopName}往${stops.at(-1).name}`, kind, train: String(tr.train), sec: Math.round(sec) % 86400 });
  } });
  return rows;
}

// ── 量測：裝在地圖頁，跟著車窗的畫格跑 ──
function install() {
  // 經緯度 → TWD97 二度分帶。不用車窗那一份換算，兩邊各算各的才對得出錯
  const tm2 = (lon, lat) => {
    const M = 6378137, F = 1 / 298.257222101, r = Math.PI / 180, e2 = F * (2 - F), ep = e2 / (1 - e2), k0 = .9999, la = lat * r, s = Math.sin(la), co = Math.cos(la), t = Math.tan(la), N = M / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep * co * co, A = (lon - 121) * r * co;
    const m = M * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * la - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * la) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * la) - 35 * e2 ** 3 / 3072 * Math.sin(6 * la));
    return [k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep) * A ** 5 / 120) + 250000, k0 * (m + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep) * A ** 6 / 720))];
  };
  const key = tr => String(tr.train) + (tr.stops._prevNight ? '*' : ''), cab = () => RideTransport.snapshot()?.frame.contentWindow;
  // 兩個長方形有沒有疊在一起（平面）
  const apart = (p, q) => [p, q].some(o => [[o.fx, o.fz], [-o.fz, o.fx]].some(([x, z]) => {
    const reach = b => Math.abs(b.fx * x + b.fz * z) * b.half + Math.abs(-b.fz * x + b.fx * z) * b.side; return Math.abs((p.x - q.x) * x + (p.z - q.z) * z) > reach(p) + reach(q); }));
  let run = null;
  // 誤點一更新，地圖上的車就瞬間換位置，車窗要等下一包才知道。回傳這班車多少毫秒前換過。環島列車到折返站、換成下一程也算，車頭會換邊
  const hopped = (o, now) => { const v = liveDelaySec(o), way = o.loop ? S21Loop.trip(o) : o, h = run.late.get(o) || { v, way, at: -Infinity }; if (Math.abs(v - h.v) > 1.5 || way !== h.way) h.at = now; h.v = v; h.way = way; run.late.set(o, h); return now - h.at; };
  const top = (o, k, v, note) => { if (!(o[k]?.v >= v)) o[k] = { v: Math.round(v * 100) / 100, note }; };
  function frame(w) {
    const core = w.core90, trip = core.trip, f = w.trip23?.feed, conv = w.meet90?.convoy, out = run.out;
    if (!f || !conv || core.changing || !w.ride.cam90) { out.skipped++; return; }
    const now = w.performance.now(), me = run.tr, eng = railIslandPhysical, len = eng.formationLengthM(me), cam = w.ride.cam90;
    // 停著等的車，落後秒數跟著地圖時刻長；車窗的時鐘走在前面的時候，拿它去問地圖會問到前面去
    const sec = f.hold() ? state.simSec : f.at(now), g = trainPos(me, sec);
    if (!g) { out.skipped++; return; }
    out.frames++; if (run.at) out.gap = Math.max(out.gap || 0, Math.round(now - run.at)); run.at = now; out.from ??= sec; out.span = Math.round((sec - out.from) * 10) / 10;
    // 本車：車窗鏡頭與地圖車頭
    // 地圖的路徑只到終點站的停車位置，停妥時車頭會在路徑外面，照最後的方向延長
    const spot = m => { const c = g.route.path.at(m).coordinate; return tm2(c[0], c[1]); }, on = m => { const e = Math.max(0, Math.min(g.route.path.length, m)), p = spot(e); if (e === m) return p; const s = Math.sign(m - e), q = spot(e - s * 5); return p.map((v, i) => v + (v - q[i]) / 5 * Math.abs(m - e)); };
    const head = on(g.chainageM + len / 2), mid = on(g.chainageM), dir = [head[0] - mid[0], head[1] - mid[1]], L = Math.hypot(...dir) || 1, d = [cam.x - head[0], cam.z - head[1]], along = (d[0] * dir[0] + d[1] * dir[1]) / L, cross = (d[0] * dir[1] - d[1] * dir[0]) / L;
    out.first ??= { along: Math.round(along * 10) / 10, cross: Math.round(cross * 10) / 10 };
    // 誤點跳動的時候，地圖上的車是瞬間換位置的；車窗留住畫面再淡接過去，另外記多久接上
    const since = hopped(me, now), calm = since > 4000; if (!calm && Math.abs(along) > 20) out.land = Math.round(since); else top(out, 'own', Math.abs(along), Math.round(sec));
    top(out, 'cross', Math.abs(cross), Math.round(sec)); top(out, 'clock', Math.abs(sec - state.simSec), Math.round(sec));
    // 車速：這一秒多裡（快轉時照倍數加長）地圖上的車實際走了多遠，跟車窗顯示的車速平均比
    const v = trip.clock(core.t).v, here = trainPos(me, state.simSec), way = run.way ??= []; if (!calm || here?.route !== way.at(-1)?.route) way.length = 0;
    if (here) way.push({ s: state.simSec, route: here.route, m: here.chainageM, v }); const span = 1.2 * Math.max(1, f.rate); while (way.length > 1 && way[1].s <= state.simSec - span) way.shift();
    const t = state.simSec - way[0]?.s; if (t >= span && t < span + 1.8) top(out, 'speed', Math.abs(way.reduce((a, x, i) => a + (i ? (x.v + way[i - 1].v) / 2 * (x.s - way[i - 1].s) : 0), 0) / t - (here.chainageM - way[0].m) / t * 3.6), Math.round(sec));
    // 誤點沒有變，本車在車窗裡的紀錄就要一直接著走；斷掉一次，旁邊的車就會整個重新安排一次
    const rev = conv.state.get(key(me))?.rev; if (run.rev != null && rev !== run.rev && calm) out.redo++; run.rev = rev;
    const was = run.was, gone = was && was.leg === core.leg && now - was.now < 250 && Math.abs(core.t - was.t) < 2;
    if (calm && gone) top(out, 'jump', Math.max(0, Math.hypot(cam.x - was.x, cam.z - was.z) - Math.max(v, was.v) / 3.6 * Math.max(core.t - was.t, 0)), Math.round(sec));
    run.was = { now, t: core.t, leg: core.leg, x: cam.x, z: cam.z, v, cars: new Map() };
    // 畫面上的每一節車廂；本車用鋪在本線上的一串長方形代表
    const st = trip.style, eye = trip.clock(core.t).s, boxes = [];
    for (let r = eye - 10; r > eye - len; r -= 20) { const c = st.crossSection(r); boxes.push({ key: '本車', x: c.x, y: c.y, z: c.z, fx: -c.sn, fz: -c.cs, half: 9.5, side: 1.4 }); }
    const seen = new Set();
    for (const c of w.meet90.bodies || []) {
      // 提早、延後或停著等的車，跟它排定該在的那一刻比；提早到終點站的停在那裡，跟終點的位置比。at 是車窗畫這一格時用的時刻：畫面卡一下時，量測的時鐘會走在前面
      const tr = w.meet90.map.get(c.key), o = run.trains.get(c.key), at = conv.state.get(c.key)?.now ?? sec, spots = o ? (c.shift > 0 && !c.v ? [c.shift, 0] : [c.shift]).map(v => { while (v > 0 && !trainPos(o, at + v)) v--; return trainPos(o, at + v); }).filter(Boolean) : []; seen.add(c.key);
      if (c.shift) out.shifted[c.key] = Math.round(c.shift); if ((c.wait || f.hold()) && c.a > eye && c.a < eye + 900 && tr?.group?.visible) out.waited[c.key] = 1; if (out.waited[c.key] && c.b < eye - len) out.passed[c.key] = 1;
      if (tr?.built && tr.group.visible) tr.made.cars.forEach((p, i) => { const e = p.object.matrix.elements; if (p.object.visible) boxes.push({ key: c.key, x: e[12], y: e[13], z: e[14], fx: e[8], fz: e[10], half: tr.model.parts[i].bodyLengthM / 2 - .1, side: tr.model.widthM / 2 - .05 }); });
      // 剛到終點的車，地圖先收掉，車窗要等下一包（0.2 秒一包）才知道
      if (spots.length) run.had.set(c.key, now); else { if (now - (run.had.get(c.key) ?? -Infinity) > 250) out.extra[c.key] = Math.round(sec); continue; }
      const m = (c.front + c.rear) / 2, lat = c.lat(m), s = conv.section(m), just = hopped(o, now) < 1000; if (lat == null || !c.inside(m)) continue; if (just) continue; run.was.cars.set(c.key, { lat: c.lat, m, v: c.v * c.way, at });
      const far = Math.min(...spots.map(q => { const e = tm2(q.lon, q.lat), u = [s.E + s.cs * lat - e[0], s.N + s.sn * lat - e[1]]; return Math.abs(-u[0] * s.sn + u[1] * s.cs); }));
      if (c.move) top(out.moved, c.key, far, Math.round(c.move)); else top(out.near, c.key, far, Math.round(sec));
      // 換股不能在眼前發生：同一個里程上，前後兩格的橫距要連續
      const old = was?.cars?.get(c.key); if (gone && old && c.a < eye + 900 && c.b > eye - 420) {
        const then = old.lat(m), nowAt = c.lat(m); if (then != null) top(out, 'slide', Math.abs(nowAt - then), `${c.key}@${Math.round(sec)}`);
        // 前進也要連續：這一格走的距離要跟它的車速對得上
        top(out, 'hop', Math.abs(m - old.m - (old.v + c.v * c.way) / 2 * (at - old.at)), `${c.key}@${Math.round(sec)}`);
      }
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const p = boxes[i], q = boxes[j]; if (p.key !== q.key && Math.abs(p.y - q.y) < 3.5 && Math.hypot(p.x - q.x, p.z - q.z) < 24 && !apart(p, q)) out.hits[p.key + '×' + q.key] ??= Math.round(sec); }
    // 地圖上在本車附近的車，車窗裡都要有：地圖位置投影到車窗的本線
    // 誤點一更新，地圖上的車瞬間換位置，車窗要等下一包才知道；本車跳走時畫面還留在原地，接上以後才比
    if (now - (run.checked || 0) < 400) return; run.checked = now; for (const o of run.trains.values()) hopped(o, now); if (since < 1000 || !calm && Math.abs(along) > 20) return;
    const line = []; for (let r = eye - 380; r <= eye + 860; r += 20) if (r > -1100) line.push([r, conv.section(r)]);
    for (const [k, o] of run.trains) {
      if (o === me) continue; const q = trainPos(o, sec); if (!q?.physical || Math.abs(q.lat - g.lat) > .02 || Math.abs(q.lon - g.lon) > .02) continue;
      const e = tm2(q.lon, q.lat); let best = null; for (const [r, s] of line) { const x = Math.hypot(e[0] - s.E, e[1] - s.N); if (!best || x < best[0]) best = [x, r, s]; }
      const [, r, s] = best, lat = (e[0] - s.E) * s.cs + (e[1] - s.N) * s.sn; if (r === line[0][0] || r === line.at(-1)[0] || Math.abs(lat) > 30 || trip.kind(r) === 2 || trip.kind(eye) === 2) continue;
      if (hopped(o, now) < 1000) continue; const tr = w.meet90.map.get(k); out.around[k] = Math.round(lat);
      if (!seen.has(k)) { if (!conv.traffic.shiftAt(k, sec)) out.missing[k] = Math.round(sec); } else if (!tr?.built) { if (out.frames < 3) out.bare++; else if (now - run.start > 4000) out.missing[k] = '車身沒好'; }
    }
  }
  window.__cab = {
    start(no) {
      const tr = state.followTrain, w = cab(), trains = new Map(state.trains.filter(t => t.sys === 'tra_sched' && !t._cancelled && !t.loop).map(t => [key(t), t]));
      run = { tr, trains, late: new Map(), had: new Map(), start: w.performance.now(), out: { train: no, frames: 0, skipped: 0, bare: 0, redo: 0, near: {}, moved: {}, shifted: {}, waited: {}, passed: {}, extra: {}, missing: {}, around: {}, hits: {}, fail: '' } };
      const mine = run, tick = () => { if (run !== mine || !cab()) return; try { frame(w); } catch (e) { mine.out.fail = String(e.stack || e).slice(0, 300); return; } w.requestAnimationFrame(tick); };
      w.requestAnimationFrame(tick);
    },
    // 本車跳到晚 5 分，眼前的鄰車各再晚 1 分
    shift() { for (const c of cab().meet90.bodies || []) { const o = run.trains.get(c.key); if (o) late.set(o, liveDelaySec(o) + 60); } late.set(run.tr, 300); },
    stop() { const o = run?.out; run = null; return o; }
  };
  // 誤點由測試給：這班車多晚幾秒，地圖與車窗讀的是同一個函式
  const real = liveDelaySec, late = window.__late = new Map();
  window.liveDelaySec = tr => late.get(tr) ?? real(tr);
}

// ── 逐班 ──
// ── 把每一個換場景的地方都走一次 ──
async function swaps() {
  const one = await launch(), y = await open(one), list = (await y.page.evaluate(cover)).filter(c => !only || c.train === only.replace('次', '')).slice(first, first + +arg('take', 999)), bad = [], gaps = []; await one.close();
  console.log(`${list.length} 段、${list.reduce((n, c) => n + c.todo.length, 0)} 處換場景`);
  await Promise.all(Array.from({ length: +arg('jobs', 3) }, async () => {
    for (let c; (c = list.shift());) {
      const browser = await launch(); let x = null;
      try {
        x = await open(browser); const { page, errors } = x, all = [];
        const ok = await page.evaluate(({ train, todo }) => {
          const tr = state.trains.find(t => t.sys === 'tra_sched' && String(t.train) === train && !t.stops._prevNight); __late.clear(); setPlaying(true);
          setSimSec(Math.max(1, tr.stops[todo[0]].arrSec - 20)); setFollow(tr, false, false, { keepNow: true }); return !!S21Rail.map(tr) && RideTransport.enter();
        }, c);
        if (!ok) throw Error('進不了車窗');
        for (const i of c.todo) {
          const seen = errors.length, r = await page.evaluate(async ([train, i]) => {
            const w = RideTransport.snapshot().frame.contentWindow, trip = w.trip23, wait = ms => new Promise(ok => setTimeout(ok, ms)), l = trip.legs[i], name = `${trip.legs[i - 1].a.name}→${l.a.name}→${l.b.name}`;
            const until = async (ms, f) => { for (const end = performance.now() + ms; performance.now() < end;) { if (f()) return true; await wait(40); } return false; };
            // 先停在換場景前 3 秒，等下一段與旁邊的車像平常搭車一樣備好了再走
            RideTransport.seek(l.a.depSec + l.start - 3); RideTransport.play(false);
            if (!await until(20000, () => trip.step.index === i - 1 && !trip.seeking && !w.core90.changing && w.N90?.ready && w.N90.key === l.key && !w.meet90.pending)) return { name, why: '前一段或下一段備不好' };
            await wait(300); RideTransport.play(true);
            __cab.start(train); const ok = await until(15000, () => trip.step.index === i && !w.core90.changing); await wait(500); const out = __cab.stop();
            return { name, why: ok ? '' : '沒有換過去', gap: out.gap, own: out.own, hits: Object.keys(out.hits), missing: Object.keys(out.missing), fail: out.fail };
          }, [c.train, i]);
          all.push(r); gaps.push([r.gap || 0, `${r.name} ${c.train}次`]);
          const why = [r.why, r.fail, r.own?.v > LIMIT.own && `本車差 ${r.own.v} m`, r.hits?.length && '穿車 ' + r.hits.join('、'), r.missing?.length && '少了車 ' + r.missing.join('、'), ...errors.slice(seen).map(e => '頁面錯誤 ' + e)].filter(Boolean);
          if (why.length) { bad.push(r.name); console.log(`未過  ${c.train}次 ${r.name}：${why.join('；')}`); }
          if (r.why) break;
        }
        console.log(`${c.train}次 走了 ${all.length} 處，最長停頓 ${Math.max(...all.map(r => r.gap || 0))} ms，本車最多差 ${Math.max(...all.map(r => r.own?.v || 0))} m`);
      } catch (e) { bad.push(c.train); console.log(`未過  ${c.train}次：${String(e).slice(0, 200)}`); }
      await Promise.race([browser.close(), sleep(8000)]);
    }
  }));
  gaps.sort((a, b) => b[0] - a[0]);
  console.log(`\n${gaps.length} 處換場景，${bad.length} 處未過｜停頓中位 ${gaps[gaps.length >> 1]?.[0]} ms、超過 100 ms ${gaps.filter(g => g[0] > 100).length} 處；最長：${gaps.slice(0, 8).map(g => `${g[1]} ${g[0]} ms`).join('、')}`);
  process.exit(bad.length ? 1 : 0);
}

const engine = arg('engine', 'chromium'), launch = () => engine === 'webkit' ? webkit.launch({ headless: true }) : chromium.launch({ channel: 'chrome', headless: true });
const worst = o => Object.entries(o).sort((a, b) => b[1].v - a[1].v)[0];
const clock = s => [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
if (process.argv.includes('--swaps')) await swaps();
let browser = await launch(), x = await open(browser);
const cases = (await (process.argv.includes('--loop') ? x.page.evaluate(loops) : x.page.evaluate(choose, count))).map((c, i) => ({ ...c, i, label: `${String(i).padStart(2)} ${c.name} ${c.train}次 ${c.kind} ${clock(c.sec)}` })).filter(c => c.i >= first && c.label.includes(only)).slice(0, +arg('take', 999));
if (process.argv.includes('--list')) { cases.forEach(c => console.log(c.label)); console.log(`共 ${cases.length} 班`); process.exit(0); }
if (shots) fs.mkdirSync(shots, { recursive: true });
const rows = [];
for (const c of cases) {
  const { page, errors } = x, from = errors.length, bad = []; let out = null, took = 0;
  try {
    const ready = await page.evaluate(({ train, sec, kind, other, late }) => {
      const tr = state.trains.find(t => t.sys === 'tra_sched' && String(t.train) === train && !t.stops._prevNight); __late.clear(); if (/^誤點/.test(kind)) { __late.set(tr, 240); sec += 240; }
      if (other) __late.set(state.trains.find(t => t.sys === 'tra_sched' && String(t.train) === other && !t.stops._prevNight), late);
      // 上一班開到終點會自動暫停，先把時鐘打開
      setPlaying(true); setSimSec(sec); setFollow(tr, false, false, { keepNow: true }); return !!S21Rail.map(tr);
    }, c);
    if (!ready) throw Error('地圖說這班車不能上車');
    await sleep(300); const t0 = Date.now(), ok = await page.evaluate(() => RideTransport.enter()); took = Date.now() - t0; if (!ok) throw Error('進不了車窗');
    await page.evaluate(no => __cab.start(no), c.train); await sleep(Math.min(2, hold) * 1000);
    if (c.kind === '誤點跳動') await page.evaluate(() => __cab.shift());
    if (hold > 2) { if (c.kind !== '誤點跳動') await page.evaluate(() => RideTransport.rate(4)); await sleep(c.span ? c.span * 250 : (hold - 2) * 1000); }
    out = await page.evaluate(() => __cab.stop()); // 先收數字再截圖：截圖會讓畫面停一下
    // 誤點在一秒內跳到別的站間又跳回來：備好的場景要換回真正的下一站間，不然開到站間盡頭會停住
    if (c.kind === '誤點跳動') {
      const stuck = await page.evaluate(async () => {
        const tr = state.followTrain, w = RideTransport.snapshot().frame.contentWindow, trip = w.trip23, wait = ms => new Promise(ok => setTimeout(ok, ms));
        __late.set(tr, 1200); await wait(300); __late.set(tr, 300);
        let next, calm = 0;
        for (let i = 0; i < 60 && calm < 4; i++) { await wait(250); next = trip.legs[trip.step.index + 1]; calm = !w.core90.changing && !trip.seeking && (!next || w.N90?.key === next.key && w.N90.ready) ? calm + 1 : 0; }
        return calm ? '' : `備著 ${w.N90?.key}，下一站間是 ${next?.key}`;
      });
      if (stuck) bad.push('誤點來回跳之後' + stuck);
    }
    if (shots) await page.screenshot({ path: `${shots}/${String(c.i).padStart(2, '0')}-${c.train}.jpg`, type: 'jpeg', quality: 80 });
    await page.evaluate(() => document.querySelector('#en1Back')?.click()); await page.waitForFunction(() => !RideTransport.snapshot(), null, { timeout: 8000 });
  } catch (e) { bad.push(String(e).slice(0, 160)); }
  if (out) {
    const near = worst(out.near), hits = Object.entries(out.hits);
    if (out.fail) bad.push('量測出錯 ' + out.fail); if (out.frames < hold * 5) bad.push(`只量到 ${out.frames} 格`); if (!(out.span > Math.min(hold, 4) - .5)) bad.push(`時鐘只走了 ${out.span} 秒`);
    if (out.own?.v > LIMIT.own) bad.push(`本車差 ${out.own.v} m@${out.own.note}`); if (out.land > LIMIT.land) bad.push(`誤點跳動後 ${out.land} ms 才接上`); if (out.speed?.v > LIMIT.speed) bad.push(`車速差 ${out.speed.v} km/h@${out.speed.note}`); if (out.jump?.v > LIMIT.jump) bad.push(`畫面跳 ${out.jump.v} m@${out.jump.note}`);
    if (near?.[1].v > LIMIT.near) bad.push(`鄰車 ${near[0]} 差 ${near[1].v} m`); if (out.slide?.v > LIMIT.slide) bad.push(`眼前橫移 ${out.slide.v} m ${out.slide.note}`); if (out.hop?.v > LIMIT.jump) bad.push(`鄰車在眼前跳 ${out.hop.v} m ${out.hop.note}`);
    if (out.redo) bad.push(`鄰車無故重排 ${out.redo} 次`);
    if (c.other && !out.waited[c.other]) bad.push(`跟 ${c.other} 次沒有一班停下來等`); else if (c.other && !out.passed[c.other]) bad.push(`${c.other} 次等到了卻沒有會過去`);
    if (hits.length) bad.push('穿車 ' + hits.map(([k, s]) => `${k}@${s}`).join('、')); for (const [k, t] of [['missing', '少了車'], ['extra', '多了車']]) if (Object.keys(out[k]).length) bad.push(`${t} ${JSON.stringify(out[k])}`);
  }
  for (const e of errors.slice(from)) bad.push('頁面錯誤 ' + e);
  rows.push({ ...c, took, bad, out });
  const o = out || {}, n = worst(o.near || {}), moved = [...Object.entries(o.moved || {}).map(([k, m]) => `${k} 移 ${m.v} m`), ...Object.entries(o.shifted || {}).map(([k, v]) => `${k} ${o.waited[k] ? '停等' : v > 0 ? '提早' : '延後'} ${Math.abs(v)} 秒`)].join('、');
  console.log(`${bad.length ? '未過' : '通過'}  ${c.label}｜進場 ${took} ms，剛進去差 ${o.first?.along} m、途中最多 ${o.own?.v} m、車速差 ${o.speed?.v} km/h、走了 ${o.span} 秒${o.land ? `，誤點跳動 ${o.land} ms 後接上` : ''}｜鄰車 ${Object.keys(o.around || {}).length} 班${n ? `、最多差 ${n[1].v} m` : ''}${moved ? '｜排開 ' + moved : ''}${bad.length ? '\n      ' + bad.join('\n      ') : ''}`);
  // 進不去或出不來就換一頁，不影響下一班；跑久了也換
  if (!out || errors.length > from || rows.length % 20 === 0) { await Promise.race([browser.close(), sleep(8000)]); browser = await launch(); x = await open(browser); }
}
const failed = rows.filter(r => r.bad.length), good = rows.filter(r => r.out), most = k => Math.max(0, ...good.map(r => r.out[k]?.v || 0));
if (arg('json', '')) fs.writeFileSync(arg('json', ''), JSON.stringify(rows));
console.log(`\n${rows.length} 班：${rows.length - failed.length} 通過、${failed.length} 未過｜量了 ${good.reduce((s, r) => s + r.out.frames, 0)} 格；本車最多差 ${most('own')} m、車速 ${most('speed')} km/h｜看到鄰車 ${good.reduce((s, r) => s + Object.keys(r.out.around).length, 0)} 班次，穿車 ${good.reduce((s, r) => s + Object.keys(r.out.hits).length, 0)}`);
await Promise.race([browser.close(), sleep(8000)]);
process.exit(failed.length ? 1 : 0);
