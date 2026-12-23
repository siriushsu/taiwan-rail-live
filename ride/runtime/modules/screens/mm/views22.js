;
(() => {
  "use strict";
  const Q = new URLSearchParams(location.search);
  if (Q.get("views19") === "0") return;
  const REARFRAME = Q.get("views19r") !== "0";
  const LIVE = REARFRAME && Q.get("rear22") !== "0";
  const V = window.views19 = { on: true, rearFrame: REARFRAME, frameN: 0, frameCut: 0, mm: null, cab: null, world: null, hideCab: false, skipped: 0, want: null, clicks: 0 };
  if (LIVE) V.rear22 = true;
  if (!Object.getOwnPropertyDescriptor(Object.prototype, "isWebGLRenderer")) {
    Object.defineProperty(Object.prototype, "isWebGLRenderer", {
      configurable: true,
      enumerable: false,
      get() {
        return void 0;
      },
      set(v) {
        Object.defineProperty(this, "isWebGLRenderer", { value: v, writable: true, configurable: true, enumerable: true });
        let cur2 = null;
        Object.defineProperty(this, "render", {
          configurable: true,
          get() {
            return cur2;
          },
          set(f) {
            if (cur2) {
              cur2 = f;
              return;
            }
            const o = f;
            cur2 = function(sc, cam) {
              try {
                if (sc && cam && cam.isPerspectiveCamera && sc.fog) V.world = cam;
                else if (sc && cam && cam.isPerspectiveCamera && !sc.fog && sc.children.some((c) => c.isHemisphereLight)) {
                  V.cab = sc;
                  V.cabCam = cam;
                  if (V.hideCab) {
                    V.skipped++;
                    return;
                  }
                }
              } catch (e) {
              }
              return o.call(this, sc, cam);
            };
          }
        });
      }
    });
  } else V.borrow = true;
  const KIND = { "駕駛室": "pano", "車頭窗": "pano", "前方": "front", "車廂": "salon", "靠窗": "salon", "車尾": "rear", "車尾窗": "rear" };
  const base = () => {
    const b = document.getElementById("view");
    return b ? KIND[b.textContent.trim()] || null : null;
  };
  // 車外不在車包的輪替裡，由 modules/outside 接手鏡頭，底下停在車頭
  const outside = () => window.RideOutside?.wish ? window.RideOutside : null;
  const cur = () => outside() ? "outside" : base();
  const hasRear = () => !!(window.tail90 && window.tail90.on && window.a14 && window.a14.applied && window.a14.applied.includes("tail90"));
  const driverless = () => window.tail90 && window.tail90.kind === "window" || document.getElementById("view")?.textContent.trim() === "車頭窗";
  // 各車包的 #view 依序切換駕駛室、前方、車內、車尾。前方用車頭里程、
  // 不畫車內場景，切離車尾時也由車包一併還原行進方向、燈光與轉頭角度。
  function go(target) {
    const b = document.getElementById("view");
    if (!b?.onclick || !buttons.some(btn => btn.dataset.v === target) || target === "rear" && !hasRear()) return false;
    V.want = target;
    if (target === "outside") {
      if (!window.RideOutside?.usable() || !outside() && base() !== "front" && !go("front") || !window.RideOutside.show()) return false;
      sync();
      return true;
    }
    outside()?.hide({ fly: target === "front" });
    for (let i = 0; i < 4 && cur() !== target; i++) {
      b.click();
      V.clicks++;
    }
    sync();
    return cur() === target;
  }
  V.select = go;
  Object.defineProperty(V, "current", { get: cur });
  const css = document.createElement("style");
  css.textContent = `#secondary50,#more50,#toolsMenu50{display:none!important}
#views19{position:fixed;z-index:30;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;gap:3px;padding:4px;pointer-events:auto;transition:opacity .3s}
#views19 button{flex:none;min-width:44px;min-height:44px;padding-inline:12px;white-space:nowrap}
#views19 button[hidden]{display:none}
body.clear #views19{opacity:0;pointer-events:none;visibility:hidden}
@media(max-width:445px){#views19 button{padding-inline:9px}}
/* 留足五個 44px 觸控目標。最窄的直向版把速度移到進度條旁。 */
@media(max-width:390px) and (orientation:portrait){
  body #views19 button{padding-inline:2px}
  body #views19:lang(en) button{font-size:12px}
}
@media(max-width:369px) and (orientation:portrait){
  body.s22ride #controls #speed{order:-1;flex:0 0 56px}
  body.s22ride #controls #l90bar{flex-basis:calc(100% - 58px)}
}
@media(max-width:560px) and (orientation:portrait){
  body.s22ride.five19 #controls #speed{order:-1;flex:0 0 56px}
  body.s22ride.five19 #controls #l90bar{flex-basis:calc(100% - 58px)}
}
@media(min-width:561px) and (max-width:960px),(min-width:561px) and (max-height:640px){
  body.a21keys:not(.s22gap) footer{right:calc(var(--r50) + 232px)}
  body.a21keys.five19:not(.s22gap) footer{right:calc(var(--r50) + var(--five19) + 14px)}
}`;
  const box = document.createElement("div");
  box.id = "views19";
  box.className = "bar";
  box.setAttribute("role", "group");
  const labels = {
    "zh-TW": { group: "視角", pano: "駕駛室", window: "前窗", front: "車頭", salon: "車內", rear: "車尾", outside: "車外", sleigh: "雪橇上" },
    en: { group: "View", pano: "Cab", window: "Window", front: "Front", salon: "Inside", rear: "Rear", outside: "Outside", sleigh: "Sleigh" },
    ja: { group: "視点", pano: "運転室", window: "前窓", front: "先頭", salon: "車内", rear: "最後尾", outside: "車外", sleigh: "そり" },
    ko: { group: "시점", pano: "운전실", window: "앞창", front: "선두", salon: "객실", rear: "후미", outside: "차 밖", sleigh: "썰매" }
  };
  const page = window.frameElement?.ownerDocument.documentElement || document.documentElement;
  const buttons = ["pano", "front", "salon", "rear", "outside"].map(k => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.v = k;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => go(k));
    box.appendChild(b);
    return b;
  });
  box.addEventListener("keydown", e => {
    if (e.code === "Space") e.stopPropagation();
  });
  function sync() {
    if (window.RideOutside?.on && base() !== "front") window.RideOutside.hide(); // 用快捷鍵換到別的視角
    const c = cur(), lang = Object.hasOwn(labels, page.lang) ? page.lang : "zh-TW", text = labels[lang];
    if (box.lang !== lang) {
      box.lang = lang;
      box.setAttribute("aria-label", text.group);
    }
    for (const b of buttons) {
      const k = b.dataset.v, on = k === c;
      const label = k === "pano" && driverless() ? text.window : k === "front" && window.sleighRide ? text.sleigh : text[k];
      if (b.textContent !== label) b.textContent = label;
      if (k === "rear") b.hidden = !hasRear();
      if (k === "outside") b.hidden = !window.RideOutside?.usable();
      if (b.getAttribute("aria-pressed") !== String(on)) b.setAttribute("aria-pressed", String(on));
    }
    const rearCab = c === "rear" && !!window.tail90 && window.tail90.kind === "cab";
    V.hideCab = rearCab && !REARFRAME;
    if (V.borrow) {
      const sc = window.mm2gl && window.mm2gl.cab && window.mm2gl.cab.sc;
      if (sc && sc.visible === V.hideCab) sc.visible = !V.hideCab;
    }
    if (REARFRAME) frame(rearCab);
    if (c === "rear" || V.scopeSet) caption(c === "rear");
    place();
  }
  // 車尾的駕駛室整間不畫（mm2-hook.js），這裡僅切換螢幕。儀表、座椅和車體已按材質合併，
  // 依相機座標逐面刪除會連窗框、地板一起切開，轉頭後就會看到缺口。
  const FR = { on: false, store: {} };
  function cabOf() {
    const gl = window.mm2gl;
    return gl && gl.cab ? { sc: gl.cab.sc, cam: gl.cab.cam } : V.cab && V.cabCam ? { sc: V.cab, cam: V.cabCam } : null;
  }
  function frame(on) {
    const cab = cabOf();
    if (!cab || !cab.sc || !cab.cam) return;
    if (on === FR.on) return;
    const S = window.mm1 && window.mm1.screen;
    if (S && S.spots && S.meshes && S.key && !(LIVE && S.key.includes(cab.sc.uuid))) {
      const k = S.key, st = FR.store[k] || (FR.store[k] = {}), from = on ? "pano" : "rear", to = on ? "rear" : "pano";
      st[from] = { spot: S.spots[k], mesh: S.meshes[k] };
      if (st[from].mesh) st[from].mesh.visible = false;
      if (st[to] && st[to].spot !== void 0) {
        S.spots[k] = st[to].spot;
        if (st[to].mesh) S.meshes[k] = st[to].mesh;
        else delete S.meshes[k];
      } else {
        delete S.spots[k];
        delete S.meshes[k];
      }
      V.mm = { key: k, rear: on };
    }
    FR.on = on;
  }
  const CAP = [["機車駕駛室示意", "車尾"], ["駕駛室示意", "車尾"], ["前窗觀景", "車尾窗"], ["乘客前窗", "車尾窗"]];
  function caption(rear2) {
    for (const id of ["scope", "fleetLabel"]) {
      const el = document.getElementById(id);
      if (!el) continue;
      let t = el.textContent, u = t;
      if (rear2) {
        for (const [a, b] of CAP) u = u.split(a).join(b);
        if (u !== t) {
          el.dataset.v19orig = t;
          el.textContent = u;
          V.scopeSet = true;
        }
      } else if (el.dataset.v19orig != null) {
        if (t.includes("車尾")) el.textContent = el.dataset.v19orig;
        delete el.dataset.v19orig;
        V.scopeSet = false;
      }
    }
  }
  function place() {
    const ctl = document.getElementById("controls"), r = ctl && ctl.getBoundingClientRect(), W = innerWidth, me = box.getBoundingClientRect(), five = !buttons[4].hidden;
    if (document.body.classList.contains("five19") !== five) document.body.classList.toggle("five19", five);
    if (five) document.body.style.setProperty("--five19", Math.ceil(me.width) + "px"); // 多一顆按鈕，故事列往左讓
    let up = 0;
    if (r && r.width > 2 && r.top > innerHeight / 2 && r.right > W - me.width - 20) up = Math.max(0, innerHeight - r.top + 8);
    const want = up ? up + "px" : "";
    if (box.style.bottom !== want) box.style.bottom = want;
  }
  function mount() {
    if (!document.body || document.getElementById("views19")) return;
    document.head.appendChild(css);
    document.body.appendChild(box);
    sync();
    setInterval(sync, 250);
    addEventListener("resize", place);
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
