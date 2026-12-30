// 使用者看得到的中文只用台灣的說法（例：螢幕鎖定、儲存、轉乘、拖曳），不用中國用語。
//   node scripts/verify_tw_wording.mjs            掃整個網站
//   node scripts/verify_tw_wording.mjs --cut      先證明這支會紅（每個詞各塞一次）
// 只看會送到訪客面前的檔案，註解不算。紅了就照右邊的說法改；中文原句是翻譯的 key，
// 改 index.html 要連 i18n/ 四語字典一起改（check-i18n 會擋漏改的）。
// 真的該留的（官方原文、別的意思）加進 KEEP，寫上理由。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// [不要用的說法, 台灣的說法]。只收在這個網站不會有別的意思、日文譯文也不會撞到的詞。
const WORDS = [
  ['鎖屏|息屏|熄屏|亮屏', '螢幕鎖定、關螢幕'],
  ['屏幕|主屏(?!東)|首屏|第一屏|觸屏|分屏|投屏|大屏|小屏(?!東)', '螢幕、畫面、一打開就看到的'],
  ['全屏|橫屏|豎屏|黑屏|白屏|閃屏|滑屏', '全螢幕、橫放、直放、黑畫面'],
  ['截屏|錄屏', '螢幕截圖、螢幕錄影'],
  ['視頻|音頻', '影片、音訊'],
  ['軟件|硬件|固件|插件|控件|組件', '軟體、硬體、韌體、外掛、元件'],
  ['默認|缺省', '預設'],
  ['信息(?!部)', '資訊、訊息'],
  ['網絡|聯網(?!路)|互聯網', '網路、連線'],
  ['用戶名|用戶端|客戶端|服務器|服務端(?!點)|移動端|手機端', '使用者名稱、App、伺服器、手機版'],
  ['登錄(?!為|過的|資料|歷史|文化|古蹟|公告)|注冊|注銷', '登入、註冊、登出'],
  ['賬號|賬戶|帳戶名', '帳號'],
  ['點擊|單擊|雙擊', '點、點一下、按、連點兩下'],
  ['拖動|拖拽', '拖曳'],
  ['(?<!の)刷新', '更新、重新整理'],
  ['加載|緩存|卸載|激活', '載入、快取、解除安裝、啟用'],
  ['鼠標|光標|菜單|界面', '滑鼠、游標、選單、介面'],
  ['鏈接|超鏈', '連結'],
  ['搜索', '搜尋'],
  ['高清|超清|分辨率', '高畫質、解析度'],
  ['內存|硬盤|存儲', '記憶體、硬碟、儲存'],
  ['(?<!真)實時(?!刻)', '即時'],
  ['短信|郵箱|二維碼|掃碼', '簡訊、信箱、QR Code'],
  ['粘貼|拷貝|剪貼板', '貼上、複製、剪貼簿'],
  ['文件夾|回收站|收藏夾|選項卡', '資料夾、垃圾桶、我的最愛、分頁'],
  ['高亮|工具欄|狀態欄(?!位)|導航欄|標題欄(?!位)', '標亮、工具列、狀態列、導覽列、標題列'],
  ['卡頓|渲染|宕機|死機', '卡卡的、不順、繪製、當機'],
  ['三維|二維(?!度)', '立體、平面'],
  ['在線列車', '行駛中的列車'],
  ['暫無', '尚無、目前沒有'],
  ['跟隨系統', '依系統設定'],
  ['優化', '改善、加強'],
  ['(?<!各)地鐵(?!路)|公交|出租車|換乘|(?<!全)站台(?!語)|站廳|檢票|晚點(?!到|再|去)|閘機', '捷運、公車、計程車、轉乘、月台、大廳、驗票、誤點、閘門'],
  ['屏蔽門|安全屏', '月台門'],
  ['小夥伴|老司機|靠譜|立馬|接地氣|點贊|性價比|牛逼|給力', '大家、可靠、馬上、親切、按讚、划算'],
  ['酒店公寓|酸奶|方便麵|土豆|菠蘿(?!麵包)|衛生間', '優格、泡麵、馬鈴薯、鳳梨、洗手間'],
  ['倒計時|示例|教程|自定義', '倒數、範例、教學、自訂'],
  ['厘米|千米(?!高)|平方米', '公分、公里、平方公尺'],
  ['[這那哪]兒(?!童)|玩兒', '這裡、那裡、玩'],
];

// 留著的原文：[檔案, 句子裡的字, 理由]
const KEEP = [
  ['data/rail_stories.json', '世界最美12個地鐵站', '新聞標題原文'],
  ['data/music.json', '這兒還有個特等席', '曲名'],
  ['train-garage-intros.js', '全球最美的地鐵站之一', '國外旅遊網站的評比，講的是各國地鐵'],
  ['teach/', '交通網絡', '課綱原文'],
  ['worker.js', 'tdx live 刷新逾時', '寫進紀錄的錯誤，訪客看不到'],
  // 手機推播拿這兩句當 key 去 App 裡找翻譯，改了舊版 App 的英日韓會掉回中文。中文顯示的字在 App 的 Localizable.xcstrings。
  ['worker.js', "tripVerdict.rebook ? '鎖屏卡上有改搭建議'", '推播的 key'],
  ['worker.js', "'loc-key': '鎖屏卡上有公告重點'", '推播的 key'],
  ['ride/runtime/modules/seat/', "'站廳'", '場景裡的物件名'],
  ['ride/runtime/modules/seat/', "'[月台] 站廳'", '寫進紀錄的錯誤'],
  ['ride/runtime/modules/seat/ads.json', '站廳看板的換圖設定', '給維護的人看的說明'],
];

// 訪客看得到的檔案。車包、街景、地形這些產生出來的大檔只有英文識別字與註解，不掃。
const IN = /^(index|privacy|terms|weekend|account-deletion|support)?[^/]*\.(html|js|webmanifest|json)$|^(i18n|about|accuracy|data-sources|day|drive|memories|metro|stations|teach|ride|en|ja|ko|crowd|landscape-web|rail-3d)\/.*\.(html|js|mjs|json)$|^data\/(rail_stories|music|tra_special_trains)\.json$|^scripts\/build_(metro|aeo|station)_pages\.mjs$/;
const OUT = /^(design-mock|rail-bed-preview|package|package-lock|firebase|_)|^ride\/(?:[^/]+\/)?(packs|scenery|runtime\/lines)\/|^rail-3d\/(assets|physical)\/|(^|\/)vendor\//;

const CUT = process.argv.includes('--cut');
const rx = new RegExp(WORDS.map(([w]) => `(${w})`).join('|'), 'g');

// 這個位置在不在註解裡：先看整行，再看區塊註解。
function inComment(s, at) {
  const ls = s.lastIndexOf('\n', at) + 1;
  const pre = s.slice(ls, at);
  if (/^\s*(\/\/|\*|\/\*|<!--)/.test(pre)) return !/\*\/|-->/.test(pre);
  if (pre.length < 900 && /(^|[\s;,{}()])\/\/(?!\S*['"`])/.test(pre)) return true;
  for (const [a, b] of [['/*', '*/'], ['<!--', '-->']]) {
    const o = s.lastIndexOf(a, at), c = s.lastIndexOf(b, at);
    if (o > c && at - o < 8000 && s.indexOf(b, at) > 0) return true;
  }
  return false;
}

export function scan(file, s) {
  const out = [];
  for (const m of s.matchAll(rx)) {
    if (inComment(s, m.index)) continue;
    const around = s.slice(Math.max(0, m.index - 20), m.index + m[0].length + 20).replace(/\s+/g, ' ');
    if (KEEP.some(([f, t]) => file.startsWith(f) && s.slice(Math.max(0, m.index - t.length), m.index + t.length).includes(t))) continue;
    const i = m.slice(1).findIndex(Boolean);
    out.push({ file, line: s.slice(0, m.index).split('\n').length, word: m[0], use: WORDS[i][1], around });
  }
  return out;
}

if (CUT) {
  // 每個詞各塞一次、註解裡的同一個詞不算：少紅一個或多紅一個都是這支壞了。
  let bad = 0, n = 0;
  for (const [w] of WORDS) {
    for (const alt of w.split(/\|(?![^()]*\))/)) {
      const word = alt.replace(/\(\?[<!=][^)]*\)/g, '').replace(/\[(.)[^\]]*\]/g, '$1');
      n++;
      if (scan('x.js', `t('測試${word}。');`).length !== 1) { bad++; console.log(`✗ 沒抓到：${word}`); }
      if (scan('x.js', `  // 測試${word}。\n/* 測試${word}。 */`).length) { bad++; console.log(`✗ 註解也算進去了：${word}`); }
    }
  }
  console.log(bad ? `✗ 守門本身有 ${bad} 處不對` : `✓ ${n} 個詞塞進去都會紅，寫在註解裡都不算`);
  process.exit(bad ? 1 : 0);
}

const files = execFileSync('git', ['-c', 'core.quotePath=false', 'ls-files', '-z'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 })
  .split('\0').filter((f) => f && IN.test(f) && !OUT.test(f) && !/(^|\/)verify_/.test(f));
const hits = [];
let n = 0;
for (const f of files) {
  let s; try { s = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; }
  n++; hits.push(...scan(f, s));
}
if (n < 300) { console.log(`✗ 只掃到 ${n} 個檔案，範圍不對`); process.exit(1); }
for (const h of hits) console.log(`✗ ${h.file}:${h.line} 「${h.word}」→ ${h.use}　…${h.around}…`);
console.log(hits.length ? `✗ 用語檢查：${hits.length} 處不是台灣的說法（掃了 ${n} 個檔案）` : `✓ 用語檢查：${n} 個檔案都沒有中國用語`);
process.exit(hits.length ? 1 : 0);
