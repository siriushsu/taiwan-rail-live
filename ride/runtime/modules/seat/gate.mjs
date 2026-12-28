// 島式月台另一側的月台門。場景只讓本線這側的門扇會動，另一側的門扇跟月台主體畫在一起，
// 所以把那一側的門扇挑出來另外畫，跟著停在那一側的車開關。
export function farGate({ T, root, end, trip, locate }) {
  const doors = window.rideDoors?.centers?.(window.stop90?.at?.(trip.id, window.core90.leg + 1) ?? 0, 1) || [], HALF = 1.002;
  if (!doors.length) return null; const high = /^島式/.test(root.name) ? 1.6 : 2.42; // 地下站的月台門到頂
  const parts = [], a = trip.angle(end.s), dir = [-Math.sin(a), -Math.cos(a)], q = trip.at(end.s), floor = q.y + end.h;
  root.updateWorldMatrix(true, false); const along = new T.Vector3(dir[0], 0, dir[1]).transformDirection(root.matrixWorld.clone().invert());
  // 有些站的月台模型比登記的寬度寬一點（台北車站 15 公尺，登記 14.89），照登記的邊找不到門扇時改用模型自己的邊
  const p = new T.Vector3(), mid = p.setFromMatrixPosition(root.matrixWorld) && locate(p.x, p.z, 0);
  for (const wide of [end.w, 2 * mid.j]) for (const mesh of parts.length && wide !== end.w || Math.abs(wide - end.w) > .5 ? [] : [...root.children]) {
    const g = mesh.geometry, at = g?.attributes.position, ix = g?.index; if (!at || !ix || mesh.isInstancedMesh || / leaf-|旅客/.test(mesh.name)) continue;
    mesh.updateWorldMatrix(true, false);
    // 每個頂點是不是門扇、離門中心多遠：離門中心一扇門寬以內、貼著另一側月台邊、離地
    const own = new Uint8Array(at.count), off = new Float32Array(at.count), top = new Uint8Array(at.count);
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld); if (p.y < floor - .4 || p.y > floor + high) continue;
      const near = (p.x - q.x) * dir[0] + (p.z - q.z) * dir[1]; if (!doors.some(d => Math.abs(d - near) < 1.6)) continue;
      const w = locate(p.x, p.z, near), gap = wide - w.j; if (gap < .01 || gap > .112) continue;
      const k = doors.findIndex(d => Math.abs(d - w.s) < HALF + .012); if (k < 0) continue;
      own[i] = 1; off[i] = w.s - doors[k]; top[i] = p.y - floor > .04 ? 1 : 0;
    }
    const tri = []; for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (v.every(n => own[n]) && v.some(n => top[n])) tri.push(v); }
    if (!tri.length) continue;
    // 門扇中縫的膠條左右各一塊，同一個三角形的三點一律跟著重心所在的那一扇
    const flat = tri.flat(), geo = new T.BufferGeometry(), shift = new Float32Array(flat.length);
    tri.forEach((v, n) => { const side = v.reduce((x, i) => x + off[i], 0) > 0 ? 1 : -1; shift.fill(side * HALF, n * 3, n * 3 + 3); });
    for (const [name, b] of Object.entries(g.attributes)) { const out = new b.array.constructor(flat.length * b.itemSize); flat.forEach((v, n) => { for (let c = 0; c < b.itemSize; c++) out[n * b.itemSize + c] = b.array[v * b.itemSize + c]; }); geo.setAttribute(name, new T.BufferAttribute(out, b.itemSize, b.normalized)); }
    // 主體的頂點每格都有別人在改，從索引拿掉這些門扇最單純
    const gone = new Set(tri.map(v => v.join())), keep = []; for (let i = 0; i < ix.count; i += 3) { const v = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; if (!gone.has(v.join())) keep.push(...v); }
    g.setIndex(keep);
    const leaf = new T.Mesh(geo, mesh.material); leaf.name = '另一側門扇'; leaf.renderOrder = mesh.renderOrder; leaf.frustumCulled = false; leaf.layers.mask = mesh.layers.mask; root.add(leaf);
    parts.push({ at: geo.attributes.position, base: geo.attributes.position.array.slice(), shift });
  }
  let was = 0;
  return { parts, set(open) {
    if (Math.abs(open - was) < .001) return; was = open;
    for (const { at, base, shift } of parts) { const v = at.array; for (let i = 0; i < shift.length; i++) { v[i * 3] = base[i * 3] + along.x * shift[i] * open; v[i * 3 + 2] = base[i * 3 + 2] + along.z * shift[i] * open; } at.needsUpdate = true; }
  } };
}
