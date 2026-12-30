;
(() => {
  const q = new URLSearchParams(location.search), on = q.get("tail90") === "1", line = (q.get("line") || "").replace(/-[ab]$/, "");
  const LINE = { "mrt-BR": "bt370", "mrt-R": "c381", "mrt-R_XBT": "c371", "mrt-G": "c381", "mrt-G_XBT": "c371", "mrt-O_XINZHUANG": "c371", "mrt-O_LUZHOU": "c371", "mrt-BL": "c321", "mrt-Y": "y100", "tymc-A": "tymc-commuter", "tmrt-TG": "tmrt-green", "krtc-KR": "krtc-siemens", "krtc-KO": "krtc-siemens", "krtc-C": "klrt-urbos3", "ntdlrt-V": "danhai-lrt", "ntdlrt-VB": "danhai-lrt", "ntalrt-K": "ankeng-lrt", "sanying-LB": "sanying", "tra-west-north": "emu800", "tra-mountain": "emu800", "tra-coast": "emu800", "tra-west-south": "emu800", "tra-pingtung": "emu800", "tra-south-link": "temu2000", "tra-taitung": "temu2000", "tra-north-link": "temu2000", "tra-yilan": "emu900", "tra-neiwan": "dr1000", "tra-liujia": "emu500", "tra-pingxi": "dr1000", "tra-shenao": "dr1000", "tra-jiji": "dr1000", "tra-shalun": "emu800", "tra-chengzhui": "emu800", "thsr-main": "thsr-700t", "afr-main-1": "alishan-dl", "afr-main-2": "alishan-dl", "afr-main-3": "alishan-dl", "afr-zhushan": "alishan-dl", "afr-shenmu": "alishan-dl", "afr-zhaoping": "alishan-dl" };
  const r = (n, x) => n * x;
  const MODEL = {
    dr1000: [r(3, 20), "cab", "formations.js dr1000：3 輛×20 m（推估編組，班表不給當班輛數）"],
    emu800: [r(8, 20), "cab", "formations.js commuter：EMU700／800 8 輛×20 m（推估）"],
    emu900: [r(10, 20), "cab", "EMU900 固定 10 輛編組×約 20 m（formations.js 無 EMU900 專列，長度近似）"],
    emu500: [r(4, 20), "cab", "EMU500 4 輛一組×約 20 m（近似）"],
    temu2000: [22.095 * 2 + 6 * 20.7, "cab", "formations.js puyuma：22.095＋6×20.7＋22.095 m"],
    "pp-e1000": [17.4 * 2 + 12 * 20, "cab", "formations.js pp：E1000 前後機車＋12 節客車（推拉式，車尾也是駕駛室）"],
    "thsr-700t": [27 + 10 * 25 + 27, "cab", "formations.js 700t：27＋10×25＋27 m"],
    "alishan-dl": [10 + 5 * 12, "enddoor", "formations.js forest：DL 機車 10 m＋客車 5×12 m（推估），車尾是最後一節客車端門"],
    c381: [r(6, 23.5), "cab", "formations.js c381：6×23.5 m"],
    c371: [r(6, 23.5), "cab", "C371 6 輛×23.5 m（新北投、小碧潭支線另見下）"],
    c321: [r(6, 23.5), "cab", "formations.js c321：6×23.5 m"],
    c301: [r(6, 23.5), "cab", "C301 6 輛×23.5 m"],
    bt370: [r(4, 13.78), "window", "formations.js wenhu：4×13.78 m，無人駕駛"],
    y100: [68.4, "window", "formations.js y100：4 輛共 68.4 m，無人駕駛"],
    "tmrt-green": [r(2, 22.17), "window", "formations.js taichung：2×22.17 m，無人駕駛"],
    sanying: [r(2, 17.5), "window", "formations.js sanying：2×17.5 m，無人駕駛"],
    "tymc-commuter": [82, "cab", "formations.js airportlocal：普通車 4 輛共約 82 m"],
    "tymc-express": [102, "cab", "formations.js airportexpress：直達車 5 輛共約 102 m"],
    "krtc-siemens": [65.45, "cab", "formations.js kaohsiung：3 輛共 65.45 m"],
    "klrt-urbos3": [34, "cab", "formations.js caf：5 分節共約 34 m（兩端駕駛室）"],
    "klrt-citadis": [34, "cab", "高雄輕軌 Citadis 5 分節約 34 m（近似）"],
    "danhai-lrt": [34.45, "cab", "formations.js danhai：5 分節 34.45 m（兩端駕駛室）"],
    "ankeng-lrt": [34.45, "cab", "formations.js ankeng：5 分節 34.45 m（兩端駕駛室）"],
    emu700: [r(8, 20), "cab", "EMU700 8 輛×20 m（推估）"],
    emu3000: [21.35 * 2 + 10 * 20.3, "cab", "formations.js emu3000：21.35＋10×20.3＋21.35 m"],
    dr3100: [r(9, 20), "cab", "formations.js dr3100：3 組重聯 9 輛×20 m（推估）"]
  };
  let model = LINE[line] || null;
  const unit = q.get("unit");
  if (unit && MODEL[unit]) model = unit;
  if (/^mrt-[RG]_XBT$/.test(line) && !unit) MODEL.c371 = [r(3, 23.5), "cab", "formations.js metro-short：支線 3×23.5 m"];
  let [trainLen0, kind, why0] = MODEL[model] || [60, "cab", "未列車型，暫用 60 m"];
  const base = { trainLen: trainLen0, why: why0, src: "tail90 MODEL" };
  let got = null, warned = false;
  const pick = () => {
    // 照地圖行車時，車尾就在這班車編組的尾端
    const own = window.trip23?.feed?.run();
    if (own?.len > 0) return { trainLen: own.len, why: "地圖上的編組長度", src: "map" };
    if (got) return got;
    const S = on ? window.stop90 : null;
    if (S) {
      try {
        const x = typeof S.rear90 === "function" ? S.rear90({ line: q.get("line"), model, trainLen: trainLen0, kind }) : typeof S.len === "function" ? S.len(q.get("line")) : null;
        const m = typeof x === "number" ? x : x?.trainLen;
        if (m > 0) return got = { trainLen: m, why: x?.why || "停點表 stop90", src: "stop90" };
      } catch (e) {
        if (!warned) {
          warned = true;
          console.warn("[tail90] 讀停點表失敗，照現在算法", e);
        }
      }
    }
    return base;
  };
  const T = window.tail90 = {
    on,
    line,
    model,
    kind,
    back: on ? q.has("tail90back") ? Math.max(0, +q.get("tail90back") || 0) : 1500 : 0,
    as: kind === "enddoor" ? "salon" : "pano",
    // 從月台上車後同一頁接著開，車款換成坐上的那一班
    wear(unit) {
      if (!MODEL[unit]) return;
      [trainLen0, kind, why0] = MODEL[model = unit];
      Object.assign(base, { trainLen: trainLen0, why: why0 });
      Object.assign(T, { model, kind, as: kind === "enddoor" ? "salon" : "pano" });
      got = null;
    },
    rear: false,
    get trainLen() {
      return pick().trainLen;
    },
    get why() {
      return pick().why;
    },
    get lenSrc() {
      return pick().src;
    },
    get len() {
      const L = pick().trainLen;
      return kind === "enddoor" ? Math.max(0, L - 9) : L;
    },
    label(x) {
      return kind === "window" || x?.style?.driverless ? "車尾窗" : "車尾";
    },
    scope() {
      return kind === "window" ? "車尾窗、" : kind === "enddoor" ? "末節客車端門、" : "車尾、";
    },
    // 換到車尾就把 view=rear 寫進網址（續看、重新整理後還在車尾）；換離車尾就拿掉
    url(h) {
      try {
        const u = new URL(location.href);
        if (h === "rear") u.searchParams.set("view", "rear");
        else if (u.searchParams.get("view") === "rear") u.searchParams.delete("view");
        else return;
        history.replaceState(history.state, "", u);
      } catch {
      }
    },
    // 原本 6 m 前方的白色頭燈：車尾時換成車尾後方、低處的紅色尾燈。回傳 true 表示已處理。
    light(N, cam, tan, A1, st) {
      T.rear = !!st.rear90;
      T.scene = N.parent;
      T.cam = cam;
      T.tag();
      if (!T.rear) {
        if (T.c0 != null) {
          N.color.setHex(T.c0);
          N.decay = T.d0;
          N.distance = T.r0;
          T.c0 = null;
        }
        return false;
      }
      if (T.c0 == null) {
        T.c0 = N.color.getHex();
        T.d0 = N.decay;
        T.r0 = N.distance;
      }
      N.color.setHex(16721428);
      N.decay = 1.6;
      N.distance = 22;
      N.position.copy(cam.position).addScaledVector(tan, -2.6);
      N.position.y -= 1.55;
      const e = A1.exposure ?? 0;
      N.intensity = (st.night ? 7 : 0) * (1 - e) + 9 * e;
      return true;
    },

    // 把手是固定模型、不吃速度，維持非作用位。共用儀表的 feed74／read74 在這之前取車頭讀值，兩邊一致。
    cab(st) {
      return st.rear90 && kind !== "enddoor" ? { ...st, door: 0, rear90: true } : st;
    },
    // 左上站名框的「車尾」小標：車尾才顯示，車頭視角不加。樣式沿用說明框的金色標籤（#hint b）＋膠囊外框。
    // 用站名那一行（A7 的 #l90next，沒有就原本的 #nextStop）的 ::after 接在站名後面：不碰 A7 每次改寫的文字，
    // 站名框的寬度也算得到它（窄框時整顆換到下一行，不會把站名拆開）。只切 <html> 上的 class，不新增節點。
    tag() {
      if (T.tagShown === T.rear) return;
      if (!T.tagCss) {
        T.tagCss = document.createElement("style");
        T.tagCss.textContent = 'html.rear90 #l90next::after,html.rear90 #nextStop::after{content:"車尾";display:inline-block;vertical-align:3px;margin-left:8px;font-size:11px;line-height:15px;letter-spacing:0;padding:0 6px;border-radius:6px;color:var(--ink-strong);font-weight:700;border:1px solid var(--gold);background:var(--paper);white-space:nowrap}';
        document.head.appendChild(T.tagCss);
      }
      document.documentElement.classList.toggle("rear90", T.rear);
      T.tagShown = T.rear;
    },
    // 沿線街景分區：本段＋上一段（去重）。只有 tail90 開著才多載。
    plots(Y, trip) {
      if (!on || !(trip?.i > 0) || q.get("tail90plots") === "0") return null;
      const a = Y[trip.id + "/" + trip.i] || [], b = Y[trip.id + "/" + (trip.i - 1)] || [];
      return [.../* @__PURE__ */ new Set([...a, ...b])];
    },
    // 會車：遠近、細節網格以相機（車尾）里程為準
    // A9 約定（12-17 04:16）：meet90 的 st.s＝相機里程（camOff＝車頭－st.s），車尾視角就傳車尾里程，另帶 st.rear90
    meet(st) {
      T.rear = !!st.rear90;
      return T.rear ? { ...st, s: st.s - T.len } : st;
    }
  };
})();
