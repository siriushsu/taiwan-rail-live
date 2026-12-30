(() => {
  const q = new URLSearchParams(location.search);
  if (q.get("station91") === "0") return;
  const ELEV = q.get("st1") !== "0", ST2 = q.get("st2") !== "0", ST3 = ST2 && q.get("st3") !== "0", ST3S = ST3 && q.get("st3s") !== "0", ST3Y = ST3 && q.get("st3y") !== "0";
  const SP1 = ST2 && q.get("sp1") !== "0", SP1SIGN = +(q.get("sp1sign") || 1);
  let sp1q = Promise.resolve();
  const HERE = document.currentScript.src;
  const MOD = new URL("line91.js", HERE).href, SIDE = new URL("wk24-side.js", HERE).href, ISLAND = new URL("island.js", HERE).href;
  const BUDGET = new URL("budget.mjs", HERE).href, ART = new URL("art/", HERE).href, ARTLOW = new URL("art-low/", HERE).href;
  const SHARED = new URL("station-art/", document.baseURI).href;
  const LINES = window.station91list || {}, KIND = { ...window.station91kind || {}, ...ST3Y ? window.station91kind93 : {} };
  const L93 = window.station91list93 || {}, R93 = window.station91right93 || [];
  const SKIP = (q.get("st3skip") || "").split(",");
  const key93 = (id, code) => {
    const k = L93[id]?.[code];
    if (!k || SKIP.includes(code)) return null;
    if (window.station91kind93?.[k]) return ST3Y ? k : null;
    return ST3S ? k : null;
  };
  const live = /* @__PURE__ */ new Set();
  const info = window.station91 = { on: true, st1: ELEV, st2: ST2, st3: { s: ST3S, y: ST3Y }, models: {}, loaded: [], built: 0, failed: [], released: 0, kinds: {} };
  let current = null;
  let AL = null;
  const ALP = import(new URL("align.js", HERE).href).then((m) => {
    AL = m;
  }).catch(() => {
  });
  const symDoors = (id) => {
    const a = AL?.alignment(id);
    if (!a) return null;
    const c = a.doorCenters.map((x) => x - a.head + a.length / 2), z = c.map((x, i) => (x - c[c.length - 1 - i]) / 2);
    z.perCar = AL.perCar?.(id) || null;
    return z;
  };
  const stationIndex = (trip, data) => !Number.isInteger(trip.i) ? -1 : !data.s ? trip.i : Math.abs(data.s - trip.length) < 1 ? trip.i + 1 : -1;
  setInterval(() => {
    const now = performance.now();
    // 月台視角會照本站平面改這座月台，放掉再重蓋就變回沒改過的樣子：開頁慢、切到別的 App 再回來都不放
    for (const x of live) if (!(window.RideSeat && x.trip === current) && (x.stepped ? now - x.last > 3e3 : now - x.born > 6e4)) {
      x.release();
      live.delete(x);
    }
  }, 1e3);
  function artOf(T, key, low) {
    return new Promise((ok, no) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const t = new T.Texture(img);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = low ? 4 : 8;
        t.needsUpdate = true;
        ok(t);
      };
      img.onerror = () => no(Error("字圖載入失敗 " + key));
      img.src = (low && ST2 ? ARTLOW : ART) + key + ".webp";
    });
  }
  async function elevated(T, trip, data, key, kind, quick) {
    const [mod, budget, tex] = await Promise.all([kind === "side" ? import(SIDE) : import(ISLAND), import(BUDGET), artOf(T, key, !!trip.style?.low)]);
    let d = { ...data, art91: { texture: tex }, art: { texture: tex } };
    if (trip.id.startsWith("krtc") && !d.psd && !d.spec?.psd && !d.spec?.psdHint) d.psd = "none";
    const k = stationIndex(trip, data);
    if (window.s18b?.stationData && k >= 0) d = window.s18b.stationData(trip.id, k, d, trip.length);
    else if (window.stop90?.at && k >= 0 && d.headOffset == null) d = { ...d, headOffset: window.stop90.at(trip.id, k) };
    let model;
    try {
      model = await mod.makeStation(T, trip, d, null, quick);
    } catch (e) {
      tex.dispose();
      throw e;
    }
    budget.stationBudget(T, trip, model);
    if (model.info) model.info.headOffset = d.headOffset ?? null;
    const dispose = model.dispose;
    model.dispose = function(...a) {
      try {
        return dispose.apply(this, a);
      } finally {
        tex.dispose();
      }
    };
    return model;
  }
  globalThis.stn91 = function(T, scene, trip, data, generic) {
    const code = data.spec?.code, key = key93(trip.id, code) || LINES[trip.id.replace(/-[ab]$/, "")]?.[code];
    if (!key) {
          if (!/^mrt-(R|R_XBT|G_XBT)-/.test(trip.id)) return generic();
          const head = window.stop90.at(trip.id, stationIndex(trip, data));
          data.gap78 = window.rideDoors.centers(head);
          const step = generic();
          return (st, cam) => step(st.door && !!data.s === (st.t >= trip.duration/2) ? {...st, s:data.s} : st, cam);
        }
    const kind = KIND[key];
    if (kind && !ELEV) return generic();
    const want = [...window.station91right || [], ...R93].includes(key) && !window.station91left93?.[trip.id]?.includes(code) ? 1 : -1;
    if (data.side !== want && data.spec.sideSource !== "survey") {
      console.warn("station91：" + code + " 月台側別 " + data.side + "，站表 " + want + "，用原樣");
      return generic();
    }
    if (!T?.Group || !T?.Mesh || !T?.Vector3) {
      console.error("station91：three.js 命名空間不對，" + code + " 用原樣");
      return generic();
    }
    const start = scene.children.length, step = generic(), own = scene.children.slice(start);
    let model = null, pending = null, near = false, failed = false;
    const kk = stationIndex(trip, data);
    const shift = !kind && ST2 && kk >= 0 && window.stop90?.at ? +window.stop90.at(trip.id, kk) || 0 : 0;
    const x = {
      trip,
      born: performance.now(),
      last: 0,
      stepped: false,
      hide() {
        if (model) model.root.visible = false;
      },
      release() {
        if (model) {
          model.root.removeFromParent();
          model.dispose();
          model = null;
          info.released++;
          const i = info.loaded.indexOf(code);
          if (i >= 0) info.loaded.splice(i, 1);
        }
      }
    };
    live.add(x);
    function prime(s, quick) {
      if (failed) return;
      const d = Math.abs(s - data.s);
      near = d < 390;
      if (!near) {
        if (d > 425) x.release();
        return;
      }
      if (model || pending) return;
      function sp1Build(m, trip2, data2, key2, quick2) {
        const run = () => {
          const a = AL?.alignment(trip2.id), z = symDoors(trip2.id);
          if (!a || !z) return m.makeStation(T, trip2, { ...data2, spec: { ...data2.spec, code: key2 } }, SHARED, quick2);
          const c = window.rideDoors.centers(shift, data2.side);
          c.perCar = z.perCar;
          globalThis.st92doors = c;
          try {
            return m.makeStation(T, trip2, { ...data2, spec: { ...data2.spec, code: key2 } }, SHARED, quick2);
          } finally {
            globalThis.st92doors = z;
          }
        };
        const p = sp1q.then(run);
        sp1q = p.catch(() => {
        });
        return p;
      }
      pending = (kind ? elevated(T, trip, data, key, kind, quick) : SP1 && shift ? ALP.then(() => import(MOD)).then((m) => sp1Build(m, trip, data, key, quick)) : ALP.then(() => {
        if (shift && !globalThis.st92doors) globalThis.st92doors = symDoors(trip.id);
      }).then(() => import(MOD)).then((m) => m.makeStation(T, trip, { ...data, spec: { ...data.spec, code: key } }, SHARED, quick))).then((v) => {
        if (!near) {
          v.dispose();
          return;
        }
        model = v;
        model.root.visible = false;
        scene.add(model.root);
        info.built++;
        info.loaded.push(code);
        info.kinds[code] = kind || "line91";
        if (v.info) v.info.shift92 = shift;
      }).catch((e) => {
        failed = true;
        info.failed.push(code);
        console.error("station91 " + code, e);
      }).finally(() => {
        pending = null;
      });
    }
    if (!data.s) prime(0, true);
    return (st, cam) => {
      if (current !== trip) {
        for (const y of live) if (y.trip !== trip) y.hide();
        current = trip;
      }
      x.stepped = true;
      x.last = performance.now();
      live.add(x);
      step(st, cam);
      prime(st.s, false);
      if (!model) return;
      for (const o of own) o.visible = false;
      const d = Math.abs(st.s - data.s);
      model.root.visible = d < Math.min(299, trip.length / 2);
      info.models[code] = model.info;
      if (model.root.visible) model.update(shift ? { ...st, s: st.s - shift } : st, cam, null);
    };
  };
})();
