import { strongStem } from "../../train-displays/weight.js";
import dots from "./dots.json" with {type:"json"};
const faces = {
  rk1: [1600, 416],
  "xbt-shell": [1280, 720],
  "xia-shell": [1880, 292],
  bl: [1248, 232],
  o: [1600, 416],
  r: [1792, 504],
  g: [1792, 504],
  "bl-single": [1248, 136],
  br: [2e3, 206],
  tmrt: [2e3, 206],
  circular: [2e3, 264],
  "krtc-r": [2e3, 264],
  "krtc-o": [2e3, 264],
  xia: [1880, 292],
  xbt: [1880, 342],
  sanying: [1840, 356],
  klrt: [1840, 356],
  tymetro: [1280, 720],
  danhai: [1680, 402],
  ankeng: [1680, 402],
  "tra-wanhua": [1816, 602],
  "tra-song-led": [1960, 496],
  "tra-tc": [2088, 588],
  "tra-wuri": [1788, 620],
  "tra-newwuri": [1788, 620],
  "tra-ban": [1788, 620],
  "hsr-tn": [1632, 730],
  "tra-white": [1496, 512],
  "tra-shell": [1496, 512],
  "tra-blue": [1496, 886],
  "tra-chang": [1788, 620],
  "tra-yuan": [1788, 620],
  "tra-dou": [1788, 620],
  "tra-lcd": [1536, 672],
  "tra-time": [1496, 512],
  "tra-dest": [1496, 512],
  "hsr-main": [1728, 1040],
  "tra-north": [1776, 1e3],
  "tra-window": [1788, 620],
  "tra-bao": [1788, 620],
  "tra-lower": [1788, 620],
  "tra-bai": [1788, 620],
  "tra-shan": [1788, 620],
  "tra-song": [1920, 760],
  "tra-legacy": [1712, 810],
  "tra-gushan": [1320, 420],
  "tra-local": [1120, 536],
  "tra-new": [1860, 596],
  "tra-big": [1860, 596],
  "hsr-old": [1668, 636],
  "hsr-n": [1668, 636],
  "hsr-wide": [2920, 554]
};
const aliases = { daan: "o", "r-old": "bl", "g-old": "bl", bl06: "bl-single", bl11: "bl-single" };
const key = (id) => Object.hasOwn(aliases, id) ? aliases[id] : id;
export function size(kind) {
  const id = key(kind);
  return Object.hasOwn(faces, id) ? faces[id].slice() : null;
}
const amber = "#ffda81", mint = "#63ff93", red = "#ff604c", orange = "#ff9f48", lime = "#bbef62";
const white = "#f7fafc", black = "#11141a";
const str = (value) => value == null ? "" : String(value).trim().normalize("NFC");
const pad = (n) => String(n).padStart(2, "0");
const hasSeconds = (r) => Number.isFinite(r.seconds) && r.seconds >= 0;
const countdown = (r) => hasSeconds(r) ? pad(Math.floor(Math.ceil(r.seconds) / 60)) + ":" + pad(Math.ceil(r.seconds) % 60) : "";
const minutes = (r) => hasSeconds(r) && r.seconds > 0 ? String(Math.ceil(r.seconds / 60)) : "";
const down133 = (r) => hasSeconds(r) && r.seconds >= 60 ? String(Math.floor(r.seconds / 60)) : "";
const hour12 = (value) => {
  const m = /^(\d{1,2}):(\d\d)$/.exec(str(value));
  return m ? (+m[1] % 12 || 12) + ":" + m[2] + (+m[1] % 24 < 12 ? " AM" : " PM") : "";
};
const stationName = (r, english) => str(english ? r.en : r.dest);
const direction = (r, en) => stationName(r, en) ? (en ? "To " : "往") + stationName(r, en) : "";
function status(r, en) {
  if (r.state === "將進") return en ? "Train arriving" : "列車將進站";
  if (r.state === "將離" || r.state === "離站") return en ? "Train departing" : "列車將離站";
  return "";
}
function title(r, en) {
  const note = status(r, en);
  if (note) return note;
  const dir = direction(r, en), min = minutes(r);
  return dir + (min ? (dir ? en ? " " : "：" : "") + (en ? min + " min" : "約" + min + "分鐘") : "");
}
const advance = (c) => c.charCodeAt(0) < 128 ? 14 : 24;
const cells = /* @__PURE__ */ new Map();
function glyph(c, heavy) {
  const key2 = heavy ? "bold" + c : c;
  if (cells.has(key2)) return cells.get(key2);
  const raw = atob(dots[c]), w = advance(c), pts = [];
  const extra = heavy && w === 24 ? strongStem(raw) : null;
  for (let i = 0; i < 24 * w; i++) if (extra ? extra[i] : raw.charCodeAt(i >> 3) & 1 << (i & 7)) pts.push(i % w + 0.074, Math.floor(i / w) + 0.074);
  cells.set(key2, pts);
  return pts;
}
const width = (s) => Array.from(s).reduce((n, c) => n + advance(c), 0);
function layout(g, w, h, frame) {
  function rect(x, y, a, b, color = black) {
    g.fillStyle = color;
    g.fillRect(x, y, a, b);
  }
  function circle(x, y, r, color) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, 2 * Math.PI);
    g.fill();
  }
  function text(value, x, y, n, color = white, span = 800, weight = 600) {
    const s = str(value);
    if (!s) return;
    g.font = weight + " " + n + 'px "PingFang TC",system-ui,sans-serif';
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    const m = g.measureText(s), l = m.actualBoundingBoxLeft ?? 0, r = m.actualBoundingBoxRight ?? m.width;
    const a = m.actualBoundingBoxAscent ?? n * 0.8, d = m.actualBoundingBoxDescent ?? n * 0.2;
    const factor = Math.min(1, span / Math.max(l + r, m.width, 1), n / Math.max(a + d, 1));
    g.save();
    g.translate(x, y);
    g.scale(factor, factor);
    g.fillStyle = color;
    g.fillText(s, (l - r) / 2, (a - d) / 2);
    g.restore();
  }
  function led(value, x, y, n, color, span, scroll = false, heavy = false) {
    const s = str(value);
    if (!s) return;
    if (Array.from(s).some((c) => !dots[c])) return text(s, x, y, n, color, span);
    const len = width(s), step = n / 24;
    const moving = scroll && Number.isFinite(frame.shift) && len * step > span;
    const zoom = moving ? step : Math.min(step, span / len);
    let offset = -len * 0.5;
    g.save();
    if (moving) {
      g.beginPath();
      g.rect(x - span / 2, y - n / 2, span, n);
      g.clip();
      frame.band = [x - span / 2, y - n / 2, x + span / 2, y + n / 2];
      offset = -span / (2 * zoom) - Math.min(Math.max(Math.round(frame.shift), 0), len - span / zoom);
    }
    g.translate(x, y);
    g.scale(zoom, zoom);
    g.fillStyle = color;
    const bound = span * 0.5 / zoom;
    for (const c of s) {
      if (offset >= bound) break;
      if (offset + advance(c) > -bound) {
        const pts = glyph(c, heavy);
        for (let i = 0; i < pts.length; i += 2) g.fillRect(offset + pts[i], pts[i + 1] - 12, 0.852, 0.852);
      }
      offset += advance(c);
    }
    g.restore();
  }
  rect(0, 0, w, h);
  // 倒數每秒跳一次：記下它佔的範圍，外面就能只重畫這一塊
  const tick = (x0, y0, x1, y1) => frame.band = [x0, y0, x1, y1];
  return { rect, circle, led, text, tick, g };
}
function stops(r, f, n) {
  const list = Array.isArray(r.stations) ? r.stations : [];
  const entries = list.map((entry, i) => {
    const v = typeof entry === "object" && entry ? entry : { name: entry };
    return { name: str(v.name), en: str(v.en ?? r.stationEn?.[i]), code: str(v.code ?? r.stationCodes?.[i]) };
  });
  if (!entries.length && f.station) entries.push({ name: str(f.station), code: str(f.code) });
  return [...Array(n).fill({}), ...entries].slice(-n);
}
// 往下一站的三角：自己畫，▶ 字元在手機上會變成彩色表情圖
function arrow151(g, x, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x - 6, 144.5);
  g.lineTo(x + 6, 151);
  g.lineTo(x - 6, 157.5);
  g.fill();
}
function arrow(g, x, active) {
  g.fillStyle = "#ff6652";
  for (let j = -7; j <= 7; j++) {
    const w = 7 - Math.abs(j);
    for (let i = 0; i <= w; i++) if (active || !i || !w || i === w) g.fillRect(x + 11 + i, 42 + j, 0.86, 0.86);
    if (Math.abs(j) <= 2) {
      for (let i = 0; i < 11; i++) if (active || !i || Math.abs(j) === 2) g.fillRect(x + i, 42 + j, 0.86, 0.86);
    }
    if (active) for (const dx of [22, 26]) g.fillRect(x + dx - Math.abs(j), 42 + j, 0.86, 0.86);
  }
}
function metro(p, id, f, r, en, kind) {
  const { rect, led, circle, text, tick, g } = p;
  const titleY = title(r, en);
  if (id === "bl" || id === "bl-single") {
    const single = id === "bl-single", warm = single && (kind === "bl06" || f.code === "BL06");
    rect(0, 0, 312, single ? 34 : 58, "#121114");
    led(titleY, 113, single ? 17 : 14, 24, single ? warm ? "#ffce65" : "#ff7846" : amber, 220, true);
    led(f.clock, 275, single ? 17 : 14, 24, single ? warm ? "#79f297" : "#ffa458" : mint, 70);
    if (single) return;
    const [a, b] = stops(r, f, 3);
    led(a.name, 45.5, 42, 24, amber, 85);
    led(b.name, 161, 42, 24, amber, 82);
    if (a.name) arrow(g, 90, r.track === 2);
    if (b.name) arrow(g, 204, r.track === 1);
    g.lineWidth = 1.15;
    g.strokeStyle = amber;
    g.strokeRect(234, 29, 75, 26);
    led("本", 253, 42, 24, amber, 24);
    led("站", 291, 42, 24, amber, 24);
  } else if (id === "o") {
    if (kind === "daan") led(titleY, 400, 54, 80, "#ff514b", 772, true);
    else {
      led(titleY, 300, 54, 65, "#ff9938", 570, true);
      led(f.clock, 708, 53, 52, lime, 168);
    }
    rect(0, 108, 800, 100, "#dee1dc");
    const route = stops(r, f, 5), wide = kind === "daan" && !f.branches?.length;
    for (let i = 0; i < 5; i++) {
      const x = wide ? 81 + i * 159 : 66 + i * 142, q = route[i], here = i === 4;
      if (!q.name) continue;
      text(here ? "本站" : q.name, x, 143, 23, here ? "#bc3a27" : black, 94);
      text(here ? "This Station" : q.en, x, 179, 12, black, 97);
      if (!here) arrow151(g, x + (wide ? 79 : 71), r.track === 4 - i ? "#b16e0e" : "#638829");
    }
    for (const [i, t] of (Array.isArray(f.branches) ? f.branches : []).slice(0, 2).entries()) {
      if (!str(t)) continue;
      circle(701, 136 + i * 44, 10, i ? "#529340" : "#eca523");
      text(t, 749, 136 + i * 44, 19, black, 72);
    }
  } else if (id === "r" || id === "g") {
    const band = id === "r" ? "#cf2442" : "#048c6e";
    rect(0, 0, 896, 252, "#10131e");
    rect(13, 10, 218, 65, band);
    text(hour12(f.clock), 122, 43, 44, white, 202);
    if (id === "r") {
      const route = stops(r, f, 5).reverse();
      rect(88, 133, 728, 6, band);
      for (let i = 0; i < 5; i++) {
        const x = 88 + 182 * i, q = route[i];
        circle(x, 136, 13, white);
        circle(x, 136, 7, band);
        if (!q.name) continue;
        text(i === 0 ? "本站" : [q.code, q.name].filter(Boolean).join(" "), x, 183, 24, white, 150);
        text(i === 0 ? "This Station" : q.en, x, 216, 15, white, 150);
      }
      if (Number.isFinite(r.track) && (r.track > 0 || ["停靠", "將離"].includes(r.state))) {
        const x = 88 + Math.min(4, Math.max(0, r.location ?? r.track)) * 182;
        x > 270 ? tick(0, 84, 896, 122) : tick(0, 84, 404, 122);
        rect(x - 31, 88, 63, 28, "#49caaa");
        rect(x - 24, 93, 20, 12, black);
        rect(x + 4, 93, 20, 12, black);
        circle(x - 19, 116, 4, white);
        circle(x + 19, 116, 4, white);
        text(countdown(r), x + (x < 782 ? 84 : -84), 102, 24, white, 90);
      } else {
        tick(265, 20, 465, 68);
        text(countdown(r), 365, 44, 42, white, 196);
      }
    } else {
      text(direction(r, false), 103, 154, 43, white, 183);
      text(direction(r, true), 103, 203, 21, white, 183);
      tick(240, 116, 456, 196);
      text(countdown(r), 348, 156, 75, white, 211);
      for (let i = 0; i < 6; i++) {
        rect(472 + i * 68, 110, 59, 46, "#1e2230");
        text(i + 1, 502 + i * 68, 186, 24, white, 54);
      }
    }
  } else if (id === "br") {
    if (en && f.rows?.length) led("Next", 885, 54, 70, red, 195);
  } else if (id === "circular") {
    const m = /^([12一二①②])(?:月台)?$/.exec(str(r.platform || f.platform));
    const number = m ? "1一①".includes(m[1]) ? "1" : "2" : "";
    if (number) {
      circle(60, 65, 42, mint);
      circle(60, 65, 35, black);
      led(number, 60, 66, 50, mint, 58);
    }
    led(f.clock, 883, 66, 65, mint, 215);
  } else if (id === "tmrt") {
    const min = minutes(r);
    const msg = status(r, en) || (min ? en ? "About " + min + " Minute(s)." : "約" + min + "分鐘" : direction(r, en));
    led(msg, 376, 51, 71, "#ffbf68", 729, true);
    led(f.clock, 886, 51, 64, mint, 204);
  } else if (id === "krtc-r" || id === "krtc-o") {
    const min = minutes(r);
    if (id === "krtc-r" && en && r.en && !status(r, true)) {
      led("Next train to " + r.en, 375, 38, 45, "#ff8351", 720, true);
      if (min) led("Will arrive in " + min + " min.", 375, 94, 45, "#ff8351", 720);
    } else if (id === "krtc-r") {
      const msg = status(r, en) || (en ? "" : (r.dest ? "下班車往" + r.dest : "") + (min ? " " + min + " 分鐘" : ""));
      led(msg, 375, 66, 81, red, 720, true);
    }
    led(f.clock, 888, 66, 62, lime, 198);
  } else if (id === "rk1") {
    rect(0, 0, 800, 208, "#10151c");
    text("目的地", 234, 27, 24, white, 410);
    text("Destination", 234, 55, 18, white, 410);
    text("候車時間", 635, 27, 24, white, 285);
    text("Waiting time", 635, 55, 18, white, 285);
    text(r.dest, 234, 111, 53, white, 422);
    text(r.en, 234, 169, 26, white, 422);
    tick(493, 98, 777, 166);
    text(countdown(r), 635, 132, 62, white, 280);
  } else if (id === "xbt-shell") {
    rect(0, 0, 640, 360, "#0b0e11");
    rect(0, 0, 165, 360, "#101418");
  } else if (id === "xia-shell") {
    rect(0, 0, 940, 146, "#0b0d10");
  } else if (id === "xia") {
    led(f.clock, 803, 72, 74, "#ffdb78", 252);
  } else if (id === "xbt") {
    led(f.clock, 816, 43, 66, mint, 222);
    led(direction(r, false), 342, 127, 76, "#ffbf68", 642);
    tick(703, 92, 929, 162);
    led(f.minutes133 ? down133(r) ? down133(r) + " 分" : hasSeconds(r) ? "進站中" : "" : countdown(r), 816, 127, 66, "#ffbf68", 222);
  } else if (id === "tymetro") {
    rect(0, 0, 640, 317, "#1a1e2b");
    for (let i = 0; i < 2; i++) {
      const v = f.rows?.[i] ?? {}, y = i * 158;
      rect(0, y, 170, 157, "#40415b");
      if (v.type) rect(6, y + 8, 158, 40, /普通/.test(v.type) ? "#087fb8" : /直達/.test(v.type) ? "#8154a3" : "#40415b");
      text(v.type, 84, y + 28, 22, white, 145);
      text(v.dest, 84, y + 76, 26, white, 152);
      text(v.time, 84, y + 121, 36, white, 151);
    }
    text(f.clock, 54, 337, 30, white, 98);
  }
}
function light({ rect, text, led, tick }, id, f, r) {
  if (id === "sanying") {
    led(direction(r, false), 293, 47, 77, lime, 553);
    tick(634, 8, 908, 86);
    led(countdown(r), 771, 47, 74, lime, 269);
  } else if (id === "klrt") {
    rect(5, 5, 910, 80, "#141719");
    rect(5, 93, 910, 80, "#181516");
    if (f.face133 && !f.rows?.length) led("營運時間外", 460, 45, 58, orange, 860);
    if (f.face133) for (let i = 0; i < 2; i++) {
      const v = f.rows?.[i];
      if (!v) continue;
      const r2 = v.route133;
      led(r2 ? (r2.dir === 1 ? "順行" : "逆行") + "　經" + r2.via.join("·") : direction(v, false), 330, 45 + i * 88, 58, orange, 620);
      led(down133(v) ? down133(v) + " 分" : hasSeconds(v) || v.seconds === null ? "進站中" : "", 785, 45 + i * 88, 58, orange, 220);
    }
  } else {
    rect(0, 0, 558, 201, "#e1edf7");
    rect(559, 0, 281, 201, "#263140");
    for (let i = 0; i < 2; i++) {
      const v = f.rows?.[i] ?? {};
      text(v.dest, 169, 45 + i * 67, 32, "#214669", 313);
      text(v.time, 459, 45 + i * 67, 34, "#244963", 172);
    }
    rect(20, 152, 510, 2, "#99b1c5");
  }
}
function banner(p, id, f, r, rows, platform) {
  const { rect, text, led } = p;
  if (id === "tra-song-led") {
    rect(0, 0, 980, 248, "#20191b");
    const cols = [132, 390, 625, 847];
    for (const [i, label] of ["開車時間", "開往", "車種", "備註"].entries()) {
      text(label, cols[i], 23, 30, "#cdc7bb", 194);
      text(["DEP. TIME", "DESTINATION", "TYPE", "REMARKS"][i], cols[i], 53, 15, "#c7c0b3", 190);
    }
    rect(10, 70, 960, 83, "#100e0f");
    rect(10, 159, 960, 79, "#100e0f");
    led(r.time, 132, 111, 75, red, 209);
    led(r.dest, 390, 111, 72, lime, 207);
    led(r.type, 625, 111, 65, red, 184);
    if (f.english && r.en) {
      led(r.time, 125, 199, 62, red, 210);
      led(r.no, 339, 199, 54, red, 168);
      led(r.en, 675, 199, 56, red, 466);
    }
  } else if (id === "tra-wanhua") {
    const en = !!f.english;
    rect(0, 0, 908, 301, "#18171d");
    rect(0, 0, 779, 61, "#394882");
    rect(0, 132, 779, 77, "#625d69");
    rect(779, 0, 129, 301, "#628cba");
    const cols = [94, 282, 467, 662];
    for (const [j, l] of (en ? ["No.", "Dest.", "Dept.", "Remark"] : ["車次", "開往", "時間", "備註"]).entries())
      text(l, cols[j], 31, 36, white, 162);
    for (const [j, v] of rows.slice(0, 2).entries()) {
      const y = 96 + j * 74;
      text(v.no, 94, y, 44, white, 148);
      text(en && v.en ? v.en : v.dest, 282, y, 45, "#fac0fc", 165);
      text(v.time, 467, y, 44, white, 149);
    }
    text(platform, 843, 103, 62, white, 117);
    text(en ? "Plat." : "月台", 843, 171, 35, white, 116);
    text(f.clock, 843, 265, 32, white, 112);
  } else if (id === "tra-tc") {
    rect(0, 0, 1044, 294, "#deddd4");
    const cols = [73, 231, 375, 509, 648, 760, 869];
    const widths = [103, 151, 95, 125, 96, 69, 105];
    const labels = ["車次", "開往", "經由", "車種", "時間", "月台", "備註"];
    for (const [j, name] of labels.entries()) {
      text(name, cols[j], 20, 26, black, widths[j]);
      text(["Train No.", "Destination", "Via", "Train Type", "Dep. Time", "Plat.", "Remarks"][j], cols[j], 44, 15, black, widths[j]);
    }
    for (let j = 0; j < 3; j++) rect(10, 57 + j * 80, 915, 64, "#2b2828");
    for (const [j, v] of rows.slice(0, 2).entries()) {
      const y = 89 + j * 80;
      led(v.no, 73, y, 47, mint, 103);
      led(f.english && v.en ? v.en : v.dest, 231, y, 50, "#ffdead", 151);
      led(v.type, 509, y, 48, red, 125);
      led(v.time, 648, y, 46, mint, 96);
      led(platform, 760, y, 44, red, 69);
    }
    text(platform, 985, 55, 54, black, 97);
    text("月台", 983, 110, 30, black, 102);
    text("Plat.", 983, 145, 24, black, 103);
    rect(931, 218, 106, 63, "#2a1b1c");
    led(f.clock, 984, 249, 41, red, 99);
  }
}
const windowKinds = ["tra-chang", "tra-yuan", "tra-dou", "tra-wuri", "tra-newwuri", "tra-ban", "tra-window", "tra-bao", "tra-lower", "tra-bai", "tra-shan"];
const railNo = (no) => str(no).replace(/^0+(?=\d)/, "");
function railWindow(p, id, f, rows, platform) {
  const { rect, led, text } = p, ink = "#171619";
  const lower = ["tra-chang", "tra-dou", "tra-lower", "tra-ban", "tra-newwuri"].includes(id), broken = id === "tra-bai", noClock = ["tra-shan", "tra-wuri"].includes(id);
  const right = ["tra-yuan", "tra-wuri", "tra-newwuri"].includes(id) || id === "tra-bao" && platform === "1B";
  const x = right ? 12 : 175, side = right ? 808 : 86;
  rect(0, 0, 894, 310, "#e5e3d8");
  text(platform, side, 68, 70, ink, 135);
  text("月台", side, 127, 40, ink, 132);
  text("Plat.", side, 166, 30, ink, 134);
  if (!noClock) {
    text("現在時刻", side, 203, 19, ink, 127);
    text("Clock", side, 226, 18, ink, 130);
    rect(side - 70, 243, 140, 55, "#29161c");
    led(f.clock, side, 270, 44, lower && !["tra-chang", "tra-dou"].includes(id) ? "#ff955a" : "#ff524f", 131);
  }
  const cols = [78, 270, 480, 632], spans = [124, 195, 133, 107];
  for (const [j, name] of ["車次", "開往", "時間", "備註"].entries()) {
    text(name, x + cols[j], 19, 30, ink, spans[j]);
    text(["Train NO.", "Destination", "Dep. Time", "Remarks"][j], x + cols[j], 48, 20, ink, spans[j]);
  }
  for (let j = 0; j < 3; j++) rect(x, 65 + j * 84, 707, 64, "#2e2928");
  if (broken) return;
  if (!lower && id !== "tra-shan" && id !== "tra-yuan") {
    text("列車訊息  Train Message", x + 133, 139, 15, ink, 258);
    text("下班列車資訊  Next Train", x + 135, 223, 15, ink, 265);
  }
  for (let j = 0; j < 2; j++) {
    const v = rows[j];
    if (!v) continue;
    const dest = (lower && id !== "tra-dou" || noClock || id === "tra-yuan") && f.english && v.en ? v.en : v.dest;
    const y = 97 + j * (lower ? 84 : 168);
    const c = id === "tra-ban" || id === "tra-yuan" ? j ? mint : red : id === "tra-shan" ? j ? "#ffecbc" : "#ff604a" : mint;
    const wu = id === "tra-wuri" || id === "tra-newwuri";
    led(v.no, x + cols[0], y, 53, wu ? orange : c, spans[0]);
    led(dest, x + cols[1], y, 53, id === "tra-dou" ? amber : ["tra-chang", "tra-lower"].includes(id) ? "#ffeabc" : c, spans[1], false, id === "tra-chang");
    if (id === "tra-chang" && !f.english) led(v.type, x + cols[3], y, 48, red, spans[3]);
    led(v.time, x + cols[2], y, 52, id === "tra-dou" ? red : id === "tra-newwuri" ? "#ffe8ca" : id === "tra-lower" || wu ? "#ff9956" : c, spans[2]);
  }
}
function railNorth(p, f, rows) {
  const { rect, text } = p;
  rect(0, 0, 888, 500, "#141821");
  rect(0, 0, 888, 133, "#e4e7ec");
  text(f.clock, 792, 54, 43, "#1b2026", 159);
  rect(0, 133, 888, 25, "#c5ad2d");
  rect(0, 326, 888, 25, "#aa3274");
  for (let j = 0; j < 6; j++) {
    const y = 184 + j * 54 + (j >= 3 ? 30 : 0), v = j < 3 ? rows[j] : null;
    rect(0, y + 25, 888, 2, "#6b7479");
    if (!v) continue;
    text(v.no, 58, y, 31, white, 102);
    text(v.type, 199, y, 30, "#a5ffb9", 168);
    text(f.english && v.en ? v.en : v.dest, 388, y, 30, white, 193);
    text(v.time, 564, y, 33, white, 114);
    text(f.platform, 675, y, 28, white, 68);
  }
}
function highMain(p, f, rows, platform, r) {
  const { text, rect, circle, g } = p;
  const dir = f.dir || r.dir;
  rect(0, 0, 864, 520, "#19191e");
  rect(0, 0, 864, 10, "#da6c2d");
  rect(0, 510, 864, 10, "#da6c2d");
  text([platform, dir ? dir + "月台" : ""].filter(Boolean).join(" "), 164, 42, 39, "#f4f8ff", 287);
  text("現在時間", 632, 42, 23, white, 117);
  text(f.clock, 777, 42, 40, white, 116);
  for (let j = 0; j < 2; j++) {
    const v = rows[j] || {}, y = 72 + 244 * j;
    g.strokeStyle = "#657182";
    g.lineWidth = 2;
    g.strokeRect(16, y, 832, 179);
    for (const [k, name] of [j ? "下班列車" : "本班列車", "開車時間", "列車開往", "自由座"].entries())
      text(name, 108 + 403 * (k >> 1), y + 30 + k % 2 * 51, 30, white, 158);
    text(railNo(v.no), 291, y + 30, 44, white, 164);
    text(v.time, 291, y + 81, 45, white, 168);
    text(v.dest, 699, y + 30, 43, white, 184);
    const stops2 = v.remaining || [];
    if (!stops2.length) continue;
    const step = 760 / Math.max(1, stops2.length - 1);
    if (stops2.length > 1) rect(49, y + 149, 760, 3, "#9db7ae");
    for (const [i, name] of stops2.entries()) {
      const x = stops2.length > 1 ? 49 + step * i : 809;
      text(name, x, y + 121, 22, white, Math.min(step - 12, 74));
      circle(x, y + 150, 6, i === stops2.length - 1 ? "#e4de9b" : "#c3e3cc");
    }
  }
}
function rail(p, id, f, r) {
  const { rect, text, led } = p;
  const platform = str(f.platform || r.platform), rows = f.rows || [];
  if (id === "tra-blue") {
    rect(0, 0, 748, 443, "#193477");
    const ink = "#241329", ruby = "#ff475a";
    for (const [x, w, label, en] of [[173, 187, "開  往", "DESTINATION"], [362, 100, "經  由", "VIA"], [555, 158, "車  種", "TRAIN TYPE"]]) {
      text(label, x, 26, 30, white, w);
      text(en, x, 57, 19, white, w);
      rect(x - w / 2, 74, w, 64, ink);
    }
    led(r.dest, 173, 106, 52, ruby, 178);
    led(r.type, 555, 106, 51, ruby, 151);
    text("DEPARTURE TIME", 181, 175, 24, white, 281);
    text("PLATFORM", 549, 175, 24, white, 205);
    rect(24, 203, 315, 74, ink);
    rect(483, 203, 122, 74, ink);
    led(r.time, 181, 240, 66, ruby, 306);
    led(platform, 544, 240, 58, ruby, 99);
    text("第", 431, 240, 39, white, 49);
    text("月台", 675, 240, 38, white, 91);
    rect(24, 334, 700, 71, ink);
    if (f.english && r.no && r.en) led("Train No. " + r.no + " To " + r.en, 374, 370, 49, ruby, 690);
    return;
  }
  if (["tra-white", "tra-shell", "tra-time", "tra-dest", "tra-lcd"].includes(id)) {
    const lcd = id === "tra-lcd", w = lcd ? 768 : 748, h = lcd ? 336 : 256;
    const col = id === "tra-white" ? "#e2e2d8" : "#34383b";
    rect(0, 0, w, h, col);
    rect(15, 15, w - 30, h - 30, lcd ? "#13171c" : "#1c1b1c");
    if (id === "tra-time") text(r.time, 374, 91, 73, white, 250);
    if (id === "tra-dest") text(r.dest, 374, 91, 67, white, 550);
    return;
  }
  if (id === "hsr-tn") {
    rect(0, 0, 816, 365, "#1b1e23");
    rect(15, 28, 135, 280, "#282b30");
    rect(24, 293, 117, 12, "#345f9a");
    text(platform, 82, 152, 90, white, 103);
    text("車次", 245, 55, 21, white, 136);
    text("開車時間", 411, 55, 21, white, 132);
    text(railNo(r.no), 245, 119, 56, white, 134);
    text(r.time, 411, 119, 53, white, 137);
    text("開往", 245, 181, 20, white, 138);
    text(r.dest, 270, 234, 52, "#59c5e3", 202);
    rect(508, 35, 289, 164, "#101715");
    rect(160, 284, 637, 56, "#111417");
    return;
  }
  if (["tra-song-led", "tra-wanhua", "tra-tc"].includes(id)) return banner(p, id, f, r, rows, platform);
  if (windowKinds.includes(id)) return railWindow(p, id, f, rows, platform);
  if (id === "tra-north") return railNorth(p, f, rows);
  if (id === "hsr-main") return highMain(p, f, rows, platform, r);
  if (id === "tra-song") {
    rect(0, 0, 960, 380, "#23272b");
    rect(6, 6, 948, 96, "#0b0c0e");
    rect(6, 109, 471, 265, "#0d1014");
    rect(483, 109, 471, 265, "#172a49");
    rect(492, 120, 452, 39, "#203657");
    rect(492, 169, 452, 86, "#132541");
    rect(492, 265, 452, 86, "#132541");
  } else if (id === "tra-legacy") {
    const cols = [67, 194, 369, 569, 756], widths = [94, 139, 186, 184, 150];
    for (const [i, key2] of ["月台", "開往", "車種", "發車時間", "狀態"].entries()) {
      text(key2, cols[i], 26, 30, white, widths[i]);
      text(["PLAT.", "DESTINATION", "TRAIN TYPE", "DEP. TIME", "STATUS"][i], cols[i], 58, 17, white, widths[i]);
    }
    for (let i = 0; i < 3; i++) {
      const v = rows[i] || {}, y = 112 + i * 82, col = i === 1 ? "#ffe87c" : red;
      rect(12, y - 36, 833, 74, "#241f28");
      led(v.platform || (rows[i] ? platform : ""), 67, y, 54, col, 77);
      led(v.dest, 194, y, 58, col, 109);
      led(v.type, 369, y, 56, col, 165);
      led(v.time, 569, y, 54, col, 162);
      led(v.state, 756, y, 49, col, 136);
    }
    rect(12, 322, 833, 74, "#241f28");
  } else if (id === "tra-gushan") {
    rect(0, 0, 660, 210, "#e2e0d9");
    text(platform, 50, 60, 55, black, 82);
    for (const y of [49, 102]) for (let j = 0; j < 5; j++) rect(100 + j * 111, y, 105, 44, "#352f2e");
    rect(12, 160, 634, 40, "#37221d");
  } else if (id === "tra-local") {
    led(platform, 65, 51, 48, "#ff9b91", 108);
    led(r.time, 233, 137, 113, red, 367);
  } else if (id === "tra-new" || id === "tra-big") {
    const modern = id === "tra-new";
    const labels = modern ? ["時間", "開往", "車次", "車種", "狀態", "備註"] : ["時間", "開往", "車種", "備註"];
    const cols = modern ? [95, 240, 375, 514, 659, 794] : [235, 430, 609, 799];
    if (modern) {
      const dir = str(f.dir || r.dir);
      rect(0, 0, 930, 62, "#223842");
      rect(859, 0, 71, 62, dir === "北上" ? "#155894" : dir === "南下" ? "#087750" : "#304a54");
      text(platform, 894, 31, 33, white, 61);
    } else {
      rect(0, 0, 145, 298, "#095392");
      text(platform, 72, 119, 69, white, 111);
      text("月台", 72, 183, 32, white, 132);
      text(f.clock, 72, 257, 39, white, 133);
    }
    labels.forEach((name, i) => text(name, cols[i], 32, 35, white, modern ? 111 : 151));
    for (let i = 0; i < 2; i++) {
      const v = rows[i] || {}, y = 104 + i * 80;
      if (modern && i) rect(0, y - 39, 930, 80, "#34404a");
      if (modern && !i && (v.no || v.type)) rect(306, y - 31, 277, 62, "#ccd7ea");
      const cells2 = modern ? [v.time, v.dest, v.no, v.type, v.state] : [v.time, v.dest, v.type];
      cells2.forEach((s, k) => text(s, cols[k], y, 45, modern && (k === 2 || k === 3) && !i ? "#192f50" : !modern && k === 1 ? "#66d3ee" : white, modern ? 111 : 151));
    }
    if (modern) text(f.clock, 851, 264, 33, white, 140);
  } else if (id === "hsr-old" || id === "hsr-n") {
    const north = id === "hsr-n";
    rect(0, 0, 834, 318, "#3c3b43");
    if (north) {
      text(platform, 45, 46, 64, white, 80);
      const dir = str(f.dir || r.dir);
      if (dir === "北上" || dir === "南下") Array.from(dir + "月台").forEach((v, i) => text(v, 46, 112 + i * 52, 41, white, 72));
    }
    for (let i = 0; i < 2; i++) {
      const y = 18 + i * 195, v = rows[i] || {};
      for (const [j, n] of ["車次", "開往", "開車時間", "延遲"].entries()) {
        const x = 209 + j * 177;
        text((j === 0 ? i ? "下班" : "本班" : "") + n, x, y, 19, white, 156);
        text([i ? "NEXT TRAIN" : "ARRIVAL TRAIN", "DESTINATION", "DEPT TIME", "DELAY"][j], x, y + 18, 12, white, 156);
        rect(x - 81, y + 32, 162, 58);
        if (j !== 3) led([v.no, v.dest, v.time][j], x, y + 61, 50, north && j < 2 ? "#52afff" : "#ff725a", 144);
      }
    }
    if (!north && platform) text(platform + " 月台", 203, 154, 46, white, 247);
    if (north) text("自由座車廂", 215, 127, 20, white, 159);
    text("訊息 INFORMATION", 501, 127, 20, white, 294);
    rect(north ? 128 : 346, 141, north ? 694 : 476, 53);
  } else if (id === "hsr-wide") {
    const sides = [[platform, rows], [str(f.otherPlatform), f.otherRows || []]];
    if (platform.endsWith("A") && !sides[1][0].endsWith("A")) sides.reverse();
    for (const [i, [key2, list]] of sides.entries()) {
      const start = 12 + i * 805;
      if (key2) text(key2 + " 月台  Platform", start + 110, 23, 24, white, 216);
      for (let j = 0; j < 2; j++) {
        const y = 52 + j * 128, v = list[j] || {};
        rect(start, y + 15, 628, 47, "#171e25");
        for (const [k, n] of [j ? "Next Train" : "Arrive Train", "Destination", "Dept. Time", "Delay", "Information"].entries()) {
          const x = start + [57, 201, 349, 450, 551][k], span = [100, 145, 106, 69, 110][k];
          text(n, x, y, 16, white, span);
          if (k < 3) text([v.no, f.english ? v.en : v.dest, v.time][k], x, y + 39, 32, "#88e8c3", span);
        }
        for (const [k, n] of (v.remaining || []).slice(0, 12).entries()) {
          const cell = 628 / 12;
          rect(start + k * cell, y + 67, cell - 3, 23, "#205264");
          text(n, start + k * cell + (cell - 3) * 0.5, y + 79, 13, white, cell - 8);
        }
      }
    }
    text("時刻  TIME", 730, 94, 22, white, 148);
    text(f.clock, 730, 152, 44, white, 135);
  }
}
// only：只重畫這個範圍（整數像素 [左, 上, 右, 下]），其餘保留。at：把那個範圍畫到畫布上的這個位置，畫布大小不動。
export function paint(canvas, kind, frame = {}, only = null, at = null) {
  const dim = size(kind);
  if (!dim) return null;
  const [w, h] = dim;
  if (!at && canvas.width !== w) canvas.width = w;
  if (!at && canvas.height !== h) canvas.height = h;
  const id = key(kind), scale = id === "bl" || id === "bl-single" ? 4 : 2;
  const g = canvas.getContext("2d"), dx = at ? at[0] - only[0] : 0, dy = at ? at[1] - only[1] : 0;
  g.save();
  try {
    if (only) {
      g.setTransform(1, 0, 0, 1, dx, dy);
      g.beginPath();
      g.rect(only[0], only[1], only[2] - only[0], only[3] - only[1]);
      g.clip();
    }
    g.setTransform(scale, 0, 0, scale, dx, dy);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.shadowColor = "transparent";
    const p = layout(g, w / scale, h / scale, frame), r = frame.rows?.[0] ?? {};
    if (id.startsWith("tra-") || id.startsWith("hsr-")) rail(p, id, frame, r);
    else if (["klrt", "danhai", "ankeng", "sanying"].includes(id)) light(p, id, frame, r);
    else metro(p, id, frame, r, frame.english === true, kind);
    frame.band &&= frame.band.map((v) => v * scale);
  } finally {
    g.restore();
  }
  return canvas;
}
// 除了 frame.band 那一塊以外，畫面上還有什麼。跟上次一樣就只要重畫那一塊。
export function restKey(kind, f) {
  if (!["r", "g", "rk1", "sanying", "xbt"].includes(key(kind))) return Number.isFinite(f.shift) ? screenKey(kind, { ...f, shift: 0 }) : null;
  const [r = {}, ...more] = f.rows || [];
  return screenKey(kind, { ...f, rows: [{ ...r, seconds: null, location: (r.location ?? r.track) > 1 ? 4 : 0 }, ...more] });
}
export function screenKey(kind, f) {
  const id = key(kind), rows = f.rows || [], r = rows[0] || {}, en = !!f.english, t = f.clock;
  function scroll(s, n, span) {
    const overflow = width(s) - span * 24 / n;
    return [s, overflow > 0 && Number.isFinite(f.shift) && !Array.from(s).some((c) => !dots[c]) ? Math.min(overflow, Math.max(0, Math.round(f.shift))) : 0];
  }
  const hash = JSON.stringify, platform = f.platform || r.platform || "";
  const list = (data, n, cols) => Array.from({ length: n }, (_, i) => cols.map((k) => data[i]?.[k] ?? ""));
  switch (id) {
    case "xbt-shell":
    case "xia-shell":
    case "tra-song":
    case "klrt":
      return id;
    case "xia":
    case "krtc-o":
      return t;
    case "circular": {
      const a = /^([12一二①②])(?:月台)?$/.exec(str(r.platform || f.platform));
      return t + "|" + (a ? "1一①".includes(a[1]) ? "1" : "2" : "");
    }
    case "br":
      return en && rows.length ? "Next" : "";
    case "bl-single":
      return hash([scroll(title(r, en), 24, 220), t, kind === "bl06" || f.code === "BL06"]);
    case "bl":
      return hash([scroll(title(r, en), 24, 220), t, stops(r, f, 3).slice(0, 2).map((s, i) => [s.name, !!s.name && r.track === 2 - i])]);
    case "o":
      return hash([kind === "daan" ? scroll(title(r, en), 80, 772) : scroll(title(r, en), 65, 570), kind === "daan" ? "" : t, stops(r, f, 5).map((s, i) => i === 4 ? !!s.name : [s.name, s.name ? s.en : "", !!s.name && r.track === 4 - i]), (f.branches || []).slice(0, 2)]);
    case "r": {
      const position = Number.isFinite(r.track) && (r.track > 0 || ["將離", "停靠"].includes(r.state)) ? Math.min(4, Math.max(0, r.location ?? r.track)) : null;
      return hash([t, countdown(r), stops(r, f, 5).map((s, i) => i === 4 ? !!s.name : s.name ? s : " "), position]);
    }
    case "g":
      return hash([t, str(r.dest), str(r.en), countdown(r)]);
    case "rk1":
      return hash([str(r.dest), str(r.en), countdown(r)]);
    case "sanying":
      return hash([str(r.dest), countdown(r)]);
    case "xbt":
      return hash([t, str(r.dest), countdown(r)]);
    case "krtc-r": {
      const min = minutes(r), note = status(r, en);
      if (en && r.en && !note) return hash([t, scroll("Next train to " + r.en, 45, 720), min]);
      return hash([t, scroll(note || (en ? "" : (r.dest ? "下班車往" + r.dest : "") + (min ? " " + min + " 分鐘" : "")), 81, 720)]);
    }
    case "tmrt":
      return hash([t, scroll(status(r, en) || (minutes(r) ? en ? "About " + minutes(r) + " Minute(s)." : "約" + minutes(r) + "分鐘" : direction(r, en)), 71, 729)]);
    case "danhai":
    case "ankeng":
      return hash(list(rows, 2, ["dest", "time"]));
    case "tymetro":
      return hash([t, list(rows, 2, ["dest", "time", "type"])]);
    case "tra-song-led":
      return hash([r.dest, r.time, r.type, en && r.en ? [r.no, r.en] : null]);
    case "tra-tc":
      return hash([t, platform, rows.slice(0, 2).map((v) => [v.no, en && v.en ? v.en : v.dest, v.time, v.type])]);
    case "tra-wanhua":
      return hash([t, en, platform, rows.slice(0, 2).map((v) => [v.no, en && v.en ? v.en : v.dest, v.time])]);
    case "tra-time":
      return r.time;
    case "tra-dest":
      return r.dest;
    case "tra-blue":
      return hash([r.dest, r.type, r.time, platform, en && r.no && r.en ? [r.no, r.en] : null]);
    case "tra-white":
    case "tra-lcd":
    case "tra-shell":
      return id;
    case "hsr-tn":
      return hash([platform, railNo(r.no), r.dest, r.time]);
    case "hsr-main":
      return hash([t, platform, f.dir || r.dir, list(rows, 2, ["no", "time", "dest", "remaining"])]);
    case "tra-bai":
      return hash([platform, t]);
    case "tra-north":
      return hash([t, rows.length ? f.platform : "", rows.slice(0, 3).map((v) => [v.no, v.type, en && v.en ? v.en : v.dest, v.time])]);
    case "tra-chang":
    case "tra-dou":
    case "tra-yuan":
    case "tra-wuri":
    case "tra-newwuri":
    case "tra-ban":
    case "tra-window":
    case "tra-bao":
    case "tra-shan":
    case "tra-lower":
      return hash([platform, ["tra-shan", "tra-wuri"].includes(id) ? "" : t, rows.slice(0, 2).map((v) => [v.no, id === "tra-chang" && !en ? v.type : null, ["tra-chang", "tra-yuan", "tra-wuri", "tra-newwuri", "tra-ban", "tra-shan", "tra-lower"].includes(id) && en && v.en ? v.en : v.dest, v.time])]);
    case "tra-local":
      return hash([r.time, platform]);
    case "tra-gushan":
      return platform;
    case "tra-legacy":
      return hash([platform, list(rows, 3, ["platform", "time", "type", "dest", "state"])]);
    case "tra-new":
      return hash([t, platform, f.dir || r.dir, list(rows, 2, ["no", "time", "type", "dest", "state"])]);
    case "tra-big":
      return hash([t, platform, list(rows, 2, ["time", "type", "dest"])]);
    case "hsr-old":
    case "hsr-n":
      return hash([platform, id === "hsr-n" ? f.dir || r.dir : "", list(rows, 2, ["no", "dest", "time"])]);
    case "hsr-wide": {
      const cols = ["no", en ? "en" : "dest", "time", "remaining"];
      return hash([t, platform, f.otherPlatform, list(rows, 2, cols), list(f.otherRows || [], 2, cols)]);
    }
    default:
      return hash(f);
  }
}
