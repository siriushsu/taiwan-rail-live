import { mountPoint } from "./side.js";
export function selectCab(cam, line, s) {
  if (!s || s.fail) return s;
  if (/^mrt-Y-/.test(line)) return mountPoint(cam, { side: -1, top: 0.59, span: 0.167, depth: 0.53, mode: "窗邊加大" });
  if (/^tymc-A-/.test(line) && s.mode === "儀表板螢幕") {
    const w = s.w * 0.725, h = s.h * 0.92;
    const pos = s.pos.map((x, i) => x - s.b.x[i] * (s.w - w) / 2 + s.b.y[i] * (s.h - h) / 2);
    return { ...s, w, h, pos, ch: Math.min(416, Math.max(324, Math.round(512 * h / w))), mode: "左儀表窄版" };
  }
  if (/^(thsr-main|tra-pingxi)-/.test(line) && s.stand) {
    const pos = s.pos.map((x, i) => x - s.b.y[i] * 0.019);
    return { ...s, pos, stand: s.stand - 0.019, case22: true, mode: "金屬外框與雙腳座" };
  }
  return s;
}
export function selectRear(cam, line, v, base) {
  const wide = cam.aspect >= 1.3 && cam.aspect <= 2.2;
  if (!wide || !v) return base;
  if (v !== 3 && !/^(thsr-main|tra-yilan|tmrt-TG|krtc-C|afr-|mrt-(BR|Y)-)/.test(line)) return base;
  if (v !== 3 && /^mrt-BR-/.test(line)) return mountPoint(cam, { side: v === 1 ? -1 : 1, margin: 0.019, top: 0.329, span: 0.151, depth: 0.56, mode: v === 1 ? "左門邊" : "右門邊" });
  if (v === 3 && /^mrt-BR-/.test(line)) {
    const s = mountPoint(cam, { side: 1, margin: 0.391, top: 0.171, span: 0.218, depth: 0.56, ch: 198, support: 1, level: true, mode: "後窗上緣" });
    return { ...s, shortBracket: true };
  }
  const rail = /^afr-/.test(line), ring = /^mrt-Y-/.test(line);
  if (ring && v === 2) return mountPoint(cam, { side: -1, margin: 0.014, top: 0.545, span: 0.121, depth: 0.54, mode: "左側窄牆" });
  if (rail && v === 2) return mountPoint(cam, { side: 1, margin: 0.091, top: 0.123, span: 0.159, depth: 1.05, mode: "右行李架下", support: 1 });
  const top = v === 1 || v === 3, span = top ? 0.238 : 0.215, ch = top ? 198 : 202;
  const x = top ? rail ? 0.5 : 0.53 : 0.688;
  const bottom = Math.min(0.752, 1 - 136 / innerHeight);
  const y = top ? rail ? 0.077 : 0.027 : bottom - span * ch / 512 * cam.aspect;
  return mountPoint(cam, {
    side: 1,
    margin: 1 - x - span / 2,
    top: y,
    span,
    depth: rail ? 1.13 : 0.57,
    ch,
    support: top ? 1 : -1,
    level: true,
    mode: top ? rail ? "走道上方" : "後窗上緣" : "右下窗台"
  });
}
export function stand22(c, s) {
  const p = [], rgb = [], idx = [], w = s.w / 2, h = s.h / 2, r = Math.min(0.014, w * 0.083);
  function face(A, B, C, D, color, shade) {
    const n = p.length / 3;
    p.push(...A, ...B, ...C, ...D);
    const col = [color >> 16, color >> 8 & 255, color & 255].map((x) => Math.pow(x / 255, 2.2) * shade);
    for (let i = 0; i < 4; i++) rgb.push(...col);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  function box(x, y, z, a, b, d, col) {
    const v = (i, j, k) => [x + i * a / 2, y + j * b / 2, z + k * d / 2];
    const A = v(-1, -1, 1), B = v(1, -1, 1), C = v(1, 1, 1), D = v(-1, 1, 1), E = v(-1, -1, -1), F = v(1, -1, -1), G = v(1, 1, -1), H = v(-1, 1, -1);
    face(A, B, C, D, col, 1);
    face(D, C, G, H, col, 1.6);
    face(A, E, F, B, col, 0.31);
    face(B, F, G, C, col, 0.63);
    face(A, D, H, E, col, 0.48);
    face(F, E, H, G, col, 0.45);
  }
  const outer = 4279125, lip = 8885403, base = 2107697;
  box(0, 0, -0.016, 2 * w + r * 2, 2 * h + r * 2, 0.028, base);
  for (const t of [-1, 1]) {
    box(t * (w + r * 0.52), 0, 1e-3, r * 1.04, 2 * h + r, 0.012, outer);
    box(0, t * (h + r * 0.52), 2e-3, 2 * w + 2 * r, r * 1.04, 0.014, outer);
    box(0, t * (h + r * 0.13), 91e-4, 2 * w, r * 0.18, 6e-4, lip);
    for (const u of [-1, 1]) {
      box(t * (w + 0.5 * r), u * (h + 0.44 * r), 96e-4, r * 0.48, r * 0.48, 2e-3, base);
      box(t * (w + 0.5 * r), u * (h + 0.44 * r), 0.0108, r * 0.26, r * 0.26, 1e-3, lip);
    }
    box(t * w * 0.62, -h - s.stand * 0.48, -0.013, w * 0.19, s.stand + 9e-3, 0.043, base);
    box(t * w * 0.62, -h - s.stand * 0.48, 9e-3, w * 0.128, s.stand * 0.78, 2e-3, outer);
  }
  box(0, -h - s.stand, -0.012, w * 1.75, 0.012, 0.071, base);
  box(0, h + r * 0.97, 1e-3, 2 * w + 2 * r, 3e-3, 0.021, lip);
  const g = new c.Geo();
  g.setAttribute("position", new c.Attr(new Float32Array(p), 3));
  g.setAttribute("color", new c.Attr(new Float32Array(rgb), 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return new c.Mesh(g, new c.Basic({ vertexColors: true, toneMapped: false, fog: false }));
}
