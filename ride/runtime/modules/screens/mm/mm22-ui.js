import { mountPoint, housing } from "./side.js";
import { selectCab, selectRear, stand22 } from "./options.js";
const BG = new URL("../../map/mini95-bg.json", import.meta.url).href;
const MAP_PROD = new URL("../../", document.baseURI).href;
const phoneChoice = new URLSearchParams(location.search).get("scr22phone") ?? "1";
const LS = "mm1.v1", HZ = 4;
const FONT = '-apple-system,"PingFang TC","Noto Sans TC",system-ui,sans-serif';
const T = {
  day: {
    paper: "#FFFDF6",
    line: "#C9B98F",
    ink: "#3A3226",
    muted: "#6B5F4A",
    faint: "#8A7C62",
    navy: "#2A4A73",
    onNavy: "#FFFDF6",
    red: "#D23C2A",
    land: "#F3F1EB",
    sea: "#CFDDE4",
    coast: "#B9C9CF",
    casing: "#F2EDE2",
    stn: "#FFFDF6",
    halo: "rgba(255,253,246,.96)",
    g1: "#FFFFFF",
    g2: "#F7F5EE",
    g3: "#EDEBE0",
    frame: "#767061",
    plateInk: "#26497E",
    otherA: 0.55,
    shadow: "0 2px 0 #C9B98F, 0 8px 22px rgba(58,50,38,.22)"
  },
  night: {
    paper: "#141D31",
    line: "#2A3B5C",
    ink: "#ECF0F8",
    muted: "#93A3C0",
    faint: "#7286A8",
    navy: "#7FA6E0",
    onNavy: "#0A0F1C",
    red: "#F0564A",
    land: "#182033",
    sea: "#0A0F1A",
    coast: "#2B3752",
    casing: "#10141c",
    stn: "#0C1322",
    halo: "rgba(8,13,24,.95)",
    g1: "#1B2740",
    g2: "#141D31",
    g3: "#10182A",
    frame: "#3A4E76",
    plateInk: "#CFE0F8",
    otherA: 0.6,
    shadow: "0 2px 0 rgba(0,0,0,.5), 0 8px 22px rgba(0,0,0,.45)"
  }
};
// 小地圖的色票：跟網站亮暗走；車上螢幕仍用 T，跟窗外天色走。
const MM={day:T.day,night:{...T.night,paper:'#0C1221',line:'#2B3A5A',ink:'#F4F7FD',muted:'#A9B8D4',faint:'#8394B2',navy:'#AFCBF5',onNavy:'#0C1322',red:'#FF6B57',g1:'#1B2740',g2:'#162036',g3:'#111A2D',frame:'#5F6E8C',plateInk:'#F4F7FD'}}
const A = 6378137, FL = 1 / 298.257222101, E2 = FL * (2 - FL), EP2 = E2 / (1 - E2), K0 = 0.9999, LON0 = 121 * Math.PI / 180;
function lonlat(x, y) {
  const mu = y / K0 / (A * (1 - E2 / 4 - 3 * E2 ** 2 / 64 - 5 * E2 ** 3 / 256)), r = Math.sqrt(1 - E2), e1 = (1 - r) / (1 + r);
  const p1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu) + 1097 * e1 ** 4 / 512 * Math.sin(8 * mu);
  const s = Math.sin(p1), c = Math.cos(p1), t = Math.tan(p1), C = EP2 * c * c, TT = t * t, N = A / Math.sqrt(1 - E2 * s * s), R = A * (1 - E2) / (1 - E2 * s * s) ** 1.5, D2 = (x - 25e4) / (N * K0);
  const lat = p1 - N * t / R * (D2 * D2 / 2 - (5 + 3 * TT + 10 * C - 4 * C * C - 9 * EP2) * D2 ** 4 / 24 + (61 + 90 * TT + 298 * C + 45 * TT * TT - 252 * EP2 - 3 * C * C) * D2 ** 6 / 720);
  const lon = LON0 + (D2 - (1 + 2 * TT + C) * D2 ** 3 / 6 + (5 - 2 * C + 28 * TT - 3 * C * C + 8 * EP2 + 24 * TT * TT) * D2 ** 5 / 120) / c;
  return [lon * 180 / Math.PI, lat * 180 / Math.PI];
}
const hms = (x) => {
  x = (Math.floor(x) % 86400 + 86400) % 86400;
  return [x / 3600 | 0, (x / 60 | 0) % 60].map((v) => String(v).padStart(2, "0"));
};
const until = (f, ms = 9e4) => new Promise((ok, no) => {
  const t0 = performance.now(), k = () => {
    let v;
    try {
      v = f();
    } catch {
    }
    if (v) return ok(v);
    if (performance.now() - t0 > ms) return no(Error("mm1：等不到主程式"));
    setTimeout(k, 150);
  };
  k();
});
const lighten = (hex, f) => {
  const n = parseInt(hex.slice(1, 7), 16), r = n >> 16, g = n >> 8 & 255, b = n & 255, m = (v) => Math.round(v + (255 - v) * f);
  return `rgb(${m(r)},${m(g)},${m(b)})`;
};
const fmtKm = (m) => m >= 1e3 ? (m / 1e3).toFixed(m >= 1e4 ? 0 : 1) + " km" : Math.round(m / 10) * 10 + " m";
function build(core) {
  const line = core.line, P = line.p || window.railPath;
  if (!Array.isArray(P) || P.length < 2) return null;
  const n = P.length, X = new Float64Array(n), Y = new Float64Array(n), S = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    X[i] = P[i][0];
    Y[i] = P[i][1];
    S[i] = P[i][3];
  }
  const at = (s) => {
    let lo = 0, hi = n - 1;
    if (s <= S[0]) return [X[0], Y[0]];
    if (s >= S[hi]) return [X[hi], Y[hi]];
    while (hi - lo > 1) {
      const m = lo + hi >> 1;
      S[m] <= s ? lo = m : hi = m;
    }
    const f = (s - S[lo]) / (S[hi] - S[lo] || 1);
    return [X[lo] + f * (X[hi] - X[lo]), Y[lo] + f * (Y[hi] - Y[lo])];
  };
  const color = (window.catalog || []).find((r) => r.id === line.id)?.color || line.color || "#db3047";
  const st = line.stations.map((s) => ({ name: s.name, s: s.s, xy: at(s.s) }));
  return { id: line.id, name: line.line || "", n, X, Y, S, at, color, st };
}
function heading(g, s, d = 300) {
  const [ax, ay] = g.at(s + d), [bx, by] = g.at(s - d);
  let hx = ax - bx, hy = ay - by;
  const l = Math.hypot(hx, hy) || 1;
  return [hx / l, hy / l];
}
function nextIdx(g, s) {
  if (g.call?.s === s) return g.call.index;
  const i = g.st.findIndex((x) => x.s > s + 1);
  return i < 0 ? g.st.length : i;
}
function proj(v, W, H, ox = W / 2, oy = H / 2) {
  const c = Math.cos(v.rot), s = Math.sin(v.rot);
  return (x, y) => {
    const dx = x - v.cx, dy = y - v.cy, rx = dx * c - dy * s, ry = dx * s + dy * c;
    return [ox + rx * v.k, oy - ry * v.k];
  };
}
function fitView(g, s, W, H, rot, ox, oy, pad) {
  const i = nextIdx(g, s), a = Math.max(0, i - 3), b = Math.min(g.st.length - 1, i + 2), pts = [g.at(s)];
  for (let j = a; j <= b; j++) pts.push(g.st[j].xy);
  const c = Math.cos(rot), sn = Math.sin(rot), [tx, ty] = g.at(s);
  let x0 = 1 / 0, x1 = -1 / 0, y0 = 1 / 0, y1 = -1 / 0;
  for (const [x, y] of pts) {
    const dx = x - tx, dy = y - ty, rx = dx * c - dy * sn, ry = dx * sn + dy * c;
    x0 = Math.min(x0, rx);
    x1 = Math.max(x1, rx);
    y0 = Math.min(y0, ry);
    y1 = Math.max(y1, ry);
  }
  const L = ox - pad[3], R = W - ox - pad[1], U = oy - pad[0], D2 = H - oy - pad[2];
  let k = Math.min(x1 > 0 ? R / x1 : 1e9, x0 < 0 ? L / -x0 : 1e9, y1 > 0 ? U / y1 : 1e9, y0 < 0 ? D2 / -y0 : 1e9);
  k = Math.max(W / 22e4, Math.min(W / 1400, k));
  return k;
}
function labelOrder(g, s) {
  const i = nextIdx(g, s), out = [];
  if (i < g.st.length) out.push(i);
  for (let d = 1; d < g.st.length; d++) {
    if (i - d >= 0) out.push(i - d);
    if (i + d < g.st.length) out.push(i + d);
  }
  return out;
}
function placeLabels(ctx, g, s, P, W, H, fixed, font, only) {
  const i = nextIdx(g, s), boxes = fixed.slice(), placed = [];
  ctx.font = font;
  for (const j of labelOrder(g, s)) {
    if (only && !only(j)) continue;
    const st = g.st[j], [x, y] = P(st.xy[0], st.xy[1]);
    if (x < -2 || x > W + 2 || y < -2 || y > H + 2) continue;
    const nx = j === i, tw = ctx.measureText(st.name).width + (nx ? 10 : 4), h = nx ? 17 : 14, tb = fixed[0], onT = tb && x > tb[0] - 2 && x < tb[2] + 2 && y > tb[1] - 2 && y < tb[3] + 2, r = onT ? 15 : nx ? 6 : 4.5;
    const cand = [[r + 3, -h / 2], [-r - 3 - tw, -h / 2], [-tw / 2, -r - 2 - h], [-tw / 2, r + 2], [r + 1, -r - h + 1], [-r - 1 - tw, -r - h + 1], [r + 1, r - 1], [-r - 1 - tw, r - 1], [-tw / 2, -r - 14 - h], [-tw / 2, r + 14], [r + 12, -h / 2], [-r - 12 - tw, -h / 2]];
    for (const [dx, dy] of cand) {
      const b = [x + dx, y + dy, x + dx + tw, y + dy + h];
      if (b[0] < 3 || b[2] > W - 3 || b[1] < 3 || b[3] > H - 3) continue;
      if (boxes.some((o) => o[0] < b[2] && b[0] < o[2] && o[1] < b[3] && b[1] < o[3])) continue;
      boxes.push(b);
      placed.push({ j, b, nx, name: st.name, x, y });
      break;
    }
  }
  return placed;
}
function countPN(g, s, placed) {
  const i = nextIdx(g, s), got = new Set(placed.map((p) => p.j));
  let pv = 0, nv = 0, pn = 0, nn = 0;
  for (let d = 1; d <= 3; d++) {
    if (i - d >= 0) {
      pn++;
      if (got.has(i - d)) pv++;
    }
    if (i + d - 1 < g.st.length) {
      nn++;
      if (got.has(i + d - 1)) nv++;
    }
  }
  return { pv, pn, nv, nn };
}
function overlaps(placed, fixed) {
  let n = 0;
  const all = placed.map((p) => p.b);
  for (let a = 0; a < all.length; a++) {
    for (let b = a + 1; b < all.length; b++) {
      const p = all[a], q = all[b];
      if (p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]) n++;
    }
    for (const q of fixed) {
      const p = all[a];
      if (p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]) n++;
    }
  }
  return n;
}
function drawBase(ctx, g, s, P, W, H, th, bg, opt = {}) {
  if (!opt.float) {
    ctx.fillStyle = th.sea;
    ctx.fillRect(0, 0, W, H);
  }
  const inV = (bb) => {
    const pts = [P(bb[0], bb[1]), P(bb[2], bb[3]), P(bb[0], bb[3]), P(bb[2], bb[1])];
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    return Math.max(...xs) >= 0 && Math.min(...xs) <= W && Math.max(...ys) >= 0 && Math.min(...ys) <= H;
  };
  if (bg) {
    ctx.fillStyle = opt.float ? "transparent" : th.land;
    ctx.strokeStyle = th.coast;
    ctx.lineWidth = 1;
    for (const r of bg.land) {
      if (!inV(r.bb)) continue;
      ctx.beginPath();
      for (let i2 = 0; i2 < r.length; i2 += 2) {
        const [x, y] = P(r[i2], r[i2 + 1]);
        i2 ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const own = g.id.replace(/-[ab]$/, "");
    for (const pass of [0, 1]) for (const l of bg.lines) {
      if (!inV(l.bb) || l.id === own) continue;
      ctx.beginPath();
      for (let i2 = 0; i2 < l.p.length; i2 += 2) {
        const [x, y] = P(l.p[i2], l.p[i2 + 1]);
        i2 ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      if (pass === 0) {
        ctx.strokeStyle = th.casing;
        ctx.lineWidth = opt.thin ? 2.4 : 3.6;
        ctx.globalAlpha = 0.9;
      } else {
        ctx.strokeStyle = (th===T.night||th===MM.night) ? lighten(l.c, 0.15) : l.c;
        ctx.lineWidth = opt.thin ? 1.1 : 1.8;
        ctx.globalAlpha = th.otherA;
      }
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
  const col = (th===T.night||th===MM.night) ? lighten(g.color, 0.18) : g.color;
  const path = (a, b) => {
    ctx.beginPath();
    let f = true;
    for (let i2 = 0; i2 < g.n; i2++) {
      if (g.S[i2] < a && !(i2 + 1 < g.n && g.S[i2 + 1] > a)) continue;
      if (g.S[i2] > b) break;
      const [x2, y2] = P(g.X[i2], g.Y[i2]);
      f ? ctx.moveTo(x2, y2) : ctx.lineTo(x2, y2);
      f = false;
    }
    const p = g.at(Math.min(b, g.S[g.n - 1]));
    const [x, y] = P(p[0], p[1]);
    ctx.lineTo(x, y);
  };
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const w = opt.thin ? 2.2 : 4.2;
  ctx.strokeStyle = th.casing;
  ctx.lineWidth = w + 3.4;
  path(-1, 1e9);
  ctx.stroke();
  ctx.strokeStyle = col;
  ctx.lineWidth = w;
  ctx.globalAlpha = 0.38;
  path(-1, s);
  ctx.stroke();
  ctx.globalAlpha = 1;
  path(s, 1e9);
  ctx.stroke();
  if (opt.noStations) return col;
  const i = nextIdx(g, s);
  g.st.forEach((st, j) => {
    const [x, y] = P(st.xy[0], st.xy[1]);
    if (x < -8 || x > W + 8 || y < -8 || y > H + 8) return;
    const nx = j === i;
    ctx.beginPath();
    ctx.arc(x, y, nx ? 5.2 : 3.6, 0, 7);
    ctx.fillStyle = th.stn;
    ctx.fill();
    ctx.lineWidth = nx ? 2.6 : 2;
    ctx.strokeStyle = j < i ? th.faint : col;
    ctx.stroke();
    if (nx) {
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, 7);
      ctx.fillStyle = col;
      ctx.fill();
    }
  });
  return col;
}
function drawLabels(ctx, placed, th, i, s, g, font, fontNx) {
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.lineJoin = "round";
  for (const p of placed) {
    const [x0, y0, x1, y1] = p.b;
    if (p.nx) {
      ctx.font = fontNx;
      ctx.fillStyle = th.navy;
      rr(ctx, x0, y0, x1 - x0, y1 - y0, 4);
      ctx.fill();
      ctx.fillStyle = th.onNavy;
      ctx.fillText(p.name, x0 + 5, (y0 + y1) / 2 + 0.5);
    } else {
      ctx.font = font;
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = th.halo;
      ctx.strokeText(p.name, x0 + 2, (y0 + y1) / 2);
      ctx.fillStyle = p.j < i ? th.faint : th.ink;
      ctx.fillText(p.name, x0 + 2, (y0 + y1) / 2);
    }
  }
}
// 音樂鍵的圖示自己畫：▶、⏭ 這類符號字元在手機上會變成彩色表情圖
const ICON21 = {
  note: "M9 4.6 19 2.8v12.4a2.9 2.4 0 1 1-2-2.3V7.1l-6 1.1v9.2a2.9 2.4 0 1 1-2-2.3z",
  play: "M7 4.4v15.2L19.5 12z",
  pause: "M6.2 4.5h4.1v15H6.2zM13.7 4.5h4.1v15h-4.1z",
  next: "M4.5 4.8v14.4L15 12zM16 4.8h3.5v14.4H16z"
};
function icon21(x, name, cx, cy, size) {
  x.save();
  x.translate(cx - size / 2, cy - size / 2);
  x.scale(size / 24, size / 24);
  x.fill(new Path2D(ICON21[name]));
  x.restore();
}
const svg21 = (...names) => names.map((n) => '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true" style="flex:none;vertical-align:-3px"><path d="' + ICON21[n] + '"/></svg>').join("");
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function drawTrain(ctx, x, y, ang, th, big) {
  const r = big ? 7.5 : 6.5;
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r + 6, 0, 7);
  ctx.fillStyle = (th===T.night||th===MM.night) ? "rgba(240,86,74,.22)" : "rgba(210,60,42,.18)";
  ctx.fill();
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(r + 9, 0);
  ctx.lineTo(r - 1, -6.2);
  ctx.lineTo(r - 1, 6.2);
  ctx.closePath();
  ctx.fillStyle = th.red;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = th.halo;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.fillStyle = th.red;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = "#FFFDF6";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 2.3, 0, 7);
  ctx.fillStyle = "#FFFDF6";
  ctx.fill();
  ctx.restore();
  return [x - r - 9, y - r - 9, x + r + 9, y + r + 9];
}
function drawNorth(ctx, x, y, rot, th) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, 7);
  ctx.fillStyle = th.paper;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 1;
  ctx.strokeStyle = th.line;
  ctx.stroke();
  ctx.rotate(-rot);
  ctx.beginPath();
  ctx.moveTo(0, -7.5);
  ctx.lineTo(3.6, 2);
  ctx.lineTo(0, 0.4);
  ctx.lineTo(-3.6, 2);
  ctx.closePath();
  ctx.fillStyle = th.red;
  ctx.fill();
  ctx.font = "700 7.5px " + FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = th.muted;
  ctx.fillText("N", 0, 6);
  ctx.restore();
  return [x - 11, y - 11, x + 11, y + 11];
}
const DRIVERLESS = /^(mrt-(BR|Y)|tmrt-TG|sanying)-/;
const SCR_W = 512, SCR_H = 416;
function v3sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function v3dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function v3cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function v3n(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
function v3add(a, b, k = 1) {
  return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
}
function inv4(m) {
  const a = m[0], b = m[1], c = m[2], d = m[4], e = m[5], f = m[6], g = m[8], h = m[9], i = m[10], tx = m[12], ty = m[13], tz = m[14];
  const A2 = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A2 + b * B + c * C || 1e-12, r = 1 / det;
  const n = [A2 * r, -(b * i - c * h) * r, (b * f - c * e) * r, 0, B * r, (a * i - c * g) * r, -(a * f - c * d) * r, 0, C * r, -(a * h - b * g) * r, (a * e - b * d) * r, 0, 0, 0, 0, 1];
  n[12] = -(n[0] * tx + n[4] * ty + n[8] * tz);
  n[13] = -(n[1] * tx + n[5] * ty + n[9] * tz);
  n[14] = -(n[2] * tx + n[6] * ty + n[10] * tz);
  return n;
}
function mul4(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
function soup(sc, eye, R) {
  const out = [], vis = (o) => {
    for (let p = o; p; p = p.parent) if (!p.visible) return false;
    return true;
  };
  sc.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.userData.mm2 || !vis(o)) return;
    const g = o.geometry, pos = g && g.attributes && g.attributes.position;
    if (!pos) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || m.visible === false || m.colorWrite === false) return;
    const glass = !!(m.transparent && m.opacity < 0.95 || m.isShaderMaterial || m.transmission > 0);
    const idx = g.index, n = idx ? idx.count : pos.count, A2 = [];
    const mats = o.isInstancedMesh ? Array.from({ length: Math.min(o.count, 4e3) }, (_, i) => mul4(o.matrixWorld.elements, Array.from(o.instanceMatrix.array.subarray(i * 16, i * 16 + 16)))).filter((M) => Math.hypot(M[12] - eye[0], M[13] - eye[1], M[14] - eye[2]) < R + 3) : [o.matrixWorld.elements];
    if (o.isInstancedMesh && n * mats.length > 3e5) return;
    let e;
    const P = (k) => {
      const x = pos.getX(k), y = pos.getY(k), z = pos.getZ(k);
      return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]];
    };
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (const M of mats) {
      e = M;
      for (let t = 0; t + 2 < n; t += 3) {
        const a = P(idx ? idx.getX(t) : t), b = P(idx ? idx.getX(t + 1) : t + 1), c = P(idx ? idx.getX(t + 2) : t + 2);
        if (Math.hypot(a[0] - eye[0], a[1] - eye[1], a[2] - eye[2]) > R && Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]) > R) continue;
        A2.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        for (const p of [a, b, c]) {
          x0 = Math.min(x0, p[0]);
          y0 = Math.min(y0, p[1]);
          z0 = Math.min(z0, p[2]);
          x1 = Math.max(x1, p[0]);
          y1 = Math.max(y1, p[1]);
          z1 = Math.max(z1, p[2]);
        }
      }
    }
    if (A2.length) out.push({ A: new Float32Array(A2), glass, bb: [x0, y0, z0, x1, y1, z1], o });
  });
  return out;
}
function cast(T2, o, d) {
  let best = null;
  for (const it of T2) {
    if (it.glass) continue;
    const b = it.bb;
    let t0 = 0, t1 = 1e9;
    for (let k = 0; k < 3; k++) {
      const inv = 1 / (d[k] || 1e-12);
      let a = (b[k] - o[k]) * inv, c = (b[k + 3] - o[k]) * inv;
      if (a > c) {
        const s = a;
        a = c;
        c = s;
      }
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, c);
    }
    if (t0 > t1 || best && t0 > best.t) continue;
    const A2 = it.A;
    for (let i = 0; i < A2.length; i += 9) {
      const e1 = [A2[i + 3] - A2[i], A2[i + 4] - A2[i + 1], A2[i + 5] - A2[i + 2]], e2 = [A2[i + 6] - A2[i], A2[i + 7] - A2[i + 1], A2[i + 8] - A2[i + 2]];
      const p = v3cross(d, e2), det = v3dot(e1, p);
      if (Math.abs(det) < 1e-10) continue;
      const inv = 1 / det, s = [o[0] - A2[i], o[1] - A2[i + 1], o[2] - A2[i + 2]], u = v3dot(s, p) * inv;
      if (u < 0 || u > 1) continue;
      const q = v3cross(s, e1), v = v3dot(d, q) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = v3dot(e2, q) * inv;
      if (t > 0.03 && (!best || t < best.t)) {
        let n = v3n(v3cross(e1, e2));
        if (v3dot(n, d) > 0) n = [-n[0], -n[1], -n[2]];
        best = { t, n, o: it.o, bb: it.bb };
      }
    }
  }
  return best;
}
function rayOf(cam, nx, ny) {
  const e = cam.matrixWorld.elements, pi = cam.projectionMatrixInverse && cam.projectionMatrixInverse.elements;
  if (!pi) {
    const t = Math.tan(cam.fov * Math.PI / 360), x2 = nx * t * cam.aspect, y2 = ny * t;
    return { o: [e[12], e[13], e[14]], d: v3n([e[0] * x2 + e[4] * y2 - e[8], e[1] * x2 + e[5] * y2 - e[9], e[2] * x2 + e[6] * y2 - e[10]]) };
  }
  const w = pi[3] * nx + pi[7] * ny + pi[11] * 0.5 + pi[15], x = (pi[0] * nx + pi[4] * ny + pi[8] * 0.5 + pi[12]) / w, y = (pi[1] * nx + pi[5] * ny + pi[9] * 0.5 + pi[13]) / w, z = (pi[2] * nx + pi[6] * ny + pi[10] * 0.5 + pi[14]) / w;
  return { o: [e[12], e[13], e[14]], d: v3n([e[0] * x + e[4] * y + e[8] * z, e[1] * x + e[5] * y + e[9] * z, e[2] * x + e[6] * y + e[10] * z]) };
}
function project(cam, p) {
  const e = inv4(cam.matrixWorld.elements), x = e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12], y = e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13], z = e[2] * p[0] + e[6] * p[1] + e[10] * p[2] + e[14];
  const P = cam.projectionMatrix && cam.projectionMatrix.elements;
  if (!P) {
    const t = Math.tan(cam.fov * Math.PI / 360);
    return [x / (-z * t * cam.aspect), y / (-z * t), -z];
  }
  const cw = P[3] * x + P[7] * y + P[11] * z + P[15];
  return [(P[0] * x + P[4] * y + P[8] * z + P[12]) / cw, (P[1] * x + P[5] * y + P[9] * z + P[13]) / cw, -z];
}
const desc = (o) => {
  const m = [].concat(o.material)[0];
  return (o.name || "?") + "/" + (m && m.type) + "/" + (o.geometry && o.geometry.attributes.position.count);
};
const GRID = [[0, 0]];
for (const a of [-0.46, -0.23, 0, 0.23, 0.46]) for (const c of [-0.44, 0, 0.44]) if (a || c) GRID.push([a, c]);
function findSpot(cab, view, line, K = 1, forceStand = false, forceWall = false, noStand = false, hangOnly = false, rear = false) {
  const { sc, cam } = cab, e = cam.matrixWorld.elements, eye = [e[12], e[13], e[14]];
  const salon = view === "salon", driverless = DRIVERLESS.test(line);
  const T2 = soup(sc, eye, salon ? 9 : 4);
  const hw = Math.tan(cam.fov * Math.PI / 360) * cam.aspect;
  const frac = (cam.aspect < 1 ? 0.46 : 0.2) * K;
  const up = [0, 1, 0], stats = { tris: T2.reduce((a, x) => a + x.A.length / 9, 0), casts: 0, tried: [] };
  const c0 = (o, d) => {
    stats.casts++;
    return cast(T2, o, d);
  };
  const isDisp = (o) => {
    const m = o && [].concat(o.material)[0], t = m && (m.map || m.emissiveMap), im = t && t.image;
    return !!(im && (im instanceof HTMLCanvasElement || typeof OffscreenCanvas !== "undefined" && im instanceof OffscreenCanvas));
  };
  const clear = (pos, b, w, h, surf, open, back, allowDisp) => {
    let miss = 0;
    const BK = back || (salon ? 0.9 : 0.6);
    for (const [a, c] of GRID) {
      const p = v3add(v3add(pos, b.x, a * w), b.y, c * h), dv = v3sub(p, eye), dist = Math.hypot(dv[0], dv[1], dv[2]), d = v3n(dv), hit = c0(eye, d);
      if (hit && hit.t < dist - 0.04) {
        stats.tried.push("擋 " + desc(hit.o) + " " + (dist - hit.t).toFixed(2));
        return false;
      }
      if (!allowDisp && hit && hit.t < dist + 0.3 && isDisp(hit.o)) {
        stats.tried.push("蓋到原有螢幕 " + desc(hit.o));
        return false;
      }
      if (open && c <= 0 && hit && hit.t < dist + 0.8) {
        stats.tried.push("後面有東西 " + desc(hit.o));
        return false;
      }
      if (surf && (!hit || hit.t > dist + BK) && ++miss > (salon ? 2 : 0)) {
        stats.tried.push("沒貼牆 " + (hit ? (hit.t - dist).toFixed(2) : "空"));
        return false;
      }
      const [nx, ny] = project(cam, p);
      if (Math.abs(nx) > 0.97 || ny < -0.86 || ny > (salon ? 0.9 : 0.95)) {
        stats.tried.push("出框");
        return false;
      }
      const el = document.elementFromPoint((nx + 1) / 2 * innerWidth, (1 - ny) / 2 * innerHeight);
      if (allowDisp && innerWidth > 960 && innerHeight > 640 && nx > -0.1 && el?.closest("#controls")) continue;
      if (el && el.tagName !== "CANVAS" && !el.closest("#mm1,#mm1open,#a21zoom")) {
        stats.tried.push("被介面蓋住 " + (el.id || el.tagName));
        return false;
      }
    }
    return true;
  };
  const hang = () => {
    const d = salon ? 1.5 : rear ? 1.1 : 0.95;
    for (const [nx, ny] of [[0.55, 0.5], [-0.55, 0.5], [0.45, 0.6], [-0.45, 0.6], [0.62, 0.38], [-0.62, 0.38], [0.35, 0.45], [-0.35, 0.45]]) {
      const r = rayOf(cam, nx, ny), hit = c0(r.o, r.d);
      if (hit && hit.t < d + 0.15) {
        stats.tried.push("吊掛前面有東西");
        continue;
      }
      const pos = v3add(r.o, r.d, d), z = v3n(v3sub(eye, pos)), zh = v3n([z[0], 0, z[2]]), x = v3n(v3cross(up, zh)), y = up;
      const w = Math.max(salon ? 0.3 : 0.16, Math.min(salon ? 0.6 : 0.36, 0.7 * frac * 2 * d * hw)), h = w * SCR_H / SCR_W;
      if (clear(pos, { x, y, z: zh }, w, h, false, false)) return { pos, b: { x, y, z: zh }, w, h, mode: salon ? "吊掛・車內上方" : rear ? "吊掛・後窗上方" : "吊掛・窗邊上方", hitObj: null, stats };
    }
    return null;
  };
  if (hangOnly) return hang() || { fail: "吊掛也找不到空位", stats };
  if (!salon && !forceWall && (!driverless || forceStand)) {
    const side = e[12] > 0.3 ? -1 : 1, hits = [];
    {
      const quads = [];
      sc.traverse((o) => {
        if (!o.isMesh || o.userData.mm2 || !isDisp(o)) return;
        for (let p = o; p; p = p.parent) if (!p.visible) return;
        const pos = o.geometry && o.geometry.attributes.position;
        if (!pos || pos.count > 400) return;
        const E = o.matrixWorld.elements, P = (k) => {
          const x2 = pos.getX(k), y2 = pos.getY(k), z = pos.getZ(k);
          return [E[0] * x2 + E[4] * y2 + E[8] * z + E[12], E[1] * x2 + E[5] * y2 + E[9] * z + E[13], E[2] * x2 + E[6] * y2 + E[10] * z + E[14]];
        };
        const all = Array.from({ length: pos.count }, (_, k) => P(k)), ix = o.geometry.index;
        const c02 = [0, 1, 2].map((k) => all.reduce((s, p) => s + p[k], 0) / all.length);
        let N = [0, 0, 0];
        const tri = ix ? ix.count : pos.count;
        for (let t = 0; t + 2 < tri; t += 3) {
          const A2 = all[ix ? ix.getX(t) : t], B2 = all[ix ? ix.getX(t + 1) : t + 1], C = all[ix ? ix.getX(t + 2) : t + 2], cr = v3cross(v3sub(B2, A2), v3sub(C, A2));
          const toC0 = v3sub(eye, A2), sg = v3dot(cr, toC0) < 0 ? -1 : 1;
          N = v3add(N, cr, sg);
        }
        let n = v3n(N);
        if (!Number.isFinite(n[0]) || Math.hypot(...N) < 1e-9) return;
        const toC = v3n(v3sub(eye, c02));
        if (v3dot(n, toC) < 0.35 || Math.hypot(...v3sub(eye, c02)) > 1.8) return;
        const dev = Math.max(...all.map((p) => Math.abs(v3dot(v3sub(p, c02), n))));
        if (dev > 0.05) return;
        const x = v3n(v3cross(up, n)), y = v3cross(n, x);
        if (!Number.isFinite(x[0])) return;
        const ux = all.map((p) => v3dot(v3sub(p, c02), x)), uy = all.map((p) => v3dot(v3sub(p, c02), y));
        let x0 = Math.min(...ux), x1 = Math.max(...ux);
        const y0 = Math.min(...uy), y1 = Math.max(...uy), h = y1 - y0;
        if ((x1 - x0) / h > 2.4) {
          const k = Math.round((x1 - x0) / h / 1.9), sw = (x1 - x0) / k;
          if (side > 0) x0 = x1 - sw;
          else x1 = x0 + sw;
        }
        const w = x1 - x0;
        if (w < 0.12 || w > 0.6 || h < 0.06 || w / h > 3.2 || w / h < 0.9) return;
        const cc = v3add(v3add(c02, x, (x0 + x1) / 2), y, (y0 + y1) / 2), pr = project(cam, cc);
        quads.push({ c: cc, n, x, y, w, h, o, nx: pr[0], dev });
      });
      quads.sort((a, b) => (b.nx - a.nx) * side);
      stats.tried.push("儀表螢幕 " + quads.length + " 面");
      for (const Q of quads) {
        const pos = v3add(Q.c, Q.n, Q.dev + 4e-3), b = { x: Q.x, y: Q.y, z: Q.n };
        if (clear(pos, b, Q.w * 0.98, Q.h * 0.98, false, false, 0, true)) return { pos, b, w: Q.w, h: Q.h, ch: Math.max(160, Math.min(SCR_H, Math.round(SCR_W * Q.h / Q.w))), mode: "儀表板螢幕", hitObj: Q.o, stats };
        stats.tried.push("儀表螢幕不行");
      }
    }
    for (const cx of [0.55, 0.47, 0.63, 0.4, 0.7, 0.28, 0.14, 0, -0.4, -0.55]) {
      let found = null;
      for (let ny = 0.05; ny > -0.95; ny -= 0.02) {
        const r = rayOf(cam, cx * side, ny), hit = c0(r.o, r.d);
        if (!hit || hit.t > 2.4) continue;
        if (hit.n[1] > 0.45) {
          if (!isDisp(hit.o)) found = { hit: v3add(r.o, r.d, hit.t), t: hit.t, o: hit.o, n: hit.n };
          break;
        }
      }
      stats.tried.push([cx * side, found ? +found.t.toFixed(2) : null]);
      if (found) hits.push(found);
    }
    for (const found of hits) for (const K2 of [1, 0.8]) {
      const w = Math.max(0.16, Math.min(0.4, frac * 2 * found.t * hw)) * K2, h = w * SCR_H / SCR_W, toCam = v3n(v3sub(eye, found.hit));
      for (const bl of [0.5, 0.35, 0.65]) {
        const z = v3n(v3add(v3add([0, 0, 0], found.n, 1 - bl), toCam, bl)), x = v3n(v3cross(up, z)), y = v3cross(z, x);
        for (const an of [1, 0, -1]) {
          const pos = v3add(v3add(found.hit, y, an * h / 2), z, 6e-3);
          if (clear(pos, { x, y, z }, w, h, true, false, 0.22)) {
            const pa = project(cam, v3add(pos, y, -h / 2)), pb = project(cam, v3add(pos, y, h / 2)), pc = project(cam, v3add(pos, x, -w / 2)), pd = project(cam, v3add(pos, x, w / 2));
            const ph = Math.abs(pb[1] - pa[1]) / 2 * innerHeight, pw = Math.abs(pd[0] - pc[0]) / 2 * innerWidth;
            if (ph >= 50 && pw >= 80) return { pos, b: { x, y, z }, w, h, mode: "嵌入駕駛台", hitObj: found.o, stats };
            stats.tried.push("嵌入太扁 " + Math.round(pw) + "×" + Math.round(ph));
          }
        }
      }
    }
    if (noStand) return { fail: "駕駛台嵌不進去", stats };
    for (const found of hits) {
      const w = Math.max(0.16, Math.min(0.4, frac * 2 * found.t * hw)), h = w * SCR_H / SCR_W;
      const toCam = v3n(v3sub(eye, found.hit)), zf = v3n([toCam[0], 0, toCam[2]]), tilt = 12 * Math.PI / 180;
      const z = v3n(v3add(zf, up, Math.tan(tilt))), x = v3n(v3cross(up, z)), y = v3cross(z, x);
      const pos = v3add(v3add(found.hit, y, h / 2 + 0.05), zf, 0.01);
      if (Math.abs(project(cam, pos)[0]) < 0.3) {
        stats.tried.push("立在前窗正中");
        continue;
      }
      if (clear(pos, { x, y, z }, w, h, false)) return { pos, b: { x, y, z }, w, h, mode: "立在駕駛台", stand: 0.05, hitObj: found.o, stats };
      stats.tried.push("擋住");
    }
    return { fail: "駕駛台找不到台面", stats };
  }
  const cand = salon ? [[0.7, 0], [-0.7, 0], [0.66, -0.12], [-0.66, -0.12], [0.72, 0.12], [-0.72, 0.12], [0.6, 0], [-0.6, 0], [0.78, 0], [-0.78, 0], [0.55, -0.08], [-0.55, -0.08], [0.84, -0.05], [-0.84, -0.05], [0.75, 0.35], [-0.75, 0.35], [0.68, 0.42], [-0.68, 0.42], [0.8, 0.25], [-0.8, 0.25], [0.6, 0.45], [-0.6, 0.45], [0.85, 0.3], [-0.85, 0.3], [0.4, 0.62], [-0.4, 0.62], [0.3, 0.58], [-0.3, 0.58], [0.5, 0.66], [-0.5, 0.66], [0.35, 0.48], [-0.35, 0.48], [0.2, 0.5], [-0.2, 0.5], [0.25, 0.42], [-0.25, 0.42], [0, 0.5], [0, 0.42]] : [[-0.79, 0], [0.79, 0], [-0.76, 0.3], [0.76, 0.3], [-0.7, 0.62], [0.7, 0.62], [-0.6, 0.72], [0.6, 0.72], [-0.5, 0.85], [0.5, 0.85], [-0.3, 0.85], [-0.72, -0.4], [0.72, -0.4], [-0.6, -0.62], [0.6, -0.62]];
  for (const [nx, ny] of cand) {
    const r = rayOf(cam, nx, ny), hit = c0(r.o, r.d);
    stats.tried.push([nx, ny, hit ? +hit.t.toFixed(2) : null, hit && desc(hit.o)]);
    if (!hit || hit.t > (salon ? 6.5 : 3) || hit.o.material && [].concat(hit.o.material)[0].isShaderMaterial) continue;
    {
      const hm = [].concat(hit.o.material)[0], im = hm && hm.map && hm.map.image;
      if (salon && im && (im instanceof HTMLCanvasElement || typeof OffscreenCanvas !== "undefined" && im instanceof OffscreenCanvas)) {
        stats.tried.push("原有看板");
        continue;
      }
    }
    const hp = v3add(r.o, r.d, hit.t), toCam = v3n(v3sub(eye, hp)), zh = v3n([toCam[0], 0, toCam[2]]);
    const w = Math.max(salon ? 0.3 : 0.16, Math.min(salon ? 0.85 : 0.45, (salon ? 0.75 : 0.85) * frac * 2 * hit.t * hw)), h = w * SCR_H / SCR_W;
    let x, y, z, pos0, surf;
    if (hit.n[1] < -0.6) {
      z = zh;
      x = v3n(v3cross(up, z));
      y = up;
      pos0 = v3add(v3add(hp, up, -(h / 2 + 0.04)), zh, 0.02);
      surf = false;
    } else if (Math.abs(hit.n[1]) < 0.5 && (!salon || Math.max(hit.bb[3] - hit.bb[0], hit.bb[5] - hit.bb[2]) > 2.5)) {
      const nh = v3n([hit.n[0], 0, hit.n[2]]);
      z = v3n(v3add(v3add([0, 0, 0], nh, salon ? 0.7 : 0.6), zh, salon ? 0.3 : 0.4));
      x = v3n(v3cross(up, z));
      y = up;
      pos0 = v3add(hp, nh, 0.02 + w / 2 * Math.abs(v3dot(x, nh)));
      surf = true;
    } else continue;
    let ok = null;
    for (const dl of [0, 0.05, 0.12, 0.2, 0.3]) {
      const pos2 = v3add(pos0, toCam, dl);
      if (clear(pos2, { x, y, z }, w, h, surf, !surf)) {
        ok = pos2;
        break;
      }
    }
    const pos = ok;
    if (ok) return { pos, b: { x, y, z }, w, h, mode: (surf ? "" : "吊掛・") + (salon ? "車內牆面" : "前窗旁牆面"), hitObj: hit.o, stats };
  }
  if (salon || forceStand) {
    const r = hang();
    if (r) return r;
  }
  return { fail: "牆面找不到空位", stats };
}
function makeScreen() {
  const options = new URLSearchParams(location.search);
  const tail = Number(options.get("scr22tail") || 0);
  const pool = {};
  const SP = {}, ME = {}, RO = { set: () => true, deleteProperty: () => true };
  const S = { spots: new Proxy(SP, RO), meshes: new Proxy(ME, RO), all: [], ctor: null, cur: null, last: 0, paints: 0, active: false, why: "", ms: [] };
  function findCtors() {
    if (S.ctor) return S.ctor;
    const gl = window.mm2gl;
    if (!gl) return null;
    const c = {};
    for (const r of [gl.cab, gl.world]) r && r.sc.traverse((o) => {
      if (o.isMesh && o.type === "Mesh" && !c.Mesh) c.Mesh = o.constructor;
      const g = o.geometry;
      if (g && g.type === "BufferGeometry" && !c.Geo) {
        c.Geo = g.constructor;
        const p = g.attributes.position;
        if (p && !p.isInterleavedBufferAttribute) c.Attr = p.constructor;
      }
      for (const m of [].concat(o.material || [])) {
        if (m.type === "MeshBasicMaterial" && !c.Basic) c.Basic = m.constructor;
        for (const k of ["map", "emissiveMap"]) {
          const t = m[k];
          if (t && t.isTexture && !t.isDataTexture && !t.isCompressedTexture && !t.isCubeTexture && !t.isVideoTexture && !t.isDepthTexture && !t.isFramebufferTexture && !t.isData3DTexture && !t.isDataArrayTexture && !t.isRenderTargetTexture && !c.Tex) c.Tex = t.constructor;
        }
      }
    });
    if (c.Mesh && c.Geo && c.Attr && c.Basic && c.Tex) S.ctor = c;
    else S.why = "找不到 three.js 建構子：只有 " + Object.keys(c).join(",");
    return S.ctor;
  }
  function surf(c, ch) {
    if (pool[ch]) return pool[ch];
    const cv = document.createElement("canvas");
    cv.width = SCR_W;
    cv.height = ch;
    const tex = new c.Tex(cv);
    tex.colorSpace = "srgb";
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return pool[ch] = { cv, tex, mat: new c.Basic({ map: tex, toneMapped: false, fog: false }) };
  }
  function quad(c, x0, y0, x1, y1, z, uv) {
    const g = new c.Geo();
    g.setAttribute("position", new c.Attr(new Float32Array([x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z]), 3));
    g.setAttribute("uv", new c.Attr(new Float32Array(uv || [0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setAttribute("normal", new c.Attr(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeBoundingSphere();
    return g;
  }
  function lcd(c, spot, w, h) {
    if (!spot.full) return quad(c, -w, -h, w, h, 0);
    const [l, t] = spot.stats.crop, { w: W, h: H } = spot.full;
    const x = -w - l * W, y = h + t * H, z = -7e-4;
    const g = new c.Geo();
    g.setAttribute("position", new c.Attr(new Float32Array([x, y - H, z, x + W, y - H, z, x + W, y, z, x, y, z, -w, -h, 0, w, -h, 0, w, h, 0, -w, h, 0]), 3));
    g.setAttribute("uv", new c.Attr(new Float32Array([3e-3, 3e-3, 3e-3, 3e-3, 3e-3, 3e-3, 3e-3, 3e-3, 0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  function build2(c, spot, parent) {
    const w = spot.w / 2, h = spot.h / 2;
    const sf = surf(c, spot.ch || SCR_H), m = new c.Mesh(spot.rail ? housing(c, spot) : lcd(c, spot, w, h), sf.mat);
    m.name = "A21 車上螢幕";
    m.userData.mm2 = 1;
    m.userData.surf = sf;
    m.renderOrder = 2;
    const { x, y, z } = spot.b, p = spot.pos, W = [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1];
    parent.updateMatrixWorld(true);
    const L = mul4(inv4(parent.matrixWorld.elements), W);
    m.matrixAutoUpdate = false;
    m.matrix.fromArray(L);
    m.matrixWorldNeedsUpdate = true;
    parent.add(m);
    m.updateMatrixWorld(true);
    if (spot.stand) {
      const st = spot.case22 ? stand22(c, spot) : new c.Mesh(quad(c, -w * 0.12, -h - spot.stand - 0.01, w * 0.12, -h + 0.02, -6e-3), new c.Basic({ color: 1777705, toneMapped: false, fog: false }));
      st.userData.mm2 = 1;
      st.matrixAutoUpdate = false;
      st.matrix.fromArray(L);
      st.matrixWorldNeedsUpdate = true;
      parent.add(st);
      m.userData.stand = st;
    }
    return m;
  }
  function tick(line) {
    const gl = window.mm2gl, R = window.ride;
    if (!gl || !gl.cab || !R || !R.state) {
      S.active = false;
      return false;
    }
    const view = R.state.view, cab = gl.cab, cam = cab.cam;
    const rear = !!R.state.rear90;
    const lowRail = /^(ntdlrt-VB?|ntalrt-K|krtc-C|sanying-LB)-/.test(line);
    const phone = innerWidth <= 560 && innerWidth < innerHeight;
    const compact = innerWidth > 560 && (innerWidth <= 960 || innerHeight <= 640);
    const key = (phone ? "phone/" : compact ? "compact/" : innerWidth >= 960 ? "wide/" : "") + view + (rear ? "R" : "") + "|" + cab.sc.uuid + "|" + cam.aspect.toFixed(3);
    S.key = key;
    if (S.cab && (S.cab !== cab.sc || S.aspect !== cam.aspect || S.phone !== phone || S.compact !== compact) && !R.changing) {
      for (const m of S.all) {
        const foot = m.userData.stand;
        if (foot) {
          foot.removeFromParent();
          foot.geometry.dispose();
          foot.material.dispose();
        }
        m.removeFromParent();
        m.geometry.dispose();
      }
      S.all.length = 0;
      for (const k in SP) delete SP[k];
      for (const k in ME) delete ME[k];
    }
    S.aspect = cam.aspect;
    S.phone = phone;
    S.compact = compact;
    const curM = S.meshes[key];
    for (const m of S.all) {
      m.visible = m === curM;
      if (m.userData.stand) m.userData.stand.visible = m.visible;
    }
    if (rear ? !tail : view !== "pano" || DRIVERLESS.test(line)) {
      S.cab = cab.sc;
      S.active = false;
      S.cur = null;
      S.keys = [];
      return false;
    }
    if (S.spots[key] === void 0) {
      if (R.changing || R.state.drag) {
        S.active = false;
        return false;
      }
      const c = findCtors();
      if (!c) {
        S.active = false;
        return false;
      }
      const t0 = performance.now();
      let spot;
      const att = S.attempts = [];
      const FS = (...a) => {
        const r = findSpot(...a);
        att.push({ a: a.slice(3), fail: r.fail || null, mode: r.mode || null, tried: (r.stats && r.stats.tried || []).map((t) => typeof t === "string" ? t : JSON.stringify(t)).slice(0, 80) });
        return r;
      };
      try {
        const front = !rear && view === "pano";
        const panel = front && (onPanel(cab, line) || onPhonePanel(cab, line) || onMetroPanel(cab, line, R.state.fleet39?.id) || onRailPanel(cab, line, R.state.fleet39?.id));
        if (panel) spot = panel;
        else if (front) {
          spot = FS(cab, view, line, 1, false, false, true);
          if (spot.stand || !["儀表板螢幕", "嵌入駕駛台"].includes(spot.mode)) spot = { fail: "可見範圍內無合用儀表" };
        } else {
          if (phone) {
            const salon = view === "salon";
            if (phoneChoice === "1") {
              const sideView = rear || salon, low = !sideView && /^(thsr-|tra-)/.test(line);
              const span = 0.36, ch = low ? 314 : 388;
              const level = sideView ? 0.29 : low ? 0.752 : DRIVERLESS.test(line) ? 0.713 : 0.694;
              const top = sideView ? level : Math.min(level, 1 - 116 / innerHeight - span * cam.aspect * ch / 512);
              spot = mountPoint(cam, {
                side: sideView ? 1 : -1,
                level: true,
                span,
                top,
                ch,
                depth: salon ? 0.25 : 0.27,
                mode: rear ? "後窗柱" : salon ? "車內側牆" : "駕駛台側座"
              });
            } else if (rear || salon) {
              const depth = R.state.fleet39?.id === "alishan-dl" ? 0.25 : salon ? lowRail ? 0.43 : 1.12 : 0.56;
              spot = mountPoint(cam, { top: 0.29, span: Math.min(0.32, 0.136 / cam.aspect), depth, mode: rear ? "後窗柱" : "車內側牆" });
            } else {
              const low = /^(thsr-|tra-)/.test(line);
              spot = mountPoint(cam, { side: -1, depth: 0.42, top: low ? 0.752 : DRIVERLESS.test(line) ? 0.713 : 0.694, span: Math.min(0.308, 0.139 / cam.aspect), short: low, mode: "駕駛台側座" });
            }
          } else if (compact) {
            const salon = view === "salon", sideView = rear || salon, portrait = innerWidth < innerHeight;
            const top = portrait ? sideView ? 0.26 : 0.664 : sideView ? 0.29 : 0.36;
            spot = mountPoint(cam, {
              side: sideView ? 1 : -1,
              top,
              span: portrait ? 0.238 : Math.min(0.2, 0.322 / cam.aspect),
              margin: portrait ? 0.052 : sideView ? 0.095 : 0.056,
              depth: rear ? 0.56 : salon ? 0.25 : 0.21,
              level: true,
              mode: rear ? "後窗柱" : salon ? "車內側牆" : portrait ? "駕駛台側座" : "前窗左柱"
            });
          } else if (rear) {
            const portrait = innerWidth < innerHeight;
            const side = /^mrt-(BR|Y)-|^krtc-K/.test(line) ? -1 : 1;
            spot = mountPoint(cam, portrait ? { side: 1, top: 0.21, span: 0.32, mode: "後窗柱" } : { side, top: 0.225, span: Math.min(0.19, 0.36 / cam.aspect), mode: "後窗柱" });
          } else if (innerWidth >= 960 && cam.aspect > 1 && view === "salon" && (lowRail || /^tmrt-TG-/.test(line)))
            spot = mountPoint(cam, { side: 1, span: Math.min(0.19, 0.34 / cam.aspect), top: 0.236, depth: 0.43, mode: "客室側架" });
          else if (innerWidth >= 960 && cam.aspect > 1 && view === "pano" && /^krtc-K[RO]-/.test(line))
            spot = mountPoint(cam, { side: -1, span: Math.min(0.154, 0.28 / cam.aspect), margin: 0.025, top: 0.31, depth: 0.45, mode: "前窗左柱" });
          else spot = FS(cab, view, line, 1, false, false, true);
          if (!rear && spot.fail && view !== "salon" && !DRIVERLESS.test(line)) spot = FS(cab, view, line, 1, false, true);
          if (!rear && spot.fail && view !== "salon") spot = FS(cab, view, line, 0.7, false, true);
          if (!rear && spot.fail && view !== "salon") spot = FS(cab, view, line, 0.85, true);
          if (!phone && !compact && innerWidth >= 960 && cam.aspect > 1 && !spot.fail) {
            if (rear && (tail === 1 || tail === 2 || tail === 3)) spot = selectRear(cam, line, tail, spot);
            else if (!rear && view === "pano") {
              if (spot.mode === "儀表板螢幕" && ["c371", "c381"].includes(R.state.fleet39?.id)) {
                const w = spot.w * 2 / 3;
                spot = { ...spot, w, pos: v3add(spot.pos, spot.b.x, (spot.w - w) / 2), ch: Math.min(SCR_H, Math.round(SCR_W * spot.h / w)) };
              }
              if (/^tymc-A-/.test(line)) spot = selectCab(cam, line, spot);
            }
          }
        }
      } catch (e) {
        spot = { fail: String(e && e.message || e) };
      }
      S.ms.push(+(performance.now() - t0).toFixed(1));
      SP[key] = spot;
      if (spot && !spot.fail) {
        let par = spot.hitObj;
        while (par && par.parent && par.parent !== cab.sc) par = par.parent;
        if (!par || par.parent !== cab.sc) par = cab.sc;
        ME[key] = build2(c, spot, par);
        S.all.push(ME[key]);
        S.last = 0;
      } else S.why = spot && spot.fail;
    }
    S.cab = cab.sc;
    S.active = !!S.meshes[key];
    S.cur = S.active ? S.meshes[key].userData.surf : null;
    return S.active;
  }
  return { S, tick };
}
const D = { rim: "#05070B", glass: "#0B1222", band: "#14203A", ink: "#ECF0F8", muted: "#9AAACB", faint: "#64789C", navy: "#8DB3EC", key: "#18253F", keyOn: "#203A63", keyLine: "#2C4472", led: "#5BE38C", ledOff: "#3A4766", amber: "#FFC861" };
function shorten(x, s, maxW) {
  if (x.measureText(s).width <= maxW) return s;
  while (s.length > 1 && x.measureText(s + "…").width > maxW) s = s.slice(0, -1);
  return s + "…";
}
function drawKey(x, k, th) {
  const on = k.on === true, dis = !!k.dis;
  x.save();
  x.globalAlpha = dis ? 0.45 : 1;
  rr(x, k.x0, k.y0, k.x1 - k.x0, k.y1 - k.y0, 10);
  x.fillStyle = on ? D.keyOn : D.key;
  x.fill();
  x.lineWidth = 2;
  x.strokeStyle = on ? "#4F78B8" : D.keyLine;
  x.stroke();
  const cy = (k.y0 + k.y1) / 2;
  let tx = k.x0 + 14;
  if (k.icon) {
    x.fillStyle = D.ink;
    icon21(x, k.icon, (k.x0 + k.x1) / 2, cy, (k.fs || 24) * 1.15);
    x.restore();
    return;
  }
  if (k.on !== void 0 && k.on !== null) {
    x.beginPath();
    x.arc(tx + 5, cy, 6.5, 0, 7);
    x.fillStyle = on ? D.led : D.ledOff;
    x.fill();
    if (on) {
      x.beginPath();
      x.arc(tx + 5, cy, 11, 0, 7);
      x.fillStyle = "rgba(91,227,140,.22)";
      x.fill();
    }
    tx += 20;
  }
  x.textAlign = "left";
  x.textBaseline = "middle";
  x.fillStyle = D.ink;
  x.font = "700 " + (k.fs || 19) + "px " + FONT;
  const lab = k.val ? k.label + " " : k.label;
  x.fillText(shorten(x, lab, k.x1 - tx - 8), tx, cy + 1);
  if (k.val) {
    const w = x.measureText(lab).width;
    x.fillStyle = D.amber;
    x.font = "800 " + (k.fs || 19) + "px " + FONT;
    x.fillText(shorten(x, k.val, k.x1 - tx - w - 8), tx + w, cy + 1);
  }
  x.restore();
}
function paintDash(cv, g, h, ctl, board = false) {
  const x = cv.getContext("2d"), W = cv.width, H = cv.height, B = 8, keys = [], labels = [];
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = D.rim;
  x.fillRect(0, 0, W, H);
  x.save();
  rr(x, B, B, W - 2 * B, H - 2 * B, 7);
  x.clip();
  x.fillStyle = D.glass;
  x.fillRect(B, B, W - 2 * B, H - 2 * B);
  const s = h.s, i = nextIdx(g, s), n = g.st.length, nx = g.st[Math.min(i, n - 1)], col = lighten(g.color, 0.12);
  const LW = Math.round(W * 0.5), RX = B + LW + 6;
  x.fillStyle = D.band;
  x.fillRect(B, B, LW, H - 2 * B);
  x.fillStyle = col;
  x.fillRect(B, B, 8, H - 2 * B);
  x.textBaseline = "alphabetic";
  x.textAlign = "left";
  x.fillStyle = D.muted;
  x.font = (board ? "800 29px " : "700 19px ") + FONT;
  x.fillText(h.title, B + 20, B + (board ? 30 : 26));
  x.textAlign = "right";
  x.fillStyle = D.navy;
  x.font = (board ? "800 29px " : "800 22px ") + FONT;
  if (h.title === "下一站") x.fillText(fmtKm(h.left), B + LW - 10, B + (board ? 30 : 26), board ? 112 : 142);
  x.textAlign = "left";
  x.fillStyle = D.ink;
  x.font = (board ? "900 54px " : "900 46px ") + FONT;
  x.fillText(nx.name, B + 18, B + (board ? 80 : 78), LW - 30);
  x.fillStyle = D.muted;
  x.font = "600 17px " + FONT;
  x.fillText(shorten(x, "往 " + g.st[n - 1].name, LW - 30), B + 20, B + 104);
  const ly0 = B + 120, lh = Math.max(26, (H - B - 8 - ly0) / 2);
  for (let k = 1; k <= 2; k++) {
    const j = i + k;
    if (j >= n) break;
    const y = ly0 + lh * (k - 0.5);
    x.beginPath();
    x.arc(B + 28, y, 7, 0, 7);
    x.lineWidth = 4;
    x.strokeStyle = col;
    x.stroke();
    x.fillStyle = D.ink;
    x.font = "700 24px " + FONT;
    x.textBaseline = "middle";
    x.fillText(shorten(x, g.st[j].name, LW - 120), B + 46, y + 1);
    x.fillStyle = D.faint;
    x.font = "600 17px " + FONT;
    x.textAlign = "right";
    x.fillText(fmtKm(Math.max(0, g.st[j].s - s)), B + LW - 10, y + 1);
    x.textAlign = "left";
    labels.push(g.st[j].name);
  }
  const mu = ctl.music, RW = W - B - RX, mh = Math.round((H - 2 * B) * 0.3);
  x.textBaseline = "middle";
  x.fillStyle = mu.playing ? D.amber : D.faint;
  icon21(x, "note", RX + 12, B + mh / 2, 21);
  x.fillStyle = mu.ok ? D.ink : D.faint;
  x.font = (board ? "800 27px " : "700 16px ") + FONT;
  x.fillText(shorten(x, mu.ok ? mu.playing ? mu.title || "背景音樂" : "音樂暫停" : "音樂在地圖頁", RW - (mu.ok ? 104 : 28)), RX + 26, B + mh / 2, RW - (mu.ok ? 126 : 28));
  if (mu.ok) keys.push({ id: "music", x0: W - B - 100, y0: B + 4, x1: W - B - 52, y1: B + mh - 2, icon: mu.playing ? "pause" : "play", fs: board ? 29 : 20 }, { id: "next", x0: W - B - 48, y0: B + 4, x1: W - B - 2, y1: B + mh - 2, icon: "next", fs: board ? 29 : 20 });
  const gy0 = B + mh + 4, gh = (H - B - 4 - gy0 - 6) / 2;
  ctl.toggles.forEach((t, j) => keys.push({ ...t, x0: RX, y0: gy0 + j * (gh + 6), x1: W - B - 2, y1: gy0 + j * (gh + 6) + gh, fs: board ? 36 : 24 }));
  for (const k of keys) drawKey(x, k);
  x.restore();
  const gr = x.createLinearGradient(0, 0, W * 0.6, H);
  gr.addColorStop(0, "rgba(255,255,255,.06)");
  gr.addColorStop(0.35, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  rr(x, B, B, W - 2 * B, H - 2 * B, 7);
  x.fill();
  return { labels, keys: keys.map((k) => ({ id: k.id, x0: k.x0, y0: k.y0, x1: k.x1, y1: k.y1, dis: !!k.dis })) };
}
function paintLarge22(cv, g, h, ctl) {
  const x = cv.getContext("2d"), W = cv.width, H = cv.height, small = H < 350;
  const i = nextIdx(g, h.s), n = g.st.length, nx = g.st[Math.min(i, n - 1)], after = g.st[i + 1];
  const col = lighten(g.color, 0.18), mu = ctl.music;
  function label(s, l, y2, size, limit, color = D.ink, right = false) {
    x.font = "800 " + size + "px " + FONT;
    x.fillStyle = color;
    x.textAlign = right ? "right" : "left";
    x.textBaseline = "middle";
    let m = x.measureText(s);
    const ink = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent, need = size >= 76 ? 62 : 48;
    if (ink > 0 && ink < need) {
      x.font = "800 " + Math.ceil(size * need / ink) + "px " + FONT;
      m = x.measureText(s);
    }
    x.fillText(s, l, y2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2, limit);
  }
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = D.rim;
  x.fillRect(0, 0, W, H);
  x.fillStyle = D.glass;
  x.fillRect(8, 8, W - 16, H - 16);
  const split = small ? 142 : 166;
  x.fillStyle = D.band;
  x.fillRect(8, 8, W - 16, split - 8);
  x.fillStyle = col;
  x.fillRect(8, 8, 10, split - 8);
  label(h.title, 30, small ? 38 : 44, 56, 206, D.muted);
  if (h.title === "下一站") label(fmtKm(h.left), W - 20, small ? 38 : 44, 68, 240, D.navy, true);
  label(nx.name, 28, small ? 102 : 116, small ? 76 : 84, 464);
  if (after) {
    const y2 = small ? 170 : 205;
    x.fillStyle = col;
    x.fillRect(38, split, 8, y2 - split);
    x.beginPath();
    x.arc(42, y2, 14, 0, 7);
    x.fill();
    label(after.name, 74, y2, 56, 414);
  }
  const musicY = small ? 226 : 278;
  x.fillStyle = "#18253F";
  x.fillRect(8, musicY - (small ? 27 : 33), W - 16, small ? 54 : 66);
  x.fillStyle = mu.playing ? D.amber : D.muted;
  if (mu.playing) {
    x.fillRect(30, musicY - 17, 10, 34);
    x.fillRect(48, musicY - 17, 10, 34);
  } else {
    x.beginPath();
    x.moveTo(32, musicY - 17);
    x.lineTo(59, musicY);
    x.lineTo(32, musicY + 17);
    x.fill();
  }
  x.font = "800 56px " + FONT;
  const title = mu.ok ? mu.playing ? mu.title || "背景音樂" : "音樂暫停" : "音樂在地圖頁";
  label(shorten(x, title, 414), 74, musicY, 56, 414);
  const y = small ? 280 : 348;
  ctl.toggles.forEach((t, j) => {
    const l = j === 0 ? 34 : 221;
    x.fillStyle = t.on ? D.led : D.faint;
    x.beginPath();
    x.arc(l + 10, y, 9, 0, 7);
    x.fill();
    label(t.label, l + 31, y, 54, j === 0 ? 145 : 242, t.on ? D.ink : D.muted);
  });
  return { labels: after ? [after.name] : [], keys: [] };
}
function paintPhone(cv, g, h, ctl) {
  if (phoneChoice === "1") return paintLarge22(cv, g, h, ctl);
  const x = cv.getContext("2d"), W = cv.width, H = cv.height, B = 10, small = H < 400, labels = [];
  const i = nextIdx(g, h.s), n = g.st.length, nx = g.st[Math.min(i, n - 1)], col = lighten(g.color, 0.18);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = D.rim;
  x.fillRect(0, 0, W, H);
  x.fillStyle = D.glass;
  x.fillRect(B, B, W - 2 * B, H - 2 * B);
  x.fillStyle = D.band;
  x.fillRect(B, B, W - 2 * B, 142);
  x.fillStyle = col;
  x.fillRect(B, B, 12, 142);
  function text(s, px, py, size, space, ink = D.ink, right = false) {
    x.textAlign = right ? "right" : "left";
    x.textBaseline = "middle";
    x.font = "800 " + size + "px " + FONT;
    x.fillStyle = ink;
    if (py === 106) x.fillText(s, px, py, space);
    else x.fillText(shorten(x, s, space), px, py);
  }
  text(h.title, 38, 44, 39, 189, D.muted);
  if (h.title === "下一站") text(fmtKm(h.left), W - 26, 44, 40, 230, D.navy, true);
  text(nx.name, 34, 106, Math.min(80, Math.max(50, Math.floor(446 / nx.name.length))), 454);
  const count = Math.min(small ? 1 : 2, n - i - 1), gap = small ? 53 : 68;
  for (let k = 1; k <= count; k++) {
    const st = g.st[i + k], y = 152 + gap * (k - 0.5);
    x.fillStyle = col;
    x.fillRect(45, 152, 9, y - 152);
    x.beginPath();
    x.arc(49.5, y, 12, 0, 7);
    x.fill();
    text(st.name, 83, y + 3, small ? 41 : 49, 265);
    text(fmtKm(Math.max(0, st.s - h.s)), W - 24, y + 2, 34, 139, D.muted, true);
    labels.push(st.name);
  }
  const mu = ctl.music;
  x.fillStyle = "#18253F";
  x.fillRect(B, H - 113, W - 2 * B, 54);
  x.fillStyle = mu.playing ? D.amber : D.muted;
  icon21(x, "note", 45, H - 87, 38);
  text(mu.ok ? mu.playing ? mu.title || "背景音樂" : "音樂暫停" : "音樂在地圖頁", 80, H - 86, 37, 401);
  ctl.toggles.forEach((t, j) => {
    const l = j === 0 ? 44 : 232;
    x.fillStyle = t.on ? D.led : D.faint;
    x.beginPath();
    x.arc(l + 10, H - 35, 9, 0, 7);
    x.fill();
    text(t.label, l + 32, H - 34, 38, j === 0 ? 138 : 214, t.on ? D.ink : D.muted);
  });
  return { labels, keys: [] };
}
function paintScreen(cv, g, h, th, ctl, narrow) {
  if (narrow && innerWidth <= 560) return paintPhone(cv, g, h, ctl);
  const x = cv.getContext("2d"), W = cv.width, H = cv.height, B = 12, keys = [];
  if (H < SCR_H) return paintDash(cv, g, h, ctl);
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.fillStyle = D.rim;
  x.fillRect(0, 0, W, H);
  x.strokeStyle = "#2A3142";
  x.lineWidth = 2;
  rr(x, 3, 3, W - 6, H - 6, 16);
  x.stroke();
  x.save();
  rr(x, B, B, W - 2 * B, H - 2 * B, 9);
  x.clip();
  x.fillStyle = D.glass;
  x.fillRect(B, B, W - 2 * B, H - 2 * B);
  const s = h.s, i = nextIdx(g, s), n = g.st.length, nx = g.st[Math.min(i, n - 1)], col = lighten(g.color, 0.12);
  const HB = narrow ? 136 : 84;
  x.fillStyle = D.band;
  x.fillRect(B, B, W - 2 * B, HB);
  x.fillStyle = col;
  x.fillRect(B, B, 10, HB);
  x.textBaseline = "alphabetic";
  x.textAlign = "left";
  x.fillStyle = D.muted;
  x.font = "700 " + (narrow ? 26 : 20) + "px " + FONT;
  x.fillText(h.title, B + 26, B + (narrow ? 34 : 27));
  x.fillStyle = D.ink;
  x.font = "900 " + (narrow ? 66 : 44) + "px " + FONT;
  x.fillText(nx.name, B + 24, B + (narrow ? 110 : 74), W - 2 * B - (narrow ? 150 : 170));
  if (i < n) {
    x.textAlign = "right";
    x.fillStyle = D.navy;
    x.font = "800 " + (narrow ? 32 : 28) + "px " + FONT;
    if (h.title === "下一站") x.fillText(fmtKm(h.left), W - B - 14, B + (narrow ? 110 : 72));
    x.fillStyle = D.muted;
    x.font = "600 " + (narrow ? 24 : 18) + "px " + FONT;
    x.fillText(shorten(x, "往 " + g.st[n - 1].name, narrow ? 150 : 170), W - B - 14, B + (narrow ? 34 : 27));
  }
  let labels = [];
  const CY = narrow ? 318 : 300;
  if (narrow) {
    const y0 = B + HB + 12, rowH = (CY - 8 - y0) / 3, lx = B + 40;
    x.strokeStyle = col;
    x.lineWidth = 8;
    x.lineCap = "round";
    x.beginPath();
    x.moveTo(lx, y0);
    x.lineTo(lx, y0 + rowH * 2.5);
    x.stroke();
    for (let k = 1; k <= 3; k++) {
      const j = i + k;
      if (j >= n) break;
      const y = y0 + rowH * (k - 0.5);
      x.beginPath();
      x.arc(lx, y, 10, 0, 7);
      x.fillStyle = D.glass;
      x.fill();
      x.lineWidth = 5;
      x.strokeStyle = col;
      x.stroke();
      x.fillStyle = D.ink;
      x.font = "800 40px " + FONT;
      x.textAlign = "left";
      x.textBaseline = "middle";
      x.fillText(shorten(x, g.st[j].name, W - lx - 150), lx + 30, y + 2);
      x.fillStyle = D.muted;
      x.font = "600 26px " + FONT;
      x.textAlign = "right";
      x.fillText(fmtKm(Math.max(0, g.st[j].s - s)), W - B - 14, y + 2);
      labels.push(g.st[j].name);
    }
  } else {
    labels = paintRoute(x, g, s, i, n, B, B + HB, W - 2 * B, CY - 4 - B - HB, 2);
  }
  x.fillStyle = "#0E1729";
  x.fillRect(B, CY - 2, W - 2 * B, H - B - CY + 2);
  x.fillStyle = "#22304E";
  x.fillRect(B, CY - 2, W - 2 * B, 2);
  const mu = ctl.music, R1 = [CY + 6, CY + 50], R2 = [CY + 56, H - B - 6];
  x.textBaseline = "middle";
  x.textAlign = "left";
  const musicKeys = mu.ok && !narrow;
  x.fillStyle = mu.playing ? D.amber : D.faint;
  icon21(x, "note", B + 21, (R1[0] + R1[1]) / 2, 23);
  x.fillStyle = mu.ok ? D.ink : D.faint;
  x.font = "700 " + (narrow ? 24 : 19) + "px " + FONT;
  x.fillText(shorten(x, mu.ok ? mu.playing ? mu.title || "背景音樂" : "音樂暫停" + (mu.title ? " · " + mu.title : "") : "音樂在地圖頁", W - B - 12 - (musicKeys ? 150 : narrow ? 40 : 0) - B - 40), B + 40, (R1[0] + R1[1]) / 2 + 1);
  if (musicKeys) {
    keys.push({ id: "music", x0: W - B - 150, y0: R1[0], x1: W - B - 80, y1: R1[1], icon: mu.playing ? "pause" : "play", fs: 22 }, { id: "next", x0: W - B - 74, y0: R1[0], x1: W - B - 6, y1: R1[1], icon: "next", fs: 24 });
  } else if (narrow && mu.ok) {
    x.fillStyle = mu.playing ? D.amber : D.faint;
    icon21(x, mu.playing ? "pause" : "play", W - B - 26, (R1[0] + R1[1]) / 2, 25);
  }
  const cw = (W - 2 * B - 18) / 2;
  ctl.toggles.forEach((t, j) => keys.push({ ...t, x0: B + 6 + j * (cw + 6), y0: R2[0], x1: B + 6 + j * (cw + 6) + cw, y1: R2[1], fs: narrow ? 26 : 24 }));
  for (const k of keys) drawKey(x, k, th);
  x.restore();
  const gr = x.createLinearGradient(0, 0, W * 0.6, H);
  gr.addColorStop(0, "rgba(255,255,255,.07)");
  gr.addColorStop(0.35, "rgba(255,255,255,0)");
  x.fillStyle = gr;
  rr(x, B, B, W - 2 * B, H - 2 * B, 9);
  x.fill();
  return { labels, keys: narrow ? [] : keys.map((k) => ({ id: k.id, x0: k.x0, y0: k.y0, x1: k.x1, y1: k.y1, dis: !!k.dis })) };
}
export async function mount(variant) {
  const q = new URLSearchParams(location.search);
  await until(() => window.core90?.line && window.line90?.where && window.ride?.state);
  const core = window.core90, V = [1, 2, 3].includes(variant) ? variant : 1;
  const bgP = fetch(BG).then((r) => r.ok ? r.json() : null).catch(() => null);
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(LS) || "{}") || {};
  } catch {
  }
  const MODES = [0, 12e3, 4e4];
  let si = Number.isInteger(saved.si) && saved.si >= 0 && saved.si < MODES.length ? saved.si : 0, open = saved.open !== false;
  const save = () => {
    try {
      localStorage.setItem(LS, JSON.stringify({ si, open }));
    } catch {
    }
  };
  const css = document.createElement("style");
  css.id = "mm1css";
  css.textContent = `
 #mm1{position:fixed;z-index:1;font-family:${FONT};border-radius:12px;padding:6px;display:flex;flex-direction:column;gap:6px;transform-origin:100% 0;
  transition:opacity .22s ease,transform .26s cubic-bezier(.2,.8,.2,1),top .28s,background-color .6s,border-color .6s;border:1px solid var(--mm-line);background:var(--mm-paper);box-shadow:var(--mm-shadow);color:var(--mm-ink)}
 #mm1.shut{opacity:0;transform:scale(.55);pointer-events:none;visibility:hidden;transition:opacity .18s ease,transform .22s ease,visibility 0s .22s}
 #mm1 canvas{position:static;display:block;width:100%;border-radius:8px;cursor:default;touch-action:manipulation}
 #mm1 .row{display:grid;grid-template-columns:1fr auto auto;gap:5px}
 #mm1 .row>*{min-height:44px;min-width:44px;padding:0 10px;font:600 13px/1 ${FONT};border-radius:8px;border:1px solid var(--mm-line);background:var(--mm-paper);color:var(--mm-ink);display:flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap}
 #mm1 .row>*:hover{background:var(--mm-hover)}
 #mm1 .row>a{background:var(--mm-navy);border-color:var(--mm-navy);color:var(--mm-onnavy);font-weight:800;letter-spacing:.04em;box-shadow:0 2px 0 var(--mm-navy-deep)}
 #mm1 .row>a:hover{filter:brightness(1.08);background:var(--mm-navy)}
 #mm1 .row>a svg{width:15px;height:15px;flex:none}
 #mm1.narrow .row{grid-template-columns:1fr 44px 44px;gap:4px}
 #mm1.narrow .row>*{padding:0}
 #mm1.narrow .row>a{padding:0 6px;font-size:13px}
 #mm1.narrow .row>a svg{display:none}
 #mm1 .plate{border-radius:8px;border:2px solid var(--mm-frame);box-shadow:0 0 0 1px var(--mm-frame);background:linear-gradient(178deg,var(--mm-g1) 0%,var(--mm-g2) 72%,var(--mm-g3) 100%);overflow:hidden;text-align:center}
 #mm1 .plate .k{font:700 10px/1 ${FONT};letter-spacing:.18em;color:var(--mm-muted);padding-top:6px}
 #mm1 .plate .n{font:900 19px/1.25 ${FONT};letter-spacing:.12em;color:var(--mm-plateink);padding:1px 6px 3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #mm1 .plate .f{display:flex;justify-content:space-between;align-items:center;gap:6px;background:var(--mm-navyband);color:#FFFDF6;font:700 10.5px/1 ${FONT};padding:4px 7px;white-space:nowrap}
 #mm1 .plate .f span{overflow:hidden;text-overflow:ellipsis}
 #mm1 .plate .f i{flex:none;width:0;height:0;border:4px solid transparent;border-left:6px solid currentColor;border-right:0;opacity:.85}
 #mm1 .hud{display:flex;align-items:center;gap:7px;padding:2px 4px 0;font:700 12.5px/1.2 ${FONT};color:var(--mm-ink);white-space:nowrap;overflow:hidden}
 #mm1 .hud b{display:inline-block;width:11px;height:11px;box-sizing:border-box;border-radius:50%;border:2.5px solid var(--mm-col);flex:none}
 #mm1 .hud span{overflow:hidden;text-overflow:ellipsis}
 #mm1 .hud em{font-style:normal;color:var(--mm-muted);font-weight:600;margin-left:auto;font-size:11.5px}
 #mm1open{position:fixed;z-index:1;min-height:44px;min-width:44px;padding:0 14px 0 10px;border-radius:10px;border:1px solid var(--mm-line);background:var(--mm-paper);color:var(--mm-ink);box-shadow:var(--mm-shadow);
  font:700 13px/1 ${FONT};display:flex;align-items:center;gap:8px;transform-origin:100% 50%;transition:opacity .2s ease .08s,transform .24s cubic-bezier(.2,.8,.2,1) .08s,top .28s;cursor:pointer}
 #mm1open.shut{opacity:0;transform:scale(.6);pointer-events:none;visibility:hidden;transition:opacity .12s,transform .12s,visibility 0s .12s}
 #mm1open svg{width:26px;height:26px;flex:none}
 #mm1open span{max-width:9em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
 #mm1.shut,#mm1open.shut,#mm1 #mm1map{display:none!important}
 #mm1,#mm1open{box-sizing:border-box;transition:none;backdrop-filter:none;-webkit-backdrop-filter:none}
 #mm1 .hud,#mm1open{height:25px;box-sizing:border-box;font-size:14px;font-weight:800;color:var(--mm-ink);text-shadow:none}
 #mm1 .hud em{color:inherit;flex:none}
 #mm1 .row{display:flex!important;gap:4px}
 #mm1 .row>button{min-width:44px;flex:1;height:44px;min-height:44px;padding:0 2px;background:var(--mm-paper);color:var(--mm-navy);font-size:13px;font-weight:800;border:1px solid var(--mm-line);touch-action:manipulation}
 #mm1 .row>button[aria-pressed=true]{color:var(--mm-onnavy);background:var(--mm-navy);border-color:var(--mm-navy)}
 #mm1 .row>[data-k=mute]::before,#mm1 .row>[data-k=gaze]::before{content:"";flex:none;width:8px;height:8px;border-radius:50%;border:1.5px solid currentColor}
 #mm1 .row>[data-k][aria-pressed=true]:is([data-k=mute],[data-k=gaze])::before{background:currentColor}
 #mm1 .row>button:disabled{opacity:.5}
 #mm1.s22small .row+.row,#mm1.s22small .row>button:not(#mm1expand):not(#mm1x),#mm1.s22small .hud em{display:none!important}
 #mm1.s22small .hud{height:32px;box-sizing:border-box;padding:0 1px;gap:5px;line-height:16px}
 #mm1.s22end:not(.s22small) .hud span{display:flex;align-items:center;flex:1;min-width:0;height:32px;white-space:normal;overflow-wrap:anywhere;font-size:13px;line-height:15px;text-wrap:balance}
 #mm1.s22end:not(.s22small) .hud{height:32px;padding-top:0}
 #mm1.s22small .hud span{display:flex;align-items:center;flex:1;height:32px;line-height:15px;font-size:13px;white-space:normal;text-wrap:balance;overflow-wrap:anywhere;min-width:0}
 #mm1 .row>button:not([aria-pressed=true]):is(:hover,:active){background:var(--mm-hover)}
 #mm1.s22small .row>button,#mm1.s22wide .row>button{box-sizing:border-box;white-space:nowrap;min-height:44px;min-width:44px;height:44px}
 #mm1.s22small #mm1x{flex:0 0 44px}
 #mm1.s22wide .row>[data-k=gaze]{flex:1.5}
 #mm1.s22wide #mm1expand{flex:0 0 48px}`;
  document.head.appendChild(css);
  const box = document.createElement("div");
  box.id = "mm1";
  box.setAttribute("role", "region");
  box.setAttribute("aria-label", "縮小地圖");
  box.dataset.v = V;
  const plate = document.createElement("div");
  plate.className = "plate";
  plate.innerHTML = '<div class="k">下一站</div><div class="n"></div><div class="f"><span class="pv"></span><i></i><span class="to"></span></div>';
  const hud = document.createElement("div");
  hud.className = "hud";
  hud.innerHTML = "<b></b><span></span><em></em>";
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  const row = document.createElement("div");
  row.className = "row";
  const aMap = document.createElement("a");
  aMap.id = "mm1map";
  aMap.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5V4l-6 2.5z"/><path d="M9 4v13M15 6.5v13"/></svg>回地圖';
  aMap.setAttribute("aria-label", "回軌島地圖，看這班車");
  const bZ = document.createElement("button");
  bZ.id = "mm1z";
  bZ.type = "button";
  const bX = document.createElement("button");
  bX.id = "mm1x";
  bX.type = "button";
  bX.textContent = "收";
  bX.setAttribute("aria-label", "收起縮小地圖");
  row.append(aMap, bZ, bX);
  const alphaParam = Number(q.get("scr22a")), alpha = alphaParam >= 0.4 && alphaParam <= 0.9 ? alphaParam : 0.6;
  box.dataset.alpha = String(alpha);
  const soundRow = document.createElement("div");
  soundRow.className = "row";
  function cornerButton(id, title, text) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.k = id;
    b.setAttribute("aria-label", title);
    b.textContent = text;
    b.onclick = () => act(id);
    return b;
  }
  const music = cornerButton("music", "播放或暫停音樂", ""), nextSong = cornerButton("next", "換一首", "");
  music.innerHTML = svg21("note", "play");
  nextSong.innerHTML = svg21("next");
  row.prepend(music, nextSong);
  const sound = cornerButton("mute", "有聲", "有聲"), gaze = cornerButton("gaze", "自動轉頭", "自動轉頭");
  soundRow.append(sound, gaze);
  box.append(V === 2 ? plate : hud, cv, row, soundRow);
  const smallOption22 = q.get("scr22small") !== "0";
  let expanded22 = false, layout22 = "", more22 = null;
  if (smallOption22) {
    more22 = document.createElement("button");
    more22.id = "mm1expand";
    more22.type = "button";
    more22.addEventListener("click", () => {
      expanded22 = !expanded22;
      tick(true);
      if (more22.isConnected) more22.focus({ preventScroll: true });
    });
  }
  function setLayout22(mode) {
    if (layout22 === mode) return;
    layout22 = mode;
    const small = mode === "small", wide = mode === "wide";
    expanded22 = wide;
    box.classList.toggle("s22small", small);
    box.classList.toggle("s22wide", wide);
    if (V === 2) {
      if (small && plate.parentNode === box) plate.replaceWith(hud);
      else if (!small && hud.parentNode === box) hud.replaceWith(plate);
    }
    if (mode) {
      more22.textContent = wide ? "縮小" : "展開";
      more22.setAttribute("aria-expanded", String(wide));
      if (small) row.insertBefore(more22, bX);
      else soundRow.appendChild(more22);
    } else more22.remove();
    view = null;
    dirty = true;
  }
  let lastCorner = "";
  function syncCorner() {
    const c = ctl(), key = sig(c);
    if (key === lastCorner) return;
    lastCorner = key;
    for (const b of [sound, gaze]) {
      const t = c.toggles.find((t2) => t2.id === b.dataset.k);
      b.disabled = !t || !!t.dis;
      b.setAttribute("aria-pressed", String(!!t?.on));
      b.textContent=b.getAttribute('aria-label');
    }
    music.disabled = nextSong.disabled = !c.music.ok;
    music.innerHTML = svg21("note", c.music.playing ? "pause" : "play");
    music.setAttribute("aria-pressed", String(!!c.music.playing));
    music.title = c.music.title || "音樂";
  }
  const bO = document.createElement("button");
  bO.id = "mm1open";
  bO.type = "button";
  bO.setAttribute("aria-label", "打開縮小地圖");
  bO.innerHTML = '<svg viewBox="0 0 26 26"><circle cx="13" cy="13" r="12" fill="var(--mm-sea)" stroke="var(--mm-line)"/><path d="M4 18 C9 16 10 9 15 9 S20 6 23 5" fill="none" stroke="var(--mm-casing)" stroke-width="5" stroke-linecap="round"/><path d="M4 18 C9 16 10 9 15 9 S20 6 23 5" fill="none" stroke="var(--mm-col)" stroke-width="2.6" stroke-linecap="round"/><circle cx="12.4" cy="10.6" r="3.6" fill="var(--mm-red)" stroke="#FFFDF6" stroke-width="1.4"/></svg><span></span>';
  box.classList.add("shut");
  bO.classList.add("shut");
  document.body.append(box, bO);
  const ctx = cv.getContext("2d");
  let G = null, bg = null, dirty = true, theme = "", view = null, anim = 0, lastKey = "", stats = { n: 0, ms: [], max: 0 }, hlast = null;
  bgP.then((d) => {
    bg = d;
    if (d) {
      const bb = (a) => {
        let x0 = 1 / 0, y0 = 1 / 0, x1 = -1 / 0, y1 = -1 / 0;
        for (let i = 0; i < a.length; i += 2) {
          x0 = Math.min(x0, a[i]);
          x1 = Math.max(x1, a[i]);
          y0 = Math.min(y0, a[i + 1]);
          y1 = Math.max(y1, a[i + 1]);
        }
        return [x0, y0, x1, y1];
      };
      for (const l of d.lines) l.bb = bb(l.p);
      for (const r of d.land) r.bb = bb(r);
    }
    dirty = true;
  });
  const stationTitle = document.getElementById("l90next");
  function announce(g, h) {
    const w = window.line90.where(), st = g.st;
    let index = Math.min(st.length - 1, w.leg + (w.t < -1 ? 0 : 1));
    let title = w.t >= w.c.r ? index === st.length - 1 ? "終點" : "停靠" : w.t < -1 ? "停靠" : "下一站";
    const text = stationTitle?.textContent.trim().match(/^(下一站|停靠|終點)\s+(.+)$/);
    if (text) {
      let shown = st[index]?.name === text[2] ? index : st[w.leg]?.name === text[2] ? w.leg : st[w.leg + 1]?.name === text[2] ? w.leg + 1 : -1;
      if (shown === -1 && text[1] === "下一站") shown = st.findIndex((v, i) => i > w.leg + 1 && v.name === text[2]);
      if (shown !== -1) {
        index = shown;
        title = text[1];
      }
    }
    const left = title !== "下一站" ? 0 : Math.max(0, index === w.leg + 1 ? w.c.L - w.s : st[index].s - h.s);
    g.call = { s: h.s, index };
    h.title = title;
    h.left = left;
  }
  function here(g) {
    const L = window.live94;
    if (L?.at && L.simSec != null) {
      try {
        const r = L.at(L.simSec, core.leg);
        const s = r.Smap ?? r.S;
        if (Number.isFinite(s)) return { s, sim: L.simSec, train: L.train, atNow: L.atNow };
      } catch {
      }
    }
    const w = window.line90.where(), st = core.line.stations;
    return { s: st[w.leg].s + w.s, sim: null, train: null, atNow: false };
  }
  function mapHref() {
    const g = G || build(core), h = here(g), base = q.get("mini95map") || MAP_PROD;
    const u = new URL(base), p = u.searchParams, sched = /^(tra|thsr|afr)-/.test(g.id);
    if (h.train && sched) {
      p.set("train", h.train);
      if (!h.atNow) p.set("t", hms(h.sim).join(":"));
    } else {
      const [x, y] = g.at(h.s), [lon, lat] = lonlat(x, y);
      p.set("g", "all");
      p.set("at", lat.toFixed(5) + "," + lon.toFixed(5));
      p.set("z", String(si === 2 ? 11 : 13));
    }
    return u.href;
  }
  aMap.addEventListener("pointerdown", () => {
    aMap.href = mapHref();
  });
  aMap.addEventListener("click", () => {
    aMap.href = mapHref();
  });
  bZ.addEventListener("click", () => {
    si = (si + 1) % MODES.length;
    view = null;
    save();
    dirty = true;
    tick(true);
  });
  bX.addEventListener("click", () => {
    open = false;
    expanded22 = false;
    save();
    tick(true);
    bO.focus();
  });
  bO.addEventListener("click", () => {
    open = true;
    save();
    dirty = true;
    tick(true);
    bX.focus();
  });
  const isVis = (e) => {
    if (!e || e === box || e === bO || box.contains(e)) return false;
    const s = getComputedStyle(e);
    if (s.display === "none" || s.visibility === "hidden" || +s.opacity === 0) return false;
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  function obstacles() {
    const list = /* @__PURE__ */ new Set();
    for (const sel of ["#rideTop50>*", "#rideTop50 header>*", "#info50>*", "footer>*", "#controls>*"]) for (const e of document.querySelectorAll(sel)) if (!["rideTop50", "info50"].includes(e.id) && e.tagName !== "HEADER") list.add(e);
    for (const e of document.body.children) {
      if (e.tagName === "CANVAS" || e.tagName === "DIALOG" || e.tagName === "SCRIPT" || e.tagName === "STYLE" || e.id === "rideTop50" || e.tagName === "FOOTER" || e.id === "l90end") continue;
      if (getComputedStyle(e).position === "fixed") list.add(e);
    }
    const vw = innerWidth, vh = innerHeight;
    return [...list].filter(isVis).map((e) => e.getBoundingClientRect()).filter((r) => !(r.width > vw * 0.9 && r.height > vh * 0.5));
  }
  const signs22 = /* @__PURE__ */ new WeakMap();
  function endWindow22() {
    return /^mrt-(BR|Y)-/.test(core.line?.id) && window.ride?.state?.view === "pano";
  }
  function signFloor22(vw, vh) {
    if (!endWindow22()) return 0;
    const cab = window.mm2gl?.cab, sc = cab?.sc, cam = cab?.cam;
    if (!sc || !cam) return 0;
    let sign = signs22.get(sc);
    if (!sign) {
      sign = { faces: [], matrix: cam.projectionMatrix.clone() };
      sc.traverse((o) => {
        const image = o.material?.map?.image || o.material?.emissiveMap?.image;
        if (image?.width === 1024 && image.height === 256 && o.geometry?.attributes?.position?.count === 4) sign.faces.push(o);
      });
      if (sc.children.length) signs22.set(sc, sign);
    }
    let floor = 0;
    for (const o of sign.faces) {
      if (!o.visible || !o.parent) continue;
      const p = o.geometry.attributes.position;
      const m = sign.matrix.copy(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(o.matrixWorld).elements;
      let l = Infinity, r = -Infinity, t = Infinity, b = -Infinity;
      for (let i = 0; i < 4; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (w <= 0) continue;
        const u = (1 + (m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * vw / 2;
        const v = (1 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * vh / 2;
        l = Math.min(l, u);
        r = Math.max(r, u);
        t = Math.min(t, v);
        b = Math.max(b, v);
      }
      if (l < vw && r > vw - 224 && b > 0 && b < vh * 0.5 && r - l > 3 * (b - t)) floor = Math.max(floor, Math.ceil(b) + 10);
    }
    return floor;
  }
  function phonePlace22(vw, vh) {
    const frameRect = shell && frame.getBoundingClientRect(), back = shell && [...shell.querySelectorAll("#en1Back,#rxDrive")].map((e) => e.getBoundingClientRect()).filter((r) => r.height).sort((p, q) => q.bottom - p.bottom)[0]; // 直拿時「自己開」在回地圖下面，地圖卡排在兩顆下面
    const header = document.getElementById("rideTop50")?.getBoundingClientRect();
    const right = Math.max(8, header?.width ? Math.ceil(vw - header.right) : 0);
    const top0 = Math.max(12, signFloor22(vw, vh), back?.height ? Math.ceil(back.bottom - frameRect.top + 6) : 0);
    const all = obstacles();
    function fit(w, wide) {
      const obs = all.filter((r) => r.right >= vw - right - w - 4 && r.left < vw - right + 4);
      const top = Math.ceil(Math.max(top0, ...obs.filter((r) => r.top < vh * 0.55).map((r) => r.bottom + 6)));
      const bottom = Math.floor(Math.min(vh - 124, ...obs.filter((r) => r.top >= vh * 0.55).map((r) => r.top - 6)));
      const avail = bottom - top;
      const fixed = wide ? 14 + 18 + 88 + (V === 2 ? 74 : 25) : 14 + 12 + 44 + 32;
      const h = Math.floor(Math.min(wide ? w - 14 : Math.min(108, (w - 14) * 0.78), avail - fixed));
      const fits = w >= 106 && h >= (wide && V === 2 ? 150 : wide ? 64 : 54);
      return { top, w, h, mode: open && fits ? "open" : "closed", fitsBtn: avail >= 44, right, layout: wide ? "wide" : "small" };
    }
    if (expanded22 && open) {
      const wide = fit(204, true);
      if (wide.mode === "open") return wide;
    }
    return fit(Math.floor(Math.min(176, vw * 0.4)), false);
  }
  function place() {
    const vw = innerWidth, vh = innerHeight, W = vw >= 961 ? 236 : 204, phone = vw <= 560 && vh > vw, right = 12;
    if (smallOption22 && phone) return phonePlace22(vw, vh);
    const obs = obstacles().filter((r) => r.right >= vw - right - W - 4 && r.left < vw - right + 4);
    const top = Math.ceil(Math.max(phone ? Math.max(116, signFloor22(vw, vh)) : 76, ...obs.filter((r) => r.top < vh * 0.55).map((r) => r.bottom + 6)));
    const bottom = Math.min(vh - (phone ? 124 : 92), ...obs.filter((r) => r.top >= vh * 0.55).map((r) => r.top - 6));
    const avail = bottom - top, need = 14 + 18 + 88 + (V === 2 ? 74 : 25), h = Math.floor(Math.min(W - 14, avail - need));
    return { top, w: W, h, mode: open && h >= (V === 2 ? 150 : 68) ? "open" : "closed", fitsBtn: avail >= 44, right };
  }
  function skyTheme(){const s=window.ride.state;return (s.night || 0) >= 0.5 || (s.twilight || 0) >= 0.6 ? "night" : "day"}
  function pickTheme(){return document.documentElement.dataset.theme==='dark'?'night':'day'}
  function applyTheme(t) {
    const th = MM[t];
    const set = (k, v) => {
      box.style.setProperty(k, v);
      bO.style.setProperty(k, v);
    };
    set("--mm-paper", th.paper);
    set("--mm-line", th.line);
    set("--mm-ink", th.ink);
    set("--mm-muted", th.muted);
    set("--mm-navy", th.navy);
    set("--mm-onnavy", th.onNavy);
    set("--mm-navy-deep", t === "night" ? "rgba(0,0,0,.5)" : 'rgba(42,74,115,.35)');
    set("--mm-hover", t === "night" ? "#1B2740" : "#F7F0DD");
    set("--mm-shadow", th.shadow);
    set("--mm-red", th.red);
    set("--mm-g1", th.g1);
    set("--mm-g2", th.g2);
    set("--mm-g3", th.g3);
    set("--mm-frame", th.frame);
    set("--mm-plateink", th.plateInk);
    set("--mm-navyband", t === "night" ? '#26497E' : "#2A4A73");
    set("--mm-sea", th.sea);
    set("--mm-casing", th.casing);
  }
  function drawMap(g, h, W, H, th) {
    const small = layout22 === "small";
    const s = h.s, [tx, ty] = g.at(s), [hx, hy] = heading(g, s), fixedSpan = MODES[si];
    let rot = 0, ox = W / 2, oy = H / 2;
    if (V === 3) {
      rot = Math.atan2(hy, hx) - Math.PI / 2;
      rot = -rot;
      oy = H * 0.66;
    }
    let tgt;
    if (V === 3) {
      const k = fixedSpan ? W / fixedSpan : fitView(g, s, W, H, rot, ox, oy, small ? [17, 20, 17, 20] : [28, 58, 22, 58]);
      tgt = { cx: tx, cy: ty, k, rot };
    } else if (fixedSpan) {
      const k = W / fixedSpan, hw = W / 2 / k, hh = H / 2 / k;
      let c = view && view.k === k ? [view.cx, view.cy] : null;
      if (!c || Math.abs(tx - c[0]) > hw * 0.6 || Math.abs(ty - c[1]) > hh * 0.6) c = [tx + hx * hw * 0.35, ty + hy * hh * 0.35];
      tgt = { cx: c[0], cy: c[1], k, rot: 0 };
    } else {
      const i = nextIdx(g, s), a = Math.max(0, i - 3), b = Math.min(g.st.length - 1, i + 2);
      let x0 = tx, x1 = tx, y0 = ty, y1 = ty;
      for (let j = a; j <= b; j++) {
        const [x, y] = g.st[j].xy;
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, k = Math.max(W / 22e4, Math.min(W / 1400, Math.min((W - (small ? 40 : 116)) / Math.max(1, x1 - x0), (H - (small ? 36 : 64)) / Math.max(1, y1 - y0))));
      tgt = { cx, cy, k, rot: 0 };
    }
    if (!view || view.v !== V + "|" + si) {
      view = { ...tgt, v: V + "|" + si };
    } else {
      const f = 0.22;
      let dr = tgt.rot - view.rot;
      while (dr > Math.PI) dr -= 2 * Math.PI;
      while (dr < -Math.PI) dr += 2 * Math.PI;
      const nv = { cx: view.cx + (tgt.cx - view.cx) * f, cy: view.cy + (tgt.cy - view.cy) * f, k: Math.exp(Math.log(view.k) + (Math.log(tgt.k) - Math.log(view.k)) * f), rot: view.rot + dr * f, v: view.v };
      const moving = Math.hypot((tgt.cx - nv.cx) * nv.k, (tgt.cy - nv.cy) * nv.k) > 0.4 || Math.abs(Math.log(tgt.k / nv.k)) > 4e-3 || Math.abs(dr) > 4e-3;
      view = nv;
      anim = moving ? performance.now() : anim;
    }
    const P = V === 3 ? proj({ cx: view.cx, cy: view.cy, k: view.k, rot: view.rot }, W, H, ox, oy) : proj(view, W, H);
    const col = drawBase(ctx, g, s, P, W, H, th, bg, { float: true });
    const [mx, my] = P(tx, ty), ang = Math.atan2(-(hx * Math.sin(view.rot) + hy * Math.cos(view.rot)), hx * Math.cos(view.rot) - hy * Math.sin(view.rot));
    const tb = [mx - 14, my - 14, mx + 14, my + 14];
    const nb = [W - 28, 4, W - 4, 28];
    const font = "600 11px " + FONT, fontNx = "800 11.5px " + FONT;
    const km = [200, 500, 1e3, 2e3, 5e3, 1e4, 2e4].find((m) => m * view.k >= 34) || 2e4, px = km * view.k;
    ctx.font = "600 9.5px " + FONT;
    const sb = [4, H - 20, 16 + px + ctx.measureText(fmtKm(km)).width, H - 2]; // 比例尺連同後面的字
    const placed = placeLabels(ctx, g, s, P, W, H, small ? [tb] : [tb, nb, sb], font);
    drawLabels(ctx, placed, th, nextIdx(g, s), s, g, font, fontNx);
    drawTrain(ctx, mx, my, ang, th, true);
    if (small) return { placed, col, P };
    drawNorth(ctx, W - 16, 16, view.rot, th);
    ctx.strokeStyle = th.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, H - 9);
    ctx.lineTo(8, H - 6);
    ctx.lineTo(8 + px, H - 6);
    ctx.lineTo(8 + px, H - 9);
    ctx.stroke();
    ctx.font = "600 9.5px " + FONT;
    ctx.fillStyle = th.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(fmtKm(km), 12 + px, H - 3);
    return { placed, col, P };
  }
  function drawStrip(g, h, W, H, th) {
    const s = h.s, i = nextIdx(g, s), n = g.st.length, col = (th===T.night||th===MM.night) ? lighten(g.color, 0.18) : g.color;
    ctx.fillStyle = th.paper;
    ctx.fillRect(0, 0, W, H);
    const inset = Math.round(Math.min(78, H * 0.32)), SH = H - inset - 6;
    const a = Math.max(0, Math.min(i - 3, n - 7)), b = Math.min(n - 1, a + 6), rows = b - a + 1, rowH = Math.min(26, (SH - 12) / Math.max(rows, 1)), y0 = 8 + rowH / 2, lx = 26;
    const yOf = (j) => y0 + (j - a) * rowH;
    ctx.lineCap = "round";
    ctx.strokeStyle = th.casing;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(lx, yOf(a) - (a > 0 ? rowH * 0.5 : 0));
    ctx.lineTo(lx, yOf(b) + (b < n - 1 ? rowH * 0.5 : 0));
    ctx.stroke();
    const ty = i <= a ? yOf(a) - rowH * 0.5 : i > b ? yOf(b) + rowH * 0.5 : (() => {
      const s0 = g.st[i - 1].s, s1 = g.st[i].s;
      return yOf(i - 1) + (yOf(i) - yOf(i - 1)) * Math.max(0, Math.min(1, (s - s0) / (s1 - s0 || 1)));
    })();
    ctx.lineWidth = 6;
    ctx.strokeStyle = col;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.moveTo(lx, yOf(a) - (a > 0 ? rowH * 0.5 : 0));
    ctx.lineTo(lx, ty);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(lx, ty);
    ctx.lineTo(lx, yOf(b) + (b < n - 1 ? rowH * 0.5 : 0));
    ctx.stroke();
    if (a > 0) {
      ctx.fillStyle = th.faint;
      ctx.font = "700 9px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText("⋮", lx, yOf(a) - rowH * 0.5 + 2);
    }
    const placed = [];
    for (let j = a; j <= b; j++) {
      const y = yOf(j), nx = j === i, past = j < i;
      ctx.beginPath();
      ctx.arc(lx, y, nx ? 6 : 4.4, 0, 7);
      ctx.fillStyle = th.stn;
      ctx.fill();
      ctx.lineWidth = nx ? 3 : 2.2;
      ctx.strokeStyle = past ? th.faint : col;
      ctx.stroke();
      const name = g.st[j].name, fs = nx ? 13 : 12;
      ctx.font = (nx ? "800 " : "600 ") + fs + "px " + FONT;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      let tw = ctx.measureText(name).width, maxW = W - lx - 18 - (nx ? 54 : 0), label = name;
      while (tw > maxW && label.length > 2) {
        label = label.slice(0, -1);
        tw = ctx.measureText(label + "…").width;
      }
      if (label !== name) label += "…";
      tw = ctx.measureText(label).width;
      if (nx) {
        ctx.fillStyle = th.navy;
        rr(ctx, lx + 12, y - 10, tw + 12, 20, 5);
        ctx.fill();
        ctx.fillStyle = th.onNavy;
        ctx.fillText(label, lx + 18, y + 0.5);
        ctx.font = "600 10.5px " + FONT;
        ctx.fillStyle = th.muted;
        ctx.textAlign = "right";
        ctx.fillText(fmtKm(Math.max(0, g.st[j].s - s)), W - 6, y + 0.5);
      } else {
        ctx.fillStyle = past ? th.faint : th.ink;
        ctx.fillText(label, lx + 14, y);
      }
      placed.push({ j, b: [lx + 12, y - rowH / 2 + 1, lx + 14 + tw + (nx ? 12 : 0), y + rowH / 2 - 1], nx, name });
    }
    if (b < n - 1) {
      ctx.fillStyle = th.faint;
      ctx.font = "700 9px " + FONT;
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText("⋮", lx, yOf(b) + rowH * 0.5 - 6);
    } else {
      ctx.font = "700 9.5px " + FONT;
      ctx.fillStyle = th.muted;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const t = "終點";
      ctx.fillText(t, W - 6 - ctx.measureText(t).width, yOf(b) + 0.5);
    }
    drawTrain(ctx, lx, ty, Math.PI / 2, th, false);
    ctx.save();
    const iy = H - inset;
    ctx.beginPath();
    rr(ctx, 0, iy, W, inset, 7);
    ctx.clip();
    ctx.translate(0, iy);
    const [tx, ty2] = g.at(s), k = W / 26e3, P = proj({ cx: tx, cy: ty2, k, rot: 0 }, W, inset);
    drawBase(ctx, g, s, P, W, inset, th, bg, { thin: true, noStations: true });
    ctx.beginPath();
    ctx.arc(W / 2, inset / 2, 4.6, 0, 7);
    ctx.fillStyle = th.red;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#FFFDF6";
    ctx.stroke();
    ctx.font = "700 9px " + FONT;
    ctx.fillStyle = th.muted;
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.lineWidth = 3;
    ctx.strokeStyle = th.halo;
    ctx.strokeText("N↑ 26 km 範圍", 5, 4);
    ctx.fillText("N↑ 26 km 範圍", 5, 4);
    ctx.restore();
    ctx.strokeStyle = th.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    rr(ctx, 0.5, iy + 0.5, W - 1, inset - 1, 7);
    ctx.stroke();
    return { placed, col };
  }
  function draw(g, h, L, th) {
    const dpr = Math.min(2, (window.rideScreenRatio ?? devicePixelRatio) || 1), W = L.w - 14, H = L.h, pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (cv.width !== pw || cv.height !== ph) {
      cv.width = pw;
      cv.height = ph;
      cv.style.height = H + "px";
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    return V === 2 && layout22 !== "small" ? drawStrip(g, h, W, H, th) : drawMap(g, h, W, H, th);
  }
  function texts(g, h) {
    const i = nextIdx(g, h.s), n = g.st.length, nx = g.st[Math.min(i, n - 1)], to = g.st[n - 1].name, pv = g.st[Math.max(0, i - 1)];
    const atSt = i > 0 && Math.abs(g.st[i - 1].s - h.s) < 30;
    if (V === 2) {
      plate.querySelector(".k").textContent = h.title;
      plate.querySelector(".n").textContent = i >= n ? g.st[n - 1].name : nx.name;
      plate.querySelector(".pv").textContent = g.name || "";
      plate.querySelector(".to").textContent = "往 " + to;
    }
    if (V !== 2 || layout22 === "small") {
      hud.querySelector("span").textContent = h.title + " " + (i >= n ? g.st[n - 1].name : nx.name);
      hud.querySelector("em").textContent = i >= n ? "" : fmtKm(Math.max(0, nx.s - h.s));
    }
    bO.querySelector("span").textContent = i >= n ? g.st[n - 1].name : "下一站 " + nx.name;
    bZ.textContent = MODES[si] ? MODES[si] / 1e3 + " km" : "範圍";
    bZ.setAttribute("aria-label", "縮小地圖範圍：" + (MODES[si] ? MODES[si] / 1e3 + " 公里" : "自動（前後各三站）") + "，點一下換");
  }
  let lastT = 0, lay = {};
  const upperChoice = q.get("scr22tail") === "3";
  const scr = makeScreen(), lineQ = q.get("line") || "";
  const LOWQ = q.get("quality") === "low", PAINT_MS = LOWQ ? 1e3 : 240;
  const css21 = document.createElement("style");
  css21.id = "a21css";
  css21.textContent = `body #weather,body #tw1Follow,body.a21keys #mute,body.a21keys #gaze{display:none!important}
 #a21zoom{position:fixed;inset:0;z-index:40;display:flex;align-items:center;justify-content:center;background:rgba(4,7,14,.42);font-family:${FONT};-webkit-tap-highlight-color:transparent}
 #a21zoom[hidden]{display:none}
 #a21zoom .p{width:min(calc(100vw - 24px),440px);max-height:calc(100vh - 24px);overflow:auto;background:${D.glass};color:${D.ink};border-radius:20px;border:3px solid ${D.rim};box-shadow:0 0 0 1px #2A3142,0 18px 50px rgba(0,0,0,.55);padding:12px;display:flex;flex-direction:column;gap:10px}
 #a21zoom .hd{background:${D.band};border-radius:12px;padding:10px 14px 12px}
 #a21zoom .hd .tag{display:inline-block;margin-bottom:5px;padding:1px 7px;border-radius:3px;font:800 13px/1.6 ${FONT}}
 #a21zoom .hd small{display:block;color:${D.muted};font:700 13px/1.2 ${FONT}}
 #a21zoom .hd b{display:block;font:900 28px/1.25 ${FONT};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #a21zoom .mu{display:grid;grid-template-columns:1fr 64px 64px;gap:8px;align-items:center}
 #a21zoom .mu span{font:700 15px/1.3 ${FONT};color:${D.ink};overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding-left:4px}
 #a21zoom .mu span.off{color:${D.faint}}
 #a21zoom .tg{display:grid;grid-template-columns:1fr 1fr;gap:8px}
 #a21zoom button{min-height:56px;min-width:56px;border-radius:12px;border:2px solid ${D.keyLine};background:${D.key};color:${D.ink};font:700 16px/1.2 ${FONT};display:flex;align-items:center;justify-content:center;gap:8px;padding:0 10px;cursor:pointer;touch-action:manipulation}
 #a21zoom button[aria-pressed=true]{background:${D.keyOn};border-color:#4F78B8}
 #a21zoom button i{width:12px;height:12px;border-radius:50%;background:${D.ledOff};flex:none}
 #a21zoom button[aria-pressed=true] i{background:${D.led};box-shadow:0 0 0 5px rgba(91,227,140,.2)}
 #a21zoom button em{font-style:normal;color:${D.amber};font-weight:800}
 #a21zoom button:disabled{opacity:.45}
 #a21zoom .ft{color:${D.faint};font:600 12px/1.2 ${FONT};text-align:center}`;
  document.head.appendChild(css21);
  const MU = { ok: false, playing: false, title: "", at: 0 }, inFrame = window.parent && window.parent !== window;
  addEventListener("message", (e) => {
    if (e.origin !== location.origin) return;
    const d = e.data;
    if (!d || d.a21 !== "music") return;
    MU.ok = !!d.ok;
    MU.playing = !!d.playing;
    MU.title = String(d.title || "");
    MU.at = performance.now();
    scr.S.last = 0;
  });
  const hello = () => {
    if (inFrame) try {
      window.parent.postMessage({ a21: "hello" }, location.origin);
    } catch (e) {
    }
  };
  hello();
  setTimeout(hello, 1500);
  const frame = window.frameElement;
  const shell = frame?.closest("#en1Ride");
  if (shell) {
    frame.setAttribute("data-s22", "");
    document.body.classList.add("s22ride");
  }
  const phoneCSS = document.createElement("style");
  phoneCSS.textContent = `
 /* 殼裡的工具已移到螢幕。右上保留給原本的回圖鍵，三個視角共用。 */
 body.a21keys:not(.s22corner) #mm1,body.a21keys:not(.s22corner) #mm1open,body.s22ride.a21keys #tools{display:none!important}
 @media(min-width:961px) and (min-height:641px){
   body.s22ride.a21keys #rideTop50{padding-right:148px}
   /* 後窗上緣讓給螢幕，故事保留在右上回圖鍵下方。 */
   body.s22upper #storyCaption{position:fixed;right:var(--r50);top:calc(var(--top50) + 64px);
     box-sizing:border-box;max-width:min(520px,calc(33vw - var(--r50)));text-align:left}
   body.a21keys.s22dash footer{right:55%;justify-content:flex-start}
   body.a21keys.s22dash #controls{min-width:0}
   body.a21keys.s22dash #controls button{padding-inline:6px}
   body.a21keys.s22dash #controls #l90bar{min-width:66px}
 }
 @media(min-width:561px) and (max-width:960px),(min-width:561px) and (max-height:640px){
   body.a21keys #rideTop50{grid-template-columns:clamp(168px,24vw,210px) minmax(0,1fr) 148px}
   body.a21keys #tools{display:flex;width:auto}
   body.a21keys #route{min-width:74px}
   body.a21keys footer{top:auto;left:var(--l50);right:calc(var(--r50) + 178px);
    bottom:max(var(--edge50),env(safe-area-inset-bottom));width:auto;align-items:center;justify-content:flex-start}
   body.a21keys.s22gap footer{right:48%}
   body.a21keys #controls{display:flex;gap:2px;padding:3px;justify-content:flex-start;min-width:0;max-width:640px;flex-wrap:nowrap}
   body.a21keys #controls button{min-width:44px;padding-inline:4px;font-size:13px}
   body.a21keys #controls #speed{width:54px;flex:none;font-size:11px;white-space:nowrap}
   body.a21keys #controls #l90bar{margin:0 3px;min-width:44px}
   body.a21keys #controls #seek{flex:1;width:auto;min-width:44px}
   body.a21keys #views19{bottom:max(var(--edge50),env(safe-area-inset-bottom))!important;right:var(--r50);gap:2px;padding:3px}
   body.a21keys #views19 button{font-size:13px;padding-inline:6px;min-width:44px}
   #a21zoom .p{max-height:calc(100dvh - 136px);padding:8px;gap:5px}
   #a21zoom .hd{padding-block:4px}
   #a21zoom button{min-height:44px}
 }
 body.s22ride #a21zoom .p,body.s22ride #storyMenu{max-height:calc(100dvh - 2 * max(68px,env(safe-area-inset-top) + 54px))}
 @media(max-width:560px) and (orientation:portrait){
   body.s22ride #rideTop50{grid-template-columns:minmax(0,1fr) 106px}
   body.s22ride #tools{display:none!important}
   /* 長清單的關閉鈕和地圖殼的回地圖分開。面板內的故事列照常可捲動。 */
   body.s22ride #storyMenu{max-height:calc(100dvh - 2 * max(64px,env(safe-area-inset-top) + 54px))}
   body.s22ride #l90title,body.s22ride #l90next{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   #views19{bottom:calc(max(var(--edge50),env(safe-area-inset-bottom)) + 4px)!important;right:calc(var(--r50) + 4px);
      padding:0;gap:2px;border:none;box-shadow:none;background:none;backdrop-filter:none;-webkit-backdrop-filter:none}
   #views19 button{font-size:13px;padding-inline:7px;min-width:44px;min-height:44px}
   #controls{padding:3px;gap:2px;justify-content:flex-start}
   #controls #speed{font-size:11px;width:56px}
   #controls #storyToggle,#controls #storyList{padding-inline:5px}
   #controls #l90bar{margin:0}
   body:not(.s22ride) #controls{display:grid;grid-template-columns:54px 44px 44px 1fr 44px}
   body:not(.s22ride) #l90bar{grid-area:1/2/2/5}
   body:not(.s22ride) #play{grid-area:1/1}
   body:not(.s22ride) #rate{grid-area:1/5}
   body:not(.s22ride) #speed{grid-area:2/1}
   body:not(.s22ride) #storyToggle{grid-area:2/2}
   body:not(.s22ride) #storyList{grid-area:2/3}
   #a21zoom .p{width:calc(100vw - 32px);max-width:420px}
   #a21zoom .tg button{padding-inline:4px;font-size:15px}
   /* 丙案。保留上半部的前窗和最下面兩行實體操作區。 */
   #a21zoom.half22{--reserve22:calc(116px + env(safe-area-inset-bottom));bottom:var(--reserve22);align-items:flex-end;background:none}
   #a21zoom.half22 .p,body.s22ride #a21zoom.half22 .p{box-sizing:border-box;max-height:calc(50dvh - var(--reserve22));padding:9px;gap:6px;border-radius:16px;box-shadow:0 4px 18px #03071177}
   #a21zoom.half22 .hd{position:relative;padding:6px 62px 6px 10px;cursor:pointer}
   #a21zoom.half22 .hd small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   #a21zoom.half22 .hd b{font-size:23px}
   #a21zoom.half22 .hd::after{content:'收起';position:absolute;right:24px;top:50%;transform:translateY(-50%);font:700 14px/1 ${FONT};color:${D.navy}}
   #a21zoom.half22 .hd::before{content:'';position:absolute;right:12px;top:calc(50% - 5px);width:6px;height:6px;border:solid ${D.navy};border-width:0 2px 2px 0;transform:rotate(45deg)}
   #a21zoom.half22 .tg,#a21zoom.half22 .mu{gap:6px}
   #a21zoom.half22 .mu{grid-template-columns:minmax(0,1fr) 52px 52px}
   #a21zoom.half22 button{min-width:44px;min-height:46px}
   #a21zoom.half22 .ft{cursor:pointer}
 }`;
  document.head.appendChild(phoneCSS);
  if (frame && frame.closest("#en1Ride") && !frame.ownerDocument.getElementById("s22back")) {
    const style = frame.ownerDocument.createElement("style");
    style.id = "s22back";
    style.textContent = `@media(min-width:561px){
   #en1Ride:has(iframe[data-s22-screen]) #en1Back{top:max(16px,env(safe-area-inset-top))!important;left:auto!important;
     right:max(16px,env(safe-area-inset-right))!important;white-space:nowrap}
  }
  @media(max-width:560px) and (orientation:portrait){
   #en1Ride:has(iframe[data-s22]) #en1Back{top:max(10px,env(safe-area-inset-top))!important;left:auto!important;
     right:max(8px,env(safe-area-inset-right))!important;max-width:106px;white-space:nowrap;padding-inline:10px 14px}
  }`;
    frame.ownerDocument.head.appendChild(style);
  }
  const $ = (id) => document.getElementById(id);
  function ctl() {
    const mb = $("mute"), gb = $("gaze"), tg = [];
    if (mb) tg.push({ id: "mute", label: "有聲", on: !/靜音/.test(mb.textContent || "") });
    if (gb) tg.push({ id: "gaze", label: "自動轉頭", on: gb.getAttribute("aria-pressed") === "true", dis: !!gb.disabled });
    return { toggles: tg, music: { ok: MU.ok && performance.now() - MU.at < 8e3, playing: MU.playing, title: MU.title } };
  }
  const sig = (c) => JSON.stringify(c);
  function act(id) {
    const S = scr.S;
    S.acts = (S.acts || 0) + 1;
    S.lastAct = id;
    if (id === "music" || id === "next") {
      if (inFrame) window.parent.postMessage({ a21: "cmd", op: id === "music" ? "toggle" : "next" }, location.origin);
    } else if (id === "mute" || id === "gaze") {
      const b = $(id);
      if (b && !b.disabled) b.click();
    }
    S.last = 0;
    setTimeout(() => {
      S.last = 0;
      safe(() => tick(true));
      zoomSync();
    }, 60);
  }
  const zb = document.createElement("div");
  zb.id = "a21zoom";
  zb.hidden = true;
  zb.setAttribute("role", "dialog");
  zb.setAttribute("aria-label", "車上螢幕");
  zb.innerHTML = '<div class="p"><div class="hd"><span class="tag"></span><small></small><b></b></div><div class="mu"><span></span><button type="button" data-k="music" aria-label="播放或暫停音樂"></button><button type="button" data-k="next" aria-label="換一首">' + svg21("next") + '</button></div><div class="tg"></div><div class="ft">點外面收起</div></div>';
  document.body.appendChild(zb);
  let pressed22 = false;
  zb.addEventListener("pointerdown", () => {
    pressed22 = true;
  });
  zb.addEventListener("click", (e) => {
    if (!pressed22 && zb.classList.contains("half22") && (e.detail > 0 || e.pointerType)) {
      e.stopPropagation();
      return;
    }
    const b = e.target.closest("button[data-k]");
    if (b) {
      e.stopPropagation();
      act(b.dataset.k);
      return;
    }
    if (pressed22 && zb.classList.contains("half22") || !e.target.closest(".p") && performance.now() - zoomAt > 450) zoomClose();
  });
  for (const k of ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "wheel"]) zb.addEventListener(k, (e) => e.stopPropagation(), { passive: true });
  function zoomSync() {
    if (zb.hidden || !G) return;
    const c = ctl(), h = hlast || here(G), i = nextIdx(G, h.s), n = G.st.length;
    if (phoneChoice === "2") {
      const half = innerWidth <= 560 && innerWidth < innerHeight;
      if (half !== zb.classList.contains("half22")) {
        zb.classList.toggle("half22", half);
        zb.querySelector(".ft").textContent = half ? "再點站名或空白處收起" : "點外面收起";
      }
    }
    const tag=zb.querySelector('.hd .tag'),rgb=parseInt(String(G.color).slice(1),16);
    tag.textContent=G.name||'';tag.hidden=!G.name;tag.style.background=G.color;tag.style.color=(rgb>>16)*.299+(rgb>>8&255)*.587+(rgb&255)*.114>150?'#1E2C40':'#FFFDF6';
    zb.querySelector(".hd small").textContent = h.title + (h.title === "下一站" ? " · " + fmtKm(h.left) + " · 往 " + G.st[n - 1].name : "");
    zb.querySelector(".hd b").textContent = i >= n ? G.st[n - 1].name : G.st[i].name;
    const sp = zb.querySelector(".mu span");
    sp.textContent = c.music.ok ? c.music.playing ? c.music.title || "背景音樂" : "音樂暫停" + (c.music.title ? " · " + c.music.title : "") : "音樂在地圖頁";
    sp.className = c.music.ok && c.music.playing ? "" : "off";
    const bm = zb.querySelector("[data-k=music]"), bn = zb.querySelector("[data-k=next]");
    const face = c.music.playing ? "pause" : "play";
    if (bm.dataset.face !== face) {
      bm.dataset.face = face;
      bm.innerHTML = svg21(face);
    }
    bm.setAttribute("aria-pressed", String(!!c.music.playing));
    bm.disabled = bn.disabled = !c.music.ok;
    const tgb = zb.querySelector(".tg"), want = c.toggles.map((t) => t.id).join();
    if (tgb.dataset.ids !== want) {
      tgb.dataset.ids = want;
      tgb.innerHTML = c.toggles.map((t) => '<button type="button" data-k="' + t.id + '"></button>').join("");
    }
    for (const t of c.toggles) {
      const b = tgb.querySelector("[data-k=" + t.id + "]");
      const html = (t.on !== void 0 ? "<i></i>" : "") + t.label + (t.val ? " <em>" + t.val + "</em>" : "");
      if (b.innerHTML !== html) b.innerHTML = html;
      if (t.on !== void 0) b.setAttribute("aria-pressed", String(!!t.on));
      else b.removeAttribute("aria-pressed");
      b.disabled = !!t.dis;
    }
  }
  let zoomAt = 0;
  function zoomOpen() {
    scr.S.zooms = (scr.S.zooms || 0) + 1;
    zoomAt = performance.now();
    pressed22 = false;
    zb.hidden = false;
    zoomSync();
  }
  function zoomClose() {
    zb.hidden = true;
  }
  setInterval(() => {
    if (!zb.hidden) {
      if (!scr.S.active) zoomClose();
      else zoomSync();
    }
  }, 400);
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !zb.hidden) {
      zoomClose();
      e.stopPropagation();
    }
  }, true);
  function scrHit(cx, cy) {
    const gl = window.mm2gl, S = scr.S, m = S.meshes[S.key], sp = S.spots[S.key];
    if (!S.active || !m || !m.visible || !gl || !gl.cab || !sp || sp.fail) return null;
    const cam = gl.cab.cam, el = gl.cab.r && gl.cab.r.domElement, rc = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const r = rayOf(cam, (cx - rc.left) / rc.width * 2 - 1, 1 - (cy - rc.top) / rc.height * 2), iv2 = inv4(m.matrixWorld.elements);
    const o = [iv2[0] * r.o[0] + iv2[4] * r.o[1] + iv2[8] * r.o[2] + iv2[12], iv2[1] * r.o[0] + iv2[5] * r.o[1] + iv2[9] * r.o[2] + iv2[13], iv2[2] * r.o[0] + iv2[6] * r.o[1] + iv2[10] * r.o[2] + iv2[14]];
    const d = [iv2[0] * r.d[0] + iv2[4] * r.d[1] + iv2[8] * r.d[2], iv2[1] * r.d[0] + iv2[5] * r.d[1] + iv2[9] * r.d[2], iv2[2] * r.d[0] + iv2[6] * r.d[1] + iv2[10] * r.d[2]];
    if (Math.abs(d[2]) < 1e-9) return null;
    const t = -o[2] / d[2];
    if (t <= 0) return null;
    const u = (o[0] + d[0] * t) / sp.w + 0.5, v = (o[1] + d[1] * t) / sp.h + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { px: u * SCR_W, py: (1 - v) * (sp.ch || SCR_H), rc, m, sp, cam };
  }
  function keyPx(k, H0) {
    const { m, sp, cam, rc } = H0, e = m.matrixWorld.elements;
    const P = (px, py) => {
      const lx = (px / SCR_W - 0.5) * sp.w, ly = (0.5 - py / (sp.ch || SCR_H)) * sp.h, w = [e[0] * lx + e[4] * ly + e[12], e[1] * lx + e[5] * ly + e[13], e[2] * lx + e[6] * ly + e[14]], p = project(cam, w);
      return [(p[0] + 1) / 2 * rc.width, (1 - p[1]) / 2 * rc.height];
    };
    const a = P(k.x0, k.y0), b = P(k.x1, k.y0), c = P(k.x1, k.y1), d = P(k.x0, k.y1);
    return { w: (Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - d[0], c[1] - d[1])) / 2, h: (Math.hypot(d[0] - a[0], d[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1])) / 2, cx: (a[0] + c[0]) / 2 + rc.left, cy: (a[1] + c[1]) / 2 + rc.top };
  }
  let pd = null;
  addEventListener("pointerdown", (e) => {
    pd = null;
    if (!e.isPrimary || !e.target || e.target.tagName !== "CANVAS" || e.target.closest("#mm1,#a21zoom")) return;
    if (scrHit(e.clientX, e.clientY)) pd = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, type: e.pointerType };
  }, true);
  addEventListener("pointermove", (e) => {
    if (pd && pd.id === e.pointerId && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) > 8) pd = null;
  }, true);
  addEventListener("pointerup", (e) => {
    const d = pd;
    pd = null;
    if (!d || d.id !== e.pointerId || performance.now() - d.t > 700 || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return;
    const H0 = scrHit(e.clientX, e.clientY);
    if (!H0) return;
    const k = (scr.S.keys || []).find((k2) => H0.px >= k2.x0 && H0.px <= k2.x1 && H0.py >= k2.y0 && H0.py <= k2.y1);
    if (k && !k.dis) {
      const sz = keyPx(k, H0);
      if (d.type === "mouse" || Math.min(sz.w, sz.h) >= 44) {
        act(k.id);
        return;
      }
    }
    zoomOpen();
  }, true);
  function keyRects() {
    const S = scr.S, m = S.meshes[S.key], sp = S.spots[S.key], gl = window.mm2gl;
    if (!S.active || !m || !sp || sp.fail) return [];
    const el = gl.cab.r && gl.cab.r.domElement, rc = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }, H0 = { m, sp, cam: gl.cab.cam, rc };
    return (S.keys || []).map((k) => ({ id: k.id, dis: k.dis, ...keyPx(k, H0) }));
  }
  function scrRect() {
    const S = scr.S, m = S.meshes[S.key], sp = S.spots[S.key], gl = window.mm2gl;
    if (!S.active || !m || !sp || sp.fail) return null;
    const el = gl.cab.r && gl.cab.r.domElement, rc = el ? el.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
    const r = keyPx({ x0: 0, y0: 0, x1: SCR_W, y1: sp.ch || SCR_H }, { m, sp, cam: gl.cab.cam, rc });
    return { ...r, mode: sp.mode };
  }
  const narrowNow = () => innerWidth < innerHeight;
  let ctlSig = "";
  function tick(force) {
    const now = performance.now();
    const animating = now - anim < 1200;
    if (!force && (now - lastT < (animating ? 33 : 1e3 / HZ) - 4 || document.hidden)) return;
    lastT = now;
    const t0 = performance.now();
    let onCar = false;
    try {
      onCar = scr.tick(lineQ);
    } catch (err) {
      scr.S.why = String(err && err.message || err);
    }
    if (upperChoice) {
      const top = onCar && scr.S.spots[scr.S.key]?.support === 1;
      if (document.body.classList.contains("s22upper") !== top) document.body.classList.toggle("s22upper", top);
    }
    const left = onCar && scr.S.spots[scr.S.key]?.mode === "儀表板螢幕";
    if (document.body.classList.contains("s22dash") !== left) document.body.classList.toggle("s22dash", left);
    const gap = !!(onCar && scr.S.spots[scr.S.key]?.dashGap);
    if (document.body.classList.contains("s22gap") !== gap) document.body.classList.toggle("s22gap", gap);
    const covered = onCar;
    frame?.toggleAttribute("data-s22-screen", true);
    document.body.classList.add("a21keys");
    document.body.classList.toggle("s22corner", !covered);
    if (!covered && !zb.hidden) zoomClose();
    const L = covered ? lay : place(), showBox = !covered && L.mode === "open", showBtn = !covered && !showBox && L.fitsBtn;
    const end22 = !covered && innerWidth <= 560 && innerHeight > innerWidth && endWindow22();
    if (end22 && L.layout !== "small" && V !== 2) L.h -= 7;
    if (box.classList.contains("s22end") !== end22) box.classList.toggle("s22end", end22);
    if (smallOption22) setLayout22(covered ? "" : L.layout || "");
    box.classList.toggle("shut", !showBox);
    bO.classList.toggle("shut", !showBtn);
    const sty = (e, k, v) => {
      if (e.style[k] !== v) e.style[k] = v;
    };
    if (!covered) {
      sty(bO, "top", L.top + "px");
      sty(bO, "right", L.right + "px");
      sty(box, "top", L.top + "px");
      sty(box, "right", L.right + "px");
      sty(box, "width", L.w + "px");
      box.classList.toggle("narrow", L.w < 200);
    }
    const th = pickTheme();
    if (th !== theme) {
      theme = th;
      applyTheme(th);
      dirty = true;
    }
    if (!G || G.id !== core.line.id) {
      G = build(core);
      view = null;
      dirty = true;
    }
    if (G) {
      const h = here(G);
      announce(G, h);
      hlast = h;
      if (!covered) {
        syncCorner();
        scr.S.next = G.st[Math.min(nextIdx(G, h.s), G.st.length - 1)].name;
        box.style.setProperty("--mm-col", G.color);
        bO.style.setProperty("--mm-col", G.color);
        texts(G, h);
      }
      if (onCar) {
        const c = ctl(), cs = sig(c) + narrowNow() + h.title + G.call.index;
        if (cs !== ctlSig) {
          ctlSig = cs;
          scr.S.last = -Infinity;
        }
        const sf = scr.S.cur;
        if (sf && now - scr.S.last > PAINT_MS) {
          scr.S.last = now;
          const spot = scr.S.spots[scr.S.key];
          const r = spot?.phonePanel ? paintPhonePanel(sf.cv, spot, (cv2) => paintPhone(cv2, G, h, c)) : spot?.panel && (!narrowNow() || innerWidth > 560) ? paintBoard(sf.cv, G, h, c, spot) : paintScreen(sf.cv, G, h, T[skyTheme()], c, narrowNow());
          scr.S.labels = r.labels;
          scr.S.keys = r.keys;
          scr.S.next = G.st[Math.min(nextIdx(G, h.s), G.st.length - 1)].name;
          scr.S.narrow = narrowNow();
          sf.tex.needsUpdate = true;
          scr.S.paints++;
          if (!core.playing && !core.changing && (scr.S.shown !== scr.S.key || scr.S.shownCtl !== cs)) core.t = core.t;
          scr.S.shown = scr.S.key;
          scr.S.shownCtl = cs;
        }
      }
      if (showBox) {
        const key = [Math.round(h.s * 2), si, L.w, L.h, window.rideScreenRatio ?? devicePixelRatio, theme].join("|");
        if (dirty || key !== lastKey || animating) {
          draw(G, h, L, MM[theme]);
          lastKey = key;
          dirty = false;
          stats.n++;
        }
        aMap.href = mapHref();
      }
    }
    lay = L;
    const ms = performance.now() - t0;
    stats.ms.push(+ms.toFixed(3));
    if (stats.ms.length > 400) stats.ms.shift();
    stats.max = Math.max(stats.max, ms);
  }
  const safe = (f) => {
    try {
      f();
    } catch (e) {
      if (!stats.err) {
        stats.err = String(e && e.message || e);
        console.warn("mm1", stats.err);
      }
    }
  };
  if (stationTitle) new MutationObserver(() => safe(() => {
    tick(true);
    zoomSync();
  })).observe(stationTitle, { childList: true, characterData: true, subtree: true });
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.("#views19,#view") || scr.S.switchPending) return;
    for (const m of scr.S.all) {
      m.visible = false;
      if (m.userData.stand) m.userData.stand.visible = false;
    }
    scr.S.switchPending = requestAnimationFrame(() => {
      scr.S.switchPending = 0;
      safe(() => tick(true));
    });
  }, true);
  const iv = setInterval(() => safe(() => tick(false)), 1e3 / HZ);
  let raf = 0;
  const loop = () => {
    raf = requestAnimationFrame(loop);
    if (scr.S.cab && scr.S.cab !== window.mm2gl?.cab?.sc && !core.changing && !window.ride?.changing) safe(() => tick(true));
    else if (performance.now() - anim < 1200) safe(() => tick(false));
  };
  raf = requestAnimationFrame(loop);
  addEventListener("resize", () => {
    dirty = true;
    safe(() => tick(true));
  });
  safe(() => tick(true));
  function audit(variants = [1, 2, 3]) {
    const g = G || build(core), out = {};
    const oc = document.createElement("canvas"), octx = oc.getContext("2d");
    for (const v of variants) {
      let worst = { pv: 9, nv: 9 }, bad = 0, ov = 0, samples = 0, fails = [];
      const W = v === 2 ? 198 : 222, H = v === 2 ? Math.round(212 * 1.18) : v === 3 ? Math.round(236 * 1.02) : 222;
      for (let j = 0; j < g.st.length; j++) for (const f of [0, 0.5]) {
        if (f && j === g.st.length - 1) continue;
        const s = f ? g.st[j].s + (g.st[j + 1].s - g.st[j].s) * f : g.st[j].s;
        samples++;
        let placed, fixed = [];
        if (v === 2) {
          const i = nextIdx(g, s), n = g.st.length, a = Math.max(0, Math.min(i - 3, n - 7)), b = Math.min(n - 1, a + 6);
          placed = [];
          for (let k = a; k <= b; k++) placed.push({ j: k, b: [0, k * 20 + 1, 10, k * 20 + 19] });
        } else {
          let rot = 0, ox = W / 2, oy = H / 2, P;
          const [tx, ty] = g.at(s), [hx, hy] = heading(g, s);
          if (v === 3) {
            rot = -(Math.atan2(hy, hx) - Math.PI / 2);
            oy = H * 0.66;
            P = proj({ cx: tx, cy: ty, k: fitView(g, s, W, H, rot, ox, oy, [28, 58, 22, 58]), rot }, W, H, ox, oy);
          } else {
            const i = nextIdx(g, s), a = Math.max(0, i - 3), b = Math.min(g.st.length - 1, i + 2);
            let x0 = tx, x1 = tx, y0 = ty, y1 = ty;
            for (let k = a; k <= b; k++) {
              const [x, y] = g.st[k].xy;
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              y0 = Math.min(y0, y);
              y1 = Math.max(y1, y);
            }
            P = proj({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k: Math.max(W / 22e4, Math.min(W / 1400, Math.min((W - 116) / Math.max(1, x1 - x0), (H - 64) / Math.max(1, y1 - y0)))), rot: 0 }, W, H);
          }
          const [mx, my] = P(tx, ty);
          fixed = [[mx - 14, my - 14, mx + 14, my + 14], [W - 28, 4, W - 4, 28], [4, H - 20, 96, H - 4]];
          placed = placeLabels(octx, g, s, P, W, H, fixed, "600 11px " + FONT);
        }
        const c = countPN(g, s, placed), o = v === 2 ? 0 : overlaps(placed, fixed);
        ov += o;
        if (c.pv < c.pn || c.nv < c.nn) {
          bad++;
          if (fails.length < 4) fails.push({ at: g.st[j].name + (f ? "→" : ""), ...c });
        }
        worst = { pv: Math.min(worst.pv, c.pv - c.pn), nv: Math.min(worst.nv, c.nv - c.nn) };
      }
      out[v] = { samples, overlaps: ov, short: bad, worstShortPrev: Math.min(0, worst.pv), worstShortNext: Math.min(0, worst.nv), fails };
    }
    return { id: g.id, stations: g.st.length, ...out };
  }
  const api = window.mm1 = { variant: V, screen: scr.S, a21: { ctl, act, keyRects, scrRect, zoomOpen, zoomClose, music: MU, get zoomOpen_() {
    return !zb.hidden;
  } }, get open() {
    return open;
  }, get mode() {
    return MODES[si];
  }, get stats() {
    return stats;
  }, get theme() {
    return theme;
  }, get view() {
    return view;
  }, here: () => hlast, mapHref, tick, place, audit, stop() {
    clearInterval(iv);
    cancelAnimationFrame(raf);
  } };
  return api;
}
const { onPanel } = /* @__PURE__ */ (() => {
  const layouts = [
    [/^thsr-main-/, 1408, 384, 512, [[896, 0.328, 0.206, "arrival"]]],
    [/^tra-pingxi-/, 1280, 0, 384, [[768, 0.213, 0.165, "atp"]]],
    [/^krtc-K[RO]-/, 1792, 0, 512, [[1280, 0.176, 0.117, "arrival"]]],
    [/^krtc-C-/, 1408, 512, 384, [[0, 0.258, 0.199, "arrival"], [896, 0.258, 0.199, "aux"]]],
    [
      /^(ntdlrt-VB?|ntalrt-K)-/,
      2816,
      1024,
      384,
      [[0, 0.27, 0.201, "arrival"], [512, 0.27, 0.201, "aux"]]
    ]
  ];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b, k) => [a[0] + k * b[0], a[1] + k * b[1], a[2] + k * b[2]];
  const unit = (a) => a.map((v) => v / Math.hypot(...a));
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const transform = (m, x, y, z) => [0, 1, 2].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]);
  const cellUV = (width, start, size = 512) => [(start + 2) / width, 4e-3, (start + size - 2) / width, 0.996];
  function readCell(o, uv, cell, eye) {
    const { position: p, uv: tex } = o.geometry.attributes;
    const mat = o.matrixWorld.elements;
    const corners = [];
    for (let i = 0; i < tex.count; i++) {
      const u = tex.getX(i), v = tex.getY(i);
      const col = Math.abs(u - uv[0]) < 4e-4 ? 0 : Math.abs(u - uv[2]) < 4e-4 ? 1 : -1;
      const row = Math.abs(v - uv[3]) < 4e-4 ? 0 : Math.abs(v - uv[1]) < 4e-4 ? 2 : -1;
      if (col >= 0 && row >= 0) corners[row + col] = transform(mat, p.getX(i), p.getY(i), p.getZ(i));
    }
    const [tl, tr, bl, br] = corners;
    if (!tl || !tr || !bl || !br) return null;
    const dx = sub(tr, tl), dy = sub(tl, bl), w = Math.hypot(...dx), h = Math.hypot(...dy);
    if (Math.abs(w - cell[1]) > 4e-3 || Math.abs(h - cell[2]) > 4e-3 || Math.hypot(...sub(add(bl, dx, 1), br)) > 1e-3) return null;
    const x = unit(dx), y = unit(dy), z = cross(x, y), front = sub(eye, tl);
    if (Math.abs(dot(x, y)) > 1e-3 || dot(z, front) < 0.12 || Math.hypot(...front) > 2.2) return null;
    return { pos: add(add(tl, sub(br, tl), 0.5), z, 2e-3), b: { x, y, z }, w, h };
  }
  function projector(cam, W, H) {
    const iv = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
    return (p) => {
      const [x, y, z] = transform(iv, ...p);
      const w = P[3] * x + P[7] * y + P[11] * z + P[15];
      if (!(w > 0)) return [NaN, NaN];
      return [
        W * 0.5 * (1 + (P[0] * x + P[4] * y + P[8] * z + P[12]) / w),
        H * 0.5 * (1 - (P[1] * x + P[5] * y + P[9] * z + P[13]) / w)
      ];
    };
  }
  function fit(full, project2, W, H) {
    const { pos, b, w, h } = full;
    const at = (u, v) => add(add(pos, b.x, (u - 0.5) * w), b.y, (0.5 - v) * h);
    const point = (u, v) => project2(at(u, v));
    const bottom = H - (W <= 560 && W < H ? 116 : W <= 960 || H <= 640 ? 72 : 80);
    let left = 0, right = 1, top = 0, end = 1;
    function trim(a, b2, ok) {
      if (ok(a)) return a;
      if (!ok(b2)) return b2;
      for (let k = 0; k < 12; k++) {
        const m = (a + b2) / 2;
        if (ok(m)) b2 = m;
        else a = m;
      }
      return b2;
    }
    left = trim(left, right, (u) => point(u, 0)[0] >= 8 && point(u, 1)[0] >= 8);
    right = trim(right, left, (u) => point(u, 0)[0] <= W - 8 && point(u, 1)[0] <= W - 8);
    if (right <= left) return null;
    top = trim(top, end, (v) => point(left, v)[1] >= H * 0.4 && point(right, v)[1] >= H * 0.4);
    end = trim(end, top, (v) => point(left, v)[1] <= bottom && point(right, v)[1] <= bottom);
    if (end <= top) return null;
    const width = w * (right - left), height = h * (end - top);
    const quad = [point(left, top), point(right, top), point(right, end), point(left, end)];
    if (!quad.every(([x, y]) => x >= 8 && x <= W - 8 && y >= 0.4 * H && y <= bottom)) return null;
    const xs = quad.map((p) => p[0]), ys = quad.map((p) => p[1]);
    const pw = Math.max(...xs) - Math.min(...xs), ph = Math.max(...ys) - Math.min(...ys);
    if (pw < 76 || ph < 46 || pw / ph > 3.25 || pw / ph < (W < H ? 0.76 : 0.92)) return null;
    return {
      pos: at((left + right) / 2, (top + end) / 2),
      b,
      w: width,
      h: height,
      ch: Math.min(416, Math.max(230, Math.round(512 * height / width))),
      stats: { tried: [], quad, crop: [left, top, right, end], px: [pw, ph] }
    };
  }
  function onPanel2(cab, line) {
    const profile = layouts.find(([re]) => re.test(line));
    if (!profile || !cab?.sc || !cab.cam?.matrixWorldInverse?.elements) return null;
    const { sc, cam } = cab;
    const [, width, speed, speedW, cells] = profile;
    const eye = cam.matrixWorld.elements.slice(12, 15);
    const W = innerWidth, H = innerHeight, project2 = projector(cam, W, H);
    let best = null;
    sc.traverse((o) => {
      if (best && best.panel !== "aux") return;
      if (!o.isMesh || o.userData?.mm2 || o.isInstancedMesh || !o.geometry?.attributes?.uv) return;
      for (let a = o; a; a = a.parent) if (a.visible === false) return;
      const m = o.material;
      if (!m || m.visible === false || m.colorWrite === false) return;
      const atlas = (m.map || m.emissiveMap)?.image;
      if (!atlas?.getContext || atlas.height < 128 || Math.abs(atlas.width * 384 / atlas.height - width) > 0.5) return;
      if (o.geometry.attributes.uv.count > 1024 || !o.geometry.attributes.position) return;
      for (const cell of cells) {
        const uv = cellUV(width, cell[0]);
        const full = readCell(o, uv, cell, eye);
        if (!full) continue;
        const fitSpot = fit(full, project2, W, H);
        if (!fitSpot) continue;
        best = {
          ...fitSpot,
          mode: "儀表板螢幕",
          hitObj: o,
          panel: cell[3],
          atlas,
          uv,
          full,
          speedUV: cellUV(width, speed, speedW),
          arrivalUV: cellUV(width, cells[0][0])
        };
        break;
      }
    });
    return best;
  }
  return { onPanel: onPanel2 };
})();
const { onMetroPanel, onRailPanel } = /* @__PURE__ */ (() => {
  const add = (a, b, t) => a.map((x, i) => x + t * b[i]);
  const sub = (a, b) => add(a, b, -1);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = (a) => a.map((x) => x / Math.hypot(...a));
  const at = (m, x, y, z) => [0, 1, 2].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]);
  const cell = (i) => [(512 * i + 2) / 1536, 4e-3, (512 * i + 510) / 1536, 0.996];
  function basis(o, uv, round, w, h) {
    const { position: p, uv: t } = o.geometry.attributes;
    const [l, d, r, u] = uv, xm = (l + r) / 2, ym = (d + u) / 2;
    const target = round ? [[l, ym], [r, ym], [xm, u], [xm, d]] : [[l, u], [r, u], [l, d], [r, d]];
    const pts = [];
    for (let i = 0; i < t.count; i++) {
      const x2 = t.getX(i), y2 = t.getY(i);
      for (let j = 0; j < 4; j++) {
        if (Math.abs(x2 - target[j][0]) < 4e-4 && Math.abs(y2 - target[j][1]) < 4e-4)
          pts[j] = at(o.matrixWorld.elements, p.getX(i), p.getY(i), p.getZ(i));
      }
    }
    const [a, b, c, f] = pts;
    if (!a || !b || !c || !f) return null;
    const dx = sub(b, a), dy = round ? sub(c, f) : sub(a, c);
    if (Math.abs(Math.hypot(...dx) - w) > 3e-3 || Math.abs(Math.hypot(...dy) - h) > 3e-3) return null;
    const x = unit(dx), y = unit(dy), z = cross(x, y);
    if (Math.hypot(...z) < 0.9999) return null;
    const center = add(a, round ? dx : sub(f, a), 0.5);
    return { pos: add(center, z, 2e-3), b: { x, y, z }, w, h };
  }
  function fit(cam, full, minWidth, gap = false) {
    const { pos, b, w, h } = full, W = innerWidth, H = innerHeight;
    const iv = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
    const bottom = H - (gap ? 10 : W <= 560 && W < H ? 116 : H <= 640 || W <= 960 ? 72 : 80);
    const point = (u, v) => add(add(pos, b.x, (u - 0.5) * w), b.y, (0.5 - v) * h);
    const screen = (u, v) => {
      const [x, y, z] = at(iv, ...point(u, v));
      const d = P[3] * x + P[7] * y + P[11] * z + P[15];
      if (!(d > 0)) return [NaN, NaN];
      return [
        W * 0.5 * (1 + (P[0] * x + P[4] * y + P[8] * z + P[12]) / d),
        H * 0.5 * (1 - (P[1] * x + P[5] * y + P[9] * z + P[13]) / d)
      ];
    };
    function cut(a2, b2, ok) {
      if (ok(a2)) return a2;
      if (!ok(b2)) return b2;
      for (let i = 0; i < 12; i++) {
        const k = (a2 + b2) / 2;
        if (ok(k)) b2 = k;
        else a2 = k;
      }
      return b2;
    }
    const l = cut(0, 1, (k) => screen(k, 0)[0] >= 8 && screen(k, 1)[0] >= 8);
    const r = cut(1, l, (k) => screen(k, 0)[0] <= W - 8 && screen(k, 1)[0] <= W - 8);
    if (l >= r) return null;
    const end = cut(1, 0, (k) => screen(l, k)[1] <= bottom && screen(r, k)[1] <= bottom);
    const quad = [screen(l, 0), screen(r, 0), screen(r, end), screen(l, end)];
    if (!quad.every(([x, y]) => x >= 8 && x <= W - 8 && y >= H * 0.4 && y <= bottom)) return null;
    if (gap && quad.some(([x]) => x < 0.53 * W || x > W - 180)) return null;
    const [a, c, e, f] = quad, px = [Math.min(c[0] - a[0], e[0] - f[0]), Math.min(f[1] - a[1], e[1] - c[1])];
    if (px[0] < minWidth || px[1] < 54 || px[0] / px[1] < 0.63) return null;
    const width = (r - l) * w, height = end * h;
    return {
      pos: point((l + r) * 0.5, end * 0.5),
      b,
      w: width,
      h: height,
      full,
      ch: W < H && W <= 560 ? 388 : Math.max(218, Math.min(416, Math.round(512 * height / width))),
      stats: { quad, px, crop: [l, 0, r, end], tried: [] }
    };
  }
  function onMetroPanel2(cab, line, unit2 = globalThis.ride?.state?.fleet39?.id) {
    if (!cab?.sc || !cab.cam?.matrixWorldInverse?.elements || !/^mrt-(BL|G|R|G_XBT|R_XBT|O_LUZHOU|O_XINZHUANG)-|^tymc-A-/.test(line)) return null;
    const id = unit2 || (/^tymc-/.test(line) ? "tymc-commuter" : /^mrt-BL-/.test(line) ? "c321" : /^mrt-[GR]-/.test(line) ? "c381" : "c371");
    const bl = id === "c321", air = /^tymc-/.test(line), portrait = innerWidth < innerHeight;
    let best = null, rank = 99;
    cab.sc.traverse((o) => {
      if (rank === 0 || !o.isMesh || o.userData?.mm2 || o.isInstancedMesh) return;
      for (let a = o; a; a = a.parent) if (a.visible === false) return;
      const g = o.geometry?.attributes, m = o.material;
      if (!g?.position || !g.uv || g.uv.count > 1024 || !m || m.visible === false || m.colorWrite === false) return;
      const atlas = (m.map || m.emissiveMap)?.image;
      if (!atlas?.getContext || atlas.height < 128) return;
      const old = atlas.width * 264 === atlas.height * 1440, round = bl && atlas.width === atlas.height * 2;
      const express = air && atlas.width * 416 === atlas.height * 704;
      if (!express && !round && !old && atlas.width !== atlas.height * 4) return;
      const speedUV = old ? [474 / 1440, 0, 966 / 1440, 1] : round ? [386 / 768, 4e-3, 766 / 768, 0.996] : cell(1);
      const arrivalUV = old ? [0.7, 0, 1, 1] : round || air ? null : cell(2);
      function take(face, uv, panel, priority, shared = false) {
        if (!face || priority >= rank) return;
        const gap = old && !portrait && innerWidth >= 780 && panel === "arrival";
        const spot = gap && fit(cab.cam, face, 82, true) || fit(cab.cam, face, portrait ? 90 : 82);
        if (!spot) return;
        best = { ...spot, hitObj: o, atlas, speedUV, arrivalUV, uv, mode: "儀表板螢幕", metroPanel: id, panel, dashGap: gap };
        if (shared) {
          best.phonePanel = id;
          best.ch = 388;
        }
        rank = priority;
      }
      if (express) {
        const uv = [353 / 704, 209 / 416, 703 / 704, 415 / 416];
        take(basis(o, uv, false, 0.364, 0.198), uv, "aux", 0);
      } else if (old) {
        take(basis(o, arrivalUV, false, 0.843 * 432 / 1440, 0.161), arrivalUV, "arrival", 0);
        if (portrait) take(basis(o, speedUV, false, 0.843 * 492 / 1440, 0.161), speedUV, "central", 1, true);
      } else if (round) {
        const diameter = 0.19 * 0.271 / 0.226;
        const dial = basis(o, speedUV, true, diameter, diameter);
        if (!dial) return;
        const small = portrait && innerWidth <= 560, low = !portrait && innerHeight <= 640;
        const w = small ? 0.158 : 0.392, h = low ? 0.132 : 0.218;
        const { x, y, z } = dial.b;
        const p = add(
          add(add(dial.pos, x, 0.1 + w / 2 + 0.079), y, 0.14 - h / 2 - 9e-3 + 0.01 * 0.271 / 0.226),
          z,
          0.022 - 4e-3 - 0.0201 * 0.271 / 0.226
        );
        take({ pos: p, b: dial.b, w, h }, null, "lamps", 0);
      } else if (air) {
        take(basis(o, cell(0), false, 0.252, 0.177), cell(0), "radio", 0);
        take(basis(o, cell(2), false, 0.262, 0.183), cell(2), "aux", 1);
      } else {
        take(basis(o, cell(2), false, 0.238, 0.171), cell(2), "arrival", 0);
        if (portrait) take(basis(o, cell(1), false, 0.238, 0.171), cell(1), "central", 1, true);
      }
    });
    return best;
  }
  const onRailPanel2 = /* @__PURE__ */ (() => {
    const add2 = (a, b, t) => a.map((x, i) => x + t * b[i]);
    const sub2 = (a, b) => add2(a, b, -1);
    const cross2 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit2 = (a) => a.map((x) => x / Math.hypot(...a));
    const at2 = (m, x, y, z) => [0, 1, 2].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]);
    function basis2(o, uv, round, w, h) {
      const { position: p, uv: t } = o.geometry.attributes;
      const [l, d, r, u] = uv, xm = (l + r) / 2, ym = (d + u) / 2;
      const target = round ? [[l, ym], [r, ym], [xm, u], [xm, d]] : [[l, u], [r, u], [l, d], [r, d]];
      const pts = [];
      for (let i = 0; i < t.count; i++) {
        const x2 = t.getX(i), y2 = t.getY(i);
        for (let j = 0; j < 4; j++) {
          if (Math.abs(x2 - target[j][0]) < 4e-4 && Math.abs(y2 - target[j][1]) < 4e-4)
            pts[j] = at2(o.matrixWorld.elements, p.getX(i), p.getY(i), p.getZ(i));
        }
      }
      const [a, b, c, f] = pts;
      if (!a || !b || !c || !f) return null;
      const dx = sub2(b, a), dy = round ? sub2(c, f) : sub2(a, c);
      if (Math.abs(Math.hypot(...dx) - w) > 3e-3 || Math.abs(Math.hypot(...dy) - h) > 3e-3) return null;
      const x = unit2(dx), y = unit2(dy), z = cross2(x, y);
      if (Math.hypot(...z) < 0.9999) return null;
      const center = add2(a, round ? dx : sub2(f, a), 0.5);
      return { pos: add2(center, z, 2e-3), b: { x, y, z }, w, h };
    }
    function fit2(cam, full, minWidth) {
      const { pos, b, w, h } = full, W = innerWidth, H = innerHeight;
      const iv = cam.matrixWorldInverse.elements, P = cam.projectionMatrix.elements;
      const bottom = H - (W <= 560 && W < H ? 116 : H <= 640 || W <= 960 ? 72 : 80);
      const point = (u, v) => add2(add2(pos, b.x, (u - 0.5) * w), b.y, (0.5 - v) * h);
      const screen = (u, v) => {
        const [x, y, z] = at2(iv, ...point(u, v));
        const d = P[3] * x + P[7] * y + P[11] * z + P[15];
        if (!(d > 0)) return [NaN, NaN];
        return [
          W * 0.5 * (1 + (P[0] * x + P[4] * y + P[8] * z + P[12]) / d),
          H * 0.5 * (1 - (P[1] * x + P[5] * y + P[9] * z + P[13]) / d)
        ];
      };
      function cut(a2, b2, ok) {
        if (ok(a2)) return a2;
        if (!ok(b2)) return b2;
        for (let i = 0; i < 12; i++) {
          const k = (a2 + b2) / 2;
          if (ok(k)) b2 = k;
          else a2 = k;
        }
        return b2;
      }
      const l = cut(0, 1, (k) => screen(k, 0)[0] >= 8 && screen(k, 1)[0] >= 8);
      const r = cut(1, l, (k) => screen(k, 0)[0] <= W - 8 && screen(k, 1)[0] <= W - 8);
      if (l >= r) return null;
      const end = cut(1, 0, (k) => screen(l, k)[1] <= bottom && screen(r, k)[1] <= bottom);
      const quad = [screen(l, 0), screen(r, 0), screen(r, end), screen(l, end)];
      if (!quad.every(([x, y]) => x >= 8 && x <= W - 8 && y >= H * 0.4 && y <= bottom)) return null;
      const [a, c, e, f] = quad, px = [Math.min(c[0] - a[0], e[0] - f[0]), Math.min(f[1] - a[1], e[1] - c[1])];
      if (px[0] < minWidth || px[1] < 54 || px[0] / px[1] < 0.63) return null;
      const width = (r - l) * w, height = end * h;
      return {
        pos: point((l + r) * 0.5, end * 0.5),
        b,
        w: width,
        h: height,
        full,
        ch: W < H && W <= 560 ? 388 : Math.max(218, Math.min(416, Math.round(512 * height / width))),
        stats: { quad, px, crop: [l, 0, r, end], tried: [] }
      };
    }
    const tiles = (W, H, x, y, w, h) => [x / W, 1 - (y + h) / H, (x + w) / W, 1 - y / H];
    const atlas384 = (width, x, w = 512) => [(x + 2) / width, 4e-3, (x + w - 2) / width, 0.996];
    const split = (face, left, right = 1) => face && {
      ...face,
      w: face.w * (right - left),
      pos: add2(face.pos, face.b.x, face.w * ((left + right) / 2 - 0.5))
    };
    const offset = (face, dx, dy, dz, w, h) => face && {
      b: face.b,
      w,
      h,
      pos: add2(add2(add2(face.pos, face.b.x, dx), face.b.y, dy), face.b.z, dz)
    };
    const targets = {
      emu900: [[0.299, 0.178], [0.303, 0.178], [0.336, 0.201]],
      emu700: [[0.339, 0.209], [0.226, 0.094], [0.339, 0.209]],
      emu3000: [[0.349, 0.197], [0.325, 0.191], [0.355, 0.216]],
      dr3100: [[0.297, 0.175]],
      "pp-e1000": [[0.299, 0.132], null, [0.382, 0.222]]
    };
    function onRailPanel3(cab, line, unit3 = globalThis.ride?.state?.fleet39?.id) {
      if (!cab?.sc || !cab.cam?.matrixWorldInverse?.elements || !/^(tra-|afr-)/.test(line) || /^tra-pingxi-/.test(line)) return null;
      const forest = line.startsWith("afr-"), portrait = innerWidth < innerHeight;
      let answer = null, best = 99;
      cab.sc.traverse((o) => {
        if (best === 0 || !o.isMesh || o.userData?.mm2 || o.isInstancedMesh) return;
        for (let a = o; a; a = a.parent) if (a.visible === false) return;
        const g = o.geometry?.attributes, m = o.material;
        if (!g?.position || !g.uv || g.uv.count > 1024 || !m || m.visible === false || m.colorWrite === false) return;
        const atlas = (m.map || m.emissiveMap)?.image;
        if (!atlas?.getContext || atlas.height < 128) return;
        const W = atlas.width, H = atlas.height;
        const ratio = (w, h = 384) => W * h === H * w;
        const flat = (uv, w, h) => basis2(o, uv, false, w, h);
        const dial = (uv, d) => basis2(o, uv, true, d, d);
        let speedUV = null, arrivalUV = null;
        function take(face, uv, panel = "aux", priority = 0, shared = false) {
          if (!face || priority >= best) return;
          const spot = fit2(cab.cam, face, portrait ? 74 : 80);
          if (!spot) return;
          answer = { ...spot, hitObj: o, atlas, speedUV, arrivalUV, uv, mode: "儀表板螢幕", railPanel: unit3 || line, panel };
          if (shared) {
            answer.phonePanel = unit3 || line;
            answer.ch = 388;
          }
          best = priority;
        }
        if (ratio(1080, 244)) {
          const face = flat([0, 0, 1, 1], forest ? 0.898 : 0.992, 0.233) || flat([0, 0, 1, 1], forest ? 0.804 : 0.888, forest ? 0.209 : 0.208);
          speedUV = [0, 0, 482 / 1080, 1];
          arrivalUV = [490 / 1080, 0, 1, 1];
          take(split(face, arrivalUV[0]), arrivalUV);
          return;
        }
        if (ratio(820, 360)) {
          const face = flat([0, 0, 1, 1], 0.319, 0.14);
          if (face) face.pos = add2(face.pos, face.b.z, 2e-3);
          speedUV = [0, 0, 355 / 820, 1];
          arrivalUV = [364 / 820, 0, 1, 1];
          take(split(face, arrivalUV[0]), arrivalUV);
          return;
        }
        if (forest) {
          if (ratio(2304)) {
            speedUV = atlas384(2304, 384, 384);
            const uv = atlas384(2304, 1152, 384);
            const a = dial(uv, 0.19 * 0.735);
            take(offset(a, 0.105, 0, 6e-3, 0.39, 0.178), uv, "gauges");
          } else if (ratio(1024, 512)) {
            speedUV = [0, 0, 0.5, 1];
            const a = dial(speedUV, 0.218);
            take(offset(a, 0.319, 0, 0.016, 0.228, 0.215), null, "gauges");
          }
          return;
        }
        if (ratio(1024, 400) && Object.hasOwn(targets, unit3)) {
          const [next, route, main] = targets[unit3];
          speedUV = main ? tiles(1024, 400, 6, 5, 318, 190) : null;
          arrivalUV = tiles(1024, 400, 343, 5, 318, 190);
          const secondary = tiles(1024, 400, 680, 5, 318, 190);
          take(flat(arrivalUV, ...next), arrivalUV);
          if (route) take(flat(secondary, ...route), secondary, "route", 1);
          if (main && portrait) take(flat(speedUV, ...main), speedUV, "central", 2, true);
          return;
        }
        if (ratio(1212, 512)) {
          const slot = (i) => tiles(1212, 512, 2 + i % 3 * 404, 2 + Math.floor(i / 3) * 256, 400, 252);
          if (unit3 === "emu800") {
            speedUV = slot(1);
            arrivalUV = slot(2);
            take(flat(arrivalUV, 0.228, 0.134), arrivalUV);
            take(flat(slot(3), 0.204, 0.128), slot(3), "radio", 1);
            take(flat(slot(5), 0.28, 0.16), slot(5), "route", 2);
          } else if (unit3 === "temu2000") {
            speedUV = slot(1);
            arrivalUV = slot(2);
            take(flat(arrivalUV, 0.303, 0.178), arrivalUV);
            take(flat(slot(0), 0.31, 0.174), slot(0), "radio", 1);
          }
          return;
        }
        if (ratio(1792) && unit3 === "emu800") {
          speedUV = atlas384(1792, 384, 384);
          arrivalUV = atlas384(1792, 768);
          take(flat(arrivalUV, 0.316, 0.182), arrivalUV, "arrival");
          const radio = atlas384(1792, 1280);
          take(flat(radio, 0.313, 0.208), radio, "radio", 1);
        } else if (ratio(1536) && unit3 === "emu900") {
          speedUV = atlas384(1536, 512);
          arrivalUV = atlas384(1536, 1024);
          take(flat(arrivalUV, 0.32, 0.223), arrivalUV, "arrival");
          const cars = atlas384(1536, 0);
          take(flat(cars, 0.327, 0.216), cars, "cars", 1);
          if (portrait) take(flat(speedUV, 0.34, 0.223), speedUV, "central", 2, true);
        } else if (ratio(2560) && unit3 === "temu2000") {
          speedUV = atlas384(2560, 768);
          arrivalUV = atlas384(2560, 2048);
          take(flat(arrivalUV, 0.359, 0.223), arrivalUV, "arrival");
          if (portrait) take(flat(speedUV, 0.378, 0.218), speedUV, "central", 1, true);
        } else if (ratio(1280) && unit3 === "dr1000") {
          speedUV = atlas384(1280, 0, 384);
          arrivalUV = atlas384(1280, 768);
          const atp = flat(arrivalUV, 0.213, 0.165);
          take(atp, arrivalUV, "atp");
          if (portrait && best > 1) {
            take(offset(atp, -0.302, -0.014, 0.0101, 0.238, 0.276), arrivalUV, "central", 1, true);
            if (best === 1) answer.pressureUV = atlas384(1280, 384, 384);
          }
        } else if (ratio(768) && unit3 === "emu500") {
          speedUV = atlas384(768, 0, 384);
          const uv = atlas384(768, 384, 384);
          const number = flat(uv, 0.216, 0.058);
          take(offset(number, 0, -0.06, 0, 0.25, 0.211), uv, "number");
          if (portrait) take(offset(number, 0.494, -0.068, -0.013, 0.152, 0.204), null, "lamps", 1);
        }
      });
      return answer;
    }
    return onRailPanel3;
  })();
  return { onMetroPanel: onMetroPanel2, onRailPanel: onRailPanel2 };
})();
const { onPhonePanel, paintPhonePanel } = /* @__PURE__ */ (() => {
  const profiles = [
    { line: /^thsr-main-/, id: "700T", width: 1408, speed: 384, arrival: 896, w: 0.408, h: 0.235 },
    { line: /^krtc-K[RO]-/, id: "KRKO", width: 1792, speed: 0, arrival: 1280, w: 0.34, h: 0.192 },
    { line: /^tra-pingxi-/, id: "DR1000", width: 1280, speed: 0, arrival: 768, w: 0.213, h: 0.165 }
  ];
  const add = (a, b, t) => a.map((x, i) => x + t * b[i]);
  const sub = (a, b) => add(a, b, -1);
  const unit = (a) => a.map((x) => x / Math.hypot(...a));
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const transform = (m, x, y, z) => [0, 1, 2].map((i) => m[i] * x + m[i + 4] * y + m[i + 8] * z + m[i + 12]);
  const uvOf = (w, x, n = 512) => [(x + 2) / w, 4e-3, (x + n - 2) / w, 0.996];
  function plane(o, profile, uv) {
    const { position, uv: t } = o.geometry.attributes;
    const pt = [];
    for (let k = 0; k < t.count; k++) {
      const u = t.getX(k), v = t.getY(k);
      const i = Math.abs(u - uv[0]) < 4e-4 ? 0 : Math.abs(u - uv[2]) < 4e-4 ? 1 : -1;
      const j = Math.abs(v - uv[3]) < 4e-4 ? 0 : Math.abs(v - uv[1]) < 4e-4 ? 2 : -1;
      if (i >= 0 && j >= 0) pt[i + j] = transform(
        o.matrixWorld.elements,
        position.getX(k),
        position.getY(k),
        position.getZ(k)
      );
    }
    const [tl, tr, bl, br] = pt;
    if (!tl || !tr || !bl || !br) return null;
    const right = sub(tr, tl), up = sub(tl, bl);
    const w = Math.hypot(...right), h = Math.hypot(...up);
    if (Math.abs(w - profile.w) > 4e-3 || Math.abs(h - profile.h) > 4e-3 || Math.hypot(...sub(br, add(bl, right, 1))) > 1e-3) return null;
    const x = unit(right), y = unit(up), z = cross(x, y), b = { x, y, z };
    if (Math.hypot(...z) < 0.9999) return null;
    const center = add(tl, sub(br, tl), 0.5);
    if (profile.id !== "DR1000") return { pos: add(center, z, 2e-3), b, w, h };
    return { pos: add(add(add(center, x, -0.302), y, -0.014), z, 0.0121), b, w: 0.238, h: 0.276 };
  }
  function bounds(cam, { pos, b, w, h }) {
    const W = innerWidth, H = innerHeight;
    const proj2 = cam.projectionMatrix.elements, iv = cam.matrixWorldInverse.elements;
    const quad = [];
    for (const [u, v] of [[-0.5, 0.5], [0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]]) {
      const p = add(add(pos, b.x, u * w), b.y, v * h);
      const [x, y, z] = transform(iv, ...p);
      const d = proj2[3] * x + proj2[7] * y + proj2[11] * z + proj2[15];
      if (!(d > 0)) return null;
      const X = W * 0.5 * (1 + (proj2[0] * x + proj2[4] * y + proj2[8] * z + proj2[12]) / d);
      const Y = H * 0.5 * (1 - (proj2[1] * x + proj2[5] * y + proj2[9] * z + proj2[13]) / d);
      if (!(X >= 6 && X <= W - 6 && Y >= H * 0.4 && Y <= H - (W <= 560 ? 116 : 96))) return null;
      quad.push([X, Y]);
    }
    const [a, c, e, f] = quad;
    const px = [Math.min(c[0] - a[0], e[0] - f[0]), Math.min(f[1] - a[1], e[1] - c[1])];
    if (px[0] < 115 || px[1] < 96) return null;
    return { quad, px, tried: [] };
  }
  function onPhonePanel2(cab, line) {
    if (innerWidth >= innerHeight || !cab?.sc || !cab.cam?.matrixWorldInverse?.elements) return null;
    const profile = profiles.find((p) => p.line.test(line));
    if (!profile) return null;
    const { width, speed, arrival, id } = profile, dr = id === "DR1000";
    const speedUV = uvOf(width, speed, dr ? 384 : 512), arrivalUV = uvOf(width, arrival);
    const uv = dr ? arrivalUV : speedUV;
    let answer = null;
    cab.sc.traverse((o) => {
      if (answer || !o.isMesh || o.userData?.mm2 || o.isInstancedMesh) return;
      const attrs = o.geometry?.attributes, m = o.material;
      if (!attrs?.position || !attrs.uv || attrs.uv.count > 1024 || !m || m.visible === false || m.colorWrite === false) return;
      for (let a = o; a; a = a.parent) if (a.visible === false) return;
      const atlas = (m.map || m.emissiveMap)?.image;
      if (!atlas?.getContext || atlas.height < 128 || Math.abs(atlas.width * 384 / atlas.height - width) > 0.5) return;
      const face = plane(o, profile, uv);
      if (!face) return;
      const stats = bounds(cab.cam, face);
      if (!stats) return;
      answer = {
        ...face,
        stats,
        mode: "儀表板螢幕",
        ch: 388,
        phonePanel: id,
        hitObj: o,
        atlas,
        uv,
        speedUV,
        arrivalUV,
        pressureUV: dr ? uvOf(width, 384, 384) : null
      };
    });
    return answer;
  }
  function paintPhonePanel2(cv, spot, render) {
    const result = render(cv);
    const { atlas, speedUV, arrivalUV, pressureUV } = spot;
    const ctx = cv.getContext("2d"), W = cv.width, H = cv.height;
    const left = pressureUV ? 0 : Math.round(W * (spot.phonePanel === "700T" ? 0.425 : 0.407));
    const top = pressureUV ? Math.round(H * 0.246) : 0;
    const part = (uv, y0, y1, x, y, w, h) => {
      const [u0, v0, u1, v1] = uv;
      const ah = (v1 - v0) * atlas.height;
      ctx.drawImage(
        atlas,
        u0 * atlas.width,
        (1 - v1) * atlas.height + ah * y0,
        (u1 - u0) * atlas.width,
        ah * (y1 - y0),
        x,
        y,
        w,
        h
      );
    };
    ctx.save();
    try {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(cv, 0, 0, W, H, left, top, W - left, H - top);
      ctx.fillStyle = "#05070B";
      if (pressureUV) {
        ctx.fillRect(0, 0, W, top);
        const side = Math.round((top - 8) * spot.h * W / (spot.w * H));
        part(pressureUV, 0, 1, 6, 4, side, top - 8);
        part(arrivalUV, 52 / 384, 216 / 384, side + 12, 4, W - side - 18, top - 8);
      } else {
        ctx.fillRect(0, 0, left, H);
        const sep = Math.round(H * 0.63);
        part(speedUV, 0, 1, 4, 5, left - 6, sep - 8);
        part(arrivalUV, 232 / 384, 359 / 384, 4, sep + 1, left - 6, H - sep - 6);
      }
    } finally {
      ctx.restore();
    }
    if (!result?.keys?.length) return result;
    return { ...result, keys: result.keys.map((k) => ({
      ...k,
      x0: left + k.x0 * (W - left) / W,
      x1: left + k.x1 * (W - left) / W,
      y0: top + k.y0 * (H - top) / H,
      y1: top + k.y1 * (H - top) / H
    })) };
  }
  return { onPhonePanel: onPhonePanel2, paintPhonePanel: paintPhonePanel2 };
})();
function paintRoute(x, g, s, i, n, l, t, w, h, scale) {
  const MW = w / scale, MH = h / scale;
  x.save();
  x.beginPath();
  x.rect(l, t, w, h);
  x.clip();
  x.translate(l, t);
  x.scale(scale, scale);
  const [tx, ty] = g.at(s), a = Math.max(0, i - 1), b = Math.min(n - 1, i + 2);
  let x0 = tx, x1 = tx, y0 = ty, y1 = ty;
  for (let j = a; j <= b; j++) {
    const [px, py] = g.st[j].xy;
    x0 = Math.min(x0, px);
    x1 = Math.max(x1, px);
    y0 = Math.min(y0, py);
    y1 = Math.max(y1, py);
  }
  const k = Math.max(MW / 22e4, Math.min(MW / 600, Math.min((MW - 90) / Math.max(1, x1 - x0), (MH - 30) / Math.max(1, y1 - y0))));
  const P = proj({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, k, rot: 0 }, MW, MH), TH = { ...T.night, sea: D.glass, casing: "#0A0F1C", stn: D.glass, halo: "rgba(11,18,34,.95)" };
  drawBase(x, g, s, P, MW, MH, TH, null);
  const [mx, my] = P(tx, ty), [hx, hy] = heading(g, s), ang = Math.atan2(-hy, hx);
  const font = (w < 300 ? "800 16px " : "700 13.5px ") + FONT, fontNx = (w < 300 ? "800 18px " : "800 14px ") + FONT;
  const placed = placeLabels(x, g, s, P, MW, MH, [[mx - 12, my - 12, mx + 12, my + 12]], font, (j) => j >= i - 1 && j <= i + 3);
  drawLabels(x, placed, TH, i, s, g, font, fontNx);
  drawTrain(x, mx, my, ang, TH, false);
  x.restore();
  return placed.map((p) => p.name);
}
function paintBoard(cv, g, h, ctl, spot) {
  const r = paintDash(cv, g, h, ctl, true), x = cv.getContext("2d"), H = cv.height;
  const i = nextIdx(g, h.s), n = g.st.length;
  x.save();
  x.beginPath();
  x.rect(16, 92, 248, H - 100);
  x.clip();
  if (spot.panel === "atp") {
    const [u, v, U, V] = spot.uv, a = spot.atlas;
    x.fillStyle = D.glass;
    x.fillRect(16, 92, 248, 62);
    x.drawImage(a, u * a.width, (1 - V + (V - v) * 0.135) * a.height, (U - u) * a.width, (V - v) * 0.42 * a.height, 17, 92, 246, 64);
  }
  const y = spot.panel === "atp" ? 156 : 92;
  const strip = spot.panel === "arrival" ? Math.min(65, Math.round(H * 0.18)) : 0;
  if (strip) {
    const [u, v, U, V] = spot.arrivalUV, a = spot.atlas;
    x.drawImage(a, u * a.width, (1 - V + (V - v) * 232 / 384) * a.height, (U - u) * a.width, (V - v) * 127 / 384 * a.height, 16, H - 8 - strip, 248, strip);
  }
  const mh = H - 8 - y - strip;
  r.labels = paintRoute(x, g, h.s, i, n, 16, y, 248, mh, Math.min(1.65, mh / 75));
  x.restore();
  return r;
}
