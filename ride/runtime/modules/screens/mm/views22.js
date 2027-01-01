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
  // 運甘蔗的糖鐵沒有車廂可坐，最後一節也不能站人：車尾那顆改成站在機車旁邊往後看整列，借車外的鏡頭
  const cane = () => !!window.trip23?.stock?.freight, BACK = { az: 174, el: 3, dist: 27, along: 28, h: 1.4 };
  let behind = false, timed = null;
  // 開列車到站時鏡頭在月台上，也算車外；底下留著玩家原本的視角
  const cur = () => window.RideOutside?.lent ? "outside" : outside() ? behind ? "rear" : "outside" : base();
  // 靠窗也停在車包的「車內」，由 modules/salon/window.js 把眼睛移到窗邊。
  // V.current 仍回「車內」（玻璃倒影與車內燈光照車內算），V.choice 才分得出左窗、右窗。
  const SEAT = { left: -1, right: 1 };
  const choice = () => { const c = cur(), s = c === "salon" && window.RideWindow?.side; return s ? s < 0 ? "left" : "right" : c; };
  const hasRear = () => !!(window.tail90 && window.tail90.on && window.a14 && window.a14.applied && window.a14.applied.includes("tail90"));
  const driverless = () => window.tail90 && window.tail90.kind === "window" || document.getElementById("view")?.textContent.trim() === "車頭窗";
  // 各車包的 #view 依序切換駕駛室、前方、車內、車尾。前方用車頭里程、
  // 不畫車內場景，切離車尾時也由車包一併還原行進方向、燈光與轉頭角度。
  function go(target, fresh = false) {
    if (window.RideOutside?.lent) window.RideBerth?.close({ fade: false }); // 自己換視角就不看月台了
    const b = document.getElementById("view");
    if (!b?.onclick || !buttons.some(btn => btn.dataset.v === target) || target === "rear" && !hasRear() && !cane() || cane() && (target === "salon" || target in SEAT)) return false;
    if (target in SEAT) {
      if (!window.RideWindow || choice() !== target && !go("salon", true) || !window.RideWindow.show(SEAT[target])) return false;
      V.want = target;
      sync();
      return true;
    }
    V.want = target;
    // 進出窗邊先讓車包轉一輪：轉過的頭歸零，暫停時也會重畫
    if (target === "salon" && base() === "salon" && (fresh || window.RideWindow?.side || window.RideWalk?.on)) b.click(), V.clicks++, window.RideWalk?.reset(); // 走到別處時再按一次車內，回到原來的位置
    window.RideWindow?.hide();
    if (target === "outside" || target === "rear" && cane()) {
      const back = target === "rear", at = back ? BACK : behind ? {} : void 0; // 往後看之後再按車外，回到車外平常的位置
      if (!window.RideOutside?.usable() || !outside() && base() !== "front" && !go("front") || !window.RideOutside.show(back !== behind || !outside() ? at : void 0)) return false;
      behind = back;
      V.want = target;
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
  Object.defineProperty(V, "choice", { get: choice });
  const css = document.createElement("style");
  css.textContent = `#secondary50,#more50,#toolsMenu50{display:none!important}
#views19{position:fixed;z-index:30;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;gap:3px;padding:4px;pointer-events:auto;transition:opacity .3s}
#views19 button{flex:none;min-width:44px;min-height:44px;padding-inline:12px;white-space:nowrap}
#views19 button[hidden]{display:none}
#views19 .side{display:contents}
#scope::before{content:var(--untimed,none)}
#views19 .up{position:absolute;left:0;bottom:calc(100% + 8px);background:var(--rx-paper,var(--paper,#FFFDF6));border:1px solid var(--rx-line,var(--line,#C9B98F));box-shadow:var(--rx-shadow-1,0 2px 0 var(--line,#C9B98F))}
/* 直式手機一排放不下，左窗、右窗移到控制列上方靠右 */
@media(max-width:700px) and (orientation:portrait){
  #views19 .side{position:absolute;right:-4px;bottom:calc(100% + 8px);display:flex;gap:2px;padding:3px;border-radius:10px;
    background:var(--rx-paper,var(--paper,#FFFDF6));border:1px solid var(--rx-line,var(--line,#C9B98F));box-shadow:var(--rx-shadow-1,0 2px 0 var(--line,#C9B98F))}
  body #views19 .side button{padding-inline:8px}
  #views19 .up{position:static;border:none;box-shadow:none;background:none}
  #views19 .side:not(:has(button:not([hidden]))),body.a21open #views19 .side{display:none}
}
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
    "zh-TW": { group: "視角", pano: "駕駛室", window: "前窗", front: "車頭", salon: "車內", left: "左窗", right: "右窗", leftFull: "左側車窗", rightFull: "右側車窗", rear: "車尾", back: "往後看", outside: "車外", untimed: "台糖沒有公布時刻 · ", sleigh: "雪橇上", up: "站起來" },
    en: { group: "View", pano: "Cab", window: "Window", front: "Front", salon: "Inside", left: "Left", right: "Right", leftFull: "Left window", rightFull: "Right window", rear: "Rear", back: "Look back", outside: "Outside", untimed: "No public timetable · ", sleigh: "Sleigh", up: "Stand" },
    ja: { group: "視点", pano: "運転室", window: "前窓", front: "先頭", salon: "車内", left: "左窓", right: "右窓", leftFull: "左の窓", rightFull: "右の窓", rear: "最後尾", back: "後ろを見る", outside: "車外", untimed: "時刻は非公表 · ", sleigh: "そり", up: "立つ" },
    ko: { group: "시점", pano: "운전실", window: "앞창", front: "선두", salon: "객실", left: "왼쪽", right: "오른쪽", leftFull: "왼쪽 창", rightFull: "오른쪽 창", rear: "후미", back: "뒤 보기", outside: "차 밖", untimed: "시각 비공개 · ", sleigh: "썰매", up: "일어서기" }
  };
  const page = window.frameElement?.ownerDocument.documentElement || document.documentElement;
  const side = document.createElement("span");
  side.className = "side";
  const buttons = ["pano", "front", "salon", "left", "right", "rear", "outside"].map(k => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.v = k;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => go(k));
    (k in SEAT ? side : box).appendChild(b);
    if (k === "right") box.appendChild(side);
    return b;
  });
  // 坐在位子上或窗邊時才有
  const up = document.createElement("button");
  up.type = "button";
  up.className = "up";
  up.hidden = true;
  up.addEventListener("click", () => {
    window.RideWalk?.stand();
    sync();
  });
  side.prepend(up);
  box.addEventListener("keydown", e => {
    if (e.code === "Space") e.stopPropagation();
  });
  // 車上螢幕放大時讓位。寫成 body:has(…) 的話，車窗每格換字都會讓整頁重算樣式
  let zoomed = null;
  function watchZoom() {
    const zoom = zoomed ? null : document.getElementById("a21zoom");
    if (!zoom) return;
    const mark = () => document.body.classList.toggle("a21open", !zoom.hidden);
    zoomed = new MutationObserver(mark);
    zoomed.observe(zoom, { attributes: true, attributeFilter: ["hidden"] });
    mark();
  }
  function sync() {
    watchZoom();
    if (window.RideOutside?.on && !window.RideOutside.lent && base() !== "front") window.RideOutside.hide(); // 用快捷鍵換到別的視角
    if (window.RideWindow?.side && base() !== "salon") window.RideWindow.hide();
    if (cane() && base() === "salon") go("pano"); // 快捷鍵會轉到車內
    const c = choice(), lang = Object.hasOwn(labels, page.lang) ? page.lang : "zh-TW", text = labels[lang];
    if (box.lang !== lang) {
      box.lang = lang;
      box.setAttribute("aria-label", text.group);
      timed = null;
    }
    if (timed !== cane()) document.documentElement.style.setProperty("--untimed", (timed = cane()) ? JSON.stringify(text.untimed) : "none"); // 運甘蔗的列車沒有公布時刻，寫在示意那一行
    up.hidden = !(base() === "salon" && !window.RideWindow?.step && window.RideWalk?.room && (window.RideWindow?.side || window.RideWalk.seated));
    if (up.textContent !== text.up) up.textContent = text.up;
    for (const b of buttons) {
      const k = b.dataset.v, on = k === c;
      const label = k === "pano" && driverless() ? text.window : k === "front" && window.sleighRide ? text.sleigh : k === "rear" && cane() ? text.back : k in SEAT && /^(en|ko)$/.test(lang) && (innerWidth > 960 || innerWidth < innerHeight && up.hidden) ? text[k + "Full"] : text[k];
      if (k in SEAT && b.title !== text[k + "Full"]) b.title = text[k + "Full"], b.setAttribute("aria-label", b.title);
      if (b.textContent !== label) b.textContent = label;
      if (k === "rear") b.hidden = !hasRear() && !(cane() && window.RideOutside?.usable());
      if (k === "salon") b.hidden = cane();
      if (k === "outside") b.hidden = !window.RideOutside?.usable();
      if (k in SEAT) b.hidden = !window.RideWindow || !!window.RideWindow.error || !!window.sleighRide || cane();
      if (b.getAttribute("aria-pressed") !== String(on)) b.setAttribute("aria-pressed", String(on));
    }
    const rearCab = c === "rear" && !cane() && !!window.tail90 && window.tail90.kind === "cab";
    V.hideCab = rearCab && !REARFRAME;
    if (V.borrow) {
      const sc = window.mm2gl && window.mm2gl.cab && window.mm2gl.cab.sc;
      if (sc && sc.visible === V.hideCab) sc.visible = !V.hideCab;
    }
    if (REARFRAME) frame(rearCab);
    if (c === "rear" && !cane() || V.scopeSet) caption(c === "rear" && !cane());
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
  // 直式的左窗、右窗浮在控制列上方。先靠右，被展開的路線圖、App 的天氣列或外層的放空鈕、分享鈕佔住就往上一排，再不行靠左
  function float(me, r) {
    const w = side.offsetWidth, h = side.offsetHeight, seen = e => { const b = e?.getBoundingClientRect(); return b?.width ? b : null; };
    const sky = seen(document.getElementById("sky")), outer = id => seen(window.frameElement?.ownerDocument.getElementById(id)), zen = outer("rxZen"), all = [sky, zen, outer("rxShare"), seen(document.getElementById("mm1"))].filter(Boolean);
    const floor = r.right > innerWidth - me.width - 20 ? Math.min(me.top, r.top) : me.top, rows = [floor, ...[sky, zen].filter(Boolean).map(b => b.top)];
    const free = (x, y) => all.every(b => b.right <= x + 2 || b.left + 2 >= x + w || b.bottom + 4 <= y || b.top - 4 >= y + h);
    const spots = [me.right + 4 - w, r.left].flatMap(x => rows.map(y => [x, y - 8 - h])), [x, y] = spots.find(p => free(...p)) || spots[0];
    side.style.right = Math.round(me.right - x - w) + "px";
    side.style.bottom = Math.round(me.bottom - y - h) + "px";
  }
  // 路線圖只讓開直接放在頁面上的東西。左窗、右窗在控制列裡，「自己開」的提示在外層，各用一塊透明的佔位代表
  const rooms = [0, 1].map(() => { const e = document.createElement("i"); e.style.cssText = "position:fixed;pointer-events:none;width:0;height:0"; return e; });
  function room(e, o) {
    const b = o ? o.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    for (const k of ["left", "top", "width", "height"]) { const v = Math.round(b[k]) + "px"; if (e.style[k] !== v) e.style[k] = v; }
  }
  function place() {
    const ctl = document.getElementById("controls"), r = ctl && ctl.getBoundingClientRect(), W = innerWidth, me = box.getBoundingClientRect(), high = getComputedStyle(side).position === "absolute",
      five = buttons.filter(b => !b.hidden && !(high && b.parentNode === side)).length > 4;
    if (high && r) float(me, r);
    room(rooms[0], high && side);
    room(rooms[1], window.frameElement?.ownerDocument.getElementById("rxTip"));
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
    document.body.append(box, ...rooms);
    sync();
    if (window.ResizeObserver) { // 字幕、提示一出現，路線圖馬上讓位，不等下一輪
      const moved = new ResizeObserver(() => { place(); window.mm1?.tick(true); });
      for (const e of [...document.querySelectorAll("#rideTop50,#storyCaption,footer"), side, ...rooms]) moved.observe(e);
    }
    setInterval(sync, 250);
    addEventListener("resize", place);
    addEventListener("click", place); // 天氣列一打開就讓位
  }
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount);
})();
