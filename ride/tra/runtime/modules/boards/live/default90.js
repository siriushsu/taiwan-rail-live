(() => {
  const q = new URLSearchParams(location.search);
  if (q.get("default90") === "0") return;
  if (!q.has("gaze")) {
    q.set("gaze", "0");
    history.replaceState(history.state, "", location.pathname + "?" + q + location.hash);
  }
  const KEY = "railisland.ride.sound90";
  const read = () => {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  };
  const store = (v) => {
    try {
      localStorage.setItem(KEY, v);
    } catch {
    }
  };
  const button = () => document.getElementById("mute");
  const on = () => button()?.textContent === "有聲";
  const state = window.sound90 = { pref: read(), allowed: null, auto: false, hint: false, via: null };
  const until = (f, ms) => new Promise((r) => {
    const t0 = performance.now();
    const tick = () => f() ? r(true) : performance.now() - t0 > ms ? r(false) : setTimeout(tick, 60);
    tick();
  });
  addEventListener("click", (e) => {
    const b = button();
    if (!e.isTrusted || !b || !b.contains(e.target)) return;
    if (state.auto) {
      e.stopImmediatePropagation();
      e.preventDefault();
      return;
    }
    const before = b.textContent;
    until(() => button()?.textContent !== before, 4e3).then((changed) => {
      if (changed) {
        state.pref = on() ? "on" : "off";
        store(state.pref);
        if (!on()) hint(false);
      }
    });
  }, true);
  function hint(show) {
    let h = document.getElementById("sound90");
    state.hint = show;
    if (!show) {
      h?.remove();
      return;
    }
    if (h) return;
    h = document.createElement("small");
    h.id = "sound90";
    h.setAttribute("role", "status");
    h.textContent = "點一下開啟聲音";
    h.style.cssText = "position:fixed;left:50%;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 84px);transform:translateX(-50%);z-index:2;pointer-events:none;white-space:nowrap;font-size:12px;line-height:1.45;letter-spacing:.015em;padding:4px 10px;border-radius:8px;background:#0c192adb;color:#f4f7fc;box-shadow:0 1px 8px #08172525";
    document.body.append(h);
  }
  const turnOn = async (via) => {
    state.auto = true;
    state.via = via;
    button().click();
    await until(on, 9e3);
    state.auto = false;
    if (on()) hint(false);
  };
  async function start() {
    if (state.pref === "off") return;
    await until(() => window.ride && typeof button()?.onclick === "function", 9e4);
    if (!window.ride || on()) return;
    let allowed = false;
    try {
      const probe = new AudioContext();
      if (probe.state !== "running") await new Promise((r) => {
        probe.onstatechange = r;
        setTimeout(r, 450);
      });
      allowed = probe.state === "running";
      probe.close();
    } catch {
    }
    state.allowed = allowed;
    if (allowed) return turnOn("auto");
    hint(true);
    const kinds = ["touchend", "click", "keydown"];
    const first = (e) => {
      if (e.type === "keydown" && e.key === "Escape") return;
      if (navigator.userActivation && !navigator.userActivation.isActive) return;
      for (const k of kinds) removeEventListener(k, first, true);
      if (on() || state.pref === "off") {
        hint(false);
        return;
      }
      if (button()?.contains(e.target)) {
        state.via = "button";
        until(on, 9e3).then(() => on() && hint(false));
        return;
      }
      turnOn(e.type);
    };
    for (const k of kinds) addEventListener(k, first, true);
  }
  start();
})();
