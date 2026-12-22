export function strongStem(bits) {
  const pixels = Uint8Array.from({ length: 576 }, (_, i) => bits.charCodeAt(i >> 3) >> (i & 7) & 1);
  const src = pixels.slice();
  const inBox = (x, y) => x >= 0 && x < 23 && y >= 0 && y < 24;
  const at = (x, y) => inBox(x, y) ? src[y * 24 + x] : 0;
  for (const [dx, dy] of [[1, 0], [0, 1]]) {
    for (let y = 1; y < 23; y++) for (let x = 1; x < 22; x++) {
      if (!at(x, y) || at(x + dx, y + dy) || at(x + dx * 2, y + dy * 2)) continue;
      if (at(x - dx, y - dy) || at(x - 2 * dx, y - 2 * dy)) continue;
      if (!at(x + dy, y + dx) || !at(x - dy, y - dx)) continue;
      const u = x + dx, v = y + dy;
      if (!inBox(u, v) || pixels[24 * v + u]) continue;
      if ([-1, 1].some((a) => at(x + 2 * dx + a * dy, y + 2 * dy + a * dx))) continue;
      const darkPixels = /* @__PURE__ */ new Set();
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        if ((i || j) && !pixels[(v + j) * 24 + u + i]) darkPixels.add(j * 3 + i);
      }
      const visit = (k) => {
        if (!darkPixels.delete(k)) return;
        visit(k + 3);
        visit(k - 3);
        if (k !== -2 && k !== 1 && k !== 4) visit(k + 1);
        if (k !== -4 && k !== -1 && k !== 2) visit(k - 1);
      };
      const neighbors = [1, 3, -1, -3];
      visit(neighbors.find((k) => darkPixels.has(k)));
      if (neighbors.some((k) => darkPixels.has(k))) continue;
      pixels[24 * v + u] = 1;
    }
  }
  return pixels;
}
