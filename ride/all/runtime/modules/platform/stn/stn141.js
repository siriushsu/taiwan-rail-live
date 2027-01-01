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
  // 同一路線有不同客室，依實際車型配座。
  // 座位依客室模型的 x、-z 與地板高度，d=0 在鏡頭正下方。
  const variants = new Map();
  window.passengerCar78 = trip => {
    const id = trip.fleet39?.id;
    if (id !== "tymc-express" && id !== "klrt-citadis") return;
    if (variants.has(id)) return variants.get(id);
    const seats = [], stands = [], decks = [], holds = [];
    const car = {id, kind:"local", cap:8, seats, stands, decks, holds, leaves:[], aisle:0,
      partition:0, origin:{x:0,d:0}, cam139:{x:0,d:0}};
    const seat = (x, d, yaw, bench, rise = 0) => seats.push({
      i:seats.length, x, d, f:Math.sign(x), yaw, bench, h:car.seatY + rise, rise
    });
    if (id === "tymc-express") {
      Object.assign(car, {W:1.46,H:2.15,d0:.25,end:20.51,doors:[.82,18.92],gap:1.14,doorH:1.86,seatY:.514,depth:.445});
      // 前兩排的一側是行李架，位置隨行車方向對調。
      const rack = trip.id.endsWith("-a") ? -1 : 1;
      for (const f of [-1,1]) for (let row=f===rack?2:0; row<13; row++) {
        const facing = row < 2 ? -1 : 1, d = 2.07 + row*1.06 - facing*.106;
        for (const x of [.6505,1.1455]) seat(f*x, d, facing>0 ? 0 : Math.PI, false);
      }
    } else {
      Object.assign(car, {kind:"tram",W:1.266,H:2.336,d0:-6.97,end:22.94,doors:[-5.91,2.615,13.315,21.88],gap:1.3,doorH:2.024,seatY:.455,depth:.47});
      for (const d of car.doors) stands.push({x:0,d});
      for (const f of [-1,1]) {
        for (const start of [-4.63,5.93,16.53]) {
          decks.push({f,d:start+2.035,width:.93,length:4.07});
          for (const [i, offset] of [.35,1.71,2.36,3.72].entries())
            for (const x of [.57,1.008]) seat(f*x, start+offset, i%2 ? 0 : Math.PI, false, .133);
        }
        for (const [door, side] of [[2.615,1],[13.315,-1]]) {
          for (const dir of [-1,1]) {
            if (dir===side && f===-side) continue; // 輪椅區
            for (const j of [-1,0,1]) seat(f*.905, door+dir*1.634+j*.483, -f*Math.PI/2, true);
          }
          for (const offset of [.53,1.36,2.14,3.3,4.12,4.87])
            holds.push({x:f*.863,d:door-2.705+offset,h:1.65,f});
        }
      }
    }
    variants.set(id, car);
    return car;
  };
  // 通用站與專屬站共用一組門心。前三種車型的座標以整列中心為原點，
  // 先對準鏡頭所在車廂，再按各站實際停點平移。三鶯的客室原點在車頭後方。
  window.regionalStation78 = (trip, data) => {
    const id = trip.id, index = trip.i + Number(!!data.s);
    const head = window.stop90?.at(id, index) ?? 0;
    const offset = Math.min(32, trip.length * .08);
    const both = doors => doors.slice().reverse().map(x => -x).concat(doors);
    let centers, shift;
    if (id.startsWith("tymc-")) {
      const center = 41.03 - offset + 8.15;
      const express = window.passengerCar78(trip);
      centers = express ? both([4.11, ...express.doors.map(d => 41.03 - offset + d), 36.655])
        : both([4.11, center - 6.015, center, center + 6.015, 30.64, 36.655]);
      shift = head - 41.03;
    } else if (id.startsWith("krtc-K")) {
      const center = 32.725 - offset + 9.37;
      centers = both([-8.085, -2.695, 2.695, 8.085].map(x => center + x).concat(24.447, 29.837));
      shift = head - 32.725;
    } else if (id.startsWith("tmrt-")) {
      const center = 22.17 - offset + 8.99;
      centers = [-19.245, -14.5, ...[-8.16, -4.08, 0, 4.08, 8.16].map(x => center + x), 11.4, 15.48, 19.56];
      shift = head - 22.17;
    } else if (id.startsWith("sanying-")) {
      centers = Array.from({length:6}, (_, i) => 4.25 + 4.74 * i);
      shift = head - offset;
    } else return;
    data.gap78 = centers.map(x => x + shift);
    data.generic78 = !data.specific78;
  };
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
      // 共用新版人物與站體動畫，各站圖資仍讀本系統。
      const models = new URL("../../../../runtime/modules/stations/", HERE);
      const MOD = new URL("line91.js", models).href, SIDE = new URL("wk24-side.js", models).href, ISLAND = new URL("island.js", models).href;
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
        // 月台視角會照本站平面改這座月台，放掉再重蓋就變回沒改過的樣子：開頁慢、切到別的 App 再回來都不放
        for (const x of live) if (!(window.RideSeat && x.trip === current) && !x.hold24() && (x.stepped ? now - x.last > 3e3 : now - x.born > 6e4)) {
          x.release();
          live.delete(x);
        }
      }, 1e3);
      async function artOf(T, key, low) {
        const { picture } = await import(new URL("../../../../runtime/modules/motion/pic.js", HERE).href), t = await picture(T, (low && ST2 ? ARTLOW : ART) + key + ".webp", true, !!low);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = low ? 4 : 8;
        t.needsUpdate = true;
        return t;
      }
      async function elevated(T, trip, data, key, kind, quick) {
        const [mod, budget, tex] = await Promise.all([kind === "side" ? import(SIDE) : import(ISLAND), import(BUDGET), artOf(T, key, !!trip.style?.low)]);
        let d = { ...data, art91: { texture: tex }, art: { texture: tex } };
        if (trip.id.startsWith("krtc") && !d.psd && !d.spec?.psd && !d.spec?.psdHint) d.psd = "none";
        const k = stationIndex(trip, data);
        if (window.s18b?.stationData && k >= 0) d = window.s18b.stationData(trip.id, k, d, trip.length);
        else if (window.stop90?.at && k >= 0 && d.headOffset == null) d = { ...d, headOffset: window.stop90.at(trip.id, k) };
        if (data.gap78) d.doorCenters = data.gap78;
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
        if (!key) return generic();
        const kind = key === "tymc-A3" || key === "tymc-A11" ? "island" : key === "tymc-A15" ? "side" : KIND[key];
        // 林口直通車走內股，月台仍在外股旁。
        if (key === "tymc-A9" && ["111203717","447950984"].includes(trip.style.at(data.s).way)) {
          data.d = 1.75 + (trip.id.endsWith("-a") ? 4.9 : 4.08);
        }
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
        data.specific78 = true;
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
              // 地下站的 z 軸會依月台側別翻轉，門序由小到大傳入。
              const dz = SP1SIGN * (shift - a.length / 2);
              const c = data2.gap78 ? data2.gap78.map(x => x * data2.side).sort((x, y) => x - y) : z.map(x => x + dz);
              c.perCar = z.perCar;
              globalThis.st92doors = c;
              try {
                return m.makeStation(T, trip2, { ...data2, spec: { ...data2.spec, code: key2 } }, SHARED, quick2);
              } finally {
                globalThis.st92doors = z;
              }
            };
            const p = sp1q.then(run);
            sp1q = p.then(() => {
            }, () => {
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
            data.generic78 = true;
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
        // 月台視角會照本站平面改這座月台，放掉再重蓋就變回沒改過的樣子：開頁慢、切到別的 App 再回來都不放
        for (const x of live) if (!(window.RideSeat && x.trip === current) && !x.hold24() && (x.stepped ? now - x.last > 3e3 : now - x.born > 6e4)) {
          x.release();
          live.delete(x);
        }
      }, 1e3);
      async function artOf(T, key, low) {
        const { picture } = await import(new URL("../../../../runtime/modules/motion/pic.js", HERE).href), t = await picture(T, ART + key + ".webp", true, !!low);
        t.colorSpace = T.SRGBColorSpace;
        t.anisotropy = low ? 4 : 8;
        t.needsUpdate = true;
        return t;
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
        const kind = key === "tymc-A3" || key === "tymc-A11" ? "island" : key === "tymc-A15" ? "side" : KIND[key];
        // 林口直通車走內股，月台仍在外股旁。
        if (key === "tymc-A9" && ["111203717","447950984"].includes(trip.style.at(data.s).way)) {
          data.d = 1.75 + (trip.id.endsWith("-a") ? 4.9 : 4.08);
        }
        if (kind && !ELEV) return generic();
        const want = (window.station91right || []).includes(key) ? 1 : -1;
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
