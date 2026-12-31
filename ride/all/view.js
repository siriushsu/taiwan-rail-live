// 只允許封表內的路線和方向。地圖傳入站序、時刻與天氣，不能指定程式來源。
(() => {
  // 畫質由地圖頁決定。單獨開啟時沒有這個物件，照車包原本的設定。
  let quality;
  try { quality = parent.RideQuality?.attach(window); } catch {}
  const input = new URLSearchParams(location.search);
  const line = input.get('line') || '';
  const express = input.get('unit') === 'tymc-express';
  const key = express ? line + '-tymc-express' : line;
  const { shared, settings, routes } = window.rideRoutes;
  if (!/^[a-z]+-[A-Za-z0-9-]+-[ab]$/.test(line) || !Object.hasOwn(routes, key)) {
    window.rideFailed = true;
    location.replace(new URL('../../../', document.baseURI));
    return;
  }
  const q = new URLSearchParams({ ...shared, ...settings[key], line, stop:0 });
  for (const key of ['stop','tw1at','tw1lat','tw1lon','tw1wx','externalPlan','train90','date90','time90','run','s21clock','s21term','s21from','s21skip','s21dwell','at','loco',...(input.has('drive') ? ['drive','a9Through','guestStops','unit','forestHead'] : [])]) {
    if (input.has(key)) q.set(key, input.get(key));
  }
  if (input.get('view') === 'salon') q.set('view', 'salon');
  for (const key of ['trees', 'twilight']) if (input.get(key) === '0') q.set(key, '0');
  // 地圖已在跟車朗讀。車包只播放報站與提示音，避免另起同一則故事。
  if (window.frameElement?.closest('#en1Ride')) q.set('story50', '0');
  for (const [key, value] of Object.entries(quality?.params || {})) q.set(key, value);
  // 月台視角：停在站上看車，不開車也不播報。手機的月台放在列車視角的外框裡，上車後同一頁接著開：會車與報站留著，由 seat.js 先壓住
  if (/^[a-z]+$/.test(input.get('seat') || '')) for (const [key, value] of Object.entries({seat:input.get('seat'), story50:'0', ...window.frameElement?.closest('#en1Ride') ? {} : {meet90:'0', voice50:'0'}})) q.set(key, value);
  // 高雄輕軌兩期的客室不同。保留既有上車區段的代表車，開列車則沿用玩家指定的車款。
  // 只選一次，否則同一班車經過哈瑪星就會整列換車。會車仍依原本的班表處理。
  if (/^krtc-C-[ab]$/.test(line)) {
    const i = Number(q.get('stop')), requested = input.get('unit');
    // 以正向的站間序號 0 到 37 為準，13 起是二期。跨線試開別款輕軌時，車包仍用在地客室。
    const first = (line.endsWith('-a') ? i : 37 - i) < 13;
    const unit = ['klrt-urbos3', 'klrt-citadis'].includes(requested) ? requested : first ? 'klrt-urbos3' : 'klrt-citadis';
    q.set('unit', unit);
    // 車包的模型長度都是 34 m。客室原點在列車中點後方，二期由客室前後緣求中點，
    // 一期照車內座標的 origin.d。與月台旅客共用這個位置，不能隨站間長短換座位。
    window.rideDoors = { offset: 17 + (unit === 'klrt-urbos3' ? 13.585 : (22.94 - 6.97) / 2) };
  }
  history.replaceState(null, '', location.pathname + '?' + q);
  const route = routes[key];
  const on = Object.fromEntries([...q].map(([k,v]) => [k,v === '1']));
  window.a14 = { any:true, on, applied:route.applied.slice(), skipped:route.skipped.slice() };
  if (route.fine) (window.fine90 ??= {}).applied = route.fine;
  function script(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src;
      tag.async = false;
      tag.onload = resolve;
      tag.onerror = () => reject(Error('載入失敗 ' + src));
      document.head.appendChild(tag);
    });
  }
  // 單獨試乘時按目錄時間逐站停靠，地圖的實際車次由 trip23.load 傳入。
  function demoPlan(selected, stop, q) {
    const stations = selected.stations;
    let sec = 36000;
    const stops = stations.map(({name,duration}, i) => {
      const arrSec = sec;
      const depSec = sec + (i && i < stations.length - 1 ? 20 : 0);
      sec = depSec + (duration || 0);
      return { name, arrSec, depSec, stop:true };
    });
    return {train:q.get('train90'), stops, start:{part:0, leg:stop, t:0},
      parts:[{line:selected.id,first:0,last:stops.length-2,
        from:stops[0].name,to:stops.at(-1).name,stop:true}]};
  }
  // 開列車時沒有地圖告訴車窗現在在哪。太陽照這一段起站的經緯度算，冬天的南部才不會早十分鐘天黑。
  async function whereabouts() {
    const { placeAt } = await import('../../drive/core/weather.js');
    const tell = () => {
      const { line, leg } = window.core90, at = placeAt(line.p, line.stations[leg].s);
      if (at) window.RideEnv?.set({ pos: { lon:at[0], lat:at[1] } });
    };
    window.RideDrive.on('ready', tell);
    window.RideDrive.on('leg', () => setTimeout(tell, 1000)); // 換線時線路資料晚一步才換
  }
  // 這班車從哪一站開到哪一站、中間不停哪幾站
  function calls(selected, q) {
    const first = Number(q.get('s21from') ?? 0);
    const last = Number(q.get('s21term') ?? selected.stations.length-1);
    const omit = q.get('s21skip') ? q.get('s21skip').split(',').map(Number) : [];
    if (!Number.isInteger(first) || !Number.isInteger(last) || first < 0 || first >= last ||
        last >= selected.stations.length || omit.some(i => !Number.isInteger(i) || i < 0 || i >= selected.stations.length-1))
      throw Error('停站範圍錯誤');
    return {first, last, omit};
  }
  async function boot() {
    const selected = catalog.find(r => r.id === line);
    const stop = Number(q.get('stop'));
    if (!Number.isInteger(stop) || stop < 0 || stop >= selected.stations.length-1) throw Error('站序錯誤');
    if (line.startsWith('tymc-') || line.startsWith('thsr-')) {
      window.rideStops = calls(selected,q);
    }
    if (/^krtc-K[RO]-[ab]$/.test(line)) {
      const kRun=q.get('run65')==='1', kSound=q.get('sound65')==='1', kFlags=q.get('dwell66')==='1';
      const runTime={"krtc-KO-a":[87,89,67,63,53,74,59,56,58,57,65,66,141],"krtc-KO-b":[142,66,65,57,58,56,59,74,53,63,67,89,86],"krtc-KR-a":[96,115,79,79,85,69,85,57,67,70,70,71,83,102,106,60,87,73,75,107,74,65,146,89],"krtc-KR-b":[89,146,65,74,107,74,72,87,60,107,101,84,71,70,70,67,57,85,69,85,79,79,115,96]}
      window.krtc65={run:kRun,sound:kSound,audio:null,...(kFlags?{dwell:11.6}:{})}
      if(kRun){
       const route=selected
       route.stations=route.stations.map((a,i)=>i<runTime[line].length?{...a,duration:runTime[line][i]}:a)
      }
      {
       const info=document.createElement('p')
       info.id='service65'
       document.getElementById('source').insertAdjacentElement('afterend',info)
      }
      if(kSound){
       const p=document.createElement('p')
       p.id='credit65'
       p.innerHTML='高雄捷運車聲取自 buddhabeats（2012），經剪接、淡化交談、重排與壓縮。<a href="https://freesound.org/s/171192/" target="_blank" rel="noreferrer noopener">Kaohsiung - Taiwan - MRT - Interior - Including Announcements</a><a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer noopener">CC BY 3.0</a>'
       for(const a of p.querySelectorAll('a'))a.style.cssText='display:flex;align-items:center;white-space:normal;overflow-wrap:anywhere;height:auto;min-height:44px;line-height:1.4;padding:9px 12px'
       document.getElementById('model').insertAdjacentElement('afterend',p)
      }
    }
    const label = document.createElement('p');
    label.id = 'fleetLabel';
    document.getElementById('choose').after(label);

    const forest = /^(afr|tsc)-/.test(line); // 糖鐵跟林鐵走同一套行程與車內資訊
    // 全線沿用同一份動捕和人物模型，在車包建立乘客前載入。
    await Promise.all([script('../../runtime/modules/people/cast.js'), script('book/' + line + '.js'),
      ...['near', 'calm'].map(name => import(`../runtime/modules/motion/${name}.js`).catch(e => console.warn(e))), // near：蓋第一塊場景就用得到，等車包自己載會太晚；calm：背後備車時切小塊做
      script('modules/ground/trees.js').catch(e => console.warn(e)),
      ...(line.startsWith('afr-') ? [script('../../runtime/modules/ground/forest-alishan.js').catch(e => console.warn(e))] : []), ...route.preload.map(src => script(src.replace('{line}', line)))]);
    await script('../../runtime/modules/rivers/river93.js').catch(e => console.warn(e)); // 要排在山坡（slopes.js）後面
    // 機廠、尾軌與別條線的股道。要排在 b90（建築）與渡線後面、車包前面
    await script('../../runtime/modules/yards/yards.js').then(() => RideYards.has(line) && script(`../../runtime/modules/yards/data/${line}.js`)).catch(e => console.warn(e));
    if (forest) await script('modules/stopping/afr-berth.js');
    // 高鐵、機捷與淡海輕軌的通過站仍會切換站間，僅保留本班實際停靠站的到站預告。
    const book = window.rideVoice50?.rides[line], all = book?.announce, depart = book?.depart;
    function announce(q) {
      if (!book) return;
      Object.assign(book, {announce:all, depart});
      if (!q.get('s21skip') || !window.rideStops && !line.startsWith('ntdlrt-')) return;
      const {first, last, omit} = calls(selected,q);
      const pass = new Set(omit.filter(i => first <= i && i < last - 1));
      // 離站時念下一個停靠站，從通過站開出不念。
      const next = i => all.find(item => item.leg >= i && !pass.has(item.leg));
      book.depart = Object.fromEntries(selected.stations.slice(0, -1).map((_, i) => [i, pass.has(i - 1) ? null : next(i)]));
      book.announce = all.filter(item => !pass.has(item.leg));
    }
    announce(q);
    // 從月台上車後同一頁接著開：停哪幾站換成坐上的那一班（見 modules/seat/seat.js 的 serve）
    window.rideService = q => { if (window.rideStops) window.rideStops = calls(selected,q); announce(q); };
    let boarding;
    if (forest) {
      const trip = await import('./runtime/trip/c15m-ride.mjs');
      boarding = trip.install(q, q.get('externalPlan') === '1' ? null : demoPlan(selected,stop,q));
    }
    if (q.has('drive')) {
      await script('../../runtime/modules/drive/drive.js');
      whereabouts().catch(e => console.warn(e));
    }
    // 糖鐵的機車另外做了駕駛室，跟開列車同一間，坐車時也用它
    else if (line.startsWith('tsc-')) {
      window.DriveCabFiles = ['base', 'steam', 'sugar'];
      await script('../../runtime/modules/drive/cab-parts.js').then(() => script('../../runtime/modules/drive/cab-kit.js')).catch(e => console.warn(e));
      const {sugarStock} = await import('./runtime/trip/sugar.mjs');
      await window.DriveCab?.use(sugarStock(line).body, 1.6);
    }
    await boarding;
    await (window.RideDrive?.pack ?? script)('../packs/' + route.pack + '.js');
    // 只續播因分頁隱藏而暫停的這一趟。回到地圖時保留的預載車廂必須靜音停駛。
    let resumeRide = null;
    const pauseOnHide = document.onvisibilitychange;
    document.onvisibilitychange = () => {
      const core = window.core90;
      if (document.hidden) {
        if (core?.playing) resumeRide = core;
        pauseOnHide?.call(document);
        return;
      }
      const wasPlaying = resumeRide;
      resumeRide = null;
      if (core && wasPlaying === core && !core.playing && !window.frameElement?.inert) core.play(true);
    };
    if (document.hidden) document.onvisibilitychange();
    if (!forest) {
      const through = await import('./runtime/modules/journey/line90.js');
      through.mount();
      const screens = await import('./runtime/modules/screens/mm/mm22-ui.js');
      await screens.mount(1);
      return;
    }
    const through = await import('./runtime/trip/c15m-fallback-ui.mjs');
    through.mount();
    const screens = await import('./runtime/trip/c15m-display.mjs');
    await screens.mount(1);
    await window.trip23.ready;
  }
  window.startRide = () => boot().catch(e => {
    window.rideFailed = true;
    document.getElementById('boot').textContent = '列車視角載入失敗';
    console.error(e);
  });
})();
