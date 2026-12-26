(() => {
  const q = new URLSearchParams(location.search);
  if (q.get("default90") === "0") return;
  if (!q.has("gaze")) {
    q.set("gaze", "0");
    history.replaceState(history.state, "", location.pathname + "?" + q + location.hash);
  }
  const KEY = "railisland.ride.sound90";
  // 開列車的車窗：聲音由遊戲的選單管，玩家在列車視角按過的靜音這裡不看也不改
  const drive = q.get("drive") === "1";
  const read = () => {
    try {
      return drive ? null : localStorage.getItem(KEY);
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
  const state = window.sound90 = { pref: read(), allowed: null, auto: false, via: null, unlock: null };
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
      }
    });
  }, true);
  const turnOn = async (via) => {
    state.auto = true;
    state.via = via;
    button().click();
    await until(on, 9e3);
    state.auto = false;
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
    // 瀏覽器還沒准出聲：第一次碰畫面就自己打開
    const kinds = ["touchend", "click", "keydown"];
    const first = (e) => {
      if (e.type === "keydown" && e.key === "Escape") return;
      if (navigator.userActivation && !navigator.userActivation.isActive) return;
      for (const k of kinds) removeEventListener(k, first, true);
      state.unlock = null;
      if (on() || state.pref === "off") return;
      if (button()?.contains(e.target)) {
        state.via = "button";
        return;
      }
      turnOn(e.type);
    };
    for (const k of kinds) addEventListener(k, first, true);
    if (drive) state.unlock = () => first({ type: "game" });
  }
  start();
})();
