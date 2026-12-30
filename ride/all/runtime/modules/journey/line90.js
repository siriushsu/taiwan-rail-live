import "../../../../runtime/modules/motion/pace.js";
const $ = (id) => document.getElementById(id);
const K5 = (x) => {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
};
const off90 = (line, k) => window.stop90?.head?.(line.id, k) ?? window.stop90?.at?.(line.id, k) ?? 0;
function legClock(line, i) {
  const a = line.stations[i], b = line.stations[i + 1], L0 = b.s - a.s;
  const k0 = line.id.startsWith("thsr-") ? 0.61 : line.system.includes("捷運") ? 1 : 0.73;
  const r = Math.ceil(Math.max(a.duration || L0 / 13, 2 * Math.sqrt(L0 / k0) + 2));
  const A = off90(line, i), L = L0 + off90(line, i + 1), M = L - A, k = Math.max(k0, 4 * M / (r * r)), d = (r - Math.sqrt(Math.max(0, r * r - 4 * M / k))) / 2, o = M / (r - d);
  const s = (h) => {
    const p = Math.min(h, r - h), g = Math.max(0, Math.min(1, p / d)), v = p < d ? o * d * g * g / 2 : o * (p - d / 2);
    return A + (h > r / 2 ? M - v : v);
  };
  const t = (x) => {
    if (x <= A) return 0;
    if (x >= L) return r;
    let lo = 0, hi = r;
    for (let n = 0; n < 40; n++) {
      const m = (lo + hi) / 2;
      s(m) < x ? lo = m : hi = m;
    }
    return (lo + hi) / 2;
  };
  return { L, r, s, t, A };
}
const TM = () => window.tm90 || { st: -4, hold: 4 }, D0 = () => TM().hold - TM().st;
let source = (line, from) => window.run92?.source(line) || window.dwell93?.source(line) || { train: null, legs: line.stations.slice(0, -1).map((_, i) => ({ run: legClock(line, i).r, dwell: D0() })) };
export function mount() {
  const core = window.core90;
  if (!core) throw Error("line90：主程式包未接上");
  const css = document.createElement("style");
  css.textContent = `
 #note,#nextStop,#left,#seek{display:none!important}
 #l90title{font-size:12px;display:block}
 #l90next{font-size:18px;line-height:1.45;display:block;letter-spacing:.02em}
 @media(max-width:560px) and (orientation:portrait){body.s22ride.clear #info50{position:relative;padding-bottom:calc(12px + 16.8px);box-sizing:border-box}body.s22ride.clear #info50 #l90left{position:absolute;left:0;bottom:0;width:max-content;contain:layout paint;transform:translateZ(0)}}
 #l90left{position:static;font-size:12px;border-radius:8px;padding:4px 8px;background:var(--paper);border:1px solid var(--line);color:var(--ink-strong);font-weight:600;line-height:1.4;white-space:nowrap;box-shadow:0 1px 0 var(--line)}
 #l90bar{position:relative;flex:1 1 auto;min-width:150px;height:44px;margin:0 6px;touch-action:none;cursor:pointer;pointer-events:auto}
 #l90bar .rail{position:absolute;left:9px;right:9px;top:12px;height:4px;border-radius:2px;background:var(--line)}
 #l90bar .fill{position:absolute;left:9px;top:12px;height:4px;border-radius:2px;background:var(--red)}
 #l90bar .tick{position:absolute;top:8px;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:var(--paper);border:2px solid var(--navy)}
 #l90bar .tick.past{background:var(--red);border-color:var(--red)}
 #l90bar .name{position:absolute;top:23px;transform:translateX(-50%);font-size:11px;line-height:1.2;white-space:nowrap;color:var(--ink-strong);pointer-events:none}
 #l90bar .name.edge0{transform:none}#l90bar .name.edge1{transform:translateX(-100%)}
 #l90bar .name.off,#l90bar .tick.off{visibility:hidden}
 #l90bar .name.now{color:var(--red);font-weight:800}
 #l90bar .knob{position:absolute;top:5px;width:18px;height:18px;margin-left:-9px;border-radius:50%;box-sizing:border-box;background:var(--red);border:2.5px solid var(--paper);box-shadow:0 0 0 1px var(--red-deep)}
 #l90end{position:fixed;inset:0;z-index:5;display:grid;place-items:center;background:rgba(20,29,49,.6);padding:20px}
 #l90end[hidden]{display:none}
 #l90end>div{max-width:420px;width:100%;background:var(--paper);color:var(--ink);border:1.5px solid var(--hd);border-radius:10px;box-shadow:0 2px 0 var(--line),0 4px 12px rgba(20,29,49,.3);padding:0 20px 18px;overflow:hidden}
 #l90end h2{font-size:18px;letter-spacing:.08em;margin:0 -20px 12px;padding:9px 20px;background:var(--hd);color:var(--hd-ink)}#l90end p{font-size:13px;color:var(--muted);margin:0 0 14px;line-height:1.55}
 #l90end .row{display:flex;flex-wrap:wrap;gap:8px}#l90end button,#l90end a{min-height:46px;background:var(--paper);color:var(--navy);border:2px solid var(--navy);border-radius:8px;box-shadow:var(--sh-navy)}
 #l90end button.go{background:var(--red);color:var(--on-red);border-color:var(--red);box-shadow:var(--sh-red)}
 @media(max-width:660px){#l90next{font-size:15px}#l90title{font-size:11px}#l90bar .name{font-size:10px}}
 /* 直向窄螢幕：進度條自成一排，按鈕排在下一排，不擠掉「清單」「更多」 */
 @media(max-width:560px){#controls{flex-wrap:wrap;row-gap:0}#l90bar{order:-1;flex:1 0 100%;min-width:0;margin:0 0 2px}}
 `;
  document.head.appendChild(css);
  const bar = document.querySelector("#nextStop").parentElement;
  const title = document.createElement("small");
  title.id = "l90title";
  const next = document.createElement("strong");
  next.id = "l90next";
  bar.append(title, next);
  const left = document.createElement("span");
  left.id = "l90left";
  $("left").after(left);
  const track = document.createElement("div");
  track.id = "l90bar";
  track.setAttribute("role", "slider");
  track.setAttribute("aria-label", "全線進度");
  $("seek").after(track);
  const step = $("step");
  step.textContent = "下一站";
  const end = document.createElement("div");
  end.id = "l90end";
  end.hidden = true;
  document.body.appendChild(end);
  const after = (leg) => {
    const v = plan?.legs?.[leg]?.dwell;
    return v == null ? TM().hold : Math.max(0.5, v + TM().st);
  };
  const pos = (x) => `calc(9px + ${x} * (100% - 18px))`, wid = (x) => `calc(${x} * (100% - 18px))`;
  let line = null, plan = null, cum = [], total = 0, ticks = [], names = [], fill, knob, drag = null, lastLeg = -1, shown = "";
  function build() {
    line = core.line;
    plan = source(line, 0);
    const st = line.stations, z0 = st[0].s + off90(line, 0);
    total = st.at(-1).s + off90(line, st.length - 1) - z0;
    cum = st.map((x, i) => (x.s + off90(line, i) - z0) / total);
    track.innerHTML = '<div class="rail"></div><div class="fill"></div>';
    fill = track.querySelector(".fill");
    ticks = st.map((x, i) => {
      const t = document.createElement("div");
      t.className = "tick";
      t.style.left = pos(cum[i]);
      t.title = x.name;
      track.appendChild(t);
      return t;
    });
    names = st.map((x, i) => {
      const t = document.createElement("div");
      t.className = "name" + (i === 0 ? " edge0" : i === st.length - 1 ? " edge1" : "");
      t.textContent = x.name;
      t.style.left = pos(cum[i]);
      track.appendChild(t);
      return t;
    });
    knob = document.createElement("div");
    knob.className = "knob";
    track.appendChild(knob);
    title.textContent = line.line + (plan.train ? " " + plan.train + " 次" : "") + " 往 " + st.at(-1).name;
    layoutNames();
  }
  function layoutNames() {
    if (!names.length) return;
    const leg = core.leg, keep = /* @__PURE__ */ new Set([0, names.length - 1, leg, leg + 1]);
    const W = track.clientWidth - 18, crowded = cum.some((v, i) => i > 0 && (v - cum[i - 1]) * W < 14);
    const placed = [];
    if (crowded) {
      for (const i of [0, names.length - 1, leg + 1, leg]) if (!placed.some((j) => Math.abs(cum[j] - cum[i]) * W < 14)) placed.push(i);
    }
    ticks.forEach((t, i) => t.classList.toggle("off", crowded && !placed.includes(i)));
    names.forEach((n, i) => n.classList.toggle("off", crowded && !keep.has(i)));
    const box = names.map((n) => n.getBoundingClientRect());
    const used = [];
    const order = [...keep, ...crowded ? [] : names.keys()].filter((v, i, a) => a.indexOf(v) === i);
    for (const i of order) {
      const b = box[i];
      if (used.some((u) => b.left < u.right + 4 && b.right > u.left - 4)) {
        names[i].classList.add("off");
        continue;
      }
      used.push(b);
    }
    names.forEach((n, i) => n.classList.toggle("now", i === leg + 1));
  }
  addEventListener("resize", layoutNames);
  function where() {
    const leg = core.leg, t = core.t, c = legClock(line, leg), s = Math.max(Math.min(0, c.A), Math.min(c.L, c.s(Math.max(0, Math.min(c.r, t)))));
    return { leg, t, c, s, x: (line.stations[leg].s + s - line.stations[0].s - off90(line, 0)) / total };
  }
  function seekTo(x) {
    x = Math.max(0, Math.min(1, x));
    const st = line.stations, abs = st[0].s + off90(line, 0) + x * total;
    let leg = st.findIndex((v, i) => i < st.length - 1 && abs <= st[i + 1].s + off90(line, i + 1));
    if (leg < 0) leg = st.length - 2;
    let near = -1, nd = 14;
    cum.forEach((v, i) => {
      const d = Math.abs(v - x) * (track.clientWidth - 18);
      if (d < nd) {
        nd = d;
        near = i;
      }
    });
    if (near > 0) {
      leg = near - 1;
    }
    const c = legClock(line, leg);
    let t = near > 0 ? c.r : near === 0 ? TM().st : c.t(abs - st[leg].s);
    if (near === 0) leg = 0;
    core.cut("seek");
    if (leg === core.leg) core.t = t;
    else window.ride.jump90(leg, t);
    end.hidden = true;
  }
  const px = (e) => {
    const r = track.getBoundingClientRect();
    return (e.clientX - r.left - 9) / Math.max(1, r.width - 18);
  };
  track.addEventListener("pointerdown", (e) => {
    track.setPointerCapture(e.pointerId);
    drag = { x: px(e) };
    knob.style.left = pos(drag.x);
    e.stopPropagation();
  });
  track.addEventListener("pointermove", (e) => {
    if (!drag) return;
    drag.x = Math.max(0, Math.min(1, px(e)));
    knob.style.left = pos(drag.x);
    fill.style.width = wid(drag.x);
  });
  track.addEventListener("pointerup", (e) => {
    if (!drag) return;
    const x = drag.x;
    drag = null;
    seekTo(x);
  });
  track.addEventListener("lostpointercapture", () => {
    drag = null;
  });
  let arrive = -1;
  step.onclick = () => {
    const { leg, c } = where();
    if (leg >= line.stations.length - 2 && core.t >= c.r) return;
    if (core.t >= c.r) {
      arrive = leg + 1;
      core.t = c.r + after(leg) - 0.05;
    } else core.t = c.r;
    core.play(true);
  };
  const ending = () => {
    const st = line.stations, rev = line.id.slice(0, -1) + (line.id.endsWith("a") ? "b" : "a");
    const u = new URL(location.href);
    u.searchParams.set("line", rev);
    u.searchParams.set("stop", 0);
    u.searchParams.delete("at");
    u.searchParams.set("run", "1");
    end.innerHTML = `<div><h2>已抵達 ${st.at(-1).name}</h2><p>${line.line}全線 ${(total / 1e3).toFixed(1)} 公里、${st.length} 站坐完了。可以換向坐回 ${st[0].name}，或從起點再坐一次。</p><div class="row"><button class="go" id="l90back">換向 · 往 ${st[0].name}</button><button id="l90again">從 ${st[0].name} 重坐</button><button id="l90stay">留在這裡</button></div></div>`;
    end.hidden = false;
    $("l90back").onclick = () => {
      sessionStorage.removeItem("line90:" + line.id);
      location.replace(u);
    };
    $("l90again").onclick = () => {
      end.hidden = true;
      core.cut("seek");
      window.ride.jump90(0, TM().st);
      core.play(true);
    };
    $("l90stay").onclick = () => {
      end.hidden = true;
    };
  };
  const remember = () => {
    if (!line || core.changing) return;
    const u = new URL(location.href);
    u.searchParams.set("stop", core.leg);
    u.searchParams.set("at", Math.max(0, core.t).toFixed(1));
    try {
      history.replaceState(null, "", u);
    } catch {
    }
    ;
    sessionStorage.setItem("line90:" + line.id, JSON.stringify({ leg: core.leg, t: core.t }));
  };
  addEventListener("pagehide", remember);
  document.addEventListener("visibilitychange", () => document.hidden && remember());
  setInterval(remember, 3e3);
  const stats = window.line90stats = { preps: [], swaps: [], fallbacks: 0 };
  window.line90 = { setSource(f) {
    source = f;
    build();
  }, dwell: (leg) => plan?.legs?.[leg]?.dwell ?? D0(), get plan() {
    return plan;
  }, stats, swapped(L) {
    stats.swaps.push({ leg: L, at: performance.now() });
  }, where, seekTo };
  let at0 = null, misses = 0, again = 0;
  function frame() {
    requestAnimationFrame(frame);
    if (core.changing || !window.ride?.state) return;
    if (core.line !== line) build();
    const w = where(), st = line.stations, last = w.leg >= st.length - 2, done = last && w.t >= w.c.r;
    if (w.leg === arrive) {
      arrive = -1;
      core.t = w.c.r;
    }
    if (w.leg !== lastLeg) {
      lastLeg = w.leg;
      layoutNames();
      end.hidden = true;
    }
    if (!drag) {
      const x = Math.round(w.x * 1e4) / 1e4; // 不到 0.1 px 的變化不寫，免得每格重排版面
      if (x !== at0) {
        at0 = x;
        fill.style.width = wid(x);
        knob.style.left = pos(x);
        track.setAttribute("aria-valuenow", Math.round(x * 100));
      }
    } else at0 = null;
    ticks.forEach((t, i) => t.classList.toggle("past", cum[i] <= w.x + 1e-6));
    const at = w.t >= w.c.r, dep = w.t <= 0;
    const dwellHere = w.t < -1;
    const txt = done ? "終點 " + st.at(-1).name : at ? "停靠 " + st[w.leg + 1].name : dwellHere ? "停靠 " + st[w.leg].name : "下一站 " + st[w.leg + 1].name;
    if (txt !== shown) {
      next.textContent = txt;
      shown = txt;
    }
    const text24 = done ? "全線坐完" : at || dwellHere ? "停站中" : "距下一站 " + Math.round(w.c.L - w.s).toLocaleString("en-US") + " m";
    if (left.textContent !== text24) left.textContent = text24;
    step.hidden = done;
    if (!last && !window.N90 && w.t > 0.5 && core.playing !== void 0 && performance.now() > again) {
      const L = w.leg + 1, job = window.prep90(L);
      if (window.N90?.leg === L) window.N90.ease = true; // 還在開，攤開來備
      job.then((P) => {
        misses = 0;
        if (!P.dead) stats.preps.push({ leg: L, ms: Math.round(P.ms), chunks: P.k });
      }).catch((e) => {
        console.error(e);
        // 少抓到一個檔案就備不好：丟掉這一份，隔一會再備一次。留著它，車會永遠停在下一站。
        again = performance.now() + Math.min(10, 2 ** ++misses) * 1000;
        if (window.N90?.leg === L && !window.N90.ready) window.N90 = null;
      });
    }
    if (done && w.t >= w.c.r + after(w.leg) - 0.1 && end.hidden && !end.dataset.seen) {
      end.dataset.seen = "1";
      ending();
    }
    if (!done) delete end.dataset.seen;
  }
  build();
  requestAnimationFrame(frame);
}
