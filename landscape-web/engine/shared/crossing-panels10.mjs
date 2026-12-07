export function addCrossingPanels(decks, cx, cy, dx, dy, viewDistance, radius, positions) {
  if (!decks || !radius || viewDistance > 215) return;
  for (const [x, y, z, verts] of decks) {
    if (Math.hypot(x - cx, y - cy) > radius) continue;
    for (let i = 0; i < verts.length; i += 12) {
      for (const j of [0, 1, 2, 0, 2, 3]) {
        const k = i + j * 3;
        positions.push(x + dx + verts[k] / 100, z + verts[k + 2] / 100, -(y + dy + verts[k + 1] / 100));
      }
    }
  }
}
