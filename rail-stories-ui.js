/* 沿線小故事（網站版）的畫面：字幕、配音、第一次跟車的試播邀請、車次卡與車站卡的一列、沿途清單與全文卡、觀看設定的開關。
 * 規則（哪一段出哪一則、字幕怎麼切、音檔網址）在 rail-stories.js；播放流程照 App 的 RailStories.kt（native m9/release-210-1126）：
 * 每秒一步、換頁看時間、換了不經過這裡的車就停、配音念到總長加 10 秒還沒完就放掉聲音改照字的節奏。
 * 中英日韓介面都有（2026-11-29 起，照 App 2.1.1）：故事、卡片、清單照介面語言；朗讀的語言、字幕的語言另外各自可選（「更多」→「語言」下面兩列），
 * 沒選過＝跟著介面。朗讀聲音（2026-12-07，同 App）排在「朗讀的語言」下面：每種語言四個聲音，預設的人人免費，換別的要通行證。故事的字是故事線定的原檔與翻譯稿，這裡只顯示、不改字；畫面上的字走主程式的 t()（字典在 i18n/rail-stories-translations.js）。
 * 主程式（index.html）呼叫的入口：init、noteMetro、trainCardRow、boardRowHtml、closePanel、langChanged、mountMusicVolume／syncVolume（配樂情境裡的朗讀音量）；
 * 資料由主程式的 railStoriesFetch(語言) 載。
 * 讀主程式的全域（state、effTLive、soloPanel…）都在執行期才讀，所以這支可以比主程式先載入。 */
(function (root) {
  'use strict';
  const R = root.RailStories;
  if (!R) return;

  const KEY_AUTO = 'trainmap-story-auto';     // '1'＝開；沒存過＝關
  const KEY_INVITE = 'trainmap-story-invite'; // 'done'＝答過不再問；數字＝試播過幾次
  const KEY_VOICE_LANG = 'trainmap-story-voice-lang';     // 朗讀的語言 zh／en／ja／ko；沒存過＝跟著介面
  const KEY_CAPTION_LANG = 'trainmap-story-caption-lang'; // 字幕的語言；同上
  const KEY_VOLUME = 'trainmap-story-volume'; // 朗讀音量 0～100 的整數字串；沒存過＝100（同 App native-story-volume）
  const INVITE_MAX = 3;                       // 沒理它的話最多試播幾次（每次跟車一次）
  const DUCK = 0.25;                          // 念的時候配樂壓到幾成
  const SCHED = new Set(['tra_sched', 'thsr_sched', 'afr_sched']);
  const UI_LANGS = ['zh-TW', 'en', 'ja', 'ko'];

  const S = {
    books: {}, loading: {}, failed: {}, // 每種語言一份（zh 原稿；en／ja／ko 原稿加翻譯）
    lang: null,            // 現在的路線、清單是哪一種語言的（換介面語言時收掉重算）
    podcasts: null, podcastAsked: false, // 延伸收聽的節目表（只在中文介面載、只試一次）
    ask: null, askAsked: false,          // 「聽完說說看」每則一句提問（同上）
    auto: false,
    played: new Set(),     // 這次開網頁播過的故事：同一則不重播
    trialKeys: new Set(),  // 這次開網頁試播過的跟車（同一次跟車只試一次）
    play: null,            // { pass, cap, pages, index, endsAt, voice, cuts, trial }；cap＝字幕語言的那一則
    ctx: null, follow: null, route: null, routeKey: null,
    metro: null,           // 主程式 updateFreqCard 送進來的捷運下一站與方向
    cardTr: null,          // 車次卡現在顯示的那班車（主程式 renderTrainCard 送進來）
    audio: null, held: null, voiceTok: 0, gesture: false, duck: null,
    prev: null,            // 正在念的試聽（另一個 audio）；沒在念＝null
    vol: 1,                // 朗讀音量 0～1（KEY_VOLUME）；只管念故事的聲音，背景音樂另有自己的音量
    cap: null, row: null, volRow: null, langRows: null, voiceRow: null, voiceRowKey: '', view: null, lastPanelHtml: '', lastTcHtml: null, lastFcHtml: null,
    warned: false,
  };

  // ── 小工具 ──
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} },
  };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const norm = s => String(s || '').replace(/臺/g, '台');
  const fn = name => (typeof root[name] === 'function' ? root[name] : null);
  const call = (name, ...a) => { const f = fn(name); if (f) { try { return f(...a); } catch (e) {} } return undefined; };
  const lang = () => { try { return typeof I18N_LANG === 'string' ? I18N_LANG : 'zh-TW'; } catch (e) { return 'zh-TW'; } };
  const available = () => UI_LANGS.includes(lang());
  /** 畫面上的字：主程式的 t()（中文原文當鍵；{n} 這類變數照代）。主程式還沒載到就照原文。 */
  const tr = (s, vars) => {
    const f = fn('t');
    if (f) { try { return f(s, vars || {}); } catch (e) {} }
    return String(s).replace(/\{(\w+)\}/g, (_, k) => (vars && vars[k] != null ? String(vars[k]) : ''));
  };
  /** 介面語言的故事（zh／en／ja／ko）、朗讀與字幕的語言（沒選過＝跟介面）。 */
  const uiLang = () => R.storyLang(lang());
  const voiceLangNow = () => R.voiceLang(uiLang(), store.get(KEY_VOICE_LANG));
  const captionLangNow = () => R.captionLang(uiLang(), store.get(KEY_CAPTION_LANG));
  /** 念故事的聲音：每種朗讀語言各記一個（R.speakerKey），有通行證（主程式 plusIsActive）才照選的，否則那個語言的預設。 */
  const hasPass = () => !!call('plusIsActive');
  const speakerNow = () => { const l = voiceLangNow(); return R.speaker(l, store.get(R.speakerKey(l)), hasPass()); };
  const book = () => S.books[uiLang()] || null;
  /** 字幕用的那一份：跟介面不同、而且讀好了才有；沒讀好＝null（字幕先照介面語言）。 */
  const capBook = () => { const cl = captionLangNow(); return cl === uiLang() ? null : S.books[cl] || null; };
  const capOf = pass => R.captionPass(pass, capBook());
  const pageMs = (page, cap) => R.playPageMs(page, cap.story.lang);
  // 英日韓的站名問主程式的多語站名表（i18n/stations.json，開機時才載；每次查都取當下那份）
  const NAMES = R.catalogNames(() => { try { return I18N_CATALOG; } catch (e) { return null; } });
  const catalogReady = () => { try { return !!(root.__i18n && root.__i18n.catalogReady); } catch (e) { return false; } };
  const st = () => { try { return state; } catch (e) { return null; } };
  const mobile = () => { try { return root.matchMedia(MOBILE_MQ).matches; } catch (e) { return root.innerWidth <= 900; } };
  const bodyHas = c => document.body.classList.contains(c);
  const hm = sec => { const s = ((Math.round(sec) % 86400) + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, '0') + ':' + String(Math.floor(s / 60) % 60).padStart(2, '0'); };
  const safeUrl = u => (/^https?:\/\//i.test(String(u || '')) ? String(u) : '');

  // ── 資料（要用時才載；每種語言一份） ──
  /** 英日韓的地點字要用站名表：等它載好再解析（最多等 10 秒，載不到就用中文站名）。 */
  function whenCatalog() {
    if (catalogReady()) return Promise.resolve();
    return new Promise(res => { let n = 0; const iv = setInterval(() => { if (catalogReady() || ++n > 50) { clearInterval(iv); res(); } }, 200); });
  }
  /** 延伸收聽的節目表：選用，獨立載入，慢或失敗時仍能先讀故事；同 App 只在中文介面出現。 */
  function ensurePodcasts() {
    if (S.podcastAsked || uiLang() !== 'zh' || !fn('railPodcastFetch')) return;
    S.podcastAsked = true;
    Promise.resolve(root.railPodcastFetch()).then(raw => {
      S.podcasts = R.parsePodcasts(raw);
      renderPanel(false);
    }).catch(() => {});
  }
  /** 聽完說說看：每則故事最後的一句提問。句子只有中文，載法同延伸收聽。 */
  function ensureAsk() {
    if (S.askAsked || uiLang() !== 'zh' || !fn('railStoryAskFetch')) return;
    S.askAsked = true;
    Promise.resolve(root.railStoryAskFetch()).then(raw => {
      S.ask = raw;
      renderPanel(false);
    }).catch(() => {});
  }
  function ensureBook(l) {
    l = l || uiLang();
    ensurePodcasts();
    ensureAsk();
    if (S.books[l] || S.loading[l] || S.failed[l] || !fn('railStoriesFetch')) return;
    S.loading[l] = true;
    Promise.resolve(root.railStoriesFetch(l)).then(got => (l === 'zh' ? got : whenCatalog().then(() => got))).then(([stories, directions, translation]) => {
      S.loading[l] = false;
      // 英日韓的翻譯稿讀不到＝那一種語言不出（不混中文）
      const b = l === 'zh' ? R.parseBook(stories, directions) : translation ? R.parseBook(stories, directions, translation, NAMES) : null;
      if (!b) { S.failed[l] = true; return; }
      S.books[l] = b;
      if (l === uiLang()) {
        tick();
        const s = st();
        if (s && s.boardStation && document.getElementById('board') && !document.getElementById('board').hidden) call('renderBoard');
      }
      if (l === captionLangNow()) restartPlay(); // 字幕的那一份剛讀好：正在播的那一則換過去
    }).catch(() => { S.loading[l] = false; S.failed[l] = true; });
  }

  // ── 正在跟的車 ──
  function trackLine(sys, id) {
    const s = st();
    return ((s && s.trackLines) || []).find(l => l.sys === sys && l.id === id) || null;
  }
  /** 現在跟的是哪一班：班表車（台鐵、高鐵、林鐵）或捷運；沒在跟＝null。amb＝放空中。 */
  function currentCtx() {
    const s = st(); if (!s) return null;
    // 車內暫停地圖繪製，下一站與班表秒數要繼續取自同一班車。
    const ride = root.RideStories?.position(S.metro);
    const amb = !!s.ambient;
    const tr = s.followTrain;
    // 自製列車（isMyTrain）不放故事：自製車不准動到其他功能的狀態（試播次數也算；verify_my_train_isolation 的 localStorage 白名單）
    if (tr && SCHED.has(tr.sys) && tr.stops && tr.stops.length > 1 && !call('isMyTrain', tr)) {
      return { kind: 'sched', tr, amb, riding: !!ride, rate: ride?.rate, sec: ride?.train === tr ? ride.sec : null, key: 'S|' + tr.sys + '|' + tr.train + '|' + (tr._rday || '') + '|' + tr.stops.length };
    }
    if (ride?.metro) S.metro = ride.metro;
    const m = S.metro;
    if (s.freqFollow && m && m.ln && Date.now() - m.at < 5000) {
      const sys = call('freqSysIdOf', m.ln) || m.ln._sys;
      const names = (m.ln.stations || []).map(x => x.name);
      const step = R.metroStep(names.map(norm), m.next != null ? norm(m.next) : null, m.dest != null ? norm(m.dest) : null, m.routeDirection, null);
      if (!sys || !step) return null;
      return { kind: 'metro', ln: m.ln, sys, names, step, amb, riding: !!ride, key: 'M|' + sys + '|' + m.ln.id + '|' + step };
    }
    return null;
  }
  function routeFor(c) {
    const key = c.key + '|' + uiLang();
    if (S.routeKey === key && S.route) return S.route;
    const B = book();
    let route;
    if (c.kind === 'sched') {
      const tr = c.tr;
      let names = tr.stops.map(x => x.name), arr = tr.stops.map(x => x.arrSec), dep = tr.stops.map(x => x.depSec);
      // 網站的高鐵班表只有停靠站：補上通過站，直達車才碰得到綁在跳過站的故事
      if (tr.sys === 'thsr_sched') {
        const ln = trackLine('thsr_sched', 'THSR');
        if (ln) { const w = R.withPassStations(names, arr, dep, ln.stations); names = w.names; arr = w.arrSec; dep = w.depSec; }
      }
      route = R.schedRoute(B, tr.sys, names, arr, dep, id => { const ln = trackLine(tr.sys, id); return ln ? ln.stations.map(x => x.name) : null; });
    } else {
      route = R.metroRoute(B, c.sys, c.ln.id, c.names, c.step);
    }
    S.route = route; S.routeKey = key;
    return route;
  }
  function followNow(c) {
    const route = routeFor(c);
    if (!route || !route.passes.length) return null;
    if (c.kind === 'sched') return R.follow(route, c.sec ?? root.effTLive(c.tr), 0);
    const m = S.metro;
    const at = m.done ? route.names.length : route.names.findIndex(n => norm(n) === norm(m.next));
    return at < 0 ? null : R.follow(route, 0, 0, at);
  }
  /** 開進那一段的時刻（含即時誤點），捷運沒有逐站時刻＝''。 */
  function passClock(c, p) {
    if (!c || c.kind !== 'sched') return '';
    const s = st();
    return hm(s.simSec + (p.enterSec - (c.sec ?? root.effTLive(c.tr))));
  }

  // ── 每秒一步 ──
  function tick() {
    try { step(); } catch (e) { if (!S.warned) { S.warned = true; console.warn('沿線小故事', e); } }
  }
  function step() {
    const on = available();
    if (S.row) S.row.hidden = !on;
    if (S.volRow) S.volRow.hidden = !on;
    if (S.voiceRow && (S.voiceRow.hidden !== !on || S.voiceRowKey !== lang() + '|' + hasPass() + '|' + speakerNow())) syncVoiceRow(); // 通行證買了、過期了都跟上
    if (!on) {
      if (S.play) stopPlay();
      S.ctx = S.follow = null;
      paintCap(); renderTcRow();
      if (S.view) closePanel();
      return;
    }
    if (S.lang !== uiLang()) langChanged();
    // 一開就把故事載好：看板、車次卡的那一列要在第一次畫的時候就在，晚一拍才插進來會把下面的內容往下推
    //（看板剛把公車槽捲進畫面，就被推出看板底；verify_query_tab G8b）。中途換介面語言也從這裡補載。
    if (!book()) ensureBook();
    if (captionLangNow() !== uiLang()) ensureBook(captionLangNow());
    const c = currentCtx();
    S.ctx = c;
    S.follow = c && book() ? followNow(c) : null;
    renderTcRow();
    if (S.view && S.view.kind === 'list') renderPanel(false);
    stepPlay(S.follow, c);
    keepDuck();
    paintCap();
  }

  const canFollow = c => !c.amb || ['follow','train'].includes(st().ambientStyle);
  /** 'auto'＝開關開著；'trial'＝還沒答過的人第一次在地圖跟車試播一則；null＝不播。 */
  function playMode(c) {
    if (!c || !canFollow(c)) return null;
    if (S.auto) return 'auto';
    if (!c.amb && !c.riding && inviteOpen() && !S.trialKeys.has(c.key)) return 'trial';
    return null;
  }
  // 手機的營運公告展開時蓋在頂端，字幕的鈕會被它壓住：這時不開播、已在播的先收起來
  const alertOpen = () => { const e = document.getElementById('alertDetail'); return !!e && !e.hidden; };
  function canStart() {
    if (document.hidden) return false;
    if (root.RideExplore?.speaking?.()) return false; // 推薦路線的開場白念完才接故事
    const p = document.getElementById('storyPanel');
    if (p && !p.hidden) return false;
    if (mobile() && (bodyHas('sheet-open') || alertOpen())) return false;
    return !bodyHas('ride-picking');
  }
  function stepPlay(f, c) {
    const now = Date.now();
    const p = S.play;
    // 試播邀請只在地圖顯示。上車後關閉就是不播，回圖時也不再試播同一班。
    if (c?.riding && !S.auto) S.trialKeys.add(c.key);
    if (p) {
      if (!f || (p.trial ? c.riding : !S.auto) || !canFollow(c)) { stopPlay(); return; }
      // 換了一班不經過這裡的車（放空會自己換車）：停。車只是開出這一段的話讓它播完。
      if (!f.passes.some(x => x.story.id === p.pass.story.id)) { stopPlay(); return; }
      if (now < p.endsAt) return;
      if (p.voice) { // 有聲音的那一則時間到了還沒念完（斷線卡住）：聲音放掉，剩下的照字的節奏
        stopVoice(); p.voice = false; p.cuts = null; p.endsAt = now + pageMs(p.pages[p.index], p.cap); return;
      }
      if (p.index + 1 < p.pages.length) { p.index++; p.endsAt = now + pageMs(p.pages[p.index], p.cap); return; }
      S.play = null;
    }
    if (!f) return;
    const mode = playMode(c);
    if (!mode || !canStart()) return;
    // 隨機跟隨、換一班、拖時間跳到一段的中間：照現在的時鐘速度，車開出這一段之前念不完的就跳過，
    // 不然念完它下一段已經開過一半，之後每一則都落在車子後面（12-10 白沙屯→好望角）。
    const s = st();
    const speed = s && s.playing ? c.rate || s.speedMult || 1 : 0;
    const pass = f.current(S.played, p => R.fitsLeft(f.leftSec(p), speed, R.readSec(capOf(p))));
    if (!pass) return;
    const cap = capOf(pass);
    const pages = R.playPages(cap);
    if (!pages.length) return;
    S.played.add(pass.story.id);
    if (mode === 'trial') { S.trialKeys.add(c.key); bumpInvite(); }
    S.play = { pass, cap, pages, index: 0, endsAt: now + pageMs(pages[0], cap), voice: false, cuts: null, trial: mode === 'trial' };
    if (mode === 'auto') startVoice(pass);
  }
  function stopPlay() {
    S.play = null;
    stopVoice();
  }
  /**
   * 字幕的語言換了、字幕那一份剛讀好：正在播的那一則從頭播（開關開著就從頭念，換頁跟著新的字）。
   * 同 App RailStories.restartCaption：只動正在播的這一則，字幕的語言沒變的不重來。
   * 朗讀的語言、聲音換了不走這裡：正在念的那一則不從頭，從現在這一頁改用新的接著念（revoice）。
   */
  function restartPlay() {
    const p = S.play;
    if (!p) return;
    const cap = capOf(p.pass);
    if (cap.story.lang === p.cap.story.lang) return;
    const pages = R.playPages(cap);
    stopVoice();
    S.play = { pass: p.pass, cap, pages, index: 0, endsAt: Date.now() + pageMs(pages[0], cap), voice: false, cuts: null, trial: p.trial };
    if (!p.trial && S.auto) startVoice(p.pass);
    paintCap();
  }
  /** 介面語言換了（主程式 setLanguage 叫、或下一秒的 step 發現）：手上的故事是另一種語言的，收掉；路線照新的那份重算。 */
  function langChanged() {
    const l = uiLang();
    if (S.lang === l) return;
    const first = S.lang == null;
    S.lang = l;
    if (first) return;
    stopPlay();
    S.route = S.routeKey = null; S.follow = null;
    S.lastTcHtml = S.lastFcHtml = null;
    if (S.view) closePanel();
    syncRow(); syncLangRows(); paintCap();
    if (!book()) ensureBook();
    renderTcRow();
  }

  // ── 試播邀請 ──
  function inviteOpen() {
    const v = store.get(KEY_INVITE);
    return store.get(KEY_AUTO) !== '0' && v !== 'done' && (parseInt(v, 10) || 0) < INVITE_MAX;
  }
  function bumpInvite() { store.set(KEY_INVITE, String((parseInt(store.get(KEY_INVITE), 10) || 0) + 1)); }
  function inviteDone() { store.set(KEY_INVITE, 'done'); }

  // ── 開關 ──
  function setAuto(on) {
    S.auto = !!on;
    store.set(KEY_AUTO, on ? '1' : '0');
    if (on) { inviteDone(); prime(); }
    else { if (S.play) stopPlay(); stopPreview(); }
    syncRow();
    paintCap();
  }

  // ── 配音 ──
  function audioEl() {
    if (!S.audio) { S.audio = new Audio(); S.audio.preload = 'auto'; applyVolume(); }
    return S.audio;
  }
  // iPhone、iPad 的 <audio>.volume 唯讀：寫了沒效果、也不報錯；那裡的滑桿跟背景音樂一樣藏起來（body.music-volume-unavailable）
  function applyVolume() { if (S.audio) { try { S.audio.volume = S.vol; } catch (e) {} } }
  function userActive() {
    try { return S.gesture || !!(navigator.userActivation && navigator.userActivation.hasBeenActive); } catch (e) { return S.gesture; }
  }
  /** 瀏覽器規定點過畫面才出聲；iOS 還要在點的那一下讓同一個 audio 播過一次。之後都重用它。 */
  function prime() {
    S.gesture = true;
    if (!S.auto || (S.play && S.play.voice)) return;
    const a = audioEl();
    if (a.getAttribute('src')) return;
    try {
      const u32 = v => String.fromCharCode(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255);
      const u16 = v => String.fromCharCode(v & 255, (v >> 8) & 255);
      const n = 400;
      a.src = 'data:audio/wav;base64,' + btoa('RIFF' + u32(36 + n) + 'WAVEfmt ' + u32(16) + u16(1) + u16(1) + u32(8000) + u32(8000) + u16(1) + u16(8) + 'data' + u32(n) + '\x80'.repeat(n));
      const tok = ++S.voiceTok;
      const pr = a.play();
      if (pr && pr.then) pr.then(() => { if (tok === S.voiceTok) { a.pause(); a.removeAttribute('src'); } }).catch(() => {});
    } catch (e) {}
  }
  function onGesture() {
    const first = !S.gesture;
    S.gesture = true;
    if (first) prime();
  }
  /** [at]＝正在念的那一則換語言或聲音（revoice）：同一個 audio 換成新的音檔，從字幕的第 [at] 頁接著念；沒給＝從頭念。 */
  function startVoice(pass, at) {
    if (!S.auto || !userActive()) return; // 還沒點過畫面：這一則只有字
    stopPreview(); // 故事開口了，試聽讓開
    const a = audioEl();
    const tok = ++S.voiceTok, id = pass.story.id;
    const mine = () => tok === S.voiceTok && S.play && S.play.pass.story.id === id;
    const resume = at != null;
    let from = -1; // 接著念：新音檔要從第幾秒開始；還沒算出來＝-1（這之前字幕不跟著音檔的時間跳）
    const seek = () => {
      const p = S.play, total = a.duration * 1000;
      if (from >= 0 || !mine() || !p.voice || !Number.isFinite(total) || total <= 0) return;
      p.cuts = R.voiceCuts(p.pages, total);
      from = R.voicePageStart(p.cuts, at);
      try { a.currentTime = from; } catch (e) {}
      p.endsAt = Date.now() + total - from * 1000 + 10000;
    };
    a.onloadedmetadata = resume ? seek : null;
    a.onplaying = () => {
      if (tok !== S.voiceTok) return;
      const p = S.play, total = a.duration * 1000;
      if (resume) {
        if (!mine() || !p.voice) { stopVoice(); return; }
        seek();
        if (from >= 0 && a.currentTime < from - 1) { try { a.currentTime = from; } catch (e) {} } // 載好時設的位置沒被採用（iOS）：開口時再設一次
        return;
      }
      // 名稱那一頁還在的時候載到了，才改成跟著聲音走；來不及就放掉聲音，照字的節奏
      if (!mine() || p.index !== 0 || p.voice || !Number.isFinite(total) || total <= 0) { if (!p || !p.voice || !mine()) stopVoice(); return; }
      // 字幕照字幕的語言切頁、照字數比例跟著聲音換頁（念的語言可以不一樣，只是大約對得上）
      p.pages = R.voicePages(p.cap); p.cuts = R.voiceCuts(p.pages, total); p.voice = true; p.index = 0;
      p.endsAt = Date.now() + total + 10000;
      duck(); paintCap();
    };
    a.ontimeupdate = () => {
      const p = S.play;
      if (!mine() || !p.voice || !p.cuts || (resume && (from < 0 || a.currentTime < from - 1))) return;
      const i = R.voicePage(p.cuts, a.currentTime * 1000);
      if (i !== p.index && i < p.pages.length) { p.index = i; paintCap(); }
    };
    const done = finished => {
      if (tok !== S.voiceTok) return;
      unduck();
      const p = S.play;
      if (!mine() || !p.voice) return;
      p.voice = false; p.cuts = null;
      if (finished) { S.play = null; paintCap(); } else p.endsAt = Date.now() + pageMs(p.pages[p.index], p.cap);
    };
    a.onended = () => done(true);
    a.onerror = () => done(false);
    a.src = R.voiceUrl(pass, null, voiceLangNow(), speakerNow()); // 檔名照這班車的那一則（方向版照音檔名），資料夾是朗讀的語言＋聲音
    try { const pr = a.play(); if (pr && pr.catch) pr.catch(() => done(false)); } catch (e) { done(false); }
  }
  /**
   * 朗讀的語言或聲音換了（12-07）：正在念的那一則從現在這一頁改用新的接著念——不從頭、也不插別的內容；
   * 才剛開始、聲音還沒載到的那一則直接用新的從頭念。沒在念故事時才念一句試聽（preview）。
   */
  function revoice() {
    const p = S.play;
    if (p && !p.trial && S.auto && (p.voice || p.index === 0)) startVoice(p.pass, p.voice ? p.index : undefined);
    else if (S.auto || !S.ctx?.riding) preview();
  }
  /**
   * 試聽（12-01，同 App 2.1.2）：沒在念故事時換了朗讀的語言或聲音，用新的念一句（菁桐車站的標題＋第一句，R.previewUrl）。
   * 另開一個 audio；配樂照念故事的規矩讓位。連點只留最後一次；故事開口時讓開（startVoice）。
   */
  function preview() {
    try {
      stopPreview(true);
      const a = S.prev = new Audio(R.previewUrl(voiceLangNow(), speakerNow()));
      try { a.volume = S.vol; } catch (e) {}
      duck();
      const end = () => { if (S.prev === a) { S.prev = null; unduck(); } };
      a.onended = end; a.onerror = end;
      const pr = a.play(); if (pr && pr.catch) pr.catch(end);
    } catch (e) {}
  }
  /** [keepDuck]＝馬上要接著念下一段試聽，配樂先不放回來。 */
  function stopPreview(keepDuck) {
    const a = S.prev;
    if (!a) return;
    S.prev = null;
    a.onended = a.onerror = null;
    try { a.pause(); } catch (e) {}
    if (!keepDuck && !(S.play && S.play.voice)) unduck();
  }
  function stopVoice() {
    S.voiceTok++;
    const a = S.audio;
    if (a) { try { a.pause(); a.onloadedmetadata = a.onplaying = a.ontimeupdate = a.onended = a.onerror = null; a.removeAttribute('src'); a.load(); } catch (e) {} }
    unduck();
  }
  // 念的時候配樂壓到 25%；iOS 網頁不能調音量，改成先暫停、念完接著放。
  function music() { const s = st(); return s && s.music && s.music.audio ? s.music : null; }
  function duck() {
    const m = music();
    if (S.duck || !m || !m.enabled || m.audio.paused) return;
    if (!S.vol && !bodyHas('music-volume-unavailable')) return;
    if (bodyHas('music-volume-unavailable')) { m.audio.pause(); S.duck = { paused: true }; return; }
    S.duck = { vol: true };
    if (fn('musicRamp')) root.musicRamp(m.vol * DUCK, 400); else m.audio.volume = m.vol * DUCK;
  }
  // 朗讀開始後才開音樂，或剛載入下一首時，配樂仍在暫停。先決定這一首能否播放及音量。
  function prepareMusic() {
    if (!S.duck && (S.prev || (S.play?.voice && S.audio && !S.audio.paused))) {
      if (bodyHas('music-volume-unavailable')) S.duck = { paused: true };
      else if (S.vol) S.duck = { vol: true };
    }
    return !S.duck?.paused;
  }
  function keepDuck() { // 系統播放器從外部恢復時的保護
    const m = music();
    if (!S.duck || !S.duck.vol || !m || m.audio.paused) return;
    if (m.audio.volume > m.vol * DUCK + 0.02) { clearInterval(m._fade); m.audio.volume = m.vol * DUCK; }
  }
  function unduck() {
    const d = S.duck, m = music();
    S.duck = null;
    if (!d || !m || !m.enabled) return;
    if (d.paused) { try { const pr = m.audio.play(); if (pr && pr.catch) pr.catch(() => {}); } catch (e) {} return; }
    if (!m.audio.paused) { if (fn('musicRamp')) root.musicRamp(m.vol, 800); else m.audio.volume = m.vol; }
  }

  // ── 字幕卡 ──
  function capEl() {
    if (S.cap) return S.cap;
    const stage = document.querySelector('.stage');
    if (!stage) return null;
    const el = document.createElement('div');
    el.className = 'story-cap'; el.id = 'storyCap'; el.hidden = true;
    el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.setAttribute('data-i18n-skip', ''); // 字由這支照語言寫（capTexts）；故事名稱剛好等於字典的鍵時也不被換掉
    el.innerHTML = '<div class="sc-name"></div><div class="sc-text"></div>' +
      '<button type="button" class="sc-x">×</button>' +
      '<div class="sc-ask" hidden><span></span><button type="button" class="no"></button><button type="button" class="yes"></button></div>';
    el.addEventListener('click', e => {
      const p = S.play;
      if (!p) return;
      if (e.target.closest('.sc-x')) { if (p.trial) inviteDone(); stopPlay(); paintCap(); return; }
      if (e.target.closest('.sc-ask .no')) { inviteDone(); stopPlay(); paintCap(); return; }
      if (e.target.closest('.sc-ask .yes')) {
        // 打開＝開關打開、這一則從頭念
        readPass(p.pass);
        return;
      }
      if (e.target.closest('.sc-text') && !el.classList.contains('sc-ambient')) openCard({ pass: p.pass, back: { kind: 'list' } });
    });
    stage.append(el);
    S.cap = el;
    return el;
  }
  /** 字幕卡上固定的字（× 的說明、試播問句與兩顆鈕）照介面語言；換語言時跟著換。 */
  function capTexts(el) {
    const set = (q, v, attr) => { const e = el.querySelector(q); if (!e) return; if (attr) { if (e.getAttribute(attr) !== v) e.setAttribute(attr, v); } else if (e.textContent !== v) e.textContent = v; };
    set('.sc-x', tr('關閉這則故事'), 'aria-label');
    set('.sc-ask span', tr('之後每段都這樣播？'));
    set('.sc-ask .no', tr('不用'));
    set('.sc-ask .yes', tr('打開'));
  }
  function capVisible() {
    if (document.hidden) return false;
    const p = document.getElementById('storyPanel');
    if (p && !p.hidden) return false;
    if (mobile() && (bodyHas('sheet-open') || alertOpen())) return false;
    return !bodyHas('ride-picking');
  }
  /** 字幕的字。中文只在詞語之間換行：每個片段（R.phrases）自己不換行，片段之間放 <wbr>；textContent 還是原文。
   *  不用 word-break:keep-all，WebKit 會在引號旁邊斷開。 */
  function fillCap(el, page, lang) {
    if (el.textContent === page) return;
    const parts = lang === 'zh' ? R.phrases(page) : [page];
    if (parts.length < 2) { el.textContent = page; return; }
    const doc = el.ownerDocument;
    el.replaceChildren(...parts.flatMap(part => {
      const span = doc.createElement('span');
      span.textContent = part;
      if (part.length <= 10) span.style.whiteSpace = 'nowrap'; // 更長的窄畫面可能放不下，讓它照一般規則換行
      return [span, doc.createElement('wbr')];
    }).slice(0, -1));
  }
  function paintCap() {
    const p = S.play;
    root.RideStories?.paint(p);
    if (!p) { if (S.cap) S.cap.hidden = true; return; }
    const el = capEl();
    if (!el) return;
    if (!available() || !capVisible()) { el.hidden = true; return; }
    const s = st();
    const amb = !!(s && s.ambient);
    el.classList.toggle('sc-ambient', amb);
    el.classList.toggle('sc-mobile', mobile());
    const name = el.querySelector('.sc-name'), text = el.querySelector('.sc-text'), ask = el.querySelector('.sc-ask');
    capTexts(el);
    // 同 App：名稱那一頁上面放地點與哪側看得到，之後放名稱。都照字幕的語言（p.cap）
    const label = p.index === 0 ? p.cap.tag : p.cap.story.name;
    if (name.textContent !== label) name.textContent = label;
    const page = p.pages[p.index] || '';
    fillCap(text, page, p.cap.story.lang);
    el.lang = p.cap.story.lang === 'zh' ? 'zh-TW' : p.cap.story.lang; // 字型與斷行照字幕的語言
    ask.hidden = !p.trial || amb;
    const shown = el.hidden;
    el.hidden = false;
    place(el);
    if (shown) relayout(); // 剛出現這一拍旁邊的鈕可能還在搬（見 relayout）
  }
  // 字幕位置要讓開的東西會在字幕出現之後才動：觀看鈕是 view-controls.js 晚一點才放進 #mapActions 那排（手機橫放跟車時，
  // 字幕第一次量的時候它還不在，字幕就壓在它上面，等下一秒重排才讓開；verify_view_btn_side_entry 量到過），
  // 跟車欄開合、卡片開關、放空也會改 body 的 class 讓那排鈕換位置。這些變動一發生就隔兩拍再量一次。
  let relayId = 0;
  function relayout() {
    if (relayId) return;
    relayId = root.requestAnimationFrame(() => root.requestAnimationFrame(() => { relayId = 0; paintCap(); }));
  }
  /** 照當下版面量位置：電腦跟車＝地圖下方「隨機跟隨」上面；電腦放空＝站台帶上面、空出來那塊的正中間；
   *  手機放空＝左下跟車卡上面；手機跟車＝頂部時間膠囊下面、讓開右邊那排鈕。 */
  function place(el) {
    const box = el.offsetParent || el.parentElement;
    if (!box) return;
    const vis = q => {
      const e = typeof q === 'string' ? document.querySelector(q) : q;
      if (!e || e.hidden || e.closest('[hidden]')) return null;
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    };
    const B = box.getBoundingClientRect();
    const s = st();
    const amb = !!(s && s.ambient), mob = mobile();
    let L = B.left + 10, Rr = B.right - 10, maxW, top = null, bottom = null, center = null;
    const sheet = !mob ? vis(document.querySelector('.board:not([hidden])')) : null;
    if (sheet && sheet.left > B.left + B.width / 2) Rr = Math.min(Rr, sheet.left - 12);
    const rail = !mob ? vis('#viewDock .view-rail') : null;
    if (rail && rail.left > B.left + B.width / 2) Rr = Math.min(Rr, rail.left - 10);
    const fp = vis('#followPanel') || vis('#freqCard');
    const ctl = bodyHas('zen-ui') && vis('#zenBar') || vis('.controls'); // 放空時下方換成 ride/zen.js 那一排
    if (!mob && !amb) {
      const rb = vis('#randBtn'), sb = vis('#santaBtn'); // 12/1～1/6「找聖誕老人」疊在「隨機跟隨」正上方，字幕要排在它上面
      bottom = rb ? Math.min(rb.top, sb ? sb.top : rb.top) - 10 : ctl ? ctl.top - 12 : B.bottom - 16;
      center = rb ? rb.left + rb.width / 2 : null;
      if (fp && fp.left < B.left + B.width / 2 && fp.right + 12 + 160 <= Rr && fp.bottom > bottom - 60) L = Math.max(L, fp.right + 12);
      maxW = 580;
    } else if (!mob && amb) {
      bottom = (ctl ? ctl.top : B.bottom) - 12;
      if (fp && fp.right < B.left + B.width / 2) L = Math.max(L, fp.right + 16);
      maxW = 660;
    } else if (mob && amb) {
      bottom = (fp ? fp.top : ctl ? ctl.top : B.bottom - 8) - 10;
      if (fp) L = Math.max(L, fp.left);
      maxW = 420;
    } else {
      const badge = vis('#statBadge');
      top = (badge ? badge.bottom : B.top + 56) + 10;
      for (const q of ['#mapActions > *', '#followLockBtn', '#viewSettingsBtn']) {
        for (const e of document.querySelectorAll(q)) {
          const r = vis(e);
          if (r && r.left > B.left + B.width / 2 && r.top < top + 140 && r.bottom > top - 4) Rr = Math.min(Rr, r.left - 8);
        }
      }
      L = B.left + 8;
      maxW = 520;
    }
    const w = Math.max(160, Math.min(maxW, Rr - L));
    let x = center == null ? L + (Rr - L - w) / 2 : Math.min(Math.max(center - w / 2, L), Rr - w);
    el.style.width = w + 'px';
    el.style.left = Math.round(x - B.left - box.clientLeft) + 'px';
    const h = el.offsetHeight;
    const y = top != null ? top : bottom - h;
    el.style.top = Math.round(Math.max(B.top + 6, y) - B.top - box.clientTop) + 'px';
  }

  // ── 車次卡「沿途故事」那一列 ──
  function trainCardRow(train) {
    S.cardTr = train || null;
    if (available() && train && SCHED.has(train.sys) && !book()) ensureBook();
    S.lastTcHtml = null;
    renderTcRow();
  }
  /** 車次卡（班表車 #tcStories）與捷運跟車卡（#fcStories）的「沿途故事」那一列，同 App StoryTrainRow：幾則＋下一則（班表車加「約幾點」）。 */
  function renderTcRow() {
    const c = S.ctx, f = S.follow;
    const rowHtml = () => {
      const next = f.next(), clock = next ? passClock(c, next) : '';
      const nextText = !next ? '' : clock ? tr('下一則：{name}・約 {time}', { name: next.story.name, time: clock }) : tr('下一則：{name}', { name: next.story.name });
      return '<span class="rl">' + esc(tr('沿途故事')) + '</span><b>' + esc(tr('{n} 則', { n: f.count })) + '</b><span class="rs">' + esc(nextText) +
        '</span><span class="chev" aria-hidden="true">›</span>';
    };
    const on = available() && c && f;
    const tc = on && c.kind === 'sched' && S.cardTr === c.tr ? rowHtml() : '';
    const fc = on && c.kind === 'metro' ? rowHtml() : '';
    for (const [id, html, key] of [['tcStories', tc, 'lastTcHtml'], ['fcStories', fc, 'lastFcHtml']]) {
      const el = document.getElementById(id);
      if (!el || html === S[key]) continue;
      S[key] = html;
      el.innerHTML = html;
      el.hidden = !html;
    }
  }

  // ── 車站卡「這站的故事」那一列 ──
  function stationStories(name, systems) {
    const B = book();
    if (!B) return [];
    const k = norm(name);
    return B.stories.filter(s => s.stations.length === 1 && norm(s.stations[0]) === k && (!systems || !systems.length || systems.includes(s.system)))
      .map((s, i) => [s, i]).sort((a, b) => a[0].rank - b[0].rank || a[1] - b[1]).map(x => x[0]);
  }
  /** 清單標題、回看板那顆鈕的站名：照介面語言（同故事卡上的站名；中文照原字）。 */
  function stationLabel(name, systems) {
    const s = stationStories(name, systems)[0];
    if (s) return s.labels.station(s.system, s.stations[0]);
    const v = call('stationName', name, (systems || [])[0]);
    return typeof v === 'string' && v ? v : name;
  }
  function boardRowHtml(name, systems) {
    if (!available() || !name) return '';
    if (!book()) { ensureBook(); return ''; }
    const list = stationStories(name, systems);
    if (!list.length) return '';
    return '<button type="button" class="story-brow" data-story-stn="' + esc(name) + '" data-story-sys="' + esc((systems || []).join(',')) + '">' +
      '<b>' + esc(tr('這站的故事')) + '</b><span class="rs">' + esc(list.length === 1 ? list[0].name : tr('{n} 則', { n: list.length })) + '</span>' +
      '<span class="chev" aria-hidden="true">›</span></button>';
  }

  // ── 沿途清單、這站的故事、全文卡（.board 家族的面板 #storyPanel） ──
  function openList() { openView({ kind: 'list', seen: false }); }
  function openStation(name, systems, boardSt) { // 同 App：這站只有一則就直接開全文
    const list = stationStories(name, systems);
    if (list.length === 1) openCard({ story: list[0], back: { kind: 'board', name, boardSt } });
    else openView({ kind: 'stn', name, systems, boardSt });
  }
  function openCard(v) { openView(Object.assign({ kind: 'card' }, v)); }
  function openView(view) {
    const el = document.getElementById('storyPanel');
    if (!el || !available()) return;
    const wasOpen = !el.hidden;
    if (!wasOpen) call('notePanelOpener', 'storyPanel');
    call('soloPanel', 'story'); // 手機：關掉其他底部面板
    if (!mobile()) for (const n of ['closeBoard', 'closeFavPanel', 'closeRidePanel', 'closeExplorePanel', 'closeTrackPanel', 'closeTodayPanel',
      'closeDelayHist', 'closePinCard', 'closeNearbyStations', 'closeSugarCard', 'closeBusStopPanel', 'closeSearchPanel']) call(n);
    S.view = view;
    el.hidden = false;
    el.onclick = onPanelClick;
    renderPanel(true);
    call('updateSheetOpenClass');
    if (!wasOpen) call('panelFocusIn', 'storyPanel');
    paintCap();
  }
  /** [handover]＝別的面板正在接手（主程式 notePanelOpener／soloPanel 叫的）：焦點不搬回這個面板的入口。 */
  function closePanel(handover) {
    // 主程式每開一張面板都會先叫這裡（handover）：面板要等這一拍畫出來，兩幀後馬上重排字幕讓開它，不等下一秒的 tick
    if (handover) root.requestAnimationFrame(() => root.requestAnimationFrame(paintCap));
    const el = document.getElementById('storyPanel');
    if (!el || el.hidden) { S.view = null; return; }
    const back = handover ? null : call('panelFocusBack', 'storyPanel');
    el.hidden = true; el.innerHTML = ''; el.onclick = null;
    S.view = null; S.lastPanelHtml = '';
    call('updateSheetOpenClass');
    if (typeof back === 'function') back();
    paintCap();
  }
  function head(title) {
    return '<h3><span>' + esc(title) + '</span><button class="close" type="button" aria-label="' + esc(tr('關閉')) + '">×</button></h3>';
  }
  function followLabel(c) {
    if (!c) return '';
    if (c.kind === 'sched') {
      const kind = call('trainDisplayKind', c.tr) || c.tr.typeName || '';
      const no = call('trainDisplayNo', c.tr) || c.tr.train;
      return (kind ? kind + ' ' : '') + no;
    }
    return call('metroLineFullLabel', c.ln) || c.ln.name || '';
  }
  function listHtml(v) {
    const c = S.ctx, f = S.follow;
    if (!c || !f) return head(tr('沿途故事')) + '<div class="sp-empty">' + esc(tr('沒有在跟車。跟著一班車，這裡會列出它沿途經過的故事。')) + '</div>';
    const items = v.seen ? f.passes.filter(p => p.story.notifiable) : f.passes;
    let h = head(tr('{train} 沿途故事', { train: followLabel(c) })) +
      '<div class="sp-seg" role="group" aria-label="' + esc(tr('篩選')) + '"><button type="button" data-seen="0" class="' + (v.seen ? '' : 'on') + '" aria-pressed="' + !v.seen + '">' + esc(tr('全部 {n}', { n: f.count })) + '</button>' +
      '<button type="button" data-seen="1" class="' + (v.seen ? 'on' : '') + '" aria-pressed="' + !!v.seen + '">' + esc(tr('車上看得到 {n}', { n: f.seenCount })) + '</button></div>';
    let lastState = null;
    for (const p of items) {
      const state = f.state(p);
      const label = state === lastState ? '' : state === 'past' ? tr('經過了') : state === 'now' ? tr('現在') : tr('接下來');
      lastState = state;
      const clock = passClock(c, p);
      const time = clock ? (state === 'ahead' ? tr('約 {time}', { time: clock }) : clock) : '';
      h += '<button type="button" class="sp-li ' + state + (c.kind === 'sched' ? '' : ' nost') + '" data-i="' + f.passes.indexOf(p) + '">' +
        (c.kind === 'sched' ? '<i>' + esc(label) + '</i>' : '') +
        '<span>' + esc(p.story.name) + '<small>' + esc(p.tag) + '</small></span><em>' + (c.kind === 'sched' ? esc(time) : esc(label)) + '</em></button>';
    }
    if (!items.length) h += '<div class="sp-empty">' + esc(tr('這一班沿途沒有車上看得到的故事。')) + '</div>';
    return h;
  }
  function stnHtml(v) {
    const list = stationStories(v.name, v.systems);
    const label = stationLabel(v.name, v.systems);
    let h = head(tr('{station}站的故事', { station: label }));
    for (const s of list) h += '<button type="button" class="sp-li nost" data-id="' + esc(s.id) + '"><span>' + esc(s.name) + '<small>' + esc(s.visibleLabel) + '</small></span><em></em></button>';
    if (!list.length) h += '<div class="sp-empty">' + esc(tr('這站沒有故事。')) + '</div>';
    if (v.boardSt) h += '<button type="button" class="sp-foot" data-back="board">' + esc(tr('‹ 回{station}看板', { station: label })) + '</button>';
    return h;
  }
  function podcastHtml(storyId, expanded) {
    if (uiLang() !== 'zh') return ''; // 節目是中文的：英日韓介面不出這一節（同 App）
    const episodes = S.podcasts?.byStory.get(storyId);
    if (!episodes) return '';
    const limit = 3;
    const visible = expanded ? episodes : episodes.slice(0, limit);
    const rows = visible.map(e =>
      '<a href="' + esc(e.url) + '" target="_blank" rel="noopener noreferrer" aria-label="' + esc(S.podcasts.show + ' EP' + e.ep + ' ' + e.title) + '">' +
      '<span><b>EP' + e.ep + '　' + esc(e.note) + '</b><small>' + esc(e.date) + '・' + e.minutes + ' 分</small></span>' +
      '<span aria-hidden="true">↗</span></a>');
    const more = !expanded && episodes.length > limit ? '<button type="button" class="sp-podcast-more">再看 ' + (episodes.length - limit) + ' 集</button>' : '';
    return '<section class="sp-podcast"><h4>延伸收聽：' + esc(S.podcasts.show) + '</h4>' + rows.join('') + more + '</section>';
  }
  function askHtml(storyId) {
    const q = uiLang() === 'zh' && S.ask && S.ask[storyId];
    return typeof q === 'string' && q ? '<section class="sp-ask"><h4>聽完說說看</h4><p>' + esc(q) + '</p></section>' : '';
  }
  function cardHtml(v) {
    const story = v.pass ? v.pass.story : v.story;
    if (!story) return head(tr('沿線小故事'));
    const text = v.pass ? v.pass.text : story.story;
    const placeLine = v.pass ? v.pass.placeLine : story.placeLine;
    let h = head(tr('沿線小故事')) + '<div class="sp-card">' +
      '<div class="sp-name">' + esc(story.name) + '</div>' +
      '<div class="sp-tags">' + (story.category ? '<span class="sp-tag">' + esc(story.category) + '</span>' : '') +
      '<span class="sp-tag' + (story.notifiable ? ' ok' : '') + '">' + esc(v.pass ? v.pass.seen : story.visibleLabel) + '</span></div>' +
      '<div class="sp-place">' + esc(placeLine) + '</div>' +
      (story.intro ? '<p class="sp-intro">' + esc(story.intro) + '</p>' : '') +
      '<p class="sp-text">' + esc(text) + '</p>';
    h += askHtml(story.id) + podcastHtml(story.id, v.podOpen);
    if (story.sources.length) {
      // 出處的標題照原文（多半是中文網頁的標題），只有「出處：」跟著介面語言
      h += '<div class="sp-src">' + story.sources.map(s => {
        const u = safeUrl(s.url);
        return esc(tr('出處：')) + (u ? '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(s.title) + ' ↗</a>' : esc(s.title));
      }).join('<br>') + '</div>';
    }
    h += '</div>';
    const back = v.back || null;
    if (back && back.kind === 'list' && S.follow) h += '<button type="button" class="sp-foot" data-back="list">' + esc(tr('這班車沿途 {n} 則故事 ›', { n: S.follow.count })) + '</button>';
    else if (back && back.kind === 'stn') h += '<button type="button" class="sp-foot" data-back="stn">' + esc(tr('‹ {station}站的故事', { station: stationLabel(back.name, back.systems) })) + '</button>';
    else if (back && back.kind === 'board' && back.boardSt) h += '<button type="button" class="sp-foot" data-back="board">' + esc(tr('‹ 回{station}看板', { station: stationLabel(back.name) })) + '</button>';
    return h;
  }
  function renderPanel(force) {
    const el = document.getElementById('storyPanel');
    const v = S.view;
    if (!el || el.hidden || !v) return;
    const html = v.kind === 'list' ? listHtml(v) : v.kind === 'stn' ? stnHtml(v) : cardHtml(v);
    if (!force && html === S.lastPanelHtml) return; // 內容沒變不重寫：每秒重寫會讓點擊落空
    const keep = !force ? el.scrollTop : 0;
    S.lastPanelHtml = html;
    el.innerHTML = html;
    el.scrollTop = keep;
    if (force && v.kind === 'list') {
      const now = el.querySelector('.sp-li.now') || el.querySelector('.sp-li.ahead');
      if (now) now.scrollIntoView({ block: 'center' });
    }
  }
  function onPanelClick(e) {
    const v = S.view;
    if (!v) return;
    if (e.target.closest('h3 .close')) { closePanel(); return; }
    if (e.target.closest('.sp-podcast-more')) {
      const firstNew = e.currentTarget.querySelectorAll('.sp-podcast a').length;
      v.podOpen = true;
      renderPanel(false);
      e.currentTarget.querySelectorAll('.sp-podcast a')[firstNew]?.focus();
      return;
    }
    const seg = e.target.closest('.sp-seg button');
    if (seg) { v.seen = seg.dataset.seen === '1'; renderPanel(true); return; }
    const li = e.target.closest('.sp-li');
    if (li) {
      if (v.kind === 'list' && S.follow) {
        const p = S.follow.passes[+li.dataset.i];
        if (p) openCard({ pass: p, back: { kind: 'list', seen: v.seen } });
      } else if (v.kind === 'stn' && book()) {
        const s = book().story(li.dataset.id);
        if (s) openCard({ story: s, back: v });
      }
      return;
    }
    const back = e.target.closest('.sp-foot');
    if (back) {
      const k = back.dataset.back;
      if (k === 'list') openView({ kind: 'list', seen: !!(v.back && v.back.seen) });
      else if (k === 'stn' && v.back) openView(v.back);
      else if (k === 'board') { const bs = v.boardSt || (v.back && v.back.boardSt); if (bs) { closePanel(); call('openBoard', bs); } }
    }
  }

  // ── 觀看設定「畫面」那一列（背景音樂下面） ──
  function makeRow() {
    const row = document.createElement('button');
    row.className = 'ms-row'; row.id = 'storyRow'; row.type = 'button'; row.setAttribute('role', 'switch');
    row.setAttribute('data-i18n-skip', ''); // 字由 syncRow 照語言寫
    row.innerHTML = '<span class="sr-copy"><b></b><small></small></span><span class="toggle"></span>';
    row.addEventListener('click', () => setAuto(!S.auto));
    S.row = row;
    const vol = makeVolRow();
    syncRow();
    const place = () => {
      let a = document.querySelector('.ms-row[data-proxy="musicBtn"]');
      if (!a) return false;
      if (a.nextElementSibling && a.nextElementSibling.id === 'homeOpeningRow') a = a.nextElementSibling;
      if (a.nextElementSibling !== row) a.after(row);
      if (row.nextElementSibling !== vol) row.after(vol);
      return !!root.railViewControls;
    };
    if (!place()) { let n = 0; const iv = setInterval(() => { if (place() || ++n > 120) clearInterval(iv); }, 500); }
  }
  const setText = (el, v) => { if (el && el.textContent !== v) el.textContent = v; };
  function syncRow() {
    if (!S.row) return;
    S.row.hidden = !available();
    setText(S.row.querySelector('.sr-copy b'), tr('沿線小故事'));
    setText(S.row.querySelector('.sr-copy small'), tr('跟車或放空時，車開進有故事的路段就出字幕、念出來'));
    const tg = S.row.querySelector('.toggle');
    if (tg) tg.classList.toggle('on', S.auto);
    S.row.setAttribute('aria-checked', String(S.auto));
    syncVolume();
  }

  // ── 朗讀音量（12-01，同 App 設定頁「朗讀聲音」下面那一列）：主位置在「畫面」的「沿線小故事」下面；
  //    就地捷徑只有一處＝配樂情境「現在播放」裡背景音樂音量的下面那支（同 App 音樂播放器），沿線小故事開著才出現。兩支同一個值。
  //    網站只有故事會念（車種介紹是字卡、沒有到站廣播），所以只管 S.audio。 ──
  function makeVolRow() {
    const row = document.createElement('div');
    row.className = 'ms-row story-vol-row'; row.id = 'storyVolRow';
    row.setAttribute('data-i18n-skip', ''); // 字由 syncVolume 照語言寫
    row.innerHTML = '<span class="sr-copy"><b></b><small></small></span><input type="range" min="0" max="100" step="1">';
    bindVolume(row.querySelector('input'));
    S.volRow = row;
    return row;
  }
  /** 配樂情境「現在播放」那一區（主程式 mplEnsureShell 建殼時叫一次）：背景音樂音量下面加一列，跟它的滑桿對齊（index.html .mpl-now-ctl 的格線）。 */
  function mountMusicVolume(ctl) {
    if (!ctl || document.getElementById('mplStoryVol')) return;
    const row = document.createElement('div');
    row.className = 'mpl-sv'; row.id = 'mplStoryVol'; row.hidden = true;
    row.setAttribute('data-i18n-skip', '');
    row.innerHTML = '<span class="mpl-sv-l"></span><input type="range" class="mpl-vol" min="0" max="100" step="1"><span class="mpl-now-num"></span>';
    bindVolume(row.querySelector('input'));
    ctl.append(row);
    syncVolume();
  }
  /** 拖的時候就生效：念到一半也馬上變大變小。 */
  function bindVolume(input) {
    input.addEventListener('input', () => setVolume((+input.value) / 100));
  }
  function setVolume(v) {
    const raw = R.volumeStored(v);
    S.vol = R.volume(raw);
    store.set(KEY_VOLUME, raw);
    applyVolume();
    syncVolume();
    if (S.prev) { try { S.prev.volume = S.vol; } catch {} }
    if (!bodyHas('music-volume-unavailable')) {
      if (!S.vol) unduck();
      else if (S.prev || (S.play?.voice && S.audio && !S.audio.paused)) duck();
    }
    root.dispatchEvent?.(new CustomEvent('rail-story-volume'));
  }
  function syncVolume() {
    const title = tr('朗讀音量'), pct = String(Math.round(S.vol * 100));
    if (S.volRow) {
      S.volRow.hidden = !available();
      setText(S.volRow.querySelector('.sr-copy b'), title);
      setText(S.volRow.querySelector('.sr-copy small'), tr('念故事的音量，跟背景音樂分開調。'));
    }
    const m = document.getElementById('mplStoryVol');
    if (m) {
      m.hidden = !(available() && S.auto);
      setText(m.querySelector('.mpl-sv-l'), title);
      setText(m.querySelector('.mpl-now-num'), pct);
    }
    for (const i of document.querySelectorAll('#storyVolRow input, #mplStoryVol input')) {
      if (i.getAttribute('aria-label') !== title) i.setAttribute('aria-label', title);
      if (document.activeElement !== i && i.value !== pct) i.value = pct; // 正在拖的那支不去動它
    }
  }

  // ── 「更多」→「語言」下面：朗讀的語言、朗讀聲音、字幕的語言（同 App 設定頁；兩個語言不用通行證，換聲音要） ──
  const LANG_ROWS = [
    { id: 'storyVoiceLangRow', key: KEY_VOICE_LANG, title: '朗讀的語言', note: '沿線小故事念哪一種語言。', now: voiceLangNow },
    { id: 'storyCaptionLangRow', key: KEY_CAPTION_LANG, title: '字幕的語言', note: '播放時字幕用哪一種語言。故事卡照上面的介面語言。', now: captionLangNow },
  ];
  const LANG_LABEL = { zh: '中文', en: '英文', ja: '日文', ko: '韓文' };
  function makeLangRows() {
    S.langRows = LANG_ROWS.map(def => {
      const row = document.createElement('div');
      row.className = 'ms-row story-lang-row'; row.id = def.id;
      row.setAttribute('data-i18n-skip', ''); // 字由 syncLangRows 照語言寫
      row.innerHTML = '<span class="sr-copy"><b></b><small></small></span><span class="seg" role="group">' +
        R.LANGS.map(l => '<button type="button" data-story-lang="' + l + '"></button>').join('') + '</span>';
      row.addEventListener('click', e => {
        const b = e.target.closest('button[data-story-lang]');
        if (!b) return;
        e.stopPropagation();
        pickLang(def, b.dataset.storyLang);
      });
      return { def, row };
    });
    // 朗讀聲音（12-07，同 App 設定「朗讀聲音」）：排在「朗讀的語言」下面，四個聲音；每種語言的預設聲音人人免費，換別的要通行證
    const vr = S.voiceRow = document.createElement('div');
    vr.className = 'ms-row story-voice-row'; vr.id = 'storyVoiceRow';
    vr.setAttribute('data-i18n-skip', ''); // 字由 syncVoiceRow 照語言寫
    vr.innerHTML = '<span class="sr-copy"><b><span class="sv-title"></span><span class="sv-pass"></span></b><small></small></span><span class="seg" role="group">' +
      R.VOICES.map(v => '<button type="button" data-story-voice="' + v + '"></button>').join('') + '</span>';
    vr.addEventListener('click', e => {
      const b = e.target.closest('button[data-story-voice]');
      if (!b) return;
      e.stopPropagation();
      pickVoice(b.dataset.storyVoice);
    });
    syncLangRows();
    const place = () => {
      const a = document.querySelector('#moreBody [data-act="language"]') || document.querySelector('[data-act="language"]');
      if (!a) return false;
      let prev = a;
      for (const row of [S.langRows[0].row, vr, S.langRows[1].row]) { if (prev.nextElementSibling !== row) prev.after(row); prev = row; }
      return true;
    };
    if (!place()) { let n = 0; const iv = setInterval(() => { if (place() || ++n > 120) clearInterval(iv); }, 500); }
  }
  /** 選中的是「現在會念的」那個聲音（沒通行證＝預設，存著的選擇不顯示）；沒通行證時標題旁標「通行證」。每秒看一次通行證與朗讀語言有沒有變。 */
  function syncVoiceRow() {
    const row = S.voiceRow;
    if (!row) return;
    const pass = hasPass(), cur = speakerNow(), title = tr('朗讀聲音');
    S.voiceRowKey = lang() + '|' + pass + '|' + cur;
    row.hidden = !available();
    setText(row.querySelector('.sv-title'), title);
    setText(row.querySelector('.sv-pass'), pass ? '' : tr('通行證'));
    setText(row.querySelector('.sr-copy small'), tr('念故事的聲音。預設的免費，換別的聲音要通行證。'));
    const seg = row.querySelector('.seg');
    if (seg.getAttribute('aria-label') !== title) seg.setAttribute('aria-label', title);
    for (const b of row.querySelectorAll('button[data-story-voice]')) {
      setText(b, tr(R.voiceLabel(b.dataset.storyVoice)));
      const on = b.dataset.storyVoice === cur;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  /** 選了一個聲音：沒通行證點預設以外的＝開通行證頁（同 App；買了就照剛剛點的換）；有通行證＝記在現在的朗讀語言底下，馬上用新的聲音念。 */
  function pickVoice(v) {
    const l = voiceLangNow();
    if (!R.VOICES.includes(v)) return;
    if (v !== R.defaultVoice(l) && !hasPass()) { call('plusGateOpen', 'story-voice', () => pickVoice(v)); return; }
    const before = speakerNow();
    store.set(R.speakerKey(l), v);
    syncVoiceRow();
    prime(); // 這一下點擊順便解鎖聲音（iOS）
    if (speakerNow() !== before) revoice();
  }
  function syncLangRows() {
    syncVoiceRow();
    if (!S.langRows) return;
    for (const { def, row } of S.langRows) {
      row.hidden = !available();
      setText(row.querySelector('.sr-copy b'), tr(def.title));
      setText(row.querySelector('.sr-copy small'), tr(def.note));
      const seg = row.querySelector('.seg');
      if (seg.getAttribute('aria-label') !== tr(def.title)) seg.setAttribute('aria-label', tr(def.title));
      const cur = def.now();
      for (const b of row.querySelectorAll('button[data-story-lang]')) {
        setText(b, tr(LANG_LABEL[b.dataset.storyLang]));
        const on = b.dataset.storyLang === cur;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
  }
  /** 選了一種語言：跟介面一樣＝不存（之後跟著介面走）。字幕的語言：正在播的那一則照新的字從頭播；朗讀的語言：正在念的那一則從這一頁改用新語言接著念，沒在念就念一句試聽（revoice）。 */
  function pickLang(def, l) {
    const before = voiceLangNow();
    const v = R.voiceLangStored(l, uiLang());
    if (v) store.set(def.key, v); else store.del(def.key);
    syncLangRows();
    if (def.key === KEY_CAPTION_LANG) {
      if (captionLangNow() !== uiLang()) ensureBook(captionLangNow());
      restartPlay();
    } else {
      prime(); // 這一下點擊順便解鎖聲音（iOS）
      if (voiceLangNow() !== before) revoice();
    }
  }

  // ── 主程式呼叫的入口 ──
  /** 捷運跟車卡每次更新時送進來（主程式 updateFreqCard）：下一站、終點、環線方向。 */
  function noteMetro(ln, info) {
    if (!ln || !info) return;
    S.metro = { ln, next: info.nextName, dest: info.termName, routeDirection: info.loop ? info.routeDirection : null, done: !!info.done, at: Date.now() };
  }
  let started = false;
  function init() {
    if (started) return;
    started = true;
    S.auto = store.get(KEY_AUTO) === '1';
    S.vol = R.volume(store.get(KEY_VOLUME));
    S.lang = uiLang();
    makeRow();
    makeLangRows();
    const panel = document.getElementById('storyPanel');
    if (panel) panel.setAttribute('data-i18n-skip', ''); // 面板的字照語言畫好；故事名稱剛好等於字典的鍵時也不被換掉
    if (available()) ensureBook(); // 理由同 step() 開頭：別等第一次開看板才載
    document.addEventListener('pointerdown', onGesture, true);
    document.addEventListener('keydown', onGesture, true);
    // 車次卡那一列、車站卡那一列：看板每隔一陣子整張重畫，所以用委派
    document.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('#tcStories, #fcStories, .story-brow');
      if (!t) return;
      e.stopPropagation(); e.preventDefault();
      if (t.id === 'tcStories' || t.id === 'fcStories') { openList(); return; }
      const s = st();
      openStation(t.dataset.storyStn, (t.dataset.storySys || '').split(',').filter(Boolean), s && s.boardStation ? s.boardStation : null);
    }, true);
    document.addEventListener('visibilitychange', paintCap);
    new MutationObserver(relayout).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const actions = document.getElementById('mapActions');
    // 觀看鈕是「插進」這排、再改 class 搬到跟車欄左邊，排本身的大小不一定變，所以看子節點與它們的 class／style
    if (actions) new MutationObserver(relayout).observe(actions, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
    const ad = document.getElementById('alertDetail'); // 公告一展開就收字幕（見 alertOpen）
    if (ad) new MutationObserver(relayout).observe(ad, { attributes: true, attributeFilter: ['hidden'] });
    root.addEventListener('resize', paintCap);
    setInterval(tick, 1000);
  }

  /** 主程式 setLanguage 換完語言時叫：設定列的字、字幕卡、路線照新的語言（不等下一秒）。 */
  function onLangChanged() {
    try { langChanged(); syncRow(); syncLangRows(); paintCap(); } catch (e) {}
  }

  function readPass(pass) {
    if (S.play?.pass.story.id === pass.story.id && !S.play.trial) return;
    const cap = capOf(pass), pages = R.playPages(cap);
    if (!pages.length) return;
    if (S.play) stopPlay();
    if (!S.auto) setAuto(true);
    S.played.add(pass.story.id);
    S.play = { pass, cap, pages, index: 0, endsAt: Date.now() + pageMs(pages[0], cap), voice: false, cuts: null, trial: false };
    startVoice(pass);
    paintCap();
  }
  // 乘車頁沿用跟車中的播放器、已讀紀錄、朗讀語言與通行證規則。
  const ride = {
    setVolume, tick, pickVoice, hasPass, fillCap,
    settings: () => ({ auto:S.auto, volume:S.vol, voice:voiceLangNow(), caption:captionLangNow(), speaker:speakerNow(), follow:S.follow }),
    language: (caption, l) => pickLang(LANG_ROWS[caption ? 1 : 0], l),
    toggle() { setAuto(!S.auto); tick(); },
    read(pass) { if (S.follow?.passes.includes(pass)) readPass(pass); },
    close() { stopPlay(); paintCap(); },
    /** 車上播報站名時，念到一半的故事停住；播報完從停的地方接著念，時限往後延。 */
    hold(on) {
      const a = S.audio, p = S.play;
      if (on) {
        if (S.held || !p?.voice || !a || a.paused || a.ended) return;
        a.pause(); S.held = { p, at: Date.now() };
      } else if (S.held) {
        const h = S.held; S.held = null;
        if (S.play !== h.p || !p.voice || !a?.paused) return;
        p.endsAt += Date.now() - h.at;
        try { a.play()?.catch?.(() => {}); } catch (e) {}
      }
    }
  };
  root.RailStoriesUI = { init, noteMetro, trainCardRow, boardRowHtml, closePanel, langChanged: onLangChanged, mountMusicVolume, syncVolume, prepareMusic, musicScale: () => S.duck?.vol ? DUCK : 1, ride, _s: S, _tick: tick };
})(typeof globalThis === 'object' ? globalThis : this);
