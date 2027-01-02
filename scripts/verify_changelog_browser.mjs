import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const types = { '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer((request, response) => {
  const url = new URL(request.url, 'http://127.0.0.1');
  let target = path.join(root, decodeURIComponent(url.pathname));
  if (url.pathname.endsWith('/')) target = path.join(target, 'index.html');
  if (!target.startsWith(root) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) return response.writeHead(404).end('Not found');
  response.writeHead(200, { 'content-type': types[path.extname(target)] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(response);
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}`;
const failures = [];
const widths = [360, 375, 414, 768];
// 完整更新歷史的正本條數(li 不含 .grp);每加一條正本就 +1。刻意寫死不從 index.html 推導:
// 這條是「合併把整段更新紀錄吃掉」的棘輪(見 1.4.9 比 1.4.8 少 18 項那次),同源推導就沒牙了。
// 09-05 M4-B → 263;09-07 補記:263→284 是這兩天各批次沒跟著 +1 的欠帳(靜態 check-copy 同樣數到 286,
// 兩層獨立數出同一個數字 ⇒ 不是渲染漏條),本批加放空近景與誤點慢速前進兩條 → 286，再加山線軌道重畫一條 → 287；併入 origin/main 5715afb1 的收藏車庫一條 → 288。
// 9/8：補上兩條既有紀錄，本次立體地圖效能再加一條。
// 9/9：地景底圖、WorldCover、歷史建物共新增三條。
// 9/9：先前車庫玻璃、環形鎖定兩條（309→311），本次軌道承托與車頭開關兩條（311→313）。
// 9/9：官方橋隧補正一條（324→325），地形晚到重建一條（325→326）。
// 9/9：捷運雙軌左右一條、推拉式自強號節數一條（326→328）。
// 9/9：夜間道路調暗一條（328→329）。
// 9/10：地下列車實色、隧道縱坡、網站登入、網站通行證、通行證面板五條先前未補記（330→334），
//       本次機捷官方車種一條（334→335）。
// 9/11：高鐵對號座與票價、公車站牌搜尋、小工具自動最近站、三鶯線末班四條（337→341）。
// 9/12：地下段車廂接縫、高填方改高架兩條（355→357）。
// 9/12：具名觀光列車外觀一條（364→365）。前面七條（357→364：隧道口、都市效能、高鐵股道、地景樹、
//       高鐵佔用、縱坡、林鐵股道、臺中平面站、機捷車種、歷史建物、車窗燈、隧道口光帶）合併時
//       沒有跟著 bump 這個數字，本輪一併補上——這支閘門不在出貨鏈，所以紅了也沒人擋。
// 9/12：柴聯車推估編組一條（365→366）；併 origin/main 337bb2d3 時發現它的地下橋墩、車頭燈兩條
//       同樣沒 bump（該分支自己跑這支會紅在 367），一併補齊 → 368。靜態數 li 與瀏覽器數 DOM
//       兩邊獨立都是 368，所以是欠帳不是漏渲染。
// 9/12：月台股道重新指派一條（368→369）；併 origin/main b7f1dcf1 的台南地面鐵道重播一條（369→370）。
// 9/14：370→378 是 9/12～9/13 各批沒跟著 bump 的欠帳（靜態 check-copy 在 origin/main ac47adb5 同樣數到 378），
//       本次台鐵準點統計當天自動補抓一條（378→379）。
// 9/18：379→391 是 9/14～9/18 各批沒跟著 bump 的欠帳（靜態 check-copy 在 origin/main 57f9b4d9 同樣數到 391），
//       本次班表配對同分改挑鏈尾最近一條（391→392）；淡水信義線與機捷班表刷新一條（392→393）。
// 9/18：開窗改取時段附近的官方站間秒一條（393→394）。
// 9/19：Android 雙看板小工具改版一條（394→395）。
// 9/19：支線 DR1000 加減速接進運動模型一條（395→396）。
// 9/19：新馬急彎前車速不超過車種極速一條（396→397）。
// 9/19：401 是發車看板同名站修正合併後的 main；本次台鐵官方站點錨點再加一條（401→402）。
// 9/19：高雄輕軌五節車身共用軌面基準一條（402→403）。
// 9/19：隨機跟隨／換一班時顯示下一站牌一條（403→404）。
// 9/19：App 長提示與定位點一條（404→405）；9/20：南港展覽館停車位置一條（405→406）。
// 9/20：火車站看板完整班次、山海號／平原號虛構專列標示兩條（406→408）。
// 9/23：Android 台鐵發車看板班數跟著卡片高度走一條（412→413）。
// 9/23：Android 16 捷運等車通知進站軌道一條（413→414）。
// 9/23：桌面小工具「背景」設定一條（414→415）。
// 9/23：iPhone 捷運等車卡偶爾停住十幾分鐘的修正一條（415→416）。
// 9/23：台鐵、高鐵跟車卡進站軌道一條（416→417）。
// 9/23：地景＋地形時立體車站周圍地面不再殘留舊建築輪廓一條（417→418）。
// 9/25：寶可夢30周年主題列車一條（418→419）。
// 9/25：淡海輕軌假日新市一路、EMU3000 騰雲座艙說明兩條（419→421）。
// 9/25：底圖同名地名不跟站名疊字、跟車小卡三個小修正兩條（421→423）。
// 9/25：旅程護照用鍵盤往回移動時章與按鈕被標題列蓋住的修正一條（423→424）。
// 9/25：高鐵左營站區改回平面一條（424→425，併入時補上的數字）。
// 9/25：各面板鍵盤往回移動被標題列蓋住、iPhone 英文長站名選單讓畫面左右拖動的修正一條（425→426）。
// 9/25：高捷紅線與臺北臺鐵地下化改回地面下一條（426→427，與上一條面板修正同批出貨）。
// 9/26：跟車卡「下一站」長站名換行一條（427→428，併入時補上的註解）。
// 9/26：今日台鐵動態、公車站牌、行程分享的列可用鍵盤走到與按下一條（428→429）。
// 9/26：跟車卡「詳細」提示列蓋住往下一項的焦點、App 附近車站卡與車庫的標題讓位修正一條（429→430）。
// 9/26：空白鍵全站一致只做播放／暫停、面板內鍵盤焦點框不再被切掉一條（430→431）。
// 9/26：鍵盤焦點不再掉回頁首（看板重畫、關面板、行程分享列、捷運膠囊）一條（431→432）。
// 9/26：平交道卡、落釘卡每秒重畫不再洗掉鍵盤焦點與按住的鈕、落釘卡班次與附近車站接上鍵盤一條（432→433）。
// 9/26：手機橫放時平交道卡、落釘卡、台糖卡改成靠右整條顯示一條（433→434）。
// 9/26：切換上方分組（全台同框、台鐵、高鐵、捷運與輕軌）不再卡住兩三秒一條（435→436）。
// 9/26：Safari 開分享畫面時保留立體列車、編組與地形參數一條（436→437）。
// 9/26：iPhone 跟車卡車次與時速對齊一條（437→438）。
// 9/27：五個配樂情境新增 27 首、App 維持串流不增肥一條（438→439）。
// 9/27：補齊面板焦點、Esc、清單鍵盤入口與桌面時鐘操作一條（439→440）。
// 9/27：平鎮附近誤點列車維持同股前後關係一條（440→441）。
// 9/27：公車、月台與災害來源卡住後可限時復原一條（441→442）。
// 9/27：台鐵方向與站區派軌重新整理一條（442→443）。
// 9/27：立體建築重裝後保留透視透明度一條（443→444）。
// 9/27：北捷紅線與三鶯線改用官方最新線形一條（444→445）。
// 9/28：高雄輕軌 Core、台鐵待避推估、高雄輕軌看板方向三條（445→448；當時沒跟著改，main 上這支一直是紅的）。
// 9/29：首頁標題與搜尋說明一條（448→449）。
// 9/29：網頁版首次開啟固定繁中＋英日獨立介紹頁一條（449→450）。
// 9/29：App 跟車卡（Android 補畫列車、iPhone 三節車、看板追下一班立刻開卡）一條（450→451）。
// 9/29：台鐵同向待避過期提議與子跑段比例一條（451→452）。
// 9/29：台鐵專車接力借股道（10/3 環島 6669）一條（452→453）。
// 9/29：台南地面鐵道歷史重播 App 入口與壓縮下載一條（453→454；v0929e 當時沒跟著改，main 上這支是紅的），
//       台鐵預排待避改停另一股一條（454→455）。
// 9/29：捷運路線圖頁（三語 60 頁）與頁尾入口一條（455→456）；「北北桃」與台北捷運導言更正一條（456→457）。
// 9/30：台南地面鐵道歷史重播精修（舊站房、列車真實比例、周邊建物、自由轉向與傾斜）一條。併 main 時 main 上已是 465 條
//       （v0930g 全台車站時刻表頁 460→461；v0930h 淡海安坑倒數與捷運看板 4 條沒跟著改，main 上這支是紅的），465→466。
// 9/30：搭乘模式過了抵達時間自動下車（issue #63／#70）一條（466→467）。
// 9/30：台南地面鐵道歷史重播的馬路（柏油、標線、人行道）一條（466→467）。
// 10/1：原有 468 條，加台南道路、效能改善與車站收集小工具，加平鎮 SEO，共 472 條。
// 10/2：平鎮臨時站啟用一條（472→473）。
// 10/3：整棟是單一模型的立體建築有鐵道經過時變半透明一條（473→474）。
// 10/5：捷運同班列車身分修復一條（474→475）。
// 10/5：環狀線即時資料不再留存一條（475→476）。
// 10/5：捷運小工具多站與自動選站改為免費一條（476→477）。
// 10/5：新北捷運即時資料改由全站集中查詢一條（477→478）。
// 10/7：台鐵待避股道與行程分享網址各新增一條（478→480）。
// 10/7：台鐵國慶連假追加班表一條（480→481）。
// 10/8：立體地圖拉近時地下列車整列消失修正一條（481→482）。
// 10/17 補記：10/9～10/14 六條沒跟著 +1（afrtiming1009、klrtloop1009、krtcsat1011、trtcg1011、overtakeretime1011、
// followspeed1014；e7113d2b 與 4a2e573e 的完整歷史各數到 482、488 條）（482→488）；臺南鐵路地下化通車一條（488→489）。
// 10/18：臺南 10/16 重播入口一條（tainanmemory1016，489→490）。
// 10/20 補記：10/18～10/19 四條沒跟著 +1（tainanevents1018、tainanglow1018、overtakeside1019、trabindvariant1019；
// 7520b581 的完整歷史數到 494 條）（490→494）；自製列車上線一條（494→495）。
// 10/20 補記：隱私權政策軌道邊卡片一條沒跟著 +1（tracksideprivacy1020；f50a3bf3 的完整歷史數到 496 條）（495→496）；
// 自製列車選站清單一條（496→497）。
// 10/22：颱風營運公告與警告一條（497→498）。
// 10/23：App 颱風公告依系統分送，避免全文重複（498→499）。
// 10/23：台鐵新增兩班全車自由座營運公告（499→500）。
// 10/23：補上淡海、安坑官方颱風班距（500→501）。
// 10/23：高雄輕軌下午方案改為已確認全日20分鐘（501→502）。
// 10/23：高捷紅橘線夜間班距補上官方23:00切換時間（502→503）。
// 10/23：新北淡海、安坑、三鶯15:00起預防性停駛公告（503→504）。
// 10/23：高捷14:30起紅橘全線加密為10分鐘，保留夜間20分鐘及先前時刻來源（504→505）。
// 10/23：高鐵兩班全車自由座取消增開，補高捷14:30貼文確認夜間切換（505→506）。
// 10/23: Taipei Metro suspension from 18:00, with underground service retained (506 -> 507).
// 10/23：高捷瞬間風速達八級慢速行駛，保留先前班距參考（507→508）。
// 10/23：補列10/24北捷班距與首班待通知，保留今晚停駛（508→509）。
// 10/23: Taoyuan reduced speed and next-day TRA sections (509 -> 510).
// 10/24: fresh dated typhoon snapshot (510 -> 511).
// 10/24: dated Taipei Metro all-route operating plan (511 -> 512).
// 10/24: dated New Taipei Circular Line15minute plan (512 -> 513).
// 10/24: latest three-line continued-suspension notice (513 -> 514).
// 10/24: TRA 11:30 east repair bulletin adds one to the existing 516 entries.
// 10/24: Taipei Metro noon gradual headway adjustment adds one (517 -> 518).
// 10/24: Sanying/Circular headways and flexible Airport MRT express additions add one (518 -> 519).
// 10/24: latest Airport MRT 15-minute plan and explicit Alishan list-title resumption scope.
// K added two entries; this Danhai conflict warning adds one, preserving all history.
// 10/26: calibration bounties switch from chips to points adds one (523 -> 524).
// 10/30: TRA single-track meet stops at non-passenger stations add one (529 -> 530).
// 10/30: help text now matches the current layout (View settings tabs, phone/desktop entry points) adds one (530 -> 531).
// 10/30: help center gains view settings, 3D trains, place guide, language, follow lock, connections, card info and alerts sections adds one (531 -> 532).
// 10/30: the website gains the Rail sound switch adds one (533 -> 534).
// 11/01: the Countryside Station garage scene gets more detail adds one (540 -> 541).
// 11/02: level crossings on underground/elevated sections removed adds one (541 -> 542).
// 11/03: refined models for 57 Taiwanese trains in the garage and on the 3D map adds one (546 -> 547).
// 11/03: the Places tab in View split up into Lookup, Favorites and Routes adds one (547 -> 548).
// 11/03: far route lines on rolling terrain no longer break up in tunnel-heavy sections adds one (548 -> 549).
// 11/03: garage tail lights and the Countryside Station bridge flicker fix add one (549 -> 550).
// 11/03: garage scene train lights at night add one (550 -> 551).
// 11/03: garage scenes take the lead (scene buttons, unified design) and the stage drops its rotate/view buttons add two (551 -> 553).
// 11/03: the 1.7.8 garage batch (new and refined scenes, nine station scenes, five classics, EMU3000, South Link trees, Countryside hill, map-style gestures, replay restyle) adds eight (553 -> 561).
// 11/03: delay trend map adds one (561 -> 562).
// 11/04: garage scene polish adds one (562 -> 563).
// 11/04: removing the fast playback zoom cap adds one (563 -> 564).
// 11/04: Korean interface and the garage swap button add two (564 -> 566).
// 11/04: Pass recording bonus adds one (566 -> 567).
// 11/04: Q-style 3D trains add one (567 -> 568).
// 11/05: delay replay adds one (568 -> 569).
// 11/05: Korean static pages add one (569 -> 570).
// 11/05: Panel drag and overlap fixes add one (570 -> 571).
// 11/05: delay replay pin placement adds one (571 -> 572).
// 11/05: Korean metro maps add one (572 -> 573).
// 11/05: wallet account notice adds one (573 -> 574).
// 11/05: 1.8.0 web batch (delay outline, local train type, fictional trains switch, 11 station garages) adds four (574 -> 578).
// 11/05: Jianshanpu Road level crossing adds one (578 -> 579).
// 11/05: garage background music adds one (579 -> 580).
// 11/05: metro page dates adds one (580 -> 581).
// 11/06: custom train fleet and roundhouse depot adds one (581 -> 582).
// 11/06: EMU3000 model and Q-style side view add two (582 -> 584).
// 11/06: steam, coach add 2 (584 -> 586).
// 11/06: fleet add 1 (586 -> 587).
// 11/06: fit, short add 2 (587 -> 589).
// 11/06: garage scene music add 1 (589 -> 590).
// 11/09: v1109c desktop overlap + metro core hold; 54e3499b7 actually renders 593 (the constant there still said 592).
// 11/09: v1109d garage new cars, garage intros, garage scene fixes add 3 (593 -> 596).
// 11/10: v1110a TRA single-track meet-in-station adds 1 (596 -> 597).
// 11/13: v1113a TRA station-to-station GPS run curves add 1 (597 -> 598).
// 11/13: v1113b Airport MRT car crowding adds 1 (598 -> 599).
// 11/14: v1114b Q trains no longer slide aside when stopped adds 1 (599 -> 600).
// 11/18: v1118c desktop Landscape map goes formal adds 1 (602 -> 603).
// 11/18: v1118d desktop home opening turned on adds 1 (603 -> 604).
// 11/24: v1124c landscape m83b (f58b8370b, constant not bumped there) and v1124d TRA extra trains switching tracks add 2 (608 -> 610).
// 11/24: v1124f landscape temples in fog and school fields no longer flickering adds 1 (611 -> 612).
// 11/27: v1127b adds 4 entries (TRA GPS run curves 95 -> 185, web bounty board back, trip share entry, mobile web new landscape).
// The old expectation (612) had gone stale: this gate is not in ship-web, and the page already listed 630 before v1127b.
// 637 matches check-copy (verify_changelog_copy, which ship-web runs).
// 12/02: v1202a adds 3 entries (DR3100 drawn with 9 cars, landscape underground trains behind buildings, mobile landscape follow lite).
// 12/08: v1208a adds 5 entries (home opening re-shot, rain layers, Ximending and pedestrian streets, story narration voice, terrain range requests).
// 12/08: v1208c adds 1 entry (landscape houses: floor counts from height data, roof colors from satellite imagery).
// 12/09：新地景近景記憶體用量。
// 12/09：開場時只載入起點地景。
// 12/10：桌面開場的影片與台北車站新地景。
// 12/10：v1210c 加 6 條（軌島的一天、印章簿台鐵支線五章與新春老街、新地景樹遮擋、小故事念不完就跳過、站名牌置中、404 頁）。
// 12/10：v1210f 加 1 條（台鐵區間車惰行，tracoast1210）。
// 12/10：v1210g 加 2 條（聖誕換裝 xmasoutfit1210、聖誕老人雪橇 xmassleigh1210）。
// 12/10：v1210g 同一發再加 1 條（/day/ v5 找你的那班車，dayride1210）。
// 12/10：v1210h 加 1 條（台鐵區間車誤點補秒，tradelaycal1210）。
// 12/10：v1210h 同一發再加 1 條（乘客回報誤點車位置，tracrowd1210）。
// 12/10：再加 1 條（聖誕老人雪橇開關，xmassleighswitch1210）。
// 12/12：v1212a 雪橇開關那條改上線日；再加 2 條（/day/ v6 速度滑桿 dayspeed1210、隱私權政策 legal1212）。
// 12/12：v1212b 再加 2 條（/day/ v7 照速度抽樣 daysample1212、雪橇休息縮短 xmassleighrest1212）。
// 12/12：雪橇讓車 xmassleighfly1212 再加 1 條。
// 12/12：台鐵不停靠站校正（trapassclock1212）。
// 12/12：v1212b 鐵道攝影點與新地景光影、標示。
// 12/12：v1212c～e 加入看一趟、多良海岸、山林與遠景。
// 12/12：v1212d 併 Codex 地景五條（上兩行）與 main 的四條，690＋5。
// 12/14：v1214a 機捷中途站看板 tymcdepart1214、高鐵跑段曲線 thsrcurve1214、延伸收聽 podcast1214 再加 3 條。
// 12/14：v1214b /day/ v9 每家一首曲子 daysong1214 再加 1 條。
// 12/15：v1215a 誤點車點數 ×2＋誤點救援章 laterescue1215 再加 1 條。
// 12/16：v1216a 新地景三處畫面修正 xmasview1216 再加 1 條。
// 12/16：v1216b 隱私權政策補搭乘紀錄 rides1216 再加 1 條。
// 12/16：v1216c 月台等車先開錄 crowdwait1216 再加 1 條。
// 12/17：v1217a 隱私權政策補搭乘紀錄列出校正懸賞 ridesbounty1217 再加 1 條。
// 12/17：v1217b 汐科停車點 xike1217、自製林鐵支線 afrbranch1217 再加 2 條。
// 12/17：v1217c 地景隧道口與浮洲車廂 portal1217 再加 1 條。
// 12/17：v1217d 立體地圖對向會車車身互穿 overlap1217 再加 1 條。
// 12/18：v1218a 臺北馬拉松北捷提前發車 marathon1218、林鐵元旦新表 afrnewyear1218 再加 2 條。
// 12/18：v1218b 接續班次照當天班表、高鐵看板副標 xferday1218 再加 1 條。
// 12/18：v1218c 車站看板台語站名 taigi1218 再加 1 條。
// 12/19：v1219a 北捷跨年備案班表 trtcnewyear1219、台鐵元旦連假班表 tranewyear1219 再加 2 條。
// 12/19：v1219b 立體地圖短隧道軌道高度 tunnelheight1219 再加 1 條。
// 台北捷運列車視角 trtcview 再加 1 條。
// 12/20：v1220c 玉里待避股道 yulisiding1220 再加 1 條。
// 12/20：全島列車視角 ride1220 與乘車修正 ridefix1220 再加 2 條。
// 12/20：列車視角乘客動作 ridepose1220 再加 1 條。
// 12/20：中和新蘆線車牌終點 orangedest1220 再加 1 條。
// 12/20：列車行程和推薦路段 rideguide1220 再加 1 條。
// 12/21：各線車牌終點首字 mapdest1221 再加 1 條。
// 12/21：明圖、暗圖與衛星圖的站名與配色 mapart1220 再加 1 條。
// 12/21：跨年夜行程銜接 rideovernight1221 再加 1 條。
// 12/21：三座機場站名 airport1221 再加 1 條。
// 12/21：兩個配樂歌單與日中同步歌詞 musicdec1221 再加 1 條。
// 12/21：松山機場站名 songshan1221 與列車放空歌名 ridemusic1221 再加 2 條。
// 12/21：列車視角光照、隧道與右鍵操作 rideview1221 再加 1 條。
// 12/21：地圖播放器與列車站房各加 1 條。
// 12/21：聖誕老人視角加 1 條。
// 12/21：台鐵待避、分股與渡線，共 6 則。
// 12/21：台鐵輪軌聲加 1 條。
// 12/21：列車音量與轉頭方式。
// 12/21：播放器標題和歌名字級。
// 12/21：台鐵站場進路、中途開頁和行車回報共 4 條。
// 12/21：台鐵車站與即時校正再加 2 條。
// 12/21：樹林與新竹分股再加 1 條。
// 12/21：台鐵首開及更多選單。
// 12/21：多站進路。
// 12/21：瑞芳轉線和首開時的通過、待避。
// 12/21：桌機音樂按鈕固定位置。
// 12/21：跨站補報與桌機特大字。
// 12/21：新竹始發選股。
// 12/21：台鐵近期回報與進站車距 trasouth1221。
// 12/22：列車視角畫質分級 ridequality1222。
// 12/22：車內、月台與乘客 rideinside1222、隱私權政策 AR 相機 privacyar1222。
// 12/22：補記併進來時沒有跟著加的 4 條：rideship1222、ridemeet1222、rideglass1222、tratracks1222（762→766，靜態檢查同樣數到 766）。
// 12/23：台鐵列車視角的車聲與車尾 ridesound1223。
// 12/23：iPhone 靜音時的車聲 ridesilent1223。
// 12/23：電腦首頁開場重錄十二段 openride1223。
// 12/23：地景地圖與列車視角的建築外觀 twfacade1223。
// 12/23：下雨加地面確認 groundrain1221、聖誕花圈避開軌道 xmaswreath1223。
// 12/23：列車視角的乘客站位 ridecrowd1223。
// 12/23：地景地圖近景與手機流暢度 landnear1223。
// 12/23：聖誕老人視角的鈴聲與飄雪 ridesanta1223、山海號與平原號的列車視角 rideloop1223。
// 12/23：手機跑不動列車視角時直接改用輕量畫質 ridelight1223。
// 12/23：通知送得更快、台鐵事故每分鐘看官網 pushspeed1223。
// 12/23：列車視角的台鐵號誌機與北捷鎖定燈 ridesignal1223。
// 12/23：台鐵站內讓車先核對對象 trayield1223。
// 12/23：台鐵聖誕、元旦追加班次 xmastrains1223。
// 12/23：台鐵列車視角上車時旁邊的車就定位 ridenear1223。
// 12/23：聖誕老人視角飛越列車 sleighover1223。
// 12/23：阿里山一帶的樹照官方林相種 alishantree1223。
// 12/23：列車視角車廂裡的路線圖 ridelinemap1223。
// 12/23：地下浮出地面的軌道缺口 portalgap1223。
// 12/23：開場第一下按鍵先放音樂 openmusic1223。
// 12/23：新自強車外視角 rideoutside1223、台鐵車內照車款 ridecabin1223、乘客睡覺與便當 ridemeal1223。
// 12/23：地景地圖的樹換樣子時慢慢長出來 treegrow1223。
// 12/23：列車視角的放空 ridezen1223。
// 12/23：列車視角起霧時遠山與樹不再一片白 ridefog1223。
// 12/23：地景地圖重疊外牆的窗戶閃爍 wallflicker1223。
// 12/23：電腦首頁開場影片重錄成十四段 openfilms1223。
// 12/23：聖誕老人視角的車外、不再抖動、終點續飄雪 sleighoutside1223。
// 12/23：台鐵補上漏畫的渡線與側線、四段改到新軌道位置 tratracks1223。
// 12/24：沿線小故事 stories1224、自錄車聲 trasound1224、離站播下一站 ridenextstop1224、單線會車 ridemeet1224。
// 12/24：立體列車編號 traintag1223、捷運轉乘站圓環與列車亮帶 metroring1223。
// 12/24：列車視角隧道上方草皮帶與山洞樹木突然變密 ridetrees1223。
// 12/24：縱貫線北段與南迴線拉遠變細 landlines1224。
// 12/24：列車視角的道路與高架橋 rideroads1224。
// 12/24：台鐵軌道照空照圖重描 traaerial1224。
// 12/24：列車視角上方與小地圖的英日韓 ridelabels1224。
// 12/24：列車視角橫拿時避開動態島 rideisland1224。
// 12/24：列車視角的左窗、右窗 ridewindow1224。
// 12/24：列車視角的陽光 ridesun1224。
// 12/24：沿線老站房 rideheritage1224。
// 12/24：到月台坐坐 rideplatform1224。
// 12/24：列車視角換場景不再閃一格 rideflash1224。
// 12/24：車外視角擴到全部車款 rideoutsideall1224。
// 12/24：開列車 drive1224。
// 12/24：沿線街景第一輪 ridestreet1224。
// 12/24：高鐵當天加開補班 thsrextra1224。
// 12/24：軌道淡化也畫轉乘環 ringfaded1224。
// 12/24：列車視角斷在半空的橋接好 ridebridges1224。
// 12/24：山海號、平原號進出臺北 rideloopplatform1224。
// 12/24：車站標記整理 metroonsite1224。
// 12/24：捷運與輕軌停在月台中間 metrostops1224。
// 12/24：旅程護照的「巡軌島民」稱號 patrol1224。
// 12/25：車外視角補三款、林鐵與雪橇進場先對時 rideoutsidemore1224。
// 12/25：路線完乘寫出還差哪一段 linemissing1224。
// 12/25：海風號改認冬季車次、兩款觀光列車重新配色 haifeng1224。
// 12/24：新北大橋搬到正確位置（圖磚已先上線）xinbeibridge1224。
// 12/25：列車視角的海風號與山嵐號 ridehaifeng1224。
// 12/25：iPhone 進列車視角整頁重新載入 rideiphone1224。
// 12/25：地景地圖 27 座地標（圖磚已先上線）landmarkfix1225。
// 12/25：列車視角的捷運與輕軌停車點 ridestops1225。
// 12/25：地景地圖臺中重蓋 landtaichung1224。
// 12/25：列車視角沿線街景第四輪 ridestreet1225。
// 12/25：App 行程不再被北捷 10/24 颱風舊公告標成可能受影響 railstatusstale1225。
// 12/25：車聲換成真車錄音 trainsounds1225。
// 12/25：機捷跨年 41 小時 tymcnewyear1225。
// 12/25：環狀線中和—中原上下兩層 ylinelevels1225。
// 12/25：機捷 12/31 起深夜改點 tymclate1231。
// 12/25：車號後面寫完整終點、觀光列車長停的說法 tagdest1225。
// 12/25：捷運與輕軌座椅旁的扶手 metrorail1225。
// 12/25：列車視角到站前改念「○○站，快到了」 ridesoon1225。
// 12/25：高鐵接續班次與懸賞選車改用當天班表 thsrday1225。
// 12/25：隱私權政策更正 privacy1225、校正懸賞謝禮 thanks1225。
// 12/25：捷運與輕軌車站對到同一處 metrostops1225、地景環狀線上下兩層 circularstack1225。
// 12/25：收藏車庫的光影與材質 garagelight1225。
// 12/26：列車視角離站後乘客不再變黑影 ridedarkfolk1226。
// 12/26：台鐵列車不再互穿 tranocross1225、軌道第三輪 tratracks1225、環島列車讓車 loopyield1225。
// 12/26：開列車 drive1224、真車聲音 trainsounds1225。
// 12/26：平鎮站的台鐵列車進得去列車視角 ridepingzhen1226。
// 12/26：月台視角的北捷 71 站 platformreal1225、文湖線 24 站到齊 platformbr1225。
// 12/26：132 次出軌後不再畫成照常行駛 tra132stop1226。
// 12/26：列車視角月台旅客不再浮空 ridefloat1226。
// 12/26：列車視角第一次換場景不再停住 ridefirstswap1226。
// 12/26：幫忙定位的車頁面 crowdpage1226、下車忘了停錄不再卡住車 crowdgone1226。
// 12/26：ridewalls1226。
// 12/26：drivewords1226。
// 12/26：drivetake1226。
// 12/26：drivecitadis1226。
// 12/26：outsidecab1226。
// 12/26：wenhusound1226。
// 12/26：停站等待不判下車 crowdwait1226。
// 12/27：月台視角的環狀線 14 站與捷運台北車站 platformring1226。
// 12/27：月台視角的紅線圓山～淡水、新北投 16 站 platformred1226。
// 12/27：大里站月台坐下不被柱子擋住 platformdali1226。
// 12/27：從幫忙定位的車頁面打開誤點車停在現在 crowdlink1227。
// 12/27：清晨 3117、3122 停駛，3118 改從嘉義開車 trastop1227。
// 12/27：台鐵列車視角過彎、窗邊換景、軌枕與架線 ridecab1227。
// 12/27：全台列車視角軌道、月台和車窗修正 ridenetwork1227。
// 12/27：車庫藍皮車頭與客車改名 garageblue1227。
// 12/27：誤點回報新規則 crowdstay1227。
// 12/27：roadpeople1226、drivefull1226。
// 12/27：drivetips1227、drivecross1227、drivewide1227、drivetunnel1227。
// 12/27：開列車的挑戰難度 driveduty1227、實車的提醒 drivereal1227。
// 12/27：高鐵台中站岔道與護牆 thsrtaichung1227。
// 12/27：第一次打開列車視角時停頓縮短 ridefirstopen1226。
// 12/27：trahold1227、platformseat1227、platformdoor1227。
// 12/27：ridebeds1227。
// 12/27：salonroof1227。
// 12/27：drivemeet1227。
// 12/27：ridememory1227。
// 12/27：tracancelauto1227、tunnelsun1227、tracancellive1227。
// 12/27：driveturn1227、drivelever1227、drivescore1227、driveonward1227、drivehalt1227、drivepass1227。
// 12/27：彰化台語讀音與台語報站重錄 taigifix1227。
// 12/27：車站壓軌 stationtrack1227、離開列車視角不爆音 ridepop1227。
// 12/27：列車視角與開列車變順 rideperf1227。
// 12/27：開列車橫拿暫停選單 drivemenu1227。
// 12/27：臺南地下線與地面線 tainanride1227。
// 12/27：台南重播兩頁重新建模 tainancity1227。
// 12/28：高鐵鄰車 thsrpass1227。
// 12/28：台語站名彰化改念 taigifix1227。
// 12/28：台鐵誤點車留在站上的門檻 trahold3x1228。
// 12/28：開列車邊緣滑動 driveedge1227、最省畫質也重播 drivereplay1227。
// 12/28：列車視角與開列車的河流 ridewater1227。
// 12/28：開列車聖誕老人雪橇改版 drivesleigh1228。
// 12/28：台鐵官方半途停止更新的車不再擋路 tralost1228。
// 12/28：月台直接上下車 platformboard1227、月台人潮照時段 platformflow1227。
// 12/28：開列車自由模式 drivefree1228、排行榜 driverank1228。
// 12/27：tracancelauto1227、tunnelsun1227。
// 12/28：高鐵臺鐵 platformrail1227、捷運補齊 platformfill1227、月台走路禮讓 crowdflow1227。
// 12/28：地景地圖河口與高鐵大漢溪岸邊 riverbank1228。
// 12/28：開列車路邊行人偶爾不出現 drivefolk1228。
// 12/28：北捷、機捷、高捷、台鐵等日語報站重錄 mrtjavoice1228。
// 12/28：北捷車上的下車鈕、新城與左營的看板 platformoff1228。
// 12/28：基隆開出的台鐵車不在七堵空等 trakeelung1228。
// 12/28：沿線設備照實景重做 wayside1228。
// 12/28：開列車與列車視角的停頓與記憶體 rideperf1228。
// 12/28 併 platformoff1228
// 12/28：台鐵再補 192 站 platformtra1228。
// v1228e 併入主線的北捷日語報站
// 12/28：開列車暫停再繼續後鳴笛變慢 driveresume1228。
// 12/28：開列車音樂音量 drivemusic1228。
// 12/28：機務段十二股、塗裝與自己開 depot121227、28 款車的車外 driveout1228。
// 12/28：列車外觀照實車重做、自由模式的 N700ST trainlook1228、n700st1228。
// 12/28：挑戰的成績分享圖 driveshare1228。
// 12/28：月台上車停頓縮短、起站車先開門 platformboard1228。
// 12/28 併 depot121227、driveout1228
// 12/28：台鐵收掉的車不再冒出來 traghost1228。
// 12/28：旅客回報求助指示 incidenthelp1228。
// 12/28：隱私權頁三處對上 App 回報 privacyreport1228。
// v1228f 併入主線的北捷日語報站
// 列車外觀＋扇形車庫合併版併入候選
// 第二輪效能併入候選
// 12/28：開列車的音樂音量好調、鳴笛不再壓低音樂 drivemusic1228。
// 12/28：支線小站照實景、捷運號誌 branchst1228。
// 12/28：開列車暫停再繼續後鳴笛不再慢半拍 driveresume1228。
// 12/28：車外視角的電車線 outsidewire1228。
// 12/28：開車鈕補齊 drivebtn1228、雪橇卡住 sleighfreeze1228。
// 12/28：排行榜的名字自己挑 rankname1228。
// 12/28：台鐵主線小站照實景 mainstations1228。
// 12/28：手機上下台鐵的等待變短 trawait1228。
// 12-28 台鐵其餘 192 站月台
// 12/28：黑橘機車與客車改用車種名稱 blackorange1228。
// 12-28 車外視角的電車線
// 12/28：旁邊的車與進站的車換新車身 nearlook1228。
// 12/29：開列車本週挑戰一週三題 driveweek1229、到站就結算 drivefinish1229。
// 12/28：開列車的評等十二等與評語 drivesay1228。
// 12/29：停錯股道的九站 ninetracks1229。
// 12/29：全台大樓照各地照片重畫 towers1229。
// v1229a 併入 v1228h（主線 driveflicker1228）
// 12/29：自己設計列車 traindesign1229、台灣貨車 freight1229。
// v1229a 併入 traindesign1229、freight1229
// 12/29：側線停放的車與貨列 parked1229。
// 12/28：最愛的搜尋車站、台南重播手機按鈕、營運整理過期事項 smallfix1228。
// 12/28：各頁面照設計規範改版 design1228。
// 12/29：高雄輕軌凱旋武昌站換成照實際樣子做的車站 c35station1229。
// 12/29：機捷、淡海、中捷即時列車修正 metrofix1229；文湖線車距 brgap1229（跟 Core 一起上線）。
// 12/29：高捷七站月台平面轉正、長椅離開樓梯口 krtcplat1229。
// 12/29：蒸汽機車冒煙 steamsmoke1229。
// 12/29：回報事故選得到離得遠的跟車列車 incidentfollow1229。
// 12/29：車上有狀況開過分岔站還送得出去 incidentline1229。
// 12/29：任務到終點就出成績、直式成績圖 drivecard1229。
// 12/29：成績頁站名的括號不斷開 parenname1229、開列車中斷後接著開 driveresume1229。
// 12/29：開列車號誌放大燈牌 drivesignal1229、按住踏板時另一隻手可以操作 drivetwohands1229。
// 12/29：最愛星號只標收藏的那一站 favstar1229。
// 12/29：開列車停在無電區 deadzone1229。
// 12/29：林鐵沿線的地面接回山坡 afrhills1229。
// 12/29：林鐵漏掉標誌的平交道補上路面 afrgates1229。
// 12/29：月台寫明車停在另一座、可以走過去 platcross1229。
// 12/29：月台、列車視角的分享網址 sharehere1229。
// 12/29：捷運即時列車修正 metrofix1229、文湖線車距 brgap1229。
// 12/29：回報狀況選得到離得遠的跟車列車 incidentfollow1229。
// 12/29：自己設計車體的列車，跟車卡寫自己的車種 ownkind1229。
// 12/28：手機載入列車視角與電腦跟車停頓 ridewait1228。
// 12/29：手機上下車同一頁 samepage1229、車內走動選位子 cabinwalk1229、手機第一次就選好畫質 phonepick1229。
// 12/29：開列車關門跟聲音一起關好 doorsync1229。
// 12/29：開列車的施工慢行 driveworks1229。
// 12/29：上車對位多等一下 boardwait1229。
// 12/29：開列車的選單直接挑自製列車、自己挑駕駛室 ownmenu1229、owncab1229。
// 12/29：開列車選車頁列出手上全部的車 newcar1229。
// 12/29：按鈕樣式統一、開完回地圖 samelook1229。
// 12/29：回報入口改名「車上或車站有狀況」incidentname1229。
// 12/29：水邊的馬路、樹與房子不再泡在水裡 roadwater1229。
// 12/29：通行證到期後留下什麼 passend1229。
// 12/29：分享連結的提示不被說明卡蓋住 sharetip1229。
// 12/29：開列車多了「追回誤點」 catchup1229。
// 12/29：開列車的速限可以關掉 nolimit1229。
// 12/29：車廂裡的到站顯示器照實車重畫 traindisplay1229。
// 12/29：列車視角的中捷北段兩向各走一軌 ridebeitun1229。
// 12/29：開列車快轉的範圍放寬 fastmore1229。
// 12/29：枋野是號誌站，看板寫明不開放上下車 fangye1229。
// 12/29：懸在半空的水面與海邊魚塭的深坑 waterlevel1229。
// 12/29：側式捷運站補上對面那座月台 facingplatform1229。
// 12/29：放空換車留住風景、離開回到原樣 zencalm1229；駕駛台小螢幕過站繼續更新 cabscreen1229。
// 12/30：追回誤點對答案、跟在前車後面的目標 catchupreal1229。
// 12/29：開列車的小地圖畫出附近每條線的列車 drivelivemap1229。
// 12/29：停站後駕駛室不再朝後看 cabforward1229。
// 12/29：看板與跟車卡標出前方的旅客回報 incidentahead1229。
// 12/29：路程條、交班下車、月台旅客 tripstrip1229 driverelief1229 crowdflow1229。
// 12/30：新北捷運跨年通宵 ntmcnewyear1230；放空一頁四種看法 zenmenu1230；搜尋推估車型 emusearch1230。
// 12/29：地圖上換成自己的車 recast1229。
// 12/29：月台視角換造型 wardrobe1229。
// 12/29：手機載入列車視角與電腦跟車停頓 ridewait1228。
// 12/29：捷運、輕軌離站後畫面比較不會停住 departsmooth1229。
// 12/30：中文用語改成台灣的說法 twwords1230。
// 12/30：平交道旁的人不再站到遠山上 crossfloat1230。
// 12/30：列車視角和開列車的停靠股道、月台、開門方向 railplatform1230。
// 12/30：兩種模式的渡線、借車停靠與高鐵會車 railjunction1230。
// 12/30：台鐵漏掉標誌的平交道補上路面 tragates1230。
// 12/30：小溪裡不再長樹 brooktrees1230。
// 12/30：北投站外兩條渡線 beitou1230。
// 12/30：開列車試玩檢討前五項 driveplaytest1230。
// 12/30：陡坡房子、平交道旁機車、樹冠與過高的大樓 slopehouses1230。
// 12/30：牡丹到三貂嶺的高爾夫練習場改成草地 golfturf1230。
// 12/30：EMU500 實車錄音與客語報站 trainaudio1230。
// 12/30：開列車開完之後的去處 driveafter1230。
// 12/30：七堵調車場、轉車盤與站場股道 yard1230；12/31：台糖五分車 sugarmap1230。
// 12/31：網友回報七項 feedback1231；對向車、成功站、高鐵月台鈴 meetside1231。
// 12/31：開列車倒過停車點的提示 drivehint1231。
// 12/31：機廠與站外場線 yards1231、中和新蘆線假日末班 oline1231。
// 12/31：溪湖線的列車視角與開列車 sugarride1231。
// 12/31：開真實班次可以選起站 drivestart1231。
// 12/31：月台轉乘與下車 platform1231、文湖線車高與林鐵停車 platformfix1231。
// 12/31：輕軌終點前不再停住消失、紅樹林折返不橫跳 lrtend1231。
// 12/31：月台上看到的車窗旅客跟車廂裡同一批 windowriders1231。
// 12/31：橋頭線的列車視角與開列車 sugarqiaotou1231。
// 12/31：烏樹林線與新營線的列車視角與開列車 sugarxinying1231。
// 12/31：共用月台的支線車停進站 platformshare1231。
// 12/31：捷運地下段照實景重做 metrotunnel1231。
// 12/31：跨年夜班次照官方補齊 newyearfix1231、元旦日出列車與午夜換日 midnightroll1231。
// 1/1：頁面開著跨過午夜不再停住 rollsmooth0101。
// 12/31：輕軌官方暫時沒列的車不收、終點月台等下一班 lrtwait1231。
// 12/31：自製列車在情境裡開的里程 drivekm1231。
// 12/31：開列車各車種照平常的停法停站、停站自己選 drivestops1231。
// 12/31：機車頭掛的客車與遊戲手把 drivecoach1231、平交道柵欄 crossingbar1231。
// 12/31：地圖上的車廂擁擠度、北捷車站平常人潮 crowdmap1231。
// 12/31：車上旅客變多、手腕與手機拿法修正 ridecrowd1231。
// 1/1：平溪線可以下載 lineoffline0101。
// 1/1：台北車站板南線月台地上的黑影、月台模型出處 platformfloor0101。
// 1/1：跨過午夜換班次時畫面不再停住 rollsmooth0101。
// 1/1：輕軌整列的旅客車內車外對齊 lrtriders1231。
// 1/1：蒜頭線的列車視角與開列車 sugarsuantou0101。
// 1/1：虎尾運蔗線的列車視角與開列車 sugarhuwei0101。
// 1/1：開列車在 iPhone 上變順、開到一半整頁停住 driveiphone0101。
// 1/2：出洞口停住（淡水信義線、機捷） metroportal0102。
// 1/2：開列車四種紀錄跟著帳號走 drivesync0102。
// 1/2：看板及月台轉乘、推估車型、下載平溪線與虎尾線編組 boardroute0101、trainmodels0101、drivefix0101。
// 1/2：高雄地下段引道、CR381A 車身 khhramp0102、cr381a0102。
// 1/2：汐止往北停 2A xizhi2a0102。
// 1/2：台鐵後站與天橋、往北停 2A、對向車間隔、平交道等 10 則（stationback0102～metroboard0102）。
// 1/2：西部幹線速限、出發號誌與無電區 2 則（signs0102～usualred0102）。
// 1/2：車外看得到開關門、車頭燈三段、雨刷 1 則（doors0102）。
// 1/2：車廂環境音 1 則（ambience0102）。
const expectedHistoryCount = 1114;

try {
  for (const [engineName, engine] of Object.entries({ chromium, webkit })) {
    const browser = await engine.launch({ headless: true });
    try {
      for (const width of widths) {
        const context = await browser.newContext({ viewport: { width, height: 900 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
        await context.addInitScript(() => {
          localStorage.setItem('trainmap-howto-seen', '1');
          localStorage.setItem('trainmap-appearance', 'light');
        });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        await page.goto(base, { waitUntil: 'domcontentloaded' });
        await page.locator('#tabMore').tap();
        const update = page.locator('#msAbout details.foot-box').filter({ hasText: '更新紀錄' }).first();
        const summary = update.locator(':scope > summary');
        await summary.scrollIntoViewIfNeeded();
        const hit = await summary.evaluate(element => {
          const box = element.getBoundingClientRect();
          const center = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return center === element || element.contains(center);
        });
        if (!hit) failures.push(`${engineName} ${width}px 更新紀錄摘要被遮住`);
        await summary.tap();
        if (!(await update.getAttribute('open')) && !(await update.evaluate(element => element.open))) failures.push(`${engineName} ${width}px 更新紀錄觸控未展開`);
        const recentCount = await update.locator('.foot-recent > li:not(.grp)').count();
        if (recentCount !== 8) failures.push(`${engineName} ${width}px 最近更新為 ${recentCount} 條`);
        const history = update.locator('.foot-more');
        await history.locator(':scope > summary').tap();
        const historyCount = await history.locator('.foot-list > li:not(.grp)').count();
        if (historyCount !== expectedHistoryCount) failures.push(`${engineName} ${width}px 完整歷史為 ${historyCount} 條`);
        const sources = page.locator('details.foot-box').nth(1);
        await sources.locator(':scope > summary').tap();
        const tdxMark = sources.locator('img[src="assets/tdx-logo.svg"]');
        await tdxMark.scrollIntoViewIfNeeded();
        const tdxResult = await tdxMark.evaluate(element => {
          const box = element.getBoundingClientRect();
          const center = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return { loaded: element.complete && element.naturalWidth > 0, hittable: center === element || element.parentElement?.contains(center) };
        });
        if (!tdxResult.loaded || !tdxResult.hittable) failures.push(`${engineName} ${width}px TDX 標章載入=${tdxResult.loaded}／可點=${tdxResult.hittable}`);
        const metrics = await page.evaluate(() => ({
          pageOverflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          boxOverflow: [...document.querySelectorAll('#msAbout details.foot-box')].reduce((max, element) => Math.max(max, element.scrollWidth - element.clientWidth), 0),
        }));
        if (metrics.pageOverflow > 1 || metrics.boxOverflow > 1) failures.push(`${engineName} ${width}px 水平溢出：頁面 ${metrics.pageOverflow}px／盒子 ${metrics.boxOverflow}px`);
        if (errors.length) failures.push(`${engineName} ${width}px pageerror：${errors.join('；')}`);
        await context.close();
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  await new Promise(resolve => server.close(resolve));
}

if (failures.length) {
  console.error(`更新紀錄瀏覽器驗收失敗（${failures.length} 項）`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`更新紀錄瀏覽器驗收通過：Chromium + WebKit；${widths.join('/')}px 觸控寬度；最近 8 條、完整歷史 ${expectedHistoryCount} 條`);
