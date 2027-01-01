;
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.get("tw1") === "0") return;
  const V = 1, TYPE = "railisland:ride-env";
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const sm = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const RAD = Math.PI / 180, DEG = 180 / Math.PI;
  function sunPos(utcMs, lat, lon) {
    const t = (utcMs / 864e5 + 24405875e-1 - 2451545) / 36525;
    const L0 = (280.46646 + t * (36000.76983 + t * 3032e-7)) % 360, M = 357.52911 + t * (35999.05029 - 1537e-7 * t);
    const e = 0.016708634 - t * (42037e-9 + 1267e-10 * t);
    const C2 = Math.sin(M * RAD) * (1.914602 - t * (4817e-6 + 14e-6 * t)) + Math.sin(2 * M * RAD) * (0.019993 - 101e-6 * t) + Math.sin(3 * M * RAD) * 289e-6;
    const om = 125.04 - 1934.136 * t, app = L0 + C2 - 569e-5 - 478e-5 * Math.sin(om * RAD);
    const eps = 23 + (26 + (21.448 - t * (46.815 + t * (59e-5 - t * 1813e-6))) / 60) / 60 + 256e-5 * Math.cos(om * RAD);
    const dec = Math.asin(Math.sin(eps * RAD) * Math.sin(app * RAD)) * DEG, y = Math.tan(eps / 2 * RAD) ** 2;
    const eq = 4 * DEG * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD) + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - 0.5 * y * y * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * M * RAD));
    const tsm = ((utcMs % 864e5 + 864e5) % 864e5 / 6e4 + eq + 4 * lon + 1440) % 1440, ha = tsm / 4 < 0 ? tsm / 4 + 180 : tsm / 4 - 180;
    const la = lat * RAD, de = dec * RAD, cz = Math.sin(la) * Math.sin(de) + Math.cos(la) * Math.cos(de) * Math.cos(ha * RAD);
    const zen = Math.acos(clamp(cz, -1, 1)) * DEG, den = Math.cos(la) * Math.sin(zen * RAD);
    let az = lat > 0 ? 180 : 0;
    if (Math.abs(den) > 1e-9) {
      const c = clamp((Math.sin(la) * Math.cos(zen * RAD) - Math.sin(de)) / den, -1, 1);
      az = ha > 0 ? (Math.acos(c) * DEG + 180) % 360 : (540 - Math.acos(c) * DEG) % 360;
    }
    return { az, el: 90 - zen };
  }
  const taipeiNow = () => {
    const ms = Date.now() + 8 * 36e5, d = new Date(ms);
    return { date: d.toISOString().slice(0, 10), sec: ms % 864e5 / 1e3 };
  };
  const LINE = Q.get("line") || "";
  const HOME = /pingxi/.test(LINE) ? [121.74, 25.04] : /^krtc|^klrt/.test(LINE) ? [120.3, 22.63] : /^tmrt|taichung/.test(LINE) ? [120.65, 24.16] : /^tsc/.test(LINE) ? [120.48, 23.95] : /alishan|afr/.test(LINE) ? [120.8, 23.51] : [121.53, 25.06];
  const S = {
    on: true,
    manual: false,
    src: "now",
    date: null,
    base: 0,
    offset: 0,
    // 時刻＝base 時鐘＋offset（秒）
    rate: 1,
    wx: { rain: 0, fog: 0, cloud: 0, text: "", src: "none" },
    pos: { lon: HOME[0], lat: HOME[1] },
    last: null,
    msgs: 0,
    jumps: 0,
    preset: null,
    presetClicks: 0,
    applied: 0,
    scenes: 0,
    error: null
  };
  let wall0 = performance.now(), wallSec0 = 0;
  function baseSec() {
    const lv = window.live94;
    if (lv && lv.train && Number.isFinite(lv.simSec)) return lv.simSec;
    return wallSec0 + (performance.now() - wall0) / 1e3 * S.rate;
  }
  function setClock(date, sec, jump) {
    const b = baseSec(), want = (sec % 86400 + 86400) % 86400;
    const cur = ((b + S.offset) % 86400 + 86400) % 86400;
    let d = want - cur;
    if (d > 43200) d -= 86400;
    if (d < -43200) d += 86400;
    if (date) S.date = date;
    if (jump || Math.abs(d) > 30 || S.last === null) {
      S.offset += d;
      if (S.last !== null && Math.abs(d) > 30) {
        S.jumps++;
        fast = 1;
      }
    }
    S.last = performance.now();
  }
  function nowTod() {
    return ((baseSec() + S.offset) % 86400 + 86400) % 86400;
  }
  function parseWx(s) {
    const o = {};
    if (!s) return null;
    const P2 = { clear: { cloud: 0 }, cloudy: { cloud: 0.55 }, overcast: { cloud: 1 }, drizzle: { cloud: 1, rain: 0.35 }, rain: { cloud: 1, rain: 0.6 }, heavy: { cloud: 1, rain: 1 }, fog: { cloud: 0.7, fog: 0.9 } };
    for (const part of s.split(",")) {
      const [k, v] = part.split(":");
      if (v != null) {
        if (/^(rain|fog|cloud)$/.test(k)) o[k] = clamp(+v || 0);
      } else if (P2[k]) Object.assign(o, P2[k]);
    }
    return o;
  }
  let firstWx29 = true;
  function setWx(w, src) {
    if (!w) return;
    const core = window.core90;
    const repaint = core && !core.playing && !core.changing &&
      ["rain", "fog", "cloud"].some(k => w[k] != null && +w[k] !== S.wx[k]);
    for (const k of ["rain", "fog", "cloud"]) if (w[k] != null && Number.isFinite(+w[k])) S.wx[k] = clamp(+w[k]);
    if (w.rain > 0 && w.cloud == null) S.wx.cloud = Math.max(S.wx.cloud, 0.85);
    if (typeof w.text === "string") S.wx.text = w.text;
    if (S.wx.src === "none") firstWx29 = true;
    S.wx.src = src || w.src || "msg";
    S.wx.at = typeof w.at === "string" ? w.at : null;
    // 暫停時沒有連續繪製。沿用暫停按鈕的單幀重畫，不跳時間或恢復播放。
    if (repaint) { firstWx29 = true; core.play(false); }
  }
  {
    const at = Q.get("tw1at"), m = at && at.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?$/);
    const now = taipeiNow();
    S.date = now.date;
    wallSec0 = 0;
    S.offset = now.sec;
    if (m) {
      S.date = m[1];
      S.offset = +m[2] * 3600 + +m[3] * 60 + (+m[4] || 0);
      S.src = "url";
    } else if (Q.get("t94")) {
      const t = Q.get("t94").split(":").map(Number);
      S.offset = t[0] * 3600 + (t[1] || 0) * 60 + (t[2] || 0);
      S.src = "t94";
    }
    S.last = null;
    setWx(parseWx(Q.get("tw1wx")), "url");
    if (Q.get("tw1lat")) S.pos = { lon: +Q.get("tw1lon"), lat: +Q.get("tw1lat") };
  }
  let lvSeen = false;
  function syncLive() {
    const lv = window.live94;
    if (!lvSeen && lv && lv.train && Number.isFinite(lv.simSec)) {
      lvSeen = true;
      const want = wallSec0 + (performance.now() - wall0) / 1e3 * S.rate + S.offset;
      S.offset = want - lv.simSec;
    }
  }
  const C = {
    // 色票取自主程式包四個場景（rail134 那組），中間連續內插
    fog: { day: 11321304, dusk: 16761493, rain: 11254472, night: 1451329, mist: 13225424, over: 11779268 },
    sky: { day: 13953535, dusk: 11056589, rain: 11651548, night: 7836106 },
    gnd: { day: 11576214, dusk: 12423560, night: 4801643 },
    sun: { day: 16772561, dusk: 16760712, rain: 15265279, night: 8627951 }
  };
  const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const rgb = (h) => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
  const P = {};
  let fast = 0;
  function target() {
    syncLive();
    const tod = nowTod(), utc = Date.parse(S.date + "T00:00:00+08:00") + tod * 1e3;
    const sp = sunPos(utc, S.pos.lat, S.pos.lon), el = sp.el;
    const N = 1 - sm(-9, -1, el);
    const W = sm(-7, 1, el) * (1 - sm(5, 16, el));
    const D = sm(0, 22, el);
    const w = S.wx, cloud = Math.max(w.cloud, w.rain ? 0.85 : 0), rain = w.rain, fog = w.fog;
    const lel = Math.max(el, 4) * RAD, az = sp.az * RAD;
    let dir = [Math.sin(az) * Math.cos(lel), Math.sin(lel), -Math.cos(az) * Math.cos(lel)];
    const moon = [-0.35, 0.8, 0.45], k = sm(-1, -6, el);
    dir = lerp3(dir, moon, k);
    const sel = Math.max(el, -12) * RAD, sky = [Math.sin(az) * Math.cos(sel), Math.sin(sel), -Math.cos(az) * Math.cos(sel)];
    return { tod, el, az: sp.az, N, W: W * (1 - 0.7 * cloud), D, cloud, rain, fog, dir, sky };
  }
  function smooth(T, dt) {
    const tau = fast > 0 ? 0.18 : 1.6;
    const a = 1 - Math.exp(-dt / tau);
    for (const k of ["N", "W", "D", "cloud", "rain", "fog", "el"]) P[k] = P[k] == null ? T[k] : mix(P[k], T[k], a);
    for (const k of ["dir", "sky"]) P[k] = P[k] == null ? T[k] : lerp3(P[k], T[k], a);
    if (firstWx29 && S.wx.src !== "none") {
      for (const field of ["cloud", "rain", "fog", "W"]) P[field] = T[field];
      firstWx29 = false;
    }
    P.tod = T.tod;
    P.az = T.az;
    if (fast > 0) {
      fast -= dt / 0.8;
      if (fast < 0) fast = 0;
    }
  }
  function look() {
    const { N, W, D, cloud, rain, fog } = P;
    const g = rgb, over = Math.max(cloud * 0.8, rain);
    let fogC = lerp3(g(C.fog.day), g(C.fog.dusk), W);
    fogC = lerp3(fogC, g(C.fog.over), over * (1 - N));
    fogC = lerp3(fogC, g(C.fog.night), N);
    fogC = lerp3(fogC, lerp3(g(C.fog.mist), g(C.fog.night), N * 0.85), fog * 0.8);
    let fogD = mix(mix(58e-5, 75e-5, W), 135e-5, rain);
    fogD = mix(fogD, 94e-5, N);
    fogD *= 1 + fog * 7 + cloud * 0.25;
    let hemi = lerp3(g(C.sky.day), g(C.sky.dusk), W);
    hemi = lerp3(hemi, g(C.sky.rain), over);
    hemi = lerp3(hemi, g(C.sky.night), N);
    let gnd = lerp3(g(C.gnd.day), g(C.gnd.dusk), W);
    gnd = lerp3(gnd, g(C.gnd.night), N);
    const hemiI = mix(mix(mix(1.96, 1.67, W), 1.94, over * 0.6), 0.66, N) * mix(1, 0.92, fog);
    let sunC = lerp3(g(C.sun.day), g(C.sun.dusk), W);
    sunC = lerp3(sunC, g(C.sun.rain), over);
    sunC = lerp3(sunC, g(C.sun.night), N);
    const sunI = mix(mix(mix(2.6, 2.89, W) * mix(0.55, 1, D + W), 0.38, over), 0.21, N) * (1 - fog * 0.55);
    return { fogC, fogD, hemi, gnd, hemiI, sunC, sunI };
  }
  const NAMES = ["晴日", "夕照", "雨天", "夜色"];
  function wantPreset() {
    return P.N > 0.5 ? "夜色" : P.rain > 0.08 ? "雨天" : P.W > 0.3 || P.N > 0.05 ? "夕照" : "晴日";
  }
  let ourClick = false;
  function syncPreset() {
    const b = document.getElementById("weather");
    if (!b) return;
    const want = wantPreset(), have = (b.textContent || "").trim();
    S.preset = have;
    if (!NAMES.includes(have) || have === want) return;
    ourClick = true;
    try {
      for (let i = 0; i < NAMES.length - 1 && b.textContent.trim() !== want; i++) {
        const old = b.textContent;
        b.click();
        S.presetClicks++;
        if (b.textContent === old) break;
      }
    } finally {
      ourClick = false;
    }
    S.preset = b.textContent.trim();
  }
  let followBtn = null;
  document.addEventListener("click", (e) => {
    if (!ourClick && e.target?.closest?.("#weather,#tw1Follow")) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  function ui() {
    const b = document.getElementById("weather");
    if (!b || followBtn) return;
    b.hidden = true;
    followBtn = document.createElement("button");
    followBtn.type = "button";
    followBtn.id = "tw1Follow";
    followBtn.title = "畫面的時間與天氣跟著地圖";
    followBtn.hidden = true;
    followBtn.disabled = true;
    b.after(followBtn);
    paintBtn();
  }
  function paintBtn() {
    if (!followBtn) return;
    followBtn.setAttribute("aria-pressed", String(!S.manual));
    followBtn.textContent = "跟著地圖";
  }
  const desc = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!desc) {
    Object.defineProperty(Object.prototype, "fog", {
      configurable: true,
      enumerable: false,
      get() {
        return void 0;
      },
      set(v) {
        Object.defineProperty(this, "fog", { value: v, writable: true, configurable: true, enumerable: true });
        if (this && this.isScene === true) hookScene(this);
      }
    });
  }
  function hookScene(sc) {
    if (sc.__tw1) return;
    sc.__tw1 = { hemi: null, sun: null, sky: null, n: -1 };
    S.scenes++;
    let user = sc.onBeforeRender, busy = false;
    const mine = function(r, s, cam, rt) {
      if (busy) return;
      busy = true;
      try {
        if (user) user.call(this, r, s, cam, rt);
      } finally {
        busy = false;
      }
      try {
        apply(this);
      } catch (e) {
        if (!S.error) {
          S.error = String(e && e.message || e);
          console.warn("[tw1] 停用：" + S.error);
        }
      }
    };
    Object.defineProperty(sc, "onBeforeRender", { configurable: true, get() {
      return mine;
    }, set(f) {
      if (f !== mine) user = f;
    } });
  }
  function parts(sc) {
    const p = sc.__tw1, kids = sc.children;
    if (p.n === kids.length) return p;
    p.n = kids.length;
    p.hemi = p.sun = p.sky = null;
    for (const o of kids) {
      if (!p.hemi && o.isHemisphereLight) p.hemi = o;
      else if (o.isDirectionalLight && (!p.sun || o.castShadow && !p.sun.castShadow)) p.sun = o;
      else if (!p.sky && o.isMesh && o.material && o.material.uniforms && o.material.uniforms.solar && o.material.uniforms.night && o.material.uniforms.horizon) p.sky = o;
    }
    if (p.sky && !p.sky.__tw1) hookSky(p.sky);
    return p;
  }
  // 雲每一點要疊十八層雜訊，是整個畫面最貴的一塊。地平線以下雲的份量本來就是零，只剩太陽附近的光暈會被它遮一點，
  // 所以離太陽夠遠的就不算。別把天空改成最後才畫來省：遠山畫完會清掉深度，天空會整個蓋掉它。
  const CLOUD = ["vec2 q=p*1.17+fb(p*2.71)*.49;", "float f=fb(q);", "float f2=fb(q+toward*.071);"];
  const SPARE = ["bool low47=d.y<0.&&dist>.75;vec2 q=p*1.17;if(!low47)q+=fb(p*2.71)*.49;", "float f=0.,f2=0.;if(!low47)f=fb(q);", "if(!low47)f2=fb(q+toward*.071);"];
  function spare(m) {
    const fs = m.fragmentShader;
    if (typeof fs !== "string" || CLOUD.some((s) => fs.split(s).length !== 2)) return;
    m.fragmentShader = CLOUD.reduce((s, c, i) => s.replace(c, SPARE[i]), fs);
    m.needsUpdate = true;
  }
  function hookSky(m) {
    m.__tw1 = 1;
    spare(m.material);
    const u = m.material.uniforms;
    let keep29 = null;
    let ub = m.onBeforeRender, ua = m.onAfterRender;
    m.onBeforeRender = function(...a) {
      ub && ub.apply(this, a);
      if (live()) {
        keep29 = [u.deep47?.value, u.night.value, u.twilight?.value];
        if (u.deep47) u.deep47.value = 0;
        u.night.value = P.N;
        if (u.twilight) u.twilight.value = P.W;
        u.rain.__keep = u.rain.value;
        u.rain.value = Math.max(u.rain.value, skyRain);
        m.material.uniformsNeedUpdate = true;
      }
    };
    m.onAfterRender = function(...a) {
      ua && ua.apply(this, a);
      if (keep29) {
        if (u.deep47) u.deep47.value = keep29[0];
        u.night.value = keep29[1];
        if (u.twilight) u.twilight.value = keep29[2];
        keep29 = null;
      }
      if (u.rain.__keep != null) {
        u.rain.value = u.rain.__keep;
        u.rain.__keep = null;
      }
    };
  }
  let skyRain = 0, lastT = 0, frameStamp = -1, look0 = null;
  const live = () => S.on && !S.manual;
  function apply(sc) {
    if (!live() || !sc.fog) return;
    const p = parts(sc);
    if (!p.sky) return;
    const now = performance.now();
    if (frameStamp !== now) {
      const dt = lastT ? Math.min(0.25, (now - lastT) / 1e3) : 1;
      lastT = now;
      frameStamp = now;
      smooth(target(), dt);
      look0 = look();
      syncPreset();
      S.applied++;
    }
    const L = look0, u = p.sky.material.uniforms;
    const cover = clamp(u.cover47 ? +u.cover47.value || 0 : 0), deep = clamp(u.deep47 ? +u.deep47.value || 0 : 0);
    const k = 1 - Math.max(sm(0.352001, 1, cover), sm(0.2, 0.8, deep));
    S.cover = cover;
    S.deep = deep;
    S.k = k;
    u.night.value = mix(u.night.value, P.N, k);
    if (u.twilight) u.twilight.value = mix(u.twilight.value, P.W, k);
    const rainU = P.rain < 0.02 ? 0 : P.rain;
    u.rain.value = rainU;
    skyRain = Math.max(rainU, P.cloud * 0.78);
    const o = u.solar.value, nb = P.N * P.N;
    o.set(mix(P.sky[0], o.x, nb), mix(P.sky[1], o.y, nb), mix(P.sky[2], o.z, nb)).normalize();
    const f = sc.fog;
    if (f.color) {
      const c = f.color;
      c.setRGB(mix(c.r, L.fogC[0], k), mix(c.g, L.fogC[1], k), mix(c.b, L.fogC[2], k));
    }
    if (f.density != null) f.density = mix(f.density, L.fogD, k);
    if (p.hemi) {
      const h = p.hemi;
      h.color.setRGB(mix(h.color.r, L.hemi[0], k), mix(h.color.g, L.hemi[1], k), mix(h.color.b, L.hemi[2], k));
      h.groundColor.setRGB(mix(h.groundColor.r, L.gnd[0], k), mix(h.groundColor.g, L.gnd[1], k), mix(h.groundColor.b, L.gnd[2], k));
      h.intensity = mix(h.intensity, L.hemiI, k);
    }
    if (p.sun) {
      const s = p.sun, tun = 1 - sm(0.5, 1, deep);
      s.color.setRGB(mix(s.color.r, L.sunC[0], k), mix(s.color.g, L.sunC[1], k), mix(s.color.b, L.sunC[2], k));
      s.intensity = mix(s.intensity, L.sunI * tun, k);
      if (k > 0) {
        // 方位跟亮度一起換。洞裡的光從固定方向來，出洞時直接換成真的太陽，影子會在一格內整個換邊。
        // 一格可能畫好幾次，已經轉過的就不再轉。
        const at = s.target.position, was = p.sunAt ??= at.clone();
        if (!was.equals(s.position)) {
          s.position.sub(at).multiplyScalar((1 - k) / 185);
          s.position.x += P.dir[0] * k;
          s.position.y += P.dir[1] * k;
          s.position.z += P.dir[2] * k;
          was.copy(s.position.setLength(185).add(at));
        }
        s.updateMatrixWorld();
      }
    }
  }
  function receive29(d) {
    if (!d || d.type !== TYPE || d.v !== V) return;
    S.msgs++;
    if (d.clock && Number.isFinite(d.clock.sec)) {
      setClock(d.clock.date, d.clock.sec, !!d.clock.jump);
      S.src = "msg";
    }
    if (d.weather) setWx(d.weather, d.weather.src || "msg");
    if (d.pos && Number.isFinite(d.pos.lat) && Number.isFinite(d.pos.lon)) S.pos = { lon: d.pos.lon, lat: d.pos.lat };
  }
  try {
    if (parent !== window) receive29(parent.RideBridge?.snapshot?.(true));
  } catch {
  }
  addEventListener("message", (e) => {
    if (e.origin === location.origin) receive29(e.data);
  });
  const hello = () => {
    try {
      if (parent !== window) parent.postMessage({ type: TYPE + "-hello", v: V, line: LINE }, location.origin);
    } catch (e) {
    }
  };
  hello();
  addEventListener("DOMContentLoaded", () => {
    ui();
    hello();
  });
  const iv = setInterval(() => {
    ui();
    if (followBtn) clearInterval(iv);
  }, 250);
  window.RideEnv = {
    v: V,
    state: S,
    get look() {
      return { ...P, tod: P.tod };
    },
    // 現在是當天第幾秒
    get sec() {
      return nowTod();
    },
    set(o) {
      if (o.rate != null && Number.isFinite(+o.rate)) {
        wallSec0 = wallSec0 + (performance.now() - wall0) / 1e3 * S.rate;
        wall0 = performance.now();
        S.rate = +o.rate;
      }
      if (o.clock) setClock(o.clock.date, o.clock.sec, o.clock.jump !== false);
      if (o.weather) setWx(o.weather, o.weather.src || "api");
      if (o.pos) S.pos = o.pos;
      if (o.snap) fast = 1;
    },
    follow() {
      S.manual = false;
      paintBtn();
    },
    off() {
      S.on = true;
    },
    onAgain() {
      S.on = true;
    }
  };
  const st = document.createElement("style");
  st.textContent = "#tw1Follow{font-size:12px;padding:0 10px;opacity:.92}";
  (document.head || document.documentElement).appendChild(st);
})();
