// 開列車「施工慢行」：官方公布、有起訖日期的慢行，換算成遊戲用的位置，寫進 drive/data/slow.json。
// 用法：node scripts/build_drive_slow.mjs           改了下面的清單就重跑
//       node scripts/build_drive_slow.mjs --check   清單跟產出一致、公里標對照沒有跑掉
//
// 加一件之前，官方要寫明三樣：在哪裡（公里標，或哪一站的哪一側）、限速幾公里、從哪天到哪天。缺一樣就不加，不拿推估補。
// 公里標是現場的 K 值，跟營業里程不一樣：彰化以南的 K 值照海線算，比山線的營業里程多 4.7 公里；各線從哪一站、幾公里起算寫在 LINES。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'drive/data/slow.json');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));

// way：1 是公里標遞增的方向（下行、南下），-1 是遞減的方向。steps：[第一天, 最後一天, 限速]，寫到幾點的用 2026-11-30T11:21。
// at：公告只寫車站的，範圍是那一站的月台。stops：只限月台軌，沒停這一站的不受影響。except：公告寫明改走別軌的車次
const NEILI = { line: 'tra-west-north', why: 'newtrack', by: 'rb', url: 'https://www.cna.com.tw/news/ahel/202604290343.aspx' };   // 里程與起日：https://news.ltn.com.tw/news/life/breakingnews/5413743
const THSR = { line: 'thsr-main', by: 'thsr' }, thsr = (id) => `https://www.thsrc.com.tw/ArticleContent/${id}`;
const WORKS = [
  { ...NEILI, id: 'neili-east', way: 1, k: [62.6, 65.26], steps: [['2026-04-26', '2026-04-28', 40], ['2026-04-29', '2026-05-03', 60], ['2026-05-04', '2026-05-07', 80]] },
  { ...NEILI, id: 'neili-west-south', way: -1, k: [63.5, 65.26], steps: [['2026-04-26', '2026-04-28', 40], ['2026-04-29', '2026-05-03', 60], ['2026-05-04', '2026-05-27', 80]] },
  { ...NEILI, id: 'neili-west-north', way: -1, k: [62.6, 63.5], steps: [['2026-04-26', '2026-05-21', 40], ['2026-05-22', '2026-05-27', 80]] },
  { id: 'shulin-rail', line: 'tra-west-north', way: 1, k: [39.4, 39.5], why: 'rail', by: 'tra', url: 'https://www.cna.com.tw/news/ahel/202611300041.aspx', steps: [['2026-11-30T11:21', '2026-11-30', 60]] },   // 早上一度限速 25，幾點改成 60 沒寫，從報導的時刻算起
  { ...THSR, id: 'thsr-tainan', way: 1, at: '台南', why: 'upkeep', url: thsr('15db148c-c3a3-40c5-9265-ba5ffabe1aef'), steps: [['2026-06-12', '2026-06-12', 70]] },
  { ...THSR, id: 'thsr-yunlin', way: -1, at: '雲林', why: 'wire', url: thsr('3e3f9ddf-5feb-4ec9-ba55-09b29ed8c4c3'), steps: [['2026-07-14', '2026-07-15', 70]] },   // 北上全部改走月台軌
  { ...THSR, id: 'thsr-taichung', way: 1, at: '台中', stops: true, except: ['565', '567'], why: 'upkeep', url: thsr('e4420270-a374-425f-886d-34167061283d'), steps: [['2026-09-07', '2026-09-10', 70]] },
];
// 沒收：臺南地下化切換（2026-10-15～11-06，40→60→80），台鐵與交通局都只說新舊軌接點、康橋大道平交道附近，沒寫從哪裡到哪裡。

// 遊戲的路線 → [公里標從哪一站起, 那一站是幾公里, 各站營業里程在 data/tra_station_of_line.json 的哪條線]
const LINES = {
  'tra-west-north': ['基隆', 0, 'WL'], 'tra-mountain': ['竹南', 125.3, 'WL'], 'tra-coast': ['竹南', 125.3, 'WL-C'], 'tra-chengzhui': ['成功', 203.8, 'CZ'],
  'tra-west-south': ['彰化', 215.6, 'WL'], 'tra-pingtung': ['高雄', 3.7, 'WL', 'SL'], 'tra-south-link': ['枋寮', 0, 'SL'],
  'tra-yilan': ['八堵', 0, 'EL'], 'tra-north-link': ['蘇澳新', 0, 'EL'], 'tra-taitung': ['花蓮', 0, 'EL'],
};
const plain = (s) => s.replace(/台/g, '臺').replace(/[（(].*?[）)]/g, '').trim();
const official = Object.fromEntries(read('data/tra_station_of_line.json').lines.map((l) => [l.lineId, l.stations.map((s) => [plain(s.name), s.cumKm])]));
const stations = (line) => read(`drive/data/track/${line}-a.json`).stations.map((s) => s.name);

/** 這條線每一站的公里標，照公里標由小到大 */
function posts(line) {
  const [zero, k0, ...ids] = LINES[line], mine = new Map(stations(line).map((n) => [plain(n), n])), found = new Map();
  let shift = null;
  for (const id of ids) {
    const list = official[id], from = shift === null ? list.find(([n]) => n === zero) : list.find(([n]) => found.has(n));   // 屏東線的里程分在兩條線，接在屏東
    const plus = (shift === null ? k0 : found.get(from[0])) - from[1];
    for (const [n, km] of list) if (mine.has(n) && !found.has(n)) found.set(n, km + plus);
    shift = plus;
  }
  const out = [...found].map(([n, k]) => ({ name: mine.get(n), k })).filter((x) => x.k >= k0 - 0.05).sort((a, b) => a.k - b.k);
  if (out.length < 2) throw new Error(`${line} 對不到公里標`);
  return out;
}
/** 公里標 → [前一站, 後一站, 走了幾成] */
function place(line, k) {
  const list = posts(line), i = list.findIndex((x, n) => n && x.k >= k);
  if (i < 1 || k < list[0].k) throw new Error(`${line} K${k} 不在這條線上`);
  return [list[i - 1].name, list[i].name, +((k - list[i - 1].k) / (list[i].k - list[i - 1].k)).toFixed(4)];
}

const DAY = /^20\d\d-\d\d-\d\d(T\d\d:\d\d)?$/;
const works = WORKS.map(({ line, k, at, steps, ...w }) => {
  steps.forEach(([a, b, kmh], i) => { if (!DAY.test(a) || !DAY.test(b) || a.slice(0, 10) > b || i && a <= steps[i - 1][1] || !(kmh >= 10)) throw new Error(`${w.id} 第 ${i + 1} 段的日期或速限不對`); });
  if (at) { const all = stations(line), i = all.indexOf(at); if (i < 1 || i > all.length - 2) throw new Error(`${line} 沒有 ${at}`); return { ...w, at, a: [all[i - 1], at, 1], b: [at, all[i + 1], 0], steps }; }
  return { ...w, k, a: place(line, k[0]), b: place(line, k[1]), steps };
});
const text = `[\n${works.map((w) => ` ${JSON.stringify(w)}`).join(',\n')}\n]\n`;

if (!process.argv.includes('--check')) {
  fs.writeFileSync(OUT, text);
  for (const w of works) console.log(w.id, w.k ? `K${w.k.join('～')}` : w.at, w.a.join(' '), '→', w.b.join(' '), w.steps.map((s) => s.join(' ')).join('；'));
} else {
  let bad = 0;
  const ok = (name, pass, more = '') => { if (!pass) bad++; console.log(`${pass ? '✓' : '✗'} ${name}${pass ? '' : `：${more}`}`); };
  ok('產出跟清單一致', fs.existsSync(OUT) && fs.readFileSync(OUT, 'utf8') === text, '重跑一次不加 --check');
  // 台鐵 2019-11-12、2020-02-24 兩份工程慢行區間一覽表：同時寫了站間與公里標，拿來驗對照。站間的要落在兩站之間，車站的要在那一站附近
  const ROWS = {
    'tra-west-north': '新竹=香山 109.1 109.8、香山=竹南 123.4 123.5', 'tra-mountain': '豐富=苗栗 136.85 137.15、銅鑼=三義 151.82 152、成功=彰化 204.069 205.235', 'tra-coast': '沙鹿=龍井 197 197.5', 'tra-chengzhui': '成功=追分 205.2 205.5',
    'tra-west-south': '花壇=員林 223.8 224.86、二水 247.35 247.6、二水=林內 250.75 251.05、斗南 272.84 273.14、民雄=嘉北 288.2 288.5、嘉義=南靖 297.25 297.45、南靖 305.3 306.05、新營 319.05 319.3、柳營=林鳳營 323.5 325.25、隆田 331.95 332.2、永康 351.2 352.05、大橋=臺南 355.97 356.1、路竹 375.394 375.506',
    'tra-pingtung': '後庄 13.04 13.14、南州=林邊 49.5 52.3、枋寮 64.5 64.74', 'tra-south-link': '大武=瀧溪 46.9 47.2、太麻里=知本 76.8 77.24、知本=康樂 90.48 90.68',
    'tra-yilan': '四腳亭=瑞芳 7.1 7.3、瑞芳 8.635 8.69、猴硐=三貂嶺 14 14.3、貢寮=福隆 29.8 29.95、二結=羅東 77.913 78.636', 'tra-north-link': '永樂 5.2 5.45、南澳=漢本 22.42 22.99、和仁=崇德 48.7 51.47', 'tra-taitung': '南平 28 28.22',
  };
  const NEAR = 0.8;   // 車站的那幾列多半寫的是站的北端或南端
  let rows = 0; const off = [];
  for (const [line, list] of Object.entries(ROWS)) {
    const by = new Map(posts(line).map((x) => [plain(x.name), x.k]));
    for (const row of list.split('、')) {
      const [where, k0, k1] = row.split(' '), names = where.split('='), at = names.map((n) => by.get(n)).sort((a, b) => a - b), [a, b] = [Number(k0), Number(k1)];
      rows++;
      if (at.includes(undefined) || (names.length > 1 ? a < at[0] || b > at[1] : Math.abs((a + b) / 2 - at[0]) > NEAR)) off.push(`${line} ${row}（${at.map((x) => x?.toFixed(1)).join('～')}）`);
    }
  }
  ok(`公里標對照：兩份舊慢行表 ${rows} 列都落在寫明的地方`, !off.length, off.join('；'));
  process.exit(bad ? 1 : 0);
}
