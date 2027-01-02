// 月台視角的地圖端：從車站看板走上月台，把班次、時刻、天氣送進車窗頁，介面與環境聲也在這裡。
// 場景、鏡頭與走路見 ride/runtime/modules/seat/。
(() => {
  'use strict';
  if (window.RidePlatform || typeof state === 'undefined') return;
  // 一站一筆：用哪一條線的第幾段站間（stop）的終點站，台鐵另外寫順著這個方向的下一站
  // sound 是背景聲：sea 海邊、city 市區、under 地下，不寫就是安靜的小站
  const tra = (name, line, stop, after, more) => ({ name, sys: 'tra_sched', url: `./ride/tra/view/?line=tra-${line}-a&stop=${stop}`, after: [after], ...more });
  const mrt = (name, line, stop, sound) => ({ name, sys: 'mrt', line, url: `./ride/view/?line=mrt-${line}-a&stop=${stop}`, sound });
  const PLACES = {
    dali: tra('大里', 'yilan', 14, '石城', { sound: 'sea', side: 180 }),
    fulong: tra('福隆', 'yilan', 16, '貢寮'),
    sandiaoling: tra('三貂嶺', 'yilan', 20, '猴硐'),
    shifen: tra('十分', 'pingxi', 1, '望古'),
    pingtung: tra('屏東', 'pingtung', 7, '歸來', { sound: 'city' }),
    yuanshan: mrt('圓山', 'R', 12, 'city'),
    hongshulin: mrt('紅樹林', 'R', 25),
    daanpark: mrt('大安森林公園', 'R', 4, 'under'),
    dahu: mrt('大湖公園', 'BR', 18, 'city')
  };
  // 其餘車站照場景目錄的站序自動產生：坐在每一段站間的終點站，每條線的第一站改用反方向
  const LINES = {
    'tra-yilan': '蘇澳 蘇澳新 新馬 冬山 羅東 中里 二結 宜蘭 四城 礁溪 頂埔 頭城 外澳 龜山 大溪 大里 石城 福隆 貢寮 雙溪 牡丹 三貂嶺 猴硐 瑞芳 四腳亭 暖暖 八堵',
    'tra-west-north': '基隆 三坑 八堵 七堵 百福 五堵 汐止 汐科 南港 松山 台北 萬華 板橋 浮洲 樹林 南樹林 山佳 鶯歌 鳳鳴 桃園 內壢 中壢 平鎮 埔心 楊梅 富岡 新富 北湖 湖口 新豐 竹北 北新竹 新竹 三姓橋 香山 崎頂 竹南',
    'tra-mountain': '竹南 造橋 豐富 苗栗 南勢 銅鑼 三義 泰安 后里 豐原 栗林 潭子 頭家厝 松竹 太原 精武 台中 五權 大慶 烏日 新烏日 成功 彰化',
    'tra-coast': '竹南 談文 大山 後龍 龍港 白沙屯 新埔 通霄 苑裡 日南 大甲 台中港 清水 沙鹿 龍井 大肚 追分 彰化',
    'tra-west-south': '彰化 花壇 大村 員林 永靖 社頭 田中 二水 林內 石榴 斗六 斗南 石龜 大林 民雄 嘉北 嘉義 水上 南靖 後壁 新營 柳營 林鳳營 隆田 拔林 善化 南科 新市 永康 大橋 台南 保安 仁德 中洲 大湖 路竹 岡山 橋頭 楠梓 新左營 左營 內惟 美術館 鼓山 三塊厝 高雄',
    'tra-pingtung': '高雄 民族 科工館 正義 鳳山 後庄 九曲堂 六塊厝 屏東 歸來 麟洛 西勢 竹田 潮州 崁頂 南州 鎮安 林邊 佳冬 東海 枋寮',
    'tra-south-link': '枋寮 加祿 內獅 枋山 枋野 大武 瀧溪 金崙 太麻里 知本 康樂 台東',
    'tra-taitung': '台東 山里 鹿野 瑞源 瑞和 關山 海端 池上 富里 東竹 東里 玉里 三民 瑞穗 富源 大富 光復 萬榮 鳳林 南平 林榮新光 豐田 壽豐 平和 志學 吉安 花蓮',
    'tra-north-link': '花蓮 北埔 景美 新城 崇德 和仁 和平 漢本 武塔 南澳 東澳 永樂 蘇澳新',
    'tra-pingxi': '三貂嶺 大華 十分 望古 嶺腳 平溪 菁桐',
    'tra-shenao': '瑞芳 海科館 八斗子',
    'tra-neiwan': '北新竹 千甲 新莊 竹中 上員 榮華 竹東 橫山 九讚頭 合興 富貴 內灣',
    'tra-liujia': '竹中 六家',
    'tra-jiji': '二水 源泉 濁水 龍泉 集集 水里 車埕',
    'tra-shalun': '中洲 長榮大學 沙崙',
    'tra-chengzhui': '追分 成功',
    'mrt-R': '廣慈/奉天宮 象山 台北101/世貿 信義安和 大安 大安森林公園 東門 中正紀念堂 台大醫院 台北車站 中山 雙連 民權西路 圓山 劍潭 士林 芝山 明德 石牌 唭哩岸 奇岩 北投 復興崗 忠義 關渡 竹圍 紅樹林 淡水',
    'mrt-BL': '頂埔 永寧 土城 海山 亞東醫院 府中 板橋 新埔 江子翠 龍山寺 西門 台北車站 善導寺 忠孝新生 忠孝復興 忠孝敦化 國父紀念館 市政府 永春 後山埤 昆陽 南港 南港展覽館',
    'mrt-G': '新店 新店區公所 七張 大坪林 景美 萬隆 公館 台電大樓 古亭 中正紀念堂 小南門 西門 北門 中山 松江南京 南京復興 台北小巨蛋 南京三民 松山',
    'mrt-O_XINZHUANG': '南勢角 景安 永安市場 頂溪 古亭 東門 忠孝新生 松江南京 行天宮 中山國小 民權西路 大橋頭 台北橋 菜寮 三重 先嗇宮 頭前庄 新莊 輔大 丹鳳 迴龍',
    'mrt-O_LUZHOU': '南勢角 景安 永安市場 頂溪 古亭 東門 忠孝新生 松江南京 行天宮 中山國小 民權西路 大橋頭 三重國小 三和國中 徐匯中學 三民高中 蘆洲',
    'mrt-BR': '動物園 木柵 萬芳社區 萬芳醫院 辛亥 麟光 六張犁 科技大樓 大安 忠孝復興 南京復興 中山國中 松山機場 大直 劍南路 西湖 港墘 文德 內湖 大湖公園 葫洲 東湖 南港軟體園區 南港展覽館',
    'mrt-Y': '大坪林 十四張 秀朗橋 景平 景安 中和 橋和 中原 板新 板橋 新埔民生 頭前庄 幸福 新北產業園區',
    'mrt-R_XBT': '北投 新北投',
    'mrt-G_XBT': '七張 小碧潭',
    'krtc-KR': '小港 高雄國際機場 草衙 前鎮高中 凱旋 獅甲 三多商圈 中央公園 美麗島 高雄車站 後驛 凹子底 巨蛋 生態園區 左營 世運 油廠國小 楠梓科技園區 後勁 都會公園 青埔 橋頭糖廠 橋頭火車站 岡山高醫 岡山車站',
    'krtc-KO': '哈瑪星 鹽埕埔 前金 美麗島 信義國小 文化中心 五塊厝 苓雅運動園區 衛武營 鳳山西站 鳳山 大東 鳳山國中 大寮',
    'krtc-C': '籬仔內 凱旋瑞田 前鎮之星 凱旋中華 夢時代 經貿園區 軟體園區 高雄展覽館 旅運中心 光榮碼頭 真愛碼頭 駁二大義 駁二蓬萊 哈瑪星 壽山公園站 文武聖殿站 鼓山區公所站 鼓山 馬卡道 臺鐵美術館 內惟藝術中心 美術館 聯合醫院 龍華國小 愛河之心 新上國小 大順民族 灣仔內(大順鼎山) 高雄高工 樹德家商 科工館 聖功醫院 凱旋公園站 衛生局站 五權國小站 凱旋武昌站 凱旋二聖站 輕軌機廠站 籬仔內',
    'tymc-A': '台北車站 三重站 新北產業園區站 新莊副都心站 泰山站 泰山貴和站 體育大學站 長庚醫院站 林口站 山鼻站 坑口站 機場第一航廈站 機場第二航廈站 機場旅館站 大園站 橫山站 領航站 高鐵桃園站 桃園體育園區站 興南站 環北站 老街溪站',
    'tmrt-TG': '北屯總站 舊社 松竹 四維國小 文心崇德 文心中清 文華高中 文心櫻花 市政府 水安宮 文心森林公園 南屯 豐樂公園 大慶 九張犁 九德 烏日 高鐵臺中站',
    'ntdlrt-V': '紅樹林 竿蓁林 淡金鄧公 淡江大學 淡金北新 新市一路 淡水行政中心 濱海義山 濱海沙崙 淡海新市鎮 崁頂',
    'ntdlrt-VB': '紅樹林 竿蓁林 淡金鄧公 淡江大學 淡金北新 新市一路 淡水行政中心 濱海義山 濱海沙崙 台北海洋大學 沙崙 淡水漁人碼頭',
    'ntalrt-K': '雙城 玫瑰中國城 台北小城 耕莘安康院區 景文科大 安康 陽光運動公園 新和國小 十四張',
    'sanying-LB': '頂埔 媽祖田 長壽山 橫溪 龍埔 三峽 臺北大學 鶯歌車站 陶瓷老街 國華 永吉公園 鶯桃福德',
    'thsr-main': '南港 台北 板橋 桃園 新竹 苗栗 台中 彰化 雲林 嘉義 台南 左營',
    'afr-main-1': '嘉義 北門 鹿麻產 竹崎 樟腦寮 獨立山 梨園寮 交力坪 水社寮 奮起湖 多林 十字路 屏遮那 第一分道',
    'afr-main-3': '第二分道 二萬平 神木',
    'afr-shenmu': '神木 阿里山',
    'afr-zhushan': '阿里山 對高岳 祝山',
    'afr-zhaoping': '阿里山 沼平'
  };
  // 兩條支線共用月台的那一段，只收在主線下面，班次兩條一起放
  const SHARE = { O_LUZHOU: 'O_XINZHUANG', VB: 'V' };
  // 這幾站往前這個方向的月台被兩股軌道夾得很窄（或根本不在這一側），改坐同站另一個方向的月台
  const TURN = 'yilan-1 yilan-21 west-north-2 west-north-25 mountain-2 mountain-4 west-south-6 west-south-30 west-south-34 taitung-6 taitung-15'.split(' ');
  {
    const SYS = { tra: 'tra_sched', thsr: 'thsr_sched', afr: 'afr_sched' };
    const rows = Object.entries(LINES).map(([key, names]) => { const [, head, line] = key.match(/^([a-z]+)-(.+)$/); return { key, head, line: head === 'thsr' ? 'thsr' : line, sys: SYS[head] || head, names: names.split(' ') }; });
    const has = (sys, line, name) => Object.values(PLACES).some(p => p.sys === sys && p.name === name && (/_sched$/.test(sys) || p.line === line));
    const add = (r, i) => {
      const n = r.names, id = r.line + '-' + (i ? i - 1 : 'b'), turn = TURN.includes(id), back = !i || turn, stop = back ? n.length - 2 - i : i - 1;
      const p = PLACES[id] = { name: n[i], sys: r.sys, url: `./ride/${{ tra: 'tra/', mrt: '' }[r.head] ?? 'all/'}view/?line=${r.key}-${back ? 'b' : 'a'}&stop=${stop}`, auto: true };
      if (r.sys !== 'tra_sched') { p.back = back; if (/_sched$/.test(r.sys)) Object.assign(p, { row: r.names, i, key: r.key }); else p.line = r.line; }
      // 台鐵：順著這個方向的下一站。線的盡頭接著別條線時，那幾條線的第一站都算
      else p.after = turn ? [n[i - 1]] : back ? [] : n[i + 1] ? [n[i + 1]] : rows.filter(x => x !== r && x.sys === r.sys && (x.names[0] === n[i] || x.names.at(-1) === n[i])).map(x => x.names[0] === n[i] ? x.names[1] : x.names.at(-2)).filter(x => x !== n[i - 1]);
    };
    add(rows.find(r => r.key === 'afr-shenmu'), 0); // 神木站：會停的是神木線，幹線的車只是經過
    // 台鐵、高鐵、林鐵一站一座：先用車站在中間的那條線，再用終點，最後才是起點。折返用的分道、枋野號誌站沒有月台
    for (const sys of Object.values(SYS)) for (const name of new Set(rows.filter(r => r.sys === sys).flatMap(r => r.names))) {
      if (has(sys, null, name) || /分道$|^枋野$/.test(name)) continue;
      const at = rows.filter(r => r.sys === sys && r.names.includes(name)).map(r => [r, r.names.indexOf(name)]);
      add(...(at.find(([r, i]) => i && i < r.names.length - 1) || at.find(([, i]) => i) || at[0]));
    }
    // 捷運與輕軌一線一座。環狀線頭尾是同一站，只收一次；支線自己的短線不重複收起點站
    for (const r of rows) if (!/_sched$/.test(r.sys)) {
      const trunk = rows.find(x => x.line === SHARE[r.line])?.names, loop = r.names[0] === r.names.at(-1);
      r.names.forEach((name, i) => { if (has(r.sys, r.line, name) || (/_XBT$/.test(r.line) || loop) && !i || trunk?.[i] === name) return; add(r, i); });
    }
    for (const [twig, trunk] of Object.entries(SHARE)) for (const p of Object.values(PLACES)) if (p.line === trunk && rows.find(r => r.line === twig).names.includes(p.name)) p.also = [twig];
  }
  // 同一站的另一個方向。下車要到坐的那個方向那一座月台。via：台鐵一站有好幾條線、好幾座月台，直接用坐的那一段（line=…&stop=…）
  const PACK = /line=([a-z]+-.+)-([ab])&stop=(\d+)/;
  // 台鐵：從隔壁的 from 開進 name 的是哪一段，坐在那一段就是坐在那個方向的月台
  const nextTo = {}, legOf = (name, from) => nextTo[name + '<' + from] ??= (() => { if (from) for (const [key, names] of Object.entries(LINES)) { if (!key.startsWith('tra-')) continue; const l = names.replace(/臺/g, '台').split(' '), i = l.indexOf(name); if (i < 0) continue; if (l[i - 1] === from) return `line=${key}-a&stop=${i - 1}`; if (l[i + 1] === from) return `line=${key}-b&stop=${l.length - 2 - i}`; } return ''; })();
  const turned = (p, via) => {
    const plain = n => n?.replace(/臺/g, '台'), v = typeof via === 'string' && via.match(PACK), l = v && LINES[v[1]]?.split(' '), i = l ? v[2] === 'a' ? +v[3] + 1 : l.length - 2 - v[3] : -1;
    if (l) return plain(l[i]) !== plain(p.name) ? p : !p.after ? { ...p, back: v[2] === 'b', auto: true, url: p.url.replace(PACK, via) } : { ...p, auto: true, after: [l[i + (v[2] === 'a' ? 1 : -1)]].filter(Boolean), side: p.side == null || v[2] === p.url.match(PACK)[2] ? p.side : 180 - p.side, url: p.url.replace(PACK, via) }; // side：海在哪一邊，方向反了就跟著反
    const m = p.url.match(PACK), stop = m && LINES[m[1]] ? LINES[m[1]].split(' ').length - 3 - m[3] : -1; return stop < 0 ? p : { ...p, back: !p.back, auto: true, url: p.url.replace(m[0], `line=${m[1]}-${m[2] === 'a' ? 'b' : 'a'}&stop=${stop}`) };
  };
  // 捷運與高鐵：對向的車停在別的地方（樓上樓下，或軌道對面）時，要去的那座月台。across 是看得到、搭不到
  const facing = p => { const q = turned(p, true); return q === p ? '' : q.url.match(PACK)[0]; };
  const beyond = (p, own, ends) => {
    let at = null; if (!own) try { at = cur.frame.contentWindow.RideSeat.reach(); } catch {} // 場景還沒好就先當作同一座
    return !at || at === 'here' ? { away: ends } : { away: true, far: true, across: at === 'over', via: ends ? '' : facing(p) };
  };
  // 分享的網址寫站名，不寫 PLACES 的編號：編號照站序排，加一站就會移位。<路線或系統>.<站名>，坐在平常開的那座的對面才多一段<線-方向>
  const codeOf = (id, p = PLACES[id]) => {
    const way = q => q.url.match(PACK)?.slice(1, 3).join('-');
    return [p.line || p.sys.replace('_sched', ''), p.name, ...(way(p) !== way(PLACES[id]) ? [way(p)] : [])].join('.');
  };
  const seek = code => {
    if (Object.hasOwn(PLACES, code)) return [code]; // 舊的寫法 platform=dali
    const [line, full, way] = code.split('.'), name = bare(full), ids = Object.keys(PLACES).filter(id => bare(PLACES[id].name) === name), id = ids.find(id => codeOf(id).split('.')[0] === line), m = way?.match(/^(.+)-([ab])$/), l = LINES[m?.[1]]?.split(' ');
    if (!id && m) { // 開車交班下來的：支線跟主線共用月台的站，與支線接上主線的那一站
      const twin = ids.find(id => PLACES[id].also?.includes(line));
      return twin ? [twin, PLACES[twin].url.match(PACK)[2] !== m[2]] : [ids.find(id => PLACES[id].url.includes(`line=${way.split('-')[0]}-`))];
    }
    if (!id || !l || codeOf(id, { ...PLACES[id], url: `line=${way}&stop=0` }).split('.')[2] !== way) return [id];
    const i = l.findIndex(n => bare(n) === name);
    return [id, PLACES[id].after ? `line=${way}&stop=${m[2] === 'a' ? i - 1 : l.length - 2 - i}` : true];
  };
  const L = {
    'zh-TW': { drive: '回開列車', far: '另一側', visit: '挑一座月台，走過去坐', any: '別的車站：在地圖上點車站，再按「到月台坐坐」', close: '關閉', swap: '轉乘', swapTo: '要轉哪一條線', leaving: '正在下車', cancel: '取消', link: '分享', with: '我在{s}月台，點連結就到', copied: '已複製分享連結', go: '到月台坐坐', behind: '身後', other: '另一座月台', cross: '去另一座月台', seat: '{s}月台', load: '正在走上月台', next: '下一班', to: '往 {s}', pass: '通過', stop: '停靠', soon: '即將進站', passing: '即將通過', here: '停靠中', left: '即將開車', min: '{n} 分後{x}', arr: '進站',
      up: '站起來', sit: '坐下', skip: '快轉下一班', on: '聲音開', off: '靜音', back: '回地圖', sim: '模擬時刻', now: '回到現在', none: '目前沒有接近的班次', tip: '拖曳轉頭。點地面或長椅就走過去。按住不放會一直往前走。', jump: '直接到', fail: '暫時走不上月台，請稍後再試。', view: '月台視角。左右鍵轉頭，上下鍵走路，加按 Shift 走快一點，空白鍵坐下或站起來，V 切換第三人稱，P 拍照，Esc 回地圖', no: '{n} 次',
      zen: '放空模式', board: '上車', aboard: '直接上車', alight: '下車', alightNext: '下一站下車', alightAt: '在{s}下車', miss: '這班車暫時上不去，請再試一次。', boarding: '正在上車', hopon: '車門開著，走進去就能搭這班車。', hall: '去大廳', deck: '回月台', third: '第三人稱', first: '第一人稱', shot: '拍照', who: '換造型', done: '完成', person: '人物', top: '上衣', bottom: '褲子', glasses: '眼鏡', mask: '口罩', bag: '背包', nth: '第 {n} 位', own: '原來的', bare: '不戴', none9: '不背', worn: '這一位本來就戴著眼鏡。', orbit: '拖曳可以繞著看，兩指或滾輪調整遠近。', aim: '按圓鈕拍照，兩指或滾輪可以拉近。', exit: '離開', snap: '按快門', face: '看鏡頭', nat: '自然', wave: '揮手', cheer: '歡呼', hair: '撥頭髮', plate: '放上站名牌', save: '下載照片', share: '存到相簿或分享', again: '再拍一張', bad: '這張沒拍成，請再按一次。', photo: '{s}的照片' },
    en: { drive: 'Drive', far: 'Other side', visit: 'Pick a platform to visit', any: 'For any other station, tap it on the map, then “{s}”', close: 'Close', swap: 'Transfer', swapTo: 'Transfer to which line?', leaving: 'Getting off', cancel: 'Cancel', link: 'Share', with: 'I am on the {s} platform. Open the link to join me.', copied: 'Link copied', go: 'Sit on the platform', behind: 'Behind you', other: 'Other platform', cross: 'Go to other platform', seat: '{s} platform', load: 'Walking up to the platform', next: 'Next', to: 'for {s}', pass: 'passing', stop: 'stopping', soon: 'Arriving', passing: 'About to pass', here: 'At the platform', left: 'Departing', min: '{x} in {n} min', arr: 'arriving',
      up: 'Stand', sit: 'Sit', skip: 'Next train', on: 'Sound on', off: 'Muted', back: 'Map', sim: 'Simulated time', now: 'Back to now', none: 'No trains nearby', tip: 'Drag to look. Tap the ground or a bench to walk there. Press and hold to keep walking.', jump: 'Skip walk', fail: 'The platform could not load. Please try again later.', view: 'Platform view. Left and right to turn, up and down to walk, Shift to go faster, space to sit or stand, V for third person, P for photos, Esc for the map', no: 'No. {n}',
      zen: 'Ambient', board: 'Board', aboard: 'Board now', alight: 'Get off', alightNext: 'Get off at next stop', alightAt: 'Getting off at {s}', miss: 'Could not board this train. Please try again.', boarding: 'Boarding', hopon: 'The doors are open. Walk in to ride this train.', hall: 'Concourse', deck: 'Platform', third: 'Third person', first: 'First person', shot: 'Photo', who: 'Outfit', done: 'Done', person: 'Person', top: 'Top', bottom: 'Trousers', glasses: 'Glasses', mask: 'Mask', bag: 'Bag', nth: 'Person {n}', own: 'Original', bare: 'None', none9: 'None', worn: 'This person already wears glasses.', orbit: 'Drag to look around yourself. Pinch or scroll to move closer or farther.', aim: 'Press the round button to take a photo. Pinch or scroll to zoom.', exit: 'Exit', snap: 'Take photo', face: 'Face camera', nat: 'Natural', wave: 'Wave', cheer: 'Cheer', hair: 'Fix hair', plate: 'Add the station sign', save: 'Download photo', share: 'Save or share', again: 'Take another', bad: 'That photo did not work. Please try again.', photo: 'Photo at {s}' },
    ja: { drive: '運転へ', far: '反対側', visit: '行ってみたいホームを選んでください', any: 'ほかの駅は、地図で駅をタップして「{s}」を押してください', close: '閉じる', swap: '乗り換え', swapTo: 'どの路線に乗り換えますか', leaving: '降車中', cancel: 'キャンセル', link: '共有', with: '{s}駅のホームにいます。リンクを開くと同じ場所に来られます。', copied: 'リンクをコピーしました', go: 'ホームで座って眺める', behind: '後ろ', other: '別のホーム', cross: '別のホームへ', seat: '{s}駅のホーム', load: 'ホームへ向かっています', next: '次の列車', to: '{s}行き', pass: '通過', stop: '停車', soon: 'まもなく到着', passing: 'まもなく通過', here: '停車中', left: 'まもなく発車', min: '{n}分後に{x}', arr: '到着',
      up: '立つ', sit: '座る', skip: '次の列車へ', on: '音あり', off: '消音', back: '地図へ', sim: 'シミュレーション時刻', now: '現在に戻る', none: '近づく列車はありません', tip: 'ドラッグで見回せます。床やベンチをタップすると、そこまで歩きます。長押しで歩き続けます。', jump: 'すぐ着く', fail: 'ホームを読み込めません。しばらくしてからもう一度お試しください。', view: 'ホーム視点。左右キーで見回す、上下キーで歩く、Shiftで速く歩く、スペースで座る・立つ、Vで三人称、Pで写真、Escで地図へ', no: '{n}号',
      zen: '鑑賞', board: '乗車する', aboard: 'すぐ乗車', alight: '降りる', alightNext: '次の駅で降りる', alightAt: '{s}で降ります', miss: '乗車できませんでした。もう一度お試しください。', boarding: '乗車しています', hopon: 'ドアが開いています。中へ進むとこの列車に乗れます。', hall: '改札階へ', deck: 'ホームへ', third: '三人称', first: '一人称', shot: '写真', who: '着せ替え', done: '完了', person: '人物', top: '上着', bottom: 'ズボン', glasses: 'メガネ', mask: 'マスク', bag: 'リュック', nth: '{n}人目', own: '元の色', bare: 'なし', none9: 'なし', worn: 'この人はもともとメガネをかけています。', orbit: 'ドラッグで周りを見回せます。二本指かホイールで距離を変えられます。', aim: '丸いボタンで撮影します。二本指かホイールで拡大できます。', exit: '終了', snap: '撮影する', face: 'カメラ目線', nat: '自然', wave: '手を振る', cheer: 'バンザイ', hair: '髪を触る', plate: '駅名標を入れる', save: '写真を保存', share: '保存・共有', again: 'もう一枚', bad: '撮影できませんでした。もう一度お試しください。', photo: '{s}駅の写真' },
    ko: { drive: '운전으로', far: '반대쪽', visit: '가 보고 싶은 승강장을 고르세요', any: '다른 역은 지도에서 역을 누른 뒤 ‘{s}’를 누르세요', close: '닫기', swap: '환승', swapTo: '어느 노선으로 갈아탈까요?', leaving: '하차하는 중', cancel: '취소', link: '공유', with: '{s}역 승강장에 있어요. 링크를 열면 같은 자리로 와요.', copied: '링크를 복사했습니다', go: '승강장에 앉아 보기', behind: '뒤쪽', other: '다른 승강장', cross: '다른 승강장으로', seat: '{s}역 승강장', load: '승강장으로 가는 중', next: '다음 열차', to: '{s}행', pass: '통과', stop: '정차', soon: '곧 도착', passing: '곧 통과', here: '정차 중', left: '곧 출발', min: '{n}분 후 {x}', arr: '도착',
      up: '일어서기', sit: '앉기', skip: '다음 열차로', on: '소리 켬', off: '음소거', back: '지도', sim: '시뮬레이션 시각', now: '현재로', none: '다가오는 열차가 없습니다', tip: '드래그해서 둘러보세요. 바닥이나 벤치를 누르면 걸어갑니다. 길게 누르면 계속 걷습니다.', jump: '바로 가기', fail: '승강장을 불러올 수 없습니다. 잠시 후 다시 시도하세요.', view: '승강장 시점. 좌우 키로 둘러보고 상하 키로 걷고 Shift로 빨리 걷고 스페이스로 앉거나 일어서고 V로 3인칭, P로 사진, Esc로 지도로 돌아갑니다', no: '{n}호',
      zen: '멍하니 보기', board: '승차', aboard: '바로 승차', alight: '내리기', alightNext: '다음 역에서 내리기', alightAt: '{s}에서 내립니다', miss: '승차하지 못했습니다. 다시 시도해 주세요.', boarding: '승차하는 중', hopon: '문이 열려 있습니다. 안으로 걸어가면 이 열차를 탈 수 있습니다.', hall: '대합실로', deck: '승강장으로', third: '3인칭', first: '1인칭', shot: '사진', who: '꾸미기', done: '완료', person: '인물', top: '상의', bottom: '바지', glasses: '안경', mask: '마스크', bag: '배낭', nth: '{n}번째 인물', own: '원래 색', bare: '없음', none9: '없음', worn: '이 인물은 원래 안경을 쓰고 있습니다.', orbit: '드래그하면 주위를 돌며 볼 수 있습니다. 두 손가락이나 휠로 거리를 조절하세요.', aim: '둥근 버튼으로 촬영합니다. 두 손가락이나 휠로 확대할 수 있습니다.', exit: '나가기', snap: '촬영', face: '카메라 보기', nat: '자연스럽게', wave: '손 흔들기', cheer: '만세', hair: '머리 만지기', plate: '역명판 넣기', save: '사진 저장', share: '저장 또는 공유', again: '다시 찍기', bad: '촬영하지 못했습니다. 다시 시도하세요.', photo: '{s}역 사진' }
  };
  const T = (k, v = {}) => ((L[typeof I18N_LANG === 'undefined' ? 'zh-TW' : I18N_LANG] || L['zh-TW'])[k] || k).replace(/\{(\w)\}/g, (_, x) => v[x] ?? '');
  const day = s => ((s % 86400) + 86400) % 86400, near = d => d > 43200 ? d - 86400 : d < -43200 ? d + 86400 : d;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), station = (n, sys) => stationName(n, sys);
  // 自己可以換的人物，編號見 ride/runtime/modules/people/real/people.mjs
  // 頭像 faces.webp 一列 10 位，照這個順序排
  const CAST = ['w2', 'h1', 'w1', 'h2', 'w3', 'h3', 'w4', 'h4', 'w5', 'h5', 'k1', 'h6', 'w6', 'h7', 'w7', 'h8', 'w8', 'h9', 'w9', 'k2'], POSES = ['', 'wave', 'cheer', 'hair'];
  // 可以換的衣服顏色與配件：色碼與中英日韓的說法。人物自己戴著眼鏡的（SPECS）不能再戴一副
  const SPECS = ['w3', 'w8', 'w9', 'h2', 'h6'], WEAR = {
    top: [['#f0ebdf', '米白', 'Cream', '生成り', '크림색'], ['#9a9ea1', '灰', 'Grey', 'グレー', '회색'], ['#2c2f35', '黑', 'Black', '黒', '검정'], ['#2f4061', '深藍', 'Navy', '紺', '남색'], ['#4f76a8', '藍', 'Blue', '青', '파랑'], ['#3f7d6e', '綠', 'Green', '緑', '초록'], ['#76804f', '橄欖綠', 'Olive', 'オリーブ', '올리브색'], ['#d9a63c', '黃', 'Yellow', '黄', '노랑'], ['#b4513c', '磚紅', 'Brick red', 'れんが色', '벽돌색'], ['#d99a94', '粉紅', 'Pink', 'ピンク', '분홍'], ['#7d6a93', '紫', 'Purple', '紫', '보라']],
    bottom: [['#24262c', '黑', 'Black', '黒', '검정'], ['#2f3c58', '深藍', 'Navy', '紺', '남색'], ['#5b7894', '牛仔藍', 'Denim', 'デニム', '데님색'], ['#85878a', '灰', 'Grey', 'グレー', '회색'], ['#b79f78', '卡其', 'Khaki', 'カーキ', '카키색'], ['#66503f', '咖啡', 'Brown', '茶', '갈색'], ['#5f6a4c', '軍綠', 'Army green', 'アーミーグリーン', '국방색'], ['#e3dac8', '米白', 'Cream', '生成り', '크림색']],
    glasses: [['#2a2522', '黑框', 'Black', '黒', '검정'], ['#6b4426', '玳瑁', 'Tortoiseshell', 'べっ甲', '호피'], ['#8d8f92', '銀框', 'Silver', '銀', '은색'], ['#a83a32', '紅框', 'Red', '赤', '빨강']],
    mask: [['#a9cfe0', '淺藍', 'Light blue', '水色', '하늘색'], ['#f1f1ee', '白', 'White', '白', '흰색'], ['#3a3c42', '黑', 'Black', '黒', '검정'], ['#e3c6cc', '粉紅', 'Pink', 'ピンク', '분홍']],
    bag: [['#2f343d', '黑', 'Black', '黒', '검정'], ['#2b4a78', '藍', 'Blue', '青', '파랑'], ['#7a8b6f', '灰綠', 'Sage', 'セージ', '세이지색'], ['#6b5a48', '咖啡', 'Brown', '茶', '갈색'], ['#d8a531', '黃', 'Yellow', '黄', '노랑'], ['#c8604f', '紅', 'Red', '赤', '빨강']] };
  let cur = null, muted = false, who = CAST[0], look = {};
  try { muted = localStorage.getItem('railisland:platform-muted') === '1'; const w = localStorage.getItem('railisland:platform-who'); if (CAST.includes(w)) who = w; } catch {}
  try { const l = JSON.parse(localStorage.getItem('railisland:platform-look')) || {}; for (const k in WEAR) if (WEAR[k].some(c => c[0] === l[k])) look[k] = l[k]; } catch {}

  // ── 北捷：每班車接下來各站的到開時刻。位置由到站時間倒推，時間以官方為準 ──
  const bare = n => String(n || '').replace(/臺/g, '台').replace(/\s*[(（].*$/, ''); // 車站資料寫「左營(舊城)」「新城 (太魯閣)」，路線表寫左營、新城
  // 跟著的捷運車是哪一條線：照班表的車直接帶著，官方即時的車記在最後一次看到的紀錄裡
  const lineIn = h => h && (h.ln || (h.core ? h.lastRecord : trtcOfficialFollowRecord(h, Date.now() / 1000))?.ln);
  const lineOf = (p, id = p.line) => [...(state.lines || []), ...(state.decoLines || [])].find(l => l.id === id && freqSysIdOf(l) === p.sys) || null;
  // 同一個車站還有哪幾座月台可以轉：照地圖的共站表，只比系統和站名（手機這一頁只載一個系統，沒有別條線的座標）
  const oper = p => ({ tra_sched: 'TRA', thsr_sched: 'THSR', afr_sched: 'AFR', krtc: p.line === 'C' ? 'KLRT' : 'KRTC', mrt: p.line === 'Y' ? 'NTMC' : 'TRTC' })[p.sys] || p.sys.toUpperCase();
  const hub = p => { const n = oper(p) + '|' + transferStationName(p.name), s = state.stationTransferBySystemName?.get(n)?.[0]?.station; return s?.transferId || n; };
  const swaps = id => { const p = PLACES[id], h = hub(p); return Object.keys(PLACES).filter(k => k !== id && hub(PLACES[k]) === h).sort((a, b) => (PLACES[b].sys === p.sys) - (PLACES[a].sys === p.sys)); }; // 同一個系統的排前面
  // 共用月台的入口寫整條線的名字。分岔後的月台和每班車的目的地仍保留分支。
  const platformLine = p => {
    const ln = p.line && lineOf(p);
    return ln && p.also?.length ? { ...ln, name: metroBoardGroupLabel(ln) } : ln;
  };
  // 站名取自兩支線的端點，排除本站，不把分支名當成唯一的開車方向。
  const sharedEnds = p => {
    if (!p.also?.length) return '';
    const ends = [p.line, ...p.also].flatMap(id => {
      const stops = lineOf(p, id)?.stations;
      return stops?.length ? [stops.at(-1).name, stops[0].name] : [];
    });
    const names = [...new Set(ends)].filter(name => name !== p.name).map(name => station(name, p.sys));
    return names.length ? T('to', { s: names.join(['en', 'ko'].includes(I18N_LANG) ? ', ' : '、') }) : '';
  };
  const lineLabel = p => {
    const ln = platformLine(p); if (ln) return metroLineFullLabel(ln); if (!p.line) return t({ tra_sched: '台鐵', thsr_sched: '高鐵', afr_sched: '阿里山林鐵' }[p.sys]);
    const id = p.line.replace(/_.*/, ''), r = state.stationTransfers?.routes[oper(p) + ':' + ({ KR: 'R', KO: 'O', TG: 'G', VB: 'V' }[id] || id)]; return r ? transferRouteLabel(r) : id;
  };
  // 環狀線的站序會繞回頭，一律先折回 0～n-1
  const wrap = (ln, i) => ln.loop ? (i % ln.stations.length + ln.stations.length) % ln.stations.length : i;
  const runOf = (ln, a, b) => runBetween(ln, wrap(ln, a), wrap(ln, b)) || 100, dwellOf = (ln, i) => trtcOfficialDwellAt(ln, wrap(ln, i)) || 25;
  // 這條線現在的官方即時名冊；沒有就回 null，照班表
  function roster(ln, epoch) {
    const id = metroCoreSystemIdForLine(ln); if (!id || !state.clockAtNow) return null;
    if (!ntmFeedForSystem(id) && (!metroCoreSnapshotLive(epoch) || metroCoreLineBlocked(id, ln.id))) return null;
    return metroCoreSystem(id, epoch);
  }
  // 軌跡只算到幾分鐘後，再往後用各站官方行駛秒與停靠秒接下去
  function course(ln, train) {
    const step = Number(train.direction) === 2 ? 1 : -1, dest = Number(train.destinationStationIndex), P = train.trajectory, calls = [];
    if (!P?.length) return null;
    const last = P.at(-1), whole = x => Math.abs(x - Math.round(x)) < 1e-6;
    const from = whole(P[0].progress) && P[0].stateAfter !== 'running' ? Math.round(P[0].progress) - step : step > 0 ? Math.floor(P[0].progress) : Math.ceil(P[0].progress);
    for (const p of P) {
      const x = Number(p.progress); if (!whole(x)) continue;
      const i = Math.round(x), c = calls.at(-1);
      if (c?.i === i) { if (p.stateAfter === 'running') c.dep = Number(p.epoch); else c.dep = null; } else if (i !== from) calls.push({ i, arr: Number(p.epoch), dep: p.stateAfter === 'running' ? Number(p.epoch) : null });
    }
    let c = calls.at(-1), i, t;
    if (whole(last.progress) && c) { if (c.dep == null) c.dep = Math.max(Number(last.epoch), c.arr + dwellOf(ln, c.i)); i = c.i; t = c.dep; }
    else { const x = Number(last.progress); i = step > 0 ? Math.floor(x) : Math.ceil(x); t = Number(last.epoch) - Math.abs(x - i) * runOf(ln, i, i + step); }
    for (let n = 0; i !== dest && ln.stations[wrap(ln, i + step)] && n < 40; n++) { const r = runOf(ln, i, i + step); i += step; calls.push({ i, arr: t + r, dep: t += r + dwellOf(ln, i) }); }
    return { from, step, dest, calls };
  }
  function timetable(ln, tr) {
    const calls = [], step = ln.loop ? klrtTripDirection(ln, tr) || 1 : Math.sign(tr.at(-2) - tr[0]);
    // 班表只有一個時刻的線，那是開車時刻：提早進站，停滿該站的停靠秒數再準點開走
    const hold = i => { const d = Number(ln.stations[wrap(ln, i)]?.dwell); return d >= 10 && d <= 60 ? d : 20; };
    for (let j = 2; j < tr.length; j += 2) { const span = tr[j + 1] - tr[j - 1], run = Math.min(span, runBetween(ln, tr[j - 2], tr[j]) || span, Math.max(span * .5, span - hold(tr[j]))); calls.push({ i: tr[j], arr: tr[j - 1] + run, dep: tr[j + 1] }); }
    return { from: tr[0], step, dest: tr.at(-2), calls, start: tr[1], table: true, express: ln.id === 'A' && tr.some((_, j) => j > 1 && j % 2 === 0 && /^(0-2|2-7|7-11)$/.test([tr[j - 2], tr[j]].sort((a, b) => a - b).join('-'))) };
  }
  // 某一刻在第幾站之後幾成（照時間算），以及反過來：走到這裡是哪一刻
  const legs = (ln, c, j) => { const x = c.calls[j], prev = j ? c.calls[j - 1].i : c.from; return { prev, run: c.table ? x.arr - (j ? c.calls[j - 1].dep : c.start) : Math.min(runOf(ln, prev, x.i), j ? x.arr - c.calls[j - 1].dep : 1e9) }; };
  function whereAt(ln, c, t) { const j = c.calls.findIndex(x => x.dep > t); if (j < 0) return null; const x = c.calls[j]; return x.arr <= t ? { j, i: x.i, f: 0, stop: true } : { j, i: x.i, f: clamp((x.arr - t) / legs(ln, c, j).run) }; }
  function whenAt(ln, c, w, t) { const j = c.calls.findIndex(x => x.i === w.i); if (j < 0) return t; const x = c.calls[j]; return w.stop ? clamp(t, x.arr, x.dep - .01) : x.arr - w.f * legs(ln, c, j).run; }
  // 官方每十幾秒更新一次。新舊差幾秒時，車從原來的位置接著走，用稍快或稍慢追上，不往回退
  function follow(rows, dt) {
    const seen = new Set(rows.map(r => r[0])), all = cur.tracks;
    for (const [key, c, t, ln] of rows) {
      let k = all.get(key);
      if (!k) {
        const w = whereAt(ln, c, t), old = w && [...all].find(([id, o]) => { if (seen.has(id) || o.c.step !== c.step) return false; const v = whereAt(ln, o.c, o.t); return v && Math.abs((v.i - v.f * c.step) - (w.i - w.f * c.step)) < .4; });
        if (old) { all.delete(old[0]); k = old[1]; } else k = { id: key, c, off: 0, t };
        all.set(key, k);
      }
      if (k.c !== c) { const w = whereAt(ln, k.c, k.t); if (w) { const x = whenAt(ln, c, w, t) - t; k.off = Math.abs(x) < 60 ? x : 0; } k.c = c; }
      if (cur.jump) k.off = 0; else k.off -= Math.sign(k.off) * Math.min(Math.abs(k.off), dt * (.12 + Math.min(.25, Math.abs(k.off) * .05)));
      k.t = t + k.off;
    }
    for (const id of all.keys()) if (!seen.has(id)) all.delete(id);
  }
  // 這班車下一次（或剛才）停這站。環狀線一趟可能經過兩次
  const visit = (ln, c, here, t) => { let last = null; for (const x of c.calls) if (wrap(ln, x.i) === here) { last = x; if (x.dep > t - 45) break; } return last; };
  // 過站不停：照這段的加減速，算出經過這站是哪一刻
  const share = (h, run, L) => { const k = Math.max(1, 4 * L / (run * run)), d = (run - Math.sqrt(Math.max(0, run * run - 4 * L / k))) / 2, o = L / (run - d), q = Math.min(h, run - h), x = q < d ? o * q * q / d / 2 : o * (q - d / 2); return (h > run / 2 ? L - x : x) / L; };
  function skipAt(ln, c, here) {
    for (let j = 0; j < c.calls.length; j++) {
      const { prev, run } = legs(ln, c, j), x = c.calls[j]; if (ln.loop || (here - prev) * (x.i - here) <= 0) continue;
      const S = ln.stations, L = Math.abs(S[x.i].d - S[prev].d), want = Math.abs(S[here].d - S[prev].d) / L; if (!(L > 0)) return null;
      let a = 0, b = run; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (share(m, run, L * 1000) < want) a = m; else b = m; } return x.arr - run + a;
    }
    return null;
  }
  function metro(p, ahead) {
    const main = lineOf(p); if (!main) return { cars: [], next: [] };
    const epoch = Date.now() / 1000, cars = [], next = [], rows = [];
    const stamp = roster(main, epoch), mark = stamp && ntmFeedForSystem(metroCoreSystemIdForLine(main)) ? Math.floor(epoch / 5) : state.metroCore?.snapshot;
    if (cur.snap !== mark) { cur.snap = mark; cur.courses = new Map(); }
    const plan = (key, make) => { let c = cur.courses.get(key); if (!c) cur.courses.set(key, c = make()); return c; };
    for (const ln of [main, ...(p.also || []).map(id => lineOf(p, id)).filter(Boolean)]) {
      const mine = [], here = ln.stations.findIndex(s => s.name === p.name), sys = ln === main ? stamp : roster(ln, epoch);
      for (const v of sys?.trains || []) { if (String(v.lineId) !== ln.id || v.terminalDisplay) continue; const c = plan(v.vehicleId, () => course(ln, v)); if (c?.calls.length) mine.push([String(v.vehicleId), c, epoch + ahead, ln, { ln, core: true, systemId: metroCoreSystemIdForLine(ln), vehicleId: v.vehicleId }]); }
      // 沒有即時資料時照班表。快轉到即時資料還沒涵蓋的時間，也由班表接下去，已經有即時資料的那幾班不重複放
      const live = mine.length, at = (c, t) => { const h = visit(ln, c, here, t); return h ? h.arr - t : null; }, edge = { '-1': -1e9, 1: -1e9 }, extra = [];
      for (const [, c, t] of mine) edge[c.step] = Math.max(edge[c.step], at(c, t) ?? -1e9);
      if (!live || ahead > 0) for (const tr0 of ln._tt || []) {
        const tr = freqThroughTrip(ln, tr0), t = freqTrainTime(tr, day(cur.sim() + ahead)); if (t == null) continue;
        // 環狀線的兩個方向會在同一秒從同一站發車，識別碼要分方向
        const key = 'tt:' + (ln === main ? '' : ln.id + ':') + (ln.loop ? klrtTripDirection(ln, tr) + ':' : '') + tr[0] + ':' + tr[1] + ':' + tr.at(-2), c = plan(key, () => timetable(ln, tr));
        if (!live || cur.tracks.has(key) || at(c, t) > edge[c.step] + 120) extra.push([key, c, t, ln, { ln, tr: tr0 }]);
      }
      if (live && extra.length) for (let i = mine.length; i--;) { const [key, c, t] = mine[i], x = at(c, t); if (!cur.tracks.has(key) && x != null && extra.some(e => e[1].step === c.step && Math.abs(at(e[1], e[2]) - x) < 100)) mine.splice(i, 1); }
      rows.push(...mine, ...extra);
    }
    const now = performance.now(), dt = Math.min(1, (now - (cur.metroAt || now)) / 1000); cur.metroAt = now;
    follow(rows, dt);
    cur.hits.clear(); cur.calls = new Map();
    // 兩條支線共用月台：場景只鋪其中一條，站序要照鋪的那一條數（大橋頭從迴龍數來第九站，從蘆洲數來第五站）
    const laid = p.also && LINES[p.url.match(PACK)[1]].split(' '), spot = laid && laid.indexOf(p.name);
    // 場景沒鋪的那條支線開來的車，車廂裡是那條線的乘客：告訴場景是哪條路線、從起站數來第幾段（seat/cabin.mjs 的 twin）
    const root = (ln, step) => {
      const head = laid && p.url.match(PACK)[1], id = head && head.split('-')[0] + '-' + ln.id, names = id !== head && LINES[id]?.split(' '); if (!names) return null;
      const at = names.indexOf(p.name), a = step > 0 === names.indexOf(ln.stations[0].name) < names.indexOf(ln.stations.at(-1).name); return at < 0 ? null : { id: id + (a ? '-a' : '-b'), i: (a ? at : names.length - 1 - at) - 1 };
    };
    for (const [key, c, t0, ln, hit] of rows) {
      // 車站場景朝哪個方向，那個方向就是本線（a）；序號一律照車的行進方向數
      const k = cur.tracks.get(key), t = k.t, j = c.calls.findIndex(x => x.dep > t), here = ln.stations.findIndex(s => s.name === p.name), own = c.step > 0 === !p.back;
      const n = ln.stations.length, slip = !laid ? 0 : c.step > 0 ? spot - here : laid.length - spot - n + here, idx = i => ln.loop ? wrap(ln, c.step > 0 ? i : n - i) : (c.step > 0 ? i : n - 1 - i) + slip, way = own ? 'a' : 'b';
      const term = ln.loop ? c.step > 0 ? '順行' : '逆行' : ln.stations[c.dest]?.name;
      if (j >= 0) {
        const x = c.calls[j], g = legs(ln, c, j);
        cars.push(x.arr <= t ? { key: k.id, dir: way, at: idx(x.i), secondsLeft: x.dep - t, term, express: c.express } : { key: k.id, dir: way, k: idx(g.prev), to: idx(x.i) || n * !!ln.loop, left: x.arr - t, run: g.run, term, express: c.express });
      }
      const h = visit(ln, c, here, t), off = h ? null : skipAt(ln, c, here);
      if (h && h.dep > t - 45) { next.push({ key: k.id, own, stop: true, in: h.arr - t0, seen: h.arr - t, dep: h.dep - t, to: term, root: root(ln, c.step), loop: !!ln.loop, ends: !ln.loop && c.dest === here, ...beyond(p, own, !ln.loop && c.dest === here) }); cur.calls.set(k.id, { ln, c, h, term }); cur.hits.set(k.id, { ...hit, step: c.step, dest: c.dest, here, since: t - h.arr, left: h.dep - t }); }
      else if (off != null && off > t - 20) next.push({ key: k.id, own, stop: false, in: off - t0, seen: off - t, dep: off - t, to: term, ...beyond(p, own, true) });
    }
    return { cars, next: next.sort((a, b) => a.in - b.in) };
  }

  // ── 台鐵：停靠與通過都列，誤點照地圖 ──
  function rail(p, ahead) {
    cur.hits.clear();
    const out = [], now = cur.sim() + ahead, plain = n => String(n || '').replace(/臺/g, '台'), here = plain(p.name), after = p.after.map(plain); // 班表寫「臺北」，路線表寫「台北」
    let T9 = null; try { T9 = cur.frame.contentWindow.RideSeat.trains; } catch {}
    for (const tr of state.trains || []) {
      if (tr.sys !== p.sys || tr._cancelled || tr.cancelled || tr.loop || isPlayTrain(tr)) continue;
      const i = tr.stops.findIndex(s => plain(s.name) === here); if (i < 0) continue;
      const s = tr.stops[i], late = liveDelaySec(tr) + blockHoldSec(tr), t = near(day(s.arrSec + late) - day(now)), d = t + s.depSec - s.arrSec;
      if (d < -45 || t > 10800) continue;
      const ends = i === tr.stops.length - 1, xy = T9 && window.RideFeed.place(tr, i); if (xy && !T9.here(xy, s.stop !== false)) continue; // 在這座月台看不到的不列，也不會快轉到
      const key = String(tr.train) + (tr.stops._prevNight ? '*' : ''), far = s.stop !== false && !!xy && !T9.ours(xy, key), away = s.stop !== false && ends || far, own = tr.stops[i + 1] ? after.includes(plain(tr.stops[i + 1].name)) : !after.includes(plain(tr.stops[i - 1]?.name));
      cur.hits.set(key, { train: tr });
      // far：停在另一座月台。那座月台走得到的話，via 是要開的那一頁
      let via = ''; if (far && !ends) { const come = plain(tr.stops[i - 1]?.name), from = T9.from?.(xy, key)?.map(plain) || [come]; via = legOf(here, from.includes(come) ? come : from[0]); if (p.url.endsWith(via)) via = ''; }
      out.push({ key, own, away, far, across: far, via, first: !i && s.stop !== false, stop: s.stop !== false, in: t, dep: d, sec: s.arrSec, to: tr.stops.at(-1).name, ends, kind: trainDisplayKind(tr), no: trainDisplayNo(tr) });
    }
    return { next: out.sort((a, b) => a.in - b.in) };
  }

  // ── 高鐵與林鐵：車在哪裡照地圖的行車位置，跟列車視角同一個來源 ──
  function coach(p, ahead) {
    cur.hits.clear();
    const hsr = p.sys === 'thsr_sched', locate = (hsr ? window.S21HSR : window.S21Rail)?.map, now = cur.sim() + ahead, cars = [], next = [], N = p.row.length;
    const plain = n => String(n).replace(/臺/g, '台'), rank = n => p.row.findIndex(x => plain(x) === plain(n));
    // 阿里山站有三條支線，各走各的軌道：沼平線、祝山線的車不在這座月台
    const elsewhere = s => Object.entries(LINES).some(([k, l]) => k.startsWith('afr-') && k !== p.key && [s.name, p.name].every(n => l.split(' ').some(x => plain(x) === plain(n))));
    for (const tr of state.trains || []) {
      if (tr.sys !== p.sys || tr._cancelled || tr.cancelled || tr.loop || isPlayTrain(tr)) continue;
      const S = tr.stops, h = S.findIndex(x => plain(x.name) === plain(p.name)); let own, stop = false, arr = null, dep = null;
      if (h >= 0) {
        const a = h ? rank(S[h - 1].name) : -1, b = S[h + 1] ? rank(S[h + 1].name) : -1; if (!hsr && a < 0 && b < 0 && elsewhere(S[h - 1] || S[h + 1])) continue; own = (b >= 0 ? b > p.i : a >= 0 ? a < p.i : true) === !p.back;
        stop = S[h].stop !== false; arr = S[h].arrSec; dep = S[h].depSec;
      } else if (hsr) { // 名冊只列停靠站的班次：中途通過的時刻從行車位置反查
        const j = S.findIndex((x, i) => S[i + 1] && (rank(x.name) - p.i) * (rank(S[i + 1].name) - p.i) < 0); if (j < 0) continue;
        own = rank(S[j + 1].name) > p.i === !p.back;
        const key = 'pass:' + tr.train + ':' + S[j].depSec; let t = cur.courses.get(key);
        if (t == null) { let a = S[j].depSec, b = S[j + 1].arrSec; const want = rank(S[j + 1].name) > p.i ? p.i : N - 1 - p.i; for (let i = 0; i < 22; i++) { const m = (a + b) / 2, q = locate?.(tr, m)?.q; if (q == null || q < want) a = m; else b = m; } cur.courses.set(key, t = a); }
        arr = dep = t;
      } else continue;
      const t = near(day(arr) - day(now)), d = t + dep - arr, key = String(tr.train) + (S._prevNight ? '*' : '');
      if (d < -45 || t > (hsr ? 10800 : 43000)) continue; // 林鐵一天只有幾班，整天的都列
      cur.hits.set(key, { train: tr });
      next.push({ key, own, stop, in: t, dep: d, to: S.at(-1).name, ends: h === S.length - 1, ...hsr ? beyond(p, own, h === S.length - 1 || !stop) : { away: h === S.length - 1 }, kind: trainDisplayKind(tr), no: trainDisplayNo(tr) });
      if (t > 420) continue; // 還遠的班次不用算位置
      const car = { key, dir: own ? 'a' : 'b', term: S.at(-1).name, no: String(tr.train), pass: !stop };
      if (hsr && stop && h && h === S.length - 1 && t <= 0) { cars.push({ ...car, at: rank(S[h - 1].name) < p.i ? p.i : N - 1 - p.i, secondsLeft: 45 + d }); continue; } // 終點站：班表的到與離是同一秒，車還是要停著讓人下車
      if (!hsr && h && h === S.length - 1 && t <= 0) { if (d > 0) cars.push({ ...car, ends: true, at: rank(S[h - 1].name) < p.i ? p.i : N - 1 - p.i, secondsLeft: d }); continue; } // 林鐵的終點站：到了以後停著，直到同一列車換成下一班
      const m = locate?.(tr, day(now)); if (!m) continue;
      if (hsr) { if ((m.dir === 'a') === !p.back !== own) continue; cars.push(m.atStation ? { ...car, at: m.k + Math.round(m.frac), secondsLeft: m.secondsLeft ?? d } : { ...car, k: m.k, frac: m.frac }); }
      else if (String(m.line).slice(0, -2) === p.key) cars.push(m.dwell && m.t >= m.run || m.t < 0 ? { ...car, at: m.t < 0 ? m.leg : m.leg + 1, secondsLeft: d } : { ...car, k: m.leg, left: m.run - m.t, run: m.run });
    }
    // 折返的車在班表上是兩班。還有人在上面等著下車就先留著原本那班，不然換成要開出去的那班
    const done = cars.find(c => c.ends), turn = done && cars.find(c => !c.ends && c.at != null && c.dir !== done.dir && c.at === N - 1 - done.at);
    if (turn) { const out = cur.riding && cur.riding === cur.hits.get(done.key)?.train ? turn : done; cars.splice(cars.indexOf(out), 1); if (out === done) next.splice(next.findIndex(n => n.key === done.key), 1); }
    return { cars, next: next.sort((a, b) => a.in - b.in) };
  }

  // ── 聲音：台鐵與捷運的車聲、汽笛用自錄素材（scripts/build_platform_sound.mjs、build_tra_sound.py），其餘即時合成。
  // 不放任何車站的真實廣播與進站旋律，提示音是自己寫的 ──
  function sound(p) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return { set() {}, frame() {}, stop() {}, wake() {} };
    const ac = new AC(), out = ac.createGain(), t0 = ac.currentTime; out.gain.value = 0;
    const limit = ac.createDynamicsCompressor(); limit.threshold.value = -15; limit.knee.value = 10; limit.ratio.value = 5; limit.attack.value = .008; limit.release.value = .5; out.connect(limit).connect(ac.destination);
    const len = ac.sampleRate * 6, buf = ac.createBuffer(1, len, ac.sampleRate), pink = ac.createBuffer(1, len, ac.sampleRate);
    { const w = buf.getChannelData(0), q = pink.getChannelData(0); let a = 0, b = 0, c = 0; for (let i = 0; i < len; i++) { const x = Math.random() * 2 - 1; w[i] = x; a = .99765 * a + x * .099046; b = .963 * b + x * .2965164; c = .57 * c + x * 1.0526913; q[i] = (a + b + c + x * .1848) * .2; }
      for (const d of [w, q]) for (let i = 0, n = 4000; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[len - n + i] * (1 - k); } }
    const noise = (b, rate = 1) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (len - 4000) / ac.sampleRate; s.playbackRate.value = rate; s.start(0, Math.random() * 4); return s; };
    const filter = (type, f, q = .7) => { const n = ac.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; }, pan = () => ac.createStereoPanner ? ac.createStereoPanner() : Object.assign(gain(1), { pan: { value: 0, setTargetAtTime() {} } });
    const aims = new WeakMap(), to = (param, v, s = .12) => { const q = aims.get(param); if (q && q[0] === v && q[1] === s) return; aims.set(param, [v, s]); param.setTargetAtTime(v, ac.currentTime, s); }, chain = (...n) => { n.reduce((a, b) => a.connect(b)); return n.at(-1); };
    // 海浪：三道速度不同的起伏疊在一起，退下去的時候高頻較多
    const sea = p.sound === 'sea' ? [[.071, 520], [.103, 760], [.047, 1900]].map(([f, cut], i) => { const g = gain(0), s = pan(); chain(noise(pink, .82 + i * .13), filter('lowpass', cut), g, s, out); return { f, g, s, k: [.105, .085, .042][i], ph: i * 2.1 }; }) : [];
    const metro = !/^(tra|afr)_sched$/.test(p.sys); let under = p.sound === 'under'; // 地下站聽不到雨、鳥與蟲，換成通風的聲音，回音長一點
    const low = gain(p.sound === 'city' ? .042 : under ? .03 : .012); const lowcut = filter('lowpass', p.sound === 'city' ? 260 : under ? 180 : 420); chain(noise(pink, .5), lowcut, low, out);
    const rain = gain(0), roof = gain(0); chain(noise(buf), filter('highpass', 1400), filter('lowpass', 7200), rain, out); chain(noise(buf, .6), filter('bandpass', 520, .5), roof, out);
    // 空間感：高架站的雨棚下回音長一點，海邊的小站短一點
    const room = gain(0), hall = ac.createConvolver(), echo = () => { room.gain.value = under ? .62 : metro ? .5 : .24; const n = Math.round(ac.sampleRate * (under ? 2.1 : metro ? 1.5 : .7)), ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { l += (Math.random() * 2 - 1 - l) * .45; d[i] = l * (1 - i / n) ** 3.2 * (i < 400 ? i / 400 : 1); } } hall.buffer = ir; }; echo(); chain(room, hall, out);
    const files = {}; for (const [k, u] of [['roar', 'audio/platform/roar.mp3'], ...(p.sys !== 'tra_sched' ? [] : [['horn', 'audio/platform/horn.mp3'], ['depart', 'audio/tra/depart.mp3']])]) fetch(u).then(x => x.ok ? x.arrayBuffer() : Promise.reject(x.status)).then(b => new Promise((y, n) => ac.decodeAudioData(b, y, n))).then(b => { files[k] = b; }).catch(e => console.warn('[月台] 聲音', k, e));
    const play = (node, b, v, { rate = 1, loop = false, cut = 0 } = {}) => { const x = ac.createBufferSource(), g = gain(v); x.buffer = b; x.playbackRate.value = rate; x.loop = loop; if (cut) chain(x, filter('lowpass', cut), g, node); else chain(x, g, node); x.start(0, loop ? Math.random() * b.duration : 0); return { x, g }; };
    // 兩道車聲：低頻的滾動、高頻的風與輪軌，錄音載好以後以錄音為主；加速減速時有馬達聲
    const voices = [0, 1].map(() => { const s = gain(1), w = pan(), g = gain(0), body = filter('lowpass', 200), hiss = filter('bandpass', 1500, .5), hg = gain(0), idle = gain(0); chain(noise(pink), body, g, s); chain(noise(buf), hiss, hg, s); chain(noise(pink, .7), filter('bandpass', 170, 3), idle, s); chain(s, w, out); w.connect(room); const real = filter('lowpass', 600, .5), rg = gain(0), mg = gain(0), mf = filter('bandpass', 900, .8), o = [1, 2.004].map((k, i) => { const x = ac.createOscillator(); x.type = i ? 'triangle' : 'sawtooth'; x.frequency.value = 500 * k; x.connect(mf); x.start(); return x; }); chain(real, rg, s); chain(mf, mg, s); return { s, w, g, body, hiss, hg, idle, real, rg, mg, mf, o, key: null, n: 0, v: 0, a: 0 }; });
    const hit = (node, at, f, v, d) => { const s = ac.createBufferSource(), g = gain(0); s.buffer = pink; s.playbackRate.value = .9; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(.0005, at + d); chain(s, filter('lowpass', f, 1.2), g, node); s.start(at, Math.random() * 5, d + .05); };
    const tone = (node, at, f, v, d, type = 'sine') => { const o = ac.createOscillator(), g = gain(0); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .012); g.gain.exponentialRampToValueAtTime(.0004, at + d); chain(o, g, node); o.start(at); o.stop(at + d + .05); };
    const puff = (node, at, f, v, d, q = .7) => { const x = ac.createBufferSource(), g = gain(0); x.buffer = buf; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + d * .12); g.gain.exponentialRampToValueAtTime(.0004, at + d); chain(x, filter('bandpass', f, q), g, node); x.start(at, Math.random() * 4, d + .05); };
    // 車門：滑軌聲，到底輕輕一聲
    const slide = (node, at, v, close) => { puff(node, at, 760, .05 * v, 1.5, 1.1); puff(node, at + .1, 2100, .016 * v, 1.2, 1.4); hit(node, at + 1.35, close ? 240 : 320, .3 * v, .16); };
    const faint = (d, up) => (1 - .74 * up) / (1 + (d / 13) ** 1.45); // 站廳裡聽到的車聲悶悶的
    // 真車聲音（見 train-sound.js）：最近的兩班裡挑一班，那款車有真車錄音就交給它，聽的人在車外。別的車照舊。
    // 一直量它有沒有出聲，真的有才把那班車原本的聲音收掉；還在下載、換車、快轉、壞掉的時候，就是原本的聲音
    const ear = { heard: ac.createAnalyser(), cut: filter('lowpass', 800, .5), g: gain(0), mix: gain(0), w: pan(), key: null, on: null, unit: null, train: null, live: 0, from: 0 }, wave = new Float32Array(ear.heard.fftSize);
    // 引擎原本的大小要補幾 dB，跟原本的車聲才差不多大（逐車量過）：[時速五十五以上, 停著與開關門]，中間照車速接起來。第三個數是高頻留多少：機車拉的車，煞車洩氣在車外太尖
    const FOREST = [-3, -7, 3000], LOUD = {
      'thsr-700t': [11, 4], 'tymc-commuter': [10, -1], 'tymc-express': [9.5, -2], bt370: [6, 2], val256: [7, 1], y100: [8, -4], sanying: [10.5, -4], 'tmrt-green': [9, -1], 'danhai-lrt': [7, 2], 'ankeng-lrt': [7, 2], 'klrt-urbos3': [8, 2], 'klrt-citadis': [8, 2],
      temu1000: [9.5, -1], temu2000: [10, -1], dr1000: [7.5, -2.5], dr3100: [7, -2], 'e200-chukuang': [6, -4.5, 3000], 'alishan-dl': FOREST, 'alishan-fusen': FOREST, 'alishan-xuyue': FOREST,
    };
    chain(ear.heard, ear.cut, ear.g, ear.mix, ear.w, out); ear.w.connect(room); let kit = null, open = false;
    function listen(t, dt, me, order, env, from) {
      if (kit === false || !open && !ear.key) return;
      if (!kit) { kit = {}; import('./train-sound.js').then(m => { kit = m; }, e => console.warn('[月台] 真車聲音', e)); }
      // 聽的是比較大聲的那一班：旁邊停著一班，正在通過的那班優先，開遠了再換回來。差得夠多才換，不會換來換去
      const ok = o => o && open && !env.fast && kit.hasSound?.(env.unit(o.c.key)), loud = o => faint(o.d, 0) * (.03 + clamp(o.c.v / 25) ** 1.5), mine = order.find(o => o.c.key === ear.key);
      let best = order.reduce((a, b) => loud(b) > loud(a) ? b : a, order[0]); if (mine && loud(mine) * 1.6 > loud(best)) best = mine; if (!ok(best)) best = null;
      if (ear.key && !(best && best === mine)) { ear.bye ??= t; if (t > ear.bye + .5) { ear.train.feed(null); ear.key = null; } } else ear.bye = null;
      if (!ear.key) { // 還沒輪到的也先下載好，車到眼前才不會換聲音
        const o = best || order.find(ok), unit = o && env.unit(o.c.key);
        if (unit && unit !== ear.unit) { ear.train?.stop(); ear.unit = unit; ear.train = kit.trainSound({ unit, ctx: ac, out: ear.heard, cover(on) { if (!on) ear.from = ac.currentTime + 1; }, outside: true }); }
        if (best) Object.assign(ear, { key: best.c.key, bye: null, from: t, v: best.c.v, a: 0, saw: best.c.v, odd: [t, best.c.s], doors: 'closed', fed: 0 });
      }
      // live：最近一次有出聲；from：最近一次沒出聲。連續出聲半秒多才放出來；車速忽然跳掉時引擎會停 0.2 秒再接回，那一下不算沒出聲
      ear.heard.getFloatTimeDomainData(wave); if (wave.some(x => Math.abs(x) > 1e-4)) ear.live = t; const mute = t > ear.live + .35; if (mute) ear.from = t;
      ear.on = ear.key && !ear.bye && !mute && t > ear.from + .6 ? ear.key : null; to(ear.mix.gain, ear.on ? 1 : 0, .15);
      const o = order.find(o => o.c.key === ear.key); if (!o) return;
      const { c, d } = o, far = faint(d, me.up), ds = clamp(me.s, c.a, c.b) - me.s, side = c.lat - me.lat, left = env.left(c.key), was = ear.doors;
      // 車速與加速度：地圖給的位置有點抖，直接相減會讓馬達一直開開關關，所以濾過。
      // 車子剛出現、畫面卡一下、車子跳一段的時候，場景算的車速會衝高，一秒多才回來。這時先照原本的走，0.3 秒後看它實際走了多遠，真的變了才跟上，剩下的差距慢慢補
      if (dt > 0) {
        const k = Math.exp(-dt / .3), r = c.v - (ear.v += ear.a * dt), [when, where] = ear.odd || [], since = t - when, v = Math.abs(c.s - where) / since;
        if (Math.abs(r) < (.6 + ear.v / 40) / (ear.odd ? 3 : 1)) { ear.odd = null; ear.v += (1 - k * k) * r; ear.a = clamp(ear.a + (1 - k) ** 2 * r / dt, -2, 2); }
        else if (!ear.odd || c.v > ear.saw + .5) ear.odd = [t, c.s];
        else if (since > 1.5) ear.v += clamp(r, -3 * dt, 3 * dt);
        else if (since > .3 && Math.abs(v - ear.v) > 1 + ear.v / 8) { ear.v = v; ear.a = 0; }
        ear.saw = c.v;
      }
      // 關門聲送出 3 秒後鎖上，畫面上的門在開車前 1.5 秒關好。關好了也不改口，不然會多一聲司機台上的關門燈
      ear.doors = c.open < .02 ? was === 'closing' ? was : 'closed' : left < 4.5 || c.open < .98 && (was === 'open' || was === 'closing') ? 'closing' : c.open < .98 ? 'opening' : 'open';
      if (t > ear.fed + .03) { ear.fed = t; ear.train.feed({ v: Math.max(0, ear.v), a: ear.a, doors: ear.doors }); }
      // 輪子集中在車廂兩頭，一節一節經過面前時大小聲跟著起伏，聽得出一列車有多長
      const L = c.len / Math.max(1, Math.round(c.len / (p.sys === 'thsr_sched' ? 25 : 20))), beat = .45 * Math.cos((me.s + ds - c.a) / L * 2 * Math.PI) * clamp(c.v / 3) * Math.min(1, 5 / (3 + Math.abs(side)));
      const [run, still, top = 12000] = LOUD[ear.unit] || [8, 0], dB = still + (run - still) * clamp((ear.v - 1) / 14) ** .6 - kit.CARS[ear.unit].dB;
      to(ear.w.pan, from(ds, side), .06); to(ear.cut.frequency, (800 + top * far ** 1.7) * (1 + beat), .04); to(ear.g.gain, 10 ** (dB / 20) * faint(d, 0) ** .8 * (1 - .8 * me.up) * (1 + beat), .04);
    }
    // 月台上的說話聲，聽得到有人在講話，聽不出內容
    const talk = [[430, 2.2], [640, 2.6], [980, 3]].map(([f, q], i) => { const g = gain(0), x = pan(), fl = filter('bandpass', f, q); chain(noise(pink, 1 + i * .1), fl, g, x, out); x.connect(room); x.pan.value = (i - 1) * .5; return { g, f, fl, at: 0 }; }), feet = [0, 1, 2, 3].map(() => { const x = pan(); x.connect(out); x.connect(room); return x; }); let foot = 0;
    const air = gain(0), wind = gain(0); if (metro) { chain(noise(pink, .7), filter('bandpass', 240, 1.6), air, out); to(air.gain, under ? .05 : .02, 2); } else chain(noise(pink), filter('bandpass', 420, 3), wind, out);
    const told = new Set(); let bird = 3, cricket = 0, doors = new Map(), step = 0;
    return {
      ac, set(on) { open = on; to(out.gain, on ? .9 : 0, on ? .9 : .12); if (on && ac.state !== 'running') ac.resume().catch(() => {}); },
      wake() { if (ac.state !== 'running') ac.resume().catch(() => {}); },
      // 場景開好才知道是地下站還是高架站
      place(kind) { if (p.sound || !kind) return; if (kind === 2) { under = true; echo(); to(low.gain, .03, 1); to(lowcut.frequency, 180); if (metro) to(air.gain, .05, 2); } else if (kind === 1) { to(low.gain, .042, 1); to(lowcut.frequency, 260); } },
      // 快門：兩下短促的機械聲
      click() { const t = ac.currentTime; hit(out, t, 2400, .22, .035); puff(out, t, 4200, .1, .03); hit(out, t + .085, 1500, .2, .05); puff(out, t + .085, 3000, .07, .05); },
      stop() { ear.train?.stop(); to(out.gain, 0, .12); setTimeout(() => ac.close().catch(() => {}), 700); },
      // me：人在哪、面向哪；list：每班車離人多遠、多快
      frame(dt, me, list, env) {
        if (ac.state !== 'running') return;
        const t = ac.currentTime, yaw = (me.yaw + me.turn) * Math.PI / 180, night = env.night, from = (ds, side) => clamp(Math.sin(Math.atan2(ds * me.way, -side * me.way) - yaw) * .85, -1, 1); // 面向本線為 0
        if (files.roar) for (const v of voices) if (!v.on) { v.on = files.roar; play(v.real, files.roar, 1, { loop: true, rate: 1 }); }
        if (!metro) to(wind.gain, .03 * (.4 + .6 * Math.sin(t * .19) * Math.sin(t * .083 + 1)) ** 2, 1);
        // 走動的人有腳步聲，跟畫面上的腳同一拍；聊天的人越多，說話聲越明顯
        let near = 0; for (const f of env.folk || []) { if ((f.lv || 0) !== me.lv) continue; const c = f.P.clip, ds = f.s - me.s, side = me.out * f.j - me.out * me.j, d = Math.hypot(ds, side); if (f.inside) continue; if (d < 22) near += (/talk/.test(f.P.name) ? 1 : .12) / (1 + d / 5); if (!c?.stride || d > 13) { f.beat = null; continue; } const n = Math.floor(f.P.t / c.dur * 2); if (f.beat != null && n !== f.beat) { const x = feet[foot = (foot + 1) % 4], v = .055 / (1 + (d / 3) ** 1.6); x.pan.setValueAtTime(from(ds, side), t); hit(x, t, 900, v, .06); puff(x, t, 2600, v * .16, .05); } f.beat = n; }
        for (const m of talk) if (t > m.at) { m.at = t + .09 + Math.random() * .16; to(m.g.gain, Math.min(.05, near * (metro ? .035 : .02)) * (Math.random() < .25 ? .1 : .4 + Math.random() * .6), .05); to(m.fl.frequency, m.f * (.85 + Math.random() * .35), .06); }
        // 進站前的提示音
        for (const n of env.next || []) { const k = n.key + (n.own ? '' : '-'), when = metro ? 22 : 50; if (!env.fast && n.in > 10 && n.in < when && !told.has(k)) { told.add(k); if (told.size > 60) told.clear(); if (metro) [659.3, 880, 740, 987.8].forEach((f, i) => { tone(room, t + i * .3, f, .05, 1.4); tone(out, t + i * .3, f, .018, 1.1); }); else [784, 622.3].forEach((f, i) => { tone(room, t + i * .62, f, .07, 1.8); tone(out, t + i * .62, f, .02, 1.5); }); } }
        for (const w of sea) { const h = .5 + .5 * Math.sin(t * w.f * 6.283 + w.ph + .8 * Math.sin(t * .031 * 6.283)); to(w.g.gain, w.k * (.22 + .78 * h * h), .3); to(w.s.pan, clamp(Math.sin((p.side || 0) * Math.PI / 180 - yaw) * .65, -1, 1), .2); }
        if (!under) { to(rain.gain, .11 * env.rain, .8); to(roof.gain, .2 * env.rain, .8); }
        if (!under && !env.rain && (bird -= dt) < 0 && !night) { bird = 5 + Math.random() * 14; const s = pan(); s.pan.value = Math.random() * 1.6 - .8; s.connect(out); const f = 2600 + Math.random() * 1500; for (let i = 0, n = 2 + Math.random() * 4 | 0; i < n; i++) tone(s, t + i * (.11 + Math.random() * .08), f * (1 + .12 * Math.sin(i * 2)), .008 + Math.random() * .009, .1); }
        if (!under && night && !env.rain && (cricket -= dt) < 0) { cricket = .55 + Math.random() * .5; const s = pan(); s.pan.value = Math.sin(t * .2) * .7; s.connect(out); for (let i = 0; i < 4; i++) tone(s, t + i * .045, p.sound === 'sea' ? 4300 : 3900, .0055, .05); }
        const pace = Math.floor(me.step / .72); if (pace !== step) { step = pace; if (me.pace > .3) hit(out, t, 620, .05, .07); }
        const order = list.map(c => ({ c, d: Math.hypot(clamp(me.s, c.a, c.b) - me.s, 3 + Math.abs(c.lat - me.lat)) })).sort((a, b) => a.d - b.d).slice(0, 2);
        for (const v of voices) if (v.key && !order.some(o => o.c.key === v.key)) { v.key = null; for (const g of [v.g, v.hg, v.idle, v.rg, v.mg]) to(g.gain, 0, .3); if (v.go) { to(v.go.g.gain, 0, .5); v.go.x.stop(t + 3); v.go = null; } }
        try { listen(t, dt, me, order, env, from); } catch (e) { console.warn('[月台] 真車聲音', e); kit = false; ear.on = null; ear.train?.stop(); }
        for (const v of voices) to(v.s.gain, v.key && v.key === ear.on ? 0 : 1, .15);
        for (const { c, d } of order) {
          let v = voices.find(x => x.key === c.key); if (!v) { v = voices.find(x => !x.key); if (!v) continue; v.key = c.key; v.n = null; v.off = 0; }
          const speed = Math.min(c.v, 40), power = clamp(speed / 26) ** .95, far = faint(d, me.up);
          const ds = clamp(me.s, c.a, c.b) - me.s, side = c.lat - me.lat, real = v.on ? .3 : 1;
          to(v.w.pan, from(ds, side), .06);
          to(v.g.gain, 1.1 * power * far * real); to(v.body.frequency, 130 + speed * 17 * (.35 + .65 * far)); to(v.hg.gain, .34 * power * far * far * real); to(v.hiss.frequency, 900 + speed * 45);
          to(v.rg.gain, (metro ? 3.7 : 2.7) * power * far ** 1.05); to(v.real.frequency, 260 + 5200 * power * far ** 1.4);
          // 馬達：起步與煞車時跟著車速升降，滑行時幾乎沒有
          if (v.n === null) { v.v = c.v; v.a = 0; } else if (dt > 0) v.a += ((c.v - v.v) / dt - v.a) * Math.min(1, dt * 2.5);
          const kmh = Math.min(c.v, 90) * 3.6, sing = kmh < 9 ? 520 : kmh < 26 ? 190 + kmh * 24 : kmh < 48 ? 90 + kmh * 15 : kmh * 9.5; for (const [i, o] of v.o.entries()) to(o.frequency, sing * (i ? 2.004 : 1), .05); to(v.mf.frequency, 380 + sing * 1.15, .08); to(v.mg.gain, c.v > .15 && !env.fast ? (metro ? .017 : .012) * clamp(Math.abs(v.a) / .55) * clamp(kmh / 7) * far : 0, .16);
          if (!env.fast && d < 45) { // 停妥時洩氣，起步放自錄的發車聲
            if (v.v >= .12 && c.v < .12) { puff(v.s, t + .15, 3400, .11 * far, 1.1, .5); hit(v.s, t, 200, .22 * far, .22); }
            if (v.v < .12 && c.v >= .12) { puff(v.s, t, 2900, .07 * far, .6, .5); if (files.depart) v.go = play(v.s, files.depart, 0, { cut: 2600 }); }
          }
          if (v.go) { to(v.go.g.gain, 2.4 * far, .2); if (c.v < .05) { to(v.go.g.gain, 0, .2); v.go.x.stop(t + 1); v.go = null; } }
          if (files.horn && !env.fast && c.v > 14 && !told.has('h' + c.key)) { const off = Math.min(Math.abs(c.a - me.s), Math.abs(c.b - me.s)); if (off < 330 && off > 90 && v.off > off) { told.add('h' + c.key); play(v.w, files.horn, .34); } v.off = off; }
          v.v = c.v;
          to(v.idle.gain, d < 40 ? .16 * far * (1 - power) : 0, .5);
          // 每節車廂前後各一組輪子，經過人面前的接縫
          const L = c.len / Math.max(1, Math.round(c.len / 20)), n = Math.floor((me.s - c.a) / L * 2);
          if (v.n != null && n !== v.n && c.v > 1.5 && me.s > c.a - 1 && me.s < c.b + 1) { const g = Math.min(.5, .16 + power * .5) * Math.min(1, 5 / (3 + Math.abs(side))), gap = clamp(2.2 / c.v, .05, .5); hit(v.s, t, 360, g, .1); hit(v.s, t + gap, 300, g * .8, .1); }
          v.n = n;
          const was = doors.get(c.key) || 0; if (d < 60 && !env.fast) { const k = Math.min(1, far * 1.5); if (c.open > .02 && was <= .02) { slide(v.s, t, k); if (metro) slide(v.s, t + .25, k * .7); tone(v.s, t, 988, .04 * k, .7); tone(v.s, t + .32, 784, .04 * k, .9); } if (c.open < .98 && was >= .98) { for (let i = 0; i < 5; i++) tone(v.s, t + i * .24, 1320, .024 * k, .13); slide(v.s, t + .1, k, true); if (metro) slide(v.s, t + .4, k * .7, true); } }
          doors.set(c.key, c.open);
        }
        if (doors.size > 40) doors = new Map();
      }
    };
  }

  // ── 介面 ──
  let drove = !window.RIDE_APP && typeof RIDE_DROVE !== 'undefined' && RIDE_DROVE && (RIDE_LINK || RIDE_LITE);   // 從開列車下車走過來的，回過地圖就算結束
  const icon = { drive: '<path d="M12 20v-8M8.5 20h7"/><rect x="8.5" y="4" width="7" height="8" rx="3"/><path d="M4.5 7.5v5M4.5 7.5 3 9.2M4.5 7.5 6 9.2M19.5 12.5v-5M19.5 12.5 18 10.8M19.5 12.5l1.5-1.7"/>', swap: '<path d="M4 8.5h14M14.5 5l3.5 3.5-3.5 3.5M20 15.5H6M9.5 12L6 15.5 9.5 19"/>', link: '<path d="M7 17 17 7M9 7h8v8"/>', hall: '<path d="M3 19.5h4.5L17 8h4M9.5 19.5l8-9.5"/><path d="M6 11V4.5M3.2 7.2L6 4.4l2.8 2.8"/>', deck: '<path d="M3 19.5h4.5L17 8h4M9.5 19.5l8-9.5"/><path d="M6 4v6.5M3.2 7.8L6 10.6l2.8-2.8"/>', up: '<path d="M12 4.2v0M9.5 21v-6l-1.5-2V8.8a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2V13l-1.5 2v6"/><circle cx="12" cy="3.6" r="1.7"/>', sit: '<circle cx="9" cy="4" r="1.7"/><path d="M8 8v6h6.5l1.5 6M8 10.5h5M5 9v8h6M5 17v4"/>', skip: '<path d="M5 6l7 6-7 6zM13 6l7 6-7 6z"/>', on: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>', off: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>', back: '<path d="M9 4.5L3.5 7v13L9 17.5l6 2.5 5.5-2.5v-13L15 7zM9 4.5v13M15 7v13"/>',
    zen: '<circle cx="12" cy="12" r="8" stroke-dasharray="3.2 3.1"/>', third: '<circle cx="12" cy="7" r="2.6"/><path d="M7.5 19v-3.5a4.5 4.5 0 0 1 9 0V19M3.5 8V4.5H7M20.5 8V4.5H17"/>', first: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.7"/>', shot: '<path d="M3.5 8h4l1.6-2.5h5.8L16.5 8h4v11h-17z"/><circle cx="12" cy="13" r="3.4"/>', who: '<circle cx="9" cy="8" r="2.6"/><path d="M4 19v-2.5a5 5 0 0 1 8.4-3.7M14 17.5h6.5M18 15l2.5 2.5L18 20"/>', exit: '<path d="M6 6l12 12M18 6L6 18"/>' };
  const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${icon[k]}</svg>`;
  const css = document.createElement('style');
  css.textContent = `
  .sr-go{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;min-height:44px;margin:2px 0 10px;border-radius:8px;border:1.5px solid var(--line);background:var(--bg-stage);color:var(--navy);font:inherit;font-weight:850;font-size:calc(13.5px * var(--uis,1));letter-spacing:.04em;cursor:pointer}
  .sr-go:hover{border-color:var(--navy)}.sr-go:focus-visible{outline:3px solid var(--red);outline-offset:2px}.sr-go svg{width:20px;height:20px;flex:none}
  .sr-line{display:flex;flex-wrap:wrap;align-items:center;gap:12px 10px;margin-top:6px}.board .stnMeta .sr-line .mapLink{margin:0 auto 0 0}
  .sr-set{display:flex;flex-wrap:wrap;align-items:center;gap:24px 7px;color:var(--navy);font-weight:800;font-size:calc(12px * var(--uis,1))}
  .sr-line .sr-go{position:relative;width:auto;min-height:30px;margin:-6px 0;padding:2px 11px;gap:5px;border-radius:99px;font-size:calc(12.5px * var(--uis,1))}.sr-line .sr-go::before{content:'';position:absolute;inset:-7px -2px -11px}.sr-line .sr-go svg{width:17px;height:17px}
  #seatRide{position:fixed;inset:0;z-index:2147480000;background:#0d1b28;color:#14293b;opacity:0;transition:opacity .35s;font:600 15px/1.35 system-ui,"PingFang TC","Noto Sans TC",sans-serif;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
  #seatRide.in{opacity:1}
  #seatPick{position:fixed;inset:0;z-index:2147479500;display:flex;flex-direction:column;align-items:center;justify-content:safe center;gap:10px;padding:calc(var(--sa-t) + 16px) calc(var(--sa-r) + 16px) calc(var(--sa-b) + 16px) calc(var(--sa-l) + 16px);background:#0d1b28;color:#fffdf6;font-family:system-ui,"PingFang TC","Noto Sans TC",sans-serif;overflow:auto}
  #seatPick p{margin:4px 0 0;max-width:320px;text-wrap:balance;font-size:14px;line-height:1.6;text-align:center;color:#d5dde2}#seatPick button>span{flex:none}#seatPick small{margin-left:auto;font-size:13px;font-weight:600;color:#4a5c69;text-align:right}
  #seatPick button>span.directions{flex:1;min-width:0;overflow-wrap:anywhere}#seatPick .directions small{display:block;margin-top:3px;text-align:left}
  #seatPick.over,#seatPick.tour{background:rgba(13,27,40,.9);cursor:default}#seatPick.over{z-index:9}
  #seatPick b{font-size:26px;font-weight:900}#seatPick>span{margin-bottom:8px;font-size:15px}#seatPick button{display:flex;align-items:center;gap:12px;width:min(300px,100%);min-height:52px;padding:8px 16px;border:0;border-radius:12px;background:#fffdf6;color:#14293b;font:700 16px/1.3 inherit;font-family:inherit;text-align:left;cursor:pointer}
  #seatPick i{flex:none;min-width:34px;padding:5px 6px;border-radius:7px;background:var(--c);color:#fff;font:800 14px/1 system-ui,sans-serif;text-align:center}#seatPick .off{width:auto;margin-top:8px;min-height:44px;background:transparent;color:#fffdf6;border:1.5px solid rgba(255,253,246,.5)}#seatPick :focus-visible{outline:3px solid #f3b83f;outline-offset:2px}
  @media(max-height:480px){#seatPick{gap:6px;padding-block:10px}#seatPick b{font-size:20px}#seatPick>span{margin-bottom:2px}#seatPick button{min-height:44px;padding-block:5px}#seatPick p{margin:0;max-width:none}#seatPick .off{margin-top:2px}}
  #seatRide iframe{position:absolute;inset:0;width:100%;height:100%;border:0;opacity:0;transition:opacity 1.1s;pointer-events:none}
  #seatRide.live iframe{opacity:1}#seatRide.live iframe.cut{opacity:0}#seatRide.hosted{z-index:2147480001;transition:opacity .35s,background-color 1.1s}#seatRide.hosted.live{background-color:transparent}
  /* 上下車：月台與車廂直接疊過去。thru 是正在跨過車門，介面先收起來；under 是還在車上，月台在底下備著 */
  #seatRide.thru :is(.plate,.foot,.side,.cam,.wait),#seatRide.under :is(.plate,.foot,.side,.cam,.wait){opacity:0!important;visibility:hidden!important;pointer-events:none!important;transition:opacity .25s,visibility .25s}
  #seatRide.under{z-index:2147479999;opacity:1;transition:none;pointer-events:none}#seatRide.under iframe,#seatRide.swift iframe{transition:none}
  #seatRide.thru .touch{pointer-events:none}#seatRide .slow{position:absolute;left:50%;bottom:calc(var(--sa-b) + 28px);transform:translateX(-50%);padding:9px 16px;border-radius:12px;background:rgba(12,27,39,.72);color:#fff;font-size:14px;opacity:0;transition:opacity .3s;pointer-events:none}#seatRide .slow.on{opacity:1}
  #seatRide .still{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;animation:srPush 9s cubic-bezier(.2,.6,.3,1) forwards;transition:opacity .3s}#seatRide .still.calm{animation:none}@keyframes srPush{to{transform:scale(1.09)}}
  #srOff{position:absolute;left:50%;top:62px;min-height:44px;padding:0 16px;border-radius:999px;border:2px solid #fffdf6;background:#c8372d;color:#fff;font:700 15px/1 system-ui,"PingFang TC","Noto Sans TC",sans-serif;white-space:nowrap;cursor:pointer;opacity:0;transition:opacity .3s;pointer-events:none}#en1Ride.show #srOff.set{opacity:1;pointer-events:auto}#srOff[hidden]{display:none}#srOff[aria-pressed=true]{background:#fffdf6;color:#a92c23}#srOff:focus-visible{outline:3px solid #f3b83f}
  #seatRide .touch{position:absolute;inset:0;touch-action:none;cursor:grab;outline-offset:-4px}#seatRide .touch.drag{cursor:grabbing}
  #seatRide .plate{position:absolute;left:calc(var(--sa-l) + 14px);top:calc(var(--sa-t) + 14px);padding:9px 14px 10px;border-radius:6px;background:#fffdf6;border-bottom:5px solid var(--c,#c8372d);box-shadow:0 3px 12px rgba(0,0,0,.22)}
  #seatRide .plate b{display:block;font-size:21px;font-weight:900;letter-spacing:.14em;margin-right:-.14em}
  #seatRide:lang(en) .plate b,#seatRide:lang(ko) .plate b{letter-spacing:.02em}
  #seatRide .plate .clock{display:block;font-size:14px;font-variant-numeric:tabular-nums;color:#4a5c69}
  #seatRide .plate .now{display:none;margin-top:6px;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #c9d4db;background:transparent;color:#a92c23;font:inherit;font-size:14px;font-weight:800;cursor:pointer}
  #seatRide.sim .plate .now{display:block}
  #seatRide .foot{position:absolute;left:50%;bottom:calc(var(--sa-b) + 16px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:10px;width:max-content;max-width:calc(100vw - 20px);pointer-events:none}
  #seatRide .foot>*{pointer-events:auto}
  #seatRide .line{display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap;justify-content:center;min-height:44px;box-sizing:border-box;padding:10px 18px;border:0;border-radius:22px;background:rgba(12,27,39,.72);color:#fff;font:inherit;cursor:pointer;text-align:center;transition:background .6s;font-variant-numeric:tabular-nums}
  #seatRide .line small{width:0;min-width:100%;font-size:13px;color:#c5d2da}#seatRide .line i{font-style:normal;color:#c5d2da;font-size:13px}#seatRide .line b{font-size:17px;font-weight:800}
  #seatRide .ride{min-height:48px;max-width:100%;padding:8px 24px;border:0;border-radius:24px;background:#c8372d;color:#fff;font:inherit;font-size:17px;font-weight:850;letter-spacing:.04em;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.3)}#seatRide .ride[hidden]{display:none}#seatRide .ride:hover{background:#b22f26}#seatRide .ride.over{min-height:44px;padding:6px 20px;background:#fffdf6;color:#14293b;font-size:15px}#seatRide .ride.over:hover{background:#eef1ec}
  #seatRide.quiet .line{background:rgba(12,27,39,.42)}
  #seatRide .tools{display:flex;gap:2px;padding:4px;border-radius:16px;background:#fffdf6;box-shadow:0 4px 16px rgba(0,0,0,.24)}
  #seatRide .tools button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-width:74px;min-height:56px;padding:4px 6px;border:0;border-radius:12px;background:transparent;color:#14293b;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
  #seatRide .tools button:hover{background:#eef1ec}#seatRide .tools button[disabled]{opacity:.45;cursor:default}#seatRide .tools svg{width:22px;height:22px}#seatRide .tools [hidden]{display:none}
  #seatRide .plate,#seatRide .tools,#seatRide .ride.over,#seatRide .tip{transition:opacity .7s,visibility .7s}
  #seatRide.quiet .plate,#seatRide.quiet .tools,#seatRide.quiet .ride.over:not(.due),#seatRide .tip:not(.on),#seatRide:not(.live) .foot,#seatRide:not(.live) .plate{opacity:0;visibility:hidden;pointer-events:none}
  #seatRide .tip{padding:9px 16px;border-radius:12px;background:rgba(12,27,39,.72);color:#fff;font-size:14px;text-align:center;text-wrap:balance;max-width:min(420px,calc(100vw - 40px));pointer-events:none}
  #seatRide .ring{position:absolute;width:34px;height:15px;margin:-7px 0 0 -17px;border:2.5px solid #fff;border-radius:50%;pointer-events:none;animation:srRing .75s ease-out forwards}
  @keyframes srRing{from{transform:scale(.4);opacity:.95}to{transform:scale(1.7);opacity:0}}
  #seatRide .wait{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);min-width:min(280px,80vw);padding:18px 24px;border-radius:14px;background:#fffdf6;text-align:center;transition:opacity .4s,visibility .4s}
  #seatRide .wait b{display:block;font-size:21px;font-weight:900;letter-spacing:.12em}#seatRide .wait span{display:block;margin:4px 0 12px;font-size:14px;color:#4a5c69}
  #seatRide .wait .bar{height:4px;border-radius:4px;background:#dfe6ea;overflow:hidden}#seatRide .wait .bar i{display:block;height:100%;width:30%;background:#c8372d;animation:srBar 1.2s ease-in-out infinite}
  @keyframes srBar{0%{transform:translateX(-100%)}100%{transform:translateX(340%)}}
  #seatRide .wait button{margin-top:14px;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid #c9d4db;background:transparent;color:inherit;font:inherit;font-size:14px;cursor:pointer}
  #seatRide.live .wait{opacity:0;visibility:hidden}
  /* App 從車站面板開進來時先畫了自己的小卡，這張照它的樣子畫，換過來看不出是兩張 */
  #seatRide.app .wait{box-sizing:border-box;width:280px;padding:18px 20px 8px;border-radius:10px;border:1.5px solid var(--line);background:var(--paper);color:var(--ink-strong);box-shadow:0 2px 0 var(--line)}
  #seatRide.app .wait b{display:none}#seatRide.app .wait span{margin:14px 0 0;font-size:17px;font-weight:900;color:inherit}
  #seatRide.app .wait .bar{position:absolute;left:50%;top:18px;width:20px;height:20px;margin-left:-10px;box-sizing:border-box;border:2.5px solid var(--gold);border-right-color:transparent;border-radius:50%;background:none;animation:srSpin .9s linear infinite}#seatRide.app .wait .bar i{display:none}
  #seatRide.app .wait span{padding-top:20px}#seatRide.app .wait button{margin-top:14px;border:0;font-weight:800;color:var(--navy)}
  @keyframes srSpin{to{transform:rotate(1turn)}}
  #seatRide .touch{outline:none}#seatRide button:focus-visible,#seatRide.kbd .touch:focus{outline:3px solid #f3b83f}
  #seatRide .side{position:absolute;right:calc(var(--sa-r) + 14px);top:calc(var(--sa-t) + 14px);display:flex;flex-direction:row-reverse;gap:2px;padding:4px;border-radius:16px;background:#fffdf6;box-shadow:0 4px 16px rgba(0,0,0,.24)}
  #seatRide .side button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-width:58px;min-height:52px;padding:3px 5px;border:0;border-radius:12px;background:transparent;color:#14293b;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
  #seatRide .side [hidden]{display:none}#seatRide .side button:hover{background:#eef1ec}#seatRide .side svg{width:21px;height:21px}
  #seatRide .side{transition:opacity .7s,visibility .7s}#seatRide.quiet .side,#seatRide:not(.live) .side{opacity:0;visibility:hidden;pointer-events:none}
  /* 拍照 */
  #seatRide.photo :is(.plate,.foot,.side),#seatRide:not(.photo) .cam,#seatRide:not(.third) .cam .me{display:none}
  #seatRide .cam{position:absolute;left:50%;bottom:calc(var(--sa-b) + 14px);transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:12px;width:max-content;max-width:calc(100vw - 16px);pointer-events:none}#seatRide .cam button{pointer-events:auto}
  #seatRide .opts{display:flex;gap:6px}#seatRide .opts button{min-width:48px;min-height:44px;padding:0 13px;border:0;border-radius:22px;background:rgba(12,27,39,.72);color:#fff;font:inherit;font-size:14px;font-weight:700;white-space:nowrap;cursor:pointer;font-variant-numeric:tabular-nums}#seatRide .opts button[aria-pressed=true]{background:#fffdf6;color:#14293b}
  #seatRide .row{display:grid;grid-template-columns:84px 76px 84px;align-items:center;justify-items:center;gap:18px}
  #seatRide .row button:not(.snap){display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;width:84px;min-height:56px;padding:4px;border:0;border-radius:14px;background:rgba(12,27,39,.72);color:#fff;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}#seatRide .row svg{width:22px;height:22px}
  #seatRide .snap{width:76px;height:76px;padding:5px;border:4px solid #fff;border-radius:50%;background:rgba(12,27,39,.3);box-shadow:0 2px 12px rgba(0,0,0,.35);cursor:pointer}#seatRide .snap i{display:block;width:100%;height:100%;border-radius:50%;background:#fff;transition:transform .1s}#seatRide .snap:active i,#seatRide .snap[disabled] i{transform:scale(.86)}
  #seatRide .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}#seatRide .flash.on{animation:srFlash .38s ease-out}@keyframes srFlash{from{opacity:.85}to{opacity:0}}
  #seatRide .print{position:absolute;inset:0;display:none;align-items:center;justify-content:center;padding:calc(var(--sa-t) + 12px) calc(var(--sa-r) + 12px) calc(var(--sa-b) + 12px) calc(var(--sa-l) + 12px);background:rgba(8,18,27,.78)}#seatRide .print.on{display:flex}
  #seatRide .sheet{display:flex;flex-direction:column;align-items:center;gap:10px;max-width:100%;padding:10px;border-radius:12px;background:#fffdf6;box-shadow:0 12px 40px rgba(0,0,0,.4);animation:srPrint .32s ease-out}@keyframes srPrint{from{transform:translateY(16px);opacity:0}}
  #seatRide .sheet canvas{display:block;max-width:min(100%,1100px);max-height:calc(100dvh - var(--sa-t) - var(--sa-b) - 160px);border-radius:5px}
  #seatRide .acts{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;width:100%}#seatRide .acts button{display:flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:0 18px;border:1px solid #c9d4db;border-radius:23px;background:transparent;color:#14293b;font:inherit;font-size:14.5px;font-weight:800;cursor:pointer}#seatRide .acts .main{border-color:#c8372d;background:#c8372d;color:#fff}
  #seatRide .acts [role=switch]{border-color:transparent;padding:0 8px}#seatRide .acts [role=switch] i{position:relative;width:38px;height:22px;border-radius:11px;background:#b9c5cc;transition:background .2s}#seatRide .acts [role=switch] i::after{content:"";position:absolute;left:3px;top:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .2s}#seatRide .acts [aria-checked=true] i{background:#1b4a86}#seatRide .acts [aria-checked=true] i::after{transform:translateX(16px)}
  /* 換造型 */
  #seatRide.fit :is(.plate,.foot,.side,.cam),#seatRide:not(.fit) .fitting{display:none}
  #seatRide .fitting{position:absolute;left:50%;bottom:calc(var(--sa-b) + 12px);transform:translateX(-50%);width:min(660px,calc(100vw - var(--sa-l) - var(--sa-r) - 16px));box-sizing:border-box;padding:8px;border-radius:16px;background:#fffdf6;box-shadow:0 4px 20px rgba(0,0,0,.3)}
  #seatRide .tabs{display:flex;align-items:center;gap:2px}#seatRide .tabs>div{display:flex;flex:1;gap:2px;min-width:0;overflow-x:auto;scrollbar-width:none}
  #seatRide .tabs button{flex:none;min-width:46px;min-height:44.5px;padding:0 9px;border:0;border-radius:12px;background:transparent;color:#14293b;font:inherit;font-size:14.5px;font-weight:700;white-space:nowrap;cursor:pointer}#seatRide .tabs [aria-selected=true]{background:#14293b;color:#fffdf6}#seatRide .tabs [data-do=fitted]{color:#a92c23;font-weight:850}#seatRide .fitting button:focus-visible{outline-offset:-3px}
  #seatRide .pick{display:flex;flex-wrap:wrap;align-content:center;justify-content:center;gap:4px;height:136px;margin-top:6px;outline-offset:-3px}
  #seatRide .pick.people{display:grid;grid-template-rows:repeat(2,66px);grid-auto-flow:column;grid-auto-columns:minmax(60px,1fr);justify-content:start;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:thin}
  #seatRide .pick button{position:relative;box-sizing:border-box;border:0;background:transparent;color:#14293b;font:inherit;font-size:13.5px;font-weight:700;cursor:pointer;padding:0;border-radius:14px}
  #seatRide .people button{overflow:hidden;background:#e4eae7}#seatRide .people i{position:absolute;left:50%;bottom:0;width:56px;height:60px;margin-left:-28px;background:url(./ride/runtime/modules/people/real/faces.webp) 0 0/560px 120px}
  #seatRide .pick:not(.people) button{width:46px;height:46px}#seatRide .pick:not(.people) button i{position:absolute;inset:6px;border-radius:50%;background:var(--v);box-shadow:inset 0 0 0 1px rgba(20,41,59,.22)}#seatRide .pick:not(.people) .own{width:auto;min-width:58px;padding:0 12px}
  #seatRide .pick [aria-checked=true]{box-shadow:inset 0 0 0 3px #14293b}#seatRide .pick:not(.people) [aria-checked=true]{border-radius:23px}#seatRide .pick p{align-self:center;margin:0;padding:0 16px;font-size:14.5px;text-align:center}
  @media(max-width:480px){#seatRide .side{flex-direction:column}#seatRide .tabs button{min-width:44.5px;padding:0 7px;font-size:14px}#seatRide .opts button{padding:0 11px;font-size:13.5px}}
  @media(max-width:420px){#seatRide .tools button{min-width:0;width:calc((100vw - 38px)/var(--n,4))}#seatRide.hall .tools{--n:5}#seatRide.hall .tools button{padding:4px 2px;font-size:12px}#seatRide .line{padding:9px 14px}}
  @media(max-width:374px){#seatRide.hall .tools button{font-size:11px;letter-spacing:-.4px}}
  @media(max-height:430px){#seatRide .fitting{bottom:calc(var(--sa-b) + 6px);padding:6px}#seatRide .pick{height:58px;margin-top:2px;flex-wrap:nowrap;justify-content:safe center;overflow-x:auto}#seatRide .pick.people{grid-template-rows:56px}#seatRide .foot,#seatRide .cam{bottom:calc(var(--sa-b) + 8px);gap:6px}#seatRide .tools button{flex-direction:row;min-height:44px}#seatRide .snap{width:62px;height:62px}#seatRide .sheet{flex-direction:row}#seatRide .sheet canvas{max-width:calc(100vw - var(--sa-l) - var(--sa-r) - 230px);max-height:calc(100dvh - var(--sa-t) - var(--sa-b) - 50px)}#seatRide .acts{flex-direction:column;width:auto}}
  /* 放空（網站與 App 共用）：只留站名牌與下一班車，抬到放空那一排上面；閒置就全收 */
  body.ambient #seatRide :is(.tools,.side,.tip,.ride){display:none!important}
  body.ambient #seatRide .foot{bottom:calc(var(--zen-lift,96px) + 14px)}
  body.ambient #seatRide .line{transition:opacity .45s,visibility .45s,background .6s}
  body.ambient #seatRide.quiet .line{opacity:0;visibility:hidden}
  @media(prefers-reduced-motion:reduce){#seatRide,#seatRide iframe,#seatRide *{transition-duration:.01s!important}#seatRide .bar i{animation-duration:4s!important}}`;
  document.head.append(css);

  const tick0 = window.tick;
  window.tick = function (now) { if (cur?.live && !cur.under) return; return tick0(now); }; // 人在月台上時地圖停畫

  // off：從車上下來。under 是車還沒停，先在底下備著；pic 是手機用的，車門口那張畫面先留著，等 clear() 把車廂收掉才載月台
  // to：從同一站的另一座月台走過來，時刻接著走；want 是要去搭的那一班，停著的時候下方就寫它
  function open(id, off = null, to = null) {
    const own = PLACES[id], turn = off?.turn || to?.turn, p = off?.stay ? off.stay.p : own && turn && !own.url.endsWith(turn) ? turned(own, turn) : own; if (cur || !p || !state.ready || !off && document.querySelector('#en1Ride.on')) return false;
    if (off === null && window.RideTransport?.platform?.(id, p.sys, station(p.name, p.sys) + '\n' + T('load'), null, to)) return true;
    const el = document.createElement('div'), title = station(p.name, p.sys);
    const card = !!window.RIDE_APP && !off; el.classList.toggle('app', card);
    el.id = 'seatRide'; el.lang = document.documentElement.lang; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', T('seat', { s: title }));
    const host = off?.stay?.frame || small() && !off?.under && window.RideTransport?.host?.(); // 手機：場景放在列車視角的外框裡，這一層只有字和按鈕。上車後同一頁接著開
    el.innerHTML = `${host ? '' : `<iframe title="${T('seat', { s: title })}" tabindex="-1" aria-hidden="true" allow="autoplay"></iframe>`}<div class="touch" tabindex="0" role="application" aria-label="${T('view')}"></div>
      <div class="plate"><b></b><span class="clock"></span><button type="button" class="now">${T('now')}</button></div>
      <div class="foot"><div class="tip" role="status">${T('tip')}</div><div class="tools"><button type="button" data-do="pose"></button><button type="button" data-do="hall" hidden></button><button type="button" data-do="view"></button><button type="button" data-do="photo">${svg('shot')}<span>${T('shot')}</span></button><button type="button" data-do="skip">${svg('skip')}<span>${T('skip')}</span></button></div><button type="button" class="ride" data-do="board" hidden></button><button type="button" class="ride over" data-do="cross" hidden></button><button type="button" class="line"></button></div>
      <div class="side"><button type="button" data-do="back">${svg('back')}<span>${T('back')}</span></button>${drove ? `<button type="button" data-do="drive">${svg('drive')}<span>${T('drive')}</span></button>` : ''}<button type="button" data-do="swap" hidden>${svg('swap')}<span>${T('swap')}</span></button><button type="button" data-do="sound"></button><button type="button" data-do="link">${svg('link')}<span>${T('link')}</span></button><button type="button" data-do="who">${svg('who')}<span>${T('who')}</span></button><button type="button" data-do="zen">${svg('zen')}<span>${T('zen')}</span></button></div>
      <div class="cam"><div class="tip" role="status">${T('aim')}</div><div class="opts"><button type="button" data-do="lens"></button><button type="button" data-do="gesture" class="me"></button><button type="button" data-do="face" class="me">${T('face')}</button><button type="button" data-do="who" class="me">${T('who')}</button></div>
        <div class="row"><button type="button" data-do="exit">${svg('exit')}<span>${T('exit')}</span></button><button type="button" data-do="snap" class="snap" aria-label="${T('snap')}"><i></i></button><button type="button" data-do="view"></button></div></div>
      <div class="fitting" role="dialog" aria-label="${T('who')}"><div class="tabs"><div role="tablist">${['person', ...Object.keys(WEAR)].map(k => `<button type="button" role="tab" data-do="tab" data-tab="${k}">${T(k)}</button>`).join('')}</div><button type="button" data-do="fitted">${T('done')}</button></div><div class="pick" role="radiogroup"></div></div>
      <div class="flash"></div>
      <div class="print" role="dialog" aria-label="${T('photo', { s: title })}"><div class="sheet"><canvas role="img" aria-label="${T('photo', { s: title })}"></canvas><div class="acts"><button type="button" data-do="plate" role="switch"><i></i><span>${T('plate')}</span></button><button type="button" data-do="again">${T('again')}</button><button type="button" data-do="save" class="main"></button></div></div></div>
      <div class="wait"><b></b><span>${T('load')}</span><div class="bar"><i></i></div><button type="button" data-do="back">${T(card ? 'cancel' : 'back')}</button></div>`;
    if (host) { host.title = T('seat', { s: title }); host.tabIndex = -1; host.setAttribute('aria-hidden', 'true'); el.classList.add('hosted'); }
    const $ = s => el.querySelector(s), frame = host || $('iframe'), touch = $('.touch'), ln = p.line && lineOf(p);
    if (window.RIDE_APP && !RIDE_APP.zen) $('[data-do=zen]').remove(); // 舊版 App 沒有放空的那一排按鈕
    if (window.RIDE_APP && !navigator.share) $('[data-do=link]').remove(); // Android App 沒有系統的分享選單
    $('.plate b').textContent = $('.wait b').textContent = title; if (ln) el.style.setProperty('--c', ln.color); else el.style.setProperty('--c', '#1b4a86');
    const rec = cur = { id, p, el, frame, live: false, ahead: to?.ahead || 0, want: to?.want, lag: 0, shift: 0, jump: null, under: !!off?.under, courses: new Map(), tracks: new Map(), hits: new Map(), next: [], riding: off?.train, sim0: state.simSec, real0: performance.now(), focus: document.activeElement, seen: performance.now() };
    // 地圖的時刻照走。地圖停畫期間，待避與誤點也要逐秒推進，回去時才接得上
    rec.sim = () => rec.sim0 + (performance.now() - rec.real0) / 1000;
    const advance = () => {
      let sec = day(rec.sim());
      if (state.mode === 'sched' && state.trains && typeof _blockSim !== 'undefined') {
        let dt = _blockSim == null ? 0 : near(sec - _blockSim); // 地圖收到乘客回報時會把它清掉，下一次要重新接上，不然前後車從此不再重排
        if (dt > 8) { if (state.clockAtNow) { alignLiveClock(sec); return; } rec.sim0 -= dt; sec = _blockSim; dt = 0; }
        while (dt > 1) { state.simSec = day(_blockSim + 1); updateBlockHolds(); dt -= 1; }
        state.simSec = sec; updateBlockHolds();
      } else state.simSec = sec;
    };
    const world = () => { try { return frame.contentWindow; } catch { return null; } };
    // 給真車聲音用：這班車是哪一款、還有幾秒開車（不在站上的回空）。台鐵看那班車的車身與行車資料，車身還沒蓋好就先不知道；其他系統一條線一款，機捷另有直達車。
    // 沒有自己車身的專車借莒光號的來畫，場景不標車型（label 是空的）；當中只有藍皮算同一款，其餘沒有錄音
    const BODY = { e200: 'e200-chukuang', e1000: 'pp-e1000' };
    const unitOf = key => { const w = world(), L = w.RideSeat.trains, c = (L.pool || L.state?.map)?.get(key), id = c?.model?.id; return !L.pool ? (c?.label || c?.run.named === 'blue-train') && (BODY[id] || id) : id === 'airportexpress' ? 'tymc-express' : w.core90.trip.fleet39?.id; };
    const leftOf = key => { const L = world().RideSeat.trains; if (L.pool) return L.pool.get(key)?.left; const b = L.state?.bodies?.find(b => b.key === key), o = b && L.feed.others().find(o => o.run.no === key); if (!o || o.hold) return; const sec = o.sec + b.shift, i = b.run.t.findIndex(t => t > sec); if (i > 0 && Math.abs(b.run.c[i] - b.run.c[i - 1]) < .5) return b.run.t[i] - sec; };
    const pos = spotOf(p);
    const feed = p.sys === 'tra_sched' ? window.RideFeed?.open(null, { ...pos, keep: off?.train }) : null;
    const list = () => { const was = cur; cur = rec; try { return (feed ? rail : p.row ? coach : metro)(p, rec.ahead - rec.lag); } finally { cur = was; } }; // 上車以後 cur 已經放掉，這裡還要再用一會兒
    rec.look = () => rec.next[0];

    // ── 上車：走進開著的車門，換到那班車的列車視角 ──
    const takes = h => !!h && !!window.RideTransport?.takes?.(h.train || h.ln);
    // 快轉過的時刻沒有即時資料：捷運換成班表上最接近的同方向那一班，台鐵扣掉現在的誤點，車才會還停在這一站
    function berth(key) {
      const h = rec.hits.get(key), now = at(); if (!takes(h)) return null;
      if (Math.abs(rec.ahead) <= 1 && !(h.tr && (rec.lag || !window.RideTransport.berthed(h, day(now), p.name)))) return { ...h, sec: null };
      if (h.train) return { ...h, sec: now - liveDelaySec(h.train) };
      if (h.tr) return { ln: h.ln, tr: h.tr, sec: now, end: now + h.left - 2 };
      let best = null;
      for (const tr0 of h.ln._tt || []) {
        const c = timetable(h.ln, freqThroughTrip(h.ln, tr0)), x = c.step === h.step && c.calls.find(x => wrap(h.ln, x.i) === h.here); if (!x || c.dest === h.here) continue;
        const off = Math.abs(near(day(x.arr) - day(now - h.since))) + (c.dest === h.dest ? 0 : 240); if (!best || off < best.off) best = { off, tr: tr0, sec: x.arr + clamp(h.since, 0, Math.max(0, x.dep - x.arr - 2)), end: x.dep - 2 };
      }
      return best && best.off < 900 ? { ln: h.ln, ...best } : null;
    }
    // 列車視角補的停靠時段跟月台上看到的差幾秒到幾十秒，所以找離這一刻最近、車已經停妥的時刻。班表沒留停靠秒數的班次就接在開車前、車剛進站的位置
    // 要先把時鐘跳過去、這一班改照表定走（plan）再找：快轉到還沒到的時刻，地圖一樣會套即時誤點，月台上的車卻照表定進站
    const plan = b => { if (b.tr) state.rideReplayStops = b.tr; };
    function settle({ ln, tr, sec, end }) {
      const on = s => window.RideTransport.berthed({ ln, tr }, day(s), p.name);
      for (let d = 0; d < 150; d++) { if (on(sec + d)) return sec + d; if (on(sec - d)) { while (on(sec - d - 1)) d++; return sec - d; } }
      return end;
    }
    // 車還沒進站、人也沒在走動的時候，先在背後把那班車的車廂備好（要一兩秒，會頓一下）。連兩班都沒上車就不再先備，等按了上車才備
    // 手機的記憶體放不下兩個場景，不先備
    let kept = null, idle = 0, busy9 = null, keptAt = 0; // busy9：還在備的那班車與開始備的時間。keptAt：剛走出車門時 keptAt、fitAt 會設在幾秒後：先讓人站穩，再備下一班
    const hitOf = b => b.train ? { train: b.train } : b.tr ? { ln: b.ln, tr: b.tr } : { ln: b.ln, core: true, systemId: b.systemId, vehicleId: b.vehicleId };
    function prepare(now) {
      const R = window.RideTransport, S = seat(), on = S?.boarding; if (rec.gone || rec.jump || !S || !R?.stage || small() || !on && now - keptAt < 1000) return; keptAt = now;
      const n = on ? rec.next.find(n => n.key === on) : R.roomy() && rec.next.find(n => n.stop && !n.ends && !n.away && n.dep > 6 && n.in < 90 && takes(rec.hits.get(n.key)));
      if (!n) { if (kept) { R.stage(null); kept = null; idle++; } return; }
      if (kept !== n.key && !on && (idle > 1 || n.in > 12 && (S.walking || down))) return;
      const b = berth(n.key), got = b && R.stage(hitOf(b), b.sec, { at: p.name, now: !!on }); busy9 = got !== 'loading' ? null : busy9?.key === n.key ? busy9 : { key: n.key, t: now }; if (!got) return;
      if (kept && kept !== n.key) idle++; kept = n.key;
    }
    // 車已經開著門在等，車廂卻還在備：備車廂的那一兩秒會頓，等備好了才給「上車」，走過去才順。快開了或等太久就不等
    const soon = n => busy9?.key === n.key && n.dep > 20 && performance.now() - busy9.t < 8000;
    // 月台這一頁的車廂也先換成下一班的車款（要重蓋一次，會頓一下，挑人站著不動的時候做）
    let fitAt = 0; const fit = key => { const tr = rec.hits.get(key)?.train, R = tr && window.S21Rail; return seat()?.cabin?.fit(key, R?.line(tr), R?.legs?.(tr)); };
    function suit(now) {
      const S = seat(); if (rec.gone || rec.jump || !S?.cabin || S.boarding || S.walking || down || now - fitAt < 1000) return; fitAt = now;
      const n = rec.next.find(n => n.stop && !n.ends && n.dep > 2 && n.in < 120 && takes(rec.hits.get(n.key))); if (n) fit(n.key);
    }
    // 月台上的時間停在這一刻：跨進車門時才發現車廂還沒備好、車卻要關門了，或時鐘已經交給車上
    function freeze() { if (rec.still) return; send(performance.now(), 0); rec.still = true; rec.froze = performance.now(); }
    // 手機直接上車：畫面暗一下，人就站在車廂裡了
    async function board9(S) {
      const nap = ms => new Promise(r => setTimeout(r, ms)); frame.style.transition = 'opacity .13s'; frame.classList.add('cut'); await nap(140);
      if (!S.me.aboard) S.arrive(); for (let i = 0; i < 60 && S.cabin.phase === 'show'; i++) await nap(16);
      S.cabin.land(); await nap(90); frame.classList.remove('cut'); await nap(140); frame.style.transition = '';
    }
    // straight：不走過去，從現在的畫面直接疊到車廂裡
    async function ride(key, straight = false) {
      if (rec.gone) { rec.straight ||= straight; return; } if (cur !== rec) return;
      const b = berth(key), R = window.RideTransport, S = seat(); if (!b) return close();
      rec.gone = true; rec.key = key; rec.straight = straight; send(performance.now(), 1); R.unlock(); keys.clear(); hold(); el.classList.add('thru'); el.style.zIndex = 2147480001; // 蓋住地圖上「正在進入列車視角」的提示
      const wait = Object.assign(document.createElement('div'), { className: 'slow', textContent: T('boarding') }); wait.setAttribute('role', 'status'); el.append(wait); const slow = setTimeout(() => wait.classList.add('on'), straight ? 1600 : 9000);
      if (straight && host) freeze(); // 手機直接上車也留在同一頁：車先停著等
      if (!straight || host) await fit(key); if (cur !== rec) return;
      const on = host && R.adopt(frame, hitOf(b), b.sec, p.name, b.sec == null ? 0 : rec.ahead).then(ok => ok && S.onward(key)); let same = null; // 手機：下一站間現在就開始備，人走進車廂時車子等著開
      let landed = false; const there = () => landed || rec.straight || !!seat()?.me.aboard || rec.back, eye = { fov: S.me.fov, ms: straight ? 1100 : 1700 }, nap = ms => new Promise(r => setTimeout(r, ms)); let pic = null, veil = null;
      const door = { eye, carry: !straight && !small() && !!S.cabin?.enter(key, S.me.path?.at(-1)?.[0] ?? S.me.s), gate: async f => {
        if (door.spot) f.contentWindow.RideWalk?.put(door.spot); // 手機換一頁載車廂：還是站在剛才走進去的地方
        const wait = () => { door.carry = false; try { const W = f.contentWindow.RideWindow, b = W.berth(); W.walk({ side: b?.side || f.contentWindow.core90.trip.style.to.side || 1, way: 1, ...eye, hold: true }); } catch {} }; // 接不上：照舊先站在門口，等一下直接疊過去
        if (door.carry) { veil = rec.veil = curtain(f); if (!rec.straight && !rec.back && S.cabin.attach(f.contentWindow)) veil.hide(); else { veil = null; S.cabin.unlink(); wait(); } }
        for (let i = 0; i < (veil ? 400 : 80) && !there(); i++) await nap(30);
        if (veil && !S.me.aboard) { veil.show(); veil = null; S.cabin.unlink(); wait(); await nap(60); }
        for (let i = 0; veil && i < 80 && S.cabin.phase === 'show' && !rec.back; i++) await nap(16);
      } };
      if (small()) { // 手機：走到門口的那張畫面留著，月台收掉以後才載車廂
        // 走進車廂站定以後才留住畫面：等一下車廂那一頁載好，接的是同一個位置、同一個方向
        const inside = (!straight || !!host) && !!S.cabin?.enter(key, S.me.path?.at(-1)?.[0] ?? S.me.s); if (inside) { door.eye = null; door.spot = S.cabin.spot; }
        while (!there() && cur === rec) await nap(50);
        if (host && inside && rec.straight && !rec.back && cur === rec) await board9(S);
        for (let i = 0; inside && i < 300 && S.cabin.phase !== 'ride' && !rec.back && cur === rec; i++) await nap(16);
        landed = true; if (on && inside && S.cabin.phase === 'ride' && !rec.back && cur === rec) { const late = setTimeout(freeze, 60); if (await Promise.race([on, nap(9000)]) && S.cabin.phase === 'ride' && !S.cabin.moved && !rec.back && cur === rec) same = frame; clearTimeout(late); } // 還沒交代完就先讓車停著等
        if (!same) { pic = rec.back ? null : await still(world()); if (cur !== rec) return; if (inside) pic?.classList.add('calm'); if (pic) { touch.before(pic); await nap(60); } freeze(); if (host) { el.classList.remove('live'); R.unhost(frame); } else frame.src = 'about:blank';
          Object.assign(el.style, { transition: 'none', opacity: .985 }); } // 完全蓋住的話，底下的車廂要到淡開那一刻才第一次畫，會停一下、整段淡化就沒了；留一點點透明，讓它先畫好
      }
      if (b.sec != null) {
        if (b.tr) rec.from = at(); freeze(); const from = state.simSec; setSimSec(day(b.sec)); if (b.tr) { plan(b); setSimSec(day(settle(b))); } if (b.train) { const late = liveDelaySec(b.train); if (late) setSimSec(day(b.sec + late)); }
        if (state.mode === 'sched') { // 前後車的占用從跳過去的那一刻重新算，不然下一次推進會把時刻拉回來。一次跳超過五分鐘要整個重排，會卡半秒，所以分段走
          const to = state.simSec; let left = near(to - from);
          while (Math.abs(left) > 240) { left -= Math.sign(left) * 240; state.simSec = rec.sim0 = day(to - left); rec.real0 = performance.now(); restartRideBlocks(); await nap(50); }
          state.simSec = to; restartRideBlocks();
        }
        rec.sim0 = state.simSec; rec.real0 = performance.now(); rec.ahead = 0;
      }
      if (b.train) setFollow(b.train, false, false, { keepNow: true }); else setFreqFollow(hitOf(b)); if (b.sec != null) plan(b);
      for (let i = 0; i < 40 && !R.canEnter() && !rec.back; i++) await nap(100);
      const push = pic && new DOMMatrix(getComputedStyle(pic).transform).a;
      if (same) { door.same = same; if (!S.ride()) { close(); return; } }
      const ok = !rec.back && await R.enter('salon', Object.assign(door, pic && pack(pic), { zoom: push || 1 }));
      clearTimeout(slow); wait.classList.remove('on');
      if (!ok && !rec.back && !small() && cur === rec) { // 沒上成：人還在月台上
        clearFollow(); thaw(); Object.assign(rec, { gone: false, sim0: state.simSec, real0: performance.now() }); el.classList.remove('thru'); el.style.zIndex = ''; wait.remove(); kept = null;
        veil?.show(); seat().cabin?.stop(); const m = seat().me; m.aboard = null; m.path = null; seat().go(m.s, m.j < 1 ? 1.4 : m.j - 1.2); show(); hint($('.foot'), 'miss'); return;
      }
      if (!ok) { veil?.show(); leave(rec); gone(rec); return; }
      if (same) { carrying = rec; rec.stay = () => false; rec.hosted = true; el.remove(); } else if (veil) { el.style.zIndex = 2147479999; carrying = rec; } else { await smooth(); R.door(1); }
      state.t0 = performance.now(); // 地圖停畫了好一陣子，不歸零的話它會把這段時間一次補上，再被車廂拉回來，前後車整個重排兩次
      rec.off(); rec.sound?.stop(); cur = null; if (same) { onboard(); await along(); return; } if (veil) { onboard(); await ferry(veil); return; } rec.live = false; gone(rec, rec.straight ? 420 : 260, small() ? 0 : 2600); onboard();
    }

    // 月台接著走。只有發車時刻的線，月台與車廂各自補停靠時段，同一班車會差幾秒到一分多鐘：上車後月台照自己原本的時刻，不跟著車廂的時鐘跳過去
    function thaw() {
      if (!rec.still) return; rec.slack = (performance.now() - rec.froze) / 1000; rec.still = false;
      if (rec.from != null) { const d = near(day(state.simSec) - day(rec.from)) - rec.slack; rec.lag = Math.abs(d) > 1 ? d : 0; rec.from = null; }
    }
    // 到站也一樣：車廂那邊停妥 since 秒了（還沒到是負的），月台上的同一班車也要停妥這麼久
    const meet = rec.meet = since => {
      const { ln, tr } = off?.hit || {}; if (!tr || feed || p.row || !Number.isFinite(since)) return; let best = null;
      for (const x of timetable(ln, freqThroughTrip(ln, tr)).calls) if (ln.stations[wrap(ln, x.i)]?.name === p.name) { const d = near(day(x.arr) - day(rec.sim())) + since; if (best == null || Math.abs(d) < Math.abs(best)) best = d; }
      rec.lag = Math.abs(best) > 1 && Math.abs(best) < 300 ? -best : 0;
    };
    if (off?.clear) meet(off.since);

    // 手機：同一頁接著開。窗外換成下一站間以前，月台上的人車照走
    async function along() {
      const R = window.RideTransport; let was = performance.now(), tick = 0; thaw();
      while (R.snapshot()?.frame === frame && !R.snapshot().seeking && seat()?.leaving) {
        await new Promise(r => requestAnimationFrame(r)); const now = performance.now(), dt = Math.min(.1, (now - was) / 1000); was = now;
        rec.slack = Math.max(0, (rec.slack || 0) - dt * .3); rec.sim0 = state.simSec - rec.slack; rec.real0 = now; feed?.work(2); if (now - tick > 250) { tick = now; send(now, 1); }
      }
      rec.live = false; carrying = null;
    }
    // 人已經在車廂裡：車廂和窗外繼續由月台這一頁畫，直到車開進兩邊畫面一樣的路段，再把車廂自己的畫面疊上來
    async function ferry(veil) {
      const R = window.RideTransport, S = seat(), on = () => R.snapshot()?.frame === veil.frame; let was = performance.now(), tick = 0;
      thaw();
      while (on() && !R.snapshot().seeking && !S.cabin.clear && S.cabin.on && !rec.again) { // 跳到別站：窗外已經不是這座月台，馬上換回車廂自己的畫面
        await new Promise(r => requestAnimationFrame(r)); const now = performance.now(), dt = Math.min(.1, (now - was) / 1000); was = now;
        rec.slack = Math.max(0, (rec.slack || 0) - dt * .3); rec.sim0 = state.simSec - rec.slack; rec.real0 = now; feed?.work(2); if (now - tick > 250) { tick = now; send(now, 1); }
      }
      if (rec.again) return;
      if (on()) { await veil.open(); try { S.asleep = true; } catch {} } else veil.show();
      S.cabin?.stop(); rec.live = false; carrying = null; if (rec.el.isConnected) gone(rec, on() ? 1 : 280, on() ? 1500 : 0);
    }
    // 在車上、快到站了：換這一頁代畫。車進站、停妥、開門到人走出去都在同一個畫面裡
    rec.pull = async f => {
      const S = seat(), w = f.contentWindow; if (!S?.cabin || !rec.ready || rec.pulled) return false; await S.cabin.like(w); await S.cabin.ready(true); if (cur !== rec) return false; { const k = w.core90; meet(k.t - k.trip.duration); } feed?.look(); send(performance.now(), 1); mine(); if (!rec.own) return false; // 坐的這班車還沒排進來，等一下再試
      rec.pulled = true; rec.awake = true; S.asleep = false; env(performance.now(), true);
      if (!S.cabin.take(w, rec.own)) { S.asleep = true; rec.pulled = rec.awake = false; return false; }
      await smooth(); if (cur !== rec) return false; rec.veil = curtain(f); await rec.veil.close(); return true;
    };
    // 坐的這班車在月台上是哪一輛
    const mine = () => { const same = h => off.train ? h.train === off.train : h.tr ? h.tr === off.hit?.tr : h.vehicleId === off.hit?.vehicleId; const key = [...rec.hits].find(([, h]) => same(h))?.[0]; if (key && seat()?.trains) seat().trains.aboard = key; if (key && seat()?.trains?.madeOf(key)) { rec.own = key; if (seat().cabin.on) seat().cabin.key = key; } };
    // 車門開了：從座位旁走出去。回傳 false 就照原本的方式換
    rec.walkOut = async leave => {
      const S = seat(), nap = ms => new Promise(r => setTimeout(r, ms)); for (let i = 0; i < 60 && cur === rec; i++) { send(performance.now(), 1); mine(); if (S.cabin.docked && S.trains.list.find(c => c.key === S.cabin.key)?.open > .6) break; await nap(50); }
      if (cur !== rec) return true; if (!S.cabin.docked || !S.cabin.gate || !S.trains.list.find(c => c.key === S.cabin.key)) return false;
      return emerge(leave);
    };
    const emerge = async leave => {
      const S = seat(), nap = ms => new Promise(r => setTimeout(r, ms)); if (!S.alight(S.cabin.key, S.cabin.gate.s) || !S.cabin.leave()) return false;
      rec.veil.fade(); begun(); rec.sound.place?.(S.end.spec?.kind); rec.sound.set(!muted); last = performance.now(); rec.under = false; bye(); el.classList.remove('under'); el.classList.add('thru', 'swift', 'in'); Object.assign(el.style, { zIndex: 2147479999, transition: 'none', opacity: 1 });
      for (let i = 0; i < 400 && S.cabin.phase === 'out' && cur === rec; i++) await nap(30); el.style.zIndex = 2147480001;
      for (let i = 0; i < 40 && S.walking && cur === rec; i++) await nap(50); S.cabin.unlink(); await nap(420); await leave(); rec.veil.show(); // 收掉車廂會頓一下，等人走出來站定了再收
      if (cur !== rec) return true; past(); rec.riding = null; rec.sim0 = state.simSec; rec.real0 = performance.now(); el.classList.remove('thru', 'swift'); Object.assign(el.style, { zIndex: '', transition: '', opacity: '' }); keptAt = fitAt = performance.now() + 6000; modes(); show(7000); return true;
    };
    // 剛上車、車還停著：不坐了，直接走回月台
    rec.stay = () => {
      const S = seat(), c = S?.cabin?.phase === 'ride' && !S.cabin.moved && S.trains.list.find(c => c.key === S.cabin.key); if (!c || !(c.open > .6) || !(S.cabin.car?.door > .6) || leftOf(c.key) < 4.5) return false;
      const at = window.RideTransport.door(); if (at && !at.there && at.since < -5) return true; // 從這站發車、還沒到時間：班表的鐘停在發車那一秒，看車廂那邊倒數幾秒
      const s = window.RideTransport.snapshot(), plain = n => String(n || '').replace(/臺/g, '台'); return !s?.stops.some(x => x.stop && plain(x.name) === plain(p.name) && Math.abs(near(day(x.dep) - day(s.sec)) - 2) < 2.5); // 車廂那邊快開了
    };
    rec.stepOff = async leave => {
      if (!rec.stay()) return false; rec.again = true; carrying = null; cur = rec; rec.on(); Object.assign(rec, { gone: false, key: null, under: false }); requestAnimationFrame(loop); return emerge(leave);
    };

    // ── 送進車窗 ──
    let sentAt = 0, envAt = 0, wasRate = 1;
    // 車廂裡的到站顯示器要寫的：這班車的車次、終點、停靠站，還有離到站、開車幾秒
    function ticket(base, rate) {
      const S = seat(), key = rec.key ?? S.cabin?.key ?? S.boarding, n = key && rec.next.find(n => n.key === key), clock = { sec: base, rate, at: Date.now() }, was = rec.ticket;
      if (!n) { if (!key || was?.key !== key) return rec.ticket = null; const gone = (clock.at - was.at) / 1000 * was.rate; return rec.ticket = { ...was, ...clock, in: was.in - gone, left: was.left - gone }; } // 開走一陣子就不在清單上了，照原來的接著算
      const tr = rec.hits.get(key)?.train, m = rec.calls?.get(key), plain = s => String(s).replace(/臺/g, '台'); let stops, here, run;
      if (tr) { stops = tr.stops.map(s => ({ name: s.name, stop: s.stop !== false, arr: s.arrSec, dep: s.depSec })); here = tr.stops.findIndex(s => plain(s.name) === plain(p.name)); const b = tr.stops.slice(here + 1).find(s => s.stop !== false); run = b && b.arrSec - tr.stops[here].depSec; }
      else if (m) {
        const { ln, c, h } = m, N = ln.stations.length, name = i => ({ name: ln.stations[wrap(ln, i)].name, stop: true }), j = c.calls.indexOf(h), past = []; // 停在起點站等發車的車，前面沒有站：c.from 是 -1 或 N
        if (ln.stations[wrap(ln, c.from)]) { if (!ln.loop && !c.express) for (let i = c.step > 0 ? 0 : N - 1; i !== c.from; i += c.step) past.push(name(i)); past.push(name(c.from)); }
        stops = [...past, ...c.calls.map(x => name(x.i))]; here = past.length + j; run = c.calls[j + 1] && c.calls[j + 1].arr - h.dep;
      }
      return rec.ticket = here >= 0 && stops ? { key, no: tr && n.no, kind: tr && n.kind, to: m ? m.term : n.to, stops, here, run, in: n.seen ?? n.in, left: n.dep, ...clock } : null;
    }
    const at = () => rec.sim() + rec.ahead - rec.lag;
    function send(now, rate) {
      const w = world(); if (!w?.RideSeat || !rec.live || rec.still) return;
      const got = list(), base = at(); rec.next = got.next; w.RideSeat.ticket = ticket(day(base + rec.lag), rate);
      w.RideSeat.rides = new Set(got.next.filter(n => n.stop && !n.ends && n.in < (n.first ? 180 : 3) && takes(rec.hits.get(n.key))).map(n => n.key));
      const roots = w.RideSeat.roots ??= new Map(); for (const n of got.next) if (n.root) roots.set(n.key, n.root); else roots.delete(n.key); // 即時資料換手時，同一個代號可能改成主線的車
      const next = got.next.map(n => ({ ...n, arr: base + (n.seen ?? n.in), dep: base + n.dep }));
      if (feed) { feed.ahead = rec.ahead; const packet = feed.packet(rate, 3), d = packet.at - base; for (const n of next) { n.arr += d; n.dep += d; } w.RideSeat.push({ ...packet, next }); }
      else w.RideSeat.push({ v: 1, at: base, rate, cars: [], runs: {}, next });
      sentAt = now; paint();
    }
    function env(now, jump, rate = 1) {
      const w = world(), wx = window.RideBridge?.weather?.(pos); envAt = now;
      const s = at(), d = new Date(Date.parse(window.RideBridge?.date?.() || new Date().toISOString().slice(0, 10)) + (s >= 86400 ? 864e5 : 0));
      const o = { rate, clock: { date: d.toISOString().slice(0, 10), sec: day(s), jump }, pos }; if (wx) { o.weather = wx; if (jump) o.snap = true; } // 揭開之前就換好天色，不要坐下來才慢慢變陰
      w?.RideEnv?.set(o);
    }

    // ── 畫面上的字 ──
    const say = n => {
      if (!n) return ''; if (n.first && n.in > 6 && n.in < 180) return T('here');
      const x = n.stop ? T(n.in > 25 ? 'arr' : 'soon') : T('pass');
      if (n.in <= 0) return n.stop ? T(n.dep > 6 ? 'here' : 'left') : T('passing');
      return n.in < 45 ? T(n.stop ? 'soon' : 'passing') : T('min', { n: Math.max(1, Math.round(n.in / 60)), x: n.stop ? T(feed || p.row ? 'stop' : 'arr') : x });
    };
    let shown = '', pose = null, quiet = 0;
    // 看得到的那一側優先：面海坐著時，先等海側的車。沿月台方向看時兩側都算
    let floor9; const back = n => { const R = world()?.RideSeat, y = R?.me?.yaw; if (y == null || R.me.lv) return false; const c = Math.cos((y + (R.me.turn || 0)) * Math.PI / 180); return Math.abs(c) > .5 && c > 0 !== !!(R.trains?.over?.(n) ?? n.own); };
    // away：停在別座月台、或開到這站為止的車，搭不了。有別班可搭就不快轉到它
    const ahead = from => rec.next.find(x => x.in > from + (x.first ? 50 : 0) && !x.away && !back(x) && x.in < 5400) || rec.next.find(x => x.in > from && !x.away && x.in < 5400) || rec.next.find(x => x.in > from);
    // 快轉只停在搭得到的車，真的沒有才停在別的車
    const nextUp = from => { const ok = x => x.stop && !x.away && x.in > from + (x.first ? 50 : 0) && x.in < 5400; return rec.next.find(x => ok(x) && !back(x)) || rec.next.find(ok) || ahead(from); };
    function paint() {
      // 紅鈕是哪一班，下方就寫哪一班。看不到的那一層的車不寫
      const S = world()?.RideSeat, on = S?.boarding, open = !S || rec.jump || S.me?.lv || rec.gone ? [] : S.berths || [], can = rec.next.filter(n => open.includes(n.key) && !soon(n)), one = rec.next.find(n => n.key === on) || can.find(n => !back(n)) || can[0], shut = x => x.far && !x.across;
      const s = day(at()), clock = fmtHM(Math.floor(s / 60) * 60), n = one || rec.next.find(x => x.in > -4 && x.in < 40 && !x.away) || rec.next.find(x => x.in > -4 && x.in < 40 && !shut(x)) || rec.next.find(x => x.key === rec.want && x.in <= 0 && x.dep > 0) || rec.next.find(x => x.in <= 0 && x.dep > 0 && !x.far && !back(x)) || rec.next.find(x => (x.far ? x.across : !x.away && back(x)) && x.in <= 0 && x.in > -60 && x.dep > 0) || ahead(0), sim = Math.abs(rec.ahead) > 1;
      el.classList.toggle('sim', sim && !rec.jump);
      const text = clock + (sim ? '　' + T('sim') : ''); if ($('.clock').textContent !== text) $('.clock').textContent = text;
      const e = x => String(x).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
      // 島式月台：上面那班跟著面向換，另一側的下一班寫在第二行
      const over = x => !!(S?.trains?.over?.(x) ?? x.own), m2 = n && S && !S.me?.lv && !n.far && !rec.gone ? rec.next.find(x => x.stop && !x.away && !x.far && x.dep > 0 && x.in < 5400 && over(x) !== over(n)) : null;
      const html = n ? `${n.far ? `<i>${T('other')}</i>` : n.in < 40 && back(n) ? `<i>${T('behind')}</i>` : n.in > 0 ? `<i>${T('next')}</i>` : ''}<b>${fmtHM(Math.floor(day(at() + Math.max(n.in, n.stop ? n.in : 0)) / 60) * 60)}</b><span>${n.kind ? e(n.kind) + ' ' + e(n.no) + '　' : ''}${e(n.loop ? t(n.to) : T('to', { s: station(n.to, p.sys) }))}</span><span>${say(n)}</span>${m2 ? `<small>${T('far')}　${fmtHM(Math.floor(day(at() + Math.max(m2.in, 0)) / 60) * 60)}　${e(m2.loop ? t(m2.to) : T('to', { s: station(m2.to, p.sys) }))}</small>` : ''}` : `<span>${T('none')}</span>`;
      if (html !== shown) $('.line').innerHTML = shown = html;
      const w = world(), up = !w?.RideSeat?.seated; if (up !== pose) { pose = up; $('[data-do=pose]').innerHTML = svg(up ? 'sit' : 'up') + `<span>${T(up ? 'sit' : 'up')}</span>`; }
      const low = w?.RideSeat?.hall ? w.RideSeat.crossing ? 'jump' : w.RideSeat.me.lv ? 'deck' : 'hall' : null; if (low !== floor9) { floor9 = low; const b = $('[data-do=hall]'); b.hidden = low === null; el.classList.toggle('hall', low !== null); b.innerHTML = low === null ? '' : svg(low === 'jump' ? 'skip' : low) + `<span>${T(low)}</span>`; } // 上下樓的路上，同一顆變成「直接到」
      $('[data-do=skip]').disabled = !!rec.jump || !nextUp(45); if (!rec.near && state.stationTransferBySystemName?.size) { rec.near = swaps(id); $('[data-do=swap]').hidden = !rec.near.length; }
      const b = $('[data-do=board]'), words = one ? T(on ? 'aboard' : 'board') + (on ? '' : '　' + (one.loop ? t(one.to) : T('to', { s: station(one.to, p.sys) }))) : '';
      if (b.textContent !== words) { b.textContent = words; if (b.hidden === !!one) b.hidden = !one; } b.dataset.key = one?.key ?? ''; if (one && !on && !cam.on && !rec.told && el.classList.contains('live') && (!$('.foot .tip').classList.contains('on') || performance.now() - rec.shown > 8000)) { rec.told = true; hint($('.foot'), 'hopon'); }
      // 車停在另一座月台：走得到就給一顆鈕。正寫著那一班的時候一直留著，平常跟工具列一起收起來
      const m = one || !S || S.me?.lv || rec.jump || rec.gone ? null : n?.via && n.dep > 12 ? n : rec.next.find(x => x.via && x.dep > 12 && x.in < 5400), c = $('[data-do=cross]'), go = m ? T('cross') + '　' + T('to', { s: station(m.to, p.sys) }) : '';
      if (c.textContent !== go) { c.textContent = go; c.hidden = !m; } c.dataset.via = m?.via || ''; c.dataset.key = m?.key || ''; rec.left = m?.dep; c.classList.toggle('due', !!m && m === n);
    }
    const voice = () => { $('[data-do=sound]').innerHTML = svg(muted ? 'off' : 'on') + `<span>${T(muted ? 'off' : 'on')}</span>`; $('[data-do=sound]').setAttribute('aria-pressed', String(!muted)); };
    const show = (ms = 5200) => { quiet = performance.now() + ms; el.classList.remove('quiet'); if (state.ambient) window.RIDE_APP?.zen?.(); };

    // ── 快轉：時間在幾秒內流過去，停在下一班快到的時候 ──
    function skip() {
      const n = nextUp(45); if (!n || rec.jump) return;
      const go = n.in - (n.first ? 75 : n.stop ? 24 : 20); // 從這站發車的車已經開著門在等，留多一點時間走過去
       rec.jump = { t: performance.now(), from: rec.ahead, go, ms: clamp(2600 + go * 5, 3000, 7000) };
      feed?.look(); show(rec.jump.ms + 3000);
    }
    function real() { if (!rec.ahead) return; rec.ahead = 0; rec.jump = null; feed?.look(); env(performance.now(), true); send(performance.now(), 1); show(); }

    // ── 視角與拍照 ──
    const seat = () => world()?.RideSeat, cam = { on: false, lens: 1, plate: true, busy: false, shot: null, file: null };
    try { cam.plate = localStorage.getItem('railisland:platform-photo-plate') !== '0'; } catch {}
    const keep = (k, v) => { try { localStorage.setItem('railisland:' + k, v); } catch {} };
    function modes() {
      const s = seat(), third = !!s?.view.third, me = s?.me; el.classList.toggle('third', third); el.classList.toggle('photo', cam.on);
      for (const b of el.querySelectorAll('[data-do=view]')) b.innerHTML = svg(third ? 'first' : 'third') + `<span>${T(third ? 'first' : 'third')}</span>`;
      $('[data-do=gesture]').textContent = T(me?.pose || 'nat'); $('[data-do=face]').setAttribute('aria-pressed', String(!!me?.face)); lens();
    }
    const lens = () => { const z = seat()?.view.lens || 1, t = (z < 9.95 && Math.abs(z - Math.round(z)) > .05 ? z.toFixed(1) : Math.round(z)) + '×'; if ($('[data-do=lens]').textContent !== t) $('[data-do=lens]').textContent = t; };
    const hint = (box, key) => { const t = box.querySelector('.tip'); t.textContent = T(key); t.classList.add('on'); clearTimeout(t.gone); t.gone = setTimeout(() => t.classList.remove('on'), 5200); };
    function view() { const s = seat(); if (!s) return; s.third(); modes(); if (s.view.third && !cam.on) hint($('.foot'), 'orbit'); }
    function photo(on = !cam.on) {
      const s = seat(); if (!s || !rec.live || on && rec.jump) return; cam.on = on; s.photo(on); print(null); modes();
      if (on) hint($('.cam'), 'aim'); else show(); (on ? $('.snap') : touch).focus({ preventScroll: true });
    }
    function print(shot) { cam.shot = shot; cam.file = null; $('.print').classList.toggle('on', !!shot); if (shot) { compose(); $('.acts .main').focus({ preventScroll: true }); } }
    async function snap() {
      const s = seat(); if (!s || cam.busy || cam.shot) return; cam.busy = true; $('.snap').disabled = true; let shot = null;
      const s0 = day(at()), date = new Date(Date.parse(window.RideBridge?.date?.() || new Date().toISOString().slice(0, 10)) + (at() >= 86400 ? 864e5 : 0)).toISOString().slice(0, 10).replace(/-/g, '.');
      try {
        await s.shoot(c => { const k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d').drawImage(c, 0, 0); shot = { pic: k, when: `${date}　${fmtHM(Math.floor(s0 / 60) * 60)}`, name: `railisland-${id}-${date.replace(/\./g, '')}-${fmtHM(Math.floor(s0 / 60) * 60).replace(':', '')}.jpg` }; });
        if (cur !== rec) return;
        if (!muted) rec.sound?.click?.(); const f = $('.flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
        setTimeout(() => { if (cur === rec && cam.on) print(shot); }, 260);
      } catch (e) { console.warn('[月台] 拍照', e); hint($('.cam'), 'bad'); }
      finally { cam.busy = false; $('.snap').disabled = false; }
    }
    // 照片：左下角可以放站名牌，右下角固定留小小的出處
    function compose() {
      const { pic, when } = cam.shot, c = $('.sheet canvas'), g = c.getContext('2d'), w = c.width = pic.width, h = c.height = pic.height, u = Math.min(w, h) / 100, face = 'system-ui,"PingFang TC","Noto Sans TC",sans-serif';
      g.drawImage(pic, 0, 0); g.textBaseline = 'alphabetic';
      if (cam.plate) {
        g.font = `900 ${5.6 * u}px ${face}`; const a = g.measureText(title).width; g.font = `600 ${2.7 * u}px ${face}`; const b = g.measureText(when).width, W = Math.max(a, b) + 6.4 * u, H = 14 * u, x = 4 * u, y = h - 4 * u - H;
        g.save(); g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = 2 * u; g.shadowOffsetY = .5 * u; g.fillStyle = '#fffdf6'; g.fillRect(x, y, W, H); g.restore();
        g.fillStyle = el.style.getPropertyValue('--c'); g.fillRect(x, y + H - 1.3 * u, W, 1.3 * u);
        g.textAlign = 'center'; g.fillStyle = '#14293b'; g.font = `900 ${5.6 * u}px ${face}`; g.fillText(title, x + W / 2, y + 6.7 * u); g.fillStyle = '#4a5c69'; g.font = `600 ${2.7 * u}px ${face}`; g.fillText(when, x + W / 2, y + 10.7 * u);
      }
      g.save(); g.textAlign = 'right'; g.font = `600 ${1.9 * u}px ${face}`; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = .9 * u; g.fillStyle = 'rgba(255,255,255,.92)'; g.fillText('railisland.tw　© OpenStreetMap', w - 2.6 * u, h - 2.6 * u); g.restore();
      $('[data-do=plate]').setAttribute('aria-checked', String(cam.plate));
      const shot = cam.shot; cam.file = new Promise((ok, no) => c.toBlob(b => b ? ok(new File([b], shot.name, { type: 'image/jpeg' })) : no(Error('照片存檔')), 'image/jpeg', .93)); cam.file.then(x => { const can = !!window.RIDE_APP || matchMedia('(pointer:coarse)').matches && !!navigator.canShare?.({ files: [x] }); if (cam.shot === shot) { $('[data-do=save]').textContent = T(can ? 'share' : 'save'); cam.can = can; } }, () => {});
    }
    async function save() {
      let file; try { file = await cam.file; } catch { print(null); hint($('.cam'), 'bad'); return; } if (!file) return;
      if (window.RIDE_APP) { const read = new FileReader(); read.onload = () => RIDE_APP.post({ type: 'photo', name: file.name, data: read.result.split(',')[1] }); read.readAsDataURL(file); return; }
      if (cam.can) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2e4);
    }
    const next = (list, x) => list[(list.indexOf(x) + 1) % list.length];
    // ── 換造型：人物、衣服顏色、配件。點了馬上換在身上，關掉回到原本的視角 ──
    const garb = { on: false, tab: 'person' }, lang = Math.max(0, ['zh-TW', 'en', 'ja', 'ko'].indexOf(typeof I18N_LANG === 'undefined' ? 'zh-TW' : I18N_LANG));
    function fitting(on = !garb.on) {
      const s = seat(); if (on === garb.on || !s || on && (!rec.live || rec.jump || rec.gone || s.boarding)) return; garb.on = on; el.classList.toggle('fit', on);
      if (on) { tab(garb.tab); s.fit($('.fitting').offsetHeight / innerHeight + .03); } else { s.fit(0); if (!cam.on) show(); }
      modes(); (on ? $('.tabs [aria-selected=true]') : touch).focus({ preventScroll: true });
    }
    function tab(k) {
      garb.tab = k; for (const b of el.querySelectorAll('[data-tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === k));
      const box = $('.pick'), item = (v, name, on, inside, own) => `<button type="button" role="radio" data-do="put" data-v="${v}" aria-label="${name}" title="${name}" aria-checked="${on}"${own ? ' class="own"' : ''}>${inside}</button>`; box.className = 'pick' + (k === 'person' ? ' people' : ''); box.setAttribute('aria-label', T(k));
      if (k === 'person') { box.innerHTML = CAST.map((id, i) => item(id, T('nth', { n: i + 1 }), id === who, `<i style="background-position:${-56 * (i % 10)}px ${-60 * Math.floor(i / 10)}px"></i>`)).join(''); box.querySelector('[aria-checked=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }
      else if (k === 'glasses' && SPECS.includes(who)) box.innerHTML = `<p>${T('worn')}</p>`;
      else { const none = T(k === 'bag' ? 'none9' : k === 'glasses' || k === 'mask' ? 'bare' : 'own'); box.innerHTML = item('', none, !look[k], none, true) + WEAR[k].map(c => item(c[0], c[1 + lang], look[k] === c[0], `<i style="--v:${c[0]}"></i>`)).join(''); }
    }
    function put(b) {
      const v = b.dataset.v, s = seat(); if (garb.tab === 'person') keep('platform-who', who = v); else { look = { ...look, [garb.tab]: v || undefined }; keep('platform-look', JSON.stringify(look)); }
      if (s) { s.me.who = who; s.me.wear = look; } for (const x of $('.pick').children) x.setAttribute('aria-checked', String(x === b));
    }

    // ── 每格 ──
    let last = performance.now(), stepAt = 0;
    function loop() {
      if (cur !== rec) return;
      requestAnimationFrame(loop);
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      if (!rec.live) return;
      let rate = 1;
      if (rec.jump) {
        const j = rec.jump, k = clamp((now - j.t) / j.ms), f = x => x * x * x * (x * (x * 6 - 15) + 10);
        rec.ahead = j.from + j.go * f(k); rate = 1 + j.go * 30 * k * k * (1 - k) ** 2 / (j.ms / 1000);
        if (k >= 1) { rec.jump = null; keptAt = 0; prepare(now); }
        env(now, false, rate); send(now, rate);
      }
      if (rec.under) { // 人還在車上：時刻跟著車上走，月台先不畫
        if (now - stepAt > 250) { stepAt = now; rec.sim0 = state.simSec; rec.real0 = now; if (rec.awake) send(now, 1); if (rec.pulled) mine(); }
        feed?.work(2); if (rec.awake && now - envAt > 5000) env(now, false); return;
      }
      if (rec.lag && !rec.gone && !el.classList.contains('thru')) rec.lag -= Math.sign(rec.lag) * Math.min(Math.abs(rec.lag), dt * .2); // 慢慢追回地圖的時刻
      if (now - stepAt > 200) { stepAt = now; advance(); }
      feed?.work(rec.jump ? 6 : 2);
      if (now - sentAt > 250) send(now, 1);
      if (now - envAt > 5000 || wasRate !== 1 && rate === 1) env(now, false);
      wasRate = rate;
      const w = world(), me = w?.RideSeat?.me, sky = w?.RideEnv?.look;
      if (keys.size) { const x = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0); if (x) w.RideSeat.look(-x * dt * innerHeight * 1.7, 0); }
      if (me && w.RideSeat.trains) { const e = w.RideSeat.end; rec.sound?.frame(dt, { s: me.s, yaw: me.yaw, turn: me.turn, step: me.step, pace: me.pace, way: e.side, lat: e.side * (e.d + me.j), j: me.j, out: e.side, lv: me.lv, up: w.RideSeat.hall ? Math.min(1, Math.abs(me.y / (w.RideSeat.hall.floor || 5))) : 0 }, w.RideSeat.trains.list, { rain: clamp(w.RideEnv?.state?.wx?.rain ?? w.RideEnv?.look?.rain ?? 0), night: (sky?.tod ?? 12) < 5.6 || (sky?.tod ?? 12) > 18.2, fast: rate > 1.5, next: rec.next, folk: w.RideSeat.folk?.list, unit: unitOf, left: leftOf }); }
      if (rec.gone) { const n = rec.next.find(n => n.key === rec.key); if (n && n.dep - (now - sentAt) / 1000 < 3.6) freeze(); }
      else if (me?.aboard) ride(me.aboard); else if (w?.RideSeat?.boarding) {
        if (!w.RideSeat.berths.includes(w.RideSeat.boarding)) ride(w.RideSeat.boarding, true); // 車門要關了就直接上車
        else if (w.RideSeat.eta < (small() ? 1.8 : 3.4)) ride(w.RideSeat.boarding); // 剩最後幾步：車廂先對好位置，走到門口剛好接上
      }
      prepare(now); suit(now);
      if (garb.on && state.ambient) fitting(false); // 進放空就收掉換造型，不跟下面那排疊在一起
      if (cam.on) lens(); else if (!garb.on && !el.classList.contains('quiet') && now > quiet && !el.querySelector(':is(.tools,.plate,.side) :focus-visible')) { el.classList.add('quiet'); $('.tip').classList.remove('on'); if (state.ambient) window.RIDE_APP?.zen?.(); }
    }

    // ── 手與鍵盤 ──
    const keys = new Set(), hands = new Map(); let down = null, pinch = 0;
    const spread = () => { const [a, b] = hands.values(); return Math.hypot(a.x - b.x, a.y - b.y); };
    const hold = () => { const h = seat()?.hold; if (!h) return; if (rec.gone) { h.fwd = h.side = 0; return; } h.fast = keys.has('ShiftLeft') || keys.has('ShiftRight'); h.fwd = (keys.has('ArrowUp') || keys.has('KeyW') || down?.walk ? 1 : 0) - (keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0); h.side = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); };
    // 直接到：畫面暗一下，人就在那裡了
    function hop() {
      const on = seat()?.boarding; if (on) return ride(on, true);
      if (rec.hop || !seat()?.me.path) return; rec.hop = true; frame.style.transition = 'opacity .13s'; frame.classList.add('cut');
      setTimeout(() => { if (cur !== rec) return; seat()?.arrive(); setTimeout(() => { rec.hop = false; frame.classList.remove('cut'); paint(); }, 70); }, 140);
    }
    // 轉乘：挑一條線，直接站上那座月台，時刻接著走
    async function swap() {
      if (rec.jump || rec.gone || !rec.live || rec.pick) return; const k = await pick(rec.near, rec); if (cur !== rec || rec.gone) return; if (!k) { show(); $('[data-do=swap]').focus({ preventScroll: true }); return; }
      const q = PLACES[k], R = window.RideTransport, ahead = rec.ahead - rec.lag, say = station(q.name, q.sys) + '\n' + T('load');
      if (typeof RIDE_LITE !== 'undefined' && RIDE_LITE && R?.platform?.(k, q.sys, say, null, { ahead, at: day(rec.sim() + ahead) })) return;
      if (!prepared(k)) { $('.foot .tip').textContent = T('load'); $('.foot .tip').classList.add('on'); await until(() => prepared(k) || cur !== rec); if (cur !== rec || rec.gone) return; }
      const focus = rec.focus; leave(rec); R?.stage?.(null); open(k, null, { ahead, at: day(rec.sim() + ahead), clear: gone(rec) }); if (cur) cur.focus = focus;
    }
    const act = { swap, cross() { const { via: turn, key: want } = $('[data-do=cross]').dataset, ahead = rec.ahead - rec.lag, focus = rec.focus; if (!turn || rec.jump || rec.gone) return; leave(rec); window.RideTransport?.stage?.(null); open(id, null, { turn, ahead, want, at: day(rec.sim() + ahead), left: rec.left, clear: gone(rec) }); if (cur) cur.focus = focus; }, board() { const s = seat(), k = $('[data-do=board]').dataset.key; window.RideTransport?.unlock(); if (s?.boarding) hop(); else if (s && k && !s.board(k)) ride(k, true); paint(); }, pose() { const s = world()?.RideSeat; if (s) s.me.path && s.me.goal ? hop() : s.seated ? s.stand() : s.sit(); }, hall() { const s = seat(); if (s?.crossing) hop(); else s?.level(s.me.lv ? 0 : 1); paint(); show(); }, skip, back() { if (!rec.gone || window.RIDE_APP) return close(true); rec.back = true; window.RideTransport.exit(); }, drive() { location.href = './drive/'; }, link() { // 時刻停在現在就不寫，別人看到的是他打開那時的車；快轉過或在模擬時刻才寫
        const t = state.clockAtNow && Math.abs(rec.ahead) <= 1 ? '' : '&t=' + fmtHM(Math.floor(day(at()) / 60) * 60);
        shareLink(PUBLIC_SHARE_BASE + '?platform=' + encodeURIComponent(codeOf(id, p)) + t, T('with', { s: title }), () => hint($('.foot'), 'copied'));
      }, sound() { muted = !muted; try { localStorage.setItem('railisland:platform-muted', muted ? '1' : '0'); } catch {} rec.sound?.set(!muted); voice(); },
      zen: () => { fitting(false); window.ZenMenu?.start('platform'); }, view, photo: () => photo(true), exit: () => photo(false), snap, again: () => { print(null); $('.snap').focus({ preventScroll: true }); }, save,
      plate() { cam.plate = !cam.plate; keep('platform-photo-plate', cam.plate ? '1' : '0'); compose(); },
      who: () => fitting(true), fitted: () => fitting(false), tab: b => tab(b.dataset.tab), put,
      gesture() { const s = seat(); if (s) { s.me.pose = next(POSES, s.me.pose); modes(); } }, face() { const s = seat(); if (s) { s.face(); modes(); } },
      lens() { const s = seat(); if (s) { const z = s.view.lens; s.view.lens = z < 1.95 ? 2 : z < 2.95 ? 3 : 1; lens(); } } };
    touch.addEventListener('pointerdown', e => { if (e.button) return; hands.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (hands.size === 2) { pinch = spread(); if (down) { down.far = down.two = true; down.walk = false; hold(); try { touch.setPointerCapture(e.pointerId); } catch {} } } if (down) return; down = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), far: false }; try { touch.setPointerCapture(e.pointerId); } catch {} seat()?.fling(false); rec.sound?.wake();
      const d = down; d.wait = setTimeout(() => { if (down !== d || d.far || cam.on || garb.on || !rec.live || state.ambient) return; d.walk = true; hold(); $('.tip').classList.remove('on'); }, seat()?.seated ? 600 : 300); }); // 按住不動：一直往眼前的方向走，手指移動就轉向；坐著時按久一點才站起來
    touch.addEventListener('pointermove', e => {
      const f = hands.get(e.pointerId); if (f) { f.x = e.clientX; f.y = e.clientY; }
      if (hands.size === 2) { const d = spread(); if (pinch > 20 && d > 20) seat()?.zoom(d / pinch); pinch = d; if (e.pointerId === down?.id) { down.x = e.clientX; down.y = e.clientY; } return; } // 兩指：遠近
      if (!down) { if (e.pointerType === 'mouse' && !cam.on) show(2600); return; }
      if (e.pointerId !== down.id) return;
      if (!down.far && Math.hypot(e.clientX - down.sx, e.clientY - down.sy) > 7) { down.far = true; touch.classList.add('drag'); $('.tip').classList.remove('on'); }
      if (down.far) seat()?.look(e.clientX - down.x, e.clientY - down.y);
      down.x = e.clientX; down.y = e.clientY;
    });
    const lift = e => {
      hands.delete(e.pointerId); if (!down || e.pointerId !== down.id) return; const d = down; down = null; clearTimeout(d.wait); touch.classList.remove('drag'); if (d.walk) { hold(); return; } if (d.far && !d.two) seat()?.fling(e.type === 'pointerup');
      if (d.far || e.type !== 'pointerup' || performance.now() - d.t > 700) return;
      if (garb.on) return fitting(false); // 點面板外面就關掉
      if (state.ambient) { if (el.classList.contains('quiet')) show(); else quiet = 0; return; } // 放空：點一下只收放按鈕，人坐著不動
      if (!cam.on && seat()?.seated && el.classList.contains('quiet')) { show(); return; } // 坐著、按鈕淡掉的時候：第一下只叫回按鈕，不站起來
      const hit = seat()?.tap(d.x, d.y); if (hit?.board) window.RideTransport?.unlock();
      if (hit) { const r = document.createElement('div'); r.className = 'ring'; r.style.left = d.x + 'px'; r.style.top = d.y + 'px'; el.append(r); setTimeout(() => r.remove(), 800); $('.tip').classList.remove('on'); if (!cam.on) show(3200); }
      else if (cam.on) return;
      else if (el.classList.contains('quiet')) show(); else { quiet = 0; }
    };
    touch.addEventListener('pointerup', lift); touch.addEventListener('pointercancel', lift);
    touch.addEventListener('wheel', e => { e.preventDefault(); if (!e.ctrlKey || seat()?.view.third || cam.on) seat()?.zoom(Math.exp(-clamp(e.deltaY, -120, 120) * (e.ctrlKey ? .01 : .0018))); }, { passive: false });
    touch.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.do) { if (!cam.on) show(); act[b.dataset.do](b); } else if (b.classList.contains('now')) real(); else if (b.classList.contains('line')) el.classList.contains('quiet') ? show(8000) : (quiet = 0); });
    el.addEventListener('focusin', e => { if (e.target.closest('.tools,.plate,.side')) show(); });
    const key = e => {
      if (rec.under || window.ZenMenu?.busy) return; // 還在車上，或上面開著放空選單、播放器
      if (e.type === 'keyup') { keys.delete(e.code); hold(); return; }
      if (rec.pick) { // 正在挑要轉哪條線：焦點留在那一張
        if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); rec.pick(null); }
        if (e.key === 'Tab') { e.preventDefault(); const all = [...el.querySelectorAll('#seatPick button')]; all[(all.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); } else if (e.code === 'Space') e.stopImmediatePropagation();
        return;
      }
      if (rec.gone && e.key !== 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (cam.shot) act.again(); else if (garb.on) fitting(false); else if (cam.on) photo(false); else if (state.ambient && window.ZenMenu) ZenMenu.leave(); else act.back(); return; }
      if (e.key === 'Tab') { // 焦點留在這一層
        const all = [...(cam.shot ? $('.print') : garb.on ? $('.fitting') : el).querySelectorAll('.touch,button')].filter(b => b.offsetParent && getComputedStyle(b).display !== 'none'); show(); const i = all.indexOf(document.activeElement), n = all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]; e.preventDefault(); el.classList.add('kbd'); n?.focus(); return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const b = (e.code === 'Space' || e.code === 'Enter') && e.target.closest?.('#seatRide button');
      if (b) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) b.click(); return; } // 地圖頁也有空白鍵的快捷鍵，所以自己觸發
      if (cam.shot) return; if (garb.on) { e.stopImmediatePropagation(); return; }
      if (e.code === 'KeyV' && !e.repeat) { e.preventDefault(); view(); return; }
      if (e.code === 'KeyP' && !e.repeat) { e.preventDefault(); photo(); return; }
      if (cam.on && (e.code === 'Space' || e.code === 'Enter') && !e.target.closest?.('button')) { e.preventDefault(); if (!e.repeat) snap(); return; }
      if (e.code === 'Space' && !e.target.closest?.('button')) { e.preventDefault(); if (!e.repeat) act.pose(); return; }
      if (/^(Arrow|Key[WASD]|Shift)/.test(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); keys.add(e.code); hold(); rec.sound?.wake(); }
    };
    const blur = () => { keys.clear(); if (down) down.walk = false; hold(); };
    const vis = () => { if (document.hidden) rec.sound?.ac?.suspend().catch(() => {}); else { rec.sound?.wake(); last = performance.now(); } };
    rec.undo = () => cam.shot ? (act.again(), true) : garb.on ? (fitting(false), true) : cam.on ? (photo(false), true) : false; // App 的返回鍵：先收照片、換造型與拍照模式
    rec.on = () => { addEventListener('keydown', key, true); addEventListener('keyup', key, true); addEventListener('blur', blur); document.addEventListener('visibilitychange', vis); }; rec.on();
    rec.off = () => { removeEventListener('keydown', key, true); removeEventListener('keyup', key, true); removeEventListener('blur', blur); document.removeEventListener('visibilitychange', vis); };

    // ── 進場 ──
    const bye = () => { if (!$('.bye')) { const d = Object.assign(document.createElement('div'), { className: 'slow on bye', textContent: T('leaving') }); d.setAttribute('role', 'status'); el.append(d); } }, past = () => $('.bye')?.remove(); // 走出車門那幾秒
    const begun = () => { rec.sound = sound(p); rec.sound.wake(); voice(); touch.focus({ preventScroll: true }); }; if (!off) begun(); else voice();
    if (off?.under) el.classList.add('under'); if (off?.pic) { bye(); el.classList.add('in', 'thru', 'swift'); el.style.transition = 'none'; el.style.zIndex = 2147480001; touch.before(off.pic); }
    document.body.append(el); if (!off) requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('in')));
    const load = () => { frame.src = p.url + '&' + asks(p, id, pos, day(at())); };
    if (off?.stay) off.stay.go = off.stay.enter().then(() => true, e => { console.warn('[月台] 同一頁下車', e); return false; }); else { const clear = off?.clear ? off.clear() : to?.clear; if (clear) clear.then(() => { if (cur === rec) load(); }); else load(); }
    const lost = () => { if (cur !== rec) return; if (off) { rec.failed = true; off.pic?.remove(); past(); el.classList.remove('thru'); if (rec.under) return; } $('.wait span').textContent = T('fail'); $('.wait .bar').hidden = true; rec.failed = true; };
    (async () => {
      let t0 = performance.now(), w;
      feed?.look();
      if (off?.stay) { // 同一頁接著當月台；不成就照原本的重新載入
        const ok = await Promise.race([off.stay.go, new Promise(r => setTimeout(r, 2e4))]);
        if (cur !== rec) return; if (!ok) { console.warn('[月台] 改成重新載入'); off.stay = null; load(); await new Promise(r => setTimeout(r, 200)); t0 = performance.now(); }
      }
      while (!(w = world())?.RideSeat) { if (cur !== rec) return; if (!RideQuality.waiting(w, t0, 6e4) || w?.rideFailed) return lost(); await new Promise(r => setTimeout(r, 80)); }
      // 等場景的時候先把附近的班次備好
      const busy = setInterval(() => feed?.work(8), 40);
      try { if (w.RideSeat.me) Object.assign(w.RideSeat.me, { who, wear: look }); await w.RideSeat.ready; } catch { clearInterval(busy); return lost(); }
      clearInterval(busy); if (cur !== rec) return;
      if (!feed) w.RideSeat.trains.source = () => rec.still || cur !== rec && carrying !== rec ? rec.cars || [] : rec.cars = list().cars;
      Object.assign(w.RideSeat.me, { who, wear: look }); modes();
      if (!off && state.mode === 'sched') updateBlockHolds(); // 全台的股道第一次算要半秒多，趁畫面還蓋著先算，不要卡在走進車門的時候
      // 換月台要重新載入，台鐵多半只停半分鐘：等載入好就會錯過要搭的那班時，從按下去那一刻接著走
      if (to?.want) { const late = near(day(at()) - to.at); if (late > 1 && late < 180 && to.left < late + 20) rec.ahead -= late; }
      rec.live = true; env(performance.now(), true); send(performance.now(), 1);
      for (let i = 0; i < 6; i++) await new Promise(r => requestAnimationFrame(r));
      if (cur !== rec) return;
      el.classList.add('live'); if (off) { w.RideSeat.asleep = rec.under; rec.ready = true; if (!rec.under) step(); return; }
      $('.tip').classList.add('on'); rec.shown = performance.now(); show(7000); rec.sound.place?.(w.RideSeat.end.spec?.kind); rec.sound.set(!muted);
    })();
    // 從車門走出來。同一班車在月台上找得到就從離眼睛最近的那扇門出來
    async function step(land) {
      const S = seat(), nap = ms => new Promise(r => setTimeout(r, ms)), same = h => off.train ? h.train === off.train : h.tr ? h.tr === off.hit?.tr : h.vehicleId === off.hit?.vehicleId;
      rec.awake = true; S.asleep = false; feed?.look(); env(performance.now(), true); let key = null, own = true;
      for (let i = 0; i < 50 && cur === rec; i++) { send(performance.now(), 1); key = [...rec.hits].find(([, h]) => same(h))?.[0]; if (key && S.trains) S.trains.aboard = key; if (key && (S.trains?.doorsAt?.(key) || []).length && S.trains.madeOf(key)?.cars.some(c => c.object.visible) && S.trains.list.find(c => c.key === key)?.open > .5) break; await nap(50); } // 車身剛載好、還沒擺上軌道時，量不到車門在哪
      own = rec.next.find(n => n.key === key)?.own ?? true; if (land) await land(); if (cur !== rec) return;
      if (off.pic && off.look) await fit(key); if (cur !== rec) return;
      const sat = off.pic && off.look && S.cabin?.sit(key, (own ? 1 : -1) * (off.s || 0), off.look, off.since); // 手機：先坐回剛才在車廂裡的位置，換上活的畫面再走出去
      if (!sat) S.alight(key, (own ? 1 : -1) * (off.s || 0)); for (let i = 0; i < 3; i++) await new Promise(r => requestAnimationFrame(r)); if (cur !== rec) return;
      begun(); rec.sound.place?.(S.end.spec?.kind); rec.sound.set(!muted); last = performance.now();
      if (rec.under) { await smooth(); rec.under = false; Object.assign(el.style, { zIndex: 2147480001, transition: 'none', opacity: 0 }); bye(); el.classList.remove('under'); el.classList.add('thru', 'swift'); void el.offsetWidth; const lit = melt(el, 1, 280); el.classList.add('in'); await lit; for (let i = 0; i < 40 && S.walking; i++) await nap(50); await off.leave(); } // 收掉車廂會頓一下，等人走出來站定了再收
      else if (off.pic) { await smooth(); await melt(off.pic, 0, 300); off.pic.remove(); }
      if (sat && cur === rec) { S.alight(key, S.cabin.gate.s); S.cabin.leave(); for (let i = 0; i < 400 && S.cabin.phase === 'out' && cur === rec; i++) await nap(30); S.cabin.unlink(); }
      if (cur !== rec) return; past(); rec.riding = null; rec.sim0 = state.simSec; rec.real0 = performance.now(); el.classList.remove('thru', 'swift'); Object.assign(el.style, { zIndex: '', transition: '', opacity: '' }); keptAt = fitAt = performance.now() + 6000; modes(); show(7000);
    }
    rec.step = step;
    requestAnimationFrame(loop);
    return true;
  }

  // ── 在車上：多一顆「下車」。先按了，到下一站車門開了就走出去；停著的時候按就馬上下車 ──
  // 剛換好場景會頓一兩下，等畫面順了再淡，不然淡到一半的那幾格會被吃掉
  const smooth = async () => { let last = performance.now(), ok = 0; for (let i = 0; i < 24 && ok < 3; i++) { await new Promise(r => requestAnimationFrame(r)); const t = performance.now(); ok = t - last < 40 ? ok + 1 : 0; last = t; } };
  const small = () => matchMedia('(pointer:coarse)').matches || navigator.deviceMemory < 4;
  const spotOf = p => { const { lon, lat } = p.sys === 'tra_sched' ? stnInfo(p.name) : p.row ? state.trackLines.filter(l => l.sys === p.sys).flatMap(l => l.stations).find(s => s.name.replace(/臺/g, '台') === p.name) : lineOf(p)?.stations.find(s => s.name === p.name); return { lon, lat }; };
  // 月台那一頁要的網址參數：哪一站、幾點、天氣
  function asks(p, id, pos, s) {
    const wx = window.RideBridge?.weather?.(pos), hms = [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join(':');
    const q = new URLSearchParams({ seat: p.auto ? 'any' : id, tw1at: `${window.RideBridge?.date?.() || new Date().toISOString().slice(0, 10)}T${hms}`, tw1lat: pos.lat.toFixed(4), tw1lon: pos.lon.toFixed(4) });
    if (wx) q.set('tw1wx', `rain:${wx.rain},fog:${wx.fog},cloud:${wx.cloud}`); return q;
  }
  let carrying = null; // 人已經上車、畫面還由月台那一頁代畫的那一次
  // 車廂頁的畫面收起來，只留上面的字和按鈕，底下露出月台那一頁。hide 立刻收，close 慢慢淡掉，open 慢慢疊回來，show 全部復原
  function curtain(frame) {
    const w = frame.contentWindow, c = w.lean90.renderer.domElement, ov = document.getElementById('en1Ride'), root = w.document.documentElement, clear = on => { for (const x of [root, w.document.body, frame]) x.style.background = on ? 'transparent' : ''; frame.style.colorScheme = on ? w.getComputedStyle(root).colorScheme : ''; ov.classList.toggle('carry', on); }; // 兩頁的亮暗設定不一樣時，瀏覽器會替內頁墊一層不透明的底色
    return { frame, hide() { clear(true); c.style.opacity = 0; w.RideWindow.veil = true; }, async close() { clear(true); await melt(c, 0, 320); w.RideWindow.veil = true; }, async open() { w.RideWindow.veil = false; c.style.opacity = .01; await smooth(); await melt(c, 1, 320); this.show(); },
      fade() { Object.assign(ov.style, { transition: 'opacity .3s', opacity: 0, pointerEvents: 'none' }); }, // 人要走出去了：車上的字和按鈕一起淡掉
      show() { try { w.RideWindow.veil = false; } catch {} c.style.opacity = ''; clear(false); const back = () => { ov.style.opacity = ov.style.transition = ov.style.pointerEvents = ''; }; if (ov.classList.contains('on')) back(); else setTimeout(back, 700); } }; // 車廂正在收：等它收完再還原，不然按鈕會閃一下
  }
  // 淡入淡出按畫出來的格數走，一格最多算 34 毫秒：中途頓一下，淡化會接著走，不會整段被跳過變成硬切
  const melt = (el, to, ms) => new Promise(done => {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) ms = 1;
    const from = +getComputedStyle(el).opacity, end = () => { clearTimeout(late); el.style.opacity = to; done(); }; let k = 0, last = performance.now(); el.style.transition = 'none'; el.style.opacity = from;
    const late = setTimeout(end, ms * 4 + 1200), go = () => { if (k >= 1) return; const t = performance.now(); k = Math.min(1, k + Math.min(34, t - last) / ms); last = t; el.style.opacity = from + (to - from) * k; k < 1 ? requestAnimationFrame(go) : end(); }; requestAnimationFrame(go);
  });
  // 畫面上這一刻的樣子。排在場景自己的那一格後面讀，畫布還沒被瀏覽器清掉
  const still = w => new Promise(ok => {
    let n = 0; const go = () => {
      try {
        const src = w.lean90.renderer.domElement, c = document.createElement('canvas'), k = Math.min(1, 1600 / Math.max(src.width, src.height)); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, c.width, c.height); let sum = 0; for (const [x, y] of [[.5, .5], [.3, .7], [.7, .3], [.5, .85]]) { const d = g.getImageData(c.width * x | 0, c.height * y | 0, 1, 1).data; sum += d[0] + d[1] + d[2]; }
        if (sum > 12 || n++ > 15) { c.className = 'still'; return ok(c); } w.requestAnimationFrame(go);
      } catch { ok(null); }
    }; w.requestAnimationFrame(go); setTimeout(() => ok(null), 2500);
  });
  // 換頁時帶著走的那張畫面。soft 是同一張縮小後的像素，圖還沒解開的那一瞬間拿它墊著
  const pack = c => {
    const k = 240 / Math.max(c.width, c.height), q = document.createElement('canvas'), wide = q.width = Math.round(c.width * k); q.height = Math.round(c.height * k); const g = q.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, wide, q.height);
    let soft = ''; g.getImageData(0, 0, wide, q.height).data.forEach((x, i) => { if (i % 4 < 3) soft += String.fromCharCode(x); });
    return { pic: c.toDataURL('image/jpeg', .72), soft: btoa(soft), wide };
  };
  function onboard() {
    const R = window.RideTransport, ov = document.getElementById('en1Ride'), b = document.createElement('button'), plain = bare; if (!ov) return;
    document.getElementById('srOff')?.remove(); b.type = 'button'; b.id = 'srOff'; b.hidden = true; ov.append(b);
    let want = null, made = null, busy = false, paused = false, stay = null, goal = null; // goal：在路程條上選了後面的哪一站下車，快到了才輪到 want
    // 手機：放不下第二頁。行駛途中在同一頁的背後備一份月台用的，停妥以後換過去就走出去，不必重新載入（見 modules/seat/seat.js）
    function stage(a) {
      const f = a.s.frame, w = f.contentWindow, core = w.core90, t = core?.trip; if (!t || core.changing || w.trip23?.seeking || w.RideSeat?.leaving || window.RideQuality?.lite) return;
      if (stay) { if (stay.w === w && !w.RideGuest?.lost && stay.trip === t) return; unstage(); }
      const base = PLACES[want]; if (plain(t.b.name) !== plain(base.name) || core.t > t.duration + 6) return; // 只備最後這一個站間
      const via = `line=${t.id}&stop=${core.leg}`, on = base.url.match(PACK)?.[0] === via, p = on ? base : turned(base, via); if (!on && p === base) return;
      if (!on && base.sys !== 'tra_sched') { p.back = /-b&/.test(via); if (!base.after) delete p.after; }
      stay = { w, frame: f, trip: t, p, since: performance.now(), ok: null }; const mine = stay, src = [...w.document.scripts].find(s => /\/seat\/seat\.js/.test(s.src))?.src, tag = w.document.createElement('script'); if (!src) { stay.ok = false; return; }
      w.seat9 = p.url.split('?')[1] + '&' + asks(p, want, spotOf(p), day(state.simSec)); tag.src = src;
      tag.onload = () => { if (!w.RideGuest) { mine.ok = false; return; } w.RideGuest.twin().then(ok => { mine.ok = ok; }, e => { console.warn('[月台] 背後備月台', e); mine.ok = false; }); };
      tag.onerror = () => { mine.ok = false; }; w.document.head.append(tag);
    }
    function unstage() { const m = stay; stay = null; try { if (m) m.w.RideGuest?.drop(); } catch {} }
    // quick：人已經回地圖了
    const drop = quick => {
      unstage();
      const m = made; made = null; if (!m || cur !== m) return; cur = null; m.off(); const bye = () => { m.frame.src = 'about:blank'; m.el.remove(); };
      if (!m.veil) bye(); else if (quick) { m.veil.show(); melt(m.el, 0, 280).then(bye); } else m.veil.open().then(bye); // 畫面還由月台那一頁代畫：先疊回車廂自己的
    };
    const placeOf = (name, sys, ln) => Object.keys(PLACES).find(id => { const p = PLACES[id]; return p.sys === sys && plain(p.name) === plain(name) && (!ln || p.line === ln.id || p.also?.includes(ln.id)); });
    // 路程條上點的那一站：dry 只問下不下得去
    const alight = (name, dry) => {
      const s = R.snapshot(); if (!s?.ready || busy || !b.isConnected) return false; const ln = !s.train && lineIn(s.hit), id = placeOf(name, s.train ? s.train.sys : ln && freqSysIdOf(ln), ln); if (!id) return false;
      if (!dry) { if (want && want !== id) { want = null; drop(); } goal = want === id ? null : { id, name, dep: s.stops.findLast(x => plain(x.name) === plain(name))?.dep }; tick(); } return true;
    };
    alight.goal = () => goal?.name || (want ? PLACES[want].name : '');
    // 那一站在行程的第幾個；繞圈的線同一站有好幾個，取時間最近的
    const row = (s, name) => { const gap = x => Math.abs(day(x.dep - s.sec + 43200) - 43200); return s.stops.reduce((m, x, i) => plain(x.name) === plain(name) && (m < 0 || gap(x) < gap(s.stops[m])) ? i : m, -1); };
    // 車停著時是這一站，開著時是下一個停靠站
    function ahead() {
      const s = R.snapshot(); if (!s?.ready) return null; const at = R.door(), tr = s.train, ln = !tr && lineIn(s.hit), sys = tr ? tr.sys : ln && freqSysIdOf(ln), k = s.frame.contentWindow.core90; let name = null;
      if (at) name = k.trip[at.there ? 'b' : 'a'].name;
      else if (tr || s.stops.length) { // 先看車實際開往哪一站：畫面常比班表晚幾秒到，只看時間會以為已經過站
        const i = row(s, k.trip.b.name); name = (i >= 0 && s.stops.slice(i).find(x => x.stop) || s.stops.find(x => x.stop && day(x.dep - s.sec + 43200) > 43200 - 1 && plain(x.name) !== plain(k.trip.a.name)) || s.stops.at(-1))?.name;
      }
      else name = k.trip.b.name;
      const id = name && placeOf(name, sys, ln);
      const last = !!at?.there && (plain(s.stops.at(-1)?.name) === plain(name) || k.leg >= k.line?.stations?.length - 2); // 終點：車不再開，停妥開了門就能下車
      return { s, at, id, name, sys, last, dep: name ? s.stops[row(s, name)]?.dep : null, open: !!at && at.since > (at.there ? 2.2 : -99) && (!at.there || last || at.since < at.dwell - 4.5) };
    }
    // 坐的方向跟平常開的那座月台相反，而且兩個方向不是同一座：台鐵、高鐵、林鐵都算，捷運是上下兩層或兩側月台的站
    const turn = a => {
      const p = PLACES[a.id], t = a.s.frame.contentWindow.core90.trip, m = p.url.match(PACK);
      if (p.after) { // 台鐵：看這班車從哪一站過來，就知道走哪一條線、哪個方向
        const S = a.s.train?.stops || [], from = plain(S[S.findIndex(s => plain(s.name) === plain(a.name)) - 1]?.name); let best = null; if (!from) return false;
        for (const [key, names] of Object.entries(LINES)) { if (!key.startsWith('tra-')) continue; const l = names.split(' '), i = l.indexOf(plain(p.name)), j = l.indexOf(from), d = Math.abs(i - j); if (i >= 0 && j >= 0 && d && (!best || d < best.d)) best = { d, via: `line=${key}-${j < i ? 'a' : 'b'}&stop=${j < i ? i - 1 : l.length - 2 - i}` }; }
        return best && best.via !== m?.[0] ? best.via : false;
      }
      const l = LINES[m?.[1]]?.split(' ').map(plain), i = l?.indexOf(plain(t.a.name)), j = l?.indexOf(plain(t.b.name)), end = plain(t.b.name) === plain(a.name) ? t.style.to : t.style.from; return !!((!p.line || end.spec?.stacked || /側式|side/.test(end.spec?.layout || '')) && i >= 0 && j >= 0 && j > i === !!p.back);
    };
    b.onclick = () => { const a = ahead(); if (!a?.id || busy) return; if (goal) goal = null; else want = want === a.id ? null : a.id; if (!want) drop(); tick(); };
    const leave = async covered => { clearInterval(timer); await R.exit(covered); clearFollow(); R.stage(null); b.remove(); };
    async function out(a) {
      busy = true; const off = { train: a.s.train, hit: a.s.hit, s: a.at.s, turn: turn(a), since: a.at.since }, nap = ms => new Promise(r => setTimeout(r, ms));
      if (small()) { // 手機：走到車門口，留住那張畫面，車廂收掉才載月台
        // 會換頁的手機把那張畫面先蓋在最上面，換頁時才不會閃
        const W = a.s.frame.contentWindow; off.look = W.RideWindow.eye?.q.toArray(); if (off.look && stay?.ok && W.RideGuest?.ready && await stayOn(a, off)) return; if (!off.look) { R.door(-1, { ms: 1100 }); await nap(1050); } off.pic = await still(W); off.pic?.classList.add('calm'); off.clear = () => leave(!!off.pic); clearInterval(timer); if (off.pic && R.platform?.(a.id, a.sys, '', { s: off.s, look: off.look, turn: off.turn, since: off.since, ...pack(off.pic) })) { off.pic.style.cssText = 'position:fixed;inset:0;z-index:2147480001;width:100%;height:100%;object-fit:cover'; document.body.append(off.pic); return; }
        if (!open(a.id, off)) { off.pic?.remove(); await leave(); } return;
      }
      off.leave = leave; Object.assign(made.offer, off); if (made.pulled) { if (await made.walkOut(leave)) return; made.veil?.show(); made.frame.contentWindow.RideSeat.cabin?.stop(); await smooth(); } else made.meet(off.since);
      const fov = made.frame.contentWindow.RideSeat.me.fov;
      await made.step(async () => { R.door(-1, { ms: 1150, fov }); await nap(1000); });
    }
    // 蓋著車廂裡這張畫面，同一頁換成月台
    async function stayOn(a, off) {
      const m = stay, pic = await still(m.w); if (!pic || !m.w.RideGuest.ready) return false; stay = null; clearInterval(timer);
      pic.classList.add('calm'); pic.style.cssText = 'position:fixed;inset:0;z-index:2147480001;width:100%;height:100%;object-fit:cover'; document.body.append(pic);
      await R.exit(true); const f = R.keep(m.frame); clearFollow(); R.stage(null); b.remove(); pic.style.cssText = '';
      if (!open(a.id, { ...off, pic, ...f ? { stay: { frame: f, p: m.p, enter: () => m.w.RideGuest.enter({ who, wear: look }) } } : {} })) pic.remove(); return true;
    }
    function tick() {
      if (busy) return; const a = ahead(); if (!a) { if (!R.snapshot()) { clearInterval(timer); drop(true); b.remove(); } return; }
      if (want && want !== a.id) { want = null; drop(); } // 過了那一站
      if (goal && goal.id === a.id) { want = goal.id; goal = null; } else if (goal && goal.dep != null && a.dep != null && day(a.dep - goal.dep) < 43200) goal = null; // 車已經開往更後面的站
      const held = carrying && !carrying.hosted; // 手機上車後是同一頁接著開，沒有另一頁的月台可以走回去，照一般的下車
      b.hidden = !a.id || !!held && !!a.at && !carrying.stay(); const text = want || goal ? T('alightAt', { s: station(goal?.name || a.name, a.sys) }) : T(a.at ? 'alight' : 'alightNext'); if (b.textContent !== text) b.textContent = text; b.setAttribute('aria-pressed', String(!!(want || goal)));
      if (!want) return;
      if (held) { if (a.at && carrying.stay()) { busy = true; want = null; carrying.stepOff(leave).then(() => { busy = false; }); } return; } // 上車那一段還沒走完：車還停著就直接走回月台
      if (small()) stage(a);
      if (!small() && !made) { const offer = { under: true, train: a.s.train, hit: a.s.hit, turn: turn(a) }; if (open(want, offer)) { made = cur; made.offer = offer; } else { want = null; return; } }
      if (made?.failed) { want = null; drop(); return; }
      if (made?.ready && !made.warm) made.warm = (async C => { await C?.like(a.s.frame.contentWindow); await C?.ready(true); })(made.frame.contentWindow.RideSeat.cabin).catch(() => {}); // 趁還在路上先備好，換手那一格才不會停
      if (made?.ready && !made.pulled && !made.pulling) { // 剩兩百多公尺、還看不到月台的時候換手
        const k = a.s.frame.contentWindow.core90, c = k.trip, left = c.clock(c.duration).s - c.clock(k.t).s; if (a.at || plain(c.b.name) === plain(a.name) && left < 260 && k.t > c.duration / 2) { made.pulling = true; made.pull(a.s.frame).catch(e => { console.warn('[月台] 換手', e); return false; }).finally(() => { if (made) made.pulling = false; }); return; }
      }
      if (made?.pulling) return;
      if (!a.open) { if (a.last && !a.s.playing) R.play(true); return; } // 停在終點、門還沒開就被按了暫停：讓它把門開完
      if (small() ? !stay || stay.ok !== null || performance.now() - stay.since > 15e3 : made.ready) { if (paused) R.play(true); out(a); } else if (!paused && a.at.there && a.at.since > a.at.dwell - 7) { paused = true; R.play(false); } // 月台還沒備好，車先等一下
    }
    window.RidePlatform.alight = alight; const timer = setInterval(tick, 200); tick();
  }

  // 把時間與畫面還給地圖
  function leave(rec) {
    rec.off(); rec.sound?.stop(); const live = rec.live;
    if (live) state.simSec = day(rec.sim());
    cur = null; rec.live = false;
    if (live) { syncTimeUI(); state.t0 = 0; try { armTick(); } catch {} }
  }
  // 收掉場景會頓一下。上下車時等鏡頭走完再收（hold），那之前先藏起來、不畫
  const gone = (rec, ms = 350, hold = 0) => {
    const f = rec.frame, bye = melt(rec.el, 0, ms); if (!rec.el.contains(f)) f.style.cssText = `transition:opacity ${ms}ms;opacity:0`; rec.el.classList.remove('in'); rec.el.style.pointerEvents = 'none';
    return bye.then(() => new Promise(done => { rec.el.style.visibility = 'hidden'; if (hold) try { f.contentWindow.RideSeat.asleep = true; } catch {} setTimeout(() => { if (rec.el.contains(f)) f.src = 'about:blank'; else window.RideTransport.unhost(f); rec.el.remove(); done(); }, 60 + hold); }));
  };
  // 回到地圖：看板停在剛離開的這一站
  function at9(id) {
    const p = PLACES[id]; if (!p || state.boardStation && placesOf(state.boardStation).includes(id)) return; const sched = /_sched$/.test(p.sys), st = sched && state.schedStations?.find(s => s.sys === p.sys && bare(s.name) === bare(p.name));
    try { gotoStn({ kind: sched ? 'sched' : 'metro', sysId: p.sys, name: st?.name || p.name, ...spotOf(p) }); } catch (e) { console.warn('[月台] 看板', e); }
  }
  function close(home) {
    const rec = cur; if (!rec) return;
    if (window.RIDE_APP) return RIDE_APP.leave();
    leave(rec); if (drove) { drove = false; jumpToNow(); } gone(rec); window.RideTransport?.stage?.(null); window.RideTransport?.home?.(rec.id); window.ZenMenu?.risen(); if (home === true && !window.RideTransport?.home) at9(rec.id); // 手機只載一個系統的那一頁：離開月台就換回完整地圖
    if (rec.focus?.isConnected) rec.focus.focus({ preventScroll: true });
  }

  // ── 入口：車站看板 ──
  const placesOf = st => Object.keys(PLACES).filter(id => { const p = PLACES[id]; if (bare(p.name) !== bare(st?.name) || /_sched$/.test(p.sys) && p.sys !== st.sys || !/_sched$/.test(p.sys) && /_sched$/.test(st.sys || '')) return false;
    return /_sched$/.test(p.sys) || metroStationSystemId(st, [...(state.lines || []), ...(state.decoLines || [])]) === p.sys && lineOf(p); }); // 紅樹林在淡海輕軌也有同名站
  // 由 renderBoard 在還原捲動與鍵盤焦點之前呼叫：看板每次重畫都整張換掉，事後才插按鈕焦點會掉
  function decorate(el) {
    const ids = placesOf(state.boardStation);
    if (ids.length && el && !el.hidden && !el.querySelector('.sr-go') && !el.querySelector('.fare-page')) {
      const after = el.querySelector('.stnMeta') || el.querySelector('h3'), many = ids.length > 1;
      const make = (id, short) => { const b = document.createElement('button'), ln = many && platformLine(PLACES[id]), full = T('go') + (ln ? '　' + metroLineFullLabel(ln) : ''); b.type = 'button'; b.className = 'sr-go'; b.innerHTML = short ? '' : svg('sit'); b.append(Object.assign(document.createElement('span'), { textContent: short ? routeName(ln.name || ln.abbr, ln._sys) : full })); if (short) b.setAttribute('aria-label', full); b.onclick = () => enter(id, b); return b; };
      const link = document.body.classList.contains('mobile-shell') && after?.querySelector('.mapLink');
      if (link) {
        // 手機的看板只有半個畫面高：按鈕放在地圖連結同一行，接下來的班次才不會被擠到下面。轉乘站只寫一次「到月台坐坐」，後面每條線一顆
        const line = document.createElement('div'), set = document.createElement('div'); line.className = 'sr-line'; set.className = 'sr-set';
        link.replaceWith(line); if (many) set.append(T('go'));
        set.append(...ids.map(id => make(id, many))); line.append(link, set);
      } else after?.after(...ids.map(id => make(id))); // 轉乘站每條線一顆，按鈕上寫路線名
    }
  }
  // 這一站的車與股道都載好了沒
  const prepared = id => { const p = PLACES[id]; return state.ready && (p.line ? lineOf(p) : state.trains?.some(tr => tr.sys === p.sys) && (p.row || window.railIslandPhysical?.record)); };
  const until = async ok => { for (let i = 0; i < 1000 && !ok(); i++) await new Promise(r => setTimeout(r, 30)); };
  // 看板上的「到月台坐坐」：台鐵的股道還沒載好就開，班次會一直是空的，先等一下
  const enter = async (id, b) => {
    if (prepared(id)) return open(id);
    const st = state.boardStation; b.disabled = true; (b.querySelector('span') || b).textContent = T('load');
    await until(() => prepared(id) || state.boardStation !== st);
    if (state.boardStation === st) open(id);
  };
  // over：人在月台上要轉乘，疊在月台上面，取消就回傳 null。tour：在地圖上挑推薦的月台
  const pick = (ids, over, tour) => new Promise(done => {
    const el = document.createElement('div'), p = over ? over.p : PLACES[ids[0]], back = document.activeElement, end = id => { el.remove(); if (over) over.pick = null; if (tour && !id && back?.isConnected) back.focus({ preventScroll: true }); done(id); }; el.id = 'seatPick'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    el.append(Object.assign(document.createElement('b'), { textContent: tour ? T('go') : station(p.name, p.sys) }), Object.assign(document.createElement('span'), { textContent: T(tour ? 'visit' : over ? 'swapTo' : 'go') }));
    for (const id of ids) {
      const q = PLACES[id], ln = q.line && lineOf(q), b = document.createElement('button');
      b.type = 'button';
      b.style.setProperty('--c', ln?.color || ({ tra_sched: '#1b4a86', thsr_sched: '#d0641c', afr_sched: '#b23a2e' })[q.sys] || '#4a5c69');
      b.append(Object.assign(document.createElement('i'), { textContent: ln ? ln.abbr || ln.id : q.line?.replace(/_.*/, '') || ({ tra_sched: 'TRA', thsr_sched: 'HSR', afr_sched: 'AFR' })[q.sys] }));
      const directions = !tour && sharedEnds(q);
      if (tour) b.append(Object.assign(document.createElement('span'), { textContent: station(q.name, q.sys) }), Object.assign(document.createElement('small'), { textContent: lineLabel(q) }));
      else if (directions) {
        const label = Object.assign(document.createElement('span'), { className: 'directions', textContent: lineLabel(q) });
        label.append(Object.assign(document.createElement('small'), { textContent: directions }));
        b.append(label);
      } else b.append(lineLabel(q));
      b.onclick = () => end(id);
      el.append(b);
    }
    if (tour) el.append(Object.assign(document.createElement('p'), { textContent: T('any', { s: T('go') }) }));
    const off = document.createElement('button'); off.type = 'button'; off.className = 'off'; off.textContent = T(tour ? 'close' : over ? 'cancel' : 'back'); off.onclick = () => over || tour ? end(null) : RIDE_APP.leave(); el.append(off);
    if (tour) el.classList.add('tour'), el.onclick = e => { if (e.target === el) end(null); }, el.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); end(null); } if (e.key === 'Tab') { e.preventDefault(); const all = [...el.querySelectorAll('button')]; all[(all.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); } };
    if (over) { over.pick = end; el.classList.add('over'); over.el.append(el); el.querySelector('button').focus({ preventScroll: true }); } else { document.body.append(el); document.documentElement.classList.remove('ride-cover'); if (tour) el.querySelector('button').focus({ preventScroll: true }); }
  });
  // 「更多」與「今日亮點」的入口。地圖上沒有那個系統的車就換到全台同框，載好了再走上去
  const TOUR = ['R.圓山', 'BR.劍南路', 'tra.大里', 'tra.瑞芳', 'thsr.台中'].map(code => seek(code)[0]);
  const tour = async () => {
    if (cur || document.getElementById('seatPick')) return; const id = await pick(TOUR, null, true); if (!id || cur) return;
    const p = PLACES[id], lone = small() && window.RideQuality?.lite; // 記憶體較小的手機會換頁，那一頁自己載
    if (!lone && !prepared(id)) { if (p.line ? !lineOf(p) : !state.trains?.some(tr => tr.sys === p.sys)) selectGroup(GROUPS.find(g => g.mode === 'all')); showToast(T('load')); await until(() => prepared(id) || cur); if (cur) return; }
    clearFollow(); if (!open(id)) showToast(T('fail'));
  };
  window.RidePlatform = { open, close, tour, tourNames: () => TOUR.map(id => station(PLACES[id].name, PLACES[id].sys)), label: () => T('go'), show: at9, back: () => !cur?.gone && !!cur?.undo?.(), decorate, melt, smooth, still, pack, aboard: async () => { await smooth(); window.RideTransport.door(1); onboard(); }, onboard, places: PLACES, find: code => seek(code)[0], ready: prepared,
    // 放空的「換一站」：直接換到另一座月台
    move(id) { const rec = cur, focus = rec?.focus; if (!rec || rec.gone) return false; leave(rec); window.RideTransport?.stage?.(null); const ok = open(id, null, { clear: gone(rec) }); if (cur) cur.focus = focus; return ok; },
    // 換頁後接著走上月台。pic 是剛才車門口那張畫面
    arrive: async ({ id, code, sys, name, s = 0, look, turn, since, to }, pic) => {
      if (code) id = seek(code)[0]; // App 的放空「坐在月台」：站由那一頁挑
      if (!id) { // App 只說哪個系統的哪一站；轉乘站先問哪一條線
        await until(() => Object.keys(PLACES).some(k => PLACES[k].sys === sys && prepared(k)));
        const ids = Object.keys(PLACES).filter(k => PLACES[k].sys === sys && bare(PLACES[k].name) === bare(name) && prepared(k));
        id = ids.length > 1 ? await pick(ids) : ids[0];
        if (!id) return false;
      }
      await until(() => prepared(id));
      const done = async () => { document.documentElement.classList.remove('ride-cover'); clearFollow(); };
      if (!pic) { const ok = open(id, false, to); await done(); return ok; }
      const img = new Image(); img.className = 'still calm'; img.src = pic; await img.decode().catch(() => {});
      return open(id, { train: state.followTrain, hit: state.freqFollow || { vehicleId: NaN }, s, look, turn, since, pic: img, clear: done });
    }, get current() { return cur; } };
  // 網址帶 platform=R.圓山 可以直接走上月台（分享出來的就是這種）
  const want = !(typeof RIDE_RELAY !== 'undefined' && RIDE_RELAY) && new URLSearchParams(typeof LANDSCAPE_Q !== 'undefined' ? LANDSCAPE_Q : location.search).get('platform');
  if (want) (async () => {
    const [id, turn] = seek(want), p = PLACES[id], cover = document.documentElement.classList; let ok = false;
    if (p && RIDE_LINK) rideCover(station(p.name, p.sys) + '\n' + T('load'), RIDE_PIC);
    for (let i = 0; p && !ok && i < 200; i++) { ok = prepared(id) && open(id, null, turn && { turn }); if (!ok) await new Promise(r => setTimeout(r, 300)); }
    if (ok && !cur) return; // 記憶體較小的手機正在換頁，封面留著
    if (ok && RIDE_PIC) { // 剛交班下來的：月台畫好以前一直看得到剛才那個畫面，畫好就淡過去
      const el = document.getElementById('seatRide'); el.style.background = `#0d1b28 url(${RIDE_PIC.pic}) center/cover`;
      until(() => el.classList.contains('live')).then(() => setTimeout(() => { el.style.background = ''; }, 1300));
    }
    setTimeout(() => cover.remove('ride-cover'), ok ? 400 : 0);
    if (!ok) { await until(() => state.ready); if (drove) jumpToNow(); howtoYieldToWidget(); showToast(T('fail')); }
  })();
})();
