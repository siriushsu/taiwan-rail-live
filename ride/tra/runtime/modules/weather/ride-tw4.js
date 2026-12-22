;
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.get("tw4") === "0" || Q.get("tw3") === "0" || Q.get("tw2") === "0" || Q.get("tw1") === "0") return;
  const d0 = Object.getOwnPropertyDescriptor(Object.prototype, "fog");
  if (!d0 || !d0.set) return;
  const LINE = Q.get("line") || "";
  const DRIVERLESS = /^mrt-(BR|Y)-/.test(LINE);
  const UNDER = Q.get("tw4u") === "0" ? 0 : 1;
  const FIX = Q.get("tw4x") !== "0";
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const sm = (a, b, x) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const lin = (c) => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  const rgb = (h) => [lin((h >> 16 & 255) / 255), lin((h >> 8 & 255) / 255), lin((h & 255) / 255)];
  const S = { on: true, scenes: 0, cabins: 0, frames: 0, applied: 0, error: null, under: UNDER };
  // 只記得、不抓住：離站後的場景要能被回收，不然坐得越久留得越多
  const SC = [];
  const alive = () => {
    const L = [];
    for (let i = 0; i < SC.length; i++) {
      const sc = SC[i].deref();
      if (sc) L.push(sc);
      else SC.splice(i--, 1);
    }
    return L;
  };
  const LAMP = rgb(16769212), LAMPG = rgb(11836550), KEY = rgb(16767150);
  const DUSK = rgb(14214399), DUSKG = rgb(9083064);
  const DAWN = rgb(13819647), DAWNK = rgb(12900607);
  Object.defineProperty(Object.prototype, "fog", {
    configurable: true,
    enumerable: false,
    get: d0.get,
    set(v) {
      d0.set.call(this, v);
      if (this && this.isScene === true) hook(this);
    }
  });
  function hook(sc) {
    if (sc.__tw4) return;
    sc.__tw4 = { n: -1, restore: null };
    S.scenes++;
    SC.push(new WeakRef(sc));
    const ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender");
    if (!ds || !ds.get) return;
    const inner = ds.get.call(sc);
    const mine = function(r, s, cam, rt) {
      undo(this.__tw4);
      inner.call(this, r, s, cam, rt);
      try {
        apply(this);
      } catch (e) {
        if (!S.error) {
          S.error = String(e && e.message || e);
          console.warn("[tw4] 停用：" + S.error);
        }
      }
    };
    Object.defineProperty(sc, "onBeforeRender", { configurable: true, get() {
      return mine;
    }, set: ds.set });
    const da = Object.getOwnPropertyDescriptor(sc, "onAfterRender");
    if (!da || "value" in da) {
      const prev = sc.onAfterRender;
      sc.onAfterRender = function(...a) {
        const r = prev && prev.apply(this, a);
        undo(this.__tw4);
        return r;
      };
    }
  }
  function undo(c) {
    if (c && c.restore) {
      for (const [o, v] of c.restore) {
        o.intensity = v[0];
        o.color.setRGB(v[1], v[2], v[3]);
        if (o.groundColor) o.groundColor.setRGB(v[4], v[5], v[6]);
      }
      c.restore = null;
    }
  }
  function keep(c, o) {
    c.restore.push([o, [o.intensity, o.color.r, o.color.g, o.color.b, ...o.groundColor ? [o.groundColor.r, o.groundColor.g, o.groundColor.b] : []]]);
  }
  const tint = (col, t, tg) => {
    if (t > 0) col.setRGB(mix(col.r, tg[0], t), mix(col.g, tg[1], t), mix(col.b, tg[2], t));
  };
  const live = () => {
    const R = window.RideEnv;
    return S.on && R && R.state.on && !R.state.manual && R.look && Number.isFinite(R.look.N) && window.RideEnv2 && RideEnv2.look && RideEnv2.look.F;
  };
  let stamp = -1, L = null;
  function frame() {
    const now = performance.now();
    if (stamp === now) return;
    stamp = now;
    S.frames++;
    const F = RideEnv2.look.F, k = clamp(Number.isFinite(RideEnv.state.k) ? RideEnv.state.k : 0);
    const kk = mix(UNDER, 1, k);
    const N = F.N || 0, deep = F.deep || 0, am = F.am ? 1 : 0;
    const late = N * sm(0.3, 0.9, deep);
    const edge = Math.max(N * (1 - late), (F.blue || 0) * 0.6);
    const dusk = edge * (1 - am), dawn = edge * am;
    L = { k, kk, late: late * kk, dusk: dusk * kk * (1 - 0.5 * sm(0.3, 1, F.cloud || 0)), dawn: dawn * kk, view: window.ride && ride.state && ride.state.view };
  }
  function apply(sc) {
    if (!live() || sc.fog) return;
    const c = sc.__tw4;
    if (c.n !== sc.children.length) {
      c.n = sc.children.length;
      c.hemi = null;
      c.dirs = [];
      for (const o of sc.children) {
        if (o.isHemisphereLight && !c.hemi) c.hemi = o;
        else if (o.isDirectionalLight) c.dirs.push(o);
      }
      if (c.hemi && !c.kind) {
        c.kind = "cabin";
        S.cabins++;
      }
    }
    if (FIX && !S.rod && !S.rodSkip && sc.children.length <= 2) fixRod(sc);
    if (FIX && !S.moon && window.RideEnv3 && RideEnv3.sky && RideEnv3.sky.tw3m) {
      const m = RideEnv3.sky.tw3m.value, v = [-0.93, 0.15, 0.12], l = Math.hypot(...v);
      for (let i = 0; i < 3; i++) m[i] = v[i] / l;
      S.moon = 1;
    }
    if (!c.hemi) return;
    frame();
    if (!DRIVERLESS && L.view !== "salon") return;
    const { late, dusk, dawn } = L;
    if (late + dusk + dawn < 1e-4) return;
    c.restore = [];
    const h = c.hemi;
    keep(c, h);
    const key = c.dirs.reduce((a, b) => !a || b.intensity > a.intensity ? b : a, null);
    if (key) keep(c, key);
    tint(h.color, 0.36 * late, LAMP);
    if (h.groundColor) tint(h.groundColor, 0.42 * late, LAMPG);
    h.intensity *= 1 - 0.2 * late;
    if (key) {
      tint(key.color, 0.5 * late, KEY);
      key.intensity *= 1 + 0.45 * late;
    }
    tint(h.color, 0.3 * dusk, DUSK);
    if (h.groundColor) tint(h.groundColor, 0.25 * dusk, DUSKG);
    h.intensity *= 1 - 0.04 * dusk;
    if (key) tint(key.color, 0.25 * dusk, KEY);
    tint(h.color, 0.42 * dawn, DAWN);
    h.intensity *= 1 - 0.1 * dawn;
    if (h.groundColor) tint(h.groundColor, 0.3 * dawn, DUSKG);
    if (key) {
      tint(key.color, 0.45 * dawn, DAWNK);
      key.intensity *= 1 - 0.1 * dawn;
    }
    S.applied++;
  }
  const ROD0 = "float tw3rc=(1.-smoothstep(.008,.012,tw3rod))*min(tw3w,1.),tw3rr=smoothstep(.009,.012,tw3rod)*(1.-smoothstep(.012,.017,tw3rod))*min(tw3w,1.);";
  const ROD1 = "float tw3rc=(1.-smoothstep(.011,.0165,tw3rod))*min(tw3w,1.),tw3rr=smoothstep(.012,.0165,tw3rod)*(1.-smoothstep(.0165,.023,tw3rod))*min(tw3w,1.);";
  function fixRod(sc) {
    for (const o of sc.children) {
      const m = o.material;
      if (!m || m.__tw4 || !m.uniforms || !m.uniforms.tw3w || typeof m.fragmentShader !== "string") continue;
      m.__tw4 = 1;
      if (m.fragmentShader.split(ROD0).length !== 2) {
        S.rodSkip = 1;
        continue;
      }
      m.fragmentShader = m.fragmentShader.replace(ROD0, ROD1);
      m.needsUpdate = true;
      S.rod = 1;
    }
  }
  window.RideEnv4 = { v: 1, state: S, get scenes() {
    return alive();
  }, get look() {
    return L;
  }, off() {
    S.on = false;
  } };
})();
