// 只允許封表內的路線和方向。地圖傳入站序、時刻與天氣，不能指定程式來源。
(() => {
  // 畫質由地圖頁決定。單獨開啟時沒有這個物件，照車包原本的設定。
  let quality;
  try { quality = parent.RideQuality?.attach(window); } catch {}
  const input = new URLSearchParams(location.search);
  const line = input.get('line') || '';
  const group = line.slice(0, -2);
  const { shared, settings, routes } = window.rideRoutes;
  if (!/^mrt-[A-Z_]+-[ab]$/.test(line) || !Object.hasOwn(routes, group)) {
    window.rideFailed = true;
    location.replace(new URL('../../', document.baseURI));
    return;
  }
  const q = new URLSearchParams({ ...shared, ...settings[group], line });
  for (const key of ['stop','tw1at','tw1lat','tw1lon','tw1wx',...(input.has('drive') ? ['drive','unit','at'] : [])]) {
    if (input.has(key)) q.set(key, input.get(key));
  }
  if (input.get('view') === 'salon') q.set('view', 'salon');
  for (const key of ['trees', 'twilight']) if (input.get(key) === '0') q.set(key, '0');
  // 地圖已在跟車朗讀。車包只播放報站與提示音，避免另起同一則故事。
  if (window.frameElement?.closest('#en1Ride')) q.set('story50', '0');
  for (const [key, value] of Object.entries(quality?.params || {})) q.set(key, value);
  // 月台視角：停在站上看車，不開車也不播報
  if (/^[a-z]+$/.test(input.get('seat') || '')) for (const [key, value] of Object.entries({seat:input.get('seat'), meet90:'0', story50:'0', voice50:'0'})) q.set(key, value);
  history.replaceState(null, '', location.pathname + '?' + q);
  const route = routes[group];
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
  async function boot() {
    const selected = catalog.find(r => r.id === line);
    const stop = Number(q.get('stop'));
    if (!Number.isInteger(stop) || stop < 0 || stop >= selected.stations.length-1) throw Error('站序錯誤');
    const label = document.createElement('p');
    label.id = 'fleetLabel';
    document.getElementById('choose').after(label);
    if (group === 'mrt-BL') window.line131 = Array.from({length:23}, (_,i) => 'BL' + String(i+1).padStart(2,'0'));
    await Promise.all([
      script('book/' + line + '.js'),
      script('modules/ground/trees.js').catch(e => console.warn(e)),
      ...route.preload.map(src => script(src.replace('{line}', line)))
    ]);
    await script('modules/people/cast.js');
    await script('modules/rivers/river93.js').catch(e => console.warn(e)); // 要排在山坡（slopes.js）後面
    if (q.has('drive')) await script('modules/drive/drive.js');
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
    const cab = await import('./runtime/modules/cab/cab96.mjs');
    await cab.cab96after();
    const through = await import('./runtime/modules/journey/line90.js');
    through.mount();
    const screens = await import('./runtime/modules/screens/mm/mm22-ui.js');
    screens.mount(1);
  }
  window.startRide = () => boot().catch(e => {
    window.rideFailed = true;
    document.getElementById('boot').textContent = '列車視角載入失敗';
    console.error(e);
  });
})();
