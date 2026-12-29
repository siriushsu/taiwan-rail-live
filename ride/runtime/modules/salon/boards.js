// 車廂裡的到站顯示器：照各車款實車的樣子重畫。車包原本把所有牌子畫在同一張 1024 寬的貼圖，
// 這裡讀它的位置，換成自己畫的點陣燈或螢幕；內容由同一段行程、同一個時間算出。出錯就整組拆掉，回到原本的牌子。
(() => {
  "use strict";
  const here = document.currentScript.src, Q = new URLSearchParams(location.search);
  const tier = window.rideQuality?.loaded || "fine", K = { fine: 5, standard: 4 }[tier] || 3, MAXW = tier === "fine" ? 4096 : tier === "standard" ? 3072 : 2048;
  const S = { on: true, error: null, id: null, text: "", paints: 0 };
  let T = null, EN = null, rig = null, lost = null, miss = 0;
  const FONT = '"PingFang TC","Noto Sans TC","Noto Sans CJK TC","Microsoft JhengHei",Arial,sans-serif';
  const RED = "#ff3a2e", GREEN = "#38e85a", AMBER = "#ffa726", YELLOW = "#ffd93b", WHITE = "#f4f7ff", ORANGE = "#ff7a2f", LIME = "#c8f03c", CYAN = "#46d8e6";

  // ───────────────────────── 行程 ─────────────────────────
  const plain = (sys, s) => sys === "tymc" ? s.replace(/(?<!車)站$/, "") : s;
  const latin = (sys, s) => { const e = (EN?.[sys]?.get(s) || "").replace(/_([^_]+)/g, " ($1)").trim(); return sys === "tymc" && !/Main Station/.test(e) ? e.replace(/ Station$/, "") : e; };
  const LINES = { 文湖線: "Brown Line", 淡水信義線: "Red Line", 松山新店線: "Green Line", 中和新蘆線: "Orange Line", 板南線: "Blue Line", 環狀線: "Yellow Line", 新北投支線: "Xinbeitou Branch", 小碧潭支線: "Xiaobitan Branch" };
  const base = l => l.line.split("（")[0], swaps = new Map();
  function change(id, name) {
    const key = id + name; if (swaps.has(key)) return swaps.get(key); const own = window.catalog.find(l => l.id === id), out = new Set();
    if (id.startsWith("mrt-")) for (const l of window.catalog) if (l.id.startsWith("mrt-") && base(l) !== base(own) && l.stations.some(s => s.name === name)) out.add(base(l));
    const L = [...out]; swaps.set(key, L); return L;
  }
  const hhmm = s => { s = ((Math.floor(s) % 86400) + 86400) % 86400; return String(Math.floor(s / 3600)).padStart(2, "0") + ":" + String(Math.floor(s / 60) % 60).padStart(2, "0"); };
  // 到月台坐坐：上車頭幾秒與到站時，車廂由月台那一頁代畫。那一頁自己只有示範班次，搭的是哪一班由 ride/seat.js 交過來
  function called(k, sys, of) {
    const own = n => EN?.[sys]?.has(n) ? n : [n.replace(/台/g, "臺"), n.replace(/臺/g, "台")].find(v => EN?.[sys]?.has(v)) || n;
    const all = k.stops.map(s => of(own(s.name), "", s.stop, s.arr, s.dep)), gone = (Date.now() - k.at) / 1000 * k.rate, ajar = window.RideSeat.cabin?.car?.door > .05, left = Math.max(k.left - gone, ajar ? .1 : -1e9), wait = Math.min(k.in - gone, ajar ? 0 : 1e9), h = k.here; // 上車那一刻地圖會重新對時，車門開著就一定是停著
    const off = !h || left < 4 && h < all.length - 1, d = off ? k.run || 90 : Math.max(60, wait + 1); // 離站前四秒起算下一段，跟車窗那一頁一樣
    return { all, k: off ? h : h - 1, t: off ? -left : d - wait, d, now: k.sec + gone };
  }
  function read(trip, t, open, idle) {
    const id = trip.id, sys = id.split("-")[0], L = window.catalog.find(l => l.id === id), ride = window.trip23, leg = trip.leg23 || (ride?.legs && ride.step), ring = id.startsWith("krtc-C-");
    const of = (name, code, stop, arr, dep) => ({ raw: name, zh: plain(sys, name), en: latin(sys, name), code: code || "", stop, arr, dep });
    const S9 = window.RideSeat, tk = S9?.riding ? null : S9?.ticket; let all, k, d = trip.duration, now0; // k：這一段從哪一站開出。riding：手機上車後同一頁接著開，這時本車已經是真的那一班
    if (tk) { ({ all, k, t, d, now: now0 } = called(tk, sys, of)); idle = 0; for (const s of all) s.code = L?.stations.find(v => v.name === s.raw)?.code || ""; }
    else if (leg && ride?.legs) { all = [ride.legs[0].a, ...ride.legs.map(l => l.b)].map(s => of(s.name, "", s.stop, s.arrSec, s.depSec)); k = leg.index; }
    else {
      const skip = new Set((Q.get("s21skip") || "").split(",").filter(Boolean).map(Number)), out = trip.salon39 === "tymc-express" ? L.stations.findIndex(s => s.name === "環北站") : -1; let end = Q.has("s21term") && Q.get("line") === id ? +Q.get("s21term") : L.stations.length - 1; k = trip.i; if (end === L.stations.length - 1 && out > k) end = out; // 直達車只開到環北
      all = L.stations.map((s, i) => of(s.name, s.code, !skip.has(i - 1) || i === end)); if (end > k) all.length = Math.min(all.length, end + 1); if (ring) all.push(...all.slice(1));
    }
    const to = !tk && !(leg && ride?.legs) && !ring && window.RideBoards.dest, cut = to ? all.findIndex((s, i) => i > k && s.raw === to) : -1; if (cut > 0) all.length = cut + 1; // 區間車的終點照地圖上那班車
    const B = all[k + 1] || all[k], at = t < 0 && all[k].stop ? k : t >= d && B.stop ? k + 1 : -1;
    let j = at >= 0 ? at : k + 1; while (!all[j]?.stop && j < all.length - 1) j++; if (!all[j]) j = all.length - 1;
    let p = Math.min(k, j - 1); while (p > 0 && !all[p].stop) p--; let n = j + 1; while (n < all.length && !all[n].stop) n++;
    const last = all.at(-1), near = at < 0 && j === k + 1 && t >= d - 12.3, sec = beat(t, d) + idle;
    const now = tk ? now0 : trip.run61 ? trip.run61.departure + t : ride?.feed?.rate != null && ride.feed.run?.() ? ride.feed.at() : leg?.a?.depSec != null && ride?.legs ? leg.a.depSec + t : clock();
    const run = ride?.feed?.run?.(), end = ring ? of(tk?.to || (id.endsWith("-a") ? "順行" : "逆行"), "", true) : last;
    return {
      id, sys, t, sec, open: open > .001, state: at < 0 ? near ? "near" : "run" : at === k ? "from" : "here", at: at >= 0, page: Math.floor((sec + 1e-5) / 3), closing: at === k && t > -3.9,
      to: all[j], prev: p >= 0 ? all[p] : null, next: all[n] || null, end, ring, side: tk ? window.RideSeat.cabin?.car?.side : at === k ? trip.style?.from?.side : trip.style?.to?.side, time: Number.isFinite(now) ? hhmm(now) : "", now,
      rest: all.slice(j).filter(s => s.stop), route: all.filter(s => s.stop), index: all.filter(s => s.stop).indexOf(all[j]), change: change(id, all[j].raw), line: base(L), color: L.color,
      train: String(tk ? tk.no ?? "" : run?.train ?? ride?.train ?? "").replace(/\D.*$/, ""), type: (String(tk ? tk.kind ?? "" : run?.type ?? "").match(/[㐀-鿿]+/) || [""])[0], date: window.RideEnv?.state?.date || ""
    };
  }
  function clock() { return window.RideEnv?.look?.tod ?? NaN; }
  // 牌子自己的秒數：行駛、快到站、停站各自從頭數，換頁與跑馬都照它走
  const beat = (t, d) => t < 0 ? t + 3600 : t >= d ? t - d : t >= d - 12.3 ? t - d + 12.3 : t;

  // ───────────────────────── 畫布 ─────────────────────────
  const canvas = (w, h) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  const meter = canvas(4, 4).getContext("2d"), wide = (s, h, wt) => { meter.font = `${wt} ${h}px ${FONT}`; return meter.measureText(s).width; };
  let mask = null;
  function holes(k) { // 一顆燈的格子：圓燈以外壓暗
    if (mask) return mask; const c = canvas(k, k), g = c.getContext("2d"), d = g.createImageData(k, k), m = (k - 1) / 2;
    for (let y = 0; y < k; y++) for (let x = 0; x < k; x++) { const r = Math.hypot(x - m, y - m) / (k / 2), a = Math.min(1, Math.max(0, (r - .78) / .36)); d.data.set([4, 5, 6, a * 215], (y * k + x) * 4); }
    g.putImageData(d, 0, 0); return mask = c;
  }
  // w、h 是牌面的單位：點陣燈一單位就是一顆燈，螢幕則是版面座標。
  class Pad {
    constructor(w, h, dot, k) { this.w = w; this.h = h; this.dot = dot; this.k = k; this.s = dot ? 1 : k; this.a = canvas(w * this.s, h * this.s); this.g = this.a.getContext("2d", { willReadFrequently: dot }); this.out = dot ? canvas(w * k, h * k) : this.a; this.runs = []; }
    clear() { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.a.width, this.a.height); g.setTransform(this.s, 0, 0, this.s, 0, 0); this.runs = []; this.words = []; }
    rect(x, y, w, h, c, r = 0) { const g = this.g; g.fillStyle = c; if (!r) return g.fillRect(x, y, w, h); g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }
    frame(x, y, w, h, c, b = 1) { this.rect(x, y, w, b, c); this.rect(x, y + h - b, w, b, c); this.rect(x, y, b, h, c); this.rect(x + w - b, y, b, h, c); }
    // 在寬 w、高 h 的格子裡寫一行字；太長先壓窄，再縮小。
    text(s, x, y, w, h, c, { al = "c", wt = this.dot ? 600 : 600, min = .62, size = 1 } = {}) {
      if (!s) return 0; const g = this.g; let f = h * size * (this.dot ? 1.04 : .8), W = wide(s, f, wt), q = Math.min(1, w / W); if (q < min) { f *= q / min; W = wide(s, f, wt); q = min; } const real = Math.min(W * q, w);
      g.save(); g.translate(al === "c" ? x + (w - real) / 2 : al === "r" ? x + w - real : x, y + h / 2 + f * .365); g.scale(q, 1); g.font = `${wt} ${f}px ${FONT}`; g.fillStyle = c; g.textBaseline = "alphabetic"; g.fillText(s, 0, 0); g.restore(); this.words.push(s); return real;
    }
    arrow(x, y, h, c, dir, thick = Math.max(2, Math.round(h * .13))) { // 回傳寬度
      const g = this.g, w = Math.round(h * .74), m = y + h / 2, e = Math.round(h * .27); g.fillStyle = c; g.save(); if (dir < 0) { g.translate(x * 2 + w, 0); g.scale(-1, 1); }
      g.fillRect(x, Math.round(m - thick / 2), w - e * .8, thick); g.beginPath(); g.moveTo(x + w, m); g.lineTo(x + w - e * 1.15, m - e); g.lineTo(x + w - e * 1.15, m + e); g.fill(); g.restore(); return w;
    }
    // 一排混著箭頭的站名；放不下就把站名一起壓窄。回傳壓到幾成，太窄時由呼叫端換短一點的內容。
    row(parts, x, y, w, h, { gap = Math.round(h * .22), al = "c", wt, min = .5, dry } = {}) {
      const f = h * (this.dot ? 1.04 : .8), aw = Math.round(h * .74); let fix = gap * (parts.length - 1), txt = 0;
      for (const p of parts) if (p.a) fix += aw * p.a + (p.a - 1); else txt += p.W = wide(p.t, f * (p.s || 1), wt || p.wt || 600);
      const q = Math.min(1, Math.max(.1, (w - fix) / (txt || 1))); if (dry) return q; const all = fix + txt * q; let X = al === "c" ? x + (w - all) / 2 : al === "r" ? x + w - all : x;
      for (const p of parts) { if (p.a) { for (let i = 0; i < p.a; i++) { this.arrow(X, y, h, p.c, p.d); X += aw + 1; } X -= 1; } else { const hh = h * (p.s || 1); this.text(p.t, X, y + (h - hh) / 2, p.W * q + .01, hh, p.c, { al: "l", wt: wt || p.wt, min: min * .8 }); X += p.W * q; } X += gap; }
      return q;
    }
    // 跑馬燈：這一段另外貼一片，貼圖橫著捲，不必每格重畫。
    scroll(s, x, y, w, h, c, { speed = this.dot ? 42 : 95, wt = 600, bg = null, since = 0 } = {}) { this.runs.push({ s, x, y, w, h, c, speed, wt, bg, since }); this.words.push(s); }
    // 同一句話給幾種長短，挑第一種不必壓太窄的
    say(L, x, y, w, h, c, o = {}) { const s = L.find(v => w / wide(v, h * (this.dot ? 1.04 : .8), o.wt || 600) >= .7) || L.at(-1); return this.text(s, x, y, w, h, c, { min: .5, ...o }); }
    finish() {
      if (!this.dot) return this.out; const { a, g, out, k } = this, w = a.width, h = a.height, D = g.getImageData(0, 0, w, h), d = D.data;
      for (let i = 3; i < d.length; i += 4) { const v = d[i] / 255; d[i] = v < .30 ? 0 : v > .62 ? 255 : 105 + (v - .30) / .32 * 150; }
      g.putImageData(D, 0, 0); const o = out.getContext("2d"); o.setTransform(1, 0, 0, 1, 0, 0); o.fillStyle = this.unlit || "#15171a"; o.fillRect(0, 0, out.width, out.height); o.imageSmoothingEnabled = false; o.drawImage(a, 0, 0, out.width, out.height); o.fillStyle = o.createPattern(holes(k), "repeat"); o.fillRect(0, 0, out.width, out.height); return out;
    }
  }
  // 圖示，一律畫在邊長 a 的方格裡
  const icon = {
    toilet(p, x, y, a, c) { const g = p.g; g.save(); g.translate(x, y); g.scale(a / 24, a / 24); g.fillStyle = c; for (const [X, f] of [[6.5, 0], [17.5, 1]]) { g.beginPath(); g.arc(X, 4, 2.3, 0, 7); g.fill(); g.beginPath(); if (f) { g.moveTo(X, 6.6); g.lineTo(X + 4.6, 16); g.lineTo(X - 4.6, 16); } else g.rect(X - 3.2, 7, 6.4, 9.2); g.fill(); g.fillRect(X - 2.2, 15.5, 1.9, 7); g.fillRect(X + .3, 15.5, 1.9, 7); } g.fillRect(11.6, 2, .9, 20); g.restore(); },
    wheel(p, x, y, a, c) { const g = p.g; g.save(); g.translate(x, y); g.scale(a / 24, a / 24); g.strokeStyle = g.fillStyle = c; g.lineWidth = 2; g.lineJoin = g.lineCap = "round"; g.beginPath(); g.arc(9.5, 3.4, 2.1, 0, 7); g.fill(); g.beginPath(); g.moveTo(9.6, 7); g.lineTo(10.2, 14); g.lineTo(16, 14); g.lineTo(18.6, 20.4); g.moveTo(10, 10); g.lineTo(15, 10); g.stroke(); g.beginPath(); g.arc(9.6, 16, 5.6, 2.4 * .95, 6.05, true); g.stroke(); g.beginPath(); g.arc(9.6, 16, 5.6, .35, 3.75); g.stroke(); g.restore(); },
    bike(p, x, y, a, c) { const g = p.g; g.save(); g.translate(x, y); g.scale(a / 24, a / 24); g.strokeStyle = c; g.lineWidth = 1.7; g.lineJoin = "round"; for (const X of [5.4, 18.6]) { g.beginPath(); g.arc(X, 15.6, 4.2, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(5.4, 15.6); g.lineTo(9.2, 8.6); g.lineTo(16, 8.6); g.lineTo(18.6, 15.6); g.moveTo(9.2, 8.6); g.lineTo(12, 15.6); g.lineTo(5.4, 15.6); g.moveTo(12, 15.6); g.lineTo(16, 8.6); g.lineTo(15.4, 6); g.lineTo(18, 6); g.moveTo(7.6, 6.8); g.lineTo(10.6, 6.8); g.stroke(); g.restore(); },
    smoke(p, x, y, a, c) { const g = p.g; g.save(); g.translate(x, y); g.scale(a / 24, a / 24); g.strokeStyle = g.fillStyle = c; g.lineWidth = 2.4; g.beginPath(); g.arc(12, 12, 9.6, 0, 7); g.moveTo(5.4, 5.4); g.lineTo(18.6, 18.6); g.stroke(); g.fillRect(6, 12.6, 9, 2.6); g.fillRect(16, 12.6, 2, 2.6); g.restore(); }
  };

  // ───────────────────────── 各車款的內容 ─────────────────────────
  // 三站式：上一站、目標、再下一站。箭頭指車行方向，從目標往再下一站是雙箭頭；三鶯線相反。
  function three(p, s, d, x, y, w, h, { c = RED, side = c, arrow = c, k = "zh", flip = false, min = .6, gap } = {}) {
    if (s.at || !s.prev) return false; const one = flip ? 2 : 1, two = flip ? 1 : 2, A = [{ t: s.prev[k], c: side }, { a: one, c: arrow, d }, { t: s.to[k], c }], B = s.next ? [{ a: two, c: arrow, d }, { t: s.next[k], c: side }] : [];
    if (![s.prev, s.to].every(v => v[k])) return false; const put = L => (d < 0 ? [...L].reverse() : L);
    for (const L of [[...A, ...B], [A[2], ...B], A]) if (L.length > 1 && p.row(L, x, y, w, h, { dry: 1, gap }) >= min) { p.row(put(L), x, y, w, h, { gap }); return true; }
    p.text(s.to[k], x, y, w, h, c); return true;
  }
  const word = s => s.at ? "本站" : s.state === "near" ? "即將抵達" : "下一站", eng = s => s.at ? "This Station" : s.state === "near" ? "Arriving at" : "Next Station";
  const swap = s => s.change.length ? "(轉乘" + s.change.join("、") + ")" : "", swapEn = s => s.change.length ? "(Transfer: " + s.change.map(l => LINES[l] || l).join(", ") + ")" : "";
  const opens = (s, d) => s.at && s.open && s.side === (d < 0 ? 1 : -1);
  // 北捷高運量單列燈：三站、站名（轉乘）、英文加站碼、轉乘英文，四頁輪著放
  function red(p, s, d) {
    const L = [() => three(p, s, d, 4, 1, p.w - 8, p.h - 2), () => p.text(s.to.zh + swap(s), 4, 1, p.w - 8, p.h - 2, RED), () => p.text((s.to.en + " " + s.to.code).trim(), 4, 1, p.w - 8, p.h - 2, RED)];
    if (s.change.length) L.push(() => p.text(s.to.code + " " + swapEn(s), 4, 1, p.w - 8, p.h - 2, RED)); if (s.state !== "run") L.shift(); L[s.page % L.length]();
  }
  // 彩色版：站名紅、箭頭與時間綠。box 是終點站外框的顏色
  const colour = box => (p, s, d) => {
    const bw = Math.min(74, Math.max(44, wide(s.end.zh, 17, 600) + 8)), tw = s.time ? 50 : 0, left = d > 0, x0 = 3 + (left ? tw : bw + 5), w = p.w - 6 - bw - 5 - tw, e = s.page % (s.change.length ? 4 : 3), bx = left ? p.w - bw - 2 : 2;
    if (s.time) p.text(s.time, left ? 2 : p.w - 50, 7, 47, p.h - 13, GREEN);
    if (opens(s, d) && box) { p.rect(bx, 1, bw, p.h - 2, "#00a99b"); p.text("本側開門", bx + 2, 6, bw - 4, p.h - 12, WHITE); }
    else if (box) { p.rect(bx, 1, bw, p.h - 2, box); p.text(s.end.zh, bx + 2, 1, bw - 4, 19, WHITE); p.text(s.end.en, bx + 2, 20, bw - 4, 11, WHITE, { min: .5, wt: 500 }); }
    else { p.frame(bx, 3, bw, p.h - 6, RED); p.text(s.end.zh, bx + 3, 6, bw - 6, p.h - 12, RED); }
    if (e === 0 && s.state === "run" && three(p, s, d, x0, 2, w, p.h - 4, { arrow: GREEN })) return;
    if (e > 1 && s.to.en) return p.text(e === 2 ? (s.to.en + " " + s.to.code).trim() : s.to.code + " " + swapEn(s), x0, 3, w, p.h - 6, RED, { min: .5 }); p.text(s.to.zh + swap(s), x0, 2, w, p.h - 4, RED);
  };
  const single = c => (p, s) => { // 環狀線、文湖線：一次只寫一件事
    const m = 3, w = p.w - 6, y = 2, h = p.h - 4, e = s.page % 2 && s.to.en;
    if (s.closing) return p.text(e ? "Doors are closing" : "車門即將關閉", m, y, w, h, c); p.say(e ? [(s.at ? "" : eng(s) + " : ") + s.to.en, s.to.en] : [(s.at ? "" : word(s) + " : ") + s.to.zh], m, y, w, h, c);
  };
  // 台鐵通勤車門上的兩行燈：上中文、下英文
  function twin(p, s, d, { x = 6, w = p.w - 12, name = GREEN, to = RED, arrow = RED, top = 30, low = 19 } = {}) {
    const y2 = p.h - low - 3; if (s.state === "run" && three(p, s, d, x, 3, w, top, { c: to, side: name, arrow, min: .55 })) { three(p, s, d, x, y2, w, low, { c: to, side: name, arrow, k: "en", min: .55 }); return; }
    p.row([{ t: word(s) + ":", c: name }, { t: s.to.zh, c: to }], x, 3, w, top, { gap: 5 }); p.row([{ t: (s.at ? "This Stop" : s.state === "near" ? "Arriving at" : "Next Stop") + ":", c: name }, { t: s.to.en || s.to.zh, c: to }], x, y2, w, low, { gap: 5 });
  }
  const lamp = (p, x, y, r, c = "#5cff7a") => { const g = p.g; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const kind = s => s.type || "區間車", calls = (s, n = 9) => s.rest.slice(s.at ? 1 : 0, n).map(v => v.zh).join("、");
  const notice = s => `本列車${s.train ? s.train + "次" : "為"}${kind(s)}${s.train ? "" : "，"}開往${s.end.zh}，${s.at ? "停靠站" : word(s)}${s.to.zh}。${s.next ? "再下一站" + s.next.zh + "。" : ""}`;
  const minute = v => { const t = v.arr ?? v.dep; return Number.isFinite(t) ? " " + hhmm(t) : ""; };
  // 台鐵通勤車吊掛螢幕：左邊黑色直欄放車廂號與設施，右邊播放區，底下黃字跑馬
  function hung(p, s) {
    const e = s.page % 4 === 3 && s.to.en; p.rect(0, 0, p.w, p.h, "#0a0d12"); p.rect(212, 0, p.w - 212, 244, "#0d3f73"); const g = p.g, v = g.createLinearGradient(0, 0, 0, 244); v.addColorStop(0, "#1b69ab"); v.addColorStop(1, "#0a3158"); g.fillStyle = v; g.fillRect(212, 0, p.w - 212, 244);
    p.frame(18, 16, 78, 88, YELLOW, 6); p.text(NO, 24, 18, 66, 88, YELLOW, { wt: 700, size: 1.05 }); icon.toilet(p, 116, 20, 78, WHITE); icon.wheel(p, 20, 122, 74, "#58b8ff"); icon.bike(p, 116, 122, 80, WHITE); p.text(s.time || "", 8, 226, 196, 74, WHITE, { wt: 600 });
    p.text(e ? eng(s) : word(s), 246, 16, 420, 62, "#ffe27a", { al: "l" }); p.text(e ? "To " + s.end.en : "往 " + s.end.zh, 640, 20, p.w - 662, 54, "#cfe6ff", { al: "r" });
    p.text(e ? s.to.en : s.to.zh, 236, 74, p.w - 260, e ? 104 : 122, WHITE, { wt: 700, size: 1.12 }); if (!e) p.text(s.to.en, 236, 186, p.w - 260, 50, "#d7ebff", { wt: 500 }); p.scroll(notice(s) + "請勿在車廂內飲食、吸菸。", 212, 248, p.w - 212, 62, YELLOW);
  }
  // 新北輕軌吊掛螢幕：左上風景、右上綠底往哪裡、中段路線、底下綠帶跑馬
  function tram(p, s) {
    const g = p.g, W = p.w, green = "#00813f"; p.rect(0, 0, W, p.h, "#f6f8f6");
    const sky = g.createLinearGradient(0, 0, 0, 120); sky.addColorStop(0, "#5aa9df"); sky.addColorStop(1, "#f7d7a6"); g.fillStyle = sky; g.fillRect(0, 0, 330, 122); g.fillStyle = "#3f6d57"; g.beginPath(); g.moveTo(0, 92); g.lineTo(70, 46); g.lineTo(130, 78); g.lineTo(196, 34); g.lineTo(330, 96); g.lineTo(330, 122); g.lineTo(0, 122); g.fill(); g.fillStyle = "#2f7fb0"; g.fillRect(0, 100, 330, 22);
    p.rect(330, 0, W - 330, 122, green); const e = s.page % 3 === 2 && s.to.en; p.text((e ? "To: " : "本列車前往: ") + (e ? s.end.en : s.end.zh), 350, 4, W - 370, 48, WHITE, { al: "l" }); p.text((e ? (s.at ? "This station: " : "Next: ") : (s.at ? "本站: " : "下一站: ")) + (e ? s.to.en : s.to.zh), 350, 46, W - 370, 76, "#fff27a", { al: "l", wt: 700 });
    const n = s.route.length, x = i => 52 + (W - 128) * i / Math.max(1, n - 1), y = 150; for (let i = 0; i < n; i++) { const done = i < s.index || s.at && i === s.index, c = done ? "#19a35b" : i === s.index ? "#ef7d1a" : "#9fb0c2"; if (i < n - 1) p.rect(x(i), y - 5, x(i + 1) - x(i), 10, i < s.index ? "#19a35b" : "#9fb0c2"); g.fillStyle = c; g.beginPath(); g.arc(x(i), y, 14, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x(i), y, 6, 0, 7); g.fill(); g.save(); g.translate(x(i) - 6, y + 30); g.rotate(.5); p.text(s.route[i].zh, 0, -9, Math.min(150, W - x(i) + 30), 33, i === s.index ? "#c44d00" : "#1c3044", { al: "l", wt: i === s.index ? 700 : 600 }); g.restore(); }
    p.rect(0, 244, W, p.h - 244, green); p.scroll("請勿吸菸、飲食、嚼食口香糖或檳榔。 Please do not smoke, eat, drink or chew gum on the train.", 14, 246, W - 330, p.h - 250, WHITE, { bg: green, wt: 500 }); p.text((s.date ? s.date.replace(/-/g, "/") + "  " : "") + s.time, W - 304, 248, 292, p.h - 254, WHITE, { al: "r" });
  }
  // 機捷車內螢幕：黑色頂列、紫色路線條、黑底跑馬
  function airport(p, s) {
    const W = p.w, g = p.g; p.rect(0, 0, W, p.h, "#fbfbfd"); p.rect(0, 0, W, 60, "#0b0c10"); const [, m, d] = (s.date || "").split("-"); p.text((m ? `${m}月${d}日 ` : "") + s.time, 12, 4, 268, 52, WHITE, { al: "l" }); p.row([{ t: (s.at ? "本車站:" : "下一站:"), c: "#c9b6ff" }, { t: s.to.zh, c: WHITE }], 290, 4, 400, 52, { al: "l", gap: 6 }); p.row([{ t: "終點站:", c: "#c9b6ff" }, { t: s.end.zh, c: WHITE }], 700, 4, W - 712, 52, { al: "r", gap: 6 });
    const N = Math.min(9, s.route.length), a = Math.max(0, Math.min(s.route.length - N, s.index - 2)), step = (W - 60) / N, y = 92; p.rect(20, y - 13, W - 40, 26, "#6b3fa0", 13);
    for (let q = 0; q < N; q++) { const i = a + q, v = s.route[i], x = 30 + step * (q + .5), done = i < s.index, on = i === s.index; g.fillStyle = on ? "#e8242a" : done ? "#2fb457" : "#a9bdd3"; g.beginPath(); if (done) { g.moveTo(x - 13, y - 12); g.lineTo(x + 14, y); g.lineTo(x - 13, y + 12); } else g.arc(x, y, 12, 0, 7); g.fill(); p.text(v.code, x - step / 2, 108, step, 30, "#6b3fa0", { wt: 700 }); p.text(v.zh, x - step / 2 + 4, 134, step - 8, 46, on ? "#d0141b" : "#1b2230", { wt: on ? 700 : 600, min: .5 }); p.text(v.en, x - step / 2 + 5, 176, step - 10, 26, "#5a6070", { wt: 500, min: .5 }); }
    p.rect(0, 208, W, p.h - 208, "#0b0c10"); p.scroll(`各位旅客您好，本列車開往${s.end.zh}，${s.at ? "本站是" : "下一站"}${s.to.zh}。請留意列車與月台間隙。 Next station: ${s.to.en}. Please mind the gap.`, 8, 210, W - 16, p.h - 214, WHITE, { bg: "#0b0c10" });
  }

  // main 是門上的牌子、lcd 是螢幕；u 單位尺寸，s 牌面的公尺尺寸（不寫就照原本的位置大小）
  const metro = { main: { u: [312, 24], draw: red } }, door = (u, draw, o) => ({ u, draw, ...o }), HUNG = { u: [1000, 316], lcd: 1, draw: hung }, TRAM = { u: [1000, 296], lcd: 1, draw: tram };
  const CARS = {
    c371: metro, c381: metro, c301: { main: door([416, 32], colour(null)) }, c341: { main: door([416, 32], colour("#0b7a4b")) }, c321: { main: door([416, 32], colour("#1257b8")) },
    y100: { main: door([264, 25], single("#ff8a1f")) },
    "krtc-siemens": { main: door([280, 32], (p, s, d) => { const e = s.page % 3; if (e === 0 && s.state === "run" && three(p, s, d, 4, 4, p.w - 8, 24, { c: "#ff8a1f" })) return; p.say(e === 2 && s.to.en ? [eng(s) + " " + s.to.en, s.to.en] : [word(s) + " " + s.to.zh], 4, 4, p.w - 8, 24, "#ff8a1f"); }) },
    "tmrt-green": { main: door([380, 36], (p, s, d) => {
      const tw = s.time ? 58 : 0, bw = 92, a = d > 0, bx = a ? p.w - bw - 4 : 4, x = a ? 6 + tw : bw + 10, w = p.w - tw - bw - 18, e = s.page % 4; if (tw) p.text(s.time, a ? 5 : p.w - 60, 6, 54, 24, GREEN);
      p.frame(bx, 5, bw, 26, GREEN); p.text(s.end.zh, bx + 4, 8, bw - 8, 20, GREEN); if (s.closing) return p.text("本列車將起動，請緊握扶手。", x, 5, w, 26, ORANGE);
      if (e < 2 && s.state === "run" && three(p, s, d, x, 5, w, 26, { arrow: GREEN, min: .55 })) return; p.text(e === 3 && s.to.en ? s.to.code + " " + s.to.en : word(s) + " " + s.to.zh, x, 5, w, 26, RED);
    }) },
    sanying: { lcd: door([340, 40], (p, s, d) => {
      const bw = 84, a = d > 0, bx = a ? p.w - bw - 5 : 5, x = a ? 6 : bw + 12, w = p.w - bw - 18, e = s.page % 2 && s.to.en; p.frame(bx, 6, bw, 28, CYAN); p.text(e ? s.end.en : s.end.zh, bx + 4, 9, bw - 8, 22, CYAN);
      if (e) return p.row([...(s.time ? [{ t: s.time, c: GREEN }] : []), { t: (s.at ? "This: " : "Next: ") + s.to.en, c: "#ff5a36" }], x, 6, w, 28, { gap: 10 }); if (s.state === "run" && three(p, s, d, x, 6, w, 28, { c: "#ff5a36", arrow: GREEN, flip: true })) return; p.text(word(s) + " " + s.to.zh, x, 6, w, 28, "#ff5a36");
    }) },
    "tymc-commuter": { main: door([300, 42], (p, s, d) => { const e = s.page % 2 === 0 && s.state === "run"; if (!(e && three(p, s, d, 5, 1, p.w - 10, 24, { c: "#ff5a36", arrow: GREEN, min: .55 }))) p.text(word(s) + " " + s.to.code + " " + s.to.zh, 5, 1, p.w - 10, 24, "#ff5a36"); p.text((s.at ? "This station: " : "Next station: ") + s.to.en, 5, 26, p.w - 10, 15, LIME, { min: .5 }); }), lcd: { u: [1000, 273], lcd: 1, draw: airport } },
    "tymc-express": { main: door([260, 25], (p, s) => p.say(s.page % 2 && s.to.en ? ["Next: " + s.to.en, s.to.en] : [word(s) + " " + s.to.code + " " + s.to.zh], 4, 1, p.w - 8, 23, "#ff5a36")), lcd: { u: [1000, 273], lcd: 1, draw: airport } },
    emu500: { main: door([256, 32], (p, s, d) => { for (const x of [7, p.w - 7]) lamp(p, x, 16, 4.6); const e = s.page % 4; if (e < 2 && s.state === "run" && three(p, s, d, 17, 4, p.w - 34, 24, { side: LIME })) return; p.row(e === 3 && s.to.en ? [{ t: s.at ? "This Stop:" : "Next Stop:", c: LIME }, { t: s.to.en, c: RED }] : [{ t: word(s), c: LIME }, { t: s.to.zh, c: RED }], 17, 4, p.w - 34, 24); }) },
    emu700: { main: door([330, 58], (p, s, d) => twin(p, s, d, { x: 26, w: p.w - 34, arrow: GREEN })) },
    emu800: { main: door([330, 58], (p, s, d) => { lamp(p, p.w - 9, 8, 4); if (s.page % 4 < 2) return twin(p, s, d, { w: p.w - 24, arrow: GREEN }); if (!(s.state === "run" && three(p, s, d, 6, 3, p.w - 24, 28, { side: GREEN, arrow: GREEN, min: .55 }))) p.row([{ t: word(s) + ":", c: GREEN }, { t: s.to.zh, c: RED }], 6, 3, p.w - 24, 28, { gap: 5 }); p.scroll(notice(s), 5, 33, p.w - 10, 23, ORANGE); }), lcd: HUNG },
    emu900: { main: door([330, 58], (p, s, d) => {
      p.rect(2, 2, 40, 54, "#1346b4"); p.text(NO, 4, 5, 36, 48, WHITE, { wt: 700 }); icon.toilet(p, p.w - 36, 12, 34, "#59b7ff"); const o = { x: 48, w: p.w - 90, name: WHITE, to: YELLOW, arrow: GREEN };
      if (opens(s, d) && s.page % 2) { p.text("本側開門", 48, 3, o.w, 30, GREEN); return p.text("Exit this side", 48, 36, o.w, 19, GREEN); } twin(p, s, d, o);
    }), lcd: HUNG },
    "danhai-lrt": { main: door([264, 28], (p, s) => p.say(s.page % 2 && s.to.en ? [(s.at ? "" : "Next: ") + s.to.en, s.to.en] : [(s.at ? "" : word(s) + " ") + s.to.zh], 5, 2, p.w - 10, 24, WHITE)), lcd: TRAM }
  };
  const NO = "2", stops = s => s.rest.slice(s.at ? 1 : 0, 9).map(v => v.zh + minute(v)).join("、"), lap = (s, n) => Math.floor(s.page / n) * n * 3;
  // 一片車廂號、一個圖示，貼在牌子兩邊的牆上
  const plate = draw => ({ u: [240, 240], lcd: 1, clear: 1, s: [.15, .15], draw: (p, s) => { p.rect(6, 6, 228, 228, "#3b4046", 26); draw(p, s); } });
  const beside = (planes, dx, dy = 0) => planes.map(p => ({ ...p, c: p.c.clone().addScaledVector(p.x, dx).addScaledVector(p.y, dy) }));
  const facing = (x, y, z, w, h) => ({ c: new T.Vector3(x, y, Math.abs(z)).setZ(z), x: new T.Vector3(1, 0, 0), y: new T.Vector3(0, 1, 0), w, h }), turned = (...a) => { const p = facing(...a); p.x.x = -1; return p; };
  CARS.emu3000 = { main: door([372, 50], (p, s) => {
    const e = s.page % 2 && s.to.en; p.rect(3, 4, 94, 42, WHITE); p.text("對號座", 6, 5, 88, 25, "#0c0e10", { wt: 700 }); p.text("RESERVED", 6, 30, 88, 14, "#0c0e10", { wt: 700 });
    if (s.time) p.text(s.time, p.w - 50, 4, 46, 17, WHITE, { al: "r" }); p.row(e ? [{ t: (s.at ? "This Stop" : "Next Stop") + ":", c: WHITE, s: .74 }, { t: s.to.en, c: WHITE }] : [{ t: word(s) + "：", c: WHITE }, { t: s.to.zh, c: WHITE }], 104, 9, p.w - 108 - (s.time ? 50 : 0), 34, { al: "l", gap: 4 });
  }, { s: [1.2, .161] }), extra: ({ planes }) => [{ s: plate((p, s) => p.text(NO, 20, 12, 200, 216, WHITE, { wt: 700, size: 1.1 })), planes: beside(planes, -.74) }, { s: plate((p, s) => icon.toilet(p, 38, 38, 164, WHITE)), planes: beside(planes, .74) }] };
  // 太魯閣號、DR3100：左邊大車廂號，右邊兩行
  const express = (up, low) => door([330, 60], (p, s) => { p.text(NO, 2, 1, 38, 58, RED, { wt: 700, size: 1.12 }); up(p, s, 44, 2, p.w - 48, 30); low(p, s, 44, 33, p.w - 48, 25); }, { s: [1.075, .196] });
  CARS.temu1000 = { main: express((p, s, x, y, w, h) => p.row([{ t: "往" + s.end.zh, c: ORANGE }, { t: word(s) + ":" + s.to.zh, c: GREEN }], x, y, w, h, { al: "l", gap: 14 }), (p, s, x, y, w, h) => { const L = lap(s, 6); s.page % 6 < 2 && s.to.en ? p.text((s.at ? "This Stop: " : "Next Stop: ") + s.to.en, x, y, w, h, ORANGE, { al: "l" }) : p.scroll("沿途停靠：" + stops(s), x, y, w, h, ORANGE, { since: L + 6 }); }) };
  CARS.dr3100 = { place: 1, extra: ({ ends }) => [{ s: express((p, s, x, y, w, h) => p.row([{ t: s.at ? "本站：" + s.to.zh : "往" + s.end.zh, c: RED }, ...(s.at ? s.next ? [{ t: "下一站:" + s.next.zh, c: GREEN }] : [] : [{ t: word(s) + ":" + s.to.zh, c: GREEN }])], x, y, w, h, { al: "l", gap: 14 }), (p, s, x, y, w, h) => { const v = s.at ? s.next || s.to : s.to; p.text("Next Stop : " + (v.en || v.zh), x, y, w, h, GREEN, { al: "l" }); }), planes: ends }] };
  // 推拉式自強號、莒光號：單行紅字跑馬，左邊另外一格車廂號與禁菸圖示
  CARS["pp-e1000"] = CARS["e200-chukuang"] = { main: door([330, 46], (p, s) => {
    p.text(NO, 3, 3, 34, 40, RED, { wt: 700, size: 1.1 }); icon.smoke(p, 40, 5, 36, RED); p.rect(80, 0, 3, 46, "#4a4f55"); const e = s.page % 6, x = 88, w = p.w - 92; if (e < 2 || !s.rest.length) return p.text(e === 1 && s.to.en ? (s.at ? "This Stop " : "Next Stop ") + s.to.en : word(s) + " " + s.to.zh, x, 4, w, 38, RED);
    p.scroll(`本列車${s.train ? s.train + "次" : ""}${s.type}開往${s.end.zh}，沿途停靠${stops(s)}。`, x, 4, w, 38, RED, { since: lap(s, 6) + 6, speed: 60 });
  }, { s: [1.075, .15] }) };
  CARS.blue = { main: { hide: 1 } };
  // 普悠瑪號：小小一片彩色面板
  CARS.temu2000 = { lcd: { u: [560, 236], lcd: 1, s: [.50, .2107], lift: .036, shell: [1.14, .222, .034, 0xe0dfd8, .012], draw: (p, s) => {
    const e = s.page % 3 === 2 && s.to.en; p.rect(0, 0, p.w, p.h, "#06080c"); p.rect(0, 0, p.w, 62, "#12307c"); p.text(NO, 8, 4, 60, 54, WHITE, { wt: 700 }); p.rect(74, 8, 3, 46, "#8aa4e0"); p.text(e ? "To " + s.end.en : "往" + s.end.zh, 88, 5, p.w - 168, 52, WHITE, { al: "l" }); icon.toilet(p, p.w - 60, 8, 46, WHITE);
    p.text(e ? (s.at ? "This Stop:" : "Next Stop:") : word(s) + ":", 16, 66, 300, 50, "#ff5148", { al: "l" }); p.text(s.time, p.w - 160, 66, 146, 50, "#4cf07a", { al: "r" }); p.text(e ? s.to.en : s.to.zh, 14, 112, p.w - 28, e ? 84 : 92, WHITE, { wt: 700, size: 1.08 }); if (!e) p.text(s.to.en, 14, 198, p.w - 28, 34, "#c9d6ea", { wt: 500 });
  } } };
  // 高鐵：左邊藍底車廂號，上排藍帶三格，下排黑底跑馬
  CARS["thsr-700t"] = { lcd: { u: [1200, 228], lcd: 1, draw: (p, s) => {
    p.rect(0, 0, p.w, p.h, "#05070b"); p.rect(0, 0, 176, p.h, "#0f56b3"); p.text("3", 10, 14, 156, 200, WHITE, { wt: 700, size: 1.1 }); p.rect(180, 0, p.w - 180, 104, "#1467c4");
    const cell = [["對號座", "Reserved"], ...(s.train ? [["本班列車 Train No.", s.train]] : []), ["終點站 Destination", s.end.zh + " " + s.end.en]], w = (p.w - 180) / (cell.length + .5); let x = 180; cell.forEach(([a, b], i) => { const W = i === cell.length - 1 ? p.w - x : w; if (i) p.rect(x, 12, 3, 80, "#8fc0f5"); p.text(a, x + 14, 6, W - 24, i ? 38 : 50, i ? "#d9ebff" : WHITE, { al: "l" }); p.text(b, x + 14, i ? 42 : 56, W - 24, i ? 58 : 42, WHITE, { al: "l", wt: i ? 700 : 500 }); x += W; });
    const e = s.page % 8, to = minute(s.to); if (e < 4) return e % 2 && s.to.en ? p.text((s.at ? "This station: " : "Next station: ") + s.to.en, 196, 112, p.w - 212, 108, WHITE) : p.text(word(s) + "  " + s.to.zh + (s.at ? "" : "  " + to.trim()), 196, 108, p.w - 212, 114, YELLOW, { wt: 700 });
    p.scroll(`停靠站：${stops(s)}　　The next station is ${s.to.en}.${s.end.arr ? ` The arrival time at ${s.end.en} is ${hhmm(s.end.arr)}.` : ""}`, 180, 108, p.w - 180, 116, YELLOW, { bg: "#05070b", since: lap(s, 8) + 12, speed: 190 });
  } } };
  // 文湖線：車端吊掛的白色外殼，裡面一行紅燈
  CARS.bt370 = CARS.val256 = { main: { u: [232, 27], s: [.98, .114], lift: .034, shell: [1.2, .19, .032, 0xeee9de, .03], draw: single(RED) } };
  // 高雄輕軌：車頂吊下來的圓角黑色面板，兩面都看得到
  CARS["klrt-urbos3"] = { main: { hide: 1 }, extra: () => [{ s: { u: [232, 32], lift: .03, shell: [1.0, .19, .029, 0x15171a, .05, .19], draw: (p, s) => p.say(s.page % 2 && s.to.en ? [(s.at ? "" : "Next Station ") + s.to.en, s.to.en] : [(s.at ? "" : word(s) + " ") + s.to.zh], 4, 4, p.w - 8, 24, AMBER) }, planes: [-3.3, 3.3].flatMap(z => [facing(0, 1.93, z, .92, .127), turned(0, 1.93, z, .92, .127)]) }] };
  CARS["ankeng-lrt"] = CARS["danhai-lrt"];

  // ───────────────────────── 掛上與拆下 ─────────────────────────
  const LEND = { emu600: "emu500", emu400: "emu500", shinkansen0: "thsr-700t" }, chosen = new URLSearchParams((window.frameElement?.src || "").split("?")[1]).get("body");
  const stock = () => window.trip23?.stock, id = () => stock()?.salon || (m => m && m === LEND[chosen] ? chosen : m)(window.core90?.trip?.fleet39?.id || window.ride?.state?.fleet39?.id);
  // 原本的牌子：同一張貼圖上的四邊形，貼圖第幾列就是哪一種
  function find(home, info) {
    const P = info?.panel63; if (!P?.atlas) return null; let mesh = null; home.traverse(o => { const c = o.material?.isMeshBasicMaterial && o.material.map?.image; if (!mesh && c?.getContext && c.width === P.atlas[0] && c.height === P.atlas[1] && o.geometry?.index) mesh = o; }); if (!mesh) return null;
    const A = mesh.geometry.attributes, N = P.atlas[1] / 256, v = i => new T.Vector3().fromBufferAttribute(A.position, i), out = [];
    for (let i = 0; i + 3 < A.position.count; i += 4) {
      const [a, b, c, d] = [0, 1, 2, 3].map(k => v(i + k)), x = b.clone().sub(a), y = a.clone().sub(c), row = Math.floor((1 - (A.uv.getY(i) + A.uv.getY(i + 2)) / 2) * N);
      out.push({ type: P.types[row], c: a.add(b).add(c).add(d).multiplyScalar(.25), x: x.clone().normalize(), y: y.clone().normalize(), w: x.length(), h: y.length(), at: i });
    }
    return { mesh, planes: out };
  }
  // 同一種牌子併成一個網格；每一面可以取牌面上的一塊（跑馬燈那一段）
  function sheet(planes, size, lift, part) {
    const n = planes.length, P = new Float32Array(n * 12), U = new Float32Array(n * 8), I = []; planes.forEach((p, q) => {
      const z = p.x.clone().cross(p.y), [w, h] = size || [p.w, p.h], [u0, v0, u1, v1] = part || [0, 0, 1, 1];
      [[u0, v0], [u1, v0], [u0, v1], [u1, v1]].forEach(([u, v], k) => { const o = p.c.clone().addScaledVector(p.x, (u - .5) * w).addScaledVector(p.y, (.5 - v) * h).addScaledVector(z, lift); o.toArray(P, (q * 4 + k) * 3); U[(q * 4 + k) * 2] = k & 1; U[(q * 4 + k) * 2 + 1] = k < 2 ? 1 : 0; }); I.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4 + 2, q * 4 + 3, q * 4 + 1);
    });
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(P, 3)); g.setAttribute("uv", new T.BufferAttribute(U, 2)); g.setIndex(I); return g;
  }
  const texture = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = tier === "fine" ? 8 : 4; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; return t; };
  class Board {
    constructor(spec, planes, d, group) { this.spec = spec; this.planes = planes; this.d = d; this.group = group; this.size = spec.s; this.lift = spec.lift ?? .0015; const [w, h] = spec.u; this.pad = new Pad(w, h, !spec.lcd, spec.lcd ? { fine: 1.5, standard: 1 }[tier] || .75 : K); this.tex = null; this.runs = new Map(); }
    // 外殼：圓角的一塊，貼在牌面後面。原本的外框比較大的，就用它蓋過去。
    shell([w, h, d, hex, r, rod]) {
      const s = new T.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.absarc(a - r, -b + r, r, -Math.PI / 2, 0); s.lineTo(a, b - r); s.absarc(a - r, b - r, r, 0, Math.PI / 2); s.lineTo(-a + r, b); s.absarc(-a + r, b - r, r, Math.PI / 2, Math.PI); s.lineTo(-a, -b + r); s.absarc(-a + r, -b + r, r, Math.PI, Math.PI * 1.5);
      const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }), m = new T.MeshLambertMaterial({ color: hex }), lift = this.spec.lift - .0015;
      this.box = this.planes.map(p => { const o = new T.Mesh(g, m), z = p.x.clone().cross(p.y); o.matrixAutoUpdate = false; o.matrix.makeBasis(p.x, p.y, z).setPosition(p.c.clone().addScaledVector(z, lift - d)); this.group.add(o); o.updateMatrixWorld(true); return o; });
      if (rod) for (const p of this.planes) for (const x of [-.3, .3]) { const o = new T.Mesh(new T.BoxGeometry(.03, rod, .03), m); o.position.copy(p.c).addScaledVector(p.x, x).addScaledVector(p.y, h / 2 + rod / 2 - .01); this.group.add(o); o.updateMatrixWorld(true); this.box.push(o); } // 吊桿
    }
    mesh(g, map, o) { const m = new T.Mesh(g, new T.MeshBasicMaterial({ map, toneMapped: false, fog: false, ...o })); m.name = "到站顯示器"; m.matrixAutoUpdate = false; this.group.add(m); m.updateMatrixWorld(true); return m; }
    paint(s) {
      const p = this.pad; p.clear(); this.spec.draw(p, s, this.d); const c = p.finish(); if (!this.tex) { this.tex = texture(c); this.face = this.mesh(sheet(this.planes, this.size, this.lift), this.tex, { transparent: !!this.spec.clear }); if (this.spec.shell) this.shell(this.spec.shell); } this.tex.needsUpdate = true;
      for (const r of this.runs.values()) r.m.visible = false; const [W, H] = this.spec.u;
      for (const q of p.runs) {
        const key = [q.x, q.y, q.w, q.h].join(); let r = this.runs.get(key); if (!r) { r = { m: this.mesh(sheet(this.planes, this.size, this.lift + .0015, [q.x / W, q.y / H, (q.x + q.w) / W, (q.y + q.h) / H]), null), key: null }; this.runs.set(key, r); }
        const id = q.s + q.c; if (r.id !== id) {
          const nat = Math.ceil(wide(q.s, q.h * (p.dot ? 1.04 : .8), q.wt)), w = Math.round(Math.max(nat + q.w * .55, q.w)); let k = p.k; while (w * k > MAXW) k = p.dot ? k - 1 : k * .8; if (k < 1) k = MAXW / w;
          const strip = new Pad(w, q.h, p.dot && k >= 2, k); strip.clear(); if (!p.dot || k < 2) strip.rect(0, 0, w, q.h, q.bg || "#0a0d12"); strip.text(q.s, 0, 0, nat + 2, q.h, q.c, { al: "l", wt: q.wt }); r.tex?.dispose(); r.tex = texture(strip.finish()); r.tex.wrapS = T.RepeatWrapping; r.tex.repeat.x = q.w / w; r.m.material.map = r.tex; r.m.material.needsUpdate = true; r.w = w; r.id = id;
        }
        r.q = q; r.m.visible = true;
      }
      S.paints++;
    }
    tick(t) { for (const r of this.runs.values()) if (r.m.visible) r.tex.offset.x = (((Math.floor((t - r.q.since) * r.q.speed) / r.w) % 1) + 1) % 1; }
    drop() { for (const o of this.box || []) { this.group.remove(o); o.geometry.dispose(); o.material.dispose(); } this.group.remove(this.face); this.face?.geometry.dispose(); this.face?.material.dispose(); this.tex?.dispose(); for (const r of this.runs.values()) { this.group.remove(r.m); r.m.geometry.dispose(); r.m.material.dispose(); r.tex?.dispose(); } }
  }
  // 沒有牌子的端牆：從走道往前後各量一次，貼在門上方
  function walls(host, home) {
    const L = [], rc = new T.Raycaster(), out = []; rc.camera = window.mm2gl.cab.cam; host.updateWorldMatrix(true, true); host.traverse(o => { if (o.isMesh && o.visible && !o.isInstancedMesh && !o.isSkinnedMesh && !o.material.transparent) L.push(o); });
    for (const d of [-1, 1]) { let z = null; for (const x of [-.3, 0, .3]) { rc.set(new T.Vector3(x, .587, -7).applyMatrix4(host.matrixWorld), new T.Vector3(0, 0, d).transformDirection(host.matrixWorld)); const h = rc.intersectObjects(L, false)[0]; if (h) { const p = host.worldToLocal(h.point.clone()).z; z = z == null ? p : d < 0 ? Math.max(z, p) : Math.min(z, p); } } if (z != null) out.push((d < 0 ? facing : turned)(0, .587, z - d * .004, 1.075, .196)); } return out;
  }
  function mount(sc, home) {
    const trip = window.core90?.trip, info = trip?.salonInfo39, car = id(), spec = CARS[car]; if (!spec) return null; const got = find(home, info), mesh = got?.mesh, planes = got?.planes || [], host = mesh?.parent || spec.place && window.RideSalon?.rig?.main.parent; if (!host || !inside(host, home)) return null;
    const group = new T.Group(), used = new Set(), sets = new Map(), boards = []; group.name = "到站顯示器"; if (mesh) { group.position.copy(mesh.position); group.quaternion.copy(mesh.quaternion); group.scale.copy(mesh.scale); }
    const ends = spec.place ? walls(host, home) : null; host.add(group); group.updateMatrixWorld(true); rig = { sc, home, mesh, host, info, car, group, boards, key: "", index: mesh?.geometry.index, visible: mesh?.visible, last: null };
    for (const p of planes) { const type = p.type === "reverse" ? "main" : p.type, s = spec[type]; if (!s) continue; used.add(p.at); if (s.hide) continue; const d = p.x.z < -.7 ? 1 : p.x.z > .7 ? -1 : 0, k = type + d; if (!sets.has(k)) sets.set(k, { s, d, L: [] }); sets.get(k).L.push(p); }
    for (const { s, d, L } of sets.values()) boards.push(new Board(s, L, d, group)); for (const x of spec.extra?.({ planes, ends }) || []) if (x.planes.length) boards.push(new Board(x.s, x.planes, 0, group));
    if (mesh) if (used.size === planes.length) mesh.visible = false; else { const I = []; for (const p of planes) if (!used.has(p.at)) for (let i = 0, a = rig.index.array; i < a.length; i += 3) if (a[i] >= p.at && a[i] < p.at + 4) I.push(a[i], a[i + 1], a[i + 2]); mesh.geometry.index = new T.BufferAttribute(new Uint16Array(I), 1); }
    if (info?.update43) { const own = rig.own = info.update43; info.update43 = (f, t, open) => { if (rig?.info === info) rig.last = [t, open || 0]; if (!mesh || rig?.mesh !== mesh || mesh.visible) own(f, t, open); }; } S.id = car; return rig;
  }
  function leave() { if (!rig) return; const r = rig; rig = null; if (r.own) r.info.update43 = r.own; if (r.mesh) { r.mesh.visible = r.visible; r.mesh.geometry.index = r.index; } for (const b of r.boards) b.drop(); r.group.removeFromParent(); }
  const inside = (o, home) => { for (; o; o = o.parent) if (o === home) return true; return false; };
  // 等發車時列車的時間是停住的，牌子照樣換頁、跑馬；按了暫停才跟著停
  let held = null;
  function rest(trip, t) {
    const now = performance.now(), h = held, same = h && h.id === trip.id && h.t === t, run = window.RideSeat || window.core90.playing;
    held = { id: trip.id, t, now, s: !h || h.id !== trip.id || t >= 0 && t < trip.duration ? 0 : same && run ? h.s + Math.min(now - h.now, 500) / 1000 : h.s }; return held.s;
  }
  function frame(sc) {
    const home = sc.children.filter(o => o.isGroup)[2], trip = window.core90?.trip; if (rig && (rig.sc !== sc || rig.car !== id() || rig.info !== trip?.salonInfo39 || !inside(rig.host, home))) leave(); if (!home?.visible || !trip) return; if (!rig) { if (lost !== home) { lost = home; miss = 0; } if (++miss > 90 && miss % 30 || !mount(sc, home)) return; } // 找不到牌子的車廂不必每格都找
    const t = rig.last ? rig.last[0] : window.core90.t, open = rig.last ? rig.last[1] : trip.clock(t).door || 0, s = read(trip, t, open, rest(trip, t)), key = [s.id, s.state, s.to.raw, s.page % 24, s.open, s.closing, s.time, s.train, s.end.zh].join();
    if (key !== rig.key) { rig.key = key; for (const b of rig.boards) b.paint(s); S.text = rig.boards.map(b => b.pad.words.join(" ")); S.now = s; } for (const b of rig.boards) b.tick(s.sec);
  }

  // ───────────────────────── 掛鉤 ─────────────────────────
  function quit(e) { S.error = String(e?.stack || e); console.error("[到站顯示器] 停用：" + S.error); try { leave(); } catch {} }
  const run = sc => { if (S.on && !S.error && T && EN) try { frame(sc); } catch (e) { quit(e); } }, known = new WeakSet();
  // mm2-hook 每次畫車廂前都會叫這裡，牌子就在這時更新。第一格另外接在客室模組後面再跑一次：DR3100 要等端牆蓋好才量得到掛的位置
  function meet(sc) {
    if (!S.on || S.error) return; run(sc); if (known.has(sc)) return; known.add(sc);
    const ds = Object.getOwnPropertyDescriptor(sc, "onBeforeRender"), prev = ds?.get ? ds.get.call(sc) : sc.onBeforeRender, f = function (...a) { const v = prev?.apply(this, a); run(sc); return v; };
    if (ds?.get) Object.defineProperty(sc, "onBeforeRender", { configurable: true, get: () => f, set: ds.set }); else sc.onBeforeRender = f;
  }
  const ready = Promise.all([import(new URL("three.js", document.baseURI).href), import(new URL("names-en.mjs", here).href)]).then(([m, n]) => { T = m; EN = n.NAMES; }).catch(e => { S.on = false; S.error = String(e); });
  window.RideBoards = { v: 1, state: S, ready, meet, early: run, leave, CARS, get rig() { return rig; }, stop() { S.on = false; leave(); } };
})();
