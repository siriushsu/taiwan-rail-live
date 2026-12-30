import { put } from '../check_drive_platforms.mjs';

// 沿 x 每 10 cm 一格，查詢時連相鄰兩格一併找。只取已載入、目前顯示的軌頂。
export function vertices(list) {
  const hash = new Map();
  for (const sec of list.filter(o => o.name === 'section' && o.visible)) {
    sec.updateMatrixWorld(true);
    sec.traverseVisible(o => {
      if (o.name !== 'rail') return;
      const g = o.geometry.attributes.position;
      for (let k = 0; k < g.count; k++) {
        const v = put(o.matrixWorld.elements, g.getX(k), g.getY(k), g.getZ(k)), key = Math.floor(v[0] * 10);
        if (!hash.has(key)) hash.set(key, []);
        hash.get(key).push(v);
      }
    });
  }
  return (x, y, z) => {
    let best = Infinity;
    const key = Math.floor(x * 10);
    for (let j = key - 1; j <= key + 1; j++) for (const v of hash.get(j) || []) {
      best = Math.min(best, Math.hypot(v[0] - x, v[1] - y, v[2] - z));
    }
    return best;
  };
}
