// 列車視角的英文、日文、韓文（ride/labels.js）：車窗目錄裡的每條線、每個站，車包裡的每個車款和示意說明都要有譯文。
// 新增路線、車站或車款後跑一次。不開瀏覽器，約一秒。node scripts/verify_ride_labels.mjs
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const map = read('ride/app/map.js'), names = JSON.parse(read('i18n/stations.json')).systems;
const lookup = map.slice(map.indexOf('function stationName('), map.indexOf('function freqSysIdOf('));
const box = vm.createContext({ window: {}, I18N_LANG: 'en', stationNames: names });
vm.runInContext(lookup + ';window.stationName = stationName;' + read('ride/labels.js'), box);
const L = box.window.RideLabels, bad = new Map(), miss = (lang, what) => bad.set(lang + '　' + what, 1);

const lines = [], fleets = new Set(), notes = new Set();
for (const d of ['ride', 'ride/tra', 'ride/all']) {
  const s = read(d + '/runtime/catalog.js');
  lines.push(...JSON.parse(s.slice(s.indexOf('['), s.lastIndexOf(']') + 1)));
  for (const f of fs.readdirSync(path.join(root, d, 'packs')).filter(f => f.endsWith('.js'))) {
    const code = read(`${d}/packs/${f}`).replace(/\\u([0-9a-f]{4})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/\\xB7/gi, '·');
    for (const [, n] of code.matchAll(/name:"([^"]{1,60})",(?:[^{}]{0,200}?)available:/g)) fleets.add(n);
    for (const [, t] of code.matchAll(/\("scope"\)\.textContent\+?=(.{0,420})/g)) for (const [, n] of t.matchAll(/"( · [^"]+|[^"]*(?:站體|客室|車頭窗|駕駛台|會車)[^"]*)"/g)) notes.add(n.replace(/^ · |^、|、$/g, ''));
    const view = code.search(/inside:\w+(?:&&\w+==="[\w-]+")?\?"/); // 各車款的視角名稱寫在這一段
    if (view > 0) for (const [, n] of code.slice(view - 900, view + 120).matchAll(/"([^"。]{2,14}(?:示意|觀景))"/g)) notes.add(n);
  }
}
if (lines.length < 80 || fleets.size < 30 || notes.size < 10) throw Error(`讀到的資料不完整：${lines.length} 條線、${fleets.size} 個車款、${notes.size} 種說明`);

const STATES = ['下一站', '停靠', '終點', '待避', '折返'], REAR = ['車尾後窗', '車尾駕駛台（未操作）', '車尾窗', '末節客車端門', '車尾'];
let count = 0;
for (const lang of ['en', 'ja', 'ko']) {
  box.I18N_LANG = lang;
  // 日文也用漢字，跟原字相同不一定是漏翻；只抓中文才有的寫法
  const left = lang === 'ja' ? /下一站|停靠|待避 |折返|全線坐完|停站|換向|距下|示意| 次 | 往 |駕駛|號誌|[車客]室示/ : /[\u4e00-\u9fff]/;
  const test = (what, out) => { count++; if (left.test(out)) miss(lang, `${what} → ${out}`); };
  for (const r of lines) {
    const kind = r.id.split('-')[0], sys = ['tra', 'thsr', 'afr', 'tsc'].includes(kind) ? kind + '_sched' : kind;
    test(r.line, L.title(`${r.line} 422 次 往 ${r.stations.at(-1).name}`, sys));
    for (const { name } of r.stations) test(`${r.id} ${name}`, L.next('下一站 ' + name, sys));
  }
  for (const s of STATES) test(s, L.next(s + ' 臺北', 'tra_sched'));
  for (const s of ['距下一站 1,234 m', '全線坐完', '停站中', '已抵達', '換向中']) test(s, L.left(s));
  for (const s of ['機場捷運 直達車 往 台北車站', '環狀輕軌 順行', '環狀輕軌 逆行']) test(s, L.title(s, 'tymc'));
  for (const s of [...fleets, ...notes, ...REAR]) test(s, L.scope(s));
}
for (const k of bad.keys()) console.log('✗ ' + k);
console.log(bad.size ? `有 ${bad.size} 處沒有譯文` : `✓ ${lines.length} 條線、${fleets.size} 個車款、${notes.size} 種說明，三種語言共 ${count} 句都有譯文`);
process.exit(bad.size ? 1 : 0);
