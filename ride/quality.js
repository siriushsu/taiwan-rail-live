// 列車視角的畫質分四級。電腦從精細開始；手機和平板先認出是哪一種裝置，一開始就用它跑得動的那一級。
// 開車後量實際速度，跟不上就降級並記在這台裝置。電腦忙完會自己升回來。手動選過就照手動的。
(() => {
  'use strict';
  // pixels、ratio：畫布上限。fps：每秒最多幾格。leaf：遠處樹葉的省略門檻，越大省略越多。
  const LEVELS = {
    fine: {pixels:175e4, ratio:1.7, fps:60, leaf:1},
    standard: {pixels:88e4, ratio:1.35, fps:60, leaf:1},
    smooth: {pixels:62e4, ratio:1.35, fps:30, leaf:8},
    light: {pixels:50e4, ratio:1.1, fps:30, leaf:8}
  };
  const order = Object.keys(LEVELS);
  const KEY = 'trainmap-ride-quality', AUTO = KEY + '-auto', LIVE = KEY + '-live', LITE = 'trainmap-ride-lite';
  const known = level => Object.hasOwn(LEVELS, level) ? level : '';
  function load(key, box = 'localStorage') {
    try { return window[box].getItem(key); } catch { return null; }
  }
  function save(key, value, box = 'localStorage') {
    try { value ? window[box].setItem(key, value) : window[box].removeItem(key); } catch {}
  }

  let chosen = known(load(KEY)), result = null, now = 'standard', view = null, panel = null;
  try { result = JSON.parse(load(AUTO)); } catch {}
  if (result?.until > Date.now() + 8 * 864e5) result.hold = true; // 記三十天的是當掉過，舊紀錄沒寫明

  const desk = () => matchMedia('(pointer:fine)').matches;
  // 跑不動時降到哪一級。順暢畫一格的時間跟標準差不多，手機要直接到輕量才會變快。
  const lower = level => level === 'standard' && !desk() ? 'light' : order[order.indexOf(level) + 1];
  // 手機第一次搭車從哪一級開始：看顯示晶片，讀不到型號的 iPhone 看螢幕大小與系統版本。
  // 界線以實機量過的 Mali-G68 為準：它適合輕量。明顯比它快的用順暢，再快的用標準。
  // 認不出來的用標準，交給 meter 量。
  function gpu() {
    try {
      const gl = document.createElement('canvas').getContext('webgl'), info = gl?.getExtension('WEBGL_debug_renderer_info');
      const name = gl ? String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : '';
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return name;
    } catch { return ''; }
  }
  // 每一列是 [從哪個型號起, 級別]，由大到小找第一個符合的。同一代的中階型號比前一代旗艦慢，所以不是越大越快。
  const ADRENO = [[820, 'standard'], [800, 'smooth'], [725, 'standard'], [720, 'smooth'], [700, 'light'], [640, 'smooth'], [0, 'light']];
  const MALI = [[600, ''], [77, 'smooth'], [0, 'light']], XCLIPSE = [[930, 'standard'], [0, 'smooth']];
  const find = (list, n) => list.find(x => n >= x[0])[1];
  function chip(name) {
    const at = re => { const m = re.exec(name); return m && [+m[1], +m[2] || 0]; };
    let m = at(/Adreno\D*(\d{3})/i); if (m) return find(ADRENO, m[0]);
    if (m = at(/Xclipse\D*(\d{3})/i)) return find(XCLIPSE, m[0]);
    if (m = at(/Mali-G(\d+)(?:\D+(\d+))?/i)) { // 三位數的型號要看核心數，沒寫就當中間
      const [n, cores] = m; return find(MALI, n) || (cores && cores < 4 ? 'light' : cores > (n % 100 < 15 ? 7 : 5) ? 'standard' : 'smooth');
    }
    return /Immortalis/i.test(name) ? 'standard' : /Mali-[4T]|PowerVR|Vivante/i.test(name) ? 'light' : '';
  }
  function iphone() {
    const os = +/iPhone OS (\d+)/.exec(navigator.userAgent)?.[1]; if (!os) return '';
    const wide = Math.min(screen.width, screen.height), tall = Math.max(screen.width, screen.height);
    if (os < 17) return 'light'; // 停在舊系統的是 iPhone X 以前的機型
    return tall < 800 || wide === 375 || wide === 414 ? 'smooth' : 'standard'; // 11 以前、SE 與 mini
  }
  let first = null;
  const start = () => first ??= navigator.deviceMemory <= 2 ? 'light' : iphone() || chip(gpu()) || 'standard';

  // 量到的結果七天後重新量，避免一次過熱就一直停在低畫質。舊版在手機上記的順暢也換成輕量。
  function measured() {
    const level = result && Date.now() < result.until ? known(result.level) : '';
    return level === 'smooth' ? lower('standard') : level;
  }
  function remember(level, days = 7, more) {
    result = level && {level, until:Date.now() + days * 864e5, ...more};
    save(AUTO, result && JSON.stringify(result));
  }
  // 電腦變慢多半是別的程式在忙，過一陣子就好。先等一分鐘再試著升回去；升上去十分鐘內又跟不上，下次等四倍久。
  // 手機多半是過熱或本來就不夠快，不升。當掉過的也不升。
  const MIN = 6e4;
  function drop() {
    const at = Date.now(), {up, next, wait} = result || {};
    // 剛升上去就跟不上，等四倍；連著往下降，照上一次的；其餘從一分鐘算起。
    const hold = at - up < 10 * MIN ? Math.min(wait * 4, 10080 * MIN) : next > at ? wait : MIN;
    remember(lower(now), 7, desk() && {wait:hold, next:at + hold});
  }
  const climb = () => now === 'smooth' && !desk() && load('trainmap-powersave') !== '1'; // 順暢是照晶片猜的，不是使用者開的省電
  const dropped = () => desk() && !chosen && !result?.hold && now === measured() && now !== 'fine';
  function rise() {
    remember(now === 'standard' ? 'fine' : 'standard', 7, {wait:result.wait || MIN, up:Date.now()});
    update();
  }
  function pick() {
    if (chosen) return chosen;
    const level = measured() || (desk() ? 'fine' : start());
    // 手機的省電預設開著。只跟隨使用者自己打開的。
    return load('trainmap-powersave') === '1' && order.indexOf(level) < 2 ? 'smooth' : level;
  }
  // 像素、格數和樹葉馬上換。陰影與反鋸齒從下一站起換，其餘要下次上車。
  function update() {
    const level = pick();
    if (level !== now) {
      now = level;
      if (view) view.resized = true;
      mark();
    }
    paint();
  }
  function choose(level) {
    chosen = level;
    save(KEY, level);
    if (!level) remember(null); // 選回自動就重新量
    update();
  }

  // 看車窗時整頁當掉，這個記號會留下來。回地圖、切到背景和離開網頁都會清掉。
  function mark() {
    save(LIVE, window.RideTransport?.snapshot() && !document.hidden ? now : null, 'sessionStorage');
  }
  // 手機當掉多半是記憶體不夠，降畫質省不了多少。記住這台，以後坐車時地圖只載那個系統（entry.js 的 relay）。
  function crashed(level) {
    if (!desk()) save(LITE, String(Date.now() + 30 * 864e5));
    chosen = ''; save(KEY, null);
    remember(level === 'fine' ? 'standard' : 'light', 30, {hold:true});
  }
  let last = known(load(LIVE, 'sessionStorage'));
  if (last) {
    crashed(last); save(LIVE, null, 'sessionStorage');
    // 重開的頁面會自動接回同一班車。接不回來的，至少說一聲發生什麼事。
    if (typeof RIDE_LITE !== 'undefined' && !RIDE_LITE) setTimeout(() => showToast(text()[12], {wrap:true}), 1500);
  }
  window.addEventListener('ridetransportchange', mark);
  window.addEventListener('pagehide', () => save(LIVE, null, 'sessionStorage'));
  let back = -Infinity; // 上次從背景回來的時間
  document.addEventListener('visibilitychange', () => { mark(); if (!document.hidden) back = performance.now(); });

  // 等畫面真的畫完才回傳，算得到顯示卡的時間。
  function finish(w) {
    const gl = w.lean90?.renderer.getContext();
    gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  // 行駛中每三秒算一次平均。太慢時再量畫一格要多久：畫得完卻慢，是系統限制格數，不降級。
  function meter(w) {
    let quiet = 0, sum = 0, frames = 0, slow = 0, quick = 0, again = 0, cost = null;
    return (ts, step, begin) => {
      const core = w.core90;
      if (chosen || rest || ts < calm || step > 2000 || document.hidden || !core?.playing || core.changing || w.trip23?.seeking ||
          !w.frameElement?.parentElement.classList.contains('show')) quiet = ts + 3000;
      if (ts < quiet) { sum = frames = slow = 0; cost = null; return; }
      const budget = 1000 / LEVELS[now].fps;
      if (cost) {
        finish(w);
        if (cost.push(performance.now() - begin) < 8) return;
        const ms = cost.sort((a,b) => a - b)[4];
        cost = null;
        if (slow) {
          if (ms > budget) { drop(); update(); quiet = ts + 3000; }
          else quiet = ts + 30000;
        } else if (dropped()) {
          quick = ms > 8 ? 0 : quick + 1;
          again = ts + (quick ? 5000 : 60000);
          if (quick === 3) { quick = 0; rise(); quiet = ts + 3000; }
        } else if (climb()) { if (ms < 12) { remember('standard'); update(); quiet = ts + 3000; } } // 比預估的快：馬上升，不用重新上車
        else if (ms > 8) remember(now);
        else if (++quick === 3) remember('fine');
        return;
      }
      sum += step;
      frames++;
      if (sum < 3000) return;
      const mean = sum / frames;
      sum = frames = 0;
      slow = now !== 'light' && mean > budget * 1.25 ? slow + 1 : 0;
      if (slow > 1 || (slow && mean > budget * 2)) cost = [];
      else if (!slow && ts > again && (dropped() ? Date.now() > (result.next || 0) : !measured() && (now === 'standard' || climb()))) { again = ts + 20000; cost = []; }
    };
  }

  // iOS 27 的 Safari 每送出一格，就把整塊 WebGL 畫布當成新用掉的記憶體；畫布帶深度加倍，帶反鋸齒再乘四。
  // 車窗因此每秒被迫整理記憶體約十次，每次停十幾毫秒。這裡讓畫布什麼都不帶，深度與反鋸齒改放在自己的圖上，
  // 每格畫完再送上畫布，看起來一樣。車包與模組照舊把 null 當成畫布。
  const SAFARI = /AppleWebKit\//.test(navigator.userAgent) && !/Chrome\//.test(navigator.userAgent);
  function lighten(w) {
    const {prototype:canvas} = w.HTMLCanvasElement, {prototype:pen} = w.CanvasRenderingContext2D;
    const open = canvas.getContext, copy = pen.drawImage;
    let world = null, gl = null, send = null;
    canvas.getContext = function (type, set) {
      if (this.id !== 'world' || type !== 'webgl2') return open.call(this, type, set);
      if (!gl && (gl = open.call(this, type, {...set, antialias:false, depth:false}))) {
        world = this; send = buffered(gl, set?.antialias ? 4 : 0);
        // 樹葉的 flat 變數預設取三角形最後一點，顯示晶片只會取第一點，WebKit 每格都得把每棵樹的頂點重排一次。三點的值本來就相同，改取第一點
        const first = gl.getExtension('WEBGL_provoking_vertex');
        first?.provokingVertexWEBGL(first.FIRST_VERTEX_CONVENTION_WEBGL);
      }
      return gl;
    };
    // 後照鏡、監視畫面和拍照是畫完馬上抄，等不到這一格結束
    pen.drawImage = function (image, ...at) { if (image === world) send?.(); return copy.call(this, image, ...at); };
  }
  function buffered(gl, samples) {
    const raw = {};
    for (const name of ['bindFramebuffer', 'clear', 'drawBuffers', 'enable', 'disable']) raw[name] = gl[name].bind(gl);
    const {FRAMEBUFFER, READ_FRAMEBUFFER:READ, DRAW_FRAMEBUFFER:DRAW, RENDERBUFFER, SCISSOR_TEST:SCISSOR} = gl;
    const own = gl.createFramebuffer();
    const parts = [[gl.RGBA8, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(x => [...x, gl.createRenderbuffer()]);
    let width = 0, height = 0, draw = null, read = null, cut = false, due = false; // draw、read：現在綁著的，null 是畫布
    function aim() {
      raw.bindFramebuffer(DRAW, own);
      if (width === gl.drawingBufferWidth && height === gl.drawingBufferHeight) return;
      width = gl.drawingBufferWidth; height = gl.drawingBufferHeight;
      for (const [format, at, buffer] of parts) {
        gl.bindRenderbuffer(RENDERBUFFER, buffer);
        gl.renderbufferStorageMultisample(RENDERBUFFER, samples, format, width, height);
        gl.framebufferRenderbuffer(DRAW, at, RENDERBUFFER, buffer);
      }
      gl.bindRenderbuffer(RENDERBUFFER, null);
    }
    function send() {
      if (cut) raw.disable(SCISSOR);
      raw.bindFramebuffer(READ, own);
      if (due === 'end') gl.invalidateFramebuffer(READ, [gl.DEPTH_ATTACHMENT]); // 趁還沒換圖先說深度不用留，顯示晶片才不會白存一份
      raw.bindFramebuffer(DRAW, null);
      gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      raw.bindFramebuffer(READ, read); raw.bindFramebuffer(DRAW, draw || own);
      if (cut) raw.enable(SCISSOR);
    }
    const end = () => { due = 'end'; send(); due = false; };
    gl.bindFramebuffer = (target, frame) => {
      if (frame === own) frame = null; // 有人先問了現在綁著哪張、再綁回來
      if (target !== READ) draw = frame;
      if (target !== DRAW) read = frame;
      if (frame || target !== DRAW) raw.bindFramebuffer(target, frame);
      if (!frame && target !== READ) aim();
    };
    // 每格都從清畫布開始。這段程式跑完、瀏覽器收走畫面之前送上去
    gl.clear = bits => {
      if (!draw) { aim(); if (!due) { due = true; queueMicrotask(end); } }
      raw.clear(bits);
    };
    gl.drawBuffers = list => raw.drawBuffers(draw ? list : list.map(x => x === gl.BACK ? gl.COLOR_ATTACHMENT0 : x));
    gl.enable = what => { if (what === SCISSOR) cut = true; raw.enable(what); };
    gl.disable = what => { if (what === SCISSOR) cut = false; raw.disable(what); };
    for (const name of ['readPixels', 'copyTexImage2D', 'copyTexSubImage2D', 'copyTexSubImage3D']) {
      const f = gl[name].bind(gl);
      gl[name] = (...a) => { if (!read) send(); return f(...a); };
    }
    aim();
    return send;
  }

  // 車窗整個被別的頁面蓋住時，隔幾毫秒才畫一格；Infinity 是不畫，0 是照常。單獨一扇車窗用 frame.__rest。
  let rest = 0, calm = 0; // calm：背後在備下一班車，到這個時間以前跑得慢都不算數
  // 車窗頁最先呼叫。車包原本就看這幾個值決定畫質，不必改車包。
  function attach(w) {
    now = pick();
    const media = w.matchMedia.bind(w), request = w.requestAnimationFrame.bind(w), cancel = w.cancelAnimationFrame.bind(w);
    const mine = view = {resized:false}, measure = meter(w), live = new Map();
    let main = null, drawn = -Infinity, id = 0;
    w.matchMedia = query => /pointer:\s*fine/.test(query) ? {matches:now === 'fine', media:query} : media(query);
    Object.defineProperty(w, 'devicePixelRatio', {configurable:true, get() {
      const {pixels, ratio} = LEVELS[now];
      return Math.min(devicePixelRatio, ratio, Math.sqrt(pixels / (w.innerWidth * w.innerHeight)));
    }});
    Object.defineProperty(w, 'rideScreenRatio', {get:() => devicePixelRatio});
    if (SAFARI) lighten(w);
    // 只限制畫車窗的主迴圈。沿線載入、下一站預備和小地圖照螢幕的節奏跑。
    w.requestAnimationFrame = fn => {
      const n = ++id;
      const run = ts => {
        if (fn === main && ts - drawn < Math.max(1000 / LEVELS[now].fps - 7, rest, w.frameElement?.__rest || 0)) { live.set(n, request(run)); return; }
        live.delete(n);
        if (fn === main && mine.resized) { mine.resized = false; w.dispatchEvent(new w.Event('resize')); }
        const before = w.ride?.state, begin = performance.now();
        fn(ts);
        if (w.ride?.state === before) return;
        main = fn;
        measure(ts, ts - drawn, begin);
        drawn = ts;
      };
      live.set(n, request(run));
      return n;
    };
    w.cancelAnimationFrame = n => { cancel(live.get(n)); live.delete(n); };
    // 改尺寸會清空畫布，同一格就要補畫。
    w.addEventListener('resize', () => { drawn = -Infinity; });
    // 顯示卡斷線後，沿線的貼圖補不回來。先回地圖，下次上車重新載入。
    // 在背景時斷線是系統收回資源，通知可能回到前景才到，不當成裝置跑不動。
    w.document.addEventListener('webglcontextlost', () => {
      w.rideQuality.loaded = '';
      if (window.RideTransport?.snapshot()?.frame?.contentWindow !== w) return;
      if (!document.hidden && performance.now() - back > 5000) crashed(now);
      window.RideTransport.exit();
      showToast(text()[12], {wrap:true});
    }, true);
    mark();
    return w.rideQuality = {
      loaded: now,
      get leaf() { return LEVELS[now].leaf; },
      // 電腦暫時降級時，地面照片照樣載大張的，升回去就不用重新上車。
      params: {phone78:'0', ...(now === 'light' ? {quality:'low'} : now === 'standard' && dropped() && {quality:'full'})}
    };
  }
  // 標準與順暢只差馬上能換的項目，留著的車窗可以沿用。
  const kind = level => level === 'smooth' ? 'standard' : level;
  function stale(w) {
    update();
    return !!w.rideQuality && kind(w.rideQuality.loaded) !== kind(now);
  }

  const words = {
    'zh-TW': ['畫質', '自動', '精細', '標準', '順暢', '輕量', '自動選擇：', '下次搭車起全部套用。',
      '線條、陰影和光線最細緻，適合電腦和新手機。', '適合一般手機和平板。',
      '每秒約 30 格，遠處樹葉較少，比較省電。', '關閉陰影，簡化樹木和駕駛室，適合較舊的裝置。',
      '列車視角的畫面中斷了，再點一次「列車視角」就能繼續。', '剛才跑不順，先調低了，順了會自己調回來。'],
    en: ['Graphics', 'Auto', 'High', 'Standard', 'Steady', 'Light', 'Auto: ', 'Fully applied from your next ride.',
      'The finest edges, shadows and light. Best on computers and newer phones.', 'For most phones and tablets.',
      'About 30 frames a second with fewer distant leaves. Uses less battery.', 'No shadows, with simpler trees and cab. For older devices.',
      'Train view was interrupted. Tap Train view again to continue.', 'Turned down because it was running slowly. It will go back up by itself.'],
    ja: ['画質', '自動', '高精細', '標準', '安定', '軽量', '自動選択：', '次の乗車からすべて反映されます。',
      '輪郭、影、光をいちばん細かく描きます。パソコンや新しいスマホ向けです。', '一般的なスマホとタブレット向けです。',
      '毎秒約30コマ。遠くの葉を減らし、電池の消費を抑えます。', '影をなくし、木と運転室を簡略にします。古い端末向けです。',
      '列車視点の表示が中断しました。もう一度「列車視点」を押すと再開します。', '動きが重かったので一時的に下げています。軽くなれば自動で戻ります。'],
    ko: ['화질', '자동', '고화질', '표준', '안정', '경량', '자동 선택: ', '다음 탑승부터 모두 적용됩니다.',
      '윤곽, 그림자, 빛이 가장 섬세합니다. 컴퓨터와 최신 휴대폰에 알맞습니다.', '일반 휴대폰과 태블릿에 알맞습니다.',
      '초당 약 30프레임. 먼 나뭇잎을 줄여 배터리를 아낍니다.', '그림자를 끄고 나무와 운전실을 단순하게 표시합니다. 오래된 기기용입니다.',
      '열차 시점 화면이 중단되었습니다. 열차 시점을 다시 누르면 이어집니다.', '조금 전 느려져서 잠시 낮췄습니다. 여유가 생기면 저절로 돌아갑니다.']
  };
  const text = () => words[I18N_LANG] || words['zh-TW'];
  function paint() {
    if (!panel) return;
    const w = text(), at = order.indexOf(now);
    const loaded = window.RideTransport?.snapshot()?.frame?.contentWindow?.rideQuality?.loaded;
    panel.querySelector('b').textContent = w[0];
    panel.querySelector('[role=status]').textContent = chosen ? '' : w[6] + w[at + 2];
    panel.querySelector('[role=group]').setAttribute('aria-label', w[0]);
    panel.querySelectorAll('button').forEach((b, i) => {
      b.textContent = w[i + 1];
      b.setAttribute('aria-pressed', String(b.dataset.level === chosen));
    });
    panel.querySelector('p').textContent = dropped() ? w[13] : w[at + 8] + (loaded && kind(loaded) !== kind(now) ? w[7] : '');
  }
  function mount(el) {
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'rxQuality';
      panel.className = 'rx-set';
      panel.innerHTML = '<div class="rx-level-head"><b id="rxQualityTitle"></b><span id="rxQualityNow" role="status"></span></div>' +
        '<div class="rx-music" role="group"></div><p class="rx-desc"></p>';
      for (const level of ['', ...order]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.level = level;
        b.addEventListener('click', () => choose(level));
        panel.children[1].append(b);
      }
      new MutationObserver(paint).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
    }
    if (panel.parentNode !== el) el.replaceChildren(panel);
    paint();
  }
  // 網路慢的時候還要不要等車窗那一頁：先等 first 毫秒，之後只要 30 秒內還有新的檔案進來就繼續，最多三分鐘。
  // 檔案要整個載完才算一個，最大的一個在 1.5 Mbps 沒壓縮時要 20 秒。
  function waiting(win, since, first) {
    const now = performance.now(), log = waiting.log ??= new WeakMap();
    let files = 0;
    try { const p = win.performance; p.setResourceTimingBufferSize(4000); files = p.getEntriesByType('resource').length; } catch {}
    const key = win ?? log; let seen = log.get(key);
    if (seen?.files !== files || seen.since !== since) log.set(key, seen = {files, since, at: now});
    return now - since < first || now - since <= 18e4 && now - seen.at < 3e4;
  }
  window.RideQuality = {attach, waiting, stale, mount, level:() => now, get lite() { return load(LITE) > Date.now(); },
    // 開列車自己記著上次開到一半整頁不見了：這裡的記號有時跟著分頁一起沒了，由它來說
    fell() { if (desk()) return false; if (!last) crashed(last = chosen || now); return true; }, rest(ms) { rest = ms; }, calm(ms) { calm = performance.now() + ms; }};
})();
