/* 沿線小故事的規則（純函式，網站版）。
 * 照 App 的 railcore story/RailStory.kt 與 RailStoryRules.kt（native m9/release-210-1126）逐條移植，
 * 對照測試在 scripts/verify_rail_stories.mjs（App 的 RailStoryRulesTest 重點案例＋真資料幾班車）。
 * 故事的字是故事線定的原檔（data/rail_stories.json、data/rail_story_directions.json），這裡只切不改。
 * 畫面（字幕、配音、清單）在 index.html 的「沿線小故事」段。 */
(function (root) {
  'use strict';

  /** 車上看不看得到（資料檔 visibleFromTrain 四種原字）。小的排前面。 */
  const VIS_RANK = { '車上看得到': 0, '部分路段看得到': 1, '要下車': 3 };
  const visRank = raw => (raw in VIS_RANK ? VIS_RANK[raw] : 2);

  const VOICE_BASE = 'https://tiles.railisland.tw/rail-stories/voice/';
  const VOICE_DEFAULT = 'zh_pulcherrima';
  /** 播放時一頁最多幾個字。 */
  const PLAY_PAGE_MAX = 34;
  /** 英文一頁最多幾個字母（約兩行；中日文一個字大約是兩個字母寬）。 */
  const PLAY_PAGE_MAX_EN = 68;
  /** 韓文一頁最多幾個字（含空白；諺文一個字約跟中文一樣寬）。 */
  const PLAY_PAGE_MAX_KO = 40;

  // ── 語言（2026-11-29 網站跟上 App 2.1.1：英日韓介面也出故事；朗讀與字幕的語言各自可選，跟介面分開） ──
  // 照 App railcore RailStoryRules.kt（storyLang／voiceLang／captionLang／captionPass）與 RailStory.kt（StoryLabels）移植。

  /** 有故事稿與配音的語言（原稿＋data/rail_stories_<en|ja|ko>.json；R2 上 <語言>_<聲音> 資料夾）。 */
  const LANGS = ['zh', 'en', 'ja', 'ko'];
  /** 故事用哪一種語言：中文介面＝zh，日文＝ja，韓文＝ko，其餘＝en。[ui]＝介面語言（I18N_LANG）。 */
  const storyLang = ui => (ui === 'zh-TW' ? 'zh' : ui === 'ja' ? 'ja' : ui === 'ko' ? 'ko' : 'en');
  /** 各語言的預設聲音（同 App defaultVoice；人人免費）。 */
  const defaultVoice = lang => (lang === 'en' || lang === 'ko' ? 'sulafat' : lang === 'ja' ? 'sadachbia' : 'pulcherrima');
  /** 每種語言都有的四個聲音（同 App RailStoryRules.VOICES；R2 上 <語言>_<聲音> 16 個資料夾，檔名相同）。 */
  const VOICES = ['pulcherrima', 'leda', 'sadachbia', 'sulafat'];
  /** 選的聲音每種朗讀語言各存一個：`trainmap-story-speaker-<zh|en|ja|ko>`，值＝VOICES 之一；沒存過＝預設。 */
  const speakerKey = lang => 'trainmap-story-speaker-' + lang;
  /** 這一次用哪個聲音：有通行證才照選的，沒有通行證或沒選過＝那個語言的預設。選的值留著，通行證回來就恢復（同 App speaker）。 */
  const speaker = (lang, raw, hasPass) => (hasPass && VOICES.includes(raw) ? raw : defaultVoice(lang));
  /** 設定那一排的名字（中文原文，畫面再翻；同 App voiceLabel）。 */
  const voiceLabel = voice => (voice === 'leda' ? '年輕女聲' : voice === 'sadachbia' ? '生動男聲' : voice === 'sulafat' ? '溫暖女聲' : '中性');
  /** 念哪一種語言／字幕用哪一種語言：存的值是有的語言就照它，否則跟著故事的語言（介面）。 */
  const pickLang = (story, raw) => (LANGS.includes(raw) ? raw : story);
  /** 設定選了 [pick] 要存的值：跟故事的語言一樣＝null（不存，之後跟著介面走）。 */
  const storedLang = (pick, story) => (pick !== story && LANGS.includes(pick) ? pick : null);

  const SIDE_EN = { '右側': 'on the right', '左側': 'on the left', '右前方': 'ahead on the right', '左前方': 'ahead on the left',
    '右後方': 'behind on the right', '左後方': 'behind on the left' };
  const SIDE_KO = { '右側': '오른쪽', '左側': '왼쪽', '右前方': '오른쪽 앞', '左前方': '왼쪽 앞', '右後方': '오른쪽 뒤', '左後方': '왼쪽 뒤' };
  /** 看得到與否：[英, 日, 韓]，照 rank（0 看得到、1 部分、2 不確定、3 要下車）。 */
  const VIS_TEXT = [
    ['Visible from the train', '車窓から見える', '열차에서 보여요'],
    ['Visible on parts of the route', '一部区間で見える', '일부 구간에서 보여요'],
    ['May not be visible', '見えるか不明', '보이지 않을 수도 있어요'],
    ['Get off to see', '下車して見る', '내려서 봐야 해요'],
  ];
  const CATEGORY = {
    '車站': ['Station', '駅', '역'], '自然地景': ['Scenery', '自然景観', '자연 경관'],
    '建築古蹟': ['Historic building', '歴史的建造物', '역사 건축물'],
    '鐵道設施': ['Railway structure', '鉄道施設', '철도 시설'], '產業遺址': ['Industrial heritage', '産業遺産', '산업 유산'],
    '聚落老街': ['Old town', '集落・老街', '마을·옛 거리'], '其他': ['Other', 'その他', '기타'],
    '橋樑': ['Bridge', '橋梁', '다리'], '隧道': ['Tunnel', 'トンネル', '터널'], '宗教': ['Religious site', '宗教', '종교'],
  };
  /** 多語站名表沒有的四站（帶括號的站名、號誌站、新馬）：寫法照翻譯稿（同 App STATION_FIX）。 */
  const STATION_FIX = {
    en: { '左營(舊城)': 'Zuoying (Jiucheng)', '新城 (太魯閣)': 'Xincheng (Taroko)', '枋野': 'Fangye', '新馬': 'Xinma' },
    ja: { '左營(舊城)': '左営（旧城）', '新城 (太魯閣)': '新城（太魯閣）', '枋野': '枋野', '新馬': '新馬' },
    ko: { '左營(舊城)': '쭤잉(주청)', '新城 (太魯閣)': '신청(타이루거)', '枋野': '팡예', '新馬': '신마' },
  };
  /** 故事用到的線（系統｜線 id → [英, 日, 韓]），同 App StoryLabels.LINES。沒列到的用中文。 */
  const LINES = {
    'tra_sched|縱貫線北段': ['Western Line (North)', '縦貫線北段', '종관선 북부'],
    'tra_sched|縱貫線南段': ['Western Line (South)', '縦貫線南段', '종관선 남부'],
    'tra_sched|山線': ['Mountain Line', '山線', '산선'],
    'tra_sched|海線': ['Coast Line', '海線', '해선'],
    'tra_sched|宜蘭線': ['Yilan Line', '宜蘭線', '이란선'],
    'tra_sched|北迴線': ['North-Link Line', '北廻線', '북회선'],
    'tra_sched|臺東線': ['Taitung Line', '台東線', '타이둥선'],
    'tra_sched|南迴線': ['South-Link Line', '南廻線', '남회선'],
    'tra_sched|屏東線': ['Pingtung Line', '屏東線', '핑둥선'],
    'tra_sched|PINGXI': ['Pingxi Line', '平渓線', '핑시선'],
    'tra_sched|NEIWAN': ['Neiwan Line', '内湾線', '네이완선'],
    'tra_sched|JIJI': ['Jiji Line', '集集線', '지지선'],
    'tra_sched|SHENAO': ["Shen'ao Line", '深澳線', '선아오선'],
    'tra_sched|SHALUN': ['Shalun Line', '沙崙線', '사룬선'],
    'tra_sched|chengzhui': ['Chengzhui Line', '成追線', '청주이선'],
    'thsr_sched|THSR': ['Taiwan High Speed Rail', '台湾高速鉄道', '대만 고속철도'],
    'afr_sched|AFR_MAIN': ['Alishan Forest Railway Main Line', '阿里山森林鉄道 本線', '아리산 삼림철도 본선'],
    'afr_sched|AFR_SHENMU': ['Alishan Forest Railway Shenmu Line', '阿里山森林鉄道 神木線', '아리산 삼림철도 선무선'],
    'afr_sched|AFR_ZHAOPING': ['Alishan Forest Railway Zhaoping Line', '阿里山森林鉄道 沼平線', '아리산 삼림철도 자오핑선'],
    'afr_sched|AFR_ZHUSHAN': ['Alishan Forest Railway Zhushan Line', '阿里山森林鉄道 祝山線', '아리산 삼림철도 주산선'],
    'mrt|BL': ['Taipei Metro Bannan Line', '台北メトロ 板南線', '타이베이 메트로 반난선'],
    'mrt|BR': ['Taipei Metro Wenhu Line', '台北メトロ 文湖線', '타이베이 메트로 원후선'],
    'mrt|G': ['Taipei Metro Songshan-Xindian Line', '台北メトロ 松山新店線', '타이베이 메트로 쑹산신뎬선'],
    'mrt|G_XBT': ['Taipei Metro Xiaobitan Branch', '台北メトロ 小碧潭支線', '타이베이 메트로 샤오비탄 지선'],
    'mrt|O_XINZHUANG': ['Taipei Metro Zhonghe-Xinlu Line', '台北メトロ 中和新蘆線', '타이베이 메트로 중허신루선'],
    'mrt|R': ['Taipei Metro Tamsui-Xinyi Line', '台北メトロ 淡水信義線', '타이베이 메트로 단수이신이선'],
    'mrt|R_XBT': ['Taipei Metro Xinbeitou Branch', '台北メトロ 新北投支線', '타이베이 메트로 신베이터우 지선'],
    'mrt|Y': ['Taipei Metro Circular Line', '台北メトロ 環状線', '타이베이 메트로 순환선'],
    'krtc|C': ['Kaohsiung Metro Circular Light Rail', '高雄メトロ ライトレール環状線', '가오슝 메트로 순환 경전철'],
    'krtc|KO': ['Kaohsiung Metro Orange Line', '高雄メトロ オレンジ線', '가오슝 메트로 오렌지라인'],
    'krtc|KR': ['Kaohsiung Metro Red Line', '高雄メトロ レッドライン', '가오슝 메트로 레드라인'],
    'ntalrt|K': ['Ankeng Light Rail', '安坑ライトレール', '안컹 경전철'],
    'ntdlrt|V': ['Danhai Light Rail Green Mountain Line', '淡海ライトレール 緑山線', '단하이 경전철 그린마운틴선'],
    'ntdlrt|VB': ['Danhai Light Rail Blue Coast Line', '淡海ライトレール 藍海線', '단하이 경전철 블루코스트선'],
    'sanying|LB': ['Sanying Line', '三鶯線', '싼잉선'],
    'tmrt|TG': ['Taichung Metro Green Line', '台中メトロ 緑線', '타이중 메트로 그린선'],
    'tymc|A': ['Taoyuan Airport MRT', '桃園空港MRT', '타오위안 공항 MRT'],
  };

  /**
   * 故事畫面上的地點與標籤字。中文＝原字（組出來的字跟多語化之前逐字相同）；英日韓：站名問 [names]（主程式的多語站名表），其餘用上面的表。
   * [names]＝(系統, 中文站名, 語言) → 譯名；查不到回空字串＝顯示中文原名。
   */
  function makeLabels(lang, names) {
    const zh = lang === 'zh';
    const pick = t => (lang === 'en' ? t[0] : lang === 'ja' ? t[1] : t[2]);
    const station = (sys, name) => {
      if (zh) return name;
      const fix = STATION_FIX[lang] && STATION_FIX[lang][name];
      if (fix) return fix;
      let v = '';
      try { v = names ? names(sys, name, lang) : ''; } catch (e) {}
      return str(v) || name;
    };
    const span = (sys, a, b) => station(sys, a) + '–' + station(sys, b);
    return {
      lang,
      /** 地點與標籤中間的點（英韓：字中間有空白）。 */
      dot: lang === 'en' || lang === 'ko' ? ' · ' : '・',
      station, span,
      /** 「大溪–外澳之間」／「between Daxi and Wai'ao」／「大渓–外澳間」／「… 사이」。 */
      between: (sys, a, b) => (zh ? a + '–' + b + '之間' : lang === 'en' ? 'between ' + station(sys, a) + ' and ' + station(sys, b)
        : lang === 'ja' ? span(sys, a, b) + '間' : span(sys, a, b) + ' 사이'),
      /** 中文照資料原字；「不確定」單獨出現看不懂在說什麼，寫成跟英日韓同義的一句（同 App StoryLabels.visible）。 */
      visible: (rank, raw) => (zh ? (raw === '不確定' ? '不一定看得到' : raw) : pick(VIS_TEXT[rank])),
      /** 方向版的哪一側：「右側看得到」／「Visible on the right」／「右側に見える」／「오른쪽에서 보여요」。 */
      side: s => (zh ? s + '看得到' : lang === 'en' ? 'Visible ' + (SIDE_EN[s] || 'from the train')
        : lang === 'ja' ? s + 'に見える' : SIDE_KO[s] ? SIDE_KO[s] + '에서 보여요' : pick(VIS_TEXT[0])),
      category: raw => (zh || !CATEGORY[raw] ? raw : pick(CATEGORY[raw])),
      lineName: (sys, lineId, zhName) => (zh || !LINES[sys + '|' + lineId] ? zhName : pick(LINES[sys + '|' + lineId])),
    };
  }
  const ZH_LABELS = makeLabels('zh', null);

  /**
   * 主程式的多語站名表（i18n/stations.json，載入後是 I18N_CATALOG）→ parseBook 要的 [names]。
   * 查法同 index.html 的 i18nCatalogValue：先照原字、再把「台／臺」當成同一個字比；韓文缺稿用英文；底線分支名寫成括號。
   * [catalog] 可以是函式（每次查的時候才取，站名表晚到也查得到）。
   */
  function catalogNames(catalog) {
    const norm = s => String(s || '').trim().replace(/[台臺]/g, '臺');
    const cache = new Map();
    return (sys, name, lang) => {
      const c = typeof catalog === 'function' ? catalog() : catalog;
      const rows = c && c.systems && c.systems[sys];
      if (!rows) return '';
      let row = rows[name];
      if (!row) {
        let idx = cache.get(rows);
        if (!idx) { idx = new Map(Object.keys(rows).map(k => [norm(k), rows[k]])); cache.set(rows, idx); }
        row = idx.get(norm(name));
      }
      const v = row ? (row[lang] != null ? row[lang] : lang === 'ko' ? row.en : null) : null;
      return v ? String(v).replace(/_([^_]+)/g, ' ($1)').replace(/\s{2,}/g, ' ') : '';
    };
  }

  const str = v => (typeof v === 'string' && v.trim() ? v : null);
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const parseMaybe = v => {
    if (typeof v !== 'string') return v;
    try { return JSON.parse(v); } catch (e) { return undefined; }
  };

  /** 延伸收聽只用故事配對；同一集只列一次，集數由新到舊。 */
  function parsePodcasts(raw) {
    const show = str(raw?.show?.name);
    if (!show || !Array.isArray(raw.episodes) || !raw.stories || typeof raw.stories !== 'object' || Array.isArray(raw.stories)) return null;
    const episodes = new Map();
    for (const e of raw.episodes) {
      if (!Number.isInteger(e?.ep) || !str(e.title) || !str(e.note) || !str(e.date) ||
          !Number.isFinite(e.durationSec) || e.durationSec < 0 || !str(e.url)?.startsWith('https://')) continue;
      episodes.set(e.ep, { ep: e.ep, title: e.title, note: e.note, date: e.date, minutes: Math.round(e.durationSec / 60), url: e.url });
    }
    const byStory = new Map();
    for (const [id, numbers] of Object.entries(raw.stories)) {
      if (!Array.isArray(numbers)) continue;
      const linked = [...new Set(numbers)].filter(n => episodes.has(n)).sort((a, b) => b - a);
      if (linked.length) byStory.set(id, linked.map(n => episodes.get(n)));
    }
    return { show, byStory };
  }

  /** [tr]＝翻譯稿的這一則 { title, story }（英日韓；中文＝null）：名稱與故事換成翻譯，介紹沒有翻（空字串）。 */
  function makeStory(o, directions, labels, tr) {
    const L = labels || ZH_LABELS;
    const lineLabel = str(o.lineLabel) || '';
    const owner = lineLabel.split('｜')[0].trim();
    const afterBar = lineLabel.includes('｜') ? lineLabel.slice(lineLabel.indexOf('｜') + 1) : lineLabel;
    const line = afterBar.split('（')[0].trim();
    const stations = o.nearStations.filter(n => str(n));
    const visibleRaw = str(o.visibleFromTrain) || '不確定';
    const rank = visRank(visibleRaw);
    // 「〈線〉・A–B 之間」的線名：台鐵只寫線名，其他系統帶營運者（英日韓照線的對照表）
    const lineName = L.lineName(o.system, o.lineId, (o.system === 'tra_sched' || owner === line || !owner) ? line : owner + ' ' + line);
    // 沒有跟車時（車站卡）的地點字
    const place = stations.length >= 2 ? L.between(o.system, stations[0], stations[1]) : L.station(o.system, stations[0] || '');
    return {
      id: o.id, name: tr ? tr.title : o.name, category: L.category(str(o.category) || ''), storyType: str(o.storyType) || '',
      system: o.system, lineId: o.lineId, lineLabel, stations,
      lat: typeof o.lat === 'number' ? o.lat : NaN, lon: typeof o.lon === 'number' ? o.lon : NaN,
      visibleLabel: L.visible(rank, visibleRaw), rank, notifiable: rank <= 1,
      intro: tr ? '' : str(o.intro) || '', story: tr ? tr.story : o.story,
      sources: (Array.isArray(o.sources) ? o.sources : []).filter(s => s && str(s.title))
        .map(s => ({ title: s.title, url: typeof s.url === 'string' ? s.url : '' })),
      directions: directions || [],
      /** 通用版的音檔名（資料的 voice，沒有＝故事 id）。重錄過的用新檔名：已上架的 App 文字包在 App 裡、照舊檔名念，舊檔不能覆寫。 */
      voice: str(o.voice) || o.id,
      lineName, place,
      /** 車站卡開的故事卡位置行：「宜蘭線・大溪–外澳之間」。 */
      placeLine: lineName + L.dot + place,
      lang: L.lang, labels: L,
    };
  }

  /** 翻譯檔 {lang, stories: {鍵: {title, story}}} → { lang, words: Map }；語言不對或不是物件＝null。欄位不齊的鍵不收（當成缺）。 */
  function parseTranslation(raw) {
    const root = parseMaybe(raw);
    if (!root || typeof root !== 'object' || !['en', 'ja', 'ko'].includes(root.lang) || !root.stories || typeof root.stories !== 'object') return null;
    const words = new Map();
    for (const k of Object.keys(root.stories)) {
      const o = root.stories[k];
      if (o && str(o.title) && str(o.story)) words.set(k, { title: o.title, story: o.story });
    }
    return { lang: root.lang, words };
  }

  /** 故事 id → [系統, 各方向版]。一則裡有哪個方向欄位不齊，整則不收（不混用半套）。 */
  function parseDirections(raw, skipped) {
    const root = parseMaybe(raw);
    const stories = root && typeof root === 'object' && root.stories && typeof root.stories === 'object' ? root.stories : null;
    const out = new Map();
    if (!stories) return out;
    for (const id of Object.keys(stories)) {
      const o = stories[id] || {};
      const line = typeof o.line === 'string' ? o.line : '';
      const by = o.byDirection && typeof o.byDirection === 'object' ? o.byDirection : null;
      const keys = by ? Object.keys(by) : [];
      const list = [];
      for (const label of keys) {
        const d = by[label] || {};
        const toward = str(d.toward), story = str(d.story), audio = str(d.audio);
        if (!toward || !story || !audio) continue;
        list.push({ label, lineId: line.slice(line.indexOf('|') + 1), toward, side: str(d.side),
          from: str(d.from), to: str(d.to), story, audio, voice: str(d.voice) || audio });
      }
      if (!line.includes('|') || !by || list.length < 2 || list.length !== keys.length) { skipped.push(id); continue; }
      out.set(id, [line.slice(0, line.indexOf('|')), list]);
    }
    return out;
  }

  /**
   * 整份故事。[stories]＝rail_stories.json（陣列，或它的字串）；[directions]＝rail_story_directions.json（可缺）。
   * 最外層不是陣列＝null（整個功能不出現）。欄位不齊的條目不收，id 記在 skipped。
   * 英日韓（同 App RailStoryBook.parse）：[translation]＝rail_stories_<en|ja|ko>.json；名稱、故事、方向版的故事換成翻譯，
   * 站名問 [names]。翻譯檔壞掉＝null（介面是外語，混中文不如不出）；缺稿的那一則不收、缺一個方向就整則用通用版（不混語言），
   * 缺的鍵記在 untranslated。
   */
  function parseBook(stories, directions, translation, names) {
    const tr = translation == null ? null : parseTranslation(translation);
    if (translation != null && !tr) return null;
    const labels = tr ? makeLabels(tr.lang, names) : ZH_LABELS;
    const directionSkipped = [], untranslated = [];
    const dirs = directions == null ? new Map() : parseDirections(directions, directionSkipped);
    const arr = parseMaybe(stories);
    if (!Array.isArray(arr)) return null;
    const out = [], skipped = [];
    arr.forEach((o, i) => {
      o = o && typeof o === 'object' ? o : {};
      const st = Array.isArray(o.nearStations) ? o.nearStations.filter(n => str(n)) : null;
      if (!str(o.id) || !str(o.name) || !str(o.system) || !str(o.lineId) || !str(o.story) ||
          !st || !st.length || st.length > 2 || (st.length === 2 && st[0] === st[1])) {
        skipped.push(str(o.id) || '#' + i);
        return;
      }
      const d = dirs.get(o.id);
      let directed = d && d[0] === o.system ? d[1] : null;
      let words = null;
      if (tr) {
        words = tr.words.get(o.id);
        if (!words) { untranslated.push(o.id); return; }
        if (directed) {
          const missing = directed.filter(x => !tr.words.has(x.audio));
          if (missing.length) { missing.forEach(x => untranslated.push(x.audio)); directed = null; }
          else directed = directed.map(x => Object.assign({}, x, { story: tr.words.get(x.audio).story }));
        }
      }
      out.push(makeStory(o, directed, labels, words));
    });
    const known = new Map(out.map(s => [s.id, s]));
    for (const [id, d] of dirs) if ((!known.has(id) || known.get(id).system !== d[0]) && !untranslated.includes(id)) directionSkipped.push(id);
    return {
      lang: labels.lang, untranslated,
      stories: out, skipped, directionSkipped,
      story: id => known.get(id) || null,
      /** 車站卡「這站的故事」：只收綁單一車站的；[systems] 給了就只留這幾個系統。車上看得到的排前面。 */
      atStation(name, systems) {
        return out.filter(s => s.stations.length === 1 && s.stations[0] === name && (!systems || systems.includes(s.system)))
          .map((s, i) => [s, i]).sort((a, b) => a[0].rank - b[0].rank || a[1] - b[1]).map(x => x[0]);
      },
    };
  }

  /** 這班車會經過的一則故事。站序照行車方向；時刻是這班車的班表秒，捷運沒有逐站時刻＝NaN。 */
  function makePass(story, from, to, lo, hi, enterSec, exitSec, fromOrigin, direction) {
    const L = story.labels || ZH_LABELS;
    const place = to == null ? L.station(story.system, from) : L.span(story.system, from, to);
    const side = direction && direction.side && story.notifiable ? L.side(direction.side) : null;
    return {
      story, from, to, lo, hi, enterSec, exitSec, fromOrigin, direction: direction || null, place,
      /** 這班車看到的故事字：有方向版用方向版。 */
      text: direction ? direction.story : story.story,
      /** 字幕上那行小字：「大溪–外澳・車上看得到」；知道在哪一側、車上又看得到的寫「大溪–外澳・右側看得到」（英日韓換成那個語言）。 */
      tag: place + L.dot + (side || story.visibleLabel),
      /** 全文卡標籤那一格：「右側看得到」或「車上看得到」。 */
      seen: side || story.visibleLabel,
      /** 全文卡的位置行：「宜蘭線・大溪–外澳之間」／「宜蘭線・外澳」。 */
      placeLine: story.lineName + L.dot + (to == null ? L.station(story.system, from) : L.between(story.system, from, to)),
    };
  }
  const withTimes = (p, enterSec) => makePass(p.story, p.from, p.to, p.lo, p.hi, enterSec, p.exitSec, false, p.direction);

  /**
   * 這班車對到哪個方向版。[names]＝這班車照行車方向的站序，[lo]、[hi]＝故事在裡面的位置。
   * 先看方向版那條線：這班車在故事附近連續兩站都在線上，就知道往線頭還是線尾開；
   * 再看這班車自己的站：toward 在故事前面＝這一版；兩版裡有一版的 toward 已經過了＝另一版。都判不出來＝null。
   */
  function pickDirection(s, names, index, lo, hi, lineStations) {
    const dirs = s.directions;
    if (!dirs.length) return null;
    const line = lineStations ? lineStations(dirs[0].lineId) : null;
    if (line) {
      const pos = new Map();
      line.forEach((n, i) => pos.set(n, i));
      for (const i of [lo, hi, lo - 1]) {
        const a = pos.get(names[i]); const b = pos.get(names[i + 1]);
        if (a == null || b == null) continue;
        if (a === b) continue;
        const end = b > a ? line[line.length - 1] : line[0];
        const hit = dirs.find(d => d.toward === end);
        if (hit) return hit;
        break;
      }
    }
    const ahead = dirs.find(d => (index.has(d.toward) ? index.get(d.toward) : -1) > hi);
    if (ahead) return ahead;
    if (dirs.length === 2) {
      const behind = dirs.filter(d => index.has(d.toward) && index.get(d.toward) < lo);
      if (behind.length === 1) return dirs.find(d => d !== behind[0]);
    }
    return null;
  }

  /** 班表車的方向版：對到方向就換字；給了開始播的站間，就從離開 from 開始，結束取兩者較晚的。顯示的站不變。 */
  function directed(p, names, index, arrSec, depSec, lineStations) {
    const d = pickDirection(p.story, names, index, p.lo, p.hi, lineStations);
    if (!d) return p;
    const f = d.from != null && index.has(d.from) ? index.get(d.from) : null;
    const t = d.to != null && index.has(d.to) ? index.get(d.to) : null;
    if (f == null || t == null || f > t) return makePass(p.story, p.from, p.to, p.lo, p.hi, p.enterSec, p.exitSec, p.fromOrigin, d);
    const hi = Math.max(t, p.hi);
    const enter = f < t ? depSec[f] : f === 0 ? depSec[0] : depSec[f - 1];
    const exit = Math.max(p.exitSec, f < t ? arrSec[t] : depSec[t]);
    return makePass(p.story, p.from, p.to, Math.min(f, hi), hi, enter, exit, f === 0 && f === t, d);
  }

  const firstIndex = names => {
    const index = new Map();
    names.forEach((n, i) => { if (!index.has(n)) index.set(n, i); });
    return index;
  };

  /**
   * 班表車（台鐵、高鐵、林鐵）沿途的故事：照這班車自己的站序（含通過站）與班表秒，只看同系統的。
   * 綁一站＝經過那站就算，開始是離開前一站（起站＝開車前就算）；綁兩站＝用線上站序取區間，這班車連續經過兩站以上就算。
   * 綁的兩站在線上相鄰：平均分在那段行車時間裡（第 k 則／共 n 則在 k/(n+1) 處），車上看得到的排前面。
   */
  function schedRoute(book, sys, names, arrSec, depSec, lineStations) {
    const index = firstIndex(names);
    const passes = [];
    const whole = new Map();   // 'lo,hi' → 綁線上相鄰兩站的
    for (const s of book.stories) {
      if (s.system !== sys) continue;
      if (s.stations.length === 1) {
        const a = index.get(s.stations[0]);
        if (a == null) continue;
        passes.push(directed(makePass(s, names[a], null, a, a, a === 0 ? depSec[0] : depSec[a - 1], depSec[a], a === 0),
          names, index, arrSec, depSec, lineStations));
        continue;
      }
      const line = lineStations(s.lineId);
      if (!line) continue;
      const a = line.indexOf(s.stations[0]); const b = line.indexOf(s.stations[1]);
      if (a < 0 || b < 0) continue;
      const span = new Set(line.slice(Math.min(a, b), Math.max(a, b) + 1));
      // 這班車在這段裡連續經過的最長一串站
      let lo = -1, hi = -1, start = -1;
      for (let i = 0; i <= names.length; i++) {
        const inside = i < names.length && span.has(names[i]);
        if (inside && start < 0) start = i;
        if (!inside && start >= 0) {
          if (i - 1 - start > hi - lo) { lo = start; hi = i - 1; }
          start = -1;
        }
      }
      if (lo < 0 || hi <= lo) continue;
      const forward = line.indexOf(names[lo]) <= line.indexOf(names[hi]);
      const first = forward === (a <= b) ? s.stations[0] : s.stations[1];
      const second = first === s.stations[0] ? s.stations[1] : s.stations[0];
      const p = makePass(s, first, second, lo, hi, depSec[lo], arrSec[hi], false, null);
      const d = directed(p, names, index, arrSec, depSec, lineStations);
      // 方向版把開始的地方移到別段的照方向版，不算進這一對站的則數
      if (Math.abs(a - b) === 1 && d.enterSec === p.enterSec) {
        const k = lo + ',' + hi;
        if (!whole.has(k)) whole.set(k, { lo, hi, list: [] });
        whole.get(k).list.push(d);
      } else passes.push(d);
    }
    for (const { lo, hi, list: group } of whole.values()) {
      const n = group.length;
      const from = depSec[lo]; const run = arrSec[hi] - from;
      group.map((p, i) => [p, i]).sort((x, y) => x[0].story.rank - y[0].story.rank || x[1] - y[1])
        .forEach(([p], k) => passes.push(withTimes(p, from + run * (k + 1) / (n + 1))));
    }
    passes.sort((x, y) => x.enterSec - y.enterSec || x.lo - y.lo || x.story.rank - y.story.rank ||
      (x.hi - x.lo) - (y.hi - y.lo) || cmp(x.story.id, y.story.id));
    return { passes, timed: true, names, arrSec };
  }

  /**
   * 捷運、輕軌：沒有逐站時刻，照線上的站序與下一站判斷。[stations]＝線檔站序；[step]＝1 照站序、-1 反向。
   * 只收同系統、同一條線、兩站都在這條線上的故事。方向版只換字。
   */
  function metroRoute(book, sys, lineId, stations, step) {
    const names = step < 0 ? stations.slice().reverse() : stations.slice();
    const index = firstIndex(names);
    const passes = [];
    for (const s of book.stories) {
      if (s.system !== sys || s.lineId !== lineId) continue;
      const a = index.get(s.stations[0]);
      if (a == null) continue;
      if (s.stations.length === 1) {
        passes.push(makePass(s, names[a], null, a, a, NaN, NaN, false, pickDirection(s, names, index, a, a, null)));
      } else {
        const b = index.get(s.stations[1]);
        if (b == null) continue;
        const lo = Math.min(a, b), hi = Math.max(a, b);
        passes.push(makePass(s, names[lo], names[hi], lo, hi, NaN, NaN, false, pickDirection(s, names, index, lo, hi, null)));
      }
    }
    passes.sort((x, y) => x.lo - y.lo || x.story.rank - y.story.rank || (x.hi - x.lo) - (y.hi - y.lo) || cmp(x.story.id, y.story.id));
    return { passes, timed: false, names, arrSec: null };
  }

  /**
   * 捷運的行車方向：環線用攤平站序的方向；其他看終點在下一站的哪一邊；下一站就是終點時看終點在線頭或線尾；
   * 再不行用 [forward]（true＝照站序）。都沒有＝0（判不出方向，這班車不出故事）。
   */
  function metroStep(stations, next, dest, routeDirection, forward) {
    if (routeDirection != null && routeDirection !== 0) return routeDirection > 0 ? 1 : -1;
    const n = next != null ? stations.indexOf(next) : -1;
    const d = dest != null ? stations.indexOf(dest) : -1;
    if (n >= 0 && d >= 0 && n !== d) return d > n ? 1 : -1;
    if (d === stations.length - 1 && d > 0) return 1;
    if (d === 0 && stations.length > 1) return -1;
    return forward === true ? 1 : forward === false ? -1 : 0;
  }

  /**
   * 路線加上現在位置。[effectiveSec]＝這班車跑到班表哪一秒；[atEpochSec]＝同一刻的 epoch 秒；
   * [nextNode]＝捷運下一站在行車方向站序裡的位置（班表車不用）。沿途沒有故事＝null。
   */
  function follow(route, effectiveSec, atEpochSec, nextNode) {
    if (!route.passes.length) return null;
    const n = nextNode == null ? -1 : nextNode;
    const state = p => {
      if (!route.timed) {
        if (p.lo === p.hi) return p.lo < n ? 'past' : p.lo === n ? 'now' : 'ahead';
        return n <= p.lo ? 'ahead' : n <= p.hi ? 'now' : 'past';
      }
      if (effectiveSec >= p.exitSec) return 'past';
      if (p.fromOrigin || effectiveSec >= p.enterSec) return 'now';
      return 'ahead';
    };
    return {
      passes: route.passes,
      count: route.passes.length,
      stations: route.names,
      seenCount: route.passes.filter(p => p.story.notifiable).length,
      timed: route.timed,
      state,
      /** 開進這一段的時刻（epoch 秒）；捷運＝null。 */
      epochSec: p => (route.timed ? atEpochSec + (p.enterSec - effectiveSec) : null),
      /** 再過幾個班表秒開出這一段；捷運沒有逐站時刻＝Infinity（不判斷）。 */
      leftSec: p => (route.timed ? p.exitSec - effectiveSec : Infinity),
      /**
       * 現在所在路段、還沒讀過的那一則。同一段好幾則：車上看得到的優先，再來範圍小的，再來剛開進去的。
       * [read]＝Set 或陣列。[fits]＝這一則來不來得及念完（見 fitsLeft）；沒給＝不判斷。
       */
      current(read, fits) {
        const has = read ? (read.has ? id => read.has(id) : id => read.includes(id)) : () => false;
        let best = null;
        for (const p of route.passes) {
          if (has(p.story.id) || state(p) !== 'now' || (fits && !fits(p))) continue;
          if (!best) { best = p; continue; }
          const c = p.story.rank - best.story.rank || (p.hi - p.lo) - (best.hi - best.lo) ||
            (route.timed ? best.enterSec - p.enterSec : best.lo - p.lo) || cmp(p.story.id, best.story.id);
          if (c < 0) best = p;
        }
        return best;
      },
      /** 第一則還沒到的。 */
      next: () => route.passes.find(p => state(p) === 'ahead') || null,
    };
  }

  /**
   * 班表只有停靠站的車（網站的高鐵班表）補上通過站：線上兩個停靠站之間的站照里程 d 內插時刻（到＝開）。
   * [line]＝線檔站序 [{name, d}]。兩站不在同一條線上、或線上相鄰，就照原本。
   */
  function withPassStations(names, arrSec, depSec, line) {
    if (!line || !line.length) return { names, arrSec, depSec };
    const pos = new Map(line.map((s, i) => [s.name, i]));
    const N = [], A = [], D = [];
    for (let i = 0; i < names.length; i++) {
      if (i > 0) {
        const a = pos.get(names[i - 1]), b = pos.get(names[i]);
        if (a != null && b != null && Math.abs(b - a) > 1) {
          const da = line[a].d, db = line[b].d, t0 = depSec[i - 1], t1 = arrSec[i];
          const stepI = b > a ? 1 : -1;
          for (let k = a + stepI; k !== b; k += stepI) {
            const f = Number.isFinite(da) && Number.isFinite(db) && db !== da ? (line[k].d - da) / (db - da) : (k - a) / (b - a);
            const t = t0 + (t1 - t0) * f;
            N.push(line[k].name); A.push(t); D.push(t);
          }
        }
      }
      N.push(names[i]); A.push(arrSec[i]); D.push(depSec[i]);
    }
    return { names: N, arrSec: A, depSec: D };
  }

  // ── 字幕頁與配音 ──

  function playSentences(text) {
    const out = [];
    let sb = '';
    for (let i = 0; i < text.length; i++) {
      sb += text[i];
      if ('。！？'.includes(text[i])) {
        while (i + 1 < text.length && '」』）'.includes(text[i + 1])) sb += text[++i];
        out.push(sb); sb = '';
      }
    }
    if (sb.trim()) out.push(sb);
    return out;
  }

  function playSplit(sentence, marks) {
    if (sentence.length <= PLAY_PAGE_MAX) return [sentence];
    const clauses = [];
    let start = 0;
    for (let i = 0; i < sentence.length; i++) if ((marks || '，；：').includes(sentence[i])) { clauses.push(sentence.slice(start, i + 1)); start = i + 1; }
    if (start < sentence.length) clauses.push(sentence.slice(start));
    return groupPages(clauses, sentence.length);
  }
  /** 分成差不多長的幾頁：到了平均長度、或再加一段就超過上限，就換頁。 */
  function groupPages(clauses, total) {
    const target = total / Math.ceil(total / PLAY_PAGE_MAX);
    const out = [];
    let sb = '';
    for (const c of clauses) {
      if (sb && (sb.length + c.length > PLAY_PAGE_MAX || sb.length >= target)) { out.push(sb); sb = ''; }
      sb += c;
    }
    if (sb) out.push(sb);
    return out;
  }
  /** 日文長句：在「（」前、「）」後切開再湊頁。只切不改。 */
  function jaParenSplit(text) {
    const clauses = [];
    let start = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '（' && i > start) { clauses.push(text.slice(start, i)); start = i; }
      else if (text[i] === '）') { clauses.push(text.slice(start, i + 1)); start = i + 1; }
    }
    if (start < text.length) clauses.push(text.slice(start));
    return groupPages(clauses, text.length);
  }
  /** 英文（與韓文）的句子：句點、驚嘆號、問號（後面接的引號、括號跟著這一句）之後有空白才斷，所以 3.3、U.S. 不會被切開。 */
  function enSentences(text) {
    const out = [];
    let start = 0, i = 0;
    while (i < text.length) {
      if ('.!?'.includes(text[i])) {
        let j = i + 1;
        while (j < text.length && '"\'”’)'.includes(text[j])) j++;
        if (j >= text.length || /\s/.test(text[j])) {
          const s = text.slice(start, j).trim();
          if (s) out.push(s);
          start = j; i = j; continue;
        }
      }
      i++;
    }
    const rest = text.slice(start).trim();
    if (rest) out.push(rest);
    return out;
  }
  /** 一句超過 [max] 個字母：在逗號、分號、冒號、破折號後面分段，一段還是太長就在空白處切；再湊成差不多長的幾頁。各頁用一個空白接回去就是原句。 */
  function enSplit(sentence, max) {
    if (sentence.length <= max) return [sentence];
    const clauses = [];
    let start = 0;
    for (let i = 0; i < sentence.length; i++) {
      if (',;:—'.includes(sentence[i]) && i + 1 < sentence.length && sentence[i + 1] === ' ') { clauses.push(sentence.slice(start, i + 1).trim()); start = i + 1; }
    }
    if (start < sentence.length) clauses.push(sentence.slice(start).trim());
    const join = (parts, total) => {
      const target = total / Math.ceil(total / max);
      const out = [];
      let sb = '';
      for (const w of parts) {
        if (sb && (sb.length + 1 + w.length > max || sb.length >= target)) { out.push(sb); sb = ''; }
        sb = sb ? sb + ' ' + w : w;
      }
      if (sb) out.push(sb);
      return out;
    };
    const pieces = clauses.filter(c => c).flatMap(c => (c.length <= max ? [c] : join(c.split(' ').filter(w => w), c.length)));
    return join(pieces, sentence.length);
  }
  const sentencesOf = (text, lang) => (lang === 'en' || lang === 'ko' ? enSentences(text) : playSentences(text));
  function pageSplit(sentence, lang) {
    if (lang === 'en') return enSplit(sentence, PLAY_PAGE_MAX_EN);
    if (lang === 'ko') return enSplit(sentence, PLAY_PAGE_MAX_KO);
    // 日文的逗號是「、」；整句沒有「、」又特別長的，再在括號前後切
    if (lang === 'ja') return playSplit(sentence, '，；：、').flatMap(s => (s.length <= PLAY_PAGE_MAX + 10 ? [s] : jaParenSplit(s)));
    return playSplit(sentence);
  }

  // ── 中文字幕只在詞語之間換行 ──
  // 瀏覽器內建斷詞（Intl.Segmenter）會把「月台」「內灣」這類詞拆成單字，所以再加兩層：單字照它的用法黏前面或後面，仍會拆錯的補在 CAP_WORDS。
  const CAP_WORDS = ('一圈圈 一帶 一波波 一百年 上坪溪 上書 上車 下埤頭 下淡水溪 下車 不用 中央山脈 中線 中軸線 二十四孝山 二宮英雄 二萬平 來吉 來襲 內灣 八卦山 八點半 ' +
    '其中之一 冬瓜山 分駐所 列為 前站 劉明燈 南迴線 台灣人 地標 外澳 外牆 外移 多林站 大地震 大坡池 大安溪 大武山 大王椰子 太魯閣族 宇敷赳夫 宜蘭線 ' +
    '客委會 就此 川端滿二 平溪線 底下 彰化站 後人 後壠驛 後站 得名 手扶梯 拍瀑拉族 捷運站 松崎萬長 桃園站 水內貴英 浮出來 滿山遍野 當地人 發電所 看不到 ' +
    '看得到 立有 紀念館 縣政府 自行車道 臺東站 臺灣史 花蓮站 苗栗站 草花紋 草間彌生 西班牙人 觀景台 設為 讓位給 賀田金三郎 起於 起站 起霧 進藤熊之助 ' +
    '過不了 過生日 選為 部將 釋迦牟尼 頭前溪 飯田豐二 鹿場大山 鹿野忠雄 ' +
    '取水口 姚仁喜 新左營站 獨立山 綠山線 花樑鋼橋 蘇格蘭人 新北市 玄天上帝').split(' ');
  const CAP_WORD_RE = new RegExp([...CAP_WORDS].sort((a, b) => b.length - a.length).join('|'), 'g');
  const CAP_SUFFIX = '的了著嗎呢吧啊們';                       // 一定黏前面
  const CAP_PLACE = '裡上下中內外後前時起間來去到得過';         // 前面有名詞、動詞時黏前面
  const CAP_PREFIX = '在從把被就才也都和與及跟是有向往由為以而但或還又再更最很不沒這那每各讓給叫用將並且因所於比只另已曾正剛卻則若如即該其此某約近逾共僅像靠當隨經自能會可要想第';
  const CAP_CLOSE = /^[\s，。、；：！？）」』》〉】〕…％%,.;:!?)\]”’・·—–～-]/, CAP_STOP = /[\s，。、；：！？）」』》〉】〕…]$/, CAP_OPEN = /[（「『《〈【〔(\[“‘]$/;
  // \u25cb＝「一九三〇」寫成圓圈的零
  const CAP_NUM = '一二三四五六七八九十百千萬億兩零〇\u25cb幾多點', CAP_UNIT = /^(公尺|公里|公頃|公噸|公分|分鐘|小時|個月|年|人)/;
  let capSegmenter;
  /** 一頁中文字幕 → 可以換行的片段（接回去就是原字）。沒有 Intl.Segmenter 的瀏覽器回整頁一段。 */
  function phrases(text) {
    if (capSegmenter === undefined) capSegmenter = typeof Intl === 'object' && Intl.Segmenter ? new Intl.Segmenter('zh-Hant', { granularity: 'word' }) : null;
    if (!capSegmenter || !text) return [text];
    const cuts = new Set([text.length]);
    for (const s of capSegmenter.segment(text)) if (s.index) cuts.add(s.index);
    for (const m of text.matchAll(CAP_WORD_RE)) {
      const end = m.index + m[0].length;
      for (let i = m.index + 1; i < end; i++) cuts.delete(i);
      if (m.index) cuts.add(m.index);
      cuts.add(end);
    }
    const words = [];
    let from = 0;
    for (const at of [...cuts].sort((a, b) => a - b)) { words.push(text.slice(from, at)); from = at; }
    const single = (w, set) => !!w && w.length === 1 && (set ? set.includes(w) : /[\u3400-\u9fff]/.test(w));
    const canBreak = (a, b, before) => {
      if (CAP_CLOSE.test(b) || CAP_OPEN.test(a)) return false;
      if (CAP_STOP.test(a) || CAP_OPEN.test(b[0])) return true;
      if (/\d$/.test(before || '') && single(a, '年月日號')) return !single(b, CAP_SUFFIX + CAP_PLACE + '底初夏冬春秋代') && !(a === '月' && /^\d/.test(b));
      if (/[\dA-Za-z]$/.test(a)) return false;
      if (CAP_NUM.includes(a.at(-1)) && (CAP_NUM.includes(b[0]) || CAP_UNIT.test(b))) return false;
      if (single(b, CAP_SUFFIX + CAP_PLACE) || single(a, CAP_PREFIX)) return false;
      if (single(a, CAP_SUFFIX)) return true;
      if (single(a, CAP_PLACE) && before && !single(before, CAP_PREFIX) && !CAP_STOP.test(before) && !CAP_OPEN.test(before)) return true;
      return single(b, CAP_PREFIX) || (!single(a) && !single(b));
    };
    const groups = [];
    words.forEach((w, i) => { if (i && !canBreak(words[i - 1], w, words[i - 2])) groups.at(-1).push(w); else groups.push([w]); });
    // 太長的片段從最靠近中間的詞語之間再切開
    const halve = group => {
      const whole = group.join('');
      if (whole.length <= 8) return [whole];
      let best = 0, bestOff = whole.length, n = 0;
      for (let i = 1; i < group.length; i++) {
        const a = group[i - 1], b = group[i];
        n += a.length;
        if (CAP_CLOSE.test(b) || CAP_OPEN.test(a) || single(a, CAP_PREFIX) || /[\dA-Za-z]$/.test(a) ||
            (CAP_NUM.includes(a.at(-1)) && (CAP_NUM.includes(b[0]) || CAP_UNIT.test(b))) || single(b)) continue;
        const off = Math.abs(n * 2 - whole.length);
        if (off < bestOff && n > 1 && whole.length - n > 1) { best = i; bestOff = off; }
      }
      return best ? [...halve(group.slice(0, best)), ...halve(group.slice(best))] : [whole];
    };
    return groups.flatMap(halve);
  }

  /** 只有字時的字幕頁：名稱、介紹，接著故事一句一頁；太長的句子在「，；：」分開（英日韓照那個語言的切法；沒有介紹）。只切不改。 */
  function playPages(pass) {
    const lang = pass.story.lang || 'zh';
    return [pass.story.name].concat([pass.story.intro].concat(sentencesOf(pass.text, lang)).filter(s => s.trim()).flatMap(s => pageSplit(s, lang)));
  }
  /** 有聲音時的字幕頁：音檔念「名稱。故事」、不念介紹。 */
  function voicePages(pass) {
    const lang = pass.story.lang || 'zh';
    return [pass.story.name].concat(sentencesOf(pass.text, lang).flatMap(s => pageSplit(s, lang)));
  }
  /**
   * 這一則的音檔：`<根>/<語言>_<聲音>/<檔名>.m4a`；檔名是方向版的 voice，沒有方向版＝故事的 voice（各語言資料夾的檔名相同；方向版的 audio 是對翻譯稿用的鍵）。
   * [base]＝換掉根網址（除錯用，要以 / 結尾）；[lang]＝念哪一種語言，沒給＝故事本身的語言；[speaker]＝聲音，沒給＝那個語言的預設。
   */
  function voiceUrl(pass, base, lang, speaker) {
    const l = lang || pass.story.lang || 'zh';
    return (base && String(base).trim() ? base : VOICE_BASE) + l + '_' + (speaker || defaultVoice(l)) + '/' +
      (pass.direction || pass.story).voice + '.m4a';
  }
  /**
   * 試聽（12-01，同 App railcore `FollowVoice.previewFile`）：沒在念故事時換朗讀的語言或聲音，用那種語言、那個聲音念一句——
   * 故事 n-001「菁桐車站」的標題＋第一句，跟 App 內建的同一批檔（native shared/voice-preview 的 16 檔，在 assets/voice-preview/）。
   * [speaker] 沒給＝那個語言的預設聲音。
   */
  function previewUrl(lang, speaker) {
    const l = lang || 'zh';
    return 'assets/voice-preview/voice-preview-' + l + '_' + (speaker || defaultVoice(l)) + '.m4a';
  }
  /** 換語言或聲音時，同一則從第 [index] 頁接著念：那一頁在新音檔裡開始的秒數（[cuts]＝新音檔的 voiceCuts）。 */
  function voicePageStart(cuts, index) {
    return index > 0 && cuts.length ? cuts[Math.min(index, cuts.length) - 1] / 1000 : 0;
  }
  /**
   * 字幕用的那一則：[book]（字幕語言的那份故事）裡同一則，方向版照方向標籤對（只標左右的兩個方向共用一個音檔名）；那份沒有這個方向版＝用它的通用版。
   * 沒有那份、或那份缺這一則＝原本那一則。站序、時刻照原本那一則。
   */
  function captionPass(pass, book) {
    if (!book || book.lang === pass.story.lang) return pass;
    const s = book.story(pass.story.id);
    if (!s) return pass;
    const d = pass.direction ? s.directions.find(x => x.label === pass.direction.label) || null : null;
    return makePass(s, pass.from, pass.to, pass.lo, pass.hi, pass.enterSec, pass.exitSec, pass.fromOrigin, d);
  }
  /** 各頁在音檔裡結束的毫秒：總長照各頁念得出來的字數（每頁加兩個字的停頓）分，最後一頁到結尾。 */
  function voiceCuts(pages, totalMs) {
    const weight = pages.map(p => (p.match(/[\p{L}\p{Nd}]/gu) || []).length + 2);
    const sum = Math.max(1, weight.reduce((a, b) => a + b, 0));
    let acc = 0;
    return weight.map((w, i) => { acc += w; return i === pages.length - 1 ? totalMs : Math.floor(totalMs * acc / sum); });
  }
  /** 音檔播到 [ms] 時顯示哪一頁。 */
  function voicePage(cuts, ms) {
    const i = cuts.findIndex(c => ms < c);
    return i < 0 ? cuts.length - 1 : i;
  }
  /** 一頁停多久（毫秒）：照字數，最短 3.5 秒、最長 9 秒。英文一個字母 75 毫秒、日文一個字 140 毫秒、韓文 130 毫秒，中文 180 毫秒。 */
  function playPageMs(page, lang) {
    const per = lang === 'en' ? 75 : lang === 'ja' ? 140 : lang === 'ko' ? 130 : 180;
    return Math.min(9000, Math.max(3500, 1500 + per * page.length));
  }
  /** 念完這一則大約幾秒：只出字時各頁停留時間的加總。有聲音時音檔通常再短 10～20%（12-10 量 c-014、c-019、w-017），所以偏保守。 */
  function readSec(pass) {
    return playPages(pass).reduce((a, p) => a + playPageMs(p, pass.story.lang), 0) / 1000;
  }
  /**
   * 來不來得及念完（12-10 使用者：「跳過去的時候就判斷時間來不來得及唸現在的故事」）：
   * 車還要 [leftSec] 個班表秒開出這一段、時鐘 [speed] 倍速（0＝停住，怎樣都來得及），念完要 [needSec] 秒。
   */
  function fitsLeft(leftSec, speed, needSec) {
    return !(speed > 0) || leftSec / speed >= needSec;
  }
  /**
   * 朗讀音量（12-01，同 App railcore RailStoryRules.volume／volumeStored）：存 0～100 的整數字串，
   * 沒存過或認不得＝100（原本就是這麼大聲）。只管念故事的聲音，跟背景音樂的音量分開。
   */
  function volume(raw) {
    const m = /^\s*([+-]?\d{1,9})\s*$/.exec(raw == null ? '' : String(raw));
    return m ? Math.min(100, Math.max(0, +m[1])) / 100 : 1;
  }
  /** 0～1 → 要存的字串（四捨五入到整數百分比）。 */
  function volumeStored(v) {
    const n = +v;
    return Number.isNaN(n) ? '100' : String(Math.round(Math.min(1, Math.max(0, n)) * 100));
  }

  const api = { PLAY_PAGE_MAX, VOICE_BASE, VOICE_DEFAULT, LANGS, parseBook, parsePodcasts, schedRoute, metroRoute, metroStep, follow,
    withPassStations, playPages, phrases, voicePages, voiceUrl, previewUrl, voiceCuts, voicePage, voicePageStart, playPageMs, readSec, fitsLeft,
    storyLang, defaultVoice, VOICES, speakerKey, speaker, voiceLabel, catalogNames, voiceLang: pickLang, captionLang: pickLang, voiceLangStored: storedLang, captionLangStored: storedLang, captionPass,
    volume, volumeStored };
  root.RailStories = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis === 'object' ? globalThis : this);
