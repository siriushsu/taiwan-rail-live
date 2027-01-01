// 推薦的是站間與時段。車次、停靠和方向每次從地圖當天的班表重找。
(() => {
  'use strict';
  function section(id, from, to, hour, zh, en, ja, ko) {
    const line = id.slice(0, -2), dir = id.at(-1);
    const system = line.split('-')[0];
    const sys = ['tra', 'thsr', 'afr', 'tsc'].includes(system) ? system + '_sched' : system;
    const labels = {en, ja, ko};
    const text = i => (labels[I18N_LANG] || zh)[i];
    return {key:id, sys, line, dir, from, to, hour,
      get lineName() { return text(0); }, get title() { return text(1); }, get reason() { return text(2); }};
  }

  const list = [
    section('tra-south-link-b', '金崙', '瀧溪', 9,
      ['台鐵南迴線', '山海之間', '看海岸在隧道口一次次出現。'],
      ['TRA South-Link Line', 'Sea between the hills', 'Watch the coast reappear after each tunnel.'],
      ['台鉄南廻線', '山と海の間', 'トンネルを抜けるたびに海岸が顔を出します。'],
      ['타이완 철도 남회선', '산과 바다 사이', '터널을 나설 때마다 해안이 다시 보여요.']),
    section('mrt-BR-b', '大湖公園', '港墘', 10,
      ['文湖線', '高架看內湖', '從湖畔出發，沿著高架彎進街區。'],
      ['Wenhu Line', 'Above Neihu', 'Follow the elevated curves from the lake into town.'],
      ['文湖線', '高架から見る内湖', '湖畔を出て、高架のカーブを街へ進みます。'],
      ['원후선', '위에서 보는 네이후', '호숫가에서 고가 선로를 따라 시내로 들어가요.']),
    section('afr-main-1-a', '樟腦寮', '獨立山', 10,
      ['阿里山林鐵本線', '繞上獨立山', '跟著連續的彎道，一圈圈爬上山坡。'],
      ['Alishan Forest Railway', 'Climbing Dulishan', 'Trace the spirals as the train gains height.'],
      ['阿里山森林鉄道本線', '独立山を登る', 'ループを描きながら、少しずつ山を登ります。'],
      ['아리산 산림철도 본선', '두리산을 오르며', '선로가 산비탈을 휘감으며 조금씩 높아져요.']),
    section('krtc-C-a', '真愛碼頭', '哈瑪星', 16,
      ['高雄環狀輕軌', '港邊搭輕軌', '沿碼頭慢行，穿過駁二的兩個小站。'],
      ['Kaohsiung Light Rail', 'Along the docks', 'Roll along the waterfront through two Pier-2 stops.'],
      ['高雄環状ライトレール', '港のライトレール', '岸壁に沿って、駁二の二つの電停を通ります。'],
      ['가오슝 순환 경전철', '부둣가 경전철', '항구를 따라 보얼의 두 정거장을 지나가요.']),
    section('thsr-main-a', '嘉義', '台南', 14,
      ['台灣高鐵', '飛越嘉南平原', '看田野從高架橋兩側快速掠過。'],
      ['Taiwan High Speed Rail', 'Across the Chianan Plain', 'Watch fields rush by on both sides of the viaduct.'],
      ['台湾高速鉄道', '嘉南平原を駆ける', '高架の両側を田園風景が流れていきます。'],
      ['타이완 고속철도', '자난 평원을 가로질러', '고가교 양옆으로 들판이 빠르게 스쳐 가요.']),
    section('tra-taitung-b', '池上', '關山', 8,
      ['台鐵臺東線', '縱谷的早晨', '望向田野兩旁，看看縱谷的山稜。'],
      ['TRA Taitung Line', 'Valley morning', 'Look past the fields to the ridges on either side.'],
      ['台鉄台東線', '縦谷の朝', '田畑の向こうに、谷を挟む山並みが続きます。'],
      ['타이완 철도 타이둥선', '계곡의 아침', '들판 너머로 계곡 양쪽의 산줄기를 바라보세요.']),
    section('ntalrt-K-b', '十四張', '陽光運動公園', 11,
      ['安坑輕軌', '跨過新店溪', '從十四張出發，在高架上看河道轉彎。'],
      ['Ankeng Light Rail', 'Across the Xindian River', 'Follow the bend of the river from the elevated tracks.'],
      ['安坑ライトレール', '新店渓を渡る', '十四張を出て、高架から川の曲がりを眺めます。'],
      ['안컹 경전철', '신뎬강을 건너', '스쓰장에서 출발해 고가에서 굽이치는 강을 내려다봐요.']),
    section('tra-coast-a', '白沙屯', '通霄', 15,
      ['台鐵海線', '苗栗海岸', '從白沙屯向南，沿海線經過新埔。'],
      ['TRA Coast Line', 'Miaoli coast', 'Head south past Xinpu on the coastal railway.'],
      ['台鉄海線', '苗栗の海岸', '白沙屯から海線を南へ、新埔を通ります。'],
      ['타이완 철도 해안선', '먀오리 해안', '바이사툰에서 해안선을 따라 남쪽으로 신푸를 지나가요.']),
    section('tymc-A-a', '林口站', '山鼻站', 13,
      ['桃園機場捷運', '從台地下坡', '林口到山鼻，一路看地勢從高處降下來。'],
      ['Taoyuan Airport MRT', 'Down from the plateau', 'Watch the land drop away between Linkou and Shanbi.'],
      ['桃園空港MRT', '台地を下る', '林口から山鼻へ、徐々に標高が下がります。'],
      ['타오위안 공항철도', '대지에서 내려오는 길', '린커우에서 산비까지 점점 낮아지는 지형을 살펴보세요.']),
    section('tra-pingxi-a', '十分', '平溪', 10,
      ['台鐵平溪線', '溪谷裡的小站', '沿著彎道找望古和嶺腳兩座小站。'],
      ['TRA Pingxi Line', 'Valley stops', 'Look for Wanggu and Lingjiao along the bends.'],
      ['台鉄平渓線', '谷間の小さな駅', 'カーブの先に望古と嶺脚の駅を探してみましょう。'],
      ['타이완 철도 핑시선', '골짜기의 작은 역', '굽은 선로를 따라 왕구역과 링자오역을 찾아보세요.']),
    section('tmrt-TG-a', '市政府', '南屯', 16,
      ['台中捷運綠線', '文心路上空', '沿著市區高架，經過水安宮和文心森林公園。'],
      ['Taichung Metro Green Line', 'Above Wenxin Road', 'Ride above the city past Shui-an Temple and Wenxin Forest Park.'],
      ['台中MRT緑線', '文心路の上を走る', '市街地の高架を進み、水安宮と文心森林公園を通ります。'],
      ['타이중 MRT 녹선', '원신루 위를 달리며', '도심 고가를 따라 수이안궁과 원신삼림공원을 지나가요.']),
    section('tra-yilan-a', '外澳', '大溪', 8,
      ['台鐵宜蘭線', '東北角的海彎', '從外澳往北，沿著海岸的弧線前進。'],
      ['TRA Yilan Line', 'Northeast bays', 'Follow the curve of the coast north from Wai’ao.'],
      ['台鉄宜蘭線', '北東海岸の入り江', '外澳から北へ、海岸のカーブに沿って進みます。'],
      ['타이완 철도 이란선', '북동쪽 해안의 굽이', '와이아오에서 북쪽으로 굽은 해안을 따라가요.']),
    section('ntdlrt-VB-b', '淡水漁人碼頭', '濱海沙崙', 16,
      ['淡海輕軌藍海線', '漁人碼頭出發', '從終點站折回，沿街穿過沙崙。'],
      ['Danhai LRT Blue Seaside Line', 'From Fisherman’s Wharf', 'Leave the terminus and follow the streets through Shalun.'],
      ['淡海ライトレール藍海線', '漁人碼頭から', '終点から折り返し、沙崙の街を走ります。'],
      ['단하이 경전철 란하이선', '위런마터우에서 출발', '종점에서 출발해 사룬 거리를 지나가요.']),
    section('tra-neiwan-b', '內灣', '合興', 11,
      ['台鐵內灣線', '內灣出山', '從山裡的終點站出發，經富貴回到合興。'],
      ['TRA Neiwan Line', 'Out of the hills', 'Leave the mountain terminus for Hexing via Fugui.'],
      ['台鉄内湾線', '山あいを下る', '山あいの終点から富貴を経て合興へ向かいます。'],
      ['타이완 철도 네이완선', '산을 내려오는 길', '산속 종점에서 출발해 푸구이를 거쳐 허싱으로 가요.']),
    section('krtc-KR-b', '橋頭火車站', '都會公園', 9,
      ['高雄捷運紅線', '橋頭往南', '從高架上看橋頭糖廠站與青埔站接連出現。'],
      ['Kaohsiung MRT Red Line', 'South from Ciaotou', 'Pass the sugar refinery stop and Cingpu on elevated tracks.'],
      ['高雄MRT紅線', '橋頭から南へ', '高架を走り、橋頭糖廠駅と青埔駅を通ります。'],
      ['가오슝 MRT 홍선', '차오터우에서 남쪽으로', '고가 선로를 따라 차오터우 제당공장역과 칭푸역을 지나가요.']),
    section('afr-shenmu-b', '阿里山', '神木', 14,
      ['阿里山林鐵神木線', '林間慢車', '從阿里山緩緩下坡，一站就到神木。'],
      ['Alishan Shenmu Line', 'Forest local', 'Take the gentle downhill ride one stop to Shenmu.'],
      ['阿里山森林鉄道神木線', '森の中をゆっくりと', '阿里山から坂を下ると、一駅で神木です。'],
      ['아리산 산림철도 선무선', '숲속 완행열차', '아리산에서 천천히 한 정거장 내려가면 선무예요.']),
    section('mrt-R-a', '竹圍', '淡水', 16,
      ['淡水信義線', '河畔到淡水', '從竹圍經紅樹林，看河口逐漸開闊。'],
      ['Tamsui–Xinyi Line', 'Along the Tamsui River', 'Watch the estuary widen as you pass Hongshulin.'],
      ['淡水信義線', '川沿いに淡水へ', '竹囲から紅樹林を過ぎ、河口が広がります。'],
      ['단수이신이선', '강을 따라 단수이로', '주웨이에서 홍수린을 지나며 넓어지는 하구를 바라봐요.']),
    section('tra-jiji-a', '集集', '水里', 11,
      ['台鐵集集線', '往水里的山路', '沿著山腳轉彎，看軌道往水里爬升。'],
      ['TRA Jiji Line', 'Towards Shuili', 'Round the foothills on the climb to Shuili.'],
      ['台鉄集集線', '水里への山道', '山裾を巡り、水里へ向けて少しずつ登ります。'],
      ['타이완 철도 지지선', '수이리로 가는 산길', '산기슭을 돌아 수이리까지 조금씩 올라가요.']),
    section('thsr-main-b', '新竹', '桃園', 10,
      ['台灣高鐵', '高速穿丘陵', '看窗外在高架與隧道間快速切換。'],
      ['Taiwan High Speed Rail', 'Through the hills', 'Speed from open viaducts into tunnels and back.'],
      ['台湾高速鉄道', '丘陵を駆け抜ける', '高架とトンネルで車窓が次々に変わります。'],
      ['타이완 고속철도', '언덕을 가로질러', '고가교와 터널을 오가며 창밖 풍경이 빠르게 바뀌어요.']),
    section('tra-shenao-a', '海科館', '八斗子', 13,
      ['台鐵深澳線', '海邊的一小站', '只搭短短一站，看看八斗子的海岸。'],
      ['TRA Shen’ao Line', 'One stop by the sea', 'Take a short hop to the coast at Badouzi.'],
      ['台鉄深澳線', '海辺の一駅', 'ほんの一駅で八斗子の海岸へ。'],
      ['타이완 철도 선아오선', '바닷가 한 정거장', '한 정거장만 타고 바더우쯔 해안을 만나 보세요.']),
    section('tsc-xihu-a', '溪湖', '草埔', 10,
      ['台糖五分車溪湖線', '糖廠出發看農田', '從糖廠廠房旁開出去，坐敞開的客車穿過溪湖的農田。假日行駛。'],
      ['Xihu Sugar Railway', 'From the mill to the fields', 'Leave the sugar mill in open coaches and roll through farmland. Weekends and holidays.'],
      ['渓湖糖業鉄道', '製糖工場から田園へ', '工場のそばを出て、窓のない客車で田畑の中を走ります。休日運行。'],
      ['시후 제당 철도', '제당공장에서 들판으로', '공장 옆을 출발해 탁 트인 객차로 농경지를 지나가요. 휴일 운행.']),
    section('tsc-qiaotou-a', '花卉中心', '捷運橋頭糖廠', 10,
      ['台糖五分車橋頭線', '花圃旁到高架下', '從花卉中心出發，沿著花圃開，鑽過捷運高架到終點。假日行駛。'],
      ['Ciaotou Sugar Railway', 'Past the nurseries', 'Leave the Flower Center, pass plant nurseries and duck under the metro viaduct. Weekends and holidays.'],
      ['橋頭糖業鉄道', '花畑のそばから高架の下へ', '花卉センターを出て花の栽培地に沿って走り、MRTの高架をくぐって終点へ。休日運行。'],
      ['차오터우 제당 철도', '꽃밭 옆에서 고가 아래로', '화훼센터를 출발해 꽃 재배지를 따라 달리다 MRT 고가 아래를 지나 종점에 닿아요. 휴일 운행.']),
    section('tsc-wushulin-a', '烏樹林', '新頂埤', 10,
      ['台糖五分車烏樹林線', '木造車站出發', '從烏樹林的木造車站出發，坐敞開的客車穿過樹林與農田，到新頂埤。假日行駛。'],
      ['Wushulin Sugar Railway', 'From a wooden station', 'Leave the wooden station at Wushulin in open coaches and roll through woods and fields to Xindingpi. Weekends and holidays.'],
      ['烏樹林糖業鉄道', '木造駅舎から出発', '烏樹林の木造駅舎を出て、窓のない客車で林と田畑を抜け、新頂埤へ。休日運行。'],
      ['우수린 제당 철도', '목조 역에서 출발', '우수린의 목조 역을 떠나 탁 트인 객차로 숲과 들판을 지나 신딩피까지 가요. 휴일 운행.']),
    section('tsc-xinying-a', '中興', '火燒店', 11,
      ['台糖五分車新營線', '老客車勝利號', '坐進只有一節的勝利號，看司機開車，過急水溪到火燒店。假日行駛。'],
      ['Xinying Sugar Railway', 'The Victory railcar', 'Sit behind the driver in a single vintage railcar, cross the Jishui River and end at Huoshaodian. Weekends and holidays.'],
      ['新営糖業鉄道', '1両だけの勝利号', '運転士のすぐ後ろに座り、急水渓を渡って火焼店へ。休日運行。'],
      ['신잉 제당 철도', '한 량짜리 승리호', '기관사 바로 뒤에 앉아 지수이강을 건너 훠사오뎬까지 가요. 휴일 운행.']),
    section('tsc-suantou-a', '蒜頭', '故宮南院', 10,
      ['台糖五分車蒜頭線', '從糖廠坐到博物館', '從蒜頭糖廠的老廠房旁出發，坐五分車穿過樹蔭，一路開進故宮南院。假日行駛。'],
      ['Suantou Sugar Railway', 'From mill to museum', 'Leave the old Suantou sugar mill and ride under the trees straight into the Palace Museum Southern Branch. Weekends and holidays.'],
      ['蒜頭糖業鉄道', '製糖工場から博物館へ', '蒜頭製糖工場の古い建物のそばを出て、木陰を抜け、故宮南院の園内まで。休日運行。'],
      ['쑤안터우 제당 철도', '제당 공장에서 박물관으로', '쑤안터우 제당 공장의 옛 건물 옆에서 출발해 나무 그늘을 지나 고궁 남원 안까지 가요. 휴일 운행.'])
  ];

  const systemOf = id => state.systems.find(s => s.id === id);
  const hs = 'thsr_sched';
  const trainAllowed = tr => !tr.loop && !tr.mine && !tr.xmasSleigh && !tr._cancelled && tr.stops?.length > 1;
  const railPosition = (tr, sec) => (tr.sys === hs ? window.S21HSR : window.S21Rail)?.map(tr, sec);
  const supports = ln => isTrtcBoardLine(ln) || window.RideSystems?.accepts(ln);
  const routeOf = ln => ln._sys + '-' + ln.id;
  const ticket = (item, depSec, arrSec, train, hit) =>
    ({item, sys:item.sys, train, hit, depSec, arrSec, sec:depSec});

  // 未開過該分頁時，只投影班表。實際換乘時改用地圖裡同一筆列車或線路物件。
  function scheduled(item, sys) {
    if (!window.RideSystems?.handles({sys:item.sys})) return null;
    let best = null;
    const at = item.hour * 3600;
    for (const tr of sys.data.trains || []) {
      if (!trainAllowed(tr) || tr.stops._prevNight) continue;
      const stops = tr.stops;
      const a = stops.findIndex(s => s.stop !== false && s.name === item.from);
      if (a < 0) continue;
      const dep = stops[a].depSec;
      if (best && Math.abs(dep-at) >= Math.abs(best.depSec-at)) continue;
      const b = stops.findIndex((s,i) => i > a && s.stop !== false && s.name === item.to);
      if (b < 0 || stops[b].arrSec <= dep) continue;
      if (sys.id !== hs) {
        const plan = S21Trips.make(tr.sys === sys.id ? tr : {...tr, sys:sys.id});
        if (!plan || S21Trips.at(plan,a)?.line !== item.key || S21Trips.at(plan,b-1)?.line !== item.key) continue;
      }
      best = ticket(item, dep, stops[b].arrSec, tr, null);
    }
    return best;
  }

  function frequency(item, sys) {
    const matches = l => routeOf(l) === item.line;
    let ln = state.lines.find(matches) || state.decoLines?.find(matches);
    if (!ln) {
      const source = sys.data.lines.find(l => sys.id + '-' + l.id === item.line);
      if (!source) return null;
      ln = {...source, times:sysTimesOf(sys,source), _sys:sys.id, _speed:sys.speed};
      prepFreqTimes(ln);
    }
    if (!supports(ln) || !ln._tt) return null;
    const from = ln.stations.findIndex(s => s.name === item.from);
    const to = ln.stations.findIndex(s => s.name === item.to);
    if (from < 0 || to < 0) return null;
    const dir = item.dir === 'a' ? 1 : -1;
    const at = item.hour * 3600;
    let best = null;
    for (const tr of ln._tt) {
      // [站序,發車秒,…] 只看偶數欄。環線終點相同，從下一站辨別方向。
      const a = tr.findIndex((v,i) => !(i%2) && v === from);
      if (a < 0 || a+2 >= tr.length) continue;
      const dep = tr[a+1];
      if (best && Math.abs(dep-at) >= Math.abs(best.depSec-at)) continue;
      if ((ln.loop ? klrtBoardRoute(ln,tr,a)?.direction : Math.sign(tr[a+2]-from)) !== dir) continue;
      const b = tr.findIndex((v,i) => i>a && !(i%2) && v === to);
      if (b < 0 || tr[b+1] <= dep) continue;
      const span = tr[b+1] - tr[b-1];
      const arrival = tr[b-1] + Math.min(span, runBetween(ln,tr[b-2],to) || span);
      best = ticket(item, dep, arrival, null, {ln,tr});
    }
    return best;
  }

  function resolve(key) {
    if (!state.ready) return null;
    const item = list.find(it => it.key === key);
    const sys = item && systemOf(item.sys);
    if (!sys) return null;
    return sys.mode === 'sched' ? scheduled(item,sys) : frequency(item,sys);
  }

  function allLines() {
    if (window.RideTransport?.transfer) return; // 這一頁只載了一個系統，沒有別的可以切
    if (state.group !== 'all') selectGroup(GROUPS.find(g => g.id === 'all'), true);
  }

  function board(ride) {
    const {train, hit} = ride;
    if (train) {
      setFollow(train, false, false, {keepNow:true});
      return state.followTrain === train ? ride : null;
    }
    setFreqFollow(hit);
    return state.freqFollow?.tr === hit.tr ? ride : null;
  }

  function follow(key) {
    if (loadRiding()) return null;
    let ride = resolve(key);
    if (!ride) return null;
    if (state.group !== 'all') {
      allLines();
      ride = resolve(key);
      if (!ride) return null;
    }
    // 先撥鐘再詢問地圖的誤點。取發車後一瞬，讓停站邊界歸到出發方向。
    const {train, hit, depSec} = ride;
    setSimSec(depSec);
    if (train) updateBlockHolds();
    const shift = train ? liveDelaySec(train) + blockHoldSec(train) : metroShiftSec(hit.ln,hit.tr);
    // 捷運即時校正只調整位置，不會把首站的可跟隨時段往前延伸。
    ride.sec = Math.max(depSec + shift, hit ? hit.tr[1] : 0) + 0.1;
    setSimSec(ride.sec);
    return board(ride);
  }

  function shuffled(values) {
    const seq = [...values];
    for (let i = seq.length-1; i > 0; --i) {
      const j = Math.floor(Math.random()*(i+1));
      [seq[i],seq[j]] = [seq[j],seq[i]];
    }
    return seq;
  }

  function activeTrain(tr, sec) {
    const m = railPosition(tr,sec);
    if (!m) return null;
    const line = tr.sys === hs ? 'thsr-main' : m.line.slice(0,-2);
    const s = tr.stops;
    const item = {sys:tr.sys, line, dir:m.dir, key:line+'-'+m.dir, from:s[0].name, to:s.at(-1).name};
    return ticket(item,s[0].depSec,s.at(-1).arrSec,tr,null);
  }
  function activeMetro(ln,tr,sec) {
    const info = freqTrainInfoAt(ln,tr,sec);
    if (!info.pos) return null;
    const hit = {ln,tr};
    tr = freqThroughTrip(ln,tr);
    const m = isTrtcBoardLine(ln) ? {dir:tr[0] < tr.at(-2) ? 'a' : 'b'} :
      RideSystems.map(ln,hit,info,sec);
    if (!m || m.terminal) return null;
    const line = routeOf(ln);
    const item = {sys:ln._sys, line, dir:m.dir, key:line+'-'+m.dir,
      from:ln.stations[tr[0]].name, to:ln.stations[tr.at(-2)].name};
    return ticket(item,tr[1],tr.at(-1),null,hit);
  }

  function followRandom(exclude) {
    if (!state.ready || loadRiding()) return null;
    const sec = state.simSec;
    const train = exclude?.train || state.followTrain;
    const hit = exclude?.hit || state.freqFollow;
    let skip = exclude?.item?.line || list.find(it => it.key === exclude)?.line;
    if (!skip && train) {
      const line = activeTrain(train,sec)?.item.line;
      // 換車鍵也會在抵達終點後出現，這時 map 已不接受新旅客。
      skip = line || (train.sys === hs ? 'thsr-main' : window.S21Trips?.make(train)?.parts.at(-1)?.line.slice(0,-2));
    }
    if (!skip && hit) {
      const ln = hit.ln || (hit.core ? metroCoreLineForId(hit.systemId, hit.lineId) : trtcOfficialLineForId(hit.lineId));
      if (ln) skip = routeOf(ln);
    }
    allLines();
    setSimSec(sec);
    // 實際在途且離終點還有一段時間，才有機會在載入後繼續看風景。
    const choices = [];
    for (const tr of state.trains) {
      if (tr === train || !trainAllowed(tr) || !window.RideSystems?.handles(tr)) continue;
      const tm = effTLive(tr);
      if (tm >= tr.stops[0].depSec && tm + 60 < tr.stops.at(-1).arrSec) choices.push({train:tr});
    }
    for (const ln of state.decoLines || state.lines || []) {
      if (!supports(ln)) continue;
      for (const tr of ln._tt || []) {
        const through = freqThroughTrip(ln,tr), tm = freqTrainTime(through,sec);
        if (tr !== hit?.tr && through !== hit?.tr && tm != null && tm + 60 < through.at(-1)) choices.push({ln,tr});
      }
    }
    for (const c of shuffled(choices)) {
      const ride = c.train ? activeTrain(c.train,sec) : activeMetro(c.ln,c.tr,sec);
      if (!ride || ride.item.line === skip) continue;
      ride.sec = sec;
      if (board(ride)) return ride;
    }
    for (const item of shuffled(offered())) {
      if (item.line === skip) continue;
      const ride = resolve(item.key);
      if (!ride || (train && ride.train === train) || (hit?.tr && ride.hit?.tr === hit.tr)) continue;
      const boarded = follow(item.key);
      if (boarded) return boarded;
    }
    return null;
  }

  // 糖鐵只在假日行駛，沒車的日子不推薦
  const offered = () => list.filter(item => item.sys !== 'tsc_sched' || resolve(item.key));
  // 虎尾運蔗線只運甘蔗，不載客，台糖沒有公布時刻，所以不在地圖上跑，也不進上面的名單（放空模式與隨機換車都從那裡挑）。點了換到另一頁
  const cane = (key, zh, en, ja, ko) => {
    const text = i => ({en, ja, ko}[I18N_LANG] || zh)[i];
    return {key, href:`./ride/cane/?line=${key}`, color:'#B07A2E',
      get lineName() { return text(0); }, get title() { return text(1); }, get stops() { return text(2); }, get reason() { return text(3); }};
  };
  const extras = [
    cane('tsc-huwei-a',
      ['台糖虎尾運蔗線', '空車去載甘蔗', '虎尾糖廠 → 十三號裝車場', '坐進柴油機車的駕駛室，拉著四十節空蔗車，從糖廠開往田裡的裝車場。'],
      ['Huwei Sugar Railway', 'Empties to the fields', 'Huwei Sugar Factory → No. 13 Loading Yard', 'Ride in the cab of a diesel hauling forty empty cane cars from the mill to the loading yards.'],
      ['虎尾糖業鉄道', '空車でサトウキビ畑へ', '虎尾製糖工場 → 第13積込場', 'ディーゼル機関車の運転室に乗り、空のサトウキビ車40両を引いて畑の積込場へ。'],
      ['후웨이 제당 철도', '빈 차로 사탕수수밭까지', '후웨이 제당 공장 → 제13적재장', '디젤 기관차 운전실에 앉아 빈 사탕수수차 40량을 끌고 밭의 적재장으로 가요.']),
    cane('tsc-huwei-b',
      ['台糖虎尾運蔗線', '滿載甘蔗回糖廠', '十三號裝車場 → 虎尾糖廠', '四十節蔗車裝滿甘蔗，慢慢拉過農田和馬路，回到虎尾糖廠。'],
      ['Huwei Sugar Railway', 'Loaded for the mill', 'No. 13 Loading Yard → Huwei Sugar Factory', 'Forty cars piled with cane roll slowly past fields and road crossings, back to the mill.'],
      ['虎尾糖業鉄道', 'サトウキビを満載して工場へ', '第13積込場 → 虎尾製糖工場', 'サトウキビを積んだ40両が、畑と踏切をゆっくり通って工場へ戻ります。'],
      ['후웨이 제당 철도', '사탕수수를 가득 싣고', '제13적재장 → 후웨이 제당 공장', '사탕수수를 가득 실은 40량이 논밭과 건널목을 천천히 지나 공장으로 돌아가요.'])
  ];
  window.RideGuide = {get list() { return offered(); }, extras, resolve, follow, followRandom};
})();
