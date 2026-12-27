(() => {
  globalThis.on141 = true;
  globalThis.t141 = (st, data, trip) => {
    if (data.s) return st;
    const c = window.core90, L = c?.leg, l90 = window.line90;
    if (!(L > 0) || !l90?.dwell || c.trip !== trip) return st;
    const tm = window.tm90 || { st: -4 }, H = Math.max(0.5, l90.dwell(L - 1) + tm.st), add = H - tm.st - 8;
    return add ? { ...st, t: st.t + add } : st;
  };
  const ready = () => {
    const c = window.core90, tr = c?.trip;
    if (!tr || c.changing || !window.ride?.state) return false;
    if (globalThis.stnReady141 && !globalThis.stnReady141()) return false;
    for (const E of tr.s131?.both || []) if (E.need141?.()) return false;
    return true;
  };
  window.ride141 = { ready, wait(ms = 8e3) {
    const t0 = performance.now();
    return new Promise((ok) => {
      const f = () => {
        if (ready()) return ok(true);
        if (performance.now() - t0 > ms) return ok(false);
        setTimeout(f, 50);
      };
      f();
    });
  } };
  if (!window.station91?.on) return;
  const el = [...document.scripts].filter((s) => /\/station91\.js(\?|$)/.test(s.src)).pop();
  if (!el) {
    console.error("stn141：找不到 station91.js");
    return;
  }
  const HERE141 = el.src;
  if ("st2" in window.station91) {
    (() => {
      const q = new URLSearchParams(location.search);
      if (q.get("station91") === "0") return;
      const ELEV = q.get("st1") !== "0", ST2 = q.get("st2") !== "0", ST3 = ST2 && q.get("st3") !== "0", ST3S = ST3 && q.get("st3s") !== "0", ST3Y = ST3 && q.get("st3y") !== "0";
      const SP1 = ST2 && q.get("sp1") !== "0", SP1SIGN = +(q.get("sp1sign") || 1);
      let sp1q = Promise.resolve();
      const HERE = HERE141;
      const MOD = new URL("line91.js", HERE).href, SIDE = new URL("wk24-side.js", HERE).href, ISLAND = new URL("island.js", HERE).href;
      const BUDGET = new URL("budget.mjs", HERE).href, ART = new URL("art/", HERE).href, ARTLOW = new URL("art-low/", HERE).href;
      const SHARED = new URL("../../station-art/", HERE141).href;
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
      globalThis.stnReady141 = () => {
        const tr = window.core90?.trip;
        if (!tr) return false;
        let any = false;
        for (const y of live) if (y.trip === tr) {
          any = true;
          if (y.need()) return false;
        }
        return !any || current === tr;
      };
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
        for (const x of live) if (!x.hold24() && (x.stepped ? now - x.last > 3e3 : now - x.born > 6e4)) {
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
        if (data.side !== want) {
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
        const pending24 = q.get("trip23") !== "1" && window.N90?.leg === trip.i && window.core90?.line?.id === trip.id && typeof WeakRef === "function" ? new WeakRef(window.N90) : null;
        const x = {
          hold24() {
            if (!pending24 || this.stepped) return false;
            const next = pending24.deref();
            if (!next || next.dead || next !== window.N90) return false;
            const c = window.core90;
            if (data.s && next.ready && c?.playing && c.trip.duration - c.t < 10) prime(0, false);
            return true;
          },
          need: () => !failed && !model && near,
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
          near = d < 390 || data.s > 0;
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
            for (const o of own) o.visible = true;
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
          if (!model) {
            if (!failed && Math.abs(st.s - data.s) < Math.min(299, trip.length / 2)) for (const o of own) o.visible = false;
            return;
          }
          for (const o of own) o.visible = false;
          const d = Math.abs(st.s - data.s);
          model.root.visible = d < Math.min(299, trip.length / 2);
          info.models[code] = model.info;
          if (model.root.visible) model.update(globalThis.t141(shift ? { ...st, s: st.s - shift } : st, data, trip), cam, null);
        };
      };
    })();
  } else {
    (() => {
      const q = new URLSearchParams(location.search);
      if (q.get("station91") === "0") return;
      const ELEV = q.get("st1") !== "0";
      const HERE = HERE141;
      const MOD = new URL("line91.js", HERE).href, SIDE = new URL("wk24-side.js", HERE).href, ISLAND = new URL("island.js", HERE).href;
      const BUDGET = new URL("budget.mjs", HERE).href, ART = new URL("art/", HERE).href;
      const SHARED = new URL("../../station-art/", HERE141).href;
      const LINES = window.station91list || {}, KIND = window.station91kind || {};
      const live = /* @__PURE__ */ new Set();
      const info = window.station91 = { on: true, st1: ELEV, loaded: [], built: 0, failed: [], released: 0, kinds: {} };
      let current = null;
      globalThis.stnReady141 = () => {
        const tr = window.core90?.trip;
        if (!tr) return false;
        let any = false;
        for (const y of live) if (y.trip === tr) {
          any = true;
          if (y.need()) return false;
        }
        return !any || current === tr;
      };
      setInterval(() => {
        const now = performance.now();
        for (const x of live) if (!x.hold24() && (x.stepped ? now - x.last > 3e3 : now - x.born > 6e4)) {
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
          img.src = ART + key + ".webp";
        });
      }
      async function elevated(T, trip, data, key, kind, quick) {
        const [mod, budget, tex] = await Promise.all([kind === "side" ? import(SIDE) : import(ISLAND), import(BUDGET), artOf(T, key, !!trip.style?.low)]);
        let d = { ...data, art91: { texture: tex }, art: { texture: tex } };
        if (trip.id.startsWith("krtc") && !d.psd && !d.spec?.psd && !d.spec?.psdHint) d.psd = "none";
        const k = data === trip.from ? trip.i : data === trip.to ? trip.i + 1 : -1;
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
        const code = data.spec?.code, key = LINES[trip.id.replace(/-[ab]$/, "")]?.[code];
        if (!key) return generic();
        const kind = KIND[key];
        if (kind && !ELEV) return generic();
        const want = (window.station91right || []).includes(key) ? 1 : -1;
        if (data.side !== want) {
          console.warn("station91：" + code + " 月台側別 " + data.side + "，站表 " + want + "，用原樣");
          return generic();
        }
        if (!T?.Group || !T?.Mesh || !T?.Vector3) {
          console.error("station91：three.js 命名空間不對，" + code + " 用原樣");
          return generic();
        }
        const start = scene.children.length, step = generic(), own = scene.children.slice(start);
        let model = null, pending = null, near = false, failed = false;
        const pending24 = q.get("trip23") !== "1" && window.N90?.leg === trip.i && window.core90?.line?.id === trip.id && typeof WeakRef === "function" ? new WeakRef(window.N90) : null;
        const x = {
          hold24() {
            if (!pending24 || this.stepped) return false;
            const next = pending24.deref();
            if (!next || next.dead || next !== window.N90) return false;
            const c = window.core90;
            if (data.s && next.ready && c?.playing && c.trip.duration - c.t < 10) prime(0, false);
            return true;
          },
          need: () => !failed && !model && near,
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
          near = d < 390 || data.s > 0;
          if (!near) {
            if (d > 425) x.release();
            return;
          }
          if (model || pending) return;
          pending = (kind ? elevated(T, trip, data, key, kind, quick) : import(MOD).then((m) => m.makeStation(T, trip, { ...data, spec: { ...data.spec, code: key } }, SHARED, quick))).then((v) => {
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
          }).catch((e) => {
            failed = true;
            for (const o of own) o.visible = true;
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
          if (!model) {
            if (!failed && Math.abs(st.s - data.s) < Math.min(299, trip.length / 2)) for (const o of own) o.visible = false;
            return;
          }
          for (const o of own) o.visible = false;
          const d = Math.abs(st.s - data.s);
          model.root.visible = d < Math.min(299, trip.length / 2);
          if (model.root.visible) model.update(globalThis.t141(st, data, trip), cam, null);
        };
      };
    })();
  }
})();
