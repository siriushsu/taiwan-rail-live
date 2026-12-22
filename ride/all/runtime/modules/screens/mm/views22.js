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
                  if (LIVE) observeCab(sc);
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
  const cur = () => {
    const b = document.getElementById("view");
    return b ? KIND[b.textContent.trim()] || null : null;
  };
  const hasRear = () => !!(window.tail90 && window.tail90.on && window.a14 && window.a14.applied && window.a14.applied.includes("tail90"));
  const driverless = () => window.tail90 && window.tail90.kind === "window" || document.getElementById("view")?.textContent.trim() === "車頭窗";
  function go(target) {
    const b = document.getElementById("view");
    if (!b) return;
    V.want = target;
    for (let i = 0; i < 4 && cur() !== target; i++) {
      b.click();
      V.clicks++;
    }
    sync();
  }
  const css = document.createElement("style");
  css.textContent = `#secondary50,#more50,#toolsMenu50{display:none!important}
#views19{position:fixed;z-index:30;right:max(12px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;gap:3px;padding:4px;pointer-events:auto;transition:opacity .3s}
#views19 button{flex:none;min-width:44px;min-height:44px;padding-inline:12px;white-space:nowrap}
#views19 button[hidden]{display:none}
body.clear #views19{opacity:0;pointer-events:none;visibility:hidden}
@media(max-width:445px){#views19 button{padding-inline:9px}}`;
  const box = document.createElement("div");
  box.id = "views19";
  box.className = "bar";
  box.setAttribute("role", "group");
  box.setAttribute("aria-label", "視角");
  const mk = (k, t) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.v = k;
    b.textContent = t;
    b.setAttribute("aria-pressed", "false");
    b.addEventListener("click", () => go(k));
    box.appendChild(b);
    return b;
  };
  const bPano = mk("pano", "駕駛室"), bRear = mk("rear", "車尾"), bSalon = mk("salon", "車內");
  function sync() {
    const c = cur();
    bPano.textContent = driverless() ? "車頭" : "駕駛室";
    bRear.hidden = !hasRear();
    for (const b of [bPano, bRear, bSalon]) {
      const on = b.dataset.v === c || c === "front" && b === bPano;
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
  const FR = { on: false, geo: /* @__PURE__ */ new WeakMap(), meshes: [], store: {} };
  function cabOf() {
    const gl = window.mm2gl;
    return gl && gl.cab ? { sc: gl.cab.sc, cam: gl.cab.cam } : V.cab && V.cabCam ? { sc: V.cab, cam: V.cabCam } : null;
  }
  function cut(o, inv) {
    const g = o.geometry, pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count;
    const e = o.matrixWorld.elements, f = inv.elements, keep = [];
    const cy = (k) => {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k), X = e[0] * x + e[4] * y + e[8] * z + e[12], Y = e[1] * x + e[5] * y + e[9] * z + e[13], Z = e[2] * x + e[6] * y + e[10] * z + e[14];
      return [f[1] * X + f[5] * Y + f[9] * Z + f[13], f[2] * X + f[6] * Y + f[10] * Z + f[14]];
    };
    let drop = 0;
    for (let t = 0; t + 2 < n; t += 3) {
      const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2;
      const A = cy(a), B = cy(b), C = cy(c), y = (A[0] + B[0] + C[0]) / 3, z = (A[1] + B[1] + C[1]) / 3;
      if (y < -0.05 && z > -1.15) {
        drop++;
        continue;
      }
      keep.push(a, b, c);
    }
    if (!drop) return null;
    const h = g.clone();
    h.setIndex(keep);
    V.frameCut += drop;
    return h;
  }
  const rear = { sc: null, cam: null, active: /* @__PURE__ */ new Map(), cache: /* @__PURE__ */ new WeakMap() };
  function restore() {
    for (const [o, r] of rear.active) if (o.geometry === r.cut) o.geometry = r.orig;
    rear.active.clear();
  }
  function applyRear(o) {
    if (!o.isMesh || o.userData.mm2 || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material)) return;
    const g = o.geometry;
    if (!g?.attributes.position) return;
    let r = rear.cache.get(o);
    if (r && g === r.cut) return;
    if (!r || r.orig !== g) {
      if (r?.cut) {
        rear.active.delete(o);
        r.cut.dispose();
      }
      r = { orig: g, cut: cut(o, rear.cam.matrixWorldInverse) };
      rear.cache.set(o, r);
    }
    if (r.cut) {
      o.geometry = r.cut;
      rear.active.set(o, r);
    }
  }
  function beforeCab(sc, cam) {
    const tail = window.tail90;
    const on = tail?.on && tail.kind === "cab" && tail.rear;
    if (!on && !rear.sc) return;
    if (sc !== rear.sc || cam !== rear.cam || !on) {
      restore();
      rear.sc = on ? sc : null;
      rear.cam = on ? cam : null;
    }
    if (!on) return;
    sc.traverseVisible(applyRear);
    V.frameN = rear.active.size;
  }
  const callbacks = /* @__PURE__ */ new WeakSet();
  function observeCab(sc) {
    if (callbacks.has(sc)) return;
    const previous = sc.onBeforeRender;
    sc.onBeforeRender = function(renderer, scene, camera) {
      previous.apply(this, arguments);
      beforeCab(scene, camera);
    };
    callbacks.add(sc);
  }
  if (LIVE && V.borrow && window.mm2gl) {
    const gl = window.mm2gl;
    let current = gl.cab;
    Object.defineProperty(gl, "cab", {
      enumerable: true,
      configurable: true,
      get() {
        return current;
      },
      set(cab) {
        current = cab;
        if (cab?.sc && cab.cam) observeCab(cab.sc);
      }
    });
  }
  function frame(on) {
    const cab = cabOf();
    if (!cab || !cab.sc || !cab.cam) return;
    if (on === FR.on) return;
    const S = window.mm1 && window.mm1.screen;
    if (!LIVE && on) {
      cab.cam.updateMatrixWorld();
      const inv = cab.cam.matrixWorldInverse.clone ? cab.cam.matrixWorldInverse.clone() : cab.cam.matrixWorldInverse;
      const vis = (o) => {
        for (let p = o; p; p = p.parent) if (!p.visible) return false;
        return true;
      };
      FR.meshes = [];
      cab.sc.updateMatrixWorld(true);
      cab.sc.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.mm2 || Array.isArray(o.material) || !vis(o) || !o.geometry || !o.geometry.attributes.position) return;
        let r = FR.geo.get(o);
        if (r === void 0) {
          r = { orig: o.geometry, cut: cut(o, inv) };
          FR.geo.set(o, r);
        }
        if (r.cut) {
          o.geometry = r.cut;
          FR.meshes.push([o, r]);
        }
      });
      V.frameN = FR.meshes.length;
    } else for (const [o, r] of FR.meshes) o.geometry = r.orig;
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
  const CAP = [["駕駛室示意", "車尾後窗"], ["車尾駕駛台（未操作）", "車尾後窗"]];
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
        if (t.includes("車尾後窗")) el.textContent = el.dataset.v19orig;
        delete el.dataset.v19orig;
        V.scopeSet = false;
      }
    }
  }
  function place() {
    const ctl = document.getElementById("controls"), r = ctl && ctl.getBoundingClientRect(), W = innerWidth, me = box.getBoundingClientRect();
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
