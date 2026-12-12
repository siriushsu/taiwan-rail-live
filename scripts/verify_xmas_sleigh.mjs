#!/usr/bin/env node
// 聖誕老人雪橇（xmas-sleigh-1210）的守門腳本：排班純函式、整季 golden、資產規格、開關與季節、四語字串。純 Node，幾秒跑完。
// 用法：node scripts/verify_xmas_sleigh.mjs          → 全綠 exit 0；任何一條紅 exit 1
//       node scripts/verify_xmas_sleigh.mjs --write  → 重產 golden（改了排班規則、升了 VERSION 才用；要同步通知 App 線）
// 🔴 「路線都在台鐵軌道上」的期望值由這支腳本自己從 data/tra.json 的線站序算（相鄰站對），不拿 my-train-plan.js 的圖當答案。
// 🔴 golden 是給 App 逐趟比對的正本：scripts/fixtures/xmas-sleigh-golden-<季>.json（2026 季＝2026-12-01～2027-01-06）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const readJSON = rel => JSON.parse(read(rel));
const WRITE = process.argv.includes('--write');
const SEASON = { year: 2026, from: '2026-12-01', to: '2027-01-06' };
const GOLDEN = `scripts/fixtures/xmas-sleigh-golden-${SEASON.year}.json`;

let failures = 0;
function check(pass, label, detail = '') {
  if (!pass) failures++;
  console.log(`${pass ? '✅' : '❌'} ${label}${detail ? `：${detail}` : ''}`);
}
function section(title, fn) {
  console.log(`\n── ${title} ──`);
  try { fn(); } catch (e) { failures++; console.log(`❌ ${title}：丟錯 ${e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e}`); }
}
const days = (from, to) => { const out = []; for (let t = Date.parse(from + 'T00:00:00Z'); t <= Date.parse(to + 'T00:00:00Z'); t += 86400000) out.push(new Date(t).toISOString().slice(0, 10)); return out; };
const hm = s => String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s % 3600 / 60)).padStart(2, '0');

await import(pathToFileURL(path.join(ROOT, 'my-train-plan.js')).href);
await import(pathToFileURL(path.join(ROOT, 'xmas-sleigh-plan.js')).href);
const P = globalThis.MyTrainPlan, X = globalThis.XmasSleighPlan;
const TRA = readJSON('data/tra.json'), CLS = readJSON('data/tra_station_class.json');
const freshCtx = () => { const graph = P.buildGraph(TRA.lines, X.SYS); return { graph, pool: X.stationPool(TRA.lines, CLS, graph) }; };
const CTX = freshCtx();
const SEASON_DAYS = days(SEASON.from, SEASON.to);
const ALL = new Map(SEASON_DAYS.map(d => [d, X.dayTrips(d, CTX)]));

// golden 的一趟：App 要逐欄比對的就是這些（km 是浮點，比對容差 1e-6）
// 站鍵都是 'tra_sched:站名'，golden 只存站名部分；公里取到小數第 6 位。
const stn = key => key.slice(X.SYS.length + 1), r6 = v => Math.round(v * 1e6) / 1e6;
const goldenTrip = t => ({ n: t.n, from: stn(t.from), to: stn(t.to), wait: t.wait, dep: t.dep, arr: t.arr, km: r6(t.km), stops: t.stops.map(s => [stn(s.key), r6(s.km)]) });

section('季節與站點清單', () => {
  for (const [d, want] of [['2026-11-30', false], ['2026-12-01', true], ['2026-12-31', true], ['2027-01-01', true], ['2027-01-06', true], ['2027-01-07', false], ['2027-07-01', false]])
    check(X.inSeason(d) === want, `inSeason(${d}) = ${want}`);
  for (const d of ['2026-11-30', '2027-01-07']) check(X.dayTrips(d, CTX).length === 0, `${d} 季節外沒有任何一趟`);
  // 站點清單：特等＋一等，照 data/tra.json 線→站的順序第一次出現（期望值這裡自己算）
  const want = [], seen = new Set();
  for (const ln of TRA.lines) for (const st of ln.stations || []) {
    const key = P.stationKey(X.SYS, st.name);
    if (seen.has(key)) continue;
    seen.add(key);
    if (X.POOL_CLASSES.includes(CLS[st.name] ?? CLS[key.slice(X.SYS.length + 1)])) want.push(key);
  }
  const got = CTX.pool.map(s => s.key);
  check(got.length >= 20 && JSON.stringify(got) === JSON.stringify(want), `站點清單 ${got.length} 站，照資料站序`, got.length !== want.length ? `期望 ${want.length}` : '');
});

section('確定性', () => {
  const other = freshCtx();
  let same = 0;
  for (const d of SEASON_DAYS) if (JSON.stringify(X.dayTrips(d, other)) === JSON.stringify(ALL.get(d))) same++;
  check(same === SEASON_DAYS.length, `整季 ${SEASON_DAYS.length} 天各重排一次（新建站點圖）結果逐字相同`, `${same}/${SEASON_DAYS.length}`);
  const sigs = new Set(SEASON_DAYS.map(d => JSON.stringify(ALL.get(d).map(t => [t.from, t.to, t.dep]))));
  check(sigs.size === SEASON_DAYS.length, `不同日期排出不同的表`, `${sigs.size} 種 / ${SEASON_DAYS.length} 天`);
  const src = read('xmas-sleigh-plan.js').replace(/\/\/.*$/gm, '');   // 註解裡提到的字不算
  check(!/Math\.random|Date\.now|new Date\(\)|localStorage|document\./.test(src), 'xmas-sleigh-plan.js 不用 Math.random／現在時刻／DOM／localStorage');
});

section('任何時刻最多一台、不跨午夜', () => {
  let bad = [], n = 0;
  for (const [d, trips] of ALL) {
    for (let i = 0; i < trips.length; i++) {
      const t = trips[i], p = trips[i - 1];
      n++;
      if (!(t.wait <= t.dep && t.dep < t.arr && t.arr <= 86400 && t.wait >= 0)) bad.push(`${d}#${t.n} wait/dep/arr ${t.wait}/${t.dep}/${t.arr}`);
      if (p && !(p.arr <= t.wait && t.wait === p.arr)) bad.push(`${d}#${t.n} 跟上一趟重疊或沒接上`);
      if (p && p.to !== t.from) bad.push(`${d}#${t.n} 起站不是上一趟終點`);
      if (t.n !== i) bad.push(`${d}#${t.n} 序號`);
    }
    // 逐分鐘掃：同一時刻地圖上（wait～arr）最多一台
    for (let s = 0; s < 86400; s += 60) if (trips.filter(t => t.wait <= s && s < t.arr).length > 1) { bad.push(`${d} ${hm(s)} 同時兩台`); break; }
  }
  check(bad.length === 0 && n > 300, `整季 ${n} 趟：時間單調、趟趟相接、最多一台`, bad.slice(0, 3).join('；'));
  const eve = ALL.get('2026-12-24'), xmas = ALL.get('2026-12-25');
  check(eve.length && xmas.length && xmas[0].from === eve.at(-1).to, '12/25 第一趟接著 12/24 最後一站', `${eve.at(-1)?.toName} → ${xmas[0]?.fromName}`);
  check(eve.filter(t => t.dep >= 18 * 3600).length >= 5, '12/24 晚上 18:00 後至少 5 趟', String(eve.filter(t => t.dep >= 18 * 3600).length));
  check(xmas.filter(t => t.arr <= 6 * 3600).length >= 5, '12/25 清晨 06:00 前至少 5 趟', String(xmas.filter(t => t.arr <= 6 * 3600).length));
  const counts = [...ALL.values()].map(t => t.length);
  check(Math.min(...counts) >= 8 && Math.max(...counts) <= 24, `每天 8～24 趟`, `最少 ${Math.min(...counts)}、最多 ${Math.max(...counts)}`);
});

section('跑時、距離與休息', () => {
  let bad = [];
  for (const [d, trips] of ALL) for (let i = 0; i < trips.length; i++) {
    const t = trips[i];
    if (t.arr - t.dep !== 120 + Math.floor(t.km * 40 + 0.5)) bad.push(`${d}#${t.n} 跑時 ${t.arr - t.dep}`);
    if (t.stops[0].key !== t.from || t.stops.at(-1).key !== t.to || t.stops[0].km !== 0 || Math.abs(t.stops.at(-1).km - t.km) > 1e-9) bad.push(`${d}#${t.n} 停站頭尾`);
    for (let j = 1; j < t.stops.length; j++) if (!(t.stops[j].km > t.stops[j - 1].km)) bad.push(`${d}#${t.n} 里程沒遞增 @${j}`);
    if (i && t.dep - trips[i - 1].arr > 3 * 3600 && !(d.endsWith('12-25'))) bad.push(`${d}#${t.n} 休息 ${Math.round((t.dep - trips[i - 1].arr) / 60)} 分`);
  }
  check(bad.length === 0, '跑時＝120＋round(km×40) 秒、停站頭尾與里程遞增、白天休息不超過 3 小時', bad.slice(0, 3).join('；'));
});

section('路線都在台鐵軌道上（期望值＝data/tra.json 各線相鄰站）', () => {
  const adj = new Set();
  for (const ln of TRA.lines) {
    const st = (ln.stations || []).map(s => P.stationKey(X.SYS, s.name));
    for (let i = 1; i < st.length; i++) if (st[i] !== st[i - 1]) { adj.add(st[i - 1] + '>' + st[i]); adj.add(st[i] + '>' + st[i - 1]); }
  }
  let bad = [], edges = 0;
  for (const [d, trips] of ALL) for (const t of trips) for (let i = 1; i < t.stops.length; i++) {
    edges++;
    if (!adj.has(t.stops[i - 1].key + '>' + t.stops[i].key)) bad.push(`${d}#${t.n} ${t.stops[i - 1].key}→${t.stops[i].key}`);
  }
  check(bad.length === 0 && edges > 1000, `整季 ${edges} 段站間全是同一條線上的相鄰站`, bad.slice(0, 3).join('；'));
});

section('golden（App 逐趟比對的正本）', () => {
  const golden = {
    meta: { version: X.VERSION, season: SEASON, generatedBy: 'scripts/verify_xmas_sleigh.mjs --write',
      source: { tracks: 'data/tra.json', stationClass: 'data/tra_station_class.json', plan: 'xmas-sleigh-plan.js', route: 'my-train-plan.js findRoute' },
      note: '站名是 stationKey 去掉 tra_sched: 前綴。trips[day] 每一趟：n 序號、from/to 站名、wait 起站開始停著的秒、dep 出發秒、arr 抵達秒（當天第幾秒，台北時間）、km、stops [站名, 從起站起算公里]。km 取到小數第 6 位，比對容差 1e-6。' },
    pool: CTX.pool.map(s => stn(s.key)),
    trips: Object.fromEntries(SEASON_DAYS.map(d => [d, ALL.get(d).map(goldenTrip)])),
  };
  // 一趟一行：git diff 與 App 端比對時看得出是哪一天哪一趟不一樣
  const text = '{\n"meta": ' + JSON.stringify(golden.meta) + ',\n"pool": ' + JSON.stringify(golden.pool) + ',\n"trips": {\n'
    + SEASON_DAYS.map(d => JSON.stringify(d) + ': [\n' + golden.trips[d].map(t => '  ' + JSON.stringify(t)).join(',\n') + '\n]').join(',\n') + '\n}\n}\n';
  JSON.parse(text);
  if (WRITE) { fs.writeFileSync(path.join(ROOT, GOLDEN), text); console.log(`寫入 ${GOLDEN}（${text.length} bytes）`); }
  const on = fs.existsSync(path.join(ROOT, GOLDEN)) ? read(GOLDEN) : '';
  check(on === text, `${GOLDEN} 跟現在的排班逐字相同`, on ? (on === text ? '' : '不同：改了規則就要升 VERSION、--write 重產並通知 App 線') : '檔案不存在（先 --write）');
});

section('資產規格（formations.js ↔ manifest）', () => {
  const manifest = readJSON('rail-3d/assets/blender-map-v1/manifest.json');
  const src = read('rail-3d/integration/formations.js');
  const m = /export const XMAS_SLEIGH=spec\('xmas-sleigh',\[([^\]]+)\],([\d.]+),[^{]*\{sleigh:true,legFrames:(\d+),[\s\S]*?parts:\[([^\]]+)\]/.exec(src);
  check(!!m, 'formations.js 有 XMAS_SLEIGH 規格');
  if (!m) return;
  const lengths = m[1].split(',').map(Number), parts = m[4].match(/'[^']+'/g).map(s => s.slice(1, -1)), frames = Number(m[3]);
  check(parts.length === lengths.length, `車廂 ${parts.length} 節、長度 ${lengths.length} 筆`);
  // 規格長度含車間距：assembleFormation 每節扣掉兩側各 0.16 m（頭節只扣後側、尾節只扣前側），剩下的要等於網格實長
  for (let i = 0; i < parts.length; i++) {
    const mesh = manifest.meshes[parts[i]];
    const len = mesh ? mesh.max[0] - mesh.min[0] : NaN, body = lengths[i] - (i < parts.length - 1 ? .16 : 0) - (i > 0 ? .16 : 0);
    check(!!mesh && Math.abs(len - body) < 1e-3, `${parts[i]} 在 manifest，網格長 ${len.toFixed(4)} ＝ 規格 ${lengths[i]} 扣車間距 ${body.toFixed(4)}`);
  }
  const team = manifest.meshes['xmas-sleigh-team'];
  const legIds = [...Array.from({ length: frames }, (_, i) => 'xmas-sleigh-legs-' + i), 'xmas-sleigh-legs-stand'];
  const legBad = legIds.filter(id => { const l = manifest.meshes[id]; return !l || JSON.stringify(l.min) !== JSON.stringify(team?.min) || JSON.stringify(l.max) !== JSON.stringify(team?.max); });
  check(legBad.length === 0, `麋鹿腳 ${legIds.length} 格（${frames} 格跑步＋站姿）都在 manifest、外框跟車頭相同（才會跟車頭同比例疊合）`, legBad.join(','));
  const shas = new Set(legIds.map(id => manifest.meshes[id]?.sha256));
  check(shas.size === legIds.length, '每一格腳的網格都不一樣（不是同一格複製九份）', `${shas.size} 種`);
  check(!Object.keys(manifest.models || {}).some(k => k.startsWith('xmas-sleigh')), '雪橇不在 manifest.models（車庫不會把它當一款車）');
  const map3d = read('rail-3d/integration/map3d.js');
  check(/model\.sleigh\?\[\[cars\.length-1,-1\]\]/.test(map3d), '雪橇只留尾燈（不開頭燈，麋鹿頭上不會亮白點）');
  // 不放大：放大就會插進電桿、樹、房子。倍率恆 1、候選範圍不乘倍率、q-trains 沒有另一條雪橇倍率
  check(/S=q\?\(m\.model\.sleigh\?1:qScale\(/.test(map3d) && /v\.xmasSleigh\?Q_REACH_M:/.test(map3d) && !/sleighScale/.test(map3d + read('rail-3d/integration/q-trains.js')),
    '雪橇照實際大小畫（倍率恆 1，不跟 Q 版或好讀模式放大）');
  const mw = ['xmas-sleigh-team', 'xmas-sleigh-sleigh', 'xmas-sleigh-gift'].map(id => manifest.meshes[id]);
  const halfW = Math.max(...mw.map(m => (m.max[1] - m.min[1]) / 2)), topZ = Math.max(...mw.map(m => m.max[2] - m.min[2]));
  // 新地景台鐵電桿（landscape-web/engine/shared/tw2-infra.mjs ocsGeo）：離軌道中心 off（緊鄰另一股時較近）、粗 .26 m；接觸線高 zc
  const ocs = read('landscape-web/engine/shared/tw2-infra.mjs');
  const off = /off = lr \? [\d.]+ : t\.kind === 1 \? ([\d.]+) : ([\d.]+)/.exec(ocs), zc = /zc = hs \? [\d.]+ : lr \? [\d.]+ : ([\d.]+)/.exec(ocs);
  const poleIn = off ? Math.min(+off[1], +off[2]) - .13 : NaN, wire = zc ? +zc[1] : NaN;
  check(halfW < poleIn && topZ < wire, `雪橇半寬 ${halfW.toFixed(2)} m < 電桿內緣 ${poleIn} m、高 ${topZ.toFixed(2)} m < 接觸線 ${wire} m（碰不到電桿與電車線）`);
});

section('季節開關與網頁接線', () => {
  const outfit = read('rail-3d/xmas-outfit.js'), index = read('index.html');
  // 開關是雪橇自己的（觀看 → 列車），不再借車庫「穿上聖誕裝」：那個只有換過換裝的人看得到。App 用同一個鍵名。
  const key = /export const OUTFIT_SWITCH_KEY = '([^']+)'/.exec(outfit)?.[1];
  const mine = /const XMAS_SLEIGH_SWITCH_KEY = '([^']+)'/.exec(index)?.[1];
  check(mine === 'trainmap-xmas-sleigh-v1' && !!key && key !== mine && !index.includes(key), `雪橇開關鍵是 trainmap-xmas-sleigh-v1，不是換裝鍵（${key}），index.html 也不再讀換裝鍵`, mine || '沒找到');
  const row = /<button class="ms-row" id="xmasSleighRow" type="button" role="switch" aria-checked="true" hidden><span>([^<]+)<\/span>/.exec(index);
  const trainTab = /\['train','列車','[^']*',\[(.*)\]\],?$/m.exec(read('rail-3d/integration/view-controls.js'))?.[1] || '';
  check(row?.[1] === '聖誕老人雪橇' && trainTab.includes("'#xmasSleighRow'") && trainTab.includes(`'[data-rail3d="size"]'`), '開關列 #xmasSleighRow（預設藏、標題「聖誕老人雪橇」）搬進「觀看」→「列車」，跟列車大小同一頁', row ? trainTab : '沒找到開關列');
  // 季節：xmas-outfit.js 的 outfitSeason（吃毫秒）跟 XmasSleighPlan.inSeason（吃日期）一整年逐日一致（各取台北中午）
  const body = /export function outfitSeason\(now = Date\.now\(\)\) \{([\s\S]*?)\}\n/.exec(outfit)?.[1];
  const outfitSeason = body ? new Function('now', body) : null;
  const diff = outfitSeason ? days('2026-07-01', '2027-06-30').filter(d => outfitSeason(Date.parse(d + 'T12:00:00+08:00')) !== X.inSeason(d)) : ['抽不到 outfitSeason'];
  check(diff.length === 0, '季節跟聖誕換裝逐日一致（一整年）', diff.slice(0, 3).join(','));
  const tags = [...index.matchAll(/<script src="\.\/([^"]+)"><\/script>/g)].map(m => m[1]);
  check(tags.indexOf('xmas-sleigh-plan.js') > tags.indexOf('my-train-plan.js') && tags.indexOf('my-train-plan.js') >= 0, 'index.html 先載 my-train-plan.js 再載 xmas-sleigh-plan.js');
  // 四語：雪橇區塊用到的 t('…') 字串加上按鈕的 title／aria-label／字，en／ja／ko 都要有
  const block = index.slice(index.indexOf('// ── 聖誕老人雪橇（xmas-sleigh-1210）'), index.indexOf('// 判斷成就:開頁、進機務段、一趟跑完。'));
  const keys = new Set([...block.matchAll(/\bt\('([^']+)'/g)].map(m => m[1]));
  const btn = /<button id="santaBtn" title="([^"]+)" aria-label="([^"]+)"[\s\S]*?<span class="sb-lbl">([^<]+)<\/span>/.exec(index);
  // 抽字串要真的抽到：小卡三種狀態的主句都要在（抽取的正規式或區塊邊界壞了，這裡先紅，不會變成「0 條都翻好」）
  const must = ['聖誕老人正從{from}往{to}', '聖誕老人在{station}休息', '聖誕老人到{station}了'];
  check(!!btn && must.every(k => keys.has(k)), `雪橇區塊抽到 ${keys.size} 條字串（含小卡三種狀態主句）＋按鈕 3 條`, must.filter(k => !keys.has(k)).join('、'));
  if (btn) for (const k of btn.slice(1)) keys.add(k);
  keys.add('聖誕老人雪橇');   // trainDisplayNo 對雪橇回的標題（不在雪橇區塊裡）
  check(/if \(tr && tr\.xmasSleigh\) return t\('聖誕老人雪橇'\)/.test(index), 'trainDisplayNo 對雪橇回「聖誕老人雪橇」（識別碼不給人看）');
  globalThis.window = { RAIL_I18N_MESSAGES: { en: {}, ja: {} } };
  new Function(read('i18n/translations.js'))();
  new Function(read('i18n/content-translations.js'))();
  new Function(read('i18n/ko-translations.js'))();
  for (const lang of ['en', 'ja', 'ko']) {
    const dict = window.RAIL_I18N_MESSAGES[lang] || {}, miss = [...keys].filter(k => !dict[k]);
    check(miss.length === 0, `${lang} 翻好 ${keys.size - miss.length}/${keys.size}`, miss.slice(0, 3).join('、'));
  }
});

section('開關實跑（index.html 原函式＋stub）', () => {
  const index = read('index.html');
  // 從 function 名稱抽到對稱的右大括號（這幾支函式裡沒有含大括號的字串）
  const fnSrc = name => {
    const i = index.indexOf(`function ${name}(`); if (i < 0) throw new Error(`index.html 找不到 function ${name}`);
    let d = 0, j = index.indexOf('{', i);
    for (; j < index.length; j++) { if (index[j] === '{') d++; else if (index[j] === '}' && --d === 0) break; }
    return index.slice(i, j + 1);
  };
  const keyLine = /const XMAS_SLEIGH_SWITCH_KEY = '[^']+';/.exec(index)[0];
  const src = [keyLine, ...['xmasSleighSwitchOn', 'xmasSleighSeason', 'xmasSleighDay', 'syncXmasSleighRow', 'setXmasSleighOn', 'xmasSleighSync', 'syncXmasSleighBtn'].map(fnSrc),
    "return { xmasSleighDay, xmasSleighSync, setXmasSleighOn };"].join('\n');
  const store = new Map(), els = {};
  const el = id => els[id] ||= { id, hidden: true, attrs: {}, cls: new Set(), getAttribute(k) { return this.attrs[k] ?? null; }, setAttribute(k, v) { this.attrs[k] = String(v); },
    querySelector() { const me = this; return { classList: { toggle(c, on) { if (on) me.cls.add(c); else me.cls.delete(c); } } }; } };
  el('xmasSleighRow').attrs['aria-checked'] = 'true'; el('xmasSleighRow').cls.add('on'); // 同 HTML 初始：aria-checked=true、.toggle.on
  const env = { today: '2026-12-10', cleared: 0, rendered: 0 };
  const state = { xmasSleigh: { key: '', day: null, trips: [], recs: [] }, followTrain: null };
  const ctx = { lines: TRA.lines, graph: CTX.graph, pool: CTX.pool, gen: 1 };
  const deps = {
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) },
    document: { getElementById: id => el(id) },
    window: { XmasSleighPlan: X, railIslandIntegration: { render: () => env.rendered++ } },
    XmasSleighPlan: X, state, todayStr: () => env.today, ownTrainOnTab: () => true, xmasSleighCtx: () => ctx,
    xmasSleighRecord: trip => ({ train: 'xmas-sleigh/' + trip.day + '/' + trip.n, xmasSleigh: true, _sleighTrip: trip }),
    assignSchedShapePathsFor: () => {}, isXmasSleigh: tr => !!(tr && tr.xmasSleigh), xmasSleighPanelUpdate: () => {},
    clearFollow: () => { env.cleared++; state.followTrain = null; },
  };
  const api = new Function(...Object.keys(deps), src)(...Object.values(deps));
  const KEY = /const XMAS_SLEIGH_SWITCH_KEY = '([^']+)'/.exec(keyLine)[1], OUTFIT = 'trainmap-garage-xmas-outfit-v1';
  const golden = ALL.get('2026-12-10').length, btn = el('santaBtn'), row = el('xmasSleighRow');
  const snap = () => ({ trips: state.xmasSleigh.trips.length, btn: !btn.hidden, row: !row.hidden, checked: row.getAttribute('aria-checked'), toggleOn: row.cls.has('on') });
  api.xmasSleighSync(); const a = snap();
  check(a.trips === golden && golden > 0 && a.btn && a.row && a.checked === 'true' && a.toggleOn, `沒設鍵＝開：12/10 排 ${a.trips} 趟（golden ${golden}）、找聖誕老人鈕與開關列都顯示、開關是開`, JSON.stringify(a));
  store.set(OUTFIT, 'off'); state.xmasSleigh.key = 'stale'; api.xmasSleighSync(); const b = snap();
  check(b.trips === golden && b.btn, `車庫換裝開關關掉（${OUTFIT}='off'）不影響雪橇：仍 ${b.trips} 趟、鈕顯示`, JSON.stringify(b));
  state.followTrain = state.xmasSleigh.recs[0];
  api.setXmasSleighOn(false); const c = snap();
  check(store.get(KEY) === 'off' && c.trips === 0 && state.xmasSleigh.recs.length === 0 && !c.btn && c.row && c.checked === 'false' && !c.toggleOn,
    `關掉：存 '${store.get(KEY)}'、0 趟、找聖誕老人鈕藏起來、開關列還在而且顯示關`, JSON.stringify(c));
  check(env.cleared === 1 && state.followTrain === null && env.rendered === 1, '關掉時正在跟雪橇 ⇒ 結束跟隨，並重畫立體圖層', `clearFollow ${env.cleared} 次、render ${env.rendered} 次`);
  check(api.xmasSleighDay() === null, '關掉後 xmasSleighDay() 回 null（2D 名牌、3D、找聖誕老人鈕都看這個）');
  api.setXmasSleighOn(true); const d = snap();
  check(store.get(KEY) === 'on' && d.trips === golden && d.btn && d.checked === 'true' && d.toggleOn, `再打開：存 'on'、馬上排回 ${d.trips} 趟、鈕回來（不用重新整理）`, JSON.stringify(d));
  env.today = '2027-01-07'; api.xmasSleighSync(); const e = snap();
  check(e.trips === 0 && !e.btn && !e.row, '季節外（1/7）：0 趟、鈕與開關列整列藏起來', JSON.stringify(e));
  env.today = '2026-12-01'; store.delete(KEY); api.xmasSleighSync(); const f = snap();
  check(f.row && f.btn && f.trips === ALL.get('2026-12-01').length, '跨進季節（12/1）開關列自己出現', JSON.stringify(f));
});

console.log(`\n${failures ? '❌' : '✅'} verify_xmas_sleigh：${failures ? failures + ' 條紅' : '全綠'}`);
process.exit(failures ? 1 : 0);
