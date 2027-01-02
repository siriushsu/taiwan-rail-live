#!/usr/bin/env node
// 開列車的線路資料：drive/data/track/<dirId>.json 與 index.json。
// 線形、站間、停車點、月台、道岔、台鐵號誌機都直接執行車窗頁（ride/）自己的程式取得，跟畫面同一份。
//
//   node scripts/build_drive_track.mjs [dirId…]     重產，約 20 秒；要有 node_modules（用到 esbuild）
//   node scripts/build_drive_track.mjs --check      只檢查已產出的檔
//   PYTHONPATH=<有 osmium 的資料夾> node scripts/build_drive_track.mjs --pbf <taiwan-latest.osm.pbf>
//                                                   換新的 OpenStreetMap 標籤，用到的存回 drive_osm.json
//
// 縱貫線南段另有一份 drive/data/track_ground/<dirId>.json：臺南段地下化通車前的地面線，車窗頁帶 tainan=ground 時同一份。
//
// 車窗路線、車包或平交道資料有變就重跑；產出的檔不要手改。
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { tm2 } from './lib/ride-map-yards.mjs';
import { hsrSwitches } from './hsr_station_fix_yards.mjs';
import { switches } from './lib/metro_station_fix_switches.mjs';
import { SIGN_SOURCE, signsOn } from './lib/drive_signs.mjs';
import { createTrack, haltAt } from '../drive/core/track.js';
import { SHUT } from '../drive/core/stopping.js';
import { around, dress, lay } from '../ride/tra/runtime/trip/joint.mjs';
import { mainTracks } from '../ride/tra/runtime/trip/main-tracks.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'drive/data/track');
const D = 5, PAD = 300;                         // 每 5 公尺取一點，兩端各多取 300 公尺
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const round = (x, n = 1) => +x.toFixed(n);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ── 出處 ────────────────────────────────────────────────
const SOURCES = {
  'ttsb-6432': ['運安會 臺鐵第 6432 次車新馬站事故調查報告、事實資料報告', 'https://www.ttsb.gov.tw/media/7291/1021臺鐵第6432次車新馬站重大鐵道事故-補強-調查報告-第一冊.pdf'],
  'motc-6432': ['行政院 1021 鐵路事故行政責任調查報告（摘要版）', 'https://www.motc.gov.tw/201812270001/app/data/doc?id=1986&module=metting&detailNo=1&serno=201907180001&type=s'],
  'ttsb-408': ['運安會 臺鐵第 408 次車清水隧道事故調查報告', 'https://www.ttsb.gov.tw/media/7912/0402臺鐵第408次車清水隧道重大鐵道事故調查報告.pdf'],
  'ttsb-3198': ['運安會 臺鐵第 3198 次車屏山巷平交道事故調查報告（引行車實施要點第 73 條）', 'https://www.ttsb.gov.tw/media/5143/0410臺鐵第3198次車屏山巷平交道重大鐵道事故調查報告.pdf#page=63'],
  'ttsb-2721': ['運安會 臺鐵第 2721 次車濁水站事故事實資料報告 表 1.8-1', 'https://www.ttsb.gov.tw/media/4780/0601臺鐵第2721次車濁水站重大鐵道事故事實資料報告.pdf#page=27'],
  'tra-340': ['臺灣鐵路 第 340 期 表 1.3-1（2009 年，歷史值）', 'https://tip.railway.gov.tw/tra-tip-web/tip/file/9dcdec22-11a1-45e5-9da4-54b93fd03f7b#page=21'],
  'rb-east': ['鐵道局 花東地區鐵路雙軌電氣化計畫綜合規劃報告 表 4.3-3 臺鐵曲線速度限制', 'https://www.rb.gov.tw/public/files/artsinfo/1622512124-m0.pdf#page=182'],
  'rb-south': ['鐵路改建工程局 臺鐵南迴鐵路臺東潮州段電氣化工程建設計畫（改善前 110）', 'https://www.rb.gov.tw/public/files/artsinfo/1578022991-m0.pdf#page=88'],
  shalun: ['中華技術 沙崙站至中洲站機電測試及電聯車試運轉（試運轉最高 90）', 'https://www.ceci.org.tw/Upload/Download/5FCBA69A-BC0C-436F-B371-5B615119C385.pdf#page=21'],
  liujia: ['六家線技術資料（二手彙整）', 'https://zh.wikipedia.org/wiki/六家線'],
  'ttsb-664': ['運安會 林鐵第 664 次車事故調查報告 區段速限表', 'https://www.ttsb.gov.tw/media/5318/1015阿里山林業鐵路及文化資產管理處第664次車本線70k處重大鐵道事故調查報告.pdf#page=75'],
  'ttsb-survey': ['運安會 112 年鐵道紀錄裝置普查報告', 'https://www.ttsb.gov.tw/media/7136/112年鐵道紀錄裝置普查報告.pdf?mediaDL=true'],
  tymetro: ['桃園捷運 機場捷運路線說明', 'https://www.tymetro.com.tw/tymetro-new/tw/_pages/travel-guide/road03.php'],
  tmrt: ['臺中捷運 常見問答', 'https://www.tmrt.com.tw/our-services/faq'],
  ntmetro: ['新北捷運 列車介紹', 'https://www.ntmetro.com.tw/basic/?node=10012'],
  xbt: ['新北投支線降速報導（歷史值）', 'https://news.tvbs.com.tw/life/1152597'],
  rule: ['鐵路修建養護規則 第 7、12 條（坡度上限、站內坡度）', 'https://law.moj.gov.tw/LawClass/LawAll.aspx?PCode=K0030002'],
  taisugar: ['台糖 115 年度鐵路安全管理報告 第 22 頁（全線 15 公里，平交道、站區、橋梁、坡道與彎道 10 公里以下）', 'https://www.taisugar.com.tw/upload/UserFiles/Forms/1046/639144525982280360.pdf#page=22'],
  osm: ['OpenStreetMap contributors（ODbL 1.0）：速限標籤、淡海輕軌速限標、輕軌與林鐵平交道、道岔', 'https://www.openstreetmap.org/copyright'],
  crossings: ['交通部台鐵局 平交道公開資料', 'https://ods.railway.gov.tw/tra-ods-web/ods/download/dataResource/e3ad2d341b2143b0a5d3db8da7be4467'],
};

// 整條線的速限上限 [km/h, 出處, 起站, 迄站]，後面的蓋掉前面的；沒寫站名就是全線
const CAPS = {
  'tra-west-north': [[130, 'ttsb-3198']], 'tra-west-south': [[130, 'ttsb-3198']], 'tra-coast': [[130, 'ttsb-3198']],
  'tra-mountain': [[130, 'tra-340']], 'tra-chengzhui': [[130, 'tra-340']], 'tra-yilan': [[130, 'ttsb-6432']],
  'tra-north-link': [[130, 'ttsb-408']], 'tra-taitung': [[130, 'rb-east']], 'tra-south-link': [[110, 'rb-south']],
  'tra-pingtung': [[120, 'tra-340'], [110, 'tra-340', '屏東', '枋寮']], 'tra-shalun': [[90, 'shalun']], 'tra-liujia': [[90, 'liujia']],
  'tra-neiwan': [[70, 'tra-340'], [90, 'liujia', '北新竹', '竹中'], [50, 'tra-340', '九讚頭', '內灣']], 'tra-pingxi': [[40, 'tra-340']], 'tra-shenao': [[40, 'tra-340']],
  'tra-jiji': [[60, 'ttsb-2721'], [70, 'ttsb-2721', '二水', '濁水']],
  'thsr-main': [[300, 'ttsb-survey']], 'tymc-A': [[100, 'tymetro'], [80, 'osm', '台北車站', '三重站']], 'tmrt-TG': [[75, 'tmrt']],
  'krtc-KR': [[80, 'ttsb-survey']], 'krtc-KO': [[80, 'ttsb-survey']], 'krtc-C': [[50, 'ttsb-survey']],
  'ntdlrt-V': [[70, 'ttsb-survey']], 'ntdlrt-VB': [[70, 'ttsb-survey']], 'ntalrt-K': [[70, 'ttsb-survey']], 'sanying-LB': [[80, 'ntmetro']],
  'mrt-BR': [[70, 'ttsb-survey']], 'mrt-R_XBT': [[25, 'xbt']], 'mrt-Y': [[80, 'ntmetro']],
};
const metroCap = [[80, 'ttsb-survey']];
// 照 OSM 的值，天天在跑的班次會趕不上表定時間的站間：不採 OSM，用上面的區段上限加彎道推算
const OSM_OFF = { 'tra-jiji': ['二水', '車埕'], 'tra-pingxi': ['三貂嶺', '大華'], 'tymc-A': ['台北車站', '三重站'] };

// 官方公告比現場標誌低的站間：新北捷運工程局營運公告（dorts.ntpc.gov.tw/news/indexInfo/3QGZ8lKoZrb4）
const NOTICE = { 'ntdlrt-V': [60, '淡金北新', '新市一路'], 'ntdlrt-VB': [60, '淡金北新', '新市一路'] };

// 林鐵、糖鐵的區段速限表分直線與曲線 [直線, 曲線, 起站, 迄站]
const FOREST = {
  'afr-main-1': [[25, 22], [30, 28, '嘉義', '北門'], [45, 40, '北門', '竹崎']], 'afr-main-2': [[25, 22]],
  'afr-main-3': [[25, 22], [25, 18, '二萬平', '神木']], 'afr-shenmu': [[25, 18]], 'afr-zhaoping': [[20, 18]], 'afr-zhushan': [[20, 18]],
  'tsc-xihu': [[15, 10]], 'tsc-qiaotou': [[15, 10]], 'tsc-wushulin': [[15, 10]], 'tsc-xinying': [[15, 10]], 'tsc-suantou': [[15, 10]], 'tsc-huwei': [[19, 10]],
};
// 糖鐵在平交道、站區、橋上也是彎道那個速限
const CAREFUL = /^tsc-/;

// 有逐字官方出處的彎道。里程是順行（-b）的官方 K 值，本專案的里程跟它同一把尺
const ZONES = {
  'tra-yilan': [{ from: 80100, to: 88000, kmh: [130, 130, 130], src: 'motc-6432' }, { from: 88000, to: 89300, kmh: [65, 85, 75], r: 306, src: 'ttsb-6432' }],
  'tra-north-link': [{ from: 51058, to: 51450, kmh: [115, 130, 130], r: 804, src: 'ttsb-408' }],
};
const STOCKS = ['regular', 'tilting', 'puyuma'];

// ── 各類線路的推算參數 ──────────────────────────────────
const table = T => R => { let i = 0; while (i < T.length - 2 && R > T[i + 1][0]) i++; const [a, b] = [T[i], T[i + 1]]; return a[1] + (b[1] - a[1]) * (R - a[0]) / (b[0] - a[0]); };
const five = v => Math.round(v / 5) * 5, ten = v => Math.floor((v + 3) / 10) * 10;
const CODES = [80, 65, 55];                     // 北捷高運量速度碼裡彎道用得到的幾格，正線最小半徑約 200 公尺
// 台鐵。一般車：新馬 R306→65、和仁 R804→115 兩個現場標誌連成的直線（每 100 公尺差 10 km/h，跟規劃報告的表同斜率）
// 傾斜式與普悠瑪：規劃報告表 4.3-3 的普悠瑪欄；行車電報規定普悠瑪在 R600 以下照傾斜式標誌減 10，所以傾斜式加回 10
const TRA = {
  regular: R => R < 300 ? 65 * Math.sqrt(R / 300) : 35 + R / 10,
  tilting: R => R < 300 ? 85 * Math.sqrt(R / 300) : R >= 700 ? 999 : table([[300, 85], [400, 100], [500, 110], [600, 120], [700, 130]])(R),
  puyuma: R => R < 300 ? 75 * Math.sqrt(R / 300) : R >= 700 ? 999 : table([[300, 75], [400, 90], [500, 100], [600, 110], [700, 130]])(R),
};
// 標準軌：超高 150 mm、不足量 25 mm；高鐵放寬到 280 mm；輕軌幾乎沒有超高，用側向 0.8 m/s²
const cant = mm => R => Math.sqrt(127 * R * mm / 1500);
// 轉不到 0.08 弧度的彎多半只有一個方向量得到，是描點雜訊；高鐵 300 區間最小半徑 6250 公尺，門檻提高到 0.3
// half 三點圓的半弦、mean 平均窗、turn 至少轉幾弧度、gap 比這短的高速段不單獨開放、keep 速限段最短、flat 小於這個曲率當直線
// signed OSM 逐段標了現場速限（其他線的 130、80、50 多半是整線一個值，只當上限）
// grade 坡度上限‰、yard 站內坡度‰、sigma 平滑、stand 站區半長、tol 變坡點容許誤差
const KIND = {
  main: { half: 75, mean: 150, gap: 800, keep: 150, step: 10, round: five, min: 40, speed: TRA, flat: 1 / 3000, every: 20, grade: 25, yard: 3.5, sigma: 250, stand: 130, tol: 0.6 },
  branch: { half: 40, mean: 80, gap: 400, keep: 100, step: 5, round: five, min: 25, speed: TRA, signed: true, flat: 1 / 2000, every: 20, grade: 35, yard: 3.5, sigma: 120, stand: 70, tol: 0.5 },
  hsr: { half: 150, mean: 300, turn: 0.3, gap: 2000, keep: 400, step: 10, round: ten, min: 70, speed: { regular: cant(280) }, flat: 1 / 15000, every: 50, grade: 25, yard: 2, sigma: 500, stand: 220, tol: 0.8 },
  heavy: { half: 30, mean: 60, gap: 300, keep: 80, step: 10, round: v => CODES.find(c => v >= c - 1.5), min: 55, speed: { regular: cant(175) }, flat: 1 / 1500, every: 10, grade: 40, yard: 3, sigma: 80, stand: 75, tol: 0.35 },
  metro: { half: 25, mean: 50, gap: 300, keep: 80, step: 10, round: ten, min: 20, speed: { regular: cant(175) }, flat: 1 / 1500, every: 10, grade: 40, yard: 3, sigma: 80, stand: 75, tol: 0.35 },
  tram: { half: 12, mean: 24, gap: 150, keep: 40, step: 5, round: five, min: 15, speed: { regular: R => 3.6 * Math.sqrt(0.8 * R) }, flat: 1 / 800, every: 10, grade: 60, yard: 10, sigma: 60, stand: 25, tol: 0.3 },
  forest: { half: 15, mean: 30, gap: 300, keep: 60, step: 1, flat: 1 / 800, every: 10, grade: 62.5, yard: 12, sigma: 60, stand: 60, tol: 0.4 },
};
const kindOf = id => /^(afr|tsc)/.test(id) ? 'forest' : /^thsr/.test(id) ? 'hsr' : /^tra-(jiji|neiwan|pingxi|shenao|liujia)/.test(id) ? 'branch'
  : /^tra/.test(id) ? 'main' : /^(ntdlrt|ntalrt|krtc-C)/.test(id) ? 'tram' : /^mrt-(BL|R|G|O)/.test(id) ? 'heavy' : 'metro';
const LINE = {
  'tsc-xihu': { gap: 120 }, 'tsc-qiaotou': { gap: 120 }, 'tsc-wushulin': { gap: 120 }, 'tsc-xinying': { gap: 120 }, 'tsc-suantou': { gap: 120 }, 'tsc-huwei': { gap: 120 }, 'tra-liujia': { grade: 25 }, 'tymc-A': { gap: 400 }, 'ntalrt-K': { signed: true }, 'sanying-LB': { round: five },   // 六家是新建高架支線；機捷跑到 100
  'mrt-BR': { round: five, speed: { regular: R => 3.6 * Math.sqrt(1.47 * R) } },                                     // 膠輪：10% 超高加側向 0.05 g
};
const rulesOf = id => ({ ...KIND[kindOf(id)], ...LINE[groupOf(id)] });

// ── OpenStreetMap 標籤 ──────────────────────────────────
const PY = `
import sys, json, osmium as o
src = sys.argv[1]; ways = {}; near = {}; keep = []; ends = {}
for w in o.FileProcessor(src, o.osm.WAY).with_filter(o.filter.KeyFilter('railway')):
    t = w.tags; ways[w.id] = [t.get('maxspeed'), t.get('maxspeed:nontilttrain') or t.get('maxspeed:general'), t.get('service'), t.get('maxspeed:tilting')]; r = [n.ref for n in w.nodes]
    for i, n in enumerate(r): near.setdefault(n, []).append((w.id, r[i-1] if i else n, r[i+1] if i+1 < len(r) else n))
for n in o.FileProcessor(src, o.osm.NODE).with_filter(o.filter.KeyFilter('railway')):
    t = n.tags; v = t.get('railway:signal:speed'); k = 'sign' if v else {'level_crossing': 'crossing', 'switch': 'switch'}.get(t['railway'])
    if k and n.id in near: keep.append((k, n.id, n.location.lon, n.location.lat, v or t.get('name', ''), t.get('railway:signal:direction', '')))
want = {x for k, i, *_ in keep if k == 'sign' for q in near[i] for x in q[1:]}
for n in o.FileProcessor(src, o.osm.NODE).with_filter(o.filter.IdFilter(list(want) or [0])): ends[n.id] = [n.location.lon, n.location.lat]
print(json.dumps({'date': o.io.Reader(src).header().get('timestamp')[:10], 'ways': ways,
  'nodes': [{'kind': k, 'lon': x, 'lat': y, 'text': v, 'dir': d, 'ways': [q[0] for q in near[i]], 'along': [ends[near[i][0][1]], ends[near[i][0][2]]] if k == 'sign' else None} for k, i, x, y, v, d in keep]}))
`;
const TAGS = path.join(ROOT, 'scripts/drive_osm.json');
function readOsm(pbf) {
  const d = JSON.parse(pbf ? execFileSync('python3', ['-c', PY, pbf], { maxBuffer: 1 << 28, encoding: 'utf8' }) : fs.readFileSync(TAGS, 'utf8'));
  const byWay = new Map();
  for (const n of d.nodes) { n.at = tm2(n.lon, n.lat); for (const w of n.ways) { const k = String(w); if (!byWay.has(k)) byWay.set(k, []); byWay.get(k).push(n); } }
  return { ...d, byWay };
}
// 只留路線經過的那些 way；PBF 裡已經沒有的記成 null
function saveOsm({ date, ways, nodes }, used) {
  const near = nodes.map(({ at, ...n }) => ({ ...n, ways: n.ways.filter(w => used.has(String(w))) })).filter(n => n.ways.length);
  fs.writeFileSync(TAGS, `{"date":"${date}","ways":{\n${[...used].sort((a, b) => a - b).map(w => `"${w}":${JSON.stringify(ways[w] ?? null)}`).join(',\n')}\n},"nodes":[\n${near.map(n => JSON.stringify(n)).join(',\n')}\n]}\n`);
}

// ── 執行車窗頁自己的程式 ────────────────────────────────
const folder = id => id.startsWith('tra-') ? 'tra/' : id.startsWith('mrt-') ? '' : 'all/';
const groupOf = id => id.slice(0, -2);
const esc = s => s.replace(/\$/g, '\\$');
function sandbox(search) {
  const w = {
    URL, URLSearchParams, performance, console: { ...console, warn() {} }, navigator: {}, Event: class {}, history: { replaceState() {} },
    setTimeout() {}, clearTimeout() {}, requestAnimationFrame() {}, addEventListener() {},
    location: { search, pathname: '/ride/', replace() {} },
    document: { baseURI: 'http://x/ride/runtime/', currentScript: null, documentElement: { classList: { add() {} } }, createElement: () => ({}), head: { appendChild() {} } },
  };
  w.window = w.self = w.globalThis = w;
  return vm.createContext(w);
}
// 車包是壓過的：排版後同一層函式縮排相同，照縮排把用到的宣告一段一段取出來
const packs = new Map();
function pack(file) {
  if (packs.has(file)) return packs.get(file);
  const { transformSync } = createRequire(import.meta.url)('esbuild');
  const L = transformSync(read(file), { charset: 'utf8', legalComments: 'none' }).code.split('\n'), depth = L.map(l => l.search(/\S/));
  const line = (re, from = 0) => { const i = L.findIndex((l, k) => k >= from && re.test(l)); if (i < 0) throw Error(`${file} 結構改變：${re}`); return i; };
  const boot = line(/(?:let|,) n = .*L\$90\)/), make = L[boot].match(/([\w$]+)\((?:part\$23\.route|[\w$]+), L\$90\)/)[1];
  const phys = line(/\.railPhysical\)|part\$23\.physical\)/, boot), rail = L[phys].match(/= ([\w$]+)\(/)[1];
  const station = L[line(/layerFix = /, phys)].match(/, ([\w$]+)\([\w$]+\);\s*$/)[1];
  let k = line(/\.nearLowPortal = /);
  while (!/^\s*function [\w$]+\(\w+, \w+, \w+\)/.test(L[k])) k--;
  const place = L[k].match(/function ([\w$]+)/)[1], home = line(new RegExp(`^\\s*function ${esc(make)}\\(`));
  const until = (i, ind, stop) => { let j = i + 1; while (j < L.length && !(depth[j] === ind && (stop || !/[)\]}]/.test(L[j][ind])))) j++; return j; };
  // 函式、類別、變數，或多行 var 裡接在後面的類別（}, X = class {）；同名有好幾個時取離站間函式最近的
  const decl = name => {
    const e = esc(name), own = new RegExp(`^(?:(?:async )?(?:function\\*? ${e}\\(|class ${e}[ {])|(?:var|let|const) (?:.*, )?${e} = )`);
    const rest = new RegExp(`^\\}, ${e} = class `), exported = new RegExp(`^[\\w$]+\\(${e}, \\{ \\w+: \\(\\) => `);
    for (let ind = depth[home]; ind >= 0; ind -= 2) {
      let hit = null, more = null;
      L.forEach((l, i) => {
        if (depth[i] !== ind) return;
        const t = l.slice(ind);
        if ((own.test(t) || rest.test(t)) && (hit == null || Math.abs(i - home) < Math.abs(hit - home))) hit = i;
        else if (exported.test(t)) more = i;
      });
      if (hit == null) continue;
      const tail = L[hit][ind] === '}', text = L.slice(hit, until(hit, ind, tail)).join('\n').slice(ind);
      return tail ? `var ${text.slice(3)}\n}` : text + (more == null ? '' : `\n${L.slice(more, until(more, ind)).join('\n')}`);
    }
    return null;
  };
  const p = { names: [make, rail, station, place], decl };
  packs.set(file, p);
  return p;
}
function openPage(id, ground) {
  const dir = folder(id), base = `ride/${dir}runtime/`, w = sandbox(`?line=${id}&stop=0`);
  const run = (code, filename) => vm.runInContext(code, w, { filename }), load = f => run(read(base + f), f);
  run(read(`ride/${dir}routes.js`), 'routes.js');
  const { shared, settings, routes } = w.rideRoutes, key = dir ? id : groupOf(id);
  w.location.search = `?${new URLSearchParams({ ...shared, ...settings[key], line: id, stop: '0' })}`;
  if (dir === 'tra/') for (const f of ['joints', 'yards-map', 'view']) run(read(`ride/tra/${f}.js`), f);
  const lamps = read('ride/tra/runtime/modules/signals/ride-sg7.js'), open = lamps.replace('window.RideSignals =', 'window.signals7 = {layout, points}; window.RideSignals =');
  if (open === lamps) throw Error('ride-sg7.js 結構改變');
  run(open, 'ride-sg7.js');
  for (const f of ['catalog', 'speed59', 'modules/running-time/run90', ...(dir === 'all/' ? ['modules/running-time/run92'] : []), 'modules/dwell/dwell93', 'modules/intervals/dwell94']) load(`${f}.js`);
  for (const f of routes[key].preload) if (/^modules\/(curves|stopping|doors\/sp1x|stations\/stop)/.test(f)) load(f);
  if (/^(afr|tsc)-/.test(id)) load('modules/stopping/afr-berth.js');
  if (ground) load('ground/tainan.js');
  load(ground ? `ground/curves/${id}.js` : `modules/curves/data/js/${id}.js`);
  for (const f of [`lines/${id}.js`, `physical/${id}.js`]) load(w.tainanGround?.file(f) ?? f);
  if (!dir) load('modules/signals/switches.js');
  const row = w.catalog.find(r => r.id === id), file = `ride/${dir}packs/${routes[key].pack}.js`, P = pack(file);
  row.p = w.railPath;
  if (dir === 'tra/') {
    const src = read(file), a = src.indexOf('??={},{');
    if (a >= 0 && a < 200) { let j = a + 6, d = 0; const i = j; for (; j < src.length; j++) if (src[j] === '{') d++; else if (src[j] === '}' && !--d) break; w.rideRoutes.yards1221 = run(`(${src.slice(i, j + 1)})`); }
  }
  const got = new Set();
  function need(n) {
    const code = !got.has(n) && P.decl(n);
    if (!code) throw Error(`${id} 車包裡找不到 ${n}`);
    got.add(n);
    retry(() => run(code.replace(/^(?:let|const) /, 'var ').replace(/^class ([\w$]+)/, 'var $1 = class $1'), n));
  }
  function retry(f) { for (;;) try { return f(); } catch (e) { const m = /^(\S+) is not defined$/.exec(e?.message); if (!m) throw e; need(m[1]); } }
  P.names.forEach(need);
  const [make, rail, station, place] = P.names, joints = w.rideRoutes.joints, steps = row.stations.slice(1).map((_, leg) => ({ line: id, leg }));
  // onto：開完這一段直通的下一段（換線車站的月台側別要看接哪條線）
  const trip = (i, onto) => retry(() => {
    const t = w[make](row, i), ends = joints ? around(joints, onto ? [...steps.slice(0, i + 1), onto] : steps, i) : {};
    t.scene23 = ends.id || `${id}/${i}`;
    lay(t, ends); w[rail](t, { ...w.railPhysical }); w[station](t); dress(t, ends, null, id.startsWith('tra-') ? w.stop90 : null); w[place](t, ...t.position(0)); w.rideRoutes.rail1221?.(t); w.stop90?.fit?.(t);
    if (/^(krtc-C|ntalrt|ntdlrt)-/.test(id)) for (const e of [t.style.from, t.style.to]) turn(t, e);
    return t;
  });
  return { id, w, row, trip, retry };
}

// ── 數列工具 ────────────────────────────────────────────
const median = (a, r) => a.map((_, i) => { const v = a.slice(Math.max(0, i - r), i + r + 1).sort((x, y) => x - y); return v[v.length >> 1]; });
function mean(a, r) { const c = [0]; for (const v of a) c.push(c.at(-1) + v); return a.map((_, i) => { const p = Math.max(0, i - r), q = Math.min(a.length, i + r + 1); return (c[q] - c[p]) / (q - p); }); }
function gauss(a, sigma) {
  const r = Math.ceil(sigma * 3), w = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma))), total = w.reduce((x, y) => x + y), n = a.length;
  const at = k => k < 0 ? 2 * a[0] - a[Math.min(n - 1, -k)] : k >= n ? 2 * a[n - 1] - a[Math.max(0, 2 * n - 2 - k)] : a[k];
  return a.map((_, i) => w.reduce((s, x, j) => s + x * at(i + j - r), 0) / total);
}
// 有號曲率（右彎為正）：前後各 half 公尺三點定圓
function bend(g, half) {
  const k = Math.round(half / D), { X, Y } = g, n = X.length;
  return X.map((_, i) => {
    const a = i - k, c = i + k;
    if (a < 0 || c >= n) return 0;
    const ux = X[i] - X[a], uy = Y[i] - Y[a], vx = X[c] - X[i], vy = Y[c] - Y[i];
    return -2 * (ux * vy - uy * vx) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) * Math.hypot(ux + vx, uy + vy) || 1);
  });
}

// ── 速限 ────────────────────────────────────────────────
const inside = (table, names, i) => { let hit = table[0]; for (const row of table) { const [a, b] = row.slice(-2).map(n => names.indexOf(n)); if (a >= 0 && b >= 0 && i >= Math.min(a, b) && i < Math.max(a, b)) hit = row; } return hit; };
function limitsOf(g, osm, stock) {
  const { p } = g, group = groupOf(g.id), names = g.stations.map(s => s.name), N = Math.ceil(g.length / D), off = PAD / D, col = STOCKS.indexOf(stock);
  const { k } = g, K = i => Math.abs(k[i + off]);
  const cell = Array(N), fixed = new Uint8Array(N);        // fixed：現場標誌或官方值，不再用曲線推算
  const paint = (a, b, f) => { for (let i = Math.max(0, Math.ceil(a / D)); i < N && i * D < b; i++) f(i); };
  const forest = FOREST[group];
  g.legs.forEach((leg, i) => {
    const [kmh, curve] = inside(forest ?? CAPS[group] ?? metroCap, names, i);
    paint(leg.m0 - 1, i === g.legs.length - 1 ? 1e9 : leg.m0 + leg.length, j => { cell[j] = forest ? { kmh, curve, src: 'official' } : { kmh, src: 'line' }; });
  });
  if (CAREFUL.test(g.id)) for (const [a, b] of [...g.crossings.map(c => [c.m - 10, c.m + 10]), ...g.stations.map(s => s.platform ?? [s.m - 20, s.m + 20]), ...g.runs.filter(r => r[2] === 1)])
    paint(a, b, j => { cell[j] = { kmh: cell[j].curve ?? cell[j].kmh, src: 'official' }; fixed[j] = 1; });
  // 幹線整段一個 130／110 是線路上限；分列傾斜與非傾斜、或低於該線上限的才是現場標誌
  const skip = (OSM_OFF[group] ?? []).map(n => g.stations[names.indexOf(n)].m).sort((a, b) => a - b);
  for (const [a, b, , way] of g.runs) {
    const [max, slow] = (osm.ways[way] ?? []).slice(0, 2).map(v => Number.parseInt(v, 10) || 0);
    // 幹線與高鐵側線的值只管進側線停靠的車；北捷高運量只標了 80 與新北投支線的 25，支線另有出處
    if (!max || g.kind === 'heavy' || (osm.ways[way][2] && (g.kind === 'hsr' || g.kind === 'main'))) continue;
    // 分列的是傾斜式與一般車兩個值；普悠瑪在 R600 以下（標誌 120 以下）再減 10，新馬彎標的 75 已經是減過的
    const posted = { regular: slow, tilting: max, puyuma: max <= 120 && !osm.ways[way][3] ? max - 10 : max };
    paint(a, b, j => {
      if (j * D >= skip[0] && j * D < skip[1]) return;
      const sign = slow || p.signed || (g.kind !== 'main' && g.kind !== 'hsr' && max < cell[j].kmh);
      if (sign) { cell[j] = { kmh: slow ? posted[stock] : max, src: 'osm' }; fixed[j] = 1; }
      else if (max < cell[j].kmh) cell[j] = { kmh: max, src: 'osm' };
    });
  }
  // 一面標誌管到下一面；頭尾沒標誌的地方只當上限
  g.signs.forEach((s, i) => {
    const next = g.signs[i + 1]?.m;
    paint(i ? s.m : 0, next ?? 1e9, j => { cell[j] = { kmh: s.kmh, src: 'osm' }; fixed[j] = next && j * D >= s.m ? 1 : 0; });
  });
  for (const z of ZONES[group] ?? []) {
    const [a, b] = [g.official(z.from), g.official(z.to)].sort((x, y) => x - y);
    paint(a, b, j => { cell[j] = { kmh: z.kmh[col], src: 'official', ...(z.r && { r: z.r }) }; fixed[j] = 1; });
  }
  if (NOTICE[group]) {
    const [kmh, ...ends] = NOTICE[group], [a, b] = ends.map(n => g.stations[names.indexOf(n)].m).sort((x, y) => x - y);
    paint(a, b, j => { if (cell[j].kmh > kmh) cell[j] = { kmh, src: 'official' }; });
  }
  // 現場速限牌（lib/drive_signs.mjs）最新，蓋過上面全部。只限一般車的白牌，其他車照這裡原本的上限；三種車都限的跟原值取小
  for (const z of signsOn(g, { D, PAD })) paint(z.a, z.b, j => {
    const kmh = z.kmh[col];
    if (kmh !== null && !(z.all && cell[j].kmh <= kmh)) cell[j] = { kmh, src: 'sign', ...(z.r && { r: z.r }) };
    fixed[j] = 1;
  });
  // 每個彎收成一個值：同方向彎、推算值比上限低一級以上的連續範圍
  const guess = cell.map((c, i) => fixed[i] || K(i) < 1e-6 ? 999 : forest ? (K(i) > 1 / 250 ? c.curve : 999) : p.round(Math.max(p.min, p.speed[stock](1 / K(i)))));
  const slow = cell.map((c, i) => guess[i] <= c.kmh - p.step);
  const put = (a, b) => {
    let low = 999, p0 = a, p1 = b;
    for (let i = a; i <= b; i++) low = Math.min(low, guess[i]);
    while (guess[p0] > low + 10) p0++;
    while (guess[p1] > low + 10) p1--;
    if ((p0 - a) * D >= p.gap) put(a, p0 - 1); else p0 = a;
    if ((b - p1) * D >= p.gap) put(p1 + 1, b); else p1 = b;
    let at = p0;
    for (let i = p0; i <= p1; i++) if (K(i) > K(at)) at = i;
    const more = Math.max(0, Math.ceil((p.keep / D - (p1 - p0)) / 2)), r = Math.round(1 / K(at));
    for (let i = Math.max(0, p0 - more); i <= Math.min(N - 1, p1 + more); i++) if (!fixed[i] && low < cell[i].kmh) cell[i] = { ...cell[i], kmh: low, src: forest ? 'official' : 'curve', r };
  };
  for (let i = 0; i < N; i++) {
    if (!slow[i]) continue;
    let j = i, turn = 0;
    const s = Math.sign(k[i + off]);
    while (j < N && slow[j] && Math.sign(k[j + off]) === s) { turn += K(j) * D; j++; }
    if (turn > (p.turn ?? 0.08)) put(i, j - 1);
    i = j - 1;
  }
  return join(cell, g.length, p);
}
// 合併成段；兩邊都比較慢又短到用不上的高速段降下來，只慢一點點又很短的推算段拿掉
function join(cell, length, p) {
  const S = [];
  cell.forEach((c, i) => {
    const s = S.at(-1);
    if (s && s.kmh === c.kmh && s.src === c.src) { s.b = (i + 1) * D; if (c.r) s.r = Math.min(s.r ?? c.r, c.r); } else S.push({ a: i * D, b: (i + 1) * D, ...c });
  });
  S.at(-1).b = length;
  const drop = (i, j) => {
    const a = Math.min(i, j);
    S.splice(a, 2, { ...S[j], a: S[a].a, b: S[a + 1].b });
    for (const q of [a, a - 1]) {
      const x = S[q], y = S[q + 1];
      if (x && y && x.kmh === y.kmh && x.src === y.src) S.splice(q, 2, { ...x, b: y.b, ...((x.r || y.r) && { r: Math.min(x.r ?? 1e9, y.r ?? 1e9) }) });
    }
  };
  const same = i => { let a = i, b = i; while (S[a - 1]?.kmh === S[i].kmh) a--; while (S[b + 1]?.kmh === S[i].kmh) b++; return [a, b]; };
  for (;;) {
    let best = null;
    S.forEach((s, i) => {
      const [a, b] = same(i), before = S[a - 1]?.kmh ?? 0, after = S[b + 1]?.kmh ?? 0, size = S[b].b - S[a].a;
      // 現場牌照原樣留著。線的頭尾接著別條線，車是照原速開進來的，旁邊是現場牌就只併很短的
      const gap = !(before && after) && (S[a - 1] ?? S[b + 1])?.src === 'sign' ? p.gap / 2 : p.gap;
      if (s.src !== 'sign' && (before || after) && s.kmh > before && s.kmh > after && size < gap && (!best || size < best.size)) best = { size, i: before >= after ? a : b, to: before >= after ? a - 1 : b + 1 };
    });
    if (best) { drop(best.i, best.to); continue; }
    const step = S.findIndex((s, k) => s.src !== 'sign' && k && k < S.length - 1 && s.b - s.a < p.keep && (S[k - 1].kmh - s.kmh) * (s.kmh - S[k + 1].kmh) > 0);
    if (step > 0) { drop(step, S[step - 1].kmh < S[step + 1].kmh ? step - 1 : step + 1); continue; }
    const i = S.findIndex((s, k) => s.src === 'curve' && k && k < S.length - 1 && s.b - s.a < p.gap && Math.min(S[k - 1].kmh, S[k + 1].kmh) > s.kmh && Math.min(S[k - 1].kmh, S[k + 1].kmh) <= s.kmh * 1.1);
    if (i < 0) return S;
    drop(i, S[i - 1].kmh <= S[i + 1].kmh ? i - 1 : i + 1);
  }
}

// ── 坡度：平滑 → 上下包絡取中（一定守得住上限）→ 收成少數變坡點 ──
function gradeOf(g) {
  const { p } = g, dx = 10, z = g.Z.filter((_, i) => i % (dx / D) === 0), n = z.length;
  // 站內到月台外 25 公尺為止：坡度不會貼著月台端開始變
  const yards = g.stations.map(({ m, platform: [a, b] = [m, m] }) => [Math.min(m - p.stand, a - 25), Math.max(m + p.stand, b + 25)].map(x => Math.round((x + PAD) / dx)));
  const lim = Array.from({ length: n - 1 }, (_, i) => (yards.some(([a, b]) => i >= a && i < b) ? p.yard : p.grade) * dx / 1000);
  const q = gauss(z, p.sigma / dx), U = q.slice(), L = q.slice();
  for (let i = 1; i < n; i++) { U[i] = Math.min(U[i], U[i - 1] + lim[i - 1]); L[i] = Math.max(L[i], L[i - 1] - lim[i - 1]); }
  for (let i = n - 2; i >= 0; i--) { U[i] = Math.min(U[i], U[i + 1] + lim[i]); L[i] = Math.max(L[i], L[i + 1] - lim[i]); }
  const h = U.map((u, i) => (u + L[i]) / 2), first = PAD / dx, last = Math.ceil((g.length + PAD) / dx), on = new Set([first, last]);
  for (const e of yards.flat()) if (e > first && e < last) on.add(e);
  const cut = (a, b) => {
    let far = 0, at = -1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs(h[i] - (h[a] + (h[b] - h[a]) * (i - a) / (b - a))); if (d > far) { far = d; at = i; } }
    if (far > p.tol) { on.add(at); cut(a, at); cut(at, b); }
  };
  const marks = [...on].sort((a, b) => a - b);
  for (let i = 1; i < marks.length; i++) cut(marks[i - 1], marks[i]);
  return [...on].sort((a, b) => a - b).map(i => [i * dx - PAD, round(h[i], 2)]);
}

// 輕軌側別待考的站：左邊被別的股道擠到放不下月台、右邊寬得多時，車窗頁蓋月台那一刻才改放右邊。這裡照同一條規則先算
function turn(t, e) {
  if (e.spec.side) return;
  const n = Math.ceil(e.cap / 1.55), step = e.cap / n, free = [10, 10];
  for (let s = e.s - e.cap; s < e.s + e.cap + 0.01; s += step / 2) for (const x of t.style.neighbors(s, t.style.crossSection(s))) {
    const k = +(x.delta > 0); if (x.type.kind !== 2 && Math.abs(x.y - t.at(s).y) < 3.6) free[k] = Math.min(free[k], Math.abs(x.delta) - 1.54 - e.d);
  }
  if (free[0] < 1.5 && free[1] > free[0] + 0.4 || t.id === 'ntalrt-K-b' && e.spec.code === 'K06') e.side = 1;
}

// ── 一個方向 ────────────────────────────────────────────
function survey(id, osm, ground) {
  const page = openPage(id, ground), { w, row } = page, st = row.stations, s0 = st[0].s, length = st.at(-1).s - s0, at = w.curve90.curve(w.curve90Data[id]);
  const p = rulesOf(id), g = { id, spare: id.startsWith('tra-') && w.stop90.data[id].m, kind: kindOf(id), p, system: row.system, line: row.line, length, X: [], Y: [], Z: [], stations: [], legs: [], runs: [], posts: [], turnouts: [] };
  for (let i = 0; i * D <= length + 2 * PAD; i++) { const q = at(s0 - PAD + i * D, 0); g.X.push(q[0]); g.Y.push(q[1]); g.Z.push(q[2]); }
  g.k = mean(median(bend(g, p.half), 2), Math.round(p.mean / 2 / D));
  const stand = (s, e, m) => ({ name: s.name, code: s.code, m, ...(!SHUT.test(s.name) && e.side && { side: e.side < 0 ? 'left' : 'right', platform: [round(m - (e.back ?? e.cap)), round(m + (e.front ?? e.cap))] }) });
  for (let i = 0; i < st.length - 1; i++) {
    const t = page.trip(i), m0 = st[i].s - s0, { runs, types } = t.physical;
    // 台鐵的停點隨車長變，檔裡記的是停點表預設的車長；林鐵整列停在月台正中間
      const halt = id.startsWith('tra-') ? w.stop90.leg(id, i) : /^(afr|tsc)-/.test(id) ? { a: w.stop90.at(id, i), b: w.stop90.at(id, i + 1) } : { a: 0, b: 0 };
    const leg = { m0, length: t.length, stopA: t.s90a ?? halt.a, stopB: t.s90b ?? t.length + halt.b, duration: t.duration };
    if (!i) g.stations.push(stand(st[0], t.style.from, 0));
    g.stations.push(stand(st[i + 1], t.style.to, st[i + 1].s - s0));
    for (const [a, b, k] of runs) if (b > t.a.s && a < t.b.s) g.runs.push([Math.max(a, t.a.s) - s0, Math.min(b, t.b.s) - s0, types[k].kind, String(types[k].way)]);
    if (id.startsWith('tra-')) {
      // 號誌機立在兩根電桿中間，頁面的電桿從這趟的起點每 50 公尺數一根：起點不同位置就不同，所以每 2 公尺一種，25 種各擺一次
      const plans = Array.from({ length: 25 }, (_, k) => { t.phase23 = 2 * k; return page.retry(() => w.signals7.layout(t)); }), [plan] = plans;
      leg.tracks = plan.double ? 2 : 1;
      const end = i === st.length - 2 ? t.length + 300 : t.length;        // 相鄰兩段會各畫一次交界處的號誌機
      g.posts.push(plans.map(p => p.list.filter(x => x.way === 1 && x.kind !== 'go' && x.s >= 0 && x.s < end).flatMap(x => [x.s, 'hsb'.indexOf(x.kind[0])])));
      for (const x of plan.turnouts) if (x.s >= 0 && x.s < t.length) g.turnouts.push([m0 + x.s, x.way]);
    } else if (/^(afr|tsc)-/.test(id)) leg.tracks = 1;
    g.legs.push(leg);
  }
  // 直通別條線時月台在另一側的站：via 記「接哪個方向」時在哪一側
  if (id.startsWith('tra-')) for (const key of Object.keys(w.rideRoutes.joints)) {
    const [[from, i], [line, leg]] = key.split('>').map(x => x.split('/')); if (from !== id || !line) continue;
    const s = g.stations[+i + 1], side = page.trip(+i, { line, leg: +leg }).style.to.side < 0 ? 'left' : 'right';
    if (side !== s.side) s.via = { ...s.via, [line]: side };
  }
  // 從這站開出的車停同一座島式月台的另一側
  for (const { start, docks } of mainTracks[id] ?? []) if (start !== undefined) g.stations[start].start = docks[start][0] < 0 ? 'right' : 'left';
  const ways = new Set(g.runs.map(r => r[3])), seen = new Set(), marks = [];
  for (const way of ways) for (const n of osm.byWay.get(way) ?? []) if (!seen.has(n)) { seen.add(n); const hit = project(g, n.at, 8); if (hit != null) marks.push({ ...n, m: hit }); }
  marks.sort((a, b) => a.m - b.m);
  if (!id.startsWith('tra-')) {
    const absolute = w.rideSwitches?.[id] ?? marks.filter(n => n.kind === 'switch').map(n => [n.m + s0, 0]);
    const local = ([s, dir]) => [s - s0, dir];
    g.turnouts = switches(id, absolute).map(local);
    if (id.startsWith('thsr-main-')) g.turnouts = hsrSwitches(id, g.legs, g.turnouts);
    if (id.startsWith('tymc-A-')) g.expressTurnouts = switches(id, absolute, true).map(local);
    if (/^mrt-R-[ab]$/.test(id)) g.beitouTurnouts = switches(id, absolute, true).map(local);
  }
  // 速限標只算對著本方向的：標誌方向是相對 way 的畫線方向
  g.signs = marks.filter(n => n.kind === 'sign' && n.m < length).filter(n => {
    const [a, b] = n.along.map(q => tm2(...q)), i = clamp(Math.round((n.m + PAD) / D), 1, g.X.length - 2);
    const along = (b[0] - a[0]) * (g.X[i + 1] - g.X[i - 1]) + (b[1] - a[1]) * (g.Y[i + 1] - g.Y[i - 1]) > 0;
    return along === (n.dir !== 'backward');
  }).map(n => ({ m: n.m, kmh: Number(n.text) })).filter(n => n.kmh > 10);       // 10 是道岔往機廠那一側的
  g.crossings = id.startsWith('tra-') ? [...CROSSINGS, ...(ground ? CLOSED : [])].map(c => ({ m: project(g, c.at, 25), at: c.at, name: c.name })).filter(c => c.m != null).sort((a, b) => a.m - b.m)
    : marks.filter(n => n.kind === 'crossing').map(n => ({ m: n.m, at: n.at, ...(n.text && { name: n.text }) }));
  return g;
}
const CROSSINGS = JSON.parse(read('data/crossings.json')).crossings.map(c => ({ name: c.name, at: tm2(c.lon, c.lat) }));
// 臺南段地下化時拿掉的平交道，座標取自台鐵平交道公開資料（清單見 lib/crossings_removed.mjs）；只有地面版用
const CLOSED = [
  ['實踐路(舊名大光路)', 23.013268, 120.219986],
  ['東豐路', 23.00384, 120.214276],
  ['青年路', 22.991508, 120.21194],
  ['大同路141巷', 22.986029, 120.213335],
  ['榮譽路', 22.974497, 120.216993],
  ['生產路', 22.964666, 120.217364],
  ['龍寶路', 22.960495, 120.217514],
  ['空軍後勤部', 22.958296, 120.217844],
].map(([name, lat, lon]) => ({ name, at: tm2(lon, lat) }));
const GROUND = 'tra-west-south';
// 車窗裡軌道比路高三公尺以上、路從底下過去的，畫面上不是平交道，也就不鳴笛、沒有人等。編號是座標（百公尺）
const OVER = new Set([
  'x2046-26033', 'x2056-26042', 'x2080-26034', 'x2094-26032', 'x2101-26048', 'x2136-26034', 'x2187-26001', 'x2242-25989',
  'x2052-26039', 'x2057-26829', 'x2218-26369', 'x2235-26368', 'x2239-26369', 'x2256-26362', 'x2053-24783', 'x3305-27793',
  'x3017-26402', 'x2890-26094', 'x2071-26443', 'x1967-26183', 'x1807-25767', 'x1807-25746', 'x1732-25343', 'x3355-27212',
]);
const crossingId = at => 'x' + at.map(v => Math.round(v / 100)).join('-');
// 投影到線形，超過 max 公尺或落在線外就不算
function project(g, [E, N], max) {
  let best = Infinity, at = 0;
  for (let i = 0; i < g.X.length; i++) { const d = (g.X[i] - E) ** 2 + (g.Y[i] - N) ** 2; if (d < best) { best = d; at = i; } }
  const m = at * D - PAD;
  return best <= max * max && m > 0 && m < g.length ? m : null;
}
// ── 有人等著打招呼的地方 ──────────────────────────────
const GREETS = /^(tra|afr|tsc|krtc-C|ntdlrt|ntalrt)/;
// 平交道以外，只有這些有名的地方會有人看火車。每一處都在畫面上看過，旁邊有平地擺得下觀景平台才放。編號、哪一站往前（負的是往回）幾公尺、在左邊（-1）還是右邊（1），都照 a 方向；名稱是中英日韓
const SIGHTS = {
  'tra-south-link': [['duoliang', '金崙', -2789, -1, ['多良車站', 'Duoliang Station', '多良駅', '둬량역']]],
  'tra-pingxi': [
    ['shifen', '十分', 215, 1, ['十分老街', 'Shifen Old Street', '十分老街', '스펀 옛거리']],
    ['pingxi', '平溪', 210, -1, ['平溪老街', 'Pingxi Old Street', '平渓老街', '핑시 옛거리']],
    ['jingtong', '菁桐', -215, -1, ['菁桐老街', 'Jingtong Old Street', '菁桐老街', '징퉁 옛거리']],
  ],
  'tra-yilan': [
    ['waiao', '外澳', 331, 1, ['外澳海灘', 'Wai’ao Beach', '外澳ビーチ', '와이아오 해변']],
    ['houtong', '猴硐', -280, -1, ['猴硐貓村', 'Houtong Cat Village', '猴硐猫村', '허우퉁 고양이 마을']],
  ],
  'tra-neiwan': [['hexing', '合興', -197, 1, ['合興車站', 'Hexing Station', '合興駅', '허싱역']]],
  'tra-mountain': [['roundhouse', '彰化', -541, 1, ['彰化扇形車庫', 'Changhua Roundhouse', '彰化扇形車庫', '장화 부채꼴 차고']]],
  'tra-coast': [['roundhouse', '彰化', -541, 1, ['彰化扇形車庫', 'Changhua Roundhouse', '彰化扇形車庫', '장화 부채꼴 차고']]],
};
// crossings 是已經去掉重複的那張表。平交道優先，400 公尺內只留一個
function spotsOf(g, crossings, tunnels, bridges) {
  if (!GREETS.test(g.id)) return [];
  const out = [], near = 150;
  const blocked = m => [...tunnels, ...bridges].some(([a, b]) => m >= a && m <= b)
    || g.stations.some(({ m: x, platform: [a, b] = [x, x] }) => m > a - near && m < b + near);
  const add = (at, spot) => { if (!blocked(spot.m) && out.every(o => Math.abs(o.m - spot.m) >= 400)) out.push(spot); };
  // 雙向對到同一個來源座標，id 才會一樣。人在平交道兩側都有，side 只決定主要那一邊
  for (const c of crossings) {
    const [E, N] = c.at.map(v => Math.round(v / 100));
    add(c.at, { m: c.m, kind: 'crossing', id: crossingId(c.at), side: (E + N) % 2 ? 1 : -1 });
  }
  const way = g.id.endsWith('-b') ? -1 : 1;
  for (const [id, station, off, side] of SIGHTS[groupOf(g.id)] ?? []) {
    const m = round(g.stations.find(x => x.name === station).m + way * off, 0);
    if ([...tunnels, ...bridges].some(([a, b]) => m > a - 10 && m < b + 10) || out.some(o => Math.abs(o.m - m) < 400)) throw new Error(`${g.id} ${id} ${m} 在隧道、橋上或離平交道太近`);
    out.push({ m, kind: 'view', id, side: way * side });
  }
  return out.sort((a, b) => a.m - b.m);
}
// 景點的名稱；每段站間有幾個點給今日任務挑目標
function writeSpots(files) {
  const names = [...new Map(Object.values(SIGHTS).flat().map(x => [x[0], x[4]]))];
  fs.writeFileSync(path.join(ROOT, 'drive/data/spot_names.json'), `{\n${names.map(([id, n]) => `"${id}":${JSON.stringify(n)}`).join(',\n')}\n}\n`);
  // 跟 core/greet.js 一樣只算離起步、離停車點夠遠的；第一排是一般的車，第二排是煞得慢的機車牽引列車
  const legs = files.filter(t => t.spots?.length).map(t => {
    const before = /^(krtc-C|ntdlrt|ntalrt)/.test(t.id) ? [250] : /^(afr|tsc)/.test(t.id) ? [200, 200] : [1400, 2200];
    return [t.id, before.map(clear => t.legs.map((leg, i) => t.spots.filter(x => x.m >= t.stations[i].m + leg.stopA + 150 && x.m <= t.stations[i].m + leg.stopB - clear).length))];
  });
  fs.writeFileSync(path.join(ROOT, 'drive/data/spot_legs.js'), `// 每段站間有幾個打招呼的地方。scripts/build_drive_track.mjs 產生，不要手改。\nexport default {\n${legs.map(([id, n]) => `  '${id}': ${JSON.stringify(n)},`).join('\n')}\n};\n`);
}

// 雙向之間換里程：站對站線性對應
const mirror = (from, to) => m => {
  const a = from.stations, n = a.length;
  let i = 0;
  while (i < n - 2 && m > a[i + 1].m) i++;
  const u = (m - a[i].m) / (a[i + 1].m - a[i].m), p = to.stations[n - 1 - i].m, q = to.stations[n - 2 - i].m;
  return p + (q - p) * u;
};
const spans = (runs, kind, near) => { const out = []; for (const [a, b, k] of runs) if (k === kind) { const s = out.at(-1); if (s && a - s[1] < near) s[1] = round(b, 0); else out.push([round(a, 0), round(b, 0)]); } return out.filter(s => s[1] - s[0] >= 10); };
// 同一處的多條車道或前後兩段重複算到的，留先遇到的那個
const thin = (list, gap, at) => list.sort((a, b) => at(a) - at(b)).filter((x, i, a) => !i || at(x) - at(a[i - 1]) > gap);
// 林鐵分道：直通時要在這裡停下換向
const TURN = { '第一分道': 1, '第二分道': 1, '神木': 1 };

function toFile(g, osm) {
  const { p } = g, bends = [];
  for (let m = 0; m <= g.length; m += p.every) { const v = g.k[(PAD + m) / D]; bends.push(Math.abs(v) < p.flat ? 0 : Math.round(v * 1e5)); }
  const list = stock => limitsOf(g, osm, stock).map(s => [round(s.a, 0), s.kmh, s.src, ...(s.r ? [s.r] : [])]);
  const regular = list('regular'), other = g.kind === 'main' ? { tilting: list('tilting'), puyuma: list('puyuma') } : {};
  const ends = g.id.startsWith('afr-') ? g.stations.filter((s, i) => (!i || i === g.stations.length - 1) && TURN[s.name]).map(s => ({ m: round(s.m), name: s.name })) : [];
  const crossings = thin(g.crossings.filter(c => !OVER.has(crossingId(c.at))), g.kind === 'tram' ? 40 : 8, c => c.m).map(c => ({ ...c, m: round(c.m, 0) }));
  const tunnels = spans(g.runs, 2, 30), bridges = spans(g.runs, 1, 30);
  return {
    id: g.id, system: g.system, line: g.line, length: round(g.length, 2), ...(g.spare && { spare: g.spare }),     // spare：車頭離月台前端至少幾公尺
    stations: g.stations.map(s => ({ ...s, m: round(s.m, 2) })),
    legs: g.legs.map(({ m0, ...leg }) => Object.fromEntries(Object.entries(leg).map(([k, v]) => [k, round(v, 3)]))),
    limits: { regular, ...other }, grade: gradeOf(g), bends: { every: p.every, k: bends },
    tunnels, bridges,
    crossings: crossings.map(({ at, ...c }) => c),
    ...(GREETS.test(g.id) && { spots: spotsOf(g, crossings, tunnels, bridges) }),
    ...(g.posts.length && { posts: g.posts }),
    turnouts: thin(g.turnouts, 2, t => t[0]).map(t => [round(t[0], 0), t[1]]),
    ...(g.expressTurnouts && { expressTurnouts: thin(g.expressTurnouts, 2, t => t[0]).map(t => [round(t[0], 0), t[1]]) }),
    ...(g.beitouTurnouts && { beitouTurnouts: thin(g.beitouTurnouts, 2, t => t[0]).map(t => [round(t[0], 0), t[1]]) }),
    ...(ends.length && { switchbacks: ends }), ...(/^afr-main-2-/.test(g.id) && { reverse: true }),
  };
}

function build(pbf, only) {
  const osm = readOsm(pbf), all = ['tra/', '', 'all/'].flatMap(d => fs.readdirSync(path.join(ROOT, `ride/${d}runtime/lines`)).filter(f => f.endsWith('.js')).sort().map(f => f.slice(0, -3)));
  const used = new Set();
  fs.mkdirSync(OUT, { recursive: true });
  for (const group of new Set(all.map(groupOf))) {
    if (only.length && !only.some(x => groupOf(x) === group || x === group)) continue;
    const [a, b] = ['a', 'b'].map(d => survey(`${group}-${d}`, osm));
    a.official = mirror(b, a); b.official = m => m;
    for (const g of [a, b]) for (const run of g.runs) used.add(run[3]);
    for (const g of [a, b]) fs.writeFileSync(path.join(OUT, `${g.id}.json`), JSON.stringify(toFile(g, osm)));
    if (group === GROUND) {
      const old = ['a', 'b'].map(d => survey(`${group}-${d}`, osm, true));
      old[0].official = mirror(old[1], old[0]); old[1].official = m => m;
      for (const g of old) fs.writeFileSync(path.join(OUT, '../track_ground', `${g.id}.json`), JSON.stringify(toFile(g, osm)));
    }
    process.stdout.write(`${group} `);
  }
  console.log();
  const fresh = [...used].filter(w => osm.ways[w] === undefined);
  if (pbf && !only.length) saveOsm(osm, used);
  else if (fresh.length) console.warn(`路線多了 ${fresh.length} 條沒有標籤的 way（${fresh.slice(0, 5).join('、')}），速限先當沒標；要補就加 --pbf 重跑`);
  const files = all.filter(id => fs.existsSync(path.join(OUT, `${id}.json`))).map(id => JSON.parse(fs.readFileSync(path.join(OUT, `${id}.json`), 'utf8')));
  writeSpots(files);
  const tracks = files.map(summary);
  fs.writeFileSync(path.join(OUT, 'index.json'), `${JSON.stringify({
    generated: new Date().toISOString().slice(0, 10), osm: osm.date,
    note: {
      zh: '速限依序取：現場速限牌、官方文件、OpenStreetMap 現場標誌、彎道半徑推算、線路上限；官方時刻證明跑得更快的站間不採 OpenStreetMap 的值。推算值與坡度是遊戲用的估計，不是官方資料。',
      src: { sign: SIGN_SOURCE, official: '官方文件逐字值', osm: 'OpenStreetMap 標籤或速限標', curve: '由彎道半徑推算', line: '線路上限' },
    },
    sources: Object.fromEntries(Object.entries(SOURCES).map(([k, [title, url]]) => [k, { title, url }])),
    caps: Object.fromEntries(Object.entries(CAPS).map(([k, v]) => [k, v.map(([kmh, src, from, to]) => ({ kmh, src, ...(from && { from, to }) }))])),
    zones: Object.fromEntries(Object.entries(ZONES).map(([k, v]) => [k, v.map(z => ({ k: [z.from, z.to], ...Object.fromEntries(STOCKS.map((s, i) => [s, z.kmh[i]])), src: z.src }))])),
    forest: Object.fromEntries(Object.entries(FOREST).map(([k, v]) => [k, v.map(([straight, curve, from, to]) => ({ straight, curve, ...(from && { from, to }) }))])),
    tracks,
  }, null, 1)}\n`);
}
function summary(t) {
  const L = t.limits.regular, share = {}, v = L.map(s => s[1]);
  L.forEach(([a, , src], i) => { share[src] = (share[src] ?? 0) + (L[i + 1]?.[0] ?? t.length) - a; });
  const grades = t.grade.slice(1).map(([m, z], i) => Math.abs(z - t.grade[i][1]) / (m - t.grade[i][0]) * 1000);
  return {
    id: t.id, system: t.system, line: t.line, from: t.stations[0].name, to: t.stations.at(-1).name, length: Math.round(t.length), legs: t.legs.length,
    limits: L.length, kmh: [Math.min(...v), Math.max(...v)], grade: round(Math.max(...grades)), src: Object.fromEntries(Object.entries(share).map(([k, x]) => [k, round(x / t.length * 100, 0)])),
  };
}

const args = process.argv.slice(2);
if (args.includes('--check')) check();
else {
  const i = args.indexOf('--pbf'), pbf = i < 0 ? null : args[i + 1];
  build(pbf, i < 0 ? args : args.filter((_, k) => k !== i && k !== i + 1));
  check();
}

// ── 檢查：每個方向自己說得通、跟車窗頁對得上、往返對得上、四處已知值 ──
function check() {
  const all = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')).tracks.map(({ id }) => [id, JSON.parse(fs.readFileSync(path.join(OUT, `${id}.json`), 'utf8'))]));
  const bad = [], fail = (id, why) => bad.push(`${id}：${why}`), find = (rows, m) => { let i = rows.length - 1; while (i && rows[i][0] > m) i--; return rows[i]; };
  const height = (t, m) => { const g = t.grade; let i = 1; while (i < g.length - 1 && g[i][0] < m) i++; const [a, b] = [g[i - 1], g[i]]; return a[1] + (b[1] - a[1]) * (m - a[0]) / (b[0] - a[0]); };
  const rows = [];
  for (const t of Object.values(all)) {
    const w = { window: {} }, dir = `ride/${folder(t.id)}runtime/`;
    vm.runInNewContext(`${read(`${dir}catalog.js`)};${read(`${dir}lines/${t.id}.js`)}`, w);
    const st = w.window.catalog.find(r => r.id === t.id).stations, end = w.window.railPath.at(-1)[3];
    if (end < st.at(-1).s - 1) fail(t.id, '線形比站距短');
    if (st.length !== t.stations.length || st.some((s, i) => s.name !== t.stations[i].name || Math.abs(s.s - st[0].s - t.stations[i].m) > 0.02)) fail(t.id, '車站跟車窗頁不同');
    // 台鐵的停點照車長算，遊戲核心（haltAt）跟車窗頁（stop90.js）要算出同一點
    if (t.spare) {
      const page = sandbox('');
      for (const f of ['stops90-data', 'stop90']) vm.runInContext(read(`ride/tra/runtime/modules/stopping/${f}.js`), page);
      for (const [k, s] of t.stations.entries()) for (const long of [20, 60, 100, 160, 200, 245.7, 274.8, 400]) if (Math.abs(haltAt(s, t.spare, long) - page.stop90.stopFor(t.id, k, long)) > 0.1) { fail(t.id, `${s.name} ${long} 公尺的車停點跟車窗頁不同`); break; }
    }
    let m = 0;
    t.legs.forEach((leg, i) => {
      if (Math.abs(m - t.stations[i].m) > 0.05) fail(t.id, `第 ${i} 段起點對不上`);
      for (const [s, x] of [[t.stations[i], m + leg.stopA], [t.stations[i + 1], m + leg.stopB]]) {
        const off = /分道$/.test(s.name) ? 45 : 30;   // 分道沒有月台，整列要開過道岔才折返
        if (s.platform && (x < s.platform[0] - off || x > s.platform[1] + off)) fail(t.id, `第 ${i} 段在${s.name}停到月台外 ${round(x)}／${s.platform}`);
      }
      m += leg.length;
    });
    for (const [stock, list] of Object.entries(t.limits)) {
      if (list[0][0] !== 0 || list.some(([a, v], i) => i && (a <= list[i - 1][0] || a >= t.length) || !(v >= 10 && v <= 300))) fail(t.id, `${stock} 速限段順序或數值不對`);
    }
    const { grade: top, yard } = rulesOf(t.id), steep = t.grade.slice(1).map(([x, z], i) => Math.abs(z - t.grade[i][1]) / (x - t.grade[i][0]) * 1000);
    if (Math.max(...steep) > top + 0.6 || t.grade[0][0] !== 0 || t.grade.at(-1)[0] < t.length) fail(t.id, `坡度 ${Math.max(...steep)}`);
    const run = createTrack(t), halts = t.legs.map((leg, i) => run.at(i, leg.stopB)), sloping = halts.findIndex(m => Math.abs(run.grade(m - 20, m + 20)) > yard + 0.6);
    if (sloping >= 0) fail(t.id, `${t.stations[sloping + 1].name}停車的地方不平`);
    const ordered = list => list.every((x, i) => x.m >= 0 && x.m <= t.length + 300 && !(i && x.m <= list[i - 1].m));
    if (!ordered(t.crossings)) fail(t.id, '平交道順序不對');
    const names = JSON.parse(read('drive/data/spot_names.json'));
    const spots = t.spots ?? [];
    if (!ordered(spots) || spots.some((x, i) => (i && x.m - spots[i - 1].m < 400) || (x.side !== 1 && x.side !== -1)
      || (x.kind === 'view' ? !names[x.id] : !t.crossings.some(c => c.m === x.m)))) fail(t.id, '打招呼的地方不對');
    for (let from = 0; from < 50; from += 2) if (!ordered(run.signalsFrom(from))) fail(t.id, `從 ${from} 公尺起算時號誌順序不對`);
    const s = summary(t);
    rows.push([t.id, s.from + '→' + s.to, (t.length / 1000).toFixed(1), s.limits, s.kmh.join('–'), s.grade, ['sign', 'official', 'osm', 'curve', 'line'].map(k => s.src[k] ?? 0).join('/'), run.signals.length, t.crossings.length, t.turnouts.length].join('\t'));
  }
  console.log(`方向\t起訖\t公里\t速限段\t最低–最高\t最大坡度‰\t現場牌/官方/OSM/彎道/上限 %\t號誌\t平交道\t道岔\n${rows.join('\n')}`);
  // 往返：同一地點的速限差、坡度差
  console.log('\n往返對帳\t站序\t長度差 m\t速限差 ≤10 的里程 %\t最大差\t地點\t坡度平均差‰');
  for (const a of Object.values(all).filter(t => t.id.endsWith('-a'))) {
    const b = all[`${groupOf(a.id)}-b`], n = a.stations.length;
    if (!b) { fail(a.id, '沒有回程'); continue; }
    const order = a.stations.every((s, i) => s.name === b.stations[n - 1 - i].name), back = mirror(a, b);
    let near = 0, count = 0, worst = [0], slope = 0;
    for (let m = 100; m < a.length - 100; m += 50) {
      const va = find(a.limits.regular, m)[1], vb = find(b.limits.regular, back(m))[1], d = Math.abs(va - vb);
      if (d <= 10) near++;
      if (d > worst[0]) worst = [d, m, va, vb];
      slope += Math.abs((height(a, m + 50) - height(a, m - 50)) + (height(b, back(m) + 50) - height(b, back(m) - 50))) * 10;
      count++;
    }
    if (!order) fail(a.id, '往返站序不同');
    const s = worst[1] && a.stations.reduce((p, q) => Math.abs(q.m - worst[1]) < Math.abs(p.m - worst[1]) ? q : p);
    console.log([groupOf(a.id), order ? '相反' : '不同', Math.round(Math.abs(a.length - b.length)), Math.round(near / count * 100), worst[0], s ? `${s.name}${worst[1] >= s.m ? '+' : ''}${Math.round(worst[1] - s.m)} 去${worst[2]} 回${worst[3]}` : '', (slope / count).toFixed(1)].join('\t'));
  }
  // 已知值
  const sharpest = (t, a, b) => { const i = Math.floor(a / t.bends.every), k = t.bends.k.slice(i, Math.ceil(b / t.bends.every)).map(Math.abs); return Math.round(1e5 / Math.max(...k)); };
  const known = (what, got, ok) => { console.log(`${ok ? '合' : '不合'}\t${what}\t${got}`); if (!ok) fail('已知值', what); };
  const [y, n, f] = ['tra-yilan-b', 'tra-north-link-b', 'afr-main-1-a'].map(id => all[id]), at = (t, m, k) => find(t.limits[k], m)[1];
  console.log('');
  known('新馬彎 R306，速限 65／85／75', `R${sharpest(y, 89000, 89600)}，${STOCKS.map(k => at(y, 89200, k)).join('／')}`, Math.abs(sharpest(y, 89000, 89600) - 306) < 30 && STOCKS.map(k => at(y, 89200, k)).join() === '65,85,75');
  known('和仁隧道南口 R804，速限 115／130／130', `R${sharpest(n, 51100, 51450)}，${STOCKS.map(k => at(n, 51250, k)).join('／')}`, STOCKS.map(k => at(n, 51250, k)).join() === '115,130,130' && Math.abs(sharpest(n, 51100, 51450) - 804) < 120);
  const s3 = y.stations.find(s => s.name === '三貂嶺').m;
  known('三貂嶺一帶 R300 上下，速限 60', `R${sharpest(y, s3 - 800, s3 + 2500)}，${at(y, s3, 'regular')}`, at(y, s3, 'regular') === 60 && Math.abs(sharpest(y, s3 - 800, s3 + 2500) - 300) < 30);
  const [p, q] = ['樟腦寮', '獨立山'].map(x => f.stations.find(s => s.name === x).m), up = height(f, q) - height(f, p);
  known('獨立山螺旋 約 5 公里升約 200 公尺', `${((q - p) / 1000).toFixed(2)} 公里升 ${Math.round(up)} 公尺`, up > 180 && up < 220 && q - p > 4000 && q - p < 5500);
  const bytes = fs.readdirSync(OUT).reduce((sum, x) => sum + fs.statSync(path.join(OUT, x)).size, 0);
  known('94 個方向，合計 10 MB 內', `${rows.length} 個，${(bytes / 1e6).toFixed(2)} MB`, rows.length === 94 && bytes < 1e7);
  if (bad.length) { console.error(`\n有 ${bad.length} 處要看：\n${bad.slice(0, 40).join('\n')}`); process.exitCode = 1; }
}
