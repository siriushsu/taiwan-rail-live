// 收藏由護照推導；這裡不另存進度，也不把地圖的推定派車當成實際車型紀錄。
(() => {
  'use strict';
  const RULES = [
    ['emu3000','stock','emu3000'], ['temu1000','stock','taroko'], ['temu2000','stock','puyuma'],
    ['e1000','stock','pp'], ['dr3100','stock','dr3100'], ['e200','stock','chukuang'],
    ['emu500','stock','local'], ['emu900','stock','fast-local'],
    ['blue','named','blue-train'], ['haifeng','named','haifeng'],
    ['700t','system','thsr_sched'], ['dl38','system','afr_sched'],
  ].map(([model,category,id]) => ({model,category,id}));
  const ruleByModel = new Map(RULES.map(r => [r.model,r]));
  // 穩定的產品里程碑；不是實際搭過該車型的推定。既有章仍以 OR 條件帶入。
  const GOALS = {"c301":{"metric":"stations","need":2},"c321":{"metric":"stations","need":4},"c341":{"metric":"stations","need":6},"c371":{"metric":"stations","need":8},"c381":{"metric":"stations","need":12},"val256":{"metric":"stations","need":16},"wenhu":{"metric":"stations","need":20},"airportlocal":{"metric":"stations","need":24},"airportexpress":{"metric":"stations","need":28},"y100":{"metric":"stations","need":32},"sanying":{"metric":"stations","need":36},"taichung":{"metric":"stations","need":40},"kaohsiung":{"metric":"stations","need":45},"danhai":{"metric":"stations","need":50},"ankeng":{"metric":"stations","need":60},"caf":{"metric":"stations","need":70},"citadis":{"metric":"stations","need":80},"emu500":{"metric":"rides","need":1},"emu600":{"metric":"rides","need":2},"emu700":{"metric":"rides","need":3},"emu800":{"metric":"rides","need":4},"emu800r":{"metric":"rides","need":5},"emu900":{"metric":"rides","need":6},"dr1000":{"metric":"rides","need":8},"dr3100":{"metric":"rides","need":10},"temu1000":{"metric":"rides","need":12},"temu2000":{"metric":"rides","need":15},"emu3000":{"metric":"rides","need":18},"e1000":{"metric":"rides","need":20},"e500":{"metric":"rides","need":25},"emu100":{"metric":"rides","need":30},"emu1200":{"metric":"rides","need":35},"dr2700":{"metric":"rides","need":40},"ck124":{"metric":"rides","need":50},"dt668":{"metric":"rides","need":75},"ct273":{"metric":"rides","need":100},"e200":{"metric":"km","need":50},"e300":{"metric":"km","need":100},"e400":{"metric":"km","need":150},"r20":{"metric":"km","need":200},"r100":{"metric":"km","need":250},"r150":{"metric":"km","need":300},"r180":{"metric":"km","need":400},"r200":{"metric":"km","need":500},"dhl100":{"metric":"km","need":600},"juguang":{"metric":"km","need":700},"ppcoach":{"metric":"km","need":800},"bluecoach":{"metric":"km","need":900},"mingricoach":{"metric":"km","need":1000},"blue":{"metric":"km","need":1200},"haifeng":{"metric":"km","need":1500},"shanlan":{"metric":"km","need":1800},"mingri":{"metric":"km","need":2000},"700t":{"metric":"km","need":2500},"c35":{"metric":"km","need":350},"f35":{"metric":"km","need":450},"ck3":{"metric":"km","need":550},"n35":{"metric":"km","need":850},"ch35":{"metric":"km","need":1050},"bh35":{"metric":"km","need":1300},"dl25":{"metric":"branches","need":1},"dl38":{"metric":"branches","need":2},"dl39":{"metric":"branches","need":3},"dl45":{"metric":"branches","need":4},"alicoach":{"metric":"branches","need":1},"hinoki":{"metric":"branches","need":2},"fushen":{"metric":"branches","need":3},"xuyue":{"metric":"branches","need":4},"dr3000":{"metric":"redeem","item":"train:dr3000"},"ct250":{"metric":"redeem","item":"train:ct250"},"fuxing":{"metric":"redeem","item":"train:fuxing"},"emu300":{"metric":"redeem","item":"train:emu300"},"tengyun":{"metric":"redeem","item":"train:tengyun"},"emu200":{"metric":"redeem","item":"train:emu200"},"dr2800":{"metric":"redeem","item":"train:dr2800"},"e100":{"metric":"redeem","item":"train:e100"},"s200":{"metric":"redeem","item":"train:s200"},"shay31":{"metric":"redeem","item":"train:shay31"},"tsc346":{"metric":"redeem","item":"train:tsc346"},"wufen":{"metric":"redeem","item":"train:wufen"},"s400":{"metric":"redeem","item":"train:s400"},"emu400":{"metric":"redeem","item":"train:emu400"},"pc32701":{"metric":"redeem","item":"train:pc32701"},"sa32820":{"metric":"redeem","item":"train:sa32820"},"shinkansen0":{"metric":"redeem","item":"train:shinkansen0"},"ck101":{"metric":"redeem","item":"train:ck101"},"xmas-emu3000":{"metric":"redeem","item":"train:xmas-emu3000"},"emu900-rescue":{"metric":"redeem","item":"train:emu900-rescue"}};
  // 用點數兌換的車款（goal.metric＝'redeem'，goal.item＝兌換品 id）：價格讀規則檔 chips.items（snapshot.itemPrices），
  // 沒列價格的不出現；換到的（錢包 chips-me 的 items，snapshot.items）照樣在、算入庫。goal.need 換成價格，畫面照它寫「用 N 點兌換」。
  function collection(snapshot, models) {
    const {coll, rides = [], special, stationCount = 0, itemPrices = {}, items = []} = snapshot;
    const progress = {rides:rides.length, km:rides.reduce((n,r)=>n+Math.max(0,Number(r.km)||0),0), stations:stationCount, branches:coll?.branch?.size||0};
    return Object.entries(models).map(([id,model]) => {
      const legacy = ruleByModel.get(id), goal = GOALS[id];
      if (goal.metric === 'redeem') {
        const price = Object.hasOwn(itemPrices, goal.item) ? itemPrices[goal.item] : null, owned = items.includes(goal.item);
        if (!owned && !(Number.isInteger(price) && price > 0)) return null;
        return {id, model, rule:{category:'redeem',id:goal.item}, goal:{...goal,need:price}, now:0, owned, earned:owned, date:'', label:''};
      }
      let earned = false, date = '', label = '';
      if (legacy?.category === 'system') {
        const matches = rides.filter(r => r.sys === legacy.id);
        earned = matches.length > 0;
        date = matches.map(r => r.date || '').filter(Boolean).sort()[0] || '';
        label = model.system;
      } else if (legacy) {
        earned = !!coll?.[legacy.category]?.has(legacy.id);
        date = coll?.at?.[legacy.category + '|' + legacy.id] || '';
        const list = legacy.category === 'stock' ? special?.rollingStock : special?.namedTrains;
        label = list?.find(x => x.id === legacy.id)?.name || model.name;
      }
      const now = progress[goal.metric], owned = earned || now >= goal.need;
      return {id, model, rule:legacy || {category:'progress',id:goal.metric}, goal, now, owned, earned, date:earned?date:'', label};
    }).filter(Boolean);
  }
  function goalText(row) {
    const keys={rides:'完乘 {count} 趟',km:'累積旅程 {count} 公里',stations:'收集 {count} 座車站',branches:'取得 {count} 枚支線章'};
    return tr(keys[row.goal.metric],{count:row.goal.need});
  }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let host, dialog, rows = [], selected, filter = 'all', demo = false;
  let active = false, renderer, raf = 0, auto = false, yaw = -.55, elevation = .39, last = 0, resize, visibility;
  // 手勢、滑鼠照主地圖（rail-3d/map-gestures.js）。panX／panY＝焦點在地面上挪開的量（世界座標），⌂ 與換格歸零。
  let zoom=1,panX=0,panY=0,gestures=[],gestureModule;
  // 全畫面觀看（同 App，見 native build/garage-web-port/全螢幕-設計.md）：fsHistory＝CSS 備案推過一筆瀏覽紀錄，返回手勢靠它退出。
  let fs=false,fsScroll=0,fsHistory=false;
  let mode='model',running=false,direction=1,distance=0,travelTime=0,inView=true,period='day';
  // 第 4 格「場景」開場景頁（三端同一套規則）：場景是主角，畫哪一座看 frameScene，不由車款推；頁上一排場景鈕就地換座。
  // 預設車庫「田園小站」每款車都能跑、永遠能進；已做好的幾座照場景規則（train-garage-scenes.js 的 RailGarageSceneRules：台鐵景跑
  // 所有台鐵車、阿里山跑林鐵車；同系統分兩座的規則再列車款）跑那個系統的車，照錢包的已解鎖清單進，
  // 鎖著的點了開兌換視窗（見下面「兌換專屬場景」）。沒有錢包（沒登入、展示模式）只有田園小站，不出場景列與場景鈕。
  // 已做好的場景要跟 rail-3d/garage-diorama.js 的 SCENES 一致。
  const DEFAULT_SCENE='paddy',DEFAULT_PLACE='預設車庫・田園小站',BUILT_SCENES=new Set(['south-coast','alishan','viaduct','shifen','xmas-2026','duoliang','crossing','guanghua','taipei-metro','wenhu','airport-mrt','ntpc-metro','ntpc-lrt','taichung-metro','kaohsiung-metro','kaohsiung-lrt','thsr','hsinchu','tainan','taichung-old','chiayi','baoan','jiji','dongshan','kaohsiung-old','haixian','shengxing','taipei-under','spring-2027']);
  // 場景格、場景鈕用的短名（阿里山那座用線名，不用它畫的那段「之字形」）。
  const SCENE_SHORT={paddy:'田園小站','south-coast':'南迴海岸',shifen:'十分老街','spring-2027':'新春老街','xmas-2026':'聖誕環島',viaduct:'站前街',alishan:'阿里山林鐵',duoliang:'多良車站',crossing:'街角平交道',guanghua:'光華街','taipei-metro':'劍潭站',wenhu:'動物園站','airport-mrt':'山鼻站','ntpc-metro':'陶瓷老街站','ntpc-lrt':'淡水漁人碼頭站','taichung-metro':'文心森林公園站','kaohsiung-metro':'美麗島站','kaohsiung-lrt':'駁二大義站',thsr:'高鐵新竹站',hsinchu:'新竹車站',tainan:'台南車站','taichung-old':'台中舊站',chiayi:'嘉義車站',baoan:'保安車站',jiji:'集集車站',dongshan:'冬山車站','kaohsiung-old':'高雄車站',haixian:'大山車站',shengxing:'勝興車站','taipei-under':'台北車站'};
  // trainView＝原型的「陪它走走」（跟著車看），手機寬預設開。frameCars＝這次開著場景頁時各座最後看的車：換座時記下，每次打開場景頁清空。
  let trainView=false,frameScene='',frameCars=new Map(),viewScene='',viewPending=false,sceneMeta=null,loadedScene='';
  // 第 4 格點下去開「場景頁」：蓋住整個車庫的 9-29 外框頁（網頁分支 garage/scene-03 的 garage-scene.html；規格與對照稿在
  // native build/garage-web-port/scene-frame-mock/）。開著時 mode＝'scene'，frameBack＝點之前那一格，離開就回到那一格。
  // 各座文字：全景鈕、三個時段（白天／黃昏／夜晚）、載入字、最底說明；前四座照 9-29，田園小站與多良、平交道、光華街是新寫的。
  // rowScroll＝下次畫場景鈕列時把選中那格捲進畫面（開頁、換座時）。
  let frameBack='',rowScroll=false;
  const tab=()=>frameBack||mode;
  const FRAME_PERIODS=['day','sunset','night'],FRAME_TEXT={
    'south-coast':['山海全景',['晴日','夕照','入夜'],'正在把小車搬到海邊…','南迴海岸 · 微縮印象'],
    viaduct:['高架全景',['平原晴日','黃昏側光','月台夜燈'],'正在把小車送上高架…','西部幹線高架 · 微縮印象'],
    shifen:['老街全景',['山谷晴日','黃昏放燈','老街夜燈'],'正在把小車開進老街…','平溪線十分老街 · 微縮印象'],
    'spring-2027':['老街全景',['新春晴日','黃昏放燈','年夜燈火'],'正在把小車開進老街…','平溪線十分老街・新春 · 微縮印象'],
    'xmas-2026':['全島全景',['聖誕清晨','平安夜黃昏','聖誕夜'],'正在把小車開上環島線…','聖誕環島・全島點燈 · 微縮台灣'],
    alishan:['山林全景',['山中晴日','午後斜光','林間夜色'],'正在把小車帶進森林…','阿里山林鐵 · 微縮印象'],
    paddy:['田園全景',['稻田晴日','黃昏收工','小站夜燈'],'正在把小車開進田園小站…','田園小站 · 微縮印象'],
    duoliang:['海景全景',['海邊晴日','黃昏海色','月台夜色'],'正在把小車開到多良…','南迴線多良車站 · 微縮印象'],
    crossing:['街角全景',['街角晴日','黃昏車流','路口夜燈'],'正在把小車開到平交道…','街角平交道 · 微縮印象'],
    guanghua:['街區全景',['巷口晴日','黃昏斜陽','涵洞夜燈'],'正在把小車開過光華街…','台南光華街 · 微縮印象'],
    'taipei-metro':['劍潭全景',['河岸晴日','圓山夕照','夜市燈火'],'正在把小車送上劍潭站…','淡水信義線劍潭站 · 微縮印象'],
    wenhu:['動物園全景',['木柵晴日','貓纜夕照','茶山夜燈'],'正在把小車送上動物園站…','文湖線動物園站 · 微縮印象'],
    'airport-mrt':['山鼻全景',['田野晴日','埤塘夕照','航燈入夜'],'正在把小車送上山鼻站…','機場捷運山鼻站 · 微縮印象'],
    'ntpc-metro':['陶瓷老街全景',['磚窯晴日','陶坊夕照','老街燈火'],'正在把小車送上陶瓷老街站…','三鶯線陶瓷老街站 · 微縮印象'],
    'ntpc-lrt':['漁人碼頭全景',['河口晴日','淡水夕照','橋燈入夜'],'正在把小車送上淡水漁人碼頭站…','淡海輕軌淡水漁人碼頭站 · 微縮印象'],
    'taichung-metro':['森林公園全景',['公園晴日','劇場夕照','文心夜色'],'正在把小車送上文心森林公園站…','台中捷運綠線文心森林公園站 · 微縮印象'],
    'kaohsiung-metro':['美麗島全景',['港都晴日','港都夕照','穹頂夜光'],'正在把小車送進美麗島站…','高雄捷運美麗島站 · 微縮印象'],
    'kaohsiung-lrt':['駁二全景',['港邊晴日','港灣夕照','倉庫夜色'],'正在把小車送進駁二大義站…','高雄輕軌駁二大義站 · 微縮印象'],
    thsr:['新竹站全景',['風城晴日','竹塹夕照','風帆夜色'],'正在把小車送上高鐵新竹站…','台灣高鐵新竹站 · 微縮印象'],
    hsinchu:['新竹車站全景',['風城午後','東門夕照','鐘塔夜色'],'正在把小車送進新竹車站…','新竹車站 · 微縮印象'],
    tainan:['台南車站全景',['府城晴日','鳳凰木夕照','圓環夜色'],'正在把小車送進台南車站…','台南車站 · 微縮印象'],
    'taichung-old':['台中舊站全景',['紅磚晴日','綠空夕照','紅磚夜色'],'正在把小車送進台中舊站…','台中舊站 · 微縮印象'],
    chiayi:['嘉義車站全景',['諸羅晴日','水塔夕照','林鐵夜色'],'正在把小車送進嘉義車站…','嘉義車站 · 微縮印象'],
    baoan:['保安車站全景',['永保晴日','蔗田夕照','椰影夜色'],'正在把小車送進保安車站…','保安車站 · 微縮印象'],
    jiji:['集集車站全景',['山城晴日','綠隧夕照','山城夜色'],'正在把小車送進集集車站…','集集車站 · 微縮印象'],
    dongshan:['冬山車站全景',['瓜棚晴日','蘭陽夕照','拱棚夜色'],'正在把小車送進冬山車站…','冬山車站 · 微縮印象'],
    'kaohsiung-old':['高雄車站全景',['港都晴日','綠之丘夕照','燈籠夜色'],'正在把小車送進高雄車站…','高雄車站 · 微縮印象'],
    haixian:['大山車站全景',['海風晴日','海線夕照','海岸夜色'],'正在把小車送進大山車站…','大山車站 · 微縮印象'],
    shengxing:['勝興車站全景',['山線晴日','隧道夕照','老街夜色'],'正在把小車送進勝興車站…','勝興車站 · 微縮印象'],
    'taipei-under':['台北車站全景',['北門晴日','市民大道夕照','都心夜色'],'正在把小車送進台北車站…','台北車站 · 微縮印象'],
  };
  // 手機預設關陰影、像素比 1（10-30 A54 量測），只用在場景頁。
  const lite=matchMedia('(pointer:coarse) and (hover:none)');
  // 這款車能不能進這座（車款目錄的系統對場景規則）；地名也取場景規則，同 App manifest 的 cars 與 place。
  const sceneRule=scene=>BUILT_SCENES.has(scene)?globalThis.RailGarageSceneRules?.[scene]:null;
  const runsIn=(row,scene)=>{if(scene===DEFAULT_SCENE)return true;const r=sceneRule(scene);return !!row&&!!r&&row.model.system===r.system&&(!r.cars||r.cars.includes(row.id));};
  const scenePlace=scene=>scene===DEFAULT_SCENE?DEFAULT_PLACE:sceneRule(scene)?.place||'';
  // 場景清單：田園小站排第一，後面是錢包裡可兌換、這裡也做好的那幾座。能進＝田園小站，或錢包的已解鎖清單有它。
  const sceneList=ctx=>ctx?[DEFAULT_SCENE,...ctx.scenes]:[DEFAULT_SCENE];
  const sceneOpen=(ctx,scene)=>scene===DEFAULT_SCENE||!!ctx?.ledger?.unlocked.includes(scene);
  // 每座跑的車：田園小站＝全部車款，其他＝場景規則那個系統的車；已入庫的排前面，其餘照目錄順序。
  // 聖誕換裝（兌換品，rail-3d/xmas-outfit.js）：錢包有這款車那個系統的列車換裝、這座場景那個系統的車站換裝就換（田園小站跟著車款的系統）。
  // 穿不穿（季節 12/1～1/6、「聖誕換裝」開關）跟地圖同一支 wornOutfits 判斷；worn 在 refresh（錢包變了 host 會叫）、renderer 載好、按開關時重算。
  // 只換已入庫的車（renderer 那邊再看 row.owned）；聖誕燈光列車本身就是聖誕彩繪，不再套（modelOutfitSystem 回 null）。
  let outfitApi=null,worn=null;
  const wornNow=()=>{const items=walletCtx()?.ledger?.outfits;return outfitApi&&items?outfitApi.wornOutfits(items):null;};
  function outfitFor(row,scene){
    if(!worn||!row)return null;const sys=outfitApi.modelOutfitSystem(row.id,row.model.system),place=!scene?null:outfitApi.outfitSystem(scene===DEFAULT_SCENE?row.model.system:sceneRule(scene)?.system);
    return {train:!!sys&&worn.train.has(sys),station:!!place&&worn.station.has(place)};
  }
  function roster(scene){const cars=rows.filter(r=>runsIn(r,scene));return [...cars.filter(r=>r.owned),...cars.filter(r=>!r.owned)];}
  // 換到某座時選哪台車：這次在那座最後看的 > 目前的車（跑得了那座的話）> 那座第一款已入庫的 > 那座第一款。
  function pickCar(scene){const cars=roster(scene),had=frameCars.get(scene);return (cars.find(r=>r.id===had)||cars.find(r=>r.id===selected)||cars[0])?.id;}
  const inFilter=r=>filter==='all'||(filter==='owned'?r.owned:r.rule&&!r.owned);
  const maxZoom=()=>mode==='scene'?1.8:3;
  function scenePeriod(){const now=new Date(),h=(now.getUTCHours()+8)%24+now.getUTCMinutes()/60;return h>=5&&h<7?'sunrise':h>=7&&h<17?'day':h>=17&&h<19?'sunset':'night';}
  // 時段選擇，記在這台裝置：auto＝照台灣時間（scenePeriod），其餘固定。舞台只有海岸行旅有天色，選單只在那一格出現；場景頁開時用它當起點，頁上的時段鈕照舊、只管開著的這段。
  const PERIOD_KEY='trainmap-garage-period-v1',PERIOD_CHOICES=[['auto','自動'],['sunrise','日出'],['day','藍天'],['sunset','黃昏'],['night','星空']];
  let periodChoice='auto';
  function savedPeriodChoice(){try{const v=localStorage.getItem(PERIOD_KEY);if(PERIOD_CHOICES.some(([id])=>id===v))return v;}catch{}return 'auto';}
  const pickedPeriod=()=>periodChoice==='auto'?scenePeriod():periodChoice;
  function resetView(){zoom=1;panX=panY=0;for(const g of gestures)g.stop();
    // 場景頁的預設角度各座不同（SCENES 的 yaw／仰角）；模組還沒載完先用田園小站那組，載完再補一次（同 App）。
    if(mode==='scene'){viewScene=frameScene;const m=sceneMeta?.[viewScene];viewPending=!m;yaw=m?(trainView?m.trainYaw??m.yaw:m.yaw):-1.12;elevation=trainView?(m?m.train:.5):(m?m.world:.58);return;}
    yaw=mode==='track'?-Math.PI/2:mode==='loop'?-.9:-.55;elevation=mode==='track'?.16:mode==='loop'?.8:.39;}
  function clampView(){if(mode==='loop')elevation=Math.max(.25,Math.min(1.35,elevation));if(mode==='scene')elevation=Math.max(.2,Math.min(1.2,elevation));if(mode==='track'){yaw=Math.max(-Math.PI/2-.20,Math.min(-Math.PI/2+.20,yaw));elevation=Math.max(.08,Math.min(.30,elevation));}}
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const tr = (key, values) => host.t(key, values);
  const $ = sel => dialog.querySelector(sel);
  // 兌換車款沒換到：第二行寫兌換狀態（「用 150 點兌換」「還差 N 點」，同 App GarageRedeemCopy）；沒有錢包（沒登入、展示模式）照「待收集」。
  // 標題、車款選單放不下會換行；「·」前接不斷行空白，留在上一行尾，不掉到下一行開頭。
  const keepDot=text=>text.replace(/ · /g,'\u00a0· ');
  const status = row => row.owned ? tr('已入庫') : redeemable(row) ? redeemView(walletCtx(),row.rule.id).status : tr('待收集');
  const redeemable = row => row.rule.category==='redeem' && !row.owned && !!walletCtx();
  let itemPrices = {};
  function data() {
    const snapshot = host.snapshot();itemPrices = snapshot?.itemPrices || {};
    rows = collection(snapshot, globalThis.RailGarageCatalog || {});
    if (!demo) shareOwned();
    if (demo) for (const row of rows) if (['emu3000','e200','e1000','700t','blue','temu2000'].includes(row.id)) {
      row.owned = true; row.date = ''; // 展示只改此輪檢視物件，不寫入護照。
    }
  }
  // 開列車（drive/core/unlock.js）讀這份：車庫入庫的車在遊戲裡直接能開，兩邊車款代號相同。只加不減，錢包還沒讀到時不會少掉換來的車。
  const DRIVE_KEY='railisland.drive.garage';
  function shareOwned(){try{const had=JSON.parse(localStorage.getItem(DRIVE_KEY))||[],all=[...new Set([...had,...rows.filter(r=>r.owned).map(r=>r.id)])];if(all.length>had.length)localStorage.setItem(DRIVE_KEY,JSON.stringify(all));}catch{}}
  let renderSession = 0, modelTicket = 0, loadedId = '', loadedMode = '', rendererPromise, gridKey = '';
  async function startRenderer() {
    const session=++renderSession;
    try {
      const module=await import('./rail-3d/garage-renderer.js');
      if(!active||session!==renderSession)return;
      sceneMeta=module.SCENES;outfitApi=module;worn=wornNow();showOutfits();
      renderer=module.createRenderer(()=>{auto=running=false;modelTicket++;renderer?.dispose();renderer=null;loadedId='';if(dialog?.open){setFullscreen(false);$('.g-fallback').textContent=tr('這個裝置暫時無法顯示 3D，收藏紀錄與來源仍可查看。');$('.g-fallback').hidden=false;$('.g-retry').hidden=false;$('.g-fs').hidden=true;if(frameBack)frameNotice(tr('這個裝置暫時無法顯示 3D，收藏紀錄與來源仍可查看。'),true);showControls();}});
      renderer.festoon({still:reduced.matches});
    } catch { renderer=null; }
  }
  async function loadSelected() {
    const ticket=++modelTicket, id=selected, row=rows.find(r=>r.id===id), scene=mode==='scene'?frameScene:'', view=$(scene?'.g-sf-view':'.g-view');
    loadedId='';delete view.dataset.rendered;
    view.getContext('2d').clearRect(0,0,view.width,view.height);
    if(scene)frameNotice(tr(FRAME_TEXT[scene][2]));
    else{$('.g-fallback').textContent=tr('小車載入中…');$('.g-fallback').hidden=false;$('.g-retry').hidden=true;$('.g-fs').hidden=false;}
    try {
      await rendererPromise;
      if(ticket!==modelTicket||!active)return;
      if(!renderer)throw Error('renderer unavailable');
      await renderer.load(id,mode,{scene,family:row?.model.family,mates:scene?roster(scene).filter(r=>r.id!==id).slice(0,2).map(r=>({id:r.id,owned:r.owned,family:r.model.family,outfit:r.owned&&!!outfitFor(r,scene)?.train})):undefined});
      if(ticket!==modelTicket||!active)return;
      loadedId=id;loadedMode=mode;loadedScene=scene;$(scene?'.g-sf-loading':'.g-fallback').hidden=true;
      if(scene&&viewPending){resetView();showControls();}
      requestDraw();
    } catch(e) {
      if(ticket!==modelTicket||!active||e.name==='AbortError')return;
      if(scene){frameNotice(tr('小車載入失敗，請重試；收藏進度不受影響。'),true);return;}
      setFullscreen(false);$('.g-fallback').textContent=tr('小車載入失敗，請重試；收藏進度不受影響。');$('.g-fallback').hidden=false;$('.g-retry').hidden=false;$('.g-fs').hidden=true;
    }
  }
  // 場景頁的載入字／失敗字蓋在 3D 畫面上；失敗多一顆重新載入。
  function frameNotice(text,failed=false){$('.g-sf-loading').hidden=false;$('.g-sf-loading span').textContent=text;$('.g-sf-retry').hidden=!failed;}
  // 全畫面時舞台是 fixed、脫離 dialog 的 containing block，IntersectionObserver（root＝dialog）會一直回不在畫面；全畫面一定看得到。
  const onScreen=()=>inView||fs||!!frameBack;
  function requestDraw() { if (!raf && dialog?.open && onScreen() && !document.hidden) raf=requestAnimationFrame(frame); }
  function frame(at) {
    raf=0;if(!dialog.open||document.hidden||!onScreen())return;
    // 精修網格試跑最多約 30 fps；離開展示台或切到背景後不持續佔用 GPU。
    // 有燈串的車（rail-3d/garage-festoon.js）停著也要重畫，燈才會跑；只有燈在動時降到約 20 fps。開了減少動態效果就不閃、不重畫。
    const festive=!!renderer?.festive&&!reduced.matches;
    if((auto||running||festive)&&last&&at-last<(auto||running?32:48)){requestDraw();return;}
    const dt=last?Math.min((at-last)/1000,.06):0;last=at;
    if(auto)yaw+=dt*.35;
    if(mode!=='model'&&running&&loadedId){distance+=dt*2.1*direction;travelTime+=dt;}
    const row=rows.find(r=>r.id===selected);
    if(row&&loadedId===row.id&&renderer?.draw($(frameBack?'.g-sf-view':'.g-view'),row,yaw,{elevation,zoom,pan:[panX,panY],mode,distance,direction,period,time:travelTime,scene:loadedScene,trainView,lite:lite.matches,outfit:outfitFor(row,loadedScene)})) {
      // renderer 把焦點夾在可平移的範圍裡，夾過的值收回來，往回拖才不會有一段拖不動。
      if(renderer.view?.key===viewKey())[panX,panY]=renderer.view.pan;
    }

    if((auto||running||(renderer?.festive&&!reduced.matches))&&loadedId)requestDraw();
  }
  // 舞台鋪滿畫面，頁籤、縮放、提示與控制鈕疊在上面；同一個 renderer，模式、角度、縮放與行駛時間點照舊。
  // 有 Fullscreen API 的（桌機、Android Chrome）連瀏覽器外框一起藏，Esc／返回手勢由瀏覽器退出；
  // iPhone Safari 沒有元素全畫面，只用 CSS 鋪滿，另推一筆瀏覽紀錄讓返回手勢退出。
  // 音樂鈕只在場景頁頂列（車庫首頁、全畫面觀看都沒放，同 App）：在放是音符，沒在放是喇叭斜線。
  const MUSIC_PATH={on:'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z',off:'M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z'};
  const musicButton=()=>`<button class="g-sf-music g-sf-icon" type="button" hidden aria-pressed="false" title="${esc(tr('背景音樂'))}" aria-label="${esc(tr('背景音樂'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path/></svg></button>`;
  function showMusic(){
    if(!dialog?.open)return;
    const on=!!host.music?.playing();
    for(const b of dialog.querySelectorAll('.g-sf-music')){b.hidden=!host.music?.available();b.setAttribute('aria-pressed',String(on));b.querySelector('path').setAttribute('d',on?MUSIC_PATH.on:MUSIC_PATH.off);}
  }
  const FS_PATH={on:'M9 4 L9 9 L4 9 M15 4 L15 9 L20 9 M20 15 L15 15 L15 20 M9 20 L9 15 L4 15',off:'M4 9 L4 4 L9 4 M15 4 L20 4 L20 9 M20 15 L20 20 L15 20 M9 20 L4 20 L4 15'};
  const fsElement=()=>document.fullscreenElement||document.webkitFullscreenElement||null;
  let fsLeftAt=-1e9;
  function setFullscreen(on){
    if(on===fs||!dialog)return;fs=on;closeStageCars();
    const stage=$('.g-stage');
    if(on){
      fsScroll=dialog.scrollTop;dialog.classList.add('g-full');
      const request=stage.requestFullscreen||stage.webkitRequestFullscreen,css=()=>{if(fs&&!fsHistory){history.pushState(history.state,'');fsHistory=true;}};
      if(request&&(document.fullscreenEnabled||document.webkitFullscreenEnabled))try{Promise.resolve(request.call(stage,{navigationUI:'hide'})).catch(css);}catch{css();}
      else css();
    }else{
      fsLeftAt=performance.now();dialog.classList.remove('g-full');
      if(fsElement())try{Promise.resolve((document.exitFullscreen||document.webkitExitFullscreen).call(document)).catch(()=>{});}catch{}
      if(fsHistory){fsHistory=false;history.back();}
      dialog.scrollTop=fsScroll;
    }
    const b=$('.g-fs'),label=fs?tr('退出全畫面'):tr('全畫面觀看');b.setAttribute('aria-pressed',String(fs));b.setAttribute('aria-label',label);b.title=label;
    b.querySelector('path').setAttribute('d',fs?FS_PATH.on:FS_PATH.off);requestDraw();
  }
  // Esc／返回手勢：兌換視窗開著先關它，再來是車款選單、場景頁；全畫面時先退全畫面、不關車庫。瀏覽器自己退出全畫面時同一下可能再送一次 cancel，那一下也不關。
  const backOut=()=>{if(aboutOpen){closeAbout();return true;}if(pickSet){closePick();return true;}if(redeemScene){closeRedeem();return true;}if(closeStageCars(true))return true;if(frameBack){closeFrame();return true;}if(fs){setFullscreen(false);return true;}return performance.now()-fsLeftAt<400;};
  // 開場景頁到 scene（開著就就地換座，先記下離開那座最後看的車），車照 pickCar。時段從記著的天色選擇起（自動＝台灣時間；日出併進黃昏那顆），
  // 開著時手動選的留到離開；呼叫的人接著 showDetail 載入這座。
  function openFrame(scene){
    if(!frameBack){
      setFullscreen(false);frameBack=mode;mode='scene';auto=false;running=!reduced.matches;last=0;frameCars=new Map();rowScroll=true;
      const p=pickedPeriod();period=FRAME_PERIODS.includes(p)?p:'sunset';
      dialog.classList.add('g-sf-open');$('.g-top').inert=$('.g-main').inert=true;$('.g-sf').hidden=false;$('.g-sf-leave').focus({preventScroll:true});
      host.music?.sceneOpened();host.music?.sceneRunning(running);
    }else if(frameScene!==scene){frameCars.set(frameScene,selected);rowScroll=true;}
    frameScene=scene;selected=pickCar(scene)||selected;resetView();
  }
  // 場景頁最後看的車不在目前的篩選裡（例如篩選「已入庫」、車是待收集）才切回全部車款，首頁的選擇跟著它。
  function keepFrameCar(){const row=rows.find(r=>r.id===selected);if(row&&!inFilter(row))filter='all';}
  function closeFrame(){
    if(!frameBack)return;
    host.music?.sceneClosed();
    mode=frameBack;frameBack='';frameScene='';auto=false;running=mode!=='model'&&!reduced.matches;period=pickedPeriod();resetView();last=0;
    dialog.classList.remove('g-sf-open');$('.g-sf').hidden=true;$('.g-top').inert=$('.g-main').inert=false;
    keepFrameCar();showGrid();$('[data-view="scene"]').focus({preventScroll:true});
  }
  // 車款選單的內容：場景頁與舞台共用，打開時捲到目前那台。
  function fillCars(list,cars,pick){
    list.replaceChildren(...cars.map(row=>{
      const b=document.createElement('button');b.type='button';b.dataset.car=row.id;b.setAttribute('aria-pressed',String(row.id===selected));
      b.innerHTML=`<b>${esc(keepDot(tr(row.model.name)))}</b><small>${esc(status(row))}</small>`;
      b.onclick=()=>pick(row);return b;}));
  }
  function focusCar(list){
    const on=list.querySelector('[aria-pressed="true"]')||list.firstElementChild;
    if(on){list.scrollTop=Math.max(0,on.offsetTop-(list.clientHeight-on.offsetHeight)/2);on.focus({preventScroll:true});}
  }
  // 舞台的換車鈕：名單同「選擇車款」（目前篩選）。選單放在舞台裡，全畫面時也點得到，浮在鈕的上方。
  function openStageCars(){
    const list=$('.g-swap-menu .g-sf-car-list'),menu=$('.g-swap-menu'),swap=$('.g-swap');
    fillCars(list,filtered(),row=>{closeStageCars(true);if(row.id!==selected)chooseModel(row.id);});
    menu.style.bottom=($('.g-stage').getBoundingClientRect().bottom-swap.getBoundingClientRect().top+6)+'px';
    menu.hidden=false;swap.setAttribute('aria-expanded','true');
    focusCar(list);
  }
  function closeStageCars(refocus=false){
    const menu=dialog&&$('.g-swap-menu');if(!menu||menu.hidden)return false;
    menu.hidden=true;$('.g-swap').setAttribute('aria-expanded','false');if(refocus)$('.g-swap').focus({preventScroll:true});return true;
  }
  function setZoom(value){for(const g of gestures)g.halt();zoom=Math.max(.7,Math.min(maxZoom(),value));showControls();requestDraw();}
  // renderer 每畫一幀留下這一格的鏡頭（key 對得上目前這一格才用）：u＝縮放 zoom 時每 CSS px 幾個世界單位，base＝沒平移時的焦點
  // （環形試跑放大時焦點會轉向列車，baseAt(縮放) 算那時的焦點），box＝焦點能到的範圍。
  const viewKey=()=>mode==='scene'?'scene:'+loadedScene+(trainView?':train':''):mode;
  // 手勢換成鏡頭（同主地圖）：平移、扭轉、縮放都讓手勢那一點底下的地面留在手指下——先記下那點的地面，套完角度與縮放再把焦點挪回去；
  // 地面是過焦點的水平面，畫面上 (sx,sy)（畫面中心起算、y 向下）對到地面 right·sx·u − forward·sy·u／sin(仰角)。轉向與仰角照舊夾在各格的範圍裡。
  function lens(canvas){
    const ground=(x,y,s)=>{const sx=x-canvas.clientWidth/2,sy=y-canvas.clientHeight/2,k=s.u/Math.max(.05,Math.sin(s.elevation));return[-Math.sin(s.yaw)*sx*s.u+Math.cos(s.yaw)*sy*k,Math.cos(s.yaw)*sx*s.u+Math.sin(s.yaw)*sy*k];};
    return{
      begin(){auto=false;showControls();},
      zoomLevel:()=>[Math.log2(zoom),Math.log2(.7),Math.log2(maxZoom())],
      apply({pan,zoom:step=0,bearing=0,pitch=0,around}){
        const v=renderer?.view?.key===viewKey()?renderer.view:null,w=canvas.clientWidth,h=canvas.clientHeight,at=around||[w/2,h/2];
        const point=v&&(pan||around)?at:null,baseAt=v?.baseAt||(()=>v.base);
        let held;if(point){const b=baseAt(zoom),g=ground(point[0]-(pan?.[0]||0),point[1]-(pan?.[1]||0),{yaw,elevation,u:v.u*v.zoom/zoom});held=[b[0]+panX+g[0],b[1]+panY+g[1]];}
        yaw-=bearing*Math.PI/180;elevation=Math.max(.08,Math.min(1.48,elevation-pitch*Math.PI/180));zoom=Math.max(.7,Math.min(maxZoom(),zoom*2**step));clampView();
        if(held){
          const b=baseAt(zoom),g=ground(point[0],point[1],{yaw,elevation,u:v.u*v.zoom/zoom});
          panX=Math.max(v.box[0],Math.min(v.box[2],held[0]-g[0]))-b[0];panY=Math.max(v.box[1],Math.min(v.box[3],held[1]-g[1]))-b[1];
        }
        showControls();requestDraw();
      },
    };
  }
  function showControls() {
    $('.g-zoom-in').disabled=zoom>=maxZoom();$('.g-zoom-out').disabled=zoom<=.7;$('.g-zoom-level').textContent=Math.round(zoom*100)+'%';
    // 舞台照車庫停著的那一格（場景頁開著時是點之前那一格）。
    const at=tab();
    dialog.classList.toggle('g-scene',at!=='model');
    for(const b of dialog.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',String(b.dataset.view===at));
    $('.g-reverse').hidden=at==='model';$('.g-reverse').setAttribute('aria-pressed',String(direction===-1));
    const row=rows.find(r=>r.id===selected);
    $('.g-auto').setAttribute('aria-label',tr(mode!=='model'?(running?'暫停行駛':'開始行駛'):'自動旋轉'));
    $('.g-auto').setAttribute('aria-pressed',String(mode!=='model'?running:auto));
    $('.g-period').hidden=at!=='track';$('.g-period-select').value=periodChoice;
    const sky=tr({sunrise:'日出',day:'藍天',sunset:'黃昏',night:'星空'}[period]);
    $('.g-view-hint').textContent=at==='track'?tr('頭城海岸・龜山島')+' · '+sky:at==='loop'?tr('環形試跑 · 拖曳移動，右鍵拖曳或雙指扭轉換角度'):tr('拖曳移動，右鍵拖曳或雙指扭轉看每一面');
    if(frameBack)showFrame(row);
  }
  // 場景頁：標題那塊是這座的地名＋車名・狀態；場景鈕列下面一排車款鈕（這座跑的車不只一款才出現），點了就地換車。
  // 有錢包時標題下一排場景鈕：能進的就地換座，鎖著的帶鎖、點了開兌換視窗（疊在場景頁上）。
  function showFrame(row){
    const [world,periods,,caption]=FRAME_TEXT[frameScene],f=$('.g-sf'),cars=roster(frameScene),many=cars.length>1;
    f.dataset.period=period;
    $('.g-sf-title b').textContent=keepDot(tr(frameScene===DEFAULT_SCENE?'田園小站':scenePlace(frameScene)));
    $('.g-sf-title small').innerHTML=row?esc(keepDot(tr(row.model.name)+' · '+status(row))):'';
    $('.g-sf-about').hidden=!introOf('scenes',frameScene);
    const cbox=$('.g-sf-carrow'),cseg=cbox.firstElementChild;
    cbox.hidden=!many;
    if(many){
      if(cseg.dataset.key!==frameScene+'|'+cars.map(r=>r.id).join()){cseg.dataset.key=frameScene+'|'+cars.map(r=>r.id).join();cseg.replaceChildren(...cars.map(r=>{
        const b=document.createElement('button');b.type='button';b.dataset.sfCar=r.id;b.textContent=keepDot(tr(r.model.name));
        b.onclick=()=>{if(r.id!==selected){selected=r.id;showDetail();}};return b;}));}
      for(const b of cseg.children)b.setAttribute('aria-pressed',String(b.dataset.sfCar===selected));
      const on=cseg.querySelector('[aria-pressed="true"]');
      if(on){const l=on.offsetLeft,r2=l+on.offsetWidth;if(l<cbox.scrollLeft+12)cbox.scrollLeft=l-12;else if(r2>cbox.scrollLeft+cbox.clientWidth-12)cbox.scrollLeft=r2-cbox.clientWidth+12;}
    }
    const ctx=walletCtx(),box=$('.g-sf-scenes'),seg=box.firstElementChild;
    box.hidden=!ctx||!ctx.scenes.length;
    if(!box.hidden){
      const scenes=sceneList(ctx);
      if(seg.dataset.key!==scenes.join()){seg.dataset.key=scenes.join();seg.replaceChildren(...scenes.map(scene=>{
        const b=document.createElement('button');b.type='button';b.dataset.sfScene=scene;
        b.onclick=()=>{if(scene===frameScene)return;if(!sceneOpen(walletCtx(),scene)){openRedeem(scene,b);return;}openFrame(scene);showDetail();};return b;}));}
      for(const b of seg.children){
        const scene=b.dataset.sfScene,open=sceneOpen(ctx,scene),name=tr(SCENE_SHORT[scene]);
        b.innerHTML=(open?'':LOCK)+esc(name);b.setAttribute('aria-pressed',String(scene===frameScene));b.setAttribute('aria-label',name+(open?'':' · '+tr('未解鎖')));
      }
      const on=seg.querySelector('[aria-pressed="true"]');
      if(rowScroll&&on){const l=on.offsetLeft,r=l+on.offsetWidth;if(l<box.scrollLeft+12)box.scrollLeft=l-12;else if(r>box.scrollLeft+box.clientWidth-12)box.scrollLeft=r-box.clientWidth+12;}
    }
    rowScroll=false;
    $('[data-sf-view="world"]').textContent=tr(world);
    for(const b of f.querySelectorAll('[data-sf-view]'))b.setAttribute('aria-pressed',String((b.dataset.sfView==='train')===trainView));
    f.querySelectorAll('[data-sf-period]').forEach((b,i)=>{b.textContent=tr(periods[i]);b.setAttribute('aria-pressed',String(b.dataset.sfPeriod===period));});
    const play=$('.g-sf-play');play.setAttribute('aria-pressed',String(running));play.setAttribute('aria-label',tr(running?'暫停行駛':'開始行駛'));
    $('.g-sf-in').disabled=zoom>=maxZoom();$('.g-sf-out').disabled=zoom<=.7;
    $('.g-sf-caption').textContent=tr(caption);
  }
  function showDetail() {
    const row=rows.find(r=>r.id===selected);
    $('.g-showcase').hidden=!row;
    if(!row){auto=running=false;cancelAnimationFrame(raf);raf=0;showControls();return;}
    // 場景換座時視角照新那座重設。
    if(mode==='scene'&&viewScene!==frameScene)resetView();
    $(frameBack?'.g-sf-view':'.g-view').setAttribute('aria-label',tr(row.model.name)+' · '+status(row)+' · '+(mode==='scene'?tr(SCENE_SHORT[frameScene]):tr(mode==='track'?'海岸行旅':mode==='loop'?'環形試跑':'近看小車')));
    showControls();
    const badge=$('.g-status');badge.textContent=status(row);badge.classList.toggle('owned',row.owned);
    $('.g-name').textContent=tr(row.model.name);
    $('.g-system').textContent=tr(row.model.system)+' · '+tr('Q 版收藏模型');
    const redeem=row.rule.category==='redeem';
    $('.g-reason').textContent=demo ? tr('展示模式・不計入收藏') : redeem ? tr(row.owned?'這款車已經入庫。':'用點數兌換，換到就永久收進車庫。') :
      row.earned ? tr('完成「{name}」收藏，代表車型已入庫。',{name:tr(row.label)}) :
      row.owned ? tr('已達成「{goal}」，紀念模型已入庫。',{goal:goalText(row)}) :
      row.rule.category==='progress' ? goalText(row) : tr('取得「{name}」收集章，或達成「{goal}」。',{name:tr(row.label),goal:goalText(row)});
    // 兌換車款沒有收集條件，夠不夠點在主要鈕與兌換視窗說。
    $('.g-goal').textContent=redeem?'':goalText(row)+' · '+Math.min(Math.floor(row.now),row.goal.need)+' / '+row.goal.need;
    $('.g-goal').hidden=demo||row.earned||redeem;
    // 開列車只在網站（App 沒有 #driveBtn）。那邊玩到的車不會進車庫，車庫的車那邊直接能開。
    const drive=$('.g-drive');drive.hidden=demo||!document.getElementById('driveBtn');
    drive.textContent=tr(row.owned?'「開列車」裡也能直接開這款車。':'入庫後，「開列車」裡也能直接開。在開列車裡玩到的車不算入庫。');
    $('.g-date').textContent=demo?tr('展示模式・不計入收藏'):row.date?tr('首次入庫：{date}',{date:row.date}):'';
    const action=$('.g-cta');
    // 兌換車款沒換到：紅鈕寫兌換狀態，點了開兌換視窗（夠不夠、要不要登入都在視窗裡說）；換到了、沒有錢包不出鈕。
    if(redeem){action.hidden=demo||!redeemable(row);action.textContent=action.hidden?'':status(row);action.onclick=()=>openRedeem(row.rule.id,action);}
    else{action.hidden=!row.rule||demo;action.textContent=row.rule.category==='progress'?tr('查看旅程護照'):tr(row.owned?'再陪它跑一趟':'開始收集');
      action.onclick=()=>{const rule=row.rule;close();host.launch(rule);};}
    ownTrainDetail(row);
    const carIntro=$('.g-car-intro');carIntro.textContent=introOf('cars',row.id);carIntro.hidden=!carIntro.textContent;
    carFile(row.id);
    $('.g-source-body').replaceChildren();
    for(const text of [tr('模型製作：軌島（Q 版示意）'),tr('收藏的是紀念模型，不代表曾搭乘這個實際車型或車號。'),tr('外觀依公開照片參考繪製；照片僅連結，未作為模型貼圖。')]) {
      const p=document.createElement('p');p.textContent=text;$('.g-source-body').append(p);
    }
    for(const source of row.model.sources||[]) {
      let url;try{url=new URL(source.url);}catch{continue;}if(!['https:','http:'].includes(url.protocol))continue;
      const p=document.createElement('p'),a=document.createElement('a');
      a.href=url.href;a.target='_blank';a.rel='noopener noreferrer';a.textContent=tr('外觀參考')+' · '+tr(source.label)+' ↗';p.append(a);$('.g-source-body').append(p);
    }
    if(loadedId!==row.id||loadedMode!==mode||loadedScene!==(mode==='scene'?frameScene:''))loadSelected();
    requestDraw();
  }
  // ── 自製列車:按鈕與狀態只看 host 給的資料,本檔不讀儲存。──
  // 展示模式一律不顯示:展示車不是真的入庫(同上面 g-cta 在展示模式藏起來的理由)。
  // 名字只用 textContent 放進去,而且元素標了 data-i18n-skip:名字剛好是字典鍵時也不會被翻譯。
  function ownTrainDetail(row) {
    const plan=$('.mt-g-plan'),note=$('.mt-g-note'),mine=$('.mt-g-mine'),status=$('.mt-g-status'),view=$('.mt-g-view');
    plan.hidden=note.hidden=mine.hidden=true;plan.onclick=null;view.onclick=null;
    const api=host.plan?.();
    if(!api||demo)return;
    const fam=api.familyStatus(row.model.family);
    const drivable=fam==='drivable'&&!!api.MODELS[row.id];
    if(row.owned&&(drivable||fam==='metro'||fam==='coach')){
      const full=drivable&&!!host.ownTrainFull?.();
      plan.hidden=false;plan.textContent=tr('自己排一班');plan.disabled=!drivable||full;
      if(drivable&&!full)plan.onclick=()=>host.ownTrainSchedule(row.id);
      else{note.hidden=false;note.textContent=full?tr('十二條股道都停滿了，先刪掉一列再排'):fam==='metro'?tr('捷運路線下一版開放'):tr('車廂要掛在車頭後面。到軌島機務段選一款車頭，就能換車廂。');}
    }
    const card=host.ownTrainCard?.(row.id)||null;
    if(!card||card.modelId!==row.id||card.issue==='model_gone')return;
    if(card.issue==='pass_required'){
      mine.hidden=false;status.textContent=tr('自製列車需要通行證；你的 {name} 存檔已保留',{name:card.name});
      view.textContent=tr('去看它');view.setAttribute('data-mt-g','view');view.onclick=()=>host.ownTrainView(card.id);
    }else if(card.issue==='station_gone'){
      mine.hidden=false;status.textContent=tr('你排的 {name} 要重新排：起站或訖站已經不在站點資料裡',{name:card.name});
      view.textContent=tr('重新排');view.setAttribute('data-mt-g','replan');view.onclick=()=>host.ownTrainReplan(card.id);
    }else if(card.issue){
      // 其他排班失敗原因(路線資料變動等)比照 station_gone,給重新排+通用原因,不讓車悄悄消失卻沒有任何提示。
      mine.hidden=false;status.textContent=tr('你排的 {name} 要重新排：路線資料有變動',{name:card.name});
      view.textContent=tr('重新排');view.setAttribute('data-mt-g','replan');view.onclick=()=>host.ownTrainReplan(card.id);
    }else if(card.from&&card.to){
      mine.hidden=false;status.textContent=tr('你的 {name} 每天 {time} 從{from}開往{to}',{name:card.name,time:card.time,from:card.from,to:card.to});
      view.textContent=tr('去看它');view.setAttribute('data-mt-g','view');view.onclick=()=>host.ownTrainView(card.id);
    }
  }
  function ownTrainHint() {
    const el=$('.mt-g-hint');
    el.classList.remove('mt-g-warn');
    el.hidden=!host.plan?.()||demo;
    $('.mt-g-depot').hidden=true;
    if(el.hidden)return;
    const depot=$('.mt-g-depot');depot.hidden=false;depot.onclick=()=>host.ownTrainDepot();
    const card=host.ownTrainCard?.()||null;
    if(card&&card.issue==='model_gone'){el.classList.add('mt-g-warn');el.textContent=tr('你排的 {name} 要重新排：車款已經不在車庫目錄裡',{name:card.name});}
    else el.textContent=tr('通行證專屬：已入庫的車可以自己排班上地圖');
  }
  // ── 兌換專屬場景：照 App（railcore GarageRedeemCopy＋WalletController，規格見 native build/garage-web-port/）。──
  // 網頁只有登入的人有錢包（host.wallet.uid() 空的就不出入口），只認點數制（v3）。入口兩個：首頁「車庫場景」列、
  // 場景頁的場景鈕，都是點鎖著的那座；車款格點鎖著的兌換車款也開同一個視窗（兌換品 id＝train:<款>，下面的 scene 欄位放它）。
  // redeemAction＝這個帳號最近一筆 {uid,scene,requestId,phase,error,cost,balance}；
  // redeemStored＝它的 pending 還在 host 的儲存裡，結果沒確認前重試都沿用同一個 requestId（伺服器靠它不重扣）。
  // redeemAck＝關視窗時看過的終局那筆，再開就不重播「已解鎖！用了…」；redeemResent＝401 後憑證好了自動重送過的那筆（只重送一次）。
  let redeemScene='',redeemAction=null,redeemStored=false,redeemAck='',redeemResent='',redeemOpener=null;
  // 場景與車款的介紹（train-garage-intros.js，四語寫在同一份；韓文缺就用英文，同翻譯表）。沒有介紹的回空字串，畫面就不出那一段。
  const introOf=(kind,id)=>{const m=globalThis.RailGarageIntros?.[kind]?.[id];if(!m)return '';const lang=host.lang();return m[lang]||(lang==='ko'?m.en:'')||m['zh-TW']||'';};
  // 車款檔案（同一份檔的 profiles／profileLabels，取語言同 introOf）：綽號與規格逐列、小故事、最後一行資料參考。
  // 內容已是目前語言，整塊 data-i18n-skip，免得剛好跟字典鍵同字的值又被翻一次。沒有檔案的車款整塊不出。
  const FILE_ROWS=['nick','maker','year','count','formation','power','speed'];
  const langOf=m=>{if(!m)return null;const lang=host.lang();return m[lang]||(lang==='ko'?m.en:null)||m['zh-TW']||null;};
  function carFile(id){
    const box=$('.g-car-file'),p=langOf(globalThis.RailGarageIntros?.profiles?.[id]),l=langOf(globalThis.RailGarageIntros?.profileLabels);
    box.hidden=!p||!l;if(box.hidden)return;
    $('.g-car-file-title').textContent=l.title;
    const rows=$('.g-car-file-rows');rows.replaceChildren();
    for(const k of FILE_ROWS)if(p[k]){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=l[k];dd.textContent=p[k];rows.append(dt,dd);}
    rows.hidden=!rows.childElementCount;
    const notes=$('.g-car-file-notes');notes.replaceChildren(...(p.notes||[]).map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));notes.hidden=!notes.childElementCount;
    $('.g-car-file-src').textContent=l.source;
  }
  // 介紹檔四語約 200 KB，只有打開車庫才載入（首頁不載）；載完 refresh() 補上詳情、場景頁「介紹」鈕與開著的兌換視窗。失敗就下次打開再試。
  let introsLoading=false;
  function loadIntros(){
    if(globalThis.RailGarageIntros||introsLoading)return;
    introsLoading=true;
    const s=document.createElement('script');s.src='./train-garage-intros.js';
    s.onload=()=>{if(dialog?.open)refresh();};
    s.onerror=()=>{introsLoading=false;s.remove();};
    document.head.append(s);
  }
  // 場景頁的「介紹」：跟兌換視窗同一張卡的樣子，只有標題、介紹與關閉。aboutOpen 開著時 Esc／返回先關它。
  let aboutOpen=false,aboutOpener=null;
  function openAbout(opener){
    const text=introOf('scenes',frameScene);if(!text)return;
    aboutOpen=true;aboutOpener=opener;
    $('.g-about h2').textContent=keepDot(tr(frameScene===DEFAULT_SCENE?'田園小站':scenePlace(frameScene)));$('.g-about-text').textContent=text;
    $('.g-top').inert=$('.g-main').inert=$('.g-sf').inert=true;$('.g-about').hidden=false;$('.g-about-card').scrollTop=0;$('.g-about-card').focus({preventScroll:true});
  }
  function closeAbout(){
    if(!aboutOpen)return;
    aboutOpen=false;$('.g-about').hidden=true;$('.g-top').inert=$('.g-main').inert=!!frameBack;$('.g-sf').inert=false;
    if(aboutOpener?.isConnected)aboutOpener.focus({preventScroll:true});aboutOpener=null;
  }
  const TERMINAL=new Set(['SUCCEEDED','ALREADY','NOT_ENOUGH','FAILED','CONFLICT_READY']),OPEN=new Set(['PENDING','RETRYABLE_FAILURE','AUTH_REQUIRED','STORAGE_FAILURE','CONFLICT_REFRESH']);
  const LOCK='<svg class="g-lock" viewBox="0 0 12 12" aria-hidden="true"><path d="M3.6 5.2V3.9a2.4 2.4 0 0 1 4.8 0v1.3" fill="none" stroke="currentColor" stroke-width="1.3"/><rect x="2.4" y="5.2" width="7.2" height="5.4" rx="1.2" fill="currentColor"/></svg>';
  const num=v=>v==null||v===''||!Number.isFinite(Number(v))?null:Number(v),whole=v=>Number.isInteger(v)&&v>=0;
  // 數字照語言加千分位；單複數照 n、沒有就照 balance、再沒有就照 cost。
  const T=(key,args={})=>{const v={};for(const k in args)v[k]=typeof args[k]==='number'?new Intl.NumberFormat(host.lang()).format(args[k]):args[k];return host.t(key,v,args.n??args.balance??args.cost);};
  function walletCtx(){
    const w=host.wallet,uid=demo?'':w?.uid()||'';if(!uid)return null;
    const c=w.ledger(),scenes=w.scenes().filter(s=>BUILT_SCENES.has(s));
    const action=redeemAction?.uid===uid?redeemAction:null;
    // 舊伺服器回的是籌碼（沒有 unit:'point'）：網頁只做點數制，一律當暫時無法兌換。
    // storageBlocked：網頁只有送出前寫 pending 會寫不進去；這時四格都等，不能再開別座。
    return {uid,scenes,sale:new Set(!c||c.unit==='point'?scenes:[]),points:!c||c.unit==='point',loadState:w.loadState(),action,stored:!!action&&redeemStored,storageBlocked:action?.phase==='STORAGE_FAILURE',
      ledger:c&&{balance:num(c.balance),nextCost:num(c.nextCost),unlocked:c.unlocked.map(u=>String(u&&u.scene)),items:Array.isArray(c.items)?c.items.map(x=>String(x&&x.item)):[],outfits:Array.isArray(c.outfits)?c.outfits.map(x=>String(x&&x.item)):[],stamps:stampsOf(c),
        sale:saleOf(c),passItems:passItemsOf(c),wish:wishOf(c)}};
  }
  // 兌換品：車款 train:<車款>、聖誕換裝 outfit:xmas-<train|station>-<系統>（都走 POST /api/garage-collect）。
  const isItem=id=>id.startsWith('train:')||outfitId(id);
  // ── 契約 v3 第 9 節（2026-12-08）：開賣期間、7 天島民證、島民許願。都走下面同一個兌換視窗與狀態機，同一時間只有一筆在等結果。
  // 目標字串：島民證 pass:<id>（同規則檔鍵）；許願 wish:<期>:<候選>（只在前端用，投幾票放在 action／pending 的 votes）。
  const isPass=id=>id.startsWith('pass:');
  const isWish=id=>id.startsWith('wish:');
  const wishParts=id=>{const m=/^wish:([a-z0-9_-]{1,40}):((?:scene|train):[a-z0-9_-]{1,40})$/.exec(id);return m?[m[1],m[2]]:null;};
  const isDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v);
  // chips-me 的 sale：{<兌換品>:{from,to,open,stampsOk}}；open 是伺服器的台北今天算的，不用裝置時鐘。形狀不對的那項略過（當不受限，伺服器照樣會擋）。
  function saleOf(c){
    const s=c?.sale,out={};if(!s||typeof s!=='object'||Array.isArray(s))return out;
    for(const [id,v] of Object.entries(s))if(v&&typeof v==='object'&&typeof v.open==='boolean')out[id]={from:isDay(v.from)?v.from:null,to:isDay(v.to)?v.to:null,open:v.open,stampsOk:v.stampsOk!==false};
    return out;
  }
  // chips-me 的 passItems：{<id>:{points,days,perMonth,month,used,last:{at,until,state}|null}}；數字不對的那項略過（＝那一項不出）。
  function passItemsOf(c){
    const s=c?.passItems,out={};if(!s||typeof s!=='object'||Array.isArray(s))return out;
    for(const [id,v] of Object.entries(s)){
      if(!/^pass:[a-z0-9_-]{1,40}$/.test(id)||!v||![v.points,v.days,v.perMonth,v.used].every(whole)||v.points<1||v.days<1||v.perMonth<1)continue;
      const l=v.last&&typeof v.last==='object'&&Number.isFinite(v.last.until)?{until:v.last.until,state:String(v.last.state)}:null;
      out[id]={points:v.points,days:v.days,perMonth:v.perMonth,used:v.used,last:l};
    }
    return out;
  }
  // chips-me 的 wish（9.4）；形狀不對整個不出（許願區塊收起來）。
  function wishOf(c){
    const w=c?.wish;
    if(!w||typeof w!=='object'||typeof w.round!=='string'||typeof w.open!=='boolean'||!whole(w.votePoints)||!whole(w.maxVotes)||w.votePoints<1||w.maxVotes<1||!Array.isArray(w.cands)||!w.cands.length)return null;
    const cands=w.cands.filter(x=>x&&typeof x.id==='string'&&/^(scene|train):[a-z0-9_-]{1,40}$/.test(x.id)).map(x=>({id:x.id,votes:whole(x.votes)?x.votes:0,mine:whole(x.mine)?x.mine:0}));
    if(!cands.length)return null;
    return {round:w.round,from:isDay(w.from)?w.from:null,to:isDay(w.to)?w.to:null,open:w.open,votePoints:w.votePoints,maxVotes:w.maxVotes,cands,
      mine:cands.reduce((n,x)=>n+x.mine,0),winner:typeof w.winner==='string'?w.winner:null,launch:isDay(w.launch)?w.launch:null};
  }
  const passUntil=p=>p?.last&&p.last.state==='granted'&&p.last.until>Date.now()?p.last.until:0;
  const fmtDay=d=>{const p=String(d||'').split('-');return p.length===3?`${+p[1]}/${+p[2]}`:'';};
  const fmtUntil=ms=>new Intl.DateTimeFormat(host.lang(),{timeZone:'Asia/Taipei',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms));
  // 候選與期名：規則檔 chips.wish.names（zh／en／ja／ko），那一語缺就用繁中。
  const wishName=id=>{const m=host.wallet.wishNames?.()?.[id];return m&&(m[stampLang()]||m.zh)||id;};
  // 許願視窗裡選的票數（開別的候選時回 1）。
  let wishVotes=1;
  // ── 搭乘集章（契約 v3 3.0.1；照 App GarageStamps.swift 與 railcore WalletStamps.kt）：chips-me 的 stamps＋規則檔 chips.stamps 排成印章簿，
  // 缺一邊整本不出（＝功能關著）。蓋滿有獎勵的組（reward:'pick'）可以從開賣中、還沒有的兌換車選一款，走同一個兌換視窗與狀態機，
  // 目標字串 stamp:<組>:<兌換品>（只在前端用），送 POST /api/stamp-claim、不扣點數。
  const STAMP_SET_RE=/^[a-z0-9_-]{1,40}$/;
  const isStamp=id=>id.startsWith('stamp:');
  const stampParts=id=>{const m=/^stamp:([a-z0-9_-]{1,40}):(train:[^:]+)$/.exec(id);return m?[m[1],m[2]]:null;};
  // chips-me 的 stamps：{cars:[{id,n,first:{day,train}}],claimed:[組]}；形狀不對當沒有。
  function stampsOf(c){
    const s=c?.stamps;if(!s||typeof s!=='object'||!Array.isArray(s.cars))return null;
    return {cars:s.cars.filter(x=>x&&typeof x.id==='string').map(x=>({id:x.id,n:num(x.n)??0,day:String(x.first?.day??''),train:String(x.first?.train??'')})),
      claimed:Array.isArray(s.claimed)?s.claimed.map(String):[]};
  }
  // 每組 {set,slots:[{id,stamp|null}],stamped,picks,claimed,canClaim}，照規則檔的順序。
  function stampBook(ctx){
    const s=ctx?.ledger?.stamps,r=host.wallet.stampRules?.();
    if(!s||!r||!Array.isArray(r.sets)||!r.sets.length)return null;
    const by=new Map(s.cars.map(x=>[x.id,x]));
    return r.sets.filter(x=>x&&STAMP_SET_RE.test(String(x.id))&&Array.isArray(x.cars)).map(set=>{
      const slots=set.cars.map(id=>({id:String(id),stamp:by.get(String(id))||null})),stamped=slots.filter(x=>x.stamp).length,picks=set.reward==='pick',claimed=s.claimed.includes(set.id);
      // reward:'give'（9.2）：蓋滿送 item 那一款，不能換別款。
      const gives=set.reward==='give'&&/^train:[a-z0-9_-]{1,40}$/.test(String(set.item));
      return {set,slots,stamped,picks,gives,claimed,canClaim:(picks||gives)&&slots.length>0&&stamped===slots.length&&!claimed};
    });
  }
  // 這組蓋滿後可以選的車：規則檔 chips.items 有列價格（開賣中）、車庫有這款、還沒換到，照規則檔的順序（同 App stampClaimChoices）。
  // give 的組只有那一款（9.2，不必在價目表）；pick 的組另外要在開賣期間內（9.3）。
  function stampChoices(ctx,set){
    const s=stampBook(ctx)?.find(x=>x.set.id===set);if(!s?.canClaim)return [];
    const owned=new Set(ctx.ledger.items);
    if(s.gives)return owned.has(s.set.item)?[]:[s.set.item];
    return (host.wallet.itemIds?.()||[]).filter(item=>item.startsWith('train:')&&!owned.has(item)&&itemPrice(item)!=null&&ctx.ledger.sale[item]?.open!==false);
  }
  // 章名：車款章用車庫的車款名；local 這類不是車款的章與組名用規則檔 names（zh／en／ja／ko），那一語缺就用繁中。
  const stampLang=()=>{const l=host.lang();return l==='zh-TW'?'zh':l;};
  const stampRuleName=id=>{const m=host.wallet.stampRules?.()?.names?.[id];return m&&(m[stampLang()]||m.zh)||id;};
  const stampName=id=>{const row=rows.find(r=>r.id===id);return row?tr(row.model.name):stampRuleName(id);};
  // 送的限定車（例如 CK101：沒有價格、還沒領到時 collection() 不列它）也照車庫目錄的車名，領之前與領之後寫同一個名字。
  const itemName=item=>{if(outfitId(item))return outfitName(item);const row=rows.find(r=>r.rule.id===item||r.id===item.slice(6)),m=row?row.model:(globalThis.RailGarageCatalog||{})[item.slice(6)];return m?tr(m.name):item.slice(6).toUpperCase();};
  const nf=n=>new Intl.NumberFormat(host.lang()).format(n);
  const stampDay=v=>{const p=String(v).split('-');return p.length===3?p[1]+'/'+p[2]:String(v);};
  // 領獎勵車的狀態（同 App WalletController.stampState）：不看餘額；這組要能領、這款要開賣中而且還沒有。換到了算 UNLOCKED。
  function stampState(ctx,target){
    const p=stampParts(target);if(!p)return 'UNAVAILABLE';
    const a=ctx.action;
    if(a&&a.scene===target&&ctx.stored)return a.phase==='PENDING'?'PENDING':a.phase==='AUTH_REQUIRED'?'AUTH_REQUIRED':'FAILED';
    if(ctx.ledger?.items.includes(p[1]))return 'UNLOCKED';
    if(ctx.loadState==='AUTH_REQUIRED'||ctx.loadState==='WRONG_ACCOUNT')return 'AUTH_REQUIRED';
    if(ctx.loadState!=='READY'||!ctx.ledger||ctx.storageBlocked)return 'WAITING';
    return stampChoices(ctx,p[0]).includes(p[1])?'CAN_REDEEM':'UNAVAILABLE';
  }
  // 車款的價格是規則檔的固定價（collection() 放在 goal.need），不看兌換順序；換裝直接查規則檔 chips.items。
  const itemPrice=item=>{const n=outfitId(item)?itemPrices[item]:rows.find(r=>r.rule.id===item)?.goal.need;return Number.isInteger(n)&&n>0?n:null;};
  // 換到了沒：車款看錢包 items，換裝看 outfits（伺服器分兩欄）。
  const ownsItem=(ctx,item)=>!!ctx.ledger?.[itemsKey(item)]?.includes(item);
  function sceneState(ctx,scene){
    if(isItem(scene))return itemState(ctx,scene);
    if(isStamp(scene))return stampState(ctx,scene);
    if(isPass(scene))return passState(ctx,scene);
    if(isWish(scene))return wishState(ctx,scene);
    if(ctx.ledger?.unlocked.includes(scene))return 'UNLOCKED';
    if(!ctx.sale.has(scene))return 'UNAVAILABLE';
    if(ctx.ledger?.sale[scene]?.open===false)return 'OFF_SALE';
    const a=ctx.action,l=ctx.ledger;
    if(a&&a.scene===scene&&ctx.stored)return a.phase==='PENDING'?'PENDING':a.phase==='AUTH_REQUIRED'?'AUTH_REQUIRED':'FAILED';
    if(ctx.loadState==='AUTH_REQUIRED'||ctx.loadState==='WRONG_ACCOUNT')return 'AUTH_REQUIRED';
    if(ctx.loadState!=='READY'||!l||l.balance==null||l.nextCost==null||ctx.storageBlocked)return 'WAITING';
    return l.balance>=l.nextCost?'CAN_REDEEM':'NOT_ENOUGH';
  }
  // 同 App WalletController.itemState：換到了、沒價格（舊伺服器不是點數制也不賣）、自己那筆、登入、讀取，最後比點數夠不夠。
  function itemState(ctx,item){
    if(ownsItem(ctx,item))return 'UNLOCKED';
    const price=itemPrice(item),a=ctx.action,l=ctx.ledger;
    if(price==null||!ctx.points)return 'UNAVAILABLE';
    if(ctx.ledger?.sale[item]?.open===false)return 'OFF_SALE';
    if(a&&a.scene===item&&ctx.stored)return a.phase==='PENDING'?'PENDING':a.phase==='AUTH_REQUIRED'?'AUTH_REQUIRED':'FAILED';
    if(ctx.loadState==='AUTH_REQUIRED'||ctx.loadState==='WRONG_ACCOUNT')return 'AUTH_REQUIRED';
    if(ctx.loadState!=='READY'||!l||l.balance==null||ctx.storageBlocked)return 'WAITING';
    return l.balance>=price?'CAN_REDEEM':'NOT_ENOUGH';
  }
  // 島民證（9.1）：還在效期＝UNLOCKED；有付費通行證＝HAS_PASS；這個月換過＝MONTHLY_USED；其餘比點數。
  function passState(ctx,id){
    const p=ctx.ledger?.passItems?.[id],a=ctx.action,l=ctx.ledger;
    if(!p)return 'UNAVAILABLE';
    if(a&&a.scene===id&&ctx.stored)return a.phase==='PENDING'?'PENDING':a.phase==='AUTH_REQUIRED'?'AUTH_REQUIRED':'FAILED';
    if(passUntil(p))return 'UNLOCKED';
    if(ctx.loadState==='AUTH_REQUIRED'||ctx.loadState==='WRONG_ACCOUNT')return 'AUTH_REQUIRED';
    if(ctx.loadState!=='READY'||!l||l.balance==null||ctx.storageBlocked)return 'WAITING';
    if(host.wallet.plusActive?.())return 'HAS_PASS';
    if(p.used>=p.perMonth)return 'MONTHLY_USED';
    return l.balance>=p.points?'CAN_REDEEM':'NOT_ENOUGH';
  }
  // 許願（9.4）：不在投票期間＝CLOSED；其餘比「選的票數×每票點數」。
  function wishState(ctx,id){
    const p=wishParts(id),w=ctx.ledger?.wish,a=ctx.action,l=ctx.ledger;
    if(!p||!w||w.round!==p[0]||!w.cands.some(x=>x.id===p[1]))return 'UNAVAILABLE';
    if(a&&a.scene===id&&ctx.stored)return a.phase==='PENDING'?'PENDING':a.phase==='AUTH_REQUIRED'?'AUTH_REQUIRED':'FAILED';
    if(!w.open)return 'CLOSED';
    if(ctx.loadState==='AUTH_REQUIRED'||ctx.loadState==='WRONG_ACCOUNT')return 'AUTH_REQUIRED';
    if(ctx.loadState!=='READY'||!l||l.balance==null||ctx.storageBlocked)return 'WAITING';
    return l.balance>=w.votePoints*wishVotes?'CAN_REDEEM':'NOT_ENOUGH';
  }
  // 期間外（開不開是伺服器說的 open）：還沒到 from 寫「M/D 開賣」、其餘寫「已結束」。分這兩句才看裝置的台北日期。
  const taipeiDay=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const offSaleText=sv=>sv?.from&&taipeiDay()<sv.from?T('{day} 開賣',{day:fmtDay(sv.from)}):T('已結束');
  function walletHeader(ctx){
    if(ctx.loadState==='AUTH_REQUIRED'||ctx.loadState==='WRONG_ACCOUNT')return T('需要登入');
    if(ctx.scenes.every(s=>ctx.ledger?.unlocked.includes(s)))return T('所有場景都已解鎖');
    const l=ctx.ledger;
    if(!l||l.balance==null||l.nextCost==null)return T(ctx.loadState==='FAILED'?'讀取失敗':'讀取中…');
    return T('目前 {balance} 點・下一座 {cost} 點',{balance:l.balance,cost:l.nextCost});
  }
  // 回 {unlocked,status,message,button,text,enabled}：status 是場景格第二行；button 是主按鈕做什麼，text 為 null 就不畫主按鈕。
  function redeemView(ctx,scene){
    const stamp=isStamp(scene),pass=isPass(scene),wish=isWish(scene),outfit=outfitId(scene),item=isItem(scene)||stamp,state=sceneState(ctx,scene),l=ctx.ledger,action=ctx.action,balance=l?.balance??null;
    const pi=pass?l?.passItems?.[scene]:null,w=wish?l?.wish:null,until=pass?passUntil(pi):0;
    // 許願的票數：這筆還在等結果就用送出去的那個（重試不能改票數），不然用視窗裡選的。
    const votes=wish&&action?.scene===scene&&OPEN.has(action.phase)&&action.votes?action.votes:wishVotes;
    const cost=stamp?null:pass?pi?.points??null:wish?(w?w.votePoints*votes:null):item?itemPrice(scene):l?.nextCost??null;
    const giveSet=stamp&&!!stampBook(ctx)?.find(x=>x.set.id===stampParts(scene)?.[0])?.gives;
    const status=state==='UNLOCKED'?(pass?T('有效到 {date}',{date:fmtUntil(until)}):T(outfit?'已擁有':item?'已入庫':'已解鎖')):state==='CAN_REDEEM'?(stamp?T('免費領走'):wish?T('用 {cost} 點投 {n} 票',{cost,n:votes}):T('用 {cost} 點兌換',{cost})):state==='NOT_ENOUGH'?T('還差 {n} 點',{n:cost-balance}):
      state==='PENDING'?T(wish?'投票處理中…':'兌換處理中…'):state==='FAILED'?T('結果待確認'):state==='AUTH_REQUIRED'?T('需要登入'):state==='WAITING'?T(ctx.storageBlocked?'結果待確認':ctx.loadState==='FAILED'?'讀取失敗':'讀取中…'):
      state==='HAS_PASS'?T('已有通行證'):state==='MONTHLY_USED'?T('本月已換過'):state==='CLOSED'?(w?.from&&taipeiDay()<w.from?T('{day} 開跑',{day:fmtDay(w.from)}):T('已截止')):state==='OFF_SALE'?offSaleText(l?.sale[scene]):T('暫時無法兌換');
    const costLine=(balance,cost)=>wish?T('目前 {balance} 點，{n} 票要 {cost} 點。',{balance,cost,n:votes}):T(pass?'目前 {balance} 點，換一張要 {cost} 點。':outfit?'目前 {balance} 點，這套要 {cost} 點。':item?'目前 {balance} 點，這款要 {cost} 點。':'目前 {balance} 點，這座要 {cost} 點。',{balance,cost});
    const balanceLine=balance!=null&&cost!=null?costLine(balance,cost):null;
    const short=(have,need)=>have!=null&&need!=null&&need>have?T('還差 {n} 點',{n:need-have}):null;
    const V=(unlocked,message,button,text,enabled)=>({unlocked,status,message,button,text,enabled});
    const byState=message=>{
      switch(state){
        case 'UNLOCKED':return pass?V(true,message??T('7 天島民證有效到 {date}，到期後才能再換。',{date:fmtUntil(until)}),'',null,false):item?V(true,message??T(outfit?'這套換裝已經換到了。':'這款車已經入庫。'),'',null,false):V(true,message??T('這座場景已經解鎖。'),'VIEW',T('看場景'),true);
        case 'CAN_REDEEM':return stamp?V(false,message??T(giveSet?'蓋滿這組的獎勵：不扣點數，一組只能領一次。':'蓋滿這組的獎勵：不扣點數，一組只能領一款。'),'REDEEM',T('免費領走'),true):
          V(false,message??balanceLine,'REDEEM',wish?T('用 {cost} 點投 {n} 票',{cost,n:votes}):T('用 {cost} 點兌換',{cost}),true);
        case 'NOT_ENOUGH':return V(false,message??balanceLine,'REDEEM',short(balance,cost),false);
        case 'AUTH_REQUIRED':return V(false,message??T(wish?'需要登入才能投票。':'需要登入才能兌換。'),'',null,false);
        case 'WAITING':return ctx.loadState==='FAILED'?V(false,message??T('讀取失敗，請稍後再試。'),'RELOAD',T('重新讀取'),true):V(false,message??T('讀取中…'),'',null,false);
        case 'HAS_PASS':return V(false,message??T('你已經有通行證，不用換島民證。'),'',null,false);
        case 'MONTHLY_USED':return V(false,message??T('這個月已經換過了（每月 {n} 次），下個月 1 日起可以再換。',{n:pi.perMonth}),'',null,false);
        case 'CLOSED':return V(false,message??(w?.from&&taipeiDay()<w.from?T('{day} 開始投票。',{day:fmtDay(w.from)}):T('這一期投票已經截止。')),'',null,false);
        case 'OFF_SALE':{const sv=l?.sale[scene];return V(false,message??(sv?.from&&taipeiDay()<sv.from?T('{day} 開賣，開賣期間外不能兌換。',{day:fmtDay(sv.from)}):T('開賣期間已經結束。已經換到的會一直保留。')),'',null,false);}
        // 領獎勵車：伺服器說領過了、還沒蓋滿之後重讀，這組就不能領了（UNAVAILABLE），把伺服器的原因留著。
        default:return V(false,(stamp||pass||wish?message:null)??T('暫時無法兌換。'),'',null,false);
      }
    };
    const a=action?.scene===scene&&!(TERMINAL.has(action.phase)&&action.requestId===redeemAck)?action:null;
    if(!a)return action&&action.scene!==scene&&OPEN.has(action.phase)&&state!=='UNLOCKED'?V(false,T(isPass(action.scene)||isWish(action.scene)||outfitId(action.scene)?'另一筆兌換還沒確認，請先處理那一筆。':isItem(action.scene)||isStamp(action.scene)?'另一款車的兌換還沒確認，請先處理那一款。':'另一座場景的兌換還沒確認，請先處理那一座。'),'',null,false):byState(null);
    switch(a.phase){
      case 'PENDING':return V(false,T(wish?'投票處理中…':'兌換處理中…'),'',T(wish?'投票處理中…':'兌換處理中…'),false);
      case 'RETRYABLE_FAILURE':return V(false,a.error==='bounty_paused'?T('懸賞暫停中，兌換結果還沒確認。稍後重試，不會重複扣。'):a.error==='grant_pending'?T('點數已經扣了，通行證還在開通。按重試會接著開通，開不成會退點。'):
        a.error==='entitlement_unavailable'?T('暫時查不到通行證狀態，這次沒有扣點。請稍後重試。'):T(wish?'還沒確認投票結果。重試會沿用同一筆，不會重複扣。':'還沒確認兌換結果。重試會沿用同一筆兌換，不會重複扣。'),'RETRY',T('重試'),true);
      case 'AUTH_REQUIRED':return V(false,T(wish?'需要登入才能投票。':'需要登入才能兌換。'),'',null,false);
      case 'STORAGE_FAILURE':return V(false,T('這台裝置的儲存寫入失敗，兌換結果還沒確認。'),'RETRY_STORAGE',T('重試儲存'),true);
      case 'SUCCEEDED':
        if(stamp)return byState(T('已入庫！這次沒有扣點數。'));
        if(pass)return byState(T('換到了！島民證有效到 {date}，用了 {cost} 點，還剩 {balance} 點。',{date:fmtUntil(a.until),cost:a.cost,balance:a.balance}));
        if(wish)return byState(T('投了 {n} 票給「{name}」，用了 {cost} 點，還剩 {balance} 點。',{n:a.votes,name:wishName(wishParts(scene)[1]),cost:a.cost,balance:a.balance}));
        if(outfit)return byState(a.cost!=null&&a.balance!=null?T('換到了！已經穿上，用了 {cost} 點，還剩 {balance} 點。',{cost:a.cost,balance:a.balance}):T('這套換裝已經換到了。'));
        return byState(a.cost!=null&&a.balance!=null?T(item?'已入庫！用了 {cost} 點，還剩 {balance} 點。':'已解鎖！用了 {cost} 點，還剩 {balance} 點。',{cost:a.cost,balance:a.balance}):T(item?'這款車已經入庫。':'這座場景已經解鎖。'));
      case 'ALREADY':if(stamp)return byState(T('這組的獎勵之前就領過了，一組只能領一次。'));return byState(T(outfit?'這套換裝之前就換過了，這次沒有扣除。':item?'這款車之前就換過了，這次沒有扣除。':'這座場景之前就解鎖了，這次沒有扣除。'));
      case 'NOT_ENOUGH':{
        const line=a.balance!=null&&a.cost!=null?costLine(a.balance,a.cost):balanceLine;
        return state==='CAN_REDEEM'?byState(line):V(false,line,'REDEEM',short(a.balance,a.cost)??short(balance,cost),false);
      }
      case 'CONFLICT_REFRESH':return V(false,T('點數剛有變動，正在重新讀取…'),'',null,false);
      case 'CONFLICT_READY':return byState(T(wish?'已讀到最新點數，確認後再按一次投票。':'已讀到最新點數，確認後再按一次兌換。'));
      default:{
        const e=a.error;
        // 伺服器有結論、沒有扣點（或已退點）的那幾種，照原因講；其餘同以前。
        const m=e==='pass_active'?T('你已經有通行證，不用換島民證。這次沒有扣點。'):e==='promo_active'?T('上一張島民證還沒到期，到期後才能再換。這次沒有扣點。'):
          e==='monthly_used'?T('這個月已經換過了，下個月 1 日起可以再換。這次沒有扣點。'):e==='grant_failed'?T('通行證沒有開通成功，點數已經退回。可以再按一次。'):
          e==='wish_closed'?T('這一期不在投票期間。這次沒有扣點。'):e==='not_on_sale'?T('不在開賣期間，這次沒有扣點。'):e==='stamp_required'?T('要先蓋到指定的章才能兌換。這次沒有扣點。'):
          stamp&&e==='already'?T(giveSet?'你已經有這款車了。':'你已經有這款車了，換一款吧。'):stamp&&e==='incomplete'?T('這組還沒蓋滿，還不能領。'):T(wish?'投票沒有完成。':'兌換沒有完成。');
        return byState(m);
      }
    }
  }
  // 關了頁面又回來、上次送出的還沒確認：那一座顯示「結果待確認」＋重試，沿用同一個 requestId（同 App 重開時的 pending）。
  function restorePending(){
    const w=host.wallet,uid=demo?'':w?.uid();if(!uid||redeemAction?.uid===uid)return;
    const p=w.pending.get(),ok=p&&p.uid===uid&&typeof p.scene==='string'&&typeof p.requestId==='string'&&(!isWish(p.scene)||whole(p.votes)&&p.votes>0);
    redeemAction=ok?{...pendingOf(p),phase:'RETRYABLE_FAILURE',error:'network_failed'}:null;redeemStored=!!ok;
  }
  function reloadWallet(){
    const w=host.wallet;if(!w?.uid())return;
    w.reload().then(()=>{
      const a=redeemAction;if(!a||a.uid!==w.uid())return;
      // 409 conflict 之後重讀：讀到了等使用者再按一次（不自動再兌換）；讀不到就收在「兌換沒有完成」＋重新讀取，不卡在讀取中。
      if(a.phase==='CONFLICT_REFRESH'){redeemAction={...a,phase:w.loadState()==='READY'?'CONFLICT_READY':'FAILED'};renderWallet();}
      // 兌換時 401、之後讀錢包又好了（憑證換新）：用同一個 requestId 自動重送，同 App resumeAfterAuthentication；只重送一次。
      else if(a.phase==='AUTH_REQUIRED'&&redeemStored&&w.loadState()==='READY'&&redeemResent!==a.requestId){redeemResent=a.requestId;sendRedeem(a);}
    });
  }
  // 200 也要驗：ok、是這一座、nth≥1、數字是 ≥0 整數、unlocked 含這座且不重複；不對就當結果沒確認（同 App bad_response）。
  function redeemOk(b,scene){
    if(!b||b.ok!==true||b.scene!==scene||!whole(b.nth)||b.nth<1||!whole(b.cost)||!whole(b.balance)||!Array.isArray(b.unlocked))return false;
    const ids=b.unlocked.map(u=>u&&u.scene);return ids.includes(scene)&&new Set(ids).size===ids.length;
  }
  // 車款的 200：ok、是這一款、數字是 ≥0 整數、items 含這款且不重複（同 App parseCollectSuccess）。
  // 換裝（outfit:）不在 items，在 outfits（伺服器 2026-12-09 起分兩欄）：換裝看 outfits，items 還是要是陣列。
  const outfitId=id=>String(id).startsWith('outfit:'),itemsKey=id=>outfitId(id)?'outfits':'items';
  function collectOk(b,item){
    if(!b||b.ok!==true||b.item!==item||!whole(b.cost)||!whole(b.balance)||!Array.isArray(b.items)||!Array.isArray(b[itemsKey(item)]))return false;
    const ids=b[itemsKey(item)].map(x=>x&&x.item);return ids.includes(item)&&new Set(ids).size===ids.length;
  }
  // 領車的 200：ok、是這組這款、items 含這款且不重複、stamps 的 claimed 含這組（同 App parseStampClaimSuccess）。
  function stampClaimOk(b,[set,item]){
    if(!b||b.ok!==true||b.set!==set||b.item!==item||!Array.isArray(b.items))return false;
    const ids=b.items.map(x=>x&&x.item),st=stampsOf(b);
    return ids.includes(item)&&new Set(ids).size===ids.length&&!!st&&st.claimed.includes(set);
  }
  // 存進 pending 的那幾欄：{uid,scene,requestId}，許願多一個 votes（重試要送同樣的票數，不然伺服器回 conflict）。
  const pendingOf=a=>({uid:a.uid,scene:a.scene,requestId:a.requestId,...(isWish(a.scene)?{votes:a.votes}:{})});
  // 島民證的 200：ok、是這一項、數字是 ≥0 整數、until 是將來的時間。
  function passOk(b,item){return !!b&&b.ok===true&&b.item===item&&whole(b.cost)&&whole(b.balance)&&Number.isFinite(b.until)&&b.until>0;}
  // 許願的 200：ok、是這一期這個候選這個票數、數字是 ≥0 整數、wish 形狀對。
  function wishOk(b,[round,cand],votes){return !!b&&b.ok===true&&b.round===round&&b.cand===cand&&b.votes===votes&&whole(b.cost)&&whole(b.balance)&&!!wishOf(b)&&b.wish.round===round;}
  function beginRedeem(ctx,scene){
    if(ctx.action&&OPEN.has(ctx.action.phase))return;
    const id=crypto.randomUUID?crypto.randomUUID():[...crypto.getRandomValues(new Uint8Array(16))].map(b=>b.toString(16).padStart(2,'0')).join('');
    const p=pendingOf({uid:ctx.uid,scene,requestId:id,votes:wishVotes});
    // 先存再送：存不進去就不送（不然回應掉了就沒辦法用同一個 requestId 重試）。
    if(!host.wallet.pending.set(p)){redeemAction={...p,phase:'STORAGE_FAILURE'};redeemStored=false;renderWallet();return;}
    redeemStored=true;sendRedeem(p);
  }
  // 每種回應怎麼處理照 App WalletController（規格 1.6）：結果沒確認（網路、逾時、429、5xx、回應壞掉）留著 pending 等使用者按重試；
  // 有結論的（成功、already、not_enough、conflict、其他 4xx）清掉 pending。
  async function sendRedeem(p){
    const w=host.wallet,base=pendingOf(p);
    redeemAction={...base,phase:'PENDING'};renderWallet();
    const item=isItem(p.scene),st=stampParts(p.scene),pass=isPass(p.scene),wp=wishParts(p.scene);
    const {status,body}=await (wp?w.wishVote(wp[0],wp[1],p.votes,p.requestId):pass?w.passRedeem(p.scene,p.requestId):st?w.stampClaim(st[0],st[1],p.requestId):item?w.collect(p.scene,p.requestId):w.redeem(p.scene,p.requestId));
    if(redeemAction?.requestId!==p.requestId||w.uid()!==p.uid)return; // 回來時人換了，或這筆已經被取代
    const e=body&&typeof body==='object'?body.error:undefined,set=(phase,extra)=>{redeemAction={...base,phase,...extra};},done=()=>{w.pending.clear();redeemStored=false;};
    // 7 天島民證（9.1）：200 換到（錢包先記上到期，重查通行證資格讓網站的通行證功能跟著開）；pass_active／promo_active／monthly_used／grant_failed（已退點）
    // 都是沒扣點的結論，當失敗並重讀；grant_pending、entitlement_unavailable 是 503，落到下面「結果沒確認」用同一個 requestId 重試。
    if(pass&&status===200&&passOk(body,p.scene)){set('SUCCEEDED',{cost:body.cost,balance:body.balance,until:body.until});done();
      const l=w.ledger(),pi=l?.passItems?.[p.scene];w.patch({balance:body.balance,...(pi&&typeof pi==='object'?{passItems:{...l.passItems,[p.scene]:{...pi,last:{at:Date.now(),until:body.until,state:'granted'}}}}:{})});w.plusChanged?.();reloadWallet();}
    else if(pass&&status===409&&['pass_active','promo_active','monthly_used','grant_failed'].includes(e)){set('FAILED',{error:e});done();if(e==='pass_active')w.plusChanged?.();reloadWallet();}
    // 許願（9.4）：200 票記上了（錢包的 wish 換成回應那份）；wish_closed 當失敗並重讀。
    else if(wp&&status===200&&wishOk(body,wp,p.votes)){set('SUCCEEDED',{cost:body.cost,balance:body.balance});done();w.patch({balance:body.balance,wish:body.wish});reloadWallet();}
    else if(wp&&status===409&&e==='wish_closed'){set('FAILED',{error:e});done();reloadWallet();}
    else if((pass||wp)&&status===409&&e==='not_enough'){set('NOT_ENOUGH',{cost:num(body.cost),balance:num(body.balance)});done();if(num(body.balance)!=null)w.patch({balance:num(body.balance)});}
    else if((pass||wp)&&status===409&&e==='conflict'){set('CONFLICT_REFRESH');done();reloadWallet();}
    // 開賣期間（9.3）：期間外、章不夠是沒扣點的結論。
    else if(!pass&&!wp&&status===409&&(e==='not_on_sale'||e==='stamp_required')){set('FAILED',{error:e});done();reloadWallet();}
    // 領獎勵車（3.0.1）：200 換到；409 claimed＝這組領過了；409 already（已經有這款）、incomplete（還沒蓋滿）當失敗並重讀，畫面回到伺服器的狀態。
    else if(st&&status===200&&stampClaimOk(body,st)){set('SUCCEEDED',{cost:0,balance:null});done();w.patch({items:body.items,...(Array.isArray(body.outfits)?{outfits:body.outfits}:{}),stamps:body.stamps});reloadWallet();}
    else if(st&&status===409&&e==='claimed'){set('ALREADY',{error:e});done();const l=w.ledger(),s=stampsOf(l);if(l&&s&&!s.claimed.includes(st[0]))w.patch({stamps:{...l.stamps,claimed:[...s.claimed,st[0]]}});reloadWallet();}
    else if(st&&status===409&&(e==='already'||e==='incomplete')){set('FAILED',{error:e});done();reloadWallet();}
    else if(st&&status===409&&e==='conflict'){set('CONFLICT_REFRESH');done();reloadWallet();}
    // 車款只動餘額與 items：場景的下一座價格不受影響。
    else if(item&&status===200&&collectOk(body,p.scene)){set('SUCCEEDED',{cost:body.cost,balance:body.balance});done();if(outfitId(p.scene))outfitApi?.setOutfitSwitch(true);w.patch({balance:body.balance,items:body.items,...(Array.isArray(body.outfits)?{outfits:body.outfits}:{})});reloadWallet();}
    else if(item&&status===409&&e==='already'){set('ALREADY');done();const l=w.ledger(),k=itemsKey(p.scene),had=Array.isArray(l?.[k])?l[k]:[];if(l&&!had.some(x=>x?.item===p.scene))w.patch({[k]:[...had,{item:p.scene}]});reloadWallet();}
    else if(item&&status===409&&e==='not_enough'){set('NOT_ENOUGH',{cost:num(body.cost),balance:num(body.balance)});done();if(num(body.balance)!=null)w.patch({balance:num(body.balance)});}
    else if(item&&status===409&&e==='conflict'){set('CONFLICT_REFRESH');done();reloadWallet();}
    else if(!item&&status===200&&redeemOk(body,p.scene)){set('SUCCEEDED',{cost:body.cost,balance:body.balance});done();w.patch({balance:body.balance,unlocked:body.unlocked,nextCost:null});reloadWallet();}
    else if(status===401){set('AUTH_REQUIRED');reloadWallet();}
    else if(status===403&&e==='wrong_account'){set('FAILED',{error:e});done();w.wrongAccount();}
    else if(status===409&&e==='already'){set('ALREADY');done();const l=w.ledger();if(l&&!l.unlocked.some(u=>u?.scene===p.scene))w.patch({unlocked:[...l.unlocked,{scene:p.scene}]});reloadWallet();}
    else if(status===409&&e==='not_enough'){set('NOT_ENOUGH',{cost:num(body.cost),balance:num(body.balance)});done();if(num(body.cost)!=null&&num(body.balance)!=null)w.patch({balance:num(body.balance),nextCost:num(body.cost)});}
    else if(status===409&&e==='conflict'){set('CONFLICT_REFRESH');done();w.patch({nextCost:null});reloadWallet();}
    else if(status===0||status===429||status>=500||status===200||!e)set('RETRYABLE_FAILURE',{error:e||'network_failed'});
    else{set('FAILED',{error:e});done();}
    renderWallet();
  }
  function redeemDo(kind){
    const ctx=walletCtx(),a=ctx?.action;if(!ctx)return;
    if(kind==='REDEEM')beginRedeem(ctx,redeemScene);
    else if(kind==='RETRY'&&a?.phase==='RETRYABLE_FAILURE')sendRedeem(a);
    // 存不進去那筆還沒送出：存成功就照原本的意思送出去（同一個 requestId）。
    else if(kind==='RETRY_STORAGE'&&a?.phase==='STORAGE_FAILURE'){if(host.wallet.pending.set(pendingOf(a))){redeemStored=true;sendRedeem(a);}}
    else if(kind==='RELOAD')reloadWallet();
    else if(kind==='VIEW')goScene(redeemScene);
  }
  // 印章簿：每組一張卡，格子照規則檔的順序；已蓋的實線框寫第一次的日期車次與搭過幾次，沒蓋的虛線框、縮圖變灰。
  // HTML 沒變就不重建（host 每次重畫護照都會 refresh，重建會把「選一款車」鈕的焦點弄丟）。
  let stampsHtml='';
  function showStamps(){
    const box=$('.g-stamps'),ctx=walletCtx(),book=ctx&&stampBook(ctx);
    box.hidden=!book;if(!book){stampsHtml='';closePick();return;}
    const sep=tr('、');
    // 誤點救援章（契約第 10 節，2026-12-10）：格子全是規則檔 chips.stamps.late.ids 的那一組。沒蓋的寫「還沒回報」、底下寫「還差 n 班」（不列五個格名），
    // 還沒有獎勵（塗裝等使用者挑定）時標題寫門檻；加了 reward give 之後跟其他送指定款的組一樣。
    const lateRule=host.wallet.stampRules?.()?.late,lateIds=new Set(Array.isArray(lateRule?.ids)?lateRule.ids.map(String):[]);
    const html=book.map(s=>{
      const rescue=s.slots.length>0&&s.slots.every(x=>lateIds.has(x.id));
      const missing=s.slots.filter(x=>!x.stamp).map(x=>stampName(x.id));
      const slots=s.slots.map(x=>{const name=stampName(x.id),row=rows.find(r=>r.id===x.id),st=x.stamp;
        // 救援章的格子是「第 k 班」，不寫搭過幾次（第 5 班之後的誤點車都記在最後一格，次數沒有意義）。
        const lines=st?`<small>${esc(tr('{day} · {train} 次',{day:stampDay(st.day),train:st.train}))}</small>${rescue?'':`<small class="g-st-n">${esc(T('搭過 {n} 次',{n:st.n}))}</small>`}`:`<small>${esc(tr(rescue?'還沒回報':'還沒搭過'))}</small>`;
        return `<div class="g-st-slot${st?' on':''}" data-stamp="${esc(x.id)}"><span class="g-st-img" aria-hidden="true">${row?`<img src="${esc(row.model.thumbnail)}" alt="" loading="lazy" width="320" height="200">`:''}</span><b>${esc(name)}</b>${lines}</div>`;}).join('');
      const foot=missing.length?`<span>${esc(rescue?tr('還差 {n} 班',{n:nf(missing.length)}):tr('還差{names}',{names:missing.join(sep)}))}</span>`:s.claimed?`<span class="g-st-claimed">${esc(s.gives?tr('已領走「{name}」',{name:itemName(s.set.item)}):tr('已領過獎勵車'))}</span>`:'';
      const choices=s.canClaim?stampChoices(ctx,s.set.id):[];
      // give 的組（9.2）：蓋滿送指定那一款，鈕直接開兌換視窗（免費領走）。
      const claim=!s.canClaim?'':s.gives?(choices.length?`<p class="g-st-full">${esc(tr('蓋滿了！「{name}」送給你，不扣點數。',{name:itemName(s.set.item)}))}</p><button class="g-st-pick" type="button" data-stamp-give="${esc(`stamp:${s.set.id}:${s.set.item}`)}" aria-haspopup="dialog">${esc(tr('領走「{name}」',{name:itemName(s.set.item)}))}</button>`:`<p class="g-st-full">${esc(tr('蓋滿了！「{name}」你已經有了。',{name:itemName(s.set.item)}))}</p>`):
        choices.length?`<p class="g-st-full">${esc(tr('蓋滿了！選一款兌換車，不扣點數。'))}</p><button class="g-st-pick" type="button" data-stamp-pick="${esc(s.set.id)}" aria-haspopup="dialog">${esc(tr('選一款車'))}</button>`:`<p class="g-st-full">${esc(tr('蓋滿了！開賣中的兌換車你都有了。'))}</p>`;
      // 誤點救援章先寫門檻：送的塗裝寫在領獎鈕與底列，副標要說怎麼蓋（rescue5 12-10 加了 reward give 也一樣）
      const head=rescue?tr('回報誤點 {min} 分以上的台鐵車，滿 {n} 班換限定塗裝',{min:nf(Number(lateRule.minLate)||5),n:nf(s.slots.length)}):
        s.gives?T('蓋滿 {n} 個，送「{name}」',{n:s.slots.length,name:itemName(s.set.item)}):s.picks?T('蓋滿 {n} 個，送一款兌換車自選',{n:s.slots.length}):tr('只蓋章，不換車');
      return `<div class="g-st-set" data-set="${esc(s.set.id)}"><div class="g-st-head"><b>${esc(stampRuleName(s.set.id))}</b><small>${esc(head)}</small></div>
        <div class="g-st-grid">${slots}</div><div class="g-st-foot"><strong>${esc(`${nf(s.stamped)} / ${nf(s.slots.length)}`)}</strong>${foot}</div>${claim}</div>`;
    }).join('');
    if(html!==stampsHtml){stampsHtml=html;$('.g-stamps-sets').innerHTML=html;}
    if(pickSet)showPick();
  }
  // 「選一款車」：tc4 蓋滿後列出開賣中、還沒有的兌換車；點一款就關這張、開同一個兌換視窗（免費領走）。卡片樣式同介紹卡。
  let pickSet='',pickOpener=null;
  function openPick(set,opener){
    pickSet=set;pickOpener=opener;setFullscreen(false);
    $('.g-top').inert=$('.g-main').inert=$('.g-sf').inert=true;$('.g-pick').hidden=false;showPick();
    $('.g-pick-card').focus({preventScroll:true});
  }
  function showPick(){
    const ctx=walletCtx(),s=stampBook(ctx)?.find(x=>x.set.id===pickSet);
    $('.g-pick-desc').textContent=tr('「{set}」蓋滿了，從開賣中的兌換車選一款，不扣點數。一組只能領一次。',{set:stampRuleName(pickSet)});
    const items=s?stampChoices(ctx,pickSet):[],key=items.join();
    const list=$('.g-pick-list');if(list.dataset.key===key)return;list.dataset.key=key;
    list.innerHTML=items.map(item=>{const row=rows.find(r=>r.rule.id===item);if(!row)return '';
      return `<button class="g-pick-car" type="button" data-item="${esc(item)}"><img src="${esc(row.model.thumbnail)}" alt="" width="72" height="45"><b>${esc(tr(row.model.name))}</b><i aria-hidden="true">›</i></button>`;}).join('');
  }
  function closePick(keepInert=false){
    if(!pickSet)return;
    pickSet='';$('.g-pick').hidden=true;$('.g-pick-list').dataset.key='';
    if(keepInert)return;
    $('.g-top').inert=$('.g-main').inert=!!frameBack;$('.g-sf').inert=false;
    if(pickOpener?.isConnected)pickOpener.focus({preventScroll:true});pickOpener=null;
  }
  // 選了一款：兌換視窗關掉時焦點回到印章簿的「選一款車」鈕。
  function choosePick(item){
    const set=pickSet,opener=pickOpener;if(!set||!STAMP_SET_RE.test(set))return;
    closePick(true);pickOpener=null;openRedeem(`stamp:${set}:${item}`,opener);
  }
  // 許願票數：1～maxVotes；typing＝正在輸入框打字（不改寫輸入框，只更新金額與按鈕）。
  function setWishVotes(n,typing=false){
    const max=walletCtx()?.ledger?.wish?.maxVotes||1;wishVotes=Math.max(1,Math.min(max,Math.round(n)||1));
    if(!typing)$('.g-redeem-n').value=String(wishVotes);
    if(redeemScene)showRedeem();
  }
  // 7 天島民證與島民許願（契約 v3 第 9 節）：錢包有那一欄才出那一張卡；點卡上的鈕開同一個兌換視窗確認。
  // HTML 沒變就不重建（同印章簿：host 每次重畫都會 refresh，重建會把鈕的焦點弄丟）。
  let perksHtml='';
  function showPerks(){
    const box=$('.g-perks'),ctx=walletCtx(),l=ctx?.ledger,passes=l?Object.entries(l.passItems):[],w=l?.wish||null;
    box.hidden=!passes.length&&!w;if(box.hidden){perksHtml='';return;}
    const pass=passes.map(([id,p])=>{
      const v=redeemView(ctx,id),can=sceneState(ctx,id)==='CAN_REDEEM';
      return `<div class="g-pk-card"><div class="g-st-head"><b>${esc(tr('7 天島民證'))}</b><small>${esc(T('用 {points} 點換 {days} 天通行證功能，每月最多換 {n} 次。',{points:p.points,days:p.days,n:p.perMonth}))}</small></div>
        <div class="g-pk-row"><span class="g-pk-status${v.unlocked?' on':''}">${esc(v.status)}</span><button class="${can?'g-st-pick':'g-pk-more'}" type="button" data-perk="${esc(id)}" aria-haspopup="dialog">${esc(can?tr('兌換'):tr('查看'))}</button></div></div>`;}).join('');
    let wish='';
    if(w){
      const notYet=!w.open&&w.from&&taipeiDay()<w.from;
      const when=w.open?(w.to?T('投票中，{day} 截止',{day:fmtDay(w.to)}):T('投票中')):notYet?T('{day} 開跑',{day:fmtDay(w.from)}):T('已截止');
      const top=Math.max(0,...w.cands.map(x=>x.votes));
      const list=w.cands.map(c=>{
        const id=`wish:${w.round}:${c.id}`,won=w.winner===c.id;
        const note=won?(w.launch?T('得票最高，{day} 上架',{day:fmtDay(w.launch)}):T('得票最高')):T('{n} 票',{n:c.votes});
        const bar=top>0?Math.round(c.votes/top*100):0;
        return `<div class="g-pk-cand${won?' won':''}"><div class="g-pk-cand-top"><b>${esc(wishName(c.id))}</b><small>${esc(note)}${c.mine?esc(' · '+T('你投了 {n} 票',{n:c.mine})):''}</small></div>
          <span class="g-pk-bar" aria-hidden="true"><i style="width:${bar}%"></i></span>${w.open?`<button class="g-pk-more" type="button" data-perk="${esc(id)}" aria-haspopup="dialog">${esc(tr('投票'))}</button>`:''}</div>`;}).join('');
      wish=`<div class="g-pk-card"><div class="g-st-head"><b>${esc(wishName(w.round))}</b><small>${esc(when)}</small></div>
        <p class="g-pk-note">${esc(T('一票 {points} 點，可以投很多票。得票最高的做成兌換品，投給它的人上架時直接拿到；沒選上的票留到下一期。',{points:w.votePoints}))}</p>
        <div class="g-pk-list">${list}</div>${w.mine?`<p class="g-pk-note">${esc(T('你這一期一共投了 {n} 票。',{n:w.mine}))}</p>`:''}</div>`;
    }
    const html=pass+'|'+wish;
    if(html!==perksHtml){perksHtml=html;$('.g-pk-pass').innerHTML=pass;$('.g-pk-wish').innerHTML=wish;}
  }
  // 聖誕換裝（兌換品 outfit:xmas-<train|station>-<系統>，契約 v3 3.0）：列車、車站各四張卡，樣子同場景卡；點了開同一個兌換視窗。
  // 季節（12/1～1/6）外整區不出；開關記在這台裝置（xmas-outfit.js），關掉＝車庫與地圖都不穿。
  const OUTFIT_SYS=[['tra','台鐵'],['metro','捷運'],['thsr','高鐵'],['forest','林鐵']];
  const outfitKind=item=>/^outfit:xmas-(train|station)-/.exec(item)?.[1]||'';
  function outfitName(item){const m=/^outfit:xmas-(train|station)-([a-z]+)$/.exec(item),sys=OUTFIT_SYS.find(([id])=>id===m?.[2]);
    return sys?tr(m[1]==='station'?'{name}・全部車站':'{name}・全部列車',{name:tr(sys[1])}):item;}
  // 卡片照場景卡的做法：哪幾張沒變就只改字（不重建），關掉兌換視窗時焦點才回得去原本那張。
  let outfitsHtml='';
  function showOutfits(){
    const box=$('.g-outfits'),ctx=walletCtx(),api=outfitApi;
    const kinds=!ctx||!api||!api.outfitSeason()?[]:['train','station'].map(kind=>({kind,cards:OUTFIT_SYS.map(([sys,label])=>({id:'outfit:'+api.OUTFIT_ITEMS[kind][sys],label})).filter(c=>itemPrice(c.id)!=null||ownsItem(ctx,c.id))})).filter(k=>k.cards.length);
    box.hidden=!kinds.length;if(box.hidden){outfitsHtml='';return;}
    const html=kinds.map(k=>`<h3>${esc(tr(k.kind==='station'?'車站換裝':'列車換裝'))}</h3><div class="g-of-list" data-kind="${k.kind}">${k.cards.map(c=>`<button type="button" class="g-sc" data-outfit="${esc(c.id)}" aria-haspopup="dialog"><b>${esc(tr(c.label))}</b><small></small></button>`).join('')}</div>`).join('');
    if(html!==outfitsHtml){outfitsHtml=html;$('.g-of-kinds').innerHTML=html;}
    for(const b of box.querySelectorAll('[data-outfit]')){const v=redeemView(ctx,b.dataset.outfit);b.classList.toggle('on',v.unlocked);b.setAttribute('aria-label',outfitName(b.dataset.outfit)+' · '+v.status);b.querySelector('small').textContent=v.status;}
    const sw=$('.g-of-switch');sw.hidden=!kinds.some(k=>k.cards.some(c=>ownsItem(ctx,c.id)));sw.setAttribute('aria-pressed',String(api.outfitSwitchOn()));
  }
  function toggleOutfits(){if(!outfitApi)return;outfitApi.setOutfitSwitch(!outfitApi.outfitSwitchOn());worn=wornNow();showOutfits();requestDraw();}
  function showScenes(){
    restorePending();showStamps();showPerks();showOutfits();
    const box=$('.g-scenes'),ctx=walletCtx();
    box.hidden=!ctx||!ctx.scenes.length;
    if(box.hidden){if(redeemScene)closeRedeem();return;}
    $('.g-scenes-head').textContent=walletHeader(ctx);
    $('.g-scenes-acct').innerHTML=host.wallet.accountLine();
    // 田園小站和已解鎖的直接開場景頁到那一座，鎖著的開兌換視窗。
    const list=$('.g-scenes-list'),scenes=sceneList(ctx);
    if(list.dataset.key!==scenes.join()){list.dataset.key=scenes.join();list.replaceChildren(...scenes.map(scene=>{
      const b=document.createElement('button');b.type='button';b.className='g-sc';b.dataset.scene=scene;
      b.onclick=()=>{if(sceneOpen(walletCtx(),scene))goScene(scene);else openRedeem(scene,b);};return b;}));}
    for(const b of list.children){
      const scene=b.dataset.scene,v=scene===DEFAULT_SCENE?{unlocked:true,status:tr('免費')}:redeemView(ctx,scene);
      b.classList.toggle('on',v.unlocked);b.setAttribute('aria-label',tr(scenePlace(scene))+' · '+v.status);
      b.innerHTML=`<b>${v.unlocked?'':LOCK}${esc(tr(SCENE_SHORT[scene]))}</b><small>${esc(v.status)}</small>`;
    }
    if(redeemScene)showRedeem();
  }
  function showRedeem(){
    const ctx=walletCtx();if(!ctx){closeRedeem();return;}
    const v=redeemView(ctx,redeemScene);
    const sp=stampParts(redeemScene),wp=wishParts(redeemScene),pi=isPass(redeemScene)?ctx.ledger?.passItems?.[redeemScene]:null,w=wp?ctx.ledger?.wish:null;
    // 錢包重讀後那一欄不見了（規則檔關掉功能）：關視窗，不要掉到下面場景那一支。
    if((isPass(redeemScene)&&!pi)||(isWish(redeemScene)&&!w)){closeRedeem();return;}
    const votesBox=$('.g-redeem-votes');votesBox.hidden=!wp||!w?.open||v.unlocked;
    if(pi){$('.g-redeem h2').textContent=tr('7 天島民證');
      $('.g-redeem-desc').textContent=T('用 {points} 點換 {days} 天通行證功能，每月最多換 {n} 次。不送每月點數，錄程也沒有加成。',{points:pi.points,days:pi.days,n:pi.perMonth});}
    else if(wp){$('.g-redeem h2').textContent=tr('投給「{name}」',{name:wishName(wp[1])});
      const c=w?.cands.find(x=>x.id===wp[1]);
      $('.g-redeem-desc').textContent=(w?T('一票 {points} 點，可以投很多票。得票最高的做成兌換品，投給它的人上架時直接拿到；沒選上的票留到下一期。',{points:w.votePoints}):'')+(c?' '+T('目前 {votes} 票，你投了 {n} 票。',{votes:c.votes,n:c.mine}):'');
      // 這筆還在等結果：票數鎖在送出去的那個。
      const a=ctx.action,locked=a?.scene===redeemScene&&OPEN.has(a.phase),input=$('.g-redeem-n');
      input.max=String(w?.maxVotes||1);for(const el of votesBox.querySelectorAll('button,input'))el.disabled=locked;
      const shown=String(locked&&a.votes?a.votes:wishVotes);if(input.value!==shown&&document.activeElement!==input)input.value=shown;}
    else if(sp){const row=rows.find(r=>r.rule.id===sp[1]),name=row?tr(row.model.name):itemName(sp[1]);
      $('.g-redeem h2').textContent=v.unlocked?name:tr('領走「{name}」',{name});
      $('.g-redeem-desc').textContent=tr('蓋滿印章簿這一組的獎勵：不扣點數，換到就永久收進車庫。');}
    else if(outfitId(redeemScene)){const name=outfitName(redeemScene);
      $('.g-redeem h2').textContent=v.unlocked?name:tr('兌換「{name}」',{name});
      $('.g-redeem-desc').textContent=tr(outfitKind(redeemScene)==='station'?'用點數兌換，換到就一直是你的。每年 12/1～1/6 車庫和地圖上這個系統的車站自動穿上聖誕裝，可以在車庫關掉。':'用點數兌換，換到就一直是你的。每年 12/1～1/6 車庫和地圖上這個系統的列車自動穿上聖誕裝，可以在車庫關掉。');}
    else if(isItem(redeemScene)){const row=rows.find(r=>r.rule.id===redeemScene),name=row?tr(row.model.name):'';
      $('.g-redeem h2').textContent=v.unlocked?name:tr('兌換「{name}」',{name});
      $('.g-redeem-desc').textContent=tr('用點數兌換，換到就永久收進車庫。');}
    else{const place=scenePlace(redeemScene);
      $('.g-redeem h2').textContent=v.unlocked?tr(place):tr('解鎖「{place}」',{place:tr(place)});
      $('.g-redeem-desc').textContent=tr('永久解鎖這座場景。解鎖後在場景頁上方點它就能看。');}
    const intro=$('.g-redeem-intro');intro.textContent=sp?introOf('cars',rows.find(r=>r.rule.id===sp[1])?.id):isItem(redeemScene)?introOf('cars',rows.find(r=>r.rule.id===redeemScene)?.id):introOf('scenes',redeemScene);intro.hidden=!intro.textContent;
    $('.g-redeem-acct').innerHTML=host.wallet.accountLine();
    const msg=$('.g-redeem-msg'),go=$('.g-redeem-go');msg.hidden=!v.message;msg.textContent=v.message||'';
    go.hidden=!v.text;go.textContent=v.text||'';go.disabled=!v.enabled;go.dataset.do=v.button;
    // 訊息的樣子：要重試的是警示框；剛兌換成功（還沒關過視窗）那句加粗。
    const a=redeemAction,done=a?.scene===redeemScene&&a.phase==='SUCCEEDED'&&a.requestId!==redeemAck;
    $('.g-redeem-card').dataset.state=['RETRY','RETRY_STORAGE','RELOAD'].includes(v.button)?'warn':done?'done':'';
  }
  function renderWallet(){if(dialog?.open){showScenes();showControls();}}
  function openRedeem(scene,opener){
    if(!scene)return;
    if(isWish(scene)&&scene!==redeemScene)wishVotes=1;
    setFullscreen(false);redeemScene=scene;redeemOpener=opener;
    $('.g-top').inert=$('.g-main').inert=$('.g-sf').inert=true;$('.g-redeem').hidden=false;showRedeem();
    $('.g-redeem-card').focus({preventScroll:true});
    // 每次開窗都讀一次最新點數（同 App 開視窗時 refresh；正在讀就不再發）。
    if(host.wallet.loadState()!=='LOADING')reloadWallet();
  }
  function closeRedeem(){
    if(!redeemScene)return;
    // 終局那筆看過就不再重播（同 App acknowledged）；處理中、待確認的下次開窗照樣看到。
    const a=redeemAction;if(a&&a.scene===redeemScene&&TERMINAL.has(a.phase))redeemAck=a.requestId;
    redeemScene='';$('.g-redeem').hidden=true;$('.g-top').inert=$('.g-main').inert=!!frameBack;$('.g-sf').inert=false;
    if(redeemOpener?.isConnected)redeemOpener.focus({preventScroll:true});redeemOpener=null;
  }
  // 看場景、首頁點能進的場景格：關視窗，開場景頁到這座（場景頁開著就就地換座）。從首頁來的先把車庫捲回篩選列，離開時看得到展示台。
  function goScene(scene){
    closeRedeem();
    if(!frameBack)$('.g-filters').scrollIntoView({block:'start',behavior:'instant'});
    openFrame(scene);showDetail();
  }
  function chooseModel(id) {
    selected=id;$('.g-model-select').value=id;
    dialog.querySelectorAll('.g-car').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.model===id)));
    showDetail();
  }
  const filtered=()=>rows.filter(inFilter).sort((a,b)=>Number(b.owned)-Number(a.owned)||Number(!!b.rule)-Number(!!a.rule));
  function showGrid() {
    const list=filtered();
    // 場景頁開著時車由場景頁決定（可能不在篩選裡），離開時 keepFrameCar 再對齊篩選。
    if(!frameBack&&!list.some(r=>r.id===selected))selected=list[0]?.id;
    // host 每次重畫護照都會呼叫 refresh（登入的人回前景同步完就一次）：卡片與選單內容沒變就不重建，
    // 整批換掉 62 張縮圖會讓手機重新解碼、閃一下。
    const key=dialog.lang+'|'+filter+'|'+list.map(r=>r.id+(r.owned?'+':'-')+(redeemable(r)?status(r):'')).join(),picker=$('.g-model-select');
    if(key!==gridKey){gridKey=key;
      picker.replaceChildren();picker.disabled=!list.length;
      for(const sys of new Set(list.map(r=>r.model.system))) {
        const group=document.createElement('optgroup');group.label=tr(sys);
        for(const row of list.filter(r=>r.model.system===sys)) {
          const option=document.createElement('option');option.value=row.id;option.textContent=tr(row.model.name)+' · '+status(row);group.append(option);
        }
        picker.append(group);
      }
      if(!list.length){const option=document.createElement('option');option.textContent=tr('沒有符合條件的車款。');option.value='';picker.append(option);}
      $('.g-grid').replaceChildren();
      for(const row of list) {
        const b=document.createElement('button');b.type='button';b.className=row.owned?'g-car':'g-car g-locked';b.dataset.model=row.id;b.setAttribute('aria-pressed',String(selected===row.id));
        b.setAttribute('aria-label',tr(row.model.name)+' · '+status(row));
        b.innerHTML=`<span class="g-check" aria-hidden="true">${row.owned?'入':''}</span><img src="${esc(row.model.thumbnail)}" alt="" loading="lazy" width="320" height="200"><b>${esc(tr(row.model.name))}</b><small>${esc(status(row))}</small>`;
        b.onclick=()=>{chooseModel(row.id);$('.g-filters').scrollIntoView({block:'start',behavior:'instant'});$('.g-model-select').focus({preventScroll:true});if(redeemable(row))openRedeem(row.rule.id,b);};
        $('.g-grid').append(b);
      }
    }
    picker.value=selected||'';
    $('.g-swap').hidden=list.length<2;if(list.length<2)closeStageCars();
    for(const el of dialog.querySelectorAll('.g-car'))el.setAttribute('aria-pressed',String(el.dataset.model===selected));
    $('.g-result').textContent=tr('{count} 款車車',{count:list.length});
    $('.g-empty').hidden=!!list.length;
    $('.g-empty-text').textContent=!rows.length?tr('車庫暫時無法載入，請稍後重試。'):filter==='owned'?tr('第一格車位，留給下一段旅程。'):tr('沒有符合條件的車款。');
    $('.g-demo-start').hidden=demo||filter!=='owned';
    for(const b of dialog.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
    showDetail();
  }
  function refresh() {
    if(!dialog?.open)return;
    const langChanged=dialog.lang!==host.lang();
    if(langChanged){build();return;}
    data();worn=wornNow();const owned=rows.filter(r=>r.owned).length,total=rows.filter(r=>r.rule).length;
    $('.g-count').textContent=rows.length?owned:'—';$('.g-total').textContent=rows.length?' / '+total:'';
    const p=$('progress');p.max=Math.max(1,total);p.value=owned;p.setAttribute('aria-label',tr('已入庫 {count} 款，共可收集 {total} 款',{count:owned,total}));
    $('.g-demo').hidden=!demo;
    $('.g-demo-off').textContent=tr('回到我的車庫');
    $('.g-catalog').textContent=tr('館藏模型 {count} 款',{count:rows.length});
    ownTrainHint();showScenes();
    if(!rows.some(r=>r.id===selected))selected=rows.find(r=>r.owned)?.id||rows.find(r=>r.rule)?.id;
    showGrid();
  }
  function build() {
    setFullscreen(false);data();resize?.disconnect();visibility?.disconnect();for(const g of gestures)g.stop();gestures=[];inView=true;gridKey='';redeemScene='';redeemOpener=null;aboutOpen=false;aboutOpener=null;pickSet='';pickOpener=null;stampsHtml='';perksHtml='';outfitsHtml='';wishVotes=1;
    // 換語言重建時場景頁一起關掉，回到點之前那一格。
    if(frameBack){mode=frameBack;frameBack='';frameScene='';period=pickedPeriod();resetView();keepFrameCar();}
    dialog.classList.remove('g-sf-open');
    dialog.lang=host.lang();
    dialog.classList.toggle('dark',host.dark());
    dialog.innerHTML=`<header class="g-top"><span class="g-brand">${esc(tr('軌島・收藏'))}</span><button class="g-close" autofocus>${esc(tr('回地圖'))}</button></header>
      <main class="g-main"><div class="g-heading"><h1 id="garageTitle">${esc(tr('我的車庫'))}</h1>
      <div class="g-progress"><strong class="g-count">0</strong><span class="g-total"></span><progress max="1" value="0"></progress><span>${esc(tr('可收集車款'))}</span></div></div>
      <p class="mt-g-hint" data-mt-g="hint" hidden data-i18n-skip></p>
      <button class="mt-g-depot" type="button" data-mt-g="depot" hidden><span><b>${esc(tr('軌島機務段'))}</b><small>${esc(tr('十二股車隊：自己設計、自己開'))}</small></span><i aria-hidden="true">›</i></button>
      <div class="g-demo" hidden><span>${esc(tr('展示模式・不計入收藏'))}</span><button class="g-demo-off"></button></div>
      <section class="g-scenes" hidden aria-labelledby="gScenesTitle"><div class="g-scenes-bar"><h2 id="gScenesTitle">${esc(tr('車庫場景'))}</h2><span class="g-scenes-head"></span></div><div class="g-scenes-acct"></div><div class="g-scenes-list"></div></section>
      <section class="g-outfits" hidden aria-labelledby="gOutfitsTitle" data-i18n-skip><div class="g-scenes-bar"><h2 id="gOutfitsTitle">${esc(tr('聖誕換裝'))}</h2><button class="g-of-switch" type="button" hidden aria-pressed="true"><span class="g-of-knob" aria-hidden="true"></span>${esc(tr('穿上聖誕裝'))}</button></div><p class="g-of-note">${esc(tr('每年 12/1～1/6，換到的系統在車庫和地圖上的列車、車站會穿上聖誕裝。'))}</p><div class="g-of-kinds"></div></section>
      <section class="g-perks" hidden aria-label="${esc(tr('島民證與島民許願'))}" data-i18n-skip><div class="g-pk-pass"></div><div class="g-pk-wish"></div></section>
      <section class="g-stamps" hidden aria-labelledby="gStampsTitle" data-i18n-skip><h2 id="gStampsTitle">${esc(tr('印章簿'))}</h2><p class="g-stamps-note">${esc(tr('懸賞錄程判定合格的每一趟，照班表的車種蓋一個章；經過有路線章的支線，那條線也各蓋一個。'))}</p><div class="g-stamps-sets"></div></section>
      <div class="g-filters"><div class="g-tabs">${[['all','全部車款'],['owned','已入庫'],['pending','待收集']].map(([id,text])=>`<button data-filter="${id}" aria-pressed="${filter===id}">${esc(tr(text))}</button>`).join('')}</div>
      <label class="g-picker"><span>${esc(tr('選擇車款'))}</span><select class="g-model-select"></select></label></div>
      <div class="g-empty" hidden><p class="g-empty-text"></p><button class="g-reset">${esc(tr('查看所有車款'))}</button><button class="g-demo-start">${esc(tr('看看展示車庫'))}</button></div>
      <section class="g-showcase" aria-label="${esc(tr('車型展示'))}"><div class="g-stage"><div class="g-scene-bar"><div class="g-scene-tabs">${[['model','近看小車'],['loop','環形試跑'],['track','海岸行旅'],['scene','場景']].map(([id,label])=>`<button data-view="${id}" aria-pressed="${mode===id}">${esc(tr(label))}</button>`).join('')}</div><button class="g-reverse" hidden aria-pressed="false" title="${esc(tr('反向行駛'))}" aria-label="${esc(tr('反向行駛'))}">⇄</button></div>
      <div class="g-viewport"><canvas class="g-view" tabindex="0" role="img" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"></canvas><div class="g-zoom"><button class="g-zoom-in" title="${esc(tr('放大場景'))}" aria-label="${esc(tr('放大場景'))}">+</button><output class="g-zoom-level" aria-label="${esc(tr('縮放比例'))}">100%</output><button class="g-zoom-out" title="${esc(tr('縮小場景'))}" aria-label="${esc(tr('縮小場景'))}">−</button></div><button class="g-fs" type="button" aria-pressed="false" title="${esc(tr('全畫面觀看'))}" aria-label="${esc(tr('全畫面觀看'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${FS_PATH.off}"/></svg></button></div><div class="g-fallback" hidden>${esc(tr('這個裝置暫時無法顯示 3D，收藏紀錄與來源仍可查看。'))}</div>
      <div class="g-stage-foot"><span class="g-view-hint"></span><div class="g-controls"><button class="g-auto" aria-label="${esc(tr('自動旋轉'))}" aria-pressed="false"><svg class="g-ic g-ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><svg class="g-ic g-ic-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg></button><button class="g-reset-view" title="${esc(tr('重設視角'))}" aria-label="${esc(tr('重設視角'))}"><svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9"/></svg></button><button class="g-swap" type="button" hidden aria-haspopup="true" aria-expanded="false">${esc(tr('換列車'))}</button><label class="g-period" hidden><span>${esc(tr('天色'))}</span><select class="g-period-select">${PERIOD_CHOICES.map(([id,label])=>`<option value="${id}">${esc(tr(label))}</option>`).join('')}</select></label><button class="g-retry" hidden aria-label="${esc(tr('重新載入小車'))}"><svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 4v4.5h-4.5"/></svg></button></div></div><div class="g-swap-menu" hidden><p>${esc(tr('選擇車款'))}</p><div class="g-sf-car-list"></div></div></div>
      <div class="g-detail"><span class="g-status"></span><h2 class="g-name"></h2><p class="g-system"></p><p class="g-reason"></p><p class="g-goal"></p><p class="g-drive" hidden></p><p class="g-date"></p><button class="g-cta"></button><button class="mt-g-plan" type="button" data-mt-g="schedule" hidden></button><p class="mt-g-note" data-mt-g="note" hidden></p><div class="mt-g-mine" hidden><p class="mt-g-status" data-mt-g="status" data-i18n-skip></p><button class="mt-g-view" type="button" data-mt-g="view"></button></div><p class="g-car-intro" hidden></p><section class="g-car-file" data-i18n-skip hidden><h3 class="g-car-file-title"></h3><dl class="g-car-file-rows"></dl><ul class="g-car-file-notes"></ul><p class="g-car-file-src"></p></section><details class="g-sources"><summary>${esc(tr('車型與來源'))}</summary><div class="g-source-body"></div></details></div></section>
      <p class="g-result" role="status" aria-live="polite"></p><div class="g-grid"></div>
      <footer class="g-footer"><span class="g-catalog"></span> · ${esc(tr('模型製作：軌島（Q 版示意）'))}<br>${esc(tr('進度沿用旅程護照；62 款有收集條件、另 17 款用島民點數兌換，既有車種章自動帶入。'))}<br>${esc(tr('收藏的是紀念模型，不代表曾搭乘這個實際車型或車號。'))}</footer></main>
      <section class="g-sf" hidden aria-labelledby="gSfTitle"><div class="g-sf-bar"><button class="g-sf-leave" type="button">${esc(tr('離開'))}</button><div class="g-sf-title"><b id="gSfTitle"></b><small></small></div><button class="g-sf-about" type="button" hidden aria-haspopup="dialog">${esc(tr('介紹'))}</button>${musicButton()}</div>
      <div class="g-sf-scenes" hidden><div class="g-sf-seg" role="group" aria-label="${esc(tr('選擇場景'))}"></div></div>
      <div class="g-sf-carrow" hidden><div class="g-sf-seg" role="group" aria-label="${esc(tr('在這座跑的車'))}"></div></div>
      <div class="g-sf-stage"><div class="g-sf-wrap"><canvas class="g-sf-view" tabindex="0" role="img" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown"></canvas><div class="g-sf-views" role="group" aria-label="${esc(tr('觀賞視角'))}"><button data-sf-view="world" type="button"></button><button data-sf-view="train" type="button">${esc(tr('陪它走走'))}</button></div>
      <p class="g-sf-hint">${esc(tr('拖曳移動 · 右鍵拖曳或雙指扭轉換角度 · 滾動或雙指縮放'))}</p><div class="g-sf-loading" role="status"><span></span><button class="g-sf-retry" type="button" hidden>${esc(tr('重新載入小車'))}</button></div></div>
      <div class="g-sf-tools"><div class="g-sf-seg" role="group" aria-label="${esc(tr('時間'))}">${FRAME_PERIODS.map(p=>`<button data-sf-period="${p}" type="button"></button>`).join('')}</div>
      <div class="g-sf-icons" role="group" aria-label="${esc(tr('列車與視角控制'))}"><button class="g-sf-play g-sf-icon" type="button"><svg class="g-ic g-ic-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg><svg class="g-ic g-ic-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg></button><button class="g-sf-out g-sf-icon" type="button" aria-label="${esc(tr('縮小場景'))}">−</button><button class="g-sf-in g-sf-icon" type="button" aria-label="${esc(tr('放大場景'))}">＋</button><button class="g-sf-reset g-sf-icon" type="button" aria-label="${esc(tr('重設視角'))}"><svg class="g-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11.5 12 5l8 6.5M6.5 10v9h11v-9"/></svg></button></div></div>
      <p class="g-sf-caption"></p></div></section>
      <div class="g-redeem" hidden><div class="g-redeem-card" role="dialog" aria-modal="true" aria-labelledby="gRedeemTitle" tabindex="-1"><h2 id="gRedeemTitle"></h2><p class="g-redeem-intro" hidden></p><p class="g-redeem-desc"></p><div class="g-redeem-acct"></div><div class="g-redeem-votes" hidden><span>${esc(tr('票數'))}</span><button type="button" data-votes="-1" aria-label="${esc(tr('少一票'))}">−</button><input class="g-redeem-n" type="number" inputmode="numeric" min="1" step="1" aria-label="${esc(tr('票數'))}"><button type="button" data-votes="1" aria-label="${esc(tr('多一票'))}">＋</button></div><p class="g-redeem-msg" role="status"></p><button class="g-redeem-go" type="button"></button><button class="g-redeem-close" type="button">${esc(tr('關閉'))}</button></div></div>
      <div class="g-pick" hidden><div class="g-pick-card" role="dialog" aria-modal="true" aria-labelledby="gPickTitle" tabindex="-1"><h2 id="gPickTitle">${esc(tr('選一款車'))}</h2><p class="g-pick-desc"></p><div class="g-pick-list"></div><button class="g-pick-close" type="button">${esc(tr('關閉'))}</button></div></div>
      <div class="g-about" hidden><div class="g-about-card" role="dialog" aria-modal="true" aria-labelledby="gAboutTitle" tabindex="-1"><h2 id="gAboutTitle"></h2><p class="g-about-text"></p><button class="g-about-close" type="button">${esc(tr('關閉'))}</button></div></div>`;

    // 頂列實高給 CSS 當內容的 scroll-margin-top（見 train-garage.css「避開 sticky 頂列」那條）。
    // 要看 border-box：頂列上內距是 max(12px, 瀏海安全區)，轉向時只有內距變、內容框不變，預設的觀察框收不到。
    const top=$('.g-top');resize=new ResizeObserver(()=>{dialog.style.setProperty('--g-top-h',top.getBoundingClientRect().height+'px');requestDraw();});resize.observe($('.g-view'));resize.observe($('.g-sf-view'));resize.observe(top,{box:'border-box'});
    visibility=new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;last=0;if(onScreen())requestDraw();else{cancelAnimationFrame(raf);raf=0;}},{root:dialog});visibility.observe($('.g-view'));
    $('.g-close').onclick=close;
    for(const b of dialog.querySelectorAll('.g-sf-music'))b.onclick=()=>host.music.toggle();
    showMusic();
    $('.g-retry').onclick=()=>{if(!renderer)rendererPromise=startRenderer();loadSelected();};
    $('.g-demo-off').onclick=()=>{demo=false;filter='owned';refresh();};
    $('.g-demo-start').onclick=()=>{demo=true;selected='e200';resetView();filter='owned';refresh();dialog.scrollTop=0;};
    $('.g-reset').onclick=()=>{filter='all';showGrid();};
    for(const b of dialog.querySelectorAll('[data-filter]'))b.onclick=()=>{filter=b.dataset.filter;showGrid();};
    $('.g-model-select').onchange=e=>chooseModel(e.target.value);
    const turn=(horizontal,vertical=0)=>{for(const g of gestures)g.halt();auto=false;yaw+=horizontal;elevation=Math.max(.08,Math.min(1.48,elevation+vertical));clampView();showControls();requestDraw();};
    // 旋轉、視角高低沒有按鈕：手勢（跟主地圖同一套，滑鼠右鍵拖曳、雙指扭轉與上推）與畫布上的方向鍵。
    const periodSelect=$('.g-period-select');periodSelect.value=periodChoice;
    periodSelect.onchange=()=>{periodChoice=periodSelect.value;try{localStorage.setItem(PERIOD_KEY,periodChoice);}catch{}period=pickedPeriod();showControls();requestDraw();};
    $('.g-reset-view').onclick=()=>{auto=false;resetView();showControls();requestDraw();};
    $('.g-auto').onclick=()=>{if(mode!=='model')running=!running;else auto=!auto;last=0;showControls();requestDraw();if(frameBack)host.music?.sceneRunning(running);};
    $('.g-reverse').onclick=()=>{direction*=-1;showControls();requestDraw();};
    // 第 4 格：先畫這款車能進、已解鎖的第一座（照場景列的順序），不然田園小站。
    for(const b of dialog.querySelectorAll('[data-view]'))b.onclick=()=>{if(b.dataset.view==='scene'){const ctx=walletCtx(),row=rows.find(r=>r.id===selected);openFrame(sceneList(ctx).find(s=>s!==DEFAULT_SCENE&&sceneOpen(ctx,s)&&runsIn(row,s))||DEFAULT_SCENE);showDetail();return;}if(mode===b.dataset.view)return;mode=b.dataset.view;auto=false;running=mode!=='model'&&!reduced.matches;resetView();last=0;showDetail();};
    $('.g-sf-leave').onclick=closeFrame;
    $('.g-swap').onclick=()=>{if(!closeStageCars(true))openStageCars();};
    $('.g-main').addEventListener('pointerdown',e=>{if(!e.target.closest('.g-swap-menu,.g-swap'))closeStageCars();});
    $('.g-swap-menu').addEventListener('focusout',e=>{const to=e.relatedTarget;if(to&&!e.currentTarget.contains(to)&&!to.closest('.g-swap'))closeStageCars();});
    // 按在車款選單裡不搬動焦點：Safari 不把焦點給按鈕，會跳到 dialog，上面的 focusout 當成離開，選單先關、點擊落空。
    for(const el of dialog.querySelectorAll('.g-swap-menu'))el.addEventListener('mousedown',e=>e.preventDefault());
    for(const b of dialog.querySelectorAll('[data-sf-view]'))b.onclick=()=>{trainView=b.dataset.sfView==='train';resetView();showControls();requestDraw();};
    for(const b of dialog.querySelectorAll('[data-sf-period]'))b.onclick=()=>{period=b.dataset.sfPeriod;showControls();requestDraw();};
    $('.g-redeem-go').onclick=e=>redeemDo(e.currentTarget.dataset.do);$('.g-redeem-close').onclick=closeRedeem;
    $('.g-redeem').onclick=e=>{if(e.target===e.currentTarget)closeRedeem();};
    $('.g-sf-about').onclick=e=>openAbout(e.currentTarget);$('.g-about-close').onclick=closeAbout;
    $('.g-about').onclick=e=>{if(e.target===e.currentTarget)closeAbout();};
    $('.g-stamps').onclick=e=>{const b=e.target.closest('[data-stamp-pick]');if(b)openPick(b.dataset.stampPick,b);const g=e.target.closest('[data-stamp-give]');if(g)openRedeem(g.dataset.stampGive,g);};
    $('.g-perks').onclick=e=>{const b=e.target.closest('[data-perk]');if(b)openRedeem(b.dataset.perk,b);};
    $('.g-outfits').onclick=e=>{const b=e.target.closest('[data-outfit]');if(b)openRedeem(b.dataset.outfit,b);else if(e.target.closest('.g-of-switch'))toggleOutfits();};
    // 許願票數：−／＋ 與直接輸入，夾在 1～maxVotes。
    $('.g-redeem-votes').onclick=e=>{const b=e.target.closest('[data-votes]');if(b)setWishVotes(wishVotes+Number(b.dataset.votes));};
    $('.g-redeem-n').oninput=e=>{const n=parseInt(e.currentTarget.value,10);if(Number.isInteger(n))setWishVotes(n,true);};
    $('.g-redeem-n').onchange=e=>setWishVotes(parseInt(e.currentTarget.value,10)||1);
    $('.g-pick-list').onclick=e=>{const b=e.target.closest('[data-item]');if(b)choosePick(b.dataset.item);};
    $('.g-pick-close').onclick=()=>closePick();$('.g-pick').onclick=e=>{if(e.target===e.currentTarget)closePick();};
    $('.g-fs').onclick=()=>setFullscreen(!fs);
    $('.g-zoom-in').onclick=()=>setZoom(zoom*1.2);$('.g-zoom-out').onclick=()=>setZoom(zoom/1.2);
    // 場景頁的鈕跟舞台同一套動作。
    $('.g-sf-retry').onclick=$('.g-retry').onclick;$('.g-sf-play').onclick=$('.g-auto').onclick;$('.g-sf-reset').onclick=$('.g-reset-view').onclick;
    $('.g-sf-in').onclick=$('.g-zoom-in').onclick;$('.g-sf-out').onclick=$('.g-zoom-out').onclick;
    gestureModule??=import('./rail-3d/map-gestures.js').catch(()=>{gestureModule=null;});
    for(const canvas of [$('.g-view'),$('.g-sf-view')]){
      canvas.onkeydown=e=>{if(['+','=','-','0'].includes(e.key)){e.preventDefault();if(e.key==='0')setZoom(1);else setZoom(zoom*(e.key==='-'?1/1.2:1.2));return;}const directions={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};if(directions[e.key]){e.preventDefault();turn(...directions[e.key]);}};
      gestureModule.then(m=>{if(m&&active&&canvas.isConnected)gestures.push(m.attachMapGestures(canvas,lens(canvas)));});
    }
    refresh();
  }
  function cleanup() {
    if (!active) return;
    active = false;renderSession++;modelTicket++;loadedId='';setFullscreen(false);
    cancelAnimationFrame(raf);raf=0;auto=running=false;for(const g of gestures)g.stop();gestures=[];resize?.disconnect();visibility?.disconnect();
    renderer?.trim();
    host?.onClose();
  }
  // iOS 15.0–15.3 沒有原生 dialog；整頁遮罩、焦點圈與 aria-hidden 提供同樣的返回流程。
  let legacyBackground=[], legacyOverflow='';
  function showDialog() {
    if(typeof dialog.showModal==='function'){dialog.showModal();return;}
    dialog.classList.add('g-legacy');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');
    if(!('open' in dialog))Object.defineProperty(dialog,'open',{get:()=>dialog.hasAttribute('open')});
    legacyBackground=[...document.body.children].filter(el=>el!==dialog).map(el=>[el,el.getAttribute('aria-hidden')]);
    for(const [el] of legacyBackground)el.setAttribute('aria-hidden','true');
    legacyOverflow=document.body.style.overflow;document.body.style.overflow='hidden';dialog.setAttribute('open','');
  }
  function close() {
    if(!dialog?.open)return;
    closeAbout();closePick();closeRedeem();setFullscreen(false);
    if(dialog.classList.contains('g-legacy')){
      dialog.removeAttribute('open');dialog.classList.remove('g-legacy');
      for(const [el,value] of legacyBackground)value===null?el.removeAttribute('aria-hidden'):el.setAttribute('aria-hidden',value);
      legacyBackground=[];document.body.style.overflow=legacyOverflow;
    }else dialog.close();
    cleanup();
  }
  document.addEventListener('focusin',e=>{if(dialog?.open&&dialog.classList.contains('g-legacy')&&!dialog.contains(e.target))$('.g-close').focus({preventScroll:true});});
  document.addEventListener('keydown',e=>{
    // 兌換視窗、場景頁的 Esc 在按鍵這一下就處理掉：Chrome 擋 modal dialog 的 cancel 要有新的使用者操作，連按幾次之後擋不住，車庫會整個關掉。
    if(dialog?.open&&(aboutOpen||pickSet||redeemScene||frameBack)&&e.key==='Escape'){e.preventDefault();backOut();return;}
    if(!dialog?.open||!dialog.classList.contains('g-legacy'))return;
    if(e.key==='Escape'){e.preventDefault();if(!backOut())close();return;}
    if(e.key!=='Tab')return;
    const els=[...dialog.querySelectorAll('button,a,input,select,summary,[tabindex]')].filter(el=>!el.disabled&&el.getClientRects().length&&!el.closest('[inert]')&&(!el.closest('details:not([open])')||el.tagName==='SUMMARY'));
    const at=els.indexOf(document.activeElement),next=els[(at+(e.shiftKey?-1:1)+els.length)%els.length];
    if(next){e.preventDefault();next.focus();}
  },true);
  function open(adapter, options={}) {
    if(dialog?.open){host=adapter;refresh();return;}
    if(active)cleanup();
    host=adapter;active=true;
    if(!dialog){dialog=document.createElement('dialog');dialog.id='trainGarage';dialog.setAttribute('aria-labelledby','garageTitle');document.body.append(dialog);dialog.addEventListener('cancel',e=>{e.preventDefault();if(!backOut())close();});dialog.addEventListener('close',()=>{if(!dialog.open)cleanup();});}
    demo=!!options.demo;data();selected=demo?'e200':rows.find(r=>r.owned)?.id||'emu3000';
    filter=demo||rows.some(r=>r.owned)?'owned':'all';auto=running=false;mode='model';frameBack='';resetView();direction=1;distance=0;travelTime=0;periodChoice=savedPeriodChoice();period=pickedPeriod();last=0;inView=true;
    trainView=innerWidth<=800;frameScene=viewScene='';
    rendererPromise=renderer?Promise.resolve():startRenderer();
    showDialog();build();dialog.scrollTop=0;$('.g-close').focus({preventScroll:true});requestDraw();
    loadIntros();
    reloadWallet(); // 「車庫場景」列出現時讀一次最新點數（同 App）；沒登入時什麼都不做
  }
  window.addEventListener('rail:native-back', e => {if(dialog?.open){e.preventDefault();e.stopImmediatePropagation();if(!backOut())close();}}, {capture:true});
  for(const type of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(type,()=>{if(fs&&!fsHistory&&!fsElement())setFullscreen(false);});
  window.addEventListener('popstate',()=>{if(fsHistory){fsHistory=false;setFullscreen(false);}});
  document.addEventListener('visibilitychange',()=>{last=0;if(document.hidden){cancelAnimationFrame(raf);raf=0;}else requestDraw();});
  reduced.addEventListener('change',()=>{renderer?.festoon({still:reduced.matches});if(reduced.matches&&dialog?.open){auto=running=false;showControls();requestDraw();}else requestDraw();});
  globalThis.TrainGarage={open,close,refresh,showMusic,collection,rules:RULES,goals:GOALS,get isOpen(){return !!dialog?.open;}};
})();
