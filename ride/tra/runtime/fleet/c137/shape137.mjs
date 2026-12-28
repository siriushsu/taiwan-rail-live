import { openings } from "./fleet.mjs";
import { lights } from "./livery.mjs";
const sides = [-1, 1], iron = "#525e65", steel = "#b8c4c8", dark = "#252e33", black = "#162027", white = "#ffffff", cream = "#efece4";
const { min, max, abs, sin, cos, PI, hypot } = Math;
export function outline(c) {
  if (c.outline) return c.outline; // Blender 做的車身，斷面另外給
  const { roof: H, floor: F } = c, w = c.width * 0.5 - 0.023;
  if (c.id === "chu" && c.power) return [[F, 1.388], [0.962, 1.411], [1.061, w], [H - 0.65, w], [H - 0.29, w - 0.09], [H - 0.07, w - 0.37], [H, 0]];
  if (c.subway) return [[F, w - 0.085], [0.937, w], [2.09, w], [3.113, 1.467], [3.274, 1.354], [3.481, 0.752], [3.566, 0.18], [H, 0]];
  const d = c.rubber ? 0.068 : c.tram ? 0.079 : c.hsr ? 0.138 : c.forest ? 0.047 : 0.048;
  return [[F, w - d], [F + (c.tram ? 0.19 : 0.135), w], [H - (c.hsr ? 1.12 : 0.73), w], [H - 0.39, w - d * 0.6], [H - 0.228, w - d - 0.068], [H - 0.092, w - 0.335], [H - 0.024, w * 0.51], [H, 0]];
}
const radius = (pts, y) => {
  for (let j = 1; j < pts.length; j++) {
    const [a, x] = pts[j - 1], [b, u] = pts[j];
    if (y <= b) return x + (u - x) * max(0, (y - a) / (b - a));
  }
  return 0;
};
function face(g, c, lo, hi, toward, nose, low) {
  const { roof: H, floor: F, width: W, style: f } = c;
  const L = c.bodyLengthM / 2, tip = toward * L;
  const contour = (t, y2) => {
    const level = max(0, min(1, (y2 - F) / (H - F))), p = radius(hi, y2);
    let rake = 0.042 + 0.42 * level ** 1.7, exponent = c.subway ? 10 : 5;
    if (c.hsr) {
      rake = 0.015 + 0.953 * max(0, (level - 0.273) / 0.727) ** 1.29 + 0.102 * max(0, (0.273 - level) / 0.273) ** 2;
      exponent = 2.25;
    } else if (f === "puyuma" || f === "taroko" || f === "pp") {
      rake = 0.03 + 0.84 * max(0, (level - 0.3) / 0.7) ** 1.48 + 0.16 * max(0, (0.29 - level) / 0.29) ** 1.4;
      exponent = 3.2;
    } else if (c.tram || f === "hitachi" || f === "bud") {
      rake = 0.025 + 0.61 * abs((level - 0.34) / 0.68) ** 1.74;
      exponent = f === "citadis" ? 2.7 : 4.2;
    } else if (c.rubber || c.drawn || c.subway || f === "gang") rake = 0.04 + 0.24 * level ** 1.48;
    else if (f === "smile") rake = 0.016 + 0.55 * abs(level - 0.29) ** 1.3;
    else if (f === "beak") rake = 0.035 + 0.44 * min(1, max(0, (level - 0.27) * 6)) + 0.17 * level;
    if (c.bow) [rake, exponent] = c.bow(y2); // 車頭弧度另外給的車（0 系）
    const z = nose ? tip - toward * c.nose * (rake + (1 - rake) * abs(t) ** exponent) : tip;
    return [toward * p * t, y2, z];
  };
  const cuts = hi.map((a) => a[0]);
  const rows = low ? 6 : c.rows || 13;
  if (nose) for (let a = 1; a < rows; a++) cuts.push(F + (H - F) * a / rows);
  const y = cuts.sort((a, b) => a - b).filter((a, i, v) => !i || a > v[i - 1] + 1e-4);
  const N = nose ? low ? 8 : c.hsr ? 26 : 18 : 2;
  for (let j = 1; j < y.length; j++) {
    for (let k = 0; k < N; k++) {
      const l = k / N * 2 - 1, r = (k + 1) / N * 2 - 1;
      const t = y[j], b = y[j - 1], P = contour(l, t), Q = contour(r, t), R = contour(r, b), A = contour(l, b);
      const tex = nose ? "face" : "back";
      const i = g.tex.length;
      const u = R.map((v2, i2) => v2 - A[i2]), v = P.map((v2, i2) => v2 - A[i2]);
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], s = hypot(...n);
      g.face(P, Q, R, A, white, nose ? 5 : 0, tex, n.map((a) => a / s));
      const [left, top, rt, bt] = [g.tex[i], g.tex[i + 1], g.tex[i + 2], g.tex[i + 5]];
      for (const [j2, pt] of [P, Q, R, A].entries()) {
        g.tex[i + 2 * j2] = left + (rt - left) * (0.5 + toward * pt[0] / W);
        g.tex[i + 2 * j2 + 1] = top + (bt - top) * (H - pt[1]) / (H - F);
      }
    }
  }
  if (!nose) return;
  if (!c.metro) {
    for (let k = 0; k < N; k++) {
      const l = k / N * 2 - 1, r = (k + 1) / N * 2 - 1, a = contour(l, F), b = contour(r, F), z = tip - c.nose;
      g.face(a, b, [b[0], F, z], [a[0], F, z], dark, 0, null, [0, -1, 0]);
      if (c.hsr) {
        const under = (q) => [q[0] * 0.971, 0.225, q[2] - 0.358];
        g.face(a, b, under(b), under(a), "#81898b", 1, null, [0.59 * l, -0.32, 0.68]);
      }
    }
  }
  const [lx, ly, lr] = lights(c);
  const Y = H - ly / 528 * (H - F), X = (0.5 - lx / 458) * W;
  for (const a of sides) {
    const P = contour(a * X / radius(hi, Y), Y), r = lr / 458 * W;
    const patch = (dx, dy) => {
      const h = Y + dy;
      const q = contour((a * X + dx) / radius(hi, h), h);
      q[2] += (low ? 0.048 : 0.026) * toward;
      return q;
    };
    for (let i = 0; i < (low ? 8 : 16); i++) {
      const unit = (k) => [r * 1.34 * cos(k * 2 * PI / (low ? 8 : 16)), r * 1.34 * sin(k * 2 * PI / (low ? 8 : 16))];
      g.face(patch(0, 0), patch(...unit(i)), patch(...unit(i + 1)), null, steel, 1, null, [0, 0, toward]);
    }
    const lens = (x, y2) => {
      const p = patch(x * r, y2 * r);
      p[2] += 0.012 * toward;
      return p;
    };
    const m = low ? 8 : 16;
    for (let j = 0; j < m; j++) {
      const unit = (k) => [cos(k * 2 * PI / m), sin(k * 2 * PI / m)], a2 = unit(j), b = unit(j + 1);
      g.face(lens(0, 0), lens(...a2), lens(...b), null, c.edge ? white : iron, c.edge ? c.last ? 8 : 7 : 0, null, [0, 0, toward]);
      g.tex.splice(-6, 6, 0.5, 0.5, ...a2.map((x) => 0.5 + 0.5 * x), ...b.map((x) => 0.5 + 0.5 * x));
    }
  }
}
function core(g, c, low, pts) {
  const L = c.bodyLengthM / 2, A = -L, B = L - c.nose, F = c.floor, H = c.roof;
  for (const s of sides) for (let j = 1; j < pts.length; j++) {
    const [y, x] = pts[j - 1], [u, b] = pts[j], r = hypot(u - y, b - x);
    const col = c.lid && y > H - (c.lidAt || 0.5) ? c.lid : c.power && !c.forest ? c.id === "e1000" ? steel : c.band : c.skin;
    const inox = c.local || c.diesel || c.subway || ["airport", "express", "krtc", "tmrt"].includes(c.id);
    g.face([s * x, y, A], [s * x, y, B], [s * b, u, B], [s * b, u, A], col, inox ? 9 : c.coat || 10, null, [s * (u - y) / r, (x - b) / r, 0]);
  }
  const w = pts[0][1];
  g.face([-w, F, A], [-w, F, B], [w, F, B], [w, F, A], dark, 0, null, [0, -1, 0]);
  face(g, c, null, pts, -1, false, low);
  face(g, c, null, pts, 1, c.cab, low);
  for (const s of sides) {
    const outside = c.edge && (s === 1 && c.cab || c.last && !c.cab && s === (c.flip ? 1 : -1));
    if (!outside) {
      const d = (c.lengthM - c.bodyLengthM) / 2 + 0.018, xx = c.tram ? w - 0.1 : c.subway ? 0.98 : 0.764;
      const top = H - (c.tram ? 0.24 : 0.35), bt = F + 0.12;
      for (const u of sides) {
        const x = xx * u, z = L * s;
        g.face([x, top, z], [x, top, z + d * s], [x, bt, z + d * s], [x, bt, z], white, 0, "rib", [u, 0, 0]);
      }
      g.box(0, (top + bt) / 2, (L + d / 2 + 0.01) * s, 2 * xx, top - bt, d - 0.02, dark, 0, "x"); // 內側面離端板 2 公分，同一個平面會閃
      if (c.id === "c341" || c.id === "c371" || c.tram) for (let i = 0; i < 3; i++) {
        const x = c.tram ? c.width * 0.5 - 0.092 : 1.24;
        g.box(0, (top + bt) / 2, (L + d * (i + 0.5) / 3) * s, 2 * x, top - bt, d * 0.131, "#41484b", 0, "y");
      }
    }
    if (outside && c.last && !c.cab) {
      for (const u of sides) {
        const x = u * c.width * 0.346, z = s * (L + 0.014), y = c.paneY - 0.642;
        g.box(x, y, z, 0.176, 0.171, 0.046, iron);
        g.face([x - 0.061, y + 0.061, z + s * 0.03], [x + 0.061, y + 0.061, z + s * 0.03], [x + 0.061, y - 0.061, z + s * 0.03], [x - 0.061, y - 0.061, z + s * 0.03], white, 8, null, [0, 0, s]);
        g.tex.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1);
      }
    }
    if (!c.hsr && !c.tram) {
      const h = F + 0.016;
      // 尖頭車的車頭下緣往後收，橫樑與連結器跟著縮進去
      const tuck = c.bare && c.cab && s === 1 && c.nose > 0.8 ? c.nose * 0.2 : 0;
      g.box(0, h - 0.055, s * (L - 0.02 - tuck), 0.31, 0.145, 0.344, dark);
      g.box(0, h - 0.027, s * (L + 0.143 - tuck), 0.41, 0.19, 0.1, iron);
      if (outside) {
        g.box(0, F - 0.2, s * (L - 0.28 - tuck), tuck ? 1.108 : min(1.86, c.width * 0.8), 0.14, 0.3, iron, 1);
        for (const u of sides) g.box(u * 0.446, h - 0.104, s * (L - 0.151 - tuck), 0.21, 0.14, 0.14, black);
      }
    }
  }
}
function side(g, c, fine, low, pts) {
  const { glass, doors, dw, r, tall = [] } = openings(c), L = c.bodyLengthM / 2;
  const { roof: H, base: Y, paneY: cy, windowH: ch, style: f, band: B, accent: A, floor: F } = c;
  for (const s of sides) {
    let band = function(y, h, col, inc = 3e-3) {
      patch(mid, y, span, h, col, c.coat || 10, null, inc);
    };
    const patch = (z, y, w, h, col, mode = 0, map = null, inc = 6e-3) => {
      const U = min(H - 0.03, y + h / 2), D = max(F + 8e-3, y - h / 2);
      if (w <= 0 || U <= D) return;
      const top = [U, ...pts.filter(([v]) => v < U - 1e-4 && v > D + 1e-4).map((v) => v[0]).reverse(), D];
      for (let i = 1; i < top.length; i++) {
        const a = top[i - 1], b = top[i], xa = s * (radius(pts, a) + inc), xb = s * (radius(pts, b) + inc);
        const l = z + s * w / 2, q = z - s * w / 2;
        g.face([xa, a, l], [xa, a, q], [xb, b, q], [xb, b, l], col, mode, map, [s, 0, 0], [0, (U - a) / (U - D), 1, (U - b) / (U - D)]);
      }
    };
    const span = r + L, mid = (r - L) / 2;
    const sill = cy - 0.5 * ch;
    if (!fine) {
      if (c.belts) for (const v of c.belts) band(...v);
      else if (c.subway) {
        band(1.631, 0.245, B);
        band(1.423, 0.054, A);
      } else if (c.tram) {
        band(cy, ch + 0.265, black);
        band(0.648, 0.256, B);
        band(H - 0.264, 0.28, B);
        if (f === "wave") band(0.453, 0.086, A);
        if (f === "citadis") band(0.455, 0.129, A);
      } else if (c.rubber) {
        band(1.315, 0.178, B);
        band(1.485, 0.102, A);
        band(H - 0.174, 0.148, iron);
      } else if (f === "hitachi" || f === "bud") {
        band(cy, ch + 0.14, dark);
        band(sill - 0.214, 0.29, B);
        band(H - 0.295, 0.248, B);
        if (f === "hitachi") {
          band(0.99, 0.42, B);
          for (let j = 0; j < min(35, span / 0.18); j++) {
            const z = -L + 0.15 + 0.169 * j;
            for (let i = 0; i < 3; i++) if ((j * 13 + i * 49) % 23 > 6 + j * 0.4) patch(z, 1.12 + i * 0.143, 0.136, 0.127, white, 0, null, 5e-3);
          }
        } else band(0.939, 0.094, A);
      } else if (f === "siemens") {
        const strip = (z, u, a, b, h, col) => {
          const x = s * (radius(pts, a) + 4e-3);
          g.face([x, a, z], [x, b, u], [x, b - h, u], [x, a - h, z], col, 10, null, [s, 0, 0]);
        };
        const y = (i) => sill - 0.069 + 0.046 * sin(PI * i / 15);
        for (let i = 0; i < 30; i++) {
          const z = -L + i * span / 30, u = z + span / 30;
          strip(z, u, y(i), y(i + 1), 0.232, B);
          strip(z, u, y(i) + 0.059, y(i + 1) + 0.059, 0.052, A);
        }
        band(H - 0.37, 0.096, B);
      } else if (f === "airport") {
        band(1.385, 0.496, B);
        band(1.721, 0.094, A);
        band(H - 0.359, 0.158, B);
        if (c.cab) {
          const x = s * (radius(pts, 1.8) + 5e-3), y = (t) => 1.634 + 0.548 * t * t * (3 - 2 * t);
          for (let j = 0; j < 12; j++) {
            const a = j / 12, b = (j + 1) / 12, m = r - 3.61 * (1 - a), n = r - 3.61 * (1 - b);
            g.face([x, y(a), m], [x, y(b), n], [x, 1.52, n], [x, 1.52, m], B, 10, null, [s, 0, 0]);
            g.face([x, y(a) + 0.094, m], [x, y(b) + 0.094, n], [x, y(b), n], [x, y(a), m], A, 10, null, [s, 0, 0]);
          }
        }
      } else if (c.hsr) {
        band(1.402, 0.33, B);
        band(1.629, 0.085, A);
      } else if (c.power && !c.forest) {
        band(cy + 0.058, 1.276, c.id === "e1000" ? steel : c.skin);
        band(1.402, c.id === "e1000" ? 0.65 : 0.081, c.id === "e1000" ? c.band : c.skin);
      } else if (f === "taroko") {
        band(cy, 1.3, A);
        band(sill - 0.306, 0.129, B);
      } else if (f === "puyuma") {
        band(1.507, 0.192, B);
        band(H - 0.34, 0.104, B);
        if (c.cab) {
          const x = s * (radius(pts, cy) + 5e-3);
          g.face([x, 2.966, r - 1.501], [x, 2.966, r], [x, 1.446, r], [x, 1.446, r - 2.275], B, 10, null, [s, 0, 0]);
        }
      } else if (c.forest) {
        band(cy, ch + 0.22, c.power ? c.skin : c.band);
        band(1.202, 0.121, B);
        band(1.011, 0.043, A);
      } else if (f === "electric") {
        band(cy, 1.16, B);
        band(F + 0.124, 0.18, B);
      } else if (f === "pp") {
        band(1.245, 0.57, B);
        band(H - 0.245, 0.229, B);
        band(1.62, 0.052, B);
      } else if (f === "smile") {
        band(sill - 0.15, 0.182, B);
        band(sill - 0.29, 0.049, A);
        band(H - 0.34, 0.07, B);
      } else if (f === "beak") {
        band(1.512, 0.313, B);
        band(1.51, 0.05, white);
        band(1.753, 0.056, A);
        band(H - 0.34, 0.083, A);
      } else {
        band(sill - 0.204, 0.274, B);
        band(sill - 0.018, 0.057, A);
        band(H - 0.364, 0.112, B);
      }
      band(F + 0.071, 0.115, c.tram ? iron : "#667078", 5e-3); // 壓在色帶外面，不能跟它同一平面
      for (const o of glass) patch(o.z, cy, o.w, ch, white, 4, "window", 9e-3);
      for (const o of tall) patch(o.z, o.y, o.w, o.h, white, 4, "crew", 9e-3); // 接近落地的高窗
      for (const z of doors) patch(z, Y + 0.929, dw, 1.886, white, 4, "door", 0.013);
      if (c.cab && (!c.power || c.forest)) {
        const cw = c.cabW ? c.cabW : c.hsr ? 0.63 : c.tram ? 0.83 : c.rubber ? 0.64 : c.forest ? 0.67 : 1.185;
        if (!c.hsr) patch(r - cw / 2 - 0.076, c.cabY || cy, cw, c.cabT || ch * 0.963, white, 5, "cab", 0.011);
      }
      if (c.power) {
        if (!c.forest) for (const v of sides) {
          patch(v > 0 ? r - 0.73 : -L + 0.71, cy, 1.098, 0.984, white, 5, "cab", 0.013);
          patch(v > 0 ? r - 1.772 : -L + 1.771, 2.142, 0.819, 1.836, white, 5, "crew", 0.016);
        }
        for (const v of [-1, 0, 1]) {
          const z = mid + v * span * 0.174;
          patch(z, cy - 0.046, span * 0.143, 0.836, white, 0, "vent", 0.011);
          if (!low) {
            for (const u of [-1, 1]) patch(z + u * span * 0.072, cy - 0.046, 0.028, 0.879, steel, 1, null, 0.015);
            patch(z, cy - 0.51, span * 0.146, 0.047, iron, 1, null, 0.015);
            if (v === 0) for (const u of [-1, 1]) patch(z + u * span * 0.024, cy - 0.046, 0.034, 0.86, iron, 1, null, 0.014);
          }
        }
      } else if (!doors.length && !glass.length && c.id === "express") {
        for (const z of [-7.61, -4.12, -0.63, 2.86, 6.35]) {
          patch(z, 2.03, 2.1, 1.813, steel, 9, null, 9e-3);
          patch(z, 2.61, 2, 0.48, white, 0, "vent", 0.013);
          patch(z, 1.768, 0.021, 1.121, iron, 0, null, 0.012);
        }
      }
      if (!c.power && !c.forest && !c.hsr && c.id !== "chu" && span > 5.1 && glass.length) {
        const signZ = tall[0]?.z ?? glass.at(Math.floor(glass.length * 0.32))?.z ?? doors[0] ?? mid;
        patch(signZ, min(cy + ch / 2 + 0.153, H - 0.21), 1.116, 0.186, white, 6, "side", 0.014);
      }
      continue;
    }
    if (!low) {
      for (const o of glass) {
        if (!c.open) patch(o.z, sill - 9e-3, o.w + 0.01, 0.021, steel, 1, null, 0.014);
        if (c.forest || c.id === "emu500" && !c.open) patch(o.z, cy + 0.19, o.w - 0.028, 0.025, iron, 1, null, 0.015);
      }
      for (let j = 1; j < Math.floor(span / 1.75); j++) {
        const z = -L + j * 1.75;
        patch(z, F + 0.261, 7e-3, 0.237, iron, 0, null, 6.5e-3);
      }
      patch(mid, H - 0.439, span, 0.019, iron, 0, null, 9e-3);
    }
    if (c.power && !low) {
      for (const z of [-L + 2.322, r - 2.322]) {
        patch(z, 1.834, 0.042, 1.434, steel, 1, null, 0.018);
        patch(z, 1.842, 0.026, 1.337, dark, 0, null, 0.0205);
      }
    }
    for (const z of doors) {
      for (const b of sides) patch(z + b * (dw / 2 + 0.021), Y + 0.926, 0.018, 1.835, steel, 1, null, 0.017);
      patch(z, Y + 6e-3, dw + 0.096, 0.054, iron, 1, null, 0.0195);
      patch(z, Y + 1.908, dw + 0.111, 0.031, steel, 1, null, 0.015);
      if (!low) {
        patch(z, Y - 0.033, dw + 0.056, 0.013, white, 1, null, 0.019);
        if (f === "c301") {
          const x = s * (radius(pts, Y + 1.989) + 0.012);
          g.rod([x, Y + 1.989, z + dw * 0.45], [x + s * 9e-3, Y + 1.989, z + dw * 0.45], 0.039, "#da8534", 0, 8, true);
        } else {
          patch(z + dw * 0.45, Y + 1.989, 0.112, 0.065, black, 0, null, 0.014);
          patch(z + dw * 0.45, Y + 1.989, 0.084, 0.035, "#dd7c38", 0, null, 0.018);
        }
      }
    }
  }
}
function bogies(g, c, fine, low) {
  if (c.bare) return; // 轉向架由呼叫端自己畫
  const tire = c.rubber, small = c.forest || c.tram;
  const R = c.tram ? 0.285 : tire ? 0.384 : c.forest ? c.power ? 0.3395 : 0.301 : c.hsr ? 0.43 : 0.419;
  const ax = c.tram ? 0.87 : c.forest ? c.power ? 0.635 : 0.716 : tire ? 0.825 : 1.137;
  const wh = c.rail / 2 + 0.036;
  const Z = c.tram ? [c.cab ? -0.635 : 0] : sides.map((s) => s * min(c.bodyLengthM * 0.351, c.bodyLengthM / 2 - ax - R - 0.241, c.hsr && c.cab && s === 1 ? c.bodyLengthM / 2 - c.nose - ax - 0.51 : Infinity));
  if (c.tram && c.i % 2) return;
  for (const z of Z) {
    if (!fine) {
      g.box(0, R + 0.08, z, wh * 2 - 0.09, 0.24, 2 * ax + 0.374, dark, 0, "y");
      for (const s of sides) {
        const x = wh * s;
        g.box(x, 0.49, z, 0.197, 0.184, ax * 2 + 0.35, iron, 0, "y");
        for (const a of sides) g.wheel(x, R, z + a * ax, R, s, low ? 8 : 14, !tire && low);
      }
    } else for (const a of sides) {
      const t = z + a * ax;
      if (!low) g.rod([-wh, R, t], [wh, R, t], 0.11, iron, 0, 8);
      for (const s of sides) {
        const x = (wh + 0.136) * s;
        for (const [i, col] of (low ? [iron] : [dark, iron, steel]).entries()) g.rod([x - s * 0.063 + i * s * 0.035, R, t], [x + s * (0.015 + i * 0.04), R, t], (0.182 - i * 0.046) * (small ? 0.77 : 1), col, i ? 1 : 0, low ? 6 : 10, true);
        if (!low) {
          for (let j = 0; j < 3; j++) g.box(x, 0.634 + j * 0.047, t - a * 0.29, 0.144, 0.031, 0.147, j === 1 ? black : iron);
          g.rod([x, 0.368, t], [x, 0.728, t - a * 0.516], 0.043, steel, 1, 6);
        }
      }
    }
  }
}
function equipment(g, c, fine, low) {
  const L = c.bodyLengthM / 2, H = c.roof, F = c.floor, w = c.width;
  const unit = min(3.292, L * 0.56), hh = min(c.height - H, 0.235);
  const zs = c.pods ? [] : c.tram ? [0] : sides.map((s) => s * L * 0.434);
  c.pods?.(g, c, fine, low);
  if (!fine) {
    if (!c.tram) {
      if (c.hsr) {
        for (const s of sides) {
          const z1 = -L + 0.043, z2 = L - c.nose + 0.036, x = s * (w / 2 - 0.131);
          g.face([x, F + 0.024, z1], [x, F + 0.024, z2], [x * 0.976, 0.228, z2], [x * 0.976, 0.228, z1], "#7d8788", 1, null, [s, -0.15, 0]);
        }
      }
      const boxZ = min(0.9 * L, 8.6);
      g.box(0, F - 0.133, 0, w * 0.692, 0.319, boxZ, dark, 0, "y");
      if (!c.subway && hh > 0.034) {
        for (const z of zs) if (z + unit / 2 < L - c.nose + 0.05) g.box(0, H + hh * 0.41 - 0.05, z, w * 0.465, hh * 0.91 + 0.1, unit, "#899698", 1);
      }
    } else {
      g.box(0, H + 0.072, -c.nose / 2, w * 0.77, 0.33, c.bodyLengthM - c.nose - 0.207, iron);
    }
    return;
  }
  if (!low) {
    for (const s of sides) {
      const x = s * (w * 0.347 + 0.01);
      for (let j = 0; j < 3; j++) {
        const z = (j - 1) * min(L * 0.27, 2.54), a = min(L * 0.24, 2.26);
        if (!c.tram && F > 0.617) g.face([x, F, z + a * s / 2], [x, F, z - a * s / 2], [x, F - 0.309, z - a * s / 2], [x, F - 0.309, z + a * s / 2], white, 0, j === 1 ? "vent" : "case", [s, 0, 0]);
      }
      if (!c.subway) g.box(s * w * 0.249, H - 0.035, -c.nose / 2, 0.026, 0.04, c.bodyLengthM - c.nose - 0.19, iron);
    }
    for (const z of zs) if (!c.subway && hh > 0.034 && z + unit / 2 < L - c.nose + 0.05) {
      const y = H + hh * 0.89 + 0.055;
      if (y < c.height) g.face([-0.525, y, z - unit * 0.44], [0.525, y, z - unit * 0.44], [0.525, y, z + unit * 0.44], [-0.525, y, z + unit * 0.44], white, 1, "air", [0, 1, 0]);
    }
  }
  if (c.pantograph && !c.subway && c.height - H > 0.115) {
    const f = c.power ? 1 : 0, z = f ? -L * 0.63 : 0, y = H + 0.045, h = c.height - y - 0.025;
    for (const s of sides) {
      const a = s * 0.36;
      g.rod([a, y, z - 0.65], [a, y + h * 0.48, z + 0.56], 0.027, dark, 0, 5);
      g.rod([a, y + h * 0.48, z + 0.56], [a, y + h, z - 0.36], 0.024, iron, 1, 5);
    }
    g.box(0, y + h, z - 0.36, 1.381, 0.026, 0.058, dark);
  }
}
// 四面牆，窗戶留洞：side [中心 z, 寬, 中心 y, 高]，ends 是前牆的窗 [中心 x, 寬]，rear 是後牆的，沒給就跟前牆一樣
export function walls(g, { z, w, d, lo, hi, side, ends, rear, y, h }, color) {
  const quad = (p, q, a, b, n) => b > a + 1e-3 && g.face([p[0], b, p[1]], [q[0], b, q[1]], [q[0], a, q[1]], [p[0], a, p[1]], color, 10, null, n);
  const run = (at, a, b, holes, y2, h2, n) => {
    let t = a;
    for (const [c, k] of holes) {
      const l = c - k / 2 + 0.02, r = c + k / 2 - 0.02;
      quad(at(t), at(l), lo, hi, n);
      quad(at(l), at(r), lo, y2 - h2 / 2 + 0.02, n);
      quad(at(l), at(r), y2 + h2 / 2 - 0.02, hi, n);
      t = r;
    }
    quad(at(t), at(b), lo, hi, n);
  };
  for (const s of sides) {
    run((v) => [s * w / 2, v], z - d / 2, z + d / 2, side ? [[side[0], side[1]]] : [], side?.[2], side?.[3], [s, 0, 0]);
    run((v) => [v, z + s * d / 2], -w / 2, w / 2, s > 0 ? ends : rear || ends, y, h, [0, 0, s]);
  }
}
function mountain(g, c, fine, low) {
  const red = c.skin, L = c.bodyLengthM / 2;
  function panel(s, x, y, z, w, h, tex) {
    g.face([x * s, y + h / 2, z + w / 2 * s], [x * s, y + h / 2, z - w / 2 * s], [x * s, y - h / 2, z - w / 2 * s], [x * s, y - h / 2, z + w / 2 * s], white, tex === "cab" ? 5 : 0, tex, [s, 0, 0]);
  }
  if (!fine) {
    g.box(0, 0.751, 0, 2.03, 0.234, 2 * L, black);
    g.box(0, 0.886, 0, 2.026, 0.097, 2 * L - 0.012, red);
    g.box(0, 0.52, 0, 1.01, 0.51, 3.01, dark);
    g.box(0, 1.926, 2.2, 1.948, 2.036, 2.26, red, 10);
    g.box(0, 2.96, 2.2, 2.058, 0.117, 2.469, iron);
    g.box(0, 3.04, 2.2, 1.69, 0.094, 2.417, iron);
    g.box(0, 1.438, 3.96, 1.232, 1.064, 1.266, red, 10);
    g.box(0, 1.703, -1.7, 1.406, 1.559, 5.56, red, 10);
    g.box(0, 2.508, -1.7, 1.426, 0.072, 5.565, iron);
    g.box(0, 2.563, 0.22, 0.53, 0.247, 0.72, iron);
    g.rod([0, 2.601, 0.22], [0, 2.932, 0.22], 0.124, black, 0, 10, true);
    for (const s of sides) {
      panel(s, 0.981, 2.378, 2.23, 1.736, 0.803, "cab");
      for (let k = 0; k < 5; k++) panel(s, 0.715, 1.921, 0.422 - k * 1.036, 0.916, k === 0 ? 0.452 : 0.813, "vent");
      g.box(s * 0.709, 1.289, -1.7, 0.022, 0.123, 5.54, cream);
      g.box(s * 0.981, 1.289, 2.21, 0.019, 0.123, 2.22, cream);
      g.box(s * 0.622, 1.289, 3.96, 0.018, 0.123, 1.251, cream);
      g.box(0, 0.484, s * (L - 0.058), 1.785, 0.482, 0.123, iron);
      g.box(0, 0.618, s * L, 0.299, 0.226, 0.395, dark);
      for (const v of sides) {
        const x = 0.481 * v, z = 2.2 + s * 1.141;
        g.face([x - 0.416, 2.79, z], [x + 0.416, 2.79, z], [x + 0.416, 1.993, z], [x - 0.416, 1.993, z], white, 5, "cab", [0, 0, s]);
      }
      const a = s * 0.161;
      g.rod([a, 1.776, 4.58], [a, 1.776, 4.662], 0.129, iron, 0, 12, true);
      g.face([a - 0.098, 1.874, 4.671], [a + 0.098, 1.874, 4.671], [a + 0.098, 1.678, 4.671], [a - 0.098, 1.678, 4.671], white, 7, null, [0, 0, 1]);
      g.tex.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1);
      for (const [y, h] of [[1.484, 0.14], [1.275, 0.044]]) g.face([s * 0.621, y, 4.607], [0, y - 0.238, 4.607], [0, y - 0.238 - h, 4.607], [s * 0.621, y - h, 4.607], cream, 10, null, [0, 0, 1]);
      for (const [a2, b] of [[-4.741, 1.028], [3.38, 4.762]]) {
        const x = s * 0.971;
        for (let z = a2; z < b; z += 1.187) g.box(x, 1.337, z, 0.033, 0.825, 0.033, cream);
        g.box(x, 1.337, b, 0.033, 0.825, 0.033, cream);
        g.box(x, 1.732, (a2 + b) / 2, 0.032, 0.039, b - a2, cream);
      }
    }
  } else for (const s of sides) {
    g.rod([s * 0.823, 2.021, 3.361], [s * 0.423, 2.365, 3.361], 0.016, black, 0, 5);
    g.box(s * 0.462, 2.372, 3.367, 0.64, 0.029, 0.021, black);
    for (let i = 0; i < 3; i++) g.box(s * 0.892, 0.346 + i * 0.192, 4.62, 0.219, 0.048, 0.391, iron);
    if (!low) for (let i = 0; i < 6; i++) g.box(s * 0.713, 1.724, 0.96 - 1.038 * i, 0.025, 1.389, 0.026, iron);
  }
}
export function shape137(g, c, fine, low) {
  const start = g.p.length;
  if (c.build) {
    c.build(g, c, fine, low, { walls, lights });
    return;
  }
  const pts = outline(c);
  if (c.forest && c.power) {
    mountain(g, c, fine, low);
    bogies(g, c, fine, low);
    return;
  }
  if (!fine) core(g, c, low, pts);
  side(g, c, fine, low, pts);
  bogies(g, c, fine, low);
  equipment(g, c, fine, low);
  if (c.cabEnd === -1 || c.diesel && c.i % 3 === 2 && !c.last || c.id === "emu500" && c.i % 4 === 3 && !c.last) {
    for (let j = start; j < g.p.length; j += 3) for (let a of [j, j + 2]) {
      g.p[a] *= -1;
      g.n[a] *= -1;
    }
  }
}
