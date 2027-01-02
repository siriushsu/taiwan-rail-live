// 驗收 data/special_ops.json 的例外班表有沒有真的照官方公告落地。
// 用法:node scripts/verify_special_ops.mjs   (純資料,不需要 server)
//
// 判準的來源是「公告原文」,寫死在下面的 EXPECT,**不從 special_ops.json 讀**——
// 判準若跟著設定檔走,把規則刪掉判準就一起消失、把日期改掉判準就跟著改(判準與實作同源),
// 突變測試會全綠。每加一筆 op 就要在 EXPECT 補一筆,否則直接 FAIL。
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const J = f => JSON.parse(readFileSync(path.join(ROOT, f), 'utf8'));
const toSec = hm => { const [h, m] = hm.split(':').map(Number); return h * 3600 + m * 60; };
const hh = s => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s % 3600 / 60)).padStart(2, '0')}`;
const depOf = tr => tr[1], endSec = tr => tr[tr.length - 1], ascOf = tr => tr[tr.length - 2] > tr[0];

// 新北捷運 2026-08-14 公告(node=890)逐字:
//   「8月16日、23日及30日(連續三週星期日)」
//   「上述三日下午4時起,綠山線班距將調整為每30分鐘一班;下午5時起綠山線(V09至V11)暫停營運,
//     全數列車將集中投入藍海線運轉,提供3至6分鐘的高密度班距服務」
// V09/V10/V11 = 綠山線站索引 8/9/10(交會點 V09 濱海沙崙 = 索引 8,支線自索引 9 起)
const EXPECT = {
  'ntdlrt-2026-summer-fireworks': {
    out: 'data/ntdlrt_times.json', base: '假日',
    dates: ['2026-08-16', '2026-08-23', '2026-08-30'],
    lines: {
      V: { thinFrom: '16:00', thinHeadwayMin: 30, suspendFrom: '17:00', branchFrom: 9 },
      VB: { denseFrom: '17:00', gapMinSec: 180, gapMaxSec: 360 },
    },
  },
  // 新北捷運官網淡海輕軌 14 站時刻表 PDF(標「115年10月發布」),2026-12-30 下載。
  // sha＝每筆「站碼+方向 時:分 ?」(S 往崁頂／漁人碼頭、N 往紅樹林)排序後的 sha256,由 PDF 內嵌文字與印刷顏色直接算,
  // 不讀 special_ops.json、不讀快照檔。逐站差在哪由 verify_ntdlrt_official.mjs 印。
  'ntdlrt-official-202610': { out: 'data/ntdlrt_times.json', rebase: {
    V: { 平日: 'c01cc564d15cfa755dc045ddacf1c84e58a602b6e4da1868d82aab4461c52bb4', 假日: 'd44b679469169f5ed25048f330818c2f02f4841275adb7f8a95b7d6b6ab4eeae' },
    VB: { 平日: '1ba9216978413fc193766e5c209745431229fe74d04265c54c203b6106fd8011', 假日: '7bdbeae119e757bfe0c347ddd0367045e3524dd29d6382a26120b52e36062f06' },
  } },
  // 桃園機捷 2026-09-07 新聞稿(show-2421)逐字:
  //   「自9月21日起,再增開平日傍晚18時04分由A1台北車站發車,往機場方向行駛的加班車。
  //     新增班次沿途各站皆停靠,預計18時50分抵達終點站A13機場第二航廈站」
  // A1 = 站索引 0、A13 = 站索引 12;常態加班(無 dates),落在平日 set。
  // 設計展期間官網各站時刻表把這班標■,圖例逐字「2026台灣設計展期間，調整為開往A21班次(每站停靠)」,
  // 附註「9/24(四)-10/11(日)」:那段期間終點改 A21(站索引 20)。官網是出發時刻表,
  // 終點站沒有時刻,所以展期內只驗終點與每站停,不驗到達時刻。
  // 展期後驗「那幾天前端實際會選到的 set」:TDX 還是展期版時是 special_ops 改版區間指過去的快照,
  // TDX 換版後回到基準——都要是公告這班。官網 10/12 起各站時刻表附註逐字
  // 「＊115/09/21起，平日自A1台北車站增開18:04普通加班車，沿途各站皆停靠，終點站為A13機場第二航廈站」(2026-09-25 實查)。
  'tymc-20260921-a1-1804': {
    out: 'data/tymc_times.json', base: '平日',
    add: { line: 'A', from: 0, to: 12, dep: '18:04', arr: '18:50' },
    expo: { through: '2026-10-11', to: 20 },
  },
  // 桃園機捷官網各站時刻表,查詢日期 2026-10-02(週五,非國定假日,網站本來走平日 set),2026-09-25 實查:
  //   圖例「2026台灣設計展期間，增開區間服務班次(A12←→A21，每站停靠)」(空心圓○)
  //   A12 往老街溪○ 10:49 起每 15 分到 15:34、20:04 起每 15 分到 21:49(TDX 平日沒有的部分)
  //   A21 往台北○   10:44 起每 15 分到 15:29、20:14 起每 15 分到 21:59
  //   首班逐站 A12 10:49 A13 10:51 A14a 10:54 A15 10:57 A16 11:00 A17 11:03 A18 11:07 A19 11:10 A20 11:15
  //           A21 10:44 A20 10:48 A19 10:53 A18 10:57 A17 11:01 A16 11:04 A15 11:07 A14a 11:10 A13 11:13
  // A12 = 站索引 11、A21 = 站索引 20;○是普通車(kinds '1')。
  'tymc-20261002-expo-friday': {
    out: 'data/tymc_times.json', base: '平日', date: '2026-10-02',
    dateAdd: { line: 'A', kind: '1', runs: [
      { from: 11, to: 20, windows: [['10:49', '15:34'], ['20:04', '21:49']], everyMin: 15,
        firstHm: ['10:49', '10:51', '10:54', '10:57', '11:00', '11:03', '11:07', '11:10', '11:15'] },
      { from: 20, to: 11, windows: [['10:44', '15:29'], ['20:14', '21:59']], everyMin: 15,
        firstHm: ['10:44', '10:48', '10:53', '10:57', '11:01', '11:04', '11:07', '11:10', '11:13'] },
    ] },
  },
  // 桃園機捷官網各站時刻表,查詢日期 2026-10-11(週日,設計展最後一天,網站本來走假日 set),2026-09-25 實查:
  //   公告逐字「及10/11(日) 11:00至20:00 於A12-A21區間啟動加班車疏運」
  //   A12 往老街溪○ 37 班 10:49…19:49(假日 45 班到 21:49);A21 往台北○ 38 班 10:44…19:59(假日 46 班到 21:59)
  // ⇒ 那天只少 20:00 以後的○:A12 20:04–21:49、A21 20:14–21:59 各 8 班;20:00 以前的○照開。
  'tymc-20261011-expo-last-day': {
    out: 'data/tymc_times.json', base: '假日', date: '2026-10-11',
    dateDrop: { line: 'A', runs: [
      { from: 11, to: 20, windows: [['20:04', '21:49']], everyMin: 15, keepLast: '19:49' },
      { from: 20, to: 11, windows: [['20:14', '21:59']], everyMin: 15, keepLast: '19:59' },
    ] },
  },
  // 高雄捷運官網 2026-10-08 公告(events_more?id=904f3230…)逐字:
  //   「配合當日多項活動，115.10.11（日）將採「週六」時刻表營運。」
  // 官網各站時刻表(2026-10-09 實查,更新日期 2026/9/21):R3 小港往岡山 週六 169 班、週日 153 班;
  // 橘線 O1 西子灣週六表與週日表逐筆相同(各 144 班)⇒ 橘線那天照常,只有紅線要改。
  'krtc-20261011-saturday': {
    out: 'data/krtc_times.json', date: '2026-10-11', next: '2026-10-12',
    dateUse: { line: 'KR', from: 0, sat: 169, sun: 153, same: 'KO' },
  },
  // 北捷 2026-12-16 新聞稿(News_Content s=ED186F432A5407E7)逐字:
  //   「臺北捷運各主線將提前自清晨5時起陸續發車」「捷運新北投、小碧潭支線則仍維持上午6時營運」
  //   「早上6時過後，捷運全系統恢復原假日時刻表營運」
  // official＝附件「高運量各車站提早發車時刻表」逐站離站時刻(1058 筆,表頭「各車站原首班車前之發車時刻表」),
  //   直接由 PDF 依站抄出,與 special_ops.json 的逐班寫法無關。前面的數字是站索引。
  // br＝附件「文湖線各車站提早發車首班車時刻表」;班距逐字「05:00-05:20班距約10分鐘」「05:20-06:00班距約6-7分鐘」。
  'trtc-20261220-marathon': {
    out: 'data/trtc_times.json', date: '2026-12-20',
    earlyOpen: { closed: ['R_XBT', 'G_XBT', 'Y'], cells: 1058, trimmed: { BL: 1 }, official: [
      { name: '往廣慈/奉天宮', lines: ['R'], step: -1, rows: [
        [27, '05:00 05:20 05:39 05:50'],
        [26, '05:03 05:23 05:42 05:53'],
        [25, '05:06 05:26 05:44 05:55'],
        [24, '05:09 05:29 05:47 05:58'],
        [23, '05:11 05:31 05:49'],
        [22, '05:13 05:33 05:51'],
        [21, '05:00 05:09 05:16 05:21 05:26 05:37 05:42 05:46 05:54 05:56'],
        [20, '05:02 05:11 05:18 05:23 05:28 05:39 05:44 05:48 05:56 05:58'],
        [19, '05:04 05:13 05:20 05:25 05:30 05:40 05:46 05:50 05:58'],
        [18, '05:06 05:15 05:22 05:27 05:32 05:43 05:48 05:52'],
        [17, '05:08 05:16 05:23 05:29 05:34 05:44 05:49 05:53'],
        [16, '05:00 05:09 05:18 05:25 05:30 05:36 05:46 05:51 05:55'],
        [15, '05:02 05:11 05:20 05:27 05:32 05:38 05:48 05:53 05:57'],
        [14, '05:04 05:14 05:22 05:29 05:35 05:40 05:50 05:55'],
        [13, '05:07 05:17 05:25 05:32 05:38 05:43 05:53 05:58'],
        [12, '05:00 05:09 05:19 05:27 05:35 05:40 05:45 05:55'],
        [11, '05:01 05:11 05:20 05:29 05:36 05:41 05:46 05:57'],
        [10, '05:03 05:12 05:21 05:30 05:37 05:43 05:48 05:58'],
        [9, '05:05 05:14 05:23 05:32 05:39 05:45 05:50'],
        [8, '05:06 05:15 05:25 05:34 05:41 05:46 05:51'],
        [7, '05:08 05:17 05:27 05:36 05:43 05:48 05:53'],
        [6, '05:12 05:21 05:30 05:39 05:46 05:51 05:57'],
        [5, '05:13 05:22 05:32 05:41 05:48 05:53 05:58'],
        [4, '05:15 05:24 05:34 05:43 05:49 05:55'],
        [3, '05:17 05:26 05:36 05:45 05:51 05:57'],
        [2, '05:19 05:28 05:38 05:47 05:53 05:59'],
        [1, '05:21 05:31 05:39 05:48 05:55 06:00'],
      ] },
      { name: '往淡水', lines: ['R'], step: 1, rows: [
        [0, '05:00 05:14 05:23 05:31 05:41 05:51'],
        [1, '05:02 05:16 05:26 05:34 05:44 05:54'],
        [2, '05:04 05:18 05:27 05:36 05:46 05:56'],
        [3, '05:06 05:20 05:29 05:38 05:48 05:58'],
        [4, '05:08 05:22 05:31 05:40 05:50'],
        [5, '05:09 05:24 05:33 05:42 05:51'],
        [6, '05:11 05:26 05:35 05:43 05:53'],
        [7, '05:14 05:29 05:38 05:47 05:56'],
        [8, '05:16 05:31 05:40 05:49 05:58'],
        [9, '05:18 05:33 05:41 05:50'],
        [10, '05:19 05:34 05:43 05:52'],
        [11, '05:21 05:36 05:44 05:53'],
        [12, '05:00 05:22 05:37 05:46 05:55'],
        [13, '05:02 05:24 05:39 05:48 05:57'],
        [14, '05:05 05:28 05:43 05:51'],
        [15, '05:07 05:29 05:45 05:53'],
        [16, '05:09 05:31 05:47 05:55'],
        [17, '05:11 05:33 05:49 05:56'],
        [18, '05:13 05:35 05:51 05:58'],
        [19, '05:15 05:37 05:53'],
        [20, '05:17 05:38 05:55'],
        [21, '05:19 05:40 05:57'],
        [22, '05:21 05:43 06:00'],
        [23, '05:23 05:26 05:45 05:53'],
        [24, '05:25 05:28 05:47 05:54'],
        [25, '05:28 05:31 05:50 05:57'],
        [26, '05:31 05:34 05:52'],
      ] },
      { name: '往新店', lines: ['G'], step: -1, rows: [
        [18, '05:00 05:21 05:36 05:43 05:49 05:54'],
        [17, '05:03 05:23 05:39 05:46 05:52 05:56'],
        [16, '05:05 05:25 05:41 05:48 05:54 05:58'],
        [15, '05:06 05:27 05:44 05:50 05:56'],
        [14, '05:08 05:29 05:46 05:53 05:58'],
        [13, '05:11 05:31 05:48 05:55'],
        [12, '05:13 05:33 05:51 05:58'],
        [11, '05:15 05:35 05:53'],
        [10, '05:17 05:37 05:54'],
        [9, '05:18 05:39 05:56'],
        [8, '05:20 05:41 05:58'],
        [7, '05:22 05:43'],
        [6, '05:24 05:44'],
        [5, '05:26 05:47'],
        [4, '05:28 05:49'],
        [3, '05:30 05:51'],
        [2, '05:32 05:52'],
        [1, '05:33 05:54'],
      ] },
      { name: '往松山', lines: ['G'], step: 1, rows: [
        [0, '05:00 05:20 05:40'],
        [1, '05:02 05:22 05:42'],
        [2, '05:05 05:14 05:20 05:24 05:35 05:41 05:45 05:52 05:58'],
        [3, '05:07 05:16 05:22 05:26 05:36 05:42 05:47 05:54'],
        [4, '05:00 05:09 05:18 05:24 05:28 05:38 05:44 05:49 05:56'],
        [5, '05:02 05:11 05:20 05:26 05:30 05:40 05:46 05:51 05:58'],
        [6, '05:04 05:14 05:22 05:28 05:32 05:42 05:48 05:54'],
        [7, '05:06 05:16 05:24 05:30 05:34 05:44 05:50 05:56'],
        [8, '05:08 05:18 05:26 05:31 05:36 05:46 05:52 05:58'],
        [9, '05:10 05:20 05:28 05:33 05:38 05:48 05:54'],
        [10, '05:12 05:22 05:30 05:35 05:39 05:49 05:56'],
        [11, '05:14 05:24 05:32 05:37 05:41 05:51 05:58'],
        [12, '05:15 05:25 05:33 05:39 05:43 05:53'],
        [13, '05:18 05:28 05:36 05:41 05:46 05:56'],
        [14, '05:20 05:30 05:38 05:44 05:48 05:58'],
        [15, '05:22 05:32 05:40 05:46 05:50'],
        [16, '05:24 05:34 05:42 05:48 05:52'],
        [17, '05:26 05:36 05:44 05:50 05:54'],
      ] },
      { name: '往頂埔', lines: ['BL'], step: -1, rows: [
        [22, '05:00 05:16 05:32 05:40 05:49 05:54'],
        [21, '05:02 05:18 05:34 05:42 05:51 05:56'],
        [20, '05:04 05:20 05:29 05:36 05:44 05:53 05:58'],
        [19, '05:07 05:23 05:31 05:38 05:46 05:55'],
        [18, '05:00 05:08 05:24 05:33 05:40 05:48 05:57'],
        [17, '05:02 05:10 05:26 05:35 05:42 05:50 05:58'],
        [16, '05:04 05:12 05:28 05:36 05:43 05:52'],
        [15, '05:06 05:14 05:30 05:38 05:45 05:53'],
        [14, '05:08 05:16 05:32 05:39 05:46 05:55'],
        [13, '05:10 05:18 05:34 05:41 05:48 05:57'],
        [12, '05:12 05:20 05:36 05:43 05:50 05:58'],
        [11, '05:00 05:13 05:21 05:37 05:44 05:52'],
        [10, '05:03 05:16 05:24 05:40 05:47 05:54'],
        [9, '05:05 05:18 05:26 05:42 05:49 05:56'],
        [8, '05:08 05:22 05:30 05:46 05:53'],
        [7, '05:10 05:24 05:32 05:47 05:54'],
        [6, '05:12 05:26 05:34 05:49 05:56'],
        [5, '05:14 05:27 05:35 05:51 05:58'],
        [4, '05:16 05:29 05:37 05:53'],
        [3, '05:18 05:32 05:40 05:56'],
        [2, '05:20 05:34 05:42 05:58'],
        [1, '05:22 05:36 05:44'],
      ] },
      { name: '往南港展覽館', lines: ['BL'], step: 1, rows: [
        [0, '05:00 05:15 05:30 05:45'],
        [1, '05:03 05:18 05:32 05:47'],
        [2, '05:05 05:21 05:34 05:49'],
        [3, '05:07 05:23 05:37 05:52'],
        [4, '05:03 05:10 05:17 05:26 05:34 05:39 05:44 05:54'],
        [5, '05:04 05:12 05:19 05:28 05:36 05:41 05:46 05:56'],
        [6, '05:06 05:13 05:21 05:30 05:38 05:43 05:48 05:58'],
        [7, '05:00 05:08 05:16 05:23 05:32 05:40 05:45 05:50'],
        [8, '05:02 05:10 05:17 05:25 05:33 05:41 05:46 05:52'],
        [9, '05:05 05:13 05:21 05:28 05:37 05:45 05:50 05:55'],
        [10, '05:00 05:08 05:16 05:23 05:31 05:39 05:47 05:52 05:57'],
        [11, '05:03 05:10 05:18 05:26 05:33 05:42 05:50 05:55'],
        [12, '05:04 05:12 05:20 05:27 05:35 05:43 05:51 05:56'],
        [13, '05:06 05:14 05:22 05:29 05:37 05:45 05:53 05:58'],
        [14, '05:08 05:16 05:24 05:31 05:39 05:47 05:55'],
        [15, '05:10 05:17 05:25 05:33 05:40 05:49 05:57'],
        [16, '05:11 05:19 05:27 05:34 05:42 05:50 05:58'],
        [17, '05:13 05:20 05:28 05:36 05:43 05:52'],
        [18, '05:15 05:22 05:30 05:38 05:45 05:54'],
        [19, '05:16 05:24 05:32 05:39 05:47 05:56'],
        [20, '05:19 05:26 05:34 05:41 05:49 05:58'],
        [21, '05:21 05:28 05:36 05:44 05:51'],
      ] },
      { name: '往南勢角(迴龍支線)', lines: ['O_XINZHUANG'], step: -1, rows: [
        [20, '05:00 05:17 05:35 05:48 05:55'],
        [19, '05:02 05:20 05:38 05:50 05:58'],
        [18, '05:05 05:22 05:41 05:52'],
        [17, '05:07 05:25 05:44 05:55'],
        [16, '05:09 05:27 05:46 05:57'],
        [15, '05:11 05:29 05:49'],
        [14, '05:14 05:32 05:52'],
        [13, '05:16 05:34 05:54'],
        [12, '05:18 05:36 05:56'],
      ] },
      { name: '往南勢角(蘆洲支線)', lines: ['O_LUZHOU'], step: -1, rows: [
        [16, '05:00 05:05 05:18 05:29 05:34 05:40 05:45 05:53'],
        [15, '05:02 05:07 05:20 05:31 05:36 05:42 05:47 05:55'],
        [14, '05:04 05:09 05:22 05:33 05:38 05:44 05:49 05:58'],
        [13, '05:05 05:11 05:23 05:35 05:39 05:46 05:51'],
        [12, '05:07 05:13 05:26 05:37 05:42 05:48 05:53'],
      ] },
      { name: '往南勢角(共線段)', lines: ['O_XINZHUANG', 'O_LUZHOU'], step: -1, rows: [
        [11, '05:00 05:10 05:16 05:20 05:28 05:38 05:40 05:44 05:51 05:56'],
        [10, '05:02 05:12 05:18 05:22 05:30 05:39 05:42 05:46 05:53 05:58'],
        [9, '05:03 05:14 05:19 05:24 05:32 05:41 05:43 05:48 05:55'],
        [8, '05:05 05:15 05:21 05:26 05:34 05:43 05:45 05:50 05:57'],
        [7, '05:07 05:17 05:23 05:27 05:36 05:45 05:47 05:52 05:58'],
        [6, '05:09 05:19 05:25 05:29 05:38 05:47 05:49 05:54'],
        [5, '05:12 05:21 05:28 05:32 05:40 05:49 05:52 05:56'],
        [4, '05:00 05:15 05:25 05:31 05:35 05:44 05:52 05:55'],
        [3, '05:04 05:18 05:28 05:34 05:38 05:47 05:56 05:58'],
        [2, '05:06 05:21 05:30 05:36 05:41 05:49 05:58'],
        [1, '05:08 05:22 05:32 05:38 05:42 05:51 06:00'],
      ] },
      { name: '往迴龍', lines: ['O_XINZHUANG'], step: 1, rows: [
        [0, '05:00 05:20 05:31 05:50'],
        [1, '05:01 05:17 05:22 05:33 05:43 05:52'],
        [2, '05:03 05:19 05:24 05:35 05:45 05:54'],
        [3, '05:05 05:21 05:26 05:37 05:47 05:56'],
        [4, '05:09 05:25 05:30 05:41 05:51'],
        [5, '05:12 05:28 05:33 05:44 05:54'],
        [6, '05:15 05:31 05:36 05:46 05:56'],
        [7, '05:17 05:33 05:38 05:48 05:58'],
        [8, '05:18 05:35 05:40 05:50'],
        [9, '05:20 05:37 05:42 05:52'],
        [10, '05:22 05:38 05:43 05:54'],
        [11, '05:23 05:40 05:45 05:55'],
        [12, '05:26 05:43 05:48 05:58'],
        [13, '05:28 05:45 05:50'],
        [14, '05:30 05:47 05:53'],
        [15, '05:32 05:50 05:56'],
        [16, '05:34 05:53 05:58'],
        [17, '05:36 05:55'],
        [18, '05:39 05:58'],
        [19, '05:41'],
      ] },
      { name: '往蘆洲', lines: ['O_LUZHOU'], step: 1, rows: [
        [0, '05:08 05:27 05:37 05:56'],
        [1, '05:09 05:20 05:29 05:39 05:47 05:58'],
        [2, '05:11 05:22 05:31 05:41 05:49'],
        [3, '05:14 05:24 05:33 05:43 05:51'],
        [4, '05:18 05:28 05:37 05:47 05:54'],
        [5, '05:21 05:31 05:40 05:50 05:57'],
        [6, '05:23 05:34 05:43 05:52'],
        [7, '05:25 05:36 05:45 05:54'],
        [8, '05:27 05:37 05:47 05:56'],
        [9, '05:29 05:39 05:49 05:58'],
        [10, '05:31 05:41 05:50'],
        [11, '05:32 05:43 05:52'],
        [12, '05:35 05:46 05:55'],
        [13, '05:37 05:49 05:58'],
        [14, '05:39 05:51'],
        [15, '05:41 05:53'],
      ] },
    ], br: [
      { name: '往動物園', from: 23, step: -1, first: '05:00 05:01 05:03 05:05 05:00 05:01 05:03 05:04 05:06 05:00 05:01 05:05 05:08 05:00 05:01 05:03 05:05 05:08 05:00 05:02 05:04 05:06 05:07' },
      { name: '往南港展覽館', from: 0, step: 1, first: '05:00 05:01 05:02 05:04 05:06 05:00 05:01 05:03 05:05 05:07 05:00 05:01 05:04 05:07 05:00 05:02 05:03 05:05 05:07 05:00 05:02 05:04 05:06' },
    ] },
  },
  // 北捷 2026-12-18 新聞稿(News_Content s=1BD03F198AB6D4DA)逐字:
  //   「臺北捷運115年12月31日6時至116年1月1日24時連續42小時不收班，小碧潭支線及新北投支線除外」
  //   「淡水信義線17時過後均延駛至廣慈/奉天宮站」
  //   17時至3時平均班距:板南「2至3分鐘」、淡水信義「3分鐘」、松山新店「3.5分鐘至6分鐘」、中和新蘆「3至5分鐘」、文湖「80秒至3.5分鐘」
  //   3時至6時班距:各線「12分鐘」、中和新蘆「重疊區間大橋頭-南勢角6分鐘」、文湖「8至12分鐘」
  // night = [這組共線, 參考站, 17–3 時平均班距上下限(分)];每小時平均容許比上限多 0.3 分(平日尖峰整分班表的零頭)。
  // 3–6 時單一間隔容許 ±4 分:04:00 換營運日、06:00 接原班表時整班微調,平均仍要是 12。
  // pdf＝新聞稿附件「跨年宣導措施(2027)」第 8 頁「各路線班距」,[19:30-24:00, 24:00後](分);起站 24:00 起發的車開到參考站後才看得到新班距,所以看 24:30 起。
  'trtc-20261231-newyear': {
    out: 'data/trtc_times.json', date: '2026-12-31', next: '2027-01-01',
    overnight: { closed: ['R_XBT', 'G_XBT'], allTo0: { line: 'R', from: 4 }, night: [
      [['R'], 12, 3, 3], [['G'], 10, 3.5, 6], [['O_XINZHUANG', 'O_LUZHOU'], 5, 3, 5, 6], [['BL'], 11, 2, 3], [['BR'], 10, 80 / 60, 3.5],
    ], pdf: { R: [3, 3], G: [6, 3.5], O_XINZHUANG: [4.25, 4.75], BL: [152 / 60, 2.4], BR: [3.5, 3] } },
  },
  // 新北捷運 2026-12-29 公告(node=933)逐字:
  //   「環狀線：12月31日晚間11時至元旦凌晨1時，班距約12分鐘；凌晨1時至上午6時，班距約15分鐘。」
  //   「三鶯線：元旦凌晨零時至上午6時，班距約10-25分鐘。」「淡海輕軌／安坑輕軌：元旦凌晨零時至上午6時，班距約30分鐘。」
  // since＝公告改班距的起點,此前要跟原班表逐筆相同;gaps = [起, 迄, 平均下限, 平均上限, 單一間隔下限, 上限(分)],看兩端起站發車。
  // 下限放寬只給「原班表末班→補的第一班」;上限多的 1 分是 04:00 換營運日的整班微調。replaced＝公告班距取代掉的原班次(方向遞增?)。
  'ntmc-20261231-newyear-circular': { out: 'data/trtc_times.json', date: '2026-12-31', next: '2027-01-01',
    nightlong: { lines: ['Y'], since: '23:00', replaced: 'desc', gaps: [['23:00', '25:00', 11, 13, 6, 13], ['25:00', '30:00', 14.8, 15.2, 13, 17]] } },
  'ntmc-20261231-newyear-sanying': { out: 'data/sanying_times.json', date: '2026-12-31', next: '2027-01-01',
    nightlong: { lines: ['LB'], since: '24:00', gaps: [['24:00', '30:00', 10, 25, 10, 26]] } },
  // 淡海公告沒分綠山、藍海,兩條各自驗 30 分。official＝官網崁頂站時刻表(TV-111,115年10月發布)平日末幾班,例外日要保留。
  'ntmc-20261231-newyear-danhai': { out: 'data/ntdlrt_times.json', date: '2026-12-31', next: '2027-01-01',
    nightlong: { lines: ['V', 'VB'], since: '24:00', official: { line: 'V', from: 10, deps: ['22:50', '23:10', '23:27', '24:00'] }, gaps: [['24:00', '30:00', 27, 31, 13, 31]] } },
  'ntmc-20261231-newyear-ankeng': { out: 'data/ntalrt_times.json', date: '2026-12-31', next: '2027-01-01',
    nightlong: { lines: ['K'], since: '24:00', gaps: [['24:00', '30:00', 27, 31, 27, 31]] } },
  // 桃捷 2026-12-24 新聞稿(show-2465)逐字:
  //   「自115年12月31日清晨6時起至116年1月1日深夜11時止，普通車連續41小時營運不打烊，直達車維持原定時刻表行駛」
  // 桃園跨年晚會官網:「每15分鐘一班，班班準點（視人潮狀況加發列車）。」
  // 單一間隔容許 8～19 分:04:00 換營運日時整班微調最多 4 分;桃捷官網末班比 TDX 晚 1～4 分,TDX 換版後末班與補的第一班會近一點。平均仍要是 15。
  'tymc-20261231-newyear': {
    out: 'data/tymc_times.json', date: '2026-12-31', next: '2027-01-01',
    allnight: { line: 'A', stations: 22, gapMin: 15, range: [8, 19] },
  },
  // 高捷 2026-12-30 新聞稿(news 79704327…)、12-24 活動頁(events 2302401a…)、12-23 輕軌活動頁(events 0c4bf016…)逐字:
  //   「捷運紅線自下午4時30分起加密班距至4分鐘，並於翌日凌晨零時起啟動R6凱旋站至R19楠梓科技園區站3分鐘班距、R19楠梓科技園區站至RK1岡山車站6分鐘班距」
  //   「末班車116.01.01 02:00由端點站發車」「跨年末班車將於01:30由C1籬仔內發車」
  // windows = [站索引, 方向, 起, 迄, 班距上限(分)],看那一站的發車;R6＝站索引 4、R19＝17、RK1＝24。
  //   「凌晨零時起」以端點 24:00 發的車開到那一站起算。
  // tail＝公告沒有班距、沿用原班表末段的上限。since＝此前要跟原班表逐筆相同。
  'krtc-20261231-newyear': { out: 'data/krtc_times.json', date: '2026-12-31', late: {
    KR: { since: '16:28', cut: true, last: '26:00', windows: [[0, 1, '16:30', '23:54', 4], [24, -1, '16:28', '24:00', 4],
      [0, 1, '24:00', '26:00', 6], [24, -1, '24:00', '26:00', 6], [4, 1, '24:02', '26:05', 3], [16, 1, '24:28', '26:28', 3], [17, -1, '24:14', '26:11', 3], [5, -1, '24:40', '26:30', 3], [17, 1, '24:34', '26:34', 6]] },
    KO: { since: '24:01', last: '26:00', windows: [[0, 1, '24:00', '26:00', 20], [13, -1, '24:00', '26:00', 20]] },
    C: { since: '22:36', last: '25:30', windows: [[0, 1, '22:35', '25:30', 15], [0, -1, '22:35', '25:30', 15]] },
  } },
  // 中捷 2026-12-23 新聞稿逐字:「捷運綠線當日自晚間7時起加密列車班距至7.5分鐘，散場疏運時段自零時30分至1時30分再加密至6分鐘，並延長營運時間至翌日凌晨2時」
  'tmrt-20261231-newyear': { out: 'data/tmrt_times.json', date: '2026-12-31', late: {
    TG: { since: '19:00', cut: true, last: '26:00', windows: [[0, 1], [17, -1]].flatMap(([st, dir]) => [[st, dir, '19:00', '24:30', 7.5], [st, dir, '24:30', '25:30', 6], [st, dir, '25:30', '26:00', 7.5]]) },
  } },
  // 12-24 活動頁附件「116-01-01元旦提早發車時刻表」逐列照抄(一列一站、站索引由小到大;前 up 欄站索引遞增、其餘遞減,各自最後一欄是首班車)。
  // 輕軌:「順行列車提前至05:00自馬卡道(C19)發車、逆行列車提前至04:45自馬卡道(C19)發車；順逆行分別約05:34及05:36抵達C32站」(C19＝站索引 18、C32＝32)。
  'krtc-20270101-early': { out: 'data/krtc_times.json', date: '2027-01-01', dawnTable: {
    lines: { KR: { up: 4, absorbed: ['6 05:55', '17 05:55'], rows: [
        '05:06 05:32 05:42 05:55 05:29 06:00 06:30 06:45',
        '05:08 05:34 05:44 05:57 05:27 05:58 06:28 06:43',
        '05:11 05:37 05:47 06:00 05:24 05:55 06:25 06:40',
        '05:13 05:39 05:49 06:02 05:22 05:53 06:23 06:38',
        '05:15 05:41 05:51 06:04 05:20 05:51 06:21 06:36',
        '05:17 05:43 05:53 06:06 05:18 05:49 06:19 06:34',
        '05:19 05:45 05:55 06:08 05:16 05:47 06:17 06:32',
        '05:21 05:47 05:57 06:10 05:14 05:45 06:15 06:30',
        '05:23 05:49 05:59 06:12 05:12 05:43 06:13 06:28',
        '05:24 05:50 06:00 06:13 05:10 05:41 06:11 06:26',
        '05:27 05:53 06:03 06:16 05:08 05:39 06:09 06:24',
        '05:29 05:55 06:05 06:18 05:06 05:37 06:07 06:22',
        '05:30 05:56 06:06 06:19 05:04 05:35 06:05 06:20',
        '05:32 05:58 06:08 06:21 05:02 05:33 06:03 06:18',
        '05:35 06:01 06:11 06:24 05:00 05:31 06:01 06:16',
        '05:37 06:03 06:13 06:26 04:57 05:28 05:58 06:13',
        '05:39 06:05 06:15 06:28 04:56 05:27 05:57 06:12',
        '05:41 06:07 06:17 06:30 04:54 05:25 05:55 06:10',
        '05:43 06:09 06:19 06:32 04:52 05:23 05:53 06:08',
        '05:45 06:11 06:21 06:34 04:50 05:21 05:51 06:06',
        '05:47 06:13 06:23 06:36 04:47 05:18 05:48 06:03',
        '05:49 06:15 06:25 06:38 04:46 05:17 05:47 06:02',
        '05:50 06:16 06:26 06:39 04:44 05:15 05:45 06:00',
        '05:54 06:20 06:30 06:43 04:41 05:12 05:42 05:57',
        '05:56 06:22 06:32 06:45 04:39 05:10 05:40 05:55',
      ] },
      KO: { up: 4, absorbed: ['6 06:00', '8 06:00', '3 06:00'], rows: [
        '05:23 05:34 05:49 06:00 05:31 05:43 05:53 06:05 06:14 06:23',
        '05:24 05:35 05:51 06:01 05:29 05:41 05:51 06:03 06:12 06:21',
        '05:26 05:37 05:53 06:03 05:27 05:39 05:49 06:01 06:10 06:19',
        '05:28 05:39 05:55 06:05 05:24 05:36 05:46 06:00 06:07 06:16',
        '05:30 05:41 05:56 06:07 05:23 05:35 05:45 05:57 06:06 06:15',
        '05:31 05:42 05:58 06:08 05:21 05:33 05:43 05:56 06:04 06:13',
        '05:33 05:44 06:00 06:10 05:20 05:32 05:42 05:54 06:03 06:12',
        '05:35 05:46 06:02 06:12 05:18 05:30 05:40 05:52 06:01 06:10',
        '05:36 05:47 06:03 06:13 05:17 05:29 05:39 05:51 06:00 06:09',
        '05:38 05:49 06:05 06:15 05:15 05:27 05:37 05:49 05:57 06:07',
        '05:39 05:50 06:06 06:16 05:14 05:26 05:36 05:48 05:56 06:06',
        '05:41 05:52 06:08 06:18 05:12 05:24 05:34 05:46 05:54 06:04',
        '05:43 05:54 06:10 06:20 05:10 05:22 05:32 05:44 05:52 06:02',
        '05:46 05:57 06:13 06:23 05:08 05:20 05:30 05:42 05:50 06:00',
      ] } },
    loop: { line: 'C', from: 18, to: 32, trips: [[1, '05:00', '05:34'], [-1, '04:45', '05:36']] },
  } },
  // 桃捷官網各站時刻表(timetable-A1…A22,每站先 POST station-timetable-date.php 指定查詢日期),2026-12-25 實查:
  //   12/30 還是舊版;12/31、1/4、1/13、1/22 同一份平日版(3752 筆),1/1、1/2、1/3、1/16、1/31 同一份假日版(3650 筆)。
  //   頁面附註「目前時刻表更新至116/1/31」,所以只驗到 through。
  // sha＝每筆「站+方向 時:分 車種」(S 往老街溪、N 往台北;直/★＝2,普/▲/◆＝1)排序後以換行接起來的 sha256,
  // 由官網抓回的原始資料直接算,不讀 special_ops.json、也不讀快照檔。old＝from 前一天為止的舊版。
  // except:那兩天另有整夜加開的班次,由上面 tymc-20261231-newyear 驗。
  'tymc-20261231-late-night': {
    out: 'data/tymc_times.json',
    official: { line: 'A', from: '2026-12-31', through: '2027-01-31', except: ['2026-12-31', '2027-01-01'],
      old: { 平日: '26b38727bebf7f50e06cac8225c3e837c299b6e6126b171fa84a8842c8ab60a4', 假日: 'f8565769d1fd4e8b1866c1366dd1c5de3f293c55402543268a38052a9d5271d2' },
      now: { 平日: '06e3337b2f3d381b58df4abf54453f42a372cac74f5f865dccc425954783cb44', 假日: 'eaf66854be68b8b8696b2ea784093d087c9199685cdbd2e195cd41c786140632' } },
  },
};
const STN = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8', 'A9', 'A10', 'A11', 'A12', 'A13', 'A14a', 'A15', 'A16', 'A17', 'A18', 'A19', 'A20', 'A21', 'A22'];
// 逐站出發紀錄的指紋(終點站只有到站,官網沒有那筆;過午夜的班官網寫在 00 時那列)
const DANHAI = { V: ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08', 'V09', 'V10', 'V11'], VB: ['V01', 'V02', 'V03', 'V04', 'V05', 'V06', 'V07', 'V08', 'V09', 'V28', 'V27', 'V26'] };
const officialSha = (set, ks, stn = STN) => createHash('sha256').update(set.flatMap((tr, i) => {
  const r = [];
  for (let j = 0; j < tr.length - 2; j += 2) r.push(`${stn[tr[j]]}${ascOf(tr) ? 'S' : 'N'} ${hh(tr[j + 1] % 86400)} ${ks?.[i] ?? '?'}`);
  return r;
}).sort().join('\n')).digest('hex');
// 臺北日期,給上面 expo.through、「例外日已過」與往後幾天的視窗用;VERIFY_TODAY(或建置端同名的
// SPECIAL_OPS_TODAY)=YYYY-MM-DD 覆寫——模擬某天時建置與驗收要用同一天,只設一個另一個會照今天跑(假綠)
const TODAY = process.env.VERIFY_TODAY || process.env.SPECIAL_OPS_TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
const WINDOW = 14;   // 往後驗幾天(同巡檢 check_tymc_official_dates --special=14)
const DT = J('data/tw_daytype.json');
const addDay = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const daysFrom = d => Array.from({ length: WINDOW }, (_, i) => addDay(d, i));
// 前端 prepFreqTimes() 的挑法:國定假日/補假 → holiday、補班 → days[1]、其餘看週幾(＝日型);dates 例外最優先
const dayType = (L, d) => DT[d] === 1 ? (L.holiday || L.days[0]) : DT[d] === 2 ? L.days[1] : L.days[new Date(d + 'T00:00:00Z').getUTCDay()];
const siteSet = (L, d) => (L.dates && L.dates[d] && L.sets[L.dates[d]]) ? L.dates[d] : dayType(L, d);
const groupBy = (arr, f) => { const m = new Map(); for (const x of arr) { const k = f(x); m.set(k, [...(m.get(k) || []), x]); } return m; };
const span = ds => `${ds[0]}～${ds[ds.length - 1]} ${ds.length} 天`;

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) { pass++; console.log(`  ✓ ${m}`); } else { fail++; console.log(`  ✗ ${m}`); } };

const cfg = J('data/special_ops.json');
const ids = (cfg.ops || []).map(o => o.id);
console.log('[覆蓋率]');
ok(ids.length > 0, `special_ops.json 有 ${ids.length} 筆 op`);
ok(ids.every(id => EXPECT[id]), `每筆 op 都有對應的公告期望值 — 缺:${ids.filter(id => !EXPECT[id]).join(',') || '無'}`);
ok(Object.keys(EXPECT).every(id => ids.includes(id)), `EXPECT 裡的每筆都還在設定檔中 — 消失的:${Object.keys(EXPECT).filter(id => !ids.includes(id)).join(',') || '無'}`);

for (const [id, E] of Object.entries(EXPECT)) {
  const op = (cfg.ops || []).find(o => o.id === id);
  console.log(`\n[${id}]`);
  if (!op) { ok(false, 'op 存在於 special_ops.json'); continue; }
  ok(!!op.source && !!op.quote, '有官方公告連結與原文引用(沒有原文的值不准上線)');
  ok(op.out === E.out, `輸出檔 ${op.out} == 公告涉及的 ${E.out}`);
  const T = J(E.out).lines;

  if (E.add) {
    const X = E.add, L = T[X.line];
    if (!L || !L.sets[E.base]) { ok(false, `線 ${X.line} 的基準 set「${E.base}」存在`); continue; }
    ok(!op.dates, '常態加班沒有 dates(不是只在特定日期生效)');
    ok([1, 2, 3, 4, 5].every(w => L.days[w] === E.base), `週一到週五都走「${E.base}」`);
    const same = (tr, to) => tr[0] === X.from && depOf(tr) === toSec(X.dep) && tr[tr.length - 2] === to;
    const check = (setName, to, expo, label) => {
      const set = L.sets[setName];
      const hits = set.map((tr, i) => [tr, i]).filter(([tr]) => tr[0] === X.from && depOf(tr) === toSec(X.dep));
      ok(hits.length === 1, `${label}「${setName}」恰有一班 ${X.dep} 由站索引 ${X.from} 發車 — 實際 ${hits.length} 班`);
      if (hits.length !== 1) return;
      const [tr, i] = hits[0], idx = tr.filter((_, j) => j % 2 === 0);
      ok(tr[tr.length - 2] === to && (expo || tr[tr.length - 1] === toSec(X.arr)), expo
        ? `設計展期間(到 ${E.expo.through})官方改開到站索引 ${to} — 實際終點 ${tr[tr.length - 2]}`
        : `終點站索引 ${X.to}、${X.arr} 到達 — 實際 ${tr[tr.length - 2]}、${hh(tr[tr.length - 1])}`);
      ok(idx.every((v, j) => v === X.from + j) && idx.length === to - X.from + 1, `沿途各站皆停(${idx.length} 站)`);
      ok(tr.every((v, j) => j < 3 || j % 2 === 0 || v > tr[j - 2]), '逐站時刻嚴格遞增');
      const ks = L.kinds && L.kinds[setName];
      ok(!ks || (ks.length === set.length && ks[i] === '1'), `kinds 與 set 等長且這班標普通車('1') — 實際 ${ks ? ks[i] : '(無 kinds)'}`);
    };
    const expo = E.expo && TODAY <= E.expo.through;
    if (expo) {
      check(E.base, E.expo.to, true, '設計展期間的平日');
      for (const w of [0, 6]) ok(!L.sets[L.days[w]].some(tr => same(tr, E.expo.to)), `對照:設計展期間${w ? '週六' : '週日'}沒有這班(公告只說平日)`);
    }
    const win = daysFrom(expo ? addDay(E.expo.through, 1) : TODAY);
    const wk = groupBy(win.filter(d => dayType(L, d) === E.base), d => siteSet(L, d));
    ok(wk.size > 0, `${win[0]} 起 ${WINDOW} 天內有走「${E.base}」的日子(沒有就等於沒驗)`);
    for (const [s, ds] of wk) check(s, X.to, false, `${span(ds)}的平日走`);
    for (const [s, ds] of groupBy(win.filter(d => dayType(L, d) !== E.base), d => siteSet(L, d)))
      ok(!L.sets[s].some(tr => same(tr, X.to)), `對照:${span(ds)}的非平日走「${s}」,沒有這班(公告只說平日)`);
    continue;
  }

  if (E.dateAdd) {
    const X = E.dateAdd, L = T[X.line], base = L && L.sets[E.base];
    const setName = L && L.dates && L.dates[E.date], sp = setName && L.sets[setName];
    // 例外日已過、基準換版套不上時建置端會跳過(special_ops.mjs 的 expired);那就只提示可刪,不擋出貨
    if (!sp && E.date < TODAY) { console.log(`  ⚑ ${E.date} 已過,建置端已不套用(基準換版)——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    ok(!!sp && !!base, `${E.date} 指到例外 set「${setName || '無'}」、基準「${E.base}」也在`);
    if (!sp || !base) continue;
    ok(Object.keys(L.dates).filter(d => L.dates[d] === setName).join(',') === E.date, `只有 ${E.date} 走「${setName}」`);
    const kOf = (s, i) => ((L.kinds && L.kinds[s]) || '')[i] || '';
    ok(L.kinds && L.kinds[setName] && L.kinds[setName].length === sp.length, `kinds 與例外 set 等長(前端長度對不上會整天不標車種)`);
    // 例外 set 扣掉基準的每一班(連同車種)＝多出來的班;基準少任何一班都算錯
    const key = (tr, k) => tr.join(',') + '|' + k, pool = new Map();
    sp.forEach((tr, i) => pool.set(key(tr, kOf(setName, i)), (pool.get(key(tr, kOf(setName, i))) || 0) + 1));
    const lost = base.filter((tr, i) => { const q = key(tr, kOf(E.base, i)), c = pool.get(q) || 0; if (c) pool.set(q, c - 1); return !c; });
    ok(!lost.length, `基準「${E.base}」${base.length} 班連同車種原樣保留 — 少了 ${lost.length} 班`);
    const extra = [...pool].flatMap(([q, c]) => Array(c).fill(q)).map(q => { const [s, k] = q.split('|'); return [s.split(',').map(Number), k]; });
    let want = 0;
    for (const R of X.runs) {
      const deps = R.windows.flatMap(([a, b]) => { const r = []; for (let t = toSec(a); t <= toSec(b); t += R.everyMin * 60) r.push(t); return r; });
      const offs = R.firstHm.map(h => toSec(h) - toSec(R.firstHm[0])), step = R.to > R.from ? 1 : -1;
      want += deps.length;
      const bad = deps.filter(d => {
        const hit = extra.filter(([tr]) => tr[0] === R.from && depOf(tr) === d);
        if (hit.length !== 1) return true;
        const [tr, k] = hit[0], idx = tr.filter((_, j) => j % 2 === 0);
        return !(k === X.kind && tr[tr.length - 2] === R.to && idx.length === Math.abs(R.to - R.from) + 1
          && idx.every((v, j) => v === R.from + j * step) && offs.every((o, j) => tr[2 * j + 1] === d + o));
      });
      ok(!bad.length, `站索引 ${R.from}→${R.to} ${deps.length} 班(${R.windows.map(w => w.join('–')).join('、')} 每 ${R.everyMin} 分)逐班都在、每站停、逐站時分同官方首班、車種 ${X.kind} — 不符 ${bad.length} 班${bad.length ? ':' + bad.slice(0, 3).map(hh).join(',') : ''}`);
      ok(!base.some(tr => tr[0] === R.from && deps.includes(depOf(tr))), `對照:基準「${E.base}」本來沒有這些班(例外確實有加東西)`);
    }
    ok(extra.length === want, `例外 set 只比基準多這 ${want} 班 — 實際多 ${extra.length} 班`);
    continue;
  }

  if (E.dateDrop) {
    const X = E.dateDrop, L = T[X.line], base = L && L.sets[E.base];
    const setName = L && L.dates && L.dates[E.date], sp = setName && L.sets[setName];
    // 例外日已過、基準換版套不上時建置端會跳過(special_ops.mjs 的 expired);那就只提示可刪,不擋出貨
    if (!sp && E.date < TODAY) { console.log(`  ⚑ ${E.date} 已過,建置端已不套用(基準換版)——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    ok(!!sp && !!base, `${E.date} 指到例外 set「${setName || '無'}」、基準「${E.base}」也在`);
    if (!sp || !base) continue;
    ok(Object.keys(L.dates).filter(d => L.dates[d] === setName).join(',') === E.date, `只有 ${E.date} 走「${setName}」`);
    const kOf = (s, i) => ((L.kinds && L.kinds[s]) || '')[i] || '';
    ok(L.kinds && L.kinds[setName] && L.kinds[setName].length === sp.length, `kinds 與例外 set 等長(前端長度對不上會整天不標車種)`);
    // 基準扣掉例外 set 的每一班(連同車種)＝被取消的班;例外 set 多出任何一班都算錯
    const key = (tr, k) => tr.join(',') + '|' + k, pool = new Map();
    base.forEach((tr, i) => pool.set(key(tr, kOf(E.base, i)), (pool.get(key(tr, kOf(E.base, i))) || 0) + 1));
    const alien = sp.filter((tr, i) => { const q = key(tr, kOf(setName, i)), c = pool.get(q) || 0; if (c) pool.set(q, c - 1); return !c; });
    ok(!alien.length, `例外 set 每班(連同車種)都來自基準「${E.base}」— 多出 ${alien.length} 班`);
    const gone = [...pool].flatMap(([q, c]) => Array(c).fill(q.split('|')[0].split(',').map(Number)));
    let want = 0;
    for (const R of X.runs) {
      const deps = R.windows.flatMap(([a, b]) => { const r = []; for (let t = toSec(a); t <= toSec(b); t += R.everyMin * 60) r.push(t); return r; });
      want += deps.length;
      const bad = deps.filter(d => gone.filter(tr => tr[0] === R.from && depOf(tr) === d && tr[tr.length - 2] === R.to).length !== 1);
      ok(!bad.length, `站索引 ${R.from}→${R.to} ${R.windows.map(w => w.join('–')).join('、')} 每 ${R.everyMin} 分 ${deps.length} 班逐班取消 — 沒取消到 ${bad.length} 班${bad.length ? ':' + bad.slice(0, 3).map(hh).join(',') : ''}`);
      const last = sp.filter(tr => tr[0] === R.from && tr[tr.length - 2] === R.to).map(depOf).sort((a, b) => a - b).pop();
      ok(last === toSec(R.keepLast), `對照:官方那天最後一班 ${R.keepLast} 仍在(只砍 20:00 以後)— 實際最後一班 ${last == null ? '無' : hh(last)}`);
    }
    ok(gone.length === want, `例外 set 只比基準少這 ${want} 班 — 實際少 ${gone.length} 班`);
    continue;
  }

  if (E.dateUse) {
    const X = E.dateUse, L = T[X.line];
    if (E.date < TODAY) { console.log(`  ⚑ ${E.date} 已過——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    if (!L) { ok(false, `線 ${X.line} 存在`); continue; }
    const upCnt = s => (L.sets[s] || []).filter(tr => tr[0] === X.from && ascOf(tr)).length;
    const pick = siteSet(L, E.date);
    ok(Object.keys(L.dates || {}).join(',') === E.date, `${X.line} 只有 ${E.date} 有例外 — 實際:${Object.keys(L.dates || {}).join(',') || '(空)'}`);
    ok(pick === L.days[6], `${E.date} 選到平常週六那一版「${L.days[6]}」— 實際「${pick}」`);
    ok(upCnt(pick) === X.sat, `${E.date} 站 ${X.from} 上行 ${upCnt(pick)} 班 == 官網週六 ${X.sat} 班`);
    ok(L.days[0] !== pick && upCnt(L.days[0]) === X.sun, `對照:平常週日「${L.days[0]}」${upCnt(L.days[0])} 班(官網週日 ${X.sun}),判準分得出兩天`);
    ok(siteSet(L, E.next) === L.days[1], `${E.next} 回到平日「${L.days[1]}」— 實際「${siteSet(L, E.next)}」`);
    const S = T[X.same];
    ok(!!S && !S.dates && S.days[6] === S.days[0], `${X.same} 週六與週日本來就是同一版「${S && S.days[0]}」,那天不用改`);
    continue;
  }

  if (E.earlyOpen) {
    const X = E.earlyOpen, OPEN = toSec('06:00');
    if (E.date < TODAY) { console.log(`  ⚑ ${E.date} 已過——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    const day = l => { const L = T[l]; return { sp: L.sets[(L.dates || {})[E.date]], base: L.sets[dayType(L, E.date)] }; };
    const all = [...new Set(X.official.flatMap(o => o.lines)), 'BR'];
    ok(all.every(l => day(l).sp && Object.keys(T[l].dates).filter(d => T[l].dates[d] === T[l].dates[E.date]).join(',') === E.date), `${all.join('、')} 只有 ${E.date} 有例外`);
    if (!all.every(l => day(l).sp)) continue;
    ok(X.closed.every(l => !(T[l].dates || {})[E.date] && day(l).base.every(tr => depOf(tr) >= OPEN)), `${X.closed.join('、')} 沒有例外、06:00 前沒有車`);
    // 官方逐站表:06:00 前的離站時刻要逐筆相等(終點到站不算離站);表上列的 06:00 只要求存在(原班表同站同刻也可能有車)
    let cells = 0, bad = [];
    for (const o of X.official) {
      const got = new Map();
      for (const l of o.lines) for (const tr of day(l).sp) if ((tr[tr.length - 2] - tr[0]) * o.step > 0)
        for (let i = 0; i + 2 < tr.length; i += 2) if (tr[i + 1] <= OPEN) got.set(tr[i], [...(got.get(tr[i]) || []), tr[i + 1]]);
      const want = new Map(o.rows.map(([i, s]) => [i, s.split(' ').map(toSec)]));
      for (const i of new Set([...got.keys(), ...want.keys()])) {
        // 支線/共線段分開列表:這條線在別段的站不在本表,交給那一段的表驗
        if (!want.has(i) && X.official.some(p => p !== o && p.step === o.step && p.lines.some(l => o.lines.includes(l)) && p.rows.some(r => r[0] === i))) continue;
        const g = got.get(i) || [], w = want.get(i) || [], pre = a => a.filter(t => t < OPEN).sort((a, b) => a - b).join();
        cells += w.length;
        if (pre(g) !== pre(w) || (w.includes(OPEN) && !g.includes(OPEN))) bad.push(`${o.name} 站${i}`);
      }
    }
    ok(cells === X.cells && !bad.length, `官方高運量逐站時刻 ${cells} 筆逐筆相同 — 不符 ${bad.length} 站${bad.length ? ':' + bad.slice(0, 5).join('、') : ''}`);
    // 06:00 起恢復原假日班表:原班表每一班都要原封接在例外班表某一班的尾端,多出來的班只能是 06:00 前發車的
    for (const l of all) {
      const { sp, base } = day(l), cut = tr => { const i = tr.findIndex((v, j) => j % 2 && v >= OPEN); return tr.slice(i - 1).join(); };
      const tail = (tr, c) => tr.join() === c || tr.join().endsWith(',' + c);
      // 共線的兩條支線一起比:往南勢角的共線段車次可能改掛另一條支線
      const peers = l.startsWith('O_') ? all.filter(k => k.startsWith('O_')) : [l];
      const now = peers.flatMap(k => day(k).sp), was = peers.flatMap(k => day(k).base);
      const bad = base.map(cut).filter(c => now.filter(tr => tail(tr, c)).length !== was.filter(tr => tail(tr, c)).length);
      ok(!bad.length, `${l} 原假日班表 ${base.length} 班 06:00 起原樣保留、沒有重複 — 不符 ${bad.length} 班`);
      ok(base.filter(tr => depOf(tr) < OPEN).length === (X.trimmed[l] || 0), `${l} 原班表 06:00 前的回推始發 ${X.trimmed[l] || 0} 筆(例外日已照官方拿掉)`);
      ok(sp.filter(tr => depOf(tr) >= OPEN).every(tr => base.some(b => cut(b) === tr.join())), `${l} 06:00 以後沒有多出官方沒公告的發車`);
      ok(sp.every(tr => tr.every((v, j) => j < 3 || j % 2 === 0 || v > tr[j - 2])), `${l} 每班逐站時刻嚴格遞增`);
    }
    for (const b of X.br) {
      const trs = day('BR').sp.filter(tr => (tr[tr.length - 2] - tr[0]) * b.step > 0);
      const at = i => Math.min(...trs.flatMap(tr => tr.filter((v, j) => j % 2 && tr[j - 1] === i)));
      const first = b.first.split(' '), miss = first.filter((h, k) => at(b.from + k * b.step) !== toSec(h));
      ok(first.length === 23 && !miss.length, `文湖線${b.name}各站首班車 ${first.length} 筆同官方 — 不符 ${miss.length}`);
      const d = trs.filter(tr => tr[0] === b.from && depOf(tr) <= OPEN).map(depOf).sort((a, c) => a - c);
      ok(d.length > 2 && d[0] === toSec('05:00') && d[d.length - 1] === OPEN && d.slice(1).every((t, k) => d[k] < toSec('05:20') ? t - d[k] === 600 : t - d[k] >= 360 && t - d[k] <= 420),
        `文湖線${b.name}端點班距 05:20 前 10 分、之後 6–7 分 — ${d.map(hh).join(' ')}`);
    }
    continue;
  }

  if (E.overnight) {
    const X = E.overnight, H = 3600, DAY = 86400, CUT = 28 * H, lines = X.night.flatMap(n => n[0]);
    if (E.next < TODAY) { console.log(`  ⚑ ${E.next} 已過——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    const day = (l, d) => { const L = T[l]; return { sp: L.sets[(L.dates || {})[d]], base: L.sets[dayType(L, d)] }; };
    const only = (l, d) => Object.keys(T[l].dates || {}).filter(k => T[l].dates[k] === T[l].dates[d]).join(',') === d;
    ok(lines.every(l => day(l, E.date).sp && day(l, E.next).sp && only(l, E.date) && only(l, E.next)), `${lines.join('、')} 12/31、1/1 各有自己的例外 set,別天不會選到`);
    if (!lines.every(l => day(l, E.date).sp && day(l, E.next).sp)) continue;
    ok(X.closed.every(l => [E.date, E.next].every(d => !(T[l].dates || {})[d] && siteSet(T[l], d) === dayType(T[l], d))), `${X.closed.join('、')} 照原班表、沒有延長`);
    for (const d of [addDay(E.date, -1), addDay(E.next, 1)]) ok(lines.every(l => siteSet(T[l], d) === dayType(T[l], d)), `${d} 走平常的日型`);
    const at = (tr, st) => { const i = tr.findIndex((v, j) => j % 2 === 0 && v === st); return i < 0 ? null : tr[i + 1]; };
    const abs = (tr, d) => tr.map((v, i) => (i % 2 ? v + d : v));
    for (const l of lines) {
      const a = day(l, E.date), b = day(l, E.next), key = s => s.map(tr => tr.join()).sort().join('|');
      // 17 時前:發車早於 17 時的班次,17 時前的每一站逐筆相同(之後只准補上延駛段)
      const pre = s => key(s.filter(tr => depOf(tr) < 17 * H).map(tr => tr.filter((v, i) => tr[i | 1] < 17 * H)));
      ok(pre(a.sp) === pre(a.base), `${l} 17:00 前與原平日班表逐筆相同`);
      // 營運日 04:00 換日:多出一秒就會在 12/31 清晨或 1/2 深夜冒出不存在的車
      ok(Math.max(...a.sp.map(tr => tr[tr.length - 1])) === CUT && Math.min(...b.sp.map(depOf)) === CUT - DAY, `${l} 12/31 收在 28:00、1/1 從 04:00 起`);
      const end = a.sp.filter(tr => tr[tr.length - 1] === CUT).filter(tr => tr[tr.length - 2] !== (ascOf(tr) ? Math.max(...a.base.flatMap(t => [t[0], t[t.length - 2]])) : 0)).map(tr => `${tr[tr.length - 2]}${ascOf(tr)}`).sort().join();
      const top = Math.max(...b.base.map(tr => tr[0]));
      const beg = b.sp.filter(tr => depOf(tr) === CUT - DAY && tr[0] !== (ascOf(tr) ? 0 : top)).map(tr => `${tr[0]}${ascOf(tr)}`).sort().join();
      ok(end.length > 0 && end === beg, `${l} 04:00 還在路上的車,前後兩段同站同向一一對上(${end.split(',').length} 台)`);
      // 06:00 起:原假日班表每一班都還在某一班的尾端,不重複、不多出
      const peers = l.startsWith('O_') ? lines.filter(k => k.startsWith('O_')) : [l], OPEN = 6 * H;
      const now = peers.flatMap(k => day(k, E.next).sp).map(tr => tr.join()), was = peers.flatMap(k => day(k, E.next).base).map(tr => tr.join());
      const hits = (arr, c) => arr.filter(t => t === c || t.endsWith(',' + c)).length;
      const bad = b.base.map(tr => tr.join()).filter(c => hits(now, c) !== hits(was, c));
      ok(!bad.length, `${l} 原假日班表 ${b.base.length} 班原樣保留、沒有重複 — 不符 ${bad.length} 班`);
      const over = l === 'BR' ? [] : b.sp.filter(tr => tr[tr.length - 1] > OPEN && depOf(tr) < OPEN - 180 && !was.some(c => tr.join().endsWith(',' + c)));
      ok(!over.length, `${l} 06:00 還在路上的車都接到原班表的班次 — 沒接上 ${over.length} 班`);
      ok(b.sp.filter(tr => depOf(tr) >= OPEN).every(tr => was.includes(tr.join())), `${l} 1/1 06:00 起沒有多出發車`);
      ok([...a.sp, ...b.sp].every(tr => tr.length >= 4 && tr.every((v, j) => j < 3 || j % 2 === 0 || v > tr[j - 2])), `${l} 每班逐站時刻嚴格遞增`);
    }
    for (const [ls, ref, lo, hi, nightMin = 12] of X.night) for (const asc of [true, false]) {
      const all = ls.flatMap(l => [...day(l, E.date).sp, ...day(l, E.next).sp.map(tr => abs(tr, DAY))].filter(tr => ascOf(tr) === asc));
      const ts = [...new Set(all.map(tr => at(tr, ref)).filter(t => t != null))].sort((p, q) => p - q), name = `${ls.join('+')} ${asc ? '遞增' : '遞減'}`;
      const gaps = (p, q) => ts.map((t, i) => [t, (t - ts[i - 1]) / 60]).filter(([t]) => t > p && t <= q).map(g => g[1]);
      const avg = g => g.reduce((p, q) => p + q, 0) / g.length;
      const hr = Array.from({ length: 10 }, (_, i) => avg(gaps((17 + i) * H, (18 + i) * H)));
      ok(hr.every(v => v >= lo - 0.05 && v <= hi + 0.3), `${name} 17–3 時每小時平均班距在官方 ${+lo.toFixed(2)}–${hi} 分 — ${hr.map(v => v.toFixed(1)).join(' ')}`);
      const P = X.pdf[ls[0]], pg = [gaps(20 * H, 24 * H), gaps(24.5 * H, 27 * H)];
      ok(pg.every((g, i) => g.length > 20 && avg(g) <= P[i] + 0.15 && Math.max(...g) <= P[i] * 2), `${name} 附件班距 ${P.map(v => v.toFixed(2)).join('／')} 分 — 平均 ${pg.map(g => avg(g).toFixed(2)).join('／')}、最大 ${pg.map(g => Math.max(...g).toFixed(1)).join('／')}`);
      // 3–6 時:看起站發車;共線段看進共線段那一站(南勢角／大橋頭)。接原班表前的最後十幾分鐘,中途站的間隔會因對齊而不均
      const deps = [...new Set(nightMin === 12 ? all.filter(tr => tr[0] === (asc ? 0 : Math.max(...all.map(t => t[0])))).map(depOf) : all.map(tr => at(tr, asc ? 0 : 11)).filter(t => t != null))].sort((p, q) => p - q);
      const ng = deps.map((t, i) => [t, (t - deps[i - 1]) / 60]).filter(([t]) => t > 27.5 * H && t < 30 * H).map(g => g[1]);
      ok(ng.length > 8 && Math.abs(avg(ng) - nightMin) < 0.5 && ng.every(g => Math.abs(g - nightMin) <= nightMin / 3), `${name} 3–6 時班距 ${nightMin} 分 — 平均 ${avg(ng).toFixed(1)}、${Math.min(...ng).toFixed(1)}～${Math.max(...ng).toFixed(1)}`);
      // 同一段軌道不准追過前車。支線分開比(共線段是站 0–11)
      const seg = new Map(); let pass2 = 0;
      for (const l of ls) for (const tr of [...day(l, E.date).sp, ...day(l, E.next).sp.map(t => abs(t, DAY))]) if (ascOf(tr) === asc) for (let i = 0; i + 3 < tr.length; i += 2) {
        const k = `${ls.length > 1 && Math.max(tr[i], tr[i + 2]) > 11 ? l : ''}${tr[i]}>${tr[i + 2]}`;
        seg.set(k, [...(seg.get(k) || []), [tr[i + 1], tr[i + 3]]]);
      }
      for (const s of seg.values()) { s.sort((p, q) => p[0] - q[0]); for (let i = 1; i < s.length; i++) if (s[i][0] <= s[i - 1][0] || s[i][1] <= s[i - 1][1]) pass2++; }
      ok(!pass2, `${name} 沒有兩台車疊在同一段或追過前車 — ${pass2} 處`);
    }
    const Z = X.allTo0, short = day(Z.line, E.date).sp.filter(tr => (ascOf(tr) ? tr[0] : tr[tr.length - 2]) === Z.from && at(tr, Z.from) >= 17.25 * H && at(tr, Z.from) < CUT - H);
    ok(!short.length, `淡水信義線 17 時後沒有在大安折返的車 — 剩 ${short.length} 班`);
    continue;
  }

  if (E.official) {
    const X = E.official, L = T[X.line], win = daysFrom(TODAY > addDay(X.from, -7) ? TODAY : addDay(X.from, -7)).filter(d => d <= X.through && !X.except.includes(d));
    if (!win.length) { console.log(`  ⚑ 官網查到的範圍(到 ${X.through})已過——請重查官網,更新本筆 EXPECT`); continue; }
    ok(X.now.平日 !== X.old.平日 && X.now.假日 !== X.old.假日, '對照:官網新舊兩版的指紋不同(判準分得出來)');
    for (const [era, ds] of groupBy(win, d => (d < X.from ? 'old' : 'now')))
      for (const [t, dd] of groupBy(ds, d => dayType(L, d))) for (const [s, days] of groupBy(dd, d => siteSet(L, d)))
        ok(L.kinds[s]?.length === L.sets[s].length && officialSha(L.sets[s], L.kinds[s]) === X[era][t],
          `${span(days)}的${t}走「${s}」,與官網${era === 'old' ? '改點前' : '改點後'}${t}逐站逐筆相同(含車種)`);
    continue;
  }

  if (E.rebase) {
    for (const [l, days] of Object.entries(E.rebase)) for (const [t, sha] of Object.entries(days)) {
      const L = T[l], win = daysFrom(TODAY).filter(d => dayType(L, d) === t && siteSet(L, d) === t);
      ok(officialSha(L.sets[t], null, DANHAI[l]) === sha, `${l}「${t}」${L.sets[t].length} 班與官網逐站逐筆相同`);
      ok(win.length > 0, `${l} ${TODAY} 起 ${WINDOW} 天內有 ${win.length} 天走「${t}」`);
    }
    continue;
  }

  if (E.late || E.dawnTable) {
    if (E.date < TODAY) { console.log(`  ⚑ ${E.date} 已過——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    const minus = (a, b) => { const has = new Set(b.map(t => t.join())); return a.filter(t => !has.has(t.join())); };
    const step = (a, b, n) => (Math.abs(b - a) === n ? -Math.sign(b - a) : Math.sign(b - a));   // 環線跨接縫也算同一方向
    const pick = l => {
      const L = T[l], base = L.sets[dayType(L, E.date)], sp = L.sets[siteSet(L, E.date)], n = Math.max(...base.flatMap(t => t.filter((_, i) => i % 2 === 0)));
      ok(sp !== base && Object.keys(L.dates || {}).filter(d => L.dates[d] === L.dates[E.date]).join() === E.date, `${l} 只有 ${E.date} 走「${siteSet(L, E.date)}」`);
      ok([-1, 1].every(k => { const d = addDay(E.date, k); return !(L.dates || {})[d] || ids.some(i => EXPECT[i] !== E && EXPECT[i].date === d); }), `${l} 前後一天沒有多出來的例外`);
      ok(sp.every(t => t.length >= 4 && t.every((v, j) => j < 3 || j % 2 === 0 || v > t[j - 2])) && new Set(sp.map(t => t.join())).size === sp.length, `${l} 逐站時刻嚴格遞增、沒有重複的班次`);
      const seg = new Map(); let pass2 = 0;
      for (const t of sp) for (let i = 0; i + 3 < t.length; i += 2) { const k = `${t[i]}>${t[i + 2]}`; seg.set(k, [...(seg.get(k) || []), [t[i + 1], t[i + 3]]]); }
      const old = new Set(base.map(t => t.join())), fresh = sp.filter(t => !old.has(t.join())), near = new Set(fresh.flatMap(t => t.slice(2).flatMap((v, i) => (i % 2 ? [] : [`${t[i]}>${v}@${t[i + 1]}`]))));
      for (const [k, s] of seg) { s.sort((p, q) => p[0] - q[0]); for (let i = 1; i < s.length; i++) if ((near.has(`${k}@${s[i][0]}`) || near.has(`${k}@${s[i - 1][0]}`)) && (s[i][0] <= s[i - 1][0] || s[i][1] <= s[i - 1][1])) pass2++; }
      ok(!pass2, `${l} 補的班次沒有跟別台車疊在同一段或互相追過 — ${pass2} 處`);
      const at = (st, dir, from = sp) => from.flatMap(t => t.flatMap((v, i) => (i % 2 === 0 && v === st && i + 2 < t.length && step(v, t[i + 2], n) === dir ? [t[i + 1]] : []))).sort((a, b) => a - b);
      return { base, sp, fresh, gone: minus(base, sp), n, at, dirOf: t => step(t[0], t[2], n) };
    };
    for (const [l, X] of Object.entries(E.late || {})) {
      const { sp, fresh, gone, at, n } = pick(l), since = toSec(X.since), end = toSec(X.last);
      ok(fresh.length > 0 && fresh.every(t => depOf(t) >= since) && gone.every(t => X.cut && depOf(t) >= since), `${l} ${X.since} 以前跟原班表逐筆相同,之後補 ${fresh.length} 班、換掉 ${gone.length} 班`);
      for (const dir of [1, -1]) {
        const o = at(dir > 0 || l === 'C' ? 0 : n, dir).filter(t => t > 12 * 3600);
        ok(o.at(-1) === end, `${l} ${dir > 0 ? '遞增' : '遞減'} 端點末班 ${X.last} — 實際 ${hh(o.at(-1))}`);
      }
      for (const [st, dir, a, b, max] of X.windows) {
        const w = at(st, dir).filter(t => t >= toSec(a) && t <= toSec(b)), g = [toSec(a), ...w, toSec(b)].slice(1).map((t, i) => (t - [toSec(a), ...w][i]) / 60);
        ok(w.length > 2 && Math.max(...g) <= max, `${l} 站 ${st} ${dir > 0 ? '遞增' : '遞減'} ${a}–${b} 班距不大於 ${max} 分 — ${w.length} 班,最大 ${Math.max(...g).toFixed(1)}`);
      }
      ok(sp.every(t => endSec(t) < 28 * 3600), `${l} 全部在 28:00 換營運日以前到站`);
    }
    for (const [l, X] of Object.entries(E.dawnTable?.lines || {})) {
      const { base, sp, fresh, gone, at, n, dirOf } = pick(l), bad = []; let cells = 0;
      // 首班車那一班照原假日班表、不在這次改動內;拿掉它,剩下早於附件首班車的都必須是附件的加班車
      const firstCol = dir => (dir > 0 ? X.rows[0].split(' ')[X.up - 1] : X.rows.at(-1).split(' ').at(-1));
      const rest = sp.filter(t => !(t[0] === (dirOf(t) > 0 ? 0 : n) && depOf(t) === toSec(firstCol(dirOf(t)))));
      ok(rest.length === sp.length - 2, `${l} 附件兩方向的首班車 ${firstCol(1)}、${firstCol(-1)} 就是原假日班表的首班`);
      ok(gone.map(t => `${t[0]} ${hh(depOf(t))}`).sort().join() === [...X.absorbed].sort().join(), `${l} 原假日班表 ${base.length} 班只換掉附件已列的 ${gone.length} 班中途始發車`);
      X.rows.forEach((r, st) => {
        const c = r.split(' ');
        for (const [dir, cols] of [[1, c.slice(0, X.up)], [-1, c.slice(X.up)]]) {
          if (st === (dir > 0 ? n : 0)) { for (const h of cols.slice(0, -1)) { cells++; if (!fresh.some(t => t.at(-2) === st && endSec(t) === toSec(h))) bad.push(`${st} 到 ${h}`); } continue; }
          const want = cols.slice(0, -1).map(toSec), first = toSec(cols.at(-1)), got = at(st, dir, rest).filter(t => t < first);
          cells += want.length;
          if (got.join() !== want.join()) bad.push(`${st}${dir > 0 ? '↑' : '↓'} ${got.map(hh)} ≠ ${want.map(hh)}`);
        }
      });
      ok(X.rows.length === n + 1 && !bad.length, `${l} 首班車前逐站時刻與附件相同(${cells} 格)${bad.length ? ' — ' + bad.slice(0, 5).join(';') : ''}`);
    }
    if (E.dawnTable) {
      const X = E.dawnTable.loop, { fresh, gone, dirOf } = pick(X.line);
      ok(!gone.length && fresh.every(t => depOf(t) >= 4 * 3600 && endSec(t) <= toSec('05:36')), `${X.line} 原假日班表都在,補的只到 05:36`);
      for (const [dir, a, b] of X.trips) {
        const ts = fresh.filter(t => dirOf(t) === dir).sort((p, q) => depOf(p) - depOf(q));
        ok(ts.length && ts[0][0] === X.from && depOf(ts[0]) === toSec(a) && ts.at(-1).at(-2) === X.to && endSec(ts.at(-1)) === toSec(b) && ts.every((t, i) => !i || (t[0] === ts[i - 1].at(-2) && depOf(t) === endSec(ts[i - 1]))),
          `${X.line} ${dir > 0 ? '順行' : '逆行'} C19 ${a} 發、C32 ${b} 到,中間沒有斷`);
      }
    }
    continue;
  }

  if (E.nightlong) {
    const X = E.nightlong, H = 3600, DAY = 86400, CUT = 28 * H, since = toSec(X.since);
    if (E.next < TODAY) { console.log(`  ⚑ ${E.next} 已過——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    for (const l of X.lines) {
      const L = T[l], only = d => Object.keys(L.dates || {}).filter(k => L.dates[k] === L.dates[d]).join(',') === d;
      ok(only(E.date) && only(E.next) && L.dates[E.date] !== L.dates[E.next], `${l} 12/31、1/1 各有自己的例外 set,別天不會選到`);
      ok([addDay(E.date, -1), addDay(E.next, 1)].every(d => siteSet(L, d) === dayType(L, d)), `${l} 12/30、1/2 走平常的班表`);
      const eve = L.sets[siteSet(L, E.date)], eveBase = L.sets[dayType(L, E.date)], dawn = L.sets[siteSet(L, E.next)], dawnBase = L.sets[dayType(L, E.next)];
      const minus = (a, b) => { const has = new Set(b.map(t => t.join())); return a.filter(t => !has.has(t.join())); };
      const uniq = a => new Set(a.map(t => t.join())).size === a.length;
      const O = X.official?.line === l ? X.official : null, isO = t => !!O && t[0] === O.from && O.deps.some(h => toSec(h) === depOf(t));
      if (O) ok(eve.filter(isO).length === O.deps.length, `${l} 官網平日末幾班 ${O.deps.join('、')} 都在`);
      const gone = minus(eveBase, eve), more = minus(eve, eveBase).filter(t => !isO(t)), early = minus(dawn, dawnBase);
      ok(gone.every(t => X.replaced && depOf(t) >= since && !ascOf(t)), `${l} 12/31 原班表 ${eveBase.length} 班保留,只有公告改班距的時段換掉 ${gone.length} 班`);
      ok(more.length > 0 && more.every(t => depOf(t) >= since) && uniq(eve), `${l} 12/31 補的 ${more.length} 班都在 ${X.since} 之後、沒有重複`);
      ok(!minus(dawnBase, dawn).length && early.length > 0 && early.every(t => depOf(t) < 6 * H) && uniq(dawn), `${l} 1/1 原假日班表 ${dawnBase.length} 班原樣保留,補的 ${early.length} 班都在 06:00 前`);
      ok([...eve, ...dawn].every(tr => tr.length >= 4 && tr.every((v, j) => j < 3 || j % 2 === 0 || v > tr[j - 2])), `${l} 每班逐站時刻嚴格遞增`);
      ok(Math.max(...eve.map(endSec)) <= CUT && Math.min(...dawn.map(depOf)) >= CUT - DAY, `${l} 12/31 不超過 28:00、1/1 從 04:00 以後起`);
      const N = Math.max(...eveBase.flatMap(t => [t[0], t[t.length - 2]]));
      const end = eve.filter(t => endSec(t) === CUT && t[t.length - 2] !== (ascOf(t) ? N : 0)).map(t => `${t[t.length - 2]}${ascOf(t)}`).sort().join();
      const beg = dawn.filter(t => depOf(t) === CUT - DAY && t[0] !== (ascOf(t) ? 0 : N)).map(t => `${t[0]}${ascOf(t)}`).sort().join();
      ok(end.length > 0 && end === beg, `${l} 04:00 還在路上的車,前後兩段同站同向一一對上(${end.split(',').length} 台)`);
      const all = [...eve, ...dawn.map(tr => tr.map((v, i) => (i % 2 ? v + DAY : v)))];
      for (const asc of [true, false]) {
        const name = `${l} ${asc ? '遞增' : '遞減'}`, dir = all.filter(t => ascOf(t) === asc), o = asc ? 0 : N;
        const deps = [...new Set(dir.filter(t => t[0] === o).map(depOf))].sort((p, q) => p - q);
        for (const [a, b, avLo, avHi, lo, hi] of X.gaps) {
          const w = deps.filter(t => t >= toSec(a) && t <= toSec(b) + 5 * 60), g = w.slice(1).map((t, i) => (t - w[i]) / 60), av = g.reduce((p, q) => p + q, 0) / g.length;
          ok(g.length > 5 && av >= avLo && av <= avHi && g.every(v => v >= lo && v <= hi), `${name} ${a}–${b} 起站班距 — 平均 ${av.toFixed(1)}、${Math.min(...g).toFixed(1)}～${Math.max(...g).toFixed(1)} 分(公告範圍 ${avLo}–${avHi})`);
        }
        const seg = new Map(); let pass2 = 0;
        for (const t of dir) for (let i = 0; i + 3 < t.length; i += 2) { const k = `${t[i]}>${t[i + 2]}`; seg.set(k, [...(seg.get(k) || []), [t[i + 1], t[i + 3]]]); }
        for (const s of seg.values()) { s.sort((p, q) => p[0] - q[0]); for (let i = 1; i < s.length; i++) if (s[i][0] > 22 * H && (s[i][0] <= s[i - 1][0] || s[i][1] <= s[i - 1][1])) pass2++; }
        ok(!pass2, `${name} 22 時起沒有兩台車疊在同一段或追過前車 — ${pass2} 處`);
      }
    }
    continue;
  }

  if (E.allnight) {
    const X = E.allnight, H = 3600, DAY = 86400, CUT = 28 * H, L = T[X.line], N = X.stations, day = d => siteSet(L, d);
    if (E.next < TODAY) { console.log(`  ⚑ ${E.next} 已過——本筆 EXPECT 與 special_ops.json 那筆都可刪`); continue; }
    const only = d => Object.keys(L.dates || {}).filter(k => L.dates[k] === L.dates[d]).join(',') === d;
    ok(only(E.date) && only(E.next), '12/31、1/1 各有自己的例外 set,別天不會選到');
    // 平常那天走的班表:12/31 起改點,拿之後同日型的一天當原班表(內容對不對由 tymc-20261231-late-night 驗)
    const usual = { [E.date]: day('2027-01-04'), [E.next]: day('2027-01-03') };
    ok(day(addDay(E.date, -1)) === '平日' && day(addDay(E.next, 1)) === usual[E.next], '12/30、1/2 走平常的班表');
    const load = (set, off = 0) => L.sets[set].map((tr, i) => ({ k: (L.kinds[set] || '')[i], asc: ascOf(tr), at: new Map(tr.flatMap((v, j) => (j % 2 ? [] : [[v, tr[j + 1] + off]]))), tr }));
    const eve = load(day(E.date)), eveBase = load(usual[E.date]), dawn = load(day(E.next)), dawnBase = load(usual[E.next]);
    for (const d of [E.date, E.next]) ok(L.kinds[day(d)]?.length === L.sets[day(d)].length && /^[12]+$/.test(L.kinds[day(d)]), `${d} 每班都有車種`);
    ok(eve.concat(dawn).every(({ tr }) => tr.length >= 4 && tr.every((v, j) => j < 3 || j % 2 === 0 || v > tr[j - 2])), '每班逐站時刻嚴格遞增');
    // 原班表每一班都要一站一秒不差地留在例外班表的某一班裡(那班只准補前段、後段或原本沒列的站),而且各自對到不同班
    for (const [name, sp, base] of [['12/31', eve, eveBase], ['1/1', dawn, dawnBase]]) {
      const used = new Set(), miss = base.filter(b => {
        const t = sp.find(s => !used.has(s) && s.asc === b.asc && s.k === b.k && [...b.at].every(([st, v]) => s.at.get(st) === v));
        return t ? (used.add(t), false) : true;
      });
      ok(base.length > 200 && !miss.length, `${name} 原班表 ${base.length} 班都還在、沒有合併 — 不見 ${miss.length} 班`);
      const key = a => a.filter(t => t.k === '2').map(t => t.tr.join()).sort().join('|');
      ok(key(sp) === key(base), `${name} 直達車跟原班表相同`);
      const extra = sp.filter(t => !used.has(t));
      ok(extra.length > 0 && extra.every(t => t.k === '1' && (sp === eve ? depOf(t.tr) >= 23.75 * H : depOf(t.tr) < 6 * H)), `${name} 多出的 ${extra.length} 班都是末班後、首班前的普通車`);
    }
    // 營運日 04:00 換日:多出一秒就會在 12/31 清晨或 1/2 深夜冒出不存在的車
    ok(Math.max(...eve.map(t => endSec(t.tr))) === CUT && Math.min(...dawn.map(t => depOf(t.tr))) === CUT - DAY, '12/31 收在 28:00、1/1 從 04:00 起');
    const side = (a, f) => a.map(f).filter(Boolean).sort().join();
    const end = side(eve, t => endSec(t.tr) === CUT && t.tr[t.tr.length - 2] !== (t.asc ? N - 1 : 0) && `${t.tr[t.tr.length - 2]}${t.asc}`);
    const beg = side(dawn, t => depOf(t.tr) === CUT - DAY && t.tr[0] !== (t.asc ? 0 : N - 1) && `${t.tr[0]}${t.asc}`);
    ok(end.length > 0 && end === beg, `04:00 還在路上的車,前後兩段同站同向一一對上(${end.split(',').length} 台)`);
    // 每一站、兩個方向:12/31 23:00 起到 1/1 07:00 的普通車間隔。接點兩段在同一站同一秒,只算一次
    const all = [...eve, ...load(day(E.next), DAY)].filter(t => t.k === '1');
    for (const asc of [true, false]) {
      let lo = 99, hi = 0, sum = 0, n = 0; const bad = [];
      for (let st = 0; st < N; st++) {
        const ts = [...new Set(all.filter(t => t.asc === asc && t.at.has(st)).map(t => t.at.get(st)))].sort((p, q) => p - q).filter(v => v >= 22.7 * H && v <= 31 * H);
        const g = ts.slice(1).map((v, i) => (v - ts[i]) / 60);
        for (const v of g) { lo = Math.min(lo, v); hi = Math.max(hi, v); sum += v; n++; }
        if (g.length < 28 || g.some(v => v < X.range[0] || v > X.range[1])) bad.push(st);
      }
      ok(!bad.length && Math.abs(sum / n - X.gapMin) < 0.3, `${asc ? '往老街溪' : '往台北'} ${N} 站整夜班距 ${X.gapMin} 分 — 平均 ${(sum / n).toFixed(1)}、${lo.toFixed(1)}～${hi.toFixed(1)}${bad.length ? `,不符的站 ${bad.join()}` : ''}`);
      const seg = new Map(); let pass2 = 0;
      for (const t of all) if (t.asc === asc) for (let i = 0; i + 3 < t.tr.length; i += 2) {
        const k = `${t.tr[i]}>${t.tr[i + 2]}`; seg.set(k, [...(seg.get(k) || []), [t.at.get(t.tr[i]), t.at.get(t.tr[i + 2])]]);
      }
      for (const s of seg.values()) { s.sort((p, q) => p[0] - q[0]); for (let i = 1; i < s.length; i++) if (s[i][0] <= s[i - 1][0] || s[i][1] <= s[i - 1][1]) pass2++; }
      ok(!pass2, `${asc ? '往老街溪' : '往台北'} 普通車沒有兩台疊在同一段或追過前車 — ${pass2} 處`);
    }
    continue;
  }

  // 例外日都過了、基準又換過版,例外 set 還是當時那份,跟現在的基準比沒有意義
  const rebased = (cfg.ops || []).some(o => o.snapshot && !o.from && o.out === E.out);
  if (rebased && E.dates.every(d => d < TODAY)) {
    ok(Object.keys(E.lines).every(l => E.dates.every(d => T[l].sets[(T[l].dates || {})[d]]?.length)), `例外日 ${E.dates.join(' ')} 都已過、基準已改照官網:例外班表原樣留著,不再跟基準比——本筆可刪`);
    continue;
  }
  for (const [lid, X] of Object.entries(E.lines)) {
    const L = T[lid];
    console.log(` -- ${lid}`);
    if (!L) { ok(false, `線 ${lid} 存在`); continue; }
    const dates = L.dates || {};
    const setName = dates[E.dates[0]];
    ok(!!setName, `${E.dates[0]} 有指到例外 set`);
    ok(E.dates.every(d => dates[d] === setName), `公告載明的 ${E.dates.length} 天都指到同一個 set「${setName}」`);
    const mine = Object.keys(dates).filter(d => dates[d] === setName).sort().join(',');
    ok(mine === [...E.dates].sort().join(','), `走「${setName}」的日期恰為公告載明的日期 — 實際:${mine || '(空)'}`);
    const sp = L.sets[setName], base = L.sets[E.base];
    if (!sp || !base) { ok(false, `例外 set 與基準 set「${E.base}」都存在`); continue; }
    ok(sp.length > 0, `例外班表非空(${sp.length} 班)`);
    ok(sp.every(tr => { for (let i = 3; i < tr.length; i += 2) if (tr[i] <= tr[i - 2]) return false; return true; }),
      '每班逐站時刻嚴格遞增');

    if (X.suspendFrom) {
      const from = toSec(X.suspendFrom), bf = X.branchFrom;
      const hit = t => { for (let i = 0; i < t.length; i += 2) if (t[i] >= bf && t[i + 1] >= from) return true; return false; };
      ok(sp.filter(hit).length === 0, `${X.suspendFrom} 起支線(站索引 ≥${bf})零列車 — 違反 ${sp.filter(hit).length} 班`);
      ok(sp.filter(tr => depOf(tr) >= from).length === 0, `${X.suspendFrom} 起本線零發車 — 違反 ${sp.filter(tr => depOf(tr) >= from).length} 班`);
      ok(base.filter(hit).length > 0, `對照組:基準「${E.base}」該時段本來有 ${base.filter(hit).length} 班(判準確實在動東西)`);
    }
    if (X.thinFrom) {
      const from = toSec(X.thinFrom), hw = X.thinHeadwayMin * 60;
      const win = sp.filter(tr => depOf(tr) >= from);
      ok(win.length > 0, `${X.thinFrom} 之後仍有車(${win.length} 班) — 不是整段砍光`);
      let tooDense = 0;
      for (const asc of [true, false]) {
        const d = win.filter(tr => ascOf(tr) === asc).sort((a, b) => depOf(a) - depOf(b));
        for (let i = 1; i < d.length; i++) if (depOf(d[i]) - depOf(d[i - 1]) < hw - 60) tooDense++;
      }
      ok(tooDense === 0, `${X.thinFrom} 起同方向班距 ≥ ${X.thinHeadwayMin} 分 — 違反 ${tooDense} 處`);
      // 上界不能用「到停駛時刻的空檔」來量:往支線那頭最後一班必須早發才趕得及在停駛前跑完,
      // 窗尾本來就會空一段(實測 52 分),那是兩條公告規則的正確結果、不是缺車。
      // 真正該擋的是「多砍」——每一班被丟掉的可行班次,都必須有 30 分鐘規則當理由(離某班留下的 < 30 分)。
      const kept = new Set(sp.map(tr => JSON.stringify(tr)));
      const feasible = tr => depOf(tr) < (X.suspendFrom ? toSec(X.suspendFrom) : Infinity)
        && (!X.suspendFrom || (() => { let m = -Infinity; for (let i = 0; i < tr.length; i += 2) if (tr[i] >= X.branchFrom) m = Math.max(m, tr[i + 1]); return m < toSec(X.suspendFrom); })());
      const unjust = base.filter(tr => depOf(tr) >= from && feasible(tr) && !kept.has(JSON.stringify(tr)))
        .filter(tr => !sp.some(k => ascOf(k) === ascOf(tr) && Math.abs(depOf(k) - depOf(tr)) < hw));
      ok(unjust.length === 0,
        `沒有「無正當理由被砍掉」的班次(可行、又離最近留下的班 ≥ ${X.thinHeadwayMin} 分) — 違反 ${unjust.length} 班${unjust.length ? ':' + unjust.slice(0, 3).map(tr => hh(depOf(tr))).join(',') : ''}`);
    }
    if (X.denseFrom) {
      const from = toSec(X.denseFrom);
      let bad = 0, n = 0;
      for (const asc of [true, false]) {
        const d = sp.filter(tr => ascOf(tr) === asc && depOf(tr) >= from).sort((a, b) => depOf(a) - depOf(b));
        for (let i = 1; i < d.length; i++) { const g = depOf(d[i]) - depOf(d[i - 1]); n++; if (g < X.gapMinSec || g > X.gapMaxSec) bad++; }
      }
      ok(n > 0 && bad === 0, `${X.denseFrom} 起同方向班距落在公告的 ${X.gapMinSec / 60}–${X.gapMaxSec / 60} 分 — ${n} 個間隔,違反 ${bad}`);
      ok(sp.length > base.length, `加密後班次變多(${base.length}→${sp.length})`);
      for (const asc of [true, false]) {
        const b = base.filter(tr => ascOf(tr) === asc), s = sp.filter(tr => ascOf(tr) === asc);
        if (!b.length || !s.length) continue;
        const bl = Math.max(...b.map(depOf)), sl = Math.max(...s.map(depOf));
        ok(sl <= bl, `${asc ? 'asc' : 'desc'} 末班發車未延長(基準 ${hh(bl)} → 例外 ${hh(sl)}) — 官方沒說要延長服務時間`);
      }
    }

    const cut = toSec(X.thinFrom || X.denseFrom);
    const early = arr => arr.filter(tr => depOf(tr) < cut).map(tr => JSON.stringify(tr)).sort().join('|');
    ok(early(base) === early(sp), `${hh(cut)} 之前與基準「${E.base}」逐班相同(沒有順手改到別的時段)`);
    for (const set of Object.keys(L.sets)) {
      if (set === setName) continue;
      ok(L.sets[set] && L.sets[set].length > 0, `常規 set「${set}」仍在(${L.sets[set].length} 班)`);
    }
  }
}

const html = readFileSync(process.env.INDEX || path.join(ROOT, 'index.html'), 'utf8'); // INDEX=別版 index.html 可當對照
console.log('\n[前端]');
ok(/t\.dates\s*&&\s*t\.dates\[serviceDay\]/.test(html), 'prepFreqTimes() 有依 serviceDay 查 dates 覆蓋');
ok(/if \(t\.dates[^\n]*\n\s*ln\._tt = \(day/.test(html), 'dates 覆蓋發生在挑 set 之前(不是算完才蓋)');

// 站牌「接下來」跨 04:00 換日：真值＝把前後幾天的班表攤在同一條時間軸上，取往後兩小時；三條看板路徑都要一樣。時鐘釘死。
console.log('\n[站牌跨日]');
{
  const fn = name => { const a = html.indexOf(`\nfunction ${name}(`); if (a < 0) return ''; const e = html.indexOf('\n}', a), line = html.slice(a + 1, html.indexOf('\n', a + 1)); return /\}\s*(\/\/.*)?$/.test(line) ? line : html.slice(a + 1, e + 2); };
  const at = html.indexOf('  const key = st.name', html.indexOf('\nfunction renderFreqBoard(')), body = html.slice(at, html.indexOf('  const hasLive', at));
  const clock = { ms: 0 }, state = { simSec: 0, clockAtNow: true, visible: new Set(['X']) };
  const box = vm.createContext({ state, TW_DAYTYPE: DT, METRO_CORE_BOARD_WINDOW_SEC: 7200, freqContinuations: new WeakMap(), freqNextDays: new WeakMap(),
    Date: class extends Date { constructor(...v) { v.length ? super(...v) : super(clock.ms); } static now() { return clock.ms; } },
    isTrtcBoardLine: () => false, metroShiftSec: () => 0, tymcCrowdCars: () => null, freqSysIdOf: () => 'x' });
  vm.runInContext(['taipeiServiceDayStr', 'evDayShift', 'prepFreqTimes', 'freqContinuation', 'freqThroughTrip', 'freqTermIndex', 'freqBoardTrips', 'klrtTripDirection', 'klrtBoardRoute', 'tymcKindOf',
    'trtcOfficialStationName', 'trtcOfficialLegacyGroups', 'metroCoreLegacyGroupsForEntry'].map(fn).join('\n') + `\nfunction freqBoard(st, lines, isDeco) {${body}return groups;}`, box);
  const flat = gs => [...gs].flatMap(g => [...g.rows].map(r => `${Math.round(r.dtm)}→${g.destName}${r.ci == null ? '' : '#' + r.ci}`)).sort().join(' ');
  const check = (T, names, moments, label) => {
    let n = 0, rows = 0, bad = [];
    for (const [date, hm] of moments) {
      const [h, m, s = 0] = hm.split(':').map(Number), sec = h * 3600 + m * 60 + s, now = Date.parse(`${date}T00:00:00Z`) / 1000 + sec;
      clock.ms = (now - 28800) * 1000; state.simSec = sec;
      const ln = { id: 'X', _sys: 'x', stations: names.map(name => ({ name })), times: T }, service = h < 4 ? addDay(date, -1) : date;
      box.prepFreqTimes(ln, hm === '04:00:20' ? addDay(date, -1) : service); // 04:00:20 那一格：頁面還沒換日
      const runs = [-2, -1, 0, 1, 2].flatMap(k => { const d = addDay(date, k), base = Date.parse(`${d}T00:00:00Z`) / 1000; return T.sets[siteSet(T, d)].map((tr, ci) => ({ d, tr, ci, base })); });
      for (let si = 0; si < names.length; si++) {
        const byDest = new Map();
        for (const { d, tr, ci, base } of runs) {
          const i = tr.findIndex((v, k) => k % 2 === 0 && v === si); if (i < 0 || i === tr.length - 2) continue;
          const dtm = base + tr[i + 1] - now; if (dtm < -30 || dtm > 7200) continue;
          // 04:00 切成兩天的同一班車：終點是後半段的終點
          const rest = endSec(tr) === 100800 ? runs.filter(x => x.base === base + 86400 && x.tr[1] === 14400 && x.tr[0] === tr.at(-2) && Math.sign(x.tr[2] - x.tr[0]) === Math.sign(tr.at(-2) - tr.at(-4))) : [];
          const dest = names[(rest.length === 1 ? rest[0].tr : tr).at(-2)];
          (byDest.get(dest) || byDest.set(dest, []).get(dest)).push({ dtm, ci: d === ln._ttServiceDay ? ci : null });
        }
        const want = flat([...byDest].map(([destName, r]) => ({ destName, rows: r.sort((a, b) => a.dtm - b.dtm).slice(0, 2) })));
        const st = ln.stations[si], got = [box.freqBoard(st, [ln], false), box.trtcOfficialLegacyGroups(st, [ln], false), box.metroCoreLegacyGroupsForEntry({ ln, li: 0, si })].map(flat);
        n++; rows += want ? want.split(' ').length : 0;
        if (got.some(g => g !== want)) bad.push(`${date} ${hm} ${names[si]}：應為 ${want || '沒有車'}，實際 ${got.find(g => g !== want) || '沒有車'}`);
      }
    }
    ok(n > 0 && rows > 0 && !bad.length, `${label}：${n} 個站牌、${rows} 列都對${bad.length ? ` — 錯 ${bad.length}，例 ${bad[0].slice(0, 260)}` : ''}`);
  };
  const trtc = J('data/trtc_times.json').lines, hours = ['00:10', '01:30', '02:20', '03:10', '03:50', '04:00:20', '04:05', '05:20', '12:00', '22:40', '23:50'];
  // 造一份特別班表日（週三）：平日再加清晨 4 點起的車，和開到隔天 4 點的車；隔天照平日
  const BL = trtc.BL, day = BL.days[3], plain = BL.sets[day].filter(tr => tr[1] < 86400), move = (tr, by) => tr.map((v, i) => i % 2 ? v + by : v);
  const T = { days: BL.days, holiday: BL.holiday, sets: { ...BL.sets, 特別: [...plain.filter(tr => tr[1] < 28800).map(tr => move(tr, -7200)).filter(tr => tr[1] >= 14400), ...plain, ...plain.filter(tr => tr[1] > 75600).map(tr => move(tr, 10800)).filter(tr => endSec(tr) < 100800)] }, dates: { '2027-03-10': '特別' } };
  const names = J('data/trtc.json').lines.find(l => l.id === 'BL').stations.map(x => x.name);
  check(T, names, ['2027-03-10', '2027-03-11', '2027-03-12'].flatMap(d => hours.map(h => [d, h])), '平日→特別班表日→平日（造的班表）');
  check(BL, names, ['2027-03-13', '2027-03-15', '2027-03-16'].flatMap(d => hours.map(h => [d, h])), '一般的平日、假日');
  for (const file of ['trtc', 'tymc', 'krtc', 'sanying', 'ntdlrt', 'ntalrt', 'tmrt']) for (const line of J(`data/${file}.json`).lines) {
    const L = J(`data/${file}_times.json`).lines[line.id], dates = Object.keys(L?.dates || {}).sort();
    if (!dates.length || line.loop) continue;
    check(L, line.stations.map(x => x.name), [...new Set(dates.flatMap(d => [d, addDay(d, 1)]))].flatMap(d => hours.map(h => [d, h])), `${file} ${line.id} 官方例外日與隔天（${dates.join('、')}）`);
  }
}

console.log(`\n${fail ? '✗' : '✓'} ${pass} 過 / ${fail} 失敗`);
process.exit(fail ? 1 : 0);
