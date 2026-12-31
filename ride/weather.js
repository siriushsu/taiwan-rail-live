// 只切換車窗的雲雨霧，不改模擬時間及日夜光照。偏好保留到本頁關閉。
(() => {
  'use strict';
  const words = {
    'zh-TW': ['天氣', '沿線', '晴', '陰', '雨', '霧', '跟隨沿線天氣', '依氣象署觀測推估', '尚無沿線資料，預設晴天', '手動模擬，沿線天氣已關閉'],
    en: ['Weather', 'Auto', 'Clear', 'Overcast', 'Rain', 'Fog', 'Use weather along the route', 'CWA estimate', 'No local data. Clear by default.', 'Simulated · local weather off'],
    ja: ['天気', '自動', '晴れ', '曇り', '雨', '霧', '沿線の天気に合わせる', '台湾気象署の観測から推定', '沿線のデータがないため晴れ', '手動設定・沿線の天気はオフ'],
    ko: ['날씨', '자동', '맑음', '흐림', '비', '안개', '노선 주변 날씨 적용', '대만 기상서 관측 기반 추정', '주변 자료가 없어 맑음으로 표시', '직접 설정 · 주변 날씨 꺼짐']
  };
  // 與車窗 RideEnv 的預設值一致。每次傳齊三項，避免上一次的雨或霧殘留。
  const presets = {
    clear: {cloud:0, rain:0, fog:0},
    overcast: {cloud:1, rain:0, fog:0},
    rain: {cloud:1, rain:0.6, fog:0},
    fog: {cloud:0.7, rain:0, fog:0.9}
  };
  let automatic = true, manual = 'clear', observation = null, panel = null;

  // 上車後地圖停止繪製，沿用跟車相機的查詢方式，讓取樣點隨行程移動。
  function position() {
    if (!state.ready) return null;
    const f = state.freqFollow, now = Date.now() / 1000;
    let p;
    if (state.followTrain) {
      const tr = state.followTrain;
      p = (state.rideReplayStops === tr.stops ? trainPosAt(tr,state.simSec) : trainPos(tr,state.simSec)) || tr.stops?.[0]; // 還沒發車的沒有位置，算在起站
    } else if (f?.tr) p = freqTrainInfoAt(f.ln, f.tr, state.simSec).pos;
    else if (f?.vehicleId != null) {
      const rec = f.core ? metroCoreFollowRecordWithGrace(f, now) : trtcOfficialFollowRecord(f, now);
      if (rec) p = (f.core ? metroCoreVehicleInfo(rec) : trtcOfficialVehicleInfo(rec.ln, rec.vehicle, now))?.pos;
    }
    return Number.isFinite(p?.lat) && Number.isFinite(p?.lon) ? {lat:p.lat, lon:p.lon} : null;
  }

  function current() {
    if (!automatic) return {...presets[manual], text:'', src:'manual'};
    return observation || {...presets.clear, text:'', src:'fallback'};
  }
  // 進場網址與之後的環境更新共用。切回自動時用最新觀測，不回到上車前的天氣。
  function pick(weather) {
    const changed = observation?.at !== weather?.at;
    observation = weather;
    if (changed) paint();
    return current();
  }
  function apply(snapshot) {
    if (!snapshot?.ready) return;
    snapshot.frame?.contentWindow?.RideEnv?.set({weather:current(), snap:true});
  }

  function paint() {
    if (!panel) return;
    const w = words[I18N_LANG] || words['zh-TW'];
    const at = Date.parse(observation?.at);
    const time = Number.isFinite(at) ? new Date(at + 8*3600e3).toISOString().slice(11,16) : '';
    panel.querySelector('strong').textContent = w[0];
    panel.querySelector('[role=status]').textContent = !automatic ? w[9] :
      observation ? w[7] + (time ? ' · ' + time : '') : w[8];
    panel.querySelector('[role=group]').setAttribute('aria-label',w[0]);
    panel.querySelectorAll('button').forEach((b,i) => {
      b.textContent = w[i+1];
      if (i === 0) {
        b.setAttribute('aria-checked',String(automatic));
        b.setAttribute('aria-label',w[6]);
      } else b.setAttribute('aria-pressed',String(!automatic && b.dataset.weather === manual));
    });
  }
  function choose(mode) {
    if (mode === 'auto') automatic = !automatic;
    else { automatic = false; manual = mode; }
    window.RideBridge?.sync();
    apply(window.RideTransport?.snapshot());
    paint();
  }
  function mount(el) {
    if (!el) return;
    if (!panel) {
      panel = document.createElement('div');
      panel.className = 'rw-panel';
      panel.innerHTML = '<div class="rw-source"><strong></strong><span role="status"></span></div><div class="rw-controls" role="group"></div>';
      for (const mode of ['auto', ...Object.keys(presets)]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.weather = mode;
        if (mode === 'auto') b.setAttribute('role','switch');
        b.addEventListener('click',() => choose(mode));
        panel.lastElementChild.append(b);
      }
      const css = document.createElement('style');
      css.textContent = `
        .rw-panel{padding-top:7px;color:inherit}
        .rw-panel .rw-source{display:flex;gap:6px;align-items:baseline;justify-content:space-between;line-height:1.35;font-size:13px}
        .rw-panel strong{font-weight:800}
        .rw-panel [role=status]{color:var(--rx-hint);text-align:end;font-size:12px}
        .rw-panel .rw-controls{display:flex;gap:3px;margin-top:4px}
        #rxSheet .rw-panel button{min-width:44px;flex:1 0 auto;min-height:44px;padding:0 5px;gap:5px;background:var(--rx-soft);font-size:13px}
        #rxSheet .rw-panel button[aria-pressed=true]{color:var(--paper);background:var(--ink)}
        #rxSheet .rw-panel button[role=switch]{flex-grow:0;padding-inline:8px}
        .rw-panel [role=switch]::before{content:'';width:27px;height:17px;border-radius:12px;background:radial-gradient(circle at 8.5px 50%,white 6px,transparent 6.5px) #687783}
        .rw-panel [aria-checked=true]::before{transform:scaleX(-1);background-color:#146559}
      `;
      document.head.append(css);
      new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    }
    if (panel.parentNode !== el) el.replaceChildren(panel);
    paint();
  }
  window.RideWeather = {mount, apply, pick, position, choose, get mode() { return automatic ? 'auto' : manual; }};
})();
