;
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.get("mm2") === "0") return;
  if (Object.getOwnPropertyDescriptor(Object.prototype, "isWebGLRenderer")) return;
  const G = window.mm2gl = { renderers: [], cab: null, world: null, frame: 0 };
  Object.defineProperty(Object.prototype, "isWebGLRenderer", {
    configurable: true,
    enumerable: false,
    get() {
      return void 0;
    },
    set(v) {
      Object.defineProperty(this, "isWebGLRenderer", { value: v, writable: true, configurable: true, enumerable: true });
      const r = this;
      let cur = null;
      G.renderers.push(r);
      Object.defineProperty(r, "render", {
        configurable: true,
        get() {
          return cur;
        },
        set(f) {
          if (cur) {
            cur = f;
            return;
          }
          const o = f;
          cur = function(sc, cam) {
            try {
              if (sc && cam && cam.isPerspectiveCamera) {
                if (sc.fog) G.world = { sc, cam };
                else if (sc.children.some((c) => c.isHemisphereLight)) {
                  G.cab = { sc, cam, r: this };
                  G.frame++;
                  // 換場景後主程式馬上畫第一格，等模組自己下一格來找就晚了，會閃一格沒加工的車廂。
                  window.RideGlass?.meet?.(sc);
                  window.RideSalon?.meet?.(sc);
                  window.RideBoards?.meet?.(sc);
                  // 車尾只看後方軌道，不畫駕駛室。無人駕駛的後窗與末節客車端門沒有儀表，照畫。
                  if (window.tail90?.rear && window.tail90.kind === "cab") return;
                }
              }
            } catch (e) {
            }
            const sleigh = sc?.fog && window.sleighRideView;
            if (sleigh?.ready && cam?.isPerspectiveCamera) {
              return sleigh.render(this, o, sc, cam);
            }
            if (globalThis.calm90?.dry) return globalThis.calm90.dry(this, sc, cam); // 只要把燈光、霧、玻璃設好，先不畫
            return o.call(this, sc, cam);
          };
        }
      });
    }
  });
})();
