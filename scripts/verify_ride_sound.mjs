#!/usr/bin/env node
// 列車視角的真車聲音（ride/ride-sound.js、ride/train-sound.js）驗收：真的坐上車，把「喇叭、車包原本的聲音、真車聲、報站」四軌同時錄下來比。
// 用法：node scripts/verify_ride_sound.mjs [線…]，線名見 LINES，不給就全部；換聲的線一條約兩分鐘。
//   PORT 換埠（會用到下一個埠）；SAVE=<資料夾> 另存每條線「現在／新版」的起步、等速、進站錄音。
// 突變自檢：ride-sound.js 的 cover 不動車包那一路 → 「收掉了」紅；train-sound.js 的 hold 不淡出、直接切掉 → 「不爆音」紅、不等 got.loaded → 「素材讀不到」紅、wheel 倍速時不歸零 → 「四倍速」紅、拿掉 c381 的對應 → r 紅；meet139.js 不記 apart → tunnel 紅。
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';
import { CARS } from '../ride/train-sound.js';
import { profileFor } from '../drive/audio/profiles.js';
import { byId } from '../drive/data/vehicles.js';

const ROOT = path.resolve(import.meta.dirname, '..'), PORT = Number(process.env.PORT || 9942), SAVE = process.env.SAVE;
// pick：跟哪一班車（hop：要有這兩站相鄰停靠的）；from：從哪一站開車；rev：柴油車，聽引擎；hear：馬達聲聽開車後哪幾秒，不寫是第 1 秒到剛加完速（高鐵要快一點才聽得出來）；ramp：馬達聲改聽時速超過多少之後、加速最多的那 22 秒；roll：馬達太小聲，改看滾動聲有沒有越快越大。same：不換聲音的線，要跟原本一模一樣。meets：這兩站之間會車時聽不聽得到對向車（tunnel 一條軌道一個隧道，viaduct 兩條軌道並排在高架上）
const LINES = {
  thsr: { unit: 'thsr-700t', pick: { sys: 'thsr', hop: ['台中', '彰化'] }, from: '台中', hear: [18, 40] },
  air: { unit: 'tymc-commuter', pick: { line: 'A', express: false }, from: '林口' },
  br: { unit: 'bt370', pick: { line: 'BR' }, from: '麟光', hear: [1, 13] },
  danhai: { unit: 'danhai-lrt', pick: { line: 'V', hop: ['淡金北新', '新市一路'], interval: 60 }, from: '淡金北新', roll: true },   // 同一站間有 60 秒和 120 秒兩種發車時差，選能加速到 30 km/h 以上的班次驗滾動聲
  danhaiSlow: { unit: 'danhai-lrt', pick: { line: 'V', hop: ['淡金北新', '新市一路'], interval: 120 }, from: '淡金北新', stopOnly: true },
  afr: { unit: 'alishan-dl', pick: { sys: 'afr', stop: '竹崎' }, from: '竹崎', rev: true },
  taroko: { unit: 'temu1000', pick: { sys: 'tra', type: '(太', hop: ['南港', '宜蘭'] }, from: '南港', ramp: 57 },   // 馬達到時速五六十才跟著車速變調
  dr1000: { unit: 'dr1000', pick: { sys: 'tra', stop: '集集' }, from: '集集', rev: true },
  r: { unit: 'c381', pick: { line: 'R', hop: ['劍潭', '士林'] }, from: '劍潭', shared: true },
  bl: { unit: 'c321', pick: { line: 'BL', hop: ['府中', '亞東醫院'] }, from: '府中', shared: true },
  kr: { unit: 'krtc-siemens', pick: { line: 'KR', hop: ['小港', '高雄國際機場'] }, from: '小港', shared: true },
  em527: { unit: 'emu500', pick: { sys: 'tra', no: '2523' }, from: '新埔', shared: true },
  emu600: { unit: 'emu600', model: 'emu500', pick: { sys: 'tra', no: '1701' }, from: '竹中', shared: true },
  blue: { unit: 'blue', model: 'e200-chukuang', pick: { sys: 'tra', no: '5899' }, from: '枋寮', shared: true },
  local: { unit: 'emu900', pick: { sys: 'tra', type: '區間', hop: ['中壢', '平鎮'] }, from: '中壢', shared: true },
  sleigh: { same: 'xmas-sleigh' },
  tunnel: { meets: false, pick: { line: 'R', hop: ['中正紀念堂', '台大醫院'] }, from: '中正紀念堂' }, viaduct: { meets: true, pick: { line: 'R', hop: ['劍潭', '士林'] }, from: '劍潭' },
};
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
let failed = 0, total = 0;
const ok = (id, pass, detail = '') => { total++; if (!pass) failed++; console.log(`${pass ? 'PASS' : '❌'} ${id}${detail === '' ? '' : '　' + (typeof detail === 'string' ? detail : JSON.stringify(detail))}`); };

// ── 本機站。圖磚倉只准正式網域讀，由下一個埠轉手；網址帶版本，讀過就留在磁碟，重跑不必再抓 ──
const TILES = 'https://tiles.railisland.tw', local = `http://127.0.0.1:${PORT + 1}`, KEEP = path.join(os.tmpdir(), 'railisland-ride-tiles');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wasm': 'application/wasm' };
const rules = [];
for (const line of fs.readFileSync(path.join(ROOT, '_headers'), 'utf8').split('\n')) { if (line.startsWith('/')) rules.push([line.trim(), []]); else if (line.startsWith('  ')) rules.at(-1)?.[1].push(line.trim()); }
function headers(res, at) {
  for (const [where, list] of rules) if (where.endsWith('*') ? at.startsWith(where.slice(0, -1)) : at === where) for (const rule of list) {
    if (rule.startsWith('! ')) { res.removeHeader(rule.slice(2)); continue; }
    const cut = rule.indexOf(':'); res.setHeader(rule.slice(0, cut), rule.slice(cut + 1).trim().replaceAll(TILES, `${TILES} ${local}`));
  }
  res.removeHeader('strict-transport-security'); res.setHeader('cache-control', 'no-store');
}
// 錄音的那一顆：四個輸入各兩聲道，半秒交回一包
const REC = `registerProcessor('rec', class extends AudioWorkletProcessor {
  constructor() { super(); this.on = false; this.fresh(); this.port.onmessage = ({ data }) => { if (data) { this.fresh(); this.on = true; } else { this.flush(); this.on = false; this.port.postMessage(null); } }; }
  fresh() { this.at = 0; this.buf = Array.from({ length: 8 }, () => new Float32Array(24064)); }
  flush() { if (this.at) this.port.postMessage({ from: currentTime + (128 - this.at) / sampleRate, n: this.at, buf: this.buf.map(b => b.slice(0, this.at)) }); this.fresh(); }
  process(ins) {
    if (!this.on) return true;
    ins.forEach((a, i) => { for (let c = 0; c < 2; c++) if (a.length) this.buf[i * 2 + c].set(a[Math.min(c, a.length - 1)], this.at); });
    if ((this.at += 128) === 24064) this.flush();
    return true;
  }
});`;
let landed;
const site = createServer((req, res) => {
  const at = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (at === '/__take') { const parts = []; req.on('data', d => parts.push(d)).on('end', () => { landed(Buffer.concat(parts)); res.end(); }); return; }
  if (at.startsWith('/api/') && at !== '/api/thsr-schedule') return res.writeHead(503, { 'content-type': 'application/json' }).end('{}');
  headers(res, at);
  if (at === '/__rec.js') { res.setHeader('content-type', TYPE['.js']); return res.end(REC); }
  let file = path.join(ROOT, at === '/api/thsr-schedule' ? 'data/thsr_schedule_dense.json' : at);
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) { if (!at.endsWith('/')) return res.writeHead(307, { location: at + '/' }).end(); file = path.join(file, 'index.html'); }
  if (!file.startsWith(ROOT + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.setHeader('content-type', TYPE[path.extname(file)] || 'application/octet-stream');
  const body = fs.readFileSync(file);
  res.end(/^\/ride\/(tra\/|all\/)?assets\.js$/.test(at) ? body.toString().replaceAll(TILES, local) : body);
});
const relay = createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  const file = path.join(KEEP, createHash('sha1').update(req.url).digest('hex'));
  try {
    for (let left = 3; !fs.existsSync(file); left--) try {
      const up = await fetch(TILES + req.url, { signal: AbortSignal.timeout(30000) });
      if (!up.ok) return res.writeHead(up.status).end();
      const part = `${file}.${process.pid}.${Math.random()}`;
      fs.writeFileSync(part, Buffer.from(await up.arrayBuffer())); fs.writeFileSync(file + '.type', up.headers.get('content-type') || 'application/octet-stream'); fs.renameSync(part, file);
    } catch (e) { if (!left) throw e; }
    res.setHeader('content-type', fs.readFileSync(file + '.type', 'utf8')); res.end(fs.readFileSync(file));
  } catch { res.writeHead(502).end(); }
});

// ── 頁面裡：凡是接到喇叭、車包那一路、車窗車聲、報站的線，都多接一份給錄音 ──
function tap() {
  // 車窗頁：要看會車的檢查會指定跟哪一班車會，倒回去重錄時頁面重載也還是同一班
  if (top !== window) { let own; globalThis.meet90 = { get train() { return top.__train90 ?? own; }, set train(v) { own = v; } }; return; }
  localStorage.setItem('trainmap-howto-seen', '1');
  localStorage.setItem('trainmap-ride-quality-auto', JSON.stringify({ level: 'light', until: Date.now() + 9e8 }));
  const { connect } = AudioNode.prototype, { addModule } = AudioWorklet.prototype, { get: state } = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'state'), taps = new Map(), frames = new Set(), chunks = [], log = [];
  let finish;
  window.AudioContext = window.webkitAudioContext = class extends AudioContext {
    constructor(...a) {
      super(...a);
      const t = { in: [0, 1, 2, 3].map(() => new GainNode(this)) }; taps.set(this, t);
      t.ready = addModule.call(this.audioWorklet, '/__rec.js').then(() => {
        const node = t.node = new AudioWorkletNode(this, 'rec', { numberOfInputs: 4 }), zero = new GainNode(this, { gain: 0 });
        t.in.forEach((g, i) => connect.call(g, node, 0, i)); connect.call(node, zero); connect.call(zero, super.destination);
        node.port.onmessage = ({ data }) => data ? chunks.push(data) : finish();
      });
    }
  };
  AudioNode.prototype.connect = function (to, ...rest) {
    // 每個車窗各接一組：下車之後舊車窗裡還在響的節點，錄下一趟時才關得掉
    const t = taps.get(this.context), add = (i, f) => { if (f) { frames.add(f); f.__tap ||= []; if (!f.__tap[i]) connect.call(f.__tap[i] = new GainNode(this.context), t.in[i]); } connect.call(this, f ? f.__tap[i] : t.in[i]); };
    const f = t && [...document.querySelectorAll('#en1Ride iframe')].find(f => f.__bus === this || f.__bus === to);
    if (t && (to instanceof AudioDestinationNode ? !f : f && f.__bus === to && this !== f.__voice && this !== f.__train && this !== f.__cap)) { const k = new Error().stack.split('\n').slice(2, 5).map(l => l.trim().replace(/https?:\/\/[^/]+/, '')).join(' < '); (window.__direct ||= new Map()).set(k, (window.__direct.get(k) || 0) + 1); }
    if (t && to instanceof AudioDestinationNode) add(0);
    else if (t) for (const f of document.querySelectorAll('#en1Ride iframe')) {
      if (to === f.__pack) add(1, f);
      else if (to === f.__train && this !== f.__pack) add(2, f);
      else if (to === f.__bus && this === f.__voice) add(3, f);
    }
    return connect.call(this, to, ...rest);
  };
  // 沒有錄音素材的車種，把聲音程式的網址弄壞來代替「素材讀不到」
  AudioWorklet.prototype.addModule = function (url, ...rest) { return addModule.call(this, window.__deaf ? '/__none.js' : url, ...rest); };
  const ride = window.__ride = { get frame() { return window.RideTransport?.snapshot()?.frame; }, get ctx() { return [...taps.keys()].find(c => Object.hasOwn(c, 'destination')); }, get state() { return state.call(ride.ctx); } };   // 外殼換掉了 ctx.state，這裡讀瀏覽器真正的
  (function look() {
    requestAnimationFrame(look);
    const f = ride.frame, st = f?.contentWindow?.ride?.state, ctx = st && ride.ctx; if (!ctx) return;
    log.push([ctx.currentTime, st.t, st.v / 3.6, st.door || 0, f.__ear?.now?.engine?.rpm ?? null, st.meet == null ? null : st.meet - st.s, f.contentWindow.meet90?.apart]);
  })();
  ride.start = async () => { const t = taps.get(ride.ctx); await t.ready; for (const f of frames) f.__tap.forEach(g => { g.gain.value = +(f === ride.frame); }); chunks.length = log.length = 0; t.node.port.postMessage(1); };
  ride.stop = async () => {
    await new Promise(done => { finish = done; taps.get(ride.ctx).node.port.postMessage(0); });
    const n = chunks.reduce((s, c) => s + c.n, 0), all = new Float32Array(n * 8);
    let at = 0; for (const c of chunks) { c.buf.forEach((b, i) => all.set(b, i * n + at)); at += c.n; }
    await fetch('/__take', { method: 'POST', body: all });
    return { sr: ride.ctx.sampleRate, n, from: chunks[0].from, log: log.slice() };
  };
}

// ── 量法 ──
const dB = p => 10 * Math.log10(p + 1e-14);
const level = ([l, r], a, z) => { let e = 0; for (let i = a; i < z; i++) e += l[i] ** 2 + r[i] ** 2; return dB(e / (z - a) / 2); };
// 最安靜的 0.1 秒
const floor = (x, a, z, step) => { let low = 0; for (; a + step <= z; a += step) low = Math.min(low, level(x, a, a + step)); return low; };
const mixed = (...tracks) => [0, 1].map(c => { const out = tracks[0][0][c].map(x => x * tracks[0][1]); for (const [t, g] of tracks.slice(1)) for (let i = 0; i < out.length; i++) out[i] += t[c][i] * g; return out; });
// K 加權響度（BS.1770，整段平均）
function loud(tracks, sr, a, z) {
  const K = Math.tan(Math.PI * 1681.974450955533 / sr), q = 0.7071752369554196, vh = 10 ** (3.999843853973347 / 20), vb = vh ** 0.4996667741545416, a0 = 1 + K / q + K * K;
  const k = Math.tan(Math.PI * 38.13547087602444 / sr), p = 0.5003270373238773, c0 = 1 + k / p + k * k, A = [2 * (K * K - 1) / a0, (1 - K / q + K * K) / a0], B = [(vh + vb * K / q + K * K) / a0, 2 * (K * K - vh) / a0, (vh - vb * K / q + K * K) / a0], C = [2 * (k * k - 1) / c0, (1 - k / p + k * k) / c0];
  let sum = 0;
  for (const x of tracks) { let u = 0, v = 0, s = 0, t = 0; for (let i = Math.max(0, a - sr / 2 | 0); i < z; i++) { const y = B[0] * x[i] + u; u = B[1] * x[i] - A[0] * y + v; v = B[2] * x[i] - A[1] * y; const w = y + s; s = -2 * y - C[0] * w + t; t = y - C[1] * w; if (i >= a) sum += w * w / (z - a); } }
  return dB(sum) - .691;
}
function spectrum(x) {
  const n = x.length, re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < n; i++) re[i] = x[i] * (.5 - .5 * Math.cos(2 * Math.PI * i / n));
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) [re[i], re[j]] = [re[j], re[i]]; }
  for (let len = 2; len <= n; len <<= 1) for (let k = 0, w = -2 * Math.PI / len; k < len / 2; k++) { const c = Math.cos(w * k), s = Math.sin(w * k); for (let i = k; i < n; i += len) { const q = i + len / 2, a = re[q] * c - im[q] * s, b = re[q] * s + im[q] * c; re[q] = re[i] - a; im[q] = im[i] - b; re[i] += a; im[i] += b; } }
  return re.slice(0, n / 2).map((a, i) => a * a + im[i] ** 2);
}
// 有沒有一條音高跟著轉速走：每格頻譜先攤平，再依當時的轉速把頻率換成「每轉幾週」疊起來，跟著走的那條會疊成一根尖峰。
// 回傳尖峰比旁邊高幾 dB；同一段聲音配上「前後倒過來的轉速」當對照。turn(秒) 是那一刻的轉速
function follows(x, sr, turn) {
  const N = 8192, frames = [], times = [];
  for (let at = 0; at + N <= x.length; at += N / 4) {
    const m = spectrum(x.subarray(at, at + N)), flat = new Float32Array(N / 2);
    for (let k = 4; k < 5000 * N / sr;) { const half = Math.max(16, Math.round(k * .18)), mid = Array.from(m.slice(Math.max(1, k - half), k + half + 1)).sort((a, b) => a - b)[half] / .69 + 1e-15, end = k + Math.max(1, half >> 2); for (; k < end; k++) flat[k] = Math.min(60, m[k] / mid); }
    frames.push(flat); times.push((at + N / 2) / sr);
  }
  const peak = turns => {
    const curve = []; let best = -9;
    for (let c = 1.5; c < 2500; c *= 1.004) { let sum = 0, n = 0; frames.forEach((flat, i) => { const f = c * turns[i]; if (f < 45 || f > 4500) return; const k = f * N / sr, a = k | 0; sum += flat[a] + (flat[a + 1] - flat[a]) * (k - a); n++; }); curve.push(n > frames.length * .45 ? sum / n : 0); }
    for (let i = 60; i < curve.length - 60; i++) { const near = curve.slice(i - 60, i + 61).filter((v, j) => v && Math.abs(j - 60) > 15).sort((a, b) => a - b); if (curve[i] && near.length > 60) best = Math.max(best, 10 * Math.log10(curve[i] / near[near.length >> 1])); }
    return best;
  };
  // 聲音比畫面晚一點點，差多少一起找
  const top = back => Math.max(...[0, .05, .1, .15, .2, .25].map(late => { const t = times.map(s => Math.max(.01, turn(s - late))); return peak(back ? t.reverse() : t); }));
  return [top(false), top(true)];
}

// ── 坐車 ──
let page, notes = [], asked = [], loaded = [];
async function open(browser) {
  const context = await browser.newContext({ viewport: { width: 900, height: 560 }, locale: 'zh-TW', timezoneId: 'Asia/Taipei' });
  page = await context.newPage();
  page.on('pageerror', e => notes.push(String(e).slice(0, 240)));
  // 錯誤全收；警告只收跟聲音有關的，底圖與貼圖的警告本來就有
  page.on('console', m => { const text = m.text().slice(0, 240) + ' ' + (m.location().url || '').slice(-160); if (m.type() === 'error' || m.type() === 'warning' && /真車|\/drive\/|audio/i.test(text)) notes.push(text); });
  page.on('request', r => { const { pathname } = new URL(r.url()); if (pathname.includes('/drive/')) asked.push(pathname); if (/^\/drive\/|\/ride-sound\.js/.test(pathname)) loaded.push(pathname); });
  await context.route(/openfreemap|cartocdn|arcgis|cloudflareinsights|gstatic|googleapis|revenuecat/, r => r.abort());
  await page.addInitScript(tap);
  await page.goto(`http://127.0.0.1:${PORT}/?g=all&opening=0&lang=zh-TW&landscape=old&map=map&t=12:00`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof state !== 'undefined' && state.ready && window.S21Rail && window.RideTransport && window.railIslandPhysical?.protectTracks && ['tra_sched', 'thsr_sched'].every(sys => state.trains?.some(t => t.sys === sys)), null, { timeout: 90000 });
}
// 跟一班車、按「列車視角」、換到客室，跳到 from 開車前（沒給就是下一個停靠站）。回傳開車與下一次停靠的時刻
async function board({ pick, from, ramp, meets }) {
  await page.evaluate(() => { window.__train90 = null; });
  const train = await page.evaluate(pick => {
    const now = state.simSec;
    if (!pick) {   // 雪橇
      const run = state.xmasSleigh?.recs?.map(tr => { const s = tr.stops, i = s.findIndex((a, i) => s[i + 1]?.arrSec - a.depSec > 150); return i < 0 ? null : { tr, sec: s[i].depSec + 45, off: Math.abs(s[i].depSec - now) }; }).filter(Boolean).sort((a, b) => a.off - b.off)[0];
      if (run) { setSimSec(run.sec); setFollow(run.tr, false, false, { keepNow: true }); } return run && 'xmas-sleigh';
    }
    if (pick.line) {
      const ln = [...(state.decoLines || []), ...(state.lines || [])].find(l => l.id === pick.line && l._tt);
      const hop = pick.hop?.map(name => ln.stations.findIndex(s => s.name === name)), leaves = (tr, [a, b], interval) => {
        for (let i = 0; i + 3 < tr.length; i += 2) if (tr[i] === a && tr[i + 2] === b && (!interval || tr[i + 3] - tr[i + 1] === interval)) return tr[i + 1];
      };
      const kind = ln._tt.filter(tr => (pick.express == null || (tymcKindOf(ln, tr) === 'exp') === pick.express) && (!hop || leaves(tr, hop, pick.interval)));
      let list = kind.filter(tr => tr[1] < now - 100 && tr.at(-1) > now + 400);
      if (!list.length) { const next = kind.filter(tr => tr.at(-1) - tr[1] > 700).sort((a, b) => Math.abs(a[1] - now) - Math.abs(b[1] - now))[0]; setSimSec(next[1] + 150); list = [next]; }   // 這一刻剛好兩班車之間，跳到最近一班開出去之後
      // 要看會車的，挑對面那一站差不多同時開出來的
      const facing = hop && ln._tt.map(tr => leaves(tr, [hop[1], hop[0]])).filter(Boolean), off = tr => Math.min(...facing.map(t => Math.abs(t - leaves(tr, hop))));
      setFreqFollow({ ln, tr: hop ? list.sort((a, b) => off(a) - off(b))[0] : list[1 % list.length] }); return pick.line;
    }
    const hops = t => { const s = t.stops.filter(s => s.stop !== false); return s.some((a, i) => a.name === pick.hop[0] && s[i + 1]?.name === pick.hop[1]); };
    const fit = state.trains.filter(t => t.sys === pick.sys + '_sched' && !t.xmasSleigh && !t.stops._prevNight && !t._cancelled && (!pick.no || String(t.train) === pick.no) && (!pick.type || t.carName?.includes(pick.type)) && (!pick.stop || t.stops.some(s => s.name === pick.stop)) && (!pick.hop || hops(t))), left = t => t.stops[0].depSec;
    let tr = fit.find(t => left(t) < now - 300 && t.stops.at(-1).arrSec > now + 900);
    if (!tr && (tr = fit.sort((a, b) => Math.abs(left(a) - now) - Math.abs(left(b) - now))[0])) setSimSec(left(tr) + 330);
    if (tr) setFollow(tr, false, false, { keepNow: true }); return tr?.train;
  }, pick ?? null);
  if (!train) return null;
  const button = page.locator(pick ? '.en1-board:not([hidden]):visible' : '#sleighRide:visible, [data-sleigh-card] button[aria-label="聖誕老人視角"]:visible').first();
  await button.click({ timeout: 20000 });
  await page.waitForFunction(() => RideTransport.snapshot()?.ready && __ride.frame?.contentWindow?.ride?.state, null, { timeout: 60000 });
  // 捷運車窗的對向車照現在的時刻排，半夜跑檢查就沒有車可會：改從白天的班次裡挑。要在兩站正中間交會的，在站裡交會時兩條軌道本來就在同一個空間
  if (meets != null) await page.evaluate(async from => {
    const { meet90: m, core90: { trip, line } } = __ride.frame.contentWindow, { pickTrain, encounters } = await import('/ride/runtime/fleet/service.mjs'), i = line.stations.findIndex(s => s.name.startsWith(from));
    let best = { off: 1 };
    for (let sec = 36000; sec < 57600; sec += 150) { const pick = pickTrain(m.G, trip.id, i, { sec }); for (const e of encounters(m.G, pick, { pad: 0 })) if (!e.same && Math.abs(e.f - .5) < best.off) best = { off: Math.abs(e.f - .5), n: pick.t.n }; }
    window.__train90 = best.n; m.train = best.n; m.i = -1;
  }, from);
  const span = pick && await page.evaluate(async from => {
    const { stops, sec } = RideTransport.snapshot(), halts = stops.filter(s => s.stop !== false), i = Math.min(halts.length - 2, halts.findIndex(s => from ? s.name.startsWith(from) : s.dep > sec));
    await RideTransport.seek(halts[i].dep - 4); return { dep: halts[i].dep, arr: halts[i + 1].arr, from: halts[i].name, to: halts[i + 1].name };
  }, from);
  if (pick) for (let i = 0; i < 5 && await page.evaluate(() => { const w = __ride.frame.contentWindow, off = w.ride.state.view !== 'salon'; if (off) w.document.getElementById('view').click(); return off; }); i++) await sleep(500);
  const leg = await page.evaluate(past => {
    const { trip, leg } = __ride.frame.contentWindow.core90, D = trip.duration, v = []; for (let t = 0; t <= D; t++) v.push(trip.clock(t).v);
    // 最快的那一段等速
    const top = Math.max(...v); let best = [0, 0], a = 0; v.forEach((x, t) => { if (x < top * .985) a = t + 1; else if (t - a > best[1] - best[0]) best = [a, t]; });
    const more = t => v[t + 22] - v[t], ramp = past && v.map((x, t) => t).filter(t => v[t] >= past && t + 22 < D).sort((a, b) => more(b) - more(a))[0];
    return { unit: trip.fleet39?.id, leg, D, top: Math.round(top), cruise: best, ramp, gain: ramp && [v[ramp], v[ramp + 22]].map(Math.round) };
  }, ramp);
  if (pick?.interval) {   // 捷運車窗用里程反推動畫時間，快慢班次的到站秒數不能拿動畫長度算
    span.arr = await page.evaluate(i => {
      const { hit: { ln, tr } } = RideTransport.snapshot(), { line } = __ride.frame.contentWindow.core90;
      const calls = RideSystems.stops.metroClock(ln, tr, line.id.endsWith('-a') ? 'a' : 'b', k => line.stations[k].s);
      return calls.find(c => c.from === i).arrive;
    }, leg.leg);
  } else if (pick?.line) span.arr = span.dep + leg.D;   // 捷運時刻表上的下一站時刻是開車時刻，含停站
  return { train, ...span, ...leg };
}
const leave = async () => { await page.evaluate(() => RideTransport.exit()); await page.waitForFunction(() => !RideTransport.snapshot(), null, { timeout: 10000 }); };
// 跳到時刻 clock 錄 sec 秒，跳過去的那一下也錄在裡面。t 是那一段的第幾秒，負的從到站往回算；時刻表跟車窗差一點時再補跳一次
async function take(clock, t, sec, during) {
  await page.evaluate(() => __ride.start()); await sleep(300);
  const landing = await page.evaluate(async ([clock, t, end]) => {
    await RideTransport.seek(clock);
    if (t === null) return __ride.ctx.currentTime;
    const core = __ride.frame.contentWindow.core90, off = () => (end ? core.trip.duration : 0) + t - core.t;
    for (let i = 0; i < 2 && Math.abs(off()) > 1; i++) await RideTransport.seek(RideTransport.snapshot().sec + off());
    return __ride.ctx.currentTime;
  }, [clock, t, t < -4]);
  await sleep(sec * 1000); await during?.();
  const got = new Promise(done => { landed = done; }), { sr, n, from, log } = await page.evaluate(() => __ride.stop()), raw = await got, all = new Float32Array(raw.buffer, raw.byteOffset, n * 8), two = i => [all.subarray(i * n, i * n + n), all.subarray(i * n + n, i * n + 2 * n)];
  // 從跳完那一格算起（車窗的狀態會慢一格）
  const rows = log.slice(Math.max(log.findLastIndex((l, i) => i && l[0] < landing + .5 && Math.abs(l[1] - log[i - 1][1]) > 1.5), log.findIndex(l => l[0] >= landing)));
  return { sr, n, from, rows, landed: Math.max(0, Math.round((rows[0][0] - from) * sr)), bus: two(0), pack: two(2), fresh: two(4), voice: two(6) };
}
// 跳完之後原本的車聲自己會先靜一下才響，電腦忙的時候更久。從真的響起來那一刻算起，最多等 3 秒；一直沒響就從 3 秒那裡量，照樣算沒過
const sounding = k => { const step = k.sr / 10 | 0, end = k.landed + 3 * k.sr; let a = k.landed + k.sr * .5 | 0; while (a < end && Math.min(level(k.bus, a, a + step), level(k.bus, a + step, a + 2 * step)) < -60) a += step; return a + step; };
// 跳段那一下有沒有爆音：靜下來之前 0.05 秒到重新出聲後 0.03 秒，相鄰樣本的突變跟平時最大的比；再往後就是錄音裡本來就有的敲擊聲。有淡出就不會是整段最大的（柴油引擎一下一下的，最多到 0.9），不淡出就切掉是 1 到 2
const jolt = k => {
  const track = level(k.voice, 0, k.n) > -80 ? k.fresh : k.bus, step = k.sr / 100 | 0; let gap = k.landed, back = k.landed;
  while (gap > step && level(track, gap - step, gap) < -90) gap -= step;   // 往回找是從哪裡靜下來的
  while (back < k.landed + k.sr * .7 && level(track, back, back + step) < -90) back += step;
  const from = Math.max(2, gap - 5 * step), till = back + 3 * step, top = (a, z) => { let most = 1e-5; for (const x of track) for (let i = a; i < z; i++) most = Math.max(most, Math.abs(x[i] - 2 * x[i - 1] + x[i - 2])); return most; };
  return top(from, till) / Math.max(top(2, from), top(till, k.n));
};
// 頁面本來就有的：擋掉的外部網域、沒有後端的 /api、底圖與地景圖磚
const noise = () => notes.filter(x => !/503|ERR_FAILED|openfreemap|AJAXError|browsing-topics|Multiple instances of Three|landscape_tiles|Expected value to be of type/i.test(x));

async function changed(name, line) {
  const since = notes.length, was = asked.length, t0 = Date.now();
  await page.evaluate(() => RideMix.set('train', 0)); loaded = [];
  const info = await board(line);
  if (!info) { await page.evaluate(() => RideMix.set('train', 1)); return ok(`${name} 有車可坐`, false); }
  await sleep(1500); ok(`${name} 車聲關著不多載任何東西`, !loaded.length, loaded.slice(0, 3)); await page.evaluate(() => RideMix.set('train', 1));
  ok(`${name} 坐上 ${line.unit}`, info.unit === line.unit, `${info.train} ${info.from}→${info.to} ${Math.round(info.arr - info.dep)} 秒，最快 ${info.top} km/h`);
  const taken = await page.waitForFunction(() => __ride.frame.__ear?.now, null, { timeout: 15000 }).then(() => true, () => false);
  ok(`${name} 換上真車聲音`, taken, taken ? '' : noise().slice(since));
  if (!taken) return leave();
  if (line.stopOnly) {
    const k = await take(info.arr - 15, null, 20), stop = k.rows.find(r => r[2] < .05);
    const end = Math.round((stop?.[0] - k.from) * k.sr), a = end - k.sr * 10, z = end + k.sr * 3;
    ok(name + ' 減速到開門都有車聲', a > k.landed && z < k.n && k.rows.some(r => r[2] > 3) && k.rows.some(r => r[3] > .5) && floor(k.fresh, a, z, k.sr / 10) > -75);
    ok(name + ' 沒有錯誤訊息', !noise().length, noise().slice(0, 4));
    return leave();
  }
  // 台鐵的自錄在換聲之後會停掉；這裡要跟它比大小聲，先讓它繼續放
  await page.evaluate(() => { const w = __ride.frame.contentWindow; w.traWheelRest?.(false); w.traWheelRest = null; }); await sleep(500);

  const { dep, arr, cruise } = info, mid = Math.max(cruise[0], (cruise[0] + cruise[1]) / 2 - 6);
  const [early, late] = line.hear || [1, Math.min(18, cruise[0] + 1)], start = await take(dep - 4, -4, Math.max(18, late) + 6), run = await take(dep + mid, mid, 12.5), stop = await take(arr - 21, line.pick?.interval ? null : -21, 28), quick = info.ramp != null && await take(dep + info.ramp, info.ramp, 23);   // 高鐵、林鐵比時刻早兩三秒就停妥
  // 秒數從起步那一刻、跳到等速那一刻、停妥那一刻算起。看車速不看時刻：車窗會照地圖上的位置微調快慢
  const zero = new Map([[start, start.rows.find(r => r[2] > .05)], [run, run.rows[0]], [stop, stop.rows.find(r => r[2] < .05)], [quick, quick && quick.rows[0]]]), cut = ([k, a, z]) => [k, ...[a, z].map(t => Math.min(k.n, Math.max(0, Math.round((zero.get(k)?.[0] - k.from + t) * k.sr))))];
  const spots = { 起步: [start, 1, 18], 等速: [run, 1, 12], 進站: [stop, -12, 0], 停站: [stop, .5, 4] };
  for (const [what, spot] of Object.entries(spots)) {
    const [k, a, z] = cut(spot), low = floor(k.bus, a, z, k.sr / 10), rest = level(mixed([k.bus, 1], [k.fresh, -1], [k.voice, -1]), a, z);
    ok(`${name} ${what}有聲、車包原本的聲音收掉了`, z - a > k.sr && low > -75 && level(k.fresh, a, z) > -70 && rest < -90, `最小聲 ${low.toFixed(0)} dB，殘留 ${rest.toFixed(0)} dB（車包 ${level(k.pack, a, z).toFixed(0)} dB）`);
  }
  if (line.roll) {
    const [k, a, z] = cut([start, 0, late]), part = 3 * k.sr, more = loud(k.fresh, k.sr, z - part, z) - loud(k.fresh, k.sr, a, a + part);
    ok(`${name} 滾動聲越快越大`, more > 4, `${more > 0 ? '+' : ''}${more.toFixed(1)} LU`);
  } else { // 電車看加速那一段的車速，柴油車看引擎從怠速轉上去
    const [k, a, z] = cut(line.rev ? [start, -1.2, 6] : quick ? [quick, .8, 22] : [start, early, late]), mono = k.fresh[0].slice(a, z).map((x, i) => (x + k.fresh[1][a + i]) / 2), { idle, max } = profileFor(byId(CARS[line.unit].id));
    const turn = s => { const t = k.from + a / k.sr + s, i = Math.max(1, k.rows.findIndex(r => r[0] >= t)), [p, q] = [k.rows[i - 1], k.rows[i]], mix = c => p[c] + (q[c] - p[c]) * Math.min(1, Math.max(0, (t - p[0]) / (q[0] - p[0] || 1))); return line.rev ? (idle + (max - idle) * mix(4)) / 60 : mix(2); };
    const [real, fake] = follows(mono, k.sr, turn);
    ok(`${name} ${line.rev ? '引擎聲跟著轉速走' : '馬達聲跟著車速走'}`, real > 2.5 && real > fake + 1, `${real.toFixed(1)} dB，倒過來配 ${fake.toFixed(1)} dB${quick ? `（時速 ${info.gain.join('→')}）` : ''}`);
  }
  { const [k, a, z] = cut(spots.等速), gap = loud(k.fresh, k.sr, a, z) - loud(k.pack, k.sr, a, z); ok(`${name} 客室等速跟原本一樣大聲`, Math.abs(gap) < 2, `${gap > 0 ? '+' : ''}${gap.toFixed(1)} LU（原本 ${loud(k.pack, k.sr, a, z).toFixed(1)}）`); }
  { const jolts = [start, run, stop].map(jolt); ok(`${name} 跳段不爆音`, Math.max(...jolts) < 1, jolts.map(x => x.toFixed(2)).join(' ')); }

  // 暫停、恢復、四倍速、一倍速
  const mark = []; const act = await take(dep + mid, mid, 1.5, async () => {
    const now = () => page.evaluate(() => __ride.ctx.currentTime), did = async (what, f, ms) => { await page.evaluate(f); mark.push([what, await now()]); await sleep(ms); };
    await did('暫停', () => RideTransport.play(false), 1000); await did('恢復', () => RideTransport.play(true), 1800);
    await did('四倍', () => RideTransport.rate(4), 2500); mark.push(['齒輪', await page.evaluate(() => __ride.frame.__ear?.now?.wheel)]); await did('一倍', () => RideTransport.rate(1), 2000);
  });
  const spot = (what, a, z) => { const t = mark.find(m => m[0] === what)[1]; return [act.fresh, Math.round((t + a - act.from) * act.sr), Math.min(act.n, Math.round((t + z - act.from) * act.sr))]; };
  const still = level(...spot('暫停', .3, .9)), again = level(...spot('恢復', 1, 1.7)), fast = level(...spot('四倍', 1.5, 2.4)), slow = level(...spot('一倍', 1.2, 1.9));
  ok(`${name} 暫停就靜、恢復又響`, still < -80 && again > -70 && slow > -70, [still, again, slow].map(x => x.toFixed(0)).join(' '));
  ok(`${name} 四倍速只留滾動與風`, fast > -70 && mark.find(m => m[0] === '齒輪')[1] === 0, fast.toFixed(0));
  if (SAVE) save(name, info, [cut([start, -2, 18]), cut([run, .3, 12.3]), cut([stop, -15.5, 4.5])]);
  await leave(); await sleep(400);
  ok(`${name} 回地圖就沒有聲音`, await page.evaluate(() => __ride.state) === 'suspended', await page.evaluate(() => __ride.state));
  ok(`${name} 沒有錯誤訊息`, !noise().length, noise().slice(0, 4));

  // 素材讀不到，就是原本的聲音
  notes = []; const clips = '**/drive/audio/bank/**', bank = asked.slice(was).some(u => u.includes('/bank/'));
  await page.route(clips, r => r.abort()); await page.evaluate(on => { window.__deaf = on; }, !bank);
  await board(line); await sleep(2500);
  const plain = await take(dep + mid, mid, 9), a = sounding(plain), low = floor(plain.bus, a, Math.min(plain.n, a + 5 * plain.sr), plain.sr / 10), rest = level(mixed([plain.bus, 1], [plain.pack, -1], [plain.voice, -1], [plain.fresh, -1]), a, plain.n), took = await page.evaluate(() => !!__ride.frame.__ear?.now), odd = mixed([plain.bus, 1], [plain.pack, -1], [plain.voice, -1], [plain.fresh, -1]);   // fresh 這一路也有台鐵自錄的車聲，正式版本來就會放
  ok(`${name} 素材讀不到就維持原本的聲音`, !took && low > -75 && rest < -90 && notes.some(x => x.includes('維持原本的車聲')), `跳完 ${((a - plain.landed) / plain.sr).toFixed(1)} 秒起量，最小聲 ${low.toFixed(0)} dB，跟原本差 ${rest.toFixed(0)} dB` + (rest < -90 ? '' : `；每半秒 ${Array.from({ length: Math.floor((plain.n - a) / plain.sr * 2) }, (_, i) => level(odd, a + i * plain.sr / 2 | 0, a + (i + 1) * plain.sr / 2 | 0).toFixed(0)).join(' ')}；四路 ${[plain.bus, plain.pack, plain.fresh, plain.voice].map(x => level(x, a, plain.n).toFixed(0)).join(' ')}；${JSON.stringify(await page.evaluate(() => ({ 音量: ['__pack', '__train', '__voice', '__bus'].map(k => +__ride.frame[k].gain.value.toFixed(3)), 開著的車窗: [...document.querySelectorAll('#en1Ride iframe')].map(f => !!f.__busOn), 直接放出來: [...window.__direct || []] })))}`));
  await leave(); await page.unroute(clips); await page.evaluate(() => { window.__deaf = false; }); notes = [];
  console.log(`     ${name} 共 ${((Date.now() - t0) / 1000).toFixed(0)} 秒`);
}

// 早期只在開列車使用的聲音也要接進車窗，檢查實際混音和車輛欄位。
async function shared(name, line) {
  notes = [];
  const info = await board(line);
  if (!info) return ok(name + ' 有車可坐', false);
  const { unit, cruise, dep } = info;
  ok(name + ' 車種', unit === (line.model || line.unit), [info.train, unit, info.from, info.to]);
  await page.waitForFunction(() => __ride.frame.__ear?.now, null, { timeout: 20000 });
  const mid = (cruise[0] + cruise[1]) / 2 - 3;
  const k = await take(dep + mid, mid, 7), a = k.landed + Math.round(1.5 * k.sr);
  const got = await page.evaluate(() => {
    const f = __ride.frame, { car, now } = f.__ear, trip = f.contentWindow.core90.trip;
    return { id: car.id, m: now.m, view: now.view, line: trip.id, i: trip.i, s: f.contentWindow.ride.state.s };
  });
  const track = JSON.parse(fs.readFileSync(path.join(ROOT, 'drive/data/track', got.line + '.json')));
  ok(name + ' 與開列車使用同一款車、相同里程', got.id === CARS[line.unit]?.id && got.view === 'salon' && Math.abs(got.m - track.stations[got.i].m - got.s) < 10, got);
  const rest = level(mixed([k.bus, 1], [k.fresh, -1], [k.voice, -1]), a, k.n), volume = loud(k.fresh, k.sr, a, k.n);
  ok(name + ' 真車聲接管，無舊聲音疊加', volume > -45 && volume < -12 && rest < -85, { volume, rest });
  ok(name + ' 沒有錯誤訊息', !noise().length, noise().slice(0, 4));
  await leave();
}

async function same(name, line) {
  asked = []; notes = [];
  const info = await board(line);
  if (!info) return ok(`${name} 有車可坐`, !line.pick, line.pick ? '' : '雪橇過了季節，略過');
  await sleep(4000); await page.evaluate(() => __ride.start()); await sleep(6000);
  const got = new Promise(done => { landed = done; }), { sr, n } = await page.evaluate(() => __ride.stop()), raw = await got, all = new Float32Array(raw.buffer, raw.byteOffset, n * 8), two = i => [all.subarray(i * n, i * n + n), all.subarray(i * n + n, i * n + 2 * n)];
  // 雪橇的鈴聲直接接車窗車聲，車包那一路本來就不出聲
  const own = two(line.pick ? 2 : 4), other = two(line.pick ? 4 : 2), rest = level(mixed([two(0), 1], [own, -1], [two(6), -1]), 0, n);
  ok(`${name} 跟原本一模一樣`, (line.pick ? info.unit : info.train)?.startsWith(line.same) && level(two(0), 0, n) > -70 && rest < -100 && (!line.pick || level(other, 0, n) < -130) && !asked.length, `${info.unit}，${level(two(0), 0, n).toFixed(0)} dB，差 ${rest.toFixed(0)} dB，載了 ${asked.length} 個真車聲音的檔`);
  ok(`${name} 沒有錯誤訊息`, !noise().length, noise().slice(0, 4));
  await leave();
}

// 對向車在兩站之間通過。先四倍速跑完整段，找出會車在第幾秒；再錄那一刻兩次，第二次把「隔著隧道牆」的記號反過來：隧道裡反過來要多出一陣風聲，高架上反過來要少掉
async function passing(name, line) {
  notes = [];
  // passes：對向車的車身正在耳朵旁邊的那幾格
  const info = await board(line), passes = k => k.rows.filter(r => r[5] != null && r[5] < -44 && r[5] > -214), saw = k => `錄到第 ${k.rows[0][1].toFixed(0)}～${k.rows.at(-1)[1].toFixed(0)} 秒、${k.rows.length} 格，其中 ${k.rows.filter(r => r[5] != null).length} 格有對向車`;
  if (!info) return ok(`${name} 有車可坐`, false);
  const pace = await page.evaluate(() => RideTransport.rate(4)) ? 4 : 1;
  const whole = await take(info.dep - 4, -4, info.D / pace + 2), all = passes(whole), at = all[0]?.[1], heard = all.filter(r => r[6] === false).length;
  if (SAVE) fs.writeFileSync(path.join(SAVE, `${name}.json`), JSON.stringify({ ...info, pace, rows: whole.rows }));
  await page.evaluate(() => RideTransport.rate(1));
  ok(`${name} 整段${line.meets ? '會車都聽得到' : '都聽不到會車'}`, at != null && heard === (line.meets ? all.length : 0), `${info.from}→${info.to}，對向車在旁邊 ${all.length} 格，聽得到 ${heard} 格` + (at == null ? `（${pace} 倍速，${saw(whole)}）` : `，第 ${at.toFixed(0)} 秒`));
  if (at == null) return leave();
  const heardAt = async () => { const k = await take(info.dep + at - 8, at - 8, Math.max(16, all.at(-1)[1] - at + 11)), near = passes(k); if (!near.length) throw Error(`重錄第 ${at.toFixed(0)} 秒沒有會車：${saw(k)}`); const [a, z] = [near[0], near.at(-1)].map(r => Math.round((r[0] - k.from) * k.sr)); return loud(k.fresh, k.sr, a, z); };
  const real = await heardAt(); await page.evaluate(() => { const m = __ride.frame.contentWindow.meet90; let { apart } = m; Object.defineProperty(m, 'apart', { configurable: true, get: () => !apart, set: v => { apart = v; } }); });
  const flip = await heardAt(); await page.evaluate(() => { delete __ride.frame.contentWindow.meet90.apart; });
  ok(`${name} 會車那幾秒${line.meets ? '有' : '沒有'}風聲`, line.meets ? real > flip + 1 : flip > real + 1, `${real.toFixed(1)}，反過來 ${flip.toFixed(1)} LUFS`);
  ok(`${name} 沒有錯誤訊息`, !noise().length, noise().slice(0, 4));
  await leave();
}

// 三段接成一條：現在＝車包原本的聲音加報站，新版＝喇叭實際放的。同一趟車、同一刻
function save(name, info, parts) {
  const { sr } = parts[0][0], gap = sr * .4 | 0, total = parts.reduce((s, [, a, z]) => s + z - a + gap, 0);
  for (const [what, mix] of [['now', k => mixed([k.pack, 1], [k.voice, 1])], ['new', k => k.bus]]) {
    const b = Buffer.alloc(44 + total * 4); let at = 44;
    b.write('RIFF', 0); b.writeUInt32LE(b.length - 8, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(total * 4, 40);
    for (const [k, a, z] of parts) { const x = mix(k), fade = sr * .15; for (let i = a; i < z; i++, at += 4) for (let c = 0; c < 2; c++) b.writeInt16LE(Math.round(Math.min(1, Math.max(-1, x[c][i] * Math.min(1, (i - a) / fade, (z - i) / fade))) * 32767), at + c * 2); at += gap * 4; }
    fs.writeFileSync(path.join(SAVE, `${name}-${what}.wav`), b);
  }
  const speed = ([k, a, z]) => k.rows.filter((r, i) => !(i % 30)).map(r => [r[0] - k.from - a / sr, r[1], r[2] * 3.6].map(x => +x.toFixed(2))).filter(r => r[0] >= 0 && r[0] < (z - a) / sr);   // [第幾秒, 車窗的時刻, km/h]
  fs.writeFileSync(path.join(SAVE, `${name}.json`), JSON.stringify({ ...info, parts: parts.map(([, a, z]) => (z - a) / sr), speed: parts.map(speed) }));
}

const lines = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(LINES), odd = lines.filter(n => !LINES[n]);
if (odd.length) { console.error(`沒有這條線：${odd}。可選：${Object.keys(LINES).join(' ')}`); process.exit(2); }
for (const dir of [KEEP, SAVE]) if (dir) fs.mkdirSync(dir, { recursive: true });
await new Promise(done => site.listen(PORT, '127.0.0.1', done)); await new Promise(done => relay.listen(PORT + 1, '127.0.0.1', done));
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
try {
  await open(browser);
  for (const name of lines) try { await ('meets' in LINES[name] ? passing : LINES[name].same ? same : LINES[name].shared ? shared : changed)(name, LINES[name]); } catch (e) { ok(`${name} 跑完`, false, String(e).slice(0, 400)); if (await page.evaluate(() => !!RideTransport.snapshot())) await leave(); }
} finally { await Promise.race([browser.close(), sleep(5000)]); }   // 瀏覽器的更新程式有時會佔著管線，等不到關閉的回報
console.log(`\n──────── ${total - failed}/${total} PASS ────────`);
process.exit(failed ? 1 : 0);
