(() => {
  'use strict';
  const messages = window.RAIL_I18N_MESSAGES;
  if (!messages || !messages.en || !messages.ja) return;

  Object.assign(messages.en, {
    "進行中": "Ongoing",
    "{date} 起": "From {date}",
    "沿線": "Along the line",
    "地圖上的立體列車改成放大的 Q 版三節，遠看也看得清楚；可在「觀看」→「列車」→「列車大小」切回": "3D trains on the map are now enlarged three-car Q-style models, easy to see from afar; switch back under View → Train → Train size",
    "車庫畫面多了「換列車」鈕，全畫面和場景頁也能直接換車": "The garage has a new Change car button, also in fullscreen and on scene pages",
    "「觀看」→「列車」新增誤點外框：台鐵車牌與圓點外加一圈，顏色照現在誤點幾分鐘由綠轉紅，車種色保留": "New Delay outline in View → Trains: TRA train plates and dots get a ring that shifts from green to red with the current delay, keeping the train type color",
    "平交道補上鶯歌到鳳鳴之間的尖山埔路，全台共 347 處（謝謝網友回報）": "Added the Jianshanpu Road level crossing between Yingge and Fengming, bringing the total to 347 (thanks for the report)",
    "通行證的自製列車擴成 6 列，住進新的 3D 扇形車庫「軌島機務段」：每列有成就、頭牌和車牌框，還能親手發車；登入同帳號，車隊跨裝置同步（目前網站版）": "Pass Custom trains now go up to 6 and live in a new 3D roundhouse, the Rail Island Depot: each train has achievements, headboards and plate frames, and you can send it by hand. Sign in to the same account to sync your fleet across devices (website only for now)",
    "捷運路線圖頁拿掉已結束的設計展疏運附註，頁面日期和時刻表抓取日也改成實際資料日期": "Metro map pages no longer show the Design Expo service note now that it has ended, and page and timetable dates follow the actual data",
    "進車庫會隨機放背景音樂，離開就收掉；頂列和場景頁多了音樂鈕，關過音樂就不自動放": "The garage now plays random background music and stops when you leave; turn it off with the music button in the top bar or on scene pages and it stays off",
    "區間車列車卡新增車型推估：依鐵道維基館運用表標出 EMU500／600／700／800／900，實際以當日調度為準": "Local train cards now show an estimated train type (EMU500/600/700/800/900) based on the Taiwan Railway Wiki roster; actual assignments may differ",
    "「觀看」→「列車」新增「顯示虛構專列」開關，關掉後地圖、看板和查詢只留真實列車": "New Show fictional trains switch in View → Trains: turn it off to keep only real trains on the map, boards and search",
    "車庫新增 11 座台鐵特色車站場景：新竹、台南、台中舊站、嘉義、保安、集集、冬山、高雄、大山、勝興、台北地下月台": "The garage adds 11 TRA station scenes: Hsinchu, Tainan, old Taichung, Chiayi, Bao'an, Jiji, Dongshan, Kaohsiung, Dashan, Shengxing and Taipei underground platforms",
    "EMU3000 新自強號的 3D 車模重新製作，外型更接近實車": "Rebuilt the EMU3000 3D model to look closer to the real train",
    "Q 版列車從側面看時，並行的列車不再互相穿過": "Q-style trains running side by side no longer pass through each other when viewed from the side",
    "捷運：北捷列車在資料更新的瞬間不再往回跳一小段，落後時會在原地稍等再接著走": "Metro: Taipei MRT trains no longer jump back a little when the data refreshes; if a train falls behind, it waits in place and then carries on",
    "台中捷運綠線首班車改回 06:00：交通部 TDX 資料已改回原本時刻，11/8 提早到 05:30 的那版不再採用，末班不變": "Taichung MRT Green Line first trains are back to 06:00: MOTC TDX data has returned to the original times, so the 11/8 version with a 05:30 start is no longer used; last trains unchanged",
    "電腦版地圖的面板、卡片和右側觀看鈕不再互相疊住；存起來的地點星星改畫在面板下面，不會再蓋到對話框": "On desktop, map panels, cards and the View buttons on the right no longer overlap; saved-place stars now sit beneath panels instead of covering dialogs",
    "車庫新增 12 款車：EMU200、DR2800、S400、EMU400、0 系新幹線、總統花車等，各用 150 島民點數兌換": "12 new trains join the garage, including EMU200, DR2800, S400, EMU400, the Shinkansen Series 0 and the presidential saloon car; each is redeemed for 150 Islander Points",
    "車庫場景與車款加上介紹，車款詳情多了「車款檔案」，列車卡 5 個車種各補一則小知識": "Garage scenes and trains now come with introductions, train details add a Vehicle Profile, and train cards for 5 train types each get a new fun fact",
    "桃園機場捷運的車站看板與跟車卡多了車廂擁擠度：四節車廂各一格、顏色表示鬆緊，資料取自桃園捷運官網的列車動態；對不上是哪一列車時留白": "Taoyuan Airport MRT station boards and follow cards now show car crowding: one box for each of the four cars, colored by how full it is, from the live train status on Taoyuan Metro's official site; left blank when a train can't be matched",
    "台鐵列車在兩站之間的位置，改照校正懸賞錄到的實際行駛曲線來推（目前 95 條站間曲線），起步、進站的快慢更接近真車；還沒有實測的站間照舊用公式推算（謝謝幫忙錄程的島民）": "TRA train positions between two stations now follow real running curves recorded through calibration bounties (95 station-to-station curves so far), so speeding up and slowing down look closer to the real trains; sections without recordings still use the formula (thanks to the Islanders who recorded their rides)",
    "台鐵單線區段原本畫成在站間錯身的對向列車，改成先到的那班進站停車，等對向列車通過再開（例如 410 次在東竹等 417 次）；那一站沒有空股道時，退到前面有空股道的站等": "On single-track TRA sections, oncoming trains that used to be shown passing each other between stations now meet at a station: the first to arrive stops there until the other has passed (e.g. train 410 waits for 417 at Dongzhu); if that station has no free track, it waits at an earlier station that has one",
    "Q 版列車停在站裡時不再往旁邊滑開，一直貼著軌道線；疊在一起的兩列改由前後層次分開": "Q-style trains stopped at a station no longer slide sideways off the track line; trains that overlap are now separated by depth layers instead",
    "地圖上的立體列車預設改成「容易辨認」的正常大小；想看 Q 版可在「觀看」→「列車」→「列車大小」切換，之前選過的照舊": "3D trains on the map now default to the normal Readable size; to see Q-style trains, switch under View → Train → Train size. A size you picked before stays as it was",
    "App 的 AI 排行程：說了目的地就直接排，不再反問幾點出發；排完可以再補一句，例如「早上八點」": "AI trip planning in the app: name a destination and it plans right away instead of asking when you leave. You can then add a follow-up such as “8 a.m.”",
    "電腦首頁的開場畫面照最新的地景地圖重新錄過，每一段都更清楚；新增夕陽下列車開進嘉義高鐵站、雨中的宜蘭線兩段": "The home page opening on computers has been re-recorded on the latest landscape map, and every clip is sharper. Two new clips: a train pulling into THSR Chiayi Station at sunset, and the Yilan Line in the rain",
    "地景地圖上的列車和軌道改貼著地景本身的軌道高度：列車經過宜蘭線頂埔站不再拱起又落下，進出隧道也不會在洞口高出一截": "On the landscape map, trains and tracks now follow the landscape's own track heights: trains no longer rise and dip as they pass Dingpu Station on the Yilan Line, and no longer sit a step too high at tunnel portals",
    "「配樂情境」新增 Lo-fi、提琴、爵士、鋼琴 4 個曲風歌單、共 20 首，有通行證就能手動選，不會跟著列車自動切換": "“Soundtrack” adds four genre playlists — Lo-fi, Violin, Jazz and Piano — 20 tracks in all. Pass holders can pick them by hand; they don’t switch automatically with the train",
    "台鐵站間行駛曲線用到 11/26 的校正懸賞錄程重算，從 95 條增加到 185 條，更多路段的起步、進站快慢照真車來推（謝謝幫忙錄程的島民）": "TRA station-to-station running curves were recalculated with calibration-bounty recordings up to 11/26, growing from 95 to 185, so more sections now follow real trains when starting and pulling in (thanks to every Islander who recorded a trip)",
    "網站重新打開校正懸賞看板：看得到哪些路段還缺資料、自己的島民點數和校正貢獻；錄程照舊用軌島 App": "The bounty board is back on the website: see which sections still need data, plus your Islander Points and calibration contributions; recording trips still uses the Rail Island app",
    "跟車面板多了「行程分享」鈕：選好目的站就產生連結，朋友打開會跟著同一班車看你到哪了；發起分享要有軌島通行證": "The follow panel now has a Share trip button: pick your destination to get a link, and friends who open it follow the same train to see where you are; starting a share needs a Rail Island Pass",
    "手機網頁選「地景」也改開新的全台地景，不再標 Beta；跑不動或載入失敗時會自動退回舊的地景": "On phones, choosing Landscape on the website now opens the new island-wide landscape, no longer marked Beta; if it runs too slowly or fails to load, it falls back to the old landscape automatically",
    "隱私權政策與服務條款更新：補上營運推播、鎖定畫面卡片、島民點數與搭乘章；年票升級價寫明只限 11/3 前買過年票；資料來源補上新地景、3D 軌道、桃捷與天氣": "The Privacy Policy and Terms are updated to cover service alerts, Lock Screen cards, Islander Points and ride stamps; the upgrade price now says it is only for annual passes bought by 11/3; Data sources now list the new Landscape map, 3D tracks, Taoyuan Metro and weather.",
    "護照的「收集地圖」回到網站：全台路網轉灰，只有你搭過的區間會亮起來；搭過的區間來自軌島 App 的搭乘模式，有通行證並登入同一個帳號就會同步過來": "The Passport’s Collection map is back on the website: the whole network turns grey and only the sections you’ve ridden light up. Ridden sections come from riding mode in the Rail Island app and sync over when you have a Pass and sign in with the same account",
    "柴聯自強號（DR3100）改畫成 9 節，跟實際開的 3 組重聯一樣長；Q 版列車照舊三節": "The DR3100 diesel Tze-Chiang is now drawn with 9 cars, the length of the three coupled 3-car sets that actually run; Q-style trains stay at three cars",
    "新地景下，地下列車不再整列畫在大樓前面：露天的路口、空地照常看得到，開到大樓後面變成淡影": "On the new Landscape map, underground trains are no longer drawn in front of buildings: they show as usual at open junctions and empty lots, and fade to a faint shadow behind buildings",
    "手機網頁新地景跟車更順：跟車與放空時不畫地景陰影、地景解析度調低，停下來看照舊；比較慢的手機也留在新地景，真的跑不動才退回舊地景": "Following a train on the new Landscape map is smoother on phones: while following or in ambient mode, landscape shadows are skipped and the landscape resolution is lowered, and both return when you stop to look; slower phones now stay on the new landscape and fall back to the old one only when it really can't keep up",
    "電腦版新地景近處更細緻：近處的樹有樹幹，樹蔭不再一片黑；田、草地、果園、工地和陽台欄杆不再出現斜紋或網點，陡峭山壁不再拉成直紋": "On computers, the new Landscape map looks more natural up close: nearby trees have trunks and their shade is no longer solid black; fields, grass, orchards, building sites and balcony railings no longer show diagonal stripes or dot patterns, and steep cliffs are no longer stretched into vertical streaks",
    "新地景晚上樹冠不再一片死黑，建物夜色改成中性偏冷；河床和河道不再被畫成深色湖面；平交道看得到鋪板": "On the new Landscape map, tree canopies are no longer pitch black at night and buildings take on a neutral, slightly cool night tone; riverbeds and channels are no longer drawn as dark lakes; level crossings now show their crossing panels",
    "新地景沒有近景的地方（離島、國家公園、山區、近海）不再整片變回平面地圖或平塗淺藍；晚上那些地方的路線改成暖黃、跑道和碼頭調暗": "On the new Landscape map, places without close-up detail (outlying islands, national parks, mountains and coastal waters) no longer turn into the flat map or plain light blue; at night their roads turn warm yellow and runways and piers are dimmed",
    "新地景改用地景自己畫的鐵軌，不再另外疊舊的 3D 路線和道床；晚上站場不再亮成一條白帶，地下列車的透視線照常畫": "The new Landscape map now uses its own drawn tracks instead of overlaying the old 3D route lines and trackbed, so station yards no longer glow as a white band at night; see-through lines for underground trains are still drawn",
    "修正機場捷運台北車站的即時看板：時間改照官方發車時刻，不再比實際發車早約 10 分鐘": "Fixed the Airport MRT board at Taipei Main Station: times now follow the official departure schedule instead of showing about 10 minutes early",
    "地景可以選新版或舊版：在「觀看 → 地圖」選了地景，下面多一列「地景版本」，當場切換、不用重新整理，下次開也記得": "You can now pick the new or classic Landscape: with Landscape selected in View → Map, a new “Landscape version” row switches right away without reloading and remembers your choice",
    "電腦首頁的開場畫面照最新地景重拍成十二段：新增夕陽下的臺北與淡水河、總統府與中正紀念堂、紅樹林、高雄港、多良海岸、夜裡的西門町，雨景換成雨中的平溪線十分": "The home page opening on computers has been re-shot on the latest landscape and now has twelve clips. New: Taipei and the Tamsui River at sunset, the Presidential Office and Chiang Kai-shek Memorial Hall, Hongshulin, Kaohsiung Harbor, the Duoliang coast and Ximending at night; the rain clip is now the Pingxi Line at Shifen",
    "新地景跟車遇到下雨時，雨絲改成由近到遠三層，看起來是一整片雨，不再像貼在鏡頭前的幾條線；夜裡的雨絲會跟著天色變暗": "When you follow a train into rain on the new Landscape map, the rain is now drawn in three layers from near to far, so it reads as a sheet of rain rather than a few streaks stuck to the lens; at night the raindrops darken with the sky",
    "新地景的西門町更像了：六號出口是開放的廣場、招牌晚上會亮；全台的徒步街改成鋪面的顏色，晚上有路燈": "Ximending looks more like itself on the new Landscape map: Exit 6 is now an open plaza and the signs light up at night. Pedestrian streets across Taiwan are drawn in paving colors and have street lamps at night",
    "台鐵列車上有乘客正在用軌島 App 錄程時，地圖改用車上回報的位置畫這班車，車牌旁加一個綠點；跟車時會寫位置來自幾位乘客、幾秒前。回報超過 5 分鐘沒更新就回到官方誤點": "When someone on a TRA train is recording the trip in the Rail Island app, the map now draws that train at the position reported from on board, with a green dot on its plate; while following, you see how many riders it came from and how many seconds ago. With no update for 5 minutes, it goes back to the official delay",
    "台鐵列車通過不停靠的車站時，地圖會參考最新的過站通報微調列車位置，顯示的誤點分鐘數維持不變": "When a TRA train passes a station without stopping, the map uses the latest station report to fine-tune its position. The delay shown in minutes stays the same.",
    "台鐵區間車誤點時，地圖上的位置更接近真車：官方誤點以整分鐘回報、常比實際少約半分鐘，現在補上這段差距（用校正懸賞錄程比對過）": "Late-running TRA local trains now sit closer to their real position on the map: official delays come in whole minutes and usually run about half a minute short, so that gap is now added back (checked against calibration-bounty recordings)",
    "台鐵區間車在還沒有行駛曲線的站間，改成進站前先滑行一段再煞車，位置更接近校正懸賞錄程量到的實際行駛": "On TRA segments without a running curve yet, local trains now coast for a while before braking into the station, closer to where calibration-bounty recordings show them",
    "台鐵站間行駛曲線用到 12/9 的校正懸賞錄程重算，從 201 條增加到 229 條；每一條都要驗證比公式準才採用（謝謝幫忙錄程的島民）": "TRA station-to-station running curves were recalculated with calibration-bounty recordings up to 12/9, growing from 201 to 229; each curve is used only after it proves more accurate than the formula (thanks to everyone who recorded)",
    "「軌島的一天」能找你的那班車：輸入車次（捷運選路線、車站和大約幾點），聽它一路停靠的旋律，交會時叮一聲，還能錄成直式或方形短片存相簿或分享；「各站」點一站能關掉它的聲音，像混音": "“A Day on Rail Island” (Chinese only) can now find your train: enter a train number (metros: line, station and rough time) to hear a melody of its stops, with a chime at each train it meets. Save it as a vertical or square video to keep or share, and tap a station in the station clocks to mute it, like a mixer.",
    "「觀看」→「列車」新增「聖誕老人雪橇」開關：聖誕季（12/1～1/6）每個人都能關掉雪橇和「找聖誕老人」鈕，不用先在車庫兌換聖誕裝；再打開就馬上回來": "New Santa’s sleigh switch in View → Trains: during the Christmas season (Dec 1–Jan 6) anyone can hide the sleigh and the Find Santa button, no Christmas outfit from the garage needed. Turn it back on and the sleigh returns right away",
    "「軌島的一天」加了速度滑桿：把一天放慢，每班車到站都聽得到、各家班次疏密聽得出來；「各站」點一站改成放大只聽那一站，要開關各站聲音先按「混音」": "“A Day on Rail Island” (Chinese only) now has a speed slider: slow the day down and you hear every train arrive, so each operator’s rhythm sounds different. In the station clocks, tapping a station now zooms in and plays only that station; turn on the mix button to switch stations on and off instead.",
    "「軌島的一天」速度滑桿改得更明顯（兩端寫「慢」「快」），每班車都盡量有聲音：拉快時車多，同一拍會一起響好幾班，不會變稀": "“A Day on Rail Island” (Chinese only): the speed slider is easier to spot, marked slow and fast at its ends, and as many trains as possible now make a sound: speed it up and several trains play on the same beat, so it gets busier, not sparser.",
    "修正在月台等誤點台鐵列車時先開始錄程，上車後地圖仍不採用車上位置的問題；列車開動後，地圖會改用車上回報的位置": "Fixed: if you started recording on the platform while waiting for a late TRA train, the map ignored your position even after you boarded. Once the train moves, the map now uses the position reported on board.",
    "修正跟車卡「你的接續班次」：改照當天的班表列出，週五、週末與假日不再混進別天才有的班次；全台同框的高鐵看板也不再寫「已套用台鐵即時誤點」": "Fixed “Your connection” on the follow card: it now lists departures from today’s timetable, so Fridays, weekends and holidays no longer mix in trains that only run on other days. HSR station boards in the All Taiwan view also no longer say “TRA live delays applied”.",
    "阿里山林鐵 2027 年 1/1 起換成新時刻表，並加開每天一往返的新列車「森里號」（1/2 起開行）；網站到日期會自動換表，12/31 以前的班次不變": "The Alishan Forest Railway switches to a new timetable from 1 Jan 2027 and adds a new daily round-trip train, the Evi Train (running from 2 Jan). The site changes over automatically on that date; trips through 31 Dec are unchanged.",
    "台鐵地圖補上 141 條現場有、原本漏畫的渡線，四城、貢寮等站也補上側線；內壢、平鎮、龍井和康樂到知本改到新軌道的位置。兩班車疊在一起的情形少了八成多，到站和離站時間不變。": "The TRA map gains 141 crossovers that exist on the ground but were missing, plus sidings at Sicheng, Gongliao and other stations. Neili, Pingzhen, Longjing and Kangle–Zhiben now follow the current track. Trains overlap over 80% less, and arrival and departure times are unchanged.",
    "聖誕老人視角聽得到鈴聲和聖誕歌了，沿途會飄雪，進隧道就停。兩頭麋鹿的腳步也重新做過，慢慢跑和快跑看起來不一樣。": "Santa’s view now has sleigh bells and Christmas songs. Snow falls along the way and stops in tunnels, and the two reindeer have new strides for trotting and running.",
    "山海號和平原號也能坐進列車視角了。到臺北或枋寮折返後，可以再上車坐回程。": "You can now ride the Mountain & Sea and Plains Explorer in train view. After they turn back at Taipei or Fangliao, board again for the return trip.",
    "列車視角的乘客站對位置了：台鐵、高鐵和林鐵還有空位時不再有人站著，捷運上站著的人彼此拉開，候車和下車的人也不會走到月台外。": "Passengers in train view now stand where they should: nobody stands on TRA, HSR or forest railway trains while seats are free, standing metro riders keep more space, and people waiting or getting off stay on the platform.",
    "跟著台鐵列車時，車聲改成實地錄的聲音，會依發車、行駛、進站變化，接近平交道會鳴笛，也聽得到對向列車通過。": "When you follow a TRA train, the train sound is now recorded on real trains. It changes as the train departs, runs and arrives, the horn sounds near level crossings, and you can hear trains passing the other way.",
    "沿線小故事新增 36 個車站和 6 則人物故事，全台共 386 則。另外有 46 則改得更像在說故事，寫錯或過期的內容也訂正了，配音一併重錄。": "Trackside stories now cover 36 more stations and add 6 stories about people, for 386 across Taiwan. Another 46 were rewritten to sound more like storytelling, wrong or outdated details were corrected, and the narration was re-recorded to match.",
    "台鐵誤點車卡在半路、官方還沒報它到下一站時，地圖上的車最多開到下一站附近就停下來等，不再一路往前開。": "When a delayed TRA train is stuck between stations and the official data hasn’t reported it at the next one, the train on the map now goes no further than about that station and waits, instead of running on.",
    "台鐵臨時停駛就算沒發公告，地圖也會照官方看板把沒開的車、停駛的那一段拿掉，官方加開的車自動補上。頁面開著不動，每 5 分鐘也會跟著更新。": "When Taiwan Railways cancels a train without posting a notice, the map now follows the official boards: trains or sections that aren’t running are removed, and extra trains are added on their own. A page left open updates every 5 minutes.",
    "台鐵官網公告臨時停駛時，地圖會自動對過公告和當天即時資料，沒開的車不再畫出來，車站看板也標停駛。": "When Taiwan Railways announces same-day cancellations, the map now checks the notice against live data on its own. Trains that aren’t running are no longer drawn, and station boards mark them as cancelled.",
    "列車視角和開列車出隧道時，陽光和影子慢慢轉過去，不再突然跳一下。": "In train view and “Drive a train”, sunlight and shadows now turn gradually as you leave a tunnel instead of jumping all at once.",
    "月台視角有十一站一坐下就被柱子、電梯間或牆擋住，現在改坐看得到軌道的長椅。": "On the platform, 11 stations used to seat you facing a pillar, lift shaft or wall. You now start on a bench with a view of the track.",
    "月台視角裡走動時，月台門上緣不再閃爍；文湖線和環狀線月台橫樑旁的細縫也補起來了。": "On the platform, the tops of the platform doors no longer flicker as you walk, and the thin gaps beside the beams on Wenhu and Circular line platforms are filled in.",
    "連續看好幾班板南線、淡水信義線、松山新店線的列車視角，網頁不再越來越吃記憶體。": "Opening train view on several Bannan, Tamsui–Xinyi or Songshan–Xindian line trains in a row no longer makes the page use more and more memory.",
    "開列車會車時，畫面若頓一下，會車聲不會再重播或斷掉。": "In “Drive a train”, the sound of a passing train no longer restarts or cuts out if the picture stutters.",
    "「開列車」在內灣、平溪、深澳、集集、六家線切到車廂視角，不會再看到車頂破一個大洞。": "In “Drive a train”, the carriage view on the Neiwan, Pingxi, Shen’ao, Jiji and Liujia lines no longer shows a missing roof.",
    "列車視角：兩股軌道中間的地面不再閃爍，隧道裡對向的軌道也不會突然從地面冒出來。": "In train view, the ground between two tracks no longer flickers, and the opposite track in tunnels no longer appears out of the ground.",
    "車上乘客回報的位置更不容易漏掉：車停在車站時才開始回報、車卡在兩站之間，或經過地下段定位比較不準時，地圖也用得上。": "Positions sent by riders on board are less likely to be missed. The map can now use them when a rider starts sharing while the train is at a station, when it is stuck between stations, or when positioning is less accurate underground.",
    "車庫的 R135 和復古客車改用車種名稱，現在叫「藍皮普快」。": "In the garage, R135 and its vintage coach now go by their train type: Blue ordinary train.",
    "「到月台坐坐」的高鐵 12 站和台鐵 48 站（台北、板橋、新竹、宜蘭等）照實際平面重蓋了，可以從月台走樓梯、天橋或地下道，一路走到剪票口和售票處。": "“Sit on the platform” now has all 12 High Speed Rail stations and 48 TRA stations, including Taipei, Banqiao, Hsinchu and Yilan, rebuilt from their real floor plans. You can walk from the platform by stairs, footbridge or underpass to the ticket gates and ticket office.",
    "「到月台坐坐」的高雄捷運 38 站、機場捷運 22 站、臺中捷運 18 站，照實際平面重蓋了，臺北捷運也補齊最後 5 座月台。美麗島站的光之穹頂、中央公園站的下沉廣場都看得到。": "“Sit on the platform” now has 38 Kaohsiung Metro stations, 22 Airport MRT stations and 18 Taichung Metro stations rebuilt from their real floor plans, and the last 5 Taipei Metro platforms are in place. You can see the Dome of Light at Formosa Boulevard and the sunken plaza at Central Park.",
    "「到月台坐坐」：月台上的人會提早看到對面來的人、各讓一步，不再差點撞在一起；等車的人站在車門兩側排隊，中間留給下車的人，也不再停在手扶梯口和閘門口。": "“Sit on the platform”: people now spot each other sooner and each step aside, so they no longer nearly walk into one another. Passengers queue on both sides of the doors, leave the middle clear for people getting off, and no longer stop at escalators or fare gates.",
    "高鐵列車視角經過台中站時，遠側高架橋上的岔道接得更平順，也補好了橋邊的護牆。": "In Train View near THSR Taichung Station, the tracks on the far viaduct now merge more smoothly, and gaps in the barriers have been closed.",
    "列車視角補齊岔道和路口的鋼軌，修正月台、電桿和號誌的位置。崎頂往香山能順利前進，高雄輕軌可以靠窗看風景，林鐵過站後切回車頭也能看正前方。": "Train View now shows continuous rails at switches and crossings. We also moved misplaced platforms, poles and signals. The ride from Qiding to Xiangshan loads again, window seats work on Kaohsiung Light Rail, and the Alishan Forest Railway cab faces forward again after a stop.",
    "台鐵列車視角過彎時會跟著車身微微傾斜，軌枕不再那麼刺眼，沿線漏掉的電車線也補上了。靠窗看風景過站後，切回車頭就能看正前方。": "In Train View, TRA trains now lean gently into curves. Sleepers are less glaring, and missing overhead wires are back. Switch from a side window to the front after a station and you’ll be looking straight ahead.",
    "列車停在車站等待時，乘客回報的位置會繼續使用；官方報到下一站，才會當成乘客已經下車。": "When a train is held at a station, positions sent by riders on board stay in use. Riders are only treated as having got off once the official data shows the train at the next station.",
    "從「幫忙定位的車」頁面打開還在路上的誤點台鐵車時，地圖會停在現在，不再跳回發車時刻。": "Opening a delayed TRA train that is still running, from the “Trains located by riders” page, now keeps the map at the current time instead of jumping back to departure.",
    "誤點車不會再卡在原地：幫忙定位的人下車後忘了停止錄製時，地圖會改用官方誤點和時間推算，讓車繼續往前走。": "Delayed trains no longer get stuck on the map: if someone who was reporting a position gets off and forgets to stop recording, the map now goes by the official delay and the time, so the train keeps moving.",
    "新增「幫忙定位的車」頁面：即時列出哪幾班台鐵有島民在車上回報位置，也列出誤點、還沒有人回報的車，點一班就到地圖上看。": "New “Trains located by riders” page: see which TRA trains have riders on board reporting their position right now, and which delayed trains have no reports yet. Tap a train to see it on the map.",
    "列車視角裡，月台上的旅客不會再站到月台外面、浮在半空中。": "In train view, passengers no longer stand off the platform and float in midair.",
    "新增「開列車」：在列車視角按「自己開」，就換你開那班車，照指示按三顆鈕。也能從「更多」挑路線和車款：一開始有 15 款車，每條路線都有車開，另外 59 款開著開著就會拿到。": "New “Drive a train”: tap “Drive” in Train view and that train is yours to drive. Just follow the prompts with three buttons. You can also open it from “More” to pick a line and train. You start with 15 trains, enough to drive every line, and you’ll earn the other 59 as you keep driving.",
    "車聲換成真車錄音，會隨車速變化，列車視角、地圖跟車和月台都聽得到。高鐵、機捷、文湖線、普悠瑪、莒光號、DR1000、林鐵放自己的錄音，輕軌、中捷等用相近的車。": "Train sounds now come from recordings of real trains and change with speed, in Ride view, while you follow a train on the map and on station platforms. High-speed rail, the Airport MRT, the Wenhu Line, Puyuma, Chu-Kuang, DR1000 and the Alishan Forest Railway have their own recordings; light rail, Taichung MRT and others use a similar train.",
    "網站的地景地圖裡，臺中重新蓋過：房子改用臺中市政府的建物圖，鐵路和捷運沿線從 9 萬多棟增加到 32 萬多棟，透天厝、鐵皮屋和樓高都更接近實際。App 之後再換。": "On the website's landscape map, Taichung has been rebuilt with the city government's building data. Buildings along the rail and metro lines grew from about 97,000 to 329,000, and the townhouses, metal-roofed sheds and building heights are closer to the real streets. The app will follow later.",
    "列車視角的「車外」補上宜蘭線等路線的區間車、六家出發的區間車，以及新北投、小碧潭支線。阿里山林鐵和聖誕老人雪橇進列車視角時，不再比地圖慢幾秒。": "The “Outside” view in Ride view now also covers local trains on the Yilan Line and other routes, trains from Liujia, and the Xinbeitou and Xiaobitan branches. Ride view for Alishan Forest Railway trains and Santa’s sleigh no longer starts a few seconds behind the map.",
    "旅程護照的「路線完乘」快滿時，會寫出還差哪一段。例如宜蘭線停在 97%，多半是還沒搭過蘇澳到蘇澳新。": "In your Journey passport, a route that is almost complete now tells you which section you still have to ride. If the Yilan Line is stuck at 97%, it is usually Su'ao to Su'aoxin.",
    "隱私權政策改寫了一段：登入後，你錄的校正懸賞會記在你的帳號底下，我查得到是哪個帳號、哪天錄了哪班車。之前寫成跟任何帳號無關，是我寫錯了，現在照實寫。": "I rewrote part of the Privacy Policy. Once you sign in, the calibration bounties you record are kept under your account, and I can see which account recorded which train on which day. The policy used to say this data was unrelated to any account. That was my mistake, and it now says what actually happens.",
    "謝謝常用 App 錄校正懸賞的島民：到 12/24 錄滿 5 趟、或在誤點車上錄滿 2 趟的 80 位，我送了 30 天通行證；已有通行證的改送 900 點。都直接放進帳號了。": "Thank you to the islanders who keep recording calibration bounties in the app. I gave a 30-day Islander Pass to the 80 of you who had recorded 5 trips, or 2 trips on delayed trains, by Dec 24. If you already have a Pass, you got 900 Islander Points instead. Everything is already in your account.",
    "旅程護照多了「巡軌島民」稱號：用 App 錄校正懸賞，合格滿 5 趟，或在誤點的台鐵車上錄滿 2 趟就會拿到。達標後一直保留，沒有通行證也有。": "Your Journey passport has a new title: “Track Patrol Islander”. Record calibration bounties in the app, and you’ll earn it after 5 qualifying trips, or after 2 trips on delayed TRA trains. Once earned, it’s yours to keep, with or without an Islander Pass.",
    "「到月台坐坐」的環狀線 14 站和捷運台北車站，照實際平面重蓋了：月台、大廳、手扶梯、閘門和出口都在真正的位置，環狀線各站的主題配色、板橋站的直條紋也看得到。": "“Sit on the platform” now has all 14 Circular Line stations and Taipei Main Station on the Metro rebuilt from their real floor plans. Platforms, concourses, escalators, ticket gates and exits are where they really are, and you can see each Circular Line station’s theme colors and the stripes at Banqiao.",
    "「到月台坐坐」的紅線圓山到淡水、新北投共 16 站，照實際平面重蓋了：月台、大廳、手扶梯、閘門和出口都在真正的位置，劍潭站的斜索、淡水站的紅磚拱廊、新北投站大廳的雕塑也看得到。": "“Sit on the platform” now has 16 stations on the Tamsui–Xinyi (Red) line, from Yuanshan to Tamsui plus Xinbeitou, rebuilt from their real floor plans. Platforms, concourses, escalators, ticket gates and exits are where they really are, and you can see the cables at Jiantan, the red-brick arches at Tamsui and the sculpture in the Xinbeitou concourse.",
    "大里站的「到月台坐坐」，一坐下不再被雨棚的柱子擋住，又看得到海了。": "At Dali Station, “Sit on the platform” no longer starts with a canopy pillar blocking the view, so you can see the sea again.",
    "「到月台坐坐」的臺北捷運站，有 71 座照實際平面重蓋了：大廳、手扶梯、閘門和出口都在真正的位置，公館、台大醫院、大湖公園等站的公共藝術也看得到。": "“Sit on the platform” now has 71 Taipei Metro stations rebuilt from their real floor plans. Concourses, escalators, ticket gates and exits are where they really are, and you can see the public art at stations like Gongguan, NTU Hospital and Dahu Park.",
    "「到月台坐坐」的文湖線 24 站，全部照實際平面重蓋了：從動物園到南港展覽館，月台、大廳、天橋、手扶梯和出口都在真正的位置，可以一路走到出口。": "“Sit on the platform” now has all 24 Wenhu Line stations rebuilt from their real floor plans. From Taipei Zoo to Taipei Nangang Exhibition Center, platforms, concourses, footbridges, escalators and exits are where they really are, and you can walk all the way to the exits.",
    "列車視角快到站時，廣播改成「○○站，快到了」，站名重新錄過，也念得慢一點。離站時照舊播「下一站」。": "In train view, the announcement shortly before each stop now says you’re about to arrive at that station, with station names newly recorded at a slower pace. The next-station announcement after departure stays the same. Announcements are in Mandarin.",
    "捷運與輕軌的車站重新對過位置：地圖上的列車、車站標記、列車視角和地景地圖的車站建築，現在都在同一處，像是台北車站、中正紀念堂、中和、台北小巨蛋。": "Metro and light rail stations have been realigned: trains and station markers on the map, train view, and the station buildings in the landscape map now sit in the same place, including Taipei Main Station, Chiang Kai-Shek Memorial Hall, Zhonghe and Taipei Arena.",
    "地景地圖的環狀線中和、橋和、中原改成上下兩層，往大坪林的列車走上層，往新北產業園區的走下層。": "In the landscape map, the Circular Line at Zhonghe, Qiaohe and Zhongyuan now has two levels: trains to Dapinglin run on the upper level, and trains to New Taipei Industrial Park on the lower.",
    "收藏車庫的光影和材質重做了：列車有落地的影子，從車窗看得到車內；環形試跑、海岸行旅和每座場景的草地、水面、屋瓦都更細緻，幾座山坡也種上了樹。": "Lighting and materials in the collection garage are redone. Trains now cast shadows on the ground, and you can see inside through the windows. Grass, water and roof tiles are more detailed in Loop track, Coastal journey and every scene, and several hillsides now have trees.",
    "台鐵列車在地圖上不會再互相穿過或疊在一起：要走同一段軌道時，後面的車會在車站或岔路前等，前一班過了再走。即時資料斷線、快轉、回看過去的時刻也一樣。": "TRA trains on the map no longer pass through or overlap each other. When two need the same stretch of track, the second waits at a station or before the points until the first has cleared. The same goes when live data drops out, when you fast-forward, and when you look back at earlier times.",
    "台鐵軌道再修一輪：臺北往萬華的岔道照配線圖改正，南港補上第三月台，蘇澳新補上一條渡線；靠得太近的兩條線拉開，通霄、吉安、海端等站的停車位置移到月台中間。": "More TRA track fixes: the junction between Taipei and Wanhua now follows the official track plan, Nangang gains its third platform and Su'aoxin a missing crossover. Tracks drawn too close together are spaced out, and trains at Tongxiao, Ji'an, Haiduan and other stations stop at the middle of the platform.",
    "山海號和平原號會讓路給台鐵的列車了：前面有車或對面來車時會先等，所以會比時刻表晚。": "The Mountain & Sea and the Plains Explorer now give way to TRA trains. They wait when a train is ahead or coming the other way, so they run later than their timetable.",
    "台鐵配合柳營站搶修，12/27 清晨 3117、3122 次停駛，3118 次改從嘉義開車；地圖照這樣畫，停駛的車站在看板上會標示停駛。": "TRA is repairing the track at Liuying, so on the early morning of 12/27 trains 3117 and 3122 are cancelled and train 3118 starts from Chiayi instead. The map follows this, and boards at the affected stations mark the trains as cancelled.",
    "台鐵 132 次 12/26 在柳營站出軌，原列車停駛，彰化到七堵由另一組車接著開。地圖當天下午起不再畫這班車，車站看板也標停駛，沒有顯示接著開的這一段。": "TRA train 132 derailed at Liuying on 12/26 and that trainset went no further. Another trainset took over from Changhua to Qidu. From that afternoon the map stopped showing train 132 and station boards marked it as cancelled, so the part run by the second trainset was not shown.",
    "列車視角裡，第一次開到下一站時，畫面不會再停住半秒。": "In train view, the picture no longer freezes for half a second the first time you reach the next station.",
    "列車視角裡，台鐵的對向軌道修順了，臺北到松山地下段不再一折一折，隧道裡斷掉的地方也接起來了；高鐵臺北、板橋、桃園地下站的外牆不再切過對向軌道，阿里山林鐵一處側線的接點也接順了。": "In train view, the opposite track on TRA lines now runs smoothly: it no longer zigzags underground between Taipei and Songshan, and gaps inside tunnels are joined up. The outer walls of the underground High Speed Rail stations at Taipei, Banqiao and Taoyuan no longer cut across the opposite track, and a siding joint on the Alishan Forest Railway now lines up.",
    "開列車的指示牌、說明和軌道上的字不再講相反的話，例如叫你按前進，軌道上卻閃「減速」。": "In “Drive a train”, the instruction sign, its explanation and the words on the track no longer contradict each other, such as asking you to press “Go” while the track flashes “Brake”.",
    "從地圖按「開車」接手，高鐵減速進站時不會再改從下一站開始；說明頁寫的時速，就是接手後真的時速。小地圖上的其他列車也看得更清楚了。": "When you take over a train from the map, a High Speed Rail train slowing for a stop no longer hands over at the next station instead, and the speed shown before you start is the speed you really begin at. Other trains on the mini map are also easier to see.",
    "開列車選高雄輕軌 Citadis，從車外和月台看到的車身不會再變成另一款輕軌。": "In “Drive a train”, choosing the Kaohsiung Light Rail Citadis no longer shows a different tram from outside or from the platform.",
    "列車視角從車外看，車頭裡換成照各款車做的駕駛室，司機坐在自己的位子上，手放在把手上。": "Seen from outside in train view, the front of each train now has a driver’s cab modeled on that type, with the driver in the seat and a hand on the controls.",
    "開列車：會揮手的人只在平交道和有名的景點，例如多良、十分、平溪、猴硐，不會再從山裡冒出來；超速時的提示改叫「自動煞車」。": "Drive: people who wave now wait only at level crossings and famous spots such as Duoliang, Shifen, Pingxi and Houtong, not deep in the hills. The overspeed notice now says “Auto brake”.",
    "開列車：用 Android 手機把遊戲加到主畫面，打開就是全畫面，沒有網址列。": "Drive: add the game to your Android home screen and it opens full screen, with no address bar.",
    "台語站名：彰化改念當地說的 Tsiong-huà，車站看板和開列車的報站都換了；開列車另外重錄了一百段台語站名，聲調更準。": "Taiwanese station names: Changhua is now read the local way, Tsiong-huà, on the station board and in the “Drive a train” announcements. Another 100 station-name recordings in “Drive a train” were redone with more accurate tones.",
    "列車視角和開列車經過臺南，改走 10/17 通車的地下線，停地下的臺南站。想看或想開以前的地面線，用「臺南路段」切換，舊臺南站也在。隧道深度是推估的。": "In train view and “Drive a train”, trains through Tainan now take the underground line that opened on October 17 and stop at the underground station. To watch or drive the old surface line, switch under “Tainan section”; the former station is there too. Tunnel depth is an estimate.",
    "台南地面鐵道的兩頁歷史重播重新建模：沿線多了街道、房子、路樹和平交道，光線跟著當天的日出日落走。沒有資料可查的房子是示意，頁面裡有說明。": "Both Tainan surface-railway replays have been rebuilt in 3D: streets, houses, trees and level crossings now line the tracks, and the light follows that day’s sunrise and sunset. Houses with no available data are illustrative, as each page explains.",
    "北捷 105 站、機捷 17 站、高捷 4 站、台鐵 3 站的日語報站重錄了：站名改用日文漢字的讀音，例如板橋念「ばんきょう」，北捷和機捷盡量跟車上廣播念得一樣。高鐵、輕軌、三鶯線另有 5 站改成跟北捷一致。「開列車」裡可以打開日語報站。": "Japanese announcements have been re-recorded for 105 Taipei Metro, 17 Taoyuan Airport MRT, 4 Kaohsiung Metro and 3 Taiwan Railway stations. Names now use Japanese kanji readings: Banqiao, for example, is read “Bankyō”. Taipei Metro and Airport MRT names follow the onboard announcements as closely as possible. Five more stations on High Speed Rail, light rail and the Sanying Line now match the Taipei Metro readings. You can turn on Japanese announcements in “Drive a train”.",
    "「到月台坐坐」：搭北捷的車時，「下一站下車」有時不會出現，修好了。台鐵新城、左營也能從車站看板走上月台了。": "“Sit on the platform”: on Taipei Metro trains, “Get off at next stop” sometimes did not appear; that is fixed. You can also walk onto the platforms at TRA Xincheng and Zuoying from their station boards.",
    "列車視角和開列車的沿線設備重做：電車線與電桿、台鐵號誌機與站場門架、平交道警示燈。淡海、安坑和高雄輕軌的路口，也有了列車號誌和黃色鋪面。": "Trackside equipment in Train view and Drive has been rebuilt: overhead wires and poles, TRA signals and the gantries over station tracks, and level-crossing warning lights. Junctions on the Danhai, Ankeng and Kaohsiung light rail lines now have tram signals and yellow paving.",
    "台鐵：從基隆開出的車，比較不會停在半路空等、擋住後面的車。": "TRA: trains leaving Keelung are now less likely to sit waiting partway and hold up the trains behind them.",
    "「到月台坐坐」可以搭車了：車停好按「上車」，就一路走進車廂；在車上按「下一站下車」，再走回那一站的月台。手機上下車時，畫面會停幾秒。": "You can now board from “Sit on the platform”. When a train has stopped, tap “Board” and walk straight into the car. On board, tap “Get off at next stop” to walk back out onto that station’s platform. On phones, the picture pauses for a few seconds when you board or get off.",
    "「到月台坐坐」的人潮會照幾點、平日假日和車站大小增減，走路比較不會互相穿過；走動更快，月台和站廳也有了光影。北捷各站參考官方進出站人次，其他是推估。": "Crowds in “Sit on the platform” now change with the hour, weekday or holiday, and the size of the station, and people walk through each other less often. You move faster, and platforms and concourses now have light and shadow. Taipei Metro stations use official entry and exit counts; the rest are estimates.",
    "地景地圖的河口接順了：蘭陽溪、淡水河、高屏溪靠近出海口的一段，不再突然變成深藍色的海；近看時水面比岸邊低，看得到岸壁。高鐵過大漢溪時，岸邊也不再有一塊筆直的淺色亮面。": "Rivers on the landscape map now run smoothly into the sea: the Lanyang, Tamsui and Gaoping rivers no longer switch abruptly to deep-blue sea near their mouths, and up close the water sits below the banks. The pale, straight-edged patch by the bank is also gone when THSR trains cross the Dahan River.",
    "開列車：網路比較慢時，沿線路邊走動的行人有時整趟都不會出現，已經修好了。": "Drive: on a slow connection, the people walking along the roadside sometimes never showed up for the whole trip. That's fixed.",
    "台鐵：官方半途不再更新的誤點車，比較不會停在路上擋住後面的車。": "TRA: a delayed train that official data stops updating partway is now less likely to sit on the line and hold up the trains behind it.",
    "開列車新增四種自由模式：只剩一格電看能開多遠、後面有自強號追來、不趕時間的兜風，還有分段開完全台灣的環島接力。情境都是虛構的。": "Drive has four new free-play modes: see how far one bar of battery takes you, keep clear of the express behind you, cruise with no timetable, or drive all the way round Taiwan in stages. The situations are fictional.",
    "開列車新增排行榜：「今日任務」每天一題、「本週挑戰」每週一題，大家開同一段、同一款車比成績。榜上用系統發的代號，不用登入，也可以選「只自己看」。": "Drive now has rankings: a mission of the day and a challenge of the week, with everyone driving the same run in the same train. You appear under a name the system gives you, no sign-in needed, and you can choose “Just for me” to stay off the boards.",
    "開列車：聖誕老人雪橇改用韁繩駕駛，沒有速限，每一站停不停都隨你。沿路可以拋禮物，還有雪花和聖誕歌。": "Drive: Santa's sleigh is now driven with reins. There is no speed limit, and it is up to you whether to stop at each station. Toss presents along the way, with snow and Christmas songs.",
    "台鐵誤點車停在站上時，官方連續三次回報它還在同一站，地圖就讓它留在月台，比較不會開出去又被拉回來。": "When a delayed TRA train is held at a station and three official updates in a row still show it there, the map now keeps it at the platform, so it is less likely to leave and then be pulled back.",
    "列車視角和開列車的河流重新畫過：河水有自己的水面，順著河道往下流，不再貼著地面起伏。大河、海邊和側窗看到的倒影也修正了。": "Rivers in Train view and Drive have been redrawn. Water now has its own level surface and flows down the channel instead of following the bumps in the ground. Reflections on wide rivers, along the coast and from the side windows are fixed too.",
    "列車視角和開列車在手機上更順：畫質不變，下雨、晚上和進出站時比較不會卡頓。": "Train view and Drive now run more smoothly on phones. Image quality is unchanged, with less stutter in rain, at night and around stations.",
    "新版地景：新營、龍井、清水、苑裡、通霄、新埔、富岡、宜蘭、龜山等站的天橋，以及壽豐、礁溪、四城的月台，不再壓在鐵軌上（謝謝網友回報）。": "On the new Landscape map, footbridges at stations such as Xinying, Longjing, Qingshui, Yuanli, Tongxiao, Xinpu, Fugang, Yilan and Guishan, and the platforms at Shoufeng, Jiaoxi and Sicheng, no longer sit on the tracks. Thanks to the reader who reported it.",
    "離開列車視角時，不會再突然「啪」一聲（板南線、淡水信義線和高雄捷運）；剛才那一趟佔的記憶體也會馬上放掉。": "Leaving train view no longer ends with a sudden pop on the Bannan Line, the Tamsui-Xinyi Line and Kaohsiung Metro, and the memory that ride used is released right away.",
    "開列車：手機橫著玩時，暫停選單的設定看得到更多了。": "Drive: when you play sideways on a phone, the pause menu now shows more of the settings at once.",
    "開列車：手指從手機邊緣滑進來，比較不會不小心退回地圖了。按「出發」後還在載入時按返回，也會先提醒一次。": "Drive: swiping in from the edge of your phone is now much less likely to drop you back to the map. If you go back while the train is still loading after you tap Depart, you get a reminder first.",
    "開列車：手機自動改用最省的畫質時，停妥後一樣會重播進站，也看得到旅客上下車。": "Drive: when your phone switches to the lightest graphics on its own, you still get the arrival replay after stopping, and passengers still get on and off.",
    "開列車可以用軌島通行證了：用有通行證的帳號登入，全部列車直接能開，音樂可以自己選歌單，開車紀錄也存進帳號，換手機還在。沒有通行證，全部路線和難度照樣能玩，紀錄留在這台裝置。": "“Drive a train” now works with the Rail Island Pass. Sign in with your Pass account to drive every train right away, pick your own playlists, and save your driving records to your account, so they follow you to a new phone. Without a Pass, every line and difficulty is still free, and your records stay on this device.",
    "開列車：有些 Android 手機直拿選「橫著玩」後，畫面會一直閃、或只剩上半截，修好了。": "“Drive a train”: on some Android phones held upright, choosing “Play sideways” made the screen flicker or fill only the top half. That is fixed.",
    "開列車：手機直的、橫的都能玩了，加到主畫面的也不再只能橫著開。直拿時按「橫著玩」就轉過去，暫停時可以換回來。": "“Drive a train” now works upright or sideways on your phone, and the home-screen version is no longer sideways only. Tap “Play sideways” to turn the view, and switch back from Pause.",
    "開列車：兩支把手可以連著點了，關掉加速、馬上再點煞車，兩支都會走到你點的位置。鳴笛和緊急煞車的按鈕也分開擺，不容易按錯。": "In “Drive a train”, you can now tap both levers in quick succession: cut the power, tap the brake straight away, and each goes where you tapped. The horn and emergency brake are also further apart, so they’re harder to mix up.",
    "開列車：成績頁先用一句話說下次可以怎麼改，也會推薦下一趟開哪裡、用哪個難度。違規的扣分也修正了，多犯一次不會再變高分。": "In “Drive a train”, results now open with one tip for next time and suggest your next route and difficulty. Penalties are fixed too, so breaking another rule no longer raises your score.",
    "開列車的「挑戰」提早結束時，成績會寫你完成了幾站，也能從剛停好的那一站接著開。": "If you end a Challenge early in “Drive a train”, the results show how many stations you completed, and you can carry on from the one where you stopped.",
    "開列車：開到一半不小心按到返回，會先暫停，不會直接離開。": "In “Drive a train”, going back mid-trip by accident now pauses the game first instead of closing it.",
    "開列車新增「挑戰」難度：選過去 30 天的一天，開一班台鐵真的跑過的車，依當天的誤點紀錄重現會車、待避和前車擋路。開完會列出你和真車逐站晚多久，以及這班車近 30 天的準點率。": "Drive has a new Challenge level. Pick a day from the past 30 and drive a TRA train that really ran, with meets, overtakes and trains ahead rebuilt from that day’s delay records. The result compares you with the real train and shows its 30-day on-time rate.",
    "開列車每個難度的說明都重寫了，還多了「這是什麼」：點畫面上的鈕、燈或錶，就說它做什麼。「實車」會提醒何時煞車、降到多少；開過頭倒車後不再卡住；停站讓車時，快車不再壓過月台。": "Drive: every level now has clearer instructions, plus “What is this?”: tap any button, lamp or dial on screen to see what it does. Realistic now tells you when to brake and what speed to reach. Backing up after an overshoot no longer gets you stuck, and trains overtaking you at a station no longer run over the platform.",
    "開列車：加減速提示可以關掉了，指示牌和暫停選單都有開關。提示的時機也重新整理過，不會一下叫你加速、一下叫你放開。": "Drive: speed-up and slow-down tips can now be turned off, on the sign or in the pause menu. Their timing is reworked too, so they no longer flip back and forth.",
    "開列車和列車視角：高鐵直達車過站時，看得到停在月台等它先過的慢車了；直達車也改走車站中間的軌道，不再貼著月台開過去。": "Drive and train view: when a high-speed express runs through a station, you can now see the slower train waiting at the platform for it to pass. The express also takes the middle track through the station instead of running right along the platform.",
    "開列車和列車視角：平交道的車會停在停止線後，等整列車過完才走，不再直接穿過列車。": "Drive and train view: cars at level crossings now wait behind the stop line until the whole train has passed, and no longer drive through it.",
    "開列車：加到手機主畫面後，一律橫著開；橫拿時的按鈕和面板也重新排過，不再互相蓋到。": "Drive: once added to your phone’s home screen, the game always runs in landscape. Buttons and panels are rearranged so they no longer cover each other.",
    "開列車和列車視角進出隧道時，駕駛台與車內的亮度會慢慢變化，不再在洞口突然變暗或變亮。": "Drive and train view: cab and interior lighting now fades smoothly when entering and leaving tunnels.",
    "文湖線 APM 256 的列車聲調小一點，進隧道還是會變大聲。": "Wenhu Line APM 256 trains sound a little quieter now. They still get louder in tunnels.",
    "第一次打開列車視角時，有些車次的地圖會停住將近一秒，現在縮短了。": "The first time you open train view, the map used to freeze for almost a second on some trains. That pause is now shorter.",
    "停在平鎮站的台鐵列車，現在進得去列車視角了。": "You can now open train view on TRA trains stopping at the temporary station between Zhongli and Puxin.",
    "列車視角裡，列車離站後，車上的乘客不會再變成黑影。": "In train view, passengers no longer turn into black silhouettes after the train leaves a station.",
    "列車視角車內的座椅扶手照實車重做了：高雄輕軌是椅背上的不鏽鋼橫桿，淡海和安坑輕軌是黑色提框；北捷高運量、高捷、中捷、環狀線和機捷普通車，座椅兩端的扶手和隔板也換成各自的樣式。": "In train view, the grab rails beside metro and light rail seats are rebuilt to match the real cars. Kaohsiung Light Rail has a stainless steel bar on the seat backs, and every seat on the Danhai and Ankeng lines has a black grab frame. The rails and panels at the ends of the seats now also follow each train’s own design on Taipei Metro’s heavy-rail lines, Kaohsiung Metro, Taichung Metro, the Circular Line and Airport MRT Commuter trains.",
    "高鐵的接續班次改用當天的班表，加開和只在部分日子行駛的車次也會列出來。軌島 App 的校正懸賞選高鐵車次，也一起改正。": "High Speed Rail connections now follow the timetable for that day, so extra trains and trains that only run on certain days are listed too. Picking a High Speed Rail train for a calibration bounty in the Rail Island app is fixed as well.",
    "列車視角裡，高雄輕軌、淡海輕軌、安坑輕軌和三鶯線的列車停在月台中間了，後半列車不再停到月台外；機捷三重、蘆洲、廣慈／奉天宮等站，也跟地圖停在同一處。": "In train view, Kaohsiung, Danhai and Ankeng Light Rail and Sanying Line trains now stop at the middle of the platform, so the rear half no longer stops past its end. Sanchong on the Airport MRT, Luzhou, Guangci/Fengtian Temple and other stations also match the map.",
    "列車視角窗外的房屋和高架橋有了影子，會跟著太陽的方向變。路面的色差和巷子裡的草斑也修好了，郊外的大路看得到車經過。": "Buildings and viaducts outside Ride view now cast shadows that follow the sun. Mismatched road colours and stray grass patches in lanes are fixed, and main roads in the countryside have passing traffic.",
    "地圖上的車號後面，一律寫完整的終點站名，不再有的只寫一個字。海風號、山嵐號等觀光列車在站上停比較久時，跟車小卡會寫「觀光列車，停留較久」，不再寫成待避。": "On the Chinese-language map, train numbers are now always followed by the full name of the last stop instead of sometimes just one character. When sightseeing trains such as the Haifeng and Shanlan stop at a station for longer, the follow card now says “sightseeing train, longer stop” instead of saying they’re being held.",
    "機捷跨年夜整晚有車了：12/31 早上 6 點起普通車連續 41 小時不打烊，深夜依官方公告每 15 分鐘一班補進地圖，時刻是推算的，直達車照原時刻。": "The Airport MRT now runs through New Year’s Eve night on the map. Commuter trains operate for 41 hours straight from 06:00 on 31 Dec. Overnight trains follow the announced 15-minute headway, so their times are estimates. Express trains keep their usual timetable.",
    "機捷 12/31 起深夜改點：晚上 10 點以後的車晚 1～4 分鐘，先照桃園捷運官網的新時刻表更新，12/30 以前照舊。": "The Airport MRT has new late-night times from 31 Dec: trains after 22:00 run 1–4 minutes later. We’ve updated them from the operator’s website. Times through 30 Dec stay the same.",
    "環狀線中和到中原的高架，地圖上分成上下兩層了，兩個方向的列車交會時不再疊在一起。目前先修一般底圖和舊版地景，新地景之後再換。": "The Circular Line viaduct between Zhonghe and Zhongyuan now has two separate levels on the map, so trains in opposite directions no longer overlap when they pass. This covers the standard basemap and the older landscape for now; the new landscape will follow.",
    "App 的行程搭北捷時，不再一直標「可能受影響」：10 月 24 日的颱風舊公告沒有清掉，現在修好了。之後沒寫結束時間的舊公告，過三天而且官方顯示正常營運，就不再影響行程。": "In the app, trips on Taipei Metro no longer always show “May be affected”. An old typhoon notice from October 24 had never been cleared, and that’s fixed. From now on, a notice with no end date stops affecting trips after three days if the operator reports normal service.",
    "地景地圖校正了 27 座地標的位置和造型，像是基隆中正公園觀音像、社子大橋、夢時代摩天輪、桃園機場塔台和高雄展覽館。": "We corrected the position and shape of 27 landmarks on the landscape map, including the Guanyin statue in Keelung’s Zhongzheng Park, Shezi Bridge, the Dream Mall Ferris wheel, the Taoyuan Airport control tower and the Kaohsiung Exhibition Center.",
    "地景地圖的新北大橋搬到正確位置了：斜張橋原本誤放在旁邊的重翠大橋上，現在回到二重疏洪道入口，橋塔和斜索也照實景重做。": "New Taipei Bridge is now in the right place on the landscape map. The cable-stayed bridge had been placed on the neighboring Chongcui Bridge; it’s back at the entrance of the Erchong Floodway, with its tower and cables rebuilt to match the real one.",
    "列車視角做好海風號和山嵐號了：車內照改造後的樣子重做，有靠窗座位、圓桶椅、拱形隔屏和穿孔天花板；車外換上淺青綠和黃綠車身，車頭寫著車名。": "You can now ride the Haifeng and Shanlan in train view. The interiors are rebuilt to match the converted cars, with window seats, tub chairs, arched screens and perforated ceilings. Outside, the trains wear pale teal and yellow-green paint with their names on the front.",
    "海風號改跑新竹到臺中的海線了：地圖現在認得出它，也看得到介紹、收得到章。海風號和山嵐號的車身顏色重新調過，更接近實車，跟車小卡也會寫出車名。": "The Haifeng is now on the Coast Line between Hsinchu and Taichung, and the map recognises it again, with its story and collection stamp. We also reworked the Haifeng and Shanlan paint colours to look closer to the real trains. Their names now appear on the follow card too.",
    "改善部分 iPhone 進列車視角時整頁重新載入、進不去的問題：遇到時會自動接回同一班車，之後這支手機改用省記憶體的方式開，上下車會多等幾秒。": "Improved Ride view on iPhones where the whole page reloaded and never got in. If it happens, you’ll be put back on the same train automatically. After that, your phone uses a mode that needs less memory, so entering and leaving takes a few seconds longer.",
    "地圖上的立體捷運和輕軌列車，會停在月台中間了：一共修正 29 個車站，像是中山國中、機捷三重、淡海輕軌紅樹林、南港、廣慈／奉天宮。": "3D metro and light rail trains on the map now stop at the middle of the platform. We corrected 29 stations, including Zhongshan Junior High School, Sanchong on the Airport MRT, Hongshulin on the Danhai light rail, Nangang and Guangci/Fengtian Temple.",
    "地圖上的車站標記全面整理：捷運轉乘站一站只畫一個圓環，雙色只留給不用出站就能轉乘的站；台鐵、高鐵的圓點對回軌道上，站名不再蓋住圓點。": "Station markers have been tidied up across the map. Each metro interchange now has a single ring, and only stations where you can change lines without exiting get two colors. TRA and THSR markers sit on their tracks, and station names no longer cover the markers.",
    "修正山海號和平原號的列車視角：進出臺北時，旁邊的列車不會再突然跳走。臺北的開車時刻改成山海號 08:05 和 20:05、平原號 08:06 和 20:06。": "Fixed Ride view on the Mountain & Sea and the Plains Explorer: trains beside you no longer jump away as you enter or leave Taipei. They now leave Taipei at 08:05 and 20:05 (Mountain & Sea), and 08:06 and 20:06 (Plains Explorer).",
    "高鐵當天臨時加開的班次，現在會依高鐵官網公告的時刻自動補上，地圖和查詢都看得到。": "Extra high-speed rail trains added on the day are now filled in automatically from the times posted on the THSR website, on the map and in search.",
    "列車視角的沿線街道更熱鬧了：汽機車會停紅燈、等平交道，路邊多了號誌、電線桿和路燈，晚上店家招牌會亮。原本畫成草地的路也補上了。": "The streets outside Ride view are livelier: cars and scooters stop at red lights and level crossings, roads have traffic signals, utility poles and street lamps, and shop signs light up at night. Roads that had been drawn as grass are now filled in.",
    "軌道顯示選「淡化」時，捷運轉乘站也會顯示雙色環。": "Metro interchanges now keep their two-colour rings when Track display is set to Faint.",
    "列車視角的「車外」擴大到台鐵、高鐵、捷運、輕軌和阿里山林鐵：在列車旁邊跟著跑，看得到窗內的座椅和乘客，晚上車燈和窗光也會亮。全線在地下的路線沒有這個視角。": "The “Outside” view in Ride view now covers TRA, high-speed rail, metro, light rail and Alishan Forest Railway trains: travel alongside, see the seats and passengers through the windows, and watch the lights glow at night. Lines that run entirely underground don’t have it.",
    "地圖點車站，多了「到月台坐坐」：坐在月台看列車進出，也能起來散步、換人物、拍照。有站廳的站，還能搭手扶梯走到閘門口。站廳的樣子是示意。": "Tap a station on the map and you can now choose “Sit on the platform”. Watch trains come and go, get up and walk around, switch characters or take photos. At stations with a concourse, ride the escalator to the ticket gates. Concourses are illustrative, not exact replicas.",
    "列車視角的沿線多了四座老站房：山佳、關山、北門驛和舊打狗驛，看得到屋瓦、木板牆和窗格，天黑後窗戶會亮燈。": "Ride view now shows four old station buildings along the line: Shanjia, Guanshan, Beimen and the old Takao Station. You can make out the roof tiles, timber walls and window panes, and the windows light up after dark.",
    "列車視角裡斷在半空的橋都接好了：跨過鐵路的陸橋、交流道匝道和小橋，兩頭都會落到路面，或接上另一座橋。": "Bridges that stopped in mid-air in Ride view are now complete: overpasses across the tracks, interchange ramps and small bridges all come down to the road or join the next bridge at both ends.",
    "修正列車視角：車子開到下一段路時，車內會閃一下、月台也會消失一瞬間，現在會順順地接過去。": "Fixed a flicker in Ride view: when the train moved on to the next stretch of track, the cabin flashed and the platform vanished for an instant. The change is now seamless.",
    "列車視角的光線更像真的太陽：清晨和黃昏，向陽的牆面變暖、背陽的變冷，朝太陽看過去的空氣也會發亮。畫質選「精細」時，還有光束和光暈。": "Light in Ride view now behaves more like real sunlight. At dawn and dusk, walls facing the sun turn warm, walls facing away turn cool, and the air glows toward the sun. With picture quality set to Fine, you also get sunbeams and a soft glow.",
    "列車視角多了「左窗」和「右窗」：坐在車廂窗邊往外看，左右兩側都能選。拖曳可以轉頭看四周，換到別班車也會留在同一側。": "Ride view has two new views, Left window and Right window: sit by the window on either side of the car and look out. Drag to look around, and you stay on the same side when you change trains.",
    "修正手機橫拿看列車視角時，站名、按鈕和小地圖被動態島或瀏海擋住，現在轉向後會自動讓開。": "Fixed Ride view in landscape on phones: station names, buttons and the mini map are no longer covered by the Dynamic Island or notch, and they move clear when you rotate the phone.",
    "列車視角上方的路線、下一站和距離，還有小地圖上的站名，現在也有英文、日文、韓文。": "In Ride view, the route, next stop and distance at the top, and the station names on the mini map, are now in English, Japanese and Korean too.",
    "修正列車視角的道路與高架橋：山邊的路不再整條斜貼在山坡上，樹也不會長在路上或穿過橋面；高架橋的坡順了，在鐵路上方斷掉的橋大多接了回來，並補上沿線漏畫的路。": "Fixed roads and viaducts in Ride view: hillside roads no longer lie tilted against the slope, and trees no longer stand on roads or poke through bridge decks. Viaduct grades are smoother, most bridges that broke off above the railway are joined again, and missing roads beside the line have been added.",
    "列車視角離站後也會播「下一站」，快到站時再播一次。沿線小故事念到一半遇到播報會先停，播完接著念。": "Train view now announces the next station just after departure, and again shortly before arrival. If a trackside story is being read, it pauses for the announcement and then picks up where it left off.",
    "列車視角在單線上遇到對向來車時，對向車會先在有兩條軌道的地方停下來，等你搭的這班車過了再開。": "In train view, when a train comes the other way on a single-track section, it now stops where there are two tracks and waits for your train to pass.",
    "聖誕老人視角多了「車外」：從旁邊看聖誕老人駕著雪橇、兩頭麋鹿在前面跑，可以拉近、轉方向。雪橇前進時不再抖動，停在終點站時雪也會繼續飄。": "Santa view now has an “Outside” view: watch Santa drive the sleigh behind two reindeer, zoom in and look around. The sleigh no longer shakes as it moves, and snow keeps falling when it stops at its last station.",
    "聖誕老人視角裡，前面同一條軌道上有列車時，麋鹿會拉著雪橇從車頂上飛過去；地圖上的雪橇到了地下段也會飛起來讓車。": "In Santa view, when a train is ahead on the same track, the reindeer now fly the sleigh over its roof. On the map, the sleigh also lifts over trains in underground sections.",
    "台鐵的列車視角一進去，旁邊的列車就在該在的位置，不會晚一兩秒才冒出來。": "When you enter train view on TRA lines, nearby trains are already where they should be. They no longer pop in a second or two later.",
    "地景地圖拉近後更細緻：鐵路旁有草地、道碴和立體的鋼軌，捷運、高鐵和文湖線各有自己的軌道樣子；河面、空地、背光山坡和傍晚的顏色也修正了。手機上拉遠看更順，跑不動時會先減少草木。": "The landscape map now holds up close: grass, ballast and raised rails beside the line, with metro, high-speed and Wenhu line tracks each drawn their own way. Colours of rivers, open ground, shaded slopes and dusk are corrected. Zoomed-out views run smoother on phones, and slower phones drop some greenery first.",
    "停駛與事故通知送得更快：全部送完從一小時左右縮短到幾分鐘，台鐵的事故也改成每分鐘看一次官網的路線運行狀態。": "Suspension and incident notifications arrive faster: reaching everyone now takes a few minutes instead of about an hour, and Taiwan Railway’s official line status page is checked every minute.",
    "台鐵軌道照空照圖重新描過：瑞芳、樹林、宜蘭、關山等站並排停靠的兩班車，車角不再碰在一起，站和站之間畫偏的路段也移回正確位置。到站和離站時間不變。": "TRA tracks have been redrawn from aerial photos. Trains stopped side by side at stations such as Ruifang, Shulin, Yilan and Guanshan no longer clip each other's corners, and stretches between stations that sat off position are back where they belong. Arrival and departure times are unchanged.",
    "修正地景地圖拉遠時，台鐵縱貫線基隆到竹南和南迴線的軌道畫得太細，靠山靠海的地方位置也有點偏。": "Fixed the landscape map when zoomed out: TRA's Western Trunk Line between Keelung and Zhunan and the South Link Line were drawn too thin, and sat slightly off position near the hills and coast.",
    "修正列車視角的樹：鐵路和公路隧道上方的山坡，不再露出一條光禿禿的草地；阿里山線開到一半，樹也不會突然變密。": "Fixed the trees in Train view: hillsides above rail and road tunnels no longer show a bare strip of grass, and the woods no longer thicken all at once partway along the Alishan line.",
    "修正列車視角起霧時，遠處的山、樹和大樓變成一片白。現在會慢慢淡進霧裡，天空也一起起霧，傍晚和夜裡的霧跟著變暗。": "Fixed fog in Ride view turning distant hills, trees and buildings flat white. They now fade gently into the mist, the sky fogs over too, and the fog darkens at dusk and at night.",
    "修正列車視角車廂裡的路線圖：集集線、深澳線、內灣線和松山新店線，現在都寫著自己的線名和車站，不再誤標成平溪線或淡水信義線。": "Fixed the route map inside the carriage in Ride view: the Jiji, Shen’ao, Neiwan and Songshan–Xindian lines now show their own names and stations instead of the Pingxi or Tamsui–Xinyi line.",
    "修正地圖上的軌道從地下浮出地面時缺一截的問題：浮洲、南港、關渡、大寮等洞口外，軌道和橋現在會一路接到洞口；浮洲高架道路下的列車，每節車廂也都一樣透明了。": "Fixed tracks that went missing for a stretch on the map where lines come up from underground. Outside the tunnel mouths near Fuzhou, Nangang, Guandu, Daliao and elsewhere, the tracks and bridges now run right up to the entrance. Every car of a train passing under the elevated road at Fuzhou is now equally see-through.",
    "地景地圖和列車視角裡的房子改得更像台灣街景：正面貼磁磚，側面露出水泥或鐵皮，屋頂有水塔和加蓋，七層以上的大樓也換了外牆。": "Buildings on the landscape map and in train view now look more like Taiwan: tiled fronts, bare concrete or metal-clad sides, water tanks and rooftop add-ons, and new facades on blocks of seven storeys or more.",
    "新自強號的列車視角多了「車外」：在列車旁邊跟著跑，可以拉近、轉方向，看得到窗內的乘客、車燈和轉動的車輪，下雨時還有水花。": "Ride view on the EMU3000 Tze-Chiang now has an “Outside” view: travel alongside the train, zoom in and look around to see passengers through the windows, the lights and turning wheels, with spray when it rains.",
    "台鐵列車視角的車內改照這班車的車款：新自強、太魯閣、PP 自強、柴聯自強、莒光和藍皮普快的座椅與內裝都重做過，機捷直達車也是。": "Inside a TRA ride, the cabin now matches the train you are on: seats and interiors were rebuilt for the EMU3000, Taroko, PP and diesel Tze-Chiang, Chu-Kuang and the blue ordinary train, as well as the Airport MRT Express.",
    "列車視角的乘客動作更自然，有人會打瞌睡。用餐時間搭台鐵對號列車，還會看到有人拿著筷子吃便當。": "Passengers in ride view move more naturally, and some doze off. On TRA reserved-seat trains at mealtimes, you may see people eating a boxed meal with chopsticks.",
    "地圖拉近到街區時，列車會加上路線顏色的亮帶，車站也畫在最上層，晚上更好找。捷運轉乘站改成雙色或三色的圓環，一眼看出有哪幾條線。": "Zoomed in to street level, each train now has a bright band in its line color and stations are drawn on top, so both are easier to find at night. Metro transfer stations are now two- or three-color rings that show which lines meet there.",
    "觀看設定的「列車」多了「立體列車編號」。打開後，地圖拉近換成立體列車時，編號會一直掛在車頭上方，點編號就能跟車。": "View settings → Trains has a new switch, 3D train numbers. Turn it on and each train keeps its number above the front car when you zoom in to the 3D trains. Tap a number to follow that train.",
    "電腦首頁的開場影片用最新的建築和軌道全部重錄，增加到十四段。新加入看得到龜山島的宜蘭海岸，還有下雨的文湖線和基隆港。": "I re-recorded every opening clip on the desktop home page with the latest buildings and tracks, and there are now fourteen. New ones show the Yilan coast with Guishan Island in view, and the Wenhu Line and Keelung Harbor in the rain.",
    "電腦首頁的開場：瀏覽器擋住聲音時，按一下就先播放音樂，再按一次才進地圖。地圖還沒好就按，也會馬上有聲音。": "Home page opening on computers: if your browser blocks sound, the first press starts the music and the second enters the map. Pressing before the map is ready also starts the music right away.",
    "電腦首頁的開場畫面重新錄成十二段。多數先從空中看到列車，再換成坐在車上看沿線風景，也配上新的旅行音樂。": "I re-recorded the desktop opening scene as twelve clips. Most start with a train seen from the air, then move on board to watch the scenery, with new travel music.",
    "跟車遇到雷達有回波、但附近雨量站和氣象站都沒下雨時，畫面不再下雨": "While following a train, rain is no longer shown when the radar sees echoes but nearby rain gauges and weather stations report no rain",
    "台鐵列車在站內停下讓車時，會先確認真的有車要交會或通過；沒有就不停，讓完就開走。": "When a TRA train stops in a station to let another one by, the map now checks that a train is really due to meet or pass it. If not, it keeps going, and once the other train has cleared, it leaves.",
    "補上台鐵聖誕和元旦期間追加的 10 班自強號，日期是 12/24 到 1/4。": "Added 10 more Tze-Chiang Limited Express trains that TRA is running over Christmas and New Year, from 12/24 to 1/4.",
    "開啟聖誕換裝時，精武、五權、木柵等 11 座車站的花圈不再卡在鐵軌中間": "With Christmas outfits on, wreaths at 11 stations, including Jingwu, Wuquan and Muzha, no longer hang in the middle of the tracks",
    "手機或平板跑不動列車視角時，自動畫質會直接換成「輕量」，下次搭車起比較順。想維持原本的畫面，可以自己選畫質。": "When Train view struggles on a phone or tablet, Auto graphics now switches straight to Light, so it runs smoother from your next ride. To keep the previous look, pick a graphics level yourself.",
    "修正地景地圖有些大樓的窗戶在鏡頭移動時一直閃：兩棟建築的外牆疊在同一個位置時，不再互相搶著顯示。": "Fixed flickering windows on some buildings in the landscape map. When two buildings share the same outer wall, they no longer compete to be drawn as the view moves.",
    "地景地圖拉近時，樹不再突然換一個樣子：枝葉會慢慢長出來，遠近交界的樹色也調得更接近。": "Trees on the landscape map no longer change shape all at once as you zoom in. Branches and leaves now grow in gradually, and the colors of near and distant trees match more closely.",
    "阿里山一帶的樹改照官方林相種：祝山線兩旁多半是針葉林，對高岳到祝山之間有一段闊葉林。列車視角和地景地圖都看得到。": "Trees around Alishan now follow the official forest survey. Most of the Zhushan Line runs through conifer forest, with a stretch of broadleaf forest between Duigaoyue and Zhushan. You can see it in both the train view and the landscape map.",
    "台鐵的列車視角加上號誌機，紅、黃、綠燈依前方列車的位置變化。北捷改在道岔旁畫鎖定燈，文湖線是四燈號誌機，並拿掉隧道裡畫錯的號誌。": "Train view on TRA lines now has signals, with red, yellow and green lights that follow the trains ahead. Taipei Metro now shows lock lamps beside its track switches and four-light signals on the Wenhu Line. Incorrect signals in the tunnels are gone.",
    "iPhone App 的列車視角，手機開靜音時也聽得到車聲。": "Ride view in the iPhone app now plays train sounds even when your phone is on silent.",
    "台鐵的列車視角改放在臺南實地錄的車聲，出發、行駛、進站和會車各有不同的聲音。車尾視角拿掉儀表，直接看後方的軌道。": "TRA trains in Ride view now play sounds I recorded trackside in Tainan, with different sound for departing, running, arriving and passing trains. The rear view no longer shows a dashboard, just the track behind you.",
    "新增「回報事故」：從「更多」回報列車事故、旅客衝突等狀況，會依你的位置先填好車次或車站，標在地圖上並寫明是旅客回報。收到後會自動查官方公告與新聞。": "New “Report an incident”: report a train accident, a conflict between passengers and more from “More”. Your train or station is filled in from your location. It appears on the map, marked as a passenger report, and official notices and news are then checked automatically.",
    "新增「列車視角」：點一班車，再按「列車視角」，就能坐上那班車看沿線風景，位置和地圖上相同。按「回地圖」會繼續跟著同一班車。": "New Train view: tap a train, then Train view, to ride it and watch the scenery from the same position as on the map. Back to map keeps following the same train.",
    "坐在列車上看到的對向車和待避車，就是地圖上那幾班；旁邊有車時，會走在另一條軌道上。": "The oncoming and waiting trains you see from the train are the same ones on the map, and a train beside you runs on a different track.",
    "列車視角的車內和月台，照實車、實站的樣子重做。乘客人數會隨車型和時段變化，月台上也有候車的人。": "Train view interiors and platforms are rebuilt to match the real trains and stations. Passenger numbers vary with the train type and time of day, and people wait on the platforms.",
    "隱私權政策更新：寫明 App 用 AR 把模型放到桌上時會開相機，影像只在你的裝置上處理，不會錄影、保存或上傳；打開「回報成果通知」時會存這支手機的推播代碼，關掉後刪除。": "Privacy Policy updated: placing models on your table in AR in the app uses the camera. Images are processed only on your device and are not recorded, stored or uploaded. Turning on Report result notifications stores this phone’s push token, which is deleted after you turn it off.",
    "列車視角的雨水改成一顆一顆落在玻璃上，會被雨刷刷掉，也會跟著車速往後流。各款列車的雨刷也照實車重做。": "In Train view, raindrops now land on the glass one by one, get wiped away, and stream back as the train speeds up. Wipers were rebuilt to match each real train.",
    "台鐵列車的進站股道、待避和單線交會更接近實際情況，兩班車疊在一起的情形變少。": "TRA trains now use more realistic tracks when entering stations, waiting to be passed, and meeting on single track, so fewer trains overlap.",
    "列車視角會依裝置速度自動調整畫質。想自己選，可以打開「行程」的「跟車設定」，有精細、標準、順暢和輕量四種。": "Train view now adjusts its graphics to suit your device. To choose for yourself, open Trip, then Controls, and pick High, Standard, Steady or Light.",
    "改善台鐵列車在嘉義進站時的車距，並依最近的行車回報，修正南靖附近快車已通過卻仍顯示在區間車後方的情形。": "Improved train spacing on the approach to Chiayi. Recent train reports now help correct cases near Nanjing where an express still appeared behind a local train after passing it.",
    "新竹站遇到終到列車延遲回報時，剛發車的列車會先確認股道是否空著，減少兩車重疊的情形。": "When an arriving train reports its position late at Hsinchu, departing trains now check for a free track to avoid overlapping.",
    "台鐵即時位置一次修正好幾站時，列車視角會提早淡出舊畫面。桌機放大字級時，時鐘和站牌也有更多間距。": "The train view fades out sooner when a live TRA position update skips several stations. On desktop, large text now leaves more space between the clock and station sign.",
    "桌機版的音樂按鈕移到時鐘左邊，更新列車狀態時按鈕會留在原位。": "The desktop music button now sits to the left of the clock and stays put when train status updates.",
    "剛打開地圖時，改善台鐵列車在大林、和平、大肚等站附近重疊的情形。": "TRA trains are less likely to overlap near Dalin, Heping and Dadu when you first open the map.",
    "補上瑞芳站的轉線路徑，改善部分列車剛出發或接近新竹站時的重疊": "Added routes through Ruifang and reduced overlaps as trains depart or approach Hsinchu.",
    "打開地圖時，台鐵會一起核對多班車的進出站路線，改善瑞芳、宜蘭、七堵等站的列車重疊": "When the map opens, it checks how TRA trains enter and leave each station together. This reduces overlapping trains at Ruifang, Yilan, Qidu and other stations.",
    "改善金崙、北新竹和美術館附近的台鐵列車重疊，也修正頁面載入時按「更多」沒反應的問題": "Reduced overlap between TRA trains near Jinlun, North Hsinchu and Museum of Fine Arts. The More button now responds while the page loads.",
    "改善樹林站始發、終到和通過列車的月台安排，也讓從六家方向進新竹站的列車能分股進站": "Improved platform assignments at Shulin for trains starting, terminating or passing through. Trains arriving at Hsinchu from Liujia can now use a separate track.",
    "即時地圖校正時間或回到前景時，台鐵列車也會一起更新行車位置，減少等候中的列車突然往前跳。": "When the live map adjusts its clock or you return to the tab, TRA positions update at the same time so waiting trains are less likely to jump ahead.",
    "補上龜山、竹南的待避路線，改善新竹、彰化及桃園附近多班列車共用月台時的位置": "Added passing tracks at Guishan and Zhunan and improved train positions near shared platforms around Hsinchu, Changhua and Taoyuan.",
    "打開地圖時只有一筆台鐵回報，也會核對單線會車與同站出發的先後，並改善永康附近的待避": "Even with just one TRA update when you open the map, trains now take turns on single tracks and leave stations in order. We also improved passing near Yongkang.",
    "台鐵已回報列車通過下一站時，地圖會核對前後車的股道和位置，減少列車還留在前一站附近的情形": "Once TRA reports a train past the next station, the map checks nearby trains and their tracks so the train is less likely to linger at the previous station.",
    "打開地圖時，台鐵會參考最近幾分鐘的行車回報，確認共用股道上兩班車的先後順序": "When you open the map, recent TRA reports help determine which train entered a shared track first.",
    "補上龜山、頭城、南靖站的台鐵待避路線，也改善路竹、九曲堂附近快車被前車擋住太久的情形": "TRA trains can now use passing tracks at Guishan, Toucheng and Nanjing. Express trains also spend less time behind slower trains near Luzhu and Jiuqutang.",
    "補上白沙屯、中壢和桃園等站的台鐵股道與渡線，也修正東竹附近快車被慢車擋住、比實際晚到的情形": "TRA trains can now use separate tracks at Baishatun, Zhongli, Taoyuan and other stations, and express trains near Dongzhu no longer get stuck behind a slower train in the simulation.",
    "台鐵列車收到仍在站內的回報時會留在月台，前車還沒離開共用股道時，後車也會繼續等候": "TRA trains stay at the platform when reported at the station. Following trains wait until the track ahead clears.",
    "台鐵會用校正懸賞的錄程估計進站時間，長時間停靠也會檢查其他列車進出月台的路線。即時位置大幅變動時，車窗會短暫提示，再從更新後的位置接續。": "TRA platform checks now use calibration rides to estimate arrivals and account for other trains passing during long stops. When a large position correction arrives, the train view briefly shows a notice before resuming at the updated location.",
    "台鐵列車會提早確認前方幾站的通行順序，始發車也會避開已有列車的月台，減少車身重疊": "TRA trains now check which train should go first several stations ahead. Departing trains also look for an unoccupied platform to reduce overlaps.",
    "台鐵列車遇到誤點時，會在發車前重新確認待避順序，減少快車追上前車時車身重疊的情形": "When TRA trains run late, the map rechecks which train should leave first to reduce overlaps as faster trains catch up.",
    "台鐵立體列車保留原本的車寬，遇到誤點也會提前調整進站股道，減少交會或待避時車身互相穿過的情形": "TRA trains keep their original width in 3D. When trains run late, the map also adjusts platform tracks in advance to reduce overlaps as trains meet or pass.",
    "調大網站字級時，音樂播放器的標題和歌名也會跟著放大。": "Increasing the site’s text size now also enlarges the music player heading and song title.",
    "台鐵列車等候前車時，即使在地圖和列車視角間切換，也會繼續等候。關閉地圖車聲或把音量調到零，車聲就會停止。": "If a TRA train is waiting for the train ahead to move on, it keeps waiting when you switch between the map and train view. Train sounds on the map now stop when you turn them off or set the volume to zero.",
    "故事朗讀時，切歌或開啟配樂也會自動降低音量。回放台鐵列車時，列車待避後趕回進度，仍會在沿途停靠站短暫停留。": "When a story is playing, music stays quieter even if you start it or change tracks. In TRA replays, trains still pause at scheduled stops as they catch up after letting another train pass.",
    "在列車視角打開「行程」，可以分開調整語音、音樂和車聲，換車也會記住音量。電腦版恢復用滑鼠左鍵拖曳轉頭。": "Open Trip in train view to adjust voice, music and train sounds separately. Your levels carry over to the next train. On desktop, drag with the left mouse button to look around again.",
    "台鐵列車視角調低了風聲和馬達聲，現在更容易聽見車輪沿著鋼軌滾動、成對通過接縫的聲音。": "Wind and motor sounds are quieter on TRA trains, so you can hear the wheels rolling and the paired clicks as they cross rail joints.",
    "找到聖誕老人後，點「聖誕老人視角」就能坐上雪橇，跟著兩頭麋鹿沿鐵道看風景。": "Find Santa and tap “Santa’s view” to ride the sleigh behind two reindeer along the railway.",
    "從列車看出去，枋寮等台鐵車站多了站房和旁邊的股道，月台下方也補上了支撐。": "From the train, you can now see station buildings and adjacent tracks at Fangliao and other TRA stations. The platforms also have supports underneath.",
    "列車視角減少了晴天和多雲時的霧感，修好部分高鐵和台鐵隧道裡突然消失的對向軌道。行程選單也換上地圖的配色。": "Train view now has less haze on clear and cloudy days. Opposite tracks no longer vanish in several high-speed rail and TRA tunnels. The trip menu uses the map colors.",
    "開啟或關閉列車放空時，車內螢幕會繼續顯示正在播放的歌名，換歌後才更新。": "When you turn auto ride on or off, the screen on board keeps showing the current song until the next one plays.",
    "列車視角的控制列旁多了「列車放空」：按下後畫面只留風景，點一下叫回按鈕，換車時淡出淡入，不再跳回地圖。掛超過 20 分鐘，也會繼續換下一班。": "Ride view now has an “Auto ride” button beside the controls. The screen clears to just the scenery, a tap brings the buttons back, and changing trains fades out and in instead of jumping to the map. It also keeps changing trains after 20 minutes.",
    "文湖線列車進出松山機場站時，站名不再被車牌擋住，點站名就能看班次": "The Songshan Airport station name stays clear of train labels as Wenhu Line trains arrive and depart. Tap the station name for departures.",
    "點時鐘旁的音符就能開啟播放器，查看曲名、換歌和調音量。有通行證還能點歌、回上一首和設定睡眠定時。展開列車資訊時，日文歌詞和繁中翻譯會移到空白處": "Tap the music note next to the clock to see the track title, skip a track or adjust the volume. With a Pass, you can also pick a track, go back to the previous one and set a sleep timer. When you expand train details, the Japanese lyrics and Traditional Chinese translation move out of the way so you can still read them.",
    "修正列車進出竹北、高雄國際機場和桃園機場第二航廈時，地圖上站名有時會消失的問題": "Station names at Zhubei, Kaohsiung International Airport and Taoyuan Airport Terminal 2 now stay visible on the map as trains arrive and depart.",
    "北捷跨年夜搭車跨過凌晨四點時，列車視角的行程會接到真正的終點，途中也能往回跳站": "On New Year’s Eve, Taipei Metro rides now continue past 4 a.m. to the final stop. You can also jump back to earlier stops.",
    "通行證配樂新增「日文人聲」9 首和「旅途器樂」11 首，共 20 首。聽日文歌時，日文歌詞和繁中翻譯會跟著歌聲逐句顯示": "The Pass adds 20 tracks across two playlists, Japanese Vocals (9 songs) and Travel Instrumentals (11 tracks). As you listen to the Japanese songs, the lyrics and their Traditional Chinese translations appear line by line.",
    "明圖更容易看清河流和鄉鎮，暗圖減少光暈，衛星圖加深軌道外框。放大地圖時，捷運站名會分批出現，點共站的「台」「高」標記就能分別看班次": "Rivers and towns are clearer on the light map. The dark map has softer glows, and tracks have darker outlines on satellite imagery. As you zoom in, metro station names appear in stages. Tap the TRA or HSR badge at shared stations to see departures.",
    "放大地圖後，各線車牌會在車號旁標出終點首字，像是「蘆、迴、南」。新竹和新左營這類首字相同的台鐵終點會寫全名，點車牌也能看完整站名": "On the Chinese map, zoom in to see the first character of each destination beside the train number. TRA destinations with the same first character, such as Hsinchu and Xinzuoying, appear in full. Tap a train to see its destination.",
    "列車視角新增車頭風景，能拖曳行程、跳站、調速、隨機換車，也能切換天氣和控制故事。到「更多」挑選 20 段推薦路程，上車先聽一句介紹，也能讓列車放空自動換車。": "Ride at the front, drag the timeline, jump to a stop or switch trains. Adjust speed, weather and stories. Choose from 20 scenic rides in More, each opening with a short spoken intro, or let Auto ride switch trains for you.",
    "放大地圖後，中和新蘆線的車牌會在車號旁顯示終點，還沒到大橋頭就能看出是往蘆洲還是迴龍": "Zoom in to see each Zhonghe–Xinlu Line train’s destination beside its number. You can tell whether it’s going to Luzhou or Huilong before it reaches Daqiaotou.",
    "播放音樂時，列車視角裡的乘客不再跟著搖擺。": "Passengers in Train view no longer sway to the music.",
    "修正列車視角偶爾漏播到站提示、隧道內透出天空的問題，並減少換段時重複載入的街景。": "Train view now plays arrival announcements more reliably, fixes gaps in tunnels that showed the sky, and reloads less scenery between sections.",
    "台鐵、高鐵、阿里山林鐵和各地捷運、輕軌也能搭了。點選地圖上的列車，再按「列車視角」就能沿途看風景。": "Train view now covers Taiwan Railways, High Speed Rail, Alishan Forest Railway, metro and light rail. Tap a train, then “Train view” to enjoy the scenery.",
    "台北捷運新增「列車視角」。點一班車就能從車上看沿線風景，按「回地圖」可繼續跟著同一班車。畫面為模擬示意。": "Try “Train view” on Taipei Metro. Tap “Back to map” to keep following the same train.",
    "修正立體地圖上台鐵列車在玉里站待避時，跟稍後進站的列車停在同一股軌道：現在會先排到空的股道": "Fixed a TRA train waiting at Yuli Station on the 3D map sharing a track with another train arriving shortly after. It is now assigned to a free track first.",
    "我重新估算了立體地圖上七座短隧道內的鐵軌高度，也調整了進出隧道的坡度": "I recalculated the track height inside seven short tunnels on the 3D map and adjusted the slopes at both ends.",
    "北捷跨年備案班表：官方公告 12/31 早上 6 點到 1/1 午夜 24 點連續 42 小時不收班（新北投、小碧潭支線除外），網站沒有即時資料時，整夜也會有車": "Taipei Metro New Year’s Eve fallback timetable: the operator announced 42 hours of non-stop service from 06:00 on 31 Dec to 24:00 on 1 Jan (Xinbeitou and Xiaobitan branches excepted). When the site has no live data it now shows trains all night.",
    "台鐵元旦連假班表已排到 2027/1/1，連 12/31 跨年散場後、1/1 凌晨加開的 28 班車也在地圖上": "The TRA timetable now runs through 1 Jan 2027, including the 28 extra trains after the New Year’s Eve crowds leave in the early hours of 1 Jan.",
    "點車站打開看板，站名旁多了台語念法的標籤，按一下播放教育部《臺灣台語常用詞辭典》的真人錄音；台鐵、高鐵、捷運、輕軌與林鐵共收錄五百多站，辭典沒有的站不顯示": "Open a station board and the station's Taiwanese (Taigi) name now sits next to the title; tap it to hear the recording from the Ministry of Education's Taiwanese dictionary. Over 500 stations across TRA, high speed rail, metro, light rail and the Alishan Forest Railway are covered; stations the dictionary does not list show no label",
    "12/20 臺北馬拉松當天，北捷各主線提前清晨 5 點起陸續發車，地圖上 5 點就有車；新北投、小碧潭支線仍 6 點開始，6 點後照原本假日班表": "On 20 Dec, the day of the Taipei Marathon, Taipei Metro’s main lines start running from 5 a.m. on that morning, so trains already show on the map from 5. The Xinbeitou and Xiaobitan branches still start at 6, and after 6 the usual holiday timetable resumes.",
    "修正立體地圖上兩處對向列車會車時車身互相穿過：臺南地下化南端出口兩股靠得太近，現在把北上那股往外移開；成功—追分之間被排在同一股的兩班車，現在各走各的股道": "Fixed two places in the 3D map where trains meeting in opposite directions passed through each other. The two tracks at the south exit of the Tainan underground section were too close together, so the northbound track has been moved outward; and two trains between Chenggong and Zhuifen that had been assigned to the same track now each use their own track",
    "修正地景地圖的隧道口：山坡不再塞住洞口，鐵軌會接進洞裡；浮洲高架道路下經過的列車，車廂也不再一節透明一節不透明": "Fixed tunnel entrances on the landscape map: hillsides no longer block the tunnel mouths, and the tracks now lead into the tunnels. Trains passing under the elevated road at Fuzhou no longer show one car see-through and the next solid",
    "修正台鐵汐科站的列車停到月台外：官方座標偏離月台約 300 公尺，改用實際月台位置後，停靠與通過的列車都走在對的地方": "Fixed TRA trains at Xike stopping beyond the platform: the official coordinates were about 300 m off, so the map now uses the actual platform position for trains that stop or pass through",
    "修正自製的阿里山林鐵列車開到沼平、對高岳、祝山時偏離軌道：現在整趟貼著實際股道跑，也會在阿里山站折返": "Fixed custom Alishan Forest Railway trains leaving the tracks on trips to Zhaoping, Duigaoyue and Zhushan: they now follow the actual tracks all the way and reverse at Alishan",
    "隱私權政策更新：下一版 App 的「搭乘紀錄」會一起列出你錄過的校正懸賞，用的是你已經上傳的錄程，不會多蒐集資料": "Privacy Policy updated: in the next app version, “Rides taken” will also list the calibration bounties you have recorded, using the trips you already uploaded. No extra data is collected",
    "隱私權政策更新：寫明 App 2.1.6 起的「搭乘紀錄」只存在你的手機上，不會上傳也不會同步到帳號，可以逐筆刪除或全部清除": "Privacy Policy updated: the app’s “Rides taken” list (from version 2.1.6) is stored only on your phone. It is not uploaded or synced to your account, and you can delete entries one by one or clear them all",
    "修正新地景三處畫面：轉動鏡頭時台北 101 底座不再閃動，拉近看列車的聖誕裝飾不再破碎，列車也不再穿過車站前的聖誕樹": "Fixed three visuals in the new Landscape view: the base of Taipei 101 no longer flickers as you rotate, trains’ Christmas outfits stay intact when you zoom in, and trains no longer pass through the Christmas trees outside stations.",
    "在誤點 5 分以上的台鐵車上用 App 錄行程，誤點那段的島民點數 ×2（算在每天 500 點內）；印章簿新增「誤點救援章」，蓋滿 5 格送限定車「EMU900 救援綠」": "Record a trip in the app on a TRA train running 5+ minutes late and the late stretch earns 2× Islander Points (within the 500-a-day cap). New stamp set “Delay Rescue stamps”: fill all 5 to get the limited train “EMU900 Rescue Green”.",
    "「軌島的一天」每家鐵道有自己的曲子了：台鐵藍調、高鐵快板、北捷小調、林鐵圓舞曲；清晨深夜慢一點、中午升調，車越多伴奏越熱鬧": "“A Day on Rail Island” (Chinese only): each railway now plays its own tune: blues for TRA, an up-tempo number for THSR, a minor key for Taipei Metro and a waltz for the Alishan Forest Railway. The music slows down in the early morning and late at night, moves up a key around midday, and the backing gets fuller when more trains are running.",
    "聖誕老人雪橇在站上休息的時間縮短：平常停 5～10 分鐘就再出發，平安夜晚上到聖誕清晨只停 3～5 分鐘，一天跑的趟數變多，在地圖上比較容易遇到": "The Santa sleigh now rests at stations for less time: 5–10 minutes on normal days and 3–5 minutes from Christmas Eve night to Christmas morning, so it makes more trips a day and is easier to catch on the map.",
    "聖誕老人雪橇會讓車了：同一股道有列車靠近時，麋鹿拉著雪橇飛到電車線上方，等車過去再降落；停在站上有車進來也一樣（地下段照舊貼著軌道）": "The Santa sleigh now makes way for trains: when a train comes along the same track, the reindeer lift the sleigh above the overhead wires and land once it has passed, also while resting at a station (underground it stays on the rails)",
    "修正機場捷運長庚醫院等中途站的即時看板：倒數改照官方表定發車時刻，普通車不再比官網早 2～3 分鐘": "Fixed the Airport MRT boards at intermediate stations such as Chang Gung Memorial Hospital: countdowns now follow the official departure times, so local trains no longer show 2–3 minutes early",
    "高鐵列車在地圖上的位置更接近真車：起步與進站的快慢改用校正懸賞的高鐵錄程重算（謝謝幫忙錄程的島民）": "High-speed rail trains now sit closer to their real positions on the map: acceleration and braking were recalculated from riders' calibration-bounty HSR recordings (thanks to every Islander who recorded a trip)",
    "隱私權政策更新：寫明錄校正懸賞時，台鐵列車的位置會即時用在公開地圖上（乘客回報），以及「正在看」與回報提醒的匿名計數；兌換品補上換裝": "Privacy Policy updated: it now explains that while you record a Calibration bounty trip on a TRA train, the train’s position is used live on the public map (rider reports), covers the anonymous counts of viewers and reporting prompts, and lists outfits among redeemed items",
    "聖誕季 12/1～1/6，麋鹿拉著聖誕老人的雪橇在台鐵路線上跑。按地圖上的「找聖誕老人」就能跟過去，休息時會告訴你下一趟幾點從哪出發；同一時間大家看到的是同一台": "Christmas season (Dec 1–Jan 6): a reindeer-drawn Santa sleigh runs on TRA lines. Tap Find Santa on the map to follow it; while it rests, you’ll see when and where it leaves next. Everyone sees the same sleigh at the same time.",
    "車庫新增聖誕換裝：台鐵、捷運、高鐵、林鐵的列車與車站共 8 項，各 100 點，每年 12/1～1/6 在車庫和地圖上自動穿上、可在車庫關掉；聖誕燈光列車 150 點": "New Christmas outfits in the garage: 8 items for TRA, Metro, High Speed Rail and Forest Railway trains and stations, 100 points each, plus the Christmas Light Train for 150. Worn automatically every Dec 1–Jan 6; turn them off in the garage",
    "電腦開場載入地圖時更省記憶體。換片後進站，台北車站周邊的街景也能更早出現": "The desktop opening uses less memory as the map loads. When you enter after the film changes, the streets around Taipei Main Station appear sooner.",
    "看一趟": "Watch",
    "表定重播": "Timetable replay",
    "換方向": "Reverse",
    "跟隨": "Follow",
    "繼續": "Resume",
    "準備中": "Loading",
    "結束觀賞，回到原畫面": "End playback and return to the previous view",
    "新地景裡的山林更有層次，路肩和鐵道邊坡融入地面，遠山與海平線也會隨晨昏變色": "Wooded hills have more depth, roads and rail embankments blend into the terrain, and distant mountains and the horizon change color at dawn and dusk.",
    "多良海邊的沙灘和海面接得更自然，近岸能看到一波波白浪推向岸邊": "Waves now roll toward the shore at Duoliang, with a smoother transition between the beach and the sea.",
    "在多良、牡丹、鹿野的鐵道攝影點按「看一趟」，就能看列車駛過，還能重播、換方向或接著跟車": "Tap “Watch” at the railway photo spots in Duoliang, Mudan or Luye to see a train pass by. Replay it, watch a train going the other way or follow the train as it continues.",
    "鐵道攝影點會依螢幕直橫調整取景，多良月台不再擋住列車。在原機位分享連結，也會記住看到哪一秒、是否暫停": "Railway photo spots adapt to portrait and landscape screens. Trains are visible past the platforms at Duoliang. Sharing from a preset view keeps the exact second and pause state.",
    "新地景裡，車身和車窗會隨日照和視角變化。手機近看草地和溪水更細緻，開啟極簡或放空一會兒後會淡出路牌和地名，保留站名": "In the new Landscape view, sunlight and viewing angle change how trains and windows shine. Phones show more detail in grass and rivers. Minimal mode and idle Ambient mode fade out road and place labels while keeping station names.",
    "換過開場影片後，按鍵進站的光圈更快打開。地圖靜止時，台北車站的新地景也能完成載入檢查": "After the opening film changes, the iris opens sooner when you press a key. The new Taipei Main Station scenery also finishes its loading check when the map is still.",
    "在電腦看開場影片時，台北車站的新地景會提早備妥，進站更快，載入時也更省記憶體": "On desktop, the new Taipei Main Station scenery gets ready while the opening film plays, so you can enter sooner and loading uses less memory.",
    "電腦首頁播放開場影片時，新地景只載入起點附近需要的地圖。台北車站的建物和遠景分批準備，降低開場的記憶體用量": "When the opening film plays on desktop, the new Landscape map loads just the area around your starting point. Buildings and distant scenery at Taipei Main Station are prepared in batches to reduce memory use during the opening.",
    "在台北車站等地停下來看列車時，底圖會減少重畫。新地景繪圖時用的記憶體也更少，移到別處後會釋放舊地景資料": "When you stop to watch trains at places like Taipei Main Station, the base map redraws less often. The new Landscape map uses less memory for rendering and frees data from areas you leave behind.",
    "新頁面「軌島的一天」：台鐵、高鐵、各捷運與林鐵一天的所有列車，用地圖、時空圖、運行圖、圓環與 12 站時鐘來看，列車停靠就響一聲；從頁尾或「更多」進去": "New page “A Day on Rail Island” (Chinese only): every TRA, High Speed Rail, metro and Alishan Forest Railway train of one day as a map, space-time view, timetable chart, ring and 12 station clocks, with a chime at every stop. Open it from the footer or More.",
    "電腦版新地景：列車開到樹後面時會被樹擋住、半透明透出來；跟車時樹不再忽多忽少、換樣子，建物與樹的陰影也不再閃動": "On computers, the new Landscape map now hides trains behind trees, showing them see-through; while following a train, trees no longer pop in and out or change shape, and building and tree shadows no longer flicker.",
    "沿線小故事：隨機跟隨或拖時間跳到一段中間時，車開出這一段前念不完的故事先跳過，不會一路落在車子後面": "Trackside stories: when you jump into the middle of a stretch (random follow or dragging the clock), a story that can't finish before the train leaves that stretch is skipped, so narration no longer falls behind the train.",
    "電腦版跟車停靠時，站名牌改到地圖上方中間，不再被左邊的列車資訊卡蓋住": "On computers, when the train you follow stops, the station name plate now sits at the top center of the map instead of hiding behind the train card on the left.",
    "打錯網址時會看到「找不到這一頁」，iPhone 不會再跳出要不要下載的詢問": "Mistyped addresses now show a “page not found” page instead of asking iPhone users to download a file.",
    "印章簿新增「台鐵支線五章」：在平溪、深澳、內灣、六家、集集線錄行程各蓋一章，蓋滿送限定車 CK101 蒸汽機車；車庫新場景「新春老街」1/20～2/14 限時兌換": "New stamp set \"Five TRA branch lines\" (Pingxi, Shen'ao, Neiwan, Liujia, Jiji): record a trip on each to fill it and get the limited CK101 steam locomotive. New garage scene \"Lunar New Year Street\", 1/20–2/14 only",
    "新地景的房屋更貼近各地實際的樣子：樓層高矮改照建築高度資料，鄉鎮的市區不再整片都是大樓；屋頂改照衛星影像上色，看得到藍、紅、綠的屋頂": "Buildings on the new Landscape map look more like the real places: floor counts now follow building-height data, so town centers are no longer packed with mid-rise blocks, and roofs take their colors from satellite imagery, so blue, red and green roofs show up",
    "沿線小故事可以換念故事的聲音：「更多 → 語言」的「朗讀聲音」每種語言四個，預設免費、換別的要通行證；念到一半換語言或聲音，會從正在念的那句接著念": "Trackside stories can now be read in a different voice: Narration voice under More → Language offers four voices per language; the default is free and the others need the Pass. If you change the language or voice mid-story, it carries on from the sentence being read",
    "立體地形載得更快：每次只下載需要的一小段，不再整片 8 MB 重抓；手機網路慢時飛到阿里山這類山區，地面更快貼回正確高度": "3D terrain loads faster: each read now downloads only the small part it needs instead of re-fetching a whole 8 MB file. On a slow mobile connection, flying to mountains such as Alishan settles onto the correct ground height sooner",
    "新地景拉近或開進山區時，鏡頭不再鑽進山裡；導覽飛到阿里山這類山上，等細的地形載到後畫面中心會貼回地面": "On the new Landscape map, the camera no longer dives into mountains when you zoom in or travel into the hills; when a guided tour lands on a mountain such as Alishan, the view centre settles back onto the ground once the detailed terrain loads",
    "手機網頁新地景更順：晚上車站與地標的燈光合在一起畫、畫面外的大樓不再重畫；開頭偶爾誤判跑不動時，會先重量一次再決定要不要換回舊地景": "The new Landscape map runs more smoothly in phone browsers: station and landmark lights at night are drawn together and buildings outside the view are no longer redrawn; if the first check wrongly decides your phone is too slow, it measures again before switching back to the old landscape",
    "沿線小故事換朗讀語言時，先用新的語言念一句試聽；正在念的故事會先停住，試聽完再接著念": "When you change the narration language for Trackside stories, a short sample is read in the new language first; a story being read pauses and then carries on.",
    "帳號刪除頁在標題下寫明適用的 App：Google Play 與 App Store 上的 App 名稱和開發人員名稱": "The account deletion page now states which app it covers, with the app and developer names as listed on Google Play and the App Store.",
    "12/1～12/14 在海線、內灣線、六家線、集集線、平溪線、深澳線錄行程，島民點數加倍": "Dec 1–14: Islander Points are doubled for trips recorded on the Coast Line and the Neiwan, Liujia, Jiji, Pingxi and Shen'ao lines",
    "台鐵站間行駛曲線用到 11/28 的校正懸賞錄程重算，從 185 條增加到 201 條，北迴線新城站前後也開始照真車來推（謝謝幫忙錄程的島民）": "TRA station-to-station running curves were recalculated with calibration-bounty recordings up to 11/28, growing from 185 to 201; trains around Xincheng on the North-Link Line now follow real runs too (thanks to everyone who recorded)",
    "沿線小故事加了「朗讀音量」，念故事的聲音可以跟背景音樂分開調大小；在「觀看」→「畫面」的「沿線小故事」下面，故事開著時「配樂情境」裡也調得到": "Trackside stories now have a Narration volume, so the reading voice can be set louder or softer separately from the background music: find it under Trackside stories in View → Display, and also in Soundtrack while stories are on.",
    "沿線小故事換朗讀語言時，正在念的那一則會念完，下一則才換成新語言，不再中斷重來": "Changing the narration language for Trackside stories no longer restarts the story being read: it finishes in the original language, and the next story uses the new one.",
    "機捷指南的各站末班改成只算開到終點站的車；只開到機場第一／第二航廈站的晚班車另外標出到哪一站": "The Taoyuan Airport MRT guide now gives each station's last train as the last one running to the end of the line; later trains that only go to Airport Terminal 1 or 2 are listed separately with where they end.",
    "帳號刪除頁補上 App 內的刪除步驟、無法登入時改用 Email 申請，以及只刪除部分資料、保留帳號的申請方式": "The account deletion page now explains how to delete in the app, how to request deletion by email if you can't sign in, and how to delete only some data while keeping your account.",
    "台鐵富里站同時有三班車時，停下來等對向車的列車改停到空著的那一股，不再和通過的對向車疊在同一條軌道": "When three TRA trains are at Fuli Station at once, the train that stops to wait for an opposing train now uses the empty track, so it no longer overlaps the passing train on one track",
    "省電模式跟車時真的降到約 30 格；新地景跟車與放空最多約 60 格，高更新率螢幕不再每秒畫到 120 格": "Power saving mode now really drops to about 30 fps while following a train. On the new Landscape map, following and ambient mode are capped at about 60 fps, so high-refresh screens no longer draw 120 frames a second",
    "沿線小故事有英文、日文、韓文版了；「更多」→「語言」下面可以分開選念故事的語言和字幕的語言，例如中文介面聽日文、看英文字幕": "Trackside stories now come in English, Japanese and Korean. Under More → Language you can choose the narration and caption languages separately, for example a Chinese interface with Japanese narration and English captions.",
    "臺中捷運烏日站不再標成台鐵烏日站的轉乘站；中捷說明這站不能轉乘雙鐵，綠線轉台鐵請到松竹、大慶或高鐵臺中站，轉高鐵請到高鐵臺中站": "Taichung MRT Wuri Station is no longer shown as a transfer to TRA Wuri Station. Taichung MRT says you cannot change to HSR or TRA there; from the Green Line, change to TRA at Songzhu, Daqing or HSR Taichung Station, and to HSR at HSR Taichung Station",
    "台鐵通過不停的列車經過車站改走正線，不再繞進側線；永康、武塔、后里、東竹、萬榮、台中港等站都改了": "TRA trains passing through a station without stopping now stay on the main track instead of swinging onto a side track, at Yongkang, Wuta, Houli, Dongzhu, Wanrong, Taichung Port and more",
    "新增沿線小故事：在「觀看」→「畫面」打開後，跟車經過有故事的路段，地圖上會出字幕並念出來；列車卡和車站看板也能看整趟與這一站的故事": "New: Stories along the line (Chinese interface only). Turn it on under View → Display, and when the train you follow enters a stretch with a story, a caption appears on the map and is read aloud. Train cards and station boards also list the stories along the whole trip and at each station",
    "台鐵有加開專車時，站內讓車的那班改停到另一股，不再和通過的列車疊在同一條軌道；後車剛跟上前一班也會留足車身距離，不再擦到車尾": "When TRA runs extra special trains, the train waiting at a station for another to pass now stops on a different track, so the two no longer overlap on one track. A train that has just caught up with the one ahead also keeps a full train's distance and no longer clips its rear",
    "電腦版地景地圖：外澳台 2 線不再疊成八線道，改成雙向各兩線道；河床改成灰褐色砂石，山坡林地的樹更密，地面也不再像鏡面一樣反光": "Landscape map on computers: Provincial Highway 2 at Waiao no longer stacks into eight lanes and now shows two lanes each way; riverbeds are drawn as grey-brown gravel, wooded hillsides have denser trees, and the ground no longer shines like a mirror",
    "電腦版地景地圖：山上的廟、校舍和場館也會被霧和山霧遮住，入夜跟著變暗；學校操場的跑道和草地轉動視角時不再閃爍": "Landscape map on computers: temples, schools and venues on hillsides now fade into fog and mountain mist and darken at night; school running tracks and fields no longer flicker as you turn the view",
    "新地景跟車遇到下雨時，雨絲改成往下落，不再被鏡頭帶著往旁邊滑；天色轉陰、影子變淡，遠處的海岸和山淡進雨霧裡，海面也換成陰天的顏色": "When you follow a train into rain on the new Landscape map, raindrops now fall straight down instead of sliding sideways with the camera. The sky turns overcast, shadows soften, the distant coast and mountains fade into the rain mist, and the sea takes on an overcast color",
    "台鐵列車進站煞車改用懸賞錄程實測的減速度，站間位置更準；也修正少數車站前車停著時，後車會疊上去的情形": "TRA trains now brake into stations at the deceleration measured from bounty recordings, so their positions between stations are more accurate. Also fixed a following train overlapping a train stopped at a few stations",
    "電腦版的地景地圖畫得更細：路口有車道線、斑馬線和號誌，高架橋改成 T 型橋墩；龍門吊橋、三角湧大橋等 13 座橋畫出吊索與拱肋，淡海輕軌有架空線，廟宇改成分殿的瓦頂": "The landscape map on computers is more detailed: intersections have lane lines, crosswalks and signals, viaducts stand on T-shaped piers, 13 bridges such as Longmen and Sanjiaoyong show their cables and arches, the Danhai light rail has overhead wires, and temples have separate tiled halls.",
    "地景地圖入夜後，故宮、北美館等場館閉館後外觀照明會留到晚上 10 點；高雄 85 大樓等地標的夜燈恢復整夜點亮": "On the landscape map, venues such as the National Palace Museum and Taipei Fine Arts Museum keep their exterior lights on until 10 p.m. after closing. Landmarks like Kaohsiung's 85 Sky Tower stay lit all night again.",
    "切換立體地形時，橋墩會跟著地面高度更新。首頁圖片還在載入時，也能先看列車、操作地圖": "Bridge piers follow the ground when you switch terrain. You can use the map and see trains while images on the homepage are still loading.",
    "拉近地景地圖的總統府，可以看見紅磚兩翼一扇扇的拱窗、門廊的石柱，以及夜裡亮著的中央塔樓": "Zoom in on the Presidential Office to see the rows of arched windows along its red-brick wings, the stone arcade, and the central tower lit up at night.",
    "地景地圖的車站會隨首末班車亮燈，場館打烊後燈光轉暗，總統府和中正紀念堂整夜都看得見": "Stations on the landscape map light up from the first to the last train. Venues dim after closing, while the Presidential Office and Chiang Kai-shek Memorial Hall stay lit all night.",
    "車庫新增印章簿：懸賞錄程判定合格的每一趟照車種蓋一個章，集滿一組可以免費選一款兌換車": "The garage has a new Stamp book: every bounty recording that passes review earns a stamp for its train type, and completing a set lets you pick a reward train for free",
    "全台山海與離島的遠景更細緻。中正紀念堂正面朝向自由廣場，兩側牌樓可看穿，園內和總統府旁誤畫的公寓也已修正": "Mountains, coasts and outlying islands have more detail at a distance. The memorial hall now faces Liberty Square, its side gates have open passages, and the grounds of the hall and Presidential Office show their public buildings.",
    "新地景跟車會遇到當地的雨，進隧道雨絲漸停，拉遠可以看見雨中的山霧": "Follow a train on the new Landscape map to see local rain. The rain eases as you enter a tunnel. Zoom out to see mist over the mountains.",
    "雷達重播": "Radar replay",
    "電腦首頁夜裡的淡水信義線開場畫面重新錄過，圓山大飯店晚上會亮燈，不再是一整塊黑影": "The night Tamsui-Xinyi Line clip in the home page opening on computers has been re-recorded: the Grand Hotel is now lit at night instead of a dark block",
    "電腦地景地圖的中正紀念堂：四周圍牆畫回白牆藍瓦，自由廣場牌樓改成五門藍瓦牌樓，不再像一排怪房子": "On the computer Landscape map, the walls around Chiang Kai-shek Memorial Hall are white with blue tiles again, and the Liberty Square arch is now a five-gate blue-tiled archway instead of a row of odd buildings",
    "地景補上 29 間古蹟廟宇，依實景重畫各殿位置、天井與屋頂，從彰化孔廟到金門奎閣都能拉近看": "Zoom in on 29 heritage temples, from the Changhua Confucius Temple to Kinmen’s Kuixing Pavilion, with courtyards, halls and roofs modeled from site imagery.",
    "地景補上廟宇、校園、百貨、圖書館與遊具。政大跑道恢復藍色，隧道進山，墓地白格也已移除。「觀看 → 視角」可從多良、牡丹、彰化與鹿野取景": "The landscape now includes temples, campuses, department stores, libraries and playgrounds. NCCU’s track is blue again, tunnels run beneath the hills, and cemetery grids have been removed. Open View → Camera to see Duoliang, Mudan, Changhua and Luye.",
    "全台新版地景的道路沿原有路形轉彎，黃線在路口收住，高架橋的白線和護欄沿著橋邊走。放大主要道路還看得到路名牌": "Roads on the new island-wide landscape now follow their real curves, yellow lines stop at intersections, and white lines and guardrails on elevated roads follow the bridge edges; zoom in on major roads to see street name signs",
    "電腦地景地圖讀取更穩：圖磚卡住會自動重抓，不再整區停在模糊的遠景、換版後不會拿到舊資料；右下角的資料來源改成最多兩行，不再橫向捲動；來源多到放不下時收成 ⓘ 鈕，點一下看全文": "The Landscape map on computers loads more reliably: stuck tiles are fetched again automatically instead of leaving an area as a blurry distant view, and updates no longer serve stale data; the data credits at the bottom right now fit in at most two lines instead of scrolling sideways; when there are too many to fit, they fold into an ⓘ button you can click to read them all",
    "電腦首頁開場的六段畫面不分白天晚上都會輪流出現；登入的人開場音樂不會再播到一半突然停掉": "All six clips of the home page opening on computers now rotate at any time of day; for signed-in visitors, the opening music no longer stops partway through",
    "電腦直接打開首頁時，會先播一段全畫面開場（網站錄下的各地鐵道與列車，配上音樂），按任意鍵進入地圖；從分享連結進來直接看地圖。不想看可在「觀看」→「畫面」關掉「開場畫面」": "On computers, opening the home page now first plays a full-screen opening (railways and trains recorded from the site itself, with music); press any key to enter the map. Shared links go straight to the map. To skip it, turn off Opening scene under View → Display",
    "電腦上的地景地圖改用新版全台地景（3D 地形、建物與夜景），不再標 Beta；跑不動的電腦會自動切回原本的地景。手機與平板暫時維持原本的地景": "On computers, the Landscape map now uses the new island-wide landscape (3D terrain, buildings and night lights) and is no longer marked Beta; computers that struggle to run it switch back to the original landscape automatically. Phones and tablets keep the original landscape for now",
    "地景地圖的新版全台地景（3D 地形、建物與夜景）已放上網站做最後測試；這段期間畫面仍是原本的地景": "The new island-wide Landscape map (3D terrain, buildings and night lights) is on the site for final testing; for now the map still shows the current landscape",
    "車庫場景頁換車改成下面一排車款鈕直接點；有月台的場景列車輪流進站、停站再開走；鐵軌、電線等細線遠看不再忽隱忽現": "On garage scene pages, switch cars from the row of car buttons below; scenes with platforms now have trains taking turns to pull in, stop and leave; thin rails and wires no longer flicker from afar",
    "CK124、CT273、DT668 三款蒸汽機車的 3D 車模照實車重新製作": "Rebuilt the 3D models of the CK124, CT273 and DT668 steam locomotives to look closer to the real trains",
    "車庫裡的客車款跑起來會配上機車頭，復興號、莒光號不再沒有車頭": "Coach models in the garage now run with a locomotive, so the Fu-Hsing Express and Chu-Kuang Express no longer run without one",
    "22 款列車的 3D 車模對照實車照片修正，海風號、山嵐號、R200 改動最大": "Refined 22 train 3D models against real photos, with the biggest changes to Haifeng, Shanlan and the R200",
    "車庫場景頁的時段鈕、標題和車款選單放不下時改成換行，Safari 點車款也換得到車": "Garage scene time buttons, titles and the train menu now wrap instead of being cut off, and picking a train works in Safari",
    "手機橫放時，車庫的機務段入口排到展示台下面，第一屏看得到完整車模": "On phones held sideways, the depot entry in the garage now sits below the stage so the whole model fits on the first screen",
    "車庫音樂改到場景頁才放，只放慢版鋼琴，車跑起來還有鐵軌聲；車庫首頁不出聲，音符鈕留在場景頁": "Garage music now plays only on scene pages: slow piano, with track sounds while the train runs. The garage home page stays silent, and the music button is on the scene page",
    "新增韓文捷運路線圖：台北、桃園、新北、台中、高雄各線的車站、轉乘與首末班車都有韓文版": "Korean metro maps are here: stations, transfers and first and last trains for every line in Taipei, Taoyuan, New Taipei, Taichung and Kaohsiung",
    "新增韓文網頁：30 個車站的時刻表與轉乘，還有介紹、準確度、資料來源頁都有韓文版": "Korean web pages are here: timetables and transfers for 30 stations, plus about, accuracy and data source pages",
    "介面新增韓文：語言列多了「한국어」，地圖、使用說明、介紹頁與條款都能切成韓文": "Korean is here: pick 한국어 in the language row to read the map, help, about and legal pages in Korean",
    "有軌島通行證的人，App 校正懸賞錄程的島民點數多 50%，加成不算進每天 500 點上限": "With a Rail Island Pass, calibration bounty recordings in the app earn 50% more Islander Points, and the bonus does not count toward the 500-point daily limit",
    "快轉 30 倍以上不再限制地圖放大，放慢之後也不會卡在放不到最大": "At 30× speed and above the map no longer limits zooming in, and it no longer stays stuck short of full zoom after you slow back down",
    "車庫七座捷運與高鐵車站改成雙線穿過，列車來得更勤；多良、平交道、光華街也更常有車；換上新汽機車、高樓與台灣樹種，劍潭的北藝中心重做": "Seven garage metro and high speed rail stations now have double track running straight through, so trains come more often; Duoliang, the level crossing and Guanghua Street get more trains too, plus new cars, scooters, towers and Taiwanese trees, and the Performing Arts Center at Jiantan is rebuilt",
    "車庫的點數現在寫明存在哪個帳號；換了登入方式會提醒你原本的帳號，刪帳號前也會列出會一起刪掉的點數和場景": "Garage points now show which account they’re saved to. You’ll get a reminder if you switch sign-in methods, and the delete-account prompt lists the points and scenes that go with it",
    "新增誤點趨勢地圖：台鐵每一段平均多出幾分鐘，可看 1、3、7 天，也能跟前 4 週或去年同期比，按播放看近兩年怎麼變；從查詢或更多打開": "New delay trend map: how many minutes TRA trains add on each section, over 1, 3 or 7 days, compared with the previous 4 weeks or the same time last year; press play to watch nearly two years unfold. Open it from Lookup or More",
    "車庫新增九座車站場景（劍潭、動物園、山鼻、陶瓷老街、淡水漁人碼頭、文心森林公園、美麗島、駁二大義、高鐵新竹），可以用島民點數兌換，捷運、輕軌、機捷與高鐵列車都有自己的車站": "The garage adds nine station scenes (Jiantan, Taipei Zoo, Shanbi, Ceramics Old Street, Tamsui Fisherman's Wharf, Wenxin Forest Park, Formosa Boulevard, Dayi Pier-2 and THSR Hsinchu), redeemable with Islander Points, so metro, light rail, Airport MRT and high-speed trains each get a station of their own",
    "車庫新增五款退役經典車：DR3000、CT250、復興號、EMU300、騰雲號，用島民點數兌換，換到就永久收進車庫": "The garage adds five retired classics: DR3000, CT250, Fu-Hsing Express, EMU300 and Tengyun. Redeem them with Islander Points and they stay in your garage for good",
    "車庫新增多良車站、街角平交道、台南光華街三座可兌換場景，台鐵車都能開進每座台鐵場景；原有四座更精緻：樹和站房重做、列車會停站，阿里山有雲海和螢火蟲；環形試跑的樹換成台灣樹種": "The garage adds three redeemable scenes (Duoliang Station, a street-corner level crossing and Guanghua Street in Tainan), and every TRA train can run in every TRA scene; the original four scenes are more detailed, with rebuilt trees and station buildings, trains that stop at the station, and a sea of clouds and fireflies at Alishan; the loop track now has Taiwanese tree species",
    "EMU3000 新自強照實車重做：地圖上跑的和車庫裡的都換上新車頭與自己的中間車，有電車線的車庫場景集電弓會升到線上；車庫卡縮圖也換成新車頭": "The EMU3000 Tze-Chiang has been rebuilt from the real train: both the one on the map and the one in the garage get the new cab and their own intermediate cars, the pantograph rises to the wire in garage scenes with overhead lines, and the garage card thumbnail shows the new cab",
    "車庫場景南迴海岸的山坡改種台灣東部海岸常見的血桐、相思樹、黃槿和林投；山腳那排一明一暗的鋸齒也修平了": "The hillsides in the South Link Coast garage scene are now planted with trees common on Taiwan's east coast (macaranga, Taiwan acacia, sea hibiscus and screw pine), and the jagged light-and-dark strip at the foot of the hills has been smoothed out",
    "車庫「田園小站」後山山腳那排鋸齒狀的明暗三角形修平了，月台站名牌也不再閃爍": "In the garage's Countryside Station scene, the row of jagged light and dark triangles at the foot of the hill behind the station has been smoothed out, and the platform station sign no longer flickers",
    "車庫和台南鐵道兩頁歷史重播的操作改成跟地圖一樣：拖曳移動、右鍵拖曳轉方向與傾斜、滾輪縮放；手機上雙指縮放、扭轉，兩指一起往上推壓低視角": "The garage and the two Tainan railway history replays now work like the map: drag to move, right-drag to turn and tilt, scroll to zoom; on phones, pinch to zoom, twist two fingers to rotate, and push two fingers up to lower the view",
    "台南鐵道兩頁歷史重播換上跟 App 一致的配色和按鈕樣式，也支援深色模式": "The two Tainan railway history replays now use the same colors and button styles as the app, and support dark mode",
    "車庫舞台拿掉旋轉和視角的四顆按鈕，改用右鍵拖曳、雙指扭轉或方向鍵轉動；海岸行旅多了「天色」選單，可選自動、日出、藍天、黃昏或星空，會記在這台裝置": "The garage stage drops its four rotate and view buttons: right-drag, twist two fingers or use the arrow keys to turn it; the Coastal journey adds a “Sky” menu (Auto, Sunrise, Blue skies, Dusk or Starry night), remembered on this device",
    "7 月": "Jul",
    "讀不到誤點資料": "Couldn’t load delay data",
    "車庫場景頁上方多一排場景鈕，點一下就地換到別座；點場景名和車名那塊只列在這座跑的車；整個車庫換上一致的新設計，使用說明多了「車庫場景」一節": "The garage scene page now has a row of scene buttons at the top for switching scenes in place; tapping the scene and train name lists only the trains that run there; the whole garage has a unified new look, and the guide has a new “Garage scenes” section",
    "車庫場景的列車晚上會亮燈：車頭白燈照亮前方軌道、車尾亮紅燈、客車窗透出暖光；海岸行旅也照實車，只掛客車的那一頭不再亮頭燈": "Trains in garage scenes now light up at night: white headlights light the track ahead, red tail lights glow at the rear and coach windows give off a warm light; the Coastal journey also follows the real trains, so an end with only coaches no longer shows headlights",
    "車庫的莒光號、鳴日號、阿里山號與檜木列車客車補上尾燈，海岸行旅夜裡車尾改由尾燈亮紅光；田園小站的鐵橋在列車經過或轉動畫面時不再閃爍": "Chu-Kuang Express, Future, Alishan and cypress coaches in the garage now have tail lights, and at night the Coastal journey lights the tail lights at the rear; the bridge at Countryside Station no longer flickers when a train passes or the view turns",
    "開啟起伏地形時，地圖拉遠看的路線不再在隧道多的路段斷成一節一節（例如蘆竹到樹林的高鐵）；地下路線拉遠也改成實線": "With rolling terrain on, route lines seen zoomed out no longer break into pieces where tunnels are frequent (such as the high-speed rail from Luzhu to Shulin); underground lines also show as solid lines when zoomed out",
    "觀看的「導覽」分頁拆開了：查詢首頁多「去哪裡」，車站、地標和縣市點一下就飛過去；搜尋也找得到地點、縣市和路線；最愛可以新增地點；選路線直接看全線並亮線；精選取景移到觀看的視角": "The Places tab under View has been split up: Lookup now opens with “Where to”, so tapping a station, landmark or county flies you there; search also finds places, counties and routes; Favorites can add a place; picking a route shows the whole line highlighted; Scenic views moved to View → Camera",
    "車庫和地圖上的立體列車換成照著實車照片重做的精修模型，共 57 款：各地捷運與輕軌、區間車、自強號、莒光號、高鐵、柴電與電力機車、阿里山林鐵": "The garage and the 3D trains on the map now use detailed models rebuilt from photos of the real trains, 57 in all: metro and light rail, local trains, Tze-Chiang and Chu-Kuang expresses, THSR, diesel and electric locomotives, and the Alishan Forest Railway",
    "看板、列車資訊卡這類底部面板改成直接拖拉調整高度：按住卡頭上下拖，放開就停在那裡，下次打開會記得這個高度": "Bottom panels such as station boards and train cards now resize by dragging: hold the header, drag up or down and let go where you like; the height is remembered next time",
    "臺中州廳、新竹州廳、西門紅樓的 3D 模型轉到正確方向，跟實際建築的方位一致（謝謝網友回報）": "The 3D models of the Taichung Prefectural Hall, Hsinchu Prefectural Hall and the Red House now face the right way, matching the real buildings (thanks to the user who reported it)",
    "跟隨高鐵列車時，資訊卡多一行對號座還有沒有位子（有位／剩不多／售完），從列車接下來停的那站算到終點；官方座位表沒有這班就不顯示": "When following a THSR train, the info card now shows whether reserved seats are still available (Seats available / Few seats left / Sold out) from its next stop to the terminal; trains missing from the official seat table show nothing",
    "校正懸賞給點更公平：長隧道或手機很久沒定位時只扣沒錄到的那段，不再整條路線 0 點；隔天才上傳的後半段會補發點數；到站忘了停止錄製也不會讓整趟作廢": "Fairer points for calibration bounties: a long tunnel or a long GPS gap now only drops the part that was not recorded instead of zeroing the whole line; a second half uploaded the next day now earns its points; forgetting to stop recording at your stop no longer voids the trip",
    "平交道記號拿掉已地下化或高架化路段上的 38 處：高雄、屏東、臺中、員林等市區鐵路已沒有平交道，官方資料還沒更新（謝謝網友回報）": "Removed 38 level crossing markers on sections that are now underground or elevated: city lines in Kaohsiung, Pingtung, Taichung, Yuanlin and elsewhere no longer have level crossings, though the official data has not been updated yet (thanks to the user who reported it)",
    "平交道記號拿掉已地下化或高架化路段上的 38 處：高雄、屏東、臺中、員林等市區鐵路已沒有平交道，官方資料還沒更新（謝謝網友回報）；平交道說明裡的總數也跟著改成 346 處": "Removed 38 level crossing markers on sections that are now underground or elevated: city lines in Kaohsiung, Pingtung, Taichung, Yuanlin and elsewhere no longer have level crossings, though the official data has not been updated yet (thanks to the user who reported it); the level crossing help text now gives the total as 346",
    "車庫「田園小站」做得更精緻：樹分好幾種樹形，站房和三合院有門窗、瓦屋頂，透天厝的鐵窗有窗條，還多了冷氣和直立招牌，秧苗田看得到一叢叢秧苗，電線桿拉上了電線": "The Countryside Station garage scene is more detailed: several kinds of trees, doors, windows and tiled roofs on the station and farmhouse, bars on the townhouse window grilles plus air conditioners and upright signs, rice seedlings in clumps in the young paddies, and wires strung between the power poles",
    "車庫第 4 格改成全螢幕場景頁：白天、黃昏、夜晚可以自己切，夜晚整頁變深藍；修好田園小站列車進隧道時整節車殼變透明": "Garage tab 4 now opens a full-screen scene page: switch between day, dusk and night yourself, and the page turns deep blue at night; fixed train bodies turning see-through in the Countryside Station tunnel",
    "網站也能用島民點數兌換車庫場景了：車庫最上面多一列「車庫場景」，點格子就能解鎖；護照的點數那句點了直接開車庫": "You can now redeem garage scenes with Islander Points on the website: tap a scene in the new Garage scenes row at the top of the garage. The points line in your passport now opens the garage",
    "3D 建築改成實心並加上光影與牆腳陰影；列車開到大樓後面時，樓上會開一扇窗讓你看到車，想看穿建築仍可打開「透視顯示」": "3D buildings are now solid, with lighting and shading at their base. When a train passes behind a building, a window opens so you can still see it; turn on See-through view to look through buildings.",
    "車庫重開或切回網頁時不再閃一下：車直接出現、車卡不重排；舞台多了全畫面鈕，四個分頁都能鋪滿畫面看，直式橫式都行，再按一次、Esc 或返回鍵退出": "The garage no longer flickers when you reopen it or switch back to the page: the train shows up right away and the cards stay put; a new full-screen button on the stage fills the screen on all four tabs, portrait or landscape, and the same button, Esc or Back exits",
    "車庫新增第 4 個分頁「田園小站」：每款車都能開進這座預設車庫，白天夜晚跟著現在時間，按「陪它走走」跟著車看；開著車庫時背後的地圖會暫停，手機跑起來更順": "The garage has a fourth tab, Countryside Station: every train can pull into this default garage, with day and night following the current time, and Ride along follows the train; the map behind pauses while the garage is open, so phones run smoother",
    "車庫海岸行旅加上車燈：頭燈、尾燈、夜晚車窗亮起並照亮軌道與草地；修好跑久了地面紋路變糊；護照註明場景在 App 兌換": "The garage Coastal journey now has train lights: headlights, tail lights and lit windows at night that light up the track and grass; fixed the ground texture blurring after a long run; the passport now says scenes are redeemed in the app",
    "網站版也能開「車聲」了：在「配樂情境」裡打開，跟車時車一動就有鐵軌聲，停站淡出、發車淡入；放空模式一直放": "The website now has the Rail sound switch too: turn it on in the Soundtrack menu to hear track noise while the train you follow is moving, fading out at stops and back in as it departs; always on in ambient mode",
    "高捷列車開到終點站時不再還沒停妥就消失：會完整開進終點月台、停留約 10 秒再淡出，跟車卡會顯示「列車已抵達終點」": "Kaohsiung MRT trains no longer vanish before they stop at the terminus: they pull all the way into the platform, wait about 10 seconds and then fade out, and the follow card shows “The train has reached its terminus.”",
    "使用說明補上觀看設定、立體列車、車站地標導覽、地圖風格、轉乘、跟車鎖定、營運公告、語言等新功能，首訪卡第一列也改成實際位置": "Help now covers View settings, 3D trains, station and landmark tours, map styles, transfers, follow lock, service alerts, language and more, and the first line of the first-visit card now points to where the switch really is",
    "使用說明對上現在的畫面：字級、儲存地點、平交道、衛星等設定改指「觀看」裡的實際位置，手機與電腦版分開寫；分享、跟車小卡、查詢的說明照實際操作更正，步驟與提示字放大一號": "Help now matches the current layout: text size, saved places, level crossings, satellite and other settings point to where they actually are in View settings, with separate directions for phones and desktop; sharing, the follow card and Lookup are described as they really work, and steps and tips are one size larger",
    "颱風公告補列淡海官網15至30分鐘班距與停駛資訊不一致，提醒先確認實際開行": "Typhoon notice records conflicting official Danhai 15–30-minute headway and suspension information; confirm actual service before travelling.",
    "薔琵颱風｜10/24 淡海官網班距與停駛資訊不一致": "Typhoon Champi | Oct 24: Danhai headway and suspension information conflict on the official homepage",
    "淡海官網資訊不一致／環狀、三鶯約 15 分鐘／安坑 30 分鐘": "Conflicting official Danhai information / Circular & Sanying: about 15 min / Ankeng: 30 min",
    "新北捷運官方首頁跑馬與路線欄位（淡海班距、停駛資訊不一致）": "New Taipei Metro official homepage ticker and line fields (conflicting Danhai headway and suspension information)",
    "新北捷運 10/23 三線停駛原文（僅供歷史依據，不代替今日最新班距或指定復駛時刻）": "New Taipei Metro Oct 23 three-line suspension notice (historical evidence only; does not replace today’s latest headway text or specify a resumption time)",
    "桃捷普通15分鐘、依航班與人潮彈性加開直達；林鐵列表：沼平、神木24日13時起恢復，本線、祝山25日恢復。": "Airport MRT commuter trains run every 15 minutes, with flexible extra express services according to flights and crowds. The Alishan official list gives Zhaoping/Shenmu resumption from 13:00 on Oct 24 and mainline/Zhushan resumption on Oct 25.",
    "薔琵颱風｜10/24 桃捷普通 15 分鐘，林鐵沼平、神木 13 時起恢復": "Typhoon Champi | Oct 24 Airport MRT commuter trains every 15 minutes; Alishan Zhaoping and Shenmu lines resume from 13:00",
    "桃捷普通車依假日時刻、13時起彈性增開直達；環狀與三鶯約15分鐘、安坑約30分鐘，淡海仍停駛。": "Airport MRT commuter trains follow the holiday timetable, with flexible additional express services from 13:00. Circular and Sanying lines are about every 15 minutes, Ankeng about every 30 minutes; Danhai remains suspended.",
    "薔琵颱風｜10/24 台鐵東部搶修，桃捷彈性直達、新北班距調整": "Typhoon Champi | Oct 24 TRA eastern repairs; flexible extra Airport MRT express services and New Taipei headway changes",
    "北捷公告五線逐步加密至 8 分至 9 分 30 秒，三段重疊區間約 4 分 30 秒；保留台鐵東部搶修、改班與停駛例外": "Taipei Metro announces gradual headways on five lines of 8 minutes to 9 minutes 30 seconds, with about 4 minutes 30 seconds on three overlapping sections; TRA eastern repairs, service changes and specified cancellations remain included.",
    "薔琵颱風｜10/24 台鐵北迴、宜蘭線搶修，北捷逐步加密班距": "Typhoon Champi · Oct 24: TRA North-Link/Yilan repairs; Taipei Metro plans to gradually shorten headways",
    "台鐵更新北迴、宜蘭線搶修與東部班次，5216 次改停駛，432、273 次列出新時刻；請留意截短、停駛與支線待巡查資訊": "TRA has updated North-Link and Yilan repair information and eastern services: Train 5216 is now cancelled, and new times are listed for Trains 432 and 273. Check shortened and cancelled services and branch lines awaiting inspection.",
    "薔琵颱風｜10/24 台鐵北迴、宜蘭線搶修，預計 15 時恢復": "Typhoon Champi · Oct 24: TRA North-Link and Yilan lines under repair; service expected to resume at 15:00",
    "台鐵公布今日中午後分批恢復方案，補上仍停駛、截短與支線待巡查資訊；成追線 2608 次另按成功 11:39 開車，出發前請核對官方班次": "TRA has announced staged restoration after noon today, including remaining cancellations, shortened services and branches awaiting inspection. Chengzhui Train 2608 departs Chenggong at 11:39. Check the official train information before travel.",
    "薔琵颱風｜10/24 台鐵中午後分批恢復、新北三線維持停駛": "Typhoon Champi · Oct 24: TRA services resume in stages after noon; three New Taipei Metro lines remain suspended",
    "傾斜視角：地平線後的站名與列車不再畫進天空、遠方線條不再擠成橫帶；起伏地形的示意線改由立體層繪製，遠近粗細一致": "Pitched view: stations and trains beyond the horizon are no longer drawn into the sky, and distant lines no longer bunch into a band; on rolling terrain the schematic lines are drawn by the 3D layer, so line widths stay consistent near and far",
    "台鐵單線區段在不載客的車站會車時，等待的列車改成進站停車、等對向車過了再開，不再從前一站一路慢慢開，例如莒光 653 次在東竹 12:54 到站、停到 12:58（謝謝網友回報）": "On single-track TRA sections, a train that waits to cross an opposing train at a station where it doesn't stop for passengers now pulls in and stops until the other train has passed, instead of crawling slowly from the previous station. For example, Chu-Kuang Express 653 now arrives at Dongzhu at 12:54 and waits there until 12:58. (Thanks to the reader who reported this.)",
    "台鐵官網改用新網址 www.trc.com.tw，活動公告與車庫裡的台鐵官方連結都換成新網址（謝謝網友回報）": "TRA's official website has moved to www.trc.com.tw; TRA links in event notices and the garage now point to the new address. (Thanks to the reader who reported this.)",
    "修正台北等密集市區的建築透視線條只集中在畫面中央一圈：縮小或斜看時改為平均分散到整個畫面，線條替換時淡入淡出、不再突然跳動": "Fixed building outlines in dense areas such as Taipei bunching into a circle at the center of the screen: when zoomed out or tilted, they now spread evenly across the whole view and fade in and out instead of popping",
    "立體列車：高鐵嘉義站停靠的列車改停在月台中段，不再有半列車身凸出月台外": "3D trains: THSR trains calling at Chiayi now stop at the middle of the platform instead of overhanging it by half a train",
    "修正電腦版跟車時，用滑鼠右鍵或 Ctrl＋拖曳轉動、傾斜視角會卡住轉不動的問題；從全台地圖點車開始跟車時最常遇到": "Fixed desktop follow mode so rotating or tilting the view with right-click or Ctrl + drag no longer gets stuck; it happened most often right after picking a train from the all-Taiwan map",
    "立體列車的區間車改依車次推估節數：沙崙線（37、38 開頭的車次）畫 4 節，1006、3029、3005、3028 次畫 10 節，其餘維持 8 節，仍標示「推估編組」": "3D local trains now estimate car counts by train number: Shalun Line services (numbers starting with 37 or 38) show 4 cars, trains 1006, 3029, 3005 and 3028 show 10 cars, and all others stay at 8. Counts are still labelled as estimates",
    "立體列車跑不順時自動切回平面列車並提示，可在觀看設定重新開啟；視角與 3D 建築不受影響": "When 3D trains cannot run smoothly, the site switches back to flat trains and tells you; you can turn them on again in view settings. Camera angle and 3D buildings are unaffected",
    "網站效能：省掉每幀重複計算與多餘的版面重排，立體列車與股道剖面改為放大時才載入；一般筆電開機更快、拖曳與跟車更順": "Site performance: removed per-frame recomputation and needless layout reflows; 3D trains and track profiles now load only when you zoom in. Ordinary laptops start faster, and dragging and following run more smoothly.",
    "更新新北捷運本輪核讀的最新跑馬：淡海、安坑、三鶯維持停駛，環狀約 15 分鐘；未列復駛時間，保留北捷與台鐵今日方案": "Updated New Taipei Metro's latest scrolling notice: Danhai, Ankeng and Sanying remain suspended; Circular Line headways are about 15 minutes. No resumption time is given; today's Taipei Metro and TRA plans are retained.",
    "薔琵颱風｜10/24 新北三線維持停駛、台鐵中午前分區行駛": "Typhoon Champi · Oct 24: three New Taipei Metro lines remain suspended; TRA regional services before noon",
    "補列新北環狀線 10/24 約 15 分鐘班距；淡海、安坑、三鶯今日首班與復駛仍待確認，保留北捷各線方案及風雨調整提醒": "Added the Circular Line’s Oct 24 plan at about 15-minute headways. First services and resumption on Danhai, Ankeng and Sanying remain unconfirmed; Taipei Metro’s plan and weather-related adjustments are retained.",
    "更新北捷 10/24 各線正常營運方案與約 12／6 分鐘班距；速報標題不作即時復駛依據，仍視風雨調整": "Updated Taipei Metro’s Oct 24 plan for normal operation on all routes at about 12/6-minute headways. The update’s headline time does not establish immediate resumption; weather-related adjustments still apply.",
    "薔琵颱風｜10/24 台鐵中午前分區行駛、北捷各線正常營運方案": "Typhoon Champi · Oct 24: TRA regional services before noon; Taipei Metro all-route normal-operation plan",

    "更新 10/24 颱風公告：台鐵中午前分區行駛、北捷部分首班待通知與今日班距；未確認的復駛資訊另標提醒": "Updated the October 24 typhoon bulletin: TRA services by section before noon, pending first services on parts of Taipei Metro, and today's headways. Unconfirmed resumptions are clearly marked.",
    "薔琵颱風｜10/24 台鐵中午前分區行駛、北捷部分首班待通知": "Typhoon Champi · Oct 24: TRA services by section before noon; some Taipei Metro first services pending",

    "桃捷因強風慢速行駛；補列台鐵 10/24 中午前各路段行車方案與例外車次，並附桃捷、中捷明日班距；今晚停駛提醒及午夜到期不變": "Taoyuan Airport MRT is running at reduced speed in strong winds. Added TRA sections and train exceptions for before noon on October 24, plus tomorrow's Taoyuan and Taichung MRT headways. Tonight's suspensions and midnight expiry remain.",
    "補上北捷 10/24 地下段約 12 分鐘、南勢角至大橋頭約 6 分鐘班距；文湖及平面、高架路段首班仍待天候與巡檢通知，保留今晚停駛提醒": "Added the October 24 Taipei Metro plan: about 12-minute headways underground and 6 minutes on the shared Nanshijiao–Daqiaotou section. First services on Wenhu and elevated or ground-level sections still await weather and track inspections. Tonight’s suspensions remain stated.",
    "高雄捷運因颱風瞬間風速達八級，目前慢速行駛，提醒預留時間並附最新官方公告，班距依現場資訊為準": "Kaohsiung MRT is running at reduced speed after gusts reached force 8. Allow extra travel time and check the latest official notice and on-site headway information.",
    "北捷 10/23 18:00 起文湖線、圓山至淡水及新北投、小碧潭停駛，地下段維持營運；附官方區段與復駛待通知提醒": "From 18:00 on October 23, Taipei Metro suspends the Wenhu Line, Yuanshan–Tamsui, Xinbeitou and Xiaobitan sections. Underground sections continue operating. Added official section details and the notice that resumption will be announced separately.",
    "薔琵颱風｜北捷文湖線及部分路段 10/23 18:00 起停駛": "Typhoon Champi · Oct 23: Taipei Metro Wenhu Line and some sections suspended from 18:00",
    "高鐵取消 10/23 8825 次（18:25）與 8529 次（20:45）兩班全車自由座增開；全線維持正常營運，並補上高捷 23:00 班距切換公告": "THSR has cancelled the planned all-unreserved extra trains 8825 (18:25) and 8529 (20:45) on October 23; the normal network service notice remains. Added the 23:00 headway changeover source from Kaohsiung MRT’s 14:30 update.",
    "高雄捷運公告 10/23 14:30 起紅橘全線每 10 分鐘一班，深夜每 20 分鐘，附上最新官網原文與先前夜間切換說明": "Kaohsiung MRT Red and Orange lines run every 10 minutes from 14:30 on October 23 and every 20 minutes late at night. Added the latest website notice and the earlier night-service changeover information.",
    "新北捷運公告 10/23 15:00 起淡海、安坑、三鶯預防性停駛，可能依風雨提前；環狀線維持每 15 分鐘": "New Taipei Metro will suspend Danhai, Ankeng and Sanying services from 15:00 on October 23, possibly earlier depending on weather. The Circular Line continues every 15 minutes.",
    "薔琵颱風｜淡海、安坑、三鶯 10/23 15:00 起停駛": "Typhoon Champi · Oct 23: Danhai, Ankeng and Sanying services suspended from 15:00",
    "補上高雄捷運紅橘線 10/23 晚間班距切換時間：23:00 前每 15 分鐘，23:00 後每 20 分鐘": "Added the October 23 evening headway change time for Kaohsiung MRT Red and Orange lines: every 15 minutes before 23:00 and every 20 minutes after 23:00.",
    "高雄輕軌 10/23 下午方案已確認，全日每 20 分鐘一班，附上最新官方公告": "Confirmed the October 23 afternoon plan for Kaohsiung Light Rail: trains run every 20 minutes all day. Added the latest official notice.",
    "補上淡海、安坑 10/23 每 30 分鐘班距，淡海紅樹林至濱海沙崙重疊路段每 15 分鐘，附官方公告；高雄輕軌下午仍待另行宣布": "Added the October 23 Danhai and Ankeng 30-minute headways and the 15-minute shared Hongshulin–Binhai Shalun section, with the official notice. Kaohsiung Light Rail afternoon service still awaits a further announcement.",
    "薔琵颱風｜10/23 台鐵對號停駛、另加開 2 班全車自由座": "Typhoon Champi · Oct 23: scheduled TRA reserved-seat services suspended; 2 all-unreserved extra trains",
    "補上台鐵 10/23 加開 6115、6117 次七堵至高雄全車自由座及主要時刻，保留其他停駛、班距調整與待確認提醒": "Added TRA all-unreserved extra trains 6115 and 6117 from Qidu to Kaohsiung on Oct 23, including key times. Other suspensions, revised headways and unconfirmed plans remain visible.",
    "自製列車排班更好選站：點起站、訖站就列出常用大站與各路線的站，選完起站自動跳到訖站，也能一鍵對調；打出完整站名不用再點建議": "Easier station picking for custom trains: tap From or To to see major stations and every station by line. After you pick From, the To list opens automatically, and one tap swaps them. Typing a full station name now counts without tapping the suggestion.",
    "隱私權政策補充 iOS 軌道邊鎖定畫面卡片會傳送的資料": "The Privacy Policy now explains what data iOS Trackside Lock Screen cards send.",
    "修正三鶯線重複轉乘資訊，更新站名翻譯與鄰近公車轉乘資料": "Fixed duplicate Sanying Line transfer information and updated station translations and nearby bus connections.",
    "補回太麻里兩條月台股道，減少同站列車重疊；修正部分列車誤入同一股道的交會畫面": "Restored both platform tracks at Taimali to reduce overlapping trains, and corrected some trains meeting on the wrong shared track.",
    "減少車站裡兩班車疊在同一條股道上的情況，潮州、板橋、南港等站重新指派停靠月台": "Reduced trains overlapping on the same station track by revising platform assignments at Chaozhou, Banqiao, Nangang and other stations.",
    "減少開站時重複下載地形與股道資料，改善初次開啟的等待時間與畫面凍結。": "Reduced repeated downloads of terrain and track data at startup, improving initial loading time and screen freezes.",
    "修正中洲到大湖等平地路段被誤畫成隧道的情況；抬高路基的邊坡改得更窄、更接近地表顏色，避免遮住列車。": "Corrected flat sections such as Zhongzhou–Dahu that were wrongly drawn as tunnels. Raised embankments are narrower and closer to the ground color so they do not obscure trains.",
    "立體地圖的隧道洞口改為貼合山坡的洞門與擋土牆，改善懸空拱圈；移除山丘表面沿著地下隧道出現的軌道線。": "Tunnel entrances in the 3D map now fit hillsides with portals and retaining walls, reducing floating arches. Removed track lines appearing on hills above underground tunnels.",
    "台北、板橋等都市的立體地圖拖動更順，減少地下路網與畫面外列車重複計算地形的時間。": "Panning the 3D map in Taipei, Banqiao and other cities is smoother, with less repeated terrain calculation for underground tracks and off-screen trains.",
    "減少同股道列車追上、穿過前車的情況：後車依前車位置減速跟隨，顯示位置最多延後 120 秒。部分交會與待避仍受班表及股道資料限制。": "Reduced trains catching and passing through a train ahead on the same track. Following trains slow down, with display positions delayed by up to 120 seconds. Some meetings and passing waits remain limited by timetable and track data.",
    "修正全網平坦地圖的橋梁與引道突起，列車行經短橋時更平順": "Smoothed bridge and approach humps across the flat map, so trains pass over short bridges more smoothly.",
    "立體列車編號": "3D train numbers",
    "列車光環": "Train glow",
    "誤點外框": "Delay outline",
    "台鐵誤點（分）": "TRA delay (min)",
    "準點": "On time",
    "目前沒有即時誤點": "No live delay data now",
    "列車周圍新增自然散開的柔光，夜晚呈暖色、白天沿用車次顏色，可在「更多」開關": "Trains now have a naturally diffused glow: warm at night and in their service color by day. Toggle it in More.",

    "開列車": "Drive a train",
    "台南地面鐵道・歷史重播": "Tainan surface railway · Historical replay",
    "新增台南地面鐵道重播，保留舊站、地面股道與封存班表": "Replay Tainan’s surface railway with its historic station, ground-level tracks and archived timetable.",
    "修正地下段多餘橋墩、洞口內的山體與路基閃動，橋墩改得更低調；明亮外觀預設關閉日夜光影，暗色預設開啟": "Fixed unwanted underground piers, terrain inside tunnel openings and flickering embankments, with subtler bridge piers. Day/night lighting now defaults off in light appearance and on in dark appearance.",
    "夜間車頭燈更明亮，近看時列車前方會灑下柔和的地面光": "Brighter nighttime headlights now cast a soft pool of light ahead of trains when viewed up close.",
    "柴聯自強與支線柴聯車的節數改標「推估編組」，不再和真的查不到編組的車種混為一談": "Diesel express and branch-line railcar formations are now labelled as estimated, no longer lumped in with trains whose formation genuinely cannot be determined.",
    "車站裡不再有兩班車疊在同一條股道上，潮州、板橋、南港等站重新指派停靠月台": "Trains no longer stack on the same station track: platform assignments were redone at Chaozhou, Banqiao, Nangang and other stations.",
    "山嵐號可以在地圖上認出來並跟車，環島之星與山海／平原號改畫成機車牽引的觀光列車": "Shanlan can now be identified and followed on the map, and Formosa Star Cute Express, Mountain & Sea and Plains Explorer are drawn as locomotive-hauled tourist trains.",
    "全線隧道口補上立體拱圈、側壁與燈帶，雙線共用開口，修正高架銜接與彎道入口擋住列車的問題": "Tunnel portals now have solid arches, side walls and light strips, with shared openings for parallel tracks. Fixed viaduct connections and curved entrances obstructing trains.",
    "阿里山林鐵恢復實際股道與之字形折返，近看也能看到站內配線": "Alishan Forest Railway now uses its physical tracks and zigzag switchbacks, with station track layouts visible up close.",
    "臺中捷運高鐵臺中站改為平面站，進站路段不再畫成高架橋": "Taichung MRT HSR Taichung Station is now shown at ground level, with its station approach no longer drawn as a viaduct.",
    "機捷依官方車種顯示普通車與直達車，跳站普通車也能顯示正確編組": "Airport MRT models now follow the official train type, including the correct formation for skip-stop commuter trains.",
    "夜晚車窗亮起柔和暖白光，窗格完整清楚，進出隧道也會逐節漸亮、漸暗": "Train windows now glow with soft warm-white light at night, with clear, fully lit panes and smooth changes along each carriage when entering or leaving tunnels.",
    "夜間列車亮起車頭燈、紅色尾燈與暖色車窗，進出隧道時每節車廂的光線平順變化": "At night, trains have headlights, red tail lights and warm-lit windows. Lighting changes smoothly along each carriage as it enters or leaves a tunnel.",

    "修正龜山至林口台地的高鐵橋隧縱坡與洞口銜接，隧道不再隨山坡起伏，保留已知跨河橋梁": "Corrected the HSR bridge and tunnel gradients and portal connections between Guishan and Linkou. Tunnels no longer follow hillsides, and known river bridges are preserved.",
    "地景地圖標示 Beta，持續完善地形、建物與沿線景觀": "The Landscape map is marked Beta while terrain, buildings and trackside scenery continue to improve.",

    "捷運跟車資訊卡可收成單行，保留路線、車號與結束按鈕，點卡片可再展開": "Metro follow cards can collapse to a single row showing the line, train number and End button. Tap the card to expand it.",
    "車站收集移除重複的「臺北－環島」，舊紀錄併回臺北站，保留到訪次數與收集進度": "Station collection no longer lists the duplicate Taipei-Loop station. Previous records merge into Taipei, preserving visit counts and collection progress.",

    "搜尋框可以打車型了：輸入 EMU3000、普悠瑪、PP、DR3100 找那一型今天的班次，正在跑的排最前面，點一下直接跟車": "Search now understands train models: type EMU3000, Puyuma, PP or DR3100 to list that model's runs today, with the ones running right now first — tap one to start following.",
    "跟車鏡頭改為沿用你當下的視角，在近景點列車或按隨機跟隨不會再被拉遠，立體車身看得到細節；點跟隨中的那台車改成把鏡頭鎖回它，不再取消跟隨": "Following keeps your current zoom, so tapping a train or using random follow up close no longer pulls the camera out and 3D trains stay detailed; tapping the train you are already following re-centres the camera on it instead of ending the follow.",
    "改善立體列車跟隨與地形畫面的流暢度，保留完整編組、模型細節與沿軌行駛": "Improved 3D train following and terrain performance while preserving full formations, model detail and continuous movement along the tracks.",
    "改善起伏地形的傾斜視角，遠方車牌與站名會逐漸收起，附近列車與車站保持清楚；修正切換地景的顯示異常": "Improved tilted terrain views: distant train tags and station names fade out while nearby trains and stations stay clear. Fixed display errors when switching landscape maps.",
    "日夜光影": "Daylight cycle",
    "光線跟隨地圖時間；傾斜地圖可看天空": "Light follows the map time. Tilt the map to see the sky.",
    "新增「日夜光影」：天空、建築與山坡光線跟隨地圖時間和位置變化，回放也能看晨光、夕色與夜幕；傾斜地圖可看天空，更多設定可關閉": "New daylight cycle: sky colors, building light and terrain shading follow the map time and location, including during replay. Tilt the map to see the sky, or switch the effect off in More.",
    "3D 軌道依地下、地面與高架分層，捷運交會及共站不再全部擠在地面；地下列車以半透明顯示，開關地形都保留上下關係": "3D tracks now follow underground, ground-level and elevated layers at metro crossings and shared stations. Underground trains remain visible as translucent models, with track levels preserved when terrain is switched.",
    "地圖風格": "Map style",
    "明": "Light",
    "地景": "Landscape",
    "地景版本": "Landscape version",
    "新版": "New",
    "舊版": "Classic",
    "新地景暫時載入不了，先用原本的地景": "The new landscape can't load right now, so the original one is shown.",
    "地景加入 25 組歷史建築模型，依建物位置與朝向呈現站房、倉庫和廠房，並以遠近細節切換維持流暢": "Landscape adds 25 groups of historic buildings, with stations, warehouses and factories placed and oriented on the map. Distance-based detail keeps the scene smooth.",
    "地景加入公開土地覆蓋資料，補足台灣與離島的山林、草地和農田；樹群依林地範圍呈現，並保留道路與建物空間": "Landscape now uses public land-cover data for Taiwan and its offshore islands, adding woodland, grassland and farmland. Tree groups follow woodland areas while keeping roads and buildings clear.",
    "新增「地景」地圖風格：河流、林地、公園與街廓換上自然色，近看可見立體樹冠與建築，搭配列車沿線探索台灣": "New Landscape map: natural colors for rivers, woodland, parks and neighborhoods, with 3D tree canopies and buildings to explore along the railway.",
    "終點站的車站看板現在會列出一小時以後才到站的班次——去接人的人看得到時間；其他車站維持只列一小時內的到站車。": "Terminus station boards now list arrivals more than an hour out, so people meeting a train can see the time; other stations still show only arrivals within the hour.",
    "跟車鏡頭保留目前的近景，點列車或隨機跟隨不再拉遠；再次點到正在跟隨的列車會回到車旁，不會結束跟隨": "Following keeps your current close-up zoom. Selecting a train or random follow no longer zooms out; tapping the train you are following recenters the camera without ending follow.",
    "修正列車在車站與彎道附近整列飄到軌道旁的問題，車廂沿指派股道逐節轉彎，不再因鄰車靠近而橫移": "Fixed whole trains drifting beside the rails near stations and curves. Each carriage follows its assigned track through bends without shifting sideways when another train approaches.",
    "改善立體地圖拖曳與旋轉的流暢度，保留完整列車與建築細節；切換地形後，建築輪廓也會回到正確高度": "Improved dragging and rotating the 3D map while keeping complete trains and building detail. Building outlines now return to the correct height when terrain is switched.",
    "山線三義隧道段的軌道改用實際路線重畫，列車經過時不再偏離軌道": "The Mountain Line's Sanyi tunnel section is redrawn along its real route, so trains no longer appear to drift off the track there.",
    "台鐵誤點加大時，列車改成慢速前進，不再停在原地等誤點追上": "When a TRA train's delay grows, it now keeps creeping forward instead of freezing in place, then picks up the next station's arrival time.",
    "放空的跟車視角改成貼著車身的立體視角，看得到列車在軌道上跑，速度也放回實際車速；放空時的配樂改播完整曲庫": "Ambient mode's follow view now sits right beside the train in 3D, so you can watch it run along the track at its real speed. Ambient music now draws on the full library too.",
    "修正車站看板更新時，已捲到公車資訊的位置被往回拉的問題": "Station board refreshes now preserve your scroll position in the bus information section.",
    "近景列車依推估股道分流，少量交疊會暫時靠旁避讓；捷運到站時保留立體車身。阿里山林鐵暫不套股道，停站的車不再畫到軌道外；阿里山、祝山、神木一帶補畫站內與之字形折返股道": "Close-up trains use inferred tracks, with temporary visual yielding for remaining overlaps. Metro trains keep their 3D bodies when stopping at stations. The Alishan Forest Railway skips inferred tracks for now, so trains waiting at its stations no longer appear off the rails, and its drawn track now reaches into Alishan, Zhushan and the switchback spurs around Shenmu.",
    "推估股道": "Inferred track",
    "衛星地圖上的地標與車站改用模型原色，建築透視可依需要切換": "Landmarks and stations on the satellite map now use their original model colors. Building transparency can be switched on when needed.",
    "跟車卡收起後保持單行，編組說明留在展開資訊中；暗色改用精簡玻璃卡，結束按鈕更容易點擊": "Collapsed train cards now stay on one row, with formation details in the expanded view. Dark mode uses a compact glass card with an easier-to-tap End button.",
    "加入 22 款精修立體車站與地標，放大可看細節、縮小自動簡化，並保留建築透視": "Added 22 detailed 3D stations and landmarks, with close-up details, lighter distant models, and transparent building views.",
    "修正起伏地圖中軌道被丘陵切斷、列車鑽入地底的問題，山區行駛保持連續可見": "Fixed tracks being cut off by hills and trains sinking below terrain, keeping mountain journeys continuously visible.",
    "修正列車透過建築物顯示時，被道路蓋住的問題，穿越路口時車身保持連續可見": "Fixed roads covering trains seen through transparent buildings, keeping the train visible as it crosses roads.",
    "月台資料未提供時，列車資訊、查詢摘要與車站看板都不顯示月台欄位，也不留下提示文字": "When platform information is unavailable, train details, search summaries and station boards omit both the field and placeholder text.",
    "台鐵列車資訊與車站看板支援官方月台號碼；沒有資料、尚未確定、過期或回放時自動收起，不留空欄": "TRA train details and station boards now support official platform numbers. The field stays hidden when unavailable, unassigned, expired or in replay.",
    "開啟": "On",
    "跟車新增「車頭朝上」開關，預設關閉；想讓車頭方向朝向畫面上方時可自行開啟，指北仍隨時有效": "Head-up following is now optional and off by default. Turn it on to keep the front of the train at the top of the view; north reset remains available.",
    "跟車時預設不自動旋轉地圖；可在「更多」開啟「跟車時車頭朝上」。近景可手動側看完整編組，指北隨時回正。": "Following does not rotate the map by default. Enable head-up following in More if you prefer. At close range, rotate to see the full formation from the side; north reset remains available.",
    "跟車時車頭朝上": "Head-up train following",
    "立體列車": "3D trains",
    "列車編組": "Train formation",
    "完整編組": "Full formation",
    "三節示意": "3-car illustration",
    "3 節示意": "3-car illustration",
    "地形": "Terrain",
    "平坦": "Flat",
    "起伏試驗": "Terrain trial",
    "列車大小": "Train size",
    "Q 版": "Q-style",
    "容易辨認": "Readable",
    "原始比例": "True scale",
    "顯示列車": "Trains shown",
    "全部近景": "All nearby",
    "只看選取": "Selected only",
    "建築透視": "Building view",
    "透明": "Transparent",
    "一般": "Normal",
    "透視顯示": "See-through view",
    "透視": "See-through",
    "實體": "Solid",
    "賞車視角": "Train camera",
    "側拍": "Side view",
    "環繞": "Orbit",
    "地表起伏示意": "Illustrated surface relief",
    "立體顯示載入失敗，請重試": "3D view could not load. Please try again.",
    "這台裝置跑新地景比較吃力，已切回原本的地景": "The new landscape is too heavy for this device, so the map switched back to the original one.",
    "{n} 節 · 標準編組": "{n} cars · standard formation",
    "{n} 節 · 推估編組": "{n} cars · estimated formation",
    "{n} 分節 · 標準編組": "{n} sections · standard formation",
    "3 節示意 · 當班編組待確認": "3-car illustration · actual formation unconfirmed",
    "放大地圖即可看見立體列車。完整編組依車型或路線標準；缺少當班資料時顯示三節示意。起伏為地表顯示，非實測軌道高程。透視顯示同時管建築與地下列車，切到實體就看得到地下列車原本的顏色。": "Zoom in to see 3D trains. Full formations use vehicle or route standards; unknown formations use a 3-car illustration. Terrain represents the ground surface, not surveyed track elevation. See-through view covers both buildings and underground trains: switch to Solid to see underground trains in their own colors.",
    "近景自動顯示沿軌行駛的立體列車，可切換完整編組、地形起伏與建築透視；保留亮色琺瑯、暗色霓虹，以及車站看板與指北操作": "Zoom in to see 3D trains running along the tracks, with full formations, terrain relief and transparent buildings. Light enamel and dark neon designs, station boards and north reset remain available.",
    '轉乘站的官方來車資料換班時，偶爾會短暫缺一個方向；現在看板會先補上該方向的班表': 'When the official arrival feed changes over between trains, one direction can briefly disappear at an interchange. The station board now fills that gap with the timetable for that direction.',
    'Android 1.5.0 完整加入繁中、English、日本語：App 介面、三種桌面小工具，以及列車跟隨、捷運等車與台鐵等站的鎖定畫面／Now Bar 會同步切換語言；沿用既有正式版更新時，原本的小工具、設定和資料都會保留': 'Android 1.5.0 fully adds Traditional Chinese, English and Japanese across the app, all three home-screen widgets, train following, metro waiting and TRA station tracking on the lock screen and Now Bar. Updating the existing release keeps your widgets, settings and data.',
    'Android 正式版進到 1.5.0，完整加入繁中、English、日本語。除了 App 內介面，捷運看板、台鐵／高鐵發車看板、鐵路＋捷運雙看板三種桌面小工具，以及列車跟隨、捷運等車和台鐵等站的鎖定畫面／Now Bar 都會使用 App 選定的語言；切換後立即重畫，不必刪除小工具或重開追蹤。使用原簽署版本覆蓋更新，既有設定、小工具與本機資料會保留': 'The Android release is now 1.5.0 with full Traditional Chinese, English and Japanese support. The metro board, TRA/HSR departure board and combined rail + metro widget, plus lock-screen and Now Bar cards for train following, metro waiting and TRA station tracking all use the language selected in the app. They refresh immediately when the language changes, without removing widgets or restarting tracking. The signed update preserves existing settings, widgets and on-device data.',
    '修好 iPhone App 的語言按鈕：上一個測試版漏帶英、日文字典，按了仍全顯示繁中；現在 App 會完整帶入三語資源。英文與日文文案也完成第二輪複核，統一日文的「鑑賞模式」、車次與乘車按鈕用語，並修順英文災害監看句子': 'Fixed the language buttons in the iPhone app: the previous test build omitted the English and Japanese dictionaries, so the interface stayed in Traditional Chinese. The app now bundles all three languages. A second copy review also standardized Japanese viewing-mode, train-number and ride-button wording and cleaned up the English hazard-monitoring sentence.',
    'iPhone 的動態島展開畫面增加圓角安全留白：捷運等車、台鐵等站與列車跟隨的內容都往內收，文字與「結束」按鈕不再被邊緣切掉；繁中、English、日本語一起套用；文字大小設定的目前值與詳細選項也會完整切換語言': 'Expanded Dynamic Island views now keep a safe margin from their rounded edges. Metro waiting, TRA station tracking and train following move inward so text and the End button are no longer clipped; the fix applies to Traditional Chinese, English and Japanese. The current text-size value and its detailed options now switch languages completely as well.',
    '資料狀態': 'Data status',
    '即時資料': 'Live data',
    '捷運看板': 'Metro boards',
    '發車看板（台鐵／高鐵）': 'Departure boards (TRA / High Speed Rail)',
    '鐵路＋捷運看板': 'Rail + Metro boards',
    '發車看板（鎖定畫面）': 'Departure boards (Lock Screen)',
    // 小工具尺寸（iOS 說明卡）；'大' 與下方字級設定共用同一鍵，值 'Large' 兩邊都對，不重複宣告
    '小': 'Small',
    '中': 'Medium',
    '矩形': 'Rectangular',
    '重播中': 'Replaying',
    '時段': 'Service period',
    '目前車數': 'Trains now',
    '目前沒有即時或重播狀態': 'No live or replay status is available',
    '標準': 'Standard',
    '顯示與字級': 'Display and text size',
    '大': 'Large',
    '特大': 'Extra large',
    '「大」只放大字級與列高，功能位置不變。「特大」會把誤點、方向這類次要欄位收進列的「更多」。': 'Large increases text and row height without moving features. Extra large moves secondary fields such as delays and direction into each row’s More section.',
    '跟隨系統字級': 'Follow system text size',
    '系統字級調到輔助使用級別時自動切到特大，調回來就跟著回來': 'Automatically uses Extra large at accessibility text sizes, then returns when the system size does',
    '（跟隨系統）': ' (follows system)',
    '預覽': 'Preview',
    '還有 4 分': '4 min to go',
    '花蓮 → 樹林 · 終點 19:25 抵達': 'Hualien → Shulin · arrives at terminus 19:25',
    '階數＝': 'Scale =',
    '標準 1.0': 'Standard 1.0',
    '大 1.25': 'Large 1.25',
    '特大 1.5': 'Extra large 1.5',
    '，同一顆倍率同時吃字級、列高與觸控目標，所以不會出現「字大了但按鈕沒變大」。': '. The same scale applies to text, row height and tap targets, so buttons grow together with the text.',
    '非即時': 'Not live',
    '回到現在': 'Back to now',
    '可轉乘': 'Transfers', '轉 {routes}': 'Transfer: {routes}', '列車進站': 'Train arriving',
    '成追線': 'Chengzhui Line', '東部幹線': 'Eastern Trunk Line', '集集線': 'Jiji Line',
    '六家線': 'Liujia Line', '內灣線': 'Neiwan Line', '平溪線': 'Pingxi Line',
    '深澳線': 'Shen’ao Line', '沙崙線': 'Shalun Line', '南迴線': 'South Link Line',
    '蘇澳線': 'Su’ao Line', '西部幹線（山線）': 'Western Trunk Line (Mountain Line)', '海線': 'Coast Line',
    '尚未發車': 'Not departed', '回到列車': 'Return to train', '解除跟隨鎖定': 'Unlock following',
    '加入最愛車站': 'Add station to favourites', '移除最愛車站': 'Remove station from favourites',
    '已加入最愛車站': 'Station added to favourites', '已移除最愛車站': 'Station removed from favourites',
    '站台預告與地圖列車共用同一份即時身分與時間軸': 'Platform arrivals and map trains share the same live identity and timeline',
    '可點選已連結的班次跟隨動畫': 'Tap a linked service to follow it', '可點選的班次可跟隨動畫': 'Tap an available service to follow it',
    '目前班次未連結動畫': 'These arrivals are not currently linked to the animation', '未連結動畫': 'Not linked to animation',
    '官方到站時間；目前無法唯一對應動畫班次': 'Official arrival time; this service cannot currently be matched uniquely to an animated train',
    '北捷班次直接顯示官方即時倒數': 'Taipei Metro services use the official live countdown',
    '（其他系統部分路線為班距推算）': ' (some routes on other systems are estimated from headways)',
    '中和新蘆線': 'Zhonghe–Xinlu Line',
    '新北捷運': 'New Taipei Metro', '桃園捷運': 'Taoyuan Metro',
    '台北捷運、桃園機捷、新北捷運（環狀・淡海・安坑・三鶯）、台中捷運與高雄捷運（含輕軌）同框運行，營運時段依官方即時資訊校正（台北捷運九線的列車位置與車站倒數都是官方逐班即時；三鶯線與台中捷運為班距推算）— 可在上方勾選要同時顯示的系統。': 'Taipei, Taoyuan, New Taipei, Taichung and Kaohsiung metro and light-rail systems run together, with service hours corrected by official live information. On all nine Taipei Metro lines, train positions and station countdowns come from official per-train live data; the Sanying Line and Taichung Metro use headway-based estimates. Choose systems above to show them together.',
    '台鐵、高鐵與阿里山林鐵皆依真實時刻表運行（台鐵回到現在時刻自動套用即時誤點；林鐵依官方公告時刻表，無即時資訊）— 點列車跟隨、點車站看班次，或按地圖角落「探」看今日亮點。': 'TRA, high-speed rail and Alishan Forest Railway trains follow official timetables. TRA live delays apply at the current time; Alishan has no live data. Tap a train to follow it or a station for arrivals, or use the button in the map corner for today’s highlights.',
    '台北捷運、新北捷運（環狀線・淡海・安坑・三鶯）與桃園機捷同框運行，營運時段依官方即時資訊校正（台北捷運九線的列車位置與車站倒數都是官方逐班即時；三鶯線為班距推算）— 可在上方勾選要同時顯示的系統，拖曳、縮放地圖看看。': 'Taipei, New Taipei and Taoyuan metro systems run together, with service hours corrected by official live information. On all nine Taipei Metro lines, train positions and station countdowns come from official per-train live data; the Sanying Line uses headway-based estimates. Choose systems above, then drag or zoom the map.',
    '台中捷運與高雄捷運同框，高捷與輕軌營運時段依官方到站看板校正（台中捷運為班距推算）— 可在上方勾選要同時顯示的系統。': 'Taichung and Kaohsiung metro systems run together. Kaohsiung Metro and light rail use official arrival-board corrections; Taichung is estimated from headways. Choose systems above to show them together.',
    '各線列車在城市裡穿梭，列車位置與車站倒數都是官方逐班即時（含文湖線、環狀線）— 拖曳、縮放看看。': 'Trains on every line run across the city, and their positions and station countdowns come from official per-train live data, Wenhu and Circular lines included. Drag or zoom the map to take a look.',
    '三鶯線串起土城、三峽與鶯歌（2026-06-30 通車，9/1 起正式營運，每日 06:00–24:00 行駛，此時段外看不到車；軌島的資料來源沒有逐班時刻，班次依官方班距推算）— 拖曳、縮放看看。': 'The Sanying Line links Tucheng, Sanxia and Yingge. Opened on 30 June 2026 and in regular fare service since 1 September, it runs daily from 06:00 to 24:00; Rail Island’s data sources have no per-train timetable, so trains are estimated from official headways.',
    '跟隨鎖定中：地圖固定列車置中——點擊或直接拖曳地圖解鎖，可自由瀏覽': 'Following locked: the map keeps the train centred. Tap or drag the map to unlock and browse freely.',
    '自由瀏覽中：點擊回到列車，恢復置中跟隨': 'Browsing freely: tap to return to the train and resume centred following.',
    '列車已離開官方即時名冊': 'The train has left the official live roster.',
    '車廂擁擠度（北捷官方）': 'Car crowding（official Taipei Metro data）',
    '車廂擁擠度（桃捷官方）': 'Car crowding (official Taoyuan Metro data)',
    '跟隨 {train} 次・近 30 天最糟單日全程誤點 {worst} 分、平均 {average} 分、{days} 天有紀錄': 'Follow train {train} · Past 30 days: worst full-route delay {worst} min, average {average} min, {days} days recorded',
    '最糟 {worst} 分・平均 {average} 分・{days} 天': 'Worst {worst} min · avg {average} min · {days} days',
    '最糟{worst}分・平均{average}分・{days}天': 'Worst {worst} min · avg {average} min · {days} days',
    '更新紀錄': 'Updates',
    '最後更新：{date}': 'Last updated: {date}',
    '最近更新': 'Recent updates',
    '完整更新歷史（依主題分類）': 'Earlier updates by topic',
    '資料來源與授權': 'Data sources and licences',
    '北捷': 'Taipei Metro', '新北捷': 'New Taipei Metro', 'Ko-fi（信用卡 / PayPal）': 'Ko-fi（credit card / PayPal）',
    '台鐵官方 OpenData（ods.railway.gov.tw）——每日時刻表、車站基本資料、車種代碼表，依「政府資料開放授權條款」使用': 'TRA OpenData (ods.railway.gov.tw): daily timetables, station information and train-class codes, used under Taiwan’s Open Government Data Licence.',
    '交通部運輸資料流通服務平臺（TDX）——高鐵、北捷／機捷／新北捷（淡海・安坑・三鶯）／中捷／高捷（含輕軌）的路線幾何、站序、逐班時刻表與班距資料，依 TDX《資料授權利用條款》使用': 'Transport Data eXchange (TDX) of the Ministry of Transportation and Communications: route geometry, station order, timetables and headways for Taiwan High Speed Rail and for Taipei, Taoyuan, New Taipei, Taichung and Kaohsiung metro and light rail systems, used under the TDX data licensing terms.',
    '台鐵即時誤點與車站地址介接交通部 TDX 平臺（TrainLiveBoard／Station，每分鐘更新）': 'TRA live delays and station addresses from the Ministry of Transportation TDX TrainLiveBoard and Station APIs, refreshed every minute.',
    '臺北捷運各線與環狀線的秒級到站倒數取自臺北大眾捷運股份有限公司「臺北捷運 API」（會員申請制），依「政府資料開放授權條款」使用': 'Second-by-second arrivals for Taipei Metro and the Circular Line come from Taipei Rapid Transit Corporation’s member API under the Open Government Data Licence.',
    '淡海輕軌・安坑輕軌的即時列車動態引用自新北大眾捷運股份有限公司官網「列車動態」公開頁面，著作權屬該公司所有': 'Live train movements for Danhai and Ankeng light rail come from New Taipei Metro’s public train-status pages; copyright remains with the operator.',
    "台鐵軌道及阿里山林鐵的 TDX 缺口補線取自 © OpenStreetMap 貢獻者（ODbL），經 Overpass／OSM API；3D 地圖的鐵路、捷運與輕軌軌道幾何（含站場股道、橋梁與隧道）也取自 © OpenStreetMap 貢獻者（ODbL），經 Overpass，橋隧位置另以內政部國土測繪中心「臺灣通用電子地圖」的鐵路、高鐵、捷運圖層校正（政府資料開放授權條款第1版）": "Gaps in TRA and Alishan Forest Railway geometry are filled from © OpenStreetMap contributors (ODbL) through the Overpass and OSM APIs. Track geometry for railways, metro and light rail on the 3D map (including station tracks, bridges and tunnels) also comes from © OpenStreetMap contributors (ODbL) through Overpass, with bridge and tunnel positions checked against the railway, high-speed rail and metro layers of the National Land Surveying and Mapping Center's Taiwan e-Map (Taiwan Government Data Open Licence 1.0).",
    "地形取自內政部 20 公尺網格數值地形模型（經 Mapterhorn，政府資料開放授權條款第1版）；衛星影像取自 Copernicus Sentinel-2（Contains modified Copernicus Sentinel data 2025–2026）；建物輪廓、道路與水域取自 Overture Maps Foundation（© OpenStreetMap 貢獻者，ODbL；部分建物輪廓取自東亞建物資料集 Shi 等 2023，CC BY 4.0）；臺北市部分建物的樓層數取自臺北市建築管理工程處「臺北市建築執照套繪圖」（政府資料開放授權條款第1版）；臺中市多數建物的輪廓、樓層與構造取自臺中市政府數位發展局「臺中市建物GIS圖資（114年版本）」（政府資料開放授權條款第1版）；建物高度（估計樓層）：GHS-BUILT-H R2023A，歐盟執委會聯合研究中心（JRC）；Pesaresi, M.; Politis, P. (2023)，doi:10.2905/85005901-3A49-48DD-9D19-6261354F56FE。註明來源即可重用；地表覆蓋 © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium": "Terrain from the Ministry of the Interior 20 m digital terrain model (via Mapterhorn; Taiwan Government Data Open Licence 1.0); satellite imagery from Copernicus Sentinel-2 (Contains modified Copernicus Sentinel data 2025–2026); building footprints, roads and water from the Overture Maps Foundation (© OpenStreetMap contributors, ODbL; some building footprints from the East Asian building dataset by Shi et al. 2023, CC BY 4.0); floor counts for some Taipei buildings from the Taipei City Construction Management Office's building permit drawings (Taiwan Government Data Open Licence 1.0); outlines, floor counts and structure for most Taichung buildings from the Taichung City Government Digital Development Bureau's Taichung building GIS data (2025 edition; Taiwan Government Data Open Licence 1.0); building height (estimated floors): GHS-BUILT-H R2023A, European Commission Joint Research Centre (JRC); Pesaresi, M.; Politis, P. (2023), doi:10.2905/85005901-3A49-48DD-9D19-6261354F56FE (reuse with attribution); land cover © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium",
    "月台人潮": "Platform crowds",
    "月台視角裡的人多人少，北捷各站參考臺北市資料大平臺「臺北捷運每日分時各站OD流量統計資料」（臺北大眾捷運股份有限公司，2026 年 11 月，政府資料開放授權條款第1版）；其他車站為推估": "How busy platforms look in platform view: Taipei Metro stations are based on “Taipei Metro hourly origin–destination ridership by station” from Taipei City’s open data platform (Taipei Rapid Transit Corporation, November 2026, Open Government Data License, version 1.0). Other stations are estimates",
    "林相": "Forest type",
    "阿里山林鐵祝山線一帶的針葉林與闊葉林分布取自內政部國土測繪中心「國土利用現況調查」（2022 年，政府資料開放授權條款第1版）；混生比例與每棵樹的樣子為示意": "Coniferous and broadleaf forest around the Alishan Forest Railway Zhushan Line is from the Land Use Investigation by the National Land Surveying and Mapping Center, Ministry of the Interior (2022, Open Government Data License, version 1.0); the mix within each forest type and the look of each tree are illustrative",
    "機場捷運的車廂擁擠度引用自桃園大眾捷運股份有限公司官網「列車動態資訊」公開頁面，著作權屬該公司所有": "Carriage crowding on the Taoyuan Airport MRT comes from Taoyuan Metro’s public train-status page; copyright remains with the operator.",
    "跟車天氣與地景模式的雷達回波、測站與雨量站觀測取自交通部中央氣象署開放資料（資料來源：中央氣象署），依「政府資料開放授權條款－第1版」使用": "Radar echoes and weather-station and rain-gauge observations for train-follow weather and landscape mode come from Central Weather Administration open data (Source: Central Weather Administration), used under Taiwan’s Open Government Data License, version 1.0.",
    "車站看板的台語站名拼音與發音取自教育部《臺灣台語常用詞辭典》（sutian.moe.edu.tw）附錄的火車線與捷運線站名，著作權屬教育部，依「創用 CC 姓名標示-禁止改作 3.0 臺灣」授權條款使用；錄音原樣播放、未經改作。高鐵與三鶯線沿用同名車站的讀音": "Taiwanese (Taigi) station names and pronunciation on station boards come from the Ministry of Education's online Taiwanese (Taigi) dictionary (sutian.moe.edu.tw), appendix lists of railway and metro station names. © Ministry of Education, used under CC BY-ND 3.0 Taiwan; recordings are played as published, unmodified. High speed rail and Sanying Line stations use the reading of the same-named station",
    "台語站名發音": "Taiwanese (Taigi) station name pronunciation",
    "播放台語站名：{tl}": "Play the Taiwanese station name: {tl}",
    "台語": "Taigi",
    "桃捷": "Taoyuan Metro",
    'OpenFreeMap（© OpenFreeMap © OpenMapTiles © OpenStreetMap 貢獻者，街道圖）、Esri World Imagery（衛星影像）與內政部「直轄市、縣市界線」（離線海陸輪廓，政府資料開放授權條款第1版）': 'OpenFreeMap (© OpenFreeMap, © OpenMapTiles and © OpenStreetMap contributors; street map), Esri World Imagery (satellite imagery), and Ministry of the Interior city and county boundaries (offline land-and-sea outline; Taiwan Government Data Open Licence 1.0).',
    'OpenFreeMap（© OpenFreeMap © OpenMapTiles © OpenStreetMap，街道圖）、Stadia Maps（© Stadia Maps © OpenMapTiles © OpenStreetMap，街道圖退路）、Esri World Imagery（衛星影像）與內政部「直轄市、縣市界線」（離線海陸輪廓，政府資料開放授權條款第1版）': 'OpenFreeMap (© OpenFreeMap, © OpenMapTiles and © OpenStreetMap; street map), Stadia Maps (© Stadia Maps, © OpenMapTiles and © OpenStreetMap; street-map fallback), Esri World Imagery (satellite imagery), and Ministry of the Interior city and county boundaries (offline land-and-sea outline; Taiwan Government Data Open Licence 1.0).',
    '第三方軟體授權': 'Third-party software licences',
    '狀態': 'Status', '資料源連線狀態頁': 'Data-source status',
    '本站為個人愛好者專案，與台灣鐵路公司及各捷運公司皆無關。台鐵套用官方即時誤點；北捷與環狀線營運時段依北捷官方秒級到站倒數逐班校正位置（環狀線由新北捷運營運，其到站倒數同源於北捷到站看板）；高捷、桃園機捷與高雄輕軌依官方到站看板即時校正；新北捷運淡海輕軌與安坑輕軌依官方列車動態即時校正；其餘捷運／輕軌依當日官方時刻表推演（軌島的資料來源沒有部分路線的逐班時刻，這些路線為班距推算）。實際到離站時刻請以各營運機構官方資訊為準。': 'Rail Island is an independent hobby project and is not affiliated with any railway operator. Supported systems use official live delay, arrival-board or train-movement data; others are simulated from official daily timetables or published headways. Always follow the operator’s official information for actual arrivals and departures.',
    '原始碼公開，歡迎貢獻': 'Source available—contributions welcome',
    '覺得有幫助？請支持開發者': 'Enjoying Rail Island? Support its developer',
    '感謝你的支持！': 'Thank you for your support!', '或銀行轉帳': 'Or make a bank transfer', '複製': 'Copy',
    '本專案為免費工具、原始碼公開可查，您的支持幫助我們維護伺服器與持續改善內容': 'Rail Island is free to use and its source is available for inspection. Your support helps cover servers and ongoing improvements.',
    '隱私與服務條款': 'Privacy and terms', '隱私': 'Privacy', '條款': 'Terms', '帳號與資料刪除': 'Delete account and data',
    '關於': 'About', '本站為個人愛好者專案，與台灣鐵路公司及各捷運公司皆無關。': 'An independent hobby project, not affiliated with Taiwan’s railway or metro operators.',

    '車站特色': 'Station highlight', '站等': 'Station class', '特等站': 'special-class station', '一等站': 'first-class station',
    '台鐵{tier}　鐵路運輸的重要節點': 'TRA {tier} · a major railway hub',
    '平溪線放天燈的中心，鄰近十分瀑布，鐵軌從老街店家門前穿過': 'The heart of Pingxi Line sky-lantern culture, near Shifen Waterfall, with trains running directly through the old street.',
    '平溪老街與天燈的故鄉，山城小站': 'A mountain-town station known for Pingxi Old Street and sky lanterns.',
    '平溪線終點，日式木造站房（歷史建築）與老街': 'Pingxi Line terminus with a historic Japanese wooden station and old street.',
    '昔日產煤重鎮，如今以「貓村」聞名，保有煤礦遺跡': 'A former coal-mining centre now famous for its cat village and mining remains.',
    '無公路可達，只能搭火車或徒步抵達的秘境小站': 'A secluded station with no road access, reachable only by train or on foot.',
    '集集線代表站，綠色隧道與檜木老站房': 'The signature Jiji Line station, known for its green tunnel and old cypress station building.',
    '集集線終點，昔日木業小鎮，有「最後的火車站」之稱': 'Jiji Line terminus and former timber town, nicknamed “the last railway station.”',
    '集集線起點，與縱貫線在此交會': 'Starting point of the Jiji Line, connecting with the Western Trunk Line.',
    '內灣線終點，內灣老街與吊橋': 'Neiwan Line terminus by Neiwan Old Street and its suspension bridge.',
    '因存廢故事而得名的「愛情車站」': 'The “Love Station,” preserved after a celebrated community campaign.',
    '緊鄰海岸，有「最靠近海的車站」之稱': 'Right beside the coast and often called Taiwan’s closest station to the sea.',
    '國立海洋科技博物館的門戶車站': 'Gateway station to the National Museum of Marine Science and Technology.',
    '福隆海水浴場與福隆便當的所在': 'Home of Fulong Beach and the famous Fulong railway lunchbox.',
    '往九份、金瓜石的門戶，平溪／深澳線轉乘站': 'Gateway to Jiufen and Jinguashi and a transfer station for the Pingxi and Shen’ao lines.',
    '「追分成功」吉祥車票的一端，日式木造站房': 'One end of the auspicious “Zhuifen–Chenggong” ticket, with a Japanese wooden station.',
    '「追分成功」吉祥車票的另一端': 'The other end of the auspicious “Zhuifen–Chenggong” ticket.',
    '海線僅存的日式木造車站之一': 'One of the Coast Line’s surviving Japanese wooden stations.',
    '海線日式木造老站': 'A historic Japanese wooden station on the Coast Line.',
    '海線最靠海的木造車站': 'The Coast Line’s wooden station closest to the sea.',
    '縱貫線南段的日式木造車站': 'A Japanese wooden station on the southern Western Trunk Line.',
    '子母隧道與觀海月台，攝影人的秘境': 'Known for its paired old tunnels and sea-view platform, a favourite hidden photography spot.',
    '「永保安康」吉祥車票的一端，日式木造站房': 'One end of the auspicious “Yongkang–Bao’an” ticket, with a Japanese wooden station.',
    '南部平原上的木造老站': 'A historic wooden station on Taiwan’s southern plains.',
    '伯朗大道與池上便當的故鄉': 'Home of Brown Boulevard and the Chishang railway lunchbox.',
    '花東縱谷的稻香小鎮': 'A rice-growing town in the East Rift Valley.',
    '全台運量最大車站，台鐵、高鐵、捷運三鐵共構': 'Taiwan’s busiest station, shared by TRA, high-speed rail and Taipei Metro.',
    '現存最古老的站房之一（1913 年，國定古蹟）': 'One of Taiwan’s oldest surviving station buildings, completed in 1913 and now a national monument.',
    '扇形車庫「火車頭旅館」的所在': 'Home of Changhua’s fan-shaped roundhouse, the “locomotive hotel.”',
    '阿里山森林鐵路的起點': 'Starting point of the Alishan Forest Railway.',
    '東部鐵路的門戶大站': 'A major gateway station for eastern Taiwan.',
    '南迴與台東線交會的東南門戶': 'Southeastern gateway where the South Link and Taitung lines meet.',
    '縱貫線最北端的端點站': 'Northern terminus of the Western Trunk Line.',
    '西部幹線南端，南迴鐵路的起點': 'Southern end of the western main line and starting point of the South Link Line.',

    '初乘紀念': 'First journey', '完成第一趟完乘': 'Complete your first full journey',
    '月台常客': 'Platform regular', '完乘 5 趟': 'Complete 5 journeys',
    '鐵道魂': 'Railway spirit', '完乘 15 趟': 'Complete 15 journeys',
    '百里行者': '100 km traveller', '累積完乘 100 km': 'Travel 100 km in completed journeys',
    '半島縱走': 'Island trekker', '累積完乘 500 km': 'Travel 500 km in completed journeys',
    '千里鐵道': '1,000 km railway', '累積完乘 1,000 km': 'Travel 1,000 km in completed journeys',
    '五千公里俱樂部': '5,000 km club', '累積完乘 5,000 km': 'Travel 5,000 km in completed journeys',
    '一氣呵成': 'One long run', '單趟完乘 300 km 以上': 'Complete a journey of at least 300 km',
    '站站是風景': 'Every stop a view', '完乘一班停靠 50 站以上的慢車': 'Complete a train journey with at least 50 stops',
    '早鳥': 'Early bird', '完乘一班清晨 6 點前發車的列車': 'Complete a train departing before 6 a.m.',
    '夜行者': 'Night rider', '完乘一班晚上 10 點後發車的列車': 'Complete a train departing after 10 p.m.',
    '山海平原': 'Mountains, sea and plains', '跟著山海號或平原號連續跟滿半圈（臺北→折返點枋寮）': 'Follow Shanhai or Pingyuan continuously for half a circuit, from Taipei to Fangliao',
    '一日三乘': 'Three in a day', '同一天完乘 3 趟': 'Complete 3 journeys in one day',
    '傾斜雙雄': 'Tilting duo', '收集太魯閣號與普悠瑪號兩枚傾斜式車種章': 'Collect both Taroko and Puyuma tilting-train stamps',
    '明星集郵冊': 'Star train album', '收集所有明星列車章': 'Collect every star-train stamp',
    '車種全圖鑑': 'Complete train gallery', '收集全部車種章': 'Collect every rolling-stock stamp',
    '支線制霸': 'Branch-line master', '六條支線全數完乘': 'Complete all six branch lines',
    '車站巡禮': 'Station pilgrimage', '車站收集達 25 座': 'Collect 25 stations',
    '百站達成': '100 stations', '車站收集達 100 座': 'Collect 100 stations',
    '通勤的證明': 'Commuter credentials', '同一段路來回搭滿 100 次': 'Travel the same segment 100 times',
    '老通勤族': 'Veteran commuter', '同一段路來回搭滿 500 次': 'Travel the same segment 500 times',
    '明星列車': 'Star trains', '車種圖鑑': 'Rolling-stock gallery', '支線行腳': 'Branch-line journeys',
    '還沒搭過——點我去搭一班': 'Not collected yet—ride one now', '已收藏': 'Collected', '點我重播': 'Replay',
    '成就徽章': 'Achievement badges', '巡': 'P', '巡軌島民': 'Track Patrol Islander', '謝謝你一趟一趟搭車回報，讓地圖上的車更準': 'Thank you for recording ride after ride and making the trains on the map more accurate.', '謝謝你回報問題，把軌島修得更好': 'Thank you for reporting issues and helping make Rail Island better.', '創': 'F', '創始島民': 'Founding Islander', '謝謝你在最早的時候就決定支持軌島': 'Thank you for supporting Rail Island from the beginning.',
    '車站收集': 'Station collection', '到訪 {n}': '{n} visited', '路段 {n}': '{n} segments', '最常搭 {segment} {n} 次': 'Most travelled: {segment}, {n} times',
    '收起 ▴': 'Show less ▴', '還有 {n} 座 ▾': '{n} more stations ▾', '跟完': 'Followed', '搭過': 'Travelled', '到訪': 'Visited', '{n} 次': '{n} times', '最近 {date}': 'Latest {date}',
    '路線完乘': 'Route completion', '全線走完 {n}': '{n} routes completed', '收集地圖——全路網轉灰，只有你搭過的區間亮起': 'Collection map—only the segments you have travelled remain highlighted',
    '{n} 條線・{km} km': '{n} routes · {km} km', '還沒有搭乘記錄——用跟車面板的「我上車了」開始收集': 'No travel records yet—use “I’m on board” in the follow panel to start collecting.',
    '圖鑑': 'Gallery', '無固定車次': 'No fixed service', '點看介紹': 'View story', '看 {name} 介紹': 'Read about {name}',
    '觀光列車・無固定班次，開行日期與車次以台鐵公告為準': 'Tourist train without a fixed daily service. Check TRA announcements for dates and train numbers.',
    '每天跑的車次不同，以台鐵公布的班表為準': 'It runs different trains each day, following the schedule published by TRA.',
    '寶可夢30周年主題列車': 'Pokémon 30th Anniversary Train',
    '今日最長征': 'Longest journey today', '開最久': 'Longest running time', '停最多站': 'Most stops', '平均最快': 'Fastest average speed',
    '{h} 小時 {m} 分': '{h} hr {m} min', '{n} 站': '{n} stops', '約 {n} km/h': 'About {n} km/h', '今日 {n} 班': '{n} services today',
    '行駛中': 'Running', '重播': 'Replay', '{time} 發': 'Departs {time}', '跟隨 {train} 次': 'Follow train {train}', '{train}次': 'Train {train}',
    '從 {n} 班車裡挑出來的 · 點列車跟隨、點活動飛到那一站': 'Highlights selected from {n} trains · tap a train to follow or an event to visit its station',
    '特別列車出沒中': 'Special trains running now', '今日之最': 'Today’s highlights', '支線小火車': 'Branch-line trains', '準點排行': 'Punctuality ranking',
    // 探索面板的週末活動入口列。🔴 這兩個鍵在 en 這一邊【只能各出現一次】——同鍵出現兩次時
    // 後者會靜默蓋掉前者(本 repo 既有的坑),而把字典攤平成表格複核結構上照不到。
    // 🔴「鐵道活動」刻意不含期間字樣:期間(本週末／春節連假／假日…)由 API 的 span.label 給,
    // 而那是中文、不會因為 ?lang=en 就變英文,所以非中文介面用「label · 譯名」的形狀併起來
    // (與 weekend.html 的 h1 同一種做法),不是把兩個詞直接黏成 "This weekendRail events"。
    '鐵道活動': 'Rail events', '{n} 場': { one: '{n} event', other: '{n} events' },
    '近 30 天最準點的 10 班車，依單日最糟全程誤點排序（同分再比平均誤點、有紀錄天數、車次號）；至少 20 天有紀錄才列入計算，資料來源台鐵': 'The 10 most punctual trains over the past 30 days, ranked by their worst full-route delay day. Ties use average delay, days recorded and train number; at least 20 days of TRA records are required.',
    '觀光列車圖鑑（無固定車次）': 'Tourist-train gallery (no fixed service)'
  });

  Object.assign(messages.ja, {
    "進行中": "開催中",
    "{date} 起": "{date}から",
    "沿線": "沿線",
    "地圖上的立體列車改成放大的 Q 版三節，遠看也看得清楚；可在「觀看」→「列車」→「列車大小」切回": "地図の3D列車を大きな3両のデフォルメ表示にしました。遠くからでも見やすく、「表示」→「列車」→「列車の大きさ」で戻せます",
    "車庫畫面多了「換列車」鈕，全畫面和場景頁也能直接換車": "車庫に「車両を変える」ボタンを追加。全画面や情景ページでも切り替えられます",
    "「觀看」→「列車」新增誤點外框：台鐵車牌與圓點外加一圈，顏色照現在誤點幾分鐘由綠轉紅，車種色保留": "「表示」→「列車」に「遅延の枠」を追加：台鉄の列車札と点の外周に、現在の遅れに応じて緑から赤へ変わる枠を表示。車種の色はそのまま",
    "平交道補上鶯歌到鳳鳴之間的尖山埔路，全台共 347 處（謝謝網友回報）": "鶯歌–鳳鳴間の尖山埔路踏切を追加し、全台で 347 か所になりました（ご報告ありがとうございます）",
    "通行證的自製列車擴成 6 列，住進新的 3D 扇形車庫「軌島機務段」：每列有成就、頭牌和車牌框，還能親手發車；登入同帳號，車隊跨裝置同步（目前網站版）": "パスの自作列車が最大6編成になり、新しい3D扇形庫「軌島機関区」に入りました。列車ごとに実績・ヘッドマーク・車名板の枠があり、手動発車もできます。同じアカウントでログインすると編成が端末間で同期されます（現在はウェブ版のみ）",
    "捷運路線圖頁拿掉已結束的設計展疏運附註，頁面日期和時刻表抓取日也改成實際資料日期": "路線図ページから終了したデザイン展の輸送対策の注記を外し、ページ日付と時刻表の取得日も実際のデータに合わせました",
    "進車庫會隨機放背景音樂，離開就收掉；頂列和場景頁多了音樂鈕，關過音樂就不自動放": "車庫に入るとランダムに BGM が流れ、出ると止まります。上部バーと情景ページの音楽ボタンでオフにすると、自動再生しなくなります",
    "區間車列車卡新增車型推估：依鐵道維基館運用表標出 EMU500／600／700／800／900，實際以當日調度為準": "区間車の列車カードに推定車種を追加：鉄道ウィキの運用表をもとに EMU500／600／700／800／900 を表示。実際の運用はその日の手配によります",
    "「觀看」→「列車」新增「顯示虛構專列」開關，關掉後地圖、看板和查詢只留真實列車": "「表示」→「列車」に「架空列車を表示」スイッチを追加。オフにすると地図、発車案内、検索は実在の列車だけになります",
    "車庫新增 11 座台鐵特色車站場景：新竹、台南、台中舊站、嘉義、保安、集集、冬山、高雄、大山、勝興、台北地下月台": "車庫に台鉄の特色ある駅の情景を 11 か所追加：新竹、台南、台中旧駅、嘉義、保安、集集、冬山、高雄、大山、勝興、台北地下ホーム",
    "EMU3000 新自強號的 3D 車模重新製作，外型更接近實車": "EMU3000 の 3D モデルを作り直し、実車に近づけました",
    "Q 版列車從側面看時，並行的列車不再互相穿過": "デフォルメ列車を横から見たとき、並走する列車がすり抜けなくなりました",
    "捷運：北捷列車在資料更新的瞬間不再往回跳一小段，落後時會在原地稍等再接著走": "MRT：台北MRTの列車がデータ更新の瞬間に少し後ろへ戻らなくなりました。遅れているときはその場で少し待ってから進みます",
    "台中捷運綠線首班車改回 06:00：交通部 TDX 資料已改回原本時刻，11/8 提早到 05:30 的那版不再採用，末班不變": "台中MRT緑線の始発を6:00に戻しました。交通部TDXのデータが元の時刻に戻ったため、11/8の5:30始発版は使いません（終電は変わりません）",
    "電腦版地圖的面板、卡片和右側觀看鈕不再互相疊住；存起來的地點星星改畫在面板下面，不會再蓋到對話框": "パソコン版の地図で、パネル・カード・右側の表示ボタンが重ならなくなりました。保存した地点の星はパネルの下に表示され、ダイアログに重なりません",
    "車庫新增 12 款車：EMU200、DR2800、S400、EMU400、0 系新幹線、總統花車等，各用 150 島民點數兌換": "車庫に12車種を追加しました（EMU200、DR2800、S400、EMU400、新幹線0系、貴賓車（花車）など）。各150島民ポイントで交換できます",
    "車庫場景與車款加上介紹，車款詳情多了「車款檔案」，列車卡 5 個車種各補一則小知識": "車庫のシーンと車両に紹介文を追加しました。車両の詳細に「車両データ」が加わり、列車カードは5車種に豆知識を1つずつ追加しました",
    "桃園機場捷運的車站看板與跟車卡多了車廂擁擠度：四節車廂各一格、顏色表示鬆緊，資料取自桃園捷運官網的列車動態；對不上是哪一列車時留白": "桃園空港MRTの駅の案内板と追跡カードに車両混雑度を追加しました。4 両それぞれ 1 マスで、混み具合を色で表示します。データは桃園メトロ公式サイトの列車動態で、どの列車か特定できないときは空欄になります",
    "台鐵列車在兩站之間的位置，改照校正懸賞錄到的實際行駛曲線來推（目前 95 條站間曲線），起步、進站的快慢更接近真車；還沒有實測的站間照舊用公式推算（謝謝幫忙錄程的島民）": "台鉄の列車の駅間の位置は、校正懸賞で記録された実際の走行曲線をもとに推定するようになりました（現在95本の駅間曲線）。加速・減速が実車により近くなります。実測のない駅間は従来どおり計算式で推定します（記録に協力してくださった島民の皆さん、ありがとうございます）",
    "台鐵單線區段原本畫成在站間錯身的對向列車，改成先到的那班進站停車，等對向列車通過再開（例如 410 次在東竹等 417 次）；那一站沒有空股道時，退到前面有空股道的站等": "台鉄の単線区間で、駅間ですれ違うように表示されていた対向列車は、先に着いた列車が駅に停車し、対向列車の通過後に発車するようになりました（例：410列車が東竹で417列車を待つ）。その駅に空いている線路がない場合は、手前の空いている駅で待ちます",
    "Q 版列車停在站裡時不再往旁邊滑開，一直貼著軌道線；疊在一起的兩列改由前後層次分開": "デフォルメ列車が駅に停車中でも横へ滑って線路から離れなくなりました。重なった列車は前後の層で分けて表示します",
    "地圖上的立體列車預設改成「容易辨認」的正常大小；想看 Q 版可在「觀看」→「列車」→「列車大小」切換，之前選過的照舊": "地図の3D列車の初期設定を、実物に近い「見やすく」の大きさにしました。デフォルメ表示は「表示」→「列車」→「列車の大きさ」で切り替えられます。以前に選んだ設定はそのままです",
    "App 的 AI 排行程：說了目的地就直接排，不再反問幾點出發；排完可以再補一句，例如「早上八點」": "アプリのAI経路検索：行き先を入れるとすぐに経路を出し、出発時刻を聞き返さなくなりました。続けて「朝8時」のように一言足せます。",
    "電腦首頁的開場畫面照最新的地景地圖重新錄過，每一段都更清楚；新增夕陽下列車開進嘉義高鐵站、雨中的宜蘭線兩段": "パソコンのトップページのオープニングを最新の地景地図で撮り直し、どの映像もより鮮明になりました。夕日の中で高鉄嘉義駅に入る列車と、雨の宜蘭線の2本を追加しました",
    "地景地圖上的列車和軌道改貼著地景本身的軌道高度：列車經過宜蘭線頂埔站不再拱起又落下，進出隧道也不會在洞口高出一截": "地景地図の列車と線路が、地景そのものの線路の高さに沿うようになりました。宜蘭線の頂埔駅を通るときに盛り上がって沈むことも、トンネルの入口で一段高くなることもなくなりました",
    "「配樂情境」新增 Lo-fi、提琴、爵士、鋼琴 4 個曲風歌單、共 20 首，有通行證就能手動選，不會跟著列車自動切換": "「サウンドトラック」に Lo-fi・ヴァイオリン・ジャズ・ピアノの4つのジャンル別プレイリスト（計20曲）を追加。パスがあれば手動で選べます。列車に合わせて自動で切り替わることはありません",
    "台鐵站間行駛曲線用到 11/26 的校正懸賞錄程重算，從 95 條增加到 185 條，更多路段的起步、進站快慢照真車來推（謝謝幫忙錄程的島民）": "台鉄の駅間走行曲線を11/26までの校正懸賞の記録で再計算し、95本から185本に増えました。より多くの区間で発車・到着の速さが実車に近くなります（記録に協力してくれた島民の皆さん、ありがとうございます）",
    "網站重新打開校正懸賞看板：看得到哪些路段還缺資料、自己的島民點數和校正貢獻；錄程照舊用軌島 App": "ウェブサイトに懸賞板が戻りました。データが足りない区間や、自分の島民ポイントと校正への貢献が見られます。記録は引き続き軌島Appで行います",
    "跟車面板多了「行程分享」鈕：選好目的站就產生連結，朋友打開會跟著同一班車看你到哪了；發起分享要有軌島通行證": "追跡パネルに「旅程共有」ボタンが加わりました。目的駅を選ぶとリンクができ、友だちが開くと同じ列車を追ってあなたの現在地がわかります。シェアを始めるには軌島パスが必要です",
    "手機網頁選「地景」也改開新的全台地景，不再標 Beta；跑不動或載入失敗時會自動退回舊的地景": "スマートフォンのウェブ版でも「風景」を選ぶと新しい全台湾の風景が開くようになり、Beta 表示はなくなりました。重すぎる場合や読み込みに失敗した場合は自動で以前の風景に戻ります",
    "隱私權政策與服務條款更新：補上營運推播、鎖定畫面卡片、島民點數與搭乘章；年票升級價寫明只限 11/3 前買過年票；資料來源補上新地景、3D 軌道、桃捷與天氣": "プライバシーポリシーと利用規約を更新しました。運行情報の通知、ロック画面カード、島民ポイントと乗車スタンプについて追記し、アップグレード価格は 11/3 までに年間パスを購入した方のみと明記しました。データ出典に新しい地景マップ、3D 線路、桃園メトロ、天気を追加しました。",
    "護照的「收集地圖」回到網站：全台路網轉灰，只有你搭過的區間會亮起來；搭過的區間來自軌島 App 的搭乘模式，有通行證並登入同一個帳號就會同步過來": "パスポートの「収集マップ」がウェブサイトに戻りました。全台湾の路線網がグレーになり、乗ったことのある区間だけが光ります。乗車区間は軌島Appの乗車モードで記録され、パスがあれば同じアカウントでログインすると同期されます",
    "柴聯自強號（DR3100）改畫成 9 節，跟實際開的 3 組重聯一樣長；Q 版列車照舊三節": "DR3100 ディーゼル自強号を9両で描くようにしました。実際に走っている3両×3編成の併結と同じ長さです。デフォルメ表示の列車は3両のままです",
    "新地景下，地下列車不再整列畫在大樓前面：露天的路口、空地照常看得到，開到大樓後面變成淡影": "新しい風景地図で、地下の列車が建物の手前にまるごと描かれなくなりました。交差点や空き地など開けた場所ではそのまま見え、建物の後ろでは薄い影になります",
    "手機網頁新地景跟車更順：跟車與放空時不畫地景陰影、地景解析度調低，停下來看照舊；比較慢的手機也留在新地景，真的跑不動才退回舊地景": "スマートフォンのウェブ版で、新しい風景地図の列車追跡がなめらかになりました。追跡中と鑑賞モードでは風景の影を省いて解像度を下げ、止まって見るときは元に戻ります。遅めの端末も新しい風景のまま表示し、どうしても重い場合だけ以前の風景に戻ります",
    "電腦版新地景近處更細緻：近處的樹有樹幹，樹蔭不再一片黑；田、草地、果園、工地和陽台欄杆不再出現斜紋或網點，陡峭山壁不再拉成直紋": "パソコンの新しい風景地図で近景がより自然になりました。近くの木には幹があり、木陰が真っ黒になりません。田畑、草地、果樹園、工事現場、ベランダの手すりに斜めの縞や網点が出なくなり、急な崖が縦縞に引き伸ばされなくなりました",
    "新地景晚上樹冠不再一片死黑，建物夜色改成中性偏冷；河床和河道不再被畫成深色湖面；平交道看得到鋪板": "新しい風景地図で、夜の樹冠が真っ黒にならず、建物の夜の色合いが落ち着いた寒色寄りになりました。河原や川筋が暗い湖のように描かれなくなり、踏切の敷板も見えるようになりました",
    "新地景沒有近景的地方（離島、國家公園、山區、近海）不再整片變回平面地圖或平塗淺藍；晚上那些地方的路線改成暖黃、跑道和碼頭調暗": "新しい風景地図で、近景データのない場所（離島、国立公園、山間部、沿岸の海）が平面地図や薄い水色一色に戻らなくなりました。夜はそうした場所の道路が暖かい黄色になり、滑走路や埠頭は暗めになります",
    "新地景改用地景自己畫的鐵軌，不再另外疊舊的 3D 路線和道床；晚上站場不再亮成一條白帶，地下列車的透視線照常畫": "新しい風景地図では、風景自身が描いた線路を使い、従来の3D路線と道床を重ねなくなりました。夜の駅構内が白い帯のように光らなくなります。地下列車の透視線はこれまでどおり表示します",
    "修正機場捷運台北車站的即時看板：時間改照官方發車時刻，不再比實際發車早約 10 分鐘": "空港MRT台北駅の発車案内を修正しました。公式の発車時刻どおりに表示され、実際より約10分早く表示される問題を解消しました",
    "地景可以選新版或舊版：在「觀看 → 地圖」選了地景，下面多一列「地景版本」，當場切換、不用重新整理，下次開也記得": "風景の新しい版と従来版を選べるようになりました。「表示 → 地図」で風景を選ぶと「風景のバージョン」が表示され、再読み込みなしで切り替わり、次回も選んだ版で開きます",
    "電腦首頁的開場畫面照最新地景重拍成十二段：新增夕陽下的臺北與淡水河、總統府與中正紀念堂、紅樹林、高雄港、多良海岸、夜裡的西門町，雨景換成雨中的平溪線十分": "パソコンのトップページのオープニングを最新の地景で撮り直し、全12本にしました。夕日の台北と淡水河、総統府と中正紀念堂、紅樹林、高雄港、多良海岸、夜の西門町を追加し、雨の映像は平渓線・十分に変わりました",
    "新地景跟車遇到下雨時，雨絲改成由近到遠三層，看起來是一整片雨，不再像貼在鏡頭前的幾條線；夜裡的雨絲會跟著天色變暗": "新しい風景地図で列車を追って雨に入ると、雨筋を手前から遠くまで三層で描くようになり、レンズに貼りついた数本の線ではなく一面の雨に見えます。夜は雨筋も空に合わせて暗くなります",
    "新地景的西門町更像了：六號出口是開放的廣場、招牌晚上會亮；全台的徒步街改成鋪面的顏色，晚上有路燈": "新しい風景地図の西門町が実物に近づきました。6番出口は開けた広場になり、看板は夜に光ります。台湾各地の歩行者専用道路は舗装の色で描かれ、夜は街灯がともります",
    "台鐵列車上有乘客正在用軌島 App 錄程時，地圖改用車上回報的位置畫這班車，車牌旁加一個綠點；跟車時會寫位置來自幾位乘客、幾秒前。回報超過 5 分鐘沒更新就回到官方誤點": "台鉄の列車で軌島Appの記録中の乗客がいると、地図はその列車を車内から送られた位置に描き、列車札に緑の点を付けます。追跡中は何人の乗客から何秒前に届いた位置かを表示します。5分以上更新がなければ公式の遅れに戻ります",
    "台鐵列車通過不停靠的車站時，地圖會參考最新的過站通報微調列車位置，顯示的誤點分鐘數維持不變": "台鉄の列車が停車せずに駅を通過すると、最新の通過情報に基づいて地図上の位置を微調整します。分単位の遅延表示は変わりません。",
    "台鐵區間車誤點時，地圖上的位置更接近真車：官方誤點以整分鐘回報、常比實際少約半分鐘，現在補上這段差距（用校正懸賞錄程比對過）": "遅れている台鉄の区間車が、地図上で実際の列車により近い位置に表示されるようになりました。公式の遅延は分単位で、実際より30秒ほど短いことが多いため、その差を補っています（校正懸賞の記録で確認済み）",
    "台鐵區間車在還沒有行駛曲線的站間，改成進站前先滑行一段再煞車，位置更接近校正懸賞錄程量到的實際行駛": "走行曲線がまだない駅間では、台鉄の区間車が駅の手前でしばらく惰行してからブレーキをかけるようにしました。校正懸賞の記録で測った実際の位置により近くなります",
    "台鐵站間行駛曲線用到 12/9 的校正懸賞錄程重算，從 201 條增加到 229 條；每一條都要驗證比公式準才採用（謝謝幫忙錄程的島民）": "台鉄の駅間走行曲線を12/9までの校正懸賞の記録で再計算し、201本から229本に増えました。計算式より正確だと確かめた曲線だけを使います（記録してくれた島民のみなさん、ありがとう）",
    "「軌島的一天」能找你的那班車：輸入車次（捷運選路線、車站和大約幾點），聽它一路停靠的旋律，交會時叮一聲，還能錄成直式或方形短片存相簿或分享；「各站」點一站能關掉它的聲音，像混音": "「軌島の一日」（中国語のみ）で自分の列車を探せます。列車番号を入れると（メトロは路線・駅・だいたいの時刻）停車駅をたどるメロディが流れ、すれ違うたびにチャイムが鳴ります。縦型か正方形の動画で保存・共有でき、駅の時計で駅をタップするとその駅の音を消せます（ミキサーのように）",
    "「觀看」→「列車」新增「聖誕老人雪橇」開關：聖誕季（12/1～1/6）每個人都能關掉雪橇和「找聖誕老人」鈕，不用先在車庫兌換聖誕裝；再打開就馬上回來": "「表示」→「列車」に「サンタのそり」のスイッチを追加：クリスマス期間（12/1～1/6）は、車庫でクリスマス衣装を交換していなくても誰でも、そりと「サンタを探す」ボタンを消せます。オンに戻すとすぐに戻ります",
    "「軌島的一天」加了速度滑桿：把一天放慢，每班車到站都聽得到、各家班次疏密聽得出來；「各站」點一站改成放大只聽那一站，要開關各站聲音先按「混音」": "「軌島の一日」（中国語のみ）に速度スライダーを追加しました。一日をゆっくり流すと列車の到着が一本ずつ聞こえ、会社ごとの本数の違いが音でわかります。駅の時計の画面で駅をタップすると、その駅だけを拡大して聞けます。駅ごとに音を入れたり消したりするには「混音」（ミックス）をオンにします",
    "「軌島的一天」速度滑桿改得更明顯（兩端寫「慢」「快」），每班車都盡量有聲音：拉快時車多，同一拍會一起響好幾班，不會變稀": "「軌島の一日」（中国語のみ）の速度スライダーを目立つようにし（両端に遅い・速いの表示）、できるだけすべての列車が鳴るようにしました。速くすると同じ拍で複数の列車が一緒に鳴り、音がまばらにならず賑やかになります。",
    "修正在月台等誤點台鐵列車時先開始錄程，上車後地圖仍不採用車上位置的問題；列車開動後，地圖會改用車上回報的位置": "遅れている台鉄の列車をホームで待つ間に記録を始めると、乗車後も地図が車内からの位置を使わない問題を修正しました。発車すると、車内から報告された位置で列車を表示します。",
    "修正跟車卡「你的接續班次」：改照當天的班表列出，週五、週末與假日不再混進別天才有的班次；全台同框的高鐵看板也不再寫「已套用台鐵即時誤點」": "追跡カードの「あなたの乗継便」を修正：当日のダイヤから表示するようにし、金曜・週末・祝日に別の日だけ走る列車が混ざらなくなりました。「台湾全体」表示の台湾高速鉄道の駅ボードに「台湾鉄路の遅延情報を反映」と出ることもなくなりました",
    "阿里山林鐵 2027 年 1/1 起換成新時刻表，並加開每天一往返的新列車「森里號」（1/2 起開行）；網站到日期會自動換表，12/31 以前的班次不變": "阿里山森林鉄道は 2027 年 1/1 から新ダイヤになり、毎日 1 往復の新列車「森里号」が加わります（1/2 から運行）。サイトはその日付に自動で切り替わり、12/31 までの列車は変わりません。",
    "台鐵地圖補上 141 條現場有、原本漏畫的渡線，四城、貢寮等站也補上側線；內壢、平鎮、龍井和康樂到知本改到新軌道的位置。兩班車疊在一起的情形少了八成多，到站和離站時間不變。": "台鉄の地図に、現地にあるのに抜けていた渡り線141本と、四城・貢寮などの側線を加えました。内壢、平鎮、龍井、康楽〜知本は今の線路の位置に直しました。列車どうしが重なることは8割以上減り、発着時刻は変わりません。",
    "聖誕老人視角聽得到鈴聲和聖誕歌了，沿途會飄雪，進隧道就停。兩頭麋鹿的腳步也重新做過，慢慢跑和快跑看起來不一樣。": "サンタの視点で鈴の音とクリスマスソングが聞こえるようになりました。道中は雪が舞い、トンネルに入ると止みます。2頭のトナカイの足取りも作り直し、ゆっくり走るときと速く走るときで動きが変わります。",
    "山海號和平原號也能坐進列車視角了。到臺北或枋寮折返後，可以再上車坐回程。": "山海号と平原号も列車視点で乗れるようになりました。台北か枋寮で折り返したあと、もう一度乗れば帰り道も楽しめます。",
    "列車視角的乘客站對位置了：台鐵、高鐵和林鐵還有空位時不再有人站著，捷運上站著的人彼此拉開，候車和下車的人也不會走到月台外。": "列車視点の乗客の立ち位置を直しました。台鉄・高鉄・森林鉄道では空席があるうちは誰も立たず、MRT では立っている人どうしの間隔を広げ、待つ人も降りる人もホームからはみ出しません。",
    "跟著台鐵列車時，車聲改成實地錄的聲音，會依發車、行駛、進站變化，接近平交道會鳴笛，也聽得到對向列車通過。": "台鉄の列車を追いかけているときの走行音が、実際に録音した音になりました。発車、走行、到着で変わり、踏切の手前では警笛が鳴り、すれ違う列車の音も聞こえます。",
    "沿線小故事新增 36 個車站和 6 則人物故事，全台共 386 則。另外有 46 則改得更像在說故事，寫錯或過期的內容也訂正了，配音一併重錄。": "沿線の小さな物語に36駅と人物の話6本を加え、全台で386本になりました。ほかに46本を語りかけるような文章に書き直し、誤りや古くなった内容も直して、朗読を録り直しました。",
    "台鐵誤點車卡在半路、官方還沒報它到下一站時，地圖上的車最多開到下一站附近就停下來等，不再一路往前開。": "遅れている台鉄の列車が駅と駅の間で止まり、公式情報でまだ次の駅に着いていないとき、地図の列車は次の駅の近くまで進んで待つようになりました。先へ走り続けることはもうありません。",
    "台鐵臨時停駛就算沒發公告，地圖也會照官方看板把沒開的車、停駛的那一段拿掉，官方加開的車自動補上。頁面開著不動，每 5 分鐘也會跟著更新。": "台鉄が発表なしで運休にした列車も、公式の発車案内に合わせて、走らない列車や運休区間を地図から外すようになりました。臨時列車は自動で追加されます。ページを開いたままでも5分ごとに更新されます。",
    "台鐵官網公告臨時停駛時，地圖會自動對過公告和當天即時資料，沒開的車不再畫出來，車站看板也標停駛。": "台鉄が当日の運休を発表すると、地図が発表内容とリアルタイム情報を自動で照合するようになりました。走っていない列車は表示されず、駅の発車案内にも運休と出ます。",
    "列車視角和開列車出隧道時，陽光和影子慢慢轉過去，不再突然跳一下。": "列車視点と「列車を運転」で、トンネルを出るときの日差しと影が少しずつ変わるようになり、急に切り替わらなくなりました。",
    "月台視角有十一站一坐下就被柱子、電梯間或牆擋住，現在改坐看得到軌道的長椅。": "ホームの視点で、座るとすぐ柱やエレベーター、壁に視界をふさがれていた11駅は、線路が見えるベンチから始まるようになりました。",
    "月台視角裡走動時，月台門上緣不再閃爍；文湖線和環狀線月台橫樑旁的細縫也補起來了。": "ホームを歩いているとき、ホームドアの上端がちらつかなくなりました。文湖線と環状線のホームで、梁の横に見えていた細いすき間も埋めました。",
    "連續看好幾班板南線、淡水信義線、松山新店線的列車視角，網頁不再越來越吃記憶體。": "板南線・淡水信義線・松山新店線の列車視点を続けて何本も見ても、ページのメモリ使用量が増え続けなくなりました。",
    "開列車會車時，畫面若頓一下，會車聲不會再重播或斷掉。": "「列車を運転」で、すれ違いの途中に画面が一瞬止まっても、すれ違う列車の音が最初から鳴り直したり途切れたりしなくなりました。",
    "「開列車」在內灣、平溪、深澳、集集、六家線切到車廂視角，不會再看到車頂破一個大洞。": "「列車を運転」で、内湾・平渓・深澳・集集・六家線の車内視点に天井が表示されないことがなくなりました。",
    "列車視角：兩股軌道中間的地面不再閃爍，隧道裡對向的軌道也不會突然從地面冒出來。": "列車視点で、2本の線路の間の地面がちらつかなくなりました。トンネル内で、対向線の線路が地面から突然現れることもなくなりました。",
    "車上乘客回報的位置更不容易漏掉：車停在車站時才開始回報、車卡在兩站之間，或經過地下段定位比較不準時，地圖也用得上。": "乗っている人が送った位置を、地図が取りこぼしにくくなりました。駅に停車中に送り始めたとき、駅と駅の間で止まっているとき、地下で測位の精度が落ちたときも使えます。",
    "車庫的 R135 和復古客車改用車種名稱，現在叫「藍皮普快」。": "車庫のR135とレトロ客車は、車種に合わせて「藍皮普通列車」という名前になりました。",
    "「到月台坐坐」的高鐵 12 站和台鐵 48 站（台北、板橋、新竹、宜蘭等）照實際平面重蓋了，可以從月台走樓梯、天橋或地下道，一路走到剪票口和售票處。": "「ホームで座って眺める」で、台湾高鉄の全12駅と台鉄48駅（台北、板橋、新竹、宜蘭など）を実際の平面に合わせて作り直しました。ホームから階段、跨線橋、地下通路を通って改札口やきっぷ売り場まで歩けます。",
    "「到月台坐坐」的高雄捷運 38 站、機場捷運 22 站、臺中捷運 18 站，照實際平面重蓋了，臺北捷運也補齊最後 5 座月台。美麗島站的光之穹頂、中央公園站的下沉廣場都看得到。": "「ホームで座って眺める」で、高雄メトロ38駅、空港MRT 22駅、台中メトロ18駅を実際の平面図に合わせて作り直し、台北メトロの残り5つのホームもそろえました。美麗島駅の光のドームや、中央公園駅の地上より低い広場も見られます。",
    "「到月台坐坐」：月台上的人會提早看到對面來的人、各讓一步，不再差點撞在一起；等車的人站在車門兩側排隊，中間留給下車的人，也不再停在手扶梯口和閘門口。": "「ホームで座って眺める」で、人が早めに相手に気づいて少しずつよけるようになり、ぶつかりそうになることが減りました。電車を待つ人はドアの両側に並び、中央は降りる人のために空けます。エスカレーターや改札の前で立ち止まることもなくなりました。",
    "高鐵列車視角經過台中站時，遠側高架橋上的岔道接得更平順，也補好了橋邊的護牆。": "台湾高鉄の列車視点で、台中駅付近の奥側の高架橋にある分岐の急な曲がりを直し、防護壁の切れ目も補いました。",
    "列車視角補齊岔道和路口的鋼軌，修正月台、電桿和號誌的位置。崎頂往香山能順利前進，高雄輕軌可以靠窗看風景，林鐵過站後切回車頭也能看正前方。": "列車視点で分岐や踏切のレールをつなぎ、ホームや電柱、信号機の位置を直しました。崎頂から香山へ進めるようになり、高雄ライトレールでは窓際から景色を楽しめます。阿里山森林鉄路も駅を過ぎて先頭に切り替えると正面を向きます。",
    "台鐵列車視角過彎時會跟著車身微微傾斜，軌枕不再那麼刺眼，沿線漏掉的電車線也補上了。靠窗看風景過站後，切回車頭就能看正前方。": "台鉄の列車視点では、カーブで車体に合わせて景色が少し傾きます。まぶしかったまくらぎの色を抑え、途切れていた架線も補いました。駅を過ぎて側窓から先頭に切り替えたときも、正面を向くようになりました。",
    "列車停在車站等待時，乘客回報的位置會繼續使用；官方報到下一站，才會當成乘客已經下車。": "列車が駅で待っている間も、乗っている人が送った位置を使い続けます。公式情報で次の駅に着いたと分かってから、降りた人として扱います。",
    "從「幫忙定位的車」頁面打開還在路上的誤點台鐵車時，地圖會停在現在，不再跳回發車時刻。": "「乗客が位置を送る列車」のページから、まだ走っている遅延中の台鉄の列車を開いても、地図は現在時刻のままになり、発車時刻に戻らなくなりました。",
    "誤點車不會再卡在原地：幫忙定位的人下車後忘了停止錄製時，地圖會改用官方誤點和時間推算，讓車繼續往前走。": "遅れている列車が地図上で止まったままになる問題を直しました。位置を送っていた人が降りたあと記録を止め忘れていても、公式の遅れと時刻から位置を計算し、列車は進み続けます。",
    "新增「幫忙定位的車」頁面：即時列出哪幾班台鐵有島民在車上回報位置，也列出誤點、還沒有人回報的車，點一班就到地圖上看。": "「乗客が位置を送る列車」のページを追加しました。いま乗客が車内から位置を送っている台鉄の列車と、遅れていてまだ報告のない列車が分かります。列車を選ぶと地図で見られます。",
    "列車視角裡，月台上的旅客不會再站到月台外面、浮在半空中。": "列車視点で、ホームの乗客がホームの外に立って宙に浮くことがなくなりました。",
    "新增「開列車」：在列車視角按「自己開」，就換你開那班車，照指示按三顆鈕。也能從「更多」挑路線和車款：一開始有 15 款車，每條路線都有車開，另外 59 款開著開著就會拿到。": "「列車を運転」を追加しました。列車視点で「運転する」を押すと、その列車を引き継いで運転できます。案内に合わせて3つのボタンを押すだけです。「その他」から路線と車種を選ぶこともできます。最初は15車種で、すべての路線を運転できます。残りの59車種は、運転を続けるうちに手に入ります。",
    "車聲換成真車錄音，會隨車速變化，列車視角、地圖跟車和月台都聽得到。高鐵、機捷、文湖線、普悠瑪、莒光號、DR1000、林鐵放自己的錄音，輕軌、中捷等用相近的車。": "列車の音が実車の録音になり、速度に合わせて変わるようになりました。列車視点、地図での追跡中、駅のホームで聞けます。高速鉄道、空港MRT、文湖線、普悠瑪号、莒光号、DR1000、阿里山森林鉄道はその車両の録音、ライトレールや台中メトロなどは似た車両の録音です。",
    "網站的地景地圖裡，臺中重新蓋過：房子改用臺中市政府的建物圖，鐵路和捷運沿線從 9 萬多棟增加到 32 萬多棟，透天厝、鐵皮屋和樓高都更接近實際。App 之後再換。": "ウェブサイトの地景地図で、台中を作り直しました。台中市政府の建物データを使い、鉄道とメトロ沿線の建物は約9万7千棟から約32万9千棟に増え、路地の住宅やトタン屋根の建物、階数も実際の街に近づいています。アプリは後日対応します。",
    "列車視角的「車外」補上宜蘭線等路線的區間車、六家出發的區間車，以及新北投、小碧潭支線。阿里山林鐵和聖誕老人雪橇進列車視角時，不再比地圖慢幾秒。": "列車視点の「車外」が、宜蘭線などの区間車、六家発の区間車、新北投支線と小碧潭支線にも対応しました。阿里山森林鉄道とサンタのそりは、列車視点に入ったときに地図より数秒遅れなくなりました。",
    "旅程護照的「路線完乘」快滿時，會寫出還差哪一段。例如宜蘭線停在 97%，多半是還沒搭過蘇澳到蘇澳新。": "旅程パスポートの「路線完乗」で、あと少しの路線には未乗車の区間が表示されます。宜蘭線が97%で止まっているときは、多くの場合、蘇澳〜蘇澳新が未乗車です。",
    "隱私權政策改寫了一段：登入後，你錄的校正懸賞會記在你的帳號底下，我查得到是哪個帳號、哪天錄了哪班車。之前寫成跟任何帳號無關，是我寫錯了，現在照實寫。": "プライバシーポリシーの一部を書き直しました。ログインすると、記録した校正懸賞はあなたのアカウントに保存され、どのアカウントがどの日にどの列車を記録したか、私から確認できます。これまで「どのアカウントとも無関係」と書いていたのは私の誤りでした。実際のとおりに直しました。",
    "謝謝常用 App 錄校正懸賞的島民：到 12/24 錄滿 5 趟、或在誤點車上錄滿 2 趟的 80 位，我送了 30 天通行證；已有通行證的改送 900 點。都直接放進帳號了。": "アプリで校正懸賞をいつも記録してくださる島民の皆さん、ありがとうございます。12/24までに5本、または遅れている列車で2本記録した80名に、30日間のパスを贈りました。すでにパスをお持ちの方には、代わりに900島民ポイントを贈りました。どちらもアカウントに反映済みです。",
    "旅程護照多了「巡軌島民」稱號：用 App 錄校正懸賞，合格滿 5 趟，或在誤點的台鐵車上錄滿 2 趟就會拿到。達標後一直保留，沒有通行證也有。": "旅程パスポートに「巡軌島民」の称号が加わりました。アプリで校正懸賞を記録し、合格が5本に達するか、遅れている台鉄の列車で2本記録するともらえます。一度もらえばずっと残り、パスがなくても受け取れます。",
    "「到月台坐坐」的環狀線 14 站和捷運台北車站，照實際平面重蓋了：月台、大廳、手扶梯、閘門和出口都在真正的位置，環狀線各站的主題配色、板橋站的直條紋也看得到。": "「ホームで座って眺める」で、環状線の14駅とメトロの台北駅を実際の平面図に合わせて作り直しました。ホーム、改札階、エスカレーター、改札口、出口が本当の位置にあり、環状線各駅のテーマカラーや板橋駅のストライプも見られます。",
    "「到月台坐坐」的紅線圓山到淡水、新北投共 16 站，照實際平面重蓋了：月台、大廳、手扶梯、閘門和出口都在真正的位置，劍潭站的斜索、淡水站的紅磚拱廊、新北投站大廳的雕塑也看得到。": "「ホームで座って眺める」で、淡水信義線(レッドライン)の圓山から淡水までと新北投の計16駅を実際の平面図に合わせて作り直しました。ホーム、改札階、エスカレーター、改札口、出口が本当の位置にあり、劍潭駅の斜めのケーブル、淡水駅の赤レンガのアーチ、新北投駅の改札階にある彫刻も見られます。",
    "大里站的「到月台坐坐」，一坐下不再被雨棚的柱子擋住，又看得到海了。": "大里駅の「ホームで座って眺める」で、座った直後に屋根の柱で視界がふさがれないようにしました。また海が見えます。",
    "「到月台坐坐」的臺北捷運站，有 71 座照實際平面重蓋了：大廳、手扶梯、閘門和出口都在真正的位置，公館、台大醫院、大湖公園等站的公共藝術也看得到。": "「ホームで座って眺める」で、台北メトロの71駅を実際の平面図に合わせて作り直しました。改札階、エスカレーター、改札口、出口が本当の位置にあり、公館、台湾大学病院、大湖公園などの駅のパブリックアートも見られます。",
    "「到月台坐坐」的文湖線 24 站，全部照實際平面重蓋了：從動物園到南港展覽館，月台、大廳、天橋、手扶梯和出口都在真正的位置，可以一路走到出口。": "「ホームで座って眺める」で、文湖線の全24駅を実際の平面図に合わせて作り直しました。動物園から南港展覧館まで、ホーム、改札階、連絡橋、エスカレーター、出口が本当の位置にあり、出口まで歩いて行けます。",
    "列車視角快到站時，廣播改成「○○站，快到了」，站名重新錄過，也念得慢一點。離站時照舊播「下一站」。": "列車視点で、到着前の案内が「まもなく○○駅」という意味の言い方に変わりました。駅名も録り直し、少しゆっくり読みます。発車後の「次の駅」の案内はこれまでどおりです。案内は中国語です。",
    "捷運與輕軌的車站重新對過位置：地圖上的列車、車站標記、列車視角和地景地圖的車站建築，現在都在同一處，像是台北車站、中正紀念堂、中和、台北小巨蛋。": "捷運とライトレールの駅の位置を見直しました。地図の列車と駅の印、列車視点、地景地図の駅舎が同じ場所にそろいます。台北駅、中正紀念堂、中和、台北アリーナなどです。",
    "地景地圖的環狀線中和、橋和、中原改成上下兩層，往大坪林的列車走上層，往新北產業園區的走下層。": "地景地図の環状線は、中和・橋和・中原が上下 2 層になりました。大坪林方面は上の層、新北産業園区方面は下の層を走ります。",
    "收藏車庫的光影和材質重做了：列車有落地的影子，從車窗看得到車內；環形試跑、海岸行旅和每座場景的草地、水面、屋瓦都更細緻，幾座山坡也種上了樹。": "コレクション車庫の光と質感を作り直しました。車両の影が地面に落ち、窓から車内が見えます。周回コース、海辺の旅、すべてのシーンで草地・水面・屋根瓦がより細かくなり、いくつかの山の斜面には木も増えました。",
    "台鐵列車在地圖上不會再互相穿過或疊在一起：要走同一段軌道時，後面的車會在車站或岔路前等，前一班過了再走。即時資料斷線、快轉、回看過去的時刻也一樣。": "地図の台鉄の列車が、すり抜けたり重なったりしなくなりました。同じ線路を通るときは、後の列車が駅や分岐の手前で待ち、先の列車が過ぎてから進みます。リアルタイム情報が途切れたとき、早送り、過去の時刻を見るときも同じです。",
    "台鐵軌道再修一輪：臺北往萬華的岔道照配線圖改正，南港補上第三月台，蘇澳新補上一條渡線；靠得太近的兩條線拉開，通霄、吉安、海端等站的停車位置移到月台中間。": "台鉄の線路をさらに直しました。台北〜萬華の分岐を配線図どおりにし、南港に第3ホーム、蘇澳新に渡り線を1本加えました。近すぎた2本の線路は間を空け、通宵、吉安、海端などの停車位置をホームの中央に移しました。",
    "山海號和平原號會讓路給台鐵的列車了：前面有車或對面來車時會先等，所以會比時刻表晚。": "山海号と平原号が、台鉄の列車に道を譲るようになりました。前や向かいに列車がいるときは待つため、時刻表より遅れて走ります。",
    "台鐵配合柳營站搶修，12/27 清晨 3117、3122 次停駛，3118 次改從嘉義開車；地圖照這樣畫，停駛的車站在看板上會標示停駛。": "柳営駅の復旧作業のため、台鉄は12/27早朝の3117・3122列車を運休し、3118列車は嘉義始発になります。地図もそのとおりに表示し、運休となる駅の発車案内には運休と表示します。",
    "台鐵 132 次 12/26 在柳營站出軌，原列車停駛，彰化到七堵由另一組車接著開。地圖當天下午起不再畫這班車，車站看板也標停駛，沒有顯示接著開的這一段。": "台鉄132列車は12/26に柳営駅で脱線し、その編成は運転を取りやめました。彰化〜七堵は別の編成が引き継いで走りました。地図では同日午後から132列車を表示せず、駅の発車案内も運休としていたため、引き継いで走った区間は表示されませんでした。",
    "列車視角裡，第一次開到下一站時，畫面不會再停住半秒。": "列車視点で、次の駅の区間に初めて入るとき、画面が0.5秒ほど止まらなくなりました。",
    "列車視角裡，台鐵的對向軌道修順了，臺北到松山地下段不再一折一折，隧道裡斷掉的地方也接起來了；高鐵臺北、板橋、桃園地下站的外牆不再切過對向軌道，阿里山林鐵一處側線的接點也接順了。": "列車視点で、台湾鉄路の対向線がなめらかになりました。台北〜松山の地下区間でカクカク曲がらなくなり、トンネル内で途切れていた所もつながりました。台湾高速鉄道の台北・板橋・桃園の地下駅の外壁が対向線にかからなくなり、阿里山森林鉄道の側線のつなぎ目もなめらかになりました。",
    "開列車的指示牌、說明和軌道上的字不再講相反的話，例如叫你按前進，軌道上卻閃「減速」。": "「列車を運転」で、指示板・説明・線路上の文字が食い違わなくなりました。たとえば「前進」を押すよう案内しながら、線路に「減速」と出ることはもうありません。",
    "從地圖按「開車」接手，高鐵減速進站時不會再改從下一站開始；說明頁寫的時速，就是接手後真的時速。小地圖上的其他列車也看得更清楚了。": "地図の「運転」から列車を引き継ぐとき、駅へ減速中の高速鉄道が次の駅からの交代に変わらなくなりました。説明に出る速度は、引き継いだあとの実際の速度です。ミニマップのほかの列車も見やすくなりました。",
    "開列車選高雄輕軌 Citadis，從車外和月台看到的車身不會再變成另一款輕軌。": "「列車を運転」で高雄ライトレールのCitadisを選んだとき、車外やホームから見た車体が別の車両に変わらなくなりました。",
    "列車視角從車外看，車頭裡換成照各款車做的駕駛室，司機坐在自己的位子上，手放在把手上。": "列車視点の車外からの眺めで、運転室を車両ごとの形で作りました。運転士が席に座り、ハンドルに手を置いています。",
    "開列車：會揮手的人只在平交道和有名的景點，例如多良、十分、平溪、猴硐，不會再從山裡冒出來；超速時的提示改叫「自動煞車」。": "「列車を運転」：手を振る人は、踏切と、多良・十分・平渓・猴硐などの名所にだけいるようになりました。山の中に突然現れることはありません。速度超過時の表示は「自動ブレーキ」に変わりました。",
    "開列車：用 Android 手機把遊戲加到主畫面，打開就是全畫面，沒有網址列。": "「列車を運転」：Androidでホーム画面に追加すると、アドレスバーのない全画面で開きます。",
    "台語站名：彰化改念當地說的 Tsiong-huà，車站看板和開列車的報站都換了；開列車另外重錄了一百段台語站名，聲調更準。": "台湾語の駅名：彰化を地元の読み方「Tsiong-huà」に改め、駅の案内板と「列車を運転」の車内放送の両方を差し替えました。「列車を運転」では、ほかに100件の駅名も声調がより正確になるよう録り直しました。",
    "列車視角和開列車經過臺南，改走 10/17 通車的地下線，停地下的臺南站。想看或想開以前的地面線，用「臺南路段」切換，舊臺南站也在。隧道深度是推估的。": "列車ビューと「列車を運転」で台南を通るとき、10月17日に開業した地下線を走り、地下の台南駅に停まるようになりました。以前の地上線も「台南区間」で切り替えて見たり運転したりでき、旧台南駅もあります。トンネルの深さは推定です。",
    "台南地面鐵道的兩頁歷史重播重新建模：沿線多了街道、房子、路樹和平交道，光線跟著當天的日出日落走。沒有資料可查的房子是示意，頁面裡有說明。": "台南の地上線を振り返る2つの再現ページの3Dを作り直しました。沿線に街路、家並み、街路樹、踏切が加わり、明るさは当日の日の出・日の入りに合わせて変わります。資料のない建物はイメージで、ページ内に説明があります。",
    "北捷 105 站、機捷 17 站、高捷 4 站、台鐵 3 站的日語報站重錄了：站名改用日文漢字的讀音，例如板橋念「ばんきょう」，北捷和機捷盡量跟車上廣播念得一樣。高鐵、輕軌、三鶯線另有 5 站改成跟北捷一致。「開列車」裡可以打開日語報站。": "台北メトロ105駅、桃園空港MRT17駅、高雄メトロ4駅、台鉄3駅の日本語放送を録り直しました。駅名は漢字の日本語読みに改め（例：板橋＝ばんきょう）、台北メトロと空港MRTはできるだけ実際の車内放送に合わせています。高鉄・ライトレール・三鶯線の5駅も、台北メトロと同じ読み方にそろえました。「列車を運転」では、日本語の放送をオンにできます。",
    "「到月台坐坐」：搭北捷的車時，「下一站下車」有時不會出現，修好了。台鐵新城、左營也能從車站看板走上月台了。": "「ホームで座って眺める」：台北メトロの車内で「次の駅で降りる」が出ないことがあった問題を直しました。台鉄の新城駅と左営駅も、駅の案内板からホームへ行けます。",
    "列車視角和開列車的沿線設備重做：電車線與電桿、台鐵號誌機與站場門架、平交道警示燈。淡海、安坑和高雄輕軌的路口，也有了列車號誌和黃色鋪面。": "列車ビューと「列車を運転」の沿線設備を作り直しました。架線と電柱、台鉄の信号機と駅構内の門型の柱、踏切の警報灯です。淡海・安坑・高雄ライトレールの交差点には、列車用の信号と黄色い舗装も入りました。",
    "台鐵：從基隆開出的車，比較不會停在半路空等、擋住後面的車。": "台鉄：基隆を出た列車が、途中で止まったまま後ろの列車をふさぐことが減りました。",
    "「到月台坐坐」可以搭車了：車停好按「上車」，就一路走進車廂；在車上按「下一站下車」，再走回那一站的月台。手機上下車時，畫面會停幾秒。": "「ホームで座って眺める」から列車に乗れるようになりました。列車が止まったら「乗車する」を押すと、そのまま車内へ歩いて入ります。車内で「次の駅で降りる」を押すと、その駅のホームへ歩いて戻ります。スマートフォンでは、乗り降りのときに画面が数秒止まります。",
    "「到月台坐坐」的人潮會照幾點、平日假日和車站大小增減，走路比較不會互相穿過；走動更快，月台和站廳也有了光影。北捷各站參考官方進出站人次，其他是推估。": "「ホームで座って眺める」の人の多さが、時刻、平日と休日、駅の規模に合わせて変わるようになり、歩く人どうしがすり抜けることも減りました。移動も速くなり、ホームと改札階に光と影がつきました。台北メトロの駅は公式の乗降人数を参考にし、ほかは推定です。",
    "地景地圖的河口接順了：蘭陽溪、淡水河、高屏溪靠近出海口的一段，不再突然變成深藍色的海；近看時水面比岸邊低，看得到岸壁。高鐵過大漢溪時，岸邊也不再有一塊筆直的淺色亮面。": "地景地図の河口が自然につながるようになりました。蘭陽渓・淡水河・高屏渓の海に近い区間が、急に濃い青の海に変わることはありません。近くで見ると水面が岸より低く、岸の側面も見えます。高鉄が大漢渓を渡るとき、岸辺に出ていたまっすぐな明るい面もなくなりました。",
    "開列車：網路比較慢時，沿線路邊走動的行人有時整趟都不會出現，已經修好了。": "「列車を運転」：通信が遅いとき、沿線の道を歩く人が最後まで現れないことがありました。これを直しました。",
    "台鐵：官方半途不再更新的誤點車，比較不會停在路上擋住後面的車。": "台鉄：途中で公式情報が更新されなくなった遅延列車が、線路の途中で止まって後ろの列車をふさぐことが減りました。",
    "開列車新增四種自由模式：只剩一格電看能開多遠、後面有自強號追來、不趕時間的兜風，還有分段開完全台灣的環島接力。情境都是虛構的。": "「列車を運転」にフリーモードを4種類追加しました。残り1目盛りの電池でどこまで走れるか、後ろから特急が迫る運転、時間を気にしないドライブ、区間をつないで走る台湾一周です。設定はすべて架空です。",
    "開列車新增排行榜：「今日任務」每天一題、「本週挑戰」每週一題，大家開同一段、同一款車比成績。榜上用系統發的代號，不用登入，也可以選「只自己看」。": "「列車を運転」にランキングを追加しました。毎日1問の「今日のミッション」と週に1問の「今週のチャレンジ」で、全員が同じ区間を同じ車両で走って競います。表示されるのはシステムが付けた名前で、ログインは不要です。「自分だけで見る」も選べます。",
    "開列車：聖誕老人雪橇改用韁繩駕駛，沒有速限，每一站停不停都隨你。沿路可以拋禮物，還有雪花和聖誕歌。": "「列車を運転」：サンタのそりを手綱で操れるようになりました。速度制限はなく、駅に止まるかどうかも自由です。道中でプレゼントを投げられ、雪とクリスマスソングも楽しめます。",
    "台鐵誤點車停在站上時，官方連續三次回報它還在同一站，地圖就讓它留在月台，比較不會開出去又被拉回來。": "遅れている台鉄の列車が駅に止まっていて、公式情報が3回続けて同じ駅のままなら、地図でもホームに止めておくようになりました。いったん出発して引き戻されることが減ります。",
    "列車視角和開列車的河流重新畫過：河水有自己的水面，順著河道往下流，不再貼著地面起伏。大河、海邊和側窗看到的倒影也修正了。": "列車視点と「列車を運転」の川を描き直しました。水面が地面の起伏に沿わず、川筋に沿って下流へ流れるようになりました。大きな川や海辺、側面の窓から見える映り込みも直しました。",
    "列車視角和開列車在手機上更順：畫質不變，下雨、晚上和進出站時比較不會卡頓。": "列車視点と「列車を運転」が、スマートフォンでよりなめらかに動くようになりました。画質はそのままで、雨の日や夜、駅の発着時のカクつきが減りました。",
    "新版地景：新營、龍井、清水、苑裡、通霄、新埔、富岡、宜蘭、龜山等站的天橋，以及壽豐、礁溪、四城的月台，不再壓在鐵軌上（謝謝網友回報）。": "新しい風景地図：新営、龍井、清水、苑裡、通霄、新埔、富岡、宜蘭、亀山などの駅の跨線橋と、寿豊、礁渓、四城のホームが線路に重ならなくなりました。ご報告ありがとうございます。",
    "離開列車視角時，不會再突然「啪」一聲（板南線、淡水信義線和高雄捷運）；剛才那一趟佔的記憶體也會馬上放掉。": "列車視点を閉じるとき、「プツッ」と音がすることがなくなりました（板南線、淡水信義線、高雄メトロ）。その列車が使っていたメモリもすぐに解放します。",
    "開列車：手機橫著玩時，暫停選單的設定看得到更多了。": "「列車を運転」：スマートフォンを横にして遊ぶとき、一時停止メニューの設定が一度に多く見えるようになりました。",
    "開列車：手指從手機邊緣滑進來，比較不會不小心退回地圖了。按「出發」後還在載入時按返回，也會先提醒一次。": "「列車を運転」：スマートフォンの端から指を滑らせて、うっかり地図に戻ってしまうことが少なくなりました。「出発」を押したあと、読み込み中に戻ろうとしたときも、先に一度お知らせします。",
    "開列車：手機自動改用最省的畫質時，停妥後一樣會重播進站，也看得到旅客上下車。": "「列車を運転」：スマートフォンが自動で最も軽い画質に切り替わったときも、停車後に到着のリプレイが流れ、乗り降りするお客さんが見えるようになりました。",
    "開列車可以用軌島通行證了：用有通行證的帳號登入，全部列車直接能開，音樂可以自己選歌單，開車紀錄也存進帳號，換手機還在。沒有通行證，全部路線和難度照樣能玩，紀錄留在這台裝置。": "「列車を運転」で軌島パスが使えるようになりました。パスのあるアカウントでログインすると、すべての車両をすぐに運転でき、プレイリストも選べます。運転の記録はアカウントに保存され、機種変更しても残ります。パスがなくても全路線・全難易度を遊べ、記録はこの端末に残ります。",
    "開列車：有些 Android 手機直拿選「橫著玩」後，畫面會一直閃、或只剩上半截，修好了。": "「列車を運転」：一部の Android スマホで、縦に持ったまま「横向きで遊ぶ」を選ぶと、画面がちらついたり上半分しか表示されなかったりする問題を直しました。",
    "開列車：手機直的、橫的都能玩了，加到主畫面的也不再只能橫著開。直拿時按「橫著玩」就轉過去，暫停時可以換回來。": "「列車を運転」は、スマホの縦でも横でも遊べるようになりました。ホーム画面に追加した場合も、横向きだけではなくなりました。「横向きで遊ぶ」で切り替え、「一時停止」で戻せます。",
    "開列車：兩支把手可以連著點了，關掉加速、馬上再點煞車，兩支都會走到你點的位置。鳴笛和緊急煞車的按鈕也分開擺，不容易按錯。": "「列車を運転」で、2本のハンドルを続けてタップできるようになりました。加速を切ってすぐブレーキを押しても、どちらも押した位置まで動きます。警笛と非常ブレーキのボタンも離し、押し間違えにくくしました。",
    "開列車：成績頁先用一句話說下次可以怎麼改，也會推薦下一趟開哪裡、用哪個難度。違規的扣分也修正了，多犯一次不會再變高分。": "「列車を運転」の結果画面で、次に直すとよい点を最初にひとことで表示します。次の路線と難易度もおすすめします。違反の減点も直し、違反が増えて点数が上がることはなくなりました。",
    "開列車的「挑戰」提早結束時，成績會寫你完成了幾站，也能從剛停好的那一站接著開。": "「列車を運転」の「チャレンジ」を途中で終えても、完了した駅数が表示され、停車した駅から続きを運転できます。",
    "開列車：開到一半不小心按到返回，會先暫停，不會直接離開。": "「列車を運転」の運転中にうっかり「戻る」を押しても、すぐには閉じず、まず一時停止するようになりました。",
    "開列車新增「挑戰」難度：選過去 30 天的一天，開一班台鐵真的跑過的車，依當天的誤點紀錄重現會車、待避和前車擋路。開完會列出你和真車逐站晚多久，以及這班車近 30 天的準點率。": "「列車を運転」に「チャレンジ」を追加しました。過去30日から一日を選び、実際に走った台鉄の列車を運転します。行き違い、待避、先行列車の詰まりを、その日の遅れの記録から再現します。最後に実際の列車との差と、30日間の定時率が出ます。",
    "開列車每個難度的說明都重寫了，還多了「這是什麼」：點畫面上的鈕、燈或錶，就說它做什麼。「實車」會提醒何時煞車、降到多少；開過頭倒車後不再卡住；停站讓車時，快車不再壓過月台。": "「列車を運転」の説明を、難易度ごとに書き直しました。「これは何？」で画面のボタンやランプ、計器を押すと、何をするものか分かります。「リアル」はブレーキのタイミングと落とす速度を伝えます。行き過ぎて後退したあと動けなくなる不具合と、駅で追い越す列車がホームの上を通る不具合も直しました。",
    "開列車：加減速提示可以關掉了，指示牌和暫停選單都有開關。提示的時機也重新整理過，不會一下叫你加速、一下叫你放開。": "「列車を運転」：加速・減速の案内をオフにできるようになりました。案内板と一時停止メニューで切り替えられます。案内のタイミングも見直し、加速と「離す」が目まぐるしく入れ替わらないようにしました。",
    "開列車和列車視角：高鐵直達車過站時，看得到停在月台等它先過的慢車了；直達車也改走車站中間的軌道，不再貼著月台開過去。": "「列車を運転」と列車視点：高速鉄道の速達列車が駅を通過するとき、ホームで待つ列車が見えるようになりました。速達列車はホーム沿いではなく、駅の中央の線路を通ります。",
    "開列車和列車視角：平交道的車會停在停止線後，等整列車過完才走，不再直接穿過列車。": "「列車を運転」と列車視点：踏切の車が停止線の手前で止まり、列車が通り過ぎてから進むようになりました。列車をすり抜けることはありません。",
    "開列車：加到手機主畫面後，一律橫著開；橫拿時的按鈕和面板也重新排過，不再互相蓋到。": "「列車を運転」：スマホのホーム画面に追加すると、いつも横向きで運転できます。ボタンやパネルも並べ直し、重ならないようにしました。",
    "開列車和列車視角進出隧道時，駕駛台與車內的亮度會慢慢變化，不再在洞口突然變暗或變亮。": "「列車を運転」と列車視点で、トンネルの出入り時に運転台と車内の明るさがなめらかに変わるようにしました。",
    "文湖線 APM 256 的列車聲調小一點，進隧道還是會變大聲。": "文湖線APM 256の列車の音を少し小さくしました。トンネルに入ると、これまでどおり大きくなります。",
    "第一次打開列車視角時，有些車次的地圖會停住將近一秒，現在縮短了。": "列車視点を初めて開くとき、一部の列車で地図が1秒近く止まっていましたが、その時間を短くしました。",
    "停在平鎮站的台鐵列車，現在進得去列車視角了。": "中壢と埔心の間の臨時駅に停車する台鉄の列車でも、列車視点に入れるようになりました。",
    "列車視角裡，列車離站後，車上的乘客不會再變成黑影。": "列車視点で、発車したあとに乗客が黒い影になることがなくなりました。",
    "列車視角車內的座椅扶手照實車重做了：高雄輕軌是椅背上的不鏽鋼橫桿，淡海和安坑輕軌是黑色提框；北捷高運量、高捷、中捷、環狀線和機捷普通車，座椅兩端的扶手和隔板也換成各自的樣式。": "列車視点の車内で、MRTとライトレールの座席まわりの手すりを実車に合わせて作り直しました。高雄ライトレールは背もたれの上のステンレスの横棒、淡海と安坑は座席ごとの黒い持ち手枠です。台北メトロの高運量路線、高雄メトロ、台中メトロ、環状線、空港MRTの普通車も、座席の端の手すりと仕切りがそれぞれの形になりました。",
    "高鐵的接續班次改用當天的班表，加開和只在部分日子行駛的車次也會列出來。軌島 App 的校正懸賞選高鐵車次，也一起改正。": "台湾高速鉄道の乗り継ぎ列車が、当日の時刻表どおりに表示されるようになりました。増発列車や、特定の日だけ走る列車も載ります。軌島アプリの校正懸賞で高速鉄道の列車を選ぶ画面も、あわせて修正しました。",
    "列車視角裡，高雄輕軌、淡海輕軌、安坑輕軌和三鶯線的列車停在月台中間了，後半列車不再停到月台外；機捷三重、蘆洲、廣慈／奉天宮等站，也跟地圖停在同一處。": "列車視点で、高雄・淡海・安坑ライトレールと三鶯線の列車がホームの中央に停まるようになり、後ろ半分がホームからはみ出さなくなりました。空港MRTの三重、蘆洲、広慈／奉天宮などの駅も、地図と同じ位置に停まります。",
    "列車視角窗外的房屋和高架橋有了影子，會跟著太陽的方向變。路面的色差和巷子裡的草斑也修好了，郊外的大路看得到車經過。": "列車視点の窓の外で、建物や高架橋に太陽の向きに合わせた影が付くようになりました。路面の色むらと路地に残っていた草も直し、郊外の大通りにも車が走ります。",
    "地圖上的車號後面，一律寫完整的終點站名，不再有的只寫一個字。海風號、山嵐號等觀光列車在站上停比較久時，跟車小卡會寫「觀光列車，停留較久」，不再寫成待避。": "中国語表示の地図で、列車番号の後ろに終点の駅名をすべて書くようにしました。一文字だけの列車はもうありません。海風号や山嵐号などの観光列車が駅に長めに停まるとき、追跡カードは待避ではなく「観光列車のため長めに停車」と表示します。",
    "機捷跨年夜整晚有車了：12/31 早上 6 點起普通車連續 41 小時不打烊，深夜依官方公告每 15 分鐘一班補進地圖，時刻是推算的，直達車照原時刻。": "空港MRTが大みそかの夜も地図で走り続けます。普通車は 12/31 の朝 6 時から 41 時間連続で運転します。深夜は公式発表の 15 分間隔に合わせて補ったため、時刻は推定です。直達車は通常の時刻のままです。",
    "機捷 12/31 起深夜改點：晚上 10 點以後的車晚 1～4 分鐘，先照桃園捷運官網的新時刻表更新，12/30 以前照舊。": "空港MRTは 12/31 から深夜の時刻が変わります。22 時以降の列車が 1〜4 分遅くなるため、桃園メトロ公式サイトの新しい時刻表に合わせました。12/30 までは従来どおりです。",
    "環狀線中和到中原的高架，地圖上分成上下兩層了，兩個方向的列車交會時不再疊在一起。目前先修一般底圖和舊版地景，新地景之後再換。": "環状線の中和〜中原の高架が、地図で上下 2 層に分かれました。反対方向の列車がすれ違うときも重なりません。まず通常の地図と旧版の地景を直し、新しい地景は後日対応します。",
    "App 的行程搭北捷時，不再一直標「可能受影響」：10 月 24 日的颱風舊公告沒有清掉，現在修好了。之後沒寫結束時間的舊公告，過三天而且官方顯示正常營運，就不再影響行程。": "アプリの行程で台北メトロに乗るとき、いつも「影響の恐れ」と表示される問題を直しました。10月24日の台風の古いお知らせが残っていたためです。今後は終了日のないお知らせも、3日を過ぎて公式が通常運行と案内していれば、行程に影響しなくなります。",
    "地景地圖校正了 27 座地標的位置和造型，像是基隆中正公園觀音像、社子大橋、夢時代摩天輪、桃園機場塔台和高雄展覽館。": "地景地図で、27か所のランドマークの位置と形を直しました。基隆・中正公園の観音像、社子大橋、夢時代の観覧車、桃園空港の管制塔、高雄展覧館などです。",
    "地景地圖的新北大橋搬到正確位置了：斜張橋原本誤放在旁邊的重翠大橋上，現在回到二重疏洪道入口，橋塔和斜索也照實景重做。": "地景地図の新北大橋を正しい位置に直しました。斜張橋を誤って隣の重翠大橋に置いていましたが、二重疏洪道の入口に戻し、主塔とケーブルも実物に合わせて作り直しました。",
    "列車視角做好海風號和山嵐號了：車內照改造後的樣子重做，有靠窗座位、圓桶椅、拱形隔屏和穿孔天花板；車外換上淺青綠和黃綠車身，車頭寫著車名。": "列車ビューで海風号と山嵐号に乗れるようになりました。車内は改造後の姿に合わせて作り直し、窓向きの席、丸い椅子、アーチ形の仕切り、穴あき天井を再現しています。車外は淡い青緑と黄緑の車体で、先頭には列車名が入ります。",
    "海風號改跑新竹到臺中的海線了：地圖現在認得出它，也看得到介紹、收得到章。海風號和山嵐號的車身顏色重新調過，更接近實車，跟車小卡也會寫出車名。": "海風号は新竹―台中の海線を走るようになりました。地図でも海風号として表示され、紹介を読んだりスタンプを集めたりできます。海風号と山嵐号の車体色も、実車に近い色に直しました。追跡カードにも列車名が表示されます。",
    "改善部分 iPhone 進列車視角時整頁重新載入、進不去的問題：遇到時會自動接回同一班車，之後這支手機改用省記憶體的方式開，上下車會多等幾秒。": "一部のiPhoneで、列車視点に入ろうとするとページ全体が再読み込みされて入れない問題を改善しました。起きたときは自動で同じ列車に戻り、その後はメモリを節約する方法で開くため、乗り降りに数秒長くかかります。",
    "地圖上的立體捷運和輕軌列車，會停在月台中間了：一共修正 29 個車站，像是中山國中、機捷三重、淡海輕軌紅樹林、南港、廣慈／奉天宮。": "地図の立体的な捷運とライトレールの列車が、ホームの中央に停まるようになりました。中山国中、空港MRTの三重、淡海ライトレールの紅樹林、南港、広慈／奉天宮など、29 駅を直しました。",
    "地圖上的車站標記全面整理：捷運轉乘站一站只畫一個圓環，雙色只留給不用出站就能轉乘的站；台鐵、高鐵的圓點對回軌道上，站名不再蓋住圓點。": "地図の駅マークを全体的に整えました。捷運の乗換駅は 1 駅に輪をひとつだけ描き、2 色の輪は改札を出ずに乗り換えられる駅だけに付きます。台鉄と高鉄の丸は線路の上に合わせ、駅名が丸に重ならないようにしました。",
    "修正山海號和平原號的列車視角：進出臺北時，旁邊的列車不會再突然跳走。臺北的開車時刻改成山海號 08:05 和 20:05、平原號 08:06 和 20:06。": "山海号と平原号の列車視点を直しました。台北に出入りするとき、隣の列車が急に飛ぶように動くことはもうありません。台北の発車は、山海号が08:05と20:05、平原号が08:06と20:06に変わりました。",
    "高鐵當天臨時加開的班次，現在會依高鐵官網公告的時刻自動補上，地圖和查詢都看得到。": "当日に急きょ増発される高速鉄道の列車が、公式サイトのお知らせの時刻どおりに自動で追加されるようになりました。地図でも検索でも見られます。",
    "列車視角的沿線街道更熱鬧了：汽機車會停紅燈、等平交道，路邊多了號誌、電線桿和路燈，晚上店家招牌會亮。原本畫成草地的路也補上了。": "列車視点の沿線の街がにぎやかになりました。車やバイクは赤信号や踏切で止まり、道路には信号機、電柱、街灯が並び、夜は店の看板が灯ります。草地として描かれていた道路も補いました。",
    "軌道顯示選「淡化」時，捷運轉乘站也會顯示雙色環。": "線路表示を「薄く」にしたときも、地下鉄の乗換駅に2色の輪を表示します。",
    "列車視角的「車外」擴大到台鐵、高鐵、捷運、輕軌和阿里山林鐵：在列車旁邊跟著跑，看得到窗內的座椅和乘客，晚上車燈和窗光也會亮。全線在地下的路線沒有這個視角。": "列車視点の「車外」が、台鉄・高速鉄道・MRT・ライトレール・阿里山森林鉄道に広がりました。列車の横を並走しながら、窓の中の座席や乗客が見え、夜はライトや窓の明かりも灯ります。全線が地下の路線では使えません。",
    "地圖點車站，多了「到月台坐坐」：坐在月台看列車進出，也能起來散步、換人物、拍照。有站廳的站，還能搭手扶梯走到閘門口。站廳的樣子是示意。": "地図で駅をタップすると「ホームで座って眺める」を選べるようになりました。列車の発着を眺めたり、ホームを歩いたり、人物を変えたり、写真を撮ったりできます。改札階のある駅では、エスカレーターで改札口まで行けます。改札階の様子はイメージです。",
    "列車視角的沿線多了四座老站房：山佳、關山、北門驛和舊打狗驛，看得到屋瓦、木板牆和窗格，天黑後窗戶會亮燈。": "列車視点の沿線に、古い駅舎が4つ加わりました。山佳、関山、北門、旧打狗駅で、屋根瓦や板壁、窓の格子まで見えます。暗くなると窓に明かりがともります。",
    "列車視角裡斷在半空的橋都接好了：跨過鐵路的陸橋、交流道匝道和小橋，兩頭都會落到路面，或接上另一座橋。": "列車視点で途中で途切れていた橋をすべてつなげました。線路をまたぐ陸橋、インターチェンジのランプ、小さな橋の両端が、道路か隣の橋にきちんとつながります。",
    "修正列車視角：車子開到下一段路時，車內會閃一下、月台也會消失一瞬間，現在會順順地接過去。": "列車視点の不具合を修正しました。列車が次の区間に入るとき、車内が一瞬ちらつき、ホームも一瞬消えていましたが、今はなめらかにつながります。",
    "列車視角的光線更像真的太陽：清晨和黃昏，向陽的牆面變暖、背陽的變冷，朝太陽看過去的空氣也會發亮。畫質選「精細」時，還有光束和光暈。": "列車視点の光が本物の太陽に近づきました。朝夕は日の当たる壁が暖かく、日陰の壁は涼しい色になり、太陽の方向は空気まで明るく見えます。画質を「精細」にすると、光の筋とやわらかな輝きも加わります。",
    "列車視角多了「左窗」和「右窗」：坐在車廂窗邊往外看，左右兩側都能選。拖曳可以轉頭看四周，換到別班車也會留在同一側。": "列車視点に「左窓」と「右窓」が加わりました。車内の窓際に座って、左右どちらの景色も眺められます。ドラッグであたりを見回せ、別の列車に移っても同じ側のままです。",
    "修正手機橫拿看列車視角時，站名、按鈕和小地圖被動態島或瀏海擋住，現在轉向後會自動讓開。": "スマホを横向きにして列車視点を見るとき、駅名やボタン、ミニマップが Dynamic Island やノッチに隠れる問題を直しました。向きを変えると自動でよけます。",
    "列車視角上方的路線、下一站和距離，還有小地圖上的站名，現在也有英文、日文、韓文。": "列車視点の上部に出る路線、次の駅、距離と、ミニマップの駅名が、英語・日本語・韓国語でも表示されるようになりました。",
    "修正列車視角的道路與高架橋：山邊的路不再整條斜貼在山坡上，樹也不會長在路上或穿過橋面；高架橋的坡順了，在鐵路上方斷掉的橋大多接了回來，並補上沿線漏畫的路。": "列車視点の道路と高架橋を修正しました。山際の道路が斜面に貼り付いたように傾くことはなくなり、道路の上に生えたり橋を突き抜けたりする木もなくなりました。高架橋の勾配はなめらかになり、線路の上で途切れていた橋の多くをつなぎ、抜けていた沿線の道路も描き足しました。",
    "列車視角離站後也會播「下一站」，快到站時再播一次。沿線小故事念到一半遇到播報會先停，播完接著念。": "列車視点で、発車したあとにも「次の駅」の案内が流れるようになりました。到着前にもう一度流れます。沿線の小さな物語の朗読中は、案内の間だけ止まり、終わると続きから読みます。",
    "列車視角在單線上遇到對向來車時，對向車會先在有兩條軌道的地方停下來，等你搭的這班車過了再開。": "列車視点で単線の区間を走っているとき、対向列車は線路が2本ある場所で停まり、こちらの列車が通り過ぎてから発車するようになりました。",
    "聖誕老人視角多了「車外」：從旁邊看聖誕老人駕著雪橇、兩頭麋鹿在前面跑，可以拉近、轉方向。雪橇前進時不再抖動，停在終點站時雪也會繼續飄。": "サンタ視点に「車外」が加わりました。2頭のトナカイが引くそりとサンタを横から眺められ、近づいたり向きを変えたりできます。走行中にそりが小刻みに揺れる問題を直し、終点に停まっている間も雪が降り続けます。",
    "聖誕老人視角裡，前面同一條軌道上有列車時，麋鹿會拉著雪橇從車頂上飛過去；地圖上的雪橇到了地下段也會飛起來讓車。": "サンタ視点で同じ線路の前方に列車がいると、トナカイがそりを引いて屋根の上を飛び越えます。地図のそりも、地下区間で列車をよけて浮き上がるようになりました。",
    "台鐵的列車視角一進去，旁邊的列車就在該在的位置，不會晚一兩秒才冒出來。": "台鉄の列車視点に入った瞬間から、まわりの列車が正しい位置に見えます。1〜2秒遅れて急に現れることはなくなりました。",
    "地景地圖拉近後更細緻：鐵路旁有草地、道碴和立體的鋼軌，捷運、高鐵和文湖線各有自己的軌道樣子；河面、空地、背光山坡和傍晚的顏色也修正了。手機上拉遠看更順，跑不動時會先減少草木。": "地景地図を拡大したときの線路まわりが細かくなりました。草地やバラスト、立体のレールが加わり、メトロ・高速鉄道・文湖線はそれぞれの軌道の姿で表示します。川、空き地、日陰の斜面、夕方の色も直しました。スマホでは引いた表示が滑らかになり、動作が重いときは先に草木を減らします。",
    "停駛與事故通知送得更快：全部送完從一小時左右縮短到幾分鐘，台鐵的事故也改成每分鐘看一次官網的路線運行狀態。": "運休や事故の通知が早く届くようになりました。全員に届くまでの時間を約1時間から数分に短縮し、台湾鉄道の事故は公式サイトの運行状況を毎分確認します。",
    "台鐵軌道照空照圖重新描過：瑞芳、樹林、宜蘭、關山等站並排停靠的兩班車，車角不再碰在一起，站和站之間畫偏的路段也移回正確位置。到站和離站時間不變。": "台鉄の線路を航空写真に合わせて描き直しました。瑞芳、樹林、宜蘭、関山などの駅で並んで停車する列車の角がぶつからなくなり、駅間でずれていた線路も正しい位置に戻りました。到着・発車時刻は変わりません。",
    "修正地景地圖拉遠時，台鐵縱貫線基隆到竹南和南迴線的軌道畫得太細，靠山靠海的地方位置也有點偏。": "地景マップを引いて見たとき、台鉄の縦貫線（基隆～竹南）と南廻線の線路が細く描かれ、山や海の近くで位置が少しずれていたのを修正しました。",
    "修正列車視角的樹：鐵路和公路隧道上方的山坡，不再露出一條光禿禿的草地；阿里山線開到一半，樹也不會突然變密。": "列車視点の木を修正しました。鉄道や道路のトンネルの上の山肌に、草だけの帯が見えることはなくなりました。阿里山線を走行中に木が急に増えることもなくなりました。",
    "修正列車視角起霧時，遠處的山、樹和大樓變成一片白。現在會慢慢淡進霧裡，天空也一起起霧，傍晚和夜裡的霧跟著變暗。": "列車視点で霧が出たとき、遠くの山や木、建物が真っ白に見える不具合を直しました。霧の中へ少しずつ薄れ、空にも霧がかかります。夕方や夜は霧も暗くなります。",
    "修正列車視角車廂裡的路線圖：集集線、深澳線、內灣線和松山新店線，現在都寫著自己的線名和車站，不再誤標成平溪線或淡水信義線。": "列車視点の車内にある路線図を修正しました。集集線、深澳線、内湾線、松山新店線で、平渓線や淡水信義線ではなく、それぞれの路線名と駅が表示されます。",
    "修正地圖上的軌道從地下浮出地面時缺一截的問題：浮洲、南港、關渡、大寮等洞口外，軌道和橋現在會一路接到洞口；浮洲高架道路下的列車，每節車廂也都一樣透明了。": "地図で、線路が地下から地上に出るところの一部が欠けていた問題を修正しました。浮洲、南港、関渡、大寮などの坑口の外で、線路と橋が坑口までつながって表示されます。浮洲の高架道路の下を通る列車も、どの車両も同じ透け方になりました。",
    "地景地圖和列車視角裡的房子改得更像台灣街景：正面貼磁磚，側面露出水泥或鐵皮，屋頂有水塔和加蓋，七層以上的大樓也換了外牆。": "地景地図と列車視点の建物を、台湾の街並みに近づけました。正面はタイル張り、側面はコンクリートやトタン、屋上には水タンクや増築部分があり、7階建て以上のビルの外壁も変わりました。",
    "新自強號的列車視角多了「車外」：在列車旁邊跟著跑，可以拉近、轉方向，看得到窗內的乘客、車燈和轉動的車輪，下雨時還有水花。": "EMU3000型自強号の列車ビューに「車外」が加わりました。列車の横を並走しながら、近づいたり向きを変えたりでき、窓の中の乗客やライト、回る車輪、雨の日の水しぶきも見えます。",
    "台鐵列車視角的車內改照這班車的車款：新自強、太魯閣、PP 自強、柴聯自強、莒光和藍皮普快的座椅與內裝都重做過，機捷直達車也是。": "台鉄の列車ビューの車内が、乗っている列車の車両に合うようになりました。EMU3000型、タロコ号、PP自強号、ディーゼル自強号、莒光号、青い普通列車の座席と内装を作り直し、空港MRTの直達車も新しくなりました。",
    "列車視角的乘客動作更自然，有人會打瞌睡。用餐時間搭台鐵對號列車，還會看到有人拿著筷子吃便當。": "列車ビューの乗客の動きが自然になり、うたた寝する人もいます。食事の時間に台鉄の指定席列車に乗ると、箸でお弁当を食べる人も見られます。",
    "地圖拉近到街區時，列車會加上路線顏色的亮帶，車站也畫在最上層，晚上更好找。捷運轉乘站改成雙色或三色的圓環，一眼看出有哪幾條線。": "地図を街区まで拡大すると、列車に路線カラーの明るい帯が付き、駅もいちばん上に表示されるので、夜でも見つけやすくなりました。捷運の乗換駅は 2 色または 3 色の輪になり、どの路線が通るかひと目でわかります。",
    "觀看設定的「列車」多了「立體列車編號」。打開後，地圖拉近換成立體列車時，編號會一直掛在車頭上方，點編號就能跟車。": "表示設定の「列車」に「3D 列車の番号」を追加しました。オンにすると、地図を拡大して 3D 列車に切り替わっても、番号が先頭車の上に表示され続けます。番号を押すとその列車を追跡できます。",
    "電腦首頁的開場影片用最新的建築和軌道全部重錄，增加到十四段。新加入看得到龜山島的宜蘭海岸，還有下雨的文湖線和基隆港。": "パソコン版トップページのオープニング映像を、最新の建物と線路ですべて撮り直し、14本に増やしました。亀山島が見える宜蘭の海岸と、雨の文湖線・基隆港を新しく加えています。",
    "電腦首頁的開場：瀏覽器擋住聲音時，按一下就先播放音樂，再按一次才進地圖。地圖還沒好就按，也會馬上有聲音。": "パソコン版トップページのオープニング：ブラウザーが音を止めているときは、1回目の操作で音楽が流れ、2回目で地図に入ります。地図の準備中に操作しても、すぐに音楽が流れます。",
    "電腦首頁的開場畫面重新錄成十二段。多數先從空中看到列車，再換成坐在車上看沿線風景，也配上新的旅行音樂。": "パソコン版トップページのオープニング映像を12本に撮り直しました。多くは空から列車を見たあと、車内からの沿線風景に切り替わります。音楽も新しい旅の曲にしました。",
    "跟車遇到雷達有回波、但附近雨量站和氣象站都沒下雨時，畫面不再下雨": "列車を追っているとき、レーダーに反応があっても近くの雨量計と気象観測所で雨が降っていなければ、画面に雨を表示しなくなりました",
    "台鐵列車在站內停下讓車時，會先確認真的有車要交會或通過；沒有就不停，讓完就開走。": "台鉄の列車が駅で道を譲って停まるときは、行き違いや通過の相手が本当にいるかを確かめるようにしました。いなければ停まらず、相手が過ぎたら発車します。",
    "補上台鐵聖誕和元旦期間追加的 10 班自強號，日期是 12/24 到 1/4。": "台鉄がクリスマスと年始に追加で走らせる自強号10本（12/24〜1/4）を時刻表に加えました。",
    "開啟聖誕換裝時，精武、五權、木柵等 11 座車站的花圈不再卡在鐵軌中間": "クリスマス衣装にしたとき、精武・五権・木柵など11駅のリースが線路の真ん中に掛からないようにしました",
    "手機或平板跑不動列車視角時，自動畫質會直接換成「輕量」，下次搭車起比較順。想維持原本的畫面，可以自己選畫質。": "スマホやタブレットで列車視点が重いときは、自動画質がすぐ「軽量」に切り替わり、次の乗車からなめらかになります。これまでの見た目を保ちたいときは、画質を自分で選べます。",
    "修正地景地圖有些大樓的窗戶在鏡頭移動時一直閃：兩棟建築的外牆疊在同一個位置時，不再互相搶著顯示。": "風景地図で、視点を動かすと一部のビルの窓がちらつく問題を修正しました。2棟の外壁が同じ位置に重なっていても、表示が入れ替わらなくなりました。",
    "地景地圖拉近時，樹不再突然換一個樣子：枝葉會慢慢長出來，遠近交界的樹色也調得更接近。": "風景地図を拡大したとき、木の形が急に切り替わらなくなりました。枝葉が少しずつ伸びて見え、近くと遠くの木の色もそろえました。",
    "阿里山一帶的樹改照官方林相種：祝山線兩旁多半是針葉林，對高岳到祝山之間有一段闊葉林。列車視角和地景地圖都看得到。": "阿里山周辺の木を、公式の林相調査に合わせて植え直しました。祝山線の両側は大部分が針葉樹林で、対高岳から祝山の間には広葉樹林が続く区間もあります。列車視点と風景地図の両方で見られます。",
    "台鐵的列車視角加上號誌機，紅、黃、綠燈依前方列車的位置變化。北捷改在道岔旁畫鎖定燈，文湖線是四燈號誌機，並拿掉隧道裡畫錯的號誌。": "列車視点の台鉄に信号機を加えました。赤・黄・緑の灯りは、前を走る列車の位置に合わせて変わります。台北メトロは分岐器のそばに鎖錠灯、文湖線には4灯の信号機を置き、トンネル内の誤った信号はなくしました。",
    "iPhone App 的列車視角，手機開靜音時也聽得到車聲。": "iPhone アプリの列車視点で、消音モードでも走行音が聞こえるようになりました。",
    "台鐵的列車視角改放在臺南實地錄的車聲，出發、行駛、進站和會車各有不同的聲音。車尾視角拿掉儀表，直接看後方的軌道。": "列車視点の台鉄で、台南で実際に録音した走行音が流れるようになりました。発車、走行、到着、すれ違いで音が変わります。最後尾の視点は計器をなくし、後方の線路がそのまま見えます。",
    "新增「回報事故」：從「更多」回報列車事故、旅客衝突等狀況，會依你的位置先填好車次或車站，標在地圖上並寫明是旅客回報。收到後會自動查官方公告與新聞。": "「事故を知らせる」を追加しました。「その他」から列車の事故や乗客同士のトラブルなどを報告できます。乗っている列車か駅は、位置情報から先に入力されます。地図には乗客からの報告として表示し、公式発表とニュースを自動で確認します。",
    "新增「列車視角」：點一班車，再按「列車視角」，就能坐上那班車看沿線風景，位置和地圖上相同。按「回地圖」會繼續跟著同一班車。": "「列車視点」を追加しました。列車を選んで「列車視点」を押すと、その列車に乗って沿線の風景を見られます。位置は地図と同じです。「地図に戻る」を押すと同じ列車の追跡に戻ります。",
    "坐在列車上看到的對向車和待避車，就是地圖上那幾班；旁邊有車時，會走在另一條軌道上。": "車内から見える対向列車や待避中の列車は、地図上の列車と同じです。隣に列車がいるときは、別の線路を走ります。",
    "列車視角的車內和月台，照實車、實站的樣子重做。乘客人數會隨車型和時段變化，月台上也有候車的人。": "列車視点の車内とホームを、実際の車両や駅に合わせて作り直しました。乗客の数は車種と時間帯で変わり、ホームにも待つ人がいます。",
    "隱私權政策更新：寫明 App 用 AR 把模型放到桌上時會開相機，影像只在你的裝置上處理，不會錄影、保存或上傳；打開「回報成果通知」時會存這支手機的推播代碼，關掉後刪除。": "プライバシーポリシーを更新しました。アプリの AR で模型をテーブルに置くときはカメラを使います。映像は端末内でのみ処理し、録画、保存、送信はしません。「報告結果の通知」をオンにすると、この端末のプッシュトークンを保存し、オフにすると削除します。",
    "列車視角的雨水改成一顆一顆落在玻璃上，會被雨刷刷掉，也會跟著車速往後流。各款列車的雨刷也照實車重做。": "列車視点の雨が一粒ずつ窓に付くようになりました。ワイパーで拭き取られ、速度に合わせて後ろへ流れます。各車両のワイパーも実車に合わせて作り直しました。",
    "台鐵列車的進站股道、待避和單線交會更接近實際情況，兩班車疊在一起的情形變少。": "台鉄の列車が駅に入る線路、待避、単線での行き違いを実際に近づけ、列車が重なって見えることを減らしました。",
    "列車視角會依裝置速度自動調整畫質。想自己選，可以打開「行程」的「跟車設定」，有精細、標準、順暢和輕量四種。": "列車視点の画質が、端末の性能に合わせて自動で切り替わるようになりました。自分で選ぶときは「行程」の「設定」で、高精細・標準・安定・軽量から選べます。",
    "改善台鐵列車在嘉義進站時的車距，並依最近的行車回報，修正南靖附近快車已通過卻仍顯示在區間車後方的情形。": "嘉義駅に進入する列車の間隔を改善しました。南靖駅付近で追い越しを終えた優等列車が普通列車の後ろに表示される現象も、直近の運行情報に基づいて修正しました。",
    "新竹站遇到終到列車延遲回報時，剛發車的列車會先確認股道是否空著，減少兩車重疊的情形。": "新竹駅で到着列車の位置情報が遅れた場合、始発列車が空いている線路を確認し、列車が重なる現象を減らしました。",
    "台鐵即時位置一次修正好幾站時，列車視角會提早淡出舊畫面。桌機放大字級時，時鐘和站牌也有更多間距。": "台鉄の現在位置が一度に数駅分修正されたとき、列車視点の画面が早めにフェードアウトします。パソコンで文字を大きくしたときの時計と駅名標の間隔も広げました。",
    "桌機版的音樂按鈕移到時鐘左邊，更新列車狀態時按鈕會留在原位。": "パソコン版の音楽ボタンを時計の左に移動しました。列車の運行状況が更新されてもボタンは動きません。",
    "剛打開地圖時，改善台鐵列車在大林、和平、大肚等站附近重疊的情形。": "地図を開いた直後に大林、和平、大肚などの駅付近で台鉄の列車が重なる現象を改善しました。",
    "補上瑞芳站的轉線路徑，改善部分列車剛出發或接近新竹站時的重疊": "瑞芳駅の渡り線を追加し、発車直後や新竹駅に近づくときに列車が重なる現象を改善しました。",
    "打開地圖時，台鐵會一起核對多班車的進出站路線，改善瑞芳、宜蘭、七堵等站的列車重疊": "地図を開くときに複数の台鉄列車の進入・出発経路をまとめて確認し、瑞芳・宜蘭・七堵などで列車が重なる現象を改善しました。",
    "改善金崙、北新竹和美術館附近的台鐵列車重疊，也修正頁面載入時按「更多」沒反應的問題": "金崙・北新竹・美術館付近で台鉄の列車が重なる現象を改善し、ページの読み込み中に「その他」を押しても反応しない問題も修正しました。",
    "改善樹林站始發、終到和通過列車的月台安排，也讓從六家方向進新竹站的列車能分股進站": "樹林駅での始発・終着・通過列車のホームの割り当てを改善し、六家方面から新竹駅に到着する列車も別の線路に入れるようになりました。",
    "即時地圖校正時間或回到前景時，台鐵列車也會一起更新行車位置，減少等候中的列車突然往前跳。": "地図の時刻補正やタブに戻ったときに台鉄の列車位置も同時に更新し、待機中の列車が急に前に飛ぶ現象を減らしました。",
    "補上龜山、竹南的待避路線，改善新竹、彰化及桃園附近多班列車共用月台時的位置": "亀山と竹南の待避経路を追加し、新竹、彰化、桃園付近で複数の列車が同じホームを使うときの位置を改善しました。",
    "打開地圖時只有一筆台鐵回報，也會核對單線會車與同站出發的先後，並改善永康附近的待避": "地図を開いたときに台鉄の運行情報が1回分しかなくても、単線での行き違いや同じ駅での出発順を確認します。永康付近の待避も改善しました。",
    "台鐵已回報列車通過下一站時，地圖會核對前後車的股道和位置，減少列車還留在前一站附近的情形": "台鉄から次の駅を通過したとの情報が届くと、前後の列車の線路と位置を確認し、列車が前の駅付近に残る現象を減らします。",
    "打開地圖時，台鐵會參考最近幾分鐘的行車回報，確認共用股道上兩班車的先後順序": "地図を開いたときに直近数分間の台鉄の運行情報を参照し、同じ線路を使う列車の進入順を確認します。",
    "補上龜山、頭城、南靖站的台鐵待避路線，也改善路竹、九曲堂附近快車被前車擋住太久的情形": "亀山・頭城・南靖駅の待避線を追加し、路竹・九曲堂付近で特急が先行列車に追いついて長く待たされる現象を改善しました。",
    "補上白沙屯、中壢和桃園等站的台鐵股道與渡線，也修正東竹附近快車被慢車擋住、比實際晚到的情形": "白沙屯、中壢、桃園などの駅に線路や渡り線を追加し、東竹付近で特急が前の列車に追いつき、表示が遅れる問題も修正しました。",
    "台鐵列車收到仍在站內的回報時會留在月台，前車還沒離開共用股道時，後車也會繼續等候": "台湾鉄路の列車は停車中の情報がある間はホームにとどまり、先行列車が共用区間を抜けるまで後続列車が待ちます。",
    "台鐵會用校正懸賞的錄程估計進站時間，長時間停靠也會檢查其他列車進出月台的路線。即時位置大幅變動時，車窗會短暫提示，再從更新後的位置接續。": "台湾鉄路では、校正用の乗車記録から到着時刻を推定し、長時間停車中にほかの列車が出入りする経路も確認します。現在位置が大きく修正されたときは、案内を短く表示してから新しい位置で車窓に戻ります。",
    "台鐵列車會提早確認前方幾站的通行順序，始發車也會避開已有列車的月台，減少車身重疊": "台湾鉄路では数駅先まで列車の通行順序を確認し、始発列車も空いているホームを選んで、車体の重なりを減らします。",
    "台鐵列車遇到誤點時，會在發車前重新確認待避順序，減少快車追上前車時車身重疊的情形": "台湾鉄路の列車に遅れが生じたときは、発車前に待避の順序を見直し、後続の速い列車が追いついたときの車体の重なりを減らします。",
    "台鐵立體列車保留原本的車寬，遇到誤點也會提前調整進站股道，減少交會或待避時車身互相穿過的情形": "立体地図で台湾鉄路の列車を本来の車幅で表示します。遅延時は入線する番線も事前に調整し、すれ違いや待避の際に車体が重なりにくくなりました。",
    "調大網站字級時，音樂播放器的標題和歌名也會跟著放大。": "サイトの文字サイズを大きくすると、音楽プレーヤーの見出しと曲名も大きくなります。",
    "台鐵列車等候前車時，即使在地圖和列車視角間切換，也會繼續等候。關閉地圖車聲或把音量調到零，車聲就會停止。": "台鉄の列車は、前の列車が進むのを待っている間に地図と列車ビューを切り替えても、そのまま待機します。地図の走行音をオフにするか、音量をゼロにすると、音が止まります。",
    "故事朗讀時，切歌或開啟配樂也會自動降低音量。回放台鐵列車時，列車待避後趕回進度，仍會在沿途停靠站短暫停留。": "物語の朗読中は、曲を変えたり音楽を流し始めたりしても音量が控えめになります。台鉄のリプレイでは、列車が待避後に遅れを取り戻すときも、停車駅に短時間停まります。",
    "在列車視角打開「行程」，可以分開調整語音、音樂和車聲，換車也會記住音量。電腦版恢復用滑鼠左鍵拖曳轉頭。": "列車ビューの行程メニューで、音声・音楽・走行音を別々に調節できます。乗り換えても音量はそのまま。パソコンでは左ドラッグで見回せるように戻しました。",
    "台鐵列車視角調低了風聲和馬達聲，現在更容易聽見車輪沿著鋼軌滾動、成對通過接縫的聲音。": "台湾鉄道の列車視点で風切り音とモーター音を抑え、車輪がレールを転がる音や継ぎ目を越えるときの「ガタンゴトン」が聞こえやすくなりました。",
    "找到聖誕老人後，點「聖誕老人視角」就能坐上雪橇，跟著兩頭麋鹿沿鐵道看風景。": "サンタを見つけたら「サンタの視点」をタップ。トナカイが2頭で引くそりに乗って、線路沿いの景色を楽しめます。",
    "從列車看出去，枋寮等台鐵車站多了站房和旁邊的股道，月台下方也補上了支撐。": "枋寮などの台湾鉄道の駅で、車窓から駅舎や隣の線路が見えるようになりました。ホーム下の支えも追加しました。",
    "列車視角減少了晴天和多雲時的霧感，修好部分高鐵和台鐵隧道裡突然消失的對向軌道。行程選單也換上地圖的配色。": "列車ビューでは晴れや曇りの日のかすみを抑え、高鉄や台鉄の一部のトンネルで対向線のレールが途切れて見える不具合を修正しました。行程メニューも地図と同じ配色になりました。",
    "開啟或關閉列車放空時，車內螢幕會繼續顯示正在播放的歌名，換歌後才更新。": "自動乗車をオン・オフしても、車内の画面には次の曲が始まるまで再生中の曲名が表示されます。",
    "列車視角的控制列旁多了「列車放空」：按下後畫面只留風景，點一下叫回按鈕，換車時淡出淡入，不再跳回地圖。掛超過 20 分鐘，也會繼續換下一班。": "列車ビューの操作バーの横に「自動乗車」ボタンが付きました。押すと景色だけになり、タップするとボタンが戻ります。乗り換えは地図に戻らず、ゆっくり切り替わります。20分を過ぎても次の列車へ乗り継ぎます。",
    "文湖線列車進出松山機場站時，站名不再被車牌擋住，點站名就能看班次": "文湖線の列車が松山空港駅に出入りするときも、駅名と列車の表示が重ならないようにしました。駅名をタップすると発車時刻を確認できます。",
    "點時鐘旁的音符就能開啟播放器，查看曲名、換歌和調音量。有通行證還能點歌、回上一首和設定睡眠定時。展開列車資訊時，日文歌詞和繁中翻譯會移到空白處": "時計の横の音符をタップすると、プレーヤーで曲名の確認、曲の切り替え、音量の調整ができます。パスがあれば、好きな曲を選んだり、前の曲に戻ったり、スリープタイマーを設定したりできます。列車情報を広げると、日本語の歌詞と繁体字中国語訳は隠れない位置に移動します。",
    "修正列車進出竹北、高雄國際機場和桃園機場第二航廈時，地圖上站名有時會消失的問題": "列車が竹北駅、高雄国際空港駅、桃園空港第2ターミナル駅に出入りするときに、地図上の駅名が消えることがあった問題を修正しました。",
    "北捷跨年夜搭車跨過凌晨四點時，列車視角的行程會接到真正的終點，途中也能往回跳站": "台北メトロの大みそかの列車は、午前4時を過ぎても列車ビューで終点まで乗れます。前の駅にも戻れます。",
    "通行證配樂新增「日文人聲」9 首和「旅途器樂」11 首，共 20 首。聽日文歌時，日文歌詞和繁中翻譯會跟著歌聲逐句顯示": "パスで聴ける曲に「日本語ボーカル」9曲と「旅のインスト」11曲の計20曲が加わりました。日本語の曲では、歌声に合わせて日本語の歌詞と繁体字中国語訳が一行ずつ表示されます。",
    "明圖更容易看清河流和鄉鎮，暗圖減少光暈，衛星圖加深軌道外框。放大地圖時，捷運站名會分批出現，點共站的「台」「高」標記就能分別看班次": "明るい地図では川や町の名前を読みやすくし、暗い地図では光を抑え、衛星写真では線路の縁取りを濃くしました。拡大すると地下鉄の駅名が段階的に現れます。共用駅では台鉄・高鉄のマークをタップすると、それぞれの発車案内を確認できます。",
    "放大地圖後，各線車牌會在車號旁標出終點首字，像是「蘆、迴、南」。新竹和新左營這類首字相同的台鐵終點會寫全名，點車牌也能看完整站名": "中国語版の地図を拡大すると、全路線で列車番号の横に行き先の頭文字が表示されます。台鉄の新竹と新左營のように頭文字が同じ場合は駅名を省略しません。列車をタップしても行き先を確認できます。",
    "列車視角新增車頭風景，能拖曳行程、跳站、調速、隨機換車，也能切換天氣和控制故事。到「更多」挑選 20 段推薦路程，上車先聽一句介紹，也能讓列車放空自動換車。": "前面展望を追加しました。駅や再生位置を選び、速度や天気、沿線の物語を調整したり、別の列車に乗り換えたりできます。「その他」にはおすすめの20区間を用意し、乗車時にひとこと紹介が流れます。鑑賞モードでは列車を自動で切り替えます。",
    "放大地圖後，中和新蘆線的車牌會在車號旁顯示終點，還沒到大橋頭就能看出是往蘆洲還是迴龍": "地図を拡大すると、中和新蘆線の列車番号の横に行き先が表示されます。大橋頭に着く前に、蘆洲行きか迴龍行きかがわかります。",
    "播放音樂時，列車視角裡的乘客不再跟著搖擺。": "列車視点で音楽を再生しても、乗客が音楽に合わせて体を揺らさなくなりました。",
    "修正列車視角偶爾漏播到站提示、隧道內透出天空的問題，並減少換段時重複載入的街景。": "列車視点で到着案内が流れないことがある問題や、トンネルの隙間から空が見える問題を修正し、区間の切り替え時に街並みを再読み込みする回数を減らしました。",
    "台鐵、高鐵、阿里山林鐵和各地捷運、輕軌也能搭了。點選地圖上的列車，再按「列車視角」就能沿途看風景。": "台湾鉄道、高速鉄道、阿里山森林鉄道、各地の地下鉄やライトレールでも、地図上の列車をタップし「列車視点」を選ぶと車窓の風景を楽しめます。",
    "台北捷運新增「列車視角」。點一班車就能從車上看沿線風景，按「回地圖」可繼續跟著同一班車。畫面為模擬示意。": "台北メトロに「列車視点」が加わりました。列車をタップすると、沿線の風景をシミュレーションで楽しめます。「地図に戻る」で同じ列車を引き続き追えます。",
    "修正立體地圖上台鐵列車在玉里站待避時，跟稍後進站的列車停在同一股軌道：現在會先排到空的股道": "立体地図で、玉里駅で待避中の台鉄の列車が、直後に到着する列車と同じ線路に重なる問題を修正しました。空いている線路を優先して割り当てます。",
    "我重新估算了立體地圖上七座短隧道內的鐵軌高度，也調整了進出隧道的坡度": "立体地図で、短いトンネル7か所の線路の高さを計算し直し、出入り口の勾配も調整しました。",
    "北捷跨年備案班表：官方公告 12/31 早上 6 點到 1/1 午夜 24 點連續 42 小時不收班（新北投、小碧潭支線除外），網站沒有即時資料時，整夜也會有車": "台北メトロの年越し用の代替ダイヤ：公式発表では 12/31 の朝 6 時から 1/1 の 24 時まで 42 時間連続で運転します（新北投線・小碧潭線は除く）。リアルタイムのデータがないときも、一晩中列車が表示されます。",
    "台鐵元旦連假班表已排到 2027/1/1，連 12/31 跨年散場後、1/1 凌晨加開的 28 班車也在地圖上": "台鉄の時刻表が 2027/1/1 まで入りました。12/31 のカウントダウン帰りに合わせて 1/1 未明に増発される 28 本も地図に表示されます。",
    "點車站打開看板，站名旁多了台語念法的標籤，按一下播放教育部《臺灣台語常用詞辭典》的真人錄音；台鐵、高鐵、捷運、輕軌與林鐵共收錄五百多站，辭典沒有的站不顯示": "駅をタップして案内板を開くと、駅名の横に台湾語（台語）の読みが出るようになりました。タップすると教育部『臺灣台語常用詞辭典』の肉声の録音を再生します。台鉄・高鉄・メトロ・ライトレール・阿里山林業鉄道の500駅あまりに対応し、辞典にない駅には表示しません",
    "12/20 臺北馬拉松當天，北捷各主線提前清晨 5 點起陸續發車，地圖上 5 點就有車；新北投、小碧潭支線仍 6 點開始，6 點後照原本假日班表": "12/20 の台北マラソン当日は、台北メトロの各幹線が早朝 5 時から順次運転を始めるため、地図にも 5 時から列車が表示されます。新北投線・小碧潭線は従来どおり 6 時から、6 時以降は通常の休日ダイヤに戻ります。",
    "修正立體地圖上兩處對向列車會車時車身互相穿過：臺南地下化南端出口兩股靠得太近，現在把北上那股往外移開；成功—追分之間被排在同一股的兩班車，現在各走各的股道": "立体地図で、対向列車がすれ違うときに車体が重なっていた 2 か所を修正しました。台南の地下区間を出た南側は上下線が近すぎたため上り線を外側へずらし、成功〜追分間で同じ線路に割り当てられていた 2 本の列車はそれぞれの線路を走るようになりました",
    "修正地景地圖的隧道口：山坡不再塞住洞口，鐵軌會接進洞裡；浮洲高架道路下經過的列車，車廂也不再一節透明一節不透明": "地景地図のトンネル入口を修正しました。斜面が坑口をふさがなくなり、線路がトンネルの中へつながります。浮洲の高架道路の下を通る列車も、車両が 1 両ごとに透けたり透けなかったりしなくなりました",
    "修正台鐵汐科站的列車停到月台外：官方座標偏離月台約 300 公尺，改用實際月台位置後，停靠與通過的列車都走在對的地方": "台鉄・汐科駅で列車がホームの外に停まる表示を修正しました。公式座標がホームから約 300 m ずれていたため、実際のホーム位置に合わせ、停車・通過する列車とも正しい場所を走ります",
    "修正自製的阿里山林鐵列車開到沼平、對高岳、祝山時偏離軌道：現在整趟貼著實際股道跑，也會在阿里山站折返": "自作列車の阿里山森林鉄道が沼平・対高岳・祝山へ向かうと線路から外れる問題を修正しました。全区間で実際の線路を走り、阿里山駅で折り返します",
    "隱私權政策更新：下一版 App 的「搭乘紀錄」會一起列出你錄過的校正懸賞，用的是你已經上傳的錄程，不會多蒐集資料": "プライバシーポリシーを更新しました。次のバージョンのアプリから「乗車記録」に、記録した校正懸賞の乗車も表示されます。送信済みの記録を使うもので、新たなデータは収集しません",
    "隱私權政策更新：寫明 App 2.1.6 起的「搭乘紀錄」只存在你的手機上，不會上傳也不會同步到帳號，可以逐筆刪除或全部清除": "プライバシーポリシーを更新しました。アプリ 2.1.6 からの「乗車記録」はスマートフォンにだけ保存され、送信もアカウントへの同期もされず、1 件ずつでもまとめてでも削除できることを明記しました",
    "修正新地景三處畫面：轉動鏡頭時台北 101 底座不再閃動，拉近看列車的聖誕裝飾不再破碎，列車也不再穿過車站前的聖誕樹": "新しい風景地図の表示を 3 か所修正：視点を回しても台北 101 の低層部がちらつかず、拡大しても列車のクリスマス衣装が崩れず、駅前のクリスマスツリーを列車が突き抜けることもなくなりました。",
    "在誤點 5 分以上的台鐵車上用 App 錄行程，誤點那段的島民點數 ×2（算在每天 500 點內）；印章簿新增「誤點救援章」，蓋滿 5 格送限定車「EMU900 救援綠」": "5 分以上遅れている台鉄の列車でアプリの記録をすると、遅れていた区間の島民ポイントが 2 倍になります（1 日 500 ポイントの上限内）。スタンプ帳に「遅延レスキュー」を追加、5 つそろえると限定車「EMU900 レスキューグリーン」がもらえます。",
    "「軌島的一天」每家鐵道有自己的曲子了：台鐵藍調、高鐵快板、北捷小調、林鐵圓舞曲；清晨深夜慢一點、中午升調，車越多伴奏越熱鬧": "「軌島の一日」（中国語のみ）で、鉄道ごとに違う曲が流れるようになりました。台鉄はブルース、高鉄はアップテンポ、台北メトロは短調、阿里山森林鉄道はワルツです。早朝と深夜は少しゆっくり、昼は転調し、列車が多いほど伴奏がにぎやかになります。",
    "聖誕老人雪橇在站上休息的時間縮短：平常停 5～10 分鐘就再出發，平安夜晚上到聖誕清晨只停 3～5 分鐘，一天跑的趟數變多，在地圖上比較容易遇到": "サンタのそりが駅で休む時間を短くしました。ふだんは 5～10 分、クリスマスイブの夜からクリスマスの朝までは 3～5 分で次へ出発するので、1 日に走る本数が増え、地図で出会いやすくなります。",
    "聖誕老人雪橇會讓車了：同一股道有列車靠近時，麋鹿拉著雪橇飛到電車線上方，等車過去再降落；停在站上有車進來也一樣（地下段照舊貼著軌道）": "サンタのそりが列車をよけるようになりました。同じ線路に列車が近づくと、トナカイがそりを架線の上まで引き上げ、通り過ぎてから着地します。駅で休んでいるときも同じです（地下区間では線路上のまま）",
    "修正機場捷運長庚醫院等中途站的即時看板：倒數改照官方表定發車時刻，普通車不再比官網早 2～3 分鐘": "空港MRTの長庚医院など途中駅の発車案内を修正しました。カウントダウンが公式の発車時刻どおりになり、普通車が公式サイトより2～3分早く表示される問題を解消しました",
    "高鐵列車在地圖上的位置更接近真車：起步與進站的快慢改用校正懸賞的高鐵錄程重算（謝謝幫忙錄程的島民）": "高速鉄道の列車が地図上で実際の位置により近くなりました。発車と停車の速さを、校正懸賞の高速鉄道の記録で計算し直しました（記録に協力してくれた島民の皆さん、ありがとうございます）",
    "隱私權政策更新：寫明錄校正懸賞時，台鐵列車的位置會即時用在公開地圖上（乘客回報），以及「正在看」與回報提醒的匿名計數；兌換品補上換裝": "プライバシーポリシーを更新しました。台鉄の列車で校正懸賞を記録している間、その列車の位置が公開地図にリアルタイムで使われること（乗客の報告）、見ている人数と報告の案内の匿名集計を明記し、交換品に衣装を加えました",
    "聖誕季 12/1～1/6，麋鹿拉著聖誕老人的雪橇在台鐵路線上跑。按地圖上的「找聖誕老人」就能跟過去，休息時會告訴你下一趟幾點從哪出發；同一時間大家看到的是同一台": "クリスマス期間（12/1～1/6）は、トナカイが引くサンタのそりが台湾鉄路の路線を走ります。地図の「サンタを探す」で追いかけられ、休憩中は次の出発時刻と駅がわかります。同じ時刻なら誰が見ても同じそりです。",
    "車庫新增聖誕換裝：台鐵、捷運、高鐵、林鐵的列車與車站共 8 項，各 100 點，每年 12/1～1/6 在車庫和地圖上自動穿上、可在車庫關掉；聖誕燈光列車 150 點": "車庫にクリスマス衣装：台鉄・メトロ・高鉄・森林鉄道の列車と駅の8種、各100ポイント。毎年12/1〜1/6は自動で着替え、車庫でオフにできます。イルミネーション列車は150ポイント",
    "電腦開場載入地圖時更省記憶體。換片後進站，台北車站周邊的街景也能更早出現": "パソコンのオープニングで地図を読み込む際のメモリ使用量が減りました。映像が切り替わった後に地図に入ると、台北駅周辺の街並みもより早く表示されます。",
    "看一趟": "列車を見る",
    "表定重播": "ダイヤ再生",
    "換方向": "逆方向",
    "跟隨": "追跡",
    "繼續": "再開",
    "準備中": "準備中",
    "結束觀賞，回到原畫面": "再生を終了して元の画面に戻る",
    "新地景裡的山林更有層次，路肩和鐵道邊坡融入地面，遠山與海平線也會隨晨昏變色": "新しい風景では山林に奥行きが増し、路肩や線路脇の斜面が地形になじむようになりました。朝夕には遠くの山や水平線の色も変わります。",
    "多良海邊的沙灘和海面接得更自然，近岸能看到一波波白浪推向岸邊": "多良の海岸で砂浜と海のつなぎ目が自然になり、岸へと寄せる白波が見えるようになりました。",
    "在多良、牡丹、鹿野的鐵道攝影點按「看一趟」，就能看列車駛過，還能重播、換方向或接著跟車": "多良・牡丹・鹿野の鉄道撮影スポットで「列車を見る」を押すと、列車が通過する様子を楽しめます。もう一度再生したり、逆方向の列車を見たり、そのまま列車を追跡したりできます。",
    "鐵道攝影點會依螢幕直橫調整取景，多良月台不再擋住列車。在原機位分享連結，也會記住看到哪一秒、是否暫停": "鉄道撮影スポットの構図が画面の縦横に合わせて変わり、多良のホームで列車が隠れなくなりました。元の構図のまま共有すると、秒単位の時刻と一時停止の状態も引き継げます。",
    "新地景裡，車身和車窗會隨日照和視角變化。手機近看草地和溪水更細緻，開啟極簡或放空一會兒後會淡出路牌和地名，保留站名": "新しい風景地図では日差しと見る角度で車体や窓の輝きが変わります。スマートフォンでは草地や川の描写も細かくなり、シンプル表示時や鑑賞モードでしばらく操作しないと駅名を残して道路標識と地名が消えます。",
    "換過開場影片後，按鍵進站的光圈更快打開。地圖靜止時，台北車站的新地景也能完成載入檢查": "オープニング映像が切り替わった後、キーを押すと画面中央からすばやく地図が開きます。地図を動かさなくても台北駅の新しい風景の読み込み確認が完了します。",
    "在電腦看開場影片時，台北車站的新地景會提早備妥，進站更快，載入時也更省記憶體": "パソコンでは、オープニング映像の再生中に台北駅の新しい風景地図を準備します。地図に入るのが速くなり、読み込み時のメモリ使用量も減りました。",
    "電腦首頁播放開場影片時，新地景只載入起點附近需要的地圖。台北車站的建物和遠景分批準備，降低開場的記憶體用量": "パソコンでオープニング映像を再生するとき、新しい風景地図は開始地点の周辺だけを読み込みます。台北駅の建物や遠景を少しずつ準備し、オープニング中に使うメモリを減らしました。",
    "在台北車站等地停下來看列車時，底圖會減少重畫。新地景繪圖時用的記憶體也更少，移到別處後會釋放舊地景資料": "台北駅などで地図を止めて列車を眺めている間は、背景地図の再描画が減ります。新しい風景地図は描画に使うメモリも減り、別の場所に移動すると以前の場所のデータを解放します。",
    "新頁面「軌島的一天」：台鐵、高鐵、各捷運與林鐵一天的所有列車，用地圖、時空圖、運行圖、圓環與 12 站時鐘來看，列車停靠就響一聲；從頁尾或「更多」進去": "新ページ「軌島の一日」（中国語のみ）：台湾鉄路・台湾高速鉄道・各メトロ・阿里山森林鉄道の一日の全列車を、地図・時空図・ダイヤ図・円環・12 駅の時計で表示し、停車のたびに音が鳴ります。フッターか「その他」から開けます",
    "電腦版新地景：列車開到樹後面時會被樹擋住、半透明透出來；跟車時樹不再忽多忽少、換樣子，建物與樹的陰影也不再閃動": "パソコンの新しい風景地図で、木の向こうを走る列車が木に隠れ、半透明で見えるようになりました。追跡中に木が増減したり形が変わったりせず、建物や木の影のちらつきもなくなりました",
    "沿線小故事：隨機跟隨或拖時間跳到一段中間時，車開出這一段前念不完的故事先跳過，不會一路落在車子後面": "沿線こぼれ話：ランダム追跡や時刻ドラッグで区間の途中に入ったとき、列車がその区間を出るまでに読み終わらない話は飛ばし、語りが列車より遅れ続けないようにしました",
    "電腦版跟車停靠時，站名牌改到地圖上方中間，不再被左邊的列車資訊卡蓋住": "パソコンでは、追跡中の列車が停車したときの駅名標を地図上部の中央に移し、左側の列車カードに隠れないようにしました",
    "打錯網址時會看到「找不到這一頁」，iPhone 不會再跳出要不要下載的詢問": "存在しないアドレスを開くと「ページが見つかりません」の画面が出るようになり、iPhone でダウンロードを確認されなくなりました",
    "印章簿新增「台鐵支線五章」：在平溪、深澳、內灣、六家、集集線錄行程各蓋一章，蓋滿送限定車 CK101 蒸汽機車；車庫新場景「新春老街」1/20～2/14 限時兌換": "スタンプ帳に「台鉄支線 5 路線」：平渓・深澳・内湾・六家・集集線の記録で各 1 個、そろえると限定車 CK101 蒸気機関車。新シーン「新春の老街」は 1/20〜2/14 限定",
    "新地景的房屋更貼近各地實際的樣子：樓層高矮改照建築高度資料，鄉鎮的市區不再整片都是大樓；屋頂改照衛星影像上色，看得到藍、紅、綠的屋頂": "新しい風景地図の建物が各地の実際の姿に近づきました。階数は建物の高さデータに合わせ、町の中心部が一面のビルになることはなくなりました。屋根は衛星画像の色で塗り、青・赤・緑の屋根が見えます",
    "沿線小故事可以換念故事的聲音：「更多 → 語言」的「朗讀聲音」每種語言四個，預設免費、換別的要通行證；念到一半換語言或聲音，會從正在念的那句接著念": "沿線こぼれ話の読み上げの声を選べるようになりました。「その他 → 言語」の「読み上げの声」で言語ごとに4種類から選べます。標準の声は無料、ほかの声はパスが必要です。読み上げの途中で言語や声を変えると、読んでいた文から続けて読みます",
    "立體地形載得更快：每次只下載需要的一小段，不再整片 8 MB 重抓；手機網路慢時飛到阿里山這類山區，地面更快貼回正確高度": "立体地形の読み込みが速くなりました。必要な部分だけをダウンロードし、8 MB のファイルを丸ごと取り直さなくなりました。モバイル回線が遅いときに阿里山のような山へ飛んでも、地面が正しい高さに早く落ち着きます",
    "新地景拉近或開進山區時，鏡頭不再鑽進山裡；導覽飛到阿里山這類山上，等細的地形載到後畫面中心會貼回地面": "新しい風景地図で、ズームインや山間部への移動でカメラが山の中に入り込まなくなりました。阿里山のような山へガイドで飛んだときは、詳しい地形が届いた後に画面の中心が地面に戻ります",
    "手機網頁新地景更順：晚上車站與地標的燈光合在一起畫、畫面外的大樓不再重畫；開頭偶爾誤判跑不動時，會先重量一次再決定要不要換回舊地景": "スマートフォンのウェブ版で新しい風景地図がなめらかになりました。夜の駅やランドマークの明かりをまとめて描き、画面外の建物を描き直さなくなりました。最初の判定で重すぎると誤判定されたときは、もう一度測ってから以前の風景に戻すかを決めます",
    "沿線小故事換朗讀語言時，先用新的語言念一句試聽；正在念的故事會先停住，試聽完再接著念": "沿線こぼれ話の読み上げの言語を変えると、新しい言語で一言だけ試し読みします。読み上げ中の話はいったん止まり、試し読みのあとに続きを読みます。",
    "帳號刪除頁在標題下寫明適用的 App：Google Play 與 App Store 上的 App 名稱和開發人員名稱": "アカウント削除ページの見出しの下に、対象のアプリとして Google Play と App Store でのアプリ名・デベロッパー名を載せました。",
    "12/1～12/14 在海線、內灣線、六家線、集集線、平溪線、深澳線錄行程，島民點數加倍": "12/1〜12/14、海線・内湾線・六家線・集集線・平渓線・深澳線で記録した乗車は島民ポイントが2倍",
    "台鐵站間行駛曲線用到 11/28 的校正懸賞錄程重算，從 185 條增加到 201 條，北迴線新城站前後也開始照真車來推（謝謝幫忙錄程的島民）": "台鉄の駅間走行曲線を11/28までの校正懸賞の記録で再計算し、185本から201本に増えました。北廻線の新城駅の前後も実車どおりに走ります（記録してくれた島民のみなさん、ありがとう）",
    "沿線小故事加了「朗讀音量」，念故事的聲音可以跟背景音樂分開調大小；在「觀看」→「畫面」的「沿線小故事」下面，故事開著時「配樂情境」裡也調得到": "沿線こぼれ話に「読み上げの音量」を追加しました。読み上げの声をBGMとは別に大きく・小さくできます。「表示」→「画面」の「沿線こぼれ話」の下にあり、オンのときは「サウンドトラック」でも変えられます。",
    "沿線小故事換朗讀語言時，正在念的那一則會念完，下一則才換成新語言，不再中斷重來": "沿線こぼれ話の読み上げの言語を変えても、読み上げ中の話は最初からやり直さずに最後まで読み、次の話から新しい言語になります。",
    "機捷指南的各站末班改成只算開到終點站的車；只開到機場第一／第二航廈站的晚班車另外標出到哪一站": "桃園空港MRTガイドの各駅の終電は、終点まで行く列車だけで数えるようになりました。空港第一／第二ターミナル駅止まりの遅い列車は、行き先を添えて別に載せています。",
    "帳號刪除頁補上 App 內的刪除步驟、無法登入時改用 Email 申請，以及只刪除部分資料、保留帳號的申請方式": "アカウント削除ページに、アプリ内での削除手順、ログインできないときのメールでの申請方法、アカウントを残して一部のデータだけ削除する申請方法を追加しました。",
    "台鐵富里站同時有三班車時，停下來等對向車的列車改停到空著的那一股，不再和通過的對向車疊在同一條軌道": "台鉄の富里駅に3本の列車が同時にいるとき、対向列車を待って停車する列車は空いている線路に停まるようになり、通過する対向列車と同じ線路で重ならなくなりました",
    "省電模式跟車時真的降到約 30 格；新地景跟車與放空最多約 60 格，高更新率螢幕不再每秒畫到 120 格": "省電モードで列車を追跡中も、きちんと約30fpsまで下がるようになりました。新しい風景地図では追跡と鑑賞モードが最大約60fpsになり、高リフレッシュレートの画面でも毎秒120コマ描画しなくなりました",
    "沿線小故事有英文、日文、韓文版了；「更多」→「語言」下面可以分開選念故事的語言和字幕的語言，例如中文介面聽日文、看英文字幕": "沿線こぼれ話が英語・日本語・韓国語に対応しました。「その他」→「言語」の下で、読み上げの言語と字幕の言語を別々に選べます（例：中国語の画面で日本語の読み上げと英語の字幕）。",
    "臺中捷運烏日站不再標成台鐵烏日站的轉乘站；中捷說明這站不能轉乘雙鐵，綠線轉台鐵請到松竹、大慶或高鐵臺中站，轉高鐵請到高鐵臺中站": "台中MRTの烏日駅を台鉄烏日駅の乗換駅として表示しないようにしました。台中MRTによると、この駅では高速鉄道・台鉄に乗り換えられません。緑線から台鉄へは松竹、大慶、高速鉄道台中駅で、高速鉄道へは高速鉄道台中駅で乗り換えてください",
    "台鐵通過不停的列車經過車站改走正線，不再繞進側線；永康、武塔、后里、東竹、萬榮、台中港等站都改了": "通過する台鉄列車が駅で側線に入らず、本線を走るようになりました（永康、武塔、后里、東竹、萬榮、台中港など）",
    "新增沿線小故事：在「觀看」→「畫面」打開後，跟車經過有故事的路段，地圖上會出字幕並念出來；列車卡和車站看板也能看整趟與這一站的故事": "新機能「沿線の小さな物語」（中国語表示のみ）：「表示」→「画面」でオンにすると、追跡中の列車が物語のある区間に入ったとき、地図に字幕が出て読み上げます。列車カードと駅の案内板でも、全行程とその駅の物語を見られます",
    "台鐵有加開專車時，站內讓車的那班改停到另一股，不再和通過的列車疊在同一條軌道；後車剛跟上前一班也會留足車身距離，不再擦到車尾": "台鉄の臨時列車が走るとき、駅で通過待ちをする列車は別の線路に停まるようになり、通過する列車と同じ線路で重ならなくなりました。前の列車に追いついたばかりの後続列車も車体分の間隔をあけ、後部に接触しなくなりました",
    "電腦版地景地圖：外澳台 2 線不再疊成八線道，改成雙向各兩線道；河床改成灰褐色砂石，山坡林地的樹更密，地面也不再像鏡面一樣反光": "パソコン版の地景地図：外澳の台2線が8車線に重なって見えることがなくなり、上下各2車線になりました。河原は灰褐色の砂利に、山の林は木がより密になり、地面も鏡のように光らなくなりました",
    "電腦版地景地圖：山上的廟、校舍和場館也會被霧和山霧遮住，入夜跟著變暗；學校操場的跑道和草地轉動視角時不再閃爍": "パソコン版の地景地図：山の寺廟・校舎・施設も霧や山霧に包まれ、夜は暗くなるようになりました。学校の運動場のトラックと芝生も、視点を回しても点滅しなくなりました",
    "新地景跟車遇到下雨時，雨絲改成往下落，不再被鏡頭帶著往旁邊滑；天色轉陰、影子變淡，遠處的海岸和山淡進雨霧裡，海面也換成陰天的顏色": "新しい地景マップで列車を追って雨に入ると、雨筋がカメラの動きにつられて横へ流れず、まっすぐ落ちるようになりました。空は曇り、影は薄くなり、遠くの海岸や山は雨霧に溶け込み、海も曇り空の色になります",
    "台鐵列車進站煞車改用懸賞錄程實測的減速度，站間位置更準；也修正少數車站前車停著時，後車會疊上去的情形": "台鉄の列車が駅に入るときのブレーキを、懸賞の記録で実測した減速度に変えたため、駅間の位置がより正確になりました。一部の駅で停車中の列車に後続列車が重なる問題も直しました",
    "電腦版的地景地圖畫得更細：路口有車道線、斑馬線和號誌，高架橋改成 T 型橋墩；龍門吊橋、三角湧大橋等 13 座橋畫出吊索與拱肋，淡海輕軌有架空線，廟宇改成分殿的瓦頂": "パソコン版の地景地図がより細かくなりました。交差点に車線・横断歩道・信号、高架橋はT字型の橋脚に。龍門吊橋や三角湧大橋など13の橋はケーブルやアーチまで描き、淡海ライトレールには架線、寺廟は殿ごとの瓦屋根になりました。",
    "地景地圖入夜後，故宮、北美館等場館閉館後外觀照明會留到晚上 10 點；高雄 85 大樓等地標的夜燈恢復整夜點亮": "地景地図では、故宮や台北市立美術館などの施設が閉館後も夜10時まで外観を照らします。高雄85ビルなどのランドマークは、再び一晩中ライトアップされます。",
    "切換立體地形時，橋墩會跟著地面高度更新。首頁圖片還在載入時，也能先看列車、操作地圖": "立体地図で地形を切り替えると、橋脚も地面の高さに合います。トップページの画像を読み込んでいる間も、列車を見たり地図を操作したりできます。",
    "拉近地景地圖的總統府，可以看見紅磚兩翼一扇扇的拱窗、門廊的石柱，以及夜裡亮著的中央塔樓": "地景地図で総統府に近づくと、赤れんがの両翼に並ぶアーチ窓や玄関の石柱、夜に照らされる中央塔が見えます。",
    "地景地圖的車站會隨首末班車亮燈，場館打烊後燈光轉暗，總統府和中正紀念堂整夜都看得見": "地景地図の駅は始発から終電まで点灯します。施設は閉館後に明かりが落ち、総統府と中正紀念堂は一晩中ライトアップされます。",
    "車庫新增印章簿：懸賞錄程判定合格的每一趟照車種蓋一個章，集滿一組可以免費選一款兌換車": "車庫に「スタンプ帳」を追加しました。審査に合格した懸賞の記録 1 本ごとに車種のスタンプを 1 つ押し、1 セットそろえると交換用の車両を 1 つ無料で選べます",
    "全台山海與離島的遠景更細緻。中正紀念堂正面朝向自由廣場，兩側牌樓可看穿，園內和總統府旁誤畫的公寓也已修正": "台湾各地の山や海、離島の遠景が細かくなりました。中正紀念堂の正面が自由広場を向き、両側の門の向こうを見渡せます。園内や総統府の敷地で集合住宅に見えていた建物も修正しました。",
    "新地景跟車會遇到當地的雨，進隧道雨絲漸停，拉遠可以看見雨中的山霧": "新しい地景マップで列車を追うと、現地の雨が見られます。トンネルに入ると雨筋が徐々に消え、ズームアウトすると山にかかる霧が見えます。",
    "雷達重播": "レーダー再生",
    "電腦首頁夜裡的淡水信義線開場畫面重新錄過，圓山大飯店晚上會亮燈，不再是一整塊黑影": "パソコンのトップページのオープニングで、夜の淡水信義線の映像を撮り直しました。圓山大飯店が夜に明かりをともし、黒い塊に見えなくなりました",
    "電腦地景地圖的中正紀念堂：四周圍牆畫回白牆藍瓦，自由廣場牌樓改成五門藍瓦牌樓，不再像一排怪房子": "パソコンの地景地図で、中正紀念堂を囲む塀を白壁と青瓦に戻し、自由広場の牌楼を青瓦の五門の牌楼にしました。変な建物の列には見えなくなりました",
    "地景補上 29 間古蹟廟宇，依實景重畫各殿位置、天井與屋頂，從彰化孔廟到金門奎閣都能拉近看": "彰化孔子廟から金門の奎閣まで、29か所の文化財寺廟の位置と中庭、各殿の屋根を現地の画像に合わせて再現しました。",
    "地景補上廟宇、校園、百貨、圖書館與遊具。政大跑道恢復藍色，隧道進山，墓地白格也已移除。「觀看 → 視角」可從多良、牡丹、彰化與鹿野取景": "地形マップに寺廟、学校、百貨店、図書館、遊具を追加しました。政治大学のトラックは青色に戻り、トンネルは山の下を通ります。墓地の白い格子も消えました。「表示 → 視点」から多良、牡丹、彰化、鹿野の風景を楽しめます。",
    "全台新版地景的道路沿原有路形轉彎，黃線在路口收住，高架橋的白線和護欄沿著橋邊走。放大主要道路還看得到路名牌": "新しい台湾全域の地形で、道路が実際の形に沿って曲がり、黄色の線は交差点で途切れ、高架道路の白線とガードレールは橋の縁に沿うようになりました。主要道路を拡大すると道路名の標識も見えます",
    "電腦地景地圖讀取更穩：圖磚卡住會自動重抓，不再整區停在模糊的遠景、換版後不會拿到舊資料；右下角的資料來源改成最多兩行，不再橫向捲動；來源多到放不下時收成 ⓘ 鈕，點一下看全文": "パソコンの地景地図の読み込みが安定しました。止まったタイルは自動で取り直し、一帯がぼやけた遠景のままになることはなくなり、更新後に古いデータを読むこともなくなりました。右下のデータ出典は横スクロールせず最大2行で表示し、収まらないときは ⓘ ボタンにまとめ、クリックで全文を表示します",
    "電腦首頁開場的六段畫面不分白天晚上都會輪流出現；登入的人開場音樂不會再播到一半突然停掉": "パソコンのトップページのオープニングは、6つの映像が昼夜を問わず順番に流れるようになりました。ログイン中の方のオープニング音楽が途中で止まることもなくなりました",
    "電腦直接打開首頁時，會先播一段全畫面開場（網站錄下的各地鐵道與列車，配上音樂），按任意鍵進入地圖；從分享連結進來直接看地圖。不想看可在「觀看」→「畫面」關掉「開場畫面」": "パソコンでトップページを直接開くと、まず全画面のオープニング（サイトで収録した各地の鉄道と列車、音楽付き）が流れ、いずれかのキーで地図に入ります。共有リンクからはそのまま地図が開きます。不要な場合は「表示」→「画面」で「オープニング映像」をオフにできます",
    "電腦上的地景地圖改用新版全台地景（3D 地形、建物與夜景），不再標 Beta；跑不動的電腦會自動切回原本的地景。手機與平板暫時維持原本的地景": "パソコンでは地景地図が新しい台湾全域の地形（3D 地形・建物・夜景）になり、Beta 表示を外しました。動作が重いパソコンでは自動でこれまでの地景に戻ります。スマートフォンとタブレットは当面これまでの地景のままです",
    "地景地圖的新版全台地景（3D 地形、建物與夜景）已放上網站做最後測試；這段期間畫面仍是原本的地景": "地景地図の新しい台湾全域の地形（3D 地形・建物・夜景）を最終テストのためサイトに載せました。当面の表示はこれまでの地景のままです",
    "車庫場景頁換車改成下面一排車款鈕直接點；有月台的場景列車輪流進站、停站再開走；鐵軌、電線等細線遠看不再忽隱忽現": "車庫の情景ページは下の車両ボタンの列から車両を切り替えられるようになりました。ホームのある情景では列車が順番に入線・停車・発車し、レールや架線などの細い線が遠くからでもちらつかなくなりました",
    "CK124、CT273、DT668 三款蒸汽機車的 3D 車模照實車重新製作": "蒸気機関車 CK124、CT273、DT668 の 3D モデルを実車に近づけて作り直しました",
    "車庫裡的客車款跑起來會配上機車頭，復興號、莒光號不再沒有車頭": "車庫の客車は機関車に牽かれて走るようになり、復興号や莒光号の先頭に機関車が付きます",
    "22 款列車的 3D 車模對照實車照片修正，海風號、山嵐號、R200 改動最大": "22 車種の 3D モデルを実車の写真と見比べて修正しました。海風号、山嵐号、R200 は特に大きく変わっています",
    "車庫場景頁的時段鈕、標題和車款選單放不下時改成換行，Safari 點車款也換得到車": "車庫の情景ページの時間帯ボタン、タイトル、車種メニューが入りきらないときは折り返すようにし、Safari で車種を選べない問題も修正しました",
    "手機橫放時，車庫的機務段入口排到展示台下面，第一屏看得到完整車模": "横向きのスマートフォンでは、車庫の機関区の入口を展示台の下に移し、最初の画面で車両全体が見えるようにしました",
    "車庫音樂改到場景頁才放，只放慢版鋼琴，車跑起來還有鐵軌聲；車庫首頁不出聲，音符鈕留在場景頁": "車庫の音楽はシーン画面だけで流れるようにしました。ゆったりしたピアノに、列車が走るとレールの音が重なります。車庫のトップは無音になり、音符ボタンはシーン画面にあります",
    "新增韓文捷運路線圖：台北、桃園、新北、台中、高雄各線的車站、轉乘與首末班車都有韓文版": "韓国語のメトロ路線図を追加：台北・桃園・新北・台中・高雄の各路線の駅、乗り換え、始発・終電を韓国語で読めます",
    "新增韓文網頁：30 個車站的時刻表與轉乘，還有介紹、準確度、資料來源頁都有韓文版": "韓国語のページを追加：30駅の時刻表と乗り換え、紹介・精度・データ出典のページを韓国語で読めます",
    "介面新增韓文：語言列多了「한국어」，地圖、使用說明、介紹頁與條款都能切成韓文": "韓国語に対応：言語の列に「한국어」を追加し、地図・使い方・紹介ページ・規約を韓国語で読めます",
    "有軌島通行證的人，App 校正懸賞錄程的島民點數多 50%，加成不算進每天 500 點上限": "軌島パスをお持ちの方は、アプリの校正懸賞の記録で得られる島民ポイントが50%増えます。増えた分は1日500ポイントの上限に含まれません",
    "快轉 30 倍以上不再限制地圖放大，放慢之後也不會卡在放不到最大": "30倍速以上でも地図の拡大が制限されなくなり、速度を戻したあとに最大まで拡大できなくなる問題も直りました",
    "車庫七座捷運與高鐵車站改成雙線穿過，列車來得更勤；多良、平交道、光華街也更常有車；換上新汽機車、高樓與台灣樹種，劍潭的北藝中心重做": "車庫のMRTと高鉄の駅7つを複線の通り抜けに変更し、列車が来る間隔を短くしました。多良・踏切・光華街も列車が増えました。新しい車とバイク、高層ビル、台湾の樹木を追加し、剣潭の台北パフォーミングアーツセンターも作り直しました",
    "車庫的點數現在寫明存在哪個帳號；換了登入方式會提醒你原本的帳號，刪帳號前也會列出會一起刪掉的點數和場景": "車庫のポイントがどのアカウントに保存されているか表示するようにしました。ログイン方法を変えたときは元のアカウントを案内し、アカウント削除の確認には一緒に消えるポイントと情景の数も表示します",
    "新增誤點趨勢地圖：台鐵每一段平均多出幾分鐘，可看 1、3、7 天，也能跟前 4 週或去年同期比，按播放看近兩年怎麼變；從查詢或更多打開": "遅延トレンド地図を追加：台湾鉄路の区間ごとに1本あたり平均何分遅れが増えるかを1・3・7日単位で表示し、前4週や前年同期とも比べられます。再生でほぼ2年間の移り変わりを見られます。「調べる」または「その他」から開けます",
    "車庫新增九座車站場景（劍潭、動物園、山鼻、陶瓷老街、淡水漁人碼頭、文心森林公園、美麗島、駁二大義、高鐵新竹），可以用島民點數兌換，捷運、輕軌、機捷與高鐵列車都有自己的車站": "車庫に駅の情景を9つ追加しました（剣潭・動物園・山鼻・陶瓷老街・淡水漁人碼頭・文心森林公園・美麗島・駁二大義・高鐵新竹）。島民ポイントで交換でき、MRT・ライトレール・空港MRT・高鉄の列車にそれぞれの駅ができます",
    "車庫新增五款退役經典車：DR3000、CT250、復興號、EMU300、騰雲號，用島民點數兌換，換到就永久收進車庫": "車庫に引退した名車5両を追加しました：DR3000、CT250、復興号、EMU300、騰雲号。島民ポイントで交換すると、ずっと車庫に収蔵されます",
    "車庫新增多良車站、街角平交道、台南光華街三座可兌換場景，台鐵車都能開進每座台鐵場景；原有四座更精緻：樹和站房重做、列車會停站，阿里山有雲海和螢火蟲；環形試跑的樹換成台灣樹種": "車庫に交換できる情景を3つ追加しました（多良駅・街角の踏切・台南の光華街）。台鉄の列車はどの台鉄の情景にも乗り入れられます。既存の4つの情景も精細になり、木と駅舎を作り直し、列車が駅に停車し、阿里山には雲海と蛍が現れます。周回コースの木も台湾の樹種に変えました",
    "EMU3000 新自強照實車重做：地圖上跑的和車庫裡的都換上新車頭與自己的中間車，有電車線的車庫場景集電弓會升到線上；車庫卡縮圖也換成新車頭": "EMU3000新自強号を実車どおりに作り直しました。地図を走る車両も車庫の車両も新しい先頭車と専用の中間車になり、架線のある車庫の情景ではパンタグラフが架線まで上がります。車庫カードのサムネイルも新しい先頭車に替えました",
    "車庫場景南迴海岸的山坡改種台灣東部海岸常見的血桐、相思樹、黃槿和林投；山腳那排一明一暗的鋸齒也修平了": "車庫の情景「南廻海岸」の山肌を、台湾東部の海岸でよく見るオオバギ・タイワンアカシア・オオハマボウ・アダンに植え替えました。山すそに並んでいた明暗のギザギザもなくしました",
    "車庫「田園小站」後山山腳那排鋸齒狀的明暗三角形修平了，月台站名牌也不再閃爍": "車庫の「田園の小駅」で、裏山のふもとに並んでいたギザギザの明暗の三角形をなくし、ホームの駅名標もちらつかなくなりました",
    "車庫和台南鐵道兩頁歷史重播的操作改成跟地圖一樣：拖曳移動、右鍵拖曳轉方向與傾斜、滾輪縮放；手機上雙指縮放、扭轉，兩指一起往上推壓低視角": "車庫と台南鉄道の2つの歴史リプレイの操作を地図と同じにしました。ドラッグで移動、右ドラッグで向きと傾きを変え、ホイールで拡大縮小。スマホでは2本指でピンチして拡大縮小、ひねって回転、2本指で上に押し上げると視点が低くなります",
    "台南鐵道兩頁歷史重播換上跟 App 一致的配色和按鈕樣式，也支援深色模式": "台南鉄道の2つの歴史リプレイを、アプリと同じ配色とボタンのデザインにし、ダークモードにも対応しました",
    "車庫舞台拿掉旋轉和視角的四顆按鈕，改用右鍵拖曳、雙指扭轉或方向鍵轉動；海岸行旅多了「天色」選單，可選自動、日出、藍天、黃昏或星空，會記在這台裝置": "車庫のステージから回転と視点の4つのボタンをなくし、右ドラッグ・2本指のひねり・矢印キーで回せるようにしました。「海辺の旅」に「時間帯」メニューを追加し、自動・日の出・青空・夕暮れ・星空から選べます。選んだものはこの端末に記憶されます",
    "7 月": "7月",
    "讀不到誤點資料": "遅延データを読み込めません",
    "車庫場景頁上方多一排場景鈕，點一下就地換到別座；點場景名和車名那塊只列在這座跑的車；整個車庫換上一致的新設計，使用說明多了「車庫場景」一節": "車庫の情景ページの上に情景ボタンが並び、その場でほかの情景に切り替えられます。情景名と車両名の部分をタップすると、その情景を走る車両だけが出ます。車庫全体を統一したデザインに一新し、使い方に「車庫の情景」の節を追加しました",
    "車庫場景的列車晚上會亮燈：車頭白燈照亮前方軌道、車尾亮紅燈、客車窗透出暖光；海岸行旅也照實車，只掛客車的那一頭不再亮頭燈": "車庫の情景で、夜は列車に灯りがともります。先頭の白い前照灯が前方の線路を照らし、最後尾は赤い尾灯、客車の窓には暖かな明かり。「海辺の旅」も実車どおりになり、客車だけの側には前照灯が付かなくなりました",
    "車庫的莒光號、鳴日號、阿里山號與檜木列車客車補上尾燈，海岸行旅夜裡車尾改由尾燈亮紅光；田園小站的鐵橋在列車經過或轉動畫面時不再閃爍": "車庫の莒光号・鳴日号・阿里山号・檜の客車に尾灯を付け、「海辺の旅」では夜、最後尾の尾灯が赤く灯ります。「田園の小駅」の鉄橋が、列車の通過や視点の回転でちらつかなくなりました",
    "開啟起伏地形時，地圖拉遠看的路線不再在隧道多的路段斷成一節一節（例如蘆竹到樹林的高鐵）；地下路線拉遠也改成實線": "起伏のある地形をオンにしたとき、地図を引いて見ると、トンネルの多い区間（蘆竹〜樹林の高鉄など）で路線が途切れ途切れになっていた問題を直しました。地下の路線も引いて見ると実線で表示します",
    "觀看的「導覽」分頁拆開了：查詢首頁多「去哪裡」，車站、地標和縣市點一下就飛過去；搜尋也找得到地點、縣市和路線；最愛可以新增地點；選路線直接看全線並亮線；精選取景移到觀看的視角": "「表示」の「スポット」タブを分けました。「調べる」のトップに「行き先」を追加し、駅・名所・県市をタップするとそこへ移動します。検索で場所・県市・路線も見つかります。お気に入りで場所を追加でき、路線を選ぶと全線をハイライト表示します。「おすすめの眺め」は「表示」の「視点」に移りました",
    "車庫和地圖上的立體列車換成照著實車照片重做的精修模型，共 57 款：各地捷運與輕軌、區間車、自強號、莒光號、高鐵、柴電與電力機車、阿里山林鐵": "車庫と地図の3D列車を、実車の写真をもとに作り直した精密モデルに更新しました（全57種：各地のMRTとライトレール、区間車、自強号、莒光号、高鉄、ディーゼル・電気機関車、阿里山森林鉄道）",
    "看板、列車資訊卡這類底部面板改成直接拖拉調整高度：按住卡頭上下拖，放開就停在那裡，下次打開會記得這個高度": "駅ボードや列車カードなど下部パネルの高さを、ヘッダーを上下にドラッグして調整できるようになりました。離した位置で止まり、次回もその高さで開きます",
    "臺中州廳、新竹州廳、西門紅樓的 3D 模型轉到正確方向，跟實際建築的方位一致（謝謝網友回報）": "台中州庁、新竹州庁、西門紅楼の3Dモデルの向きを、実際の建物に合わせて直しました（ご報告ありがとうございます）",
    "跟隨高鐵列車時，資訊卡多一行對號座還有沒有位子（有位／剩不多／售完），從列車接下來停的那站算到終點；官方座位表沒有這班就不顯示": "新幹線（高鐵）の列車を追跡すると、情報カードに指定席の空き（空席あり／残りわずか／満席）が表示されます。次の停車駅から終点までの状況で、公式座席表にない列車は表示しません",
    "校正懸賞給點更公平：長隧道或手機很久沒定位時只扣沒錄到的那段，不再整條路線 0 點；隔天才上傳的後半段會補發點數；到站忘了停止錄製也不會讓整趟作廢": "校正懸賞のポイントをより公平に。長いトンネルや長時間GPSが途切れても、記録できなかった区間だけを除き、路線全体が0ポイントになることはなくなりました。翌日にアップロードした後半もポイントが付き、到着後に記録を止め忘れても乗車全体が無効になりません",
    "平交道記號拿掉已地下化或高架化路段上的 38 處：高雄、屏東、臺中、員林等市區鐵路已沒有平交道，官方資料還沒更新（謝謝網友回報）": "地下化・高架化された区間にある踏切38か所の表示を削除しました。高雄・屏東・台中・員林などの市街地区間にはもう踏切がありませんが、公式データはまだ更新されていません（ご報告ありがとうございます）",
    "平交道記號拿掉已地下化或高架化路段上的 38 處：高雄、屏東、臺中、員林等市區鐵路已沒有平交道，官方資料還沒更新（謝謝網友回報）；平交道說明裡的總數也跟著改成 346 處": "地下化・高架化された区間にある踏切38か所の表示を削除しました。高雄・屏東・台中・員林などの市街地区間にはもう踏切がありませんが、公式データはまだ更新されていません（ご報告ありがとうございます）。踏切の説明にある総数も346か所に更新しました",
    "車庫「田園小站」做得更精緻：樹分好幾種樹形，站房和三合院有門窗、瓦屋頂，透天厝的鐵窗有窗條，還多了冷氣和直立招牌，秧苗田看得到一叢叢秧苗，電線桿拉上了電線": "車庫の「田園の小駅」を作り込みました。木の形が何種類にも増え、駅舎や三合院に戸と窓、瓦屋根を付けました。街の家の鉄格子には桟が入り、窓用エアコンや縦型看板も付きました。苗の田んぼには株ごとに苗が並び、電柱には電線が張られています",
    "車庫第 4 格改成全螢幕場景頁：白天、黃昏、夜晚可以自己切，夜晚整頁變深藍；修好田園小站列車進隧道時整節車殼變透明": "車庫の4つ目のタブが全画面の情景ページに。昼・夕方・夜を自分で切り替えられ、夜はページ全体が濃紺になります。田園の小駅のトンネルで車体が透けて消える問題を修正",
    "網站也能用島民點數兌換車庫場景了：車庫最上面多一列「車庫場景」，點格子就能解鎖；護照的點數那句點了直接開車庫": "ウェブでも島民ポイントで車庫の情景を交換できるようになりました。車庫上部の「車庫の情景」から選んで解放でき、パスポートのポイントの一文から車庫を開けます",
    "3D 建築改成實心並加上光影與牆腳陰影；列車開到大樓後面時，樓上會開一扇窗讓你看到車，想看穿建築仍可打開「透視顯示」": "3D の建物を不透明にし、光と足元の陰影を加えました。列車が建物の裏を通るときは窓が開いて列車が見えます。建物を透かしたいときは「透視表示」をオンにしてください。",
    "車庫重開或切回網頁時不再閃一下：車直接出現、車卡不重排；舞台多了全畫面鈕，四個分頁都能鋪滿畫面看，直式橫式都行，再按一次、Esc 或返回鍵退出": "車庫を開き直したときやページに戻ったときにちらつかなくなりました。車両がすぐ表示され、カードも並び直しません。ステージに全画面ボタンを追加し、4つのタブすべてで縦横どちらでも画面いっぱいに表示できます。同じボタン、Esc、戻るで終了します",
    "車庫新增第 4 個分頁「田園小站」：每款車都能開進這座預設車庫，白天夜晚跟著現在時間，按「陪它走走」跟著車看；開著車庫時背後的地圖會暫停，手機跑起來更順": "車庫に4つ目のタブ「田園の小駅」を追加：どの車両もこの基本の車庫に入れて、昼夜は現在の時刻に合わせて変わり、「一緒に走る」で列車について行けます。車庫を開いている間は背後の地図を止めるので、スマホでもなめらかに動きます",
    "車庫海岸行旅加上車燈：頭燈、尾燈、夜晚車窗亮起並照亮軌道與草地；修好跑久了地面紋路變糊；護照註明場景在 App 兌換": "車庫の「海辺の旅」に列車のライトを追加：前照灯・尾灯、夜は窓が灯って線路や草地を照らします。長く走ると地面の模様がぼやける問題を修正。パスポートに情景はアプリの車庫で交換できると明記",
    "網站版也能開「車聲」了：在「配樂情境」裡打開，跟車時車一動就有鐵軌聲，停站淡出、發車淡入；放空模式一直放": "ウェブ版にも「走行音」スイッチが付きました。「サウンドトラック」でオンにすると、追跡中の列車が動いている間は走行音が流れ、停車中はフェードアウト、発車するとフェードイン。鑑賞モードでは常時再生",
    "高捷列車開到終點站時不再還沒停妥就消失：會完整開進終點月台、停留約 10 秒再淡出，跟車卡會顯示「列車已抵達終點」": "高雄メトロの列車が終点に停車する前に消えなくなりました。終点のホームまで進入して約10秒停車してからフェードアウトし、追跡カードには「列車は終点に到着しました。」と表示されます",
    "使用說明補上觀看設定、立體列車、車站地標導覽、地圖風格、轉乘、跟車鎖定、營運公告、語言等新功能，首訪卡第一列也改成實際位置": "使い方ガイドに、表示設定、3D 列車、駅・ランドマーク案内、地図スタイル、乗換、追跡の固定、運行情報、言語などの新機能を追加し、初回カードの 1 行目も実際の操作位置に合わせました",
    "使用說明對上現在的畫面：字級、儲存地點、平交道、衛星等設定改指「觀看」裡的實際位置，手機與電腦版分開寫；分享、跟車小卡、查詢的說明照實際操作更正，步驟與提示字放大一號": "使い方ガイドを現在の画面に合わせました。文字サイズ、場所を保存、踏切、衛星などは「表示設定」内の実際の場所を案内し、スマートフォンとパソコンで手順を分けました。共有、追跡カード、「調べる」の説明も実際の操作どおりに直し、手順とヒントの文字を一段大きくしました",
    "颱風公告補列淡海官網15至30分鐘班距與停駛資訊不一致，提醒先確認實際開行": "台風案内に淡海の公式15〜30分間隔と運休情報の不一致を記録し、利用前の実際の運行確認を案内。",
    "薔琵颱風｜10/24 淡海官網班距與停駛資訊不一致": "台風チャンピ｜10/24 淡海の公式運転間隔・運休情報が不一致",
    "淡海官網資訊不一致／環狀、三鶯約 15 分鐘／安坑 30 分鐘": "淡海の公式情報が不一致／環状・三鶯約15分／安坑30分",
    "新北捷運官方首頁跑馬與路線欄位（淡海班距、停駛資訊不一致）": "新北MRT公式トップページのスクロール案内と路線欄（淡海の間隔・運休情報が不一致）",
    "新北捷運 10/23 三線停駛原文（僅供歷史依據，不代替今日最新班距或指定復駛時刻）": "新北MRT10/23の3路線運休発表（過去の根拠のみ。本日の最新間隔や具体的な再開時刻の代わりにはしない）",
    "桃捷普通15分鐘、依航班與人潮彈性加開直達；林鐵列表：沼平、神木24日13時起恢復，本線、祝山25日恢復。": "空港MRT普通車は15分間隔、フライト需要と利用状況に応じて直達車を柔軟に増発します。林鉄公式一覧では沼平・神木線は10月24日13:00から、本線・祝山線は10月25日に再開予定です。",
    "薔琵颱風｜10/24 桃捷普通 15 分鐘，林鐵沼平、神木 13 時起恢復": "台風情報｜10月24日 空港MRT普通車は15分間隔、阿里山の沼平・神木線は13:00から運転再開",
    "桃捷普通車依假日時刻、13時起彈性增開直達；環狀與三鶯約15分鐘、安坑約30分鐘，淡海仍停駛。": "空港MRTの普通車は休日ダイヤどおり、13:00から直達車を柔軟に増発します。環状線・三鶯線は約15分間隔、安坑は約30分間隔、淡海は運休継続です。",
    "薔琵颱風｜10/24 台鐵東部搶修，桃捷彈性直達、新北班距調整": "台風情報｜10月24日 台鉄東部は復旧作業中、空港MRTは直達車を柔軟に増発・新北MRTは運転間隔を調整",
    "北捷公告五線逐步加密至 8 分至 9 分 30 秒，三段重疊區間約 4 分 30 秒；保留台鐵東部搶修、改班與停駛例外": "台北MRTは5路線を8分～9分30秒間隔へ段階的に短縮し、3つの重複区間は約4分30秒間隔と発表。台湾鉄道東部の復旧作業・運行変更・個別の運休情報も引き続き掲載。",
    "薔琵颱風｜10/24 台鐵北迴、宜蘭線搶修，北捷逐步加密班距": "台風情報｜10/24 台湾鉄道の北廻線・宜蘭線は復旧作業中、台北MRTは段階的に間隔短縮",
    "台鐵更新北迴、宜蘭線搶修與東部班次，5216 次改停駛，432、273 次列出新時刻；請留意截短、停駛與支線待巡查資訊": "台湾鉄道の北廻線・宜蘭線の復旧作業と東部列車の情報を更新。5216次は運休に変更され、432・273次には新たな時刻が記載されています。運転区間の短縮・運休と、巡回点検待ちの支線情報をご確認ください。",
    "薔琵颱風｜10/24 台鐵北迴、宜蘭線搶修，預計 15 時恢復": "台風情報｜10/24 台湾鉄道の北廻線・宜蘭線は復旧作業中、15時再開見込み",
    "台鐵公布今日中午後分批恢復方案，補上仍停駛、截短與支線待巡查資訊；成追線 2608 次另按成功 11:39 開車，出發前請核對官方班次": "台湾鉄道の本日正午以降の段階的な再開、運休・区間短縮・点検待ちの支線を追加しました。成追線2608次は成功11:39発です。出発前に公式列車情報をご確認ください。",
    "薔琵颱風｜10/24 台鐵中午後分批恢復、新北三線維持停駛": "台風情報｜10/24 台湾鉄道は正午以降順次再開・新北MRTの3路線は運休継続",
    "傾斜視角：地平線後的站名與列車不再畫進天空、遠方線條不再擠成橫帶；起伏地形的示意線改由立體層繪製，遠近粗細一致": "傾斜ビュー：地平線の向こうの駅名や列車を空に描かなくなり、遠方の線が帯状に重なることもなくなりました。起伏のある地形では路線図の線を立体レイヤーで描くため、遠近で太さが揃います",
    "台鐵單線區段在不載客的車站會車時，等待的列車改成進站停車、等對向車過了再開，不再從前一站一路慢慢開，例如莒光 653 次在東竹 12:54 到站、停到 12:58（謝謝網友回報）": "台湾鉄路の単線区間で、旅客扱いをしない駅で対向列車と行き違う列車は、前の駅からゆっくり走り続けるのではなく、駅に入って停車し、対向列車が通過してから発車するようになりました。例えば莒光号653次は東竹に12:54に到着し、12:58まで停車します。（ご報告ありがとうございます）",
    "台鐵官網改用新網址 www.trc.com.tw，活動公告與車庫裡的台鐵官方連結都換成新網址（謝謝網友回報）": "台湾鉄路の公式サイトが新アドレス www.trc.com.tw に移行したため、イベント告知と車庫内の台湾鉄路公式リンクを新アドレスに切り替えました。（ご報告ありがとうございます）",
    "修正台北等密集市區的建築透視線條只集中在畫面中央一圈：縮小或斜看時改為平均分散到整個畫面，線條替換時淡入淡出、不再突然跳動": "台北などの密集した市街地で、建物の透視ラインが画面中央の円形の範囲だけに集まる問題を修正しました。縮小や傾けた表示でも画面全体に均等に分散し、入れ替わるときはフェードで切り替わります",
    "立體列車：高鐵嘉義站停靠的列車改停在月台中段，不再有半列車身凸出月台外": "立体列車：高鉄嘉義駅に停車する列車がホームの中ほどに停まるようになり、車体の半分がホームからはみ出さなくなりました",
    "修正電腦版跟車時，用滑鼠右鍵或 Ctrl＋拖曳轉動、傾斜視角會卡住轉不動的問題；從全台地圖點車開始跟車時最常遇到": "パソコン版の追従中に、右クリックまたは Ctrl＋ドラッグで視点を回転・傾けようとすると止まって動かなくなる問題を修正しました。全台湾の地図から列車を選んで追従を始めたときに特に起きていました",
    "立體列車的區間車改依車次推估節數：沙崙線（37、38 開頭的車次）畫 4 節，1006、3029、3005、3028 次畫 10 節，其餘維持 8 節，仍標示「推估編組」": "立体列車の区間車は列車番号で両数を推定するようにしました。沙崙線（37・38で始まる列車番号）は4両、1006・3029・3005・3028列車は10両、その他は8両のままで、引き続き「推定編成」と表示します",
    "立體列車跑不順時自動切回平面列車並提示，可在觀看設定重新開啟；視角與 3D 建築不受影響": "立体列車の動きが重いときは自動で平面列車に戻してお知らせします。表示設定から再度オンにできます。視点と 3D 建物には影響しません",
    "網站效能：省掉每幀重複計算與多餘的版面重排，立體列車與股道剖面改為放大時才載入；一般筆電開機更快、拖曳與跟車更順": "サイトの性能改善：毎フレームの重複計算と不要なレイアウト再計算を削減し、立体列車と線路断面はズームイン時にのみ読み込むように変更。一般的なノートPCでも起動が速くなり、ドラッグや追尾がより滑らかになりました。",
    "更新新北捷運本輪核讀的最新跑馬：淡海、安坑、三鶯維持停駛，環狀約 15 分鐘；未列復駛時間，保留北捷與台鐵今日方案": "新北MRTの最新スクロール案内を更新：淡海・安坑・三鶯は運休継続、環状線は約15分間隔です。再開時刻は示されておらず、本日の台北MRTと台湾鉄道の計画も掲載しています。",
    "薔琵颱風｜10/24 新北三線維持停駛、台鐵中午前分區行駛": "台風情報｜10/24 新北MRTの3路線は運休継続・台湾鉄道は正午前に区間別運転",
    "補列新北環狀線 10/24 約 15 分鐘班距；淡海、安坑、三鶯今日首班與復駛仍待確認，保留北捷各線方案及風雨調整提醒": "新北MRT環状線の10月24日の約15分間隔を追記しました。淡海・安坑・三鶯の本日の始発と再開は未確認で、台北MRTの計画と風雨による調整条件も掲載しています。",
    "更新北捷 10/24 各線正常營運方案與約 12／6 分鐘班距；速報標題不作即時復駛依據，仍視風雨調整": "台北MRTの10月24日の全路線通常運転計画と約12分・6分間隔を更新しました。速報の見出し時刻を即時再開の根拠とはせず、風雨による変更条件も掲載しています。",
    "薔琵颱風｜10/24 台鐵中午前分區行駛、北捷各線正常營運方案": "台風情報｜10/24 台湾鉄道は正午前に区間別運転・台北MRTは全路線通常運転の計画",

    "更新 10/24 颱風公告：台鐵中午前分區行駛、北捷部分首班待通知與今日班距；未確認的復駛資訊另標提醒": "10月24日の台風情報を更新：台湾鉄道の正午前の区間別運転、台北MRTの一部始発待ち、本日の運転間隔を掲載し、未確認の再開情報を明示しました。",
    "薔琵颱風｜10/24 台鐵中午前分區行駛、北捷部分首班待通知": "台風情報｜10/24 台湾鉄道は正午前に区間別運転・台北MRTの一部始発は発表待ち",

    "桃捷因強風慢速行駛；補列台鐵 10/24 中午前各路段行車方案與例外車次，並附桃捷、中捷明日班距；今晚停駛提醒及午夜到期不變": "桃園空港MRTは強風で減速運転中です。台湾鉄道の10月24日正午前の区間別計画と例外列車、桃園・台中MRTの明日の運転間隔を追記。今夜の運休案内と午前0時の期限は維持します。",
    "補上北捷 10/24 地下段約 12 分鐘、南勢角至大橋頭約 6 分鐘班距；文湖及平面、高架路段首班仍待天候與巡檢通知，保留今晚停駛提醒": "台北MRTの10月24日の計画を追記しました。地下区間は約12分間隔、南勢角～大橋頭は約6分間隔。文湖線と地上・高架区間の始発は天候と軌道点検により別途発表されます。今夜の運休案内も引き続き掲載します。",
    "高雄捷運因颱風瞬間風速達八級，目前慢速行駛，提醒預留時間並附最新官方公告，班距依現場資訊為準": "高雄MRTは瞬間風力が8級に達し、現在速度を落として運転しています。移動には余裕を持ち、最新の公式発表と現地の運転間隔案内をご確認ください。",
    "北捷 10/23 18:00 起文湖線、圓山至淡水及新北投、小碧潭停駛，地下段維持營運；附官方區段與復駛待通知提醒": "台北MRTは10月23日18:00から文湖線、圓山～淡水、新北投、小碧潭の区間を運休します。地下区間は運転を継続し、対象区間と運転再開時刻は別途発表される旨を追記しました。",
    "薔琵颱風｜北捷文湖線及部分路段 10/23 18:00 起停駛": "台風情報｜10/23 18:00から台北MRT文湖線と一部区間が運休",
    "高鐵取消 10/23 8825 次（18:25）與 8529 次（20:45）兩班全車自由座增開；全線維持正常營運，並補上高捷 23:00 班距切換公告": "台湾高鉄は10月23日の全車自由席増発列車8825次（18:25）・8529次（20:45）の増発を取りやめます。全線通常運転の発表も併記し、高雄MRTの14:30更新による23:00の運転間隔切替の出典を追加しました。",
    "高雄捷運公告 10/23 14:30 起紅橘全線每 10 分鐘一班，深夜每 20 分鐘，附上最新官網原文與先前夜間切換說明": "高雄MRT紅線・橘線は10月23日14:30から全線10分間隔、深夜は20分間隔で運転します。最新の公式サイト記事と従来の夜間切替時刻の説明を追加しました。",
    "新北捷運公告 10/23 15:00 起淡海、安坑、三鶯預防性停駛，可能依風雨提前；環狀線維持每 15 分鐘": "新北MRTは10月23日15:00から淡海・安坑・三鶯線を予防的に運休します。天候により早まる場合があります。環状線は15分間隔を維持します。",
    "薔琵颱風｜淡海、安坑、三鶯 10/23 15:00 起停駛": "台風情報｜10/23 15:00から淡海・安坑・三鶯線が運休",
    "補上高雄捷運紅橘線 10/23 晚間班距切換時間：23:00 前每 15 分鐘，23:00 後每 20 分鐘": "10月23日の高雄MRT紅線・橘線の夜間の運転間隔変更時刻を追記：23:00より前は15分間隔、23:00より後は20分間隔です。",
    "高雄輕軌 10/23 下午方案已確認，全日每 20 分鐘一班，附上最新官方公告": "10月23日の高雄ライトレールの午後の運転計画を確認。終日20分間隔で運転し、最新の公式発表へのリンクを追加しました。",
    "補上淡海、安坑 10/23 每 30 分鐘班距，淡海紅樹林至濱海沙崙重疊路段每 15 分鐘，附官方公告；高雄輕軌下午仍待另行宣布": "10月23日の淡海・安坑ライトレールの30分間隔、淡海の紅樹林～濱海沙崙共通区間の15分間隔運転と公式発表を追記。高雄ライトレールの午後の計画は別途発表待ちです。",
    "薔琵颱風｜10/23 台鐵對號停駛、另加開 2 班全車自由座": "台風情報｜10/23 台湾鉄道の定期指定席列車運休・全車自由席2本を増発",
    "補上台鐵 10/23 加開 6115、6117 次七堵至高雄全車自由座及主要時刻，保留其他停駛、班距調整與待確認提醒": "10月23日の七堵発高雄行き全車自由席の増発列車6115・6117次と主要時刻を追記。その他の運休、運転間隔の変更、未確認の計画の案内も引き続き表示します。",
    "自製列車排班更好選站：點起站、訖站就列出常用大站與各路線的站，選完起站自動跳到訖站，也能一鍵對調；打出完整站名不用再點建議": "自作列車の駅選びが簡単に：発駅・着駅をタップすると主要駅と路線ごとの全駅を表示。発駅を選ぶと着駅の一覧が自動で開き、ワンタップで入れ替えもできます。駅名を最後まで入力すれば候補をタップしなくても選択されます。",
    "隱私權政策補充 iOS 軌道邊鎖定畫面卡片會傳送的資料": "プライバシーポリシーに、iOSの線路わきロック画面カードが送信するデータの説明を追加しました。",
    "修正三鶯線重複轉乘資訊，更新站名翻譯與鄰近公車轉乘資料": "三鶯線の重複した乗換情報を修正し、駅名の翻訳と周辺のバス乗換情報を更新しました。",
    "補回太麻里兩條月台股道，減少同站列車重疊；修正部分列車誤入同一股道的交會畫面": "太麻里駅の2本のホーム線路を復元して列車の重なりを減らし、一部の列車が誤って同じ線路ですれ違う表示を修正しました。",
    "減少車站裡兩班車疊在同一條股道上的情況，潮州、板橋、南港等站重新指派停靠月台": "潮州・板橋・南港などの停車ホーム割当を見直し、駅で2列車が同じ線路上に重なる表示を減らしました。",
    "減少開站時重複下載地形與股道資料，改善初次開啟的等待時間與畫面凍結。": "起動時の地形・線路データの重複ダウンロードを減らし、初回読み込みの待ち時間や画面の停止を改善しました。",
    "修正中洲到大湖等平地路段被誤畫成隧道的情況；抬高路基的邊坡改得更窄、更接近地表顏色，避免遮住列車。": "中洲～大湖などの平地区間が誤ってトンネル表示になる問題を修正。盛土の法面を狭くして地面に近い色にし、列車が隠れにくくしました。",
    "立體地圖的隧道洞口改為貼合山坡的洞門與擋土牆，改善懸空拱圈；移除山丘表面沿著地下隧道出現的軌道線。": "立体地図のトンネル入口を斜面に沿う坑門・擁壁に変更し、浮いたアーチを改善。地下トンネルに沿って山肌に現れる線路表示も除去しました。",
    "台北、板橋等都市的立體地圖拖動更順，減少地下路網與畫面外列車重複計算地形的時間。": "台北・板橋などの立体地図をより滑らかに移動できるよう、地下路網や画面外の列車による地形の重複計算を減らしました。",
    "減少同股道列車追上、穿過前車的情況：後車依前車位置減速跟隨，顯示位置最多延後 120 秒。部分交會與待避仍受班表及股道資料限制。": "同じ線路で後続列車が前の列車に追いつき、すり抜ける表示を低減。後続列車は減速し、表示位置を最大120秒遅らせます。一部の交換・待避には時刻表や線路データによる制約が残ります。",
    "修正全網平坦地圖的橋梁與引道突起，列車行經短橋時更平順": "平坦な地図全体で橋と接続区間の不自然な盛り上がりを修正し、列車が短い橋を滑らかに通過するようになりました。",
    "立體列車編號": "3D 列車の番号",
    "列車光環": "列車の光",
    "誤點外框": "遅延の枠",
    "台鐵誤點（分）": "台鉄の遅延（分）",
    "準點": "定刻",
    "目前沒有即時誤點": "現在リアルタイムの遅延情報はありません",
    "列車周圍新增自然散開的柔光，夜晚呈暖色、白天沿用車次顏色，可在「更多」開關": "列車の周囲に自然に広がる柔らかな光を追加。夜は暖色、昼は列車の色になり、「その他」で切り替えられます。",

    "開列車": "列車を運転",
    "台南地面鐵道・歷史重播": "台南の地上鉄道・過去の運行を再生",
    "新增台南地面鐵道重播，保留舊站、地面股道與封存班表": "台南の旧駅舎と地上の線路を残し、保存した時刻表で当時の運行を再生できます。",
    "修正地下段多餘橋墩、洞口內的山體與路基閃動，橋墩改得更低調；明亮外觀預設關閉日夜光影，暗色預設開啟": "地下区間の不要な橋脚、坑口内の地形、路盤のちらつきを修正し、橋脚の見た目を控えめにしました。昼夜の光は明るい外観では初期設定でオフ、暗い外観ではオンになります。",
    "夜間車頭燈更明亮，近看時列車前方會灑下柔和的地面光": "夜間の前照灯を明るくし、近くでは列車前方の地面に柔らかな光が広がります。",
    "柴聯自強與支線柴聯車的節數改標「推估編組」，不再和真的查不到編組的車種混為一談": "気動車特急と支線の気動車の両数を「推定編成」と表示するようにし、本当に編成が分からない車種と区別しました。",
    "車站裡不再有兩班車疊在同一條股道上，潮州、板橋、南港等站重新指派停靠月台": "駅で 2 本の列車が同じ線路に重なって表示されなくなりました。潮州・板橋・南港などで停車番線を割り当て直しています。",
    "山嵐號可以在地圖上認出來並跟車，環島之星與山海／平原號改畫成機車牽引的觀光列車": "山嵐号を地図上で識別して追跡できるようになりました。環島之星 萌旅号、山海号、平原号は機関車牽引の観光列車として描画されます。",
    "全線隧道口補上立體拱圈、側壁與燈帶，雙線共用開口，修正高架銜接與彎道入口擋住列車的問題": "全線のトンネル坑口に立体的なアーチ、側壁、照明を追加し、並行する線路は開口部を共用します。高架との接続やカーブの入口で列車を遮る問題も修正しました。",
    "阿里山林鐵恢復實際股道與之字形折返，近看也能看到站內配線": "阿里山森林鉄道の実際の線路とスイッチバックを表示し、近くでは駅構内の配線も見えるようになりました。",
    "臺中捷運高鐵臺中站改為平面站，進站路段不再畫成高架橋": "台中MRTの高鉄台中駅を地上駅として表示し、駅への進入区間を高架橋で描かないようにしました。",
    "機捷依官方車種顯示普通車與直達車，跳站普通車也能顯示正確編組": "桃園空港MRTは公式の車種に合わせて普通車と直達車を表示し、一部の駅を通過する普通車も正しい編成になりました。",
    "夜晚車窗亮起柔和暖白光，窗格完整清楚，進出隧道也會逐節漸亮、漸暗": "夜間の車窓に柔らかな暖白色の明かりを追加しました。窓全体がくっきりと灯り、トンネルへの出入りに合わせて車両ごとの明るさが滑らかに変わります。",
    "夜間列車亮起車頭燈、紅色尾燈與暖色車窗，進出隧道時每節車廂的光線平順變化": "夜間の列車に前照灯、赤い尾灯、暖色の窓明かりを追加しました。トンネルへの出入りに合わせて、車両ごとの明るさが滑らかに変化します。",

    "修正龜山至林口台地的高鐵橋隧縱坡與洞口銜接，隧道不再隨山坡起伏，保留已知跨河橋梁": "亀山から林口台地の高鉄の橋梁・トンネルの勾配と坑口接続を修正。トンネルが山肌の起伏に沿わないようにし、確認できる河川橋梁は維持します。",
    "地景地圖標示 Beta，持續完善地形、建物與沿線景觀": "地景地図を Beta と表示。地形、建物、沿線風景を引き続き改善します。",

    "捷運跟車資訊卡可收成單行，保留路線、車號與結束按鈕，點卡片可再展開": "MRTの追跡カードを1行に折りたためます。路線・列車番号・終了ボタンを残し、カードをタップすると展開します。",
    "車站收集移除重複的「臺北－環島」，舊紀錄併回臺北站，保留到訪次數與收集進度": "駅コレクションの重複した「臺北－環島」を臺北駅に統合しました。過去の訪問回数と収集状況は引き継がれます。",

    "搜尋框可以打車型了：輸入 EMU3000、普悠瑪、PP、DR3100 找那一型今天的班次，正在跑的排最前面，點一下直接跟車": "検索が車両形式に対応しました。EMU3000・普悠瑪・PP・DR3100 などを入力すると本日のその形式の列車が並び、走行中の列車が先頭に来ます。タップすればそのまま追従します。",
    "跟車鏡頭改為沿用你當下的視角，在近景點列車或按隨機跟隨不會再被拉遠，立體車身看得到細節；點跟隨中的那台車改成把鏡頭鎖回它，不再取消跟隨": "追従カメラが現在の縮尺をそのまま使うようになり、拡大した状態で列車をタップしてもランダム追従を押しても引きの画面になりません。立体列車の細部も見えます。追従中の列車をタップした場合は追従を終了せず、カメラをその列車に戻します。",
    "改善立體列車跟隨與地形畫面的流暢度，保留完整編組、模型細節與沿軌行駛": "編成や模型の細部、線路に沿った連続走行を保ちながら、立体列車の追従と地形表示を滑らかにしました。",
    "改善起伏地形的傾斜視角，遠方車牌與站名會逐漸收起，附近列車與車站保持清楚；修正切換地景的顯示異常": "起伏のある地図を傾けたとき、遠方の列車番号と駅名が徐々に消え、近くの列車と駅が見やすくなりました。地景への切り替え時の表示不具合も修正しました。",
    "日夜光影": "昼夜の光",
    "光線跟隨地圖時間；傾斜地圖可看天空": "光は地図の時刻に連動します。地図を傾けると空が見えます。",
    "新增「日夜光影」：天空、建築與山坡光線跟隨地圖時間和位置變化，回放也能看晨光、夕色與夜幕；傾斜地圖可看天空，更多設定可關閉": "「昼夜の光」を追加。空の色・建物の光・山肌の陰影が地図の時刻・位置に連動し、再生中も朝焼け・夕焼け・夜空を楽しめます。地図を傾けると空が見え、「その他」でオフにできます。",
    "3D 軌道依地下、地面與高架分層，捷運交會及共站不再全部擠在地面；地下列車以半透明顯示，開關地形都保留上下關係": "3Dの線路を地下・地上・高架に分け、地下鉄の交差や共用駅での上下関係を表現しました。地下の列車は半透明で表示され、地形表示を切り替えても上下関係を保ちます。",
    "地圖風格": "地図スタイル",
    "明": "明色",
    "地景": "風景",
    "地景版本": "風景のバージョン",
    "新版": "新しい版",
    "舊版": "従来版",
    "新地景暫時載入不了，先用原本的地景": "新しい地景を今は読み込めないため、元の地景を表示しています。",
    "地景加入 25 組歷史建築模型，依建物位置與朝向呈現站房、倉庫和廠房，並以遠近細節切換維持流暢": "「風景」に歴史的建築25組を追加。駅舎・倉庫・工場を位置と向きに合わせて配置し、距離に応じて細部を切り替えて滑らかに表示します。",
    "地景加入公開土地覆蓋資料，補足台灣與離島的山林、草地和農田；樹群依林地範圍呈現，並保留道路與建物空間": "公開土地被覆データで台湾と離島の森林・草地・農地を補完。樹木は森林の範囲に配置し、道路と建物の空間を確保します。",
    "新增「地景」地圖風格：河流、林地、公園與街廓換上自然色，近看可見立體樹冠與建築，搭配列車沿線探索台灣": "「風景」地図を追加。川・森林・公園・街並みを自然な色で表示し、近づくと立体の樹木や建物が現れます。列車とともに台湾の沿線を楽しめます。",
    "終點站的車站看板現在會列出一小時以後才到站的班次——去接人的人看得到時間；其他車站維持只列一小時內的到站車。": "終着駅の発車標では、1時間より先に到着する列車も表示するようになりました（出迎えの方が時刻を確認できます）。他の駅は従来どおり1時間以内の到着のみです。",
    "跟車鏡頭保留目前的近景，點列車或隨機跟隨不再拉遠；再次點到正在跟隨的列車會回到車旁，不會結束跟隨": "追従時は現在の拡大率を維持し、列車の選択やランダム追従で引きの画面になりません。追従中の列車をもう一度タップすると、追従を終了せずに列車へ戻ります。",
    "修正列車在車站與彎道附近整列飄到軌道旁的問題，車廂沿指派股道逐節轉彎，不再因鄰車靠近而橫移": "駅やカーブ付近で列車全体が線路脇へずれる問題を修正しました。各車両は割り当てられた線路に沿って順に曲がり、他の列車が近づいても横移動しません。",
    "改善立體地圖拖曳與旋轉的流暢度，保留完整列車與建築細節；切換地形後，建築輪廓也會回到正確高度": "列車の全編成と建物の細部を保ちながら、3D地図のドラッグと回転を改善しました。地形を切り替えた後も、建物の輪郭が正しい高さに戻ります。",
    "山線三義隧道段的軌道改用實際路線重畫，列車經過時不再偏離軌道": "山線・三義トンネル区間の線路を実際の経路で描き直し、列車がその区間で線路から外れて見えることがなくなりました。",
    "台鐵誤點加大時，列車改成慢速前進，不再停在原地等誤點追上": "台鉄の遅れが大きくなったとき、列車はその場で止まらずゆっくり前進し、次の駅の到着時刻に追従します。",
    "放空的跟車視角改成貼著車身的立體視角，看得到列車在軌道上跑，速度也放回實際車速；放空時的配樂改播完整曲庫": "鑑賞モードの追跡ビューが車両のすぐそばに寄った立体視点になり、実際の速度で線路を走る列車を見られます。鑑賞中の音楽も全曲から流れます。",
    "修正車站看板更新時，已捲到公車資訊的位置被往回拉的問題": "駅の案内板が更新されても、バス情報までスクロールした位置を保つように修正しました。",
    "近景列車依推估股道分流，少量交疊會暫時靠旁避讓；捷運到站時保留立體車身。阿里山林鐵暫不套股道，停站的車不再畫到軌道外；阿里山、祝山、神木一帶補畫站內與之字形折返股道": "近景の列車を推定した線路に振り分け、残る重なりは一時的な表示上の退避で対応します。地下鉄の停車中も3D車体を保ちます。阿里山森林鉄道は当面この推定を使わず、駅に停車中の列車が線路の外に描かれることがなくなりました。線路の描画も阿里山・祝山の駅構内と神木周辺のスイッチバック側線まで広がります。",
    "推估股道": "推定線路",
    "衛星地圖上的地標與車站改用模型原色，建築透視可依需要切換": "衛星地図のランドマークと駅舎をモデル本来の配色で表示します。建物の透視は必要に応じて切り替えられます。",
    "跟車卡收起後保持單行，編組說明留在展開資訊中；暗色改用精簡玻璃卡，結束按鈕更容易點擊": "追従カードを折りたたむと一列に収まり、編成の説明は展開時に表示します。ダークモードはコンパクトなガラス調カードになり、終了ボタンも押しやすくなりました。",
    "加入 22 款精修立體車站與地標，放大可看細節、縮小自動簡化，並保留建築透視": "22 種類の精密な立体駅舎とランドマークを追加しました。拡大時は詳細に、縮小時は軽量に表示し、建物の透視も利用できます。",
    "修正起伏地圖中軌道被丘陵切斷、列車鑽入地底的問題，山區行駛保持連續可見": "起伏地図で線路が丘に途切れたり、列車が地中に沈んだりする問題を修正し、山間部でも連続して見えるようになりました。",
    "修正列車透過建築物顯示時，被道路蓋住的問題，穿越路口時車身保持連續可見": "透明な建物越しの列車が道路に隠れる問題を修正し、交差点を通過する車体が途切れず見えるようになりました。",
    "月台資料未提供時，列車資訊、查詢摘要與車站看板都不顯示月台欄位，也不留下提示文字": "番線情報が未提供の場合、列車情報・検索結果・駅の発車案内では欄と代替テキストを表示しません。",
    "台鐵列車資訊與車站看板支援官方月台號碼；沒有資料、尚未確定、過期或回放時自動收起，不留空欄": "台鉄の列車情報と駅の発車案内が公式の番線情報に対応。未提供・未定・期限切れ・再生中は空欄を残さず非表示にします。",
    "開啟": "オン",
    "跟車新增「車頭朝上」開關，預設關閉；想讓車頭方向朝向畫面上方時可自行開啟，指北仍隨時有效": "追従時に進行方向を上にする設定を追加しました。初期設定はオフです。必要に応じてオンにでき、北向きに戻す操作もいつでも使えます。",
    "跟車時預設不自動旋轉地圖；可在「更多」開啟「跟車時車頭朝上」。近景可手動側看完整編組，指北隨時回正。": "追従中は初期設定では地図を自動回転しません。「その他」で進行方向を上にする設定をオンにできます。近景では全編成を側面から眺められ、方位ボタンでいつでも北向きに戻せます。",
    "跟車時車頭朝上": "列車の進行方向を上にする",
    "立體列車": "3D 列車",
    "列車編組": "列車編成",
    "完整編組": "全編成",
    "三節示意": "3 両イメージ",
    "3 節示意": "3 両イメージ",
    "地形": "地形",
    "平坦": "平坦",
    "起伏試驗": "起伏（試験）",
    "列車大小": "列車の大きさ",
    "Q 版": "デフォルメ",
    "容易辨認": "見やすく",
    "原始比例": "元の縮尺",
    "顯示列車": "列車表示",
    "全部近景": "近景の全列車",
    "只看選取": "選択した列車",
    "建築透視": "建物の透視",
    "透明": "透過",
    "一般": "通常",
    "透視顯示": "透視表示",
    "透視": "透視",
    "實體": "実体",
    "賞車視角": "列車鑑賞の視点",
    "側拍": "側面",
    "環繞": "周回",
    "地表起伏示意": "地表の起伏イメージ",
    "立體顯示載入失敗，請重試": "3D 表示を読み込めませんでした。再度お試しください。",
    "這台裝置跑新地景比較吃力，已切回原本的地景": "この端末では新しい地景の表示が重いため、元の地景に戻しました。",
    "{n} 節 · 標準編組": "{n} 両 · 標準編成",
    "{n} 節 · 推估編組": "{n} 両 · 推定編成",
    "{n} 分節 · 標準編組": "{n} 車体 · 標準編成",
    "3 節示意 · 當班編組待確認": "3 両イメージ · 当該便の編成は未確認",
    "放大地圖即可看見立體列車。完整編組依車型或路線標準；缺少當班資料時顯示三節示意。起伏為地表顯示，非實測軌道高程。透視顯示同時管建築與地下列車，切到實體就看得到地下列車原本的顏色。": "地図を拡大すると 3D 列車が表示されます。全編成は車種・路線の標準に基づき、不明な便は 3 両イメージで表示します。起伏は地表の表現であり、実測の線路標高ではありません。透視表示は建物と地下の列車の両方に効きます。「実体」に切り替えると、地下の列車も本来の色で表示されます。",
    "近景自動顯示沿軌行駛的立體列車，可切換完整編組、地形起伏與建築透視；保留亮色琺瑯、暗色霓虹，以及車站看板與指北操作": "近景では線路に沿って走る 3D 列車を表示。全編成、地形の起伏、建物の透視を切り替えられます。明色のホーロー風・暗色のネオン、駅の発車案内、北向きに戻す操作も引き継ぎます。",
    '轉乘站的官方來車資料換班時，偶爾會短暫缺一個方向；現在看板會先補上該方向的班表': '公式の到着情報が次の列車へ切り替わる際、乗換駅で一方向だけ一時的に欠けることがあります。その方向は時刻表で補うようにしました。',
    'Android 1.5.0 完整加入繁中、English、日本語：App 介面、三種桌面小工具，以及列車跟隨、捷運等車與台鐵等站的鎖定畫面／Now Bar 會同步切換語言；沿用既有正式版更新時，原本的小工具、設定和資料都會保留': 'Android 1.5.0は繁体字中国語・英語・日本語に対応しました。App本体、3種類のホーム画面ウィジェット、列車追跡、メトロ待ち、台湾鉄路の駅待ちを表示するロック画面／Now Barが同じ言語に切り替わります。既存の正式版から更新しても、ウィジェット、設定、データは保持されます。',
    'Android 正式版進到 1.5.0，完整加入繁中、English、日本語。除了 App 內介面，捷運看板、台鐵／高鐵發車看板、鐵路＋捷運雙看板三種桌面小工具，以及列車跟隨、捷運等車和台鐵等站的鎖定畫面／Now Bar 都會使用 App 選定的語言；切換後立即重畫，不必刪除小工具或重開追蹤。使用原簽署版本覆蓋更新，既有設定、小工具與本機資料會保留': 'Android正式版を1.5.0へ更新し、繁体字中国語・英語・日本語に全面対応しました。メトロ案内、台湾鉄路／高鉄発車案内、鉄道＋メトロ案内の3種類のウィジェットと、列車追跡、メトロ待ち、台湾鉄路の駅待ちを表示するロック画面／Now BarもAppで選んだ言語を使います。言語変更後はすぐに再表示され、ウィジェットの削除や追跡の再開は不要です。同じ署名の更新としてインストールするため、設定、ウィジェット、端末内データは保持されます。',
    '修好 iPhone App 的語言按鈕：上一個測試版漏帶英、日文字典，按了仍全顯示繁中；現在 App 會完整帶入三語資源。英文與日文文案也完成第二輪複核，統一日文的「鑑賞模式」、車次與乘車按鈕用語，並修順英文災害監看句子': 'iPhone Appの言語ボタンを修正しました。前のテスト版では英語・日本語の辞書が同梱されず、切り替えても繁体字中国語のままでした。今後は3言語のデータをすべてAppに収録します。英語・日本語の文言も再校正し、日本語の「鑑賞モード」、列車番号、乗車ボタンを統一して、英語の災害監視文も整えました。',
    'iPhone 的動態島展開畫面增加圓角安全留白：捷運等車、台鐵等站與列車跟隨的內容都往內收，文字與「結束」按鈕不再被邊緣切掉；繁中、English、日本語一起套用；文字大小設定的目前值與詳細選項也會完整切換語言': 'iPhoneのDynamic Island展開表示に角丸の安全余白を追加しました。メトロ待ち、台湾鉄路の駅待ち、列車追跡の内容を内側へ寄せ、文字や「終了」ボタンが端で欠けないようにしました。繁体字中国語・英語・日本語すべてに適用されます。文字サイズ設定の現在値と詳細項目もすべて選択中の言語へ切り替わります。',
    '資料狀態': 'データ状態',
    '即時資料': 'リアルタイム情報',
    '捷運看板': 'メトロ案内',
    '發車看板（台鐵／高鐵）': '発車案内（台湾鉄路／台湾高速鉄道）',
    '鐵路＋捷運看板': '鉄道＋メトロ案内',
    '發車看板（鎖定畫面）': '発車案内（ロック画面）',
    // 小工具尺寸（iOS 說明卡）；'大' 與字級設定共用鍵
    '小': '小',
    '中': '中',
    '矩形': '長方形',
    '重播中': 'リプレイ中',
    '時段': '時間帯',
    '目前車數': '現在の列車数',
    '目前沒有即時或重播狀態': 'リアルタイム／リプレイ状態はありません',
    '標準': '標準',
    '顯示與字級': '表示と文字サイズ',
    '大': '大',
    '特大': '特大',
    '「大」只放大字級與列高，功能位置不變。「特大」會把誤點、方向這類次要欄位收進列的「更多」。': '「大」は文字と行の高さだけを拡大し、機能の位置は変えません。「特大」では遅延や方向などの補助項目を各行の「その他」へまとめます。',
    '跟隨系統字級': 'システム文字サイズに合わせる',
    '系統字級調到輔助使用級別時自動切到特大，調回來就跟著回來': 'システムがアクセシビリティ文字サイズになると自動で特大にし、元へ戻すと追従して戻ります',
    '（跟隨系統）': '（システムに追従）',
    '預覽': 'プレビュー',
    '還有 4 分': 'あと4分',
    '花蓮 → 樹林 · 終點 19:25 抵達': '花蓮 → 樹林・終点19:25着',
    '階數＝': '倍率＝',
    '標準 1.0': '標準 1.0',
    '大 1.25': '大 1.25',
    '特大 1.5': '特大 1.5',
    '，同一顆倍率同時吃字級、列高與觸控目標，所以不會出現「字大了但按鈕沒變大」。': '。同じ倍率を文字・行の高さ・タップ範囲へ適用するため、文字だけが大きくなってボタンが変わらないことはありません。',
    '非即時': '非リアルタイム',
    '回到現在': '現在に戻る',
    '可轉乘': '乗換', '轉 {routes}': '乗換：{routes}', '列車進站': '列車が到着',
    '成追線': '成追線', '東部幹線': '東部幹線', '集集線': '集集線',
    '六家線': '六家線', '內灣線': '内湾線', '平溪線': '平渓線',
    '深澳線': '深澳線', '沙崙線': '沙崙線', '南迴線': '南廻線',
    '蘇澳線': '蘇澳線', '西部幹線（山線）': '西部幹線（山線）', '海線': '海線',
    '尚未發車': '未発車', '回到列車': '列車へ戻る', '解除跟隨鎖定': '追跡ロックを解除',
    '加入最愛車站': '駅をお気に入りに追加', '移除最愛車站': '駅をお気に入りから削除',
    '已加入最愛車站': '駅をお気に入りに追加しました', '已移除最愛車站': '駅をお気に入りから削除しました',
    '站台預告與地圖列車共用同一份即時身分與時間軸': '駅の到着案内と地図の列車は同じリアルタイム識別情報と時系列を使用します',
    '可點選已連結的班次跟隨動畫': '対応済みの列車をタップして追跡できます', '可點選的班次可跟隨動畫': 'タップできる列車はアニメーションで追跡できます',
    '目前班次未連結動畫': '現在、到着案内はアニメーションに対応していません', '未連結動畫': 'アニメーション未対応',
    '官方到站時間；目前無法唯一對應動畫班次': '公式到着時刻です。現在はアニメーションの列車を一意に特定できません',
    '北捷班次直接顯示官方即時倒數': '台北メトロは公式リアルタイム到着秒数を表示します',
    '（其他系統部分路線為班距推算）': '（他事業者の一部路線は運転間隔から推定）',
    '中和新蘆線': '中和新蘆線',
    '新北捷運': '新北メトロ', '桃園捷運': '桃園メトロ',
    '台北捷運、桃園機捷、新北捷運（環狀・淡海・安坑・三鶯）、台中捷運與高雄捷運（含輕軌）同框運行，營運時段依官方即時資訊校正（台北捷運九線的列車位置與車站倒數都是官方逐班即時；三鶯線與台中捷運為班距推算）— 可在上方勾選要同時顯示的系統。': '台北・桃園・新北・台中・高雄のメトロとライトレールを同時表示し、運行時間帯は公式のリアルタイム情報で補正します。台北メトロ全9路線は列車位置も駅のカウントダウンも公式の列車ごとのリアルタイム情報です。三鶯線・台中メトロは運転間隔から推定します。上部で同時に表示する交通機関を選べます。',
    '台鐵、高鐵與阿里山林鐵皆依真實時刻表運行（台鐵回到現在時刻自動套用即時誤點；林鐵依官方公告時刻表，無即時資訊）— 點列車跟隨、點車站看班次，或按地圖角落「探」看今日亮點。': '台湾鉄路・高速鉄道・阿里山森林鉄道は公式時刻表で運行します。現在時刻では台湾鉄路の遅延を反映し、阿里山森林鉄道にはリアルタイム情報がありません。列車をタップして追跡、駅をタップして到着案内を表示するか、地図の隅の「選」で今日の見どころを表示できます。',
    '台北捷運、新北捷運（環狀線・淡海・安坑・三鶯）與桃園機捷同框運行，營運時段依官方即時資訊校正（台北捷運九線的列車位置與車站倒數都是官方逐班即時；三鶯線為班距推算）— 可在上方勾選要同時顯示的系統，拖曳、縮放地圖看看。': '台北・新北・桃園のメトロを同時表示し、運行時間帯は公式のリアルタイム情報で補正します。台北メトロ全9路線は列車位置も駅のカウントダウンも公式の列車ごとのリアルタイム情報です。三鶯線は運転間隔から推定します。上部で表示する交通機関を選び、地図をドラッグ・ズームできます。',
    '台中捷運與高雄捷運同框，高捷與輕軌營運時段依官方到站看板校正（台中捷運為班距推算）— 可在上方勾選要同時顯示的系統。': '台中メトロと高雄メトロを同時表示します。高雄メトロとライトレールは公式到着案内で補正し、台中メトロは運転間隔から推定します。上部で同時に表示する交通機関を選べます。',
    '各線列車在城市裡穿梭，列車位置與車站倒數都是官方逐班即時（含文湖線、環狀線）— 拖曳、縮放看看。': '各線の列車が街を行き交います。列車位置も駅のカウントダウンも、文湖線・環状線を含め公式の列車ごとのリアルタイム情報です。地図をドラッグ・ズームしてみてください。',
    '三鶯線串起土城、三峽與鶯歌（2026-06-30 通車，9/1 起正式營運，每日 06:00–24:00 行駛，此時段外看不到車；軌島的資料來源沒有逐班時刻，班次依官方班距推算）— 拖曳、縮放看看。': '三鶯線は土城・三峡・鶯歌を結びます。2026年6月30日に開業し、9月1日から正式営業、毎日06:00〜24:00に運行します。軌島のデータソースには列車ごとの時刻表がないため、公式運転間隔から推定します。',
    '跟隨鎖定中：地圖固定列車置中——點擊或直接拖曳地圖解鎖，可自由瀏覽': '追跡ロック中：列車を中央に固定します。タップまたはドラッグで解除し、自由に閲覧できます。',
    '自由瀏覽中：點擊回到列車，恢復置中跟隨': '自由閲覧中：タップすると列車へ戻り、中央追跡を再開します。',
    '列車已離開官方即時名冊': '列車は公式リアルタイム名簿から離れました。',
    '車廂擁擠度（北捷官方）': '車両混雑度（台北メトロ公式）',
    '車廂擁擠度（桃捷官方）': '車両混雑度（桃園メトロ公式）',
    '跟隨 {train} 次・近 30 天最糟單日全程誤點 {worst} 分、平均 {average} 分、{days} 天有紀錄': '{train}列車を追跡・過去30日：全区間最大遅延{worst}分、平均{average}分、{days}日分',
    '最糟 {worst} 分・平均 {average} 分・{days} 天': '最大{worst}分・平均{average}分・{days}日',
    '最糟{worst}分・平均{average}分・{days}天': '最大{worst}分・平均{average}分・{days}日',
    '更新紀錄': '更新情報',
    '最後更新：{date}': '最終更新：{date}',
    '最近更新': '最近の更新',
    '完整更新歷史（依主題分類）': 'これまでの更新（テーマ別）',
    '資料來源與授權': 'データ出典とライセンス',
    '北捷': '台北メトロ', '新北捷': '新北メトロ', 'Ko-fi（信用卡 / PayPal）': 'Ko-fi（クレジットカード／PayPal）',
    '台鐵官方 OpenData（ods.railway.gov.tw）——每日時刻表、車站基本資料、車種代碼表，依「政府資料開放授權條款」使用': '台湾鉄路公式 OpenData（ods.railway.gov.tw）の毎日時刻表・駅基本情報・列車種別コードを、政府資料開放授権条款に基づき利用しています。',
    '交通部運輸資料流通服務平臺（TDX）——高鐵、北捷／機捷／新北捷（淡海・安坑・三鶯）／中捷／高捷（含輕軌）的路線幾何、站序、逐班時刻表與班距資料，依 TDX《資料授權利用條款》使用': '交通部運輸資料流通服務平臺（TDX）の路線形状、駅順、列車別時刻表、運転間隔データを台湾高速鉄道および台北・桃園・新北・台中・高雄のメトロ／LRTに、TDX の《資料授權利用條款》に基づき利用しています。',
    '台鐵即時誤點與車站地址介接交通部 TDX 平臺（TrainLiveBoard／Station，每分鐘更新）': '台湾鉄路のリアルタイム遅延と駅住所は交通部 TDX の TrainLiveBoard／Station API から毎分更新しています。',
    '臺北捷運各線與環狀線的秒級到站倒數取自臺北大眾捷運股份有限公司「臺北捷運 API」（會員申請制），依「政府資料開放授權條款」使用': '台北メトロ各線と環状線の秒単位到着情報は台北大衆捷運公司の会員制 API を利用し、政府資料開放授権条款に従っています。',
    '淡海輕軌・安坑輕軌的即時列車動態引用自新北大眾捷運股份有限公司官網「列車動態」公開頁面，著作權屬該公司所有': '淡海LRT・安坑LRTの列車位置は新北大衆捷運公司の公開ページを参照し、著作権は同社に帰属します。',
    "台鐵軌道及阿里山林鐵的 TDX 缺口補線取自 © OpenStreetMap 貢獻者（ODbL），經 Overpass／OSM API；3D 地圖的鐵路、捷運與輕軌軌道幾何（含站場股道、橋梁與隧道）也取自 © OpenStreetMap 貢獻者（ODbL），經 Overpass，橋隧位置另以內政部國土測繪中心「臺灣通用電子地圖」的鐵路、高鐵、捷運圖層校正（政府資料開放授權條款第1版）": "台湾鉄路と阿里山林業鉄路の不足する線形は © OpenStreetMap contributors（ODbL）を Overpass／OSM API 経由で補っています。3D 地図の鉄道・メトロ・ライトレールの線形（駅構内の線路、橋梁、トンネルを含む）も © OpenStreetMap contributors（ODbL）を Overpass 経由で利用し、橋梁とトンネルの位置は内政部国土測絵センター「臺灣通用電子地圖」の鉄道・高速鉄道・メトロのレイヤーで補正しています（政府資料開放授権条款第1版）。",
    "地形取自內政部 20 公尺網格數值地形模型（經 Mapterhorn，政府資料開放授權條款第1版）；衛星影像取自 Copernicus Sentinel-2（Contains modified Copernicus Sentinel data 2025–2026）；建物輪廓、道路與水域取自 Overture Maps Foundation（© OpenStreetMap 貢獻者，ODbL；部分建物輪廓取自東亞建物資料集 Shi 等 2023，CC BY 4.0）；臺北市部分建物的樓層數取自臺北市建築管理工程處「臺北市建築執照套繪圖」（政府資料開放授權條款第1版）；臺中市多數建物的輪廓、樓層與構造取自臺中市政府數位發展局「臺中市建物GIS圖資（114年版本）」（政府資料開放授權條款第1版）；建物高度（估計樓層）：GHS-BUILT-H R2023A，歐盟執委會聯合研究中心（JRC）；Pesaresi, M.; Politis, P. (2023)，doi:10.2905/85005901-3A49-48DD-9D19-6261354F56FE。註明來源即可重用；地表覆蓋 © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium": "地形は内政部の 20 m 数値地形モデル（Mapterhorn 経由、政府資料開放授権条款第1版）、衛星画像は Copernicus Sentinel-2（Contains modified Copernicus Sentinel data 2025–2026）、建物の輪郭・道路・水域は Overture Maps Foundation（© OpenStreetMap contributors、ODbL。一部の建物の輪郭は東アジア建物データセット Shi ほか 2023、CC BY 4.0）、台北市の一部の建物の階数は台北市建築管理工程処「臺北市建築執照套繪圖」（政府資料開放授権条款第1版）、台中市の大半の建物の輪郭・階数・構造は台中市政府数位発展局「臺中市建物GIS圖資（114年版本）」（政府資料開放授権条款第1版）、建物の高さ（推定階数）は GHS-BUILT-H R2023A（欧州委員会共同研究センター JRC、Pesaresi, M.; Politis, P. (2023)、doi:10.2905/85005901-3A49-48DD-9D19-6261354F56FE、出典を明記すれば再利用可）、土地被覆は © ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium を利用しています。",
    "月台人潮": "ホームの人の多さ",
    "月台視角裡的人多人少，北捷各站參考臺北市資料大平臺「臺北捷運每日分時各站OD流量統計資料」（臺北大眾捷運股份有限公司，2026 年 11 月，政府資料開放授權條款第1版）；其他車站為推估": "ホーム視点の人の多さは、台北メトロの各駅は台北市オープンデータプラットフォームの「臺北捷運每日分時各站OD流量統計資料」（臺北大眾捷運股份有限公司、2026年11月、政府資料開放授權條款第1版）を参考にしています。ほかの駅は推定です",
    "林相": "林相",
    "阿里山林鐵祝山線一帶的針葉林與闊葉林分布取自內政部國土測繪中心「國土利用現況調查」（2022 年，政府資料開放授權條款第1版）；混生比例與每棵樹的樣子為示意": "阿里山林業鉄道・祝山線周辺の針葉樹林と広葉樹林の分布は、内政部国土測絵センターの「国土利用現況調査」（2022年、政府資料開放授権条款第1版）によります。混生の割合と一本ごとの樹形はイメージです",
    "機場捷運的車廂擁擠度引用自桃園大眾捷運股份有限公司官網「列車動態資訊」公開頁面，著作權屬該公司所有": "桃園空港MRTの車両混雑度は桃園大衆捷運公司の公開ページ「列車動態資訊」を参照し、著作権は同社に帰属します。",
    "跟車天氣與地景模式的雷達回波、測站與雨量站觀測取自交通部中央氣象署開放資料（資料來源：中央氣象署），依「政府資料開放授權條款－第1版」使用": "追跡中の天気と風景モードのレーダーエコー、気象観測所・雨量観測所の観測値は交通部中央気象署のオープンデータ（出典：中央気象署）を政府資料開放授権条款第1版に基づき利用しています。",
    "車站看板的台語站名拼音與發音取自教育部《臺灣台語常用詞辭典》（sutian.moe.edu.tw）附錄的火車線與捷運線站名，著作權屬教育部，依「創用 CC 姓名標示-禁止改作 3.0 臺灣」授權條款使用；錄音原樣播放、未經改作。高鐵與三鶯線沿用同名車站的讀音": "駅の案内板に出る台湾語（台語）の駅名ローマ字と発音は、教育部『臺灣台語常用詞辭典』（sutian.moe.edu.tw）付録の鉄道・メトロ駅名にもとづきます。著作権は教育部にあり、「クリエイティブ・コモンズ 表示-改変禁止 3.0 台湾」ライセンスで利用しています。録音は改変せずそのまま再生します。高鉄と三鶯線は同名駅の読みを使っています",
    "台語站名發音": "台湾語の駅名の発音",
    "播放台語站名：{tl}": "台湾語の駅名を再生：{tl}",
    "台語": "台湾語",
    "桃捷": "桃園メトロ",
    'OpenFreeMap（© OpenFreeMap © OpenMapTiles © OpenStreetMap 貢獻者，街道圖）、Esri World Imagery（衛星影像）與內政部「直轄市、縣市界線」（離線海陸輪廓，政府資料開放授權條款第1版）': 'OpenFreeMap（© OpenFreeMap、© OpenMapTiles、© OpenStreetMap contributors・街路地図）、Esri World Imagery（衛星画像）、内政部の県市境界データ（オフライン海陸輪郭）を利用しています。',
    'OpenFreeMap（© OpenFreeMap © OpenMapTiles © OpenStreetMap，街道圖）、Stadia Maps（© Stadia Maps © OpenMapTiles © OpenStreetMap，街道圖退路）、Esri World Imagery（衛星影像）與內政部「直轄市、縣市界線」（離線海陸輪廓，政府資料開放授權條款第1版）': 'OpenFreeMap（© OpenFreeMap、© OpenMapTiles、© OpenStreetMap・街路地図）、Stadia Maps（© Stadia Maps、© OpenMapTiles、© OpenStreetMap・街路地図のフォールバック）、Esri World Imagery（衛星画像）、内政部「直轄市・県市界」（オフライン海陸輪郭、政府資料開放授権条款第1版）を利用しています。',
    '第三方軟體授權': 'サードパーティソフトウェアのライセンス',
    '狀態': '稼働状況', '資料源連線狀態頁': 'データ接続状況',
    '本站為個人愛好者專案，與台灣鐵路公司及各捷運公司皆無關。台鐵套用官方即時誤點；北捷與環狀線營運時段依北捷官方秒級到站倒數逐班校正位置（環狀線由新北捷運營運，其到站倒數同源於北捷到站看板）；高捷、桃園機捷與高雄輕軌依官方到站看板即時校正；新北捷運淡海輕軌與安坑輕軌依官方列車動態即時校正；其餘捷運／輕軌依當日官方時刻表推演（軌島的資料來源沒有部分路線的逐班時刻，這些路線為班距推算）。實際到離站時刻請以各營運機構官方資訊為準。': '軌島は個人運営の趣味プロジェクトで、各鉄道事業者とは関係ありません。対応路線では公式の遅延・到着案内・列車位置を反映し、それ以外は公式時刻表または運転間隔から推定します。実際の発着は各事業者の公式情報をご確認ください。',
    '原始碼公開，歡迎貢獻': 'ソース公開・コントリビューション歓迎',
    '覺得有幫助？請支持開發者': '軌島を気に入ったら開発を応援してください',
    '感謝你的支持！': 'ご支援ありがとうございます！', '或銀行轉帳': '銀行振込', '複製': 'コピー',
    '本專案為免費工具、原始碼公開可查，您的支持幫助我們維護伺服器與持續改善內容': '軌島は無料で利用でき、ソースも閲覧できます。ご支援はサーバー維持と改善に役立てられます。',
    '隱私與服務條款': 'プライバシーと利用規約', '隱私': 'プライバシー', '條款': '規約', '帳號與資料刪除': 'アカウントとデータの削除',
    '關於': '軌島について', '本站為個人愛好者專案，與台灣鐵路公司及各捷運公司皆無關。': '個人運営の趣味プロジェクトで、台湾の鉄道・メトロ各社とは関係ありません。',

    '車站特色': '駅の見どころ', '站等': '駅等級', '特等站': '特等駅', '一等站': '一等駅',
    '台鐵{tier}　鐵路運輸的重要節點': '台湾鉄路の{tier}・鉄道輸送の主要拠点',
    '平溪線放天燈的中心，鄰近十分瀑布，鐵軌從老街店家門前穿過': '平渓線の天燈文化の中心。十分瀑布に近く、線路が老街の店先を通ります。',
    '平溪老街與天燈的故鄉，山城小站': '平渓老街と天燈で知られる山あいの駅です。',
    '平溪線終點，日式木造站房（歷史建築）與老街': '平渓線の終点。歴史建築の木造駅舎と老街があります。',
    '昔日產煤重鎮，如今以「貓村」聞名，保有煤礦遺跡': 'かつての炭鉱の町。現在は「猫村」と炭鉱遺構で知られます。',
    '無公路可達，只能搭火車或徒步抵達的秘境小站': '道路が通じず、列車か徒歩でしか訪れられない秘境駅です。',
    '集集線代表站，綠色隧道與檜木老站房': '集集線を代表する駅。緑のトンネルとヒノキ造りの旧駅舎が見どころです。',
    '集集線終點，昔日木業小鎮，有「最後的火車站」之稱': '集集線の終点で、かつての林業集落。「最後の駅」とも呼ばれます。',
    '集集線起點，與縱貫線在此交會': '集集線の起点で、西部幹線と接続します。',
    '內灣線終點，內灣老街與吊橋': '内湾線の終点。内湾老街と吊り橋があります。',
    '因存廢故事而得名的「愛情車站」': '保存活動の物語から「愛情駅」と呼ばれる駅です。',
    '緊鄰海岸，有「最靠近海的車站」之稱': '海岸のすぐそばにあり、「海に最も近い駅」と呼ばれます。',
    '國立海洋科技博物館的門戶車站': '国立海洋科技博物館の玄関駅です。',
    '福隆海水浴場與福隆便當的所在': '福隆海水浴場と名物の福隆弁当で知られます。',
    '往九份、金瓜石的門戶，平溪／深澳線轉乘站': '九份・金瓜石への玄関口で、平渓線と深澳線の乗換駅です。',
    '「追分成功」吉祥車票的一端，日式木造站房': '縁起切符「追分成功」の一方で、日本統治期の木造駅舎が残ります。',
    '「追分成功」吉祥車票的另一端': '縁起切符「追分成功」のもう一方です。',
    '海線僅存的日式木造車站之一': '海線に残る日本統治期の木造駅の一つです。',
    '海線日式木造老站': '海線に残る歴史ある木造駅です。',
    '海線最靠海的木造車站': '海線で海に最も近い木造駅です。',
    '縱貫線南段的日式木造車站': '西部幹線南部に残る日本統治期の木造駅です。',
    '子母隧道與觀海月台，攝影人的秘境': '親子トンネルと海を望むホームで知られる撮影スポットです。',
    '「永保安康」吉祥車票的一端，日式木造站房': '縁起切符「永保安康」の一方で、木造駅舎が残ります。',
    '南部平原上的木造老站': '南部平原にたたずむ歴史ある木造駅です。',
    '伯朗大道與池上便當的故鄉': '伯朗大道と池上弁当のふるさとです。',
    '花東縱谷的稻香小鎮': '花東縦谷の田園に囲まれた町です。',
    '全台運量最大車站，台鐵、高鐵、捷運三鐵共構': '台湾最大の利用者数を持ち、台湾鉄路・高速鉄道・メトロが集まる駅です。',
    '現存最古老的站房之一（1913 年，國定古蹟）': '1913年完成の、現存する最古級の駅舎。国定古跡です。',
    '扇形車庫「火車頭旅館」的所在': '扇形庫「機関車のホテル」で知られます。',
    '阿里山森林鐵路的起點': '阿里山林業鉄路の起点です。',
    '東部鐵路的門戶大站': '台湾東部鉄道の主要玄関駅です。',
    '南迴與台東線交會的東南門戶': '南廻線と台東線が交わる南東部の玄関駅です。',
    '縱貫線最北端的端點站': '西部幹線最北端の終着駅です。',
    '西部幹線南端，南迴鐵路的起點': '西部幹線の南端で、南廻線の起点です。',

    '初乘紀念': '初乗り記念', '完成第一趟完乘': '最初の完乗を達成',
    '月台常客': 'ホームの常連', '完乘 5 趟': '5回完乗',
    '鐵道魂': '鉄道魂', '完乘 15 趟': '15回完乗',
    '百里行者': '100 kmの旅人', '累積完乘 100 km': '完乗距離100 km',
    '半島縱走': '島縦走', '累積完乘 500 km': '完乗距離500 km',
    '千里鐵道': '1000 km鉄道', '累積完乘 1,000 km': '完乗距離1,000 km',
    '五千公里俱樂部': '5000 kmクラブ', '累積完乘 5,000 km': '完乗距離5,000 km',
    '一氣呵成': '一気に完走', '單趟完乘 300 km 以上': '1回で300 km以上完乗',
    '站站是風景': 'すべての駅が風景', '完乘一班停靠 50 站以上的慢車': '50駅以上に停車する列車を完乗',
    '早鳥': '早起き', '完乘一班清晨 6 點前發車的列車': '午前6時前発の列車を完乗',
    '夜行者': '夜の旅人', '完乘一班晚上 10 點後發車的列車': '午後10時以降発の列車を完乗',
    '山海平原': '山・海・平原', '跟著山海號或平原號連續跟滿半圈（臺北→折返點枋寮）': '山海号または平原号を台北から折返しの枋寮まで連続追跡',
    '一日三乘': '一日三乗', '同一天完乘 3 趟': '同じ日に3回完乗',
    '傾斜雙雄': '振り子式の双雄', '收集太魯閣號與普悠瑪號兩枚傾斜式車種章': '太魯閣号と普悠瑪号の車種スタンプを収集',
    '明星集郵冊': 'スター列車アルバム', '收集所有明星列車章': 'スター列車スタンプをすべて収集',
    '車種全圖鑑': '車種図鑑完成', '收集全部車種章': '全車種スタンプを収集',
    '支線制霸': '支線制覇', '六條支線全數完乘': '6支線をすべて完乗',
    '車站巡禮': '駅めぐり', '車站收集達 25 座': '25駅収集',
    '百站達成': '100駅達成', '車站收集達 100 座': '100駅収集',
    '通勤的證明': '通勤の証', '同一段路來回搭滿 100 次': '同一区間を100回乗車',
    '老通勤族': 'ベテラン通勤者', '同一段路來回搭滿 500 次': '同一区間を500回乗車',
    '明星列車': 'スター列車', '車種圖鑑': '車種図鑑', '支線行腳': '支線の旅',
    '還沒搭過——點我去搭一班': '未収集—乗ってみよう', '已收藏': '収集済み', '點我重播': '再生',
    '成就徽章': '実績バッジ', '巡': '巡', '巡軌島民': '巡軌島民', '謝謝你一趟一趟搭車回報，讓地圖上的車更準': '乗車のたびに記録を送り、地図の列車をより正確にしてくださり、ありがとうございます。', '謝謝你回報問題，把軌島修得更好': '不具合を知らせ、軌島をより良くしてくださり、ありがとうございます。', '創': '創', '創始島民': '創始島民', '謝謝你在最早的時候就決定支持軌島': '初期から軌島を支えていただき、ありがとうございます。',
    '車站收集': '駅コレクション', '到訪 {n}': '訪問 {n}', '路段 {n}': '区間 {n}', '最常搭 {segment} {n} 次': '最多乗車：{segment}・{n}回',
    '收起 ▴': '折りたたむ ▴', '還有 {n} 座 ▾': 'あと{n}駅 ▾', '跟完': '追跡完了', '搭過': '乗車済み', '到訪': '訪問済み', '{n} 次': '{n}回', '最近 {date}': '最近 {date}',
    '路線完乘': '路線完乗', '全線走完 {n}': '全線完乗 {n}', '收集地圖——全路網轉灰，只有你搭過的區間亮起': '収集マップ—乗車した区間だけを色付きで表示',
    '{n} 條線・{km} km': '{n}路線・{km} km', '還沒有搭乘記錄——用跟車面板的「我上車了」開始收集': '乗車記録はまだありません。追跡パネルの「乗車する」から収集を始めましょう。',
    '圖鑑': '図鑑', '無固定車次': '定期運行なし', '點看介紹': '紹介を見る', '看 {name} 介紹': '{name}の紹介を見る',
    '觀光列車・無固定班次，開行日期與車次以台鐵公告為準': '定期運行のない観光列車です。運転日と列車番号は台湾鉄路の発表をご確認ください。',
    '每天跑的車次不同，以台鐵公布的班表為準': '日によって走る列車が異なります。台湾鉄路が公表したダイヤに従います。',
    '寶可夢30周年主題列車': 'ポケモン30周年テーマ列車',
    '今日最長征': '本日の最長距離', '開最久': '最長運転時間', '停最多站': '最多停車駅', '平均最快': '平均速度トップ',
    '{h} 小時 {m} 分': '{h}時間{m}分', '{n} 站': '{n}駅', '約 {n} km/h': '約{n} km/h', '今日 {n} 班': '本日{n}本',
    '行駛中': '運行中', '重播': 'リプレイ', '{time} 發': '{time}発', '跟隨 {train} 次': '{train}列車を追跡', '{train}次': '{train}列車',
    '從 {n} 班車裡挑出來的 · 點列車跟隨、點活動飛到那一站': '{n}本から選んだ見どころ・列車をタップして追跡、イベントをタップして駅へ移動',
    '特別列車出沒中': '運行中の特別列車', '今日之最': '本日のトップ', '支線小火車': '支線列車', '準點排行': '定時運行ランキング',
    // 對應 en 那邊同名的兩個鍵(說明見那裡);同樣【在 ja 這一邊只能各出現一次】。
    '鐵道活動': '鉄道イベント', '{n} 場': '{n}件',
    '近 30 天最準點的 10 班車，依單日最糟全程誤點排序（同分再比平均誤點、有紀錄天數、車次號）；至少 20 天有紀錄才列入計算，資料來源台鐵': '過去30日で最も定時性の高い10列車。1日の全区間最大遅延で順位付けし、同点時は平均遅延・記録日数・列車番号を比較します。台湾鉄路の記録が20日以上ある列車が対象です。',
    '觀光列車圖鑑（無固定車次）': '観光列車図鑑（定期運行なし）'
  });

  Object.assign(messages.en, {
    '第一次來？三步上手': 'New here? Start in three steps', '試一次': 'Try it', '試試': 'Try', '{n} 項': '{n} items',
    '上面「全／台／高／捷」四顆選你想看的：': 'Choose a view with the four buttons above: ', '＝全台一次看、': ' = all railways, ', '＝台鐵與林鐵、': ' = TRA and forest railways, ', '＝高鐵、': ' = high-speed rail, ', '＝各家捷運與輕軌': ' = metro and light rail',
    '點畫面上任一': 'Tap any ', '車號牌': 'train label', '，鏡頭就跟著那班車跑': ' to follow that train.', '點任一': 'Tap any ', '車站': 'station', '，看接下來有哪些車要進站、還有幾分鐘': ' to see upcoming trains and arrival times.',
    '看車': 'Watch trains', '搜尋車站、車次、列車名': 'Search stations, train numbers and train names',
    '一個框三種用法：站名、車次號碼、觀光列車名稱都查得到。': 'One search box handles station names, train numbers and tourist-train names.',
    '手機按底部「查詢」再點輸入框、桌面點右上的搜尋框': 'On a phone tap Lookup at the bottom, then tap the search box; on desktop use the box at top right.',
    '輸入「台北」找車站、輸入「431」找那班車、輸入「鳴日」找列車介紹、輸入「101」找地標、輸入「文湖」找路線': 'Enter “Taipei” for a station, “431” for a train, “Future” for a tourist-train story, “101” for a landmark, or “Wenhu” for a route.',
    '從下拉選一項——選車次會直接開始跟車': 'Choose a result. Selecting a train starts following it immediately.',
    '同名站或共構站（例如板橋的台鐵與捷運）會先讓你選是哪一個。': 'For stations that share a name or complex, such as Banqiao, choose the operator you mean.',
    '查詢：離你最近的站與下一班': 'Lookup: your nearest station and next departure',
    '手機底部的「查詢」是查資訊的家：最上面是搜尋框，接著是「去哪裡」的地點與縣市，點一下就飛過去；再來是離你最近的站各方向下一班幾分，最下面是提醒、路線、今日動態、附近車站與小工具的入口。': 'Lookup at the bottom of the phone is where you check things: a search box on top, then Where to with places and areas you can fly to in one tap, then how many minutes until the next train in each direction from your nearest station, and at the bottom, links to reminders, routes, today’s TRA activity, nearby stations and the widget.',
    '按底部「查詢」打開半高面板，地圖上的車照樣在動': 'Tap Lookup at the bottom to open the half-height panel—trains on the map keep moving.',
    '在車站附近打開 App 會自動出現；關掉一次，同一站就不再自動開': 'It appears automatically when you open the app near a station; close it once and it won’t auto-open there again.',
    '點站名整塊進看板看更多班次；點輸入框才會叫出鍵盤': 'Tap the whole station block to open its board for more services; only tapping the input box brings up the keyboard.',
    '沒有定位時改顯示最愛的第一站或上次看過的站；桌面版沒有這個面板，搜尋框在右上角。': 'Without location, it shows your first favorite station or the last one you viewed instead; the desktop version has no such panel—the search box is at the top right.',
    '這就是查詢面板——上面搜尋、中間下一班、下面入口': 'This is the Lookup panel—search on top, next departures in the middle, links below',
    '桌面版沒有查詢面板，搜尋框在右上角': 'The desktop version has no Lookup panel; the search box is at the top right.',
    '查': 'Look',
    '點列車＝跟著它跑': 'Tap a train to follow it',
    '車號牌是可以點的。點了鏡頭就跟著那班車，左下角出現它的下一站與誤點。': 'Train labels are interactive. Tap one to follow it and see its next stop and delay.',
    '點任一車號牌': 'Tap any train label', '看下一站、誤點、全程速度曲線': 'Check the next stop, delay and full-route speed curve', '想停就按卡片的 ×，或點地圖空白處': 'Press × on the card or tap empty map space to stop',
    '跟到終點會蓋一枚完乘章（收在「護照」）。加速播放沒問題，但中途跳時間就不算。': 'Following from origin to terminus earns a Journey Passport stamp. Speed-up is allowed; jumping through time is not.',
    '點車站＝接下來的班次看板': 'Tap a station for upcoming trains', '看板由近到遠列出接下來要進站的車，還有幾分鐘到。': 'The board lists approaching trains in arrival order with their countdowns.',
    '點地圖上任一車站': 'Tap any station on the map', '看板列出接下來的班次與倒數': 'Read upcoming services and countdowns', '點其中一班可以直接跟車；標題右邊的收藏鈕把這站加進最愛': 'Tap a service to follow it, or use the star beside the title to save the station.',
    '台鐵套用官方即時誤點；北捷依官方秒級到站倒數逐班校正，高捷、機捷、高雄輕軌依官方到站看板校正。官方資料中斷或你的裝置時鐘明顯不準時，上方的「LIVE」會轉成灰色「推估」，表示畫面是依稍早的資料投射。台鐵當日官方公告停駛的班次不會出現在地圖上，但看板仍會列出並標成「停駛」。': 'TRA uses official live delays. Supported metro systems are corrected from official arrival boards. If live data stops or your device clock is inaccurate, LIVE turns into a grey Estimate badge. Officially cancelled TRA trains disappear from the map but remain marked as cancelled on station boards.',
    '隨機跟隨': 'Follow a random train', '不知道要看哪班，交給它挑一班。': 'Not sure what to watch? Let Rail Island choose.', '按地圖上的「隨機跟隨」': 'Press Follow random train on the map', '不喜歡再按一次換一班': 'Press again to choose another', '小卡的 × 結束': 'Use × on the card to stop',
    '時間軸：暫停、快轉、回看': 'Timeline: pause, speed up and rewind', '畫面跑的是「今天的時刻表」，時間可以停、可以快、可以往回看。': 'The animation follows today’s timetable. You can pause, accelerate or move back in time.',
    '最左邊那顆是暫停／播放': 'The leftmost control pauses and resumes', '拖倍速滑桿，1× 到 60×': 'Drag the speed slider from 1× to 60×', '手機拖時刻尺、桌面按 ← → 各移動 10 分鐘': 'Drag the time ruler on phone or use ← → on desktop to move 10 minutes', '想回到真實時間按「現在」': 'Press Now to return to real time',
    '快捷鍵：': 'Keyboard: ', '空白鍵': 'Space', '暫停　': ' pause · ', '倍速　': ' speed · ', ' ±10 分　': ' ±10 min · ', '全畫面': ' fullscreen',
    '背景音樂': 'Background music',
    '今日亮點': 'Today’s highlights', '今天有哪些特別列車（觀光列車、加班車）與今日之最。': 'Discover tourist trains, special services and today’s railway records.', '底部「亮點」或工具列的「探」': 'Open Highlights at the bottom or 探 on the toolbar', '點任一列車看介紹卡': 'Tap a train to open its story card', '有班次的可以直接跟車': 'Services running today can be followed directly',
    '今日台鐵動態與誤點履歷': 'Today’s TRA services and delay history', '今天全台鐵每班車誤點多少、每一站怎麼延誤，一次看完。': 'Review today’s delays across all TRA trains and every stop.', '「更多」→ 今日台鐵動態': 'More → Today’s TRA services', '點任一班次看逐站歷程': 'Tap a train for its stop-by-stop history', '跟台鐵車時，卡片上的「誤點履歷 ›」可看這班車近 30 天的準點統計；回溯 90 天的逐日紀錄與週幾圖需要軌島通行證': 'While following a TRA train, Delay history shows its free 30-day summary. Daily records and weekday charts covering 90 days require a Rail Island Pass.', '誤點資料每分鐘更新，來源是交通部 TDX。': 'Delay data comes from the Ministry of Transportation TDX and refreshes every minute.',
    '我的': 'My Rail Island', '定位與附近車站': 'Location and nearby stations', '開 App 就落在你附近；「附近車站」告訴你最近的車站與下一班車還有幾分鐘。': 'The app starts near you. Nearby stations shows the closest stations and next arrivals.', '首次會問一次定位權限': 'The app asks for location permission the first time', '按地圖上的「附近車站」': 'Tap Nearby stations on the map', '點清單裡的站直接開看板': 'Tap a listed station to open its board', '你的位置只在這台裝置上用來顯示，不會上傳、也不會在背景取用。不給權限也能用，改用下面的「儲存地點」。': 'Your position is used only on this device, is never uploaded and is not read in the background. You can decline and use Saved places instead.',
    '把家、公司、拍車點存下來，看有哪些火車會經過那裡。': 'Save home, work or a photography spot and see which trains pass nearby.', '「更多」→ 打開「儲存地點」': 'More → turn on Saved places', '點地圖上任一位置': 'Tap any point on the map', '取個名字存起來': 'Name and save it', '之後點那個釘，看接下來經過的列車與倒數': 'Tap its pin later for upcoming trains and countdowns', '也可以從 Google Maps 的「已儲存」清單匯入（需軌島通行證）；檔案只在這台裝置解析，不會上傳。': 'You can also import Google Maps Saved lists with a Rail Island Pass. Files are processed only on this device and are never uploaded.',
    '常看的車次與車站收起來，下次直接從「最愛」進去。': 'Save frequently watched trains and stations for quick access.', '跟車卡或看板標題的收藏鈕點一下收藏': 'Tap the star on a follow card or station board', '從底部「最愛」看全部': 'Open Favorites at the bottom to see everything', '再點一次取消收藏': 'Tap the star again to remove it',
    '旅程護照與完乘章': 'Journey Passport and completion stamps', '跟完一整趟就蓋一枚章，收集起來變成你的旅程紀錄。': 'Follow an entire journey to earn a stamp and build your travel record.', '從發車跟到終點': 'Follow from departure to terminus', '章會出現在「護照」': 'The stamp appears in Passport', '灰色的章可以點——它隨機挑一班該類列車，從發車前 20 秒開始重播給你跟': 'Tap a grey stamp to replay and follow a random train of that type from 20 seconds before departure', '加速播放沒問題，中途跳時間就不算。': 'Speed-up is allowed; jumping through time does not count.',
    '車站收集章': 'Station stamps', '去過的車站會變成一枚章，收在護照裡；同一座站去越多次，章上的數字越大。': 'Visited stations become Passport stamps; repeat visits increase the number on each stamp.', '章有三種：跟完（在 App 裡跟完動畫）、搭過（搭車經過）、到訪（人真的踏上月台）': 'Three levels: followed in the app, travelled through, and physically visited', '跟完一趟車，起訖站自動成章': 'Completing a journey stamps its origin and destination', '人在車站時，從「附近車站」按該站的蓋章鈕，就升級成到訪章': 'At the station, use its stamp button under Nearby stations to upgrade it to Visited', '蓋章只在你按下去的當下讀一次位置，不會在背景一直追蹤你。每站每天算一次。': 'Stamping reads your location once when pressed and never tracks in the background. Each station counts once per day.',
    '搭乘模式：我上車了': 'Ride mode: I’m on board', '真的在車上時按一下，沿路每過一站就自動幫你蓋一枚章。': 'While aboard, start ride mode to stamp every station you pass.', '先跟著你要搭的那班車': 'First follow the train you are riding', '按卡片上的「我上車了」，並選好在哪一站下車': 'Tap “I’m on board” on the card and choose where you will get off', '之後不用管它——車每過一站就蓋一枚，到站自動結束': 'Leave it running; each station is stamped and the ride ends at your destination', '只在上車、下車兩個點用到你的位置，中間由列車自己的時刻推算，所以進隧道、關螢幕都不影響。上車時就要選下車站，否則忘了按下車會一路蓋到終點。': 'Location is used only when boarding and alighting. The train timetable handles the journey, so tunnels and a locked screen are fine. Choose the destination when boarding or collection continues to the terminus.',
    '一張只屬於你的地圖：全台路網轉灰，只有你搭過的區間亮起來。': 'Your personal map greys out the network and highlights only segments you have travelled.', '打開「護照」': 'Open Passport', '在「路線完乘」那一列按「收集地圖」': 'Press Collection map beside Route completion', '看哪裡還是灰的，就是還沒去過的地方': 'Grey segments are places you have not travelled yet', '按上方的「離開」回到即時地圖': 'Press Leave at the top to return to the live map', '搭快車被跳過的小站也算走過——你確實通過了那段軌道。每條路線的完乘率分開算。': 'Express trains still count the track through skipped stations. Completion is calculated separately for each route.',
    '到站提醒': 'Arrival reminders', '跟著車的時候可以排提醒，快到站前手機會響。': 'Schedule a notification while following a train and your phone alerts you before arrival.', '先跟一班車': 'Follow a train', '卡片上的「提醒」選要提醒的站': 'Use Reminder on the card to choose a station', '「更多」→「已排提醒」可以查看與取消': 'More → Scheduled reminders to review or cancel', '提醒依時刻表與即時誤點推算，實際到站請以現場為準。': 'Reminders use the timetable and live delay estimate. Follow station information for the actual arrival.',
    '平交道': 'Level crossings', '全台 347 處台鐵平交道，看接下來哪班車會通過。': 'See upcoming trains at 347 TRA level crossings across Taiwan.', '「更多」→ 打開「平交道記號」': 'More → turn on Level-crossing markers', '把地圖拉近就看得到記號': 'Zoom in to see the markers', '點任一平交道，看接下來通過的列車與倒數': 'Tap a crossing for upcoming trains and countdowns', '遮斷機通常提前 30–60 秒動作，請以現場號誌為準。': 'Barriers usually activate 30–60 seconds early. Always obey the signals on site.',
    '軌島通行證與跨裝置同步': 'Rail Island Pass and cloud sync', '通行證是加值內容。列車位置、誤點資訊與系統覆蓋現在免費提供，不受通行證影響。': 'Optional Pass features. Train positions, delays and system coverage remain free and are not affected by the Pass.', '桌面按工具列的「通行證」、手機從「更多」→「軌島通行證」，看裡面有哪些內容': 'On desktop press Pass; on phone open More → Rail Island Pass', '通行證在軌島 App 內購買，網站不收費': 'The Pass is purchased in the Rail Island app; the website does not charge', '在網站用同一個軌島帳號登入，App 訂的資格就會生效（面板裡的「已經在 App 訂閱了？登入以同步」）': 'Sign in on the website with the same Rail Island account to use the app subscription here', '通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、收藏與完乘紀錄跨裝置雲端同步、行程分享、跟車配樂（音樂跟著你在看的那班車與當下時間換情境；免費的背景音樂不受影響）、匯入 Google Maps 已儲存清單、App 非跟車時的衛星高解析圖磚，以及 iOS 17.6 以上可用的跟車鎖定畫面與動態島即時動態。': 'Pass features include 90 days of daily TRA delay history, cloud sync for favorites and journeys, trip sharing, the train soundtrack (the music follows the train you are watching and the time of day; the free background music is unaffected), Google Maps list import, high-resolution satellite tiles when not following, and Lock Screen or Dynamic Island status on iOS 17.6+.',
    '模式與外觀': 'Modes and appearance', '放空模式': 'Ambient mode', '全畫面自動導演，不用操作，掛著看就好。': 'A fullscreen automatic director for watching without interaction.', '按「放空模式」': 'Press Ambient mode', '用「視角」切換：跟車＝跟著一班車跑；群車＝鏡頭停在當下最忙的路段看列車交錯': 'Change View: Follow tracks one train; Traffic watches trains cross at a busy section', '動一下畫面就回到手動': 'Interact with the screen to return to manual control', '久沒動會進「劇場模式」把介面淡掉，動一下就回來。': 'After inactivity Theater mode fades the interface; interact to bring it back.',
    '掛著看車時的背景音樂，可以換首。': 'Background music for watching trains, with track skipping.', '「更多」→ 背景音樂': 'More → Background music', '「換首」跳下一首': 'Press Next for another track', 'App 版收起或鎖定螢幕也繼續播；跟車時鎖定畫面讓位給列車動態，其餘時候可在鎖定畫面暫停／換首': 'In the app, music continues in the background. While following, train status uses the Lock Screen; otherwise music controls remain available.',
    '「配樂情境」裡有「車聲」開關：跟車時車一動就有鐵軌聲，停站淡出；放空模式一直放': 'The Soundtrack menu has a Rail sound switch: track noise while the followed train moves, fading out at stops; always on in ambient mode',
    '跟台鐵列車時可以先指定在哪一站接公車；抵達前 15 分、5 分與實際到站才查一次動態，並把列車抵達、站外步行和公車到站合成保守的轉乘裕度。時光機與加速重播不查即時資料。': 'While following a TRA train, choose the station where you will connect to a bus. Live data is checked only 15 minutes before arrival, 5 minutes before arrival and at the station, then combined with outdoor walking time into a conservative transfer buffer. Time travel and fast replay never query live buses.',
    '公車轉乘入口擴到軌島地圖上的全部 541 座客運鐵路、捷運與輕軌站；高鐵、林鐵跟車也能先指定下車站接公車。仍只在使用者打開或接近轉乘站時查即時，不會全臺背景輪詢。': 'Bus transfers now cover all 541 passenger rail, metro and light-rail stations on the map. HSR and Forest Railway followers can also choose where to connect to a bus. Live data is queried only when you open a station or approach a selected transfer—never through island-wide background polling.',
    '軌道轉公車現在能接成一段不會消失的旅程：選定公車後再選下車站；列車抵達後保留等車資訊，按「我上車了」會切到公車行程並顯示剩餘站數，重開 App 也能接著看。': 'Rail-to-bus transfers now continue as one persistent journey: choose the bus and your stop, keep the waiting details after the train arrives, then tap “I’m on board” to see the remaining stops. The journey also resumes after reopening the app.',
    '整段列車轉公車旅程可用短效連結分享；手機位置預設不分享，只有另行勾選並停留前景才更新，停止分享即刪除。': 'Share the whole rail-to-bus journey with a short-lived link. Phone location is off by default, updates only after opt-in while the app or page is in the foreground, and is deleted when sharing stops.',
    'App 版配樂情境多了「車聲」開關：跟車時車一動就有鐵軌聲，停站淡出；放空模式一直放。': 'The app Soundtrack menu gains a Rail sound switch: track noise while the followed train moves, fading out at stops; always on in ambient mode.',
    '衛星影像': 'Satellite imagery', '把底圖換成衛星照片，看得到實際的軌道與站場。': 'Switch to satellite imagery to see the real tracks and station grounds.', '「更多」→ 衛星影像': 'More → Satellite imagery', '拉太近時衛星影像可能還沒有那麼清晰的圖資。': 'Very close zoom levels may not have equally detailed imagery.',
    '外觀：亮／暗／自動': 'Appearance: light / dark / automatic', '自動＝跟著系統的深色模式走。': 'Automatic follows your system appearance.',
    '讓看板、列車卡與跟隨面板透出後方地圖，面板底下的路線、車站都看得到。': 'Make boards and train panels translucent so routes and stations remain visible beneath them.', '「更多」→ 打開「面板半透明」': 'More → turn on Translucent panels', '再按一次就恢復原本的實色紙面': 'Turn it off to restore solid panels', '預設關閉；這項設定只會記在目前這台裝置。': 'Off by default and saved only on this device.',
    '軌道與路線': 'Tracks and routes', '軌道要不要畫、要看哪些車種與路線，都在這裡。': 'Choose track visibility and which train types or routes appear.', '「更多」→ 軌道與路線': 'More → Tracks and routes', '軌道顯示：自動／淡化／隱藏': 'Track display: automatic, faded or hidden', '用票根勾選要看的車種與路線': 'Use the ticket controls to choose train types and routes',
    '看得更清楚': 'Clearer viewing', '極簡沉浸只留地圖與列車；省電模式降到約 30fps，手機掛著看更省電；還可以開列車方向箭頭、特殊站介紹。': 'Minimal view keeps only the map and trains; power saving lowers rendering to about 30 fps. Direction arrows and station stories are also available.', '以上全在「更多」裡逐項開關': 'Each option can be switched under More', '手機長時間掛著看，建議打開省電模式。': 'Enable power saving when leaving the map open on a phone.',
    '把現在的畫面（地點＋時間）或正在跟的車分享給別人，對方打開就是同一個畫面。': 'Share the current place and time or the train you are following so someone else opens the same view.', '按「分享」': 'Press Share', '選分享畫面或分享正在跟的車': 'Choose the current view or followed train', '複製連結傳出去': 'Copy and send the link', '分享行程只給班次與到站時間，不會分享你的位置。': 'Trip sharing includes the train and arrival time, never your position.',
    '把介面收掉，只留地圖。': 'Hide the interface and leave only the map.', '按地圖右上的四角鈕': 'Press the four-corner button at top right', '桌面也可以按 F': 'On desktop you can also press F', '再按一次或 Esc 退出': 'Press again or Esc to exit',
    '搜尋框已填「台北」，從下拉挑一項': 'The search box now contains Taipei—choose a result', '正在跟一班車——小卡的 × 可以結束': 'Now following a train—use × on the card to stop', '這個檢視附近沒有車站，換個系統頁籤再試': 'No station is near this view. Try another system tab.', '已暫停——按站台帶最左邊那顆就繼續': 'Paused—press the leftmost timeline control to resume', '落釘模式已開——點地圖任一處，看有哪些火車經過那裡': 'Pin mode is on—tap the map to see trains passing that location', '平交道記號已開——拉近地圖後點任一處，看接下來通過的車': 'Level-crossing markers are on—zoom in and tap one for upcoming trains', '已進放空模式——動一下畫面就回到手動': 'Ambient mode is on—interact to return to manual control', '已切成衛星影像——從「更多」再按一次可切回地圖': 'Satellite imagery is on—switch it off under More to return to the map', '這是你的收集地圖——按上方「離開」回到即時地圖': 'This is your collection map—press Leave above to return to the live map',
    '還是卡住？': 'Still stuck?', '用頁尾的「回報問題或建議」告訴我，': 'Use “Report an issue or suggestion” in the footer, or ', '開一則 issue': 'open a GitHub issue', '也可以。': '.',
    '畫面上的列車位置是依': 'Train positions are ', '當日時刻表推演': 'simulated from today’s timetable', '並套用': ' and corrected with ', '即時誤點': 'live delays', '校正，不是列車的實際 GPS 位置；實際到離站時刻請以各營運機構官方資訊為準。': '. They are not GPS positions. Follow each operator’s official information for actual arrivals and departures.',
    "選你想看的（桌面點上面「全／台／高／捷」四顆，手機點頂端右邊那顆圓鈕）：": "Choose what to show (desktop: the four buttons above; phone: the round button at the top right): ",
    "一個框查很多種：站名、車次號碼、觀光列車名稱、地標、縣市、路線，連公車站牌都查得到。": "One search box finds station names, train numbers, tourist-train names, landmarks, areas, routes and even bus stops.",
    "查詢：常看的站與下一班": "Lookup: your usual station and next departure",
    "手機底部的「查詢」是查資訊的家：最上面是搜尋框，接著是「去哪裡」的地點與縣市，點一下就飛過去；再來是你最愛的第一站（或上次看過的站）各方向下一班幾分，最下面是「路線」與「今日台鐵動態」的入口。": "Lookup at the bottom of the phone is where you check things: a search box on top, then Where to with places and areas you can fly to in one tap, then how many minutes until the next train in each direction from your first favorite station (or the last one you viewed), and at the bottom, links to Routes and TRA today.",
    "還沒有收藏、也沒看過任何站時，這裡會請你先搜尋一站；桌面版沒有這個面板，搜尋框在右上角。": "If you have no favorites and have not viewed any station yet, it asks you to search for one first; the desktop version has no such panel—the search box is at the top right.",
    "手機點地圖空白處、桌面按小卡的 ×，小卡就收成一顆膠囊——跟車不會斷，點膠囊就展開回來": "On a phone, tap empty map space; on desktop, press × on the card. The card collapses into a pill—following continues; tap the pill to expand it again.",
    "真的要結束：收成膠囊後按「結束」": "To stop following, press Stop on the collapsed pill.",
    "桌面按地圖下方的「隨機跟隨」；手機按地圖右上那顆紅色交叉箭頭鈕": "On desktop, press Follow a random train below the map; on a phone, tap the red crossed-arrows button at the top right of the map",
    "先按小卡的 × 收成膠囊，再按「結束」停止跟車（只按 × 車還在跟）": "Press × to collapse the card into a pill, then press Stop to end following (× alone keeps following)",
    "拖倍速滑桿，1× 到 60×（手機先點底部的時間膠囊展開）": "Drag the speed slider from 1× to 60× (on a phone, tap the time pill at the bottom to expand it first)",
    " ±10 分（台鐵／高鐵畫面）　": " ±10 min (TRA/HSR views) · ",
    "手機按底部的「亮點」，桌面按下方工具列的「亮點」": "On a phone, open Highlights at the bottom; on desktop, press Highlights on the toolbar",
    "手機按底部「查詢」→「今日台鐵動態」；桌面按下方工具列的「今日」": "On a phone, open Lookup → TRA today; on desktop, press Today on the toolbar",
    "打開「最愛」按「＋ 新增地點」，畫面上方會出現「點地圖選位置」（桌面也可以按工具列的「釘」）": "Open Favorites and press + Add place; “Tap the map to pick a spot” appears at the top (on desktop you can also press Pin on the toolbar)",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「標示」→ 打開「平交道記號」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Labels, then turn on Level-crossing markers",
    "桌面按下方的「放空模式」；手機按地圖右上的「觀看」→「視角」→「放空模式」": "On desktop, press Ambient mode at the bottom; on a phone, tap View at the top right of the map → Camera → Ambient mode",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「畫面」→ 打開「背景音樂」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Display, then turn on Background music",
    "「換首」跳下一首：桌面把游標停在下方的 ♪ 上，手機先點底部的時間膠囊展開": "Press Next for another track: on desktop, hover over ♪ at the bottom; on a phone, tap the time pill at the bottom to expand it first",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「地圖」→「地圖風格」選「衛星」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Map → Map style → Satellite",
    "地圖可以轉向與傾斜，拉近時也能開啟立體建築。": "The map supports rotation and tilt, plus 3D buildings when you zoom in.",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「地圖」→ 打開「3D 建築」；縮放到街區附近就看得到": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Map, then turn on 3D buildings; zoom to neighborhood level to see them",
    "跟車時預設不自動旋轉地圖；可在觀看設定的「視角」開啟「跟車時車頭朝上」。近景可手動側看完整編組，指北隨時回正。": "Following does not rotate the map by default. Turn on Head-up train following under Camera in View settings if you prefer. At close range, rotate to see the full formation from the side; north reset remains available.",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「畫面」→「字級」，開啟「顯示與字級」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Display → Text size to open Display and text size",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「畫面」→ 打開「面板半透明」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Display, then turn on Translucent panels",
    "手機按底部「查詢」→「路線」；桌面點右上的搜尋框，按下拉裡的「路線 ›」；也可以直接搜尋路線名，例如「文湖」": "On a phone, open Lookup at the bottom → Routes; on desktop, click the search box at the top right and choose Routes › in the drop-down. You can also search for a route name, for example “Wenhu”",
    "都在觀看設定裡：極簡沉浸在「視角」、省電模式在「畫面」、列車方向箭頭在「列車」、特殊站介紹在「標示」；要快速移到某個縣市，用查詢首頁「去哪裡」的縣市那排（桌面改用頂端的縣市選單）": "All in View settings: Minimal view under Camera, Power saving under Display, Train direction arrows under Train, and Featured-station notes under Labels. To jump to an area, use the area row under Where to on the Lookup home (on desktop, use the county menu at the top)",
    "跟車小卡上的「行程分享」（需要軌島通行證）只給班次與到站時間，不會分享你的位置。": "Journey sharing on the follow card (requires the Rail Island Pass) includes only the train and arrival time, never your position.",
    "正在跟一班車——小卡的 × 是收起，收成膠囊後按「結束」才會停止": "Now following a train—× on the card only collapses it; press Stop on the pill to end",
    "已切成衛星影像——觀看設定「地圖」分頁的「地圖風格」選明或暗就能切回": "Satellite imagery is on—choose Light or Dark under Map style on the Map tab of View settings to switch back",
    "桌面按下方工具列的「分享」，手機按「更多」→「分享畫面」": "On desktop, press Share on the toolbar; on a phone, open More → Share view",
    "正在跟車時分享的是那班車，沒跟車時分享目前的地點與時間": "While following a train you share that train; otherwise you share the current place and time",
    "從系統分享面板傳出去；不支援的瀏覽器會直接複製連結": "Send it from the system share sheet; browsers without one copy the link automatically",
    "桌面按地圖右上的四角鈕，或按 F": "On desktop, press the four-corner button at the top right of the map, or press F",
    "手機一打開就是全畫面版面，沒有這顆鈕；想再收掉介面，用觀看設定「視角」裡的「極簡沉浸」。": "On a phone the site always opens full screen, so there is no such button; to hide more of the interface, use Minimal view under Camera in View settings.",
  });

  Object.assign(messages.ja, {
    '第一次來？三步上手': '初めての方へ・3ステップ', '試一次': '試す', '試試': '試す', '{n} 項': '{n}項目',
    '上面「全／台／高／捷」四顆選你想看的：': '上の4ボタンで表示を選びます：', '＝全台一次看、': '＝台湾全体、', '＝台鐵與林鐵、': '＝台湾鉄路と林業鉄路、', '＝高鐵、': '＝台湾高速鉄道、', '＝各家捷運與輕軌': '＝メトロとLRT',
    '點畫面上任一': '画面上の', '車號牌': '列車番号', '，鏡頭就跟著那班車跑': 'をタップすると追跡します。', '點任一': '任意の', '車站': '駅', '，看接下來有哪些車要進站、還有幾分鐘': 'をタップすると次の列車と到着までの時間を確認できます。',
    '看車': '列車を見る', '搜尋車站、車次、列車名': '駅・列車番号・列車名を検索', '一個框三種用法：站名、車次號碼、觀光列車名稱都查得到。': '一つの検索欄で駅名、列車番号、観光列車名を検索できます。', '手機按底部「查詢」再點輸入框、桌面點右上的搜尋框': 'スマートフォンは下部の「調べる」をタップしてから検索欄をタップ、デスクトップは右上の検索欄を使います。', '輸入「台北」找車站、輸入「431」找那班車、輸入「鳴日」找列車介紹、輸入「101」找地標、輸入「文湖」找路線': '「台北」で駅、「431」で列車、「鳴日」で観光列車の紹介、「101」でランドマーク、「文湖」で路線を検索できます。', '從下拉選一項——選車次會直接開始跟車': '候補を選びます。列車を選ぶとすぐ追跡を開始します。', '同名站或共構站（例如板橋的台鐵與捷運）會先讓你選是哪一個。': '同名駅や同一施設の駅では、板橋のように事業者を選択します。',
    '查詢：離你最近的站與下一班': '調べる：最寄り駅と次の列車', '手機底部的「查詢」是查資訊的家：最上面是搜尋框，接著是「去哪裡」的地點與縣市，點一下就飛過去；再來是離你最近的站各方向下一班幾分，最下面是提醒、路線、今日動態、附近車站與小工具的入口。': 'スマートフォン下部の「調べる」は情報をまとめて確認する入口です。一番上に検索欄、続いて「行き先」の場所と地域（タップするとそこへ移動）、最寄り駅の各方向の次の列車まで何分か、一番下に通知・路線・本日の台湾鉄路・近くの駅・ウィジェットへの入口が並びます。', '按底部「查詢」打開半高面板，地圖上的車照樣在動': '下部の「調べる」をタップすると半分の高さのパネルが開きます。地図上の列車はそのまま動き続けます。', '在車站附近打開 App 會自動出現；關掉一次，同一站就不再自動開': '駅の近くでアプリを開くと自動的に表示されます。一度閉じると、同じ駅では次から自動的に開きません。', '點站名整塊進看板看更多班次；點輸入框才會叫出鍵盤': '駅名のブロック全体をタップすると駅案内でさらに多くの便を確認できます。キーボードは検索欄をタップした時だけ表示されます。', '沒有定位時改顯示最愛的第一站或上次看過的站；桌面版沒有這個面板，搜尋框在右上角。': '位置情報がない場合はお気に入りの最初の駅か前回見た駅を表示します。デスクトップにはこのパネルがなく、検索欄は右上にあります。', '這就是查詢面板——上面搜尋、中間下一班、下面入口': 'これが調べるパネルです。上に検索、中央に次の列車、下に各種の入口があります。', '桌面版沒有查詢面板，搜尋框在右上角': 'デスクトップ版に調べるパネルはありません。検索欄は右上にあります。', '查': '調',
    '點列車＝跟著它跑': '列車をタップして追跡', '車號牌是可以點的。點了鏡頭就跟著那班車，左下角出現它的下一站與誤點。': '列車番号をタップするとカメラが追跡し、次駅と遅延を表示します。', '點任一車號牌': '列車番号をタップ', '看下一站、誤點、全程速度曲線': '次駅・遅延・全区間の速度曲線を確認', '想停就按卡片的 ×，或點地圖空白處': 'カードの×または地図の空白をタップして終了', '跟到終點會蓋一枚完乘章（收在「護照」）。加速播放沒問題，但中途跳時間就不算。': '始発から終点まで追跡すると旅程パスポートに完乗スタンプが入ります。早送りは可能ですが、時間を飛ばすと対象外です。',
    '點車站＝接下來的班次看板': '駅をタップして次の列車を確認', '看板由近到遠列出接下來要進站的車，還有幾分鐘到。': '到着順に列車と残り時間を表示します。', '點地圖上任一車站': '地図上の駅をタップ', '看板列出接下來的班次與倒數': '次の列車とカウントダウンを確認', '點其中一班可以直接跟車；標題右邊的收藏鈕把這站加進最愛': '列車をタップして追跡、タイトル横の星で駅をお気に入りに追加', '台鐵套用官方即時誤點；北捷依官方秒級到站倒數逐班校正，高捷、機捷、高雄輕軌依官方到站看板校正。官方資料中斷或你的裝置時鐘明顯不準時，上方的「LIVE」會轉成灰色「推估」，表示畫面是依稍早的資料投射。台鐵當日官方公告停駛的班次不會出現在地圖上，但看板仍會列出並標成「停駛」。': '台湾鉄路は公式遅延、対応メトロは公式到着案内で補正します。公式データが途切れた場合や端末時刻が不正確な場合、LIVE は灰色の「推定」に変わります。公式運休の台湾鉄路列車は地図から消え、駅案内には「運休」と表示されます。',
    '隨機跟隨': 'ランダム追跡', '不知道要看哪班，交給它挑一班。': 'どの列車を見るか迷ったら軌島に選ばせましょう。', '按地圖上的「隨機跟隨」': '地図の「ランダム追跡」を押す', '不喜歡再按一次換一班': 'もう一度押して別の列車へ', '小卡的 × 結束': 'カードの×で終了',
    '時間軸：暫停、快轉、回看': '時間軸：一時停止・早送り・巻き戻し', '畫面跑的是「今天的時刻表」，時間可以停、可以快、可以往回看。': '当日の時刻表を再現し、一時停止・早送り・過去の表示ができます。', '最左邊那顆是暫停／播放': '一番左が一時停止／再生', '拖倍速滑桿，1× 到 60×': '速度スライダーを1×〜60×で調整', '手機拖時刻尺、桌面按 ← → 各移動 10 分鐘': 'スマートフォンは時刻目盛をドラッグ、デスクトップは← →で10分移動', '想回到真實時間按「現在」': '「現在」で実時刻に戻る',
    '快捷鍵：': 'ショートカット：', '空白鍵': 'Space', '暫停　': ' 一時停止　', '倍速　': ' 倍速　', ' ±10 分　': ' ±10分　', '全畫面': ' 全画面',
    '背景音樂': 'BGM',
    '今日亮點': '今日の見どころ', '今天有哪些特別列車（觀光列車、加班車）與今日之最。': '本日の観光列車・臨時列車・各種トップを紹介します。', '底部「亮點」或工具列的「探」': '下部の「見どころ」またはツールバーの「探」', '點任一列車看介紹卡': '列車をタップして紹介カードを表示', '有班次的可以直接跟車': '本日運行する列車はそのまま追跡可能',
    '今日台鐵動態與誤點履歷': '本日の台湾鉄路と遅延履歴', '今天全台鐵每班車誤點多少、每一站怎麼延誤，一次看完。': '本日の全列車の遅延と駅ごとの推移を確認できます。', '「更多」→ 今日台鐵動態': '「その他」→ 本日の台湾鉄路', '點任一班次看逐站歷程': '列車をタップして駅ごとの履歴を表示', '跟台鐵車時，卡片上的「誤點履歷 ›」可看這班車近 30 天的準點統計；回溯 90 天的逐日紀錄與週幾圖需要軌島通行證': '台湾鉄路を追跡中、カードの「遅延履歴」で無料の30日集計を確認できます。90日の日別記録と曜日グラフには軌島パスが必要です。', '誤點資料每分鐘更新，來源是交通部 TDX。': '遅延データは交通部 TDX から毎分更新します。',
    '我的': 'マイ軌島', '定位與附近車站': '現在地と近くの駅', '開 App 就落在你附近；「附近車站」告訴你最近的車站與下一班車還有幾分鐘。': 'Appを開くと周辺を表示し、最寄り駅と次の列車までの時間を確認できます。', '首次會問一次定位權限': '初回に位置情報の許可を確認', '按地圖上的「附近車站」': '地図の「近くの駅」を押す', '點清單裡的站直接開看板': '一覧の駅をタップして駅案内を開く', '你的位置只在這台裝置上用來顯示，不會上傳、也不會在背景取用。不給權限也能用，改用下面的「儲存地點」。': '位置は端末内の表示にのみ使用し、アップロードやバックグラウンド取得はしません。許可しなくても「場所を保存」を利用できます。',
    '把家、公司、拍車點存下來，看有哪些火車會經過那裡。': '自宅・職場・撮影地点を保存し、近くを通る列車を確認します。', '「更多」→ 打開「儲存地點」': '「その他」→「場所を保存」をオン', '點地圖上任一位置': '地図上の場所をタップ', '取個名字存起來': '名前を付けて保存', '之後點那個釘，看接下來經過的列車與倒數': 'ピンをタップして次の列車とカウントダウンを確認', '也可以從 Google Maps 的「已儲存」清單匯入（需軌島通行證）；檔案只在這台裝置解析，不會上傳。': '軌島パスがあればGoogle Mapsの保存済みリストも読み込めます。ファイルは端末内だけで解析し、アップロードしません。',
    '常看的車次與車站收起來，下次直接從「最愛」進去。': 'よく見る列車と駅を保存して、次回すぐ開けます。', '跟車卡或看板標題的收藏鈕點一下收藏': '追跡カードまたは駅案内の星をタップ', '從底部「最愛」看全部': '下部の「お気に入り」で一覧表示', '再點一次取消收藏': 'もう一度押して解除',
    '旅程護照與完乘章': '旅程パスポートと完乗スタンプ', '跟完一整趟就蓋一枚章，收集起來變成你的旅程紀錄。': '全区間を追跡してスタンプを集め、自分の旅程記録を作ります。', '從發車跟到終點': '始発から終点まで追跡', '章會出現在「護照」': 'スタンプは「パスポート」に追加', '灰色的章可以點——它隨機挑一班該類列車，從發車前 20 秒開始重播給你跟': '灰色のスタンプをタップすると同種の列車を発車20秒前から再生', '加速播放沒問題，中途跳時間就不算。': '早送りは可能ですが、時間を飛ばすと対象外です。',
    '車站收集章': '駅スタンプ', '去過的車站會變成一枚章，收在護照裡；同一座站去越多次，章上的數字越大。': '訪れた駅をパスポートに収集し、訪問回数をスタンプに表示します。', '章有三種：跟完（在 App 裡跟完動畫）、搭過（搭車經過）、到訪（人真的踏上月台）': '3段階：追跡完了・乗車通過・現地訪問', '跟完一趟車，起訖站自動成章': '完乗すると始発駅と終着駅を自動収集', '人在車站時，從「附近車站」按該站的蓋章鈕，就升級成到訪章': '駅にいる時に「近くの駅」のスタンプボタンで「訪問済み」に更新', '蓋章只在你按下去的當下讀一次位置，不會在背景一直追蹤你。每站每天算一次。': 'ボタンを押した時だけ位置を一度確認し、バックグラウンド追跡はしません。各駅1日1回です。',
    '搭乘模式：我上車了': '乗車モード：乗車する', '真的在車上時按一下，沿路每過一站就自動幫你蓋一枚章。': '実際に乗車中、通過する各駅を自動で収集します。', '先跟著你要搭的那班車': '乗車する列車を追跡', '按卡片上的「我上車了」，並選好在哪一站下車': 'カードの「乗車する」を押して下車駅を選択', '之後不用管它——車每過一站就蓋一枚，到站自動結束': '列車が駅を通るたびに収集し、下車駅で自動終了', '只在上車、下車兩個點用到你的位置，中間由列車自己的時刻推算，所以進隧道、關螢幕都不影響。上車時就要選下車站，否則忘了按下車會一路蓋到終點。': '位置は乗車時と下車時だけ利用し、途中は時刻表で進行するためトンネルや画面ロックでも動作します。乗車時に下車駅を選んでください。',
    '一張只屬於你的地圖：全台路網轉灰，只有你搭過的區間亮起來。': '全路線を灰色にし、乗車した区間だけを色付きで表示する自分専用の地図です。', '打開「護照」': '「パスポート」を開く', '在「路線完乘」那一列按「收集地圖」': '「路線完乗」の「収集マップ」を押す', '看哪裡還是灰的，就是還沒去過的地方': '灰色の場所が未乗車区間', '按上方的「離開」回到即時地圖': '上部の「終了」でリアルタイム地図へ戻る', '搭快車被跳過的小站也算走過——你確實通過了那段軌道。每條路線的完乘率分開算。': '快速列車で通過した区間も乗車済みになります。完乗率は路線ごとに計算します。',
    '到站提醒': '到着通知', '跟著車的時候可以排提醒，快到站前手機會響。': '列車追跡中、到着前にスマートフォンへ通知できます。', '先跟一班車': '列車を追跡', '卡片上的「提醒」選要提醒的站': 'カードの「通知」で駅を選択', '「更多」→「已排提醒」可以查看與取消': '「その他」→「設定済み通知」で確認・取消', '提醒依時刻表與即時誤點推算，實際到站請以現場為準。': '通知は時刻表と遅延から推定します。実際の到着は現地案内をご確認ください。',
    '平交道': '踏切', '全台 347 處台鐵平交道，看接下來哪班車會通過。': '台湾鉄路の踏切347か所で次に通過する列車を確認できます。', '「更多」→ 打開「平交道記號」': '「その他」→「踏切表示」をオン', '把地圖拉近就看得到記號': '地図を拡大してマーカーを表示', '點任一平交道，看接下來通過的列車與倒數': '踏切をタップして次の列車とカウントダウンを確認', '遮斷機通常提前 30–60 秒動作，請以現場號誌為準。': '遮断機は通常30〜60秒前に作動します。必ず現地の信号に従ってください。',
    '軌島通行證與跨裝置同步': '軌島パスとクラウド同期', '通行證是加值內容。列車位置、誤點資訊與系統覆蓋現在免費提供，不受通行證影響。': '任意のパス機能です。列車位置・遅延・対応路線は無料のままで、パスの影響を受けません。', '桌面按工具列的「通行證」、手機從「更多」→「軌島通行證」，看裡面有哪些內容': 'デスクトップは「パス」、スマートフォンは「その他」→「軌島パス」', '通行證在軌島 App 內購買，網站不收費': 'パスは軌島App内で購入し、Webサイトでは課金しません', '在網站用同一個軌島帳號登入，App 訂的資格就會生效（面板裡的「已經在 App 訂閱了？登入以同步」）': '同じ軌島アカウントでWebにログインするとAppの購読資格を利用できます', '通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、收藏與完乘紀錄跨裝置雲端同步、行程分享、跟車配樂（音樂跟著你在看的那班車與當下時間換情境；免費的背景音樂不受影響）、匯入 Google Maps 已儲存清單、App 非跟車時的衛星高解析圖磚，以及 iOS 17.6 以上可用的跟車鎖定畫面與動態島即時動態。': 'パスには台湾鉄路の90日日別遅延履歴、お気に入りと完乗のクラウド同期、旅程共有、追跡サウンドトラック（見ている列車と時刻に合わせて場面が切り替わります。無料のBGMには影響しません）、Google Mapsリスト読込、高解像度衛星画像、iOS 17.6以降のロック画面／Dynamic Island表示が含まれます。',
    '模式與外觀': 'モードと外観', '放空模式': '鑑賞モード', '全畫面自動導演，不用操作，掛著看就好。': '全画面の自動カメラで、操作せず眺められます。', '按「放空模式」': '「鑑賞モード」を押す', '用「視角」切換：跟車＝跟著一班車跑；群車＝鏡頭停在當下最忙的路段看列車交錯': '「視点」で切替：追跡は1列車、群列車は混雑区間を固定表示', '動一下畫面就回到手動': '画面を操作すると手動に戻る', '久沒動會進「劇場模式」把介面淡掉，動一下就回來。': 'しばらく操作しないと劇場モードでUIが消え、操作すると戻ります。',
    '掛著看車時的背景音樂，可以換首。': '列車を眺めながら流すBGM。曲送りもできます。', '「更多」→ 背景音樂': '「その他」→「BGM」', '「換首」跳下一首': '「次の曲」で曲送り', 'App 版收起或鎖定螢幕也繼續播；跟車時鎖定畫面讓位給列車動態，其餘時候可在鎖定畫面暫停／換首': 'Appではバックグラウンドでも再生します。追跡中はロック画面を列車情報に使い、それ以外は音楽操作を表示します。',
    '「配樂情境」裡有「車聲」開關：跟車時車一動就有鐵軌聲，停站淡出；放空模式一直放': '「サウンドトラック」に「走行音」スイッチがあります。追跡中の列車が動いている間は走行音が流れ、停車中はフェードアウト。鑑賞モードでは常時再生',
    '跟台鐵列車時可以先指定在哪一站接公車；抵達前 15 分、5 分與實際到站才查一次動態，並把列車抵達、站外步行和公車到站合成保守的轉乘裕度。時光機與加速重播不查即時資料。': '台湾鉄路の列車を追跡中に、バスへ乗り換える駅を指定できます。リアルタイム照会は到着15分前・5分前・到着時だけ行い、列車到着・駅外の徒歩・バス到着から保守的な乗換余裕を示します。時刻変更や早送り再生では照会しません。',
    '公車轉乘入口擴到軌島地圖上的全部 541 座客運鐵路、捷運與輕軌站；高鐵、林鐵跟車也能先指定下車站接公車。仍只在使用者打開或接近轉乘站時查即時，不會全臺背景輪詢。': 'バス乗換を地図上の旅客鉄道・メトロ・ライトレール全541駅に拡大しました。高速鉄道と森林鉄道の追跡中も、バスへ乗り換える駅を選べます。リアルタイム照会は駅を開いた時か設定した乗換駅へ近づいた時だけで、全駅のバックグラウンド巡回は行いません。',
    '軌道轉公車現在能接成一段不會消失的旅程：選定公車後再選下車站；列車抵達後保留等車資訊，按「我上車了」會切到公車行程並顯示剩餘站數，重開 App 也能接著看。': '鉄道からバスへの乗換を一つの旅程として継続できます。バスと下車停留所を選び、列車到着後も待ち情報を保持。「乗車した」を押すと残り停留所数を表示し、Appを開き直しても続きから確認できます。',
    '整段列車轉公車旅程可用短效連結分享；手機位置預設不分享，只有另行勾選並停留前景才更新，停止分享即刪除。': '鉄道からバスまでの旅程全体を短時間リンクで共有できます。端末の位置共有は既定でオフで、別途有効にしてApp／ページが前面にある間だけ更新し、共有停止時に削除します。',
    'App 版配樂情境多了「車聲」開關：跟車時車一動就有鐵軌聲，停站淡出；放空模式一直放。': 'アプリ版のサウンドトラックに「走行音」スイッチを追加。追跡中の列車が動いている間は走行音が流れ、停車中はフェードアウト。鑑賞モードでは常時再生。',
    '衛星影像': '衛星画像', '把底圖換成衛星照片，看得到實際的軌道與站場。': '背景を衛星画像に切り替え、実際の線路と駅構内を確認できます。', '「更多」→ 衛星影像': '「その他」→「衛星画像」', '拉太近時衛星影像可能還沒有那麼清晰的圖資。': '最大拡大では同じ解像度の画像がない場合があります。',
    '外觀：亮／暗／自動': '外観：ライト／ダーク／自動', '自動＝跟著系統的深色模式走。': '自動は端末のダークモードに従います。',
    '讓看板、列車卡與跟隨面板透出後方地圖，面板底下的路線、車站都看得到。': '駅案内や列車パネルを半透明にし、背後の路線と駅を見えるようにします。', '「更多」→ 打開「面板半透明」': '「その他」→「パネルを半透明にする」をオン', '再按一次就恢復原本的實色紙面': 'オフにすると不透明へ戻る', '預設關閉；這項設定只會記在目前這台裝置。': '初期設定はオフで、この端末だけに保存します。',
    '軌道與路線': '線路と路線', '軌道要不要畫、要看哪些車種與路線，都在這裡。': '線路表示と、表示する列車種別・路線を選びます。', '「更多」→ 軌道與路線': '「その他」→「線路と路線」', '軌道顯示：自動／淡化／隱藏': '線路表示：自動／薄く／非表示', '用票根勾選要看的車種與路線': '切符型の項目で列車種別と路線を選択',
    '看得更清楚': '見やすくする', '極簡沉浸只留地圖與列車；省電模式降到約 30fps，手機掛著看更省電；還可以開列車方向箭頭、特殊站介紹。': '最小表示は地図と列車だけを残し、省電力モードは約30fpsに下げます。進行方向矢印と注目駅の案内も利用できます。', '以上全在「更多」裡逐項開關': 'すべて「その他」で個別に切替', '手機長時間掛著看，建議打開省電模式。': 'スマートフォンで長時間表示する場合は省電力モードをおすすめします。',
    '把現在的畫面（地點＋時間）或正在跟的車分享給別人，對方打開就是同一個畫面。': '現在の場所と時刻、または追跡中の列車を共有し、同じ画面を開けます。', '按「分享」': '「共有」を押す', '選分享畫面或分享正在跟的車': '現在の画面または追跡列車を選択', '複製連結傳出去': 'リンクをコピーして送信', '分享行程只給班次與到站時間，不會分享你的位置。': '旅程共有には列車と到着時刻だけが含まれ、現在地は共有しません。',
    '把介面收掉，只留地圖。': 'UIを隠して地図だけを表示します。', '按地圖右上的四角鈕': '地図右上の四隅ボタンを押す', '桌面也可以按 F': 'デスクトップではFキーも利用可能', '再按一次或 Esc 退出': 'もう一度押すかEscで終了',
    '搜尋框已填「台北」，從下拉挑一項': '検索欄に「台北」を入力しました。候補を選んでください。', '正在跟一班車——小卡的 × 可以結束': '列車を追跡中です。カードの×で終了できます。', '這個檢視附近沒有車站，換個系統頁籤再試': 'この表示の近くに駅がありません。別のシステムタブでお試しください。', '已暫停——按站台帶最左邊那顆就繼續': '一時停止しました。時間軸左端のボタンで再生します。', '落釘模式已開——點地圖任一處，看有哪些火車經過那裡': 'ピンモードを開始しました。地図をタップして通過列車を確認してください。', '平交道記號已開——拉近地圖後點任一處，看接下來通過的車': '踏切表示を表示しました。拡大してマーカーをタップしてください。', '已進放空模式——動一下畫面就回到手動': '鑑賞モードを開始しました。画面を操作すると手動へ戻ります。', '已切成衛星影像——從「更多」再按一次可切回地圖': '衛星画像に切り替えました。「その他」から地図へ戻せます。', '這是你的收集地圖——按上方「離開」回到即時地圖': '収集マップです。上部の「終了」でリアルタイム地図へ戻ります。',
    '還是卡住？': 'まだ解決しませんか？', '用頁尾的「回報問題或建議」告訴我，': 'フッターの「問題・提案を報告」または', '開一則 issue': 'GitHub issueを作成', '也可以。': 'してください。',
    '畫面上的列車位置是依': '画面の列車位置は', '當日時刻表推演': '当日の時刻表から推定', '並套用': 'し、', '即時誤點': 'リアルタイム遅延', '校正，不是列車的實際 GPS 位置；實際到離站時刻請以各營運機構官方資訊為準。': 'で補正しています。実際のGPS位置ではありません。発着時刻は各事業者の公式情報をご確認ください。',
    "選你想看的（桌面點上面「全／台／高／捷」四顆，手機點頂端右邊那顆圓鈕）：": "表示を選びます（デスクトップは上の4ボタン、スマートフォンは上部右側の丸いボタン）：",
    "一個框查很多種：站名、車次號碼、觀光列車名稱、地標、縣市、路線，連公車站牌都查得到。": "一つの検索欄で駅名、列車番号、観光列車名、ランドマーク、地域、路線に加え、バス停も検索できます。",
    "查詢：常看的站與下一班": "調べる：よく見る駅と次の列車",
    "手機底部的「查詢」是查資訊的家：最上面是搜尋框，接著是「去哪裡」的地點與縣市，點一下就飛過去；再來是你最愛的第一站（或上次看過的站）各方向下一班幾分，最下面是「路線」與「今日台鐵動態」的入口。": "スマートフォン下部の「調べる」は情報をまとめて確認する入口です。一番上に検索欄、続いて「行き先」の場所と地域（タップするとそこへ移動）、お気に入りの最初の駅（または前回見た駅）の各方向の次の列車まで何分か、一番下に「路線」と「本日の台湾鉄路」への入口が並びます。",
    "還沒有收藏、也沒看過任何站時，這裡會請你先搜尋一站；桌面版沒有這個面板，搜尋框在右上角。": "お気に入りも閲覧履歴もない場合は、まず駅を検索するよう案内します。デスクトップにはこのパネルがなく、検索欄は右上にあります。",
    "手機點地圖空白處、桌面按小卡的 ×，小卡就收成一顆膠囊——跟車不會斷，點膠囊就展開回來": "スマートフォンは地図の空白、デスクトップはカードの×を押すとカードが小さくなります。列車追跡は続き、もう一度押すと展開します。",
    "真的要結束：收成膠囊後按「結束」": "追跡を終了するには、小さくしたカードの「終了」を押します。",
    "桌面按地圖下方的「隨機跟隨」；手機按地圖右上那顆紅色交叉箭頭鈕": "デスクトップは地図下部の「ランダム追跡」、スマートフォンは地図右上の赤い交差矢印ボタンを押す",
    "先按小卡的 × 收成膠囊，再按「結束」停止跟車（只按 × 車還在跟）": "カードの×で小さくしてから「終了」で追跡を止めます（×だけなら追跡は続きます）",
    "拖倍速滑桿，1× 到 60×（手機先點底部的時間膠囊展開）": "速度スライダーを1×〜60×で調整（スマートフォンは下部の時刻カプセルを押して開いてから）",
    " ±10 分（台鐵／高鐵畫面）　": " ±10分（台鉄／高鉄の画面）　",
    "手機按底部的「亮點」，桌面按下方工具列的「亮點」": "スマートフォンは下部、デスクトップはツールバーの「注目」を開く",
    "手機按底部「查詢」→「今日台鐵動態」；桌面按下方工具列的「今日」": "スマートフォンは下部の「調べる」→「本日の台湾鉄路」、デスクトップはツールバーの「本日」",
    "打開「最愛」按「＋ 新增地點」，畫面上方會出現「點地圖選位置」（桌面也可以按工具列的「釘」）": "「お気に入り」を開いて「＋ 場所を追加」を押すと、画面上部に「地図をタップして場所を選択」と表示されます（デスクトップはツールバーの「ピン」でも可）",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「標示」→ 打開「平交道記號」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「表示項目」→「踏切表示」をオン",
    "桌面按下方的「放空模式」；手機按地圖右上的「觀看」→「視角」→「放空模式」": "デスクトップは下部の「鑑賞モード」、スマートフォンは地図右上の「表示」→「視点」→「鑑賞モード」",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「畫面」→ 打開「背景音樂」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「画面」→「BGM」をオン",
    "「換首」跳下一首：桌面把游標停在下方的 ♪ 上，手機先點底部的時間膠囊展開": "「次へ」で曲送り：デスクトップは下部の♪にカーソルを合わせ、スマートフォンは下部の時刻カプセルを押して開いてから",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「地圖」→「地圖風格」選「衛星」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「地図」→「地図スタイル」で「衛星」を選ぶ",
    "地圖可以轉向與傾斜，拉近時也能開啟立體建築。": "地図は回転・傾きに対応し、拡大すると 3D 建物も表示できます。",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「地圖」→ 打開「3D 建築」；縮放到街區附近就看得到": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「地図」→「3D 建物」をオンにし、街区まで拡大すると表示されます",
    "跟車時預設不自動旋轉地圖；可在觀看設定的「視角」開啟「跟車時車頭朝上」。近景可手動側看完整編組，指北隨時回正。": "追従中は初期設定では地図を自動回転しません。表示設定の「視点」で「列車の進行方向を上にする」をオンにできます。近景では全編成を側面から眺められ、方位ボタンでいつでも北向きに戻せます。",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「畫面」→「字級」，開啟「顯示與字級」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「画面」→「文字サイズ」を選び、「表示と文字サイズ」を開く",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「畫面」→ 打開「面板半透明」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「画面」→「パネルを半透明にする」をオン",
    "手機按底部「查詢」→「路線」；桌面點右上的搜尋框，按下拉裡的「路線 ›」；也可以直接搜尋路線名，例如「文湖」": "スマートフォンは下部の「調べる」→「路線」。デスクトップは右上の検索欄をクリックし、ドロップダウンの「路線 ›」を選びます。「文湖」のように路線名で検索することもできます",
    "都在觀看設定裡：極簡沉浸在「視角」、省電模式在「畫面」、列車方向箭頭在「列車」、特殊站介紹在「標示」；要快速移到某個縣市，用查詢首頁「去哪裡」的縣市那排（桌面改用頂端的縣市選單）": "すべて表示設定の中：最小表示は「視点」、省電力は「画面」、列車の進行方向は「列車」、注目駅の案内は「表示項目」。地域へすばやく移動するには「調べる」の「行き先」にある地域の列を使います（デスクトップは上部の県市メニュー）",
    "跟車小卡上的「行程分享」（需要軌島通行證）只給班次與到站時間，不會分享你的位置。": "追跡カードの「旅程共有」（軌島パスが必要）には列車と到着時刻だけが含まれ、現在地は共有しません。",
    "正在跟一班車——小卡的 × 是收起，收成膠囊後按「結束」才會停止": "列車を追跡中です。カードの×はたたむだけで、小さくしたカードの「終了」で終了します。",
    "已切成衛星影像——觀看設定「地圖」分頁的「地圖風格」選明或暗就能切回": "衛星画像に切り替えました。表示設定の「地図」タブの「地図スタイル」で明色かダークを選ぶと戻せます。",
    "桌面按下方工具列的「分享」，手機按「更多」→「分享畫面」": "デスクトップはツールバーの「共有」、スマートフォンは「その他」→「画面を共有」",
    "正在跟車時分享的是那班車，沒跟車時分享目前的地點與時間": "列車を追跡中はその列車、そうでなければ現在の場所と時刻を共有します",
    "從系統分享面板傳出去；不支援的瀏覽器會直接複製連結": "システムの共有シートから送ります。共有シートがないブラウザではリンクを自動でコピーします",
    "桌面按地圖右上的四角鈕，或按 F": "デスクトップは地図右上の四隅ボタンを押すか、Fキー",
    "手機一打開就是全畫面版面，沒有這顆鈕；想再收掉介面，用觀看設定「視角」裡的「極簡沉浸」。": "スマートフォンは最初から全画面表示のため、このボタンはありません。さらにUIを隠すには、表示設定の「視点」にある「最小表示」を使います。",
  });

  // 使用說明補節（v1030g）：觀看設定、立體列車、導覽、語言、跟車鎖定、轉乘、列車卡細項、營運公告，與併改各節新增的句子。
  Object.assign(messages.en, {
    "觀看設定：地圖與畫面的設定都在這": "View settings: map and display options in one place",
    "地圖風格、立體列車、視角、標示、畫面外觀都收在同一個面板，分成五個分頁。": "Map style, 3D trains, camera, labels and display options live in one panel with five tabs.",
    "手機按地圖右上的「觀看」；桌面點地圖右側直欄的任一顆圖示": "On a phone, tap View at the top right of the map; on desktop, click any icon in the column on the right of the map",
    "用分頁切換：「視角」「地圖」「列車」「標示」「畫面」（桌面就是右側直欄那五顆）": "Switch tabs: Camera, Map, Train, Labels and Display (on desktop, they are the five icons in the right-hand column)",
    "設定一按就生效；要收起來，按面板右上的 ×、按 Esc，或點面板外的地圖": "Changes apply as soon as you tap them. To close the panel, press × at its top right, press Esc, or tap the map outside it",
    "打開「更多」、查詢、亮點、車站看板或列車這些面板，或進放空模式時，觀看設定會自動收起來讓位。「更多」裡留下的是資訊、分享、語言這類其他設定。": "Opening More, Lookup, Highlights, a station board or a train panel, or entering Ambient mode, closes View settings to make room. More keeps the other settings: information, sharing, language and so on.",
    "觀": "View",
    "跟車時拖地圖、回到列車": "Dragging the map while following, and returning to the train",
    "跟車時地圖會固定在那班車上；想自己拖開看別處，再一鍵回到列車。": "While following, the map stays on that train. Drag it away to look elsewhere, then return to the train in one tap.",
    "桌面：直接拖動地圖就會解鎖，可以自由瀏覽，右下角的鎖頭鈕變成紅色「回到列車」；按一下就回到置中跟隨": "Desktop: dragging the map unlocks it so you can browse freely, and the lock button at the bottom right turns into a red Return to train button; press it to center on the train again",
    "手機：地圖右上工具列有一顆「鎖定」鈕。鎖定時可以縮放、旋轉，但地圖固定在列車上；點成「自由」才能隨手拖開，再點一次回到列車": "Phone: the toolbar at the top right of the map has a Locked button. While locked you can zoom and rotate, but the map stays on the train; tap it to switch to Free to drag the map away, and tap again to return to the train",
    "放空模式跟車時，桌面也是用「鎖定／自由」這顆鈕。": "In Ambient mode, desktop also uses this Locked / Free button while following.",
    "鎖": "Lock",
    "轉乘：接續班次、接公車與旅程分享": "Transfers: connecting trains, bus connections and journey sharing",
    "跟車時，下一站能轉乘什麼、你到站時別的系統還有哪幾班、要不要接公車，都在跟車小卡上。": "While following a train, the follow card shows what you can transfer to at the next stop, which other trains are running when you arrive, and whether to connect to a bus.",
    "看小卡「下一站」旁的小標「轉 …」（例如轉台鐵、捷運）；沒有轉乘的站不會出現": "Look for the Transfer tag next to Next stop on the card (for example TRA or Metro); stops with no transfer show no tag",
    "小標下面標著「你到站時」的那一列點一下展開：最近兩班接續車的時刻、往哪、剩幾分；想盯一班就點那一列釘選，要取消按「取消釘選」": "Tap the When you arrive row under the tag to expand it: it shows the next two connecting trains with their times, destinations and minutes left. Tap a row to pin that train, and press Unpin to undo",
    "要接公車：按小卡上的「接公車」，在「轉乘站」選哪一站下車轉公車，按「開始轉乘助手」；之後剩 15 分、5 分與到站時各查一次公車到站": "To connect to a bus, press Connect to a bus on the card, choose where to get off under Transfer stop, then press Start transfer assistant. It checks bus arrivals once at 15 minutes, once at 5 minutes and once on arrival",
    "要讓接你的人看進度：助手卡上按「分享這段旅程」，選分享多久（30 分鐘到 12 小時）、要不要「連同我的即時位置」，按「建立分享連結」；分享中時，助手卡的按鈕會變成「分享中・管理」，按「停止分享並刪除」就收回": "To let someone meeting you follow your progress, press Share this journey on the assistant card, choose how long to share (30 minutes to 12 hours) and whether to include your live location, then press Create share link. While sharing, the button reads Sharing · Manage; press Stop sharing and delete to take it back",
    "接續班次用的是表定時刻、沒算站內步行，也只涵蓋有逐班時刻的系統（台鐵、高鐵、林鐵、機捷、高捷），北捷與台中捷運沒有。「接公車」只出現在台鐵、高鐵、林鐵的跟車小卡上，而且前方還有可選的轉乘站時才會有。": "Connecting trains use scheduled times without station walking time, and only cover systems with per-train timetables (TRA, HSR, Alishan Forest Railway, Taoyuan Airport MRT and Kaohsiung Metro), not Taipei Metro or Taichung Metro. Connect to a bus appears only on follow cards for TRA, HSR and Alishan Forest Railway trains, and only while there is still a stop ahead to choose.",
    "轉": "Xfer",
    "跟車小卡裡的更多細項": "More details on the follow card",
    "跟著一班車時，除了下一站與誤點，列車卡還有逐站時刻表、全程速度曲線，有官方資料時還能看到台鐵月台、高鐵自由座與北捷、機捷的車廂擁擠度。": "While following a train, its card also offers a stop-by-stop timetable and a full-route speed curve, plus TRA platforms, HSR non-reserved cars, and Taipei Metro and Airport MRT car crowding when official data exists.",
    "桌面：跟車時地圖下方有這班車的列車卡，標題列右邊的「曲線 ▴」「時刻表 ▾」可以各自展開或收起；手機：點一下跟車小卡，從底下滑出「列車」面板（點上緣把手可放大），時刻表常駐展開": "Desktop: while following, the train card sits below the map, and Profile ▴ and Timetable ▾ at the right of its header each expand or collapse a section. Phone: tap the follow card to slide up the Train panel (tap its top handle to enlarge it); the timetable stays expanded",
    "時刻表是這班車逐站的到離站時間；點任一站那一列，時間軸會跳到「到站前半分鐘」，要回到真實時間按「現在」": "The timetable lists arrival and departure times at each stop. Tap any stop to jump the timeline to 30 seconds before arrival, and press Now to return to real time",
    "台鐵車：有官方月台資料時，卡上會多一行「月台 N」；沒有資料的班次就不會出現": "TRA trains: when official platform data exists, the card shows a Platform N line; trains without data show nothing",
    "高鐵車：有官方當日自由座公告時，標題列下面會多一排小方塊（一格一節車廂），自由座那幾節會標出來，並寫成「自由座 N–M 車」": "HSR trains: when the official daily non-reserved-car notice exists, a row of small boxes (one per car) appears under the header, with the non-reserved cars highlighted and written as Non-reserved cars N–M",
    "北捷：跟車卡上有「車廂擁擠度」，有官方逐節資料時一節一格、顏色表示鬆緊；沒有資料的路線寫「此路線未提供擁擠度」": "Taipei Metro: the follow card has a Car crowding row; with official per-car data it shows one box per car, colored by how full it is, and lines without data say No crowding data on this line",
    "機捷：對得上官方列車時，跟車卡同樣有「車廂擁擠度」，四節車廂各一格；對不上時這一列不出現": "Airport MRT: when the train can be matched to an official one, the follow card shows the same Car crowding row with one box for each of its four cars; otherwise the row is hidden",
    "月台只在時間停在「現在」、1× 播放時顯示；自由座是官方當日公告，不是即時擁擠度；擁擠度只有北捷與機捷有，其他捷運系統的卡上沒有這一列。": "Platforms show only when the clock is at Now and playing at 1×. Non-reserved cars come from the official daily notice and are not live crowding. Only Taipei Metro and Airport MRT have crowding; other metro systems have no such row.",
    "卡": "Card",
    "營運公告：通阻與災害提醒": "Service alerts: disruptions and hazard notices",
    "有營運通阻公告或災害提醒時，畫面上會多一個提示，點開看影響哪些路線、什麼時候。平常沒有公告就什麼都不會出現。": "When there is an official service disruption or a hazard notice, a marker appears on screen; open it to see which routes are affected and when. Without any notice, nothing appears.",
    "手機看頂端多出的 ⚠ 鈕；桌面看地圖右上角出現的橫幅（多則時會寫「等 N 則」）": "On a phone, look for the ⚠ button that appears at the top; on desktop, a banner appears at the top right of the map (with several alerts it shows a count such as 3 alerts)",
    "點 ⚠ 或橫幅的「詳情 ▾」，展開每一則的時間、影響路線與來源": "Tap ⚠ or Details ▾ on the banner to see each notice’s time, affected routes and source",
    "桌面橫幅右邊的 × 是「這批公告本次不再跳出」，有新公告才會再出現；手機的 ⚠ 一直在，隨時可以再點開。你正在跟的車行經受影響路線時，跟車小卡也會多一行警示": "On desktop, × on the banner means do not show this batch again this visit; it returns only for new alerts. On a phone, ⚠ stays put and you can reopen it any time. If the train you follow runs through an affected route, the follow card also adds a warning line",
    "公告來自交通部 TDX 的營運通阻資料，平時約每 5 分鐘更新；標著「本站觀測」的是軌島自己從資料看出的狀況（例如大面積誤點、訊號中斷），不是官方公告。": "Alerts come from the Ministry of Transportation’s TDX service-disruption data, refreshed about every 5 minutes. Items marked Rail Island observation are conditions Rail Island spotted in the data itself (for example widespread delays or signal loss), not official notices.",
    "立體列車：開關、編組與大小": "3D trains: on/off, formation and size",
    "放大到街區附近，列車會變成立體車廂沿著軌道跑；這一組設定管它的樣子。": "Zoom in to street level and trains become 3D cars running along the tracks; these settings control how they look.",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「列車」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Train",
    "「立體列車」開／關；「列車編組」選「完整編組」（依車型或路線標準的節數，缺當班資料時改顯示三節）或「三節示意」；「列車大小」選「Q 版」（放大成三節，遠看也清楚）、「容易辨認」（遠看加寬車身）或「原始比例」": "3D trains turns the cars on or off. Train formation: Full formation (the car count for the train type or line, or three cars when the trip’s data is missing) or 3-car illustration. Train size: Q-style (three enlarged cars, clear from a distance), Readable (widens cars at a distance) or True scale",
    "「顯示列車」選「全部近景」或「只看選取」（只畫你正在跟的那班）；「列車光環」是列車四周的光暈，「列車方向箭頭」標出行進方向，各自可以開關": "Trains shown: All nearby, or Selected only (draws just the train you follow). Train glow is the halo around trains and Train direction arrows mark the direction of travel; each can be switched on or off",
    "「立體列車編號」打開後，拉近換成立體列車時，車次與終點的牌子仍掛在車頭上方；車頭出了畫面，牌子會停在看得到的那節車廂。點牌子就能跟車": "3D train numbers: when on, the number and destination stay above the front car after you zoom in to the 3D trains. If the front car leaves the screen, the tag moves to a car you can still see. Tap the tag to follow the train",
    "電腦跑不順時，網頁會自動切回平面並提示一次；要再試就回到這裡打開「立體列車」。放空模式不管「顯示列車」怎麼選，都顯示全部。": "If your computer struggles, the page switches back to flat view and tells you once; to try again, turn 3D trains back on here. Ambient mode shows all trains no matter what Trains shown is set to.",
    "車": "Cars",
    "車站與地標 3D 導覽": "Stations and landmarks in 3D",
    "挑一座做好立體模型的車站或地標，地圖直接飛過去、傾斜到適合欣賞的角度。": "Pick a station or landmark that has a 3D model, and the map flies there and tilts to a good viewing angle.",
    "手機按底部「查詢」，在「去哪裡」第一排挑一處；桌面點右上的搜尋框，下拉裡也有同一排": "On a phone, open Lookup at the bottom and pick a place from the first row under Where to; on desktop, click the search box at the top right and the same row appears in the drop-down",
    "也可以直接搜尋名字，例如「臺北車站」「101」，從下拉的「地點」那組挑": "You can also search by name, for example “Taipei Main Station” or “101”, and pick it from the Places group in the drop-down",
    "點下去畫面會提示「正在看：○○」；立體列車是關的也會自動打開": "Tap it and a message shows Viewing: and the place name; if 3D trains are off, they are turned on automatically",
    "模型是外觀示意，不是精確的建築圖；只有清單裡的車站與地標有。": "The models are illustrative, not precise architectural drawings, and only the stations and landmarks in the list have one.",
    "導": "Tour",
    "語言與台南歷史重播": "Language and Tainan historical replays",
    "介面可以切成繁中、英文、日文、韓文；「更多」裡也收著台南地面鐵道的兩場歷史重播。": "The interface can switch between Traditional Chinese, English, Japanese and Korean, and More also holds two historical replays of the Tainan surface railway.",
    "手機按底部「更多」、桌面按下方工具列的「☰ 更多」": "On a phone, tap More at the bottom; on desktop, press ☰ More on the toolbar",
    "「語言」那一列點「繁中」「EN」「日本語」「한국어」其中一個，介面文字就換過去": "In the Language row, choose the Traditional Chinese, English, Japanese or Korean button and the interface text switches over",
    "要看台南地面鐵道的歷史重播，同一個「更多」裡往下找「台南地面鐵道・歷史重播」與「臺南地面鐵道最後一天・歷史重播」，點下去會開到另一個頁面": "For the Tainan surface railway replays, look further down in More for Tainan surface railway · Historical replay and Tainan surface railway’s last day · Historical replay; each opens a separate page",
    "語言切換只換介面文字，不用重新整理；選擇會記在這台裝置上。": "Switching language changes only the interface text, with no reload needed; your choice is remembered on this device.",
    "語": "Lang",
    "地圖風格：明、暗、衛星、地景": "Map style: light, dark, satellite, landscape",
    "同一張地圖可以換底：亮色或暗色的一般地圖、衛星照片，或帶地形與建築的「地景」。": "The same map can change its base: a light or dark standard map, satellite photos, or Landscape with terrain and buildings.",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「地圖」，找到「地圖風格」": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Map and find Map style",
    "四選一：「明」「暗」「衛星」「地景」（手機與平板上的地景標著 Beta）": "Pick one of four: Light, Dark, Satellite or Landscape (on phones and tablets, Landscape is marked Beta)",
    "選「地景」會自動把地圖傾斜、打開 3D 建築，地形預設是起伏；要把地圖放平，到「視角」分頁把「地圖視角」選「俯視」": "Choosing Landscape tilts the map and turns on 3D buildings, with terrain relief on by default; to flatten the map, set Map view to Top view in the Camera tab",
    "同一頁的「地形」選「起伏試驗」，地表會跟著山勢起伏（只是地表顯示，不是實測的軌道高度）；「透視顯示」選「透視」，建築與地下的列車會半透明，選「實體」就都不透明；「日夜光影」打開後，光線跟著畫面上的時間走，傾斜地圖時看得到天空": "On the same tab, Terrain set to Terrain trial lets the ground follow the hills (a display of the ground only, not surveyed track heights). See-through view set to See-through makes buildings and underground trains translucent, and Solid makes everything opaque. With Daylight cycle on, the light follows the time shown on screen, and you can see the sky when the map is tilted",
    "衛星圖資載不進來時，「衛星」選不到；拉太近時衛星影像可能沒有那麼清晰的圖資。地景的「地形」與「透視顯示」、衛星的「透視顯示」，都和一般地圖分開記住。": "If satellite imagery cannot load, Satellite cannot be selected, and at very close zoom the imagery may be less detailed. Terrain and See-through view for Landscape, and See-through view for Satellite, are remembered separately from the standard map.",
    "要找公車站牌：輸入站牌名（至少兩個字），下拉會多一區「公車站牌」；點一個就打開站牌卡，看每條路線下一班幾分，每 30 秒自動更新，沒有即時資料就直接寫「無即時資料」": "To find a bus stop, type its name (at least two characters); a Bus stops section appears in the drop-down. Tap one to open its stop card with the minutes to the next bus on each route, refreshed every 30 seconds; with no live data it simply says No live data",
    "想看一天裡什麼時候車最多：桌面往下捲，地圖下方有「全日同時運行列車數」圖；手機按「更多」→「全日班次走勢」展開。在「全／台／高」畫面點圖上任一處，時間就跳到那個時刻": "To see when the most trains run in a day: on desktop, scroll down to the Trains running through the day chart below the map; on a phone, open More → All-day train volume. In the All, TRA or HSR views, tap anywhere on the chart to jump to that time",
    "點圖會離開「現在」，按「現在」就回來；只有「全／台／高」畫面的圖點得動。": "Tapping the chart leaves Now; press Now to come back. The chart responds to taps only in the All, TRA and HSR views.",
    "清單裡有一列「○○鐵道活動」（週末或連假時會寫上那段期間的名稱），尾巴寫著有幾場；點下去會在新分頁打開活動頁。手機也可以從「更多」→「週末鐵道活動」進去": "The list has a row named after the period plus rail events (for a weekend or holiday), ending with how many events; tap it to open the events page in a new tab. On a phone you can also open More → Weekend rail events",
    "放空模式選「跟車」、又開著立體列車時，鏡頭角度可以在觀看設定「視角」裡的「賞車視角」換成「側拍」或「環繞」": "In Ambient mode, when Follow is selected and 3D trains are on, change the camera angle under Train camera in the Camera tab of View settings: Side view or Orbit",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「視角」→「地圖視角」選「傾斜」就會傾斜地圖（會一併打開 3D 建築），選「俯視」回到平視": "On a phone, tap View at the top right of the map; on desktop, use the column on the right of the map. Choose Camera, then pick Tilted view under Map view to tilt the map (3D buildings turn on with it); pick Top view to go back to a flat view",
    "有軌島通行證時，跟車小卡上會多一顆「行程分享」：選目的站，產生一條會自己更新的連結，對方打開就看得到列車位置與預計到站時刻，但不會分享你的位置。": "With the Rail Island Pass, the follow card gains a Journey sharing button: choose a destination to create a self-updating link that shows the train position and expected arrival time, without sharing your own position.",
    "這是觀看設定——按右上的 × 或點面板外就收起來": "This is View settings. Press × at the top right or tap outside the panel to close it"
  });
  Object.assign(messages.ja, {
    "觀看設定：地圖與畫面的設定都在這": "表示設定：地図と画面の設定はここに",
    "地圖風格、立體列車、視角、標示、畫面外觀都收在同一個面板，分成五個分頁。": "地図スタイル、3D 列車、視点、表示項目、画面の設定を、5 つのタブに分けて 1 つのパネルにまとめています。",
    "手機按地圖右上的「觀看」；桌面點地圖右側直欄的任一顆圖示": "スマートフォンは地図右上の「表示」を押し、デスクトップは地図右側の縦列のアイコンを押します",
    "用分頁切換：「視角」「地圖」「列車」「標示」「畫面」（桌面就是右側直欄那五顆）": "タブで切り替えます：視点、地図、列車、表示項目、画面（デスクトップでは右側の縦列の 5 つのアイコン）",
    "設定一按就生效；要收起來，按面板右上的 ×、按 Esc，或點面板外的地圖": "設定は押すとすぐ反映されます。閉じるには、パネル右上の ×、Esc キー、またはパネル外の地図を押します",
    "打開「更多」、查詢、亮點、車站看板或列車這些面板，或進放空模式時，觀看設定會自動收起來讓位。「更多」裡留下的是資訊、分享、語言這類其他設定。": "「その他」「調べる」「注目」、駅の案内、列車パネルを開いたり、鑑賞モードに入ったりすると、表示設定は自動で閉じて場所を空けます。「その他」には、情報、共有、言語などのほかの設定が残ります。",
    "觀": "表示",
    "跟車時拖地圖、回到列車": "追跡中に地図を動かす・列車へ戻る",
    "跟車時地圖會固定在那班車上；想自己拖開看別處，再一鍵回到列車。": "追跡中は地図がその列車に固定されます。地図を動かして別の場所を見ても、ワンタップで列車に戻れます。",
    "桌面：直接拖動地圖就會解鎖，可以自由瀏覽，右下角的鎖頭鈕變成紅色「回到列車」；按一下就回到置中跟隨": "デスクトップ：地図をドラッグするとロックが外れて自由に見られ、右下の鍵ボタンが赤い「列車へ戻る」に変わります。押すと列車を中央に捉える状態に戻ります",
    "手機：地圖右上工具列有一顆「鎖定」鈕。鎖定時可以縮放、旋轉，但地圖固定在列車上；點成「自由」才能隨手拖開，再點一次回到列車": "スマートフォン：地図右上のツールバーに「固定」ボタンがあります。固定中は拡大縮小と回転ができますが、地図は列車に固定されたままです。押して「自由」にすると地図を動かせ、もう一度押すと列車に戻ります",
    "放空模式跟車時，桌面也是用「鎖定／自由」這顆鈕。": "鑑賞モードで追跡しているときは、デスクトップでもこの「固定／自由」ボタンを使います。",
    "鎖": "固定",
    "轉乘：接續班次、接公車與旅程分享": "乗換：接続列車・バス乗換・旅程共有",
    "跟車時，下一站能轉乘什麼、你到站時別的系統還有哪幾班、要不要接公車，都在跟車小卡上。": "追跡中は、次の駅で乗り換えられる路線、到着時点で走っている他の列車、バスへの乗り換えを追跡カードで確認できます。",
    "看小卡「下一站」旁的小標「轉 …」（例如轉台鐵、捷運）；沒有轉乘的站不會出現": "カードの「次の駅」の横にある「乗換」ラベルを見ます（例：台鉄、メトロ）。乗換のない駅には表示されません",
    "小標下面標著「你到站時」的那一列點一下展開：最近兩班接續車的時刻、往哪、剩幾分；想盯一班就點那一列釘選，要取消按「取消釘選」": "ラベルの下の「到着時点」の行を押して開くと、直近の接続列車 2 本の時刻・行き先・残り分数が表示されます。行を押すとその列車を固定でき、「固定を解除」で戻せます",
    "要接公車：按小卡上的「接公車」，在「轉乘站」選哪一站下車轉公車，按「開始轉乘助手」；之後剩 15 分、5 分與到站時各查一次公車到站": "バスに乗り換えるには、カードの「バスに乗り換える」を押し、「乗換駅」で降りる駅を選んで「乗換アシスタントを開始」を押します。到着まで 15 分、5 分、到着時の 3 回だけバスの到着情報を確認します",
    "要讓接你的人看進度：助手卡上按「分享這段旅程」，選分享多久（30 分鐘到 12 小時）、要不要「連同我的即時位置」，按「建立分享連結」；分享中時，助手卡的按鈕會變成「分享中・管理」，按「停止分享並刪除」就收回": "迎えに来る人に進み具合を見せるには、アシスタントカードの「この旅程を共有」を押し、共有する時間（30 分〜12 時間）と「現在地も共有」の有無を選んで「共有リンクを作成」を押します。共有中はボタンが「共有中・管理」に変わり、「共有を停止して削除」で取り消せます",
    "接續班次用的是表定時刻、沒算站內步行，也只涵蓋有逐班時刻的系統（台鐵、高鐵、林鐵、機捷、高捷），北捷與台中捷運沒有。「接公車」只出現在台鐵、高鐵、林鐵的跟車小卡上，而且前方還有可選的轉乘站時才會有。": "接続列車は時刻表どおりの時刻で、駅構内の歩行時間は含みません。列車ごとの時刻表がある系統（台鉄、高鉄、阿里山森林鉄道、桃園空港MRT、高雄メトロ）だけが対象で、台北メトロと台中メトロは対象外です。「バスに乗り換える」は台鉄・高鉄・阿里山森林鉄道の追跡カードで、前方にまだ選べる乗換駅があるときだけ表示されます。",
    "轉": "乗換",
    "跟車小卡裡的更多細項": "追跡カードのそのほかの情報",
    "跟著一班車時，除了下一站與誤點，列車卡還有逐站時刻表、全程速度曲線，有官方資料時還能看到台鐵月台、高鐵自由座與北捷、機捷的車廂擁擠度。": "列車を追跡中は、次の駅や遅延のほかに、駅ごとの時刻表と全区間の速度グラフを見られます。公式データがあれば、台鉄のホーム、高鉄の自由席、台北メトロと桃園空港MRTの車両混雑度も表示されます。",
    "桌面：跟車時地圖下方有這班車的列車卡，標題列右邊的「曲線 ▴」「時刻表 ▾」可以各自展開或收起；手機：點一下跟車小卡，從底下滑出「列車」面板（點上緣把手可放大），時刻表常駐展開": "デスクトップ：追跡中は地図の下に列車カードが表示され、見出し右側の「グラフ ▴」「時刻表 ▾」でそれぞれ開閉できます。スマートフォン：追跡カードを押すと下から列車パネルが出ます（上端のハンドルを押すと大きくなります）。時刻表は常に開いています",
    "時刻表是這班車逐站的到離站時間；點任一站那一列，時間軸會跳到「到站前半分鐘」，要回到真實時間按「現在」": "時刻表には駅ごとの到着・出発時刻が並びます。駅の行を押すと、時間軸が到着の 30 秒前に移動します。実時刻に戻るには「現在」を押します",
    "台鐵車：有官方月台資料時，卡上會多一行「月台 N」；沒有資料的班次就不會出現": "台鉄：公式のホーム情報があるときは、カードに「N番線」が表示されます。情報のない列車には表示されません",
    "高鐵車：有官方當日自由座公告時，標題列下面會多一排小方塊（一格一節車廂），自由座那幾節會標出來，並寫成「自由座 N–M 車」": "高鉄：その日の自由席の公式案内があるときは、見出しの下に小さな四角が 1 両ごとに並び、自由席の車両が強調されて「自由席 N–M号車」と表示されます",
    "北捷：跟車卡上有「車廂擁擠度」，有官方逐節資料時一節一格、顏色表示鬆緊；沒有資料的路線寫「此路線未提供擁擠度」": "台北メトロ：追跡カードに「車両混雑度」があり、公式の車両別データがあると 1 両ごとに混み具合が色で表示されます。データのない路線には「この路線は混雑度の提供なし」と表示されます",
    "機捷：對得上官方列車時，跟車卡同樣有「車廂擁擠度」，四節車廂各一格；對不上時這一列不出現": "桃園空港MRT：公式の列車と照合できたときは、追跡カードに同じく「車両混雑度」が表示され、4 両それぞれ 1 マスです。照合できないときはこの行は表示されません",
    "月台只在時間停在「現在」、1× 播放時顯示；自由座是官方當日公告，不是即時擁擠度；擁擠度只有北捷與機捷有，其他捷運系統的卡上沒有這一列。": "ホームは、時刻が「現在」で 1× 再生のときだけ表示されます。自由席はその日の公式案内で、リアルタイムの混雑度ではありません。混雑度は台北メトロと桃園空港MRTだけで、ほかのメトロには表示されません。",
    "卡": "カード",
    "營運公告：通阻與災害提醒": "運行情報：運休・遅延と災害のお知らせ",
    "有營運通阻公告或災害提醒時，畫面上會多一個提示，點開看影響哪些路線、什麼時候。平常沒有公告就什麼都不會出現。": "運行に支障が出る公式情報や災害情報があるときは、画面に表示が出ます。開くと影響する路線と時間を確認できます。情報がないときは何も表示されません。",
    "手機看頂端多出的 ⚠ 鈕；桌面看地圖右上角出現的橫幅（多則時會寫「等 N 則」）": "スマートフォンは上部に現れる ⚠ ボタン、デスクトップは地図右上に現れるバナーを見ます（複数あるときは「ほか N 件」と表示）",
    "點 ⚠ 或橫幅的「詳情 ▾」，展開每一則的時間、影響路線與來源": "⚠ またはバナーの「詳細 ▾」を押すと、各情報の時間・影響路線・出典が開きます",
    "桌面橫幅右邊的 × 是「這批公告本次不再跳出」，有新公告才會再出現；手機的 ⚠ 一直在，隨時可以再點開。你正在跟的車行經受影響路線時，跟車小卡也會多一行警示": "デスクトップのバナー右の × は「この情報を今回は再表示しない」の意味で、新しい情報があるときだけまた表示されます。スマートフォンの ⚠ は残り、いつでも開き直せます。追跡中の列車が影響路線を通るときは、追跡カードにも警告が 1 行出ます",
    "公告來自交通部 TDX 的營運通阻資料，平時約每 5 分鐘更新；標著「本站觀測」的是軌島自己從資料看出的狀況（例如大面積誤點、訊號中斷），不是官方公告。": "お知らせは交通部 TDX の運行情報で、通常は約 5 分ごとに更新されます。「軌島による観測」と付いたものは、軌島自身がデータから検出した状況（例：広範囲の遅延、信号の途絶）で、公式の情報ではありません。",
    "立體列車：開關、編組與大小": "3D 列車：オン／オフ・編成・大きさ",
    "放大到街區附近，列車會變成立體車廂沿著軌道跑；這一組設定管它的樣子。": "街区まで拡大すると、列車が立体の車両になって線路を走ります。この設定で見え方を調整します。",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「列車」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「列車」を選ぶ",
    "「立體列車」開／關；「列車編組」選「完整編組」（依車型或路線標準的節數，缺當班資料時改顯示三節）或「三節示意」；「列車大小」選「Q 版」（放大成三節，遠看也清楚）、「容易辨認」（遠看加寬車身）或「原始比例」": "「3D 列車」で立体表示のオン／オフ。「列車編成」は「全編成」（車種や路線の標準の両数。当該列車のデータがないときは 3 両）か「3 両イメージ」。「列車の大きさ」は「デフォルメ」（大きな3両で描き、遠くからでも見やすい）、「見やすく」（遠景で車幅を広げる）か「元の縮尺」",
    "「顯示列車」選「全部近景」或「只看選取」（只畫你正在跟的那班）；「列車光環」是列車四周的光暈，「列車方向箭頭」標出行進方向，各自可以開關": "「列車表示」は「近景の全列車」か「選択した列車」（追跡中の 1 本だけ描画）。「列車の光」は列車の周りの光、「列車の進行方向」は進む向きを示す矢印で、それぞれオン／オフできます",
    "「立體列車編號」打開後，拉近換成立體列車時，車次與終點的牌子仍掛在車頭上方；車頭出了畫面，牌子會停在看得到的那節車廂。點牌子就能跟車": "「3D 列車の番号」をオンにすると、拡大して 3D 列車に切り替わっても、列車番号と行き先の札が先頭車の上に残ります。先頭車が画面の外に出ると、札は見えている車両に移ります。札を押すと追跡できます",
    "電腦跑不順時，網頁會自動切回平面並提示一次；要再試就回到這裡打開「立體列車」。放空模式不管「顯示列車」怎麼選，都顯示全部。": "パソコンの動作が重いと、ページは自動で平面表示に戻り、一度だけ知らせます。もう一度試すには、ここで「3D 列車」をオンにします。鑑賞モードでは「列車表示」の設定にかかわらず全列車を表示します。",
    "車": "車両",
    "車站與地標 3D 導覽": "駅とランドマークの 3D 案内",
    "挑一座做好立體模型的車站或地標，地圖直接飛過去、傾斜到適合欣賞的角度。": "立体モデルのある駅やランドマークを選ぶと、地図がそこへ移動し、見やすい角度に傾きます。",
    "手機按底部「查詢」，在「去哪裡」第一排挑一處；桌面點右上的搜尋框，下拉裡也有同一排": "スマートフォンは下部の「調べる」を開き、「行き先」の1列目から1か所を選びます。デスクトップは右上の検索欄をクリックすると、ドロップダウンにも同じ列があります",
    "也可以直接搜尋名字，例如「臺北車站」「101」，從下拉的「地點」那組挑": "名前で検索することもできます。例えば「台北駅」や「101」と入力し、ドロップダウンの「場所」グループから選びます",
    "點下去畫面會提示「正在看：○○」；立體列車是關的也會自動打開": "タップすると「表示中：場所名」と知らせます。3D 列車がオフでも自動でオンになります",
    "模型是外觀示意，不是精確的建築圖；只有清單裡的車站與地標有。": "モデルは外観のイメージで、正確な建築図ではありません。リストにある駅とランドマークだけが対象です。",
    "導": "案内",
    "語言與台南歷史重播": "言語と台南の過去の運行再生",
    "介面可以切成繁中、英文、日文、韓文；「更多」裡也收著台南地面鐵道的兩場歷史重播。": "表示は繁体字中国語・英語・日本語・韓国語に切り替えられます。「その他」には、台南の地上鉄道の過去の運行を再生する 2 つの項目もあります。",
    "手機按底部「更多」、桌面按下方工具列的「☰ 更多」": "スマートフォンは下部の「その他」、デスクトップはツールバーの「☰ その他」を押す",
    "「語言」那一列點「繁中」「EN」「日本語」「한국어」其中一個，介面文字就換過去": "「言語」の行で「繁中」「EN」「日本語」「한국어」のどれかを押すと、表示がその言語に切り替わります",
    "要看台南地面鐵道的歷史重播，同一個「更多」裡往下找「台南地面鐵道・歷史重播」與「臺南地面鐵道最後一天・歷史重播」，點下去會開到另一個頁面": "台南の地上鉄道の過去の運行は、同じ「その他」を下へたどり「台南の地上鉄道・過去の運行を再生」と「台南の地上鉄道・最終日の運行を再生」を押すと、別のページが開きます",
    "語言切換只換介面文字，不用重新整理；選擇會記在這台裝置上。": "言語の切り替えで変わるのは画面の文字だけで、再読み込みは不要です。選んだ言語はこの端末に記憶されます。",
    "語": "言語",
    "地圖風格：明、暗、衛星、地景": "地図スタイル：明色・ダーク・衛星・風景",
    "同一張地圖可以換底：亮色或暗色的一般地圖、衛星照片，或帶地形與建築的「地景」。": "同じ地図で下地を切り替えられます。明るい・暗い通常地図、衛星写真、地形と建物のある「風景」。",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「地圖」，找到「地圖風格」": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「地図」を選び「地図スタイル」を探す",
    "四選一：「明」「暗」「衛星」「地景」（手機與平板上的地景標著 Beta）": "4 つから選びます：「明色」「ダーク」「衛星」「風景」（スマートフォンとタブレットでは風景に Beta の表示があります）",
    "選「地景」會自動把地圖傾斜、打開 3D 建築，地形預設是起伏；要把地圖放平，到「視角」分頁把「地圖視角」選「俯視」": "「風景」を選ぶと地図が自動で傾き、3D 建物がオンになり、地形は起伏がオンの状態になります。地図を平らに戻すには、「視点」タブで「地図の視点」を「真上から」にします",
    "同一頁的「地形」選「起伏試驗」，地表會跟著山勢起伏（只是地表顯示，不是實測的軌道高度）；「透視顯示」選「透視」，建築與地下的列車會半透明，選「實體」就都不透明；「日夜光影」打開後，光線跟著畫面上的時間走，傾斜地圖時看得到天空": "同じタブの「地形」を「起伏（試験）」にすると、地表が山の起伏に沿います（地表の表示だけで、実測の線路の高さではありません）。「透視表示」を「透視」にすると建物と地下の列車が半透明になり、「実体」ではすべて不透明になります。「昼夜の光」をオンにすると、光が画面上の時刻に合わせて変わり、地図を傾けると空が見えます",
    "衛星圖資載不進來時，「衛星」選不到；拉太近時衛星影像可能沒有那麼清晰的圖資。地景的「地形」與「透視顯示」、衛星的「透視顯示」，都和一般地圖分開記住。": "衛星画像を読み込めないときは「衛星」を選べません。拡大しすぎると、衛星画像の細かさが足りない場合があります。「風景」の「地形」と「透視表示」、「衛星」の「透視表示」は、通常地図とは別に記憶されます。",
    "要找公車站牌：輸入站牌名（至少兩個字），下拉會多一區「公車站牌」；點一個就打開站牌卡，看每條路線下一班幾分，每 30 秒自動更新，沒有即時資料就直接寫「無即時資料」": "バス停を探すには、停留所名を 2 文字以上入力します。候補に「バス停」の欄が増え、選ぶと停留所カードが開いて、路線ごとの次のバスまでの分数を表示します。30 秒ごとに更新され、リアルタイム情報がないときは「リアルタイム情報なし」と表示します",
    "想看一天裡什麼時候車最多：桌面往下捲，地圖下方有「全日同時運行列車數」圖；手機按「更多」→「全日班次走勢」展開。在「全／台／高」畫面點圖上任一處，時間就跳到那個時刻": "一日のうちいつ列車が多いかを見るには、デスクトップは地図の下にある「一日の運行列車数」グラフを見ます。スマートフォンは「その他」→「一日の運行本数」を開きます。「全／台鉄／高鉄」の画面でグラフを押すと、その時刻に移動します",
    "點圖會離開「現在」，按「現在」就回來；只有「全／台／高」畫面的圖點得動。": "グラフを押すと「現在」から離れます。「現在」を押すと戻れます。グラフが反応するのは「全／台鉄／高鉄」の画面だけです。",
    "清單裡有一列「○○鐵道活動」（週末或連假時會寫上那段期間的名稱），尾巴寫著有幾場；點下去會在新分頁打開活動頁。手機也可以從「更多」→「週末鐵道活動」進去": "リストには、週末や連休などの期間名と「鉄道イベント」を並べた行があり、末尾に件数が出ます。押すとイベントページが新しいタブで開きます。スマートフォンは「その他」→「週末の鉄道イベント」からも開けます",
    "放空模式選「跟車」、又開著立體列車時，鏡頭角度可以在觀看設定「視角」裡的「賞車視角」換成「側拍」或「環繞」": "鑑賞モードで「追跡」を選び 3D 列車がオンのときは、表示設定の「視点」にある「列車鑑賞の視点」で、カメラの角度を「側面」か「周回」に変えられます",
    "手機按地圖右上的「觀看」、桌面用地圖右側的直欄，點「視角」→「地圖視角」選「傾斜」就會傾斜地圖（會一併打開 3D 建築），選「俯視」回到平視": "スマートフォンは地図右上の「表示」、デスクトップは地図右側の縦列から「視点」→「地図の視点」で「斜めから」を選ぶと地図が傾き（3D 建物も同時にオン）、「真上から」で平面に戻ります",
    "有軌島通行證時，跟車小卡上會多一顆「行程分享」：選目的站，產生一條會自己更新的連結，對方打開就看得到列車位置與預計到站時刻，但不會分享你的位置。": "軌島パスがあると、追跡カードに「旅程共有」ボタンが加わります。目的駅を選ぶと自動で更新されるリンクができ、相手は列車の位置と到着予定時刻を見られますが、あなたの現在地は共有されません。",
    "這是觀看設定——按右上的 × 或點面板外就收起來": "これは表示設定です。右上の ×、またはパネルの外を押すと閉じます"
  });

  // 手動策展公告(index.html 的 CURATED_NOTICES):標題／內文／系統名經 t(變數) 查表,不是字面 t('…'),
  // 由 check_i18n.mjs 的「手動公告」那條守——還在顯示窗內的每一則都要有 en/ja。
  Object.assign(messages.en, {
    '信義東延段 8/30 14 時通車:淡水信義線新增終點站廣慈/奉天宮': 'Xinyi east extension in service from 30 Aug, 14:00: Guangci/Fengtian Temple is the new Tamsui-Xinyi Line terminus',
    '淡水信義線營運端點由象山延伸至廣慈/奉天宮站,8 月 30 日 13 時 50 分開放旅客進站、14 時發出首班列車。地圖上這一站與新路段我已經先畫出來,線形取自 OSM;官方即時到站資料要等通車後才會帶到這一站,在那之前這一段不會有列車、車站倒數也還沒有,通車後會自動跟上。8 月 30 日至 9 月 28 日行經新通車區間(象山站至廣慈/奉天宮站)不計票價。以官方公告為準。': 'The Tamsui-Xinyi Line terminus extends from Xiangshan to Guangci/Fengtian Temple. Passengers could enter from 13:50 on 30 August, and the first train left at 14:00. I drew the new station and track on the map ahead of time, using the OSM alignment. Official live arrival data only covers this station once the line is open, so until opening this section shows no trains and no station countdowns; after that it updates automatically. Travel through the new section (Xiangshan to Guangci/Fengtian Temple) is free from 30 August to 28 September. Always follow the operator’s official notice.',
    '三鶯線 9/1 起正式收費,免費試營運結束': 'Sanying Line fares apply from 1 Sep; the free trial period has ended',
    '三鶯線自 9 月 1 日起正式收費營運,票價採階梯費率,起程 20 元、最高 35 元;同步發售每卡 60 元的「三鶯線一日票」,限購票當日營業時間內不限次數進出三鶯線各站。正式營運的首末班官方已經公布:兩端點首班 06:00、末班 00:00,與試營運時段相同,地圖上這條線照這個時段推算。以官方公告為準。': 'The Sanying Line has charged fares since 1 September, on a distance-based scale from NT$20 to NT$35. A NT$60 Sanying Line day pass is also on sale, allowing unlimited entries at all Sanying Line stations during operating hours on the day of purchase. The official first and last trains for regular service have been announced: 06:00 and 00:00 from both terminals, the same hours as the trial period, and the map runs this line within those hours. Always follow the operator’s official notice.',
    '新北捷運三鶯線': 'New Taipei Metro Sanying Line',
  });
  Object.assign(messages.ja, {
    '信義東延段 8/30 14 時通車:淡水信義線新增終點站廣慈/奉天宮': '信義線東延伸区間 8/30 14時開業：淡水信義線の新しい終点は廣慈/奉天宮',
    '淡水信義線營運端點由象山延伸至廣慈/奉天宮站,8 月 30 日 13 時 50 分開放旅客進站、14 時發出首班列車。地圖上這一站與新路段我已經先畫出來,線形取自 OSM;官方即時到站資料要等通車後才會帶到這一站,在那之前這一段不會有列車、車站倒數也還沒有,通車後會自動跟上。8 月 30 日至 9 月 28 日行經新通車區間(象山站至廣慈/奉天宮站)不計票價。以官方公告為準。': '淡水信義線の終点が象山から廣慈/奉天宮駅まで延びました。8月30日13時50分に駅への入場が始まり、14時に始発列車が出発しました。新駅と新しい線路は事前に地図へ描いており、線形はOSMのものを使っています。公式のリアルタイム到着情報は開業後にこの駅へ届くため、開業まではこの区間に列車も駅のカウントダウンも表示されず、開業後は自動的に反映されます。8月30日から9月28日まで、新区間（象山駅〜廣慈/奉天宮駅）を通る乗車は運賃無料です。実際の運行は公式情報をご確認ください。',
    '三鶯線 9/1 起正式收費,免費試營運結束': '三鶯線は9/1から運賃徴収開始、無料の試運転営業は終了',
    '三鶯線自 9 月 1 日起正式收費營運,票價採階梯費率,起程 20 元、最高 35 元;同步發售每卡 60 元的「三鶯線一日票」,限購票當日營業時間內不限次數進出三鶯線各站。正式營運的首末班官方已經公布:兩端點首班 06:00、末班 00:00,與試營運時段相同,地圖上這條線照這個時段推算。以官方公告為準。': '三鶯線は9月1日から正式に運賃を徴収しています。運賃は距離制で、初乗り20元、最高35元です。1枚60元の「三鶯線1日乗車券」も販売しており、購入当日の営業時間内は三鶯線の各駅に何度でも出入りできます。正式営業の始発・終電は公式に発表済みで、両端の駅とも始発06:00、終電00:00と試運転営業の時間帯と同じです。地図上のこの路線もこの時間帯で推定しています。実際の運行は公式情報をご確認ください。',
    '新北捷運三鶯線': '新北メトロ三鶯線',
  });
  // 頁尾「資料來源與授權」的兩條公車來源(9/11 公車站牌資料層上線時加的,當時沒有 en/ja)。署名與授權名照原文保留。
  Object.assign(messages.en, {
    '全臺公車站牌名冊與非臺北市的到站預估介接交通部運輸資料流通服務平臺（TDX；Bus/Station、Bus/EstimatedTimeOfArrival），依 TDX《資料授權利用條款》使用': 'The island-wide bus stop list and arrival estimates outside Taipei City come from the Transport Data eXchange (TDX) of the Ministry of Transportation and Communications (Bus/Station, Bus/EstimatedTimeOfArrival), used under the TDX data licensing terms.',
    '北市公車': 'Taipei buses',
    '臺北市公車的站牌、路線與到站預估取自臺北市政府交通局公共運輸處「臺北市公車動態資訊」（tcgbusfs.blob.core.windows.net/blobbus 之 GetEstimateTime／GetStop／GetRoute），依「政府資料開放授權條款－第1版」使用': 'Taipei City bus stops, routes and arrival estimates come from the Public Transportation Office, Department of Transportation, Taipei City Government (Taipei City Bus Dynamic Information: GetEstimateTime, GetStop and GetRoute at tcgbusfs.blob.core.windows.net/blobbus), used under Taiwan’s Open Government Data Licence, version 1.0.',
  });
  Object.assign(messages.ja, {
    '全臺公車站牌名冊與非臺北市的到站預估介接交通部運輸資料流通服務平臺（TDX；Bus/Station、Bus/EstimatedTimeOfArrival），依 TDX《資料授權利用條款》使用': '全国のバス停一覧と台北市以外の到着予測は交通部運輸資料流通服務平臺（TDX；Bus/Station、Bus/EstimatedTimeOfArrival）から取得し、TDX の《資料授權利用條款》に基づき利用しています。',
    '北市公車': '台北市バス',
    '臺北市公車的站牌、路線與到站預估取自臺北市政府交通局公共運輸處「臺北市公車動態資訊」（tcgbusfs.blob.core.windows.net/blobbus 之 GetEstimateTime／GetStop／GetRoute），依「政府資料開放授權條款－第1版」使用': '台北市バスのバス停・路線・到着予測は台北市政府交通局公共運輸処「臺北市公車動態資訊」（tcgbusfs.blob.core.windows.net/blobbus の GetEstimateTime／GetStop／GetRoute）から取得し、台湾政府資料開放ライセンス第1版に基づき利用しています。',
  });

  Object.assign(messages.en, {
    '桌面小工具的發車看板：大尺寸一次列出五班並分北上南下，每列都有開車時刻與準點誤點；也可以改成主要顯示發車時刻':'The large departure board widget lists five trains, split into northbound and southbound, with a departure time and on-time status on every row. You can also switch the widget to show the departure time first.',
    '捷運列車的車廂擁擠度不會再整批消失一輪：官方擁擠度偶爾抓不到時改用剛才那一份，最多兩分鐘，超過就留白（謝謝網友回報）': 'Car-by-car crowding on metro trains no longer disappears for a whole refresh: when the official crowding feed is briefly unavailable, the reading from moments earlier is reused for up to two minutes, and after that the space is left blank. Thanks to the reader who reported it.',
    '桌面小工具：方向與目的站多了「不指定」，選過也能改回來；捷運看板的方向只列所選車站開得到的終點。Android 補齊到七種尺寸，捷運與火車都有大張卡片，5 欄手機會佔滿五格（謝謝網友回報）': 'Home screen widgets: direction and destination now offer "Any", so a choice can be undone, and the metro board only lists directions reachable from the chosen station. Android now has all seven sizes, with large cards for both metro and rail, and fills all five columns on 5-column phones. Thanks to the readers who reported it.',
    '車站看板的誤點標示放大加粗，一眼就看得出這班晚了幾分（謝謝網友回報）': 'The delay tag on the station board is bigger and bolder, so you can see at a glance how many minutes a train is late. Thanks to the reader who reported it.',
    '臺北、臺南、花蓮三個台鐵站先試行公車轉乘：到站後可查現在幾分鐘有車，再點一路看車牌、位置、還差幾站與擁擠度；也能直接開 Google 地圖走到路邊站牌': 'Bus transfers are now in pilot at Taipei, Tainan and Hualien TRA stations. Check live arrivals after reaching the station, then open a route for plate numbers, positions, stop progress and occupancy when available, or walk to the correct roadside stop with Google Maps.',
    '公車轉乘從三站擴到全臺台鐵營運站：到站後可按需查附近公車，再看車牌、位置、還差幾站與擁擠度；偏遠站若 600 公尺內沒有站牌也會直接說明': 'Bus transfers now cover active TRA passenger stations across Taiwan. After arriving, check nearby buses on demand, then open a route for plate numbers, positions, stop progress and occupancy when available. Remote stations with no indexed stop within 600 m say so directly.',
    '公車轉乘從三站擴到全臺台鐵營運站：到站後可按需查附近公車，再看車牌、位置、還差幾站與擁擠度；偏遠站若 600 公尺內沒有站牌也會直接說明，查詢失敗則只顯示可重試的說明': 'Bus transfers now cover active TRA passenger stations across Taiwan. After arriving, check nearby buses on demand, then open a route for plate numbers, positions, stop progress and occupancy when available. Remote stations with no indexed stop within 600 m say so directly, while failed queries show only a retryable explanation.',
    '登入失敗訊息不再重複兩行；Android 的 Google 登入多了自動退路（謝謝網友回報）': 'Sign-in error messages no longer appear twice, and Google sign-in on Android now falls back to another method automatically. Thanks to the reader who reported it.',
    "按下「我上車了」之後，再去點一班還沒發車的車，時鐘不會再被撥走（謝謝網友回報）": "After you tap I am on board, tapping a train that has not departed yet no longer winds the clock away from now. Thanks to the rider who reported it.",
    "英文與日文的手機頂列，左上角的軌島牌裝不下時會自己讓位，分組切換鈕留在畫面內": "On phones in English and Japanese, the Rail Island plate in the top left gives way when it does not fit, so the group tabs stay on screen.",
    "手機地圖右下角的版權資訊不會再折成一大塊蓋住速度調整鈕：改成貼著底緣一整條、放不下的部分橫向可捲，授權連結一個都沒少，仍然看得到也點得到。切到衛星影像時字串較長，原本折成四行最嚴重，現在一樣是一條（謝謝網友回報）": "The map attribution at the bottom right of the phone map sits on a single line along the bottom edge, scrolling sideways when it does not fit, instead of wrapping into a block over the speed control. Every licence link is still there and still tappable. In satellite mode the text is longer, and it stays on one line there too. (Thanks to the reader who reported this.)",
    '捷運信義東延段 8/30 14 時通車，淡水信義線終點由象山延伸到廣慈/奉天宮站。地圖上這一站與新路段已經先畫好，官方即時到站資料要等通車後才會帶到這一站，在那之前這一段不會有列車，通車後會自動跟上；8/30 至 9/28 行經新通車區間不計票價': 'The Xinyi east extension opens at 14:00 on 30 August, giving the Tamsui–Xinyi line a new terminus one stop beyond Xiangshan. The station and the new stretch of track are already drawn on the map, but official live arrival data only starts once the line opens, so no trains run there until then. Travel through the new section is free from 30 August to 28 September.',
    '英文與日文現在也會即時更新最愛、今日台鐵、誤點履歷、帳號同步、Google 清單匯入、分享與「追蹤這站」；並補上災害監看、捷運終點、點選列車／車站、成就說明，以及 iPhone 即時動態與小工具，官方活動只有中文時則標示「中文原文」': 'English and Japanese now update favourites, Today’s TRA, delay history, account sync, Google list imports, sharing and Track this station immediately. Hazard monitoring, metro destinations, train/station pickers, achievement descriptions, iPhone Live Activities and widgets are also covered; Chinese-only official events are labelled as source text.',
    '英文與日文現在也會即時更新最愛、今日台鐵、誤點履歷、帳號同步、Google 清單匯入、分享與「追蹤這站」；並補上災害監看、捷運終點、點選列車／車站、成就說明、顯示與字級、所在地鏡頭，以及 iPhone 即時動態與小工具，官方活動只有中文時則標示「中文原文」': 'English and Japanese now update favourites, Today’s TRA, delay history, account sync, Google list imports, sharing and Track this station immediately. Hazard monitoring, metro destinations, train/station pickers, achievement descriptions, display and text size, the location camera, iPhone Live Activities and widgets are also covered; Chinese-only official events are labelled as source text.',
    '網站版重新開啟北捷統一時間軸：地圖列車、車站預告與點選跟隨會使用同一份身分與軌跡；每次更新也會檢查軌跡內部，若列車在五秒內跨過半站以上，會先留在原位重新銜接，不把瞬間跳位送到畫面。Core 連線失敗或單線資料不完整時，仍會自動退回原本模式': 'The website now uses the unified Taipei Metro timeline by default, so map trains, station forecasts and following share one identity and trajectory. A train that would cross more than half a station within five seconds is held for safe reconnection, while Core or line-level failures still fall back automatically.',
    '英文與日文再補齊品牌介紹、使用說明、特色車站與列車、觀光列車圖鑑，以及旅程護照和成就；外語版更新紀錄保留最近八筆精簡內容，較早歷史改用主題摘要': 'English and Japanese now cover the brand story, help guide, featured stations and trains, tourist-train gallery, Journey Passport and achievements. Other languages show eight concise recent updates plus earlier topic summaries.',
    "更新完跳出的「更新了什麼」現在會用你正在使用的語言：英文與日文各有整段自己的文案，不會再看到標著「中文原文」的中文說明": "The What's new sheet shown after an update now appears in the language you are using: English and Japanese each have their own full text, so Chinese notes labelled as source text no longer show up.",
    "桌面小工具的發車看板也標出北上／南下：Android 從零補上方向三角，兩個平台的三角一起放大，顏色換成台鐵官方的北上藍、南下綠": "Home screen departure widgets now mark northbound and southbound on every row: Android gains direction arrows for the first time, and on both platforms the arrows are larger and use TRA’s official blue for northbound and green for southbound.",
    "衛星影像模式下放大縮小會閃一下底色的問題真的修好了：8/30 只是把墊底的顏色調得像衛星影像，換色治標沒治本。現在底下永遠墊著一層真的衛星影像，開衛星時就把全台先抓好，縮放時露出來的是影像不是色塊": "The satellite basemap no longer flashes a flat colour while you zoom. The 8/30 attempt only tinted the backdrop to match the imagery, which was a cosmetic patch. Real satellite imagery is now kept permanently underneath, pre-loaded for the whole of Taiwan when you switch satellite on, so any gap shows imagery instead of a colour block.",
    "車站看板的欄位對齊修好：倒數變成「即將進站」那幾列，原本會把時刻與擁擠度往左推、整張板看起來歪歪的，現在倒數與時刻兩欄逐板等寬，每一列都對齊。另外台鐵臺北車站不再多出一顆「臺北-環島」——那是環島之星繞完一圈的官方終點站碼，其實就是臺北站，現在併成一顆，手機小工具的車站清單也一起併": "Station board columns line up again. Rows whose countdown reads Arriving used to push the time and crowding columns to the left, tilting the whole board; the countdown and time columns are now measured per board so every row aligns. Taipei Main also no longer shows a second Taipei-Loop station: that is the official station code for where the Formosa Express finishes its loop, and it is the same station, so it is merged — including the phone widget station list.",
    "衛星影像模式下放大縮小時，畫面會有一瞬間整片變成深綠色（Android 手機上特別明顯）；墊在底下的顏色改成貼齊實際衛星影像，現在幾乎看不出來": "In satellite mode, zooming in or out briefly turned the whole screen dark green (most noticeable on Android phones). The colour underneath the imagery now matches the real satellite view, so the gap is barely visible.",
    '新北投與小碧潭支線的車一發車就從地圖上消失，現在會照官方到站時間走完兩站': 'Trains on the Xinbeitou and Xiaobitan branches used to vanish from the map the moment they departed. They now run the two stations following the official arrival times.',
    '開啟網站變快了：三十幾份路網與班表資料從一份一份載改成同時下載，重新造訪也不再重抓沒變動的檔案': 'Opening the site is much faster: the thirty-odd route and timetable files now download at the same time instead of one after another, and revisits no longer re-fetch files that have not changed.',
    '車廂擁擠度改成逐車對照：忠孝復興這種兩線共站不會再把板南線的擁擠度掛到文湖線上，認不出是哪一台車就留白不猜；三種車站看板現在都會顯示擁擠度，不會再切換一次就整片消失，鎖屏的等車卡也一起改。即時模型暫時缺這個系統的資料時，車站看板不再整片變成「此時段無停靠班次」，會自動退回官方倒數或班表。即時資料中斷的提示也改成照實說：分不出是官方端還是本站或你的網路時，不再一律寫成臺北捷運訊號中斷': 'Carriage crowding is now matched train by train: at interchanges like Zhongxiao Fuxing, crowding from a Bannan line train no longer appears on the Wenhu line row, and any row we cannot match to a specific train is left blank instead of guessed. All three station board views now show crowding, so it no longer vanishes when the board switches source, and the lock screen wait card was changed to match. When the live model is temporarily missing data for a system, the station board no longer collapses to “No departures in this period” — it falls back to the official countdown or the timetable. Outage notices are more honest too: when we cannot tell whether the cause is the operator, our own service or your connection, we no longer say that the Taipei Metro signal is down.',
    '東部幹線的急彎改照官方核定速限行駛：宜蘭線新馬那個半徑 306 公尺的彎（2018 年出軌事故現場）普悠瑪 75、太魯閣 85、其他列車 65，北迴線和仁一帶非傾斜式列車 115。到站時刻完全不變——彎道慢下來的時間由同一段的其他部分吸收；時刻表太緊而做不到時，維持原本的畫法': 'Sharp curves on the eastern lines now run at the officially posted speed limits: at the 306 m radius curve by Xinma on the Yilan Line (site of the 2018 derailment) Puyuma runs at 75, Taroko at 85 and other trains at 65 km/h; non-tilting trains run at 115 km/h around Heren on the North Link Line. Arrival times are unchanged — the time lost through a curve is absorbed by the rest of the same run; where the timetable is too tight for that, the previous motion is kept.',
    '新增繁中、English、日本語切換：車站與路線名稱、列車跟隨、來車看板、設定、營運提醒、通行證，以及隱私權政策與服務條款會一起切換；選過的語言也會記住': 'Added Traditional Chinese, English and Japanese switching across station and route names, train following, arrival boards, settings, service alerts, the Pass, privacy policy and terms. Your choice is remembered.',
    '放空模式的背景音樂重新整理過：曲目從 29 首增加到 57 首，分成 Afloat、Midnight stories、Moonlake、Rainy day、Star & Neon、peaceful piano 六組不同氛圍': 'Ambient-mode music grew from 29 to 57 tracks across six moods: Afloat, Midnight stories, Moonlake, Rainy day, Star & Neon and peaceful piano.',
    '高鐵台中車站 9/7 至 9/10 軌道大修、三鶯線 9/1 起正式收費，兩則公告已放上通知列；同時更新安坑、淡海輕軌與高雄捷運班表': 'Two operating notices added: THSR\'s southbound platform track at Taichung is under major track renewal with a 70 km/h limit all day from 7 to 10 September, so train T333 departs Changhua 2-4 minutes late and trains T565 and T567 use the west platform instead; the New Taipei Metro Sanying line starts charging fares on 1 September, from NT$20 up to NT$35, with a NT$60 one-day pass (first and last train times after the trial period have not been announced, so the line still runs on the trial timetable here). Ankeng LRT, Danhai LRT and Kaohsiung Metro timetables were refreshed at the same time.',
    '台鐵即時資料中斷時會明講：時鐘旁出現「中斷」並寫明資料停在幾點，今日台鐵動態也會註明暫時無法跟車': 'When TRA live data is interrupted, the clock now shows “Interrupted” with the last update time, and today’s service notice explains that following is temporarily unavailable.',
    '等車卡修好「點了卻沒出現」：從桌面的捷運小工具點一下，現在會直接把卡片開起來，不用先打開軌島——點完馬上鎖屏、之後一直沒回 App，鎖定畫面上照樣會有那張卡（以前必須等你回到 App 才補得開，人沒回來那一次點擊就沒了）；萬一真的開不成，回到 App 時仍會自動補開，也不會再先空等二十秒。另外兩種也一起修好：動過播放速度或拖過時刻尺之後再追蹤，會自動把時間帶回「現在」再開卡，不會再誤說「這一站現在沒有官方班次資訊」；已經結束的舊卡不再被當成還在追蹤，按鈕不會變成「結束追蹤」害你白點一次。萬一系統遲遲沒有回應，也會明白告訴你再點一次，不會停在那裡沒反應。下次 App 更新生效': 'Fixed wait cards opened from the metro widget: they now start immediately, recover on returning to the app, reset the timeline to now, ignore ended cards and show a clear retry message if the system does not respond. Available in the next app update.',
    '台鐵列車經過不停靠的小站時，會有一瞬間停在站上、下一瞬間往前跳出去——車速愈快跳得愈遠，自強、太魯閣這類最快的車一次跳將近二十公尺。現在通過那一刻改成連續移動，不再停頓也不再跳。順手修掉另一個少見的狀況：頁面開著跨過午夜、再切換一次系統時，同編號的車會沿用前一天那班的誤點，最遠會把車畫到六公里外': 'TRA trains now move continuously through non-stop stations instead of pausing and jumping. Switching systems after midnight also no longer reuses the previous day’s delay for a train with the same number.',
    '不同城市恰好同名的捷運站不再共用同一張看板：台北與台中的「市政府」現在只會顯示各自系統的路線與班次，其他跨系統同名站也一併分開': 'Metro stations with the same name in different cities no longer share an arrival board; each now shows only its own system’s lines and services.',
    '北捷即時動畫正式換成同一套時間軸：地圖上的車、站台預告與點選跟隨現在會對到同一班車；官方資料更新時不會整批跳位或交換身分，後車在站外也不會貼到前車 100 公尺內。忠孝復興這類多條路線共用的車站，到站資訊會核對那班車實際屬於哪條線，確認不了就只顯示時刻、不亂標。若某條路線的即時資料忽然變少或不完整，只有那條線會自動退回原本模式，其餘照常': 'Taipei Metro map positions, station forecasts and following now share one timeline and train identity. Interchange arrivals verify the correct line, while incomplete live data falls back only on the affected line.',
    '{n} 分鐘': '{n} min',
    '藍皮解憂號': 'Breezy Blue',
    '南迴線臺東—枋寮的觀光列車：柴電機車牽引的復古藍皮客車，全台最後可開窗、無空調的普快車廂。沿途貼著太平洋與中央山脈尾稜跑，2021 年整修後以觀光列車之姿復駛。': 'A South Link tourist train from Taitung to Fangliao, formed of heritage blue coaches with opening windows and no air conditioning. It returned in 2021 after restoration.',
    '南迴線枋寮—臺東的觀光列車：柴電機車牽引的復古藍皮客車，全台最後可開窗、無空調的普快車廂。沿途貼著太平洋與中央山脈尾稜跑，2021 年整修後以觀光列車之姿復駛。': 'A South Link tourist train from Fangliao to Taitung, formed of heritage blue coaches with opening windows and no air conditioning. It returned in 2021 after restoration.',
    'DR1000 型柴油客車': 'DR1000 diesel railcar',
    '1998 年起投入的冷氣柴油客車，自帶柴油引擎、不靠電車線，專跑平溪、深澳、集集與內灣（竹中以南）等未電氣化支線。': 'Air-conditioned diesel railcars introduced in 1998 for non-electrified branches including Pingxi, Shen’ao, Jiji and the southern Neiwan Line.',
    '藍皮普快': 'Blue ordinary train', '無空調、可開窗的傳統客車，全台碩果僅存的普快車體。': 'Traditional non-air-conditioned coaches with opening windows, the last ordinary-train coaches of their kind in Taiwan.',
    '太魯閣自強號': 'Taroko Express', 'TEMU1000 型傾斜式電聯車，過彎不必大幅減速，主跑東部幹線。': 'TEMU1000 tilting EMU, primarily used on the eastern main line.',
    '普悠瑪自強號': 'Puyuma Express', 'TEMU2000 型傾斜式電聯車，2013 年起投入東部幹線。': 'TEMU2000 tilting EMU, serving the eastern main line since 2013.',
    'PP 自強號': 'PP Tze-Chiang', 'E1000 型推拉式自強號，前後機車頭一推一拉。': 'A push–pull intercity train with a locomotive at each end.',
    'EMU3000 新自強': 'EMU3000 Tze-Chiang', '2021 年起投入的日立製城際電聯車，安靜平穩；多數班次有「騰雲座艙」商務車廂（特仕車編組除外）。': 'A quiet, smooth Hitachi intercity EMU introduced in 2021. Most services have the Tengyun business cabin (except the special-edition sets).',
    '柴聯自強號': 'Diesel Tze-Chiang', 'DR2800／2900／3100 型柴油電聯車，不吃電、非電化區間也能跑。': 'DR2800, 2900 and 3100 diesel multiple units that can run beyond electrified lines.',
    '自強號': 'Tze-Chiang Limited Express', '台鐵最高等級的城際列車。': 'TRA’s highest-category intercity train.',
    '機車牽引的傳統對號快車，橘黃塗裝，1970 年登場，班次已越來越少。': 'A traditional locomotive-hauled reserved train introduced in 1970, now increasingly rare.',
    '復興號': 'Fu-Hsing Express', '藍白塗裝的傳統對號列車。': 'A traditional blue-and-white reserved-seat train.',
    '跳站停靠的快速通勤電聯車。': 'A fast commuter EMU that skips smaller stations.', '站站皆停的通勤電聯車。': 'A commuter EMU stopping at every station.', '機車牽引的傳統對號列車。': 'A traditional locomotive-hauled reserved-seat train.',
    '阿里山號': 'Alishan Express', '762mm 窄軌登山鐵路的主力列車，由柴油機車與阿里山號客車編成，自海拔 30 公尺的嘉義爬升至 2,216 公尺的阿里山——途中螺旋繞行獨立山三圈半，再以之字形折返「碰壁」而上。': 'The main 762 mm narrow-gauge mountain train climbs from Chiayi at 30 m to Alishan at 2,216 m, circling Duli Mountain three and a half times before negotiating switchbacks.',
    '森里號': 'Evi Train', '2027 年元旦上路的新列車，每天一往返，行駛嘉義與阿里山之間；中途停北門、竹崎、交力坪、奮起湖、二萬平，全車對號、不賣站票。': 'A new train entering service on 1 January 2027, making one round trip a day between Chiayi and Alishan. It calls at Beimen, Zhuqi, Jiaoliping, Fenqihu and Erwanping; all seats are reserved and no standing tickets are sold.',
    '沼平線': 'Zhaoping Line', '阿里山站到沼平站 1.3 公里的園區支線，單程約 6 分鐘；站旁沼平公園種了約 600 株櫻花，是阿里山賞櫻密度最高的區域。': 'A 1.3 km, six-minute park branch from Alishan to Zhaoping, beside a park with around 600 cherry trees.',
    '神木線': 'Sacred Tree Line', '阿里山站到神木站的園區支線，單程約 7 分鐘；神木站海拔 2,138 公尺，下車即達巨木群棧道，可步行親近香林神木與千年紅檜巨木群。': 'A seven-minute park branch to Sacred Tree station at 2,138 m, beside the giant-tree boardwalks.',
    '祝山線': 'Zhushan Line', '專為看日出而生的支線，從阿里山站經對高岳爬上 6.25 公里外、海拔 2,451 公尺的祝山車站——全台海拔最高的火車站；觀日列車每天隨日出時刻開行。': 'A 6.25 km sunrise line to Zhushan at 2,451 m, Taiwan’s highest railway station; departures change with sunrise time.',
    '身障友善座位': 'Accessible seating', '可帶自行車（兩鐵）': 'Bicycles accepted', '親子車廂': 'Family car', '團體專開列車': 'Chartered group train', '附掛郵政／行包車廂': 'Mail or baggage car'
  });
  Object.assign(messages.ja, {
    '桌面小工具的發車看板：大尺寸一次列出五班並分北上南下，每列都有開車時刻與準點誤點；也可以改成主要顯示發車時刻': '大きい発車標ウィジェットは、上り・下りに分けて 5 本を表示し、各行に発車時刻と定時・遅延を表示します。発車時刻を大きく表示する設定も追加しました。',
    '捷運列車的車廂擁擠度不會再整批消失一輪：官方擁擠度偶爾抓不到時改用剛才那一份，最多兩分鐘，超過就留白（謝謝網友回報）': '地下鉄の車両ごとの混雑度が、更新のたびにまとめて消えることがなくなりました。公式の混雑度データが一時的に取得できないときは直前の値を最大 2 分まで使い、それを過ぎた場合は表示しません(ご報告ありがとうございます)。',
    '桌面小工具：方向與目的站多了「不指定」，選過也能改回來；捷運看板的方向只列所選車站開得到的終點。Android 補齊到七種尺寸，捷運與火車都有大張卡片，5 欄手機會佔滿五格（謝謝網友回報）': 'ホーム画面ウィジェット:方向と目的地に「指定なし」が加わり、選んだ後でも戻せるようになりました。地下鉄の発車標は選んだ駅から行ける方面だけを表示します。Android は 7 種類のサイズを揃え、地下鉄と鉄道の両方に大きいカードを追加、5 列の端末では 5 列いっぱいに使います(ご報告ありがとうございます)。',
    '車站看板的誤點標示放大加粗，一眼就看得出這班晚了幾分（謝謝網友回報）': '駅の発車標の遅延表示を大きく太くし、何分遅れているか一目でわかるようにしました(ご報告ありがとうございます)。',
    '臺北、臺南、花蓮三個台鐵站先試行公車轉乘：到站後可查現在幾分鐘有車，再點一路看車牌、位置、還差幾站與擁擠度；也能直接開 Google 地圖走到路邊站牌': '台北・台南・花蓮の台湾鉄路3駅でバス乗換の試行を開始しました。駅到着後に現在の到着予測を確認し、路線を開くと提供されている場合は車両番号、位置、あと何停留所か、混雑度を確認できます。Google マップで正しい道路沿いのバス停まで歩けます。',
    '公車轉乘從三站擴到全臺台鐵營運站：到站後可按需查附近公車，再看車牌、位置、還差幾站與擁擠度；偏遠站若 600 公尺內沒有站牌也會直接說明': 'バス乗換を3駅から台湾全土の台湾鉄路旅客駅へ拡大しました。到着後に周辺のバスを必要な時だけ照会し、路線を開くと車両番号、位置、あと何停留所か、提供地域では混雑度も確認できます。600m以内に索引済みのバス停がない駅は、その旨を明記します。',
    '公車轉乘從三站擴到全臺台鐵營運站：到站後可按需查附近公車，再看車牌、位置、還差幾站與擁擠度；偏遠站若 600 公尺內沒有站牌也會直接說明，查詢失敗則只顯示可重試的說明': 'バス乗換を3駅から台湾全土の台湾鉄路旅客駅へ拡大しました。到着後に周辺のバスを必要な時だけ照会し、路線を開くと車両番号、位置、あと何停留所か、提供地域では混雑度も確認できます。600m以内に索引済みのバス停がない駅はその旨を明記し、照会失敗時は再試行できる案内だけを表示します。',
    '登入失敗訊息不再重複兩行；Android 的 Google 登入多了自動退路（謝謝網友回報）': 'ログインエラーの表示が二重にならなくなり、Android の Google ログインは別の方式へ自動的に切り替わるようになりました。ご報告ありがとうございます。',
    "按下「我上車了」之後，再去點一班還沒發車的車，時鐘不會再被撥走（謝謝網友回報）": "「乗車しました」を押した後に、まだ発車していない列車をタップしても時計が現在からずれなくなりました。ご報告ありがとうございます。",
    "英文與日文的手機頂列，左上角的軌島牌裝不下時會自己讓位，分組切換鈕留在畫面內": "英語・日本語のスマートフォン表示では、左上の軌島プレートが収まらないときに自ら幅を譲り、グループ切り替えタブが画面内に収まります。",
    "手機地圖右下角的版權資訊不會再折成一大塊蓋住速度調整鈕：改成貼著底緣一整條、放不下的部分橫向可捲，授權連結一個都沒少，仍然看得到也點得到。切到衛星影像時字串較長，原本折成四行最嚴重，現在一樣是一條（謝謝網友回報）": "スマートフォンの地図右下の著作権表示を、下端に沿った一行にしました。収まらない部分は横にスクロールし、速度調整ボタンを覆うブロックにはなりません。ライセンスのリンクは一つも欠けておらず、表示もタップもできます。衛星画像モードでは文字列が長くなりますが、そこでも一行のままです。（ご報告いただいた方に感謝します。）",
    '捷運信義東延段 8/30 14 時通車，淡水信義線終點由象山延伸到廣慈/奉天宮站。地圖上這一站與新路段已經先畫好，官方即時到站資料要等通車後才會帶到這一站，在那之前這一段不會有列車，通車後會自動跟上；8/30 至 9/28 行經新通車區間不計票價': '8月30日14時に信義線東延伸区間が開業し、淡水信義線の終点が象山から廣慈/奉天宮駅へ延びます。地図には新駅と新しい線路をすでに描いていますが、公式のリアルタイム到着情報は開業後から届くため、それまでこの区間に列車は走りません。8月30日から9月28日まで、新区間を通る乗車は運賃無料です。',
    '英文與日文現在也會即時更新最愛、今日台鐵、誤點履歷、帳號同步、Google 清單匯入、分享與「追蹤這站」；並補上災害監看、捷運終點、點選列車／車站、成就說明，以及 iPhone 即時動態與小工具，官方活動只有中文時則標示「中文原文」': '英語・日本語で、お気に入り、本日の台湾鉄路、遅延履歴、アカウント同期、Googleリスト読み込み、共有、「この駅を追跡」もすぐ切り替わるようになりました。災害監視、メトロの行先、列車／駅の選択表示、実績の説明、iPhoneのライブアクティビティとウィジェットにも対応し、中国語だけの公式イベントは原文であることを明記します。',
    '英文與日文現在也會即時更新最愛、今日台鐵、誤點履歷、帳號同步、Google 清單匯入、分享與「追蹤這站」；並補上災害監看、捷運終點、點選列車／車站、成就說明、顯示與字級、所在地鏡頭，以及 iPhone 即時動態與小工具，官方活動只有中文時則標示「中文原文」': '英語・日本語で、お気に入り、本日の台湾鉄路、遅延履歴、アカウント同期、Googleリスト読み込み、共有、「この駅を追跡」もすぐ切り替わるようになりました。災害監視、メトロの行先、列車／駅の選択表示、実績の説明、表示と文字サイズ、現在地カメラ、iPhoneのライブアクティビティとウィジェットにも対応し、中国語だけの公式イベントは原文であることを明記します。',
    '網站版重新開啟北捷統一時間軸：地圖列車、車站預告與點選跟隨會使用同一份身分與軌跡；每次更新也會檢查軌跡內部，若列車在五秒內跨過半站以上，會先留在原位重新銜接，不把瞬間跳位送到畫面。Core 連線失敗或單線資料不完整時，仍會自動退回原本模式': 'Web版で台北メトロの統一タイムラインを標準で再開し、地図・駅予告・追跡が同じ列車IDと軌跡を使うようになりました。5秒以内に半駅以上飛ぶ軌跡はその場で保持して再接続し、Coreや路線単位の異常時は従来方式へ自動退避します。',
    '英文與日文再補齊品牌介紹、使用說明、特色車站與列車、觀光列車圖鑑，以及旅程護照和成就；外語版更新紀錄保留最近八筆精簡內容，較早歷史改用主題摘要': '英語・日本語でブランド紹介、使い方、特色駅・列車、観光列車図鑑、旅程パスポート、実績を追加しました。最近8件は簡潔に翻訳し、以前の履歴はテーマ別にまとめています。',
    "更新完跳出的「更新了什麼」現在會用你正在使用的語言：英文與日文各有整段自己的文案，不會再看到標著「中文原文」的中文說明": "アップデート後に表示される「更新内容」が、お使いの言語で表示されるようになりました。英語と日本語にはそれぞれ専用の文章があり、「中国語の原文」と付いた中国語の説明は表示されなくなります。",
    "桌面小工具的發車看板也標出北上／南下：Android 從零補上方向三角，兩個平台的三角一起放大，顏色換成台鐵官方的北上藍、南下綠": "ホーム画面の発車ウィジェットでも各行に上り／下りを表示：Android に方向の三角を新たに追加し、両プラットフォームとも三角を大きくして、台鉄公式の「上り＝青・下り＝緑」に変更しました。",
    "衛星影像模式下放大縮小會閃一下底色的問題真的修好了：8/30 只是把墊底的顏色調得像衛星影像，換色治標沒治本。現在底下永遠墊著一層真的衛星影像，開衛星時就把全台先抓好，縮放時露出來的是影像不是色塊": "衛星画像モードでの拡大・縮小時に下地の色が一瞬見える問題を本当に修正しました。8/30 の対応は下地の色を衛星画像に近づけただけの応急処置でした。現在は本物の衛星画像を常に下に敷き、衛星に切り替えた時点で台湾全域分を先読みするため、隙間に見えるのは色ではなく画像です。",
    "車站看板的欄位對齊修好：倒數變成「即將進站」那幾列，原本會把時刻與擁擠度往左推、整張板看起來歪歪的，現在倒數與時刻兩欄逐板等寬，每一列都對齊。另外台鐵臺北車站不再多出一顆「臺北-環島」——那是環島之星繞完一圈的官方終點站碼，其實就是臺北站，現在併成一顆，手機小工具的車站清單也一起併": "駅発車標の桁がそろうようになりました。カウントダウンが「まもなく到着」になる行が時刻と混雑度を左に押し出し、表全体が傾いて見えていました。カウントダウンと時刻の 2 列は表ごとに最大幅を測ってそろえます。台北駅に「臺北-環島」がもう 1 つ出ることもなくなりました（環島之星が一周を終える地点の公式駅コードで、同じ台北駅です）。ウィジェットの駅一覧も同様です。",
    "衛星影像模式下放大縮小時，畫面會有一瞬間整片變成深綠色（Android 手機上特別明顯）；墊在底下的顏色改成貼齊實際衛星影像，現在幾乎看不出來": "衛星画像モードで拡大・縮小した瞬間、画面全体が濃い緑色になっていました（Android端末で特に目立ちました）。下地の色を実際の衛星画像に合わせたため、ほとんど分からなくなりました。",
    '新北投與小碧潭支線的車一發車就從地圖上消失，現在會照官方到站時間走完兩站': '新北投支線と小碧潭支線の列車が、発車した途端に地図から消えていました。現在は公式の到着時刻に合わせて 2 駅間を走ります。',
    '開啟網站變快了：三十幾份路網與班表資料從一份一份載改成同時下載，重新造訪也不再重抓沒變動的檔案': 'サイトの起動が大幅に速くなりました：30 余りの路線・時刻表データを 1 件ずつではなく同時に読み込むようにし、再訪時は変更のないファイルを取得し直さないようにしました。',
    '車廂擁擠度改成逐車對照：忠孝復興這種兩線共站不會再把板南線的擁擠度掛到文湖線上，認不出是哪一台車就留白不猜；三種車站看板現在都會顯示擁擠度，不會再切換一次就整片消失，鎖屏的等車卡也一起改。即時模型暫時缺這個系統的資料時，車站看板不再整片變成「此時段無停靠班次」，會自動退回官方倒數或班表。即時資料中斷的提示也改成照實說：分不出是官方端還是本站或你的網路時，不再一律寫成臺北捷運訊號中斷': '車両混雑度を列車ごとに照合するようにしました：忠孝復興のような乗換駅で板南線の混雑度が文湖線の行に表示されることはなくなり、どの列車か特定できない行は推測せず空欄にします。3 種類の駅発車案内すべてで混雑度を表示するため、表示元が切り替わっても消えなくなり、ロック画面の待ち時間カードも同じ方式に変更しました。リアルタイムモデルにその路線網のデータが一時的に無い場合でも、駅発車案内が「この時間帯に停車する列車はありません」一色になることはなくなり、公式カウントダウンまたは時刻表に自動的に戻ります。リアルタイム情報中断の案内も実態に合わせ、事業者側・当サイト・お使いの回線のどれが原因か判別できない場合は「台北MRTの信号中断」とは表示しません。',
    '東部幹線的急彎改照官方核定速限行駛：宜蘭線新馬那個半徑 306 公尺的彎（2018 年出軌事故現場）普悠瑪 75、太魯閣 85、其他列車 65，北迴線和仁一帶非傾斜式列車 115。到站時刻完全不變——彎道慢下來的時間由同一段的其他部分吸收；時刻表太緊而做不到時，維持原本的畫法': '東部幹線の急曲線を公式の運転速度制限に合わせて走らせるようにしました。宜蘭線・新馬の半径306メートルの曲線（2018年の脱線事故現場）ではプユマ75キロ、タロコ85キロ、その他の列車65キロ、北廻線・和仁付近では振り子式以外の列車が115キロで走行します。到着時刻は変わりません——曲線で失った時間は同じ運転区間の他の部分で吸収します。時刻に余裕がない場合は従来の動きを維持します。',
    '新增繁中、English、日本語切換：車站與路線名稱、列車跟隨、來車看板、設定、營運提醒、通行證，以及隱私權政策與服務條款會一起切換；選過的語言也會記住': '繁体字中国語・英語・日本語の切替を追加しました。駅・路線名、列車追跡、到着案内、設定、運行情報、パス、プライバシーポリシー、利用規約が切り替わり、選択した言語も保存されます。',
    '放空模式的背景音樂重新整理過：曲目從 29 首增加到 57 首，分成 Afloat、Midnight stories、Moonlake、Rainy day、Star & Neon、peaceful piano 六組不同氛圍': '鑑賞モードのBGMを29曲から57曲へ増やし、Afloat、Midnight stories、Moonlake、Rainy day、Star & Neon、peaceful pianoの6つの雰囲気に分けました。',
    '高鐵台中車站 9/7 至 9/10 軌道大修、三鶯線 9/1 起正式收費，兩則公告已放上通知列；同時更新安坑、淡海輕軌與高雄捷運班表': '運行に関するお知らせを2件追加しました。台湾高鉄の台中駅下り線ホーム軌道は9月7日から10日まで終日70km/h制限の軌道大規模改修が行われ、T333列車は彰化発が2〜4分遅れ、T565・T567列車は西側ホームに変更されます。新北捷運の三鶯線は9月1日から正式に運賃徴収を開始し、初乗り20元・最大35元、60元の1日乗車券も発売されます（正式営業後の始発・終発時刻は未公表のため、本サイトでは試験運行時間のまま推定しています）。あわせて安坑ライトレール・淡海ライトレール・高雄捷運のダイヤを更新しました。',
    '台鐵即時資料中斷時會明講：時鐘旁出現「中斷」並寫明資料停在幾點，今日台鐵動態也會註明暫時無法跟車': '台湾鉄路のリアルタイム情報が途切れた場合、時計の横に「中断」と最終更新時刻を表示し、追跡できないことも案内します。',
    '等車卡修好「點了卻沒出現」：從桌面的捷運小工具點一下，現在會直接把卡片開起來，不用先打開軌島——點完馬上鎖屏、之後一直沒回 App，鎖定畫面上照樣會有那張卡（以前必須等你回到 App 才補得開，人沒回來那一次點擊就沒了）；萬一真的開不成，回到 App 時仍會自動補開，也不會再先空等二十秒。另外兩種也一起修好：動過播放速度或拖過時刻尺之後再追蹤，會自動把時間帶回「現在」再開卡，不會再誤說「這一站現在沒有官方班次資訊」；已經結束的舊卡不再被當成還在追蹤，按鈕不會變成「結束追蹤」害你白點一次。萬一系統遲遲沒有回應，也會明白告訴你再點一次，不會停在那裡沒反應。下次 App 更新生效': 'メトロウィジェットからの列車待ちカードを修正しました。すぐに開始し、App復帰時にも補完し、時刻を現在へ戻し、終了済みカードを除外します。応答がない場合は再試行を案内します。次回App更新で反映されます。',
    '台鐵列車經過不停靠的小站時，會有一瞬間停在站上、下一瞬間往前跳出去——車速愈快跳得愈遠，自強、太魯閣這類最快的車一次跳將近二十公尺。現在通過那一刻改成連續移動，不再停頓也不再跳。順手修掉另一個少見的狀況：頁面開著跨過午夜、再切換一次系統時，同編號的車會沿用前一天那班的誤點，最遠會把車畫到六公里外': '台湾鉄路の通過列車が非停車駅で一瞬止まって跳ぶ現象をなくし、連続して動くようにしました。日付をまたいで路線を切り替えた際、同じ列車番号に前日の遅延を引き継ぐ問題も修正しました。',
    '不同城市恰好同名的捷運站不再共用同一張看板：台北與台中的「市政府」現在只會顯示各自系統的路線與班次，其他跨系統同名站也一併分開': '別の都市にある同名のメトロ駅が同じ到着案内を共有しないようにし、それぞれの路線と列車だけを表示します。',
    '北捷即時動畫正式換成同一套時間軸：地圖上的車、站台預告與點選跟隨現在會對到同一班車；官方資料更新時不會整批跳位或交換身分，後車在站外也不會貼到前車 100 公尺內。忠孝復興這類多條路線共用的車站，到站資訊會核對那班車實際屬於哪條線，確認不了就只顯示時刻、不亂標。若某條路線的即時資料忽然變少或不完整，只有那條線會自動退回原本模式，其餘照常': '台北メトロの地図、駅予告、追跡を同じ時系列と列車識別に統一しました。乗換駅では実際の路線を確認し、不完全なリアルタイム情報は該当路線だけ従来方式へ戻します。',
    '{n} 分鐘': '{n}分',
    '藍皮解憂號': '藍皮解憂号',
    '南迴線臺東—枋寮的觀光列車：柴電機車牽引的復古藍皮客車，全台最後可開窗、無空調的普快車廂。沿途貼著太平洋與中央山脈尾稜跑，2021 年整修後以觀光列車之姿復駛。': '台東から枋寮へ南廻線を走る観光列車です。窓を開けられる非冷房のレトロな藍皮客車をディーゼル機関車が牽引し、2021年に復活しました。',
    '南迴線枋寮—臺東的觀光列車：柴電機車牽引的復古藍皮客車，全台最後可開窗、無空調的普快車廂。沿途貼著太平洋與中央山脈尾稜跑，2021 年整修後以觀光列車之姿復駛。': '枋寮から台東へ南廻線を走る観光列車です。窓を開けられる非冷房のレトロな藍皮客車をディーゼル機関車が牽引し、2021年に復活しました。',
    'DR1000 型柴油客車': 'DR1000型気動車',
    '1998 年起投入的冷氣柴油客車，自帶柴油引擎、不靠電車線，專跑平溪、深澳、集集與內灣（竹中以南）等未電氣化支線。': '1998年から運用する冷房付き気動車で、平渓、深澳、集集、内湾線南部など非電化支線を走ります。',
    '藍皮普快': '藍皮普通列車', '無空調、可開窗的傳統客車，全台碩果僅存的普快車體。': '窓を開けられる非冷房の伝統客車で、台湾に残る最後の普通客車です。',
    '太魯閣自強號': '太魯閣自強号', 'TEMU1000 型傾斜式電聯車，過彎不必大幅減速，主跑東部幹線。': '曲線を高速で通過できるTEMU1000型振子式電車で、主に東部幹線を走ります。',
    '普悠瑪自強號': '普悠瑪自強号', 'TEMU2000 型傾斜式電聯車，2013 年起投入東部幹線。': '2013年から東部幹線で運用するTEMU2000型振子式電車です。',
    'PP 自強號': 'PP自強号', 'E1000 型推拉式自強號，前後機車頭一推一拉。': '編成の前後に機関車を置くプッシュプル式都市間列車です。',
    'EMU3000 新自強': 'EMU3000新自強号', '2021 年起投入的日立製城際電聯車，安靜平穩；多數班次有「騰雲座艙」商務車廂（特仕車編組除外）。': '2021年登場の日立製都市間電車で、静かで滑らかな乗り心地です。多くの列車にビジネスクラス「騰雲座艙」があります（特別仕様編成を除く）。',
    '柴聯自強號': 'ディーゼル自強号', 'DR2800／2900／3100 型柴油電聯車，不吃電、非電化區間也能跑。': 'DR2800・2900・3100型気動車で、非電化区間も走行できます。',
    '自強號': '自強号', '台鐵最高等級的城際列車。': '台湾鉄路で最上位の都市間列車です。',
    '機車牽引的傳統對號快車，橘黃塗裝，1970 年登場，班次已越來越少。': '1970年登場のオレンジ色の機関車牽引指定席列車で、運転本数は減少しています。',
    '復興號': '復興号', '藍白塗裝的傳統對號列車。': '青と白の伝統的な指定席列車です。',
    '跳站停靠的快速通勤電聯車。': '小駅を通過する速達通勤電車です。', '站站皆停的通勤電聯車。': '各駅に停車する通勤電車です。', '機車牽引的傳統對號列車。': '機関車牽引の伝統的な指定席列車です。',
    '阿里山號': '阿里山号', '762mm 窄軌登山鐵路的主力列車，由柴油機車與阿里山號客車編成，自海拔 30 公尺的嘉義爬升至 2,216 公尺的阿里山——途中螺旋繞行獨立山三圈半，再以之字形折返「碰壁」而上。': '762mm狭軌の主力登山列車で、標高30mの嘉義から2,216mの阿里山へ、独立山を3周半してスイッチバックを登ります。',
    '森里號': '森里号', '2027 年元旦上路的新列車，每天一往返，行駛嘉義與阿里山之間；中途停北門、竹崎、交力坪、奮起湖、二萬平，全車對號、不賣站票。': '2027年元日に運行を始める新しい列車。嘉義と阿里山の間を1日1往復し、途中は北門・竹崎・交力坪・奮起湖・二万平に停車。全席指定で立席券の販売はありません。',
    '沼平線': '沼平線', '阿里山站到沼平站 1.3 公里的園區支線，單程約 6 分鐘；站旁沼平公園種了約 600 株櫻花，是阿里山賞櫻密度最高的區域。': '阿里山―沼平間1.3km、約6分の園内支線で、駅前には約600本の桜があります。',
    '神木線': '神木線', '阿里山站到神木站的園區支線，單程約 7 分鐘；神木站海拔 2,138 公尺，下車即達巨木群棧道，可步行親近香林神木與千年紅檜巨木群。': '阿里山から標高2,138mの神木駅へ約7分。駅から巨木群の遊歩道へ歩けます。',
    '祝山線': '祝山線', '專為看日出而生的支線，從阿里山站經對高岳爬上 6.25 公里外、海拔 2,451 公尺的祝山車站——全台海拔最高的火車站；觀日列車每天隨日出時刻開行。': '日の出観賞用の6.25kmの支線で、台湾最高所の祝山駅（標高2,451m）へ向かい、日の出時刻に合わせて運転します。',
    '身障友善座位': 'バリアフリー席', '可帶自行車（兩鐵）': '自転車持込可', '親子車廂': 'ファミリー車両', '團體專開列車': '団体専用列車', '附掛郵政／行包車廂': '郵便・荷物車連結'
  });

  Object.assign(messages.en, {
    '這列車目前沒有可唯一確認的官方身分': 'This train cannot currently be matched to a unique official identity.', '這列車已離開官方即時名冊': 'This train has left the official live roster.',
    '匯入 {n} 個地點': 'Import {n} places', '匯入已勾選地點': 'Import selected places',
    '可匯入 {n}': '{n} ready', '需定位 {n}': '{n} need locations', '海外略過 {n}': '{n} outside Taiwan skipped',
    '跨裝置同步最多保存 {n} 個地點；超過時會保留既有收藏並略過多出的新地點。': 'Cross-device sync stores up to {n} places. Existing favourites are kept when extra new places exceed the limit.',
    '可匯入台灣地點': 'Places in Taiwan ready to import', '也匯入其餘 {n} 個未預覽地點': 'Also import the other {n} places not previewed',
    '為避免手機卡頓，這些地點不逐筆顯示；勾選後會全部納入。': 'These places are not shown one by one to keep phones responsive. Select this to include them all.',
    '查看': 'View', '其餘 {n} 筆預設不匯入；可用上方選項一次納入。': 'The other {n} are excluded by default. Use the option above to include them all.',
    '需要人工定位': 'Need manual locations', '在地圖定位': 'Locate on map', '另有 {n} 筆未列出；可先完成這批再重新匯入。': '{n} more are not shown. Finish this batch, then import again.',
    '這份檔案沒有可匯入的台灣地點。': 'This file has no places in Taiwan that can be imported.',
    '請在地圖上點「{name}」的正確位置；點下後會回到確認畫面': 'Tap the correct map location for “{name}”. You will then return to the confirmation screen.',
    '正在裝置內讀取與解析…': 'Reading and parsing on this device…', '已讀取 {n} 個清單檔案，請確認後再匯入。': 'Read {n} list files. Review them before importing.',
    '已匯入 {n} 個新地點{updated}{skipped}': 'Imported {n} new places{updated}{skipped}', '，更新 {n} 個既有地點': ', updated {n} existing places', '；{n} 個因收藏已滿略過': '; skipped {n} because favourites are full',
    '軌島使用者': 'Rail Island user', '登入與同步目前無法使用。': 'Sign-in and sync are currently unavailable.', '正在讀取登入狀態…': 'Checking sign-in status…',
    '登入後會同步「最愛地點、最愛車站、最愛列車、完乘紀錄」。主題、音量與省電等裝置偏好不會同步。若這台裝置沒有記著別的帳號，首次登入時會把裝置上的訪客資料併入帳號；若這台裝置還記著上一個登入的別的帳號，訪客資料不會自動併入，但仍留在裝置上，不會遺失。': 'Sign in to sync favourite places, stations and trains, plus completed journeys. Device preferences such as theme, volume and power saving do not sync. Guest data is merged on first sign-in unless this device still remembers a different account; in that case it remains safely on the device and is not merged automatically.',
    '使用 Google 登入': 'Sign in with Google', '使用 Apple 登入': 'Sign in with Apple', '先看看軌島通行證有什麼': 'See what the Rail Island Pass includes',
    '沒有跳出 Google 帳號選擇畫面嗎？可以改用另一種方式登入。': 'No Google account picker appeared? You can sign in another way.', '改用另一種方式登入': 'Sign in another way',
    '這台裝置的 Google 登入試了兩種方式都不成功。可以改用上面的「使用 Apple 登入」，它不需要 Google 服務。': 'Google sign-in failed on this device after trying both methods. You can use "Sign in with Apple" above instead — it does not need Google services.',
    'Google 登入只用於軌島帳號，不會因此取得 Google Maps 已儲存清單；清單匯入仍需使用 Google Takeout。': 'Google sign-in is only for your Rail Island account. It does not grant access to Google Maps saved lists; use Google Takeout to import them.',
    '訂閱軌島通行證才會同步': 'Subscribe to the Rail Island Pass to sync', '正在合併這台裝置與雲端資料…': 'Merging this device with cloud data…',
    '上次同步：{time}': 'Last synced: {time}', '尚未完成第一次同步': 'First sync not completed', 'Apple 隱藏電子郵件': 'Apple Hide My Email',
    '跨裝置同步': 'Cross-device sync', '查看通行證': 'View Pass', '立即同步': 'Sync now', '登出': 'Sign out', '刪除帳號與同步資料': 'Delete account and synced data',
    '這台裝置還有訪客紀錄': 'Guest records on this device',
    '有 {n} 筆收藏與完乘紀錄是登入前存的，還沒併進這個帳號。': '{n} saved items and completed rides from before you signed in have not been added to this account yet.',
    '併入這個帳號': 'Add them to this account',
    '訪客紀錄已併入這個帳號': 'Guest records added to this account',
    '併入失敗：這台裝置的儲存空間不足': 'Could not add them: this device is out of storage.',
    '登出會先完成最後同步，再把畫面切回訪客狀態。你的收藏留在這台裝置上，同一個帳號登入就會回來；換別人登入看不到，也不會被合併。要一併清除這台裝置上的收藏，請用下方的「刪除帳號與同步資料」。': 'Signing out completes one last sync, then returns to guest mode. Your favourites remain on this device and return with the same account; another account cannot see or merge them. To remove the device copy too, use “Delete account and synced data” below.',
    '軌島帳號與同步資料已刪除': 'Rail Island account and synced data deleted', '刪除失敗：{error}': 'Delete failed: {error}', '帳': 'Acct',
    '已恢復通行證資格': 'Pass access restored', '自由座 {cars} 車': 'Non-reserved cars {cars}',
    '上榜': 'Ranked', '查看 {train} 次誤點履歷・近 30 天最糟單日全程誤點 {worst} 分、平均 {average} 分、{days} 天有紀錄': 'View train {train} delay history · past 30 days: worst full-route delay {worst} min, average {average} min, {days} days recorded',
    '我的車・準點': 'My trains · Punctuality', '收藏台鐵列車後，這裡會集中列出它們近 30 天的準點表現，通行證訂閱者可完整比較——跟隨列車時點資訊卡的收藏鈕即可收藏。': 'Favourite TRA trains to compare their past 30 days of punctuality here. Pass subscribers see the complete comparison; use the favourite button on a train card while following.',
    '收藏的台鐵列車，近 30 天準點表現一覽・點一列看 90 天履歷': 'Punctuality of favourite TRA trains over 30 days · tap a row for 90-day history',
    '訂閱通行證，集中比較收藏的 {n} 班台鐵車準點表現': 'Subscribe to compare punctuality for {n} favourite TRA trains', '訂閱通行證解鎖我的車': 'Subscribe to unlock My Trains',
    '目前的檢視沒有「{station}」，請切到含該站的分頁再點': '“{station}” is not in the current view. Switch to a tab containing the station and try again.',
    '我的最愛（點擊跟隨）': 'My favourites (tap to follow)', '移除': 'Remove', '我的最愛': 'My favourites',
    '點車站開看板 · 點列車跟隨 · 點地點看附近火車 · × 移除': 'Tap a station for arrivals · tap a train to follow · tap a place for nearby trains · × remove',
    '管理到站提醒': 'Manage arrival reminders', '地點': 'Places', '未命名地點': 'Unnamed place',
    '還沒有收藏——跟隨列車後點資訊卡的收藏鈕收藏列車；打開車站看板點收藏鈕收藏車站；按上面的「＋ 新增地點」在地圖上存地點。': 'No favourites yet. Follow a train and use its card’s favourite button; open a station board to favourite a station; or press + Add place above to store a map place.',
    '完乘達成　<b>{train} 次</b> 抵達終點': 'Journey complete · <b>train {train}</b> reached its terminus', '明星列車　<b>{name}</b> 蓋章！': 'Named Train · <b>{name}</b> stamped!',
    '車種圖鑑　<b>{name}</b> 蓋章！': 'Fleet Gallery · <b>{name}</b> stamped!', '支線行腳　<b>{name}</b> 蓋章！': 'Branch Explorer · <b>{name}</b> stamped!',
    '成就解鎖　<b>{achievement}</b>': 'Achievement unlocked · <b>{achievement}</b>', '今天沒有這一類的班次可搭': 'No services of this type run today.',
    '今天沒有班次': 'No service today', '下一班 {date}': 'Next run {date}', '班表上還有 {dates}': 'Also running {dates}',
    '{date} 前的班表裡都沒有，之後要看官方公告': 'Nothing through {date} in the published timetable; watch for official announcements after that.',
    '{m}/{d}（{weekday}）': '{m}/{d} ({weekday})',
    '還沒有你的位置，先按一次「附近車站」定位': 'Your location is not available yet. Use Nearby stations to locate first.',
    '離「{station}」還有 {distance} 公尺，走近一點再蓋（這站的範圍 {radius} 公尺）': 'You are {distance} m from “{station}”. Move closer to stamp it (station radius: {radius} m).',
    '「{station}」今天已經蓋過章了': '“{station}” has already been stamped today.', '蓋章成功 · {station}{count}': 'Stamp added · {station}{count}', '（第 {n} 次）': ' (visit {n})',
    '你已經在搭乘中了，先下車再上車': 'A ride is already being recorded. End it before boarding again.', '下車站要在上車站後面': 'The destination must come after the boarding station.',
    '開始收集 · {from} → {to}{note}': 'Collection started · {from} → {to}{note}', '（沒定到位置，上車站先算搭過）': ' (location unavailable; boarding station recorded as passed)',
    '{stations} 收進護照': '{stations} added to the Passport', '、': ', ', '{from} → {to} 收集完成，{n} 座站進護照': '{from} → {to} complete; {n} stations added to the Passport',
    '收集完成 · {from} → {to} 共 {n} 座站': 'Collection complete · {from} → {to}, {n} stations', '我下車了 · 訂到 {station}': 'Get off · destination: {station}',
    '搭乘中 · {train} 次': 'Riding · train {train}', '我上車了': 'I’m on board', '這班車已經到終點了': 'This train has reached its terminus.',
    '曾誤點 {n} 分': 'Earlier delay {n} min', '載入逐站歷程…': 'Loading station history…', '暫時讀不到，稍後再試。': 'Temporarily unavailable. Try again later.',
    '重新整理': 'Refresh', '尚無逐站記錄。': 'No station records yet.', '誤點{n}分': '{n} min late', '峰值{n}分': 'Peak {n} min',
    '台鐵即時資料中斷{stopped}，暫時無法從這裡跟車': 'TRA live data is interrupted{stopped}; following from here is temporarily unavailable.', '（停在 {time}）': ' (stopped at {time})',
    '跟這班車 →': 'Follow this train →', '上次成功更新 {time}': 'Last successful update {time}', '今日資料累積中，清晨發車後陸續出現。': 'Today’s data is accumulating and appears after morning departures begin.',
    '今日已觀測 {total} 班・誤點≥5分：目前 {current} 班・今天曾有 {peak} 班': '{total} trains observed today · ≥5 min late: {current} now, {peak} at any time today',
    '資料自今晨起累積，每天重新開始': 'Data accumulates from this morning and resets daily',
    '列車跑起來就會記錄——停靠、交會、待避……': 'Events appear as the train runs—stops, meets, overtakes and more.',
    '停靠 {station}（長時間停車——待避或調度）': 'Stopped at {station} (extended stop—overtake or operations)', '停靠 {station}': 'Stopped at {station}',
    '{kind} {train} 通過——本列車待避禮讓': '{kind} {train} passed—this train waited to let it through', '與 {kind} {train} 交會': 'Met {kind} {train}',
    '近 30 天平均誤點 {average} 分・準點 {rate}%（{days} 天）': '30-day average delay {average} min · {rate}% on time ({days} days)', '誤點履歷 ›': 'Delay history ›', '單日最大誤點 {n} 分': 'Largest single-day delay: {n} min',
    '{date}｜誤點 {n} 分': '{date} | {n} min late', '近 90 天逐日誤點長條圖': 'Daily delays over the past 90 days',
    '週日': 'Sun', '週一': 'Mon', '週二': 'Tue', '週三': 'Wed', '週四': 'Thu', '週五': 'Fri', '週六': 'Sat', '{weekday}平均誤點 {n} 分': '{weekday} average delay: {n} min',
    '誤點履歷': 'Delay history', '平均誤點': 'Average delay', '（分）': '(min)', '準點率': 'On-time rate', '最大誤點': 'Maximum delay', '樣本天數': 'Days sampled',
    '載入誤點履歷…': 'Loading delay history…', '登入並訂閱通行證後，可看台鐵列車近 90 天逐日與週幾誤點履歷。': 'Sign in and subscribe to view 90 days of daily and weekday delay history for TRA trains.',
    '訂閱通行證解鎖完整履歷': 'Subscribe to unlock full history', '暫時無法載入誤點履歷{status}，稍後再試。': 'Delay history is temporarily unavailable{status}. Try again later.',
    '誤點履歷資料累積中，天數足夠後會顯示完整圖表。': 'Delay history is still accumulating. Full charts appear when enough days are available.',
    '近 90 天逐日最終誤點': 'Final daily delay over 90 days', '各週幾平均誤點': 'Average delay by weekday',
    '資料：交通部 TDX 運輸資料流通服務平臺・軌島每日彙整': 'Data: Ministry of Transportation TDX · compiled daily by Rail Island', '統計區間 {range}': 'Period: {range}',
    '解鎖 90 天逐日與週幾誤點統計': 'Unlock 90-day daily and weekday delay statistics',
    '合作': 'Partner', '中文原文': 'Chinese source text', '近期活動（來源中文原文）': 'Recent events (Chinese source text)', '近期活動': 'Recent events',
    '最快一班，全部方向': 'Next train, any direction', '最快一班（全部方向）': 'Next train (all directions)', '開始追蹤 往 {station}': 'Start tracking toward {station}',
    '這一站現在沒有官方班次資訊': 'No official service information is available for this station right now.', '已把時間帶回「現在」才能追蹤這站': 'The timeline was returned to Now so this station can be tracked.',
    '請到 iOS 設定開啟「即時動態」才能顯示等車卡': 'Enable Live Activities in iOS Settings to show a wait card.', '系統沒有回應，請再點一次': 'The system did not respond. Tap again.', '開卡失敗，請稍後再試': 'Could not open the card. Try again later.',
    '已取消預設啟動地點': 'Default start place removed', '已設「{label}」為預設啟動地點': 'Set “{label}” as the default start place', '已設為預設啟動地點': 'Set as default start place',
    '軌島 railisland.tw': 'Rail Island · railisland.tw', '看看這個地點的即時列車動態': 'See live train movements at this place', '分享軌島畫面': 'Share Rail Island view',
    '已複製分享連結': 'Share link copied', '複製這個分享連結：': 'Copy this share link:', '{route}・{kind} {train}——用軌島看我到哪了': '{route} · {kind} {train}—see where I am on Rail Island',
    '{from} → {to}': '{from} → {to}', '軌島行程分享': 'Rail Island journey sharing', '分享行程': 'Share journey', '已複製行程連結': 'Journey link copied', '複製這個行程連結：': 'Copy this journey link:',
    '行程分享': 'Journey sharing', '選你的目的站，產生一個「活的」行程連結——對方看得到列車位置與到站時刻，你不用一直回傳定位。': 'Choose your destination to create a live journey link. The recipient can see the train and arrival time without continuous location sharing.',
    '表定 {time} 到': 'Scheduled arrival {time}', '這班車沒有剩餘停站了（已接近終點），沒辦法再選目的站。': 'This train has no remaining stops and is near its terminus, so a destination cannot be selected.',
    '目的站': 'destination', '查無班次': 'Train not found', '行程已結束': 'Journey ended', '找不到這個行程連結對應的班次': 'No train matches this journey link.', '這個行程連結已過期（非今日班次）': 'This journey link has expired (not a service for today).',
    '{station} · 今日班次已收': '{station} · today’s service has ended', '已到達': 'Arrived', '{station} · {time} 抵達': '{station} · arrived {time}', '追蹤中': 'Tracking',
    '即將抵達目的站': 'Arriving at the destination', '預計 {time} 抵達 · <b>{n} 分</b>': 'Arrives {time} · <b>in {n} min</b>', '你正在搭 {train} 次，先下車再上車': 'You are riding train {train}. End that ride before boarding again.', '你正在搭 {train} 次，要下車嗎？': 'You are riding train {train}. End that ride now?', '{train} 次已過抵達時間，自動幫你下車': 'Train {train} is past its arrival time, so your ride has ended automatically.',
    '已複製帳號': 'Account number copied', '已選取帳號，請按 ⌘C／Ctrl+C 複製': 'Account number selected. Press ⌘C or Ctrl+C to copy.',
    '街道底圖載入異常，列車與路線不受影響。可切換到「衛星」底圖。': 'The street map failed to load; trains and routes are unaffected. You can switch to Satellite.',
    '街道底圖載入異常，列車與路線不受影響。重新整理即可重試。': 'The street map failed to load; trains and routes are unaffected. Refresh to try again.',
    '這台車已超過 30 秒不在即時模型中，已結束跟隨': 'This train has been absent from the live model for over 30 seconds, so following ended.',
    '官方名冊已更新，已結束這台車的跟隨': 'The official roster changed, so following this train ended.',
    '探': 'Go', '今': 'Now', '釘': 'Pin', '平': '×', '軌': '≋', '簡': 'Aa', '票': 'Pass', '衛': 'Sat', '懸': '!', '錄': 'Rec', '校': 'Fix', '章': '✓', '站': 'Stn',
    '底部「亮點」或工具列的「探」': 'Open Highlights at the bottom or use the Highlights button on the toolbar'
    , '用瀏覽器開啟': 'Open in browser', '複製網址': 'Copy URL', '已複製 ✓': 'Copied ✓',
    '貼到 Safari／Chrome 的網址列就能開': 'Paste into the Safari or Chrome address bar to open', '或點角落「⋯」選「以外部瀏覽器開啟」': 'Or tap ⋯ in the corner and choose “Open in external browser”'
    , '不支援的軌島資料格式': 'Unsupported Rail Island data format', '瀏覽器儲存空間不足，無法合併資料': 'Browser storage is full; data could not be merged',
    'ZIP 解壓元件載入失敗': 'Could not load the ZIP extraction component', '無法載入 ZIP 解壓元件；可先解壓縮後改選 CSV 或 GeoJSON': 'Could not load the ZIP extractor. Unzip the archive first, then choose a CSV or GeoJSON file.',
    '清單超過 {n} 筆，請拆成較小檔案再匯入': 'The list has more than {n} entries. Split it into smaller files before importing.', '沒有選擇可讀取的檔案': 'No readable file was selected',
    '檔案超過 25 MB，請在 Google Takeout 選擇較小的分卷大小': 'The file exceeds 25 MB. Choose a smaller archive size in Google Takeout.', '壓縮檔內清單超過 {n} 個，請拆開後分批匯入': 'The archive contains more than {n} lists. Split it and import in batches.',
    '解壓後資料超過 80 MB，為保護手機記憶體已停止讀取': 'Expanded data exceeds 80 MB. Reading stopped to protect phone memory.', '找不到 CSV、JSON 或 GeoJSON 清單': 'No CSV, JSON or GeoJSON lists found',
    '沒有可匯入的地點': 'No places can be imported', '裝置儲存空間不足，這批清單沒有寫入': 'Device storage is full; this batch was not saved', '瀏覽器儲存空間不足，無法保存同步結果': 'Browser storage is full; sync results could not be saved',
    '原生登入沒有回傳可驗證的 ID token': 'Native sign-in did not return a verifiable ID token', '無法刪除伺服器上的帳號資料，請稍後再試；目前帳號尚未刪除': 'Server account data could not be deleted. Try again later; the account has not been deleted.',
    'Apple 重新登入沒有回傳可撤銷的授權憑證': 'Apple reauthentication did not return a revocable authorization credential'
    , '已匯出最近 10 分鐘的捷運診斷': 'Exported the last 10 minutes of metro diagnostics', '有新版可更新　{version}': 'Update available　{version}', '已是最新版　{version}': 'Up to date　{version}',
    '軌島 {version} 已經上架': 'Rail Island {version} is available', '看更新內容': 'What’s new', '前往更新': 'Update now', '軌島 {version} 有什麼新的': 'What’s new in Rail Island {version}', '軌島 {version} 更新了什麼': 'What changed in Rail Island {version}',
    '找不到「{station}」，請手動搜尋車站': 'Could not find “{station}”. Search for the station manually.', '山海號': 'Mountain & Sea', '平原號': 'Plains Explorer'
    , '地點 {n}': 'Place {n}', '無法讀取這份檔案': 'Could not read this file', '無法保存這批清單': 'Could not save this batch',
    '匯': 'Import', '通行證': 'Pass', '軌島帳號': 'Rail Island account', '匯入 Google 已儲存清單': 'Import Google saved lists',
    '從 Google Takeout 選擇「Saved」匯出後，可直接選 ZIP；也支援解壓後的 CSV、JSON 或 GeoJSON。檔案只在這台裝置內解析，不會上傳。': 'Export “Saved” from Google Takeout, then choose the ZIP directly. Extracted CSV, JSON and GeoJSON files are also supported. Files are parsed only on this device and are never uploaded.',
    '選擇檔案後會先預覽，不會立刻寫入收藏。': 'After choosing a file, you can preview it before anything is added to favourites.'
  });

  Object.assign(messages.ja, {
    '這列車目前沒有可唯一確認的官方身分': 'この列車は現在、公式データ上の一意な列車として確認できません。', '這列車已離開官方即時名冊': 'この列車は公式リアルタイム名簿から外れました。',
    '匯入 {n} 個地點': '{n}件の場所を読み込む', '匯入已勾選地點': '選択した場所を読み込む', '可匯入 {n}': '読み込み可 {n}', '需定位 {n}': '位置確認が必要 {n}', '海外略過 {n}': '台湾外を除外 {n}',
    '跨裝置同步最多保存 {n} 個地點；超過時會保留既有收藏並略過多出的新地點。': '端末間同期で保存できる場所は最大{n}件です。上限を超えた場合は既存のお気に入りを残し、新しい超過分を除外します。',
    '可匯入台灣地點': '読み込める台湾の場所', '也匯入其餘 {n} 個未預覽地點': 'プレビューしていない残り{n}件も読み込む', '為避免手機卡頓，這些地點不逐筆顯示；勾選後會全部納入。': 'スマートフォンの負荷を抑えるため個別表示していません。選択するとすべて読み込みます。',
    '查看': '表示', '其餘 {n} 筆預設不匯入；可用上方選項一次納入。': '残り{n}件は初期状態では読み込みません。上の項目から一括で追加できます。', '需要人工定位': '手動で位置確認が必要', '在地圖定位': '地図で指定',
    '另有 {n} 筆未列出；可先完成這批再重新匯入。': 'ほか{n}件は表示していません。この分を完了してから再度読み込めます。', '這份檔案沒有可匯入的台灣地點。': 'このファイルには読み込める台湾の場所がありません。',
    '請在地圖上點「{name}」的正確位置；點下後會回到確認畫面': '地図上で「{name}」の正しい位置をタップしてください。タップ後に確認画面へ戻ります。', '正在裝置內讀取與解析…': 'この端末で読み取り・解析中…',
    '已讀取 {n} 個清單檔案，請確認後再匯入。': '{n}個のリストファイルを読み取りました。確認してから読み込んでください。', '已匯入 {n} 個新地點{updated}{skipped}': '新しい場所を{n}件読み込みました{updated}{skipped}',
    '，更新 {n} 個既有地點': '、既存の{n}件を更新', '；{n} 個因收藏已滿略過': '；お気に入り上限のため{n}件を除外',
    '軌島使用者': '軌島ユーザー', '登入與同步目前無法使用。': 'ログインと同期は現在利用できません。', '正在讀取登入狀態…': 'ログイン状態を確認中…',
    '登入後會同步「最愛地點、最愛車站、最愛列車、完乘紀錄」。主題、音量與省電等裝置偏好不會同步。若這台裝置沒有記著別的帳號，首次登入時會把裝置上的訪客資料併入帳號；若這台裝置還記著上一個登入的別的帳號，訪客資料不會自動併入，但仍留在裝置上，不會遺失。': 'ログインするとお気に入りの場所・駅・列車と完乗記録を同期します。テーマ、音量、省電力など端末設定は同期しません。この端末に別のアカウントが記録されていなければ初回ログイン時にゲストデータを統合します。別のアカウントが残っている場合は自動統合せず、端末内に安全に保持します。',
    '使用 Google 登入': 'Googleでログイン', '使用 Apple 登入': 'Appleでログイン', '先看看軌島通行證有什麼': '軌島パスの内容を見る',
    '沒有跳出 Google 帳號選擇畫面嗎？可以改用另一種方式登入。': 'Google のアカウント選択画面が表示されませんでしたか？別の方法でログインできます。', '改用另一種方式登入': '別の方法でログイン',
    '這台裝置的 Google 登入試了兩種方式都不成功。可以改用上面的「使用 Apple 登入」，它不需要 Google 服務。': 'この端末では Google ログインが 2 つの方法とも失敗しました。上の「Appleでログイン」をご利用ください（Google サービス不要）。',
    'Google 登入只用於軌島帳號，不會因此取得 Google Maps 已儲存清單；清單匯入仍需使用 Google Takeout。': 'Googleログインは軌島アカウントだけに使います。Googleマップの保存済みリストにはアクセスしません。読み込みにはGoogle Takeoutを使用してください。',
    '訂閱軌島通行證才會同步': '軌島パスの購読で同期できます', '正在合併這台裝置與雲端資料…': 'この端末とクラウドのデータを統合中…', '上次同步：{time}': '前回の同期：{time}', '尚未完成第一次同步': '初回同期は未完了です',
    'Apple 隱藏電子郵件': 'Appleのメールを非公開', '跨裝置同步': '端末間同期', '查看通行證': 'パスを見る', '立即同步': '今すぐ同期', '登出': 'ログアウト', '刪除帳號與同步資料': 'アカウントと同期データを削除',
    '這台裝置還有訪客紀錄': 'この端末にゲスト記録があります',
    '有 {n} 筆收藏與完乘紀錄是登入前存的，還沒併進這個帳號。': 'ログイン前に保存したお気に入りと乗車記録が {n} 件、このアカウントに取り込まれていません。',
    '併入這個帳號': 'このアカウントに取り込む',
    '訪客紀錄已併入這個帳號': 'ゲスト記録をこのアカウントに取り込みました',
    '併入失敗：這台裝置的儲存空間不足': '取り込めませんでした：端末の空き容量が足りません。',
    '登出會先完成最後同步，再把畫面切回訪客狀態。你的收藏留在這台裝置上，同一個帳號登入就會回來；換別人登入看不到，也不會被合併。要一併清除這台裝置上的收藏，請用下方的「刪除帳號與同步資料」。': 'ログアウト前に最後の同期を行い、ゲスト表示へ戻ります。お気に入りはこの端末に残り、同じアカウントで戻ります。別のアカウントからは見えず、統合もされません。端末内のお気に入りも消す場合は下の「アカウントと同期データを削除」を使ってください。',
    '軌島帳號與同步資料已刪除': '軌島アカウントと同期データを削除しました', '刪除失敗：{error}': '削除できませんでした：{error}', '帳': 'アカ', '已恢復通行證資格': 'パスの利用資格を復元しました', '自由座 {cars} 車': '自由席 {cars}号車',
    '上榜': 'ランク入り', '查看 {train} 次誤點履歷・近 30 天最糟單日全程誤點 {worst} 分、平均 {average} 分、{days} 天有紀錄': '{train}列車の遅延履歴を見る・過去30日の最大全区間遅延{worst}分、平均{average}分、記録{days}日',
    '我的車・準點': 'お気に入り列車・定時性', '收藏台鐵列車後，這裡會集中列出它們近 30 天的準點表現，通行證訂閱者可完整比較——跟隨列車時點資訊卡的收藏鈕即可收藏。': '台湾鉄路の列車をお気に入りにすると、過去30日の定時性をここで比較できます。完全な比較はパス購読者向けです。追跡中の列車カードから登録できます。',
    '收藏的台鐵列車，近 30 天準點表現一覽・點一列看 90 天履歷': 'お気に入りの台湾鉄路列車の過去30日定時性・行をタップして90日履歴', '訂閱通行證，集中比較收藏的 {n} 班台鐵車準點表現': 'パスを購読してお気に入り{n}列車の定時性を比較', '訂閱通行證解鎖我的車': 'パスを購読してお気に入り列車を利用',
    '目前的檢視沒有「{station}」，請切到含該站的分頁再點': '現在の表示に「{station}」がありません。この駅を含むタブへ切り替えてください。', '我的最愛（點擊跟隨）': 'お気に入り（タップして追跡）', '移除': '削除', '我的最愛': 'お気に入り',
    '點車站開看板 · 點列車跟隨 · 點地點看附近火車 · × 移除': '駅をタップして案内表示・列車をタップして追跡・場所をタップして近くの列車・×で削除', '管理到站提醒': '到着通知を管理', '地點': '場所', '未命名地點': '名称未設定の場所',
    '還沒有收藏——跟隨列車後點資訊卡的收藏鈕收藏列車；打開車站看板點收藏鈕收藏車站；按上面的「＋ 新增地點」在地圖上存地點。': 'お気に入りはまだありません。列車追跡カードや駅案内のお気に入りボタン、上の「＋ 場所を追加」から追加できます。',
    '完乘達成　<b>{train} 次</b> 抵達終點': '完乗達成　<b>{train}列車</b>が終点に到着', '明星列車　<b>{name}</b> 蓋章！': '名物列車　<b>{name}</b> スタンプ獲得！', '車種圖鑑　<b>{name}</b> 蓋章！': '車両図鑑　<b>{name}</b> スタンプ獲得！',
    '支線行腳　<b>{name}</b> 蓋章！': '支線めぐり　<b>{name}</b> スタンプ獲得！', '成就解鎖　<b>{achievement}</b>': '実績解除　<b>{achievement}</b>', '今天沒有這一類的班次可搭': '今日はこの種類の列車がありません。',
    '今天沒有班次': '本日は運行なし', '下一班 {date}': '次の運行 {date}', '班表上還有 {dates}': 'ほかに {dates} も運行',
    '{date} 前的班表裡都沒有，之後要看官方公告': '{date} までの時刻表にはありません。以降は公式のお知らせをご確認ください。',
    '{m}/{d}（{weekday}）': '{m}/{d}（{weekday}）',
    '還沒有你的位置，先按一次「附近車站」定位': '現在地がまだありません。先に「近くの駅」で測位してください。', '離「{station}」還有 {distance} 公尺，走近一點再蓋（這站的範圍 {radius} 公尺）': '「{station}」まであと{distance}mです。近づいてからスタンプしてください（判定範囲{radius}m）。',
    '「{station}」今天已經蓋過章了': '「{station}」は今日すでにスタンプ済みです。', '蓋章成功 · {station}{count}': 'スタンプ獲得・{station}{count}', '（第 {n} 次）': '（{n}回目）',
    '你已經在搭乘中了，先下車再上車': 'すでに乗車記録中です。先に下車してください。', '下車站要在上車站後面': '下車駅は乗車駅より後の駅を選んでください。', '開始收集 · {from} → {to}{note}': '収集開始・{from} → {to}{note}', '（沒定到位置，上車站先算搭過）': '（位置を確認できないため乗車駅は通過として記録）',
    '{stations} 收進護照': '{stations}をパスポートに追加', '、': '、', '{from} → {to} 收集完成，{n} 座站進護照': '{from} → {to}の収集完了、{n}駅をパスポートに追加', '收集完成 · {from} → {to} 共 {n} 座站': '収集完了・{from} → {to}、全{n}駅',
    '我下車了 · 訂到 {station}': '下車する・行先：{station}', '搭乘中 · {train} 次': '乗車中・{train}列車', '我上車了': '乗車する', '這班車已經到終點了': 'この列車は終点に到着しました。',
    '曾誤點 {n} 分': '一時{n}分遅れ', '載入逐站歷程…': '駅ごとの履歴を読み込み中…', '暫時讀不到，稍後再試。': '一時的に取得できません。後でもう一度お試しください。', '重新整理': '更新', '尚無逐站記錄。': '駅ごとの記録はまだありません。',
    '誤點{n}分': '{n}分遅れ', '峰值{n}分': '最大{n}分', '台鐵即時資料中斷{stopped}，暫時無法從這裡跟車': '台湾鉄路のリアルタイム情報が中断{stopped}しているため、ここからの追跡は一時利用できません。', '（停在 {time}）': '（{time}で停止）',
    '跟這班車 →': 'この列車を追跡 →', '上次成功更新 {time}': '最終更新成功 {time}', '今日資料累積中，清晨發車後陸續出現。': '本日のデータを集計中です。早朝の始発後から順次表示されます。', '今日已觀測 {total} 班・誤點≥5分：目前 {current} 班・今天曾有 {peak} 班': '本日{total}列車を観測・5分以上の遅れ：現在{current}列車、本日最大{peak}列車', '資料自今晨起累積，每天重新開始': '今朝から集計し、毎日リセットします',
    '列車跑起來就會記錄——停靠、交會、待避……': '列車が走ると停車・交換・待避などを記録します。', '停靠 {station}（長時間停車——待避或調度）': '{station}に停車（長時間停車―待避または運行調整）', '停靠 {station}': '{station}に停車',
    '{kind} {train} 通過——本列車待避禮讓': '{kind} {train}が通過―この列車は待避', '與 {kind} {train} 交會': '{kind} {train}と交換',
    '近 30 天平均誤點 {average} 分・準點 {rate}%（{days} 天）': '過去30日平均遅延{average}分・定時{rate}%（{days}日）', '誤點履歷 ›': '遅延履歴 ›', '單日最大誤點 {n} 分': '1日の最大遅延{n}分', '{date}｜誤點 {n} 分': '{date}｜{n}分遅れ', '近 90 天逐日誤點長條圖': '過去90日の日別遅延グラフ',
    '週日': '日', '週一': '月', '週二': '火', '週三': '水', '週四': '木', '週五': '金', '週六': '土', '{weekday}平均誤點 {n} 分': '{weekday}曜平均遅延{n}分',
    '誤點履歷': '遅延履歴', '平均誤點': '平均遅延', '（分）': '（分）', '準點率': '定時率', '最大誤點': '最大遅延', '樣本天數': '集計日数', '載入誤點履歷…': '遅延履歴を読み込み中…',
    '登入並訂閱通行證後，可看台鐵列車近 90 天逐日與週幾誤點履歷。': 'ログインしてパスを購読すると、台湾鉄路列車の過去90日の日別・曜日別遅延履歴を確認できます。', '訂閱通行證解鎖完整履歷': 'パスを購読して全履歴を表示', '暫時無法載入誤點履歷{status}，稍後再試。': '遅延履歴を一時取得できません{status}。後でもう一度お試しください。',
    '誤點履歷資料累積中，天數足夠後會顯示完整圖表。': '遅延履歴を蓄積中です。日数が揃うとグラフを表示します。', '近 90 天逐日最終誤點': '過去90日の日別最終遅延', '各週幾平均誤點': '曜日別平均遅延', '資料：交通部 TDX 運輸資料流通服務平臺・軌島每日彙整': 'データ：交通部TDX・軌島が毎日集計', '統計區間 {range}': '集計期間 {range}', '解鎖 90 天逐日與週幾誤點統計': '90日の日別・曜日別遅延統計を解除',
    '合作': '協力', '中文原文': '中国語の原文', '近期活動（來源中文原文）': '最近のイベント（中国語原文）', '近期活動': '最近のイベント', '最快一班，全部方向': '最も早い列車・全方向', '最快一班（全部方向）': '最も早い列車（全方向）', '開始追蹤 往 {station}': '{station}方面の追跡を開始',
    '這一站現在沒有官方班次資訊': 'この駅の公式列車情報は現在ありません。', '已把時間帶回「現在」才能追蹤這站': 'この駅を追跡するため時刻を「現在」に戻しました。', '請到 iOS 設定開啟「即時動態」才能顯示等車卡': '列車待ちカードを表示するにはiOS設定で「ライブアクティビティ」を有効にしてください。', '系統沒有回應，請再點一次': 'システムが応答しませんでした。もう一度タップしてください。', '開卡失敗，請稍後再試': 'カードを開始できませんでした。後でもう一度お試しください。',
    '已取消預設啟動地點': '起動時の場所を解除しました', '已設「{label}」為預設啟動地點': '「{label}」を起動時の場所に設定しました', '已設為預設啟動地點': '起動時の場所に設定しました',
    '軌島 railisland.tw': '軌島 railisland.tw', '看看這個地點的即時列車動態': 'この場所のリアルタイム列車を見る', '分享軌島畫面': '軌島の画面を共有', '已複製分享連結': '共有リンクをコピーしました', '複製這個分享連結：': 'この共有リンクをコピー：',
    '{route}・{kind} {train}——用軌島看我到哪了': '{route}・{kind} {train}―軌島で現在地を見る', '{from} → {to}': '{from} → {to}', '軌島行程分享': '軌島の旅程共有', '分享行程': '旅程を共有', '已複製行程連結': '旅程リンクをコピーしました', '複製這個行程連結：': 'この旅程リンクをコピー：',
    '行程分享': '旅程共有', '選你的目的站，產生一個「活的」行程連結——對方看得到列車位置與到站時刻，你不用一直回傳定位。': '目的駅を選ぶと、列車位置と到着時刻が見えるライブ旅程リンクを作成します。位置情報を送り続ける必要はありません。', '表定 {time} 到': '所定 {time}着', '這班車沒有剩餘停站了（已接近終點），沒辦法再選目的站。': 'この列車は終点に近く、残りの停車駅がないため目的駅を選べません。',
    '目的站': '目的駅', '查無班次': '列車が見つかりません', '行程已結束': '旅程は終了しました', '找不到這個行程連結對應的班次': 'この旅程リンクに対応する列車が見つかりません。', '這個行程連結已過期（非今日班次）': 'この旅程リンクは期限切れです（本日の列車ではありません）。', '{station} · 今日班次已收': '{station}・本日の運転終了', '已到達': '到着済み', '{station} · {time} 抵達': '{station}・{time}着', '追蹤中': '追跡中', '即將抵達目的站': 'まもなく目的駅', '預計 {time} 抵達 · <b>{n} 分</b>': '{time}到着予定・<b>あと{n}分</b>',
    '你正在搭 {train} 次，先下車再上車': '{train}列車に乗車中です。先に下車してください。', '你正在搭 {train} 次，要下車嗎？': '{train}列車に乗車中です。下車しますか？', '{train} 次已過抵達時間，自動幫你下車': '{train}列車の到着時刻を過ぎたため、自動で下車しました。', '已複製帳號': '口座番号をコピーしました', '已選取帳號，請按 ⌘C／Ctrl+C 複製': '口座番号を選択しました。⌘C／Ctrl+Cでコピーしてください。',
    '街道底圖載入異常，列車與路線不受影響。可切換到「衛星」底圖。': '道路地図を読み込めませんが、列車と路線には影響ありません。「衛星」地図へ切り替えられます。', '街道底圖載入異常，列車與路線不受影響。重新整理即可重試。': '道路地図を読み込めませんが、列車と路線には影響ありません。再読み込みで再試行できます。',
    '這台車已超過 30 秒不在即時模型中，已結束跟隨': 'この列車は30秒以上リアルタイムモデルにないため追跡を終了しました。', '官方名冊已更新，已結束這台車的跟隨': '公式名簿が更新されたため、この列車の追跡を終了しました。',
    '探': '見', '今': '今', '釘': 'ピン', '平': '踏', '軌': '軌', '簡': '見', '票': '票', '衛': '衛', '懸': '募', '錄': '録', '校': '補', '章': '章', '站': '駅',
    '底部「亮點」或工具列的「探」': '下部またはツールバーの「見どころ」を開く'
    , '用瀏覽器開啟': 'ブラウザで開く', '複製網址': 'URLをコピー', '已複製 ✓': 'コピー済み ✓',
    '貼到 Safari／Chrome 的網址列就能開': 'Safari／Chromeのアドレス欄に貼り付けて開けます', '或點角落「⋯」選「以外部瀏覽器開啟」': 'または隅の「⋯」から「外部ブラウザで開く」を選択してください'
    , '不支援的軌島資料格式': '対応していない軌島データ形式です', '瀏覽器儲存空間不足，無法合併資料': 'ブラウザの保存容量が不足し、データを統合できません',
    'ZIP 解壓元件載入失敗': 'ZIP展開機能を読み込めませんでした', '無法載入 ZIP 解壓元件；可先解壓縮後改選 CSV 或 GeoJSON': 'ZIP展開機能を読み込めません。先に解凍してCSVまたはGeoJSONを選んでください。',
    '清單超過 {n} 筆，請拆成較小檔案再匯入': 'リストが{n}件を超えています。小さいファイルに分けて読み込んでください。', '沒有選擇可讀取的檔案': '読み込めるファイルが選択されていません',
    '檔案超過 25 MB，請在 Google Takeout 選擇較小的分卷大小': 'ファイルが25MBを超えています。Google Takeoutで小さい分割サイズを選んでください。', '壓縮檔內清單超過 {n} 個，請拆開後分批匯入': '圧縮ファイル内のリストが{n}個を超えています。分割して読み込んでください。',
    '解壓後資料超過 80 MB，為保護手機記憶體已停止讀取': '展開後のデータが80MBを超えたため、端末メモリを保護するため読み込みを停止しました。', '找不到 CSV、JSON 或 GeoJSON 清單': 'CSV、JSON、GeoJSONのリストが見つかりません',
    '沒有可匯入的地點': '読み込める場所がありません', '裝置儲存空間不足，這批清單沒有寫入': '端末の保存容量が不足し、このリストを保存できませんでした', '瀏覽器儲存空間不足，無法保存同步結果': 'ブラウザの保存容量が不足し、同期結果を保存できません',
    '原生登入沒有回傳可驗證的 ID token': 'ネイティブログインから検証可能なIDトークンが返されませんでした', '無法刪除伺服器上的帳號資料，請稍後再試；目前帳號尚未刪除': 'サーバー上のアカウントデータを削除できません。後でもう一度お試しください。アカウントはまだ削除されていません。',
    'Apple 重新登入沒有回傳可撤銷的授權憑證': 'Appleの再ログインから取り消し可能な認証情報が返されませんでした'
    , '已匯出最近 10 分鐘的捷運診斷': '直近10分のメトロ診断情報を書き出しました', '有新版可更新　{version}': '新しい版があります　{version}', '已是最新版　{version}': '最新版です　{version}',
    '軌島 {version} 已經上架': '軌島 {version}を公開しました', '看更新內容': '更新内容を見る', '前往更新': '更新する', '軌島 {version} 有什麼新的': '軌島 {version}の新機能', '軌島 {version} 更新了什麼': '軌島 {version}の更新内容',
    '找不到「{station}」，請手動搜尋車站': '「{station}」が見つかりません。駅を手動で検索してください。', '山海號': '山海号', '平原號': '平原号'
    , '地點 {n}': '場所 {n}', '無法讀取這份檔案': 'このファイルを読み込めません', '無法保存這批清單': 'このリストを保存できません',
    '匯': '読', '通行證': 'パス', '軌島帳號': '軌島アカウント', '匯入 Google 已儲存清單': 'Googleの保存済みリストを読み込む',
    '從 Google Takeout 選擇「Saved」匯出後，可直接選 ZIP；也支援解壓後的 CSV、JSON 或 GeoJSON。檔案只在這台裝置內解析，不會上傳。': 'Google Takeoutで「Saved」を書き出し、ZIPをそのまま選択できます。展開後のCSV、JSON、GeoJSONにも対応します。ファイルはこの端末内だけで解析し、アップロードしません。',
    '選擇檔案後會先預覽，不會立刻寫入收藏。': 'ファイルを選ぶと先にプレビューし、すぐにはお気に入りへ追加しません。'
  });

  window.RAIL_I18N_CONTENT_DATA = {
    en: {

      namedTrains: {
        'blue-train': {
          name: 'Breezy Blue', tags: ['Tourist train', 'Heritage coaches', 'Individual tickets available'],
          story: 'Taiwan’s only heritage blue ordinary coaches still in regular motion preserve hand-opened windows, vintage fans and green seats from the 1960s and 70s. The train follows the 98 km “smile curve” of the South Link Line between ocean and mountains, returning as a tourist service in 2021.'
        },
        haifeng: {
          name: 'Haifeng', tags: ['Tourist train', 'Dessert train', 'Seasonal'],
          story: 'Taiwan’s first dessert sightseeing train is a rebuilt EMU500 in ocean blue and green. Panoramic windows, sea-facing seats and limited-edition pastries are the highlights. In winter it follows the Coast Line between Hsinchu and Taichung; in summer it runs from Nangang to Yilan.'
        },
        shanlan: {
          name: 'Shanlan', tags: ['Tourist train', 'East Rift Valley'],
          story: 'Haifeng’s sister train and Taiwan’s first sightseeing train through the East Rift Valley. Its yellow-green livery, fragrant cabin and wide windows frame rice fields and mountain mist between Hualien and Chishang.'
        },
        mingri: {
          name: 'Future（including Future Dining）', tags: ['Tourist train', 'Luxury', 'Package only'],
          story: 'TRA’s five-star sightseeing flagship pairs a black-and-orange exterior with a cypress-inspired interior. Future Dining serves dishes made with local ingredients; its limited package journeys are reservation only and have no fixed public timetable.'
        },
        star: {
          name: 'Formosa Star Cute Express', tags: ['Tourist train', 'Family friendly', 'Round Taiwan'],
          story: 'Taiwan’s only round-island tourist train completes a circuit in about 13 hours. Today’s Sanrio-themed Cute Express features Pompompurin, Kuromi and My Melody, along with karaoke and a lounge counter.'
        },
        cruise: {
          name: 'Cruise-style Train', tags: ['Travel format'],
          story: 'Not one particular train but a way to travel: services stop for one or two hours so passengers can explore, then reboard for the next destination. TRA has offered these rail day trips since 2008.'
        },
        steam: {
          name: 'Midsummer Formosa（CT273 steam train）', tags: ['Steam train', 'Seasonal', 'Very limited tickets'],
          story: 'A summer-only special hauled by steam locomotive CT273 with six Chu-Kuang coaches through the East Rift Valley. Smoke, whistles and only a handful of annual runs make it a highlight for railway enthusiasts.'
        },
        bike: {
          name: 'Bike-and-Rail Train', tags: ['Bicycles', 'Regular service'],
          story: 'A service that lets cyclists bring bicycles aboard to bridge gaps in a round-island ride. Capacity varies by train, while EMU900 local trains include upright bicycle racks.'
        },
        shanhai: {
          name: 'Shanhai', tags: ['Eastern route · Yilan and Hualien–Taitung', 'Fictional tourist train', 'Runs continuously'],
          story: 'A fictional Rail Island train from Taipei to Fangliao via the Yilan, North Link, Taitung and South Link lines. Ocean, mountains and valley rice fields pass the windows; it turns back immediately at Fangliao for a continuous twelve-hour round trip.'
        },
        pingyuan: {
          name: 'Pingyuan', tags: ['Western route · Western Trunk and Pingtung', 'Fictional tourist train', 'Runs continuously'],
          story: 'A fictional Rail Island train from Taipei to Fangliao via the Western Trunk and Pingtung lines. It crosses northern hills and the Chianan Plain, turns back at Fangliao and meets its eastern sibling Shanhai there.'
        },
        pokemon30: {
          name: 'Pokémon 30th Anniversary Train', mapLabel: 'Pokémon', tags: ['Limited time', 'Themed livery', 'Regular tickets valid'],
          story: 'A TRA × Shin Kong Mitsukoshi train celebrating Pokémon’s 30th anniversary: an 8-car EMU800 commuter train fully wrapped with Pokémon from every generation and Pikachu. From 25 Sep to 13 Dec it runs regular services, mostly on the Western Line and on some days down the South Link Line to Taitung, and ordinary tickets are valid; the trains it runs each day follow the schedule published by TRA (thanks to the fans who compiled it). Six weekend specials (Taipei → Xinzuoying) also run and need separate tickets from the Shin Kong Mitsukoshi app.'
        }
      },
      rollingStock: {
        emu3000: {
          name: 'EMU3000 Tze-Chiang Limited Express',
          story: 'Hitachi designed this new intercity train around “silent mobility,” earning a Good Design Best 100 award. All 50 twelve-car sets are in service. It was TRA’s first train with a business-class cabin, Tengyun, which most services include (except the special-edition sets).',
          facts: ['Unlike Taroko and Puyuma trains, the EMU3000 has no tilting mechanism; it relies on modern performance and improved track standards.']
        },
        taroko: {
          name: 'TEMU1000 Taroko Express',
          story: 'TRA’s first tilting train was built by Hitachi in 2006 from the JR Kyushu 885 family. Its body tilts up to five degrees through curves; reserved seats only. In 2026 it operates just six daily services between Shulin and Hualien.',
          facts: ['Its public naming contest chose “Taroko” over candidates including Dawn and Flying Fish.', 'It was TRA’s first train with a fully painted body, in colours reminiscent of the 700T high-speed train.']
        },
        puyuma: {
          name: 'TEMU2000 Puyuma Express',
          story: 'Named from a Puyuma word meaning unity, this second-generation Japanese tilting train uses air springs like the N700 Shinkansen. Since 2013 it has been a mainstay of eastern Taiwan services.',
          facts: ['Its one-to-two-degree tilt is smaller than Taroko’s, but the mechanism is simpler and more reliable.', 'Eighteen sets remain in service, instantly recognisable by their streamlined red-and-black fronts.', 'In 2016, the Year of the Monkey, the 18th and 19th batches of sets were painted with the Chinese character for “monkey” beside the nose.']
        },
        pp: {
          name: 'Push–pull Tze-Chiang（PP）',
          story: 'Introduced in 1996, this classic has a locomotive at each end of a long coach set. The original E1000 locomotives left scheduled service in July 2026; new Japanese E500 locomotives now haul the coaches.',
          facts: ['The coaches were built by Hyundai Precision in Korea and the original locomotives came from South Africa.', 'Most PP trains today are “PP 2.0” sets hauled by new E500 locomotives.']
        },
        dr3100: {
          name: 'DR3100 diesel Tze-Chiang',
          story: 'Built in 1998 by Nippon Sharyo and Tang Eng, the stainless-steel DR3100 is TRA’s last diesel intercity multiple unit in regular service. Only a few Shulin–Hualien trains remain.',
          facts: ['Contemporary DR2800, DR2900 and DR3000 fleets have retired; the younger DR3100 remains.', 'It was TRA’s first diesel intercity train delivered with automatic doors.', 'After the DR3100 took over some diesel railcar services, the sets it freed up could be added to other trains, easing to some extent the holiday scramble for tickets on the eastern trunk line.']
        },
        chukuang: {
          name: 'Chu-Kuang Express',
          story: 'Introduced in 1970 as TRA’s first air-conditioned reserved-seat train, the orange-and-cream locomotive-hauled service once ran 76 times a day. Only seven daily services remain after the July 2026 timetable change.',
          facts: ['Slow acceleration from locomotive-hauled operation is a major reason electric multiple units replaced it.', 'Its cream-and-orange livery has been used since 1979.', 'Chu-Kuang coaches added in the 1970s have carpet and velvet sofa-style seats inside.']
        },
        local: {
          name: 'Local train（commuter EMU）',
          story: 'The backbone of everyday TRA service. The newest EMU900 generation pairs curved “smiling” headlights with a bright green stripe and includes priority seating and upright bicycle racks.',
          facts: ['Timetable data cannot distinguish EMU500, 700, 800 and 900 generations; smiling headlights identify an EMU900.', 'A ten-car EMU900 can carry nearly 1,800 passengers, TRA’s longest commuter formation.', 'The EMU500 is a TRA commuter EMU with a stainless-steel body; 344 cars were ordered from Daewoo Heavy Industries of South Korea, with the aim of fully replacing the ordinary coaches on the Western Trunk Line.']
        },
        'fast-local': {
          name: 'Fast Local',
          story: 'The quicker version of a local train uses similar commuter EMUs but skips smaller stations. On the map, its rhythm of passing stops makes it easy to recognise.',
          facts: ['The EMU700 entered service in August 2007, and from the next day it ran the Fast Local services; before that they were locomotive-hauled coach sets.']
        }
      },
      branchLines: {
        pingxi: { name: 'Pingxi Line', section: 'Sandiaoling–Jingtong', story: 'A former coal railway turned cultural branch line. Trains pass directly beside the houses of Shifen Old Street, while sky lanterns are the area’s best-known tradition.' },
        jiji: { name: 'Jiji Line', section: 'Ershui–Checheng', story: 'TRA’s longest branch line began as transport for hydroelectric construction. Jiji’s 1930 cypress station was rebuilt after the 1999 earthquake, and Checheng preserves its timber-town character.' },
        neiwan: { name: 'Neiwan Line', section: 'Hsinchu–Neiwan', story: 'Taiwan’s first new railway branch after World War II evolved from an industrial line into a Hakka cultural route. Hexing “Love Station,” fireflies and Neiwan Old Street are its signatures.' },
        liujia: { name: 'Liujia Line', section: 'Zhuzhong–Liujia', story: 'This fully elevated commuter branch opened in 2011, linking TRA at Zhuzhong directly with Hsinchu HSR station and representing TRA’s metro-style modernisation.' },
        shenao: { name: 'Shen’ao Line', section: 'Ruifang–Badouzi', story: 'A coastal branch revived for the marine museum in 2014. Its disused extension now carries rail bikes along the north coast.' },
        shalun: { name: 'Shalun Line', section: 'Zhongzhou–Shalun（most trains continue from Tainan）', story: 'Opened in 2011, this elevated HSR connector links central Tainan with the high-speed rail station and is TRA’s southernmost branch line.' }
      }
    },
    ja: {

      namedTrains: {
        'blue-train': {
          name: '藍皮解憂号', tags: ['観光列車', 'レトロ客車', '個人で乗車券購入可'],
          story: '手動窓、レトロな扇風機、緑色の座席を残す、台湾で唯一現役の藍皮普通客車です。南廻線98kmの「スマイルカーブ」を海と山に挟まれて走り、2021年に観光列車として復活しました。'
        },
        haifeng: {
          name: '海風号', tags: ['観光列車', 'スイーツ列車', '季節運行'],
          story: 'EMU500を改造した台湾初のスイーツ観光列車です。海を思わせる青緑の車体、パノラマ窓と海向き座席で、限定スイーツを楽しめます。冬は海線の新竹―台中、夏は南港―宜蘭を走ります。'
        },
        shanlan: {
          name: '山嵐号', tags: ['観光列車', '花東縦谷'],
          story: '海風号の姉妹列車で、花東縦谷を走る台湾初の観光列車です。黄緑色の車体と香りの演出、ワイドな窓から田園と山霧を望めます。'
        },
        mingri: {
          name: '鳴日号（鳴日キッチンを含む）', tags: ['観光列車', 'ラグジュアリー', 'ツアー限定'],
          story: '黒とオレンジの外観、ヒノキ調の内装を備えた台湾鉄路の五つ星観光列車です。「鳴日キッチン」では台湾各地の食材を使った料理を提供し、少数限定の予約制ツアーとして運行します。'
        },
        star: {
          name: '環島之星 萌旅号', tags: ['観光列車', 'ファミリー', '台湾一周'],
          story: '約13時間で台湾を一周する唯一の環島観光列車です。現行のサンリオ「萌旅号」はポムポムプリン、クロミ、マイメロディを装飾し、カラオケとバーカウンターも備えます。'
        },
        cruise: {
          name: 'クルーズ式列車', tags: ['旅のスタイル'],
          story: '特定の車両名ではなく、各駅で1～2時間停車し、観光してから再び乗車するクルーズ船のような旅の方式です。台湾鉄路が2008年から実施しています。'
        },
        steam: {
          name: '仲夏宝島号（CT273蒸気機関車）', tags: ['蒸気列車', '季節運行', '入手困難'],
          story: '蒸気機関車CT273が莒光号客車6両を牽引して花東縦谷を走る夏限定列車です。煙と汽笛、年数回だけの運行で鉄道ファンの恒例行事になっています。'
        },
        bike: {
          name: '両鉄列車（自転車同伴）', tags: ['自転車', '通年サービス'],
          story: '自転車をそのまま列車に載せ、台湾一周サイクリングの区間をつなぐサービスです。列車ごとに積載数が異なり、EMU900区間車には縦置きラックもあります。'
        },
        shanhai: {
          name: '山海号', tags: ['東回り・宜蘭／花東線', '架空の観光列車', '終日運転'],
          story: '軌島オリジナルの架空列車です。台北から宜蘭線、北廻線、台東線、南廻線を通って枋寮へ向かい、海、山、縦谷の田園を眺めながら、到着後すぐ折り返して12時間で一往復します。'
        },
        pingyuan: {
          name: '平原号', tags: ['西回り・縦貫／屏東線', '架空の観光列車', '終日運転'],
          story: '軌島オリジナルの架空列車です。台北から縦貫線と屏東線で枋寮へ向かい、北部の丘陵と嘉南平原を横断します。枋寮で折り返し、東回りの兄弟列車・山海号とすれ違います。'
        },
        pokemon30: {
          name: 'ポケモン30周年テーマ列車', mapLabel: 'ポケモン', tags: ['期間限定', 'ラッピング車両', '普通乗車券で乗車可'],
          story: '台湾鉄路と新光三越が手がける、ポケモン30周年のテーマ列車です。8両編成のEMU800形通勤電車を、歴代のポケモンとピカチュウでまるごとラッピングしています。9/25〜12/13 は通常列車として、主に西部幹線を、日によっては南廻線の台東まで走り、普通の乗車券で乗れます。日ごとに走る列車は台湾鉄路が公表したダイヤに基づきます（整理してくれたファンの方に感謝）。ほかに週末の特別列車（台北→新左営）が6本あり、新光三越アプリでの別途購入が必要です。'
        }
      },
      rollingStock: {
        emu3000: {
          name: 'EMU3000 新自強号',
          story: '日立が「静謐な移動」をテーマに設計し、Good Design Best 100を受賞した新世代都市間列車です。12両編成50本が揃いました。台湾鉄路で初めてビジネスクラス「騰雲座艙」を設けた車両で、多くの列車に連結されています（特別仕様編成を除く）。',
          facts: ['太魯閣号・普悠瑪号と異なり車体傾斜装置はなく、新しい線路規格と車両性能で高速化しています。']
        },
        taroko: {
          name: 'TEMU1000 太魯閣号',
          story: 'JR九州885系をルーツに日立が2006年に製造した台湾鉄路初の振子式列車です。曲線で最大5度傾斜し、全車指定席。2026年は樹林―花蓮間を1日6本だけ運転します。',
          facts: ['一般公募で「曙光号」「飛魚号」などを抑えて「太魯閣号」に決まりました。', '台湾鉄路で初めて車体全面塗装を採用し、高鉄700Tに似た配色です。']
        },
        puyuma: {
          name: 'TEMU2000 普悠瑪号',
          story: 'プユマ語の「団結」にちなむ、日本車輌製造の第2世代振子式列車です。N700系と同様の空気ばね方式を採用し、2013年から東部幹線の主力を担っています。',
          facts: ['傾斜角は太魯閣号より小さい1～2度ですが、機構が簡潔で信頼性に優れます。', '18編成が現役で、赤と黒の流線形先頭部が目印です。', '2016年の申年には、第18、19次の編成の先頭部の脇に「猴」（さる）の字が塗られました。']
        },
        pp: {
          name: 'プッシュプル自強号（PP）',
          story: '1996年登場。客車の前後に機関車を置いて押し引きする名車です。旧E1000機関車は2026年7月に定期運用を退き、新しい日本製E500機関車が客車を牽引しています。',
          facts: ['客車は韓国の現代精工、旧機関車は南アフリカ製です。', '現在のPP自強号の多くは新E500機関車が牽引する「PP 2.0」です。']
        },
        dr3100: {
          name: 'DR3100 ディーゼル自強号',
          story: '1998年に日本車輌と唐栄が製造したステンレス製気動車で、台湾鉄路に残る最後の定期運行ディーゼル自強号です。現在は樹林―花蓮間の少数列車だけです。',
          facts: ['同世代のDR2800・2900・3000は引退し、比較的新しいDR3100だけが残りました。', '台湾鉄路で初めて新製時から自動ドアを備えたディーゼル都市間列車です。', 'DR3100がディーゼルカーの一部の列車を置き換えたことで、空いた編成を他の列車に増結できるようになり、休日の東部幹線の切符の取りにくさがある程度和らぎました。']
        },
        chukuang: {
          name: '莒光号',
          story: '1970年登場の台湾鉄路初の冷房付き指定席列車です。最盛期は1日76本あったクリームとオレンジの客車列車も、2026年7月改正後は1日7本だけになりました。',
          facts: ['機関車牽引で加減速が遅いことが、電車に置き換えられた主因です。', 'クリームとオレンジの塗装は1979年から使われています。', '1970年代に増備された莒光号の客車には、車内にじゅうたんとビロード張りのソファ風シートがあります。']
        },
        local: {
          name: '区間車（通勤電車）',
          story: '台湾鉄路の日常を支える列車です。最新のEMU900は「笑顔」のような前照灯と明るい緑の帯が特徴で、優先席や縦置き自転車ラックも備えます。',
          facts: ['時刻表だけではEMU500・700・800・900を区別できません。笑顔のような前照灯がEMU900の目印です。', 'EMU900は10両で約1,800人を運べる、台湾鉄路最長の通勤編成です。', 'EMU500は台鉄の通勤電車でステンレス製の車体を持ち、韓国の大宇重工に344両を発注して、西部幹線の普通客車を全面的に置き換えることを目指しました。']
        },
        'fast-local': {
          name: '区間快車',
          story: '区間車と同じ通勤電車を使いながら小駅を通過する速達版です。地図では駅を飛ばして進む停車パターンで見分けられます。',
          facts: ['2007年8月にEMU700が営業を始め、翌日から区間快車はこの電車が走るようになりました。それまでは電気機関車が牽引する客車編成でした。']
        }
      },
      branchLines: {
        pingxi: { name: '平渓線', section: '三貂嶺―菁桐', story: '炭鉱鉄道から文化観光路線へ生まれ変わった支線です。十分老街の家々すれすれを列車が走り、天燈上げでも知られます。' },
        jiji: { name: '集集線', section: '二水―車埕', story: '水力発電所建設の輸送線を前身とする台湾鉄路最長の支線です。1930年建築の集集駅と木材の町・車埕の景観が残ります。' },
        neiwan: { name: '内湾線', section: '新竹―内湾', story: '戦後台湾初の新設支線で、産業路線から客家文化の観光路線へ転身しました。「愛情駅」と呼ばれる合興、ホタル、内湾老街が見どころです。' },
        liujia: { name: '六家線', section: '竹中―六家', story: '2011年開業の全線高架通勤支線です。竹中から高鉄新竹駅へ直結し、台湾鉄路の都市鉄道化を象徴します。' },
        shenao: { name: '深澳線', section: '瑞芳―八斗子', story: '2014年に海洋科技博物館へのアクセスとして復活した海岸支線です。廃止区間では北海岸を眺めるレールバイクが走ります。' },
        shalun: { name: '沙崙線', section: '中洲―沙崙（多くは台南から直通）', story: '2011年開業の高鉄連絡線で、台南市街と高鉄駅を結ぶ全線高架の台湾鉄路最南端の支線です。' }
      }
    }
  };

  // 1.5.0 redesigned UI additions. Keep these as source-string mappings so the
  // single-file runtime can translate both static help copy and live labels.
  Object.assign(messages.en, {
    '{n} 班車': '{n} trains',
    '{n} 個地點': '{n} places',
    '移除收藏': 'Remove favorite',
    '趟': 'trips',
    "枚": "stamps",
    "種": "types",
    "條": "lines",
    "km（最長一趟）": "km (longest trip)",
    "站（最多的一趟）": "stops (most in one trip)",
    "趟（同一天最多）": "trips (most in one day)",
    "次（最常搭的一段）": "times (most-ridden section)",
    "還沒有任何完乘記錄。": "No completed rides yet.",
    "你目前最早跟過 {time} 發車的車。": "Your earliest followed departure so far is {time}.",
    "你目前最晚跟過 {time} 發車的車。": "Your latest followed departure so far is {time}.",
    "你已經跟滿過半圈。": "You've followed a full half loop.",
    "還沒跟滿過半圈——中途中斷會從頭算。": "You haven't followed a full half loop yet. Stopping midway starts the count over.",
    '總里程': 'Total distance',
    '收集章': 'Collection stamps',
    '最遠征': 'Longest journey',
    '非即時': 'Not live',
    '回到現在': 'Back to now',
    '台鐵誤點目前非即時：依 {time} 的即時資料投射 · {n} 班誤點中': 'TRA delays are not live: projected from the live data at {time} · {n} delayed trains',
    '找不到就檢查一下車次是不是今天的班次——停駛或加班車不一定在時刻表裡。': 'If you cannot find it, check that the train runs today. Cancelled or extra services may not appear in the timetable.',
    '顯示車種與方向': 'Show train type and direction',
    '這是資料狀態——卡片右上的 ✕ 或按 Esc 關掉': 'This is the data-status card. Close it with ✕ at the top right or press Esc.',
    '桌面版的四顆分頁就在頂端資訊列上，直接點就能換': 'On desktop, use the four tabs in the top information bar.',

    '切換：全台／台鐵／高鐵／捷運': 'Switch: Nationwide / TRA / HSR / Metro',
    '決定地圖上要出現哪些系統的車。手機收在頂端那顆圓鈕裡，點一下展開四個選項。': 'Choose which rail systems appear on the map. On phones, tap the round button at the top to reveal four choices.',
    '手機：點頂端右邊那顆圓鈕（上面寫著目前在哪一群）': 'Phone: tap the round button at the top right, labelled with the current group',
    '從選單挑全台同框／台鐵／高鐵／捷運與輕軌': 'Choose Nationwide, TRA, HSR, or Metro and light rail',
    '桌面：頂端資訊列上的四顆分頁直接點': 'Desktop: select one of the four tabs in the top information bar',
    '切換不會重新框景——你原本看的地方還在原地。字級調大時那顆鈕會跟著變大，但位置不變。': 'Switching does not reset the map view. The button grows with larger text but stays in the same place.',
    '點地圖空白處小卡會收成一顆膠囊——跟車不會斷，點膠囊就展開回來': 'Tap empty map space to collapse the card into a pill. Following continues; tap the pill to expand it again.',
    '真的要結束按卡片上的「結束」': 'To stop following, use End on the card.',
    '跟到終點會蓋一枚完乘章（收在「護照」）。加速播放沒問題，但中途跳時間就不算。手機在跟車途中點車站，看板會和跟車小卡併成同一張卡的兩個分頁，不會互相蓋掉。': 'Follow to the terminus to earn a completion stamp in Passport. Faster playback still counts, but jumping through time does not. On phones, a station board opens as a second tab in the follow card.',
    '台鐵套用官方即時誤點；北捷依官方秒級到站倒數逐班校正，高捷、機捷、高雄輕軌依官方到站看板校正。官方資料中斷或你的裝置時鐘明顯不準時，上方的「LIVE」會轉成灰色「非即時」，表示畫面是依稍早的資料投射——點一下時鐘可以看到是哪一項出狀況。台鐵當日官方公告停駛的班次不會出現在地圖上，但看板仍會列出並標成「停駛」。': 'TRA uses official live delays. Taipei Metro is corrected train by train from official second-by-second countdowns; Kaohsiung Metro, Taoyuan Metro and Kaohsiung Light Rail use official arrival boards. If official data stops or your device clock is inaccurate, LIVE turns into a grey Not live label; tap the clock for details. Officially cancelled TRA services disappear from the map but remain marked Cancelled on station boards.',
    '點時鐘＝現在的資料是不是即時的': 'Tap the clock to check whether current data is live',
    '時鐘旁邊就是資料狀態——畫面夠寬時直接寫出來（LIVE、非即時、尖峰…），窄的時候依序收成小色點，「即時」那顆最後才收。點一下時鐘，會逐項寫出每一項代表什麼、以及為什麼是這個狀態。': 'The data status sits beside the clock. Wide screens show labels such as LIVE, Not live and Peak; narrow screens collapse them into colored dots, keeping the live indicator longest. Tap the clock to see what each item means and why it has that status.',
    '點頂端的時鐘（桌面點時鐘那張卡）': 'Tap the clock at the top; on desktop, tap the clock card',
    '逐列看：台鐵即時誤點是 LIVE 還是「非即時」、捷運看板校正到哪、是不是在重播、目前時段與車數': 'Review TRA live-delay status, metro board corrections, replay state, current period and train count',
    '每一列下面會說明原因——資料幾分鐘沒更新、裝置時鐘差幾秒、時間軸不在現在': 'Each row explains the reason, such as stale data, device-clock difference or a timeline away from now',
    '「非即時」不是另一種資料，是同一份官方資料現在不夠新，畫面依稍早那份投射。手機沒有滑鼠停留可看，所以把原因都攤在這張卡裡。': 'Not live is not a different data source. It means the same official data is no longer fresh, so the display projects from an earlier update. The card spells out the reasons for touch devices.',
    '按小卡上的「結束」停止跟車(× 只是把卡收起來,車還在跟)': 'Use End on the card to stop following. × only hides the card; following continues.',
    'App 留在前景時藍點與所在地鏡頭會持續跟著你；「附近車站」告訴你最近的車站與下一班車還有幾分鐘。': 'While the app is in the foreground, the blue dot and location camera keep following you. Nearby stations shows the closest stations and minutes to the next train.',
    '首次會問定位權限；Android 建議開啟「精確位置」': 'The app asks for location permission the first time. On Android, precise location is recommended.',
    '手動拖圖會解除所在地鏡頭，定位藍點仍持續更新': 'Dragging the map releases the location camera, while the blue dot continues updating',
    '按「附近車站」回到目前位置，點清單裡的站直接開看板': 'Tap Nearby stations to return to your current position, then tap a station to open its board',
    '捷運小工具（主畫面／鎖定畫面）': 'Metro widgets for Home and Lock Screens',
    '把捷運站放上主畫面或鎖定畫面，不開 App 就看得到下一班往哪裡、還有幾分鐘。': 'Put a metro station on your Home or Lock Screen to see the next direction and countdown without opening the app.',
    '長按主畫面空白處進入編輯，從加入小工具的入口搜尋「軌島」': 'Touch and hold an empty area on the Home Screen, enter edit mode and search for Rail Island in Add Widget',
    '選捷運小工具，再挑一個車站；鎖定畫面也放得下': 'Choose the Metro widget and select a station; it also fits on the Lock Screen',
    '想看多站就多加幾張，每張選一站；選「自動（最近的站）」，它會跟著你移動換站': 'Add more widgets for more stations, one station each; choose “Automatic (nearest station)” and it switches as you move',
    '還有一張「鐵路＋捷運看板」大卡，把台鐵、高鐵與捷運的發車資訊列在同一張。點小工具會直接開啟軌島到那一站。': 'The large Rail and Metro Board combines TRA, HSR and metro departures. Tap a widget to open Rail Island at that station.',
    '桌': 'W',
    '在這站等車：鎖定畫面倒數': 'Wait at this station: Lock Screen countdown',
    '在月台上等車時，把這一站的下一班倒數放上鎖定畫面與動態島，不用一直把 App 開著。': 'While waiting on the platform, put the next-train countdown on the Lock Screen and Dynamic Island instead of keeping the app open.',
    '點北捷、高捷或機捷的車站打開看板': 'Tap a Taipei, Kaohsiung or Taoyuan Metro station to open its board',
    '按站名下方的「追蹤這站」，選方向與要追蹤多久（30／60／90 分鐘）': 'Tap Follow this station below the station name, then choose a direction and 30, 60 or 90 minutes',
    '車進站自動換成下一班，時間到自動收起': 'The card advances after each arrival and closes when time expires',
    '倒數依官方即時到站資訊更新。這項不需要通行證。': 'The countdown uses official live arrivals. No pass is required.',
    '候': 'M',
    '在台鐵車站等一班車：鎖定畫面倒數': 'Wait for a TRA train: Lock Screen countdown',
    '在月台等某一班車時，把那一班的倒數放上鎖定畫面與動態島，不用一直把 App 開著。': 'While waiting for a specific train, put its countdown on the Lock Screen and Dynamic Island instead of keeping the app open.',
    '點台鐵車站打開看板': 'Tap a TRA station to open its board',
    '按站名旁的「追蹤一班車」': 'Tap Follow a train beside the station name',
    '從「接下來的班次」挑你要等的那一班': 'Choose your train from Upcoming services',
    '倒數照官方表定加即時誤點，車到站後自動收起。鎖定畫面同時只留一張等候卡——追蹤台鐵這班會把捷運那張收掉。時鐘不在「現在」時會先幫你帶回現在。這項不需要通行證。': 'The countdown combines the official timetable and live delay, then closes after arrival. Only one waiting card can remain on the Lock Screen, so following a TRA train replaces a metro waiting card. If the timeline is away from Now, it returns first. No pass is required.',
    '班': 'T',
    '通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、收藏與完乘紀錄跨裝置雲端同步、行程分享、跟車配樂（音樂跟著你在看的那班車與當下時間換情境；免費的背景音樂不受影響）、匯入 Google Maps 已儲存清單、非跟車時的衛星高解析圖磚，以及 iOS 17.6 以上可用的跟車鎖定畫面與動態島即時動態。': 'Pass features include 90 days of daily TRA delay history; cloud sync for favorites and completion records; journey sharing; the train soundtrack (the music follows the train you are watching and the time of day — the free background music is unaffected); importing Google Maps saved lists; high-resolution satellite tiles when not following a train; and follow Live Activities on the Lock Screen and Dynamic Island on iOS 17.6 or later.',
    '字級': 'Text size',
    '三階字級與跟隨系統字級。': 'Three text sizes with optional system-text following.',
    '「更多」→ 字級，開啟「顯示與字級」': 'Open More, then Text size, to show Display and text size',
    '選標準／大／特大，面板下方會即時預覽': 'Choose Standard, Large or Extra large; the preview updates immediately',
    '「跟隨系統字級」可以關掉——手機字調大、但這一頁想維持資訊密度時用': 'Turn off Follow system text size if your phone uses larger text but you want to keep this screen compact',
    '「大」只放大字級與列高，功能位置完全不變；跟隨系統只在字級進到輔助使用級別才介入。': 'Larger settings increase text and row height without moving features. System following only takes effect at accessibility text sizes.',
    '字': 'A',
    '讓看板、列車卡與跟隨面板透出後方地圖，面板底下的路線、車站都看得到；面板最上方的標題列也一起透。': 'Let the map show through station boards, train cards and follow panels, including their title bars.',
    '預設關閉；這項設定只會記在目前這台裝置。半透明時字色會自動調整以維持可讀性（亮色加深、暗色提亮），不是靠在字外加光暈。': 'Off by default and saved only on this device. With transparency enabled, text colors adjust automatically for contrast instead of adding a glow.',
    '看到不對的地方，可以帶著當下的畫面資訊回報。': 'Report a problem together with details about the current screen.',
    '按頁尾（手機在「更多」的關於段）的「回報問題或建議」': 'Select Report a problem or suggestion in the footer; on phones it is under About in More',
    '選一個類型、寫一句說明': 'Choose a category and add a short description',
    '確認要一起附上的資訊——每一項都可以單獨關掉': 'Review the attached details; each item can be turned off separately',
    '按「前往 GitHub 開 issue」，內容會幫你填好': 'Tap Continue to GitHub issue; the report will be filled in for you',
    '附上的只有版本、目前畫面、地圖視角、跟隨中的列車與瀏覽器版本，不含帳號與定位。開 issue 需要 GitHub 帳號，issue 內容是公開的。': 'Attachments include only the app version, current screen, map view, followed train and browser version—not your account or location. A GitHub account is required and the issue is public.',
    '回': '!',

    '拖曳地圖時，軌道與列車不再比底圖慢半拍；縮放（手機兩指、滑鼠滾輪）收尾的那一瞬，軌道不會先跳回原處再彈回來': 'Tracks and trains now stay aligned with the base map while dragging. They also remain stable when pinch or wheel zooming ends.',
    '字級多了三階（標準／大／特大）：「更多」→ 字級打開「顯示與字級」，選一個，整個介面的字、列高與可點範圍會一起放大，欄位一個都不會被收掉，面板下方有即時預覽。手機把系統字級調到輔助使用級別時，軌島也會自動跟著放大到特大——不想要的話，同一張面板裡可以把「跟隨系統字級」關掉': 'Text size now has Standard, Large and Extra large settings under More → Text size. Text, row height and tap targets grow together without hiding fields, with a live preview. Rail Island also follows accessibility text sizes unless Follow system text size is turned off.'
  });

  Object.assign(messages.ja, {
    '{n} 班車': '{n}本',
    '{n} 個地點': '{n}か所',
    '移除收藏': 'お気に入りから削除',
    '趟': '回',
    "枚": "枚",
    "種": "種",
    "條": "路線",
    "km（最長一趟）": "km（最長の1回）",
    "站（最多的一趟）": "駅（1回で最多）",
    "趟（同一天最多）": "回（同じ日で最多）",
    "次（最常搭的一段）": "回（最もよく乗る区間）",
    "還沒有任何完乘記錄。": "完乗の記録はまだありません。",
    "你目前最早跟過 {time} 發車的車。": "これまでで最も早く追った列車は {time} 発です。",
    "你目前最晚跟過 {time} 發車的車。": "これまでで最も遅く追った列車は {time} 発です。",
    "你已經跟滿過半圈。": "半周を最後まで追いました。",
    "還沒跟滿過半圈——中途中斷會從頭算。": "まだ半周を追い切っていません。途中でやめると最初からになります。",
    '總里程': '総距離',
    '收集章': 'コレクションスタンプ',
    '最遠征': '最長遠征',
    '非即時': '非リアルタイム',
    '回到現在': '現在に戻る',
    '台鐵誤點目前非即時：依 {time} 的即時資料投射 · {n} 班誤點中': '台湾鉄路の遅延情報は非リアルタイムです：{time}時点のデータから推定・{n}本が遅延中',
    '找不到就檢查一下車次是不是今天的班次——停駛或加班車不一定在時刻表裡。': '見つからない場合は、本日の列車か確認してください。運休や臨時列車は時刻表にない場合があります。',
    '顯示車種與方向': '列車種別と方向を表示',
    '這是資料狀態——卡片右上的 ✕ 或按 Esc 關掉': 'データ状態カードです。右上の✕またはEscキーで閉じられます。',
    '桌面版的四顆分頁就在頂端資訊列上，直接點就能換': 'デスクトップでは上部の4つのタブで切り替えます。',

    '切換：全台／台鐵／高鐵／捷運': '切替：台湾全土／台湾鉄路／高鉄／メトロ',
    '決定地圖上要出現哪些系統的車。手機收在頂端那顆圓鈕裡，點一下展開四個選項。': '地図に表示する鉄道を選びます。スマートフォンでは上部の丸いボタンを押すと4項目が開きます。',
    '手機：點頂端右邊那顆圓鈕（上面寫著目前在哪一群）': 'スマートフォン：現在のグループ名がある右上の丸いボタンを押す',
    '從選單挑全台同框／台鐵／高鐵／捷運與輕軌': '台湾全土／台湾鉄路／高鉄／メトロ・ライトレールから選ぶ',
    '桌面：頂端資訊列上的四顆分頁直接點': 'デスクトップ：上部情報バーの4つのタブから選ぶ',
    '切換不會重新框景——你原本看的地方還在原地。字級調大時那顆鈕會跟著變大，但位置不變。': '切り替えても地図の表示範囲は変わりません。文字を大きくするとボタンも大きくなりますが、位置は変わりません。',
    '點地圖空白處小卡會收成一顆膠囊——跟車不會斷，點膠囊就展開回來': '地図の空白を押すとカードが小さくなります。列車追跡は続き、もう一度押すと展開します。',
    '真的要結束按卡片上的「結束」': '追跡を終了するにはカードの「終了」を押します。',
    '跟到終點會蓋一枚完乘章（收在「護照」）。加速播放沒問題，但中途跳時間就不算。手機在跟車途中點車站，看板會和跟車小卡併成同一張卡的兩個分頁，不會互相蓋掉。': '終点まで追跡すると「パスポート」に完乗スタンプが付きます。早送りは対象ですが、途中で時刻を飛ばすと対象外です。スマートフォンで駅を押すと、追跡カード内の別タブとして案内が開きます。',
    '台鐵套用官方即時誤點；北捷依官方秒級到站倒數逐班校正，高捷、機捷、高雄輕軌依官方到站看板校正。官方資料中斷或你的裝置時鐘明顯不準時，上方的「LIVE」會轉成灰色「非即時」，表示畫面是依稍早的資料投射——點一下時鐘可以看到是哪一項出狀況。台鐵當日官方公告停駛的班次不會出現在地圖上，但看板仍會列出並標成「停駛」。': '台湾鉄路は公式のリアルタイム遅延を使用します。台北メトロは秒単位の公式到着カウントダウン、高雄メトロ・桃園メトロ・高雄ライトレールは公式到着案内で補正します。公式データの停止や端末時計のずれがあると、LIVEが灰色の「非リアルタイム」になります。時計を押すと原因を確認できます。公式に運休となった台湾鉄路の列車は地図から消えますが、駅案内には「運休」と表示されます。',
    '點時鐘＝現在的資料是不是即時的': '時計を押してデータがリアルタイムか確認',
    '時鐘旁邊就是資料狀態——畫面夠寬時直接寫出來（LIVE、非即時、尖峰…），窄的時候依序收成小色點，「即時」那顆最後才收。點一下時鐘，會逐項寫出每一項代表什麼、以及為什麼是這個狀態。': '時計の横がデータ状態です。広い画面ではLIVE、非リアルタイム、ピークなどを文字で表示し、狭い画面では順に色付きの点へ縮小します。時計を押すと各項目の意味と理由を確認できます。',
    '點頂端的時鐘（桌面點時鐘那張卡）': '上部の時計を押す（デスクトップでは時計カード）',
    '逐列看：台鐵即時誤點是 LIVE 還是「非即時」、捷運看板校正到哪、是不是在重播、目前時段與車數': '台湾鉄路の遅延、メトロ案内の補正、リプレイ状態、現在の時間帯と列車数を確認',
    '每一列下面會說明原因——資料幾分鐘沒更新、裝置時鐘差幾秒、時間軸不在現在': '各行に、データ更新の遅れ、端末時計の差、タイムラインが現在でないなどの理由が表示されます',
    '「非即時」不是另一種資料，是同一份官方資料現在不夠新，畫面依稍早那份投射。手機沒有滑鼠停留可看，所以把原因都攤在這張卡裡。': '「非リアルタイム」は別のデータではなく、公式データが古くなり、以前の更新から推定している状態です。タッチ端末でも分かるよう、理由をカード内に表示します。',
    '按小卡上的「結束」停止跟車(× 只是把卡收起來,車還在跟)': 'カードの「終了」で列車追跡を止めます。×はカードを隠すだけで追跡は続きます。',
    'App 留在前景時藍點與所在地鏡頭會持續跟著你；「附近車站」告訴你最近的車站與下一班車還有幾分鐘。': 'アプリが前面にある間、青い点と現在地カメラが移動を追います。「近くの駅」では最寄り駅と次の列車までの分数を確認できます。',
    '首次會問定位權限；Android 建議開啟「精確位置」': '初回は位置情報の許可を求めます。Androidでは「正確な位置情報」を推奨します。',
    '手動拖圖會解除所在地鏡頭，定位藍點仍持續更新': '地図を手で動かすと現在地カメラは解除されますが、青い点は更新を続けます',
    '按「附近車站」回到目前位置，點清單裡的站直接開看板': '「近くの駅」で現在地に戻り、一覧の駅を押すと案内を開けます',
    '捷運小工具（主畫面／鎖定畫面）': 'メトロウィジェット（ホーム／ロック画面）',
    '把捷運站放上主畫面或鎖定畫面，不開 App 就看得到下一班往哪裡、還有幾分鐘。': 'メトロ駅をホーム画面やロック画面に置き、アプリを開かずに次の列車の方向と残り時間を確認できます。',
    '長按主畫面空白處進入編輯，從加入小工具的入口搜尋「軌島」': 'ホーム画面の空白を長押しして編集し、ウィジェット追加から「軌島」を検索',
    '選捷運小工具，再挑一個車站；鎖定畫面也放得下': 'メトロウィジェットを選び、駅を指定します。ロック画面にも追加できます',
    '想看多站就多加幾張，每張選一站；選「自動（最近的站）」，它會跟著你移動換站': '複数の駅を見るにはウィジェットを追加し、それぞれ1駅を選びます。「自動（最寄り駅）」を選ぶと、移動に合わせて駅が切り替わります',
    '還有一張「鐵路＋捷運看板」大卡，把台鐵、高鐵與捷運的發車資訊列在同一張。點小工具會直接開啟軌島到那一站。': '大きな「鉄道＋メトロ案内」では台湾鉄路、高鉄、メトロの発車情報をまとめて表示します。押すと軌島でその駅を開きます。',
    '桌': 'W',
    '在這站等車：鎖定畫面倒數': 'この駅で待つ：ロック画面カウントダウン',
    '在月台上等車時，把這一站的下一班倒數放上鎖定畫面與動態島，不用一直把 App 開著。': 'ホームで待つ間、次の列車のカウントダウンをロック画面とDynamic Islandに表示し、アプリを開いたままにする必要がありません。',
    '點北捷、高捷或機捷的車站打開看板': '台北・高雄・桃園メトロの駅を押して案内を開く',
    '按站名下方的「追蹤這站」，選方向與要追蹤多久（30／60／90 分鐘）': '駅名の下にある「この駅を追跡」を押し、方向と30／60／90分を選ぶ',
    '車進站自動換成下一班，時間到自動收起': '到着すると次の列車へ進み、時間になると自動で閉じます',
    '倒數依官方即時到站資訊更新。這項不需要通行證。': '公式リアルタイム到着情報で更新します。軌島パスは不要です。',
    '候': 'M',
    '在台鐵車站等一班車：鎖定畫面倒數': '台湾鉄路の列車を待つ：ロック画面カウントダウン',
    '在月台等某一班車時，把那一班的倒數放上鎖定畫面與動態島，不用一直把 App 開著。': '特定の列車を待つ間、その列車のカウントダウンをロック画面とDynamic Islandに表示できます。',
    '點台鐵車站打開看板': '台湾鉄路の駅を押して案内を開く',
    '按站名旁的「追蹤一班車」': '駅名の横にある「列車を追跡」を押す',
    '從「接下來的班次」挑你要等的那一班': '「次の列車」から待つ列車を選ぶ',
    '倒數照官方表定加即時誤點，車到站後自動收起。鎖定畫面同時只留一張等候卡——追蹤台鐵這班會把捷運那張收掉。時鐘不在「現在」時會先幫你帶回現在。這項不需要通行證。': '公式時刻表とリアルタイム遅延からカウントダウンし、到着後に閉じます。ロック画面の待機カードは同時に1枚だけなので、台湾鉄路を追跡するとメトロのカードは終了します。時刻が「現在」でない場合は先に現在へ戻ります。軌島パスは不要です。',
    '班': 'T',
    '通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、收藏與完乘紀錄跨裝置雲端同步、行程分享、跟車配樂（音樂跟著你在看的那班車與當下時間換情境；免費的背景音樂不受影響）、匯入 Google Maps 已儲存清單、非跟車時的衛星高解析圖磚，以及 iOS 17.6 以上可用的跟車鎖定畫面與動態島即時動態。': 'パスには、台湾鉄路の過去90日の日別遅延履歴、お気に入りと完乗記録の端末間同期、旅程共有、追跡サウンドトラック（見ている列車と時刻に合わせて場面が切り替わります。無料のBGMには影響しません）、Googleマップ保存済みリストの読み込み、列車追跡中以外の高解像度衛星地図、iOS 17.6以降のロック画面／Dynamic Island追跡ライブ表示が含まれます。',
    '字級': '文字サイズ',
    '三階字級與跟隨系統字級。': '3段階の文字サイズとシステム文字サイズへの追従。',
    '「更多」→ 字級，開啟「顯示與字級」': '「その他」→「文字サイズ」から「表示と文字サイズ」を開く',
    '選標準／大／特大，面板下方會即時預覽': '標準／大／特大を選ぶと、下部のプレビューがすぐ更新されます',
    '「跟隨系統字級」可以關掉——手機字調大、但這一頁想維持資訊密度時用': '端末の文字が大きくてもこの画面の情報量を保ちたい場合は「システム文字サイズに合わせる」をオフにできます',
    '「大」只放大字級與列高，功能位置完全不變；跟隨系統只在字級進到輔助使用級別才介入。': '大きい設定では文字と行の高さだけが変わり、機能の位置は変わりません。システム追従はアクセシビリティ文字サイズでだけ有効になります。',
    '字': 'A',
    '讓看板、列車卡與跟隨面板透出後方地圖，面板底下的路線、車站都看得到；面板最上方的標題列也一起透。': '駅案内、列車カード、追跡パネルとタイトルバーを半透明にし、背後の地図を見えるようにします。',
    '預設關閉；這項設定只會記在目前這台裝置。半透明時字色會自動調整以維持可讀性（亮色加深、暗色提亮），不是靠在字外加光暈。': '初期設定はオフで、この端末だけに保存されます。半透明時は文字色を自動調整して読みやすさを保ち、文字の光彩には頼りません。',
    '看到不對的地方，可以帶著當下的畫面資訊回報。': '問題を見つけたら、現在の画面情報と一緒に報告できます。',
    '按頁尾（手機在「更多」的關於段）的「回報問題或建議」': 'フッターの「問題・提案を報告」を押す（スマートフォンでは「その他」の概要欄）',
    '選一個類型、寫一句說明': '種類を選び、短い説明を書く',
    '確認要一起附上的資訊——每一項都可以單獨關掉': '添付する情報を確認する（各項目を個別にオフにできます）',
    '按「前往 GitHub 開 issue」，內容會幫你填好': '「GitHub issueを作成」を押すと内容が自動入力されます',
    '附上的只有版本、目前畫面、地圖視角、跟隨中的列車與瀏覽器版本，不含帳號與定位。開 issue 需要 GitHub 帳號，issue 內容是公開的。': '添付されるのはバージョン、現在の画面、地図表示、追跡中の列車、ブラウザ版だけで、アカウントや位置情報は含みません。GitHubアカウントが必要で、issueは公開されます。',
    '回': '!',

    '拖曳地圖時，軌道與列車不再比底圖慢半拍；縮放（手機兩指、滑鼠滾輪）收尾的那一瞬，軌道不會先跳回原處再彈回來': '地図をドラッグするとき、線路と列車が背景地図から遅れなくなりました。ピンチ／ホイールズーム終了時の跳ね戻りも解消しました。',
    '字級多了三階（標準／大／特大）：「更多」→ 字級打開「顯示與字級」，選一個，整個介面的字、列高與可點範圍會一起放大，欄位一個都不會被收掉，面板下方有即時預覽。手機把系統字級調到輔助使用級別時，軌島也會自動跟著放大到特大——不想要的話，同一張面板裡可以把「跟隨系統字級」關掉': '文字サイズに標準／大／特大を追加しました。「その他」→「文字サイズ」で選ぶと、項目を隠さず文字・行・タップ範囲をまとめて拡大し、すぐプレビューできます。アクセシビリティ文字サイズにも追従し、不要なら同じ画面でオフにできます。'
  });

  // Android 正式版合流後新增的商店、等車權限、說明中心與近期更新文案。
  Object.assign(messages.en, {
    '月票與年票都是自動續訂方案；你可以隨時在 {store} 的訂閱設定中取消，取消後於當期結束時停止續訂。': 'Monthly and annual passes renew automatically. You can cancel at any time in {store} subscription settings; renewal stops at the end of the current period.',
    '訂閱管理請至 {store} 的訂閱設定。': 'Manage your subscription in {store} subscription settings.',
    'Google Play 有新版可更新': 'An update is available on Google Play',
    '目前版本　{version}': 'Current version  {version}',
    '軌島新版已在 Google Play 上架': 'A new Rail Island version is available on Google Play',
    '倒數準確度：{accuracy}': 'Countdown accuracy: {accuracy}',
    '請到系統設定開啟軌島通知／即時動態，才能顯示等車卡': 'Enable Rail Island notifications / Live Activities in system settings to show the station tracking card.',
    '請允許軌島傳送通知，才能顯示等站卡': 'Allow Rail Island notifications to show the station tracking card.',
    '請到 iOS 設定開啟「即時動態」才能顯示等站卡': 'Enable Live Activities for Rail Island in iOS Settings to show the station tracking card.',
    '到站倒數會顯示在鎖定畫面的即時資訊卡，卡片上隨時可按「結束」收起。': 'Arrival countdowns appear in the lock-screen live card. Tap End on the card at any time to dismiss it.',
    '選一班車，鎖定畫面會顯示它的表定時刻與官方誤點分鐘（實際約幾點到）。卡片上隨時可按「結束」收起。': 'Choose a train to show its scheduled time and official delay minutes (estimated actual arrival) on the lock screen. Tap End on the card at any time to dismiss it.',
    '看板列出接下來的班次與倒數；北捷與機捷有官方逐節資料時，班次旁會畫出每節車廂的鬆緊': 'The board lists upcoming trains and countdowns. When official Taipei Metro or Airport MRT car data is available, crowding for each car appears beside the train.',
    '台鐵套用官方即時誤點；北捷依官方秒級到站倒數逐班校正，擁擠度也只對應同一車號，不會借用同方向另一班車；高捷、機捷、高雄輕軌依官方到站看板校正。官方資料中斷或你的裝置時鐘明顯不準時，上方的「LIVE」會轉成灰色「非即時」，表示畫面是依稍早的資料投射——點一下時鐘可以看到是哪一項出狀況。台鐵當日官方公告停駛的班次不會出現在地圖上，但看板仍會列出並標成「停駛」。': 'TRA uses official live delays. Taipei Metro trains are corrected individually from official second-level arrival countdowns, and car crowding is matched only to the same train number. Kaohsiung Metro, Taoyuan Airport MRT and Kaohsiung Light Rail use their official arrival boards. If official data is interrupted or your device clock is clearly inaccurate, LIVE turns into a grey Not live indicator: tap the clock to see why. TRA services officially cancelled for the day are removed from the map but remain listed as Cancelled on boards.',
    'App 版本與評分': 'App version and rating',
    'App 版會在「更多」底部顯示目前版本，也保留一個不打擾你的評分入口。': 'The app shows its current version at the bottom of More and provides a quiet rating entry.',
    '打開「更多」，找到「軌島」那一段': 'Open More and find the Rail Island section',
    '版本列有新版時會帶你到目前平台的商店；沒有新版時可重看本版更新內容': 'When an update is available, the version row opens your platform’s store; otherwise it shows this version’s update notes again.',
    '按「給軌島評分」會前往 iPhone 的 App Store 或 Android 的 Google Play': 'Rate Rail Island opens the iPhone App Store or Android Google Play.',
    '完成至少兩趟旅程後，App 才可能在適合的時機邀請一次評分；同一版不重複問，是否真的顯示評分視窗仍由 App Store／Google Play 決定。': 'After at least two journeys, the app may request a rating once at an appropriate time. It does not repeat the request in the same version; App Store or Google Play still decides whether to show the prompt.',
    '版': 'Ver.',
    'Android 發車小工具的「大字好讀版」現在會真正放大班次、時刻、狀態與列高，不再只是少顯示幾班；使用說明也補上擁擠度、我的地點、班次篩選、背景更新及版本評分入口': 'Android’s large-text departure widget now enlarges train, time and status text along with row height instead of merely showing fewer trains. Help now covers crowding, My Places, filters, background updates, version checks and ratings.'
  });
  Object.assign(messages.ja, {
    '月票與年票都是自動續訂方案；你可以隨時在 {store} 的訂閱設定中取消，取消後於當期結束時停止續訂。': '月間・年間パスは自動更新です。{store}のサブスクリプション設定からいつでも解約でき、現在の期間終了時に更新が停止します。',
    '訂閱管理請至 {store} 的訂閱設定。': '{store}のサブスクリプション設定で管理してください。',
    'Google Play 有新版可更新': 'Google Playに更新があります',
    '目前版本　{version}': '現在のバージョン　{version}',
    '軌島新版已在 Google Play 上架': '軌島の新しいバージョンをGoogle Playで公開しました',
    '倒數準確度：{accuracy}': 'カウントダウン精度：{accuracy}',
    '請到系統設定開啟軌島通知／即時動態，才能顯示等車卡': '駅待ちカードを表示するには、システム設定で軌島の通知／ライブ表示を有効にしてください。',
    '請允許軌島傳送通知，才能顯示等站卡': '駅待ちカードを表示するには、軌島の通知を許可してください。',
    '請到 iOS 設定開啟「即時動態」才能顯示等站卡': '駅待ちカードを表示するには、iOS設定で軌島のライブアクティビティを有効にしてください。',
    '到站倒數會顯示在鎖定畫面的即時資訊卡，卡片上隨時可按「結束」收起。': '到着カウントダウンはロック画面のライブカードに表示されます。カードの「終了」でいつでも閉じられます。',
    '選一班車，鎖定畫面會顯示它的表定時刻與官方誤點分鐘（實際約幾點到）。卡片上隨時可按「結束」收起。': '列車を選ぶと、予定時刻と公式遅延分（実際の到着見込み）をロック画面に表示します。カードの「終了」でいつでも閉じられます。',
    '看板列出接下來的班次與倒數；北捷與機捷有官方逐節資料時，班次旁會畫出每節車廂的鬆緊': '案内には次の列車とカウントダウンを表示します。台北メトロまたは桃園空港MRTの公式車両別データがある場合は、各車両の混雑度も表示します。',
    '台鐵套用官方即時誤點；北捷依官方秒級到站倒數逐班校正，擁擠度也只對應同一車號，不會借用同方向另一班車；高捷、機捷、高雄輕軌依官方到站看板校正。官方資料中斷或你的裝置時鐘明顯不準時，上方的「LIVE」會轉成灰色「非即時」，表示畫面是依稍早的資料投射——點一下時鐘可以看到是哪一項出狀況。台鐵當日官方公告停駛的班次不會出現在地圖上，但看板仍會列出並標成「停駛」。': '台湾鉄路は公式のリアルタイム遅延を適用します。台北メトロは公式の秒単位到着予測で列車ごとに補正し、混雑度も同じ列車番号だけに対応させます。高雄メトロ、桃園空港MRT、高雄ライトレールは公式到着案内で補正します。公式データが途切れるか端末時計が大きくずれると、LIVEは灰色の「非リアルタイム」に変わります。時計をタップすると理由を確認できます。当日公式に運休となった台湾鉄路の列車は地図から消えますが、案内には「運休」と表示します。',
    'App 版本與評分': 'Appのバージョンと評価',
    'App 版會在「更多」底部顯示目前版本，也保留一個不打擾你的評分入口。': 'App版は「その他」の下部に現在のバージョンと、控えめな評価入口を表示します。',
    '打開「更多」，找到「軌島」那一段': '「その他」を開き、「軌島」セクションを探します',
    '版本列有新版時會帶你到目前平台的商店；沒有新版時可重看本版更新內容': '更新がある場合はバージョン欄から現在のプラットフォームのストアへ移動し、更新がない場合はこの版の変更内容を再表示します。',
    '按「給軌島評分」會前往 iPhone 的 App Store 或 Android 的 Google Play': '「軌島を評価」を押すと、iPhoneはApp Store、AndroidはGoogle Playを開きます。',
    '完成至少兩趟旅程後，App 才可能在適合的時機邀請一次評分；同一版不重複問，是否真的顯示評分視窗仍由 App Store／Google Play 決定。': '2回以上の旅程を完了した後、適切な時に1度だけ評価をお願いする場合があります。同じバージョンでは繰り返さず、実際に評価画面を表示するかはApp Store／Google Playが決定します。',
    '版': '版',
    'Android 發車小工具的「大字好讀版」現在會真正放大班次、時刻、狀態與列高，不再只是少顯示幾班；使用說明也補上擁擠度、我的地點、班次篩選、背景更新及版本評分入口': 'Android発車案内ウィジェットの「大きく読みやすい文字」は、表示本数を減らすだけでなく列車、時刻、状態と行の高さを実際に拡大します。使い方には混雑度、保存した場所、列車の絞り込み、バックグラウンド更新、バージョン確認、評価も追加しました。'
  });

  window.RAIL_I18N_CHANGELOG = {
    en: [
      { name: 'Map and live data', items: [
        { date: 'Sep 28, 2026', text: 'Kaohsiung LRT arrival boards now separate clockwise and counterclockwise services and show stops along the way without hiding the other direction.' },
        { date: 'Sep 7, 2026', text: 'Dark maps now add a soft neon glow in each route’s own color, while other map and track display modes keep their existing appearance.' },
        { date: 'Sep 7, 2026', text: 'Added route browsing, reversible station lists, scenic views and search examples. Station arrival times and countdowns are easier to spot.' },
        { date: 'Aug 2026', text: 'Improved metro live-position matching, station boards, fallback notices and TRA pass-through movement.' },
        { date: 'Jul 2026', text: 'Added the nationwide view, Alishan Forest Railway, branch lines, station boards and live TRA delay correction.' }
      ]},
      { name: 'Following and collecting', items: [
        { date: 'Sep 2026', text: 'Added custom trains: schedule your own run with a collected TRA, High Speed Rail, or Alishan Forest Railway train, with a halo and size to customize, and follow it like a real one.' },
        { date: 'Aug 2026', text: 'Added wait-for-train cards, subscription sync, journey sharing and more reliable follow controls.' },
        { date: 'Jul 2026', text: 'Added Journey Passport, achievements, station stamps, route completion and the collection map.' }
      ]},
      { name: 'Design and accessibility', items: [
        { date: 'Aug 2026', text: 'Improved phone landscape layout, sheet controls, map framing and app widgets.' },
        { date: 'Jul 2026', text: 'Launched the Rail Island name and visual identity, dark mode, fullscreen and ambient viewing.' }
      ]}
    ],
    ja: [
      { name: '地図とリアルタイム情報', items: [
        { date: '2026年9月28日', text: '高雄ライトレールの到着案内で時計回り・反時計回りを分けて経由駅を表示し、反対方向の便も確認できるようにしました。' },
        { date: '2026年9月7日', text: 'ダークマップの路線が本来の色で柔らかく発光するようになりました。他の地図や軌道表示モードは従来どおりです。' },
        { date: '2026年9月7日', text: '路線ガイド、駅順の反転、おすすめの眺め、検索例を追加しました。駅案内の時刻と到着までの時間も見やすくしました。' },
        { date: '2026年8月', text: 'メトロ列車位置の対応付け、駅案内、フォールバック表示、台湾鉄路の通過駅アニメーションを改善しました。' },
        { date: '2026年7月', text: '台湾全土表示、阿里山林業鉄路、支線、駅案内、台湾鉄路のリアルタイム遅延補正を追加しました。' }
      ]},
      { name: '追跡とコレクション', items: [
        { date: '2026年9月', text: '自作列車を追加しました。収集した台湾鉄路・台湾高速鉄道・阿里山森林鉄道の列車で自分のダイヤを組み、オーラや大きさを変えて、実車と同じように追跡できます。' },
        { date: '2026年8月', text: '列車待ちカード、サブスクリプション同期、旅程共有、追跡操作の安定化を追加しました。' },
        { date: '2026年7月', text: '旅程パスポート、実績、駅スタンプ、路線完乗、収集マップを追加しました。' }
      ]},
      { name: 'デザインと操作性', items: [
        { date: '2026年8月', text: 'スマートフォン横画面、シート操作、地図フレーミング、Appウィジェットを改善しました。' },
        { date: '2026年7月', text: '「軌島」の名称とビジュアル、ダークモード、全画面、放置鑑賞モードを公開しました。' }
      ]}
    ]
  };

  Object.assign(messages.en, {"庫":"Garage","景":"Scene"});
  Object.assign(messages.ja, {"庫":"庫","景":"景"});
  // 收藏車庫：網站與 App 共用。
  Object.assign(messages.en, {
    "我的車庫": "My garage",
    "打開收藏，看看車車": "Open your train collection",
    "已入庫 {count} 款": "{count} collected",
    "車庫暫時無法載入，請稍後重試。": "The garage could not load. Please try again later.",
    "收藏資料載入中，請稍後再試。": "Your collection is loading. Please try again shortly.",
    "車庫入庫　<b>{name}</b>": "Added to your garage: <b>{name}</b>",
    "把旅程護照裡的收集章，變成可以旋轉欣賞的小車。": "Turn your passport stamps into little trains you can rotate and admire.",
    "「更多」或「旅程護照」→「我的車庫」": "More or Journey passport → My garage",
    "選一款車，拖曳移動，右鍵拖曳或雙指扭轉換個角度，查看外觀與來源": "Select a train, drag to move, right-drag or twist two fingers to turn it, and check its references",
    "田園小站免費，其他場景用島民點數兌換；在場景頁裡可以直接換場景、換車。": "Countryside Station is free; the other scenes are redeemed with Islander Points. On the scene page you can switch scenes and cars right there.",
    "登入軌島帳號後，「更多」→「我的車庫」，最上面的「車庫場景」第一格是免費的田園小站，後面是可以兌換的場景（例如南迴海岸、十分老街），旁邊有你目前的點數": "After signing in to your Rail Island account, open More → My garage. Garage scenes at the top starts with the free Countryside Station, followed by the scenes you can redeem (such as South Link Coast and Shifen Old Street), with your current points",
    "點田園小站或已解鎖的場景，直接打開場景頁；點鎖住的會打開兌換視窗，按「用 N 點兌換」，兌換後按「看場景」。點數不夠會寫「還差 N 點」": "Tap Countryside Station or an unlocked scene to open the scene page. A locked one opens the redeem window: press Redeem for N points, then View scene. If you’re short, it shows N points short",
    "場景頁上方那排點別座場景就地換過去，鎖住的會打開兌換視窗；下面那排車款點一下，就換成在這座跑的另一台車。從舞台上的「場景」分頁也能進來": "On the scene page, tap another scene in the row at the top to switch right there; a locked one opens the redeem window. Tap a car in the row below to switch to another car that runs on this scene. The Scene tab on the stage opens the scene page too",
    "島民點數靠 App 的「校正懸賞」錄旅程累積，照實際錄到的里程算；兌換一次就永久解鎖。沒登入時只有田園小站。": "Islander Points come from recording trips for Calibration bounties in the app, based on the distance actually recorded; a scene unlocks permanently once redeemed. Without signing in, only Countryside Station is available.",
    "點「開始收集」，從發車一路陪它到終點": "Choose Start collecting and follow from departure to the terminus",
    "舊有車種章自動帶入；收藏條件準備中的款式不計入完成比例。": "Existing train-type stamps count automatically. Models without collection rules are excluded from your completion total.",
    "新增收藏車庫，可旋轉欣賞已入庫的小車、查看來源與收集條件；既有車種章會自動帶入。": "Added a collection garage to rotate your little trains and view their references and collection requirements. Existing train-type stamps count automatically.",
    "已入庫": "Collected",
    "待收集": "To collect",
    "收藏條件準備中": "Collection rules coming later",
    "Q 版收藏模型": "Miniature keepsake",
    "這款車的收藏方式仍在準備中。": "The way to collect this train is still being prepared.",
    "完成「{name}」收藏，代表車型已入庫。": "Collected “{name}”. Its representative model is in your garage.",
    "跟完一趟「{name}」，收入代表車型。": "Follow a complete “{name}” journey to collect its representative model.",
    "取得「{name}」收集章，收入代表車型。": "Earn the “{name}” stamp to collect its representative model.",
    "展示模式・不計入收藏": "Demo collection · no progress saved",
    "首次入庫：{date}": "First collected: {date}",
    "再陪它跑一趟": "Follow it again",
    "開始收集": "Start collecting",
    "收藏的是紀念模型，不代表曾搭乘這個實際車型或車號。": "These are keepsake models, not proof of riding a specific real vehicle or fleet number.",
    "外觀依公開照片參考繪製；照片僅連結，未作為模型貼圖。": "Models reference public photographs. Photos are linked only and are not used as textures.",
    "{count} 款車車": "{count} trains",
    "第一格車位，留給下一段旅程。": "Your first space is waiting for your next journey.",
    "沒有符合條件的車款。": "No trains match these filters.",
    "回到我的車庫": "Back to my garage",
    "館藏模型 {count} 款": "{count} models in the catalog",
    "回到地圖": "Back to map",
    "每一趟陪伴，都有一台車車留下來。已取得的車種章會自動收入車庫。": "Keep a little train from your journeys. Existing train-type stamps carry over automatically.",
    "可收集車款": "Available to collect",
    "車型展示": "Train display",
    "這個裝置暫時無法顯示 3D，收藏紀錄與來源仍可查看。": "3D is unavailable on this device. Your collection and references are still accessible.",
    "左右拖曳，看看每一面": "Drag left or right to explore",
    "向左旋轉": "Rotate left",
    "向右旋轉": "Rotate right",
    "自動旋轉": "Auto-rotate",
    "全部車款": "All trains",
    "篩選鐵道系統": "Filter rail systems",
    "所有系統": "All systems",
    "選擇車款": "Choose a train",
    "海岸行旅": "Coastal journey",
    "環形試跑": "Loop track",
    "環形試跑 · 拖曳移動，右鍵拖曳或雙指扭轉換角度": "Loop track · Drag to move, right-drag or twist two fingers to turn",
    "反向行駛": "Reverse direction",
    "暫停行駛": "Pause journey",
    "開始行駛": "Start journey",
    "頭城海岸・龜山島": "Toucheng coast · Guishan Island",
    "日出": "Sunrise",
    "藍天": "Blue skies",
    "黃昏": "Dusk",
    "星空": "Starry night",
    "天色": "Sky",
    "車庫新增三節編組的頭城海岸行旅，沿著無盡鐵道欣賞立體海岸與龜山島；依台灣時間呈現日出、藍天、黃昏或星空，也能調整視角與反向欣賞車身": "Take a three-car train along endless rails through the 3D Toucheng coast and Guishan Island scenery. Sunrise, blue skies, dusk or stars follow Taiwan time. Adjust the view or reverse direction to see the other side.",
    "近看小車": "Close-up",
    "提高視角": "Raise viewing angle",
    "降低視角": "Lower viewing angle",
    "重設視角": "Reset view",
    "拖曳移動，右鍵拖曳或雙指扭轉看每一面": "Drag to move, right-drag or twist to see every side",
    "車庫改用下拉選單直接選車，按鐵道系統分組；展示台移到更容易看見的位置，不用輸入車型名稱": "Choose a train from the garage dropdown, grouped by rail system. The display is now easier to see, without typing a model name.",
    "查看所有車款": "View all trains",
    "看看展示車庫": "Try the demo garage",
    "進度沿用旅程護照；收藏條件準備中的車款不計入完成比例。": "Progress comes from your journey passport. Models with pending collection rules do not count toward completion.",
    "已入庫 {count} 款，共可收集 {total} 款": "{count} collected out of {total} available",
    "台灣高鐵": "Taiwan High Speed Rail",
    "阿里山林鐵": "Alishan Forest Railway",
    "台糖": "Taiwan Sugar Railway",
    "台北捷運": "Taipei Metro",
    "桃園捷運": "Taoyuan Metro",
    "新北捷運": "New Taipei Metro",
    "台中捷運": "Taichung Metro",
    "高雄捷運": "Kaohsiung Metro",
    "高雄輕軌": "Kaohsiung Light Rail"
});
  Object.assign(messages.ja, {
    "我的車庫": "マイ車庫",
    "打開收藏，看看車車": "集めた車両を見に行く",
    "已入庫 {count} 款": "{count} 種を収集済み",
    "車庫暫時無法載入，請稍後重試。": "車庫を読み込めませんでした。しばらくしてからお試しください。",
    "收藏資料載入中，請稍後再試。": "コレクションを読み込み中です。少しお待ちください。",
    "車庫入庫　<b>{name}</b>": "車庫に入庫：<b>{name}</b>",
    "把旅程護照裡的收集章，變成可以旋轉欣賞的小車。": "旅程パスポートのスタンプが、回して眺められる小さな車両になります。",
    "「更多」或「旅程護照」→「我的車庫」": "「もっと」または「旅程パスポート」→「マイ車庫」",
    "選一款車，拖曳移動，右鍵拖曳或雙指扭轉換個角度，查看外觀與來源": "車両を選び、ドラッグで移動、右ドラッグか2本指のひねりで向きを変えて、外観と出典を確認します",
    "田園小站免費，其他場景用島民點數兌換；在場景頁裡可以直接換場景、換車。": "「田園の小駅」は無料、ほかの情景は島民ポイントで交換します。情景ページでは、その場で情景や車両を切り替えられます。",
    "登入軌島帳號後，「更多」→「我的車庫」，最上面的「車庫場景」第一格是免費的田園小站，後面是可以兌換的場景（例如南迴海岸、十分老街），旁邊有你目前的點數": "軌島アカウントにログインしてから「その他」→「マイ車庫」。一番上の「車庫の情景」は無料の「田園の小駅」が先頭で、続いて交換できる情景（南廻海岸、十分老街など）と、いまのポイントが表示されます",
    "點田園小站或已解鎖的場景，直接打開場景頁；點鎖住的會打開兌換視窗，按「用 N 點兌換」，兌換後按「看場景」。點數不夠會寫「還差 N 點」": "「田園の小駅」か解放済みの情景をタップすると情景ページが開きます。未解放の情景は交換画面が開くので「N ポイントで交換」を押し、交換したら「情景を見る」を押します。ポイントが足りないと「あと N ポイント」と表示されます",
    "場景頁上方那排點別座場景就地換過去，鎖住的會打開兌換視窗；下面那排車款點一下，就換成在這座跑的另一台車。從舞台上的「場景」分頁也能進來": "情景ページ上部の列で別の情景をタップすると、その場で切り替わります。未解放の情景は交換画面が開きます。その下の車両の列をタップすると、この情景を走る別の車両に変えられます。ステージの「情景」タブからも開けます",
    "島民點數靠 App 的「校正懸賞」錄旅程累積，照實際錄到的里程算；兌換一次就永久解鎖。沒登入時只有田園小站。": "島民ポイントはアプリの「校正懸賞」で旅程を記録してたまり、実際に記録できた距離で計算します。一度交換すると永久に解放されます。ログインしていないときは「田園の小駅」だけです。",
    "點「開始收集」，從發車一路陪它到終點": "「収集を始める」を押し、始発から終点まで追いかけます",
    "舊有車種章自動帶入；收藏條件準備中的款式不計入完成比例。": "取得済みの車種スタンプを自動で反映します。収集条件を準備中の車両は達成率に含みません。",
    "新增收藏車庫，可旋轉欣賞已入庫的小車、查看來源與收集條件；既有車種章會自動帶入。": "コレクション車庫を追加しました。集めた小さな車両を回して眺め、出典と収集条件を確認できます。取得済みの車種スタンプも自動で反映されます。",
    "已入庫": "収集済み",
    "待收集": "未収集",
    "收藏條件準備中": "収集条件を準備中",
    "Q 版收藏模型": "ミニチュア記念モデル",
    "這款車的收藏方式仍在準備中。": "この車両の収集方法は準備中です。",
    "完成「{name}」收藏，代表車型已入庫。": "「{name}」を収集しました。代表モデルが車庫に入りました。",
    "跟完一趟「{name}」，收入代表車型。": "「{name}」を始発から終点まで追いかけると、代表モデルを収集できます。",
    "取得「{name}」收集章，收入代表車型。": "「{name}」のスタンプで代表モデルを収集できます。",
    "展示模式・不計入收藏": "展示モード・収集記録には反映されません",
    "首次入庫：{date}": "初入庫：{date}",
    "再陪它跑一趟": "もう一度追いかける",
    "開始收集": "収集を開始",
    "收藏的是紀念模型，不代表曾搭乘這個實際車型或車號。": "記念モデルの収集であり、実際の車種や車両番号への乗車証明ではありません。",
    "外觀依公開照片參考繪製；照片僅連結，未作為模型貼圖。": "公開写真を参考に制作しています。写真は出典リンクのみで、テクスチャには使用していません。",
    "{count} 款車車": "{count} 種の車両",
    "第一格車位，留給下一段旅程。": "最初の車両スペースは、次の旅のために。",
    "沒有符合條件的車款。": "条件に合う車両がありません。",
    "回到我的車庫": "マイ車庫に戻る",
    "館藏模型 {count} 款": "収録モデル {count} 種",
    "回到地圖": "地図に戻る",
    "每一趟陪伴，都有一台車車留下來。已取得的車種章會自動收入車庫。": "旅の思い出を小さな車両に。取得済みの車種スタンプを自動で車庫に反映します。",
    "可收集車款": "収集可能な車両",
    "車型展示": "車両展示",
    "這個裝置暫時無法顯示 3D，收藏紀錄與來源仍可查看。": "この端末では現在 3D を表示できません。収集記録と出典は引き続き確認できます。",
    "左右拖曳，看看每一面": "左右にドラッグして眺める",
    "向左旋轉": "左に回す",
    "向右旋轉": "右に回す",
    "自動旋轉": "自動回転",
    "全部車款": "すべての車両",
    "篩選鐵道系統": "鉄道システムで絞り込み",
    "所有系統": "すべてのシステム",
    "選擇車款": "車両を選ぶ",
    "海岸行旅": "海辺の旅",
    "環形試跑": "周回コース",
    "環形試跑 · 拖曳移動，右鍵拖曳或雙指扭轉換角度": "周回コース · ドラッグで移動、右ドラッグか2本指のひねりで向きを変える",
    "反向行駛": "進行方向を反転",
    "暫停行駛": "走行を一時停止",
    "開始行駛": "走行を開始",
    "頭城海岸・龜山島": "頭城海岸・亀山島",
    "日出": "日の出",
    "藍天": "青空",
    "黃昏": "夕暮れ",
    "星空": "星空",
    "天色": "時間帯",
    "車庫新增三節編組的頭城海岸行旅，沿著無盡鐵道欣賞立體海岸與龜山島；依台灣時間呈現日出、藍天、黃昏或星空，也能調整視角與反向欣賞車身": "車庫に3両編成で走る頭城海岸の旅を追加。どこまでも続く線路と立体的な海岸、亀山島を眺められます。台湾時間に合わせて日の出、青空、夕暮れ、星空に変化。視点や進行方向を変えて車体を楽しめます。",
    "近看小車": "車両を眺める",
    "提高視角": "視点を上げる",
    "降低視角": "視点を下げる",
    "重設視角": "視点をリセット",
    "拖曳移動，右鍵拖曳或雙指扭轉看每一面": "ドラッグで移動、右ドラッグか2本指のひねりで各面を眺める",
    "車庫改用下拉選單直接選車，按鐵道系統分組；展示台移到更容易看見的位置，不用輸入車型名稱": "車庫のプルダウンから鉄道システム別に車両を選べるようになりました。車名を入力せず、見やすい位置でモデルを楽しめます。",
    "查看所有車款": "すべての車両を見る",
    "看看展示車庫": "展示車庫を見る",
    "進度沿用旅程護照；收藏條件準備中的車款不計入完成比例。": "旅程パスポートの進捗を反映します。収集条件が準備中の車両は達成率に含みません。",
    "已入庫 {count} 款，共可收集 {total} 款": "収集可能な {total} 種のうち {count} 種を収集済み",
    "台灣高鐵": "台湾高速鉄道",
    "阿里山林鐵": "阿里山森林鉄道",
    "台糖": "台糖（糖業鉄道）",
    "台北捷運": "台北メトロ",
    "桃園捷運": "桃園メトロ",
    "新北捷運": "新北メトロ",
    "台中捷運": "台中メトロ",
    "高雄捷運": "高雄メトロ",
    "高雄輕軌": "高雄ライトレール"
});

  // 收藏車庫精修模型與護照里程碑。
  Object.assign(messages.en, {
  "也可以累積護照進度，解鎖這款紀念模型。": "You can also unlock this keepsake through passport milestones.",
  "小車載入中…": "Loading your train…",
  "小車載入失敗，請重試；收藏進度不受影響。": "The train could not load. Please retry; your collection is safe.",
  "已達成「{goal}」，紀念模型已入庫。": "“{goal}” achieved. This keepsake is in your garage.",
  "取得「{name}」收集章，或達成「{goal}」。": "Earn the “{name}” stamp, or achieve “{goal}”.",
  "查看旅程護照": "View journey passport",
  "模型製作：軌島（Q 版示意）": "Models by Rail Island (stylized miniatures)",
  "外觀參考": "Appearance references",
  "累積旅程，收藏小車。既有車種章與護照進度會自動帶入。": "Turn journeys into little trains. Your existing stamps and passport progress carry over.",
  "重新載入小車": "Reload train",
  "車型與來源": "Model and references",
  "進度沿用旅程護照；62 款有收集條件、另 17 款用島民點數兌換，既有車種章自動帶入。": "62 trains have collection goals; the other 17 are redeemed with Islander Points. Progress comes from your journey passport, including existing train-type stamps.",
  "累積完乘、里程、車站與支線章，解鎖 62 款紀念模型": "Complete journeys, cover distance, collect stations and branch-line stamps to unlock 62 keepsakes",
  "既有車種章自動帶入，62 款車也能透過護照里程碑收集；另 17 款用島民點數兌換。": "Existing train-type stamps carry over. The 62 models can also be collected through passport milestones; the other 17 are redeemed with Islander Points.",
  "新增收藏車庫，62 款精修小車可旋轉欣賞；還沒收集到的是灰色車體，累積旅程進度解鎖後才有塗裝，舊護照自動帶入": "New collection garage with 62 detailed trains to rotate and admire. Trains you haven't collected yet appear as plain grey models — their livery arrives once your journey progress unlocks them. Existing passport progress carries over.",
  "完乘 {count} 趟": "Complete {count} journeys",
  "累積旅程 {count} 公里": "Travel {count} km in your passport",
  "收集 {count} 座車站": "Collect {count} stations",
  "取得 {count} 枚支線章": "Earn {count} branch-line stamps"
});
  Object.assign(messages.ja, {
  "也可以累積護照進度，解鎖這款紀念模型。": "パスポートの達成目標でも、この記念モデルを収集できます。",
  "小車載入中…": "車両を読み込み中…",
  "小車載入失敗，請重試；收藏進度不受影響。": "車両を読み込めませんでした。再試行してください。収集記録は保持されています。",
  "已達成「{goal}」，紀念模型已入庫。": "「{goal}」を達成し、記念モデルが車庫に入りました。",
  "取得「{name}」收集章，或達成「{goal}」。": "「{name}」のスタンプ、または「{goal}」で収集できます。",
  "查看旅程護照": "旅程パスポートを見る",
  "模型製作：軌島（Q 版示意）": "モデル制作：軌島（デフォルメ模型）",
  "外觀參考": "外観の参考資料",
  "累積旅程，收藏小車。既有車種章與護照進度會自動帶入。": "旅を重ねて小さな車両を集めましょう。取得済みスタンプとパスポートの進捗を引き継ぎます。",
  "重新載入小車": "車両を再読み込み",
  "車型與來源": "車両モデルと出典",
  "進度沿用旅程護照；62 款有收集條件、另 17 款用島民點數兌換，既有車種章自動帶入。": "62種類に収集条件があり、ほかの17種類は島民ポイントで交換できます。既存の車種スタンプを含む旅程パスポートの進捗を反映します。",
  "累積完乘、里程、車站與支線章，解鎖 62 款紀念模型": "完乗・距離・駅・支線スタンプを積み重ね、62種類の記念モデルを収集",
  "既有車種章自動帶入，62 款車也能透過護照里程碑收集；另 17 款用島民點數兌換。": "既存の車種スタンプを引き継ぎます。62種類はパスポートの達成目標でも収集でき、ほかの17種類は島民ポイントで交換できます。",
  "新增收藏車庫，62 款精修小車可旋轉欣賞；還沒收集到的是灰色車體，累積旅程進度解鎖後才有塗裝，舊護照自動帶入": "62種類の精密なミニ車両を回して楽しめる車庫を追加。まだ集めていない車両はグレーの車体で並び、旅の記録が条件を満たすと塗装が現れます。既存のパスポートの記録はそのまま引き継がれます。",
  "完乘 {count} 趟": "{count} 回完乗する",
  "累積旅程 {count} 公里": "旅程を {count} km 達成する",
  "收集 {count} 座車站": "{count} 駅を収集する",
  "取得 {count} 枚支線章": "支線スタンプを {count} 個集める"
});
  // issue #48（搜尋接上車種／車型）：新的 runtime key 與第一層更新紀錄。
  Object.assign(messages.en, {
    "車型": "Train model",
    "車型依台鐵公告的車種代碼比對，實際配車以當日營運為準": "Models are matched from the car-class codes TRA publishes; the actual consist depends on that day's operations.",
    "共 {n} 班符合，正在跑的排前面": { one: "{n} service found, currently running first", other: "{n} services found, currently running first" },
    "搜尋框可以打車種與車型了：輸入「自強號」「EMU3000」「太魯閣」會列出符合的班次，正在跑的排前面，也能點車型看介紹（謝謝網友回報）": "You can now search by train class and model. Type “Tze-Chiang”, “EMU3000” or “Taroko” to list matching services, with the ones currently running first; tap a model to read about it. (Thanks to the readers who wrote in.)"
  });
  Object.assign(messages.ja, {
    "車型": "車両形式",
    "車型依台鐵公告的車種代碼比對，實際配車以當日營運為準": "車両形式は台鉄が公表する車種コードで照合しています。実際の編成は当日の運用によります。",
    "共 {n} 班符合，正在跑的排前面": "{n}本が該当（走行中を先頭に表示）",
    "搜尋框可以打車種與車型了：輸入「自強號」「EMU3000」「太魯閣」會列出符合的班次，正在跑的排前面，也能點車型看介紹（謝謝網友回報）": "検索欄で列車種別と車両形式を検索できるようになりました。「自強号」「EMU3000」「タロコ」などを入力すると該当する列車が一覧表示され、走行中の列車が先頭に並びます。車両形式をタップすると解説が読めます。（ご報告ありがとうございます）"
  });
  // 9/8 三處顯示修正（看板單組站標題／線名孤兒空白／跟車卡被壓成 96px）的第一層更新紀錄。
  Object.assign(messages.en, {
    "調大字級時，轉乘接續裡的車次與「剩 N 分」會跟著一起放大，不再只長一點點": "At larger text sizes the train number and \"N min left\" in transfer connections now scale with the main text instead of barely growing.",
    "修正車站看板與跟車卡三處顯示問題：只有一條線經過的站不再多出線名標題、車號前不再多一個空格、跟車時拖地圖不會再把列車卡壓扁": "Fixed three display issues on the station board and the follow card: stations served by a single line no longer show a redundant line heading, train numbers no longer carry a stray leading space, and dragging the map while following a train no longer squashes the train card."
  });
  Object.assign(messages.ja, {
    "調大字級時，轉乘接續裡的車次與「剩 N 分」會跟著一起放大，不再只長一點點": "文字を大きくしたとき、乗り換え接続の列車番号と「あと N 分」も本文と同じ倍率で大きくなるようになりました。",
    "修正車站看板與跟車卡三處顯示問題：只有一條線經過的站不再多出線名標題、車號前不再多一個空格、跟車時拖地圖不會再把列車卡壓扁": "駅の発車案内とフォローカードの表示を3点修正しました。1路線のみの駅で余分な路線見出しが出ない、列車番号の前に余分な空白が入らない、追跡中に地図をドラッグしても列車カードがつぶれない。"
  });
  // 9/8 收集章／今日亮點的系統歸屬修正（環島之星 1、2 次與阿里山林鐵撞號）的第一層更新紀錄。
  Object.assign(messages.en, {
    "修正護照收集章與今日亮點：點「環島之星」不再跑成阿里山林鐵的同號車": "Fixed the passport stamps and Today's highlights: tapping “Formosa Star” no longer follows the Alishan Forest Railway service that happens to share its train number."
  });
  Object.assign(messages.ja, {
    "修正護照收集章與今日亮點：點「環島之星」不再跑成阿里山林鐵的同號車": "パスポートのスタンプと「今日のみどころ」を修正しました。「環島之星」をタップしても、同じ列車番号の阿里山森林鉄道の列車を追跡しなくなりました。"
  });
  // 9/8 收集章「今天沒有班次」說明卡（故事＋下一個開行日）的第一層更新紀錄。
  Object.assign(messages.en, {
    "收集章今天沒有班次時，改成跳出這班車的故事卡，並告訴你班表上的下一個開行日": "When a collection stamp has no service today, tapping it now opens that train’s story card and tells you the next date it runs in the timetable."
  });
  Object.assign(messages.ja, {
    "收集章今天沒有班次時，改成跳出這班車的故事卡，並告訴你班表上的下一個開行日": "スタンプの列車が本日運行しない場合、タップするとその列車のストーリーカードが開き、時刻表上の次の運行日をお知らせします。"
  });
  // 2026-11-03 導覽改版：查詢首頁「去哪裡」、最愛「＋ 新增地點」、路線面板看板返回鈕的新字串。
  Object.assign(messages.en, {
    "去哪裡": "Where to",
    "＋ 新增地點": "+ Add place",
    "點地圖選位置": "Tap the map to pick a spot",
    "點了飛過去": "Tap to fly there",
    "回到路線：{name}": "Back to route: {name}",
  });
  Object.assign(messages.ja, {
    "去哪裡": "行き先",
    "＋ 新增地點": "＋ 場所を追加",
    "點地圖選位置": "地図をタップして場所を選択",
    "點了飛過去": "タップで移動",
    "回到路線：{name}": "路線に戻る：{name}",
  });
  // 9/8 捷運跟車卡新增車次欄的第一層更新紀錄。
  Object.assign(messages.en, {
    "跟隨台北捷運列車時，官方有給車次的班次會在資訊卡上方顯示車次": "When you follow a Taipei Metro train, the card now shows its train number at the top for services where the official feed provides one."
  });
  Object.assign(messages.ja, {
    "跟隨台北捷運列車時，官方有給車次的班次會在資訊卡上方顯示車次": "台北メトロの列車を追跡すると、公式データに列車番号がある便はカード上部に列車番号を表示します。"
  });
})();

Object.assign(window.RAIL_I18N_MESSAGES.en, {"車庫加入環形試跑，三節小車沿彎道逐節轉向，可暫停、反向與自由旋轉欣賞；所有場景都能按鈕、滾輪或雙指縮放，海岸行旅也保留在選單中": "The garage now has a loop track. Each of the three cars follows the curves individually. Pause, reverse, rotate, and zoom with buttons, the mouse wheel or a two-finger gesture. The coastal journey remains in the scene menu."});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"車庫加入環形試跑，三節小車沿彎道逐節轉向，可暫停、反向與自由旋轉欣賞；所有場景都能按鈕、滾輪或雙指縮放，海岸行旅也保留在選單中": "車庫に周回コースを追加。3両の小さな列車が1両ずつカーブに沿って走ります。一時停止、逆走、自由な視点回転に対応。どの場面もボタン、ホイール、ピンチで拡大・縮小できます。海辺の旅も場面メニューに残しています。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"放大場景":"Zoom in", "縮小場景":"Zoom out", "縮放比例":"Zoom level"});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"放大場景":"拡大", "縮小場景":"縮小", "縮放比例":"表示倍率"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正車庫試跑時中間車廂消失的問題，環形與海岸場景都會完整顯示三節編組，輕軌分節也能正常欣賞": "Fixed missing middle cars in the garage. Both the loop track and coastal journey now display the full three-car formation, including articulated light rail sections."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正車庫試跑時中間車廂消失的問題，環形與海岸場景都會完整顯示三節編組，輕軌分節也能正常欣賞": "車庫の試走で中間車両が消える問題を修正。周回コースと海辺の旅で3両編成がすべて表示され、連接式のライトレールも各車体を眺められます。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"補齊象山至廣慈／奉天宮的雙向軌道，來回列車沿各自股道進出，修正延伸段在 3D 地圖中斷的問題": "Completed both tracks between Xiangshan and Guangci/Fengtian Temple. Trains now use their respective tracks, fixing the missing extension in the 3D map."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"補齊象山至廣慈／奉天宮的雙向軌道，來回列車沿各自股道進出，修正延伸段在 3D 地圖中斷的問題": "象山から広慈／奉天宮までの上下線を補完。列車がそれぞれの線路を走り、3D地図で延伸区間が途切れる問題を修正しました。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正車庫三節車廂的車窗反光不一致；海岸行旅的玻璃會跟著日出、藍天、黃昏與星空變換光影": "Fixed inconsistent window reflections across the three garage cars. Glass in the coastal journey now reflects sunrise, blue skies, sunset and the night sky."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正車庫三節車廂的車窗反光不一致；海岸行旅的玻璃會跟著日出、藍天、黃昏與星空變換光影": "車庫の3両で窓の反射が異なる問題を修正。海辺の旅では、ガラスの光と色が朝日、青空、夕暮れ、星空に合わせて変わります。"});
Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正台鐵行車曲線更新後部分列車退回示意線形的問題，加開車也能沿已知連通股道行駛，雙軌與地下、高架顯示保持一致": "Fixed TRA trains reverting to schematic routes after motion profile updates. Additional services now use known connected tracks, keeping separate tracks and underground or elevated levels consistent."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正台鐵行車曲線更新後部分列車退回示意線形的問題，加開車也能沿已知連通股道行駛，雙軌與地下、高架顯示保持一致": "走行曲線の更新後に一部の台鉄列車が模式線に戻る問題を修正。臨時列車も接続が確認された線路を走り、複線や地下・高架の表示を維持します。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"環形試跑放大時會鎖定三節列車、跟著編組繞圈，旋轉時保持列車置中；縮回 100% 即可欣賞完整跑道": "Zooming in on the loop track now centers and follows the three-car train, including when rotating the view. Return to 100% to see the whole track."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"環形試跑放大時會鎖定三節列車、跟著編組繞圈，旋轉時保持列車置中；縮回 100% 即可欣賞完整跑道": "周回コースを拡大すると3両編成を中央に捉えて追いかけ、視点を回転しても列車が中央に留まります。100%に戻すとコース全体を見渡せます。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"鎖定": "Locked", "自由": "Free", "車頭鎖定：開啟": "Train head lock: on", "車頭鎖定：關閉": "Train head lock: off", "鎖定時可縮放、旋轉；關閉後自由移動，再開啟回到車頭": "Zoom and rotate while locked. Unlock to move freely, then lock again to return to the train head.", "手機跟車與放空跟車加入車頭鎖定開關，縮放旋轉時保持車頭置中；關閉後可自由移動，再開啟回到原列車": "Mobile train following and ambient train following now have a head lock. Zoom and rotate with the head centered, unlock to explore, then lock again to return to the same train.", "3D 高架軌道補上示意橋面與橋墩，地面路段補上路基；開關地形都連接地表，列車不再只有懸空的軌道承托": "Elevated 3D tracks now have illustrative bridge decks and piers, with track beds for surface sections. Supports meet the ground with terrain on or off."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"鎖定": "固定", "自由": "自由", "車頭鎖定：開啟": "先頭車両の固定：オン", "車頭鎖定：關閉": "先頭車両の固定：オフ", "鎖定時可縮放、旋轉；關閉後自由移動，再開啟回到車頭": "固定中も拡大縮小・回転できます。解除すると自由に移動でき、再び固定すると先頭車両に戻ります。", "手機跟車與放空跟車加入車頭鎖定開關，縮放旋轉時保持車頭置中；關閉後可自由移動，再開啟回到原列車": "スマートフォンの列車追跡と鑑賞モードに先頭固定スイッチを追加。拡大縮小・回転中も先頭を中央に保ち、解除して自由に移動した後も同じ列車へ戻れます。", "3D 高架軌道補上示意橋面與橋墩，地面路段補上路基；開關地形都連接地表，列車不再只有懸空的軌道承托": "3D高架線路に模式的な橋桁と橋脚、地上区間に路盤を追加。地形の起伏の有無に合わせて地表につながります。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正一般路段被誤畫成高架橋的問題；橋梁只依明確標記呈現，普通軌道貼近地表，保留交會與地下路段的高低差": "Fixed ordinary tracks incorrectly shown as viaducts. Bridges now require explicit bridge tags; ordinary tracks follow the ground while crossings and underground sections retain their height separation."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正一般路段被誤畫成高架橋的問題；橋梁只依明確標記呈現，普通軌道貼近地表，保留交會與地下路段的高低差": "通常の線路が高架橋として表示される問題を修正。橋は明示された情報に基づいて表示し、通常区間は地表に沿わせ、交差部と地下区間の高低差を保ちます。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正地形資料較慢載入時，橋梁與橋墩會被地面埋住的問題；地形到齊後會自動回到正確高度": "Fixed bridges and piers being buried under the ground when the terrain data arrives late; they now return to the right height as soon as the terrain finishes loading."});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"橋梁與隧道改依官方橋隧圖資補正，高鐵、臺中捷運等原本被畫成平地的高架與隧道路段回到正確高度；沒有明確資料的一般路段仍然貼地": "Bridges and tunnels are now corrected against official structure data, so elevated and tunnel sections on the high speed rail, Taichung metro and other lines that used to be drawn at ground level sit at the right height. Ordinary track without clear data still follows the ground."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正地形資料較慢載入時，橋梁與橋墩會被地面埋住的問題；地形到齊後會自動回到正確高度": "地形データの読み込みが遅れたときに橋と橋脚が地面に埋もれる問題を修正しました。地形が揃うと自動的に正しい高さに戻ります。"});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"橋梁與隧道改依官方橋隧圖資補正，高鐵、臺中捷運等原本被畫成平地的高架與隧道路段回到正確高度；沒有明確資料的一般路段仍然貼地": "橋とトンネルを公式の構造物データで補正し、台湾高速鉄道や台中メトロなどで地平として描かれていた高架・トンネル区間が正しい高さになりました。明確なデータがない通常区間は地表に沿ったままです。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正低角度跟車時車頭超出畫面，以及平原號等示意列車在高架橋下行駛的問題": "Fixed the train head leaving the screen at low viewing angles and illustrative trains such as the Plains Express running beneath elevated tracks."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正低角度跟車時車頭超出畫面，以及平原號等示意列車在高架橋下行駛的問題": "低い視点で追跡中に先頭車両が画面外に出る問題と、平原号などの模式列車が高架線路の下を走る問題を修正しました。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"捷運與輕軌雙軌改為靠右行駛，來車與去車各走正確的一側；原本多數路線的兩個方向畫反了": "Metro and light rail double tracks now run on the right, so each direction uses its correct track; on most lines the two directions were previously drawn on the wrong sides."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"捷運與輕軌雙軌改為靠右行駛，來車與去車各走正確的一側；原本多數路線的兩個方向畫反了": "メトロとライトレールの複線を右側通行に修正し、往路と復路がそれぞれ正しい線路を走るようになりました。これまでは多くの路線で両方向が左右逆に描かれていました。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"推拉式自強號畫出完整 14 節（前後機車加 12 節客車），不再只顯示 3 節示意": "The push-pull Tze-Chiang Express now shows all 14 cars (a locomotive at each end plus 12 coaches) instead of a three-car illustration."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"推拉式自強號畫出完整 14 節（前後機車加 12 節客車），不再只顯示 3 節示意": "推拉式（プッシュプル）自強号を、両端の機関車と客車12両を合わせた14両編成で表示するようになりました。これまでは3両の模式表示でした。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"夜間地景的道路、機場鋪面與底圖鐵道跟著地面一起變暗，不再蓋過軌道與列車；白天配色維持不變": "At night the landscape map now darkens roads, airport paving and basemap railways along with the ground, so they no longer drown out the tracks and trains; daytime colours are unchanged."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"夜間地景的道路、機場鋪面與底圖鐵道跟著地面一起變暗，不再蓋過軌道與列車；白天配色維持不變": "夜間の風景地図で、道路・空港の舗装・ベースマップの鉄道線を地面と一緒に暗くし、線路と列車が見えにくくならないようにしました。昼間の配色は変わりません。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"通行證不用先登入也看得到：面板直接打得開，可以先看清楚有哪些功能，要看價格或訂閱時才需要登入軌島帳號。已經訂閱的人一樣從同一個地方登入恢復。": "You no longer have to sign in before looking at the pass: the panel opens straight away, so you can see exactly what it includes first. Signing in with a Rail Island account is only needed to see prices or subscribe, and anyone who already subscribed restores from the same place."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"通行證不用先登入也看得到：面板直接打得開，可以先看清楚有哪些功能，要看價格或訂閱時才需要登入軌島帳號。已經訂閱的人一樣從同一個地方登入恢復。": "パスの内容はログインしなくても確認できます。パネルがそのまま開くので、まず何が含まれるかをご覧いただけます。軌島アカウントへのログインが必要なのは料金の表示と購入のときだけで、購入済みの方も同じ場所から復元できます。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"網站也能用軌島通行證：用同一個軌島帳號登入，App 訂的資格就生效——收藏與完乘同步、行程分享、跟車配樂、匯入 Google Maps 清單、衛星高解析都會打開。訂閱仍只在 App 內完成，網站不收費。": "The Rail Island Pass now works on the web too: sign in with the same Rail Island account and the pass you bought in the app takes effect here — cloud sync for favourites and completed journeys, trip sharing, the train soundtrack, Google Maps list import and high-resolution satellite tiles all open up. Subscriptions are still purchased in the app; the website never charges you."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"網站也能用軌島通行證：用同一個軌島帳號登入，App 訂的資格就生效——收藏與完乘同步、行程分享、跟車配樂、匯入 Google Maps 清單、衛星高解析都會打開。訂閱仍只在 App 內完成，網站不收費。": "軌島パスがWebでも使えるようになりました。同じ軌島アカウントでログインすると、Appで購入したパスがWebでも有効になり、お気に入りと完乗記録の同期、旅程共有、追跡サウンドトラック、Googleマップのリスト読み込み、高解像度衛星地図が利用できます。購入は引き続きApp内のみで、Webでは課金しません。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"網站也能用軌島通行證了：用同一個軌島帳號登入，App 訂的資格就在網站生效": "The Rail Island Pass now works on the web: sign in with the same Rail Island account and the pass you bought in the app takes effect here."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"網站也能用軌島通行證了：用同一個軌島帳號登入，App 訂的資格就在網站生效": "軌島パスがWebでも使えるようになりました。同じ軌島アカウントでログインすると、Appで購入したパスがWebでも有効になります。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"App 的通行證面板不用先登入也打得開，先看清楚有哪些功能，要訂閱時才登入": "The pass panel in the app now opens without signing in first, so you can see what's included before you subscribe."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"App 的通行證面板不用先登入也打得開，先看清楚有哪些功能，要訂閱時才登入": "Appのパス画面はログインしなくても開けるようになりました。内容を確かめてから、購入するときにログインします。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正網站上的 Google 與 Apple 登入會顯示登入失敗的問題，登入後收藏與完乘即可同步": "Fixed sign-in on the website failing with an error: Google and Apple sign-in now work, and your collection and ride records sync once you are signed in."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正網站上的 Google 與 Apple 登入會顯示登入失敗的問題，登入後收藏與完乘即可同步": "Webサイトでログインが「失敗」と表示される問題を修正しました。GoogleとAppleのログインが正常に完了し、ログイン後はコレクションと乗車記録が同期されます。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"地下列車可以改成實色：「更多」的「透視顯示」切到「實體」": "Underground trains can now be shown solid: switch See-through view to Solid under More."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"地下列車可以改成實色：「更多」的「透視顯示」切到「實體」": "地下の列車を実体表示にできます：「その他」の「透視表示」を「実体」に切り替えます。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"轉乘接續也列捷運了：高鐵桃園等轉乘站會顯示桃園機場捷運與高雄捷運的接續班次，機捷每一班還標出直達車或普通車": "Transfer connections now include metros: stations such as Taoyuan HSR list onward Taoyuan Airport MRT and Kaohsiung Metro departures, and every Airport MRT train shows whether it is Express or Commuter."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"轉乘接續也列捷運了：高鐵桃園等轉乘站會顯示桃園機場捷運與高雄捷運的接續班次，機捷每一班還標出直達車或普通車": "乗り継ぎ案内にメトロが加わりました。桃園HSR駅などの乗換駅で桃園空港MRTと高雄メトロの次の発車を表示し、空港MRTは列車ごとに直達か普通かも示します。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"桃園機場捷運全線每一班都標得出直達車或普通車，首末班不再只顯示線號": "Every Taoyuan Airport MRT train on the whole line now shows whether it is Express or Commuter; the first and last trains no longer show only the line code."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"桃園機場捷運全線每一班都標得出直達車或普通車，首末班不再只顯示線號": "桃園空港MRTは全線すべての列車に直達か普通かの種別を表示するようになりました。始発と最終の列車も路線記号だけの表示ではなくなりました。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正台北等密集市區近處建築缺少透視線條，優先保留畫面內的近景輪廓；9/23 再改進跟車：列車前進時沿途建築的透視線條約每秒更新一次，不必等靠站才一次補上": "Fixed missing see-through outlines on nearby buildings in dense areas such as Taipei, prioritizing nearby buildings in view. Since 9/23, while you follow a train, outlines along the route refresh about once a second instead of appearing only when the train stops."});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正台北等密集市區近處建築缺少透視線條，優先保留畫面內的近景輪廓；9/23 再改進跟車：列車前進時沿途建築的透視線條約每秒更新一次，不必等靠站才一次補上": "台北など建物が密集する地域で、近くの建物の透視線が欠ける問題を修正しました。画面内の近景の輪郭を優先して表示します。9/23からは列車の追跡中も沿線の建物の透視線が約1秒ごとに更新され、停車するまで表示されないことはなくなりました。"});
Object.assign(window.RAIL_I18N_MESSAGES.en, {"到站提醒新增每天、週一到五或自訂星期的重複設定，通勤固定搭的那班設一次就長期有效": "Arrival reminders can now repeat every day, on weekdays, or on days you pick, so a regular commute only needs setting up once."});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"到站提醒新增每天、週一到五或自訂星期的重複設定，通勤固定搭的那班設一次就長期有效": "到着リマインダーに毎日・平日・曜日指定の繰り返し設定を追加しました。いつも乗る通勤列車は一度設定すれば使い続けられます。"});
Object.assign(window.RAIL_I18N_MESSAGES.en, {"台鐵列車互穿再減少：補回 97 站的站區股道，雙線區間依行車方向分股行駛，台北–萬華地下段不再兩向共用同一條軌道，並改善單線會車判斷": "Fewer TRA trains now appear to pass through each other: station yard tracks are restored at 97 stations, double-track sections keep each direction on its own track (the Taipei–Wanhua underground section no longer shares one track both ways), and meets on single-track lines are judged more accurately."});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"台鐵列車互穿再減少：補回 97 站的站區股道，雙線區間依行車方向分股行駛，台北–萬華地下段不再兩向共用同一條軌道，並改善單線會車判斷": "台鉄の列車同士がすり抜けて見える表示をさらに減らしました。97 駅の構内線路を補い、複線区間は進行方向ごとに線路を分けて走るようにし（台北–萬華の地下区間で上下の列車が同じ線路を共用しなくなりました）、単線区間の行き違い判定も改善しました。"});
Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正阿里山林鐵機車的位置與方向，依路段呈現車尾推進、車頭牽引及之字形折返": "Corrected locomotive placement on the Alishan Forest Railway to show pushing, pulling and switchback reversals along each route."});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正阿里山林鐵機車的位置與方向，依路段呈現車尾推進、車頭牽引及之字形折返": "阿里山林業鉄道の機関車の位置と向きを修正し、区間に応じた後方からの推進、前方での牽引、スイッチバックを表示します。"});
Object.assign(window.RAIL_I18N_MESSAGES.en, {"修正台鐵近 30 天準點率與準點排行偶爾停在幾天前，資料漏抓時當天會自動補上": "Fixed TRA 30-day on-time rates and the Punctuality ranking occasionally stalling several days behind; missed data is now fetched again the same day."});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"修正台鐵近 30 天準點率與準點排行偶爾停在幾天前，資料漏抓時當天會自動補上": "台鐵の直近30日の定時率と定時運行ランキングが数日前のまま止まることがある問題を修正し、取得漏れは当日中に自動で補うようにしました。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"所有列車都可顯示完整編組；區間車、莒光與觀光列車等資料不足的班次顯示推估車廂數，並清楚標示推估": "All trains can now display full formations. Services without confirmed consist data, including local, Chu-Kuang and sightseeing trains, show clearly labelled estimated car counts."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"所有列車都可顯示完整編組；區間車、莒光與觀光列車等資料不足的班次顯示推估車廂數，並清楚標示推估": "すべての列車で全編成を表示できるようになりました。区間車・莒光号・観光列車など編成情報が不足する便は、推定両数であることを明記して表示します。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {"台鐵後車即將追上前車時，會預先回找有足夠煞車時間的車站安排待避，減少列車在站間追撞或互相穿越": "When a following TRA train is predicted to catch the train ahead, the map now looks back for a station with enough braking time and schedules a passing wait there, reducing collisions and pass-through overlaps between stations.", "台鐵後車即將追上前車時，會預先回找有足夠煞車時間的車站安排待避；例如 6563 次與 207 次原本會在和仁到和平間互穿，現在會提前在崇德停妥、等後車通過再開，並依車種煞車性能決定是否還要往前一站": "When a following TRA train is predicted to catch the train ahead, the map now looks back for a station with enough braking time and schedules a passing wait. For example, trains 6563 and 207 previously crossed between Heren and Heping; train 6563 now stops safely at Chongde and departs after 207 passes, with braking performance determining whether an earlier station is needed."});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {"台鐵後車即將追上前車時，會預先回找有足夠煞車時間的車站安排待避，減少列車在站間追撞或互相穿越": "後続の台鉄列車が先行列車に追いつくと予測したとき、十分な制動時間を確保できる手前の駅までさかのぼって待避を設定し、駅間での追突やすり抜け表示を減らします。", "台鐵後車即將追上前車時，會預先回找有足夠煞車時間的車站安排待避；例如 6563 次與 207 次原本會在和仁到和平間互穿，現在會提前在崇德停妥、等後車通過再開，並依車種煞車性能決定是否還要往前一站": "後続の台鉄列車が先行列車に追いつくと予測したとき、十分な制動時間を確保できる手前の駅までさかのぼって待避を設定します。たとえば、和仁－和平間ですり抜けていた6563次と207次は、6563次が崇徳で先に停車し、207次の通過後に発車します。車種ごとの制動性能に応じて、さらに手前の駅が必要かも判断します。"});

Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "選取縣市或搜尋車站後自動解除定位跟隨，避免地圖鏡頭隨即跳回所在地點": "Selecting a city or searching for a station now releases location follow mode, preventing the camera from jumping straight back to your current spot.",
  "選取縣市或搜尋車站後自動解除所在地鏡頭跟隨，避免地圖剛飛過去又隨即跳回使用者目前的定位點": "Selecting a city or searching for a station now releases location follow mode, preventing the camera from jumping straight back to your current spot after flying.",
  "跟車轉動視角維持鎖定不中斷，並修正開啟車頭朝上時列車在轉彎處跑出畫面外的問題": "Rotating the view while following a train keeps follow mode locked, and fixed an issue where heading-up mode caused trains to drift off-screen on curves.",
  "最愛車站星號整合至站名標籤避免遮蔽文字，傾斜跟車時自動隱藏定位藍圈維持純淨視角": "Favourite station stars are integrated into station labels to avoid covering text, and the blue location circle is hidden when following trains in tilted 3D view.",
  "＋ 搜尋車站": "+ Search stations",
  "＋ 搜尋並收藏車站": "+ Search & favourite stations",
  "搜尋車站名稱以加入最愛…": "Search station name to add to favourites…"
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "選取縣市或搜尋車站後自動解除定位跟隨，避免地圖鏡頭隨即跳回所在地點": "県市選択や駅検索を行うと現在地の自動追従を解除し、カメラがすぐに現在地へ戻ってしまうのを防ぎます。",
  "選取縣市或搜尋車站後自動解除所在地鏡頭跟隨，避免地圖剛飛過去又隨即跳回使用者目前的定位點": "県市選択や駅検索を行うと現在地のカメラ追従を解除し、移動した直後に現在地へ戻ってしまうのを防ぎます。",
  "跟車轉動視角維持鎖定不中斷，並修正開啟車頭朝上時列車在轉彎處跑出畫面外的問題": "追従中の視点回転でも追従ロックを維持し、進行方向上向きでカーブを走行する際に列車が画面外へ外れる問題を修正しました。",
  "最愛車站星號整合至站名標籤避免遮蔽文字，傾斜跟車時自動隱藏定位藍圈維持純淨視角": "お気に入り駅の星印を駅名ラベルに統合して文字の重なりを防ぎ、3D傾斜追従時は現在地の青い精度円を非表示にして視界をすっきり保ちます。",
  "＋ 搜尋車站": "+ 駅を検索",
  "＋ 搜尋並收藏車站": "+ 駅を検索してお気に入りに追加",
  "搜尋車站名稱以加入最愛…": "駅名を検索してお気に入りに追加…"
});

// 2026-09-18「附近車站」清單多了關法(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "「附近車站」清單多了兩個關法：點地圖空白處、或把卡片往下滑，不必先選一站才收得掉": "The Stations near you list can now be dismissed two more ways: tap an empty part of the map, or swipe the card down — you no longer have to pick a station to get rid of it."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "「附近車站」清單多了兩個關法：點地圖空白處、或把卡片往下滑，不必先選一站才收得掉": "「付近の駅」リストの閉じ方が増えました。地図の何もない場所をタップするか、カードを下にスワイプすれば閉じられます。駅を選ばないと消せない状態を解消しました。"
});

// 2026-09-18 班表碎片合併方向修正(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "淡水信義線平日清晨少掉的 6 班補回來了；機捷與淡海輕軌少數班次不再開到半路掉頭": "Tamsui-Xinyi Line: the 6 early-morning weekday trains that were missing are back, and a few Taoyuan Airport MRT and Danhai LRT trains no longer turn back halfway."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "淡水信義線平日清晨少掉的 6 班補回來了；機捷與淡海輕軌少數班次不再開到半路掉頭": "淡水信義線：平日早朝に欠けていた6本を復元しました。桃園空港MRTと淡海ライトレールの一部列車が途中で折り返す問題も解消しました。"
});

// 2026-09-18 環狀線平日末班車補齊(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "環狀線平日深夜少掉的末班車補回來了，中和站時刻也改對齊官方時刻表": "Circular Line: the late-night weekday last trains that were missing are back, and Zhonghe station times now match the official timetable."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "環狀線平日深夜少掉的末班車補回來了，中和站時刻也改對齊官方時刻表": "環状線：平日深夜に欠けていた終電を復元し、中和駅の時刻も公式時刻表に合わせました。"
});

// 2026-09-18 開著車站卡或列車卡也能進觀看設定(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "開著車站卡或列車卡時也能直接按「觀看」調整視角、地圖與列車設定": "You can now tap View to change camera, map and train settings while a station or train card is open."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "開著車站卡或列車卡時也能直接按「觀看」調整視角、地圖與列車設定": "駅カードや列車カードを開いたままでも「表示」から視点・地図・列車の設定を変更できるようになりました。"
});

// 2026-09-18 機捷山鼻 07:37 區間車開到台北(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "機捷平日早上山鼻 7:37 那班區間車不再開到林口就消失，照官方時刻開到台北": "Taoyuan Airport MRT: the 7:37 weekday-morning short-run train from Shanbi no longer disappears at Linkou and now runs to Taipei Main Station on its official timetable."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "機捷平日早上山鼻 7:37 那班區間車不再開到林口就消失，照官方時刻開到台北": "桃園空港MRT：平日朝7:37山鼻発の区間列車が林口で消えなくなり、公式時刻どおり台北駅まで走るようになりました。"
});

// 2026-09-18 Android 地景地圖立體列車不再消失(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "Android App 的地景地圖立體列車不再消失，照真實地形高度顯示": "Android app: 3D trains on the Landscape map no longer disappear and sit at their real terrain height again"
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "Android App 的地景地圖立體列車不再消失，照真實地形高度顯示": "Androidアプリ：風景地図で3D 列車が消えなくなり、実際の地形の高さで表示されるようになりました"
});

// 2026-09-18 班表配對同分改挑鏈尾最近的(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "機捷南下末班車（台北 23:08）不再被拆成兩台，照官方時刻一路開完全程；中和新蘆線白天與晚間、淡水信義線晚間少掉的班次補回來了": "Taoyuan Airport MRT: the 23:08 last southbound train from Taipei Main Station is no longer split into two and now runs its full route on the official timetable. Missing daytime and evening Zhonghe–Xinlu Line trains and evening Tamsui-Xinyi Line trains are back."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "機捷南下末班車（台北 23:08）不再被拆成兩台，照官方時刻一路開完全程；中和新蘆線白天與晚間、淡水信義線晚間少掉的班次補回來了": "桃園空港MRT：台北駅23:08発の南行き終電が2本に分かれなくなり、公式時刻どおり全区間を走ります。中和新蘆線の日中・夜間、淡水信義線の夜間に欠けていた列車も復元しました。"
});

// 2026-09-18 淡水信義線與機捷班表刷新(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "淡水信義線班表換成 8/31 改點後的官方時刻；機捷晚上的直達車不再開到長庚就消失，照官方時刻開到機場第二航廈": "Tamsui–Xinyi Line timetable now follows the official schedule effective Aug 31. Taoyuan Airport MRT evening Express trains no longer vanish at Chang Gung Memorial Hospital and run to Airport Terminal 2 on the official timetable."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "淡水信義線班表換成 8/31 改點後的官方時刻；機捷晚上的直達車不再開到長庚就消失，照官方時刻開到機場第二航廈": "淡水信義線の時刻表を8月31日改正後の公式ダイヤに更新しました。桃園空港MRTの夜の直達車が長庚医院駅で消えなくなり、公式時刻どおり空港第2ターミナル駅まで走ります。"
});

// 2026-09-18 開窗改取時段附近的官方站間秒(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "高雄環狀輕軌假日 29 班不再接錯車；機捷深夜往機場 23:23、23:38 兩班，中和新蘆線南勢角 22:26、淡水信義線週六廣慈 23:08 也照官方時刻開完全程": "Kaohsiung Circular Light Rail: 29 weekend trains are no longer joined to the wrong train. The late-night 23:23 and 23:38 Airport MRT trains to the airport, the 22:26 Zhonghe–Xinlu Line train from Nanshijiao, and the Saturday 23:08 Tamsui-Xinyi Line train from Guangci/Fengtian Temple also run their full routes on the official timetable."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "高雄環狀輕軌假日 29 班不再接錯車；機捷深夜往機場 23:23、23:38 兩班，中和新蘆線南勢角 22:26、淡水信義線週六廣慈 23:08 也照官方時刻開完全程": "高雄環状LRT：週末の29本が別の列車とつながらなくなりました。空港MRTの深夜23:23・23:38発の空港行き、中和新蘆線の南勢角22:26発、淡水信義線の土曜23:08広慈/奉天宮発も、公式時刻どおり全区間を走ります。"
});

// 2026-09-19 多語缺漏回報:App 倒數準確度五種說法(原本傳變數給 t(),靜態閘門看不到)、今日台鐵狀態、
// 今日亮點卡片提示、群組切換提示、頁尾「最後更新」改成帶日期參數、七個只給讀屏器念的 aria-label,
// 以及 App 強制更新畫面與 Android「看更新內容」的固定文案
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '官方即時資料': 'Official live data',
  '官方即時；缺列方向依時刻表推估': 'Official live data; directions without live data are estimated from the timetable',
  '北捷官方即時倒數': 'Official Taipei Metro live countdown',
  '即時訊號中斷，依固定行車時間推估': 'Live signal lost; estimated from standard running times',
  '依官方當日時刻表推估': 'Estimated from today’s official timetable',
  '週末鐵道活動': 'Weekend rail events',
  '在站上': 'At station',
  '已離站': 'Departed',
  '群組:{group}(點一下換)': 'Group: {group} (tap to switch)',
  '跟隨 {train} 次・{status}': 'Follow train {train} · {status}',
  '網站說明': 'About this site',
  '關閉，不再提醒': 'Close and don’t remind me again',
  '這是什麼問題': 'What kind of problem is this?',
  '用瀏覽器開啟的建議': 'Suggestion to open in a browser',
  '清除搜尋': 'Clear search',
  '橫放與特大字級的提示': 'Tip about landscape mode and extra-large text',
  '切換群組': 'Switch group',
  '公車接續旅程': 'Bus connecting journey',
  '需要更新': 'Update required',
  '這個版本（{version}）已停止支援，部分服務無法再使用。請更新到最新版，馬上就好。': 'This version ({version}) is no longer supported, and some services no longer work. Please update to the latest version \u2014 it only takes a moment.',
  'Google Play 有較新的軌島版本可下載。': 'A newer version of Rail Island is available to download on Google Play.'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '官方即時資料': '公式リアルタイムデータ',
  '官方即時；缺列方向依時刻表推估': '公式リアルタイム（データのない方向は時刻表から推定）',
  '北捷官方即時倒數': '台北メトロ公式のリアルタイムカウントダウン',
  '即時訊號中斷，依固定行車時間推估': 'リアルタイム信号が途絶えたため、標準の走行時間から推定',
  '依官方當日時刻表推估': '当日の公式時刻表から推定',
  '週末鐵道活動': '週末の鉄道イベント',
  '在站上': '停車中',
  '已離站': '発車済み',
  '群組:{group}(點一下換)': 'グループ：{group}（タップで切替）',
  '跟隨 {train} 次・{status}': '{train}列車を追跡・{status}',
  '網站說明': 'サイト案内',
  '關閉，不再提醒': '閉じる（今後は表示しない）',
  '這是什麼問題': 'どのような問題ですか',
  '用瀏覽器開啟的建議': 'ブラウザで開くことのおすすめ',
  '清除搜尋': '検索をクリア',
  '橫放與特大字級的提示': '横向き表示と特大文字のヒント',
  '切換群組': 'グループを切り替え',
  '公車接續旅程': 'バスの乗換旅程',
  '需要更新': '更新が必要です',
  '這個版本（{version}）已停止支援，部分服務無法再使用。請更新到最新版，馬上就好。': 'このバージョン（{version}）はサポートを終了したため、一部のサービスが使えなくなりました。最新版に更新してください。すぐに終わります。',
  'Google Play 有較新的軌島版本可下載。': 'Google Playで軌島の新しいバージョンをダウンロードできます。'
});

// 2026-09-19 硬編中文審計修復 A 級(官方訊號恢復/中斷 toast、衛星圖層說明、刪除帳號確認、
// 護照路線完乘「段」單位字、成就說明卡的達成狀態)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '官方訊號恢復　北捷即時資料中斷約 <b>{mins} 分鐘</b>後恢復，<b>{count} 台</b>列車已重新對齊官方位置——中斷期間畫面上的位置是推估的，所以這些車會往前跳或往後退。{removedClause}': 'Official signal restored — Taipei Metro live data was interrupted for about <b>{mins} minutes</b> and has now recovered. <b>{count} trains</b> have been repositioned to match official data. During the outage, their on-screen positions were estimated, so these trains may jump forward or back.{removedClause}',
  '另有 <b>{removed} 台</b>推估中的列車因為不在官方名單上而移除，這不代表它們停駛。': ' In addition, <b>{removed} estimated trains</b> were removed because they are not on the official list — this does not mean they stopped running.',
  '衛星影像免費看。想看更清楚的高解析版本，可以在「軌島通行證」裡開通（手機從「更多」進去）；跟車移動時一律用標準解析度，讓圖磚跟得上。': 'Satellite imagery is free to view. For a sharper high-resolution version, unlock it in the Rail Island Pass (on mobile, go through "More"). While following a moving train, standard resolution is always used so tiles can keep up.',
  '確定要永久刪除軌島帳號、雲端收藏與完乘紀錄？這個動作無法復原。': 'Are you sure you want to permanently delete your Rail Island account, cloud favorites, and full-journey records? This action cannot be undone.',
  '段': 'Seg',
  '已達成': 'Achieved',
  '未達成': 'Not yet'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '官方訊號恢復　北捷即時資料中斷約 <b>{mins} 分鐘</b>後恢復，<b>{count} 台</b>列車已重新對齊官方位置——中斷期間畫面上的位置是推估的，所以這些車會往前跳或往後退。{removedClause}': '公式信号が復旧しました　台北メトロのリアルタイムデータが約<b>{mins}分間</b>途絶えたのち復旧し、<b>{count}本</b>の列車を公式位置に再整合しました。途絶中の画面上の位置は推定だったため、これらの列車は前後にジャンプすることがあります。{removedClause}',
  '另有 <b>{removed} 台</b>推估中的列車因為不在官方名單上而移除，這不代表它們停駛。': 'また、公式リストに含まれていなかった推定中の列車<b>{removed}本</b>を削除しました。これは運休を意味するものではありません。',
  '衛星影像免費看。想看更清楚的高解析版本，可以在「軌島通行證」裡開通（手機從「更多」進去）；跟車移動時一律用標準解析度，讓圖磚跟得上。': '衛星画像は無料でご覧いただけます。より鮮明な高解像度版は「軌島パス」で解除できます（スマホでは「その他」から）。列車を追跡して移動中は、タイルが追いつくよう常に標準解像度を使用します。',
  '確定要永久刪除軌島帳號、雲端收藏與完乘紀錄？這個動作無法復原。': '軌島アカウント、クラウドのお気に入り、完乗記録を完全に削除します。よろしいですか？この操作は元に戻せません。',
  '段': '区間',
  '已達成': '達成',
  '未達成': '未達成'
});

// 2026-09-19 硬編中文審計修復:成就說明卡「怎麼做」(ACHIEVEMENTS[].how,20 筆全新增)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '挑一班再幾分鐘就發車的短程車,從發車一路跟到終點站抵達。': "Pick a short-run train departing in a few minutes, and follow it all the way from departure to its terminus.",
  '支線車程短,把跟車速度調快,一個下午就能連跟好幾班。': 'Branch-line rides are short — speed up playback and you can follow several trains in one afternoon.',
  '同一天同一班車只記一次,要換不同車次才會往上加。': 'The same train on the same day only counts once; ride different train numbers to make progress.',
  '跟一趟西部幹線長途自強號,一趟就走掉一大半。': 'Follow one long-distance Tze-Chiang Limited Express on the Western Line — a single journey covers most of it.',
  '南迴線與東部幹線的長途直達車單趟里程最高,最省趟數。': 'Long-distance through trains on the South-Link and Eastern Lines cover the most distance per trip, making them the most efficient choice.',
  '大約等於 3 趟臺北→枋寮等級的長途完乘。': 'Roughly equal to 3 long-distance journeys on the scale of Taipei to Fangliao.',
  '長期目標。每一趟完乘都在累積,不會歸零。': 'A long-term goal — every completed journey adds up and never resets.',
  '臺北→高雄／臺東等級的長途直達,而且必須整趟從發車跟到底。': 'A long-distance through train on the scale of Taipei to Kaohsiung/Taitung, followed continuously from departure all the way to the end.',
  '找西部幹線的長程區間車,站站都停的那種停靠數最多。': 'Look for long-distance local trains on the Western Line — the ones stopping at every station rack up the most stops.',
  '看的是那班車在始發站的發車時刻,不是你開始跟的時間。': "This checks the train's departure time at its origin station, not when you started following it.",
  '同樣看始發站時刻。深夜南下的長途車最好找。': 'Also based on the origin-station departure time. Late-night southbound long-distance trains are the easiest to find.',
  '門檻是模擬時間 6 小時;調快跟車速度可大幅縮短真實等待,但中途斷掉會從頭算。': 'The threshold is 6 hours of simulated time. Speeding up playback greatly shortens the real-world wait, but breaking off partway starts the count over.',
  '挑三班不同車次的短程支線車,加速跟完最快。': 'Pick three short-run branch-line trains with different train numbers — speeding up playback is the fastest way to finish.',
  '兩款傾斜式列車都跑東部幹線,同一天可以接著跟。': 'Both tilting trains run on the Eastern Line, so you can follow one right after the other on the same day.',
  '只算有固定車次的那幾班;無固定車次的觀光列車搭不到,不列入分母。': "Only trains with a fixed train number count. Sightseeing trains without a fixed number can't be ridden and aren't counted in the total.",
  '車種章看你完乘那班車的車型,跟路線無關——先補沒搭過的車型最快。': "Rolling-stock stamps are based on the train model you complete a journey on, not the route — filling in models you haven't ridden yet is fastest.",
  '平溪、集集、內灣、六家、深澳、沙崙。車程都很短,是最快補齊的一組。': "Pingxi, Jiji, Neiwan, Liujia, Shenao and Shalun — all short rides, making this the fastest set to complete.",
  '來源有兩個:每趟完乘記下起訖兩站,以及打卡過的站。': 'Two sources count: the origin and destination stations of every completed journey, plus stations you have checked in at.',
  '按「我上車了」實際搭一趟,沿途每過一站就自動蓋一枚,比靠完乘起訖站快得多。': 'Tap "I\'m on board" for an actual ride — every station you pass gets stamped automatically, much faster than relying on journey origin/destination stations alone.',
  '只有按「我上車了」才會累積,純跟車看動畫一次都不算。來回算同一段。': 'Only counts when you tap "I\'m on board" — just watching the animation never counts. A round trip counts as the same segment.',
  '同樣只認實際搭乘。每天來回約需兩年多,是全表最硬的一枚。': 'Also counts actual rides only. At one round trip a day this takes over two years — the toughest one on the list.'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '挑一班再幾分鐘就發車的短程車,從發車一路跟到終點站抵達。': 'あと数分で発車する短距離の列車を選び、発車から終点到着まで追跡しましょう。',
  '支線車程短,把跟車速度調快,一個下午就能連跟好幾班。': '支線は乗車時間が短いので、再生速度を上げれば午後だけで何本も連続して追跡できます。',
  '同一天同一班車只記一次,要換不同車次才會往上加。': '同じ日に同じ列車に乗っても1回しかカウントされません。異なる列車番号に乗ってこそ記録が増えます。',
  '跟一趟西部幹線長途自強號,一趟就走掉一大半。': '西部幹線の長距離自強号を1本追跡すれば、一気に大半を稼げます。',
  '南迴線與東部幹線的長途直達車單趟里程最高,最省趟數。': '南迴線・東部幹線の長距離直達列車は1回あたりの走行距離が最も長く、最も効率的です。',
  '大約等於 3 趟臺北→枋寮等級的長途完乘。': '台北→枋寮クラスの長距離完乗をおよそ3回分行うのに相当します。',
  '長期目標。每一趟完乘都在累積,不會歸零。': '長期目標です。完乗するたびに積み上がり、リセットされません。',
  '臺北→高雄／臺東等級的長途直達,而且必須整趟從發車跟到底。': '台北→高雄／台東クラスの長距離直達列車を、発車から最後まで通しで追跡する必要があります。',
  '找西部幹線的長程區間車,站站都停的那種停靠數最多。': '西部幹線の長距離区間車を探しましょう。各駅停車タイプが最も停車数を稼げます。',
  '看的是那班車在始發站的發車時刻,不是你開始跟的時間。': '判定するのはその列車の始発駅での発車時刻で、追跡を始めた時刻ではありません。',
  '同樣看始發站時刻。深夜南下的長途車最好找。': 'こちらも始発駅の発車時刻で判定します。深夜の南下長距離列車が見つけやすいです。',
  '門檻是模擬時間 6 小時;調快跟車速度可大幅縮短真實等待,但中途斷掉會從頭算。': 'しきい値はシミュレーション時間6時間です。再生速度を上げれば実際の待ち時間を大幅に短縮できますが、途中で中断すると最初からやり直しになります。',
  '挑三班不同車次的短程支線車,加速跟完最快。': '異なる列車番号の短距離支線列車を3本選び、再生速度を上げるのが最速です。',
  '兩款傾斜式列車都跑東部幹線,同一天可以接著跟。': '両方の振り子式列車とも東部幹線を走るため、同じ日に続けて追跡できます。',
  '只算有固定車次的那幾班;無固定車次的觀光列車搭不到,不列入分母。': '対象は固定列車番号を持つ列車のみです。固定番号のない観光列車は乗車できないため、分母に含まれません。',
  '車種章看你完乘那班車的車型,跟路線無關——先補沒搭過的車型最快。': '車種スタンプは完乗した列車の車両形式で決まり、路線とは無関係です。まだ乗っていない形式から埋めるのが最速です。',
  '平溪、集集、內灣、六家、深澳、沙崙。車程都很短,是最快補齊的一組。': '平渓、集集、内湾、六家、深澳、沙崙。いずれも乗車時間が短く、最も早く揃えられる組み合わせです。',
  '來源有兩個:每趟完乘記下起訖兩站,以及打卡過的站。': 'カウント元は2つです。完乗ごとの起点・終点駅と、チェックインした駅です。',
  '按「我上車了」實際搭一趟,沿途每過一站就自動蓋一枚,比靠完乘起訖站快得多。': '「乗車中」を押して実際に乗車すると、通過する駅ごとに自動でスタンプが押されます。完乗の起点・終点駅だけに頼るより、ずっと速く集まります。',
  '只有按「我上車了」才會累積,純跟車看動畫一次都不算。來回算同一段。': '「乗車中」を押した場合のみカウントされ、アニメーションを見ているだけでは一切カウントされません。往復は同一区間として扱います。',
  '同樣只認實際搭乘。每天來回約需兩年多,是全表最硬的一枚。': 'こちらも実際の乗車のみが対象です。毎日往復しても2年以上かかる、全表で最も厳しい実績です。'
});

// 2026-09-19 硬編中文審計修復:統一跟車卡「往上拉看完整資料」提示鈕與「這班車/這一站」分頁標籤
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '詳細': 'Details',
  '往上拉看完整資料': 'Pull up to see the full data',
  '這班車': 'This train',
  '這一站': 'This station'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '詳細': '詳細',
  '往上拉看完整資料': '上にスワイプすると全データを表示',
  '這班車': 'この列車',
  '這一站': 'この駅'
});

// 2026-09-19 硬編中文審計修復 B 級(懸賞板/GPS校正整組功能,BOUNTY_ENABLED 目前關閉但旗標會再打開)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '平日尖峰': 'Weekday peak',
  '平日離峰': 'Weekday off-peak',
  '假日': 'Holiday',
  '懸賞板暫時讀不到，等一下再試一次': "Can't load the bounty board right now — try again in a moment",
  '目前沒有待校正的項目——全部收滿了。': "No items need calibration right now — they're all claimed.",
  '這些項目還沒有實測資料。用 App 才能接下來錄——網頁可以先看看有哪些。': "These items don't have real measurement data yet. Use the app to claim and record — the website lets you browse what's available.",
  '{first}等 {n} 站　停站': '{first} and {n} stations　Dwell',
  '{first}　停站': '{first}　Dwell',
  '已有 {claimers} 人接了{unit}': '{claimers} people have already claimed {unit}',
  '這站': 'this station',
  '這段': 'this segment',
  '已有 {samples}/{coverN} 趟': '{samples}/{coverN} runs collected',
  '要用 App 才能接': 'Use the app to claim',
  '已接下・看說明': 'Claimed · View details',
  '接下停站': 'Claim dwell',
  '接下這段': 'Claim segment',
  'GPS 校正旅程需要用 App。網頁可以看懸賞板與自己的成果': 'GPS calibration journeys require the app. The website lets you view the bounty board and your own results.',
  '（示範）找不到這張卡': "(Demo) Couldn't find this card",
  '（示範）這台裝置存不下來，示範資料無法保留': "(Demo) This device can't save data — demo data can't be kept",
  '接不下來——{reason}': "Couldn't claim it — {reason}",
  '這段剛剛被收滿了': 'this segment was just fully claimed',
  '等一下再試一次': 'try again in a moment',
  '接不下來——網路不通，等一下再試一次': "Couldn't claim it — no network connection, try again in a moment",
  'GPS 校正旅程需要用 App': 'GPS calibration journeys require the app',
  '已經在錄了': 'Already recording',
  '正在保存…': 'Saving…',
  '保存中': 'Saving',
  '上傳暫時失敗；里程已保存在這台裝置，之後會自動重傳。': 'Upload failed for now; the mileage is saved on this device and will be retried automatically later.',
  '已保存在裝置': 'Saved on device',
  '已保存': 'Saved',
  '停止錄製': 'Stop recording',
  '停止': 'Stop',
  '公里': 'km',
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '平日尖峰': '平日ピーク',
  '平日離峰': '平日オフピーク',
  '假日': '休日',
  '懸賞板暫時讀不到，等一下再試一次': '懸賞板を読み込めませんでした。しばらくして再試行してください',
  '目前沒有待校正的項目——全部收滿了。': '現在校正が必要な項目はありません。すべて埋まっています。',
  '這些項目還沒有實測資料。用 App 才能接下來錄——網頁可以先看看有哪些。': 'これらの項目にはまだ実測データがありません。録画して受け取るにはアプリが必要です。ウェブサイトでは内容を確認できます。',
  '{first}等 {n} 站　停站': '{first}など{n}駅　停車',
  '{first}　停站': '{first}　停車',
  '已有 {claimers} 人接了{unit}': 'すでに{claimers}人が{unit}を受け取っています',
  '這站': 'この駅',
  '這段': 'この区間',
  '已有 {samples}/{coverN} 趟': '{samples}/{coverN}本収集済み',
  '要用 App 才能接': '受け取るにはアプリが必要です',
  '已接下・看說明': '受領済み・詳細を見る',
  '接下停站': '停車を受け取る',
  '接下這段': '区間を受け取る',
  'GPS 校正旅程需要用 App。網頁可以看懸賞板與自己的成果': 'GPS校正旅程にはアプリが必要です。ウェブサイトでは懸賞板とご自身の成果を確認できます。',
  '（示範）找不到這張卡': '（デモ）このカードが見つかりません',
  '（示範）這台裝置存不下來，示範資料無法保留': '（デモ）この端末には保存できません。デモデータは保持されません',
  '接不下來——{reason}': '受け取れませんでした——{reason}',
  '這段剛剛被收滿了': 'この区間はちょうど埋まりました',
  '等一下再試一次': 'しばらくして再試行してください',
  '接不下來——網路不通，等一下再試一次': '受け取れませんでした——ネットワークに接続できません。しばらくして再試行してください',
  'GPS 校正旅程需要用 App': 'GPS校正旅程にはアプリが必要です',
  '已經在錄了': 'すでに録画中です',
  '正在保存…': '保存中…',
  '保存中': '保存中',
  '上傳暫時失敗；里程已保存在這台裝置，之後會自動重傳。': 'アップロードに失敗しました。走行距離はこの端末に保存されており、後で自動的に再送信されます。',
  '已保存在裝置': '端末に保存済み',
  '已保存': '保存済み',
  '停止錄製': '録画を停止',
  '停止': '停止',
  '公里': 'km',
});

// 2026-09-19 硬編中文審計修復 B 級(續):錄製模式常駐提示、訊號品質標籤、出發前說明卡(showBountyBrief)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '已接回重新整理前保存在裝置上的 {n} 個里程點。': 'Picked back up {n} mileage points saved on this device from before the refresh.',
  '里程批次格式不安全，已留在裝置端，沒有送出。': "This mileage batch's format isn't safe to send, so it stayed on this device and wasn't submitted.",
  '上傳暫時失敗；里程已保存在這台裝置，稍後會自動重傳。': "Upload didn't go through; the mileage is saved on this device and will be resent automatically in a bit.",
  '示範模式正用假路徑演示投影與進度；不會上傳你的定位。': 'Demo mode is using a fake route to demonstrate projection and progress; your location will not be uploaded.',
  '品質規則暫時讀不到；里程仍會保存在裝置端。': "Couldn't load the quality rules right now; the mileage will still be saved on this device.",
  '訊號良好': 'Good signal',
  '訊號弱': 'Weak signal',
  '等待定位': 'Waiting for a fix',
  '精確位置未開': 'Precise location is off',
  '訊號：{status}': 'Signal: {status}',
  '知道了': 'Got it',
  '這條線有 {n} 段在地下，那幾段收不到是正常的。': "This line has {n} underground segments — it's normal to lose signal on those.",
  '，約 {mins} 分鐘': ', about {mins} minutes',
  '，大概多久算不出來': ", the approximate duration can't be calculated",
  '錄 {title}（{line}・{slot}・{unit}）': 'Record {title} ({line} · {slot} · {unit})',
  '錄 {title}（{line}，{unit}{dur}）': 'Record {title} ({line}, {unit}{dur})',
  '搭上那班車之後開始錄，到站就結束。': 'Start recording once you board that train, and stop when it arrives.',
  '這趟要做什麼': 'What this trip involves',
  '三件事先做好': 'Three things to set up first',
  '打開<b>精確位置</b>': 'Turn on <b>Precise Location</b>',
  '設定 → 隱私權與安全性 → 定位服務 → 軌島 → 打開「精確位置」': 'Settings → Privacy & Security → Location Services → Rail Island → turn on "Precise Location"',
  '關掉<b>低耗電模式</b>（它會降低定位頻率）': 'Turn off <b>Low Power Mode</b> (it reduces location update frequency)',
  '手機<b>靠窗</b>，別放在包包裡或車廂中央': 'Keep your phone <b>near a window</b> — not in a bag or in the middle of the carriage',
  '先講清楚': 'Before you start',
  '錄到一半中斷沒關係，<b>錄到的部分照樣算</b>。': "It's fine if recording gets interrupted partway — <b>whatever you recorded still counts</b>.",
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '已接回重新整理前保存在裝置上的 {n} 個里程點。': '更新前に端末に保存されていた走行距離ポイント{n}件を復元しました。',
  '里程批次格式不安全，已留在裝置端，沒有送出。': '走行距離データの形式が安全でないため、端末側に留め、送信しませんでした。',
  '上傳暫時失敗；里程已保存在這台裝置，稍後會自動重傳。': 'アップロードがうまくいきませんでした。走行距離はこの端末に保存されており、まもなく自動的に再送信されます。',
  '示範模式正用假路徑演示投影與進度；不會上傳你的定位。': 'デモモードでは仮の経路を使って投影と進捗を実演しています。位置情報はアップロードされません。',
  '品質規則暫時讀不到；里程仍會保存在裝置端。': '品質ルールを読み込めませんでした。走行距離は引き続き端末側に保存されます。',
  '訊號良好': '良好な信号',
  '訊號弱': '弱い信号',
  '等待定位': '測位待ち',
  '精確位置未開': '正確な位置情報がオフです',
  '訊號：{status}': '信号：{status}',
  '知道了': 'わかりました',
  '這條線有 {n} 段在地下，那幾段收不到是正常的。': 'この路線には地下区間が{n}区間あり、その区間で電波が届かないのは正常です。',
  '，約 {mins} 分鐘': '、約{mins}分',
  '，大概多久算不出來': '、おおよその所要時間は算出できません',
  '錄 {title}（{line}・{slot}・{unit}）': '{title}を録画（{line}・{slot}・{unit}）',
  '錄 {title}（{line}，{unit}{dur}）': '{title}を録画（{line}、{unit}{dur}）',
  '搭上那班車之後開始錄，到站就結束。': 'その列車に乗車したら録画を開始し、到着したら終了してください。',
  '這趟要做什麼': '今回の乗車ですること',
  '三件事先做好': '事前に済ませておく3つのこと',
  '打開<b>精確位置</b>': '<b>正確な位置情報</b>をオンにする',
  '設定 → 隱私權與安全性 → 定位服務 → 軌島 → 打開「精確位置」': '設定 → プライバシーとセキュリティ → 位置情報サービス → 軌島 → 「正確な位置情報」をオンにする',
  '關掉<b>低耗電模式</b>（它會降低定位頻率）': '<b>低電力モード</b>をオフにする（位置情報の更新頻度が下がります）',
  '手機<b>靠窗</b>，別放在包包裡或車廂中央': 'スマートフォンは<b>窓際</b>に置き、カバンの中や車両中央には置かないでください',
  '先講清楚': '先にお伝えしておきます',
  '錄到一半中斷沒關係，<b>錄到的部分照樣算</b>。': '録画が途中で中断しても問題ありません。<b>録画できた部分はそのまま有効です</b>。',
});

// 2026-09-19 硬編中文審計修復:收集地圖示範/錄製中擋門、跟車鎖定畫面通行證入口(renderLaCta 原本重複定義兩次,已刪除多餘那份)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '錄製中無法開啟收集地圖': "Can't open the collection map while recording",
  '你已經有收集資料了——示範模式不覆蓋。要看示範請先用 ?demo=off 清除': "You already have collection data — demo mode won't overwrite it. To view the demo, first clear it with ?demo=off",
  '資料還沒載完，等一下再試一次': "Data hasn't finished loading yet — try again in a moment",
  '已載入示範收集資料（僅供確認設計）——清除請在網址加 ?demo=off': 'Demo collection data loaded (for design review only) — to clear it, add ?demo=off to the URL',
  '示範收集資料已清除': 'Demo collection data cleared',
  '示範資料等太久沒載完——重新整理再試一次': 'Demo data took too long to load — refresh and try again',
  '鎖定畫面顯示這班車的倒數': "Show this train's countdown on the Lock Screen",
  '通行證 ›': 'Pass ›'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '錄製中無法開啟收集地圖': '録画中は収集マップを開けません',
  '你已經有收集資料了——示範模式不覆蓋。要看示範請先用 ?demo=off 清除': 'すでに収集データがあります。デモモードは上書きしません。デモを見るには先に ?demo=off で消去してください',
  '資料還沒載完，等一下再試一次': 'データの読み込みが完了していません。しばらくして再試行してください',
  '已載入示範收集資料（僅供確認設計）——清除請在網址加 ?demo=off': 'デモ収集データを読み込みました（デザイン確認専用）。消去するにはURLに ?demo=off を追加してください',
  '示範收集資料已清除': 'デモ収集データを消去しました',
  '示範資料等太久沒載完——重新整理再試一次': 'デモデータの読み込みに時間がかかりすぎました。更新して再試行してください',
  '鎖定畫面顯示這班車的倒數': 'ロック画面にこの列車のカウントダウンを表示',
  '通行證 ›': 'パス ›'
});

// 2026-09-19 硬編中文審計修復 B 級(續):Samsung Now Bar 即時通知、台鐵等站卡誤點標籤、
// 追蹤一班車背景限制、頁尾回報問題 C 級:診斷匯出分享標題
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '要把等車倒數顯示在鎖定畫面的即時資訊（Samsung Now Bar），請允許軌島的「即時通知」。現在前往設定？': 'To show the wait countdown in Lock Screen live info (Samsung Now Bar), please allow Rail Island\'s "Live Updates". Go to settings now?',
  '這支手機沒有提供即時通知設定頁': "This phone doesn't provide a live update settings page",
  '無法開啟即時通知設定，請從系統設定的軌島通知中開啟': "Couldn't open live update settings — open it from Rail Island's notification settings in the system Settings app",
  '誤點未知': 'Delay unknown',
  '早到 {n} 分': '{n} min early',
  '已把時間帶回「現在」才能追蹤班次': 'The timeline was returned to Now so this train can be tracked.',
  '這一站接下來沒有可追蹤的班次': 'There are no upcoming trains to track from this station',
  '請回到軌島再按一次「追蹤一班車」': 'Please return to Rail Island and tap "Track a train" again',
  '追蹤一班車': 'Track a train',
  '請先寫一句說明': 'Please write a short description first',
  '瀏覽器擋下了新視窗，請允許彈出視窗後再按一次': 'Your browser blocked the new window — allow pop-ups and try again',
  '軌島捷運診斷': 'Rail Island Metro Diagnostics'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '要把等車倒數顯示在鎖定畫面的即時資訊（Samsung Now Bar），請允許軌島的「即時通知」。現在前往設定？': '待ち時間のカウントダウンをロック画面のライブ情報（Samsung Now Bar）に表示するには、軌島の「ライブアップデート」を許可してください。今すぐ設定を開きますか？',
  '這支手機沒有提供即時通知設定頁': 'この端末にはライブアップデートの設定画面がありません',
  '無法開啟即時通知設定，請從系統設定的軌島通知中開啟': 'ライブアップデート設定を開けませんでした。システム設定の軌島通知から開いてください',
  '誤點未知': '遅延不明',
  '早到 {n} 分': '{n}分早い',
  '已把時間帶回「現在」才能追蹤班次': 'この列車を追跡するため時刻を「現在」に戻しました。',
  '這一站接下來沒有可追蹤的班次': 'この駅から追跡できる今後の列車はありません',
  '請回到軌島再按一次「追蹤一班車」': '軌島に戻ってから、もう一度「列車を追跡」を押してください',
  '追蹤一班車': '列車を追跡',
  '請先寫一句說明': '先に一言説明を書いてください',
  '瀏覽器擋下了新視窗，請允許彈出視窗後再按一次': 'ブラウザが新しいウィンドウをブロックしました。ポップアップを許可してからもう一度お試しください',
  '軌島捷運診斷': '軌島メトロ診断'
});

// 2026-09-19 硬編中文審計修復 任務項目4:CURATED_NOTICES/selfAnomalyEntries/metroSelfEntry/
// trtcOutageEntries/trtcRecoveryEntries 的執行期拼接式 title/desc,原本 render 端雖呼叫 t() 但拼接處
// 自己沒呼叫,字典永遠查不到。同批補了 TRTC_FEED_GROUPS 的 label(臺北捷運/環狀線)。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '官方到站看板倒數與時刻表大幅不符': 'Official arrival board countdowns differ significantly from the timetable',
  '官方看板各站到站時間彼此矛盾': 'Official boards show conflicting arrival times across stations',
  '部分車站顯示交管不停靠': 'Some stations show trains passing through under traffic control',
  '看板與時刻表不符': "Board doesn't match the timetable",
  '{name}疑似營運異常': '{name}: possible service disruption',
  '本站偵測到官方到站看板與時刻表明顯不符（{kindDesc}），該線列車位置僅供參考。此為本站自動推定，非官方公告。': 'This site detected a clear mismatch between the official arrival board and the timetable ({kindDesc}); train positions on this line are for reference only. This is an automatic estimate by this site, not an official announcement.',
  '台鐵大面積誤點中：{d10} 班誤點滿 10 分（最高 {maxDelay} 分）': 'Widespread TRA delays: {d10} trains delayed 10+ minutes (up to {maxDelay} min)',
  '誤點的部分動畫有跟上：列車位置已依台鐵官方即時誤點資料逐車回撥，晚幾分就畫在晚幾分的位置。但若有停駛或取消的班次，畫面不會自動移除、該班車仍會照時刻表顯示行駛，請以官方公告為準。此為本站自動觀測，非官方公告。': "The animation accounts for delays: train positions are shifted back per-train using TRA's official real-time delay data, so a train that's N minutes late is drawn N minutes behind. However, if a train is suspended or cancelled, it won't be automatically removed from the map and will still run at its timetable position — please check official announcements. This is an automatic observation by this site, not an official announcement.",
  '{labels}即時訊號中斷': '{labels} live signal interrupted',
  '捷運即時資料中斷': 'Metro live data interrupted',
  '{head} {mins} 分鐘：列車位置與車站倒數都可能不準': '{head} for {mins} minutes: train positions and station countdowns may be inaccurate',
  '統一捷運即時模型已經 {mins} 分鐘沒有取得可安全發布的新資料。{attrib}這段期間畫面會退回備援推估，位置與車站倒數都可能與實際不符，但這不代表列車停駛。資料恢復後會重新對齊官方位置。此為本站自動偵測，非官方公告。': 'The unified metro live model has gone {mins} minutes without safely publishable new data. {attrib}During this time the display falls back to estimated positions, and positions and station countdowns may not match reality — but this does not mean trains have stopped running. Positions will realign with official data once it resumes. This is an automatic detection by this site, not an official announcement.',
  '官方上游已自報訊號中斷。': 'The official upstream source has reported the signal interruption.',
  '這不一定是官方那邊的問題——也可能是本站服務發不出來，或你目前的網路連線中斷。': "This isn't necessarily an issue on the official side — it could also be that this site's service can't publish data, or that your network connection is down.",
  '官方到站看板已經 {mins} 分鐘沒有送出新資料。': 'The official arrival board has gone {mins} minutes without sending new data.',
  '已經 {mins} 分鐘沒有取得新的到站資料——這不一定是官方那邊的問題，也可能是本站服務或你目前的網路連線。': "No new arrival data for {mins} minutes — this isn't necessarily an issue on the official side; it could also be this site's service or your current network connection.",
  '{lead}這段期間畫面上的列車是依各站之間的固定行車時間往前推估的，車站倒數也可能找不到車或停住不動——都可能與實際不符，但這不代表列車停駛。官方資料恢復後畫面會重新對齊官方位置，部分列車會因此往前跳或往後退。此為本站自動偵測，非官方公告。': '{lead}During this time, trains on screen are estimated forward using the fixed running time between stations, and station countdowns may also fail to find a train or appear frozen — these may not match reality, but this does not mean trains have stopped running. Once official data resumes, the display will realign with official positions, and some trains may jump forward or backward as a result. This is an automatic detection by this site, not an official announcement.',
  '{labels}即時訊號已恢復：畫面剛依官方名單重新對齊': '{labels} live signal restored: the display just realigned with the official list',
  '中斷約 {mins} 分鐘期間，': 'During the roughly {mins}-minute interruption, ',
  '訊號中斷期間，': 'During the signal interruption, ',
  '，並移除了 {removed} 台官方名單上已經沒有的推估列車。這不代表那些車停駛或發生事故——它們只是在中斷期間被推估出來、官方資料回來後對不上任何一班車。': ", and removed {removed} estimated trains that are no longer on the official list. This doesn't mean those trains stopped running or were involved in an incident — they were simply estimated during the interruption and didn't match any train once official data returned.",
  '。': '.',
  '{dur}畫面上的列車是依各站之間的固定行車時間往前推估的。官方資料一回來，軌島就改以官方名單為準重新對齊，因此列車位置會出現一次跳動{removedClause}目前畫面已回到官方即時資料。': '{dur}Trains on screen are estimated forward using the fixed running time between stations. As soon as official data returns, Rail Island realigns to the official list, so train positions will jump once{removedClause} The display is now back to official live data.',
  '臺北捷運': 'Taipei Metro',
  '環狀線': 'Circular Line'
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '官方到站看板倒數與時刻表大幅不符': '公式到着案内のカウントダウンが時刻表と大きく異なっています',
  '官方看板各站到站時間彼此矛盾': '公式案内の各駅到着時刻が互いに矛盾しています',
  '部分車站顯示交管不停靠': '一部の駅で運行管制による通過が表示されています',
  '看板與時刻表不符': '案内が時刻表と一致しません',
  '{name}疑似營運異常': '{name}：運行異常の疑い',
  '本站偵測到官方到站看板與時刻表明顯不符（{kindDesc}），該線列車位置僅供參考。此為本站自動推定，非官方公告。': '本サイトは公式到着案内と時刻表の明らかな不一致を検知しました（{kindDesc}）。この路線の列車位置は参考情報です。これは本サイトによる自動推定であり、公式発表ではありません。',
  '台鐵大面積誤點中：{d10} 班誤點滿 10 分（最高 {maxDelay} 分）': '台湾鉄路で広範囲の遅延発生中：{d10}本が10分以上遅延（最大{maxDelay}分）',
  '誤點的部分動畫有跟上：列車位置已依台鐵官方即時誤點資料逐車回撥，晚幾分就畫在晚幾分的位置。但若有停駛或取消的班次，畫面不會自動移除、該班車仍會照時刻表顯示行駛，請以官方公告為準。此為本站自動觀測，非官方公告。': '遅延にはアニメーションが追随します：列車位置は台湾鉄路の公式リアルタイム遅延データにより列車ごとに補正され、N分遅れならN分遅れた位置に表示されます。ただし運休・取消の列車があっても自動では消えず、時刻表どおりの位置で表示され続けるため、公式発表をご確認ください。これは本サイトによる自動観測であり、公式発表ではありません。',
  '{labels}即時訊號中斷': '{labels}のリアルタイム信号が途絶',
  '捷運即時資料中斷': 'メトロのリアルタイムデータが途絶',
  '{head} {mins} 分鐘：列車位置與車站倒數都可能不準': '{head}{mins}分：列車位置と駅の到着カウントダウンが不正確な場合があります',
  '統一捷運即時模型已經 {mins} 分鐘沒有取得可安全發布的新資料。{attrib}這段期間畫面會退回備援推估，位置與車站倒數都可能與實際不符，但這不代表列車停駛。資料恢復後會重新對齊官方位置。此為本站自動偵測，非官方公告。': '統合メトロのリアルタイムモデルが{mins}分間、安全に配信できる新しいデータを取得できていません。{attrib}この間、画面は推定位置にフォールバックしており、位置や駅のカウントダウンが実際と異なる場合がありますが、列車が運休していることを意味しません。データが復旧すれば公式位置に再整合します。これは本サイトによる自動検知であり、公式発表ではありません。',
  '官方上游已自報訊號中斷。': '公式の上流ソースが信号の途絶を報告しています。',
  '這不一定是官方那邊的問題——也可能是本站服務發不出來，或你目前的網路連線中斷。': 'これは必ずしも公式側の問題とは限りません。本サイトのサービスが配信できていない、またはお使いのネットワーク接続が切れている可能性もあります。',
  '官方到站看板已經 {mins} 分鐘沒有送出新資料。': '公式到着案内が{mins}分間、新しいデータを送っていません。',
  '已經 {mins} 分鐘沒有取得新的到站資料——這不一定是官方那邊的問題，也可能是本站服務或你目前的網路連線。': '{mins}分間、新しい到着データを取得できていません。必ずしも公式側の問題とは限らず、本サイトのサービスやお使いのネットワーク接続が原因の可能性もあります。',
  '{lead}這段期間畫面上的列車是依各站之間的固定行車時間往前推估的，車站倒數也可能找不到車或停住不動——都可能與實際不符，但這不代表列車停駛。官方資料恢復後畫面會重新對齊官方位置，部分列車會因此往前跳或往後退。此為本站自動偵測，非官方公告。': '{lead}この間、画面上の列車は駅間の固定走行時間をもとに推定表示されており、駅のカウントダウンも列車が見つからなかったり停止して見えたりすることがあります。実際と異なる場合がありますが、列車が運休していることを意味しません。公式データが復旧すると画面は公式位置に再整合し、一部の列車は前後にジャンプすることがあります。これは本サイトによる自動検知であり、公式発表ではありません。',
  '{labels}即時訊號已恢復：畫面剛依官方名單重新對齊': '{labels}のリアルタイム信号が復旧：画面は公式リストに再整合しました',
  '中斷約 {mins} 分鐘期間，': '約{mins}分間の途絶中、',
  '訊號中斷期間，': '信号途絶中、',
  '，並移除了 {removed} 台官方名單上已經沒有的推估列車。這不代表那些車停駛或發生事故——它們只是在中斷期間被推估出來、官方資料回來後對不上任何一班車。': '、公式リストに存在しなくなった推定列車{removed}本を削除しました。これはそれらの列車が運休したり事故に遭ったりしたことを意味するものではなく、途絶中に推定表示されていただけで、公式データの復旧後にどの列車とも一致しなかったものです。',
  '。': '。',
  '{dur}畫面上的列車是依各站之間的固定行車時間往前推估的。官方資料一回來，軌島就改以官方名單為準重新對齊，因此列車位置會出現一次跳動{removedClause}目前畫面已回到官方即時資料。': '{dur}画面上の列車は駅間の固定走行時間をもとに推定表示されています。公式データが復旧すると、軌島はただちに公式リストに基づいて再整合するため、列車位置が一度ジャンプします{removedClause}現在、画面は公式のリアルタイムデータに戻っています。',
  '臺北捷運': '台北メトロ',
  '環狀線': '環状線'
});

// 探索面板「週末鐵道活動」列的期間名（/api/weekend 的 span.label 是核心層產出的中文分類：
// 本週末／假日／這個連假／<節日>／<節日>連假）。譯名與 weekend.html 的 SPAN 同一份，兩處要一起改。
// 「假日」沿用上面懸賞板時段那一條（Holiday／休日），不重複定義。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '本週末': 'This weekend',
  '這個連假': 'This long weekend',
  '{holiday}連假': '{holiday} long weekend',
  '春節': 'Lunar New Year',
  '和平紀念日': 'Peace Memorial Day',
  '兒童節與清明': 'Children’s Day & Tomb Sweeping Day',
  '中秋': 'Mid-Autumn Festival',
  '國慶': 'National Day',
  '光復節': 'Retrocession Day',
  '行憲紀念日': 'Constitution Day'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '本週末': '今週末',
  '這個連假': 'この連休',
  '{holiday}連假': '{holiday}の連休',
  '春節': '春節',
  '和平紀念日': '和平記念日',
  '兒童節與清明': '児童節・清明節',
  '中秋': '中秋節',
  '國慶': '国慶日',
  '光復節': '光復節',
  '行憲紀念日': '行憲記念日'
});

// 2026-09-19 Android 雙看板小工具改版(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "Android 雙看板小工具字放大、依卡片高度多列幾班；設定頁通行證文字修正": "Android combined rail + metro widget: larger text, with as many departures as the card height allows. The settings screen now shows the correct Rail Island Pass status."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "Android 雙看板小工具字放大、依卡片高度多列幾班；設定頁通行證文字修正": "Androidの鉄道＋メトロ案内ウィジェット：文字を大きくし、カードの高さに合わせて表示本数を増やしました。設定画面の軌島パスの表示も修正しました。"
});

// 2026-09-19 鉸接輕軌列車共用軌面基準(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "高雄輕軌的五節車身重新對齊，近看不再一節高、一節低": "Kaohsiung Light Rail’s five articulated sections are aligned again, so the body no longer alternates between high and low up close."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "高雄輕軌的五節車身重新對齊，近看不再一節高、一節低": "高雄ライトレールの5つの連接車体を揃え、近くで見たときに車体が交互に上下しなくなりました。"
});

// 2026-09-19 支線 DR1000 加減速接進運動模型(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "平溪、深澳、集集、內灣線的列車改照 DR1000 柴油客車加減速，列車卡也改顯示 DR1000 介紹": "Pingxi, Shen’ao, Jiji and Neiwan lines: trains now accelerate and brake like the DR1000 diesel railcars actually used there, and the train card now describes the DR1000 instead of an electric train."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "平溪、深澳、集集、內灣線的列車改照 DR1000 柴油客車加減速，列車卡也改顯示 DR1000 介紹": "平渓線・深澳線・集集線・内湾線：列車の加減速を実際に走るDR1000型気動車の性能に合わせ、列車カードの紹介も電車ではなくDR1000型気動車に改めました。"
});

// 2026-09-19 新馬急彎前的車速不超過車種極速(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "台鐵列車在地圖上不再跑得比車種極速還快，新馬急彎與立體地圖都修正了，站牌時刻不變": "TRA trains on the map no longer run faster than their top speed, including near the sharp curve at Xinma and on the 3D map; station times are unchanged."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "台鐵列車在地圖上不再跑得比車種極速還快，新馬急彎與立體地圖都修正了，站牌時刻不變": "地図上の台鉄列車が車種の最高速度を超えて走らなくなりました。新馬の急カーブ手前と立体地図の両方を修正し、駅の時刻は変わりません。"
});

// 2026-09-19 暗色卡頭關閉鈕與「存」看得見、半透明面板藍字加深(第一層更新紀錄那兩條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "暗色模式下，附近車站、平交道、糖鐵與儲存地點卡的關閉鈕與「存」看得見了": "In dark mode, the close and Save buttons on the nearby-stations, level-crossing, sugar-railway and saved-place cards are now visible.",
  "暗色主題下「面板半透明」開關恢復作用；半透明時看板倒數、預計到站與「在 Google 地圖開啟」等藍字加深，疊在衛星影像上也看得清楚": "The Translucent panels switch works again in dark mode. With it on, blue text such as board countdowns, arrival times and “Open in Google Maps” is darker and stays readable over satellite imagery."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "暗色模式下，附近車站、平交道、糖鐵與儲存地點卡的關閉鈕與「存」看得見了": "ダークモードで、近くの駅・踏切・糖業鉄道・保存した地点のカードにある閉じるボタンと「保存」が見えるようになりました。",
  "暗色主題下「面板半透明」開關恢復作用；半透明時看板倒數、預計到站與「在 Google 地圖開啟」等藍字加深，疊在衛星影像上也看得清楚": "ダークモードでも「パネルを半透明にする」が効くようになりました。半透明時は案内板のカウントダウン・到着予定・「Google マップで開く」などの青い文字を濃くし、衛星画像の上でも読みやすくしました。"
});

// 2026-09-19 英日文補翻(第一層更新紀錄那條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "英日文介面補上漏翻的按鈕、路線名、公告與提示，切換語言不再殘留前一種語言；車站看板太長的字改成兩行，不再被切掉；iOS 定位權限說明改用中文": "English and Japanese: buttons, line names, notices and messages still shown in Chinese are now translated, switching languages no longer leaves the previous language behind, and long station board text wraps to two lines instead of being cut off; iOS location permission text now also appears in Chinese"
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "英日文介面補上漏翻的按鈕、路線名、公告與提示，切換語言不再殘留前一種語言；車站看板太長的字改成兩行，不再被切掉；iOS 定位權限說明改用中文": "英語・日本語表示：中国語のまま残っていたボタン、路線名、お知らせ、メッセージを翻訳しました。言語を切り替えても前の言語が残らなくなり、駅の案内板で長い文字は切れずに2行で表示されます。iOSの位置情報の許可説明を中国語でも表示"
});

// 2026-09-19 官方營運公告的固定狀態字(TDX 捷運公告 title/desc,t() 查字面):台中捷運深夜回「非營運時段」
// (status 0)會進公告橫幅,英文首屏原本露出中文(verify_i18n 深夜跑到才看得見)。「正常營運」一併補。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "非營運時段": "Outside service hours",
  "正常營運": "Normal service",
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "非營運時段": "運行時間外",
  "正常營運": "平常運転",
});

// 2026-09-19 Android 更新說明的標題：繁中維持舊字面(「軌島 {version} 有什麼新的」代入「Google Play 新版」)，
// 外語不再代入中文版號字串。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "軌島 Google Play 新版 有什麼新的": "What’s new in Rail Island on Google Play",
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "軌島 Google Play 新版 有什麼新的": "軌島 Google Play版の新機能",
});

// 2026-09-19 更新提示讓位、台鐵待避與交會的安全間隔(第一層更新紀錄那兩條的 en/ja;第二層正本一律走 RAIL_I18N_CHANGELOG)；
// 使用說明「面板半透明」兩個步驟原本沒有英日文(暗色主題關掉是玻璃面板，第二步不再寫「實色紙面」)
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "從台鐵發車看板或鐵路＋捷運雙看板點進軌島時，會回到正確的鐵路地圖與車站；臺北車站不會再被同名的捷運站截走": "Opening Rail Island from a TRA board or the combined rail + metro board now goes to the correct railway map and station; Taipei Main is no longer mistaken for the metro station of the same name.",
  "App 有新版時，頂端的更新提示不再蓋住「觀看」按鈕": "When a new app version is available, the update notice at the top no longer covers the View button.",
  "台鐵後車待避與對向交會都保留安全間隔，同一條軌道上互相穿過的情況再減少": "TRA trains now keep a safety margin when waiting for a following train to pass or for an oncoming train, so trains pass through each other on the same track even less often.",
  "「更多」→ 打開「面板半透明」": "Open More and turn on Translucent panels",
  "再按一次就關閉，面板回到原本的樣子": "Tap it again to turn it off and return panels to their usual look",
  "iPhone／iPad 底部速度膠囊淡出後點一下就會展開，不用再點兩下、也不會誤觸暫停": "On iPhone/iPad, tapping the faded speed capsule at the bottom now expands it right away — no more second tap, and it won't accidentally hit pause.",
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "從台鐵發車看板或鐵路＋捷運雙看板點進軌島時，會回到正確的鐵路地圖與車站；臺北車站不會再被同名的捷運站截走": "台鉄の発車案内または「鉄道＋メトロ」案内から軌島を開いたとき、正しい鉄道マップと駅を表示するようになりました。台北駅が同名のメトロ駅と誤認されることもありません。",
  "App 有新版時，頂端的更新提示不再蓋住「觀看」按鈕": "アプリの新しいバージョンがあるとき、上部の更新のお知らせが「表示」ボタンを隠さなくなりました。",
  "台鐵後車待避與對向交會都保留安全間隔，同一條軌道上互相穿過的情況再減少": "台鉄の列車が待避や行き違いで安全間隔を保つようになり、同じ線路上で列車どうしがすり抜けることがさらに減りました。",
  "「更多」→ 打開「面板半透明」": "「その他」→「パネルを半透明にする」をオン",
  "再按一次就關閉，面板回到原本的樣子": "もう一度押すとオフになり、パネルが元の表示に戻ります",
  "iPhone／iPad 底部速度膠囊淡出後點一下就會展開，不用再點兩下、也不會誤觸暫停": "iPhone／iPadで、下部の薄くなった速度カプセルをタップすると、すぐに展開するようになりました。二度タップする必要がなく、誤って一時停止することもありません。",
});

// 2026-09-19 我的車庫：62 款車名與外觀參考出處原本直接顯示中文(train-garage.js 沒經過 tr())。
// 譯名沿用既有明星列車／車型對照(Breezy Blue、Taroko Express、Chu-Kuang Express、Future…)；
// 英文出處標籤(Bombardier… 等)本來就是英文，不另列。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "C301・北捷初代": "C301 · Taipei Metro’s first cars",
  "C321・板南線": "C321 · Bannan Line",
  "C341・板南線": "C341 · Bannan Line",
  "C371・北捷主力": "C371 · Taipei Metro mainstay",
  "C381・圓弧車頭": "C381 · Rounded nose",
  "文湖線 APM 256": "Wenhu Line APM 256",
  "VAL256・文湖馬特拉": "VAL256 · Wenhu Line Matra",
  "機捷普通車・1000型": "Airport MRT Commuter · 1000 series",
  "機捷直達車・2000型": "Airport MRT Express · 2000 series",
  "環狀線・日立電聯車": "Circular Line · Hitachi EMU",
  "三鶯線・日立電聯車": "Sanying Line · Hitachi EMU",
  "台中捷運・綠線": "Taichung Metro · Green Line",
  "高雄捷運・西門子": "Kaohsiung Metro · Siemens",
  "海風號": "Haifeng",
  "山嵐號": "Shanlan",
  "EMU500 通勤電車": "EMU500 commuter train",
  "EMU600・通勤電車": "EMU600 · commuter train",
  "DR2700 白鐵仔": "DR2700 stainless diesel railcar",
  "DR1000 支線小車": "DR1000 branch-line railcar",
  "DR3100・柴聯自強": "DR3100 · diesel Tze-Chiang",
  "EMU100 英國婆": "EMU100 “British Lady”",
  "EMU1200 紅斑馬": "EMU1200 “Red Zebra”",
  "EMU700・阿福號": "EMU700 · “A-Fu”",
  "EMU800 微笑號": "EMU800 “Smile”",
  "EMU800・增備反色版": "EMU800 · later batch, reversed colors",
  "EMU900 區間車": "EMU900 local train",
  "TEMU1000 太魯閣": "TEMU1000 Taroko Express",
  "TEMU2000 普悠瑪": "TEMU2000 Puyuma Express",
  "700T 高鐵": "700T High Speed Rail",
  "E200 電力機車": "E200 electric locomotive",
  "E300・電力機車": "E300 · electric locomotive",
  "E400・電力機車": "E400 · electric locomotive",
  "鳴日號・經典車頭": "Future · classic locomotive",
  "E500・新電力機車": "E500 · new electric locomotive",
  "E1000・推拉自強": "E1000 · push–pull Tze-Chiang",
  "R200・新柴電機車": "R200 · new diesel-electric locomotive",
  "R20 柴電機車": "R20 diesel-electric locomotive",
  "R100・柴電機車": "R100 · diesel-electric locomotive",
  "R150・柴電機車": "R150 · diesel-electric locomotive",
  "R180／R190・柴電機車": "R180/R190 · diesel-electric locomotive",
  "藍皮普快・R135": "Blue ordinary train · R135",
  "DHL100・調車機車": "DHL100 · shunting locomotive",
  "DL25～34・三菱車系": "DL25–34 · Mitsubishi series",
  "DL38・日車試作型": "DL38 · Nippon Sharyo prototype",
  "DL39～43・阿里山號": "DL39–43 · Alishan Express",
  "DL45～51・林鐵新主力": "DL45–51 · forest railway’s new mainstay",
  "莒光號・客車": "Chu-Kuang Express · coach",
  "推拉自強・40PPD2500 客貨車": "Push–pull Tze-Chiang · 40PPD2500 passenger-baggage car",
  "藍皮普快・復古客車": "Blue ordinary train · vintage coach",
  "鳴日號・客車": "Future · coach",
  "阿里山號・紅白客車": "Alishan Express · red-and-white coach",
  "檜木列車・木造客車": "Cypress train · wooden coach",
  "福森號・檜木客車": "Fusen · cypress coach",
  "栩悅號・觀景客車": "Xuyue · observation coach",
  "CK124 蒸汽機車": "CK124 steam locomotive",
  "CK101 蒸汽機車": "CK101 steam locomotive",
  "聖誕燈光列車": "Christmas Light Train",
  "EMU900 救援綠": "EMU900 Rescue Green",
  "DT668 蒸汽機車": "DT668 steam locomotive",
  "CT273・蒸汽女王": "CT273 · Queen of Steam",
  "DR3000・柴聯自強": "DR3000 · diesel Tze-Chiang",
  "CT250・C55 蒸汽機車": "CT250 · C55 steam locomotive",
  "復興號・客車": "Fu-Hsing Express · coach",
  "EMU300 義大利製自強號": "EMU300 Italian-built Tze-Chiang",
  "騰雲號・1887 年蒸汽機車": "Teng-Yun · 1887 steam locomotive",
  "EMU200 原廠塗裝自強號": "EMU200 Tze-Chiang · original livery",
  "DR2800 柴聯自強號": "DR2800 diesel Tze-Chiang",
  "E100 電力機車": "E100 electric locomotive",
  "S200 柴電機車": "S200 diesel-electric locomotive",
  "Shay 31 號蒸汽機車": "Shay No. 31 steam locomotive",
  "台糖 346 號蒸汽機車": "Taisugar No. 346 steam locomotive",
  "五分車觀光客車": "Sugar railway tourist coach",
  "Wikimedia Commons／玄史生（CC0）": "Wikimedia Commons / Xuan Shisheng (CC0)",
  "Wikimedia Commons／黃 zero159（CC BY-SA 2.0）": "Wikimedia Commons / Huang zero159 (CC BY-SA 2.0)",
  "Wikimedia Commons／阿里山林業鐵路及文化資產管理處（零件圖）": "Wikimedia Commons / Alishan Forest Railway and Cultural Heritage Office (parts diagram)",
  "維基百科「溪湖糖廠」": "Wikipedia: Xihu Sugar Factory",
  "Wikimedia Commons／臺灣鐵路管理局（Attribution）": "Wikimedia Commons / Taiwan Railway Administration (Attribution)",
  "S400 柴電機車": "S400 diesel-electric locomotive",
  "EMU400 通勤電聯車": "EMU400 commuter EMU",
  "35PC32701 客廳車": "35PC32701 parlor car",
  "35SA32820 花車": "35SA32820 presidential saloon car",
  "0 系新幹線 21-5035": "Shinkansen Series 0 car 21-5035",
  "Wikimedia Commons／臺灣鐵路公司（Attribution）": "Wikimedia Commons / Taiwan Railway Corporation (Attribution)",
  "Wikimedia Commons／鐵道部 400 形形式圖（Public domain）": "Wikimedia Commons / Railway Department Class 400 diagram (Public domain)",
  "淡海輕軌・行武者": "Danhai Light Rail · Xingwuzhe",
  "安坑輕軌・光耀金": "Ankeng Light Rail · gold livery",
  "高雄輕軌・CAF": "Kaohsiung Light Rail · CAF",
  "高雄輕軌・Citadis": "Kaohsiung Light Rail · Citadis",
  "Blair Yu／原始攝影文章": "Blair Yu / original photo article",
  "官方設計與車輛資料": "Official design and vehicle data",
  "原始照片與車型介紹": "Original photos and model overview",
  "臺北市政府／捷運工程局：車廂尺寸": "Taipei City Government / Department of Rapid Transit Systems: car dimensions",
  "捷運工程叢書：電聯車實務，第 114 頁": "Rapid transit engineering series: EMU practice, p. 114",
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "C301・北捷初代": "C301・台北メトロ初代車両",
  "C321・板南線": "C321・板南線",
  "C341・板南線": "C341・板南線",
  "C371・北捷主力": "C371・台北メトロの主力",
  "C381・圓弧車頭": "C381・丸みのある先頭部",
  "文湖線 APM 256": "文湖線 APM 256",
  "VAL256・文湖馬特拉": "VAL256・文湖線マトラ",
  "機捷普通車・1000型": "空港MRT普通車・1000形",
  "機捷直達車・2000型": "空港MRT直達車・2000形",
  "環狀線・日立電聯車": "環状線・日立製電車",
  "三鶯線・日立電聯車": "三鶯線・日立製電車",
  "台中捷運・綠線": "台中メトロ・緑線",
  "高雄捷運・西門子": "高雄メトロ・シーメンス製",
  "海風號": "海風号",
  "山嵐號": "山嵐号",
  "EMU500 通勤電車": "EMU500 通勤電車",
  "EMU600・通勤電車": "EMU600・通勤電車",
  "DR2700 白鐵仔": "DR2700 ステンレス気動車",
  "DR1000 支線小車": "DR1000 支線の小型気動車",
  "DR3100・柴聯自強": "DR3100・ディーゼル自強号",
  "EMU100 英國婆": "EMU100「英国婆」",
  "EMU1200 紅斑馬": "EMU1200「赤いシマウマ」",
  "EMU700・阿福號": "EMU700・阿福号",
  "EMU800 微笑號": "EMU800 微笑号",
  "EMU800・增備反色版": "EMU800・増備車（配色反転）",
  "EMU900 區間車": "EMU900 区間車",
  "TEMU1000 太魯閣": "TEMU1000 太魯閣号",
  "TEMU2000 普悠瑪": "TEMU2000 普悠瑪号",
  "700T 高鐵": "700T 台湾高速鉄道",
  "E200 電力機車": "E200 電気機関車",
  "E300・電力機車": "E300・電気機関車",
  "E400・電力機車": "E400・電気機関車",
  "鳴日號・經典車頭": "鳴日号・クラシック機関車",
  "E500・新電力機車": "E500・新型電気機関車",
  "E1000・推拉自強": "E1000・プッシュプル自強号",
  "R200・新柴電機車": "R200・新型ディーゼル電気機関車",
  "R20 柴電機車": "R20 ディーゼル電気機関車",
  "R100・柴電機車": "R100・ディーゼル電気機関車",
  "R150・柴電機車": "R150・ディーゼル電気機関車",
  "R180／R190・柴電機車": "R180／R190・ディーゼル電気機関車",
  "藍皮普快・R135": "藍皮普通列車・R135",
  "DHL100・調車機車": "DHL100・入換機関車",
  "DL25～34・三菱車系": "DL25～34・三菱製",
  "DL38・日車試作型": "DL38・日本車輌試作機",
  "DL39～43・阿里山號": "DL39～43・阿里山号",
  "DL45～51・林鐵新主力": "DL45～51・森林鉄道の新主力",
  "莒光號・客車": "莒光号・客車",
  "推拉自強・40PPD2500 客貨車": "プッシュプル自強号・40PPD2500 客荷合造車",
  "藍皮普快・復古客車": "藍皮普通列車・レトロ客車",
  "鳴日號・客車": "鳴日号・客車",
  "阿里山號・紅白客車": "阿里山号・紅白の客車",
  "檜木列車・木造客車": "檜の列車・木造客車",
  "福森號・檜木客車": "福森号・檜の客車",
  "栩悅號・觀景客車": "栩悦号・展望客車",
  "CK124 蒸汽機車": "CK124 蒸気機関車",
  "CK101 蒸汽機車": "CK101 蒸気機関車",
  "聖誕燈光列車": "クリスマスイルミネーション列車",
  "EMU900 救援綠": "EMU900 レスキューグリーン",
  "DT668 蒸汽機車": "DT668 蒸気機関車",
  "CT273・蒸汽女王": "CT273・蒸気の女王",
  "DR3000・柴聯自強": "DR3000・ディーゼル自強号",
  "CT250・C55 蒸汽機車": "CT250・C55 蒸気機関車",
  "復興號・客車": "復興号・客車",
  "EMU300 義大利製自強號": "EMU300 イタリア製自強号",
  "騰雲號・1887 年蒸汽機車": "騰雲号・1887 年製蒸気機関車",
  "EMU200 原廠塗裝自強號": "EMU200 自強号・登場時塗装",
  "DR2800 柴聯自強號": "DR2800 ディーゼル自強号",
  "E100 電力機車": "E100 電気機関車",
  "S200 柴電機車": "S200 ディーゼル電気機関車",
  "Shay 31 號蒸汽機車": "シェイ 31 号蒸気機関車",
  "台糖 346 號蒸汽機車": "台糖 346 号蒸気機関車",
  "五分車觀光客車": "五分車（糖業鉄道）観光客車",
  "Wikimedia Commons／玄史生（CC0）": "Wikimedia Commons／玄史生（CC0）",
  "Wikimedia Commons／黃 zero159（CC BY-SA 2.0）": "Wikimedia Commons／黃 zero159（CC BY-SA 2.0）",
  "Wikimedia Commons／阿里山林業鐵路及文化資產管理處（零件圖）": "Wikimedia Commons／阿里山林業鉄道及び文化資産管理処（部品図）",
  "維基百科「溪湖糖廠」": "ウィキペディア「渓湖糖廠」",
  "Wikimedia Commons／臺灣鐵路管理局（Attribution）": "Wikimedia Commons／台湾鉄路管理局（Attribution）",
  "S400 柴電機車": "S400 ディーゼル電気機関車",
  "EMU400 通勤電聯車": "EMU400 通勤形電車",
  "35PC32701 客廳車": "35PC32701 展望客車",
  "35SA32820 花車": "35SA32820 貴賓車（花車）",
  "0 系新幹線 21-5035": "新幹線0系 21-5035",
  "Wikimedia Commons／臺灣鐵路公司（Attribution）": "Wikimedia Commons／台湾鉄路公司（Attribution）",
  "Wikimedia Commons／鐵道部 400 形形式圖（Public domain）": "Wikimedia Commons／鉄道部 400 形形式図（Public domain）",
  "淡海輕軌・行武者": "淡海ライトレール・行武者",
  "安坑輕軌・光耀金": "安坑ライトレール・光耀金",
  "高雄輕軌・CAF": "高雄ライトレール・CAF",
  "高雄輕軌・Citadis": "高雄ライトレール・Citadis",
  "Blair Yu／原始攝影文章": "Blair Yu／元の写真記事",
  "官方設計與車輛資料": "公式の設計・車両資料",
  "原始照片與車型介紹": "元の写真と車両紹介",
  "臺北市政府／捷運工程局：車廂尺寸": "台北市政府／捷運工程局：車両寸法",
  "捷運工程叢書：電聯車實務，第 114 頁": "捷運工程叢書：電車実務、114ページ",
});

// 2026-09-19 i18n 複審修正(fix/i18n-review-fix)。本檔既有區塊一律不動,
// 修正既有譯文也寫在這裡:同一個鍵後面的 Object.assign 會蓋掉前面的(下面標「覆寫」的就是這種)。
// 修正理由:英文單複數(t() 第三個參數已傳入數量)、拼接處的空白屬於樣板不屬於片段、日文逗號連句。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  // 覆寫:官方訊號恢復 toast(第三參數=列車數;分鐘寫 min 不分單複數)
  '官方訊號恢復　北捷即時資料中斷約 <b>{mins} 分鐘</b>後恢復，<b>{count} 台</b>列車已重新對齊官方位置——中斷期間畫面上的位置是推估的，所以這些車會往前跳或往後退。{removedClause}': {
    one: 'Official signal restored — Taipei Metro live data was interrupted for about <b>{mins} min</b> and has now recovered. <b>{count} train</b> has been repositioned to match official data. During the outage its on-screen position was estimated, so it may jump forward or back.{removedClause}',
    other: 'Official signal restored — Taipei Metro live data was interrupted for about <b>{mins} min</b> and has now recovered. <b>{count} trains</b> have been repositioned to match official data. During the outage their on-screen positions were estimated, so these trains may jump forward or back.{removedClause}',
  },
  '另有 <b>{removed} 台</b>推估中的列車因為不在官方名單上而移除，這不代表它們停駛。': {
    one: ' In addition, <b>{removed} estimated train</b> was removed because it is not on the official list — this does not mean it stopped running.',
    other: ' In addition, <b>{removed} estimated trains</b> were removed because they are not on the official list — this does not mean they stopped running.',
  },
  // 覆寫:即時訊號中斷橫幅(第三參數=分鐘數)
  '{head} {mins} 分鐘：列車位置與車站倒數都可能不準': {
    one: '{head} for {mins} minute: train positions and station countdowns may be inaccurate',
    other: '{head} for {mins} minutes: train positions and station countdowns may be inaccurate',
  },
  '統一捷運即時模型已經 {mins} 分鐘沒有取得可安全發布的新資料。{attrib}這段期間畫面會退回備援推估，位置與車站倒數都可能與實際不符，但這不代表列車停駛。資料恢復後會重新對齊官方位置。此為本站自動偵測，非官方公告。': {
    one: 'The unified metro live model has gone {mins} minute without safely publishable new data. {attrib} During this time the display falls back to estimated positions, and positions and station countdowns may not match reality — but this does not mean trains have stopped running. Positions will realign with official data once it resumes. This is an automatic detection by this site, not an official announcement.',
    other: 'The unified metro live model has gone {mins} minutes without safely publishable new data. {attrib} During this time the display falls back to estimated positions, and positions and station countdowns may not match reality — but this does not mean trains have stopped running. Positions will realign with official data once it resumes. This is an automatic detection by this site, not an official announcement.',
  },
  '官方到站看板已經 {mins} 分鐘沒有送出新資料。': {
    one: 'The official arrival board has gone {mins} minute without sending new data.',
    other: 'The official arrival board has gone {mins} minutes without sending new data.',
  },
  '已經 {mins} 分鐘沒有取得新的到站資料——這不一定是官方那邊的問題，也可能是本站服務或你目前的網路連線。': {
    one: "No new arrival data for {mins} minute — this isn't necessarily an issue on the official side; it could also be this site's service or your current network connection.",
    other: "No new arrival data for {mins} minutes — this isn't necessarily an issue on the official side; it could also be this site's service or your current network connection.",
  },
  '{lead}這段期間畫面上的列車是依各站之間的固定行車時間往前推估的，車站倒數也可能找不到車或停住不動——都可能與實際不符，但這不代表列車停駛。官方資料恢復後畫面會重新對齊官方位置，部分列車會因此往前跳或往後退。此為本站自動偵測，非官方公告。': '{lead} During this time, trains on screen are estimated forward using the fixed running time between stations, and station countdowns may also fail to find a train or appear frozen — these may not match reality, but this does not mean trains have stopped running. Once official data resumes, the display will realign with official positions, and some trains may jump forward or backward as a result. This is an automatic detection by this site, not an official announcement.',
  // 覆寫:訊號恢復橫幅。片段不帶尾端空白,空白寫在樣板裡(原本「interruption, Trains」大寫又黏字)
  '中斷約 {mins} 分鐘期間，': 'During the roughly {mins}-minute interruption,',
  '訊號中斷期間，': 'During the signal interruption,',
  '，並移除了 {removed} 台官方名單上已經沒有的推估列車。這不代表那些車停駛或發生事故——它們只是在中斷期間被推估出來、官方資料回來後對不上任何一班車。': {
    one: ", and removed {removed} estimated train that was no longer on the official list. This doesn't mean that train stopped running or was involved in an incident — it was simply estimated during the interruption and didn't match any train once official data returned.",
    other: ", and removed {removed} estimated trains that were no longer on the official list. This doesn't mean those trains stopped running or were involved in an incident — they were simply estimated during the interruption and didn't match any train once official data returned.",
  },
  '{dur}畫面上的列車是依各站之間的固定行車時間往前推估的。官方資料一回來，軌島就改以官方名單為準重新對齊，因此列車位置會出現一次跳動{removedClause}目前畫面已回到官方即時資料。': '{dur} trains on screen were estimated forward using the fixed running time between stations. As soon as official data returned, Rail Island realigned to the official list, so train positions jumped once{removedClause} The display is now back on official live data.',
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  // 覆寫:1 本のときも「これらの列車」と言わない
  '官方訊號恢復　北捷即時資料中斷約 <b>{mins} 分鐘</b>後恢復，<b>{count} 台</b>列車已重新對齊官方位置——中斷期間畫面上的位置是推估的，所以這些車會往前跳或往後退。{removedClause}': '公式信号が復旧しました　台北メトロのリアルタイムデータが約<b>{mins}分間</b>途絶えたのち復旧し、<b>{count}本</b>の列車を公式位置に再整合しました。途絶中の画面上の位置は推定だったため、対象の列車は前後にジャンプすることがあります。{removedClause}',
  // 覆寫:「途絶6分：」→ 分鐘數放括號,標題不再把名詞和數字黏在一起
  '{head} {mins} 分鐘：列車位置與車站倒數都可能不準': '{head}（{mins}分間）：列車位置と駅のカウントダウンが不正確な場合があります',
  // 覆寫:「ジャンプします、公式リストに…」逗號連句 → 移除列車那段自成一句
  '，並移除了 {removed} 台官方名單上已經沒有的推估列車。這不代表那些車停駛或發生事故——它們只是在中斷期間被推估出來、官方資料回來後對不上任何一班車。': '。また、公式リストに存在しなくなった推定列車{removed}本を削除しました。これらの列車が運休したり事故に遭ったりしたわけではなく、途絶中に推定表示されていたものが、公式データの復旧後にどの列車とも一致しなかったものです。',
});

// 2026-09-19 i18n 複審修正・第二段(fix/i18n-review-fix)。同樣只在檔尾追加、既有區塊一律不動;
// 標「覆寫」的節是刻意蓋掉前面同鍵的譯文(後面的 Object.assign 會贏),其餘都是先前缺譯的新鍵。
// 繁中原文都照抄 index.html／data/bounty_rules.json 的字面,中文介面輸出不變。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  // 平交道卡:道口種類、股道、無班次預測提示、誤點與免責(renderCrossingCard 已改走 t()／routeName／stationName)
  '第一種平交道': 'Type 1 level crossing',
  '第二種鐵路平交道': 'Type 2 level crossing',
  '第三種甲平交道': 'Type 3A level crossing',
  '半封閉式平交道': 'Semi-closed level crossing',
  '專用平交道': 'Private level crossing',
  '單線': 'Single track',
  '單線電化': 'Single track, electrified',
  '雙線以上': 'Double track or more',
  '雙線以上電化': 'Double track or more, electrified',
  '專用線': 'Private siding',
  '貨運／專用': 'a freight or private line',
  '此道口位於{line}——本圖未收錄該路段列車，無法提供通過班次預測': 'This crossing is on {line}. Trains on that section aren’t in this map, so no pass predictions are available.',
  '+{n}分': '+{n} min',
  '未來 60 分鐘無列車通過': 'No trains in the next 60 minutes',
  '依時刻表推算僅供參考，遮斷機通常提前 30–60 秒動作，請以現場號誌為準': 'Estimated from the timetable and for reference only. Barriers usually come down 30–60 seconds before a train; always follow the signals at the crossing.',
  '顯示全台 347 處台鐵平交道（官方公開資料）。圖示比照官方交叉標誌：雙線以上於紅叉下加人字、閃電＝電化（拉近顯示）。點擊任一平交道，可查看接下來通過的列車與倒數；貨運／專用線上的道口僅標示位置。預測依時刻表與即時誤點推算，遮斷機通常提前 30–60 秒動作，請以現場號誌為準。平交道位置以台鐵官方資料為準，可能與現場實際略有落差，歡迎透過頁尾「回報問題或建議」提供修正。': 'Shows all 347 TRA level crossings in Taiwan (official open data). Icons follow the official crossbuck sign: a chevron under the red cross means two or more tracks, and a lightning bolt means electrified (shown when zoomed in). Tap any crossing to see upcoming trains and countdowns; crossings on freight or private lines show their location only. Predictions are estimated from timetables and live delays, and barriers usually come down 30–60 seconds ahead, so always follow the signals at the crossing. Crossing locations follow TRA’s official data and may differ slightly on the ground; you can send corrections via “Report an issue or suggestion” at the bottom of the page.',
  // 台糖五分車卡(renderSugarCard)與地圖標籤:園區名稱、所在地、介紹、班次
  '台糖五分車': 'Taisugar sugar railway',
  '五分車為園區觀光列車，班次與票價依台糖公告，出發前請先向園區確認；本圖僅標示位置，不模擬行駛': 'Sugar trains are sightseeing rides inside the parks. Times and fares follow Taisugar’s announcements, so check with the park before you go. This map only marks locations and doesn’t simulate the trains.',
  '溪湖糖廠': 'Xihu Sugar Refinery',
  '溪湖糖業鐵道文化園區': 'Xihu Sugar Railway Cultural Park',
  '彰化縣溪湖鎮': 'Xihu Township, Changhua County',
  '全台少見仍有蒸汽機車動態行駛的糖廠——1948 年比利時製的 346 號蒸汽老火車修復後不定期出勤，平時由柴油機車牽引五分車，來回約 4.3 公里。': 'One of the few sugar refineries in Taiwan that still runs a working steam locomotive: No. 346, built in Belgium in 1948 and restored, comes out on irregular days. Diesel locomotives haul the sugar train the rest of the time, on a round trip of about 4.3 km.',
  '假日 10–16 時固定班次（蒸汽機車另行公告）；平日 20 人以上預約': 'Weekends and holidays: scheduled runs 10:00–16:00 (steam runs announced separately). Weekdays: groups of 20 or more by reservation.',
  '蒜頭糖廠': 'Suantou Sugar Refinery',
  '蒜頭蔗埕文化園區': 'Suantou Sugarcane Yard Cultural Park',
  '嘉義縣六腳鄉': 'Liujiao Township, Chiayi County',
  '五分車從蔗埕一路開進故宮南院，是全台唯一直達國家級博物館的鐵道，另一線串起高鐵嘉義站——最慢的糖鐵接上最快的高鐵。': 'The sugar train runs from the cane yard straight into the Southern Branch of the National Palace Museum, the only railway in Taiwan that goes directly to a national museum. Another line connects to THSR Chiayi Station: the slowest sugar railway meets the fastest high-speed rail.',
  '假日開行故宮南院線與高鐵嘉義站線；平日 30 人以上預約（週一檢修不開行）': 'Weekends and holidays: Palace Museum Southern Branch line and THSR Chiayi Station line. Weekdays: groups of 30 or more by reservation (no service on Mondays for maintenance).',
  '烏樹林': 'Wushulin',
  '烏樹林休閒園區': 'Wushulin Recreation Park',
  '台南市後壁區': 'Houbi District, Tainan',
  '2001 年全台最早復駛觀光五分車的糖廠；日治時期是銜接後壁、白河（關子嶺方向）、東山、新營一帶輕便鐵道的樞紐車站，所產糖曾稱「御糖」。': 'In 2001 it became the first sugar refinery in Taiwan to bring back sightseeing sugar trains. Under Japanese rule it was the hub of the light railways linking Houbi, Baihe (toward Guanziling), Dongshan and Xinying, and its sugar was once known as “imperial sugar.”',
  '週六日 9–16 時各整點一班（12 時除外）；平日 20 人以上預約': 'Saturdays and Sundays: every hour on the hour 9:00–16:00 (except 12:00). Weekdays: groups of 20 or more by reservation.',
  '新營糖廠': 'Xinying Sugar Refinery',
  '新營鐵道文化園區': 'Xinying Railway Cultural Park',
  '台南市新營區': 'Xinying District, Tainan',
  '日治鹽水港製糖株式會社本社所在、台糖昔日三大總廠之一；招牌是「勝利號」老客車，還能看到台鐵與糖鐵軌道並行的共道景觀。': 'Home of the Japanese-era Ensuiko Sugar Manufacturing Company’s head office and once one of Taisugar’s three main mills. Its signature is the vintage “Victory” passenger car, and you can see TRA and sugar-railway tracks running side by side.',
  '假日中興站 9–16 時整點發車（12 時除外）；平日 20 人以上、3 天前預約': 'Weekends and holidays: departs Zhongxing Station every hour on the hour 9:00–16:00 (except 12:00). Weekdays: groups of 20 or more, booked 3 days ahead.',
  '橋頭糖廠': 'Ciaotou Sugar Refinery',
  '台灣糖業博物館（橋頭糖廠）': 'Taiwan Sugar Museum (Ciaotou Sugar Refinery)',
  '高雄市橋頭區': 'Qiaotou District, Kaohsiung',
  '台灣第一座現代化機械式製糖工廠，走過百年；觀光五分車連結園區與高雄花卉農園中心，高雄捷運紅線橋頭糖廠站出站即達。': 'Taiwan’s first modern mechanized sugar refinery, now more than a century old. The sightseeing sugar train links the park with the Kaohsiung Flower Farm Center, and the park is right outside Ciaotou Sugar Refinery Station on the Kaohsiung Metro Red Line.',
  '週六日及國定假日開行（約 10–17 時，班次以現場公告為準）；平日 30 人以上預約': 'Saturdays, Sundays and national holidays (about 10:00–17:00; check the notices on site for times). Weekdays: groups of 30 or more by reservation.',
  // 我的最愛:下一班時刻(renderFavPanel)
  '下一班 {time}': 'Next train {time}',
  '下一班 {time}（停駛）': 'Next train {time} (cancelled)',
  // 懸賞與 GPS 校正旅程(第 13／14／15 項):出發前說明卡整句樣板、錄製列、段／站單複數
  '{n} 段': {
    one: '{n} segment',
    other: '{n} segments',
  },
  // 靜態畫面文字(index.html 裡的原文;i18nTranslateTree 只認整句鍵)
  '校正過的': 'Calibrated',
  '標出我校正過的路段': 'Highlight segments I’ve calibrated',
  '錄製中': 'Recording',
  '打開大字/進度條/完整品質說明': 'Open large text, progress bar and full quality details',
  '訊號品質': 'Signal quality',
  '0.0 公里': '0.0 km',
  '停止並保存這趟 GPS 校正旅程': 'Stop and save this GPS calibration trip',
  '關閉橫幅（不中斷跟車）': 'Close banner (keeps following the train)',
  '用軌島分享你的行程': 'Share your trip with Rail Island',
  '你在 App 內建瀏覽器裡': 'You’re in an in-app browser',
  '用 Safari／Chrome 開啟，才能把軌島加入主畫面，下次一點就回來': 'Open this page in Safari or Chrome to add Rail Island to your Home Screen and get back with one tap.',
  '橫放放不下特大字級的完整資訊': 'Landscape can’t fit everything at the largest text size',
  '誤點統計、提醒、車廂資訊已被裁切。轉回直式可讀完整內容。': 'Delay stats, reminders and car info are cut off. Turn back to portrait to read everything.',
  '落釘模式進行中': 'Pin mode is on',
  '點地圖任一處查附近火車，拖曳釘子可微調；此時點空白處不會收起面板。': 'Tap anywhere on the map to see nearby trains, and drag the pin to fine-tune. Tapping empty space won’t close the panel in this mode.',
  '輸入站名、車次、列車名稱，也能找地標、縣市與路線——例如「台北」「152」「鳴日號」「101」。點車站看接下來的班次，點車次直接跟著它跑。': 'Type a station, train number, train name, landmark, area or route — for example “Taipei”, “152”, “Future” or “101”. Tap a station for upcoming trains, or a train number to follow it.',
  '介': 'Info',
  '省': 'Eco',
  '切換放空視角：「跟車」跟著一班列車跑；「群車」不跟車，鏡頭停在當下列車最密的繁忙路段看群車交錯，並緩慢漂移縮放、定時換一段': 'Switch the idle view: “Follow train” rides along with one train; “Train cluster” doesn’t follow — the camera stays on the busiest stretch to watch trains pass, drifting and zooming slowly and moving to a new stretch every so often.',
  '說明': 'Details',
  '例：231 次在宜蘭站停很久沒動，實際上已經開了': 'e.g. Train 231 sat at Yilan on the map for a long time, but it had actually left',
  '會一起送出': 'Also sent',
  '不含帳號與定位。想拿掉哪一項可以逐項關掉。': 'Your account and location are never included. Switch off any item you don’t want to send.',
  '按下去會開啟 GitHub 的新 issue 頁面，上面的內容已經幫你填好，送出前還可以再改。需要 GitHub 帳號。issue 是公開的。': 'This opens a new GitHub issue page with the details already filled in, and you can still edit them before submitting. You need a GitHub account, and issues are public.',
  '前往 GitHub 開 issue': 'Open an issue on GitHub',
  '校正懸賞': 'Calibration bounties',
  '出發前': 'Before you go',
  '開始錄製': 'Start recording',
  '等一下再說': 'Maybe later',
  '‹ 回地圖': '‹ Back to map',
  '回地圖(錄製會繼續進行，不會停止)': 'Back to map (recording keeps going; it won’t stop)',
  '快到你設定的時間時，軌島會發通知提醒你。通知只在你設定的班次前出現，不會有廣告或雜訊。': 'When the time you set is near, Rail Island sends you a notification. Notifications only come before the trains you set — no ads, no noise.',
  '追蹤這班車': 'Track this train',
  '接下來的班次': 'Upcoming trains',
  '給這個位置取個名字，方便日後在「我的最愛」裡找到。不填也可以，之後仍可從最愛移除。': 'Give this place a name so it’s easy to find later in My favourites. You can leave it blank, and you can still remove it from favourites later.',
  // 覆寫(第 15 項):英文單複數;停站卡標題的 n 是總站數,英文改用「另外幾站」(第三參數＝其餘站數)
  '{n} 站': {
    one: '{n} stop',
    other: '{n} stops',
  },
  '，約 {mins} 分鐘': {
    one: ', about {mins} minute',
    other: ', about {mins} minutes',
  },
  '已有 {claimers} 人接了{unit}': {
    one: '{claimers} person has already claimed {unit}',
    other: '{claimers} people have already claimed {unit}',
  },
  '{first}等 {n} 站　停站': {
    one: '{first} + {more} more station · dwell',
    other: '{first} + {more} more stations · dwell',
  },
  '{first}　停站': '{first} · dwell',
  '這條線有 {n} 段在地下，那幾段收不到是正常的。': {
    one: 'This line has {n} underground segment — it’s normal to lose signal there.',
    other: 'This line has {n} underground segments — it’s normal to lose signal on those.',
  },
  // 覆寫(第 10 項):成就提示引用的按鈕名要跟實際按鈕一致(日文按鈕是「乗車する」,英文統一彎引號)
  '按「我上車了」實際搭一趟,沿途每過一站就自動蓋一枚,比靠完乘起訖站快得多。': 'Tap “I’m on board” for an actual ride — every station you pass gets stamped automatically, much faster than relying on journey origin/destination stations alone.',
  '只有按「我上車了」才會累積,純跟車看動畫一次都不算。來回算同一段。': 'Only counts when you tap “I’m on board” — just watching the animation never counts. A round trip counts as the same segment.',
  // 護照「校正貢獻」節(buildCorrectSection)、錄製中定位失敗提示(bountySamplingFail)
  '校正貢獻': 'Calibration contributions',
  '懸賞板': 'Bounty board',
  '還沒有校正記錄——去懸賞板看看有哪些路段缺資料。': 'No calibration records yet — check the bounty board to see which segments need data.',
  '{date} {train} 次・{title}': '{date} Train {train} · {title}',
  // 誤點車加成與誤點救援章（契約第 10 節，2026-12-10）
  '誤點車加成 <b>+{p}</b> 點': { one: 'Late-train bonus <b>+{p}</b> point', other: 'Late-train bonus <b>+{p}</b> points' },
  '誤點救援章 <b>{k}</b> / {n}': 'Delay Rescue stamps <b>{k}</b> / {n}',
  '{date} {train} 次・晚 {min} 分・+{p} 點': { one: '{date} Train {train} · {min} min late · +{p} point', other: '{date} Train {train} · {min} min late · +{p} points' },
  '首位校正者：<b>你</b>（{n} 段）': {
    one: 'First calibrator: <b>you</b> ({n} segment)',
    other: 'First calibrator: <b>you</b> ({n} segments)',
  },
  '校正 <b>{n}</b> 段<span class="corr-sub">（其中 <b>{adopted}</b> 段已採用）</span>': {
    one: 'Calibrated <b>{n}</b> segment<span class="corr-sub"> (<b>{adopted}</b> adopted)</span>',
    other: 'Calibrated <b>{n}</b> segments<span class="corr-sub"> (<b>{adopted}</b> adopted)</span>',
  },
  '校正停站 <b>{n}</b> 站': {
    one: 'Calibrated <b>{n}</b> dwell stop',
    other: 'Calibrated <b>{n}</b> dwell stops',
  },
  '定位權限沒有開啟；請到系統設定允許軌島使用精確位置。': 'Location permission is off. Allow Rail Island to use precise location in system settings.',
  '暫時收不到定位；請讓 App 留在前景並把手機靠窗。': 'Can’t get a location fix right now. Keep the app in the foreground and hold the phone near a window.',
  // GPS 校正品質判定文案:data/bounty_rules.json 的 qualityText(錄製中提示 bountyTickQualityHint 與護照「校正貢獻」共用同一份繁中原文)
  '「精確位置」是關的': '“Precise location” is off',
  '訊號被遮蔽了': 'The signal is blocked',
  '手機放在包包裡或車廂中央會擋住訊號，靠窗會好很多': 'A phone in a bag or in the middle of the car loses signal; near a window works much better',
  '這段在地下，GPS 收不到': 'This segment is underground, so GPS can’t reach it',
  '這不是你的問題，我也還沒有辦法解': 'That’s not your fault, and I don’t have a fix for it yet',
  '這段只錄到一部分': 'Only part of this segment was recorded',
  '下次從該段起點再錄一次就能補齊': 'Next time, record again from the start of the segment to fill the gap',
  '取樣太稀疏': 'Too few location samples',
  '低耗電模式會降低定位頻率，錄製期間建議先關掉': 'Low Power Mode reduces how often your location updates, so turn it off while recording',
  '這班車沒有在該站停靠': 'This train didn’t stop at that station',
  '所以停站時間沒收到；軌道段仍然有效': 'So no dwell time was captured, but the track segments still count',
  '認不出這是哪一班車': 'Couldn’t tell which train this was',
  '可能是中途換車，或班表當天有調整': 'You may have changed trains partway, or the timetable was changed that day',
  // 使用說明中心:Android 分支(小工具名稱比照 Android 小工具挑選器與設定畫面的原生字串)與 GPS 校正旅程三節
  '桌面小工具（捷運／鐵路／雙看板）': 'Home screen widgets (metro, rail and dual board)',
  '不開 App 也能看捷運倒數、台鐵／高鐵發車，或把兩者放進同一張雙看板。': 'See metro countdowns and TRA / HSR departures without opening the app, or put both on one dual board.',
  '選「捷運看板」、「發車看板」或「鐵路＋捷運雙看板」，再挑要看的車站': 'Choose “Metro board”, “Departure board” or “Rail + metro board”, then pick the station you want',
  '發車看板的起站與目的站可以選你在軌島儲存的地點；「只看這些」可依方向、車種或車次篩選': 'On the departure board, the origin and destination can be places you saved in Rail Island; “Filters” narrows it down by direction, train type or train number',
  '班次字太小時打開「大字好讀版」——主要文字會明顯放大，並減少列數避免擠在一起': 'If the text is too small, turn on “Large, easy-to-read text”: the main text gets noticeably bigger and fewer rows are shown so nothing is cramped',
  '捷運看板想看多站就多放幾張，每張選一站；選「自動（最近的站）」會跟著你移動換站': 'Add more “Metro board” widgets for more stations, one station each; choose “Automatic (nearest station)” and it switches as you move',
  '跟隨台鐵或高鐵列車時，通行證也能把下一站進度放上鎖定畫面；Android 16／Samsung 可顯示即時資訊與 Now Bar。App 收到背景或 WebView 關閉後，台鐵跟車卡仍會依官方誤點與停靠資料更新；省電模式可能延後輪詢。': 'When you follow a TRA or HSR train, the Pass can also put next-stop progress on your lock screen; Android 16 and Samsung devices can show it as a Live Update and in the Now Bar. After the app moves to the background or its WebView closes, the TRA follow card keeps updating from official delay and stop data; battery saver may delay updates.',
  '在月台上等車時，把下一班倒數放上鎖定畫面的即時資訊；Samsung Android 16 可顯示在 Now Bar。': 'While waiting on the platform, put the next-train countdown in Live Updates on your lock screen; Samsung devices with Android 16 can also show it in the Now Bar.',
  '在月台等某一班車時，把那一班的倒數放上鎖定畫面的即時資訊；Samsung Android 16 可顯示在 Now Bar。': 'While waiting for a specific train, put its countdown in Live Updates on your lock screen; Samsung devices with Android 16 can also show it in the Now Bar.',
  '通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、收藏與完乘紀錄跨裝置雲端同步、行程分享、跟車配樂（音樂跟著你在看的那班車與當下時間換情境；免費的背景音樂不受影響）、匯入 Google Maps 已儲存清單、非跟車時的衛星高解析圖磚，以及 Android 16 即時資訊與 Samsung Now Bar 的跟車鎖定畫面進度。': 'Pass features include 90 days of daily TRA delay history; cloud sync for favorites and completion records; journey sharing; the train soundtrack (the music follows the train you are watching and the time of day — the free background music is unaffected); importing Google Maps saved lists; high-resolution satellite tiles when not following a train; and follow progress on the lock screen through Android 16 Live Updates and the Samsung Now Bar.',
  '懸賞板：哪些路段還缺資料': 'Bounty board: which segments still need data',
  '有些路段我手上的行駛資料不夠準，缺哪一段就掛在懸賞板上，等人去搭一趟錄回來。': 'For some segments the running data I have isn’t accurate enough yet. Each segment that needs data goes up on the bounty board until someone rides it and records it.',
  '打開「護照」，在「校正貢獻」那一列按「懸賞板」': 'Open Passport and tap “Bounty board” in the “Calibration contributions” row',
  '挑一段你本來就要搭的': 'Pick a segment you were going to ride anyway',
  '按下去接下來，出發前會有一張說明卡告訴你要準備什麼': 'Tap it to claim it; before you set off, a briefing card tells you what to prepare',
  '接下來的段 24 小時內有效，過期會放回板上給別人。看板不用 App，實際錄製要用 App。': 'A claimed segment is held for 24 hours; after that it goes back on the board for others. You can browse the board without the app, but recording needs the app.',
  '錄一趟校正旅程': 'Record a calibration trip',
  '你搭車的時候順手錄一趟，我用它把那段路的位置推算修準。': 'Record a trip while you ride, and I use it to make train position estimates on that stretch more accurate.',
  '先在懸賞板接一段': 'First claim a segment on the bounty board',
  '真的搭上那班車之後，按說明卡的「開始錄製」': 'Once you’re actually on that train, tap “Start recording” on the briefing card',
  '錄製畫面上的燈號保持綠色就好——手機靠窗，別放在包包裡或車廂中央': 'Just keep the light on the recording screen green: hold the phone near a window, not in a bag or the middle of the car',
  '到站按「停止錄製」': 'Tap “Stop recording” when you arrive',
  '燈號變橘色會直接告訴你怎麼改善；如果寫「精確位置未開」一定要去設定打開，那是唯一不修就整趟白錄的狀況。錄到一半中斷沒關係，錄到的部分照樣算。': 'If the light turns orange, it tells you how to fix things. If it says “Precise location is off”, be sure to turn it on in Settings — that’s the only problem that wastes the whole trip if left unfixed. It’s fine if recording is interrupted partway; whatever you recorded still counts.',
  '護照裡的校正貢獻': 'Calibration contributions in your Passport',
  '你錄過幾段、其中有幾段真的被採用，都記在護照的「校正貢獻」。': 'How many segments you’ve recorded, and how many of them were actually adopted, is shown under “Calibration contributions” in your Passport.',
  '找到「校正貢獻」那一列': 'Find the “Calibration contributions” row',
  '上面寫「校正 N 段（其中 M 段已採用）」；只錄過停站的人，寫的是「校正停站 N 站」': 'It reads “Calibrated N segments (M adopted)”; if you only recorded dwell stops, it reads “Calibrated N dwell stops”',
  // 覆寫:英文單複數。這些呼叫端都已把數量傳給 t()(第三參數或 {n}),英文譯文卻是單一字串,數量為 1 時會出現「1 trains」「1 items」
  '{time} · 約 {n} 列同時運行——點擊跳到該時刻': {
    one: '{time} · about {n} train running — tap to jump to this time',
    other: '{time} · about {n} trains running — tap to jump to this time',
  },
  '官方訊號中斷 {n} 分鐘；位置與到站時刻皆為推估，僅供參考': {
    one: 'Official feed unavailable for {n} minute; positions and arrivals are estimates for reference only',
    other: 'Official feed unavailable for {n} minutes; positions and arrivals are estimates for reference only',
  },
  '停靠 {n} 站 · 全程約 {duration}': {
    one: '{n} stop · about {duration} total',
    other: '{n} stops · about {duration} total',
  },
  '（最後更新 {time}，已 {n} 分鐘未更新）': {
    one: ' (last update {time}, no update for {n} minute)',
    other: ' (last update {time}, no update for {n} minutes)',
  },
  '台鐵即時誤點已套用（每分鐘更新）· {n} 班誤點中 · 來源 {time}': {
    one: 'TRA live delays applied (updated every minute) · {n} train delayed · source {time}',
    other: 'TRA live delays applied (updated every minute) · {n} trains delayed · source {time}',
  },
  '車站預告與地圖上的 {n} 台列車共用同一份即時身分與時間軸': {
    one: 'Station arrivals and the {n} train on the map share one live identity and timeline',
    other: 'Station arrivals and {n} trains on the map share one live identity and timeline',
  },
  '統一捷運即時模型已 {n} 分鐘沒有取得可發布的新北捷資料；目前退回備援推估': {
    one: 'The unified metro model has received no publishable New Taipei Metro data for {n} minute; fallback estimates are in use',
    other: 'The unified metro model has received no publishable New Taipei Metro data for {n} minutes; fallback estimates are in use',
  },
  '{systems}即時資料已 {n} 分鐘沒有更新；': {
    one: '{systems} live data has not updated for {n} minute; ',
    other: '{systems} live data has not updated for {n} minutes; ',
  },
  '畫面上 {n} 台列車是依各站之間的固定行車時間往前推估的，位置與車站倒數都可能不準': {
    one: 'The {n} train shown is projected using fixed inter-station travel times; its position and station countdowns may be inaccurate',
    other: 'The {n} trains shown are projected using fixed inter-station travel times; positions and station countdowns may be inaccurate',
  },
  '畫面名冊與到站時刻來自北捷即時資料，共 {n} 台': {
    one: 'The roster and arrivals come from Taipei Metro live data, {n} train total',
    other: 'The roster and arrivals come from Taipei Metro live data, {n} trains total',
  },
  '今日官方停駛 {n} 班': {
    one: '{n} service officially cancelled today',
    other: '{n} services officially cancelled today',
  },
  '{systems}即時訊號中斷 {n} 分鐘：': {
    one: '{systems} live feed unavailable for {n} minute: ',
    other: '{systems} live feed unavailable for {n} minutes: ',
  },
  '即時資料連線中斷 {n} 分鐘：': {
    one: 'Live data connection lost for {n} minute: ',
    other: 'Live data connection lost for {n} minutes: ',
  },
  '路段 {n}': {
    one: '{n} segment',
    other: '{n} segments',
  },
  '全線走完 {n}': {
    one: '{n} route completed',
    other: '{n} routes completed',
  },
  '{n} 條線・{km} km': {
    one: '{n} route · {km} km',
    other: '{n} routes · {km} km',
  },
  '今日 {n} 班': {
    one: '{n} service today',
    other: '{n} services today',
  },
  '從 {n} 班車裡挑出來的 · 點列車跟隨、點活動飛到那一站': {
    one: 'Highlights selected from {n} train · tap a train to follow or an event to visit its station',
    other: 'Highlights selected from {n} trains · tap a train to follow or an event to visit its station',
  },
  '{n} 項': {
    one: '{n} item',
    other: '{n} items',
  },
  '匯入 {n} 個地點': {
    one: 'Import {n} place',
    other: 'Import {n} places',
  },
  '也匯入其餘 {n} 個未預覽地點': {
    one: 'Also import {n} more place not previewed',
    other: 'Also import the other {n} places not previewed',
  },
  '{from} → {to} 收集完成，{n} 座站進護照': {
    one: '{from} → {to} complete; {n} station added to the Passport',
    other: '{from} → {to} complete; {n} stations added to the Passport',
  },
  '收集完成 · {from} → {to} 共 {n} 座站': {
    one: 'Collection complete · {from} → {to}, {n} station',
    other: 'Collection complete · {from} → {to}, {n} stations',
  },
  '今日已觀測 {total} 班・誤點≥5分：目前 {current} 班・今天曾有 {peak} 班': {
    one: '{total} train observed today · ≥5 min late: {current} now, {peak} at any time today',
    other: '{total} trains observed today · ≥5 min late: {current} now, {peak} at any time today',
  },
  '{n} 班車': {
    one: '{n} train',
    other: '{n} trains',
  },
  '{n} 個地點': {
    one: '{n} place',
    other: '{n} places',
  },
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  // 平交道卡:道口種類、股道、無班次預測提示、誤點與免責(renderCrossingCard 已改走 t()／routeName／stationName)
  '第一種平交道': '第1種踏切',
  '第二種鐵路平交道': '第2種踏切',
  '第三種甲平交道': '第3種甲踏切',
  '半封閉式平交道': '半閉鎖式踏切',
  '專用平交道': '専用踏切',
  '單線': '単線',
  '單線電化': '単線・電化',
  '雙線以上': '複線以上',
  '雙線以上電化': '複線以上・電化',
  '專用線': '専用線',
  '貨運／專用': '貨物線・専用線',
  '此道口位於{line}——本圖未收錄該路段列車，無法提供通過班次預測': 'この踏切は{line}にあります。この区間の列車は地図に収録されていないため、通過予測は表示できません。',
  '+{n}分': '+{n}分',
  '未來 60 分鐘無列車通過': '今後60分間、通過する列車はありません',
  '依時刻表推算僅供參考，遮斷機通常提前 30–60 秒動作，請以現場號誌為準': '時刻表からの推定で、参考値です。遮断機は通常30〜60秒前に作動します。必ず現地の警報機・信号に従ってください。',
  '顯示全台 347 處台鐵平交道（官方公開資料）。圖示比照官方交叉標誌：雙線以上於紅叉下加人字、閃電＝電化（拉近顯示）。點擊任一平交道，可查看接下來通過的列車與倒數；貨運／專用線上的道口僅標示位置。預測依時刻表與即時誤點推算，遮斷機通常提前 30–60 秒動作，請以現場號誌為準。平交道位置以台鐵官方資料為準，可能與現場實際略有落差，歡迎透過頁尾「回報問題或建議」提供修正。': '台湾鉄路の踏切347か所をすべて表示します（公式オープンデータ）。アイコンは公式の踏切標識に準じ、赤い×印の下の「人」字形は複線以上、稲妻は電化区間を示します（拡大時に表示）。踏切をタップすると、次に通過する列車とカウントダウンを確認できます。貨物線・専用線上の踏切は位置のみの表示です。予測は時刻表とリアルタイムの遅延から推定したもので、遮断機は通常30〜60秒前に作動します。必ず現地の警報機・信号に従ってください。踏切の位置は台湾鉄路の公式データに基づくため、実際とわずかに異なる場合があります。修正はページ下部の「問題・提案を報告」からお寄せください。',
  // 台糖五分車卡(renderSugarCard)與地圖標籤:園區名稱、所在地、介紹、班次
  '台糖五分車': '台糖の五分車',
  '五分車為園區觀光列車，班次與票價依台糖公告，出發前請先向園區確認；本圖僅標示位置，不模擬行駛': '五分車は園区内の観光列車です。運行と運賃は台糖の告知に従うため、お出かけ前に園区へご確認ください。この地図は位置のみを示し、運行はシミュレーションしていません。',
  '溪湖糖廠': '渓湖製糖工場',
  '溪湖糖業鐵道文化園區': '渓湖糖業鉄道文化園区',
  '彰化縣溪湖鎮': '彰化県渓湖鎮',
  '全台少見仍有蒸汽機車動態行駛的糖廠——1948 年比利時製的 346 號蒸汽老火車修復後不定期出勤，平時由柴油機車牽引五分車，來回約 4.3 公里。': '台湾でも数少ない、今も蒸気機関車が動態運転される製糖工場です。1948年ベルギー製の346号蒸気機関車が修復され、不定期に走ります。普段はディーゼル機関車が五分車を牽引し、往復約4.3km。',
  '假日 10–16 時固定班次（蒸汽機車另行公告）；平日 20 人以上預約': '土日祝は10〜16時に定期運行（蒸気機関車は別途告知）。平日は20人以上の予約制。',
  '蒜頭糖廠': '蒜頭製糖工場',
  '蒜頭蔗埕文化園區': '蒜頭蔗埕文化園区',
  '嘉義縣六腳鄉': '嘉義県六脚郷',
  '五分車從蔗埕一路開進故宮南院，是全台唯一直達國家級博物館的鐵道，另一線串起高鐵嘉義站——最慢的糖鐵接上最快的高鐵。': '五分車が蔗埕から故宮南院まで直通する、台湾で唯一国立博物館へ直行する鉄道です。もう1路線は高鉄嘉義駅へ。最も遅い糖業鉄道が最も速い高速鉄道につながります。',
  '假日開行故宮南院線與高鐵嘉義站線；平日 30 人以上預約（週一檢修不開行）': '土日祝は故宮南院線と高鉄嘉義駅線を運行。平日は30人以上の予約制（月曜は点検のため運休）。',
  '烏樹林': '烏樹林',
  '烏樹林休閒園區': '烏樹林レジャー園区',
  '台南市後壁區': '台南市後壁区',
  '2001 年全台最早復駛觀光五分車的糖廠；日治時期是銜接後壁、白河（關子嶺方向）、東山、新營一帶輕便鐵道的樞紐車站，所產糖曾稱「御糖」。': '2001年、台湾で最初に観光五分車を復活させた製糖工場です。日本統治時代は後壁・白河（関子嶺方面）・東山・新営一帯の軽便鉄道を結ぶ拠点駅で、ここで作られた砂糖は「御糖」と呼ばれました。',
  '週六日 9–16 時各整點一班（12 時除外）；平日 20 人以上預約': '土日は9〜16時の毎正時に1本（12時を除く）。平日は20人以上の予約制。',
  '新營糖廠': '新営製糖工場',
  '新營鐵道文化園區': '新営鉄道文化園区',
  '台南市新營區': '台南市新営区',
  '日治鹽水港製糖株式會社本社所在、台糖昔日三大總廠之一；招牌是「勝利號」老客車，還能看到台鐵與糖鐵軌道並行的共道景觀。': '日本統治時代の塩水港製糖株式会社の本社があった地で、かつての台糖三大総廠の一つです。名物は「勝利号」の古い客車で、台鉄と糖業鉄道の線路が並走する光景も見られます。',
  '假日中興站 9–16 時整點發車（12 時除外）；平日 20 人以上、3 天前預約': '土日祝は中興駅から9〜16時の毎正時に発車（12時を除く）。平日は20人以上、3日前までに予約。',
  '橋頭糖廠': '橋頭製糖工場',
  '台灣糖業博物館（橋頭糖廠）': '台湾糖業博物館（橋頭製糖工場）',
  '高雄市橋頭區': '高雄市橋頭区',
  '台灣第一座現代化機械式製糖工廠，走過百年；觀光五分車連結園區與高雄花卉農園中心，高雄捷運紅線橋頭糖廠站出站即達。': '台湾初の近代的な機械式製糖工場で、100年余りの歴史があります。観光五分車が園区と高雄花卉農園センターを結び、高雄メトロ レッドラインの橋頭製糖工場駅を出てすぐです。',
  '週六日及國定假日開行（約 10–17 時，班次以現場公告為準）；平日 30 人以上預約': '土日祝に運行（おおむね10〜17時、便は現地の案内に従ってください）。平日は30人以上の予約制。',
  // 我的最愛:下一班時刻(renderFavPanel)
  '下一班 {time}': '次の列車 {time}',
  '下一班 {time}（停駛）': '次の列車 {time}（運休）',
  // 懸賞與 GPS 校正旅程(第 13／14／15 項):出發前說明卡整句樣板、錄製列、段／站單複數
  '{n} 段': '{n}区間',
  // 靜態畫面文字(index.html 裡的原文;i18nTranslateTree 只認整句鍵)
  '校正過的': '校正済み',
  '標出我校正過的路段': '自分が校正した区間を表示',
  '錄製中': '記録中',
  '打開大字/進度條/完整品質說明': '大きな文字・進捗バー・品質の詳しい説明を開く',
  '訊號品質': '測位の品質',
  '0.0 公里': '0.0 km',
  '停止並保存這趟 GPS 校正旅程': 'このGPS校正の記録を停止して保存',
  '關閉橫幅（不中斷跟車）': 'バナーを閉じる（列車の追跡は続きます）',
  '用軌島分享你的行程': '軌島で旅程を共有',
  '你在 App 內建瀏覽器裡': 'アプリ内ブラウザで開いています',
  '用 Safari／Chrome 開啟，才能把軌島加入主畫面，下次一點就回來': 'Safari／Chromeで開くと軌島をホーム画面に追加でき、次回からワンタップで戻れます。',
  '橫放放不下特大字級的完整資訊': '横向きでは最大の文字サイズで全情報を表示できません',
  '誤點統計、提醒、車廂資訊已被裁切。轉回直式可讀完整內容。': '遅延統計・リマインダー・車両情報が途中で切れています。縦向きに戻すとすべて読めます。',
  '落釘模式進行中': 'ピン留めモード中',
  '點地圖任一處查附近火車，拖曳釘子可微調；此時點空白處不會收起面板。': '地図上のどこかをタップすると付近の列車を表示します。ピンはドラッグで微調整できます。このモードでは空白部分をタップしてもパネルは閉じません。',
  '輸入站名、車次、列車名稱，也能找地標、縣市與路線——例如「台北」「152」「鳴日號」「101」。點車站看接下來的班次，點車次直接跟著它跑。': '駅名・列車番号・列車名のほか、ランドマーク・地域・路線も入力できます（例：「台北」「152」「鳴日」「101」）。駅をタップすると次の列車を、列車番号をタップするとその列車を追跡します。',
  '介': '案',
  '省': '省',
  '切換放空視角：「跟車」跟著一班列車跑；「群車」不跟車，鏡頭停在當下列車最密的繁忙路段看群車交錯，並緩慢漂移縮放、定時換一段': '放置時の視点を切り替え：「列車追跡」は1本の列車について走ります。「列車群」は列車を追わず、いま列車が最も多い区間にカメラを置いて行き交う列車を眺め、ゆっくり移動・ズームしながら一定時間ごとに別の区間へ移ります。',
  '說明': '内容',
  '例：231 次在宜蘭站停很久沒動，實際上已經開了': '例：231列車が宜蘭駅で長く止まったまま動かないが、実際にはもう発車していた',
  '會一起送出': '一緒に送信される情報',
  '不含帳號與定位。想拿掉哪一項可以逐項關掉。': 'アカウントと位置情報は含まれません。送りたくない項目は個別にオフにできます。',
  '按下去會開啟 GitHub 的新 issue 頁面，上面的內容已經幫你填好，送出前還可以再改。需要 GitHub 帳號。issue 是公開的。': 'GitHubの新しいissueページが開き、内容は入力済みです。送信前に編集もできます。GitHubアカウントが必要で、issueは公開されます。',
  '前往 GitHub 開 issue': 'GitHubでissueを作成',
  '校正懸賞': '校正懸賞',
  '出發前': '出発前に',
  '開始錄製': '記録を開始',
  '等一下再說': 'あとで',
  '‹ 回地圖': '‹ 地図に戻る',
  '回地圖(錄製會繼續進行，不會停止)': '地図に戻る（記録は止まらずに続きます）',
  '快到你設定的時間時，軌島會發通知提醒你。通知只在你設定的班次前出現，不會有廣告或雜訊。': '設定した時刻が近づくと、軌島が通知でお知らせします。通知は設定した列車の前にだけ届き、広告や不要な通知はありません。',
  '追蹤這班車': 'この列車を追跡',
  '接下來的班次': 'この後の列車',
  '給這個位置取個名字，方便日後在「我的最愛」裡找到。不填也可以，之後仍可從最愛移除。': 'この地点に名前を付けておくと、あとで「お気に入り」から見つけやすくなります。空欄のままでもかまいません。お気に入りからはあとで削除できます。',
  // 覆寫(第 15 項):英文單複數;停站卡標題的 n 是總站數,英文改用「另外幾站」(第三參數＝其餘站數)
  '{first}等 {n} 站　停站': '{first}など{n}駅の停車',
  '{first}　停站': '{first}の停車',
  // 覆寫(第 10 項):成就提示引用的按鈕名要跟實際按鈕一致(日文按鈕是「乗車する」,英文統一彎引號)
  '按「我上車了」實際搭一趟,沿途每過一站就自動蓋一枚,比靠完乘起訖站快得多。': '「乗車する」を押して実際に乗車すると、通過する駅ごとに自動でスタンプが押されます。完乗の起点・終点駅だけに頼るより、ずっと速く集まります。',
  '只有按「我上車了」才會累積,純跟車看動畫一次都不算。來回算同一段。': '「乗車する」を押した場合のみカウントされ、アニメーションを見ているだけでは一切カウントされません。往復は同一区間として扱います。',
  // 覆寫(第 15 項):GPS 校正旅程錄的是位置軌跡不是影片,日文「録画」一律改「記録」
  '這些項目還沒有實測資料。用 App 才能接下來錄——網頁可以先看看有哪些。': 'これらの項目にはまだ実測データがありません。受け取って記録するにはアプリが必要です。ウェブ版では内容を確認できます。',
  '已經在錄了': 'すでに記録中です',
  '停止錄製': '記録を停止',
  '搭上那班車之後開始錄，到站就結束。': 'その列車に乗ったら記録を開始し、到着したら終了してください。',
  '錄到一半中斷沒關係，<b>錄到的部分照樣算</b>。': '記録が途中で中断しても問題ありません。<b>記録できた部分はそのまま有効です</b>。',
  '錄製中無法開啟收集地圖': '記録中は収集マップを開けません',
  // 護照「校正貢獻」節(buildCorrectSection)、錄製中定位失敗提示(bountySamplingFail)
  '校正貢獻': '校正への貢献',
  '懸賞板': '懸賞板',
  '還沒有校正記錄——去懸賞板看看有哪些路段缺資料。': 'まだ校正の記録はありません。懸賞板で、データが足りない区間を確認してみましょう。',
  '{date} {train} 次・{title}': '{date} {train}列車・{title}',
  '誤點車加成 <b>+{p}</b> 點': '遅延列車ボーナス <b>+{p}</b>ポイント',
  '誤點救援章 <b>{k}</b> / {n}': '遅延レスキュー <b>{k}</b> / {n}',
  '{date} {train} 次・晚 {min} 分・+{p} 點': '{date} {train}列車・{min} 分遅れ・+{p}ポイント',
  '首位校正者：<b>你</b>（{n} 段）': '最初の校正者：<b>あなた</b>（{n}区間）',
  '校正 <b>{n}</b> 段<span class="corr-sub">（其中 <b>{adopted}</b> 段已採用）</span>': '<b>{n}</b>区間を校正<span class="corr-sub">（うち<b>{adopted}</b>区間が採用済み）</span>',
  '校正停站 <b>{n}</b> 站': '<b>{n}</b>駅の停車を校正',
  '定位權限沒有開啟；請到系統設定允許軌島使用精確位置。': '位置情報の許可がオフです。システム設定で、軌島に正確な位置情報の使用を許可してください。',
  '暫時收不到定位；請讓 App 留在前景並把手機靠窗。': '現在位置を取得できません。アプリを前面に表示したまま、スマートフォンを窓際に置いてください。',
  // GPS 校正品質判定文案:data/bounty_rules.json 的 qualityText(錄製中提示 bountyTickQualityHint 與護照「校正貢獻」共用同一份繁中原文)
  '「精確位置」是關的': '「正確な位置情報」がオフです',
  '訊號被遮蔽了': '電波が遮られています',
  '手機放在包包裡或車廂中央會擋住訊號，靠窗會好很多': 'かばんの中や車両の中央では電波が遮られます。窓際に置くとずっと良くなります',
  '這段在地下，GPS 收不到': 'この区間は地下のため、GPSを受信できません',
  '這不是你的問題，我也還沒有辦法解': 'あなたの問題ではなく、今のところ解決方法もありません',
  '這段只錄到一部分': 'この区間は一部しか記録できませんでした',
  '下次從該段起點再錄一次就能補齊': '次回、区間の始点から記録し直せば補えます',
  '取樣太稀疏': '測位の間隔が粗すぎます',
  '低耗電模式會降低定位頻率，錄製期間建議先關掉': '低電力モードでは位置情報の更新頻度が下がるため、記録中はオフにすることをおすすめします',
  '這班車沒有在該站停靠': 'この列車はその駅に停車しませんでした',
  '所以停站時間沒收到；軌道段仍然有效': 'そのため停車時間は記録できませんでしたが、線路区間の記録は有効です',
  '認不出這是哪一班車': 'どの列車か特定できませんでした',
  '可能是中途換車，或班表當天有調整': '途中で乗り換えたか、当日の時刻が変更された可能性があります',
  // 使用說明中心:Android 分支(小工具名稱比照 Android 小工具挑選器與設定畫面的原生字串)與 GPS 校正旅程三節
  '桌面小工具（捷運／鐵路／雙看板）': 'ホーム画面ウィジェット（メトロ／鉄道／二面案内）',
  '不開 App 也能看捷運倒數、台鐵／高鐵發車，或把兩者放進同一張雙看板。': 'アプリを開かずにメトロのカウントダウンや台湾鉄路・高鉄の発車を確認でき、両方を1枚の二面案内にまとめることもできます。',
  '選「捷運看板」、「發車看板」或「鐵路＋捷運雙看板」，再挑要看的車站': '「メトロ到着案内」「発車案内」「鉄道＋メトロ案内」のいずれかを選び、表示する駅を選びます',
  '發車看板的起站與目的站可以選你在軌島儲存的地點；「只看這些」可依方向、車種或車次篩選': '発車案内の出発駅と目的駅には、軌島に保存した場所を選べます。「表示条件」で方向・種別・列車番号を絞り込めます',
  '班次字太小時打開「大字好讀版」——主要文字會明顯放大，並減少列數避免擠在一起': '文字が小さいときは「大きく読みやすい文字」をオンにします。主な文字がはっきり大きくなり、詰まらないよう表示行数を減らします',
  '捷運看板想看多站就多放幾張，每張選一站；選「自動（最近的站）」會跟著你移動換站': '複数の駅を見るには「メトロ到着案内」を追加し、それぞれ1駅を選びます。「自動（最寄り駅）」を選ぶと、移動に合わせて駅が切り替わります',
  '跟隨台鐵或高鐵列車時，通行證也能把下一站進度放上鎖定畫面；Android 16／Samsung 可顯示即時資訊與 Now Bar。App 收到背景或 WebView 關閉後，台鐵跟車卡仍會依官方誤點與停靠資料更新；省電模式可能延後輪詢。': '台湾鉄路や高鉄の列車を追跡しているとき、パスがあれば次の駅までの進行状況をロック画面にも表示できます。Android 16／Samsungではライブアップデートや Now Bar に表示できます。アプリがバックグラウンドに移ったりWebViewが閉じたりしても、台湾鉄路の追跡カードは公式の遅延・停車データで更新され続けます。省電力モードでは更新が遅れることがあります。',
  '在月台上等車時，把下一班倒數放上鎖定畫面的即時資訊；Samsung Android 16 可顯示在 Now Bar。': 'ホームで待つ間、次の列車のカウントダウンをロック画面のライブアップデートに表示します。Android 16のSamsung端末ではNow Barにも表示できます。',
  '在月台等某一班車時，把那一班的倒數放上鎖定畫面的即時資訊；Samsung Android 16 可顯示在 Now Bar。': '特定の列車を待つ間、その列車のカウントダウンをロック画面のライブアップデートに表示します。Android 16のSamsung端末ではNow Barにも表示できます。',
  '通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、收藏與完乘紀錄跨裝置雲端同步、行程分享、跟車配樂（音樂跟著你在看的那班車與當下時間換情境；免費的背景音樂不受影響）、匯入 Google Maps 已儲存清單、非跟車時的衛星高解析圖磚，以及 Android 16 即時資訊與 Samsung Now Bar 的跟車鎖定畫面進度。': 'パスには、台湾鉄路の過去90日の日別遅延履歴、お気に入りと完乗記録の端末間同期、旅程共有、追跡サウンドトラック（見ている列車と時刻に合わせて場面が切り替わります。無料のBGMには影響しません）、Googleマップ保存済みリストの読み込み、列車追跡中以外の高解像度衛星地図、Android 16のライブアップデートとSamsung Now Barでのロック画面追跡表示が含まれます。',
  '懸賞板：哪些路段還缺資料': '懸賞板：データが足りない区間',
  '有些路段我手上的行駛資料不夠準，缺哪一段就掛在懸賞板上，等人去搭一趟錄回來。': '走行データの精度が足りない区間があります。足りない区間は懸賞板に掲載され、誰かが乗車して記録してくれるのを待っています。',
  '打開「護照」，在「校正貢獻」那一列按「懸賞板」': '「パスポート」を開き、「校正への貢献」の行にある「懸賞板」を押します',
  '挑一段你本來就要搭的': 'もともと乗る予定の区間を選びます',
  '按下去接下來，出發前會有一張說明卡告訴你要準備什麼': '押して受け取ると、出発前に準備することを説明するカードが表示されます',
  '接下來的段 24 小時內有效，過期會放回板上給別人。看板不用 App，實際錄製要用 App。': '受け取った区間は24時間有効で、期限が過ぎると懸賞板に戻り、ほかの人が受け取れるようになります。懸賞板はアプリなしでも見られますが、実際の記録にはアプリが必要です。',
  '錄一趟校正旅程': '校正の旅程を記録する',
  '你搭車的時候順手錄一趟，我用它把那段路的位置推算修準。': '乗車のついでに記録してもらうと、その区間の列車位置の推定をより正確にできます。',
  '先在懸賞板接一段': 'まず懸賞板で区間を1つ受け取ります',
  '真的搭上那班車之後，按說明卡的「開始錄製」': 'その列車に実際に乗ったら、説明カードの「記録を開始」を押します',
  '錄製畫面上的燈號保持綠色就好——手機靠窗，別放在包包裡或車廂中央': '記録画面のランプが緑のままなら大丈夫です。スマートフォンは窓際に置き、かばんの中や車両の中央は避けてください',
  '到站按「停止錄製」': '到着したら「記録を停止」を押します',
  '燈號變橘色會直接告訴你怎麼改善；如果寫「精確位置未開」一定要去設定打開，那是唯一不修就整趟白錄的狀況。錄到一半中斷沒關係，錄到的部分照樣算。': 'ランプがオレンジになると、改善方法がその場で表示されます。「正確な位置情報がオフです」と表示されたら必ず設定でオンにしてください。直さないと記録全体が無駄になるのはこの場合だけです。途中で中断しても問題なく、記録できた部分は有効です。',
  '護照裡的校正貢獻': 'パスポートの「校正への貢献」',
  '你錄過幾段、其中有幾段真的被採用，都記在護照的「校正貢獻」。': '記録した区間の数と、そのうち実際に採用された数は、パスポートの「校正への貢献」に表示されます。',
  '找到「校正貢獻」那一列': '「校正への貢献」の行を探します',
  '上面寫「校正 N 段（其中 M 段已採用）」；只錄過停站的人，寫的是「校正停站 N 站」': '「N区間を校正（うちM区間が採用済み）」と表示されます。停車だけを記録した場合は「N駅の停車を校正」と表示されます',
});

// 2026-09-19 i18n 複審修正・第三段(fix/i18n-review-fix):英文譯文裡的全形括號(英文字串不該出現「（）」)。
// 只在檔尾追加覆寫,前面的區塊不動;內容資料(namedTrains／rollingStock／branchLines)的物件都在本檔上方定義過。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '車廂擁擠度（北捷官方）': 'Car crowding (official Taipei Metro data)',
  'Ko-fi（信用卡 / PayPal）': 'Ko-fi (credit card / PayPal)',
});
Object.assign(window.RAIL_I18N_CONTENT_DATA.en.namedTrains.mingri, { name: 'Future (including Future Dining)' });
Object.assign(window.RAIL_I18N_CONTENT_DATA.en.namedTrains.steam, { name: 'Midsummer Formosa (CT273 steam train)' });
Object.assign(window.RAIL_I18N_CONTENT_DATA.en.rollingStock.pp, { name: 'Push–pull Tze-Chiang (PP)' });
Object.assign(window.RAIL_I18N_CONTENT_DATA.en.rollingStock.local, { name: 'Local train (commuter EMU)' });
Object.assign(window.RAIL_I18N_CONTENT_DATA.en.branchLines.shalun, { section: 'Zhongzhou–Shalun (most trains continue from Tainan)' });

// 2026-09-19 i18n 複審修正・第四段(fix/i18n-review-fix):翻譯器開始翻圖片的 alt(讀屏軟體念、圖載不到時顯示),
// 補上靜態 HTML 裡唯一還沒有譯文的 alt——頁尾資料來源的 TDX 標章。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  'TDX 運輸資料流通服務標章 / Transport Data eXchange': 'TDX (Transport Data eXchange) logo',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  'TDX 運輸資料流通服務標章 / Transport Data eXchange': 'TDX 運輸データ流通サービスのロゴ / Transport Data eXchange',
});

// 2026-09-19 台鐵站點錨點修正：第一層「最近更新」真正會顯示這句，必須同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台鐵誤點更新會核對官方所在車站；過站時的小幅誤點直接校正位置，同車次重複資料也不再把較大誤點蓋掉': 'TRA delay updates now cross-check the official reported station. Small delay increases are applied immediately when a train passes a station, and duplicate rows can no longer overwrite a larger delay.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台鐵誤點更新會核對官方所在車站；過站時的小幅誤點直接校正位置，同車次重複資料也不再把較大誤點蓋掉': '台鉄の遅延更新で公式の所在駅も照合するようにしました。駅を通過した際の小さな遅延増加はすぐに位置へ反映し、重複データがより大きな遅延を上書きすることもなくなりました。',
});
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '跟車前進時，沿途建築的透視線條會持續更新，不必等列車靠站才一次出現': 'While you follow a train, building outlines along the route now keep updating instead of appearing all at once when the train stops.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '跟車前進時，沿途建築的透視線條會持續更新，不必等列車靠站才一次出現': '列車の追跡中も沿線の建物の透視線が更新され続け、停車したときにまとめて表示されることはなくなりました。',
});

// 2026-09-23 自製列車:翻譯、說明中心與更新紀錄新增的字串。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "確定要刪除「{name}」？": "Delete “{name}”?",
  "從 {station} 發車": "Departed {station}",
  "抵達 {station}": "Arrived at {station}",
  "{kind} {train} 從旁通過": "{kind} {train} passed by",
  "自製": "Custom",
  "六條股道都排滿了，先刪掉一列再排": "All six tracks are full. Delete a train first.",
  "自己排一班": "Schedule your own run",
  "捷運路線下一版開放": "Metro routes coming in a future update",
  "客車要有車頭牽引，編組組裝還沒開放": "Passenger cars need a locomotive—consist building isn't available yet",
  "你排的 {name} 要重新排：起站或訖站已經不在站點資料裡": "Your {name} needs replanning: the origin or destination station is no longer in the station data",
  "重新排": "Replan",
  "你排的 {name} 要重新排：路線資料有變動": "Your {name} needs replanning: the route data has changed",
  "你的 {name} 每天 {time} 從{from}開往{to}": "Your {name} runs every day at {time}, from {from} to {to}",
  "去看它": "Follow it",
  "你排的 {name} 要重新排：車款已經不在車庫目錄裡": "Your {name} needs replanning: this model is no longer in the garage catalog",
  "已入庫的車可以自己排一班開出去跑": "Cars you've collected can run their own scheduled service",
  "你自己排的班次，不在官方時刻表上": "The run you scheduled yourself—not on the official timetable",
  "跑起來就會記下停靠與交會": "Events appear once it's running—stops and meets.",
  "逐站時刻": "Stop-by-stop schedule",
  "事件紀錄": "Event log",
  "編輯": "Edit",
  "刪除": "Delete",
  "通過": "Pass",
  "經過 {n} 站・{km} 公里": {
    "one": "Passes {n} station · {km} km",
    "other": "Passes {n} stations · {km} km"
  },
  "中途停 {n} 站": {
    "one": "stops at {n} station along the way",
    "other": "stops at {n} stations along the way"
  },
  "中途不停站": "no stops along the way",
  "預估 {arr} 抵達・全程約 {dur} 分・{stops}": "Arrives around {arr} · about {dur} min · {stops}",
  "起訖站不能相同": "Origin and destination can't be the same",
  "這兩站之間目前找不到路線": "No route found between these two stations right now",
  "請選擇起訖站": "Choose an origin and destination",
  "這個停站方式現在不能用": "This stopping pattern isn't available right now",
  "出發時間不對": "Departure time isn't valid",
  "車款目前無法使用": "This model isn't available right now",
  "存檔失敗，請再試一次": "Couldn't save—please try again",
  "光環：開": "Halo: On",
  "光環：關": "Halo: Off",
  "大小：標準": "Size: Standard",
  "大小：大": "Size: Large",
  "大小：特大": "Size: Extra large",
  "站站停": "All stops",
  "只停大站": "Major stops only",
  "直達": "Express",
  "起站": "Origin",
  "訖站": "Destination",
  "時": "Hr",
  "分": "Min",
  "名字": "Name",
  "發車": "Depart",
  "幫它取個名字吧": "Give it a name",
  "名字最多 5 個字": "Name can be up to 5 characters",
  "編輯這班車": "Edit this run"
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "確定要刪除「{name}」？": "「{name}」を削除しますか？",
  "從 {station} 發車": "{station}を発車",
  "抵達 {station}": "{station}に到着",
  "{kind} {train} 從旁通過": "{kind} {train}が通過",
  "自製": "自作",
  "六條股道都排滿了，先刪掉一列再排": "6本の線路がすべて埋まっています。先に1編成削除してください。",
  "自己排一班": "自分でダイヤを組む",
  "捷運路線下一版開放": "地下鉄路線は次回のアップデートで対応予定",
  "客車要有車頭牽引，編組組裝還沒開放": "客車は機関車が必要です。編成の組み立てはまだ利用できません",
  "你排的 {name} 要重新排：起站或訖站已經不在站點資料裡": "「{name}」は再設定が必要です。起点または終点の駅データが見つかりません。",
  "重新排": "組み直す",
  "你排的 {name} 要重新排：路線資料有變動": "「{name}」は再設定が必要です。路線データが変更されました。",
  "你的 {name} 每天 {time} 從{from}開往{to}": "「{name}」は毎日{time}に{from}から{to}へ出発します",
  "去看它": "追いかける",
  "你排的 {name} 要重新排：車款已經不在車庫目錄裡": "「{name}」は再設定が必要です。この車両はもう車庫カタログにありません。",
  "已入庫的車可以自己排一班開出去跑": "収集済みの車両は自分でダイヤを組んで走らせられます",
  "你自己排的班次，不在官方時刻表上": "自分で組んだダイヤです。公式時刻表には載っていません",
  "跑起來就會記下停靠與交會": "走り出すとイベントが記録されます―停車やすれ違いなど。",
  "逐站時刻": "各駅の時刻",
  "事件紀錄": "イベント記録",
  "編輯": "編集",
  "刪除": "削除",
  "通過": "通過",
  "經過 {n} 站・{km} 公里": "{n}駅を経由・{km}km",
  "中途停 {n} 站": "途中{n}駅に停車",
  "中途不停站": "途中無停車",
  "預估 {arr} 抵達・全程約 {dur} 分・{stops}": "到着予定{arr}・所要約{dur}分・{stops}",
  "起訖站不能相同": "起点と終点は同じにできません",
  "這兩站之間目前找不到路線": "この2駅の間の経路が見つかりません",
  "請選擇起訖站": "起点と終点を選んでください",
  "這個停站方式現在不能用": "この停車パターンは現在選べません",
  "出發時間不對": "出発時刻が正しくありません",
  "車款目前無法使用": "この車両は現在利用できません",
  "存檔失敗，請再試一次": "保存に失敗しました。もう一度お試しください",
  "光環：開": "オーラ：オン",
  "光環：關": "オーラ：オフ",
  "大小：標準": "大きさ：標準",
  "大小：大": "大きさ：大",
  "大小：特大": "大きさ：特大",
  "站站停": "各駅停車",
  "只停大站": "主要駅のみ",
  "直達": "直行",
  "起站": "起点",
  "訖站": "終点",
  "時": "時",
  "分": "分",
  "名字": "名前",
  "發車": "発車",
  "幫它取個名字吧": "名前を付けてください",
  "名字最多 5 個字": "名前は5文字までです",
  "編輯這班車": "このダイヤを編集"
});


// 2026-09-23 自製列車:說明中心「自製列車」一節。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "自製列車": "Custom trains",
  "車庫裡已入庫的台鐵、高鐵、林鐵列車，都可以自己排一班路線、選停站方式、車牌顏色與名字，每天照那個時刻在地圖上跑——這班車是你自己排的，不在官方時刻表上。": "Any TRA, High Speed Rail, or Alishan Forest Railway train you’ve collected in the garage can run a route you schedule—pick how it stops, choose a plate color, give it a name, and it runs at the same time every day. It’s the run you scheduled yourself—not on the official timetable.",
  "「我的車庫」→ 已入庫的車款卡片上按「自己排一班」": "My garage → on a collected car’s card, tap “Schedule your own run”",
  "選起訖站、停站方式（站站停／只停大站／直達）與出發時間，取個名字": "Pick the origin and destination, how it stops (All stops / Major stops only / Express), a departure time, and a name",
  "按「發車」——車住進機務段的一股，每天照那個時刻開出去": "Tap “Depart”—it moves into a track at the depot and runs at that time every day",
  "在「軌島機務段」按「去看它」，地圖就跟著它跑，面板上會記下停靠哪些站、和哪些真車交會": "At Rail Island Depot, tap “Follow it” and the map follows the train; the panel logs which stations it stops at and which real trains it meets",
  "最多 6 列。在機務段點列車看特寫，可以親手發車、看累計里程與成就，換頭牌和車牌框": "Up to 6 trains. Tap a train at the depot for a close-up: send it by hand, check its distance and achievements, and change its headboard and plate frame",
  "台鐵、高鐵、林鐵目前開放，捷運與輕軌、純客車還不能排。跟著這班車時，面板下方可以切換光環開關與大小（標準／大／特大），方便截圖分享。號誌閉塞看不到這班車，可能會跟真車疊在一起或穿過去——這是虛構班次本來就有的限制。": "TRA, High Speed Rail, and the Alishan Forest Railway are open for now; metro, light rail, and locomotive-less passenger cars aren’t yet. While you’re following it, switch the halo on/off and its size (Standard / Large / Extra large) from the panel—handy for screenshots. Block signals can’t see this train, so it may overlap or pass through real ones; that’s just how a made-up run works.",
  "製": "DIY"
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "自製列車": "自作列車",
  "車庫裡已入庫的台鐵、高鐵、林鐵列車，都可以自己排一班路線、選停站方式、車牌顏色與名字，每天照那個時刻在地圖上跑——這班車是你自己排的，不在官方時刻表上。": "車庫に集めた台湾鉄路・台湾高速鉄道・阿里山森林鉄道の列車なら、自分でルートを決め、停車パターンとプレートの色を選んで名前を付ければ、毎日同じ時刻に地図上を走ります。自分で組んだダイヤです。公式時刻表には載っていません。",
  "「我的車庫」→ 已入庫的車款卡片上按「自己排一班」": "「マイ車庫」→ 収蔵済みの車両カードで「自分でダイヤを組む」をタップ",
  "選起訖站、停站方式（站站停／只停大站／直達）與出發時間，取個名字": "起点・終点、停車パターン（各駅停車／主要駅のみ／直行）、出発時刻を選んで名前を付ける",
  "按「發車」——車住進機務段的一股，每天照那個時刻開出去": "「発車」をタップ――機関区の線路に入り、毎日その時刻に走り出す",
  "在「軌島機務段」按「去看它」，地圖就跟著它跑，面板上會記下停靠哪些站、和哪些真車交會": "軌島機関区で「追いかける」をタップすると地図が列車を追い、どの駅に停まったか、どの実在の列車とすれ違ったかがパネルに記録される",
  "最多 6 列。在機務段點列車看特寫，可以親手發車、看累計里程與成就，換頭牌和車牌框": "最大6編成。機関区で列車をタップするとアップになり、手動発車、累計距離や実績の確認、ヘッドマークと車名板の枠の変更ができる",
  "台鐵、高鐵、林鐵目前開放，捷運與輕軌、純客車還不能排。跟著這班車時，面板下方可以切換光環開關與大小（標準／大／特大），方便截圖分享。號誌閉塞看不到這班車，可能會跟真車疊在一起或穿過去——這是虛構班次本來就有的限制。": "台湾鉄路・台湾高速鉄道・阿里山森林鉄道は今すぐ利用可能。メトロ・ライトレール、機関車のない客車はまだ組めません。追いかけている間はパネル下部でオーラのオン／オフと大きさ（標準／大／特大）を切り替えられ、スクリーンショットに便利です。閉塞信号はこの列車を認識しないため、実在の列車と重なったりすり抜けたりすることがあります――これは架空のダイヤならではの制約です。",
  "製": "製"
});

// 2026-09-23 自製列車:公開更新紀錄第一層條目。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "新增「自製列車」：車庫裡已入庫的台鐵、高鐵、林鐵列車（純客車除外），都能自己排一班路線、選停站方式、車牌顏色與名字，每天固定時間在地圖上跑一趟": "New Custom trains: any TRA, High Speed Rail, or Alishan Forest Railway train you’ve collected in the garage (except unpowered coaches) can run a route you schedule—pick how it stops, choose a plate color, give it a name, and it runs at the same time every day."
});

Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "新增「自製列車」：車庫裡已入庫的台鐵、高鐵、林鐵列車（純客車除外），都能自己排一班路線、選停站方式、車牌顏色與名字，每天固定時間在地圖上跑一趟": "「自作列車」を追加。車庫に集めた台湾鉄路・台湾高速鉄道・阿里山森林鉄道の列車（動力のない客車を除く）で、自分でルートを決め、停車パターンとプレートの色を選んで名前を付ければ、毎日同じ時刻に地図上を走ります。"
});
// 2026-09-23 捷運等車卡進站前每分鐘對時：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  'iPhone 捷運等車卡在列車進站前約 4 分鐘內，每分鐘跟官方即時資訊對一次時': 'On iPhone, the metro waiting card now re-syncs its countdown with official real-time data every minute during the last 4 minutes or so before the train arrives'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  'iPhone 捷運等車卡在列車進站前約 4 分鐘內，每分鐘跟官方即時資訊對一次時': 'iPhoneのメトロ待ちカードは、列車到着の約4分前から毎分公式のリアルタイム情報と時刻を合わせるようになりました'
});
// 2026-09-23 issue #72 打卡／路段接上帳號同步：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '成就「通勤的證明」「老通勤族」的路段次數與打卡車站，現在會跟著帳號雲端同步，換一台裝置登入不再歸零（謝謝網友回報）': 'Station check-ins and segment counts behind the "Commuter credentials" and "Veteran commuter" achievements now sync with your account, so they no longer reset to zero when you sign in on another device (thanks for the report)',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '成就「通勤的證明」「老通勤族」的路段次數與打卡車站，現在會跟著帳號雲端同步，換一台裝置登入不再歸零（謝謝網友回報）': '実績「通勤の証」「ベテラン通勤者」の区間回数とチェックイン駅がアカウントのクラウド同期に対応し、別の端末でログインしてもゼロに戻らなくなりました（ご報告ありがとうございます）',
});
// 2026-09-23 Android 台鐵發車看板班數跟著卡片高度走：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  'Android 桌面的台鐵發車看板改成卡片放得下幾班就列幾班，Samsung 手機下方不再空一截': 'The Android TRA departure board widget now lists as many trains as the card can fit, leaving no empty gap at the bottom on Samsung phones'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  'Android 桌面的台鐵發車看板改成卡片放得下幾班就列幾班，Samsung 手機下方不再空一截': 'Android のホーム画面の台鉄発車案内ウィジェットが、カードに入るだけの列車を表示するようになり、Samsung 端末で下に空白が残らなくなりました'
});
// 2026-09-23 等車卡進站軌道（iPhone＋Android 16、捷運＋台鐵）：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  'iPhone 與 Android 16 的等車卡加入進站軌道，捷運跟著官方倒數、台鐵跟著官方誤點': 'Waiting cards on iPhone and Android 16 now show an arrival track, following official countdowns for the metro and official delays for TRA'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  'iPhone 與 Android 16 的等車卡加入進站軌道，捷運跟著官方倒數、台鐵跟著官方誤點': 'iPhone と Android 16 の待ち案内カードに到着トラックを追加。メトロは公式カウントダウン、台鉄は公式の遅延に合わせて動きます'
});
// 2026-09-23 跟車每 15 秒頓一下（車站建物遮罩分片計算）；09-24 遮罩套用再減半，首層摘要換成 9/24 這句、第二層正本補上 9/24：兩層都要 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '立體地圖跟車時，沿途建築每次更新的計算量再減半': 'Following a train on the 3D map now takes half the work each time the buildings along the route are updated.',
  '改善立體列車跟隨與地形畫面的流暢度，保留完整編組、模型細節與沿軌行駛；9/23 修正跟車時約每 15 秒頓一下：建築遮擋改成分段計算、資料不再來回多搬；9/24 再把那一下的計算量減半': 'Improved 3D train following and terrain performance while preserving full formations, model detail and continuous movement along the tracks. On 9/23, fixed a brief stutter about every 15 seconds while following a train: checks for buildings blocking the view are now spread across frames, and the building data is no longer copied back and forth. On 9/24, halved the work done at that moment.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '立體地圖跟車時，沿途建築每次更新的計算量再減半': '立体地図で列車を追跡しているとき、沿線の建物を更新するたびの計算量をさらに半分にしました。',
  '改善立體列車跟隨與地形畫面的流暢度，保留完整編組、模型細節與沿軌行駛；9/23 修正跟車時約每 15 秒頓一下：建築遮擋改成分段計算、資料不再來回多搬；9/24 再把那一下的計算量減半': '編成や模型の細部、線路に沿った連続走行を保ちながら、立体列車の追従と地形表示を滑らかにしました。9/23 には列車の追跡中に約15秒ごとに画面が一瞬止まる問題を修正し、建物による遮蔽の判定を複数のフレームに分けて計算し、建物データを余分に往復させないようにしました。9/24 にはその瞬間の計算量を半分にしました。',
});
// 2026-09-23 桌面小工具「背景」設定：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '桌面小工具新增「背景」設定，可選車模、場景或素色': 'Widgets get a new Background setting: Train model, Scene, or Plain'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '桌面小工具新增「背景」設定，可選車模、場景或素色': 'ホーム画面ウィジェットに「背景」設定を追加（車両モデル・情景・無地）'
});
// 2026-09-23 跟車卡進站軌道（台鐵＋高鐵）：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台鐵、高鐵的跟車卡加入進站軌道：列車在上一站與下一站之間跑，靠站時停在站牌旁，發車才換到下一段': 'TRA and THSR follow cards now show an arrival track: the train runs between the previous and next stops, waits beside the station sign while stopped, and moves on to the next section only when it departs.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台鐵、高鐵的跟車卡加入進站軌道：列車在上一站與下一站之間跑，靠站時停在站牌旁，發車才換到下一段': '台鉄・台湾高鉄の追跡カードに到着トラックを追加。列車は前の駅と次の駅の間を走り、停車中は駅名標のそばで止まり、発車してから次の区間に切り替わります。',
});
// 2026-09-23 iPhone 捷運等車卡偶爾停住十幾分鐘（Worker 模型快取卡死）：第一層「最近更新」會顯示這句，同步補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正 iPhone 捷運等車卡偶爾十幾分鐘停住不更新': 'Fixed an issue where the iPhone metro waiting card sometimes froze for more than ten minutes without updating'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正 iPhone 捷運等車卡偶爾十幾分鐘停住不更新': 'iPhone のメトロ待ちカードが、ときどき十数分間更新されずに止まる問題を修正しました'
});
// 2026-09-23 地景＋地形時車站周圍地面殘留舊建築輪廓（地形貼圖跟著車站遮罩重畫）：兩層更新紀錄同一句，補 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '地景地圖開啟地形時，立體車站周圍的地面不再殘留舊的建築輪廓': 'With terrain on in the landscape map, old building outlines no longer linger on the ground around 3D stations.'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '地景地圖開啟地形時，立體車站周圍的地面不再殘留舊的建築輪廓': '地景マップで地形をオンにしたとき、立体駅の周りの地面に古い建物の輪郭が残らなくなりました。'
});
// 2026-09-24 臺北市公車站牌到站卡在兩小時前（Worker 抓市府 .gz 被 Cloudflare 快取 120 分鐘）：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正臺北市公車站牌的到站時間最多會卡在兩小時前、整列顯示「資料已過期」': 'Fixed Taipei City bus stop arrival times that could lag up to two hours behind, with every row showing "Data expired".',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正臺北市公車站牌的到站時間最多會卡在兩小時前、整列顯示「資料已過期」': '台北市のバス停の到着時刻が最大2時間前のまま止まり、全行が「データ期限切れ」と表示される問題を修正しました',
});
// 2026-09-24 臺北擁擠度的過期判斷從沒生效（無時區的臺北時間在 Workers 的 UTC 被解析成八小時後）：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正臺北市公車擁擠度的過期判斷：超過 3 分鐘的資料改標示過期，不再當成即時資料': 'Fixed the expiry check for Taipei City bus occupancy: data older than 3 minutes is now marked as expired instead of being shown as live.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正臺北市公車擁擠度的過期判斷：超過 3 分鐘的資料改標示過期，不再當成即時資料': '台北市のバスの混雑度の期限切れ判定を修正しました。3分を超えたデータは期限切れと表示し、リアルタイムの情報として扱いません',
});
// 2026-09-25 寶可夢30周年主題列車（每天輪替車次，照台鐵公布的班表比對）：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '認得出寶可夢30周年主題列車（9/25–12/13）：照台鐵公布的班表，當天那幾班的車牌會寫「寶可夢」、列車卡有介紹，今日亮點和搜尋「寶可夢」也找得到': 'The Pokémon 30th Anniversary Train (9/25–12/13) is now recognized: following the published TRA schedule, that day’s runs are tagged “Pokémon” on the map and introduced on their train cards, and you can also find them in Today’s highlights or by searching “Pokémon”.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '認得出寶可夢30周年主題列車（9/25–12/13）：照台鐵公布的班表，當天那幾班的車牌會寫「寶可夢」、列車卡有介紹，今日亮點和搜尋「寶可夢」也找得到': 'ポケモン30周年テーマ列車（9/25〜12/13）を見分けられるようになりました。台湾鉄路が公表したダイヤに従い、その日の該当列車は地図の車番に「ポケモン」と付き、列車カードに紹介が表示されます。今日の見どころや「ポケモン」の検索からも見つかります。',
});
// 2026-09-25 護照成就章／收集章拿掉重套時殘留的原生 title（桌面滑鼠停上去兩層提示），並讓鍵盤也能打開說明卡：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '護照成就章與收集章，滑鼠停上去只會出現說明卡，不再多跳出瀏覽器的小提示框；用鍵盤按 Tab 移到章上也會打開說明卡，收集章按 Enter 等於點一下': 'Hovering over Passport achievement badges and collection stamps now shows just the info card, without the browser’s own tooltip popping up as well. You can also Tab to a badge or stamp to open its info card, and pressing Enter on a collection stamp works like clicking it.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '護照成就章與收集章，滑鼠停上去只會出現說明卡，不再多跳出瀏覽器的小提示框；用鍵盤按 Tab 移到章上也會打開說明卡，收集章按 Enter 等於點一下': 'パスポートの実績バッジとコレクションスタンプにマウスを乗せたとき、説明カードだけが表示され、ブラウザのツールチップが重ねて出なくなりました。キーボードのTabでバッジやスタンプに移動しても説明カードが開きます。コレクションスタンプはEnterでクリックと同じ操作になります',
});
// 2026-09-25 自製列車車牌顏色改款：車牌只能選自己系統的色盤，新增色盤類別名稱與表單「車牌顏色」標籤的翻譯。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '自強': 'Tze-Chiang',
  '莒光/復興': 'Chu-Kuang / Fu-Hsing',
  '區間車': 'Local',
  '區間快': 'Local Express',
  '其他': 'Other',
  '車牌顏色': 'Plate color',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '自強': '自強号',
  '莒光/復興': '莒光号・復興号',
  '區間車': '区間車',
  '區間快': '区間快車',
  '其他': 'その他',
  '車牌顏色': 'プレートの色',
});
// 2026-09-25 iPad 橫向／手機橫放「觀看」鈕浮在畫面中間：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正 iPad 橫向和手機橫放時，「觀看」按鈕跑到畫面中間；沒開卡片時會回到右上角的按鈕列': 'Fixed the “View” button drifting to the middle of the screen on iPad in landscape and on phones turned sideways; with no card open it now sits back in the button row at the top right.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正 iPad 橫向和手機橫放時，「觀看」按鈕跑到畫面中間；沒開卡片時會回到右上角的按鈕列': 'iPad の横向きやスマートフォンを横にしたとき、「表示」ボタンが画面の中央に出てしまう問題を修正しました。カードを開いていないときは右上のボタン列に戻ります',
});
// 2026-09-25 機捷週一到週四跟上設計展疏運班表：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '機捷週一到週四也跟上台灣設計展疏運班表（9/24–10/11）：下午 4 點到晚上 8 點，機場第一航廈到環北加開區間車，南延直達車改到機場第二航廈為止': 'Taoyuan Airport MRT now follows the Taiwan Design Expo timetable on Mondays to Thursdays too (Sep 24–Oct 11): from 4 pm to 8 pm, extra shuttles run between A12 Airport Terminal 1 and A21 Huanbei, and southbound Express services end at Airport Terminal 2.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '機捷週一到週四也跟上台灣設計展疏運班表（9/24–10/11）：下午 4 點到晚上 8 點，機場第一航廈到環北加開區間車，南延直達車改到機場第二航廈為止': '桃園MRTの月〜木曜も台湾デザイン展の輸送ダイヤ（9/24〜10/11）に対応：16時〜20時は A12 空港第1ターミナル〜A21 環北間に区間臨時列車が運行し、南延直達車は空港第2ターミナル止まりに変更。',
});
// 2026-09-25 淡海輕軌假日去程改回停新市一路：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '淡海輕軌假日從紅樹林出發的車，改回每班都停新市一路：站牌也看得到往崁頂、往淡水漁人碼頭的班次（謝謝網友回報）': 'On weekends and holidays, Danhai LRT trains leaving Hongshulin stop at Xinshi 1st Rd. again, and its station board once more lists trains toward Kanding and Tamsui Fisherman’s Wharf (thanks to the rider who reported it).',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '淡海輕軌假日從紅樹林出發的車，改回每班都停新市一路：站牌也看得到往崁頂、往淡水漁人碼頭的班次（謝謝網友回報）': '淡海ライトレールの土休日、紅樹林発の列車がふたたび全便新市一路に停車するようになり、駅の発車案内にも崁頂方面・淡水漁人碼頭方面の列車が表示されます（ご報告ありがとうございました）',
});
// 2026-09-25 護照讀螢幕名稱：收集章的日期改用唸得出來的寫法（章下印的「08.12」會被唸成小數）、成就章帶上
// 達成與否（畫面上靠金章／灰章區分，讀螢幕軟體看不到顏色）。另把收集章的「點我重播」「點我去搭一班」英日文
// 改成不限觸控的說法（桌面是用滑鼠點）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '{date}收藏': 'Collected on {date}',
  '{name}（{state}）': '{name} ({state})'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '{date}收藏': '{date}に収集',
  '{name}（{state}）': '{name}（{state}）'
});
// 2026-09-25 底圖同名地名與站名疊字、跟車小卡三個小修正：第一層更新紀錄兩條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正地圖上站名旁邊又出現同名地名、字疊在一起的問題，例如竹北站旁的「竹北市」': 'Fixed a place name with the same name as a nearby station (such as “Zhubei City” next to Zhubei Station) overlapping the station label on the map.',
  '跟車小卡的三個小修正：跟車時切換語言，車種、起訖和準點率會立刻換過來；虛構 8888 在手機上的關閉鈕不再被擠到第二行；第一次跟車時「車頭鎖定：開啟」的提示不再被蓋掉最後一個字': 'Three follow card fixes: switching languages while following now updates the train type, route and on-time rate right away; the close button for Fictional 8888 no longer wraps to a second line on phones; the “Train head lock: on” tip shown the first time you follow no longer has its last character covered.'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正地圖上站名旁邊又出現同名地名、字疊在一起的問題，例如竹北站旁的「竹北市」': '地図で駅名のすぐ横に同じ名前の地名（竹北駅の横の「竹北市」など）が重なって表示される問題を修正しました',
  '跟車小卡的三個小修正：跟車時切換語言，車種、起訖和準點率會立刻換過來；虛構 8888 在手機上的關閉鈕不再被擠到第二行；第一次跟車時「車頭鎖定：開啟」的提示不再被蓋掉最後一個字': '追跡カードの小さな修正を3つ行いました。追跡中に言語を切り替えると、車種・区間・定時率がすぐに切り替わります。スマートフォンで架空 8888 を追跡したとき、閉じるボタンが2行目に押し出されなくなりました。初めて追跡したときに出る「先頭車両の固定：オン」の表示で、最後の1文字が隠れなくなりました'
});
// 2026-09-25 車庫長車名讓 iPhone 整個車庫能左右拖動：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正 iPhone 用英文或日文介面時，車庫選到名稱較長的車款，整個畫面會被左右拖動、左邊被切掉': 'Fixed My garage on iPhone in English or Japanese: choosing a train with a long name let the whole screen be dragged sideways, cutting off the left edge.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正 iPhone 用英文或日文介面時，車庫選到名稱較長的車款，整個畫面會被左右拖動、左邊被切掉': 'iPhone で英語または日本語表示のとき、マイ車庫で名前の長い車両を選ぶと画面全体が左右に動かせてしまい、左側が切れる問題を修正しました',
});
// 2026-09-25 旅程護照鍵盤往回移動被標題列蓋住：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '旅程護照用鍵盤往回移動時，被選到的章與按鈕不再被最上方的標題列蓋住': 'In the Travel passport, moving back with the keyboard no longer leaves the selected stamp or button hidden under the title bar.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '旅程護照用鍵盤往回移動時，被選到的章與按鈕不再被最上方的標題列蓋住': '旅のパスポートでキーボードを使って前の項目に戻るとき、選んだ章やボタンが上部のタイトルバーに隠れないようにしました',
});
// 2026-09-25 機捷 10/2（週五）、10/11（設計展最後一天）區間車：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '機捷 10/2（週五）與 10/11（週日）也跟上設計展疏運班表：機場第一航廈到環北的區間加班車每 15 分鐘一班，10/2 開到晚上 10 點、10/11 開到晚上 8 點': 'Taoyuan Airport MRT on Friday, Oct 2 and Sunday, Oct 11 also follows the Taiwan Design Expo timetable: extra shuttles run every 15 minutes between A12 Airport Terminal 1 and A21 Huanbei, until 10 pm on Oct 2 and until 8 pm on Oct 11.'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '機捷 10/2（週五）與 10/11（週日）也跟上設計展疏運班表：機場第一航廈到環北的區間加班車每 15 分鐘一班，10/2 開到晚上 10 點、10/11 開到晚上 8 點': '桃園MRTの10/2（金）と10/11（日）も台湾デザイン展の輸送ダイヤに対応：A12 空港第1ターミナル〜A21 環北間の区間臨時列車が15分ごとに運行、10/2は22時まで、10/11は20時まで。'
});
// 2026-09-25 高鐵左營站區改回平面：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '高鐵左營站進站那段改回平面：3D 地圖不再把站區畫成高架橋，北邊的高架照舊（謝謝網友回報）': 'The approach into Zuoying HSR Station is back at ground level: the 3D map no longer draws the station area as a viaduct, while the viaduct to the north is unchanged (thanks to the rider who reported it).',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '高鐵左營站進站那段改回平面：3D 地圖不再把站區畫成高架橋，北邊的高架照舊（謝謝網友回報）': '高鉄左営駅に入る区間を地上に戻しました。3D地図で駅構内を高架橋として描かなくなり、北側の高架はそのままです（ご報告ありがとうございました）',
});
// 2026-09-25 機捷 10/12 起改用設計展結束後的班表：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '機捷 10/12 起改用台灣設計展結束後的班表：機場第一航廈到環北的區間加班車停開，南延直達車恢復停高鐵桃園站、開到環北': 'From Oct 12, Taoyuan Airport MRT switches to its timetable for after the Taiwan Design Expo: the extra shuttles between A12 Airport Terminal 1 and A21 Huanbei stop running, and southbound Express services again stop at A18 HSR Taoyuan Station and run through to A21 Huanbei.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '機捷 10/12 起改用台灣設計展結束後的班表：機場第一航廈到環北的區間加班車停開，南延直達車恢復停高鐵桃園站、開到環北': '桃園MRTは10/12から台湾デザイン展終了後のダイヤに切り替わります：A12 空港第1ターミナル〜A21 環北間の区間臨時列車は運休となり、南延直達車は再び A18 高鉄桃園駅に停車して A21 環北まで運行します。',
});
// 2026-09-25 各面板鍵盤往回移動被標題列蓋住、iPhone 英文長站名選單讓畫面左右拖動：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '用鍵盤往回移動時，我的最愛、車站看板等面板選到的項目不再被標題列蓋住；iPhone 英文介面選到長站名時，畫面不再能左右拖動': 'Moving back with the keyboard no longer leaves the selected item hidden under the title bar in My favourites, station boards and other panels. On iPhone in English, choosing a long station name no longer lets the screen slide sideways.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '用鍵盤往回移動時，我的最愛、車站看板等面板選到的項目不再被標題列蓋住；iPhone 英文介面選到長站名時，畫面不再能左右拖動': 'キーボードで前の項目に戻るとき、お気に入りや駅案内などのパネルで選んだ項目がタイトルバーに隠れないようにしました。iPhoneの英語表示で長い駅名を選んでも、画面が左右に動かないようにしました',
});
// 2026-09-25 高捷紅線與臺北臺鐵地下化改回地面下：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '3D 地圖上臺北車站的臺鐵列車不再畫在車站屋頂上，高捷紅線地下段也不再浮在地面上；新左營臺鐵與高雄輕軌被頂高的地方回到原位': "On the 3D map, TRA trains at Taipei Main Station are no longer drawn on top of the station roof, and the Kaohsiung Metro Red Line's underground section no longer floats above ground; the spots where the TRA at Xinzuoying and the Kaohsiung Light Rail were pushed up are back at their proper height.",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '3D 地圖上臺北車站的臺鐵列車不再畫在車站屋頂上，高捷紅線地下段也不再浮在地面上；新左營臺鐵與高雄輕軌被頂高的地方回到原位': '3D地図で、台北駅の台鉄列車を駅の屋根の上に描かなくなり、高雄メトロ レッドラインの地下区間も地上に浮かなくなりました。新左営の台鉄と高雄ライトレールで持ち上がっていた箇所も元の高さに戻りました。',
});
// 2026-09-26 台鐵 10/3 改點的 14 班在 3D 沿用自己的股道：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台鐵 10/3 起有 14 班調整時刻，3D 地圖裡這些車照樣走原本的股道': '14 TRA trains get new times from Oct 3; on the 3D map they still run on their usual tracks.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台鐵 10/3 起有 14 班調整時刻，3D 地圖裡這些車照樣走原本的股道': '台鉄で10月3日から時刻が変わる14本も、3D地図ではこれまでと同じ線路を走ります',
});
// 2026-09-26 跟車卡「下一站」長站名換行顯示全名：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '跟車卡的「下一站」遇到較長的站名（例如英文介面的長榮大學、科工館）會換行顯示全名，整張卡不再能左右拖動': 'On the follow card, long names under “Next stop” (such as Chang Jung Christian University or Science And Technology Museum in English) now wrap onto the next line in full, and the card no longer slides sideways.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '跟車卡的「下一站」遇到較長的站名（例如英文介面的長榮大學、科工館）會換行顯示全名，整張卡不再能左右拖動': '追跡カードの「次の駅」に長い駅名（英語表示の長栄大学や国立科学技術博物館など）が出たときは折り返して全部表示し、カードが左右に動かないようにしました',
});
// 2026-09-26 今日台鐵動態、公車站牌、行程分享的列表列接上鍵盤與讀螢幕軟體：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '今日台鐵動態、公車站牌與行程分享的清單可以用鍵盤一列一列移過去，讀螢幕軟體也唸得出每一列；展開逐站歷程、選目的站，按 Enter 就行': 'The lists in TRA today, Bus stops and Journey sharing can now be browsed row by row with the keyboard, and screen readers read out each row. Press Enter to open a train’s stop-by-stop history or pick your destination.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '今日台鐵動態、公車站牌與行程分享的清單可以用鍵盤一列一列移過去，讀螢幕軟體也唸得出每一列；展開逐站歷程、選目的站，按 Enter 就行': '本日の台湾鉄路・バス停・旅程共有の一覧を、キーボードで1行ずつ移動できるようになり、スクリーンリーダーも各行を読み上げます。Enter キーで、列車の駅ごとの履歴を開いたり目的駅を選んだりできます。',
});
// 2026-09-26 鍵盤焦點不再掉回頁首（看板重畫、關面板、行程分享列、捷運膠囊）：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '用鍵盤操作時，車站看板自動更新、關掉面板、在行程分享選好目的站、展開或收起跟捷運時的膠囊小卡之後，選取不再跳回頁首，會留在原處或回到打開面板的按鈕': 'When using the keyboard, your selection no longer jumps back to the top of the page after the station board refreshes, a panel closes, you pick a destination in Journey sharing, or you expand or collapse the pill-sized Metro follow card. It stays where it was, or goes back to the button that opened the panel.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '用鍵盤操作時，車站看板自動更新、關掉面板、在行程分享選好目的站、展開或收起跟捷運時的膠囊小卡之後，選取不再跳回頁首，會留在原處或回到打開面板的按鈕': 'キーボード操作中、駅の発車標が自動更新されたとき、パネルを閉じたとき、旅程共有で目的駅を選んだとき、メトロ追跡中の小さくしたカードを展開・収納したときに、選択位置がページ先頭に戻らなくなりました。元の場所か、パネルを開いたボタンに戻ります。',
});
// 2026-09-26 空白鍵全站一致只做播放／暫停、面板內鍵盤焦點框不再被切掉：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '空白鍵在任何地方都是播放／暫停，不會再順便打開資料卡、展開卡片或讓鍵盤選取跳回頁首，按住也只切一次；面板邊緣與標題列按鈕的鍵盤選取框不再被切掉': 'The Space bar now always plays or pauses, wherever you press it: it no longer also opens a data card or expands a card, or sends your keyboard selection back to the top of the page, and holding it down toggles only once. Keyboard focus outlines at panel edges and on title-bar buttons are no longer cut off.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '空白鍵在任何地方都是播放／暫停，不會再順便打開資料卡、展開卡片或讓鍵盤選取跳回頁首，按住也只切一次；面板邊緣與標題列按鈕的鍵盤選取框不再被切掉': 'スペースキーはどこで押しても再生／一時停止だけになりました。データカードを開いたりカードを展開したり、キーボードの選択位置がページ先頭に戻ったりすることはなく、押し続けても切り替えは1回だけです。パネルの端やタイトルバーのボタンで、キーボードの選択枠が切れなくなりました。',
});
// 2026-09-26 跟車卡「詳細」提示列蓋住往下一項的焦點、App 附近車站卡「蓋章」鈕被卡頭蓋住、車庫聚焦頂列鈕畫面跳動：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '用鍵盤往下一項移動時，跟車卡選到的按鈕不再被底部的「詳細」提示列蓋住；App 附近車站卡往回移動時「蓋章」鈕不再被標題蓋住；車庫捲到下面再回到頂列按鈕，畫面不再往上跳': 'When moving to the next item with the keyboard, the selected button in the follow card no longer hides under the “Details” bar at the bottom. In the app, “Stamp” buttons in the nearby stations card no longer hide under the title when moving back, and returning to the top-bar buttons in My garage no longer makes the page jump.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '用鍵盤往下一項移動時，跟車卡選到的按鈕不再被底部的「詳細」提示列蓋住；App 附近車站卡往回移動時「蓋章」鈕不再被標題蓋住；車庫捲到下面再回到頂列按鈕，畫面不再往上跳': 'キーボードで次の項目へ移動するとき、追跡カードで選んだボタンが下部の「詳細」バーに隠れないようにしました。アプリの近くの駅カードで前の項目に戻るとき「スタンプ」ボタンがタイトルに隠れず、マイ車庫で下までスクロールしてから上部のボタンに戻っても画面が跳ばなくなりました。',
});
// 2026-09-26 平交道卡、落釘卡每秒重畫洗掉鍵盤焦點與按住的鈕，落釘卡班次、附近車站接上鍵盤：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '平交道卡、落釘卡用鍵盤選到的按鈕不會再每秒被洗掉，點 ✕ 或班次也不會偶爾沒反應；落釘卡的班次和 App 的附近車站能用鍵盤選到，按 Enter 就能跟車、看班次': 'On the level-crossing and pin cards, the button you reach with the keyboard no longer loses its selection every second, and tapping ✕ or a train no longer occasionally does nothing. Trains on the pin card and, in the app, nearby stations can now be reached with the keyboard: press Enter to follow a train or see upcoming trains.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '平交道卡、落釘卡用鍵盤選到的按鈕不會再每秒被洗掉，點 ✕ 或班次也不會偶爾沒反應；落釘卡的班次和 App 的附近車站能用鍵盤選到，按 Enter 就能跟車、看班次': '踏切カードとピンのカードで、キーボードで選んだボタンが毎秒の更新で外れなくなり、✕ や列車をタップしても反応しないことがなくなりました。ピンのカードの列車とアプリの「近くの駅」もキーボードで選べるようになり、Enter キーで列車を追跡したり、次の列車を見たりできます。',
});
// 2026-09-26 手機橫放時平交道卡、落釘卡、台糖卡太矮看不到內容，改坐側欄槽位：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '手機橫放時，平交道卡、落釘卡、台糖卡改成靠右整條顯示，接下來的班次不用捲就看得到（原本卡片太矮，常常一列都看不到）': 'In landscape on a phone, the level-crossing, pin and sugar railway cards now run down the right side like the station board, so upcoming trains show without scrolling (the cards used to be so short that often not even one row was visible).'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '手機橫放時，平交道卡、落釘卡、台糖卡改成靠右整條顯示，接下來的班次不用捲就看得到（原本卡片太矮，常常一列都看不到）': 'スマートフォンを横向きにしたとき、踏切カード・ピンのカード・五分車のカードを駅の発車案内と同じく右側に縦長で表示するようにしました。次の列車をスクロールせずに見られます（以前はカードが低すぎて、1行も見えないことがよくありました）。'
});
// 2026-09-26 車庫環形試跑反向改成整列掉頭、福森號栩悅號兩端觀景車頭：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '車庫環形試跑按 ⇄ 反向行駛時會整列掉頭，車頭照樣在最前面（原本頭尾兩節的車頭會轉進車廂中間）；福森號、栩悅號兩端都改成觀景車頭': 'In the garage loop track, the "Reverse direction" (⇄) button now turns the whole train around so the front car still leads (the cabs at both ends used to swing round and face into the train); the Fusen and Xuyue now show an observation cab at both ends.'
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '車庫環形試跑按 ⇄ 反向行駛時會整列掉頭，車頭照樣在最前面（原本頭尾兩節的車頭會轉進車廂中間）；福森號、栩悅號兩端都改成觀景車頭': '車庫の周回コースで ⇄（進行方向を反転）を押すと編成ごと向きを変え、先頭車が先頭のまま走るようにしました（以前は両端の車両の運転台が編成の内側を向いていました）。福森号・栩悦号は両端とも展望車の顔になりました。'
});
// 2026-09-26 切換分組不再卡住：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '切換上方分組（全台同框、台鐵、高鐵、捷運與輕軌）時，畫面不會再卡住兩三秒': 'Switching between All Taiwan, TRA, High Speed Rail and Metro & Light Rail at the top no longer freezes the screen for a few seconds',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '切換上方分組（全台同框、台鐵、高鐵、捷運與輕軌）時，畫面不會再卡住兩三秒': '上部の「台湾全体」「台湾鉄路」「台湾高速鉄道」「メトロ・ライトレール」を切り替えても、画面が数秒止まることがなくなりました',
});
// 2026-09-27 五個配樂情境新增 27 首、App 維持串流不增肥：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '跟車配樂新增南方日光、黃昏斜光、北海岸天色、花蓮山海、山海聚落共創 5 組共 27 首；App 需要時從網站串流，不會把這批新歌塞進安裝包': 'Follow-mode music adds 27 tracks across five settings: Southern Sun, Golden Hour, Northern Coast Skies, Hualien Sea and Cliffs, and Island Community Sessions. The app streams them from the website as needed instead of adding them to the download.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '跟車配樂新增南方日光、黃昏斜光、北海岸天色、花蓮山海、山海聚落共創 5 組共 27 首；App 需要時從網站串流，不會把這批新歌塞進安裝包': '追跡中のBGMに「南のひかり」「黄昏の斜光」「北海岸の空」「花蓮の山と海」「山と海の集落との共作」の5場面・27曲を追加しました。アプリは必要なときにウェブサイトから再生し、今回の新曲をダウンロード容量には加えません。',
});
// v0926o/p 的第一層更新紀錄原本只補了第二層正本；兩條精簡文案在外語介面會原樣留中文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  'iPhone 點列車後，左下資訊卡的車次與時速會排在同一條線上，不再一高一低': 'After you tap a train on iPhone, its train number and speed line up on the same baseline in the lower-left card instead of sitting at different heights.',
  '用 Safari 開別人分享的立體地圖時，列車編組、地形與立體列車開關會完整保留，不再偶爾回到自己的預設設定': 'Opening someone else’s shared 3D map in Safari now keeps the shared train formation, terrain and 3D-train settings instead of occasionally falling back to your own defaults.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  'iPhone 點列車後，左下資訊卡的車次與時速會排在同一條線上，不再一高一低': 'iPhoneで列車をタップしたとき、左下の情報カードにある列車番号と速度が上下にずれず、同じ基準線にそろうようになりました。',
  '用 Safari 開別人分享的立體地圖時，列車編組、地形與立體列車開關會完整保留，不再偶爾回到自己的預設設定': 'Safariで共有された3D地図を開いたとき、列車編成・地形・3D列車の設定をすべて引き継ぎ、ときどき自分の初期設定に戻ることがなくなりました。',
});
// 2026-09-27 面板焦點、Esc、清單鍵盤入口與桌面時鐘操作：第一層更新紀錄那條的 en/ja（第二層正本一律走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '鍵盤操作更完整：開啟面板會直接選到有名稱的關閉鈕，按 Esc 可關閉；公車搜尋、最愛車站與誤點履歷都能用 Tab 選到，桌面時鐘也能點開資料狀態': 'Keyboard access is more complete: opening a panel moves focus to its named Close button, and Escape closes it. Bus search results, favourite stations and delay history can all be reached with Tab. The desktop clock now opens Data status when clicked.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '鍵盤操作更完整：開啟面板會直接選到有名稱的關閉鈕，按 Esc 可關閉；公車搜尋、最愛車站與誤點履歷都能用 Tab 選到，桌面時鐘也能點開資料狀態': 'キーボード操作を改善しました。パネルを開くと名前のある「閉じる」ボタンに移動し、Escで閉じられます。バス停の検索結果・お気に入り駅・遅延履歴はTabで選べます。デスクトップの時計からデータ状況も開けます。',
});
// 2026-09-27 平鎮附近的誤點追車穩定維持前後關係：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台鐵誤點列車經過平鎮附近時，會穩定維持前後車順序，減少在同一股道短暫重疊的畫面': 'When delayed TRA trains pass near Pingzhen, they now keep a stable front-to-back order, reducing brief overlaps on the same track.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台鐵誤點列車經過平鎮附近時，會穩定維持前後車順序，減少在同一股道短暫重疊的畫面': '平鎮付近を通る遅延した台鉄列車が前後関係を安定して保つようになり、同じ線路上で一時的に重なって見える場面を減らしました。',
});
// 2026-09-27 Worker 共用刷新卡住後可限時結束並於下一輪恢復：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '公車到站、台鐵月台與災害監看遇到官方來源沒回應時，會在限時內結束等待並於下一輪恢復': 'When official sources stop responding, bus arrivals, TRA platform data and hazard monitoring now stop waiting within a fixed time and recover on the next refresh.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '公車到站、台鐵月台與災害監看遇到官方來源沒回應時，會在限時內結束等待並於下一輪恢復': '公式データ元から応答がない場合、バス到着情報・台鉄のホーム情報・災害監視は一定時間で待機を終え、次の更新で復旧するようになりました。',
});
// 2026-09-27 台鐵方向與站場股道分配改善：更新紀錄的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '重新整理台鐵列車的行車方向與車站股道安排，減少對向共用同一股，以及列車在站內重疊或互穿的畫面': 'Refined TRA running directions and station track assignments, reducing opposite-direction track sharing and visual overlaps or pass-throughs inside stations.',
  '依既有路網與站場圖重新整理台鐵列車的行車方向、停靠與進出股道安排，讓更多對向、同時進站、停靠或通過的列車分開使用可用股道，減少共用同一股、停在同一位置或互相穿過的畫面': 'Using the existing railway and station layouts, TRA running directions, stopping tracks and station approaches were reorganised so more opposing, arriving, stopped and passing trains use separate available tracks, reducing shared-track conflicts, overlaps and visual pass-throughs.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '重新整理台鐵列車的行車方向與車站股道安排，減少對向共用同一股，以及列車在站內重疊或互穿的畫面': '台鉄列車の進行方向と駅構内の番線割り当てを見直し、対向列車の同一線路利用や、駅構内での重なり・すり抜けを減らしました。',
  '依既有路網與站場圖重新整理台鐵列車的行車方向、停靠與進出股道安排，讓更多對向、同時進站、停靠或通過的列車分開使用可用股道，減少共用同一股、停在同一位置或互相穿過的畫面': '既存の路線網と駅構内図に基づき、台鉄列車の進行方向、停車番線、進入・退出経路を見直しました。対向列車や同時に進入・停車・通過する列車が別々の線路を使いやすくなり、同一線路の共有、重なり、すり抜けを減らしました。',
});
// 2026-09-27 建築層重裝後保留透視透明度：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '立體建築剛出現的縮放範圍內，切換亮暗外觀後會保留「透視顯示」的透明度，不再突然變得不透明': 'At the zoom level where 3D buildings first appear, switching light or dark mode now keeps the selected See-through opacity instead of making buildings suddenly more opaque.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '立體建築剛出現的縮放範圍內，切換亮暗外觀後會保留「透視顯示」的透明度，不再突然變得不透明': '立体建物が表示され始めるズーム域で明暗テーマを切り替えても、選んだ「透視」の透明度を保ち、建物が急に不透明にならないようにしました。',
});
// 2026-09-26 自製列車表單：發車時間標籤、環島順行／逆行選項、全程超過一天的提示。
// 順行＝台鐵定義的逆時針（西部南下、東部北上），逆行相反（my-train-plan.js 的 loopDirs 註解）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '每天發車時間': 'Departs daily at',
  '順行': 'Counterclockwise',
  '逆行': 'Clockwise',
  '全程超過 24 小時，換個停站方式或方向試試': 'This run would take over 24 hours. Try another stopping pattern or direction.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '每天發車時間': '毎日の発車時刻',
  '順行': '順行（反時計回り）',
  '逆行': '逆行（時計回り）',
  '全程超過 24 小時，換個停站方式或方向試試': '全行程が24時間を超えます。停車パターンか方向を変えてみてください。',
});
// 2026-09-27 北捷紅線與三鶯線改用 TDX 官方新線形：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '北捷紅線與三鶯線的軌道改用官方最新線形，列車與車站沿更新後的路線行駛': 'The Taipei Metro Red Line and the Sanying Line now use the latest official track alignments, and trains and stations follow the updated routes.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '北捷紅線與三鶯線的軌道改用官方最新線形，列車與車站沿更新後的路線行駛': '台北メトロ レッドラインと三鶯線の線路を公式の最新線形に更新し、列車と駅が新しいルートに沿って表示されるようにしました。',
});
// 2026-09-28 高雄輕軌環線：順逆行與終點分開，提示實際途經站。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '順行': 'Clockwise', '逆行': 'Counterclockwise', '經 {stations}': 'Via {stations}', '即將發車': 'Departing soon',
  '高雄輕軌發車前先在籬仔內等候，發車後沿用同一班身分；衛星位置確認屬於同一班才校正，否則依官方倒數逐站推算': 'Kaohsiung LRT trains now wait at Lizihnei before departure and keep the same trip identity after leaving. GPS positions are applied only after confirming they belong to that official trip; otherwise positions are estimated from official countdowns.',
  '修正部分台鐵長途列車的待避推估，優先利用前車原有停站時間，減少多停一次後又在站間追越的畫面': 'Improved passing estimates for some long-distance TRA trains by using the leading train’s scheduled stop, reducing unnecessary extra waits followed by overtaking between stations.',
  '高雄輕軌來車看板分開顯示順行、逆行與途經方向，不再全部只寫往籬仔內，也不會漏掉另一方向的班次': 'Kaohsiung LRT arrival boards now separate clockwise and counterclockwise services and show stops along the way, instead of labelling everything as bound for Lizihnei and hiding services in the other direction.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '順行': '時計回り', '逆行': '反時計回り', '經 {stations}': '{stations} 経由', '即將發車': 'まもなく発車',
  '高雄輕軌發車前先在籬仔內等候，發車後沿用同一班身分；衛星位置確認屬於同一班才校正，否則依官方倒數逐站推算': '高雄ライトレールは発車前に籬仔内で待機し、発車後も同じ便の識別を保ちます。GPS 位置は公式の便と同一だと確認できた場合だけ補正に使い、それ以外は公式カウントダウンから順に推定します。',
  '修正部分台鐵長途列車的待避推估，優先利用前車原有停站時間，減少多停一次後又在站間追越的畫面': '一部の台鉄長距離列車の待避推定を修正しました。先行列車の予定停車時間を優先して使い、余分な待避の後に駅間で再び追い越す表示を減らします。',
  '高雄輕軌來車看板分開顯示順行、逆行與途經方向，不再全部只寫往籬仔內，也不會漏掉另一方向的班次': '高雄ライトレールの到着案内で時計回り・反時計回りを分け、経由駅を表示します。すべてが籬仔内行きと表示されたり、反対方向の便が隠れたりしなくなりました。',
});
// 2026-09-29 首頁標題與搜尋說明（SEO）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '網頁標題與搜尋結果說明寫清楚：台鐵、高鐵、捷運即時地圖與時刻表': 'The page title and search description now say it plainly: a live map and timetables for TRA, high-speed rail and metro',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '網頁標題與搜尋結果說明寫清楚：台鐵、高鐵、捷運即時地圖與時刻表': 'ページタイトルと検索結果の説明を、台鉄・高鉄・メトロのライブ地図と時刻表だとわかる表現にしました',
});
// 2026-09-29 網頁版首次開啟固定繁中＋英日文獨立介紹頁（SEO）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '網頁版首次開啟固定顯示繁體中文；英文、日文瀏覽器會出現可一鍵切換的語言提示': 'On the web, the first visit now always opens in Traditional Chinese; English and Japanese browsers get a small one-tap language prompt',
  '網頁版第一次開啟固定顯示繁體中文，不再依瀏覽器語言自動切換；英文或日文瀏覽器會出現一個小提示，按一下就能切換語言，也能關掉不再提示（App 仍依手機語言）。另新增英文與日文的獨立介紹頁，方便外國旅客搜尋到軌島': 'On the web, the first visit now always opens in Traditional Chinese instead of switching automatically to the browser language. English and Japanese browsers see a small prompt that switches language in one tap and can be dismissed for good (the app still follows the phone language). We also added standalone English and Japanese intro pages so travellers can find Rail Island in search.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '網頁版首次開啟固定顯示繁體中文；英文、日文瀏覽器會出現可一鍵切換的語言提示': 'Web 版は初回起動を常に繁体字中国語で表示し、英語・日本語のブラウザには 1 タップで切り替えられる言語のお知らせを表示します',
  '網頁版第一次開啟固定顯示繁體中文，不再依瀏覽器語言自動切換；英文或日文瀏覽器會出現一個小提示，按一下就能切換語言，也能關掉不再提示（App 仍依手機語言）。另新增英文與日文的獨立介紹頁，方便外國旅客搜尋到軌島': 'Web 版は初回起動時にブラウザの言語へ自動で切り替えず、常に繁体字中国語で開くようにしました。英語・日本語のブラウザには、1 タップで言語を切り替えられる小さなお知らせが表示され、閉じれば二度と表示されません（アプリは従来どおり端末の言語に従います）。あわせて、海外からの旅行者が検索で見つけやすいよう、英語版・日本語版の紹介ページを追加しました。',
});
// 2026-09-29 跟車卡：Android 補畫列車、iPhone 三節車、看板追下一班立刻開卡——第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  'App 鎖定畫面跟車卡：Android 補上小列車、iPhone 改成三節車廂，從車站看板追下一班車時卡片會立刻出現': 'App lock-screen follow card: Android now shows the little train, iPhone shows three cars, and following the next train from a station board opens the card right away.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  'App 鎖定畫面跟車卡：Android 補上小列車、iPhone 改成三節車廂，從車站看板追下一班車時卡片會立刻出現': 'アプリのロック画面の追跡カード：Android でも小さな列車を表示し、iPhone は3両編成に。駅の発車案内から次の列車を追うと、カードがすぐに表示されます。',
});
// 2026-09-29 台鐵同向待避：過期提議與子跑段實測比例。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正少數台鐵列車在車站空等不存在的後車，或出站後異常慢行的問題': 'Fixed a few TRA trains waiting at stations for a following train that was not there, or crawling after departure',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正少數台鐵列車在車站空等不存在的後車，或出站後異常慢行的問題': '一部の台鉄列車が来ない後続列車を駅で待ったり、発車後に不自然に遅く走ったりする問題を修正しました',
});
// 2026-09-29 台鐵專車接力借股道（10/3 環島 6669、10/4 6509）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '10/3 環島專車這類比任何固定班次都跑得遠的台鐵專車，地圖上改沿真實股道行駛，不再整趟退回示意路線': 'Special TRA trains that run farther than any regular service, such as the 10/3 round-the-island train, now follow the real tracks on the map instead of a schematic route for the whole trip',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '10/3 環島專車這類比任何固定班次都跑得遠的台鐵專車，地圖上改沿真實股道行駛，不再整趟退回示意路線': '10/3 の環島列車のように、どの定期列車よりも長い区間を走る台鉄の臨時列車も、全区間を模式線ではなく実際の線路に沿って地図上を走るようになりました',
});
// 2026-09-29 台南地面鐵道歷史重播：App 入口、壓縮下載、全線繪製量。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台南地面鐵道歷史重播：修正 App 裡點了打不開，網頁版下載量從約 11 MB 降到約 2 MB，開啟更快、全線視角更順': 'Tainan surface railway replay: fixed it not opening in the app; the web version now downloads about 2 MB instead of about 11 MB, so it opens faster and the full-line view runs more smoothly',
  '台南地面鐵道歷史重播：修正 App 裡點了打不開；列車與站房模型改壓縮下載（內容不變），網頁版下載量從約 11 MB 降到約 2 MB，全線視角的繪製量也大幅減少': 'Tainan surface railway replay: fixed it not opening in the app; train and station models now download compressed (content unchanged), cutting the web download from about 11 MB to about 2 MB, and the full-line view draws far less',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台南地面鐵道歷史重播：修正 App 裡點了打不開，網頁版下載量從約 11 MB 降到約 2 MB，開啟更快、全線視角更順': '台南地上鉄道の歴史リプレイ：アプリで開けない問題を修正し、Web 版のダウンロード量を約 11 MB から約 2 MB に減らして、起動を速く、全線表示をなめらかにしました',
  '台南地面鐵道歷史重播：修正 App 裡點了打不開；列車與站房模型改壓縮下載（內容不變），網頁版下載量從約 11 MB 降到約 2 MB，全線視角的繪製量也大幅減少': '台南地上鉄道の歴史リプレイ：アプリで開けない問題を修正。列車と駅舎のモデルを圧縮して配信し（内容は同じ）、Web 版のダウンロード量を約 11 MB から約 2 MB に削減、全線表示の描画量も大きく減らしました',
});
// 2026-09-29 台鐵預排待避改停另一股（v0929f）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '立體地圖上台鐵列車在車站讓後車先過時，改停到旁邊的股道，後車不會再從停著的車身穿過去': 'On the 3D map, TRA trains that wait at a station for a following train to pass now pull onto another track, so the passing train no longer drives right through the waiting one',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '立體地圖上台鐵列車在車站讓後車先過時，改停到旁邊的股道，後車不會再從停著的車身穿過去': '3D マップで、台鉄の列車が駅で後続列車の通過を待つときは隣の線路に停まるようになり、後続列車が停車中の列車を突き抜けて走ることがなくなりました',
});
// 2026-09-29 底圖地名去重擴及機場標籤（v0929h）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '地圖上站名旁邊的機場名稱也不再跟站名疊在一起，例如松山機場站旁的「臺北松山機場」': 'Airport names on the map no longer overlap the station labels next to them either, such as “Taipei Songshan Airport” beside Songshan Airport Station',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '地圖上站名旁邊的機場名稱也不再跟站名疊在一起，例如松山機場站旁的「臺北松山機場」': '地図で駅名のすぐ横に出ていた空港名（松山機場駅の横の「臺北松山機場」など）も、駅名と重なって表示されなくなりました',
});
// 2026-09-29 捷運路線圖頁（SEO 階段 A）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '新增捷運路線圖頁：台北、桃園、新北、台中、高雄各線的車站、轉乘與首末班車': 'New metro map pages for Taipei, Taoyuan, New Taipei, Taichung and Kaohsiung: stations, transfers and first and last trains for every line',
  '新增捷運路線圖頁（中、英、日文）：台北、桃園機場、新北、台中、高雄各系統與每條路線的路線圖、車站與轉乘、首末班車和班距，資料來源沒有逐班時刻表的路線只列營運時段與班距；頁面可一鍵在地圖上看列車，頁尾與手機版「更多」新增「捷運路線圖」入口': 'New metro map pages in Chinese, English and Japanese for Taipei, Taoyuan Airport, New Taipei, Taichung and Kaohsiung: a route map, stations and transfers, first and last trains and headways for every line (lines with no train-by-train timetable in the data sources list only operating hours and headways). Each page has a button that opens the trains on the live map, and the footer and the mobile "More" menu have a new "Metro maps" link.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '新增捷運路線圖頁：台北、桃園、新北、台中、高雄各線的車站、轉乘與首末班車': '台北・桃園・新北・台中・高雄のメトロ路線図ページを追加しました。各路線の駅、乗り換え、始発・終電を確認できます',
  '新增捷運路線圖頁（中、英、日文）：台北、桃園機場、新北、台中、高雄各系統與每條路線的路線圖、車站與轉乘、首末班車和班距，資料來源沒有逐班時刻表的路線只列營運時段與班距；頁面可一鍵在地圖上看列車，頁尾與手機版「更多」新增「捷運路線圖」入口': '台北・桃園空港・新北・台中・高雄の各システムと各路線について、路線図、駅と乗り換え、始発・終電、運転間隔をまとめたページを中国語・英語・日本語で追加しました（データソースに列車ごとの時刻表がない路線は運行時間帯と運転間隔のみ掲載）。各ページのボタンからライブ地図の列車を開けます。ページ下部とスマートフォン版の「その他」にも「メトロ路線図」へのリンクを追加しました。',
});
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '日文版的高雄環狀輕軌改用高雄捷運官方日文路線名「ライトレール環状線」': 'The Japanese version now uses Kaohsiung MRT’s official Japanese line name for the Circular Light Rail.',
  '捷運導言更正：「北北桃」與台北捷運的地圖導言，也改成台北捷運各線（含文湖線）的列車位置與車站倒數都來自官方逐班即時資料，不再把文湖線寫成班距推算': 'Metro intro corrected: the Greater Taipei & Taoyuan and Taipei Metro map intros now also say that train positions and station countdowns on every Taipei Metro line, including the Wenhu Line, come from official per-train live data, and no longer describe the Wenhu Line as estimated from headways.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '日文版的高雄環狀輕軌改用高雄捷運官方日文路線名「ライトレール環状線」': '日本語版で、高雄のライトレールの路線名を高雄MRT公式の「ライトレール環状線」に改めました。',
  '捷運導言更正：「北北桃」與台北捷運的地圖導言，也改成台北捷運各線（含文湖線）的列車位置與車站倒數都來自官方逐班即時資料，不再把文湖線寫成班距推算': 'メトロの説明文を訂正：「台北・新北・桃園」と台北メトロの地図の説明文でも、文湖線を含む台北メトロ全路線の列車位置と駅のカウントダウンは公式の列車ごとのリアルタイム情報と記載し、文湖線を運転間隔からの推定とは書かないようにしました。',
});
// 2026-09-30 台南地面鐵道歷史重播精修：舊站房與列車真實比例、施工外罩開關、周邊建物低細節模型、自由轉向與傾斜、放大到 34 公尺。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台南地面鐵道歷史重播：舊站房與列車改用真實比例重建，周邊建築從灰色方塊改成有外牆顏色、窗戶、店面與招牌，補上香格里拉飯店的塔樓，視角可自由轉向與傾斜，最多放大到 34 公尺': 'Tainan surface railway replay: the old station building and trains are rebuilt to real proportions, nearby buildings are no longer grey boxes but have wall colours, windows, shopfronts and signs, the Shangri-La hotel tower is added, the view can be freely turned and tilted, and you can zoom in to 34 m',
  '台南地面鐵道歷史重播：舊站房與列車改用真實比例重建、施工外罩可一鍵拿掉，推拉式自強號改畫 7 月起的 E500 機車頭；周邊建築從灰色方塊改成有外牆顏色、窗戶、店面、招牌與水塔，補上香格里拉塔樓；視角可自由轉向與傾斜，最多放大到 34 公尺': 'Tainan surface railway replay: the old station building and trains are rebuilt to real proportions, the construction wrap comes off with one tap, and the push–pull Tze-Chiang now shows the E500 locomotive used since July; nearby buildings are no longer grey boxes but have wall colours, windows, shopfronts, signs and water tanks, and the Shangri-La tower is added; the view can be freely turned and tilted, and you can zoom in to 34 m',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台南地面鐵道歷史重播：舊站房與列車改用真實比例重建，周邊建築從灰色方塊改成有外牆顏色、窗戶、店面與招牌，補上香格里拉飯店的塔樓，視角可自由轉向與傾斜，最多放大到 34 公尺': '台南地上鉄道の歴史リプレイ：旧駅舎と列車を実物どおりの比率で作り直し、周辺の建物はグレーの箱から外壁の色・窓・店舗・看板のある姿になり、シャングリ・ラ ホテルのタワーを加えました。視点は自由に回転・傾斜でき、34 m まで拡大できます',
  '台南地面鐵道歷史重播：舊站房與列車改用真實比例重建、施工外罩可一鍵拿掉，推拉式自強號改畫 7 月起的 E500 機車頭；周邊建築從灰色方塊改成有外牆顏色、窗戶、店面、招牌與水塔，補上香格里拉塔樓；視角可自由轉向與傾斜，最多放大到 34 公尺': '台南地上鉄道の歴史リプレイ：旧駅舎と列車を実物どおりの比率で作り直し、工事用シートはワンタップで外せます。プッシュプル式自強号は 7 月からの E500 形機関車で描きます。周辺の建物はグレーの箱から外壁の色・窓・店舗・看板・給水タンクのある姿になり、シャングリ・ラのタワーも加えました。視点は自由に回転・傾斜でき、34 m まで拡大できます',
});
// 2026-09-30 台南地面鐵道歷史重播：馬路改成柏油路面、車道線、中央黃線、有路緣的人行道（依 OpenStreetMap 標記推的示意）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台南地面鐵道歷史重播：馬路改成柏油路面，畫上車道線、中央黃線與有路緣的人行道，放大就看得到': 'Tainan surface railway replay: roads are now asphalt with lane lines, yellow centre lines and kerbed pavements; zoom in to see them',
  '台南地面鐵道歷史重播：馬路從米白色帶子改成柏油路面，路寬依 OpenStreetMap 標的車道數推算，畫上車道線、中央黃線與有路緣的人行道（依標記推的示意）；標線放大才出現，地下道不再畫在地面上': 'Tainan surface railway replay: roads are now asphalt instead of pale strips, with widths estimated from OpenStreetMap lane counts, plus lane lines, yellow centre lines and kerbed pavements (illustrative, based on map tags); markings appear as you zoom in, and underpasses are no longer drawn at street level',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台南地面鐵道歷史重播：馬路改成柏油路面，畫上車道線、中央黃線與有路緣的人行道，放大就看得到': '台南地上鉄道の歴史リプレイ：道路をアスファルトにし、車線、黄色の中央線、縁石のある歩道を描きました（拡大すると見えます）',
  '台南地面鐵道歷史重播：馬路從米白色帶子改成柏油路面，路寬依 OpenStreetMap 標的車道數推算，畫上車道線、中央黃線與有路緣的人行道（依標記推的示意）；標線放大才出現，地下道不再畫在地面上': '台南地上鉄道の歴史リプレイ：道路を淡い色の帯からアスファルトに変更し、道幅は OpenStreetMap の車線数から推定しました。車線、黄色の中央線、縁石のある歩道を描いています（地図のタグに基づくイメージ）。区画線は拡大すると表示され、地下道は地上に描かないようにしました',
});
// 2026-09-30 台鐵／高鐵車站時刻頁（SEO 階段 B 第一批）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '車站頁加上台鐵、高鐵時刻表：台北、板橋、台中等大站，列出兩週內每一班的開車時刻與行駛日': 'Station pages now include TRA and HSR timetables: major stations such as Taipei, Banqiao and Taichung list every departure over two weeks, with the days each train runs',
  '車站頁加上台鐵、高鐵時刻表（中、英、日文）：台北、板橋、台中等 20 個大站，加上新開的高鐵苗栗、彰化、雲林站，依方向列出兩週內每一班的開車時刻與行駛日，每週更新；車站頁與捷運路線圖頁也換上軌島圖示，跟著地圖切換亮暗外觀': 'Station pages now include TRA and HSR timetables (in Chinese, English and Japanese): 20 major stations such as Taipei, Banqiao and Taichung, plus new pages for HSR Miaoli, Changhua and Yunlin, list every departure by direction over two weeks, with the days each train runs, updated weekly; station and metro map pages also get the Rail Island icon and follow the map’s light or dark appearance',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '車站頁加上台鐵、高鐵時刻表：台北、板橋、台中等大站，列出兩週內每一班的開車時刻與行駛日': '駅ページに台鉄・高鉄の時刻表を追加：台北、板橋、台中などの主要駅で、2週間分の全列車の発車時刻と運転日を掲載',
  '車站頁加上台鐵、高鐵時刻表（中、英、日文）：台北、板橋、台中等 20 個大站，加上新開的高鐵苗栗、彰化、雲林站，依方向列出兩週內每一班的開車時刻與行駛日，每週更新；車站頁與捷運路線圖頁也換上軌島圖示，跟著地圖切換亮暗外觀': '駅ページに台鉄・高鉄の時刻表を追加（中国語・英語・日本語）：台北、板橋、台中など20の主要駅と、新設の高鉄苗栗・彰化・雲林駅で、方面別に2週間分の全列車の発車時刻と運転日を掲載（毎週更新）。駅ページと路線図ページにも軌島のアイコンを付け、地図のライト／ダーク表示に合わせて切り替わります',
});
// 2026-09-30 日文環島列車終點改短寫法。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '日文介面：環島列車的終點改成簡短好懂的「台北（台湾一周）」': 'Japanese interface: the round-the-island train’s terminus now has a short, easy-to-read Japanese name',
  '日文介面與日文車站頁：環島列車的終點原本寫成很長的「台北サラウンドアイランド」，改成簡短好懂的「台北（台湾一周）」': 'Japanese interface and Japanese station pages: the round-the-island train’s terminus, previously a long katakana name, now has a short, easy-to-read Japanese name',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '日文介面：環島列車的終點改成簡短好懂的「台北（台湾一周）」': '日本語表示：環島列車の終点を短く分かりやすい「台北（台湾一周）」に変更',
  '日文介面與日文車站頁：環島列車的終點原本寫成很長的「台北サラウンドアイランド」，改成簡短好懂的「台北（台湾一周）」': '日本語表示と日本語の駅ページ：環島列車の終点を、長い「台北サラウンドアイランド」から短く分かりやすい「台北（台湾一周）」に変更',
});
// 2026-09-30 Issue #73 跟車膠囊對齊（v0930e）：第一層更新紀錄那條的 en/ja（第二層正本走 RAIL_I18N_CHANGELOG）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '跟車小卡收合成膠囊時，車次與時速不再貼在上緣，跟圓點和「結束」排在同一條線上（謝謝網友回報）': 'When the follow card is collapsed into a pill, the train number and speed no longer sit at the top edge; they now line up with the dot and the “Stop” button. Thanks to the reader who reported it.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '跟車小卡收合成膠囊時，車次與時速不再貼在上緣，跟圓點和「結束」排在同一條線上（謝謝網友回報）': '追跡カードを小さく折りたたんだとき、列車番号と速度が上端に寄らず、左の点や「終了」ボタンと同じ高さにそろうようになりました(ご報告ありがとうございます)。',
});
// 2026-09-30 車站時刻頁第二批（v0930g）：第一層與第二層更新紀錄那兩條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '車站時刻表頁擴大到全部台鐵車站：每站列出兩週內每一班的開車時刻與行駛日；瑞芳、十分、菁桐等 7 站另有英日文，車站索引依縣市分組': 'Station timetable pages now cover every TRA station, each listing every train\'s departure time and running days over two weeks. Ruifang, Shifen, Jingtong and four more stations also have English and Japanese pages, and the station index groups stations by city and county.',
  '車站時刻表頁擴大到兩週內有列車停靠的全部 239 個台鐵車站（新增 221 站，中文）：依方向列出每一班的開車時刻、終點與行駛日；瑞芳、十分、菁桐、礁溪、福隆、集集、知本另有英日文頁；車站索引依縣市列出全部台鐵車站': 'Station timetable pages now cover all 239 TRA stations with trains in the two-week data (221 new stations, in Traditional Chinese), listing every train\'s departure time, destination and running days by direction. Ruifang, Shifen, Jingtong, Jiaoxi, Fulong, Jiji and Zhiben also have English and Japanese pages, and the station index lists every TRA station by city and county.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '車站時刻表頁擴大到全部台鐵車站：每站列出兩週內每一班的開車時刻與行駛日；瑞芳、十分、菁桐等 7 站另有英日文，車站索引依縣市分組': '駅の時刻表ページを台鉄の全駅に拡大：各駅で2週間分の列車ごとの発車時刻と運転日を掲載。瑞芳・十分・菁桐など7駅は英語・日本語ページもあり、駅の索引は県市別にまとめています。',
  '車站時刻表頁擴大到兩週內有列車停靠的全部 239 個台鐵車站（新增 221 站，中文）：依方向列出每一班的開車時刻、終點與行駛日；瑞芳、十分、菁桐、礁溪、福隆、集集、知本另有英日文頁；車站索引依縣市列出全部台鐵車站': '駅の時刻表ページを、2週間のデータで列車が停車する台鉄の全239駅に拡大（新たに221駅、繁体字中国語）：方面別に列車ごとの発車時刻・行き先・運転日を掲載。瑞芳・十分・菁桐・礁渓・福隆・集集・知本は英語・日本語ページもあり、駅の索引は台鉄の全駅を県市別に載せています。',
});

// 說明中心「車站收集小工具」一節（2026-09-30）
Object.assign(window.RAIL_I18N_MESSAGES.en, {"車站收集小工具": "Station collection widget", "收": "C", "把旅程護照的「車站 N 座」放上主畫面：點陣照真實位置排成台灣鐵道網，收過的站亮起線色。": "Put the station count from your travel passport on your Home Screen. Dots placed at real locations form Taiwan's rail network, and stations you have collected light up in their line colors.", "選「車站收集」，有小、中兩種尺寸；長按小工具 →「編輯小工具」可以把範圍換成單一系統（台鐵、北捷、高捷……）": "Choose Station collection, in small or medium size. Touch and hold the widget, then Edit Widget to switch to a single system (TRA, Taipei Metro, Kaohsiung Metro…)", "鎖定畫面也放得下，顯示收集百分比與進度": "It also fits on the Lock Screen, showing your collection percentage and progress", "點小工具會打開旅程護照": "Tap the widget to open your travel passport", "數字跟旅程護照的「車站 N 座」是同一個：跟完、搭過、到訪都算。地圖上實心是搭過或到訪、空心是跟完；在 App 裡蓋章後小工具會跟著更新。這項不需要通行證。": "The number matches the station count in your travel passport: followed, travelled and visited stamps all count. On the map, solid dots are travelled or visited and hollow rings are followed. The widget updates after you collect a stamp in the app. No pass is required.", "車站收集（鎖定畫面）": "Station collection (Lock Screen)"});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"車站收集小工具": "駅コレクションウィジェット", "收": "収", "把旅程護照的「車站 N 座」放上主畫面：點陣照真實位置排成台灣鐵道網，收過的站亮起線色。": "旅のパスポートの駅数をホーム画面に。実際の位置に並んだ点が台湾の鉄道網を描き、集めた駅が路線の色で光ります。", "選「車站收集」，有小、中兩種尺寸；長按小工具 →「編輯小工具」可以把範圍換成單一系統（台鐵、北捷、高捷……）": "「駅コレクション」を選びます。サイズは小・中の2種類。ウィジェットを長押しして「ウィジェットを編集」から、1つの路線網（台鉄、台北メトロ、高雄メトロ…）に切り替えられます", "鎖定畫面也放得下，顯示收集百分比與進度": "ロック画面にも置けます。収集率と進み具合を表示します", "點小工具會打開旅程護照": "ウィジェットをタップすると旅のパスポートが開きます", "數字跟旅程護照的「車站 N 座」是同一個：跟完、搭過、到訪都算。地圖上實心是搭過或到訪、空心是跟完；在 App 裡蓋章後小工具會跟著更新。這項不需要通行證。": "数字は旅のパスポートの駅数と同じです。追跡完了・乗車済み・訪問済みのスタンプをすべて数えます。地図では塗りつぶしが乗車済みまたは訪問済み、白抜きが追跡完了です。アプリでスタンプを押すとウィジェットも更新されます。軌島パスは不要です。", "車站收集（鎖定畫面）": "駅コレクション（ロック画面）"});

// 說明中心「車站收集小工具」一節補充（2026-09-30）：Android 的範圍那一步照實際流程改寫（預設全台、之後長按小工具開設定換範圍），
// 兩個平台各補一步「蓋章」鈕。上一組裡舊的 Android 範圍那一步（「加入時可以選全台或單一系統」）的 en／ja 已拿掉。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '選「車站收集」，有小、中兩種尺寸；範圍預設是全台，之後長按小工具開啟設定，就能換成單一系統（台鐵、北捷、高捷……）': 'Choose Station collection, in small or medium size. The scope starts as all of Taiwan; later, touch and hold the widget to open its settings and switch it to a single system (TRA, Taipei Metro, Kaohsiung Metro…)',
  '小、中尺寸上有「蓋章」鈕：按一下會打開軌島，直接在附近的車站蓋章；附近有好幾座車站時，讓你選要蓋哪一座': 'The small and medium sizes have a “Stamp” button. Tap it to open Rail Island and stamp a nearby station right away; if several stations are nearby, you pick which one',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '選「車站收集」，有小、中兩種尺寸；範圍預設是全台，之後長按小工具開啟設定，就能換成單一系統（台鐵、北捷、高捷……）': '「駅コレクション」を選びます。サイズは小・中の2種類。範囲は最初は台湾全体で、あとからウィジェットを長押しして設定を開くと、1つの路線網（台鉄、台北メトロ、高雄メトロ…）に切り替えられます',
  '小、中尺寸上有「蓋章」鈕：按一下會打開軌島，直接在附近的車站蓋章；附近有好幾座車站時，讓你選要蓋哪一座': '小・中サイズには「スタンプ」ボタンがあります。タップすると軌島が開き、近くの駅でそのままスタンプできます。近くに駅が複数あるときは、スタンプする駅を選べます',
});

// 2026-10-01 雙平台車站收集小工具出貨
Object.assign(window.RAIL_I18N_MESSAGES.en, {"新增車站收集小工具：主畫面直接看收集進度與台灣鐵道點陣圖，可選全台或單一系統，按「蓋章」就能在附近車站留下紀錄": "New station collection widget: see your progress and Taiwan rail map on your Home Screen, choose all of Taiwan or one system, and tap Stamp to check in at a nearby station"});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {"新增車站收集小工具：主畫面直接看收集進度與台灣鐵道點陣圖，可選全台或單一系統，按「蓋章」就能在附近車站留下紀錄": "駅コレクションのウィジェットを追加：ホーム画面で収集状況と台湾の鉄道点描マップを確認できます。台湾全体または路線網を選び、「スタンプ」で近くの駅にチェックインできます"});
// 2026-09-30 車站時刻頁略過待通車站（v0930j）：第一層與第二層更新紀錄那兩條的 en/ja。平鎮的英日文站名官方還沒公布，譯文不寫站名，改寫「中壢〜埔心間的臨時站」。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '新車站：中壢、埔心之間的平鎮臨時站 10/3 啟用，地圖與時刻表照官方班表停靠，到站可以蓋章': 'New station: the temporary station between Zhongli (Taoyuan) and Puxin opens on 10/3. Trains stop there on the map and in timetables as officially scheduled, and you can collect its stamp on site.',
  '新增平鎮臨時站（中壢、埔心之間，10/3 啟用）：地圖、站牌與時刻表照官方班表停靠，立體列車也會在平鎮停，到站可以蓋章。官方還沒公布車站座標與英文站名，位置先依官方里程標示，公布後再更新': 'Added the temporary station between Zhongli (Taoyuan) and Puxin (opens 10/3): the map, station boards and timetables show its stops as officially scheduled, 3D trains stop there too, and you can collect its stamp on site. Its official coordinates and English name aren’t published yet, so it is placed by official track mileage for now and will be updated once they are.',
  '車站時刻表頁：平鎮臨時站要等官方公布英文站名後才會有頁面，其他車站照常每週更新': 'Station timetable pages: the new temporary station between Zhongli (Taoyuan) and Puxin won’t get a page until its official English name is published; all other stations keep updating weekly.',
  '車站時刻表頁：中壢、埔心之間的平鎮臨時站要等官方公布英文站名後才會有頁面；在那之前每週更新班表時先略過它，其他車站照常更新': 'Station timetable pages: the new temporary station between Zhongli (Taoyuan) and Puxin won’t get a page until its official English name is published; until then the weekly timetable update skips it and refreshes all other stations as usual.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '新車站：中壢、埔心之間的平鎮臨時站 10/3 啟用，地圖與時刻表照官方班表停靠，到站可以蓋章': '新駅：中壢〜埔心間の臨時駅が10/3に開業。地図と時刻表で公式ダイヤどおり停車し、駅でスタンプも押せます。',
  '新增平鎮臨時站（中壢、埔心之間，10/3 啟用）：地圖、站牌與時刻表照官方班表停靠，立體列車也會在平鎮停，到站可以蓋章。官方還沒公布車站座標與英文站名，位置先依官方里程標示，公布後再更新': '中壢〜埔心間の臨時駅を追加（10/3開業）：地図・駅の案内・時刻表で公式ダイヤどおり停車し、3D列車もこの駅に停まり、駅でスタンプを押せます。公式の駅座標と英語駅名はまだ公表されていないため、位置は当面公式のキロ程で示し、公表後に更新します。',
  '車站時刻表頁：平鎮臨時站要等官方公布英文站名後才會有頁面，其他車站照常每週更新': '駅の時刻表ページ：中壢〜埔心間の新しい臨時駅は、公式の英語駅名が公表されるまでページを作りません。ほかの駅は毎週どおり更新します。',
  '車站時刻表頁：中壢、埔心之間的平鎮臨時站要等官方公布英文站名後才會有頁面；在那之前每週更新班表時先略過它，其他車站照常更新': '駅の時刻表ページ：中壢〜埔心間の新しい臨時駅は、公式の英語駅名が公表されるまでページを作りません。それまでは毎週の時刻表更新でこの駅を見送り、ほかの駅は通常どおり更新します。',
});

// 2026-10-02 查詢分頁答案區四列上限（v1002b）：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '查詢分頁：方向多的車站，答案區固定顯示四列，其餘往下捲，更新時不會跳回頂端': 'Lookup tab: at stations with many directions, the answer area now shows four rows; scroll for the rest, and it no longer jumps back to the top when it updates',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '查詢分頁：方向多的車站，答案區固定顯示四列，其餘往下捲，更新時不會跳回頂端': '「調べる」タブ：方面の多い駅では回答欄に4行まで表示し、残りはスクロールで見られます。更新しても先頭に戻りません',
});
// 終身通行證:面板、帳號頁狀態字、續訂提醒。'未訂閱'／'訂閱中' 原本只寫在三元運算式裡,從來沒有譯文,一併補上。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '購買終身通行證': 'Buy Lifetime Pass',
  '升級為終身通行證': 'Upgrade to Lifetime Pass',
  '升級價': 'Upgrade price',
  '你買過月票或年票，可以用升級價購買終身通行證。': 'Because you’ve had a monthly or annual pass, you can get the Lifetime Pass at the upgrade price.',
  '終身通行證一次付款，不會自動續訂。「終身」指軌島持續營運的期間，不是購買人的一生。軌島若停止服務，會至少提前 90 天公告；停止服務時距購買未滿 3 年，按剩下的月數比例退費，滿 3 年則不另退費。': 'The Lifetime Pass is a one-time payment and does not auto-renew. “Lifetime” means for as long as Rail Island keeps operating, not the buyer’s lifetime. If Rail Island shuts down, this will be announced at least 90 days in advance; if the shutdown comes less than 3 years after your purchase, the remaining months will be refunded pro rata. No refund is given after 3 years.',
  '升級後，月票或年票的訂閱不會自動取消，要請你到 {store} 的訂閱設定自行取消。': 'Upgrading doesn’t cancel your monthly or annual subscription. Please cancel it yourself in {store} subscription settings.',
  '終身': 'Lifetime',
  '終身通行證已啟用': 'Lifetime Pass active',
  '你還有月票或年票的訂閱。終身通行證不會幫你取消它；如果它還會自動續訂，請到 {store} 的訂閱設定取消，以免重複扣款。': 'You still have a monthly or annual subscription. The Lifetime Pass doesn’t cancel it; if it’s set to auto-renew, cancel it in {store} subscription settings so you aren’t charged twice.',
  '前往訂閱設定': 'Open subscription settings',
  '通行證有效': 'Pass active',
  '月票、年票的自動續訂，請到當初購買的 App Store 或 Google Play 訂閱設定管理。': 'Monthly and annual passes auto-renew; manage them in the App Store or Google Play subscription settings where you bought them.',
  '購買未完成：{error}': 'Purchase not completed: {error}',
  '未訂閱': 'Not subscribed',
  '訂閱中': 'Subscribed',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '購買終身通行證': 'ライフタイムパスを購入',
  '升級為終身通行證': 'ライフタイムパスにアップグレード',
  '升級價': 'アップグレード価格',
  '你買過月票或年票，可以用升級價購買終身通行證。': '月間パスまたは年間パスを購入したことがあるので、アップグレード価格でライフタイムパスを購入できます。',
  '終身通行證一次付款，不會自動續訂。「終身」指軌島持續營運的期間，不是購買人的一生。軌島若停止服務，會至少提前 90 天公告；停止服務時距購買未滿 3 年，按剩下的月數比例退費，滿 3 年則不另退費。': 'ライフタイムパスは一回払いで、自動更新はありません。「ライフタイム」は軌島の運営が続く期間を指し、購入者の生涯ではありません。軌島がサービスを終了する場合は少なくとも90日前にお知らせし、購入から3年未満で終了したときは残りの月数に応じて返金します。3年以降の終了では返金しません。',
  '升級後，月票或年票的訂閱不會自動取消，要請你到 {store} 的訂閱設定自行取消。': 'アップグレードしても月間・年間パスのサブスクリプションは自動で解約されません。{store} のサブスクリプション設定でご自身で解約してください。',
  '終身': 'ライフタイム',
  '終身通行證已啟用': 'ライフタイムパスは有効です',
  '你還有月票或年票的訂閱。終身通行證不會幫你取消它；如果它還會自動續訂，請到 {store} 的訂閱設定取消，以免重複扣款。': '月間パスまたは年間パスのサブスクリプションが残っています。ライフタイムパスを購入しても自動では解約されません。自動更新が有効な場合は、二重に課金されないよう {store} のサブスクリプション設定で解約してください。',
  '前往訂閱設定': 'サブスクリプション設定を開く',
  '通行證有效': 'パス有効',
  '月票、年票的自動續訂，請到當初購買的 App Store 或 Google Play 訂閱設定管理。': '月間・年間パスの自動更新は、購入した App Store または Google Play のサブスクリプション設定で管理してください。',
  '購買未完成：{error}': '購入が完了しませんでした：{error}',
  '未訂閱': '未加入',
  '訂閱中': '加入中',
});

// 2026-10-03 整棟是單一模型的 3D 建築有鐵道經過時變半透明（v1003a）：第一層更新紀錄那條的 en/ja。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '立體地圖：臺北車站、中正紀念堂有鐵道經過時，整棟建築也會變半透明，看得到底下的軌道和列車': '3D map: when a rail line runs past Taipei Main Station or Chiang Kai-shek Memorial Hall, the whole building now turns translucent too, so you can see the tracks and trains below',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '立體地圖：臺北車站、中正紀念堂有鐵道經過時，整棟建築也會變半透明，看得到底下的軌道和列車': '3D地図：台北駅と中正紀念堂は、線路が通る場所で建物全体も半透明になり、下の線路や列車が見えるようになりました',
});

// 2026-10-05 捷運列車身分與台鐵通過站修復（v1005b）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正文湖線同一班車重複出現、捷運待發車誤認進站訊息，以及台鐵通過車站時的短暫跳動': 'Fixed duplicate Wenhu Line trains, departing metro trains claiming an arriving signal, and brief jumps when TRA trains pass a station',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正文湖線同一班車重複出現、捷運待發車誤認進站訊息，以及台鐵通過車站時的短暫跳動': '文湖線の列車の重複表示、出発待ちの地下鉄列車による進入情報の誤認、台鉄列車が駅を通過する際の一瞬の飛びを修正しました',
});

// 2026-10-05 淡海、安坑查詢頻率改回約每分鐘（v1005c）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '淡海、安坑倒數改為約每分鐘向官方更新一次': 'Danhai and Ankeng countdowns now refresh from the official source about once a minute',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '淡海、安坑倒數改為約每分鐘向官方更新一次': '淡海・安坑の到着予測を、公式データから約1分ごとに更新するようにしました',
});

// 2026-10-05 環狀線即時資料不再留存（v1005d）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '環狀線即時資料改為即用即丟：伺服器不再累積環狀線列車的行駛紀錄，畫車與站牌跟隨用的暫存只留近況，每晚收班後清除': 'Circular Line live data is now use-and-discard: the server no longer accumulates Circular Line train records, and the temporary data used for drawing trains and following them from station boards keeps only the latest status and is cleared every night after service ends',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '環狀線即時資料改為即用即丟：伺服器不再累積環狀線列車的行駛紀錄，畫車與站牌跟隨用的暫存只留近況，每晚收班後清除': '環状線のリアルタイムデータは使ったらすぐ捨てる方式にしました。サーバーに環状線の列車の運行記録を蓄積せず、列車の表示と駅の案内板からの追跡に使う一時データは直近の状況だけを残し、毎晩終電後に消去します',
});

// 2026-10-05 捷運小工具多站與自動選站改為免費（v1005e）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '捷運小工具的多站與「自動（最近的站）」改為所有人免費，不再需要通行證；更新到新版 App 後生效': 'Metro widgets: multiple stations and “Automatic (nearest station)” are now free for everyone, no Pass needed; takes effect once you update the app',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '捷運小工具的多站與「自動（最近的站）」改為所有人免費，不再需要通行證；更新到新版 App 後生效': 'メトロウィジェットの複数駅と「自動（最寄り駅）」が、パスなしで誰でも無料で使えるようになりました。新しいバージョンのアプリに更新すると反映されます',
});

// 2026-10-05 新北捷運即時資料改由全站集中查詢（v1005f）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '淡海、安坑、環狀線即時資料改由全站集中向官方查詢、再分送給所有人，正常情況下官方收到的查詢約每分鐘一次，不隨觀看人數與地區增加': 'Danhai, Ankeng and Circular Line live data is now fetched from the official source in one central place and shared with everyone, so under normal conditions the official site receives about one request a minute regardless of how many people are watching or where from',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '淡海、安坑、環狀線即時資料改由全站集中向官方查詢、再分送給所有人，正常情況下官方收到的查詢約每分鐘一次，不隨觀看人數與地區增加': '淡海・安坑・環状線のリアルタイムデータは、サイト全体で一か所からまとめて公式に問い合わせ、全員に配信するようにしました。通常時、公式への問い合わせは見ている人数や地域にかかわらず約1分に1回です',
});

// 2026-10-07 台鐵待避股道（v1007a）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台鐵待避：一班車停站讓另一班先走時，股道換得過去的，改成先走的車走直的正線、等待的車停進旁邊的側線': 'TRA overtaking: when one train waits at a station for another to go first, wherever the track layout allows, the train going first now runs on the straight main line and the waiting train stops on the siding beside it',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台鐵待避：一班車停站讓另一班先走時，股道換得過去的，改成先走的車走直的正線、等待的車停進旁邊的側線': '台鉄の待避：駅で停車して別の列車を先に行かせるとき、線路を切り替えられる駅では、先に行く列車がまっすぐな本線を走り、待つ列車は隣の待避線に停まるようにしました',
});

// 2026-10-07 行程分享網址改新格式（v1007b）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '行程分享的網址換成新格式，之前的連結仍可使用': 'Journey sharing links now use a new URL format; earlier links still work',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '行程分享的網址換成新格式，之前的連結仍可使用': '旅程共有のリンクを新しい形式のURLに変更しました。以前のリンクも引き続き使えます',
});

// 2026-10-07 國慶連假追加班表（v1007c）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "更新台鐵國慶連假班表，補上南迴與西部追加班次；App 連網重新開啟也能取得新班表": "Updated the TRA National Day holiday timetable with additional South Link and western line trains; the app can also get the new timetable when reopened online",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "更新台鐵國慶連假班表，補上南迴與西部追加班次；App 連網重新開啟也能取得新班表": "台鉄の国慶節連休ダイヤを更新し、南廻線と西部幹線の追加列車を反映しました。アプリもインターネットに接続して開き直すと新しいダイヤを取得できます",
});

// 2026-10-08 立體地圖拉近時地下列車整列消失（v1008a）：最近更新的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正立體地圖拉到很近時，地下路段的列車整列消失；鏡頭對準車頭或車尾時，整列車也不會再突然不見': 'Fixed trains on underground sections vanishing in the 3D map when zoomed in very close; whole trains also no longer disappear when the camera is aimed at the front or rear car',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正立體地圖拉到很近時，地下路段的列車整列消失；鏡頭對準車頭或車尾時，整列車也不會再突然不見': '立体マップで大きく拡大したとき、地下区間の列車が丸ごと消える問題を修正しました。先頭や最後尾の車両にカメラを向けても、列車が急に消えなくなりました',
});

// 2026-10-09 高捷 10/11 改跑週六時刻表（v1009a）：更新紀錄的英日文。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '高捷 10/11（週日）照官方公告改跑週六時刻表': 'Kaohsiung Metro runs its Saturday timetable on Sunday 10/11, per the official notice',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '高捷 10/11（週日）照官方公告改跑週六時刻表': '高雄MRTは公式発表に基づき、10/11（日）を土曜ダイヤで運行します',
});

// 2026-10-09 高雄輕軌閉環股道修正（v1009b）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "修正高雄輕軌籬仔內與輕軌機廠站之間的列車跳站、卡住問題，順逆行都會沿軌道連續通過": "Fixed trains jumping or getting stuck between Lizihnei and LRT Depot on Kaohsiung LRT; trains now move continuously along the tracks in both directions",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "修正高雄輕軌籬仔內與輕軌機廠站之間的列車跳站、卡住問題，順逆行都會沿軌道連續通過": "高雄ライトレールの籬仔内〜軽軌機廠間で列車が飛んだり止まったりする問題を修正しました。両方向とも線路に沿って連続して走行します",
});

// 2026-10-09 林鐵準時發車與速度分配（v1009c）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '林鐵列車恢復依班表準時出發與到站，途中依路線長度調整速度，站內往返車次也會連續銜接': 'Alishan Forest Railway trains now depart and arrive on schedule, with speeds adjusted to track lengths and continuous transitions between return services at stations',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '林鐵列車恢復依班表準時出發與到站，途中依路線長度調整速度，站內往返車次也會連續銜接': '阿里山森林鉄道の列車が時刻表どおりに発車・到着するようになりました。線路の長さに合わせて走行速度を調整し、駅での往復便も連続して表示します',
});

// 2026-10-11 台鐵預排待避跨輪重算、北捷松山新店線時刻表（v1011a）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正台鐵同向列車預排待避時，等待的車有時白等好幾分鐘、有時後車才剛通過就開出；現在都在後車通過 30 秒後才出發': 'Fixed planned overtakes on TRA: a waiting train sometimes waited several minutes for nothing, or left right after the passing train; it now departs 30 seconds after the passing train goes by',
  '北捷松山新店線時刻表更新為官方最新版本': 'Updated the Taipei Metro Songshan–Xindian Line timetable to the latest official version',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正台鐵同向列車預排待避時，等待的車有時白等好幾分鐘、有時後車才剛通過就開出；現在都在後車通過 30 秒後才出發': '台鉄の待避で、待っている列車が数分間むだに待ったり、後続列車の通過直後に発車したりする問題を修正しました。後続列車の通過から30秒後に発車します',
  '北捷松山新店線時刻表更新為官方最新版本': '台北MRT松山新店線の時刻表を公式の最新版に更新しました',
});

// 2026-10-14 跟車小卡停站時的時速與「行進中」切換時刻（v1014a）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正跟車小卡在列車還停在月台時，時速就往上跳、提早 3 秒寫「行進中」': 'Fixed the follow card showing a rising speed while the train was still at the platform, and switching to “In motion” 3 seconds before departure',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正跟車小卡在列車還停在月台時，時速就往上跳、提早 3 秒寫「行進中」': '追跡カードで、列車がまだホームに停車しているのに速度が上がり始め、発車の3秒前に「走行中」と表示される問題を修正しました',
});

// 2026-10-17 臺南鐵路地下化第一階段通車（v1017a）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '臺南鐵路地下化 10/17 通車：大橋到保安改走地下，臺南站改停地下 4 股，平面與立體地圖的軌道都跟著換': 'Tainan’s underground railway opened on 10/17: trains between Daqiao and Bao’an now run underground and stop on Tainan Station’s 4 underground tracks, on both the 2D and 3D maps',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '臺南鐵路地下化 10/17 通車：大橋到保安改走地下，臺南站改停地下 4 股，平面與立體地圖的軌道都跟著換': '台南の鉄道地下化区間が10/17に開業しました。大橋〜保安間は地下を走り、台南駅では地下ホームの4線に停車します。平面地図と立体地図の線路も切り替えました',
});

// 2026-10-17 高鐵班表每日更新沒成功時，當天稍後自動重抓（v1017b）；10-18 起官方資料是空的也先保留原班表（v1018b）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '高鐵班表每天早上的更新若沒成功，當天稍後會自動再抓；官方資料若是空的，先保留原本的班表': 'If the morning HSR timetable update fails, it retries automatically later the same day; if the official data comes back empty, the previous timetable is kept.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '高鐵班表每天早上的更新若沒成功，當天稍後會自動再抓；官方資料若是空的，先保留原本的班表': '高鉄の時刻表は、朝の更新に失敗した日も当日中に自動で取り直します。公式データが空のときは、前の時刻表をそのまま使います。',
});

// 2026-10-18 「更多」加 10/16 臺南地面鐵道最後一天的重播入口（v1018a）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '臺南地面鐵道最後一天・歷史重播': 'Tainan surface railway’s last day · Historical replay',
  '新增臺南地面鐵道最後一天（10/16）的重播：依當天實際的到站紀錄重現 226 班列車，可調時間、加速、跟車': 'Added a replay of the last day of Tainan’s surface railway (10/16): 226 trains recreated from that day’s actual arrival records, with time controls, fast-forward and train following',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '臺南地面鐵道最後一天・歷史重播': '台南の地上鉄道・最終日の運行を再生',
  '新增臺南地面鐵道最後一天（10/16）的重播：依當天實際的到站紀錄重現 226 班列車，可調時間、加速、跟車': '台南の地上鉄道の最終日（10/16）を再生できるようにしました。当日の実際の到着記録から226本の列車を再現し、時刻の変更、早送り、列車の追跡ができます',
});

// 2026-10-18 10/16 重播頁：時間軸點了畫面留在臺南站、附說明與報導連結，加「臺南發車」（v1018c）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '臺南最後一天的重播：點「最後一夜」的事件，畫面留在臺南站，附上說明與報導連結；新增「臺南發車」': 'Tainan last-day replay: tapping an event on the “Final night” timeline now keeps the view on Tainan Station and shows a note with news links; added a “Trains starting at Tainan” button',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '臺南最後一天的重播：點「最後一夜」的事件，畫面留在臺南站，附上說明與報導連結；新增「臺南發車」': '台南・地上鉄道最終日の再生：「最後の夜」の出来事を押すと、画面は台南駅のまま、説明と報道へのリンクが表示されます。「台南始発」ボタンを追加しました。',
});

// 2026-10-18 10/16 重播頁：重點車改成柔和光暈、終點標籤、同站換股與股道間距修正、車身不再重疊（v1018d）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '臺南最後一天的重播：145 與 3782 改成柔和光暈；終點在臺南、保安的班次註明終點；同站或並排的兩班車不再疊在一起': 'Tainan last-day replay: trains 145 and 3782 now have a soft glow; trains ending at Tainan or Bao’an show their terminus; trains at the same station or running side by side no longer overlap',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '臺南最後一天的重播：145 與 3782 改成柔和光暈；終點在臺南、保安的班次註明終點；同站或並排的兩班車不再疊在一起': '台南・地上鉄道最終日の再生：145列車と3782列車をやわらかな光で表示しました。台南・保安止まりの列車には終点を表示し、同じ駅に停まる列車や並んで走る列車が重ならないようにしました。',
});

// 2026-10-19 10/22 金崙、10/23 和仁預排待避改走側線（和仁 v1018e，金崙 v1019a 併進同一條）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正 10/22 金崙站、10/23 和仁站的待避：等車的列車和通過的列車，在立體地圖上不再停在同一條股道': 'Fixed the planned overtakes at Jinlun on 10/22 and Heren on 10/23: the waiting train and the passing train no longer stop on the same track in the 3D map',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正 10/22 金崙站、10/23 和仁站的待避：等車的列車和通過的列車，在立體地圖上不再停在同一條股道': '10/22の金崙駅と10/23の和仁駅での待避を修正しました。待避する列車と通過する列車が、立体地図で同じ線路に止まらないようになりました',
});

// 2026-10-19 台鐵同鍵增停／少停班沿實體股道行駛（v1019b）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '台鐵列車比平常多停或少停一站的日子（例如 9/28 的 136），立體地圖上不再退回示意線形，改沿實體股道行駛': 'On days when a TRA train stops at one more or one fewer station than usual (e.g. train 136 on 9/28), it no longer falls back to a schematic line in the 3D map and runs on the real tracks',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '台鐵列車比平常多停或少停一站的日子（例如 9/28 的 136），立體地圖上不再退回示意線形，改沿實體股道行駛': '台鐵の列車がいつもより停車駅が1駅多い・少ない日（例：9/28の136列車）も、立体地図で模式的な線に戻らず、実際の線路を走るようになりました',
});

// 自製列車通行證說明及跨系統方向翻譯。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "自製列車：把車庫裡的車排班開上地圖、取名字": "Custom trains: schedule and name a train from your garage to run on the map",
  "通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、自製列車（把車庫裡的車排班開上地圖、取名字）、收藏與完乘紀錄跨裝置雲端同步、行程分享、配樂（App 可自選歌單、指定某一首，或讓音樂跟著你在看的那班車自動換；網站的地圖依所看列車的位置與當下時間換情境；免費的背景音樂不受影響）、網站的「開列車」（所有列車直接開、開車紀錄存進帳號、自己選歌單；沒有通行證也能開全部路線）、沿線小故事換朗讀的聲音、軌道邊倒數、匯入 Google Maps 已儲存清單、非跟車時的衛星高解析圖磚、App 校正懸賞錄程的島民點數多 50%、每月的島民點數（2026 年 12 月起，登入後在當月開 App 時入帳）、AI 排行程每天可用的次數較多，以及跟車鎖定畫面（iOS 17.6 以上的鎖定畫面與動態島即時動態、Android 16 即時資訊與 Samsung Now Bar）。": "Pass features include 90 days of daily TRA delay history; custom trains (schedule and name a train from your garage to run on the map); cloud sync for favorites and completion records; journey sharing; music (in the app, pick a playlist or a specific track, or let the music follow the train you are watching; on the website’s map the soundtrack changes with the train you are watching and the time of day — the free background music is unaffected); Drive a Train on the website (every train available from the start, driving records saved to your account and your choice of playlist; every line is free without a pass); a different narration voice for Trackside stories; the Trackside countdown; importing Google Maps saved lists; high-resolution satellite tiles when not following a train; 50% more Islander Points on Calibration bounty recordings in the app; monthly Islander Points (from December 2026, credited when you open the app that month while signed in); more AI trip planner requests per day; and follow progress on the Lock Screen (Live Activities on the Lock Screen and Dynamic Island on iOS 17.6 or later, and Live Updates and the Samsung Now Bar on Android 16).",
  "需要通行證。車庫裡已入庫的台鐵、高鐵、林鐵列車，都可以自己排一班路線、選停站方式、車牌顏色與名字，每天照那個時刻在地圖上跑——這班車是你自己排的，不在官方時刻表上。": "A Pass is required. Any TRA, High Speed Rail, or Alishan Forest Railway train you’ve collected in the garage can run a route you schedule—pick how it stops, choose a plate color, give it a name, and it runs at the same time every day. It’s the run you scheduled yourself—not on the official timetable.",
  "通行證失效後，自製列車存檔會留在這台裝置，但不會上地圖，也不能新建或編輯；再次取得通行證後會恢復。": "If your Pass becomes inactive, custom-train saves stay on this device, but trains leave the map and cannot be created or edited. They return when your Pass is active again.",
  "通行證失效後，自製列車存檔會留在這台裝置，但不會上地圖，也不能新建或編輯；再次取得通行證後會恢復。台鐵、高鐵、林鐵目前開放，捷運與輕軌、純客車還不能排。跟著這班車時，面板下方可以切換光環開關與大小（標準／大／特大），方便截圖分享。號誌閉塞看不到這班車，可能會跟真車疊在一起或穿過去——這是虛構班次本來就有的限制。每列都有自己的成就，拿到的成就解鎖頭牌與車牌框，不給點數。登入同一個帳號，車隊的排班、外觀、成就與紀錄會跨裝置同步（目前只有網站版）。": "If your Pass becomes inactive, custom-train saves stay on this device, but trains leave the map and cannot be created or edited. They return when your Pass is active again.TRA, High Speed Rail, and the Alishan Forest Railway are open for now; metro, light rail, and locomotive-less passenger cars aren’t yet. While you’re following it, switch the halo on/off and its size (Standard / Large / Extra large) from the panel—handy for screenshots. Block signals can’t see this train, so it may overlap or pass through real ones; that’s just how a made-up run works. Each train has its own achievements; they unlock headboards and plate frames, not points. Sign in with the same account and your fleet’s schedules, looks, achievements and records sync across devices (website only for now).",
  "新增通行證專屬「自製列車」：把車庫已入庫的台鐵、高鐵、林鐵列車排班、取名字，每天在地圖上跑；跟車時可開關光環、調整大小，方便截圖分享": "New Pass-exclusive Custom trains: schedule and name a collected TRA, High Speed Rail or Alishan Forest Railway train to run daily on the map. Toggle and resize its halo while following it for screenshots.",
  "自製列車需要通行證；你的 {name} 存檔已保留": "Custom trains require a Pass; your save for {name} has been kept",
  "通行證專屬：已入庫的車可以自己排班上地圖": "Pass exclusive: schedule a collected train to run on the map",
  "台鐵順行": "Counterclockwise",
  "台鐵逆行": "Clockwise"
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "自製列車：把車庫裡的車排班開上地圖、取名字": "自作列車：車庫の列車にダイヤと名前を付けて地図上を走らせる",
  "通行證內容：台鐵列車的誤點履歷（回溯 90 天的逐日紀錄）、自製列車（把車庫裡的車排班開上地圖、取名字）、收藏與完乘紀錄跨裝置雲端同步、行程分享、配樂（App 可自選歌單、指定某一首，或讓音樂跟著你在看的那班車自動換；網站的地圖依所看列車的位置與當下時間換情境；免費的背景音樂不受影響）、網站的「開列車」（所有列車直接開、開車紀錄存進帳號、自己選歌單；沒有通行證也能開全部路線）、沿線小故事換朗讀的聲音、軌道邊倒數、匯入 Google Maps 已儲存清單、非跟車時的衛星高解析圖磚、App 校正懸賞錄程的島民點數多 50%、每月的島民點數（2026 年 12 月起，登入後在當月開 App 時入帳）、AI 排行程每天可用的次數較多，以及跟車鎖定畫面（iOS 17.6 以上的鎖定畫面與動態島即時動態、Android 16 即時資訊與 Samsung Now Bar）。": "パスには、台湾鉄路の過去90日の日別遅延履歴、自作列車（車庫の列車にダイヤと名前を付けて地図上を走らせる）、お気に入りと完乗記録の端末間同期、旅程共有、音楽（アプリではプレイリストや特定の曲を選んだり、見ている列車に合わせて自動で切り替えたりできます。ウェブサイトの地図では見ている列車の位置と時刻に合わせて場面が切り替わります。無料のBGMには影響しません）、ウェブサイトの「列車を運転」（すべての列車をすぐに運転、運転の記録をアカウントに保存、プレイリストの選択。パスがなくても全路線を運転できます）、沿線こぼれ話の読み上げ音声の変更、線路沿いカウントダウン、Googleマップ保存済みリストの読み込み、列車追跡中以外の高解像度衛星地図、アプリの校正懸賞の記録で得られる島民ポイントの50%増加、毎月の島民ポイント（2026年12月から。ログインした状態でその月にアプリを開いたときに付与）、AI経路検索の1日の利用回数の増加、追跡中のロック画面表示（iOS 17.6以降のロック画面／Dynamic Islandのライブアクティビティ、Android 16のライブアップデートとSamsung Now Bar）が含まれます。",
  "需要通行證。車庫裡已入庫的台鐵、高鐵、林鐵列車，都可以自己排一班路線、選停站方式、車牌顏色與名字，每天照那個時刻在地圖上跑——這班車是你自己排的，不在官方時刻表上。": "パスが必要です。車庫に集めた台湾鉄路・台湾高速鉄道・阿里山森林鉄道の列車なら、自分でルートを決め、停車パターンとプレートの色を選んで名前を付ければ、毎日同じ時刻に地図上を走ります。自分で組んだダイヤです。公式時刻表には載っていません。",
  "通行證失效後，自製列車存檔會留在這台裝置，但不會上地圖，也不能新建或編輯；再次取得通行證後會恢復。": "パスが無効になっても、自作列車の保存データはこの端末に残ります。ただし地図には表示されず、新規作成・編集もできません。パスが再び有効になると復元されます。",
  "通行證失效後，自製列車存檔會留在這台裝置，但不會上地圖，也不能新建或編輯；再次取得通行證後會恢復。台鐵、高鐵、林鐵目前開放，捷運與輕軌、純客車還不能排。跟著這班車時，面板下方可以切換光環開關與大小（標準／大／特大），方便截圖分享。號誌閉塞看不到這班車，可能會跟真車疊在一起或穿過去——這是虛構班次本來就有的限制。每列都有自己的成就，拿到的成就解鎖頭牌與車牌框，不給點數。登入同一個帳號，車隊的排班、外觀、成就與紀錄會跨裝置同步（目前只有網站版）。": "パスが無効になっても、自作列車の保存データはこの端末に残ります。ただし地図には表示されず、新規作成・編集もできません。パスが再び有効になると復元されます。台湾鉄路・台湾高速鉄道・阿里山森林鉄道は今すぐ利用可能。メトロ・ライトレール、機関車のない客車はまだ組めません。追いかけている間はパネル下部でオーラのオン／オフと大きさ（標準／大／特大）を切り替えられ、スクリーンショットに便利です。閉塞信号はこの列車を認識しないため、実在の列車と重なったりすり抜けたりすることがあります――これは架空のダイヤならではの制約です。列車ごとに実績があり、獲得するとヘッドマークと車名板の枠が解放されます（ポイントは付きません）。同じアカウントでログインすると、車両のダイヤ、外観、実績、記録が端末間で同期されます（現在はWebサイトのみ）。",
  "新增通行證專屬「自製列車」：把車庫已入庫的台鐵、高鐵、林鐵列車排班、取名字，每天在地圖上跑；跟車時可開關光環、調整大小，方便截圖分享": "パス限定の「自作列車」を追加。車庫に集めた台湾鉄路・台湾高速鉄道・阿里山森林鉄道の列車にダイヤと名前を付け、毎日地図上を走らせます。追跡中はスクリーンショット用に光輪の表示と大きさを調整できます。",
  "自製列車需要通行證；你的 {name} 存檔已保留": "自作列車にはパスが必要です。{name} の保存データは残っています",
  "通行證專屬：已入庫的車可以自己排班上地圖": "パス限定：車庫に集めた列車にダイヤを付けて地図上を走らせる",
  "台鐵順行": "順行（反時計回り）",
  "台鐵逆行": "逆行（時計回り）"
});
// 2026-10-20 自製列車表單：起訖站點了就列出站名清單。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "常用大站": "Major stations",
  "起訖對調": "Swap",
  "輸入站名，或從清單選": "Type a station, or pick from the list"
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "常用大站": "主要駅",
  "起訖對調": "発着を入れ替え",
  "輸入站名，或從清單選": "駅名を入力、または一覧から選択"
});

(() => { const messages = window.RAIL_I18N_MESSAGES;
  Object.assign(messages.en, {
    '查閱各系統公告與來源': 'View operator notices and sources',
    '新增颱風期間全台鐵道營運提醒與官方來源，明確標示停駛、調整班距及待確認資訊；地圖有車不代表實際開行；開啟颱風公告時跟車卡暫時隱藏': 'Added typhoon rail service notices and official sources across Taiwan, distinguishing suspensions, changed headways and unconfirmed plans. A train on the map does not guarantee service. Follow cards temporarily hide while reading full typhoon notices.',
  });
  Object.assign(messages.ja, {
    '查閱各系統公告與來源': '各運行会社のお知らせと出典を見る',
    '新增颱風期間全台鐵道營運提醒與官方來源，明確標示停駛、調整班距及待確認資訊；地圖有車不代表實際開行；開啟颱風公告時跟車卡暫時隱藏': '台風時の台湾各地の運行案内と公式情報へのリンクを追加。運休、運転間隔の変更、未確認の情報を区別します。地図上の列車表示は実際の運行を保証しません。台風の案内を開く間は追跡カードを一時的に非表示にします。',
  });

})();

// 颱風公告的常駐橫幅標題也是介面文字，完整原文仍在公告詳情與來源頁。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '薔琵颱風｜10/23 台鐵對號列車、阿里山林鐵停駛': 'Typhoon Champi · Oct 23: TRA reserved-seat and Alishan Forest Railway services suspended',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '薔琵颱風｜10/23 台鐵對號列車、阿里山林鐵停駛': '台風による10/23の運休：台湾鉄道の指定席列車・阿里山林業鉄道',
});

// 已安裝 App 透過既有公告端點取得各系統摘要，避免整份全台彙整重複三次。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '修正 App 颱風資訊整份重複顯示，改為各系統公告；補上新北環狀線、三鶯線 10/23 約 15 分鐘班距，淡海與安坑仍待確認': 'Fixed repeated full typhoon bulletins in the app with separate operator notices. Added about 15-minute headways on the Circular and Sanying lines for Oct 23; Danhai and Ankeng plans remain unconfirmed.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '修正 App 颱風資訊整份重複顯示，改為各系統公告；補上新北環狀線、三鶯線 10/23 約 15 分鐘班距，淡海與安坑仍待確認': 'アプリで台風情報の全文が重複する問題を修正し、各運行会社の案内に分けました。環状線・三鶯線の10月23日の約15分間隔運転を追記。淡海・安坑の計画は未確認です。',
});
// 路段懸賞網頁端：護照點數列、收滿的懸賞卡、錄程只在 App（v3 起籌碼改為點數）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '島民點數': 'Islander Points',
  '登入後看得到島民點數': 'Sign in to see your Islander Points',
  '下一座場景要 <b>{n}</b> 點，到車庫兌換': {
    one: 'Next scene costs <b>{n}</b> point — redeem it in the garage',
    other: 'Next scene costs <b>{n}</b> points — redeem it in the garage',
  },
  '雲端搭乘 <b>{rides}</b> 次・每天一次 <b>{n}</b> 點': {
    one: 'Cloud rides <b>{rides}</b> · <b>{n}</b> point for one ride a day',
    other: 'Cloud rides <b>{rides}</b> · <b>{n}</b> points for one ride a day',
  },
  '錄程每天最多 <b>{n}</b> 點': {
    one: 'Recording earns up to <b>{n}</b> point a day',
    other: 'Recording earns up to <b>{n}</b> points a day',
  },
  '已收滿，照樣可以錄程拿島民點數': 'Fully covered — you can still record a trip and earn Islander Points',
  '錄程要用軌島 App。網頁可以看懸賞板與自己的島民點數': 'Recording a trip needs the Rail Island app. The website lets you view the bounty board and your own Islander Points.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '島民點數': '島民ポイント',
  '登入後看得到島民點數': 'ログインすると島民ポイントが表示されます',
  '下一座場景要 <b>{n}</b> 點，到車庫兌換': '次の情景の解放に <b>{n}</b> ポイント（車庫で交換できます）',
  '雲端搭乘 <b>{rides}</b> 次・每天一次 <b>{n}</b> 點': 'クラウド乗車 <b>{rides}</b> 回・1日1回 <b>{n}</b> ポイント',
  '錄程每天最多 <b>{n}</b> 點': '記録で獲得できるのは 1 日最大 <b>{n}</b> ポイント',
  '已收滿，照樣可以錄程拿島民點數': '収集済みですが、旅程を記録すれば島民ポイントがもらえます',
  '錄程要用軌島 App。網頁可以看懸賞板與自己的島民點數': '旅程の記録には軌島アプリが必要です。ウェブサイトでは懸賞板とご自身の島民ポイントを確認できます。',
});
// 路段懸賞網頁端：獎勵的說法（v3 起是點數）。看板卡片標記、出發前說明、錄程列、接下時的提示與三處承諾句。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '島民點數 ×{n}': 'Islander Points ×{n}',
  '示範資料，僅供確認設計：這裡的路段都是假的，接下來也不會真的錄。': 'Demo data, for design review only: the segments here are fake, and nothing will actually be recorded.',
  '接一張、搭那班車時開錄，把沿途的速度剖面測出來。全部免費，合格的一趟照沿線里程得到島民點數，每天有上限。': 'Claim one, and record while riding that train to capture the speed profile along the way. It’s completely free, and a qualifying trip earns Islander Points by the distance recorded, up to a daily limit.',
  '這段你已經接下了，還沒過期': 'You’ve already claimed this segment, and it hasn’t expired yet',
  '（示範）接下了・24 小時內有效': '(Demo) Claimed · valid for 24 hours',
  '已在伺服器接下，但這台裝置存不下來（可能是儲存空間滿了或無痕模式）——重新整理後認領不會留著': 'Claimed on the server, but this device couldn’t save it (storage may be full, or you’re in private browsing) — the claim won’t persist after you refresh',
  '接下了・24 小時內有效': 'Claimed · valid for 24 hours',
  '錄 {title}（{line}・{slot}・{unit}）。': 'Record {title} ({line} · {slot} · {unit}).',
  '錄 {title}（{line}，{unit}{dur}）。': 'Record {title} ({line}, {unit}{dur}).',
  '合格的一趟照沿線里程給點，1 公里 <b>{n}</b> 點。': {
    one: 'A qualifying trip earns points by distance: <b>{n}</b> point per km.',
    other: 'A qualifying trip earns points by distance: <b>{n}</b> points per km.',
  },
  '這條線的島民點數 ×<b>{n}</b>。': 'Islander Points are ×<b>{n}</b> on this line.',
  '每天最多 <b>{n}</b> 點。': {
    one: 'Up to <b>{n}</b> point a day.',
    other: 'Up to <b>{n}</b> points a day.',
  },
  '接下的卡 <b>24 小時內有效</b>。': 'A claimed card is <b>valid for 24 hours</b>.',
  '<b>即使這次的資料不能用，只要錄得夠完整，校正者章還是你的。</b>我會告訴你是什麼原因、下次怎麼改善。': '<b>Even if this data can’t be used, the calibrator stamp is still yours as long as you recorded enough of it.</b> I’ll tell you why and how to do better next time.',
  '錄得夠完整就有校正者章，<b>即使資料不能用，章還是你的</b>。': 'Record enough of a trip to earn the calibrator stamp — <b>even if the data can’t be used, the stamp is still yours</b>.',
  '兩個數字不一樣是正常的——訊號不好的那幾趟資料用不上，但只要錄得夠完整，校正者章還是你的，而且我會寫出是什麼原因、下次怎麼改善。某段如果是你第一個錄回來的，會標「首位校正者」。': 'It’s normal for the two numbers to differ: data from trips with a poor signal can’t be used, but as long as you recorded enough of the trip you keep the calibrator stamp, and I tell you why and how to do better next time. If you were the first to record a segment, it’s marked “First calibrator”.',
  '{segs} <span id="recUnitWord">段</span>已覆蓋': '<span id="recUnitWord">Segments</span> covered: {segs}',
  '{segs} <span id="recUnitWord">站</span>已覆蓋': '<span id="recUnitWord">Stations</span> covered: {segs}',
  '要錄程，請先把軌島 App 更新到最新版': 'To record a trip, please update the Rail Island app to the latest version.',
  '合格的一趟要同時做到：同一班車從頭錄到尾至少 <b>{time}</b>、沿線至少移動 <b>{dist}</b>、資料能用。一班車最多算一趟。': 'A qualifying trip needs all of these: you record the same train for at least <b>{time}</b> from start to finish, you travel at least <b>{dist}</b> along the line, and the data is usable. One train counts as one trip at most.',
  '沒達到門檻，能用的資料照樣拿來校正，只是沒有島民點數。': 'If a trip falls short, its usable data still goes into calibration; it just earns no Islander Points.',
  '這些項目還沒有實測資料。這一版還不能接，要更新到最新版的軌島 App 才能接下來錄——現在可以先看看有哪些。': 'These items don’t have real measurement data yet. This version can’t claim them — update the Rail Island app to the latest version to claim and record. For now, you can browse what’s available.',
  '要更新 App 才能接': 'Update the app to claim',
  '這一版的軌島 App 還不能錄程，要更新到最新版才行。': 'This version of the Rail Island app can’t record trips yet — update to the latest version to record.',
  '已收滿。這一版的軌島 App 還不能錄程，要更新到最新版才行。': 'Fully covered. This version of the Rail Island app can’t record trips yet — update to the latest version to record.',
  '兩個數字不一樣是正常的：前面是你校正的段數，括號裡是資料夠好、真的被採用的段數。訊號不好的那幾趟資料用不上，所以採用的會少一些。': "It’s normal for the two numbers to differ: the first is the number of segments you calibrated, and the one in parentheses is how many had good enough data to be adopted. Data from trips with a poor signal can’t be used, so fewer get adopted.",
  '這一版的軌島 App 還不能接下來錄，要更新到最新版才行；懸賞板現在可以先看。': 'This version of the Rail Island app can’t claim and record yet — update to the latest version to do that. You can still browse the bounty board.',
  '從前一站或更早上車就開始錄，一直錄到離開要錄的站。整趟要錄滿 <b>{time}</b>、沿線移動 <b>{dist}</b> 才有島民點數，前一站離得近就要再早一點上車；只通過、不停靠不算停站樣本。': 'Start recording when you board at the previous station or earlier, and keep recording until you leave the station you’re recording. The whole trip needs at least <b>{time}</b> of recording and at least <b>{dist}</b> of travel along the line to earn Islander Points, so if the previous station is close by, board even earlier; passing through without stopping doesn’t count as a dwell sample.',
  '從前一站或更早上車就開始錄，一直錄到離開要錄的站；只通過、不停靠不算停站樣本。': 'Start recording when you board at the previous station or earlier, and keep recording until you leave the station you’re recording; passing through without stopping doesn’t count as a dwell sample.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '島民點數 ×{n}': '島民ポイント ×{n}',
  '示範資料，僅供確認設計：這裡的路段都是假的，接下來也不會真的錄。': 'デモデータです（デザイン確認専用）：ここに表示される区間はすべて仮のもので、受け取っても実際には記録されません。',
  '接一張、搭那班車時開錄，把沿途的速度剖面測出來。全部免費，合格的一趟照沿線里程得到島民點數，每天有上限。': '1件受け取り、その列車に乗ったら記録を開始して、沿線の速度プロファイルを計測します。すべて無料で、条件を満たした乗車では記録した距離に応じて島民ポイントがもらえます（1日の上限あり）。',
  '這段你已經接下了，還沒過期': 'この区間はすでに受け取り済みで、まだ有効期限内です',
  '（示範）接下了・24 小時內有效': '（デモ）受け取りました・24時間有効',
  '已在伺服器接下，但這台裝置存不下來（可能是儲存空間滿了或無痕模式）——重新整理後認領不會留著': 'サーバー側では受領済みですが、この端末には保存できませんでした（ストレージ不足またはプライベートブラウジングの可能性）。更新すると受領記録は残りません',
  '接下了・24 小時內有效': '受け取りました・24時間有効',
  '錄 {title}（{line}・{slot}・{unit}）。': '{title}を記録します（{line}・{slot}・{unit}）。',
  '錄 {title}（{line}，{unit}{dur}）。': '{title}を記録します（{line}、{unit}{dur}）。',
  '合格的一趟照沿線里程給點，1 公里 <b>{n}</b> 點。': '条件を満たした乗車には、沿線の距離 1 km あたり <b>{n}</b> ポイントが付きます。',
  '這條線的島民點數 ×<b>{n}</b>。': 'この路線では島民ポイントが <b>{n}</b> 倍になります。',
  '每天最多 <b>{n}</b> 點。': '1日に獲得できるのは最大 <b>{n}</b> ポイントです。',
  '接下的卡 <b>24 小時內有效</b>。': '受け取ったカードは<b>24時間有効</b>です。',
  '<b>即使這次的資料不能用，只要錄得夠完整，校正者章還是你的。</b>我會告訴你是什麼原因、下次怎麼改善。': '<b>今回のデータが使えなくても、十分に記録できていれば、校正者スタンプはあなたのものです。</b>理由と次回の改善点をお伝えします。',
  '錄得夠完整就有校正者章，<b>即使資料不能用，章還是你的</b>。': '十分に記録できると校正者スタンプがもらえます。<b>データが使えなかった場合でも、スタンプはあなたのものです</b>。',
  '兩個數字不一樣是正常的——訊號不好的那幾趟資料用不上，但只要錄得夠完整，校正者章還是你的，而且我會寫出是什麼原因、下次怎麼改善。某段如果是你第一個錄回來的，會標「首位校正者」。': '2つの数字が違うのは正常です。電波の悪かった記録は使えませんが、十分に記録できていれば、校正者スタンプはあなたのものです。原因と次回の改善方法もお知らせします。ある区間を最初に記録した場合は「最初の校正者」と表示されます。',
  '{segs} <span id="recUnitWord">段</span>已覆蓋': '{segs}<span id="recUnitWord">区間</span>を記録済み',
  '{segs} <span id="recUnitWord">站</span>已覆蓋': '{segs}<span id="recUnitWord">駅</span>を記録済み',
  '要錄程，請先把軌島 App 更新到最新版': '旅程を記録するには、軌島アプリを最新版に更新してください。',
  '合格的一趟要同時做到：同一班車從頭錄到尾至少 <b>{time}</b>、沿線至少移動 <b>{dist}</b>、資料能用。一班車最多算一趟。': '条件を満たした1回の乗車とは、次のすべてを満たすものです。同じ列車を最初から最後まで <b>{time}</b> 以上記録すること、沿線を <b>{dist}</b> 以上移動すること、使えるデータであること。1本の列車につき、数えるのは1回までです。',
  '沒達到門檻，能用的資料照樣拿來校正，只是沒有島民點數。': '条件に届かなくても、使えるデータは校正に使われます。ただし島民ポイントはもらえません。',
  '這些項目還沒有實測資料。這一版還不能接，要更新到最新版的軌島 App 才能接下來錄——現在可以先看看有哪些。': 'これらの項目にはまだ実測データがありません。このバージョンでは受け取れません。軌島アプリを最新版に更新すると、受け取って記録できます。今は内容を確認できます。',
  '要更新 App 才能接': '受け取るにはアプリの更新が必要です',
  '這一版的軌島 App 還不能錄程，要更新到最新版才行。': 'この版の軌島アプリではまだ記録できません。最新版に更新してください。',
  '已收滿。這一版的軌島 App 還不能錄程，要更新到最新版才行。': '収集済みです。この版の軌島アプリではまだ記録できません。最新版に更新してください。',
  '兩個數字不一樣是正常的：前面是你校正的段數，括號裡是資料夠好、真的被採用的段數。訊號不好的那幾趟資料用不上，所以採用的會少一些。': '2つの数字が違うのは正常です。最初の数字は校正した区間の数、かっこ内はデータが十分に良く採用された区間の数です。電波の悪かった記録は使えないため、採用される区間は少なくなります。',
  '這一版的軌島 App 還不能接下來錄，要更新到最新版才行；懸賞板現在可以先看。': 'この版の軌島アプリではまだ受け取って記録できません。最新版に更新してください。懸賞板は今も見られます。',
  '從前一站或更早上車就開始錄，一直錄到離開要錄的站。整趟要錄滿 <b>{time}</b>、沿線移動 <b>{dist}</b> 才有島民點數，前一站離得近就要再早一點上車；只通過、不停靠不算停站樣本。': '前の駅か、それより前で乗車したときから記録を始め、記録したい駅を出るまで続けてください。島民ポイントをもらうには、1回の乗車全体で <b>{time}</b> 以上記録し、沿線を <b>{dist}</b> 以上移動する必要があります。前の駅が近い場合は、もっと早い駅から乗ってください。通過するだけで停車しない場合は、停車サンプルになりません。',
  '從前一站或更早上車就開始錄，一直錄到離開要錄的站；只通過、不停靠不算停站樣本。': '前の駅か、それより前で乗車したときから記録を始め、記録したい駅を出るまで続けてください。通過するだけで停車しない場合は、停車サンプルになりません。',
});
// 路段懸賞 v3：更新紀錄的那一條。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '校正懸賞改用島民點數：合格的一趟照實際錄到的沿線里程給點，1 公里 1 點，南迴、臺東線加倍，每天最多 500 點；原有籌碼 1 顆換 50 點，已解鎖的車庫場景照舊': 'Calibration bounties now pay Islander Points: a qualifying trip earns 1 point per km actually recorded along the line, doubled on the South-Link and Taitung lines, up to 500 a day; existing chips convert at 50 points each, and scenes already unlocked in My garage stay unlocked',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '校正懸賞改用島民點數：合格的一趟照實際錄到的沿線里程給點，1 公里 1 點，南迴、臺東線加倍，每天最多 500 點；原有籌碼 1 顆換 50 點，已解鎖的車庫場景照舊': '校正懸賞は島民ポイント制になりました。条件を満たした乗車では、実際に記録した沿線距離 1 km につき 1 ポイント（南廻線・台東線は2倍、1日最大500ポイント）。お持ちのチップは1枚50ポイントに換算され、マイ車庫で解放済みのシーンはそのままです',
});
// 車庫第 4 格的場景頁（9-29 外框頁樣式）：各座全景鈕、時段、載入字、說明；前四座照 9-29 分支的翻譯，田園小站新寫。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '山海全景': 'Mountains & sea',
  '高架全景': 'Viaduct panorama',
  '老街全景': 'Old street panorama',
  '全島全景': 'Whole-island view',
  '山林全景': 'Forest panorama',
  '田園全景': 'Countryside panorama',
  '晴日': 'Sunny',
  '夕照': 'Sunset',
  '入夜': 'Night',
  '平原晴日': 'Sunny plains',
  '黃昏側光': 'Dusk sidelight',
  '月台夜燈': 'Platform night lights',
  '山谷晴日': 'Sunny valley',
  '黃昏放燈': 'Dusk lanterns',
  '老街夜燈': 'Night lights',
  '新春晴日': 'Sunny New Year',
  '年夜燈火': 'New Year lanterns',
  '聖誕清晨': 'Christmas morning',
  '平安夜黃昏': 'Christmas Eve dusk',
  '聖誕夜': 'Christmas night',
  '山中晴日': 'Sunny mountains',
  '午後斜光': 'Afternoon sidelight',
  '林間夜色': 'Forest at night',
  '稻田晴日': 'Sunny paddies',
  '黃昏收工': 'Day’s end',
  '小站夜燈': 'Station night lights',
  '正在把小車搬到海邊…': 'Carrying the little train to the seaside…',
  '正在把小車送上高架…': 'Lifting the little train up to the viaduct…',
  '正在把小車開進老街…': 'Driving the little train into the old street…',
  '正在把小車開上環島線…': 'Putting the little train on the round-the-island line…',
  '正在把小車帶進森林…': 'Bringing the little train into the forest…',
  '正在把小車開進田園小站…': 'Driving the little train into Countryside Station…',
  '南迴海岸 · 微縮印象': 'South Link Coast · miniature impression',
  '西部幹線高架 · 微縮印象': 'Western Trunk Line viaduct · miniature impression',
  '平溪線十分老街 · 微縮印象': 'Pingxi Line Shifen Old Street · miniature impression',
  '平溪線十分老街・新春 · 微縮印象': 'Pingxi Line Shifen Old Street, Lunar New Year · miniature impression',
  '聖誕環島・全島點燈 · 微縮台灣': 'Christmas Round-the-Island, lighting up the whole island · miniature Taiwan',
  '阿里山林鐵 · 微縮印象': 'Alishan Forest Railway · miniature impression',
  '田園小站 · 微縮印象': 'Countryside Station · miniature impression',
  '海景全景': 'Ocean panorama',
  '街角全景': 'Street corner panorama',
  '街區全景': 'Neighborhood panorama',
  '海邊晴日': 'Sunny seaside',
  '黃昏海色': 'Dusk over the sea',
  '月台夜色': 'Platform at night',
  '街角晴日': 'Sunny street corner',
  '黃昏車流': 'Dusk traffic',
  '路口夜燈': 'Crossing night lights',
  '巷口晴日': 'Sunny lane',
  '黃昏斜陽': 'Low evening sun',
  '涵洞夜燈': 'Underpass night lights',
  '正在把小車開到多良…': 'Driving the little train to Duoliang…',
  '正在把小車開到平交道…': 'Driving the little train to the level crossing…',
  '正在把小車開過光華街…': 'Driving the little train over Guanghua Street…',
  '南迴線多良車站 · 微縮印象': 'South Link Line Duoliang Station · miniature impression',
  '街角平交道 · 微縮印象': 'Street-corner level crossing · miniature impression',
  '台南光華街 · 微縮印象': 'Guanghua Street, Tainan · miniature impression',
  '拖曳移動 · 右鍵拖曳或雙指扭轉換角度 · 滾動或雙指縮放': 'Drag to move · right-drag or twist two fingers to turn · scroll or pinch to zoom',
  '時間': 'Time of day',
  '觀賞視角': 'View',
  '列車與視角控制': 'Train and camera controls',
  '選擇場景': 'Choose scene',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '山海全景': '山と海の全景',
  '高架全景': '高架の全景',
  '老街全景': '老街の全景',
  '全島全景': '島全体の全景',
  '山林全景': '山林の全景',
  '田園全景': '田園の全景',
  '晴日': '晴れ',
  '夕照': '夕焼け',
  '入夜': '夜',
  '平原晴日': '平野の晴天',
  '黃昏側光': '夕暮れの斜光',
  '月台夜燈': 'ホームの夜灯',
  '山谷晴日': '谷あいの晴天',
  '黃昏放燈': '夕暮れのランタン',
  '老街夜燈': '老街の夜灯',
  '新春晴日': '新春の晴天',
  '年夜燈火': '春節の夜の灯り',
  '聖誕清晨': 'クリスマスの朝',
  '平安夜黃昏': 'イブの夕暮れ',
  '聖誕夜': 'クリスマスの夜',
  '山中晴日': '山中の晴天',
  '午後斜光': '午後の斜光',
  '林間夜色': '林間の夜',
  '稻田晴日': '田んぼの晴天',
  '黃昏收工': '夕暮れの仕事じまい',
  '小站夜燈': '小駅の夜灯',
  '正在把小車搬到海邊…': '小さな列車を海辺へ運んでいます…',
  '正在把小車送上高架…': '小さな列車を高架へ送り出しています…',
  '正在把小車開進老街…': '小さな列車を老街へ走らせています…',
  '正在把小車開上環島線…': '小さな列車を台湾一周の線路へ走らせています…',
  '正在把小車帶進森林…': '小さな列車を森へ連れていっています…',
  '正在把小車開進田園小站…': '小さな列車を田園の小駅へ走らせています…',
  '南迴海岸 · 微縮印象': '南廻海岸 · ミニチュアの印象',
  '西部幹線高架 · 微縮印象': '西部幹線の高架 · ミニチュアの印象',
  '平溪線十分老街 · 微縮印象': '平渓線の十分老街 · ミニチュアの印象',
  '平溪線十分老街・新春 · 微縮印象': '平渓線の十分老街・新春 · ミニチュアの印象',
  '聖誕環島・全島點燈 · 微縮台灣': 'クリスマス台湾一周・島じゅうに灯りを · ミニチュアの台湾',
  '阿里山林鐵 · 微縮印象': '阿里山森林鉄道 · ミニチュアの印象',
  '田園小站 · 微縮印象': '田園の小駅 · ミニチュアの印象',
  '海景全景': '海の全景',
  '街角全景': '街角の全景',
  '街區全景': '街区の全景',
  '海邊晴日': '海辺の晴天',
  '黃昏海色': '夕暮れの海',
  '月台夜色': '夜のホーム',
  '街角晴日': '街角の晴天',
  '黃昏車流': '夕暮れの車の流れ',
  '路口夜燈': '踏切の夜灯',
  '巷口晴日': '路地の晴天',
  '黃昏斜陽': '夕暮れの西日',
  '涵洞夜燈': 'ガード下の夜灯',
  '正在把小車開到多良…': '小さな列車を多良へ走らせています…',
  '正在把小車開到平交道…': '小さな列車を踏切へ走らせています…',
  '正在把小車開過光華街…': '小さな列車を光華街へ走らせています…',
  '南迴線多良車站 · 微縮印象': '南廻線の多良駅 · ミニチュアの印象',
  '街角平交道 · 微縮印象': '街角の踏切 · ミニチュアの印象',
  '台南光華街 · 微縮印象': '台南の光華街 · ミニチュアの印象',
  '拖曳移動 · 右鍵拖曳或雙指扭轉換角度 · 滾動或雙指縮放': 'ドラッグで移動 · 右ドラッグか2本指のひねりで向きを変える · スクロールまたはピンチで拡大縮小',
  '時間': '時間帯',
  '觀賞視角': '視点',
  '列車與視角控制': '列車とカメラの操作',
  '選擇場景': '情景を選ぶ',
});
// 車庫第 4 格「場景」：四座專屬場景與預設車庫「田園小站」（地名、切換列照 App 的翻譯）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '田園小站': 'Countryside Station',
  '南迴海岸': 'South Link Coast',
  '之字形': 'Switchback',
  '站前街': 'Station Street',
  '十分老街': 'Shifen Old Street',
  '新春老街': 'Lunar New Year Street',
  '聖誕環島': 'Christmas Round-the-Island',
  '預設車庫・田園小站': 'Default garage · Countryside Station',
  '南迴線・南迴海岸': 'South Link Line · South Link Coast',
  '阿里山林鐵・之字形': 'Alishan Forest Railway · Switchback',
  '高架車站・站前街': 'Elevated Station · Station Street',
  '平溪線・十分老街': 'Pingxi Line · Shifen Old Street',
  '平溪線・新春老街': 'Pingxi Line · Lunar New Year Street',
  '環島鐵路・聖誕點燈': 'Round-the-Island Railway · Christmas Lights',
  '多良車站': 'Duoliang Station',
  '街角平交道': 'Street-corner crossing',
  '光華街': 'Guanghua Street',
  '南迴線・多良車站': 'South Link Line · Duoliang Station',
  '台南・光華街': 'Tainan · Guanghua Street',
  '陪它走走': 'Ride along',
  '未解鎖': 'Locked',
  '全畫面觀看': 'Full screen',
  '退出全畫面': 'Exit full screen',
  // 兌換專屬場景（車庫最上面的「車庫場景」列與兌換視窗）：英日文照 App 的翻譯表，點數用字沿用網頁的 points／ポイント。
  '車庫場景': 'Garage scenes',
  '目前 {balance} 點・下一座 {cost} 點': { one: '{balance} point · next scene {cost} points', other: '{balance} points · next scene {cost} points' },
  '所有場景都已解鎖': 'All scenes unlocked',
  '讀取中…': 'Loading…',
  '讀取失敗': 'Couldn’t load',
  '需要登入': 'Sign-in needed',
  '已解鎖': 'Unlocked',
  '用 {cost} 點兌換': 'Redeem for {cost} points',
  '還差 {n} 點': { one: '{n} point short', other: '{n} points short' },
  '兌換處理中…': 'Redeeming…',
  '結果待確認': 'Not confirmed yet',
  '暫時無法兌換': 'Unavailable for now',
  '解鎖「{place}」': 'Unlock “{place}”',
  '永久解鎖這座場景。解鎖後在場景頁上方點它就能看。': 'Unlocks this scene for good. Once unlocked, pick it at the top of the scene page.',
  '軌島・收藏': 'Rail Island · Collection',
  '場景': 'Scene',
  '免費': 'Free',
  '在這座跑的車': 'Cars on this scene',
  '換車：{name}': 'Change car: {name}',
  '換列車': 'Change car',
  '目前 {balance} 點，這座要 {cost} 點。': { one: 'You have {balance} point. This scene costs {cost} points.', other: 'You have {balance} points. This scene costs {cost} points.' },
  '已解鎖！用了 {cost} 點，還剩 {balance} 點。': { one: 'Unlocked! Used {cost} points, {balance} point left.', other: 'Unlocked! Used {cost} points, {balance} points left.' },
  '這座場景已經解鎖。': 'This scene is unlocked.',
  '這座場景之前就解鎖了，這次沒有扣除。': 'This scene was already unlocked, so nothing was deducted.',
  '還沒確認兌換結果。重試會沿用同一筆兌換，不會重複扣。': 'The redemption isn’t confirmed yet. Retrying reuses the same redemption, so you won’t be charged twice.',
  '懸賞暫停中，兌換結果還沒確認。稍後重試，不會重複扣。': 'Bounties are paused, so the redemption isn’t confirmed yet. Retry later; you won’t be charged twice.',
  '需要登入才能兌換。': 'Sign in to redeem.',
  '點數剛有變動，正在重新讀取…': 'Your points just changed. Reloading…',
  '已讀到最新點數，確認後再按一次兌換。': 'Points updated. Check them, then tap Redeem again.',
  '兌換沒有完成。': 'The redemption didn’t go through.',
  '另一座場景的兌換還沒確認，請先處理那一座。': 'Another scene’s redemption isn’t confirmed yet. Finish that one first.',
  '這台裝置的儲存寫入失敗，兌換結果還沒確認。': 'Couldn’t save on this device, so the redemption isn’t confirmed yet.',
  '讀取失敗，請稍後再試。': 'Couldn’t load. Please try again later.',
  '暫時無法兌換。': 'Redeeming isn’t available right now.',
  '看場景': 'View scene',
  '介紹': 'About',
  '重試': 'Retry',
  '重試儲存': 'Retry saving',
  '重新讀取': 'Reload',
  '兌換「{name}」': 'Redeem “{name}”',
  '用點數兌換，換到就永久收進車庫。': 'Redeem with points. Once redeemed, it stays in your garage for good.',
  '這款車已經入庫。': 'This model is in your garage.',
  '目前 {balance} 點，這款要 {cost} 點。': { one: 'You have {balance} point. This model costs {cost} points.', other: 'You have {balance} points. This model costs {cost} points.' },
  '已入庫！用了 {cost} 點，還剩 {balance} 點。': { one: 'In your garage! Used {cost} points, {balance} point left.', other: 'In your garage! Used {cost} points, {balance} points left.' },
  // 搭乘集章（車庫印章簿與集滿領車）：英日文照 App 的翻譯表（native ride-stamps-app Localizable.xcstrings）。
  '蓋滿這組的獎勵：不扣點數，一組只能領一款。': 'Reward for completing this set: no points are deducted, and each set can be claimed once.',
  '免費領走': 'Claim for free',
  '已入庫！這次沒有扣點數。': 'Added to your garage! No points were deducted.',
  '這組的獎勵之前就領過了，一組只能領一次。': 'You already claimed this set\'s reward. Each set can be claimed once.',
  '你已經有這款車了，換一款吧。': 'You already have this train. Pick another one.',
  '這組還沒蓋滿，還不能領。': 'This set isn\'t complete yet, so it can\'t be claimed.',
  '印章簿': 'Stamp book',
  '懸賞錄程判定合格的每一趟，照班表的車種蓋一個章；經過有路線章的支線，那條線也各蓋一個。': 'Every bounty recording that passes review earns a stamp for the train type on the timetable, plus a line stamp for each stamped branch line it runs on.',
  '蓋滿 {n} 個，送一款兌換車自選': 'Collect all {n} to pick a redeemable train',
  '只蓋章，不換車': 'Stamps only, no train reward',
  '還差{names}': 'Still missing: {names}',
  '還差 {segs}': 'Still to ride: {segs}',
  '還差 {segs}，另外 {n} 處': { one: 'Still to ride: {segs} and {n} more section', other: 'Still to ride: {segs} and {n} more sections' },
  '已領過獎勵車': 'Reward train claimed',
  '蓋滿了！開賣中的兌換車你都有了。': 'Complete! You already own every redeemable train on sale.',
  '蓋滿了！選一款兌換車，不扣點數。': 'Complete! Pick a redeemable train. No points needed.',
  '選一款車': 'Pick a train',
  '{day} · {train} 次': '{day} · Train {train}',
  '搭過 {n} 次': 'Rides: {n}',
  '還沒搭過': 'Not ridden yet',
  '還沒回報': 'Not reported yet',
  '還差 {n} 班': '{n} more to go',
  '回報誤點 {min} 分以上的台鐵車，滿 {n} 班換限定塗裝': 'Report TRA trains running {min}+ min late; {n} trains earn a limited livery',
  '「{set}」蓋滿了，從開賣中的兌換車選一款，不扣點數。一組只能領一次。': '“{set}” is complete. Pick one redeemable train on sale; no points are deducted. Each set can be claimed once.',
  '領走「{name}」': 'Claim “{name}”',
  '蓋滿印章簿這一組的獎勵：不扣點數，換到就永久收進車庫。': 'Reward for completing this stamp-book set: no points are deducted, and the train stays in your garage for good.',
  '這款車之前就換過了，這次沒有扣除。': 'You already redeemed this model, so nothing was deducted.',
  '另一款車的兌換還沒確認，請先處理那一款。': 'Another model’s redemption isn’t confirmed yet. Finish that one first.',
  // 聖誕換裝（兌換品 outfit:xmas-*，2026-12-09）：車庫換裝區、開關、兌換視窗。
  '聖誕換裝': 'Christmas outfits',
  '穿上聖誕裝': 'Wear Christmas outfits',
  '每年 12/1～1/6，換到的系統在車庫和地圖上的列車、車站會穿上聖誕裝。': 'Every year from Dec 1 to Jan 6, trains and stations of the systems you redeem wear Christmas outfits in the garage and on the map.',
  '列車換裝': 'Train outfits',
  '車站換裝': 'Station outfits',
  '林鐵': 'Forest Railway',
  '{name}・全部列車': '{name} · all trains',
  '{name}・全部車站': '{name} · all stations',
  '用點數兌換，換到就一直是你的。每年 12/1～1/6 車庫和地圖上這個系統的列車自動穿上聖誕裝，可以在車庫關掉。': 'Redeem with points and it stays yours. Every year from Dec 1 to Jan 6, this system’s trains wear Christmas outfits in the garage and on the map. You can turn it off in the garage.',
  '用點數兌換，換到就一直是你的。每年 12/1～1/6 車庫和地圖上這個系統的車站自動穿上聖誕裝，可以在車庫關掉。': 'Redeem with points and it stays yours. Every year from Dec 1 to Jan 6, this system’s stations wear Christmas outfits in the garage and on the map. You can turn it off in the garage.',
  '已擁有': 'Owned',
  '目前 {balance} 點，這套要 {cost} 點。': { one: 'You have {balance} point. This outfit costs {cost} points.', other: 'You have {balance} points. This outfit costs {cost} points.' },
  '這套換裝已經換到了。': 'You already own this outfit.',
  '換到了！已經穿上，用了 {cost} 點，還剩 {balance} 點。': { one: 'Redeemed and now worn! Used {cost} points, {balance} point left.', other: 'Redeemed and now worn! Used {cost} points, {balance} points left.' },
  '這套換裝之前就換過了，這次沒有扣除。': 'You already redeemed this outfit, so nothing was deducted.',
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '田園小站': '田園の小駅',
  '南迴海岸': '南廻海岸',
  '之字形': 'スイッチバック',
  '站前街': '駅前通り',
  '十分老街': '十分老街',
  '新春老街': '新春の老街',
  '聖誕環島': 'クリスマス台湾一周',
  '預設車庫・田園小站': '基本の車庫・田園の小駅',
  '南迴線・南迴海岸': '南廻線・南廻海岸',
  '阿里山林鐵・之字形': '阿里山森林鉄道・スイッチバック',
  '高架車站・站前街': '高架駅・駅前通り',
  '平溪線・十分老街': '平渓線・十分老街',
  '平溪線・新春老街': '平渓線・新春の老街',
  '環島鐵路・聖誕點燈': '台湾一周鉄道・クリスマスの灯り',
  '多良車站': '多良駅',
  '街角平交道': '街角の踏切',
  '光華街': '光華街',
  '南迴線・多良車站': '南廻線・多良駅',
  '台南・光華街': '台南・光華街',
  '陪它走走': '一緒に走る',
  '未解鎖': '未解放',
  '全畫面觀看': '全画面で見る',
  '退出全畫面': '全画面を終了',
  '車庫場景': '車庫の情景',
  '目前 {balance} 點・下一座 {cost} 點': '現在 {balance}ポイント・次の情景 {cost}ポイント',
  '所有場景都已解鎖': 'すべての情景を解放済み',
  '讀取中…': '読み込み中…',
  '讀取失敗': '読み込めませんでした',
  '需要登入': 'ログインが必要',
  '已解鎖': '解放済み',
  '用 {cost} 點兌換': '{cost}ポイントで交換',
  '還差 {n} 點': 'あと{n}ポイント',
  '兌換處理中…': '交換処理中…',
  '結果待確認': '結果未確認',
  '暫時無法兌換': '現在交換できません',
  '解鎖「{place}」': '「{place}」を解放',
  '永久解鎖這座場景。解鎖後在場景頁上方點它就能看。': 'この情景をずっと使えるようにします。解放後は情景ページの上で選ぶと見られます。',
  '軌島・收藏': '軌島・コレクション',
  '場景': '情景',
  '免費': '無料',
  '在這座跑的車': 'この情景を走る車両',
  '換車：{name}': '車両を変える：{name}',
  '換列車': '車両を変える',
  '目前 {balance} 點，這座要 {cost} 點。': '現在 {balance}ポイント、この情景は {cost}ポイントです。',
  '已解鎖！用了 {cost} 點，還剩 {balance} 點。': '解放しました！{cost}ポイントを使い、残りは{balance}ポイントです。',
  '這座場景已經解鎖。': 'この情景は解放済みです。',
  '這座場景之前就解鎖了，這次沒有扣除。': 'この情景はすでに解放済みのため、今回は差し引かれていません。',
  '還沒確認兌換結果。重試會沿用同一筆兌換，不會重複扣。': '交換結果はまだ確認できていません。再試行は同じ交換を使うので、二重に差し引かれません。',
  '懸賞暫停中，兌換結果還沒確認。稍後重試，不會重複扣。': '懸賞が一時停止中のため、交換結果はまだ確認できていません。後で再試行しても二重に差し引かれません。',
  '需要登入才能兌換。': '交換するにはログインが必要です。',
  '點數剛有變動，正在重新讀取…': 'ポイントが変わったため、読み込み直しています…',
  '已讀到最新點數，確認後再按一次兌換。': '最新のポイントを読み込みました。確認してから、もう一度交換をタップしてください。',
  '兌換沒有完成。': '交換は完了しませんでした。',
  '另一座場景的兌換還沒確認，請先處理那一座。': '別の情景の交換がまだ確認できていません。先にそちらを済ませてください。',
  '這台裝置的儲存寫入失敗，兌換結果還沒確認。': '端末への保存に失敗したため、交換結果はまだ確認できていません。',
  '讀取失敗，請稍後再試。': '読み込めませんでした。しばらくしてからもう一度お試しください。',
  '暫時無法兌換。': '現在は交換できません。',
  '看場景': '情景を見る',
  '介紹': '紹介',
  '重試': '再試行',
  '重試儲存': '保存を再試行',
  '重新讀取': '再読み込み',
  '兌換「{name}」': '「{name}」を交換',
  '用點數兌換，換到就永久收進車庫。': 'ポイントで交換できます。交換すると車庫にずっと残ります。',
  '這款車已經入庫。': 'このモデルは車庫に入っています。',
  '目前 {balance} 點，這款要 {cost} 點。': '現在 {balance}ポイント、このモデルは {cost}ポイントです。',
  '已入庫！用了 {cost} 點，還剩 {balance} 點。': '車庫に入りました！{cost}ポイントを使い、残りは{balance}ポイントです。',
  // 搭乘集章（車庫印章簿與集滿領車）：英日文照 App 的翻譯表（native ride-stamps-app Localizable.xcstrings）。
  '蓋滿這組的獎勵：不扣點數，一組只能領一款。': 'このセットをそろえた報酬です。ポイントは差し引かれず、1 セットにつき 1 回だけ受け取れます。',
  '免費領走': '無料で受け取る',
  '已入庫！這次沒有扣點數。': '車庫に入りました！ポイントは差し引かれていません。',
  '這組的獎勵之前就領過了，一組只能領一次。': 'このセットの報酬はすでに受け取り済みです。1 セットにつき 1 回だけです。',
  '你已經有這款車了，換一款吧。': 'この車両はすでに持っています。別の車両を選んでください。',
  '這組還沒蓋滿，還不能領。': 'このセットはまだそろっていないため、受け取れません。',
  '印章簿': 'スタンプ帳',
  '懸賞錄程判定合格的每一趟，照班表的車種蓋一個章；經過有路線章的支線，那條線也各蓋一個。': '審査に合格した懸賞の記録 1 本ごとに、時刻表の車種のスタンプを 1 つ押します。路線スタンプのある支線を通ったら、その路線のスタンプも押します。',
  '蓋滿 {n} 個，送一款兌換車自選': '{n} 個そろえると、交換車両を 1 つ選べます',
  '只蓋章，不換車': 'スタンプのみ・車両の報酬なし',
  '還差{names}': 'あと{names}',
  '還差 {segs}': '未乗車：{segs}',
  '還差 {segs}，另外 {n} 處': '未乗車：{segs}、ほか{n}か所',
  '已領過獎勵車': '報酬の車両は受け取り済み',
  '蓋滿了！開賣中的兌換車你都有了。': 'そろいました！販売中の交換車両はすべて持っています。',
  '蓋滿了！選一款兌換車，不扣點數。': 'そろいました！交換車両を 1 つ選べます。ポイントは使いません。',
  '選一款車': '車両を選ぶ',
  '{day} · {train} 次': '{day} · {train}列車',
  '搭過 {n} 次': '乗車 {n} 回',
  '還沒搭過': 'まだ乗っていません',
  '還沒回報': 'まだ報告していません',
  '還差 {n} 班': 'あと {n} 本',
  '回報誤點 {min} 分以上的台鐵車，滿 {n} 班換限定塗裝': '{min} 分以上遅れている台鉄の列車を報告、{n} 本で限定カラーと交換',
  '「{set}」蓋滿了，從開賣中的兌換車選一款，不扣點數。一組只能領一次。': '「{set}」がそろいました。販売中の交換車両から 1 つ選べます。ポイントは差し引かれず、1 セットにつき 1 回だけです。',
  '領走「{name}」': '「{name}」を受け取る',
  '蓋滿印章簿這一組的獎勵：不扣點數，換到就永久收進車庫。': 'スタンプ帳のこのセットをそろえた報酬です。ポイントは差し引かれず、車庫にずっと残ります。',
  '這款車之前就換過了，這次沒有扣除。': 'このモデルはすでに交換済みのため、今回は差し引かれていません。',
  '另一款車的兌換還沒確認，請先處理那一款。': '別のモデルの交換がまだ確認できていません。先にそちらを済ませてください。',
  // 聖誕換裝（兌換品 outfit:xmas-*，2026-12-09）：車庫換裝區、開關、兌換視窗。
  '聖誕換裝': 'クリスマス衣装',
  '穿上聖誕裝': 'クリスマス衣装を着せる',
  '每年 12/1～1/6，換到的系統在車庫和地圖上的列車、車站會穿上聖誕裝。': '毎年 12/1～1/6 は、交換した系統の列車と駅が車庫と地図でクリスマス衣装になります。',
  '列車換裝': '列車の衣装',
  '車站換裝': '駅の衣装',
  '林鐵': '森林鉄道',
  '{name}・全部列車': '{name}・全列車',
  '{name}・全部車站': '{name}・全駅',
  '用點數兌換，換到就一直是你的。每年 12/1～1/6 車庫和地圖上這個系統的列車自動穿上聖誕裝，可以在車庫關掉。': 'ポイントで交換すると、ずっとあなたのものです。毎年 12/1～1/6 は車庫と地図でこの系統の列車がクリスマス衣装になります。車庫でオフにできます。',
  '用點數兌換，換到就一直是你的。每年 12/1～1/6 車庫和地圖上這個系統的車站自動穿上聖誕裝，可以在車庫關掉。': 'ポイントで交換すると、ずっとあなたのものです。毎年 12/1～1/6 は車庫と地図でこの系統の駅がクリスマス衣装になります。車庫でオフにできます。',
  '已擁有': '所有済み',
  '目前 {balance} 點，這套要 {cost} 點。': '現在 {balance}ポイント、この衣装は {cost}ポイントです。',
  '這套換裝已經換到了。': 'この衣装はすでに持っています。',
  '換到了！已經穿上，用了 {cost} 點，還剩 {balance} 點。': '交換して着せました！{cost}ポイントを使い、残りは{balance}ポイントです。',
  '這套換裝之前就換過了，這次沒有扣除。': 'この衣装はすでに交換済みのため、今回は差し引かれていません。',
});
// 車庫的捷運、高鐵、機捷場景（一個系統一座）：短名、地名、場景頁的全景鈕、三個時段、載入字、說明。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  '劍潭站': 'Jiantan',
  '淡水信義線・劍潭站': 'Tamsui-Xinyi Line · Jiantan Station',
  '劍潭全景': 'Jiantan panorama',
  '河岸晴日': 'Sunny riverside',
  '圓山夕照': 'Sunset over Yuanshan',
  '夜市燈火': 'Night market lights',
  '正在把小車送上劍潭站…': 'Lifting the little train up to Jiantan Station…',
  '淡水信義線劍潭站 · 微縮印象': 'Jiantan Station, Tamsui-Xinyi Line · miniature impression',
  '動物園站': 'Taipei Zoo',
  '文湖線・動物園站': 'Wenhu Line · Taipei Zoo Station',
  '動物園全景': 'Taipei Zoo panorama',
  '木柵晴日': 'Sunny day in Muzha',
  '貓纜夕照': 'Sunset on the Maokong Gondola',
  '茶山夜燈': 'Tea hills at night',
  '正在把小車送上動物園站…': 'Lifting the little train up to Taipei Zoo Station…',
  '文湖線動物園站 · 微縮印象': 'Taipei Zoo Station, Wenhu Line · miniature impression',
  '山鼻站': "Shanbi",
  '機場捷運・山鼻站': "Taoyuan Airport MRT · Shanbi Station",
  '山鼻全景': "Shanbi panorama",
  '田野晴日': "Sunny fields",
  '埤塘夕照': "Sunset over the farm pond",
  '航燈入夜': "Aircraft lights at night",
  '正在把小車送上山鼻站…': "Lifting the little train up to Shanbi Station…",
  '機場捷運山鼻站 · 微縮印象': "Shanbi Station, Taoyuan Airport MRT · miniature impression",
  '陶瓷老街站': "Ceramics Old Street",
  '三鶯線・陶瓷老街站': "Sanying Line · Ceramics Old Street Station",
  '陶瓷老街全景': "Ceramics Old Street panorama",
  '磚窯晴日': "Brick kilns in the sun",
  '陶坊夕照': "Sunset over the pottery shops",
  '老街燈火': "Old street lights",
  '正在把小車送上陶瓷老街站…': "Lifting the little train up to Ceramics Old Street Station…",
  '三鶯線陶瓷老街站 · 微縮印象': "Ceramics Old Street Station, Sanying Line · miniature impression",
  '淡水漁人碼頭站': "Tamsui Fisherman's Wharf",
  '淡海輕軌・淡水漁人碼頭站': "Danhai LRT · Tamsui Fisherman's Wharf Station",
  '漁人碼頭全景': "Fisherman's Wharf panorama",
  '河口晴日': "Sunny river mouth",
  '淡水夕照': "Tamsui sunset",
  '橋燈入夜': "Bridge lights at night",
  '正在把小車送上淡水漁人碼頭站…': "Lifting the little train up to Tamsui Fisherman's Wharf Station…",
  '淡海輕軌淡水漁人碼頭站 · 微縮印象': "Tamsui Fisherman's Wharf Station, Danhai LRT · miniature impression",
  '文心森林公園站': "Wenxin Forest Park",
  '台中捷運綠線・文心森林公園站': "Taichung Metro Green Line · Wenxin Forest Park Station",
  '森林公園全景': "Forest Park panorama",
  '公園晴日': "Sunny park",
  '劇場夕照': "Sunset over the amphitheater",
  '文心夜色': "Wenxin at night",
  '正在把小車送上文心森林公園站…': "Lifting the little train up to Wenxin Forest Park Station…",
  '台中捷運綠線文心森林公園站 · 微縮印象': "Wenxin Forest Park Station, Taichung Metro Green Line · miniature impression",
  '美麗島站': "Formosa Boulevard",
  '高雄捷運・美麗島站': "Kaohsiung Metro · Formosa Boulevard Station",
  '美麗島全景': "Formosa Boulevard panorama",
  '港都晴日': "Sunny harbor city",
  '港都夕照': "Harbor city sunset",
  '穹頂夜光': "The dome glows at night",
  '正在把小車送進美麗島站…': "Bringing the little train down into Formosa Boulevard Station…",
  '高雄捷運美麗島站 · 微縮印象': "Formosa Boulevard Station, Kaohsiung Metro · miniature impression",
  '駁二大義站': "Dayi Pier-2",
  '高雄輕軌・駁二大義站': "Kaohsiung Light Rail · Dayi Pier-2 Station",
  '駁二全景': "Pier-2 panorama",
  '港邊晴日': "Sunny harborside",
  '港灣夕照': "Harbor sunset",
  '倉庫夜色': "Warehouses at night",
  '正在把小車送進駁二大義站…': "Bringing the little train to Dayi Pier-2 Station…",
  '高雄輕軌駁二大義站 · 微縮印象': "Dayi Pier-2 Station, Kaohsiung Light Rail · miniature impression",
  '高鐵新竹站': "THSR Hsinchu",
  '台灣高鐵・新竹站': "Taiwan High Speed Rail · Hsinchu Station",
  '新竹站全景': "Hsinchu Station panorama",
  '風城晴日': "Sunny Windy City",
  '竹塹夕照': "Hsinchu sunset",
  '風帆夜色': "The sail roof at night",
  '正在把小車送上高鐵新竹站…': "Lifting the little train up to THSR Hsinchu Station…",
  '台灣高鐵新竹站 · 微縮印象': "Hsinchu Station, Taiwan High Speed Rail · miniature impression",
  '新竹車站': "Hsinchu Station",
  '縱貫線・新竹車站': "Western Line · Hsinchu Station",
  '新竹車站全景': "Hsinchu Station panorama",
  '風城午後': "Windy afternoon",
  '東門夕照': "East Gate sunset",
  '鐘塔夜色': "Tower at night",
  '正在把小車送進新竹車站…': "Bringing the little train into Hsinchu Station…",
  '新竹車站 · 微縮印象': "Hsinchu Station · miniature impression",
  '台南車站': "Tainan Station",
  '縱貫線・台南車站': "Western Line · Tainan Station",
  '台南車站全景': "Tainan Station panorama",
  '府城晴日': "Sunny old town",
  '鳳凰木夕照': "Flame tree sunset",
  '圓環夜色': "Rotary at night",
  '正在把小車送進台南車站…': "Bringing the little train into Tainan Station…",
  '台南車站 · 微縮印象': "Tainan Station · miniature impression",
  '台中舊站': "Old Taichung Station",
  '縱貫線・台中舊站': "Western Line · Old Taichung Station",
  '台中舊站全景': "Old Taichung Station panorama",
  '紅磚晴日': "Sunny red brick",
  '綠空夕照': "Greenway sunset",
  '紅磚夜色': "Red brick night",
  '正在把小車送進台中舊站…': "Bringing the little train into Old Taichung Station…",
  '台中舊站 · 微縮印象': "Old Taichung Station · miniature impression",
  '嘉義車站': "Chiayi Station",
  '縱貫線・嘉義車站': "Western Line · Chiayi Station",
  '嘉義車站全景': "Chiayi Station panorama",
  '諸羅晴日': "Sunny Chiayi",
  '水塔夕照': "Water tower dusk",
  '林鐵夜色': "Forest rail night",
  '正在把小車送進嘉義車站…': "Bringing the little train into Chiayi Station…",
  '嘉義車站 · 微縮印象': "Chiayi Station · miniature impression",
  '保安車站': "Bao’an Station",
  '縱貫線・保安車站': "Western Line · Bao’an Station",
  '保安車站全景': "Bao’an Station panorama",
  '永保晴日': "Sunny Bao’an",
  '蔗田夕照': "Cane field sunset",
  '椰影夜色': "Palms at night",
  '正在把小車送進保安車站…': "Bringing the little train into Bao’an Station…",
  '保安車站 · 微縮印象': "Bao’an Station · miniature impression",
  '集集車站': "Jiji Station",
  '集集線・集集車站': "Jiji Line · Jiji Station",
  '集集車站全景': "Jiji Station panorama",
  '山城晴日': "Sunny hill town",
  '綠隧夕照': "Tree tunnel dusk",
  '山城夜色': "Hill town night",
  '正在把小車送進集集車站…': "Bringing the little train into Jiji Station…",
  '集集車站 · 微縮印象': "Jiji Station · miniature impression",
  '冬山車站': "Dongshan Station",
  '宜蘭線・冬山車站': "Yilan Line · Dongshan Station",
  '冬山車站全景': "Dongshan Station panorama",
  '瓜棚晴日': "Sunny melon roof",
  '蘭陽夕照': "Lanyang sunset",
  '拱棚夜色': "Arches at night",
  '正在把小車送進冬山車站…': "Bringing the little train into Dongshan Station…",
  '冬山車站 · 微縮印象': "Dongshan Station · miniature impression",
  '高雄車站': "Kaohsiung Main Station",
  '縱貫線・高雄車站': "Western Line · Kaohsiung Main Station",
  '高雄車站全景': "Kaohsiung Main Station panorama",
  '綠之丘夕照': "Green hill dusk",
  '燈籠夜色': "Lantern night",
  '正在把小車送進高雄車站…': "Bringing the little train into Kaohsiung Main Station…",
  '高雄車站 · 微縮印象': "Kaohsiung Main Station · miniature impression",
  '大山車站': "Dashan Station",
  '海線・大山車站': "Coastal Line · Dashan Station",
  '大山車站全景': "Dashan Station panorama",
  '海風晴日': "Sunny sea breeze",
  '海線夕照': "Coastal sunset",
  '海岸夜色': "Coast at night",
  '正在把小車送進大山車站…': "Bringing the little train into Dashan Station…",
  '大山車站 · 微縮印象': "Dashan Station · miniature impression",
  '勝興車站': "Shengxing Station",
  '舊山線・勝興車站': "Old Mountain Line · Shengxing Station",
  '勝興車站全景': "Shengxing Station panorama",
  '山線晴日': "Sunny hill line",
  '隧道夕照': "Tunnel sunset",
  '老街夜色': "Old street night",
  '正在把小車送進勝興車站…': "Bringing the little train into Shengxing Station…",
  '勝興車站 · 微縮印象': "Shengxing Station · miniature impression",
  '台北車站': "Taipei Main Station",
  '台北車站・地下月台': "Taipei Main Station · Underground platforms",
  '台北車站全景': "Taipei Main Station panorama",
  '北門晴日': "Sunny Beimen",
  '市民大道夕照': "Civic Blvd sunset",
  '都心夜色': "Downtown night",
  '正在把小車送進台北車站…': "Bringing the little train into Taipei Main Station…",
  '台北車站 · 微縮印象': "Taipei Main Station · miniature impression",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  '劍潭站': '剣潭',
  '淡水信義線・劍潭站': '淡水信義線・剣潭駅',
  '劍潭全景': '剣潭の全景',
  '河岸晴日': '川辺の晴天',
  '圓山夕照': '圓山の夕焼け',
  '夜市燈火': '夜市の灯り',
  '正在把小車送上劍潭站…': '小さな列車を剣潭駅へ送り出しています…',
  '淡水信義線劍潭站 · 微縮印象': '淡水信義線 剣潭駅 · ミニチュアの印象',
  '動物園站': '動物園',
  '文湖線・動物園站': '文湖線・動物園駅',
  '動物園全景': '動物園の全景',
  '木柵晴日': '木柵の晴天',
  '貓纜夕照': 'マオコンゴンドラの夕焼け',
  '茶山夜燈': '茶畑の山の夜灯り',
  '正在把小車送上動物園站…': '小さな列車を動物園駅へ送り出しています…',
  '文湖線動物園站 · 微縮印象': '文湖線 動物園駅 · ミニチュアの印象',
  '山鼻站': "山鼻",
  '機場捷運・山鼻站': "桃園空港MRT・山鼻駅",
  '山鼻全景': "山鼻の全景",
  '田野晴日': "田園の晴天",
  '埤塘夕照': "ため池の夕焼け",
  '航燈入夜': "夜の航空灯",
  '正在把小車送上山鼻站…': "小さな列車を山鼻駅へ送り出しています…",
  '機場捷運山鼻站 · 微縮印象': "桃園空港MRT 山鼻駅 · ミニチュアの印象",
  '陶瓷老街站': "陶瓷老街",
  '三鶯線・陶瓷老街站': "三鶯線・陶瓷老街駅",
  '陶瓷老街全景': "陶瓷老街の全景",
  '磚窯晴日': "れんが窯の晴天",
  '陶坊夕照': "陶房の夕焼け",
  '老街燈火': "老街の灯り",
  '正在把小車送上陶瓷老街站…': "小さな列車を陶瓷老街駅へ送り出しています…",
  '三鶯線陶瓷老街站 · 微縮印象': "三鶯線 陶瓷老街駅 · ミニチュアの印象",
  '淡水漁人碼頭站': "淡水漁人碼頭",
  '淡海輕軌・淡水漁人碼頭站': "淡海ライトレール・淡水漁人碼頭駅",
  '漁人碼頭全景': "漁人碼頭の全景",
  '河口晴日': "河口の晴天",
  '淡水夕照': "淡水の夕焼け",
  '橋燈入夜': "夜の橋の灯り",
  '正在把小車送上淡水漁人碼頭站…': "小さな列車を淡水漁人碼頭駅へ送り出しています…",
  '淡海輕軌淡水漁人碼頭站 · 微縮印象': "淡海ライトレール 淡水漁人碼頭駅 · ミニチュアの印象",
  '文心森林公園站': "文心森林公園",
  '台中捷運綠線・文心森林公園站': "台中メトロ緑線・文心森林公園駅",
  '森林公園全景': "森林公園の全景",
  '公園晴日': "公園の晴天",
  '劇場夕照': "野外劇場の夕焼け",
  '文心夜色': "文心の夜景",
  '正在把小車送上文心森林公園站…': "小さな列車を文心森林公園駅へ送り出しています…",
  '台中捷運綠線文心森林公園站 · 微縮印象': "台中メトロ緑線 文心森林公園駅 · ミニチュアの印象",
  '美麗島站': "美麗島",
  '高雄捷運・美麗島站': "高雄メトロ・美麗島駅",
  '美麗島全景': "美麗島の全景",
  '港都晴日': "港町の晴天",
  '港都夕照': "港町の夕焼け",
  '穹頂夜光': "夜に輝くドーム",
  '正在把小車送進美麗島站…': "小さな列車を美麗島駅へ送り込んでいます…",
  '高雄捷運美麗島站 · 微縮印象': "高雄メトロ 美麗島駅 · ミニチュアの印象",
  '駁二大義站': "駁二大義",
  '高雄輕軌・駁二大義站': "高雄ライトレール・駁二大義駅",
  '駁二全景': "駁二の全景",
  '港邊晴日': "港の晴天",
  '港灣夕照': "港の夕焼け",
  '倉庫夜色': "夜の倉庫街",
  '正在把小車送進駁二大義站…': "小さな列車を駁二大義駅へ送り出しています…",
  '高雄輕軌駁二大義站 · 微縮印象': "高雄ライトレール 駁二大義駅 · ミニチュアの印象",
  '高鐵新竹站': "高鐵新竹",
  '台灣高鐵・新竹站': "台湾高速鉄道・新竹駅",
  '新竹站全景': "新竹駅の全景",
  '風城晴日': "風の街の晴天",
  '竹塹夕照': "新竹の夕焼け",
  '風帆夜色': "夜の帆の屋根",
  '正在把小車送上高鐵新竹站…': "小さな列車を高鐵新竹駅へ送り出しています…",
  '台灣高鐵新竹站 · 微縮印象': "台湾高速鉄道 新竹駅 · ミニチュアの印象",
  '新竹車站': "新竹駅",
  '縱貫線・新竹車站': "縦貫線・新竹駅",
  '新竹車站全景': "新竹駅の全景",
  '風城午後': "風の街の午後",
  '東門夕照': "東門の夕焼け",
  '鐘塔夜色': "時計塔の夜",
  '正在把小車送進新竹車站…': "小さな列車を新竹駅へ送り出しています…",
  '新竹車站 · 微縮印象': "新竹駅 · ミニチュアの印象",
  '台南車站': "台南駅",
  '縱貫線・台南車站': "縦貫線・台南駅",
  '台南車站全景': "台南駅の全景",
  '府城晴日': "古都の晴天",
  '鳳凰木夕照': "鳳凰木の夕焼け",
  '圓環夜色': "ロータリーの夜",
  '正在把小車送進台南車站…': "小さな列車を台南駅へ送り出しています…",
  '台南車站 · 微縮印象': "台南駅 · ミニチュアの印象",
  '台中舊站': "旧台中駅",
  '縱貫線・台中舊站': "縦貫線・旧台中駅",
  '台中舊站全景': "旧台中駅の全景",
  '紅磚晴日': "赤レンガの晴天",
  '綠空夕照': "緑の空の夕焼け",
  '紅磚夜色': "赤レンガの夜",
  '正在把小車送進台中舊站…': "小さな列車を旧台中駅へ送り出しています…",
  '台中舊站 · 微縮印象': "旧台中駅 · ミニチュアの印象",
  '嘉義車站': "嘉義駅",
  '縱貫線・嘉義車站': "縦貫線・嘉義駅",
  '嘉義車站全景': "嘉義駅の全景",
  '諸羅晴日': "諸羅の晴天",
  '水塔夕照': "給水塔の夕焼け",
  '林鐵夜色': "森林鉄道の夜",
  '正在把小車送進嘉義車站…': "小さな列車を嘉義駅へ送り出しています…",
  '嘉義車站 · 微縮印象': "嘉義駅 · ミニチュアの印象",
  '保安車站': "保安駅",
  '縱貫線・保安車站': "縦貫線・保安駅",
  '保安車站全景': "保安駅の全景",
  '永保晴日': "保安の晴天",
  '蔗田夕照': "サトウキビ畑の夕焼け",
  '椰影夜色': "ヤシの木の夜",
  '正在把小車送進保安車站…': "小さな列車を保安駅へ送り出しています…",
  '保安車站 · 微縮印象': "保安駅 · ミニチュアの印象",
  '集集車站': "集集駅",
  '集集線・集集車站': "集集線・集集駅",
  '集集車站全景': "集集駅の全景",
  '山城晴日': "山の町の晴天",
  '綠隧夕照': "緑のトンネルの夕日",
  '山城夜色': "山の町の夜",
  '正在把小車送進集集車站…': "小さな列車を集集駅へ送り出しています…",
  '集集車站 · 微縮印象': "集集駅 · ミニチュアの印象",
  '冬山車站': "冬山駅",
  '宜蘭線・冬山車站': "宜蘭線・冬山駅",
  '冬山車站全景': "冬山駅の全景",
  '瓜棚晴日': "瓜棚の屋根の晴天",
  '蘭陽夕照': "蘭陽平野の夕焼け",
  '拱棚夜色': "アーチ屋根の夜",
  '正在把小車送進冬山車站…': "小さな列車を冬山駅へ送り出しています…",
  '冬山車站 · 微縮印象': "冬山駅 · ミニチュアの印象",
  '高雄車站': "高雄駅",
  '縱貫線・高雄車站': "縦貫線・高雄駅",
  '高雄車站全景': "高雄駅の全景",
  '綠之丘夕照': "緑の丘の夕焼け",
  '燈籠夜色': "ランタンの夜",
  '正在把小車送進高雄車站…': "小さな列車を高雄駅へ送り出しています…",
  '高雄車站 · 微縮印象': "高雄駅 · ミニチュアの印象",
  '大山車站': "大山駅",
  '海線・大山車站': "海線・大山駅",
  '大山車站全景': "大山駅の全景",
  '海風晴日': "潮風の晴天",
  '海線夕照': "海線の夕焼け",
  '海岸夜色': "海岸の夜",
  '正在把小車送進大山車站…': "小さな列車を大山駅へ送り出しています…",
  '大山車站 · 微縮印象': "大山駅 · ミニチュアの印象",
  '勝興車站': "勝興駅",
  '舊山線・勝興車站': "旧山線・勝興駅",
  '勝興車站全景': "勝興駅の全景",
  '山線晴日': "山線の晴天",
  '隧道夕照': "トンネルの夕焼け",
  '老街夜色': "老街の夜",
  '正在把小車送進勝興車站…': "小さな列車を勝興駅へ送り出しています…",
  '勝興車站 · 微縮印象': "勝興駅 · ミニチュアの印象",
  '台北車站': "台北駅",
  '台北車站・地下月台': "台北駅・地下ホーム",
  '台北車站全景': "台北駅の全景",
  '北門晴日': "北門の晴天",
  '市民大道夕照': "市民大道の夕焼け",
  '都心夜色': "都心の夜",
  '正在把小車送進台北車站…': "小さな列車を台北駅へ送り出しています…",
  '台北車站 · 微縮印象': "台北駅 · ミニチュアの印象",
});
// 2026-11-05 誤點一日重播
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "{h} 小時": "{h} hr",
  "{m} 分": "{m} min",
  "傳到{s}": "Reaches {s}",
  "{s}最早卡住": "First held up at {s}",
  "{s}也卡住": "Also held up at {s}",
  "<b>{n}</b> 班在路上・<b>{l}</b> 班誤點 5 分以上": "Running: <b>{n}</b> · 5+ min late: <b>{l}</b>",
  "・<b>{s}</b> 班停住": " · Stopped: <b>{s}</b>",
  "{no} 次 誤點 {d} 分": "Train {no} · {d} min late",
  " 已停 {m} 分": " · stopped {m} min",
  "{a}—{b} 開始卡住": "Delays start at {a}–{b}",
  "{no} 次本來準點，這段多出 {inc} 分；45 分鐘內 {n} 班車在{x}—{y}一帶卡住": "Train {no} was on time, then lost {inc} min here. Trains held up around {x}–{y} within 45 min: {n}",
  "事發": "Start",
  "{no} 次在{a}—{b}停了 {d}": "Train {no} stopped for {d} at {a}–{b}",
  "{x} 到 {y}，誤點多了 {inc} 分": "{x} to {y}, {inc} min more delay",
  "停住": "Stopped",
  "誤點傳到{s}": "Delays reach {s}",
  "開始卡住後 {d}，{no} 次到這裡時誤點 {x} 分": "{d} after the start, train {no} got here {x} min late",
  "傳到": "Spread",
  "{a}—{b} 也卡住": "Also held up at {a}–{b}",
  "另一處，{n} 班車在這裡多出分鐘": "A separate spot. Trains that lost time here: {n}",
  "另一處": "Elsewhere",
  "最多 {n} 班同時誤點": "Peak: {n} trains late at once",
  "比最早卡住晚了 {d}。誤點會一路累積，大事故的尖峰通常晚 4 小時左右": "{d} after the start. Delays pile up as the day goes on; after a major incident the peak usually comes about 4 hours later",
  "全台誤點 5 分以上的車，這天這時候最多": "Most trains running 5+ min late across Taiwan this day",
  "{a}—{b} 多出 {inc} 分": "{a}–{b} added {inc} min",
  "{no} 次，這天最明顯的一段": "Train {no}, the clearest case this day",
  "小狀況": "Minor",
  "半夜還有 {n} 班誤點": "Still late at midnight: {n}",
  "到收班都還沒回到準點。大事故的日子有六成多會這樣，平常不到一成": "Still not back on time at the end of service. That happens on over 60% of major-incident days, and under 10% of ordinary days",
  "到收班都還沒回到準點": "Still not back on time at the end of service",
  "收尾": "End of day",
  "這天沒有大事故，{t} 最多 {n} 班同時誤點": "No major incident this day. Peak at {t}: {n} trains late at once",
  "，{d}後傳到{s}": ", reaching {s} {d} later",
  "{t} {a}—{b}一帶開始卡住{far}，{p} 最多 {n} 班同時誤點": "{t} delays start around {a}–{b}{far}. Peak at {p}: {n} trains late at once",
  "這天還沒有重播資料": "No replay for this day yet",
  "這天的資料讀不到": "Couldn’t load this day",
  "最近一天": "Latest day",
  "近 30 天最嚴重": "Worst in 30 days",
  "有紀錄以來最嚴重": "Worst on record",
  "錄製中無法開啟誤點重播": "Can’t open delay replay while recording",
  "這天的重點": "Highlights",
  "點一列，跳到那個時刻": "Tap a row to jump there",
  "切換檢視": "Switch view",
  "重點": "Highlights",
  "時間 × 路線": "Time × line",
  "選路線": "Choose a line",
  "放大現在": "Zoom to now",
  "一條線是一班車，橫軸時間、縱軸站；線變平代表車停住": "Each line is a train, with time across and stations down. A flat stretch means the train stopped",
  "一條線一班車，線變平＝車停住。點一下跳到那個時間": "One line per train; flat means stopped. Tap to jump to that time",
  "全台每天平均多出幾分鐘，點一下選那一天": "Average minutes added per train across Taiwan each day; tap to pick a day",
  "選日期": "Pick a date",
  "長條越高，那天全台誤點越多": "Taller bars mean more delays across Taiwan that day",
  "誤點": "Late",
  "60 分以上": "60+ min",
  "離開誤點重播，回到即時地圖": "Leave delay replay and return to the live map",
  "重播時間": "Replay time",
  "播放速度": "Playback speed",
  "下一個重點": "Next highlight",
  "誤點重播": "Delay replay",
  "慢速": "Slow",
  "中速": "Medium",
  "快速": "Fast",
  "西部幹線（海線）": "Western Trunk Line (Coast Line)",
  "屏東線＋南迴線": "Pingtung + South Link Lines",
  "誤點趨勢改成誤點重播：選一天，看誤點從哪裡開始、怎麼一路傳開，還能跳到這天的重點時刻": "The delay trend map is now Delay replay: pick a day, watch where delays began and how they spread, and jump to the day’s key moments",
  "誤點重播的站牌靠近畫面邊緣時會換邊擺，手機上不再蓋到時間": "Delay replay labels now switch sides near the screen edge, so they no longer cover the time on phones",
  "觀看設定、更多、字級、公車站牌和行程分享的面板也能上下拖拉調整高度，觀看設定可以拉過工具欄；面板之間不再互相重疊": "The View settings, More, text size, bus stop and journey sharing panels can now be dragged to resize too, and View settings can go past the toolbar; panels no longer overlap each other",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "{h} 小時": "{h}時間",
  "{m} 分": "{m}分",
  "傳到{s}": "{s}に波及",
  "{s}最早卡住": "{s}で最初に遅延",
  "{s}也卡住": "{s}でも遅延",
  "<b>{n}</b> 班在路上・<b>{l}</b> 班誤點 5 分以上": "走行中 <b>{n}</b> 本・5分以上遅れ <b>{l}</b> 本",
  "・<b>{s}</b> 班停住": "・停止中 <b>{s}</b> 本",
  "{no} 次 誤點 {d} 分": "{no}列車 {d}分遅れ",
  " 已停 {m} 分": "・{m}分停止中",
  "{a}—{b} 開始卡住": "{a}〜{b}で遅延が始まる",
  "{no} 次本來準點，這段多出 {inc} 分；45 分鐘內 {n} 班車在{x}—{y}一帶卡住": "{no}列車は定刻でしたが、この区間で{inc}分遅れました。45分以内に{x}〜{y}付近で{n}本が遅延",
  "事發": "発生",
  "{no} 次在{a}—{b}停了 {d}": "{no}列車が{a}〜{b}で{d}停止",
  "{x} 到 {y}，誤點多了 {inc} 分": "{x}〜{y}、遅れが{inc}分増加",
  "停住": "停止",
  "誤點傳到{s}": "遅延が{s}に波及",
  "開始卡住後 {d}，{no} 次到這裡時誤點 {x} 分": "発生から{d}後、{no}列車が{x}分遅れで到達",
  "傳到": "波及",
  "{a}—{b} 也卡住": "{a}〜{b}でも遅延",
  "另一處，{n} 班車在這裡多出分鐘": "別の場所。ここで遅れた列車 {n} 本",
  "另一處": "別の場所",
  "最多 {n} 班同時誤點": "最大{n}本が同時に遅延",
  "比最早卡住晚了 {d}。誤點會一路累積，大事故的尖峰通常晚 4 小時左右": "発生から{d}後。遅れは積み重なるため、大きな事故の日のピークはふつう4時間ほど後に来ます",
  "全台誤點 5 分以上的車，這天這時候最多": "この日、全台湾で5分以上遅れた列車が最も多かった時刻",
  "{a}—{b} 多出 {inc} 分": "{a}〜{b}で{inc}分の遅れ",
  "{no} 次，這天最明顯的一段": "{no}列車。この日いちばん目立った区間",
  "小狀況": "小さな遅れ",
  "半夜還有 {n} 班誤點": "深夜もまだ{n}本が遅延",
  "到收班都還沒回到準點。大事故的日子有六成多會這樣，平常不到一成": "終電までに定時に戻りませんでした。大きな事故の日は6割以上、ふだんの日は1割未満で起きることです",
  "到收班都還沒回到準點": "終電までに定時に戻りませんでした",
  "收尾": "終電",
  "這天沒有大事故，{t} 最多 {n} 班同時誤點": "この日は大きな事故なし。{t}に最大{n}本が同時に遅延",
  "，{d}後傳到{s}": "、{d}後に{s}へ波及",
  "{t} {a}—{b}一帶開始卡住{far}，{p} 最多 {n} 班同時誤點": "{t} {a}〜{b}付近で遅延が始まり{far}、{p}に最大{n}本が同時に遅延",
  "這天還沒有重播資料": "この日のリプレイはまだありません",
  "這天的資料讀不到": "この日のデータを読み込めません",
  "最近一天": "直近の日",
  "近 30 天最嚴重": "直近30日で最悪",
  "有紀錄以來最嚴重": "記録上最悪",
  "錄製中無法開啟誤點重播": "記録中は遅延リプレイを開けません",
  "這天的重點": "この日のポイント",
  "點一列，跳到那個時刻": "行をタップでその時刻へ",
  "切換檢視": "表示を切り替え",
  "重點": "ポイント",
  "時間 × 路線": "時間 × 路線",
  "選路線": "路線を選択",
  "放大現在": "今を拡大",
  "一條線是一班車，橫軸時間、縱軸站；線變平代表車停住": "1本の線が1列車。横軸が時間、縦軸が駅で、線が水平なら停車中です",
  "一條線一班車，線變平＝車停住。點一下跳到那個時間": "1本の線が1列車、水平なら停止中。タップでその時刻へ",
  "全台每天平均多出幾分鐘，點一下選那一天": "全台湾の1日あたり平均遅延。タップでその日を選択",
  "選日期": "日付を選択",
  "長條越高，那天全台誤點越多": "棒が高いほど、その日は全台湾で遅延が多い",
  "誤點": "遅延",
  "60 分以上": "60分以上",
  "離開誤點重播，回到即時地圖": "遅延リプレイを閉じてリアルタイム地図に戻る",
  "重播時間": "リプレイ時刻",
  "播放速度": "再生速度",
  "下一個重點": "次のポイント",
  "誤點重播": "遅延リプレイ",
  "慢速": "低速",
  "中速": "中速",
  "快速": "高速",
  "西部幹線（海線）": "西部幹線（海線）",
  "屏東線＋南迴線": "屏東線＋南廻線",
  "誤點趨勢改成誤點重播：選一天，看誤點從哪裡開始、怎麼一路傳開，還能跳到這天的重點時刻": "遅延トレンド地図が遅延リプレイになりました。日を選ぶと、遅延がどこで始まりどう広がったかを見られ、その日のポイントへ移動できます",
  "誤點重播的站牌靠近畫面邊緣時會換邊擺，手機上不再蓋到時間": "遅延リプレイのラベルは画面の端に近いと反対側に置くようにし、スマホで時刻が隠れなくなりました",
  "觀看設定、更多、字級、公車站牌和行程分享的面板也能上下拖拉調整高度，觀看設定可以拉過工具欄；面板之間不再互相重疊": "表示設定、その他、文字サイズ、バス停、旅程共有のパネルも上下にドラッグして高さを変えられるようになりました。表示設定はツールバーより上まで広げられ、パネル同士も重ならなくなりました",
});

// 2026-11-05 機務段:扇形車庫頁的字串。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "{time} 開": "Departs {time}",
  "出勤中": "On the line",
  "排一班": "Schedule a run",
  "空股": "Empty track",
  "{count} 列車 · {km} 公里": "Trains: {count} · {km} km",
  "第 {n} 股": "Track {n}",
  "上一股": "Previous track",
  "下一股": "Next track",
  "回全景": "Back to overview",
  "開通行證才能發車": "Get the Pass to depart",
  "這股還空著": "This track is empty",
  "從已入庫的車挑一款，取個五字內的名字，排好路線和時間，它就住進這一股。": "Pick a car from your collection, give it a name of up to 5 characters, set the route and time, and it moves onto this track.",
  "車庫裡還沒有可以自己排班的車。先到車庫看看怎麼收集。": "You don't have a car you can schedule yet. See how to collect one in the garage.",
  "挑一款車": "Pick a car",
  "這列車的紀錄": "This train's record",
  "首航日": "First run",
  "已行駛": "In service",
  "天": "days",
  "累計里程": "Total distance",
  "親手發車": "Sent by hand",
  "次": "times",
  "停靠": "Stops",
  "站次": "stops",
  "編輯班次": "Edit run",
  "路線資料有變動，這列車要重新排才能上路。": "The route data has changed. Replan this train to put it back in service.",
  "這是示範車。開通行證後可以排滿 6 股，每一列都有自己的首航日與里程。": "This is a demo train. With the Pass you can fill all 6 tracks, and each train keeps its own first-run date and distance.",
  "通行證到期了。車隊都還在，開通行證後回到地圖上跑。": "Your Pass has expired. Your fleet is all here and returns to the map once the Pass is active.",
  "地圖時鐘不在現在，回到現在才能親手發車。": "The map clock isn't at the current time. Return to now to send a train by hand.",
  "在庫": "In depot",
  "出庫號誌轉綠": "Exit signal turns green",
  "開上轉車台": "Rolling onto the turntable",
  "轉車台對準出庫線": "Turntable lines up with the exit track",
  "{name}開出車庫": "{name} leaves the depot",
  "機務段": "Depot",
  "扇形車庫 3D 場景，點股道上的列車看特寫": "Roundhouse 3D scene. Tap a train on a track for a close-up.",
  "軌島機務段": "Rail Island Depot",
  "選一列車": "Choose a train",
  "點一列車看特寫": "Tap a train for a close-up",
  "列車資訊": "Train info",
  "略過動畫": "Skip animation",
  "把車開進車庫…": "Bringing the trains in…",
  "這台裝置開不了 3D": "This device can't show 3D",
  "{time} 開出，現在在{station}附近": "Left at {time}, now near {station}",
  "每天 {time} 開": "Daily at {time}",
  "下一班今天 {time}": "Next run today {time}",
  "下一班明天 {time}": "Next run tomorrow {time}",
  "示範車": "Demo train",
  "排進這一股": "Put on this track",
  "存好班次": "Save run",
  "六股車隊：排班、看車、親手發車": "Six-track fleet: schedule, look around, send trains by hand",
  "拿到成就「{name}」": "Earned \"{name}\"",
  "拿到 {count} 枚成就": "Earned {count} achievements",
  "頭牌「{name}」": "\"{name}\" headboard",
  "拿到成就「{name}」，解鎖頭牌「{name}」，回車庫就能掛上。": "Earned \"{name}\" and unlocked the \"{name}\" headboard. Put it on back at the depot.",
  "成就 {count} 枚": "{count} achievements",
  "待命 {count} 列": "Standby: {count}",
  "・親手 {count}": " · {count} by hand",
  "交會真車": "Real trains passed",
  "計算中": "Counting…",
  "下一個「{name}」：{desc}。": "Next, \"{name}\": {desc}. ",
  "成就 {got}／{total}": "Achievements {got}/{total}",
  "全部成就": "All achievements",
  "沒掛頭牌": "No headboard",
  "換外觀": "Change look",
  "試掛中。拿到「{name}」才能留著：{desc}。": "Trying it on. Earn \"{name}\" to keep it: {desc}.",
  "這列車在外面，回庫才看得到車頭的頭牌。": "This train is out. You'll see the headboard when it's back at the depot.",
  "點一個就掛上。沒拿到的可以試掛看看。": "Tap one to put it on. You can try on the ones you haven't earned.",
  "預設": "Default",
  "已拿到": "Earned",
  "要「{name}」": "Needs \"{name}\"",
  "完成": "Done",
  "地圖上的車牌": "Plate on the map",
  "頭牌": "Headboard",
  "掛在車頭 {got}／{total}": "On the train front {got}/{total}",
  "不掛": "None",
  "車牌框": "Plate frame",
  "地圖上看得到 {got}／{total}": "Shown on the map {got}/{total}",
  "車庫佈置：{name}": "Depot decoration: {name}",
  "車牌框「{name}」": "\"{name}\" plate frame",
  "車隊成就": "Fleet achievements",
  "{name}的成就": "{name}'s achievements",
  "{count} 列車": "{count} trains",
  "首航 {date}": "Maiden run {date}",
  "這款車路上沒有同款真車，拿不到。": "No real train of this model is running, so this one can't be earned.",
  "已拿 {got}／{total}": "Earned {got}/{total}",
  "按「發車」就拿到，或等今天 {time} 的班次跑完。": "Press \"Depart\" to earn it, or wait for the {time} run today to finish.",
  "按「發車」就拿到，或等明天 {time} 的班次跑完。": "Press \"Depart\" to earn it, or wait for the {time} run tomorrow to finish.",
  "車隊": "Fleet",
  "六股一起算": "All six tracks count together",
  "獎勵都是外觀，不給點數。": "Rewards change the look only. No points are given.",
  "獎勵都是外觀，不給點數。車庫佈置之後才開放，現在拿到的會留著。": "Rewards change the look only. No points are given. Depot decorations open later, and anything you earn now is kept.",
  "資歷": "Service",
  "這列車跑了多久": "How long this train has been running",
  "首航": "Maiden",
  "第一次上路": "Its first time out",
  "十日": "10 Days",
  "跑滿 10 天": "Run for 10 days",
  "百日": "100 Days",
  "跑滿 100 天": "Run for 100 days",
  "週年": "1 Year",
  "跑滿 365 天": "Run for 365 days",
  "里程": "Distance",
  "累計公里，不會歸零": "Total km, never resets",
  "千里": "1,000 km",
  "累計 1,000 公里": "1,000 km in total",
  "萬里": "10,000 km",
  "累計 10,000 公里": "10,000 km in total",
  "環球": "Globe",
  "累計 40,075 公里，繞地球一圈": "40,075 km in total, once around the Earth",
  "奔月": "Moon",
  "累計 384,400 公里，到月球": "384,400 km in total, all the way to the Moon",
  "親手": "By hand",
  "你親自按下發車的紀錄": "Trains you sent off yourself",
  "百發": "100 Sends",
  "親手發車 100 次": "Send it off by hand 100 times",
  "頭班": "First Train",
  "親手發一班清晨 6 點前的車": "Send one off by hand before 6 a.m.",
  "末班": "Last Train",
  "親手發一班晚上 11 點後的車": "Send one off by hand after 11 p.m.",
  "排班走過的路": "Where its schedule goes",
  "東線": "East",
  "全程跑完臺東線": "Run the whole Taitung Line",
  "南迴": "South Link",
  "翻過南迴線": "Cross the South-Link Line",
  "環島": "Round Island",
  "單趟繞完臺灣一圈": "Circle Taiwan in a single trip",
  "走完竹南到彰化的海線": "Run the Coast Line from Zhunan to Changhua",
  "上山": "Uphill",
  "開上阿里山線": "Climb the Alishan Line",
  "相遇": "Encounters",
  "路上和真車的交會": "Passing real trains on the way",
  "初會": "First Pass",
  "第一次和真車交會": "Pass a real train for the first time",
  "百會": "100 Passes",
  "交會真車 100 次": "Pass real trains 100 times",
  "千會": "1,000 Passes",
  "交會真車 1,000 次": "Pass real trains 1,000 times",
  "本尊": "The Real One",
  "和同款真車交會": "Pass a real train of the same model",
  "手足": "Siblings",
  "和自己另一列自製車交會": "Pass another of your own trains",
  "時刻與地景": "Time and Place",
  "什麼時候經過哪裡": "What it passes, and when",
  "日出時經過太麻里": "Pass Taimali at sunrise",
  "落日": "Sunset",
  "日落時走在海線上": "Be on the Coast Line at sunset",
  "回歸": "Tropic",
  "穿過北回歸線": "Cross the Tropic of Cancer",
  "跨夜": "Midnight",
  "跑過午夜 12 點": "Run past midnight",
  "節日": "Holidays",
  "那一天它在線上": "On the line that day",
  "跨年": "New Year",
  "12/31 午夜還在跑": "Still running at midnight on Dec 31",
  "除夕": "Lunar Eve",
  "除夕夜在線上": "On the line on Lunar New Year's Eve",
  "生日": "Birthday",
  "首航週年當天在線上": "On the line on the anniversary of its maiden run",
  "天氣": "Weather",
  "跟著車的時候才算": "Only counts while you follow the train",
  "資料來源：中央氣象署": "Source: Central Weather Administration",
  "雨行": "Rain",
  "穿過雨區": "Run through rain",
  "霧行": "Fog",
  "在霧裡跑完一段": "Run a stretch in the fog",
  "放晴": "Clearing",
  "出發時下雨、抵達時放晴": "Rain at departure, clear on arrival",
  "滿庫": "Full House",
  "排滿 6 股": "Fill all 6 tracks",
  "招牌金字": "Gold sign lettering",
  "齊發": "All Out",
  "5 列同時在線上": "5 trains on the line at once",
  "門架紅旗": "Red flags on the gantry",
  "三鐵": "Three Lines",
  "臺鐵、高鐵、阿里山各有一列": "One each on TRA, THSR, and Alishan",
  "站前大鐘": "Station clock",
  "6 列全是不同車款": "6 trains, all different models",
  "車款牆": "Model wall",
  "十萬": "100,000 km",
  "車隊累計 100,000 公里": "100,000 km across the fleet",
  "里程碑": "Milestone post",
  "日不落": "Never Sets",
  "一整天隨時都有一列在跑": "Always one running, all day long",
  "屋頂塔燈": "Rooftop beacon",
  "原色": "Original",
  "銅": "Bronze",
  "銀": "Silver",
  "金": "Gold",
  "月光": "Moonlight",
  "琺瑯紅": "Enamel Red",
  "白手套": "White Glove",
  "雙線": "Double Line",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "{time} 開": "{time}発",
  "出勤中": "運行中",
  "排一班": "ダイヤを組む",
  "空股": "空き線路",
  "{count} 列車 · {km} 公里": "{count}編成 · {km}km",
  "第 {n} 股": "{n}番線",
  "上一股": "前の線路",
  "下一股": "次の線路",
  "回全景": "全景に戻る",
  "開通行證才能發車": "パスを有効にすると発車できます",
  "這股還空著": "この線路は空いています",
  "從已入庫的車挑一款，取個五字內的名字，排好路線和時間，它就住進這一股。": "収集済みの車両から1つ選び、5文字以内の名前を付け、経路と時刻を決めると、この線路に入ります。",
  "車庫裡還沒有可以自己排班的車。先到車庫看看怎麼收集。": "ダイヤを組める車両がまだありません。車庫で集め方を確認してください。",
  "挑一款車": "車両を選ぶ",
  "這列車的紀錄": "この列車の記録",
  "首航日": "初運行日",
  "已行駛": "運行日数",
  "天": "日",
  "累計里程": "累計距離",
  "親手發車": "手動発車",
  "次": "回",
  "停靠": "停車",
  "站次": "駅",
  "編輯班次": "ダイヤを編集",
  "路線資料有變動，這列車要重新排才能上路。": "路線データが変わりました。組み直すと運行に戻れます。",
  "這是示範車。開通行證後可以排滿 6 股，每一列都有自己的首航日與里程。": "これは見本の列車です。パスを有効にすると6線すべてに列車を置けて、列車ごとに初運行日と距離が記録されます。",
  "通行證到期了。車隊都還在，開通行證後回到地圖上跑。": "パスの期限が切れました。車両はすべて残っていて、パスを有効にすると地図に戻ります。",
  "地圖時鐘不在現在，回到現在才能親手發車。": "地図の時計が現在の時刻ではありません。現在に戻すと手動で発車できます。",
  "在庫": "入庫中",
  "出庫號誌轉綠": "出庫信号が青に",
  "開上轉車台": "転車台へ",
  "轉車台對準出庫線": "転車台を出庫線に合わせます",
  "{name}開出車庫": "{name}が出庫します",
  "機務段": "機関区",
  "扇形車庫 3D 場景，點股道上的列車看特寫": "扇形庫の3Dシーン。線路の列車をタップすると近くで見られます。",
  "軌島機務段": "軌島機関区",
  "選一列車": "列車を選ぶ",
  "點一列車看特寫": "列車をタップして近くで見る",
  "列車資訊": "列車情報",
  "略過動畫": "アニメーションをスキップ",
  "把車開進車庫…": "車両を入庫しています…",
  "這台裝置開不了 3D": "この端末では3Dを表示できません",
  "{time} 開出，現在在{station}附近": "{time}に出発、現在{station}付近",
  "每天 {time} 開": "毎日{time}発",
  "下一班今天 {time}": "次は今日{time}",
  "下一班明天 {time}": "次は明日{time}",
  "示範車": "見本の列車",
  "排進這一股": "この線路に入れる",
  "存好班次": "ダイヤを保存",
  "六股車隊：排班、看車、親手發車": "6線の車両：ダイヤ作成、車両の観察、手動発車",
  "拿到成就「{name}」": "実績「{name}」を獲得",
  "拿到 {count} 枚成就": "実績を {count} 個獲得",
  "頭牌「{name}」": "ヘッドマーク「{name}」",
  "拿到成就「{name}」，解鎖頭牌「{name}」，回車庫就能掛上。": "実績「{name}」を獲得し、ヘッドマーク「{name}」が解放されました。車庫に戻ると付けられます。",
  "成就 {count} 枚": "実績 {count} 個",
  "待命 {count} 列": "待機 {count}編成",
  "・親手 {count}": "・手動 {count}",
  "交會真車": "実車とのすれ違い",
  "計算中": "計算中",
  "下一個「{name}」：{desc}。": "次は「{name}」：{desc}。",
  "成就 {got}／{total}": "実績 {got}/{total}",
  "全部成就": "すべての実績",
  "沒掛頭牌": "ヘッドマークなし",
  "換外觀": "外観を変える",
  "試掛中。拿到「{name}」才能留著：{desc}。": "試着中です。「{name}」を獲得すると付けたままにできます：{desc}。",
  "這列車在外面，回庫才看得到車頭的頭牌。": "この列車は出庫中です。ヘッドマークは入庫すると見られます。",
  "點一個就掛上。沒拿到的可以試掛看看。": "タップすると付けられます。未獲得のものは試着できます。",
  "預設": "標準",
  "已拿到": "獲得済み",
  "要「{name}」": "「{name}」が必要",
  "完成": "完了",
  "地圖上的車牌": "地図上の車名板",
  "頭牌": "ヘッドマーク",
  "掛在車頭 {got}／{total}": "先頭に付く {got}/{total}",
  "不掛": "なし",
  "車牌框": "車名板の枠",
  "地圖上看得到 {got}／{total}": "地図に表示 {got}/{total}",
  "車庫佈置：{name}": "車庫の飾り：{name}",
  "車牌框「{name}」": "車名板の枠「{name}」",
  "車隊成就": "車両全体の実績",
  "{name}的成就": "{name}の実績",
  "{count} 列車": "{count} 列車",
  "首航 {date}": "初運行 {date}",
  "這款車路上沒有同款真車，拿不到。": "同じ型式の実車が走っていないため獲得できません。",
  "已拿 {got}／{total}": "獲得 {got}/{total}",
  "按「發車」就拿到，或等今天 {time} 的班次跑完。": "「発車」を押すと獲得できます。今日 {time} の便が走り終えても獲得できます。",
  "按「發車」就拿到，或等明天 {time} 的班次跑完。": "「発車」を押すと獲得できます。明日 {time} の便が走り終えても獲得できます。",
  "車隊": "車両全体",
  "六股一起算": "6線をまとめて数えます",
  "獎勵都是外觀，不給點數。": "報酬は外観のみで、ポイントはありません。",
  "獎勵都是外觀，不給點數。車庫佈置之後才開放，現在拿到的會留著。": "報酬は外観のみで、ポイントはありません。車庫の飾りは後日公開です。今獲得した分は残ります。",
  "資歷": "経歴",
  "這列車跑了多久": "この列車の運行期間",
  "首航": "初運行",
  "第一次上路": "初めて走る",
  "十日": "十日",
  "跑滿 10 天": "10日間走る",
  "百日": "百日",
  "跑滿 100 天": "100日間走る",
  "週年": "一周年",
  "跑滿 365 天": "365日間走る",
  "里程": "距離",
  "累計公里，不會歸零": "累計キロ数はリセットされません",
  "千里": "千キロ",
  "累計 1,000 公里": "累計 1,000 km",
  "萬里": "万キロ",
  "累計 10,000 公里": "累計 10,000 km",
  "環球": "地球一周",
  "累計 40,075 公里，繞地球一圈": "累計 40,075 km、地球一周",
  "奔月": "月まで",
  "累計 384,400 公里，到月球": "累計 384,400 km、月まで",
  "親手": "手動",
  "你親自按下發車的紀錄": "自分で発車させた記録",
  "百發": "百発",
  "親手發車 100 次": "手動発車を 100 回",
  "頭班": "始発",
  "親手發一班清晨 6 點前的車": "朝 6 時前に手動発車",
  "末班": "終電",
  "親手發一班晚上 11 點後的車": "夜 11 時以降に手動発車",
  "排班走過的路": "ダイヤで走った路線",
  "東線": "東線",
  "全程跑完臺東線": "台東線を全線走る",
  "南迴": "南廻",
  "翻過南迴線": "南廻線を越える",
  "環島": "環島",
  "單趟繞完臺灣一圈": "1 回の運行で台湾を一周",
  "走完竹南到彰化的海線": "竹南〜彰化の海線を走りきる",
  "上山": "登山",
  "開上阿里山線": "阿里山線を登る",
  "相遇": "出会い",
  "路上和真車的交會": "実車とのすれ違い",
  "初會": "初対面",
  "第一次和真車交會": "初めて実車とすれ違う",
  "百會": "百回",
  "交會真車 100 次": "実車と 100 回すれ違う",
  "千會": "千回",
  "交會真車 1,000 次": "実車と 1,000 回すれ違う",
  "本尊": "本物",
  "和同款真車交會": "同じ型式の実車とすれ違う",
  "手足": "兄弟",
  "和自己另一列自製車交會": "自分の別の列車とすれ違う",
  "時刻與地景": "時刻と風景",
  "什麼時候經過哪裡": "いつ、どこを通ったか",
  "日出時經過太麻里": "日の出に太麻里を通る",
  "落日": "夕日",
  "日落時走在海線上": "日没のときに海線を走る",
  "回歸": "回帰線",
  "穿過北回歸線": "北回帰線を越える",
  "跨夜": "日またぎ",
  "跑過午夜 12 點": "深夜 0 時をまたいで走る",
  "節日": "節目の日",
  "那一天它在線上": "その日に走っていた",
  "跨年": "年越し",
  "12/31 午夜還在跑": "12/31 の深夜 0 時に走っている",
  "除夕": "除夕",
  "除夕夜在線上": "旧正月の大みそかの夜に走っている",
  "生日": "誕生日",
  "首航週年當天在線上": "初運行の記念日に走っている",
  "天氣": "天気",
  "跟著車的時候才算": "追跡中だけ数えます",
  "資料來源：中央氣象署": "出典：中央気象署",
  "雨行": "雨中",
  "穿過雨區": "雨の区間を走る",
  "霧行": "霧中",
  "在霧裡跑完一段": "霧の中をひと区間走る",
  "放晴": "晴れ間",
  "出發時下雨、抵達時放晴": "出発時は雨、到着時は晴れ",
  "滿庫": "満線",
  "排滿 6 股": "6 線すべてを埋める",
  "招牌金字": "看板の金文字",
  "齊發": "一斉",
  "5 列同時在線上": "5 列車が同時に走る",
  "門架紅旗": "門型の赤旗",
  "三鐵": "三鉄",
  "臺鐵、高鐵、阿里山各有一列": "台鉄、高鉄、阿里山に 1 列車ずつ",
  "站前大鐘": "駅前の大時計",
  "6 列全是不同車款": "6 列車すべて違う型式",
  "車款牆": "型式の壁",
  "十萬": "十万キロ",
  "車隊累計 100,000 公里": "全体で累計 100,000 km",
  "里程碑": "里程標",
  "日不落": "不落",
  "一整天隨時都有一列在跑": "一日中いつも 1 列車は走っている",
  "屋頂塔燈": "屋上の塔灯",
  "原色": "元の色",
  "銅": "銅",
  "銀": "銀",
  "金": "金",
  "月光": "月光",
  "琺瑯紅": "ホーロー赤",
  "白手套": "白手袋",
  "雙線": "二重線",
});
// 車庫：7 天島民證、島民許願、開賣期間、印章簿送指定款（契約 v3 第 9 節，2026-12-08）。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "{day} 開賣": "On sale from {day}",
  "已結束": "Ended",
  "有效到 {date}": "Valid until {date}",
  "用 {cost} 點投 {n} 票": {"one": "Use {cost} points for {n} vote", "other": "Use {cost} points for {n} votes"},
  "已有通行證": "Pass active",
  "本月已換過": "Used this month",
  "{day} 開跑": "Opens {day}",
  "已截止": "Closed",
  "目前 {balance} 點，{n} 票要 {cost} 點。": {"one": "You have {balance} points. {n} vote costs {cost} points.", "other": "You have {balance} points. {n} votes cost {cost} points."},
  "7 天島民證有效到 {date}，到期後才能再換。": "Your 7-day Islander Pass is valid until {date}. You can get another after it expires.",
  "你已經有通行證，不用換島民證。": "You already have the Pass, so you don’t need an Islander Pass.",
  "這個月已經換過了（每月 {n} 次），下個月 1 日起可以再換。": {"one": "You’ve already used this month’s exchange ({n} per month). You can exchange again from the 1st of next month.", "other": "You’ve already used this month’s exchanges ({n} per month). You can exchange again from the 1st of next month."},
  "{day} 開始投票。": "Voting opens on {day}.",
  "這一期投票已經截止。": "Voting for this round has closed.",
  "{day} 開賣，開賣期間外不能兌換。": "On sale from {day}. It can’t be redeemed outside the sale period.",
  "開賣期間已經結束。已經換到的會一直保留。": "The sale period has ended. Anything you already redeemed stays yours.",
  "點數已經扣了，通行證還在開通。按重試會接著開通，開不成會退點。": "Points were deducted and the Pass is still being activated. Retry to continue; if activation fails, the points are refunded.",
  "暫時查不到通行證狀態，這次沒有扣點。請稍後重試。": "Couldn’t check your Pass status right now. No points were deducted. Please try again later.",
  "換到了！島民證有效到 {date}，用了 {cost} 點，還剩 {balance} 點。": {"one": "Done! Your Islander Pass is valid until {date}. Used {cost} points; {balance} point left.", "other": "Done! Your Islander Pass is valid until {date}. Used {cost} points; {balance} points left."},
  "投了 {n} 票給「{name}」，用了 {cost} 點，還剩 {balance} 點。": {"one": "Cast {n} vote for “{name}”. Used {cost} points; {balance} points left.", "other": "Cast {n} votes for “{name}”. Used {cost} points; {balance} points left."},
  "你已經有通行證，不用換島民證。這次沒有扣點。": "You already have the Pass, so you don’t need an Islander Pass. No points were deducted.",
  "上一張島民證還沒到期，到期後才能再換。這次沒有扣點。": "Your current Islander Pass hasn’t expired yet. You can get another after it expires. No points were deducted.",
  "這個月已經換過了，下個月 1 日起可以再換。這次沒有扣點。": "You’ve already exchanged this month. You can exchange again from the 1st of next month. No points were deducted.",
  "通行證沒有開通成功，點數已經退回。可以再按一次。": "The Pass couldn’t be activated, so your points were refunded. You can try again.",
  "這一期不在投票期間。這次沒有扣點。": "This round isn’t open for voting. No points were deducted.",
  "不在開賣期間，這次沒有扣點。": "It’s outside the sale period. No points were deducted.",
  "要先蓋到指定的章才能兌換。這次沒有扣點。": "You need the required stamps before redeeming this. No points were deducted.",
  "已領走「{name}」": "Claimed “{name}”",
  "蓋滿了！「{name}」送給你，不扣點數。": "Complete! “{name}” is yours, no points needed.",
  "蓋滿了！「{name}」你已經有了。": "Complete! You already own “{name}”.",
  "蓋滿 {n} 個，送「{name}」": "Collect all {n} to get “{name}”",
  "7 天島民證": "7-day Islander Pass",
  "用 {points} 點換 {days} 天通行證功能，每月最多換 {n} 次。": {"one": "Exchange {points} points for {days} days of Pass features, up to {n} time a month.", "other": "Exchange {points} points for {days} days of Pass features, up to {n} times a month."},
  "兌換": "Redeem",
  "投票中，{day} 截止": "Voting open until {day}",
  "投票中": "Voting open",
  "得票最高，{day} 上架": "Top vote, arriving {day}",
  "得票最高": "Top vote",
  "{n} 票": {"one": "{n} vote", "other": "{n} votes"},
  "你投了 {n} 票": "Your votes: {n}",
  "投票": "Vote",
  "一票 {points} 點，可以投很多票。得票最高的做成兌換品，投給它的人上架時直接拿到；沒選上的票留到下一期。": "Each vote costs {points} points, and you can vote as many times as you like. The top pick becomes a redeemable item, and everyone who voted for it gets it when it launches. Votes for the others carry over to the next round.",
  "你這一期一共投了 {n} 票。": {"one": "You’ve cast {n} vote this round.", "other": "You’ve cast {n} votes this round."},
  "用 {points} 點換 {days} 天通行證功能，每月最多換 {n} 次。不送每月點數，錄程也沒有加成。": {"one": "Exchange {points} points for {days} days of Pass features, up to {n} time a month. Monthly points and the recording bonus aren’t included.", "other": "Exchange {points} points for {days} days of Pass features, up to {n} times a month. Monthly points and the recording bonus aren’t included."},
  "投給「{name}」": "Vote for “{name}”",
  "目前 {votes} 票，你投了 {n} 票。": "Total votes: {votes}. Yours: {n}.",
  "島民證與島民許願": "Islander Pass and Islander Wish",
  "票數": "Votes",
  "少一票": "One fewer vote",
  "多一票": "One more vote",
  "投票處理中…": "Submitting vote…",
  "目前 {balance} 點，換一張要 {cost} 點。": {"one": "You have {balance} point. One pass costs {cost} points.", "other": "You have {balance} points. One pass costs {cost} points."},
  "蓋滿這組的獎勵：不扣點數，一組只能領一次。": "Reward for completing this set: no points are deducted, and each set can be claimed once.",
  "需要登入才能投票。": "Sign in to vote.",
  "還沒確認投票結果。重試會沿用同一筆，不會重複扣。": "Your vote isn’t confirmed yet. Retrying reuses the same request, so nothing is charged twice.",
  "已讀到最新點數，確認後再按一次投票。": "Loaded your latest points. Check them, then vote again.",
  "你已經有這款車了。": "You already own this train.",
  "投票沒有完成。": "The vote didn’t go through.",
  "另一筆兌換還沒確認，請先處理那一筆。": "Another redemption isn’t confirmed yet. Finish that one first.",
});
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "{day} 開賣": "{day} 販売開始",
  "已結束": "終了",
  "有效到 {date}": "{date} まで有効",
  "用 {cost} 點投 {n} 票": "{cost}ポイントで {n} 票投票",
  "已有通行證": "パス利用中",
  "本月已換過": "今月は交換済み",
  "{day} 開跑": "{day} 開始",
  "已截止": "締め切り",
  "目前 {balance} 點，{n} 票要 {cost} 點。": "現在 {balance}ポイント、{n} 票で {cost}ポイントです。",
  "7 天島民證有效到 {date}，到期後才能再換。": "7 日間島民パスは {date} まで有効です。期限が切れてから次を交換できます。",
  "你已經有通行證，不用換島民證。": "すでにパスをお持ちなので、島民パスは不要です。",
  "這個月已經換過了（每月 {n} 次），下個月 1 日起可以再換。": "今月はもう交換済みです（月 {n} 回まで）。来月 1 日からまた交換できます。",
  "{day} 開始投票。": "{day} から投票できます。",
  "這一期投票已經截止。": "この回の投票は締め切りました。",
  "{day} 開賣，開賣期間外不能兌換。": "{day} 販売開始です。販売期間外は交換できません。",
  "開賣期間已經結束。已經換到的會一直保留。": "販売期間は終了しました。交換済みのものはずっと残ります。",
  "點數已經扣了，通行證還在開通。按重試會接著開通，開不成會退點。": "ポイントは差し引かれ、パスは有効化の途中です。再試行で続きを行い、有効化できなければポイントを返します。",
  "暫時查不到通行證狀態，這次沒有扣點。請稍後重試。": "現在パスの状態を確認できません。ポイントは差し引かれていません。しばらくしてから再試行してください。",
  "換到了！島民證有效到 {date}，用了 {cost} 點，還剩 {balance} 點。": "交換しました！島民パスは {date} まで有効です。{cost}ポイント使い、残りは {balance}ポイントです。",
  "投了 {n} 票給「{name}」，用了 {cost} 點，還剩 {balance} 點。": "「{name}」に {n} 票投票しました。{cost}ポイント使い、残りは {balance}ポイントです。",
  "你已經有通行證，不用換島民證。這次沒有扣點。": "すでにパスをお持ちなので、島民パスは不要です。ポイントは差し引かれていません。",
  "上一張島民證還沒到期，到期後才能再換。這次沒有扣點。": "前の島民パスがまだ有効です。期限が切れてから交換できます。ポイントは差し引かれていません。",
  "這個月已經換過了，下個月 1 日起可以再換。這次沒有扣點。": "今月はもう交換済みです。来月 1 日からまた交換できます。ポイントは差し引かれていません。",
  "通行證沒有開通成功，點數已經退回。可以再按一次。": "パスを有効にできなかったため、ポイントを返しました。もう一度お試しください。",
  "這一期不在投票期間。這次沒有扣點。": "この回は投票期間外です。ポイントは差し引かれていません。",
  "不在開賣期間，這次沒有扣點。": "販売期間外です。ポイントは差し引かれていません。",
  "要先蓋到指定的章才能兌換。這次沒有扣點。": "指定のスタンプを集めてから交換できます。ポイントは差し引かれていません。",
  "已領走「{name}」": "「{name}」を受け取り済み",
  "蓋滿了！「{name}」送給你，不扣點數。": "そろいました！「{name}」をプレゼント。ポイントは使いません。",
  "蓋滿了！「{name}」你已經有了。": "そろいました！「{name}」はすでに持っています。",
  "蓋滿 {n} 個，送「{name}」": "{n} 個そろえると「{name}」をプレゼント",
  "7 天島民證": "7 日間島民パス",
  "用 {points} 點換 {days} 天通行證功能，每月最多換 {n} 次。": "{points}ポイントで {days} 日間パスの機能が使えます。月 {n} 回まで。",
  "兌換": "交換",
  "投票中，{day} 截止": "投票受付中・{day} 締め切り",
  "投票中": "投票受付中",
  "得票最高，{day} 上架": "最多得票・{day} 登場",
  "得票最高": "最多得票",
  "{n} 票": "{n} 票",
  "你投了 {n} 票": "あなたの票 {n}",
  "投票": "投票",
  "一票 {points} 點，可以投很多票。得票最高的做成兌換品，投給它的人上架時直接拿到；沒選上的票留到下一期。": "1 票 {points}ポイントで、何票でも投票できます。最多得票の候補が交換品になり、投票した人は登場時にそのまま受け取れます。選ばれなかった票は次の回に持ち越されます。",
  "你這一期一共投了 {n} 票。": "この回は合計 {n} 票投票しました。",
  "用 {points} 點換 {days} 天通行證功能，每月最多換 {n} 次。不送每月點數，錄程也沒有加成。": "{points}ポイントで {days} 日間パスの機能が使えます。月 {n} 回まで。毎月のポイントと記録のボーナスは付きません。",
  "投給「{name}」": "「{name}」に投票",
  "目前 {votes} 票，你投了 {n} 票。": "現在 {votes} 票、あなたは {n} 票。",
  "島民證與島民許願": "島民パスと島民の願い",
  "票數": "票数",
  "少一票": "1 票減らす",
  "多一票": "1 票増やす",
  "投票處理中…": "投票を処理中…",
  "目前 {balance} 點，換一張要 {cost} 點。": "現在 {balance}ポイント、1 回の交換は {cost}ポイントです。",
  "蓋滿這組的獎勵：不扣點數，一組只能領一次。": "このセットをそろえた報酬です。ポイントは差し引かれず、1 セットにつき 1 回だけです。",
  "需要登入才能投票。": "投票するにはログインが必要です。",
  "還沒確認投票結果。重試會沿用同一筆，不會重複扣。": "投票の結果をまだ確認できていません。再試行しても同じ投票として扱われ、二重に差し引かれません。",
  "已讀到最新點數，確認後再按一次投票。": "最新のポイントを読み込みました。確認してからもう一度投票してください。",
  "你已經有這款車了。": "この車両はすでに持っています。",
  "投票沒有完成。": "投票が完了しませんでした。",
  "另一筆兌換還沒確認，請先處理那一筆。": "別の交換がまだ確認できていません。先にそちらを済ませてください。",
});
// 聖誕老人雪橇（xmas-sleigh-1210）：找聖誕老人鈕、跟車小卡、提示。
Object.assign(window.RAIL_I18N_MESSAGES.en, {
  "找聖誕老人": "Find Santa",
  "找聖誕老人——鏡頭飛到聖誕老人雪橇；休息中就告訴你下一趟幾點從哪出發": "Find Santa — fly to Santa’s sleigh; if he’s resting, see when and where he leaves next",
  "聖誕老人": "Santa",
  "聖誕老人雪橇": "Santa’s sleigh",
  "聖誕老人在{station}休息": "Santa is resting at {station}",
  "{time} 出發往{to}": "Leaves at {time} for {to}",
  "聖誕老人正從{from}往{to}": "Santa is on his way from {from} to {to}",
  "預計 {time} 抵達{to}": "Arrives at {to} around {time}",
  "聖誕老人到{station}了": "Santa has arrived at {station}",
  "今天的行程跑完了，明天見": "That’s all of today’s trips. See you tomorrow!",
  "每年 12/1～1/6 在台鐵路線上跑，大家在同一個時間看到的是同一台。": "Every year from Dec 1 to Jan 6, Santa runs on TRA lines, and everyone sees the same sleigh at the same time.",
  "聖誕老人在{station}休息，{time} 出發往{to}": "Santa is resting at {station} and leaves at {time} for {to}",
  "聖誕老人今天的行程跑完了，停在{station}，明天見": "Santa has finished today’s trips and is parked at {station}. See you tomorrow!",
});
// 聖誕老人雪橇（xmas-sleigh-1210）：找聖誕老人鈕、跟車小卡、提示。
Object.assign(window.RAIL_I18N_MESSAGES.ja, {
  "找聖誕老人": "サンタを探す",
  "找聖誕老人——鏡頭飛到聖誕老人雪橇；休息中就告訴你下一趟幾點從哪出發": "サンタを探す—サンタのそりへ移動。休憩中なら次の出発時刻と駅を表示",
  "聖誕老人": "サンタ",
  "聖誕老人雪橇": "サンタのそり",
  "聖誕老人在{station}休息": "サンタは{station}で休憩中",
  "{time} 出發往{to}": "{time} {to}へ出発",
  "聖誕老人正從{from}往{to}": "サンタが{from}から{to}へ向かっています",
  "預計 {time} 抵達{to}": "{to}に{time}ごろ到着予定",
  "聖誕老人到{station}了": "サンタが{station}に到着しました",
  "今天的行程跑完了，明天見": "今日の運行はおしまい。また明日",
  "每年 12/1～1/6 在台鐵路線上跑，大家在同一個時間看到的是同一台。": "毎年 12/1～1/6 は台湾鉄路の路線を走ります。同じ時刻なら誰が見ても同じそりです。",
  "聖誕老人在{station}休息，{time} 出發往{to}": "サンタは{station}で休憩中、{time} {to}へ出発",
  "聖誕老人今天的行程跑完了，停在{station}，明天見": "サンタの今日の運行はおしまい。{station}で休んでいます。また明日",
});
