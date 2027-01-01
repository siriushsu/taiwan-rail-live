// 列車視角畫面上的英文、日文、韓文：上方的路線與車次、下一站、距離、示意說明，小地圖卡片，進度條站名。外語介面才會載入。
// 車廂和駕駛室裡的螢幕、標示照實車寫中文，不翻。
// 車包和車內螢幕靠這幾個欄位的中文原字判斷站名，所以程式讀寫 textContent 仍是中文，畫到頁面上的才換成譯文。
window.RideLabels = (() => {
  'use strict';
  const LANGS = ['en', 'ja', 'ko'];
  const at = () => LANGS.indexOf(I18N_LANG);

  const LINES = {
    縱貫線北段: ['Western Line (North)', '縦貫線北段', '종관선 북부'], 縱貫線南段: ['Western Line (South)', '縦貫線南段', '종관선 남부'],
    山線: ['Mountain Line', '山線', '산선'], 海線: ['Coast Line', '海線', '해안선'], 成追線: ['Chengzhui Line', '成追線', '청쭈이선'],
    屏東線: ['Pingtung Line', '屏東線', '핑둥선'], 南迴線: ['South-Link Line', '南廻線', '남회선'], 臺東線: ['Taitung Line', '台東線', '타이둥선'],
    北迴線: ['North-Link Line', '北廻線', '북회선'], 宜蘭線: ['Yilan Line', '宜蘭線', '이란선'],
    內灣線: ['Neiwan Line', '内湾線', '네이완선'], 六家線: ['Liujia Line', '六家線', '류자선'], 平溪線: ['Pingxi Line', '平渓線', '핑시선'],
    深澳線: ['Shen’ao Line', '深澳線', '선아오선'], 集集線: ['Jiji Line', '集集線', '지지선'], 沙崙線: ['Shalun Line', '沙崙線', '사룬선'],
    文湖線: ['Wenhu Line', '文湖線', '원후선'], 淡水信義線: ['Tamsui-Xinyi Line', '淡水信義線', '단수이신이선'], 新北投支線: ['Xinbeitou Branch', '新北投支線', '신베이터우 지선'],
    松山新店線: ['Songshan-Xindian Line', '松山新店線', '쑹산신뎬선'], 小碧潭支線: ['Xiaobitan Branch', '小碧潭支線', '샤오비탄 지선'],
    '中和新蘆線（迴龍）': ['Zhonghe-Xinlu Line', '中和新蘆線', '중허신루선'], '中和新蘆線（蘆洲）': ['Zhonghe-Xinlu Line', '中和新蘆線', '중허신루선'],
    中和新蘆線: ['Zhonghe-Xinlu Line', '中和新蘆線', '중허신루선'], 板南線: ['Bannan Line', '板南線', '반난선'], 環狀線: ['Circular Line', '環状線', '순환선'],
    三鶯線: ['Sanying Line', '三鶯線', '싼잉선'], 機場捷運: ['Airport MRT', '空港MRT', '공항 MRT'], 綠線: ['Green Line', '緑線', '그린라인'],
    紅線: ['Red Line', '赤線', '레드라인'], 橘線: ['Orange Line', 'オレンジ線', '오렌지라인'], 環狀輕軌: ['Circular Light Rail', 'ライトレール環状線', '순환 경전철'],
    虎尾線: ['Huwei Sugar Railway', '虎尾糖業鉄道', '후웨이 제당 철도'], 綠山線: ['Green Mountain Line', '緑山線', '뤼산선'], 藍海線: ['Blue Seaside Line', '藍海線', '란하이선'], 安坑輕軌: ['Ankeng Light Rail', '安坑ライトレール', '안컹 경전철'],
    高鐵: ['High Speed Rail', '台湾高速鉄道', '고속철도'], 祝山線: ['Zhushan Line', '祝山線', '주산선'], 神木線: ['Shenmu Line', '神木線', '선무선'], 沼平線: ['Zhaoping Line', '沼平線', '자오핑선'], 溪湖線: ['Xihu Sugar Railway', '渓湖糖業鉄道', '시후 제당 철도'], 橋頭線: ['Ciaotou Sugar Railway', '橋頭糖業鉄道', '차오터우 제당 철도'], 烏樹林線: ['Wushulin Sugar Railway', '烏樹林糖業鉄道', '우수린 제당 철도'], 新營線: ['Xinying Sugar Railway', '新営糖業鉄道', '신잉 제당 철도'], 蒜頭線: ['Suantou Sugar Railway', '蒜頭糖業鉄道', '쑤안터우 제당 철도'],
    山海號: ['Mountain & Sea', '山海号', '산하이호'], 平原號: ['Plains Explorer', '平原号', '핑위안호']
  };
  const FOREST = ['Alishan Main Line', '阿里山本線', '아리산 본선']; // 目錄把本線拆成三段「本線（起－迄）」

  // 站名索引沒有的：兩座號誌站，還有不載客、不在即時地圖上的虎尾線
  const STATIONS = { 枋野: ['Fangye', '枋野', '팡예'], 新馬: ['Xinma', '新馬', '신마'],
    虎尾糖廠: ['Huwei Sugar Factory', '虎尾製糖工場', '후웨이 제당 공장'], 北溪厝: ['Beixicuo', '北渓厝', '베이시춰'],
    九號裝車場: ['No. 9 Loading Yard', '第9積込場', '제9적재장'], 十號裝車場: ['No. 10 Loading Yard', '第10積込場', '제10적재장'], 十一號裝車場: ['No. 11 Loading Yard', '第11積込場', '제11적재장'], 十二號裝車場: ['No. 12 Loading Yard', '第12積込場', '제12적재장'], 十三號裝車場: ['No. 13 Loading Yard', '第13積込場', '제13적재장'] };
  const PLAY = { 出發: ['Go', '出発', '출발'], 繼續: ['Resume', '再開', '계속'], 暫停: ['Pause', '一時停止', '일시정지'] };

  const STOP = {
    下一站: ['Next', '次は', '다음 역'], 停靠: ['At', '停車中', '정차 중'], 終點: ['Terminus', '終点', '종착역'],
    待避: ['Waiting at', '待避中', '대피 중'], 折返: ['Reversing at', '折り返し', '방향 전환'], 出發: ['Departing', '発車', '출발']
  };
  const LEFT = {
    全線坐完: ['End of the line', '全線乗車', '전 구간 완주'], 停站中: ['Stopped', '停車中', '정차 중'],
    已抵達: ['Arrived', '到着', '도착'], 換向中: ['Reversing', '折り返し中', '방향 전환 중']
  };

  const SCOPE = {
    示意: ['Simulated', 'イメージ', '예시'],
    北捷: ['Taipei Metro', '台北メトロ', '타이베이 메트로'], 台鐵: ['TRA', '台湾鉄路', '대만철도'],
    '北捷 CR381A（尚未載客）': ['Taipei Metro CR381A (not yet in service)', '台北メトロ CR381A（営業前）', '타이베이 메트로 CR381A(운행 전)'],
    '文湖線 BT370': ['Wenhu Line BT370', '文湖線 BT370', '원후선 BT370'], '文湖線 VAL256': ['Wenhu Line VAL256', '文湖線 VAL256', '원후선 VAL256'],
    '環狀線 Y100': ['Circular Line Y100', '環状線 Y100', '순환선 Y100'], 三鶯線電聯車: ['Sanying Line train', '三鶯線の電車', '싼잉선 전동차'],
    '桃園機捷 普通車': ['Airport MRT Commuter', '桃園空港MRT 各駅停車', '공항 MRT 일반열차'], '桃園機捷 直達車': ['Airport MRT Express', '桃園空港MRT 直達列車', '공항 MRT 급행열차'],
    '高雄捷運 紅橘線': ['Kaohsiung Metro', '高雄メトロ', '가오슝 메트로'], 台中捷運綠線: ['Taichung Metro Green Line', '台中メトロ緑線', '타이중 MRT 그린라인'],
    '高雄輕軌 一期': ['Kaohsiung Light Rail, first fleet', '高雄ライトレール 1期車', '가오슝 경전철 1기'], '高雄輕軌 二期': ['Kaohsiung Light Rail, second fleet', '高雄ライトレール 2期車', '가오슝 경전철 2기'],
    淡海輕軌: ['Danhai Light Rail', '淡海ライトレール', '단하이 경전철'], 安坑輕軌: LINES.安坑輕軌, '高鐵 700T': ['THSR 700T', '台湾高速鉄道 700T', '고속철도 700T'],
    普悠瑪: ['Puyuma', '普悠瑪号', '푸유마호'], 太魯閣: ['Taroko', '太魯閣号', '타이루거호'], 推拉式自強號: ['Push-pull Tze-Chiang', 'プッシュプル自強号', '푸시풀 쯔창호'],
    '莒光號（E200 機車＋客車）': ['Chu-Kuang (E200 + coaches)', '莒光号（E200形＋客車）', '쥐광호(E200+객차)'],
    林鐵柴油機車與阿里山號: ['Alishan diesel and coaches', '阿里山号（ディーゼル機関車）', '아리산호(디젤 기관차)'],
    日立柴油機車與觀光客車: ['Hitachi diesel and open coaches', '日立ディーゼル機関車と観光客車', '히타치 디젤 기관차와 관광 객차'],
    '德馬 B 型柴油機車與觀光客車': ['Diema Type B diesel and open coaches', 'ディーマB形ディーゼル機関車と観光客車', '디마 B형 디젤 기관차와 관광 객차'],
    日立柴油機車與甘蔗車: ['Hitachi diesel and cane cars', '日立ディーゼル機関車とサトウキビ車', '히타치 디젤 기관차와 사탕수수차'],
    '德馬 B 型柴油機車與甘蔗車': ['Diema Type B diesel and cane cars', 'ディーマB形ディーゼル機関車とサトウキビ車', '디마 B형 디젤 기관차와 사탕수수차'],
    '346 號蒸汽機車與觀光客車': ['Steam locomotive 346 and open coaches', '346号蒸気機関車と観光客車', '346호 증기 기관차와 관광 객차'],
    福森號: ['Fusen', '福森号', '푸선호'], 栩悅號: ['Xuyue', '栩悦号', '쉬웨호'],
    駕駛室示意: ['driver’s cab', '運転室', '운전실'], 機車駕駛室示意: ['locomotive cab', '機関車の運転室', '기관차 운전실'], 上半玻璃示意: ['half-glass cab wall', '運転室の上半ガラス', '운전실 상부 유리'],
    車頭窗示意: ['front window', '前面窓', '앞창'], 前窗觀景: ['front window', '前面窓', '앞창'], 客室示意: ['cabin', '客室', '객실'], 二期客室示意: ['cabin', '客室', '객실'],
    車尾後窗: ['rear window', '後面窓', '뒤창'], '車尾駕駛台（未操作）': ['rear cab (not in use)', '後部運転台（不使用）', '후부 운전대(미사용)'],
    駕駛台: ['cab', '運転台', '운전대'], 客室: ['cabin', '客室', '객실'], 車頭窗: ['front window', '前面窓', '앞창'], 車尾窗: ['rear window', '後面窓', '뒤창'],
    末節客車端門: ['rear coach door', '最後尾客車の貫通扉', '마지막 객차 끝문'], 車尾: ['rear', '最後尾', '열차 뒤'], 會車: ['passing trains', 'すれ違い', '교행'],
    站體及號誌: ['stations and signals', '駅と信号', '역과 신호'], 站體: ['stations', '駅', '역'],
    '鄰股標高與使用狀態、地面及店面': ['nearby tracks, ground and shops', '隣の線路、地面、店舗', '옆 선로, 지면, 상점'],
    '街景、人車與植被': ['streets, people and plants', '街並み、人と車、植物', '거리, 사람과 차량, 식물'],
    '露天段有街景、人車與植被': ['open-air streets, people and plants', '地上区間の街並み、人と車、植物', '지상 구간의 거리, 사람과 차량, 식물'],
    '鄰股軌高、第三軌側與跨軌門架為示意': ['nearby tracks, third rail and gantries', '隣の線路、第三軌条、架線門', '옆 선로, 제3궤조, 가선 문형주']
  };

  // 小地圖卡片與 App 車窗頁的按鈕
  const UI = {
    故事: ['Story', '物語', '이야기'], 清單: ['List', '一覧', '목록'], 有聲: ['Sound', '音声', '소리'], 自動轉頭: ['Auto pan', '自動首振り', '자동 시선'],
    展開: ['Expand', '拡大', '펼치기'], 縮小: ['Less', '縮小', '작게'], 收: ['×', '×', '×'], 範圍: ['Range', '範囲', '범위'],
    接續: ['Continues', 'つづく', '이어짐'], 'N↑ 26 km 範圍': ['N↑ 26 km', 'N↑ 26 km', 'N↑ 26 km'],
    縮小地圖: ['Mini map', 'ミニマップ', '미니맵'], 收起縮小地圖: ['Close mini map', 'ミニマップを閉じる', '미니맵 닫기'], 打開縮小地圖: ['Open mini map', 'ミニマップを開く', '미니맵 열기'],
    播放或暫停音樂: ['Play or pause music', '音楽の再生・一時停止', '음악 재생 또는 일시정지'], 換一首: ['Next track', '次の曲', '다음 곡']
  };

  const REAR = ['Rear', '最後尾', '열차 뒤'];

  function station(name, sys) {
    if (STATIONS[name]) return STATIONS[name][at()];
    const find = s => window.stationName?.(s, sys) || s, found = find(name);
    // 車窗目錄寫「左營(舊城)」「新城 (太魯閣)」，站名索引沒有括號那段
    return found === name ? find(name.replace(/\s*[（(][^（()）]*[)）]$/, '')) : found;
  }
  const line = name => (/^本線/.test(name) ? FOREST : LINES[name])?.[at()] || name;

  function title(text, sys) {
    const m = /^(.+?)(?: (\S+) 次)?( 直達車)?(?: (順行|逆行)| 往 (.+))$/.exec(text);
    if (!m) return text;
    const i = at(), [, ln, no, express, loop, dest] = m;
    const head = [line(ln), express && ['Express', '直達列車', '급행열차'][i], no].filter(Boolean).join(' ');
    // 只有高雄輕軌會寫順行、逆行
    if (loop) return head + ' · ' + { 順行: ['Clockwise', '時計回り', '정방향'], 逆行: ['Counterclockwise', '反時計回り', '역방향'] }[loop][i];
    const to = station(dest, sys);
    return [`${head} to ${to}`, `${head} · ${to}行き`, `${head} · ${to}행`][i];
  }
  function next(text, sys) {
    const m = /^(\S+)\s+(.+)$/.exec(text);
    return m && STOP[m[1]] ? STOP[m[1]][at()] + ' ' + station(m[2], sys) : text;
  }
  function left(text) {
    const m = /^距下一站 (\S+) m$/.exec(text);
    if (m) return [`${m[1]} m to go`, `あと ${m[1]} m`, `${m[1]} m 남음`][at()];
    return LEFT[text]?.[at()] || text;
  }
  function scope(text) {
    const word = s => {
      const type = /^(北捷|台鐵) ([A-Z]+\d+)$/.exec(s);
      return type ? SCOPE[type[1]][at()] + ' ' + type[2] : SCOPE[s]?.[at()];
    };
    return text.split(' · ').map(part => {
      const all = word(part), items = part.split('、').map(word);
      return all || (items.every(Boolean) ? items.join(I18N_LANG === 'ja' ? '、' : ', ') : part);
    }).join(' · ');
  }

  function ui(text, sys) {
    const i = at(), dot = /^([●○] )(.+)$/.exec(text), to = /^往 (.+)$/.exec(text);
    if (dot) return dot[1] + ui(dot[2], sys);
    if (to) return [`to ${station(to[1], sys)}`, `${station(to[1], sys)}行き`, `${station(to[1], sys)}행`][i];
    if (UI[text] || STOP[text]) return (UI[text] || STOP[text])[i];
    const found = next(text, sys);
    return found === text ? station(text, sys) : found;
  }

  const FIELDS = { '#l90title': title, '#l90next': next, '#l90left': left, '#scope': scope, '#hint b': scope, '#play': text => PLAY[text]?.[at()] || text };
  const CARD = '#storyToggle,#storyList,#mm1open span,#mm1 .hud span,#mm1 .plate div:not(.f),#mm1 .plate span,#mm1 .row>button:not([data-k=music],[data-k=next])';
  const NAMED = '#mm1,#mm1open,#mm1x,#mm1 [data-k]';

  function mount(frame) {
    const doc = frame.contentDocument, win = frame.contentWindow;
    if (!doc?.body || frame.__labels?.doc === doc) return frame.__labels?.paint();
    const id = new URLSearchParams(win.location.search).get('line') || '', kind = id.split('-')[0];
    const sys = ['tra', 'thsr', 'afr', 'tsc'].includes(kind) ? kind + '_sched' : kind;
    const text = Object.getOwnPropertyDescriptor(win.Node.prototype, 'textContent');
    const css = doc.createElement('style'), paints = new Map();
    const say = (f, zh) => at() < 0 ? zh : f(zh, sys);
    const paint = () => {
      css.textContent = at() < 0 ? '' : `html.rear90 body #l90next::after{content:"${REAR[at()]}"}body #mm1.s22wide .row>button{font-size:12px;padding-inline:2px}`;
      paints.forEach(f => f());
      win.dispatchEvent(new win.Event('resize')); // 進度條依新的字寬重排站名
    };
    const add = (el, f) => { if (!el || paints.has(el)) return; paints.set(el, f); f(); return true; };
    // 讀寫都是中文，只有畫出來的是譯文
    function field(el, f) {
      if (!el || el.children.length || paints.has(el)) return;
      let zh = text.get.call(el);
      const show = () => { const s = say(f, zh); if (text.get.call(el) !== s) text.set.call(el, s); };
      Object.defineProperty(el, 'textContent', { configurable: true, get: () => zh, set: v => { zh = String(v ?? ''); show(); } });
      add(el, show);
    }
    // 進度條要用畫出來的字數排位置，讀到的就是譯文
    function name(el) {
      const zh = el.textContent;
      return add(el, () => { el.textContent = say(station, zh); });
    }
    function label(el) {
      const zh = el.getAttribute('aria-label'), key = 'label ' + (el.id || el.dataset.k);
      if (zh) add(key, () => el.setAttribute('aria-label', say(ui, zh)));
    }
    // 小地圖的站名畫在 canvas 上
    function map(canvas) {
      const ctx = canvas?.getContext('2d');
      if (ctx && !paints.has(canvas)) for (const k of ['fillText', 'strokeText', 'measureText']) {
        const draw = ctx[k];
        ctx[k] = (s, ...a) => draw.call(ctx, say(ui, String(s)), ...a);
      }
      add(canvas, () => {});
    }
    function take() {
      for (const key in FIELDS) field(doc.querySelector(key), FIELDS[key]);
      for (const el of doc.querySelectorAll(CARD)) field(el, ui);
      for (const el of doc.querySelectorAll(NAMED)) label(el);
      map(doc.querySelector('#mm1 canvas'));
      if ([...doc.querySelectorAll('#l90bar .name')].map(name).some(Boolean)) win.dispatchEvent(new win.Event('resize'));
    }
    doc.head.append(css);
    frame.__labels = { doc, paint };
    take(); paint();
    // 標題、小地圖、進度條要等行程載好才建立，換路線時也會重建
    let due = 0;
    new win.MutationObserver(list => {
      if (!due && list.some(m => [...m.addedNodes].some(n => n.nodeType === 1))) due = win.setTimeout(() => { due = 0; take(); }, 0);
    }).observe(doc.body, { childList: true, subtree: true });
  }

  return { mount, title, next, left, scope };
})();
