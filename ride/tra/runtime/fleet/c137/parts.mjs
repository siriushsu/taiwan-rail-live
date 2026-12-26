import * as T from "../../three.js";
import { tiles, numberTile, headTile } from "./paint.mjs";
import { layout } from "./sizes.mjs";
const tau = Math.PI * 2, sides = [-1, 1], vec = (...v) => new T.Vector3(...v);
const colorCache = /* @__PURE__ */ new Map();
function rgb(hex) {
  if (!colorCache.has(hex)) colorCache.set(hex, new T.Color(hex).toArray());
  return colorCache.get(hex);
}
const gray = "#666f74", coal = "#252b32", black = "#141b21", tire = "#444b50", al = "#aeb8ba", white = "#ffffff";
const uv = (name) => {
  if (!name) return [0, 0, 0, 0];
  const [x, y, w, h] = typeof name === "string" ? tiles[name] : name;
  return [(x + 1) / 1024, (y + 1) / 1024, (x + w - 1) / 1024, (y + h - 1) / 1024];
};
export class Parts {
  p = [];
  n = [];
  col = [];
  tex = [];
  tags = [];
  rows = [];
  start(car, fine) {
    this.car = car;
    this.fine = fine;
    this.faces = [];
    this.rows.push(this.faces);
  }
  face(a, b, c, d, tint, mode = 0, map = null, n = null, sub = [0, 0, 1, 1]) {
    const offset = this.p.length / 3, b0 = vec(...a);
    const normal = n || vec(...b).sub(b0).cross(vec(...c).sub(b0)).normalize().toArray();
    const [l, t, r, h] = uv(map);
    let [x, y, w, z] = sub;
    x = l + x * (r - l);
    w = l + w * (r - l);
    y = t + y * (h - t);
    z = t + z * (h - t);
    for (const v of d ? [a, b, c, d] : [a, b, c]) {
      this.p.push(...v);
      this.n.push(...normal);
      this.col.push(...rgb(tint));
      this.tags.push(this.car.i, mode, map ? 1 : 0, +this.fine);
    }
    this.tex.push(x, y, w, y, w, z);
    this.faces.push(offset, offset + 1, offset + 2);
    if (d) {
      this.tex.push(x, z);
      this.faces.push(offset, offset + 2, offset + 3);
    }
  }
  box(x, y, z, w, h, l, color, k = 0, omit = "") {
    const a = x - w / 2, b = x + w / 2, j = y - h / 2, u = y + h / 2, f = z + l / 2, r = z - l / 2;
    for (const s of sides) {
      const i = s > 0 ? b : a, v = s > 0 ? f : r, t = s > 0 ? u : j;
      if (!omit.includes("x")) this.face([i, u, r], [i, u, f], [i, j, f], [i, j, r], color, k, null, [s, 0, 0]);
      if (!omit.includes("y")) this.face([a, t, r], [b, t, r], [b, t, f], [a, t, f], color, k, null, [0, s, 0]);
      if (!omit.includes("z")) this.face([a, u, v], [b, u, v], [b, j, v], [a, j, v], color, k, null, [0, 0, s]);
    }
  }
  rod(a, b, r, color, k = 1, N = 6, caps = false) {
    const start = vec(...a), end = vec(...b), v = end.clone().sub(start).normalize();
    const u = vec(0, 1, 0);
    if (Math.abs(v.y) > 0.97) u.set(0, 0, 1);
    u.cross(v).normalize().multiplyScalar(r);
    const w = v.clone().cross(u);
    const pt = (i) => u.clone().multiplyScalar(Math.cos(tau * i / N)).addScaledVector(w, Math.sin(tau * i / N));
    for (let i = 0; i < N; i++) {
      const q = pt(i), e = pt(i + 1), p1 = start.clone().add(q).toArray(), p2 = start.clone().add(e).toArray(), p3 = end.clone().add(e).toArray(), p4 = end.clone().add(q).toArray();
      this.face(p1, p2, p3, p4, color, k);
      if (caps) {
        this.face(a, p2, p1, null, color, k);
        this.face(b, p4, p3, null, color, k);
      }
    }
  }
  // 朝外輪面，軸心沿 X，胎面上的每個點始終位於同一圓。
  wheel(x, y, z, r, side, N, capOnly) {
    const pt = (i, f) => [x + f * side, y + Math.sin(tau * i / N) * r, z + Math.cos(tau * i / N) * r];
    for (let i = 0; i < N; i++) {
      const b = pt(i, 0.062), a = pt(i + 1, 0.062);
      this.face([x + 0.062 * side, y, z], a, b, null, tire, 0, null, [side, 0, 0]);
      if (!capOnly) this.face(b, a, pt(i + 1, -0.062), pt(i, -0.062), gray, 1);
    }
  }
  geometry() {
    const g = new T.BufferGeometry();
    for (const [name, arr, stride] of [["position", this.p, 3], ["normal", this.n, 3], ["color136", this.col, 3], ["uv", this.tex, 2], ["tag136", this.tags, 4]]) g.setAttribute(name, new T.Float32BufferAttribute(arr, stride));
    const type = this.p.length / 3 >= 65535 ? Uint32Array : Uint16Array;
    this.rows = this.rows.map((a) => new type(a));
    g.setIndex(new T.BufferAttribute(new type(this.rows.reduce((n, a) => n + a.length, 0)), 1).setUsage(T.DynamicDrawUsage));
    return g;
  }
}
export function profile(c) {
  const w = c.width / 2 - (c.m ? 0.016 : 0.015);
  return c.m ? [[0.769, 1.497], [0.926, w], [2.09, w], [3.113, 1.48], [3.274, 1.37], [3.481, 0.77], [3.568, 0.19], [3.585, 0]] : [[c.x ? 0.795 : 0.939, w - 0.042], [1.065, w], [c.d ? 2.98 : 3.03, w], [c.roof - 0.28, w - 0.065], [c.roof - 0.107, w - 0.23], [c.roof - 0.03, w - 0.6], [c.roof, 0]];
}
export function width(pts, y) {
  let last = pts[0];
  for (const p of pts.slice(1)) {
    if (y <= p[0]) return last[1] + (p[1] - last[1]) * Math.max(0, (y - last[0]) / (p[0] - last[0]));
    last = p;
  }
  return 0;
}
function fairing(g, c, L, sign, low) {
  const [base, w] = profile(c)[0], front = L - (c.x ? 0 : 0.1 * c.nose), radius = c.x ? 4 : 8;
  const edges = [0, 0.39, 0.72, 0.91, 1], bands = low ? [0, 0.76, 1] : [0, 0.08, 0.25, 0.66, 0.9, 1];
  for (const s of sides) {
    let point = function(f, t) {
      const u = (front - L + c.nose) * Math.pow(f, radius);
      const x = w * f * (1 - 0.07 * t - 0.09 * t * t), y = base - (base - (c.x ? 0.379 : 0.348)) * t;
      return [x * s, y, sign * (front - u - (1 - Math.pow(f, 2)) * (0.057 * t + 0.262 * t * t))];
    };
    for (let i = 1; i < edges.length; i++) {
      const a = edges[i - 1], b = edges[i];
      g.face(point(a, 1), point(b, 1), [point(b, 1)[0], point(b, 1)[1], sign * (L - c.nose - 0.1)], [point(a, 1)[0], point(a, 1)[1], sign * (L - c.nose - 0.1)], coal, 0, null, [0, -1, 0]);
      for (let j = 1; j < bands.length; j++) {
        const d = bands[j - 1], t = bands[j];
        const p = point(a, d), q = point(b, d), r = point(b, t), u = point(a, t);
        const normal = vec(...r).sub(vec(...p)).cross(vec(...q).sub(vec(...p))).normalize();
        if (normal.z * sign < 0) normal.negate();
        const color = !low && j === 1 ? "#495261" : j === bands.length - 1 ? "#323b41" : c.x ? "#b4b8ba" : "#6c7981";
        g.face(p, q, r, u, color, 1, null, normal.toArray());
      }
    }
    if (!low) {
      for (const d of [0.38, 0.48, 0.58]) {
        const v = (a, b) => {
          const p = point(0.39, b), q = point(0.72, b);
          return [p[0] + a * (q[0] - p[0]), p[1], p[2] + a * (q[2] - p[2]) + 0.018 * sign];
        };
        g.face(v(0.06, d), v(0.81, d), v(0.81, d + 0.037), v(0.06, d + 0.037), black, 0, null, [s * 0.5, 0, sign * 0.866]);
      }
    }
  }
}
function pilot(g, c, L, sign, low) {
  if (c.x || !c.m && !c.d) return fairing(g, c, L, sign, low);
  const x = c.m ? 1.165 : c.width / 2 - 0.123;
  const bottom = c.d ? 0.548 : 0.451, front = c.d ? L - 0.04 : L - 0.09;
  const back = front - 1.44, base = c.m ? 0.844 : 1.022;
  const col = c.d ? "#707578" : "#7f8e98";
  for (const side of sides) {
    const x1 = x * side, x2 = (x - 0.201) * side, x3 = (x - 0.27) * side;
    const p = (w, y, z) => [w, y, sign * z];
    const pts = [p(x1, base, back), p(x1, base, front - 0.37), p(x2, base, front), p(0, base, front)];
    const foot = [p(x3, bottom, back), p(x3, bottom, front - 0.33), p(x3 * 0.92, bottom, front - 0.122), p(0, bottom, front - 0.122)];
    for (let j = 0; j < 3; j++) {
      const n = j === 0 ? [side, 0, 0] : j === 1 ? [0.74 * side, -0.19, 0.64 * sign] : [0, -0.15, sign];
      g.face(pts[j], pts[j + 1], foot[j + 1], foot[j], col, 1, null, n);
    }
  }
}
function hull(g, c, low) {
  const pts = profile(c), L = c.bodyLengthM / 2, A = -L + (c.d ? c.nose : 0), B = L - c.nose;
  for (const s of sides) {
    for (let i = 1; i < pts.length; i++) {
      const [y2, x] = pts[i - 1], [u, b] = pts[i], n = vec(u - y2, x - b, 0).normalize();
      g.face([s * x, y2, A], [s * x, y2, B], [s * b, u, B], [s * b, u, A], c.skin, 2, null, [s * n.x, n.y, 0]);
    }
  }
  const [y, w] = pts[0];
  g.face([-w, y, A], [-w, y, B], [w, y, B], [w, y, A], coal, 0, null, [0, -1, 0]);
  for (const side of sides) {
    const nose = side > 0 ? c.cab : c.d, tip = side * L;
    const point = (f2, y2) => {
      const wd = width(pts, y2);
      const level = (y2 - pts[0][0]) / (c.roof - pts[0][0]);
      const rake = c.x ? Math.pow(Math.max(0, (level - 0.25) / 0.75), 1.6) : c.m ? 0.1 + level * 0.37 : c.d ? 0.055 : 0.1 + level * 0.31;
      const inset = nose ? c.nose * (rake + (1 - rake) * Math.pow(Math.abs(f2), c.x ? 4 : 8)) : 0;
      return [side * f2 * wd, y2, tip - side * inset];
    };
    const f = nose ? [-1, -0.91, -0.72, -0.39, 0, 0.39, 0.72, 0.91, 1] : [-1, 0, 1];
    const cuts = pts.map((a) => a[0]).concat(nose ? [1.44, 1.84, 2.49, 2.91] : []).sort((a, b) => a - b);
    for (let j = 1; j < cuts.length; j++) {
      let hi = cuts[j], lo = cuts[j - 1];
      if (hi - lo < 1e-4) continue;
      for (let a = 1; a < f.length; a++) {
        let l = f[a - 1], r = f[a];
        const p = point(l, hi), q = point(r, hi), v = point(r, lo), w2 = point(l, lo);
        const n = vec(...w2).sub(vec(...v)).cross(vec(...q).sub(vec(...v))).normalize().multiplyScalar(-1);
        if (n.z * side < 0) n.negate();
        const tex = (t) => 0.5 + side * t[0] / c.width, ty = (u) => (c.roof - u) / (c.roof - y);
        const k = g.tex.length;
        g.face(p, q, v, w2, white, nose ? 5 : 0, nose ? "face" : "back", n.toArray());
        const [a0, t0, a1, t1] = uv(nose ? "face" : "back");
        for (const [i, pt] of [p, q, v, w2].entries()) {
          g.tex[k + 2 * i] = a0 + (a1 - a0) * tex(pt);
          g.tex[k + 2 * i + 1] = t0 + (t1 - t0) * ty(pt[1]);
        }
      }
    }
    if (nose && !c.m && c.number) {
      let stamp = function(s, y3) {
        const p = point(s * radius / width(pts, y3), y3);
        p[2] += side * 0.018;
        return p;
      };
      const mid = c.d ? 69 : c.x ? 48 : 355;
      const y1 = c.roof - (mid - 10) / 528 * (c.roof - y), y2 = c.roof - (mid + 10) / 528 * (c.roof - y);
      const radius = c.d ? 0.204 : c.x ? 0.299 : 0.24;
      g.face(stamp(-1, y1), stamp(1, y1), stamp(1, y2), stamp(-1, y2), white, 0, headTile(c.i), [0, 0, side]);
    }
    const exterior = c.edge && side === 1 || c.count === 1 && side === -1;
    if (!exterior) {
      const depth = (c.lengthM - c.bodyLengthM) / 2 + 0.045, z = side * (L + depth / 2);
      for (const k of sides) {
        const X = k * 0.66;
        g.face([X, 3.19, z - depth / 2], [X, 3.19, z + depth / 2], [X, 1.03, z + depth / 2], [X, 1.03, z - depth / 2], white, 0, "rib", [k, 0, 0]);
      }
      g.box(0, 2.11, z, 1.3, 2.16, depth, coal, 0, "x");
    }
    if (c.d || c.m || !exterior) {
      g.box(0, 0.84, side * (c.lengthM / 2 - 0.2), 0.275, 0.2, 0.38, coal);
      g.box(0, 0.84, side * (c.lengthM / 2 - 0.052), 0.45, 0.237, 0.105, gray);
    }
    if (exterior) {
      pilot(g, c, L, side, low);
      if (c.d || c.m) g.box(0, 0.57, side * (L - 0.073), 1.97, 0.092, 0.118, coal);
      const lamps = c.d ? [[0.332, 68, 21], [0.33, 429, 11]] : c.m ? [[0.39, 362, 17], [0.295, 381, 12]] : c.x ? [[0.317, 315, 10], [0.239, 333, 8]] : [[0.343, 67, 15], [0.319, 344, 17]];
      for (const s of sides) for (const [j, [a, b, r]] of lamps.entries()) {
        const h = c.roof - b / 528 * (c.roof - y), f2 = s * a * c.width / width(pts, h);
        const [X, Y, Z] = point(f2, h);
        const tail = c.flip || side === -1 && c.count === 1;
        if (tail && !c.x && !c.m && !c.d && j === 0) continue;
        if ((c.d || c.m) && j !== +tail) continue;
        const size = r / 458 * c.width;
        if (!low) {
          const start = [X, Y, Z - 0.071 * side], end = [X, Y, Z + 0.019 * side];
          g.rod(start, end, size * 1.22, tire, 1, 12, true);
          g.rod(end, [X, Y, Z + 0.023 * side], size * 1.08, al, 1, 12, true);
        }
        g.face([X - size, Y + size, Z + side * 0.026], [X + size, Y + size, Z + side * 0.026], [X + size, Y - size, Z + side * 0.026], [X - size, Y - size, Z + side * 0.026], white, tail ? 8 : 7, null, [0, 0, side], [0, 0, 1, 1]);
        g.tex.splice(-8, 8, 0, 0, 1, 0, 1, 1, 0, 1);
      }
    }
  }
}
function sidewall(g, c, fine, low) {
  const pts = profile(c), { doors, panes } = layout(c);
  for (const s of sides) {
    let patch = function(z, h, w, H, tile, kind = 0, col = white, depth = 7e-3) {
      const hi = h + H / 2, lo = h - H / 2, rows = [hi, ...pts.filter(([y]) => y > lo && y < hi).map((v) => v[0]).reverse(), lo];
      for (let i = 1; i < rows.length; i++) {
        const a = rows[i - 1], b = rows[i], xx = s * (width(pts, a) + depth), xb = s * (width(pts, b) + depth), l = z + s * w / 2, r = z - s * w / 2;
        g.face([xx, a, l], [xx, a, r], [xb, b, r], [xb, b, l], col, kind, tile, [s, 0, 0], [0, (hi - a) / H, 1, (hi - b) / H]);
      }
    };
    if (!fine) {
      for (const pane of panes) {
        let z = pane.z, w = pane.w;
        if (c.d && z < -7 && s < 0) {
          w = 0.66;
          z = -8.59;
        }
        patch(z, c.m ? 2.355 : c.x ? 2.37 : 2.35, w, c.x ? 0.99 : c.m ? 1.036 : 1.01, pane.role === "cab" ? "cab" : "window", pane.role === "cab" ? 5 : 4);
      }
      const height = c.m ? 1.86 : c.d ? 1.8 : c.x ? 1.87 : 1.84;
      for (const z of doors) patch(z, c.base + height * 0.5, c.doors + 0.087, height + 0.044, "door", 4, white, 0.011);
      if (c.cab && !c.d && !c.m) patch(c.x ? 6.176 : 7.243, 2.09, c.x ? 0.477 : 0.8, 1.84, "crew", 5, white, 0.01);
      const boards = c.m ? [-5.55, 5.05] : c.x ? [-7.36] : c.d ? [3.04] : [-3.38];
      for (const z of boards) patch(z, c.m ? 3.022 : c.x ? 3.023 : 3.031, c.d ? 1.18 : 1.09, 0.194, "side", 6, white, 0.013);
      if (c.number) patch(c.m ? -6.62 : c.d ? -4.26 : c.x ? -5.55 : -5.7, c.m ? 1.321 : 1.285, c.x ? 0.75 : 0.82, 0.165, numberTile(c.i), 0, white, 0.015);
      if (c.m && c.cab) patch(9.895, 1.371, 0.59, 0.135, numberTile(c.i));
      continue;
    }
    for (const z of doors) {
      for (const f of sides) patch(z + f * (c.doors / 2 + 0.058), 2.125, 0.022, 1.83, null, 1, al, 0.014);
      g.box(s * (c.width / 2 - (c.m ? 0.041 : 0.038)), c.base - 0.02, z, 0.076, 0.054, c.doors + 0.154, gray, 1, "z");
      if (!low) for (let i = 0; i < 3; i++) patch(z, c.base + 0.025 + 0.013 * i, c.doors, 6e-3, null, 1, chromeTone, 0.013);
    }
    if (!low) {
      const stations = c.m ? [-10.1, -5.9, 4.4, 10.53] : [-7.92, -2.63, 4.31, 6.8];
      for (const z of stations) patch(z, 1.207, 7e-3, 0.297, null, 0, gray, 8e-3);
      for (const z of doors) {
        patch(z, c.base + (c.m ? 1.904 : c.d ? 1.855 : c.x ? 1.927 : 1.903), c.doors + 0.216, 0.031, null, 1, al, 0.012);
        patch(z, c.base + (c.m ? 1.88 : c.d ? 1.831 : c.x ? 1.903 : 1.879), c.doors + 0.172, 0.013, null, 0, coal, 0.0125);
      }
    }
    if (c.d) for (let j = 0; j < 5; j++) for (const [z, w] of [[0, 12], [-8.11, 2], [8.11, 2]]) patch(z, 1.059 + j * 0.048, w, 0.014, null, 1, al, 0.011);
    if (!low) for (const a of panes) patch(a.z, c.x ? 1.858 : 1.827, a.w + 0.024, 0.021, null, 1, chromeTone, 0.012);
  }
}
const chromeTone = "#d7dede";
function trucks(g, c, fine, low) {
  const r = c.wheel / 2, ax = c.axle / 2, wh = c.rail / 2 + 0.037;
  for (const f of c.bare ? [] : sides) {
    const z = f * c.truck / 2;
    if (!fine) {
      g.box(0, 0.695, z, wh * 2 - 0.14, 0.318, 2.98, coal, 0, "y");
      for (const s of sides) {
        g.box(s * (wh + 0.225), 0.59, z, 0.184, 0.311, c.axle + 0.66, tire, 0, "y");
        for (const q of sides) g.wheel(wh * s, r, z + ax * q, r, s, low ? 8 : 12, true);
      }
    } else {
      for (const q of sides) {
        const v = z + q * ax;
        g.rod([-wh - 0.22, r, v], [wh + 0.22, r, v], 0.107, gray, 0, low ? 5 : 8);
        for (const s of sides) {
          const x = s * (wh + 0.23);
          g.box(x, 0.516, v, 0.296, 0.332, 0.373, coal);
          g.rod([x + s * 0.135, 0.48, v], [x + s * 0.187, 0.48, v], 0.134, gray, 1, low ? 6 : 10, true);
          if (!low) {
            for (let j = 0; j < 12; j++) {
              const p = (i) => [s * wh, r + r * Math.cos(tau * i / 12), v + r * Math.sin(tau * i / 12)];
              const u = p(j), t = p(j + 1);
              g.face([u[0] + 0.062, ...u.slice(1)], [t[0] + 0.062, ...t.slice(1)], [t[0] - 0.062, ...t.slice(1)], [u[0] - 0.062, ...u.slice(1)], gray, 1);
            }
            for (let h = 0; h < 4; h++) g.box(x, 0.722 + h * 0.048, v - q * 0.31, 0.198, 0.027, 0.226, h % 2 ? coal : gray, 0, "z");
            g.rod([x + s * 0.13, 0.46, v], [x + s * 0.13, 0.8, v - q * 0.63], 0.037, al, 1, 6);
          }
        }
      }
      for (const s of sides) {
        const x = s * (wh + 0.256);
        g.box(x, 0.824, z, 0.37, 0.152, 0.66, black);
        if (!low) {
          g.rod([x, 0.53, z - 0.89], [x, 0.74, z + 0.87], 0.039, gray);
          g.box(x + s * 0.121, 0.559, z, 0.144, 0.119, 1.43, gray);
        }
        if (c.m) g.box(s * 1.163, 0.316, z, 0.078, 0.09, 0.78, black);
      }
    }
  }
  if (!fine) {
    const inset = c.cab && !c.m && !c.d ? c.nose * 0.73 : 0;
    g.box(0, 0.84, -inset / 2, 2.11, 0.23, c.bodyLengthM - 0.39 - inset, coal, 0, "y");
    g.box(0, 0.575, 0, 1.88, 0.454, c.truck - 4.02, tire, 0, "y");
  } else {
    const n = c.m ? 6 : 5, len = (c.truck - 4.08) / n;
    for (let j = 0; j < n; j++) {
      const z = (j - (n - 1) / 2) * len, h = j % 2 ? 0.467 : 0.586;
      g.box(0, 0.79 - h * 0.34, z, 2.18, h, len - 0.105, coal, 0, "y");
      for (const s of sides) {
        const x = s * 1.099, l = z + len * 0.421, r2 = z - len * 0.421;
        const equipment = (j + (c.d ? 0 : c.i) + Number(s > 0)) % 4;
        const tile = equipment === 1 ? "vent" : equipment === 3 ? "rib" : "case";
        g.face([x, 0.813, l], [x, 0.813, r2], [x, 0.88 - h, r2], [x, 0.88 - h, l], white, 0, tile, [s, 0, 0]);
        if (!low && equipment === 3) {
          const u = s * (c.m ? 1.104 : 1.114), y = 0.587, radius = c.m ? 0.078 : 0.114;
          g.rod([u, y, r2], [u, y, l], radius, tire, 1, 8, true);
          for (const f of sides) {
            const a = z + len * 0.28 * f;
            g.rod([u, y, a - 0.024], [u, y, a + 0.024], radius + 8e-3, gray, 1, 8);
          }
        }
        if (!low) g.box(x, 0.856, z, 0.115, 0.036, len - 0.14, gray, 1);
      }
    }
  }
}
function roof(g, c, fine, low) {
  if (c.m) {
    if (fine) for (const s of sides) g.box(s * 0.8, 3.457, 0, 0.11, 0.023, c.bodyLengthM - 1.6, gray, 1);
    return;
  }
  const h = c.d ? 3.888 : c.x ? 3.928 : 3.956;
  const b = c.roof - 0.15;
  for (const s of sides) {
    const z = s * (c.d ? 4.6 : 4.78);
    if (c.pantograph === s) continue;
    const l = c.d ? 2.41 : 3.67, w = c.d ? 1.62 : 1.877;
    if (!fine) {
      g.box(0, (b + h) / 2, z, w, h - b, l, "#8c969a", 1);
      g.face([-w * 0.45, h + 2e-3, z - l * 0.44], [w * 0.45, h + 2e-3, z - l * 0.44], [w * 0.45, h + 2e-3, z + l * 0.44], [-w * 0.45, h + 2e-3, z + l * 0.44], white, 0, "air", [0, 1, 0]);
      for (const t of sides) {
        const x = t * (w / 2 + 5e-3), a = z + l * 0.44, r = z - l * 0.44;
        g.face([x, h - 0.027, a], [x, h - 0.027, r], [x, b + 0.1, r], [x, b + 0.1, a], white, 0, "vent", [t, 0, 0]);
      }
    } else if (!low) g.box(0, b + 0.152, z, w + 0.057, 0.048, l + 0.081, coal);
  }
  if (c.d && !fine) for (const s of sides) g.rod([s * 0.52, 3.566, -1.39], [s * 0.52, 3.566, 1.39], 0.149, gray, 1, low ? 5 : 8, true);
  if (c.pantograph && !fine) {
    const p = c.pantograph, z = p * 5, h2 = c.x ? 4.156 : 4.206;
    g.box(0, c.roof + 0.076, z, 1.47, 0.132, 2.15, gray);
    for (const s of sides) {
      const a = [s * 0.41, c.roof + 0.138, z - 0.824 * p], b2 = [s * 0.42, h2 - 0.205, z + 1.08 * p], t = [s * 0.31, h2 - 0.055, z - 0.76 * p];
      g.rod(a, b2, 0.043, coal, 0, 4);
      g.rod(b2, t, 0.034, tire, 0, 4);
    }
    g.box(0, h2, z - 0.76 * p, 1.62, 0.038, 0.12, coal);
  }
}
function trim(g, c, low) {
  for (const f of sides) {
    const z = c.bodyLengthM / 2 * f;
    if (c.edge && f === 1 || c.count === 1) {
      if (c.d || c.m) for (const s of sides) {
        g.box(s * 0.754, 0.397, z - f * 0.039, 0.802, 0.298, 0.094, c.d ? "#e6bb3e" : gray);
        if (c.d) for (let i = 0; i < 4; i++) {
          const x = s * (0.403 + 0.186 * i);
          g.face([x, 0.548, z + f * 0.013], [x + s * 0.088, 0.548, z + f * 0.013], [x + s * 0.186, 0.25, z + f * 0.013], [x + s * 0.1, 0.25, z + f * 0.013], coal);
        }
        if (!low && (c.d || c.m)) {
          const a = [s * 0.288, 0.83, z], b = [s * 0.328, 0.446, z + f * 0.081], d = [s * 0.65, 0.62, z + f * 0.082];
          g.rod(a, b, 0.029, black);
          g.rod(b, d, 0.029, black);
        }
      }
    } else {
      const gap = (c.lengthM - c.bodyLengthM) / 2;
      for (const s of sides) {
        for (let k = 0; k < (low ? 2 : 5); k++) g.box(s * 0.674, 2.104, z + f * gap * (k + 0.5) / (low ? 2 : 5), 0.055, 2.158, 0.023, coal, 0, "y");
        if (c.m) g.box(s * 1.286, 2.02, z + f * 0.057, 0.106, 1.74, 0.112, gray);
      }
    }
  }
}
import { shape137 } from "./shape137.mjs";
export function build136(cars, low) {
  const g = new Parts();
  for (const c of cars) {
    if (c.ext) {
      for (const fine of [false, true]) {
        g.start(c, fine);
        shape137(g, c, fine, low);
      }
      ;
      continue;
    }
    g.start(c, false);
    hull(g, c, low);
    sidewall(g, c, false, low);
    trucks(g, c, false, low);
    roof(g, c, false, low);
    g.start(c, true);
    sidewall(g, c, true, low);
    trucks(g, c, true, low);
    roof(g, c, true, low);
    trim(g, c, low);
  }
  const geo = g.geometry();
  return { geo, rows: g.rows };
}
